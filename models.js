// Dynamic KPI scene. The industrial footage is rendered in Blender.
function copperWorld(T,renderer){
const V=(...a)=>new T.Vector3(...a);
const steel=0x40605a,iron=0x162f30;
const mats=new Map(),plain=new T.BoxGeometry();
function material(c){
 if(typeof c==='object')return c;
 if(!mats.has(c))mats.set(c,new T.MeshPhongMaterial({color:c,shininess:24,specular:0x35443f}));
 return mats.get(c)
}
const lerp=(a,b,t)=>a+(b-a)*t,cl=v=>Math.min(1,Math.max(0,v)),smooth=v=>(v=cl(v),v*v*(3-2*v));
function add(p,o,x,y,z){p.add(o);o.position.set(x,y,z);return o}
function group(p,x=0,y=0,z=0){return add(p,new T.Group(),x,y,z)}
function mesh(p,g,c,x=0,y=0,z=0){const m=add(p,new T.Mesh(g,material(c)),x,y,z);m.castShadow=m.receiveShadow=true;return m}
function box(p,c,x,y,z,w,h,d){const o=mesh(p,plain,c,x,y,z);o.scale.set(w,h,d);return o}
function batch(p){
 const bins=new Map();
 for(let o of [...p.children])if(o.isMesh&&!o.isInstancedMesh&&o.geometry===plain){
 const key=o.geometry.id+'-'+o.material.id;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(o)}
 for(let a of bins.values())if(a.length>1){
 const m=new T.InstancedMesh(a[0].geometry,a[0].material,a.length);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;
 a.forEach((o,i)=>{o.updateMatrix();m.setMatrixAt(i,o.matrix);p.remove(o)});p.add(m)}
 return p
}
function tex(size,draw){const canvas=typeof document==='undefined'?new OffscreenCanvas(size,size):document.createElement('canvas');canvas.width=canvas.height=size;draw(canvas.getContext('2d'),size);const t=new T.CanvasTexture(canvas);return t}
function decal(p,x,y,z,str,w){
 let t=tex(256,g=>{g.fillStyle='#0a2427e6';g.fillRect(31,67,194,123);g.fillStyle='#d9f0e4';g.font='bold 96px Arial';g.textAlign='center';g.fillText(str,128,163)});
 let o=mesh(p,new T.PlaneGeometry(w,w),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,fog:false}),x,y,z);o.castShadow=false;return o}
function room(bg,fog,hemi,sun){
 let s=new T.Scene();s.background=new T.Color(bg);s.fog=new T.FogExp2(bg,fog);
 s.add(new T.HemisphereLight(0xfff4e9,0x79869d,hemi));
 let key=add(s,new T.DirectionalLight(0xfbf5e4,sun),12,18,7);key.castShadow=true;
 Object.assign(key.shadow.camera,{left:-14,right:14,bottom:-14,top:14,near:.2,far:62});key.shadow.camera.updateProjectionMatrix();key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.00035;key.shadow.normalBias=.025;
 return s
}
function result(){
 const s=room(0x0d2227,.018,.66,.89),base=group(s),pillars=[];
 add(s,new T.DirectionalLight(0x90eac4,1.5),-4,3,-7);
 add(s,new T.PointLight(0x9eeadd,1.21,16),6,5,-4);
 box(base,0x10292a,0,-.49,0,140,.9,140);
 for(let j=-23;j<=23;j++){
 box(base,0x254944,j*1.55,-.034,0,.014,.012,80);box(base,0x254944,0,-.034,j*1.55,80,.012,.014)}
 const copper=new T.MeshPhongMaterial({color:0xa56a49,specular:0xffc38b,shininess:16});
 for(let j=0;j<3;j++){
 let x=(j-1)*2.46;
 box(base,iron,x,.19,0,2.32,.4,2.64);box(base,steel,x,.46,0,2.19,.17,2.58);
 const stack=group(s,x,.54,0);
 for(let k=0;k<20;k++){
 box(stack,copper,0,.113+k*.226,0,1.92,.214,2.12);
 box(stack,0xc2835e,0,.208+k*.226,1.059,1.91,.024,.018);
 for(let z of [-1,1])box(stack,copper,1.02,.113+k*.226,z*.79,.25,.194,.36)
 }
 box(stack,0xdeb693,0,4.51,0,1.92,.032,2.12);
 batch(stack);
 const tag=decal(s,x,5,0,'K'+(j+1),1.33);
 const value=decal(s,x,2.7,1.12,'100%',1.56);
 pillars.push({stack,tag,value})
 }
 batch(base);
 return [s,(u,t,values,thickness)=>{
 pillars.forEach(({stack,tag,value},j)=>{
 const v=values[j],r=smooth((u-3.46-.075*j)/.37);
 stack.scale.y=.01+r*v/100*thickness;
 tag.position.y=Math.max(1.54,1.085+4.52*stack.scale.y);tag.visible=r>.36;
 value.position.y=.54+Math.max(.38,2.03*stack.scale.y);
 value.visible=r>.36;
 if(value.userData.v!==v){const m=value.material.map,g=m.image.getContext('2d');g.clearRect(0,0,256,256);g.fillStyle='#0d2227';g.fillRect(0,75,256,108);g.fillStyle='#d9f0e4';g.font='bold 86px Arial';g.fillText(v+'%',128,156,240);m.needsUpdate=true;value.userData.v=v}
 })
 }]
}

const [scene,update]=result();
const camera=new T.PerspectiveCamera(43,1,.16,980);
const track= [[3.389,8.9,8,6,.2,1,0,43],[4,5,6.8,13,0,3.46,0,43],[4.25,3,6.1,14,0,3.38,0,43]]
;
function cameraAt(track,u){
 let i=1;while(i<track.length-1&&track[i][0]<u)i++;
 const a=track[i-1],b=track[i],h=b[0]-a[0],k=cl((u-a[0])/h);
 function tangent(j,n){
  if(j<=0||j>=track.length-1)return 0;
  const slope=q=>(track[q][n]-track[q-1][n])/(track[q][0]-track[q-1][0]);
  const p=slope(j),q=slope(j+1);return p*q<=0?0:2*p*q/(p+q)
 }
 return a.map((x,n)=>lerp(x,b[n],smooth(k))+h*k*(1-k)*((1-k)*tangent(i-1,n)-k*tangent(i,n)))
}
const probe=V(0,0,0);
function draw(u,t,w,h,values,bounds){
 // Fit the envelope at the maximum allowed KPI, never the current values.
 // The scale stays fixed under slider input. Compact views use thinner plates.
 const [left,top,right,bottom]=bounds||[.53*w,.26*h,.945*w,.78*h];
 const width=right-left,height=bottom-top;
 const thickness=Math.max(.285,Math.min(1,(8.18*height/width-1.83)/5.47));
 update(u,t,values,thickness);
 const v=cameraAt(track,u);
 const angle=.32+.68*thickness;
 camera.position.set(v[1],v[5]+(v[2]-v[5])*angle,v[3]);camera.lookAt(V(...v.slice(4,7)));
 camera.clearViewOffset();camera.aspect=w/h;camera.zoom=1;camera.fov=v[7];
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
 function corners(x,y,z){
  for(const side of [-x,x])for(const end of [-z,z]){
   probe.set(side,y,end).project(camera);
   const dx=probe.x*w*.5,dy=-probe.y*h*.5;
   x0=Math.min(x0,dx);x1=Math.max(x1,dx);y0=Math.min(y0,dy);y1=Math.max(y1,dy)
  }
 }
 const full=.01+1.2*thickness;
 corners(3.62,-.025,1.32);
 corners(3.62,.54,1.32);
 corners(3.62,.54+4.53*full,1.1);
 corners(3.1,1.46+4.52*full,0);
 const scale=Math.min(width/(x1-x0),height/(y1-y0));
 camera.zoom=scale;
 const dx=(w-left-right+scale*(x1+x0))*.5;
 const dy=(h-top-bottom+scale*(y1+y0))*.5;
 camera.setViewOffset(w,h,dx,dy,w,h);
 camera.updateProjectionMatrix();
 renderer.render(scene,camera)
}
draw.prepare=()=>{renderer.setSize(128,80,false);draw(4,0,128,80,[100,100,100])};
return draw
}
