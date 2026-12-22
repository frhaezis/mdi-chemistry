import * as T from '../../engine/three.module.min.js';
import {atelier,V,tau,path,ring} from './specimen-art.js';

const {cos,sin}=Math;
const across=V(0,0,1);
const aim=(p,q)=>new T.Quaternion().setFromUnitVectors(across,q.clone().sub(p).normalize());
const lerp=(p,q,t)=>p.clone().lerp(q,t);
function bridge(a,p,q,r,hue,layer){
 a.bead(lerp(p,q,.5),V(r,r,p.distanceTo(q)*.61),hue,layer,aim(p,q))
}

// The global plasmid and the close-up have the same closed contour. The
// rotation of the local basis is periodic so neither DNA strand has a seam.
export function plasmidAxis(t,phase=0){
 const u=t*tau;
 return V(.084*cos(u),.053*sin(u),.033*sin(3*u+phase))
}
function plasmid(a){
 const curve=new T.CatmullRomCurve3(path(72,t=>plasmidAxis(t).multiplyScalar(1000/94)).slice(0,-1),true);
 curve.arcLengthDivisions=2000;
 const turns=2*Math.round(curve.getLength()*94/6.8),pairs=turns*10.5;
 const [one,two]=[[],[]];
 const colors=[0xf7b66b,0x765590,0x78ded2,0xec8073];
 for(let i=0;i<pairs;i++){
  const t=i/pairs,center=curve.getPointAt(t),tangent=curve.getTangentAt(t);
  const x=V().crossVectors(tangent,across).normalize(),y=V().crossVectors(tangent,x);
  const at=d=>center.clone().addScaledVector(x,.0098*cos(d)).addScaledVector(y,.0098*sin(d));
  const p=at(t*tau*turns),q=at(t*tau*turns+2.55),c=Math.floor(a.random()*4);
  one.push(p);two.push(q);
  bridge(a,p,center,.0021,colors[c],1);
  bridge(a,q,center,.0021,colors[c^1],1)
 }
 a.tube(one,.0028,0xffd989,1,6,0,true);
 a.tube(two,.0028,0xe29d60,1,6,0,true);
 // Show transcription of a short segment only. The RNA separates from
 // the template when transcription ends. It does not become a third ring.
 return (time,dot)=>{
  const t=(time%14)/14,progress=Math.min(1,t/.83);
  const p=curve.getPointAt(.08+progress*.27);
  const factor=Math.min(1,t*28,(1-t)*22);
  for(let i=0;i<15;i++){
   const k=i*2.4;
   dot(p.clone().add(V(.043*cos(k),.035*sin(k),.039*cos(8*k))),.032*factor,i%3?0x78cbc8:0xb1e9d8)
  }
  for(let i=0;i<progress*72;i++){
   const k=i/72,u=8*k+time*.5;
   dot(p.clone().add(V(.26*k+.04*sin(u)*k,.028*k+.102*sin(2*u)*k,-.37*k+.056*cos(u)*k+Math.max(0,t-.83)*.83)),.009*factor,0xf98097)
  }
  return t<.83?'РНК-полимераза считывает фрагмент кольцевой ДНК':'Молекула РНК отделяется от матрицы'
 }
}

// A patch through the base of either rotary apparatus. The two shafts
// use separate mechanics and geometry. The missing tip continues outside
// this field of view. The camera looks along +Z, extracellular side up.
function motor(archaea,a,group,uniforms){
 const rotor=new T.Group(),r=atelier(rotor,uniforms,963);
 group.add(rotor);
 const y0=archaea?-.21:-.36;
 const unit=archaea?52:85;
 const level=(d,h,u)=>V(d*cos(u),h,d*sin(u));
 const head=archaea?.014:.009;
 for(let i=-21;i<=21;i++)for(let j=-13;j<=13;j++){
  const x=(i+.5*(j%2))*.041,z=j*.035;
  if(Math.hypot(x,z)<.28||(x/.91)**2+(z/.52)**2>1)continue;
  const h=y0+.013*sin(5*x+3*z)+.011*sin(9*z)+a.range(-.003,.003);
  for(const s of [-1,1]){
   const p=V(x,h+s*2/unit,z);
   a.bead(p,head*1.6,s>0?0x8797d4:0x746cae,1);
   bridge(a,p,V(x+.004,h,z),head*.84,0x615786,1)
  }
 }
 const mint=archaea?0xff94ac:0x79c4bc;
 const count=archaea?6:11;
 // Fixed motor support and the moving collar, seen in cross section.
 for(let i=0;i<count;i++){
  const u=tau*i/count;
  const p=level(.236,y0,u);
  a.bead(p,V(.054,.103,.059),0xb07785,1);
  for(let j=0;j<4;j++){
   const q=p.clone().add(level(.044,.045*sin(j*4),u+j*1.6));
   a.bead(q,V(.035,.076,.036),archaea?0xd9a889:0xf3c582,1)
  }
  if(!archaea){
   // A narrow membrane-spanning path in each stator.
   a.tube([level(.254,y0-.113,u),p,level(.219,y0+.112,u)],.016,0x69385f,1)
  }else{
   // Cytoplasmic ATPase ring on the inner side of the membrane.
   const q=level(.118,y0-.189,u);
   r.bead(q,V(.077,.116,.084),0xf3bf76,2);
   r.bead(q.clone().add(level(.057,-.054,u)),.055,0xc17b6e,2)
  }
 }
 for(const [d,dy,n,hue] of (archaea?[[.12,0,17,0xb86598],[.106,-.083,17,0xeba3bb]]:
  [[.16,-.118,29,0x9898cc],[.162,-.207,32,0xc27aa1],[.12,.03,22,0x7bc7bd],[.09,.088,18,0x72adbc]])){
  for(let i=0;i<n;i++)r.bead(level(d,y0+dy,tau*i/n),V(.034,.059,.034),hue,2)
 }
 if(!archaea)for(let k=0;k<8;k++){
  const points=path(24,t=>level(.057,y0-.1+.49*t,t*2+k*tau/8));
  r.tube(points,.022,0xd18d6a,2)
 }
 const axis=t=>{
  if(archaea)return V(.097*t*t+.052*sin(5*t)*t,y0+.035+t*1.13,.098*t*t);
  return V(.56*t*t,.016+.98*t-.20*t*t,.07*sin(3*t))
 };
 // Only bacteria have the flexible hook between basal body and filament.
 for(let i=0;i<=36;i++){
  const t=i/36,center=axis(t),unit=axis(t+.001).sub(center).normalize();
  const x=V().crossVectors(unit,across).normalize(),z=V().crossVectors(x,unit);
  const hook=!archaea&&i<14;
  for(let k=0;k<(archaea?7:11);k++){
   const u=k*tau/(archaea?7:11)+(archaea?-.19:.143)*i;
   const d=hook?.074:archaea?.066:.079;
   const p=center.clone().addScaledVector(x,d*cos(u)).addScaledVector(z,d*sin(u));
   r.bead(p,archaea?.037:.032,hook?0xf9bd85:k%3?mint:archaea?0xda6a98:0x9bded0,2)
  }
 }
 r.finish();
 return (time,dot)=>{
  rotor.rotation.y=time*(archaea?1.32:1.75);
  const t=time%2/2;
  if(!archaea){
   for(let j=0;j<11;j++){
    const u=j*tau/11,b=(t*2+j*.657)%1;
    dot(level(.208+.067*b,y0+.36-.78*b,u),.025*Math.min(1,9*b,9*(1-b)),0xffee8e)
   }
   return 'Протоны H⁺ идут через статор внутрь клетки и приводят ротор в движение'
  }
  const pos=level(.22,-.53,.5);
  for(let j=0;j<3;j++){
   const b=Math.max(0,t-.54);
   const p=pos.clone().add(V(-.033*j+(j===2?-.53:.42)*b,-.51*Math.abs(t-.54)-b*.25,.063));
   dot(p,.022*Math.min(1,t*10,(1-t)*10),j===2&&b>0?0xffa17b:0x88f0d7)
  }
  return t<.54?'АТФ связывается с мотором со стороны цитоплазмы':'Гидролиз АТФ даёт энергию для вращения археллума'
 }
}

export const activeStructure=(id,a,group,uniforms)=>id==='plasmid'?plasmid(a):motor(id==='archaellum',a,group,uniforms);

// A small fragment of each wall. The packing, cross-link positions and
// solvent trajectories are illustrative, not an atomic structure.
function peptidoglycan(a){
 for(let layer=-1;layer<=1;layer++){
  const last=[];
  for(let row=0;row<8;row++){
   const chain=[];
   for(let j=0;j<=30;j++){
    const u=j*.1+2*row+layer*.75;
    const p=V((j-15)*.061+.028*sin(u),.022*sin(4*u)+.14*layer,.165*(row-3.5)+.028*cos(2*u));
    chain.push(p);
    a.bead(p,V(.041,.032,.035),j%2?0x77c8bb:0x9fe0c8,1);
    if(!(j%2))continue;
    if(last[j]&&a.random()<.54){
     const q=last[j];
     let v=p;
     for(let k=1;k<=5;k++){
      const n=k/5,t=tau*n;
      const next=lerp(p,q,n).add(V(.085*sin(.5*t),.054*sin(t),0));
      bridge(a,v,next,.017,k<3?0xffbe7d:0xf18f7d,2);
      if(k<5)a.bead(next,.022,0xf5c797,2);
      v=next
     }
    }
    last[j]=p
   }
   a.tube(chain,.013,0x6daaa7,1)
  }
 }
}
function sLayer(a){
 // Repeating hollow protein caps with external glycan trees.
 for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
  const c=V(.37*i+.17*(j%2),.045*cos(3*i+2*j),.304*j);
  if(c.length()>1)continue;
  for(let k=0;k<6;k++){
   const u=tau*k/6;
   const shift=(r,h,du=0)=>c.clone().add(V(r*cos(u+du),h,r*sin(u+du)));
   const foot=shift(.058,-.26),p=shift(.089,.043),edge=shift(.151,.09,.13);
   bridge(a,foot,p,.04,k%2?0xa35076:0xbf6284,1);
   a.bead(p,V(.077,.095,.075),0xe08c8c,1);
   a.bead(edge,V(.059,.053,.064),k%2?0xe8968a:0xf2aca0,1);
   if(k%2===0)glycan(a,edge,.045,.021)
  }
 }
}
function glycan(a,p,h,r){
 let q=p;
 for(let i=0;i<5;i++){
  const n=q.clone().add(V(a.range(-.51,.51)*h,h,a.range(-.67,.67)*h));
  bridge(a,q,n,r*.64,0xa5bc89,2);
  a.bead(n,r,i===4?0xf8db81:0xb1e5ab,2);
  if(i===2){
   const b=n.clone().add(V(h*.93,h*.56,-h*.55));
   bridge(a,n,b,r*.63,0xa5bc89,2);a.bead(b,r,0xf9d481,2)
  }
  q=n
 }
}

function fibres(a,fungus){
 const [first,second,third]=fungus?[0xfbc68b,0xdda17e,0x9d8587]:[0xabe795,0x75b994,0x88af76];
 // Fibrils change direction between lamellae; strands within one fibril
 // are parallel. The small matrix polymers bridge the wider bundles.
 const layers=fungus?[-.23,.46]:[-.34,.62,.06];
 for(const [j,angle] of layers.entries()){
  const move=(x,y,z)=>V(x*cos(angle)-z*sin(angle),y,x*sin(angle)+z*cos(angle));
  for(let k=-3;k<=3;k++){
   const h=.163*j-.21+a.range(-.024,.024),width=.175*k+a.range(-.035,.035);
   const shift=a.range(-.12,.12);
   for(let i=0;i<8;i++){
    const pts=path(42,t=>{
     const u=tau*i/8+t*4;
     return move(shift+(2*t-1)*.92,h+.027*cos(u)+.036*sin(t*8+k),width+.027*sin(u)+.024*cos(t*10-j+k))
    });
    a.tube(pts,.012,[first,second,first,third][i%4],1)
   }
  }
 }
 for(let i=0;i<80;i++){
  let p=V(a.range(-.86,.86),a.range(-.26,.19),a.range(-.53,.53));
  const points=[p];
  let d=a.direction();
  for(let j=0;j<20;j++){
   d.addScaledVector(a.direction(),.43).normalize();
   if(Math.abs(p.x)>.86)d.x=-Math.sign(p.x)*.86;
   if(Math.abs(p.y)>.23)d.y=-Math.sign(p.y)*.86;
   if(Math.abs(p.z)>.57)d.z=-Math.sign(p.z)*.86;
   p=p.clone().addScaledVector(d,.032);
   points.push(p);
   if(fungus&&j%6===1){
    const q=p.clone().addScaledVector(a.direction(),.073);
    a.tube([p,q,q.clone().addScaledVector(d,.042)],.009,0xb07fa8,2)
   }
  }
  a.tube(points,.0085,fungus?0xd2939c:0xd9bf83,2)
 }
 if(fungus)for(let k=0;k<43;k++){
  const p=V(a.range(-.78,.78),a.range(.16,.27),a.range(-.54,.54));
  a.bead(p,V(.066,.077,.055),0xa975ac,2);
  for(let i=0;i<3;i++)glycan(a,p.clone().addScaledVector(a.direction(),.052),.037,.018)
 }
}

export function wall(id,a){
 const protein=id==='proteinwall';
 if(id==='glycanwall')peptidoglycan(a);
 else if(protein)sLayer(a);
 else fibres(a,id==='fungalwall');
 // Brownian motion in the hydrated matrix. No directional pump.
 return (t,dot)=>{
  for(let i=0;i<72;i++){
   const u=t*.75+i*17.1;
   const p=V(.93*cos(i*27)+.062*sin(u),.5*cos(u*.68)+.059*sin(u*3.1),.59*sin(i*7)+.09*cos(u*1.95));
   dot(p,.012+.003*sin(u),i%4?0x95dce5:0xb8dffa)
  }
  return 'Вода и небольшие растворённые вещества проходят сквозь поры стенки'
 }
}
