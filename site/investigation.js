import {formulaKeys} from './formula-keys.js';
import {evidence} from './investigation-evidence.js';
import {api} from './reports-ui.js';
import {append,node,button,svg} from './substance-ui.js';
import {historyButton} from './discovery.js';
const fmt=n=>n.toLocaleString('ru',{maximumSignificantDigits:5});
const states=new WeakMap();

// Measurements stay on the graph as the pupil explores a second condition.
function plot(box,c,points,current,fit){
  const [x0,x1]=c.range;
  const X=x=>55+445*(x-x0)/(x1-x0),Y=y=>228-191*y/c.max;
  const chart=svg('svg',{viewBox:'0 0 532 279',role:'img','aria-label':c.x+' и '+c.y+'. Точные значения в журнале.'});
  const label=(x,y,s,anchor='middle')=>svg('text',{x,y,fill:'#c8d6ed','font-size':14,'text-anchor':anchor},s);
  chart.append(label(14,19,c.y,'start'),label(516,272,c.x,'end'));
  for(let i=0;i<=4;i++){
    const x=x0+(x1-x0)*i/4,y=c.max*i/4;
    chart.append(svg('path',{d:'M55 '+Y(y)+'H500 M'+X(x)+' 37V228',stroke:'#324960'}),
      label(46,Y(y)+5,fmt(y),'end'),label(X(x),248,fmt(x)));
  }
  for(const [k,fn] of c.models.entries()){
    const color=k?'#ffbf72':'#70ead6';
    if(fit)chart.append(svg('polyline',{points:Array.from({length:181},(_,i)=>{
      const x=x0+(x1-x0)*i/180;return fn(x)===null?'':X(x)+','+Y(fn(x));
    }).join(' '),fill:'none',stroke:color,'stroke-width':2,'stroke-dasharray':k?'6 4':'none'}));
    for(const p of points.filter(p=>p.k===k)){
      chart.append(k?svg('rect',{x:X(p.x)-4,y:Y(p.y)-4,width:8,height:8,fill:color}):
        svg('circle',{cx:X(p.x),cy:Y(p.y),r:4.5,fill:color}));
    }
  }
  if(current.y===null){box.replaceChildren(chart);return;}
  const x=X(current.x),y=Y(current.y);
  chart.append(svg('path',{d:'M55 '+y+'H'+x+'V228',stroke:'#fff8','stroke-dasharray':'3 4',fill:'none'}),
    svg('circle',{cx:x,cy:y,r:8,stroke:'#fff','stroke-width':2,fill:current.k?'#ffbf72':'#70ead6'}));
  box.replaceChildren(chart);
}

export async function investigate(host,cases,back,subject,online){
  const endpoint=subject+'/investigations';
  if(!states.has(host)){
    let book={index:0,pages:{}};
    if(online)book=await api(endpoint);
    else try{book=JSON.parse(localStorage.getItem('science:v1:'+endpoint))??book}catch{}
    states.set(host,{index:book.index,panels:new Map(),book});
  }
  const {book}=states.get(host);
  async function write(entry){
    if(online)return api(endpoint,entry);
    book.index=entry.index;
    book.pages[entry.index]=entry;
    localStorage.setItem('science:v1:'+endpoint,JSON.stringify(book));
    return {revision:entry.revision+1};
  }
  const {panels}=states.get(host);
  const title=node('h2','','Олимпиадная лаборатория');title.tabIndex=-1;
  const picker=node('select');picker.setAttribute('aria-label','Выбрать исследование');
  cases.forEach((c,i)=>picker.add(new Option(c.title,i)));
  picker.selectedIndex=states.get(host).index;
  const stage=node('div','iv-stage');
  function select(){
    const i=picker.selectedIndex;
    states.get(host).index=i;
    if(!panels.has(i))panels.set(i,experiment(cases[i],i,book.pages[i]??{},write,online,subject));
    stage.replaceChildren(panels.get(i));
  }
  picker.onchange=select;
  host.replaceChildren(button('← К чек-листу',back),title,
    node('p','muted small','Авторские задания. Показания рассчитаны по моделям и округлены.'),picker,stage);
  picker.className='iv-picker';select();
}

function experiment(c,index,data,write,online,subject){
  const symbols=field=>subject==='chemistry'?[formulaKeys(field)]:[];
  const root=node('section','iv-study'),chart=node('div','iv-chart');
  const probe=evidence(c);
  const log=node('tbody'),table=append(node('table'),append(node('thead'),append(node('tr'),
    ...['Серия',c.x,c.y].map(t=>node('th','',t)))),log);
  const dial=Object.assign(node('input'),{type:'range',min:c.range[0],max:c.range[1],step:c.range[2],value:c.range[0]});
  const axis=node('output'),read=node('output'),message=node('p','muted small');
  message.setAttribute('role','status');
  let k=data.k??0,fit=data.fit??false,points=[];
  dial.value=data.x??c.range[0];
  const row=p=>append(node('tr'),...[c.series[p.k],fmt(p.x),fmt(p.y)].map(t=>node('td','',t)));
  for(const [series,x] of data.points??[]){
    if(x<c.range[0]||x>c.range[1])continue;
    const y=c.models[series](x);
    if(y===null)continue;
    const p={k:series,x,y};
    points.push(p);log.append(row(p));
  }
  const series=c.series.map((s,i)=>button(s,()=>{k=i;paint()}));
  const curve=button('Показать модель',()=>{fit=!fit;paint()});
  const current=()=>({k,x:+dial.value,y:c.models[k](+dial.value)});
  const save=button('Записать замер',()=>{
    const p=current();
    if(points.some(q=>q.x===p.x&&q.k===k)){message.textContent='Замер уже есть. Измени условие или положение ползунка.';return;}
    points.unshift(p);message.textContent='Записано замеров — '+points.length;
    log.prepend(row(p));
    paint();
  });
  const clear=button('Очистить замеры',()=>{
    points=[];log.replaceChildren();fit=false;message.textContent='Журнал очищен.';paint();
  });
  function paint(){
    const p=current();
    axis.textContent=c.x+' · '+fmt(p.x);read.textContent=p.y===null?'Для приближения выбери добавку от 10 мкмоль/л':c.y+' · '+fmt(p.y);
    save.disabled=p.y===null;
    series.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===k)));
    curve.setAttribute('aria-pressed',String(fit));curve.textContent=fit?'Скрыть модель':'Показать модель';
    plot(chart,c,points,p,fit);
    probe.update(p.x);
  }
  dial.oninput=paint;
  const prediction=node('textarea');prediction.rows=2;prediction.placeholder='Что изменится и почему?';
  const journal=append(node('details','iv-log'),node('summary','','Журнал измерений'),table);
  journal.open=true;
  const study=append(node('div','iv-instrument'),append(node('div','iv-row'),...series),chart,
    append(node('label'),axis,dial),read,append(node('div','iv-row'),save,curve,clear),message,probe.box,journal);
  const analysis=append(node('div','iv-analysis'),node('h3','','Проверка гипотезы'),node('p','',c.task));
  const inputs=[];
  for(const [question,answer,unit,tolerance,hint,solution] of c.steps){
    const value=node('input');value.inputMode='decimal';value.placeholder='Число';
    value.maxLength=48;value.value=data.answers?.[inputs.length]??'';inputs.push(value);
    const feedback=node('p','iv-feedback');feedback.setAttribute('role','status');
    const check=button('Проверить',()=>{
      const raw=value.value.trim().replace(',','.');
      const number=Number(raw);
      const valid=raw!==''&&Number.isFinite(number);
      const ok=valid&&Math.abs(number-answer)<=tolerance+1e-10;
      feedback.dataset.ok=String(ok);
      feedback.textContent=!valid?'Введи число в указанных единицах.':ok?'Верно. '+solution:
        Math.abs(number/answer-1000)<.01||Math.abs(number/answer-.001)<.00001?'Проверь перевод единиц. Разница в тысячу раз.':hint;
    });
    value.onkeydown=e=>{if(e.key==='Enter')check.click()};
    value.oninput=()=>feedback.replaceChildren();
    const explain=append(node('details'),node('summary','','Ход решения'),node('p','',solution));
    analysis.append(append(node('section'),append(node('label'),node('strong','',question),
      append(node('span','iv-row'),value,node('span','',unit))),check,feedback,explain));
  }
  const essay=node('textarea');essay.rows=3;
  analysis.append(append(node('label'),c.challenge,essay),...symbols(essay),append(node('details'),node('summary','','Сверить аргументы'),
    ...c.criteria.map(s=>node('p','','✓ '+s)),node('p','muted small',c.limit)));
  const source=Object.assign(node('a','',c.source[0]),{href:c.source[1],target:'_blank',rel:'noopener'});
  prediction.value=data.prediction??'';prediction.maxLength=600;
  essay.value=data.essay??'';essay.maxLength=1600;
  let revision=data.revision??0,dirty=false,sending=false,timer;
  const status=node('span','muted small',revision?'Журнал восстановлен.':'');
  status.setAttribute('role','status');
  const retry=button('Повторить сохранение',flush);
  retry.hidden=true;
  const footer=append(node('div','iv-row'),status,retry);
  async function flush(){
    clearTimeout(timer);
    if(!dirty||sending)return;
    sending=true;dirty=false;retry.hidden=true;
    status.textContent='Сохраняем…';
    try{
      const result=await write({index,revision,x:+dial.value,k,fit,points:points.map(p=>[p.k,p.x]),
        prediction:prediction.value,essay:essay.value,answers:inputs.map(v=>v.value)});
      revision=result.revision;
      status.textContent=online?'Сохранено в аккаунте.':'Сохранено в браузере.';
    }catch(error){
      status.textContent=error.message;retry.hidden=false;dirty=true;
    }finally{
      sending=false;
      if(dirty&&retry.hidden)flush();
    }
  }
  function queue(delay){
    clearTimeout(timer);dirty=true;
    status.textContent='Есть несохранённые изменения.';
    timer=setTimeout(flush,delay);
  }
  root.addEventListener('input',()=>queue(650));
  root.addEventListener('change',flush);
  for(const control of [...series,save,curve,clear])control.addEventListener('click',()=>queue(0));
  paint();
  return append(root,footer,append(node('div','discovery-row'),node('h3','',c.title),historyButton(()=>c.history)),
    node('p','',c.context),append(node('label'),c.predict,prediction),...symbols(prediction),append(node('div','iv-grid'),study,analysis),source);
}
