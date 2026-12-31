import * as T from '../../../engine/three.module.min.js';
import {V,ink,tau} from '../study-space.js';
import {complexShape} from '../../../shared/cells/energy-machinery.js';
export {T};
export const up=V(0,1,0);
export const align=vec=>new T.Quaternion().setFromUnitVectors(up,vec.clone().normalize());
export const rotation=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ'));
export const at=(a,b,t)=>a.clone().lerp(b,t);
export const wave=(x,k=1)=>Math.sin(tau*x*k);
export function random(seed=11663){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
export function mesh(group,geometry,color,alpha=1,params={}){
 const material=new T.MeshPhongMaterial({color,shininess:32,specular:0x34404b,
  opacity:alpha,transparent:alpha<1,depthWrite:alpha===1,side:T.DoubleSide,...params});
 const m=new T.Mesh(geometry,material);group.add(m);return m
}
export function ball(group,pos,scale,color,alpha,params){
 const o=mesh(group,new T.SphereGeometry(1,28,18),color,alpha,params);
 o.position.copy(pos);
 if(typeof scale==='number')o.scale.setScalar(scale);else o.scale.copy(scale);
 return o
}
export function rod(group,a,b,r,color,alpha=1){
 const v=b.clone().sub(a);
 const o=mesh(group,new T.CylinderGeometry(r,r,v.length(),16),color,alpha);
 o.quaternion.copy(align(v));o.position.copy(at(a,b,.5));return o
}
export function smooth(points){return new T.CatmullRomCurve3(points,false,'centripetal')}
export function tube(group,curve,r,color,opacity=1,params={}){
 if(Array.isArray(curve))curve=smooth(curve);
 return mesh(group,new T.TubeGeometry(curve,Math.min(96,Math.max(14,curve.points.length*5)),r,8,false),color,opacity,params)
}
export function polyline(brush,points,r,color,meta){
 for(let i=1;i<points.length;i++)brush.rod(points[i-1],points[i],r,color,meta)
}
export function along(points,t){
 const f=Math.max(0,Math.min(.999999,t))*(points.length-1),k=Math.floor(f);
 return at(points[k],points[k+1],f-k)
}
export function pick(s,x,y,...objects){
 return s.hit(x,y,objects.flatMap(o=>o.atoms?[o.atoms,o.rods]:[o]))
}
export function emit(group,color=0x9efff8,r=.12){
 const o=new T.Group();group.add(o);
 const globe=new T.SphereGeometry(r,16,12);
 for(const [k,opacity] of [[1,1],[1.55,.31],[2.25,.12],[3.1,.06]]){
  const m=new T.Mesh(globe,new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  o.add(m);m.scale.setScalar(k)
 }
 return o
}
// Reuse the protein envelopes of the ordinary chloroplast. The local
// vertical here points to the stroma, hence the half turn about X.
export function protein(brush,id,center,k,angle=0,meta=id,tint=1){
 const shape=complexShape(id),flip=rotation(Math.PI);
 for(const list of [shape.body,shape.rotor]){
  const q=list===shape.body?flip:rotation(Math.PI,angle);
  for(const part of list){
   const p=part.p.clone().applyQuaternion(q).multiplyScalar(k).add(center);
   brush.ball(p,part.s.clone().multiplyScalar(k),part.tint.clone().multiplyScalar(tint),meta,q.clone().multiply(part.q))
  }
 }
}
export function bilayer(br,width,height=.53,z=-.5,d=.185,holes=[]){
 const tail=height*.89;
 for(let i=-Math.floor(width/d/2);i<=Math.floor(width/d/2);i++){
  const x=i*d;
  if(holes.some(([a,b])=>x>a&&x<b))continue;
  for(let j=0;j<3;j++)for(const n of [1,-1]){
   const p=V(x+.02*wave(i*1.72+j),n*(height+.022*wave(i*.2+j)),z-d*j);
   br.ball(p,d*.49,j===0?0x50988d:0x477978);
   for(const a of [-1,1]){
    const q=p.clone().add(V(d*a*.21,-n*tail*.55,d*.16*a));
    br.rod(p,q,.022,0x64596d);br.rod(q,q.clone().add(V(.026,-n*tail*.42,d*.055)),.022,0x655677)
   }
  }
 }
}
export function bundle(group,n,paint,detail=1){
 const br=ink(group,n,detail);br.begin();paint(br);br.end();return br
}
export function setOpacity(brush,opacity){
 for(const obj of [brush.atoms,brush.rods]){
  obj.material.transparent=true;obj.material.depthWrite=opacity>=1;
  obj.material.opacity=opacity
 }
}
