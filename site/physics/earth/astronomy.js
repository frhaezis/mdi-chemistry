// The eclipse and solar interior share Earth's input conventions. Their
// ephemeris and procedural textures load only when a visitor leaves Earth.
function astronomy(root,exit,search){
 root.innerHTML=`
  <canvas id="starview" aria-label="Приближайте колёсиком или двумя пальцами"></canvas><div class="shade"></div>
  <div class="at-head">
    <button id="at-earth">↖　Земля</button>
    <nav><button id="at-search">Найти</button><button id="replay" aria-label="Повторить процесс">↻</button><button id="freeze" aria-label="Пауза">Ⅱ</button></nav>
  </div>
  <div id="at-caption"><small></small><h2></h2><p></p></div>
  <div id="at-foot"><button id="at-return">↑　Назад</button><div id="at-bar"></div><button id="at-next"></button></div>
  <div id="depth"><input type="range" min="0" max="600" value="0" step="1" aria-label="Глубина"><small></small></div>
  <div id="at-status" role="status"></div>`;
 const $=s=>root.querySelector(s),bar=$('#at-bar'),slider=$('#depth input');
 const solar=$('#starview'),g=solar.getContext('2d'),status=$('#at-status');
 let mode='',loaded,depth=0,to=0,clock=0,hold=reduced,dirty=true,last=0;
 const limit=()=>mode==='sky'?3:6;
 const pointers=new Map();
 function seek(d){to=clamp(d,0,limit());dirty=true}
 function prev(){if(to<=1)exit();else seek(Math.ceil(to-.001)-1)}
 function next(){if(to===limit())exit();else seek(Math.floor(to+.001)+1)}
 function stop(){hold=!hold;dirty=true}
 $('#at-earth').onclick=()=>exit(true);
 $('#at-search').onclick=()=>search('all');
 $('#at-next').onclick=next;$('#at-return').onclick=prev;
 $('#freeze').onclick=stop;
 $('#replay').onclick=()=>{clock=0;hold=false;dirty=true};
 slider.oninput=()=>seek(slider.valueAsNumber/100);
 let pinch;
 const gap=()=>{const [a,b]=pointers.values();return Math.max(10,Math.hypot(a.x-b.x,a.y-b.y))};
 solar.onpointerdown=e=>{
  if(e.button||pointers.size>=2)return;
  solar.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2)pinch={base:to,d:gap()}
 };
 solar.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const prev=pointers.get(e.pointerId);
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  seek(pointers.size===2?pinch.base+Math.log2(gap()/pinch.d):to+(prev.y-e.clientY)/H*1.6)
 };
 solar.onlostpointercapture=solar.onpointerup=solar.onpointercancel=e=>pointers.delete(e.pointerId);
 root.onwheel=e=>{
  e.preventDefault();e.stopPropagation();
  seek(to+clamp(e.deltaY*(e.deltaMode?17:1)/(e.ctrlKey?-180:940),-.28,.28))
 };
 function key(e){
  if(e.target===slider&&!['Home','Escape'].includes(e.key)||e.target.closest('button')&&['Enter',' '].includes(e.key))return;
  const action={ArrowUp:()=>seek(to-.16),ArrowDown:()=>seek(to+.16),PageUp:prev,PageDown:next,
   Home:()=>exit(true),Escape:()=>exit(),End:()=>seek(limit()),' ':stop}[e.key];
  if(action){action();e.preventDefault()}
 }
 function caption(){
  const n=Math.round(depth),chapter=mode==='sky'?loaded.sky:loaded.sunPath;
  const [title,desc]=chapter[n];
  const forward=mode==='sky'?['К Луне','К полной фазе','Дальше']:['К ядру','К протонам','Гелий-3','Гелий-4','К атомам','К связи'];
  const write=(s,t)=>{const a=$(s);if(a.textContent!==t)a.textContent=t};
  write('#at-caption small',n<5?'Физика':'Химия');write('#at-caption h2',title);write('#at-caption p',desc);
  write('#freeze',hold?'▷':'Ⅱ');$('#freeze').setAttribute('aria-label',hold?'Продолжить движение':'Пауза');
  write('#at-return',to<=1?'↑　К Земле':'↑　Назад');
  write('#at-next',to>=limit()?'К Земле ↗':forward[Math.floor(to)]+'　↓');
  if(!slider.matches(':active'))slider.value=Math.round(depth*100);
  write('#depth small',Math.round(depth/limit()*100)+' %');
  Array.from(bar.children).forEach((el,i)=>el.classList.toggle('here',i+1===n))
 }
 async function start(which){
  mode=which;depth=clock=0;to=.16;hold=reduced;dirty=true;pointers.clear();
  root.hidden=false;root.dataset.mode=which;
  slider.max=limit()*100;
  const titles=mode==='sky'?['Сближение','Полная фаза','Выход']:['Ядро','Дейтерий','Гелий-3','Гелий-4','Атомы','Связь'];
  bar.replaceChildren(...titles.map((title,i)=>{
    const b=document.createElement('button');b.textContent=title;b.onclick=()=>seek(i+1);return b
  }));
  status.hidden=false;status.textContent='Подготовка модели…';
  try{
   loaded=await import('./solar.js');
   loaded.ready.then(()=>dirty=true);
   status.hidden=true;
  }catch(error){status.textContent='Не удалось загрузить модель. Вернитесь к Земле и попробуйте ещё раз.'}
 }
 function frame(t,dt){
  if(!loaded)return;
  const w=Math.round(W*dpr),h=Math.round(H*dpr);
  if(w!==solar.width||h!==solar.height){solar.width=w;solar.height=h;g.setTransform(dpr,0,0,dpr,0,0);dirty=true}
  if(to!==depth){
   depth+=reduced?to-depth:clamp((to-depth)*(1-Math.exp(-9*dt)),-dt*.88,dt*.88);
   if(Math.abs(to-depth)<.002||reduced)depth=to;
   if(!depth)return exit();
   dirty=true
  }
  root.style.opacity=String(S(0,.14,depth));
  if(!hold)clock+=dt;
  if(dirty||!hold&&t-last>29){
   loaded.draw(g,mode,depth,hold&&clock===0?3.5:clock,W,H);
   caption();last=t;dirty=false
  }
 }
 return {start,key,frame}
}
