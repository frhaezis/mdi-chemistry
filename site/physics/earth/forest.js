// Fixed world coordinates in metres. The near focal plane passes through the dew on the leaf.
// 'field' is the view width on this plane. At one depth objects scale exactly together.
const coastSpan=53400, endSpan=.024, stops=Math.log2(coastSpan/endSpan);
const fieldAt=d=>coastSpan/Math.pow(2,stops*d);
const atlas={};
const rig={
  crowns:[[0,0,627,625],[627,0,627,625],[0,625,627,629],[627,625,627,629]],
  arms:[[0,0,712,511],[712,0,824,511],[0,511,698,513],[698,511,838,513]],
  fans:[[0,0,742,500],[742,0,794,500],[0,500,731,524],[731,500,805,524]],
  spurs:[[0,0,766,490],[766,0,770,490],[0,490,760,534],[760,490,776,534]]
};
function forestAssets(){
 for(let kind in rig){
  atlas[kind]=rig[kind].map(([x,y,w,h])=>{
   const g=surface(w,h);g.drawImage(images[kind],x,y,w,h,0,0,w,h);
   // Clip each sprite to the point where it enters the parent.
   if(kind==='arms'||kind==='fans'){
    g.globalCompositeOperation='destination-in';
    const fade=g.createLinearGradient(w*.056,0,w*.086,0);
    fade.addColorStop(0,'transparent');fade.addColorStop(1,'#fff');
    g.fillStyle=fade;g.fillRect(0,0,w,h)
   }
   return g.canvas
  })
 }
}
function hillsideAssets(){
 // Stationary, irregular geographic borders. Moving the camera never changes these masks.
 // These soft edges span hundreds of pixels. Interpolate the alpha only;
 // keep all satellite and foliage detail at the original resolution.
 const w=188,h=124,mask=surface(w,h);
 const alpha=mask.createImageData(w,h);
 atlas.slope=[];
 for(let i=0;i<8;i++){
   const im=images[i<4?'hills':'woods'],g=surface(754,498);
   g.drawImage(im,768*(i%2)+7,512*((i>>1)%2)+7,754,498,0,0,754,498);
   for(let j=0;j<h;j++)for(let k=0;k<w;k++){
     const x=(2*k+1)/w-1,y=(2*j+1)/h-1,a=Math.atan2(y,x);
     const r=Math.hypot(x,y);
     const b=.065*Math.sin(5*a+i)+.046*Math.sin(9*a+i)+.04*Math.sin(21*a)+.02*Math.sin(8*x+29*y);
     const v=S(.985,.435,r+r*(1-r)*b*3);
     alpha.data[4*(j*w+k)+3]=255*v
   }
   mask.putImageData(alpha,0,0);
   g.globalCompositeOperation='destination-in';g.drawImage(mask.canvas,0,0,754,498);atlas.slope.push(g.canvas)
 }
}
// Circle-of-confusion buffers. Farther depth planes are sampled at a matching
// resolution before the focused objects are drawn at full device resolution.
// Allocate sub-resolution targets only for scene depths behind the focus plane.
// The intermediate blur is measured in screen space, independent of pixel density.
const lensBuffers=[];
function lens(){
 let index=0,base=null,lastR=0;
 function layer(radius){
  const n=index++;
  const width=screenCanvas.width,height=screenCanvas.height;
  const w=Math.min(width,Math.max(108,Math.round(1.65*W/(radius+.4))));
  const h=Math.round(w*height/width);
  const target=lensBuffers[n]??=surface(w,h);
  if(target.canvas.width!==w||target.canvas.height!==h){target.canvas.width=w;target.canvas.height=h}
  target.setTransform(1,0,0,1,0,0);target.clearRect(0,0,w,h);
  if(base)target.drawImage(base,0,0,w,h);
  target.setTransform(w/W,0,0,h/H,0,0);
  lastR=radius;base=target.canvas;return target
 }
 function soften(r){
  const w=base.width,h=base.height;
  const sigma=Math.sqrt(Math.max(0,lastR*lastR-r*r))*w/W;
  const g=lensBuffers[7+index]??=surface(w,h);
  if(g.canvas.width!==w||g.canvas.height!==h){g.canvas.width=w;g.canvas.height=h}
  g.clearRect(0,0,w,h);
  g.filter='blur('+(sigma*.73).toFixed(2)+'px)';
  g.drawImage(base,0,0);
  const ctx=base.getContext('2d');
  ctx.save();ctx.resetTransform();
  ctx.drawImage(g.canvas,0,0);ctx.restore()
 }
 return r=>{
   if(r*dpr<1.10){
     if(base){soften(0);out.drawImage(base,0,0,W,H)}
     base=null;return out
   }
   if(base&&lastR<r*1.19)return base.getContext('2d');
   if(base)soften(r);
   return layer(r)
 }
}
const pineScene=(()=>{
 let state=405268;
 const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const wild=[];
 // Fixed neighbouring crowns at different heights, leaving a gap for the large emergent tree.
 for(let ring=0;ring<3;ring++){
   const total=ring===0?7:ring===1?10:13;
   for(let i=0;i<total;i++){
    const a=TAU*(i+rnd()*.6)/total,r=14+ring*15+rnd()*12;
    wild.push([r*Math.cos(a)-3,r*Math.sin(a),8+rnd()*12,4+rnd()*31,Math.floor(rnd()*4),rnd()*1.50-.75])
   }
 }
 wild.sort((a,b)=>b[3]-a[3]);
 return wild
})();
function forest(d,originX,originY,full){
 const field=fieldAt(d);
 const scale=dz=>full/(field+dz);
 const focus={x:originX,y:originY};
 const coc=(start,r)=>W/1500*r*S(start,.045*start,field);
 const depth=lens();
 let ctx=depth(coc(48,18));
 function shifted(pt,x,y,z){return{x:pt.x+x*scale(z),y:pt.y+y*scale(z)}}
 const at=(x,y,z)=>shifted(focus,x,y,z);
 function stamp(im,p,length,z,angle=0,u=.5,v=.5,flip=1){
    const w=length*scale(z),h=w*im.height/im.width;
    if(w<.62)return;
    const margin=w+h;
    if(p.x<-margin||p.y<-margin||p.x>W+margin||p.y>H+margin)return;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(angle);
    if(flip<0)ctx.scale(1,-1);
    ctx.drawImage(im,-w*u,-h*v,w,h);
    ctx.restore()
 }
 const lengths=[14800,7200,3460,1670,813,405,189,90];
 for(let i=0;i<8;i++){
   const z=24+Math.min(14,(7-i)*3);
   if(field+z<lengths[i]*.121)continue;
   stamp(atlas.slope[i],focus,lengths[i],z);
 }
 if(field>6700)return;
 // Individual joints are passed to both child and parent. At any distance, even with
 // perspective foreshortening, the stem cannot slide away from its point of insertion.
 function limb(kind,n,tip,length,z,a,tx,ty,bx,by){
    const im=atlas[kind][n],c=Math.cos(a),s=Math.sin(a);
    const joint=(x,y)=>{
      const dx=(x-tx)*length/im.width,dy=(y-ty)*length/im.width;
      return shifted(tip,c*dx-s*dy,s*dx+c*dy,z)
    };
    return {base:joint(bx,by),joint,show:()=>stamp(im,tip,length,z,a,tx/im.width,ty/im.height)}
 }
 const stem=shifted(focus,-.063*.574,.063*(.627-.527)/1.5,0);
 const fan=limb('fans',0,stem,.426,.081,.072,603,113,51,288);
 const lateral=limb('arms',2,fan.base,1.64,.345,.36,570,114,41,238);
 const main=limb('arms',0,lateral.base,4.76,1.09,-.032,534,207,55,344);
 const crown=main.base;
 function connect(points,width,z){
   const r=width*scale(z);
   if(r<.45)return;
   const [q,...rest]=points;ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  if(width<.012){
   const parts=[];
   for(let j=1;j<points.length;j++){
    const a=points[j-1],b=points[j],s=Math.atan2(b.y-a.y,b.x-a.x);
    for(let i=0;i<16;i++){
      const n=(j-1)*16+i,t=i/16,rx=Math.sin(n*.27)*r*.082+Math.sin(n*.13)*r*.075;
      parts.push([mix(a.x,b.x,t),mix(a.y,b.y,t)+rx,Math.cos(s),Math.sin(s),r*(1.22-n*.0024+.086*Math.sin(n*.56)+.055*Math.cos(n*.93))])
    }
   }
   const edge=(q,delta)=>[q[0]-q[3]*delta*q[4],q[1]+q[2]*delta*q[4]];
   function band(a,b,col){
    ctx.fillStyle=col;ctx.beginPath();
    for(const entry of parts)ctx.lineTo(...edge(entry,a));
    for(let k=parts.length-1;k>=0;k--)ctx.lineTo(...edge(parts[k],b));
    ctx.closePath();ctx.fill()
   }
   band(-.5,.5,'#392417');band(-.46,.29,'#70502c');band(-.42,.10,'#775f28');band(-.41,-.24,'#ae934e');band(-.12,-.07,'#4e4021');
   for(let j=0;j<parts.length-3;j++){
    const a=parts[j],b=parts[j+2],h=.41*Math.sin(j*78.24);
    ctx.strokeStyle=j%3===0?'#ead18c91':'#33291080';ctx.lineWidth=r*(.05+.037*Math.sin(j*2.15));
    ctx.beginPath();ctx.moveTo(...edge(a,h));ctx.lineTo(...edge(b,h-.047));ctx.stroke()
   }
   ctx.restore();return
  }
   for(const [w,dy,col] of [[1.14,.14,'#291d11'],[1,0,'#614327'],[.47,-.25,'#967249'],[.17,-.41,'#b99966']]){
      ctx.lineWidth=w*r;ctx.strokeStyle=col;
      ctx.beginPath();ctx.moveTo(q.x,q.y+r*dy);
      for(const j of rest)ctx.lineTo(j.x,j.y+r*dy);
      ctx.stroke();
   }
   ctx.restore()
 }
 // Local forest floor and crowns in front of the ridge.
 for(const [x,y,w,z,n,a] of pineScene)stamp(atlas.crowns[n],at(x,y,z),w,z,a);
 if(field>950)return;
 ctx=depth(coc(22,16));
 stamp(atlas.crowns[1],at(-11,1,6),17,6,-.36);
 stamp(atlas.crowns[2],at(9,-9,4),16,4,.28);
 stamp(atlas.crowns[3],at(7.7,9,7),18,7,.16);
 stamp(atlas.crowns[0],crown,19,3.8,.07,.45,.465);
 ctx=depth(coc(12,14));
 // Upper crown. Every large branch starts at the same leader.
 const arm=(i,p,l,z,a,flip=1)=>stamp(atlas.arms[i],p,l,z,a,.075,[.675,.55,.466,.49][i],flip);
 for(const [i,len,z,a] of [[1,6.6,2.4,-1.96],[0,6.4,2.3,-1.16],[0,6.9,2.13,2.43],[3,7.36,2,1.34],[3,6.59,1.9,-2.89],[1,6.5,1.8,.51],[2,7.7,1.55,-.35]]){
  arm(i,crown,len,z,a)
 }
 if(field>260)return;
 ctx=depth(coc(4.5,12));
 main.show();
 arm(3,main.joint(315,278),2.92,.86,.37);
 arm(0,main.joint(404,242),2.55,.75,-.53);
 ctx=depth(coc(1.95,10));
 lateral.show();
 const fans=(n,p,len,z,a,flip=1)=>stamp(atlas.fans[n],p,len,z,a,.079,[.588,.52,.45,.457][n],flip);
 fans(1,lateral.joint(171,209),.84,.32,-1.13);
 fans(0,lateral.joint(244,214),.63,.297,.84);
 fans(2,lateral.joint(350,202),.80,.26,.09);
 fans(0,lateral.joint(421,144),.56,.226,-.59);
 fans(3,lateral.joint(527,121),.52,.207,.68);
 const fork=lateral.joint(498,125);
 connect([lateral.joint(398,156),lateral.joint(445,135),fork,lateral.joint(538,120),fan.base,fan.joint(96,299)],.0105,.2);
 fans(2,fork,.47,.168,-.39);
 ctx=depth(coc(.5,8));
 fans(1,fan.base,.39,.135,.99);
 fans(3,fan.base,.415,.12,-.69);
 connect([lateral.joint(399,156),lateral.joint(435,139),lateral.joint(469,132),fork,lateral.joint(535,119),fan.base,fan.joint(109,297)],.008,.19);
 fan.show();
 if(field>55)return;
 const sprout=(n,p,len,z,a,f=1)=>stamp(atlas.spurs[n],p,len,z,a,[.057,.074,.057,.032][n],[.57,.79,.725,.646][n],f);
 sprout(2,fan.joint(270,250),.106,.054,.98);
 sprout(1,fan.joint(334,225),.127,.049,-.37);
 sprout(0,fan.joint(362,214),.12,.046,.88);
 sprout(3,fan.joint(441,193),.10,.046,-.83);
 sprout(1,fan.joint(490,176),.113,.036,.86);
 sprout(0,fan.joint(528,152),.089,.031,-.89);
 sprout(2,fan.joint(530,153),.09,.029,.80);
 sprout(3,fan.joint(566,135),.087,.026,-.96);
 ctx=depth(coc(.15,4));
 connect([fan.joint(310,229),fan.joint(361,213),fan.joint(422,201),fan.joint(482,177),fan.joint(529,151),fan.joint(570,131),stem,shifted(stem,.006,-.0012,0)],.00135,.026);
 sprout(2,fan.joint(438,195),.051,.023,-1.03);
 sprout(3,fan.joint(510,162),.062,.021,1.56);
 sprout(1,stem,.070,.019,-.92);
 sprout(0,stem,.059,.014,1.00);
 ctx=depth(0);
 stamp(images.branch,focus,.063,0,0,.574,.527);
}
