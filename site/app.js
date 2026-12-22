import {historyButton} from './discovery.js';
let elementStories,updateReturn;
import {journalPanel,teacherNote,viewHeaders,showViewer,viewing,deadline,api,loginCard,teacherReports,studentAccounts,submissionCard,accountActions} from './reports-ui.js';
const enabled=(s,key)=>!session.sections||session.sections[s]?.includes(key)===true;
const chemistryAccess=key=>enabled('chemistry',key);
const biologyAccess=key=>enabled('biology',key);

let atomFigure,atomCloudModel,orbitalExtent,nucleusModel,shapes,orbitalCloud,findSubstances,openSubstance,prettyFormula,relatedSubstanceSearch,atlasLook,atlasModes;
const $=(s,root=document)=>root.querySelector(s);
const el=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content!==undefined)n.textContent=content;return n};
const append=(parent,...nodes)=>{parent.append(...nodes);return parent};
const btn=(text,fn,cls='button')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b};
const link=(text,href,cls)=>{const a=el('a',cls,text);a.href=href;return a};
const list=(items)=>append(el('ul'),...items.map(t=>el('li','',t)));
const sup='⁰¹²³⁴⁵⁶⁷⁸⁹';
const config=(str)=>str.replace(/([spdf])(\d+)/g,(_,l,k)=>l+[...k].map(d=>sup[d]).join(''));
const cats={alkali:'Щелочные металлы',earth:'Щёлочноземельные',transition:'Переходные металлы',post:'Другие металлы',metalloid:'Металлоиды',nonmetal:'Неметаллы',noble:'Благородные газы',lanth:'Лантаноиды',act:'Актиноиды',unknown:'Класс не установлен'};
const bySymbol=new Map();
let elements,isotopes,current,assignments,tableMounted=false;
const egeCourses=new Map();
let homeworkPreview=null,biologyExplorer=null,physicsExplorer=null,physicsSchool=null;
let service={mode:'local'},session={signedIn:false,teacher:false},routing=0;
const hosted=()=>service.mode==='hosted';
const integrated=()=>service.mode!=='local';
const subjectFor=route=>({table:'chemistry',homework:'chemistry',archive:'chemistry',biology:'biology',physics:'physics'})[route];
const canStudy=subject=>!hosted()||session.subjects?.includes(subject);
const firstSubject=()=>['table','biology','physics'].find(route=>canStudy(subjectFor(route)))??'account';
const navigate=hash=>{if(location.hash!==hash)location.hash=hash;else route()};
const storageKey='elementarium:homework:v1';
const teacherKey='elementarium:teacher:v1';
const studentRouteKey='elementarium:student-route:v1';
const teacherPinDigest='e7042ac7d09c7bc41c8cfa5749e41858f6980643bc0db1a83cc793d3e24d3f77';
let teacherUnlocked=false, studentRoute='#table';
try {
  teacherUnlocked=sessionStorage.getItem(teacherKey)==='unlocked';
  const storedRoute=sessionStorage.getItem(studentRouteKey);
  if(/^#(?:table|archive|homework(?:\/[^#]*)?)$/.test(storedRoute??''))studentRoute=storedRoute;
}catch{}
function setTeacherAccess(value){
  teacherUnlocked=value;
  try { if(value) sessionStorage.setItem(teacherKey,'unlocked'); else sessionStorage.removeItem(teacherKey); }catch{}
}
function chooseRole(teacher){
  if(!assignments)return;
  if(!teacher)setTeacherAccess(false);
  const target=teacher?'#teacher':studentRoute;
  if(location.hash!==target)location.hash=target;else route();
}
$('#mode-student').addEventListener('click',()=>chooseRole(false));
$('#mode-teacher').addEventListener('click',()=>chooseRole(true));

let progress={},storageWorks=true;
try { progress=JSON.parse(localStorage.getItem(storageKey)||'{}')||{}; } catch { storageWorks=false; }
function save(){if(!hosted())try{localStorage.setItem(storageKey,JSON.stringify(progress))}catch{storageWorks=false}}
function work(a){return progress[a.id]??={answers:{}}}
const questionsOf=a=>a.parts.flatMap(p=>p.questions);
const solved=(a,p=questionsOf(a))=>p.filter(q=>work(a).answers[q.id]?.correct).length;
const dialog=$('#element-dialog');
function dialogHeading(d){$('.close',d)?.addEventListener('click',()=>d.close());d.addEventListener('click',e=>{if(e.target===d)d.close()})}
dialogHeading($('#sources-dialog'));
$('#sources-open').addEventListener('click',()=>$('#sources-dialog').showModal());
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});

const homeworkButton=$('#homework-open'), drawer=$('#homework-drawer');
dialogHeading(drawer);
drawer.addEventListener('close',()=>homeworkButton.setAttribute('aria-expanded','false'));
let teacherDraft=null;
function draftCard(){
  const a=teacherDraft;
  const card=append(link('',`#homework/${a.id}/1`,'drawer-assignment teacher-open teacher-draft'),
    el('p','eyebrow',`ДЗ · ${a.number} · Выборочный доступ`),
    el('h3','',a.title),el('p','small muted',`${questionsOf(a).length} заданий · ${a.duration}`),
    el('span','button','Посмотреть ДЗ №2'));
  card.addEventListener('click',()=>{if(drawer.open)drawer.close()});
  return card;
}
function biologyCard(a){
  const card=append(link('',session.teacher?'#biology/homework/1':'#biology/homework','drawer-assignment teacher-open bio-assignment'),
    el('p','eyebrow','Биология · ДЗ № '+a.number),el('h3','',a.title),
    el('p','small muted',`${a.parts.length} части · ${questionsOf(a).length} заданий · ${a.duration}`));
  if(a.due)card.append(el('p','',deadline(a.due)));
  if(session.teacher)card.append(el('p','small muted','Выдаётся каждому ученику отдельно. По умолчанию закрыто.'));
  return append(card,el('span','button',session.teacher?'Посмотреть ДЗ по биологии':'Открыть ДЗ'));
}
function openDrawer(){
  const target=$('#homework-drawer-content'), data=current??homeworkPreview;
  const canOpen=!integrated()||(hosted()&&session.signedIn&&!session.teacher);
  const preview=hosted()&&session.teacher&&current;
  const section=append(preview?link('',`#homework/${current.id}/1`,'drawer-assignment teacher-open'):el('section','drawer-assignment'),
    el('p','eyebrow',data?'ТЕКУЩАЯ РАБОТА · '+data.number:'ТЕКУЩАЯ РАБОТА'),
    el('h3','',data?.shortTitle??data?.title??'Задание по химии'));
  if(data?.duration)section.append(el('p','small muted',data.duration));
  if(data?.due)section.append(el('p','',deadline(data.due)));
  if(!data&&canOpen)section.replaceChildren(el('h3','','Открытых работ пока нет'));
  else if(preview){
    section.append(el('span','button primary','Посмотреть задания'));
    section.addEventListener('click',()=>drawer.close());
  }else if(canOpen){
    const action=link(current&&solved(current)===questionsOf(current).length?'К результатам':'Открыть ДЗ','#homework','button primary');
    action.addEventListener('click',()=>drawer.close());
    section.append(action);
  }
  const archive=append(el('section','drawer-archive'),el('h3','','Архив'));
  if(canOpen){
    const action=link('Открыть архив','#archive','button');
    action.addEventListener('click',()=>drawer.close());
    archive.append(action);
  }else if(session.teacher){
    archive.append(link('Работы учеников','#teacher','button'));
  }else{
    archive.append(el('p','small muted','Текущее ДЗ и архив доступны после входа. Кнопка «Войти» находится в шапке сайта.'));
  }
  if(canOpen&&assignments?.length>1){
    for(const a of assignments.filter(x=>x!==current)){
      const other=link('№'+a.number+' · '+a.title+' '+deadline(a.due),'#homework/'+a.id+'/1','button');
      other.onclick=()=>drawer.close();section.append(other);
    }
  }
  target.replaceChildren(section,...(preview&&teacherDraft?[draftCard()]:[]),archive);
  drawer.showModal();
  homeworkButton.setAttribute('aria-expanded','true');
}
homeworkButton.addEventListener('click',openDrawer);

const massFormat=new Intl.NumberFormat('ru-RU',{minimumFractionDigits:3,maximumFractionDigits:3});
const tableMass=mass=>mass.startsWith('[')?mass:massFormat.format(mass.replace(',','.'));
function makeTable(task=false,picks=[]){
  const outer=el('div','table-panel'+(task?' task-table':' periodic-atlas'));
  const bar=el('div','table-tools'), group=el('div','tool-group'),scroll=el('div','table-scroll'), grid=el('div','periodic');
  scroll.setAttribute('aria-label','Периодическая таблица элементов');scroll.tabIndex=0;
  let ratio=1, tiles=[], userSearch=false, mode='groups', selected=null, previewElement=elements[7];
  if(!task)try{const stored=localStorage.getItem('elementarium:atlas-mode');if(Object.hasOwn(atlasModes,stored))mode=stored}catch{}
  function fit(){
    if(task)return {scale:Math.min(1,Math.max(.69,(scroll.clientWidth-24-88)/(18*68))),maxRatio:2.2,compact:false};
    const available=Math.max(1,scroll.clientWidth-24),compact=available<680;
    const frame=compact?46:106;
    const widthScale=Math.max(.08,(available-frame)/(18*68));
    // Fit the whole grid below the toolbar on first view. On very short screens
    // prefer normal page scroll over cutting off rows or shrinking past readability.
    const top=scroll.getBoundingClientRect().top+window.scrollY;
    const projectedHeight=window.innerHeight-top-26-(compact?30:62);
    const heightScale=projectedHeight/(9*(compact?4*19:5.95*12.3));
    const scale=Math.min(widthScale,Math.max(compact?.24:.5,heightScale),1.25);
    return {scale,maxRatio:Math.max(1,Math.min(2.2,widthScale/scale)),compact};
  }
  const update=()=>{
    if(!scroll.clientWidth)return;
    const {scale,maxRatio,compact}=fit();
    ratio=Math.min(ratio,maxRatio);
    const s=scale*ratio;
    const width=Math.floor(18*68*s+(task?88:compact?46:106));
    grid.classList.toggle('atlas-compact',compact);
    grid.style.setProperty('--grid-width',width+'px');
    grid.style.setProperty('--grid-font',Math.max(task?9:compact?5:6.15,(compact?19:12.3)*s)+'px');
    label.textContent=Math.round(ratio*100)+'%';
    minus.disabled=ratio<=.86;plus.disabled=ratio>=maxRatio-.005;
  };
  const change=(x)=>{
    const anchor=(scroll.scrollLeft+scroll.clientWidth/2)/grid.offsetWidth;
    ratio=Math.max(.85,Math.min(fit().maxRatio,x));update();
    if(task)scroll.scrollLeft=Math.max(0,anchor*grid.offsetWidth-scroll.clientWidth/2);
  };
  const minus=btn('−',()=>change(ratio-.15),'icon');
  const plus=btn('+',()=>change(ratio+.15),'icon');
  minus.setAttribute('aria-label','Уменьшить таблицу');plus.setAttribute('aria-label','Увеличить таблицу');
  const label=el('output','zoom-label','100%');label.setAttribute('aria-label',task?'Масштаб от подгонки по ширине':'Масштаб от полного вида');
  append(group,minus,label,plus,btn(task?'По ширине':'Вся таблица',()=>{ratio=1;update();scroll.scrollLeft=0},'tool-btn'));
  const name=el('label','search',task?'Найти элемент':'Поиск');const input=el('input');input.type='search';input.placeholder=task||!chemistryAccess('substances')?'Например, Cl или хлор':'Например, Cl или KMnO₄';
  if(!task)input.setAttribute('aria-label',chemistryAccess('substances')?'Найти элемент или вещество':'Найти элемент');append(name,input);
  const switches=el('div','atlas-switch');switches.setAttribute('role','group');switches.setAttribute('aria-label','Режим просмотра таблицы');
  if(!task){
    for(const [key,cfg] of Object.entries(atlasModes)){
      const option=btn(cfg.label,()=>{mode=key;selected=null;updateMode()},'atlas-mode');
      option.dataset.mode=key;
      if(key==='blocks')option.title='Электронные блоки s, p, d, f';
      switches.append(option);
    }
    bar.append(switches);
  }
  const substanceResult=task?null:el('div','substance-result');
  let chosenSubstance=null,activeSubstance=null,substanceButton;
  if(substanceResult)substanceResult.hidden=true;
  append(bar,name,group);
  const position=(node,col,row)=>{node.style.gridColumn=col;node.style.gridRow=row;return node};
  for(let n=1;n<=18;n++)grid.append(position(el('div','axis',n),n+1,1));
  for(let n=1;n<=7;n++)grid.append(position(el('div','axis period-label',n),1,n+1));
  const gaps=[];
  for(const [str,y,cat,tone] of [['57–71',6,'lanth','#b99bef'],['89–103',7,'act','#e98cad']]){
    const n=el('div','placeholder',str);n.dataset.cat=cat;n.style.setProperty('--tone',tone);grid.append(position(n,4,y+1));gaps.push(n);
  }
  const sampler=el('div','atlas-specimen');
  if(!task)grid.append(sampler);
  for(const e of elements){
    const tile=btn('',()=>showElement(e),'element');
    tile.dataset.cat=e.cat;tile.dataset.symbol=e.s;
    if(e.z>=100)tile.dataset.threeDigits="";
    tile.setAttribute('aria-label',`${e.name}, ${e.s}, Z ${e.z}, заряд ядра +${e.z}, масса ${tableMass(e.mass)}`);
    const top=append(el('span','element-top'),el('span','',e.z));
    if(task)top.append(el('span','element-tag',`+${e.z}`));
    append(tile,top,el('strong','',e.s),el('span','el-name'+(e.name.length>9?' el-name-long':''),e.name),el('span','el-mass',tableMass(e.mass)));
    tile.title=`${e.name} · Z=${e.z} · заряд ядра +${e.z} · Aᵣ ${tableMass(e.mass)}`;
    if(!task){
      const preview=()=>{previewElement=e;renderPreview()};
      tile.addEventListener('focus',preview);
      tile.addEventListener('pointerenter',preview);
    }
    grid.append(position(tile,e.x+1,e.y+1));tiles.push([tile,e]);
  }
  const legend=el('div',task?'legend':'atlas-legend');
  if(task){
    for(const [key,value] of Object.entries(cats)){const item=append(el('span'),el('i','swatch'),document.createTextNode(value));item.dataset.cat=key;legend.append(item)}
    legend.append(el('span','mass-note','В ячейке: Z, заряд ядра в e, символ, название и масса. [A] — изотоп.'));
  }
  const status=el('p','table-status empty-status');status.setAttribute('role','status');
  const selection=el('div','atlas-selection');
  const selectionCode=el('span','atlas-selection-code');selectionCode.setAttribute('aria-hidden','true');
  const selectionName=el('h3','atlas-selection-name');
  const selectionCount=el('p','atlas-selection-count');
  selection.hidden=true;
  selection.append(selectionCode,append(el('div',''),selectionName,selectionCount));
  function renderPreview(){
    const {key,label,tone,tag}=atlasLook(mode,previewElement);
    sampler.style.setProperty('--tone',tone);
    const number=el('span','atlas-sample-z',previewElement.z);
    const art=append(el('div','atlas-sample-tile'),number,el('strong','',previewElement.s),el('span','',tag));
    const caption=mode==='groups'&&typeof key==='number'?`Группа ${key} · ${previewElement.s==='H'?'Водород':label.replace('*','')}`:label;
    const desc=append(el('div','atlas-sample-data'),el('p','atlas-label',atlasModes[mode].name),
      el('strong','atlas-sample-name',previewElement.name),el('p','atlas-sample-detail',caption));
    sampler.replaceChildren(art,desc);
  }
  function updateLegend(){
    const cfg=atlasModes[mode], options=el('div','atlas-legend-items');
    const series=el('div','atlas-legend-items atlas-legend-series');
    for(const [key,label,tone,tag=String(key)] of cfg.list){
      const item=btn('',()=>{
        selected=selected===key?null:key;
        for(const chip of legend.querySelectorAll('.atlas-chip'))chip.setAttribute('aria-pressed',String(chip===item&&selected===key));
        filter();
      },'atlas-chip');
      item.setAttribute('aria-pressed',String(selected===key));
      item.style.setProperty('--tone',tone);
      item.append(el('span','atlas-chip-mark',tag),el('span','',label));
      (mode==='groups'&&typeof key!=='number'?series:options).append(item);
    }
    legend.replaceChildren(el('p','atlas-label','Легенда · нажмите для подсветки'),options,...(series.childElementCount?[series]:[]),selection,
      el('p','atlas-footnote',cfg.note+' В ячейках: Z, символ, название и атомная масса. Массы приведены к трём знакам после запятой для удобства сравнения. В квадратных скобках — массовое число изотопа.'));
  }
  function updateMode(){
    outer.dataset.view=mode;
    for(const gap of gaps){
      const lanthanide=gap.dataset.cat==='lanth';
      const key=lanthanide?'ln':'an';
      const tone=mode==='groups'?atlasModes.groups.list.find(([id])=>id===key)[2]:lanthanide?'#b99bef':'#e98cad';
      gap.style.setProperty('--tone',tone);
    }
    try{localStorage.setItem('elementarium:atlas-mode',mode)}catch{}
    for(const item of switches.children)item.setAttribute('aria-pressed',String(item.dataset.mode===mode));
    for(const [tile,e] of tiles){
      const {key,label,tone}=atlasLook(mode,e);
      tile.dataset.viewKey=key;
      tile.style.setProperty('--tone',tone);
      tile.title=`${e.name} · ${e.s==='H'&&mode==='groups'?'Группа 1, не щелочной металл':label} · Z=${e.z} · Aᵣ ${tableMass(e.mass)}`;
      if(mode==='blocks'&&['Lu','Lr'].includes(e.s))position(tile,4,e.period+1);
      else position(tile,e.x+1,e.y+1);
    }
    updateLegend();renderPreview();filter();
  }
  function updateSubstanceSearch(matches){
    activeSubstance=matches.find(item=>item.id===chosenSubstance)??matches[0]??null;
    outer.classList.toggle('has-substance-result',Boolean(activeSubstance));
    if(!substanceResult)return;
    substanceResult.hidden=!activeSubstance;
    substanceResult.replaceChildren();
    if(!activeSubstance)return;
    const item=activeSubstance;
    const header=append(el('div','substance-match'),el('strong','',item.name+' · '+prettyFormula(item.formula)),
      el('span','muted small','В таблице выделены '+item.symbols.join(', ')));
    substanceButton=btn('Открыть вещество',()=>openSubstance(item,substanceButton),'button primary');
    const clear=btn('Снять выделение',clearSubstanceSearch,'tool-btn');
    substanceResult.append(header,append(el('div','substance-actions'),substanceButton,clear));
    if(matches.length>1){
      const options=el('div','substance-matches');
      options.setAttribute('role','group');options.setAttribute('aria-label','Найденные вещества');
      for(const match of matches){
        const option=btn(match.name+' · '+prettyFormula(match.formula),()=>{
          chosenSubstance=match.id;filter();substanceButton.focus({preventScroll:true});
        },'tool-btn');
        option.setAttribute('aria-pressed',String(match===item));options.append(option);
      }
      substanceResult.append(options);
    }
  }
  function clearSubstanceSearch(){
    input.value='';chosenSubstance=null;selected=null;userSearch=true;
    updateLegend();filter();input.focus({preventScroll:true});
  }
  function filter(){
    const raw=input.value.trim(),q=raw.toLowerCase().replaceAll('ё','е');
    const exactElementSymbol=Boolean(q)&&elements.some(e=>e.s===raw||e.name.toLowerCase().replaceAll('ё','е')===q);
    updateSubstanceSearch(task?[]:findSubstances(raw,{exactElementSymbol}));
    if(activeSubstance){
      for(const [tile,e] of tiles){
        const included=activeSubstance.symbols.includes(e.s);
        tile.classList.toggle('hit',included);
        tile.classList.toggle('dim',!included);
      }
      for(const gap of gaps)gap.hidden=true;
      selection.hidden=true;
      status.classList.add('empty-status');
      status.textContent='';
      return [];
    }
    const active=Boolean(q)||selected!==null;
    const hits=tiles.filter(([node,a])=>active&&
      (selected===null||node.dataset.viewKey===String(selected))&&
      (!q||a.name.toLowerCase().replaceAll('ё','е').includes(q)||a.s.toLowerCase().includes(q)||String(a.z)===q||(a.s==='I'&&q==='йод')));
    const matched=new Set(hits.map(([,a])=>a.s));
    if(!task){
      const matchingSeries=new Set(hits.map(([,a])=>a.cat));
      for(const gap of gaps)gap.hidden=mode==='blocks'||(active&&!matchingSeries.has(gap.dataset.cat));
      selection.hidden=selected===null;
      if(selected!==null){
        const [key,label,tone,tag=String(selected)]=atlasModes[mode].list.find(([id])=>id===selected);
        selection.style.setProperty('--tone',tone);
        selectionCode.textContent=tag;
        selectionName.textContent=label;
        const total=q?tiles.filter(([node])=>node.dataset.viewKey===String(key)).length:hits.length;
        selectionCount.textContent=q?`Найдено по запросу: ${hits.length} из ${total}`:`Выделено элементов: ${total}`;
      }
    }
    tiles.forEach(([node,a])=>{node.classList.toggle('dim',active&&!matched.has(a.s));node.classList.toggle('hit',active?matched.has(a.s):!userSearch&&picks.includes(a.s))});
    status.classList.toggle('empty-status',!active);
    status.classList.toggle('atlas-status-sr',selected!==null&&!q);
    status.textContent=q?(hits.length?`Найдено: ${hits.length}. Enter открывает первый результат.`:'Совпадений нет. Измените запрос или снимите подсветку в легенде.'):
      selected!==null?`Выделено элементов: ${hits.length}.`:'';
    return hits;
  }
  input.addEventListener('input',()=>{userSearch=true;chosenSubstance=null;filter()});
  input.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&activeSubstance){event.preventDefault();clearSubstanceSearch();return}
    if(event.key!=='Enter')return;
    event.preventDefault();
    const [first]=filter();
    if(activeSubstance)openSubstance(activeSubstance,input);
    else first?.[0].click();
  });
  append(scroll,grid);append(outer,bar,...(substanceResult?[substanceResult]:[]),scroll,legend,status);
  const tableObserver=new ResizeObserver(update);
  tableObserver.observe(scroll);
  if(!task){tableObserver.observe(bar);tableObserver.observe(substanceResult);window.addEventListener('resize',update);}
  if(task)filter();else updateMode();
  update();return outer;
}

const rotationHelp='Вращайте мышью, пальцем или клавишами со стрелками.';
function rotatable(canvas,render,{initialYaw=.62,initialPitch=.38}={}){
  let yaw=initialYaw,pitch=initialPitch,grab,frame;
  canvas.classList.add('rotatable');canvas.tabIndex=0;
  const draw=()=>render(yaw,pitch);
  const rotate=(dx,dy)=>{
    yaw+=dx;pitch+=dy;
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()});
  };
  canvas.addEventListener('pointerdown',ev=>{
    if(!ev.isPrimary||ev.button!==0)return;
    grab=[ev.pointerId,ev.clientX,ev.clientY];canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove',ev=>{
    if(grab?.[0]!==ev.pointerId)return;
    rotate((ev.clientX-grab[1])*.012,(ev.clientY-grab[2])*.012);
    grab=[ev.pointerId,ev.clientX,ev.clientY];
  });
  canvas.addEventListener('lostpointercapture',()=>{grab=null});
  canvas.addEventListener('keydown',ev=>{
    const delta={ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,.16],ArrowDown:[0,-.16]}[ev.key];
    if(delta){ev.preventDefault();rotate(...delta)}
  });
  return {draw,reset(){yaw=initialYaw;pitch=initialPitch;draw()}};
}

function occupiedOrbitalView(e,canvas,redraw,announce){
  const info=el('div','cloud-info occupied-orbitals');
  const focus=el('p','cloud-occupation');
  const contextList=el('p','muted small');
  const entries=e.orbitals.map(([n,l,k])=>({id:n+l,label:config(n+l+k)}));
  let cut=false,innerOnly=false,activeIndex=-1,paint;
  const cutButton=btn('Открыть внутренние слои',()=>{
    cut=!cut;cutButton.setAttribute('aria-pressed',String(cut));redraw();
  },'tool-btn');
  const innerButton=btn('До выбранного подуровня',()=>{
    innerOnly=!innerOnly;innerButton.setAttribute('aria-pressed',String(innerOnly));
    refresh();announce(label());redraw();
  },'tool-btn');
  cutButton.setAttribute('aria-pressed','false');
  innerButton.setAttribute('aria-pressed','false');
  function label(){
    const active=entries[activeIndex];
    return `Облака занятых орбиталей: ${e.name}. Выделен подуровень ${active?.id??''}.`;
  }
  function refresh(){
    const active=entries[activeIndex];
    focus.textContent=`Выделен подуровень ${active.label}`;
    const others=(innerOnly?entries.slice(0,activeIndex):entries.filter(entry=>entry!==active)).map(entry=>entry.label);
    contextList.textContent=others.length?`Бледнее: ${others.join(', ')}.`:'Других подуровней в этом режиме не показано.';
  }
  append(info,el('h3','','Занятые орбитали'),focus,contextList,
    append(el('div','cloud-tools occupied-tools'),innerButton,cutButton),
    el('p','muted small','Выбирайте подуровень на лесенке. В режиме «До выбранного подуровня» показаны он и те подуровни, что левее него на лесенке.'),
    el('p','muted small','Размеры и контуры условны. Это схема орбиталей, а не расчёт общей электронной плотности.'));
  return {info,label,select(id){activeIndex=entries.findIndex(entry=>entry.id===id);refresh()},
    draw(yaw,pitch,zoom){(paint??=atomCloudModel(canvas,e.z,e.orbitals))(yaw,pitch,{cut,active:entries[activeIndex]?.id,innerOnly,zoom})}};
}

function showElement(e,which='atom',startOrbit){
  const opening=document.activeElement;
  const body=el('div','dialog-body');
  const close=btn('×',()=>dialog.close(),'icon close');close.setAttribute('aria-label','Закрыть');
  const heading=el('div','element-heading'),badge=el('span','badge',e.s);badge.dataset.cat=e.cat;
  const h=el('h2','',e.name);h.id='element-title';
  const descriptor=`Период ${e.period}${e.group?` · Группа ${e.group}`:''} · ${cats[e.cat]}`;
  const latin=el('span','',e.latin),english=el('span','',e.english);
  latin.lang='la';english.lang='en';
  const names=append(el('p','element-alternate-names'),latin,document.createTextNode(' · '),english);
  append(heading,badge,append(el('div','element-heading-info'),
    append(el('div','element-name-line'),h,names),el('p','muted small',descriptor)));
  const tabs=el('div','dialog-tabs'), modelArea=el('div'), orbArea=el('div'), nucleusArea=el('div');
  let rendered=false, nucleusRendered=false;
  const atomTab=btn('Модель атома',()=>switchTo('atom'));
  const orbitTab=btn('Электронная конфигурация',()=>switchTo('orbit'));
  const nucleusTab=btn('Ядро',()=>switchTo('nucleus'));
  append(tabs,atomTab,nucleusTab,orbitTab);
  heading.append(historyButton(()=>elementStories[e.s]));
  const shellMap=new Map();
  for(const [n,,k] of e.orbitals)shellMap.set(n,(shellMap.get(n)||0)+k);
  const shells=[...shellMap.values()];
  const atomLayout=el('div','atom-layout');
  const atomText=el('div','info-card');
  append(atomText,el('h3','','Нейтральный атом'),
    el('p','',`Заряд ядра +${e.z} · ${e.z} протонов · ${e.z} электронов`),
    el('p','muted small',e.mass.startsWith('[')?`${e.mass} — массовое число одного из изотопов`:`Относительная атомная масса ${e.mass}`),
    el('h3','','Сокращённая конфигурация'),el('p','config',config(e.short)),
    el('p','muted small',`Электронов по уровням от ядра наружу: ${shells.join(' · ')}.`));
  const related=relatedSubstanceSearch(e.s);
  if(related)atomText.append(related);
  if(e.z>=104)atomText.append(el('p','muted small','Для сверхтяжёлого элемента конфигурация может быть расчётной.'));
  const figure=append(el('div','atom-figure'),atomFigure(e.z,shells),el('p','muted small','Уровни энергии'));
  append(modelArea,append(atomLayout,figure,atomText));
  append(body,close,heading,tabs,modelArea,nucleusArea,orbArea);
  dialog.replaceChildren(body);
  function switchTo(tab){
    modelArea.hidden=tab!=='atom';orbArea.hidden=tab!=='orbit';nucleusArea.hidden=tab!=='nucleus';
    atomTab.setAttribute('aria-pressed',String(tab==='atom'));orbitTab.setAttribute('aria-pressed',String(tab==='orbit'));
    nucleusTab.setAttribute('aria-pressed',String(tab==='nucleus'));
    if(tab==='nucleus'&&!nucleusRendered){nucleusRendered=true;showNucleus(nucleusArea,e)}
    if(tab==='orbit'&&!rendered){rendered=true;orbitalPanel(orbArea,e,startOrbit)}
  }
  switchTo(which);
  if(!dialog.open){dialog.showModal();close.focus();dialog.addEventListener('close',()=>{if(opening?.isConnected)opening.focus()},{once:true})}
}
const isotopicNumber=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:10,useGrouping:false});
function showNucleus(parent,e){
  const all=isotopes[e.z];
  const natural=all.filter(i=>i[2]!==null);
  const reference=Number(e.mass.replaceAll(/[^\d,]/g,'').replace(',','.'));
  const principal=natural.length?natural.reduce((a,b)=>a[2]>=b[2]?a:b):all.reduce((a,b)=>Math.abs(a[0]-reference)<=Math.abs(b[0]-reference)?a:b);
  const model=el('div','nucleus-card nucleus-model'), details=el('div','nucleus-card nucleus-details');
  const label=el('label','','Изотоп'), picker=el('select');picker.id='isotope-choice';label.htmlFor=picker.id;
  for(const [a,,percent] of natural){
    const option=el('option','',`${e.s}-${a} · ${isotopicNumber.format(percent)} %`);
    option.value=a;picker.append(option);
  }
  if(natural.length)picker.value=principal[0];
  const canvas=el('canvas');canvas.width=400;canvas.height=320;canvas.setAttribute('role','img');
  const legend=append(el('div','nucleus-legend'),el('span','nucleus-proton','Протон'),el('span','nucleus-neutron','Нейтрон'));
  const help=el('p','muted small',rotationHelp);help.id='nucleus-rotate-hint';
  canvas.setAttribute('aria-describedby',help.id);
  let draw;
  const controller=rotatable(canvas,(yaw,pitch)=>draw(yaw,pitch),{initialYaw:Math.PI/9});
  append(model,canvas,legend,btn('Сбросить поворот',()=>controller.reset(),'tool-btn nucleus-reset'),help,
    el('p','muted small','Шары показывают состав ядра. Их расположение и размеры условны. Электроны находятся вне ядра.'));
  const numbers=el('dl','nucleus-stats'), nuclide=el('div','nuclide'), selection=el('div','nucleus-selection');
  const abundance=el('p','small muted');abundance.setAttribute('role','status');
  const source=link('Данные об изотопном составе CIAAW','https://ciaaw.org/isotopic-abundances.htm');
  source.target='_blank';source.rel='noopener';
  const caption=natural.length?append(selection,label,picker):el('p','muted small',`Для примера показан изотоп ${e.s}-${principal[0]}.`);
  append(details,el('h3','','Состав ядра'),caption,nuclide,numbers,abundance,
    ...(natural.length?[el('p','small muted','Доли приблизительны и зависят от образца.'),append(el('p','small'),source)]:[]));
  function refresh(){
    const [a,mass,percent]=natural.find(i=>String(i[0])===picker.value)??principal;
    const n=a-e.z;
    nuclide.replaceChildren(append(el('span','nuclide-numbers'),el('sup','',a),el('sub','',e.z)),el('strong','',e.s));
    nuclide.setAttribute('aria-label',`${e.name}-${a}`);
    const rows=[['Протоны Z',e.z],['Нейтроны N',n],['Электроны в нейтральном атоме',e.z],['Массовое число A',a],
      ['Заряд ядра',`+${e.z}`],['Масса атома изотопа',`${isotopicNumber.format(mass)} а.е.м.`]];
    if(percent!==null)rows.push(['Природная доля',`${isotopicNumber.format(percent)} %`]);
    numbers.replaceChildren(...rows.map(([t,v])=>append(el('div'),el('dt','',t),el('dd','',v))));
    abundance.textContent=natural.length?'У изотопов одного элемента число протонов одинаковое, число нейтронов различается.':'Для этого элемента в справочнике нет стандартных природных долей изотопов.';
    canvas.setAttribute('aria-label',`Модель ядра ${e.name}-${a}. Протонов: ${e.z}. Нейтронов: ${n}.`);
    draw=nucleusModel(canvas,e.z,a);
    controller.draw();
  }
  picker.addEventListener('change',refresh);
  append(parent,append(el('div','nucleus-layout'),model,details));
  refresh();
}
function orbitalPanel(parent,e,start){
  const pane=el('div','orbit-layout'),diagram=el('div','orbit-card'), cloud=el('div','cloud-panel');
  const title=el('h3'), orbitalChoices=el('div','chips'), rows=new Map(), occupation=el('p','cloud-occupation');
  const description=el('p','muted small');
  const canvas=el('canvas');canvas.width=570;canvas.height=420;
  canvas.setAttribute('role','img');canvas.tabIndex=0;
  const zoomSteps=[.5,.75,1,1.5,2,3,4,6,8,12,16,24,32];
  const commonExtent=Math.max(...e.orbitals.map(([n,l])=>orbitalExtent(n,l)));
  let zoomIndex=2,commonScale=false,extentRatio=1,mode='orbital',hasNodes=false,draw,singleLabel;
  const context=canvas.getContext('2d');
  const controller=rotatable(canvas,(yaw,pitch)=>{
    const zoom=zoomSteps[zoomIndex];
    context.save();
    try{
      if(mode==='occupied')occupied.draw(yaw,pitch,zoom);
      else draw(yaw,pitch,mode==='slice',zoom*(commonScale?extentRatio:1));
    }finally{context.restore()}
  });
  const redraw=controller.draw;
  const announce=label=>canvas.setAttribute('aria-label',label);
  const occupied=occupiedOrbitalView(e,canvas,redraw,announce);
  const modes=[
    ['orbital','Точечное облако'],
    ['slice','Карта плотности'],
    ['occupied','Занятые орбитали']
  ].map(([id,label])=>[id,btn(label,()=>pickView(id),'tool-btn')]);
  function pickView(value){
    mode=value;
    const slice=mode==='slice';
    cloud.classList.toggle('is-slice',slice);
    for(const [id,button] of modes)button.setAttribute('aria-pressed',String(id===mode));
    cloudInfo.hidden=mode==='occupied';
    occupied.info.hidden=mode!=='occupied';
    announce(mode==='occupied'?occupied.label():singleLabel);
    hint.textContent=slice?'Карта показывает плотность вероятности в плоскости через ядро. Поворачивая её, вы меняете плоскость. Чем ярче, тем выше плотность.':'Каждая точка — возможное положение электрона, а не отдельный электрон. Где больше точек, там выше плотность вероятности.';
    nodeHint.hidden=!slice||!hasNodes;
    syncZoom();
    redraw();
  }
  const hint=el('p','muted small');
  const nodeHint=el('p','muted small','На срезе радиальные узлы отмечены пунктиром.');
  const reset=btn('Сброс',()=>{zoomIndex=2;syncZoom();controller.reset()},'tool-btn');
  reset.title='Вернуть исходный ракурс и зум';
  const zoomStatus=el('span','orbital-zoom-value');
  zoomStatus.setAttribute('role','status');
  const zoomOut=btn('−',()=>changeZoom(-1),'tool-btn'),zoomIn=btn('+',()=>changeZoom(1),'tool-btn');
  zoomOut.setAttribute('aria-label','Уменьшить облако');zoomIn.setAttribute('aria-label','Увеличить облако');
  const fixed=btn('Общий масштаб',()=>{commonScale=!commonScale;syncZoom();redraw()},'tool-btn');
  const scaleNote=el('p','muted small orbital-scale-note');
  function syncZoom(){
    zoomStatus.textContent=`${zoomSteps[zoomIndex]*100}%`;
    zoomOut.disabled=zoomIndex===0;zoomIn.disabled=zoomIndex===zoomSteps.length-1;
    fixed.disabled=mode==='occupied';
    fixed.setAttribute('aria-pressed',String(commonScale&&mode!=='occupied'));
    fixed.title=mode==='occupied'?'В схеме занятых орбиталей размеры условны':'Сравнить модельные размеры подуровней';
    scaleNote.textContent=mode==='occupied'?'В этой схеме зум меняет размер рисунка.':commonScale?
      'Один масштаб для всех подуровней этого атома в модели водорода. Это не измерение атомного радиуса.':
      'Сейчас размер автоматически подбирается для каждого подуровня. Включите общий масштаб для сравнения.';
  }
  function changeZoom(delta){
    zoomIndex=Math.max(0,Math.min(zoomSteps.length-1,zoomIndex+delta));
    syncZoom();redraw();
  }
  const zoomTools=append(el('div','cloud-tools orbital-zoom'),zoomOut,zoomStatus,zoomIn,fixed);
  zoomTools.setAttribute('role','group');zoomTools.setAttribute('aria-label','Масштаб облака');
  const tools=append(el('div','cloud-tools orbital-view-tools'),...modes.map(([,button])=>button),reset);
  tools.setAttribute('role','group');tools.setAttribute('aria-label','Режим визуализации');
  canvas.setAttribute('aria-describedby','cloud-rotation-hint');
  const rotateHint=el('p','muted small cloud-rotate-hint',rotationHelp);
  rotateHint.id='cloud-rotation-hint';
  const strip=el('div','orbit-scroll'), steps=el('div','orbit-steps');
  strip.tabIndex=0;
  strip.setAttribute('role','region');
  strip.setAttribute('aria-label','Орбитальная лесенка. При необходимости прокручивайте вправо.');
  diagram.append(el('p','muted small','Ячейка — орбиталь, стрелка — электрон. Верхний индекс показывает число электронов на подуровне. Нажмите на ступеньку, чтобы увидеть облака.'));
  for(const [index,[n,l,k]] of e.orbitals.entries()){
    const id=n+l;
    const selector=btn('',()=>select(id),'orbital-row');
    selector.style.setProperty('--step',index);
    selector.setAttribute('aria-label',`Облака подуровня ${id} · электронов: ${k}`);
    const cells=el('span','orbital-cells');
    cells.setAttribute('aria-hidden','true');
    for(let i=0;i<shapes[l].length;i++){
      const s=(i<k?'↑':'')+(i+shapes[l].length<k?'↓':'');
      cells.append(el('span','orbital-box',s));
    }
    const label=el('span','orbital-label',id);
    label.append(el('sup','',k));
    append(steps,append(selector,cells,label));
    rows.set(id,{selector,n,l,k});
  }
  append(diagram,append(strip,steps));
  const phases=append(el('div','cloud-phases'),el('span','cloud-positive','Фаза +'),el('span','cloud-negative','Фаза −'));
  const phaseInfo=append(el('details','phase-explainer'),el('summary','','Что такое фаза?'),
    el('p','small','Волновая функция описывает электрон как волну. «+» и «−» здесь похожи на гребень и впадину: это разные знаки волны, а не разные заряды.'),
    el('p','small','Чтобы получить плотность вероятности, волновую функцию возводят в квадрат. Поэтому при одинаковой величине знаки «+» и «−» дают одинаковую плотность. Там, где функция равна нулю, находится узел. При наложении волн одинаковые знаки усиливают друг друга, противоположные могут гасить.'));
  const modelNote=el('p','muted small');
  const cloudInfo=append(el('div','cloud-info'),title,orbitalChoices,occupation,description,hint,nodeHint,phases,phaseInfo,modelNote);
  append(cloud,append(el('div','cloud-viewer'),tools,zoomTools,canvas,rotateHint,scaleNote),cloudInfo,occupied.info);
  append(parent,append(pane,diagram,cloud));
  function select(id){
    occupied.select(id);
    const {n,l,k}=rows.get(id),size=shapes[l].length;
    extentRatio=orbitalExtent(n,l)/commonExtent;
    const nodes=n-'spdf'.indexOf(l)-1;
    hasNodes=nodes>0;
    const options=shapes[l].map((name,i)=>[i,name]);
    if(size>1)options.unshift([null,'Весь подуровень']);
    const controls=options.map(([i,name])=>[i,btn(name,()=>paint(i),'tool-btn')]);
    const paint=i=>{
      controls.forEach(([j,b])=>b.setAttribute('aria-pressed',String(i===j)));
      const total=i===null;
      phases.hidden=total;phaseInfo.hidden=total;
      modelNote.textContent=total?'Видна сумма плотностей занятых орбиталей этого подуровня, без внутренних подуровней. Формы рассчитаны по модели водорода.':
        'Оба цвета относятся к выбранной орбитали. Например, пятно в центре 2s — часть 2s, а не облако 1s. Формы рассчитаны по модели водорода.';
      const count=Number(i<k)+Number(i+size<k);
      occupation.textContent=total?`Электронов на подуровне: ${k}`:count===0?'Орбиталь свободна':count===1?'↑ На орбитали 1 электрон':'↑↓ На орбитали 2 электрона';
      singleLabel=total?`Плотность электронов подуровня ${id}. ${occupation.textContent}.`:
        `Распределение вероятности для орбитали ${shapes[l][i]} подуровня ${id}. ${occupation.textContent}.`;
      const shape={s:'Сферическая форма.',p:'Две доли, разделённые узловой плоскостью.',d:'Форма зависит от орбитали: у большинства четыре доли.',f:'Семь орбиталей со сложными формами.'}[l];
      description.textContent=total?`Радиальных узлов: ${nodes}. Фаза показана только для отдельной орбитали.`:`${shape} Радиальных узлов: ${nodes}.`;
      draw=orbitalCloud(canvas,n,l,i,k);
      pickView(mode);
    };
    rows.forEach(({selector},key)=>selector.setAttribute('aria-pressed',String(id===key)));
    title.replaceChildren(document.createTextNode(`Облака подуровня ${id}`),el('sup','',k));
    title.setAttribute('aria-label',`Облака подуровня ${id}`);
    orbitalChoices.replaceChildren(...controls.map(([,button])=>button));
    paint(size>1?null:0);
  }
  select(rows.has(start)?start:[...rows.keys()].at(-1));
}

function makeQuestion(a,q,i,sideUpdate,preview){
  const card=el('article','question');card.dataset.question=q.id;
  const title=el('h3','',`${i+1}. ${q.title}`);
  const para=el('p','',q.prompt);
  append(card,title,para);
  const resources=el('div','resources');
  for(const s of q.elements??[]){
    const data=bySymbol.get(s);
    resources.append(btn(q.orbit?`${s} · ${q.orbit}`:`Модель ${s}`,()=>showElement(data,q.orbit?'orbit':'atom',q.orbit),'button'));
  }
  if(q.figure){
    const block=append(el('div','task-diagram'),el('h4','',q.figure.title),el('p','molecule',q.figure.formula),el('p','small muted',q.figure.note));
    block.hidden=true;
    const toggle=btn('Открыть схему',()=>{block.hidden=!block.hidden;toggle.setAttribute('aria-expanded',String(!block.hidden));toggle.textContent=block.hidden?'Открыть схему':'Скрыть схему'},'button figure-btn');
    block.id=`figure-${q.id}`;toggle.setAttribute('aria-controls',block.id);toggle.setAttribute('aria-expanded','false');
    append(resources,toggle);append(card,resources,block);
  } else if(resources.childElementCount)card.append(resources);
  if(preview){
    const options=append(el('ol','preview-options'),...q.options.map(option=>el('li','',option)));
    const key=append(el('details','preview-key'),el('summary','','Ответ и разбор'),
      el('p','',`Верный ответ — ${q.answer+1}. ${q.options[q.answer]}`),el('p','',q.explain),
      el('h4','','Подсказка ученику'),el('p','muted',q.hint));
    return append(card,options,key);
  }
  const note=work(a).comments?.[q.id];
  if(note)card.append(teacherNote(note));
  const form=el('form'), field=el('fieldset'), msg=el('p','feedback');
  title.id=`question-${q.id}`;field.setAttribute('aria-labelledby',title.id);
  msg.id=`feedback-${q.id}`;msg.setAttribute('role','status');
  const submit=el('button','button primary','Проверить ответ');
  submit.type='submit';submit.setAttribute('aria-describedby',msg.id);
  const inputs=q.options.map((o,j)=>{
    const radio=el('input');radio.type='radio';radio.name=q.id;radio.value=j;
    field.append(append(el('label','option'),radio,el('span','',o)));return radio;
  });
  const restore=()=>{
    const r=work(a).answers[q.id];
    if(!r)return;
    inputs[r.choice].checked=true;
    msg.textContent=r.correct?`Верно. ${r.feedback??q.explain}`:`Проверь ещё раз. ${r.feedback??q.hint}`;
    msg.classList.toggle('ok',r.correct);
    submit.textContent=r.correct?'Ответ принят':'Проверить ещё раз';
    submit.disabled=r.correct;field.disabled=r.correct;
  };
  restore();
  if(viewing){field.disabled=true;submit.disabled=true}
  form.addEventListener('submit',async ev=>{
    ev.preventDefault();
    const j=inputs.findIndex(r=>r.checked);
    if(j<0){msg.textContent='Выбери один вариант и нажми «Проверить ответ».';return}
    const answers=work(a).answers, prev=answers[q.id];
    if(prev?.correct)return;
    const answer={choice:j,correct:j===q.answer,attempts:(prev?.attempts??0)+1,firstChoice:prev?.firstChoice??j};
    if(hosted()){
      submit.disabled=true;field.disabled=true;
      try{
        const result=await api('student/draft',{assignment:a.id,question:q.id,answer});
        answers[q.id]=result.answer;
      }catch(error){msg.textContent=error.message;msg.classList.remove('ok');return}
      finally{submit.disabled=false;field.disabled=false}
    }else{answers[q.id]=answer;save()}
    restore();sideUpdate();
  });
  return append(card,append(form,field,submit,msg));
}

function exportReport(a){
  const all=questionsOf(a), answers=work(a).answers;
  const lines=[
    'science_sicktion — отчёт для преподавателя',a.title,
    `Зачтено заданий: ${solved(a)} из ${all.length}.`,'',
    'Что подтвердили ответы с выбором вариантов:'
  ];
  const passed=all.filter(q=>answers[q.id]?.correct);
  lines.push(...(passed.length?passed.map(q=>`• ${answers[q.id].evidence??q.evidence??q.title} (${answers[q.id].attempts===1?'верно с первой попытки':'верно после подсказки'}, попыток: ${answers[q.id].attempts})`):['• Пока нет зачтённых ответов.']));
  const pending=all.filter(q=>!answers[q.id]?.correct);
  if(pending.length)lines.push('','Что в этой работе пока не подтверждено:',...pending.map(q=>`• ${q.title}`));
  lines.push('','Что не проверялось:',...a.unchecked.map(t=>`• ${t}`),'','Отчёт не подтверждает самостоятельность выполнения.','');
  const url=URL.createObjectURL(new Blob(['\uFEFF',lines.join('\n')],{type:'text/plain;charset=utf-8'}));
  const aTag=link('Скачать',url);aTag.download=`science_sicktion-${a.id}-report.txt`;
  document.body.append(aTag);aTag.click();aTag.remove();setTimeout(()=>URL.revokeObjectURL(url),15000);
}

async function openHomework(a,requested,version){
  if(hosted()&&!session.teacher){
    const target=$('#view-homework');
    target.replaceChildren(el('p','muted','Загружаем ответы…'));
    try{
      const {answers,comments,memo}=await api('student/draft?assignment='+encodeURIComponent(a.id));
      if(version!==routing)return;
      work(a).answers=answers;work(a).comments=comments;
      if(a.subject==='biology')a.memo=memo;
    }catch(e){if(version===routing)target.replaceChildren(el('p','feedback',e.message),btn('Попробовать снова',route));return}
  }
  showHomework(a,requested);
}
function showHomework(a,requested){
  const host=$('#view-homework');
  const biology=a.subject==='biology', draft=a===teacherDraft;
  const base=biology?'#biology/homework/':`#homework/${a.id}/`;
  const total=questionsOf(a).length;
  const preview=hosted()&&session.teacher;
  const nextUnfinished=preview?0:a.parts.findIndex(p=>solved(a,p.questions)!==p.questions.length);
  const parsed=/^\d+$/.test(requested??'')?Number(requested)-1:-1;
  const part=requested==='result'?-1:(parsed>=0&&parsed<a.parts.length?parsed:nextUnfinished);
  const header=append(el('div','route-header'),
    el('p','eyebrow',biology?`БИОЛОГИЯ · ДЗ № ${a.number} · ${a.duration}`:`${draft?'ДОПОЛНИТЕЛЬНАЯ РАБОТА':a===current?'ТЕКУЩАЯ РАБОТА':'АРХИВНАЯ РАБОТА'} / ${a.number} · ${a.duration}`),
    el('h1','section-title',a.title),el('p','intro',a.description));
  if(a.due)header.append(el('p','eyebrow',deadline(a.due)));
  const side=el('aside','home-side'), status=el('p','muted small'),meter=append(el('div','meter'),el('div'));meter.setAttribute('aria-hidden','true');
  const storage=el('p','small muted');
  if(preview){
    header.prepend(el('p','eyebrow','ПРОСМОТР УЧИТЕЛЯ'));
    append(side,el('h2','','Части работы'),el('p','muted',`Всего заданий: ${total}`));
  }else append(side,el('h2','','Маршрут'),status,meter);
  const routeLinks=a.parts.map((p,i)=>{
    const node=link(`${i+1}. ${p.title}`,base+(i+1),'route-link');
    if(i===part)node.setAttribute('aria-current','step');
    node.append(el('small'));side.append(node);return node;
  });
  if(!preview&&work(a).comments){
    const notes=questionsOf(a).filter(q=>work(a).comments[q.id]);
    if(notes.length){
      const box=append(el('details','teacher-note'),el('summary','','Комментарии учителя · '+notes.length));
      for(const q of notes){
        const index=a.parts.findIndex(p=>p.questions.includes(q));
        box.append(link(q.title,base+(index+1),'route-link'),el('p','',work(a).comments[q.id]));
      }
      header.append(box);
    }
  }
  const resultLabel=preview?'Памятка':'Памятка и отчёт';
  const result=link(resultLabel,base+'result','route-link');if(part===-1)result.setAttribute('aria-current','step');
  side.append(result);
  if(preview)append(side,biology?link('К биологии','#biology','button'):link('К таблице','#chemistry','button'),link('В кабинет учителя','#teacher','button'));
  else side.append(storage);
  const content=el('section','lesson');
  let completeLabel;
  function refresh(){
    const n=solved(a);
    status.textContent=`Зачтено: ${n} из ${total}`;meter.firstChild.style.width=`${n/total*100}%`;
    routeLinks.forEach((v,i)=>{const qs=a.parts[i].questions;v.lastChild.textContent=`${solved(a,qs)} из ${qs.length}`});
    storage.textContent=hosted()?'Проверенные ответы сохраняются в аккаунте.':storageWorks?'Ответы остаются в этом браузере.':'Хранилище недоступно. Не закрывай вкладку до экспорта.';
    if(completeLabel)completeLabel.textContent=solved(a,a.parts[part].questions)===a.parts[part].questions.length?'Часть завершена.':'Можно вернуться к любому заданию позже.';
  }
  if(part===-1&&preview){
    append(content,el('h2','','Памятка'),list(a.memo),el('h3','','Что не проверялось'),list(a.unchecked));
  }else if(part===-1){
    const n=solved(a);
    append(content,el('h2','',n===total?'Работа пройдена':'Памятка и отчёт'),
      el('p','lesson-intro',n===total?`Зачтено ${n} из ${total} заданий. ${hosted()?'Можно отправить работу учителю.':'Скачай отчёт и передай его преподавателю.'}`:`Зачтено ${n} из ${total}. Можно вернуться к оставшимся заданиям или скачать промежуточный отчёт.`),
      ...(a.memo?[el('h3','','Что стоит запомнить'),list(a.memo)]:[el('p','muted','Памятка откроется после зачёта всех заданий.')]),
      el('h3','','Что не проверялось'),list(a.unchecked),
      btn('Скачать отчёт (.txt)',()=>exportReport(a),'button primary'),
      el('p','small muted report-note',hosted()?'Можно скачать копию отчёта. Чтобы учитель увидел работу, нажми «Сдать ДЗ».':'Сайт не отправляет отчёт. Файл остаётся на твоём устройстве.'));
    if(hosted())content.append(submissionCard(a,session,!viewing&&n===total));
  }else{
    const p=a.parts[part], qs=el('div','questions');
    append(content,el('p','eyebrow',`ЧАСТЬ ${part+1} ИЗ ${a.parts.length}`+(p.minutes?' · '+p.minutes+' мин':'')),el('h2','',p.title),el('p','lesson-intro',p.intro));
    if(!biology){
      const details=append(el('details','table-details'),el('summary','','Таблица для заданий этой части'));
      details.addEventListener('toggle',()=>{if(details.open&&details.childElementCount===1)details.append(makeTable(true,[...new Set(p.questions.flatMap(q=>q.elements??[]))]))});
      content.append(details);
    }
    content.append(qs);
    for(const [i,q] of p.questions.entries())qs.append(makeQuestion(a,q,i,refresh,preview));
    const controls=el('div','lesson-bottom');
    if(part>0) controls.append(link('Предыдущая часть',base+part,'button'));
    controls.append(part+1<a.parts.length?link('Следующая часть',base+(part+2),'button'):link(resultLabel,base+'result','button primary'));
    content.append(controls);completeLabel=el('p','muted small');content.append(completeLabel);
  }
  if(!preview)refresh();
  host.replaceChildren(header,append(el('div','home-layout'),side,content));
}

function showArchive(){
  if(!current){$('#view-archive').replaceChildren(el('p','intro','Открытых работ пока нет'));return}
  const target=$('#view-archive'), archive=assignments.filter(a=>a!==current);
  const item=a=>append(el('article','archive-item'),el('h3','',a.title),
    el('p','muted small',`${a.duration} · ${hosted()?'':'зачтено на этом устройстве '}${hosted()?questionsOf(a).length+' заданий':solved(a)+' из '+questionsOf(a).length}`),
    link('Открыть задания',`#homework/${a.id}`,'button'));
  const arch=append(el('section','archive-card'),el('h2','','Домашние работы'),
    el('p','eyebrow','ТЕКУЩАЯ'),item(current),el('p','eyebrow','ПРЕДЫДУЩИЕ'),
    ...(archive.length?archive.map(item):[el('p','muted','Это первая работа. После смены задания она появится здесь.')]));
  target.replaceChildren(append(el('div','route-header'),el('p','eyebrow','ПРАКТИКУМ'),el('h1','section-title','Архив домашних работ')),arch);
}
function showTeacher(){
  const target=$('#view-teacher');
  if(!hosted()&&!teacherUnlocked){
    const header=append(el('div','route-header'),el('p','eyebrow','РЕЖИМ УЧИТЕЛЯ'),el('h1','section-title','Вход для учителя'));
    const form=el('form','archive-card teacher-form'),label=el('label','','ПИН-код учителя'), input=el('input');
    const feedback=el('p','feedback');
    input.type='password';input.id='teacher-pin';input.inputMode='numeric';input.autocomplete='off';input.maxLength=5;input.required=true;
    label.htmlFor=input.id;feedback.id='teacher-feedback';feedback.setAttribute('role','status');
    input.setAttribute('aria-describedby',feedback.id);
    const submit=el('button','button primary','Войти');
    append(form,el('p','muted','Введите пятизначный ПИН-код, чтобы открыть сводку по заданиям.'),label,input,submit,feedback);
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      if(!/^[0-9]{5}$/.test(input.value)){
        feedback.textContent='Введите ровно пять цифр.';input.focus();return;
      }
      submit.disabled=true;
      try{
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input.value));
        if(!form.isConnected||location.hash!=='#teacher')return;
        const hex=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
        if(hex!==teacherPinDigest){
          feedback.textContent='Неверный ПИН-код. Попробуйте ещё раз.';
          input.select();input.focus();return;
        }
        setTeacherAccess(true);showTeacher();$('#teacher-title').focus();
      }catch{
        feedback.textContent='Не удалось проверить ПИН-код. Откройте сайт по HTTPS.';
      }finally{submit.disabled=false}
    });
    target.replaceChildren(header,form);
    return;
  }
  const title=el('h1','section-title','Кабинет учителя');
  title.id='teacher-title';title.tabIndex=-1;
  const header=append(el('div','route-header'),el('p','eyebrow','РЕЖИМ УЧИТЕЛЯ'),title,
    el('p','intro',hosted()?'Создавайте аккаунты учеников и смотрите отчёты по сданным работам.':'Текущее задание и сводка для подготовки следующей работы. Ответы учеников сюда не передаются.'));
  const currentCard=append(el('section','archive-card teacher-current'),el('h2','','Текущая домашняя работа'),
    el('h3','',current.title),el('p','muted',current.description),
    el('p','muted small',`Частей: ${current.parts.length} · заданий: ${questionsOf(current).length} · ${current.duration}`),
    link(hosted()?'Посмотреть задания':'Открыть в режиме ученика',`#homework/${current.id}`,'button'));
  const topics=append(el('section','archive-card'),el('h2','','Сводка для подготовки ДЗ'),
    el('p','muted','Что проверялось в опубликованных работах и какие темы остались за рамками.'));
  const bio=session.biologyHomework;
  const catalog=[...assignments,...(teacherDraft?[teacherDraft]:[]),...(bio?[bio]:[])];
  for(const a of [current,...assignments.filter(x=>x!==current),...(bio?[bio]:[])]){
    const details=el('details','archive-item teacher-topics');details.open=a===current;
    append(details,el('summary','',`${a.subject==='biology'?'Биология':'Химия'} · ДЗ ${a.number} · ${a.title}`),el('h3','','Что проверяется'),list(a.coverage),
      el('h3','','Что не проверялось'),list(a.unchecked));
    topics.append(details);
  }
  const exit=btn('Выйти из кабинета',()=>chooseRole(false));
  if(hosted())target.replaceChildren(header,append(el('div','archive-grid'),studentAccounts(),currentCard,...(teacherDraft?[draftCard()]:[]),...(bio?[biologyCard(bio)]:[])),teacherReports(catalog,current),topics,accountActions());
  else target.replaceChildren(header,append(el('div','archive-grid'),currentCard,topics),append(el('div','teacher-actions'),exit));
}
async function route(){
  const version=++routing,pieces=location.hash.slice(1).split('/');
  const [raw,id,part]=pieces;
  const bioTask=raw==='biology'&&id==='homework';

  const egeSubject=id==='ege'&&['chemistry','biology','physics'].includes(raw)?raw:null;
  let active=['biology','physics','archive','homework','teacher','login','account'].includes(raw)?raw:'table';
  if(hosted()&&subjectFor(active)&&!canStudy(subjectFor(active))){navigate('#'+firstSubject());return;}
  if(bioTask&&!session.biologyHomework){navigate('#biology');return}
  if((egeSubject&&!enabled(egeSubject,'ege'))||
     (raw==='chemistry'&&id==='lab'&&!chemistryAccess('lab'))||
     (raw==='physics'&&id==='atlas'&&!enabled('physics','atlas'))||
     (raw==='biology'&&['oge','intro'].includes(id)&&!biologyAccess(id))||
     (['homework','archive'].includes(raw)&&!chemistryAccess('homework'))){
    navigate('#'+firstSubject());return;
  }
  if(drawer.open)drawer.close();
  if(hosted()&&active==='teacher'&&!session.teacher){navigate('#account');return;}
  const teacher=active==='teacher';
  if(!teacher){
    studentRoute=raw==='main'?studentRoute:(location.hash||'#table');
    try { sessionStorage.setItem(studentRouteKey,studentRoute); }catch{}
    if(teacherUnlocked)setTeacherAccess(false);
    $('#view-teacher').replaceChildren();
  }
  if(service.mode==='external'&&!['table','biology','physics'].includes(active)){
    const dest=new URL(service.origin);
    dest.hash=active==='teacher'?'#teacher':location.hash;
    location.assign(dest.href);return;
  }
  let wantedRole='student',studentTarget='#homework';
  if(hosted()){
    if(teacher&&!session.teacher){active='login';wantedRole='teacher'}
    else if(['homework','archive','account'].includes(active)&&(!session.signedIn||(session.teacher&&active!=='homework'))){
      if(active==='homework'||active==='archive')studentTarget=location.hash;
      active='login';
    }else if(active==='login'&&session.signedIn){
      navigate(session.teacher?'#teacher':'#account');return;
    }else if(active==='login'&&id==='teacher')wantedRole='teacher';
  }
  const chem=raw==='chemistry'&&id==='lab';
  homeworkButton.hidden=!chemistryAccess('homework')||chem||Boolean(egeSubject)||!['table','homework','archive'].includes(active);
  const subject=active==='biology'||active==='physics'?active:'chemistry';
  const brandSubject=canStudy(subject)?subject:subjectFor(firstSubject());
  document.body.dataset.subject=brandSubject??'biology';
  if(subject!=='biology'||egeSubject||bioTask)biologyExplorer?.pause();
  const logo=$('#subject-logo'), logoPath=brandSubject?'art/brand/'+brandSubject+'.webp':'icon.svg';
  if(logo.getAttribute('src')!==logoPath)logo.setAttribute('src',logoPath);
  logo.closest('a').href='#'+firstSubject();
  const earthButton=$('#earth-open');
  if(earthButton)earthButton.hidden=active!=='physics'||!canStudy('physics')||!enabled('physics','explore');
  if(earthButton&&!earthButton.hidden&&['earth','demo'].includes(id)){
    const frame=$('.earth-mode iframe');
    if(!frame)earthButton.click();
    else frame.dispatchEvent(new CustomEvent('earth-navigate',{detail:earthPath()}));
  }
  $('.role-switch').hidden=integrated();
  $('#account-nav').hidden=!integrated();
  $('#account-nav').href=session.signedIn?(session.teacher?'#teacher':'#account'):'#login';
  $('#account-nav').textContent=session.signedIn?(session.teacher?'Кабинет учителя':'Мой аккаунт'):'Войти';
  $('#mode-student').setAttribute('aria-pressed',String(!teacher));
  $('#mode-teacher').setAttribute('aria-pressed',String(teacher));
  const atlas=active==='physics'&&id==='atlas';
  const view=bioTask?'homework':(session.teacher||session.sections)&&raw==='biology'&&id==='intro'?'intro':chem?'chemistry-'+id:atlas?'physics-atlas':egeSubject?'ege':active;
  for(const name of ['intro','chemistry-lab','physics-atlas','ege','table','biology','physics','homework','archive','teacher','login','account'])$('#view-'+name)?.toggleAttribute('hidden',name!==view);
  document.querySelectorAll('[data-nav]').forEach(n=>{if(n.dataset.nav===active||(n.dataset.nav==='table'&&['homework','archive'].includes(active)))n.setAttribute('aria-current','page');else n.removeAttribute('aria-current')});
  if(!chem)updateReturn?.(view);
  if(bioTask)return openHomework(session.biologyHomework,part,version);
  if(view==='intro'){
    const {mountIntro}=await import('./biology-intro.js');
    if(version===routing)mountIntro($('#view-intro'),session.teacher,session.living);
    return;
  }
  if(chem){
    const host=$('#view-'+view);
    if(!host.hasChildNodes()){
      const {mountLab}=await import('./chemistry-lab.js');
      if(version===routing)mountLab(host);
    }
    if(version===routing){
      updateReturn?.(view);
      const selector=host.querySelector('.cl-picker select');
      if([...selector.options].some(o=>o.value===part)){
        selector.value=part;selector.dispatchEvent(new Event('change'));
      }
      if(!host.querySelector('nav'))host.prepend(append(el('nav','discovery-row'),el('h1','','Лаборатория'),link(chemistryAccess('table')?'К таблице →':'К химии →','#table','exam-entry')));
    }
    return;
  }
  if(atlas){
    const {mountSchoolPhysics}=await import('./physics-school.js');
    if(version!==routing)return;
    physicsSchool??=mountSchoolPhysics($('#view-physics-atlas'),hosted());
    physicsSchool.show(part);return;
  }
  if(egeSubject){
    const {mountEge}=await import('./ege.js');
    if(version!==routing)return;
    const host=$('#view-ege');
    let course=egeCourses.get(egeSubject);
    if(!course){
      const panel=el('div'),page=el('div');
      page.append(link('← К предмету','#'+active,'exam-entry'),panel);
      course={page,controller:mountEge(panel,egeSubject,hosted())};
      egeCourses.set(egeSubject,course);
    }
    host.replaceChildren(course.page);
    course.controller.load();return;
  }
  if(active==='table'){
    if(!chemistryAccess('table'))return;
    if(!tableMounted){
      $('#table-target').append(makeTable());
      if(chemistryAccess('game'))$('.chemistry-study-actions')?.prepend(historyButton(()=>['Пустые места в таблице','В 1869 году Дмитрий Менделеев расположил элементы по сходству свойств и атомной массе. Некоторые клетки он оставил пустыми. Проверить его догадку удалось в 1875 году, когда Поль Эмиль Лекок де Буабодран обнаружил галлий. Сравни положение Ga и Al в одном столбце — именно сходство с алюминием помогло предсказать свойства галлия.','Королевское химическое общество · История таблицы','https://periodic-table.rsc.org/history']));
      tableMounted=true;
    }
  }else if(active==='biology'){
    const mountOge=biologyAccess('oge')?(await import('./biology-oge.js')).mountOge:null;
    if(!biologyAccess('explore')){
      if(!mountOge&&biologyAccess('homework')){
        const task=session.biologyHomework;
        $('#biology-explorer').replaceChildren(task?biologyCard(task):el('p','intro','Открытых работ по биологии пока нет.'));
      }
      if(mountOge&&!biologyExplorer){
        const course=mountOge($('#biology-explorer'),{online:hosted()});
        biologyExplorer={pause(){},openPreparation:()=>course.load()};
        const entry=$('#biology-oge-entry');
        entry.disabled=false;entry.onclick=biologyExplorer.openPreparation;
        course.load();
      }
      return;
    }
    const {mountBiology}=await import('./biology-explorer.js');
    if(version===routing){
      biologyExplorer??=mountBiology($('#biology-explorer'),{online:hosted(),mountOge});
      if(id==='oge')biologyExplorer.openPreparation();
      else biologyExplorer.resume();
    }
    return;
  }else if(active==='physics'){
    if(!enabled('physics','explore'))return;
    const {mountPhysics}=await import('./physics-explorer.js');
    if(version===routing)physicsExplorer??=mountPhysics($('#physics-explorer'));
    return;
  }
  else if(active==='homework'){
    if(!current){$('#view-homework').replaceChildren(el('p','intro','Открытых работ пока нет'));return}
    if(id&&!assignments.some(a=>a.id===id)&&id!==teacherDraft?.id){
      $('#view-homework').replaceChildren(el('p','intro','Работа недоступна.'),link('К текущей работе','#homework','button'));
      return;
    }
    const a=teacherDraft&&id===teacherDraft.id?teacherDraft:assignments.find(x=>x.id===id)||current;
    return openHomework(a,part,version);
  }else if(active==='teacher')showTeacher();
  else if(active==='login'){
    $('#view-login').replaceChildren(el('p','eyebrow','ЛИЧНЫЙ ДОСТУП'),el('h1','section-title','Учебный аккаунт'),loginCard(wantedRole,studentTarget));
  }else if(active==='account'){
    const {firstName,lastName}=session.profile;
    $('#view-account').replaceChildren(el('p','eyebrow','РЕЖИМ УЧЕНИКА'),el('h1','section-title','Мой аккаунт'),
      append(el('section','archive-card account-row'),el('h2','',firstName+' '+lastName),...(canStudy('chemistry')&&chemistryAccess('homework')?[link('Открыть домашнюю работу','#homework','button primary')]:[]),
        ...(session.biologyHomework?[link('ДЗ по биологии','#biology/homework','button primary')]:[])),
      journalPanel(),accountActions());
  }else showArchive();
}
// Keep the lesson mounted and the globe completely unloaded until requested.
function earthPath(){
  const [,section,...parts]=location.hash.split('/');
  if(section==='demo'){
    const [old='v4']=parts;
    // Keep links from assignments working without mounting retired models.
    if(['v2','v3','v4','pamir'].includes(old))return 'cell/animal';
    if(['forest','australia','ocean','taiga','magadi'].includes(old))return 'cell/'+old;
    return 'cell/animal/part/'+(old==='mito-v2'?'mito':old);
  }
  return section==='earth'?parts.join('/'):'';
}
function bindEarthMode(){
  const open=$('#earth-open');
  if(!open)return;
  const launch=(destination='')=>{
    if($('.earth-mode')||!canStudy('physics')||!enabled('physics','explore'))return;
    const previous=document.activeElement;
    const origin=/^#physics\/(earth|demo)(\/|$)/.test(location.hash)?'#physics':location.hash;
    const fromBiology=origin.startsWith('#biology')&&biologyExplorer;
    if(fromBiology)biologyExplorer.pause();
    const modal=el('dialog','earth-mode');
    modal.setAttribute('aria-label','Земля');
    const close=btn('×',()=>modal.close(),'earth-close');
    close.id='earth-close';
    close.title='Вернуться к занятию';
    close.setAttribute('aria-label',close.title);
    const frame=el('iframe');
    frame.name='earth';
    frame.title='Интерактивная Земля';
    frame.allowFullscreen=true;
    const url=new URL('physics/earth/scene.html',location.href);
    const path=destination||earthPath();
    if(path)url.searchParams.set('path',path);
    if(viewing)url.searchParams.set('preview',viewing);
    const book=next=>{
      if(!/^([a-zA-Z0-9_-]+(\/[a-zA-Z0-9_-]+)*)?$/.test(next))return;
      const hash='#physics/earth'+(next?'/'+next:'');
      if(location.hash!==hash)history.replaceState(null,'',hash);
    };
    book(path);
    frame.addEventListener('earth-location',e=>{if(modal.open)book(e.detail)});
    frame.src=url.href;
    frame.onload=()=>{if(modal.open)frame.focus({preventScroll:true})};
    const leave=()=>{if(!/^#physics\/(earth|demo)(\/|$)/.test(location.hash))modal.close()};
    window.addEventListener('hashchange',leave);
    modal.onclose=()=>{
      window.removeEventListener('hashchange',leave);
      if(/^#physics\/(earth|demo)(\/|$)/.test(location.hash))history.replaceState(null,'',origin||'#table');
      modal.remove();
      if(fromBiology&&location.hash===origin)biologyExplorer.resume?.();
      const focus=previous?.isConnected&&(previous.closest('dialog')||fromBiology)?previous:open;
      focus.focus({preventScroll:true});
    };
    document.body.append(append(modal,close,frame));
    modal.showModal();
  };
  open.onclick=()=>launch();
  open.addEventListener('earth-study',e=>{
    if(/^cell\/[-a-z0-9]+(\/(part|gene|path|step)\/[-a-z0-9]+)*$/.test(e.detail))launch(e.detail);
  });
  open.addEventListener('earth-molecule',e=>{
    if(/^[a-z0-9-]+$/.test(e.detail))launch('cell/animal/molecule/'+e.detail);
  });
}

async function load(path){
  const r=await fetch(path,{cache:'no-cache',headers:viewHeaders});if(!r.ok)throw new Error(`${path}: ${r.status}`);return r.json();
}
try{
  service=await load('data/service.json');
  if(hosted()){
    progress={};
    session=await api('session');
    showViewer(session.profile);
    if(!session.signedIn){location.reload();throw new Error('Войди снова.');}
  }
  bindEarthMode();
  if(session.biologyHomework&&(biologyAccess('explore')||biologyAccess('oge'))){
    const entry=link('ДЗ','#biology/homework','exam-entry');
    entry.setAttribute('aria-label','Домашняя работа по биологии');
    $('.bio-courses')?.append(entry);
  }
  if(hosted())(await import('./admission.js')).attachMaps(session);
  if(session.sections){
    if(!chemistryAccess('substances'))document.body.dataset.noSubstances='';
    if(!chemistryAccess('table')&&canStudy('chemistry')){
      $('.chemistry-heading h1').textContent='Химия';
      $('.chemistry-heading .lab-kicker').remove();
      if(chemistryAccess('homework'))$('#table-target').append(link('Открыть ДЗ','#homework','button primary'));
    }
    if(biologyAccess('intro'))$('.bio-courses')?.prepend(link('Систематика и критерии живого','#biology/intro','exam-entry'));
  }
  if(canStudy('chemistry')&&(chemistryAccess('table')||chemistryAccess('homework'))){
    ({atomFigure,atomCloudModel,orbitalExtent,nucleusModel,shapes,orbitalCloud}=await import('./models.js'));
    elementStories=(await import('./chemistry-elements.js')).default;
    ({updateReturn}=await import('./chemistry-return.js'));
    const chemistry=chemistryAccess('substances')?await import('./substances.js'):{findSubstances:()=>[],relatedSubstanceSearch:()=>null};
    ({findSubstances,openSubstance,prettyFormula,relatedSubstanceSearch}=chemistry);
    ({atlasLook,atlasModes}=await import('./table-modes.js'));
    const [records,isotopeRecords,preview]=await Promise.all([
      load('data/elements.json'),load('data/isotopes.json'),chemistryAccess('homework')?load('data/homework-summary.json').catch(()=>null):null
    ]);
    homeworkPreview=preview;isotopes=isotopeRecords;elements=records;
    chemistry.setElements?.(elements);
    for(const e of elements)bySymbol.set(e.s,e);
    if(elements.length!==118)throw new Error('Invalid element catalog');
  }
  if(document.querySelector('[data-game]'))(await import('./lab-games.js')).bindGames(elements);
  if(!integrated()||(hosted()&&session.signedIn&&canStudy('chemistry')&&chemistryAccess('homework'))){
    const catalog=await load('data/homework.json');
    assignments=catalog.assignments;current=assignments.find(a=>a.id===catalog.current);
    if(hosted()&&session.teacher){
      try{teacherDraft=(await api('teacher/homework-draft')).draft}
      catch(e){console.warn('Черновик ДЗ недоступен',e)}
    }
    if(!current&&assignments.length)throw new Error('Invalid homework catalog');
  }
  window.addEventListener('hashchange',()=>{route();window.scrollTo(0,0)});
  if(hosted())window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
  route();
}catch(e){
  console.error(e);const error=$('#app-error');error.textContent='Не удалось загрузить данные. Обновите страницу. При локальном запуске откройте сайт через HTTP-сервер.';error.hidden=false;
}
