import {keyOf,atomTag,selectedPair,conjugation} from './chemistry-ion-links.js';
import {historyButton} from './discovery.js';
import {append,node,button} from './substance-ui.js';
import {sub,charge,configuration,crystalType,fragment,ionName,isPoly,splitIons,cellDistances,sphereModels} from './chemistry-ions-data.js';
import {flatCanvas,spatialCanvas,structureGraph} from './chemistry-ions-figure.js';

const modes=['Строение','Электронные пары','Формула Льюиса','Электронные конфигурации'];
const crystalWater={
  'CuSO4':'В медном купоросе четыре молекулы воды образуют ближайший пояс вокруг Cu, ещё одна участвует в сети водородных связей. Два более далёких кислорода сульфатных групп дополняют окружение Cu.',
  'CaSO4':'В гипсе вокруг Ca восемь атомов O. Среди них шесть кислородов сульфатных групп и два кислорода воды, входящей в кристаллическую структуру.',
  'Na2CO3':'В натроне на Na₂CO₃ приходится десять молекул кристаллизационной воды. Молекулы участвуют в окружении ионов и сети водородных связей.'
};
function info(head,body){
  return append(node('div','ions-info'),node('h4','',head),node('p','',body));
}
function pick(label,fn,active,key){
  const control=button(label,fn,'tool-btn ions-control');
  if(typeof active==='boolean')control.setAttribute('aria-pressed',String(active));
  control.dataset.key=key;return control;
}
const isWater=split=>split.parts.at(-1)?.key==='H2O';
const significant=spec=>spec.key==='H2O'?'Вода':spec.q>0?'Катион':'Анион';
function orbitals(label,symbol,q,tag=symbol){
  const cfg=configuration(symbol,q);
  if(!cfg)return null;
  const row=append(node('section','ions-orbitals'),node('strong','',label+' · '+tag+charge(q)),
    node('span','ions-electron-count',cfg.ne+' e⁻'));
  const line=node('div','ions-configuration');
  if(cfg.core)line.append(node('span','ions-core','['+cfg.core+']'));
  for(const [sublevel,count] of cfg.open){
    const group=node('span','ions-orb-group'),boxes=node('span','ions-orb-boxes');
    let cells={s:1,p:3,d:5}[sublevel[1]];
    group.append(node('small','',sublevel+[...String(count)].map(n=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[n]).join('')));
    for(let i=0;i<cells;i++){
      const n=(count>i?1:0)+(count>cells+i?1:0);
      boxes.append(node('span','ions-orb-box',n===2?'↑↓':n===1?'↑':''));
    }
    group.append(boxes);line.append(group);
  }
  row.append(line);return row;
}

export function ionViews(item){
  if(!item||['permanganate','carbonate'].includes(item.id))return null;
  const split=splitIons(item.formula);
  if(!split)return null;
  const startPitch=split.base==='ZnO'?.56:split.parts.some(x=>['CO3','HCO3','NO3','CH3COO','C6H5COO'].includes(x.key))?.86:.16;
  const state={split,spec:split.parts.find(p=>p.q<0),mode:0,form:0,bond:null,selected:0,view:'whole',
    yaw:split.base==='ZnO' ? .59 : -.40,pitch:startPitch,zoom:1,measure:false,crystal:crystalType(split.base)};
  const root=node('section','ions-card'),tabs=node('div','ions-tabs'),body=node('div','ions-body');
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Представление вещества');
  function select(part){
    if(state.spec!==part){state.spec=part;state.form=0;state.bond=null;state.selected=0;}
    state.measure=false;state.zoom=1;display();
  }
  const sources=[
    ['Ионные структуры · OpenStax','https://openstax.org/books/chemistry-2e/pages/10-6-lattice-structures-in-crystalline-solids'],
    ['Конфигурации атомов · NIST','https://physics.nist.gov/PhysRefData/ASD/levels_form.html']
  ];
  const dimensions=cellDistances[split.base];
  if(sphereModels[split.base])sources.unshift(['Радиусы ионов · R. D. Shannon, 1976','https://doi.org/10.1107/S0567739476001551']);
  if(dimensions?.mineral)sources.unshift([dimensions.labelRu+' · параметры ячейки','https://webmineral.com/data/'+dimensions.mineral+'.shtml']);
  if(state.crystal?.[0]==='calcite')sources.unshift(['Кальцит · структурный прототип','https://soilsfacstaff.cals.wisc.edu/facstaff/barak/virtual_museum/calcite/calcite_data.html']);
  if(isWater(split)){
    const specimen={CuSO4:['Халькантит','Chalcanthite'],CaSO4:['Гипс','Gypsum'],Na2CO3:['Натрон','Natron']}[split.base];
    if(specimen)sources.push([specimen[0]+' · минеральная фаза','https://webmineral.com/data/'+specimen[1]+'.shtml']);
  }
  if(isWater(split))sources.push(['Вода · газовая геометрия, NIST','https://cccbdb.nist.gov/expgeom2x.asp?casno=7732185&charge=0']);
  function applySelection(sel){
    state.selected=sel.atom;state.bond=sel.bond;state.pair=sel.pair??0;
    state.measure=false;
    if(sel.bond&&state.view!=='part'){state.view='part';state.zoom=1;}
    display();
  }
  function display(){
    const focus=root.contains(document.activeElement)?document.activeElement?.dataset.key:null;
    const {mode,spec,crystal}=state,g=fragment(spec,state.form),whole=state.view==='whole';
    const main=node('div','ions-main'),aside=node('aside','ions-aside');
    for(const [i,t] of [...tabs.children].entries())t.setAttribute('aria-pressed',String(i===mode));
    const hidr=isWater(split),poly=isPoly(spec.key);
    const balance=split.parts.filter(p=>p.q).map(p=>p.count+' × ('+(p.q>0?'+':'−')+Math.abs(p.q)+')').join(' + ')+' = 0';
    const components=split.parts.map(p=>(p.count===1?'':p.count+' ')+ionName(p)).join('  ·  ');
    const chosen=selectedPair(g,state),network=conjugation(spec,g);
    const inNetwork=chosen?.i===0&&network.includes(chosen.j);
    function bondControl(){
      const selectBox=node('select');
      selectBox.dataset.key='selected-link';
      selectBox.setAttribute('aria-label','Выбранная связь и пара');
      selectBox.add(new Option('Атомы частицы',''));
      for(const edge of g.bonds){
        const [i,j,n]=edge;
        for(let k=0;k<n;k++){
          const name=atomTag(g,i)+(n===2?' = ':' – ')+atomTag(g,j);
          selectBox.add(new Option(name+(n>1?' · пара '+(k+1):''),keyOf(edge)+':'+k));
        }
      }
      selectBox.value=chosen?state.bond+':'+chosen.pair:'';
      selectBox.onchange=()=>{
        if(!selectBox.value)return applySelection({atom:state.selected,bond:null});
        const [i,j,pair]=selectBox.value.split(':').map(Number);
        applySelection({atom:i,bond:i+':'+j,pair});
      };
      return append(node('label','ions-bond-picker'),'Связь',selectBox);
    }
    function parts(){
      const group=node('div','ions-actions');group.setAttribute('aria-label','Выбор частицы');group.setAttribute('role','group');
      split.parts.forEach((p,i)=>group.append(pick(ionName(p),()=>select(p),p===spec,'part'+i)));
      return g.bonds.length?append(node('div','ions-part-control'),group,bondControl()):group;
    }
    function modelPanel(cloud=false){
      const scope=node('div','ions-actions');
      const scopes=[['whole',crystal&&!hidr?'Кристалл':'Состав целиком'],['part','Выбранная частица']];
      if(hidr&&['CuSO4','CaSO4'].includes(split.base))scopes.push(['coord','Окружение '+split.parts[0].key]);
      for(const [v,label] of scopes){
        scope.append(pick(label,()=>{state.view=v;if(v!=='part')state.bond=null;state.zoom=1;state.measure=false;display();},v===state.view,'scope'+v));
      }
      const controls=node('div','ions-actions');
      for(const [label,f,id] of [['−',()=>state.zoom=Math.max(.65,state.zoom-.15),'smaller'],
        ['+',()=>state.zoom=Math.min(1.75,state.zoom+.15),'larger'],
        ['Сброс',()=>{state.zoom=1;state.yaw=split.base==='ZnO' ? .59 : -.40;state.pitch=startPitch;},'reset']]){
        const b=pick(label,()=>{f();display();},undefined,id);
        if(label==='+'||label==='−')b.setAttribute('aria-label',label==='+'?'Увеличить модель':'Уменьшить модель');
        controls.append(b);
      }
      const graph=structureGraph(state,cloud);
      const available=
        state.view==='part'&&spec.key==='H2O'?'O–H ≈ 95,7 пм · H–O–H ≈ 104,5°':
        state.view==='part'&&g.idealAngle?'Угол идеальной формы ≈ '+g.idealAngle.toLocaleString('ru')+'°':null;
      if(available)controls.append(pick(available,()=>{state.measure=!state.measure;display();},state.measure,'measure'));
      main.append(scope,spatialCanvas(state,cloud,graph),controls,node('p','ions-caption','Вращай модель пальцем, мышью или клавишами со стрелками.'));
      if(graph.tools.length&&crystal[0]==='wurtzite'){
        main.append(pick('Границы ячейки',()=>{state.zincCell=!state.zincCell;display();},!!state.zincCell,'cellZnO'));
        if(state.zincCell)main.append(node('p','ions-caption','Внутри рамки 2 Zn и 2 O. Ещё два O из соседних ячеек дополняют окружение верхнего Zn. Показаны выбранные контакты. Ромб в основании имеет сторону 325 пм и угол 120°, высота ячейки 521 пм.'));
        const group=node('div','ions-actions');
        for(const t of graph.tools)group.append(pick(t.label,()=>{state.measure=state.measure===t.key?false:t.key;display();},state.measure===t.key,t.key));
        main.append(group,node('p','ions-caption',graph.tools.find(t=>t.key===state.measure)?.caption||'Выбери расстояние или угол O–Zn–O.'));
      }else if(graph.tools.length){
        for(const [title,sites] of [['Размеры и углы',false],['Сколько ионов в ячейке?',true]]){
          const group=node('div','ions-actions'),sum=new Map();
          let explanation='';
          for(const tool of graph.tools.filter(t=>!!t.sites===sites)){
            const active=state.measure===tool.key;
            group.append(pick(tool.label,()=>{state.measure=active?false:tool.key;display();},active,tool.key));
            if(active)explanation=tool.caption;
            if(sites)sum.set(tool.part,(sum.get(tool.part)||0)+tool.total);
          }
          const heading=node('h4','ions-subheading',title);
          if(!sites){
            const story=historyButton(()=>[
              'Как измерить расстояние внутри кристалла?',
              'В 1912 году по идее Макса фон Лауэ Вальтер Фридрих и Пауль Книппинг пропустили рентгеновские лучи через кристалл. На фотопластинке вокруг центрального пятна возник узор из точек. Как узнать по нему, где находятся атомы?\n'+
              'Лоуренс Брэгг предложил мысленно разделить кристалл на параллельные слои. При определённых углах рассеянные ими волны приходят в фазе и усиливают друг друга. Зная длину волны и угол усиления, можно вычислить расстояние между слоями. Его отец Уильям Генри Брэгг разработал прибор для точного измерения интенсивности лучей при разных углах.\n'+
              (crystal[0]==='rock'?'Брэгги исследовали в том числе каменную соль. Выбери «Грани» и поверни куб. Через центр одной грани, центр куба и центр противоположной грани проходит прямая. На ней чередуются ионы двух сортов с шагом a/2.':'Выбери «Вершины» и поверни куб. Представь, как такие кубы повторяются во всех трёх направлениях. Расстояния между параллельными слоями зависят от того, под каким углом ты мысленно рассекаешь эту решётку.'),
              'Нобелевская премия по физике 1915 года · исследования Брэггов',
              'https://www.nobelprize.org/prizes/physics/1915/summary/'
            ]);
            story.title='Как измерили ячейку?';
            story.setAttribute('aria-label',story.title);
            main.append(append(node('div','discovery-row'),heading,story));
          }else main.append(heading);
          main.append(group);

          if(explanation)main.append(node('p','ions-caption',explanation));
          if(!sites&&sphereModels[split.base]&&['side','nearest','parallel'].includes(state.measure))
            main.append(compareRadii(split.base,state));
          if(sites){
            const count=sum.get(split.parts[0])/split.parts[0].count;
            main.append(node('p','ions-caption',split.parts.map(p=>sum.get(p)+' '+ionName(p)).join(' + ')+' → '+count+' × '+sub(item.formula)));
          }
        }
      }else if(state.measure)main.append(node('p','ions-caption',
        spec.key==='H2O'?'Эталон для свободной молекулы воды в газе. В кристалле параметры меняются из-за взаимодействий.':'Подсвечены две связи при центральном атоме. Приведён угол идеальной геометрии; локальная среда кристалла может его исказить.'));
    }
    if(mode===0){
      main.append(parts());modelPanel();
      if(chosen&&state.view==='part')aside.append(info(chosen.title,'Подсвечены оба конца выбранной связи. Порядок указан для текущей записи Льюиса.'));
      if(whole&&crystal&&!hidr)aside.append(info(crystal[1],crystal[2]));
      else if(state.view==='coord')aside.append(info('Первая координационная сфера',crystalWater[split.base]+' У O, принадлежащих воде, показаны оба H. Остальные O принадлежат сульфатам. Пунктир отмечает координационные контакты; геометрия схематична.'));
      else if(whole)aside.append(info(hidr?'Вода в составе кристалла':'Формульная единица',hidr?crystalWater[split.base]||'Вода входит в состав кристалла в фиксированном количественном отношении.':
        'Показано число частиц, приходящееся на одну формульную единицу. Их относительные положения в этой схеме условны. Выбери многоатомную частицу, чтобы изучить её внутреннюю геометрию.'));
      else aside.append(info(g.shape,g.note||(poly?'Вращение помогает увидеть пространственное расположение атомов.':'Сфера отмечает положение атомного ядра и условный размер иона.')));
      aside.append(info(components,'Баланс зарядов на одну формульную единицу: '+balance+'.'));
      if(split.base==='AlCl3'||split.base.startsWith('Zn')||split.base==='CuO')aside.append(node('p','ions-caption','Зарядовая запись служит формальному учёту. Поляризация и ковалентный вклад особенно важны для химической связи в этом соединении.'));
    }else if(mode===1||mode===2){
      main.append(parts(),flatCanvas(state,mode===1,applySelection));
      if(g.forms>1)main.append(pick('Резонансная форма '+(state.form+1)+' / '+g.forms,()=>{state.form=(state.form+1)%g.forms;
        const next=selectedPair(fragment(spec,state.form),state);
        state.pair=next?.pair??0;display();},undefined,'resonance'));
      const a=g.atoms[state.selected]||g.atoms[0];
      if(state.bond){
        const edge=g.bonds.find(([u,v])=>state.bond===u+':'+v);
        if(edge){
          const [u,v,n]=edge;
          const marks=mode===1?' ● — формальный вклад '+g.atoms[u].s+', × — вклад '+g.atoms[v].s+'.':'';
          aside.append(info(chosen.title+' · пара '+(chosen.pair+1),(n===1?'Одна общая пара в выбранной записи Льюиса.':'Две общие пары в выбранной записи Льюиса. Каждая пара представлена отдельной рамкой.')+marks));
        }
      }else if(poly||spec.q<0){
        const msg='Неподелённых пар на выбранном атоме: '+a.lone+'. Формальный заряд: '+(a.q>0?'+':'')+a.q+'.';
        aside.append(info('Выбран '+a.s,msg));
      }else aside.append(info(ionName(spec),'Заряд катиона показывает формальный электронный баланс. Заполнение внутренних и d-подуровней можно проследить на вкладке конфигураций.'));
      if(poly){
        const bonded=g.bonds.reduce((t,e)=>t+e[2],0),lone=g.atoms.reduce((t,atom)=>t+atom.lone,0);
        const electronSummary=g.repeat?'На звено SiO₃²⁻ приходится 24 валентных электрона. Два мостиковых O разделены с соседними звеньями.':
          'Общих пар: '+bonded+'. Неподелённых: '+lone+'. Всего '+2*(bonded+lone)+' валентных электронов.';
        aside.append(info(ionName(spec),electronSummary));
      }else if(spec.q<0)aside.append(info('Заполненная внешняя оболочка','Вокруг символа четыре неподелённые пары, всего восемь электронов. Между одноатомными ионами решётки общая двухэлектронная черта не проводится.'));
      const legend=mode===1?(poly?'● и × обозначают два формальных вклада в общую пару. Внутри рамки — два электрона; парные точки у атома — неподелённые электроны.':
        spec.q<0?'● — исходные валентные электроны нейтрального атома; × — электроны, добавленные при формальном образовании иона.':'Условный заряд катиона показан у скобки.'):'Каждая черта внутри частицы заменяет одну общую пару. Квадратные скобки объединяют заряженную частицу.';
      aside.append(node('p','ions-caption',legend));
      if(g.note)aside.append(node('p','ions-caption',g.note));
    }else{
      main.append(parts());
      const unique=[...new Set(g.atoms.map(a=>a.s))],current=g.atoms[state.selected]||g.atoms[0];
      if(!chosen&&unique.length>1){
        const atoms=node('div','ions-actions');
        unique.forEach(s=>atoms.append(pick(s,()=>{state.selected=g.atoms.findIndex(a=>a.s===s);state.bond=null;display();},current.s===s,'element'+s)));
        main.append(atoms);
      }
      if(chosen){
        const {i,j,n,pair}=chosen;
        const bridge=node('div','ions-orb-links');
        for(let k=0;k<n;k++){
          const b=pick('Пара '+(k+1),()=>applySelection({atom:i,bond:state.bond,pair:k}),pair===k,'pair'+k);
          const graphic=document.createElementNS('http://www.w3.org/2000/svg','svg');
          graphic.setAttribute('viewBox','0 0 42 46');graphic.setAttribute('aria-hidden','true');
          const line=document.createElementNS(graphic.namespaceURI,'path');
          line.setAttribute('d','M21 2 C6 15 36 29 21 44');line.setAttribute('stroke','currentColor');
          line.setAttribute('stroke-width','2.3');line.setAttribute('fill','none');
          graphic.append(line);b.prepend(graphic);bridge.append(b);
        }
        main.append(orbitals('Свободный атом',g.atoms[i].s,0,atomTag(g,i)),bridge,orbitals('Свободный атом',g.atoms[j].s,0,atomTag(g,j)));
        aside.append(info(chosen.title, 'Волнистая линия обозначает общую пару в выбранной записи. Ячейки показывают свободные атомы до образования частицы. Отдельную ячейку нельзя однозначно приписать конкретной паре в ионе.'));
        if(inNetwork)aside.append(info('Одна π-система','Зелёная область вдоль оси обозначает σ-связь. Фиолетовые области над плоскостью и под ней показывают общий π-вклад. Переключи резонансную форму на схеме Льюиса и сравни облака.'));
        else if(n===2)aside.append(info('Двойная черта','Показана σ-составляющая. Две пары в записи Льюиса сами по себе не доказывают локализацию второй пары или участие d-орбиталей.'));
      }else main.append(orbitals('Свободный атом',current.s,0));
      if(!poly)main.append(orbitals('Свободный ион',current.s,spec.q));
      main.append(node('h4','ions-subheading','Пространственная электронная схема'));
      modelPanel(true);
      if(!chosen)aside.append(info(significant(spec)+' · '+ionName(spec),poly?'Разделение валентных электронов между атомами многоатомной частицы описано схемой Льюиса. Ячейки сверху относятся к свободному атому.':
        'Сравни заселённость подуровней атома и изолированного иона. Каждая ячейка соответствует одной орбитали, стрелками показаны электроны.'));
      aside.append(node('p','ions-caption','Полупрозрачные оболочки показывают области электронной плотности условно. Размеры оболочек иллюстративны; для расчётной плотности нужна конкретная структура и электронная модель.'));
      if(!poly&&['Cu','Fe','Zn','Mn','Co','Ni','Ag'].includes(spec.key))aside.append(node('p','ions-caption','При образовании катиона переходного металла электроны внешнего s-подуровня удаляются раньше электронов предыдущего d-подуровня.'));
    }
    body.replaceChildren(main,aside);
    if(focus){[...root.querySelectorAll('[data-key]')].find(el=>el.dataset.key===focus)?.focus({preventScroll:true});}
  }
  modes.forEach((label,i)=>tabs.append(pick(label,()=>{state.mode=i;display();},i===0,'tab'+i)));
  const references=node('div','ions-sources');
  sources.forEach(([label,url])=>{const a=node('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';references.append(a);});
  root.append(tabs,body,references);display();return root;
}

function compareRadii(base,state){
  const origin=sphereModels[base],box=node('section','ion-ruler');
  const choices=Object.keys(sphereModels).filter(k=>k!==base&&
    (sphereModels[k].negative===origin.negative||sphereModels[k].positive===origin.positive));
  const select=node('select');
  for(const key of choices)select.add(new Option(key,key));
  select.value=state.reference??choices[0];
  const plot=node('div'),result=node('p','ions-caption');
  result.setAttribute('aria-live','polite');
  function row(k){
    const {c,n,positive,negative,pm}=sphereModels[k],oxide=negative==='O';
    const group=node('div','radius-row');
    const strip=node('div','radius-scale');
    for(const [name,r] of [[positive+(oxide?'²⁺':'⁺'),c],[negative+(oxide?'²⁻':'⁻'),n]]){
      const segment=node('span','',name+' '+r);
      segment.style.flexGrow=r;
      strip.append(segment);
    }
    strip.style.width=(pm/358*100)+'%';
    group.append(node('b','',k+' · '+pm+' пм'),strip);
    const ref=cellDistances[k];
    if(ref.mineral)group.append(node('small','',ref.labelRu+' · по ячейке ≈ '+ref.pm+' пм'));
    return group;
  }
  function draw(){
    const other=select.value,delta=sphereModels[other].pm-origin.pm;
    plot.replaceChildren(row(base),row(other));
    result.textContent='При замене одного иона расстояние между центрами '+(delta>0?'вырастет':'уменьшится')+
      ' на '+Math.abs(delta)+' пм. Ребро a изменится на '+2*Math.abs(delta)+' пм.';
  }
  select.onchange=()=>{state.reference=select.value;draw();};
  draw();
  return append(box,node('h4','','Что меняет радиус иона?'),
    node('p','ions-caption','Модель касающихся сфер · d ≈ r₊ + r₋, a = 2d. Длина каждой полосы равна сумме двух радиусов в пикометрах.'),
    append(node('label'),'Сравнить '+base+' с ',select),plot,result,
    node('small','','Радиусы Шеннона для шести соседей. Границы ионов условны, поэтому сумма радиусов может отличаться от расстояния в кристалле.'));
}
