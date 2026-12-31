import {btn,el,note,hint,range,row,select,check,sub,readout,plotId,switcher,lineName,table} from './widgets.js';
import {axes,clamp,fmt,pct,white,muted,mint,gold,line,label,cursor,dot,trace} from './plot.js';
import {alignTime,samplingWindow,plots,plotFor,record,width,dx,dy,panel as genotypes,markers,stageName,dateName,traits,nLines,timeSeries,measure,decline} from './trials.js';
import {bands,sceneData,extent,xy,plotAt,cameraGeometry,mosaic,assign,highlighted} from './spatial.js';
import {flight,rgb} from './field-objects.js';
const modes=['RGB','NDVI','NDRE','PRI','Высота','Полегание'];
const options=genotypes.map(({id})=>[id,lineName(id)]);
function plotMap(api,state,space=false){
 const {config:c,session:s}=api;
 const cfg=c.platform;
 function draw(g,w,h){
  const data=state.data,active=plotFor(s),sat=state.sat;
  const scale=Math.min((w-43)/extent[0],(h-46)/extent[1]);
  const W=extent[0]*scale,H=extent[1]*scale,x0=(w-W)*.5,y0=(h-H)*.5;
  const x=m=>x0+m*scale,y=m=>y0+m*scale;
  const rect=(a,b,u,v,tone,stroke=false,k=1)=>{
   g.lineWidth=k;
   if(stroke){g.strokeStyle=tone;g.strokeRect(x(a),y(b),scale*u,scale*v)}
   else{g.fillStyle=tone;g.fillRect(x(a),y(b),scale*u,scale*v)}
  };
  label(g,space?'Sentinel-2 · '+cfg.band:'Ортофотоплан · '+cfg.view,10,12,white,12,'left',true);
  label(g,(space?sat.gsd+' м':'Модель')+' · '+(s.phase?'по фазе':dateName(data[active.slot].date)),w-10,12,mint,11,'right');
  g.save();
  g.beginPath();g.rect(x0,y0,W,H);g.clip();
  rect(0,0,...extent,'#896849');
  for(const item of data){
   const {p}=item,from=p.x*dx+.6,to=p.y*dy+.6;
   const shade=s.group||s.allele?highlighted(s,p.line)?1:.39:1;
   rect(from,to,4,7.2,rgb(item,space?'RGB':cfg.view,shade));
   if(scale>2.9)for(let k=0;k<8;k++)line(g,x(from+k*.5),y(to),x(from+k*.5-.041),y(to+7.2),'#15291153',.85)
  }
  if(space){
   const [low,high]=sat.stretch;
   for(const v of sat.cells){
    const t=clamp((v.value-low)/(high-low));
    const shade=cfg.band==='NDVI'?'rgb('+(206-t*166)+','+(131+52*t)+','+(52+84*t)+')':'rgb('+(30+t*206)+','+(39+t*203)+','+(60+t*174)+')';
    g.globalAlpha=cfg.alpha;
    rect(v.x,v.y,sat.gsd+.03,sat.gsd+.03,shade);
    g.globalAlpha=1;
    rect(v.x,v.y,sat.gsd,sat.gsd,'#152c4b8c',true,.87)
   }
   if(cfg.edges)for(const {p} of data)rect(p.x*dx+.6,p.y*dy+.6,4,7.2,'#11324299',true,.72);
   const v=state.cell;
   rect(v.x,v.y,sat.gsd,sat.gsd,'#041323',true,4);rect(v.x,v.y,sat.gsd,sat.gsd,gold,true,2.1)
  }
  for(const p of plots){
   if(p.line!==s.line&&!(s.allele||s.group))continue;
   if(!highlighted(s,p.line)&&p!==active)continue;
   if(space&&p!==active&&!cfg.edges)continue;
   const a=p.x*dx,b=p.y*dy;
   if(p===active)rect(a,b,dx,dy,'#06182a',true,4.4);
   rect(a,b,dx,dy,p===active?gold:mint,true,p===active?2.45:1.04)
  }
  for(let j=1;j<=2;j++)line(g,x0,y(j*dy*4),x0+W,y(j*dy*4),'#e7eaf6a1',1.25,[2,3]);
  g.restore();
  for(let j=0;j<3;j++)label(g,['I','II','III'][j],x0-12,y((j*4+2)*dy),muted,11,'center');
  const bar=scale*20;
  line(g,x0,h-11,x0+bar,h-11,white,1.9);label(g,'20 м',x0+bar+6,h-11,white,10);
  if(space&&W>385){
   const color=g.createLinearGradient(w/2-51,0,w/2+51,0);
   const ndvi=cfg.band==='NDVI';
   color.addColorStop(0,ndvi?'#ce8334':'#1e273c');
   color.addColorStop(1,ndvi?'#28b788':'#eceaea');
   g.fillStyle=color;g.fillRect(w/2-51,h-14,102,6);
   label(g,fmt(sat.stretch[0],3),w/2-57,h-11,white,10,'right');
   label(g,fmt(sat.stretch[1],3),w/2+57,h-11,white,10)
  }
  label(g,lineName(active.line)+' · '+(active.x+1)+' × '+(active.y+1),x0+W,h-11,gold,11,'right');
  return (a,b)=>{
   const m=(a-x0)/scale,n=(b-y0)/scale,p=plotAt(m,n);
   if(p)return [p,m,n]
  }
 }
 return api.graph({name:space?'Выбор спутникового пикселя':'Карта делянок и повторностей',draw,drag:false,
  change:([p,x,y])=>{if(space){state.detect(x,y)}else state.choose(p)},
  key:n=>{const p=plots[(plotFor(s).slot+plots.length+n)%plots.length];state.choose(p)}
 },true)
}
function measurements(api,state){
 const {session:s,panel}=api;
 const c=api.config;
 const pair=()=>[s.line,c.compare];
 let values,graph;
 const view=el('div');
 const point=value=>s.phase?(value>=0?'+':'')+value+' дн.':dateName(110+value);
 function graphDraw(g,w,h){
  const rows=pair().map(id=>timeSeries(id,s.irrigated,s.phase,s.trait,false,1,state.window));
  const all=rows.flat();
  const lo=Math.min(...all.map(v=>v.value-v.sd)),hi=Math.max(...all.map(v=>v.value+v.sd));
  const a=lo-.014,b=hi+.014;
  const [x0,x1]=state.window.map(t=>t-110);
  const xticks=c.fullSeason?Array.from({length:5},(_,i)=>Math.round(x0+(x1-x0)*i/4)):[0,12,24,36,52];
  const {x,y,value,top,bottom}=axes(g,w,h,{x0,x1,y0:a,y1:b,xticks,title:s.trait+' · 3 повторности',legend:s.phase?'От колошения':'По дате',xLabel:point,yLabel:v=>fmt(v,2),left:41,right:27});
  g.fillStyle='#92e8d416';g.fillRect(x(12),top,x(36)-x(12),bottom-top);
  rows.forEach((list,j)=>{
   const color=j?gold:mint;
   trace(g,list,p=>x(p.day),p=>y(p.value),color,2);
   for(const p of list){line(g,x(p.day),y(p.value+p.sd),x(p.day),y(p.value-p.sd),color,.84);dot(g,x(p.day),y(p.value),2.29,color)}
  });
  cursor(g,x(s.day-110),top,bottom);
  return x=>Math.round(value(x))+110
 }
 function update(){
  const data=pair().map(i=>{
   const series=timeSeries(i,s.irrigated,s.phase,s.trait);
   const mean=[0,1,2].reduce((v,j)=>{
    const rec=record(i,j,s.irrigated);
    return v+measure(rec,s.phase?rec.heading+s.day-110:s.day,s.trait)/3
   },0);
   return [fmt(mean,3),fmt(decline(series),2)]
  });
  if(values){
   view.replaceChildren();
   table(view,['Линия',s.trait,'Спад ×10³/день'],data.map(([a,b],j)=>[lineName(pair()[j]),a,b]));
   graph.paint()
  }
 }
 function render(){
  panel.append(select(options.filter(([id])=>id!==s.line),c.compare,id=>{c.compare=+id;api.refresh()},'Вторая линия'),
   select(traits.map(t=>[t,t]),s.trait,v=>{s.trait=v;api.refresh()},'Признак'),
   switcher(['По дате','От колошения'],+s.phase,v=>{
    alignTime(s,!!v);api.refresh()
   }),check('Весь сезон на графике',c.fullSeason,full=>{
    c.fullSeason=full;
    if(!full)s.day=clamp(s.day,110,162);
    api.refresh()
   }));
  api.legend([lineName(s.line),mint],[lineName(c.compare),gold]);
  panel.append(view,hint('В полосе на графике оцениваем спад линейной регрессией за 12–36 дней. Усы показывают стандартное отклонение трёх повторностей. Сравните способы привязки времени.'));
  api.next('Картировать спад '+s.trait,()=>api.go('mapping',0));
  graph=api.graph({name:'Динамика индекса двух линий',draw:graphDraw,change:d=>state.time(d),key:n=>state.time(s.day+n)});
  values=true;update()
 }
 return {render,update}
}
function create(api,i){
 const {panel,session,config:c}=api;
 const cfg=c.platform,spatial=i===2,rolling=i===3,air=i===0,ortho=i===1;
 if(c.compare===session.line)c.compare=(c.compare+1)%nLines;
 const unit=rolling||air?flight(api,rolling):null;
 let stats,status,identity,which,rep,map,bar,info,pixels,list,fly,motion=false,clock=0;
 const stage={data:[],sat:null,cell:null,choose,time,detect};
 const observation=rolling?measurements(api,stage):null;
 function recalc(){
  const angle=cfg.tilt*Math.cos(cfg.azimuth*Math.PI/180);
  stage.data=sceneData(session,spatial?{}:{tilt:angle,sun:cfg.sun,density:rolling?cfg.density:1});
  if(spatial){
   stage.sat=mosaic(stage.data,cfg.band);
   const levels=stage.sat.cells.filter(v=>v.path<.7).map(v=>v.value).sort((a,b)=>a-b);
   const lo=levels[Math.floor(levels.length*.03)],hi=levels[Math.floor(levels.length*.97)];
   stage.sat.stretch=[lo,Math.max(hi,lo+.001)];
   stage.cell=stage.sat.at(...xy(plotFor(session)))
  }
 }
 function update(){
  const p=plotFor(session),v=stage.data[p.slot];
  if(!stats)return;
  unit?.repaint(stage.data);map?.paint();
  const {rec:r,date,crop}=v;
  status.textContent=plotId(session)+' · '+dateName(date);
  identity.textContent=r.id+' · '+stageName(r,date)+' · '+(crop.age>=0?'+':'')+crop.age+' дн.';
  which.value=session.line;rep.value=session.rep;
  if(observation){observation.update();stats()}
  else if(spatial){
   const v=stage.cell;
   stats(fmt(v.value,3),v.items.length,pct(v.cover),pct(v.soil),pct(v.path));
   info.textContent=(cfg.band==='NDVI'?'NDVI по смешанным отражениям B08 и B04.':cfg.band+' · '+bands[cfg.band].center+' нм · номинальная ширина '+bands[cfg.band].width+' нм.')+
    ' Шкала кадра '+stage.sat.stretch.map(x=>fmt(x,3)).join(' – ')+'.';
   pixels.textContent=(v.x/stage.sat.gsd+1)+' × '+(v.y/stage.sat.gsd+1)+' · пиксель '+stage.sat.gsd+' м';
   list.replaceChildren();
   table(list,['Делянка','Повтор','Площадь'],v.items.map(({p,f})=>[btn(lineName(p.line),()=>{assign(session,p);update()}),String(p.rep+1),pct(f,1)]))
  }else{
   const optics=cameraGeometry(cfg.h,cfg.tilt);
   stats(fmt(100*optics.across,1)+' × '+fmt(100*optics.along,1)+' см',fmt(crop.plantHeight,2)+' м',fmt(crop.lai,1),pct(crop.shade),pct(r.lodged),fmt(crop.at('NDVI'),3))
  }
  bar?.(session.day)
 }
 const nextPlot=p=>rolling?plots[p.slot+width]:p.x<width-1?plots[p.slot+1]:null;
 const action=()=>motion?'Остановить':rolling?'Проехать ряд':'Облететь ряд';
 function toggle(){
  const p=plotFor(session);
  if(motion){motion=false;clock=0;unit.update()}
  else{
   if(!nextPlot(p))choose(plots[rolling?p.x:p.slot-p.x]);
   motion=true;clock=0;api.play()
  }
  fly.textContent=action()
 }
 function choose(p,auto=false){
  if(!p)return;
  if(!auto){motion=false;clock=0;if(fly)fly.textContent=action()}
  if(p.line===c.compare){c.compare=session.line;if(c.compare===p.line)c.compare=(p.line+1)%nLines}
  assign(session,p);
  if(spatial)stage.cell=stage.sat.at(...xy(p));
  if(rolling)api.refresh();else update()
 }
 function detect(x,y){
  const candidate=stage.sat.at(x,y);
  const item=candidate.items.find(a=>a.p===plotFor(session))??candidate.items.slice().sort((a,b)=>b.f-a.f)[0];
  if(item)assign(session,item.p);
  stage.cell=candidate;update()
 }
 function time(d){
  session.day=clamp(Math.round(d),...stage.window);
  recalc();update()
 }
 function visual(){
  if(!rolling&&!spatial)panel.append(select(modes.map(v=>[v,v]),cfg.view,k=>{cfg.view=k;update()},'Режим съёмки'));
  if(!rolling&&!spatial){
   stats=readout(panel,[['Пиксель в центре'],['Высота полога'],['LAI'],['Доля тени'],['Полегание'],['NDVI']]);
   panel.append(range('Высота полёта',6,58,cfg.h,1,v=>{cfg.h=v;update()},v=>v+' м'),
    range('Наклон камеры',0,36,cfg.tilt,1,v=>{cfg.tilt=v;recalc();update()},v=>v+'°'),
    range('Зенит Солнца',5,71,cfg.sun,1,v=>{cfg.sun=v;recalc();update()},v=>v+'°'),
    range('К солнцу → от солнца',0,180,cfg.azimuth,1,v=>{cfg.azimuth=v;recalc();update()},v=>v+'°'),
    hint('Угол обзора 54°, 2048 отсчётов. Размер пикселя рассчитан для центра кадра на ровной земле. Относительные высоты усилены. Ширина проходов 1,2 м.'));
   api.next(air?'Открыть ортофотоплан':'Увидеть со спутника',()=>api.change(air?1:2))
  }else if(spatial){
   pixels=sub('');info=hint('');list=el('div');
   panel.append(switcher(Object.keys(bands),Object.keys(bands).indexOf(cfg.band),v=>{cfg.band=Object.keys(bands)[v];api.refresh()}),
    pixels,info);
   stats=readout(panel,[['Значение'],['Делянок в пикселе'],['Растения'],['Почва внутри рядов'],['Дорожки и край']]);
   panel.append(range('Спутниковый слой',0,1,cfg.alpha,.01,v=>{cfg.alpha=v;map.paint()},v=>pct(v)),
    check('Показать границы делянок',cfg.edges,v=>{cfg.edges=v;map.paint()}),
    hint('Выберите квадрат. Известные границы посадок взяты из плана опыта. Пиксель смешивает отражение участков и почвы. У B04 и B08 нет узких каналов для PRI.'),note('Какие делянки попали внутрь',list));
   api.next('Сравнить на земле',()=>api.change(3))
  }else{
   stats=()=>{};
   observation.render();
   const display=readout(panel,[['LAI'],['NDVI полога']]);
   const canopy=()=>{
    recalc();update();
    const item=stage.data[plotFor(session).slot];display(fmt(item.crop.lai),fmt(item.crop.at('NDVI'),3))
   };
   panel.append(range('Густота для сравнения',.25,2.8,cfg.density,.05,n=>{cfg.density=n;canopy()},v=>'×'+fmt(v,2)),
    hint('Увеличьте густоту. Под насыщенным пологом прирост LAI всё меньше влияет на NDVI. Изменение действует только в этом опыте.'));
   stats=()=>{const v=stage.data[plotFor(session).slot];display(fmt(v.crop.lai),fmt(v.crop.at('NDVI'),3))};
   stats()
  }
 }
 function build(){
  if(rolling&&(session.day<110||session.day>162))c.fullSeason=true;
  stage.window=samplingWindow(session,!rolling||c.fullSeason);
  recalc();
  status=sub('');identity=hint('');
  which=select(options,session.line,id=>choose(plotFor({line:+id,rep:session.rep})),'Линия на поле');
  rep=select([0,1,2].map(n=>[n,'Повтор '+(n+1)]),session.rep,n=>choose(plotFor({line:session.line,rep:+n})),'Повторность');
  panel.append(status,identity,row(which,rep),switcher(['Без орошения','Полив'],+session.irrigated,v=>{
   session.irrigated=!!v;session.conditions={};api.refresh()
  }));
  if(session.group||session.allele){
   panel.append(hint(session.group?'Подсвечен отбор из '+session.group.length+' линий.':'Метка '+markers[session.allele.marker].name+' · аллель '+(session.allele.value?'T':'C')+'. Все повторности.'),
    btn('Снять выделение',()=>{session.allele=session.group=null;api.refresh()},'lesson-link'))
  }
  visual();
  if(ortho||spatial)map=plotMap(api,stage,spatial);
  if(unit){
   api.tag('Делянка',()=>unit.center(),()=>api.go('optics',2,{simulated:true}),'hot');
   api.tag(air?'БПЛА':'Платформа',()=>unit.instrument(),toggle);
   fly=btn(action(),toggle);
   const caption=()=>unit.inDetail()?'Всё поле':air?'К дрону':'К платформе';
   const near=btn(caption(),()=>{
    unit.toggle();near.textContent=caption()
   });
   identity.after(row(fly,near));
   panel.append(row(btn('Предыдущая',()=>choose(plots[(plotFor(session).slot+plots.length-1)%plots.length])),
    btn('Следующая',()=>choose(plots[(plotFor(session).slot+1)%plots.length]))));
  }
  if(!rolling&&session.phase)panel.append(hint('Показаны разные даты при одинаковой фазе. Для единой даты снимка включите «По дате».'),
   btn('По дате',()=>{alignTime(session,false);api.refresh()},'lesson-link'));
  panel.append(note('Лист выбранной делянки',hint('Флаговый лист выбран на модельной делянке по полевому номеру. Разные приборы требуют отдельной привязки.'),
   btn('Снять спектр HSI',()=>api.go('optics',2,{simulated:true}),'lesson-link'),
   btn('Запись PAM',()=>api.go('stress',4,{simulated:true}),'lesson-link'),
   btn('Весь сезон',()=>api.go('season',0),'lesson-link')));
  if(!rolling)api.link('Сопоставить две линии',()=>api.change(3));
  if(session.allele)api.link('Вернуться к маркеру',()=>api.go('mapping',2));
  if(session.group)api.link('К результатам отбора',()=>api.go('breeding',1));
  bar=api.scrub(session.phase?'От колошения':'Дата',stage.window[1],session.day,time,v=>session.phase?(v>=110?'+':'')+(v-110)+' дн.':dateName(v),1,stage.window[0]);
  update()
 }
 return {
  title:['Над посевом','Карта делянок','Пиксель Sentinel-2','Две линии в поле'][i],
  limit:rolling?14:7,build,pick(x,y){if(unit)choose(unit.pick(x,y))},
  tick(dt,t){
   if(!unit)return false;
   unit.spin(t);
   if(motion){
    clock+=dt/(rolling?2.36:1.04);
    const p=plotFor(session),next=nextPlot(p);
    if(!next){motion=false;fly.textContent=action()}
    else if(clock>=1){
     clock-=1;
     if(!nextPlot(next))motion=false;
     choose(next,true);fly.textContent=action()
    }else{
     unit.update(next,clock*clock*(3-2*clock))
    }
   }
   return motion||air
  },
  reset(){cfg.h=26;cfg.tilt=6;cfg.sun=36;cfg.azimuth=22;cfg.density=1;cfg.view='RGB';cfg.near=true;cfg.nearAir=false;motion=false;clock=0}
 }
}
export function experiment(api){
 const c=api.config;
 c.platform??={view:'RGB',band:'B04',alpha:.89,edges:false,h:26,tilt:6,sun:36,azimuth:22,density:1};
 c.compare??=1;
 return {subtitle:'Фенотипирование · сезон 2',tabs:['БПЛА','Ортофото','Спутник','Платформа'],scene:i=>create(api,i),
  note:'Синтетический опыт DZ. В каждом из трёх блоков 96 линий распределены случайно. Два режима орошения. Спутниковые каналы усреднены по номинальным полосам. Показаны модельные наблюдения. LAI и высота известны из модели роста.',
  sources:[['Каналы Sentinel-2 · Copernicus','https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/UserGuides/Sentinel2BandsComposites.html'],
   ['Полевое фенотипирование','https://pmc.ncbi.nlm.nih.gov/articles/PMC6028805/']]}
}
