/* QuiniFut · Axo oficial (2026). No modifica apuestas, pagos ni resultados. */
(()=>{
 'use strict';
 const ASSET='/assets/axo-oficial.png';
 const pathname=window.location.pathname;
 const isIndex=pathname==='/'||pathname==='/index.html'||/^\/admin\//.test(pathname);
 const isSimulator=/^\/simulador(?:\.html)?\/?$/.test(pathname);
 const isResults=/^\/resultados(?:\.html)?\/?$/.test(pathname);
 const isPayments=/^\/pagos(?:\/index\.html)?\/?$/.test(pathname);
 function makeBanner({title,body,compact=false}){
  const el=document.createElement('aside');
  el.id='axoOfficialWidget';
  el.className='axo-banner'+(compact?' axo-banner--compact':'');
  el.setAttribute('aria-label','Axo, mascota oficial de QuiniFut');
  const photo=document.createElement('img');
  photo.src=ASSET;
  photo.alt='Axo, ajolote oficial de QuiniFut';
  photo.loading='lazy';
  photo.decoding='async';
  const content=document.createElement('div');content.className='axo-banner__body';
  const name=document.createElement('span');name.className='axo-banner__name';name.textContent='AXO · QUINIFUT';
  const heading=document.createElement('strong');heading.className='axo-banner__title';heading.textContent=title;
  const description=document.createElement('p');description.className='axo-banner__text';description.textContent=body;
  content.append(name,heading,description);el.append(photo,content);
  return el;
 }
 function place(){
  if(document.getElementById('axoOfficialWidget'))return;
  let config,anchor;
  if(isIndex){
   if(document.documentElement.classList.contains('admin-route'))return;
   anchor=document.querySelector('#user .hero');
   config={title:'¡Bienvenido a QuiniFut!',body:'Soy Axo. Elige tus pronósticos y revisa las combinaciones antes de registrar tu quiniela.',compact:true};
  }else if(isSimulator){
   anchor=document.querySelector('main > header')||document.querySelector('header');
   config={title:'¡Vamos con el simulador!',body:'Explora escenarios y consulta cómo cambia la clasificación. Los resultados simulados no son oficiales.'};
  }else if(isResults){
   anchor=document.querySelector('main > header')||document.querySelector('header');
   config={title:'Resultados y clasificación',body:'Consulta los marcadores y las posiciones publicadas de cada jornada.'};
  }else if(isPayments){
   anchor=document.querySelector('main > header')||document.querySelector('header');
   config={title:'¡Revisa tus datos antes de pagar!',body:'Comprueba los datos bancarios publicados por la administración y envía tu comprobante por WhatsApp.'};
  }else return;
  if(!anchor||!anchor.parentNode)return;
  const banner=makeBanner(config);
  anchor.insertAdjacentElement('afterend',banner);
  // Cambiar el texto de ayuda sin sustituir ni manipular los controles de registro.
  if(isIndex){
   const check=()=>{
    if(!document.getElementById('axoOfficialWidget'))return;
    const closed=document.querySelector('#user.round-locked');
    const title=banner.querySelector('.axo-banner__title');
    const desc=banner.querySelector('.axo-banner__text');
    if(closed){title.textContent='Jornada no disponible';desc.textContent='El llenado está bloqueado hasta que el servidor confirme que la jornada está abierta. Puedes consultar los resultados.'}
    else{title.textContent='¡Bienvenido a QuiniFut!';desc.textContent='Soy Axo. Elige tus pronósticos y revisa las combinaciones antes de registrar tu quiniela.'}
   };
   check();
   const observer=new MutationObserver(check);
   observer.observe(document.getElementById('user'),{attributes:true,attributeFilter:['class']});
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',place,{once:true});else place();
})();
