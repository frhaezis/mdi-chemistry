import * as T from '../../engine/three.module.min.js';
import {bufferFor} from './model-data.js';
import {granuleDetail} from './cell-granules.js';

// Only triangle indices differ. Vertices, normals, pore sites, texture and
// motion are shared at every magnification. This optional asset is tagged
// with the source mesh so a stale cache can never scramble a new model.
const shapes=new Map();
let loading;
export function surfaceSignature(positions,indices){
 let signature=2166136261;
 for(const a of indices?[positions,indices]:[positions]){
  signature=Math.imul(signature^a.length,16777619);
  const raw=a instanceof Float32Array?new Uint32Array(a.buffer,a.byteOffset,a.length):a;
  for(let i=0;i<raw.length;i+=Math.max(1,Math.floor(raw.length/2048))){
   signature=Math.imul(signature^raw[i],16777619)
  }
 }
 return signature>>>0
}
export function loadSurfaces(fetchModel=bufferFor){
 return loading??=fetchModel('cell-lod').then(buffer=>{
  const bytes=new Uint8Array(buffer),view=new DataView(buffer);
  if(view.getUint32(0)!==0x4c4f4431)throw Error('Cell LOD version');
  let at=4;
  const word=()=>{at+=4;return view.getUint32(at-4,true)};
  while(at<buffer.byteLength){
   const signature=word(),length=word(),variants=[];
   for(let i=0;i<2;i++){
    const error=word()/1e6,n=word();
    if(n%3||n>bytes.length-at||!n)throw Error('LOD stream size');
    let prev=0;
    const indices=new Uint32Array(n);
    for(let k=0;k<n;k++){
     let shift=0,d=0,b;
     do{
      if(at>=bytes.length||shift>=32)throw Error('LOD index stream');
      b=bytes[at++];d|=(b&127)<<shift;shift+=7
     }while(b&128);
     prev+=(d>>>1)^-(d&1);
     if(prev<0||prev>=length)throw Error('LOD index');
     indices[k]=prev
    }
    variants.push({index:new T.BufferAttribute(indices,1),error})
   }
   shapes.set(signature,variants)
  }
  return shapes.size
 }).catch(()=>{loading=null;return 0})
}
const shared=new WeakMap();
export function levelsFor(full){
 if(shared.has(full))return shared.get(full);
 const choice=shapes.get(surfaceSignature(full.attributes.position.array,full.index?.array));
 if(!choice)return null;
 const variants=choice.map(({index,error})=>{
  const g=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(full.attributes))g.setAttribute(name,attribute);
  g.name=full.name;
  g.setIndex(index);
  g.userData.error=error;
  return g
 });
 shared.set(full,variants);
 return variants
}

// Reuse the studio geometry across all eukaryotes. Small
// projected organelles use a clustered copy, preserving opposite faces of
// each thin cisterna. The original, closed surfaces are used for sections.
const reduced=new WeakMap();
function overview(geometry,spacing){
  if(!reduced.has(geometry))reduced.set(geometry,new Map());
  const levels=reduced.get(geometry);
  if(levels.has(spacing))return levels.get(spacing);
  const {position,normal}=geometry.attributes;
  const cells=new Map(),vertex=new Uint32Array(position.count),counts=[];
  for(let i=0;i<position.count;i++){
    const x=normal.getX(i),y=normal.getY(i),z=normal.getZ(i);
    const d=Math.max(Math.abs(x),Math.abs(y),Math.abs(z));
    const side=Math.abs(x)===d?(x>0?0:1):Math.abs(y)===d?(y>0?2:3):(z>0?4:5);
    const key=Math.round(position.getX(i)/spacing)+256*(Math.round(position.getY(i)/spacing)+
      256*(Math.round(position.getZ(i)/spacing)+256*side));
    if(!cells.has(key)){cells.set(key,cells.size);counts.push(0)}
    vertex[i]=cells.get(key);
    counts[vertex[i]]++;
  }
  const proxy=new T.BufferGeometry();
  for(const [name,attribute] of Object.entries(geometry.attributes)){
    const size=attribute.itemSize,values=new Float32Array(size*cells.size);
    for(let i=0;i<vertex.length;i++){
      const target=vertex[i];
      for(let k=0;k<size;k++)values[size*target+k]+=attribute.getComponent(i,k)/counts[target];
    }
    proxy.setAttribute(name,new T.BufferAttribute(values,size));
  }
  const triangles=geometry.index.array,indices=[];
  for(let i=0;i<triangles.length;i+=3){
    const a=vertex[triangles[i]],b=vertex[triangles[i+1]],c=vertex[triangles[i+2]];
    if(a!==b&&a!==c&&b!==c)indices.push(a,b,c);
  }
  proxy.setIndex(indices);
  levels.set(spacing,proxy);
  return proxy;
}

// At cell scale each individual pore subunit is under a pixel.
function beadGeometry(radius,name,n){
  const g=new T.IcosahedronGeometry(radius,0);
  g.setAttribute(name,new T.BufferAttribute(new Float32Array(g.attributes.position.count*n),n));
  return g;
}
const pore=beadGeometry(.021,'occlusion',1),bud=beadGeometry(1,'detail',2);

// Only the vertex representation changes. Motion uniforms, instance lists,
// material, visibility and selection belong to the same parent at both LODs.
const smallBall=new T.IcosahedronGeometry(1,0);
const lodMeshes=new WeakMap();
// The scene can open straight into a field or zoom out from any
// magnification. Always select the lowest geometry, even in the latter case.
export function fieldGeometry(obj){
 const low=lodMeshes.get(obj)?.[2];
 return low?.isBufferGeometry?low:obj.geometry
}

// The studio uses its own high-resolution sculpt. During a gesture, match
// the simplifier's world-space error to a fraction of a displayed pixel.
// Share the full vertex attributes and switch only the triangle stream.
// Restore the original meshes before any inspection or disposal.
export function studioDetail(body){
 const choices=[],resources=new Set();
 for(const obj of body.children){
  if(!obj.isMesh)continue;
  const full=obj.geometry;
  if(obj.isInstancedMesh){
   if(full.type!=='IcosahedronGeometry'||obj.count<160)continue;
   const dots=granuleDetail(obj);
   if(!dots)continue;
   choices.push(dots);
   resources.add(dots.small);resources.add(dots.proxy)
  }else if(full.attributes.position.count>=480){
   const levels=levelsFor(full);
   if(!levels)continue;
   const [medium,small]=levels;
   choices.push({obj,full,medium,small});
   resources.add(small);resources.add(medium)
  }
 }
 function select(pixels,pressure=0){
  const tolerance=[0,.58,.87,1.42][pressure];
  for(const {obj,full,medium,small,proxy,material,threshold} of choices){
   if(proxy){
    const far=tolerance&&pixels<tolerance*threshold*.6;
    obj.geometry=far?small:full;
    obj.material=far?proxy:material
   }else{
    const fits=g=>tolerance&&pixels*g.userData.error<tolerance*(obj.geometry===g?1.12:1);
    obj.geometry=fits(small)?small:fits(medium)?medium:full
   }
  }
 }
 return {select,dispose(){select(0);for(const resource of resources)resource.dispose()}}
}
export function disposeLevels(obj,done){
 const choices=lodMeshes.get(obj)??[obj.geometry];
 for(const g of choices)if(g&&!done.has(g)){g.dispose();done.add(g)}
}
export function detailsFor(body,spacing){
  const detail=[];
  for(const obj of body.children){
    if(!obj.isMesh)continue;
    const full=obj.geometry,defines=obj.material.defines;
    if(obj.isInstancedMesh&&obj.count>160&&full.type==='IcosahedronGeometry'&&!obj.userData.chromatin){
      const dots=granuleDetail(obj);
      if(dots){
        detail.push(dots);
        lodMeshes.set(obj,[full,dots.small,dots.proxy,dots.material]);
        continue
      }
    }
    let small,medium,threshold=92;
    if(defines?.PORE){small=pore;threshold=192}
    else if(defines?.BUBBLE){small=bud;threshold=103}
    else if(obj.isInstancedMesh&&full.type==='IcosahedronGeometry'&&full.parameters.radius===1&&full.parameters.detail>0){
      small=smallBall;threshold=68
    }else if(!obj.isInstancedMesh&&!obj.userData.chromatin&&(full.name||full.attributes.position.count>=480)){
      const levels=levelsFor(full);
      if(levels)[medium,small]=levels;
      else if(full.name&&full.index?.count>200000)small=overview(full,spacing);
      threshold=defines?.INSIDE?92:defines?.CELL?129:115
    }
    if(small){
      detail.push({obj,full,medium,small,threshold});
      lodMeshes.set(obj,[full,medium,small])
    }
  }
  return detail
}
export function setDetail(list,pixels,opened,pressure=0){
  // During movement ease the tolerance in projected pixels. Keep exact
  // cross-sections and the same vertex coordinates within every level.
  pixels/=[1,1.55,2.4,4][pressure];
  for(const level of list){
    // Leave a small interval between the two transitions so a tiny
    // movement of the camera cannot make a surface flicker each frame.
    const {full,obj,small,medium,threshold}=level;
    const wasClose=level.active===true;
    if(medium){
      const close=opened||pixels*medium.userData.error>(wasClose?.81:.99);
      const distant=pixels*small.userData.error<(obj.geometry===small?1.18:.97);
      obj.geometry=close?full:distant?small:medium;
      level.active=close;
      continue
    }
    level.active=opened||pixels>threshold*(wasClose?.88:1);
    obj.geometry=level.active?full:small;
    if(level.proxy)obj.material=level.active?level.material:level.proxy
  }
}
