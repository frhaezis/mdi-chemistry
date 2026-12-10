import {append,node,p,svg,action} from './explorer-ui.js';
import {branches} from './physics-labs.js';
import {api} from './reports-ui.js';
import {draw as mechanicsFigure} from './physics-figure-mechanics.js';
import {draw as matterFigure} from './physics-figure-matter.js';
import {draw as fieldsFigure} from './physics-figure-fields.js';
import {draw as wavesFigure} from './physics-figure-waves.js';
import {draw as quantumFigure} from './physics-figure-quantum.js';
import {draw as cosmosFigure} from './physics-figure-cosmos.js';

const figures=[mechanicsFigure,matterFigure,fieldsFigure,wavesFigure,quantumFigure,cosmosFigure];
const allModels=branches.flatMap(([,models])=>models);
const connections=[
  ['mech-travel','mech-fall','mech-energy-descent','mech-work','field-work-charge'],
  ['mech-gravity','cosmos-orbit','cosmos-clock','quantum-muon-time'],
  ['mech-spring','matter-elasticity','wave-spring-stiffness','field-lc-period'],
  ['mech-buoyancy','mech-float','measure-density','mech-hydrostatic','matter-isotherm'],
  ['matter-first-law','matter-engine-efficiency','mech-efficiency','field-joule','matter-water-heating'],
  ['field-flux','field-faraday','field-transformer','field-ac-sine'],
  ['wave-grating-first-order','quantum-hydrogen-spectrum','quantum-photon-energy','cosmos-wien'],
  ['measure-oscillations','wave-pendulum-length','wave-harmonic-motion'],
  ['wave-image-distance','cosmos-telescope','cosmos-parallax']
];
const discrete=new Set(['quantum-hydrogen-spectrum','quantum-hydrogen-ionization','field-series-build','measure-scale','measure-oscillations']);
const number=new Intl.NumberFormat('ru-RU',{maximumSignificantDigits:4});
function format(x){
  const n=Math.abs(x);
  if(n>0&&(n<0.001||n>=1e6))return x.toExponential(2).replace('.',',');
  return number.format(x);
}
const quantity=(x,unit)=>format(x)+(unit?' '+unit:'');
const address=m=>'#physics/atlas/'+m.id;
function chart(m,x,ref){
  const width=540,left=75,right=518,top=22,bottom=178;
  const count=Math.round((m.max-m.min)/m.step);
  const samples=Array.from({length:Math.min(count,180)+1},(_,i)=>{
    const value=m.min+Math.round(i*count/Math.min(count,180))*m.step;
    return [value,m.calculate(value)];
  });
  const values=samples.map(([,y])=>y);
  let min=Math.min(...values),max=Math.max(...values);
  if(min===max){min-=1;max+=1;}
  const px=v=>left+(v-m.min)/(m.max-m.min)*(right-left);
  const py=v=>bottom-(v-min)/(max-min)*(bottom-top);
  const chart=svg('svg',{viewBox:'0 0 '+width+' 218',role:'img','aria-label':'График. '+m.variable+' — '+quantity(x,m.unit)+', '+m.result+' — '+quantity(m.calculate(x),m.resultUnit)});
  const line=(x1,y1,x2,y2,cls)=>svg('line',{x1,y1,x2,y2,class:cls});
  for(let i=0;i<5;i++){
    const y=min+(max-min)*i/4;
    chart.append(line(left,py(y),right,py(y),'pa-grid'),svg('text',{x:left-8,y:py(y)+5,'text-anchor':'end'},format(y)));
  }
  for(const fraction of [0,.5,1]){
    const v=m.min+fraction*(m.max-m.min);
    chart.append(svg('text',{x:px(v),y:bottom+23,'text-anchor':'middle'},format(v)));
  }
  if(discrete.has(m.id)){
    for(const [a,b] of samples)chart.append(svg('circle',{cx:px(a),cy:py(b),r:3,fill:'#c7a6fa'}));
  }else chart.append(svg('polyline',{points:samples.map(([a,b])=>px(a)+','+py(b)).join(' '),class:'pa-curve'}));
  if(ref!==null)chart.append(svg('circle',{cx:px(ref),cy:py(m.calculate(ref)),r:6,class:'pa-reference'}));
  chart.append(line(px(x),bottom,px(x),py(m.calculate(x)),'pa-guide'),svg('circle',{cx:px(x),cy:py(m.calculate(x)),r:5,class:'pa-point'}));
  return chart;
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
  let marks={},ready=false,refreshMarks;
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
    let idx=branches.findIndex(([,models])=>models.some(m=>m.id===id));
    if(idx<0)idx=0;
    const [,models]=branches[idx],draw=figures[idx],m=models.find(m=>m.id===id)||models[0];
    last.set(idx,m);branchSelect.value=String(idx);
    topicSelect.replaceChildren(...models.map(model=>new Option(model.title,model.id)));
    topicSelect.value=m.id;
    const state=memories.get(m.id)||{x:m.start,reference:null};
    memories.set(m.id,state);
    const heading=node('h2','',m.title);
    const formula=node('strong','pa-law',m.law);
    const visual=node('div','pa-visual'),diagram=node('div','pa-diagram'),plot=node('div','pa-plot');
    const range=node('input');Object.assign(range,{type:'range',min:m.min,max:m.max,step:m.step,value:state.x});
    const inputValue=node('output'),result=node('output');
    const inputLabel=append(node('label','pa-slider'),append(node('span'),node('strong','',m.variable),inputValue),range);
    range.setAttribute('aria-label',m.variable);
    const legend=node('p','pa-axes','По горизонтали — '+m.variable.toLocaleLowerCase('ru')+(m.unit?', '+m.unit:'')+'. По вертикали — '+m.result.toLocaleLowerCase('ru')+(m.resultUnit?', '+m.resultUnit:'')+'.');
    const stored=node('p','pa-stored');stored.setAttribute('aria-live','polite');
    const pin=action('Запомнить измерение',()=>{state.reference=state.x;paint();});
    const reset=action('Сбросить',()=>{state.x=m.start;state.reference=null;range.value=state.x;paint();});
    const body=append(node('div','pa-workbench'),append(visual,diagram,plot,legend),
      append(node('aside','pa-panel'),formula,node('p','',m.description),inputLabel,
        append(node('div','pa-result'),node('span','',m.result),result),
        append(node('div','pa-tools'),pin,reset),stored));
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
    const ids=new Set();
    for(const chain of connections){
      const k=chain.indexOf(m.id);
      if(k>=0){if(k>0)ids.add(chain[k-1]);if(k+1<chain.length)ids.add(chain[k+1]);}
    }
    for(const key of ids){
      const other=allModels.find(model=>model.id===key);
      if(other){const a=node('a','exam-entry',other.title+' →');a.href=address(other);related.append(a);}
    }
    shell.replaceChildren(heading,body,challenge,prediction(m),review,related);
    function paint(){
      const y=m.calculate(state.x);
      inputValue.textContent=quantity(state.x,m.unit);
      range.setAttribute('aria-valuetext',inputValue.textContent);
      result.textContent=quantity(y,m.resultUnit);
      const picture=draw?.(m,state.x,y);
      diagram.replaceChildren(...(picture?[picture]:[]));diagram.hidden=!picture;
      plot.replaceChildren(chart(m,state.x,state.reference));
      stored.hidden=state.reference===null;
      if(!stored.hidden){
        const prev=m.calculate(state.reference);
        stored.textContent='Сохранено: '+quantity(state.reference,m.unit)+' → '+quantity(prev,m.resultUnit)+'. Изменение результата: '+quantity(y-prev,m.resultUnit)+'.';
      }
    }
    range.oninput=()=>{state.x=Number(range.value);paint();};
    paint();
  }
  return {show};
}
