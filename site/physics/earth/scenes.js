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
const decoding=new Map();
function loadImage(id,file=id+'.webp'){
 if(images[id])return Promise.resolve();
 if(decoding.has(id))return decoding.get(id);
 const im=new Image();
 im.src='images/'+file;
 const task=im.decode().then(()=>{images[id]=im}).finally(()=>decoding.delete(id));
 decoding.set(id,task);
 return task
}

async function prepare(){
 await Promise.all(['day','night','terrain'].map(id=>loadImage(id,id+'.jpg')));
 stars=images.skyMap=sky();
 try{globe=createGlobe()}catch(e){console.warn(e);globe=software()}
 travelCloud=haze();
}

const layers=new Map(),journeys=new Map();
// The decoded photographs for the seven walks would retain over a
// gigabyte after a tour. Hold the visible itinerary and any new one
// being prepared in the directory. A free survey has its own small LRU.
const sceneFiles=new Map(),incomingRegions=new Set();
function keepRegion(id){
 const visit={id};
 incomingRegions.add(visit);
 return ()=>{incomingRegions.delete(visit);pruneScenes()}
}
function pruneScenes(){
 const retained=new Set([target?.id,...Array.from(incomingRegions,r=>r.id)]);
 for(const [key,files] of sceneFiles){
  const place=key.replace(/^near-/,'');
  const id=['forest','needle','ocean'].includes(place)?'klamath':place;
  if(retained.has(id)||layers.get(key)==='loading')continue;
  for(const name of files){
   if(patchesOnGlobe.has(name))continue;
   delete images[name]
  }
  if(key==='needle')needle.release();
  if(key==='syria'){wheatXylem.release();wheatLeaf.release()}
  if(key==='forest')for(const name in atlas)delete atlas[name];
  if(key==='forest'||key==='syria')lensBuffers.length=0
  layers.delete(key);journeys.delete(key);sceneFiles.delete(key)
 }
}
async function prepareScene(key,files){
 const load=id=>{files.add(id);return loadImage(id)};
 if(key==='near-syria'){
  await Promise.all(['syria-epidermis','syria-stoma'].map(load));return
 }
 if(key.startsWith('near-')){
  const stack=passages[key.slice(5)].frames,close=stack.slice(1);
  await Promise.all(close.map(([id])=>load(id)));
  prepareLandmarks(close);
  close.forEach(([id],i)=>{
   const previous=stack[i][0];
   if(previous!=='rapa'&&!landmarks[previous])prepareContrast(images[id])
  });
  return
 }
 if(key==='needle')return needle.load(load);
 if(key==='forest'){
  const sheets=['crowns','arms','fans','spurs','hills','woods'];
  await Promise.all([...sheets,'branch',...inland.map((_,i)=>tileId(i+9))].map(load));
  hillsideAssets();
  forestAssets();
  for(const id of sheets)delete images[id];
  return
 }
 if(key==='ocean'){
  await load('bloom');
  files.add('bloomSoft');
  images.bloomSoft=vignette(images.bloom);
  return
 }
 if(key==='klamath'){
  // Only the chosen route fetches the local photographic pyramid. Request the
  // broadest views first so the globe can start moving on a slow connection.
  await load(tileId(0));
  for(let i=1;i<=8;i+=2){
   await Promise.all([load(tileId(i)),load(tileId(i+1))])
  }
  return
 }
 const sizes=footprints(key);
 for(let i=0;i<sizes.length;i+=2){
  await Promise.all(sizes.slice(i,i+2).map((_,j)=>load(surveyImage(i+j,key))));
 }
 if(key==='syria')return wheatTrail.prepare(load,files);
 await Promise.all([
  ...landscapes[key].map(([id])=>load(id)),
  load('relief-'+key).catch(()=>{}) // A missing DEM leaves the optical survey available.
 ]);
 prepareLandmarks(landscapes[key])
}

// Start the selected route as soon as the user picks a point. Loading never
// touches the camera: a late response cannot navigate away from a newer choice.
function requestScene(key){
 if(layers.has(key))return journeys.get(key);
 layers.set(key,'loading');
 const files=sceneFiles.get(key)??new Set();
 sceneFiles.set(key,files);
 const task=prepareScene(key,files).then(()=>layers.set(key,'ready'),async()=>{
  // A sibling may still be decoding after Promise.all rejected. Never
  // let its completion repopulate an itinerary that has been released.
  await Promise.allSettled(Array.from(files,id=>decoding.get(id)));
  layers.set(key,'failed')
 }).finally(pruneScenes);
 journeys.set(key,task);
 return task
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
  else if(!side)limit=mapLimit();
  else if(key==='forest')limit=1;
  else limit=1.115
 }
 const show=pending&&(status==='failed'||goal>limit&&(p>=limit||reduced));
 const notice=$('#waiting');
 if(notice.dataset.state==='failure'&&!show)return limit;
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

function orbit(_,t){
 const view=worldView(cam.zoom,t);
 globe(out,view);
 drawMarkers(view)
}

// Each step is a photographic field, its landmark and the number of binary
// magnifications to the next field. The optical sections have fitted spans.
// A registered landmark is the coordinate of the same subject in the
// incoming photograph. It never contains captions or other display data.
function landmarkIn(plate){
 return typeof plate?.[4]==='number'&&typeof plate[5]==='number'?plate.slice(4,6):null
}
const walkStops=4.35;
const landscapes={
 pamir:[['pamir-view',.511,.583,2.55],['pamir-spur',.515,.489,3.06,.517,.49],
        ['pamir-ridge',.523,.581,3.45,.504,.618],['pamir',.64,.44,0,.677,.27]],
 taiga:[['taiga-view',.493,.501,2.55],['taiga-crown',.492,.504,2.83,.493,.5],
        ['taiga-pines',.51,.478,2.1,.504,.485],
        ['taiga-grove',.518,.547,2.68,.514,.536],['taiga',.513,.47,0,.499,.544]],
 australia:[['australia-view',.485,.522,4.27],['australia-crown',.507,.522,1.28,.507,.522],
            ['australia-canopy',.516,.574,1.59,.505,.57],
            ['australia-grove',.496,.595,4.01,.496,.595],['australia',.475,.462,0,.456,.484]],
 magadi:[['magadi-view',.488,.515,2.02],['magadi-pans',.508,.448,2.92,.493,.472],['magadi',.50,.50,0,.49,.48]],
 rapa:[['rapa-aerial',.498,.505,2.35],['rapa-view',.497,.503,1.25,.497,.5],
       ['rapa-shore',.5,.736,walkStops,.5,.484],['rapa',.5,.54]]
};
const regions=[1920,832,352,144,60,25].map(k=>k*1000);
const surveyWidth=()=>shoreRoute()?coastSpan:12000;
const mapId=(key,i)=>'map-'+key+'-'+i;
const pacificFootprints=[4050000,...regions];
const footprints=(id=target.id)=>id==='klamath'?coastFootprints:id==='rapa'?pacificFootprints:regions;
function surveyImage(i,id=target.id){
 if(id==='klamath')return tileId(i);
 if(id==='rapa')return mapId(id,i===0?'pacific':i-1);
 return mapId(id,i)
}
const landfall={pamir:1.91,taiga:1.96,australia:2.08,rapa:2.85,magadi:1.91};
function sceneStops(stack,i){
 const [id,,,n]=stack[i],next=stack[i+1];
 if(!n||!next)return .17;
 if(preparations[next[0]])return specimenSpacing(stack,i);
 const a=images[id],b=images[next[0]];
 if(id==='rapa'&&b)return n+Math.log2(cover(b)*b.height/H);
 return n+(landmarkIn(next)&&a&&b?Math.log2(cover(b)*b.width/(cover(a)*a.width)):0)
}
const landStops=id=>id==='syria'?wheatTrail.length:landscapes[id].reduce((n,_,i,stack)=>n+sceneStops(stack,i),landfall[id]);

// Keep a small landmark visible even when the surrounding photograph
// would be too narrow to cover the screen. The far texture and the live
// close-up use the same source, and the same two registered coordinates.
const landmarks={
 'pamir-view':[.33,.31],'pamir-spur':[.132,.136],
 'rapa-aerial':[.218,.111],'taiga-view':[.32,.37],'taiga-crown':[.31,.36],
 'australia-view':[.29,.36],'magadi-view':[.395,.315],
 'taiga-tuft':[.214,.29],'magadi-rim':[.32,.32],'magadi-pocket':[.36,.40],
 'ocean-glint':[.33,.37],'ocean-seston':[.46,.44]
};
const insets=new WeakMap();
function prepareLandmarks(stack){
 for(let i=stack.length-2;i>=0;i--){
  const [id,u,v,n]=stack[i],source=images[id];
  if(!landmarks[id]||insets.has(source))continue;
  const next=stack[i+1],im=images[next[0]];
  const [x,y]=landmarkIn(next),[rx,ry]=landmarks[id];
  const inset=surface(im.width,im.height);
  inset.drawImage(im,0,0);
  inset.globalCompositeOperation='destination-in';
  inset.translate(x*im.width,y*im.height);inset.scale(rx*im.width,ry*im.height);
  const shade=inset.createRadialGradient(0,0,.62,0,0,1);
  shade.addColorStop(0,'#000');shade.addColorStop(.52,'#0008');shade.addColorStop(1,'#0000');
  inset.fillStyle=shade;inset.fillRect(-2,-2,4,4);
  const g=surface(source.width,source.height);
  g.imageSmoothingQuality='high';
  g.drawImage(source,0,0);
  const w=source.width*2**-n,h=w*im.height/im.width;
  g.drawImage(inset.canvas,u*source.width-x*w,v*source.height-y*h,w,h);
  images[id]=g.canvas;
  insets.set(g.canvas,{image:inset.canvas,x,y})
 }
}
const crops=new WeakMap();
const contrast=new WeakMap();
// A structure under the surface is not a coloured spot on the skin.
// Bring out only its fine relief while the eye is still above it. The
// colour comes into focus across the whole field at the next section.
function prepareContrast(image){
 if(contrast.has(image))return;
 const w=640,h=Math.round(w*image.height/image.width);
 const plane=surface(w,h,{willReadFrequently:true}),coarse=surface(40,Math.round(h/16));
 plane.drawImage(image,0,0,w,h);
 const detail=plane.getImageData(0,0,w,h);
 coarse.drawImage(plane.canvas,0,0,coarse.canvas.width,coarse.canvas.height);
 plane.drawImage(coarse.canvas,0,0,w,h);
 const lo=plane.getImageData(0,0,w,h).data,hi=detail.data;
 for(let i=0;i<hi.length;i+=4){
  const y=.27*(hi[i]-lo[i])+.56*(hi[i+1]-lo[i+1])+.17*(hi[i+2]-lo[i+2]);
  hi[i]=hi[i+1]=hi[i+2]=128+1.46*y
 }
 plane.putImageData(detail,0,0);
 plane.globalCompositeOperation='destination-in';
 cloudMask??=makeCloudMask();
 plane.drawImage(cloudMask,0,0,w,h);
 contrast.set(image,plane.canvas)
}
function vignette(im){
 // Only the incoming plate needs a soft margin. Let the browser reclaim
 // the cached texture with the source when the route leaves the cache.
 if(!crops.has(im)){
  const g=surface(im.width,im.height);g.drawImage(im,0,0);
  g.globalCompositeOperation='destination-in';
  cloudMask??=makeCloudMask();
  g.drawImage(cloudMask,0,0,im.width,im.height);
  crops.set(im,g.canvas)
 }
 return crops.get(im)
}
function plate(im,z,alpha,u,v,short){
 if(!alpha||!im)return;
 const solid=S(1,short?1.115:1.393,z);
 // Keep the focus fixed after the image has grown enough to cover the
 // viewport. It must not be cropped off on a tall phone.
 const x=.5*W/Math.max(W,im.width*cover(im)*z);
 const y=.5*H/Math.max(H,im.height*cover(im)*z);
 u=clamp(u,x,1-x);v=clamp(v,y,1-y);
 if(solid<1)plane(vignette(im),z,alpha,u,v);
 if(solid>0)plane(im,z,solid*alpha,u,v)
}
// On Rapa Nui the near subject and the stone platform are at different
// distances. The angular size of the traveller doubles every stop. Keep
// the platform behind him by projecting it at a constant extra distance.
function traveller(k,projected=false){
 const person=images.rapa,shore=images['rapa-shore'];
 const [from,to]=passages.rapa.frames;
 const advance=k-walkStops,span=sceneStops(passages.rapa.frames,0);
 const toward=S(.17,span-.79,advance);
 const descent=S(0,walkStops+.17,k),alpha=S(.515,1.046,2**k);
 const z=k<=0?2**k:2.27/(1.27+2**-k)*2**(Math.max(0,advance-.17)*.56);
 if(!projected){
  const u=.5+.045*toward,v=.5+(.105*descent+.071*toward)/z;
  if(k<0||!globe.tongariki)plate(shore,z,alpha,u,v,true);
  else plane(shore,z,1,u,v)
 }
 const h=.595*H*2**(advance-.17),w=h*person.width/person.height;
 const close=images[to[0]],scale=close?cover(close)*2**(advance-span):0;
 // Register the back of the right hand to the same point on the cuff.
 const dx=scale?(to[4]-.5)*close.width*scale:0;
 const dy=scale?(to[5]-.5)*close.height*scale:0;
 const x=W*.5+toward*(dx-(from[1]-.5)*w);
 const y=H*.5+mix(mix(.215,-.016,descent)*H,dy-(from[2]-.5)*h,toward);
 out.save();
 out.translate(x,y);
 out.scale(h,h);
 out.globalAlpha=alpha*S(-.54,.12,k);
 const shade=out.createRadialGradient(-.1,.496,0,-.1,.496,.29);
 shade.addColorStop(0,'rgba(24,18,16,.68)');shade.addColorStop(1,'rgba(34,26,6,0)');
 out.save();out.scale(1,.125);out.translate(0,3.456);
 out.fillStyle=shade;out.fillRect(-.44,0,.7,1);out.restore();
 out.drawImage(person,-w/(2*h),-.5,w/h,1);
 out.restore()
}
function stillFocus(plate){
 const im=images[plate[0]];
 if(!im)return .5;
 // Start recentering before the incoming plate becomes opaque. A hard
 // switch at W=H moved the leopard's head half a screen in portrait.
 return mix(.5,plate[1],S(.05,.46,1-W/(im.width*cover(im))))
}
// A landmark is registered in both photographs. As the new frame
// fills the view, pan the outgoing frame so the two images of that
// landmark stay at the same pixel, even in a tall crop.
function landscape(stack,depth,entry,linked=false,terrain=false){
 let start=entry;
 for(let i=0;i<stack.length;i++){
  const [id,u,v]=stack[i],spacing=sceneStops(stack,i),im=images[id];
  const k=depth-start,z=2**k;
  if(z<.515||!im)break;
  const next=stack[i+1],q=2**(k-spacing);
  if(id==='rapa-shore'){
   traveller(k)
  }else if(id==='rapa'){
   if(linked&&q<=1.394)traveller(walkStops+k)
  }else if(!next||q<=1.394){
   const first=linked&&!i;
   let a=.5,b=.5;
   if(first){
    if(id==='bloom'){
     a=u;b=v+(.5-v)*H/(cover(im)*im.height*z)
    }else a=stillFocus(landscapes[target.id].at(-1))
   }else if(!next){
    if(linked)[a,b]=tissueFocus(stack[i],k);
    else a=stillFocus(stack[i])
   }
   if(next&&k>.08){
    const arrival=images[next[0]];
    const pan=S(first?initialFocus():.08,Math.max(.46,spacing-1),k);
    const width=cover(im)*im.width*z,height=cover(im)*im.height*z;
    const w=arrival?cover(arrival)*arrival.width*q:0;
    const h=arrival?cover(arrival)*arrival.height*q:0;
    const [nx,ny]=landmarkIn(next)??[.5,.5];
    const ax=i===stack.length-2?stillFocus(next):.5;
    a=mix(a,u-(nx-ax)*w/width,pan);
    b=mix(b,v-(ny-.5)*h/height,pan)
   }
   // Follow the vessel through the dermis. A tall field needs a roll
   // in order to keep five red cells, and the same capillary, in view.
   const roll=id==='dermis'?capillaryRoll()*S(.16,.76,k):0;
   if(roll){
    out.save();out.translate(W/2,H/2);out.rotate(-roll);out.translate(-W/2,-H/2)
   }
   if(preparations[id]){
    const frame=specimenZoom(id,z),solid=S(1,1.115,z),opacity=S(.515,1.046,z);
    if(solid<1)projectSpecimen(vignette(im),frame,opacity);
    if(solid>0)projectSpecimen(im,frame,solid*opacity)
   }else if(terrain&&!i){
    // At z=1 both cameras project this frame onto precisely the same
    // pixels. Make the handoff while the two still coincide.
    if(z>=1&&id!=='rapa-aerial')plane(im,z,S(1,1.083,z),a,b)
   }else plate(im,z,S(.515,1.046,z),a,b,!next||linked&&!i||id==='rapa-view');
   const detail=insets.get(im);
   const texture=linked&&next&&!detail&&contrast.get(images[next[0]]);
   if((detail||texture)&&z>1.09&&q<1.09){
    const w=cover(im)*im.width*z,h=w*im.height/im.width;
    const marginX=W/(2*w),marginY=H/(2*h);
    const x=.5+(u-clamp(a,marginX,1-marginX))*w/W;
    const y=.5+(v-clamp(b,marginY,1-marginY))*h/H;
    if(detail)plane(detail.image,q,S(1.09,1.52,z)*(1-S(.92,1.09,q)),detail.x,detail.y,x,y);
    else{
     const [ax,ay]=landmarkIn(next);
     const alpha=S(first?initialFocus():.12,first?initialFocus()+.63:.76,k)*(1-S(.54,.91,q));
     out.globalCompositeOperation='overlay';
     if(preparations[next[0]])projectSpecimen(texture,specimenZoom(next[0],q),alpha,x*W,y*H);
     else plane(texture,q,alpha,ax,ay,x,y);
     out.globalCompositeOperation='source-over'
    }
   }
   if(roll)out.restore()
  }
  start+=spacing
 }
}
// As the observer comes down over Tongariki the beach is seen at a
// shallower angle. Keep the platform on its original bearing. A fixed
// top-down angle would push the surf behind it up into the hills.
function beachOrbit(k){
 const stack=landscapes.rapa,first=stack[0],image=images[first[0]];
 const [,u,v,n]=first,[nx,ny]=landmarkIn(stack[1]);
 const spacing=sceneStops(stack,0);
 const pan=S(.08,Math.max(.46,spacing-1),k);
 const b=approachTrack.rapa[1]*rad;
 // Match the projected height of the coast in the approaching view,
 // independent of the pitch at landfall.
 const angle=mix(b,Math.acos(.4034*Math.cos(b)),S(0,spacing-.15,k));
 const w=cover(image)*image.width*2**k,h=w*image.height/image.width;
 const following=images[stack[1][0]],nextW=w*2**-n,nextH=nextW*following.height/following.width;
 const dx=pan*((.5-u)*w+(nx-.5)*nextW);
 const dy=pan*((.5-v)*h+(ny-.5)*nextH)+(v-.5)*h*(1-Math.cos(angle)/Math.cos(b));
 return {angle,dx,dy}
}
function expedition(p,t,site){
 if(!p)return orbit(p,t);
 if(p<=1)return descent(p,t);
 const depth=(p-1)*landStops(site.id);
 if(site.id==='syria')return wheatTrail.descent(depth);
 const landEntry=landfall[site.id];
 const span=coastWidth()*regions.at(-1)/surveyWidth()*2**depth;
 const k=depth-landEntry;
 const beach=site.id==='rapa'&&k>0;
 const landing=beach?sceneStops(landscapes.rapa,0):0;
 // The viewpoint over the beach completely covers the terrain at
 // .16 stops. The optical fallback has a longer feathered margin.
 const end=landing+(beach&&globe.tongariki?.ready() ? .16 : .49);
 const terrain=k>=end||globe.relief?.(site.id,span,depth,beach&&beachOrbit(k));
 if(terrain&&beach&&globe.tongariki){
  const elapsed=k-landing;
  const duration=sceneStops(landscapes.rapa,1);
  if(elapsed>=-.91&&elapsed<=duration&&globe.tongariki(elapsed,duration)){
   traveller(elapsed-duration,true);return
  }
 }
 if(!terrain&&k<.49){
  const {east,north,a,b}=groundTrack(site.id,depth);
  out.save();
  out.translate(W*.5,H*.5);out.scale(1,Math.cos(b));out.rotate(-a);
  survey(regions.length-1,span,-east*span/25000,north*span/25000,1,mapId(site.id,regions.length-1));
  out.restore()
 }
 landscape(landscapes[site.id],depth,landEntry,false,terrain);
 // A short passage through the lower cloud deck lets the overhead map
 // become an oblique reconstruction without a hard square in the sky.
 const lift=S(landEntry-1.11,landEntry-.22,depth)*(1-S(landEntry-.22,landEntry+.36,depth));
 if(lift>0)plane(travelCloud,1.12*2**(depth-landEntry+1.11),lift*(terrain?.24:.48),.496,.521)
}
// Klamath is one perspective projection centred on the river mouth. A level
// is a survey footprint in metres, not a keyframe or a separate camera.
// Its outer margin is feathered off-line, with detail from the next survey
// downsampled into its centre. Pixels from overlapping levels move together.
const earthRadius=6378137, focalRatio=2.7/.336;
const coastFootprints=Array.from({length:9},(_,i)=>coastSpan*2**(8-i));
const coverage=1.18,detailStart=.59,detailEnd=1.10;
const tileId=i=>'klamath-'+i;
const inland=[16000,7600,3550,1660];
const water=[-6500,-950],wood=[6600,5450]; // metres east and south of the mouth
const oceanStops=4,oceanEntry=1.75;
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
// The free globe and EVERY descent use the same camera. The unit of
// both wheel and pinch input is log2 of the magnification at the centre.
function mapStops(){
 const end=earthRadius*coastWidth()/surveyWidth();
 return Math.log2(end/viewScale(worldView(cam.zoom,0)))
}
function routeView(depth,t){
 return worldView(cam.zoom+depth*mapStops(),t)
}
function magnification(depth){return viewScale(routeView(depth,0))}
function mapLimit(){
 const sizes=footprints();
 const i=sizes.findIndex((_,i)=>!images[surveyImage(i)]);
 if(i===-1)return 1;
 const atZero=magnification(0)*sizes[i]/(mapFrame()*earthRadius);
 return clamp(Math.log2(detailStart/atZero)/mapStops())
}
function survey(i,width,x,y,alpha,key=tileId(i)){
 if(alpha<=0)return;
 const tile=images[key];
 if(!tile)return;
 const height=width*tile.height/tile.width;
 out.globalAlpha=alpha;
 out.drawImage(tile,x-width*.5,y-height*.5,width,height);
 out.globalAlpha=1
}
function descent(depth,t){
 const view=routeView(depth,t);
 const px=viewScale(view)/earthRadius,sizes=footprints();
 const blend=cam.zoom>0?S(0,.50,view.zoom-cam.zoom):1;
 const ratio=sizes[0]*px/mapFrame();
 if(ratio<(shoreRoute()?2.36:1.18)||blend<1){
  globe(out,view);
 }
 drawMarkers(view);
 drawSurveys(view,sizes,px,blend)
}
function drawSurveys(view,sizes,px,blend=1){
 for(let i=0;i<sizes.length;i++){
  const z=sizes[i]*px/mapFrame();
  if(z<detailStart)break;
  if(sizes[i+1]*px/mapFrame()>=coverage)continue;
  const opacity=S(detailStart,detailEnd,z)*blend;
  survey(i,sizes[i]*px,W*.5,view.y,opacity,surveyImage(i))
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
 const k=sea?full*2**(d*oceanStops)/coastSpan:full/field;
 if(sea?d<.69:field>350){
  survey(8,coastSpan*k,cx*W-east*k,cy*H-south*k,1)
 }
 if(sea){
  const step=2**(oceanStops*(d-1)+oceanEntry);
  approach('bloom',step,S(.277,.57,d),.488,.477,cx,cy);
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
 markers.hidden=p>=1;
 if(p>2&&side!==1)passageView();
 else if(target&&!shoreRoute())expedition(p,t,target);
 else ground(p,side,t);
 const a=p<1?S(.1,1.15,target?routeView(p,t).zoom:cam.zoom)*.77:mix(.77,1,S(1,1.26,p));
 const g=out.createLinearGradient(0,0,0,H);
 for(let [f,k] of [[0,.62],[.18,.055],[.49,0],[.68,.06],[.87,.50],[1,.87]])g.addColorStop(f,'rgba(0,7,13,'+k*a+')');
 out.fillStyle=g;out.fillRect(0,0,W,H)
}
