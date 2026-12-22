import * as T from '../../engine/three.module.min.js';
import {parts,hasPart} from './models.js';

// Both the guided lesson and the free microscope use micrometres, the
// same initial population and anatomical points on the rendered meshes.
export function fitDistance(cell,host,aspect){
 const {width,radius}=cell;
 if(host.id==='animal')return Math.max(28.5,39/aspect);
 if(!host.human)return Math.max(width*9,radius*4.8,radius*(host.pro?8.7:7.45)/aspect);
 // Height and width matter independently for rods, long dendrites and
 // columnar epithelia. Include external cilia/projections in the frame.
 const [x,y,z]=host.axes;
 const coat=({enterocyte:1.35,ciliated:5.7,lymphocyte:.42,rod:1})[host.id]??0;
 // A curved terminal branch can reach beyond the nominal field radius.
 // The two long arms of the spindle run almost parallel to the x axis.
 const tips=!coat&&radius>Math.max(x,y,z)*1.25;
 const vertical=tips?radius*(host.id==='fibroblast'?.49:1.15):y+coat;
 const horizontal=tips?radius*1.26:x;
 return Math.max(z*8.6,vertical*(tips||coat?9.85:8.75),(horizontal+.145*vertical)*7.15/aspect)
}

export function setDilution(w){
    const temp=document.createElement('div'),density=document.createElement('input');
    const shadow=temp.attachShadow({mode:'open'});
    shadow.innerHTML='<div></div><button id="dilute"></button>';
    density.type='range';density.value=12;
    w.controls(shadow.firstChild,density,()=>{},()=>{});
}

export function indexStructures(world){
 const host=world.host,m=new T.Matrix4();
  if(!world.tagged){
   const list=world.tagged=[],samples=world.solvent=[];
   for(const root of [world.inside,world.cell])root.traverse(o=>{
    const key=o.userData.part;
    // Sample the free volume already calculated by each cell's packing
    // algorithm. This remains valid even when particles are hidden.
    if(o.userData.solventPoints)for(const p of o.userData.solventPoints)samples.push([o,p]);
    if(o.isInstancedMesh&&(key==='ribosome'&&!o.userData.bound||o.userData.solvent)){
     const n=o.instanceMatrix.count;
     for(let i=0;i<n;i+=Math.max(1,Math.floor(n/112))){
      o.getMatrixAt(i,m);
      samples.push([o,new T.Vector3().setFromMatrixPosition(m)])
     }
    }
    if(key&&Object.hasOwn(parts,key)&&hasPart(host,key))list.push(o)
   })
  }
}

 const size={carboxysome:1,mito:1.04,chloroplast:1.84,nucleus:1.1,centrosome:.52,golgi:1,lipid:.39};
// The vector is reused between calls. Copy it to hold on to a landmark.
export function structurePoints(world,add,highlight){
 const host=world.host,projection=new T.Vector3(),m=new T.Matrix4();
  for(const o of world.tagged){
   let visible=true;
   for(let p=o;p;p=p.parent)if(!p.visible){visible=false;break}
   if(!visible)continue;
   const part=o.userData.part;
   if(o.userData.anchors){
    for(const p of o.userData.anchors){
     add(part,.04,projection.copy(p).applyMatrix4(o.matrixWorld));
     // Only the membrane anchor carries the motor; the rest of the
     // filament is a valid target for ordinary labels and picking.
     if(part==='flagellum'&&part===highlight)break
    }
   }else if(o.userData.reticulum||part==='thylakoid'){
    const a=o.geometry.attributes.position;
    if(o.userData.reticulum&&o.material.uniforms.shell.value<.05)continue;
    for(let k=0;k<a.count;k+=Math.max(1,Math.floor(a.count/60))){
     projection.fromBufferAttribute(a,k);
     if(part==='er'&&projection.lengthSq()<5)continue;
     add(part,part==='er'?.146:.035,projection.applyMatrix4(o.matrixWorld))
    }
   }else if(o.isInstancedMesh){
    if(!o.count)continue;
    const stride=Math.max(1,Math.floor(o.count/80));
    for(let i=0;i<o.count;i+=stride){
     o.getMatrixAt(i,m);
     projection.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld);
     add(part,part==='ribosome'?.0156:(size[part]??.11)*m.getMaxScaleOnAxis(),projection)
    }
   }else{
    projection.setFromMatrixPosition(o.matrixWorld);
    const scale=o.matrixWorld.getMaxScaleOnAxis();
    let r=(o.userData.reach??size[part]??.28)*scale;
    if(!host.human&&part==='nucleus')r=2;
    if(part==='lipid'&&host.id==='adipocyte')r=19;
    if(part==='actin')r=.45;
    add(part,r,projection)
   }
  }
}
