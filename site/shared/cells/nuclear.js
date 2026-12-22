import * as T from '../../engine/three.module.min.js';
import {atelier,V,ring,path,tau,prepareSphere} from './specimen-art.js';
import {finish} from './assembly.js';

const plum=[0x934268,0xa44b77,0x793860,0xca7d95],pale=[0xd29ab7,0xb994c1,0xe5b2ae];
export function nucleolus(art,center,r,solo){
  return finish(nucleolarParts(art,center,r,solo));
}
function* nucleolarParts(art,center,r,solo){
  const {blob,bead,tube,ball,direction,range,pick}=art;
  const granules=solo?1:0,fibres=solo?2:0;
  // No enclosing membrane. Dense fibrillar material surrounds the pale
  // centres; an irregular cloud of granules forms the peripheral region.
  const loc=p=>p.multiplyScalar(r).add(center);
  for(let i=0;i<6;i++){
    const c=loc(ring(i*2.4,i===0?0:.46,.22*Math.sin(5*i)));
    blob(c,V(.16,.18,.15).multiplyScalar(r),0xf0af92,fibres,.18);
    yield;
    for(let j=0;j<7;j++){
      const axis=direction(),u=direction().cross(axis).normalize(),v=axis.clone().cross(u);
      tube(path(52,t=>{
        const a=t*tau*2.2+j,h=r*(.23+.039*Math.cos(a*4.7));
        return c.clone().addScaledVector(u,h*Math.cos(a)).addScaledVector(v,h*Math.sin(a))
          .addScaledVector(axis,r*(t-.5)*.4);
      }),r*.021,pick(plum),fibres,5);
    }
    yield;
  }
  for(let i=0;i<(solo?4800:1800);i++){
    const p=ball(.96);
    if(p.length()<.63)continue;
    p.multiplyScalar(1+.061*Math.cos(8*p.x+6*p.y)*Math.sin(7*p.z));
    bead(loc(p),r*range(.028,solo?.063:.086),pick(plum),granules);
  }
}

// The cell and its opened nucleus have the same chromatin territories.
// Generate their meshes once. Clone only the per-view state and bind it
// to this view's section, clock and contrast controls.
let interior;
export function nuclearInterior(group,uniforms,isolated){
  return finish(nuclearParts(group,uniforms,isolated));
}
export function* nuclearParts(group,uniforms,isolated){
  if(!interior)interior=yield* buildInterior();
  for(const src of interior.children){
    const obj=src.clone();
    obj.material=src.material.clone();
    const u=obj.material.uniforms;
    Object.assign(u,uniforms);
    if(!isolated)u.layer.value=0;
    group.add(obj);
  }
  if(isolated)group.userData.fibers=interior.userData.fibers;
}

function* buildInterior(){
  const group=new T.Group();
  const a=atelier(group,{},3281,1.9);
  const {tube,range,direction,ball,bead,pick,blob}=a;
  const layer=2;
  // Keep the same centre and random sequence in the cell and in the
  // optical section, including the territories around the nucleolus.
  const center=V(-.34,.16,.085);
  yield* prepareSphere(17);
  a.blob(center,V(.46,.43,.45),0x652847,0,.13);
  yield;
  yield* nucleolarParts(a,center,.55,false);
  a.finish();
  yield;
  const startInterior=group.children.length;
  // Fine, irregular filaments underneath the inner nuclear membrane.
  for(let i=0;i<114;i++){
    if(i%8===0)yield;
    const start=direction(),u=direction().cross(start).normalize(),v=u.clone().cross(start);
    tube(path(36,t=>start.clone().addScaledVector(u,1.5*t-.75)
      .addScaledVector(v,.06*Math.sin(14*t+i)).setLength(1.844)),.006,0xebad96,1,4);
  }
  // Denser peripheral and perinucleolar chromatin domains.
  for(let i=0;i<82;i++){
    const c=i<65?direction().multiplyScalar(range(1.43,1.64)):
      direction().multiplyScalar(.69).add(center);
    for(let j=0;j<51;j++){
      const p=ball(range(.10,.29)).add(c);
      if(p.length()>1.77||p.distanceTo(center)<.56)continue;
      bead(p,range(.019,.046),pick([0x774a85,0x714673,0xa875a4,0x9a6393]),layer);
    }
  }
  // Confine loose loops to local territories and keep the nucleolus clear.
  group.userData.fibers=[];
  for(let i=0;i<52;i++){
    if(i%4===0)yield;
    const c=ball(1.43),u=direction(),v=u.clone().cross(direction()).normalize(),w=u.clone().cross(v);
    const loop=path(108,t=>{
      const s=t*19+i;
      const p=c.clone().addScaledVector(u,.32*Math.sin(s)+.128*Math.sin(3*s))
        .addScaledVector(v,.23*Math.cos(s*1.41)+.075*Math.cos(4*s))
        .addScaledVector(w,.34*Math.sin(.71*s)+.083*Math.cos(3*s+i));
      if(p.distanceTo(center)<.56)p.sub(center).setLength(.56).add(center);
      return p.clampLength(0,1.765);
    });
    group.userData.fibers.push(loop);
    tube(loop,range(.008,.015),pick(pale),layer,5);
    for(let j=2;j<loop.length;j+=4)bead(loop[j],range(.012,.026),pick(pale),layer);
  }
  for(let i=0;i<1850;i++)bead(ball(1.78),range(.005,.013),0xffcfb4,layer,null,0,.009);
  a.finish();
  for(const obj of group.children.slice(startInterior))obj.userData.chromatin=true;
  yield;
  // Low-contrast nucleoplasm, behind the fibres and visible in the gaps.
  yield* prepareSphere(46);
  const plasma=blob(V(),V(1.855,1.855,1.855),0xc88f9f,0,0,-1);
  plasma.material.side=T.BackSide;
  a.finish();
  return group;
}

export function pore(a){
  const {tube,bead,range}=a;
  const d=tau/8;
  for(let i=0;i<8;i++){
    const angle=i*d;
    for(const z of [-.26,0,.26]){
      const q=new T.Quaternion().setFromAxisAngle(V(0,0,1),angle);
      bead(ring(angle,.49,z),V(.155,.205,.117),z===0?0x997189:0xdb997e,1,q);
      for(let j=0;j<4;j++)bead(ring(angle+(j-1.5)*.172,.595,z),.075,0xf2bc94,1);
      tube(path(9,t=>ring(angle+t*d,.42,z)),.055,0xe2ac90,1);
    }
    tube(path(12,t=>ring(angle+.08*Math.sin(t*6),.5,.25-.5*t)),.083,0xc38982,1);
    tube(path(14,t=>ring(angle+.04*Math.sin(t*7),.48-.21*t,-.28-.64*t)),.021,0x83c1cd,2);
    tube(path(16,t=>ring(angle+.22*Math.sin(t*4+i),.52+.16*t+.07*Math.sin(t*6),.28+.47*t)),.023,0xd1a6c4,2);
    for(let j=0;j<3;j++){
      const z=range(-.16,.16);
      tube(path(16,t=>ring(angle+.25*Math.sin(t*8+j),.4-.26*t,z+.048*Math.sin(t*10))),.011,0xba91c3,2);
    }
  }
  tube(path(60,t=>ring(t*tau,.27,-.92)),.03,0x8ac5cc,2,8);
}

export function chromatin(a){
  const {bead,tube}=a;
  const dna=[];
  for(let i=0;i<3;i++){
    const c=V((i-1)*.65,.18*Math.cos(3*i),.08*Math.sin(i));
    const q=new T.Quaternion().setFromEuler(new T.Euler(.5+i*.38,.24*i,.45-i*.4));
    for(let j=0;j<8;j++){
      const p=ring(j*tau/4,.083,j<4?-.058:.058).applyQuaternion(q).add(c);
      bead(p,.103,[0xb67499,0xcd92aa,0x9875ac,0xe69d91][j%4],2);
    }
    const strand=path(110,t=>ring((t-.5)*tau*1.67+Math.PI/2,.196,(t-.5)*.17).applyQuaternion(q).add(c));
    if(i){
      const p=dna.at(-1),q=strand[0];
      dna.push(...path(24,t=>p.clone().lerp(q,t).add(V(0,0,.12*Math.sin(t*Math.PI)))).slice(1,-1));
    }
    dna.push(...strand);
  }
  let side=V(0,1,0);
  const first=[],second=[];
  for(let i=0;i<dna.length;i++){
    const axis=dna[Math.min(i+1,dna.length-1)].clone().sub(dna[Math.max(0,i-1)]).normalize();
    side.addScaledVector(axis,-side.dot(axis)).normalize().applyAxisAngle(axis,1.13);
    first.push(dna[i].clone().addScaledVector(side,.026));
    second.push(dna[i].clone().addScaledVector(side,-.026));
    if(i%2===0)tube([first[i],second[i]],.005,0xa4a8cc,1,4);
  }
  tube(first,.013,0x7bcdd1,1);
  tube(second,.013,0xe9b074,1);
  return dna
}

// At 100–500 nm the three model nucleosomes occupy only a small fraction
// of the view. Carry both ends of their DNA on through nearby territories.
// The two core colours and the handedness agree with the closer model.
export function chromatinField(group,uniforms,dna){
  const outer=new T.Group();
  group.add(outer);
  const a=atelier(outer,uniforms,9185,5);
  const guides=[];
  for(let j=-2;j<=2;j++)for(const dir of [-1,1]){
    const points=[];
    let tail=j===0?dna[dir<0?0:dna.length-1]:V(0,j*1.65,-1.34+.42*j);
    for(let i=0;i<10;i++){
      const step=i*.753+j*1.43;
      const center=V(dir*((j===0?1.32:.36)+i*.755),
        j*1.65+.54*Math.sin(step)+.21*Math.sin(2.9*step),
        (j===0?0:-1.34+.42*j)+.58*Math.sin(step*1.48));
      const q=new T.Quaternion().setFromEuler(new T.Euler(.8+.55*Math.cos(step),.54*Math.sin(step),a.range(-.42,.42)));
      const wrap=path(43,t=>ring((t-.5)*tau*1.67+Math.PI/2,.196,(t-.5)*.17).applyQuaternion(q).add(center));
      if(dir<0)wrap.reverse();
      const prev=tail;
      points.push(...path(11,t=>prev.clone().lerp(wrap[0],t).add(V(0,.072*Math.sin(t*Math.PI),-.092*Math.sin(t*Math.PI)))).slice(0,-1),...wrap);
      tail=wrap.at(-1);
      for(let m=0;m<8;m++){
        const p=ring(m*tau/4,.083,m<4?-.058:.058).applyQuaternion(q).add(center);
        a.bead(p,.102,[0xa76989,0xb68398,0x836699,0xc5827f][m%4],2)
      }
    }
    guides.push(points);
    a.tube(points,.032,j===0?0x9bacc3:0x9588ab,1,6)
  }
  a.finish();
  group.userData.fibers=[dna,...guides];
  return zoom=>{
    const opacity=1-T.MathUtils.smoothstep(zoom,.65,1.42);
    outer.visible=opacity>.01;
    for(const o of outer.children)o.material.uniforms.opacity.value=opacity
  }
}

export function chromosome(a){
  const {range,bead,ball,tube}=a;
  for(const sign of [-1,1]){
    const axis=y=>V(sign*(.114+.31*(1-Math.exp(-4*Math.abs(y-.13)))+.032*Math.sin(7*y)),y,.09*Math.sin(4*y+sign));
    for(let j=0;j<10;j++){
      const points=path(141,t=>{
        const y=t*1.64-.82,angle=t*53+j*2.4,r=(.111+.034*Math.cos(t*40+j))*(1-.5*Math.exp(-80*(y-.13)**2));
        return axis(y).add(V(r*Math.cos(angle),.05*Math.cos(3*angle),r*Math.sin(angle)));
      });
      tube(points,.025,sign===1?0xab89bd:0xc986a5,1);
      for(const p of points)bead(p.clone().add(ball(.038)),range(.023,.055),sign===1?0xb58ac2:0xc27e9f,1);
    }
    bead(V(sign*.093,.13,0),V(.132,.081,.112),0x9a698d,1);
    for(let i=0;i<14;i++)bead(V(sign*.276,.13,0).add(ball(.087)),.043,0xf3be79,2);
  }
}
