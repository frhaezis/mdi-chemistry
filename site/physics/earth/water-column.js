// A narrow water column separates the meniscus from the microscope's
// focal plane. Positions are in three dimensions. The eye, not the
// particles, advances by one halving of the distance per optical stop.
const suspension=(()=>{
 const environments={
  taiga:{surface:'taiga-dew',light:'#ffeea3',tint:'#3b4e14',seed:179},
  magadi:{surface:'magadi-salt',light:'#ffceb3',tint:'#68152b',seed:914},
  ocean:{surface:'ocean-froth',light:'#b2f6ff',tint:'#064055',seed:277}
 };
 function volume(env,range){
  let state=env.seed;
  const rng=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const grains=[];
  // Stratification keeps enough detail in the final narrow cone of rays
  // without loading the entire intervening volume into the scene.
  for(let i=0;i<94*range;i++){
   const distance=2**(.65-range*rng());
   const radius=distance*(.0011+.007*rng()**4);
   const angle=rng()*TAU,r=distance*(.08+Math.sqrt(rng())*.96);
   grains.push({x:r*Math.cos(angle),y:r*Math.sin(angle),z:distance*(rng()*1.24-.35),
    radius,distance,phase:TAU*rng(),speed:.32+rng()*.33,glint:rng(),bubble:i%13===0})
  }
  return grains.sort((a,b)=>a.z-b.z)
 }
 function highlight(color,sharp){
  const ctx=surface(96),g=ctx.createRadialGradient(48,48,0,48,48,48);
  const levels=sharp?[[0,'21'],[.47,'05'],[.61,'18'],[.68,'af'],[.73,'33'],[1,'00']]:
                     [[0,'d7'],[.23,'97'],[.61,'54'],[.76,'61'],[1,'00']];
  for(const [at,alpha] of levels)g.addColorStop(at,color+alpha);
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  if(sharp){
   ctx.beginPath();ctx.ellipse(35,25,11,4,-.54,0,TAU);
   ctx.fillStyle='#fffeeedd';ctx.fill()
  }
  return ctx.canvas
 }
 function sample(id){
  const env=environments[id];
  if(!env)return;
  const {frames,terminal}=passages[id];
  const surface=frames.findIndex(([name])=>name===env.surface);
  let exit=0;
  for(let i=surface;i<frames.length-1;i++)exit+=sceneStops(frames,i);
  const remaining=nearSpan()*(1-bridgeProgress())*fieldRate();
  const depth=exit+terminal+advanceToField()-nearSpan();
  const amount=S(.16,1.42,depth)*S(.47,1.86,remaining);
  if(amount)return {env,depth,exit,amount}
 }
 function paint(column,time){
  const {env,depth,exit,amount}=column;
  env.grains??=volume(env,Math.ceil(exit+passage().terminal+3));
  env.soft??=highlight(env.light,false);env.sharp??=highlight(env.light,true);
  const eye=2**(-depth),focus=Math.max(H,W*.68);
  out.save();
  // The highlights on the skin of the drop leave the field as we move
  // below it. Extinction is strongest between the two focal planes.
  out.globalAlpha=amount*.48*(1-S(exit-.98,exit+.22,depth));
  out.fillStyle=env.tint;out.fillRect(0,0,W,H);
  out.globalCompositeOperation='screen';
  for(const grain of env.grains){
   const {x,y,z,phase,distance,speed,radius,glint,bubble}=grain;
   const d=eye-z;
   if(d<.09*eye||d>1.8*eye)continue;
   const t=time*speed+phase,scale=focus/d;
   const u=W*.5+scale*(x+distance*(.034*Math.cos(t)+.008*Math.sin(t*2.7)));
   const v=H*.5+scale*(y+distance*(.021*Math.sin(t*.83)+.013*Math.cos(t*2.13)));
   const blur=focus*.020*Math.abs(z/d);
   const r=scale*radius*(bubble?2.16:1),size=r+blur;
   if(size<.36||u+size<0||v+size<0||u-size>W||v-size>H)continue;
   const near=S(.09,.54,d/eye),far=1-S(1.19,1.8,d/eye);
   const opacity=amount*near*far*(.54+.34*glint+.12*Math.sin(1.57*t))*Math.min(1,1.32*r/size);
   if(opacity<.021)continue;
   out.globalAlpha=opacity;
   out.drawImage(bubble&&blur<r*.8?env.sharp:env.soft,u-size,v-size,2*size,2*size)
  }
  out.restore()
 }
 return {sample,paint}
})();
