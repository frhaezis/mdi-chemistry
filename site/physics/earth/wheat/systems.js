import {V,tau,btn,el,box,hint,text,sub,row,range,select,switcher,readout,check,dispose,ink,note} from './widgets.js';
import {T,at,along,bundle,emit,pick,random,rotation,setOpacity} from './geometry.js';
import {deposit,names,pigmentColors,formulas} from './pigments.js';
import {axes,dot,cursor,peach,mint,gold,clamp,pct,fmt} from './plot.js';
import {fates,flashes} from './photochemistry.js';
import {electrons,protons,synthase} from './transport.js';

function antenna(api){
 const {s,panel,config:c,session}=api;
 const group=new T.Group();s.group.add(group);
 const lights=new T.Group();s.group.add(lights);
 const dye=new T.Group();s.group.add(dye);
 const pigments=[];
 const rnd=random(742);
 // One chloroplast LHCII trimer with 8 a, 6 b and 4 xanthophylls per
 // monomer. These are topological positions, not an atomic superposition.
 const shell=bundle(group,210,br=>{
  for(let j=0;j<3;j++){
   const angle=j*tau/3+Math.PI,cx=-2.35+1.24*Math.cos(angle),cy=1.24*Math.sin(angle);
   for(let i=0;i<5;i++){
    const a=tau*i/5;
    br.ball(V(cx+.9*Math.cos(a),cy+.86*Math.sin(a),-.46),V(.42,.82,.59),0x6da890,undefined,rotation(.43,.23,a))
   }
   for(let i=0;i<18;i++){
    const a=(i<8?i/8:(i-8)/10)*tau+j;
    const r=i<8?.48:.93;
    const key=i<8?'CLA':i<14?'CHL':['LUT','NEX','LUT','XAT'][i-14];
    pigments.push({key,point:V(cx+r*Math.cos(a),cy+r*Math.sin(a),.25+.68*rnd()),name:'LHCII · '+(j+1),angle:a,tilt:rnd()-.5})
   }
  }
  for(const [name,y] of [['CP43',1.22],['CP47',-1.22]]){
   br.ball(V(.84,y,-.6),V(1.34,.87,.8),0x5ca788);
   const count=name==='CP43'?13:16;
   for(let i=0;i<count;i++){
    const k=i===0?0:Math.sqrt(i/count),a=i*2.39996;
    pigments.push({key:'CLA',point:V(.95+1.04*k*Math.cos(a),y+.72*k*Math.sin(a),.1+.65*rnd()),name,angle:a,tilt:rnd()-.5})
   }
  }
  for(let i=0;i<10;i++){
   br.ball(V(3+i*.14,-.94+.5*(i%5),-.26),V(.62,.42,.71),i>4?0x527f98:0x729f8e)
  }
  for(const [name,x,y] of [['Pᴅ₁',2.97,.28],['Pᴅ₂',2.97,-.28],['Chlᴅ₁',3.65,.69],['Chlᴅ₂',3.65,-.69],['Pheoᴅ₁',4.44,.55],['Pheoᴅ₂',4.44,-.55]]){
   pigments.push({name,point:V(x,y,.49),key:name.startsWith('Pheo')?'PHO':'CLA',angle:y,tilt:y*.65})
  }
 });
 setOpacity(shell,.37);
 const br=bundle(group,2000,paint=>{
  pigments.forEach(({point:p,key,angle,tilt},i)=>{
   const q=rotation(.31+tilt,.45*Math.sin(i),angle);
   const add=(x,y,z=0)=>V(x,y,z).applyQuaternion(q).add(p);
   if(['CLA','CHL','PHO'].includes(key)){
    for(let j=0;j<4;j++){
     const a=j*tau/4;
     paint.ball(add(.125*Math.cos(a),.125*Math.sin(a)),V(.091,.11,.041),pigmentColors[key],i,q);
     paint.rod(add(.165*Math.cos(a),.165*Math.sin(a)),add(.165*Math.cos(a+tau/4),.165*Math.sin(a+tau/4)),.033,pigmentColors[key],i)
    }
    if(key!=='PHO')paint.ball(p,.064,0xe1ecac,i);
    paint.rod(add(-.115,-.09),add(-.23,-.27,-.28),.026,0x68ada5,i);
    paint.rod(add(-.23,-.27,-.28),add(-.14,-.37,-.67),.023,0x61929d,i);
   }else{
    let prev=add(0,-.55);
    for(let j=1;j<=9;j++){
     const end=add(.065*(j%2),-.55+j*.12,.07*Math.sin(j));
     paint.rod(prev,end,.052,pigmentColors[key],i);prev=end
    }
    paint.ball(prev,.1,pigmentColors[key],i);paint.ball(add(0,-.55),.1,pigmentColors[key],i)
   }
  })
 },2);
 const rings=Array.from({length:5},(_,i)=>emit(lights,i<3?0xffdc73:i===3?0x72eff4:0xff7c82,.12));
 const pulse=bundle(lights,40,()=>{},1);
 const selected=new T.Mesh(new T.TorusGeometry(.34,.026,8,36),new T.MeshBasicMaterial({color:0xffdb9c}));
 group.add(selected);
 let molecule,activeDye,route,stage,scrub;
 if(api.context?.pigment){
  c.start=pigments.findIndex(q=>q.key===api.context.pigment);
  c.nm=api.context.fromNm;c.progress=.03;c.batch=null;c.event=null
 }
 let selectedAtom=-1;
 const role={
  CLA:'Хлорин с магнием. Принимает и передаёт возбуждение. Хлорофиллы a есть и в реакционном центре.',
  CHL:'У хлорофилла b формильная группа заменяет метил при C7. Это расширяет диапазон поглощения антенны.',
  LUT:'Два лютеина связываются в центральных участках каждого мономера LHCII. Участвуют в сборе света и фотозащите.',
  NEX:'Неоксантин содержит алленовую группу. Расположен у края комплекса и взаимодействует с хлорофиллами b.',
  XAT:'Виолаксантин может переходить через антераксантин в зеаксантин при закислении люмена.',
  PHO:'В центре феофитина нет Mg. Феофитин активной ветви D1 принимает электрон при разделении зарядов.'
 };
 function model(){
  const {quick=.05,damage=0,open=.81}=session.conditions;
  return fates({qE:c.quench?Math.max(1.55,quick):quick,damage,open})
 }
 // A batch always belongs to the displayed PAM conditions.
 if(c.decay!==model().lifetime){c.batch=null;c.event=null}
 c.decay=model().lifetime;
 let occurrence=c.event??'chem';
 function network(){
  const sel=pigments[c.start];
  // Pheophytin can be inspected like any pigment, but it is the D1
  // acceptor in this model, not an excitation donor to a chlorophyll.
  const initial=sel.key==='PHO'?85:c.start,core=pigments[initial].point.y>0?54:67;
  const base=Math.floor(initial/18)*18;
  // A localized trajectory represents one realization of an ensemble.
  const path=initial<54?[initial,...(initial%18>=14&&c.trial%2===0?[base+9]:[]),base+(c.trial+2)%8,
    core+7,core+1,core+5,85]:initial<83?[initial,core+5,85]:[initial,85];
  route=path.map(i=>pigments[i].point);
  if(occurrence!=='chem')route=route.slice(0,Math.max(1,route.length-3));
  if(occurrence==='heat'&&initial<54){
   // Alternative illustrations of local dissipation. Neither selects
   // a different ensemble rate or claims a resolved pathway.
   const near=pigments[base+14].point;
   route.push(c.ct?at(route.at(-1),near,.47):near)
  }
  if(route.length===1)route.push(route[0].clone().add(V(0,.1,0)));
  selected.position.copy(sel.point);selected.quaternion.copy(rotation(.31+sel.tilt,.45*Math.sin(initial),sel.angle));
  s.redraw()
 }
 function paint(t){
  if(activeDye)return;
  for(const o of rings)o.visible=false;
  pulse.begin();
  const pos=along(route,clamp((t-.12)/.68));
  if(t<.12){
   rings[0].visible=true;rings[0].position.copy(at(route[0].clone().add(V(-.67,1.56,0)),route[0],t/.12));
  }else if(t<.8){
   for(let i=0;i<3;i++){
    const u=clamp((t-.12)/.68+(i-1)*.067);
    rings[i].visible=true;rings[i].position.copy(along(route,u));rings[i].scale.setScalar(i===1?1.14:.72)
   }
   for(let i=1;i<route.length;i++)
    pulse.rod(route[i-1],route[i],.019,0xf6d888);
  }else{
   const u=(t-.8)/.2;
   if(occurrence==='chem'){
    rings[3].visible=rings[4].visible=true;
    rings[3].position.copy(at(pigments[85].point,pigments[87].point,u));
    rings[4].position.copy(pigments[83].point)
   }else{
    rings[4].visible=true;
    rings[4].position.copy(pos).add(occurrence==='fluor'?V(1.1*u,2*u,.8*u):V(0,0,.1));
    rings[4].scale.setScalar(occurrence==='fluor'?1:1.55*(1-u))
    if(occurrence==='heat'){
     for(let i=0;i<9;i++){
      const a=i*tau/9;
      pulse.ball(pos.clone().add(V(Math.cos(a)*u*.65,Math.sin(a)*u*.65,.16)),.072*(1-u),0xf8a45f)
     }
     if(c.ct&&c.start<54){
      rings[3].visible=true;rings[3].position.copy(pos).add(V(.31,.1,.1));
      rings[3].scale.setScalar(1.55*(1-u))
     }
    }
   }
  }
  if(occurrence==='chem')rings[3].scale.setScalar(1);
  pulse.end();
  const word=t<.12?'Поглощение · фс':t<.8?'Миграция возбуждения · пс':
   ({chem:'D1 · P680⁺ и Pheo⁻',heat:'Тепло',fluor:'Флуоресценция'})[occurrence];
  if(stage&&stage.textContent!==word)stage.textContent=word;
  scrub?.(Math.round(t*1000))
 }
 function detail(on){
  activeDye=on;lights.visible=group.visible=!on;dye.visible=on;
  s.reset();
  if(on){
   dispose(dye);
   molecule=deposit(dye,pigments[c.start].key);selectedAtom=-1;
   s.bounds(molecule.radius,.1)
  }else{
   s.frame(10.65,7);network()
  }
  api.refresh(true)
 }
 function choose(i,zoom=false){
  c.start=i;c.nm=null;c.batch=null;c.event=null;occurrence='chem';network();c.progress=.18;
  if(zoom||activeDye)detail(true);
  else api.refresh()
 }
 function series(n){
  const p=model(),r=random(Math.imul(++c.trial,0x9e3779b1));
  const runs=Array.from({length:n},()=>{const x=r();return x<p.chem?'chem':x<p.chem+p.fluor?'fluor':'heat'});
  occurrence=c.event=runs[0];c.batch=n===1?null:runs;c.progress=0;network();api.refresh();api.play()
 }
 function build(){
  const sel=pigments[c.start],p=model();
  if(activeDye){
   panel.append(sub(sel.name),row(btn('← К антенне',()=>detail(false),'lesson-link')),el('div','w-large',formulas[sel.key]),text(role[sel.key]),
    hint('wwPDB CCD · '+sel.key+' · '+(molecule.pdb==='ideal'?'идеализированные координаты':'PDB '+molecule.pdb)+'. Без атомов водорода. Нажмите атом, чтобы узнать его обозначение.'));
   const card=el('output','w-message');panel.append(card);
   if(selectedAtom>=0){
    card.textContent='Атом '+molecule.atoms[selectedAtom];
    api.tag(card.textContent,molecule.coords[selectedAtom].clone().add(V(0,1.3,0)),null,'hot')
   }
   api.caption(names[sel.key]+' · '+sel.name);return
  }
  panel.append(select(['LUT','NEX','XAT','CHL','CLA','PHO'].map(key=>[key,names[key]]),sel.key,key=>choose(pigments.findIndex(q=>q.key===key)),'Начальный пигмент'));
  const close=btn('Рассмотреть молекулу',()=>detail(true),'lesson-cta');
  const label=el('div','w-muted',(c.nm?c.nm+' нм · ':'')+sel.name+' · '+names[sel.key]);
  panel.append(label,close);
  if(sel.key==='PHO')panel.append(hint('Выбран акцептор электрона. Возбуждение начинается на хлорофилле ветви D1.'));
  stage=el('div','lesson-sub');panel.append(box(stage,hint('Золотистый ореол показывает распределение энергии. Голубой и розовый отмечают разделённые заряды.')));
  panel.append(row(btn('Один фотон',()=>series(1)),btn('Серия из 256',()=>series(256))));
  panel.append(check('Усилить тушение qE',c.quench,on=>{
   c.quench=on;c.decay=model().lifetime;series(c.batch?256:1)
  }));
  if(session.conditions.quick!=null)panel.append(hint('Условия записи PAM · qE '+fmt(session.conditions.quick,2)+' · qL '+fmt(session.conditions.open,2)+(c.quench?' · добавлено тушение':'')));
  const freq=key=>c.batch?c.batch.filter(v=>v===key).length/c.batch.length:p[key];
  readout(panel,[['Фотохимия',pct(freq('chem'),1)],['Флуоресценция',pct(freq('fluor'),1)],['Тепло',pct(freq('heat'),1)],['Время жизни',fmt(p.lifetime,3)+' нс']]);
  panel.append(hint(c.batch?'Частоты в серии. В кадре один из 256 исходов.':c.event?'Вероятности в модели. В кадре отдельная траектория.':'Вероятности в модели. Первый показ следует ветви фотохимии.'),
   note('Два механизма тушения · гипотезы',hint('Показана ветвь рассеяния в LHCII. Сравните перенос возбуждения к каротиноиду и короткоживущую пару с переносом заряда. Для обеих гипотез задана одна скорость тушения.'),
    row(...['Перенос энергии','Перенос заряда'].map((name,k)=>btn(name,()=>{
     c.ct=!!k;if(c.start>=54)c.start=1;
     c.batch=null;c.event=occurrence='heat';c.progress=0;network();api.refresh();api.play()
    })))),
   note('Соседние пигменты',...pigments.map((b,i)=>({i,b,d:b.point.distanceTo(sel.point)})).sort((a,b)=>a.d-b.d).slice(1,5)
    .map(({i,b})=>row(btn(b.name+' · '+names[b.key],()=>choose(i),'lesson-link'))),
    hint('Расположение пигментов и вероятности условны. Возбуждение может поступать прямо на Chl a, минуя Chl b.')),
   hint('Антенна LHCII передаёт возбуждение к CP43 или CP47. В реакционном центре при участии хлорофиллов ветви D1 появляется разделение зарядов.'));
  api.link('Цикл Кока',()=>api.change(1));api.link('Перейти к фотозащите',()=>api.go('stress',1));
  api.legend(['Chl a','#74d991'],['Chl b','#b1d560'],['Ксантофиллы','#ffb956']);
  for(const [name,p] of [['LHCII',V(-2.2,2.38,0)],['CP43',V(.86,2.17,0)],['CP47',V(.86,-2.16,0)],['РЦ · D1',V(3.58,1.52,0)]])api.tag(name,p);
  scrub=api.scrub('Возбуждение',1000,Math.round(c.progress*1000),v=>{c.progress=v/1000;paint(c.progress)},n=>n<120?Math.round(n*1.6)+' фс':fmt(.2+(n-120)*.065,1)+' пс');
  paint(c.progress)
 }
 s.frame(10.65,7);network();
 return {get title(){return activeDye?names[pigments[c.start].key]:'Антенна ФСII'},build,
  get scale(){return !!activeDye},
  tick(dt){
   if(activeDye)return false;
   if(c.progress>=1)c.progress=0;
   c.progress=Math.min(1,c.progress+dt/8);paint(c.progress);
   if(c.event&&c.progress>=1)api.stop();
   return true
  },
  pick(x,y){
   const id=pick(s,x,y,activeDye?molecule.br:br);
   if(!Number.isInteger(id))return;
   if(activeDye){selectedAtom=id;api.refresh()}else choose(id,true)
  },
  advance(){if(!activeDye)detail(true)},
  out(){if(activeDye){detail(false);return true}},
  reset(){c.progress=0;c.quench=false;c.batch=null;c.event=null;occurrence='chem';network()}
 }
}

function oxygen(api){
 const {s,panel,config:c}=api;
 const {positions:p,atoms,br,coords}=deposit(s.group,'OEX');
 const waters=ink(s.group,64,2),spark=emit(s.group,0xffcf75,.23);
 const inputs=[
  [p.MN4,V(4.44,-1.7,.64)],[p.MN4,V(3.2,-.91,2.77)],
  [p.CA1,V(-1.43,-3.3,-1.71)],[p.CA1,V(.87,-2.61,-2.8)]
 ];
 const residues=[['D1-Asp170',p.MN4,V(4.1,.4,-.79)],['D1-His332',p.MN1,V(-4.3,-.88,1.63)],
  ['CP43-Glu354',p.MN3,V(.54,2.7,.19)],['D1-Glu333',p.MN2,V(-3.92,2.78,-.31)]];
 bundle(s.group,60,b=>{
  for(const [name,site,q] of residues){
   b.rod(site,q,.058,0x829eaa);
   b.ball(q,.35,name.includes('His')?0x7699ed:0xde8974);
   const v=q.clone().multiplyScalar(1.33);b.rod(q,v,.106,0x99aabe);b.ball(v,.3,0x779096)
  }
 });
 s.bounds(4.55,.1);
 let chart,caption,stats,impulse,history,selected=-1,timer=1;
 const states=['S₀','S₁','S₂','S₃'];
 function render(){
  const n=c.flash,oxygen=n%4===3;
  const pulse=oxygen&&timer<.42;
  const stage=(n+1)%4;
  const prev=n%4;
  const released=oxygen&&!pulse;
  if(caption){
   caption.textContent=!n?'Темнота · S₁':states[prev]+' → '+(pulse?'[S₄]':states[stage])+(released?' + O₂':'');
   stats(n,Math.floor((n+1)/4),pct(history[n].yield,1));
   impulse.textContent=n===16?'Новая серия · вспышка 1':'Вспышка '+(n+1)
  }
  waters.begin();
  const oColor=c.waterLabel?0x53dfea:0xed6049;
  for(let i=0;i<4;i++){
   const [site,q]=inputs[i],dest=q.clone();
   // Only the water ligands are displaced for the illustrative exchange.
   if(i===1&&stage===3)dest.lerp(p.MN1,.1);
   waters.rod(site,dest,.056,0xa0bdd6);
   waters.ball(dest,.36,oColor,'W'+(i+1));
   for(const direction of [-1,1]){
    const h=dest.clone().add(V(direction*.58,-.38,.26));
    waters.rod(dest,h,.085,0xcacdd2);waters.ball(h,.17,0xe9efff)
   }
  }
  if(released){
   const z=clamp((timer-.42)/.58);
   const a=V(.51+.96*z,-1.3-2.22*z,2.18);
   const b=a.clone().add(V(1.2,.22,0));
   waters.ball(a,.43,oColor);waters.ball(b,.43,oColor);
   for(const d of [-.096,.096])waters.rod(a.clone().add(V(0,d,0)),b.clone().add(V(0,d,0)),.066,0xe9b499)
  }
  spark.visible=timer<1;
  spark.position.copy(at(p.MN1,V(-4.5,2.53,0),timer));
  waters.end();chart?.paint();s.redraw()
 }
 function flash(n,animate=true){
  c.flash=n>16?1:n;
  timer=animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches?0:1;
  render();
  if(timer<1)api.play()
 }
 function build(){
  history=flashes(16,c.miss,c.double);
  caption=el('div','w-large');impulse=btn('',()=>flash(c.flash+1),'lesson-cta');
  panel.append(caption,impulse,row(btn('Темнота · S₁',()=>flash(0,false)),btn('Четыре оборота',()=>flash(16,false))));
  stats=readout(panel,[['Вспышка'],['Молекул O₂ на ФСII¹'],['Выход ансамбля']]);
  panel.append(hint('¹ Идеальный центр начинает с S₁. Каждый фотохимический оборот отнимает один электрон. Третья вспышка приводит через [S₄] к выделению O₂.'));
  panel.append(range('Пропуски',0,35,100*c.miss,1,v=>{c.miss=v*.01;history=flashes(16,c.miss,c.double);render()},v=>v+' %'),
   range('Двойные срабатывания',0,18,100*c.double,1,v=>{c.double=v*.01;history=flashes(16,c.miss,c.double);render()},v=>v+' %'));
  panel.append(sub('В какую молекулу внесём ¹⁸O?'),switcher(['H₂¹⁸O','C¹⁸O₂'],c.waterLabel?0:1,i=>{c.waterLabel=i===0;api.refresh()}),
   hint(c.waterLabel?'После обмена субстратной воды метка попадает в O₂. Голубой цвет обозначает ¹⁸O.':'Метка CO₂ непосредственно не переходит в O₂ фотосистемы. Дальнейший обмен кислорода с водой здесь выключен.'),
   note('Координация · гипотеза',text('Четыре Mn и один Ca образуют кластер с оксо-мостиками. Окружение и воды W1–W4 показаны схематично. Положение шестого кислорода, образование связи O–O и судьба отдельных лигандов остаются предметом исследований.'),hint('Координаты ядра · PDB 3ARC. Показан один каркас, без приписывания ему всех промежуточных структур. Это серия однооборотных вспышек, у PAM другой протокол.')));
  api.link('К переносу электрона',()=>api.change(2));
  api.legend(['Mn','#bb87ec'],['Ca','#e9c881'],['O','#f26861'],['H','#e8f4ff']);
  if(selected>=0)api.tag(atoms[selected],coords[selected].clone().add(V(0,.84,.21)),null,'hot');
  else{
   api.tag('Mn₄CaO₅',V(-.5,3.8,0));
   api.tag('Ca',V(-1.72,-1.97,-1.58),null,'hot')
  }
  chart=api.graph({name:'Доля ФСII с выходом O₂ за одну вспышку',key:d=>flash(clamp(c.flash+d,0,16),false),
   draw(g,w,h){
    const {x,y,value,bottom}=axes(g,w,h,{x0:0,x1:17,xticks:w<450?[1,3,7,11,15]:Array.from({length:16},(_,i)=>i+1),title:'O₂ / ФСII',legend:'Вспышки · 1–16',left:26});
    for(let i=1;i<=16;i++){
     g.fillStyle=i>c.flash?'#7b9ca82f':i===c.flash?peach:mint;
     const a=y(history[i].yield);
     const bar=.59*(x(1)-x(0));g.fillRect(x(i)-.5*bar,a,bar,bottom-a);
     if(i%4===3)dot(g,x(i),y(1),2.6,gold)
    }
    cursor(g,x(c.flash),20,bottom,y(history[c.flash].yield));
    return px=>clamp(Math.round(value(px)),0,16)
   },change:i=>flash(i,false)});
  api.caption('Mn₄CaO₅ · сторона люмена');
  render()
 }
 return {title:'Цикл Кока',build,scale:false,limit:4,advance:()=>flash(c.flash+1),
  tick(dt){if(timer>=1)return false;timer=Math.min(1,timer+dt/1.6);render();return true},
  pick(x,y){const i=pick(s,x,y,br);if(i!=null){selected=i;api.refresh()}else flash(c.flash+1)},
  reset(){flash(0,false)}
 }
}
export function experiment(api){
 const c=api.config;
 if(c.start==null)Object.assign(c,{start:14,trial:0,progress:.28,flash:0,miss:.09,double:.025,waterLabel:true,quench:false});
 return {tabs:['Антенна','Цикл Кока','Электрон','Протоны','АТФ'],subtitle:'Хлоропласт · Исследователь',
  scene:index=>[antenna,oxygen,electrons,protons,synthase][index](api),
  note:'Хлоропласт пшеницы. Белковые домены, расстояния между переносчиками и кинетика показаны условно. В крупном плане доступны координаты отдельных компонентов wwPDB. Это структурные аналоги из разных организмов. Ориентация в антенне и промежуточные стадии моделируются.',
  sources:[['LHCII · PDB 1RWT','https://www.rcsb.org/structure/1RWT'],['Цикл Кока и структуры состояний','https://doi.org/10.1038/s41586-018-0681-2'],['Кластер OEX · PDB 3ARC','https://www.rcsb.org/structure/3ARC'],['Координация на b₆f · Plant Cell','https://academic.oup.com/plcell/article/36/10/4065/7658668']]}
}
