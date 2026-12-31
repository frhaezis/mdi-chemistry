// Particle-centred optics between the flag leaf (or bundle sheath) and the
// chloroplast. Coordinates are distances along an illustrative path, not time.
const wheatLeaf=(()=>{
 const tau=2*Math.PI;
 let skin,cell,pore,lipid;
 function release(){skin=cell=pore=lipid=null}
 function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 }
 function ramp(gradient,...colors){
  colors.forEach((v,i)=>gradient.addColorStop(i/(colors.length-1),v));
  return gradient
 }
 function ball(g,x,y,r,...colors){
  return ramp(g.createRadialGradient(x-.26*r,y-.38*r,.02*r,x,y,r),...colors)
 }
 function ellipse(g,x,y,w,h,fill,rot=0){
  g.beginPath();g.ellipse(x,y,w,h,rot,0,tau);g.fillStyle=fill;g.fill()
 }
 function grain(g,strength,seed){
  const {width:w,height:h}=g.canvas;
  const frame=g.getImageData(0,0,w,h),a=frame.data,rnd=random(seed);
  for(let i=0;i<a.length;i+=4){
   const f=(rnd()+rnd()-1)*strength;
   a[i]+=f;a[i+1]+=f;a[i+2]+=f
  }
  g.putImageData(frame,0,0)
 }
 function plate(w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas.getContext('2d',{willReadFrequently:true})
 }
 function molecule(g,x,y,r,water,angle,marked){
  g.save();g.translate(x,y);g.rotate(angle);
  const c=water?'#81eaf7':'#fff3b5';
  if(marked){
   const glow=g.createRadialGradient(0,0,r*.3,0,0,r*3.35);
   ellipse(g,0,0,r*3.35,r*3.35,ramp(glow,c+'b0',c+'35',c+'00'))
  }
  const sphere=(u,v,d,colors)=>ellipse(g,u,v,d,d,marked?ball(g,u,v,d,...colors):colors[1]);
  const oxygen=water?['#ffffff','#68e1fc','#1069a0','#80eaff']:['#fffbd6','#ffab80','#a23533','#ff996d'];
  if(water){
   for(const sign of [-1,1])sphere(sign*r*.95,r*.735,r*.54,['#fff','#e4ffff','#73a3ba','#cffaff']);
   sphere(0,0,r,oxygen)
  }else{
   if(marked){
    g.fillStyle='#ffefa5';
    for(const dy of [-.21,.1])g.fillRect(-1.5*r,dy*r,3*r,.14*r)
   }
   for(const sign of [-1,1])sphere(sign*1.56*r,0,r*.73,oxygen);
   sphere(0,0,r*.74,['#fffffe','#ffe6a2','#9d641f','#f4bd6d'])
  }
  g.restore()
 }
 // Long, undulating pavement cells run parallel to a file of stomata.
 function epidermis(){
  const g=plate(1600,1200),rnd=random(3785);
  g.fillStyle='#21432d';g.fillRect(0,0,1600,1200);
  for(let row=-1;row<=16;row++){
   const h=75,y=row*h-37.5;
   for(let x=-316*rnd();x<1600;){
    const w=260+rnd()*208,light=rnd();
    const line=new Path2D();
    for(let k=0;k<2;k++){
     for(let i=0;i<=42;i++){
      const n=k?42-i:i,u=x+w*n/42,v=y+h*k+5*Math.sin(u/7+row+k)+2*Math.cos(u/3);
      if(!k&&!i)line.moveTo(u,v);else line.lineTo(u,v)
     }
    }
    line.closePath();
    g.fillStyle=ramp(g.createLinearGradient(0,y,0,y+h),'#325838','#a8be76',light>.45?'#648d46':'#69975a','#537c46','#305431');
    g.fill(line);g.lineWidth=4;g.strokeStyle='#b8d88499';g.stroke(line);
    g.strokeStyle='#182a2baa';g.lineWidth=1.6;g.stroke(line);
    for(let i=0;i<32;i++){
     g.fillStyle=i%2?'#e7ff9830':'#19422135';
     g.fillRect(x+rnd()*w*.54,y+7+rnd()*61,w*rnd()*.46,.9+rnd())
    }
    x+=w
   }
  }
  // Small neighbouring complexes, with the central pore left for the moving pair.
  for(let row=-2;row<=2;row++)for(let j=-2;j<=2;j++){
   if(!row&&!j)continue;
   g.save();g.translate(800+j*425+(row%2)*134,600+row*300);
   guards(g,.8,0,false);g.restore()
  }
  grain(g,20,309);return g.canvas
 }
 function guards(g,a,time,details){
  const gap=4+22*a;
  for(const sign of [-1,1]){
   g.save();g.scale(1,sign);
   // Two subsidiary cells flank the narrow-waisted guard cells of a grass.
   const sub=new Path2D('M -156 22 Q -161 100 -90 113 C -34 124 48 118 101 111 Q 156 96 156 22 Q 53 -15 -156 22 Z');
   g.fillStyle=ramp(g.createLinearGradient(0,4,0,120),'#243725','#698742','#92b95d','#68954d','#376744');
   g.fill(sub);g.strokeStyle='#ccdf92';g.lineWidth=2;g.stroke(sub);
   for(let i=-4;i<5;i++){
    const x=i*27;
    ellipse(g,x,85+6*Math.cos(i),11,4,'#c7e68047',-.11*i)
   }
   g.save();g.translate(0,gap*.58);
   const kidney=new Path2D('M -152 0 C -155 63 -102 83 -65 51 Q -46 34 0 34 Q 47 34 65 51 C 102 83 155 63 152 0 Q 145 -33 117 -36 C 81 -42 82 -8 57 -4 Q 0 5 -57 -4 C -82 -8 -81 -42 -117 -36 Q -145 -33 -152 0');
   g.fillStyle=ramp(g.createLinearGradient(0,-29,0,72),'#365e38','#6da151','#bbd66e','#608832','#183f28');
   g.fill(kidney);g.strokeStyle='#dcf596a1';g.lineWidth=3;g.stroke(kidney);
   for(const x of [-111,111]){
    ellipse(g,x,13,39,45,ball(g,x,13,47,'#d7e78f','#98c454','#42744a','#214e37'));
    if(details)for(let i=0;i<10;i++){
     const angle=i*2.39;
     ellipse(g,x+27*Math.cos(angle),11+32*Math.sin(angle),7,4,'#356f39c9',angle);
    }
   }
   g.restore();
   if(details)for(let i=0;i<5;i++){
    const u=(time*.41+.217*i)%1;
    const x=(i%2?-1:1)*(83+8*i),y=56+35*(a>.5?1-u:u);
    ellipse(g,x,y,2,2,i%2?'#acf7ff':'#ffe6a2')
   }
   g.restore()
  }
 }
 function stomata(g,w,h,t,time,aperture){
  // The mesophyll is already visible through the slit. When the edges pass
  // outside the lens the underlying tissue stays in the same position.
  skin??=epidermis();
  const a=aperture;
  const scale=Math.min(w,h)/470*2**(-3.85+4.75*S(.16,1.56,t)+3.95*S(1.65,2.52,t));
  const angle=-.7+.66*S(.48,2.19,t);
  const focus=h*(.50-.075*S(.58,1.14,t));
  const gap=.01+22*a;
  g.save();g.translate(w*.5,focus);g.rotate(angle);g.scale(scale,scale);
  const far=(w+h)/scale;
  const hole=new Path2D();hole.ellipse(0,0,87,gap,0,0,tau);
  const mask=new Path2D();mask.rect(-far,-far,2*far,2*far);mask.addPath(hole);
  g.clip(mask,'evenodd');
  g.save();g.translate(-800,-600);
  g.fillStyle=g.createPattern(skin,'repeat');
  g.fillRect(800-far,600-far,2*far,2*far);g.restore();
  guards(g,a,time,true);
  for(const [width,c] of [[15,'#142d29a0'],[8,'#0e281dbb'],[3,'#071c18']]){
   g.strokeStyle=c;g.lineWidth=width;g.stroke(hole)
  }
  g.restore();
  // Atmospheric CO2 heads into the aperture, water vapour diffuses out.
  g.save();
  g.globalAlpha*=S(.47,.99,t)*S(2.42,1.87,t);
  for(let i=0;i<38;i++){
   const u=(i*.618+time*.13)%1;
   const water=i%3!==0;
   const k=water?u:1-u;
   const x=w*.5+(w*.49*Math.sin(i*42)*k+Math.cos(i)*31*Math.min(1,scale));
   const y=focus+Math.cos(i*13.9)*h*.55*k;
   g.save();g.globalAlpha*=.53*Math.sin(u*Math.PI)*a;
   molecule(g,x,y,Math.min(w,h)*.006,water,i+time*.65,false);g.restore()
  }
  g.restore()
 }
 // Lobed wheat mesophyll. Individual chloroplasts sit in a narrow peripheral
 // cytoplasmic layer around the central vacuole.
 function mesophyll(){
  const g=plate(900,900),rnd=random(42);
  g.translate(450,450);
  const boundary=new Path2D();
  for(let i=0;i<360;i++){
   const u=i*tau/360,r=361+36*Math.sin(7*u+.43)+14*Math.cos(4*u-.3)+4*Math.cos(u*11);
   const x=r*Math.cos(u),y=r*Math.sin(u);
   if(i)boundary.lineTo(x,y);else boundary.moveTo(x,y)
  }
  boundary.closePath();
  g.fillStyle=ball(g,0,0,390,'#b3dc89','#759e53','#234f3c','#173f34');g.fill(boundary);
  g.save();g.clip(boundary);
  for(let i=0;i<190;i++){
   const u=i*2.399,r=Math.sqrt(rnd())*354;
   const x=r*Math.cos(u),y=r*Math.sin(u);
   const s=13+rnd()*16;
   g.save();g.translate(x,y);g.rotate(1.5+u+rnd()*.6);
   ellipse(g,0,0,s*1.3,s*.77,ball(g,0,0,s*1.20,'#daf074','#8db535','#4f8d3c','#123c24'));
   for(let j=-3;j<=3;j++)ellipse(g,j*s*.26,-2,1.8,s*.44,'#2049265a',.1);
   g.restore()
  }
  g.restore();
  for(const [width,c] of [[32,'#597b4f'],[24,'#96b06d'],[15,'#d7df93'],[7,'#ebf3bd'],[3,'#ffffffaa']]){
   g.strokeStyle=c;g.lineWidth=width;g.stroke(boundary)
  }
  grain(g,13,704);
  return g.canvas
 }
 function tissue(g,w,h,t,time){
  cell??=mesophyll();
  const k=Math.max(w,h)/1120*2**(1.7*S(-.3,1.58,t));
  g.save();g.translate(w*.5,h*(.42+.18*S(0,1.35,t)));g.scale(k,k);
  g.fillStyle=ball(g,0,-184,835,'#add194','#537c50','#23523c','#001f24');
  g.fillRect(-1200,-1200,2400,2400);
  const disk=(x,y,r,a)=>{
   g.save();g.translate(x,y);g.rotate(a);g.drawImage(cell,-r,-r,r*2,r*2);g.restore()
  };
  disk(-75,330,385,.08);
  disk(-130,-501,414,.25);
  disk(512,46,325,-.3);disk(-585,-20,398,.55);
  for(let i=0;i<112;i++){
   const u=i*2.4,r=52+(i%17)*28;
   ellipse(g,r*Math.cos(u+time*.018),r*Math.sin(u+time*.018),1.2,1.2,'#ccffcf73')
  }
  g.restore()
 }
 // The section follows the wet cell wall down to the phospholipid bilayer.
 function wallTile(){
  const g=plate(980,350),rnd=random(191);
  g.fillStyle=ramp(g.createLinearGradient(0,0,0,350),'#79cbbf','#7bb499','#8a9b71','#536c55','#97b493','#4b8c81');
  g.fillRect(0,0,980,350);
  for(let i=0;i<165;i++){
   const x=rnd()*1410-280,y=365*rnd()-14,dx=95+230*rnd(),dy=(rnd()-.5)*122;
   const f=new Path2D();f.moveTo(x,y);
   f.bezierCurveTo(x+.34*dx,y+dy*.57+10,x+.71*dx,y+dy*.25-6,x+dx,y+dy);
   g.lineCap='round';
   const wide=i%4?.56:1.55;
   for(const [w,c] of [[8,'#143a3294'],[6,'#adbb77'],[3.5,'#ccdca4'],[1.4,'#efffd8']]){
    g.strokeStyle=c;g.lineWidth=w*wide;g.stroke(f)
   }
  }
  for(let i=0;i<660;i++){
   const x=rnd()*980,y=rnd()*350,d=rnd()*2.2;
   ellipse(g,x,y,d,d,i%3?'#14362840':'#ffce988a')
  }
  grain(g,23,9);return g.canvas
 }
 function bilayer(){
  const g=plate(840,180),rnd=random(180);
  g.fillStyle=ramp(g.createLinearGradient(0,12,0,168),'#0a6866','#163f50','#1d374d','#163f50','#0a6866');
  g.fillRect(0,14,840,152);
  for(const s of [-1,1]){
   g.save();g.translate(0,90);g.scale(1,s);
   for(let x=14;x<840;x+=28){
    const y=70+2*rnd();
    for(const dir of [-1,1]){
     g.beginPath();g.moveTo(x,y);
     const mx=x+dir*6;
     g.bezierCurveTo(mx,y-25,mx-6+rnd()*12,20,mx,4+rnd()*12);
     g.strokeStyle=dir===1?'#518b8f':'#699997';g.lineCap='round';g.lineWidth=7;g.stroke();
     g.strokeStyle='#c9ffd854';g.lineWidth=2;g.stroke()
    }
    ellipse(g,x,y,14,14,ball(g,x,y,14,'#dcfff4','#77d6ba','#3d9080','#184e52'))
   }
   g.restore()
  }
  return g.canvas
 }
 function section(g,w,h,t,time,water){
  pore??=wallTile();lipid??=bilayer();
  const k=Math.max(Math.min(w,h)/920,w/2150)*2**(1.38*S(1.5,2.52,t)-.81*S(2.9,3.54,t));
  const y=mix(385,578,S(.52,1.22,t))-221*S(1.25,1.92,t)-325*S(1.92,2.56,t)-306*S(2.56,3.36,t);
  const x=w*.5,cy=h*.43+y*k;
  const horizon=cy-496*k;
  g.save();g.translate(x,cy);g.scale(k,k);
  const r=w/(2*k)+40,base=h/k+1100;
  g.fillStyle=ramp(g.createLinearGradient(0,-570,0,780),'#65cbbb','#115868','#173e51','#022a3c');
  g.fillRect(-r,-496,r*2,base);
  const film=new Path2D();film.moveTo(-r,-498);
  for(let i=-r;i<=r+24;i+=12)film.lineTo(i,-500+6*Math.cos(time*.9+i*.021)+2*Math.sin(i*.05));
  film.lineTo(r,-450);film.lineTo(-r,-450);film.closePath();
  g.fillStyle=ramp(g.createLinearGradient(0,-504,0,-453),'#e1fff5','#85d6d3','#65b6ad');g.fill(film);
  for(let sx=-490-980*Math.ceil((r-490)/980);sx<r;sx+=980)g.drawImage(pore,sx,-456,980.4,350);
  for(let sx=-420-840*Math.ceil((r-420)/840);sx<r;sx+=840)g.drawImage(lipid,sx,-90,840.4,180);
  if(water){
   // A selected monomer shown in longitudinal section. Opposite orientations
   // of waters meet at the constriction; other molecules can move back out.
   for(const side of [-1,1]){
    g.save();g.scale(side,1);
    const channel=new Path2D('M 42 -113 C 68 -146 107 -117 99 -81 Q 127 -50 107 -12 C 122 42 94 102 89 112 Q 53 135 42 96 Q 15 23 14 0 Q 18 -59 42 -113Z');
    g.fillStyle='#192e62';g.fill(channel);
    for(let i=0;i<5;i++){
     const px=46+14*i,py=(i%2)*18-9;
     ellipse(g,px,py,22,101-i*3,ramp(g.createLinearGradient(px-22,0,px+22,0),'#3f5a9e','#a6c5f8','#7996d9','#354989'),.18*Math.cos(i*13))
    }
    g.restore()
   }
   for(let i=-5;i<=5;i++){
    const v=i*20+time*22%20;
    if(Math.abs(v+y)>27)molecule(g,Math.sin(v*.12)*3,v,7.3,true,Math.PI*S(-20,15,v),true)
   }
  }
  for(let i=0;i<115;i++){
   const px=Math.sin(i*53.61)*r+9*Math.sin(time+i),py=(i*167)%1105-525+11*Math.cos(time*.52+i);
   if(Math.abs(py)<110)continue;
   ellipse(g,px,py,2.7,2.7,'#befffb90')
  }
  g.restore();
  return {horizon,k,y}
 }
 function draw(g,w,h,t,time,water,aperture){
  // The pore at distance 0 opens into the mesophyll. Both journeys
  // approach the same cell from different intercellular spaces.
  const short=Math.min(w,h),cx=w*.5,cy=h*.43;
  if(t<2.6)tissue(g,w,h,t,time);
  let pose;
  if(t>.4&&t<4){
   g.save();g.globalAlpha*=S(.4,1.38,t);
   pose=section(g,w,h,t,time,water);g.restore()
  }
  if(!water&&t<.12)stomata(g,w,h,t+2.45,time,aperture);
  const radius=short*(water?.016:.014);
  const constrained=water&&pose?S(172,88,Math.abs(pose.y)):0;
  const offset=(1-constrained)*(1-S(-1.25,-.53,t)*S(.7,-.12,t));
  const amp=offset*short*.015;
  const x=cx+amp*(1.9*Math.sin(time*2.35)+Math.sin(time*4));
  const y=cy+amp*(Math.sin(time*1.1)+Math.cos(time*3.1));
  g.save();g.globalAlpha*=S(-2.12,-1.23,t)*S(3.83,3.31,t);
  molecule(g,x,y,mix(radius,pose?pose.k*8:0,constrained),water,
   mix(time*.63,Math.PI*S(20,-20,pose?.y||0),constrained),true);
  g.restore()
 }
 return {draw,release}
})();
