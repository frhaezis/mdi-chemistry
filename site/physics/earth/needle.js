// The last frame of forest.js is the first frame of the microscope.
// Keep the two optical sections registered on the same cell, at every aspect ratio.
const needle=(()=>{
 const tissue=2.33,end=2.50;
 const first=.41*12.3,second=first+.25*4.8,fieldStops=1.15;
 function stopsAt(depth){
   const u=(depth-2)/(end-2);
   return u<=.41?u*12.3:u<=.66?first+(u-.41)*4.8:second+(u-.66)/.34*fieldStops
 }
 function depthAt(n){
   const u=n<=first?n/12.3:n<=second?.41+(n-first)/4.8:.66+.34*(n-second)/fieldStops;
   return 2+u*(end-2)
 }
 const sections=[
   [2.068,'Поверхность хвоинки','Капля лежит на кутикуле. Этот наружный слой защищает лист и уменьшает потерю воды.'],
   [2.185,'Эпидерма','Эпидерма — кожица листа. Её плотно прилегающие клетки защищают внутренние ткани. Снаружи эпидерму покрывает кутикула.'],
   [2.292,'Мезофилл','Мезофилл — фотосинтезирующая ткань внутри листа. В клетках видны зелёные хлоропласты. Между клетками остаются воздушные промежутки, по которым распространяется углекислый газ. Найдите в центре кадра группу клеток с хорошо различимыми хлоропластами.'],
   [2.442,'Клетка мезофилла','Большую часть этой клетки занимает вакуоль. В слое цитоплазмы вдоль стенки видны ядро, хлоропласты и митохондрии. В микроскопе включите подписи и выберите нужную структуру.']
 ];
 const hud=$('#micro'),inspect=$('#inspect-cell');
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
 function release(){dew=skin=detail=blurred=null}
 async function load(read){
   await Promise.all(['dew','epidermis','mesophyll','cell'].map(id=>read('needle-'+id)));
   dew=plate('dew',[.145,.145]);
   skin=plate('epidermis',[.14,.14]);
   detail=plate('cell',[.042,.059]);
 }
 // Match the magnification of the wall, chloroplasts and nucleus to the
 // specimen, including the distance still to travel before the field.
 function view(u){
   const section=specimenFrame('needle-cell');
   const distance=u<=.66?stopsAt(2+u*(end-2)):second+fieldRate()*fieldStops*(u-.66)/.34;
   const w=section.span*coastWidth()*2**(stops+distance)/(surveyWidth()*1e6);
   return {...section,w,h:w*992/1586}
 }
 function section(u){
   const v=view(u);
   const solid=S(1,1.13,v.w/v.width);
   if(solid<1){
     // Peripheral tissue beyond the sharply focused optical section.
     plane(images['needle-mesophyll'],1.1);
     projectSpecimen(detail,v,1)
   }
   if(solid>0)projectSpecimen(images['needle-cell'],v,solid)
 }
 function macro(u){
   // Track a point on the cuticle just below the droplet. Shift the axis
   // while the whole needle is still in view. No cut through the water.
   const slide=S(0,.154,u);
   const z=2**stopsAt(2+u*(end-2));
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
   hud.hidden=!(idle&&p>=2.31&&p<=tissue);
   if(hud.hidden)return;
   const v=view((p-2)/(end-2));
   inspect.style.left='50%';inspect.style.top='50%';
   inspect.style.width=v.w*.115+'px';inspect.style.height=v.w*.062+'px';
   inspect.style.rotate=(-v.roll-.193)+'rad'
 }
 function current(){
   return sections.filter(([at])=>at<=p).at(-1)
 }
 function registrationAt(progress){
   return view(.66+.34*progress)
 }
 return {tissue,end,sections,current,load,release,draw,sync,stopsAt,depthAt,fieldStops,registrationAt}
})();
