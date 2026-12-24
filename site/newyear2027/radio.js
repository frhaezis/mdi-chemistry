'use strict';
(()=>{
 if(new URLSearchParams(location.search).has('host'))return;
 const root=document.querySelector('.radio-decks');
 const status=document.getElementById('radioTrack');
 const play=document.getElementById('radioPlay');
 const next=document.getElementById('radioNext');
 const audio=new Audio();
 let side=0;
 let started=false;
 let ended=false;
 function parseChapters(value){
  const tracks=value.split(/\r?\n/).flatMap(line=>{
   const match=line.match(/^\s*(\d{1,3}:\d{2}(?::\d{2})?)\s+[-–—]?\s*(\S.*)$/u);
   return match?[{time:match[1].split(':').reduce((n,x)=>n*60+Number(x),0),title:match[2].trim()}]:[];
  });
  if(!tracks.length||tracks.some((track,i)=>i>0&&track.time<=tracks[i-1].time))
   throw new Error('В списке нужны строки «0:00 Название» по возрастанию времени.');
  return tracks;
 }
 const decks=['Русские песни','Английские песни'].map(name=>{
  const card=document.createElement('section');
  card.className='radio-deck';
  const disc=document.createElement('span');
  disc.className='radio-disc';
  disc.setAttribute('aria-hidden','true');
  const label=document.createElement('strong');
  label.textContent=name;
  card.append(disc,label);
  root.append(card);
  return {card,url:'',tracks:[],index:0};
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
  const ready=decks.every(deck=>deck.url&&deck.tracks.length);
  play.disabled=!ready||ended;
  next.disabled=!ready||!started||ended;
  play.textContent=audio.paused?'▶ Играть':'Ⅱ Пауза';
  decks.forEach((deck,i)=>deck.card.classList.toggle('active',started&&!ended&&i===side));
  if(!started&&ready)status.textContent='Готово к воспроизведению.';
 }
 function reset(){
  started=false;ended=false;side=0;
  audio.pause();
  decks.forEach(deck=>deck.index=0);
  update();
 }
 for(const deck of decks){
  fileInput(deck,'Выбрать аудиофайл','audio/*',(file,label)=>{
   if(deck.url)URL.revokeObjectURL(deck.url);
   deck.url=URL.createObjectURL(file);
   label.firstChild.textContent='Аудиофайл выбран';
   reset();
  });
  fileInput(deck,'Выбрать таймкоды','.txt,text/plain',async(file,label)=>{
   try{
    deck.tracks=parseChapters(await file.text());
    label.firstChild.textContent='Треков: '+deck.tracks.length;
    reset();
   }catch(error){status.textContent=error.message;}
  });
 }
 function start(){
  const deck=decks[side];
  const track=deck.tracks[deck.index];
  if(!track)return;
  started=true;
  if(audio.src!==deck.url)audio.src=deck.url;
  audio.currentTime=track.time;
  status.textContent=track.title;
  audio.play().catch(()=>{status.textContent='Не удалось запустить «'+track.title+'».';});
  update();
 }
 function advance(){
  if(!started||ended)return;
  decks[side].index++;
  const other=1-side;
  if(decks[other].index<decks[other].tracks.length)side=other;
  else if(decks[side].index>=decks[side].tracks.length){
   ended=true;audio.pause();status.textContent='Подборки закончились.';update();return;
  }
  start();
 }
 audio.addEventListener('timeupdate',()=>{
  const deck=decks[side];
  const boundary=deck.tracks[deck.index+1]?.time;
  if(!audio.seeking&&boundary!==undefined&&audio.currentTime>=boundary)advance();
 });
 audio.addEventListener('ended',advance);
 audio.addEventListener('play',update);
 audio.addEventListener('pause',update);
 play.onclick=()=>{if(!started)start();else if(audio.paused)audio.play().catch(()=>{});else audio.pause();};
 next.onclick=advance;
 update();
})();
