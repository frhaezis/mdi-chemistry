import {markerForMolecule} from './atom-trace.js';
import {chainExamples} from './polymer-ends.js';
import * as T from '../../engine/three.module.min.js';
import {molecules,ionSign} from '../../molecular-registry.js';
import {pathways,relatedTo,routeToPath,specimenFor} from './pathways.js';
import {cells} from '../../shared/cells/models.js';
import {geneTopics,geneRoute} from './study-index.js';
import {codonsFor,geneticRoles} from './genetic-code.js';
import {level} from '../../shared/cells/education.js';
import {ink,V,hue,radii,atomNames,clamp,btn,el} from './study-space.js';
import {row,sub,head,hint,text,box,mark,select,switcher,placeMarker} from './study-tools.js';
import {cluster,transverse,bondText,colorDot,pretty,diameterPM,donorFrame} from './molecular-space.js';

const tint=0xffd192;
const vdw={H:1.2,C:1.70,O:1.52,N:1.55,P:1.8,S:1.8,Na:1.02,K:1.38,Ca:1,Cl:1.81};
const order=['','Одинарная','Двойная','Тройная'];
const kinds=['','Одна общая электронная пара.','Две общие электронные пары.','Три общие электронные пары.'];
const valence=['','Одна σ-связь.','Одна σ- и одна π-связь.','Одна σ- и две π-связи.'];
const sugars=['maltose','cellobiose'];
const highlighted=new Map([[4,'C1'],[5,'O'],[6,'C4′'],[1,'C6']]);

export function createView(ui){
 const m=molecules.get(ui.state.molecule),{graph}=m;
 const [atoms,bonds,aromatic]=graph,shape=cluster(graph);
 const {vertices:p,radius,edges}=shape;
 const junction=chainExamples.get(m.id);
 const s=ui.glass,buffer=ink(s.group,atoms.length*2+4,3);
 const context=ink(s.group,atoms.length*2+4,2);
 for(const object of [context.atoms,context.rods]){
  Object.assign(object.material,{transparent:true,opacity:.32,depthWrite:false})
 }
 const side=bonds.map((b,i)=>transverse(graph,shape,i));
 const sorted=bonds.map((b,i)=>i).sort((a,b)=>weight(b)-weight(a));
 const isH=i=>atoms[i][0]==='H';
 const hasH=i=>isH(bonds[i][0])||isH(bonds[i][1]);
 function weight(i){
  if(i===junction?.bridge)return 40;
  const [a,b,n]=bonds[i];
  return n*5+(atoms[a][0]!==atoms[b][0]?2:0)+(atoms[a][0]==='P'||atoms[b][0]==='P'?6:0)-(atoms[a][0]==='H'||atoms[b][0]==='H'?8:0)
 }
 const traced=markerForMolecule(ui.state);
 let hydrogen=true,filling=false,signs=true,marked=traced,tags=[];
 let current=ui.state.bond,detailZoom=1,exitZoom;
 const cyanobacteria=ui.state.cell==='ocean';
 const fungus=ui.state.cell==='australia'&&m.id==='fungal-luciferin';
 const translation=ui.state.cell==='taiga'&&m.id==='uracil';
 const survival=ui.state.cell==='magadi'&&m.id==='archaeol';
 const holidayAction=survival?window.earthHolidaySurvival:translation?window.earthHolidayTranslation:fungus?window.earthHolidaySkits:
  cyanobacteria?window.earthHolidayTalks:ui.state.cell==='forest'?window.earthHolidayQuiz:undefined;
 const holidayLabel=survival?'Открыть свиток игры на выбывание':translation?'Открыть свиток научного перевода':fungus?'Открыть свиток сценок':cyanobacteria?'Открыть свиток докладов':'Открыть свиток квиза';
 const expectedMolecule=cyanobacteria?'co2':'pqh2';
 const expectedStep=cyanobacteria?'rubisco':'b6f';
 const holidayPath=cyanobacteria?'calvin':'light';
 let holidayBond=-1;
 if(holidayAction&&survival){
  holidayBond=bonds.findIndex(([a,b,n])=>n===1&&a===2&&b===3);
 }else if(holidayAction&&(fungus||translation)){
  holidayBond=bonds.findIndex(([a,b,n])=>n===2&&[atoms[a][0],atoms[b][0]].sort().join('')==='CO');
 }else if(holidayAction&&m.id===expectedMolecule&&ui.state.path===holidayPath
    &&pathways.get(holidayPath).steps[ui.state.step]?.key===expectedStep){
  holidayBond=cyanobacteria?0:bonds.findIndex(([a,b])=>(a===0&&b===46)||(a===46&&b===0));
 }
 let glowingBond;

 const sugar=sugars.indexOf(m.id);
 let aligned=false;
 const overviewLimit=()=>bonds.length?clamp(radius*.54,1.7,9):3;
 const chemicalBond=(i,verbose=false)=>bondText(m,i,verbose);
 const length=i=>diameterPM(p[bonds[i][0]],p[bonds[i][1]])+' пм';
 const center=i=>V().lerpVectors(p[bonds[i][0]],p[bonds[i][1]],.5);
 const hidden=i=>!hydrogen&&isH(i)&&current==null;
 function pose(){
  s.group.rotation.set(.09,-.13,-.04);
  const orient=ui.memory.moleculePose;
  if(orient?.key===m.id)s.group.quaternion.copy(orient.q)
 }
 function bounds(){
  s.bounds(aligned?6.15:filling?Math.max(...p.map((v,i)=>v.length()+vdw[atoms[i][0]])):radius,.1)
 }
 function focus(first=false){
  bounds();
  if(current==null){s.focus(null,1,first);return}
  const [a,b]=bonds[current];
  const diff=V().subVectors(p[b],p[a]);
  const reach=diff.length()+radii[atoms[a][0]]+radii[atoms[b][0]];
  const z=detailZoom=clamp(radius*1.52/reach,1.14,25);
  const axis=diff.normalize().applyQuaternion(s.group.quaternion);
  if(Math.abs(axis.z)>.68||first){
   const target=V(axis.x,axis.y,0);
   if(target.length()<.05)target.set(1,0,0);
   s.orient(new T.Quaternion().setFromUnitVectors(axis,target.normalize()).multiply(s.group.quaternion),first)
  }
  s.focus(center(current),z,first)
 }
 function compare(saved){
  aligned=true;hydrogen=filling=false;signs=true;marked=null;
  const {q,focus}=donorFrame(p);
  bounds();
  if(saved)s.recall({...saved,focus,rotation:saved.rotation.clone().multiply(q)});
  else{s.orient(q);s.focus(focus,1)}
 }
 function changeSugar(i){
  if(i===sugar)return;
  const pose=s.remember();
  pose.rotation.multiply(donorFrame(p).q.invert());
  ui.memory.sugar={...pose,id:sugars[i]};
  ui.visit({...ui.state,molecule:sugars[i],trace:undefined})
 }
 const saved=ui.memory.sugar;delete ui.memory.sugar;
 if(current==null&&saved?.id===m.id)compare(saved);
 else{pose();focus(true)}
 function setBond(i,go=true){
  if(aligned){aligned=false;hydrogen=true}
  if(i==null)i=undefined;
  if(current==null&&i!=null)exitZoom=Math.min(s.zoom,overviewLimit());
  marked=i==null?traced:null;current=i;filling=false;
  ui.change({...ui.state,bond:i});
  if(go)focus();
  ui.refresh();
  ui.panel.parentElement.scrollTop=0
 }
 function bondOffset(index,line){
  const n=bonds[index][2];
  const shift=n===1?0:n===2?.108:.153;
  return side[index].clone().multiplyScalar((2*line+1-n)*shift*2/n)
 }
 function paint(){
  const atomSet=new Set(),near=new Set();
  if(current!=null){
   const [a,b]=bonds[current];atomSet.add(a).add(b);
   for(const idx of [...edges[a],...edges[b]]){near.add(bonds[idx][0]);near.add(bonds[idx][1])}
  }
  buffer.begin();context.begin();
  for(let i=0;i<atoms.length;i++){
   if(hidden(i))continue;
   const symbol=atoms[i][0],r=filling?vdw[symbol]:radii[symbol],dim=atomSet.size&&!atomSet.has(i);
   const color=new T.Color(hue[symbol]);
   if(aligned){
    if(i===1)color.setHex(0x74d9f3);
    else if(i===4||i===6)color.setHex(0xffbb60);
    else if(i!==5)color.multiplyScalar(.52)
   }
   if(dim)color.multiplyScalar(near.has(i)?.45:.2);
   if(i===marked)color.lerp(new T.Color(0xffcf9a),.65);
   (dim?context:buffer).ball(p[i],r*(dim?(near.has(i)?.64:.30):1),color,{atom:i})
  }
  bonds.forEach(([a,b,n],i)=>{
   if(filling||hidden(a)||hidden(b))return;
   const dim=atomSet.size&&i!==current,middle=center(i);
   const thickness=(n===1?.101:n===2?.071:.052)*(dim?(near.has(a)&&near.has(b)?.63:.31):1);
   for(let j=0;j<n;j++){
    const offset=bondOffset(i,j);
    const start=p[a].clone().add(offset),end=p[b].clone().add(offset),mid=middle.clone().add(offset);
    const color=u=>!dim&&i===holidayBond?0xffc45d:i===current?tint:dim?0x485675:i===junction?.bridge?0x82eed3:new T.Color(hue[atoms[u][0]]).lerp(new T.Color(0xd0dcef),.47);
    (dim?context:buffer).rod(start,mid,thickness,color(a),{bond:i});
    (dim?context:buffer).rod(end,mid,thickness,color(b),{bond:i})
   }
  });
  context.end();buffer.end();s.redraw()
 }
 function marks(){
  tags=[];glowingBond=undefined;ui.labels.replaceChildren();
  if(holidayBond>=0&&!filling&&(current==null||current===holidayBond)){
   glowingBond=btn('',holidayAction,'holiday-bond',holidayLabel);
   glowingBond.setAttribute('aria-label',holidayLabel);
   for(let j=0;j<bonds[holidayBond][2];j++){
    const line=el('span','holiday-bond-line');
    line.setAttribute('aria-hidden','true');
    glowingBond.append(line);
   }
   ui.labels.append(glowingBond);
  }
  atoms.forEach(([symbol,q],i)=>{
   if(hidden(i)||!signs||filling||aligned&&!highlighted.has(i))return;
   if(current!=null&&!bonds[current].slice(0,2).includes(i))return;
   const a=el('span','molecular-symbol',aligned?highlighted.get(i):symbol+ionSign(q));
   if(current!=null){
    a.classList.add('identified');
    if(level()>0||current===holidayBond)a.textContent=symbol+(i+1)
   }
   ui.labels.append(a);tags.push({a,i})
  });
  if(current!=null){
   const note=el('span','measure-tag',length(current));
   ui.labels.append(note);tags.push({a:note,i:-1})
  }
 }
 function label(){
  const avoid=[];
  for(const {a,i} of tags){
   if(i===-1){
    const [u,v]=bonds[current],left=s.project(p[u]),right=s.project(p[v]);
    const d=V(right.y-left.y,left.x-right.x,0).normalize();
    if(d.y>0)d.negate();
    placeMarker(s,center(current),a,{x:d.x*37,y:d.y*37,bleed:-9});continue
   }
   const pos=s.project(p[i]),scale=s.rect.w<s.rect.h?s.rect.w:s.rect.h;
   const size=(scale*s.zoom*radii[atoms[i][0]]/s.radius);
   if(current==null&&(size<(aligned?9:17)||avoid.some(b=>Math.hypot(b.x-pos.x,b.y-pos.y)<(aligned?16:21)))){
    a.hidden=true;continue
   }
   placeMarker(s,p[i],a,{bleed:-9});
   if(!a.hidden)avoid.push(pos)
  }
  if(glowingBond){
   const [u,v]=bonds[holidayBond];
   const lines=Array.from(glowingBond.children,(line,j)=>{
    const offset=bondOffset(holidayBond,j);
    const a=s.project(p[u].clone().add(offset)),b=s.project(p[v].clone().add(offset));
    return {line,a,b,x:(a.x+b.x)*.5,y:(a.y+b.y)*.5};
   });
   const left=Math.min(...lines.flatMap(({a,b})=>[a.x,b.x]))-10;
   const top=Math.min(...lines.flatMap(({a,b})=>[a.y,b.y]))-10;
   const right=Math.max(...lines.flatMap(({a,b})=>[a.x,b.x]))+10;
   const bottom=Math.max(...lines.flatMap(({a,b})=>[a.y,b.y]))+10;
   glowingBond.hidden=lines.every(({a,b,x,y})=>a.z>=1||b.z>=1||x<0||y<0||x>s.rect.w||y>s.rect.h);
   glowingBond.style.width=right-left+'px';
   glowingBond.style.height=bottom-top+'px';
   glowingBond.style.transform='translate('+left+'px,'+top+'px)';
   for(const {line,a,b,x,y} of lines){
    const dx=b.x-a.x,dy=b.y-a.y;
    line.style.width=Math.max(2,Math.hypot(dx,dy)*.82)+'px';
    line.style.transform='translate('+(x-left)+'px,'+(y-top)+'px) translate(-50%,-50%) rotate('+Math.atan2(dy,dx)+'rad)';
   }
  }
  ui.memory.moleculePose={key:m.id,q:s.group.quaternion.clone()}
 }
 function related(){
  const {path,gene,cell}=ui.state;
  if(path||gene){
   const name=path?pathways.get(path).title:geneTopics[gene][0];
   ui.panel.append(btn('← '+name,()=>ui.visit({...ui.state,molecule:undefined,bond:undefined}),'lesson-link'))
  }
  const codes=codonsFor(m.id);
  if(codes.length){
   const dest=geneRoute(cell,'translation',ui.state.part);
   const open=codon=>{ui.setRunning(false);ui.visit({...dest,codon})};
   const caption='Прочитать на рибосоме'+(dest.cell!==cell?' · '+cells.get(dest.cell).name:'');
   ui.panel.append(box(sub('Кодоны мРНК · 5′ → 3′'),row(...codes.map(c=>btn(c,()=>open(c),'read-codon',caption))),
    hint('Выберите кодон, чтобы подставить его вторым в учебный фрагмент мРНК.'+(dest.cell!==cell?' Откроется другая клетка, в зрелом эритроците рибосом нет.':''))))
  }else{
   const topics=geneticRoles(m.id).filter(k=>k!==gene);
   if(topics.length)ui.panel.append(sub('В генетике'),row(...topics.map(k=>{
    const dest=geneRoute(cell,k,ui.state.part);
    const label=geneTopics[k][0]+(dest.cell!==cell?' · '+cells.get(dest.cell).name:'');
    return btn(label,()=>ui.visit(dest))
   })))
  }
  if(junction){
   const steps=[];
   for(const p of pathways.values()){
    const idx=p.steps.findIndex(step=>junction.kinetics.includes(step.key));
    if(idx<0||p.key===path)continue;
    const dest=routeToPath(cell,p.key,idx);
    steps.push(btn(p.title+(cell===dest.cell?'':' · '+cells.get(dest.cell).name),()=>ui.visit(dest)))
   }
   if(steps.length)ui.panel.append(sub('Такая же связь в цепи'),row(...steps))
  }
  const specimen=specimenFor(m.id,cell);
  if(specimen)ui.panel.append(sub('В клетке'),btn(specimen.label,()=>ui.visit(specimen.dest),'lesson-link'));
  const joins=relatedTo(m.id,path);
  if(!joins.length)return;
  ui.panel.append(sub('В других процессах'));
  const chips=row();
  for(const j of joins){
   const dest=routeToPath(cell,j.path,j.index);
   const title=pathways.get(j.path).title;
   const label=title+(dest.cell===cell?'':' · '+cells.get(dest.cell).name);
   chips.append(btn(label,()=>ui.visit(dest),'',label+' — '+j.enzyme))
  }
  ui.panel.append(chips)
 }
 function bondDetail(i){
  const [a,b,n]=bonds[i],ar=aromatic.includes(i);
  const intro=ar?'В ароматической системе электроны распределены между несколькими атомами кольца.':kinds[n];
  const angle=[];
  for(const [u,v] of [[a,b],[b,a]]){
   const other=edges[u].filter(j=>j!==i).sort((x,y)=>Number(hasH(x))-Number(hasH(y)))[0];
   if(other==null)continue;
   const c=bonds[other][0]===u?bonds[other][1]:bonds[other][0];
   const phi=V().subVectors(p[v],p[u]).angleTo(V().subVectors(p[c],p[u]))*180/Math.PI;
   angle.push([v,u,c].map(id=>atoms[id][0]+(id+1)).join('–')+'   '+pretty(phi)+'°')
  }
  const info=box(sub(ar?'Ароматическая система':order[n]+' связь'),head(chemicalBond(i)+'  ·  '+length(i)),
   text(intro+(level()===2&&!ar?' '+valence[n]:'')));
  if(i===junction?.bridge){
   const {link,acceptor,donor}=junction;
   const dna=m.id==='dapa';
   info.append(sub((dna?'Фосфодиэфирная связь ':'Гликозидная связь ')+link));
   const basic=dna?'Фосфат соединяет два сахара соседних нуклеотидов ДНК.':'Через этот атом кислорода соединены два звена. Так же устроен участок цепи '+({glucosyl:'гликогена',cellulose:'целлюлозы',chitin:'хитина'})[junction.id]+'.';
   const where=dna?'O'+(acceptor+1)+' у C3′ первого сахара связан с P'+(donor+1)+'. Второй конец фосфатного мостика ведёт к C5′ соседнего сахара.':
    'C'+(donor+1)+' занимает положение 1 в первом кольце. Через O'+(acceptor+1)+' он соединён с углеродом в положении 4 второго кольца.';
   info.append(text(level()===0?basic:where));
   if(level()>0)info.append(hint('Цифры в названии связи указывают положения в звене. Подписи на модели нумеруют атомы всей молекулы.'))
  }
  if(level()>0){
   if(angle.length)info.append(hint('Угол '+angle.join(' · ')));
   info.append(hint('Длина между ядрами в модели. 1 пм = 10⁻¹² м.'+(level()===2?' Геометрия зависит от конформации и окружения.':'')))
  }
  return info
 }
 function build(){
  const {panel,tools,foot}=ui;
  panel.append(sub(m.group),head(m.name),el('div','mol-formula',m.text));
  if(m.id==='oxygen'&&ui.state.part==='hemoglobin'){
   panel.append(hint('Здесь показана свободная молекула O₂. В геме она обратимо связывается с железом. Длина связи O–O в этих состояниях может различаться.'))
  }
  if(aligned){
   panel.append(sub('Два остатка глюкозы · '+junction.link),
    text('Сравните красный O между кольцами с голубым C6 первого звена. Они находятся '+(sugar?'по одну сторону от кольца.':'по разные стороны от кольца.')),
    hint('Здесь C1 и C6 обозначают положения в первом звене, C4′ — во втором. Ракурс и масштаб сохраняются при переключении.'),
    row(btn('Вернуть вид сбоку',()=>compare(),'lesson-link'),btn('Закончить сравнение',()=>setBond(),'lesson-link')));
   tools.append(switcher(['α · Мальтоза','β · Целлобиоза'],sugar,changeSugar,'isomers'))
  }else if(current!=null){
   panel.append(bondDetail(current),btn('← Вся молекула',()=>setBond(),'lesson-link'))
  }else if(marked!=null){
   const [sym,q]=atoms[marked];
   const nearby=edges[marked].map(i=>btn(chemicalBond(i,true),()=>setBond(i)));
   if(traced===marked)panel.append(sub('Метка из реакции'));
   panel.append(box(sub(atomNames[sym]+' · '+(marked+1)),text('Формальный заряд '+(q>0?'+':'')+q+'. Связей в модели — '+nearby.length+'.'),row(...nearby)))
  }else{
   panel.append(text(m.note));
   const legend=el('div','atom-legend');
   for(const [symbol,n] of Object.entries(m.counts)){
    const field=el('span','');field.append(colorDot(symbol),symbol+' × '+n);
    field.title=atomNames[symbol];legend.append(field)
   }
   panel.append(legend);
   if(level()>0)panel.append(hint('Атомов — '+atoms.length+' · Связанных пар — '+bonds.length+(m.charge?' · Заряд '+(m.charge>0?'+':'')+m.charge:'')));
   if(level()===2)panel.append(hint('Показана одна пространственная форма. Длины вычислены по координатам модели. Цвета и радиусы в стержневой модели условны.'))
  }
  if(sugar>=0&&!aligned&&current==null)panel.append(btn('Сравнить α- и β-связи',()=>{compare();ui.refresh()},'lesson-link compare-sugar'));
  if(bonds.length){
   const items=bonds.map((_,i)=>[i,chemicalBond(i,true)+'   ·   '+length(i)]);
   panel.append(select([['','Выберите связь'],...items],current??'',value=>setBond(value===''?undefined:+value),'Межатомная связь'));
   if(current==null){
    const best=marked!=null?sorted.find(i=>edges[marked].includes(i)&&(hydrogen||!hasH(i))):sorted.find(i=>hydrogen||!hasH(i));
    if(best!=null)panel.append(btn('Приблизить '+chemicalBond(best)+(best===junction?.bridge?' · '+junction.link:''),()=>setBond(best),'lesson-cta'))
   }else{
    const j=(current+1)%bonds.length;
    if(j!==current)panel.append(btn('Следующая связь  →',()=>setBond(j),'lesson-cta'))
   }
   if(current==null&&!aligned){
    if(atoms.some((_,i)=>isH(i))&&atoms.some((_,i)=>!isH(i))){
     tools.append(mark(btn('Водород',()=>{hydrogen=!hydrogen;marked=null;ui.refresh()}),hydrogen))
    }
    tools.append(mark(btn('Объём',()=>{filling=!filling;bounds();ui.refresh()}),filling))
   }
   if(!filling&&!aligned)tools.append(mark(btn('Символы',()=>{signs=!signs;ui.refresh()}),signs));
   const instruction=holidayBond>=0&&current==null?'Вращайте молекулу и нажмите на светящуюся связь':
    current==null?'Выберите атом или связь на модели':'Вращайте связь для осмотра';
   foot.append(el('span','',instruction))
  }else{
   panel.append(hint('Отдельный ион. Ковалентных связей в этой модели нет.'));
   foot.append(el('span','','Радиус иона условный'))
  }
  related();paint();marks()
 }
 function pick(x,y){
  const match=s.hit(x,y,[buffer.atoms,buffer.rods])??s.hit(x,y,[context.atoms,context.rods]);
  if(!match)return;
  if(match.bond!=null){setBond(match.bond);return}
  const i=match.atom;
  if(aligned){setBond(junction.bridge);return}
  if(marked===i&&edges[i].length){setBond(edges[i][0]);return}
  if(current!=null)setBond(undefined);
  marked=i;ui.refresh();ui.panel.parentElement.scrollTop=0
 }
 // Search displayed atoms in the actual work area. In an open ring or a
 // gap between branches the next level should still be the nearest bond.
 function nearby(x,y){
  if(!bonds.length||current!=null)return;
  const {left,top,cx,cy}=s.rect;
  const distance=q=>{const p=s.project(q);return Math.hypot(p.x+left-(x??cx),p.y+top-(y??cy))};
  const match=x!=null?s.hit(x,y,[buffer.atoms,buffer.rods]):undefined;
  if(match?.bond!=null)return match.bond;
  let best=Infinity,index;
  for(const i of sorted){
   if(!hydrogen&&hasH(i))continue;
   const [a,b]=bonds[i];
   if(match?.atom!=null&&a!==match.atom&&b!==match.atom)continue;
   const d=distance(center(i));
   if(d<best){best=d;index=i}
  }
  return index??sorted[0]
 }
 function anchor(x,y,delta){
  if(current!=null)return {}; // Pin both ends of a measured bond.
  if(delta<=0||!bonds.length)return;
  const i=nearby(x,y);
  const p=s.project(center(i)),r=s.rect;
  // Steer gently into a nearby structure if the pointer is over space.
  if(Math.hypot(x-r.left-p.x,y-r.top-p.y)<.115*Math.min(r.w,r.h))return;
  return {x:r.left+p.x,y:r.top+p.y}
 }
 function advance(x,y){
  if(!bonds.length||current!=null)return;
  setBond(nearby(x,y))
 }
 return {
  title:m.label,scale:true,anchor,
  appearance:()=>({hydrogen,filling,signs,aligned,marked,exitZoom}),
  restoreAppearance(previous){
   ({hydrogen,filling,signs,aligned,marked,exitZoom}=previous);
   bounds()
  },
  get minimum(){return current!=null?Math.max(.93,detailZoom*.71):undefined},
  get limit(){return current!=null?Math.min(35,detailZoom*1.37):overviewLimit()},
  build,label,pick,advance,
  holidayLens:survival&&holidayBond>=0?()=>({
   zoom:s.zoom,limit:Math.max(s.zoom,1.45),frame:zoom=>s.adjust(zoom),
   focusBond:()=>setBond(holidayBond)
  }):undefined,
  instrument:{bond:setBond,atom:i=>{marked=i;paint();s.focus(p[i],clamp(radius*.53,1.35,6.8));ui.refresh()}},
  out(){
   if(aligned){setBond();return true}
   if(current==null)return false;
   const next=Math.min(s.zoom,exitZoom??overviewLimit());
   setBond(undefined,false);
   bounds();s.focus(null,next);
   return true
  },
  reset(){marked=null;filling=false;signs=hydrogen=true;ui.memory.moleculePose=null;pose();setBond()},
 }
}
