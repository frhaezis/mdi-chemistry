// The map follows the field near Bouqras. The city is about 35 km away:
// viewing its historic bridge must never change the agricultural camera.
const wheatTrail=(()=>{
 const active=()=>target?.id==='syria';
 const landmark=$('#syria-landmark'),dialog=$('#euphrates'),stage=dialog.querySelector('.bridge-stage');
 const photo=stage.querySelector('img'),description=dialog.querySelector('p');
 // The host lesson owns the top-right close button outside the iframe.
 const exit=$('#bridge-close');
 if(window.self!==window.top){
  dialog.dataset.embedded='';
  exit.querySelector('path').setAttribute('d','M19 12H5m7-7-7 7 7 7');
  exit.title='К маршруту';
  exit.setAttribute('aria-label','Вернуться к маршруту')
 }
 const buttons=Array.from(dialog.querySelectorAll('[data-view]'));
 const views={
  whole:[.5,.5,1,'Четыре высоких пилона поддерживали пять пролётов пешеходного моста. В мае 2013 года пролёты рухнули.'],
  arches:[.414,.346,1.72,'В каждом пилоне три стрельчатые арки одна над другой. Сквозь нижнюю проходил пешеходный настил.'],
  cables:[.592,.406,2.25,'От вершины пилона тросы расходятся веером. В середине пролёта сходятся наклонные тяги соседних опор.']
 };
 let view='whole';
 function fit(){
  if(!dialog.open||!photo.naturalWidth)return;
  const w=stage.clientWidth,h=stage.clientHeight,ratio=photo.naturalWidth/photo.naturalHeight;
  const [x,y,z]=views[view];
  const wide=w/h>1.3;
  const width=view==='whole'?(wide?Math.min(w,h*ratio*1.07):w):Math.max(w*z,h*ratio*(view==='arches'?1.39:1.75));
  const height=width/ratio;
  const place=(length,size,focal,anchor)=>length>=size?(length-size)/2:clamp(length*anchor-size*focal,length-size,0);
  const a=place(w,width,x,.5),b=place(h,height,y,wide?.417:.48);
  photo.style.width=photo.naturalWidth+'px';
  photo.style.transform='translate('+a+'px,'+b+'px) scale('+width/photo.naturalWidth+')'
 }
 function setView(key){
  view=key;
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.view===view));
  description.textContent=views[view][3];fit()
 }
 function dismiss(){
  if(!dialog.open)return;
  dialog.close();repaint=true;journey?.update()
 }
 async function openBridge(){
  if(!active()||dialog.open)return;
  dialog.showModal();
  stage.classList.remove('loaded');
  setView('whole');journey?.update();
  stage.setAttribute('aria-busy','true');
  try{
   await loadImage('syria-bridge');
   if(!dialog.open)return;
   if(!photo.src)photo.src=images['syria-bridge'].src;
   await photo.decode();
   fit();
   // Lay out the first frame without animating from the unscaled source.
   stage.getBoundingClientRect();
   stage.classList.add('loaded')
  }catch{
   description.textContent='Не удалось загрузить реконструкцию. Закройте её и попробуйте ещё раз.'
  }finally{stage.removeAttribute('aria-busy')}
 }
 landmark.onclick=openBridge;
 exit.onclick=dismiss;
 dialog.oncancel=e=>{e.preventDefault();dismiss()};
 dialog.onkeydown=e=>{
  const dir=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
  if(!dir)return;
  e.preventDefault();
  const next=buttons[(buttons.findIndex(b=>b.dataset.view===view)+dir+buttons.length)%buttons.length];
  next.focus();next.click()
 };
 buttons.forEach(b=>b.onclick=()=>setView(b.dataset.view));
 new ResizeObserver(fit).observe(stage);

 // Both the markers and the camera use the same coordinates on the original
 // image. In particular, cover() crops a large part of each side on a phone.
 const parts=$('#wheat-parts'),note=$('#wheat-note');
 const organs={
  spike:[.483,.39,'Колос','На оси колоса сидят колоски. В их цветках после оплодотворения развиваются зерновки.'],
  leaf:[.609,.577,'Флаговый лист','Это верхний лист под колосом. Сахара, которые здесь образуются при фотосинтезе, поступают в растущие зерновки.']
 };
 let picked='leaf';
 for(const button of parts.querySelectorAll('button')){
  button.onclick=()=>{picked=button.dataset.part;fly(3)}
 }
 function portrait(t){
  const [x,y]=organs[picked],image=images.syria;
  const z=2**(nearSpan()*t),w=image.width*cover(image)*z,h=image.height*cover(image)*z;
  const pan=S(0,1,t);
  const u=clamp(mix(.546,x,pan),W/(2*w),1-W/(2*w));
  const v=clamp(mix(.48,y+H/h*.095,pan),H/(2*h),1-H/(2*h));
  return {z,w,h,u,v}
 }
 function plant(t,alpha=1){
  const {z,u,v}=portrait(t);
  plane(images.syria,z,alpha,u,v)
 }
 function update(){
  const here=active();
  landmark.hidden=!here;
  note.hidden=!here||!routeEnd();
  parts.hidden=!here||p!==2||goal!==2;
  if(!here){picked='leaf';return}
  if(!note.hidden)note.textContent=organs[picked][3];
  if(parts.hidden)return;
  const {w,h,u,v}=portrait(0);
  for(const b of parts.querySelectorAll('button')){
   const [x,y]=organs[b.dataset.part];
   b.style.left=W/2+w*(x-u)+'px';b.style.top=H/2+h*(y-v)+'px'
  }
 }
 function title(){
  const name=p>=2.52?organs[picked][2]:p>=1.92?target.land:p>=1.64?'Пшеничное поле':
   p>=1.30?'Орошаемые поля':p>=.72?target.where:target.name;
  const action=auto?'Пауза':interrupted?'Продолжить':routeEnd()?'К растению':
   p>=2?(picked==='leaf'?'К флаговому листу':'К колосу'):target.action;
  return [name,action]
 }
 function descent(k,total,t){
  const arrive=S(total-2.08,total-.34,k);
  const progress=clamp((k-2)/(total-2));
  if(arrive===1)return plant(0);
  const field=progress>0&&globe.wheat?.(progress,t);
  const reveal=field?S(2,3.8,k):0;
  if(reveal<1)plane(images['syria-view'],2**Math.min(k,4.2),1-reveal,.5,mix(.5,.48,S(1,2.25,k)));
  plant(0,field?arrive:S(3.2,total-.05,k))
 }
 return {active,update,plant,descent,title,openBridge,dismiss,showing:()=>dialog.open,
  swaying:()=>active()&&p>1.34&&p<1.997}
})();

// A short flight over the crop between the landscape and the annotated
// specimen. All positions are in metres. Rows stay registered when the
// viewer reverses or pauses and only the flexible tips move in the wind.
function wheatField(gl,software){
 const program=gl.createProgram();
 function attach(kind,text){
  const shader=gl.createShader(kind);
  gl.shaderSource(shader,'#version 300 es\n'+text);
  gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 const scene=`
  precision highp float;
  uniform vec4 eye; // aspect ratio, distance, sin(pitch), cos(pitch)
  uniform float seconds;
  uniform bool backdrop;
  const float lens=1.02;
  float wind(vec2 p){
   return .55*sin(2.6*p.x+1.3*p.y-2.37*seconds)+.29*sin(5.3*p.y+3.1*seconds)+.16*cos(6.5*p.x-4.9*seconds);
  }
  vec3 localLight(vec2 p){
   float stripe=sin(.63*p.y+1.7*p.x+.6*seconds)*.035+wind(p*.3)*.06;
   return vec3(.34,.425,.135)+vec3(1.,.75,.28)*stripe;
  }
 `;
 attach(gl.VERTEX_SHADER,scene+`
  layout(location=0) in vec4 part;  // position and illumination of the organ
  layout(location=1) in vec4 stem;  // planting position, size, azimuth
  uniform float radius;
  out vec4 shade;
  out vec2 screen;
  void main(){
   if(backdrop){
    screen=vec2((gl_VertexID<<1)&2,gl_VertexID&2)-.5;
    shade=vec4(0.);
    gl_Position=vec4(screen*2.,.99999,1.);
    return;
   }
   vec2 base=stem.xy;
   // As spacing increases out in the field, represent clumps by a
   // broader silhouette. The last rows are beyond the field of view.
   float radiusAtStem=length(base);
   float grouping=smoothstep(radius*.31,radius,radiusAtStem);
   base*=1.+2.7*grouping;
   float s=sin(stem.w),c=cos(stem.w);
   float y=part.y*stem.z;
   vec2 pos=base+mat2(c,s,-s,c)*part.xz*(1.+3.4*grouping);
   float flex=y*y*(.06*wind(base)+.027*s);
   pos+=vec2(flex,flex*.36);
   float rise=y-.87;
   float z=eye.y+pos.y*eye.w-rise*eye.z;
   screen=vec2(pos.x/eye.x,rise*eye.w+pos.y*eye.z)*lens;
   gl_Position=vec4(2.*screen,z-.045,z);
   // Sunlit awns and the upper leaf catch more light than the lower blades.
   float light=(.85+c*.18+.08*wind(base))*part.w;
   vec3 tint=mix(vec3(.14,.28,.112),vec3(.45,.548,.265),smoothstep(.46,1.05,y));
   if(part.y>=.88)tint=mix(vec3(.42,.52,.174),vec3(.94,.83,.43),.32+.31*s+.33*smoothstep(.88,1.09,part.y));
   float fade=smoothstep(radius*.64,radius,radiusAtStem);
   float alpha=smoothstep(.23,.64,z)*(1.-fade)*(1.-smoothstep(2.85,10.,eye.y));
   vec3 hue=mix(tint*light+vec3(.024,.024,.015),localLight(pos),grouping*.58);
   shade=vec4(hue,alpha);
  }`);
 attach(gl.FRAGMENT_SHADER,scene+`
  in vec4 shade;
  in vec2 screen;
  out vec4 color;
  uniform sampler2D horizon;
  float noise(vec2 p){
   vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
  }
  void main(){
   if(!backdrop){if(shade.a<.02)discard;color=shade;return;}
   // Project the upper surface of the sward and a distant shelter belt.
   vec2 ray=screen*vec2(eye.x,1.)/lens;
   float down=eye.z-eye.w*ray.y;
   float d=max(.001,down);
   vec2 pos=eye.y*vec2(eye.z*ray.x,ray.y)/d;
   float nearView=1.-smoothstep(1.,8.,eye.y);
   float row=.5+.5*cos(pos.x*41.888+sin(pos.y*.5)*.24);
   float width=fwidth(pos.x);
   float trough=row*row*(1.-smoothstep(.02,.12,width));
   float grain=noise(floor(pos*vec2(35.,27.)));
   float subtle=noise(floor(pos*2.7));
   vec3 green=localLight(pos);
   vec3 farCrop=vec3(.345,.446,.113)+vec3(.039,.03,.004)*(subtle-.5);
   vec3 leaf=mix(green,farCrop,smoothstep(12.,52.,eye.y));
   leaf*=.83+.33*grain-.22*trough-.21*nearView;
   leaf+=nearView*vec3(.26,.253,.115)*pow(grain,4.);
   float distant=1.-smoothstep(.04,.42,down);
   // Use only the distant tree line and sky; never project the focal ear.
   float u=.009+.378*abs(fract(ray.x*.81+.29)*2.-1.);
   vec3 sky=texture(horizon,vec2(u,clamp(.304+down,0.,.59))).rgb;
   color=vec4(mix(leaf,sky,distant),1.);
  }`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const uniform=name=>gl.getUniformLocation(program,name);
 const eye=uniform('eye'),seconds=uniform('seconds'),backdrop=uniform('backdrop');
 gl.uniform1f(uniform('radius'),software?2.89:3.74);
 const skyline=gl.createTexture();
 gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_2D,skyline);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images.syria);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.generateMipmap(gl.TEXTURE_2D);gl.uniform1i(uniform('horizon'),15);
 const vao=gl.createVertexArray();
 gl.bindVertexArray(vao);
 function upload(index,values){
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,4,gl.FLOAT,false,0,0);
  gl.vertexAttribDivisor(index,index)
 }
 const mesh=[],quad=(a,b,c,d)=>mesh.push(...a,...b,...c,...c,...d,...a);
 const edge=(x,y,z,half,light)=>[[x-half,y,z,light],[x+half,y,z,light*.65]];
 quad(...edge(0,.27,0,.005,.58),...edge(0,.89,0,.003,1.2).reverse());
 quad(...edge(0,.27,0,.005,.58).map(([x,y,z,l])=>[z,y,x,l]),...edge(0,.89,0,.003,1.2).reverse().map(([x,y,z,l])=>[z,y,x,l]));
 for(const sign of [-1,1]){
  const blade=t=>{
   const y=(sign>0?.655:.501)+.29*t-.15*t*t;
   const x=sign*(.09*t+.15*t*t),half=.012*(1-t*t);
   return [[x,y+half*.5,half,1.36],[x,y,-half,.8]]
  };
  for(let i=0;i<3;i++)quad(...blade(i/3),...blade((i+1)/3).reverse())
 }
 function grain(angle,lo,hi,r1,r2){
  const point=(a,y,r,b)=>[Math.cos(a)*r,y,Math.sin(a)*r,b];
  quad(point(angle,lo,r1,.69),point(angle+TAU/4,lo,r1,.91),
   point(angle+TAU/4,hi,r2,1.2),point(angle,hi,r2,1.04))
 }
 for(let i=0;i<4;i++)grain(i*TAU/4,.88,1.,.013,.008);
 const quick=mesh.length/4;
 // Fine spikelets and long awns only contribute at close range.
 for(let i=0;i<9;i++){
  const y=.887+.012*i,angle=i*2.75,c=Math.cos(angle),s=Math.sin(angle);
  const x=.017*c,z=.017*s;
  quad([0,y,0,.51],[x-.005*s,y+.018,z+.005*c,1.32],[x,y+.027,z,1.27],[x+.005*s,y+.018,z-.005*c,.82]);
  mesh.push(x-.0016*s,y+.023,z+.0016*c,1.28,x+.0016*s,y+.023,z-.0016*c,.86,x*2.2,1.068+.038*i/9,z*2.2,1.24)
 }
 upload(0,mesh);
 let seed=4445;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const plants=[];
 for(let i=-26;i<=26;i++)for(let j=-128;j<=128;j++){
  const x=.15*i+(rand()-.5)*.106,z=.03*(j+rand());
  plants.push([x,z,.88+rand()*.21,rand()*TAU])
 }
 plants.sort((a,b)=>a[0]**2+a[1]**2-b[0]**2-b[1]**2);
 const count=software?6200:plants.length;
 upload(1,plants.flat());
 gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
 return (progress,t)=>{
  gl.useProgram(program);
  const angle=mix(1.43,.17,S(.14,.95,progress)),d=2**(6.7-8*progress);
  gl.uniform4f(eye,W/H,d,Math.sin(angle),Math.cos(angle));
  gl.uniform1f(seconds,t);
  gl.uniform1i(backdrop,1);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES,0,3);
  if(d>10)return;
  gl.uniform1i(backdrop,0);
  gl.bindVertexArray(vao);gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
  const close=d<4.2?(software?1200:2600):0;
  if(close)gl.drawArraysInstanced(gl.TRIANGLES,quick,mesh.length/4-quick,close);
  gl.drawArraysInstanced(gl.TRIANGLES,0,quick,count);
  gl.disable(gl.BLEND)
 }
}
