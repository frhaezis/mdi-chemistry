import {catalog,lookup,norm} from './biology-field-guide.js';
import {node as n,append as add,button,svg} from './substance-ui.js';

const btn=(text,fn,cls='')=>button(text,fn,'tx-button '+cls);
const link=(text,href)=>Object.assign(n('a','',text),{href,target:'_blank',rel:'noreferrer'});
const labels=r=>['Домен','Царство',animal(r)?'Тип':'Отдел','Класс',animal(r)?'Отряд':'Порядок','Семейство','Род','Вид'];
const animal=r=>r.levels[1]==='Животные'||r.levels[0]==='Бактерии';
const common=(a,b)=>{
 let last=-1;
 for(let i=0;i<8;i++){
   if(!a.levels[i]||!b.levels[i])continue;
   if(a.levels[i]!==b.levels[i])break;
   last=i;
 }
 return last;
};
const descriptions={
 'Эукариоты':'ДНК в клетке обычно заключена в ядре, окружённом оболочкой.',
 'Бактерии':'У бактерий нет оформленного ядра. Это отдельный домен. В школьной схеме их также называют царством бактерий.',
 'Животные':'Получают готовые органические вещества. У клеток нет клеточной стенки.',
 'Растения':'У клеток есть целлюлозная стенка. Большинство растений образует органические вещества на свету.',
 'Грибы':'Поглощают готовые органические вещества. В клеточных стенках обычно есть хитин.',
 'Хордовые':'Хотя бы на одной стадии развития вдоль тела проходит хорда.',
 'Членистоногие':'Членистые конечности и наружный скелет с хитином.',
 'Млекопитающие':'Детёныши питаются молоком матери. Для класса характерен волосяной покров.',
 'Насекомые':'У взрослых насекомых три пары ног. Тело разделено на голову, грудь и брюшко.',
 'Птицы':'Есть перья. Передние конечности преобразованы в крылья.',
 'Покрытосеменные':'Есть цветок, семена развиваются внутри плода.',
 'Голосеменные':'Семена не заключены в плод. У сосны они лежат на чешуях шишек.',
 'Однодольные':'У зародыша одна семядоля. Жилкование листьев часто параллельное или дуговое.',
 'Двудольные':'У зародыша две семядоли. В школьной классификации часто используют и признак сетчатого жилкования.',
 'Астровые':'То, что кажется одним цветком, — соцветие корзинка из множества мелких цветков.',
 'Хоботные':'Хобот образован сросшимися носом и верхней губой.',
 'Слоновые':'К этому семейству относятся современные слоны и вымершие мамонты.',
 'Африканские слоны':'Саванный и лесной слоны входят в один род. Индийский слон принадлежит другому роду.',
 'Кошачьи':'У большинства представителей втяжные когти. Передние зубы и клыки приспособлены для захвата добычи.',
 'Лесной слон':'Обитает в лесах Африки. Уши более округлые, чем у саванного слона.',
 'Саванный слон':'Самое крупное современное наземное животное. Уши заметно больше, чем у индийского слона.',
 'Индийский слон':'Другое название — азиатский слон. На кончике хобота один пальцевидный отросток, у африканских слонов их два.',
 'Шерстистый мамонт':'Вымерший представитель слоновых. Густая шерсть и слой жира помогали сохранять тепло.',
 'Ромашка аптечная':'В центре корзинки жёлтые трубчатые цветки, по краю — белые язычковые. Цветоложе внутри полое.',
 'Ромашка пахучая':'У этого вида нет белых краевых цветков. Ромашку можно узнать и без привычных белых «лепестков».',
 'Нивяник обыкновенный':'Его называют луговой ромашкой, но род у него другой. Листья цельные, с зубчатым краем.',
 'Кишечная палочка':'Название вида Escherichia coli состоит из названия рода и видового эпитета. У этой бактерии нет оформленного ядра.'
};
const concepts=['Крупнейшая из показанных групп. Выше царства.','Царство объединяет крупные группы организмов.','Здесь объединяются родственные классы.','В класс входят близкие отряды или порядки.','Эта ступень объединяет близкие семейства.','В семейство входят родственные роды.','Род объединяет близкие виды. С него начинается научное название вида.','Вид — основная единица систематики. В научном названии два слова, первое обозначает род.'];

// Decorative field illustration. No synthetic image is presented as a species photograph.
function flower(){
 const art=svg('svg',{viewBox:'0 0 360 270','aria-hidden':true,class:'tx-botanical'});
 const defs=svg('defs'),gradient=svg('linearGradient',{id:'tx-petal',x2:'0%',y2:'100%'});
 for(const [offset,color] of [['0%','#fffdec'],['60%','#e0e9ce'],['100%','#809f88']])gradient.append(svg('stop',{offset,'stop-color':color}));
 defs.append(gradient);art.append(defs);
 for(const [x,y,r] of [[181,130,121],[181,130,92],[181,130,55]])art.append(svg('circle',{cx:x,cy:y,r,fill:'none',stroke:'#9bcba3','stroke-dasharray':'2 5',opacity:.36}));
 for(const [x,y,s,angle] of [[86,159,.47,-34],[288,66,.39,25],[195,119,1,7]]){
   const g=svg('g',{transform:'translate('+x+' '+y+') rotate('+angle+') scale('+s+')'});
   g.append(svg('path',{d:'M0 5 Q-16 95 39 320 M6 146 Q-80 103 -109 125 M-5 102 Q49 55 95 68',stroke:'#80a973','stroke-width':4,fill:'none'}));
   for(let j=0;j<12;j++){
     const a=j*7;
     g.append(svg('path',{d:'M'+(6-a)+' '+(146-a*.36)+' q-32 -11 -28 -46 M'+a+' '+(97-a*.39)+' q12 -8 19 -28',stroke:'#92b878','stroke-width':2,fill:'none'}));
   }
   for(let j=0;j<18;j++){
    const petal=svg('g',{transform:'rotate('+(20*j+3*Math.sin(j))+') scale(1 '+(.88+.13*Math.cos(j*2))+')'});
    petal.append(svg('path',{d:'M0 -14 C-8 -30 -19 -97 -6 -104 Q-2 -111 1 -105 Q8 -110 12 -94 Q20 -71 0 -14',fill:'url(#tx-petal)',stroke:'#627b65','stroke-width':.45}),
     svg('path',{d:'M0 -33 Q4 -68 0 -92 M3 -39 Q10 -72 5 -96',stroke:'#a4bca3',opacity:.55,fill:'none'}));
    g.append(petal);
   }
   g.append(svg('circle',{r:30,fill:'#b97425'}));
   for(let j=0;j<230;j++){
    const r=1.93*Math.sqrt(j),a=j*2.4;
    g.append(svg('circle',{cx:r*Math.cos(a),cy:r*Math.sin(a),r:1.9,fill:['#ffe08a','#efae35','#fbce4c'][j%3]}));
   }
   art.append(g);
 }
 return art;
}

const cache=new Map();
async function request(path){
 if(cache.has(path))return cache.get(path);
 const response=await fetch('https://api.inaturalist.org/v1/taxa'+path,{referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8500)});
 if(!response.ok)throw Error('catalog');
 const {results}=await response.json();
 if(!Array.isArray(results))throw Error('catalog');
 if(cache.size>=80)cache.delete(cache.keys().next().value);
 cache.set(path,results);return results;
}
const search=q=>request('?rank=species&locale=ru&all_names=true&per_page=12&q='+encodeURIComponent(q));
function remoteTaxon(t){
 const ranks=Object.fromEntries([...(t.ancestors||[]),t].map(a=>[a.rank,a]));
 const kingdom=ranks.kingdom?.name;
 const names={Animalia:'Животные',Plantae:'Растения',Fungi:'Грибы',Chordata:'Хордовые',Mammalia:'Млекопитающие',Aves:'Птицы',Arthropoda:'Членистоногие',Insecta:'Насекомые'};
 const name=t.preferred_common_name||t.name;
 const domain=({Bacteria:'Бактерии',Archaea:'Археи',Plantae:'Эукариоты',Animalia:'Эукариоты',Fungi:'Эукариоты',Protozoa:'Эукариоты',Chromista:'Эукариоты'})[kingdom];
 const levels=[domain,...['kingdom','phylum','class','order','family','genus'].map(key=>{
   const a=ranks[key];return a&&(names[a.name]||a.preferred_common_name||a.name);
 }),name];
 if(levels[1]===domain)levels[1]=null;
 return {name,levels,latin:t.name,remote:t};
}
const plates=['Loxodonta africana','Loxodonta cyclotis','Elephas maximus','Mammuthus primigenius','Felis catus','Felis silvestris','Matricaria chamomilla','Matricaria discoidea','Leucanthemum vulgare'];
function micrograph(){
 const art=svg('svg',{viewBox:'0 0 220 145','aria-hidden':true});
 for(const [x,y,a] of [[60,35,-28],[149,48,25],[93,103,10]]){
   const cell=svg('g',{transform:'translate('+x+' '+y+') rotate('+a+')'});
   cell.append(svg('rect',{x:-38,y:-16,width:76,height:32,rx:16,fill:'#468d80',stroke:'#c3f4bb','stroke-width':2}),
    svg('path',{d:'M-24 0q1 -14 12 0t13 0t14 0t10 0',fill:'none',stroke:'#fbda83','stroke-width':2}));
   for(let j=0;j<12;j++)cell.append(svg('circle',{cx:Math.cos(j*2.7)*29,cy:Math.sin(j*2.7)*10,r:1.6,fill:'#cee5ce'}));
   art.append(cell);
 }
 return art;
}
function photo(record,allowNetwork=true,compact=false){
 const box=n('figure','tx-photo');
 const index=plates.indexOf(record.latin);
 if(index>=0){
   const picture=n('span','tx-plate');
   picture.style.backgroundPosition=(index%3*50)+'% '+(Math.floor(index/3)*50)+'%';
   picture.role='img';picture.setAttribute('aria-label','Иллюстрация · '+record.name);
   box.append(picture,n('figcaption','','Иллюстрация'));
 }else if(record.levels[0]==='Бактерии'&&record.name.includes('палочка')){
   box.append(micrograph(),n('figcaption','','Схема · палочковидные бактерии'));
 }else{
   const badge=n('i','',record.latin.split(' ').map(s=>s[0]).join(' · '));
   box.append(badge,n('figcaption','',record.levels[3]||record.latin));
 }
 async function load(){
   try{
    const t=record.remote||(await search(record.latin)).find(t=>t.name===record.latin);
    const p=t?.default_photo;
    if(!p||!/^(cc-by|cc-by-sa|cc0|cc-0)$/.test(p.license_code)||!p.attribution||!Number.isInteger(t.id))return;
    const url=new URL(p.medium_url||p.square_url);
    if(url.protocol!=='https:'||!['static.inaturalist.org','inaturalist-open-data.s3.amazonaws.com'].includes(url.hostname))return;
    const img=new Image();img.alt=record.name;img.referrerPolicy='no-referrer';img.src=url.href;
    await img.decode();
    const caption=n('figcaption');
    if(compact)caption.textContent=p.attribution;
    else caption.append(link(p.attribution,'https://www.inaturalist.org/taxa/'+t.id));
    box.replaceChildren(img,caption);
   }catch{/* The field guide stays usable offline. */}
 }
 if(allowNetwork&&record.latin!=='Mammuthus primigenius')load();
 return box;
}

export function taxonomy(host){
 let selected,comparing=false,generation=0;
 const hero=n('div','tx-hero'),form=n('form','tx-form'),input=n('input'),submit=n('button','tx-button tx-accent','Найти'),results=n('div','tx-results');
 input.type='search';input.maxLength=80;input.placeholder='Слон, ромашка…';input.setAttribute('aria-label','Найди организм');
 const chips=n('div','tx-row');
 for(const q of ['Слон','Ромашка','Кошка','Бактерия','Белый гриб'])chips.append(btn(q,()=>{input.value=q;find()}));
 const heading=n('h1','','Кто кому родня?');
 hero.append(add(n('div','tx-main'),n('small','','БИОЛОГИЯ   /   ОГЭ     ·     01'),heading,
  n('p','','Введи обычное название и выбери вид.'),add(form,input,submit),chips),flower());
 const reset=()=>{
   generation++;comparing=false;heading.textContent='Кто кому родня?';host.replaceChildren(hero,results);
   results.replaceChildren();input.value='';input.focus({preventScroll:true});
 };
 form.onsubmit=e=>{e.preventDefault();find()};
 input.oninput=()=>{generation++;results.replaceChildren();if(norm(input.value).length>1)find(false);else if(comparing)results.append(btn('Отмена',()=>show(selected)))};
 host.append(hero,results);
 function find(images=true){
   const q=input.value.trim(),id=++generation;
   results.replaceChildren();
   if(q.length<2){results.textContent='Введи хотя бы две буквы.';if(comparing)results.append(btn('Отмена',()=>show(selected)));return}
   const matches=lookup(q).filter(r=>!comparing||r.latin!==selected.latin);
   const area=n('div','tx-list'),info=n('p','tx-note'),extra=n('div','tx-row');
   info.textContent=matches.length?'В справочнике · '+matches.length+'  —  выбери вид':'В школьной подборке совпадений нет. Попробуй другое название или внешний поиск.';
   if(norm(q)==='ромашка')info.textContent='Нивяник часто называют ромашкой. Сравни их роды и семейство.';
   results.append(info,area,extra);
   function render(r){
     const choice=btn('',async()=>{
       if(r.remote&&!r.remote.ancestors?.length){
         choice.disabled=true;
         try{
           const [full]=await request('/'+r.remote.id+'?locale=ru');
           if(id!==generation)return;
           if(!full?.ancestors?.length)throw Error();
           r=remoteTaxon(full);
         }catch{choice.disabled=false;info.textContent='Не удалось загрузить иерархию. Попробуй ещё раз.';return}
       }
       if(comparing)compare(selected,r);else show(r);
     },'tx-choice');
     if(images||plates.includes(r.latin))choice.append(photo(r,images,true));
     choice.append(add(n('span'),n('strong','',r.name),n('em','',r.latin)));
     area.append(choice);
   }
   let count=0;
   const more=btn('Ещё виды',batch);
   function batch(){
    matches.slice(count,count+6).forEach(render);count+=6;more.hidden=count>=matches.length;
   }
   batch();extra.append(more);
   const online=btn('Искать в iNaturalist ↗',async()=>{
    if(!/^[\p{L} .’'()-]+$/u.test(q)){info.textContent='Укажи название организма буквами.';return}
    online.disabled=true;info.textContent='Ищем в iNaturalist…';
    try{
     const found=await search(q);
     if(id!==generation)return;
     const rows=found.filter(t=>t.rank==='species'&&Number.isInteger(t.id)&&t.name&&(!comparing||t.name!==selected.latin)&&!matches.some(m=>m.latin===t.name));
     images=true;rows.forEach(t=>render(remoteTaxon(t)));
     info.textContent=rows.length?'Внешний справочник · добавлено '+rows.length:'Других видов не найдено. Попробуй латинское название.';
     online.remove();
    }catch{if(generation===id){info.textContent='iNaturalist недоступен. Школьный справочник работает.';online.disabled=false}}
   });
   extra.append(online,n('small','','Для поиска в iNaturalist отправляется введённое название. Для фото — научное название вида.'));
   if(comparing)extra.append(btn('Отмена',()=>show(selected)));
 }
 function show(r,index=7){
   selected=r;comparing=false;generation++;
   const ranks=labels(r),path=n('div','tx-path'),detail=n('div','tx-detail'),keys=r.levels.flatMap((v,i)=>v?[i]:[]);
   const bar=add(n('div','tx-row'),btn('← Поиск',reset),btn('Сравнить',()=>{
    reset();comparing=true;heading.textContent='Сравниваем с видом «'+r.name+'»';
    results.append(btn('Отмена',()=>show(r)));
   }));
   if(!r.remote)bar.append(btn('Тренажёр',()=>train(r),'tx-accent'));
   const main=add(n('div','tx-tree'),path,detail);
   host.replaceChildren(bar,n('h2','',r.name),main);host.scrollIntoView({block:'start'});
   host.append(r.remote?link('Классификация iNaturalist · некоторые ранги могут отсутствовать','https://www.inaturalist.org/taxa/'+r.remote.id):n('small','','Школьная схема. Промежуточные группы опущены. В научных справочниках названия и ранги могут отличаться.'));
   const image=photo(r);
   function focus(k){
    index=k;
    [...path.children].forEach((item,i)=>item.setAttribute('aria-pressed',String(keys[i]===index)));
    const neighbors=catalog.filter(t=>t!==r&&common(t,r)>=k);
    const peers=[...new Map(neighbors.map(t=>[t.levels[k+1],t])).values()].slice(0,3);
    if(peers.length<2)for(const other of neighbors.slice(0,3))if(!peers.includes(other)&&peers.length<3)peers.push(other);
    const word=r.levels[k];
    const down=btn('К частному ↓',()=>focus(keys[keys.indexOf(k)+1])),up=btn('К общему ↑',()=>focus(keys[keys.indexOf(k)-1]));
    up.disabled=k===keys[0];down.disabled=k===7;
    detail.replaceChildren(image,n('small','',ranks[k]),n('h3','',word),n('em','',k===7?r.latin:'Представитель · '+r.name),
     n('p','',descriptions[word]||concepts[k]),add(n('div','tx-row'),up,down));
    if(peers.length&&!r.remote)detail.append(n('small','','Другие представители'),add(n('div','tx-row'),...peers.map(t=>btn(t.name,()=>show(t)))));
   }
   for(const i of keys)path.append(add(btn('',()=>focus(i)),n('small','',ranks[i]),n('strong','',r.levels[i])));
   focus(index);
 }
 function compare(a,b){
   generation++;const k=common(a,b),grid=n('div','tx-compare');
   grid.append(photo(a),photo(b));
   for(let i=0;i<8;i++){
    if(!a.levels[i]&&!b.levels[i])continue;
    const cell=(r)=>add(n('div',i===k?'tx-join':''),n('small','',labels(r)[i]),n('strong','',r.levels[i]||'—'));
    if(i<=k&&a.levels[i]&&a.levels[i]===b.levels[i]){const x=cell(a);x.classList.add('tx-shared');grid.append(x)}
    else grid.append(cell(a),cell(b));
   }
   const note=k<0?'Общая ступень не показана.':('Последняя общая ступень в этой схеме — '+labels(a)[k].toLowerCase()+' «'+a.levels[k]+'».');
   host.replaceChildren(add(n('div','tx-row'),btn('← '+a.name,()=>show(a)),btn(b.name+' →',()=>show(b))),n('h2','','Где расходятся ветви?'),n('p','tx-note',note),grid);
   if(a.remote||b.remote)host.append(n('p','','Справочники могут использовать разные названия и пропускать ранги. Сравнение по подписям приблизительное.'));
 }
 function train(r,mode=0){
  const ranks=labels(r),keys=r.levels.flatMap((v,i)=>i&&v?[i]:[]);
  const task=n('div','tx-practice'),feedback=n('p','tx-note'),again=btn('Ещё раз',()=>train(r,mode));
  feedback.setAttribute('role','status');
  const menu=add(n('div','tx-row'),btn('← К дереву',()=>show(r)));
  ['Собрать цепочку','Найти ошибку','Кто ближе?'].forEach((title,i)=>{
    const b=btn(title,()=>train(r,i));b.setAttribute('aria-pressed',String(mode===i));menu.append(b);
  });
  const shuffle=arr=>{const out=[...arr];for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]]}return out};
  const choices=n('div','tx-row');
  function done(message){
   feedback.textContent=message;
   for(const b of choices.children)b.disabled=true;
   task.append(again,btn('Следующий режим →',()=>train(r,(mode+1)%3)));
  }
  host.replaceChildren(menu,n('h2','',r.name),task);
  if(mode===0){
   const seq=n('div','tx-seq');
   task.append(n('p','','Выбери ранги от самой широкой группы до вида.'),seq,choices,feedback);
   let pos=0;
   for(const i of shuffle(keys)){
    const b=btn(ranks[i],()=>{
     if(i!==keys[pos]){feedback.textContent='Подумай ещё. '+concepts[keys[pos]];return}
     feedback.textContent='';seq.append(n('span','',ranks[i]+' · '+r.levels[i]));b.disabled=true;pos++;
     if(pos===keys.length)done('Верно! Цепочка собрана от общей группы до вида.');
    });
    choices.append(b);
   }
  }else if(mode===1){
   const pair=shuffle(keys.slice(0,-1))[0],other=shuffle(catalog.filter(x=>x.levels[pair]&&x.levels[pair]!==r.levels[pair]&&(pair===1||animal(x)===animal(r))))[0];
   task.append(n('p','','Одна группа попала сюда по ошибке. Найди её.'),choices,feedback);choices.classList.add('tx-stack');
   for(const i of keys)choices.append(btn(ranks[i]+' · '+(i===pair?other:r).levels[i],()=>{
    if(i===pair)done('Правильно. Здесь должно быть «'+r.levels[i]+'».');else feedback.textContent='Эта группа подходит. Проверь соседние ступени.';
   }));
  }else{
   const candidates=catalog.filter(t=>t!==r&&common(t,r)>=0);
   const near=shuffle(candidates).sort((a,b)=>common(r,b)-common(r,a))[0];
   const far=shuffle(candidates.filter(t=>common(r,t)<common(r,near)))[0];
   if(!far){task.append(n('p','','Для сравнения выбери другую группу.'),btn('Попробовать со слонами',()=>train(catalog[0],2)));return}
   task.append(n('p','','С кем совпадает больше ступеней подряд?'),choices,feedback);
   for(const t of shuffle([near,far]))choices.append(btn(t.name,()=>{
    if(t===near){done('Верно! Общая группа — '+r.levels[common(r,near)]+'. С другим видом совпадение заканчивается на группе «'+r.levels[common(r,far)]+'».');task.append(btn('Сравнить ветви',()=>compare(r,t)))}
    else feedback.textContent='Общая группа — '+r.levels[common(r,far)]+'. У другого вида найдётся более узкая общая группа.';
   }));
  }
 }
}
