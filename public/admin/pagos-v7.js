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
      // QUINIFUT_ADMIN_V7_1_1_AUTO_REFRESH: pago confirmado por el servidor.
      document.dispatchEvent(new CustomEvent('quinifut:payment-updated', {detail:{folio}}));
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
