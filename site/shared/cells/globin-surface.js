import * as T from '../../engine/three.module.min.js';
import {chains,center} from './oxyhemoglobin.js';
import {finish} from './assembly.js';

// Two distance fields in one 48³ texture. In nanometres, R encloses the
// four subunit centroids, G follows the same Cα traces and heme atoms as
// the ribbon viewer. It approximates the molecular envelope, not individual
// side chains or the solvent-accessible surface.
export const subunits=[[.612,.664,1.556],[-1.619,.387,.779],[.664,.612,-1.556],[.387,-1.619,-.779]];
export const globinRadius=1.76,halfSpan=3.72;
const size=48,scale=size/8,middle=(size-1)/2;
const encode=v=>Math.max(0,Math.min(255,Math.round((v+.65)*127.5)));
let table;
function* build(){
 const n=size**3,a=new Uint8Array(n*4),d=new Float32Array(n).fill(1.35);
 const pigments=[238,145,207,80];
 for(let k=0;k<n;k++){
  if(k%8192===0)yield;
  const x=(k%size-middle)/scale,y=(Math.floor(k/size)%size-middle)/scale,z=(Math.floor(k/size**2)-middle)/scale;
  let r=100,j=0;
  for(let i=0;i<4;i++){
   const [u,v,w]=subunits[i],q=(x-u)**2+(y-v)**2+(z-w)**2;
   if(q<r){r=q;j=i}
  }
  a[k*4]=encode(Math.sqrt(r)-globinRadius);
  a[k*4+2]=a[k*4+3]=pigments[j]
 }
 for(let i=0;i<4;i++){
  const {backbone,heme}=chains[i%2];
  function bead([a0,b0,c0],radius){
   const x0=middle+((i<2?a0:b0)-center)*.0001*scale;
   const y0=middle+((i<2?b0:a0)-center)*.0001*scale;
   const z0=middle+(i<2?c0:-c0)*.0001*scale;
   const low=c=>Math.max(0,Math.ceil(c-9)),high=c=>Math.min(size-1,c+9);
   for(let z=low(z0);z<=high(z0);z++)for(let y=low(y0);y<=high(y0);y++){
    const rr=(z-z0)**2+(y-y0)**2;
    for(let x=low(x0);x<=high(x0);x++){
     const k=(z*size+y)*size+x,r=Math.sqrt(rr+(x-x0)**2)/scale-radius;
     if(r<d[k])a[k*4+2]=pigments[i];
     // Round the joins of adjacent residues without filling the folds.
     const h=Math.max(0,.15-Math.abs(r-d[k]));
     d[k]=Math.min(d[k],r)-h*h/.6
    }
   }
  }
  for(let j=0;j<backbone.length;j++){
   if(j%32===0)yield;
   bead(backbone[j],.338);
  }
  for(const [,x,y,z] of heme)bead([x,y,z],.204)
 }
 for(let i=0;i<n;i++)a[i*4+1]=encode(d[i]);
 return a
}
export function* globinTextureParts(){
 if(!table)table=yield* build();
 const t=new T.Data3DTexture(table,size,size,size);
 t.minFilter=t.magFilter=T.LinearFilter;
 t.needsUpdate=true;
 return t
}
export function globinTexture(){
 return finish(globinTextureParts());
}

// The pointer traverses precisely the two interpolated fields used by
// the shader. Sampling is only needed after the coarse screen-space test.
function sample(x,y,z,amount){
 const bound=p=>Math.max(0,Math.min(size-1.00001,middle+p*scale));
 x=bound(x);y=bound(y);z=bound(z);
 const X=x|0,Y=y|0,Z=z|0,a=x-X,b=y-Y,c=z-Z;
 const k=((Z*size+Y)*size+X)*4;
 const at=i=>table[i]*(1-amount)+table[i+1]*amount;
 const line=i=>at(i)*(1-a)+at(i+4)*a;
 const face=i=>line(i)*(1-b)+line(i+size*4)*b;
 return (face(k)*(1-c)+face(k+size*size*4)*c)/127.5-.65
}
export function globinFront(x,y,r,amount){
 let z=halfSpan;
 for(let j=0;j<28&&z>=-halfSpan;j++){
  const d=sample(r[0]*x+r[1]*y+r[2]*z,r[4]*x+r[5]*y+r[6]*z,r[8]*x+r[9]*y+r[10]*z,amount);
  if(d<.027)return z;
  z-=Math.max(.055,.91*d)
 }
 return -Infinity
}
export const measuredSurface=`
 uniform highp sampler3D envelope;
 varying vec3 localX,localY,localZ;
 varying float shape;
 float distanceAt(vec3 p){
  vec2 d=texture(envelope,p*.125+.5).rg;
  return mix(d.x,d.y,shape)*2.-.65;
 }
 float surface(out vec3 n,out float tint,out float cavity){
  vec3 ray=localX*uvEye.x+localY*uvEye.y;
  float z0=3.72;
  for(int j=0;j<28;j++){
   vec3 p=ray+localZ*z0;
   float d=distanceAt(p);
   if(d<.027){
    vec3 eps=vec3(.105,0.,0.);
    vec3 g=normalize(vec3(
     distanceAt(p+eps.xyz)-distanceAt(p-eps.xyz),
     distanceAt(p+eps.yxz)-distanceAt(p-eps.yxz),
     distanceAt(p+eps.yzx)-distanceAt(p-eps.yzx)));
    n=vec3(dot(localX,g),dot(localY,g),dot(localZ,g));
    vec2 h=texture(envelope,p*.125+.5).ba;
    tint=.65+.37*mix(h.y,h.x,shape);
    cavity=shape*clamp(1.-distanceAt(p+.46*g)*2.1,0.,1.);
    return z0;
   }
   z0-=max(.055,.91*d);
   if(z0< -3.72)break;
  }
  return -5.;
 }`;
