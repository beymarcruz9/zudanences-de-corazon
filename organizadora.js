document.addEventListener('DOMContentLoaded', () => {
  const STORAGE_KEY_GUESTS = 'zudanences_invitados_v1';
  const STORAGE_KEY_BASE_URL = 'zudanences_base_url_v1';

  const baseUrlInput = document.getElementById('base-url-input');
  const resetBaseUrlBtn = document.getElementById('reset-base-url-btn');
  const localFileWarning = document.getElementById('local-file-warning');
  const viewGenericLink = document.getElementById('view-generic-link');

  const tabSingle = document.getElementById('tab-single');
  const tabBulk = document.getElementById('tab-bulk');
  const addGuestForm = document.getElementById('add-guest-form');
  const bulkGuestForm = document.getElementById('bulk-guest-form');

  const guestNameInput = document.getElementById('org-guest-name');
  const guestPassesSelect = document.getElementById('org-guest-passes');
  const guestPhoneInput = document.getElementById('org-guest-phone');
  const bulkNamesInput = document.getElementById('org-bulk-names');

  const orgStats = document.getElementById('org-stats');
  const orgSearch = document.getElementById('org-search');
  const orgFilterStatus = document.getElementById('org-filter-status');
  const guestListEl = document.getElementById('guest-list');
  const guestListEmpty = document.getElementById('guest-list-empty');
  const toastEl = document.getElementById('toast');

  let toastTimer = null;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3400);
  }

  /* =========================================================
     1. DETECCIÓN Y CONFIGURACIÓN DEL ENLACE BASE
     ========================================================= */
  function detectDefaultBaseUrl() {
    const current = new URL(window.location.href);
    current.search = '';
    current.hash = '';
    current.pathname = current.pathname.replace(/[^/]*$/, 'index.html');
    return current.toString();
  }

  function loadBaseUrl() {
    const saved = localStorage.getItem(STORAGE_KEY_BASE_URL);
    if (saved && saved.trim()) return saved.trim();
    return detectDefaultBaseUrl();
  }

  let baseUrl = loadBaseUrl();
  if (baseUrlInput) baseUrlInput.value = baseUrl;

  function refreshBaseUrlState() {
    const value = (baseUrlInput?.value || '').trim() || detectDefaultBaseUrl();
    baseUrl = value;
    localStorage.setItem(STORAGE_KEY_BASE_URL, baseUrl);
    if (viewGenericLink) viewGenericLink.href = baseUrl;
    if (localFileWarning) {
      localFileWarning.hidden = !baseUrl.startsWith('file://');
    }
  }

  refreshBaseUrlState();

  baseUrlInput?.addEventListener('input', () => {
    refreshBaseUrlState();
    renderGuests();
  });

  resetBaseUrlBtn?.addEventListener('click', () => {
    const detected = detectDefaultBaseUrl();
    if (baseUrlInput) baseUrlInput.value = detected;
    localStorage.removeItem(STORAGE_KEY_BASE_URL);
    refreshBaseUrlState();
    renderGuests();
    showToast('Enlace base actualizado automáticamente');
  });

  /* =========================================================
     2. ALMACENAMIENTO Y HELPERS DE INVITADOS
     ========================================================= */
  function loadGuests() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_GUESTS);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  let guests = loadGuests();
  let editingGuestId = null;

  function saveGuests() {
    localStorage.setItem(STORAGE_KEY_GUESTS, JSON.stringify(guests));
  }

  function normalizeName(raw) {
    return raw.trim().replace(/\s+/g, ' ');
  }

  function hasDuplicateName(name, ignoreId = null) {
    const lower = name.toLowerCase();
    return guests.some((g) => g.id !== ignoreId && g.name.toLowerCase() === lower);
  }

  function createGuestId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `g_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function buildGuestUrl(guest) {
    try {
      const url = new URL(baseUrl);
      url.searchParams.set('invitado', guest.name);
      if (guest.passes) {
        url.searchParams.set('pases', String(guest.passes));
      } else {
        url.searchParams.delete('pases');
      }
      return url.toString();
    } catch {
      const sep = baseUrl.includes('?') ? '&' : '?';
      let result = `${baseUrl}${sep}invitado=${encodeURIComponent(guest.name)}`;
      if (guest.passes) {
        result += `&pases=${encodeURIComponent(guest.passes)}`;
      }
      return result;
    }
  }

  function normalizeWhatsAppPhone(rawPhone) {
    const digits = (rawPhone || '').replace(/\D/g, '');
    if (!digits) return '';
    // Si es número móvil boliviano de 8 dígitos (empieza con 6 o 7), anteponer 591
    if (digits.length === 8 && (digits.startsWith('6') || digits.startsWith('7'))) {
      return `591${digits}`;
    }
    return digits;
  }

  function buildWhatsAppInviteUrl(guest) {
    const personalLink = buildGuestUrl(guest);
    const passesLine = guest.passes
      ? `\n🎟️ *Invitación válida para:* ${guest.passes === '5' ? '5 o más personas' : guest.passes === '1' ? '1 persona' : `${guest.passes} personas`}`
      : '';

    const message =
      `🎄 *Invitación Especial — Fiesta del Niño* 🎄\n` +
      `Hola *${guest.name}*, con mucho cariño te invitamos a celebrar junto al *Grupo Zudañences de Corazón ❤️* este *25 de diciembre* en Zudañez – Sucre.` +
      `${passesLine}\n` +
      `📍 *Lugar:* Salón Copa, Calle Padilla #45\n\n` +
      `✨ Abre tu sobre personalizado aquí para ver el programa, música, ubicación y confirmar tu asistencia:\n` +
      `${personalLink}`;

    const cleanPhone = normalizeWhatsAppPhone(guest.phone);
    if (cleanPhone) {
      return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
    }
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }

  /* =========================================================
     3. PESTAÑAS Y FORMULARIOS PARA AGREGAR INVITADOS
     ========================================================= */
  tabSingle?.addEventListener('click', () => {
    tabSingle.classList.add('is-active');
    tabSingle.setAttribute('aria-selected', 'true');
    tabBulk?.classList.remove('is-active');
    tabBulk?.setAttribute('aria-selected', 'false');
    if (addGuestForm) addGuestForm.hidden = false;
    if (bulkGuestForm) bulkGuestForm.hidden = true;
  });

  tabBulk?.addEventListener('click', () => {
    tabBulk.classList.add('is-active');
    tabBulk.setAttribute('aria-selected', 'true');
    tabSingle?.classList.remove('is-active');
    tabSingle?.setAttribute('aria-selected', 'false');
    if (bulkGuestForm) bulkGuestForm.hidden = false;
    if (addGuestForm) addGuestForm.hidden = true;
  });

  addGuestForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = normalizeName(guestNameInput?.value || '');
    if (!name) return;

    if (hasDuplicateName(name)) {
      showToast(`"${name}" ya está anotado. Agrega apellido o distintivo si es otra persona.`);
      guestNameInput?.focus();
      return;
    }

    const newGuest = {
      id: createGuestId(),
      name,
      passes: guestPassesSelect?.value || '',
      phone: (guestPhoneInput?.value || '').trim(),
      sent: false,
      createdAt: Date.now()
    };

    guests.unshift(newGuest);
    saveGuests();
    renderGuests();

    addGuestForm.reset();
    guestNameInput?.focus();
    showToast(`Link único creado para ${name}`);
  });

  bulkGuestForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const rawText = bulkNamesInput?.value || '';
    const lines = rawText
      .split(/\r?\n/)
      .map(normalizeName)
      .filter(Boolean);

    if (lines.length === 0) {
      showToast('Escribe al menos un nombre para generar links');
      return;
    }

    let added = 0;
    let skipped = 0;

    // Insertar en orden inverso para que el primero de la lista quede arriba
    for (let i = lines.length - 1; i >= 0; i--) {
      const name = lines[i];
      if (hasDuplicateName(name)) {
        skipped++;
        continue;
      }
      guests.unshift({
        id: createGuestId(),
        name,
        passes: '',
        phone: '',
        sent: false,
        createdAt: Date.now()
      });
      added++;
    }

    saveGuests();
    renderGuests();
    if (bulkNamesInput) bulkNamesInput.value = '';

    if (added > 0 && skipped === 0) {
      showToast(`Se crearon ${added} invitaciones únicas`);
    } else if (added > 0) {
      showToast(`Se crearon ${added} invitaciones (${skipped} repetidas omitidas)`);
    } else {
      showToast('Todos esos nombres ya estaban anotados en tu lista');
    }
  });

  /* =========================================================
     4. RENDERIZADO Y ACCIONES POR INVITADO
     ========================================================= */
  function updateStats() {
    const total = guests.length;
    const sentCount = guests.filter((g) => g.sent).length;
    const pendingCount = total - sentCount;
    if (orgStats) {
      orgStats.textContent = `${total} ${total === 1 ? 'invitado' : 'invitados'} · ${sentCount} ${sentCount === 1 ? 'enviado' : 'enviados'} · ${pendingCount} ${pendingCount === 1 ? 'pendiente' : 'pendientes'}`;
    }
  }

  function renderGuests() {
    if (!guestListEl) return;
    updateStats();

    const query = (orgSearch?.value || '').trim().toLowerCase();
    const statusFilter = orgFilterStatus?.value || 'all';

    const filtered = guests.filter((guest) => {
      const matchesQuery = !query || guest.name.toLowerCase().includes(query) || (guest.phone || '').includes(query);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'sent' && guest.sent) ||
        (statusFilter === 'pending' && !guest.sent);
      return matchesQuery && matchesStatus;
    });

    guestListEl.innerHTML = '';

    if (filtered.length === 0) {
      if (guestListEmpty) {
        guestListEmpty.hidden = false;
        guestListEmpty.querySelector('p').textContent =
          guests.length === 0
            ? 'Todavía no hay invitados anotados. Agrega el primer nombre arriba para generar su enlace único de invitación.'
            : 'No hay invitados que coincidan con tu búsqueda o filtro.';
      }
      return;
    }

    if (guestListEmpty) guestListEmpty.hidden = true;

    for (const guest of filtered) {
      const li = document.createElement('li');
      li.className = `guest-item${guest.sent ? ' is-sent' : ''}`;

      const personalUrl = buildGuestUrl(guest);

      if (editingGuestId === guest.id) {
        const editBox = document.createElement('div');
        editBox.className = 'guest-edit-box';

        const nameField = document.createElement('input');
        nameField.type = 'text';
        nameField.className = 'org-input';
        nameField.value = guest.name;
        nameField.maxLength = 80;
        nameField.setAttribute('aria-label', 'Editar nombre del invitado');

        const passesField = document.createElement('select');
        passesField.className = 'org-select';
        passesField.setAttribute('aria-label', 'Editar cantidad de pases');
        [
          ['', 'Sin especificar pases'],
          ['1', '1 persona'],
          ['2', '2 personas'],
          ['3', '3 personas'],
          ['4', '4 personas'],
          ['5', '5 o más personas']
        ].forEach(([val, label]) => {
          const opt = document.createElement('option');
          opt.value = val;
          opt.textContent = label;
          if (guest.passes === val) opt.selected = true;
          passesField.appendChild(opt);
        });

        const phoneField = document.createElement('input');
        phoneField.type = 'tel';
        phoneField.className = 'org-input';
        phoneField.value = guest.phone || '';
        phoneField.placeholder = 'WhatsApp (opcional)';
        phoneField.maxLength = 25;
        phoneField.setAttribute('aria-label', 'Editar WhatsApp del invitado');

        const editActions = document.createElement('div');
        editActions.className = 'guest-edit-actions';

        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'btn btn-primary org-btn-sm';
        saveBtn.textContent = 'Guardar Cambios';
        saveBtn.addEventListener('click', () => {
          const updatedName = normalizeName(nameField.value);
          if (!updatedName) {
            showToast('El nombre no puede quedar vacío');
            return;
          }
          if (hasDuplicateName(updatedName, guest.id)) {
            showToast(`Ya existe otro invitado llamado "${updatedName}"`);
            return;
          }
          guest.name = updatedName;
          guest.passes = passesField.value;
          guest.phone = phoneField.value.trim();
          editingGuestId = null;
          saveGuests();
          renderGuests();
          showToast('Invitado actualizado');
        });

        const cancelBtn = document.createElement('button');
        cancelBtn.type = 'button';
        cancelBtn.className = 'btn btn-outline org-btn-sm';
        cancelBtn.textContent = 'Cancelar';
        cancelBtn.addEventListener('click', () => {
          editingGuestId = null;
          renderGuests();
        });

        editActions.append(saveBtn, cancelBtn);
        editBox.append(nameField, passesField, phoneField, editActions);
        li.appendChild(editBox);
        guestListEl.appendChild(li);
        continue;
      }

      // Cabecera del invitado
      const topRow = document.createElement('div');
      topRow.className = 'guest-item-top';

      const info = document.createElement('div');
      info.className = 'guest-item-info';

      const title = document.createElement('h3');
      title.className = 'guest-item-name';
      title.textContent = guest.name;

      const meta = document.createElement('div');
      meta.className = 'guest-item-meta';

      const statusBadge = document.createElement('button');
      statusBadge.type = 'button';
      statusBadge.className = `status-pill ${guest.sent ? 'status-pill--sent' : 'status-pill--pending'}`;
      statusBadge.textContent = guest.sent ? '✓ Enviado' : 'Pendiente';
      statusBadge.title = 'Toca para cambiar estado entre Pendiente y Enviado';
      statusBadge.addEventListener('click', () => {
        guest.sent = !guest.sent;
        saveGuests();
        renderGuests();
      });
      meta.appendChild(statusBadge);

      if (guest.passes) {
        const passTag = document.createElement('span');
        passTag.className = 'meta-tag';
        passTag.textContent =
          guest.passes === '5'
            ? '5 o más personas'
            : guest.passes === '1'
              ? '1 persona'
              : `${guest.passes} personas`;
        meta.appendChild(passTag);
      }

      if (guest.phone) {
        const phoneTag = document.createElement('span');
        phoneTag.className = 'meta-tag';
        phoneTag.textContent = guest.phone;
        meta.appendChild(phoneTag);
      }

      info.append(title, meta);

      // Acciones secundarias (Editar / Eliminar)
      const utilBtns = document.createElement('div');
      utilBtns.className = 'guest-util-btns';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'icon-action-btn';
      editBtn.textContent = 'Editar';
      editBtn.addEventListener('click', () => {
        editingGuestId = guest.id;
        renderGuests();
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'icon-action-btn icon-action-btn--danger';
      deleteBtn.textContent = 'Eliminar';
      deleteBtn.addEventListener('click', () => {
        guests = guests.filter((g) => g.id !== guest.id);
        saveGuests();
        renderGuests();
        showToast(`Se eliminó a ${guest.name}`);
      });

      utilBtns.append(editBtn, deleteBtn);
      topRow.append(info, utilBtns);

      // Link único visible (solo lectura)
      const linkPreview = document.createElement('div');
      linkPreview.className = 'guest-link-box';
      const linkText = document.createElement('code');
      linkText.textContent = personalUrl;
      linkPreview.appendChild(linkText);

      // Botones principales de envío y copia
      const actions = document.createElement('div');
      actions.className = 'guest-item-actions';

      const waBtn = document.createElement('a');
      waBtn.href = buildWhatsAppInviteUrl(guest);
      waBtn.target = '_blank';
      waBtn.rel = 'noopener noreferrer';
      waBtn.className = 'btn btn-whatsapp org-btn-sm';
      waBtn.textContent = guest.phone ? 'Enviar a su WhatsApp' : 'Enviar por WhatsApp';
      waBtn.addEventListener('click', () => {
        guest.sent = true;
        saveGuests();
        setTimeout(renderGuests, 250);
      });

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn btn-outline org-btn-sm';
      copyBtn.textContent = 'Copiar Link';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(personalUrl);
          showToast(`Link de ${guest.name} copiado`);
        } catch {
          showToast('Selecciona y copia el enlace de la tarjeta');
        }
      });

      const previewBtn = document.createElement('a');
      previewBtn.href = personalUrl;
      previewBtn.target = '_blank';
      previewBtn.rel = 'noopener noreferrer';
      previewBtn.className = 'btn btn-outline org-btn-sm';
      previewBtn.textContent = 'Ver Sobre ↗';

      actions.append(waBtn, copyBtn, previewBtn);
      li.append(topRow, linkPreview, actions);
      guestListEl.appendChild(li);
    }
  }

  orgSearch?.addEventListener('input', renderGuests);
  orgFilterStatus?.addEventListener('change', renderGuests);

  renderGuests();

  /* =========================================================
     5. PARTÍCULAS SUAVES DE NIEVE Y DESTELLOS
     ========================================================= */
  const canvas = document.getElementById('snow-canvas');
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (canvas && !prefersReducedMotion) {
    const ctx = canvas.getContext('2d');
    const particles = [];

    function resizeCanvas() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    for (let i = 0; i < 30; i++) {
      const isGold = i % 3 === 0;
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 2.2 + 1,
        speedY: Math.random() * 0.55 + 0.2,
        speedX: (Math.random() - 0.5) * 0.35,
        alpha: Math.random() * 0.4 + 0.2,
        color: isGold ? '244, 214, 120' : '255, 255, 255'
      });
    }

    function animateParticles() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.y += p.speedY;
        p.x += p.speedX;
        if (p.y > canvas.height + 5) {
          p.y = -5;
          p.x = Math.random() * canvas.width;
        }
        if (p.x > canvas.width + 5) p.x = -5;
        if (p.x < -5) p.x = canvas.width + 5;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
        ctx.fill();
      }
      requestAnimationFrame(animateParticles);
    }

    requestAnimationFrame(animateParticles);
  }
});
