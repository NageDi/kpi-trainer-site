'use strict';
(()=>{
const $=id=>document.getElementById(id),hero=$('hero'),stage=$('stage'),film=$('film'),steps=[...document.querySelectorAll('.steps button')],pages=[...stage.querySelectorAll('article')];
const reduced=matchMedia('(prefers-reduced-motion:reduce)'),cl=n=>Math.max(0,Math.min(1,n));
let stillSince=0,previousTarget=-1,resolveBlend=0,destination=null,buffering=false;
let clear=false,hold=!!navigator.connection?.saveData,lastAngle='',limit=processTimeline.end,loopTick=0;
const remote=/^https?:$/.test(location.protocol);
const offline=()=>remote&&navigator.onLine===false;
function connectionStatus(){
 const notice=$('offlineNotice');
 notice.hidden=!offline();
 stage.classList.toggle('offline',!notice.hidden);
 if(!notice.hidden)notice.textContent=document.documentElement.lang==='uz'?'Tarmoq yoʻq':'Сеть недоступна';
 request()
}
const drift=$('drift'),views=[...stage.querySelectorAll('[data-view]')];
const anchors=processTimeline.anchors;
const chapter=i=>i===1?(reduced.matches?1:anchors.load):i===2?anchors.jaw:i===3?anchors.mill:i===5?anchors.foam:i;
function driftLabel(){
 const txt=uzText(hold?'Возобновить движение':'Остановить движение');
 drift.title=txt;drift.setAttribute('aria-label',txt);drift.toggleAttribute('data-hold',hold)
}
drift.onclick=()=>{hold=!hold;driftLabel();request()};
views.forEach(b=>b.onclick=()=>seek(anchors[b.dataset.view]));
function updateViews(id){
 const angle=processTimeline.view(id,u);
 if(angle===lastAngle)return;
 lastAngle=stage.dataset.view=angle;
 views.forEach(b=>{
  if(b.dataset.view===angle)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')
 });
 pages[2].classList.toggle('detail',angle==='belt'||angle==='grains');
 pages[4].classList.toggle('detail',angle==='rise');
 pages[5].classList.toggle('detail',angle==='overflow')
}
function showSections(){hero.parentElement.classList.add('read-sections')}
function openView(){
 const x=anchors[location.hash.slice(1)];
 if(!Number.isFinite(x)){
  if(location.hash&&location.hash!=='#hero')showSections();
  return
 }
 stop();still=u=x;
 if(!reduced.matches)window.scrollTo({top:x*length()/7.25,behavior:'instant'});
 request()
}
let sequence,engine,draw,resultCanvas,worker,w=0,h=0,still=0,queued=0,last=0,current=-1,active=true,play=false,began=0,t=0,u=0,paused=false;
const bars=document.createElement('div');bars.className='bars';
for(let j=1;j<=3;j++){
 const stack=document.createElement('div');stack.append(document.createElement('span'));bars.append(stack)
}
const values=()=>[1,2,3].map(k=>+$('k'+k).value);
let travel=0, staticMode=reduced.matches, pastStage=0;
function syncMotion(){
 // Some engines expose the changed media query one paint before its event.
 // Save the current shot before the static sampler can overwrite it.
 if(staticMode===reduced.matches)return;
 staticMode=reduced.matches;
 still=u;stop();resize();
 const top=pastStage>1?pastStage+(staticMode?0:travel):staticMode?0:u*travel/7.25;
 window.scrollTo({top,behavior:'instant'})
}
const narrowResult=matchMedia('(max-width:740px) and (orientation:portrait),(max-aspect-ratio:4/5)');
const resultTag=stage.querySelector('.indexTag'),rail=stage.querySelector('.rail');
let resultBounds;
function resultSpace(){
 if(current!==7)return;
 if(resultBounds)return resultBounds;
 const mobile=narrowResult.matches;
 const origin=stage.getBoundingClientRect().top;
 const cap=(mobile?pages[7]:rail).getBoundingClientRect().top-origin;
 const header=resultTag.getBoundingClientRect().bottom-origin;
 const gap=Math.max(6,Math.min(20,h*.018));
 const left=w*(mobile ? .052 : .535),right=w*(mobile ? .948 : .945);
 const top=header+gap,bottom=Math.max(top+52,cap-gap);
 resultBounds=[left,top,right,bottom];
 return resultBounds
}
if(window.ResizeObserver){
 const watch=new ResizeObserver(()=>{resultBounds=null;if(current===7)request()});
 for(const element of [pages[7],resultTag,rail])watch.observe(element)
}
function resize(){
 resultBounds=null;
 const old=travel;
 w=stage.clientWidth;h=stage.clientHeight;
 travel=Math.max(1,hero.offsetHeight-stage.offsetHeight);
 // Re-project the current chapter after a portrait / landscape change.
 if(old>1&&travel>1&&old!==travel&&active&&previousTarget>=0&&!reduced.matches&&scrollY<=Math.max(old,travel)+2){
  const p=play||paused?u:destination??previousTarget;
  window.scrollTo({top:p*travel/7.25,behavior:'instant'})
 }
 if(engine){engine.setPixelRatio(resultDpr());engine.setSize(w,h,false)}
 request()
}
const resultDpr=()=>Math.min(devicePixelRatio,1.6,Math.sqrt(2250000/(w*h)));
function backup(){
 worker?.terminate();worker=null;
 engine=null;draw=null;resultCanvas?.remove();resultCanvas=null;film.prepend(bars);film.classList.add('fallback');current=-1;request()
}
// The production shots use a 2D canvas. Initialise WebGL only as the KPI scene approaches.
let preparing=false,prepareTick=0;
const nearResult=()=>u>=5.67&&active&&!document.hidden&&!offline();
function scheduleKPI(){
 if(!nearResult()||preparing){clearTimeout(prepareTick);prepareTick=0;return}
 // Skip transient visits during a quick series of chapter or scroll gestures.
 if(!prepareTick)prepareTick=setTimeout(()=>{
  prepareTick=0;
  if(nearResult()&&!preparing)prepareKPI().catch(backup)
 },play?120:360)
}
function include(src){
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.fetchPriority='low';
  script.src=src;script.async=true;script.onload=resolve;script.onerror=reject;
  document.head.append(script)
 })
}
function attachResult(canvas,redraw){
 resultCanvas=canvas;draw=redraw;
 canvas.dataset.renderer=worker?'worker':'main';
 canvas.hidden=true;film.append(canvas);bars.hidden=true;film.classList.remove('fallback');
 resize()
}
function workerResult(canvas){
 if(!window.Worker||!canvas.transferControlToOffscreen||(!remote&&!window.localKpiWorker))return false;
 let offscreen;
 try{
  worker=remote?new Worker('kpi-worker.js'):window.localKpiWorker();
  if(!remote)delete window.localKpiWorker;
  offscreen=canvas.transferControlToOffscreen()
 }catch{worker?.terminate();worker=null;return false}
 let busy=true,pending;
 function flush(){
  if(!worker||busy||!pending)return;
  busy=true;worker.postMessage(pending);pending=null
 }
 function submit(u,t,w,h,v,bounds){
  pending={u,t,w,h,v,dpr:resultDpr(),bounds};flush()
 }
 worker.onerror=e=>{e.preventDefault();backup()};
 worker.onmessage=({data})=>{
  if(!worker)return;
  if(data==='fallback'){backup();return}
  busy=false;
  if(data==='ready')submit(u-3,t,w,h,values(),resultSpace());
  else if(!resultCanvas)attachResult(canvas,submit);
  flush()
 };
 worker.postMessage({canvas:offscreen},[offscreen]);
 return true
}
async function prepareKPI(){
 if(preparing)return;
 preparing=true;
 // A file: page cannot import a sibling worker. Use the self-contained
 // local copy only on disk, and only if the viewer reaches this chapter.
 if(!remote&&window.Worker&&HTMLCanvasElement.prototype.transferControlToOffscreen&&!window.localKpiWorker){
  try{await include('assets/kpi-local.js')}catch{/* keep the main-thread path */}
  if(!nearResult()){preparing=false;return}
 }
 if(workerResult(document.createElement('canvas')))return;
 const canvas=document.createElement('canvas');
 let context=canvas.getContext('webgl2',{antialias:true,alpha:false})||canvas.getContext('webgl',{antialias:true,alpha:false});
 if(!context)return;
 await Promise.all([window.THREE||include('assets/three-r128.min.js'),window.copperWorld||include('models.js')]);
 if(!nearResult()){
  context.getExtension('WEBGL_lose_context')?.loseContext();
  preparing=false;
  return
 }
 engine=new THREE.WebGLRenderer({canvas,context,antialias:true});
 engine.shadowMap.enabled=true;engine.shadowMap.type=THREE.PCFSoftShadowMap;
 const redraw=copperWorld(THREE,engine);
 redraw.prepare();
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();backup()},{once:true});
 attachResult(canvas,redraw);
}
function request(){if(!queued)queued=requestAnimationFrame(render)}
function length(){return travel}
function stop(){play=paused=buffering=false;destination=null;limit=processTimeline.end;$('pause').hidden=true;labels()}
function start(){
 last=performance.now();
 paused=false;play=true;began=performance.now()-processTimeline.seconds(u)*1000;
 $('pause').hidden=false;labels();request()
}
function playTruck(from,to){
 stop();limit=processTimeline.seconds(to);u=from;
 window.scrollTo({top:u*length()/7.25,behavior:'instant'});start()
}
$('replay').onclick=()=>reduced.matches?seek(1):playTruck(.668,1.34);
$('departure').onclick=()=>reduced.matches?seek(anchors.belaz):playTruck(1.24,anchors.belaz);
function seek(k){
 stop();
 if(reduced.matches){still=k===4?3.65:k;request();return}
 destination=k;
 const jump=remote||Math.abs(u-k)>1.12;
 window.scrollTo({top:k*length()/7.25,behavior:jump?'instant':'smooth'});
 if(jump){
  u=previousTarget=cl(scrollY/length())*7.25;
  stillSince=performance.now()-900;resolveBlend=1;request()
 }
}
function focusLabel(){
 const txt=uzText(clear?'Вернуть текст':'Скрыть текст');
 $('focus').setAttribute('aria-pressed',String(clear));$('focus').setAttribute('aria-label',txt);
 $('focus').querySelector('span').textContent=txt;
}
$('focus').onclick=()=>{clear=!clear;labels();request()};
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&clear){clear=false;labels();request()}
 // Resolve deferred sections before native End computes its destination.
 if(e.key==='End'&&!e.defaultPrevented&&!e.target.closest?.('input,textarea,select,[contenteditable]'))showSections()
});
function labels(){
 // In the clean view the play button is visible even during manual scrolling.
 stage.toggleAttribute('data-guided',play||paused);
 focusLabel();driftLabel();
 $('advance').querySelector('span').textContent=uzText(current===7?'К тесту':current===0?'Прокрутите вниз':'Далее');
 resultLabels();
 $('pause').querySelector('i').textContent=paused||(!play&&clear)?'▶':'Ⅱ';
 $('pause').querySelector('span').textContent=paused?(document.documentElement.lang==='uz'?'Davom etish':'Продолжить'):uzText(!play&&clear?'Запустить показ':'Пауза');
 $('pause').setAttribute('aria-label',$('pause').querySelector('span').textContent);
 $('play').setAttribute('aria-label',uzText('Запустить показ'));
}
// Calculator changes should not rewrite unrelated toolbar text or restart an offscreen player.
function resultLabels(){
 const plan=$('k1').value,index=stage.querySelector('.indexTag strong');
 if($('planDemo').value!==plan)$('planDemo').value=plan;
 if($('planValue').value!==plan+'%')$('planValue').value=plan+'%';
 if(index.textContent!==$('rK').textContent)index.textContent=$('rK').textContent;
 values().forEach((v,j)=>{
  const b=bars.children[j],label='K'+(j+1)+' · '+v+'%';
  if(b.firstChild.textContent!==label){b.style.height=(v/1.2)+'%';b.firstChild.textContent=label}
 });
}
function uzText(s){return document.documentElement.lang==='uz'?(uz[s]||s):s}
function render(now){
 queued=0;
 syncMotion();
 let clockPosition=null;
 if(play){
 if(buffering||offline())began+=Math.max(0,now-last);
 else if(now-last>70)began+=now-last-34;
 const seconds=Math.min(limit,Math.max(0,(now-began)*.001));
 clockPosition=processTimeline.position(seconds);
 scrollTo({top:clockPosition*length()/7.25,behavior:'instant'});
 if(seconds>=limit)stop()
 }
 const y=scrollY,dt=Math.max(1,now-last);
 pastStage=Math.max(0,y-(staticMode?0:travel));
 $('progress').style.transform='scaleX('+cl(y/Math.max(1,document.documentElement.scrollHeight-innerHeight))+')';
 // Keep subpixel timing during playback. Ease out manual scrolling and
 // resolve a stopped dissolve to the nearest complete shot.
 const target=paused?u:reduced.matches?still:clockPosition??cl(y/length())*7.25;
 if(target!==previousTarget){previousTarget=target;stillSince=now}
 const rest=!play&&!paused&&now-stillSince>175;
 resolveBlend+=((rest?1:0)-resolveBlend)*(1-Math.exp(-dt/52));
 if(reduced.matches||resolveBlend>.998)resolveBlend=1;
 if(resolveBlend<.002)resolveBlend=0;
 const delta=(target-u)*(1-Math.exp(-dt/92));
 u=play||reduced.matches||Math.abs(u-target)<.0006||dt>250?target:u+delta;
 if(!active||document.hidden)return;
 const cuts=[.58,1.53,2.49,3.49,4.49,5.49,6.49];
 const id=cuts.filter(x=>u>=x).length;
 const detail=({2:2.16,3:3.04,4:3.82,5:4.825})[id];
 const inside=u>=detail;
 if(id!==current)stage.dataset.scene=id;
 updateViews(id);
 pages[id].classList.toggle('second',inside);
 stage.classList.toggle('vortex',id===4&&inside);
 stage.classList.toggle('assembly',id===3&&!inside);
 $('focus').hidden=id===7;
 stage.classList.toggle('clear',id!==7&&clear);
 if(id!==7&&clear&&!play&&!paused&&!reduced.matches)$('pause').hidden=false;
 else if(!play&&!paused)$('pause').hidden=true;
 if(id!==current){
 current=id;
 resultBounds=null;
 pages.forEach((a,i)=>{a.inert=i!==id;a.setAttribute('aria-hidden',i!==id)});
 steps.forEach((b,i)=>i===id?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
 stage.querySelector('.indexTag').style.display=id===7?'block':'none';
 if(!draw)bars.hidden=id!==7;
 labels()
 }
 const extra=id===2?[1.935,2.345]:id===3?[3.22,3.35]:id===4?[4.27]:id===5?[5.207]:[];
 const dist=Math.min(...cuts.concat(extra).map(x=>Math.abs(u-x)),Math.abs(u-(detail??-2)));
 pages[id].style.opacity=.41+.59*Math.max(resolveBlend,cl(dist/(id===3?.043:.09)));
 pages[id].style.transform='translateY('+((id===0?-10*cl(u/.58):(id-u)*22)*(1-resolveBlend))+'px)';
 steps.forEach((b,i)=>b.style.setProperty('--fill',i<id?1:i>id?0:.25+.75*cl((u-(cuts[i-1]||0))/((cuts[i]||7.1)-(cuts[i-1]||0)))));
 if(!reduced.matches&&!paused)t+=Math.min(70,dt)/1000;
 last=now;
 const manual=!play&&!paused&&!reduced.matches;
 // Keep the scroll sampler in charge until easing reaches its destination.
 // A paused long seek must land on the same frame as a short seek.
 const live=manual&&rest&&resolveBlend===1&&u===target;
 if(destination!=null&&(Math.abs(destination-u)<.005||rest))destination=null;
 const kpi=sequence(u,w,h,resolveBlend,{now,live,drag:manual&&destination==null?target*100:null,frozen:hold||offline(),offline:offline(),replaying:limit!==processTimeline.end,destination,play,limit,rest});
 const display=film.querySelector('.sequence');
 buffering=play&&(offline()||display.dataset.stall==='1');
 const waiting=display.dataset.wait==='1';
 if(stage.classList.contains('waiting')!==waiting){
  stage.classList.toggle('waiting',waiting);
  stage.querySelector('.steps').setAttribute('aria-busy',String(waiting))
 }
 const hasMotion=!!display.dataset.motion;
 drift.hidden=!(manual&&hasMotion&&!offline());
 // At rest keep the scroll position fixed, including during a shovel discharge.
 // A hidden page, a deliberate pause and reduced motion consume no idle frames.
 clearTimeout(loopTick);
 if(live&&hasMotion&&!hold&&!offline())loopTick=setTimeout(request,22);
 scheduleKPI();
 if(draw){
  resultCanvas.hidden=!kpi;
  if(kpi)draw(u-3,t,w,h,values(),resultSpace())
 }
 if((play&&!offline())||u!==target||(!paused&&!reduced.matches&&resolveBlend<1))request()
}
steps.forEach((b,i)=>b.onclick=()=>seek(chapter(i)));
$('advance').onclick=()=>{
 const here=reduced.matches?still:u;
 const local=({mill:anchors.grind,grind:anchors.grate,grate:anchors.outlet,feed:anchors.vortex,vortex:anchors.rise,pulp:anchors.foam,foam:anchors.overflow,jaw:anchors.belt,belt:anchors.mesh,mesh:anchors.grains})[lastAngle];
 if(local!==undefined){seek(local);return}
 const next=({4:4})[current];
 if(reduced.matches&&here<next){still=next;request();return}
 if(current<7)seek(current===4?anchors.pulp:chapter(current+1));else $('demo').scrollIntoView()
};
$('play').onclick=start;
$('pause').onclick=()=>{if(paused||!play)start();else{paused=true;play=false;labels()}};
for(let k of ['wheel','touchstart','keydown','pointerdown'])addEventListener(k,e=>{
 destination=null;
 if((play||paused)&&!e.composedPath().includes($('pause'))&&!e.composedPath().includes($('focus'))){stop();request()}
},{passive:true});
for(const a of document.querySelectorAll('a[href^="#"]')){
 a.addEventListener('click',e=>{
  const dest=$(a.hash.slice(1));
  if(!dest||e.ctrlKey||e.metaKey)return;
  if(dest!==hero)showSections();
  if(dest===hero&&reduced.matches){still=0;request()}
  if(dest===hero||hero.getBoundingClientRect().bottom>innerHeight){
   e.preventDefault();stop();if(location.hash!==a.hash)history.pushState(null,'',a.hash);dest.scrollIntoView({behavior:'instant'});
  }
 })
}
$('planDemo').oninput=()=>{$('k1').value=$('planDemo').value;$('k1').dispatchEvent(new Event('input',{bubbles:true}))};
for(const id of ['k1','k2','k3'])$(id).addEventListener('input',()=>{resultLabels();if(active)request()});
document.addEventListener('site:language',()=>{resultBounds=null;labels();connectionStatus()});
addEventListener('online',connectionStatus);
addEventListener('offline',connectionStatus);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  clearTimeout(loopTick);
  if(play){play=false;paused=true;labels()}
 }
 request()
});
addEventListener('scroll',request,{passive:true});
addEventListener('resize',resize);
reduced.addEventListener('change',syncMotion);
new IntersectionObserver(entries=>{active=entries[0].isIntersecting;if(active)request();else stop()}).observe(stage);
bars.hidden=true;film.prepend(bars);film.classList.add('fallback');
sequence=blenderSequence(film,request,reduced);
addEventListener('hashchange',openView);
resize();labels();connectionStatus();openView();
})();

