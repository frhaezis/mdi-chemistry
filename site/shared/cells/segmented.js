import {atelier,V,tau,path} from './specimen-art.js';
import {SphereGeometry,BackSide} from '../../engine/three.module.min.js';

// Coordinates in the asset use a common unit for all lobes, bridges
// and pores. A pore needs its own origin as well as a surface normal.
export function segmentedProfile(data){
 const [unit,n]=data;
 const lobes=Array.from({length:n},(_,i)=>({
  center:V().fromArray(data,2+i*6),axes:V().fromArray(data,5+i*6)
 }));
 const start=2+n*6;
 const pores=Array.from({length:(data.length-start)/6},(_,i)=>({
  p:V().fromArray(data,start+i*6),normal:V().fromArray(data,start+i*6+3)
 }));
 return {unit,lobes,pores}
}

export function* segmentedInterior(group,uniforms,{lobes}){
 const {ball,direction,bead,range,pick,tube,finish,mesh}=atelier(group,uniforms,6708,1.8);
 const fibers=group.userData.fibers=[];
 const first=group.children.length;
 for(const {center,axes} of lobes){
  yield;
  const inside=v=>v.multiply(axes).add(center);
  // Dense peripheral heterochromatin is characteristic of a mature
  // granulocyte. There is no conspicuous central nucleolus in each lobe.
  for(let i=0;i<34;i++){
   const base=direction().multiplyScalar(range(.52,.78));
   const color=pick([0x672c68,0x793f7b,0x714673,0xa46895]);
   for(let j=0;j<39;j++){
    const p=base.clone().add(ball(.23)).clampLength(0,.84);
    bead(inside(p),range(.015,.038),color,2)
   }
  }
  for(let i=0;i<19;i++){
   if(i%5===0)yield;
   const c=ball(.63),u=direction(),v=u.clone().cross(direction()).normalize(),w=u.clone().cross(v);
   const loop=path(72,t=>{
    const s=t*15+i;
    return inside(c.clone().addScaledVector(u,.28*Math.sin(s)+.083*Math.sin(3*s))
     .addScaledVector(v,.18*Math.cos(1.47*s)+.064*Math.cos(5*s+i))
     .addScaledVector(w,.24*Math.sin(.82*s)+.057*Math.cos(3*s)).clampLength(0,.84))
   });
   tube(loop,range(.005,.011),pick([0xd593bb,0xbc8ec3,0xe7abb2]),2,5);
   fibers.push(loop);
   for(let i=1;i<loop.length;i+=3)bead(loop[i],range(.008,.015),0xd49aac,2)
  }
  for(let i=0;i<25;i++){
   const n=direction(),u=direction().cross(n).normalize(),v=n.clone().cross(u);
   tube(path(28,t=>inside(n.clone().addScaledVector(u,1.34*t-.67)
    .addScaledVector(v,.04*Math.sin(i+tau*3*t)).setLength(.885))),.0042,0xecaa9e,1,4)
  }
 }
 finish();
 for(const obj of group.children.slice(first))obj.userData.chromatin=true;
 // Match the backlit nucleoplasm in the round-nucleus section. These
 // back faces fill the gaps between loops without hiding foreground DNA.
 for(const {center,axes} of lobes){
  const fill=mesh(new SphereGeometry(1,36,22),0xc88f9f,0,-1);
  fill.material.side=BackSide;
  fill.position.copy(center);fill.scale.copy(axes).multiplyScalar(.92)
 }
}

export function segmentedExport(time,dot,{pores}){
 for(let i=0;i<24;i++){
  const {p,normal}=pores[i*71%pores.length];
  const t=(time*.22+i*.618)%1;
  for(let j=0;j<5;j++){
   const at=p.clone().addScaledVector(normal,t*.55-.23-j*.02);
   dot(at,.013*Math.min(1,t*9,9*(1-t)),0xffdfa8)
  }
 }
 return 'Доли одного ядра соединены перемычками · Выход мРНК через поры'
}
