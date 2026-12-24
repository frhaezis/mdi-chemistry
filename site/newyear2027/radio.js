'use strict';
(()=>{
 if(new URLSearchParams(location.search).has('host'))return;
 const root=document.querySelector('.radio-decks');
 const status=document.getElementById('radioTrack');
 const play=document.getElementById('radioPlay');
 const next=document.getElementById('radioNext');
 const audio=new Audio();
 const volumeLabel=document.createElement('label');
 volumeLabel.textContent='Громкость';
 const volume=document.createElement('input');
 Object.assign(volume,{type:'range',min:0,max:100,value:100});
 volume.oninput=()=>{audio.volume=volume.valueAsNumber/100;};
 volumeLabel.append(volume);
 document.querySelector('.radio-actions').append(volumeLabel);
 let side=0;
 let started=false;
 let ended=false;
 function parseChapters(value){
  const tracks=value.split(/\r?\n/).flatMap(line=>{
   const match=line.match(/^\s*(\d{1,3}:\d{2}(?::\d{2})?)\s+[-–—]?\s*(\S.*)$/u);
   return match?[{stamp:match[1],time:match[1].split(':').reduce((n,x)=>n*60+Number(x),0),title:match[2].trim()}]:[];
  });
  if(!tracks.length||tracks.some((track,i)=>i>0&&track.time<=tracks[i-1].time))
   throw new Error('В списке нужны строки «0:00 Название» по возрастанию времени.');
  return tracks;
 }
 const chapterPresets=["00:00 Дискотека Авария — Новогодняя\n05:17 Катя Лель — Новый год\n08:47 SEREBRO — Новый год\n12:47 Чай вдвоём — Новогодний поцелуй\n16:37 Верка Сердючка — Новогодняя\n19:02 София Ротару — Белая зима\n22:35 Андрей Губин — Зима-холода\n26:26 Аида Ведищева — Песенка о медведях\n29:21 Блестящие — Новогодняя\n33:27 Лариса Долина — Три белых коня\n", "0:00 Jingle Bell Rock\n2:01 Last Christmas\n5:25 Deck the Halls\n7:27 Rockin' Around the Christmas Tree\n9:24 Here Comes Santa Claus\n12:22 We Wish You a Merry Christmas\n15:19 Jingle Bells\n18:10 Joy to the World\n21:07 Frosty the Snowman\n23:37 O Christmas Tree (O Tannenbaum)\n25:39 The First Noel\n28:24 O Come All Ye Faithful\n30:42 Winter Wonderland\n33:30 A Holly Jolly Christmas\n35:54 Twelve Days of Christmas\n39:06 Hark! The Herald Angels Sing\n42:16 O Little Town of Bethlehem\n45:22 Do They Know It's Christmas?\n48:10 Driving Home for Christmas\n51:02 The Little Drummer Boy\n53:54 Jolly Old Saint Nicholas\n56:30 We Three Kings\n59:47 O Holy Night\n1:03:36 Holly Jolly Christmas\n"];
 const decks=['Русские песни','Английские песни'].map((name,index)=>{
  const card=document.createElement('section');
  card.className='radio-deck';
  const disc=document.createElement('span');
  disc.className='radio-disc';
  disc.setAttribute('aria-hidden','true');
  const label=document.createElement('strong');
  label.textContent=name;
  const chooser=document.createElement('label');
  chooser.className='radio-chapters';
  chooser.textContent='Трек';
  const select=document.createElement('select');
  select.setAttribute('aria-label','Трек · '+name);
  chooser.append(select);
  card.append(disc,label,chooser);
  root.append(card);
  return {card,select,url:'',tracks:parseChapters(chapterPresets[index]),index:0};
 });
 function fileInput(deck,text,accept,change){
  const label=document.createElement('label');
  label.append(text);
  const input=document.createElement('input');
  input.type='file';input.accept=accept;
  input.onchange=()=>{if(input.files[0])change(input.files[0],label);};
  label.append(input);
  deck.card.append(label);
 }
 function update(){
  const ready=decks.some(deck=>deck.url&&deck.tracks.length);
  play.disabled=!ready||ended;
  next.disabled=!ready||!started||ended;
  play.textContent=audio.paused?'▶ Играть':'Ⅱ Пауза';
  decks.forEach((deck,i)=>{
   const active=started&&!ended&&i===side;
   deck.card.classList.toggle('active',active);
   deck.select.disabled=!deck.url;
   deck.select.value=active?String(deck.index):'';
  });
  if(!started&&ready)status.textContent='Готово к воспроизведению.';
 }
 function reset(){
  started=false;ended=false;side=Math.max(0,decks.findIndex(deck=>deck.url));
  audio.pause();
  decks.forEach(deck=>deck.index=0);
  update();
 }
 function chapters(deck){
  deck.select.replaceChildren(new Option('Выбрать трек',''),...deck.tracks.map((track,index)=>
   new Option(track.stamp+' · '+track.title,String(index))));
  for(const [index,track] of deck.tracks.entries()){
   deck.select.options[index+1].disabled=track.time>=(deck.duration??Infinity);
  }
 }
 for(const [index,deck] of decks.entries()){
  chapters(deck);
  deck.select.onchange=()=>{
   if(deck.select.value!=='')selectTrack(index,Number(deck.select.value));
  };
  fileInput(deck,'Выбрать аудиофайл','audio/*',(file,label)=>{
   if(deck.url)URL.revokeObjectURL(deck.url);
   deck.url=URL.createObjectURL(file);
   deck.duration=undefined;
   chapters(deck);
   label.firstChild.textContent='Аудиофайл выбран';
   reset();
  });
  fileInput(deck,'Выбрать таймкоды','.txt,text/plain',async(file,label)=>{
   try{
    deck.tracks=parseChapters(await file.text());
    chapters(deck);
    label.firstChild.textContent='Треков: '+deck.tracks.length;
    reset();
   }catch(error){status.textContent=error.message;}
  });
 }
 function selectTrack(index,trackIndex){
  const deck=decks[index],track=deck?.tracks[trackIndex];
  if(!deck?.url||!track||track.time>=(deck.duration??Infinity))return;
  if(ended)decks.forEach(item=>item.index=0);
  deck.index=trackIndex;
  side=index;
  ended=false;
  start();
 }
 function start(){
  const deck=decks[side];
  const track=deck.tracks[deck.index];
  if(!track)return;
  started=true;
  if(audio.src!==deck.url)audio.src=deck.url;
  audio.currentTime=track.time;
  status.textContent=track.title;
  audio.play().catch(error=>{
   if(error.name!=='AbortError')status.textContent='Не удалось запустить «'+track.title+'».';
  });
  update();
 }
 function advance(){
  if(!started||ended)return;
  decks[side].index++;
  const other=1-side;
  const available=deck=>deck.url&&(deck.tracks[deck.index]?.time??Infinity)<(deck.duration??Infinity);
  if(available(decks[other]))side=other;
  else if(!available(decks[side])){
   ended=true;audio.pause();status.textContent='Подборки закончились.';update();return;
  }
  start();
 }
 audio.addEventListener('timeupdate',()=>{
  const deck=decks[side];
  const boundary=deck.tracks[deck.index+1]?.time;
  if(!audio.seeking&&boundary!==undefined&&audio.currentTime>=boundary)advance();
 });
 audio.addEventListener('loadedmetadata',()=>{
  const deck=decks[side];
  if(audio.src!==deck.url||!Number.isFinite(audio.duration))return;
  deck.duration=audio.duration;
  for(const [index,track] of deck.tracks.entries()){
   deck.select.options[index+1].disabled=track.time>=audio.duration;
  }
  if(deck.tracks[deck.index]?.time>=audio.duration){
   audio.pause();
   status.textContent='Этот таймкод за пределами файла. Выберите другой трек или загрузите свои таймкоды.';
  }
 });
 audio.addEventListener('ended',advance);
 audio.addEventListener('play',update);
 audio.addEventListener('pause',update);
 play.onclick=()=>{if(!started)start();else if(audio.paused)audio.play().catch(()=>{});else audio.pause();};
 next.onclick=advance;
 let connected=false;
 window.holidayRadio={
  snapshot:()=>decks.map((deck,i)=>{
   const tracks=deck.tracks.filter(track=>track.time<(deck.duration??Infinity)).slice(0,100);
   const active=started&&!ended&&i===side&&deck.index<tracks.length?deck.index:-1;
   return {loaded:!!deck.url,playing:active>=0&&!audio.paused,active,
    tracks:tracks.map(track=>(track.stamp+' · '+track.title).slice(0,140))};
  }),
  apply(state,previous){
   if(state.radioVolume!==previous.radioVolume&&state.radioVolume!==undefined){
    volume.value=state.radioVolume;
    volume.oninput();
   }
   const command=state.radioCommand;
   if(connected&&command&&command.id!==previous.radioCommand?.id){
    if(command.action==='select')selectTrack(command.deck,command.track);
    else if(command.action==='pause')audio.pause();
    else if(command.action==='play'&&!play.disabled&&audio.paused)play.click();
    else if(command.action==='next'&&!next.disabled)next.click();
   }
   connected=true;
  }
 };
 update();
})();
