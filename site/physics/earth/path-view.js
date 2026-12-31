import {isMesophyll} from '../../shared/cells/cell-paths.js';
import * as T from '../../engine/three.module.min.js';
import {btn,el,dispose} from './study-space.js';
import {row,sub,head,hint,text,box,switcher,select,range} from './study-tools.js';
import {molecules} from '../../molecular-registry.js';
import {cells} from '../../shared/cells/models.js';
import {geneRoute} from './study-index.js';
import {level,activity,conditions,parameters,flowLabel as format} from '../../shared/cells/education.js';
import {pathways,routeToPath,participants,region,budget} from './pathways.js';
import {tracer} from './trace-panel.js';
import {chemical,equation,reagentText,transfers} from './reactions.js';
import {joins} from './polymer-ends.js';
import {reactionSpace} from './reaction-space.js';
import {integrated,membraneSystem} from './membrane-system.js';
import {exocytosis} from './exocytosis.js';
import {wheatProducts} from './wheat-products.js';

const abbreviated=new Set(['hydrolysis','transport','atp','amino','translation','secretion','respiration','light','sugars']);
const omit=new Set(['proton','electron','water','atp','adp','amp','phosphate','ppi','nad','nadh','gtp','gdp','nadp','nadph']);
const content=p=>new Set(p.steps.flatMap(participants));
const elementTotals=side=>{
 const counts=new Map();
 for(const {key,n} of side){
  const m=chemical(key);
  for(const [a,count] of Object.entries(m.counts))counts.set(a,(counts.get(a)||0)+n*count);
  counts.set('Заряд',(counts.get('Заряд')||0)+n*m.charge)
 }
 return counts
};
function balance(step,part){
 const a=elementTotals(step.left),b=elementTotals(step.right);
 const section=el('details','reaction-check');
 section.append(el('summary','','Баланс атомов и заряда'));
 const table=el('table'),title=el('tr');
 for(const name of ['','Слева','Справа'])title.append(el('th','',name));
 table.append(title);
 for(const name of [...a.keys()].sort((x,y)=>Number(x==='Заряд')-Number(y==='Заряд'))){
  const line=el('tr');
  line.append(el('th','',name),el('td','',a.get(name)),el('td','',b.get(name)));table.append(line)
 }
 if([...step.left,...step.right].some(v=>chemical(v.key).example))section.append(hint('Для обеих сторон взят один и тот же короткий фрагмент цепи со свободным концом. Остальные звенья не включены в подсчёт.'));
 section.append(text(equation(step,true,part)),table,hint('Для выбранных форм веществ. Протоны в уравнении учитывают заряд и состав, поток через мембрану показан отдельно.'));
 return section
}
function neighbors(path){
 const own=content(path);
 return path.links.map(id=>{
  const p=pathways.get(id),shared=[...content(p)].filter(a=>own.has(a));
  const common=shared.filter(a=>!omit.has(a));
  const pair=common.length?common:shared;
  const first=p.steps.findIndex(s=>participants(s).some(k=>pair.includes(k)));
  return {p,label:pair.slice(0,3).map(k=>chemical(k).label).join(' · '),index:Math.max(first,0)}
 })
}

export function createView(ui,anchor){
 const path=pathways.get(ui.state.path),{cell}=ui.state,s=ui.glass;
 const secretory=path.key==='secretion',mechanism=secretory||integrated(path.key),related=neighbors(path),host=cells.get(cell);
 const memory=ui.memory[path.key]??={positions:{},view:mechanism?'Процесс':'Реакция'};
 const choices=mechanism?['Процесс','Реакция','Схема']:['Реакция','Схема'];
 if(ui.state.trace!=null)memory.view='Реакция';
 let current=ui.state.step,step=path.steps[current],model,body,slider,readout,status;
 const wheat=cell==='syria'&&['light','calvin'].includes(path.key);
 const light=path.key==='light';
 const guide=wheat&&ui.wheat?.();
 if(guide&&light&&ui.state.trace==null)memory.view='Процесс';
 let product='',leaving=false;
 const start=()=>secretory?({motor:.48,fusion:.50,calcium:.218})[step.key]:.11;
 let t=memory.positions[current]??start();
 if(guide?.auto)t=0;
 if(mechanism&&anchor?.complex===step.key&&!anchor.returning){
  memory.view='Процесс';
  t=memory.positions[current]=(anchor.elapsed/7)%1
 }
 const en=()=>memory.view==='Процесс';
 const diagram=()=>memory.view==='Схема';
 const speed=()=>passive()&&en()?1:Math.abs(activity(path));
 const focus=()=>participants(step).includes(path.focus)?path.focus:participants(step).find(k=>molecules.has(k));
 function choose(i){
  ui.memory[path.key].positions[current]=t;
  const origin=ui.state.part;
  const here=region(step,cell,origin)[1];
  current=i;step=path.steps[i];t=guide?.auto?0:memory.positions[i]??start();
  // Follow the step between compartments. Keep an explicit anchor
  // (e.g. the ribosome on the ER) across substeps at the same site.
  const follow=origin===here&&here!==region(step,cell,origin)[1];
  ui.change(routeToPath(cell,path.key,current,follow?undefined:origin));
  mount(true);ui.refresh();ui.panel.parentElement.scrollTop=0
 }
 function display(choice){
  if(choice==='Процесс'&&ui.state.trace!=null)ui.change({...ui.state,trace:undefined});
  memory.view=choice;mount(true);ui.refresh()
 }
 function selectTrace(index){
  if(index!==ui.state.trace)ui.memory.trail=[];
  ui.change({...ui.state,trace:index});
  if(!en()&&!diagram()){
   model.paint(t);s.redraw();ui.refresh()
  }else display('Реакция');
  ui.panel.querySelector('.trace-box')?.scrollIntoView({block:'nearest'})
 }
 function mount(reset=false){
  if(body){dispose(body);body.removeFromParent()}
  if(reset)s.reset();
  body=new T.Group();s.group.add(body);
  const process=secretory?exocytosis:membraneSystem;
  model=product?wheatProducts(ui,body,product):en()?process(ui,body,path,step,choose):reactionSpace(ui,body,step,selectTrace);
  model.paint(t);
  s.redraw()
 }
 mount();
 function destination(choice){
  if(guide)guide.auto=false;
  product=choice;t=choice?0:.85;
  if(choice)memory.view='Реакция';
  mount(true);ui.refresh();ui.setRunning(!!choice);
  ui.panel.parentElement.scrollTop=0
 }
 function carbon(){
  return ui.visit({cell,part:'chloroplast',path:'calvin',step:0,trace:27})
 }
 function selectReaction(i){memory.view=mechanism?'Процесс':'Реакция';choose(i)}
 function switchPath({p,index}){
  const dest=routeToPath(cell,p.key,index);
  ui.visit(dest)
 }
 function map(){
  const map=el('div','path-map scrollable'),nodes=el('div','step-map');
  map.append(sub(abbreviated.has(path.key)?'Выберите реакцию':'Этапы пути'),head(path.title));
  const net=budget(path);
  if(net){
   const summary=box(sub('Суммарно за один проход'),reagents(net));
   if(level()>0)summary.append(hint('После сокращения общих веществ с учётом числа повторов каждого этапа.'));
   if(level()>1)summary.append(balance(net));
   map.append(summary)
  }
  map.append(nodes);
  path.steps.forEach((stage,i)=>{
   const item=btn('',()=>selectReaction(i),'mapped-step');
   item.setAttribute('aria-current',String(i===current));
   const content=el('span');
   content.append(el('strong','',stage.title),el('span','',level()===0?region(stage,cell,ui.state.part)[0]:equation(stage,false,ui.state.part)));
   item.append(el('span','step-count',String(i+1).padStart(2,'0')),content);
   if(stage.times>1)item.append(el('span','step-yield','×'+stage.times));
   nodes.append(item)
  });
  const targets=el('div','linked-paths');
  for(const item of related){
   const {p,label}=item;
   const node=btn('',()=>switchPath(item));
   node.append(el('strong','',p.title));
   if(label)node.append(el('span','',label));
   if(!p.rule(host))node.append(el('span','',cells.get(p.fallback).name));
   targets.append(node)
  }
  map.append(sub('Связанные пути'),targets);
  ui.labels.append(map);
  const selected=nodes.children[current];
  if(selected.offsetTop>map.clientHeight*.65)map.scrollTop=selected.offsetTop-70
 }
 function reagents(r=step){
  const result=el('div','reaction-formula');
  for(const side of [r.left,r.right]){
   if(side===r.right)result.append(el('span','react-arrow',r.reversible?'⇄':'→'));
   side.forEach(({key,n},i)=>{
    if(i>0)result.append(el('span','react-plus','+'));
    const m=chemical(key),name=reagentText(r,{key,n},side===r.right,false,ui.state.part);
    result.append(m.graph?btn(name,()=>ui.openMolecule(key),'reagent',m.name):el('span','reagent',name))
   })
  }
  return result
 }
 function learn(){
  const {panel}=ui,grade=level(),count=path.steps.length;
  if(product){
   const starch=product==='starch';
   panel.append(sub('Судьба углерода'),head(starch?'Синтез крахмала':'Экспорт углерода'),
    text(starch?'В строме из триозофосфатов образуются гексозофосфаты. АДФ-глюкоза отдаёт остаток глюкозы растущей цепи крахмала.':
     'Триозофосфат покидает строму в обмен на неорганический фосфат. В цитозоле его углерод может войти в состав сахарозы.'),
    btn(starch?'Экспорт углерода':'Синтез крахмала',()=>destination(starch?'export':'starch'),'lesson-cta'),
    btn('← Цикл Кальвина',()=>destination(''),'lesson-link'));
   return
  }
  const [place]=region(step,cell,ui.state.part);
  panel.append(sub(path.group),head(path.title));
  if(count>1){
   const nav=el('div','step-picker');
   const previous=btn('‹',()=>choose(current-1),'','Предыдущая реакция');
   const next=btn('›',()=>choose(current+1),'','Следующая реакция');
   previous.disabled=current===0;next.disabled=current===count-1;
   const menu=select(path.steps.map((r,i)=>[i,(i+1)+' из '+count+(i===current?'':'  ·  '+r.title)]),current,j=>choose(+j),'Выберите реакцию');
   nav.append(previous,menu,next);panel.append(nav)
  }
  if(wheat&&current===count-1){
   if(light)panel.append(btn('АТФ и НАДФН → цикл Кальвина',carbon,'lesson-cta'));
   else panel.append(sub('Судьба углерода'),row(
    btn('Синтез крахмала',()=>destination('starch'),'lesson-cta'),
    btn('Экспорт углерода',()=>destination('export'),'lesson-cta')),
    hint('На три CO₂ расходуются девять АТФ и шесть НАДФН. Один из шести триозофосфатов можно вывести из цикла.'))
  }
  if(wheat&&light&&current===0&&en()){
   panel.append(btn('Проследить кислород воды → O₂',()=>selectTrace(0),'lesson-link'))
  }
  if(grade===0)panel.append(text(path.intro));
  if(secretory&&en()){
   panel.append(text(({
    motor:isMesophyll(cell)?'Миозин переносит пузырёк вдоль нити актина.':'Кинезин шагает по микротрубочке и тянет за собой пузырёк с белками.',
    fusion:'Rab помогает доставить пузырёк к нужному участку. Белки SNARE сближают мембраны. Через открывшуюся пору груз выходит наружу.',
    calcium:cell==='beta'?'Вход ионов кальция запускает слияние секреторной гранулы с мембраной. Золотистые частицы внутри гранулы обозначают инсулин.':'В регулируемой секреции повышение концентрации Ca²⁺ в цитоплазме может запустить слияние. Здесь показан пример с поступлением Ca²⁺ из внешней среды.'
   })[step.key]));
   if(step.key==='calcium'&&cell!=='beta')panel.append(btn('Увидеть выделение инсулина в β-клетке',()=>ui.visit(routeToPath('beta','secretion',current)),'lesson-link'))
   if(step.key!=='motor')panel.append(hint('Проведите ползунок до конца и проследите за бирюзовым слоем. Размеры и время условны.'))
  }
  const card=box(sub(step.title+(grade&&step.times>1?'  ×'+step.times:'')));
  if(grade===0){
   const help=el('details','stage-note');
   help.append(el('summary','','Как идёт реакция'),text(step.enzyme),hint(step.note));
   card.append(help)
  }else card.append(el('strong','enzyme',step.enzyme));
  card.append(reagents());
  const more=step.place==='solution'?btn(path.control==='buffer'?'Изменить pH раствора':'Изменить активность фермента',ui.openExperiment,'lesson-link'):btn('В клетке · '+place,()=>ui.visit({...ui.state,sites:true}),'lesson-link');
  card.append(more);panel.append(card);
  if(step.detail&&ui.state.trace==null){
   const n=pathways.get(step.detail).steps.length;
   panel.append(btn('Раскрыть по шагам · '+n,()=>ui.visit(routeToPath(cell,step.detail)),'lesson-cta expand-step'))
  }
  if(path.key==='regeneration'&&ui.state.trace==null){
   panel.append(btn('← Весь цикл Кальвина',()=>ui.visit(routeToPath(cell,'calvin',3)),'lesson-link'))
  }
  const join=joins[step.key];
  if(join){
   const {link,bridge,example}=join;
   const title=example==='dapa'?'Фосфодиэфирная связь':'Гликозидная связь';
   panel.append(hint('Показан конец цепи. Из '+(step.key==='gp'?'n + 1 звеньев остаётся n.':'n звеньев получается n + 1.')+' Связь между соседними звеньями можно рассмотреть на модели со свободными концами.'),
    btn(title+' '+link,()=>ui.visit({...ui.state,molecule:example,bond:bridge}),'lesson-cta chain-junction'))
  }
  const marker=tracer(ui,step,selectTrace);
  if(marker)panel.append(marker);
  if(grade>0){
   panel.append(text(step.note),hint(grade===1?path.exam:path.advanced));
   if(grade>1)panel.append(balance(step,ui.state.part))
  }else if(!mechanism){
   panel.append(hint('Выберите вещество в записи реакции и рассмотрите его строение. Стрелка показывает, что образуется из исходных веществ.'))
  }
  if(['translation','replication'].includes(path.key))panel.append(btn(path.key==='translation'?'Считать кодоны мРНК':'Раскрыть спираль ДНК',()=>ui.visit(geneRoute(cell,path.key)),'lesson-cta'));
  const key=focus();
  if(key)panel.append(btn('Рассмотреть '+chemical(key).label,()=>ui.openMolecule(key),'lesson-cta'));
  const items=row();
  for(const item of related){
   const {p}=item,other=!p.rule(host);
   items.append(btn(p.title+(other?' · '+cells.get(p.fallback).name:''),()=>switchPath(item)))
  }
  panel.append(sub('Связанные пути'),items)
 }
 function direction(f){
  if(ui.state.part==='vacuole')return f<0?'Из вакуоли':'В вакуоль';
  return f<0?'Наружу':'Внутрь'
 }
 function statusText(){
  if(product)return model.status(t);
  const f=activity(path);
  if(!f)return passive()?'Равновесие':'Поток остановлен';
  if(en()&&model.status)return model.status(t);
  if(en())return passive()?direction(f)+' · '+format(Math.abs(f)):parameters[path.control][5]+' · '+conditions[path.control]+'%';
  if(['exchange','pump'].includes(step.key)){
   const pump=step.key==='pump';
   if(t<.15)return 'До переноса';
   if(t<.46)return pump?'3 Na⁺ наружу':'HCO₃⁻ в плазму';
   if(t<.5)return 'Смена субстрата';
   if(t<.81)return pump?'2 K⁺ внутрь':'Cl⁻ в эритроцит';
   return 'После переноса'
  }
  if(transfers[step.key])return t<.24?'До переноса':t<.67?'Перенос':'После переноса';
  return t<.24?'Исходные вещества':t<.67?'Изменение связей':'Продукты'
 }
 function passive(){return path.key==='transport'}
 function update(){
  if(!slider)return;
  const value=statusText();
  if(readout.textContent!==value)readout.textContent=value;
  slider.value=t*1000;
  slider.setAttribute('aria-valuetext',value);
  if(status){
   const f=activity(path);
   status.textContent=path.control==='buffer'?'Опыт · pH '+String(conditions.buffer).replace('.',','):(passive()?'Поток '+format(f):!f?'Остановка':'Модель '+format(f))+' · условия'
  }
 }
 function build(){
  learn();
  if(wheat){
   const go=(name,research)=>btn(name,()=>{
    if(research==='season'||research==='stress')ui.memory.wheatTarget={dest:research,view:4};
    if(research==='systems'){
     // PSII / PQ reduction / b6f / PSI / ATP synthase.
     ui.memory.wheatTarget={dest:research,view:[1,2,2,2,4][current],
      context:{electron:[null,1,3,5,null][current]}}
    }
    if(research==='season')ui.memory.wheatTarget.context={fromCalvin:true,starch:product==='starch'};
    ui.visit({cell,research})
   },'lesson-link');
   const entry=light?row(go('Исследователь','systems'),go('PAM','stress')):row(go('Путь ¹³C в зерно','season'));
   ui.panel.querySelector('.lesson-title')?.after(entry)
   if(!light&&guide?.labelCarbon)entry.after(hint('Метка ¹³C · проследите, как углерод CO₂ попадает в триозофосфат.'))
  }
  const {foot,tools}=ui;
  const bar=switcher(choices,choices.indexOf(memory.view),index=>display(choices[index]),'view-mode');
  status=btn('',ui.openExperiment,'path-rate','Изменить условия в лаборатории');
  if(!product)tools.append(status,bar);
  ui.root.classList.toggle('path-graph',diagram());
  slider=undefined;
  if(diagram()){
   map();foot.append(el('span','','Выберите этап или перейдите к связанному процессу'));
   status.hidden=true;return
  }
  model.annotate();
  const scrub=range(en()||product?'Ход процесса':'Реакция',0,1000,t*1000,1,value=>{
   ui.setRunning(false);t=value/1000;if(!product)memory.positions[current]=t;
   model.paint(t);s.redraw();update()
  });
  slider=scrub.querySelector('input');readout=scrub.querySelector('output');
  slider.addEventListener('pointerdown',()=>ui.setRunning(false));
  const note=en()||product?model.legend:step.detail?'Сумма этапов · Показаны начальный и конечный составы':['exchange','pump'].includes(step.key)?'Один переносчик · Сверху внеклеточная среда · Движение условно':model.paired?'Сопоставление атомов · Траектории условны':'Сводная схема · Показаны начальный и конечный составы';
  foot.append(scrub,el('span','scrub-note',note));
  update()
 }
 const view={
  land(spot){return model.land?.(spot)},
  holidayLens(){
   if(ui.state.cell==='ocean'&&ui.state.part==='carboxysome'&&step.key==='rubisco'){
    return {enter:()=>ui.openMolecule('co2')};
   }
   if(path.key!=='light'||step.key!=='b6f'||!en())return;
   return {
    zoom:s.zoom,limit:3.1,
    frame:zoom=>model.frameComplex('b6f',zoom),
    enter:()=>ui.follow({...ui.state,molecule:'pqh2'},model.plastoquinolAnchor())
   }
  },
  instrument:{choose,display},get title(){return path.title},scale:false,get limit(){return diagram()?1:4.8},
  build,conditions(){update();model.paint(t);s.redraw()},
  animate(dt,running){
   if(leaving||diagram()||!running||(!product&&!speed()))return false;
   if(product){
    t=Math.min(1,t+dt/8);model.paint(t);update();
    if(t===1)ui.setRunning(false);
    return true
   }
   if(guide?.auto&&t+dt*speed()/(en()?7:9)>=1){
    if(current+1<path.steps.length)choose(current+1);
    else if(light){leaving=true;carbon().finally(()=>{leaving=false})}
    else{guide.auto=false;ui.setRunning(false);ui.panel.parentElement.scrollTop=0}
    return true
   }
   const direction=!en()&&passive()&&activity(path)<0?-1:1;
   t=(1+t+direction*dt*speed()/(en()?7:9))%1;
   memory.positions[current]=t;model.paint(t);update();
   return true
  },
  label(){if(!diagram())model.label()},
  moleculeAnchor(key,at){if(!diagram()&&!en())return model.anchor?.(key,at)},
  closeUp(x,y){if(!diagram()&&!en())return model.closeUp?.(x,y)},
  pick(x,y){if(!diagram())return model.pick(x,y)},
  advance(x,y){
   if(product){if(x!=null)model.pick(x,y);return}
   if(diagram()){display(choices[0]);return}
   if(en()){
    const index=model.target?.(x,y);
    if(index!=null&&index!==current)choose(index);
    display('Реакция');return
   }
   if(x!=null&&model.pick(x,y,true))return;
   const near=model.nearest?.(x,y);
   if(near||focus())ui.openMolecule(near||focus())
  },
  out(){
   if(product){destination('');return true}
   if(diagram()||mechanism&&!en()){display(choices[0]);return true}
   return false
  },
  reset(){if(product)return destination(product);t=start();memory.positions[current]=t;display(choices[0])},
  destroy(){ui.root.classList.remove('path-graph');if(!product)memory.positions[current]=t}
 };
 return view
}
