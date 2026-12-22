// npm install --prefix /tmp/geom --ignore-scripts meshoptimizer@0.25.0
// NODE_PATH=/tmp/geom/node_modules node scripts/build-cell-lod.mjs
// Store selected triangle indices, never a second set of vertex positions.
// Browser assets are read by the very same decoder used to produce them.
import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {gunzipSync,gzipSync} from 'node:zlib';
import {decodeMito} from '../site/shared/cells/mito-studio.js';
import {surfaceSignature} from '../site/shared/cells/cell-detail.js';
import {foldedChannels} from '../site/physics/earth/bilayer.js';
import {Group} from '../site/engine/three.module.min.js';
import {nuclearInterior} from '../site/shared/cells/nuclear.js';
import {centrosome} from '../site/shared/cells/skeleton.js';
import {atelier} from '../site/shared/cells/specimen-art.js';
const {MeshoptSimplifier:simplify}=createRequire(import.meta.url)('meshoptimizer');
await simplify.ready;
const base=new URL('../site/shared/cells/',import.meta.url);
async function read(id){
 const data=gunzipSync(await readFile(new URL(id+'.bin',base)));
 return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)
}
const stream=[76,79,68,49];
const word=x=>stream.push(x&255,(x>>>8)&255,(x>>>16)&255,x>>>24);
function build(name,pos,indices,budgets){
 word(surfaceSignature(pos,indices));word(pos.length/3);
 const span=simplify.getScale(pos,3);
 const scale=name.startsWith('channel')?1:1000;
 const flags=['LockBorder'];
 if(!indices){
  // Three's polyhedra have one vertex per triangle corner for flat
  // shading. Weld for simplification only; the result still references
  // the source positions with the original vertex numbering.
  flags.push('Sparse');
  const first=new Map();
  indices=Uint32Array.from({length:pos.length/3},(_,i)=>{
   const k=Array.from(pos.subarray(i*3,i*3+3),x=>Math.round(x*1e5)).join();
   if(!first.has(k))first.set(k,i);
   return first.get(k)
  })
 }
 console.log(name,indices.length/3,'triangles');
 for(const target of budgets){
  const [faces,error]=simplify.simplify(indices,pos,3,target*3,.04,flags);
  word(Math.ceil(error*span*1e6));word(faces.length);
  console.log('  ',faces.length/3,'triangles, estimated error',(error*span*scale).toFixed(3),'nm');
  let last=0;
  for(const vertex of faces){
   const d=vertex-last;
   let encoded=(d<<1)^(d>>31);
   while(encoded>=128){
    stream.push(128|(encoded&127));encoded>>>=7
   }
   stream.push(encoded);last=vertex
  }
 }
}
for(const [id,header,precision,budgets] of [
 ['er',16,7000,[31500,7600]],['golgi',12,20000,[22000,5300]],
 ['nucleus',16,7000,[21000,5900]],['segmented',16,7000,[24500,7200]]
]){
 const data=await read(id),view=new DataView(data);
 const n=view.getUint32(4,true),triangles=view.getUint32(8,true);
 const positions=Float32Array.from(new Int16Array(data,header,n*3),x=>x/precision);
 build(id,positions,new Uint32Array(data,header+n*8,triangles*3),budgets)
}
const layers=decodeMito(await read('mito-cell'),'mito-cell');
for(const [i,g] of layers.slice(0,2).entries())build(g.name,g.attributes.position.array,g.index.array,i?[5300,1450]:[2200,525]);
// A close-up uses the high-resolution sculpt. Retain the same surface
// and normals during a drag, selecting only the faces needed on screen.
const close=decodeMito(await read('mito-v2'),'mito-v2');
for(const [i,g] of close.slice(0,2).entries())build('studio-'+g.name,g.attributes.position.array,g.index.array,i?[54200,15300]:[8300,2050]);
for(const name of ['nucleus','centrosome']){
 const group=new Group();
 if(name==='nucleus')nuclearInterior(group,{},false);
 else{
  const art=atelier(group,{});
  centrosome(art);art.finish()
 }
 for(const mesh of group.children){
  if(mesh.isInstancedMesh||mesh.userData.chromatin)continue;
  const {index,attributes:{position}}=mesh.geometry;
  const count=(index?.count??position.count)/3;
  if(count<600)continue;
  build(name,position.array,index?.array,[.17,.045].map(x=>Math.max(145,Math.round(count*x))))
 }
}
for(const [i,g] of foldedChannels().entries()){
 build('channel'+i,g.attributes.position.array,g.index.array,[4050,1250])
}
const compressed=gzipSync(Uint8Array.from(stream),{level:9,mtime:0});
console.log(compressed.length,'bytes');
await writeFile(new URL('cell-lod.bin',base),compressed)
