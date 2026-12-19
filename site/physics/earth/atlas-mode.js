// Extra controls and the microscope are loaded only by the second globe.
(async()=>{
 const {hosts,topics,stories}=await import('./cell-paths.js');
 const panel=document.createElement('section');
 panel.id='atlas-view';panel.hidden=true;
 panel.innerHTML=`
  <canvas id="bioscope" aria-label="Объёмная модель клетки"></canvas><canvas id="starview"></canvas>
  <canvas id="pair" hidden aria-hidden="true"></canvas><div id="pair-label" hidden></div><div class="shade"></div>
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
 const tilt={x:0,y:0};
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
  endCompare();gen++;mode='';to=depth=0;loaded=false;drag=mouse=hit=null;pending=null;
  panel.hidden=true;closeMenus();$('main').inert=false;
  const silk=$('#silk');silk.hidden=true;$('.hud').prepend(silk);
  releaseProbe();grab=null;fingers.clear();repaint=true;
  if(earth){cam.tween=null;auto=interrupted=null;target=null;side=p=goal=0;stopSpin();cam.dest=cam.zoom=0}
  refresh()
 }
 function defaultKey(){const h=current();return h.inside.includes(h.main)?h.main:'dna'}
 function setHost(index){
  host=(index+hosts.length)%hosts.length;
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
    missing:!close?'':related?name+' → '+topics[analog][0]+'. '+topics[analog][2]:name+' · в этой модели нет такого маршрута. Проведите обратно для возврата.'}
 }
 function endCompare(){pair.hidden=pairLabel.hidden=true}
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
  restore=null;process=outcome='';pending=null;to=clamp(d,0,limit());tilt.x=tilt.y=0;missing='';dirty=true;closeMenus()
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
  variants.replaceChildren(...hosts.map((h,i)=>button(h.name,()=>switchTo(i),i===host)))
 };
 $('#legend').onclick=()=>{variants.hidden=true;list.hidden=!list.hidden};
 function describe(){
  if(!isBio()){
   const n=Math.round(depth),chapter=mode==='sky'?photos.sky:photos.sunPath;
   return [n<5?'Физика':'Химия',...chapter[n]]
  }
  const h=current();
  if(depth<1.46)return [h.latin,h.habitat,h.story];
  if(depth<2.63)return [h.latin,h.name,h.pro?'ДНК лежит в цитоплазме. Приблизьтесь к оболочке и выберите участок для исследования.':'Впереди поверхность клетки. Продолжайте погружение или выберите объект в легенде.'];
  if(outcome&&Math.abs(depth-to)<.09)return ['Углерод глюкозы',endpoints[outcome],outcomeText[outcome]];
  if(depth<3.68){
   if(depth>3.54)return [h.latin,'Под мембраной','Мы прошли через мембрану. Впереди — цитоплазма.'];
   if(missing)return [h.latin,'Мембрана',missing];
   if(depth>3.12&&!h.surface.includes(selected))return host===1?[topics.light[0],topics.light[1],lit?topics.light[2]:'Свет выключен. Перенос протонов остановлен.']:host===0?['Мембрана','Канал GlpF','Молекула глицерина проходит по каналу в направлении меньшей концентрации. Прямого расхода АТФ нет.']:['Мембрана',topics.channel[0],topics.channel[2]];
   if(depth>3.12&&host===0&&selected==='channel')return ['Мембрана','Канал GlpF','Глицерин проходит через избирательный канал по градиенту концентрации. Прямого расхода АТФ нет.'];
   if(depth>3.12&&h.surface.includes(selected))return [topics[selected][0],topics[selected][1],host===1&&selected==='lipid'?'Липиды образованы разветвлёнными изопреноидными цепями, соединёнными с глицерином простыми эфирными связями.':host===1&&!lit&&['light','sensor','chloride'].includes(selected)?'Свет выключен. Светозависимый перенос остановлен.':topics[selected][2]];
   return [h.latin,'Мембрана','Снаружи — верхняя сторона. Выберите белок или продолжайте прокрутку, чтобы пройти через мембрану.']
  }
  if(depth<4.55)return [h.latin,'Цитоплазма',missing||'Ведите курсор к объекту. Нажмите на него или выберите название в списке. Свайп вбок меняет клетку.'];
  const [name,detailName,note]=topics[h.inside.includes(selected)?selected:defaultKey()];
  if(selected==='mito'){
   if(process&&Math.abs(depth-to)<.05)return [name+' · условная модель',topics[process][0],topics[process][2]];
   const k=S(4.93,6,depth);
   if(k>.714)return [name,detailName,note];
   if(k>.57)return [name,'Матрикс','В матриксе проходят реакции цикла Кребса. Вокруг — складки внутренней мембраны.'];
   if(k>.51)return [name,'Внутренняя мембрана','Здесь расположены комплексы дыхательной цепи.'];
   if(k>.375)return [name,'Межмембранное пространство','Слева внутренняя мембрана, справа наружная.'];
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
   $('#paths').replaceChildren(...actions)
  }
 }
 function scan(t,dt){
  const scale=clamp(W/1400,.65,1.08);
  const pts=mouse&&!drag&&Math.abs(to-depth)<.08?drawing.points.map(a=>({...a,d:Math.hypot(a.x-mouse.x,a.y-mouse.y)})).filter(a=>a.d<246*scale+a.r).sort((a,b)=>a.d-a.r*.38-b.d+b.r*.38):[];
  hit=pts.find(a=>a.d<Math.max(a.r,33));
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
   if(drag?.other){
    const c=drag.other;
    peer??=createScope(pair);
    peer.draw(c.host,c.depth,c.selected,clock,lit,tilt,c.process);
    pair.hidden=pairLabel.hidden=false;
    text(pairLabel,hosts[c.host].name+(c.missing?' · '+c.missing.split('.')[0]:''))
   }
   const nm=drawing.nm;
   const unit=10**Math.floor(Math.log10(nm*104)),width=unit*(unit*5/nm<=115?5:unit*2/nm<=115?2:1);
   const rule=$('#measure');rule.hidden=!drawing.measured;
   rule.style.width=Math.round(width/nm)+'px';text(rule,'≈ '+(width>=1000?width/1000+' мкм':width+' нм'));
  }else{
   $('#measure').hidden=true;
   if(sunSize!==W+'x'+H){sunSize=W+'x'+H;solar.width=W*dpr;solar.height=H*dpr;g.setTransform(dpr,0,0,dpr,0,0)}
   photos.draw(g,mode,depth,halted&&clock===0?3.5:clock,W,H)
  }
  hud();lastFrame=t;dirty=false
 }
 function frame(t,dt){
  if(!loaded)return;
  if(!to&&!depth)return leave();
  const delta=to-depth;
  if(!reduced&&!halted&&isBio()&&!drag&&depth>3.9&&depth<5.2){
   const f=1-Math.exp(-dt*3);
   tilt.x+=((mouse?.x/W-.5||0)*-.052-tilt.x)*f;
   tilt.y+=((mouse?.y/H-.5||0)*-.038-tilt.y)*f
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
 panel.onpointerdown=e=>{
  if(!loaded||!e.target.matches('canvas'))return;
  e.target.setPointerCapture(e.pointerId);closeMenus();
  const under=drawing?.points.find(p=>Math.hypot(p.x-e.clientX,p.y-e.clientY)<maxRadius(p.r));
  drag={x:e.clientX,y:e.clientY,d:depth,k:e.pointerType==='touch'?under:hit,axis:''}
 };
 panel.onpointermove=e=>{
  if(e.target.matches('canvas'))mouse={x:e.clientX,y:e.clientY};else mouse=null;
  if(!drag)return;
  const x=e.clientX-drag.x,y=e.clientY-drag.y;
  if(!drag.axis&&Math.hypot(x,y)>8)drag.axis=Math.abs(x)>Math.abs(y)?'x':'y';
  if(drag.axis==='y')seek(drag.d-y/H*1.6);
  if(drag.axis==='x'&&isBio()){
   const frac=clamp(Math.abs(x)/W*1.45);
   if(frac<.035){drag.other=null;endCompare();return}
   to=depth;pending=null;
   drag.other=comparison(host-Math.sign(x));dirty=true;
   pair.style.clipPath=x>0?'inset(0 '+(100-frac*100)+'% 0 0)':'inset(0 0 0 '+(100-frac*100)+'%)';
   pairLabel.style.left=x>0?'var(--edge)':'auto';pairLabel.style.right=x>0?'auto':'var(--edge)'
  }
 };
 panel.onpointerup=e=>{
  const a=drag;drag=null;endCompare();if(!a)return;
  if(a.axis==='x'&&Math.abs(e.clientX-a.x)>58)switchTo(host+Math.sign(a.x-e.clientX));
  if(!a.axis&&isBio()){
   const h=a.k||drawing?.points.find(p=>Math.hypot(p.x-e.clientX,p.y-e.clientY)<maxRadius(p.r));
   if(h)pick(h.id)
  }
 };
 const maxRadius=r=>Math.max(28,r);
 panel.onpointercancel=()=>{drag=null;endCompare()};panel.onpointerleave=()=>{mouse=null};
 let switched=0;
 addEventListener('wheel',e=>{
  if(!mode)return;
  e.stopImmediatePropagation();
  if(e.ctrlKey||e.target.closest('#branches,#variants'))return;
  e.preventDefault();
  if(Math.abs(e.deltaX)>Math.abs(e.deltaY)&&isBio()){
   if(e.timeStamp-switched>550)switchTo(host+Math.sign(e.deltaX));
   switched=e.timeStamp
  }else shift(clamp(e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?450:1)/1120,-.24,.24))
 },{passive:false,capture:true});
 addEventListener('keydown',e=>{
  if(!mode){
   if(shortcuts()&&(e.key==='ArrowUp'||e.key==='ArrowDown')&&!picker.open&&!info.open){
    e.preventDefault();e.stopImmediatePropagation();enter(e.key==='ArrowUp'?'sky':'sun')
   }
   return
  }
  e.stopImmediatePropagation();
  if(e.key==='Escape'){e.preventDefault();if(menus.some(a=>!a.hidden))closeMenus();else leave();return}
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
