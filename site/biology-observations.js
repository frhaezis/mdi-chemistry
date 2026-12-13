import {moreCases} from './biology-living-cases.js';
import {append,node,svg,action} from './explorer-ui.js';
import {historyButton} from './discovery.js';
let serial=0;
const displays=[
  ['Рост кристалла и развитие проростка','В начале','Через три дня'],
  ['Семена на сухой и влажной салфетках','До опыта','Через несколько дней'],
  ['Распределение водорослей в сосуде','Свет слева','Свет справа'],
  ['Пламя и клеточное деление','До деления','После деления'],
  ['Температура среды и тела','До охлаждения','После охлаждения']
,...moreCases.map(c=>c.display)];
function diagram(id,t){
  const frame=svg('svg',{viewBox:'0 0 540 252',role:'img','aria-label':displays[id][0]+' · '+displays[id][1+t]});
  const el=(name,attrs,content)=>appendTo(frame,svg(name,attrs,content));
  function appendTo(parent,n){parent.append(n);return n}
  const ink='#eef8ee',gold='#ffd890',blue='#89daff',green='#a4f6b6';
  const defs=el('defs',{});
  function paint(colors,radial=false){
    const id='living-'+ ++serial;
    const g=appendTo(defs,svg(radial?'radialGradient':'linearGradient',{id,...(radial?{cx:'.35',cy:'.27',r:'.78'}:{x2:0,y2:1})}));
    colors.forEach((c,i)=>g.append(svg('stop',{offset:i/(colors.length-1),'stop-color':c})));
    return 'url(#'+id+')';
  }
  const path=(d,fill,stroke='none',w=1,extra={})=>el('path',{d,fill,stroke,'stroke-width':w,'stroke-linecap':'round','stroke-linejoin':'round',...extra});
  const line=(d,col,w=1)=>path(d,'none',col,w);
  const lens=(cx,cy,rx,ry,fill,stroke='none',angle=0)=>el('ellipse',{cx,cy,rx,ry,fill,stroke,transform:'rotate('+angle+' '+cx+' '+cy+')'});
  const label=(x,y,s,color=ink)=>el('text',{x,y,fill:color,'text-anchor':'middle','font-size':18},s);
  const glass=paint(['#286564','#0e252a','#061922'],true);
  const nut=paint(['#ffd9a7','#a7573b','#412333'],true);
  const leaf=paint(['#d0ec86','#559c52','#1a5449']);
  const grain=(x,y)=>{lens(x,y,19,12,nut,'#eba56f',-18);line('M'+(x-10)+' '+(y+6)+'q10 3 16 -5','#f2ca89',3)};
  el('rect',{width:540,height:252,rx:14,fill:glass});
  if(id>=5){moreCases[id-5].draw({t,el,lens,line,label,leaf,nut,green,blue,gold,paint});}
  else if(id===0){
    line('M270 36V215','#a5d6c762');
    const size=t?1.56:.67;
    const scale={transform:'translate(138 117) scale('+size+')'};
    path('M-42 -18L-8 -36 38 -24 7 -3Z','#cee8fb',blue,1,scale);
    path('M-42 -18L7 -3 7 47 -42 29Z',paint(['#75accb','#264662']),blue,1,scale);
    path('M7 -3L38 -24 38 24 7 47Z',paint(['#8ededc','#397890']),blue,1,scale);
    for(let i=0;i<5;i++)path('M-41 '+(-16+9*i)+'l47 15 31 -21','none','#deffff6b',.65,scale);
    if(t){
      line('M401 138Q371 110 395 76T403 53',green,6);
      path('M393 81Q348 91 319 49Q370 32 393 81',leaf,green);
      path('M394 76Q411 20 477 35Q457 86 394 76',leaf,green);
      line('M332 52L394 78L466 39M352 60l-3 -9M369 69l-13 4M411 68l6 -18M435 54l15 4',green,1.3);
      line('M402 130Q424 156 402 178T399 208','#ffe5bb',4);
      line('M406 173l-16 5 -11 10 M410 158l13 6 8 11 M396 190l15 5','#ffe5bb',1.8);
    }
    grain(401,133);
    label(135,235,'Кристалл соли',blue);label(405,235,'Фасоль',green);
  }else if(id===1){
    for(const cx of [140,400]){
      lens(cx,118,111,85,'#91e1fd25','#b8eed5');
      lens(cx,118,104,77,cx===140?'#d8c6a9':'#a7d3d9',ink);
      for(const [u,v] of [[-45,-23],[5,-38],[47,-14],[-29,19],[27,21]]){
        if(t&&cx===400)line('M'+(cx+u+4)+' '+(114+v)+'q22 9 10 20t4 17','#fff5dc',6);
        grain(cx+u,114+v);
      }
    }
    label(140,230,'Сухая салфетка',gold);label(400,230,'Влажная салфетка',blue);
  }else if(id===2){
    const light=t?493:47;
    path('M80 55V198H460V55Z',paint(['#296682','#0d293e']),blue,2);
    path(t?'M473 101L216 37V206L473 147Z':'M67 101L324 37V206L67 147Z','#fff6ae27');
    lens(light,125,18,40,paint(['#fffbe6','#ffe8a6','#ae752d'],true),gold);
    for(let i=0;i<30;i++){
      const d=24+((i*37)%120)*(i%4?1:2.4),x=t?460-d:80+d,y=68+(i*91)%118;
      lens(x,y,6,9,leaf,green,i*14);
      lens(x-2,y-2,1.6,1.6,'#ffb645');
      line('M'+x+' '+(y-7)+'q6 -4 1 -10','#deffbf',.7);
    }
    label(270,30,t?'Лампа справа':'Лампа слева',gold);label(270,229,'Те же 30 клеток',green);
  }else if(id===3){
    line('M270 36V215','#a5d6c762');
    const flame=paint(['#fff9c1','#ffbe55','#d85628','#5660ca']);
    const shape={transform:t?'translate(0 -35) scale(1 1.18)':''};
    path('M134 194Q77 173 110 115Q116 154 126 116T126 40Q161 82 177 144Q182 189 134 194',flame,'none',0,shape);
    path('M137 187Q109 159 137 129Q172 169 137 187','#fff0ad');
    for(const x of t?[350,460]:[405]){
      lens(x,121,t?46:68,t?55:76,paint(['#83b492','#265957','#0b2527'],true),green);
      lens(x,123,25,26,paint(['#a896bd','#533f78'],true),'#d0b1ee');
      line('M'+(x-15)+' 117q4 -18 13 -2t15 -2m-29 17q8 -11 15 0t13 1','#f3c8ed',2);
    }
    label(135,231,'Пламя',gold);label(405,231,t?'Дочерние клетки':'Клетка',green);
  }else{
    for(const [cx,temp,title,col] of [[155,t?8:24,'Воздух',blue],[385,t?36.5:36.6,'Тело',gold]]){
      const h=178-3.7*temp;
      line('M'+cx+' 31V180',ink,18);line('M'+cx+' '+h+'V180',col===gold?'#b84340':'#2878b1',11);
      lens(cx,181,15,15,col===gold?'#b84340':'#2878b1',ink);
      for(let j=0;j<=4;j++){
        line('M'+(cx-24)+' '+(178-37*j)+'h11',ink);
        label(cx-45,184-37*j,j*10);
      }
      label(cx+66,110,temp.toLocaleString('ru')+' °C',col);
      label(cx,231,title);
    }
  }
  return frame;
}
const plant=['Зачем следить за проростком несколько дней','Чарлз и Фрэнсис Дарвины отмечали положение растущей верхушки через промежутки времени. Сопоставление отметок помогло увидеть изгибы, которые легко пропустить, если смотреть на растение всего один раз. В 1880 году они опубликовали книгу о движении растений.','Darwin Online · The Power of Movement in Plants','https://darwin-online.org.uk/converted/published/1880_Movement_F1325.html'];
const stories=[plant,
  ['Почему семя ждёт','Наблюдения за семенами показали, что отсутствие роста ещё не означает гибель зародыша. Физиологи различают покой семени и ситуацию, когда для прорастания просто не хватает внешнего условия. Например, сухое жизнеспособное семя может начать расти после поглощения воды.','OpenStax · Развитие семян','https://openstax.org/books/biology-2e/pages/32-2-pollination-and-fertilization'],
  ['Как клетка чувствует свет','Исследователи движения зелёных водорослей искали механизм, превращающий свет в сигнал для клетки. В начале XXI века в хламидомонаде описали белки, которые под действием света пропускают ионы. Это помогло связать освещение с электрическим ответом мембраны.','Nagel и соавторы · 2002','https://doi.org/10.1126/science.1072068'],
  ['Откуда берутся клетки','В XIX веке Роберт Ремак описал образование клеток путём деления. Рудольф Вирхов популяризировал идею происхождения клетки от другой клетки. Наблюдение за последовательными стадиями позволило отличить воспроизведение клеток от обычного увеличения размера.','OpenStax · Клеточная теория','https://openstax.org/books/biology-2e/pages/4-1-studying-cells'],
  ['Почему температура держится в узких пределах','Клод Бернар в XIX веке подчёркивал важность относительного постоянства внутренней среды. В XX веке Уолтер Кэннон развил эту идею и ввёл термин «гомеостаз». Регуляция допускает небольшие колебания величин.','OpenStax · Гомеостаз','https://openstax.org/books/biology-2e/pages/33-3-homeostasis']
,...moreCases.map(c=>c.story)];
export function observation(id,seen,reveal,unlock){
  const box=node('div','living-figure'),stage=node('div'),row=node('div','living-tools');
  let right=seen;
  const toggle=action('',()=>{right=!right;paint();if(right)unlock()});
  const story=historyButton(()=>stories[id]);
  function paint(){
    stage.replaceChildren(diagram(id,Number(right)));
    toggle.textContent=right?'Вернуться к началу':reveal;
  }
  paint();row.append(toggle,story);return append(box,stage,row);
}
