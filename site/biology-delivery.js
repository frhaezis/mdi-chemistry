import {sortingStudy} from './biology-sorting.js';
import {focusView} from './biology-delivery-focus.js';
import {bioHistory} from './biology-history.js';
import {append,node,svg,action,pressed,controls,link} from './explorer-ui.js';

const rna='#9af1ed', protein='#ffc080', address='#f39cd6';
const stages=[
  {name:'Транскрипция',place:'Ядро',kind:'rna',region:[544,518,112],path:'M470 520 Q540 450 617 492',
    text:'РНК-полимераза считывает ген лизосомного фермента и создаёт пре-мРНК. ДНК остаётся в ядре.'},
  {name:'Сплайсинг',place:'Ядро',kind:'splice',region:[619,492,77],path:'M617 492 Q665 465 676 425',
    text:'Из пре-мРНК вырезаются интроны. Оставшиеся участки, экзоны, соединяются в зрелую мРНК.'},
  {name:'Выход мРНК',place:'Ядерная пора',kind:'rna',region:[732,333,57],path:'M676 425 Q710 390 729 341 Q755 301 785 285',
    text:'Зрелая мРНК проходит через ядерную пору в цитоплазму. Она несёт инструкцию для синтеза фермента.'},
  {name:'Трансляция',place:'Рибосома · шероховатая ЭПР',kind:'chain',region:[825,244,79],path:'M785 285 Q801 258 814 243 Q835 220 864 201',
    text:'Рибосома считывает мРНК. Сигнальный участок растущей цепи направляет рибосому к ЭПР. По мере синтеза белковая цепь проходит через канал внутрь ЭПР.'},
  {name:'Сворачивание',place:'Просвет ЭПР',kind:'fold',region:[892,229,79],path:'M864 201 Q902 194 934 219 Q955 235 957 265',
    text:'Внутри ЭПР шапероны помогают полипептидной цепи принять нужную форму. Контроль качества задерживает неправильно свёрнутые молекулы. Успешно свёрнутый белок переносится в мембранном пузырьке к аппарату Гольджи.'},
  {name:'Адресная метка',place:'Аппарат Гольджи',kind:'tag',region:[1022,478,116],path:'M957 265 Q1026 277 1054 367 Q1083 423 1045 485 Q1040 522 1019 552',
    text:'В аппарате Гольджи на углеводных цепях многих лизосомных ферментов формируется метка манноза-6-фосфат (М6Ф). Рецептор узнаёт её и сортирует фермент в пузырёк.'},
  {name:'Передача в эндосому',place:'Транспортный пузырёк · эндосома',kind:'cargo',region:[894,653,51],path:'M1019 552 Q959 565 919 602 Q903 631 894 653',
    text:'Пузырёк доставляет фермент в эндосому. В кислой среде фермент отделяется от рецептора. Рецептор может вернуться к аппарату Гольджи.'},
  {name:'Фермент на месте',place:'Лизосома',kind:'enzyme',region:[1053,653,75],path:'M894 653 Q918 688 969 674 Q1003 663 1053 653',
    text:'Фермент попадает в лизосомный отсек по мере созревания и слияния эндосом. Там он помогает расщеплять молекулы в кислой среде.'}
];
const path=(d,stroke,width=4,attrs={})=>svg('path',{d,fill:'none',stroke,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round',...attrs});
const circle=(cx,cy,r,fill,attrs={})=>svg('circle',{cx,cy,r,fill,...attrs});
const rect=(x,y,width,height,fill)=>svg('rect',{x,y,width,height,rx:3,fill});
const chain='M-14 3 q5 -11 10 -3 t10 0 t9 -2';
const globule='M-12 5 Q-16 -5 -7 -9 Q-3 -17 4 -9 Q17 -13 14 -2 Q20 6 8 9 Q1 17 -6 9 Z';

function marker(kind){
  const g=svg('g');
  const strand=kind==='rna'||kind==='splice';
  g.append(circle(0,0,24,'#0c1826',{stroke:strand?rna:protein,'stroke-opacity':'.9','stroke-width':2}));
  if(strand){
    g.append(path(chain,rna,3.8));
    if(kind==='splice')g.append(path('M-3 -5 q4 -17 12 -12 q8 7 -5 16',address,2.4));
  }else if(kind==='chain'){
    g.append(path(chain,protein,4));
  }else{
    g.append(path(globule,protein,2.7,{fill:'#a96144'}));
    if(kind==='tag'||kind==='cargo')g.append(rect(9,-15,8,8,address));
    if(kind==='cargo')g.append(circle(0,0,31,'none',{stroke:protein,'stroke-opacity':'.57','stroke-width':2}));
  }
  return g;
}

export function cellDelivery(){
  const layer=svg('g',{class:'bio-delivery-layer','aria-hidden':'true','pointer-events':'none',visibility:'hidden'});
  const region=circle(0,0,70,'#182233',{stroke:'#d9f1f2','fill-opacity':'.19','stroke-opacity':'.53','stroke-width':2});
  const trails=stages.map(step=>path(step.path,'#fbd0ae',3,{'stroke-opacity':'.20','stroke-dasharray':'4 7'}));
  const trace=path(stages[0].path,rna,5,{'stroke-opacity':'.87'});
  const runner=svg('g');
  layer.append(region,...trails,trace,runner);

  const location=node('p','bio-delivery-place'), title=node('h3'), description=node('p');
  const legend=append(node('p','bio-delivery-legend'),node('span','','Бирюзовая нить · РНК'),
    node('span','','Янтарная цепь · белок'));
  const detailSlot=node('div','bio-delivery-detail-slot');
  const checkpoint=node('details','bio-energy-quiz');
  const answer=node('p','muted small');answer.setAttribute('role','status');
  const checks=[
    ['Если ген фермента не транскрибируется, чего не появится заново?','Пре-мРНК этого фермента','Все остальные гены клетки','Без транскрипции именно этого гена не возникает его новый первичный транскрипт.'],
    ['Если нарушен сплайсинг, что может остаться в РНК?','Интрон','Целая хромосома','Если интрон не удалён, последовательность зрелой мРНК и продукт трансляции могут измениться.'],
    ['Пора перестала пропускать зрелую мРНК. Где она задержится?','В ядре','В просвете лизосомы','Рибосомы в цитоплазме не получат эту инструкцию.'],
    ['Что нарушится, если не распознать сигнал направления растущей цепи к ЭПР?','Переход белка в просвет ЭПР','Образование ядерной оболочки','Цепь утратит обычный путь к аппарату Гольджи и лизосоме.'],
    ['Что вероятнее произойдёт с неправильно свёрнутой цепью?','Контроль качества задержит её в ЭПР','Она обязательно сразу попадёт в лизосому','Шапероны могут помочь повторному сворачиванию. Некоторые неудачно свёрнутые белки направляются на удаление.'],
    ['Что изменится при отсутствии адресной метки М6Ф?','Рецептор не распознает типичный груз','Фермент обязательно перестанет синтезироваться','Без узнаваемой метки сортировка многих лизосомных ферментов нарушается.'],
    ['Что обеспечивает отделение фермента от этого рецептора в эндосоме?','Более кислая среда','Завершение репликации ДНК','Изменение pH ослабляет связь; фермент продолжает путь, а рецептор может использоваться повторно.'],
    ['Что вероятнее при утрате кислой среды лизосомы?','Снижение активности многих её ферментов','Остановка сплайсинга всех мРНК','Многие лизосомные ферменты приспособлены к работе при низком pH.']
  ];
  const notes=append(node('div','bio-delivery-notes'),location,title,description,detailSlot,checkpoint);
  notes.setAttribute('aria-live','polite');
  const status=node('span','bio-delivery-progress');
  const preference=matchMedia('(prefers-reduced-motion: reduce)');
  let active=false, playing=false, index=0, progress=0, previous, frame=0, length=0;
  const focus=focusView(),caption=node('small','bio-delivery-caption');
  const scrub=Object.assign(node('input'),{type:'range',min:0,max:800,value:0,step:1});
  scrub.setAttribute('aria-label','Положение в цикле доставки');
  scrub.oninput=()=>{
    pause();
    const p=Number(scrub.value)/100;
    const i=Math.min(7,Math.floor(p));
    progress=p-i;
    if(i!==index){index=i;showStep()}else placeRunner();
  };
  detailSlot.append(focus.view,caption);
  detailSlot.setAttribute('aria-live','off');
  const prev=action('←',()=>pick(index-1)),next=action('→',()=>pick(index+1));
  prev.setAttribute('aria-label','Предыдущий шаг');next.setAttribute('aria-label','Следующий шаг');
  const play=action('Запустить цикл',()=>playing?pause():start());
  const steps=stages.map(({name},i)=>action(name,()=>pick(i)));
  const jump=controls('Шаги доставки фермента',...steps);
  jump.classList.add('bio-delivery-steps');
  const stories=['transcription','processing','pore','dispatch','folding','address','vesicle','lysosome'];
  const study=sortingStudy(pause);
  const footer=append(node('div','bio-delivery-footer'),legend,bioHistory(()=>{pause();return stories[index]}),link('Об адресации ферментов · NCBI','https://www.ncbi.nlm.nih.gov/books/NBK9884/'));
  const panel=append(node('div','bio-delivery-panel'),notes,append(node('label','bio-route-dial'),'Положение в цикле доставки',scrub),
    controls('Воспроизведение маршрута',prev,play,next,action('С начала',()=>{pick(0);progress=0;placeRunner()}),status),jump,action('Сравнить сбои доставки',study.open),footer);
  panel.hidden=true;
  checkpoint.addEventListener('toggle',()=>{if(checkpoint.open)pause()});
  function showStep(){
    const step=stages[index], [x,y,r]=step.region;
    location.textContent=step.place;title.textContent=step.name;description.textContent=step.text;
    const [prompt,yes,no,why]=checks[index];
    answer.textContent='';checkpoint.open=false;
    const opts=[yes,no];if(index%2)opts.reverse();
    checkpoint.replaceChildren(node('summary','','Предскажи результат'),node('p','',prompt),
      controls('Ответ на вопрос',...opts.map(v=>action(v,()=>{pause();answer.textContent=(v===yes?'Верно. ':'Проверь ещё раз. ')+why;}))),answer);
    status.textContent=(index+1)+' из '+stages.length;
    steps.forEach((b,i)=>pressed(b,i===index));
    prev.disabled=index===0;next.disabled=index===stages.length-1;
    region.setAttribute('cx',x);region.setAttribute('cy',y);region.setAttribute('r',r);
    trace.setAttribute('d',step.path);trace.setAttribute('stroke',index<3?rna:protein);
    length=trace.getTotalLength();
    runner.replaceChildren(marker(step.kind));
    placeRunner();
  }
  function placeRunner(){
    const f=playing && preference.matches ? .72 : progress;
    const next=focus.paint(index,f);
    if(caption.textContent!==next)caption.textContent=next;
    scrub.value=Math.round((index+f)*100);
    scrub.setAttribute('aria-valuetext',stages[index].name+'. '+next);
    const {x,y}=trace.getPointAtLength(length*f);
    runner.setAttribute('transform','translate('+x+' '+y+')');
  }
  function pause(){
    if(playing&&preference.matches)progress=.72;
    playing=false;
    cancelAnimationFrame(frame);
    previous=undefined;
    play.textContent='Запустить цикл';
    pressed(play,false);
  }
  function pick(i){
    pause();
    index=Math.max(0,Math.min(i,stages.length-1));
    progress=.72;
    showStep();
  }
  function tick(now){
    if(!playing)return;
    const elapsed=previous===undefined?0:Math.min(now-previous,80);
    previous=now;
    progress+=elapsed/4300;
    if(progress>=1){
      index=(index+1)%stages.length;progress=0;
      showStep();
    }else if(!preference.matches)placeRunner();
    frame=requestAnimationFrame(tick);
  }
  function start(){
    playing=true;
    play.textContent='Пауза';
    pressed(play,true);
    frame=requestAnimationFrame(tick);
  }
  return {layer,panel,pause,current:()=>({index,title:stages[index].name}),open(){
    active=true;panel.hidden=false;layer.setAttribute('visibility','visible');pause();showStep();
  },close(){
    if(!active)return;
    active=false;study.close();pause();panel.hidden=true;layer.setAttribute('visibility','hidden');
  }};
}
