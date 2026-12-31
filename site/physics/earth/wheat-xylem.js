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
 function release(){batch=noise=texture=projection=null;cache.clear()}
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
   if(kind==='sheath')queue.push(surface);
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
 // Sample the height and pigmentation of a specimen once in object space.
 // Its local normal controls both transmitted light and wet specular glints.
 let noise;
 function N(x,y){
  const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
  const u=i&255,v=(i+1)&255,r=(j&255)<<8,s=((j+1)&255)<<8;
  return mix(mix(noise[u+r],noise[v+r],a),mix(noise[u+s],noise[v+s],a),b)
 }
 function relief(g,seed,shape,gain=1){
  if(!noise){
   const rnd=rng(521);
   noise=Float32Array.from({length:65536},()=>rnd()-.5)
  }
  const w=g.canvas.width,h=g.canvas.height,frame=g.createImageData(w,h),p=frame.data;
  const z=new Float32Array(w*h),random=rng(seed*53061+17);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const k=y*w+x,i=k*4,u=x+seed*79,v=y-seed*32;
   const a=N(u*.021,v*.021)+.56*N(u*.052,v*.056)+.27*N(u*.136,v*.13);
   const b=N(u*.319,v*.31)+.75*(random()-.5);
   z[k]=shape(p,i,x,y,a,b)+gain*(1.9*a+.54*b)
  }
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   const k=y*w+x,i=k*4;
   if(!p[i+3])continue;
   const dx=(z[k+1]-z[k-1])*.5,dy=(z[k+w]-z[k-w])*.5;
   const n=1/Math.sqrt(1+dx*dx+dy*dy);
   const diff=max(0,(dx*.36+dy*.70+.61)*n);
   const spec=max(0,(dx*.19+dy*.36+.913)*n);
   const spec4=spec*spec*spec*spec,spec12=spec4*spec4*spec4;
   const glint=spec12*spec12*spec12*spec12*94;
   const light=.56+.72*diff;
   p[i]=p[i]*light+glint;
   p[i+1]=p[i+1]*light+glint;
   p[i+2]=p[i+2]*light+1.18*glint
  }
  g.putImageData(frame,0,0)
 }
 function stone(index){
  return sprite('grain'+index,290,250,g=>{
   const rust=.56+.46*sin(index*3.1+2)**2;
   relief(g,index,(p,i,x,y,a,b)=>{
    const u=(x-145)/130,v=(y-125)/108;
    const d=Math.sqrt(u*u+v*v)+.18*a+.019*b+.17*u*v+.20*N(x*.009+index*11,y*.01);
    const body=S(.94,.85,d),wet=S(1.02,.92,d);
    const water=wet-body;
    const earth=(97-39*v+78*a+51*b)*rust;
    const film=water*(137+96*a+68*b);
    p[i]=earth*body+.48*film;
    p[i+1]=.698*earth*body+.69*film;
    p[i+2]=.44*earth*body+.76*film;
    p[i+3]=255*body+193*water;
    return 40*Math.sqrt(max(0,1.08-d*d))+11*a+3*b
   },1.3)
  })
 }
 function soil(g){
  slab(g,-900,-740,2100,1480,spot(g,420,-80,1160,'#5c735d','#393931','#302118','#151d15'));
  const r=rng(114);
  for(let i=0;i<420;i++){
   const x=r()*2100-900,y=r()*1480-740,w=38+170*r();
   g.drawImage(stone(i%9),x-w*.5,y-w*.5,w,w)
  }
  for(let j=0;j<4;j++){
   const p=new Path2D(),k=j<2?1:-1,y=k*(185+j%2*228);
   p.moveTo(1170,y);p.bezierCurveTo(820,y-k*134,890,y+k*216,358+j*60,y+k*143);
   g.lineCap='round';stroke(g,p,'#282314bc',60);stroke(g,p,'#9b955e',50);
   stroke(g,p,'#c7c781',36);stroke(g,p,'#8e9771',18)
  }
  // Diffuse the grains outside the focal plane before adding the near film.
  const blur=document.createElement('canvas');blur.width=330;blur.height=220;
  blur.getContext('2d').drawImage(g.canvas,0,0,330,220);
  g.drawImage(blur,-900,-740,2100,1480);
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
  for(let j=0;j<2200;j++){
   const x=1560*r()-300,y=r()*690-350;
   oval(g,x,y,r()*2.2,.6+r()*.77,'#fffada67',x)
  }
 }
 function rootHair(g){
  const fibre=sprite('hair',1760,520,c=>{
   const centre=Array.from({length:1760},(_,i)=>hair(max(326,i/2+270)));
   relief(c,403,(p,i,x,y,a,b)=>{
    const u=min(0,x/2-56),v=y/2-122-centre[x];
    const d=Math.sqrt(u*u+v*v)+2.4*a+.66*b;
    const w=52+3*sin(x*.02)+1.4*sin(x*.057);
    const rim=S(w-13,w,d),edge=S(4,0,Math.abs(w-3-d));
    const body=83+33*a+21*b-1.09*v+74*rim+95*edge;
    const internal=72*S(.52,.98,N(x*.027,y*.092)+.42*a+.38*b+.45);
    p[i]=body*1.16+internal;p[i+1]=body*1.12+internal;p[i+2]=body*.73+11;
    p[i+3]=245*S(w+3,w-1,d);
    return 31*Math.sqrt(max(0,1-d*d/(w*w)))+3*rim+4*edge+internal*.03
   },.83)
  });
  g.drawImage(fibre,270,-122,900,260)
 }
 function cell(index,kind){
  return sprite('cell'+index+kind,492,400,g=>{
   const green=kind==='green',sheath=kind==='sheath';
   const r=rng(31+581*index),offset=2*index;
   const power=green?2.45:3.74;
   relief(g,187+index,(p,i,x,y,a,b)=>{
    const u=(x-246)/221,v=(y-200)/183;
    const dx=u+.029*sin(v*5.2+offset)+.031*a;
    const dy=v+.039*sin(u*4-offset)+.029*a;
    const d=(Math.abs(dx)**power+Math.abs(dy)**power)**(1/power);
    const bend=(green?.057:.019)*cos(u*8+offset)*sin(11*v+3);
    const dist=d+bend+.005*b;
    const shell=S(.90,.99,dist)*S(1.037,1.006,dist);
    const lamina=S(.013,0,Math.abs(dist-.964));
    const inner=S(.019,0,Math.abs(dist-.901));
    const liquid=S(.907,.52,dist+.056*a+.038*b);
    const light=1-.39*dy-.14*dx;
    const cloud=1+.44*a+.26*b;
    const speck=95*S(.4,.96,a+b*.71);
    const h=(46+speck+12*(1-liquid))*light*cloud;
    const rim=(85*shell+80*lamina+39*inner)*cloud;
    p[i]=(green?.48:sheath?.76:1.34)*h+.92*rim;
    p[i+1]=(green?1.67:1.40)*h+rim+10*liquid;
    p[i+2]=(green?.42:.69)*h+.51*rim+29*liquid;
    p[i+3]=255*S(1.058,1.012,dist);
    return 29*Math.sqrt(max(0,1.035-dist*dist))+shell*8+lamina*3+inner*2+speck*.026
   },.99);
   const nucX=95+r()*287,nucY=index===0||r()>.5?310:90;
   for(let j=0;j<100;j++){
    const a=tau*r(),q=6.9+r()*12;
    const dx=cos(a),dy=sin(a);
    const k=(Math.abs(dx)**power+Math.abs(dy)**power)**(-1/power)*(.705+.18*r());
    const x=246+dx*221*k,y=200+dy*183*k;
    g.save();g.translate(x,y);g.rotate(a+PI/2);g.scale(1.41,.63);
    if(green||sheath&&j%3===0){
     oval(g,0,2,q*1.3,q*1.35,'#0e29147a');
     oval(g,0,0,q,q,spot(g,-q*.4,-q*.32,q*1.8,'#c9ee67','#5e9f15','#255708','#0c381e'));
     for(let k=-2;k<3;k++)oval(g,k*q*.31,0,1.25,q*.54,'#2f612f77')
    }else{
     oval(g,0,0,q*.61,q*.52,spot(g,-q*.2,-q*.2,q,'#e1cc91cc','#a68d44aa','#46290533'))
    }
    g.restore()
   }
   g.save();g.translate(nucX,nucY);g.rotate(r()*.7-.35);g.scale(1.1,.88);
   oval(g,0,0,43,43,spot(g,5,4,36,'#514035','#12091700'));
   oval(g,0,0,30,30,spot(g,-9,-10,47,'#d1a6a2','#845785','#46334d','#bda8a0'));
   oval(g,6,-5,9,10,'#3f154355');
   for(let i=0;i<216;i++){
    const k=r()*29,a=tau*r();oval(g,k*sin(a),k*cos(a),1.5,1.8,'#feeab838')
   }
   g.restore()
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
    const stagger=j=>h*(j+.16*sin(j*2.16+i)*min(1,Math.abs(j)));
    const y=base+stagger(j),height=stagger(j+1)-stagger(j);
    if(y-cy>view||cy-y-height>view)continue;
    const dy=blades?0:cortex(x);
    g.save();g.translate(x,y+dy);
    if(!blades)g.transform(1,(cortex(x+w)-dy)/w,0,1,0,0);
    g.drawImage(cell((i*3+j+8)%4,kind),-w*.048,-height*.042,w*1.096,height*1.084);
    if(x===1903){
     // Casparian bands seal the thin radial walls between endodermal cells.
     casparian(g)
    }
    g.restore()
   }
  }
 }

 function vesselWall(g,x,cy,side){
  const wall=sprite('wall',144,308,c=>{
   relief(c,42,(p,i,x,y,a,b)=>{
    const u=(x-72)/72,v=(y-154)/154;
    const pit=Math.abs(v)+.051*a+.012*b,ring=S(.49,.21,pit),hole=S(.26,.17,pit);
    const fibre=N(x*.45,y*.019);
    const dye=147+59*a+35*b+32*fibre-62*u*u+29*ring;
    p[i]=mix(dye*1.08,60+62*a,hole);
    p[i+1]=mix(dye*.86,104+69*a,hole);
    p[i+2]=mix(dye*.43,93+50*a,hole);
    p[i+3]=255;
    return 17*(1-u*u)+10*ring-22*hole+3.5*fibre+2*a
   },1.3)
  });
  g.save();g.translate(x,0);g.scale(side,1);
  for(let n=Math.floor(cy/88)-8;n<=cy/88+8;n++)g.drawImage(wall,-.7,n*88-44.3,41,88.6);
  g.restore()
 }
 // The same relief map wraps around a full turn of the lumen in both
 // the longitudinal section and the flight inside the vessel.
 let texture,projection,lastY,lastPitch;
 function surface(){
  if(!texture){
   const map=document.createElement('canvas');
   map.width=map.height=1024;
   const c=map.getContext('2d',{willReadFrequently:true});
   relief(c,19,(p,i,x,y,a,b)=>{
    const u=x/1024,turn=(4*y-x)/1024+.029*a+.008*b;
    const ridge=S(.158,.04,Math.abs(turn-Math.round(turn)));
    const px=u*22+.14*a,py=turn-.5+.013*a;
    const pit=Math.sqrt(((px-Math.round(px))*.28)**2+(py-Math.round(py))**2)+.018*a;
    const rim=S(.116,.059,pit),hole=S(.074,.042,pit);
    const fibre=N(x*.32+2*a,y*.021);
    const dye=69+52*a+23*b+17*fibre-33*hole;
    const amber=ridge*98+rim*68-hole*65;
    p[i]=dye*.76+amber;
    p[i+1]=dye+21+amber*.59;
    p[i+2]=dye+12+amber*.08;
    p[i+3]=255;
    return 24*ridge+6*rim-11*hole+5*a+2*fibre
   },1.3);
   texture=c.getImageData(0,0,1024,1024).data;
   // Feather the microscopic relief across both periodic seams.
   for(const stride of [4,4096])for(let n=0;n<1024;n++){
    const start=n*(4100-stride);
    for(let d=0;d<21;d++)for(let channel=0;channel<3;channel++){
     const a=start+stride*d+channel,b=start+stride*(1023-d)+channel;
     const avg=(texture[a]+texture[b])*.5,t=S(0,21,d);
     texture[a]=mix(avg,texture[a],t);texture[b]=mix(avg,texture[b],t)
    }
   }
  }
  return texture
 }
 // Perspective ray / cylinder intersection. Pitch zero is the orthographic
 // cut. At 90 degrees the eye is inside and looks up the water column.
 function cast(c,frame,cy,sn,cs,range){
  const {width:w,height:h,data:p}=frame,tex=surface();
  const inv=sn/96;
  for(let j=0;j<h;j++){
   const v=((j+.5)*2/h-1)*range,b=cs+v*sn*inv,d=-v*sn;
   for(let i=0;i<w;i++){
    const u=((i+.5)*2/w-1)*R,a=-u*inv;
    const A=a*a+b*b,B=a*u+b*d,C=u*u+d*d-R*R;
    const z=(-B-Math.sqrt(max(0,B*B-A*C)))/max(.0000001,A);
    const x=u+z*a,y=v*cs+z*(sn-v*cs*inv),Z=d+z*b;
    const U=(512+Math.atan2(x,-Z)*(1024/tau))&1023;
    const V=Math.floor((cy+y)*(1024/592))&1023;
    const k=4*(U+1024*V),o=4*(j*w+i);
    const fog=S(100,1140,-z)*sn;
    const light=(.53-.18*x/R-.56*Z/R*cs+.41*sn-.25*sn*S(180,720,-z))*(1-fog);
    p[o]=tex[k]*light+149*fog;
    p[o+1]=tex[k+1]*light+209*fog;
    p[o+2]=tex[k+2]*light+184*fog+9;
    p[o+3]=255
   }
  }
  c.putImageData(frame,0,0)
 }
 function longitudinal(g,cy){
  const side=sprite('section',540,1184,c=>cast(c,c.createImageData(540,1184),296,0,1,296));
  for(let n=Math.floor(cy/592)-2;n<=cy/592+1;n++){
   g.drawImage(side,-R,n*592-cy,2*R,592.5)
  }
 }
 function smallerVessels(g,y,x,dx){
  g.save();g.translate(x,0);g.scale(dx,.76);
  const mid=y/.76;
  vesselWall(g,-R,mid,-1);vesselWall(g,R,mid,1);
  g.translate(0,mid);longitudinal(g,mid);
  g.restore()
 }
 function lumen(g,cy,pitch,time){
  g.save();g.translate(X,cy);
  const sn=sin(pitch),cs=cos(pitch),inv=sn/96;
  if(!pitch)longitudinal(g,cy);
  else{
   const plane=sprite('projection',486,324,()=>{});
   const c=plane.getContext('2d');
   if(!projection||lastY!==cy||lastPitch!==pitch){
    if(!projection)projection=c.createImageData(486,324);
    cast(c,projection,cy,sn,cs,90);
    lastY=cy;lastPitch=pitch
   }
   g.drawImage(plane,-R,-90,2*R,180)
  }
  const r=rng(784);
  for(let i=0;i<320;i++){
   const a=tau*r()+.04*sin(time+i),radius=R*(.15+.81*r());
   const y=((r()*5100-time*(13+25*r())-cy+10200)%5100)-4410;
   const factor=1+1.6*r(),z=radius*cos(a),D=1-inv*(y*sn-z*cs);
   if(y>630||y<-1450||D<.44)continue;
   const u=radius*sin(a)/D,v=(y*cs+z*sn)/D;
   if(Math.abs(u)>R||Math.abs(v)>540)continue;
   const size=factor/D;
   oval(g,u,v,size,size,'#dcfff693')
  }
  g.restore()
 }
 function beadWater(g,x,y,s,a){
  const water=sprite('water',156,156,g=>{
   g.translate(78,78);g.scale(19,19);
   const c=1.3*sin(.91),h=1.3*cos(.91);
   oval(g,0,.1,4,4,spot(g,0,0,4,'#b0f5e866','#8af1ff39','#00cfff00'));
   bead(g,-c,h,.64,'#fffef7','#91c6db');
   bead(g,0,0,1.09,'#98e6f4','#346a87');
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
  g.translate(u,v);
  g.rotate(-.128*cos(t*4.65)*S(2.42,2.1,t)+.139*S(3.38,3.8,t));
  g.translate(-x*s,-y*s);
  g.scale(s,s);
  if(!pitch){
   const leafTone=y<leaf+732;
   slab(g,x-W/s,y-H/s,2*W/s,2*H/s,leafTone?'#314b13':'#57653a');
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
  // The microscope's focal plane passes through the tracked molecule.
  // Scatter only the periphery, keeping the centre optically sharp.
  const transform=g.getTransform();
  if(!transform.b&&!transform.c){
   const bokeh=sprite('defocus',220,220,()=>{});
   const c=bokeh.getContext('2d');
   const w=Math.min(220,Math.ceil(W/5)),h=Math.min(220,Math.ceil(H/5));
   c.save();
   c.clearRect(0,0,220,220);
   c.drawImage(g.canvas,transform.e,transform.f,transform.a*W,transform.d*H,0,0,w,h);
   c.scale(w/W,h/H);
   c.globalCompositeOperation='destination-in';
   slab(c,0,0,W,H,spot(c,u,v,Math.hypot(W,H)*.52,'#0000','#0000','#0002','#000a','#000f'));
   c.restore();
   g.drawImage(bokeh,0,0,w,h,0,0,W,H)
  }
  const radius=Math.hypot(W,H)*.56;
  slab(g,0,0,W,H,spot(g,u,v,radius,'#09130b00','#0c170a03','#090f0328','#040a0598'));
  const warmth=1-.86*sin(pitch);
  g.globalAlpha=warmth;
  g.globalCompositeOperation='screen';
  slab(g,0,0,W,H,spot(g,W*(.02+.11*sin(t*4)),0,radius,'#ffc34798','#f5cd543b','#ffd8950c','#eeb05100'));
  const flecks=rng(43);
  for(let i=0;i<38;i++){
   const x=(W*flecks()**1.8-55*sin(t*4)+13*sin(time*.27+i));
   const y=H*flecks()**1.6+37*cos(t*3+i)-4*cos(time*.7+i);
   const r=.021*min(W,H)*(.3+flecks());
   g.globalAlpha=warmth*(.08+.18*flecks())*S(.7,0,x/W+y/H);
   oval(g,x,y,r,r,spot(g,x,y,r,'#ffec6e','#fff98c99','#fffd9a00'))
  }
  g.globalCompositeOperation='source-over';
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
   g.globalAlpha=.1+.16*z;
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
