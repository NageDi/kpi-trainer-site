'use strict';
(() => {
  const root = document.documentElement;
  const $ = q => document.querySelector(q);
  const all = q => Array.from(document.querySelectorAll(q));
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  const fine = matchMedia('(hover:hover) and (pointer:fine)');
  const connection = navigator.connection;
  const allow = () => !reduced.matches && !connection?.saveData && !document.hidden;
  const sections = all('main>section:not(#hero)');
  const stagger = (e,i) => e.style.setProperty('--stagger', Math.min(i*47,300)+'ms');
  all('.map li').forEach(stagger);
  all('.route button').forEach(stagger);

  // Apply decoration on approach, leaving the initial mine view free to load.
  function decorate(section) {
    if (section.querySelector('.contours')) return;
    const field = document.createElement('div');
    field.className = 'contours';
    field.setAttribute('aria-hidden','true');
    section.prepend(field);
  }
  const inFrame = new Set();
  function update() {
    root.classList.toggle('sparse', !!connection?.saveData || reduced.matches);
    sections.forEach(s=>s.classList.toggle('present', inFrame.has(s) && allow()));
  }
  const watch = window.IntersectionObserver && new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (isIntersecting) { decorate(target); inFrame.add(target); }
      else inFrame.delete(target);
      target.classList.toggle('present',isIntersecting && allow());
    }
  }, {rootMargin:'36px 0px'});
  const reveal = window.IntersectionObserver && new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) if (isIntersecting) {
      reveal.unobserve(target);
      if (!allow()) continue;
      target.classList.add('draw-in');
      setTimeout(()=>target.classList.remove('draw-in'),900);
    }
  }, {rootMargin:'0px 0px -5% 0px',threshold:.035});
  sections.forEach(s=>watch ? watch.observe(s):decorate(s));
  all('#quiz,.route button,.chat,.calc,.calc-summary').forEach(el=>reveal?.observe(el));
  reduced.addEventListener?.('change',update);
  connection?.addEventListener?.('change',update);
  document.addEventListener('visibilitychange',update);
  update();

  // One copper sheet for each complete base period. Labels and actual amounts
  // come from Site.renderDetails and stay accessible without this drawing.
  const svg = (tag,opts) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [key,value] of Object.entries(opts)) el.setAttribute(key,value);
    return el;
  };
  const stack = count => {
    const pic=svg('svg',{class:'cathodes',viewBox:'0 0 84 62','aria-hidden':'true',focusable:'false'});
    for (let i=0;i<count;i++) {
      const group=svg('g',{'style':'--delay:'+(80+i*62)+'ms;--rise:'+(-2.05*(i+1))+'px'});
      const body=svg('g',{transform:'translate(0 '+(-4.65*i)+')'});
      for (const [key,shape] of [
        ['bevel','M5 41L43 53L79 39V43L43 57L5 45Z'],
        ['shadow','M43 53L79 39V43L43 57Z'],
        ['face','M5 41L41 28L79 39L43 53Z'],
        ['glint','M8 41L43 52L75 40M30 34L65 44']
      ]) body.append(svg('path',{class:key,d:shape,fill:'none','stroke-linejoin':'round'}));
      group.append(body);pic.append(group);
    }
    return pic;
  };
  const dialog=$('#subscription-dialog'),select=$('#plan-select');
  let planCards=[];
  const current = () => planCards.forEach(el=>el.classList.toggle('chosen',
    dialog.open && el.querySelector('button').dataset.openSubscription===select.value));
  function plans() {
    planCards.forEach(el=>reveal?.unobserve(el));
    planCards=all('#plans .plan-list li');
    planCards.forEach((item,i)=>{
      const id=item.querySelector('button').dataset.openSubscription;
      const periods=Math.max(1,Math.round(SITE_CONFIG.PLANS[id].days/SITE_CONFIG.PLANS['1m'].days));
      const title=item.querySelector('.term');
      if (!title.querySelector('svg')) title.append(stack(Math.min(12,periods)));
      stagger(item,i);reveal?.observe(item);
    });
    current();
  }
  plans();
  document.addEventListener('site:language',plans);
  $('#plans').addEventListener('click',current);
  dialog.addEventListener('close',current);
  select.addEventListener('change',()=>{
    current();
    if (dialog.open && allow()) select.animate?.([{boxShadow:'0 0 0 4px var(--glow)'},{boxShadow:'0 0 0 0 transparent'}],{duration:280});
  });

  const calc=$('.calc');
  let flash, lastNum=$('#rT').textContent;
  calc.addEventListener('input',()=>{
    $('.calc-summary').classList.remove('draw-in');
    const value=$('#rT').textContent;
    if (value===lastNum) return;
    lastNum=value;
    if (!allow() || flash?.playState==='running') return;
    flash=$('#rT').animate?.([{color:'var(--amb)'},{color:'var(--ink)'}],{duration:260,easing:'ease-out'});
  });

  // Sample the pointer once per screen refresh. A touch gesture never has an
  // animation listener that can delay scrolling or grabbing a range control.
  let next=0, panel=null, x=0, y=0;
  function light(){
    next=0;
    if (!panel?.isConnected || !allow() || !fine.matches) return;
    const r=panel.getBoundingClientRect();
    panel.style.setProperty('--px',Math.round(x-r.left)+'px');
    panel.style.setProperty('--py',Math.round(y-r.top)+'px');
  }
  for(const el of [$('#plans'),$('#quiz'),calc]){
    el.addEventListener('pointermove',e=>{
      if (e.pointerType!=='mouse'||!allow()||!fine.matches) return;
      panel=e.target.closest('#quiz,.calc,.plan-list li');
      if (!panel) return;
      x=e.clientX;y=e.clientY;
      if (!next) next=requestAnimationFrame(light);
    },{passive:true});
  }
})();

// The measurement tool runs only when explicitly opened. The QR home page stays unchanged.
(() => {
  const requested=new URLSearchParams(location.search).get('check')==='1';
  if (requested) {
    const script=document.createElement('script');
    script.src='device.js';
    document.head.append(script);
  }
  const source=document.querySelector('.sources details');
  if (!source || !/^192\.168\.\d+\.\d+$/.test(location.hostname)) return;
  const p=document.createElement('p'),link=document.createElement('a');
  p.append(link);source.append(p);
  const sync=()=>{
    const uz=document.documentElement.lang==='uz';
    link.textContent=uz?'Ushbu qurilmada kadrlar almashuvini tekshirish':'Проверить плавность на этом устройстве';
    link.href='?check=1'+(uz?'&lang=uz':'')+'#vortex';
  };
  sync();
  new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
