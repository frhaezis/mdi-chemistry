'use strict';
(()=>{
 const star=document.getElementById('offlineStar');
 if(!star||new URLSearchParams(location.search).has('host'))return;
 const dialog=document.createElement('dialog');
 dialog.className='offline-dialog';
 dialog.setAttribute('aria-label','Подготовить показ');
 const header=document.createElement('h2');
 header.textContent='Подготовить показ';
 const status=document.createElement('p');
 status.setAttribute('role','status');
 const progress=document.createElement('progress');
 progress.hidden=true;
 const actions=document.createElement('div');
 const metadata='ny2027-offline-settings';
 const marker='/newyear2027/offline-ready';
 function button(label,action){
  const node=document.createElement('button');
  node.type='button';
  node.textContent=label;
  node.onclick=action;
  actions.append(node);
  return node;
 }
 const quick=button('Скачать маршрут',()=>prepare(false));
 const full=button('Скачать весь атлас',()=>prepare(true));
 const rehearse=button('Проверить перелёт',()=>{
  dialog.close();
  window.dispatchEvent(new Event('holiday-rehearsal'));
 });
 const local=document.createElement('a');
 local.textContent='Пульт на этом ноутбуке';
 local.href='?host=1&local=1';
 local.target='_blank';
 local.rel='noopener';
 local.hidden=true;
 actions.append(local);
 rehearse.hidden=true;
 button('Закрыть',()=>dialog.close());
 dialog.append(header,status,progress,actions);
 document.body.append(dialog);
 async function ready(){
  const pointer=await (await caches.open(metadata)).match(marker);
  const name=pointer&&await pointer.text();
  const saved=!!name&&await caches.has(name);
  rehearse.hidden=!saved;
  local.hidden=!saved;
  star.textContent=saved?'★':'☆';
  status.textContent=saved?'Модели сохранены. Для показа без интернета откройте локальный пульт и экран из него в этом браузере.':
   'Сохраните модели на этом ноутбуке перед показом.';
 }
 star.onclick=()=>{
  dialog.showModal();
  if('serviceWorker' in navigator&&'caches' in window)ready().catch(()=>{status.textContent='Проверить хранилище браузера не удалось.';});
  else{quick.disabled=full.disabled=true;status.textContent='Этот браузер не поддерживает сохранение моделей.';}
 };
 async function prepare(all){
  quick.disabled=full.disabled=true;
  progress.hidden=false;
  progress.removeAttribute('value');
  status.textContent='Подготавливаем список моделей…';
  let name,previous;
  try{
   await navigator.serviceWorker.register('/holiday-offline.js');
   await navigator.serviceWorker.ready;
   const response=await fetch('offline-manifest.json',{cache:'no-store'});
   if(!response.ok)throw new Error('Откройте показ с интернетом и повторите загрузку.');
   const {version,files}=await response.json();
   name='ny2027-models-'+version+(all?'-atlas':'-route');
   const settings=await caches.open(metadata);
   previous=await (await settings.match(marker))?.text();
   const cache=await caches.open(name);
   const targets=files.filter(file=>all||!file.optional);
   progress.max=targets.reduce((sum,file)=>sum+file.bytes,0);
   progress.value=0;
   let index=0,failed;
   async function load(){
    while(!failed&&index<targets.length){
     const {path,bytes}=targets[index++];
     try{
      if(!await cache.match(path)){
       const asset=await fetch(path,{cache:'no-store',redirect:'error',headers:{'X-Holiday-Preload':'1'}});
       if(!asset.ok)throw new Error('Не удалось скачать '+path);
       await cache.put(path,asset);
      }
      progress.value+=bytes;
      status.textContent=Math.round(progress.value/progress.max*100)+'% · '+(progress.max/1048576).toFixed(0)+' МБ';
     }catch(error){failed=error;}
    }
   }
   await Promise.all(Array.from({length:5},load));
   if(failed)throw failed;
   await settings.put(marker,new Response(name));
   for(const key of await caches.keys())if(key.startsWith('ny2027-models-')&&key!==name)await caches.delete(key);
   await ready();
  }catch(error){
   if(name&&name!==previous)await caches.delete(name);
   status.textContent=error.message||'Загрузка прервалась. Попробуйте снова.';
  }finally{quick.disabled=full.disabled=false;progress.hidden=true;}
 }
 if('caches' in window)ready().catch(()=>{});
})();
