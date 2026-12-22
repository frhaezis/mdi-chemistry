import {append,button,node} from './substance-ui.js';
import graphs from './chemistry-molecules-data.js';
import {spatial,electronPlan,distance,angle,localAngles,colors} from './chemistry-molecules-scene.js';

const states = [
  ['structure','Строение'],['pairs','Электронные пары'],['lewis','Формула Льюиса'],['orbitals','Электронные конфигурации']
];
const configurations={
  H:[1,'1s¹',[['1s','↑']]],
  C:[4,'1s² 2s² 2p²',[['2s','↑↓'],['2p','↑'],['2p','↑'],['2p','']]],
  N:[5,'1s² 2s² 2p³',[['2s','↑↓'],['2p','↑'],['2p','↑'],['2p','↑']]],
  O:[6,'1s² 2s² 2p⁴',[['2s','↑↓'],['2p','↑↓'],['2p','↑'],['2p','↑']]],
  P:[5,'[Ne] 3s² 3p³',[['3s','↑↓'],['3p','↑'],['3p','↑'],['3p','↑']]],
  S:[6,'[Ne] 3s² 3p⁴',[['3s','↑↓'],['3p','↑↓'],['3p','↑'],['3p','↑']]],
  Cl:[7,'[Ne] 3s² 3p⁵',[['3s','↑↓'],['3p','↑↓'],['3p','↑↓'],['3p','↑']]]
};
const measured={'H2O':'7732185','NH3':'7664417','CO2':'124389','HCl':'7647010','SO2':'7446095','SO3':'7446119'};
const numerical=(n,places=1)=>n.toLocaleString('ru-RU',{maximumFractionDigits:places});
const paragraph=text=>node('p','muted small',text);
const source=(caption,url)=>Object.assign(node('a','cm-source',caption),{href:url,target:'_blank',rel:'noopener noreferrer'});
const simpleButton=(title,fn)=>button(title,fn,'tool-btn cm-action');
const atomName=(atoms,i)=>atoms[i][0]+' №'+(i+1);
const mark=(order)=>['','–','=','≡'][order];

const notes = {
  'H2O':'Две связи O–H и две неподелённые пары у кислорода задают угловую форму. Полярные связи расположены под углом, поэтому молекула имеет дипольный момент.',
  'NH3':'У азота три связи N–H и одна неподелённая пара. Атомы водорода образуют основание тригональной пирамиды. Благодаря неподелённой паре аммиак может присоединять протон.',
  'HCl':'Электронная плотность полярной связи смещена к хлору. Показана отдельная молекула хлороводорода. В разбавленном водном растворе основными частицами кислоты становятся H₃O⁺ и Cl⁻.',
  'CO2':'Углерод находится между двумя атомами O на одной прямой. Две полярные связи направлены противоположно, поэтому их дипольные моменты компенсируются.',
  'HNO3':'В одной записи Льюиса азот имеет заряд +1, один концевой O — −1. Две существенные резонансные записи различаются положением двойной связи и отрицательного заряда между кислородами без водорода.',
  'SO2':'Свободная молекула угловая. В выбранной формальной записи S=O у серы расширенный октет. Обе связи равноценны; возможны и зарядово-разделённые записи.',
  'SO3':'Свободный мономер имеет форму плоского треугольника. В выбранной записи Льюиса у серы расширенный октет. Запись трёх S=O сама по себе не доказывает участие 3d-орбиталей.',
  'H3PO4':'Три атома H входят в группы –OH. Четыре атома O окружают фосфор приблизительно тетраэдрически. Двойная черта P=O представляет формальную запись связи.',
  'NH2CH2COOH':'Показана нейтральная молекулярная форма глицина. В кристалле и вблизи нейтрального pH в воде важна цвиттер-ионная форма ⁺H₃N–CH₂–COO⁻.',
  'C6H12O6':'Показана открытая форма D-глюкозы с четырьмя определёнными стереоцентрами. В водном растворе преобладают циклические формы. Открытая форма позволяет найти альдегидную группу.',
  'C12H22O11':'Кислородный мостик соединяет аномерные атомы углерода глюкозного и фруктозного остатков. Гликозидная связь расщепляется при гидролизе сахарозы.',
  'CO(NH2)2':'Обе аминогруппы соседствуют с карбонильной группой. Сопряжение связывает неподелённые пары N с π-системой и придаёт связям C–N частичный двойной характер.'
};
const kindNotes={
 'Алкан':'В насыщенной цепи углерод образует четыре σ-связи. Тетраэдрические направления связей дают объёмный зигзаг; у длинной цепи возможны разные конформации.',
 'Циклоалкан':'У циклогексана шестичленный цикл принимает неплоскую конформацию кресла. Водороды при соседних атомах направлены по-разному.',
 'Алкен':'У атомов C=C направления трёх σ-связей близки к плоской тригональной геометрии. Дополнительная π-составляющая ограничивает вращение вокруг двойной связи.',
 'Алкин':'У каждого углерода тройной связи две σ-связи направлены вдоль одной прямой. Две π-составляющие расположены во взаимно перпендикулярных плоскостях.',
 'Арен':'Шесть атомов углерода образуют плоское ароматическое кольцо с общей π-системой. Чередование одинарных и двойных черт — один из способов записи этой системы.',
 'Фенол':'Группа OH непосредственно связана с ароматическим кольцом. Неподелённая пара кислорода может участвовать в сопряжении с кольцом.',
 'Первичный спирт':'Группа OH может отдавать водородную связь, а неподелённые пары O — принимать её. Удлинение углеводородной цепи увеличивает неполярную часть молекулы.',
 'Вторичный спирт':'У атома углерода с OH два углеродных соседа. При мягком окислении такого спирта образуется кетон.',
 'Двухатомный спирт':'Две группы OH создают несколько участков для водородных связей.',
 'Трёхатомный спирт':'Три группы OH связывают глицерин с молекулами воды водородными связями и помогают удерживать влагу.',
 'Карбоновая кислота':'В карбоксильной группе C=O и O–H принадлежат одному фрагменту. После отдачи протона отрицательный заряд карбоксилата распределяется между двумя атомами O.',
 'Дикарбоновая кислота':'Найди две группы –COOH. Каждая может отдать протон, поэтому полная нейтрализация требует двух эквивалентов основания.',
 'Ароматическая карбоновая кислота':'Карбоксильная группа связана с плоским бензольным кольцом. У вещества сочетаются кислотные свойства и ароматическая π-система.',
 'Сложный эфир':'Фрагмент C(=O)–O соединяет остатки кислоты и спирта. При гидролизе этот участок определяет состав образующихся продуктов.',
 'Альдегид':'У карбонильного углерода есть связь с H. При окислении альдегидная группа может превращаться в карбоксильную.',
 'Кетон':'Карбонильный углерод соединён с двумя углеродными фрагментами. Полярная связь C=O формирует реакционный центр.'
};
function orbitals(atoms,edge){
  const area=node('div','cm-orbitals');
  for(const [side,index] of edge.slice(0,2).entries()){
    const s=atoms[index][0],[,conf,orbitals]=configurations[s],row=node('div','cm-orb-row');
    const caption=node('strong','',atomName(atoms,index)+' · '+conf);caption.style.color=colors[s];
    const cells=node('div','cm-orb-cells');
    for(const [sub,arrows] of orbitals)cells.append(append(node('span','cm-orbital'),node('small','',sub),node('b','',arrows||' ')));
    row.append(caption,cells);
    if(side===1)area.append(node('span','cm-orbit-connector',edge[2]===1?'↕  σ':edge[2]===2?'↕  σ + π':'↕  σ + 2π'));
    area.append(row);
  }
  return area;
}
function electronCounts(atoms,bonds){
  const order=atoms.map(()=>0);
  for(const [i,j,n] of bonds){order[i]+=n;order[j]+=n;}
  const valence=atoms.reduce((sum,[s,q])=>sum+configurations[s][0]-q,0);
  const lone=atoms.map(([s,q],i)=>(configurations[s][0]-q-order[i])/2);
  return {valence,lone,shared:bonds.reduce((sum,e)=>sum+e[2],0)};
}

export function moleculeViews(item){
  const model=item.molecule?.graph??graphs[item.formula];
  if(!model?.[1]?.length)return null;
  const [atoms,bonds,aromatic]=model;
  let initial=bonds.findIndex((edge,k)=>edge[2]>1&&!aromatic.includes(k));
  if(initial<0)initial=bonds.findIndex(([i,j])=>[atoms[i][0],atoms[j][0]].some(s=>s!=='C'&&s!=='H'));
  const state={tab:'structure',edge:Math.max(initial,0),yaw:.19,pitch:.32,zoom:1,focus:false,measure:'',angleIndex:0,alternate:false};
  const frame=node('section','cm-molecule'),tabs=node('div','cm-tabs'),main=node('div','cm-main');
  tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Представления молекулы');
  frame.append(tabs,main);
  for(const [key,title] of states){
    const btn=simpleButton(title,()=>{state.tab=key;render();});btn.dataset.tab=key;tabs.append(btn);
  }
  function select(index){
    if(index===state.edge)return;
    state.edge=index;state.angleIndex=0;render();
  }
  function render(){
    const a=atoms.map(x=>[...x]),b=bonds.map(x=>[...x]);
    if(state.alternate){
      for(const k of aromatic)b[k][2]=3-b[k][2];
      if(item.formula==='HNO3'){
        const nitrogen=a.findIndex(([s])=>s==='N');
        const terminal=b.filter(([i,j])=>i===nitrogen||j===nitrogen).filter(([i,j])=>{
          const other=i===nitrogen?j:i;
          return b.filter(([u,v])=>u===other||v===other).length===1;
        });
        for(const e of terminal){e[2]=3-e[2];a[e[0]===nitrogen?e[1]:e[0]][1]=e[2]===1?-1:0;}
      }
    }
    const edge=b[state.edge], [u,v,n]=edge, counts=electronCounts(a,b), atomsTitle=atomName(a,u)+' '+mark(n)+' '+atomName(a,v);
    for(const btn of tabs.children)btn.setAttribute('aria-pressed',String(btn.dataset.tab===state.tab));
    const selectBox=node('select','cm-select');
    selectBox.setAttribute('aria-label','Выбранная связь');
    b.forEach(([i,j,o],k)=>selectBox.add(new Option(atomName(a,i)+' '+mark(o)+' '+atomName(a,j),k)));
    selectBox.value=state.edge;selectBox.onchange=()=>select(Number(selectBox.value));
    const chooser=append(node('label','cm-choose'),node('span','','Связь'),selectBox);
    const panel=node('div','cm-panel'),side=node('aside','cm-side');
    main.replaceChildren(chooser,append(node('div','cm-layout'),panel,side));
    const concept=item.metabolite?item.molecule.note:notes[item.formula]||kindNotes[item.kind];
    if(state.tab==='structure'||state.tab==='orbitals'){
      const clouds=state.tab==='orbitals';
      if(clouds){
        panel.append(orbitals(a,edge),paragraph('Ячейки — валентные орбитали свободных атомов в основном состоянии. На модели ниже выделена выбранная связь в молекуле.'));
      }
      const controls=node('div','cm-controls');
      const viewer=spatial(a,b,aromatic,state,{clouds,onSelect:select,onChange:()=>zoomValue.textContent=Math.round(state.zoom*100)+' %'});
      const zoomValue=node('span','cm-zoom',Math.round(state.zoom*100)+' %');
      function zoom(factor){state.zoom=Math.max(.6,Math.min(4,state.zoom*factor));zoomValue.textContent=Math.round(state.zoom*100)+' %';viewer.draw();}
      const focus=simpleButton('К выбранной связи',()=>{state.focus=!state.focus;state.zoom=state.focus?Math.min(3,Math.max(1.3,a.length/13)):1;render();});focus.setAttribute('aria-pressed',String(state.focus));
      controls.append(simpleButton('−',()=>zoom(.8)),zoomValue,simpleButton('+',()=>zoom(1.25)),focus,simpleButton('Сброс',()=>{Object.assign(state,{focus:false,zoom:1,yaw:.19,pitch:.32,measure:''});render();}));
      panel.append(controls,viewer.picture,paragraph('Вращай модель пальцем, мышью или клавишами со стрелками. Связь можно выбрать на схеме или в списке.'));
      side.append(node('h4','',clouds?'Связь между атомами':atomsTitle));
      const measuredValue=measured[item.formula], qualifier=measuredValue?'Газовая фаза · геометрия свободной молекулы':'Расчётная геометрия · один конформер';
      if(!clouds){
        side.append(paragraph(qualifier));
        const measure=simpleButton('↔ ≈ '+numerical(distance(a[u],a[v]),measuredValue?1:0)+' пм',()=>{state.measure=state.measure==='length'?'':'length';render();});
        measure.setAttribute('aria-pressed',String(state.measure==='length'));side.append(measure);
        const angles=localAngles(b,state.edge);
        if(angles.length){
          const angleSelect=node('select','cm-select');
          angleSelect.setAttribute('aria-label','Три атома для измерения угла');
          angles.forEach((triple,k)=>angleSelect.add(new Option(triple.map(i=>atomName(a,i)).join(' · '),k)));
          angleSelect.value=state.angleIndex;
          angleSelect.onchange=()=>{state.angleIndex=Number(angleSelect.value);state.measure='angle';render();};
          const angleMeasure=simpleButton('∠ ≈ '+numerical(angle(a,angles[state.angleIndex]),measuredValue?1:0)+'°',()=>{state.measure=state.measure==='angle'?'':'angle';render();});
          angleMeasure.setAttribute('aria-pressed',String(state.measure==='angle'));
          side.append(angleSelect,angleMeasure);
        }
        side.append(paragraph('Нажми на длину или угол, чтобы отметить их на модели.'));
      }else{
        side.append(paragraph('Зелёные области — σ-перекрывание вдоль межъядерной оси. Фиолетовые области показывают боковой π-вклад там, где он есть. Поверхности условны.'),
          paragraph(aromatic.includes(state.edge)?'В этом участке π-плотность распределена по всему ароматическому кольцу.':
            n===3?'У выбранной связи одна σ- и две взаимно перпендикулярные π-составляющие.':n===2?'У выбранной двойной связи одна σ- и одна π-составляющая.':'Выбрана одинарная σ-связь.'));
      }
      if(concept)side.append(paragraph(concept));
      side.append(measuredValue?source('Экспериментальная геометрия · NIST CCCBDB','https://cccbdb.nist.gov/expgeom2x.asp?casno='+measuredValue):
        source('Метод построения 3D-конформеров · ETKDG','https://doi.org/10.1021/acs.jcim.5b00654'));
    }else{
      const pairs=state.tab==='pairs';
      const view=electronPlan(a,b,counts.lone,state,select,pairs);
      const canvas=node('div','cm-scroll');
      if(a.length>12){
        canvas.tabIndex=0;canvas.setAttribute('aria-label','Схема целиком, прокрутка по горизонтали или вертикали');
        canvas.classList.add('cm-scroll-lg');
      }
      canvas.append(view);panel.append(canvas);
      if(a.length>12)panel.append(paragraph('Большая формула прокручивается. Выделенная связь отмечена на схеме.'));
      side.append(node('h4','',atomsTitle),
        paragraph('Общих пар в выбранной связи: '+n+'. Неподелённых пар у '+atomName(a,u)+': '+counts.lone[u]+', у '+atomName(a,v)+': '+counts.lone[v]+'.'));
      side.append(paragraph(pairs?'В каждой рамке × от первого и ● от второго атома данной связи по её записи в списке. Две точки у одного атома — его неподелённая пара. Это формальный учёт электронов.':
        'Одна черта соответствует одной общей паре. Точки у символов показывают неподелённые пары. Формальный заряд равен числу валентных электронов свободного атома минус неподелённые электроны и половина электронов связей.'));
      side.append(node('strong','cm-count',counts.valence+' валентных электронов'),
        paragraph('2 × '+counts.shared+' общих пар + 2 × '+counts.lone.reduce((sum,x)=>sum+x,0)+' неподелённых.'));
      if(!item.metabolite&&aromatic.length||item.formula==='HNO3'){
        const switcher=simpleButton('Резонансная запись '+(state.alternate?'2':'1')+' ⇄',()=>{state.alternate=!state.alternate;render();});
        side.append(switcher,paragraph('Атомы сохраняют свои места. Разные записи описывают распределение электронов в одной молекуле.'));
      }
      if(concept)side.append(paragraph(concept));
      if(a.length>12){
        // Keep the chosen bond visible when switching between pair and Lewis views.
        requestAnimationFrame(()=>{
          const active=view.querySelector('[data-bond="'+state.edge+'"]');
          if(!active||!canvas.isConnected)return;
          const r=active.getBoundingClientRect(),c=canvas.getBoundingClientRect();
          canvas.scrollLeft+=r.left+r.width/2-c.left-c.width/2;
          canvas.scrollTop+=r.top+r.height/2-c.top-c.height/2;
        });
      }
    }
  }
  render();
  return frame;
}
