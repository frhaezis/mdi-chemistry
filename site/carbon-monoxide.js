import {node,append,button,svg} from './substance-ui.js';

const geometrySource='https://cccbdb.nist.gov/expgeom2x.asp?casno=630080';
const propertiesSource='https://www.cdc.gov/Niosh/npg/npgd0105.html';
const pairs=[
  {id:1,y:106,origins:['C','O']},
  {id:2,y:144,origins:['C','O']},
  {id:3,y:182,origins:['O','O']}
];
const typeText={
  structure:'Два атома соединены тройной связью. Размерная линия показывает расстояние между ядрами, а не между краями шаров.',
  pairs:'Всего 10 валентных электронов: три общие пары между атомами и по одной неподелённой паре у C и O.'
};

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
    const g=svg('g',{class:'co-shared-pair',role:'button',tabindex:'0','data-pair':id,
      'aria-label':`Общая пара ${id}`,'aria-pressed':'false'});
    g.append(svg('rect',{x:155,y:y-17,width:132,height:34,rx:9,class:'co-pair-target'}));
    if(dots)g.append(electron(211,y,origins[0],id),electron(231,y,origins[1],id));
    else g.append(svg('line',{x1:174,y1:y,x2:268,y2:y,class:'co-lewis-line','aria-hidden':'true'}));
    g.addEventListener('click',()=>choose(id));
    g.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(id)}
    });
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

function atomicOrbitals(symbol,configuration,boxes){
  const diagram=append(node('div','co-orbitals'),node('strong','',symbol),node('span','',configuration));
  const arrows=append(node('div','co-orbital-boxes'),...boxes.map(text=>node('span','',text)));
  arrows.setAttribute('aria-hidden','true');
  return append(diagram,arrows,node('p','muted small','2s слева, три орбитали 2p справа'));
}

export function carbonMonoxideViews(title,detail,description,note,footer){
  let mode='structure',format='dots',selected=0;
  const structure=structureDrawing();
  const dots=lewisDrawing(true,selectPair),lines=lewisDrawing(false,selectPair);
  const formats=append(node('div','bond-options co-formats'));
  formats.setAttribute('role','group');formats.setAttribute('aria-label','Вид электронной схемы');
  const dotButton=button('Точки и крестики',()=>setFormat('dots'));
  const lineButton=button('Схема Льюиса',()=>setFormat('lines'));
  formats.append(dotButton,lineButton);
  const legends=append(node('div','co-legend small muted'),
    append(node('span'),node('strong','co-cross-mark','×'),document.createTextNode(' — электрон C')),
    append(node('span'),node('strong','co-dot-mark','●'),document.createTextNode(' — электрон O')));
  const preview=node('div','co-pair-readout');
  preview.setAttribute('aria-live','polite');preview.setAttribute('aria-atomic','true');
  const explanation=append(node('details','co-explanation'),node('summary','','Как получаются три пары?'),
    node('p','muted small','В школьной схеме у двух общих пар по одному электрону от каждого атома. Третья пара условно отнесена к кислороду. Он выступает донором пары, а углерод — акцептором.'),
    append(node('p','co-donor-note'),node('strong','','O → C'),document.createTextNode(' · условная запись донорно-акцепторной связи')),
    node('p','muted small','Стрелка не означает, что электроны летят от O к C. По готовой молекуле нельзя выделить одну черту как особую связь.'),
    node('p','muted small','Валентные орбитали изолированных атомов до образования связи:'),
    append(node('div','co-orbital-pair'),
      atomicOrbitals('C','2s² 2p²',['↑↓','↑','↑','']),
      atomicOrbitals('O','2s² 2p⁴',['↑↓','↑↓','↑','↑'])));
  const notes=append(node('div','co-pairs-info'),legends,preview,explanation);

  function selectPair(id){
    selected=id;
    for(const diagram of [dots,lines]){
      for(const row of diagram.querySelectorAll('.co-shared-pair'))row.setAttribute('aria-pressed',String(Number(row.dataset.pair)===id));
    }
    preview.replaceChildren(...(selected?[
      node('p','small','Пара '+id+' соответствует выделенной черте.'),
      pairPreview(id),
      node('p','muted small',id===3?'В учебной записи оба электрона этой пары помечены как электроны O.':'В учебной записи в этой паре по одному электрону от C и O.')
    ]:[node('p','muted small','Нажми на общую пару или на черту между C и O.')]));
  }
  function showDrawing(drawing,show){drawing.style.display=show?'':'none'}
  function setFormat(next){
    format=next;
    const showDots=format==='dots';
    dotButton.setAttribute('aria-pressed',String(showDots));
    lineButton.setAttribute('aria-pressed',String(!showDots));
    showDrawing(dots,showDots);showDrawing(lines,!showDots);
    legends.hidden=!showDots;
    note.textContent=showDots?
      'Точки и крестики различают исходный вклад атомов в учебной схеме. Это не метки реальных электронов в готовой молекуле.':
      'Знаки − у C и + у O — формальные заряды в схеме Льюиса. Молекула в целом нейтральна и не состоит из ионов.';
  }
  const properties=node('p','small muted co-properties','CO — бесцветный газ без запаха. Он горюч и токсичен.');
  const structureButton=button('Строение',()=>choose('structure'));
  const pairButton=button('Электронные пары',()=>choose('pairs'));
  const views=append(node('div','bond-options co-views'),structureButton,pairButton);
  views.setAttribute('role','group');views.setAttribute('aria-label','Виды модели CO');
  const electronPanel=append(node('div','co-electron-panel'),formats,dots,lines);
  function choose(next){
    mode=next;
    const geometry=mode==='structure';
    structureButton.setAttribute('aria-pressed',String(geometry));
    pairButton.setAttribute('aria-pressed',String(!geometry));
    showDrawing(structure,geometry);
    electronPanel.hidden=geometry;notes.hidden=geometry;properties.hidden=!geometry;
    title.textContent=geometry?'Линейная молекула':'Как устроена тройная связь';
    description.textContent=typeText[mode];
    if(geometry)note.textContent='Размеры шаров условны. 112,8 пм — равновесная длина связи.';
    else setFormat(format);
  }
  for(const [label,url] of [['Длина связи · NIST',geometrySource],['Свойства · NIOSH',propertiesSource]]){
    const source=node('a','',label);source.href=url;source.target='_blank';source.rel='noopener';
    footer.append(document.createTextNode(' · '),source);
  }
  detail.append(properties,notes);
  selectPair(0);choose('structure');
  return append(node('div','substance-views co-model'),views,structure,electronPanel);
}
