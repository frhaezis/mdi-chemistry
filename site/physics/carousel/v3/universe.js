import {galaxies,inspectWeb} from './network.js';
// Registered macro plates and particle illustrations share the optical geometry of v2.
let ctx, width, height, levels = [], hotMedium, burstSheets = [];
const quiet = {checked:false};
const clamp = x => Math.max(0,Math.min(1,x));
function ease(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t);}
const fields = [
  {file:'../v2/river.webp', span:100, x:970, y:762},
  {file:'../v2/bank.webp', span:36, x:850, y:543},
  {file:'../v2/bed.webp', span:5.8, x:980, y:680},
  {file:'../grain.webp', span:1, x:659, y:422},
  {file:'../v2/quartz-surface.webp', span:.083, x:765, y:508}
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
  const point=Math.max(2.4,Math.min(width,height)*.0042)*(1+.23*Math.sin(phase*Math.PI*2)**2);
  const outer=Math.hypot(width,height)*1.5;
  const radius=outer*Math.pow(point/outer,ease(.728,.805,p));
  ctx.fillStyle='#090710';ctx.fillRect(0,0,width,height);
  const x=width*.47,y=height*.42;
  const light=ctx.createRadialGradient(x,y,0,x,y,radius);
  // The highlight at (765,508) is neutral white. Warm it within the contraction.
  const warm=ease(.728,.75,p),core='rgb('+(253+2*warm)+','+(253-4*warm)+','+(253-16*warm)+')';
  light.addColorStop(0,core);light.addColorStop(.82,core);
  light.addColorStop(.95,'#ffd392');light.addColorStop(1,'#090710');
  ctx.fillStyle=light;ctx.fillRect(0,0,width,height);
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

const assets = new Map();
let rerender = () => {};
function image(path) {
  if (!assets.has(path)) {
    const img = new Image();
    assets.set(path,null);
    img.onload = () => {assets.set(path,img);rerender();};
    img.onerror = () => {assets.delete(path);};
    img.src = path;
  }
  return assets.get(path);
}
function prepare(n, t) {
  if (n < 4 || n >= 12) {
    // At the river only the overview is needed. Finer photographs are
    // registered at the original glint, not crossfaded on top of the frame.
    for(let i=0;i<fields.length;i++){
      if (levels[i]) continue;
      const frame=image(fields[i].file);
      if(frame) levels[i]=prepareField(frame,i);
      else break;
    }
    return levels.length >= (n===0 || n>=12 ? 1 : fields.length);
  }
  if(n===5 && t>.57 && !quiet.checked){
    const q=.906+(t-.57)/.43*(.957-.906);
    const cursor=16+clamp((q-revealFolds)/(.957-revealFolds))*43;
    for(const frame of [Math.floor(cursor), Math.min(59,Math.floor(cursor)+1)]){
      const index=Math.floor(frame/12);
      burstSheets[index] ||= image('../burst-'+index+'.webp');
    }
    return !!burstSheets[Math.floor(cursor/12)] && !!burstSheets[Math.floor(Math.min(59,Math.floor(cursor)+1)/12)];
  }
  if(n===6 || (quiet.checked && n>=4 && n<=5)){
    hotMedium ||= image('../early.webp');
    return !!hotMedium;
  }
  const id={7:'fluid',8:'fluid',9:'gas',10:'dawn',11:'dawn'}[n];
  if(id){plates[id] ||= image('../v2/cosmos/'+id+'.webp');return !!plates[id];}
  return true;
}
function web(t) {
  const img=plates.dawn;
  const zoom=quiet.checked?1:1.04+.08*ease(0,.71,t);
  const k=Math.max(width/img.width,height/img.height)*zoom;
  const w=img.width*k,h=img.height*k;
  const bounds=[(width-w)*.5,(height-h)*.49,w,h];
  ctx.drawImage(img,...bounds);
  ctx.save();
  ctx.globalAlpha=quiet.checked?.85:.22+.7*ease(0,.65,t);
  ctx.drawImage(galaxies(img).layer,...bounds);
  ctx.restore();
}
export async function openWeb(){
  const plate=plates.dawn??new Image();
  if(!plate.src)plate.src='../v2/cosmos/dawn.webp';
  await plate.decode();
  inspectWeb(plate);
}
function frame(n,t) {
  if(n<4){
    const knots=[0,.12,.27,.46,.74];
    shoreline(quiet.checked?[0,.12,.27,.39][n]:knots[n]+(knots[n+1]-knots[n])*t);
  } else if(n===4){
    if(quiet.checked)coverPlate(hotMedium,0);else drawCollapse(.728+.137*t);
  } else if(n===5){
    if(quiet.checked)coverPlate(hotMedium,0);
    else if(t<=.57) drawFlash(.865+t/.57*(.906-.865));
    else drawBurst(.906+(t-.57)/.43*(.957-.906));
  } else if(n===6)plasma(1-t);
  else if(n===7)nuclei(1-t);
  else if(n===8)atoms(1-t);
  else if(n===9)sky('gas',1-t);
  else if(n===10)sky('dawn',1-t);
  else if(n===11)web(t);
  else shoreline(0);
}
const mixBuffer=document.createElement('canvas');
export function drawCosmos(canvas,position,reduced,notify){
  rerender=notify;
  quiet.checked=reduced;
  width=canvas.clientWidth; height=canvas.clientHeight;
  if(!width||!height)return;
  const n=Math.floor(position),t=position-n;
  if(!prepare(n,t))return;
  const dpr=Math.min(devicePixelRatio,1.6,1600/width);
  const w=Math.round(width*dpr),h=Math.round(height*dpr);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  ctx=canvas.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
  frame(n,t);
  const blend=quiet.checked&&n<4?ease(.4,1,t):n>=5&&n<12?ease(.71,1,t):0;
  if(blend&&prepare(n+1,0)){
    if(mixBuffer.width!==w||mixBuffer.height!==h){mixBuffer.width=w;mixBuffer.height=h;}
    const main=ctx;
    ctx=mixBuffer.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);frame(n+1,0);
    ctx=main;ctx.globalAlpha=blend;ctx.drawImage(mixBuffer,0,0,width,height);ctx.globalAlpha=1;
  }
}
