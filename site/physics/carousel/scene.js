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
const cyclePixels = 5200;
const clamp = x => Math.max(0, Math.min(1, x));
function ease(a,b,x) {const t=clamp((x-a)/(b-a)); return t*t*(3-2*t);}
function repaint() {
  if (!queued) {queued=true; requestAnimationFrame(() => {queued=false; render();});}
}
function move(delta) {position += delta; repaint();}
function size() {
  width=stage.clientWidth; height=stage.clientHeight;
  if (!width || !height) return;
  const density=Math.min(devicePixelRatio,1.8,1800/Math.max(1,width));
  canvas.width=Math.round(width*density); canvas.height=Math.round(height*density);
  ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
  repaint();
}
function load(src) {const img=new Image(); img.src=src; return img.decode().then(()=>img);}
let hotMedium, collapseSurface;
let burstSheets=[];
const burstSources=['burst-0.webp','burst-1.webp','burst-2.webp','burst-3.webp','burst-4.webp'];
// Each finer field is embedded at this anchor in its parent. Units are
// native macro pixels per image pixel, independent of the display dimensions.
const fields = [
  {file:'river.webp', span:2520, x:807, y:820},
  {file:'bank.webp', span:280, x:768, y:512},
  {file:'ripples.webp', span:35, x:768, y:512},
  {file:'bed.webp', span:5, x:768, y:512},
  {file:'grain.webp', span:1, x:659, y:422},
  {file:'quartz-surface.webp', span:1/12, x:768, y:528}
];
function drawGround(scale,fx,fy,coarsestOnly=false){
  const outerAlpha=ctx.globalAlpha;
  for(const [i,tile] of levels.entries()){
    if(coarsestOnly && i>0)break;
    const field=fields[i], k=scale*field.span;
    const dw=tile.width*k, dh=tile.height*k;
    // Mix resolution bands across the field of view, so a detail level can
    // recede into the surrounding sand without ever revealing a tile border.
    const blend=i===0?1:ease(.55,1.65,Math.min(dw/width,dh/height));
    if(!blend)break;
    ctx.globalAlpha=outerAlpha*blend;
    const left=fx-field.x*k, top=fy-field.y*k;
    const col0=Math.floor(-left/dw),col1=Math.ceil((width-left)/dw);
    const row0=Math.floor(-top/dh),row1=Math.ceil((height-top)/dh);
    for(let row=row0;row<row1;row++){
      for(let col=col0;col<col1;col++){
        // Alternating edge samples extend a texture across the overlap band.
        const flipX=Math.abs(col)%2,flipY=Math.abs(row)%2;
        const x=left+col*dw,y=top+row*dh;
        let sx=Math.max(0,-x/k), sy=Math.max(0,-y/k);
        const sw=Math.min(tile.width,(width-x)/k)-sx;
        const sh=Math.min(tile.height,(height-y)/k)-sy;
        if(sw<=0||sh<=0)continue;
        ctx.save();
        ctx.translate(x+(sx+(flipX?sw:0))*k,y+(sy+(flipY?sh:0))*k);
        ctx.scale(flipX?-1:1,flipY?-1:1);
        if(flipX)sx=tile.width-sx-sw;
        if(flipY)sy=tile.height-sy-sh;
        ctx.drawImage(tile,sx,sy,sw,sh,0,0,sw*k+.18,sh*k+.18);
        ctx.restore();
      }
    }
  }
  ctx.globalAlpha=outerAlpha;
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

function render(){
  const p=position-Math.floor(position);
  const grain=ease(.035,.41,p);
  // Ease away from the bank, then maintain a steady logarithmic zoom.
  const ramp=.04;
  const travel=p<ramp ? p*p/(2*ramp) : p-ramp/2;
  const approach=clamp(travel/(.735-ramp/2));
  const returnRiver=ease(.96,1,p);
  const label=p<.28||p>.977?'Река':p<.48?'Песчинка':p<.728?'Блик':p<pointRelease?'Сжатие света · метафора':'Большой взрыв';
  document.querySelector('#mark').textContent=label;
  document.querySelector('.dial').style.setProperty('--phase',(360*p)+'deg');
  slider.value=Math.round(p*1000);slider.setAttribute('aria-valuetext',label);
  if(!imagesReady||!width||!height)return;
  const cover=Math.max(width/1536,height/1024);
  const close=Math.min(cover*2.5,width*.60/330), wide=cover/fields[0].span;
  const riverX=807*cover+(width-1536*cover)*.50;
  const riverY=820*cover+(height-1024*cover)*.45;
  const fx=width*.47,fy=height*.42;
  const frame=ease(0,.27,grain);
  const reduced=quiet.checked;
  const early=reduced?ease(.64,.79,p):ease(.952,.957,p);
  const chromeFade=reduced?0:ease(.665,.715,p)*(1-early);
  document.querySelector('main').style.setProperty('--chrome',1-chromeFade);
  if(!reduced && p>=.728 && early<1){
    if(p<pointRelease)drawCollapse(p);
    else if(p<=revealFolds)drawFlash(p);
    else drawBurst(p);
  } else if(early<1){
    if(reduced){
      drawGround(wide,riverX,riverY,true);
      if(grain){ctx.globalAlpha=grain;drawGround(close,fx,fy);ctx.globalAlpha=1;}
    } else {
      // A single camera advances in log scale from the bank into the actual
      // highlight. The surface and the reflection share the same transform.
      const insideHighlight=Math.hypot(width,height)/3;
      const scale=wide*Math.pow(insideHighlight/wide,approach);
      drawGround(scale,riverX+(fx-riverX)*frame,riverY+(fy-riverY)*frame);
    }
  }
  if(early){
    ctx.globalAlpha=early;
    drawEarly();
    ctx.globalAlpha=1;
  }
  if(returnRiver){
    ctx.globalAlpha=returnRiver;drawGround(wide,riverX,riverY,true);ctx.globalAlpha=1;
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
  move((drag.axis==='x'?dx:dy)/(Math.max(360,Math.min(width,height))*1.65));
  drag.x=e.clientX;drag.y=e.clientY;
});
stage.addEventListener('lostpointercapture',()=>{drag=null;});
stage.addEventListener('keydown',e=>{
  const direction={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];
  if(direction){e.preventDefault();move(direction/48);}
});
document.querySelector('#next').onclick=()=>move(1/24);
document.querySelector('#prev').onclick=()=>move(-1/24);
slider.oninput=()=>{position=Math.floor(position)+Number(slider.value)/1000;repaint();};
document.querySelector('#info').onclick=()=>sheet.showModal();
quiet.onchange=repaint;
preference.onchange=e=>{quiet.checked=e.matches;repaint();};
new ResizeObserver(size).observe(stage);
Promise.all([
  Promise.all(fields.map(field=>load(field.file))),load('early.webp'),
  load('contract.webp'),Promise.all(burstSources.map(load))
]).then(([photos,medium,contraction,sheets])=>{
  levels=photos;hotMedium=medium;collapseSurface=contraction;burstSheets=sheets;
  imagesReady=true;size();
});
