import {Box3,Vector3,BufferAttribute,BufferGeometry,DynamicDrawUsage,Frustum,Matrix4,Plane} from '../../engine/three.module.min.js';

// At the last optical stops a single fold may fill the window. Partition
// triangles by centroid once per shared surface, but bound their *entire*
// footprint. This avoids both cutting long faces at tile boundaries and
// holes in the ridges of the moving inner mitochondrial membrane.
const blocks=new WeakMap();
function partition(g){
 if(blocks.has(g))return blocks.get(g);
 if(!g.boundingBox)g.computeBoundingBox();
 const {min,max}=g.boundingBox,p=g.attributes.position.array,indices=g.index.array;
 const side=indices.length>300000?18:10;
 const dx=side/(max.x-min.x),dy=side/(max.y-min.y),dz=side/(max.z-min.z);
 const bins=new Uint16Array(indices.length/3);
 const numbers=new Uint16Array(side**3);
 const bounds=[];
 for(let i=0,t=0;i<indices.length;i+=3,t++){
  const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
  const x=p[a],u=p[b],l=p[c],y=p[a+1],v=p[b+1],m=p[c+1],z=p[a+2],w=p[b+2],n=p[c+2];
  const bx=Math.min(side-1,((x+u+l)/3-min.x)*dx|0);
  const by=Math.min(side-1,((y+v+m)/3-min.y)*dy|0);
  const bz=Math.min(side-1,((z+w+n)/3-min.z)*dz|0);
  const code=bx+side*(by+side*bz);
  if(!numbers[code])numbers[code]=bounds.push([Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]);
  const j=bins[t]=numbers[code]-1,box=bounds[j];
  box[0]=Math.min(box[0],x,u,l);box[1]=Math.min(box[1],y,v,m);box[2]=Math.min(box[2],z,w,n);
  box[3]=Math.max(box[3],x,u,l);box[4]=Math.max(box[4],y,v,m);box[5]=Math.max(box[5],z,w,n)
 }
 // Maximum excursion of the vertex shaders (bendPoint and ER drift),
 // including the flexion of the organelle while the clock runs.
 const margin=g.name.startsWith('mito')?[.029,.22,.102]:
  g.name==='reticulum'?[.012,.012,.012]:[.0001,.0001,.0001];
 for(const box of bounds)for(let k=0;k<3;k++){
  box[k]-=margin[k];box[k+3]+=margin[k]
 }
 const data={bins,bounds,keep:new Uint8Array(bounds.length)};
 blocks.set(g,data);return data
}

// Exact picking shares the same spatial partition. Only a visible
// structure under the cursor needs the reverse lookup of its triangles.
export function surfaceBlocks(g){
 const data=partition(g);
 if(!data.parts){
  const {bins,bounds}=data,counts=new Uint32Array(bounds.length);
  for(const id of bins)counts[id]++;
  const parts=bounds.map(([x,y,z,u,v,w],i)=>({
   bounds:new Box3(new Vector3(x,y,z),new Vector3(u,v,w)),
   faces:new Uint32Array(counts[i])
  }));
  counts.fill(0);
  for(let i=0;i<bins.length;i++){
   const j=bins[i];parts[j].faces[counts[j]++]=3*i
  }
  data.parts=parts
 }
 return data.parts
}

function visible(box,planes){
 for(const {normal:n,constant:d} of planes){
  if(n.x*box[n.x>0?3:0]+n.y*box[n.y>0?4:1]+n.z*box[n.z>0?5:2]+d<0)return 0
 }
 return 1
}

function windowed(g){
 const proxy=new BufferGeometry();
 for(const [name,attr] of Object.entries(g.attributes))proxy.setAttribute(name,attr);
 proxy.setIndex(new BufferAttribute(new g.index.array.constructor(g.index.count),1).setUsage(DynamicDrawUsage));
 proxy.boundingSphere=g.boundingSphere;
 return proxy
}

export function visibleSurfaces(scene){
 const vp=new Matrix4(),clip=new Matrix4(),view=new Matrix4(),frustum=new Frustum();
 const variants=new Map(),swaps=[];
 // These two half-spaces are the cuts in the folded channel shader.
 // Test in model coordinates, retaining the entire excursion of the
 // moving domain (0.022 nm) on both sides of each plane.
 const sector=frustum.planes.concat(new Plane(),new Plane());
 const eye=new Vector3();
 function clipChannel(o){
  const m=o.matrixWorld.elements,u=o.material.uniforms;
  const cut=u.cut.value,focus=u.patchFocus.value;
  function boundary(plane,x,y,d){
   const a=eye.x-x+.0001,b=eye.y-y+.0001;
   if(!a&&!b){plane.setComponents(0,0,0,1);return}
   plane.setComponents(-m[0]*a-m[1]*b,-m[4]*a-m[5]*b,-m[8]*a-m[9]*b,
    Math.hypot(a,b)*d-a*(m[12]-x)-b*(m[13]-y)).normalize()
  }
  boundary(sector[6],focus.x,focus.y,cut+2.6);
  boundary(sector[7],m[12],m[13],.02+2.1*Math.max(0,cut-1.3));
  for(const plane of sector)plane.constant+=.023;
  return sector
 }
 function select(o){
  if(!o.isMesh||o.isInstancedMesh||o.userData.fieldKind)return;
  const g=o.geometry;
  const flags=o.material?.defines;
  const channel=flags?.PORE&&flags.PATCH;
  if(!channel&&(!g.index||g.index.count<45000||!['reticulum','mitoOuter','mitoInner','stack','grana'].includes(g.name)&&!g.attributes.baked))return;
  if(!g.boundingSphere)g.computeBoundingSphere();
  clip.multiplyMatrices(vp,o.matrixWorld);
  frustum.setFromProjectionMatrix(clip);
  const planes=channel?clipChannel(o):frustum.planes;
  const u=o.material.uniforms;
  if(u?.slice?.value&&u.section&&u.plane){
   // The fragment shader keeps vertices with -view.z >= plane+section.
   // Cull blocks only if their full swept bounds miss that half-space.
   // Leave the actual projection and depth precision untouched.
   const m=clip.multiplyMatrices(view,o.matrixWorld).elements;
   planes[5].setComponents(-m[2],-m[6],-m[10],-m[14]-u.plane.value-u.section.value+.0001).normalize()
  }
  const {center,radius}=g.boundingSphere;
  let near=Infinity;
  for(const plane of planes)near=Math.min(near,plane.distanceToPoint(center));
  const pad=g.name.startsWith('mito')?.25:g.name==='reticulum'?.021:0;
  if(channel&&near<-radius){
   swaps.push([o,g,o.frustumCulled]);o.visible=false;return
  }
  if(near>radius*.78||near<-radius-pad)return;
  const {bounds,bins,keep}=partition(g);
  let count=0;
  for(let i=0;i<bounds.length;i++)count+=keep[i]=visible(bounds[i],planes);
  if(count>bounds.length*.84)return;
  let cache=variants.get(o);
  if(!cache){cache=new Map();variants.set(o,cache)}
  let proxy=cache.get(g);
  if(!proxy){proxy=windowed(g);cache.set(g,proxy)}
  const out=proxy.index.array,indices=g.index.array;
  let n=0;
  // Preserve the original ordering of all translucent surfaces.
  if(count)for(let i=0,k=0;i<bins.length;i++,k+=3)if(keep[bins[i]]){
   out[n++]=indices[k];out[n++]=indices[k+1];out[n++]=indices[k+2]
  }
  proxy.setDrawRange(0,n);
  if(n){
   proxy.index.clearUpdateRanges();proxy.index.addUpdateRange(0,n);
   proxy.index.needsUpdate=true
  }
  swaps.push([o,g,o.frustumCulled]);
  o.geometry=proxy;o.frustumCulled=false
 }
 // The full-resolution geometry stays available for picking, sections,
 // measurement, switching hosts and the following LOD decision.
 function restore(){
  scene.userData.globins?.raster?.restore();
  for(const [o,g,cull] of swaps){o.geometry=g;o.frustumCulled=cull;o.visible=true}
  swaps.length=0
 }
 scene.onBeforeRender=(renderer,sceneRoot,camera,target)=>{
  scene.userData.globins?.raster?.prepare(camera,target??renderer?.getRenderTarget?.());
  if(scene.userData.inField)return;
  eye.setFromMatrixPosition(camera.matrixWorld);
  view.copy(camera.matrixWorldInverse);
  vp.multiplyMatrices(camera.projectionMatrix,view);
  scene.traverseVisible(select)
 };
 scene.onAfterRender=restore;
 return ()=>{
  restore();
  for(const cache of variants.values())for(const proxy of cache.values())proxy.dispose();
  variants.clear()
 }
}
