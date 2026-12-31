import {lipolysis,tonoplast} from './stores.js';
import {carboxysome} from './carboxysome.js';
import {activeStructure,wall} from './microstructure.js';
import {ribosome} from './ribosome-model.js';
import * as T from '../../engine/three.module.min.js';
import {thylakoids} from './mesophyll.js';
import {atelier,V,tau,path,ring} from './specimen-art.js';
import {nucleolus,pore,chromatin,chromatinField,chromosome} from './nuclear.js';
import {lamina,filament,centrosome,centriole,cytoskeleton,actin,microtubule,cilium} from './skeleton.js';

const coral=0xdf896a,gold=0xeebb77,teal=0x70c7c5,berry=0x9a5887;
const enzymes=[0xecad74,0xa1d3b6,0xe29b9c,0x9289c5];
function enzyme(a,p,r,color,layer=2){
  a.bead(p,r,color,layer,null,0,.005);
  a.bead(p.clone().addScaledVector(a.direction(),r),r*.69,color,layer,null,0,.005);
}

// Leave a pocket in the foreground for the reaction being followed.
// Distribute the other enzymes around it, still inside the lumen.
function matrixSite(a,r){
  let p;
  do p=a.ball(r);while(p.z>.18&&Math.abs(p.y)<.49&&Math.abs(p.x)<.61);
  return p;
}

function lysosome(a){
  a.blob(V(),V(.98,.91,.94),0xcc7187,1,.053,3);
  // Membrane proteins, remnants of internal membranes and soluble hydrolases.
  for(let j=0;j<68;j++){
    const p=a.direction().multiply(V(.98,.91,.94));
    a.bead(p,.039,0xdc9480,1,null,4);
  }
  for(let i=0;i<32;i++){
    const c=a.ball(.56);
    const q=new T.Quaternion().setFromUnitVectors(V(0,0,1),a.direction());
    const r=a.range(.07,.22);
    for(let k=0;k<3;k++){
      a.tube(path(24,t=>ring(t*4.8+i,r+k*.025,.055*Math.cos(8*t+i)).applyQuaternion(q).add(c)),.016,
        i%2?0xa67995:0xb6b79c,2);
    }
  }
  for(let i=0;i<540;i++)enzyme(a,matrixSite(a,.808),a.range(.015,.043),a.pick(enzymes));
}

function peroxisome(a){
  a.blob(V(),V(.93,.93,.97),0x6bb9b0,1,.035,3);
  for(let i=0;i<340;i++){
    const p=matrixSite(a,.79),q=new T.Quaternion().setFromUnitVectors(V(0,0,1),a.direction());
    for(let j=0;j<4;j++){
      const v=ring(j*tau/4,.043,j%2?.014:-.014).applyQuaternion(q).add(p);
      a.bead(v,.037,j%2?0x9bd4b2:0x5ca7a7,2,null,0,.005);
    }
  }
  for(let i=0;i<540;i++)enzyme(a,matrixSite(a,.835),a.range(.014,.028),a.pick([gold,0x70b0aa,0xd3c58b]));
}

function endosome(a){
  // Stretch small patches of a closed wall into recycling tubules.
  const body=a.blob(V(),V(.56,.54,.56),0xa789c1,1,.045,2);
  const pts=body.geometry.attributes.position,p=V();
  const stems=path(6,t=>ring(t*5.73,1,.46*Math.sin(t*12)).normalize());
  for(let i=0;i<pts.count;i++){
    p.fromBufferAttribute(pts,i);
    const n=p.clone().normalize();
    stems.forEach((v,j)=>{
      const x=Math.max(0,1-n.distanceTo(v)/.32);
      if(!x)return;
      const t=x*x*(3-2*x);
      // Narrow neck and rounded distal cap on each tubular extension.
      const lateral=n.clone().addScaledVector(v,-n.dot(v));
      const d=1-x;
      const radius=.058*Math.min(1,d*4)+.11*Math.pow(d,6);
      if(lateral.length()>.0001)p.addScaledVector(lateral.normalize(),radius-.56*.32*d);
      p.addScaledVector(v,t*(.49+.12*Math.cos(j*2.7)));
      p.addScaledVector(V(-v.y,v.x,0),.14*Math.sin(t*4+j)*t);
    });
    pts.setXYZ(i,p.x,p.y,p.z);
  }
  body.geometry.computeVertexNormals();
  for(let i=0;i<260;i++)enzyme(a,a.ball(.45),a.range(.021,.04),a.pick(enzymes));
  for(const s of stems)for(let i=0;i<5;i++)a.bead(s.clone().multiplyScalar(.49+i*.019),.022,gold,2);
}

function multivesicular(a){
  a.blob(V(),V(.95,.91,.95),0x8795c4,1,.04,3);
  const placed=[];
  for(let i=0;i<1200&&placed.length<65;i++){
    const r=a.range(.066,.17),p=a.ball(.866-r);
    if(placed.some(([c,s])=>c.distanceTo(p)<s+r+.012))continue;
    placed.push([p,r]);
    a.blob(p,V(r,r,r),a.pick([0xbd88ae,0x86bcbf,0x77a4bb,0xbeb0c3]),2,.052);
  }
}

function autophagosome(a){
  a.blob(V(),V(.99,.9,.95),0x739bb9,1,.027,4);
  a.blob(V(),V(.9,.81,.86),0xd299ab,1,.025,3);
  for(let i=0;i<15;i++){
    const c=a.ball(.51);
    a.blob(c,V(.22,.14,.12),a.pick([berry,0xce966e,0x7f9cb4]),2,.24);
    a.tube(path(35,t=>V(.24*Math.cos(8*t+i),.16*Math.sin(13*t),.36*t-.18).add(c)),.017,teal,2);
  }
  for(let i=0;i<510;i++)a.bead(a.ball(.72),a.range(.011,.041),a.pick(enzymes),2);
}

function lipid(a){
  a.blob(V(),V(.95,.95,.95),0xd89853,1,.011,3);
  for(let j=0;j<48;j++){
    const u=a.direction(),v=a.direction().cross(u).normalize();
    for(let i=0;i<6;i++)a.bead(u.clone().addScaledVector(v,.04*i).setLength(.96),.031,0xbd796a,1,null,4);
  }
  for(let i=0;i<2250;i++){
    const p=a.ball(.846);
    a.bead(p,V(.043,.043,.083),a.pick([0xf2bc59,0xe69d47,0xf5cd89]),2,
      new T.Quaternion().setFromUnitVectors(V(0,1,0),a.direction()));
  }
}

function vesicle(a){
  a.blob(V(),V(.735,.735,.735),0xca8b80,2,.021,2);
  for(let j=0;j<98;j++)enzyme(a,a.ball(.62),a.range(.028,.057),gold);
  // Truncate each edge of the icosahedron at 1/3 and 2/3. Each junction
  // is shared by one pentagon and two hexagons in the coat.
  const pts=new T.IcosahedronGeometry(1,0).attributes.position;
  const edge=(u,v)=>u.clone().lerp(v,1/3).setLength(.94);
  function strut(p,q){
    a.tube(path(7,t=>p.clone().lerp(q,t).setLength(.94)),.024,0x84bccc,1,6,3);
  }
  for(let i=0;i<pts.count;i+=3){
    for(let j=0;j<3;j++){
      const [u,v,w]=[0,1,2].map(k=>V().fromBufferAttribute(pts,i+(j+k)%3));
      const p=edge(u,v);
      a.bead(p,.044,0xbbe3d3,1,null,3);
      strut(p,edge(u,w));
      if(u.x+u.y*2+u.z*3>v.x+v.y*2+v.z*3)strut(p,edge(v,u));
    }
  }
}

function proteasome(a){
  const q=new T.Quaternion().setFromEuler(new T.Euler(1.15,.42,0));
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.177;
    for(let j=0;j<7;j++){
      const phi=j*tau/7+.24*(i%2);
      const p=ring(phi,.218,z).applyQuaternion(q);
      a.blob(p,V(.108,.113,.119),i===0||i===3?0x77b6c4:0xd08d79,2,.18);
    }
  }
  for(const sign of [-1,1]){
    for(let j=0;j<6;j++){
      const phi=j*tau/6;
      a.blob(ring(phi,.21,sign*.482).applyQuaternion(q),V(.119,.132,.148),0xa187b1,1,.2);
    }
    for(let i=0;i<19;i++){
      const p=ring(i*2.4,.15+.19*Math.sin(i*.48),sign*a.range(.605,.85)).applyQuaternion(q);
      a.blob(p,V(.131,.122,.11),a.pick([berry,0xb783a7,0xdd9c89]),1,.22);
    }
  }
}

// Same discs, lamellae, envelope axes and unit conversion as in mesophyll.
function chloroplast(a,group){
 a.blob(V(),V(1,.625,.42),0xa2d88d,1,.022,5);
 a.blob(V(),V(.985,.61,.406),0x6bb467,1,.017,4);
 a.mesh(thylakoids(false).scale(.5,.5,.5),0x73ac4e,2,1).userData.leaflet=true;
 const reserves=[];
 for(let i=0;i<3;i++){
  const t=2.1*i;
  const centre=V(.34*Math.cos(t),.18*Math.sin(t),i===1?-.216:.216);
  reserves.push([centre,V(.11,.07,.047)]);
  a.blob(centre,reserves[i][1],0xffedb5,2,.05,2)
 }
 for(let i=0;i<44;i++){
  const theta=a.range(0,tau),r=a.range(.53,.86);
  const centre=V(.87*r*Math.cos(theta),.55*r*Math.sin(theta),a.range(.13,.185)*(i%2?1:-1)),size=a.range(.01,.027);
  reserves.push([centre,V(size,size,size)]);
  a.bead(centre,size,0xf1ba57,2,null,2)
 }
 // In this model 1 unit = 2 µm. A 23 nm plastid ribosome has the same
 // dimensions as the two-lobed 70S model of the cyanobacterium. Place
 // whole pairs clear of the thylakoid stacks and storage granules.
 const mat=a.paint(0xffffff,2,1,0);
 mat.side=T.FrontSide;
 mat.defines={PLASTID_RIBOSOMES:1};
 mat.uniforms.highlightRibosomes={value:false};
 const pairs=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),mat,440*2);
 pairs.userData.ribosomes=true;
 pairs.renderOrder=2;
 const centres=[],m=new T.Matrix4(),d=V();
 const large=new T.Color(.94,.58,.49),small=new T.Color(.50,.83,.85);
 for(let i=0;i<440;i++){
  const p=a.ball(.92).multiply(V(1,.61,.406));
  if(Math.abs(p.z)<.17||centres.some(c=>c.distanceToSquared(p)<.00015))continue;
  if(reserves.some(([c,s])=>{
   d.subVectors(p,c);
   return (d.x/(s.x+.007))**2+(d.y/(s.y+.007))**2+(d.z/(s.z+.007))**2<1
  }))continue;
  const k=2*centres.length,axis=a.direction();
  centres.push(p);
  pairs.setMatrixAt(k,m.makeScale(.004,.004,.004).setPosition(d.copy(p).addScaledVector(axis,.00225)));
  pairs.setMatrixAt(k+1,m.makeScale(.003,.003,.003).setPosition(d.copy(p).addScaledVector(axis,-.00225)));
  pairs.setColorAt(k,large);pairs.setColorAt(k+1,small)
 }
 pairs.count=2*centres.length;
 group.add(pairs)
}
function nucleoid(a){
 // Closed DNA contour, plectonemic domains and bound proteins. There
 // is deliberately no sphere or other nuclear envelope in this scene.
 const points=[];
 for(let i=0;i<1240;i++){
  const t=tau*i/1240,b=t+.174*Math.sin(5*t);
  const twist=19*t+.48*Math.cos(9*t);
  const p=V(.74*Math.cos(t)+.115*Math.sin(59*t)+.06*Math.cos(9*b),
    .267*Math.cos(twist)+.168*Math.cos(2*b)+.146*Math.cos(76*t)+.114*Math.sin(16*b),
    .19*Math.sin(twist)+.181*Math.sin(t)+.118*Math.sin(76*t)+.063*Math.sin(12*b));
  points.push(p);
  if(i%11===1){
   a.bead(p,.03,0x82c9bb,2);a.bead(p.clone().add(V(.026,-.013,.028)),.027,0x5ca7ac,2)
  }
 }
 a.tube(points,.014,0xd497bc,1,7,0,true)
}
function vacuole(a,profile){
 const axes=V(1.05,.78,.70);
 // In the leaf the cytoplasmic pocket at the nucleus belongs to the
 // tonoplast itself. Preserve its indentation and orient transporters by
 // the real surface normals. The source remains in the cell untouched.
 const {shape,radius}=profile??{};
 let positions,normals;
 if(shape){
  const g=shape.clone().scale(1/radius,1/radius,1/radius);
  positions=g.attributes.position;normals=g.attributes.normal;
  a.mesh(g,0x77bcc4,1,5)
 }else a.blob(V(),axes,0x77bcc4,1,.063,5);
 function point(){
  if(!positions)return {p:a.direction().multiply(axes)};
  const i=Math.floor(a.random()*positions.count);
  return {p:V().fromBufferAttribute(positions,i),normal:V().fromBufferAttribute(normals,i).normalize()}
 }
 function inside(){
  const {p}=point();
  return p.multiplyScalar(.84*Math.cbrt(a.random()))
 }
 const channels=[];
 for(let i=0;i<60;i++){
  const {p,normal}=point();
  const axis=normal??p.clone().normalize();
  channels.push({p,normal:axis});
  a.bead(p,V(.029,.026,.057),0xd6a969,1,
   new T.Quaternion().setFromUnitVectors(V(0,0,1),axis),6)
 }
 for(let i=0;i<590;i++)a.bead(inside(),a.range(.006,.016),a.pick([0xa9dfe2,0x65b3b0,0xb6bfe7]),2,null,0,.028);
 for(let i=0;i<24;i++)enzyme(a,inside().multiplyScalar(.89),.036,0xce856c);
 return tonoplast(channels)
}
function thylakoid(a){
 for(let j=0;j<3;j++){
  const y=(j-1)*.39;
  a.blob(V(0,y,0),V(1.02,.083,.614),0x6bb78c,1,.022,2).userData.leaflet=true;
  for(let i=0;i<26;i++){
   const phi=i*2.39996323,r=Math.sqrt(i/26)*.82;
   const center=V(r*Math.cos(phi),y+.083*Math.sqrt(1-r*r),r*Math.sin(phi)*.58);
   for(let l=0;l<5;l++){
    const t=Math.PI*l/4;
    for(let k=1;k<=3;k++){
     const p=center.clone().add(V(.037*k*Math.cos(t),.042*k*Math.sin(t)+.036,0));
     a.bead(p,V(.024,.024,.044),k===3?0xba799e:0x8173bd,2,null,0,0,1)
    }
   }
  }
 }
}
const makers={carboxysome,nucleoid,vacuole,thylakoid,smallribosome:a=>ribosome(a,true),filament,lamina,nucleolus:a=>nucleolus(a,V(),.98,true),pore,chromatin,chromosome,
  centrosome,centriole,cytoskeleton,microtubule,actin,cilium,lysosome,peroxisome,
  endosome,multivesicular,autophagosome,vesicle,lipid,ribosome:a=>ribosome(a,false),proteasome};
export function buildSpecimen(id,group,uniforms,profile){
  const art=atelier(group,uniforms);
  if(['plasmid','flagellum','archaellum'].includes(id)||id.endsWith('wall')){
    const cycle=id.endsWith('wall')?wall(id,art):activeStructure(id,art,group,uniforms);
    art.finish();
    return {cycle}
  }
  const data=id==='chloroplast'?chloroplast(art,group):makers[id](art,profile);
  art.finish();
  if(id==='carboxysome'||id==='vacuole')return {cycle:data};
  if(id==='lipid')return {cycle:lipolysis};
  if(id==='chromatin')return {context:chromatinField(group,uniforms,data)};
  return {};
}
