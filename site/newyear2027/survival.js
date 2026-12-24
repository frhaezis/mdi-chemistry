'use strict';

window.holidaySurvival=(()=>{
 const defaults=[
  ['Natrialba magadii спокойно живёт в содовой воде с pH выше 10.', 'Правда','Миф',0,
   'Эта архея из озера Магади приспособлена одновременно к высокой солёности и щёлочности. Она растёт при pH около 10.'],
  ['В оригинальном оливье XIX века была «Докторская» колбаса.','Правда','Миф',1,
   'В ранних описаниях салата упоминаются рябчики, раковые шейки и телячий язык. «Докторская» появилась в XX веке.'],
  ['В темноте человеческий глаз лучше всего различает красный цвет.','Правда','Миф',1,
   'При слабом свете зрение становится чувствительнее к сине-зелёному. В полной темноте цвета вообще не различаются.'],
  ['При определённых условиях горячая вода может замёрзнуть быстрее холодной.','Правда','Миф',0,
   'Это эффект Мпембы. Результат зависит от условий опыта и от того, что считать моментом замерзания.'],
  ['В 100 г мандарина больше витамина C, чем в 100 г красного сладкого перца.','Правда','Миф',1,
   'В красном сладком перце обычно больше 100 мг витамина C на 100 г, в мандарине — около 27 мг.'],
  ['Скорпионы могут светиться в ультрафиолете даже после долгого хранения в музейной коллекции.','Правда','Миф',0,
   'Флуоресцентные соединения в кутикуле сохраняются и после гибели животного. Под ультрафиолетом они дают голубовато-зелёное свечение.'],
  ['В начале января, вскоре после Нового года, Земля дальше всего от Солнца.','Правда','Миф',1,
   'В начале января Земля обычно проходит перигелий — ближайшую к Солнцу точку орбиты. Времена года связаны прежде всего с наклоном земной оси.'],
  ['Некоторые высушенные тихоходки могут пережить краткое охлаждение почти до абсолютного нуля.','Правда','Миф',0,
   'В состоянии ангидробиоза некоторые виды выдерживают кратковременное экстремальное охлаждение. Это зависит от вида и условий опыта.'],
  ['Что тяжелее при одинаковых температуре и давлении: литр сухого воздуха или литр влажного?',
   'Сухой воздух','Влажный воздух',0,
   'Водяной пар вытесняет часть азота и кислорода. Его молекулы легче, поэтому при равных условиях влажный воздух менее плотный.'],
  ['Зимой отражающий слой глаз северных оленей меняет цвет с золотистого на синий.','Правда','Миф',0,
   'В полярную ночь структура отражающего слоя меняется, и его цвет смещается в синюю область. Это помогает глазу улавливать слабый свет.'],
  ['У кого больше суммарная биомасса на Земле: у бактерий или у растений?',
   'У бактерий','У растений',1,
   'Оценка массы углерода составляет около 450 Гт у растений и около 70 Гт у бактерий.'],
  ['Где звук распространяется быстрее: в воздухе при −20 °C или при +20 °C?',
   'При −20 °C','При +20 °C',1,
   'Скорость звука растёт с температурой. В сухом воздухе это примерно 319 м/с при −20 °C и 343 м/с при +20 °C.']
 ];
 const fresh=(settings={})=>({...{players:12,stake:300,bonus:0,seconds:15},...settings,
   alive:settings.players??12,draft:settings.players??12,round:0,step:'lobby',until:0,left:0});
 const fund=g=>g.players*g.stake+g.bonus;
 const money=n=>new Intl.NumberFormat('ru').format(n)+' ФК';
 const int=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
 const validQuestion=q=>Array.isArray(q)&&q.length===5&&
  [0,1,2,4].every(i=>typeof q[i]==='string'&&q[i].trim()&&q[i].length<=(i===1||i===2?90:360))&&[0,1].includes(q[3]);
 function savedQuestions(){
  try{
   const saved=JSON.parse(localStorage.getItem('ny2027-survival-questions'));
   if(Array.isArray(saved)&&saved.length&&saved.length<=24&&saved.every(validQuestion))return saved;
  }catch{}
  return defaults;
 }
 function time(g){return g.until?Math.max(0,Math.ceil((g.until-Date.now())/1000)):g.left;}
 function change(state,action,value,total){
  const {undo,...g}=state??fresh();
  const previous={...g};
  if(action==='undo')return undo?{...undo,until:0}:undefined;
  if(action==='reset')return fresh();
  if(action==='new')return {...fresh({players:g.players,stake:g.stake,bonus:g.bonus,seconds:g.seconds}),undo:previous};
  if(action==='setup'&&g.step==='lobby'){
   if(!int(value.players,2,200)||!int(value.stake,0,10000)||value.stake%100||
      !int(value.bonus,0,100000)||value.bonus%100||!int(value.seconds,0,180))return;
   return fresh(value);
  }
  if(action==='start'&&g.step==='lobby'&&total>0){
   g.step='question';g.left=g.seconds;
  }else if(action==='timer'&&g.step==='question'&&g.seconds){
   if(g.until&&time(g)>0){g.left=time(g);g.until=0;}
   else {g.left=g.left||g.seconds;g.until=Date.now()+g.left*1000;}
  }else if(action==='lock'&&g.step==='question'){
   g.left=time(g);g.until=0;g.step='locked';
  }else if(action==='reveal'&&g.step==='locked'){
   g.step='reveal';
  }else if(action==='count'&&g.step==='reveal'){
   g.draft=g.alive;g.step='survivors';
  }else if(action==='draft'&&g.step==='survivors'&&int(value,0,g.alive)){
   return {...g,draft:value,undo};
  }else if((action==='next'||action==='zero')&&g.step==='survivors'){
   if(value!==undefined&&!int(value,0,g.alive))return;
   g.alive=action==='zero'?0:value??g.draft;
   if(g.alive<2||g.round+1>=total)g.step='end';
   else {g.round++;g.step='question';g.left=g.seconds;}
  }else if(action==='skip'&&g.step==='question'){
   if(g.round+1>=total){g.step='end';g.until=0;}
   else {g.round++;g.left=g.seconds;g.until=0;}
  }else return;
  return {...g,undo:{...previous,left:time(previous),until:0}};
 }
 function show(target,g,questions,element,reduced){
  const panel=element(target,'section',undefined,'survival-panel');
  const top=element(panel,'header',undefined,'survival-score');
  element(top,'span','В игре: '+g.alive);
  element(top,'strong','Банк: '+money(g.alive===0?0:fund(g)));
  if(g.step==='lobby'){
   const heading=element(panel,'div',undefined,'survival-intro');
   element(heading,'h1','Игра на выбывание');
   element(heading,'p','Магади · Natrialba magadii');
   element(heading,'strong',money(g.stake)+' с участника');
   return;
  }
  if(g.step==='end'){
   const end=element(panel,'div',undefined,'survival-finish');
   end.classList.toggle('salt',g.alive===0);
   element(end,'h1',g.alive===0?'Победила архея Natrialba magadii':g.alive===1?'Главный экстремофил зала!':'Ничья выживших');
   const prize=fund(g);
   const per=g.alive?Math.floor(prize/g.alive/100)*100:0;
   element(end,'strong',g.alive===0?'Банк сгорел':g.alive===1?money(prize):money(per)+' каждому');
   if(g.alive>1&&prize-per*g.alive)element(end,'p','Остаток в кассе: '+money(prize-per*g.alive));
   if(!reduced){
    const particles=element(end,'div',undefined,'survival-particles');
    for(let i=0;i<24;i++){
     const piece=element(particles,'i');
     piece.style.setProperty('--dx',Math.cos(i*2.4)*(80+i*11)+'px');
     piece.style.setProperty('--dy',Math.sin(i*2.4)*(65+i*8)+'px');
     piece.style.setProperty('--turn',i*33+'deg');
    }
   }
   return;
  }
  const q=questions[g.round];
  if(!q)return;
  const meta=element(panel,'div',undefined,'survival-meta');
  element(meta,'span','Вопрос '+(g.round+1)+' / '+questions.length);
  if(g.step==='question'&&g.seconds){
   const timer=element(meta,'time',time(g)+' с');
   if(g.until){
    const interval=setInterval(()=>{
     const remaining=time(g);
     if(!timer.isConnected||!remaining)clearInterval(interval);
     timer.textContent=remaining+' с';
     timer.classList.toggle('urgent',remaining<=5);
    },100);
   }
  }
  element(panel,'h1',q[0]);
  const options=element(panel,'div',undefined,'survival-options');
  const shown=['reveal','survivors'].includes(g.step);
  options.classList.toggle('locked',g.step==='locked');
  [0,1].forEach(side=>{
   const option=element(options,'div',undefined,side?'right':'left');
   if(shown)option.classList.add(q[3]===side?'correct':'incorrect');
   element(option,'span',side?'ПРАВО':'ЛЕВО');
   element(option,'strong',q[side+1]);
   if(shown&&q[3]===side)element(option,'span','Верно','survival-verdict');
  });
  if(shown)element(panel,'p',q[4],'survival-explanation');
  else if(g.step==='locked')element(panel,'p','Выбор зафиксирован','survival-explanation');
 }
 return {defaults,fresh,change,fund,money,time,show,validQuestion,savedQuestions};
})();
