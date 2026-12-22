import {earthShortcut,lessonTarget} from './biology-study.js';
import {bioHistory} from './biology-history.js';
import {append,node,button,svg,pressed} from './explorer-ui.js';
import {cellTypes,structures} from './data/biology-atlas.js';
import {cycleDiagram,carbonDiagram,transferTrace} from './biology-reactions.js';
import {pathways} from './biology-paths.js';

const types=['animal','plant','fungus','bacterium','archaeon'];
const titles=['Животная','Растительная','Грибная','Бактерия','Архея'];
const specimens={
 animal:'Под шерстью снежного барса лежат клетки кожи. У такой клетки есть ядро и мембранные органоиды. Клеточной стенки и пластид нет.',
 plant:'В клетке мезофилла секвойи хорошо видны хлоропласты у края большой центральной вакуоли.',
 fungus:'Это участок гифы светящегося гриба Omphalotus nidiformis. Стенку укрепляют хитин и глюканы. Внутри видны вакуоли и ядра.',
 bacterium:'У сенной палочки нет ядра и митохондрий. Найдите петли ДНК в цитоплазме и жгутики на поверхности.',
 archaeon:'Архея Natrialba magadii живёт в щелочном рассоле. Её поверхность покрыта белковой решёткой. Двигаться помогают археллумы.'
};
const names={er:'Шероховатая ЭПС',membrane:'Мембрана',golgi:'Аппарат Гольджи'};
const name=id=>names[id]||structures[id][0];
const labels={
 animal:['lysosome','nucleus','er','mitochondrion','golgi','membrane'],
 plant:['mitochondrion','nucleus','er','chloroplast','vacuole','golgi'],
 fungus:['nucleus','er','membrane','mitochondrion','vacuole','golgi'],
 bacterium:['nucleoid','flagellum','wall','plasmid'],
 archaeon:['nucleoid','archaellum','wall','plasmid']
};
const row=(text,fn,cls='bc-row')=>button(text,fn,cls);
function icon(label,fn,mark){
  const b=row(mark,fn,'bc-icon');b.title=label;b.setAttribute('aria-label',label);return b;
}
const kicker=t=>node('div','bc-kicker',t);
const tag=(t,cls)=>node('span',cls,t);
export function createStudio(el,cell,jump){
  let index=0,mode='overview',path,step=0,running=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let diagram,trace,shortcut,cycleIndex,scene,active=false,tags=[],annotated=true,tab='paths';
  const type=()=>types[index],data=()=>cellTypes[type()],paths=()=>pathways(type());
  const current=()=>paths()[path]?.[1][step];
  const canvas=node('canvas');canvas.tabIndex=0;
  canvas.setAttribute('aria-label','Трёхмерная клетка. Стрелки вправо и влево меняют клетку, вниз и вверх — глубину.');
  const lines=svg('svg',{'aria-hidden':'true',class:'bc-lines'}),pins=node('div','bc-labels');
  const panel=node('aside','bc-side'),stage=node('div','bc-stage');
  const legend=node('div','bc-legend'),hint=node('span','bc-hint'),menu=node('div','bc-menu');
  const fallback=node('div','bc-fallback');fallback.hidden=true;
  const progress=node('div','bc-loading','Загружаем клетку…');
  progress.setAttribute('role','status');
  const toggle=button('Подписи',()=>{annotated=!annotated;updateLabels()},'bc-toggle');
  const controls=append(node('div','bc-controls'),toggle,icon('Приблизить',()=>scene?.magnify(1.21),'+'),
    icon('Отдалить',()=>scene?.magnify(1/1.21),'−'),icon('Исходный ракурс',()=>scene?.magnify(0),'⟲'));
  controls.prepend(bioHistory(()=>path==='mitochondrion'?['pyruvate','krebs','chain','synthase'][step]:({traffic:'dispatch',sugar:'glycolysis',chloroplast:'chloroplast'})[path]||type()));
  const prev=icon('Предыдущая клетка',()=>switchType(-1),'‹'),next=icon('Следующая клетка',()=>switchType(1),'›');
  const typeTabs=titles.map((title,i)=>row(title,()=>switchType(i-index),'bc-type'));
  menu.append(prev,...typeTabs,next);
  const title=node('h2'),head=append(node('div','bc-title'),kicker(''),title);
  const wrap=append(node('div','bc-stage-body'),canvas,lines,pins,progress,fallback);
  stage.append(head,wrap,legend,append(node('div','bc-base'),hint,controls));
  el.append(append(node('div','bc-studio ex-heading'),append(node('div','bc-work'),stage,panel),menu));
  function updateLabels(){
    pressed(toggle,annotated);pins.hidden=!annotated;lines.style.display=annotated?'':'none';
  }
  function place(project,moving,t){
    if(diagram&&!moving){
      diagram.draw(t);
      if(shortcut&&cycleIndex!==diagram.current){
        cycleIndex=diagram.current;
        shortcut.dataset.earth=lessonTarget(type(),path,step,cycleIndex);
      }
    }
    pins.style.opacity=lines.style.opacity=moving?'0':'1';
    if(moving)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,placed=[];
    trace?.draw(project,w,h,t);
    for(const [id,b,line,dot,right,at] of tags){
      const xy=project(id,right ? .8 : .2,at);
      if(!xy){b.hidden=true;if(line)line.style.display='none';if(dot)dot.style.display='none';continue}
      b.hidden=false;
      if(!line){b.style.left=xy[0]+'px';b.style.top=xy[1]+h*(id==='complex3'?.32:.257)+'px';continue}
      placed.push({id,b,line,dot,x:xy[0],y:xy[1]});
    }
    // Rotate the list along with the actual organelles. On each side
    // use their top-to-bottom order to avoid crossed leader lines.
    placed.sort((a,b)=>a.x-b.x);
    const half=Math.ceil(placed.length/2);
    for(const [right,side] of [placed.slice(0,half),placed.slice(half)].entries()){
      side.sort((a,b)=>a.y-b.y);
      for(const [i,{b,line,dot,x,y}] of side.entries()){
        const start=right ? .21 : .28;
        const v=side.length===1 ? .55 : start+(.83-start)*i/(side.length-1);
        const ey=h*v;
        b.classList.toggle('right',!!right);b.style.top=ey+'px';
        const near=right?w-b.offsetWidth-19:b.offsetWidth+19;
        line.style.display=dot.style.display='';
        line.setAttribute('d','M'+x+' '+y+' L'+(near+(right?-14:14))+' '+ey+' H'+near);
        dot.setAttribute('cx',x);dot.setAttribute('cy',y);
      }
    }
  }
  function createLabels(){
    tags=[];pins.replaceChildren();lines.replaceChildren();legend.replaceChildren();
    const phase=current()?.[4],patch=phase==='pump'||phase==='atp',photo=path==='chloroplast';
    diagram=null;trace=transferTrace(phase);
    if(trace)pins.append(trace.layer);
    toggle.hidden=!!path&&!patch&&phase!=='cycle'&&path!=='sugar';
    if(phase==='cycle'){
      diagram=cycleDiagram(photo,time=>{
        cycleIndex=Math.floor(time/4);running=false;
        scene?.seek(time);
        sidebar();
      });
      pins.append(diagram.ring);
    }
    if(path==='sugar')pins.append(carbonDiagram(step));
    let ids=path?[]:labels[type()].filter(id=>mode!=='inside'||!['wall','membrane'].includes(id));
    if(patch){
      const sides=photo?['Просвет тилакоида','Строма']:['Межмембранное пространство','Матрикс'];
      const marker=photo?['ФС II','b₆f','ФС I']:['I','III','IV'];
      const key=tag('● H⁺');
      if(phase==='pump')key.append(tag('   ● Электроны','bc-electrons'));
      legend.append(tag(sides[0]),tag(sides[1]),key);
      ids=['complex0','complex1','complex2','complex3'];
      ids.forEach((id,i)=>{
        const b=tag(marker[i]||'АТФ-синтаза','bc-pin fixed '+(i>1?'right':''));
        pins.append(b);tags.push([id,b]);
      });
      return;
    }
    if(path){
      legend.append(tag({toGolgi:'Груз в пузырьке',sorting:'Обработка белка',release:'Экзоцитоз',entry:'Поступление пирувата',cycle:'Выберите вещество для паузы',light:'Свет',single:'Каждая точка — атом углерода',split:'Две триозы · по 3 атома C',double:'Два пирувата · по 3 атома C'}[phase],'bc-caption'));
      return;
    }
    const half=mode==='inside'?labels[type()].length/2:ids.length/2;
    ids.forEach((id,i)=>{
      const n=labels[type()].indexOf(id),right=n>=half,at=half===3?[.28,.508,.81][n%half]:[.30,.72][n%half];
      const b=row(name(id),()=>select(id),'bc-pin '+(right?'right':''));
      b.dataset.part=id;
      const line=svg('path'),dot=svg('circle',{r:3.3});lines.append(line,dot);pins.append(b);
      tags.push([id,b,line,dot,right,at]);
    });
  }
  function switchType(by){
    if(!by)return;
    index=(index+by+types.length)%types.length;
    mode='overview';path=null;tab='paths';render(Math.sign(by));
  }
  function select(id){
    if(paths()[id])open(id);
    else if(id==='golgi')open('traffic');
    else {cell.choose(type());cell.openStructure(id);}
  }
  function open(id,number=0){
    path=id;step=number;mode='process';render();
  }
  function back(){
    if(path){mode='inside';path=null;}
    else mode='overview';
    render();
  }
  function depth(d){
    if(path){
      const n=step+d;
      if(n<0)back();
      else if(n<paths()[path][1].length)open(path,n);
    }else if(d<0)back();
    else if(mode==='overview'){mode='inside';render()}
    else if(paths().mitochondrion)open('mitochondrion');
    else if(paths().sugar)open('sugar');
    else jump('cell',type());
  }
  function sidebar(){
    const body=node('div','bc-body');
    if(path){
      const [where,heading,text,formula]=current(),[label,steps]=paths()[path];
      const progress=append(node('div','bc-steps'),...steps.map((s,i)=>{
        const b=row(String(i+1),()=>open(path,i),'bc-index');b.title=s[1];b.setAttribute('aria-label',s[1]);pressed(b,i===step);return b;
      }));
      const play=icon('Пауза',()=>{running=!running;scene?.play(running);update()},'');
      function update(){play.textContent=running?'Ⅱ':'▷';play.title=running?'Пауза':'Продолжить';play.setAttribute('aria-label',play.title)}
      update();
      const last=step===steps.length-1;
      const nextStop=row(last?'К клетке':steps[step+1][1],()=>last?back():depth(1),'bc-go');
      const nav=append(node('div','bc-actions'),icon('Назад',()=>depth(-1),'←'),play,nextStop);
      body.append(row('← К клетке',back,'bc-return'),kicker(label),progress,node('h3','',heading),node('p','bc-where',where),
        node('p','bc-desc',text),node('div','bc-formula',formula),nav);
      if(path==='sugar'&&last&&paths().mitochondrion)body.append(row('Перейти в митохондрию',()=>open('mitochondrion')));
      if(path==='mitochondrion'||path==='sugar')body.append(row('Дыхание и брожение',()=>{jump('cell',type());cell.process('energy')}));
    }else{
      const names=['Процессы','Строение'];
      const tabs=append(node('div','bc-switch'),...['paths','parts'].map((value,i)=>{
        const b=row(names[i],()=>{tab=value;sidebar()},'bc-option');pressed(b,value===tab);return b;
      }));
      body.append(tabs);
      if(tab==='paths'){
        const items=Object.entries(paths());
        for(const [id,[label]] of items){
          const b=row(label,()=>open(id));b.dataset.process=id;
          b.prepend(tag('','bc-swatch '+id));body.append(b);
        }
        if(type()==='animal')body.append(row('Путь фермента в лизосому',()=>{jump('cell',type());cell.process('delivery')}));
        if(type()==='archaeon'||type()==='bacterium')body.append(row('Обмен энергии',()=>{jump('cell',type());cell.process('energy')}));
        if(type()==='animal')body.append(row('Репликация ДНК',()=>jump('molecule','replication')));
        body.append(node('p','bc-desc',specimens[type()]));
      }else{
        const ids=[...new Set([...labels[type()],'membrane','ribosome','cytoplasm',
          ...(type()==='animal'?[]:['wall']),...(['animal','plant','fungus'].includes(type())?['vesicle']:[])])];
        for(const id of ids)body.append(row(name(id),()=>{cell.choose(type());cell.openStructure(id)}));
      }
      body.append(row(mode==='overview'?'Внутрь клетки':'Общий вид',()=>mode==='overview'?depth(1):back(),'bc-go'),
        row('Схема и сравнение клеток',()=>jump('cell',type()),'bc-alt'));
    }
    shortcut=earthShortcut(row(path?'Изучить реакцию в «Земле»':'Исследовать в «Земле»',null,'bc-earth'),type(),path,step,cycleIndex);
    if(shortcut){
      const chevron=svg('svg',{viewBox:'0 0 24 24',width:20,height:20,'aria-hidden':'true'});
      chevron.append(svg('path',{d:'M5 19L19 5M6 5H19V18',fill:'none',stroke:'currentColor','stroke-width':1.7}));
      shortcut.append(chevron);body.append(shortcut);
    }
    panel.replaceChildren(body);
  }
  function render(dir=0){
    el.dataset.model=type();el.dataset.depth=mode;
    typeTabs.forEach((b,i)=>pressed(b,i===index));
    head.firstChild.textContent=path?'Этап 0'+(step+1)+' / 0'+paths()[path][1].length:((index<3?'Эукариоты':'Прокариоты')+'   /   0'+(index+1)+' — 05');
    title.textContent=path?({mitochondrion:'Митохондрия',chloroplast:'Хлоропласт',traffic:'Секреция белка',sugar:'Гликолиз'})[path]:data().name;
    hint.textContent=type()==='archaeon'&&mode==='inside'?'↔ Вращать   ·   Прокрутка к схеме':mode==='overview'?'↔ Сменить клетку   ·   Прокрутка внутрь':'↔ Вращать   ·   Прокрутка по этапам';
    cycleIndex=undefined;sidebar();createLabels();updateLabels();
    scene?.configure(type(),path,current()?.[4],mode==='inside',dir);
    if(!fallback.hidden)schematic();
  }
  function schematic(){
    progress.hidden=true;fallback.hidden=false;canvas.hidden=true;controls.hidden=true;pins.hidden=true;lines.style.display='none';
    const img=node('div','bc-plate');
    if(path)img.append(node('strong','',current()[1]),node('p','',current()[3]));
    else img.append(cell.thumbnail(type()));
    fallback.replaceChildren(img,node('p','','3D недоступно. Открыта учебная схема.'),row('Открыть схему клетки',()=>jump('cell',type())));
  }
  canvas.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Escape'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Escape')back();
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')switchType(e.key==='ArrowLeft'?-1:1);
    else depth(e.key==='ArrowDown'?1:-1);
  });
  render();
  canvas.addEventListener('webglcontextlost',()=>{scene?.activate(false);scene=null;schematic()});
  // The lesson can switch to a diagram while the viewer is downloading.
  // Don't create an invisible WebGL context or queue the cell in that case.
  let loading=false;
  async function mount(){
    loading=true;
    const {microscope}=await import('./biology-scene.js');
    loading=false;
    if(!active)return;
    scene=microscope(canvas,{place,select,switch:switchType,depth,
      busy(pending){
        progress.hidden=!pending;canvas.setAttribute('aria-busy',String(pending));
        if(pending){pins.style.opacity=lines.style.opacity='0'}
      },failure(error){console.warn(error);scene?.activate(false);scene=null;schematic()},atEnd:()=>step===paths()[path][1].length-1});
    scene.activate(active);scene.play(running);scene.configure(type(),path,current()?.[4],mode==='inside');
  }
  return value=>{
    active=value;
    if(scene)scene.activate(active);
    else if(active&&!loading&&fallback.hidden)mount().catch(error=>{console.warn(error);schematic()})
  };
}
