import {distanceControls} from './substance-distance.js';
import {atomicConfigurations} from './substance-electrons.js';
import {append,button,node,pairFrame,svg} from './substance-ui.js';

export const etheneSource='https://openstax.org/books/organic-chemistry/pages/1-8-sp2-hybrid-orbitals-and-the-structure-of-ethylene';

function rotateX([x,y,z],angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  return [x,y*c-z*s,y*s+z*c];
}

function etheneGraph(degrees=0,showOrbitals=false){
  const angle=degrees*Math.PI/180;
  const atoms=[
    {symbol:'C',pos:[-.67,0,0],r:22},{symbol:'C',pos:[.67,0,0],r:22},
    ...[-1,1].flatMap(side=>[-1,1].map(sign=>({
      symbol:'H',pos:rotateX([side*1.22,sign*.94,0],side===1?angle:0),r:15
    })))
  ];
  const edges=[[0,1],[0,2],[0,3],[1,4],[1,5]];
  if(!showOrbitals)return {atoms,edges,bondOrders:[2,1,1,1,1]};

  const regions=[{pos:[0,0,0],radii:[.62,.15,.15],kind:'sigma'}];
  // Each carbon carries one p orbital. Its two lobes rotate together with CH₂.
  for(const [side,turn] of [[-1,0],[1,angle]]){
    for(const sign of [-1,1]){
      regions.push({pos:rotateX([side*.67,0,sign*.41],turn),radii:[.44,.15,.38],
        rotationX:turn,kind:sign>0?'ethene-p-plus':'ethene-p-minus'});
    }
  }
  // Illustration only: fade the connecting regions, not the atomic p orbitals.
  if(degrees<90){
    for(const sign of [-1,1]){
      regions.push({pos:rotateX([0,0,sign*.41],angle/2),radii:[.57,.14,.23],
        rotationX:angle/2,kind:'ethene-overlap',opacity:Math.cos(angle)**2});
    }
  }
  return {atoms,edges,regions};
}

function electronDiagram(asPairs){
  const drawing=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing electron-map ethene-electron-map',role:'img',
    'aria-label':asPairs?'Электронные пары этена. Две общие пары C=C и четыре пары C–H.':
      'Формула Льюиса этена. Двойная связь C=C и четыре одинарные связи C–H.'});
  const letter=(x,y,s)=>svg('text',{x,y,class:'electron-symbol'+(s==='H'?' hydrogen-symbol':'')},s);
  function cross(x,y){return svg('path',{d:`M ${x-4} ${y-4} l 8 8 m 0 -8 l -8 8`,class:'electron-cross-carbon'})}
  function mark(x,y,betweenCarbons,rotation=0){
    const group=svg('g',{transform:`translate(${x} ${y}) rotate(${asPairs?0:rotation})`,'data-bond':betweenCarbons?'CC':'CH'});
    if(asPairs)group.append(pairFrame(0,0,betweenCarbons?84:38,26),cross(-8,0),
      betweenCarbons?cross(8,0):svg('circle',{cx:8,cy:0,r:3.3,class:'electron-dot-hydrogen'}));
    else group.append(pairFrame(0,0,betweenCarbons?84:42,23),
      svg('line',{x1:betweenCarbons?-32:-14,y1:0,x2:betweenCarbons?32:14,y2:0,class:'bond-line'}));
    drawing.append(group);
  }
  mark(221,117,true);mark(221,149,true);
  for(const [x,y,cx] of [[62,50,146],[62,216,146],[380,50,296],[380,216,296]]){
    mark((x+cx)/2,(y+133)/2,false,Math.atan2(y-133,x-cx)*180/Math.PI);
    drawing.append(letter(x,y,'H'));
  }
  drawing.append(letter(146,133,'C'),letter(296,133,'C'),
    svg('text',{x:221,y:266,class:'co-dimension-label'},asPairs?'12 валентных электронов':'6 черт = 6 общих пар'));
  return drawing;
}

export function etheneViews(detailTitle,detail,description,note,{rotatingDiagram,zoomControls}){
  const shape=rotatingDiagram({initialYaw:.3,initialPitch:.36});
  const graph=etheneGraph();
  shape.set('Плоская модель этена C₂H₄. Между атомами углерода двойная связь.',graph,136);
  const lengths=distanceControls(shape,[{label:'C=C',pm:133.9,edges:[graph.edges[0]]},
    {label:'C–H',pm:108.6,edges:graph.edges.slice(1)}]);
  const structure=append(node('div'),zoomControls(shape,'модель'),shape.element,lengths.group);
  const pairs=append(node('div'),electronDiagram(true));
  const lewis=append(node('div'),electronDiagram(false));
  const bonds=rotatingDiagram({initialYaw:.45,initialPitch:.34});
  const angle=node('input');angle.type='range';angle.min='0';angle.max='90';angle.step='5';angle.value='0';
  angle.setAttribute('aria-label','Поворот правой группы CH₂');
  const angleValue=node('output','ethene-angle-value');
  const state=node('p','muted small ethene-overlap-state');state.setAttribute('role','status');

  function updateTwist(){
    const degrees=Number(angle.value);
    angleValue.textContent=degrees+'°';
    angle.setAttribute('aria-valuetext',degrees+'°');
    bonds.set('Вращаемая схема этена: σ-связь и боковое перекрывание p-орбиталей.',etheneGraph(degrees,true),133);
    state.textContent=degrees===0?'0° · p-орбитали параллельны. Боковое перекрывание наибольшее.':
      degrees===90?'90° · p-орбитали перпендикулярны. Связывающее π-перекрывание исчезло, σ осталась.':
      `${degrees}° · p-орбитали больше не параллельны, боковое перекрывание слабее.`;
  }
  const exact=degrees=>button(degrees+'°',()=>{angle.value=String(degrees);updateTwist()});
  angle.addEventListener('input',updateTwist);
  const twist=append(node('div','ethene-twist'),
    append(node('div','ethene-twist-label'),node('span','','Поворот правой группы CH₂'),angleValue),
    append(node('div','ethene-twist-controls'),exact(0),angle,exact(90)));
  const orbital=append(node('div','ethene-orbital-view'),twist,bonds.element,state);
  const legend=append(node('div','co-legend co-pairs-info small muted'),
    node('span','bond-sigma-key','Зелёный · σ'),node('span','bond-pi1-key','Синий и фиолетовый · фазы p-орбиталей'),
    node('span','ethene-pi-key','Золотой · боковое перекрывание π'));
  const pairLegend=append(node('div','co-legend co-pairs-info small muted'),
    node('span','bond-sigma-key','× — вклад C'),node('span','bond-hydrogen-key','● — вклад H'));
  detail.append(description,legend,pairLegend);
  const atoms=atomicConfigurations(['C','H']);
  const configuration=append(node('div'),atoms.panel,
    append(node('div','hybrid-key electron-budget'),node('strong','','Орбитали в модели этена'),
      node('p','muted small','На каждом C: 3 sp² → три σ-связи. Одна sp² перекрывается со sp² соседнего C, две — с 1s атомов H.'),
      node('p','muted small','У каждого C остаётся одна p-орбиталь. Эти две p-орбитали перекрываются сбоку и дают π-связь.')));

  const views=[
    ['structure','Строение',structure,'Плоская молекула','Все шесть атомов лежат в одной плоскости. Вокруг каждого C три направления связей под углами около 120°.','Размеры взяты из экспериментальных данных NIST. Вращение модели меняет только ракурс.'],
    ['pairs','Электронные пары',pairs,'Шесть общих пар','Четыре пары связывают C с H, ещё две — два атома C. Неподелённых пар в этой записи нет.','Точки и крестики показывают вклад атомов, а не положение электронов в пространстве.'],
    ['lewis','Формула Льюиса',lewis,'Четыре одинарные связи и одна двойная','В записи H₂C=CH₂ две черты между C означают две общие пары. У каждого C — октет, у каждого H — два электрона.','Число черт показывает число общих пар, но само по себе не различает σ и π.'],
    ['config','Электронные конфигурации',configuration,'От свободных атомов к модели sp²','У свободного C четыре валентных электрона, у H — один. В этене 2 × 4 + 4 × 1 = 12 валентных электронов.','Ячейки показывают свободные атомы. Поворот p-орбиталей можно посмотреть в отдельной вкладке.'],
    ['twist','σ, π и поворот',orbital,'Почему C=C мешает вращению','У каждого C три sp²-орбитали образуют σ-связи, а оставшаяся p-орбиталь участвует в π-связи. Передвинь ползунок: он поворачивает только правую группу CH₂. Перетаскивание рисунка меняет ракурс всей модели.','Это мысленный эксперимент, а не свободное вращение этена. Цветные области показывают перекрывание схематически, не в масштабе.']
  ].map(([id,label,...content])=>[id,button(label,()=>choose(id)),...content]);
  function choose(mode){
    for(const [id,control,panel,title,text,caption] of views){
      const active=mode===id;
      control.setAttribute('aria-pressed',String(active));panel.hidden=!active;
      if(active)[detailTitle.textContent,description.textContent,note.textContent]=[title,text,caption];
    }
    legend.hidden=mode!=='twist';pairLegend.hidden=mode!=='pairs';
  }
  const tabs=append(node('div','bond-options substance-mode-tabs'),...views.map(([,control])=>control));
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Виды модели этена');
  updateTwist();choose('structure');
  return append(node('div','substance-views'),tabs,...views.map(([, ,panel])=>panel));
}
