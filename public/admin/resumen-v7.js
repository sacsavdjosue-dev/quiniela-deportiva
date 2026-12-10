/* ----- RESUMEN ADMINISTRATIVO V5 ----- */
/* QuiniFut Administracion V5 - resumen informativo y accesos a secciones existentes.
 * No guarda ni modifica informacion. Conservar los modulos funcionales originales.
 */
(() => {
  'use strict';
  const match = /^\/admin\/(configuracion|pagos)\/?$/.exec(location.pathname);
  if (!match) return;
  const section = match[1];
  const el = (tag, klass, value) => {
    const node = document.createElement(tag);
    if (klass) node.className = klass;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const money = cents => (Number(cents || 0) / 100).toLocaleString('es-MX', {
    style: 'currency', currency: 'MXN'
  });
  let serial = 0;

  const css = el('style');
  css.id = 'qf-admin-summary-v5-style';
  css.textContent = `
    #adminContent .qf-admin-overview{background:#123448;border:1px solid #527986;border-radius:12px;padding:12px;margin:11px 0 14px;min-width:0;color:#f5f8f9}
    #adminContent .qf-admin-overview-header{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
    #adminContent .qf-admin-overview h2{font-size:15px;line-height:1.3;margin:0;color:#f4f9fb}
    #adminContent .qf-admin-overview-header button{padding:7px 10px;font-size:11px;background:#284e60;color:white;border:1px solid #718e9b;border-radius:7px}
    #adminContent .qf-admin-overview-round{font-size:11px;color:#cce3e9;margin:8px 0 10px;overflow-wrap:anywhere}
    #adminContent .qf-admin-overview-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
    #adminContent .qf-admin-overview-metrics>div{background:#0b2537;border:1px solid #385b6e;border-radius:8px;padding:9px;min-width:0}
    #adminContent .qf-admin-overview-metrics small{display:block;font-size:10px;color:#d0dfe4;line-height:1.35}
    #adminContent .qf-admin-overview-metrics strong{display:block;font-size:14px;color:white;overflow-wrap:anywhere;margin-top:5px}
    #adminContent .qf-admin-overview-metrics .qf-admin-state-open{color:#d5f235}
    #adminContent .qf-admin-overview-metrics .qf-admin-state-closed{color:#ffd6a2}
    #adminContent .qf-admin-shortcuts{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
    #adminContent .qf-admin-shortcuts button{flex:1 1 135px;background:#244d60;color:#f8fdff;border:1px solid #5d8193;border-radius:7px;padding:10px 6px;font-size:11px;font-weight:800}
    #adminContent .qf-admin-shortcuts button:hover{background:#31677a}
    #adminContent .qf-admin-shortcuts button:focus-visible,#adminContent .qf-admin-overview-header button:focus-visible{outline:3px solid #d5f235;outline-offset:2px}
    #adminContent .qf-admin-overview-note{font-size:10px;color:#b5cbd4;margin:9px 0 0;line-height:1.4}
    @media(min-width:700px){#adminContent .qf-admin-overview-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}}
  `;
  if (!document.getElementById(css.id)) document.head.append(css);

  async function getJSON(path) {
    const response = await fetch(path, {credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
    if (!response.ok) throw Error('No se pudo consultar el resumen (HTTP ' + response.status + ').');
    return response.json();
  }
  function reveal(targetPage, key) {
    if (targetPage !== section) {
      location.assign('/admin/' + targetPage + '?seccion=' + encodeURIComponent(key));
      return;
    }
    const detail = document.querySelector('#adminContent details.qa-accordion[data-section="' + key + '"]');
    if (!detail) return;
    detail.open = true;
    detail.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function card(label) {
    const box = el('div');
    box.append(el('small','',label),el('strong','','—'));
    return box;
  }
  async function refresh(panel) {
    if (!panel?.isConnected) return;
    const current = ++serial;
    const vals = [...panel.querySelectorAll('.qf-admin-overview-metrics strong')];
    const round = panel.querySelector('.qf-admin-overview-round');
    round.textContent = 'Consultando jornada y cobranza…';
    try {
      const [config, rounds] = await Promise.all([
        getJSON('/api/config'), getJSON('/api/admin/rounds')
      ]);
      const active = Array.isArray(rounds) ? rounds.find(x => x.is_active === true) : null;
      const totals = await getJSON('/api/admin/payments/rounds-summary?' +
        new URLSearchParams({roundId: active ? String(active.id) : ''}).toString());
      if (current !== serial || !panel.isConnected) return;
      round.textContent = (config.title || 'QuiniFut') + ' · ' + (config.round || 'Sin jornada') +
        (active ? ' · Jornada activa' : ' · Sin jornada activa');
      vals[0].textContent = config.isClosed ? 'CERRADA' : 'ABIERTA';
      vals[0].className = config.isClosed ? 'qf-admin-state-closed' : 'qf-admin-state-open';
      vals[1].textContent = String(Number(totals.registrations || 0));
      vals[2].textContent = money(totals.validated_cents);
      vals[3].textContent = money(totals.balance_cents);
    } catch (error) {
      if (current !== serial || !panel.isConnected) return;
      round.textContent = 'No se pudo cargar el resumen. ' + error.message;
      vals.forEach(value => {value.textContent = '—'; value.className = '';});
    }
  }
  function mount() {
    if (typeof unlocked !== 'undefined' && !unlocked) return;
    const root = document.getElementById('adminContent');
    const nav = document.getElementById('privateAdminNav');
    if (!root || !nav) return;
    let panel = root.querySelector('#qfAdminOverviewV5');
    if (!panel) {
      panel = el('section','qf-admin-overview');
      panel.id = 'qfAdminOverviewV5';
      panel.setAttribute('aria-label','Resumen administrativo');
      const heading = el('div','qf-admin-overview-header');
      heading.append(el('h2','','RESUMEN ADMINISTRATIVO'));
      const reload = el('button','','ACTUALIZAR RESUMEN');
      reload.type = 'button';
      reload.addEventListener('click',() => {void refresh(panel);});
      heading.append(reload);
      const round = el('p','qf-admin-overview-round','Consultando datos…');
      const metrics = el('div','qf-admin-overview-metrics');
      ['Estado de jornada','Folios de la jornada','Cobrado validado','Saldo por cobrar'].forEach(title => metrics.append(card(title)));
      const shortcuts = el('div','qf-admin-shortcuts');
      const actions = section === 'configuracion' ? [
        ['JORNADAS','configuracion','jornadas'],
        ['INFORMACIÓN GENERAL','configuracion','general'],
        ['PARTIDOS Y ESCUDOS','configuracion','partidos'],
        ['CIERRE','configuracion','cierre'],
        ['RESULTADOS','configuracion','resultados'],
        ['IR A PAGOS','pagos','cobros']
      ] : [
        ['QUINIELAS Y PAGOS','pagos','cobros'],
        ['CONCILIACIÓN','pagos','conciliacion'],
        ['JORNADAS','configuracion','jornadas'],
        ['RESULTADOS','configuracion','resultados']
      ];
      actions.forEach(([title,page,key]) => {
        const button = el('button','',title);
        button.type = 'button';
        button.addEventListener('click',() => reveal(page,key));
        shortcuts.append(button);
      });
      panel.append(heading,round,metrics,shortcuts,
        el('p','qf-admin-overview-note','Resumen informativo de la jornada activa. Para modificar datos, utiliza los módulos existentes.'));
      nav.after(panel);
      const target = new URLSearchParams(location.search).get('seccion');
      if (target) {
        const valid = section === 'configuracion'
          ? ['jornadas','general','partidos','cierre','resultados','respaldo']
          : ['cobros','conciliacion'];
        if (valid.includes(target)) setTimeout(() => reveal(section,target),80);
      }
    }
    void refresh(panel);
  }
  const originalRender = window.adminRender;
  if (typeof originalRender === 'function') {
    window.adminRender = function(...args) {
      const result = originalRender.apply(this,args);
      mount();
      return result;
    };
  }
  mount();
  // QUINIFUT_ADMIN_V7_1_1_AUTO_REFRESH: recargar resumen al guardar un abono.
  document.addEventListener('quinifut:payment-updated', () => {
    const panel = document.getElementById('qfAdminOverviewV5');
    if (panel) void refresh(panel);
  });
  document.addEventListener('visibilitychange',() => {
    if (!document.hidden) {
      const panel = document.getElementById('qfAdminOverviewV5');
      if (panel) void refresh(panel);
    }
  });
})();

