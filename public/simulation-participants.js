/* QUINIFUT_SIMULADOR_V14: filtrado por nombre/folio y posicion por CADA quiniela.
 * Una fila por combinacion, incluso cuando varias pertenecen al mismo folio.
 * Mantiene acceso al listado completo y no altera resultados oficiales.
 */
(() => {
  'use strict';
  const matches = document.getElementById('simMatches');
  const output = document.getElementById('simScore');
  if (!matches || !output) return;
  const make = (tag, value, css) => {
    const e = document.createElement(tag);
    if (value !== undefined) e.textContent = value;
    if (css) e.className = css;
    return e;
  };
  const wrap = make('div', undefined, 'sim-participants');
  wrap.id = 'simulatedParticipantResults';
  wrap.append(make('h3', 'Resultados de las quinielas'));
  const status = make('p', 'Selecciona resultados o pulsa RESULTADOS AL AZAR.', 'muted');
  status.setAttribute('role', 'status');
  const searchBox = make('div', undefined, 'sim-participant-search');
  const label = make('label', '🔎 Buscar por nombre o folio', 'sim-participant-search-label');
  label.htmlFor = 'simParticipantSearch';
  const row = make('div', undefined, 'sim-participant-search-row');
  const search = make('input');
  search.id = 'simParticipantSearch';
  search.type = 'search';
  search.maxLength = 100;
  search.autocomplete = 'off';
  search.placeholder = 'Escribe tu nombre o folio…';
  const clear = make('button', 'VER TODOS', 'secondary');
  clear.type = 'button';
  clear.disabled = true;
  row.append(search, clear);
  searchBox.append(label, row);
  const list = make('div');
  list.id = 'simParticipantRows';
  const more = make('button', 'MOSTRAR MÁS', 'secondary');
  more.type = 'button';
  more.hidden = true;
  wrap.append(status, searchBox, list, more);
  output.insertAdjacentElement('afterend', wrap);

  let all = [], visible = [], shown = 0, total = 0;
  let timer = null, controller = null, requestNum = 0;
  const PAGE = 40;
  const norm = value => String(value ?? '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-MX').trim().replace(/\s+/g, ' ');
  const sequence = s => String(s || '').split('').join(' ');

  function draw(reset = false) {
    if (reset) { shown = 0; list.replaceChildren(); }
    const page = visible.slice(shown, shown + PAGE);
    shown += page.length;
    for (const bet of page) {
      const item = make('div', undefined, 'leader-row');
      const detail = make('div');
      detail.append(make('strong', (bet.rank == null ? '—' : '#' + bet.rank) + ' · ' + (bet.participant || 'Participante')));
      detail.append(make('small', 'Folio: ' + bet.folio + ' · Quiniela ' + bet.combinationIndex));
      const picks = bet.combination || bet.bestCombination;
      if (typeof picks === 'string' && /^[LEV]{10,11}$/.test(picks)) {
        detail.append(make('small', 'Combinación: ' + sequence(picks), 'sim-best-combination'));
      }
      item.append(detail, make('span', bet.bestScore + ' / ' + total + ' aciertos', 'score'));
      list.append(item);
    }
    if (!visible.length && norm(search.value) && all.length) {
      list.append(make('p', 'No se encontraron quinielas con ese nombre o folio.', 'sim-participant-empty'));
    }
    more.hidden = shown >= visible.length;
    more.textContent = 'MOSTRAR MÁS (' + (visible.length - shown) + ' restantes)';
  }
  function applyFilter() {
    const query = norm(search.value);
    visible = query ? all.filter(bet => norm((bet.participant || '') + ' ' + (bet.folio || '')).includes(query)) : all;
    clear.disabled = !search.value;
    // Sin contador de coincidencias ni explicacion sobre posiciones.
    draw(true);
  }
  search.addEventListener('input', applyFilter);
  clear.addEventListener('click', () => { search.value = ''; applyFilter(); });
  more.addEventListener('click', () => draw());

  function invalidate() {
    clearTimeout(timer);
    if (controller) controller.abort();
    requestNum++;
  }
  function update() {
    invalidate();
    const current = requestNum;
    const outcomes = [...matches.querySelectorAll('select[data-i]')].map(node => node.value || null);
    if (![10,11].includes(outcomes.length)) {
      status.textContent = 'Cargando encuentros de la jornada…';
      all = []; applyFilter(); return;
    }
    if (outcomes.slice(0,-1).filter(x => x === 'S').length > 1) {
      status.textContent = 'El comodín solo puede sustituir un encuentro suspendido.';
      all = []; applyFilter(); return;
    }
    if (!outcomes.some(x => ['L','E','V'].includes(x))) {
      status.textContent = 'Selecciona resultados para consultar la clasificación.';
      all = []; applyFilter(); return;
    }
    status.textContent = 'Calculando aciertos por quiniela…';
    timer = setTimeout(async () => {
      controller = new AbortController();
      try {
        const response = await fetch('/api/participant/simulated-results', {
          method:'POST', cache:'no-store', signal:controller.signal,
          headers:{'Content-Type':'application/json',Accept:'application/json'},
          body:JSON.stringify({outcomes})
        });
        const data = await response.json().catch(() => { throw Error('Respuesta no válida del servidor.'); });
        if (response.status === 409) document.dispatchEvent(new Event('sim:official-conflict'));
        if (!response.ok) throw Error(data.error || 'No se pudieron calcular los resultados.');
        if (current !== requestNum) return;
        all = Array.isArray(data.rankings) ? data.rankings : [];
        total = Number(data.scoredMatches || 0);
        status.textContent = 'Clasificación hipotética por quiniela · ' + total + ' encuentros puntuados.';
        applyFilter();
      } catch (err) {
        if (current !== requestNum || err.name === 'AbortError') return;
        all = []; applyFilter();
        status.textContent = 'No se pudieron consultar los resultados: ' + err.message;
      }
    }, 250);
  }
  matches.addEventListener('change', event => { if (event.target.matches('select[data-i]')) update(); });
  document.getElementById('randomSim')?.addEventListener('click', update);
  document.getElementById('clearSim')?.addEventListener('click', update);
  const style = document.createElement('style');
  style.id = 'simParticipantSearchStylesV14';
  style.textContent = `
  .sim-participants{margin:12px 0 0;padding-top:11px;border-top:1px solid #4c6b7a}
  .sim-participants h3{margin:4px 0 5px;font-size:16px}
  .sim-participants .leader-row{padding:9px 2px}
  .sim-participants .leader-row .score{font-size:15px;white-space:nowrap}
  .sim-participants .sim-best-combination{font-family:ui-monospace,Consolas,monospace;letter-spacing:.03em;color:#eaf6bc;font-weight:750;white-space:normal;overflow-wrap:anywhere}
  .sim-participants button[hidden]{display:none!important}
  .sim-participants>button{margin:10px 0;width:100%}
  #simulatedParticipantResults .sim-participant-search{margin:10px 0 4px}
  #simulatedParticipantResults .sim-participant-search-label{display:block;color:#ecf8ed;font-size:12px;font-weight:800;margin-bottom:6px}
  #simulatedParticipantResults .sim-participant-search-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:stretch}
  #simulatedParticipantResults #simParticipantSearch{width:100%;min-width:0;max-width:none;box-sizing:border-box;font-size:13px;min-height:36px}
  #simulatedParticipantResults .sim-participant-search-row button{font-size:10px;padding:8px 10px;min-width:80px;white-space:nowrap}
  #simulatedParticipantResults .sim-participant-empty{border:1px solid #4b7383;background:#15394b;border-radius:7px;padding:12px;font-size:12px;line-height:1.5}
  @media(max-width:390px){#simulatedParticipantResults #simParticipantSearch{font-size:12px}#simulatedParticipantResults .sim-participant-search-row button{font-size:9px;min-width:69px;padding:7px 6px}}
  `;
  document.head.append(style);
})();
