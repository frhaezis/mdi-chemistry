import {historyButton} from '../../../discovery.js';
import {chapterStory} from './stories.js';

// Synthetic V-band flux with unit cycle mean. These are not measurements of M31-V1.
export const period=31.4;
const tau=Math.PI*2;
export function flux(day){
  const u=tau*day/period;
  return 1+.34*Math.cos(u)-.095*Math.sin(2*u)+.033*Math.cos(3*u);
}
export const observations=Array.from({length:64},(_,i)=>{
  const day=Math.round(10*(i*2+.65*Math.sin(i*7.26)))/10;
  return {day,light:flux(day)+.017*Math.sin(i*19.7)};
});
export function distance(days,dust){
  const M=-2.76*Math.log10(days)-1.4;
  const parsecs=10**((19.1-M-dust+5)/5);
  return {M,parsecs,years:parsecs*3.26156};
}
const fmt=(n,d=1)=>n.toLocaleString('ru',{minimumFractionDigits:d,maximumFractionDigits:d});
const element=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
function button(name,action){
  const b=element('button',name);b.type='button';b.onclick=action;return b;
}
function slider(title,max,value,step=1,min=0){
  const row=element('label',title),out=element('output'),input=element('input');
  input.type='range';input.min=min;input.max=max;input.step=step;input.value=value;
  input.setAttribute('aria-label',title);
  row.append(out,input);
  return {row,input,out};
}
function figure(){
  const view=element('canvas');view.width=1160;view.height=540;view.setAttribute('role','img');
  const g=view.getContext('2d');g.scale(2,2);
  let seed=812;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const field=Array.from({length:380},()=>[rnd()*225,rnd()*160,rnd()**6*1.35+.18,rnd()]);
  function star(x,y,r,level,tint){
    const glow=g.createRadialGradient(x,y,0,x,y,r*6);
    glow.addColorStop(0,'#ffffff');glow.addColorStop(.12,tint);glow.addColorStop(.32,tint+'40');glow.addColorStop(1,tint+'00');
    g.globalAlpha=level;g.fillStyle=glow;g.fillRect(x-6*r,y-6*r,r*12,r*12);g.globalAlpha=1;
  }
  function text(x,y,value,color='#eadffb',size=15){
    g.fillStyle=color;g.textAlign='left';g.font='500 '+size+'px system-ui';g.fillText(value,x,y);
  }
  function line(a,b,c,d,col,w=1){
    g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();
  }
  let hits=[];
  function nearest(event){
    const rect=view.getBoundingClientRect();
    const x=(event.clientX-rect.left)*view.width/rect.width,y=(event.clientY-rect.top)*view.height/rect.height;
    const dist=a=>Math.hypot(a.x-x,a.y-y);
    const closest=hits.reduce((a,b)=>dist(a)<dist(b)?a:b);
    if(dist(closest)*rect.width/view.width<=22)return closest.i;
  }
  function draw(sample,fold,P){
    const narrow=(view.clientWidth||innerWidth)<500;
    const w=narrow?356:580,h=narrow?364:270;
    if(view.width!==w*2){view.width=w*2;view.height=h*2;}
    g.setTransform(2,0,0,2,0,0);
    hits=[];
    const {day,light}=observations[sample];
    g.fillStyle='#0c0a1a';g.fillRect(0,0,w,h);
    g.save();
    if(narrow)g.scale(.73,.73);
    const grad=g.createLinearGradient(0,0,220,165);
    ['#07071a','#151738','#3c2945','#1d1b3d','#080917'].forEach((col,i)=>grad.addColorStop(i/4,col));
    g.fillStyle=grad;g.fillRect(0,0,225,160);
    for(const [x,y,r,u] of field)star(x,y,r,.35+.6*u,u>.78?'#ffcd83':'#a3b8ff');
    star(53,45,2.7,.87,'#d7efff');star(181,112,3.8,.93,'#fff0ad');
    star(110,80,5*Math.sqrt(light),Math.min(1,light*.9),'#ffbd6c');
    g.strokeStyle='#ffcf82';g.lineWidth=1.4;g.beginPath();g.arc(110,80,22,0,tau);g.stroke();
    g.restore();
    g.save();
    if(narrow)g.translate(166,-151);
    text(12,188,'День '+fmt(day),'#ffe1a7',19);
    text(12,214,'Поток '+fmt(light,2),'#f8f2ff',18);
    text(12,246,'Средний поток = 1','#c4b8d7',15);
    g.restore();
    g.save();
    if(narrow)g.translate(-225,111);
    const left=276;
    text(246,24,fold?'Один цикл · фаза':'Наблюдения · сутки','#ffe1a7',18);
    const xx=d=>left+284*(fold?(d%P)/P:d/128),yy=y=>210-(y-.5)*156;
    for(const v of [.5,1,1.5]){
      text(240,yy(v)+5,fmt(v),'#d0c3e3');
      line(left,yy(v),560,yy(v),v===1?'#796893':'#302843');
    }
    for(let i=0;i<5;i++){
      const x=left+71*i;
      text(x-10,237,fold?fmt(i/4,2):String(i*32),'#d0c3e3',14);
    }
    for(const [i,{day:d,light:l}] of observations.entries()){
      const point=g.getTransform().transformPoint({x:xx(d),y:yy(l)});hits.push({i,x:point.x,y:point.y});
      g.fillStyle=fold?['#c4a0ff','#81e6e5','#ffd28b','#faa7b1','#89baff','#f498ff'][Math.floor(d/P)%6]:'#c5bbfd';
      g.beginPath();g.arc(xx(d),yy(l),3,0,tau);g.fill();
    }
    line(xx(day),42,xx(day),210,'#ffdea672');
    g.lineWidth=2;g.strokeStyle='#ffe9b7';g.beginPath();g.arc(xx(day),yy(light),7,0,tau);g.stroke();
    g.restore();
    view.setAttribute('aria-label','День '+fmt(day)+'. Относительный поток '+fmt(light,2)+'. '+(fold?'Фаза '+fmt(day%P/P,2):'График потока по времени.'));
  }
  return {view,draw,nearest};
}

export function cepheid(root=document.body){
  const sheet=element('dialog');sheet.id='cepheid';
  const heading=element('h2','Как далеко Андромеда?');heading.id='cepheidTitle';sheet.setAttribute('aria-labelledby',heading.id);
  const close=button('×',()=>sheet.close());close.className='close';close.setAttribute('aria-label','Закрыть опыт');
  const tools=element('div');tools.className='cepheid-tools';
  tools.append(historyButton(()=>chapterStory('sky',2)),close);
  const {view,draw,nearest}=figure(),night=slider('Наблюдение',63,0),trial=slider('Пробный период',42,26,.1,22);
  const intro=element('p','Учебная серия из 64 снимков. Звезда в кольце меняет блеск. Найди время между соседними максимумами.');
  const buttons=element('div');buttons.className='options';
  const normal=button('По времени',()=>{fold=false;paint();}),folded=button('Совместить циклы',()=>{fold=true;paint();});
  buttons.append(normal,folded);
  let fold=false;
  const hint=element('p'),output=element('p'),check=element('p');check.setAttribute('role','status');
  const test=button('Проверить период',()=>{
    check.textContent=Math.abs(trial.input.valueAsNumber-period)<.31?
      'Получилось. В модели период 31,4 суток. Теперь можно оценить светимость.':
      'Сравни соседние максимумы по времени. При верном периоде точки разных циклов складываются в одну узкую кривую.';
  });
  const result=element('details'),dust=slider('Поглощение пылью',.4,.2,.05);
  result.append(element('summary','От периода к расстоянию'),element('p','Дано для учебной звезды в полосе V. Видимая величина m = 19,10. В модели поглощение A = 0,20 звёздной величины. Что произойдёт с оценкой, если пренебречь пылью?'),
    dust.row,output,element('p','Учебная калибровка для классической цефеиды. M ≈ −2,76 lg(P / сутки) − 1,40. Затем d = 10^((m − M − A + 5) / 5) пк. Один парсек равен примерно 3,26 светового года.'),
    element('p','Время пути света говорит, насколько давнее состояние галактики мы видим. Возраст самой галактики так определить нельзя. Для далёких галактик нужно учитывать расширение Вселенной.'));
  const challenge=element('details'),answers=element('div'),why=element('p');
  answers.className='options';why.setAttribute('role','status');
  const reasons=[
    'Одинаковый период даёт в нашей калибровке одинаковую светимость. У более далёкой звезды поток у наблюдателя меньше.',
    'Верно. Поток обратно пропорционален квадрату расстояния. В четыре раза меньший поток означает вдвое большее расстояние. Без условия о пыли однозначного ответа не было бы.',
    'При увеличении расстояния в четыре раза тот же свет распределился бы по площади в 16 раз больше. Тогда поток упал бы в 16 раз.'
  ];
  for(const [i,title] of ['Та же дальность','Вдвое дальше','Вчетверо дальше'].entries()){
    const b=button(title,()=>{
      for(const item of answers.children)item.setAttribute('aria-pressed',String(item===b));
      why.textContent=reasons[i];
    });
    answers.append(b);
  }
  challenge.append(element('summary','Задача · Вторая цефеида'),element('p','У другой классической цефеиды тот же период. Обе звезды подчиняются одной калибровке, поглощение пылью одинаково. Средний поток от второй в той же полосе в четыре раза меньше. Что можно сказать о расстоянии до неё?'),answers,why);
  const source=element('a','Измерение расстояний по цефеидам · Freedman и др., 2001');
  source.href='https://doi.org/10.1086/320638';source.target='_blank';source.rel='noopener';
  function paint(){
    const P=trial.input.valueAsNumber,A=dust.input.valueAsNumber,i=night.input.valueAsNumber;
    trial.input.setAttribute('aria-valuetext',fmt(P)+' суток');
    night.input.setAttribute('aria-valuetext','День '+fmt(observations[i].day)+', поток '+fmt(observations[i].light,2));
    night.out.value=(i+1)+' / 64';trial.out.value=fmt(P)+' сут.';dust.out.value=fmt(A,2);
    normal.setAttribute('aria-pressed',String(!fold));folded.setAttribute('aria-pressed',String(fold));
    hint.textContent=fold?'Каждый цвет обозначает очередной цикл. Фаза — доля периода после начала цикла. Подбери период, при котором точки разных цветов совпадут.':'Коснись точки или перемещай ползунок наблюдений. Метка на графике показывает поток света звезды на выбранном снимке.';
    draw(i,fold,P);
    const {M,parsecs,years}=distance(P,A);
    output.textContent='При P = '+fmt(P)+' сут. абсолютная величина M ≈ '+fmt(M,2)+'. Расстояние ≈ '+fmt(parsecs/1000,0)+' тыс. пк. Свет шёл около '+fmt(years/1e6,2)+' млн лет.';
  }
  view.onclick=e=>{
    const i=nearest(e);
    if(i===undefined)return;
    night.input.value=i;
    paint();
  };
  new ResizeObserver(()=>{if(sheet.open)paint()}).observe(view);
  night.input.oninput=dust.input.oninput=paint;
  trial.input.oninput=()=>{fold=true;check.textContent='';paint();};
  sheet.append(tools,heading,intro,view,buttons,night.row,trial.row,hint,test,check,result,challenge,element('small','Синтетические наблюдения и условное поле звёзд. Это упражнение по методу Ливитт. Калибровка упрощена. Время наблюдения и поток каждого снимка заданы моделью.'),source);
  root.append(sheet);paint();
  let offset=0;
  sheet.onclose=()=>{offset=sheet.scrollTop;};
  return ()=>{sheet.showModal();paint();sheet.scrollTop=offset;};
}
