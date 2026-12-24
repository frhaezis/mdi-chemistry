'use strict';
(() => {
 if(!new URLSearchParams(location.search).has('newyear')||parent===window)return;
 let busy=false;
 let arrived=false;
 let resume=false;
 window.earthHolidayQuiz=()=>{if(arrived)report('ny-scroll');};
 function report(type){parent.postMessage({type},location.origin);}
 function until(condition,limit=150000){
  return new Promise((resolve,reject)=>{
   const deadline=performance.now()+limit;
   function check(){
    if(condition())resolve();
    else if(performance.now()>deadline)reject(new Error('Earth route timed out'));
    else requestAnimationFrame(check);
   }
   check();
  });
 }
 if(new URLSearchParams(location.search).has('finale')){
  until(()=>!document.getElementById('loading'),30000).then(()=>report('ny-orbit')).catch(()=>report('ny-orbit'));
  return;
 }

 const capitals=window.holidayCapitals;
 const marker=document.createElement('div');
 marker.className='holiday-capital';
 marker.hidden=true;
 const dot=document.createElement('i');
 const label=document.createElement('div');
 const country=document.createElement('span');
 const city=document.createElement('strong');
 const weather=document.createElement('small');
 label.append(country,city,weather);
 marker.append(dot,label);
 document.body.append(marker);
 let index=-1,stop,started,lastPaint=0;
 const readings=new Map();
 function weatherFor(place){
  weather.textContent='';
  const previous=readings.get(place.capital);
  if(previous&&Date.now()-previous.at<600000){
   weather.textContent=previous.text;
   return;
  }
  const url=new URL('https://api.open-meteo.com/v1/forecast');
  url.search=new URLSearchParams({latitude:place.lat,longitude:place.lon,current:'temperature_2m'});
  fetch(url,{signal:AbortSignal.timeout(3200)}).then(response=>response.ok?response.json():null).then(data=>{
   const temp=data?.current?.temperature_2m;
   if(!Number.isFinite(temp))return;
   const text=new Intl.NumberFormat('ru',{signDisplay:'exceptZero',maximumFractionDigits:0}).format(temp)+' °C · Open-Meteo';
   readings.set(place.capital,{text,at:Date.now()});
   if(stop?.place===place)weather.textContent=text;
  }).catch(()=>{});
 }
 function nextStop(time){
  index=(index+1)%capitals.length;
  const place=capitals[index];
  const lon=wrap(place.lon-cam.lon+11);
  const lat=place.lat-cam.lat-6;
  stop={place,fromLon:cam.lon,fromLat:cam.lat,lon,lat,time,travel:reduced?0:Math.min(4600,1800+Math.hypot(lon,lat)*14)};
  country.textContent=place.country;
  city.textContent=place.capital;
  marker.hidden=true;
  weatherFor(place);
 }
 window.earthHolidayOrbit=time=>{
  if(busy||arrived||target||!inSpace()||(paused&&!reduced)||document.getElementById('loading')){
   marker.hidden=true;
   return false;
  }
  if(!capitals?.length||time-lastPaint<33)return false;
  lastPaint=time;
  if(!started){started=true;report('ny-orbit-start');}
  const arrivedAtNewStop=!stop||time>=stop.time+stop.travel+4700;
  if(arrivedAtNewStop)nextStop(time);
  const progress=stop.travel?S(0,stop.travel,time-stop.time):1;
  cam.lon=wrap(stop.fromLon+stop.lon*progress);
  cam.lat=stop.fromLat+stop.lat*progress;
  const pin=project(stop.place,worldView(cam.zoom,now));
  const visible=progress>=.94&&pin.vis>.45;
  if(visible){
   marker.style.transform='translate('+pin.x+'px,'+pin.y+'px)';
   marker.hidden=false;
  }
  return !reduced||arrivedAtNewStop;
 };
 function scope(){return document.getElementById('microscope')?.shadowRoot;}
 function hold(ms){return new Promise(resolve=>setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches?120:ms));}
 addEventListener('message',async event=>{
  if(event.origin!==location.origin||event.source!==parent)return;
  if(event.data?.type==='ny-pause'){
   const play=document.getElementById('microscope')?.shadowRoot?.querySelector('#play');
   if(event.data.active&&play?.textContent==='Ⅱ'){resume=true;play.click();}
   else if(!event.data.active&&resume&&play){resume=false;play.click();}
   return;
  }
  if(event.data?.type!=='ny-ride'||busy)return;
  if(arrived){report('ny-arrived');return;}
  busy=true;
  marker.hidden=true;
  try{
   await until(()=>!document.getElementById('loading')||document.getElementById('loading').hidden,18000);
   await journey.visit({site:'forest'});
   await until(()=>side===1&&p>=1);
   fly(routeMax());
   await until(()=>routeEnd());
   await until(()=>journey.active,15000);
   await journey.visit({cell:'forest',part:'chloroplast'});
   await until(()=>scope()?.querySelector('#part-type')?.textContent.includes('Хлоропласт'),15000);
   await hold(950);
   for(let step=0;step<3;step++){
    scope()?.querySelector('#plus')?.click();
    await hold(140);
   }
   await journey.visit({cell:'forest',part:'chloroplast',path:'light',step:0});
   await until(()=>scope()?.querySelector('.enzyme-pin'),15000);
   await hold(1300);
   const b6f=[...scope().querySelectorAll('button.enzyme-pin')].find(button=>button.textContent.trim()==='b₆f');
   if(!b6f)throw new Error('В модели ФЭТЦ отсутствует комплекс b₆f');
   b6f.click();
   await until(()=>scope()?.querySelector('.holiday-scroll'),15000);
   arrived=true;
   report(arrived?'ny-arrived':'ny-failed');
  }catch(error){console.error(error);report('ny-failed');}
  finally{busy=false;}
 });
})();
