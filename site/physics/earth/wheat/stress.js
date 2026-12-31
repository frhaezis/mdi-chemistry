import {btn,el,note,hint,range,row,select,check,field,sub,readout,plotId,box,text,switcher} from './widgets.js';
import {axes,clamp,fmt,blue,peach,white,muted,rose,mint,gold,line,label,cursor,dot,trace} from './plot.js';
import {protocol} from './photochemistry.js';
import {signal,matchHSI,pulseGroups,observe,nearest,intervalMean} from './observations.js';
import {shadow,cycle,redistribution,repair} from './protection.js';
import {sample} from './trials.js';
const times=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const fields=[
 ['fvfm','Fᵥ/Fₘ','(Fₘ − F₀) / Fₘ'],['yII','Y(II)','(Fₘ′ − F) / Fₘ′'],
 ['npq','NPQ','Fₘ / Fₘ′ − 1'],['qL','qL','(Fₘ′ − F) / (Fₘ′ − F₀′) × F₀′ / F'],
 ['yNPQ','Y(NPQ)','F / Fₘ′ − F / Fₘ'],['yNO','Y(NO)','F / Fₘ']
];
const metric={
 f:['F',mint],fmp:['Fₘ′',peach],fo:['F₀',blue],lumen:['pH',mint],npq:['NPQ',rose],yII:['Y(II)',mint],
 Z:['Z',gold],A:['A',peach],V:['V',mint],LHC:['LHCII у ФСI',mint],redox:['PQH₂',gold],damage:['ФСII вне работы',rose],
 quick:['qE',mint],pri:['PRI',gold],ndvi:['NDVI',mint],D:['D1',peach],psbs:['PsbS',blue]
};
function curves(api,exp,keys,title,full=false,isSignal=false){
 const {c}=exp;
 return api.graph({name:title,draw(g,w,h){
  const {rows,relax}=exp.run;
  const [a,b]=exp.interval();
  const subset=rows.slice(Math.max(0,nearest(rows,a)-1),nearest(rows,b)+2);
  const isFrames=['pri','ndvi'].includes(keys[0]);
  const datasets=isFrames?exp.frames.filter(p=>p.time>=a&&p.time<=b):subset;
  const dots=isSignal&&!exp.imported?exp.trace.filter(v=>v.time>=a&&v.time<=b):null;
  let y1=-Infinity,y0=Infinity;
  for(const p of dots??datasets)for(const k of dots?['v']:keys){
   const f=p[k];
   if(Number.isFinite(f)){y0=Math.min(y0,f);y1=Math.max(y1,f)}
  }
  if(y0===Infinity){y0=0;y1=1}
  if(!isFrames||keys.length>1)y0=Math.min(y0,0);
  const pad=Math.max((y1-y0)*.07,isFrames?.001:.006);
  y1+=pad;y0=y0?y0-pad:y0;
  const labels=keys.map(k=>metric[k][0]);
  const legend=isSignal?'Время, мин:с':labels.join('  ·  ');
  const xticks=Array.from({length:w>460?6:4},(_,i)=>a+(b-a)*i/(w>460?5:3));
  const {x,y,value,top,bottom}=axes(g,w,h,{x0:a,x1:b,y0,y1,xticks,xLabel:times,
   yLabel:n=>fmt(n,isFrames&&keys.length===1?3:2),title:w<450?title.split(' · ')[0]:title,legend:w<340&&legend.length>15?'':legend,
   top:full?36:24,left:42,right:24,bottom:full?29:19});
  g.save();g.beginPath();g.rect(x(a),top,x(b)-x(a),bottom-top);g.clip();
  if(!exp.imported&&c.actinic&&c.light>0){
   g.fillStyle='#f8b86c13';g.fillRect(x(30),top,x(relax)-x(30),bottom-top);
   for(const at of [30,49,relax])line(g,x(at),top,x(at),bottom,'#ffdea855',1,[3,4]);
   if(full&&x(Math.min(b,relax))-x(Math.max(30,a))>124)
    label(g,'Актиничный свет',x((Math.max(30,a)+Math.min(b,relax))*.5),top+7,gold,10,'center')
  }
  if(dots){
   trace(g,dots,p=>x(p.time),p=>y(p.v),mint,1.35);
   for(const d of dots)if(d.kind==='Fₘ'||d.kind==='Fₘ′'||d.kind==='F₀′')
    dot(g,x(d.time),y(d.v),2.25,d.kind==='F₀′'?blue:peach);
   if(full){
    let lastX=-100;
    for(const d of dots){
     if(d.time%1>.5||d.time<1||d.time>30&&d.kind==='F'||x(d.time)-lastX<41)continue;
     lastX=x(d.time);
     label(g,d.kind,x(d.time),y(d.v)-10,white,12,'center')
    }
   }
  }else for(const k of keys){
   const color=metric[k][1];
   if(!isFrames||c.interpolate)trace(g,datasets,p=>x(p.time),p=>y(p[k]),color,1.86);
   if(exp.imported||isFrames)for(const p of datasets)dot(g,x(p.time),y(p[k]),2.5,color)
  }
  const point=exp.point();
  const marker=isSignal?exp.marker:null;
  cursor(g,x(marker?.time??point.time),top,bottom,isFrames||isSignal&&!c.measuring?undefined:y(marker?.v??point[keys[0]]),metric[keys[0]][1]);
  if(marker){
   const px=clamp(x(marker.time),x(a)+43,x(b)-43),py=y(marker.v)>top+26?y(marker.v)-16:y(marker.v)+16;
   g.fillStyle='#061522';g.fillRect(px-40,py-10,80,20);
   label(g,marker.kind+' '+fmt(marker.v,3),px,py,peach,12,'center',true)
  }
  if(isSignal&&!c.measuring)label(g,'Измерительный свет выключен',w/2,h/2,muted,12,'center');
  if(isFrames&&!datasets.length)label(g,'Нет кадров HSI в этом интервале',w/2,h/2,muted,11,'center');
  g.restore();
  return (px,py)=>{
   if(dots?.length){
    let best=17,hit;
    for(const d of dots){
     const dist=Math.hypot(x(d.time)-px,y(d.v)-py);
     if(dist<best){best=dist;hit=d}
    }
    if(hit)return hit
   }
   return value(px)
  }
 },change:v=>typeof v==='number'?exp.seek(v):exp.seek(v.point.time,true,v),key:n=>exp.seek(exp.run.rows[clamp(exp.index+n,0,exp.run.rows.length-1)].time)},full)
}
function record(api,exp){
 const {panel,session}=api,{c}=exp;
 let show,summary,formula,refLabel,light,sampleLabel,timeRead,calc,mismatch;
 const levels=['F₀','Fₘ','F','Fₘ′','F₀′'];
 const parts=['fo','fm','f','fmp','fop'];
 function importFile(){
  const input=el('input');input.type='file';input.accept='.csv,.tsv,.txt';
  const output=el('output','w-message');
  const message='Один ряд на импульс. Время в секундах от начала опыта. Столбцы time, F0, Fm, F, Fmp. Дополнительно F0p и ROI. Разделитель — точка с запятой, табуляция или запятая.';
  const pane=note('Своя запись PAM',hint(message),field('Таблица CSV',input),
   btn('Прочитать таблицу',async()=>{
    try{
     if(!input.files.length)throw Error('Выберите таблицу.');
     if(input.files[0].size>4000000)throw Error('Максимальный размер файла 4 МБ.');
     const groups=pulseGroups(await input.files[0].text());
     if(!api.active||!output.isConnected)return;
     session.groups=groups;
     session.pulses=groups.get(session.blocks.optics?.cam?.roi)??groups.values().next().value;
     c.custom=true;c.i=0;exp.rebuild()
    }catch(error){output.textContent=error.message}
   }),output,hint('Данные читаются в памяти вкладки. Для сопоставления укажите такое же имя ROI и единый отсчёт времени в HSI.'));
  if(session.pulses)pane.append(btn('Удалить свои данные из опыта',()=>{
   delete session.pulses;delete session.groups;delete session.hsiFrames;c.custom=false;exp.rebuild()
  },'lesson-link'));
  return pane
 }
 return {
  title:'PAM и HSI',
  build(){
   if(session.pulses)panel.append(switcher(['Учебный сигнал','Моя запись'],+exp.imported,n=>{c.custom=!!n;exp.rebuild()}));
   if(exp.imported&&session.groups.size>1){
    panel.append(select([...session.groups.keys()].map(k=>[k,'ROI · '+k]),exp.run.region,n=>{
     session.pulses=session.groups.get(n);c.i=0;exp.rebuild()
    },'Область PAM'))
   }
   refLabel=sub('');panel.append(refLabel);
   if(!exp.imported){
    panel.append(row(...[['measuring','Измерительный свет'],['actinic','Актиничный'],['fr','Дальний красный'],['sat','Насыщающие импульсы']].map(([key,name])=>{
     const item=check(name,c[key],v=>{
      if(key==='actinic'&&v&&!c.light)c.light=1.15;
      exp.set(key,v,true)
     });
     if(key==='actinic')exp.actinic=item.querySelector('input');
     return item
    })),
     range('Темновая адаптация',0,35,c.dark,1,x=>exp.set('dark',x),v=>v+' мин'),
     select([10,20,30,60,90].map(t=>[t,'Импульс каждые '+t+' с']),c.pulse,x=>exp.set('pulse',+x),'Период импульсов'))
   }
   show=readout(panel,levels.map(t=>[t]));
   light=hint('');panel.append(light);
   summary=readout(panel,fields.map(([,label])=>[label]));
   panel.append(select(fields.map(([k,label])=>[k,'Расчёт '+label]),c.formula,n=>{c.formula=n;exp.refresh()} ,'Формула показателя'));
   formula=text('');calc=hint('');panel.append(box(formula,calc));
   sampleLabel=sub('');panel.append(sampleLabel);
   timeRead=readout(panel,[['PRI'],['NDVI']]);mismatch=hint('');
   panel.append(mismatch,check('Интерполяция HSI',c.interpolate,v=>{c.interpolate=v;exp.refresh()}),
    select([['pri','График PRI'],['ndvi','График NDVI']],c.band,v=>{c.band=v;api.refresh()},'Индекс HSI'));
   panel.append(importFile());
   api.link('Камера HSI',()=>api.go('optics',2));
   if(!exp.imported){
    exp.controls();
    api.link('PsbS в выбранный момент',()=>api.change(1));api.link('Ремонт D1',()=>api.change(3))
   }
   panel.append(hint('F₀′ по оценке Оксборо и Бейкера равен F₀ / (Fᵥ/Fₘ + F₀/Fₘ′). Для qL принята модель общего пула возбуждений. Сам по себе PRI не измеряет количество зеаксантина.'));
   api.next('От листа к колосу',()=>api.go('ear',0));
   curves(api,exp,exp.imported?['f','fmp','fo']:['f'],exp.imported?'Уровни на импульсах':'Флуоресценция · отн. ед.',true,!exp.imported);
   curves(api,exp,[c.band],'HSI · область листа')
  },
  update(p,h){
   const [key,name,expression]=fields.find(([k])=>k===c.formula);
   const full=exp.imported||c.sat&&c.measuring,readable=exp.imported||c.measuring;
   refLabel.textContent=(exp.imported?'ROI '+exp.run.region:'Модель')+' · '+times(p.time)+(exp.marker?' · '+exp.marker.kind+' '+fmt(exp.marker.v,3):'');
   show(...parts.map(k=>fmt(readable&&(full||k==='f'||k==='fo')?p[k]:NaN,3)));
   light.textContent=full?(exp.imported?p.estimate?'F₀′ рассчитан.':'F₀′ взят из таблицы.':c.fr?
    'F₀′ на учебной пробе с дальним красным. Значение задано моделью.':'F₀′ рассчитан по F₀ и максимумам.'):'Для расчёта нужны измерительный свет и насыщающие импульсы.';
   summary(...fields.map(([name])=>full?fmt(p[name],3):'—'));
   const [a,b]=exp.interval();
   const values=expression.replace(/Fₘ′|F₀′|Fₘ|F₀|F/g,m=>fmt(p[parts[levels.indexOf(m)]],3));
   formula.textContent=name+' = '+expression+(full?' = '+values+' ≈ '+fmt(p[key],3):'');
   calc.textContent=full?'Среднее на интервале '+times(a)+' – '+times(b)+' · '+fmt(intervalMean(exp.run.rows,a,b,key),3)+'.':'';
   sampleLabel.textContent=exp.imported?'Моя съёмка HSI':'HSI · учебный кадр каждые 8 с';
   timeRead(fmt(h?.pri,3),fmt(h?.ndvi,3));
   mismatch.textContent=!h?'Нет кадра с той же меткой ROI.':h.linear?'Линейная интерполяция между '+fmt(h.from,1)+' и '+fmt(h.to,1)+' с.':
    'Кадр '+fmt(h.time,1)+' с · сдвиг '+fmt(h.time-p.time,1)+' с'+(h.bands?' · пиксель '+h.x+', '+h.y+' · '+h.bands.map(v=>fmt(v,1)).join(' / ')+' нм.':'.')
  }
 }
}

function create(api,i){
 const {panel,session,config:c}=api;
 if(api.context?.simulated)c.custom=false;
 const optics=sample(session).q;
 let scene,clock,scrub;
 const exp={
  c,
  get imported(){return !!(session.pulses&&i===4&&c.custom)},
  get index(){return exp.imported?c.i:c.t},
  point(){return exp.run.rows[exp.index]},
  interval(){
   const a=exp.run.rows[0].time,b=exp.run.end;
   if(c.zoom===0)return [a,Math.max(a+1,b)];
   const d=Math.min(c.zoom,b-a);
   const from=clamp(c.center-d/2,a,b-d);
   return [from,Math.max(from+1,from+d)]
  },
  seek(t,manual=true,marker){
   exp.marker=marker;
   const {rows}=exp.run;
   if(manual)api.stop();
   const k=nearest(rows,t);
   if(exp.imported)c.i=k;else c.t=k;
   if(manual)clock=rows[k].time;
   if(c.zoom){
    const [a,b]=exp.interval();
    if(clock<a||clock>b)c.center=clock
   }
   exp.refresh()
  },
  refresh(){
   const p=exp.point();
   if(!exp.imported)Object.assign(session.conditions,{quick:p.quick,damage:p.damage,zea:p.Z+p.A*.36,open:p.qL});
   const h=matchHSI(exp.frames,exp.imported?exp.run.region:'Модель',p.time,c.interpolate);
   scene.update(p,h);
   scrub?.(p.time);api.repaint()
  },
  rebuild(){
   api.stop();c.center=exp.imported?session.pulses.rows[c.i].time:c.t;c.zoom=0;
   simulate();api.refresh()
  },
  set(k,v,ui=false){
   c[k]=v;simulate();
   if(ui)api.refresh();else exp.refresh()
  },
  controls(){
   panel.append(range('Актиничный свет',0,2300,c.light*1000,25,v=>{
    c.actinic=v>0;if(exp.actinic)exp.actinic.checked=c.actinic;exp.set('light',v/1000)
   },n=>n+' мкмоль м⁻² с⁻¹'),
    range('Экспозиция',1,60,c.minutes,1,v=>{exp.set('minutes',v);const bar=api.foot.querySelector('input');if(bar)bar.max=exp.run.end},v=>v+' мин'),
    select([[1,'Реальное время'],[4,'Скорость ×4'],[15,'Скорость ×15'],[60,'Скорость ×60']],c.speed,n=>{c.speed=+n},'Ход времени'))
  }
 };
 function simulate(){
  exp.marker=null;
  if(exp.imported){
   exp.run=session.pulses;
   c.i=clamp(c.i,0,exp.run.rows.length-1);
   exp.frames=(session.hsiFrames??[]).filter(f=>f.region===exp.run.region).sort((a,b)=>a.time-b.time)
  }else{
   exp.run=protocol({...c,light:c.actinic?c.light:0});
   for(const p of exp.run.rows)p.V=1-p.A-p.Z;
   exp.frames=exp.run.rows.filter(p=>p.time%8===0).map(p=>observe(p,optics,c.geometry));
   c.t=clamp(c.t,0,exp.run.end)
  }
  if(i===4&&!exp.imported)exp.trace=signal(exp.run.rows,exp.run.relax,c.pulse,c.measuring,c.fr,c.sat);
  clock=exp.point().time
 }
 simulate();
 scene=[shadow,cycle,redistribution,repair,record][i](api,exp);
 const keys=[['yII','npq'],['V','A','Z','psbs'],['redox','LHC'],['quick','damage']][i];
 return {
  title:scene.title,
  build(){
   panel.append(sub(exp.imported?'Импорт · PAM':plotId(session)+' · лист'),
    row(btn('С начала',()=>{exp.seek(exp.run.rows[0].time);api.play()}),
     select([[0,'Весь опыт'],[90,'Окно 90 с'],[300,'Окно 5 мин'],[900,'Окно 15 мин']],c.zoom,v=>{c.zoom=+v;c.center=exp.point().time;exp.refresh()},'Интервал графика')));
   scene.build();
   if(i!==4){
    curves(api,exp,keys,'Время · мин:с');
    api.legend(...keys.map(k=>metric[k]));
    api.link('Запись PAM и HSI',()=>api.change(4))
   }
   if(!exp.imported){
    panel.append(note('Освещение участка',range('В тени остаётся',1,85,100*c.shade,1,v=>exp.set('shade',v/100),v=>v+' %'),
     check('Влияние угла тени на HSI',c.geometry,v=>exp.set('geometry',v)),
     hint('Изменения PsbS, D1 и состава антенны рассчитываются по модели. Уровни между импульсами — прогноз. Их нельзя восстановить однозначно из одной кривой.')))
   }
   scrub=api.scrub('Время',exp.run.end,exp.point().time,t=>exp.seek(t),times,exp.imported?'any':1,exp.run.rows[0].time);
   exp.refresh()
  },
  pick:scene.pick,advance:scene.advance,out:scene.out,
  tick(dt){
   const before=exp.index;
   clock+=dt*c.speed;
   if(clock>=exp.run.end){api.stop();clock=exp.run.end}
   if(nearest(exp.run.rows,clock)===before)return false;
   exp.seek(clock,false);return true
  },
  reset(){scene.reset?.();c.zoom=0;exp.seek(exp.run.rows[0].time)}
 }
}
export function experiment(api){
 const c=api.config;
 if(c.t==null)Object.assign(c,{t:45,i:0,center:45,zoom:0,minutes:12,light:1.15,balance:.3,shade:.18,geometry:true,
  qE:true,vde:true,mobile:true,repair:true,dye:-1,repairStage:0,measuring:true,actinic:true,fr:false,sat:true,
  pulse:30,dark:20,speed:4,interpolate:false,custom:false,formula:'yII',band:'pri'});
 return {
  subtitle:'Флаговый лист · Исследователь',tabs:['Тень','Ксантофиллы','LHCII','D1','PAM / HSI'],
  scene:i=>create(api,i),
  note:'Сценарий с разными постоянными времени иллюстрирует возможную кинетику. Пул PQ зависит от баланса возбуждения. Короткие насыщающие импульсы PAM и однооборотные вспышки опыта Кока имеют разное назначение. Координаты пигментов взяты из wwPDB CCD.',
  sources:[
   ['Тушение возбуждений · The Plant Cell','https://academic.oup.com/plcell/article/37/11/koaf240/8277102'],
   ['Переходы состояний LHCII','https://www.mdpi.com/2223-7747/12/5/1173'],
   ['Цикл ремонта фотосистемы II','https://pmc.ncbi.nlm.nih.gov/articles/PMC5058467/'],
   ['Анализ флуоресценции хлорофилла','https://academic.oup.com/jxb/article/64/13/3983/436509']
  ]
 }
}
