// One reversible camera. As in forest(), a halving of the field doubles
// every object on the focal plane. The only detour is along the river.
const wheatTrail=(()=>{
 const active=()=>target?.id==='syria';
 const mapEnd=.34,turnIn=3.85,turnOut=8.38,slow=.80;
 const length=Math.log2(12000/.46)+slow*(turnOut-turnIn);
 // Integral of smoothstep. Ease into the bend, keep moving forward as we
 // follow the bank, then recover the ordinary one-stop-per-step descent.
 function ramp(x){return x<=0?0:x>=1?x-.5:x*x*x*(1-x*.5)}
 function fieldAt(d){
  return 12000*2**(-d+slow*(ramp(d-turnIn)-ramp(d-turnOut)))
 }
 const at=d=>1+d/length;
 const chapters=[
  [0,'Дейр-эз-Зор'],[at(3.43),'Мост через Евфрат'],[at(6.34),'Вниз по Евфрату'],
  [at(8.76),'Орошаемые поля'],[at(10.43),'Пшеничное поле'],[at(length-1.42),'Мягкая пшеница'],
  [2.46,'Флаговый лист']
 ];
 const fades=chapters.slice(1).map(([v])=>v);
 const onBridge=()=>p>=chapters[1][0]&&p<chapters[2][0];
 function title(){
  const name=chapters.findLast(([v])=>p>=v)[1];
  const action=auto?'Пауза':interrupted?'Продолжить':routeEnd()?'К растению':
   p>=chapters[4][0]?'К флаговому листу':target.action;
  return [name,action]
 }
 function fact(){
  if(onBridge())return 'Четыре пилона держали пять пролётов пешеходного моста. В каждом пилоне три стрельчатые арки. Здесь показан мост до обрушения в мае 2013 года.';
  if(p<chapters[2][0])return target.fact;
  if(p<chapters[4][0])return 'Вдоль Евфрата среди сухих земель тянется зелёная полоса. У Букраса речная вода по оросительным каналам доходит до посевов пшеницы.';
  return 'Перед нами мягкая пшеница (<i>Triticum aestivum</i>). Верхний лист под колосом называется флаговым. Сахара, которые образуются в нём при фотосинтезе, поступают в растущие зерновки.'
 }

 // Nested photographic details have fixed edges in the landscape. Only
 // the perimeter is feathered, so two bridges never dissolve into each other.
 function patch(image,inner,outer,round=false){
  const g=surface(image.width,image.height);
  g.drawImage(image,0,0);
  const mask=surface(224,160),a=mask.createImageData(224,160);
  for(let y=0;y<160;y++)for(let x=0;x<224;x++){
   const u=(x-111.5)/112,v=(y-79.5)/80,r=round?Math.hypot(u,v):(u**4+v**4)**.25;
   const edge=(round?.044:.017)*(Math.sin(x*.27+y*.11)+Math.sin(x*.09-y*.37));
   a.data[(y*224+x)*4+3]=255*S(outer,inner,r+edge)
  }
  mask.putImageData(a,0,0);
  g.globalCompositeOperation='destination-in';
  g.drawImage(mask.canvas,0,0,g.canvas.width,g.canvas.height);
  return g.canvas
 }
 // The lower parts of stems disappear among the surrounding leaves.
 function softenBase(g){
  const {width,height}=g.canvas;
  const fade=g.createLinearGradient(0,height*.54,0,height*.98);
  fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');
  g.globalCompositeOperation='destination-in';g.fillStyle=fade;
  g.fillRect(0,0,width,height);
  return g.canvas
 }
 async function prepare(load,files){
  await Promise.all(['syria-town','syria-crossing','syria-rows','syria-stalks','syria'].map(load));
  const keep=(id,im)=>{images[id]=im;files.add(id)};
  keep('syria-town',patch(images['syria-town'],.36,.96,true));
  keep('syria-bank',images['syria-crossing']);
  keep('syria-crossing',patch(images['syria-bank'],.67,.97));
  const rows=images['syria-rows'];
  keep('syria-plot',plot(rows));
  keep('syria-rows',patch(rows,.43,.91,true));
  const stalks=images['syria-stalks'],g=surface(stalks.width,stalks.height);
  g.drawImage(stalks,0,0);
  keep('syria-stalks',softenBase(g));
  keep('syria-plant',specimen(images.syria))
 }

 // Coordinates on the crossing photograph. The lens passes the near
 // tower, follows the channel around the trees and turns into the plot.
 const course=[
  [2.32,754,609],[3.77,687,596],[4.95,574,561],[5.53,648,552],
  [6.82,985,428],[7.92,1139,292],[8.46,1076,276],[9.43,881,260],
  [10.33,848,257],[11.68,846,256],[12.68,846,256]
 ];
 function aim(d){
  let j=0;
  while(j+2<course.length&&d>course[j+1][0])j++;
  const b=course[j],c=course[j+1],a=course[j-1]||b,e=course[j+2]||c;
  const dt=c[0]-b[0],t=clamp((d-b[0])/dt);
  const value=i=>mix(b[i],c[i],ease(t))+dt*t*(1-t)*(
   (1-t)*(c[i]-a[i])/(c[0]-a[0])-t*(e[i]-b[i])/(e[0]-b[0]));
  return [value(1),value(2)]
 }
 // One town pixel spans 1.5 m and each crossing pixel spans .44 m.
 // The town and the Landsat tile share the point under the bridge.
 function descent(d){
  const field=fieldAt(d),k=coastWidth()/field;
  const [u,v]=aim(d);
  const focusX=W*.5,focusY=H*(.5-.054*S(2,4,d)*(1-S(5,7,d)));
  out.save();
  out.translate(focusX,focusY);
  if(d<4.96){
   const angle=1.44;
   out.rotate(angle*S(.32,3.54,d));
   const last=regions.length-1;
   survey(last,regions[last]*k,0,0,1,mapId('syria',last));
   out.rotate(-angle)
  }
  const visibility=S(mapEnd,2.42,d);
  if(d>mapEnd&&d<6.92){
   const pixel=1.5*k;
   out.globalAlpha=visibility;
   out.drawImage(images['syria-town'],-748*pixel+(754-u)*.44*k,-522*pixel+(609-v)*.44*k,1536*pixel,1024*pixel);
   out.globalAlpha=1
  }
  if(d>mapEnd&&field>22){
   const pixel=.44*k;
   const draw=id=>out.drawImage(images[id],-u*pixel,-v*pixel,1586*pixel,992*pixel);
   if(d<6.92){
    out.globalAlpha=visibility;
    draw('syria-crossing')
   }
   // Once fully over the bridge we can see all the way up the river bend.
   if(d>5.91){
    out.globalAlpha=S(5.91,6.92,d);
    draw('syria-bank')
   }
   out.globalAlpha=1
  }
  out.restore();
  if(field<850)crop(field,focusX+(846-u)*.44*k,focusY+(256-v)*.44*k)
 }
 // The crop rows converge towards the far side of the field. Intermediate
 // texture is built once, then the small stand sits inside it at all scales.
 function plot(rows){
  const g=surface(1800,1020);
  g.fillStyle='#455016';g.fillRect(0,0,1800,1020);
  const strip=surface(1800,1020);
  // Overlap small patches so that the texture has no repeating grid seams.
  const tile=patch(rows,.67,.95);
  for(let n=-1;n<12;n++)for(let m=-1;m<16;m++){
   const shift=24*Math.sin(77*n+3*m);
   strip.drawImage(tile,124*m-76+shift,91*n-38+shift*.6,264,188)
  }
  g.globalAlpha=.78;g.drawImage(strip.canvas,0,0);g.globalAlpha=1;
  for(let i=-41;i<=41;i++){
   const x=900+i*22,dx=i*3;
   g.strokeStyle=i%4?'#13180022':'#29310a69';g.lineWidth=i%4?2:4;
   g.beginPath();g.moveTo(x-dx,0);g.lineTo(x+dx,1020);g.stroke()
  }
  return patch(g.canvas,.58,.96)
 }

 // Register the original flag leaf, its sheath and the ear together.
 // The outline is in pixels of the original 1672 by 941 photograph.
 function specimen(im){
  const g=surface(im.width,im.height+720);
  const body=new Path2D('M797 941 L798 806 L800 778 Q795 775 801 763 L802 602 Q784 591 778 555 Q759 543 751 501 Q738 475 730 427 Q747 452 756 467 Q746 406 744 356 L764 399 Q758 348 759 305 L771 330 L772 263 L783 282 L784 211 L798 238 L823 191 L830 226 L842 209 L840 240 L852 230 L847 290 L861 266 L854 331 L868 305 L861 375 L876 344 L866 420 L885 382 Q882 426 858 502 Q851 551 821 573 L818 603 L822 756 C857 659 923 570 996 521 C1116 441 1218 368 1388 285 C1278 353 1266 335 1156 482 C1071 577 997 622 874 721 L843 764 Q839 783 830 781 L834 941Z');
  g.save();g.clip(body);g.drawImage(im,0,0);g.restore();
  // Fine awns project beyond the solid spikelets, into the depth-blurred stand.
  for(let i=0;i<42;i++){
   const a=i/41,s=2*a-1;
   const x=818+44*s,y=242+231*s*s+Math.sin(i*12)*34;
   const tip=818+111*s+13*Math.cos(i*7);
   const top=25+95*s*s+44*Math.sin(i*83)**2;
   g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(mix(x,tip,.72),y*.56,tip,top);
   g.lineTo(x+3,y);g.closePath();g.fillStyle=i%3?'#e1bd6acd':'#92732dbb';g.fill()
  }
  // The stalk runs behind the nearer plants beyond the original frame.
  g.drawImage(im,797,848,36,93,797,940,36,721);
  return softenBase(g)
 }
 const tufts=(()=>{
  let seed=846;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const plants=[];
  for(let row=0;row<10;row++){
   for(let j=-9;j<=9;j++){
    const x=(j+rnd()*.7-.35)*.145;
    const y=(row-4.5)*.135+(rnd()-.5)*.116;
    const far=.80-row*.072+.08*rnd();
    const r=Math.hypot(x,y*1.4);
    if(r>1.3||r<.12||rnd()<.53)continue;
    plants.push([x,y,far,.34+.32*rnd(),(rnd()-.5)*.54,
     rnd()<.28?1:2,rnd()>.5,S(1.3,.22,r)])
   }
  }
  return plants
 })();
 function crop(field,x,y){
  const full=coastWidth(),k=full/field;
  const depth=lens();
  const blur=(f,r)=>Math.min(W,H)/760*r*S(f,f*.025,field);
  if(field>1.1){
   out.globalAlpha=S(850,610,field);
   out.drawImage(images['syria-plot'],x-67*k,y-35*k,134*k,70*k);
   out.globalAlpha=1
  }
  if(field>55)return;
  // As in the sequoia canopy, objects at distinct depths share a focal point,
  // but enlarge at different rates. Keep distant blades out of the near focus.
  let ctx=depth(blur(3.2,17));
  const scale=z=>full/(field+z);
  const origin=scale(4.2);
  ctx.globalAlpha=S(55,7,field);
  ctx.drawImage(images['syria-rows'],x-9*origin,y-6*origin,18*origin,12*origin);
  ctx.globalAlpha=1;
  if(field<21){
   const blades=images['syria-stalks'];
   function stamp(xm,ym,z,height,angle,kind,flip,density=1){
    const s=scale(z),w=s*height;
    if(w<1)return;
    const a=x+xm*s,b=y+ym*s;
    if(a+w<0||b+w<0||a-w>W||b-w>H)return;
    const left=[0,521,1058][kind],width=[515,535,478][kind];
    ctx.save();ctx.translate(a,b);ctx.rotate(angle);
    ctx.globalAlpha=density*S(21,3.8,field);
    if(flip)ctx.scale(-1,1);
    ctx.drawImage(blades,left,0,width,1024,-.5*w*width/1024,-w*.31,w*width/1024,w);
    ctx.restore()
   }
   ctx=depth(blur(2.1,10));
   for(const tuft of tufts)stamp(...tuft);
   ctx=depth(blur(1.2,8));
   stamp(-.147,-.028,.24,.525,.17,1,false);
   stamp(.121,-.07,.21,.384,.26,1,true);
   stamp(.007,-.048,.19,.345,-.15,1,false);
   ctx=depth(blur(.91,7));
   stamp(-.093,.025,.11,.345,-.16,2,true);
   stamp(.108,.052,.09,.38,.26,2,false);
   stamp(.017,.108,.07,.29,-.13,1,false)
  }
  ctx=depth(0);
  if(field<23){
   const t=S(.68,.119,field);
   const u=mix(910,1016,t),v=mix(472,552,t);
   const im=images['syria-plant'],z=k*.0002;
   ctx.globalAlpha=S(23,9,field);
   ctx.drawImage(im,x-u*z,y-v*z,im.width*z,im.height*z);
   ctx.globalAlpha=1
  }
 }
 return {active,prepare,descent,title,fact,length,mapEnd,fades,onBridge}
})();
