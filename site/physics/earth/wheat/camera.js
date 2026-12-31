import {btn,el,note,field,range,select,hint,readout,switcher} from './widgets.js';
import {label,line,peach,white,mint,fmt,pct,clamp} from './plot.js';
import {band,calibrate,compileIndex,indices,leaf,indexValue} from './spectrum.js';
import {loadCube} from './envi.js';

const presets=Object.entries(indices);
function fileField(name){
 const input=el('input');input.type='file';input.setAttribute('aria-label',name);return input
}
export function camera(api,params,spectrum){
 const {panel,session,config:c}=api;
 const cfg=c.cam??={formula:indices.NDVI,name:'NDVI',view:0,x:.48,y:.42,width:4,shade:.19,raw:false,reference:98};
 if(api.context?.simulated)session.useCube=false;
 let model=session.useCube===false?null:session.cube,formula=compileIndex(cfg.formula),cache,info,reading,channels,curve,screen,warning,scale,selected;
 const nearest=w=>model.waves.reduce((a,n,i)=>Math.abs(n-w)<Math.abs(model.waves[a]-w)?i:a,0);
 if(model)c.w=model.waves[nearest(c.w)];
 if(model&&cfg.view===0&&[480,550,665].some(w=>!model.channel(w)))cfg.view=1;
 function pixel(u,v,withNoise=false){
  if(model){
   const x=clamp(Math.floor(u*model.width),0,model.width-1),y=clamp(Math.floor(v*model.height),0,model.height-1);
   return w=>model.read(x,y,w)
  }
  const pos=v*8+u*1.35+.13*Math.cos(u*6);
  const vein=Math.pow(.5+.5*Math.cos(pos*6.28),11);
  const variation=.12*Math.sin(u*39+v*28)*Math.cos(pos*28)+.045*Math.sin(u*57+v*17);
  const q=params();
  const patch={...q,chl:q.chl*(1.17-.33*u+variation-.34*vein),water:q.water*(1-.38*v)+.26*vein,
   structure:q.structure*(.95+.13*vein+.21*variation),zea:q.zea*(.8+.23*u)};
  const shaded=Math.abs(.5+.14*Math.sin(5*u)-v)<.092;
  const light=(.93-.16*v+.08*vein)*(shaded?1-cfg.shade:1);
  return w=>{
   if(light<.07)return NaN;
   const dark=45,white=4045;
   const R=withNoise?band(w,cfg.width,k=>leaf(k,patch).R):leaf(w,patch).R;
   const noise=(.001+.014*(clamp((w-928)/72)**3))*Math.sin(u*227+v*171+w*113.4);
   const count=dark+(white-dark)*clamp(R*light+noise,0,1.1)/.98;
   return calibrate(count,dark,white,.98)
  }
 }
 function update(){
  selected=pixel(cfg.x,cfg.y,true);
  const v=selected(c.w),result=formula.value(selected);
  reading(pct(v,1),fmt(result,3),[Math.floor(cfg.x*(model?.width??160)),Math.floor(cfg.y*(model?.height??88))].join(' × '));
  const names=formula.waves.map(w=>{
   const channel=model?.channel(w);
   return model?(channel?fmt(channel.w,1)+(channel.width?' ± '+fmt(channel.width*.5,1):''):'нет '+w):w
  });
  channels.textContent='Каналы, нм · '+names.join(' / ')+(model?'':' · FWHM '+cfg.width+' нм');
  warning.textContent=!Number.isFinite(result)?'Для индекса нет сигнала, нужной полосы или знаменатель равен нулю.':!Number.isFinite(v)?'Эта полоса недоступна.':c.w>=946?'У края диапазона проверьте отношение сигнала к шуму.':'';
  if(!model)info.textContent='Тёмный сигнал 45 · белый 4045 · эталон 98 %. Отсчёт '+(Number.isFinite(v)?Math.round(45+4000*v/.98):'—')+'.';
  screen?.paint();curve?.paint()
 }
 function paintRaster(){
  const raster=document.createElement('canvas');
  raster.width=model?Math.min(model.width,284):160;
  raster.height=model?Math.min(model.height,170):88;
  const g=raster.getContext('2d'),im=g.createImageData(raster.width,raster.height);
  const tone=x=>Math.round(255*clamp(x)**.52);
  const display=cfg.view===2?cfg.name:cfg.view===1?String(c.w)+' нм':'RGB';
  const wbi=cfg.name==='WBI';
  const bounds=cfg.name==='PRI'?[-.2,.1]:wbi?[.9,1.2]:cfg.name==='NDVI'?[.4,.95]:cfg.name==='NDRE'?[-.2,.75]:[-1,1.2];
  const required=new Set(cfg.view===0?[665,550,480]:cfg.view===1?[c.w]:formula.waves);
  // A 3-node Gaussian approximation for thumbnails. The selected spectrum
  // uses the denser quadrature in band(), on exactly the same footprint.
  const bins=[...required].map(w=>[w,[-1,0,1].map(k=>clamp(w+k*.736*cfg.width,400,1000))]);
  let bad=0;
  for(let y=0;y<raster.height;y++)for(let x=0;x<raster.width;x++){
   const p=pixel((x+.5)/raster.width,(y+.5)/raster.height);
   const idx=(y*raster.width+x)*4;
   const values=bins.map(([w,s])=>model?p(w):(p(s[0])+4*p(w)+p(s[2]))/6);
   let rgb;
   if(values.every(Number.isFinite)){
    if(cfg.view===0)rgb=values.map(n=>tone(n*1.45));
    else if(cfg.view===1)rgb=[1,1,1].map(()=>tone(values[0]));
    else{
     const index=formula.value(k=>values[bins.findIndex(([w])=>w===k)]);
     if(Number.isFinite(index)){
      const f=clamp((index-bounds[0])/(bounds[1]-bounds[0]));
      rgb=[37+198*f**3,39+180*f,90+116*Math.sin(f*3.4)]
     }
    }
   }
   if(!rgb){bad++;rgb=(x+y)%6<2?[62,74,89]:[28,35,53]}
   im.data.set([...rgb,255],idx)
  }
  g.putImageData(im,0,0);
  return {raster,bad,display,bounds}
 }
 function draw(g,w,h){
  cache??=paintRaster();
  const {raster,display,bad,bounds}=cache;
  const aspect=model?model.width/model.height:160/88;
  const dw=Math.min(w-10,(h-40)*aspect),dh=dw/aspect;
  const x0=(w-dw)*.5,y0=(h-dh)*.5;
  label(g,display,10,11,white,12,'left',true);
  label(g,model?'ENVI · '+model.width+' × '+model.height:'Участок листа · модель',w-10,11,mint,11,'right');
  g.imageSmoothingEnabled=false;
  g.drawImage(raster,x0,y0,dw,dh);
  const x=x0+cfg.x*dw,y=y0+cfg.y*dh;
  for(const [color,r] of [['#070c16',4],[white,1.5]]){
   line(g,x-10,y,x+10,y,color,r);line(g,x,y-10,x,y+10,color,r)
  }
  const invalid=bad?' · маска '+pct(bad/(raster.width*raster.height),0):'';
  label(g,(cfg.view===2?'Шкала '+bounds.join(' … ').replaceAll('.',','):'Выберите пиксель')+invalid,w/2,h-9,peach,11,'center');
  return (x,y)=>x>=x0&&x<=x0+dw&&y>=y0&&y<=y0+dh?[clamp((x-x0)/dw,0,.999999),clamp((y-y0)/dh,0,.999999)]:null
 }
 function mode(i){
  cfg.view=i;cache=null;api.refresh()
 }
 function importPane(){
  const hdr=fileField('Заголовок .hdr'),data=fileField('Растр'),dark=fileField('Тёмный кадр'),white=fileField('Белый кадр');
  const factor=el('input');factor.type='number';factor.min=1;factor.placeholder='Из .hdr или 1';
  const report=el('output','w-message');
  const n=note('Свой куб ENVI',hint('Файлы остаются в браузере. До 256 МиБ. BSQ, BIL или BIP. Для готового отражения проверьте масштаб. Для сырых данных добавьте оба эталона с такой же разметкой.'),
   field('Заголовок .hdr',hdr),field('Растр',data),
   field('Масштаб отражения',factor),field('Тёмный кадр',dark),field('Белый кадр',white),
   range('Белый эталон',50,100,cfg.reference,1,n=>cfg.reference=n,n=>n+' %'),
   btn('Открыть куб',async()=>{
    report.textContent='Читаю куб…';
    try{
     const cube=await loadCube(hdr.files[0],data.files[0],dark.files[0],white.files[0],cfg.reference/100,factor.valueAsNumber);
     if(!api.active||!report.isConnected)return;
     model=session.cube=cube;session.useCube=true;
     c.w=cube.waves[Math.floor(cube.waves.length/2)];
     mode(1)
    }catch(error){report.textContent=error.message}
   },'lesson-cta'),report);
  return n
 }
 function capture(){
  const region=el('input'),time=el('input'),message=el('output','w-message');
  region.value=cfg.roi??'1';region.maxLength=80;
  time.type='number';time.min=0;time.step='any';time.value=cfg.timestamp??0;
  const frames=session.hsiFrames??=[];
  return note('Совместить с PAM',hint('Укажите тот же участок и начало отсчёта, что и у прибора. Точка перекрестия — один пиксель. Для ряда загрузите следующий куб.'),
   field('Область ROI',region),field('Время, с',time),
   btn('Сохранить измерение',()=>{
    const roi=region.value.trim(),t=time.valueAsNumber,ndvi=indexValue('NDVI',selected),pri=indexValue('PRI',selected);
    if(!roi||!(t>=0)||!Number.isFinite(t)){message.textContent='Укажите область и время.';return}
    if(!Number.isFinite(ndvi)||!Number.isFinite(pri)){message.textContent='Проверьте сигнал на 531, 570, 670 и 800 нм.';return}
    cfg.roi=roi;cfg.timestamp=t;
    const sample={region:roi,time:t,ndvi,pri,x:Math.floor(cfg.x*model.width),y:Math.floor(cfg.y*model.height),
     bands:[531,570,670,800].map(w=>model.channel(w)?.w)};
    const existing=frames.findIndex(f=>f.region===roi&&f.time===t);
    if(existing===-1)frames.push(sample);else frames[existing]=sample;
    message.textContent='ROI '+roi+' · '+t+' с · NDVI '+fmt(ndvi,3)+' · PRI '+fmt(pri,3)+'. Всего точек '+frames.length+'.'
   }),message,btn('К записи PAM',()=>api.go('stress',4),'lesson-link'))
 }
 function build(){
  panel.append(switcher(['RGB','Полоса','Индекс'],cfg.view,mode));
  const equation=el('input');equation.type='text';equation.value=cfg.formula;
  const message=el('output','w-message');
  function use(code,name){
   try{
    formula=compileIndex(code);
    cfg.name=name;cfg.formula=code;mode(2)
   }catch(error){message.textContent=error.message}
  }
  panel.append(select([...presets.map(([k])=>[k,k]),['Свой','Свой индекс']],cfg.name,
   k=>k==='Свой'?equation.focus():use(indices[k],k),'Спектральный индекс'),
   field('Формула',equation),btn('Рассчитать карту',()=>use(equation.value,'Свой'),'lesson-cta'),message);
  reading=readout(panel,[['Отражение'],['Индекс'],['Пиксель x, y']]);
  warning=el('output','w-message');channels=hint('');info=hint('');
  panel.append(channels,warning);
  if(!model){
   if(session.cube)api.link('Открыть загруженный куб',()=>{
    model=session.cube;session.useCube=true;c.w=model.waves[nearest(c.w)];mode(1)
   });
   panel.append(range('Ширина полосы',1,32,cfg.width,1,n=>{cfg.width=n;cache=null;update()},x=>x+' нм'),
    range('Тень',0,100,100*cfg.shade,1,n=>{cfg.shade=n/100;cache=null;update()},x=>x+' %'),info)
  }else{
   panel.append(hint(model.calibrated?'Калиброванные данные ENVI.':'Отражение из ENVI с масштабом '+model.scale+'.'),capture(),
    btn('Вернуть учебный куб',()=>{session.useCube=false;model=null;cache=null;c.w=Math.round(c.w);api.refresh()},'lesson-link'),
    btn('Удалить куб из памяти',()=>{model=session.cube=null;cache=null;c.w=Math.round(c.w);api.refresh()},'lesson-link'))
  }
  panel.append(importPane(),hint('R = (сигнал − тёмный) / (белый − тёмный) × отражение эталона. Штриховка отмечает непригодные значения.'));
  if(!model)api.link('Показать эту делянку',()=>api.go('field'));
  screen=api.graph({name:'Изображение и выбор пикселя',draw,change:([x,y])=>{cfg.x=x;cfg.y=y;update()}},true);
  scale=api.scrub('Длина волны',model?model.waves.length-1:1000,model?Math.max(0,model.waves.indexOf(c.w)):c.w,v=>{
   c.w=model?model.waves[v]:v;if(cfg.view===1)cache=null;update()
  },x=>fmt(model?model.waves[x]:x,model?1:0)+' нм',1,model?0:400);
  curve=spectrum(()=>selected,(w)=>{
   let idx=w;
   if(model){
    idx=nearest(w);
    w=model.waves[idx]
   }
   c.w=w;if(cfg.view===1)cache=null;scale(idx);update()
  },()=>model?.waves);
  update()
 }
 return {title:'Гиперспектральная камера',build,reset(){cfg.x=.48;cfg.y=.42;cache=null}}
}
