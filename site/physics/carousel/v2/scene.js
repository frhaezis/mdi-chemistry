'use strict';
const stage = document.querySelector('#stage');
const canvas = stage.querySelector('canvas');
const ctx = canvas.getContext('2d', {alpha:false});
const slider = document.querySelector('#phase');
const quiet = document.querySelector('#quiet');
const sheet = document.querySelector('dialog');
const preference = matchMedia('(prefers-reduced-motion: reduce)');
quiet.checked = preference.matches;
let position = 0, queued = false, imagesReady = false;
let width = 1, height = 1;
let levels = [];
const cyclePixels = 17500;
const clamp = x => Math.max(0, Math.min(1, x));
function ease(a,b,x) {const t=clamp((x-a)/(b-a)); return t*t*(3-2*t);}
function repaint() {
  if (!queued) {queued=true; requestAnimationFrame(() => {queued=false; render();});}
}
function move(delta) {position += delta; repaint();}
function size() {
  width=stage.clientWidth; height=stage.clientHeight;
  if(!width||!height)return;
  const density=Math.min(devicePixelRatio,1.8,1800/Math.max(1,width));
  canvas.width=Math.round(width*density); canvas.height=Math.round(height*density);
  ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  repaint();
}
function load(src) {const img=new Image(); img.src=src; return img.decode().then(()=>img);}
let hotMedium, collapseSurface;
let burstSheets=[];
const burstSources=['../burst-0.webp','../burst-1.webp','../burst-2.webp','../burst-3.webp','../burst-4.webp'];
// Each finer field is embedded at this anchor in its parent. Units are
// native macro pixels per image pixel, independent of the display dimensions.
const fields = [
  {file:'river.webp', span:100, x:970, y:762},
  {file:'bank.webp', span:36, x:850, y:543},
  {file:'bed.webp', span:5.8, x:980, y:680},
  {file:'../grain.webp', span:1, x:659, y:422},
  {file:'quartz-surface.webp', span:.083, x:765, y:508}
];

// These registered insets occupy fixed patches of the same ground. Their
// feather is attached to the ground itself and never changes during the shot.
function prepareField(photo,index) {
  if(index===0)return photo;
  const layer=document.createElement('canvas');
  layer.width=photo.width;
  layer.height=photo.height;
  const paint=layer.getContext('2d');
  paint.drawImage(photo,0,0);
  paint.save();
  paint.translate(layer.width*.5,layer.height*.5);
  paint.scale(layer.width*.5,layer.height*.5);
  const mask=paint.createRadialGradient(0,0,0,0,0,1);
  mask.addColorStop(0,'black');
  mask.addColorStop(.63,'black');
  mask.addColorStop(.83,'rgba(0,0,0,.65)');
  mask.addColorStop(1,'transparent');
  paint.globalCompositeOperation='destination-in';
  paint.fillStyle=mask;
  paint.fillRect(-1,-1,2,2);
  paint.restore();
  return layer;
}

function drawGround(scale,fx,fy) {
  const pitch=.69+.31*ease(.02,.38,scale);
  for(const [index,tile] of levels.entries()){
    const field=fields[index];
    const k=scale*field.span, ky=index===0?k:k*pitch;
    const left=fx-field.x*k, top=fy-field.y*ky;
    const sx=Math.max(0,-left/k), sy=Math.max(0,-top/ky);
    const sw=Math.min(tile.width,(width-left)/k)-sx;
    const sh=Math.min(tile.height,(height-top)/ky)-sy;
    if(sw>0 && sh>0)ctx.drawImage(tile,sx,sy,sw,sh,left+sx*k,top+sy*ky,sw*k,sh*ky);
  }
}
function frameBounds() {
  const scale=Math.max(width/864,height/576);
  const w=864*scale,h=576*scale;
  return [(width-w)*.47,(height-h)*.42,w,h];
}
function drawEarly() {
  ctx.drawImage(hotMedium,...frameBounds());
}
const pointRelease=.865;
const fullLight=.89;
const revealFolds=.906;
const flashWhite='#fff9ed';

function drawFlash(p) {
  if(p>=fullLight){
    ctx.fillStyle=flashWhite;
    ctx.fillRect(0,0,width,height);
    return;
  }
  drawCollapse(pointRelease);
  const x=width*.47,y=height*.42;
  const farthest=Math.hypot(Math.max(x,width-x),Math.max(y,height-y));
  const progress=ease(pointRelease,fullLight,p);
  const radius=1+progress**1.8*farthest/.76;
  const light=ctx.createRadialGradient(x,y,0,x,y,radius);
  light.addColorStop(0,flashWhite);
  light.addColorStop(.77,flashWhite);
  light.addColorStop(.88,'rgba(255,230,179,.96)');
  light.addColorStop(1,'rgba(255,210,137,0)');
  ctx.fillStyle=light;
  ctx.fillRect(0,0,width,height);
}

function drawBurst(p) {
  // Start with an already illuminated volume. Its old dark ignition frames
  // would reintroduce isolated highlights after the white exposure.
  const cursor=16+clamp((p-revealFolds)/(.957-revealFolds))*43;
  const first=Math.floor(cursor);
  const bounds=frameBounds();
  function drawFrame(frame) {
    const sheet=burstSheets[Math.floor(frame/12)];
    ctx.drawImage(sheet,(frame%3)*864,(Math.floor(frame/3)%4)*576,864,576,...bounds);
  }
  drawFrame(first);
  if(first<59){
    ctx.globalAlpha=cursor-first;
    drawFrame(first+1);
    ctx.globalAlpha=1;
  }
  const veil=1-ease(revealFolds,.927,p);
  if(veil>0){
    ctx.globalAlpha=veil;
    ctx.fillStyle=flashWhite;
    ctx.fillRect(0,0,width,height);
    ctx.globalAlpha=1;
  }

}
function drawCollapse(p) {
  const phase=clamp((p-.805)/.060);
  const beat=Math.sin(phase*Math.PI*2)**2;
  const point=Math.max(2.4,Math.min(width,height)*.0042)*(1+.63*beat);
  const outer=Math.hypot(width,height)*3.2;
  const radius=outer*Math.pow(point*1.9/outer,ease(.728,.805,p));
  ctx.fillStyle='#07060b';
  ctx.fillRect(0,0,width,height);
  ctx.drawImage(collapseSurface,width*.47-radius,height*.42-radius,2*radius,2*radius);
}

const plates={};
const sources=['earth','disk','ejecta','dawn','gas','fluid'];
const tau=2*Math.PI;
function noise(i){const n=Math.sin(i*12.9898+78.233)*43758.5453;return n-Math.floor(n);}
function circle(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
function gradientBall(c,x,y,r,lit,dark){
  const g=c.createRadialGradient(x-.32*r,y-.38*r,r*.07,x,y,r);
  g.addColorStop(0,lit);g.addColorStop(1,dark);circle(c,x,y,r,g);
}
function coverPlate(img,t,x=.5,y=.5){
  const zoom=quiet.checked?1:1.04+.13*clamp(t);
  const k=Math.max(width/img.width,height/img.height)*zoom;
  ctx.drawImage(img,(width-img.width*k)*x,(height-img.height*k)*y,img.width*k,img.height*k);
}
function sky(id,t){
  const drift=quiet.checked?0:t;
  coverPlate(plates[id],drift,id==='disk'?.46:.50+.055*Math.sin(drift*2),.49);
  if(id==='disk'){
    // Dust follows tilted ellipses about the protostar; inner material moves faster.
    ctx.save();ctx.translate(width*.50,height*.45);ctx.rotate(-.27);
    const span=Math.min(width,height)*.79;
    for(let i=1;i<=180;i++){
      const radius=.12+.88*noise(i);
      const a=noise(i+200)*tau+drift*.75/Math.pow(radius,.7);
      const x=Math.cos(a)*radius*span, y=Math.sin(a)*radius*span*.22;
      circle(ctx,x,y,.6+1.5*noise(i+380),'rgba(255,214,156,'+(.18+.58*noise(i+510))+')');
    }
    ctx.restore();
  }else if(id==='earth'||id==='ejecta'||id==='dawn'){
    const count=id==='dawn'?52:35;
    for(let i=1;i<=count;i++){
      const depth=noise(i+82), a=noise(i+17)*tau;
      const travel=id==='ejecta'?1-.13*drift*depth:1+.08*drift*depth;
      const x=(.5+(noise(i+70)-.5)*travel)*width;
      const y=(.5+(noise(i+270)-.5)*travel)*height;
      if(id==='earth'){
        if(y>height*.30)continue;
        ctx.save();ctx.translate(x+drift*depth*17,y);ctx.rotate(a);
        ctx.beginPath();ctx.ellipse(0,0,1.8+depth*4,1+depth*2,.4,0,tau);
        ctx.fillStyle='#50404a';ctx.fill();ctx.restore();
      }else{
        const opacity=id==='dawn'?(.9-.8*ease(.1,1.1,t)):.5;
        circle(ctx,x,y,.45+1.2*depth,'rgba(250,220,197,'+opacity+')');
      }
    }
  }else if(id==='gas'){
    ctx.fillStyle='rgba(20,14,34,'+(.18+.54*clamp(t))+')';
    ctx.fillRect(0,0,width,height);
  }
}
function atomDraw(x,y,r,freed,index){
  const cloud=ctx.createRadialGradient(x,y,0,x,y,r);
  cloud.addColorStop(0,'rgba(168,222,255,.82)');cloud.addColorStop(.24,'rgba(112,173,228,.39)');
  cloud.addColorStop(1,'rgba(82,159,223,0)');
  ctx.save();ctx.globalAlpha*=1-freed;circle(ctx,x,y,r,cloud);ctx.restore();
  gradientBall(ctx,x,y,r*.115,'#ffe9b8','#a05d32');
  if(freed>.001){
    const a=noise(index+62)*tau;
    ctx.save();ctx.globalAlpha*=freed;
    circle(ctx,x+Math.cos(a)*r*(.3+freed*1.35),y+Math.sin(a)*r*(.3+freed*1.35),Math.max(1.7,r*.074),'#a6dcff');ctx.restore();
  }
}
function atoms(t){
  coverPlate(plates.fluid,t);
  ctx.fillStyle='rgba(25,18,44,.68)';ctx.fillRect(0,0,width,height);
  const freed=ease(.04,.93,t),span=Math.min(width,height);
  for(let i=1;i<=37;i++){
    const x=(.03+.94*noise(i+100))*width,y=(.09+.8*noise(i+603))*height;
    atomDraw(x,y,span*(.019+.041*noise(i+380)),freed,i);
  }
  // With more free electrons the representative photon scatters more often.
  const path=[];
  for(let i=0;i<8;i++){
    const x=width*(.13+.095*i),y=height*(.45+(noise(i+440)-.5)*.37*freed);
    path.push([x,y]);
    // Scattering vertices coincide with the represented free electrons.
    if(i>0 && i<7 && freed>0){
      ctx.save();ctx.globalAlpha*=freed;
      circle(ctx,x,y,Math.max(2.2,span*.005),'#a6dcff');ctx.restore();
    }
  }
  ctx.beginPath();path.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle='#ffda89';ctx.lineWidth=1.6;ctx.stroke();
  const along=clamp(t)*6.99, n=Math.floor(along), f=along-n;
  circle(ctx,path[n][0]*(1-f)+path[n+1][0]*f,path[n][1]*(1-f)+path[n+1][1]*f,4,'#fff2bb');
}
function nuclei(t){
  coverPlate(plates.fluid,t,.47,.45);
  const span=Math.min(width,height), separation=ease(.12,.89,t);
  for(let i=1;i<=72;i++){
    const size=.004+.012*noise(i+12),dx=(noise(i)-.5)*1.1,dy=(noise(i+60)-.5)*.97;
    const x=width*(.5+dx)+separation*span*.04*Math.sin(i),y=height*(.46+dy);
    gradientBall(ctx,x,y,span*size,'#ffe6ad','#9f573c');
  }
  const arms=[[-.8,-.4], [.72,-.55],[-.56,.68],[.65,.63]];
  arms.forEach(([x,y],i)=>{
    const spread=span*(.042+.24*separation),r=span*.047;
    gradientBall(ctx,width*.55+x*spread,height*.43+y*spread,r,i%2?'#b8d5f6':'#ffe6a4',i%2?'#4b506f':'#a35c36');
  });
}
function plasma(t){
  coverPlate(hotMedium,t);
  const spread=Math.min(width,height)*.031;
  for(let i=1;i<=63;i++){
    const x=width*noise(i+61),y=height*noise(i+35);
    const a=noise(i+971)*tau+t*1.35,split=ease(.14,.83,t);
    for(let j=0;j<3;j++){
      const angle=a+j*tau/3,r=spread*(.1+split*(.65+noise(i+j)));
      circle(ctx,x+r*Math.cos(angle),y+r*Math.sin(angle),1.2+noise(i)*1.6,['#f2cd88','#a3ccdd','#e9a1a1'][j]);
    }
  }
}
function shoreline(p){
  const cover=Math.max(width/1536,height/1024),wide=cover/fields[0].span;
  const riverX=fields[0].x*cover+(width-1536*cover)*.62, riverY=fields[0].y*cover+(height-1024*cover)*.18;
  const frame=ease(0,.27,ease(.035,.41,p));
  const travel=p<.04?p*p/.08:p-.02;
  const scale=wide*Math.pow((Math.hypot(width,height)/8)/wide,clamp(travel/.715));
  drawGround(scale,riverX+(width*.47-riverX)*frame,riverY+(height*.42-riverY)*frame);
}
const menu=document.querySelector('#chapters'), title=document.querySelector('#chapterTitle');
let current=-1;
function selectChapter(i){
  if(current===i)return;
  current=i;
  const chapter=chapters[i];menu.value=chapter.id;
  title.textContent=chapter.name;
  document.querySelector('#epoch').textContent=chapter.time;
  document.querySelector('#sheetTitle').textContent=chapter.name;
  document.querySelector('#sheetTime').textContent=chapter.time;
  document.querySelector('#sheetText').textContent=chapter.text;
  const ref=document.querySelector('#reference');ref.hidden=!chapter.source;
  if(chapter.source){ref.href=chapter.source;ref.textContent=chapter.source===cern?'CERN · Кварк-глюонная плазма':'NASA · Подробнее';}
  document.querySelector('#detail').hidden=chapter.id!=='hot';
}
function drawChapter(i,p){
  const ch=chapters[i],end=chapters[i+1]?.at??1,t=clamp((p-ch.at)/(end-ch.at));
  const lead=i>0 && i<9?.022:0;
  const travel=quiet.checked?.38:clamp((p-ch.at+lead)/(end-ch.at+lead));
  switch(ch.id){
    case 'shore':shoreline(quiet.checked?0:.40*ease(0,1,t));break;
    case 'atoms':atoms(t);break;
    case 'nuclei':nuclei(t);break;
    case 'hot':plasma(t);break;
    case 'flash':{
      if(quiet.checked){coverPlate(hotMedium,0);break;}
      const q=.728+t*(.957-.728);
      if(q<pointRelease)drawCollapse(q);
      else if(q<=revealFolds)drawFlash(q);
      else drawBurst(q);
      break;
    }
    case 'return':shoreline(quiet.checked?0:.735*(1-ease(0,1,t)));break;
    default:sky(ch.id,travel);
  }
}
// Blend complete rendered fields. The light pulse and the scientific overlays
// can use their own opacity without altering the neighbouring chapter.
const mix=document.createElement('canvas');
const veil=document.createElement('canvas');
veil.width=112;veil.height=68;
const veilCtx=veil.getContext('2d');
const veilData=veilCtx.createImageData(veil.width,veil.height);
const ranks=chapters.map((chapter,k)=>{
  // A soft continuous front follows diffuse structures in each time slice.
  const result=new Float32Array(veil.width*veil.height);
  for(let n=0;n<result.length;n++){
    const x=(n%veil.width)/veil.width,y=Math.floor(n/veil.width)/veil.height;
    result[n]=Math.max(.275,Math.min(.725,.50+.19*Math.sin(x*4.2+y*2.7+k)+.12*Math.cos(y*5.4-x*1.6)+.11*(x-y)));
  }
  return result;
});
function blendField(index,alpha){
  const rank=ranks[index];
  for(let n=0;n<rank.length;n++){
    veilData.data[4*n+3]=255*(1-ease(rank[n]-.27,rank[n]+.27,alpha));
  }
  veilCtx.putImageData(veilData,0,0);
  const c=mix.getContext('2d');c.save();c.globalCompositeOperation='destination-in';
  c.drawImage(veil,0,0,mix.width,mix.height);c.restore();
}
function render(){
  const p=position-Math.floor(position);
  const i=chapters.findLastIndex(c=>p>=c.at);
  selectChapter(i);
  slider.value=Math.round(p*2000);slider.setAttribute('aria-valuetext',chapters[i].name);
  if(!imagesReady||!width||!height)return;
  const chrome=quiet.checked?1:1-ease(.828,.85,p)*(1-ease(.946,.962,p));
  document.querySelector('main').style.setProperty('--chrome',chrome);
  drawChapter(i,p);
  const next=chapters[i+1];
  if(!next)return;
  const overlap=next.id==='flash'?.014:.022;
  const alpha=ease(next.at-overlap,next.at,p);
  if(alpha>0){
    if(mix.width!==canvas.width||mix.height!==canvas.height){mix.width=canvas.width;mix.height=canvas.height;}
    mix.getContext('2d').drawImage(canvas,0,0);
    drawChapter(i+1,p);
    ctx.save();
    if(i<8 && !quiet.checked)blendField(i,alpha);
    else ctx.globalAlpha=1-alpha;
    ctx.drawImage(mix,0,0,width,height);ctx.restore();
  }
}
stage.addEventListener('wheel',e=>{
  if(e.ctrlKey||!e.cancelable) return;
  e.preventDefault();
  const unit=e.deltaMode===1?16:e.deltaMode===2?height:1;
  move((Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*unit/cyclePixels);
},{passive:false});
let drag=null;
stage.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  stage.focus({preventScroll:true});stage.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,axis:null};
});
stage.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=drag.x-e.clientX, dy=drag.y-e.clientY;
  if(!drag.axis){if(Math.max(Math.abs(dx),Math.abs(dy))<3)return;drag.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';}
  move((drag.axis==='x'?dx:dy)/(Math.max(360,Math.min(width,height))*6.2));
  drag.x=e.clientX;drag.y=e.clientY;
});
stage.addEventListener('lostpointercapture',()=>{drag=null;});
stage.addEventListener('keydown',e=>{
  const direction={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
  if(direction){e.preventDefault();move(direction/150);}
});
function jump(i){
  position=Math.floor(position)+chapters[(i+chapters.length)%chapters.length].at;
  repaint();
}
chapters.forEach(ch=>menu.add(new Option(ch.name,ch.id)));
menu.onchange=()=>jump(chapters.findIndex(ch=>ch.id===menu.value));
document.querySelector('#next').onclick=()=>jump(current+1);
document.querySelector('#prev').onclick=()=>jump(current-1);
slider.oninput=()=>{position=Math.floor(position)+Number(slider.value)/2000;repaint();};
document.querySelector('#info').onclick=()=>sheet.showModal();
quiet.onchange=repaint;
preference.onchange=e=>{quiet.checked=e.matches;repaint();};
new ResizeObserver(size).observe(stage);
async function start(){
  const [photos,medium,contraction,sheets,skyImages]=await Promise.all([
    Promise.all(fields.map(field=>load(field.file))),load('../early.webp'),
    load('../contract.webp'),Promise.all(burstSources.map(load)),
    Promise.all(sources.map(id=>load('cosmos/'+id+'.webp')))
  ]);
  sources.forEach((id,i)=>plates[id]=skyImages[i]);
  levels=photos.map(prepareField);hotMedium=medium;collapseSurface=contraction;burstSheets=sheets;
  imagesReady=true;size();
}
start().catch(()=>{title.textContent='Не удалось загрузить сцену. Обнови страницу.';});

const micro=document.querySelector('#micro'),mc=document.querySelector('#microView').getContext('2d');
const microSteps=[
  ['Первые секунды · протоны и нейтроны','Кварки связаны внутри протонов и нейтронов. Положение трёх точек внутри контура условно.'],
  ['Около первых микросекунд · горячая плазма','При большем нагреве кварки и глюоны образуют общую среду. Следы такой среды изучают в столкновениях тяжёлых ионов.'],
  ['Ранее горячей стадии · гипотеза инфляции','Расстояния между метками быстро растут в модели инфляции. Сетка изображает расширение пространства сразу во всей области. Физический механизм инфляции остаётся открытым вопросом.']
];
function renderMicro(){
  const t=micro.value/100,idx=t<.36?0:t<.74?1:2;
  const [heading,description]=microSteps[idx];
  document.querySelector('#microTitle').textContent=heading;document.querySelector('#microText').textContent=description;
  micro.setAttribute('aria-valuetext',heading);mc.fillStyle='#191523';mc.fillRect(0,0,640,260);
  if(idx===2){
    const gap=26+95*(t-.74)/.26;
    mc.strokeStyle='#947e9e';mc.beginPath();
    for(let x=307%gap;x<650;x+=gap){mc.moveTo(x,0);mc.lineTo(x,260);}
    for(let y=123%gap;y<270;y+=gap){mc.moveTo(0,y);mc.lineTo(640,y);}
    mc.stroke();
    for(let x=307%gap;x<650;x+=gap)for(let y=123%gap;y<270;y+=gap)circle(mc,x,y,2.4,'#f1cd8c');
  }else{
    const split=ease(.18,.67,t);
    for(let i=0;i<12;i++){
      const x=76+(i%4)*156+(noise(i)-.5)*24, y=42+Math.floor(i/4)*83;
      mc.strokeStyle='rgba(175,163,193,'+(1-split)+')';mc.beginPath();mc.arc(x,y,25,0,tau);mc.stroke();
      for(let j=0;j<3;j++){
        const a=tau*j/3+i+t*4, r=11+split*(21+27*noise(i+j));
        circle(mc,x+Math.cos(a)*r,y+Math.sin(a)*r,5,['#e7c283','#9bcdd5','#d393ad'][j]);
      }
    }
  }
}
micro.oninput=renderMicro;renderMicro();
