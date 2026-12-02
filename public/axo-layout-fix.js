/* QuiniFut — Axo ajuste de portada y jornada cerrada v3.
 * Complemento visual: no modifica el registro de apuestas ni la validacion del cierre.
 * Cargar DESPUES de /axo-widget.js en public/index.html.
 */
(() => {
  'use strict';
  function init() {
    const user = document.getElementById('user');
    if (!user || document.documentElement.classList.contains('admin-route')) return;

    const style = document.createElement('style');
    style.id = 'axo-layout-fix-v3';
    style.textContent = `
      /* Bienvenida en la primera posicion, por encima del encabezado de jornada. */
      #user > #axoHomeWidget { margin: 9px 8px 12px !important; }
      /* El aviso de seguridad sigue activo, pero no duplica el mensaje de Axo. */
      #user.axo-closed-confirmed #roundAccessNotice { display:none !important; }
      /* El consejo solo aparece cuando la jornada permite participar. */
      #user.axo-closed-confirmed #axoPickWidget { display:none !important; }
      #user #axoPickWidget[hidden],
      #user #axoClosedWidget[hidden] { display:none !important; }
    `;
    if (!document.getElementById(style.id)) document.head.appendChild(style);

    const hero = user.querySelector('.hero');
    const welcome = document.getElementById('axoHomeWidget');
    if (hero && welcome && welcome.parentElement === user) {
      user.insertBefore(welcome, hero);
    }

    const gate = document.getElementById('roundAccessNotice');
    const sync = () => {
      const confirmedClosed = user.classList.contains('round-access-locked') &&
        /JORNADA CERRADA/i.test(gate?.textContent || '');
      user.classList.toggle('axo-closed-confirmed', confirmedClosed);
      const advice = document.getElementById('axoPickWidget');
      if (advice) advice.hidden = confirmedClosed;
      const closed = document.getElementById('axoClosedWidget');
      if (closed) closed.hidden = !confirmedClosed;
    };
    if (gate) new MutationObserver(sync).observe(gate, {childList:true, characterData:true, subtree:true});
    new MutationObserver(sync).observe(user, {attributes:true, attributeFilter:['class']});
    sync();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, {once:true});
  } else init();
})();
