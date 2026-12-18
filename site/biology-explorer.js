import {createStudio} from './biology-studio.js';
import {inheritance} from './biology-inheritance.js';
import {bioHistory} from './biology-history.js';

import {append,node,p,svg,text,canvas,hot,action,pressed,controls,choices,readout,link,explorerDialog,stepper} from './explorer-ui.js';
import {cellTypes,evolutionNodes,structures,biologySources} from './data/biology-atlas.js';
import {processes,molecules,cellCycle} from './data/biology-processes.js';
import {organelle,createCellLab,cellThumbnail,structurePoint} from './biology-cell.js';
import {molecularPicture,cyclePicture} from './biology-diagrams.js';

const sections=[['studio','Клетка в 3D'],['cell','Схемы'],['evolution','Эволюция жизни'],['molecule','Молекулярная биология'],['genetics','Генетика'],['cycle','Клеточный цикл'],['oge','Курс ОГЭ']];
const nodes=new Map(evolutionNodes.map(row=>[row[0],row]));
const groups=[['all','Всё древо'],['origin','Ранние линии'],['symbiosis','Эндосимбиоз'],['eukaryotes','Эукариоты']];
const groupNodes={origin:['fuca','luca','bacteria','archaea','host','cyano'],symbiosis:['host','bacteria','mito','euk','cyano','plastid','plants'],eukaryotes:['euk','other','fungi','animals','plastid','plants']};
const evolutionLayout={
  fuca:[100,240],luca:[274,240],bacteria:[478,99],archaea:[478,222],host:[478,353],mito:[665,353],euk:[828,353],
  cyano:[665,99],plastid:[1018,119],other:[1018,281],fungi:[1165,416],animals:[1165,518],plants:[1165,119]
};

function renderEvolution(holder,state,dialog,jump,structuresOpen){
  const show=id=>{
    state.selected=id;mark();
    const [,title,kicker,description,type,part]=nodes.get(id);
    dialog.open({title,kicker,content(){
      const items=[p(description),bioHistory(()=>id)];
      if(type){
        const thumb=cellThumbnail(type);
        const ids=['membrane',type==='plant'?'chloroplast':type==='animal'||type==='fungus'?'mitochondrion':'nucleoid',type==='plant'||type==='fungus'?'wall':'ribosome'];
        const highlights=svg('g');thumb.append(highlights);
        for(const [i,s] of ids.entries()){
          const b=hot(svg('g',{'data-mini-structure':s}),structures[s][0],()=>structuresOpen(s,type));
          const [x,y]=structurePoint(type,s);
          b.append(svg('circle',{cx:x,cy:y,r:19,fill:'#143c33',stroke:'#c3efb2','stroke-width':3}),text(x,y+5,String(i+1),'ex-mini-num'));
          highlights.append(b);
        }
        items.push(thumb,controls('Структуры на схеме',...ids.map((s,i)=>action((i+1)+' · '+structures[s][0],()=>structuresOpen(s,type)))),
          action('Открыть в лаборатории →',()=>{jump('cell',type,dialog.suspend())}));
      }
      if(part&&!type)items.push(action('Рассмотреть: '+structures[part][0],()=>structuresOpen(part,part==='chloroplast'?'plant':'animal')));
      if(id==='luca')items.push(controls('Связанные линии',action('Бактерии →',()=>show('bacteria')),action('Археи →',()=>show('archaea'))));
      if(id==='mito')items.push(action('К ранним эукариотам →',()=>show('euk')));
      if(id==='plastid')items.push(action('К растительной клетке →',()=>show('plants')));
      items.push(link(...biologySources[['mito','euk','plastid','host','cyano'].includes(id)?'endo':'evolution']));
      return items;
    }});
  };
  const art=canvas('0 0 1256 560','Древо эволюции клеточной жизни','bio-tree-art');
  const controlsRow=controls('Группы эволюционного древа');
  const links=[],chips=[];
  function edge(a,b,kind='',bend){
    const [x,y]=evolutionLayout[a],[end,v]=evolutionLayout[b];
    const start=x+57,stop=end-60,mid=bend??(start+stop)/2;
    const d='M'+start+' '+y+' H'+(mid-9)+' Q'+mid+' '+y+' '+mid+' '+(y+Math.sign(v-y)*Math.min(9,Math.abs(v-y)))+
      ' V'+(v-Math.sign(v-y)*Math.min(9,Math.abs(v-y)))+' Q'+mid+' '+v+' '+(mid+9)+' '+v+' H'+stop;
    const path=svg('path',{d,fill:'none',class:'bio-line '+kind});links.push([a,b,path]);art.append(path);
  }
  function branch(a,b,d,kind=''){
    const path=svg('path',{d,fill:'none',class:'bio-line '+kind});links.push([a,b,path]);art.append(path);
  }
  edge('fuca','luca','is-hypothesis');
  edge('luca','bacteria','',362);edge('luca','archaea','',365);branch('luca','host','M365 222 H390 V353 H418');
  branch('bacteria','cyano','M399 99 V39 Q399 33 405 33 H665 V61');
  branch('bacteria','mito','M399 99 V296 Q399 305 408 305 H571 Q580 305 580 314 V345 Q580 353 588 353 H605','is-endo');
  edge('host','mito');
  edge('mito','euk');edge('euk','plastid','',918);
  branch('cyano','plastid','M665 33 H893 Q902 33 902 42 V110 Q902 119 911 119 H958','is-endo');
  const ancestry=text(561,24,'ДРЕВНЯЯ БАКТЕРИАЛЬНАЯ ЛИНИЯ','bio-node-title');
  ancestry.setAttribute('text-anchor','middle');art.append(ancestry);
  edge('euk','other','',923);edge('euk','fungi','',927);edge('euk','animals','',927);edge('plastid','plants');
  const visuals=[];
  for(const [id,title,kicker,,type] of evolutionNodes){
    const [x,y]=evolutionLayout[id],n=svg('g',{transform:'translate('+x+' '+y+')',class:'bio-tree-node','data-lineage':id});
    n.append(svg('rect',{x:-62,y:-37,width:124,height:74,rx:11,class:'bio-node-face'}));
    if(type){
      const miniature=cellThumbnail(type);
      miniature.setAttribute('x','-39');miniature.setAttribute('y','-30');miniature.setAttribute('width','78');miniature.setAttribute('height','39');
      miniature.removeAttribute('role');miniature.removeAttribute('aria-label');miniature.setAttribute('aria-hidden','true');
      miniature.setAttribute('class','bio-tree-icon');n.append(miniature);
    }else if(['mito','plastid','euk'].includes(id)){
      const sample=organelle({mito:'mitochondrion',plastid:'chloroplast',euk:'nucleus'}[id]);
      sample.setAttribute('transform','translate(0 -11) scale('+(id==='euk'?.68:1.04)+')');
      n.append(sample);
    }else{
      n.append(svg('circle',{cx:0,cy:-12,r:12,fill:'none',stroke:'#dbce86','stroke-width':1.7,'stroke-dasharray':id==='fuca'?'2 3':'none'}));
      n.append(svg('circle',{cx:0,cy:-12,r:3.5,fill:'#dbce86'}));
    }
    const label=text(0,23,title,'bio-node-title');label.setAttribute('text-anchor','middle');n.append(label);
    art.append(hot(n,title,()=>show(id)));visuals.push([id,n]);
    const b=action(title,()=>show(id));b.title=kicker;chips.push([id,b]);
  }
  // Preserve the actual nodes and keyboard targets on rotation. Only their layout changes.
  const portrait={
    fuca:[84,48],luca:[276,48],bacteria:[84,181],archaea:[276,181],
    cyano:[84,302],host:[276,302],mito:[276,412],euk:[180,516],
    plastid:[84,631],other:[276,631],plants:[64,769],fungi:[180,769],animals:[296,769]
  };
  const branchPaths={
    'fuca-luca':'M150 48 H210',
    'luca-bacteria':'M276 85 V100 H84 V144',
    'luca-archaea':'M276 85 V144',
    'luca-host':'M276 114 H180 V302 H204',
    'bacteria-cyano':'M84 124 H12 V302 H24',
    'bacteria-mito':'M12 247 H169 V412 H210',
    'host-mito':'M276 339 V375',
    'mito-euk':'M276 449 V464 H180 V479',
    'euk-plastid':'M180 553 V572 H84 V594',
    'cyano-plastid':'M84 339 V544 Q84 556 72 556 H61 V594',
    'euk-other':'M180 553 V572 H276 V594',
    'euk-fungi':'M180 553 V732',
    'euk-animals':'M180 687 H296 V732',
    'plastid-plants':'M84 668 V702 H64 V732'
  };
  const desktopPaths=links.map(([,,path])=>path.getAttribute('d'));
  const compact=matchMedia('(max-width:760px)');
  function layout(){
    const vertical=compact.matches;
    art.classList.toggle('bio-tree-portrait',vertical);
    art.setAttribute('viewBox',vertical?'0 0 360 820':'0 0 1256 560');
    ancestry.setAttribute('visibility',vertical?'hidden':'visible');
    links.forEach(([a,b,path],i)=>path.setAttribute('d',vertical?branchPaths[a+'-'+b]:desktopPaths[i]));
    for(const [id,n] of visuals){
      const xy=(vertical?portrait:evolutionLayout)[id];
      n.setAttribute('transform','translate('+xy.join(' ')+')');
      const width=vertical?(['plants','animals','fungi'].includes(id)?108:['euk','other'].includes(id)?162:138):124;
      const rect=n.firstElementChild;
      rect.setAttribute('x',-width/2);rect.setAttribute('width',width);
    }
  }
  compact.addEventListener('change',layout);layout();
  const groupButtons=groups.map(([id,label])=>{
    const b=action(label,()=>{state.group=id;mark()});controlsRow.append(b);return [id,b];
  });
  const selectedNote=node('aside','ex-readout bio-selection-note');
  function mark(){
    const keep=groupNodes[state.group];
    for(const [id,b] of groupButtons)pressed(b,id===state.group);
    for(const [id,item] of [...visuals,...chips]){
      item.classList.toggle('is-dim',Boolean(keep&&!keep.includes(id)));item.classList.toggle('is-chosen',id===state.selected);pressed(item,id===state.selected);
    }
    for(const [a,b,n] of links)n.classList.toggle('is-dim',Boolean(keep&&(!keep.includes(a)||!keep.includes(b))));
    const row=nodes.get(state.selected);
    selectedNote.replaceChildren(node('p','ex-kicker',row?.[2]??'КАК ЧИТАТЬ ДРЕВО'),
      node('h3','',row?.[1]??'Не лестница, а ветви'),p(row?.[3]??'Выбери узел. В карточке можно открыть клетку, структуру или отдельное эволюционное событие.'));
  }
  holder.replaceChildren(controlsRow,append(node('div','ex-pan bio-tree-pan'),art),
    append(node('div','ex-legend'),node('span','bio-key','Ветвление линий'),node('span','bio-key is-endo','Эндосимбиоз'),node('span','bio-key is-hypothesis','Гипотетическая связь')),
    append(node('details','bio-tree-index'),node('summary','','Указатель ветвей'),controls('Узлы древа',...chips.map(([,b])=>b))),selectedNote,bioHistory(()=>state.selected??(state.group==='symbiosis'?'symbiosis':'tree')),
    p('Упрощённое древо. Длина линии не обозначает время. Современные ветви не показаны как прямые предки друг друга.'));
  mark();
}

function molecularLab(holder,dialog){
  let process='replication',i=0,highlight=null;
  const notes=node('div','ex-side-stack'),view=node('div','ex-visual'),caption=node('div','ex-panel'),phases=node('div','ex-steps');
  const playback=stepper(()=>i,v=>{i=v;highlight=null},()=>processes[process].steps.length,show);
  const proof=inheritance(playback.stop);
  function open(id){
    highlight=id;syncHighlight();
    dialog.open({title:molecules[id][0],kicker:processes[process].title.toUpperCase(),content:()=>[p(molecules[id][1]),bioHistory(()=>[id,process]),link(...biologySources[process==='folding'?'folding':process==='replication'?'dna':'expression'])]});
  }
  function syncHighlight(){
    for(const x of holder.querySelectorAll('[data-molecular-entity],[data-entity-choice]')){
      const on=(x.dataset.molecularEntity??x.dataset.entityChoice)===highlight;
      x.classList.toggle('is-chosen',on);pressed(x,on);
    }
  }
  const selectors=node('div','ex-flow');
  function select(key){
    playback.stop();process=key;i=0;highlight=null;show();
  }
  const cards={
    replication:['01','ДНК','↻ Копирование'],
    transcription:['02','РНК','↓ Транскрипция'],
    processing:['03','Зрелая РНК','↓ Процессинг'],
    translation:['04','Полипептид','↓ Трансляция'],
    folding:['05','Белок','↓ Сворачивание']
  };
  Object.entries(cards).forEach(([key,[n,title,label]])=>{
    const b=action('',()=>select(key));b.dataset.process=key;
    b.setAttribute('aria-label',processes[key].title);
    b.append(node('span','ex-kicker',n+' · '+label),node('strong','',title));
    selectors.append(b);
  });
  function show(){
    proof.hidden=process!=='replication';
    const current=processes[process],step=current.steps[i];
    for(const b of selectors.children)pressed(b,b.dataset.process===process);
    view.replaceChildren(molecularPicture(process,i,highlight,open),p('Схема событий. Формы и расстояния условны, время между шагами не в масштабе.'));
    caption.replaceChildren(node('p','ex-kicker',current.transition),node('h3','',current.title),p(current.summary));
    const status=readout('ШАГ '+(i+1)+' ИЗ '+current.steps.length,step[0],step[1]);status.setAttribute('aria-live','polite');
    notes.replaceChildren(status,controls('Участники шага',...step[2].map(key=>{
      const b=action(molecules[key][0],()=>open(key));b.dataset.entityChoice=key;return b;
    })));
    phases.replaceChildren(...current.steps.map(([title],index)=>{
      const b=action((index+1)+' · '+title,()=>{playback.stop();i=index;highlight=null;show();phases.children[index]?.focus()});
      pressed(b,index===i);return b;
    }));
    syncHighlight();
  }
  holder.replaceChildren(selectors,caption,playback.row(),bioHistory(()=>{playback.stop();return [highlight,...processes[process].steps[i][2],process]}),append(node('div','ex-stage-row'),view,notes),phases,proof);
  show();return {select,stop:playback.stop};
}

export function gametes(genotype){
  return genotype.match(/.{2}/g).reduce((a,pair)=>a.flatMap(part=>[...new Set(pair)].map(ch=>part+ch)),['']);
}
function phenotype(genotype){return genotype.match(/.{2}/g).map((pair,i)=>(pair[0]===pair[0].toUpperCase()?'Доминантный ':'Рецессивный ')+(i?'B':'A')).join(' · ')}
export function punnett(a,b){
  const rows=gametes(a),cols=gametes(b),get=(x,y)=>[...x].map((letter,i)=>[letter,y[i]].sort().join('')).join('');
  return {rows,cols,cells:rows.map(x=>cols.map(y=>get(x,y)))};
}
function geneticsLab(holder){
  let di=false,parents=['Aa','Aa'],focus='',activeLaw=0;
  const laws=[
    ['Единообразие','При AA × aa всё первое поколение Aa и при полном доминировании имеет доминантный фенотип.'],
    ['Расщепление','При Aa × Aa доли генотипов 1 AA : 2 Aa : 1 aa. При полном доминировании доли фенотипов 3 : 1.'],
    ['Независимое наследование','Два несцепленных гена наследуются независимо. При AaBb × AaBb и полном доминировании по обоим генам ожидается фенотипическое соотношение 9 : 3 : 3 : 1.']
  ];
  function draw(){
    const pool=di?['AA','Aa','aa'].flatMap(a=>['BB','Bb','bb'].map(b=>a+b)):['AA','Aa','aa'];
    const set=(a,b)=>{parents=[a,b];focus='';draw()};
    const chooseLaw=i=>{activeLaw=i;draw();holder.querySelectorAll('[data-mendel-law]')[i]?.focus()};
    const parentControls=parents.map((genotype,index)=>{
      const select=node('select');select.setAttribute('aria-label','Генотип родителя '+(index+1));
      for(const value of pool)select.append(Object.assign(node('option','',value),{value,selected:value===genotype}));
      select.addEventListener('change',()=>{parents[index]=select.value;focus='';draw();holder.querySelectorAll('select')[index]?.focus()});
      return append(node('label','ex-field'),node('span','','Родитель '+(index+1)),select);
    });
    const data=punnett(...parents),grid=node('table','bio-punnett'),body=node('tbody');
    grid.setAttribute('aria-label','Решётка Пеннета');
    grid.append(append(node('thead'),append(node('tr'),node('th','','Гаметы'),...data.cols.map(x=>Object.assign(node('th','',x),{scope:'col'})))));
    data.cells.forEach((row,i)=>{
      const tr=append(node('tr'),Object.assign(node('th','',data.rows[i]),{scope:'row'}));
      row.forEach((value,j)=>{
        const b=action(value,()=>{focus=focus===value?'':value;draw();holder.querySelector('[data-punnett="'+i+'-'+j+'"]')?.focus()});
        b.dataset.punnett=i+'-'+j;pressed(b,focus===value);tr.append(append(node('td'),b));
      });body.append(tr);
    });
    grid.append(body);
    const all=data.cells.flat(),profile=(project,label)=>{
      const counts=new Map();
      for(const value of all){const v=project(value);counts.set(v,(counts.get(v)??0)+1)}
      return append(node('section','ex-readout bio-stats'),node('h3','',label),...Array.from(counts).sort(([a],[b])=>a<b?-1:1).map(([v,n])=>{
        const bar=node('progress');bar.max=all.length;bar.value=n;bar.setAttribute('aria-label',v);
        return append(node('div','bio-stat'),node('span','',v),node('strong','',n+' / '+all.length+' · '+(100*n/all.length).toLocaleString('ru')+'%'),bar);
      }));
    };
    const mode=controls('Число признаков',...[[false,'Один признак'],[true,'Два признака']].map(([value,label])=>{
      const b=action(label,()=>{di=value;set(di?'AaBb':'Aa',di?'AaBb':'Aa')});pressed(b,di===value);return b;
    }));
    const examples=controls('Контрольные скрещивания',...[[false,'AA','aa'],[false,'Aa','Aa'],[true,'AaBb','AaBb']].map(([mode,a,b])=>
      action(a+' × '+b,()=>{di=mode;set(a,b)})));
    const legend=readout('ЗАКОНЫ МЕНДЕЛЯ',laws[activeLaw][0],laws[activeLaw][1]);
    legend.append(controls('Законы Менделя',...laws.map(([title],index)=>{
      const b=action(String(index+1)+' · '+title,()=>chooseLaw(index));b.dataset.mendelLaw=index;pressed(b,activeLaw===index);return b;
    })),bioHistory(()=>di||activeLaw===2?'independent':'mendel'),link(...biologySources.genetics));
    holder.replaceChildren(mode,examples,append(node('div','ex-stage-row'),append(node('div','ex-visual ex-panel'),
      controls('Родительские генотипы',...parentControls),p('Гаметы 1: '+data.rows.join(', ')+' · Гаметы 2: '+data.cols.join(', ')),grid,
      focus?p('Выделен генотип '+focus+'. Фенотип: '+phenotype(focus)+'.'):p('Выбери ячейку, чтобы подсветить совпадающие генотипы.')),legend),
      append(node('div','ex-dual'),profile(x=>x,'Генотипы'),profile(phenotype,'Фенотипы')),
      p('Это вероятность для одного потомка, не гарантия доли в маленькой выборке. Для двух генов показано независимое наследование при отсутствии сцепления и полном доминировании.'));
  }
  draw();
}

function cycleLab(holder,dialog){
  let kind='cycle',i=0,zoom=false;
  const graphic=node('div','ex-visual'),explain=node('div'),timeline=node('div','ex-steps');
  const playback=stepper(()=>i,v=>{i=v},()=>cellCycle[kind].steps.length,show,1450);
  const modes=controls('Представления клеточного цикла');
  function compare(){
    dialog.open({title:'Митоз и мейоз',kicker:'СРАВНЕНИЕ ДЕЛЕНИЙ',content:()=>{
      const blocks=[['Митоз','Одно деление','2 диплоидные клетки · 2n = 4, 2C','two'],
        ['Мейоз','Два деления после одной репликации','4 гаплоидных набора · n = 2, 1C','four']];
      return [append(node('div','ex-dual'),...blocks.map(([title,div,out,stage])=>append(node('section','ex-readout'),
        node('h4','',title),p(div),cyclePicture(title,stage),p(out)))),p('n обозначает набор хромосом, C — количество ДНК. На примере показана исходная диплоидная клетка с двумя парами хромосом.'),bioHistory(()=>'meiosis'),link(...biologySources.meiosis)];
    }});
  }
  for(const [key,{title}] of Object.entries(cellCycle)){
    const b=action(title,()=>{playback.stop();kind=key;i=0;show()});b.dataset.cycleMode=key;modes.append(b);
  }
  modes.append(action('Сравнить митоз и мейоз',compare));
  const size=action('Увеличить хромосомы',()=>{zoom=!zoom;show()});
  function show(){
    const step=cellCycle[kind].steps[i];
    for(const b of modes.querySelectorAll('[data-cycle-mode]'))pressed(b,b.dataset.cycleMode===kind);
    pressed(size,zoom);size.textContent=zoom?'Вернуть общий вид':'Увеличить хромосомы';
    graphic.replaceChildren(cyclePicture(kind,step[3],zoom),p('Модель с двумя парами хромосом. n — набор хромосом, C — количество ДНК. Цвета различают гомологи.'));
    explain.replaceChildren(readout(cellCycle[kind].title.toUpperCase(),step[0],step[1]),
      append(node('div','ex-readout'),node('p','ex-kicker','НАБОР И КОЛИЧЕСТВО ДНК'),node('strong','',step[2]),link(...biologySources[kind==='meiosis'?'meiosis':'cycle'])));
    timeline.replaceChildren(...cellCycle[kind].steps.map(([title],index)=>{
      const b=action(title,()=>{playback.stop();i=index;show();timeline.children[index]?.focus()});
      pressed(b,index===i);return b;
    }));
  }
  holder.replaceChildren(modes,playback.row(),append(node('div','ex-tools'),size,bioHistory(()=>{playback.stop();return kind})),append(node('div','ex-stage-row'),graphic,explain),timeline);
  show();return {stop:playback.stop};
}

export function mountBiology(root,{online=false,mountOge}={}){
  const dialog=explorerDialog('bio-explorer-dialog'),bar=controls('Вкладки биологии'),panels=new Map();
  const state={group:'all',selected:null},tabs=new Map();
  let active='studio';
  bar.classList.add('bc-nav');
  const trails=new Map();
  const back=action('',()=>{
    const entry=trails.get(active);
    if(!entry)return;
    trails.delete(active);
    jump(entry.previous);
    entry.saved.restore();
  });
  bar.append(back);
  function jump(key,detail,saved){
    if(saved)trails.set(key,{previous:active,saved});
    const trail=trails.get(key);
    back.hidden=!trail;
    if(trail)back.textContent='← '+trail.saved.title;
    if(key!=='cell')cell.pause();
    if(key!=='molecule')molecule.stop();
    if(key!=='cycle')cycle.stop();
    studio(key==='studio');
    active=key;
    root.dataset.bioView=key;
    if(key==='oge')oge.load();
    if(key==='cell'&&detail)cell.choose(detail);
    if(key==='molecule'&&detail)molecule.select(detail);
    for(const [id,panel] of panels){panel.hidden=id!==active;pressed(tabs.get(id),id===active)}
    if(saved){bar.scrollLeft=0;back.focus({preventScroll:true});bar.scrollIntoView({block:'start',behavior:'instant'});}
  }
  for(const [id,label] of sections){
    if(id==='oge'&&!mountOge)continue;
    const panel=node('section','ex-tab-panel');panel.dataset.bioPanel=id;
    panel.setAttribute('aria-label',label);
    const b=id==='oge'?document.getElementById('biology-oge-entry')||node('button'):action(label,()=>jump(id));
    if(id==='oge'){b.onclick=()=>jump(id);b.disabled=false;}
    else bar.append(b);
    b.dataset.bioTab=id;panels.set(id,panel);tabs.set(id,b);
  }
  const cell=createCellLab(panels.get('cell'),dialog,jump,mountOge?()=>oge:null);cell.draw();
  const molecule=molecularLab(panels.get('molecule'),dialog),cycle=cycleLab(panels.get('cycle'),dialog);
  geneticsLab(panels.get('genetics'));
  renderEvolution(panels.get('evolution'),state,dialog,jump,(id,type)=>{cell.choose(type);cell.openStructure(id)});
  root.replaceChildren(bar,...panels.values());
  const studio=createStudio(panels.get('studio'),cell,jump);
  const oge=mountOge?.(panels.get('oge'),{online});
  jump('studio');
  return {resume(){studio(active==='studio')},openPreparation(){jump('oge')},pause(){studio(false);cell.pause();molecule.stop();cycle.stop()}};
}
