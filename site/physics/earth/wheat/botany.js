import {T,mesh,random} from './geometry.js';
import {V} from './widgets.js';

// A ruled surface with continuous vertices, local pigment and longitudinal ribs.
export function surface(group,n,m,point,color=0xffffff,paint){
 const xyz=[],rgb=[],index=[],geometry=new T.BufferGeometry();
 for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
  const t=i/n,v=2*j/m-1,k=i*(m+1)+j;
  const p=point(t,v);
  xyz.push(p.x,p.y,p.z);
  if(paint)paint(t,v).toArray(rgb,3*k);
  if(i&&j)index.push(k-m-2,k-m-1,k,k-m-2,k,k-1)
 }
 geometry.setIndex(index);
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 if(paint)geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 geometry.computeVertexNormals();
 return mesh(group,geometry,color,1,{vertexColors:!!paint,shininess:13,specular:0x151d0f})
}
export function flagLeaf(parent){
 const rnd=random(631),gold=new T.Color(0xe4c432),lime=new T.Color(0x84a838),green=new T.Color(0x2e711c);
 const curve=(u,v)=>{
  const x=(u-.49)*15,y=v*1.14*(1.15-.39*u);
  return V(x,y+.27*x-.027*x*x,.32*Math.cos(u*6-.6)+.19*v*v-.14*v*Math.sin(6*u)+.033*Math.cos(v*37*Math.PI)+.042*Math.exp(-80*v*v))
 };
 const strip=surface(parent,90,132,curve,0xffffff,(u,v)=>{
  const color=green.clone().lerp(lime,.3+.2*Math.cos(v*14*Math.PI)+.11*rnd()+.29*u);
  color.lerp(gold,.11*Math.pow(.5+.5*Math.cos(v*37*Math.PI),5)+.22*Math.exp(-380*v*v)+.14*rnd());
  return color.multiplyScalar(.85+.16*rnd())
 });
 const colors=strip.geometry.attributes.color,base=colors.array.slice();
 const shadow=v=>{
  for(let i=0;i<colors.count;i++){
   const k=i*3;
   const x=strip.geometry.attributes.position.getX(i),y=strip.geometry.attributes.position.getY(i);
   const ratio=.18+.82*T.MathUtils.smoothstep(Math.abs((x+y*.6)-v),.87,1.26);
   colors.setXYZ(i,base[k]*ratio,base[k+1]*ratio,base[k+2]*(.15+ratio*.85))
  }
  colors.needsUpdate=true
 };
 return {strip,curve,shadow}
}

export function encounter(s,x,y,root){
 const ray=new T.Raycaster();
 ray.setFromCamera(new T.Vector2(2*x/innerWidth-1,1-2*y/innerHeight),s.camera);
 const items=[];root.traverseVisible(o=>{if(o.isMesh)items.push(o)});
 for(const hit of ray.intersectObjects(items,false)){
  for(let o=hit.object;o&&o!==root;o=o.parent)if(o.userData.part!=null)return o.userData.part
 }
}
export function cluster(parent,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
}
// Parallel veins and a keel catch the existing microscope lights. Each
// floret can open independently. All dimensions below are diagram units.
function scales(parent,seed){
 const randomFloat=random(seed);
 const skin=surface(parent,16,24,(t,v)=>{
  const profile=.19*Math.sin(Math.PI*(.074+.926*t))**.61*(1.36-.61*t);
  return V(v*profile,t*.98,profile*(.94-.96*v*v+.13*Math.exp(-32*v*v)+.031*Math.cos(23*v))+.14*t*t)
 },0xffffff,(t,v)=>{
  const band=.25+.11*Math.pow(.5+.5*Math.cos(v*23),4)+.24*t+.3*Math.abs(v)**6+.12*randomFloat();
  return new T.Color().setRGB(band,.94*band,.56*band)
 });
 skin.material.shininess=19;
 parent.remove(skin);
 return skin
}
function kernel(parent){
 const o=surface(parent,28,44,(t,v)=>{
  const a=v*Math.PI,f=Math.sin(.001+(Math.PI-.002)*t)**.54;
  const groove=.078*Math.exp(-a*a*52)*f;
  return V(.166*f*Math.sin(a),.73*t,.169*f*Math.cos(a)-groove)
 },0xffdda0,(t,v)=>new T.Color().setScalar(.74+.12*Math.cos(v*18+t*5)+.07*Math.sin(v*63)));
 parent.remove(o);return o
}
export function inflorescence(parent,{count=16,seed=96,slender=false,kernels=true}={}){
 const root=cluster(parent),units=[],heads=[],grains=[],bracts=[],straws=[];
 const rng=random(seed),template=scales(root,seed),grain=kernels?kernel(root):null;
 const axis=new T.CylinderGeometry(.065,.085,.315,10),awn=new T.CylinderGeometry(.002,.013,1,7);
 const stalk=new T.MeshPhongMaterial({color:0xb1b957});
 const position=i=>V(.043*Math.sin(i*Math.PI+.5),i*.265,.017*Math.sin(i*3.23));
 for(let i=0;i<count;i++){
  const unit=cluster(root),sign=i%2?1:-1;unit.userData.part=i;
  const p=position(i);
  unit.position.copy(p);
  const piece=new T.Mesh(axis,stalk);unit.add(piece);piece.position.y=.12;
  const head=cluster(unit,sign*.028,0,0);
  head.rotation.set(.02+(.4-rng())*.15,sign*.19+(rng()-.5)*.24,-sign*(slender?.32:.39)+rng()*.043);
  const size=(slender?.91:1)*(.78+.27*Math.sin(Math.PI*(i+1)/count))*(.94+.08*rng());
  head.scale.set(size*(slender?.73:1),size,size*(slender?.87:1));
  const blades=[],fruits=[],florets=[];
  function scale(parent,side,group,turn,sz,x,y,z,beard){
   const blade=template.clone();blade.material=template.material.clone();
   blade.position.set(x,y,z);
   blade.rotation.order='YXZ';blade.rotation.set(turn,side,0);
   blade.scale.setScalar(sz);parent.add(blade);
   const item={blade,turn,group,s:sz,hue:rng()};
   if(beard){
    const l=beard*(.85+.22*rng());
    const straw=new T.Mesh(awn,stalk);
    straw.scale.y=l;straw.position.set(0,.965+l*.496,.14+l*.033);straw.rotation.x=.066;
    blade.add(straw);straws.push(straw)
   }
   blades.push(item);bracts.push(item)
  }
  for(const sign of [-1,1])scale(head,sign*.67+Math.PI*.5,0,-.055,1.08,-.06,.02,.03*sign,0);
  for(let j=0;j<3;j++){
   const off=j===1?-.13:j===0?.12:.054;
   const node=cluster(head,j===2?.045:0,j*.145,off);
   node.rotation.z=(j-1)*.142;
   florets.push({node,base:node.position.clone()});
   const dim=1-.118*j;
   node.scale.setScalar(dim);
   if(grain){
    const fruit=grain.clone();fruit.position.set(0,.047,0);
    node.add(fruit);grains.push(fruit);fruits.push(fruit)
   }
   const side=j%2?Math.PI:0;
   scale(node,side,1,.056,1,.008,0,.019*(j%2?-1:1),j===2?1.38:slender?2.16:1.75);
   scale(node,side+Math.PI,2,.021,.87,.008,0,-.024*(j%2?-1:1),0)
  }
  const base=unit.position.clone();
  units.push({unit,head,base,blades,fruits,florets,sign});heads.push(head)
 }
 function color(t){
  const dry=new T.Color(0xe4ac48),green=new T.Color(0x82bd38);
  stalk.color.copy(green).lerp(dry,t).multiplyScalar(.82);
  for(const {blade,hue,group} of bracts){
   blade.material.color.copy(green).lerp(dry,t).lerp(new T.Color(0xffeba2),hue*.26+(group===2?.09:0))
  }
  grains.forEach(m=>m.scale.set(.36+.67*t,.74+.27*t,.35+.64*t))
 }
 function open(index,unfold){
  for(const [i,{blades,unit,fruits,florets}] of units.entries()){
   unit.visible=index<0||index===i;
   const k=i===index?unfold:0;
   // Exploded view. Keep the two basal glumes on the rachilla and spread
   // each lemma, palea and caryopsis together before exposing the grains.
   for(const [j,{node,base}] of florets.entries()){
    node.position.copy(base);node.position.x+=(j-1)*.32*k;
    node.rotation.z=(j-1)*(.142-.56*k);
    if(fruits[j])fruits[j].position.set(0,.047+.21*k,.69*k)
   }
   for(const {blade,turn,group} of blades){
    blade.rotation.x=turn+[1.42,.98,.69][group]*k;
    if(group===0)blade.rotation.y=Math.sign(blade.position.z)*Math.PI*.67*k+
      (Math.sign(blade.position.z)*.67+Math.PI*.5)*(1-k)
   }
  }
 }
 function shatter(fraction,drop=4){
  for(const [i,{unit,base,sign}] of units.entries()){
   const t=T.MathUtils.smoothstep(fraction,.235*(1-i/count),.875+.12*Math.sin(i*5));
   unit.position.copy(base).add(V(sign*(.21+.18*i)*t,-drop*t*t,t*Math.sin(i*8)*1.31));
   unit.rotation.z=sign*(1.96+.24*i)*t
  }
 }
 color(.74);
 return {root,units,heads,grains,bracts,straws,color,open,shatter}
}

export function markerLeaf(parent,origin,side=1,hue=0x65a135){
 const m=surface(parent,42,18,(u,v)=>{
  const w=(.38-.12*u)*Math.sin(Math.PI*(u*.79+.21))**.65;
  return V(side*(u*4.15+.076*v),3.29*u-2.6*u*u+w*.24*v,w*v+Math.sin(5*u)*.13+.095*v*v)
 },hue,(u,v)=>new T.Color().setScalar(.77+.24*Math.cos(19*v)+.12*u));
 m.position.copy(origin);return m
}

// Slender cereals at canopy scale. The tillers and awns share a single
// instanced buffer. The same geometry is reused across field experiments.
export function spike(b,base,k,c,tilt=0,tag,awns=true){
 const axis=V(Math.sin(tilt),Math.cos(tilt),0);
 const lateral=V(Math.cos(tilt),-Math.sin(tilt),0);
 const towards=(t,u,v)=>base.clone().addScaledVector(axis,t*k).addScaledVector(lateral,u*k).add(V(0,0,v*k));
 b.rod(base,towards(.93,0,0),.014*k,c,tag);
 for(let i=0;i<14;i++){
  const t=i*.061,sign=i%2?1:-1;
  const r=(.98+.13*Math.cos(4*t)-.34*t)*k;
  const pos=towards(t+.068,.041*sign,.011*Math.sin(i*3.1));
  const q=new T.Quaternion().setFromAxisAngle(V(0,0,1),-tilt-sign*.39);
  b.ball(pos,V(.051*r,.118*r,.072*r),c,tag,q);
  if(awns)b.rod(pos,towards(t+.31,.131*sign,.01),.0035*k,c,tag)
 }
}
export function stalk(b,base,k,h,tilt,main,ear,adult=1,tag){
 const p=base.clone().add(V(h*Math.sin(tilt),h*Math.cos(tilt),0));
 b.rod(base,p,k*.024,main,tag);
 for(let j=1;j<5;j++)b.ball(base.clone().lerp(p,j/5),k*.031,main,tag);
 if(adult>.01)spike(b,p,k*adult,ear,tilt-.04,tag);
 return p
}
export function blade(parent,n=26,c=0x94bb3b){
 return surface(parent,n,12,(t,v)=>V(v*(.108-.072*t),t,0),c,
  (t,v)=>new T.Color().setScalar(.77+.21*Math.cos(v*18)+.05*t))
}
export function bend(leaf,p,len,dir,theta,arc,roll=0,w=.13){
 const attr=leaf.geometry.attributes.position;
 const n=attr.count/13-1;
 for(let i=0;i<=n;i++)for(let j=0;j<=12;j++){
  const t=i/n,v=j/6-1;
  const size=w*(1-.98*t**2.95)*(.69+.37*Math.sin(t*Math.PI));
  const yd=arc?.5/arc:0;
  const x=arc?len*2*yd*(Math.cos(theta)-Math.cos(theta+arc*t)):len*t*Math.sin(theta);
  const y=arc?len*2*yd*(Math.sin(theta+arc*t)-Math.sin(theta)):len*t*Math.cos(theta);
  const f=v*size*(1-.65*roll),g=v*v*size*(roll+.23)+.006*Math.cos(v*18);
  attr.setXYZ(i*13+j,p.x+x*dir.x-f*dir.z-g*dir.x*.29,p.y+y+g,p.z+x*dir.z+f*dir.x-g*dir.z*.29)
 }
 attr.needsUpdate=true;
 leaf.geometry.computeVertexNormals();leaf.geometry.computeBoundingSphere()
}
