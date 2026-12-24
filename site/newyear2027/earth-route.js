'use strict';
(() => {
 if(!new URLSearchParams(location.search).has('newyear')||parent===window)return;
 let busy=false;
 let arrived=false;
 let resume=false;
 window.earthHolidayQuiz=()=>{if(arrived)report('ny-scroll');};
 let orbitStart;
 let lastOrbitPaint=0;
 window.earthHolidayOrbit=time=>{
  if(busy||arrived||target||!inSpace()||reduced||paused||document.getElementById('loading'))return false;
  if(orbitStart===undefined){orbitStart=time;report('ny-orbit-start');}
  if(time-lastOrbitPaint<33)return false;
  lastOrbitPaint=time;
  const phase=((time-orbitStart)%19000)/19000;
  const approach=S(0,.35,phase);
  const retreat=S(.63,1,phase);
  const angle=approach*(1-retreat);
  cam.lon=wrap(58+59*angle);
  cam.lat=9+11*angle;
  cam.zoom=cam.dest=.24*(1-angle);
  return true;
 };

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
