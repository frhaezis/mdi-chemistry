import {append,node,action,pressed,controls,explorerDialog,link} from './explorer-ui.js';
import {bioHistory} from './biology-history.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const phase=(t,a,b)=>clamp((t-a)/(b-a));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,u)=>a+(b-a)*ease(u);
export function fate(t,tag,acid){
  const first=phase(t,0,.2),ride=phase(t,.2,.53),transfer=phase(t,.53,.8);
  const x=tag?mix(85,132,first)+mix(0,94,ride)+mix(0,111,transfer):
    mix(85,132,first)+mix(0,160,ride)+mix(0,73,phase(t,.68,.86));
  const y=tag?mix(121,125,first)+mix(0,-31,ride)+mix(0,32,transfer):mix(121,125,first)+mix(0,77,ride)+mix(0,53,phase(t,.53,.77));
  const destination=t<.2?'Гольджи':t<.53?'Пузырёк':!tag?(t<.63?'Секреция':'Вне клетки'):t<.8?'Эндосома':'Лизосома';
  const splitting=tag&&acid?phase(t,.84,1):0;
  return {x,y,destination,splitting,tagged:tag&&t>=.09&&t<.58,recognized:tag&&t>=.16&&t<.55};
}

function picture(){
  const view=node('canvas','sort-image');
  view.width=1260;view.height=900;view.setAttribute('role','img');
  const g=view.getContext('2d');g.scale(3,3);g.lineJoin=g.lineCap='round';
  function stroke(path,col,w=2,dash=[]){
    g.setLineDash(dash);g.strokeStyle=col;g.lineWidth=w;g.stroke(new Path2D(path));g.setLineDash([]);
  }
  function ball(x,y,r,light,dark,edge){
    const c=g.createRadialGradient(x-.26*r,y-.38*r,0,x,y,r);
    c.addColorStop(0,light);c.addColorStop(.76,dark);c.addColorStop(1,edge);
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  }
  function label(x,y,s,color='#e1ecf6',size=15){
    g.fillStyle=color;g.textAlign='center';g.font='600 '+size+'px system-ui';g.fillText(s,x,y);
  }
  function chamber(x,y,r,warm){
    ball(x,y,r,warm?'#a1595c':'#447980',warm?'#552539':'#1a384b',warm?'#ffa77c':'#92d8db');
    for(let i=0;i<36;i++){
      const a=i*2*Math.PI/36;
      ball(x+(r-2)*Math.cos(a),y+(r-2)*Math.sin(a),1.6,'#ffeaba','#b69a86','#ffe2d4');
    }
  }
  function draw(t,tag,acid){
    const f=fate(t,tag,acid);
    const bg=g.createLinearGradient(0,0,0,300);
    bg.addColorStop(0,'#071323');bg.addColorStop(.72,'#183842');bg.addColorStop(1,'#0c1827');
    g.fillStyle=bg;g.fillRect(0,0,420,300);
    for(let i=0;i<195;i++)ball((i*97)%420,20+(i*i*13)%196,.6+i%3*.3,'#bdf1e355','#c6bdff11','#b6efdd22');
    const fusion=!tag&&t>=.53&&t<.77;
    const pore=ease(phase(t,.53,.77)),r=22*(1-pore);
    // The secretory vesicle opens into the extracellular compartment.
    const pocket='M-10 207 Q119 191 235 214 L268 219 C'+(292+15*r/22)+' 227 '+(292-45*r/22)+' '+(221-40*r/22)+' 292 '+(222-42*r/22)+' C'+(292+45*r/22)+' '+(223-40*r/22)+' '+(292-15*r/22)+' 230 316 225 Q370 229 430 223';
    const membrane=fusion?pocket:'M-10 207 Q119 191 235 214 T430 223';
    stroke(membrane,'#7ebeb7',11);stroke(membrane,'#254856',7);
    for(let i=0;i<5;i++){
      const x=29+i*16;
      const d='M'+x+' 67 c-21 12 23 48 1 98 q-4 9 2 10';
      stroke(d,'#f3bf97',13);stroke(d,'#97556d',10);stroke(d,'#d68d85',5);
    }
    label(67,36,'Гольджи');label(226,34,'Эндосома');label(353,60,'Лизосома');
    label(82,262,'Вне клетки','#9fbecd');label(78,232,'Мембрана','#9cd8d7',14);
    const upper='M99 121 Q143 142 201 104 M251 100 L303 117';
    const lower='M99 121 C164 120 222 185 292 202 L292 245 Q302 255 365 255';
    stroke(upper,tag?'#95ede3':'#557281',2,[4,6]);
    stroke(lower,!tag?'#ffd391':'#557281',2,[4,6]);
    chamber(226,94,37,false);chamber(337,126,56,acid);
    label(337,103,acid?'pH ≈ 5':'pH ≈ 7','#fff2db',14);
    for(let i=0;i<(acid?10:1);i++){
      const a=i*2.39;
      label(337+42*Math.cos(a),130+39*Math.sin(a),'+','#ffdfb4',11);
    }
    const cut=f.splitting;
    for(let i=0;i<6;i++){
      const sign=i<3?-1:1;
      const x=320+i*7+sign*cut*10,y=148-(cut>0?Math.sin(cut*Math.PI)*9:0)+Math.cos(i)*2;
      ball(x,y,4.7,'#ebeeff','#a384e5','#906cd4');
    }
    if(t>=.2&&t<.53)chamber(f.x,f.y,22,false);
    if(fusion)label(361,203,'Слияние','#9ce6db',14);
    if(tag&&t>=.53&&t<.8){
      const radius=Math.min(19,Math.min(t-.53,.8-t)*450);
      if(radius>4)chamber(f.x,f.y,radius,false);
    }
    if(f.recognized){
      stroke('M'+(f.x-7)+' '+(f.y-17)+'q7 9 14 0 M'+f.x+' '+(f.y-13)+'v-10','#99f9ec',3);
    }
    g.save();g.translate(f.x,f.y);
    for(let i=0;i<8;i++){
      const a=i*.68-.8;
      ball(7*Math.cos(a),7*Math.sin(a),5,'#fff6c2','#f6a944','#b7663e');
    }
    if(f.tagged){
      stroke('M0 -7 V-15','#ffe4f9',2);
      ball(0,-15,4,'#ffe4f9','#ef85cd','#db5ba7');
    }
    g.restore();
    if(t<.2)label(147,171,tag?(f.tagged?'М6Ф':'Фермент'):'Без метки','#ffd6ec',14);
    if(!tag&&t>=.77)label(325,285,'Секреция','#ffcf9c');
    label(211,288,cut===1?'Два фрагмента':'Субстрат','#c8aeff',14);
    stroke('M245 268 L313 161','#ac98e4',1,[2,5]);
    view.setAttribute('aria-label',f.destination+'. '+(cut===1?'Субстрат расщеплён.':'Субстрат остаётся целым.'));
    return f;
  }
  return {view,draw};
}

export function sortingStudy(pause){
  const modal=explorerDialog('bio-sorting');
  const {view,draw}=picture();
  const body=node('section','sort-study'),state=node('strong'),out=node('p','sort-report');
  let tag=true,acid=true,frame=0,last;
  const slider=Object.assign(node('input'),{type:'range',min:0,max:100,value:100});
  slider.setAttribute('aria-label','Путь от Гольджи');
  const tagged=action('Метка М6Ф',()=>{tag=!tag;update();});
  const acidic=action('Кислая лизосома',()=>{acid=!acid;update();});
  const play=action('Показать путь',()=>frame?stop():run());
  const cycle=controls('Перемотка',play,action('К сортировке',()=>seek(18)),action('К итогу',()=>seek(100)));
  function update(){
    pressed(tagged,tag);pressed(acidic,acid);
    tagged.textContent=tag?'Метка М6Ф есть':'Без метки М6Ф';
    acidic.textContent=acid?'Лизосома · pH 5':'Лизосома · pH 7';
    const t=+slider.value/100,f=draw(t,tag,acid);
    state.textContent=f.destination;
    slider.setAttribute('aria-valuetext',f.destination+', '+slider.value+' %');
    out.textContent=t<.2?(tag?'Розовая метка на углеводной цепи позволяет рецептору захватить фермент.':'Рецептор не узнаёт этот груз. Белок уже синтезирован.'):
      t<.53?(tag?'Пузырёк несёт фермент к эндосоме.':'Для этой молекулы показан путь секреции к поверхности клетки.'):
      !tag&&t<.77?'Мембрана пузырька сливается с плазматической мембраной. Просвет пузырька открывается наружу.':
      !tag?'Фермент уходит из клетки. В лизосоме некому расщепить показанный субстрат.':
      t<.8?'В кислой эндосоме фермент отделяется от рецептора. Переход к лизосоме упрощён. Меняем pH только в лизосоме.':
      !acid?'Доставка состоялась. При таком pH выбранный фермент малоактивен, субстрат почти не расщепляется.':
      t<1?'В кислой среде активный фермент расщепляет субстрат.':'Фиолетовая цепочка разделилась на два фрагмента. Фермент может участвовать в следующем превращении.';
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;last=undefined;
    play.textContent=+slider.value===100?'Показать путь':'Продолжить';
  }
  function seek(t){slider.value=t;stop();update();}
  function run(){
    if(+slider.value===100)slider.value=0;
    let pos=+slider.value;
    play.textContent='Пауза';
    const tick=now=>{
      if(!body.closest('dialog[open]')){stop();return;}
      if(last!==undefined)pos+=Math.min(70,now-last)/55;
      last=now;slider.value=Math.min(100,Math.floor(pos));update();
      if(pos>=100)stop();else frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
  }
  slider.oninput=()=>seek(slider.value);
  const task=investigation((a,b)=>{
    tag=a;acid=b;seek(100);
    body.closest('dialog').scrollTop=0;
    tagged.focus({preventScroll:true});
  });
  task.ontoggle=()=>{if(task.open)stop();};
  const story=bioHistory(()=>{stop();return 'address';});
  body.append(controls('Условия сортировки',tagged,acidic),view,append(node('div','discovery-row'),state,story),
    slider,cycle,out,task,node('small','','Условная модель одной растворимой гидролазы. Показан один из возможных путей при утрате метки. Другие способы адресации и повторный захват из среды опущены.'),
    link('Сортировка белков · NCBI Bookshelf','https://www.ncbi.nlm.nih.gov/books/NBK9884/'));
  update();
  return {open(){
    pause();
    modal.open({kicker:'Аппарат Гольджи → лизосома',title:'Почему остался субстрат?',content:()=>[body]});
    body.closest('dialog').addEventListener('close',stop,{once:true});
  },close(){stop();modal.close()}};
}

// Give the learner only the observation first. Two explanations agree with it.
function investigation(compare){
  const task=node('details','sort-case'),sample=node('div','sort-evidence');
  const prompt=node('p','', 'В двух образцах белок синтезируется. В обеих клетках внутри лизосом накапливается субстрат. В каждой нарушен только один из двух процессов модели. Можно ли уже установить причину?');
  const probes=controls('Что измерить?'),answer=controls('Выбери вывод'),feedback=node('p');
  feedback.setAttribute('role','status');
  const data=[
    ['Остаток субстрата','Много','Много'],
    ['Количество фермента в лизосомах','Обычное','Мало'],
    ['Количество фермента вне клетки','Обычное','Много'],
    ['pH лизосом','7','5']
  ];
  const shown=new Set([0]);
  const replay=action('Проверить образец А в модели',()=>compare(true,false));
  const other=action('Проверить образец Б в модели',()=>compare(false,true));
  const choices=controls('Повторить условия',replay,other);
  function paint(){
    sample.replaceChildren();
    for(const i of [0,1,2,3])if(shown.has(i)){
      const [name,a,b]=data[i];
      sample.append(append(node('section'),node('strong','',name),node('span','','А · '+a),node('span','','Б · '+b)));
    }
    [...probes.children].forEach((b,i)=>{b.disabled=shown.has(i+1);});
    feedback.textContent='';choices.hidden=true;
  }
  for(const [i,name] of ['Фермент внутри лизосом','Фермент вне клетки','Кислотность'].entries()){
    probes.append(action(name,()=>{shown.add(i+1);paint();}));
  }
  for(const [i,label] of ['Пока недостаточно данных','Нет метки у А','Нет метки у Б'].entries()){
    answer.append(action(label,()=>{
      if(shown.size===1){
        feedback.textContent=(i===0?'Верно. ':'Оба нарушения дают такой результат. ')+'Сравни количество белка или pH. Выбери измерение выше.';
      }else if(i===2){
        feedback.textContent='Верно. В образце Б нарушена адресация. В А доставка сохранена, но среда недостаточно кислая. Такой вывод однозначен только при заданном выборе двух причин.';
        choices.hidden=false;
      }else{
        feedback.textContent=shown.has(3)?'Адресная метка отвечает за сортировку. В каком образце кислотность лизосомы сохранена?':
          'Без адресной метки меньше фермента достигает лизосомы и больше уходит наружу. Сопоставь это с измерением.';
      }
    }));
  }
  paint();
  return append(task,node('summary','','Задача · Как различить два сбоя?'),prompt,sample,node('strong','','Запросить измерение'),probes,
    node('strong','','Какой вывод следует из данных?'),answer,feedback,choices,
    action('Скрыть дополнительные измерения',()=>{shown.clear();shown.add(0);paint();}));
}
