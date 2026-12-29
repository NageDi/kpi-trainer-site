// Network delivery. Each independently decodable group starts with an IDR
// frame and contains at most 12 frames. Video stays local and silent.
// A worker is created only if a non-video group needs decoding.
// Browser downlink describes the internet route. A phone reading the local
// preview can have a much faster (or slower) path to this computer. Reuse
// timings from actual, non-cached transfers. Do not send a probe request.
function previewThroughput(entries,origin){
 const speeds=[];
 let bytes=0;
 for(let i=entries.length-1;i>=0&&speeds.length<5;i--){
  const row=entries[i];
  if(!row.name.startsWith(origin+'/')||!(row.transferSize>=16384&&row.encodedBodySize>=16384)||
     !(row.responseEnd>row.requestStart&&row.requestStart>0))continue;
  speeds.push(row.encodedBodySize*.008/Math.max(8,row.responseEnd-row.requestStart));
  bytes+=row.encodedBodySize
 }
 if(!(bytes>=61440||bytes>=40960&&speeds.length>=2))return;
 speeds.sort((a,b)=>a-b);
 return Math.min(10,speeds[(speeds.length-1)>>1])
}
function networkFrames(cache,request,ranges,canvas,canCrop=false){
 if(!/^https?:$/.test(location.protocol))return null;
 const codec='avc1.640028';
 const supportsVideo=!!(window.createImageBitmap&&document.createElement('video').canPlayType('video/mp4; codecs="'+codec+'"'));
 let useVideo=!window.isSecureContext||!window.VideoDecoder||!window.EncodedVideoChunk||!window.VideoFrame;
 if(useVideo&&(!window.createImageBitmap||(!supportsVideo&&!canCrop)))return null;
 let stills=useVideo&&!supportsVideo,jpeg=false;
 // When both movie extraction and WebP fail, preserve the same frame
 // indices and the transfer budget. Full JPEG masters remain the final
 // fallback for local files, browsers without bitmap decoding and missing groups.
 const partURL=(q,id)=>jpeg?'clips/jpeg/'+q+'/'+id+'.jpg':stills?'clips/still/'+q+'/'+id+'.webp':'clips/'+q+'/'+id+'.mp4';
 const n=12,parts=new Map(),active=new Map(),bytes=new Map(),decoding=new WeakSet();
 const budget=innerWidth<900?6*1024*1024:12*1024*1024;
 const conn=navigator.connection;
 let wanted=new Set(),spent=0,failed=false,slower=0,lastFetch=-Infinity,manualSample=0;
 const group=(id,f)=>id+'-'+Math.floor((f-1)/n);
 const preview=/^192\.168\.\d+\.\d+$/.test(location.hostname);
 let estimate,localSpeed,nextSample=0;
 function speedHint(){
  if(preview&&!conn?.saveData){
   const now=performance.now();
   if(now>=nextSample){
    localSpeed=previewThroughput(performance.getEntriesByType('resource'),location.origin);
    nextSample=now+(localSpeed?1500:350)
   }
   if(localSpeed)return localSpeed
  }
  if(conn?.downlink!=null)return conn.downlink;
  if(estimate)return estimate;
  // Some browsers expose no Network Information API. A slow, uncached opening
  // is a useful first signal without an extra speed-test download.
  const rows=performance.getEntriesByType('resource').filter(e=>e.transferSize&&e.responseStart&&!e.name.includes('/clips/'));
  const span=Math.max(...rows.map(r=>r.responseEnd))-Math.min(...rows.map(r=>r.responseStart));
  const kb=rows.reduce((a,r)=>a+r.encodedBodySize,0)*.008;
  if(span>890&&kb>320)return estimate=Math.min(10,kb*1.22/span);
  if(document.readyState==='complete')estimate=10;
  return 10
 }
 function quality(){
  const speed=speedHint();
  const low=!(localSpeed>=6)&&['slow-2g','2g','3g'].includes(conn?.effectiveType);
  if(conn?.saveData||speed<1.16||slower===3)return 'x';
  if(low||speed<4.7||slower===2)return 's';
  return useVideo||innerWidth<950||speed<9||slower?'m':'l'
 }
 function drop(id){
  for(const k of parts.get(id)||[]){
   cache.get(k)?.image.close();
   cache.delete(k)
  }
  parts.delete(id)
 }
 function cancelActive(){
  for(const controller of active.values())controller.abort();
  active.clear()
 }
 addEventListener('offline',cancelActive);
 function release(){
  detail(0);cancelActive();closeReader();
  for(const id of parts.keys())drop(id);
  bytes.clear();spent=0;wanted.clear()
 }
 addEventListener('pagehide',release);
 conn?.addEventListener?.('change',()=>{slower=0;nextSample=0;localSpeed=undefined;request()});
 function remember(url,data){
  bytes.set(url,data);spent+=data.byteLength;
  while(spent>budget&&bytes.size>1){
   const id=bytes.keys().next().value;spent-=bytes.get(id).byteLength;bytes.delete(id)
  }
 }
 // The site ships one verified, unfragmented MP4 layout. Read the leading
 // sample-size table and AVC configuration; decode each sample as it arrives.
 function layout(data,used,size){
  const d=new DataView(data.buffer,data.byteOffset,used);
  let offset=0,config=0,table=0;
  while(offset+8<=used){
   const length=d.getUint32(offset),type=d.getUint32(offset+4);
   if(length<8)throw Error('invalid media');
   if(type===0x6d646174){ // mdat
    if(!config||!table||d.getUint32(table+8)!==size)throw Error('missing samples');
    const uniform=d.getUint32(table+4);
    const sizes=Array.from({length:size},(_,j)=>uniform||d.getUint32(table+12+j*4));
    if(sizes.some(n=>!n)||sizes.reduce((a,b)=>a+b)!==length-8)throw Error('sample length');
    return {sizes,first:offset+8,config:data.slice(config,config-8+d.getUint32(config-8))}
   }
   if(offset+length>8192)throw Error('invalid header');
   if(offset+length>used)return;
   if(type===0x6d6f6f76){ // moov
    for(let j=offset+8;j<=offset+length-4;j++){
     const tag=d.getUint32(j);
     if(tag===0x61766343)config=j+4; // avcC
     if(tag===0x7374737a)table=j+4   // stsz
    }
   }
   offset+=length
  }
 }
 // Decode the same short, silent group through the browser's native video
 // implementation where WebCodecs is unavailable. No playback or sound.
 async function unpackVideo(data,signal,count,put,base){
  const url=URL.createObjectURL(new Blob([data],{type:'video/mp4'}));
  const video=document.createElement('video');
  video.muted=true;video.playsInline=true;video.preload='auto';
  function waitFor(type,apply){
   return new Promise((resolve,reject)=>{
    const stop=()=>finish(false),done=()=>finish(true);
    const timer=setTimeout(stop,2200);
    function finish(ok){
     clearTimeout(timer);signal.removeEventListener('abort',stop);
     video.removeEventListener(type,done);video.removeEventListener('error',stop);
     if(ok)resolve();else reject(Error('video'))
    }
    if(signal.aborted)return stop();
    video.addEventListener(type,done);video.addEventListener('error',stop);
    signal.addEventListener('abort',stop,{once:true});
    try{apply()}catch{stop()}
   })
  }
  try{
   await waitFor('loadeddata',()=>{video.src=url;video.load()});
   // On a manual seek, extract the requested picture first. On slow phones
   // the eleven preceding seeks can cost more than the download. Keep the
   // original pose numbers even when the sheet crosses a camera cut.
   const focus=manualSample-base,start=focus>=0&&focus<count?focus:0;
   for(let step=0;step<count&&!signal.aborted;step++){
    const i=(start+step)%count;
    await waitFor('seeked',()=>{video.currentTime=(i+.25)/20});
    let frame;
    try{frame=await createImageBitmap(video)}catch{
     await new Promise(resolve=>requestAnimationFrame(resolve));
     try{frame=await createImageBitmap(video)}catch{
      throw Error('video frame')
     }
    }
    put(frame,i)
   }
  }finally{
   video.removeAttribute('src');video.load();URL.revokeObjectURL(url)
  }
 }
 // A browser can advertise H.264 but reject local video blobs. Read all
 // twelve poses from one WebP only on that path, without reducing cadence.
 // Share one decoded sheet among the poses. Repeated createImageBitmap()
 // crops block the WebKit main thread for an entire cluster of frames.
 // The final owner releases the sheet on normal eviction or cancellation.
 let sheetWorker,jobNumber=0,stopped=false;
 const jobs=new Map();
 function closeReader(permanent=false){
  if(sheetWorker){sheetWorker.onmessage=sheetWorker.onerror=sheetWorker.onmessageerror=null;sheetWorker.terminate();sheetWorker=null}
  if(permanent)stopped=true;
  for(const finish of jobs.values())finish()
 }
 async function readAtlas(data,signal,asJPEG){
  const blob=new Blob([data],{type:asJPEG?'image/jpeg':'image/webp'});
  if(!stopped&&window.Worker){
   if(!sheetWorker)try{
    sheetWorker=new Worker('reader-worker.js');
    sheetWorker.onerror=e=>{e.preventDefault();closeReader(true)};
    sheetWorker.onmessageerror=()=>closeReader(true);
    sheetWorker.onmessage=({data:{id,bitmap}})=>{
     const done=jobs.get(id);
     if(done)done(bitmap);else bitmap?.close()
    }
   }catch{closeReader(true)}
   if(sheetWorker){
    const bitmap=await new Promise(resolve=>{
     const id=++jobNumber;
     const abort=()=>finish(),timer=setTimeout(()=>closeReader(true),2000);
     function finish(image){
      clearTimeout(timer);signal.removeEventListener('abort',abort);
      jobs.delete(id);resolve(image)
     }
     if(signal.aborted)return abort();
     signal.addEventListener('abort',abort,{once:true});jobs.set(id,finish);
     try{sheetWorker.postMessage({id,blob})}catch{closeReader(true)}
    });
    if(bitmap){
     if(signal.aborted){bitmap.close();throw Error('aborted')}
     canvas.dataset.reader='worker';return bitmap
    }
    if(signal.aborted)throw Error('aborted');
    closeReader(true)
   }
  }
  canvas.dataset.reader='main';
  return createImageBitmap(blob)
 }

 async function unpackSheet(data,signal,count,put,asJPEG){
  const sheet=await readAtlas(data,signal,asJPEG);
  let owners=1;
  const close=()=>{if(--owners===0)sheet.close()};
  try{
   const w=sheet.width/4,h=sheet.height/3;
   if(!Number.isInteger(w)||!Number.isInteger(h)||w*9!==h*16)throw Error('image group');
   for(let i=0;i<count&&!signal.aborted;i++){
    owners++;
    put({atlas:sheet,x:i%4*w,y:Math.floor(i/4)*h,w,h,close},i)
   }
  }finally{close()}
 }
 async function fetchGroup(id){
  const controller=new AbortController(),signal=controller.signal;
  const [index,part]=id.split('-').map(Number),first=part*n+1;
  const size=Math.min(n,ranges[index][3]-first+1),base=index*1000+first;
  const q=quality(),url=partURL(q,id),native=useVideo,sheet=stills,asJPEG=jpeg;
  let position=0,used=0,sent=0,decoded=0,error,decoder,header,timeout;
  // A link can stop transferring without going offline or returning an HTTP
  // error. Restart the watchdog on progress, never on an animation tick.
  function watch(){
   clearTimeout(timeout);
   timeout=setTimeout(()=>{
    if(signal.aborted||active.get(id)!==controller)return;
    controller.abort();active.delete(id);
    canvas.dataset.issue='timeout';
    if(q!=='x')slower=3;
    else{failed=true;canvas.dataset.quality=canvas.dataset.decoder='jpg';release()}
    request()
   },4200)
  }
  const keys=[],owned=new Map();
  active.set(id,controller);
  let data=bytes.get(url);
  function put(image,i){
   const k=base+i;
   decoded++;
   if(signal.aborted||(k===1&&cache.has(k))){image.close();return}
   // The next request can begin as soon as the first sample is available.
   decoding.add(controller);
   const entry={image,ready:true,quality:q};
   keys.push(k);cache.set(k,entry);owned.set(k,entry);
   if(id===wanted.values().next().value){
    canvas.dataset.quality=q;
    canvas.dataset.decoder=asJPEG?'jpg':sheet?'webp':native?'video':'webcodecs';request()
   }
  }
  function parse(){
   if(!header){
    header=layout(data,used,size);
    if(!header)return;
    position=header.first;
    decoder=new VideoDecoder({
     output:image=>put(image,Math.round(image.timestamp/50000)),error:e=>{error=e}
    });
    decoder.configure({codec,description:header.config,optimizeForLatency:true,hardwareAcceleration:'prefer-software'})
   }
   while(sent<size&&position+header.sizes[sent]<=used){
    const end=position+header.sizes[sent];
    decoder.decode(new EncodedVideoChunk({type:sent?'delta':'key',timestamp:sent*50000,data:data.subarray(position,end)}));
    position=end;sent++
   }
  }
  function clean(){
   clearTimeout(timeout);
   for(const [k,entry] of owned){
    if(cache.get(k)===entry){entry.image.close();cache.delete(k)}
   }
  }
  signal.addEventListener('abort',clean,{once:true});
  try{
   if(!data){
    const begin=performance.now();lastFetch=begin;
    watch();
    const res=await fetch(url,{signal});
    if(!res.ok)throw Error('media');
    if(res.body&&!native){
     const reader=res.body.getReader();
     data=new Uint8Array(Math.min(1048576,Number(res.headers.get('content-length'))||98304));
     while(!signal.aborted){
      const {done,value}=await reader.read();
      if(done)break;
      if(signal.aborted)return;
      watch();
      if(used+value.length>data.length){
       const next=new Uint8Array(Math.max(data.length*2,used+value.length));next.set(data);data=next
      }
      data.set(value,used);used+=value.length;parse()
     }
     if(used!==data.length)data=data.slice(0,used)
    }else{data=new Uint8Array(await res.arrayBuffer());used=data.length}
    if(signal.aborted)return;
    clearTimeout(timeout);remember(url,data);
    if(performance.now()-begin>1070)slower=Math.max(slower,q==='l'?1:q==='m'?2:3)
   }else used=data.length;
   if(native){
    // The network connection is free while the browser seeks within the blob.
    decoding.add(controller);request();
    if(sheet)await unpackSheet(data,signal,size,put,asJPEG);
    else await unpackVideo(data,signal,size,put,base)
   }
   else{
    parse();
    if(sent!==size)throw Error('incomplete group');
    await decoder.flush()
   }
   if(signal.aborted)return;
   if(error||decoded!==size)throw Error('decoder');
   parts.set(id,keys)
  }catch(e){
   if(!signal.aborted){
    if(navigator.onLine===false){cancelActive();request();return}
    canvas.dataset.issue=asJPEG?'jpeg':sheet?'webp':native?'video':decoder?'webcodecs':'media';
    if(!native&&decoder&&supportsVideo)useVideo=true;
    else if(canCrop&&!sheet&&window.createImageBitmap&&data&&(native||decoder)){
     useVideo=true;stills=true
    }else if(canCrop&&!asJPEG&&window.createImageBitmap){
     // This also handles a server with missing MP4 groups. Do not retry a
     // broken image format on every seek or fetch a WebP detail at rest.
     useVideo=true;stills=true;jpeg=true;schedule.scroll=null
    }else{failed=true;canvas.dataset.quality='jpg';canvas.dataset.decoder='jpg'}
    release();request()
   }
  }finally{
   clearTimeout(timeout);
   if(decoder&&decoder.state!=='closed')decoder.close();
   if(active.get(id)===controller)active.delete(id);
   if(!signal.aborted)request()
  }
 }
 // Schedule the guided tour by the time each group first becomes visible.
 // The incoming shot starts before the previous shot ends in a dissolve.
 let guide;
 function futureGroups(){
  const entries=[];
  ranges.forEach(([,start,end,count],i)=>{
   for(let frame=1;frame<=count;frame+=n){
    let a=start,b=end;
    for(let j=0;j<16;j++){
     const x=(a+b)/2;
     if(processTimeline.frame(i,x,start,end,count)<frame-.5)a=x;else b=x
    }
    entries.push([processTimeline.seconds(a/100),group(i,frame)])
   }
  });
  return entries.sort((x,y)=>x[0]-y[0])
 }
 function schedule(shots,look,interval,dir,position,stop,fast){
  if(failed)return false;
  manualSample=position==null&&!interval&&shots.length?shots[0][0]*1000+Math.round(shots[0][1]):0;
  if(fast){
   // Keep the partially decoded group under the pointer. Aborting it
   // would discard the frames already visible while the first sheet loads.
   for(const [id,c] of active)if(!decoding.has(c)&&!shots.some(([i,f])=>group(i,Math.round(f))===id)){
    c.abort();active.delete(id)
   }
   wanted.clear();return true
  }
  wanted=new Set();
  const push=(i,f)=>{
   if(f>=1&&f<=ranges[i][3])wanted.add(group(i,f))
  };
  for(const [i,f] of shots)push(i,Math.round(f));
  if(position!=null){
   // Retain both sides of a fractional sample while the two frames blend.
   // The forecast deliberately overlaps the boundary by two frames.
   for(const [i,f] of shots){push(i,Math.floor(f));push(i,Math.ceil(f))}
   guide??=futureGroups();
   const now=processTimeline.seconds(position);
   const [lead,cap]=({x:[6.5,15],s:[4.8,12],m:[2.2,6],l:[1.16,4]})[quality()];
   // Small WebP groups can buffer across the two high-entropy dissolves.
   // Leave the native video and WebCodecs memory limits unchanged.
   const limit=stills?(quality()==='m'?4:cap):useVideo?Math.min(quality()==='m'?4:7,cap):cap;
   for(const [time,id] of guide){
    if(time>Math.min(stop,now+lead)||wanted.size>=limit)break;
    if(time>now-.105)wanted.add(id)
   }
  }else if(look)for(const [i,f] of shots){
   // Include every intervening group. A loop end may split the next
   // two dozen frames into several groups, including one final partial group.
   const edge=interval&&interval[5]===undefined&&dir>0&&interval[2]-f<28;
   const distance=edge?2*n:n+7;
   for(let d=1;d<=distance;d++){
    let j=Math.round(f)+d*dir;
    if(interval&&interval[0]===i&&interval[5]===undefined&&dir>0&&j>interval[2]){
     if(j===interval[2]+1)push(i,interval[1]);
     j-=interval[2]-interval[1]
    }
    push(i,j)
   }
   if(dir>0&&f>ranges[i][3]-14&&i<ranges.length-1)push(i+1,1)
  }
  for(const [id,c] of active){
   if(!wanted.has(id)){c.abort();active.delete(id)}
  }
  if(!shots.length){if(sheetWorker)closeReader();detail(0);for(const id of parts.keys())drop(id);return true}
  // Keep the most recent groups for short reverse scrubs. The compressed
  // cache is separate and bounded. Explicitly release decoded VideoFrames.
  for(const id of wanted)if(parts.has(id)){
   const keys=parts.get(id);parts.delete(id);parts.set(id,keys)
  }
  let missing=0;
  for(const id of wanted)if(!parts.has(id))missing++;
  for(const id of parts.keys()){
   if(parts.size+missing<=4)break;
   if(!wanted.has(id))drop(id)
  }
  const urgent=wanted.values().next().value;
  const parallel=parts.has(urgent)||decoding.has(active.get(urgent))?2:1;
  if(!parts.has(urgent)&&!active.has(urgent)&&bytes.has(partURL(quality(),urgent)))fetchGroup(urgent);
  for(const id of wanted){
   // On narrow links let the next group get most of its bytes before
   // a speculative group starts sharing the same network connection.
   if(active.size>=parallel){
    // On the compatibility path, seeking through a local video blob may
    // occupy a decoder longer than the download itself. Use that overlap
    // to keep the two network slots fed without increasing the cache.
    if(!useVideo||position==null||parallel<2||active.size>=3||
       [...active.values()].filter(c=>!decoding.has(c)).length>=2)break
   }
   if(active.size&&id!==urgent&&performance.now()-lastFetch<({x:250,s:300,m:useVideo?177:0}[quality()]||0))break;
   if(!active.has(id)&&!parts.has(id))fetchGroup(id)
  }
  return true
 }
 // In portrait view a 960px native video is stretched across the tall crop.
 // Sharpen only three stationary, deliberately selected inspection shots.
 // Never enlarge a video queue or load a full group for a single still.
 let pending,timer;
 const stops=new Set([209,5014,5177]);
 function detail(id){
  if(jpeg||!stops.has(id)||!cache.get(id)?.quality||cache.get(id).quality==='l'||quality()!=='m'||
     speedHint()<6||conn?.saveData||document.hidden||navigator.onLine===false)id=0;
  if(pending?.id===id)return pending.image;
  if(pending){clearTimeout(timer);pending=null}
  if(!id)return;
  const job=pending={id};
  timer=setTimeout(()=>{
   if(job!==pending||document.hidden||navigator.onLine===false||quality()!=='m'||speedHint()<6)return;
   const pic=new Image();
   pic.fetchPriority='low';pic.decoding='async';
   pic.src='img/close-'+id+'.webp';
   pic.decode().then(()=>{
    if(pending===job&&pic.naturalWidth===1440){job.image=pic;request()}
   },()=>{}); // The already visible video frame is the fallback.
  },620)
 }
 schedule.detail=detail;
 schedule.scroll=scrollSamples(request,ranges,quality);
 return schedule
}

// Intermittent fast drags can outrun a round trip for every full video
// group. Sample small 4-by-3 WebP sheets from the same render until the
// pointer stops. Only a directed manual scroll can request these assets.
function scrollSamples(request,ranges,quality){
 const stride={x:10,s:8,m:6,l:4},sheets=new Map();
 // Generated by scrub.py launch. No request or decoding before a manual
 // gesture on a slow link. Use the regular sheet as soon as it arrives.
 const startFrames='data:image/webp;base64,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';
 let start;
 function initial(i,f){
  if(i!==0||f>76||(q!=='s'&&q!=='x'))return;
  if(!start){
   const image=new Image(),entry=start={image,ready:false};
   image.decoding='async';image.src=startFrames;
   image.decode().then(()=>{
    if(start!==entry)return;
    entry.ready=image.naturalWidth===512&&image.naturalHeight===144;
    if(entry.ready&&show)request()
   },()=>{})
  }
  if(!start.ready||f<3)return;
  const j=Math.max(0,Math.min(7,Math.round((f-5)/9)));
  return {image:start.image,x:j%4*128,y:Math.floor(j/4)*72,w:128,h:72,tier:'start',f:5+9*j}
 }
 let prev=null,last=0,moved=-Infinity,dir=1,q,show=false,failed=false,expiry;
 const finalIndex=i=>Math.floor((ranges[i][3]-1)/stride[q]);
 const index=(i,f)=>Math.min(finalIndex(i),Math.max(0,Math.round((f-1)/stride[q])));
 const path=(i,group)=>'clips/scroll/'+q+'/'+i+'-'+group+'.webp';
 function reset(){
  show=false;prev=null;moved=-Infinity;clearTimeout(expiry);sheets.clear();start=null
 }
 addEventListener('pagehide',reset);
 function expire(){
  const dt=performance.now()-moved;
  if(dt>=6500)reset();else expiry=setTimeout(expire,6500-dt)
 }
 function load(i,group,priority){
  const url=path(i,group);
  const known=sheets.get(url);
  if(known){sheets.delete(url);sheets.set(url,known);return}
  const image=new Image(),entry={image,ready:false};
  image.decoding='async';image.fetchPriority=priority;
  sheets.set(url,entry);
  if(sheets.size>4)sheets.delete(sheets.keys().next().value);
  clearTimeout(expiry);expiry=setTimeout(expire,6500);
  image.src=url;
  image.decode().then(()=>{
   if(sheets.get(url)!==entry)return;
   entry.ready=true;
   if(show)request()
  },()=>{
   if(sheets.get(url)!==entry)return;
   failed=true;reset();request()
  })
 }
 function update(shots,p,{now,drag,rest}){
  const dt=Math.max(5,Math.min(36,now-last)),delta=drag-(prev??p);
  last=now;prev=drag??p;
  if(drag==null||failed||navigator.connection?.saveData||!p){
   show=false;moved=-Infinity;return
  }
  // Use the actual scroll input, not the camera's eased position. That
  // lets the network aim for the final precise sample as soon as input stops.
  if(!rest&&Math.abs(delta)>dt*.017){
   if(now-moved>380)q=quality();
   moved=now;dir=Math.sign(delta)
  }
  const age=now-moved;
  show=age<1800;
  if(!show)return;
  if(age>48||rest)return age<470?{aim:drag/100}:null;
  for(const [i,f] of shots){
   if(!start&&i===0&&f<3)initial(i,f);
   const tile=index(i,f),group=Math.floor(tile/12);
   const left=dir>0?11-tile%12:tile%12,next=group+dir;
   const inside=next>=0&&next*12<=finalIndex(i),end=dir>0?finalIndex(i)-tile:tile;
   // At the tail of a sheet request the one that will be under the
   // camera at delivery. Never compete with the first sheet unnecessarily.
   const nearby=sheets.get(path(i,group));
   if(!nearby&&left<3&&inside){load(i,next,'high');continue}
   load(i,group,'high');
   if((nearby?.ready&&left<=9)||left<3){
    if(inside)load(i,next,'low')
   }
   if(end<=10&&ranges[i+dir]&&(nearby?.ready||end<=3))
    load(i+dir,dir>0?0:Math.floor(finalIndex(i-1)/12),'low')
  }
  return {fast:true}
 }
 function frame(i,f){
  if(!show)return;
  const k=index(i,f);
  const entry=sheets.get(path(i,Math.floor(k/12)));
  if(!entry?.ready)return initial(i,f);
  const image=entry.image,w=image.naturalWidth/4,h=image.naturalHeight/3;
  return {image,x:k%4*w,y:Math.floor(k%12/4)*h,w,h,tier:q,f:1+k*stride[q]}
 }
 return {update,frame}
}

