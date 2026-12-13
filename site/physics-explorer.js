import {cosmosStories} from './physics-cosmos-stories.js';
import {historyButton} from './discovery.js';
import stories from './physics-history-c.js';
import {append,node,p,svg,text,canvas,hot,action,pressed,controls,readout,link,explorerDialog} from './explorer-ui.js';
import {epochs,cosmos,physicsSources} from './data/physics-atlas.js';
import {cosmosArt,cosmoBackdrop,cosmosCardArt} from './physics-scenes.js';

const caps=['ГОРЯЧЕЕ НАЧАЛО','ПЕРВЫЕ ЯДРА','СВЕТ ВЫХОДИТ','ГРАВИТАЦИЯ СОБИРАЕТ','КОСМИЧЕСКАЯ СЕТЬ'];
const clippedArt=(kind,x,y,scale)=>{
  const g=cosmosArt(kind);g.setAttribute('transform','translate('+x+' '+y+') scale('+scale+')');return g;
};
function caption(view,x,y,title,size='ex-svg-label'){
  const n=text(x,y,title,size);n.setAttribute('text-anchor','middle');view.append(n);
}
export function mountPhysics(root){
  const versions=controls('Версия карусели');
  const scenes=node('div','physics-carousel-scenes');
  const variants=[
    {label:'Версия 2',path:'./physics/carousel/v2/index.html'},
    {label:'Версия 3 · От берега к Вселенной',path:'./physics/carousel/v3/index.html'},
    {label:'Версия 1',path:'./physics/carousel/index.html'}
  ];
  function showVersion(active){
    for(const version of variants){
      const on=version===active;
      if(on && !version.frame){
        version.frame=document.createElement('iframe');
        version.frame.className='physics-carousel';
        version.frame.title='От песчинки до начала Вселенной · '+version.label;
        version.frame.src=version.path;
        scenes.append(version.frame);
      }
      if(version.frame)version.frame.hidden=!on;
      pressed(version.button,on);
    }
  }
  for(const version of variants){
    version.button=action(version.label,()=>showVersion(version));
    versions.append(version.button);
  }
  versions.append(historyButton(()=>stories.universe));
  root.before(versions,scenes);
  showVersion(variants[0]);
  const dialog=explorerDialog('physics-explorer-dialog');
  let selected=null,depth=0,object=null,recombinationPick=null;
  const filters=controls('Эпохи Вселенной'),tools=controls('Масштаб хронологии'),viz=node('div','ex-pan cosmos-pan');
  const read=node('div','ex-side-stack'),overview=node('div','cosmo-board');
  const objects=controls('Объекты выбранной эпохи'),milestones=node('div','ex-steps');
  const note=p('Обзорная шкала нелинейна. Иллюстрации показывают, какие структуры характерны для эпохи, а не физический размер или расширение пространства.');
  note.classList.add('ex-figure-note');
  function open(id,remember=true){
    if(remember){object=id;highlightObjects()}
    if(id==='recombination'&&remember)recombinationPick=null;
    const c=cosmos[id];
    dialog.open({title:c.title,kicker:c.status.toUpperCase(),content(){
      const source=physicsSources[c.source];
      const related=controls('Связанные сущности',...c.related.map(other=>action(cosmos[other].title,()=>open(other,false))));
      const currentEpoch=epochs.find(e=>e.id===selected);
      return [cosmosCardArt(c.art,key=>{recombinationPick=key;open(key,false)},id,recombinationPick),
        ...(id==='recombination'&&recombinationPick?[p('На схеме выделен объект «'+cosmos[recombinationPick].title+'».')]:[]),
        historyButton(()=>cosmosStories[id]),
        readout('ЧТО ПРОИСХОДИТ',c.title,c.description),
        readout('ОРИЕНТИР','Свойства и величины',c.fact),
        ...(currentEpoch?[p('Открыто из эпохи «'+currentEpoch.label+'».')]:[]),related,
        p('Учебное изображение. Цвета, размеры и расстояния условны.'),link(...source)];
    }});
  }
  function highlightObjects(){
    for(const x of root.querySelectorAll('[data-cosmos-object]')){
      const on=x.dataset.cosmosObject===object;
      x.classList.toggle('is-chosen',on);pressed(x,on);
    }
  }
  function focus(id){
    if(selected===id)return;
    selected=id;depth=0;object=null;paint();
  }
  function zoom(){
    if(!selected){focus('early');depth=1;paint();return}
    const epoch=epochs.find(e=>e.id===selected);
    if(selected==='dawn'){open('firststar');return}
    if(depth===0){depth=1;paint()}
    else open(object&&epoch.objects.includes(object)?object:epoch.objects[0]);
  }
  function zoomOut(){if(depth){depth=0;paint()}else reset()}
  function reset(){selected=null;depth=0;object=null;paint()}
  function objectTarget(id,title,x,y,kind,scale,enable){
    const c=cosmos[id],g=svg('g',{
      transform:'translate('+x+' '+y+')',class:'cosmos-object','data-cosmos-object':id
    });
    const rr=Math.min(62,44*scale);
    g.append(svg('circle',{r:rr,fill:'#2b2340','fill-opacity':'.12',stroke:'#a4a8d1','stroke-opacity':'.42',class:'cosmo-object-ring'}),
      clippedArt(kind??c.art,0,-2,.50*scale));
    const label=text(0,rr+18,title??c.title,'cosmos-object-label');
    label.setAttribute('text-anchor','middle');g.append(label);
    if(enable)hot(g,title??c.title,()=>open(id));
    else{g.classList.add('cosmos-passive');g.setAttribute('aria-hidden','true')}
    return g;
  }
  function drawOverview(){
    const model=canvas('0 0 1260 365','Обзорная нелинейная хронология Вселенной','cosmos-timeline');
    cosmoBackdrop(model,1260,365);
    const glow=svg('linearGradient',{id:'ss-cosmos-stream',x1:'0%',x2:'100%'});
    for(const [offset,color] of [['0%','#ef8775'],['27%','#f4be83'],['48%','#ffe2a1'],['69%','#b191e8'],['100%','#a4c9ff']])
      glow.append(svg('stop',{offset,'stop-color':color}));
    model.append(append(svg('defs'),glow),
      svg('path',{d:'M24 113 C247 134 346 126 497 124 S844 108 1236 92 L1236 265 C909 239 670 229 498 231 S208 225 24 245Z',fill:'url(#ss-cosmos-stream)',opacity:'.13','aria-hidden':'true'}),
      svg('path',{d:'M25 319 H1235 m-7 -4 l7 4 l-7 4',fill:'none',stroke:'url(#ss-cosmos-stream)','stroke-width':2.4,'aria-hidden':'true'}));
    epochs.forEach((e,i)=>{
      const x=30+i*242,mid=x+111,active=e.id===selected,dim=selected&&!active;
      const g=svg('g',{class:'cosmo-epoch'+(dim?' is-dim':'')+(active?' is-chosen':''),'data-epoch-art':e.id});
      const area=svg('g',{class:'cosmo-band-hit'});
      area.append(svg('rect',{x:x-9,y:25,width:240,height:283,rx:8,fill:e.color,'fill-opacity':active?.13:0,stroke:e.color,'stroke-opacity':active?.65:0}));
      if(i)g.append(svg('line',{x1:x-11,x2:x-11,y1:36,y2:300,stroke:e.color,'stroke-opacity':'.22','stroke-dasharray':'3 6'}));
      caption(area,mid,53,caps[i],'cosmo-band-kicker');
      caption(area,mid,78,e.label,'cosmo-epoch-label');
      g.append(hot(area,e.label+' · выбрать эпоху',()=>focus(e.id)));
      if(active){
        const ids=e.objects.slice(0,3);
        if(e.id==='recomb')g.append(objectTarget('atom','Атом',mid-58,154,'atom',.86,true),
          objectTarget('photon','Фотон',mid+58,154,'light',.86,true),objectTarget('cmb','Реликтовый свет',mid,237,'light',.66,true));
        else for(const [j,id] of ids.entries())g.append(objectTarget(id,id==='standard'?'Частицы':id==='firststar'?'Звезда':null,mid+(j===0?-49:j===1?52:0),j===2?234:155,cosmos[id].art,j===2?.66:.83,true));
      }else{
        const modelArt=clippedArt(e.art,mid,173,1.04);modelArt.setAttribute('pointer-events','none');g.append(modelArt);
        caption(g,mid,267,e.short,'cosmos-object-label');
      }
      caption(g,mid,290,e.time,'cosmo-epoch-time');
      g.append(svg('circle',{cx:mid,cy:319,r:active?6:3.3,fill:e.color,stroke:'#20192c','stroke-width':1.25}));
      model.append(g);
    });
    caption(model,630,348,'ВРЕМЯ ПОСЛЕ НАЧАЛА ГОРЯЧЕЙ КОСМОЛОГИЧЕСКОЙ ЭВОЛЮЦИИ →','cosmo-band-kicker');
    return model;
  }
  function drawZoom(epoch){
    const detail=canvas('0 0 1260 400','Увеличенная логарифмическая шкала: '+epoch.label,'cosmos-timeline cosmos-zoom');
    cosmoBackdrop(detail,1260,400);
    const [min,max]=epoch.seconds.map(Math.log10),begin=74,end=1186;
    const lookup=t=>begin+(end-begin)*(Math.log10(t)-min)/(max-min);
    detail.append(svg('rect',{x:28,y:26,width:1204,height:345,rx:13,fill:epoch.color,'fill-opacity':'.07',stroke:epoch.color,'stroke-opacity':'.39'}));
    caption(detail,630,52,epoch.label.toUpperCase()+' · ВЛОЖЕННЫЕ ЭТАПЫ','cosmo-band-kicker');
    detail.append(svg('line',{x1:begin,y1:309,x2:end,y2:309,stroke:epoch.color,'stroke-width':2,'stroke-opacity':'.78'}));
    // Keep labels clear of each other without moving the ticks on the time scale.
    epoch.stages.forEach(([id,t,title,time],i)=>{
      const x=lookup(t), column=104+i*(1052/Math.max(1,epoch.stages.length-1)),y=i%2?215:133;
      const anchor=id!=='standard'&&id!=='unification';
      if(anchor){
        detail.append(svg('path',{d:'M'+x+' 309 L'+column+' '+(y+62),fill:'none',stroke:epoch.color,'stroke-opacity':'.41','stroke-dasharray':'4 4'}),
          svg('circle',{cx:x,cy:309,r:3.6,fill:epoch.color}));
      }
      detail.append(objectTarget(id,title,column,y,cosmos[id].art,1.23,true));
      caption(detail,column,i%2?302:220,id==='standard'?'Справочная карточка':time,'cosmo-epoch-time');
    });
    caption(detail,630,348,'ЛОГАРИФМИЧЕСКАЯ ШКАЛА · ОРИЕНТИРЫ, НЕ ГРАНИЦЫ ЭПОХ','cosmo-band-kicker');
    return detail;
  }
  const filterButtons=epochs.map(e=>{
    const b=action(e.label,()=>focus(e.id));b.dataset.epoch=e.id;
    b.style.setProperty('--epoch-tone',e.color);filters.append(b);return [e.id,b];
  });
  const all=action('Вся хронология',reset),out=action('− Отдалить',zoomOut),inBtn=action('+ Приблизить',zoom);
  const position=node('output','ex-scale');
  tools.append(all,out,position,inBtn,historyButton(()=>cosmosStories[object]??cosmosStories[selected]??stories.universe));
  function paint(){
    const epoch=epochs.find(e=>e.id===selected);
    for(const [id,b] of filterButtons)pressed(b,id===selected);
    out.disabled=!selected;pressed(all,!selected);
    inBtn.textContent=selected==='dawn'?'+ Приблизить звезду':depth?'Рассмотреть объект →':'+ Приблизить';
    position.value=depth?'Детальная шкала':selected?'Выбрана эпоха':'Обзор';
    viz.replaceChildren(depth?drawZoom(epoch):drawOverview());
    if(!depth&&selected&&viz.scrollWidth>viz.clientWidth){
      const index=epochs.findIndex(e=>e.id===selected);
      viz.scrollLeft=Math.max(0,(index+.5)*viz.scrollWidth/5-viz.clientWidth/2);
    }else viz.scrollLeft=0;
    const candidates=epoch?epoch.objects.filter(id=>!depth||!epoch.stages.some(([stageId])=>stageId===id)):[];
    objects.replaceChildren(...candidates.map(id=>{
      const b=action(cosmos[id].title,()=>open(id));b.dataset.cosmosObject=id;return b;
    }));objects.hidden=!candidates.length;
    milestones.replaceChildren(...(depth?epoch.stages.map(([id,,title])=>{
      const b=action(title,()=>open(id));b.dataset.cosmosObject=id;return b;
    }):[]));milestones.hidden=!depth;
    read.replaceChildren(epoch?
      readout(epoch.time.toUpperCase(),epoch.label,epoch.description):
      readout('МАСШТАБ ИСТОРИИ','От горячей плазмы до галактик','Выбери эпоху над схемой. Участок подсветится, а его объекты можно будет открыть. Приближение раскрывает новые процессы или сам объект.'));
    if(epoch)read.firstChild.append(link(...physicsSources[epoch.id==='dawn'?'dawn':epoch.id==='early'?'bigbang':'history']));
    note.textContent=depth?'Логарифмическая шкала растягивает ранние интервалы. Дорожки ведут от отметок к моделям. Гипотетическое объединение и справочная карточка частиц не получают отметки времени. Масштаб рисунков условный.':
      'Обзорная шкала нелинейна. Времена указаны после начала горячей космологической эволюции. Иллюстрации не передают физические размеры и не изображают расширение как взрыв из центра.';
    highlightObjects();
  }
  overview.append(viz,note,milestones,objects,read);
  root.replaceChildren(append(node('div','ex-heading'),node('div','ex-kicker','ВСЕЛЕННАЯ / АТЛАС'),node('h2','','История Вселенной'),
    p('Расширение, вещество и свет. Пять крупных эпох, одна история.')),filters,tools,overview);
  paint();
  return {reset};
}
