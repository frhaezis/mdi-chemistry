// Continue the atlas flight with its own heading, zoom, pause and back controls.
// Only the two entrances differ. The microscope owns everything below the tissue.
const wheatVoyage=(()=>{
 const air=[
  [-3.35,'Поверхность листа','Между жилками тянутся ряды устьиц. Следим за молекулой CO₂.'],
  [-1.61,'Устьице','Две замыкающие клетки меняют ширину щели. Попробуйте изменить условия.'],
  [-.81,'Подустьичная полость','CO₂ диффундирует внутрь листа. Водяной пар может выйти через ту же щель.']
 ];
 const root=[
  [-4,'Вода в почве','Следим за одной молекулой в водной плёнке между частицами почвы.'],
  [-3.65,'Корневой волосок','Вода смачивает стенку волоска и движется к тканям корня.'],
  [-3,'Кора корня','Часть воды проходит по стенкам клеток и межклеточным пространствам.'],
  [-2.48,'Эндодерма','У пояска Каспари путь вдоль стенок прерывается. Вода проходит через мембрану.'],
  [-2,'Сосуд ксилемы','Вода поступает в просвет проводящего сосуда. Его зрелые элементы лишены протопласта.'],
  [-1.55,'Вверх по стеблю','Испарение с листа создаёт натяжение, которое передаётся по столбу воды в ксилеме.'],
  [-.55,'Жилка листа','Вода выходит из сосуда через пору и направляется через обкладку пучка к мезофиллу.']
 ];
 const entries=$('#wheat-entry'),gate=$('#wheat-gate'),shell=$('main'),pointers=new Map();
 let route='',stages,first,distance=0,aim=0,clock=0,span=0,aperture=1,wet=true;
 let previousPause=false,dirty=false;
 const water=()=>route==='water';
 const stage=()=>stages.findLast(([x])=>distance>=x);
 const regulating=()=>!water()&&distance>=-1.61&&distance<-.81;
 const nextStop=()=>stages.find(([x])=>x>distance+.001)?.[0]??0;
 function update(){
  const name=stage()[1];
  if($('h1').textContent!==name){
   $('h1').textContent=name;document.title=name+' · science_sicktion'
  }
  $('h1').style.opacity=1;
  gate.hidden=!regulating()||!wet;
  const action=!wet?'Синий свет':reduced&&paused?(nextStop()?'Дальше':'К клетке'):paused?'Продолжить':'Пауза';
  const text=go.querySelector('span');
  if(text.textContent!==action){
   text.textContent=action;
   go.querySelector('svg').style.transform='';
   go.querySelector('path').setAttribute('d',paused?'m6 10 6 6 6-6':'M9 6v12m6-12v12')
  }
  const tick=Math.round(14+(1-distance/first)*6);
  if(level!==tick){
   level=tick;ticks.forEach((v,j)=>v.className=j===tick?'here':j<tick?'on':'')
  }
 }
 function start(id,labelCarbon=false){
  if(!wheatTrail.active()||!routeEnd()||route)return;
  route=id;stages=[...(water()?root:air),[-.23,'Мезофилл','В клетках под эпидермой видны хлоропласты и крупные вакуоли.']];
  first=stages[0][0];distance=aim=first;clock=0;wet=true;aperture=1;
  shell.dataset.voyage=id;entries.hidden=true;
  if(labelCarbon)shell.dataset.isotope='13C';
  $('#position').innerHTML=labelCarbon?'Пшеница мягкая<span>Метка ¹³CO₂</span>':'Пшеница мягкая<span>Учебная модель</span>';
  $('#position').dataset.key='wheat';
  $('#back span').textContent='К листу';back.setAttribute('aria-label','К листу');
  previousPause=paused;
  grab=null;fingers.clear();toggle(reduced);
  if(!water())requestScene('near-syria');
  journey.prepare('syria');
  dirty=true;update();screenCanvas.focus({preventScroll:true})
 }
 function leave(restore=true){
  if(!route)return;
  route='';gate.hidden=true;delete shell.dataset.voyage;delete shell.dataset.voyagePhase;delete shell.dataset.isotope;
  if($('#waiting').dataset.state==='wheat')$('#waiting').hidden=true;
  toggle(previousPause);grab=null;fingers.clear();pointers.clear();
  repaint=true;
  if(restore){
   paint(p,side,now);refresh();screenCanvas.focus({preventScroll:true})
  }
 }
 function pause(value){
  if(!value)wet=true;
  toggle(value);aim=distance;update()
 }
 function seek(x){
  if(x< -1.61){wet=true;aperture=1}
  if(!wet&&x>=-.81)x=-.91;
  aim=clamp(x,first,0);toggle(true);dirty=true
 }
 function next(){
  if(!wet){wet=true;aperture=reduced?1:aperture;dirty=true;update();if(reduced)return}
  if(reduced&&paused)return seek(nextStop());
  pause(!paused)
 }
 function explain(){
  $('#aboutTitle').textContent=stage()[1];
  $('#field-level').replaceChildren();$('#fieldbook').replaceChildren();
  const notes=[stage()[2]];
  if(shell.dataset.isotope)notes.push('Прослеживаем изотоп ¹³C в составе CO₂. После фиксации Рубиско метку можно найти в сахарозе, а позднее в крахмале зерновки.');
  if(distance<0&&!water())notes.push('У злаков две гантелевидные замыкающие клетки работают вместе с боковыми побочными клетками. При закрытии устьица поступление CO₂ и потеря водяного пара снижаются. Вода и CO₂ движутся в обе стороны.');
  else if(distance<4&&water())notes.push('Это одна из возможных траекторий воды. Основная часть поглощённой растением воды испаряется при транспирации. Здесь выбрана малая доля, достигающая фотосистемы II.');
  if(regulating())notes.push(wet?'Синий свет активирует H⁺-АТФазу. Вход K⁺ и воды повышает тургор замыкающих клеток.':'При дефиците воды сигнал АБК вызывает выход анионов и K⁺. Вода уходит, тургор падает.');
  notes.push('Учебная модель. Масштаб, темп и число частиц меняются по ходу движения.');
  $('#bio').textContent=notes.join(' ');
  info.querySelectorAll('details').forEach(d=>d.open=false);
  info.showModal();info.scrollTop=0
 }
 function draw(){
  const f=S(water()?-.55:-1.2,0,distance);
  const field=f?journey.wheatField(false):null;
  out.save();
  out.fillStyle='#182917';out.fillRect(0,0,W,H);
  if(water()){
   wheatXylem.draw(out,W,H,distance+4,clock);
   if(field){out.globalAlpha=f;out.drawImage(field,0,0,W,H)}
  }else wheatLeaf.draw(out,W,H,distance,clock,aperture,field);
  out.restore();
  if(distance===0&&field)journey.wheatField(true)
 }
 function frame(dt){
  const skin=layers.get('near-syria');
  const needSkin=!water()&&skin!=='ready',failed=(needSkin&&skin==='failed')||journey.failed;
  const limit=journey.prepare('syria')?0:water()?-.58:-1.21;
  const wait=$('#waiting'),retry=wait.querySelector('button');
  if(failed||limit<0&&distance>=limit&&(!paused||aim>limit)){
   wait.hidden=false;wait.dataset.state='wheat';
   wait.querySelector('span').textContent=failed?'Не удалось открыть микроскоп':'Подготавливаем объёмную модель…';
   retry.hidden=!failed;
   retry.onclick=()=>{
    if(needSkin){layers.delete('near-syria');requestScene('near-syria')}
    journey.retry();wait.hidden=true
   };
   if(failed)return
  }else if(wait.dataset.state==='wheat')wait.hidden=true;
  if(needSkin)return;
  const next=paused?aim:distance+Math.min(.075,dt)*(water()?.24:.218);
  const delta=next-distance;
  if(!paused)clock+=dt;
  const value=Math.min(limit,paused&&!reduced&&Math.abs(delta)>.001?
    distance+clamp(delta*(1-Math.exp(-dt*12)),-.061,.061):next);
  if(distance!==value){distance=value;dirty=true;update()}
  if(Math.abs(aperture-Number(wet))>.001){
   aperture=mix(aperture,Number(wet),1-Math.exp(-dt*3.4));dirty=true
  }
  if(dirty||repaint){draw();dirty=repaint=false}
 }
 function step(delta){
  if(delta<0&&distance===first)return leave();
  const start=paused&&(aim-distance)*delta>0?aim:distance;
  seek(start+delta*(water()?.45:.29))
 }
 function key(e){
  if(e.target.matches('select,input'))return;
  if(e.key==='Escape'||e.key==='PageUp')leave();
  else if(e.key==='ArrowRight')seek(nextStop());
  else if(e.key==='ArrowLeft')seek(stages.findLast(([x])=>x<distance-.04)?.[0]??first);
  else if(e.key===' '&&!e.target.closest('button'))pause(!paused);
  else return false;
  e.preventDefault();return true
 }
 function drag(e){
  if(!route||e.target!==screenCanvas)return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  screenCanvas.setPointerCapture(e.pointerId);span=0
 }
 $('canvas').addEventListener('pointermove',e=>{
   const pt=pointers.get(e.pointerId);if(!pt||!route)return;
   const delta=(pt.y-e.clientY)/H;
   pt.x=e.clientX;pt.y=e.clientY;
   if(pointers.size===2){
    const [a,b]=pointers.values();
    const d=Math.hypot(a.x-b.x,a.y-b.y);
    if(span&&d)step(Math.log2(d/span));
    span=d
   }else if(delta)step(delta*2.7)
 });
 $('canvas').addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId));
 $('#wheat-co2').onclick=()=>start('co2');
 $('#wheat-water').onclick=()=>start('water');
 gate.onclick=()=>{
  wet=false;if(reduced)aperture=0;
  seek(-1.28);update()
 };
 return {get active(){return !!route},start,frame,leave,step,pause,key,drag,explain,next,
  sync(){
   const visible=!route&&wheatTrail.active()&&routeEnd();
   if(wheatTrail.active()&&p>=1.9&&!route){
    requestScene('near-syria');wheatXylem.warm()
   }
   entries.hidden=!visible
  },
  resume(){
   distance=aim=-.28;toggle(true);dirty=true;update();
   document.title=stage()[1]+' · science_sicktion'
  }
 }
})();
