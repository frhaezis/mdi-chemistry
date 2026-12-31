// A longitudinal optical cut. The soil film, hair wall, endodermis and
// xylem share world coordinates, so reversing or scrubbing retraces the path.
const wheatXylem=(()=>{
 const {sin,cos,PI,max,min}=Math,tau=2*PI;
 const X=2350,R=135,leaf=-3168;
 const mix=(a,b,t)=>a+(b-a)*t;
 function S(a,b,x){const t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
 function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
 // Positions along the outer hair wall and between the cortical cells.
 const hair=x=>45*sin((x-300)*PI/420)*(1-S(900,1150,x))+48*S(1030,1160,x);
 const cortex=x=>14*sin((x-1160)*PI/380);
 const track=[
  [0,0,-12,.82],[.28,248,3,1.08],[.36,294,-30,1.53],[.44,375,-20,1.81],
  [.78,863,-83,1.49],[1,1160,0,1.63],[1.41,1700,-13,2.38],
  [1.52,1870,0,3.54],[1.63,1932,40,4.0],[1.74,1994,27,3.52],
  [1.86,2094,13,2.1],[2,2200,0,1.54],[2.16,X,-68,1.25],
  [2.28,X,-203,2.65],[2.47,X,-424,8],[2.65,X,-774,8],
  [3.05,X,-1820,8],[3.29,X,leaf+597,8],[3.46,X,leaf+282,1.84],
  [3.57,X,leaf+88,1.38],[3.69,2440,leaf,2.22],[3.79,2535,leaf,3.18],
  [4,2748,leaf+36,3.6]
 ];
 // Monotone cubic interpolation, with no overshoot at the turns.
 function pose(t){
  let j=0;
  while(j+2<track.length&&t>track[j+1][0])j++;
  const b=track[j],c=track[j+1],a=track[j-1]||b,d=track[j+2]||c;
  const dt=c[0]-b[0],u=(t-b[0])/dt;
  const avg=(v,w)=>v*w<=0?0:2*v*w/(v+w);
  function axis(i){
   const slope=(l,r)=>(r[i]-l[i])/(r[0]-l[0]);
   const v=slope(b,c),m=a===b?v:avg(slope(a,b),v),n=d===c?v:avg(v,slope(c,d));
   return mix(b[i],c[i],u*u*(3-2*u))+dt*u*(1-u)*(m*(1-u)-n*u)
  }
  const x=axis(1),y=axis(2);
  return [x,mix(mix(y,hair(x)-48,S(350,444,x)*S(1160,1110,x)),
                cortex(x),S(1160,1230,x)*S(1870,1790,x)),axis(3)]
 }
 function grad(g,...c){c.forEach((v,i)=>g.addColorStop(i/(c.length-1),v));return g}
 function spot(g,x,y,r,...c){return grad(g.createRadialGradient(x,y,0,x,y,r),...c)}
 function line(g,x,y,u,v,...c){return grad(g.createLinearGradient(x,y,u,v),...c)}
 function oval(g,x,y,w,h,paint,tilt=0){
  g.beginPath();g.ellipse(x,y,w,h,tilt,0,tau);g.fillStyle=paint;g.fill()
 }
 function bead(g,x,y,r,light,dark){
  oval(g,x,y,r,r,spot(g,x-r*.28,y-r*.44,1.58*r,'#fffff8',light,dark,'#152633'))
 }
 function slab(g,x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function stroke(g,path,color,width){g.lineWidth=width;g.strokeStyle=color;g.stroke(path)}
 function fill(g,path,color){g.fillStyle=color;g.fill(path)}
 const cache=new Map();
 function sprite(key,w,h,make){
  if(!cache.has(key)){
   const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
   make(canvas.getContext('2d'));cache.set(key,canvas)
  }
  return cache.get(key)
 }
 let batch;
 function release(){batch=null;cache.clear()}
 function bed(){
  return sprite('soil',2100,1480,g=>{g.translate(900,740);soil(g);rootHair(g)})
 }
 // Warm the next scales on idle frames. A direct seek draws the same
 // sprites on demand. A released itinerary cannot repopulate its cache.
 function warm(){
  if(batch)return;
  const queue=batch=[];
  for(let i=0;i<9;i++)queue.push(()=>stone(i));
  queue.push(bed);
  for(const kind of ['root','sheath','green']){
   for(let i=0;i<4;i++)queue.push(()=>cell(i,kind))
  }
  function next(){
   if(batch!==queue||!queue.length)return;
   queue.shift()();schedule()
  }
  function schedule(){
   if(window.requestIdleCallback)requestIdleCallback(next,{timeout:160});
   else setTimeout(next,80)
  }
  schedule()
 }
 // Warm mineral grains, fine pores and glints in the hydrated film.
 function stone(index){
  return sprite('grain'+index,290,250,g=>{
   const r=rng(8681+index),hue=index%3;
   const shade=['#79563e','#8f623b','#905443'][hue],warm=['#e3b781','#f3c58b','#cc9068'][hue];
   const p=new Path2D();
   for(let j=0;j<90;j++){
    const a=tau*j/90,k=.88+.063*sin(a*5+index)+.039*sin(a*9)+.04*r();
    p.lineTo(145+132*cos(a)*k,125+111*sin(a)*k)
   }
   p.closePath();
   stroke(g,p,'#15161699',33);stroke(g,p,'#5996a367',24);
   stroke(g,p,line(g,40,8,232,224,'#fff8c7c9','#62cfc984','#599fb888'),16);
   stroke(g,p,'#163843c4',10);
   fill(g,p,spot(g,105,24,204,warm,shade,'#351f20','#1e1c21'));
   g.clip(p);
   for(let i=0;i<1070;i++){
    const x=r()*290,y=r()*250,m=.5+Math.pow(r(),9)*6;
    oval(g,x,y,m,m*.62,i%2?'#180f1857':'#ffc59036',x)
   }
   stroke(g,p,line(g,30,30,90,160,'#ffeeb799','#2e120a68'),12)
  })
 }
 function soil(g){
  slab(g,-900,-740,2100,1480,spot(g,370,-80,1160,'#426f69','#2d3736','#201b1a','#151f21'));
  const r=rng(114);
  for(let i=0;i<370;i++){
   const x=r()*2100-900,y=r()*1480-740,f=r()*25;
   oval(g,x,y,f,f*.72,i%2?'#82533166':'#bc96654d',x)
  }
  for(let j=0;j<6;j++){
   const p=new Path2D(),k=j<3?1:-1,y=k*(112+j%3*235);
   p.moveTo(1170,y);p.bezierCurveTo(820,y-k*134,890,y+k*216,358+j*60,y+k*143);
   g.lineCap='round';stroke(g,p,'#a6986c',54);stroke(g,p,'#dad396',44);
   stroke(g,p,'#ede7b4',18)
  }
  for(let j=-4;j<=4;j++)for(let i=-5;i<6;i++){
   const x=177*i+35+r()*90,y=178*j-102+56*r();
   if(Math.abs(y)<126||x>320&&Math.abs(y-hair(x))<169)continue;
   g.save();g.translate(x,y);g.rotate(r()*2-1);
   const scale=.54+.62*r();g.scale(scale,scale);
   g.drawImage(stone((i+6)%9),-145,-125);g.restore()
  }
  g.drawImage(stone(2),-220,-311,450,360);
  g.drawImage(stone(4),-108,8,317,277);
  g.drawImage(stone(3),58,-248,297,253);
  g.drawImage(stone(5),138,12,344,202);
  for(let j=0;j<80;j++){
   const x=700*r()-295,y=r()*440-220;
   oval(g,x,y,r()*8,.6+r()*2,'#b3fff47a',x)
  }
 }
 function rootHair(g){
  const axis=new Path2D();axis.moveTo(327,hair(327));
  for(let x=330;x<=1160;x+=5)axis.lineTo(x,hair(x));
  g.lineCap='round';g.lineJoin='round';
  for(const [w,c] of [[121,'#1d2526aa'],[114,'#a68c61'],[110,'#f8e6ab'],[103,'#b3bf7b'],[94,'#e9ebac'],
    [89,'#a29750'],[84,'#65734a'],[81,'#e7eb8f'],[75,'#bdca72'],[66,'#627e50'],[57,'#3c6650']])stroke(g,axis,c,w);
  const r=rng(43);
  for(let i=0;i<470;i++){
   const x=323+846*r(),v=(r()-.5)*95;
   oval(g,x,hair(x)+v,1+r()*4,1+r(),i%3?'#fbf8b864':'#33502a77',-.38+v*.01)
  }
  for(let j=0;j<7;j++){
   const p=new Path2D(),off=-53+j*.96;
   for(let x=325;x<=1160;x+=4)p.lineTo(x,hair(x)+off+sin(x*.06+j)*.78);
   stroke(g,p,'#ffffdd92',.63)
  }
  bead(g,435,hair(435),22,'#b2b4a1','#58535e')
 }
 // Rounded cells. Walls are separated by a continuous water-filled apoplast.
 function cell(index,kind){
  return sprite('cell'+index+kind,748,600,g=>{
   g.scale(2,2);
   const r=rng(31+581*index),green=kind==='green',sheath=kind==='sheath';
   const wall=green?'#bcdf67':sheath?'#9cc66e':'#f1d59a';
   const inner=green?'#41883e':sheath?'#638951':'#b7a669';
   const boundary=new Path2D(),vac=new Path2D(),start=r()*tau;
   // A soft polygonal outline with subtle variation between neighbours.
   const edgePhase=r()*tau;
   for(let j=0;j<176;j++){
    const a=j*tau/176,dx=cos(a),dy=sin(a);
    const rho=(Math.abs(dx)**6+Math.abs(dy)**6)**(-1/6);
    const k=green?1+.047*cos(a*8+edgePhase):1+.018*cos(a*5+edgePhase);
    const x=187+dx*rho*170*k,y=150+dy*rho*134*k;
    boundary.lineTo(x,y);
    const d=.733+.04*cos(a*4+start)+.057*sin(a*3+edgePhase);
    vac.lineTo(mix(187,x,d),mix(150,y,d*.954))
   }
   boundary.closePath();vac.closePath();
   fill(g,boundary,spot(g,105,24,339,wall,inner,'#39503a','#1a3b33'));
   stroke(g,boundary,'#212a1e',24);
   stroke(g,boundary,line(g,73,4,126,287,'#fff1c1',wall,'#8e9255'),17);
   stroke(g,boundary,'#fff5ce',3);
   g.save();g.clip(boundary);
   stroke(g,boundary,'#38482a',39);stroke(g,boundary,'#eef5acb8',32);stroke(g,boundary,inner,21);
   for(let i=0;i<37;i++){
    const rad=.93*r(),a=start+tau*r(),path=new Path2D();
    for(let j=0;j<28;j++){
     const v=a+j*.067,dx=cos(v),dy=sin(v);
     const k=rad*(Math.abs(dx)**5+Math.abs(dy)**5)**(-.2)+.045*sin(i*.27+j*.32);
     path.lineTo(187+dx*152*k,150+dy*120*k)
    }
    stroke(g,path,i%4?'#ffe9b541':'#1f36165e',r()*1.7)
   }
   stroke(g,vac,'#2c483e77',13);stroke(g,vac,'#ffffd385',6);
   fill(g,vac,spot(g,171,162,165,green?'#277c64':'#627f6c',green?'#316748':'#4b6657','#264c40'));
   for(let i=0;i<587;i++){
    const x=r()*374,y=r()*300;
    oval(g,x,y,r()*2.9,r()*2.4,i%2?'#162b1c2b':'#fcffc936',x)
   }
   for(let i=0;i<38;i++){
    const a=r()*tau,dx=cos(a),dy=sin(a);
    const k=(Math.abs(dx)**5+Math.abs(dy)**5)**(-.2);
    const x=188+142*dx*k,y=148+104*dy*k,q=5+9*r();
    g.save();g.translate(x,y);g.rotate(a+PI/2);g.scale(1.48,.69);
    if(green||sheath&&i%3===0){
     bead(g,0,0,q,'#a4e147','#285429');
     for(let k=-2;k<3;k++)oval(g,k*q*.31,0,1.25,q*.54,'#2f612fad')
    }else{
     bead(g,0,0,q*.61,'#ffb770','#945824');
     oval(g,0,1,q*.52,q*.29,'#8440148a')
    }
    g.restore()
   }
   const x=63+r()*240,y=index===0||r()>.5?230:65;
   g.save();g.translate(x,y);g.rotate(r()*.76-.38);g.scale(1.15,.88);
   oval(g,2,6,36,36,spot(g,2,6,36,'#1f24259d','#12091700'));
   bead(g,0,0,23,green?'#aac8a4':'#cfa793','#564558');bead(g,6,-5,7,'#cd9588','#744a72');
   for(let i=0;i<88;i++){
    const k=r()*21,a=tau*r();
    oval(g,k*sin(a),k*cos(a),1,.8,'#feeab838')
   }
   g.restore();
   g.restore();stroke(g,boundary,'#ffefb2ab',2);
   for(let j=0;j<168;j++){
    const a=tau*r(),dx=cos(a),dy=sin(a),rho=(Math.abs(dx)**6+Math.abs(dy)**6)**(-1/6);
    const k=(green?1+.047*cos(a*8+edgePhase):1+.018*cos(a*5+edgePhase))+.12*(r()-.47);
    const x=187+dx*rho*170*k,y=150+dy*rho*134*k;
    oval(g,x,y,r()*2,r()*.95,j%2?'#fffbd181':'#5f502d66',Math.atan2(dx**5,-(dy**5)))
   }
   fill(g,boundary,spot(g,129,99,233,'#fcf5c20a','#36442800','#031d2b63'))
  })
 }
 function casparian(g){
  const band=sprite('strip',196,140,c=>{
   const r=rng(48);
   c.scale(2,2);
   const p=new Path2D('M26 27Q35 22 49 23Q68 25 73 32Q68 45 45 44Q31 42 26 27');
   stroke(c,p,'#64270c50',14);stroke(c,p,'#70321ab9',6);
   fill(c,p,line(c,43,23,43,45,'#9b521e','#ffad45','#ad4517'));
   for(let i=0;i<232;i++){
    const a=tau*r(),q=r(),x=49+24*q*cos(a),y=33+10*q*sin(a);
    oval(c,x,y,1+r()*2,.45+r()*.6,i%2?'#ffeb9159':'#7e170750',r())
   }
  });
  g.drawImage(band,26,-32,98,70)
 }
 function tissue(g,cy,cx,view){
  // Pairs of adjacent cell walls on the water route share the same seam.
  const blades=cy<leaf+732;
  const r=rng(32);
  const layout=blades?[920,1220,1450,1660,1850,2010,2175,2525,2680,2870,3067,3250]:
                      [1160,1270,1470,1680,1903,2055,2170,2525,2730,2930,3130,3350];
  const base=blades?leaf:0;
  for(let i=0;i<layout.length-1;i++){
   const x=layout[i],w=layout[i+1]-x;
   const kind=blades?(x>=2680||x<1850?'green':'sheath'):'root';
   const h=x===1903?119:138+r()*39;
   if(x>cx+view||x+w<cx-view)continue;
   for(let j=-6;j<=6;j++){
    const y=base+h*j;
    if(y-cy>view||cy-y-h>view)continue;
    const dy=blades?0:cortex(x);
    g.save();g.translate(x,y+dy);
    if(!blades)g.transform(1,(cortex(x+w)-dy)/w,0,1,0,0);
    g.drawImage(cell((i*3+j+8)%4,kind),1,2,w-2,h-4);
    if(x===1903){
     // Casparian bands seal the thin radial walls between endodermal cells.
     casparian(g)
    }
    g.restore()
   }
  }
 }

 const vesselWall=(g,x,cy,side)=>{
  g.save();g.translate(x,0);g.scale(side,1);
  slab(g,0,cy-600,39,1200,line(g,0,0,39,0,'#1c3032','#b37e40','#ffe3a2','#926537','#d69f52','#59381c'));
  for(let n=0;n<12;n++){
   slab(g,n*3,cy-600,1,1200,n%2?'#70442094':'#fff4bf54')
  }
  for(let j=Math.floor(cy/88)-7;j<cy/88+7;j++){
   const y=j*88;
   // Water crosses a pit membrane between secondary wall thickenings.
   oval(g,18,y,19,22,'#674425');
   oval(g,18,y,17,18,'#c79e62');
   slab(g,-1,y-9,43,17,line(g,-1,y-9,-1,y+8,'#2d3527','#8ac3b0','#365847'));
   slab(g,25,y-10,2,18,'#fef4bdc4')
  }
  g.restore()
 };
 function smallerVessels(g,y,x,dx){
  g.save();g.translate(x,0);g.scale(dx,.76);
  const mid=y/.76;
  slab(g,-R,mid-800,2*R,1600,line(g,-R,0,R,0,'#70512b','#326263','#64947e','#1f5156','#714522'));
  for(let j=Math.floor(mid/94)-9;j<mid/94+10;j++){
   const p=new Path2D();p.moveTo(-R,j*94-18);p.bezierCurveTo(-112,j*94+20,61,j*94-24,136,j*94+18);
   stroke(g,p,'#302a25ad',18);stroke(g,p,'#c38d4c',12);stroke(g,p,'#efd29a',7)
  }
  vesselWall(g,-R,mid,-1);vesselWall(g,R,mid,1);
  g.restore()
 }
 // Fly into one open vessel. The orthographic longitudinal section becomes
 // a perspective looking up its axis. Keep the same helical wall throughout.
 function lumen(g,cy,pitch,time){
  g.save();g.translate(X,cy);
  const sn=sin(pitch),cs=cos(pitch),f=96,inv=sn/f;
  const vanishing=-cs*f/max(.001,sn*sn);
  const view=new Path2D();view.rect(-R,-650,R*2,1300);g.clip(view);
  const side=line(g,-R,0,R,0,'#202d2a','#335c55','#48867e','#3b716f','#1a474f','#152a29');
  slab(g,-R,-650,2*R,1300,side);
  if(pitch>0){
   g.globalAlpha=S(.02,.85,pitch);
   slab(g,-R,-590,2*R,1180,spot(g,0,max(-96,vanishing),104,'#b3ffea','#336675','#0c3544','#071d31'));g.globalAlpha=1
  }
  function project(a,y,k=R){
   const z=k*cos(a),D=1-inv*(y*sn-z*cs);
   const perspective=1/max(.05,D);
   return [k*sin(a)*perspective,(y*cs+z*sn)*perspective,perspective]
  }
  const arc=Math.acos(-min(1,R*sn/max(1,f*cs)));
  const far=635+sn*990,front=656-(sn**.72)*458;
  // Longitudinal fibres appear as rays converging towards the light.
  for(let j=-38;j<=38;j++){
   const a=j*PI/38;
   if(Math.abs(a)>arc)continue;
   const [u,v]=project(a,-far),[x,y]=project(a,front);
   const p=new Path2D();p.moveTo(x,y);p.lineTo(u,v);
   stroke(g,p,j%2?'#16373852':'#c3ee9430',.7+j%3*.15)
  }
  // The secondary wall winds into the distance. Shading follows radius.
  const gap=148;
  const first=Math.floor((cy-far)/gap)-1,last=Math.ceil((cy+front)/gap);
  const lit=line(g,-R,0,R,0,'#92613b','#e2b364','#fff1a7','#b57037','#edc678');
  for(let j=first;j<=last;j++){
   const start=j*gap-cy;
   const alpha=(1-S(-far*.8,-far,start))*(1-S(front*.72,front,start));
   if(alpha<=.005)continue;
   g.globalAlpha=alpha;
   const ring=(r,w,paint)=>{
    const p=new Path2D(),n=pitch?44:23;
    // Curved edges of each ridge have independent projected thicknesses.
    for(let i=0;i<=n;i++){
     const a=arc*(2*i/n-1),[x,y]=project(a,start+gap*a/tau-w,r);
     p.lineTo(x,y)
    }
    for(let i=n;i>=0;i--){
     const a=arc*(2*i/n-1),[x,y]=project(a,start+gap*a/tau+w,R);
     p.lineTo(x,y)
    }
    p.closePath();fill(g,p,paint)
   };
   ring(R-12,13,'#0c202a9c');ring(R-10,10,'#92572b');ring(R-7,7,lit);ring(R-3,1.8,'#fff8c4cc');
   for(let k=-13;k<=13;k++){
    const a=PI*k/13;
    if(Math.abs(a)>arc)continue;
    const [x,y,r]=project(a,start+gap*(.54+a/tau));
    if(r<.155||r>2||Math.abs(x)>R+20||Math.abs(y)>(pitch?82:413))continue;
    const w=2+5*(cs*max(.1,cos(a))+sn),h=10;
    oval(g,x,y,w*r,h*r,'#cbce88ad',-a*sn);
    oval(g,x,y,(w-1.6)*r,(h-2)*r,'#174049cb',-a*sn);
    oval(g,x,y-2*r,w*r*.48,4.7*r,'#9bdbb64d',-a*sn)
   }
  }
  g.globalAlpha=1;
  if(pitch>.12){
   g.globalAlpha=S(.12,.95,pitch);
   slab(g,-R,-320,R*2,640,spot(g,0,vanishing,92,'#a6efec','#43c5ddb9','#41cede33','#4ebbe500'));g.globalAlpha=1
  }
  const r=rng(784);
  for(let i=0;i<200;i++){
   const a=tau*r()+.04*sin(time+i),radius=R*(.15+.81*r());
   const y=((r()*5100-time*(13+25*r())-cy+10200)%5100)-4410;
   const radiusFactor=1+1.6*r();
   if(y>front||y<-far)continue;
   const [u,v,k]=project(a,y,radius);
   if(k>2.2||Math.abs(u)>R||Math.abs(v)>540)continue;
   const size=k*radiusFactor;
   oval(g,u,v,size,size,'#c7ffffaa')
  }
  slab(g,-R,-625,2*R,1250,line(g,-R,0,R,0,'#11231faa','#1786a52e','#5cc6d621','#0f3d5775'));
  g.restore()
 }
 function beadWater(g,x,y,s,a){
  const water=sprite('water',156,156,g=>{
   g.translate(78,78);g.scale(19,19);
   const c=1.3*sin(.91),h=1.3*cos(.91);
   oval(g,0,.1,4,4,spot(g,0,0,4,'#57fbffcd','#53dcff79','#00cfff00'));
   bead(g,-c,h,.64,'#fffef7','#91c6db');
   bead(g,0,0,1.09,'#85fff7','#008ba7');
   bead(g,c,h,.64,'#f9ffff','#a3ccdd')
  });
  g.save();g.translate(x,y);g.rotate(a);g.drawImage(water,-4*s,-4*s,8*s,8*s);g.restore()
 }
 function draw(g,W,H,t,time){
  t=max(0,min(4,t));
  warm();
  const [x,y,scale]=pose(t);
  const fit=max(W/1200,H/840),s=fit*scale;
  const pitch=PI/2*S(2.47,2.77,t)*S(3.29,3.015,t);
  const lead=min(W,H)*.069;
  const swing=S(2,2.32,t)*S(3.69,3.46,t);
  const u=W*.5-lead*(1-swing)*cos(t*2.7),v=H*.49+lead*swing*(1-sin(pitch));
  const view=max(W,H)/s*.59+9;
  g.save();
  g.translate(u-x*s,v-y*s);
  g.scale(s,s);
  if(!pitch){
   const leafTone=y<leaf+732;
   slab(g,x-W/s,y-H/s,2*W/s,2*H/s,leafTone?'#173f3b':'#304c46');
   if(x-view<1200)g.drawImage(bed(),-900,-740);
   if(x+view>1160){
    tissue(g,y,x,view);
    if(y<leaf+570){if(x-view<2140)smallerVessels(g,y,2055,.46)}
    else if(x+view>2520)smallerVessels(g,y,2625,.54)
   }
   if(x+view>X-R-40){
    vesselWall(g,X-R,y,-1);vesselWall(g,X+R,y,1)
   }
  }
  if(x+view>X-R&&x-view<X+R)lumen(g,y,pitch,time);
  g.restore();
  g.save();
  // Tiny neighbouring molecules in focus near the selected track. Their
  // random motion is superimposed on the net flow through the tissue.
  const a=min(W,H),q=rng(150);
  for(let i=0;i<56;i++){
   const sign=i%2?1:-1,z=q();
   const drift=4*cos(i*19+time*2.6)+7*sin(i+time*.5);
   const p=(.05+q()*.66)*a*sign;
   const spread=.017+.1*S(1.95,2.18,t)*S(3.77,3.54,t);
   // A narrow moving band of neighbours follows the same intercellular cleft.
   const [px,py]=pose(max(0,min(4,t+p/(s*1100))));
   const dx=mix((px-x)*s,0,swing)+drift+(q()-.5)*a*(spread+swing*.54);
   const dy=mix((py-y)*s,p,swing)+drift+(q()-.5)*a*spread;
   g.globalAlpha=.13+.34*z;
   beadWater(g,u+dx,v+dy,(.003+z*.0047)*a,time*.54+i)
  }
  g.globalAlpha=1;
  const dx=sin(time*2.86)+.42*cos(time*6.45),dy=cos(time*3.13)+.52*sin(time*5.2);
  const h=min(.009*a,5);
  beadWater(g,u+h*dx,v+h*dy,max(9,a*.019),time*1.1+.4*dx);
  g.restore()
 }
 return {draw,release,warm}
})();
