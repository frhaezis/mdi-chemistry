'use strict';
const stage=document.getElementById('stage');
const controls=document.getElementById('controls');
const earth=document.getElementById('earth');
const params=new URLSearchParams(location.search);
const host=params.has('host');
const localControl=params.get('local')==='1';
const localKey='ny2027-local-control';
const hostAccess=host?params.get('access'):null;
const remoteHeaders=hostAccess?{'X-Holiday-Host':hostAccess}:{};
const controlEndpoint='../api/newyear2027/control';
document.body.classList.toggle('projector',!host);
const radio=document.getElementById('radio');
const radioToggle=document.getElementById('radioToggle');
const radioPlayer=document.getElementById('radioPlayer');
radio.hidden=host;
radioToggle.onclick=()=>{
 const open=radio.classList.toggle('expanded');
 radioToggle.setAttribute('aria-expanded',String(open));
 radioPlayer.hidden=!open;
};
const initial=()=>({phase:'earth',warm:0,current:null,reveal:false,used:[],awarded:0});
let state=initial();
let version=-1;
let writing=false;
let syncTask;
let reached=false;
let survivalIntro=false;
let scrollOpened=false;
let scrollIntro=false;
let travelling=false;
let rehearsing=false;
function requestRide(){earth.contentWindow?.postMessage({type:'ny-ride',destination:state.destination},location.origin);}
earth.addEventListener('load',()=>{if(travelling)requestRide();});
let recording;
let stopAudio;
const audio=new Audio();
const clips=new Map();
const talks=[
 ['Мандарины как основа мировой экономики','1Zm6tupLhjwHEA-cRd8CzBgGVefgkOU-m'],
 ['Оливье — блюдо или философия жизни?','1BzmGAI01uNdx9YfwT8TnZVpzAoQBPRrU'],
 ['Бизнес-план по продаже снега зимой','1QPEYoEZ0__bc4lmED-bCv_xoy5LxRFol'],
 ['Секретная жизнь лаборатории на каникулах','1wB1ml6ojnKwXiMNdPq3oofO2lP_5Tisj'],
 ['Снеговики и проблема глобального потепления','1Qjob2riVjAvWrGUCg0J2NXdbaLE_pBWM']
];
const skits=[
 ['Дед Мороз на проходной','Дед Мороз пытается пройти через вахту с мешком без пропуска, накладной и списка подарков.','2–3'],
 ['Лифт в 23:50','За десять минут до Нового года в лифте застряли человек с тазиком оливье, курьер с ёлкой и сосед, который «вышел на секунду вынести мусор».','3'],
 ['29 декабря, 17:55','До закрытия года пять минут, у окна бухгалтерии сошлись трое с фразой «мне только подписать», а принтер зажевал последний бланк.','3–4'],
 ['Маша навайбкодила наночастицы Даше.','','2–3'],
 ['Последняя сетка мандаринов','31 декабря в магазине осталась последняя сетка мандаринов, и вокруг неё сошлись трое предельно вежливых интеллигентных людей.','3'],
 ['Сухов начал моделировать матриксы опухолевых тканей.','','2–4'],
 ['Вопрос за столом','31 декабря родственники за праздничным столом впервые попросили «ну объясни по-простому, чем ты там вообще занимаешься».','3–4'],
 ['Время застыло, окно в 12-ой таки начало падать.','','2–4']
];
const translations=[
 ['Я выпил три кружки кофе, но всё равно засыпаю на ходу',['насыщение рецепторов','резистентность','вертикальная устойчивость']],
 ['Кот уронил ёлку и смотрит на меня с невинным видом',['смещение центра масс','хвойный объект','причинно-следственная связь']],
 ['Я чистил мандарин, и сок брызнул прямо в глаз',['тургорное давление','аэрозольный выброс','оптический анализатор']],
 ['Я побежал за подарками 31 декабря за час до закрытия магазина',['точка невозврата','броуновское движение','плотная популяция']],
 ['Я так удобно лёг на диван, что не могу дотянуться до пульта',['потенциальная яма','энергия активации','радиус взаимодействия']],
 ['Я ищу телефон по всей квартире, хотя держу его в руках',['ошибка наблюдателя','источник сигнала','ложноотрицательный результат']]
];
let translationIntro=false;
let skitIntro=false;
let talkIntro=false;
let slidesModule,slideLibrary;
const loadSlides=()=>slidesModule??=import('./talk-slides.js').then(module=>slideLibrary=module);
const categories=['Кадры из фильмов','Угадай мелодию','Новый год в мире','Новогодний реквизит','Чёрный ящик'];
function quizFilm(slot){
 const alternate=state.reserveFilms?.[slot-3];
 return window.quizFilms[alternate?slot+2:slot];
}
function showFilm(parent,film){
 const figure=element(parent,'figure',undefined,'quiz-film');
 const picture=element(figure,'img');
 picture.alt='Кадр из фильма';
 picture.referrerPolicy='no-referrer';
 let candidate=0;
 picture.onerror=()=>{
  const next=film.images[++candidate];
  if(next)picture.src=next;
  else {
   picture.remove();
   element(figure,'p',film.hint,'quiz-film-hint');
  }
 };
 picture.src=film.images[0];
}
const boxImages=['dewar','tuning-fork','kaleidoscope','metronome','polarized-glasses'];
const notes=[
 'Вакуум между стенками сосуда Дьюара снижает теплообмен. Так можно хранить и горячую жидкость, и жидкий азот.',
 'Зубцы камертона колеблются с заданной частотой.',
 'Зеркала многократно отражают одни и те же фрагменты.',
 'Маятник задаёт темп регулярными щелчками.',
 'Линзы подавляют часть поляризованного отражённого света.'
];
const worldNotes=['В Великом Устюге находится резиденция российского Деда Мороза.','В традиции первого гостя уголь символизирует тепло в доме.','Красный цвет традиционно ассоциируется с удачей.','Под каждый удар часов съедают по одной виноградине.','Прыжок символизирует вступление в новый год.'];
function element(parent,tag,value,cls){
 const node=document.createElement(tag);
 if(value!==undefined)node.textContent=value;
 if(cls)node.className=cls;
 parent.append(node);
 return node;
}
function button(parent,label,action,disabled=false){
 const node=element(parent,'button',label);
 node.type='button';node.disabled=disabled;node.onclick=action;return node;
}
function acceptControl(next){
 if(!next?.state||next.version<=version)return;
 version=next.version;
 const previous=state;
 state=next.state;
 if(!host)window.holidayRadio?.apply(state,previous);
 else updateHostRadio(state,previous);
 if(previous.current!==state.current||state.reveal||state.phase==='earth')audio.pause();
 if(state.phase==='earth')scrollOpened=false;
 if(!host&&state.ride!==previous.ride&&state.ride&&!state.finale){
  rehearsing=false;
  const destination=state.destination??'flight';
  const resetScene=travelling||previous.finale||!earth.src;
  reached=false;
  scrollIntro=talkIntro=skitIntro=translationIntro=survivalIntro=false;
  scrollOpened=destination==='quiz';
  travelling=['flight','molecule','cyanobacteria','fungus','ribosome','archaeol'].includes(destination);
  const scene='../physics/earth/scene.html?newyear=1&ride='+state.ride;
  if(!['quiz','talks','skits','translate','fortune','survival','auction'].includes(destination)||resetScene)earth.src=scene;
 }
 if(!state.finale&&finaleView){
  clearTimeout(letterTimer);
  finaleView=0;
  document.body.classList.remove('in-finale');
 }
 if(host&&state.flightError!==previous.flightError&&state.flightError>=state.ride)
  finaleStatus.textContent='Маршрут остановился. Повторите перелёт или откройте пластохинол напрямую.';

 if(Object.keys(state).some(key=>!['radioCommand','radioVolume','radioDecks'].includes(key)&&
  JSON.stringify(state[key])!==JSON.stringify(previous[key])))render();
 const clip=state.current!==previous.current&&state.current!==null&&!state.reveal&&window.quizQuestions[state.current]?.[2];
 if(clip&&(!host&&scrollOpened||host&&clips.has(clip)))play(clip);
}
function syncControl(){
 if(localControl){
  const next=JSON.parse(localStorage.getItem(localKey)??'null');
  acceptControl(next??{version:0,state:initial()});
  return Promise.resolve();
 }
 if(syncTask)return syncTask;
 if(writing)return;
 syncTask=(async()=>{
  try{
   const response=await fetch(controlEndpoint,{headers:remoteHeaders});
   if(!response.ok)throw new Error((await response.json()).error);
   acceptControl(await response.json());
  }catch(error){if(host&&version<0)finaleStatus.textContent=error.message||'Нет связи с экраном.';}
  finally{syncTask=undefined;}
 })();
 return syncTask;
}
async function commit(update,retryConflict=false){
 if(localControl){
  await syncControl();
  const next={version:version+1,state:{...state,...update}};
  localStorage.setItem(localKey,JSON.stringify(next));
  acceptControl(next);
  return true;
 }
 if(writing)return false;
 if(version<0){await syncControl();if(version<0)return false;}
 if(writing)return false;
 writing=true;
 try{
  for(let attempt=0;;attempt++){
   const response=await fetch(controlEndpoint,{
    method:'POST',headers:{...remoteHeaders,'Content-Type':'application/json'},
    body:JSON.stringify({version,update})
   });
   const result=await response.json();
   acceptControl(result);
   if(response.ok)return true;
   if(response.status!==409||!retryConflict||attempt>=2)
    throw new Error(result.error||'Команда изменилась. Повторите действие.');
   if(!result.state){
    const latest=await fetch(controlEndpoint,{headers:remoteHeaders});
    if(!latest.ok)throw new Error('Нет связи с экраном.');
    acceptControl(await latest.json());
   }
  }
 }catch(error){
  if(host)finaleStatus.textContent=error.message||'Команда не отправилась.';
  return false;
 }finally{writing=false;}
}
function play(name){
 clearTimeout(stopAudio);
 const src=clips.get(name)||new URL('clips/'+name,location.href).href;
 audio.src=src;
 audio.play().then(()=>{stopAudio=setTimeout(()=>audio.pause(),10000)}).catch(()=>{
  if(recording)recording.textContent='Фрагмент недоступен. Загрузите файл '+name+' и нажмите «Воспроизвести».';
 });
}
function openQuestion(i){
 if(state.phase!=='board'||state.current!==null||state.used.includes(i))return;
 commit({current:i,reveal:false});

}
function advance(amount=0){
 if(!state.reveal)return;
 if(state.phase==='warm'){
  const warm=state.warm+1;
  commit({warm,phase:warm===5?'board':'warm',reveal:false});
 }else if(state.current!==null){
  commit({used:[...state.used,state.current],current:null,reveal:false,awarded:state.awarded+amount});
 }
}
function contentControls(parent){
 element(parent,'p','Файлы музыкальных фрагментов 01.mp3–05.mp3');
 const input=element(parent,'input');input.type='file';input.multiple=true;input.accept='audio/*';
 input.onchange=()=>{for(const file of input.files){if(clips.has(file.name))URL.revokeObjectURL(clips.get(file.name));clips.set(file.name,URL.createObjectURL(file));}input.title='Загружено: '+clips.size;};
}

const mailQr=document.getElementById('mailQr');
const finaleStart=document.getElementById('finaleStart');
const finaleStatus=document.getElementById('finaleStatus');
const finaleEndpoint='../api/newyear2027/mail/finale';
let finaleView=null;
let finaleOrbit=false;
let letterQueue;
let letterIndex=0;
let letterTimer;
async function mailbox(method='GET'){
 const response=await fetch(finaleEndpoint,{method,headers:remoteHeaders});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error||'Почта недоступна.');
 return result;
}
finaleStart.hidden=!host;
let hostVolume,hostTrack,hostToggle,hostNext,hostLists,hostRadioSnapshot;
function updateHostRadio(current,previous){
 if(!hostTrack)return;
 const decks=current.radioDecks;
 const active=decks?.find(deck=>deck.active>=0);
 hostTrack.textContent=active?.tracks[active.active]??'Радио';
 hostToggle.textContent=active?.playing?'Пауза':'Играть';
 hostToggle.disabled=!decks?.some(deck=>deck.loaded);
 hostNext.disabled=!active;
 if(current.radioVolume!==previous.radioVolume&&!hostVolume.matches(':active'))hostVolume.value=current.radioVolume??100;
 if(JSON.stringify(decks)===hostRadioSnapshot)return;
 hostRadioSnapshot=JSON.stringify(decks);
 hostLists.forEach((select,index)=>{
  const deck=decks?.[index];
  select.replaceChildren(new Option('Выбрать трек',''),...(deck?.tracks??[]).map((title,i)=>new Option(title,String(i))));
  select.disabled=!deck?.loaded;
  select.value=String(deck?.active??-1);
  if(select.selectedIndex<0)select.selectedIndex=0;
 });
}
if(host){
 const nav=document.querySelector('nav');
 nav.before(stage,controls);
 const menu=element(nav,'section',undefined,'host-console');
 const program=element(menu,'section',undefined,'host-program');
 element(program,'h2','Программа вечера');
 function contestRow(title){
  const row=element(program,'section',undefined,'host-contest-row');
  element(row,'h3',title);
  return element(row,'div',undefined,'host-contest-actions');
 }
 const route=contestRow('1. Своя игра');
 function move(destination,label,group){
  button(group,label,async()=>{
   if(version<0)await syncControl();
   const update={ride:Date.now(),destination,finale:0,
    phase:destination==='quiz'?(state.warm===5?'board':'warm'):'earth'};
   if(destination==='translate')update.translationIndex=Math.max(0,state.translationIndex??0);
   if(await commit(update,true))finaleStatus.textContent='Команда отправлена на экран зала.';
  });
 }
 function resetContest(group,label,message,fields,destinations){
  button(group,label,async()=>{
   if(!confirm(message))return;
   if(version<0)await syncControl();
   const active=!state.finale&&destinations.includes(state.destination);
   const update=active?{...fields,ride:Date.now(),destination:'orbit',phase:'earth',flightError:0}:fields;
   if(await commit(update))finaleStatus.textContent=active?'Прогресс сброшен. Экран зала на орбите.':'Прогресс сброшен.';
  });
 }
 function contestPreview(group,label,title){
  const dialog=element(document.body,'dialog',undefined,'quiz-preview');
  dialog.setAttribute('aria-label',title);
  const header=element(dialog,'header');
  element(header,'h2',title);
  button(header,'Закрыть',()=>dialog.close());
  button(group,label,()=>dialog.showModal());
  return dialog;
 }
 const preview=contestPreview(route,'Посмотреть квиз','Вопросы квиза');
 ['Разминка',...categories].forEach((name,group)=>{
  const section=element(preview,'details');
  element(section,'summary',name);
  for(const [index,[question,answer]] of window.quizQuestions.slice(group*5,group*5+5).entries()){
   const item=element(section,'details',undefined,'preview-question');
   element(item,'summary',(group?(index+1)*100+' ФК':index+1)+'. '+question);
   if(group===1){
    const showAnswer=()=>item.querySelector('p').textContent=quizFilm(index).answer;
    element(item,'p',answer);
    item.addEventListener('toggle',showAnswer);
    if(index>=3)button(item,'Переключить основной и запасной кадр',async()=>{
     if(state.current===index+5||state.used.includes(index+5))return;
     const choices=[...(state.reserveFilms??[false,false])];
     choices[index-3]=!choices[index-3];
     if(await commit({reserveFilms:choices}))showAnswer();
    });
   }else element(item,'p',answer);
  }
 });
 resetContest(route,'Сбросить квиз','Сбросить разминку, сыгранные вопросы и выданные ФК?',
  {warm:0,current:null,reveal:false,used:[],awarded:0,reserveFilms:[false,false]},['quiz','flight','molecule']);
 move('flight','К растительной клетке',route);
 move('quiz','Начать или продолжить квиз',route);
 const talksRoute=contestRow('2. Импровизированные доклады');
 const talksPreview=contestPreview(talksRoute,'Посмотреть доклады','Презентации для докладов');
 const deckList=element(talksPreview,'ul',undefined,'preview-decks');
 for(const [title,id] of talks){
  const link=element(element(deckList,'li'),'a',title);
  link.href='https://drive.google.com/file/d/'+id+'/view';
  link.target='_blank';
  link.rel='noopener noreferrer';
 }
 resetContest(talksRoute,'Сбросить доклады','Сбросить выбранный доклад и номер слайда?',
  {talkDeck:-1,talkSlide:1},['talks','cyanobacteria']);
 move('cyanobacteria','К цианобактерии',talksRoute);
 move('talks','Начать доклады',talksRoute);
 const skitsRoute=contestRow('3. Театральная импровизация');
 const skitPreview=contestPreview(skitsRoute,'Посмотреть сценки','Ситуации для сценок');
 skits.forEach(([title,description,people],index)=>{
  const item=element(skitPreview,'details');
  const label=index===skits.length-1?'Финал':'Сценка '+(index+1);
  element(item,'summary',label+' · '+title);
  element(item,'p','Участников '+people);
  if(description)element(item,'p',description);
 });
 resetContest(skitsRoute,'Сбросить сценки','Сбросить выбор сценки и скрыть ситуацию?',
  {skitIndex:-1,skitRevealed:false},['skits','fungus']);
 move('fungus','К светящемуся грибу',skitsRoute);
 move('skits','Начать сценки',skitsRoute);
 const translationRoute=contestRow('4. Научный перевод');
 const translationPreview=contestPreview(translationRoute,'Посмотреть задания','Научный перевод');
 translations.forEach(([phrase,terms],index)=>{
  const task=element(translationPreview,'details');
  element(task,'summary',(index+1)+'. '+phrase);
  translationTerms(task,terms);
 });
 resetContest(translationRoute,'Сбросить перевод','Сбросить прогресс научного перевода?',
  {translationIndex:-1},['translate','ribosome']);
 move('ribosome','К рибосоме в тайге',translationRoute);
 move('translate','Начать перевод',translationRoute);
 const planned=[
  ['Угадай прибор по звуку','К локации','Начать конкурс'],
  ['Колесо фортуны','К локации','Открыть колесо'],
  ['Игра на выбывание','К архее','Начать игру'],
  ['Тайные миссии','К локации','Подвести итоги'],
  ['Аукцион','К локации','Открыть аукцион'],
  ['Лототрон','К локации','Открыть лототрон']
 ];
 planned.forEach(([title,destination,start],index)=>{
  const actions=contestRow((index+5)+'. '+title);
  if(title==='Колесо фортуны'){
   const preview=contestPreview(actions,'Посмотреть','Колесо фортуны');
   element(preview,'p','До трёх попыток на игрока. При положительном банке можно забрать выигрыш или крутить ещё.');
   element(preview,'p','Повтор бесплатный. При нулевом банке удвоение и сгорание тоже дают бесплатный повтор.');
   preview.addEventListener('close',()=>preview.querySelector('.fortune-preview')?.remove());
   const open=actions.querySelector('button');
   open.addEventListener('click',()=>{
    if(!preview.querySelector('.fortune-preview'))
     window.holidayFortune.projector(element(preview,'div',undefined,'fortune-preview'),window.holidayFortune.fresh(),element);
   });
   button(actions,'Сбросить',()=>{if(confirm('Обнулить банк, историю и расход фонда колеса?'))fortuneAction('reset');});
   button(actions,destination,undefined,true);
   move('fortune',start,actions);
   return;
  }
  if(title==='Игра на выбывание'){
   const preview=contestPreview(actions,'Посмотреть','Игра на выбывание');
   addEventListener('storage',event=>{if(event.key==='ny2027-survival-questions')preview.refreshQuestions();});
   preview.refreshQuestions=()=>{
    preview.querySelector('.survival-preview')?.remove();
    const list=element(preview,'ol',undefined,'survival-preview');
    window.holidaySurvival.savedQuestions().forEach(q=>{
     const item=element(list,'li');
     element(item,'strong',q[0]);
     element(item,'p',(q[3]?'Право':'Лево')+' · '+q[1+q[3]]+' — '+q[4]);
    });
   };
   actions.querySelector('button').addEventListener('click',preview.refreshQuestions);
   button(actions,'Сбросить',()=>{if(confirm('Сбросить игру на выбывание?'))survivalAction('reset');});
   move('archaeol','К архее',actions);
   move('survival','Открыть игру',actions);
   return;
  }
  button(actions,'Посмотреть',undefined,true);
  button(actions,'Сбросить',undefined,true);
  button(actions,destination,undefined,true);
  if(title==='Аукцион')move('auction',start,actions);
  else button(actions,start,undefined,true);
 });
 const letters=contestRow('Финал · Письма в 2027 год');
 move('orbit','На орбиту',letters);
 letters.append(finaleStart);
 const options=element(menu,'details',undefined,'host-options');
 element(options,'summary','Другие команды');
 const extra=element(options,'div',undefined,'host-contest-actions');
 move('orbit','На орбиту',extra);
 const screenLink=element(extra,'a','Открыть Новогоднюю Землю','host-screen-link');
 screenLink.href=localControl?'?local=1':'./';
 screenLink.target='_blank';
 screenLink.rel='noopener';
 const dock=element(document.body,'section',undefined,'host-radio-dock');
 const details=element(dock,'details',undefined,'host-radio-details');
 hostTrack=element(details,'summary','Радио');
 const settings=element(details,'div',undefined,'host-radio-settings');
 const volumeLabel=element(settings,'label','Громкость радио');
 hostVolume=element(volumeLabel,'input');
 Object.assign(hostVolume,{type:'range',min:0,max:100,value:100});
 hostVolume.onchange=()=>commit({radioVolume:hostVolume.valueAsNumber},true);
 hostLists=['Русские песни','Английские песни'].map((name,deck)=>{
  const label=element(settings,'label',name);
  const select=element(label,'select');
  select.disabled=true;
  select.onchange=()=>{if(select.value!=='')sendRadio('select',{deck,track:Number(select.value)});};
  return select;
 });
 element(settings,'p','Выберите файлы и один раз запустите радио на ноутбуке.');
 function sendRadio(action,fields){
  return commit({radioCommand:{id:Date.now(),action,...fields}},true);
 }
 hostToggle=button(dock,'Играть',()=>sendRadio(state.radioDecks?.some(deck=>deck.playing)?'pause':'play'),true);
 hostNext=button(dock,'Следующий',()=>sendRadio('next'),true);
}

finaleStart.onclick=async()=>{
 if(!confirm('Начать финал? После этого приём писем закроется.'))return;
 finaleStart.disabled=true;
 try{
  await mailbox('POST');
  if(!await commit({finale:Date.now()}))return;
  finaleStatus.textContent='Письма открываются на экране зала.';
 }catch(error){finaleStatus.textContent=error.message;}
 finally{finaleStart.disabled=false;}
};
function showLetter(){
 if(!finaleOrbit||!letterQueue)return;
 stage.replaceChildren();
 if(letterIndex>=letterQueue.length){
  element(stage,'h1','С Новым 2027 годом!','finale-greeting');
  return;
 }
 const {message,name}=letterQueue[letterIndex];
 const envelope=element(stage,'article',undefined,'finale-envelope');
 element(envelope,'div','✉','envelope-seal');
 element(envelope,'p',message,'letter-message');
 if(name)element(envelope,'p',name,'letter-name');
 element(envelope,'small',(letterIndex+1)+' / '+letterQueue.length);
 letterTimer=setTimeout(()=>{
  envelope.classList.add('depart');
  letterTimer=setTimeout(()=>{letterIndex++;showLetter();},640);
 },Math.max(8000,Math.ceil(message.trim().split(/\s+/).length*480)+1900));
}
function renderFinale(){
 if(finaleView===state.finale)return;
 finaleView=state.finale;
 clearTimeout(letterTimer);
 finaleOrbit=false;
 letterQueue=undefined;
 letterIndex=0;
 stage.replaceChildren();
 stage.className='finale';
 controls.replaceChildren();
 scrollIntro=false;
 document.body.classList.remove('playing','at-chloroplast','contest-open');
 document.body.classList.add('in-finale');
 earth.src='../physics/earth/scene.html?newyear=1&finale='+finaleView;
 earth.hidden=false;
 earth.inert=true;
 const attempt=finaleView;
 const load=()=>mailbox().then(result=>{
  if(attempt!==finaleView)return;
  letterQueue=result.letters;
  showLetter();
 }).catch(error=>{
  if(attempt!==finaleView)return;
  stage.replaceChildren();
  element(stage,'p',error.message,'status');
  button(stage,'Повторить загрузку писем',()=>{stage.replaceChildren();load();});
 });
 load();
}
function renderTalks(){
 document.body.classList.toggle('contest-open',!host);
 document.body.classList.remove('playing','at-chloroplast');
 earth.inert=true;
 earth.contentWindow?.postMessage({type:'ny-pause',active:true},location.origin);
 stage.className=host?'':'contest-scroll contest-intro';
 element(stage,'h1','Импровизированные доклады');
 if(host){
  const list=element(stage,'div',undefined,'talk-list');
  talks.forEach(([title,id],index)=>{
   const row=element(list,'div');
   button(row,title,()=>commit({talkDeck:index,talkSlide:1},true));
   const link=element(row,'a','Открыть файл');
   link.href='https://drive.google.com/file/d/'+id+'/view';
   link.target='_blank';
   link.rel='noopener noreferrer';
  });
  if(talks[state.talkDeck]){
   const page=state.talkSlide??1;
   const total=state.talkPages?.[state.talkDeck]??0;
   button(controls,'Предыдущий слайд',()=>commit({talkSlide:page-1},true),page<=1||!total);
   element(controls,'span',total?'Слайд '+page+' / '+total:'Ожидаем PDF на экране зала.');
   button(controls,'Следующий слайд',()=>commit({talkSlide:page+1},true),!total||page>=total);
  }
  button(controls,'Выйти на орбиту',()=>commit({ride:Date.now(),destination:'orbit',phase:'earth',finale:0},true));
 }else if(state.destination==='talks'&&talks[state.talkDeck]){
  const deck=state.talkDeck;
  const [title,id]=talks[deck];
  stage.replaceChildren();
  stage.className='talk-show';
  if(slideLibrary?.count(deck)){
   const surface=element(stage,'div',undefined,'talk-slide');
   surface.setAttribute('role','img');
   surface.setAttribute('aria-label',title+' · слайд '+(state.talkSlide??1));
   slideLibrary.render(deck,state.talkSlide??1,surface).catch(()=>{
    if(surface.isConnected)surface.textContent='Не удалось показать слайд.';
   });
  }else{
   const fallback=element(stage,'section',undefined,'talk-setup');
   element(fallback,'h1',title);
   const direct=element(fallback,'a','Открыть на Google Диске');
   direct.href='https://drive.google.com/file/d/'+id+'/view';
   direct.target='_blank';
   direct.rel='noopener noreferrer';
   const label=element(fallback,'label','Загрузить PDF презентации');
   const upload=element(label,'input');
   upload.type='file';upload.accept='application/pdf,.pdf';
   const notice=element(fallback,'p','');
   notice.setAttribute('role','status');
   upload.onchange=async()=>{
    const file=upload.files[0];
    if(!file)return;
    upload.disabled=true;
    notice.textContent='Загружаем слайды…';
    try{
     await (await loadSlides()).load(deck,file);
     if(state.destination==='talks'&&state.talkDeck===deck)render();
    }catch(error){
     notice.textContent=error.message||'Не удалось открыть PDF.';
     upload.disabled=false;
    }
   };
  }
 }
}
function renderSkits(){
 document.body.classList.toggle('contest-open',!host);
 document.body.classList.remove('playing','at-chloroplast');
 earth.inert=true;
 earth.contentWindow?.postMessage({type:'ny-pause',active:true},location.origin);
 stage.className=host?'':'contest-scroll';
 const index=state.destination==='skits'?state.skitIndex??-1:-1;
 const scenario=skits[index];
 if(scenario){
  const [title,description,people]=scenario;
  const number=index===skits.length-1?'Финальная сценка':'Сценка '+(index+1);
  if(host||state.skitRevealed){
   element(stage,'p',number,'status');
   element(stage,'h1',title);
   if(description)element(stage,'h2',description);
  }else{
   stage.classList.add('contest-intro');
   element(stage,'h1',number);
  }
  element(stage,'p','Участников '+people,'skit-cast');
 }else{
  element(stage,'h1','Театральная импровизация');
  if(!host)stage.classList.add('contest-intro');
 }
 if(!host)return;
 const selectSkit=skitIndex=>commit({skitIndex,skitRevealed:false},true);
 const list=element(stage,'div',undefined,'skit-list');
 skits.forEach(([title,,people],i)=>{
  const choice=button(list,(i===skits.length-1?'Финал':i+1)+'. '+title+' · '+people,
   ()=>selectSkit(i));
  choice.setAttribute('aria-pressed',String(i===index));
 });
 if(scenario&&!state.skitRevealed)button(controls,'Показать ситуацию',()=>commit({skitRevealed:true}));
 if(scenario)button(controls,'Предыдущая сценка',()=>selectSkit(index-1),index===0);
 button(controls,index<0?'Показать первую сценку':'Следующая сценка',
  ()=>selectSkit(index+1),index===skits.length-1);
 button(controls,'Выйти на орбиту',()=>commit({ride:Date.now(),destination:'orbit',phase:'earth',finale:0},true));
}
function translationTerms(parent,terms){
 element(parent,'h2','Обязательные слова','translation-terms-title');
 const list=element(parent,'ul',undefined,'translation-terms');
 for(const term of terms)element(list,'li',term);
}
function renderTranslation(){
 document.body.classList.toggle('contest-open',!host);
 document.body.classList.remove('playing','at-chloroplast');
 earth.inert=true;
 earth.contentWindow?.postMessage({type:'ny-pause',active:true},location.origin);
 const index=state.destination==='translate'?Math.max(0,state.translationIndex??0):-1;
 const task=translations[index];
 stage.className=host?'translation-host':'contest-scroll translation-scroll';
 const heading=element(stage,'header',undefined,'translation-heading');
 element(heading,'h1','Научный перевод');
 if(task)element(heading,'span',(index+1)+' / '+translations.length);
 if(task){
  const [phrase,terms]=task;
  element(stage,'blockquote','«'+phrase+'»','translation-phrase');
  translationTerms(stage,terms);
 }else{
  element(stage,'p','Переформулируйте бытовую фразу на научном языке. Используйте все три обязательных термина.','translation-rules');
 }
 if(!host)return;
 const list=element(stage,'div',undefined,'translation-picker');
 const select=index=>commit({translationIndex:index},true);
 translations.forEach((_,i)=>{
  const choice=button(list,String(i+1),()=>select(i));
  choice.setAttribute('aria-label','Задание '+(i+1));
  choice.setAttribute('aria-pressed',String(i===index));
 });
 if(task)button(controls,'Предыдущее задание',()=>select(index-1),index===0);
 button(controls,'Следующее задание',()=>select(index+1),index===translations.length-1);
 button(controls,'Выйти на орбиту',()=>commit({ride:Date.now(),destination:'orbit',phase:'earth',finale:0},true));
}
const fortune=window.holidayFortune;
let fortuneTimer;
let fortuneSettingsOpen=false;
function fortuneAction(action,payload){
 const next=fortune.change(state.fortune,action,payload);
 if(next)return commit({fortune:next});
}
function renderFortune(){
 const wheel=state.fortune??fortune.fresh();
 const spinning=fortune.locked(wheel);
 stage.className=host?'fortune-host':'fortune-stage';
 document.body.classList.toggle('contest-open',!host);
 document.body.classList.remove('playing','at-chloroplast');
 earth.inert=true;
 earth.contentWindow?.postMessage({type:'ny-pause',active:true},location.origin);
 if(!host){fortune.projector(stage,wheel,element);return;}
 const current=spinning?wheel.undo??wheel:wheel;
 element(stage,'h1','Колесо фортуны');
 element(stage,'p','Игрок '+wheel.player+' · '+fortune.money(current.bank)+' · Осталось '+current.remaining+' из 3');
 element(stage,'p',spinning?'Колесо вращается':wheel.message,'status');
 const balance=fortune.remainingFund(current);
 element(stage,'p',wheel.fund===null?'Фонд без лимита':'Остаток фонда: '+fortune.money(balance));
 if(balance===0&&!spinning&&!wheel.done)element(stage,'p','Фонд исчерпан. Измените лимит в настройках.');
 const actions=element(stage,'div',undefined,'fortune-actions');
 button(actions,current.bank?'Крутить ещё':'Крутить',()=>fortuneAction('spin'),!fortune.canSpin(wheel));
 button(actions,'Забрать',()=>fortuneAction('take'),!fortune.canTake(wheel));
 button(actions,'Следующий игрок',()=>fortuneAction('next'),spinning||!wheel.done);
 button(actions,'На орбиту',()=>commit({ride:Date.now(),destination:'orbit',phase:'earth',finale:0},true));
 const settings=element(stage,'details',undefined,'fortune-settings');
 settings.open=fortuneSettingsOpen;
 settings.ontoggle=()=>{fortuneSettingsOpen=settings.open;};
 const summary=element(settings,'summary','⚙ Настройки и история');
 summary.setAttribute('aria-label','Настройки и история');
 const form=element(settings,'form',undefined,'fortune-limits');
 const input=(label,value)=>{
  const field=element(form,'label',label);
  const control=element(field,'input');
  control.type='number';control.min=0;control.max=1000000;control.step=100;
  control.placeholder='Без лимита';control.value=value??'';control.disabled=spinning;
  return control;
 };
 const fund=input('Общий фонд, ФК',wheel.fund);
 const cap=input('Потолок на игрока, ФК',wheel.cap);
 const save=element(form,'button','Сохранить лимиты');
 save.type='submit';save.disabled=spinning;
 form.onsubmit=event=>{
  event.preventDefault();
  fortuneAction('settings',{fund:fund.value===''?null:fund.valueAsNumber,cap:cap.value===''?null:cap.valueAsNumber});
 };
 button(settings,'Отменить последнее действие',()=>fortuneAction('undo'),spinning||!wheel.undo);
 button(settings,'Сбросить фонд и историю',()=>{if(confirm('Начать конкурс заново?'))fortuneAction('reset');},spinning);
 if(wheel.history.length){
  const list=element(settings,'ul',undefined,'fortune-history');
  for(const entry of [...wheel.history].reverse())
   element(list,'li','Игрок '+entry.player+' · '+fortune.money(entry.amount));
 }
 if(spinning)fortuneTimer=setTimeout(()=>{if(state.destination==='fortune'&&!state.finale)render();},Math.max(1,wheel.spin.end-Date.now()));
}
document.addEventListener('keydown',event=>{
 if(state.destination!=='fortune'||state.finale||event.repeat||event.ctrlKey||event.metaKey||
    event.altKey||event.target.closest('input, textarea, select, button, summary, dialog, [contenteditable]'))return;
 const key=event.key.toLowerCase();
 if(key==='f'){
  event.preventDefault();
  (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())?.catch(()=>{});
 }
 const action={' ':'spin',enter:'take',n:'next'}[key];
 if(host&&action){event.preventDefault();fortuneAction(action);}
});
const survival=window.holidaySurvival;
let survivalSettingsDraft;
function showSurvival(){
 return state.destination==='survival'||state.destination==='archaeol'&&
  (host||survivalIntro||state.survivalOpened===state.ride&&reached);
}
function survivalAction(action,value){
 const game=state.survival??survival.fresh();
 const questions=action==='start'?survival.savedQuestions():state.survivalQuestions??survival.defaults;
 const next=survival.change(game,action,value,questions.length);
 if(next&&['setup','new','reset'].includes(action))survivalSettingsDraft=undefined;
 if(next)return commit(action==='start'?{survival:next,survivalQuestions:questions}:{survival:next});
}
function questionEditor(parent){
 const dialog=element(parent,'dialog',undefined,'quiz-preview survival-editor');
 const bank=survival.savedQuestions().map(q=>[...q]);
 const header=element(dialog,'header');
 element(header,'h2','Вопросы игры');
 button(header,'Закрыть',()=>dialog.close());
 const select=element(dialog,'select');
 select.setAttribute('aria-label','Вопрос для редактирования');
 const form=element(dialog,'form');
 const field=(title,tag,max)=>{
  const label=element(form,'label',title);
  const input=element(label,tag);
  input.required=true;input.maxLength=max;
  return input;
 };
 const prompt=field('Вопрос','textarea',360);
 const left=field('Левый вариант','input',90);
 const right=field('Правый вариант','input',90);
 const answer=field('Верная сторона','select',0);
 for(const [i,name] of ['Лево','Право'].entries())answer.add(new Option(name,i));
 const note=field('Пояснение','textarea',360);
 const save=element(form,'button','Сохранить вопрос');
 save.type='submit';
 const notice=element(dialog,'p',undefined,'status');
 const fill=()=>{
  const q=bank[Number(select.value)]??['','','',0,''];
  [prompt.value,left.value,right.value,answer.value,note.value]=q;
  notice.textContent='';
 };
 function options(index=0){
  select.replaceChildren(...bank.map((q,i)=>new Option((i+1)+'. '+q[0],i)));
  if(bank.length<24)select.add(new Option('Добавить вопрос',bank.length));
  select.value=String(index);fill();
 }
 select.onchange=fill;
 form.onsubmit=event=>{
  event.preventDefault();
  const q=[prompt.value.trim(),left.value.trim(),right.value.trim(),Number(answer.value),note.value.trim()];
  if(!survival.validQuestion(q))return;
  const index=Number(select.value);
  bank[index]=q;
  localStorage.setItem('ny2027-survival-questions',JSON.stringify(bank));
  options(index);
  notice.textContent='Сохранено в этом браузере для следующей игры.';
 };
 button(dialog,'Вернуть исходные 12 вопросов',()=>{
  if(!confirm('Заменить банк вопросов исходным?'))return;
  localStorage.removeItem('ny2027-survival-questions');
  bank.splice(0,bank.length,...survival.defaults.map(q=>[...q]));
  options();
 });
 options();
 dialog.showModal();
}
function renderSurvival(){
 const game=state.survival??survival.fresh();
 const questions=state.survivalQuestions??survival.defaults;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 stage.className=host?'survival-host fortune-host':'survival-stage';
 document.body.classList.toggle('contest-open',!host);
 document.body.classList.remove('playing','at-chloroplast');
 earth.inert=true;
 if(!host){
  earth.contentWindow?.postMessage({type:'ny-pause',active:true},location.origin);
  survival.show(stage,game,questions,element,reduced);
  return;
 }
 element(stage,'h1','Игра на выбывание');
 const ready=state.destination==='survival'||state.survivalOpened===state.ride;
 if(!ready)element(stage,'p','Перелёт к археолу. Чтобы открыть игру, нажмите светящуюся связь на экране зала.','status');
 const actions=element(stage,'div',undefined,'fortune-actions');
 const invoke=(name,action,disabled=false,value)=>button(actions,name,()=>survivalAction(action,value),disabled);
 if(game.step==='lobby'){
  const form=element(stage,'form',undefined,'survival-settings');
  const input=(title,value,min,max,step)=>{
   const label=element(form,'label',title);
   const node=element(label,'input');
   Object.assign(node,{type:'number',value,min,max,step,required:true});
   return node;
  };
  const draft=survivalSettingsDraft??game;
  const players=input('Участники',draft.players,2,200,1);
  const stake=input('Ставка, ФК',draft.stake,0,10000,100);
  const bonus=input('Бонус, ФК',draft.bonus,0,100000,100);
  const seconds=input('Таймер, с (0 — без таймера)',draft.seconds,0,180,1);
  const settings=()=>({players:players.valueAsNumber,stake:stake.valueAsNumber,bonus:bonus.valueAsNumber,seconds:seconds.valueAsNumber});
  const total=element(form,'output','Банк: '+survival.money(survival.fund(draft)));
  form.oninput=()=>{
   if(form.checkValidity()){
    survivalSettingsDraft=settings();
    total.textContent='Банк: '+survival.money(survival.fund(survivalSettingsDraft));
   }else total.textContent='';
  };
  const save=element(form,'button','Сохранить настройки');
  save.type='submit';
  form.onsubmit=event=>{event.preventDefault();survivalAction('setup',settings());};
  button(actions,'Начать игру',async()=>{
   if(!form.reportValidity())return;
   if(await survivalAction('setup',settings()))survivalAction('start');
  },!ready);
 }else if(game.step==='end'){
  survival.show(stage,game,questions,element,true);
  invoke('Новая игра','new');
 }else{
  survival.show(stage,game,questions,element,true);
  if(game.step==='question'){
   if(game.seconds)invoke(game.until&&survival.time(game)>0?'Пауза таймера':'Запустить таймер','timer',!ready);
   invoke('Зафиксировать','lock',!ready);
  }else if(game.step==='locked')invoke('Раскрыть ответ','reveal',!ready);
  else if(game.step==='reveal')invoke('Учесть выживших','count',!ready);
  else{
   const group=element(stage,'div',undefined,'survival-count');
   const label=element(group,'label','Осталось игроков');
   const field=element(label,'input');
   Object.assign(field,{type:'number',min:0,max:game.alive,step:1,value:game.draft});

   for(const delta of [-1,-2,-5,1]){
    button(group,delta<0?'−'+(-delta):'+1',()=>{
     field.value=Math.max(0,Math.min(game.alive,(field.valueAsNumber||0)+delta));
    });
   }
   button(actions,'Дальше',()=>{if(field.value!==''&&field.reportValidity())survivalAction('next',field.valueAsNumber);},!ready);
   invoke('Ошиблись все (0)','zero',!ready);
  }
 }
 invoke('Отменить последний шаг','undo',!game.undo);
 button(actions,'На орбиту',()=>commit({ride:Date.now(),destination:'orbit',phase:'earth',finale:0},true));
 const settings=element(stage,'details',undefined,'fortune-settings');
 element(settings,'summary','⚙ Вопросы');
 button(settings,'Редактор вопросов',()=>questionEditor(stage),game.step!=='lobby'&&game.step!=='end');
 if(game.step==='question')button(settings,'Пропустить вопрос',()=>{
  if(confirm('Пропустить вопрос без исключения игроков?'))survivalAction('skip');
 });
}
document.addEventListener('keydown',event=>{
 if(!showSurvival()||state.finale||event.repeat||event.ctrlKey||event.metaKey||event.altKey||
    event.target.closest('input, textarea, select, button, summary, dialog, [contenteditable]')||document.querySelector('dialog[open]'))return;
 const game=state.survival??survival.fresh();
 const key=event.key.toLowerCase();
 if(key==='f'){
  event.preventDefault();
  (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())?.catch(()=>{});
 }
 if(!host||state.destination==='archaeol'&&state.survivalOpened!==state.ride)return;
 const step={question:'lock',locked:'reveal',reveal:'count',survivors:'next'}[game.step];
 if(key===' '||key==='enter'||key==='backspace'){
  const action=key==='backspace'?'undo':key===' '&&game.seconds&&game.step==='question'?'timer':step;
  if(action){
   event.preventDefault();
   const field=stage.querySelector('.survival-count input');
   if(action==='next'&&field){if(field.value!==''&&field.reportValidity())survivalAction('next',field.valueAsNumber);}
   else survivalAction(action);
  }
 }
 if(game.step==='survivors'&&['arrowup','arrowdown'].includes(key)){
  event.preventDefault();
  const field=stage.querySelector('.survival-count input');
  if(field)field.value=Math.max(0,Math.min(game.alive,(field.valueAsNumber||0)+(key==='arrowup'?1:-1)));
 }
});

function render(){
 clearTimeout(fortuneTimer);
 mailQr.hidden=host||!!state.finale||scrollOpened||reached||travelling||['talks','skits','translate','fortune','survival','archaeol','auction'].includes(state.destination);
 if(!host)document.getElementById('offlineStar').hidden=mailQr.hidden;
 if(state.finale&&!host){renderFinale();return;}

 stage.replaceChildren();controls.replaceChildren();
 if(state.destination==='auction'){
  document.body.classList.toggle('contest-open',!host);
  document.body.classList.remove('playing','at-chloroplast');
  stage.className=host?'':'contest-scroll contest-intro auction-scroll';
  const heading=element(stage,'h1','Финальный конкурс — ');
  element(heading,'strong','Аукцион!');
  if(host)button(controls,'Вернуться на орбиту',()=>commit({
   ride:Date.now(),destination:'orbit',phase:'earth',finale:0
  },true));
  else{
   earth.hidden=false;
   earth.inert=true;
   earth.contentWindow?.postMessage({type:'ny-pause',active:true},location.origin);
  }
  return;
 }
 if(showSurvival()){renderSurvival();return;}
 if(state.destination==='fortune'){renderFortune();return;}
 if(state.destination==='translate'||translationIntro||state.destination==='skits'||skitIntro||state.destination==='talks'||talkIntro){
  if(!host&&!earth.src)earth.src='../physics/earth/scene.html?newyear=1';
  if(!host)earth.hidden=false;
  stage.after(controls);
  if(state.destination==='translate'||translationIntro)renderTranslation();
  else if(state.destination==='skits'||skitIntro)renderSkits();
  else renderTalks();
  return;
 }
 const playing=!scrollIntro&&state.phase!=='earth'&&(host||scrollOpened);
 const scrollVisible=!host&&(scrollIntro||playing);
 document.body.classList.toggle('contest-open',scrollVisible);
 document.body.classList.toggle('playing',playing);
 document.body.classList.toggle('at-chloroplast',reached&&!playing&&!scrollIntro);
 earth.inert=playing||scrollIntro||!reached;
 earth.contentWindow?.postMessage({type:'ny-pause',active:playing||scrollIntro},location.origin);
 stage.className=scrollVisible?'contest-scroll':'';
 if(!scrollVisible)stage.after(controls);
 if(scrollIntro){
  stage.classList.add('contest-intro');
  element(stage,'h1','Своя игра');
  stage.append(controls);

  return;
 }
 if(!playing){
  if(host){element(stage,'h1','Пульт ведущего');return;}
  if(!earth.src)earth.src='../physics/earth/scene.html?newyear=1';
  earth.hidden=false;
  return;
 }
 if(!host&&!earth.src){earth.src='../physics/earth/scene.html?newyear=1';earth.hidden=false;}
 if(state.phase==='board'&&state.current===null){
  element(stage,'h1','Своя игра');
  const grid=element(stage,'div',undefined,'board');
  for(const name of categories)element(grid,'strong',name);
  for(let row=0;row<5;row++)for(let col=0;col<5;col++){
   const i=5+col*5+row,used=state.used.includes(i);
   const label=used?'—':String((row+1)*100);
   if(host)button(grid,label,()=>openQuestion(i),used);
   else element(grid,'span',label,'board-tile');
  }
  element(stage,'p','Выдано '+state.awarded+' ФК','status');
 }else{
  const warm=state.phase==='warm',i=warm?state.warm:state.current;
  const [question,baseAnswer,clip]=window.quizQuestions[i];
  const film=i>=5&&i<=9?quizFilm(i-5):null;
  const answer=film?.answer??baseAnswer;
  const cat=warm?-1:Math.floor((i-5)/5);
  const amount=warm?0:((i-5)%5+1)*100;
  const heading=element(stage,'h1');
  if(warm){element(heading,'span','❄','snow');heading.append(' Разминка '+(i+1)+' / 5');}
  else heading.textContent=categories[cat]+' · '+amount+' ФК';
  element(stage,'h2',question);
  if(film)showFilm(stage,film);
  if(cat===4&&!host){
   const display=element(stage,'figure',undefined,'box-art'+(state.reveal?' revealed':''));
   if(state.reveal){
    const opened=element(display,'img',undefined,'box-opening');
    opened.src='quiz-art/open-box.webp';
    opened.alt='';
   }
   const image=element(display,'img',undefined,'box-object');
   image.src='quiz-art/'+(state.reveal?boxImages[i-25]:'closed-box')+'.webp';
   image.alt=state.reveal?answer:'Закрытый чёрный ящик';
  }
  if(state.reveal||host)element(stage,'h2',answer,host&&!state.reveal?'host':'answer');
  if(host&&film)element(stage,'p',film.note);
  if((state.reveal||host)&&(cat===2||cat===4))element(stage,'p',cat===2?worldNotes[i-15]:notes[i-25]);
  if(host&&clip){recording=element(stage,'p','♫','status');button(controls,'Воспроизвести',()=>play(clip));}
  if(host&&!state.reveal)button(controls,'Раскрыть ответ',()=>commit({reveal:true}));
  else if(host&&warm)button(controls,i===4?'Открыть поле':'Следующее задание',()=>advance());
  else if(host){
   button(controls,'Верно · выдать '+amount+' ФК',()=>advance(amount));
   button(controls,'Без награды · к полю',()=>advance());
  }
 }
 if(scrollVisible)stage.append(controls);
 if(host)button(controls,'Выйти на орбиту',()=>commit({
  ride:Date.now(),destination:'orbit',phase:'earth',finale:0
 },true));
 if(host&&state.phase==='board'&&state.current>=10&&state.current<=14)contentControls(stage);
}
addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==earth.contentWindow)return;
 if(e.data?.type==='ny-orbit'&&state.finale){finaleOrbit=true;showLetter();return;}
 if(e.data?.type==='ny-survival-scroll'&&reached&&state.destination==='archaeol'){
  survivalIntro=true;
  render();
  commit({survivalOpened:state.ride},true);
  return;
 }
 if(e.data?.type==='ny-translation-scroll'&&reached){translationIntro=true;render();return;}
 if(e.data?.type==='ny-skit-scroll'&&reached){skitIntro=true;render();return;}
 if(e.data?.type==='ny-talk-scroll'&&reached){talkIntro=true;render();return;}
 if(e.data?.type==='ny-scroll'&&reached){
  scrollIntro=true;
  render();

 }
 if(e.data?.type==='ny-arrived'&&travelling){reached=true;travelling=false;render();}
 if(e.data?.type==='ny-failed'&&travelling){travelling=false;render();if(!rehearsing)commit({flightError:Date.now()});}
});
if(!host){
 const star=document.getElementById('offlineStar');
 star.hidden=false;
 window.addEventListener('holiday-rehearsal',()=>{
  rehearsing=true;
  reached=false;
  scrollOpened=scrollIntro=talkIntro=skitIntro=translationIntro=survivalIntro=false;
  travelling=true;
  state={...state,phase:'earth',finale:0,destination:'flight'};
  earth.src='../physics/earth/scene.html?newyear=1&ride='+Date.now();
  render();
 });
}
render();

syncControl();
if(localControl)addEventListener('storage',event=>{if(event.key===localKey)syncControl();});
setInterval(async()=>{
 await syncControl();
 if(host||version<0||writing)return;
 const pages=slideLibrary&&talks.map((_,deck)=>slideLibrary.count(deck));
 if(pages?.some(Boolean)&&JSON.stringify(pages)!==JSON.stringify(state.talkPages)){
  await commit({talkPages:pages},true);
  return;
 }
 const decks=window.holidayRadio?.snapshot();
 if(decks&&(state.radioDecks||decks.some(deck=>deck.loaded))&&JSON.stringify(decks)!==JSON.stringify(state.radioDecks))await commit({radioDecks:decks});
},host?1500:700);
