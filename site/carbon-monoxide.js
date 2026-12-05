import {bondConfigurations,bondConfigHelp} from './substance-electrons.js';
import {node,append,button,svg,pairFrame} from './substance-ui.js';

const geometrySource='https://cccbdb.nist.gov/expgeom2x.asp?casno=630080';
const propertiesSource='https://www.cdc.gov/Niosh/npg/npgd0105.html';
const pairs=[
  {id:1,y:106,origins:['C','O']},
  {id:2,y:144,origins:['C','O']},
  {id:3,y:182,origins:['O','O']}
];
const modes=[
  ['structure','Строение','Линейная молекула',
    'Два атома соединены тройной связью. Размерная линия показывает расстояние между ядрами, а не между краями шаров.',
    'Размеры шаров условны. 112,8 пм — равновесная длина связи.'],
  ['dots','Электронные пары','Три общие пары',
    'Всего 10 валентных электронов: три общие пары между атомами и по одной неподелённой паре у C и O.',
    'Точки и крестики различают вклад атомов в схеме. Это не метки электронов в готовой молекуле.'],
  ['lewis','Формула Льюиса','Тройная связь и формальные заряды',
    'Три общие пары и по одной неподелённой паре у каждого атома.',
    'Знаки − у C и + у O — формальные заряды. Молекула в целом нейтральна и не состоит из ионов.'],
  ['orbitals','Электронные конфигурации',...bondConfigHelp,
    'Это схема сопоставления атомных орбиталей, а не диаграмма молекулярных орбиталей CO или последовательность образования связи. Ячейки 1s² не показаны.']
];

function structureDrawing(){
  const drawing=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing co-structure',role:'img',
    'aria-label':'Шаростержневая модель CO. Равновесное расстояние между ядрами 112,8 пикометра.'});
  const defs=svg('defs');
  for(const [id,colors] of [['co-carbon-shade',['#aabacd','#485568','#1e2635']],['co-oxygen-shade',['#ffb9b1','#c94b57','#682839']]]){
    const glow=svg('radialGradient',{id,cx:'34%',cy:'28%',r:'75%'});
    colors.forEach((color,i)=>glow.append(svg('stop',{offset:[0,.54,1][i],'stop-color':color})));
    defs.append(glow);
  }
  drawing.append(defs);
  const xC=123,xO=319,y=116;
  for(const dy of [-13,0,13]){
    drawing.append(svg('line',{x1:xC,y1:y+dy,x2:xO,y2:y+dy,class:'co-rod'}));
    drawing.append(svg('line',{x1:xC,y1:y+dy-1.6,x2:xO,y2:y+dy-1.6,class:'co-rod-glint'}));
  }
  drawing.append(svg('circle',{cx:xC,cy:y,r:51,fill:'url(#co-carbon-shade)',class:'co-sphere co-carbon-sphere'}),
    svg('circle',{cx:xO,cy:y,r:46,fill:'url(#co-oxygen-shade)',class:'co-sphere co-oxygen-sphere'}),
    svg('text',{x:xC,y,class:'co-sphere-label'},'C'),
    svg('text',{x:xO,y,class:'co-sphere-label'},'O'));
  for(const [x,r] of [[xC,51],[xO,46]]){
    drawing.append(svg('line',{x1:x,y1:y+r+7,x2:x,y2:222,class:'co-dimension-guide'}));
  }
  drawing.append(svg('path',{d:`M ${xC} 210 H ${xO} M ${xC+9} 205 l -9 5 9 5 M ${xO-9} 205 l 9 5 -9 5`,class:'co-dimension-line'}),
    svg('text',{x:221,y:242,class:'co-dimension-value'},'112,8 пм'),
    svg('text',{x:221,y:266,class:'co-dimension-label'},'между ядрами'));
  return drawing;
}

function electron(x,y,origin,pair=null){
  const attributes={'data-electron':origin,'aria-hidden':'true',...(pair?{'data-shared':pair}:{})};
  return origin==='C'?svg('path',{...attributes,class:'co-electron-cross',d:`M ${x-4} ${y-4} l 8 8 M ${x+4} ${y-4} l -8 8`}):
    svg('circle',{...attributes,class:'co-electron-dot',cx:x,cy:y,r:4.7});
}

function pairControl(id,label,choose,cls='co-shared-pair'){
  const group=svg('g',{class:cls,role:'button',tabindex:'0','data-pair':id,
    'aria-label':label,'aria-pressed':'false'});
  group.addEventListener('click',()=>choose(id));
  group.addEventListener('keydown',event=>{
    if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(id)}
  });
  return group;
}

function lewisDrawing(dots,choose){
  const drawing=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing co-lewis',role:'group',
    'aria-label':dots?'Электронная схема CO. Крестики обозначают электроны углерода, точки — электроны кислорода.':
      'Схема Льюиса CO. Три черты между углеродом и кислородом и по одной неподелённой паре снаружи.'});
  drawing.append(svg('text',{x:119,y:144,class:'co-atom-letter co-carbon-letter','aria-hidden':'true'},'C'),
    svg('text',{x:323,y:144,class:'co-atom-letter co-oxygen-letter','aria-hidden':'true'},'O'));
  if(!dots){
    drawing.append(svg('text',{x:101,y:104,class:'co-formal-charge','aria-hidden':'true'},'−'),
      svg('text',{x:347,y:104,class:'co-formal-charge','aria-hidden':'true'},'+'));
  }
  for(const [x,origin] of [[65,'C'],[377,'O']]){
    for(const y of [136,152])drawing.append(dots?electron(x,y,origin):svg('circle',{cx:x,cy:y,r:4.4,class:'co-lone-pair','aria-hidden':'true'}));
  }
  for(const {id,y,origins} of pairs){
    const g=pairControl(id,`Общая пара ${id}`,choose);
    g.append(pairFrame(221,y,132,34,'co-pair-target'));
    if(dots)g.append(electron(211,y,origins[0],id),electron(231,y,origins[1],id));
    else{
      g.append(svg('line',{x1:174,y1:y,x2:268,y2:y,class:'co-lewis-line','aria-hidden':'true'}));
      if(id===3)g.append(svg('path',{d:`M 268 ${y} H 174 m 8 -5 -8 5 8 5`,
        class:'co-lewis-arrow','aria-hidden':'true'}));
    }
    drawing.append(g);
  }
  drawing.append(svg('text',{x:221,y:241,class:'co-dimension-label','aria-hidden':'true'},
    dots?'10 валентных электронов':'3 черты = 3 общие пары'));
  return drawing;
}

function pairPreview(id){
  const drawing=svg('svg',{viewBox:'0 0 158 54',class:'co-pair-preview',role:'img','aria-label':`В записи C≡O выделена черта ${id}.`});
  drawing.append(svg('text',{x:29,y:27,class:'co-atom-letter co-carbon-letter'},'C'),
    svg('text',{x:129,y:27,class:'co-atom-letter co-oxygen-letter'},'O'));
  for(const [i,y] of [19,27,35].entries()){
    drawing.append(svg('line',{x1:50,x2:108,y1:y,y2:y,class:'co-lewis-line'+(id===i+1?' is-mapped':'')}));
  }
  return drawing;
}

function configurationDrawing(choose){
  const drawing=svg('svg',{viewBox:'0 0 442 288',class:'bond-drawing co-configuration',role:'group',
    'aria-label':'Электронные конфигурации C и O и сопоставление их валентных орбиталей'});
  const label=(x,y,text,cls='co-config-label')=>svg('text',{x,y,class:cls,'aria-hidden':'true'},text);
  drawing.append(label(32,34,'C   1s² 2s² 2p²','co-config-heading'),
    label(32,269,'O   1s² 2s² 2p⁴','co-config-heading co-oxygen-letter'),
    label(99,60,'2s'),label(224,60,'2p'),label(224,239,'2p'),label(348,239,'2s'));
  function cell(x,y,occupancy){
    return append(svg('g',{class:'co-config-cell','data-electrons':occupancy,'aria-hidden':'true'}),
      svg('rect',{x:x-27,y,width:54,height:45,rx:5}),
      label(x,y+30,occupancy===2?'↑↓':occupancy===1?'↑':'','co-spin'));
  }
  drawing.append(cell(99,67,2),cell(348,179,2));
  for(const [i,x] of [162,224,286].entries()){
    const donor=i===2,id=i+1;
    const label=donor?'Пара 3. Заполненная орбиталь O и пустая орбиталь C':
      `Пара ${id}. По одному электрону на орбиталях C и O`;
    const group=pairControl(id,label,choose,'co-config-pair');
    group.append(svg('rect',{x:x-29,y:113,width:58,height:65,rx:6,class:'co-config-channel','aria-hidden':'true'}),
      cell(x,67,donor?0:1),cell(x,179,donor?2:1));
    group.append(svg('path',{d:donor?`M ${x} 165 V 125 m -6 8 6 -8 6 8`:`M ${x} 125 C ${x-12} 139 ${x+12} 151 ${x} 165`,
      class:donor?'co-orbital-link co-orbital-donor':'co-orbital-link','aria-hidden':'true'}));
    drawing.append(group);
  }
  return drawing;
}

export function carbonMonoxideViews(title,detail,description,note,footer,bondModel){
  let mode='structure',donorArrow=true;
  const structure=structureDrawing();
  const dots=lewisDrawing(true,selectPair),lines=lewisDrawing(false,selectPair);
  const orbitals=configurationDrawing(selectPair);
  const drawings={structure,dots,lewis:lines,orbitals};
  const legend=append(node('div','co-legend small muted'),
    append(node('span'),node('strong','co-cross-mark','×'),document.createTextNode(' — вклад C')),
    append(node('span'),node('strong','co-dot-mark','●'),document.createTextNode(' — вклад O')));
  const preview=node('div','co-pair-readout');
  preview.setAttribute('aria-live','polite');preview.setAttribute('aria-atomic','true');
  const arrowButton=button('Стрелка O → C',()=>{
    donorArrow=!donorArrow;showArrow();
  });
  const arrowTools=append(node('div','bond-options co-arrow-controls'),arrowButton);
  const orbitModels=append(node('div','co-orbitals-panel'),orbitals,bondModel);
  const orbitLegend=append(node('div','co-legend small muted'),
    node('span','bond-sigma-key','σ · вдоль оси'),node('span','bond-pi1-key','π₁ · сбоку'),node('span','bond-pi2-key','π₂ · поперёк π₁'));
  const orbitalNote=append(node('div','co-pairs-info'),orbitLegend,
    node('p','small muted','Две π-связи перпендикулярны друг другу. Поверхности условны, это не карта электронной плотности.'));
  const config=bondConfigurations('co',{extra:append(node('div'),orbitModels,orbitalNote),onPair:selectPair});
  const orbitPanel=config.panel;
  function showArrow(){
    lines.classList.toggle('has-donor-arrow',donorArrow);
    arrowButton.setAttribute('aria-pressed',String(donorArrow));
  }
  const notes=append(node('div','co-pairs-info'),legend,arrowTools,preview);

  function selectPair(id){
    config.setPair(id);
    for(const diagram of [dots,lines,orbitals]){
      for(const row of diagram.querySelectorAll('[data-pair]'))row.setAttribute('aria-pressed',String(Number(row.dataset.pair)===id));
    }
    preview.replaceChildren(...(id?[
      pairPreview(id),
      node('p','muted small',id===3?'В этой записи оба электрона пары вносит O. Стрелка указывает вклад пары, а не движение электронов.':
        'C и O дают по одному электрону.')
    ]:[node('p','muted small',mode==='lewis'?'Стрелка показывает вклад пары от O.':'Выбери пару, чтобы увидеть её на схеме Льюиса.')]));
  }
  const properties=node('p','small muted co-properties','CO — бесцветный газ без запаха. Он горюч и токсичен.');
  const views=node('div','bond-options co-views substance-mode-tabs');
  views.setAttribute('role','group');views.setAttribute('aria-label','Виды модели CO');
  const viewButtons=modes.map(([id,label])=>[id,button(label,()=>choose(id))]);
  views.append(...viewButtons.map(([,control])=>control));
  function choose(next){
    mode=next;
    const geometry=mode==='structure';
    for(const [id,control] of viewButtons)control.setAttribute('aria-pressed',String(id===mode));
    for(const [id,drawing] of Object.entries(drawings))if(id!=='orbitals')drawing.toggleAttribute('hidden',id!==mode);
    orbitPanel.hidden=mode!=='orbitals';
    legend.hidden=mode!=='dots';arrowTools.hidden=mode!=='lewis';
    notes.hidden=geometry||mode==='orbitals';properties.hidden=!geometry;
    const [, ,heading,text,caption]=modes.find(([id])=>id===mode);
    title.textContent=heading;description.textContent=text;note.textContent=caption;
    selectPair(Number(dots.querySelector('[aria-pressed=true]')?.dataset.pair??0));
    if(mode==='lewis')showArrow();
  }
  for(const [label,url] of [['Длина связи · NIST',geometrySource],['Свойства · NIOSH',propertiesSource]]){
    const source=node('a','',label);source.href=url;source.target='_blank';source.rel='noopener';
    footer.append(document.createTextNode(' · '),source);
  }
  detail.append(properties,notes);
  selectPair(0);choose('structure');
  return append(node('div','substance-views co-model'),views,structure,dots,lines,orbitPanel);
}
