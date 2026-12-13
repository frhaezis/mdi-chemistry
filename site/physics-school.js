import {inverse} from './physics-inverse.js';
import {links} from './physics-pathways.js';
import {historyButton} from './discovery.js';
import mechanics from './physics-history-a.js';
import fields from './physics-history-b.js';
import modern from './physics-history-c.js';
const stories={...mechanics,...fields,...modern};
import {append,node,p,svg,action} from './explorer-ui.js';
import {branches} from './physics-labs.js';
import {createExperiment} from './physics-experiment.js';
import {draw as measureFigure} from './physics-figure-measurement.js';
import {api} from './reports-ui.js';
import {draw as mechanicsFigure} from './physics-figure-mechanics.js';
import {draw as matterFigure} from './physics-figure-matter.js';
import {draw as fieldsFigure} from './physics-figure-fields.js';
import {draw as wavesFigure} from './physics-figure-waves.js';
import {draw as quantumFigure} from './physics-figure-quantum.js';
import {draw as cosmosFigure} from './physics-figure-cosmos.js';

const figures=[mechanicsFigure,matterFigure,fieldsFigure,wavesFigure,quantumFigure,cosmosFigure,measureFigure];
const allModels=branches.flatMap(([,models])=>models);
const discrete=new Set(['quantum-hydrogen-spectrum','quantum-hydrogen-ionization','field-series-build','measure-scale','measure-oscillations']);
const number=new Intl.NumberFormat('ru-RU',{maximumSignificantDigits:4});
function format(x){
  const n=Math.abs(x);
  if(n>0&&(n<0.001||n>=1e6))return x.toExponential(2).replace('.',',');
  return number.format(x);
}
const quantity=(x,unit)=>format(x)+(unit?' '+unit:'');
const address=m=>'#physics/atlas/'+m.id;
function chart(m,x,ref,readings,band,solved){
  const width=540,left=75,right=518,top=22,bottom=178;
  const count=Math.round((m.max-m.min)/m.step);
  const steps=band?count:Math.min(count,180);
  const samples=Array.from({length:steps+1},(_,i)=>{
    const value=Number((m.min+Math.round(i*count/steps)*m.step).toPrecision(12));
    return [value,m.calculate(value)];
  });
  const values=samples.map(([,y])=>y);
  let min=Math.min(...values),max=Math.max(...values);
  if(min===max){min-=1;max+=1;}
  const px=v=>left+(v-m.min)/(m.max-m.min)*(right-left);
  const py=v=>bottom-(v-min)/(max-min)*(bottom-top);
  const chart=svg('svg',{viewBox:'0 0 '+width+' 218',role:'img','aria-label':'График. '+m.variable+' — '+quantity(x,m.unit)+', '+m.result+' — '+quantity(m.calculate(x),m.resultUnit)});
  const line=(x1,y1,x2,y2,cls)=>svg('line',{x1,y1,x2,y2,class:cls});
  if(band){
    const y1=py(Math.min(max,band.hi)),y2=py(Math.max(min,band.lo));
    chart.append(svg('rect',{x:left,y:y1,width:right-left,height:Math.max(1,y2-y1),fill:'#55dac944'}),
      line(left,y1,right,y1,'pa-band'),line(left,y2,right,y2,'pa-band'));
    if(solved)for(const {first,last,closest} of band.segments){
      chart.append(line(px(first.x),bottom,px(last.x),bottom,'pa-bounds'),
        line(px(closest.x),py(closest.y),px(closest.x),bottom,'pa-band'),
        svg('circle',{cx:px(closest.x),cy:py(closest.y),r:8,class:'pa-reference'}));
    }
  }
  for(let i=0;i<5;i++){
    const y=min+(max-min)*i/4;
    chart.append(line(left,py(y),right,py(y),'pa-grid'),svg('text',{x:left-8,y:py(y)+5,'text-anchor':'end'},format(y)));
  }
  for(const fraction of (band&&m.id==='field-coil'?[0,.25,.5,.75,1]:[0,.5,1])){
    const v=m.min+fraction*(m.max-m.min);
    chart.append(svg('text',{x:px(v),y:bottom+23,'text-anchor':fraction===1?'end':'middle'},format(v)));
  }
  if(discrete.has(m.id)){
    for(const [a,b] of samples)chart.append(svg('circle',{cx:px(a),cy:py(b),r:3,fill:'#c7a6fa'}));
  }else chart.append(svg('polyline',{points:samples.map(([a,b])=>px(a)+','+py(b)).join(' '),class:'pa-curve'}));
  for(const sample of readings){
    chart.append(svg('circle',{cx:px(sample),cy:py(m.calculate(sample)),r:4.5,fill:'#98ebdb',stroke:'#182c40','stroke-width':1.4}));
  }
  if(ref!==null)chart.append(svg('circle',{cx:px(ref),cy:py(m.calculate(ref)),r:8,class:'pa-reference'}));
  chart.append(line(px(x),bottom,px(x),py(m.calculate(x)),'pa-guide'),svg('circle',{cx:px(x),cy:py(m.calculate(x)),r:5,class:'pa-point'}));
  return chart;
}

function inverseWidget(m,state,move){
  const progress=state.inverse??={trial:0,precision:2};
  const widget=node('details','pa-inverse');
  widget.open=!!progress.open;
  widget.ontoggle=()=>{if(widget.isConnected)progress.open=widget.open};
  const panel=node('div','pa-inverse-body'),graph=node('div','pa-plot pa-visual');
  const prompt=node('div'),choices=node('div','pa-tools'),feedback=node('p','pa-axes'),solutions=node('div','pa-solutions');
  const current=node('p','pa-axes'),tools=node('div','pa-tools');
  feedback.setAttribute('role','status');
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label','Число отдельных участков');
  const unit=x=>quantity(x,m.unit);
  const output=x=>quantity(x,m.resultUnit);
  let sample;
  function paintProbe(){
    const y=m.calculate(state.x);
    current.textContent='Сейчас '+unit(state.x)+' → '+output(y)+(y>=sample.lo&&y<=sample.hi?' · внутри полосы':' · вне полосы');
    graph.replaceChildren(chart(m,state.x,null,[],sample,progress.solved));
  }
  function assess(){
    const n=sample.segments.length;
    progress.solved=progress.answer===n;
    for(const b of choices.children)b.setAttribute('aria-pressed',String(+b.textContent===progress.answer));
    feedback.textContent=!progress.answer?'':progress.solved?'Верно. Выбери участок, чтобы проверить одну из подходящих настроек в опыте.':
      progress.answer<n?'Есть ещё подходящие значения. Проследи за графиком до правого края.':'Соседние подходящие настройки относятся к одному участку. Между участками должна быть хотя бы одна неподходящая настройка.';
    solutions.replaceChildren();
    if(progress.solved){
      for(const {first,last,closest} of sample.segments){
        const label=first===last?unit(first.x):unit(first.x)+' … '+unit(last.x);
        solutions.append(action(first===last?label+' → '+output(closest.y):label+' · проверить '+unit(closest.x),()=>{
          move(closest.x);
          widget.closest('.pa-model').querySelector('.pa-slider input').focus({preventScroll:true});
          widget.closest('.pa-model').querySelector('.pa-workbench').scrollIntoView({block:'start'});
        }));
      }
      if(m.id==='field-coil')solutions.append(node('p','','В формуле W = LI²/2 знак тока исчезает при возведении в квадрат. Сравни направление стрелок поля при токах противоположного знака.'));
    }
    paintProbe();
  }
  for(let i=1;i<=5;i++)choices.append(action(String(i),()=>{progress.answer=i;assess()}));
  function setup(){
    sample=inverse(m,progress.trial,progress.precision);
    prompt.replaceChildren(node('strong','',m.result+' · '+format(sample.target.y)+' ± '+output(sample.error).replace(' ',' ')),
      node('p','','Бирюзовая полоса показывает допуск от '+output(sample.lo)+' до '+output(sample.hi)+'. По горизонтали — '+m.variable.toLocaleLowerCase('ru')+'. Шаг настройки '+unit(m.step)+'.'));
    [...tools.children].slice(0,2).forEach(b=>b.setAttribute('aria-pressed',String(b.value===String(progress.precision))));
    assess();
  }
  for(const p of [2,10]){
    const b=action('±'+p+' %',()=>{if(progress.precision!==p){progress.precision=p;progress.answer=null;setup()}});
    b.value=p;tools.append(b);
  }
  tools.append(action('Другое показание',()=>{progress.trial=(progress.trial+1)%5;progress.answer=null;setup()}));
  panel.append(append(node('div'),graph,current),append(node('div'),prompt,
    node('p','pa-axes','Условная погрешность в процентах от полного размаха результата.'),tools,
    node('strong','','Сколько отдельных участков шкалы подходят?'),
    node('p','pa-axes','Считай только положения ползунка. Одна изолированная точка тоже считается участком. Значения на экране округлены.'),choices,feedback,solutions));
  widget.append(node('summary','','Обратная задача · найди настройки'),panel);
  // Build the additional plot only when the learner opens this task.
  widget.addEventListener('toggle',()=>{if(widget.open)setup()});
  if(widget.open)setup();
  return {widget,refresh(){if(widget.open&&sample)paintProbe()}};
}

function prediction(m){
  const widget=node('details','pa-prediction'),answer=node('input'),message=node('p','pa-axes');
  const target=m.start===m.max?m.min:m.max;
  const value=m.calculate(target);
  answer.type='text';answer.inputMode='decimal';answer.autocomplete='off';
  const label=append(node('label'),node('span','',m.result+(m.resultUnit?' ('+m.resultUnit+')':'')),answer);
  message.setAttribute('role','status');
  const check=action('Проверить прогноз',()=>{
    const raw=answer.value.trim().replace(',','.');
    if(!/^[+−-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)){
      message.textContent='Введи число. Например, 1,5 или 2e-3.';return;
    }
    const number=Number(raw.replace('−','-'));
    const ok=Math.abs(number-value)<=Math.max(1e-12,Math.abs(value)*0.01);
    message.textContent=ok?'Верно. По модели получается '+quantity(value,m.resultUnit)+'.':
      'Проверь по формуле '+m.law+' и попробуй ещё раз.';
  });
  const form=node('form','pa-tools');form.append(label,check);
  form.onsubmit=event=>{event.preventDefault();check.click();};
  widget.append(node('summary','','Задача на прогноз'),node('p','','Вычисли результат для условия «'+m.variable+' = '+quantity(target,m.unit)+'». Допуск при округлении — 1 %.'),form,message);
  return widget;
}

export function mountSchoolPhysics(host,online){
  const progressKey='science_sicktion:physics-atlas:v1';
  const endpoint='physics/atlas-progress';
  let marks={},ready=false,refreshMarks,current;
  const trail=[];
  async function loadMarks(){
    try{
      marks=online?(await api(endpoint)).marks:JSON.parse(localStorage.getItem(progressKey)||'{}');
      ready=true;refreshMarks?.();
    }catch{ready=false;refreshMarks?.();}
  }
  loadMarks();
  const branchSelect=node('select'),topicSelect=node('select'),shell=node('div','pa-model');
  const memories=new Map(),last=new Map();
  const selectLabel=(name,select)=>append(node('label'),node('span','',name),select);
  const bar=append(node('div','pa-selectors'),selectLabel('Раздел физики',branchSelect),selectLabel('Явление',topicSelect));
  const history=node('a','exam-entry','История Вселенной');history.href='#physics';
  const exam=node('a','exam-entry','Курс ЕГЭ');exam.href='#physics/ege';
  const contents=node('details','pa-contents'),search=node('input'),index=node('div','pa-index');
  search.type='search';search.placeholder='Найти явление';search.setAttribute('aria-label','Найти явление во всех разделах');
  contents.append(node('summary','','Все темы атласа · '+allModels.length),search,index);
  function showContents(){
    const term=search.value.trim().toLocaleLowerCase('ru').replaceAll('ё','е');
    index.replaceChildren();
    for(const [name,models] of branches){
      const matches=models.filter(m=>(name+' '+m.title+' '+m.description).toLocaleLowerCase('ru').replaceAll('ё','е').includes(term));
      if(!matches.length)continue;
      const list=node('ul');
      for(const m of matches){
        const a=node('a','',m.title);a.href=address(m);
        a.onclick=()=>{contents.open=false;};
        list.append(append(node('li'),a));
      }
      index.append(append(node('section'),node('h3','',name),list));
    }
    if(!index.childElementCount)index.append(p('По запросу ничего не найдено.'));
  }
  contents.ontoggle=()=>{if(contents.open)showContents();};
  search.oninput=showContents;
  host.replaceChildren(append(node('header','pa-heading'),node('h1','','Атлас школьной физики'),append(node('nav'),history,exam)),bar,contents,shell);
  branches.forEach(([title],i)=>branchSelect.add(new Option(title,i)));
  branchSelect.onchange=()=>{
    const i=Number(branchSelect.value);
    location.hash=address(last.get(i)||branches[i][1][0]);
  };
  topicSelect.onchange=()=>{location.hash='#physics/atlas/'+topicSelect.value;};
  function show(id){
    id ||= current?.id;
    let idx=branches.findIndex(([,models])=>models.some(m=>m.id===id));
    if(idx<0)idx=0;
    const [,models]=branches[idx],draw=figures[idx],m=models.find(m=>m.id===id)||models[0];
    const returning=trail.at(-1)?.from===m.id&&trail.at(-1).to===current?.id?trail.pop():null;
    if(trail.length&&trail.at(-1).to!==m.id)trail.length=0;
    current=m;
    last.set(idx,m);branchSelect.value=String(idx);
    topicSelect.replaceChildren(...models.map(model=>new Option(model.title,model.id)));
    topicSelect.value=m.id;
    const state=memories.get(m.id)||{x:m.start,reference:null,readings:[]};
    memories.set(m.id,state);
    const experiment=state.experiment??=createExperiment(m);
    state.prediction??=prediction(m);
    const heading=node('h2','',m.title);
    const formula=node('strong','pa-law',m.law);
    const visual=node('div','pa-visual'),diagram=node('div','pa-diagram'),plot=node('div','pa-plot');
    const range=node('input');Object.assign(range,{type:'range',min:m.min,max:m.max,step:m.step,value:state.x});
    const inputValue=node('output'),result=node('output');
    const inputLabel=append(node('label','pa-slider'),append(node('span'),node('strong','',m.variable),inputValue),range);
    range.setAttribute('aria-label',m.variable);
    const legend=node('p','pa-axes','По горизонтали — '+m.variable.toLocaleLowerCase('ru')+(m.unit?', '+m.unit:'')+'. По вертикали — '+m.result.toLocaleLowerCase('ru')+(m.resultUnit?', '+m.resultUnit:'')+'.');
    const stored=node('p','pa-stored');stored.setAttribute('aria-live','polite');
    const log=node('details','pa-readings');
    const summary=node('summary'),rows=node('tbody');
    const table=append(node('table'),append(node('thead'),append(node('tr'),
      node('th','',m.variable),node('th','',m.result),node('th','','Сравнение'))),rows);
    log.open=!!state.logOpen;
    log.ontoggle=()=>{if(log.isConnected)state.logOpen=log.open};
    log.append(summary,p('Выбери опорный замер. Кольцо на графике покажет, с какой точкой сравниваются показания.'),table);
    function showReadings(){
      log.hidden=!state.readings.length;
      summary.textContent='Измерения в этом опыте · '+state.readings.length;
      rows.replaceChildren();
      for(const x of state.readings){
        const reference=action('Опорный',()=>{
          state.reference=x;paint();
          for(const b of rows.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===reference));
        });
        reference.setAttribute('aria-label','Опорный замер при '+m.variable+' = '+quantity(x,m.unit));
        reference.setAttribute('aria-pressed',String(x===state.reference));
        rows.append(append(node('tr'),node('td','',quantity(x,m.unit)),node('td','',quantity(m.calculate(x),m.resultUnit)),
          append(node('td'),reference)));
      }
    }
    const pin=action('Запомнить измерение',()=>{
      state.reference=state.x;
      if(!state.readings.includes(state.x))state.readings.push(state.x);
      state.readings.sort((a,b)=>a-b);
      showReadings();paint();
    });
    const reset=action('Сбросить',()=>{
      state.x=m.start;state.reference=null;state.readings=[];range.value=state.x;log.open=false;showReadings();paint();
    });
    showReadings();
    const body=append(node('div','pa-workbench'),append(visual,diagram,plot,legend),
      append(node('aside','pa-panel'),formula,node('p','',m.description),inputLabel,
        append(node('div','pa-result'),node('span','',m.result),result),
        append(node('div','pa-tools'),pin,reset),stored,log));
    const challenge=append(node('aside','pa-question'),node('strong','','Проверь на модели'),node('p','',m.predict));
    const review=node('div','pa-tools'),meter=node('span');
    const mark=action('Отметить как изученное',async()=>{
      if(!ready){await loadMarks();return;}
      mark.disabled=true;
      const studied=!marks[m.id]?.studied;
      try{
        if(online)marks[m.id]=(await api(endpoint,{topic:m.id,mark:'studied',value:studied})).topic;
        else{
          const next={...marks,[m.id]:{studied}};
          localStorage.setItem(progressKey,JSON.stringify(next));marks=next;
        }
        refreshMarks?.();
      }catch{meter.textContent='Не удалось сохранить отметку. Попробуй ещё раз.';}
      finally{mark.disabled=false;}
    });
    refreshMarks=()=>{
      mark.textContent=ready?(marks[m.id]?.studied?'Снять отметку об изучении':'Отметить как изученное'):'Загрузить отметки';
      meter.textContent=ready?'Изучено в разделе: '+models.filter(model=>marks[model.id]?.studied).length+' из '+models.length:'';
    };
    review.append(mark,meter);refreshMarks();
    const related=node('nav','pa-related');related.setAttribute('aria-label','Связанные явления');
    const questions=new Map();
    for(const [key,question] of links.get(m.id)||[]){
      const other=allModels.find(model=>model.id===key);
      if(!other)continue;
      if(!questions.has(question)){
        const line=node('div','pa-tools');
        questions.set(question,line);
        related.append(append(node('section'),node('p','',question),line));
      }
      const a=node('a','exam-entry',other.title+' →');
      a.href=address(other);
      a.onclick=event=>{
        if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        if(trail.at(-1)?.from!==key)
          trail.push({from:m.id,title:m.title,to:key,top:window.scrollY,focus:key});
      };
      a.dataset.destination=key;
      questions.get(question).append(a);
    }
    const back=trail.at(-1);
    const controls=append(node('div','discovery-row'),heading,historyButton(()=>stories[m.id]));
    if(back){
      const a=node('a','exam-entry pa-return','← '+back.title);
      a.href='#physics/atlas/'+back.from;
      shell.replaceChildren(a,controls);
    }else shell.replaceChildren(controls);
    const inverseTask=inverseWidget(m,state,x=>{
      range.value=x;range.dispatchEvent(new Event('input'));
    });
    shell.append(body,challenge,state.prediction,inverseTask.widget,review,related);
    if(returning)requestAnimationFrame(()=>{
      if(!heading.isConnected||host.hidden)return;
      window.scrollTo(0,returning.top);
      related.querySelector('[data-destination="'+returning.focus+'"]')?.focus({preventScroll:true});
    });
    function paint(){
      const y=m.calculate(state.x);
      inputValue.textContent=quantity(state.x,m.unit);
      range.setAttribute('aria-valuetext',inputValue.textContent);
      result.textContent=quantity(y,m.resultUnit);
      if(experiment){
        if(diagram.firstChild!==experiment.element)diagram.replaceChildren(experiment.element);
        experiment.update(state.x,y);diagram.hidden=false;
      }else{
        const picture=draw?.(m,state.x,y);
        diagram.replaceChildren(...(picture?[picture]:[]));diagram.hidden=!picture;
      }
      plot.replaceChildren(chart(m,state.x,state.reference,state.readings));
      inverseTask.refresh();
      stored.hidden=state.reference===null;
      if(!stored.hidden){
        const prev=m.calculate(state.reference);
        stored.textContent='Опорный замер '+quantity(state.reference,m.unit)+' → '+quantity(prev,m.resultUnit)+
          '. Изменение результата '+quantity(y-prev,m.resultUnit)+'.';
        if(m.id==='matter-isotherm'){
          stored.textContent+=' Произведение pV остаётся равным '+quantity(state.x*y,'кПа·л')+'.';
        }
      }
    }
    range.oninput=()=>{state.x=Number(range.value);paint();};
    paint();
  }
  return {show};
}
