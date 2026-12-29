'use strict';
// Keep renderer initialisation, shader compilation and the KPI camera off
// the UI thread. The main page only sends the most recent requested view.
let render,engine,previous='';
function fallback(){self.postMessage('fallback');self.close()}
self.onmessage=({data})=>{
 try{
  if(data.canvas){
   const {canvas}=data;
   const opts={antialias:true,alpha:false,failIfMajorPerformanceCaveat:true};
   const context=canvas.getContext('webgl2',opts)||canvas.getContext('webgl',opts);
   if(!context)return fallback();
   canvas.addEventListener('webglcontextlost',fallback,{once:true});
   importScripts('assets/three-r128.min.js','models.js');
   engine=new THREE.WebGLRenderer({canvas,context,antialias:true});
   engine.shadowMap.enabled=true;engine.shadowMap.type=THREE.PCFSoftShadowMap;
   render=copperWorld(THREE,engine);
   self.postMessage('ready');
   return
  }
  const {u,t,w,h,dpr,v,bounds}=data,key=[w,h,dpr].join('/');
  if(key!==previous){
   engine.setPixelRatio(dpr);engine.setSize(w,h,false);previous=key
  }
  render(u,t,w,h,v,bounds);
  self.postMessage('drawn')
 }catch{fallback()}
};
