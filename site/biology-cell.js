import {append,node,svg,text,canvas,hot,action,pressed,p,link,readout,controls} from './explorer-ui.js';
import {cellTypes,structures,biologySources} from './data/biology-atlas.js';
import {cellDelivery} from './biology-delivery.js';
import {platePaint,paintCellTissue,detailedOrganelle} from './biology-plates.js';

const palette={wall:'#bbe698',membrane:'#83e1a8',cytoplasm:'#75c8a9',ribosome:'#e9ca83',nucleoid:'#c3aeff',plasmid:'#f0a3b6',flagellum:'#8fe3be',archaellum:'#e0d19a',nucleus:'#d6b7ff',envelope:'#d6b7ff',pore:'#f5d889',nucleolus:'#f2a6d8',chromatin:'#c1d9ff',chromosome:'#d6b7ff',dna:'#a8d7ff',mitochondrion:'#ffb38a',er:'#8fd6f3',golgi:'#ed9dbb',cytoskeleton:'#a3dfc5',vesicle:'#d8eb98',chloroplast:'#c1f180',vacuole:'#9fddc4',lysosome:'#f0ce84'};
const line=(d,attrs={})=>svg('path',{d,fill:'none','stroke-width':2,'stroke-linecap':'round','stroke-linejoin':'round',...attrs});
const circle=(cx,cy,r,attrs={})=>svg('circle',{cx,cy,r,...attrs});
const ellipse=(cx,cy,rx,ry,attrs={})=>svg('ellipse',{cx,cy,rx,ry,...attrs});
export function organelle(id){
  const tone=palette[id]??palette.nucleus;
  const g=svg('g',{stroke:tone,'stroke-width':2,fill:tone,'fill-opacity':'.19'});
  const fill=(opacity=.24)=>({fill:tone,'fill-opacity':opacity});
  switch(id){
    case 'nucleus':case 'envelope':
      g.append(ellipse(0,0,35,28,fill(.22)),ellipse(0,0,30,23,{fill:'none','stroke-width':1}),
        line('M-16 -2 Q-4 -21 4 -8 T22 2 M-19 10 Q-6 2 11 13',{opacity:.67}),circle(8,3,7,fill(.65)));
      if(id==='envelope')g.append(...[-125,-70,0,67,154].map(a=>circle(33*Math.cos(a*Math.PI/180),27*Math.sin(a*Math.PI/180),2.7,{fill:'#f5d889',stroke:'none'})));
      break;
    case 'pore':
      g.append(line('M-34 -8 H-12 M12 -8 H34 M-34 8 H-12 M12 8 H34',{stroke:'#d6b7ff'}),ellipse(-9,0,5,14),ellipse(9,0,5,14),line('M0 19 V-18 M-4 -13 L0 -18 L4 -13'));break;
    case 'nucleolus':
      g.append(circle(0,0,21),...Array.from({length:11},(_,i)=>circle((i%4-1.5)*7,(Math.floor(i/4)-1)*8,2,{fill:tone,'fill-opacity':.6})));break;
    case 'chromosome':
      g.append(line('M-14 -24 Q18 4 -14 24 M14 -24 Q-18 4 14 24',{'stroke-width':7}),circle(0,0,3,{fill:'#fff','fill-opacity':.9}));break;
    case 'dna':case 'chromatin':
      for(let x=-32;x<=32;x+=8){const y=12*Math.sin(x/11);g.append(line('M'+x+' '+y+' V'+ -y,{stroke:'#f9dbaa','stroke-width':1.4}))}
      g.append(...[-1,1].map(s=>line(Array.from({length:33},(_,i)=>(i?'L':'M')+(i*2-32)+' '+(s*12*Math.sin((i*2-32)/11))).join(' '))));break;
    case 'nucleoid':
      g.append(line('M-43 4 C-29-32 19 24 31-9 C51-34 -37-26 -34 17 C-22 42 21 -27 43 2 C58 33 -39 31 -43 4',{stroke:tone,'stroke-width':3}));break;
    case 'plasmid':g.append(ellipse(0,0,19,12,{transform:'rotate(-28)',fill:'none','stroke-width':3}),circle(10,-10,2.4,fill(.85)));break;
    case 'mitochondrion':
      g.append(ellipse(0,0,32,14,fill(.30)),line('M-25 2 Q-17-12 -12 0 T0 0 T12 0 T24 1'));break;
    case 'chloroplast':
      g.append(ellipse(0,0,31,16,fill(.32)),ellipse(0,0,26,12,{fill:'none',opacity:.6}),
        ...[-15,0,15].flatMap(x=>[-4,0,4].map(y=>line('M'+(x-4)+' '+y+' h8'))));break;
    case 'er':
      g.append(...[-16,-8,0,8,16].map(y=>line('M-35 '+y+' q14 -8 26 1 t39 -1',{'stroke-width':2.8})),
        ...[-28,-15,0,13,22].map((x,i)=>circle(x,i%2?-13:12,1.8,{fill:tone,'fill-opacity':.8})));break;
    case 'golgi':
      g.append(...[0,1,2,3].map(i=>line('M'+(-29+i*3)+' '+(i*6-10)+' q26 16 '+(58-i*5)+' -6',{'stroke-width':3.3})),circle(30,12,4),circle(18,19,3));break;
    case 'ribosome':
      g.append(ellipse(0,-3,14,8,fill(.6)),ellipse(0,5,10,5,fill(.40)));break;
    case 'flagellum':case 'archaellum':
      g.append(line('M-29 -5 C-9-33 2 29 18 2 S41-3 49 9',{'stroke-width':3}),circle(-28,-6,4,fill(.8)));break;
    case 'cytoskeleton':
      g.append(...['M-29 -17 L27 11','M-33 13 L30 -13','M-19 -25 L26 19','M-5 23 L13 -25'].map(d=>line(d,{opacity:.78})));break;
    case 'vacuole':
      g.append(svg('path',{d:'M-40 1 Q-49-32 -6-28 Q39-41 47-6 Q49 34 8 30 Q-33 42-40 1Z',...fill(.32)}),
        line('M-24-11 Q-6-21 25-16',{opacity:.5}));break;
    case 'cytoplasm':
      g.append(ellipse(0,0,47,24,fill(.22)),...Array.from({length:15},(_,i)=>
        circle(33*Math.cos(i*2.35)*(i%4+1)/4,16*Math.sin(i*2.35),1.3,fill(.64))));break;
    case 'membrane':case 'wall':
      g.append(...[-9,9].flatMap(y=>Array.from({length:9},(_,i)=>{
        const x=i*7-28;return id==='membrane'?append(svg('g'),circle(x,y,2.5),line('M'+x+' '+y+' v'+(-y*.7),{'stroke-width':1})):svg('rect',{x:x-3,y:y-3,width:6,height:6,rx:1});
      })));break;
    default:
      g.append(circle(0,0,12,fill(.34)),circle(-3,-3,3,fill(.75)));
      if(id==='lysosome')g.append(circle(4,4,2,fill(.65)),circle(4,-4,2,fill(.65)));
  }
  return g;
}

const euk=[
  ['nucleus',298,183,0,1.5],['envelope',252,169],['pore',297,144],['nucleolus',313,189],['chromatin',282,192],
  ['mitochondrion',490,139],['mitochondrion',285,312,-20],['er',415,270],['golgi',515,215],
  ['ribosome',403,320],['ribosome',464,83],['cytoskeleton',319,82],['vesicle',544,291]
];
const layouts={
  bacterium:[['nucleoid',349,201,0,1.5],['plasmid',477,176],['ribosome',280,250],['ribosome',415,258],['ribosome',438,148],['flagellum',605,211,0,1.5]],
  archaeon:[['nucleoid',340,199,0,1.3],['plasmid',465,235],['ribosome',273,253],['ribosome',419,151],['ribosome',433,278],['archaellum',584,192,-19,1.3]],
  animal:[...euk,['lysosome',465,343]],
  plant:[['vacuole',425,223,-4,2.38],['nucleus',245,213,-5,1.62],['envelope',188,201],['pore',239,165],
    ['nucleolus',265,218],['chromatin',228,232],['er',262,282,-2,1.25],['golgi',557,273,16,1.18],
    ['mitochondrion',311,118,-19,1.15],['mitochondrion',524,335,12],['chloroplast',196,128,-23,1.05],
    ['chloroplast',588,137,19,1.15],['chloroplast',288,344,6,1.02],['ribosome',219,307],['ribosome',409,105],
    ['vesicle',598,297],['cytoskeleton',478,111]],
  fungus:[...euk,['vacuole',397,169,0,.84]]
};
const boundaries={
  bacterium:'M172 188 Q172 106 265 106 H483 Q569 106 569 196 Q569 277 483 293 H269 Q172 289 172 188Z',
  archaeon:'M188 160 Q199 123 278 101 Q364 72 445 111 Q536 109 555 159 Q584 224 530 277 Q477 318 388 302 Q300 329 227 276 Q177 229 188 160Z',
  animal:'M142 184 Q144 95 264 64 Q378 30 460 69 Q565 76 596 150 Q653 218 589 298 Q552 377 427 369 Q327 398 238 358 Q130 326 142 184Z',
  plant:'M139 84 Q147 56 181 59 L610 61 Q646 61 646 96 V340 Q645 372 609 375 L177 374 Q139 372 139 337Z',
  fungus:'M143 189 C143 101 224 66 367 65 C495 54 597 101 606 197 C614 277 563 351 444 364 C257 398 147 310 143 189Z'
};

// Coordinates refer to the unlabelled source plate and remain fixed between interactions.
const animalArt='art/animal-cell-cutaway.webp';
const animalSites={
  nucleus:[550,543,118,123,-12],envelope:[414,464,24,64,13],pore:[727,336,19,17,0],
  nucleolus:[623,491,60,61,0],chromatin:[661,593,39,26,0],
  er:[822,190,154,64,13],ribosome:[954,273,38,27,0],
  golgi:[1018,493,103,71,-20],lysosome:[1053,653,69,66,0],vesicle:[1122,571,22,22,0],
  mitochondrion:[332,405,41,97,30],cytoplasm:[955,738,69,32,8],
  membrane:[1152,799,35,74,40],cytoskeleton:[822,823,28,21,0]
};
const platePoint=([x,y])=>[34+x*.478,y*.478];
function animalPlate(select){
  const g=svg('g',{transform:'translate(34 0) scale(.478)'});
  g.append(svg('image',{href:animalArt,width:1448,height:1086,'aria-hidden':'true'}));
  for(const [id,[x,y,rx,ry,r]] of Object.entries(animalSites)){
    // Some below-resolution structures are handled in the related card, not labelled as visible here.
    if(['pore','cytoskeleton'].includes(id))continue;
    const target=hot(svg('g',{'data-structure':id,class:'bio-organelle bio-plate-target',
      transform:'translate('+x+' '+y+') rotate('+r+')'}),structures[id][0],()=>select(id));
    target.append(ellipse(0,0,rx,ry,{class:'bio-plate-hit'}));
    g.append(target);
  }
  return g;
}

export function cellPicture(type,small=false){
  const g=svg('g');
  const kit=platePaint(g);
  g.append(paintCellTissue(type,boundaries[type],kit,!small));
  for(const [id,x,y,r=0,s=1] of layouts[type].filter(([id])=>!['pore','envelope','nucleolus','chromatin'].includes(id))){
    const n=detailedOrganelle(id,kit.ink)??organelle(id);n.setAttribute('transform','translate('+x+' '+y+') rotate('+r+') scale('+s+')');g.append(n);
  }
  return g;
}
export function cellThumbnail(type){
  const s=canvas('122 48 552 340',cellTypes[type].name,'bio-thumbnail');s.append(cellPicture(type,true));return s;
}
export function createCellLab(modelHost,dialog,jump){
  let type='animal',selected=null,zoom=1,selectedTool,scene,stageSVG;
  const delivery=cellDelivery();
  let focusLayer=null, engaged=null, opener=null;
  const layout=()=>layouts[type];
  const nuclearParts=['envelope','pore','nucleolus','chromatin'];
  const visibleIDs=()=>['membrane','cytoplasm',...(type==='animal'?[]:['wall']),...new Set(layout().map(x=>x[0]))];
  function openStructure(which){
    const [title,structure,job,limit]=structures[which];
    dialog.open({title,kicker:'КЛЕТКА · '+cellTypes[type].name,content(){
      const isNucleus=which==='nucleus',isChromatin=which==='chromatin',box=canvas(isNucleus||isChromatin?'0 0 620 285':'0 0 360 155','Модель '+title,'bio-org-detail'+(isNucleus||isChromatin?' bio-nuclear-plate':''));
      const kit=platePaint(box);
      const drawing=detailedOrganelle(which,kit.ink)??organelle(which);
      drawing.setAttribute('transform',isNucleus?'translate(303 142) scale(3.12)':'translate(180 79) scale(2.4)');if(!isChromatin)box.append(drawing);
      if(isNucleus){
        for(const [part,x,y,tx,ty] of [['envelope',192,88,21,46],['pore',316,54,462,46],['nucleolus',338,156,473,223],['chromatin',263,153,24,237]]){
          const item=hot(svg('g',{'data-nuclear-structure':part}),structures[part][0],()=>openStructure(part));
          const left=tx<303,end=left?tx+133:tx-10,anchor=text(tx,ty,structures[part][0],'bio-cut-label');
          item.append(line('M'+x+' '+y+' L'+(left?x-23:x+23)+' '+(ty-5)+' H'+end,{stroke:'#dbb9e8','stroke-width':1}),
            circle(x,y,13,{fill:'transparent'}),circle(x,y,4,{fill:palette[part],stroke:'#f7edff','stroke-width':1.2}),
            svg('rect',{x:tx-6,y:ty-17,width:145,height:25,rx:4,fill:'transparent'}),anchor);
          box.append(item);
        }
      }
      if(isChromatin){
        const thread=line('M51 135 C80 115 110 169 143 149 S194 112 225 145 S273 164 305 142',{'stroke':'#b9dbe9','stroke-width':4});
        box.append(thread,line('M304 144 C336 148 341 202 394 202 H550',{'stroke':'#e0ca91','stroke-width':1.4,'stroke-dasharray':'4 5'}));
        for(const [x,y] of [[109,145],[165,137],[218,143],[270,150]]){
          box.append(circle(x,y,16,{fill:kit.ink('nucleo'),stroke:'#e6abcc','stroke-width':1.15}),
            line('M'+(x-18)+' '+(y+6)+' q-4 -14 14 -14 t15 14 q-6 10-19 6',{'stroke':'#bbdfed','stroke-width':1.8}));
        }
        box.append(text(75,84,'ДНК, намотанная на белки','bio-cut-label'),text(116,204,'Нуклеосомы','bio-cut-label'),
          line('M167 187 V158',{'stroke':'#e0ca91','stroke-width':1}));
        const target=hot(svg('g',{transform:'translate(470 135)','data-chromatin-dna':''}),'Развернуть участок ДНК',()=>openStructure('dna'));
        const dna=organelle('dna');dna.setAttribute('transform','scale(2.15)');
        target.append(svg('rect',{x:-91,y:-42,width:182,height:82,rx:11,fill:'#132927',stroke:'#c7c893'}),dna);
        box.append(target,text(425,84,'Участок ДНК','bio-cut-label'),text(395,238,'Нажми, чтобы развернуть','bio-cut-label'));
      }
      const content=[box,readout('СТРОЕНИЕ','Из чего состоит',structure),readout('ФУНКЦИЯ','Что делает',job),p(limit)];
      if(which==='wall'&&cellTypes[type].wall)content.splice(2,0,p('В выбранном примере: '+cellTypes[type].wall+'.'));
      const related={
        nucleus:['chromatin','chromosome','dna','envelope','pore','nucleolus'],
        envelope:['pore','nucleus'],pore:['envelope'],nucleolus:['ribosome'],chromatin:['chromosome','dna'],
        chromosome:['dna','chromatin'],nucleoid:['dna'],plasmid:['dna']
      }[which]??[];
      const buttons=related.map(id=>action(structures[id][0],()=>openStructure(id)));
      if(['nucleus','chromatin','chromosome','dna','nucleoid'].includes(which))buttons.push(action('К ДНК и репликации →',()=>{dialog.close();jump('molecule','replication')}));
      if(which==='ribosome')buttons.push(action('К трансляции →',()=>{dialog.close();jump('molecule','translation')}));
      if(which==='dna'){
        const slider=node('input');slider.type='range';slider.min='1';slider.max='4';slider.value='1';slider.setAttribute('aria-label','Развернуть фрагмент ДНК');
        const status=p('Короткий фрагмент');status.setAttribute('role','status');
        const reveal=()=>{
          const count=Number(slider.value),pairs=3+count*2,sequence='АТГЦАГТЦАГЦ',comp={А:'Т',Т:'А',Г:'Ц',Ц:'Г'};
          const a=180-(pairs-1)*11,b=180+(pairs-1)*11;
          box.replaceChildren(line('M'+(a-8)+' 54 H'+(b+8),{stroke:'#a8d7ff','stroke-width':3}),
            line('M'+(a-8)+' 103 H'+(b+8),{stroke:'#bfdb94','stroke-width':3}),
            text(a-29,58,'5′'),text(a-29,107,'3′'),text(b+19,58,'3′'),text(b+19,107,'5′'));
          for(let index=0;index<pairs;index++){
            const x=a+index*22,base=sequence[index];
            const letters=[text(x,51,base),text(x,120,comp[base])];
            for(const t of letters)t.setAttribute('text-anchor','middle');
            box.append(line('M'+x+' 61 V96',{stroke:'#f9dbaa','stroke-width':1.4,'stroke-dasharray':base==='Г'||base==='Ц'?'2 3':'5 4'}),...letters);
          }
          status.textContent=pairs+' пар оснований · '+count+' из 4';
        };
        slider.addEventListener('input',reveal);reveal();
        content.push(append(node('label','ex-slider'),node('span','','Развернуть фрагмент двойной цепи'),slider),status);
      }
      if(buttons.length)content.push(controls('Связанные структуры и процессы',...buttons));
      content.push(link(...biologySources[which==='dna'?'dna':['nucleoid','plasmid','archaellum','flagellum'].includes(which)?'prok':'cells']));
      return content;
    }});
  }
  function closeReadout(restore=false){
    engaged=null;
    select(null,false);
    if(restore&&opener?.isConnected)opener.focus({preventScroll:true});
    opener=null;
  }
  modelHost.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&selectedTool&&!selectedTool.hidden){
      event.preventDefault();event.stopPropagation();closeReadout(true);
    }
  });
  function select(id,open=true){
    if(open&&id!==selected)opener=document.activeElement;
    selected=id;
    for(const n of modelHost.querySelectorAll('[data-structure]')){
      const active=n.dataset.structure===id;n.classList.toggle('is-chosen',active);pressed(n,active);
    }
    if(selectedTool){
      selectedTool.hidden=!id;
      if(id){
        const close=action('×',()=>closeReadout(true));close.classList.add('bio-card-close');
        close.setAttribute('aria-label','Закрыть подсказку о структуре');
        selectedTool.replaceChildren(append(node('div','bio-card-heading'),node('h3','',structures[id][0]),close),
          p(structures[id][2]),action('Открыть карточку →',()=>openStructure(id)));
      }else selectedTool.replaceChildren();
    }
    if(id&&focusLayer&&!(type==='animal'&&['pore','cytoskeleton'].includes(id))){
      const ids=layout();
      const index=ids.findIndex(e=>e[0]===id);
      const entry=index<0?null:ids[index];
      const animal=type==='animal',center=animal?260:212;
      const [sx,sy]=animal?platePoint(animalSites[id]):entry?entry.slice(1,3):id==='wall'?[148,118]:id==='membrane'?[147,186]:[404,226];
      const x=380+(sx-380)*zoom,y=center+(sy-center)*zoom;
      const left=x<385,tx=left?16:744,tip=left?75:685,knee=left?124:639,ty=Math.max(68,Math.min(animal?454:354,y+25));
      const mark=text(tx,ty-6,structures[id][0],'bio-cut-label');mark.setAttribute('text-anchor',left?'start':'end');
      focusLayer.replaceChildren(line('M'+x+' '+y+' L'+knee+' '+ty+' H'+tip,{stroke:'#fae4a4','stroke-width':1,'stroke-dasharray':'3 2'}),
        circle(x,y,4,{fill:'#f8eab6',stroke:'#273424','stroke-width':1}),mark);
    }else if(focusLayer)focusLayer.replaceChildren();
    if(open&&engaged===id)openStructure(id);
    if(open)engaged=id;
  }
  function draw(){
    const config=cellTypes[type],animal=type==='animal',center=animal?260:212;
    const svgModel=canvas(animal?'0 0 760 520':'0 0 760 425',config.name,'bio-full-cell'+(animal?' bio-mammal-plate':''));
    stageSVG=svgModel;
    const transform=()=> 'translate(380 '+center+') scale('+zoom+') translate(-380 '+(-center)+')';
    scene=svg('g',{transform:transform()});
    if(animal){
      const plate=animalPlate(select);
      plate.append(delivery.layer);
      scene.append(plate);
    }
    else{
      const bound=boundaries[type],kit=platePaint(svgModel);
      const shape=svg('path',{d:bound,fill:'transparent',stroke:'none'});
      const cyt=hot(svg('g',{'data-structure':'cytoplasm'}),structures.cytoplasm[0],()=>select('cytoplasm'));
      cyt.append(shape);
      scene.append(paintCellTissue(type,bound,kit),cyt);
      for(const id of ['wall','membrane']){
        const edge=hot(svg('g',{'data-structure':id}),structures[id][0],()=>select(id));
        edge.append(svg('path',{d:bound,fill:'none',stroke:'transparent','stroke-width':id==='wall'?9:5,
          transform:id==='wall'?'translate(-13 -7) scale(1.035)':'',class:'bio-cell-edge'}));scene.append(edge);
      }
      layout().forEach(([id,x,y,r=0,s=1],i)=>{
        const g=svg('g',{'data-structure':id,'data-instance':i,class:'bio-organelle',transform:'translate('+x+' '+y+') rotate('+r+') scale('+s+')'});
        if(nuclearParts.includes(id))g.append(circle(0,0,12,{fill:'transparent'}),circle(0,0,3.8,{fill:palette[id],stroke:'#f5e5ff','stroke-width':1}));
        else g.append(svg('rect',{x:-18,y:-16,width:36,height:32,rx:13,fill:'transparent',stroke:'none'}),detailedOrganelle(id,kit.ink)??organelle(id));
        scene.append(hot(g,structures[id][0],()=>select(id)));
      });
    }
    focusLayer=svg('g',{'aria-hidden':'true','pointer-events':'none'});

    const plateTitle=text(23,29,config.name.toUpperCase(),'bio-plate-caption');
    const plateHint=text(737,animal?503:403,'УЧЕБНЫЙ РАЗРЕЗ · НЕ В МАСШТАБЕ','bio-plate-caption');
    plateHint.setAttribute('text-anchor','end');
    svgModel.append(scene,focusLayer,plateTitle,plateHint);
    const types=Object.entries(cellTypes).map(([id,t])=>{
      const b=action(t.label,()=>{choose(id);modelHost.querySelector('[data-cell-type="'+id+'"]')?.focus()});
      b.dataset.cellType=id;pressed(b,id===type);return b;
    });
    const setZoom=step=>{
      zoom=Math.max(1,Math.min(1.65,zoom+step));
      scene.setAttribute('transform',transform());
      zoomStatus.textContent=Math.round(zoom*100)+'%';select(selected,false);
    };
    const zoomStatus=node('output','ex-scale',Math.round(zoom*100)+'%');
    const strip=controls('Структуры клетки',...visibleIDs().map(id=>{
      const b=action(structures[id][0],()=>select(id));b.dataset.structure=id;return b;
    }));
    selectedTool=node('aside','ex-readout bio-cell-overlay');selectedTool.setAttribute('aria-label','Выбранная структура');
    const stage=append(node('div','bio-cell-stage'),svgModel,selectedTool);
    const toolbar=append(node('div','bio-cell-toolbar'),controls('Тип клетки',...types),
      controls('Масштаб разреза',action('− Отдалить',()=>setZoom(-.2)),zoomStatus,action('+ Приблизить',()=>setZoom(.2)),
        action('Сброс масштаба',()=>setZoom(1-zoom))));
    const routeToggle=action('Синтез и доставка фермента',()=>{
      const opening=delivery.panel.hidden;
      if(opening){closeReadout();delivery.open();}
      else delivery.close();
      pressed(routeToggle,opening);
    });
    if(animal)toolbar.append(controls('Процессы клетки',routeToggle));
    const index=append(node('details','bio-cell-index'),node('summary','','Указатель структур'),strip);
    const hint=p('Нажми на структуру, чтобы рассмотреть её. Размеры условны.');
    modelHost.replaceChildren(stage,toolbar,...(animal?[delivery.panel]:[]),append(node('div','bio-cell-footnote'),hint,index));
    select(selected,false);
  }
  function choose(id){
    if(type!==id||!stageSVG){delivery.close();type=id;zoom=1;engaged=null;selected=null;opener=null;draw()}
  }
  return {choose,draw,openStructure,pause:delivery.pause};
}
