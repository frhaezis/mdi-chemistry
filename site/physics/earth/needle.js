// The last frame of forest.js is the first frame of the microscope.
// Keep the two optical sections registered on the same cell, at every aspect ratio.
const needle=(()=>{
 const tissue=2.33,end=2.50;
 const sections=[
   [2.068,'Поверхность хвоинки','Капля лежит на кутикуле. Этот наружный слой защищает лист и уменьшает потерю воды.'],
   [2.185,'Эпидерма','Эпидерма — кожица листа. Её плотно прилегающие клетки защищают внутренние ткани. Снаружи эпидерму покрывает кутикула.'],
   [2.292,'Мезофилл','Мезофилл — фотосинтезирующая ткань внутри листа. В клетках видны зелёные хлоропласты. Между клетками остаются воздушные промежутки, по которым распространяется углекислый газ. Выберите клетку с фиолетовым ядром в центре кадра.'],
   [2.442,'Клетка мезофилла','Большую часть этой клетки занимает вакуоль. В слое цитоплазмы вдоль стенки видны ядро, хлоропласты и митохондрии. Коснитесь светлых точек, чтобы изучить эти структуры.']
 ];
 // Coordinates in the full-resolution optical section, before camera projection.
 const structures=[
   [821,248,'Хлоропласт','В хлоропластах идёт фотосинтез. Хлорофилл поглощает свет.'],
   [1264,325,'Ядро','В ядре хранится основная часть ДНК клетки. Внутри видно тёмное ядрышко.'],
   [719,480,'Центральная вакуоль','Вакуоль заполнена клеточным соком и помогает поддерживать тургор клетки.'],
   [226,681,'Митохондрия','Здесь при клеточном дыхании образуется АТФ. Растения дышат и днём, и ночью.'],
   [372,158,'Клеточная стенка','Стенка содержит целлюлозу и придаёт клетке прочность.']
 ];
 const hud=$('#micro'),inspect=$('#inspect-cell'),readout=$('#structure');
 let selected=null;
 const buttons=structures.map(([x,y,name,fact])=>{
   const b=document.createElement('button');
   b.className='organelle';
   b.setAttribute('aria-label',name);
   b.setAttribute('aria-pressed','false');
   b.onclick=()=>select(selected===b?null:b);
   hud.append(b);
   return b
 });
 function select(b){
   if(selected===b)return;
   selected?.setAttribute('aria-pressed','false');
   selected=b;
   selected?.setAttribute('aria-pressed','true');
   readout.hidden=!b;
   if(b){
     const [,,name,fact]=structures[buttons.indexOf(b)];
     readout.querySelector('strong').textContent=name;
     readout.querySelector('span').textContent=fact
   }
 }
 function close(){
   if(!selected)return false;
   selected.focus({preventScroll:true});select(null);return true
 }
 readout.querySelector('button').onclick=close;
 inspect.onclick=e=>{if(!e.detail)fly(routeMax())};
 // A fixed soft edge joins the two registered magnifications. An optical
 // section is brought into focus as a whole; the tissue never changes shape.
 function plate(id,margin){
   const im=images['needle-'+id],w=im.width,h=im.height;
   const g=surface(w,h);g.drawImage(im,0,0);
   g.globalCompositeOperation='destination-in';
   for(const axis of [0,1]){
     const ramp=g.createLinearGradient(0,0,axis?0:w,axis?h:0);
     const m=margin[axis];
     for(const [x,a] of [[0,0],[m*.5,.5],[m,1],[1-m,1],[1-m*.5,.5],[1,0]])ramp.addColorStop(x,'rgba(0,0,0,'+a+')');
     g.fillStyle=ramp;g.fillRect(0,0,w,h)
   }
   return g.canvas
 }
 let dew,skin,detail;
 async function load(){
   await Promise.all(['dew','epidermis','mesophyll','cell'].map(id=>loadImage('needle-'+id)));
   dew=plate('dew',[.145,.145]);
   skin=plate('epidermis',[.14,.14]);
   detail=plate('cell',[.065,.14]);
 }
 // The wide frame and close frame share a wall and nucleus. Anchor the
 // magnification at (754,502) on the wide plate and (730,476) on the detail.
 const registration=.296;
 function view(u){
   const portrait=H>W*1.12;
   const across=portrait?H:W,down=portrait?W:H;
   const wide=Math.max((portrait?1.19:1.11)*across,1.77*down);
   const fit=portrait?Math.min(H*.741,W*1.67):Math.min(W*1.04,H*1.402);
   const progress=(u-.66)/.34;
   const width=wide*registration*Math.pow(fit/(wide*registration),progress);
   return {portrait,x:W*.5,y:H*(.46-.023*S(.64,1,u)),k:width/1536}
 }
 function project(v,x,y){
   const dx=v.k*(x-730),dy=v.k*(y-476);
   return v.portrait?[v.x-dy,v.y+dx]:[v.x+dx,v.y+dy]
 }
 function section(u){
   const v=view(Math.max(.66,u));
   const k=v.k*2**(Math.min(0,u-.66)*.58);
   out.save();
   out.translate(v.x,v.y);
   if(v.portrait)out.rotate(Math.PI/2);
   out.scale(k,k);
   const s=1/registration;
   out.drawImage(images['needle-mesophyll'],-754*s,-502*s,1536*s,1024*s);
   out.imageSmoothingQuality='medium';
   out.drawImage(detail,-730,-476);
   out.restore()
 }
 function macro(u){
   // Track a point on the cuticle just below the droplet. Shift the axis
   // while the whole needle is still in view. No cut through the water.
   const slide=S(0,.154,u);
   const z=2**(Math.min(u,.41)*12.3+Math.max(0,u-.41)*4.8);
   const full=coastWidth(),k=full*.063/endSpan*z/1536;
   const x=W*.5+(1536*.574-878)*k*slide,y=H*.46+(1024*.527-574)*k*slide;
   if(u<.27)forest(1+Math.log2(z)/stops,x,y,full);
   // At this magnification the dew/leaf contact lies at (834,290) of the close plate.
   const dw=k*1536*.052;
   const dx=W*.5-dw*757/1536,dy=.46*H-dw*520/1536;
   if(u<.44){
     out.globalAlpha=S(.129,.250,u);
     out.drawImage(dew,dx,dy,dw,dw/1.5);
     out.globalAlpha=S(.250,.27,u);
     if(u>.25)out.drawImage(images['needle-dew'],dx,dy,dw,dw/1.5)
   }
   const w=dw*.25;
   const sx=W*.5-w*.50,sy=.46*H-w/3;
   out.globalAlpha=S(.29,.418,u);
   if(u>.29&&u<.44)out.drawImage(skin,sx,sy,w,w/1.5);
   if(u>.418){
     out.globalAlpha=S(.418,.44,u);
     out.drawImage(images['needle-epidermis'],sx,sy,w,w/1.5)
   }
   out.globalAlpha=1
 }
 function draw(depth){
   const u=clamp((depth-2)/(end-2));
   if(u<=.53){macro(u);return}
   section(u);
   if(u>=.632){blurred=null;return}
   // Refocus from the epidermis to the plane below it. A small defocused
   // buffer keeps the cost of the optical transition independent of DPR.
   const f=S(.53,.632,u);
   const w=Math.ceil(W/(1+f*10)),h=Math.ceil(H/(1+f*10));
   if(!blurred||blurred.canvas.width!==w||blurred.canvas.height!==h)blurred=surface(w,h);
   const skinImage=images['needle-epidermis'];
   const span=coastWidth()*.063/endSpan*2**(.41*12.3+(u-.41)*4.8)*.052*.25;
   blurred.drawImage(skinImage,768-W*.5*1536/span,512-H*.46*1536/span,W*1536/span,H*1536/span,0,0,w,h);
   out.globalAlpha=1-f;
   out.drawImage(blurred.canvas,0,0,W,H);out.globalAlpha=1
 }
 let blurred;
 function sync(){
   const idle=side===1&&p===goal&&!auto&&!grab;
   const here=idle&&p>=2.31&&p<2.405,cell=idle&&p===end;
   hud.hidden=!(here||cell);
   if(!cell)select(null);
   if(hud.hidden)return;
   const v=view((p-2)/(end-2));
   inspect.hidden=!here;
   if(here){
     inspect.style.left=v.x+'px';inspect.style.top=v.y+'px';
     inspect.style.width=1340*v.k+'px';inspect.style.height=664*v.k+'px';
     inspect.style.rotate=v.portrait?'90deg':'0deg'
   }
   buttons.forEach((b,i)=>{
     b.hidden=!cell;
     if(!cell)return;
     const [x,y]=project(v,...structures[i]);
     b.style.left=x+'px';b.style.top=y+'px'
   })
 }
 function current(){
   return sections.filter(([at])=>at<=p).at(-1)
 }
 return {tissue,end,sections,current,load,draw,sync,close}
})();
