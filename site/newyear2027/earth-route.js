'use strict';
(() => {
 if(!new URLSearchParams(location.search).has('newyear')||parent===window)return;
 let busy=false;
 let arrived=false;
 let resume=false;
 window.earthHolidayQuiz=()=>{if(arrived)report('ny-scroll');};
 window.earthHolidayTalks=()=>{if(arrived)report('ny-talk-scroll');};
 window.earthHolidaySurvival=()=>{if(arrived)report('ny-survival-scroll');};
 window.earthHolidayTranslation=()=>{if(arrived)report('ny-translation-scroll');};
 window.earthHolidaySkits=()=>{if(arrived)report('ny-skit-scroll');};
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
 function node(tag,className,parent){
  const element=document.createElement(tag);
  element.className=className;
  parent.append(element);
  return element;
 }
 const overlay=node('div','holiday-capital',document.body);
 overlay.hidden=true;
 const dot=node('i','capital-dot',overlay);
 const arm=node('i','capital-leader',overlay);
 const elbow=node('i','capital-leader',overlay);
 const instrument=node('div','capital-instrument',overlay);
 const dial=node('div','capital-dial',instrument);
 const icon=node('span','capital-weather-icon',dial);
 const temperature=node('strong','capital-temperature',dial);
 const detail=node('small','capital-weather-detail',dial);
 const city=node('strong','capital-city',instrument);
 const country=node('span','capital-country',instrument);
 const greeting=node('h1','holiday-stop-greeting',overlay);
 greeting.dir='auto';
 const capitalOrder=[];
 const lastCapitalKey='newyear2027:last-capital';
 let lastCapital,stop,lastPaint=0;
 try{lastCapital=sessionStorage.getItem(lastCapitalKey);}catch{}

 const readings=new Map();
 function showWeather(data){
  const temp=data?.temperature_2m;
  temperature.textContent=Number.isFinite(temp)?new Intl.NumberFormat('ru',{signDisplay:'exceptZero',maximumFractionDigits:0}).format(temp)+'°C':'';
  icon.textContent=!Number.isFinite(data?.weather_code)?'✦':data.weather_code<2?'☀':data.weather_code<4?'⛅':data.weather_code<50?'☁':data.weather_code>=71&&data.weather_code<=77?'❄':'☂';
  const fields=[];
  if(Number.isFinite(data?.relative_humidity_2m))fields.push(data.relative_humidity_2m+'%');
  if(Number.isFinite(data?.wind_speed_10m))fields.push(Math.round(data.wind_speed_10m)+' км/ч');
  detail.textContent=fields.join(' · ');
 }
 function weatherFor(place){
  showWeather(null);
  const previous=readings.get(place.capital);
  if(previous&&Date.now()-previous.at<600000){showWeather(previous.data);return;}
  const url=new URL('https://api.open-meteo.com/v1/forecast');
  url.search=new URLSearchParams({latitude:place.lat,longitude:place.lon,current:'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m'});
  fetch(url,{signal:AbortSignal.timeout(3200)}).then(response=>response.ok?response.json():null).then(result=>{
   const data=result?.current;
   if(!Number.isFinite(data?.temperature_2m))return;
   readings.set(place.capital,{data,at:Date.now()});
   if(stop?.place===place)showWeather(data);
  }).catch(()=>{});
 }
 function drawCapital(){
  if(!capitalOrder.length){
   capitalOrder.push(...capitals);
   for(let i=capitalOrder.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [capitalOrder[i],capitalOrder[j]]=[capitalOrder[j],capitalOrder[i]];
   }
   const first=capitalOrder.length-1;
   if(first>0&&capitalOrder[first].capital===lastCapital){
    const j=Math.floor(Math.random()*first);
    [capitalOrder[first],capitalOrder[j]]=[capitalOrder[j],capitalOrder[first]];
   }
  }
  const place=capitalOrder.pop();
  lastCapital=place.capital;
  try{sessionStorage.setItem(lastCapitalKey,lastCapital);}catch{}
  return place;
 }
 function nextStop(time){
  const place=drawCapital();
  const lon=wrap(place.lon-cam.lon+8);
  stop={place,fromLon:cam.lon,fromLat:cam.lat,lon,lat:place.lat-cam.lat+3,time,
   travel:reduced?0:Math.min(4600,2000+Math.abs(lon)*12),framing:window.earthHolidayFraming};
  overlay.hidden=true;
  country.textContent=place.country;
  city.textContent=place.capital;
  greeting.textContent=place.greeting.startsWith('!')?place.greeting.slice(1)+'!':place.greeting;
  weatherFor(place);
 }
 function segment(line,x1,y1,x2,y2){
  line.style.width=Math.hypot(x2-x1,y2-y1)+'px';
  line.style.transform='translate('+x1+'px,'+y1+'px) rotate('+Math.atan2(y2-y1,x2-x1)+'rad)';
 }
 window.earthHolidayOrbit=time=>{
  if(busy||arrived||target||!inSpace()||(paused&&!reduced)||document.getElementById('loading')){
   overlay.hidden=true;
   window.earthHolidayFraming=undefined;
   return false;
  }
  if(!capitals?.length||time-lastPaint<33)return false;
  lastPaint=time;
  const newStop=!stop||time>=stop.time+stop.travel+4900;
  if(newStop)nextStop(time);
  const u=stop.travel?clamp((time-stop.time)/stop.travel):1;
  const pan=S(0,1,u);
  const pullback=S(0,.37,u);
  const approach=S(.38,1,u);
  const wide=W/H>1.15;
  const base={x:.5,y:.43,scale:1};
  const from=stop.framing??base;
  const near=wide?{x:.37,y:.65,scale:1.55}:{x:.40,y:.56,scale:1.25};
  const swing=stop.lon<0?-.065:.065;
  const far={x:.50+swing,y:.43,scale:.82};
  const move=k=>mix(mix(from[k],far[k],pullback),near[k],approach);
  window.earthHolidayFraming={x:move('x'),y:move('y'),scale:move('scale')};
  cam.lon=wrap(stop.fromLon+stop.lon*pan);
  cam.lat=stop.fromLat+stop.lat*pan;
  if(u===1){
   const pin=project(stop.place,worldView(cam.zoom,now));
   if(pin.vis>.45){
    const dialSize=Math.min(W*.25,H*.265,245);
    const anchorX=W*(wide?.775:.765),anchorY=H*(wide?.31:.24);
    overlay.style.setProperty('--dial-size',dialSize+'px');
    instrument.style.left=anchorX+'px';
    instrument.style.top=anchorY+'px';
    dot.style.transform='translate('+pin.x+'px,'+pin.y+'px)';
    const edge=anchorX-dialSize/2;
    const corner=edge-Math.min(65,W*.055);
    segment(arm,pin.x,pin.y,corner,anchorY);
    segment(elbow,corner,anchorY,edge,anchorY);
    overlay.hidden=false;
   }
  }
  return !reduced||newStop;
 };
 function scope(){return document.getElementById('microscope')?.shadowRoot;}
 function hold(ms){return new Promise(resolve=>setTimeout(resolve,matchMedia('(prefers-reduced-motion: reduce)').matches?120:ms));}
 const lens=stop=>journey.microscope?.holidayLens(stop);
 async function approach(duration,stop){
  const first=lens(stop);
  if(!first)return;
  const start=performance.now();
  const logRange=Math.log(first.limit/first.zoom);
  const instant=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let previous=0;
  await new Promise(resolve=>{
   function move(time){
    const u=instant?1:clamp((time-start)/duration);
    const progress=S(0,1,u);
    const current=lens();
    if(!current){resolve();return;}
    if(current.frame)current.frame(first.zoom*Math.exp(progress*logRange));
    else current.magnify((progress-previous)*logRange);
    previous=progress;
    if(u<1)requestAnimationFrame(move);
    else resolve();
   }
   requestAnimationFrame(move);
  });
 }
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
  overlay.hidden=true;
  window.earthHolidayFraming=undefined;
  try{
   await until(()=>!document.getElementById('loading')||document.getElementById('loading').hidden,18000);
   if(event.data.destination==='molecule'){
    const {pathways}=await import('../physics/earth/pathways.js');
    const step=pathways.get('light').steps.findIndex(item=>item.key==='b6f');
    await journey.visit({cell:'forest',part:'chloroplast',path:'light',step,molecule:'pqh2'});
    await until(()=>journey.microscope?.context().molecule==='pqh2',15000);
    arrived=true;
    report('ny-arrived');
    return;
   }
   const cyanobacteria=event.data.destination==='cyanobacteria';
   const fungus=event.data.destination==='fungus';
   const ribosome=event.data.destination==='ribosome';
   const archaeol=event.data.destination==='archaeol';
   const cell=archaeol?'magadi':ribosome?'taiga':fungus?'australia':cyanobacteria?'ocean':'forest';
   const part=archaeol?'membrane':ribosome?'smallribosome':cyanobacteria?'carboxysome':'chloroplast';
   await journey.visit({site:cell});
   if(!fungus&&!ribosome&&!archaeol)await until(()=>side===(cyanobacteria?-1:1)&&p>=1);
   fly(routeMax());
   await until(()=>routeEnd());
   await until(()=>journey.active,15000);
   await until(()=>lens()?.enter,15000);
   await hold(500);
   await approach(4250,'channel');
   if(archaeol){
    lens()?.enter();
    await until(()=>journey.microscope?.context().part==='membrane'&&lens(),15000);
    await approach(2400,'ether');
    await hold(650);
    lens('ether')?.enter();
    await until(()=>journey.microscope?.context().molecule==='archaeol'&&lens()?.focusBond,15000);
    await approach(1600);
    lens()?.focusBond();
    await hold(850);
    arrived=true;
    report('ny-arrived');
    return;
   }
   await hold(1050);
   await approach(2300);
   await hold(850);
   if(fungus){
    await hold(900);
    lens()?.enter();
    await until(()=>journey.microscope?.context().molecule==='fungal-luciferin',15000);
    await hold(500);
    arrived=true;
    report('ny-arrived');
    return;
   }
   lens()?.enter();
   await until(()=>journey.microscope?.context().part===part&&lens(),15000);
   await hold(700);
   if(ribosome){
    await approach(1550);
    await journey.visit({cell,part,molecule:'uracil'});
    await until(()=>journey.microscope?.context().molecule==='uracil',15000);
    arrived=true;
    report('ny-arrived');
    return;
   }
   if(cyanobacteria){
    await approach(1500,'shell');
    lens()?.section?.();
    await hold(650);
    await approach(2200);
    await hold(950);
    lens()?.enter();
    await until(()=>lens()?.enter&&journey.microscope?.context().path==='calvin',15000);
    await hold(1200);
    lens()?.enter();
   }else{
    await approach(5100);
    await hold(1250);
    if(!lens()?.enter())await journey.visit({cell,part,path:'light',step:0});
    await until(()=>scope()?.querySelector('.enzyme-pin'),15000);
    await hold(950);
    const b6f=[...scope().querySelectorAll('button.enzyme-pin')].find(button=>button.textContent.trim()==='b₆f');
    if(!b6f)throw new Error('В модели ФЭТЦ отсутствует b₆f');
    b6f.click();
    await until(()=>lens()?.frame,15000);
    await approach(1900);
    await hold(550);
    lens()?.enter();
   }
   await until(()=>journey.microscope?.context().molecule===(cyanobacteria?'co2':'pqh2'),15000);
   await hold(480);
   arrived=true;
   report(arrived?'ny-arrived':'ny-failed');
  }catch(error){console.error(error);report('ny-failed');}
  finally{busy=false;}
 });
})();
