// Fixed illustrative sample, using brightness as a placement mask, not a measurement.
let sample;
export function galaxies(plate){
  if(sample)return sample;
  const w=plate.naturalWidth,h=plate.naturalHeight,layer=document.createElement('canvas');
  layer.width=w;layer.height=h;
  const paint=layer.getContext('2d');
  paint.drawImage(plate,0,0);
  const pixels=paint.getImageData(0,0,w,h).data;
  let seed=3814;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const points=[];
  for(let i=0;i<11600;i++){
    const x=random()*w,y=random()*h,index=4*(Math.floor(y)*w+Math.floor(x));
    const intensity=(pixels[index]+pixels[index+1]+pixels[index+2])/3;
    if(random()<.009+Math.min(.86,Math.max(0,(intensity-19)/111)**1.85)){
      points.push({x,y,r:.48+random()**3*1.1,angle:random()*Math.PI});
    }
  }
  paint.clearRect(0,0,w,h);
  for(const {x,y,r,angle} of points){
    const glow=paint.createRadialGradient(x,y,0,x,y,5*r);
    glow.addColorStop(0,'#ffb77dbb');glow.addColorStop(1,'#ffbb7700');
    paint.fillStyle=glow;paint.fillRect(x-5*r,y-5*r,10*r,10*r);
    paint.fillStyle='#ffedd5';paint.beginPath();paint.ellipse(x,y,r*1.35,r*.61,angle,0,2*Math.PI);paint.fill();
  }
  return sample={layer,points,w,h};
}

export function inspectWeb(plate,root){
  const {layer,points,w,h}=galaxies(plate);
  const dialog=root.getElementById('web-study');
  if(dialog.dataset.ready){dialog.showModal();return;}
  const canvas=dialog.querySelector('canvas'),radius=dialog.querySelector('input'),readout=dialog.querySelector('output');
  const g=canvas.getContext('2d');
  canvas.width=w*2;canvas.height=h*2;g.scale(2,2);
  const regions=[[523,193,'Узел'],[341,190,'Нить'],[437,314,'Пустота']];
  const buttons=dialog.querySelectorAll('[data-site]');
  let center=regions[0];
  function draw(){
    const r=+radius.value;
    g.drawImage(plate,0,0);g.fillStyle='#100c1e80';g.fillRect(0,0,w,h);g.drawImage(layer,0,0);
    const count=([a,b])=>points.filter(({x,y})=>Math.hypot(x-a,y-b)<=r).length;
    const [x,y,where]=center;
    g.fillStyle='#ffc36120';g.strokeStyle='#ffdd98';g.lineWidth=3;
    g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();g.stroke();
    for(const point of points){
      if(Math.hypot(point.x-x,point.y-y)>r)continue;
      g.beginPath();g.arc(point.x,point.y,2.4,0,Math.PI*2);
      g.fillStyle='#fffade';g.fill();
    }
    const selected=count(center);
    readout.textContent=where+' · '+selected+' из '+points.length+' галактик';
    canvas.setAttribute('aria-label',readout.textContent);
    radius.nextElementSibling.textContent=r+' усл. ед.';
    buttons.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(center===regions[i]));
      b.textContent=regions[i][2]+' · '+count(regions[i]);
    });
  }
  buttons.forEach((b,i)=>b.onclick=()=>{center=regions[i];draw();});
  radius.oninput=draw;
  function pick(e){
    const bounds=canvas.getBoundingClientRect();
    const bound=(x,max)=>Math.min(max-64,Math.max(64,x));
    center=[bound((e.clientX-bounds.left)/bounds.width*w,w),bound((e.clientY-bounds.top)/bounds.height*h,h),'Твой участок'];
    draw();
  }
  canvas.onpointerdown=e=>{if(e.isPrimary){canvas.setPointerCapture(e.pointerId);pick(e);}};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))pick(e);};
  dialog.dataset.ready='true';
  draw();dialog.showModal();
}
