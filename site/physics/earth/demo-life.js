import * as T from '../../engine/three.module.min.js';
import {pigment,rand} from './demo-optics.js';
import folded from './channel-mesh.js';

const {sin,cos,PI}=Math, tau=2*PI;
const v=(...a)=>new T.Vector3(...a);
const sphere=new T.SphereGeometry(1,32,22);
const tiny=new T.IcosahedronGeometry(1,1);
function add(parent,geo,mat,center=v(),size=v(1,1,1)){
  const obj=new T.Mesh(geo,mat);
  obj.position.copy(center);obj.scale.copy(size);parent.add(obj);
  return obj;
}
function scatter(parent,geo,mat,points){
  const cloud=new T.InstancedMesh(geo,mat,points.length);
  const x=new T.Object3D();
  points.forEach(([p,s,angle=0,flip=0],i)=>{
    x.position.copy(p);x.scale.setScalar(s);x.rotation.set(flip,0,angle,'ZXY');
    x.updateMatrix();cloud.setMatrixAt(i,x.matrix);
  });
  parent.add(cloud);
  return cloud;
}
function tube(points,r,steps=24,sides=7){
  return new T.TubeGeometry(new T.CatmullRomCurve3(points),steps,r,sides,false);
}
function organic(detail=1,rough=.05){
  const g=new T.SphereGeometry(1,detail*32,detail*20);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const r=1+rough*(.6*sin(x*5+y*3)*cos(z*6-y*3)+.36*sin(y*13-z*3)*sin(x*9)+.22*cos(25*z+13*x)*cos(y*19)+.13*sin(z*53+x*45)*cos(y*41));
    p.setXYZ(i,r*x,r*y,r*z);
  }
  g.computeVertexNormals();return g;
}

// Closed flattened cisternae around the nucleus. The ribosomes share the same surface.
function cisterna(parent,mat,r,a0,length,wide,z,tilt,beads){
  const pt=(u,a)=>{
    const t=a0+u*length;
    const wave=sin(5*t+tilt)*.064+.052*sin(11*t+sin(tilt));
    const h=Math.pow(Math.max(0,sin(u*PI)),.22);
    const d=r+wave+.068*cos(a)*h+.14*sin(2*t+a*.4)*sin(a);
    return v(d*cos(t),d*sin(t),z+wide*h*sin(a)+.21*cos(3*t+tilt)+.19*sin(t));
  };
  const pos=[],idx=[],rows=20;
  for(let i=0;i<=76;i++){
    for(let j=0;j<=rows;j++){
      pos.push(...pt(i/76,tau*j/rows).toArray());
      const k=i*(rows+1)+j;
      if(j* i>0)idx.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(idx);geo.computeVertexNormals();add(parent,geo,mat);
  if(beads)for(let k=0;k<110;k++)beads.push([pt(rand(),rand()*tau),.026+rand()*.015]);
}

function mitochondrion(){
  const m=new T.Group();
  const peel=pigment(0xff9a62,8,.42,{VEIL:1});
  const body=organic(1,.053);
  const coords=body.attributes.position;
  for(let i=0;i<coords.count;i++){
    const x=coords.getX(i);
    coords.setXYZ(i,x,coords.getY(i)*.44+.26*x*x,coords.getZ(i)*.41);
  }
  body.computeVertexNormals();
  add(m,body,pigment(0xb24b34,7,1,{REAR:1}));
  add(m,body,peel).renderOrder=3;
  const fold=pigment(0xffbf82,10);
  for(let i=-4;i<=4;i++){
    const x=i*.193,s=Math.sqrt(1-x*x);
    const sign=i%2?-1:1;
    const path=[];
    for(let k=0;k<=18;k++){
      const a=PI*k/18;
      path.push(v(x-.084*cos(a)+.036*sin(a*3),.25*x*x+sign*s*(.31-.53*Math.pow(sin(a),.58)),.16*s+.03*cos(2*a)));
    }
    add(m,tube(path,.042,22),fold);
  }
  return m;
}

export function cellWorld(){
  const scene=new T.Scene(),cell=new T.Group();scene.add(cell);
  const outer=organic(6,.055),sh=v(5.45,4.14,4.18);
  add(cell,outer,pigment(0x485479,3,1,{REAR:1}),v(),sh);
  const skin=add(cell,outer,pigment(0x839fc9,6,.185,{VEIL:1}),v(),sh);skin.renderOrder=10;

  const crowd=pigment(0x524469,2);
  for(let i=0;i<10;i++){
    const a=tau*i/10;
    const other=add(scene,organic(2,.13),crowd,v(11.9*cos(a),9.35*sin(a),-4.1-rand()*3),v(5.9,4.7,5.2));
    other.rotation.z=rand()-.5;
  }
  const centre=new T.Group();centre.position.set(-1.04,.24,.25);
  centre.rotation.set(.28,-.45,.12);cell.add(centre);
  const nuclear=organic(3,.055);
  add(centre,nuclear,pigment(0xe58a72,3,.63,{VEIL:1}),v(),v(2.07,1.92,1.97)).renderOrder=4;
  add(centre,nuclear,pigment(0x804261,6),v(.26,-.04,.8),v(.87,.75,.86));
  const strands=pigment(0x97495a,9);
  for(let i=0;i<40;i++){
    const a=tau*rand(),r=.7+rand()*.96;
    const curve=[];
    for(let k=0;k<17;k++){
      const t=a+.037*k,d=r+.11*sin(k*.86+a*4);
      curve.push(v(d*cos(t),d*sin(t),Math.sqrt(3.38-d*d)*(.81+.06*rand())));
    }
    add(centre,tube(curve,.018,22,4),strands);
  }
  const er=pigment(0xac93b5,8,1,{SHEET:1}),beads=[];
  for(let j=0;j<6;j++){
    const r=2.19+j*.205;
    cisterna(centre,er,r,.7+.1*j,2.52-.125*j,1.28-j*.055,.47-.12*j,.34*j,beads);
    cisterna(centre,er,r,3.54+.15*j,2.21-.1*j,.99,.65-.16*j,.44*j,beads);
  }
  scatter(centre,tiny,pigment(0xffccb9,11),beads);
  const golgi=new T.Group();cell.add(golgi);golgi.position.set(1.7,.32,.6);
  golgi.rotation.set(.2,.52,-.24);
  const gold=pigment(0xe4a692,8,1,{SHEET:1});
  for(let j=0;j<6;j++)cisterna(golgi,gold,.78+j*.175,-1.13+.045*j,2.37-.07*j,.62,.34-.06*j,.28*j);
  const mito=mitochondrion();
  const placements=[[1.03,-1.68,2.11,-.37,1.08],[1.42,2.23,1.04,.41,.88],
    [-3.88,-1.04,1.15,-1.12,.73],[3.77,-.98,1.32,1.04,.83],[-2.8,2.64,.15,.57,.72],
    [.24,-2.14,-2.38,.35,.86],[2.12,.94,-2.36,2.15,1],[-3.4,.15,-2.27,1.32,.84]];
  for(const [x,y,z,a,s] of placements){
    const body=mito.clone();body.position.set(x,y,z);body.rotation.set(.25*rand(),.21,a);
    body.scale.setScalar(s);cell.add(body);
  }
  const dust=[],bubbles=[];
  for(let i=0;i<4100;i++){
    const p=v(rand()*2-1,rand()*2-1,rand()*2-1);
    if(p.length()>.975)continue;
    p.multiply(sh);
    if(p.distanceTo(centre.position)<2.13)continue;
    if(i<195)bubbles.push([p,.06+rand()**3*.25]);
    else dust.push([p,.012+.032*rand()**3]);
  }
  scatter(cell,tiny,pigment(0xffd0ad,6,1,{FLOATING:1}),dust);
  scatter(cell,new T.SphereGeometry(1,15,12),pigment(0xe1bcd2,9,.57,{VEIL:1,FLOATING:1}),bubbles).renderOrder=5;
  const threads=pigment(0x9caede,5,.44);
  for(let i=0;i<44;i++){
    const a=rand()*tau;
    const curve=[];
    for(let j=0;j<=12;j++){
      const t=j*.078+a*7;
      curve.push(v(4.93*cos(t)*cos(a),3.75*sin(t),3.74*cos(t)*sin(a)));
    }
    add(cell,tube(curve,.01,24,4),threads);
  }
  return {scene,cell,skin};
}

function protein(){
  const bytes=Uint8Array.from(atob(folded),c=>c.charCodeAt(0));
  const data=new DataView(bytes.buffer),count=data.getUint32(0,true);
  const pos=[],ao=[];
  for(let i=0;i<count;i++){
    const j=i*8+8;
    for(let k=0;k<6;k+=2)pos.push(data.getInt16(j+k,true)/4096);
    ao.push(bytes[j+6]/255);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('ao',new T.Float32BufferAttribute(ao,1));
  g.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer,8+count*8),1));
  g.computeVertexNormals();
  const group=new T.Group();
  const m=pigment(0xf0906a,5,1,{PROTEIN:1});
  for(let i=0;i<5;i++){
    const sub=add(group,g,m);
    sub.scale.z=1+.036*sin(i*7);sub.rotation.z=tau*i/5;
  }
  return group;
}

export function membraneWorld(){
  const scene=new T.Scene();
  scene.add(protein());
  const near=[],far=[],chains=[],tails=[];
  for(let j=-38;j<=38;j++){
    for(let i=-36;i<=36;i++){
      const x=(i+.5*(j&1))*.824+rand()*.13,y=j*.72+rand()*.13;
      const r=Math.hypot(x,y);
      if(r<3.19||r>28)continue;
      for(const sign of [1,-1]){
        const a=tau*rand();
        const p=v(x+rand()*.09,y+rand()*.09,sign*(2+.16*rand()));
        const item=[p,.374+.056*rand(),a,sign<0?PI:0];
        (r<12?near:far).push(item);
        if(r<12){
          tails.push([p,1,a,item[3]]);
          if(sign>0&&rand()<.034&&r>4.65)chains.push([p,.6+rand()*.55,a]);
        }
      }
    }
  }
  const head=pigment(0xa092ba,5,1,{LIPID:1});
  const pearl=new T.IcosahedronGeometry(1,1),p=pearl.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const r=1+.096*sin(5*x+3*z)*cos(y*5);
    p.setXYZ(i,x*r,y*r,z*r*.95);
  }
  scatter(scene,pearl,head,near);
  scatter(scene,new T.IcosahedronGeometry(1,0),head,far);
  const tailMat=pigment(0x7787b5,6,1,{LIPID:1,TAIL:1});
  const strands=[];
  for(const s of [-1,1]){
    const path=[v(0,0,0),v(.18*s,.02,-.46),v(.19*s,-.06,-.88),v(.175*s,.11*s,-1.46),v(.16*s,.06,-1.99)];
    strands.push(scatter(scene,tube(path,.135,9,6),tailMat,tails));
  }
  // Branched oligosaccharides on the extracellular face only.
  const sugar=pigment(0xe8a38e,6,1,{LIPID:1});
  const buds=[];
  for(const arm of [
    [v(0,0,.24),v(.12,0,.87),v(.45,.16,1.34),v(.19,.35,1.96),v(.43,.5,2.44)],
    [v(.45,.16,1.34),v(.96,0,1.63),v(1.15,.1,2.03)],
    [v(.19,.35,1.96),v(-.22,.55,2.21)]
  ]){
    scatter(scene,tube(arm,.059,10,5),sugar,chains);
    for(const [p,s,a] of chains)for(const pt of arm.slice(1)){
      buds.push([pt.clone().applyAxisAngle(v(0,0,1),a).multiplyScalar(s).add(p),s*.139,a]);
    }
  }
  scatter(scene,tiny,sugar,buds);
  return {scene,strands};
}
