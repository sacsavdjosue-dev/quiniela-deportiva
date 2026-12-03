/* QuiniFut – Axo junto al botón de registro, sin cambiar el envío de apuestas. */
(() => {
  'use strict';

  function init() {
    if (document.documentElement.classList.contains('admin-route')) return;
    const user = document.getElementById('user');
    const name = document.getElementById('participant');
    const phone = document.getElementById('participantPhone');
    const button = user?.querySelector('.controls button.primary');
    if (!user || !name || !phone || !button || document.getElementById('axoRegisterAction')) return;

    const row = document.createElement('div');
    row.id = 'axoRegisterAction';
    row.className = 'axo-register-action';
    const mascot = document.createElement('img');
    mascot.className = 'axo-register-mascot';
    mascot.src = '/assets/axo/axo-registro.png';
    mascot.alt = 'Axo, la mascota de QuiniFut, celebrando';
    mascot.loading = 'lazy';
    mascot.decoding = 'async';
    mascot.hidden = true;
    row.appendChild(mascot);
    button.parentNode.insertBefore(row, button);
    row.appendChild(button);

    function update() {
      const nameValid = name.value.trim().length > 0;
      const phoneValid = /^\d{10}$/.test(phone.value.replace(/\D/g, ''));
      const closed = user.classList.contains('round-access-locked') ||
        user.classList.contains('axo-closed-confirmed');
      const visible = nameValid && phoneValid && !closed;
      mascot.hidden = !visible;
      row.classList.toggle('axo-register-action--ready', visible);
    }

    name.addEventListener('input', update);
    phone.addEventListener('input', update);
    new MutationObserver(update).observe(user, { attributes: true, attributeFilter: ['class'] });
    update();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
