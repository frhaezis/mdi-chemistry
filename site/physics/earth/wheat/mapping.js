import {btn,note,hint,row,select,check,sub,readout,box,text,switcher,lineName,table} from './widgets.js';
import {axes,clamp,fmt,pct,blue,peach,white,muted,rose,mint,gold,line,label,cursor,dot,trace} from './plot.js';
import {markers,perChr,chromosomes,traits,plotFor,alignTime} from './trials.js';
import {association,interval,alleleGroups} from './association.js';
import {assign} from './spatial.js';
import {locus} from './locus.js';

function manhattan(api,run,choose,full=true){
 const {scan}=run;
 const {scores,cross,peak,threshold}=scan;
 return api.graph({name:cross?'Карта сцепления и профиль LOD':'График Манхэттена. Выберите маркер',drag:false,draw(g,w,h){
  const maxY=Math.max(2,Math.ceil(1.05*Math.max(peak.v,cross?0:threshold)));
  const current=run.current();
  const top=full?43:24;
  const {x,y,value,bottom}=axes(g,w,h,{x0:-.5,x1:scores.length-.5,y1:maxY,xticks:[],title:cross?'LOD · семейство':'−log₁₀ p · GWAS',
   legend:current.name+' · '+fmt(current.v,2),top,left:31,bottom:29});
  const gap=x(perChr)-x(0),coarse=gap<26;
  for(let n=0;n<21;n++){
   const k=n*perChr,col=n%2?mint:blue,isCurrent=current.chr===chromosomes[n];
   if(n%2===0||isCurrent){
    g.fillStyle=isCurrent?'#ffcd9022':'#96c9dd09';
    g.fillRect(x(k-.5),top,gap,bottom-top)
   }
   if(!coarse||n%3===1)label(g,coarse?String(Math.floor(n/3)+1):chromosomes[n],x(k+9),bottom+14,isCurrent?peach:muted,11,'center');
   if(cross)trace(g,scores.slice(k,k+perChr),p=>x(p.id),p=>y(p.v),col,1.3);
   for(let j=k;j<k+perChr;j++){
    const m=scores[j];dot(g,x(j),y(m.v),full?(w<600?1.65:2.55):1.47,cross||m.v<threshold?col:gold)
   }
  }
  if(!cross){
   line(g,x(-.5),y(threshold),x(scores.length-.5),y(threshold),rose,1.1,[4,3]);
   if(full)label(g,'α = 0,05 / '+scores.length,w-20,y(threshold)-10,rose,11,'right')
  }
  if(coarse&&full)label(g,'Группы 1–7 · A B D',w*.55,top-12,muted,10,'center');
  const pos=x(current.id);cursor(g,pos,top,bottom,y(current.v),gold);
  g.strokeStyle=gold;g.lineWidth=1.5;g.beginPath();g.arc(pos,y(current.v),6.2,0,Math.PI*2);g.stroke();
  return (a,b)=>{
   if(b>bottom+1)return Math.min(20,Math.floor((value(a)+.5)/perChr))*perChr+9;
   let best=Infinity,index=0;
   for(const v of scores){
    const dist=(x(v.id)-a)**2+(y(v.v)-b)**2;
    if(dist<best){best=dist;index=v.id}
   }
   return index
  }
 },change:choose,key:n=>choose(clamp(run.current().id+n,0,scores.length-1))},full)
}
function localMap(api,run,choose){
 const {scan}=run;
 return api.graph({name:'Профиль на одной хромосоме',drag:false,
  draw(g,w,h){
   const marker=run.current();
   const subset=scan.scores.filter(v=>v.chr===marker.chr);
   const max=Math.max(1,Math.ceil(Math.max(...subset.map(p=>p.v))));
   const {x,y,value,top,bottom}=axes(g,w,h,{x0:4,x1:94,y1:max,xticks:[4,24,49,74,94],title:marker.chr+' · сМ',legend:scan.cross?'LOD':'−log₁₀ p',left:29,right:24});
   if(scan.cross){
    const [a,b]=run.ci();
    g.fillStyle='#ffcb7538';g.fillRect(x(a)-2,top,x(b)-x(a)+4,bottom-top);
    trace(g,subset,m=>x(m.cm),m=>y(m.v),mint)
   }
   for(const p of subset)dot(g,x(p.cm),y(p.v),w<400?2.8:3.74,p===marker?peach:mint);
   cursor(g,x(marker.cm),top,bottom,y(marker.v),peach);
   return a=>subset[clamp(Math.round((value(a)-4)/5),0,18)].id
  },
  change:choose,key:n=>choose(clamp(run.current().id+n,0,markers.length-1))})
}
function results(api,run){
 const {session:s,panel,config:c}=api;
 const {scan}=run;
 const {cross,threshold,data}=scan;
 let title,info,read,chr,graph,zoom,marker,genotypesView;
 function show(id){
  run.set(id);
  const x=run.current();
  title.textContent=x.name+' · '+x.chr+' · '+x.cm+' сМ';
  chr.value=x.chr;marker.value=String(x.id%perChr);
  read(fmt(x.v,3),fmt(x.beta,3),pct(x.r2,1));
  if(cross){
   const [a,b]=run.ci();
   info.textContent='95 % интервал положения пика на '+x.chr+' · '+a+'–'+b+' сМ. Бутстреп по 320 выборкам линий.';
   const z=data[c.dh];
   genotypesView.textContent=markers.filter(p=>p.chr===x.chr).map(p=>z.genotypes[p.id]?'В':'А').join(' ')
  }else{
   info.textContent='p = '+x.p.toExponential(2).replace('.',',')+'. '+(x.v>=threshold?'Выше':'Ниже')+' порога Бонферрони '+fmt(threshold,2)+'. Эффект оценён для T относительно C.'
  }
  graph.paint();zoom.paint()
 }
 function change(key,v){
  if(key==='phase')alignTime(s,v);
  else if(key==='trait')s.trait=v;
  else c[key]=v;
  run.update();api.refresh()
 }
 function move(next){if(!c.locus)c.locus={stage:0,allele:0,copy:1};c.locus.stage=0;api.change(next)}
 return {
  title:cross?'Картирование QTL':'Геномный поиск GWAS',
  build(){
   panel.append(sub(cross?'128 удвоенных гаплоидов · F₁':'96 линий · 399 маркеров'),hint('Признак — спад индекса за 12–36 дней. Генотипы заданы отдельно для каждой линии.'));
   panel.append(select(traits.map(k=>[k,'Спад '+k]),s.trait,k=>change('trait',k),'Полевой признак'),
    switcher(['По дате','От колошения'],+s.phase,k=>change('phase',!!k)));
   title=sub('');panel.append(title);
   read=readout(panel,[[cross?'LOD':'−log₁₀ p'],['Эффект ×10³/день'],[cross?'R²':'Частичный R²']]);
   info=hint('');panel.append(info);
   api.next('Рассмотреть локус',()=>move(2));
   chr=select(chromosomes.map(k=>[k,k]),'',k=>show(chromosomes.indexOf(k)*perChr+run.current().id%perChr),'Хромосома');
   marker=select(Array.from({length:perChr},(_,i)=>[i,4+i*5+' сМ']),0,k=>show(Math.floor(run.current().id/perChr)*perChr+Number(k)),'Положение на карте');
   const {peak}=run.scan;
   panel.append(row(chr,marker),btn('Главный пик · '+peak.name,()=>show(peak.id),'lesson-link'));
   api.link('Сравнить группы',()=>move(3));
   panel.append(sub('Дизайн опыта'),
    check('Оба режима полива',c.both,v=>change('both',v)),
    check('Сезоны 1 и 2',c.years,v=>change('years',v)),
    hint((c.both?'Две среды':s.irrigated?'Полив':'Без орошения')+' · '+(c.years?'два сезона':'сезон 2')+' · по три повторности. Среды имеют одинаковый вес.'));
   if(cross){
    genotypesView=text('');genotypesView.classList.add('w-parental');
    panel.append(note('Два родителя и рекомбинация',text('Родители А и В различаются в учебных маркерах. Гаплоидные продукты мейоза F₁ после удвоения дают гомозиготные линии. Буква показывает родителя на данном участке карты.'),
     select(data.map((_,i)=>[i,'Потомок '+(i+1)]),c.dh,n=>{c.dh=+n;show(run.current().id)},'Линия потомства'),genotypesView,
     btn('Как происходит мейоз',()=>api.go('ear',3),'lesson-link')));
    panel.append(hint('Показан скан по отдельным маркерам. Интервал относится к максимуму выбранной группы сцепления. Он учитывает разброс линий при фиксированной карте.'))
   }else{
    panel.append(check('Структура популяции',c.structure,v=>change('structure',v)),check('Родство линий',c.kinship,v=>change('kinship',v)),check('Дата колошения',c.heading,v=>change('heading',v)),
     hint('Поправки используют четыре группы происхождения и матрицу сходства по генотипам K. При включённом родстве ковариация задана как I + K. Значимость оценена с фиксированной ковариацией.'),
     note('Опубликованный пример · 7A',text('В Андалусии исследовали 536 линий твёрдой пшеницы на протяжении шести сезонов. Маркер SNP40908 на 7A связан с PRI, CAR, CRI550m и урожайностью. Перенос этого результата на мягкую пшеницу требует отдельной проверки.')))
   }
   api.link('Вернуться к двум линиям',()=>api.go('field',3));
   graph=manhattan(api,run,show);zoom=localMap(api,run,show);
   api.caption(cross?'Карта сцепления · LOD':'График Манхэттена · 21 хромосома');
   show(run.current().id)
  },
  advance(){move(2)},reset(){run.set(run.scan.peak.id)}
 }
}
function groups(api,run){
 const {session:s,panel,config:c}=api;
 const {scan}=run,marker=run.current();
 const g=alleleGroups(scan.data,marker.id);
 const names=scan.cross?['Родитель А','Родитель В']:['Аллель C','Аллель T'];
 const cfg=c.locus??={stage:0,allele:0,copy:1};
 function draw(gfx,w,h){
  const values=scan.data.map(d=>d.y);
  const low=Math.min(...values),high=Math.max(...values);
  const {x,y}=axes(gfx,w,h,{x0:0,x1:2,y0:low-.2,y1:high+.2,xticks:[],yticks:[low,(low+high)*.5,high],
    title:'Спад '+s.trait+' × 10³/день',legend:'Линий '+scan.data.length,top:39,left:52,bottom:29,yLabel:n=>fmt(n,1)});
  const source=[];
  for(const [k,unit] of g.entries()){
   const center=x(k+.5),color=k?gold:mint;
   for(const p of unit.data){
    const u=center+Math.sin(p.id*67.51)*Math.min(78,w*.14),v=y(p.y);
    source.push({u,v,p,k});
    if(!scan.cross&&p.id===s.line)dot(gfx,u,v,7,white);
    dot(gfx,u,v,3.54,color)
   }
   const a=w*.142;
   line(gfx,center-a,y(unit.mean),center+a,y(unit.mean),white,2.4);
   label(gfx,names[k],center,h-12,color,12,'center',cfg.allele===k)
  }
  return (u,v)=>source.reduce((best,p)=>Math.hypot(u-p.u,v-p.v)<Math.hypot(u-best.u,v-best.v)?p:best)
 }
 return {
  title:'Распределение признака',
  build(){
   panel.append(sub(marker.name+' · '+marker.chr),switcher(names,cfg.allele,n=>{cfg.allele=n;api.refresh()}));
   table(panel,['Группа','Линий','Среднее'],g.map((unit,i)=>[names[i],String(unit.data.length),fmt(unit.mean,3)]),[cfg.allele]);
   panel.append(text('Каждая точка — одна линия. Белый штрих показывает средний спад. Группы могут перекрываться даже при значимой ассоциации.'));
   if(!scan.cross){
    const choices=g[cfg.allele].data.map(v=>[v.id,lineName(v.id)]);
    const lead=choices.some(k=>k[0]===s.line)?s.line:choices[0]?.[0];
    const ui=select(choices,lead,k=>{assign(s,plotFor({line:+k,rep:s.rep}));api.repaint()},'Линия с выбранным аллелем');panel.append(ui);
    api.next('Выделить повторности на поле',()=>{
     s.allele={marker:marker.id,value:cfg.allele};s.group=null;
     assign(s,plotFor({line:Number(ui.value),rep:s.rep}));api.go('field',1)
    })
   }else panel.append(hint('Семейство и панель поля имеют разные идентификаторы. Группы потомков нельзя переносить на делянки панели.'));
   panel.append(box(sub('Уровень доказательств'),hint('Пик — статистическая связь. Локализация даёт список кандидатов. Для вывода о функции нужны независимые данные. Здесь не подтверждалась пригодность этого маркера для отбора.')));
   api.link('К решению селекционера',()=>api.go('breeding',0));
   api.graph({name:'Группы по состоянию маркера',draw,drag:false,change:({p,k})=>{
    if(!scan.cross)assign(s,plotFor({line:p.id,rep:s.rep}));cfg.allele=k;api.refresh()
   }},true);
   api.caption('Измерения исходного признака · средние по линиям')
  }
 }
}
export function experiment(api){
 const c=api.config;
 if(c.cross==null)Object.assign(c,{cross:false,both:false,years:false,structure:true,kinship:true,heading:true,dh:0,markers:[null,null]});
 const run={
  scan:null,
  update(reset=true){
   const {phase,trait,irrigated}=api.session;
   run.scan=association({phase,trait,irrigated,cross:c.cross,both:c.both,years:c.years,structure:c.structure,kinship:c.kinship,heading:c.heading});
   if(reset||c.markers[+c.cross]==null)run.set(run.scan.peak.id);
   run.intervals=new Map()
  },
  current:()=>run.scan.scores[c.markers[+c.cross]],
  set:id=>{c.markers[+c.cross]=id},
  ci(){
   const x=run.current();
   if(!run.intervals.has(x.chr))run.intervals.set(x.chr,interval(run.scan.data,x));
   return run.intervals.get(x.chr)
  }
 };
 return {
  subtitle:'Синтетические генотипы · 2 среды',tabs:['GWAS','QTL','Локус','Группы'],
  scene(i){
   if(i<2)c.cross=i===1;
   run.update(false);
   return [results,results,locus,groups][i](api,run)
  },
  note:'Скорость снижения — наклон со знаком минус, умноженный на 1000. Сканирование QTL использует отношение правдоподобий по маркерам. GWAS использует обобщённый МНК и двусторонний t-критерий. Таблицы моделируют две независимые выборки мягкой пшеницы. Маркеры и гены на их схемах учебные.',
  sources:[
   ['Твёрдая пшеница Андалусии · полевой опыт','https://pmc.ncbi.nlm.nih.gov/articles/PMC11620856/'],
   ['Фенотипирование и ассоциации','https://academic.oup.com/g3journal/article/9/4/1231/6028016']
  ]
 }
}
