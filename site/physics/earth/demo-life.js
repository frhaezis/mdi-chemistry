import * as T from '../../engine/three.module.min.js';
import {tissue} from './demo-tissue.js';
import {pigment,sequence,immersion} from './demo-optics.js';
import folded from './channel-mesh.js';

const {sin,cos,PI}=Math, tau=2*PI;
const v=(...a)=>new T.Vector3(...a);
const rand=sequence(709);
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
function cisterna(parent,mat,r,a0,length,wide,z,tilt){
  const pt=(u,a)=>{
    const t=a0+u*length;
    const wave=sin(5*t+tilt)*.064+.052*sin(11*t+sin(tilt));
    const h=Math.pow(Math.max(0,sin(u*PI)),.22);
    const d=r+wave+.068*cos(a)*h+.14*sin(2*t+a*.4)*sin(a);
    return v(d*cos(t),d*sin(t),z+wide*h*sin(a)+.21*cos(3*t+tilt)+.19*sin(t));
  };
  ribbon(parent,mat,pt);
}

// Sample both sides of each flattened sac from a single closed cross section.
function ribbon(parent,mat,pt,steps=76,rows=20){
  const pos=[],idx=[];
  for(let i=0;i<=steps;i++){
    for(let j=0;j<=rows;j++){
      pos.push(...pt(i/steps,tau*j/rows).toArray());
      const k=i*(rows+1)+j;
      if(j&&i)idx.push(k-rows-2,k-1,k,k-rows-2,k,k-rows-1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(idx);geo.computeVertexNormals();add(parent,geo,mat);
}

function mitochondrion(){
  const m=new T.Group();
  const peel=pigment(0x9c5030,9,.59,{VEIL:1});
  const body=organic(1,.053);
  const coords=body.attributes.position;
  for(let i=0;i<coords.count;i++){
    const x=coords.getX(i);
    coords.setXYZ(i,x,coords.getY(i)*.33+.09*x*x,coords.getZ(i)*.33);
  }
  body.computeVertexNormals();
  add(m,body,pigment(0x77331c,7,1,{REAR:1}));
  add(m,body,peel).renderOrder=3;
  // Lamellar folds turn back into the inner envelope at varying depths.
  const fold=pigment(0xe38a57,12,1,{SHEET:1});
  for(let i=-5;i<=5;i++){
    const x=i*.157,span=Math.sqrt(1-x*x);
    const sign=i%2?-1:1;
    ribbon(m,fold,(u,a)=>{
      const phi=(u-.5)*PI;
      const h=sin(PI*u);
      const bend=.45+.075*sin(i*3.6);
      return v(x+.043*cos(a)*h+.031*cos(phi*4+i),
        .09*x*x+sign*span*h*(.29-bend*(sin(a)+1.)*.5),
        span*.273*sin(phi));
    },16,10);
  }
  return m;
}

// Rough ER follows the lower hemisphere of the nucleus before curling back.
function reticulum(cell){
  const mat=pigment(0xa3698b,11,1,{SHEET:1}),beads=[];
  for(let i=0;i<5;i++){
    const sheet=(u,a)=>{
      const x=-3.48+u*(4.79+.28*sin(i*1.7))+.22*cos(i);
      const taper=Math.pow(Math.max(0,sin(u*PI)),.4);
      const wave=sin(x*4+i*.78)*.075+cos(6*x-i*.3)*.033;
      const y=.184*x+.14+.213*sin(x*1.29+.5)+wave+i*.19-.41;
      const z=2.19+.23*cos(x*1.94+i*.6)-.124*(x+1.25)**2;
      const across=.63*sin(a)*taper;
      return v(x,y+across*.42+.054*taper*cos(a)+.068*sin(across*6+x*3),
        z+across+.1*i+.087*cos(a)*taper);
    };
    ribbon(cell,mat,sheet);
    for(let k=0;k<485;k++){
      const point=sheet(rand(),rand()*tau);
      beads.push([point,.012+rand()*.019]);
    }
  }
  scatter(cell,tiny,pigment(0xc493a0,10),beads);
}

export function cellWorld(){
  const scene=new T.Scene(),cell=new T.Group();scene.add(cell);
  const contents=new T.Scene(),inside=new T.Group();contents.add(inside);
  contents.background=new T.Color(0x05060a);
  const coat=tissue();
  const outer=organic(6,.021),sh=v(5.58,3.54,3.96);
  const skin=add(cell,outer,coat.shell,v(),sh);

  // Stagger the tissue in depth, including two out-of-focus foreground cells.
  const adjacent=organic(3,.038);
  for(const [x,y,z,angle] of [
    [-6.34,2.64,.01,.26],[.4,6.31,-3,-.14],[7.66,2.72,-1.75,.64],
    [8,-2,-4,-.3],[-7,-3.7,-3.9,-.15],[.4,-6.42,-3.3,.27],
    [6.1,-3.93,2.65,.47],[-5.94,-5.2,2.35,-.29],
    [4.1,10.7,1.3,.2],[-4.5,10.2,0,-.1],[1,-10.8,1,.28]
  ]){
    const neighbour=add(scene,adjacent,coat.neighbour,v(x,y,z),v(5.38,3.46,3.71));
    neighbour.rotation.z=angle;
  }
  const centre=new T.Group();centre.position.set(-1.06,.77,.46);
  centre.rotation.set(.28,-.45,.12);inside.add(centre);
  const nuclear=organic(3,.034);
  const shape=v(1.87,1.61,1.69);
  add(centre,nuclear,pigment(0x854458,7,1,{REAR:1}),v(),shape);
  const nucleus=add(centre,nuclear,pigment(0x945569,9,.81,{VEIL:1}),v(),shape);
  nucleus.material.depthWrite=true;nucleus.renderOrder=4;
  add(centre,nuclear,pigment(0x633350,6),v(.26,-.04,.8),v(.65,.61,.62));
  reticulum(inside);
  const er=pigment(0x735277,9,1,{SHEET:1});
  for(let j=0;j<4;j++)cisterna(centre,er,1.94+j*.168,.54+.076*j,2.5-.11*j,.8,-.52,.36*j);
  const golgi=new T.Group();inside.add(golgi);golgi.position.set(1.76,.18,-.21);
  golgi.rotation.set(.28,.78,-1.05);
  const gold=pigment(0xb87866,8,1,{SHEET:1});
  for(let j=0;j<5;j++)cisterna(golgi,gold,.78+j*.175,-1.13+.045*j,2.37-.07*j,.62,.34-.06*j,.28*j);
  const mito=mitochondrion();
  const placements=[[.14,-1.32,2.45,.145,1.33],[2.43,.67,1.06,.45,.76],
    [-3.88,-.75,-.16,-1.12,.73],[3.77,-.98,-.32,1.04,.83],[-2.65,2.31,-.15,.57,.72],
    [.24,-2.14,-2.38,.35,.86],[2.12,.94,-2.36,2.15,1],[-3.4,.15,-2.27,1.32,.84]];
  for(const [x,y,z,a,s] of placements){
    const body=mito.clone();body.position.set(x,y,z);body.rotation.set(.25*rand(),.105,a);
    body.scale.setScalar(s);inside.add(body);
  }
  const dust=[],bubbles=[];
  for(let i=0;i<5800;i++){
    const p=v(rand()*2-1,rand()*2-1,rand()*2-1);
    if(p.length()>.932)continue;
    p.multiply(sh);
    if(p.distanceTo(centre.position)<1.9)continue;
    if(i<110)bubbles.push([p,.04+rand()**3*.165]);
    else dust.push([p,.009+.019*rand()**3]);
  }
  scatter(inside,tiny,pigment(0xb38070,6,.41,{FLOATING:1}),dust);
  scatter(inside,new T.SphereGeometry(1,13,9),pigment(0xb38889,9,.33,{VEIL:1,FLOATING:1}),bubbles).renderOrder=5;
  const threads=pigment(0xd0a47b,8,.57);
  for(let i=0;i<58;i++){
    const a=rand()*tau,curve=[],bend=rand()-.5;
    for(let j=0;j<=12;j++){
      const t=j*.09+a*8;
      curve.push(v(4.62*cos(t)*cos(a),2.88*sin(t)+bend*.21*sin(7*t),3.29*cos(t)*sin(a)));
    }
    add(inside,tube(curve,.01,24,4),threads);
  }
  // Almost parallel bundles with small deviations follow the cell cortex.
  const cables=pigment(0xcb997d,10,.48);
  for(let i=0;i<42;i++){
    const a=rand()*tau,offset=rand()*1.9-.94;
    const curve=[];
    for(let j=0;j<=18;j++){
      const x=j/12-.77;
      const y=offset+.11*sin(x*5+a*3)+.19*x;
      const r=Math.sqrt(Math.max(.01,1-x*x-y*y));
      if(x*x+y*y<.96)curve.push(v(x*5.25,3.39*(y*cos(a)-r*sin(a)),3.79*(y*sin(a)+r*cos(a))));
    }
    if(curve.length>3)add(inside,tube(curve,.013,24,4),cables);
  }
  // Small clusters attached to the exterior break up the silhouette.
  const surfacePoints=[],positions=outer.attributes.position;
  for(let i=0;i<920;i++){
    const n=Math.floor(rand()*positions.count);
    const p=v().fromBufferAttribute(positions,n);
    if(rand()>Math.sqrt(1-Math.min(1,p.y*p.y)))continue;
    p.multiply(sh);
    for(let j=0;j<3;j++){
      const offset=v(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(.069);
      surfacePoints.push([p.clone().add(offset),.017+rand()*.028]);
    }
  }
  const buds=scatter(cell,new T.IcosahedronGeometry(1,0),pigment(0xaf8693,16,.42),surfacePoints);
  // Fine cortical filaments, tangent to the envelope beneath the membrane.
  const fibrils=pigment(0xcd9971,10,.37);
  for(let i=0;i<34;i++){
    const path=[],phase=rand()*tau;
    for(let j=0;j<=18;j++){
      const x=j*.035-.166;
      const y=-.64+i*.006+.31*x+.052*sin(6*x+phase)+.021*sin(14*x+phase);
      const z=Math.sqrt(1-x*x-y*y);
      path.push(v(x,y,z).multiply(sh).multiplyScalar(.889+.061*sin(phase)));
    }
    add(inside,tube(path,.009,25,4),fibrils);
  }
  function prepare(renderer,camera){
    buds.material.uniforms.base.value=.42*(1-T.MathUtils.smoothstep(immersion.value,.10,.245));
    inside.quaternion.copy(cell.quaternion);
    coat.render(renderer,contents,camera);
  }
  return {scene,cell,skin,prepare};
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
  // Preserve the approved molecular arrangement independently of the wider shot.
  const rand=sequence(1891255945);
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
