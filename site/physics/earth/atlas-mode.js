// One surface owns the location, the back path and the shared atlas.
// The full cell scene is constructed once, on demand, in this document.
journey=(()=>{
 const layer=document.createElement('section'),sun=document.createElement('section');
 layer.id='microscope';sun.id='atlas-view';layer.hidden=sun.hidden=true;
 const space=document.createElement('section');
 space.id='observatory';space.hidden=true;
 document.body.append(layer,sun,space);
 const port=document.createElement('div');port.id='ports';
 port.innerHTML=`<button data-way="sky"><i>↑</i>Физика<small>Солнечное затмение</small></button>
 <button data-way="sun"><i>↓</i>Химия<small>От Солнца к атому</small></button>
 <button data-way="cosmos"><i>✧</i>Вселенная<small>От берега к звёздам</small></button>
 <button data-way="bio"><i>◎</i>Биология<small>Клетки и молекулы</small></button>`;
 $('.hud').append(port);
 const onEarth=()=>!mode&&!target&&!cam.zoom&&inSpace();
 let opening=false,mode='',scope,boot,sky,menu,prefetch,fromTrail=false,serial=0,bookmarked='';
 let cosmos,starsReady;
 const standalone=window.top===window&&document.documentElement.hasAttribute('data-earth-file');
 const prefix='#physics/earth';
 const filePath=()=>location.hash.startsWith(prefix+'/')?location.hash.slice(prefix.length+1):'';
 // Remember the last *object* a pupil left, not every notch of a wheel
 // or cell in a Punnett square. Nothing persists across sessions.
 const recent=[];
 const objectKey=path=>path.replace(/\/(step|trace|change|parents|sites|codon)\/[^/]+/g,'').replace(/\/bond\/\d+$/,'/bond');
 const setPath=path=>{
  if(bookmarked===path)return;
  const previous=objectKey(bookmarked),next=objectKey(path);
  if(/^(organism|cell)\//.test(previous)&&next!==previous&&!next.startsWith(previous+'/')){
   const i=recent.findIndex(x=>objectKey(x)===previous);
   if(i>=0)recent.splice(i,1);
   recent.unshift(bookmarked);
   if(recent.length>8)recent.pop()
  }
  bookmarked=path;
  if(standalone){
   // The exported document has no host page to receive earth-location.
   // Its fragment can still be pasted into a lesson on the site.
   try{history.replaceState(null,'',prefix+(path?'/'+path:''))}catch{}
  }
  window.frameElement?.dispatchEvent(new CustomEvent('earth-location',{detail:path}))
 };
 const mapPath=()=>target?(p>=2&&!wheatTrail.active()?'organism/':'site/')+placeId():'';
 const modal=()=>!!menu?.dialog.open;
 function clearCamera(){
  if(wheatVoyage.active)wheatVoyage.leave(false);
  cam.tween=null;auto=interrupted=null;target=null;side=p=goal=0;
  stopSpin();cam.dest=cam.zoom=0;
  repaint=true
 }
 function wake(){
  grab=null;fingers.clear();releaseProbe();repaint=true;
  $('main').inert=false;screenCanvas.focus({preventScroll:true})
 }
 function hideLayers(){
  scope?.sleep();cosmos?.sleep();space.hidden=layer.hidden=sun.hidden=true;mode='';opening=false;
  $('#waiting').hidden=true
 }
 function exit(home=false,retreat=false,organism){
  if(!home&&wheatVoyage.active&&(!organism||organism==='syria')){
   serial++;hideLayers();prefetch=null;fromTrail=false;
   wake();wheatVoyage.resume();setPath(mapPath());return
  }
  if(!home&&organism&&(placeId()!==organism||p<1.6))return visit({organism});
  serial++;
  const through=mode==='bio'&&fromTrail&&target&&p===routeMax()&&!home&&scope.context().cell===passage()?.cell;
  hideLayers();
  if(home)clearCamera();
  else if(through){
   // The same group of cells remains behind the dissolving HUD.
   scope.field();layer.hidden=false;
   if(retreat){
    goal=Math.max(bridgeStart(),travel(p,-.31));
    auto=interrupted=null
   }else fly(bridgeStart())
  }
  else if(target&&p>bridgeStart()&&!wheatTrail.active()){
   // A lateral jump may have changed the organism. Never dissolve
   // a different cell into the last frame of the original tissue.
   auto=interrupted=null;p=goal=bridgeStart()
  }
  fromTrail=false;
  if(!through)prefetch=null;
  wake();refresh()
 }
 function fail(error){
  console.error(error);
  if(mode==='bio'){
   const message=layer.shadowRoot.querySelector('#warning');
   message.textContent='Не удалось загрузить модель. Можно вернуться назад или повторить выбор.';
   setTimeout(()=>message.textContent='',5400);return
  }
  const wait=$('#waiting');wait.hidden=false;wait.dataset.state='failure';
  wait.querySelector('span').textContent='Не удалось загрузить объект. Проверьте соединение и поддержку WebGL 2.';
  const retry=wait.querySelector('button');retry.hidden=false;retry.textContent='Закрыть';
  retry.onclick=()=>{wait.hidden=true;wait.dataset.state='';retry.textContent='Повторить';repaint=true}
 }
 async function search(category='all',compare=false){
  if(modal()||picker.open||info.open)return;
  releaseProbe();
  try{
   if(!menu){
    const {directory}=await import('./directory.js');
    menu??=directory(sites,visit)
   }
   if(!modal())menu.open(category,mode==='bio'?scope.context():{cell:passage()?.cell},compare,recent.filter(x=>objectKey(x)!==objectKey(bookmarked)))
  }catch(error){fail(error)}
 }
 function microscope(){
  boot??=import('./microscope.js').then(({createMicroscope})=>{
   scope=createMicroscope(layer,{exit,search,visit,setPath});return scope
  }).catch(error=>{boot=null;throw error});
  return boot
 }
 function prepare(cell){
  if(mode||opening)return false;
  if(prefetch?.cell!==cell){
   const work={cell,ready:false};
   prefetch=work;
   microscope().then(async viewer=>{
    if(prefetch!==work||mode)return;
    await viewer.open({cell},{field:true,silent:true});
    if(prefetch===work&&!mode){work.ready=true;repaint=true}
   }).catch(error=>{if(work===prefetch){work.failed=true;console.error(error);repaint=true}})
  }
  return prefetch.ready
 }
 function activate(next){
  mode=next;releaseProbe();grab=null;fingers.clear();
  $('main').inert=true;$('#silk').hidden=true;
  layer.hidden=next!=='bio';sun.hidden=next!=='sky'&&next!=='sun';
  space.hidden=next!=='cosmos';
  if(space.hidden)cosmos?.sleep();
  layer.inert=false;
  if(next==='bio')scope.show()
 }
 // The surface renderer looks through the pore into the actual first
 // field of the microscope. There is no separate drawing of this cell.
 function wheatField(enter){
  if(mode||opening||!prepare('syria'))return;
  if(enter){
   fromTrail=false;
   activate('bio');
   scope.followWheat(!paused);
   return
  }
  // Hold a single frame on the far side of the slit. Reading WebGL
  // back for every pixel of travel would stall the camera on a phone.
  if(!prefetch.image||prefetch.width!==W||prefetch.height!==H){
   layer.inert=true;layer.hidden=false;
   scope.transition(0,null);
   const lens=layer.shadowRoot.querySelector('#living');
   const field=surface(lens.width,lens.height);
   field.drawImage(lens,0,0);
   Object.assign(prefetch,{width:W,height:H,image:field.canvas})
  }
  return prefetch.image
 }
 // The observation chapter borrows the live map, including the software
 // fallback. Copy in the same frame before WebGL releases its draw buffer.
 function drawEarth(destination,camera,marks){
  if(!globe||!W||!H)return;
  const view={...worldView(camera.zoom,now),lon:camera.lon,lat:camera.lat*rad};
  out.clearRect(0,0,W,H);
  globe(out,view);
  const base=$('#globe'),source=base&&base.style.visibility!=='hidden'?base:screenCanvas;
  if(destination.width!==source.width||destination.height!==source.height){
   destination.width=source.width;destination.height=source.height
  }
  destination.getContext('2d').drawImage(source,0,0);
  return {...view,points:marks.map(mark=>project(mark,view))}
 }
 async function openCosmos(path,job){
  opening=true;
  try{
   starsReady??=import('./cosmos/journey.js').then(({createCosmos})=>createCosmos(space,{
    origin:()=>({lon:cam.lon,lat:cam.lat}),draw:drawEarth,
    book:location=>{if(mode==='cosmos')setPath(location)},
    leave(view){
     exit(true);
     if(view){
      cam.lat=view.lat;cam.lon=wrap(view.lon);cam.zoom=cam.dest=view.zoom;
      paint(0,0,now);refresh()
     }
    },search
   })).catch(error=>{starsReady=null;throw error});
   cosmos=await starsReady;
   if(job!==serial)return;
   scope?.sleep();prefetch=null;fromTrail=false;
   activate('cosmos');cosmos.start(path)
  }catch(error){if(job===serial)fail(error)}
  finally{if(job===serial)opening=false}
 }
 // The directory is lateral navigation. Choosing an organism lands at
 // its portrait, with every earlier level available by zooming back.
 async function organism(key,job){
  if(!Object.hasOwn(passages,key))return;
  const region=['forest','ocean'].includes(key)?'klamath':key;
  const place=sites.find(s=>s.id===region);
  const old=mode==='bio'?layer.shadowRoot.querySelector('#notice'):$('#waiting');
  const label=mode==='bio'?old:old.querySelector('span');
  const timer=setTimeout(()=>{
   if(job!==serial)return;
   label.textContent='Загружаем маршрут…';old.hidden=false;
   const retry=old.querySelector('button');if(retry)retry.hidden=true
  },200);
  opening=true;
  const keys=region===key?[region]:[region,key];
  const release=keepRegion(region);
  try{
   for(const k of keys)if(layers.get(k)==='failed')layers.delete(k);
   await Promise.all(keys.map(requestScene));
   if(job!==serial)return;
   if(keys.some(k=>layers.get(k)!=='ready'))throw Error('Missing route to '+key);
   hideLayers();clearCamera();
   prefetch=null;fromTrail=false;
   target=place;side=key==='forest'?1:key==='ocean'?-1:0;
   cam.lat=target.lat;cam.lon=target.lon;
   p=goal=2;
   wake();paint(p,side,now);refresh();
   if(!reduced)$('main').animate([{opacity:.34},{opacity:1}],{duration:280,easing:'ease-out'})
  }catch(error){if(job===serial)fail(error)}
  finally{
   release();
   clearTimeout(timer);
   if(job===serial){if(old.dataset.state!=='failure')old.hidden=true;opening=false;repaint=true}
  }
 }
 async function visit(dest){
  const job=++serial;
  opening=false;
  if($('#waiting').dataset.state==='failure'){$('#waiting').dataset.state='';$('#waiting').hidden=true}
  // Return from a wheat experiment to the same native plant and its two journeys.
  if(['plant','co2','carbon13','water','leaf'].includes(dest.wheatSource)){
   const site=sites.find(o=>o.id==='syria');
   hideLayers();clearCamera();wake();prefetch=null;fromTrail=false;
   selectSite(site,true);
   cam.tween=null;cam.lon=site.lon;cam.lat=site.lat;
   p=goal=dest.wheatSource==='plant'?2:routeMax();
   repaint=true;refresh();setPath(mapPath());
   if(dest.wheatSource==='carbon13')wheatVoyage.start('co2',true);
   else if(['co2','water'].includes(dest.wheatSource))wheatVoyage.start(dest.wheatSource);
   return
  }
  if(dest.organism==='syria')dest={site:'syria'};
  if(dest.organism)return organism(dest.organism,job);
  if(dest.compare){try{await scope?.compare(dest.compare)}catch(error){fail(error)}return}
  if(dest.cosmos)return openCosmos(dest.cosmos,job);
  if(dest.way==='sky'||dest.way==='sun')return enter(dest.way);
  if(dest.site!==undefined){
   hideLayers();clearCamera();wake();prefetch=null;fromTrail=false;
   const key=['forest','ocean'].includes(dest.site)?'klamath':dest.site;
   const site=sites.find(s=>s.id===key);
   if(site)openSite(site,true);
   refresh();
   if(dest.site==='forest'||dest.site==='ocean'){
    fly(1);
    const follow=()=>{
     if(job!==serial||target!==site||!auto&&goal!==1)return;
     if(atFork())choose(dest.site==='forest'?1:-1);
     else requestAnimationFrame(follow)
    };
    requestAnimationFrame(follow)
   }
   return
  }
  if(wheatVoyage.active)wheatVoyage.pause(true);
  const quick=mode!=='bio';
  if(quick){
   opening=true;
   const wait=$('#waiting');wait.hidden=false;wait.dataset.state='opening';
   wait.querySelector('span').textContent='Загружаем модель…';wait.querySelector('button').hidden=true;
   if(auto){auto=null;goal=p}
   prefetch=null;
  }
  try{
   const viewer=await microscope();if(job!==serial)return;
   await viewer.open(dest);
   if(job!==serial)return;
   if(quick){
    fromTrail=false;activate('bio');
    if(!reduced)layer.animate([{opacity:0},{opacity:1}],{duration:380,easing:'ease-out'})
   }
   $('#waiting').hidden=true;
  }catch(error){if(job===serial)fail(error)}finally{if(job===serial)opening=false}
 }
 function enter(which='bio',quick=false){
  if(modal()||picker.open||info.open)return;
  if(which==='cosmos')return visit({cosmos:'cosmos/space/0'});
  if(which==='bio'){
   if(quick||!routeEnd()||!prefetch?.ready)return search('cells');
   fromTrail=true;activate('bio');return
  }
  serial++;scope?.sleep();prefetch=null;fromTrail=false;activate(which);
  sky??=astronomy(sun,exit,search);sky.start(which);setPath(which)
 }
 function update(){
  port.hidden=!onEarth();
  if(mode||opening)return;
  setPath(mapPath());
  if(!target||p<=bridgeStart()||wheatTrail.active()){
   if(!layer.hidden){layer.hidden=true;scope?.sleep()}
   if(prefetch&&passage()?.cell!==prefetch.cell)prefetch=null;
   return
  }
  if(!prefetch?.ready)return;
  const f=S(focusStart(),1,bridgeProgress());
  layer.hidden=!f;layer.inert=true;
  if(f>0)scope.transition(f,siteBackdrop(f));
  if(routeEnd())enter()
 }
 async function navigate(path){
  if(!path)return visit({site:''});
  if(['sun','sky'].includes(path))return enter(path);
  const [kind,value]=path.split('/');
  if(kind==='cosmos')return visit({cosmos:path});
  // Old bridge bookmarks now start the same continuous flight.
  if(kind==='site')return visit({site:value});
  if(kind==='organism'&&Object.hasOwn(passages,value))return visit({organism:value});
  const {parseRoute}=await import('./route.js');
  const dest=parseRoute(path);
  if(dest)return visit(dest);
  setPath('')
 }
 window.frameElement?.addEventListener('earth-navigate',e=>navigate(e.detail));
 port.querySelectorAll('button').forEach(b=>b.onclick=()=>enter(b.dataset.way,true));
 $('#find').onclick=()=>search();
 document.addEventListener('keydown',e=>{
  if(modal()||picker.open||info.open)return;
  if(e.key==='/'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.composedPath().some(el=>el.matches?.('input,textarea'))){
   e.preventDefault();search();return
  }
  if(mode==='cosmos')return cosmos.key(e);
  if(mode&&mode!=='bio')return sky.key(e);
 });
 if(standalone)window.addEventListener('hashchange',()=>navigate(filePath()).catch(fail));
 const first=standalone?filePath():new URLSearchParams(location.search).get('path');
 if(first)navigate(first).catch(fail);
 return {enter,update,prepare,visit,search,wheatField,retry(){prefetch=null;repaint=true},
   fieldHeight:id=>prefetch?.ready&&prefetch.cell===id?scope.fieldHeight(id,W/H):0,
   get microscope(){return mode==='bio'?scope:undefined},
   get active(){return !!mode},get opening(){return opening},get modal(){return modal()},get failed(){return prefetch?.failed},
   label:()=>passage()?.title||'К клетке',
   frame(t,dt){
    if(modal())return;
    if(mode==='cosmos'){
     if(repaint||atlasAnimating){repaint=atlasAnimating=false;cosmos.redraw()}
    }else if(mode!=='bio')sky?.frame(t,dt)
   }
 };
})();
