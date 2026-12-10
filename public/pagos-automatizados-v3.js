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
