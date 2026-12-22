import {Vector3} from '../../engine/three.module.min.js';
import {sequence} from './optics.js';

const v=(...p)=>new Vector3(...p);
const tau=Math.PI*2;

// The mesh normals point out of the matrix. On flat cristae the outward
// normal points roughly along the mitochondrial axis. On the curved rim
// it turns through 90 degrees. Each pair of rotors straddles the crest.
// The axes diverge into the matrix, with ~28 nm between the two heads.
export function cristaSites(geometry){
 const {position,normal,detail}=geometry.attributes;
 const sites=[],occupied=new Map(),rand=sequence(7627),p=v(),n=v();
 function index(x,y,z){return (x*1024+y)*1024+z}
 function free(r){
  const x=Math.floor(p.x*24),y=Math.floor(p.y*24),z=Math.floor(p.z*24);
  for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++)for(let k=z-1;k<=z+1;k++){
   const others=occupied.get(index(i,j,k));
   if(others)for(const item of others)if(item.p.distanceToSquared(p)<(item.r+r)**2)return false
  }
  const key=index(x,y,z);
  if(!occupied.has(key))occupied.set(key,[]);
  occupied.get(key).push({p:p.clone(),r});
  return true
 }
 for(const rim of [true,false]){
  for(let i=0;i<position.count;i++){
   if(detail.getX(i)<.72)continue;
   n.fromBufferAttribute(normal,i);
   if(rim?Math.abs(n.x)>.26:Math.abs(n.x)<.85||rand()>.21)continue;
   p.fromBufferAttribute(position,i);
   if(!free(rim?.0083:.0195))continue;
   if(rim){
    for(const side of [1,-1]){
     sites.push({p:p.clone(),n:n.clone(),i,id:'synthase',side,angle:0})
    }
   }else{
    const id=['complex1','complex2','complex3','complex4'][Math.floor(4*rand())];
    sites.push({p:p.clone(),n:n.clone(),i,id,angle:tau*rand()})
   }
  }
 }
 return sites
}

// A relative view of thylakoid protein distributions. PSI and the large
// catalytic head of ATP synthase cannot fit in appressed grana gaps.
// Only the ends of the stack expose their whole face to the stroma.
export function granumSites(grana){
 const sites=[],rand=sequence(4811);
 for(const layers of grana){
  for(const [i,layer] of layers.entries()){
   const {x,y,z,r}=layer;
   for(const side of [1,-1]){
    const exposed=side===1?i===layers.length-1:i===0;
    const count=exposed?74:13;
    const start=rand()*tau;
    for(let j=0;j<count;j++){
     const a=start+j*2.39996323;
     const d=r*(exposed?.83*Math.sqrt((j+.2)/count):.76+.11*rand());
     const p=v(x+d*Math.cos(a),y+d*Math.sin(a),z+side*.00625).multiplyScalar(.5);
     const id=rand()<.16?'b6f':!exposed?'ps2':rand()<.53?'ps1':'photosynthase';
     sites.push({p,n:v(0,0,-side),id,angle:tau*rand(),exposed})
    }
   }
  }
 }
 return sites
}

// The same spiral sites as the antennae and their energy pulses. These
// sacs are separate from chloroplast grana. Both sides face the cytosol.
export function cyanobacterialSites(){
 const sites=[];
 for(let row=0;row<3;row++){
  for(const side of [1,-1]){
   for(let j=0;j<26;j++){
    const a=j*2.39996323,r=Math.sqrt(j/26)*.82;
    const x=r*Math.cos(a),z=.58*r*Math.sin(a);
    const y=side*.083*Math.sqrt(1-r*r);
    const p=v(x,(row-1)*.39+y,z);
    const n=v(x/1.02**2,y/.083**2,z/.614**2).normalize().negate();
    const id=side===1?'ps2':['ps1','b6f','photosynthase'][j%3];
    sites.push({p,n,id,angle:a})
   }
  }
 }
 return sites
}
