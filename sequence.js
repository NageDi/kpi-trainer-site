'use strict';
// Frame numbers in the Blender project are 1-based. Each pair of equal
// camera poses encloses a complete cycle of the machinery or froth.
const processTimeline=(()=>{
 // The shovel is a single discharge. Play only to the settled load (171),
 // then leave room for the scroll-controlled departure of the truck.
 const motions=[
  [0,81,194,20,'load',171],
  [1,66,126,18,'jaw'],[1,146,206,19,'belt'],
  [2,15,75,19,'mesh'],[2,101,161,20,'grains'],
  [4,1,49,20,'grind'],[4,50,96,20,'grate'],[4,97,145,20,'outlet'],
  [5,73,145,20,'vortex'],
  [6,76,148,20,'foam'],[6,170,242,20,'overflow']
 ];
 const positions={
  // The loaded truck must reach the front three-quarter shot before the dissolve.
  0:[[0,1],[124,171],[134,189],[145,210],[153,219],[161,222]],
  1:[[145,1],[169,66],[189,126],[193,136],[194,137],[197,146],[216,206],[221,210]],
  2:[[211,1],[219,15],[231,75],[238,101],[251,161],[257,175]],
  4:[[300,1],[304,3],[308,9],[313,25],[322,49]],
  5:[[345,1],[365,14],[382,46],[393,73],[419,145],[441,181],[457,193]],
  6:[[441,1],[482,62],[489,76],[515,148],[525,170],[543,242],[557,267]]
 };
 // The two changes of side are cuts. A fractional sample must never
 // mix the charge side of the grate into the product side.
 const grate=[[322,50],[328.5,73],[335,96]];
 const outlet=[[335,97],[341,121],[349,141],[353,145]];
 const millPlan=f=>f<50?'grind':f<97?'grate':'outlet';
 // Seconds for the guided viewing. Manual scrolling has no time limit.
 const clock=[[0,0],[58,4.06],[124,8.60],[145,10.45],[161,11.96],[193,16.25],[194,16.47],
   [211,18.97],[221,20.18],[241,24.5],[257,26.2],[300,29.98],[304,30.28],[308,30.58],
   [313,31.38],[322,32.58],[328.5,33.73],[335,34.93],[341,36.13],[349,37.13],[353,37.33],[365,38.28],
   [382,39.87],[393,41.22],[419,44.82],[441,46.62],[457,47.74],
   [482,50.19],[489,50.92],[515,54.52],[525,55.62],[543,59.22],[557,60.40],[709.7,71.089]];
 const anchors={load:.701,belaz:1.444,jaw:1.794,belt:2.043,mesh:2.234,grains:2.398,mill:2.91,grind:3.13,grate:3.285,outlet:3.41,feed:3.65,vortex:4.035,rise:4.385,pulp:4.69,foam:4.923,overflow:5.308};
 function map(rows,x,a=0){
  let b=1-a;
  if(x<=rows[0][a])return rows[0][b];
  for(let i=1;i<rows.length;i++){
   const left=rows[i-1],right=rows[i];
   if(x<=right[a])return left[b]+(right[b]-left[b])*(x-left[a])/(right[a]-left[a])
  }
  return rows.at(-1)[b]
 }
 function frame(id,x,start,end,n){
  if(id===4&&x>=322)return map(x>=335?outlet:grate,x);
  if(positions[id])return map(positions[id],x);
  return 1+(n-1)*Math.min(1,Math.max(0,(x-start)/(end-start)))
 }
 const motionAt=(i,f)=>motions.find(([j,lo,hi])=>i===j&&f>=lo&&f<=hi);
 function view(id,u){
  if(id===2)return u<1.935?'jaw':u<2.16?'belt':u<2.345?'mesh':'grains';
  if(id===3)return u<3.04?'mill':millPlan(frame(4,u*100));
  if(id===4)return u<3.82?'feed':u<4.27?'vortex':'rise';
  if(id===5)return u<4.825?'pulp':u<5.207?'foam':'overflow';
  return ''
 }
 return {anchors,frame,motionAt,view,millPlan,seconds:u=>map(clock,u*100),position:t=>map(clock,t,1)/100,end:clock.at(-1)[1]}
})();
function particleMotion(canShow){
 let current=null;
 const wrap=(v,len)=>((v%len)+len)%len;
 // A user may resume scrolling from any phase of a loop. Re-anchor the
 // remaining distance to the nearest end of this shot without a backwards jump.
 function follow(interval,raw,options,shown){
  if(!interval){current=null;return raw}
  const [,lo,hi,fps,name,stop]=interval,span=hi-lo;
  if(current?.name!==name)current={name,raw,value:raw,time:options.now,anchor:null,free:false};
  const state=current;
  const elapsed=Math.max(0,Math.min(80,options.now-state.time));
  state.time=options.now;
  if(shown!=null){
   state.raw=raw;state.value=shown;state.anchor=null;state.free=true;state.missing=false;
   return shown
  }
  if(options.live){
   if(!state.free){state.value=Math.round(state.value);state.free=true}
   const missing=canShow&&!canShow(interval[0],Math.round(state.value));
   if(!options.frozen&&!state.missing&&!missing){
    const before=state.value,next=before+fps*elapsed/1000;
    if(stop===undefined)state.value=lo+wrap(next-lo,span);
    else if(state.value<stop)state.value=Math.min(stop,next);
    if(canShow&&!canShow(interval[0],Math.round(state.value)))state.value=before
   }
   state.missing=missing;
   state.raw=raw;
   return Math.round(state.value)
  }
  if(state.free){
   state.anchor=[state.raw,state.value];
   state.free=false
  }
  state.value=raw;
  if(state.anchor){
   const [p,v]=state.anchor;
   const bound=raw<p?lo:hi;
   const fraction=Math.abs(bound-p)<1e-3?1:(raw-p)/(bound-p);
   state.value=v+Math.min(1,Math.max(0,fraction))*(bound-v)
  }
  state.raw=raw;
  return state.value
 }
 return follow
}

// Follow the cab as the camera swings around the nose. Normal portraits
// include both axles. A tight crop without text prioritises the windscreen.
function haulPlate(mine){
 const clamp=x=>Math.min(1,Math.max(0,x));
 const truck=clamp((mine-62)/19)*clamp((161-mine)/16),close=clamp((mine-113)/24)*clamp((158-mine)/12);
 const room=clamp((mine-143)/15)*clamp((179-mine)/18);
 return {height:1.13-.17*truck+.065*close-.084*room,base:.68+.066*truck+.155*close}
}
function haulFocus(frame,visible,base){
 const clamp=x=>Math.min(1,Math.max(x,0));
 const ease=t=>t*t*(3-2*t);
 const follow=ease(clamp((frame-154)/17));
 if(!follow||visible>=1)return base;
 const close=ease(clamp((frame-207)/15));
 const center=Math.max(.691+.012*close,.932+.021*close-visible*.5);
 const target=clamp((center-visible*.5)/(1-visible));
 return base+follow*(target-base)
}
function blenderSequence(film,request,reduced){
 // Prefix, start / end on the scroll timeline, frame count and offset
 const ranges=[
  ['film/01',0,161,222,0], ['film/03',145,221,210,0], ['film/03b',211,257,175,0],
  ['film/04',241,308,90,0], ['film/04',300,353,145,90], ['film/05',345,457,193,0],
  ['film/06',441,557,267,0], ['frames/2',541,657,117,0]
 ];
 const lastShot=ranges.length-1;
 let interval=null,live=false,held=null,wasFrozen=false;
 const portrait=matchMedia('(max-width:740px) and (orientation:portrait),(max-aspect-ratio:4/5)');
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
 canvas.className='sequence';canvas.hidden=true;film.append(canvas);
 const poster=film.querySelector('#opening');
 const cache=new Map(),failed=new Set();
 let network=window.networkFrames?.(cache,request,ranges,canvas,true)||null;
 const available=k=>cache.get(k)?.ready||failed.has(k);
 const follow=particleMotion((i,n)=>available(i*1000+n));
 addEventListener('online',()=>{failed.clear();request()});
 addEventListener('pageshow',request);
 let posterMissing=false,waiting=[],inFlight=0,previous=0,direction=1,last='',slot=0;
 const clamp=v=>Math.max(0,Math.min(1,v));
 const key=(id,f)=>id*1000+Math.min(ranges[id][3],Math.max(1,f));
 function pump(){
  while(inFlight<4&&waiting.length){
   const k=waiting.shift();
   if(cache.has(k)||failed.has(k))continue;
   const image=(k===1&&poster&&!posterMissing)?poster:new Image(),entry={image,ready:false};
   image.decoding='async';cache.set(k,entry);inFlight++;
   const range=ranges[Math.floor(k/1000)];if(image!==poster)image.src=range[0]+'-'+String(k%1000+range[4]).padStart(3,'0')+'.jpg';
   image.decode().then(()=>{entry.ready=true},()=>{
    cache.delete(k);
    if(image===poster)posterMissing=true;else failed.add(k)
   })
    .finally(()=>{inFlight--;pump();request()})
  }
 }
 function schedule(shots,p,options){
  if(options.offline){waiting=[];return}
  const scroll=network?.scroll?.update(shots,p,options);
  if(network&&p>0){
   let target=shots;
   const aim=options.destination??scroll?.aim;
   if(aim!=null){
    const x=aim*100;
    const i=ranges.findLastIndex(([,a,b])=>x>=(a+(a===0?0:5))&&x<=b);
    if(i>=0){const [,a,b,n]=ranges[i];target=[[i,processTimeline.frame(i,x,a,b,n),1]]}
   }
   const ahead=!reduced.matches&&(options.play||options.destination!=null||live&&!options.frozen||!options.rest);
   if(network(target,ahead,live?interval:null,live||options.play||options.destination!=null?1:direction,options.play?p/100:null,options.limit,scroll?.fast))return;
   network=null
  }
  // Discard queued lookahead after a seek and prioritise the target pair.
  const focus=shots.map(([id,f])=>key(id,Math.round(f)));
  waiting=focus.slice();
  if(p>0&&!reduced.matches&&!network&&!(options.frozen&&options.rest)){
   for(const d of [1,-1,2,-2,3,4,-3,5,6,7,8]){
    for(const [id,f] of shots){
     let next=Math.round(f)+(live?1:direction)*d;
     if(live&&interval[5]===undefined&&next>interval[2]){
      // The last pose is a duplicate. A fractional step can round to either
      // endpoint. Keep both resident or a missing first frame blocks the loop.
      if(next===interval[2]+1)waiting.push(key(id,interval[1]));
      next-=interval[2]-interval[1]
     }
     waiting.push(key(id,next))
    }
   }
   ranges.forEach(([,lo,hi,n],i)=>{
    if(direction>0&&lo>p&&lo-p<13)waiting.push(key(i,1),key(i,2));
    if(direction<0&&hi<p&&p-hi<13)waiting.push(key(i,n),key(i,n-1))
   });
  }
  for(const [k,e] of cache){
   if(cache.size<=(portrait.matches?18:28))break;
   if(e.ready&&!waiting.includes(k))cache.delete(k)
  }
  pump()
 }
 function trim(){
  waiting=[];
  if(network)network([],false);
  for(const [k,e] of cache)if(k!==1&&e.ready)cache.delete(k)
 }
 // Keep a small preview of each mill camera. During a cold seek a stale
 // frame from the drum must never illustrate the outlet or vice versa.
 let plans=null;
 function prepareMill(){
  if(plans||typeof Image==='undefined')return;
  function load(ext){
   const image=new Image();
   plans={image,ready:false};
   image.decoding='async';image.fetchPriority='low';image.src='img/mill-plans.'+ext;
   image.decode().then(()=>{plans.ready=true;request()},()=>{
    // A browser without WebP must have the same safe camera transitions
    // while the first JPEG group is on its way.
    if(ext==='webp')load('jpg')
   })
  }
  load('webp')
 }
 const planOf=k=>k>=4001&&k<=4145?processTimeline.millPlan(k-4000):'';
 function layers(id,f){
  const n=Math.floor(f),a=key(id,n),b=key(id,n+1);
  const match=id===4?k=>planOf(k)===planOf(a):()=>true;
  if(cache.get(a)?.ready&&(n===f||!match(b)))return [[a,1]];
  if(cache.get(a)?.ready&&cache.get(b)?.ready)return [[a,1-(f-n)],[b,f-n]];
  const proxy=network?.scroll?.frame(id,f);
  for(let j=0;j<12;j++){
   for(const k of [key(id,Math.round(f)-j),key(id,Math.round(f)+j)])
    if(match(k)&&cache.get(k)?.ready)return [[k,1]];
   if(proxy&&match(key(id,proxy.f))&&Math.abs(f-proxy.f)<j+.5)return [[key(id,proxy.f),1,proxy]]
  }
  return []
 }
 function paint(image,tile,x,y,w,h){
  if(image.atlas){tile=image;image=tile.atlas}
  if(tile)ctx.drawImage(image,tile.x,tile.y,tile.w,tile.h,x,y,w,h);
  else ctx.drawImage(image,x,y,w,h)
 }
 return function show(u,w,h,settle,options){
  const p=u*100;
  if(!options.offline&&p>274&&p<354)prepareMill();
  // A pause can arrive while the camera is settling after a swipe. Preserve
  // the displayed pose within its own motion interval. A new scroll target,
  // view change, or resumed clock immediately hands control back to the user.
  const holding=options.frozen&&!options.offline&&Number.isFinite(options.drag);
  if(!holding||held?.target!==options.drag)held=null;
  if(holding&&!wasFrozen&&interval){
   const [i,lo,hi]=interval,frame=slot-i*1000;
   const raw=Math.round(processTimeline.frame(i,options.drag));
   if(frame>=lo&&frame<=hi&&processTimeline.motionAt(i,raw)===interval)
    held={i,frame,raw,target:options.drag}
  }
  wasFrozen=!!options.frozen;
  if(!p&&previous)trim();
  if(p!==previous)direction=p>previous?1:-1;
  previous=p;
  const id=ranges.filter(r=>p>=r[2]).length;
  if(id>lastShot){canvas.dataset.wait='';canvas.dataset.preview='';trim();canvas.hidden=true;canvas.dataset.motion='';canvas.dataset.stall='';follow(null);return true}
  const hi=ranges[id][2],lo=ranges[id+1]?.[1]??641;
  let r=clamp((p-lo)/(hi-lo));
  r=r*r*(3-2*r);r+=((p>=(hi+lo)/2?1:0)-r)*settle;
  const shots=[];
  function add(i,weight){
   const [,start,end,n]=ranges[i];
   shots.push([i,processTimeline.frame(i,p,start,end,n),weight])
  }
  if(held)shots.push([held.i,held.raw,1]);
  else{
   if(r<1)add(id,1-r);
   if(r>0&&id<lastShot)add(id+1,r)
  }
  // At rest, finish a falling load once or keep the material flowing under a locked camera.
  // Scrolling, pausing a guided showing and reduced motion take precedence.
  for(const shot of shots)shot[1]+=(Math.round(shot[1])-shot[1])*settle;
  const dominant=shots.length===1?shots[0]:null;
  interval=dominant&&!reduced.matches&&!options.replaying?processTimeline.motionAt(dominant[0],dominant[1]):null;
  live=!!(interval&&options.live);
  if(dominant)canvas.dataset.sample=key(dominant[0],Math.round(dominant[1]));
  if(interval)dominant[1]=follow(interval,dominant[1],options,held?.frame);
  else follow(null);
  const done=interval?.[5]!==undefined&&dominant[1]>=interval[5];
  const label=done?'':interval?.[4]||'';
  if(canvas.dataset.motion!==label)canvas.dataset.motion=label;
  schedule(shots,p,options);
  // The last drawn pixels outlive the decoder entry. Wait for that exact
  // pose on a cache miss instead of drawing an adjacent cached picture.
  if(held&&!cache.get(slot)?.ready)return false;
  const stalled=options.play&&shots.some(([i,f,a])=>a>.02&&!available(key(i,Math.round(f))));
  if(canvas.dataset.stall!==(stalled?'1':''))canvas.dataset.stall=stalled?'1':'';
  const alpha=id===lastShot?1-r:1;
  if(!alpha){canvas.dataset.wait='';canvas.hidden=true;return true}
  let stack=[];
  // While timed playback is buffering, retain the previous picture. A future
  // MP4 group may decode before the group containing the start of this shot.
  // A nearest-frame guess here would make the truck jump back on replay.
  if(!stalled)for(const [i,f,weight] of shots)for(const [k,a,tile] of layers(i,f))if(a*weight>.00001)stack.push([k,a*weight,tile]);
  const wait=network&&p>0&&!options.offline&&!stack.length?'1':'';
  if(canvas.dataset.wait!==wait)canvas.dataset.wait=wait;
  if(options.offline&&!stack.length)canvas.hidden=true;
  if(!stack.length){
   network?.detail?.(0);
   const wanted=processTimeline.view(3,u);
   const wet=p>=304&&p<349,previousPlan=planOf(slot);
   const conflict=wet?previousPlan!==wanted:previousPlan&&p>=249&&p<304;
   if(!conflict||options.offline)return id===lastShot&&r>0;
   if(!plans?.ready||!wet){
    canvas.hidden=true;canvas.dataset.frame='';last='';slot=0;return false
   }
   const column={grind:0,grate:1,outlet:2}[wanted],image=plans.image;
   const w=image.naturalWidth/3,h=image.naturalHeight;
   stack=[[ [4025,4073,4121][column],1,{image,x:w*column,y:0,w,h,tier:'plan'} ]];
  }
  canvas.hidden=false;canvas.style.opacity=alpha;
  const mobile=portrait.matches,dpr=Math.min(devicePixelRatio,1.6,Math.sqrt(2300000/(w*h)));
  const W=Math.round(w*dpr),H=Math.round(h*dpr);
  const clear=film.parentElement.classList.contains("clear");
  const still=network?.detail?.(mobile&&options.rest&&settle===1&&!live&&!options.play&&!options.offline&&
    stack.length===1&&!stack[0][2]&&+canvas.dataset.sample===stack[0][0]?stack[0][0]:0);
  const signature=[W,H,mobile,clear,!!still,...stack.map(([k,a,tile])=>(tile?.tier||'')+k+':'+a)].join('/');
  if(signature!==last){
   last=signature;
   if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
   // Use the visible frame to keep the falling ore in the mobile crop even at rest.
   const mine=shots[0]?.[0]===0?(shots[0][1]-1)*161/221:p;
   const framing=haulPlate(mine);
   const vh=mobile&&!clear?Math.min(H*.6,W*framing.height):H;
   const width=Math.max(W,vh*16/9),height=width*9/16;
   const left=(W-width)*(mobile ? framing.base : .655),top=(vh-height)*.5;
   if(mobile){ctx.fillStyle='#0d2227';ctx.fillRect(0,0,W,H)}
   // Keep the rupturing bubble in the portrait crop, including the
   // extra zoom when captions are hidden. Ease toward the launder next.
   const focusFilm=clear ? clamp((.68*width-.5*W)/Math.max(1,width-W)) : .705;
   const filmX=.705+(focusFilm-.705)*clamp((p-480)/9);
   const frothX=filmX+(.53-filmX)*clamp((p-515)/10);
   let sum=0,peak=0,preview='';
   for(const [k,a,tile] of stack){
    sum+=a;ctx.globalAlpha=a/sum;
    const sheet=Math.floor(k/1000),img=still||tile?.image||cache.get(k).image;
    if(sheet===3){
     // The exploded assembly needs space on both sides, including on phones.
     const sw=Math.min(W*(mobile?1.29:clear?1.29:.898),H*2.02);
     const sh=sw*9/16;
     const sx=(clear||mobile?W*.5:W*.665)-sw*.634,sy=(vh-sh)*.5;
     // Avoid copying a second full-size canvas for every fractional frame.
     // In a dissolve the background must affect only the margins, or it
     // would darken the previous scene behind the incoming mill twice.
     ctx.fillStyle='#020f16';
     if(sum===a)ctx.fillRect(0,0,W,H);
     else if(stack[0][0]<3000){
      const x0=Math.round(sx),x1=Math.round(sx+sw),y0=Math.round(sy),y1=Math.round(sy+sh);
      if(y0>0)ctx.fillRect(0,0,W,y0);
      if(y1<H)ctx.fillRect(0,y1,W,H-y1);
      if(x0>0)ctx.fillRect(0,y0,x0,y1-y0);
      if(x1<W)ctx.fillRect(x1,y0,W-x1,y1-y0)
     }
     paint(img,tile,sx,sy,sw,sh)
    }else{
     const vx=mobile&&sheet===0 ? haulFocus(k,W/width,framing.base)
      : mobile&&sheet===4 ? (k<4050?(clear?.645:.672):k<4097?.55:(clear?.648:.636)) : mobile&&sheet===2 ? .6
      : mobile&&sheet===6 ? frothX
      : mobile&&sheet===1 ? .73-.144*clamp((p-192)/4) : null;
     paint(img,tile,vx===null?left:(W-width)*vx,top,width,height)
    }
    if(a>=peak){slot=k;peak=a;preview=tile?.tier||''}
   }
   ctx.globalAlpha=1;canvas.dataset.frame=slot;
   if(still)canvas.dataset.still=slot;
   else if(canvas.dataset.still)delete canvas.dataset.still;
   if(canvas.dataset.preview!==preview)canvas.dataset.preview=preview;
   const quality=cache.get(slot)?.quality;
   if(quality&&canvas.dataset.quality!==quality)canvas.dataset.quality=quality;
   film.classList.add('loaded');
   if(mobile&&!clear){
    const edge=ctx.createLinearGradient(0,vh*.76,0,vh);
    edge.addColorStop(0,'rgba(13,34,39,0)');edge.addColorStop(1,'#0d2227');
    ctx.fillStyle=edge;ctx.fillRect(0,vh*.76,W,vh*.24+1);
   }
  }
  return id===lastShot&&r>0
 }
}


