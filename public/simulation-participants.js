// QUINIFUT_SIMULADOR_BUSQUEDA_V13
// Resultados simulados de TODOS los participantes, con búsqueda local por nombre/folio.
// No filtra respuestas del servidor ni modifica puestos, apuestas o resultados oficiales.
(() => {
'use strict';
const matches=document.getElementById('simMatches');
const output=document.getElementById('simScore');
if(!matches||!output)return;
const make=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const wrap=make('div',undefined,'sim-participants');
wrap.id='simulatedParticipantResults';
wrap.append(make('h3','Resultados de los participantes'));
const status=make('p','Selecciona resultados o pulsa RESULTADOS AL AZAR para ver los puntos de cada folio.','muted');
status.setAttribute('role','status');

// Buscador siempre disponible. Es un filtro VISUAL: el servidor devuelve todos los folios.
const searchBox=make('div',undefined,'sim-participant-search');
const label=make('label','🔎 Buscar por nombre o folio','sim-participant-search-label');
label.htmlFor='simParticipantSearch';
const searchRow=make('div',undefined,'sim-participant-search-row');
const search=make('input');
search.id='simParticipantSearch';
search.type='search';
search.placeholder='Escribe tu nombre o folio…';
search.maxLength=100;
search.autocomplete='off';
search.setAttribute('aria-label','Buscar participantes de los resultados simulados por nombre o folio');
const clear=make('button','VER TODOS','secondary');
clear.type='button';
clear.disabled=true;
clear.setAttribute('aria-label','Quitar filtro y ver todas las quinielas');
searchRow.append(search,clear);
searchBox.append(label,searchRow);
const filterStatus=make('p','','sim-participant-filter-status');
filterStatus.setAttribute('aria-live','polite');
filterStatus.setAttribute('role','status');
const disclosure=make('p','Todos los pronósticos disponibles siguen consultables. El filtro no altera posiciones ni resultados.','sim-participant-disclosure');
const list=make('div');
list.id='simParticipantRows';
const more=make('button','MOSTRAR MÁS','secondary');more.type='button';more.hidden=true;
wrap.append(status,searchBox,filterStatus,disclosure,list,more);
output.insertAdjacentElement('afterend',wrap);

let all=[],visible=[],shown=0,total=0,timer=null,controller=null,requestNum=0;
const PAGE=40;
const normalize=value=>String(value??'').normalize('NFD')
 .replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es-MX').trim().replace(/\s+/g,' ');
function draw(reset=false){
 if(reset){shown=0;list.replaceChildren();}
 const slice=visible.slice(shown,shown+PAGE);shown+=slice.length;
 for(const person of slice){
  const row=make('div',undefined,'leader-row');
  const detail=make('div');
  // Mantener el puesto ORIGINAL de la clasificación general (nunca renumerar).
  detail.append(make('strong',(person.rank===null?'—':'#'+person.rank)+' · '+(person.participant||'Participante')));
  detail.append(make('small','Folio: '+person.folio));
  if(total>0 && typeof person.bestCombination==='string' && /^[LEV]{10,11}$/.test(person.bestCombination)){
   detail.append(make('small','Combinación: '+person.bestCombination.split('').join(' '),'sim-best-combination'));
   if(Number(person.bestCombinationsCount)>1){
    detail.append(make('small',person.bestCombinationsCount+' combinaciones de este folio comparten ese puntaje.'));
   }
  }
  row.append(detail,make('span',person.bestScore+' / '+total+' aciertos','score'));
  list.append(row);
 }
 if(!visible.length && normalize(search.value) && all.length){
  list.append(make('p','No se encontró ninguna quiniela con ese nombre o folio. Borra la búsqueda o pulsa VER TODOS.','sim-participant-empty'));
 }
 more.hidden=shown>=visible.length;
 more.textContent='MOSTRAR MÁS ('+(visible.length-shown)+' restantes)';
}
function applyFilter(){
 const query=normalize(search.value);
 visible=query ? all.filter(person=>normalize((person.participant||'')+' '+(person.folio||'')).includes(query)) : all;
 clear.disabled=!search.value;
 if(all.length){
  filterStatus.textContent=query ?
   visible.length+' de '+all.length+' quiniela(s) coinciden con tu búsqueda. Se conserva la posición original.':
   'Mostrando las '+all.length+' quiniela(s) registradas. Puedes buscar cualquier participante.';
 }else filterStatus.textContent='';
 draw(true);
}
search.addEventListener('input',applyFilter);
clear.addEventListener('click',()=>{search.value='';applyFilter();});
more.addEventListener('click',()=>draw());
function invalidate(){clearTimeout(timer);if(controller)controller.abort();requestNum++;}
function update(){
 invalidate();const current=requestNum;
 const fields=Array.from(matches.querySelectorAll('select[data-i]'));
 const outcomes=fields.map(n=>n.value||null);
 if(![10,11].includes(outcomes.length)){
  status.textContent='Cargando partidos de la jornada…';all=[];applyFilter();return;
 }
 if(outcomes.slice(0,-1).filter(x=>x==='S').length>1){
  status.textContent='El comodín solamente sustituye un suspendido. Corrige los resultados.';
  all=[];applyFilter();return;
 }
 if(!outcomes.some(x=>['L','E','V'].includes(x))){
  status.textContent='Selecciona resultados o pulsa RESULTADOS AL AZAR para consultar los puntos.';
  all=[];applyFilter();return;
 }
 status.textContent='Calculando los resultados de los participantes…';
 timer=setTimeout(async()=>{
  controller=new AbortController();
  try{
   const response=await fetch('/api/participant/simulated-results',{
    method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
    cache:'no-store',signal:controller.signal,body:JSON.stringify({outcomes})});
   const data=await response.json().catch(()=>{throw Error('Respuesta no válida del servidor.')});
   if(response.status===409)document.dispatchEvent(new Event('sim:official-conflict'));
   if(!response.ok)throw Error(data.error||'No se pudieron calcular los resultados.');
   if(current!==requestNum)return;
   all=Array.isArray(data.rankings)?data.rankings:[];
   total=Number(data.scoredMatches||0);
   status.textContent=all.length
    ?all.length+' quiniela(s) registradas · '+total+' encuentro(s) puntuados. Escenario con resultados publicados fijos y partidos simulados (clasificación hipotética).'
    :'No hay quinielas registradas en la jornada activa.';
   applyFilter(); // Mantener la búsqueda aunque se cambien los resultados simulados.
  }catch(err){
   if(current!==requestNum||err.name==='AbortError')return;
   status.textContent='No se pudieron mostrar los resultados: '+err.message;
   all=[];applyFilter();
  }
 },250);
}
matches.addEventListener('change',e=>{if(e.target.matches('select[data-i]'))update()});
document.getElementById('randomSim')?.addEventListener('click',update);
document.getElementById('clearSim')?.addEventListener('click',update);
const style=document.createElement('style');
style.id='simParticipantSearchStylesV13';
style.textContent=`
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
#simulatedParticipantResults .sim-participant-filter-status{font-size:10.5px;color:#d5f235;font-weight:750;margin:5px 0;line-height:1.4}
#simulatedParticipantResults .sim-participant-disclosure{font-size:10px;color:#c5d8e2;line-height:1.4;margin:3px 0 6px}
#simulatedParticipantResults .sim-participant-empty{border:1px solid #4b7383;background:#15394b;border-radius:7px;padding:12px;font-size:12px;line-height:1.5}
@media(max-width:390px){#simulatedParticipantResults #simParticipantSearch{font-size:12px}#simulatedParticipantResults .sim-participant-search-row button{font-size:9px;min-width:69px;padding:7px 6px}}
`;document.head.append(style);
})();
