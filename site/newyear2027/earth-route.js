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
   await journey.visit({cell:'forest',part:'thylakoid',path:'light',step:2});
   arrived=document.getElementById('waiting').dataset.state!=='failure';
   report(arrived?'ny-arrived':'ny-failed');
  }catch(error){console.error(error);report('ny-failed');}
  finally{busy=false;}
 });
})();
