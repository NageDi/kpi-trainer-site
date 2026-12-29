'use strict';
// Optional, local-only viewer. Count changes of the drawn Blender frame, not display refreshes.
(() => {
  const $=q=>document.querySelector(q);
  const canvas=$('#film .sequence'), logo=$('header .logo');
  if (!canvas || !logo || $('#probeButton')) return;
  const stage=$('#stage'), drift=$('#drift');
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const style=document.createElement('link');
  style.rel='stylesheet';style.href='device.css';
  const brand=document.createElement('div');brand.className='watch-brand';
  const control=document.createElement('button');control.type='button';control.id='probeButton';
  control.setAttribute('aria-haspopup','dialog');control.setAttribute('aria-controls','probePanel');
  control.innerHTML='<svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M3 14v-3m5 3V6m5 8V9m5 5V3"/></svg><span></span>';
  const output=control.querySelector('span');
  const dialog=document.createElement('dialog');dialog.id='probePanel';
  dialog.setAttribute('aria-labelledby','probeTitle');
  const uz=()=>document.documentElement.lang==='uz', tr=(ru,locale)=>uz()?locale:ru;
  const phases={
    jaw:['Щёки','Jagʻlar',18],belt:['Лента','Tasma',19],mesh:['Сито','Elak',19],
    grains:['Руда','Ruda',20],foam:['Пена','Koʻpik',20],overflow:['Жёлоб','Nov',20],
    grind:['Помол','Yanchish',20],grate:['Решётка','Panjara',20],outlet:['Выход пульпы','Pulpa chiqishi',20],
    vortex:['Вихрь','Girdob',20]
  };
  const ms=n=>n===null?'—':(n<1?'&lt;1':Math.round(n))+tr(' мс',' ms');
  const median=values=>{
    if(!values.length)return null;
    const a=values.slice().sort((a,b)=>a-b),i=a.length>>1;
    return a.length%2?a[i]:(a[i-1]+a[i])/2;
  };
  const rate=n=>n.toFixed(1).replace('.',',');
  let lastSample=null,cycle=null,scrollStart=null,lastMove=-Infinity,waitUntil=performance.now()+700;
  let lastFrame=canvas.dataset.frame,arrivals=[],active=true,timer=null;
  function interrupt(){
    cycle=null;scrollStart=null;lastFrame=canvas.dataset.frame;lastMove=-Infinity;
  }
  // Only one in-flight wait at a time. Keep the last 60 gestures including
  // those where even a second later there was no new image to time.
  function record(value){
    arrivals.push(value);
    if(arrivals.length>60)arrivals.shift();
    scrollStart=null;
  }
  function moved(event){
    if(!active || dialog.open || document.hidden || stage.hasAttribute('data-guided') || reduce.matches)return;
    const now=performance.now();
    if(now<waitUntil || stage.getBoundingClientRect().bottom<innerHeight*.5 || canvas.hidden){
      interrupt();return;
    }
    if(scrollStart!==null&&now-scrollStart>1000)record(null);
    // Prefer event creation time. An epoch-based timestamp from an older
    // browser cannot be compared with the document's monotonic clock.
    const created=event.timeStamp>0&&event.timeStamp<=now?event.timeStamp:now;
    if(now-lastMove>320&&scrollStart===null)scrollStart=created;
    lastMove=now;cycle=null;
  }
  function measure(now,changed){
    if(!active || dialog.open || document.hidden)return;
    if(scrollStart!==null&&now-scrollStart>1000)record(null);
    if(scrollStart!==null&&changed)record(now-scrollStart);
    const id=canvas.dataset.motion;
    if(!phases[id]||canvas.hidden||drift.hidden||drift.hasAttribute('data-hold')||reduce.matches||
       stage.hasAttribute('data-guided')||now<waitUntil||now-lastMove<400){
      cycle=null;return;
    }
    if(cycle?.id!==id)cycle={id,since:now,times:[]};
    if(changed&&now>cycle.since)cycle.times.push(now);
    const start=Math.max(cycle.since,now-4000);
    while(cycle.times.length && cycle.times[0]<=start)cycle.times.shift();
    if(now-start<1550)return;
    const times=cycle.times;
    let gap=0,t0=start;
    for(const t of times){gap=Math.max(gap,t-t0);t0=t}
    lastSample={id,hz:1000*times.length/(now-start),peak:Math.max(gap,now-t0),seconds:(now-start)/1000};
  }
  const observer=new MutationObserver(()=>{
    const value=canvas.dataset.frame;
    if(value===lastFrame)return;
    lastFrame=value;measure(performance.now(),true);
  });
  function tick(){
    if(!active||dialog.open||document.hidden)return;
    const now=performance.now();measure(now,false);
    const live=cycle && now-cycle.since>=1550 && lastSample?.id===cycle.id;
    const text=live?Math.round(lastSample.hz)+tr(' к/с',' k/s'):
       now-lastMove<400?tr('Свайп','Surish'):cycle?tr('Замер','Oʻlchov'):tr('Итоги','Natija');
    if(output.textContent!==text)output.textContent=text;
    control.toggleAttribute('data-live',!!live);
    const label=tr('Открыть замеры','Natijalarni ochish')+' · '+text;
    if(control.title!==label){control.title=label;control.setAttribute('aria-label',label)}
  }
  function panel(){
    const sample=lastSample,name=sample?phases[sample.id]:null;
    const completed=arrivals.filter(Number.isFinite),missed=arrivals.length-completed.length;
    const extra=missed?tr(' Без смены кадра за 1 с — ',' 1 s ichida kadr almashmagan holatlar — ')+missed+'.':'';
    const row=(title,value)=>'<div><dt>'+title+'</dt><dd>'+value+'</dd></div>';
    const info=name?tr(name[0],name[1])+' · '+rate(sample.seconds)+tr(' с',' s')+' · '+tr('Цель ','Maqsad ')+name[2]+tr(' кадр/с',' kadr/s'):tr('Пример движения','Harakat namunasi');
    const note=reduce.matches?tr('На устройстве включено уменьшение движения. Сайт показывает отдельные кадры.','Qurilmada harakat cheklangan. Sayt alohida kadrlarni koʻrsatadi.'):
      drift.hasAttribute('data-hold')?tr('Движение приостановлено. Чтобы начать замер, нажмите кнопку воспроизведения в кадре.','Harakat toʻxtatilgan. Oʻlchovni boshlash uchun kadrdagi ijro tugmasini bosing.'):
      tr('Остановитесь на плане «Помол», «Выход» или «Вихрь» на 4 секунды. Затем прокрутите страницу и снова нажмите на счётчик.','«Yanchish», «Chiqish» yoki «Girdob» sahnasida 4 soniya toʻxtang. Sahifani suring va hisoblagichni yana bosing.');
    dialog.innerHTML=
      '<small class="probe-sub">'+info+'</small><h2 id="probeTitle">'+tr('Плавность анимации','Animatsiya ravonligi')+'</h2>'+
      '<button type="button" class="probe-x" aria-label="'+tr('Закрыть','Yopish')+'">×</button>'+
      '<p>'+note+'</p><dl>'+
      row(tr('Смен кадров в секунду','Bir soniyadagi kadrlar'),sample?rate(sample.hz):'—')+
      row(tr('Наибольший интервал','Eng uzun oraliq'),ms(sample?.peak??null))+
      row(tr('Отклик при прокрутке','Surishga javob'),ms(median(completed)))+
      '</dl><p class="probe-counts">'+tr('Отклик — медиана от события прокрутки до смены кадра на холсте. Измерений ', 'Surishdan kadr almashguncha oʻtgan vaqt medianasi. Oʻlchovlar soni ')+completed.length+'.'+extra+'</p>'+
      '<p>'+tr('Счётчик показывает, как часто меняется кадр сцены. Данные остаются в этой вкладке.','Hisoblagich sahna kadrlari almashuvini oʻlchaydi. Maʼlumotlar shu varaqda qoladi.')+'</p>'+
      '<div class="probe-actions"><button type="button" id="probeReset">'+tr('Сбросить','Yangilash')+'</button><button type="button" id="probeExit">'+tr('Убрать счётчик','Hisoblagichni yopish')+'</button></div>';
    dialog.querySelector('.probe-x').onclick=()=>dialog.close();
    dialog.querySelector('#probeReset').onclick=()=>{lastSample=null;arrivals=[];dialog.close()};
    dialog.querySelector('#probeExit').onclick=shutdown;
  }
  function start(){
    if(!active||document.hidden||dialog.open)return;
    if(timer===null)timer=setInterval(tick,300);
    observer.observe(canvas,{attributes:true,attributeFilter:['data-frame']});
    tick();
  }
  function stop(){
    clearInterval(timer);timer=null;observer.disconnect();interrupt();
  }
  const visibility=()=>document.hidden?stop():start();
  const locale=new MutationObserver(()=>{tick();if(dialog.open)panel()});
  function shutdown(){
    active=false;stop();locale.disconnect();
    removeEventListener('scroll',moved);removeEventListener('pageshow',start);
    removeEventListener('pagehide',stop);document.removeEventListener('visibilitychange',visibility);
    dialog.close();dialog.remove();brand.replaceWith(logo);style.remove();
    const url=new URL(location.href);url.searchParams.delete('check');
    try{history.replaceState(history.state,'',url.href)}catch{}
    logo.focus({preventScroll:true});
  }
  control.onclick=()=>{tick();stop();panel();dialog.showModal()};
  dialog.addEventListener('close',start);
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  style.onload=()=>{
    if(!active)return;
    document.body.append(dialog);
    logo.before(brand);brand.append(logo,control);
    addEventListener('scroll',moved,{passive:true});
    document.addEventListener('visibilitychange',visibility);
    addEventListener('pagehide',stop);addEventListener('pageshow',start);
    locale.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    start();
  };
  document.head.append(style);
})();
