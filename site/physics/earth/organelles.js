import * as T from '../../engine/three.module.min.js';
import {atelier,V,tau,path,ring} from './specimen-art.js';
import {nucleolus,pore,chromatin,chromosome} from './nuclear.js';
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

function ribosome(a){
  // Irregular protein/RNA lobes on either side of the mRNA channel.
  function lobe(c,scale,layer){
    const upper=layer===1;
    a.blob(c,scale,upper?0x9a759d:0x4d95a2,layer,.16);
    for(let i=0;i<76;i++){
      const p=a.direction().multiply(scale).multiplyScalar(.91).add(c);
      const r=a.range(.068,.135);
      a.bead(p,V(r,r*.85,r*1.12),a.pick(upper?[0xa782b2,0xce94ab,0xb181a7]:[0x76bec6,0x83a9bf,0x55a7b3]),layer);
    }
    for(let i=0;i<11;i++){
      const u=a.direction(),v=u.clone().cross(a.direction()).normalize();
      a.tube(path(32,t=>u.clone().multiplyScalar(Math.cos(t*2)).addScaledVector(v,Math.sin(t*2))
        .multiplyScalar(1.05+.048*Math.sin(t*32+i)).multiply(scale).add(c)),.019,upper?0xf0b6aa:0x9adad6,layer);
    }
  }
  lobe(V(-.06,.31,-.06),V(.7,.44,.55),1);
  lobe(V(-.34,.59,.22),V(.23,.18,.2),1);
  lobe(V(.53,.28,.19),V(.16,.27,.15),1);
  lobe(V(-.12,-.36,.06),V(.55,.22,.35),2);
  lobe(V(.46,-.32,.08),V(.235,.26,.26),2);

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

const makers={membrane,filament,lamina,nucleolus:a=>nucleolus(a,V(),.98,true),pore,chromatin,chromosome,
  centrosome,centriole,cytoskeleton,microtubule,actin,cilium,lysosome,peroxisome,
  endosome,multivesicular,autophagosome,vesicle,lipid,ribosome,proteasome};
export function buildSpecimen(id,group,uniforms){
  const art=atelier(group,uniforms);
  makers[id](art);
  art.finish();
  return {};
}

function membrane(a){
  // Patch of two opposed leaflets, membrane proteins and extracellular glycans.
  const channels=[[-.37,-.07],[.42,.18]];
  for(let i=-9;i<=9;i++)for(let j=-6;j<=6;j++){
    const x=i*.101+a.range(-.009,.009),z=j*.102+a.range(-.009,.009);
    if(channels.some(([u,v])=>Math.hypot(x-u,z-v)<.237))continue;
    for(const side of [-1,1]){
      const head=V(x,side*.235+.025*Math.sin(x*5+z),z);
      a.bead(head,.049,a.pick([0xbd8db8,0xda9faa,0xdeacb9]),1);
      for(const sign of [-1,1]){
        a.tube([head.clone().add(V(sign*.02,0,0)),head.clone().add(V(.021*sign,-.11*side,.02)),
          head.clone().add(V(.02*sign+a.range(-.015,.015),-.22*side,0))],.014,0xd49d6e,1,4);
      }
    }
  }
  for(const [x,z] of channels){
    for(let j=0;j<7;j++){
      const angle=tau*j/7;
      const pos=V(x+.142*Math.cos(angle),0,z+.142*Math.sin(angle));
      a.blob(pos,V(.079,.34,.079),j%2?0x619ead:0x81b3c9,2,.075);
    }
  }
  for(let i=0;i<5;i++){
    const root=V(-.83+i*.373,.24,-.36);
    for(let j=1;j<=6;j++){
      const p=root.clone().add(V(.055*Math.sin(i+j*1.5),j*.063,.02*j));
      a.bead(p,.045,0x93d5ae,2);
      if(j===4||j===5)a.bead(p.clone().add(V(.073,.035,0)),.038,gold,2);
    }
  }
}
