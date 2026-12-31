// Both entrances share the mesophyll, chloroplast and carbon branch.
// Distances here are optical stops on an explanatory, reversible timeline.
const wheatVoyage=(()=>{
 const air=[
  [-2.45,'Поверхность листа','Между жилками тянутся ряды устьиц. Следим за молекулой CO₂.'],
  [-1.25,'Устьице','Две замыкающие клетки меняют ширину щели. Попробуйте изменить условия.'],
  [-.52,'Подустьичная полость','CO₂ диффундирует внутрь листа. Водяной пар может выйти через ту же щель.']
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
 const common=[
  [0,'Мезофилл','Вдоль клеточных стенок видны хлоропласты. В центре каждой клетки находится крупная вакуоль.'],
  [1.12,'Клеточная стенка','Влажная сеть целлюлозных микрофибрилл проницаема для воды и растворённых веществ.'],
  [2.77,'Цитозоль','Между вакуолью и мембраной клетки лежит тонкий слой цитоплазмы.'],
  [3.58,'Хлоропласт','За двумя мембранами оболочки видны строма и граны из стопок тилакоидов.']
 ];
 const light=[
  [4.57,'Фотосистема II','Вода подходит со стороны люмена тилакоида к кислородвыделяющему комплексу.'],
  [5.08,'Окисление воды','2H₂O → O₂ + 4H⁺ + 4e⁻. Кислород выделяется, протоны остаются в люмене.'],
  [6,'Перенос электронов','От ФСII через пластохинон, комплекс b₆f и пластоцианин к ФСI.'],
  [6.68,'Образование НАДФН','После возбуждения ФСI электроны через ферредоксин и ФНР восстанавливают НАДФ⁺.'],
  [7.05,'АТФ-синтаза','Параллельно протоны возвращаются в строму. Вращение ротора обеспечивает синтез АТФ.'],
  [7.68,'К циклу Кальвина','В строме АТФ и НАДФН используются для восстановления углерода.']
 ];
 const calvin=[
  [8,'Рубиско','CO₂ присоединяется к пятиуглеродному РуБФ. Метка показывает углерод из CO₂.'],
  [8.52,'Две молекулы 3-ФГК','Шестиуглеродный промежуточный продукт распадается. Метка остаётся в одной из двух молекул.'],
  [9,'Восстановление','АТФ обеспечивает фосфорилирование, НАДФН отдаёт восстановительные эквиваленты.'],
  [9.58,'Регенерация РуБФ','На три CO₂ образуются шесть триозофосфатов. Пять участвуют в восстановлении запаса РуБФ.'],
  [10,'Судьба углерода','Один триозофосфат составляет чистый выход цикла. Выберите дальнейший путь.']
 ];
 const ends={
  starch:[10.01,'Крахмал','В строме углерод через гексозофосфаты и АДФ-глюкозу включается в гранулу временного крахмала.'],
  export:[10.01,'Экспорт углерода','Переносчик обменивает триозофосфат на фосфат. В цитозоле углерод доступен для синтеза сахарозы.']
 };
 const gateNotes={
  open:'Синий свет активирует H⁺-АТФазу. Вход K⁺ и воды повышает тургор замыкающих клеток.',
  dry:'При дефиците воды сигнал АБК вызывает выход анионов и K⁺. Вода уходит, тургор падает.'
 };
 const entries=$('#wheat-entry'),group=$('#voyage'),selector=$('#voyage-stages'),slider=$('#voyage-range');
 const caption=$('#voyage-caption'),summary=$('#voyage-text'),play=$('#voyage-play');
 const gate=$('#wheat-gate'),fork=$('#wheat-branch'),inspect=$('#voyage-detail');
 const shell=$('main');
 let route='',stages=[],distance=0,clock=0,first=0,product='',lastStage=-1,previousPause=false;
 let aperture=1,wet=true,dirty=false,lastControls='';
 const pointers=new Map();
 let span=0;
 const water=()=>route==='water';
 const choosing=()=>distance===10&&!product;
 const ended=()=>distance===11;
 function signpost(){
  if(distance>=10&&product)return ends[product];
  return stages.findLast(([x])=>distance>=x)||stages[0]
 }
 function detail(){
  const cell='syria',part='chloroplast';
  if(distance<1.6)return ['Клетка мезофилла',{cell}];
  if(distance<2.77)return ['Мембрана клетки',{cell,part:'membrane'}];
  if(distance<4.57)return ['Хлоропласт',{cell,part}];
  if(water()&&distance<7.68){
   const step=distance<6?0:distance<6.32?1:distance<6.68?2:distance<7.05?3:4;
   return ['Световые реакции',{cell,part,path:'light',step,...(step?{}:{trace:0})}]
  }
  const step=distance<9?0:distance<9.3?1:distance<9.58?2:3;
  return ['Цикл Кальвина',{cell,part,path:'calvin',step,...(step?{}:{trace:27})}]
 }
 function update(){
  const stage=signpost();
  slider.value=!water()&&distance>=8?distance-3:distance;
  slider.style.setProperty('--pos',(+slider.value-first)/(+slider.max-first)*100+'%');
  const index=stages.indexOf(stage);
  const action=ended()?'again':paused?'play':'pause';
  const [name]=detail();
  const controls=[action,name,wet,distance===first].join('/');
  if(lastStage===index&&lastControls===controls)return;
  lastControls=controls;
  if(lastStage!==index){
   selector.value=String(stage[0]>10?10:stage[0]);
   caption.textContent=stage[1];lastStage=index;
   document.title=stage[1]+' · science_sicktion'
  }
  const regulating=!water()&&distance>=-1.25&&distance<-.52;
  gate.hidden=!regulating;fork.hidden=!choosing();
  const label=regulating?gateNotes[wet?'open':'dry']:stage[2];
  if(summary.textContent!==label)summary.textContent=label;
  inspect.hidden=distance<0||choosing();
  if(inspect.textContent!==name)inspect.textContent=name;
  const state=ended()?'Сначала':paused?'Продолжить':'Пауза';
  if(play.title!==state){play.title=state;play.setAttribute('aria-label',state)}
  play.dataset.action=action;
  play.disabled=choosing()||!wet;
  $('#voyage-forward').disabled=ended()||choosing()||!wet;
  $('#voyage-before').disabled=distance===first;
  slider.setAttribute('aria-valuetext',stage[1]);
  $('#wheat-open').setAttribute('aria-pressed',String(wet));
  $('#wheat-dry').setAttribute('aria-pressed',String(!wet));
 }
 function start(id){
  if(!wheatTrail.active()||!routeEnd()||route)return;
  route=id;first=water()?-4:-2.45;
  distance=first;clock=0;lastStage=-1;product='';wet=true;aperture=1;
  stages=[...(water()?root:air),...common,
   water()?[1.98,'Аквапорин','Молекулы проходят через узкую пору по одной, меняя ориентацию. Поток зависит от разности водных потенциалов.']:
    [1.98,'Плазмалемма','Растворённая молекула CO₂ диффундирует через мембрану клетки в цитозоль.'],
   ...(water()?light:[[4.57,'Строма','В строме хлоропласта молекула CO₂ приближается к активному центру Рубиско.']]),...calvin
  ].sort((a,b)=>a[0]-b[0]);
  selector.replaceChildren(...stages.map(([x,name])=>new Option(name,x)));
  slider.min=first;slider.max=water()?11:8;
  shell.dataset.voyage=id;entries.hidden=true;group.hidden=false;
  $('#voyage-tag').textContent=water()?'H₂O':'CO₂';
  $('#back span').textContent='К листу';back.setAttribute('aria-label','К листу');
  previousPause=paused;
  grab=null;fingers.clear();toggle(reduced);
  dirty=true;update();screenCanvas.focus({preventScroll:true})
 }
 function leave(restore=true){
  if(!route)return;
  route='';group.hidden=true;delete shell.dataset.voyage;
  wheatLeaf.release();wheatXylem.release();wheatCarbon.release();
  toggle(previousPause);grab=null;fingers.clear();pointers.clear();
  repaint=true;
  if(restore){
   paint(p,side,now);refresh();screenCanvas.focus({preventScroll:true})
  }
 }
 function pause(value){
  if(!value&&(choosing()||!wet))return;
  if(!value&&ended()){distance=first;product='';dirty=true}
  toggle(value);update()
 }
 function seek(x,stop=true){
  if(!wet&&x< -1.25){wet=true;aperture=1}
  if(!wet&&x>=-.52){x=-.56;stop=true;selector.value='-1.25'}
  distance=clamp(x,first,product?11:10);
  if(distance<=10)product='';
  if(stop||choosing()||ended())toggle(true);
  dirty=true;update()
 }
 function advance(dir){
  if(dir<0&&distance===first)return leave();
  const destination=dir<0?stages.findLast(([x])=>x<distance-.04):stages.find(([x])=>x>distance+.04);
  seek(destination?destination[0]:dir<0?first:11)
 }
 function selectEnd(value){
  product=value;lastStage=-2;seek(reduced?11:10.01);
  if(!reduced)pause(false)
 }
 function apertureControl(open){
  wet=open;if(reduced)aperture=open?1:0;
  seek(-.95);
  if(open&&!reduced)pause(false)
 }
 function inspectDetail(){
  pause(true);journey.visit(detail()[1])
 }
 function explain(){
  $('#aboutTitle').textContent=signpost()[1];
  $('#field-level').replaceChildren();$('#fieldbook').replaceChildren();
  const notes=[summary.textContent];
  if(distance<0&&!water())notes.push('У злаков две гантелевидные замыкающие клетки работают вместе с боковыми побочными клетками. При закрытии устьица поступление CO₂ и потеря водяного пара снижаются. Вода и CO₂ движутся в обе стороны.');
  else if(distance<4&&water())notes.push('Это одна из возможных траекторий воды. Основная часть поглощённой растением воды испаряется при транспирации. Здесь выбрана малая доля, достигающая фотосистемы II.');
  else if(distance<4)notes.push('В первичной стенке мезофилла пшеницы целлюлозные микрофибриллы окружены матриксом с арабиноксиланами. На границе с межклетником CO₂ растворяется в воде.');
  else if(distance<8&&water())notes.push('Метка после окисления воды обозначает перенос заряда. Для восстановления НАДФ⁺ нужны два электрона и протон стромы. Протоны проходят из люмена в строму через АТФ-синтазу. Обе ветви идут одновременно.');
  else notes.push('Чтобы получить один триозофосфат с регенерацией акцептора, цикл расходует 3 CO₂, 9 АТФ и 6 НАДФН. Внутри хлоропласта углерод можно временно сохранить в крахмале. При экспорте триозофосфата фосфат возвращается в строму.');
  notes.push('Учебная модель. Масштаб, темп, цвета и число частиц меняются по ходу движения.');
  $('#bio').textContent=notes.join(' ');
  info.querySelectorAll('details').forEach(d=>d.open=false);
  info.showModal();info.scrollTop=0
 }
 function draw(){
  const s=distance;
  const layer=(alpha,fn)=>{
   if(alpha<=0)return;
   out.save();out.globalAlpha=clamp(alpha);fn();out.restore()
  };
  out.fillStyle='#153830';out.fillRect(0,0,W,H);
  if(s<0&&water())layer(1,()=>wheatXylem.draw(out,W,H,s+4,clock));
  if(!water()&&s< -1.32){
   const zoom=4.2*S(-2.45,-1.23,s);
   layer(1,()=>wheatTrail.descent(wheatTrail.length+nearSpan()+zoom))
  }
  if(s<4){
   const a=water()?S(-.32,0,s):S(-2.27,-1.32,s);
   layer(a,()=>wheatLeaf.draw(out,W,H,s,clock,water(),aperture))
  }
  if(s>=3.29){
   layer(S(3.29,4,s),()=>wheatCarbon.draw(out,W,H,Math.max(0,s-4),clock,route,product))
  }
  const shade=out.createLinearGradient(0,0,0,H);
  for(const [x,a] of [[0,.66],[.22,.04],[.58,0],[.79,.4],[1,.97]])shade.addColorStop(x,'rgba(1,11,22,'+a+')');
  out.fillStyle=shade;out.fillRect(0,0,W,H)
 }
 function frame(dt){
  if(!paused){
   clock+=dt;
   // At the carbon branch, wait for a deliberate choice on both routes.
   const speed=distance>=6&&distance<7?.145:.201;
   let s=distance+Math.min(.066,dt)*speed;
   if(!water()&&distance<=5&&s>5)s+=3;
   seek(s,false)
  }
  if(Math.abs(aperture-Number(wet))>.001){
   aperture=mix(aperture,Number(wet),1-Math.exp(-dt*3.4));dirty=true
  }
  if(dirty||repaint){draw();dirty=repaint=false}
 }
 function step(delta){
  if(delta<0&&distance===first)return leave();
  let s=distance+delta;
  if(!water()&&s>5&&s<8)s+=delta>0?3:-3;
  seek(s)
 }
 function key(e){
  if(e.target.matches('select,input'))return;
  if(e.key==='Escape'||e.key==='PageUp')leave();
  else if(e.key==='ArrowRight')advance(1);
  else if(e.key==='ArrowLeft')advance(-1);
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
 $('#wheat-dry').onclick=()=>apertureControl(false);
 $('#wheat-open').onclick=()=>apertureControl(true);
 $('#wheat-starch').onclick=()=>selectEnd('starch');
 $('#wheat-export').onclick=()=>selectEnd('export');
 $('#voyage-before').onclick=()=>advance(-1);
 $('#voyage-forward').onclick=()=>advance(1);
 play.onclick=()=>pause(!paused);
 selector.onchange=()=>{seek(+selector.value);selector.blur()};
 slider.oninput=()=>{
  const v=+slider.value;
  seek(!water()&&v>5?v+3:v)
 };
 slider.onchange=()=>slider.blur();
 inspect.onclick=inspectDetail;
 return {get active(){return !!route},start,frame,leave,step,pause,key,drag,explain,
  sync(){
   const visible=!route&&wheatTrail.active()&&routeEnd();
   if(visible&&entries.hidden)wheatXylem.warm?.();
   entries.hidden=!visible
  },
  resume(){dirty=true;update();document.title=signpost()[1]+' · science_sicktion'}
 }
})();
