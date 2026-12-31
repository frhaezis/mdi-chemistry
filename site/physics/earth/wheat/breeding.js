import {btn,note,hint,range,row,select,sub,readout,text,switcher,lineName,table} from './widgets.js';
import {axes,clamp,fmt,pct,white,muted,mint,gold,line,label,dot} from './plot.js';
import {markers,panel as genotypes,plotFor} from './trials.js';
import {assign} from './spatial.js';
import {anchors,methods,descriptions,average,forecasts,ranking,validate} from './selection.js';
import {nitrogen} from './nitrogen.js';
function scatter(api,c,getPoints,current,onPick,known){
 return api.graph({name:known?'Выбрать линии по белку и урожайности':'Прогноз и проверка отбора',drag:false,draw(g,w,h){
  const values=getPoints(),yvals=values.map(d=>d.yieldT),xvals=values.map(d=>d.protein);
  const x0=Math.floor(Math.min(c.cutoff,...xvals)-.29),x1=Math.ceil(Math.max(c.cutoff,...xvals)+.29);
  const y0=Math.floor(Math.min(...yvals)-.25),y1=Math.ceil(Math.max(...yvals)+.25);
  const len=x1-x0;
  const {x,y,top,bottom}=axes(g,w,h,{x0,x1,y0,y1,xticks:Array.from({length:len+1},(_,i)=>i+x0).filter((_,i)=>w>380||len<=6||i%2===0),
    yticks:Array.from({length:y1-y0+1},(_,i)=>i+y0),title:'Урожайность, т/га',legend:known?'Прогноз · '+methods[c.method]:'Сезон 3 · проверка',left:27,top:41,bottom:42,right:22});
  g.fillStyle='#87dbbc0e';g.fillRect(x(c.cutoff),top,x(x1)-x(c.cutoff),bottom-top);
  line(g,x(c.cutoff),top,x(c.cutoff),bottom,gold,1.3,[5,3]);
  label(g,'Белок ≥ '+fmt(c.cutoff,1)+' %',x(c.cutoff),top-10,gold,10,'center');
  label(g,'Белок, %',w/2,h-10,white,11,'center');
  const hits=[];
  const selected=new Set(current());
  for(const [id,d] of values.entries()){
   const u=x(d.protein),v=y(d.yieldT);hits.push({u,v,id});
   if(!selected.has(id))dot(g,u,v,3.8,'#75a5c5b8')
  }
  for(const p of hits){
   if(selected.has(p.id)){
    dot(g,p.u,p.v,7,'#102038');
    dot(g,p.u,p.v,5,values[p.id].protein>=c.cutoff?mint:gold)
   }
  }
  const p=hits[c.inspect];
  if(p){
   g.strokeStyle=white;g.lineWidth=1.5;g.beginPath();g.arc(p.u,p.v,9,0,tau);g.stroke();
   const name=lineName(c.inspect),px=clamp(p.u,57,w-49),py=p.v-top>40?p.v-22:p.v+22;
   g.fillStyle='#09162cee';g.fillRect(px-35,py-10,70,20);label(g,name,px,py,white,12,'center')
  }
  return (a,b)=>{
   const distance=p=>Math.hypot(a-p.u,b-p.v);
   const p=hits.reduce((best,p)=>distance(p)<distance(best)?p:best);
   return p&&distance(p)<24?p.id:null
  }
 },change:onPick,key:n=>onPick(clamp(c.inspect+n,0,genotypes.length-1))},true)
}
const tau=2*Math.PI;
function decision(api){
 const {panel,session:s,config:c}=api;
 let plot,status,updateLine,summary,label,take,save,chosen,menu,extra,topButton;
 const model=()=>forecasts(c.wet)[c.method];
 function update(){
  const m=model(),d=m[c.inspect],count=c.selected.length;
  const ix=ranking(m,c.cutoff).findIndex(p=>p.id===c.inspect);
  menu.value=c.inspect;
  updateLine(fmt(d.yieldT)+' т/га',fmt(d.protein,1)+' %',ix+1);
  extra.textContent=c.method===1?anchors.map(k=>markers[k].name+' · '+(genotypes[c.inspect].row[k]?'T':'C')).join('     '):'';
  label.textContent='Выбрано '+count+' из '+c.size;
  status.textContent='Сезоны 1 и 2 · '+(c.wet?'полив':'дефицит воды');
  take.textContent=c.selected.includes(c.inspect)?'Убрать из отбора':'Включить в отбор';
  take.disabled=count>=c.size&&!c.selected.includes(c.inspect);
  save.disabled=count!==c.size;
  if(count){
   const m=average(model(),c.selected,c.cutoff);
   summary.textContent='Средний прогноз '+fmt(m.yieldT)+' т/га · '+fmt(m.protein,1)+' % белка. Порог пройдут '+pct(m.quality)+'.'
  }else summary.textContent='Коснитесь точек и выберите линии или возьмите верхние позиции по прогнозу.';
  chosen.replaceChildren();
  for(const id of c.selected){
   const b=btn(lineName(id)+' ×',()=>toggle(id),'', 'Убрать '+lineName(id));chosen.append(b)
  }
  plot.paint()
 }
 function toggle(id){
  const slot=c.selected.indexOf(id);
  if(slot!==-1)c.selected.splice(slot,1);
  else if(c.selected.length<c.size)c.selected.push(id);
  c.inspect=id;update()
 }
 function choose(id){c.inspect=id;update()}
 function top(){
  c.selected=ranking(model(),c.cutoff).slice(0,c.size).map(p=>p.id);c.inspect=c.selected[0];update()
 }
 function set(k,v){
  c[k]=v;c.selected=[];api.refresh()
 }
 return {
  title:'Кого оставить на сезон 3',
  build(){
   status=sub('');panel.append(status,switcher(['Дефицит воды','Полив'],+c.wet,n=>set('wet',!!n)),
    select(methods.map((name,i)=>[i,name]),c.method,n=>set('method',+n),'Метод отбора'),
    range('Минимум белка',11,16,c.cutoff,.1,v=>{c.cutoff=v;c.selected=[];update()},v=>fmt(v,1)+' %'),
    select([2,4,6,8,10,12].map(k=>[k,'Оставить '+k+' линий']),c.size,n=>set('size',+n),'Число линий'));
   topButton=btn('Взять первые '+c.size+' по прогнозу',top,'lesson-cta');
   label=sub('');summary=hint('');chosen=row();
   save=btn('Зафиксировать и открыть сезон 3',()=>{
    if(c.selected.length!==c.size)return;
    c.trial=validate(c);c.report=-1;c.inspect=c.selected[0];c.revealed=true;api.change(1)
   },'lesson-cta');
   panel.append(topButton,label,summary,chosen,save);
   menu=select(genotypes.map(g=>[g.id,lineName(g.id)]),c.inspect,id=>choose(+id),'Изучить линию');
   panel.append(menu);
   updateLine=readout(panel,[['Урожайность'],['Белок'],['Место в прогнозе']]);
   extra=hint('');take=btn('Включить в отбор',()=>toggle(c.inspect));panel.append(extra,take);
   panel.append(note('Как выбираем',text(descriptions[c.method]),
    hint('Цель — урожайность с ограничением по белку. За каждый процентный пункт ниже порога снимаем 2 т/га в оценке. Линии ниже порога отмечены золотым. Все варианты получают одинаковый размер отбора.'),
    hint('Изменение условий очищает текущий список. Итоги прошлого решения остаются на вкладке проверки.'),btn('Очистить отбор',()=>{c.selected=[];update()})));
   panel.append(hint(c.revealed?'Третий сезон уже открывался в этой сессии. Следующее сравнение будет повторным.':'Урожай третьего сезона скрыт до фиксации отбора.'));
   api.link('Изучить геномные ассоциации',()=>api.go('mapping',0));
   api.caption('По горизонтали — белок · по вертикали — урожайность');
   plot=scatter(api,c,model,()=>c.selected,choose,true);
   update()
  },
  reset(){c.selected=[];c.inspect=s.line}
 }
}
function checkYear(api){
 const {panel,session:s,config:c}=api;
 const test=c.trial;
 const chooseTrial=()=>c.report===-1?test.chosen:test.comparison[c.report];
 let region,before,plot;
 const set=i=>{c.report=i;c.inspect=chooseTrial().ids[0];api.refresh()};
 function show(id){
  c.inspect=id;
  const item=test.truth[id];
  const known=forecasts(test.wet)[c.report<0?test.method:c.report];
  const m=ranking(known,test.cutoff).findIndex(v=>v.id===id)+1;
  const n=ranking(test.truth,test.cutoff).findIndex(v=>v.id===id)+1;
  region.textContent=lineName(id)+' · место '+m+' → '+n;
  before(fmt(known[id].yieldT)+' → '+fmt(item.yieldT),fmt(known[id].protein,1)+' → '+fmt(item.protein,1)+' %');
  plot.paint()
 }
 return {
  title:'Проверка отбора',
  build(){
   if(!test){
    panel.append(text('Сначала зафиксируйте линии. Один и тот же третий сезон откроется сразу для пяти методов и вашего отбора.'));
    api.next('Выбрать линии',()=>api.change(0));
    const known=forecasts(c.wet);
    const metrics=known.map((values,i)=>({name:methods[i],...average(values,ranking(values,c.cutoff).slice(0,c.size).map(p=>p.id),c.cutoff)}));
    api.graph({name:'Доступные до решения прогнозы урожайности',draw(g,w,h){
     label(g,'Прогноз · до решения',14,17,white,14,'left',true);
     const max=Math.max(...metrics.map(d=>d.yieldT))*1.12;
     metrics.forEach((v,i)=>{
      const y=49+i*(h-62)/5;
      label(g,v.name,15,y,muted,12);
      line(g,103,y,103+(w-152)*v.yieldT/max,y,mint,8);
      label(g,fmt(v.yieldT),w-14,y,white,12,'right')
     })
    }},true);
    api.caption('Известны только сезоны 1 и 2');return
   }
   const observation=chooseTrial();
   const design=(test.wet?'Полив':'Дефицит воды')+' · '+test.size+' линий · белок ≥ '+fmt(test.cutoff,1)+' %';
   panel.append(sub(design),select([[-1,'Мой отбор'],...methods.map((v,i)=>[i,v])],c.report,n=>set(+n),'Сравнить методы'));
   const scores=[test.chosen,...test.comparison];
   table(panel,['Отбор','т/га','Белок','В цели'],scores.map((r,j)=>[
    btn(j?methods[j-1]:'Мой',()=>set(j-1)),fmt(r.mean.yieldT),fmt(r.mean.protein,1)+' %',pct(r.mean.quality)
   ]),[c.report+1]);
   panel.append(hint('Доля в цели — сколько выбранных линий достигло порога белка.'),sub('Сезон 3 · '+(c.report<0?methods[test.method]:methods[c.report])));
   readout(panel,[['Ошибка, т/га',fmt(observation.error,2)],['Ошибка белка, п. п.',fmt(observation.errorP,2)],
    ['В первой группе',observation.match+' из '+test.size],['Оценка отбора',fmt(observation.mean.score,2)]]);
   panel.append(hint('Ошибки прогноза RMSE по всем 96 линиям. Совпадения считаются с первой группой по итогам сезона 3.'));
   region=sub('');panel.append(region);
   before=readout(panel,[['Прогноз → сбор, т/га'],['Белок']]);
   table(panel,['Линия','Была','Стала','Сбор'],observation.individual.map(d=>[btn(lineName(d.id),()=>show(d.id)),String(d.before),String(d.after),fmt(d.actual.yieldT)]));
   api.next('Показать отбор на поле',()=>{
    s.group=observation.ids.slice();s.irrigated=test.wet;s.allele=null;
    assign(s,plotFor({line:observation.ids.includes(c.inspect)?c.inspect:observation.ids[0],rep:s.rep}));api.go('field',1)
   });
   api.link('Почему лист пожелтел',()=>api.change(2));
   api.link('Повторить решение',()=>api.change(0));
   plot=scatter(api,{get cutoff(){return test.cutoff},get inspect(){return c.inspect}},()=>test.truth,()=>observation.ids,show,false);
   api.caption('Один отложенный сезон · все методы проверены на тех же линиях');
   show(c.inspect)
  }
 }
}
export function experiment(api){
 const c=api.config;
 if(c.selected==null)Object.assign(c,{wet:api.session.irrigated,selected:[],cutoff:13.5,size:6,method:0,inspect:api.session.line,report:-1,revealed:false});
 return {subtitle:'Селекция · учебный опыт',tabs:['Выбор','Проверка','NAM-B1'],scene:i=>[decision,checkYear,nitrogen][i](api),
  note:'Сезоны 1 и 2 дают измерения по известным линиям. Методы сравниваются на новых условиях года 3 для тех же генотипов. Использована регрессия с регуляризацией. Это упражнение на синтетических данных. Доказательства функции NAM-B1 относятся к отдельному опубликованному опыту.',
  sources:[
   ['Gpc-B1 и ремобилизация веществ','https://pmc.ncbi.nlm.nih.gov/articles/PMC4737439/'],
   ['Феномная селекция','https://academic.oup.com/g3journal/article/9/4/1231/6028016']
  ]}
}
