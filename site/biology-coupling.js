import {append,node,p,svg,action,pressed,controls,link} from './explorer-ui.js';
import {bioHistory} from './biology-history.js';
import {couplingFigure} from './biology-energy-diagrams.js';
const settings={
  normal:['Без сбоя','Цепь откачивает H⁺. Через АТФ-синтазу они возвращаются. Когда потоки уравновешены, градиент сохраняется, хотя протоны продолжают двигаться.'],
  anoxia:['Нет O₂','Без конечного акцептора электронов цепь останавливается. Запас градиента ещё ненадолго поддерживает синтез АТФ, затем иссякает. Гликолиз здесь не показан.'],
  block:['Синтаза закрыта','Протоны почти не возвращаются. Сильный градиент мешает цепи перекачивать новые H⁺. Расход O₂ падает, хотя кислород доступен.'],
  leak:['Утечка H⁺','Протоны обходят АТФ-синтазу. Градиент ослабевает, дыхательная цепь быстрее расходует O₂, но синтез АТФ замедляется. Больше энергии рассеивается в виде тепла.']
};
// Dimensionless proton-motive force. Linear pump backpressure and parallel return paths.
// Integrate both state and fluxes analytically for reversible timeline scrubbing.
export function coupling(mode,t){
  const pump=mode==='anoxia'?0:2,rotor=mode==='block'?0:1,leak=mode==='leak'?5:.05;
  const rate=pump+rotor+leak,initial=2/3.05,target=pump/rate;
  const g=target+(initial-target)*Math.exp(-rate*t);
  const area=target*t+(initial-target)*(-Math.expm1(-rate*t))/rate;
  return {g,oxygen:pump*(1-g),atp:rotor*g,loss:leak*g,
    angles:[pump*(t-area),rotor*area,leak*area]};
}
const path=(d,stroke,width=2)=>svg('path',{d,fill:'none',stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'});
const label=(x,y,s)=>svg('text',{x,y,fill:'#c8dfe2','font-size':13,'text-anchor':'middle'},s);
export function couplingLab(prok){
  const box=node('section','bio-coupling');
  const {pic,draw}=couplingFigure(prok);
  const buttons=controls('Условие опыта'),chart=svg('svg',{viewBox:'0 0 360 156',role:'img','aria-label':'Изменения относительно нормы во времени'});
  const output=node('div','bc-indicators'),desc=p(''),cursor=path('M0 13 V121','#f3ffff',1.5);
  const tracks=[['oxygen','Расход O₂','#89cdff'],['g','Градиент','#99ead8'],['atp','Синтез АТФ','#ffd483']];
  const base=coupling('normal',0);
  let frame=0,mode='normal',phase=1;
  const slider=Object.assign(node('input'),{type:'range',min:0,max:1000,value:1000});
  slider.setAttribute('aria-label','Время после изменения условий');
  const play=action('Повторить',()=>{if(frame){stop();return;}if(phase>=1)paint(0);run();});
  const stop=()=>{cancelAnimationFrame(frame);frame=0;play.textContent=phase>=1?'Повторить':'Продолжить';};
  function paint(f){
    phase=f;slider.value=String(Math.round(f*1000));
    const data=coupling(mode,f*4);
    draw(mode,data);cursor.setAttribute('transform','translate('+(47+298*f)+' 0)');
    tracks.forEach(([k],i)=>{output.children[i].lastChild.textContent=Math.round(100*data[k]/base[k])+' %';});
  }
  function run(){
    let last=0;
    function tick(now){
      if(!box.isConnected){stop();return;}
      if(last)paint(Math.min(1,phase+Math.min(now-last,100)/8000));
      last=now;
      if(phase>=1)stop();else frame=requestAnimationFrame(tick);
    }
    play.textContent='Пауза';frame=requestAnimationFrame(tick);
  }
  function select(key){
    stop();mode=key;
    [...buttons.children].forEach((b,i)=>pressed(b,Object.keys(settings)[i]===mode));
    desc.textContent=settings[mode][1];
    chart.replaceChildren();
    for(const n of [0,1,2])chart.append(label(21,125-51*n,n*100+' %'),path('M47 '+(121-51*n)+' H345','#34505b',1));
    chart.append(label(196,145,'Время после изменения условий →'));
    for(const [k,,color] of tracks){
      const curve=path(Array.from({length:161},(_,i)=>(i?'L':'M')+(47+298*i/160)+' '+(121-51*coupling(key,i/40)[k]/base[k])).join(' '),color,2.7);
      if(k==='atp')curve.setAttribute('stroke-dasharray','5 6');
      chart.append(curve);
    }
    chart.append(cursor);
    const auto=key!=='normal'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    paint(auto?0:1);if(auto)run();else stop();
  }
  for(const [key,[title]] of Object.entries(settings))buttons.append(action(title,()=>select(key)));
  for(const [,title,color] of tracks){
    const row=append(node('div'),node('span','',title),node('b'));
    row.style.color=color;output.append(row);
  }
  slider.oninput=()=>{paint(slider.valueAsNumber/1000);stop();};
  const header=append(node('div','bio-energy-foot'),node('h3','','Можно ли дышать быстрее и получать меньше АТФ?'),bioHistory(()=>{stop();return 'mitochondrion'}));
  box.append(header,buttons,append(node('div','bc-grid'),pic,append(node('div'),output,chart,controls('Ход опыта',play,slider))),desc,
    p('100 % — исходный уровень каждого показателя. Модель сравнивает скорости и силу градиента. Время и потоки условны. Субстрат и АДФ доступны, обратная работа синтазы не учитывается. Штриховая линия синтеза АТФ может совпадать с градиентом.'),
    link('OpenStax · Дыхательная цепь и хемиосмос','https://openstax.org/books/biology-2e/pages/7-4-oxidative-phosphorylation'));
  select('normal');
  return {box,stop};
}
