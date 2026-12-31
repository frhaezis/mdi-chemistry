import * as T from '../../engine/three.module.min.js';
import {V,tau,ink,ease,mix,el,radii,hue} from './study-space.js';
import {placeMarker} from './study-tools.js';
import {cluster,transverse} from './molecular-space.js';
import {chemical} from './reactions.js';

// The scrubber, scene graph, molecule inspector and projected labels all
// belong to the same process viewer as the light reactions and Calvin cycle.
export function wheatProducts(ui,parent,product){
 const s=ui.glass,exchange=product==='export',labels=[];
 const fixed=ink(parent,exchange?1400:180,exchange?1:2),moving=ink(parent,260,2);
 const shapes=new Map();
 function molecule(key,centre,radius,turn){
  if(radius<.01)return;
  const graph=chemical(key).graph;
  if(!shapes.has(key)){
   const shape=cluster(graph);
   shape.normals=graph[1].map((_,i)=>transverse(graph,shape,i));
   shapes.set(key,shape)
  }
  const shape=shapes.get(key),k=radius/shape.radius;
  const q=new T.Quaternion().setFromEuler(new T.Euler(.25,turn,.16));
  // O0 is the terminal phosphate oxygen of the registry ADP model.
  if(key==='adp')q.multiply(new T.Quaternion().setFromUnitVectors(shape.vertices[0].clone().normalize(),V(1,0,0)));
  const points=shape.vertices.map((v,i)=>{
   const p=v.clone().multiplyScalar(k).applyQuaternion(q).add(centre),element=graph[0][i][0];
   moving.ball(p,k*radii[element],hue[element],{key,atom:i});
   return p
  });
  graph[1].forEach(([a,b,n],j)=>{
   const axis=shape.normals[j].clone().applyQuaternion(q);
   for(let h=0;h<n;h++){
    const d=axis.clone().multiplyScalar((2*h+1-n)*.137*k);
    moving.rod(points[a].clone().add(d),points[b].clone().add(d),k*.092,0xacc4d7,{key,bond:j})
   }
  })
  return points
 }
 function tag(text,x,y,z=.9,kind='reservoir'){
  const node=el('span',kind,text);
  labels.push([node,V(x,y,z).applyQuaternion(parent.quaternion)]);
  ui.labels.append(node)
 }
 function annotate(){
  labels.length=0;
  if(exchange){
   tag('Цитозоль',0,3.98);
   tag('Наружная мембрана',-2.85,1.53,.9,'reagent-label');
   tag('Порин',1.85,1.54,.9,'reagent-label');
   tag('Внутренняя мембрана',-2.85,-1.34,.9,'reagent-label');
   tag('TPT',1.8,-1.35,.9,'reagent-label');
   tag('Строма',0,-3.82)
  }else{
   tag('Строма',0,3.8);
   tag('Крахмалсинтаза',-.58,1.78);
   tag('Гранула крахмала',2.43,-2.14)
  }
 }
 function label(){for(const [node,p] of labels)placeMarker(s,p,node,{bleed:12})}
 function pick(x,y){
  const hit=s.hit(x,y,[moving.atoms,moving.rods]);
  if(!hit?.key)return false;
  ui.openMolecule(hit.key);return true
 }
 s.bounds(4.95,0);
 parent.rotation.set(.16,-.08,-.034);
 fixed.begin();
 const scene=exchange?envelope(fixed,moving,molecule):stroma(parent,fixed,moving,molecule);
 fixed.end();
 function paint(t){
  moving.begin();
  scene.animate(t);
  moving.end()
 }
 return {paint,label,annotate,pick,status:scene.status,legend:scene.legend}
}

const tilt=a=>new T.Quaternion().setFromAxisAngle(V(0,0,1),a);
function envelope(fixed,moving,molecule){
 const inner=-1.38,outer=1.38;
 // A section through the two bilayers, with the front of each transporter
 // removed so that the binding pocket remains visible.
 for(const mid of [outer,inner]){
  const tone=mid===inner?0x508079:0x67989d;
  for(let i=-20;i<=20;i++)for(let j=0;j<6;j++){
   const x=i*.228,z=j*.213-.81;
   if(x*x+z*z<.76)continue;
   for(const side of [-1,1]){
    const y=mid+.036*Math.cos(x*2+z)+side*.4;
    const head=V(x,y,z);
    fixed.ball(head,.117,new T.Color(tone).multiplyScalar(1+.12*Math.sin(i*9+j)));
    for(const dir of [-1,1]){
     const bend=V(x+.045*dir,y-side*.237,z+.019*side);
     fixed.rod(head,bend,.032,0x786998);
     fixed.rod(bend,V(x+.055*dir+.028*Math.sin(x*11),mid+side*.015,z-.021),.031,0x675e84)
    }
   }
  }
 }
 for(let i=0;i<15;i++){
  const a=-.42+i*(Math.PI+.84)/14;
  fixed.ball(V(.7*Math.cos(a),outer,-.68*Math.sin(a)),V(.2,.683+.055*Math.sin(i*4),.195),new T.Color(0x6da4d7).multiplyScalar(1-.8*Math.sin(a)),null,tilt(.13*Math.sin(a)))
 }
 function animate(t){
  // One binding site, two successive alternating-access passages.
  const gate=ease(t,.17,.32)-ease(t,.63,.79);
  for(const side of [-1,1])for(let i=0;i<6;i++){
   const a=i*.49-.44;
   const shift=side*Math.cos(a);
   moving.ball(V(.699*shift,inner,-.703*Math.sin(a)),V(.252,.843+.063*Math.cos(i*2),.24),
    new T.Color(i%2?0xd28372:0xe69780).multiplyScalar(1-.79*Math.sin(a)),null,tilt(shift*(.37-.74*gate)))
  }
  const bind=ease(t,0,.2),exit=ease(t,.26,.44),pass=ease(t,.46,.86);
  const a=V(-2.28*(1-bind)+2.4*ease(t,.69,1),mix(-3,inner,bind)-inner*exit+3.06*pass,.18);
  const entry=ease(t,0,.39),dock=ease(t,.47,.65),release=ease(t,.73,.96);
  const b=V(-2.32*(1-ease(t,0,.17))-1.22*(ease(t,.24,.39)-dock)+2.25*ease(t,.81,1),
   3.04*(1-entry)+inner*dock-1.6*release,.16);
  molecule('gap',a,.71-.26*(bind-ease(t,.72,.95)),.6+3*t);
  molecule('phosphate',b,.42,t*4)
 }
 const status=t=>t<.22?'Триозофосфат связывается с TPT со стороны стромы.':
  t<.46?'TPT открывается в межмембранное пространство и освобождает триозофосфат.':
  t<.73?'Триозофосфат проходит через порин. TPT связывает неорганический фосфат.':
  'Триозофосфат вышел в цитозоль, фосфат вернулся в строму.';
 return {animate,status,legend:'Триозофосфат ↑  ·  Фосфат ↓  ·  Обмен 1 : 1'}
}

function stroma(parent,fixed,moving,molecule){
 // The section exposes the changing density of the growing granule.
 // The branched chain beside it represents a magnified surface fragment.
 const grain=new T.Group();
 grain.position.set(2.46,-.08,-.48);
 grain.rotation.set(1.05,.17,.23);
 parent.add(grain);
 const cut=1.09;
 function layer(geometry,color,y=0){
  const mesh=new T.Mesh(geometry,new T.MeshPhongMaterial({color,specular:0x666677,shininess:47,side:T.DoubleSide}));
  mesh.position.y=y;grain.add(mesh);return mesh
 }
 layer(new T.SphereGeometry(1,64,40,0,tau,cut,Math.PI-cut),0xeac88c);
 const r=Math.sin(cut),h=Math.cos(cut);
 for(let i=0;i<13;i++){
  const ring=layer(new T.RingGeometry(r*i/13,r*(i+1)/13,64),[0xecc88a,0xffe6b7,0xf4d098,0xffe0ad][i%4],h);
  ring.rotation.x=-Math.PI/2;
  if(i%2===0){
   const rim=layer(new T.TorusGeometry(r*(i+1)/13,.009,8,64),0xe8c08b,h);
   rim.rotation.x=-Math.PI/2
  }
 }
 const chain=[];
 for(let i=0;i<11;i++){
  const a=i*.97;
  const p=V(2.02-i*.255,.24*Math.cos(a)-.085,.76+.24*Math.sin(a));
  fixed.ball(p,.175,0xffc56a);
  if(i)fixed.rod(chain[i-1],p,.073,0xf7a555);
  chain.push(p)
 }
 for(const [start,dir] of [[2,-1],[4,1]]){
  let last=chain[start];
  for(let i=1;i<=5;i++){
   const p=V(last.x-.19,last.y+.21*dir,last.z+.135*Math.sin(i));
   fixed.rod(last,p,.065,0xe29b62);
   fixed.ball(p,.157,0xffd48c);
   last=p
  }
 }
 function animate(t){
  const condensation=ease(t,.17,.32),activation=ease(t,.35,.47);
  const dock=ease(t,.49,.76),bind=ease(t,.76,.83),exit=ease(t,.82,1);
  grain.scale.set(1.88,1.52,1.54).multiplyScalar(1+.061*exit);
  for(const sign of [-1,1]){
   const y=sign*(.57-.17*(dock-exit));
   moving.ball(V(-.84,y,-.35),V(.93,.51,.57),0x6bb2a3,null,tilt(-sign*.31));
   moving.ball(V(-1.27,y*1.41,-.09),V(.48,.49,.49),0x73c2b5);
   moving.ball(V(-.44,y*1.28,-.04),V(.53,.49,.48),0x579e96);
   moving.ball(V(-1.01,y*1.31,.26),V(.58,.34,.3),0x88caba,null,tilt(-sign*.14))
  }
  const unite=ease(t,0,.26);
  molecule('gap',V(-3.33,1.74*(1-unite),.23),.9*(1-condensation),2*t);
  molecule('dhap',V(-3.33,-1.74*(1-unite),.23),.9*(1-condensation),1-1.6*t);
  molecule('g1p',V(-3.33,0,.27),.97*(condensation-activation),.3+2*t);
  // ADP-glucose and the polymer use the same schematic glucose residue.
  const tip=chain[chain.length-1];
  const glucose=V(-2.51+1.71*dock,-.17*dock,.51);
  const adp=V(-3.58+1.73*dock-1.43*exit,.17+1.53*exit,.45);
  moving.ball(glucose,(.31-.13*bind)*activation,0xffc56a);
  const donor=molecule('adp',adp,.84*activation,.07+.94*exit);
  if(donor)moving.rod(donor[0],glucose,.051*activation*(1-bind),0xffcf97);
  moving.rod(glucose,tip,.073*bind,0xf7a555);
 }
 const status=t=>t<.22?'Две триозы дают углеродный скелет гексозы.':
  t<.4?'Через ряд превращений образуется глюкозо-1-фосфат.':
  t<.62?'Глюкозо-1-фосфат и АТФ дают АДФ-глюкозу и пирофосфат.':
  t<.82?'Крахмалсинтаза переносит остаток глюкозы на конец цепи.':
  'АДФ освобождается. Цепь удлинилась, в строме накапливается крахмал.';
 return {animate,status,legend:'Золотистый шарик — остаток глюкозы  ·  Фрагмент цепи увеличен'}
}
