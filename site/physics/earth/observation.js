import {lensRect} from './scope-window.js';
import * as T from '../../engine/three.module.min.js';
import {structureProbe} from './scope-pick.js';
import {cellField} from './cell-field.js';
import {clock,immersion,lens} from '../../shared/cells/optics.js';
import {fitDistance,indexStructures,structurePoints,setDilution} from '../../shared/cells/cell-frame.js';
import {cells,parts,wallOf} from '../../shared/cells/models.js';
import {entry,gate,surfaceFlight,warmSurface} from './surface-flight.js';

const {smoothstep:smooth}=T.MathUtils;
// Keep physical units in the renderer. A distance in cell space is in µm,
// membrane and molecule space have their own conversion to nanometres.
export function scaleBar(node,height=lensRect.height,width=lensRect.width){
 return (distance,nmPerUnit,projection)=>{
  const pixels=height*projection/(2*distance*nmPerUnit);
  if(!Number.isFinite(pixels)||pixels<=0)return;
  // Store the exact vertical field. Rounded 1–2–5 ticks are for display
  // only and must never be used to frame a more detailed model.
  node.dataset.nm=String(height/pixels);
  const limit=Math.min(width*.23,142)/pixels;
  const power=10**Math.floor(Math.log10(limit));
  const nm=power*(limit>=5*power?5:limit>=2*power?2:1);
  const pretty=x=>Number(x.toPrecision(3)).toString().replace('.',',');
  const label=nm>=1000?pretty(nm/1000)+' мкм':nm<.1?pretty(nm*1000)+' пм':pretty(nm)+' нм';
  if(node.textContent!==label)node.textContent=label;
  node.style.width=(nm*pixels)+'px';
 }
}

// Account for the dimensions of the *whole group*. At maximum field the
// selected cell still occupies the same place in the preceding tissue.
function lerpField(distance,cell,aspect,depth,count){
 if(depth>=0)return distance;
 const [x,y,z]=cell.field.bounds(aspect,count);
 const factor=Math.exp(-1.85*.77)/Math.tan(Math.PI/18);
 const fit=Math.max(y/.69,x/(aspect*.85))*factor+z*.87;
 const ratio=T.MathUtils.clamp(fit/distance,.44,2.12);
 return distance*Math.pow(ratio,smooth(-depth,0,1.85))
}

export function fieldDistance(cell,aspect,depth,count){
 return lerpField(fitDistance(cell,cell.host,aspect),cell,aspect,depth,count)
}

// Vertical aperture in micrometres at the instant the field takes over.
// The travel camera and this renderer use the same fit, including the
// alternate layout on tall screens and the chosen number of neighbours.
const FOV=20;
export function openingHeight(cell,aspect,count){
 const distance=fieldDistance(cell,aspect,-1.85,count);
 return 2*distance*Math.tan(FOV*Math.PI/360)/Math.exp(-1.85*.77)
}

function markers(container,visit){
 const projection=new T.Vector3(),v=new T.Vector3(),labelCache=new Map();
 let present=[],sites=[],suppressed=false;
 const surface=structureProbe();
 const names={golgi:'Гольджи',er:'ЭПС',multivesicular:'Эндосома',membrane:'Мембрана',cytosol:'Цитозоль',
  glycanwall:'Стенка',plantwall:'Стенка',fungalwall:'Стенка',proteinwall:'S-слой',flagellum:'Жгутик'};
 function pick(x,y,margin=0){
  let min=Infinity,closest;
  for(const p of present){
   const d=Math.hypot(p.x-x,p.y-y);
   const ratio=d/Math.max(14,p.radius);
   if(d<margin+p.radius&&ratio<min){min=ratio;closest=p}
  }
  return closest
 }
 function clear(){surface.clear();present=[];sites=[];suppressed=false;container.hidden=true}
 function update(world,camera,tagged,mode,cut,depth,highlight){
  const host=world.host;
  indexStructures(world);
  surface.use(world,camera,cut);
  present=[];sites=[];
  suppressed=!!highlight&&!['membrane','cytosol'].includes(highlight);
  const add=(part,radius,point,list=present)=>{
   if(part===highlight)suppressed=false;
   const distance=-v.copy(point).applyMatrix4(camera.matrixWorldInverse).z;
   if(distance<=0||cut&&distance+radius<cut)return;
   point.project(camera);
   if(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))>1)return;
   const x=(1+point.x)*lensRect.width/2,y=(1-point.y)*lensRect.height/2;
   const scale=lensRect.height*camera.projectionMatrix.elements[5]/(2*distance);
   list.push({part,x,y,radius:Math.min(radius*scale,lensRect.height*.38),distance})
  };
  structurePoints(world,add,highlight);
  // Lipases act on the surface monolayer and water goes through the
  // tonoplast. Place these signals on the projected rim of each actual
  // vacuole or droplet, even when the organelle is not spherical.
  if(highlight==='vacuole'||highlight==='lipid'){
   const normalMatrix=new T.Matrix3(),n=new T.Vector3(),eye=new T.Vector3();
   for(const o of world.tagged){
    if(o.userData.part!==highlight||o.isInstancedMesh)continue;
    const mesh=o.isMesh?o:o.children.find(c=>c.isMesh&&!c.isInstancedMesh);
    if(!mesh)continue;
    let visible=true;
    for(let parent=mesh;parent;parent=parent.parent)if(!parent.visible){visible=false;break}
    if(!visible)continue;
    const {position,normal}=mesh.geometry.attributes;
    if(!normal)continue;
    normalMatrix.getNormalMatrix(mesh.matrixWorld);
    for(let i=0;i<position.count;i+=Math.max(1,Math.floor(position.count/480))){
     projection.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
     eye.subVectors(camera.position,projection).normalize();
     n.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
     if(Math.abs(n.dot(eye))<.15)add(highlight,.035,projection,sites)
    }
   }
  }
  if((mode===0||highlight==='membrane')&&depth<=gate){
   const a=world.skin.geometry.attributes.position;
   const normal=world.skin.geometry.attributes.normal;
   const forward=highlight==='membrane'&&camera.getWorldDirection(new T.Vector3());
   let high=-Infinity,u=0,low=Infinity,w=0;
   for(let i=0;i<a.count;i+=Math.max(1,Math.floor(a.count/420))){
    projection.fromBufferAttribute(a,i).applyMatrix4(world.skin.matrixWorld);
    if(highlight==='membrane'&&(!normal||Math.abs(v.fromBufferAttribute(normal,i).transformDirection(world.skin.matrixWorld).dot(forward))<.13)){
     add('membrane',.025,projection.clone(),sites)
    }
    projection.project(camera);
    if(projection.y>high&&projection.y<.66&&Math.abs(projection.x)<.72){u=i;high=projection.y}
    if(projection.y<low&&projection.y>-.66&&Math.abs(projection.x)<.72){w=i;low=projection.y}
   }
   if(high>0)add('membrane',.1,projection.fromBufferAttribute(a,u).applyMatrix4(world.skin.matrixWorld))
   if(low<0&&wallOf[host.id])add(wallOf[host.id],.04,projection.fromBufferAttribute(a,w).applyMatrix4(world.skin.matrixWorld))
  }
  // Anchor the two pins to actual points on the exposed ring. An offset
  // cut can miss the cell or reveal only the outer part of its wall.
  if(mode<0&&world.section?.visible&&tagged){
   const {geometry,matrixWorld}=world.section;
   const {position,across}=geometry.attributes;
   const n=geometry.drawRange.count;
   for(const [part,side] of [['membrane',1],[wallOf[host.id],-1]]){
    let best=-1,score=Infinity;
    for(let i=0;i<n;i+=Math.max(1,Math.floor(n/600))){
     const f=across.getX(i);
     if(side>0?f>.05:f<.5)continue;
     projection.fromBufferAttribute(position,i).applyMatrix4(matrixWorld).project(camera);
     if(Math.abs(projection.x)>.92||Math.abs(projection.y)>.73)continue;
     const dist=Math.hypot(projection.x-side*.48,projection.y+side*.16);
     if(dist<score){score=dist;best=i}
    }
    if(best>=0)add(part,.012,projection.fromBufferAttribute(position,best).applyMatrix4(matrixWorld))
   }
  }
  container.hidden=!tagged&&!highlight;
  if(container.hidden)return;
  if(highlight==='cytosol'){
   for(const [object,p] of world.solvent)add(highlight,.01,projection.copy(p).applyMatrix4(object.matrixWorld),sites);
   // Keep the teaching overlay out of the projected nucleus even if a
   // legitimate cytosol sample is located on its far side.
   const major=present.filter(p=>['nucleus','chloroplast','lipid','carboxysome','mito'].includes(p.part));
   const unobscured=sites.filter(p=>!major.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<q.radius*.82));
   if(unobscured.length)sites=unobscured
  }else if(!sites.length)sites=present.filter(p=>p.part===highlight);
  const used=new Set(),boxes=[];
  const rank=host.pro?['nucleoid','flagellum','archaellum','plasmid','thylakoid','carboxysome','membrane',wallOf[host.id]]:
   ['nucleus','chloroplast','mito','golgi','cilium','lipid','membrane',wallOf[host.id],'actin','centrosome','lysosome','peroxisome'];
  if(mode<0&&world.section?.visible)rank.unshift(wallOf[host.id],'membrane');
  const score=p=>p.part===highlight?-1:rank.includes(p.part)?rank.indexOf(p.part):20;
  const width=lensRect.width<600?108:138,margin=lensRect.width<600?11:35;
  const top=lensRect.y?8:lensRect.height<540?59:lensRect.width<640?125:94;
  const bottom=lensRect.y?lensRect.height-12:lensRect.height-(lensRect.height<540?69:122)-(highlight?(lensRect.width<630?96:43):0);
  const outlined=['cytosol','membrane','vacuole','lipid'].includes(highlight);
  const available=(outlined?sites.concat(present.filter(p=>p.part!==highlight)):present.slice())
   .sort((a,b)=>score(a)-score(b)||a.distance-b.distance);
  for(const p of available){
   const {part,x,y}=p;
   if(used.has(part)||(!tagged&&part!==highlight))continue;
   let label=labelCache.get(part);
   if(!label){
    label=document.createElement('button');label.className='pin';label.dataset.part=part;
    label.textContent=names[part]??parts[part][0];
    label.onclick=()=>visit(part,label.anchor);
    labelCache.set(part,label);container.append(label)
   }
   let placed;
   for(let row=0;row<5&&!placed;row++){
    const dy=[0,-37,37,-74,74][row];
    for(const dir of (x<lensRect.width*.5?[-1,1]:[1,-1])){
     const px=x+(dir<0?-width-20:20),py=y-14+dy;
     if(px<margin||px+width>lensRect.width-46||py<top||py+30>bottom)continue;
     if(py<top+128&&px<164&&lensRect.width>700)continue;
     if(boxes.some(b=>Math.abs(b.x-px)<width+6&&Math.abs(b.y-py)<33))continue;
     placed={x:px,y:py,dir};break
    }
   }
   if(!placed)continue;
   boxes.push(placed);used.add(part);label.anchor=p;
   if(part==='vacuole')label.textContent=highlight===part?'Тонопласт':parts.vacuole[0];
   label.hidden=false;
   label.classList.toggle('highlight',part===highlight);
   label.classList.toggle('left',placed.dir<0);
   const deltaX=placed.x+(placed.dir<0?width:0)-x,deltaY=placed.y+14-y;
   label.style.cssText='width:'+width+'px;transform:translate('+Math.round(placed.x)+'px,'+Math.round(placed.y)+'px);--run:'+Math.hypot(deltaX,deltaY)+'px;--turn:'+Math.atan2(-deltaY,-deltaX)+'rad';
   if(used.size>=(lensRect.width<600?4:7))break
  }
  for(const [id,b] of labelCache)if(!used.has(id))b.hidden=true
 }
 return {update,pick,trace:surface.pick,clear,get list(){return present},get sites(){return sites},get suppressed(){return suppressed}}
}

export function observation(root,renderer,openPart){
 const $=s=>root.querySelector(s),canvas=renderer.domElement;
 const optics=lens(renderer),camera=new T.PerspectiveCamera(FOV,1,.04,110);
 const labels=markers($('#pins'),openPart);
 const farScale=$('#scale'),filmScale=$('#film-scale');
 function ruler(distance,unit,projection,overlap=0){
  if(overlap){
   filmScale.hidden=false;
   filmScale.style.opacity=1-smooth(overlap,.42,.76);
   filmScale.style.setProperty('--shift',smooth(overlap,0,.69));
   farScale.style.setProperty('--deep',smooth(overlap,.14,.53));
   farScale.style.setProperty('--behind',1-smooth(overlap,.46,.78));
  }else if(!filmScale.hidden)filmScale.hidden=true;
  scaleBar(overlap?filmScale:farScale)(distance,unit,projection)
 }
 const jobs=new Map(),saved=new Map(),worlds=new Map();
 const counter=$('#count');
 let selected=null,right=null,arrival=null;
 function evict(){
  while(worlds.size>3){
   const spare=[...worlds.values()].find(m=>m!==selected&&m!==right);
   if(!spare)break;
   worlds.delete(spare.host.id);jobs.delete(spare.host.id);
   spare.flight.release();spare.dispose()
  }
 }
 async function load(id){
  if(!jobs.has(id)){
   warmSurface(id);
   const work=import('../../shared/cells/cell-world.js').then(async m=>{
    const w=await m.blenderWorld(id==='animal'?null:id);
    w.host=cells.get(id);
    w.field=cellField(w,w.host);
    w.flight=surfaceFlight(renderer,w,optics,ruler,id);
    worlds.set(id,w);
    // When comparing, apply the same initial dilution as when opened.
    setDilution(w);
    return w
   });
   jobs.set(id,work);work.catch(()=>jobs.delete(id))
  }
  const w=await jobs.get(id);
  worlds.delete(id);worlds.set(id,w);
  return w
 }
 function mount(model,dirty){
  if(model===selected)return;
  const list=$('#parts'),density=$('#density'),value=()=>[...list.querySelectorAll('input')];
  if(selected){
   saved.set(selected.host.id,[density.value,value().map(i=>i.value)]);
   selected.suspend();selected.flight.release()
  }
  selected=model;
  list.replaceChildren();labels.clear();
  const settings=saved.get(model.host.id);
  density.value=settings?.[0]??12;
  model.controls(list,density,dirty,id=>openPart(id==='mito-v2'?'mito':id));
  if(settings){
   density.value=settings[0];
   density.oninput();
   value().forEach((input,i)=>{if(settings[1][i]!=null){input.value=settings[1][i];input.oninput()}})
  }
  evict()
 }
 function pair(w){
  if(right&&right!==selected)right.suspend();
  right=w;evict();
  $('#scale-two').hidden=!right;
  $('#compare-bar').hidden=!right;
  labels.clear()
 }
 function resetViewport(){
  const {width:w,height:h}=canvas;
  renderer.setRenderTarget(null);renderer.setScissorTest(false);
  renderer.setViewport(0,0,w,h);renderer.setScissor(0,0,w,h)
 }
 let detail=0;
 function draw({a,b,depth,view,center,tags,highlight}){
  if(!selected)return;
  const portrait=innerWidth<innerHeight*.98;
  const w=right&&!portrait?Math.floor(canvas.width/2):canvas.width;
  const h=right&&portrait?Math.floor(canvas.height/2):canvas.height;
  const dual=!!right;
  const t=clock.value;
  const focus=view<0?1:0;
  immersion.value=0;
  optics.size(w,h);
  const frameDistance=cell=>fieldDistance(cell,w/h,depth,counter.valueAsNumber);
  const primary=frameDistance(selected),secondary=dual?frameDistance(right):0;
  const equal=dual&&$('#true-scale').getAttribute('aria-pressed')==='true';
  function paint(cell,second){
   const host=cell.host;
   cell.inside.userData.detail=detail;
   const rock=1-smooth(depth,.3,1.8);
   const roll=host.human&&host.axes[1]>host.axes[0]*2?.106:.193;
   cell.cell.rotation.set(b+rock*.047*Math.sin(t*.3),a+rock*.034*Math.sin(t*.4),roll,'YXZ');
   cell.cell.updateMatrixWorld();
   const distance=equal?Math.max(primary,secondary):second?secondary:primary;
   // Keep the 3D perspective of the registered specimen independent of
   // the crop. Only change the optical field when framing 2–5 cells.
   const fixed=cell.field.fixed&&depth<-.3;
   const fit=fixed?T.MathUtils.lerp(distance,fieldDistance(cell,1.6,-1.85,4),smooth(-depth,.3,1.85)):distance;
   optics.background(dual?null:cell.backdrop,depth);
   camera.far=Math.max(110,fit*2);camera.near=.04;
   camera.zoom=Math.exp(depth*.77)*(arrival?.magnification??1)*fit/distance;
   camera.position.set(0,0,fit);
   camera.setViewOffset(w,h,center.x*w,center.y*h,w,h);
   camera.updateMatrixWorld();
   cell.field.update(depth,counter.valueAsNumber,w/h,t);
   if(!focus&&!dual&&depth>gate){
    cell.flight.draw(depth,center,fit);
    if(depth>=entry)labels.update(cell,cell.flight.diveCamera,tags,view,0,depth,highlight);
    else labels.clear();
    return
   }
   filmScale.hidden=true;
   if(dual){
    const x=second&&!portrait?w:0,y=!second&&portrait?h:0;
    renderer.setScissorTest(true);renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h)
   }
   const cut=focus?fit+$('#cell-plane').valueAsNumber/350*cell.width:0;
   const size=scaleBar($(second?'#scale-two':'#scale'),lensRect.height*h/canvas.height,lensRect.width*w/canvas.width);
   size(fit,1000,camera.projectionMatrix.elements[5]);
   cell.prepare(renderer,camera,focus,cut,w,h);
   optics.draw(0,cell.scene,camera,fit-cell.width+.27,focus?0:3.1);
   optics.finish(0);
   if(!dual)labels.update(cell,camera,tags,view,cut,depth,highlight)
  }
  paint(selected,false);
  if(right){paint(right,true);resetViewport()}
 }
 return {load,mount,pair,draw,labels,resetViewport,
  set detail(level){detail=level},
  set arrival(plate){arrival=plate},
  chooseNeighbor:(x,y,d)=>!right&&selected?.field.pick(camera,x,y,d),
  get model(){return selected},get partner(){return right},
  suspend(){selected?.suspend();right?.suspend();optics.size(1,1)}
 }
}
