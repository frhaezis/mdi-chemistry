import {couplingLab} from './biology-coupling.js';
import {plates,stagePoint} from './biology-cutaways.js';
import {append,node,p,svg,action,pressed,controls,link} from './explorer-ui.js';
import {energyFigure} from './biology-energy-diagrams.js';
import {bioHistory} from './biology-history.js';

const route=['glycolysis','pyruvate','krebs','chain','gradient','synthase'];
const colors={carbon:'#a3deb4',electron:'#a3deff',proton:'#ffbd88',atp:'#ffd892'};
const positions={
  animal:{cyto:[229,273],site:[193,194],edge:[183,191]},
  ...Object.fromEntries(Object.entries(plates).map(([type,plate])=>{
    const [cyto,site,edge]=plate.energy.map(point=>stagePoint(type,point));
    return [type,{cyto,site,edge}];
  }))
};
const names={glycolysis:'Гликолиз',pyruvate:'Окисление пирувата',krebs:'Цикл Кребса',chain:'Перенос электронов',gradient:'Протонный градиент',synthase:'Синтез АТФ',ferment:'Регенерация НАД⁺'};
const questions={
  glycolysis:['Что сразу уменьшится при остановке расщепления глюкозы?','Приток пирувата из глюкозы','Число атомов в молекуле кислорода','Пируват — продукт этого этапа. Уже имеющийся запас не обязан исчезнуть мгновенно.'],
  pyruvate:['Какой поток снизится при блокировке превращения пирувата?','Образование пирувата из глюкозы на предшествующем этапе','Поступление ацетильных групп из пирувата в цикл','Окисление пирувата даёт ацетил-КоА. Альтернативные источники ацетильных групп здесь не показаны.'],
  krebs:['Что случится, если цикл перестанет восстанавливать четырёхуглеродный акцептор?','Затруднится включение следующей ацетильной группы','Ускорится расщепление каждой глюкозы в цитозоле','Для нового оборота нужен оксалоацетат. Присоединение ацетила к нему начинает следующий цикл.'],
  chain:['Чего перестанет образовываться на конце этой цепи при отсутствии O₂?','Глюкозы','Воды из кислорода','В аэробном варианте кислород принимает электроны и вместе с протонами образует воду.'],
  gradient:['Мембрана стала свободно пропускать H⁺. Что произойдёт при прочих равных?','Уменьшится энергия градиента для синтеза АТФ','АТФ-синтаза получит больше энергии от перепада','Если протоны возвращаются в обход АТФ-синтазы, перепад рассеивается.'],
  synthase:['Что напрямую уменьшится при остановке АТФ-синтазы?','Количество углерода в глюкозе','Синтез АТФ за счёт потока ионов','Остановится образование АТФ именно этим механизмом. Субстратное фосфорилирование — отдельный процесс.'],
  ferment:['Что прежде всего возвращает брожение для продолжения гликолиза?','НАД⁺','Молекулярный кислород','НАДН отдаёт электроны органическому соединению. Освободившийся НАД⁺ снова может принять электроны при гликолизе.']
};
const correct={glycolysis:0,pyruvate:1,krebs:0,chain:1,gradient:0,synthase:1,ferment:0};
function content(type,key){
  const arch=type==='archaeon',prok=arch||type==='bacterium',alcohol=type==='plant'||type==='fungus';
  const site=prok?'Цитозоль':'Матрикс митохондрии',edge=prok?'Клеточная мембрана':'Внутренняя мембрана митохондрии';
  const info={
    glycolysis:['Цитозоль',arch?'У аэробных архей встречаются варианты пути Энтнера — Дудорова. Здесь показан углеродный баланс расщепления глюкозы до двух пируватов. Баланс АТФ и тип переносчика зависят от варианта пути.':'Одна глюкоза превращается в два пирувата. На подготовку расходуются 2 АТФ, на последующих реакциях образуются 4 АТФ и 2 НАДН. Чистый выход — 2 АТФ. Кислород в сам гликолиз не вступает.'],
    pyruvate:[site,arch?'Ацетильный остаток пирувата переходит к коферменту A, один атом углерода покидает клеточный обмен в составе CO₂. Электроны могут переходить на ферредоксин.':'Из трёх атомов углерода пирувата один уходит в CO₂, два остаются в ацетил-КоА. НАД⁺ принимает электроны и превращается в НАДН. На одну глюкозу этот переход происходит дважды.'],
    krebs:[site,'Двухуглеродная ацетильная группа соединяется с четырёхуглеродным оксалоацетатом. В сумме за оборот высвобождаются два CO₂ и восстанавливаются переносчики электронов. Оксалоацетат образуется снова.'+(arch?' Здесь представлен аэробный вариант полного цикла.':' В классическом цикле за оборот образуются 3 НАДН, один восстановленный ФАД и одна молекула ГТФ или АТФ; углерод выделяемого CO₂ не обязательно из только что вошедшего ацетила.')],
    chain:[edge,'Электроны восстановленных переносчиков проходят через дыхательную цепь к кислороду. Выделившаяся энергия обеспечивает перенос протонов через мембрану. Конечный акцептор O₂ превращается в воду; изображены функциональные звенья, состав комплексов у разных организмов различается.'],
    gradient:[edge,prok?'По внешнюю сторону мембраны накапливаются протоны. Разность концентраций и электрических потенциалов образует электрохимический градиент. Мембрана отделяет эту сторону от цитозоля.':'Протоны переносятся из матрикса в межмембранное пространство. Возникает электрохимический градиент — сочетание разности концентраций и электрических потенциалов. Градиент создаётся уже во время переноса электронов.'],
    synthase:[edge,'Протоны возвращаются через АТФ-синтазу '+(prok?'в цитозоль':'в матрикс')+'. Ионный поток вращает части комплекса и меняет форму его каталитических участков. Из АДФ и неорганического фосфата (Фн) образуется АТФ. Выход зависит от условий и устройства клетки.'],
    ferment:['Цитозоль',alcohol?'При спиртовом брожении пируват отдаёт CO₂, а образовавшийся ацетальдегид получает электроны НАДН и превращается в этанол. НАД⁺ возвращается в гликолиз. Чистый выход на глюкозу — 2 АТФ от гликолиза.':'В показанной животной клетке пируват получает электроны от НАДН и превращается в лактат. НАД⁺ может снова работать в гликолизе. Эта реакция не добавляет АТФ сверх двух, полученных в гликолизе.']
  }[key];
  return {place:info[0],description:info[1],label:arch&&key==='glycolysis'?'Расщепление глюкозы':names[key],prok,arch,alcohol};
}
function question(key){
  const [prompt,a,b,why]=questions[key],feedback=p('');feedback.setAttribute('role','status');
  const box=append(node('details','bio-energy-quiz'),node('summary','','Предскажи результат'),p(prompt));
  box.append(controls('Ответ на вопрос',...[a,b].map((answer,index)=>action(answer,()=>{feedback.textContent=(index===correct[key]?'Верно. ':'Проверь ещё раз. ')+why;}))),feedback);return box;
}
export function cellEnergy(){
  const layer=svg('g',{class:'bio-energy-layer','pointer-events':'none','aria-hidden':'true',visibility:'hidden'});
  const trace=svg('path',{fill:'none',stroke:'#c4ebe2','stroke-width':1.4,'stroke-dasharray':'3 5'});
  const halo=svg('ellipse',{rx:25,ry:17,fill:'#152e31','fill-opacity':.38,stroke:'#e9d596','stroke-width':1.8});
  const particles=Array.from({length:3},()=>svg('circle',{r:3.8,stroke:'#112c30','stroke-width':1}));
  layer.append(trace,halo,...particles);
  const title=node('h3'),place=node('p','bio-delivery-place'),desc=p(''),slot=node('div','bio-energy-art'),test=node('div'),detail=node('div','bio-energy-step');
  detail.append(place,title,desc,test);
  const nav=controls('Этапы энергетического обмена'),modes=controls('Режим обмена'),scope=p('');
  const range=node('input');range.type='range';range.min='0';range.max='100';range.value='50';range.setAttribute('aria-label','Положение внутри этапа');
  const status=node('span','bio-delivery-progress'),play=action('Запустить цикл',()=>running?pause():start());
  const back=action('←',()=>pick(index-1)),ahead=action('→',()=>pick(index+1));
  back.setAttribute('aria-label','Предыдущий этап');ahead.setAttribute('aria-label','Следующий этап');
  const restart=action('С начала',()=>{pick(0);position(0)});
  const move=controls('Воспроизведение энергетического обмена',back,play,ahead,restart,range,status);
  const panel=append(node('section','bio-energy-panel'),modes,scope,nav,append(node('div','bio-energy-zoom'),slot,detail),move,
    append(node('div','bio-energy-foot'),bioHistory(()=>{pause();return type==='archaeon'&&index<2?'archaea':keys[index]}),link('OpenStax · Клеточное дыхание','https://openstax.org/books/biology-2e/pages/7-introduction')));
  panel.hidden=true;let type='animal',mode='respire',index=0,running=false,frame=0,last=null,phase=.5,figure,keys=route,from,to;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const standard=Array.from(panel.children).slice(3);
  const saved=new Map(),experiments=new Map(),lastMode=new Map();
  function remember(){
    if(!figure)return;
    saved.set(type+'/'+mode,{index,phase,lab:!!experiment});
    lastMode.set(type,mode);
  }
  let experiment=null;
  function switchExperiment(enabled){
    pause();
    experiment?.box.remove();experiment=null;
    for(const part of standard)part.hidden=enabled;
    if(enabled){
      if(!experiments.has(type))experiments.set(type,couplingLab(content(type,'chain').prok));
      experiment=experiments.get(type);
      panel.append(experiment.box);
    }
    pressed(tryIt,enabled);
    tryIt.textContent=enabled?'Вернуться к этапу':'Опыт с мембраной';
  }
  const tryIt=action('Опыт с мембраной',()=>switchExperiment(!experiment));
  function pause(){experiment?.stop();running=false;cancelAnimationFrame(frame);last=null;play.textContent='Запустить цикл';pressed(play,false);}
  function position(v){
    phase=Math.min(1,Math.max(0,v));range.value=String(Math.round(100*phase));figure?.show(phase);
    for(const [i,dot] of particles.entries()){
      const f=(phase+i/3)%1;
      dot.setAttribute('cx',from[0]+(to[0]-from[0])*f);
      dot.setAttribute('cy',from[1]+(to[1]-from[1])*f+1.6*Math.sin(f*2*Math.PI));
    }
  }
  function show(){
    const key=keys[index],info=content(type,key),pos=positions[type];
    const site=key==='glycolysis'||key==='ferment'?pos.cyto:key==='pyruvate'||key==='krebs'?pos.site:pos.edge;
    const offsets=key==='gradient'?[[0,9],[0,-9]]:key==='synthase'?[[0,-9],[0,9]]:[[-14,3],[14,-3]];
    [from,to]=offsets.map(([x,y])=>[site[0]+x,site[1]+y]);
    if(key==='pyruvate'&&!info.prok){from=pos.cyto;to=pos.site;}
    halo.setAttribute('cx',site[0]);halo.setAttribute('cy',site[1]);
    trace.setAttribute('d','M'+from.join(' ')+' L'+to.join(' '));
    particles.forEach(dot=>dot.setAttribute('fill',key==='chain'?colors.electron:key==='gradient'||key==='synthase'?colors.proton:colors.carbon));
    title.textContent=info.label;place.textContent=info.place;desc.textContent=info.description;
    figure=energyFigure(key,info);slot.replaceChildren(figure.picture);
    const check=question(key);check.addEventListener('toggle',()=>{if(check.open)pause()});test.replaceChildren(check);status.textContent=(index+1)+' / '+keys.length;
    Array.from(nav.children).forEach((b,i)=>pressed(b,i===index));
    back.disabled=index===0;ahead.disabled=index===keys.length-1;position(phase);
  }
  function pick(i){switchExperiment(false);index=Math.max(0,Math.min(keys.length-1,i));phase=.5;show();}
  function start(){
    if(running)return;running=true;last=null;play.textContent='Пауза';pressed(play,true);
    let elapsed=phase*6500;
    function tick(now){
      if(!running)return;
      if(last!==null)elapsed+=Math.min(now-last,100);last=now;
      if(elapsed>=6500){elapsed=0;index=(index+1)%keys.length;phase=reduced.matches?.5:0;show();}
      if(!reduced.matches)position(elapsed/6500);
      frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  range.oninput=()=>{pause();position(Number(range.value)/100);};
  function configure(selected,restoring=false){
    if(!restoring)remember();
    pause();mode=selected;
    const memory=saved.get(type+'/'+mode);
    const info=content(type,'glycolysis');
    keys=mode==='ferment'?['glycolysis','ferment']:route;
    scope.textContent=info.arch?'Пример аэробной археи с дыхательной цепью на клеточной мембране. Археи различаются путями расщепления сахаров, ионными градиентами и акцепторами электронов.':
      info.prok?'Пример аэробного дыхания бактерии. Цикл идёт в цитозоле, дыхательная цепь расположена на клеточной мембране.':
      type==='plant'?'Модель растительной клетки. Митохондрии дышат и в клетках с хлоропластами. При нехватке кислорода возможен переход к спиртовому брожению.':
      type==='fungus'?'Пример дрожжевой клетки, способной и дышать, и осуществлять спиртовое брожение.':'Модель животной клетки. Можно сопоставить кислородное дыхание с восстановлением пирувата до лактата.';
    const resp=action('Аэробное дыхание',()=>configure('respire'));pressed(resp,mode==='respire');modes.replaceChildren(resp);
    if(!info.prok){
      const ferment=action(type==='animal'?'Лактатный путь':'Спиртовое брожение',()=>configure('ferment'));pressed(ferment,mode==='ferment');modes.append(ferment);
    }
    if(mode==='respire')modes.append(tryIt);
    nav.replaceChildren(...keys.map((key,i)=>action(content(type,key).label,()=>pick(i))));pick(memory?.index??0);
    if(memory)position(memory.phase);
    if(memory?.lab)switchExperiment(true);
  }
  return {panel,layer,pause,current:()=>({key:keys[index],title:content(type,keys[index]).label}),open(t){type=t;panel.hidden=false;layer.setAttribute('visibility','visible');configure(lastMode.get(t)??'respire',true);},close(){if(!panel.hidden)remember();pause();panel.hidden=true;layer.setAttribute('visibility','hidden');}};
}
