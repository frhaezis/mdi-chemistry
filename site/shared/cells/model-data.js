import * as T from '../../engine/three.module.min.js';

async function download(id){
  const url=new URL(id+'.bin',import.meta.url);
  const preview=new URLSearchParams(location.search).get('preview');
  if(preview)url.searchParams.set('preview',preview);
  const response=await fetch(url);
  if(!response.ok)throw Error('Organelle HTTP '+response.status);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// Share the nuclear envelopes between cells and the isolated studio.
const jobs=new Map();
export function bufferFor(id){
  if(!['er','nucleus','segmented'].includes(id))return download(id);
  if(!jobs.has(id))jobs.set(id,download(id).catch(error=>{jobs.delete(id);throw error}));
  return jobs.get(id)
}

// These triangle meshes are the largest part of the import. Accumulate
// the same area-weighted normals as BufferGeometry.computeVertexNormals
// directly in packed XYZ arrays, in face order, including rounding at
// each shared vertex. Only the baked, indexed surfaces use this layout.
export function surfaceGeometry(position,index){
  const normal=new Float32Array(position.length);
  for(let i=0;i<index.length;i+=3){
    const a=3*index[i],b=3*index[i+1],c=3*index[i+2];
    const ax=position[a]-position[b],ay=position[a+1]-position[b+1],az=position[a+2]-position[b+2];
    const cx=position[c]-position[b],cy=position[c+1]-position[b+1],cz=position[c+2]-position[b+2];
    const x=cy*az-cz*ay,y=cz*ax-cx*az,z=cx*ay-cy*ax;
    normal[a]+=x;normal[a+1]+=y;normal[a+2]+=z;
    normal[b]+=x;normal[b+1]+=y;normal[b+2]+=z;
    normal[c]+=x;normal[c+1]+=y;normal[c+2]+=z;
  }
  for(let i=0;i<normal.length;i+=3){
    const x=normal[i],y=normal[i+1],z=normal[i+2];
    const k=1/(Math.sqrt(x*x+y*y+z*z)||1);
    normal[i]=x*k;normal[i+1]=y*k;normal[i+2]=z*k;
  }
  const g=new T.BufferGeometry();
  g.setIndex(new T.BufferAttribute(index,1));
  g.setAttribute('position',new T.BufferAttribute(position,3));
  g.setAttribute('normal',new T.BufferAttribute(normal,3));
  return g;
}

// RET1, RET2, SEG1 and GOL1 use the same packed vertex stride. Share only
// immutable geometry. Materials, clocks and section planes stay local.
const surfaces=new WeakMap();
export function bakedSurface(buffer,offset,n,triangles,stack){
  if(surfaces.has(buffer))return surfaces.get(buffer);
  const raw=new Int16Array(buffer,offset,n*3),scale=stack?20000:7000;
  const position=new Float32Array(raw.length);
  for(let i=0;i<raw.length;i++)position[i]=raw[i]/scale;
  const g=surfaceGeometry(position,new Uint32Array(buffer,offset+n*8,triangles*3));
  if(stack){
    const values=new Uint8Array(buffer,offset+n*6,n*2),detail=new Float32Array(n*2);
    for(let i=0;i<detail.length;i+=2){
      detail[i]=values[i];detail[i+1]=values[i+1]/255;
    }
    g.name='stack';
    g.setAttribute('detail',new T.BufferAttribute(detail,2));
  }else{
    const values=new Uint16Array(buffer,offset+n*6,n),occlusion=new Float32Array(n);
    for(let i=0;i<n;i++)occlusion[i]=values[i]/255;
    g.name='reticulum';
    g.setAttribute('occlusion',new T.BufferAttribute(occlusion,1));
  }
  surfaces.set(buffer,g);
  return g
}
