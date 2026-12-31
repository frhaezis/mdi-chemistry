// The same optical axis passes between the two guard cells and on to
// the live mesophyll. The stomatal file is parallel to the flag leaf.
const wheatLeaf=(()=>{
 let surfaceTile;
 const {pow,sin,cos,min,max}=Math;
 function file(){
  if(surfaceTile)return surfaceTile;
  const g=surface(2048,1360),stoma=images['syria-stoma'];
  g.drawImage(images['syria-epidermis'],0,0);
  for(let i=-1;i<=1;i++)for(let j=-2;j<=2;j++){
   if(!i&&!j)continue;
   const x=1024+548*j+109*i,y=680+486*i;
   const width=394+31*sin(i+j*173);
   g.save();g.translate(x,y);
   g.scale(j%2?-1:1,i%2?-1:1);
   g.fillStyle='#19290c';g.beginPath();g.ellipse(0,0,111,24,0,0,2*Math.PI);g.fill();
   g.drawImage(stoma,-width/2,-width*.332,width,width*.664);g.restore()
  }
  return surfaceTile=g.canvas
 }
 function draw(g,w,h,t,time,aperture,field){
  const u=t+3.35,z=u*3.1;
  if(u<1.38)wheatTrail.descent(wheatTrail.length+nearSpan()+z);
  if(u<=.46)return;
  // The lens pulls focus first from the cuticle to the cell walls,
  // then through the gap. A darker, recessed plane remains underneath.
  const roll=mix(-.83,-.17,S(.96,2.4,u));
  const size=min(w*1.03,h*1.12);
  const zoom=size/2048*pow(2,2.7*(u-2.03)+2.71*S(2.42,3.35,u));
  const cx=w*.5,cy=h*mix(.5,.46,S(.5,1.56,u));
  const plate=file(),tile=zoom*5.25;
  if(u<3.12){
   g.save();
   g.translate(cx,cy);g.rotate(roll);
   g.globalAlpha=S(.46,1.4,u);
   const patch=g.createPattern(plate,'repeat');
   g.scale(tile,tile);g.translate(-1024,-680);
   const r=(w+h)/tile;
   g.fillStyle=patch;g.fillRect(1024-r,680-r,2*r,2*r);
   g.restore()
  }
  if(u<1.38)return;
  const gap=86*aperture;
  g.save();
  g.translate(cx,cy);g.rotate(roll);g.scale(zoom,zoom);
  // Branches of a grass guard cell swell at the ends. Their thick
  // middle segments move apart while the subsidiary cells stay put.
  const stoma=images['syria-stoma'];
  const layer=S(1.38,1.6,u);
  g.globalAlpha=layer;
  g.save();
  g.beginPath();g.ellipse(0,0,469,max(.2,gap*1.09),0,0,2*Math.PI);g.clip();
  const hole=g.createRadialGradient(0,0,0,0,0,446);
  hole.addColorStop(0,'#1c2a15');hole.addColorStop(1,'#0a1304');
  g.fillStyle=hole;g.fillRect(-470,-122,940,244);
  if(field){
   g.rotate(-roll);g.scale(1/zoom,1/zoom);
   g.globalAlpha=S(2.19,3.04,u)*.91+.09;
   const scale=mix(.64,1,S(2.15,2.88,u));
   g.drawImage(field,-cx*scale,-cy*scale,w*scale,h*scale);
  }
  g.restore();
  if(aperture>.999)g.drawImage(stoma,-1024,-680);
  else for(const sign of [-1,1]){
   g.save();g.scale(1,sign);
   const offset=86-gap;
   // Only the reinforced middle segments approach each other.
   for(let i=-1024;i<1024;i+=8){
    const x=i+4,dy=-offset*pow(max(0,1-x*x/(452*452)),.65);
    if(sign===1)g.drawImage(stoma,1024+i,680,8,680,i,dy,8.35,680);
    else{
     g.save();g.scale(1,-1);
     g.drawImage(stoma,1024+i,0,8,680,i,-680-dy,8.35,680);g.restore()
    }
   }
   g.restore()
  }
  g.restore();
  if(field&&u>2.83){
   g.save();g.globalAlpha=S(2.83,3.28,u);g.drawImage(field,0,0,w,h);g.restore()
  }
  // Diffusion in both directions. The visual tracer fades as the field
  // comes into focus. Ball-and-stick trajectories resume at the membrane.
  if(t>-.06)return;
  g.save();
  g.translate(cx,cy);g.rotate(roll);
  g.globalAlpha=S(1.46,1.91,u)*S(3.29,3.07,u);
  const unit=Math.max(2.3,min(w,h)*.006);
  const r=unit*(1+S(2.1,2.9,u));
  for(let i=0;i<32;i++){
   const k=i===0?0:((time*.13+.618*i)%1)-.5;
   const x=i?sin(421*i+time*.34)*.27*w:cos(time*2.7)*r;
   const y=i?((i%2?-1:1)*k*h*.49+14*sin(time+i)):sin(time*2)*r;
   if(i&&Math.abs(y)<15&&!aperture)continue;
   g.save();g.translate(x,y);g.rotate(time*.7+i);
   const water=i%2;
   if(i)g.globalAlpha*=.25+.28*cos(k*4);
   const s=i?r*.46:r;
   for(const j of [0,-1,1]){
    const a=water?j*s:j*1.5*s,b=water&&j?.76*s:0;
    const c=water?(j?'#e4faff':'#f59078'):(j?'#f08b67':'#839db3');
    const rad=s*(j?(water?.53:.82):1);
    const color=g.createRadialGradient(a-rad*.33,b-rad*.45,0,a,b,rad);
    color.addColorStop(0,'#ffffff');color.addColorStop(.4,c);color.addColorStop(1,'#222e42');
    g.beginPath();g.arc(a,b,rad,0,Math.PI*2);g.fillStyle=color;g.fill()
   }
   g.restore()
  }
  g.restore()
 }
 return {draw,release(){surfaceTile=null}}
})();
