import {V,readout,hint,sub,select,switcher,plotId,lineName} from './widgets.js';
import {T,bundle,ball,at} from './geometry.js';
import {blade,bend,stalk,cluster} from './botany.js';
import {fmt,pct,mint,gold,clamp,axes,trace,cursor} from './plot.js';
import {dateName,record,canopy,stageName,stages,sample} from './trials.js';
import {uptake,meristem,mycorrhiza} from './root.js';
import {grain} from './grain.js';

function season(api){
 const {s,panel,session,config:c}=api;
 const cfg=c.year??={speed:6,run:false};
 const records=[false,true].map(w=>record(session.line,session.rep,w));
 const initial=sample(session).day;
 let time=clamp(initial,2,171);
 const stagesOf=r=>[9,28,59,86,r.heading+1,r.heading+7,r.heading+20,Math.ceil(r.maturity)];
 s.frame(13.45,8.35);
 const stems=bundle(s.group,1690,()=>{},1);
 const items=records.map((r,j)=>{
  const soil=cluster(s.group,j?3.11:-3.11,-2.61,0);
  ball(soil,V(0,-.091,-.117),V(2.46,.45,1.37),j?0x584137:0x73523b);
  const plants=[];
  for(let k=0;k<8;k++){
   const pos=V(soil.position.x+(k<4?-.69:.69)+.118*(k%4),-2.37,k<4?-.14:.15);
   const item={pos,leaves:Array.from({length:5},()=>blade(s.group,19))};
   plants.push(item)
  }
  return plants
 });
 const series=records.map(r=>Array.from({length:170},(_,i)=>canopy(r,i+2).lai));
 let stage,legend,report,stats,stats2,scrub,graph;
 const wet=()=>+session.irrigated;
 function render(u){
  time=u;
  const day=Math.round(time);
  if(day<records[wet()].heading||day-records[wet()].heading>52)session.phase=false;
  session.day=day+(session.phase?110-records[wet()].heading:0);
  stems.begin();
  const active=records[wet()];
  for(const [j,r] of records.entries()){
   const q=canopy(r,day),deficit=clamp(1.09-q.water),sene=1-q.green;
   const green=new T.Color(0x639936).lerp(new T.Color(0xdb9f41),sene);
   const head=new T.Color(0x98ba37).lerp(new T.Color(0xe4b151),clamp(q.age/35));
   for(const [k,{pos,leaves}] of items[j].entries()){
    const n=k%4;
    const onset=n===0?0:15+(n-1)*9;
    const emergence=T.MathUtils.smoothstep(day,onset,onset+21);
    const h=(.13+4.85*q.plantHeight)*emergence*(1-.0674*n);
    const tilt=(.05-.21*n)*(k%2?1:-1)*.52+(.72*r.lodged*clamp((q.age-8)/28));
    const top=stalk(stems,pos,1.14,h,tilt,green,head,clamp((q.age-1.6*n+2)/11));
    for(let i=0;i<5;i++){
     const l=leaves[i],size=clamp((day-(n?onset:0)-[0,12,24,46,74][i])/14);
     l.visible=size>.018;
     if(!l.visible)continue;
     const a=i*3.13+n*.63+2*j*Math.PI+k*.18;
     const start=at(pos,top,.18+.151*i);
     const dir=V(Math.cos(a),0,Math.sin(a));
     const old=clamp(sene+.14*(3-i));
     l.material.color.copy(green).lerp(new T.Color(0xb88633),old*.66);
     bend(l,start,size*(1.71+q.water*.49),dir,.35+.71*old,1.6+.7*old-.49*deficit,deficit,.114+.031*q.water)
    }
   }
   const display=j?stats2:stats;
   display(stageName(r,day),fmt(q.plantHeight*100,0)+' см',fmt(q.lai,1),pct(q.green));
  }
  stems.end();
  legend.textContent=plotId(session)+' · '+dateName(day);
  report.textContent=stageName(active,day)+' · '+(day<active.heading?'до колошения '+(active.heading-day)+' дн.':'после колошения '+(day-active.heading)+' дн.');
  stage.value=stages.indexOf(stageName(active,day));
  graph.paint();scrub(day);s.redraw()
 }
 function manual(u){cfg.run=false;api.stop();render(clamp(u,2,171))}
 function flip(k){session.irrigated=!!k;api.refresh()}
 return {
  title:'Два варианта полива',
  build(){
   legend=sub('');report=hint('');
   panel.append(legend,
    switcher(['Без орошения','С поливом'],wet(),flip),
    report,select(stages.map((n,i)=>[i,n]),0,i=>manual(stagesOf(records[wet()])[+i]),'Фаза развития'));
   stage=panel.querySelector('select[aria-label="Фаза развития"]');
   api.next('Показать весь сезон',()=>{cfg.run=true;render(2);api.play()});
   const list=[['Фаза'],['Высота'],['LAI'],['Зелёная доля']];
   panel.append(sub('Без дополнительного орошения'));stats=readout(panel,list);
   panel.append(sub('С дополнительным орошением'));stats2=readout(panel,list);
   api.tag('Без орошения',V(-3.1,-3.56,.63),()=>flip(0),'hot');
   api.tag('С поливом',V(3.1,-3.56,.63),()=>flip(1),'light');
   api.legend(['Без орошения',gold],['С поливом',mint]);
   panel.append(hint('Учебный сезон. У одной линии в двух средах меняются срок колошения, скручивание листьев и площадь зелёной поверхности. LAI — односторонняя площадь листьев на единицу почвы.'));
   api.link('Корень и вода',()=>api.change(1));api.link('К устьицам',()=>api.trail('co2'));
   api.link('Метки углерода и азота',()=>api.change(4));
   api.link('Эта делянка с воздуха',()=>api.go('field',0));
   graph=api.graph({name:'Листовая поверхность двух посевов',draw(g,w,h){
    const {x,y,value,top,bottom}=axes(g,w,h,{x0:2,x1:171,y1:Math.max(5,Math.ceil(Math.max(...series.flat()))),
     xticks:[2,44,86,129,171],xLabel:dateName,title:'LAI · м²/м²',legend:lineName(session.line)});
    series.forEach((v,i)=>trace(g,v,(_,j)=>x(j+2),u=>y(u),i?mint:gold,i===wet()?2.6:1.55));
    cursor(g,x(time),top,bottom,y(series[wet()][Math.round(time)-2]));
    return px=>value(px)
   },change:manual,key:n=>manual(time+n)});
   scrub=api.scrub('Дата',171,time,manual,dateName,1,2);
   render(time)
  },
  tick(dt){if(!cfg.run)return false;const next=Math.min(171,time+dt*cfg.speed);
   if(Math.round(time)!==Math.round(next))render(next);else time=next;
   if(next>=171){cfg.run=false;api.stop()}return true
  },
  reset(){cfg.run=false;time=initial}
 }
}
export function experiment(api){
 return {subtitle:'Физиология · сезон 2',tabs:['Сезон','Корень','Деление','Микориза','Зерно'],
  scene:i=>[season,uptake,meristem,mycorrhiza,grain][i](api),
  note:'Сроки и режимы полива заданы в учебной модели. Один путь метки иллюстрирует перенос вещества. Размеры органов и времена обмена показаны в разных масштабах.',
  sources:[
   ['Орошение · полевой опыт ICARDA в Сирии с твёрдой пшеницей','https://icarda.org/publications/27665/management-alternatives-improved-durum-wheat-production-under-supplemental'],
   ['Фотосинтез колоса при дефиците воды','https://link.springer.com/article/10.1007/s00425-004-1455-7'],
   ['Повторная фиксация CO₂','https://academic.oup.com/jxb/article-abstract/47/10/1567/565999'],
   ['Развитие зерновки','https://bmcplantbiol.biomedcentral.com/articles/10.1186/1471-2229-8-39']
  ]
 }
}
