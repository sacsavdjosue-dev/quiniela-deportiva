/* QuiniFut Admin V5 - modulos originales unificados, sin alterar su codigo */
/* ----- MODULO ORIGINAL: partidos-compactos-v2.js ----- */
/* QuiniFut: Partidos y escudos compactos V2 (09-12-2026).
 * 1 fila por encuentro en orden: No. | Escudo local | Local | Visitante | Escudo visitante.
 * No cambia los endpoints, ni el sistema de apuestas ni los datos de la base.
 * Mantiene los identificadores de vista previa que requieren uploadLogo/removeLogo.
 */
(() => {
  'use strict';
  if (!/^\/admin\/configuracion\/?$/.test(location.pathname)) return;
  // CSS integrado para no depender de otro archivo y evitar fallos de caché.
  if (!document.getElementById('qf-partidos-compactos-v2-style')) {
    const style = document.createElement('style');
    style.id = 'qf-partidos-compactos-v2-style';
    style.textContent = "/* Editor de partidos y escudos: una fila por encuentro */\n#editor .qf-match-scroll{overflow-x:auto;max-width:100%;border:1px solid #436477;border-radius:12px;background:#102238;scrollbar-width:thin}\n#editor .qf-match-table{width:100%;min-width:680px;border-collapse:collapse;table-layout:fixed;font-family:inherit}\n#editor .qf-match-table th{background:#214353;color:#e3f9fe;font-size:11px;padding:11px 6px;text-align:center;line-height:1.35}\n#editor .qf-match-table th:nth-child(1){width:70px}\n#editor .qf-match-table th:nth-child(2),#editor .qf-match-table th:nth-child(5){width:106px}\n#editor .qf-match-table td{padding:9px 6px;border-top:1px solid #385666;text-align:center;vertical-align:middle}\n#editor .qf-match-table tbody tr:nth-child(even){background:#183448}\n#editor .qf-match-table tbody tr.qf-wildcard-row{background:#244536}\n#editor .qf-match-number strong{display:block;color:#d5f235;font-size:16px}\n#editor .qf-match-number small{display:block;color:#d5f235;font-weight:900;font-size:9px;margin-top:4px}\n#editor .qf-match-table input[data-i]{width:100%;min-width:0;box-sizing:border-box;background:#f3f7f9;border:1px solid #a8bbc5;color:#102238;font-size:12px;padding:9px 7px;border-radius:7px;margin:0}\n#editor .qf-logo-cell{display:flex;align-items:center;flex-direction:column;gap:5px;min-width:0}\n#editor .qf-logo-preview{width:45px;height:45px;padding:3px;object-fit:contain;background:#fff;border-radius:7px;display:block;margin:0}\n#editor .qf-logo-actions{display:flex;align-items:center;gap:3px;justify-content:center}\n#editor .qf-logo-upload,#editor .qf-logo-remove{font-size:9px!important;font-weight:800;line-height:1.2;cursor:pointer;padding:5px 3px!important;border-radius:4px;border:1px solid #678092;background:#2b5064;color:#fff;white-space:nowrap;margin:0!important}\n#editor .qf-logo-upload{position:relative;overflow:hidden}\n#editor .qf-logo-upload input[type=file]{position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;left:0;top:0;padding:0;border:0}\n#editor .qf-logo-upload:focus-within{outline:2px solid #d5f235;outline-offset:2px}\n#editor .qf-logo-remove{background:#53343b;border-color:#90666e}\n#editor .qf-match-help{color:#c4dce5;font-size:11px;line-height:1.5;margin:8px 0 12px}\n#editor .qf-match-scroll:focus-visible{outline:2px solid #d5f235;outline-offset:3px}\n@media(max-width:520px){#editor .qf-match-table{min-width:650px}#editor .qf-match-table td{padding:7px 4px}}\n";
    document.head.appendChild(style);
  }


  function create(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function badgeLogo(team, index, side) {
    const cell = create('div', 'qf-logo-cell');
    const image = create('img', 'qf-logo-preview');
    image.id = `preview-${index}-${side}`; // ID requerido por uploadLogo / removeLogo originales.
    image.alt = `Escudo ${side === 'home' ? 'local' : 'visitante'} del encuentro ${index + 1}`;
    const logo = team[side + 'Logo'];
    if (logo) image.src = logo;
    else { image.style.opacity = '.32'; image.alt = 'Escudo sin cargar'; }
    cell.append(image);

    const controls = create('div', 'qf-logo-actions');
    const upload = create('label', 'qf-logo-upload', 'CAMBIAR');
    upload.title = 'Seleccionar escudo PNG, JPG o WebP';
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = 'image/png,image/jpeg,image/webp';
    file.setAttribute('aria-label', `Cambiar escudo ${side === 'home' ? 'local' : 'visitante'} del encuentro ${index + 1}`);
    file.addEventListener('change', event => uploadLogo(event, index, side));
    upload.append(file);
    const remove = create('button', 'qf-logo-remove', 'QUITAR');
    remove.type = 'button';
    remove.title = 'Quitar escudo';
    remove.setAttribute('aria-label', `Quitar escudo ${side === 'home' ? 'local' : 'visitante'} del encuentro ${index + 1}`);
    remove.addEventListener('click', () => removeLogo(index, side));
    controls.append(upload, remove);
    cell.append(controls);
    return cell;
  }

  function installEditor() {
    const editor = document.getElementById('editor');
    if (!editor || editor.dataset.compactReady === '2' || !Array.isArray(cfg?.teams)) return;

    // Preservar los nombres pendientes de guardar antes de sustituir las tarjetas anteriores.
    const names = cfg.teams.map((team, index) => ({
      ...team,
      home: editor.querySelector(`[data-i="${index}"][data-k="home"]`)?.value ?? team.home,
      away: editor.querySelector(`[data-i="${index}"][data-k="away"]`)?.value ?? team.away
    }));
    const shell = create('div', 'qf-match-scroll');
    shell.tabIndex = 0;
    shell.setAttribute('role', 'region');
    shell.setAttribute('aria-label', 'Editor de partidos y escudos: desplazamiento horizontal');
    const table = create('table', 'qf-match-table');
    const head = create('thead');
    const rowHeader = create('tr');
    for (const label of ['Encuentros', 'Escudo local', 'Local', 'Visitante', 'Escudo visitante']) {
      rowHeader.append(create('th', '', label));
    }
    head.append(rowHeader);
    const body = create('tbody');
    for (const [index, team] of names.entries()) {
      const row = create('tr', index === names.length - 1 ? 'qf-wildcard-row' : '');
      const number = create('td', 'qf-match-number');
      number.append(create('strong', '', String(index + 1).padStart(2, '0')));
      if (index === names.length - 1) number.append(create('small', '', 'COMODÍN'));
      row.append(number);
      const homeLogo = create('td');homeLogo.append(badgeLogo(team, index, 'home'));row.append(homeLogo);
      const local = create('td');local.append(nameInput(team.home, index, 'home', 'Equipo local'));row.append(local);
      const away = create('td');away.append(nameInput(team.away, index, 'away', 'Equipo visitante'));row.append(away);
      const awayLogo = create('td');awayLogo.append(badgeLogo(team, index, 'away'));row.append(awayLogo);
      body.append(row);
    }
    table.append(head, body);shell.append(table);
    const help = create('p', 'qf-match-help', 'Una fila por encuentro. Pulsa CAMBIAR para subir el escudo o QUITAR para eliminarlo. Desplaza la tabla lateralmente en pantallas pequeñas. El último encuentro es el comodín.');
    editor.replaceChildren(help, shell);
    editor.dataset.compactReady = '2';
  }

  function nameInput(value, index, side, placeholder) {
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 80;
    input.required = true;
    input.value = value ?? '';
    input.placeholder = placeholder;
    input.dataset.i = String(index);
    input.dataset.k = side;
    input.setAttribute('aria-label', `${placeholder}, encuentro ${index + 1}`);
    return input;
  }

  // Se ejecuta después de que admin-accordion y guardar-general construyan su interfaz.
  const previousAdminRender = adminRender;
  adminRender = function (...args) {
    const result = previousAdminRender.apply(this, args);
    installEditor();
    return result;
  };
  installEditor();
})();

;
/* ----- MODULO ORIGINAL: partidos-ancho-v3.js ----- */
/*
 * QuiniFut - Ajuste de ancho del editor de Partidos y escudos V3.
 * Complemento del archivo partidos-compactos-v2.js.
 * No modifica funciones de registro, apuestas, cierre ni guardado.
 */
(() => {
  'use strict';
  if (!/^\/admin\/configuracion\/?$/.test(location.pathname)) return;

  document.documentElement.classList.add('qf-editor-wide');
  if (document.getElementById('qf-editor-wide-style-v3')) return;

  const style = document.createElement('style');
  style.id = 'qf-editor-wide-style-v3';
  style.textContent = `
    /* Solo se amplía Configuración; el panel de pagos y la página pública no cambian. */
    html.qf-editor-wide body > .wrap,
    html.qf-editor-wide .wrap {
      width: calc(100% - 18px) !important;
      max-width: 1180px !important;
      margin: 9px auto !important;
      padding: 4px !important;
    }
    html.qf-editor-wide #admin,
    html.qf-editor-wide #adminContent,
    html.qf-editor-wide #configOnlyPanel,
    html.qf-editor-wide #configOnlyPanel .qa-accordion,
    html.qf-editor-wide #configOnlyPanel .qa-accordion-content,
    html.qf-editor-wide #editor {
      min-width: 0;
      max-width: 100%;
      box-sizing: border-box;
    }
    html.qf-editor-wide #editor .qf-match-scroll {
      overflow-x: auto;
      width: 100%;
      max-width: 100%;
    }
    /* Elimina el mínimo anterior de 680 / 650 px. */
    html.qf-editor-wide #editor .qf-match-table {
      width: 100% !important;
      min-width: 0 !important;
      max-width: none;
      table-layout: fixed !important;
      border-collapse: collapse;
    }
    html.qf-editor-wide #editor .qf-match-table th,
    html.qf-editor-wide #editor .qf-match-table td {
      box-sizing: border-box;
      min-width: 0;
      overflow: hidden;
      padding: 8px 5px;
      text-align: center;
      vertical-align: middle;
    }
    html.qf-editor-wide #editor .qf-match-table th {
      font-size: 11px;
      line-height: 1.2;
      overflow-wrap: anywhere;
      white-space: normal;
    }
    html.qf-editor-wide #editor .qf-match-table th:nth-child(1) {width: 65px;}
    html.qf-editor-wide #editor .qf-match-table th:nth-child(2),
    html.qf-editor-wide #editor .qf-match-table th:nth-child(5) {width: 119px;}
    html.qf-editor-wide #editor .qf-match-table input[data-i] {
      box-sizing: border-box !important;
      display: block;
      width: 100% !important;
      min-width: 0 !important;
      max-width: 100%;
      margin: 0;
      padding: 8px 7px;
      font-size: 13px;
    }
    html.qf-editor-wide #editor .qf-logo-preview {
      width: 43px;
      height: 43px;
      max-width: 100%;
      object-fit: contain;
    }
    html.qf-editor-wide #editor .qf-logo-actions {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      justify-content: center;
      gap: 3px;
      min-width: 0;
    }
    html.qf-editor-wide #editor .qf-logo-upload,
    html.qf-editor-wide #editor .qf-logo-remove {
      font-size: 9px !important;
      padding: 5px 3px !important;
      max-width: 100%;
    }
    html.qf-editor-wide #editor .qf-match-number strong {font-size: 15px;}

    /* Tabletas y ventanas medianas: los controles de escudos se apilan. */
    @media (max-width: 760px) {
      html.qf-editor-wide #admin {padding: 10px !important;}
      html.qf-editor-wide #configOnlyPanel .qa-accordion-content {padding: 10px 8px !important;}
      html.qf-editor-wide #editor .qf-match-table th:nth-child(1) {width: 44px;}
      html.qf-editor-wide #editor .qf-match-table th:nth-child(2),
      html.qf-editor-wide #editor .qf-match-table th:nth-child(5) {width: 77px;}
      html.qf-editor-wide #editor .qf-match-table td {padding: 7px 3px;}
      html.qf-editor-wide #editor .qf-match-table th {padding: 8px 3px;font-size: 9px;}
      html.qf-editor-wide #editor .qf-logo-actions {flex-direction: column;gap: 3px;width: 100%;}
      html.qf-editor-wide #editor .qf-logo-upload,
      html.qf-editor-wide #editor .qf-logo-remove {
        display: block;
        width: 100%;
        font-size: 8px !important;
        line-height: 1.1;
        padding: 4px 1px !important;
        text-align: center;
        box-sizing: border-box;
      }
      html.qf-editor-wide #editor .qf-match-table input[data-i] {font-size: 11px;padding: 8px 4px;}
      html.qf-editor-wide #editor .qf-logo-preview {width: 36px;height: 36px;padding: 2px;}
    }

    /* Teléfonos: siguen siendo cinco columnas visibles en una fila. */
    @media (max-width: 520px) {
      html.qf-editor-wide .wrap {width: calc(100% - 8px) !important;margin: 4px auto !important;padding: 2px !important;}
      html.qf-editor-wide #admin {padding: 6px !important;}
      html.qf-editor-wide #configOnlyPanel .qa-accordion-content {padding: 7px 5px !important;}
      html.qf-editor-wide #editor .qf-match-table th:nth-child(1) {width: 31px;}
      html.qf-editor-wide #editor .qf-match-table th:nth-child(2),
      html.qf-editor-wide #editor .qf-match-table th:nth-child(5) {width: 54px;}
      html.qf-editor-wide #editor .qf-match-table th {font-size: 8px;line-height: 1.12;padding: 8px 1px;}
      html.qf-editor-wide #editor .qf-match-table td {padding: 6px 1px;}
      html.qf-editor-wide #editor .qf-match-table input[data-i] {font-size: 10px;padding: 7px 2px;border-radius: 4px;}
      html.qf-editor-wide #editor .qf-logo-preview {width: 30px;height: 30px;padding: 1px;}
      html.qf-editor-wide #editor .qf-logo-cell {gap: 4px;}
      html.qf-editor-wide #editor .qf-logo-actions {gap: 2px;}
      html.qf-editor-wide #editor .qf-logo-upload,
      html.qf-editor-wide #editor .qf-logo-remove {font-size: 7px !important;padding: 4px 0 !important;letter-spacing: -.15px;}
      html.qf-editor-wide #editor .qf-match-number strong {font-size: 11px;}
      html.qf-editor-wide #editor .qf-match-number small {font-size: 6px;letter-spacing: -.25px;overflow-wrap: anywhere;}
    }
    @media (max-width: 350px) {
      html.qf-editor-wide #editor .qf-match-table th:nth-child(1) {width: 26px;}
      html.qf-editor-wide #editor .qf-match-table th:nth-child(2),
      html.qf-editor-wide #editor .qf-match-table th:nth-child(5) {width: 47px;}
      html.qf-editor-wide #editor .qf-match-table input[data-i] {font-size: 9px;}
      html.qf-editor-wide #editor .qf-logo-upload,
      html.qf-editor-wide #editor .qf-logo-remove {font-size: 6px !important;}
    }
  `;
  // Se agrega después del CSS de V2 para que estos ajustes prevalezcan.
  document.head.appendChild(style);
})();

;
/* ----- MODULO ORIGINAL: pagos-automatizados-v3.js ----- */
/* QuiniFut - Abonos validados en un solo paso V3.
 * El operador registra dinero que YA verifico; el servidor acredita el abono
 * y decide si la quiniela queda RECIBIDA (parcial) o PAGADA (100%).
 * Conserva pagos.js, filtros, historial y anulaciones.
 */
(() => {
  'use strict';
  if(!/^\/admin\/pagos\/?$/.test(location.pathname))return;
  if(typeof loadPaymentAccounts!=='function'||typeof makePaymentNode!=='function')return;
  const $=id=>document.getElementById(id);
  const node=(tag,klass,text)=>makePaymentNode(tag,klass,text);
  const money=cents=>moneyPayments(Number(cents)||0);
  let seq=0;

  const labelFor=a=>{
    const saldo=Number(a.balance_cents)||0;
    const validated=Number(a.validated_cents)||0;
    const pending=Number(a.reviewing_cents)||0;
    if(a.status==='pagada' && saldo===0)return 'PAGADA · LIQUIDADA';
    if(a.status==='recibida'||a.status==='pagada'){
      if(validated>0 && saldo>0)return 'RECIBIDA · ABONO PARCIAL';
      if(pending>0)return 'RECIBIDA · PENDIENTES ANTERIORES';
      return 'RECIBIDA';
    }
    return a.status==='pendiente'?'PENDIENTE':a.status==='validada'?'VALIDADA · HISTÓRICO':String(a.status).toUpperCase();
  };
  function button(parent,title,style,click){
    const b=node('button',style,title);b.type='button';b.onclick=click;parent.append(b);
    return b;
  }
  function message(text,error=false){
    let el=$('qfPaymentSaveResult');
    const panel=$('paymentControlPanel');
    if(!panel)return;
    if(!el){
      el=node('p','qf-payment-save-result','');
      el.id='qfPaymentSaveResult';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
      const accounts=$('paymentAccounts');if(accounts)accounts.before(el);
    }
    el.textContent=text;el.classList.toggle('qf-payment-error',error);
  }
  function editPayment(account,full=false){
    openPaymentEditor(account);
    const pending=Number(account.reviewing_cents)||0;
    const available=Math.max(0,Number(account.balance_cents)-pending);
    if(full && available>0)$('paymentAmount').value=(available/100).toFixed(2);
    const submit=$('paymentSubmitButton');if(submit)submit.textContent='REGISTRAR ABONO VALIDADO';
    const title=$('paymentEditorTitle');if(title)title.textContent+=
      ' · Al guardar, el abono se acredita de inmediato porque ya verificaste el ingreso.';
  }

  // Guardar el movimiento ya VALIDADO. Es la unica operacion del administrador:
  // el servidor asigna la condicion RECIBIDA/PAGADA en la misma transaccion.
  window.submitPayment=async function(){
    if(paymentOperationBusy||!paymentSelectedFolio)return;
    const amount=$('paymentAmount')?.value.trim()||'';
    const method=$('paymentMethod')?.value||'';
    const reference=$('paymentReference')?.value.trim()||'';
    const note=$('paymentNote')?.value.trim()||'';
    const paidOn=$('paymentPaidOn')?.value||'';
    if(!/^\d{1,8}(\.\d{1,2})?$/.test(amount)||Number(amount)<=0)
      return message('Escribe un importe positivo con hasta dos decimales.',true);
    if(!paidOn)return message('Selecciona la fecha en que ingresó el pago.',true);
    const folio=paymentSelectedFolio;
    const payload={folio,amount,method,reference,note,paidOn};
    const signature=JSON.stringify(payload);
    if(!paymentPendingAttempt||paymentPendingAttempt.signature!==signature)
      paymentPendingAttempt={signature,key:crypto.randomUUID()};
    const submit=$('paymentSubmitButton');
    paymentOperationBusy=true;
    if(submit){submit.disabled=true;submit.textContent='REGISTRANDO Y VALIDANDO…';}
    message('Guardando abono validado…');
    try{
      const result=await request('/api/admin/payments',{
        method:'POST',body:JSON.stringify({...payload,paymentKey:paymentPendingAttempt.key})
      });
      paymentPendingAttempt=null;
      closePaymentEditor();
      await Promise.all([loadPaymentSummary(),loadPaymentAccounts()]);
      const balance=Number(result.balance_cents);
      const state=result.bet_status||result.status;
      const desc=state==='pagada'?'PAGADA · importe total liquidado':
        state==='recibida'?'RECIBIDA · abono parcial':String(state||'').toUpperCase();
      message((result.replayed?'Este movimiento ya estaba registrado; no se duplicó. ':'Abono registrado y validado. ')+
        'Folio '+folio+' · '+money(Math.round(Number(amount)*100))+' · '+desc+
        (Number.isFinite(balance)?' · Saldo '+money(balance):''));
      await openPaymentHistory(folio);
    }catch(error){
      message('No se pudo confirmar el movimiento: '+error.message+
        '. Si falló la conexión, vuelve a intentarlo sin cambiar los datos.',true);
    }finally{
      paymentOperationBusy=false;
      if(submit){submit.disabled=false;submit.textContent='REGISTRAR ABONO VALIDADO';}
    }
  };

  // Vista simplificada por folio, sin boton de "validar" para los NUEVOS abonos.
  // La validacion manual en el historial solo queda disponible para movimientos
  // antiguos que fueron capturados pendientes antes de esta version.
  window.loadPaymentAccounts=async function(){
    const ticket=++seq;
    ++paymentAccountSeq;
    const container=$('paymentAccounts'),hint=$('paymentAccountHint');
    if(!container||!hint)return;
    hint.textContent='Consultando quinielas y abonos…';
    try{
      const data=await request('/api/admin/payments/accounts?'+paymentQuery());
      if(ticket!==seq||!container.isConnected)return;
      const accounts=data.rows||[];
      container.replaceChildren();
      hint.textContent=accounts.length+' quiniela(s) encontradas. Busca por nombre, folio o teléfono.';
      if(!accounts.length){container.append(node('p','hint','Sin coincidencias con estos filtros.'));return;}
      for(const a of accounts){
        const card=node('article','payment-account qf-payment-card');
        const head=node('div','qf-payment-heading');
        head.append(node('strong','',a.name+' · '+a.folio));
        head.append(node('span','qf-payment-state qf-state-'+a.status,labelFor(a)));
        card.append(head);
        card.append(node('p','hint',a.round+' · '+a.count+' combinación(es) · '+(a.contact_phone||'Sin teléfono')));
        const due=Number(a.amount)*100;
        const validated=Number(a.validated_cents)||0;
        const pending=Number(a.reviewing_cents)||0;
        const balance=Number(a.balance_cents)||0;
        const amounts=node('div','qf-payment-numbers');
        const list=[['Total',due],['Abonado y validado',validated],['Saldo por liquidar',balance]];
        if(pending>0)list.push(['Pendientes anteriores',pending]);
        for(const [caption,value] of list){
          const block=node('div','');block.append(node('small','',caption),node('strong','',money(value)));
          amounts.append(block);
        }
        card.append(amounts);
        if(validated>0&&balance>0)card.append(node('p','qf-payment-partial',
          'Abono validado. Quedan '+money(balance)+' por liquidar; estatus RECIBIDA.'));
        if(pending>0)card.append(node('p','qf-payment-legacy',
          'Existen '+money(pending)+' de movimientos anteriores por validar. Revísalos en Historial.'));
        const main=node('div','payment-actions qf-payment-actions');
        const available=Math.max(0,balance-pending);
        if(available>0){
          button(main,'REGISTRAR ABONO','secondary',()=>editPayment(a,false));
          button(main,validated>0||pending>0?'LIQUIDAR SALDO':'REGISTRAR PAGO TOTAL',
            'secondary',()=>editPayment(a,true));
        }
        const more=node('div','payment-actions qf-payment-more');
        button(more,'VER QUINIELA','outline',()=>openPaymentRegistration(a,card));
        button(more,'HISTORIAL / ANULACIONES','outline',()=>openPaymentHistory(a.folio));
        card.append(main,more);container.append(card);
      }
    }catch(e){if(ticket===seq&&hint)hint.textContent='Error al consultar quinielas: '+e.message;}
  };

  // El estado de la quiniela proviene del libro de abonos. Evita la edición manual
  // desde el detalle; se conserva el resto del detalle y sus combinaciones.
  const oldDetail=window.openPaymentRegistration;
  if(typeof oldDetail==='function')window.openPaymentRegistration=async function(a,card){
    await oldDetail(a,card);
    const manual=card.querySelector('.payment-registration-state');
    if(manual)manual.replaceChildren(node('p','hint',
      'Estatus automático: RECIBIDA con pagos parciales; PAGADA solamente al liquidar el 100 %.'));
  };
  function updateCopy(){
    const panel=$('paymentControlPanel');if(!panel)return;
    const heading=panel.querySelector('h2');if(heading)heading.textContent='Quinielas y pagos · Registro en un paso';
    const intro=panel.querySelector('p.hint');
    if(intro)intro.textContent='Registra únicamente pagos que ya verificaste. Cada abono se guarda VALIDADO automáticamente. La quiniela permanece RECIBIDA si falta saldo y cambia a PAGADA al cubrir el 100 %.';
    const editor=$('paymentEditor');
    if(editor){
      const note=Array.from(editor.querySelectorAll('p.hint'))
        .find(e=>/NO se considerará cobrado|comprobante se revisa/i.test(e.textContent));
      if(note)note.textContent='IMPORTANTE: al guardar, este abono quedará VALIDADO y se sumará al cobrado. Regístralo solo después de comprobar el ingreso del dinero.';
    }
    const b=$('paymentSubmitButton');if(b)b.textContent='REGISTRAR ABONO VALIDADO';
    const filter=$('paymentRegistrationState');
    if(filter){
      const paid=filter.querySelector('option[value="pagada"]');
      if(paid)paid.textContent='Pagada · 100 % liquidada';
      const received=filter.querySelector('option[value="recibida"]');
      if(received)received.textContent='Recibida · abonos parciales';
    }
    const hints=Array.from(panel.querySelectorAll('p.hint'));
    const foot=hints.find(e=>/Los saldos se calculan exclusivamente con abonos validados/i.test(e.textContent));
    if(foot)foot.textContent='Cada nuevo abono se registra como validado. Los movimientos antiguos pendientes conservarán su estado hasta revisarlos en el historial. Las anulaciones recalculan el saldo y el estatus.';
    message('',false);
  }
  const oldAdminRender=window.adminRender;
  if(typeof oldAdminRender==='function')window.adminRender=function(...args){
    const res=oldAdminRender.apply(this,args);updateCopy();return res;
  };
  updateCopy();
  if($('paymentAccounts'))void loadPaymentAccounts();
})();

;
/* ----- MODULO ORIGINAL: pagos-en-ficha-v4.js ----- */
/* QuiniFut · Pagos en el MISMO folio V4 (complemento de Pagos V3)
 * UI solamente: no altera API, servidor, base de datos o la lógica de validación.
 * La tarjeta se actualiza localmente usando la respuesta del servidor.
 */
(() => {
  'use strict';
  if (!/^\/admin\/pagos\/?$/.test(location.pathname)) return;

  let activeCard = null;
  let activeAccount = null;
  let opening = false;
  const $ = id => document.getElementById(id);
  const format = cents => moneyPayments(Number(cents) || 0);
  const make = (tag, className, value) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (value !== undefined) el.textContent = value;
    return el;
  };

  const style = document.createElement('style');
  style.id = 'qf-pagos-en-ficha-v4-css';
  style.textContent = `
    #paymentControlPanel .qf-payment-card .payment-editor.qf-inline-editor {
      margin:12px 0 8px; padding:13px; background:#143448;
      border:1px solid #99bc42; border-radius:11px;
    }
    #paymentControlPanel .qf-payment-card .qf-inline-editor h3 {
      margin:0 0 9px; color:#d5f235; font-size:16px;
    }
    #paymentControlPanel .qf-payment-card .qf-inline-editor label {
      display:block; margin:9px 0 4px; font-size:12px;
    }
    #paymentControlPanel .qf-payment-card .qf-inline-editor input,
    #paymentControlPanel .qf-payment-card .qf-inline-editor select,
    #paymentControlPanel .qf-payment-card .qf-inline-editor textarea {
      display:block; width:100%; min-width:0; max-width:100%; box-sizing:border-box;
    }
    #paymentControlPanel .qf-payment-card .qf-inline-editor .payment-actions {
      display:grid; grid-template-columns:minmax(0, 2fr) minmax(0, 1fr);
      gap:7px; margin-top:12px;
    }
    #paymentControlPanel .qf-payment-card .qf-inline-editor .payment-actions button {
      width:100%; min-width:0; overflow-wrap:anywhere;
    }
    #paymentControlPanel .qf-payment-card .qf-inline-editor #paymentSubmitButton {
      background:#d5f235; color:#102238; font-weight:900;
    }
    #paymentControlPanel .qf-payment-card .qf-inline-result {
      color:#baf4bd; background:#143b36; border-left:3px solid #80df85;
      border-radius:5px; margin:9px 0; padding:10px; font-size:12px;
      font-weight:650; line-height:1.55;
    }
    #paymentControlPanel .qf-payment-card .qf-inline-result.qf-inline-error {
      color:#ffe4b9; background:#4b322c; border-left-color:#ffb75b;
    }
    #paymentControlPanel .qf-payment-card .qf-inline-hint {
      color:#d6e7dd; margin:7px 0; font-size:11px; line-height:1.5;
    }
    @media(max-width:420px){
      #paymentControlPanel .qf-payment-card .qf-inline-editor {padding:9px;}
      #paymentControlPanel .qf-payment-card .qf-inline-editor .payment-actions button{font-size:11px;}
    }
  `;
  if (!document.getElementById(style.id)) document.head.append(style);

  const oldClose = window.closePaymentEditor;
  const restoreEditor = () => {
    const editor = $('paymentEditor');
    const history = $('paymentHistory');
    const panel = $('paymentControlPanel');
    if (!editor) return;
    editor.classList.remove('qf-inline-editor');
    editor.hidden = true;
    if (history?.parentElement) history.before(editor);
    else if (panel) panel.append(editor);
  };
  // El botón CANCELAR original llama closePaymentEditor().
  window.closePaymentEditor = function () {
    if (typeof oldClose === 'function') oldClose();
    restoreEditor();
    activeCard = null;
    activeAccount = null;
  };

  function inlineMessage(card, text, error = false) {
    if (!card?.isConnected) return;
    let el = card.querySelector('.qf-inline-result');
    if (!el) {
      el = make('p', 'qf-inline-result');
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      const actions = card.querySelector('.qf-payment-more');
      if (actions) actions.before(el);
      else card.append(el);
    }
    el.classList.toggle('qf-inline-error', error);
    el.textContent = text;
  }

  function folioFromCard(card) {
    const heading = card.querySelector('.qf-payment-heading strong')?.textContent || '';
    const pos = heading.lastIndexOf(' · ');
    return pos < 0 ? '' : heading.slice(pos + 3).trim();
  }

  async function freshAccount(folio) {
    // Búsqueda exacta de folio: evita depender de saldos visuales desactualizados.
    const query = new URLSearchParams({q:folio});
    const response = await request('/api/admin/payments/accounts?' + query.toString());
    const account = (response.rows || []).find(x => x.folio === folio);
    if (!account) throw Error('No fue posible consultar el saldo de este folio.');
    return account;
  }

  async function showInline(card, payFull, button) {
    if (opening || paymentOperationBusy) return;
    const folio = folioFromCard(card);
    if (!folio) return inlineMessage(card, 'No se pudo identificar el folio.', true);
    opening = true;
    const oldText = button.textContent;
    button.disabled = true;
    button.textContent = 'CONSULTANDO…';
    try {
      const a = await freshAccount(folio);
      if (!card.isConnected) return;
      const available = Math.max(0, Number(a.balance_cents) - Number(a.reviewing_cents));
      if (!Number.isFinite(available) || available <= 0) {
        return inlineMessage(card, 'No existe saldo disponible para registrar otro pago en este folio.', true);
      }
      // Si estaba abierto en otra tarjeta, se devuelve sin provocar scroll.
      restoreEditor();
      activeCard = card;
      activeAccount = a;
      paymentSelectedFolio = a.folio;
      paymentSelectedAccount = a;
      paymentPendingAttempt = null;

      const editor = $('paymentEditor');
      if (!editor) throw Error('No se encontró el formulario de registro.');
      editor.hidden = false;
      editor.classList.add('qf-inline-editor');
      const primaryActions = card.querySelector('.qf-payment-actions:not(.qf-payment-more)');
      if (primaryActions) primaryActions.after(editor);
      else card.append(editor);

      const fullPesos = (available / 100).toFixed(2);
      $('paymentAmount').value = payFull ? fullPesos : '';
      $('paymentAmount').max = fullPesos;
      $('paymentReference').value = '';
      $('paymentNote').value = '';
      $('paymentMethod').value = 'transferencia';
      $('paymentPaidOn').value = new Date().toLocaleDateString('sv-SE', {timeZone:'America/Mexico_City'});
      $('paymentEditorTitle').textContent = a.name + ' · ' + a.folio +
        ' · Disponible: ' + format(available);
      const title = editor.querySelector('h3');
      if (title) title.textContent = payFull ? 'Liquidar saldo del folio' : 'Registrar abono en este folio';
      const submit = $('paymentSubmitButton');
      if (submit) submit.textContent = 'REGISTRAR Y VALIDAR PAGO';
      const note = Array.from(editor.querySelectorAll('p.hint'))
        .find(e => /IMPORTANTE|NO se considerará cobrado|comprobante se revisa/i.test(e.textContent));
      if (note) note.textContent = 'El dinero ya debe estar verificado. Al guardar se valida el abono y se actualiza este mismo folio.';
      card.querySelector('.qf-inline-result')?.remove();
      // Deliberadamente no hacemos scrollIntoView ni focus() con desplazamiento.
    } catch (error) {
      inlineMessage(card, 'No se pudo abrir el formulario: ' + error.message, true);
    } finally {
      opening = false;
      if (button.isConnected) {button.disabled = false; button.textContent = oldText;}
    }
  }

  function setCardData(card, account) {
    if (!card?.isConnected || !account) return;
    const due = Number(account.amount) * 100;
    const validated = Number(account.validated_cents) || 0;
    const pending = Number(account.reviewing_cents) || 0;
    const balance = Number(account.balance_cents) || 0;
    const badge = card.querySelector('.qf-payment-state');
    if (badge) {
      const status = account.status || (balance <= 0 ? 'pagada' : validated > 0 ? 'recibida' : 'pendiente');
      badge.className = 'qf-payment-state qf-state-' + status;
      badge.textContent = status === 'pagada' && balance === 0 ? 'PAGADA · LIQUIDADA' :
        status === 'recibida' && balance > 0 ? 'RECIBIDA · ABONO PARCIAL' :
        status.toUpperCase();
    }
    const nums = card.querySelector('.qf-payment-numbers');
    if (nums) {
      nums.replaceChildren();
      for (const [label, value] of [
        ['Total', due], ['Abonado y validado', validated],
        ['Saldo por liquidar', balance], ...(pending > 0 ? [['Pendientes anteriores', pending]] : [])
      ]) {
        const block = make('div');
        block.append(make('small', '', label), make('strong', '', format(value)));
        nums.append(block);
      }
    }
    card.querySelector('.qf-payment-partial')?.remove();
    if (validated > 0 && balance > 0) {
      const partial = make('p', 'qf-payment-partial',
        'Abono validado. Quedan ' + format(balance) + ' por liquidar; estatus RECIBIDA.');
      nums?.after(partial);
    }
    card.querySelector('.qf-payment-legacy')?.remove();
    if (pending > 0) {
      const legacy = make('p', 'qf-payment-legacy',
        'Hay ' + format(pending) + ' de movimientos anteriores por validar.');
      (nums || card).after(legacy);
    }
    const actions = card.querySelector('.qf-payment-actions:not(.qf-payment-more)');
    if (actions) {
      actions.replaceChildren();
      if (balance > pending) {
        for (const label of ['REGISTRAR ABONO', validated > 0 || pending > 0 ? 'LIQUIDAR SALDO' : 'REGISTRAR PAGO TOTAL']) {
          const b = make('button', 'secondary', label);
          b.type = 'button';
          actions.append(b);
          // El manejador delegado de abajo abre el formulario sin desplazarse.
        }
      }
    }
  }

  // Sólo se interceptan los dos botones de registro en tarjetas V3.
  // No se afectan los botones de histórico, anulaciones ni el resto del sistema.
  document.addEventListener('click', event => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest('button');
    if (!button) return;
    const card = button.closest('#paymentControlPanel .qf-payment-card');
    if (!card || !button.closest('.qf-payment-actions') || button.closest('.qf-payment-more')) return;
    const label = (button.textContent || '').trim();
    if (!['REGISTRAR ABONO','REGISTRAR PAGO TOTAL','LIQUIDAR SALDO'].includes(label)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    void showInline(card, label !== 'REGISTRAR ABONO', button);
  }, true);

  // Sustituye SOLO el guardado visual V3. La validación inmediata se mantiene
  // en payment-automation-server.js, previamente instalado.
  window.submitPayment = async function () {
    if (paymentOperationBusy || !activeCard?.isConnected || !paymentSelectedFolio) return;
    const card = activeCard;
    const account = activeAccount;
    const folio = paymentSelectedFolio;
    const amount = $('paymentAmount')?.value.trim() || '';
    const method = $('paymentMethod')?.value || '';
    const reference = $('paymentReference')?.value.trim() || '';
    const note = $('paymentNote')?.value.trim() || '';
    const paidOn = $('paymentPaidOn')?.value || '';
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      return inlineMessage(card, 'Introduce un importe positivo con hasta dos decimales.', true);
    }
    if (!paidOn) return inlineMessage(card, 'Selecciona la fecha en que ingresó el pago.', true);
    const cents = Math.round(Number(amount) * 100);
    const available = Number(account.balance_cents) - Number(account.reviewing_cents);
    if (cents > available) return inlineMessage(card, 'El importe excede el saldo disponible: ' + format(available), true);
    const payload = {folio,amount,method,reference,note,paidOn};
    const signature = JSON.stringify(payload);
    if (!paymentPendingAttempt || paymentPendingAttempt.signature !== signature) {
      paymentPendingAttempt = {signature,key:crypto.randomUUID()};
    }
    const submit = $('paymentSubmitButton');
    paymentOperationBusy = true;
    if (submit) {submit.disabled = true;submit.textContent = 'REGISTRANDO…';}
    try {
      const result = await request('/api/admin/payments', {
        method:'POST',body:JSON.stringify({...payload,paymentKey:paymentPendingAttempt.key})
      });
      paymentPendingAttempt = null;
      // El editor se cierra y vuelve al contenedor original sin mover la pantalla.
      window.closePaymentEditor();
      const newAccount = {...account};
      if (result.validated_cents !== undefined) newAccount.validated_cents = result.validated_cents;
      else if (!result.replayed) newAccount.validated_cents = Number(account.validated_cents) + cents;
      if (result.reviewing_cents !== undefined) newAccount.reviewing_cents = result.reviewing_cents;
      if (result.balance_cents !== undefined) newAccount.balance_cents = result.balance_cents;
      else newAccount.balance_cents = Math.max(0,Number(account.amount)*100-Number(newAccount.validated_cents));
      if (result.bet_status) newAccount.status = result.bet_status;
      else newAccount.status = Number(newAccount.balance_cents) <= 0 ? 'pagada' : 'recibida';
      setCardData(card,newAccount);
      inlineMessage(card,
        (result.replayed ? 'Este abono ya estaba registrado: no se duplicó. ' : 'Abono registrado y VALIDADO automáticamente. ') +
        'Importe: ' + format(cents) + ' · Estatus: ' + newAccount.status.toUpperCase() +
        ' · Saldo: ' + format(newAccount.balance_cents));
      void loadPaymentSummary();
      // Reconciliación visual del mismo folio. Nunca refresca toda la lista.
      try {
        const latest = await freshAccount(folio);
        setCardData(card,latest);
      } catch (error) {
        inlineMessage(card, 'Pago registrado. No se pudo actualizar la consulta de saldo: pulsa ACTUALIZAR PAGOS para verificarlo. ' + error.message, true);
      }
    } catch (error) {
      inlineMessage(card, 'No se pudo confirmar el abono: ' + error.message +
        '. Si se perdió la conexión, reintenta sin cambiar los datos para evitar duplicados.',true);
    } finally {
      paymentOperationBusy = false;
      if (submit) {submit.disabled = false;submit.textContent = 'REGISTRAR Y VALIDAR PAGO';}
    }
  };
})();

;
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
  document.addEventListener('visibilitychange',() => {
    if (!document.hidden) {
      const panel = document.getElementById('qfAdminOverviewV5');
      if (panel) void refresh(panel);
    }
  });
})();

