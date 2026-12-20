// Extra controls and the microscope are loaded only by the second globe.
(async()=>{
 const {hosts,topics,stories}=await import('./cell-paths.js');
 const panel=document.createElement('section');
 panel.id='atlas-view';panel.hidden=true;
 panel.innerHTML=`
  <canvas id="bioscope" aria-label="Объёмная модель клетки"></canvas><canvas id="starview"></canvas>
  <canvas id="pair" hidden aria-hidden="true"></canvas><button id="pair-label" hidden title="Завершить сравнение"></button><button id="align" hidden title="Вернуть исходный ракурс" aria-label="Вернуть исходный ракурс">◎</button><div class="shade"></div>
  <div class="at-head">
    <button id="at-earth">↖　Земля</button>
    <div id="compare"><button id="prior" aria-label="Предыдущая клетка">‹</button><button id="species"></button><button id="after" aria-label="Следующая клетка">›</button></div>
    <nav><button id="light">Свет</button><button id="replay" aria-label="Повторить процесс">↻</button><button id="freeze" aria-label="Пауза">Ⅱ</button><button id="legend">Объекты</button></nav>
  </div>
  <div id="variants" hidden></div>
  <div id="branches" hidden></div>
  <div id="at-hint" hidden></div>
  <div id="at-caption"><small></small><h2></h2><p></p><div id="paths"></div></div>
  <div id="at-foot"><button id="at-return">↑　Назад</button><div id="at-bar"></div><button id="at-next"></button></div>
  <div id="depth"><input type="range" min="0" max="600" value="0" step="1" aria-label="Глубина"><small></small></div>
  <div id="at-status" role="status"></div>`;
 document.body.append(panel);
 const port=document.createElement('div');port.id='ports';
 port.innerHTML=`<button data-way="sky"><i>↑</i>Физика<small>Солнечное затмение</small></button>
 <button data-way="sun"><i>↓</i>Химия<small>От Солнца к атому</small></button>
 <button data-way="bio"><i>◎</i>Биология<small>Сравнить клетки</small></button>`;
 $('.hud').append(port);
 const text=(el,t)=>{if(el.textContent!==t)el.textContent=t};
 const button=(name,action,current=false)=>{
  const b=document.createElement('button');b.textContent=name;b.onclick=action;b.classList.toggle('here',current);return b
 };
 const list=$('#branches'),variants=$('#variants'),bar=$('#at-bar'),hint=$('#at-hint'),slider=$('#depth input');
 const menus=[list,variants],gfx=$('#bioscope'),solar=$('#starview'),g=solar.getContext('2d');
 const tilt={x:0,y:0},contacts=new Map();
 let returning=false,paired=null;
 function centerView(){
  returning=!!(tilt.x||tilt.y);
  if(returning)tilt.x=Math.atan2(Math.sin(tilt.x),Math.cos(tilt.x))
 }
 function look(yaw,pitch){
  returning=false;
  tilt.x=yaw;tilt.y=clamp(pitch,-1.34,1.34);
  dirty=true
 }
 $('#align').onclick=centerView;
 const pair=$('#pair'),pairLabel=$('#pair-label');
 let restore=null,process='',outcome='';
 const stops={krebs:5.63,chain:5.78,pump:6};
 const endpoints={chitin:'Рост стенки',glycogen:'Запас',glycolysis:'Дыхание'};
 const outcomeText={
  chitin:'Из глюкозы образуется УДФ-глюкоза. Глюкансинтаза переносит остатки глюкозы в цепь β-глюкана грибной стенки.',
  glycogen:'УДФ-глюкоза отдаёт остаток глюкозы растущей цепи гликогена. Ветвление увеличивает число доступных концов.',
  glycolysis:'Гликолиз даёт два пирувата. В матриксе из них образуются ацетил-КоА и CO₂. Следующий этап — цикл Кребса.'
 };
 let mode='',loaded=false,host=0,selected='',depth=0,to=0,halted=reduced,lit=true,clock=0,gen=0;
 let photos,scope,createScope,peer,drawing,mouse,hit,drag,lastKey='',pending=null,missing='',sunSize='',lastFrame=0,dirty=true;
 const id=()=>shoreRoute()?side===1?'forest':'ocean':target?.id;
 const current=()=>hosts[host];
 const isBio=()=>mode==='bio';
 let inspecting=false;
 window.frameElement?.addEventListener('return-to-atlas',()=>{inspecting=false;dirty=true});
 function inspect(){
  const {id}=current();
  inspecting=true;
  window.frameElement.dispatchEvent(new CustomEvent('explore-cell',{detail:id==='pamir'?'v4':id}));
 }
 const limit=()=>mode==='sky'?3:6;
 const shortcuts=()=>!target&&!cam.zoom&&inSpace();
 const closeMenus=()=>menus.forEach(m=>m.hidden=true);
 function update(){
  port.hidden=!shortcuts();
  if(routeEnd())$('#micro').hidden=true
 }
 function leave(earth=false){
  if(!mode)return;
  hint.hidden=true;
  endCompare();contacts.clear();gen++;mode='';to=depth=0;loaded=false;drag=mouse=hit=null;pending=null;
  panel.hidden=true;closeMenus();$('main').inert=false;
  const silk=$('#silk');silk.hidden=true;$('.hud').prepend(silk);
  releaseProbe();grab=null;fingers.clear();repaint=true;
  if(earth){cam.tween=null;auto=interrupted=null;target=null;side=p=goal=0;stopSpin();cam.dest=cam.zoom=0}
  refresh()
 }
 function defaultKey(){const h=current();return h.inside.includes(h.main)?h.main:'dna'}
 function setHost(index){
  host=(index+hosts.length)%hosts.length;returning=false;endCompare();
  restore=null;process=outcome='';selected=defaultKey();missing='';lit=true;pending=null;tilt.x=tilt.y=0;dirty=true;hit=null;lastKey=''
 }
 function comparison(i){
  const next=(i+hosts.length)%hosts.length;
  if(restore?.host===next)return restore;
  const h=hosts[next],all=h.surface.concat(h.inside);
  if(all.includes(selected))return {host:next,selected,depth,missing:'',process};
  const analog={dna:'nucleus',nucleus:'dna',plasmid:'dna',flag:'archaellum',archaellum:'flag',chloro:'thylakoid',thylakoid:'chloro',wall:'sLayer',sLayer:'wall',chitin:'cellulose',cellulose:'chitin',vacuole:'lysosome',lysosome:'vacuole'}[selected];
  const related=all.includes(analog);
  const close=depth>4.1||depth>3.1&&depth<3.65;
  const name=topics[selected][0];
  return {host:next,selected:close&&related?analog:h.inside.includes(h.main)?h.main:'dna',
    depth:close&&!related?(depth>4?4:3):depth,
    missing:!close?'':related?name+' → '+topics[analog][0]+'. '+topics[analog][2]:name+' · в этой модели нет такого маршрута. Вернитесь с помощью стрелок вверху.'}
 }
 function endCompare(){paired=null;pair.hidden=pairLabel.hidden=true;dirty=true}
 pairLabel.onclick=endCompare;
 function switchTo(i){
  if(!isBio())return;
  const prev=host,state={host,depth,selected,missing,process};
  const next=comparison(i);
  setHost(next.host);
  restore=state;to=depth=next.depth;selected=next.selected;
  missing=next.missing;process=next.process||'';
  closeMenus();mouse=null;
  if(!reduced&&prev!==host)gfx.animate([{transform:'translateX('+((host-prev+6)%6===1?4:-4)+'%)',opacity:.5},{transform:'none',opacity:1}],{duration:480,easing:'ease-out'});
 }
 async function enter(which='bio',quick=false){
  if(mode||picker.open||info.open)return;
  mode=which;const token=++gen;loaded=false;setHost(Math.max(0,hosts.findIndex(h=>h.id===id())));

  const instant=quick&&isBio();
  depth=instant?2:0;to=instant?2:isBio()?1:.15;clock=0;dirty=true;
  panel.hidden=false;panel.dataset.mode=which;panel.style.opacity=instant?'1':'0';
  $('main').inert=true;releaseProbe();
  const silk=$('#silk');silk.hidden=true;panel.insertBefore(silk,$('.at-head'));
  for(const el of [gfx,solar])el.hidden=(el===gfx)!==isBio();
  for(const n of ['#compare','#legend'])$(n).hidden=!isBio();
  $('#at-caption').hidden=true;$('#light').hidden=true;
  $('#at-status').hidden=false;text($('#at-status'),'Подготовка модели…');

  slider.max=limit()*100;
  try{
   if(isBio()){
    createScope??=(await import('./biosphere.js')).createScope;
    if(token!==gen)return;
    scope??=createScope(gfx)
   }else photos=await import('./solar.js');
   if(token!==gen)return;
   loaded=true;if(!isBio())photos.ready.then(()=>dirty=true);$('#at-status').hidden=true;$('#at-caption').hidden=false;
   paint(performance.now(),0)
  }catch(err){if(token===gen)failed(err)}
 }
 function failed(e){
  console.error(e);loaded=false;panel.style.opacity='1';
  $('#at-status').hidden=false;text($('#at-status'),'Не удалось открыть модель. Проверьте поддержку WebGL 2 и обновите страницу.');
 }
 port.querySelectorAll('button').forEach(b=>b.onclick=()=>enter(b.dataset.way,true));
 function seek(d){
  if(!mode)return;
  restore=null;process=outcome='';pending=null;to=clamp(d,0,limit());centerView();missing='';dirty=true;closeMenus()
 }
 function shift(delta){
  if(!loaded)return;
  if((to-depth)*delta<0)to=depth;
  seek(to+delta)
 }
 function pick(key,destination=''){
  const nested=key==='nucleolus'?'nucleus':host===4&&['granum','calvin','starch'].includes(key)?'chloro':'';
  const base=nested||key;
  const prev=selected==='nucleolus'?'nucleus':host===4&&['granum','calvin','starch'].includes(selected)?'chloro':selected;
  if((prev===base)&&depth>=4.96&&key!==selected){
   if(depth>5.04){seek(5);pending={key,end:nested?6:5}}
   else{selected=key;seek(nested?6:5)}
   return
  }
  const mem=current().surface.includes(key),floor=mem?3:4;
  const end=mem?3.43:nested?6:5;
  if(selected===key&&depth>end-.05){seek(mem?3:6);return}
  if(depth>floor+.05||!mem&&depth>3.1&&depth<3.65){
   seek(depth<3.65?3:floor);pending={key,end,destination}
  }else{selected=key;seek(end);outcome=destination}
 }
 function nextDepth(){
  if(!isBio())return Math.floor(to+.001)+1;
  if(to===3&&current().main==='light'){selected='light';return 3.43}
  return Math.floor(to+.001)+1
 }
 function nextPage(){
  if(to>=limit())return leave(true);
  if(isBio()&&to===4&&!current().inside.includes(selected))selected=defaultKey();
  seek(nextDepth())
 }
 function backPage(){
  if(to<=1)return leave();
  seek(Math.max(0,Math.ceil(depth-.04)-1))
 }
 function toggle(){halted=!halted;dirty=true}
 $('#at-earth').onclick=()=>leave(true);
 $('#freeze').onclick=toggle;
 $('#light').onclick=()=>{lit=!lit;dirty=true};
 $('#replay').onclick=()=>{clock=0;halted=false;dirty=true};
 $('#prior').onclick=()=>switchTo(host-1);$('#after').onclick=()=>switchTo(host+1);
 $('#at-next').onclick=nextPage;$('#at-return').onclick=backPage;
 slider.oninput=()=>seek(+slider.value/100);
 $('#species').onclick=()=>{
  list.hidden=true;variants.hidden=!variants.hidden;
  variants.replaceChildren(...hosts.map((h,i)=>{
   const row=document.createElement('div');
   row.append(button(h.name,()=>switchTo(i),i===host));
   if(i!==host){
    const show=button('Сравнить',()=>{paired=i;closeMenus();dirty=true},paired===i);
    show.setAttribute('aria-label','Сравнить с моделью «'+h.name+'»');
    row.append(show)
   }
   return row
  }))
 };
 $('#legend').onclick=()=>{variants.hidden=true;list.hidden=!list.hidden};
 function describe(){
  if(!isBio()){
   const n=Math.round(depth),chapter=mode==='sky'?photos.sky:photos.sunPath;
   return [n<5?'Физика':'Химия',...chapter[n]]
  }
  const h=current();
  if(depth<1.46)return [h.latin,h.habitat,h.story];
  if(depth<2.63)return [h.latin,h.name,h.pro?'ДНК лежит в цитоплазме. Потяните, чтобы осмотреть клетку. Для погружения используйте колесо мыши или разведите два пальца.':'Потяните, чтобы осмотреть клетку. Колесо мыши или жест двумя пальцами меняют глубину. Другие клетки — в меню вверху.'];
  if(outcome&&Math.abs(depth-to)<.09)return ['Углерод глюкозы',endpoints[outcome],outcomeText[outcome]];
  if(depth<3.68){
   if(depth>3.54)return [h.latin,'Под мембраной','Мы прошли через мембрану. Впереди — цитоплазма.'];
   if(missing)return [h.latin,'Мембрана',missing];
   if(depth>3.12&&!h.surface.includes(selected))return host===1?[topics.light[0],topics.light[1],lit?topics.light[2]:'Свет выключен. Перенос протонов остановлен.']:host===0?['Мембрана','Канал GlpF','Молекула глицерина проходит по каналу в направлении меньшей концентрации. Прямого расхода АТФ нет.']:['Мембрана',topics.channel[0],topics.channel[2]];
   if(depth>3.12&&host===0&&selected==='channel')return ['Мембрана','Канал GlpF','Глицерин проходит через избирательный канал по градиенту концентрации. Прямого расхода АТФ нет.'];
   if(depth>3.12&&h.surface.includes(selected))return [topics[selected][0],topics[selected][1],host===1&&selected==='lipid'?'Липиды образованы разветвлёнными изопреноидными цепями, соединёнными с глицерином простыми эфирными связями.':host===1&&!lit&&['light','sensor','chloride'].includes(selected)?'Свет выключен. Светозависимый перенос остановлен.':topics[selected][2]];
   return [h.latin,'Мембрана','Выберите белок или продолжайте погружение, чтобы пройти через мембрану.']
  }
  if(depth<4.55)return [h.latin,'Цитоплазма',missing||'Потяните, чтобы осмотреться. Нажмите на органеллу или выберите её в списке «Объекты».'];
  const [name,detailName,note]=topics[h.inside.includes(selected)?selected:defaultKey()];
  if(selected==='mito'){
   if(process&&Math.abs(depth-to)<.05)return [name+' · условная модель',topics[process][0],topics[process][2]];
   const k=S(4.93,6,depth);
   if(k>.714)return [name,detailName,note];
   if(k>.57)return [name,'Матрикс','В матриксе проходят реакции цикла Кребса. Вокруг — складки внутренней мембраны.'];
   if(k>.51)return [name,'Внутренняя мембрана','Здесь расположены комплексы дыхательной цепи.'];
   if(k>.375)return [name,'Межмембранное пространство','Это узкий зазор между наружной и внутренней мембранами.'];
   if(k>.255)return [name,'Наружная мембрана','В липидном бислое видны белковые каналы.'];
   return [h.latin,name,'Прокручивайте вниз к двум мембранам и кристам.']
  }
  return [h.latin,depth<5.48?name:detailName,missing||note]
 }
 function hud(){
  const h=current(),[sub,title,desc]=describe();
  text($('#at-caption small'),sub);text($('#at-caption h2'),title);text($('#at-caption p'),desc);
  text($('#species'),h.name);text($('#freeze'),halted?'▷':'Ⅱ');$('#freeze').setAttribute('aria-label',halted?'Продолжить движение':'Пауза');
  $('#light').hidden=!(isBio()&&host===1);text($('#light'),lit?'Свет включён':'Свет выключен');
  text($('#at-return'),to<=1?(target?'↑　К месту':'↑　К Земле'):'↑　Назад');
  const forward=isBio()?['К среде','К клетке','К мембране','В цитоплазму','Приблизить','Глубже']:mode==='sky'?['К Луне','К полной фазе','Дальше']:['К ядру','К протонам','Гелий-3','Гелий-4','К атомам','К связи'];
  text($('#at-next'),to>=limit()?'К Земле ↗':(forward[Math.floor(to)]||'Дальше')+'　↓');
  if(!slider.matches(':active'))slider.value=Math.round(depth*100);
  text($('#depth small'),(depth/limit()*100).toFixed(0)+' %');
  const zone=depth<3.62?'surface':'inside';
  const key=[mode,host,selected,zone,process,outcome,depth>2.65,depth>=4.94,Math.round(depth)].join();
  if(key!==lastKey){
   lastKey=key;
   const titles=isBio()?['Среда','Клетка','Мембрана','Цитоплазма','Объект','Процесс']:mode==='sky'?['Сближение','Полная фаза','Выход']:['Ядро','Дейтерий','Гелий-3','Гелий-4','Атомы','Связь'];
   bar.replaceChildren(...titles.map((n,i)=>button(n,()=>seek(i+1),Math.round(depth)===i+1)));
   if(isBio()){
    list.replaceChildren();
    for(const k of ['surface','inside']){
     const block=document.createElement('div');block.textContent=k==='surface'?'Оболочка':'Внутри клетки';list.append(block);
     for(const id of h[k])list.append(button(topics[id][0],()=>pick(id),selected===id))
    }
   }
   const way=depth<3.62?(h.surface.length>6?[...h.surface.slice(0,4),'pump']:h.surface):[...new Set(Object.values(stories).filter(a=>a.includes(selected)).flat())];
   const actions=isBio()&&depth>2.65&&way.length>1?way.filter(id=>h.inside.includes(id)||h.surface.includes(id)).map(id=>button(topics[id][0],()=>pick(id),id===selected)):[];
   if(isBio()&&host===2&&depth>=3.62&&selected==='glucose'){
    actions.splice(0,actions.length,...Object.keys(endpoints).map(k=>button(endpoints[k],()=>pick(k,k))))
   }
   if(isBio()&&host===2&&outcome)actions.unshift(button('К глюкозе',()=>pick('glucose')));
   if(isBio()&&host===2&&depth>=3.62&&selected==='cargo')actions.unshift(button('Откуда фермент?',()=>pick('nucleus')));
   if(isBio()&&selected==='mito'&&depth>=4.94){
    actions.splice(0,actions.length,...Object.keys(stops).map(k=>button(topics[k][0],()=>{seek(stops[k]);process=k},process===k)))
   }
   if(isBio()&&window.frameElement?.name==='atlas'&&depth>=1.5){
    const live=button('Исследовать в 3D',inspect);
    live.id='explore-cell';
    actions.unshift(live);
   }
   $('#paths').replaceChildren(...actions)
  }
 }
 function nearPointer(pt){
  if(!pt||Math.abs(to-depth)>.08||paired!==null&&pt.x>=W/2)return [];
  return drawing.points.map(a=>({...a,d:Math.hypot(a.x-pt.x,a.y-pt.y)}))
   .sort((a,b)=>a.d-a.r*.38-b.d+b.r*.38)
 }
 const withinTarget=a=>a.d<Math.max(a.r,33);
 function scan(t,dt){
  const scale=clamp(W/1400,.65,1.08);
  const pts=drag||returning?[]:nearPointer(mouse).filter(a=>a.d<246*scale+a.r);
  hit=pts.find(withinTarget);
  hint.hidden=!hit;
  if(hit){
   hint.style.left=clamp(hit.x,113,W-120)+'px';hint.style.top=clamp(hit.y-hit.r-38,71,H-90)+'px';
   text(hint,topics[hit.id][0])
  }
  gfx.style.cursor=hit?'pointer':'grab';
  if(mouse){probe.x=mouse.x;probe.y=mouse.y}
  drawSilk(t,dt,scale,{},!!mouse&&!drag,pts.slice(0,3).map((a,i)=>[512+(a.x-probe.x)/scale,512+(a.y-probe.y)/scale,1-S(32,249,a.d-a.r),i]))
 }
 function paint(t,dt){
  if(isBio()){
   drawing=scope.draw(host,depth,selected,clock,lit,tilt,process);
   $('#align').hidden=Math.abs(tilt.x)+Math.abs(tilt.y)<.001;
   if(paired!==null){
    const c=comparison(paired);
    peer??=createScope(pair);
    peer.draw(c.host,c.depth,c.selected,clock,lit,tilt,c.process);
    pair.hidden=pairLabel.hidden=false;
    text(pairLabel,hosts[c.host].name+(c.missing?' · '+c.missing.split('.')[0]:'')+'　×')
   }
   const nm=drawing.nm;
   const unit=10**Math.floor(Math.log10(nm*104)),width=unit*(unit*5/nm<=115?5:unit*2/nm<=115?2:1);
   const rule=$('#measure');rule.hidden=!drawing.measured;
   rule.style.width=Math.round(width/nm)+'px';text(rule,'≈ '+(width>=1000?width/1000+' мкм':width+' нм'));
  }else{
   $('#measure').hidden=$('#align').hidden=true;
   if(sunSize!==W+'x'+H){sunSize=W+'x'+H;solar.width=W*dpr;solar.height=H*dpr;g.setTransform(dpr,0,0,dpr,0,0)}
   photos.draw(g,mode,depth,halted&&clock===0?3.5:clock,W,H)
  }
  hud();lastFrame=t;dirty=false
 }
 function frame(t,dt){
  if(!loaded||inspecting)return;
  if(!to&&!depth)return leave();
  const delta=to-depth;
  if(returning){
   const f=reduced?0:Math.exp(-dt*12);
   tilt.x*=f;tilt.y*=f;dirty=true;
   if(Math.abs(tilt.x)+Math.abs(tilt.y)<.001){
    tilt.x=tilt.y=0;returning=false
   }
  }
  if(delta){
   depth+=reduced?delta:Math.sign(delta)*Math.min(Math.abs(delta)*(1-Math.exp(-9*dt)),dt*(isBio()?(depth>5?.36:.78):.88));
   if(Math.abs(to-depth)<.002||reduced)depth=to;
   if(depth===to&&pending){selected=pending.key;to=pending.end;outcome=pending.destination||'';pending=null;lastKey=''}
   if(!depth&&!to)return leave();
   dirty=true
  }
  panel.style.opacity=S(0,isBio()?.64:.14,depth);
  if(!halted)clock+=dt;
  try{
   if(dirty||!halted&&t-lastFrame>29)paint(t,dt);
   if(isBio())scan(t,dt)
  }catch(e){failed(e)}
 }
 const ruler=document.createElement('span');ruler.id='measure';panel.append(ruler);
 addEventListener('resize',()=>{dirty=true});
 // A tap selects the object under the initial contact, even if it moves.
 // Once a drag or pinch starts, lifting a finger can never select an object.
 const separation=()=>{
  const [a,b]=contacts.values();
  return Math.max(12,Math.hypot(a.x-b.x,a.y-b.y))
 };
 function startDrag(pt,moved=false){
  const k=isBio()?nearPointer(pt).find(withinTarget):null;
  drag={...pt,d:depth,yaw:tilt.x,pitch:tilt.y,k,moved}
 }
 panel.onpointerdown=e=>{
  if(!loaded||!e.target.matches('canvas')||e.button!==0||contacts.size>=2)return;
  if(contacts.size&&!isBio())return;
  e.target.setPointerCapture(e.pointerId);closeMenus();
  const pt={x:e.clientX,y:e.clientY};
  contacts.set(e.pointerId,pt);
  if(contacts.size===2)drag={gap:separation(),d:depth,moved:true};
  else startDrag(pt)
 };
 panel.onpointermove=e=>{
  mouse=e.target.matches('canvas')?{x:e.clientX,y:e.clientY}:null;
  if(!drag||!contacts.has(e.pointerId))return;
  contacts.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(contacts.size===2){
   seek(drag.d+Math.log2(separation()/drag.gap));
   return
  }
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(x,y)<7)return;
  drag.moved=true;
  if(isBio())look(drag.yaw-x*Math.PI/W,drag.pitch-y*Math.PI/H);
  else seek(drag.d-y/H*1.6)
 };
 function releaseContact(e){
  if(!contacts.delete(e.pointerId))return;
  if(e.pointerType==='touch')mouse=null;
  if(contacts.size){startDrag(contacts.values().next().value,true);return}
  const a=drag;drag=null;
  if(e.type==='pointerup'&&a&&!a.moved&&a.k&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<7)pick(a.k.id)
 }
 panel.onpointerup=panel.onpointercancel=panel.onlostpointercapture=releaseContact;
 panel.onpointerleave=()=>{mouse=null};
 addEventListener('wheel',e=>{
  if(!mode)return;
  e.stopImmediatePropagation();
  if(e.target.closest('#branches,#variants')||e.ctrlKey&&!isBio())return;
  e.preventDefault();
  const unit=e.deltaMode===1?18:e.deltaMode===2?450:1;
  if(isBio()&&!e.ctrlKey&&Math.abs(e.deltaX)>Math.abs(e.deltaY)){
   look(tilt.x+e.deltaX*unit*Math.PI/W,tilt.y)
  }else shift(clamp(e.deltaY*unit/(e.ctrlKey?-180:1120),-.24,.24))
 },{passive:false,capture:true});
 addEventListener('keydown',e=>{
  if(!mode){
   if(shortcuts()&&(e.key==='ArrowUp'||e.key==='ArrowDown')&&!picker.open&&!info.open){
    e.preventDefault();e.stopImmediatePropagation();enter(e.key==='ArrowUp'?'sky':'sun')
   }
   return
  }
  e.stopImmediatePropagation();
  if(e.key==='Escape'){e.preventDefault();if(menus.some(a=>!a.hidden))closeMenus();else if(paired!==null)endCompare();else leave();return}
  if(e.target===slider||e.target.closest('button')&&['Enter',' '].includes(e.key))return;
  switch(e.key){
   case 'ArrowRight':switchTo(host+1);break;
   case 'ArrowLeft':switchTo(host-1);break;
   case 'ArrowUp':shift(-.16);break;
   case 'ArrowDown':shift(.16);break;
   case 'PageDown':nextPage();break;
   case 'PageUp':backPage();break;
   case 'Home':leave(true);break;
   case 'End':seek(limit());break;
   case ' ':toggle();break;
   default:return
  }
  e.preventDefault()
 },true);
 journey={enter,update,frame,get active(){return !!mode},label:()=>currentLabel()};
 function currentLabel(){return 'К клетке · '+hosts.find(h=>h.id===id()).name}
 update();repaint=true
})();
