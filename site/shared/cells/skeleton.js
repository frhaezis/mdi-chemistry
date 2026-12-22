import * as T from '../../engine/three.module.min.js';
import {V,tau,path,ring} from './specimen-art.js';
import {finish} from './assembly.js';

const aqua=[0x65b9c9,0x68a1bd,0x8dd3ca],gold=0xf5bd76;

// Nine sets of three microtubules around the hollow cylinder.
// Local z is the centriole axis. The distal appendages mark the mother.
function* barrel(a,center,q,s,mother,solo){
  const {bead,tube}=a;
  const local=p=>p.multiplyScalar(s).applyQuaternion(q).add(center);
  const height=solo?.88:.81;
  for(let i=0;i<9;i++){
    yield;
    const angle=tau*i/9;
    for(let j=0;j<3;j++){
      const radius=.372+(j-1)*.056,phi=angle+(j-1)*.193;
      const place=z=>local(ring(phi+.095*z,radius,z));
      const top=height-(j===2?.18:0);
      tube(path(25,t=>place(-height+(height+top)*t)),.049*s,aqua[j],1,12);
      for(const z of [-height,top]){
        tube(path(15,t=>local(ring(tau*t,.049,z).add(ring(phi+.095*z,radius)))),.009*s,0xabe3cd,1,5);
      }
      for(let j=0;j<12;j++){
        const z=-height+(height+top)*j/12;
        bead(place(z),.052*s,0x75b2c5,1);
      }
    }
    for(const z of [-.66,-.32,.08]){
      tube(path(9,t=>local(ring(angle+.1*z+t*tau/9,.32+.029*Math.cos(4*t),z))),s*.018,0xa283a4,solo?2:1);
    }
    if(mother){
      for(const z of [.48,.73]){
        const end=local(ring(angle+.25,z>.55?.67:.55,z+.07));
        tube([local(ring(angle,.42,z)),end],s*.037,gold,solo?2:1);
        bead(end,s*.063,0xd18a62,solo?2:1);
      }
    }
  }
}

export function centriole(a){
  finish(barrel(a,V(),new T.Quaternion().setFromEuler(new T.Euler(.87,.41,-.35)),1,true,true));
}

export function centrosome(a){
  finish(centrosomeParts(a));
}
export function* centrosomeParts(a){
  yield* barrel(a,V(-.19,.08,0),new T.Quaternion().setFromEuler(new T.Euler(1.16,.22,-.44)),.4,true,false);
  yield* barrel(a,V(.23,-.025,.08),new T.Quaternion().setFromEuler(new T.Euler(.04,1.51,.49)),.37,false,false);
  yield;
  for(let i=0;i<940;i++){
    const p=a.ball(.69);
    if(p.length()<.39)continue;
    a.bead(p,a.range(.006,.021),a.pick([0xca82a5,0xe29d89,0xeeae7d]),2);
  }
  for(let i=0;i<50;i++){
    const axis=a.direction(),shift=a.direction().multiplyScalar(a.range(.025,.16));
    const r=a.range(.89,1.23);
    const line=path(20,t=>axis.clone().multiplyScalar(.48+t*(r-.48)).addScaledVector(shift,t*t));
    a.tube(line,.012,a.pick(aqua),2);
    a.bead(line[0],.035,gold,2);
  }
}

export function microtubule(a){
  const orient=new T.Quaternion().setFromEuler(new T.Euler(.76,1.12,-.38));
  for(let j=0;j<13;j++){
    const ang=j*tau/13;
    for(let i=0;i<20;i++){
      const pos=ring(ang,.251,(i-9.5+3*(j/13-.46))*.092).applyQuaternion(orient);
      a.bead(pos,V(.073,.073,.06),i%2?0x68c6c3:0x6889bd,1+i%2,orient);
    }
  }
}

export function actin(a){
  for(let i=0;i<26;i++){
    const phi=2.90*i;
    const p=V((i-12.5)*.072,Math.cos(phi)*.057,Math.sin(phi)*.057);
    const q=new T.Quaternion().setFromEuler(new T.Euler(phi,.1,.51));
    a.bead(p,V(.066,.082,.08),i%2?0xf09e74:0xd06869,1+i%2,q);
    a.bead(p.clone().add(V(.026,.06,0).applyQuaternion(q)),.044,i%2?0xe18b66:0xbe5d68,1+i%2);
  }
}

export function cytoskeleton(a){
  for(let i=0;i<5;i++){
    const spine=path(56,t=>V(t*2.15-1.08,-.52+i*.23+.22*Math.sin(4*t+i*.83),.54*Math.cos(i*2)+.18*Math.cos(5*t+i)));
    a.tube(spine,.036,aqua[i%3],1,12);
    for(let j=1;j<spine.length;j+=2)a.bead(spine[j],.039,0x6bb2c4,1);
  }
  for(let i=0;i<15;i++){
    const c=a.ball(.65);
    const dir=a.direction();
    for(let k=0;k<3;k++){
      a.tube(path(95,t=>{
        const angle=t*50+tau*k/3;
        return c.clone().multiplyScalar(.65).addScaledVector(dir,1.52*(t-.5)).add(
          V(.14*Math.sin(t*7+i)+.012*Math.cos(angle),.17*Math.cos(t*9+i)+.012*Math.sin(angle),.12*Math.sin(9*t)));
      }),.009,0xc799c1,2,5);
    }
  }
  for(let j=0;j<15;j++){
    const c=a.ball(.72),axis=a.direction().setLength(.65);
    for(let i=-38;i<=38;i++){
      const phi=i*2.9;
      const p=c.clone().addScaledVector(axis,i/38).add(V(.01*Math.sin(phi),.01*Math.cos(phi),0));
      if(p.length()<1.12)a.bead(p,.018,i%2?0xf4a685:0xdc7572,2);
    }
  }
}

export function cilium(a){
  const q=new T.Quaternion().setFromEuler(new T.Euler(.37,.32,0));
  const wall=new T.CylinderGeometry(.76,.76,1.72,96,10,true);
  wall.rotateX(Math.PI/2);wall.applyQuaternion(q);
  a.mesh(wall,0x79b6ba,1,2);
  const place=(phi,r,z)=>ring(phi,r,z).applyQuaternion(q);
  for(let i=0;i<9;i++){
    const phi=i*tau/9;
    for(const k of [0,1]){
      const points=path(12,t=>place(phi+.21*k,.49+.055*k,t*1.72-.86));
      a.tube(points,.076,k?0x91d5cf:0x618eca,2,14);
    }
    for(let j=0;j<7;j++){
      const z=j*.245-.79;
      a.tube([place(phi,.47,z),place(phi,.21,z)],.016,0xe6a075,2);
      a.bead(place(phi,.21,z),.034,gold,2);
      a.tube(path(8,t=>place(phi-.35*t,.54+.053*Math.sin(t*3),z)),.026,0xd58293,2);
      a.bead(place(phi-.35,.54,z),.048,0xc97b9e,2);
    }
  }
  for(const phi of [0,Math.PI])a.tube([place(phi,.098,-.86),place(phi,.098,.86)],.069,gold,2,14);
}

// A length of rope-like intermediate filament. The stagger is illustrative.
export function filament(a){
  for(let i=0;i<8;i++){
    for(let j=0;j<4;j++){
      a.tube(path(140,t=>{
        const phi=t*6+i*tau/8,twist=t*33+j*tau/4;
        const y=.088*Math.sin(phi)+.023*Math.sin(twist);
        const z=.088*Math.cos(phi)+.023*Math.cos(twist);
        return V(2*t-1,y+.14*Math.sin(5*t),z+.12*Math.cos(4*t));
      }),.016,i%2?0xa38ccc:0xde9dba,1+i%2,5);
    }
  }
}

export function lamina(a){
  // A curved patch on the nucleoplasmic side, leaving openings for pore complexes.
  const surface=(x,y)=>V(x,y,-.28*(x*x+y*y));
  const ports=[[-.48,.21],[.42,.34],[.10,-.44]];
  for(let j=0;j<2;j++)for(let i=0;i<36;i++){
    const c=a.range(-.95,.95),angle=a.range(-.55,.55)+j*Math.PI/2;
    const points=path(96,t=>{
      const u=t*2-1,v=c+.042*Math.cos(13*t+i)+.022*Math.sin(t*21+i*4);
      const x=u*Math.cos(angle)-v*Math.sin(angle),y=v*Math.cos(angle)+u*Math.sin(angle);
      const p=surface(x,y);
      p.z+=.016*Math.sin(11*t+i)+j*.021;
      return p;
    });
    let segment=[];
    for(const p of [...points,null]){
      if(p&&Math.hypot(p.x,p.y)<1&&!ports.some(([x,y])=>Math.hypot(x-p.x,y-p.y)<.159))segment.push(p);
      else{
        if(segment.length>3)a.tube(segment,.009,j?0xbd87b6:0x9ca6d4,1,5);
        segment=[];
      }
    }
  }
  for(const [x,y] of ports){
    for(let j=0;j<8;j++){
      const p=ring(j*tau/8,.125).add(surface(x,y));
      p.z=surface(p.x,p.y).z;
      a.bead(p,.054,0xe9aa80,2);
    }
    a.tube(path(36,t=>surface(x+.17*Math.cos(t*tau),y+.17*Math.sin(t*tau))),.014,0xd78e88,2);
  }
}
