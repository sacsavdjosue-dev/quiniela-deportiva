/* QuiniFut — Axo V2: imágenes originales independientes para cada vista.
   Solo UI; no escribe en registros, apuestas ni cuentas bancarias. */
(()=>{
  'use strict';
  const BASE='/assets/axo/';
  const p=location.pathname;
  const home=p==='/'||p==='/index.html'||/^\/admin\//.test(p);
  const simulator=/^\/simulador(?:\.html)?\/?$/.test(p);
  const results=/^\/resultados(?:\.html)?\/?$/.test(p);
  const payments=/^\/pagos(?:\/index\.html)?\/?$/.test(p);
  const specs={
    inicio:['axo-inicio.png','¡Bienvenido a QuiniFut!','Soy Axo. ¡A pronosticar con estrategia!'],
    quiniela:['axo-quiniela.png','Consejo de Axo','Revisa cada encuentro antes de registrar tus combinaciones.'],
    registro:['axo-registro.png','¡Quiniela registrada!','Tu folio ya está guardado. Comprueba tu mensaje de WhatsApp.'],
    resultados:['axo-resultados.png','Resultados de los partidos','Consulta los marcadores oficiales publicados de la jornada.'],
    clasificacion:['axo-clasificacion.png','Clasificación','Así van las posiciones y los aciertos publicados.'],
    cerrada:['axo-cerrada.png','Jornada cerrada','El periodo para registrar pronósticos ha finalizado.'],
    simulador:['axo-simulador.png','Simulador de resultados','Prueba diferentes escenarios. Los pronósticos simulados no se registran.'],
    vivo:['axo-en-vivo.png','Resultados y clasificación en vivo','Sigue los aciertos provisionales a medida que se publican resultados.'],
    banco:['axo-banco.png','Medios de pago','Verifica beneficiario e importe antes de transferir y envía tu comprobante por WhatsApp.']
  };
  function widget(type,id,compact=false){
    if(document.getElementById(id))return document.getElementById(id);
    const spec=specs[type];if(!spec)return null;
    const el=document.createElement('aside');el.id=id;
    el.className='axo-banner'+(compact?' axo-banner--compact':'')+(payments?' axo-banner--light':'');
    el.setAttribute('aria-label','Axo, mascota oficial de QuiniFut');
    const picture=document.createElement('div');picture.className='axo-banner__picture';
    const img=document.createElement('img');img.className='axo-banner__image';img.src=BASE+spec[0];img.alt='Axo, ajolote oficial de QuiniFut';img.loading='lazy';img.decoding='async';picture.appendChild(img);
    const content=document.createElement('div');content.className='axo-banner__body';
    const tag=document.createElement('span');tag.className='axo-banner__name';tag.textContent='AXO · QUINIFUT';
    const title=document.createElement('strong');title.className='axo-banner__title';title.textContent=spec[1];
    const text=document.createElement('p');text.className='axo-banner__text';text.textContent=spec[2];
    content.append(tag,title,text);el.append(picture,content);return el;
  }
  function after(anchor,view,id,compact){if(anchor?.parentNode&& !document.getElementById(id))anchor.insertAdjacentElement('afterend',widget(view,id,compact))}
  function before(anchor,view,id,compact){if(anchor?.parentNode&& !document.getElementById(id))anchor.insertAdjacentElement('beforebegin',widget(view,id,compact))}
  function setupHome(){
    if(document.documentElement.classList.contains('admin-route'))return;
    after(document.querySelector('#user .hero'),'inicio','axoHomeWidget',true);
    before(document.querySelector('#matches'),'quiniela','axoPickWidget',true);
    const status=document.getElementById('sendStatus');
    if(status){
      // Se muestra solo cuando el texto de registro confirma un folio recibido del servidor.
      function updateSuccess(){
        const message=status.textContent||'';
        const confirmed=/Folio\s+Q[A-Za-z0-9-]+/i.test(message)&&/guardado|registrad|recuperó su folio/i.test(message);
        let card=document.getElementById('axoSuccessWidget');
        if(confirmed){
          if(!card){after(status,'registro','axoSuccessWidget',true);card=document.getElementById('axoSuccessWidget')}
          if(card)card.hidden=false;
        }else if(card)card.hidden=true;
      }
      new MutationObserver(updateSuccess).observe(status,{childList:true,characterData:true,subtree:true});updateSuccess();
    }
    const gate=document.getElementById('roundAccessMessage');
    const user=document.getElementById('user');
    function updateClosed(){
      // Si existe el guard de la jornada, nos guiamos por su estado visual.
      const closed=!!user?.classList.contains('round-locked') && !/verificando|conexión|verificar/i.test(gate?.textContent||'');
      let card=document.getElementById('axoClosedWidget');
      if(closed){
        if(!card){after(user.querySelector('.hero'),'cerrada','axoClosedWidget',true);card=document.getElementById('axoClosedWidget')}
        if(card)card.hidden=false;
      }else if(card)card.hidden=true;
      const fill=document.getElementById('axoPickWidget');if(fill)fill.hidden=closed;
    }
    if(user)new MutationObserver(updateClosed).observe(user,{attributes:true,attributeFilter:['class']});
    if(gate)new MutationObserver(updateClosed).observe(gate,{childList:true,subtree:true});
    updateClosed();
  }
  function setupSimulator(){
    before(document.querySelector('#simMatches'),'simulador','axoSimulatorWidget',true);
    before(document.querySelector('#liveMessage'),'vivo','axoLiveWidget',true);
  }
  function setupResults(){
    after(document.querySelector('main > header'),'resultados','axoResultsWidget');
    before(document.querySelector('#rankingResults'),'clasificacion','axoRankingWidget',true);
  }
  function setupPayments(){after(document.querySelector('main > header'),'banco','axoBankWidget')}
  function init(){
    if(home)setupHome();else if(simulator)setupSimulator();else if(results)setupResults();else if(payments)setupPayments();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
