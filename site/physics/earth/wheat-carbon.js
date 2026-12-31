// Seekable journey on one coordinate system. Stromal face above the membrane,
// lumen below. Distances and event durations expand at the molecular scale.
const wheatCarbon=(()=>{
 const tau=2*Math.PI, {sin,cos}=Math, clamp=x=>Math.max(0,Math.min(1,x));
 const mix=(a,b,k)=>a+(b-a)*k;
 function S(a,b,x){const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
 function between(a,b,u){return [mix(a[0],b[0],u),mix(a[1],b[1],u)]}
 function along(points,u){
  const k=clamp(u)*(points.length-1),i=Math.min(points.length-2,Math.floor(k));
  return between(points[i],points[i+1],k-i)
 }
 const aqua='#8cfff3',gold='#ffd47c',pink='#ff907c',frost='#ddfffb';
 const shells=new Map();
 function release(){shells.clear()}
 // Cache lit spheres for pigment complexes, lipids and particles.
 function sprite(c){
  if(shells.has(c))return shells.get(c);
  const el=document.createElement('canvas');el.width=el.height=112;
  const g=el.getContext('2d'),d=g.createRadialGradient(36,30,1,55,55,57);
  d.addColorStop(0,'#fff');d.addColorStop(.14,c);d.addColorStop(.46,c);
  d.addColorStop(1,c);
  g.fillStyle=d;g.beginPath();g.arc(56,56,55,0,tau);g.fill();
  g.globalCompositeOperation='source-atop';
  const shadow=g.createRadialGradient(37,34,2,57,57,56);
  shadow.addColorStop(0,'#ffffff00');shadow.addColorStop(.45,'#0e242728');
  shadow.addColorStop(.88,'#001424ae');shadow.addColorStop(1,'#dafff55f');
  g.fillStyle=shadow;g.fillRect(0,0,112,112);
  shells.set(c,el);return el
 }
 // A short seamless strip keeps both the thylakoid and the chloroplast
 // envelope crisp without tessellating hundreds of acyl tails every frame.
 function lipids(h,pitch){
  const key='lipids'+h;
  if(shells.has(key))return shells.get(key);
  const el=document.createElement('canvas'),len=pitch*25,half=h+pitch;
  el.width=len*3;el.height=half*6;
  const g=el.getContext('2d');g.scale(3,3);g.translate(0,half);g.lineCap='round';
  const d=g.createLinearGradient(0,-h,0,h);
  d.addColorStop(0,'#1c7663');d.addColorStop(.4,'#183347');d.addColorStop(.6,'#253044');d.addColorStop(1,'#163937');
  g.fillStyle=d;g.fillRect(0,-h,len,2*h);
  for(let i=-1;i<=25;i++){
   const x=(i+.5)*pitch,shift=1.6*sin(i*tau*4/25);
   for(const side of [-1,1]){
    for(const k of [-.18,.18]){
     const xx=x+k*pitch;
     g.beginPath();g.moveTo(xx,side*h+shift);g.lineTo(xx+2,side*h*.51);g.lineTo(xx-1,side*2);
     g.lineWidth=.19*pitch;g.strokeStyle=k>0?'#76ae95a0':'#67bba48c';g.stroke()
    }
    const r=pitch*.54;
    g.drawImage(sprite(side===1?'#439f89':'#6dc18f'),x-r,side*h+shift-r,2*r,2*r)
   }
  }
  shells.set(key,el);return el
 }
 // Out-of-focus protein clusters in the surrounding solvent.
 function solvent(){
  if(shells.has('solvent'))return shells.get('solvent');
  const el=document.createElement('canvas');el.width=570;el.height=352;
  const g=el.getContext('2d');
  for(let i=0;i<64;i++){
   const x=280+264*cos(i*67),y=176+169*sin(i*173),r=9+9*sin(i*3.47);
   const d=g.createRadialGradient(x,y,0,x,y,r*1.35);
   d.addColorStop(0,i%3?'#8dcc7e42':'#9ee19f32');d.addColorStop(1,'#78b38600');
   g.fillStyle=d;g.fillRect(x-2*r,y-2*r,4*r,4*r)
  }
  for(let i=0;i<1500;i++){
   g.fillStyle=i%3?'#c3ffc92a':'#d7f0ff28';
   g.fillRect(570*((i*.618034)%1),176*(1+sin(297*i)),.6+i%3*.45,.68+i%3*.41)
  }
  shells.set('solvent',el);return el
 }
 function draw(g,W,H,t,time,route,product){
  const water=route==='water',exported=product==='export';
  // The CO2 route enters from the stroma, skipping the light reactions.
  const approach=!water&&t<=1;
  const q=approach?4:t;
  const show=S(.68,.92,t);
  const up=S(3.52,4,q),late=S(6,6.99,q);
  const redox=[[0,37],[-4,-27],[54,-7],[149,-3],[224,-8],[233,37],[292,95],[391,77],[445,30],[450,-45],[504,-111],[573,-126],[620,-164]];
  const electron=along(redox,(q-2)/.96);
  const rub=[692,-525],grain=[1370,-487];
  const end=exported?[1512,-534]:[1250,-519];
  const start=[556,-524],carbon=[677,-518];
  const join=S(4.05,4.62,q);
  const cfin=exported?[1546,-531]:[1246,-529];
  const factor=approach?S(.03,1,t):S(.04,1,t);
  let cx=approach?rub[0]:mix(electron[0],737,S(2.94,3.4,q));
  let cy=approach?rub[1]:mix(electron[1]*.6+10,-53,S(2.91,3.5,q));
  cx=mix(cx,rub[0],up);cy=mix(cy,rub[1],up);
  cx+=68*S(4.53,5.04,q)+101*S(5.18,5.96,q);
  cx=mix(cx,end[0],late);cy=mix(cy,end[1],late);
  const zoom=(W>H?16:24)**(factor-1);
  // A portrait camera follows the foreground more closely than the landscape view.
  const aperture=1+.22*S(1.09,1.93,q)-.19*S(2,2.52,q)+.14*S(3.03,3.36,q)-.24*S(3.48,3.9,q)+.10*S(4,4.4,q)-.13*S(5.09,5.79,q)+.14*late;
  const sc=Math.min(W/547,H/581)*zoom*aperture;
  cx=mix(-225, cx,factor);cy=mix(210,cy,factor);
  const mx=W*.50,my=H*.461;
  const left=cx-mx/sc,right=cx+(W-mx)/sc,top=cy-my/sc,bottom=cy+(H-my)/sc;
  const labels=[];
  let local=false;
  function fade(a,fn){if(a<=0)return;g.save();g.globalAlpha*=Math.min(1,a);fn();g.restore()}
  function label(x,y,name,col=frost,sz=17,a=1){
   if(a<=.01)return;
   labels.push([mx+sc*(x-cx),my+sc*(y-cy),name,col,sz,a])
  }
  function ball(x,y,r,col,h=r,angle=0){
   if(!local&&(x+r+h<left||x-r-h>right||y+r+h<top||y-r-h>bottom))return;
   const source=sprite(col);
   if(angle){g.save();g.translate(x,y);g.rotate(angle);g.drawImage(source,-r,-h,2*r,2*h);g.restore()}
   else g.drawImage(source,x-r,y-h,r*2,h*2)
  }
  function oval(x,y,r,h,fill,angle=0){
   g.beginPath();g.ellipse(x,y,r,h,angle,0,tau);g.fillStyle=fill;g.fill()
  }
  function line(points,w,col){
   g.beginPath();for(const [x,y] of points)g.lineTo(x,y);
   g.lineWidth=w;g.strokeStyle=col;g.stroke()
  }
  function halo(x,y,r,color,alpha=.72){
   if(x+r<left||x-r>right||y+r<top||y-r>bottom)return;
   const d=g.createRadialGradient(x,y,0,x,y,r);d.addColorStop(0,color);d.addColorStop(1,color+'00');
   const old=g.globalAlpha;g.globalAlpha*=alpha;oval(x,y,r,r,d);g.globalAlpha=old
  }
  function gradient(y,h,...colors){
   const f=g.createLinearGradient(0,y,0,y+h);
   colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v));return f
  }
  function granum(x,y,n,w){
   for(let i=n-1;i>=0;i--){
    const v=y+360*i,l=w+94*sin(i*1.6);
    oval(x,v+118,l,221,'#00271e');
    oval(x,v+38,l,245,gradient(v-191,464,'#adc96e','#3c8d57','#104a32','#92bf62'));
    oval(x,v-63,l*.96,178,gradient(v-241,346,'#79b459','#174c35','#467f40'));
    for(let k=0;k<35;k++){
     const a=k*2.4,s=Math.sqrt((k+1)/37);
     oval(x+.88*l*s*cos(a),v-65+161*s*sin(a),65,23,'#94d94950')
    }
   }
  }
  function chloroplast(){
   // Double envelope around a cutaway with connected, stacked thylakoids.
   oval(0,175,6030,3020,gradient(-2800,6000,'#f1ff8a','#73ba46','#3b8529','#063923','#105c40'));
   oval(0,-94,5940,2680,gradient(-2800,5500,'#467632','#c8eb77','#417633','#d3f67c'));
   oval(0,-93,5860,2530,gradient(-2640,5070,'#0e4135','#487037','#b7dc61','#366d39','#0a422d'));
   oval(0,-80,5750,2420,gradient(-2500,4840,'#224435','#648d42','#659f50','#153f2a'));
   halo(-1188,-1695,3920,'#d7e35d',.25);
   for(let i=0;i<165;i++){
    const a=i*2.41,k=Math.sqrt(i/166);
    oval(5400*k*cos(a),2170*k*sin(a),14+i%16,12+i%14,'#deff966d')
   }
   for(let i=0;i<3;i++){
    const y=-432+495*i;
    line([[-4730,y+115],[-2430,y-330],[-950,y+210],[1740,y],[4560,y+219]],170,'#155338');
    line([[-4730,y+77],[-2430,y-368],[-950,y+172],[1740,y-38],[4560,y+181]],60,'#a8c454')
   }
   granum(-1760,-1220,4,805);granum(1620,-1380,4,790);
   granum(-3970,-592,5,1060);granum(-730,0,5,1232);
   granum(3510,-801,6,1090);granum(1655,831,3,736);
   ball(-2560,635,567,'#ece89f',375,-.24);
   for(let i=0;i<12;i++)ball(490+156*cos(8.5*i),-1390+141*sin(11*i),64+i*6,'#eed65e')
  }
  g.save();
  g.fillStyle=gradient(0,H,'#031320','#0f3934','#061522');g.fillRect(0,0,W,H);
  g.translate(mx,my);g.scale(sc,sc);g.translate(-cx,-cy);g.lineCap='round';g.lineJoin='round';
  halo(-2358,-2610,5200,'#98d771',.17);
  if(factor<.84)chloroplast();
  const inside=S(.29,.83,factor);
  if(inside){
   fade(inside,()=>{
    g.fillStyle=gradient(top,bottom-top,'#061b27','#103f3b','#0a302d','#041527');g.fillRect(left,top,right-left,bottom-top);
    halo(cx-(W/sc)*.2,top,(H/sc)*.96,'#8dc665',.22);
    const haze=solvent(),cover=Math.max(W/haze.width,H/haze.height)*1.32/sc;
    g.drawImage(haze,cx-.5*haze.width*cover-cx*.034/sc,
     cy-.5*haze.height*cover-cy*.048/sc,haze.width*cover,haze.height*cover);
    for(let j=0;j<90;j++){
     const x=mx*1.45*(sin(97*j)+1)-mx*.42+8*sin(time*.45+j)-cx*.015,
      y=my*(cos(j*89)+1)*1.31+5*cos(time*.7+j)-cy*.02;
     oval(left+x/sc,top+y/sc,(1+(j%8)*.76)/sc,(1+(j%8)*.76)/sc,j%4?'#b8ef9723':'#dcffe44d')
    }
   })
  }
  const molecular=S(.49,.85,factor);
  const visible=(x,y,r)=>x+r>=left&&x-r<=right&&y+r>=top&&y-r<=bottom;
  // Lipid heads and paired tails. The same bilayer primitive can be turned
  // through a quarter turn for the two membranes at the export site.
  function membrane(x0,x1,y,h,pitch){
   const image=lipids(h,pitch),span=image.width/3;
   for(let x=Math.floor(x0/span)*span;x<x1;x+=span){
    g.drawImage(image,x-.2,y-h-pitch,span+.4,2*(h+pitch))
   }
  }
  function complex(x,y,n,size,color,height=1){
   for(let i=0;i<n;i++){
    const a=i*2.4,k=1-i/n;
    ball(x+k*size*cos(a),y+k*size*sin(a)*height,size*(.4+.12*sin(2*i+1)),color,size*.57,i*.3)
   }
  }
  function ps(x,col,h){
   for(let i=-3;i<=3;i++)ball(x+13*i,2,14,col,h-6*Math.abs(i),.18*i);
   complex(x,-28,13,39,col,.55);complex(x,36,13,38,col,.55)
  }
  function hplus(x,y,r=8){
   halo(x,y,r*3.1,pink,.45);ball(x,y,r,pink)
  }
  function charge(x,y){
   halo(x,y,57,aqua,.44);halo(x,y,22,aqua);ball(x,y,8,aqua)
  }
  function waterMolecule(x,y,a){
   halo(x,y,52,aqua,.44);ball(x,y,13,'#68e1fc');
   for(let k of [-1,1])ball(x+16*cos(a+.91*k),y+16*sin(a+.91*k),8,'#ecffff')
  }
  function photon(x,when){
   const u=clamp((q-when)/.175);
   if(!u||u===1)return;
   const y=mix(-270,-41,u);
   const pts=[];
   for(let i=0;i<31;i++)pts.push([x-i*1.9+6*sin(i*.8),y-i*4.5]);
   line(pts,3,'#ffdb73b5');halo(x,y,73,gold);halo(x,-38,130,gold,u)
  }

  function thylakoid(){
   const lo=Math.floor(left/14)*14-28,hi=right+28;
   if(lo>hi)return;
   g.fillStyle=gradient(0,350,'#081a32','#173a4a','#175952','#0c3636');
   g.fillRect(lo,0,hi-lo,350);
   if(bottom>316)membrane(lo,hi,350,28,14);
   for(let i=0;i<38;i++){
    const x=-385+i*44+22*sin(time*.8+i*41),y=77+234*sin(i*31.7+time*.104)**2;
    hplus(x,y,3+i%4)
   }
   membrane(lo,hi,0,29,14);
   if(visible(0,0,200)){
    ps(-146,'#adc558',49);ps(0,'#5cbd6c',54);
    for(let i=0;i<2;i++)ball(-26+i*32,57,20,'#9bca85',24);
    const ox=S(.9,1.42,q),o2=S(1.48,1.95,q);
    for(let i=0;i<2;i++){
     const side=2*i-1;
     const x=side*mix(50,9,ox),y=mix(164+16*i,78,ox);
     fade(1-S(1.48,1.65,q),()=>waterMolecule(x,y,time*.6+i));
     for(let j=0;j<2;j++){
      const radius=o2*(85+j*68);
      fade(o2,()=>hplus(x+side*radius,y+radius*(.54+.25*sin(2*i+1))+7*cos(i*j+time)))
     }
     fade(o2,()=>ball(x+13*side*o2,y+54*o2,13,'#ff746d'))
    }
    const names=show*S(2.27,1.93,q);
    label(-1,125,'2 H₂O',frost,17,names*S(1.23,.99,q));
    label(42,122,'O₂',frost,18,names*o2);
    label(124,92,'H⁺',pink,18,names*o2);
    label(0,-95,'ФСII',frost,18,names);
    for(let i=0;i<4;i++)photon(0,1.04+.136*i);
    halo(-4,48,68,gold,S(1.1,1.49,q)*S(2,1.52,q));
    for(let i=0;i<4;i++)ball(12*cos(tau*i/4),45+9*sin(tau*i/4),8,'#e1a95f');
    ball(3,52,6,aqua)
   }
   if(visible(224,0,260)){
    ps(224,'#e58e62',43);
    const u=S(2.15,2.38,q),v=S(2.32,2.63,q);
    const x=mix(58,181,u);
    ball(x,1,16,gold,10,-.15);
    hplus(x,9+101*v,5);hplus(x+11,8+121*v,5);
    label(x,-49,'PQH₂',gold,16,S(2.04,2.19,q)*S(2.36,2.27,q));
    label(222,-94,'b₆f',frost,19,S(2,2.29,q)*S(2.86,2.65,q));
    const pc=along(redox,mix(5,8,clamp(((q-2)/.96*12-5)/3))/12);
    complex(pc[0],pc[1],6,13,'#63d6bf');
    label(pc[0],pc[1]+35,'ПЦ',aqua,16,S(2.35,2.46,q)*S(2.72,2.61,q))
   }
   if(visible(490,-55,218)){
    ps(450,'#4ab6b0',47);photon(450,2.49);
    complex(475,-58,9,29,'#80c8b7');
    const fd=along(redox,mix(10,11,clamp((q-2)/.96*12-10))/12);
    complex(fd[0],fd[1],8,15,'#cb9373');complex(588,-116,13,38,'#9f92db');
    const names=S(2.41,2.65,q)*S(3.49,3.09,q);
    label(451,95,'ФСI',frost,19,names);
    label(492,-151,'Фд',gold,16,names);label(580,-59,'ФНР',frost,16,names)
   }
   if(visible(780,-67,240)){
    const spin=time*2.15;
    for(let i=0;i<10;i++){
     const a=spin+tau*i/10;
     ball(780+33*sin(a),0,11,'#ebbc6a',37,.04*cos(a))
    }
    line([[745,-25],[718,-103],[725,-166],[765,-172]],8,'#a8cdc6');
    ball(781,-60,11,'#db9576',50,.06);
    for(let i=0;i<6;i++){
     const a=spin+i*tau/6;
     if(cos(a)<0)ball(780+43*sin(a),-130-15*cos(a),29,i%2?gold:'#dfa469',46,.25*sin(a))
    }
    ball(780,-124,24,'#df895c',48);
    for(let i=0;i<6;i++){
     const a=spin+i*tau/6;
     if(cos(a)>=0)ball(780+43*sin(a),-130-15*cos(a),29,i%2?gold:'#dfa469',46,.25*sin(a))
    }
    const path=[[732,198],[759,122],[773,53],[754,16],[759,-4],[791,-15],[814,-52],[853,-78]];
    for(let i=0;i<6;i++){
     const p=(time*.46+i/6)%1;
     const [x,y]=along(path,p);
     hplus(x+5*sin(9*p),y,7)
    }
    const a=S(2.96,3.24,q)*S(3.86,3.59,q);
    label(812,102,'H⁺',pink,19,a);label(815,-193,'АТФ-синтаза',gold,17,a*S(3.64,3.36,q))
   }
   if(water&&q>2&&q<3.1){
    const percent=clamp((q-2)/.96);
    for(let i=14;i>0;i--){
     const [x,y]=along(redox,percent-i*.008);
     oval(x,y,5-.23*i,5-.23*i,'#80ffefa3')
    }
    charge(...electron);
    label(electron[0]+22,electron[1]+21,'e⁻',aqua,19,S(2,2.1,q)*S(3,2.93,q))
   }
   const legend=show*S(3.7,3.45,q);
   if(water){
    label(cx-183,-100,'Строма','#aad6c2',15,legend*S(2.63,2.22,q));
    label(cx-183,129,'Люмен','#a3e4ed',15,legend*S(2.65,2.23,q))
   }
  }
  if(molecular&&bottom>-220&&top<470)fade(molecular*S(6.31,6,q),thylakoid);
  function carrier(x,y,kind,alpha){
   fade(alpha,()=>{
    const nad=kind==='НАДФН',col=nad?aqua:gold;
    halo(x,y,45,col,.42);
    // Compact carrier symbols, not atom-by-atom structural formulae.
    ball(x-7,y,13,col);
    if(nad){ball(x+9,y-4,9,col);ball(x+5,y+5,9,col)}
    else for(let j=0;j<3;j++)ball(x+4+j*9,y+3*cos(j*3),6,'#ffc079');
    label(x,y+(y<-629?31:-32),kind,col,17,alpha)
   })
  }
  function mark(x,y,r){
   halo(x,y,3.4*r,gold,.5);
   ball(x,y,r,gold)
  }
  function carbonDioxide(x,y,r,a){
   line([[x-r*1.9*cos(a),y-r*1.9*sin(a)],[x+r*1.9*cos(a),y+r*1.9*sin(a)]],r*.5,'#c0d2cf');
   for(let k of [-1,1])ball(x+k*r*1.9*cos(a),y+k*r*1.9*sin(a),r,'#fa8273');
   mark(x,y,r*1.1)
  }
  function chain(x,y,n,r,angle,marked=-1){
   for(let i=0;i<n;i++){
    const step=(i-(n-1)/2)*r*1.63;
    const h=(i%2-.5)*r*.58;
    const xx=x+step*cos(angle)-h*sin(angle),yy=y+step*sin(angle)+h*cos(angle);
    if(marked===i)mark(xx,yy,r*1.15);else ball(xx,yy,r,'#aec7d2')
   }
  }
  function rotor(){
   // Broken ring of large and small subunits around the selected active site.
   const scale=1-.29*S(4.59,5.17,q);
   g.save();g.translate(...rub);g.scale(scale,scale);local=true;
   for(let i=0;i<8;i++){
    const a=tau*i/8+.08*sin(time*.6),x=62*cos(a),y=51*sin(a);
    complex(x,y,13,36,i%2?'#29876f':'#409f8e');
    ball(40*cos(a),29*sin(a),21,i%2?'#9dcb6e':'#86bc85',15,a)
   }
   local=false;g.restore();
   label(692,-402,'Рубиско',frost,18,show*S(5.35,4.87,q))
  }
  function calvin(){
   const use=S(5.01,5.42,q),fixed=S(4.57,5,q);
   if(visible(...rub,215))rotor();
   const a=approach?S(.76,.97,t):S(3.64,4,t);
   // One possible fate of the labelled carbon in the triose pool.
   if(q<4.78){
    const [x,y]=between([start[0]-76*(1-a),start[1]],carbon,join);
    const o=S(4.77,4.54,q);
    fade(o*(approach?S(.62,.85,t):S(3.48,3.8,q)),()=>carbonDioxide(x,y,12,.32*sin(time*1.6)));
    label(x,y-46,'CO₂',gold,18,a*S(4.42,4.15,q));
    const [u,v]=between([852,-496],[710,-524],join);
    fade(o,()=>chain(u,v,5,11,.16));
    label(u,v-45,'РуБФ',frost,17,a*S(4.42,4.15,q))
   }
   const destA=[842,-587],destB=[842,-469];
   const p1=between(carbon,destA,fixed),p2=between([708,-517],destB,fixed);
   const carrierTime=S(3.56,3.99,q);
   const nad=between(between([620,-164],[622,-676],carrierTime),[835,-588],use);
   const at=between(between([780,-181],[797,-678],up),[835,-469],use);
   carrier(...nad,'НАДФН',(approach?a:S(2.9,3.03,q))*S(5.36,5.17,q));
   carrier(...at,'АТФ',(approach?a:S(3.37,3.52,q))*S(5.36,5.17,q));
   if(q<4.59)return;
   const rise=S(4.59,4.79,q),batch=S(5.34,5.68,q),reg=S(5.7,6.17,q);
   const netPos=between(p1,[982,-525],batch);
   const travel=S(6.03,6.98,q);
   const net=between(netPos,cfin,travel);
   if(q>6)endPoint();
   label(850,-531,'2 × 3-ФГК',frost,18,S(4.89,5,q)*S(5.34,5.16,q));
   // The starch branch condenses trioses from two net cycles. Follow only
   // the marked carbon as the carbohydrate is activated and incorporated.
   const sugar=exported?0:S(6.29,6.54,q);
   fade(rise*(1-sugar),()=>chain(...net,3,13,.22*cos(time),0));
   label(net[0],net[1]+55,'Триозофосфат',gold,17,S(5.47,5.79,q)*S(6.39,6.19,q));
   if(!exported&&q>6){
    const c=between([1155,-384],net,S(6.01,6.49,q));
    fade(S(6,6.18,q)*(1-sugar),()=>chain(...c,3,12,-.2));
    fade(sugar,()=>{
     const [x,y]=net;
     const r=mix(18,9,S(6.68,6.99,q));
     for(let i=0;i<6;i++){
      const a=i*tau/6;
      ball(x+r*cos(a),y+r*sin(a),r*.64,i===5?'#ff8b79':'#d6c6a9')
     }
     ball(x+1.93*r,y-r*.56,.6*r,'#e1c999');
     mark(x-r,y,r*.67);
     const adp=S(6.51,6.68,q)*S(6.94,6.77,q);
     fade(adp,()=>{ball(x-r,y-r*1.6,r*.73,gold);ball(x-r*1.84,y-r*2.35,r*.61,gold)});
     label(x-7,y+54,'Гексозофосфат',frost,16,sugar*S(6.61,6.5,q));
     label(x-7,y+54,'АДФ-глюкоза',gold,17,adp)
    })
   }
   if(q<6.35){
    // Six trioses per three CO2. Five C3 units (15 C) restore three C5
    // acceptors, leaving one net triose. Regeneration consumes extra ATP.
    for(let j=0;j<5;j++){
     const angle=mix(-1.32,1.31,j/4)-reg*1.1;
     const [x,y]=between(p2,[696+153*cos(angle),-514+133*sin(angle)],batch);
     fade((j===4?rise:batch)*S(6.17,5.98,q),()=>chain(x,y,3,11-batch*2,angle*.39))
    }
    label(763,-375,'5 из 6 → регенерация РуБФ',frost,16,batch*S(6.29,6,q));
    label(805,-665,'3 CO₂ + 3 РуБФ → 6 триоз',aqua,16,batch*S(6.19,5.99,q));
    for(let j=0;j<3;j++){
     const [x,y]=between([817,-583],[669,-577+j*56],reg);
     fade(S(6,6.18,q)*S(6.36,6.2,q),()=>chain(x,y,5,8,.1))
    }
   }
  }
  function endPoint(){
   const f=S(6,6.37,q),u=S(6.03,6.98,q);
   if(exported){
    const x=1262,y=-525;
    fade(f,()=>{
     const d=g.createLinearGradient(1240,y,1400,y);
     d.addColorStop(0,'#09283100');d.addColorStop(1,'#153146');
     g.fillStyle=d;g.fillRect(1240,top,right-1240,bottom-top);
     for(const m of [x,x+112]){
      g.save();g.translate(m,y);g.rotate(Math.PI/2);
      membrane(top-y,bottom-y+16,0,24,13);g.restore();
      g.fillStyle='#153939';g.fillRect(m-36,y-29,72,58);
      for(const s of [-1,1]){
       for(let j=0;j<4;j++)ball(m,y+s*(j*12+20),50-j*4,m===x?'#67c6b3':'#99b6d2',11,.09*s*(2-j))
      }
     }
     const v=S(6.22,6.83,q);
     const px=mix(1464,1145,v);
     ball(px,-513,9,'#d7a2eb');label(px,-476,'Pᵢ','#e7c2ff',16,S(6.19,6.34,q));
     label(x,-624,'ТФТ',aqua,17,S(6.26,6.5,q));
     label(1525,-414,'Цитозоль',frost,18,S(6.6,6.92,q))
    })
   }else{
    fade(f,()=>{
     const [x,y]=grain;
     const r=119+22*u;
     halo(x,y,210,gold,.33);
     ball(x,y,r,'#e5d896',r*.68,-.25);
     for(let i=1;i<=16;i++){
      g.beginPath();g.ellipse(x+25-i*1.5,y-2,r*i/17,r*.68*i/17,-.25,0,tau);
      g.strokeStyle=i%2?'#fffbdd70':'#5e452737';g.lineWidth=2;g.stroke()
     }
     for(let i=0;i<6;i++){
      const a=i/5*1.9+1.5;
      ball(x-12+r*.89*cos(a),y+r*.65*sin(a),11,'#f3d09e');
      if(i===2)for(let k=0;k<4;k++)ball(x-96-k*16,y+93+k*4,10,'#f2dea1')
     }
     label(x,y+117,'Крахмал',gold,19,S(6.44,6.78,q))
    })
   }
  }
  if(molecular&&top<-72)fade(molecular,calvin);
  if(t<.78){
   const f=S(0,.82,t);
   // Follow the same marker from the enclosing chloroplast down to the
   // subcellular scale. Its display size is exaggerated for readability.
   const x=cx+mix(-.21*W/sc,water?-50:-90,f);
   const y=cy+mix(-Math.min(H*.1/sc,1340),water?164:-12,f);
   const z=mix(1/sc,1,f);
   fade(S(.77,.56,t),()=>{
    g.translate(x,y);g.scale(z,z);local=true;
    if(water)waterMolecule(0,0,.8+sin(time));
    else carbonDioxide(0,0,10,cos(time));
    local=false
   })
  }
  g.restore();
  // Screen-space tags keep a comfortable size in a narrow portrait crop.
  g.save();g.textAlign='center';g.textBaseline='middle';
  const occupied=[];
  for(const [x,y,name,col,sz,a] of labels){
   if(y<H*(W<H?.19:.17)||y>H*(W<H?.70:.73)||a<.05)continue;
   const size=Math.round(Math.min(W/575,H/640,1.38)*sz);
   g.font='600 '+Math.max(12,size)+'px system-ui, sans-serif';
   const w=g.measureText(name).width*.5+4;
   if(x-w<8||x+w>W-8||occupied.some(([u,v,r])=>Math.abs(x-u)<w+r&&Math.abs(v-y)<Math.max(17,size*1.3)))continue;
   occupied.push([x,y,w]);
   g.globalAlpha=a;g.shadowColor='#031220';g.shadowBlur=6;
   g.strokeStyle='#021620a0';g.lineWidth=3;g.strokeText(name,x,y);
   g.fillStyle=col;g.fillText(name,x,y)
  }
  g.restore()
 }
 return {draw,release}
})();
