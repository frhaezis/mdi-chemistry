// One reversible path. For p=0..1 the normal Earth camera approaches
// the city. Between 1 and 2, position also measures travel downstream.
const wheatTrail=(()=>{
 const active=()=>target?.id==='syria';
 // Distances are in the same camera coordinate as the other Earth walks.
 // A stop belongs to the view, so scrolling backwards retraces the flight.
 const length=17.18,mapEnd=.66;
 const at=distance=>1+distance/length;
 const chapters=[
  [0,'Дейр-эз-Зор'],[at(3.47),'Мост через Евфрат'],[at(6.78),'Вниз по Евфрату'],
  [at(9.68),'Орошаемые поля'],[at(12.67),'Пшеничное поле'],[at(16.55),'Мягкая пшеница']
 ];
 const fades=[...chapters.slice(1).map(([v])=>v),2.52];
 // Reduced motion still visits every landmark, without moving the camera.
 const stills=[.86,at(1.63),at(4.22),at(7.46),at(10.43),at(13.45),at(15.23),2];
 const onBridge=()=>p>=chapters[1][0]&&p<chapters[2][0];
 // Both the markers and the camera use the same coordinates on the original
 // image. In particular, cover() crops a large part of each side on a phone.
 const parts=$('#wheat-parts'),note=$('#wheat-note');
 const organs={
  spike:[.483,.39,'Колос','На оси колоса сидят колоски. В их цветках после оплодотворения развиваются зерновки.'],
  leaf:[.609,.577,'Флаговый лист','Это верхний лист под колосом. Сахара, которые здесь образуются при фотосинтезе, поступают в растущие зерновки.']
 };
 let picked='leaf';
 for(const button of parts.querySelectorAll('button')){
  button.onclick=()=>{picked=button.dataset.part;fly(3)}
 }
 function portrait(t){
  const [x,y]=organs[picked],image=images.syria;
  const z=2**(nearSpan()*t),w=image.width*cover(image)*z,h=image.height*cover(image)*z;
  const pan=S(0,1,t);
  const u=clamp(mix(.546,x,pan),W/(2*w),1-W/(2*w));
  const v=clamp(mix(.48,y+H/h*.095,pan),H/(2*h),1-H/(2*h));
  return {z,w,h,u,v}
 }
 function plant(t,alpha=1){
  const {z,u,v}=portrait(t);
  plane(images.syria,z,alpha,u,v)
 }
 function update(){
  const here=active();
  note.hidden=!here||!routeEnd();
  parts.hidden=!here||p!==2||goal!==2;
  if(!here){picked='leaf';return}
  if(!note.hidden)note.textContent=organs[picked][3];
  if(parts.hidden)return;
  const {w,h,u,v}=portrait(0);
  for(const b of parts.querySelectorAll('button')){
   const [x,y]=organs[b.dataset.part];
   b.style.left=W/2+w*(x-u)+'px';b.style.top=H/2+h*(y-v)+'px'
  }
 }
 function title(){
  const name=p>=2.52?organs[picked][2]:chapters.findLast(([v])=>p>=v)[1];
  const action=auto?'Пауза':interrupted?'Продолжить':routeEnd()?'К растению':
   p>=2?(picked==='leaf'?'К флаговому листу':'К колосу'):p>=chapters[3][0]?'К пшенице':target.action;
  return [name,action]
 }
 function fact(){
  if(onBridge())return 'Четыре пилона держали пять пролётов пешеходного моста. В каждом пилоне три стрельчатые арки. Здесь показан мост до обрушения в мае 2013 года.';
  if(p<chapters[2][0])return target.fact;
  if(p<chapters[4][0])return 'Вдоль Евфрата среди сухих земель тянется зелёная полоса. У Букраса речная вода по оросительным каналам доходит до посевов пшеницы.';
  return 'Перед нами мягкая пшеница (<i>Triticum aestivum</i>). Верхний лист под колосом называется флаговым. Сахара, которые образуются в нём при фотосинтезе, поступают в растущие зерновки.'
 }
 // Like the forest, the route keeps intermediate views in one image sheet.
 // Split only after selection and release the crops with the rest of the walk.
 async function prepare(load,files){
  await Promise.all(['syria-journey','syria-bridge','syria-view','syria'].map(load));
  const sheet=images['syria-journey'];
  const w=Math.floor(sheet.width/2),h=Math.floor(sheet.height/2);
  ['syria-city','syria-river','syria-field','syria-stems'].forEach((id,i)=>{
   const view=surface(w-6,h-6);
   view.drawImage(sheet,3+(i%2)*w,3+Math.floor(i/2)*h,w-6,h-6,0,0,w-6,h-6);
   images[id]=view.canvas;files.add(id)
  });
  delete images['syria-journey']
 }
 // Entry, end of dissolve, image, framing on arrival and on departure.
 // Follow the near tower, pass it on the water side, then follow that bank
 // to the green plot. The final ear aligns with the labelled specimen.
 const views=[
  [mapEnd,1.49,'syria-city',  [1,.472,.50],[1.84,.517,.482]],
  [3.12,3.82,'syria-bridge', [1,.415,.35],[1.74,.684,.672]],
  [6.36,7.20,'syria-river',  [1,.653,.51],[1.66,.333,.416]],
  [9.25,10.11,'syria-view',  [1,.523,.50],[2.46,.501,.491]],
  [12.26,13.08,'syria-field',[1,.450,.50],[1.63,.469,.560]],
  [14.25,15.00,'syria-stems',[1,.491,.50],[1.31,.49,.475]],
  [16.17,16.93,'syria']
 ];
 function descent(d){
  if(d<views[0][1]){
   const last=regions.length-1,span=coastWidth()*regions[last]/surveyWidth();
   survey(last,span*2**d,W/2,H/2,1,mapId('syria',last))
  }
  for(const [i,[start,end,id,from,to]] of views.entries()){
   if(d<=start)break;
   const alpha=S(start,end,d);
   if(!from)return plant(0,alpha);
   const exit=views[i+1][1];
   if(d>=exit)continue;
   const t=clamp((d-start)/(exit-start));
   const pan=S(.06,.97,t);
   // Continuous push-in, including during each dissolve. Constrain framing
   // against the actual crop so even a portrait viewport stays covered.
   const im=images[id],z=from[0]*(to[0]/from[0])**t;
   const w=im.width*cover(im),h=im.height*cover(im);
   const x=W/(2*w*z),y=H/(2*h*z);
   let u=to[1];
   if(id==='syria-stems'){
    const specimen=portrait(0);
    u+=(specimen.u-organs.spike[0])*specimen.w/(w*to[0])
   }
   plane(im,z,alpha,clamp(mix(from[1],u,pan),x,1-x),clamp(mix(from[2],to[2],pan),y,1-y))
  }
 }
 return {active,update,plant,prepare,descent,title,fact,length,mapEnd,fades,onBridge,stills}
})();
