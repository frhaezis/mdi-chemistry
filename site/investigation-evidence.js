import {append,node,button,svg} from './substance-ui.js';

// Treat both predictions as exact, and the instrument error as bounded.
// Use integer thousandths for the displayed quantitative decision.
export function compare(c,x,hidden,precise,offset){
  const values=c.models.map(fn=>fn(x));
  if(values.includes(null))return null;
  const predictions=values.map(v=>Math.round(1000*v));
  const error=Math.max(1,Math.round(c.max*(precise?2:30)));
  const reading=predictions[hidden]+Math.round(error*offset);
  const deviations=predictions.map(y=>Math.abs(reading-y));
  return {predictions,error,reading,deviations,answer:deviations.every(d=>d<=error)?2:hidden};
}

const fmt=v=>(v/1000).toLocaleString('ru',{maximumFractionDigits:3});
function scale({predictions:[a,b],reading,error}){
  const min=Math.min(a,b,reading-error),max=Math.max(a,b,reading+error);
  const at=v=>32+336*(v-min)/(max-min);
  const chart=svg('svg',{viewBox:'0 0 400 148',role:'img','aria-label':'Полоса допустимых значений и прогнозы двух моделей'});
  const gold='#ffc27a',mint='#84e7d2',ice='#c9dfff';
  const label=(x,y,text,color,anchor='middle')=>svg('text',{x,y,fill:color,'text-anchor':anchor,'font-size':18},text);
  chart.append(svg('rect',{x:at(reading-error),y:29,width:at(reading+error)-at(reading-error),height:89,rx:4,fill:'#609cd84d',stroke:'#9bbbe9'}),
    svg('path',{d:'M'+at(reading)+' 20V122',stroke:ice,'stroke-dasharray':'4 3'}),
    label(Math.min(356,Math.max(44,at(reading))),17,'Замер',ice),
    label(10,141,fmt(min),ice,'start'),label(390,141,fmt(max),ice,'end'));
  for(const [i,v] of [a,b].entries()){
    const x=at(v),y=i?94:53,color=i?gold:mint;
    chart.append(svg('path',{d:'M25 '+y+'H375',stroke:'#a4bed955'}),
      i?svg('rect',{x:x-6,y:y-6,width:12,height:12,fill:color}):svg('circle',{cx:x,cy:y,r:7,fill:color}),
      label(x+(x>200?-14:14),y+5,(i?'B':'A')+' · '+fmt(v),color,x>200?'end':'start'));
  }
  return chart;
}

export function evidence(c){
  let x,hidden=Math.floor(Math.random()*2),precise=false,offset=Math.random()*2-1;
  const box=append(node('details','iv-evidence'),node('summary','','Можно ли различить модели?'));
  const panel=node('div'),response=node('p','iv-feedback');
  response.setAttribute('role','status');
  const precision=button('Точный прибор',()=>{precise=!precise;render(x)});
  const reset=button('Новая проба',()=>{hidden=Math.floor(Math.random()*2);offset=Math.random()*2-1;render(x)});
  append(box,node('p','','Одна из двух моделей дала скрытое значение. Прибор внёс погрешность. Меняй условие ползунком над заданием и определи, какие прогнозы согласуются с замером.'),
    append(node('div','iv-row'),precision,reset),panel,response);
  function render(value){
    x=value;
    precision.setAttribute('aria-pressed',String(precise));
    response.replaceChildren();
    const result=compare(c,x,hidden,precise,offset);
    if(!result){panel.replaceChildren('Для сравнения нужны оба прогноза. Увеличь добавку до 10 мкмоль/л.');return}
    const {reading,error,answer,deviations}=result;
    const [a,b]=c.series;
    const options=['Только A','Только B','Обе'];
    const choices=options.map((name,i)=>button(name,()=>{
      choices.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      response.dataset.ok=String(i===answer);
      const explain=deviations.map((d,k)=>(k?'B':'A')+' · '+fmt(d)+(d<=error?' ≤ ':' > ')+fmt(error)).join('. ');
      response.textContent=(i===answer?'Верно. ':'Сравни отклонения с пределом ошибки. ')+explain+'. '+
        (answer===2?'Обе модели допустимы. Попробуй повысить точность или найти условие, где прогнозы разойдутся сильнее.':
        'С показанием согласуется только '+(answer?'B':'A')+'. Это вывод в пределах двух предложенных моделей.');
    }));
    const gap=Math.abs(result.predictions[0]-result.predictions[1]);
    const design=append(node('details'),node('summary','','Как спланировать надёжный опыт?'),
      node('p','','Чтобы различить модели при любой допустимой ошибке, расстояние между прогнозами должно превышать удвоенный предел погрешности. При равенстве интервалы касаются.'),
      node('p','', 'Сейчас разность прогнозов равна '+fmt(gap)+', удвоенный предел — '+fmt(2*error)+'. '+(gap>2*error?'При этих условиях интервалы раздельны.':'При этих условиях возможен неоднозначный результат.')));
    panel.replaceChildren(node('p','',c.x+' · '+x.toLocaleString('ru')),node('strong','',c.y+' · '+fmt(reading)+' ± '+fmt(error)),
      scale(result),node('p','muted small','A — '+a+'. B — '+b+'. Голубая полоса от '+fmt(reading-error)+' до '+fmt(reading+error)+'. Масштаб подстраивается под значения.'),
      node('p','','Какие прогнозы попадают в полосу?'),append(node('div','iv-row'),...choices),design);
  }
  box.ontoggle=()=>{if(box.open)render(x)};
  return {box,update(value){if(value!==x){x=value;if(box.open)render(value)}}};
}
