/* QuiniFut: bloqueo preventivo del llenado de quinielas.
 * Agregar inmediatamente despues de /central.js en public/index.html.
 * El servidor /api/bets conserva la validacion definitiva del cierre.
 */
(() => {
  'use strict';
  const user = document.getElementById('user');
  const matches = document.getElementById('matches');
  if (!user || !matches) return;
  const banner = document.createElement('div');
  banner.id = 'roundAccessNotice';
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.style.cssText = 'padding:18px;margin:14px;border:1px solid #47687c;border-radius:10px;background:#17394c;color:#fff;font-weight:700;text-align:center';
  user.insertBefore(banner, matches);
  const style = document.createElement('style');
  style.textContent = '#user.round-access-locked #matches,#user.round-access-locked .notice,#user.round-access-locked .controls{display:none!important}#user:not(.round-access-locked) #roundAccessNotice{display:none!important}';
  document.head.appendChild(style);
  let access = 'checking';
  let serverOffset = 0;
  let closeAt = null;
  let pending = false;
  let lastSuccessAt = 0;
  const maxFreshMs = 15000;
  const primary = user.querySelector('button.primary');
  function locked() {
    return access !== 'open' || Date.now() - lastSuccessAt > maxFreshMs ||
      (Number.isFinite(closeAt) && Date.now() + serverOffset >= closeAt);
  }
  function paint() {
    const blocked = locked();
    user.classList.toggle('round-access-locked', blocked);
    if (primary && primary.textContent !== 'REGISTRANDO...') primary.disabled = blocked;
    if (blocked) banner.textContent = access === 'checking'
      ? 'Verificando si la jornada está abierta…'
      : access === 'error' ? 'No se pudo verificar la jornada. Por seguridad, el llenado está temporalmente deshabilitado.'
      : '🔒 JORNADA CERRADA. Ya no se aceptan participaciones. Puedes consultar resultados y clasificación.';
    return !blocked;
  }
  async function check() {
    if (pending) return;
    pending = true;
    try {
      const response = await fetch('/api/config', { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw new Error('No se pudo verificar la jornada');
      const fresh = await response.json();
      if (typeof fresh.isClosed !== 'boolean' || !fresh.serverNow || !Array.isArray(fresh.teams)) throw new Error('Respuesta incompleta');
      const changed = cfg.round !== fresh.round || JSON.stringify(cfg.teams) !== JSON.stringify(fresh.teams);
      cfg = fresh;
      serverOffset = Date.parse(fresh.serverNow) - Date.now();
      if (!Number.isFinite(serverOffset)) throw new Error('Hora del servidor inválida');
      closeAt = fresh.closeAt ? Date.parse(fresh.closeAt) : NaN;
      access = fresh.isClosed || fresh.closed === true ? 'closed' : 'open';
      lastSuccessAt = Date.now();
      if (changed) { picks = []; render(); }
      paint();
    } catch (error) {
      access = 'error';
      paint();
    } finally {
      pending = false;
    }
  }
  // Evita interacciones durante verificaciones pendientes o con jornada cerrada.
  user.addEventListener('click', (event) => {
    if (!locked()) return;
    const target = event.target.closest('button');
    if (!target || target.id === 'userTab') return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  paint();
  void check();
  setInterval(check, 5000);
  setInterval(paint, 1000);
  window.addEventListener('pageshow', check);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void check(); });
})();
