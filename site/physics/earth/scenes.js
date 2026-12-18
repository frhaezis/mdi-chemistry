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
 if(key==='needle')return needle.load();
 if(key==='forest'){
  await Promise.all(['crowns','arms','fans','spurs','branch','hills','woods',...inland.map((_,i)=>tileId(i+9))].map(id=>loadImage(id)));
  hillsideAssets();
  forestAssets();
  return
 }
 if(key==='ocean'){
  await loadImage('bloom');
  feather('bloom');
  return
 }
 if(key==='klamath'){
  // Only the chosen route fetches the local photographic pyramid. Request the
  // broadest views first so the globe can start moving on a slow connection.
  await loadImage(tileId(0));
  for(let i=1;i<=8;i+=2){
   await Promise.all([loadImage(tileId(i)),loadImage(tileId(i+1))])
  }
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
 const micro=side===1&&layers.get('forest')==='ready'&&Math.max(goal,p)>2;
 if(micro)requestScene('needle');
 const key=micro?'needle':side===1?'forest':side===-1?'ocean':target?.id;
 const status=layers.get(key);
 const pending=key&&status!=='ready';
 let limit=Infinity;
 if(pending){
  if(key==='needle')limit=2;
  else if(key==='klamath')limit=mapLimit();
  else if(key==='forest')limit=1;
  else limit=side?1.115:.47
 }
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
  if(id.endsWith('View'))b.drawImage(cloudMask,0,0,a.width,a.height);
  else for(let f of [true,false]){
   let grad=b.createLinearGradient(0,0,f?a.width:0,f?0:a.height);
   for(const [x,y] of [[0,0],[.04,.08],[.14,.86],[.21,1],[.79,1],[.86,.86],[.96,.08],[1,0]])grad.addColorStop(x,'rgba(0,0,0,'+y+')');
   b.fillStyle=grad;b.fillRect(0,0,a.width,a.height)
  }
  images[id+'Soft']=b.canvas;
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
 if(cam.zoom>0){
  const view=worldView(cam.zoom,t);
  const approach=S(0,.8,p);
  view.r*=Math.exp(1.45*approach);view.f=view.r*H*2.7/radius();
  view.y=mix(view.y,H*.5,approach);
  globe(out,view);
  if(p<.207)drawMarkers(view);
  return
 }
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
// Klamath is one perspective projection centred on the river mouth. A level
// is a survey footprint in metres, not a keyframe or a separate camera.
// Its outer margin is feathered off-line, with detail from the next survey
// downsampled into its centre. Pixels from overlapping levels move together.
const earthRadius=6378137, focalRatio=2.7/.336;
const coverage=1.18,detailStart=.59,detailEnd=1.10;
const tileId=i=>'klamath-'+i;
const inland=[16000,7600,3550,1660];
const water=[-6500,-950],wood=[6600,5450]; // metres east and south of the mouth
const mapFrame=()=>Math.max(W,H*16/13);
const coastWidth=()=>coverage*mapFrame();
// Approximate the beach for taps away from the two labelled destinations.
function shoreEast(south){
 const beach=[[-14000,-4000],[-10000,-2500],[-6000,-1100],[-3000,-920],[-2000,-100],[0,0],[3000,560],[7000,1550],[14000,1300]];
 for(let i=1;i<beach.length;i++){
  const [a,x]=beach[i-1],[b,y]=beach[i];
  if(south<=b)return mix(x,y,clamp((south-a)/(b-a)))
 }
 return 1300
}
function landmark(dir){
 const [x,y]=dir<0?water:wood, k=coastWidth()/coastSpan;
 return [.5+x*k/W,.5+y*k/H]
}
function magnification(p){
 // For the same camera as globe.js, the local tangent-plane magnification
 // is f / (sqrt(1+(f/r)^2)-1). Use log distance for a uniform optical zoom.
 const D=Math.hypot(1,focalRatio);
 const start=radius()*Math.sqrt((D+1)/(D-1));
 const end=earthRadius*coastWidth()/coastSpan;
 const path=(p-.07*(1-(1-p)**10))/.93;
 return start*(end/start)**path
}
function surveyEntry(){
 if(!cam.zoom)return 0;
 const current=viewScale(worldView(cam.zoom,0));
 let lo=0,hi=1;
 for(let j=0;j<16;j++){
  const t=(lo+hi)*.5;
  if(magnification(t)<current)lo=t;else hi=t
 }
 return lo
}
function mapLimit(){
 // The first missing footprint must not become visible. Keep navigation
 // reversible while a request is pending, including a failed download.
 let i=0;
 while(i<9&&images[tileId(i)])i++;
 if(!i)return cam.zoom?0:.03;
 if(i===9)return 1;
 let lo=0,hi=1;
 for(let j=0;j<12;j++){
  const t=(lo+hi)/2;
  if(magnification(t)/earthRadius*coastSpan*2**(8-i)<mapFrame()*detailStart)lo=t;
  else hi=t
 }
 const entry=surveyEntry();
 return clamp((lo-entry)/(1-entry))
}
function survey(i,width,x,y,alpha){
 if(alpha<=0)return;
 const tile=images[tileId(i)];
 if(!tile)return;
 const height=width*tile.height/tile.width;
 out.globalAlpha=alpha;
 out.drawImage(tile,x-width*.5,y-height*.5,width,height);
 out.globalAlpha=1
}
function descent(p,t){
 // Joining a route while zoomed in starts at that same ground resolution.
 const entry=surveyEntry(),depth=mix(entry,1,p);
 const m=magnification(depth),ratio=m/earthRadius*coastSpan*256/mapFrame();
 const opacity=entry?S(0,.105,p):1;
 const start=worldView(cam.zoom,t);
 const y=mix(start.y,H*.5,S(.005,.15,p));
 if(ratio<coverage*2||opacity<1){
  const q=mix(start.f/start.r,focalRatio,S(0,.1,p));
  const r=m*q/(1+Math.hypot(1,q));
  const view={...start,y,r,f:r*q,L:mix(start.L,1,S(.01,.22,p))};
  globe(out,view);
  if(p<.207)drawMarkers(view)
 }
 for(let i=0;i<=8;i++){
  const z=ratio/2**i;
  if(i&&z<detailStart)break;
  if(z<coverage*2){
   const a=i?S(detailStart,detailEnd,z):S(.03,.22,depth);
   survey(i,z*mapFrame(),W*.5,y,a*opacity)
  }
 }
}
function ground(p,side,t){
 if(p===0)return orbit(0,t);
 if(p<=1)return descent(p,t);
 if(side===1&&p>2)return needle.draw(p);
 const d=clamp(p-1),sea=side<0;
 const [sx,sy]=landmark(side),[east,south]=sea?water:wood;
 const glide=S(0,sea?.299:.122,d);
 const cx=mix(sx,.50,glide),cy=mix(sy,sea?.477:.46,glide);
 const full=coastWidth(),field=fieldAt(d);
 const k=sea?full*Math.exp(d*4.35)/coastSpan:full/field;
 if(sea?d<.48:field>350){
  survey(8,coastSpan*k,cx*W-east*k,cy*H-south*k,1)
 }
 if(sea){
  const step=Math.exp(3.55*(d-.347)-2.26*Math.max(0,d-.45)**1.15);
  approach('bloom',step,S(.121,.394,d),.488,.477,cx,cy);
 }else{
  for(const [j,span] of inland.entries()){
   const z=span*k/mapFrame();
   if(z<detailStart)break;
   // The smaller footprints have a different centre from the coast.
   if(j===inland.length-1 ? field>185 : z<3.6){
    survey(j+9,span*k,cx*W,cy*H,S(detailStart,detailEnd,z))
   }
  }
  if(field<2700){
   out.globalAlpha=S(2700,850,field);
   forest(d,cx*W,cy*H,full);
   out.globalAlpha=1
  }
 }
}
function paint(p,side,t){
 out.globalAlpha=1;out.clearRect(0,0,W,H);
 markers.hidden=p>=.207;
 if(target&&!shoreRoute())expedition(p,t,target);
 else ground(p,side,t);
 const a=Math.max(S(.12,.57,p),S(.1,1.15,cam.zoom)*.77);
 const g=out.createLinearGradient(0,0,0,H);
 for(let [f,k] of [[0,.62],[.18,.055],[.49,0],[.68,.06],[.87,.50],[1,.87]])g.addColorStop(f,'rgba(0,7,13,'+k*a+')');
 out.fillStyle=g;out.fillRect(0,0,W,H)
}
