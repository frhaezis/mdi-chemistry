import {append,node,button,svg} from './substance-ui.js';
import {historyButton} from './discovery.js';

const arrhenius=['Как обнаружить невидимые ионы?',
  'Сахар и соль исчезают в воде почти одинаково. Но раствор соли хорошо проводит ток, а раствор чистого сахара в чистой воде проводит очень слабо. Какие частицы переносят заряд?\nВ 1880-х годах Сванте Аррениус исследовал проводимость растворов. Он предположил, что в воде уже есть заряженные частицы, даже пока через раствор не пропускают ток. Это помогло объяснить, почему при разбавлении меняется проводимость в расчёте на одно и то же количество растворённого вещества.\nСмени полярность. Ионы двух знаков движутся в разные стороны, но оба вида ионов вносят вклад в электрический ток.',
  'Нобелевская лекция Сванте Аррениуса · 1903','https://www.nobelprize.org/prizes/chemistry/1903/arrhenius/lecture/'];

const cases=[
  ['Кристалл','Ионы есть, но они связаны в решётке. В идеальном кристалле нет свободного переноса заряда. Дефекты решётки здесь не показаны.'],
  ['Раствор NaCl','Катионы дрейфуют к отрицательному электроду, анионы — к положительному. Вклад в ток дают оба вида ионов.'],
  ['Раствор сахара','Сахароза растворяется в виде нейтральных молекул. Они движутся, но направленного переноса заряда не создают. Слабый ток от ионов самой воды и примесей здесь опущен.']
];
export function conduction(){
  const root=node('details','salt-conduction'),options=node('div','salt-stops'),polarity=node('div','salt-stops');
  const field=svg('svg',{viewBox:'0 0 360 207',role:'img'}),caption=node('p','salt-explanation');
  const story=historyButton(()=>arrhenius);
  let mode=1,direction=1;
  const choose=cases.map(([title],i)=>button(title,()=>{mode=i;paint();},'salt-case'));
  const switchers=['Поле влево','Без поля','Поле вправо'].map((title,i)=>button(title,()=>{direction=i-1;paint();},'salt-case'));
  options.append(...choose);polarity.append(...switchers);
  const el=(name,attrs,text)=>append(field,svg(name,attrs,text)).lastElementChild;
  const text=(x,y,label,fill,size=13)=>el('text',{x,y,fill,'font-size':size,'font-weight':650,'text-anchor':'middle'},label);
  function paint(){
    field.replaceChildren();
    choose.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
    switchers.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===direction+1)));
    el('rect',{width:360,height:207,rx:14,fill:'#091626'});
    const drift=mode===1?direction:0;
    const label=drift?'Ионный ток '+(drift>0?'→':'←'):'Ток в модели равен нулю';
    text(180,23,label,drift?'#a1f2cf':'#bfccdb',16);
    el('rect',{x:18,y:38,width:324,height:156,rx:10,fill:mode===0?'#192039':'#0d3444'});
    for(const side of [-1,1]){
      const x=180+side*156;
      el('rect',{x:x-6,y:39,width:12,height:153,rx:5,fill:'#7892a6'});
      el('circle',{cx:x,cy:113,r:13,fill:'#c0d0e0'});
      text(x,119,!direction?'0':side*direction>0?'−':'+','#0a2030',19);
    }
    for(let i=0;i<12;i++){
      const row=Math.floor(i/4),col=i%4,x=75+col*70+(mode?Math.sin(7*i)*5:0),y=65+row*50+(mode?Math.sin(5*i)*5:0);
      const sign=(i+row)%2?-1:1,dx=drift*sign;

      if(mode===2){
        for(const [j,k] of [[-8,-4],[7,2],[-3,7],[6,-7]])el('circle',{cx:x+j,cy:y+k,r:7,fill:'#ffc277',stroke:'#915f44'});
        continue;
      }
      const ink=sign>0?'#d1adff':'#83e3c2';
      const cx=x-dx*8;
      if(mode===1)el('circle',{cx,cy:y,r:19,fill:'none',stroke:'#88cce7','stroke-dasharray':'3 4'});
      el('circle',{cx,cy:y,r:sign>0?13:15,fill:ink});
      text(cx,y+4,sign>0?'Na⁺':'Cl⁻','#161334',12);
      if(dx)el('path',{d:'M'+(cx+dx*16)+' '+y+'h'+(dx*13),stroke:ink,'stroke-width':2});
      if(dx)el('path',{d:'M'+(cx+dx*23)+' '+(y-5)+'l'+(dx*6)+' 5 '+(-dx*6)+' 5',fill:'none',stroke:ink,'stroke-width':2});
    }
    caption.textContent=!direction?'Без поля направленного дрейфа нет. Тепловое движение сохраняется. Включи поле и сравни три образца.':cases[mode][1];
    field.setAttribute('aria-label',label+'. '+caption.textContent);
  }
  paint();
  return append(root,node('summary','','Почему раствор соли проводит ток?'),
    append(node('div','discovery-row'),node('strong','','Где есть подвижные заряды?'),story),options,field,polarity,caption,
    node('small','','Стрелки показывают средний дрейф в слабом поле. Тепловое движение, растворитель и процессы на электродах опущены. Число частиц условно.'));
}
