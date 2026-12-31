import {catalogItem,findCatalog,absence} from './catalogue-search.js';
import {organisms,cells,parts,partIndex,attachPart,siteCell,animal} from '../../shared/cells/models.js';
import {studyIndex,switchCell,investigationTitle} from './study-index.js';
import {parseRoute} from './route.js';
import {topics,research} from './wheat/topics.js';
import {sample,substitution} from './genetic-code.js';
const tabs={all:'Всё',places:'Организмы',wheat:'Пшеница',cells:'Клетки',human:'Человек',parts:'Органеллы',paths:'Биохимия',gene:'Генетика',molecules:'Молекулы',space:'Вселенная'};
const text=(tag,content,cl='')=>{
 const n=document.createElement(tag);n.textContent=content;n.className=cl;return n
};
export function directory(sites,visit){
 const dialog=document.createElement('dialog');
 dialog.id='directory';dialog.setAttribute('aria-labelledby','dir-title');
 dialog.innerHTML=`<header>
  <div><small>ЗЕМЛЯ</small><h2 id="dir-title">Куда перейти</h2></div>
  <button class="round" aria-label="Закрыть поиск" id="dir-close">×</button></header>
  <label><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></svg>
  <input type="search" aria-label="Поиск по объектам и процессам" placeholder="Барс, ядро, гликолиз, АТФ…" autocomplete="off" spellcheck="false">
  <kbd>/</kbd></label><nav aria-label="Разделы"></nav>
  <div class="dir-body"></div>`;
 document.body.append(dialog);
 const $=s=>dialog.querySelector(s),field=$('input'),body=$('.dir-body'),nav=$('nav');
 let tab='all',context={},compare=false,items=[],history=[];
 $('#dir-close').onclick=()=>dialog.close();
 dialog.onclick=e=>{if(e.target===dialog){
  const b=dialog.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()
 }};
 const groups=new Map();
 function add(...args){items.push(catalogItem(...args))}
 function build(){
  items=[];
  const id=cells.has(context.cell)?context.cell:animal;
  const host=cells.get(id);
  if(!compare){
   const places={pamir:'Снежный барс',forest:'Секвойя',ocean:'Фитопланктон',magadi:'Галофильная архея',australia:'Светящийся гриб',taiga:'Почвенная бактерия',rapa:'Человек',syria:'Мягкая пшеница'};
   for(const [key,name] of Object.entries(places)){
    const site=sites.find(s=>s.id===(['forest','ocean'].includes(key)?'klamath':key));
    const image=({forest:'branch',ocean:'plankton',taiga:'taiga-dew'})[key]??key;
    if(key==='syria'){
     add('places',key,name,'Дейр-эз-Зор · Евфрат',{site:key},'Организмы и места наблюдения',image,
      'Сирия Букрас подвесной мост долина Евфрата колос флаговый лист пшеницы Triticum aestivum')
    }else add('places',key,name,site.name,{organism:key},'Организмы и места наблюдения',image,site.country+' '+site.where)
   }
  }
  for(const entry of organisms){
   if(compare&&entry.id===id)continue;
   const dest=compare?{compare:entry.id}:switchCell(context,entry.id);
   let detail=entry.tissue||entry.latin;
   if(!compare&&(context.part||investigationTitle(context))){
    const label=investigationTitle(dest)||parts[dest.part]?.[0]||'Клетка целиком';
    detail=label+' · '+detail
   }
   add(entry.human?'human':'cells',entry.id,entry.name,detail,dest,
    entry.human?'Клетки человека':'Клетки организмов','',entry.habitat)
  }
  if(compare)return;
  for(const [key,[num,title,detail,alias]] of Object.entries(topics))
   add('wheat',key,title,num+' · '+detail,research(key),'Пшеница · долина Евфрата','',alias+' пшеница Сирия');
  for(const [group,...keys] of partIndex)for(const key of keys){
   const dest=attachPart(id,key);
   add('parts',key,parts[key][0],dest.cell===id?host.name:cells.get(dest.cell).name,dest,group)
  }
  studyIndex(add,context);
  const space='Земля и Вселенная';
  add('space','earth','Земля','Глобус и места наблюдений',{site:''},space);
  add('space','sky','Солнечное затмение','Физика',{way:'sky'},space);
  add('space','sun','От Солнца к атому','Химия',{way:'sun'},space);
  for(const [chapter,title,detail] of [
   ['space/0','От берега к звёздам','Река, лес, бассейн, материк'],
   ['space/3','Южная Америка','Амазонка и Анды'],
   ['space/5/moon','Луна','Спутник Земли'],
   ['space/5/mars','Марс','Планеты Солнечной системы'],
   ['space/5/saturn','Сатурн','Планета с кольцами'],
   ['space/5/sun','Солнце','Наша звезда'],
   ['past/0','Прошлое Земли','Формирование планет, гипотеза Тейи'],
   ['sky/2','Галактика Андромеды','Цефеида и расстояние до галактики'],
   ['sky/3','Стрелец A*','Центр Млечного Пути, орбиты, чёрная дыра'],
   ['universe/0','История Вселенной','От песчинки до космической сети'],
   ['universe/6','Горячая Вселенная','Частицы, первые ядра'],
   ['universe/11','Космическая сеть','Плотность галактик']
  ])add('space',chapter,title,detail,{cosmos:'cosmos/'+chapter},space)
 }
 function choose(dest){
  dialog.close();
  visit(dest)
 }
 // The portrait and the microscopic shortcut are different destinations.
 // Keep the investigation when the organism can perform the same step.
 function placeCard(row,portrait){
  const card=text('div','','dir-place');
  if(row.key==='syria')return portrait;
  const human=row.key==='rapa';
  const next=human?null:switchCell(context,siteCell(row.key));
  const label=human?'Клетки человека':cells.get(next.cell).name;
  const subject=!human&&(investigationTitle(next)||parts[next.part]?.[0]);
  const button=text('button','','dir-shortcut');
  button.dataset.place=row.key;
  button.append(text('span',subject||label));
  if(human)button.append(text('small',String(organisms.filter(c=>c.human).length)));
  if(subject)button.append(text('small',label));
  button.title=row.title+' · '+label+(subject?' · '+subject:'');
  button.setAttribute('aria-label',button.title);
  button.onclick=()=>{
   if(human){field.value='';setTab('human');nav.querySelector('[data-tab=human]').focus({preventScroll:true})}
   else choose(next)
  };
  card.append(portrait,button);
  return card
 }
 function recentObjects(){
  const list=text('div','','dir-recent');
  for(const path of history){
   const place=path.startsWith('organism/')&&items.find(r=>r.tab==='places'&&r.key===path.slice(9));
   const d=place?place.dest:parseRoute(path);
   if(!d)continue;
   const host=cells.get(d.cell)?.name;
   const name=place?.title||investigationTitle(d)||parts[d.part]?.[0]||host;
   let note=place?.subtitle||((host===name?'Клетка целиком':host)??'');
   if(d.bond!=null)note='Связь '+(d.bond+1)+' · '+note;
   else if(d.change){
    const {pos,base}=substitution(d.change);
    note=(pos+1)+' · '+sample[pos]+' → '+base+' · '+note
   }else if(d.parents)note=d.parents.split('-').slice(0,2).join(' × ')+' · '+note;
   else if(d.codon)note=d.codon+' · '+note;
   else if(d.path)note='Этап '+((d.step??0)+1)+' · '+note;
   const button=text('button','');
   button.dataset.recent=path;
   button.append(text('strong',name),text('small',note));
   button.title=name+' · '+note;button.onclick=()=>choose(d);
   list.append(button)
  }
  if(list.childElementCount)body.append(text('h3','Недавно'),list)
 }
 function render(){
  const found=findCatalog(items,field.value,tab,context,compare);
  for(const b of nav.children)b.setAttribute('aria-pressed',String(tab===b.dataset.tab));
  body.replaceChildren();groups.clear();
  if(!compare&&tab==='all'&&!field.value.trim())recentObjects();
  for(const row of found){
   let grid=groups.get(row.group);
   if(!grid){
    grid=text('div','','dir-grid');
    groups.set(row.group,grid);body.append(text('h3',row.group),grid)
   }
   const b=text('button','','dir-item');
   const here=context.research??context.molecule??context.gene??context.path??context.part??context.cell;
   if(!compare&&row.key===here&&row.dest.cell===context.cell)b.setAttribute('aria-current','location');
   b.dataset.key=row.key;b.dataset.kind=row.tab;
   if(row.image){
    const im=new Image();im.alt='';im.loading='lazy';im.src='images/'+row.image+'.webp';b.append(im)
   }
   if(row.tab==='cells'||row.tab==='human'||row.tab==='parts'){
    const icon=text('span','','thumbnail');
    icon.style.setProperty('--rows',Math.ceil(thumbs.length/8));
    icon.style.setProperty('--pos',thumbPosition(row.tab,row.key));b.append(icon)
   }
   const caption=text('span','');
   caption.append(text('strong',row.title),text('small',row.subtitle));
   b.append(caption);
   b.onclick=()=>choose(row.dest);
   grid.append(row.tab==='places'?placeCard(row,b):b)
  }
  if(!groups.size){
   const missing=absence(field.value);
   body.append(text('p',compare?'Такой клетки нет в списке для сравнения.':missing.text));
   if(!compare){
    const help=text('div','','dir-examples');
    for(const name of missing.examples??['Ядро нейрона','Гликолиз 6','Кодон АУГ']){
     const b=text('button',name,'dir-clear');
     b.onclick=()=>{field.value=name;setTab('all');field.focus()};
     help.append(b)
    }
    body.append(help)
   }
   if(tab!=='all'){
    const all=text('button','Искать во всех разделах','dir-clear');
    all.onclick=()=>setTab('all');body.append(all)
   }
  }
  body.scrollTop=0
 }
 // The fixed image atlas has one mesophyll thumbnail for both leaves.
 const thumbs=organisms.filter(s=>s.id!=='syria').map(s=>s.id).concat(partIndex.flatMap(g=>g.slice(1)));
 function thumbPosition(kind,id){
  const n=thumbs.indexOf(id==='syria'?'forest':id);
  return n%8*100/7+'% '+Math.floor(n/8)*100/(Math.ceil(thumbs.length/8)-1)+'%'
 }
 function setTab(key){
  tab=key;render();
  nav.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 field.oninput=()=>render();
 field.onkeydown=e=>{
  if(e.key==='Enter'||e.key==='ArrowDown'){
   e.preventDefault();const first=body.querySelector('.dir-item');
   if(e.key==='Enter')first?.click();else first?.focus()
  }
 };
 body.addEventListener('keydown',e=>{
  if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.key))return;
  const buttons=[...body.querySelectorAll('.dir-item,.dir-shortcut')],i=buttons.indexOf(e.target);
  if(i<0)return;
  e.preventDefault();
  const top=e.target.offsetTop,left=e.target.offsetLeft;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   buttons[i+(e.key==='ArrowRight'?1:-1)]?.focus();return
  }
  const sign=e.key==='ArrowDown'?1:-1;
  const move=buttons.filter(b=>sign*(b.offsetTop-top)>0).sort((a,b)=>
   sign*(a.offsetTop-b.offsetTop)||Math.abs(left-a.offsetLeft)-Math.abs(left-b.offsetLeft)
  )[0];
  if(move)move.focus();else if(sign===-1)field.focus()
 });
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 dialog.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});
 return {dialog,open(key,c,paired,recent=[]){
  context=c;compare=paired;history=recent;
  field.value='';
  field.placeholder=compare?'Название клетки':key==='wheat'?'Свет, PAM, колос, отбор…':'Ядро нейрона, гликолиз 6, АТФ…';
  $('#dir-title').textContent=compare?'Сравнить с другой клеткой':'Куда перейти';
  nav.replaceChildren();
  for(const [id,title] of Object.entries(tabs)){
   if(compare&&!['cells','human','all'].includes(id))continue;
   const button=text('button',title);button.dataset.tab=id;button.onclick=()=>setTab(id);nav.append(button)
  }
  build();dialog.showModal();setTab(key in tabs?key:'all');
  if(matchMedia('(pointer:fine)').matches)field.focus()
 }}
}
