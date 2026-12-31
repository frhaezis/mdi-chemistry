import * as T from '../../engine/three.module.min.js';
import {V,tau,ink,mix,ease,el,clamp} from './study-space.js';
import {placeMarker} from './study-tools.js';
import {bases,colors,complement,original} from './genetic-code.js';
import {ribosome} from '../../shared/cells/ribosome-model.js';
import {atelier} from '../../shared/cells/specimen-art.js';
import {sequence} from '../../shared/cells/optics.js';
import {cells} from '../../shared/cells/models.js';
import {molecules} from '../../molecular-registry.js';

const {cos,sin,PI}=Math;
const bone=[0x88afde,0xba8fc9,0x7adac0,0xf5bd77];
const axis=V(0,1,0),xAxis=V(1,0,0),bonds=b=>'GC'.includes(b)?3:2;
function pointBetween(a,b,t){return V().lerpVectors(a,b,t)}
function orientation(a,b){return new T.Quaternion().setFromUnitVectors(axis,V().subVectors(b,a).normalize())}
function complex(kit,center,r,phase,colors,key){
 for(let i=0;i<17;i++){
  const u=tau*i/17+phase,theta=i*.697+phase;
  const p=V(.77*cos(theta),.87*cos(u),.88*sin(u)).multiplyScalar(r).add(center);
  kit.ball(p,V(.49+.12*sin(2*theta),.42+.055*cos(u),.49).multiplyScalar(r),colors[i%colors.length],key)
 }
}
function marks(ui,parent){
 const labels=new Map();
 function mark(key,point,title){
  if(!labels.has(key))labels.set(key,{});
  Object.assign(labels.get(key),{point,title})
 }
 function annotate(){
  for(const item of labels.values()){
   const node=el('span','gene-flag',item.title);
   item.node=node;ui.labels.append(node)
  }
 }
 function update(){
  for(const {point,node,title} of labels.values()){
   if(!node)continue;
   if(node.textContent!==title)node.textContent=title;
   if(!title)node.hidden=true;
   else placeMarker(ui.glass,point.clone().applyQuaternion(parent.quaternion),node,{bleed:4})
  }
 }
 return {mark,annotate,update}
}

export function helixSpace(ui,parent,experiment,select){
 const {glass:s}=ui;
 const kit=ink(parent,950,2),pins=marks(ui,parent);
 const replication=ui.state.gene==='replication',rna=ui.state.gene==='transcription';
 const length=original.sequence.length;
 const step=.34,extent=(length-1)*step/2;
 const basesOn=[original.sequence,original.template,original.message];
 const sites=[];
 const groove=.22,position=(i,side,open=0)=>{
  const t=(i-10)*tau/10.5+.58;
  const x=i*step-extent;
  const sign=side%2===0?1:-1;
  return V(x,sign*.948*cos(t)-groove*sin(t),sign*.948*sin(t)+groove*cos(t)).lerp(
   V(x,sign*(replication?1.86:1.55),.14*sin(t)),open)
 };
 function paint(t){
  kit.begin();
  sites.length=0;
  const head=replication?mix(.8,length+4,t):rna?mix(-2,length+4,t):experiment.pos;
  const previous=[];
  function strand(i,side,point,letter,end,toward=null){
   const code={key:side===2&&rna?'ribose':'deoxyribose',pos:i};
   const shade=bone[side],hot=(!rna&&!replication&&i===experiment.pos);
   if(previous[side]){
    const prior=previous[side],center=pointBetween(prior,point,.52);
    center.y*=1.025;center.z*=1.025;
    kit.rod(prior,center,.066,shade,code);
    kit.rod(center,point,.066,shade,code);
    kit.ball(center,.102,0xf39d61,{key:'phosphate',pos:i})
   }
   previous[side]=point;
   const aim=V().subVectors(end,point).normalize();
   const q=orientation(point,end),tag={key:bases[letter],pos:i};
   sites.push({...tag,p:pointBetween(point,end,.54)});
   kit.ball(point,V(.118,.147,.116),hot?0xf9eed4:shade,code,q);
   const v=point.clone().addScaledVector(aim,.165);
   kit.rod(point,v,.051,shade,code);
   const purine='AG'.includes(letter);
   const width=v.distanceTo(end);
   const color=colors[letter];
   if(purine){
    kit.ball(pointBetween(v,end,.285),V(hot?.129:.105,width*.32,.126),color,tag,q);
    kit.ball(pointBetween(v,end,.73),V(hot?.142:.119,width*.31,.142),color,tag,q)
   }else kit.ball(pointBetween(v,end,.51),V(hot?.143:.121,width*.54,.144),color,tag,q);
   if(hot)kit.rod(v,end,.036,0xffe6bc,tag);
   return end
  }
  function rung(i,letters,first,second,side1,side2,full=1){
   const split='AG'.includes(letters[0])?.565:.435;
   const edge1=pointBetween(first,second,split-.072);
   const edge2=pointBetween(first,second,split+.072);
   strand(i,side1,first,letters[0],edge1);
   strand(i,side2,second,letters[1],edge2);
   const count=bonds(letters[0]);
   for(let j=0;j<count;j++){
    const shift=(j-(count-1)*.5)*.064;
    kit.rod(edge1.clone().addScaledVector(xAxis,shift),edge2.clone().addScaledVector(xAxis,shift),
     (i===experiment.pos?.021:.014)*full,0xfff2d3,{pos:i})
   }
  }
  for(let i=0;i<length;i++){
   const distance=Math.abs(i-head);
   const open=replication?ease(head-i,-.9,3.8):rna?1-ease(distance,1.42,4.7):0;
   const first=position(i,0,open),second=position(i,1,open);
   const letters=basesOn[0][i]+basesOn[1][i];
   if(open<.15)rung(i,letters,first,second,0,1,1-ease(open,.03,.15));
   else{
    const upper=first.clone().add(V(0,-.72,.05));
    const lower=second.clone().add(V(0,.72,.05));
    if(replication&&head-i>3.1){
     const paired=first.clone().add(V(0,-1.69,0));
     const other=second.clone().add(V(0,1.69,0));
     if(i%7===0)previous[3]=undefined;
     rung(i,letters,first,paired,0,3);
     rung(i,letters,other,second,2,1)
    }else{
     strand(i,0,first,letters[0],upper);
     strand(i,1,second,letters[1],lower)
    }
   }
   if(rna&&i<=head){
    const paired=second.clone().add(V(0,1.68,0));
    const exit=ease(head-i,.4,4.4);
    const site=paired.lerp(V(first.x,-2.14+.15*cos(i),.84+.23*sin(i*1.35)),exit);
    const tip=site.clone().add(V(0,-.72+1.01*exit,.16*exit));
    strand(i,2,site,basesOn[2][i],tip)
   }
  }
  if(replication||rna){
   const x=(head-10)*step;
   const hidden=x>extent+.2||x< -extent-.3;
   const tone=rna?[0xe7a872,0xd18d69,0xf3cb90]:[0x5ca7a9,0x71cabc,0xa3d6c9];
   if(!hidden)complex(kit,V(x,rna?-.51:.07,-.18),rna?.908:.733,t*6.28,tone,{role:'polymerase'});
   if(replication&&head>3.1){
    const a=V(x-1.09,-1.14,0);
    complex(kit,a,.48,t*tau,[0xdc9477,0xfaca96],{role:'polymerase'})
   }
   pins.mark('engine',V(clamp(x,-extent*.71,extent*.71),2.27,0),hidden?'':rna?'РНК-полимераза':'Хеликаза');
   pins.mark('copy',V(clamp(x-1.18,-extent*.67,extent*.67),-2.61,.12),
    head<1?'':rna?'мРНК · 5′ → 3′':'Новая цепь · 5′ → 3′')
  }else{
   const i=experiment.pos;
   pins.mark('pair',V((i-10)*step,1.54,0),basesOn[0][i]+' · '+basesOn[1][i]);
  }
  for(let i=0;i<2;i++){
   const x=i?extent+.34:-extent-.34;
   const a=position(i?length-1:0,0,(replication&&head>(i?length:2))?1:0);a.x=x;
   const b=position(i?length-1:0,1,(replication&&head>(i?length:2))?1:0);b.x=x;
   pins.mark('sense'+i,a,i?'3′':'5′');
   pins.mark('template'+i,b,i?'5′':'3′')
  }
  kit.end()
 }
 parent.rotation.set(.13,-.04,replication||rna?.09:.47);
 s.bounds(replication||rna?4.22:3.74,replication||rna?0:1);
 function nearest(x,y){
  const {left,top,w,h,cx,cy}=s.rect;
  if(!(x>=left&&x<=left+w&&y>=top&&y<=top+h)){x=cx;y=cy}
  let d=Infinity,closest;
  for(const item of sites){
   const pos=s.project(item.p.clone().applyQuaternion(parent.quaternion));
   const u=pos.x+left,v=pos.y+top;
   const distance=Math.hypot(u-x,v-y);
   if(distance<d){d=distance;closest={...item,x:u,y:v,distance}}
  }
  return closest
 }
 return {paint,label:pins.update,annotate:pins.annotate,nearest,
  pick(x,y,zoom){
   const hit=s.hit(x,y,[kit.atoms,kit.rods]);
   if(!hit)return false;
   if(hit.key&&zoom)ui.openMolecule(hit.key);
   else if(hit.pos!=null)select(hit.pos);
   else return false;
   return true
  }
 }
}

const aminoColors=[0xf1ad64,0x71d2b7,0xb297fe,0xff8375,0xd5e49b,0x93c6f5,0xf390c0];
const colorOf=acid=>aminoColors[([...acid].reduce((a,c)=>a+c.charCodeAt(0),0))%aminoColors.length];
export function ribosomeSpace(ui,parent,experiment,select){
 const {glass:s}=ui;
 const kit=ink(parent,320,2),pins=marks(ui,parent),model=new T.Group();
 const random=sequence(5791);
 const noise=new T.Data3DTexture(Uint8Array.from({length:64**3},()=>random()*256),64,64,64);
 noise.format=T.RedFormat;noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping;
 noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;noise.generateMipmaps=true;
 noise.needsUpdate=true;
 const uni={elapsed:{value:0},grain:{value:noise},plane:{value:100},section:{value:0},slice:{value:false},
    pixels:{value:1},shell:{value:.79},lining:{value:.93}};
 const host=cells.get(ui.state.cell);
 const a=atelier(model,uni);ribosome(a,!!host.pro);a.finish();parent.add(model);
 const dx=.28;
 function paint(t){
  const readout=experiment.product(),{message,product,start,stop,codons}=readout;
  const n=stop>=0?stop+1:codons.length;
  const frame=Math.min(n-.0001,t*n),index=Math.floor(frame),u=frame-index;
  const release=index===stop,free=release?ease(u,.15,.86):0;
  const shift=release?0:ease(u,.64,.90);
  const xProgress=Math.max(0,index-1)+shift;
  uni.elapsed.value=t*17;
  const transcript=x=>V(x,-.114+.018*sin(6*x),.43+.036*sin(x*4));
  kit.begin();
  let prev;
  for(let i=0;i<message.length;i++){
   const x=((i-1)/3-xProgress)*dx;
   const p=transcript(x),meta={key:bases[message[i]],pos:i};
   kit.ball(p,.042,colors[message[i]],meta);
   if(prev)kit.rod(p,prev,.021,0xe89d70,{key:'ribose',pos:i});
   prev=p
  }
  function adapter(i,x,offset,fade){
   const here=transcript(x).add(offset);
   const elbow=here.clone().add(V(.067,.321,.198));
   const tip=here.clone().add(V(-.033,.519,.111));
   if(fade<.01)return tip;
   const meta={pos:3*i,key:'ribose'},triplet=complement(codons[i],true);
   for(let j=0;j<3;j++){
    const p=here.clone().add(V((j-1)*dx/3,.078,.016));
    const q=elbow.clone().lerp(p,.19);
    kit.ball(p,.037*fade,colors[triplet[j]],{key:bases[triplet[j]],pos:3*i+j});
    kit.rod(p,q,.017*fade,0x92e4d7,meta)
   }
   for(const sign of [-1,1]){
    let previous=here.clone().add(V(.031,.153,.082));
    for(let j=0;j<14;j++){
     const v=j/13;
     const bead=v<.5?pointBetween(previous,elbow,.24):pointBetween(elbow,tip,(v-.5)*2);
     bead.x+=sign*.034*sin(PI*v);
     kit.ball(bead,.027*fade,0x86decf,meta);
     kit.rod(bead,previous,.018*fade,0x6aadaf,meta);
     previous=bead
    }
   }
   return tip
  }
  model.visible=start;
  if(start){
   const move=ease(u,.33,.58),enter=1-ease(u,0,.32);
   const from=index===0?0:-shift;
   const to=index===0?0:1-shift;
   if(index>1){
    const e=ease(u,.02,.57);
    adapter(index-2,-dx,V(-.55*e,.16*e,.29*e),1-e)
   }
   const old=index===0?V():adapter(index-1,from*dx,V(-.35*free,.12*free,.27*free),1-free);
   const next=release?old:adapter(index,to*dx,V(.73*enter,.27*enter,.24*enter),1);
   const shared=index===0||release?next:pointBetween(old,next,move);
   if(release){
    const p=transcript(dx).add(V(0,.177+.48*(1-free),0));
    kit.ball(p,V(.08,.14,.12),0xf3cb90,{role:'release'})
   }
   for(let i=0;i<=index&&i<product.length;i++){
    const acid=product[i],stretch=index-i-(release?1:1-move);
    let point=shared.clone().add(V(-.093*stretch,.103*stretch,.066*cos(2*stretch)));
    if(i===index&&!release)point=next;
    if(release)point.add(V(-.38*free,.38*free,-.09*free));
    kit.ball(point,.068,colorOf(acid),{key:acid,amino:i})
   }
  }
  pins.mark('head',V(-1.01,.57,0),start?(host.pro?'Рибосома 70S':'Рибосома 80S'):'Нет старта');
  pins.mark('left',V(-1.22,-.27,.1),'5′');
  pins.mark('right',V(1.22,-.27,.1),'3′');
  pins.mark('message',V(0,-.851,.18),codons[index]+(release?' · стоп':start?' · '+molecules.get(product[index]).label:''));
  pins.mark('time',V(.89,.73,.11),start?(release?'Освобождение':u<.33?'тРНК':u<.64?'Перенос':'Сдвиг'):'');
  kit.end()
 }
 s.bounds(1.5,0);parent.rotation.set(.058,-.21,.085);
 return {paint,label:pins.update,annotate:pins.annotate,destroy:()=>noise.dispose(),
  pick(x,y,zoom){
   const h=s.hit(x,y,[kit.atoms,kit.rods]);if(!h)return false;
   if(h.key&&(zoom||h.amino!=null))ui.openMolecule(h.key);
   else if(h.pos!=null)select(h.pos);
   return true
  }}
}

// Both rows use the very same scale and projection. A missing product
// after an early stop is intentionally empty, not drawn as a neutral bead.
export function variantSpace(ui,parent,experiment,select){
 const {glass:s}=ui;
 const kit=ink(parent,350,2),pins=marks(ui,parent);
 function paint(t){
  kit.begin();
  for(const [row,m] of [original,experiment.product()].entries()){
   const offset=row?-1.77:1.04;
   const x=i=>(i-10)*.31;
   const base=i=>V(x(i),offset,.17*sin(i*.89));
   const amino=i=>V(x(i*3+1),offset+.86+.16*cos(i*2),.2*sin(i*.91));
   for(let i=0;i<m.message.length;i++){
    const c=m.message[i],p=base(i),tag={key:bases[c],pos:i};
    const big=i===experiment.pos;
    const r=big?.19:.133;
    if(i>0)kit.rod(p,base(i-1),.065,i%3===0?0x73839a:0xe9c1a8,tag);
    kit.ball(p,V(r,r*(big?1.7:1.34),r),colors[c],tag);
    if(big)kit.rod(p.clone().add(V(0,-.55,0)),p.clone().add(V(0,-.35,0)),.033,0xffddb4,tag)
   }
   for(let i=0;i<m.product.length;i++){
    const p=amino(i),id=m.product[i],tag={key:id,index:i};
    if(i)kit.rod(p,amino(i-1),.082,0xbca3a6,tag);
    kit.ball(p,.274,colorOf(id),tag);
    kit.rod(p,base(i*3+1),.016,0x8292ab,tag)
   }
   pins.mark('type'+row,V(-2.44,offset+1.53,0),row?'С заменой':'Исходный фрагмент');
   const i=Math.floor(experiment.pos/3),acid=m.product[i];
   pins.mark('res'+row,V(clamp(x(3*i+1),-2.7,2.7),offset-.75,0),
    m.codons[i]+(acid?' · '+molecules.get(acid).label:i===m.stop?' · стоп':m.start?'':' · нет старта'))
  }
  kit.end()
 }
 s.bounds(3.92,0);
 return {paint,label:pins.update,annotate:pins.annotate,
  pick(x,y,zoom){
   const h=s.hit(x,y,[kit.atoms,kit.rods]);if(!h)return false;
   if(h.key&&(zoom||h.index!=null))ui.openMolecule(h.key);
   else if(h.pos!=null)select(h.pos);
   return true
  }}
}
