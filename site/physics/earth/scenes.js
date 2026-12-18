let globe,stars,travelCloud,seed=617;
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function sky(){
 let g=surface(1800,1200);g.fillStyle='#010309';g.fillRect(0,0,1800,1200);
 let glow=g.createRadialGradient(865,490,150,865,490,820);
 glow.addColorStop(0,'#06182c');glow.addColorStop(1,'#010307');g.fillStyle=glow;g.fillRect(0,0,1800,1200);
 for(let i=0;i<3200;i++){
   let x=1800*random(),y=1200*random(),r=.42+random()**6*1.17;
   g.fillStyle='rgba(195,218,237,'+(.03+random()**4*.49)+')';g.fillRect(x,y,r,r)
 }
 return g.canvas
}
function haze(){
 // A thin veil of clouds at orbital altitude, made from the same real cloud texture as the globe.
 const g=surface(880,550);g.drawImage(images.terrain,1365,605,340,212.5,0,0,880,550);
 const im=g.getImageData(0,0,880,550),a=im.data;
 for(let i=0;i<a.length;i+=4){a[i+3]=240*S(35,230,a[i+2]);a[i]=214;a[i+1]=230;a[i+2]=241}
 g.putImageData(im,0,0);return g.canvas
}
async function loadImage(id,file=id+'.webp'){
 if(images[id])return;
 const im=new Image();
 im.src='images/'+file;
 await im.decode();
 images[id]=im;
}

async function prepare(){
 await Promise.all(['day','night','terrain'].map(id=>loadImage(id,id+'.jpg')));
 stars=images.skyMap=sky();
 try{globe=createGlobe()}catch(e){console.warn(e);globe=software()}
 travelCloud=haze();
}

const layers=new Map();
async function prepareScene(key){
 if(key==='forest'){
  await Promise.all(['crowns','arms','fans','spurs','branch'].map(id=>loadImage(id)));
  forestAssets();
  return
 }
 if(key==='ocean'){
  await loadImage('bloom');
  feather('bloom');
  return
 }
 if(key==='klamath'){
  await Promise.all(['region','coast','hills','woods'].map(id=>loadImage(id)));
  hillsideAssets();
  feather('region');feather('coast');
  return
 }
 await Promise.all([loadImage(key),loadImage(key+'View',key+'-view.webp')]);
 feather(key+'View')
}

// Start the selected route as soon as the user picks a point. Loading never
// touches the camera: a late response cannot navigate away from a newer choice.
function requestScene(key){
 if(layers.has(key))return;
 layers.set(key,'loading');
 prepareScene(key).then(()=>layers.set(key,'ready')).catch(()=>{
   layers.set(key,'failed')
 });
}
function sceneLimit(){
 const key=side===1?'forest':side===-1?'ocean':target?.id;
 const status=layers.get(key);
 const pending=key&&status!=='ready';
 const limit=pending?(side?1.115:.47):Infinity;
 const show=pending&&(status==='failed'||goal>limit&&(p>=limit||reduced));
 const notice=$('#waiting');
 if(notice.hidden!==!show)notice.hidden=!show;
 if(show&&notice.dataset.state!==key+status){
  notice.dataset.state=key+status;
  const failed=status==='failed';
  notice.querySelector('span').textContent=failed?'Не удалось загрузить маршрут':'Загружаем детали…';
  const retry=notice.querySelector('button');
  retry.hidden=!failed;
  retry.onclick=()=>{layers.delete(key);requestScene(key)}
 }
 return limit
}

let cloudMask;
function makeCloudMask(){
 // Blend broad swirls with smaller filaments to avoid a visible rectangular tile.
 const width=396,height=264,speck=surface(width,height);
 for(const [x,y,w,alpha] of [[1450,820,830,1],[3034,1380,326,.48],[142,405,132,.3]]){
  speck.globalAlpha=alpha;speck.drawImage(images.terrain,x/2,y/2,w/2,w/3,0,0,width,height)
 }
 const detail=speck.getImageData(0,0,width,height),data=detail.data;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const index=(j*width+i)*4;
  const r=Math.hypot(2*i/width-1,2*j/height-1);
  data[index+3]=255*(1-S(.22,.96,r-.246*(data[index+2]/255-.43)))*(1-S(.92,1,r))
 }
 speck.putImageData(detail,0,0);
 return speck.canvas
}
function feather(id){
  cloudMask??=makeCloudMask();
  const a=images[id],b=surface(a.width,a.height);
  b.drawImage(a,0,0);b.globalCompositeOperation='destination-in';
  if(id.endsWith('View')||id==='region')b.drawImage(cloudMask,0,0,a.width,a.height);
  else for(let f of [true,false]){
   let grad=b.createLinearGradient(0,0,f?a.width:0,f?0:a.height);
   for(const [x,y] of [[0,0],[.04,.08],[.14,.86],[.21,1],[.79,1],[.86,.86],[.96,.08],[1,0]])grad.addColorStop(x,'rgba(0,0,0,'+y+')');
   b.fillStyle=grad;b.fillRect(0,0,a.width,a.height)
  }
  images[id+'Soft']=b.canvas;
  if(id==='coast'){
   const f=surface(a.width,a.height);
   f.drawImage(a,0,0);f.globalCompositeOperation='destination-in';
   const grad=f.createLinearGradient(0,0,0,a.height);
   for(const [x,y] of [[0,0],[.06,.54],[.14,1],[.86,1],[.94,.54],[1,0]])grad.addColorStop(x,'rgba(0,0,0,'+y+')');
   f.fillStyle=grad;f.fillRect(0,0,a.width,a.height);images.coastPort=f.canvas;
   const fog=surface(360,225);fog.filter='blur(12px)';fog.drawImage(a,-40,-40,440,305);images.coastBlur=fog.canvas
  }
}
function cover(img){return Math.max(W/img.width,H/img.height)}
// Each image plane has one scale and a fixed landmark in its own local coordinates.
function plane(img,z,alpha=1,u=.5,v=.5,x=.5,y=.5){
 if(alpha<=0)return;
 const k=z*cover(img),w=img.width*k,h=img.height*k;
 out.globalAlpha=clamp(alpha);out.drawImage(img,x*W-u*w,y*H-v*h,w,h);out.globalAlpha=1;
}
function approach(id,z,opacity=1,u=.5,v=.5,x=.5,y=.5){
 let solid=S(1.02,1.39,z);
 if(solid<1)plane(images[id+'Soft'],z,opacity,u,v,x,y);
 if(solid>0)plane(images[id],z,solid*opacity,u,v,x,y)
}

function orbit(p,t){
 const L=S(.055,.54,p);
 const r=radius()*Math.exp(.86*p+6.85*Math.max(0,p-.285)**1.39);
 const cy=.432+.068*S(.11,.49,p);
 const view={w:W,h:H,y:H*cy,r,lat:cam.lat*rad,lon:cam.lon,L,f:H*2.7,t};
 globe(out,view);
 if(p<.207)drawMarkers(view)
}
// Fold a pass through clouds between two distinct spatial scales. Each plane is rigid.
// Both directions use exactly the same camera and the same occlusion at every depth.
function expedition(p,t,site){
 if(p<.793)orbit(p,t);
 if(p<.515)return;
 const [red,green,blue]=site.tint;
 const view=site.id+'View';
 if(p<1.38){
  const first=1-S(.67,.883,p);
  const z=Math.exp(2.46*(Math.min(p,.797)-.706)+.89*Math.max(0,p-.797));
  const reach=S(.71,.79,p);
  if(reach<1)plane(images[view+'Soft'],z,S(.548,.73,p));
  if(reach>0)plane(images[view],z,reach);
  if(first>0){
   const q=p-.515;
   plane(travelCloud,1+q*4.9,S(.515,.67,p)*first*.78,.522-.27*q,.54);
   plane(travelCloud,1.21+q*9,first*S(.535,.72,p)*.55,.54+.29*q,.43)
  }
 }
 if(p>1.17){
  // Hold the real focal detail inside the portrait crop, especially the leopard's eyes.
  const k=clamp((p-1.17)/.83),zoom=1+.184*(1-(1-k)**1.85);
  const focus=site.id==='pamir'?.589:site.id==='australia'?.46:.5;
  const u=.5+(focus-.5)*clamp(1.6-W/H);
  plane(images[site.id],zoom,S(1.217,1.339,p),u,.5,.5,.5);
 }
 if(p>1.005&&p<1.875){
  const mist=S(1.005,1.302,p)*(1-S(1.302,1.703,p));
  const k=p-1.0;
  out.fillStyle='rgba('+red+','+green+','+blue+','+.92*mist+')';out.fillRect(0,0,W,H);
  for(let i=0;i<3;i++){
   const h=clamp(k-.048*i);
   const v=S(.03,.24,h)*(1-S(.295,.69,h));
   const u=i===1?.60:.41;
   if(v>0)plane(travelCloud,1.04+4.4*h*h,v*(site.id==='australia'?.31:.64),u+(i-1)*.112*h,.46+.08*i)
  }
 }
}
const water=[.275,.46],wood=[.667,.59];
function coastFit(){return Math.min(1,W/H/.964)}
function landscape(z,alpha){
 const k=coastFit();
 if(k<1){
  // Let the view widen in portrait, keeping the water landmark within the frame.
  const fog=1-S(1,1.48,z*k);
  if(fog>0)plane(images.coastBlur,1.15,fog*alpha);
  plane(images.coastPort,k*z,alpha);
 }else plane(images.coast,z,alpha)
}
function landmark(side){
 const [x,y]=side<0?water:wood;
 const k=coastFit()*cover(images.coast);
 return [.5+(x-.5)*images.coast.width*k/W,.5+(y-.5)*images.coast.height*k/H]
}
function ground(p,side,t){
 let d=clamp(p-1),sea=side<0;
 if(p<.718)orbit(p,t);
 if(p>.51&&p<1){
   const zoom=Math.exp((p-.65)*5.40);
   approach('region',zoom,S(.525,.693,p),.50,.50);
 }
 if(p>.48&&p<.799){
   let a=S(.48,.605,p)*(1-S(.605,.75,p));
   plane(travelCloud,1+(p-.48)*4,a*.83,.45+.25*(p-.48),.50);
 }
 if(p<.76)return;
 const [u,v]=sea?water:wood,[sx,sy]=landmark(side);
 // Zoom into a geographic point, retaining its original placement at exactly d=0.
 const glide=S(0,.299,d),cx=mix(sx,.50,glide),cy=mix(sy,.477,glide);
 const full=images.coast.width*cover(images.coast)*coastFit();
 const moment=S(0,.122,d);
 const fx=mix(sx,.50,moment)*W,fy=mix(sy,.46,moment)*H;
 if(d<=0){
  const k=1-.671*(1-S(.76,.966,p));
  const fade=S(.76,.952,p);
  if(p<1)plane(images.coastSoft,k*coastFit(),fade);
  if(p>=.886)landscape(1,S(.886,1,p));
  if(p>.89){const [ax,ay]=landmark(1);out.globalAlpha=S(.89,.992,p);forest(0,ax*W,ay*H,full);out.globalAlpha=1}
  return
 }
 if(sea){
  const z=Math.exp(d*4.35);
  if(d<.48){
   let fit=coastFit();
   if(fit<1)plane(images.coastBlur,1.15+.12*d);
   plane(fit<1?images.coastPort:images.coast,z*fit,1,u,v,cx,cy);
   forest(0,cx*W+(wood[0]-u)*full*z,cy*H+(wood[1]-v)*full*z*.625,full*z);
  }
  const step=Math.exp(3.55*(d-.347)-2.26*Math.max(0,d-.45)**1.15);
  approach('bloom',step,S(.121,.394,d),.488,.477,cx,cy);
 }else{
   const f=fieldAt(d),z=(coastSpan+57)/(f+57),fit=coastFit();
   if(f>1450){
     if(fit<1)plane(images.coastBlur,1.15+.12*d);
     plane(fit<1?images.coastPort:images.coast,z*fit,1,u,v,fx/W,fy/H)
   }
   forest(d,fx,fy,full)
 }
}
function paint(p,side,t){
 out.globalAlpha=1;out.clearRect(0,0,W,H);
 markers.hidden=p>=.207;
 if(target&&!shoreRoute())expedition(p,t,target);
 else ground(p,side,t);
 const a=S(.12,.57,p);
 const g=out.createLinearGradient(0,0,0,H);
 for(let [f,k] of [[0,.62],[.18,.055],[.49,0],[.68,.06],[.87,.50],[1,.87]])g.addColorStop(f,'rgba(0,7,13,'+k*a+')');
 out.fillStyle=g;out.fillRect(0,0,W,H)
}
