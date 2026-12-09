/* QuiniFut - Guardado independiente de informacion general y cierre (V1).
 * No modifica partidos, escudos ni apuestas: toma configuracion fresca del servidor
 * y sustituye SOLO campos generales, mediante el API existente /api/config.
 */
(() => {
  'use strict';
  if (!/^\/admin\/configuracion\/?$/.test(location.pathname)) return;

  let saving = false;
  const $ = id => document.getElementById(id);
  const fmtDate = v => v ? new Date(v).toLocaleString('es-MX', {
    timeZone:'America/Mexico_City', dateStyle:'medium', timeStyle:'short'
  }) : '';
  const datePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/;

  function status(message, isError = false) {
    for (const el of document.querySelectorAll('.qf-general-save-status')) {
      el.textContent = message;
      el.style.color = isError ? '#ffd18c' : '#b9f5c9';
    }
  }

  async function guardarInformacionGeneral() {
    if (saving) return;
    const title = $('aTitle')?.value.trim();
    const round = $('aRound')?.value.trim();
    const deadline = $('aDeadline')?.value.trim() ?? '';
    const phone = $('aPhone')?.value.trim() ?? '';
    const cost = Number($('aCost')?.value);
    const matchCount = Number($('aMatchCount')?.value);
    const closeAt = $('aCloseAt')?.value.trim() ?? '';
    const closed = Boolean($('aClosed')?.checked);

    if (!title || title.length > 120 || !round || round.length > 120 || deadline.length > 120) {
      return status('Revisa el nombre del sorteo, la jornada y la fecha descriptiva (máximo 120 caracteres).', true);
    }
    if (!/^[\d+\s()-]{0,25}$/.test(phone)) return status('El WhatsApp autorizado tiene un formato inválido.', true);
    if (!Number.isInteger(cost) || cost < 1 || cost > 10000) return status('El costo debe ser un número entero entre $1 y $10,000.', true);
    if (closeAt && (!datePattern.test(closeAt) || !Number.isFinite(Date.parse(closeAt)))) {
      return status('Fecha de cierre inválida. Ejemplo: 2026-12-15T16:00:00-06:00', true);
    }

    saving = true;
    document.querySelectorAll('.qf-general-save-button').forEach(b => { b.disabled = true; b.textContent = 'GUARDANDO…'; });
    status('Guardando información general y estado de jornada…');
    try {
      // Evitar sobrescribir cambios de partidos o escudos NO guardados en el formulario.
      // Obtener primero la última configuración confirmada en el servidor.
      const currentResponse = await fetch('/api/config', { credentials:'same-origin', cache:'no-store' });
      if (!currentResponse.ok) throw new Error('No se pudo consultar la configuración vigente.');
      const current = await currentResponse.json();
      if (matchCount !== Number(current.matchCount)) {
        throw new Error('Se cambió la cantidad de partidos. Para guardar ese cambio usa «Guardar cambios» en Partidos y escudos; el botón general no modifica encuentros.');
      }
      const { isClosed, serverNow, ...existing } = current;
      const updated = { ...existing, title, round, deadline, phone, cost, closeAt, closed };
      // El endpoint del servidor exige la configuración completa. Los equipos
      // proceden SIEMPRE del servidor, no de entradas sin guardar en pantalla.
      const saveResponse = await fetch('/api/config', {
        method:'PUT', credentials:'same-origin', cache:'no-store',
        headers:{'Content-Type':'application/json'}, body:JSON.stringify(updated)
      });
      let result = {};
      try { result = await saveResponse.json(); } catch {}
      if (!saveResponse.ok) throw new Error(result.error || `No se pudo guardar (HTTP ${saveResponse.status}).`);
      // Actualizar la copia local, sin regenerar el formulario ni borrar picks.
      if (typeof cfg !== 'undefined') cfg = updated;
      const stillClosed = closed || Boolean(closeAt && Date.now() >= Date.parse(closeAt));
      let note = 'Información general y cierre guardados correctamente.';
      if (!closed && stillClosed) note += ' Atención: la fecha de cierre ya venció; establece una fecha futura para abrir la jornada.';
      else if (closed) note += ' La jornada está cerrada manualmente.';
      else note += closeAt ? ` La jornada permanece abierta hasta ${fmtDate(closeAt)}.` : ' Jornada abierta sin cierre automático.';
      status(note);
    } catch (error) {
      status(error.message || 'Error guardando información general.', true);
    } finally {
      saving = false;
      document.querySelectorAll('.qf-general-save-button').forEach(b => {
        b.disabled = false;
        b.textContent = b.dataset.qfLabel;
      });
    }
  }

  function addAction(panel, label) {
    if (!panel || panel.querySelector('.qf-general-save-button')) return;
    const container = document.createElement('div');
    container.className = 'qf-general-save-actions';
    container.style.cssText = 'margin:14px 0 4px;display:grid;gap:8px;';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'qf-general-save-button';
    button.dataset.qfLabel = label;
    button.textContent = label;
    button.style.cssText = 'width:100%;padding:12px 10px;border:0;border-radius:9px;background:#d5f235;color:#102238;font-weight:900;cursor:pointer;';
    button.addEventListener('click', guardarInformacionGeneral);
    const line = document.createElement('p');
    line.className = 'qf-general-save-status';
    line.setAttribute('role', 'status');
    line.setAttribute('aria-live', 'polite');
    line.style.cssText = 'font-size:12px;line-height:1.5;margin:0;color:#b9f5c9;';
    const description = document.createElement('small');
    description.textContent = 'Guarda información general y cierre, sin modificar partidos ni escudos.';
    description.style.cssText = 'font-size:11px;color:#c7dbe4;';
    container.append(button, line, description);
    panel.append(container);
  }

  function install() {
    const root = $('configOnlyPanel');
    if (!root || root.hidden || !$('aTitle')) return;
    const general = root.querySelector('details.qa-accordion[data-section="general"] .qa-accordion-content');
    const closing = root.querySelector('details.qa-accordion[data-section="cierre"] .qa-accordion-content');
    addAction(general, 'GUARDAR INFORMACIÓN GENERAL');
    addAction(closing, 'GUARDAR ESTADO DE JORNADA');
  }
  // Admin panel se construye tras iniciar sesión y puede reconstruirse.
  if (typeof adminRender === 'function') {
    const originalRender = adminRender;
    adminRender = function(...args) {
      const output = originalRender.apply(this, args);
      install();
      return output;
    };
  }
  install();
})();
