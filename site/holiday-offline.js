'use strict';
const prefix='ny2027-models-';
const metadata='ny2027-offline-settings';
const offlineConsole=url=>url.searchParams.get('local')==='1';
const marker='/newyear2027/offline-ready';
const projector='/newyear2027/';
const scene='/physics/earth/scene.html';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const request=event.request;
 const url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==location.origin||url.pathname.startsWith('/api/')||request.headers.has('X-Holiday-Preload'))return;
 const holidayNavigation=request.mode==='navigate'&&(
  (url.pathname===projector&&(!url.searchParams.has('host')||offlineConsole(url)))||
  (url.pathname===scene&&url.searchParams.has('newyear')));
 if(request.mode==='navigate'&&!holidayNavigation)return;
 event.respondWith((async()=>{
  let local=offlineConsole(url);
  if(!holidayNavigation){
   const client=await self.clients.get(event.clientId);
   if(!client)return fetch(request);
   const from=new URL(client.url);
   local=offlineConsole(from);
   if(!((from.pathname===projector&&(!from.searchParams.has('host')||offlineConsole(from)))||
    (from.pathname===scene&&from.searchParams.has('newyear'))))return fetch(request);
  }
  const pointer=await (await caches.open(metadata)).match(marker);
  if(!pointer)return fetch(request);
  const name=await pointer.text();
  if(!name.startsWith(prefix))return fetch(request);
  const cache=await caches.open(name);
  if(local){
   const saved=await cache.match(url.pathname);
   if(saved)return saved;
  }
  if(holidayNavigation||/\.(?:js|css)$/.test(url.pathname)){
   try{return await fetch(request);}catch(error){
    const saved=await cache.match(url.pathname);
    if(saved)return saved;
    throw error;
   }
  }
  return (await cache.match(url.pathname))??fetch(request);
 })());
});
