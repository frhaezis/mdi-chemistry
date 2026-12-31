import {level,levelSwitch,onLevel} from '../../shared/cells/education.js';
import {cells,organisms,cellSpan} from '../../shared/cells/models.js';

function element(tag,text='',style=''){
 const e=document.createElement(tag);e.className=style;e.textContent=text;return e
}
const format=(v,d=1)=>v.toLocaleString('ru',{maximumFractionDigits:d});
const metres=v=>v<1000?format(v)+' м':format(v/1000,v>100000?0:2)+' км';
const length=v=>v>=1000?format(v/1000)+' мм':format(v,2)+' мкм';
export function arc(a,b,radius){
 // atan2 remains accurate when two rays on a magnified map almost coincide.
 const cross=Math.hypot(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
 return radius*Math.atan2(cross,a.x*b.x+a.y*b.y+a.z*b.z)
}

function mapMeasure(panel,{view,ray,image,earthRadius,scale}){
 const frame=element('div','','measure-frame');
 const preview=element('canvas'),out=preview.getContext('2d');
 const h=Math.min(view.h,view.w*.62),w=Math.min(view.w,view.h*1.75);
 const left=(view.w-w)/2,top=Math.max(0,Math.min(view.h-h,view.y-h/2));
 preview.width=840;preview.height=Math.round(840*h/w);
 preview.setAttribute('aria-label','Перемещайте точки на карте мышью, касанием или стрелками');
 const points=[-.32,.32].map((f,i)=>{
  const pin=element('button',i?'Б':'А','map-knot');
  pin.setAttribute('aria-label','Точка '+pin.textContent+', перемещайте стрелками');
  return {x:view.w*.5+f*Math.min(w,view.r*1.88),y:view.y,pin}
 });
 const result=element('output','','map-value'),extra=element('small');
 frame.append(preview,...points.map(p=>p.pin));
 panel.append(element('h3','Расстояние по поверхности'),frame,result,extra);
 function draw(){
  const ratio=image.width/view.w;
  out.drawImage(image,left*ratio,top*ratio,w*ratio,h*ratio,0,0,preview.width,preview.height);
  const a=points.map(({x,y,pin})=>{
   const dx=(x-left)/w,dy=(y-top)/h;
   pin.style.left=dx*100+'%';pin.style.top=dy*100+'%';
   return [dx*preview.width,dy*preview.height]
  });
  const ends=points.map(p=>ray(p.x,p.y));
  const dist=arc(...ends,earthRadius);
  const actual=Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y)/scale;
  // Spherical interpolation gives the projected great circle on the globe.
  const omega=dist/earthRadius,q=view.f/view.r,d=Math.hypot(1,q);
  out.beginPath();out.moveTo(...a[0]);
  for(let i=1;i<=48;i++){
   const k=i/48;
   const mix=v=>omega<1e-8?ends[0][v]:(ends[0][v]*Math.sin(omega*(1-k))+ends[1][v]*Math.sin(omega*k))/Math.sin(omega);
   const z=q*view.r/(d-mix('z'));
   out.lineTo((view.w*.5+z*mix('x')-left)/w*preview.width,(view.y+z*mix('y')-top)/h*preview.height)
  }
  out.strokeStyle='#0009';out.lineWidth=7;out.stroke();
  out.strokeStyle='#f9e3be';out.lineWidth=4;out.stroke();
  result.textContent='А — Б  ·  '+metres(dist);
  result.value=result.textContent;
  extra.textContent=[
   'Подвигайте точки А и Б. В одном километре 1000 метров.',
   'Подвигайте точки. В центре исходного кадра 100 пикселей соответствуют примерно '+metres(100/scale)+'. К краям глобуса масштаб меняется.',
   'По прямой на экране при масштабе центра получилось бы '+metres(actual)+'. Здесь измеряется дуга на сфере радиусом 6378 км. Высота рельефа в расчёт не входит.'
  ][level()]
 }
 function place(pt,x,y){
  const guard=13*w/Math.max(1,frame.clientWidth);
  x=Math.max(left+guard,Math.min(left+w-guard,x));
  y=Math.max(top+guard,Math.min(top+h-guard,y));
  const k=Math.max(1,Math.hypot(x-view.w*.5,y-view.y)/(view.r*.9999999));
  pt.x=view.w*.5+(x-view.w*.5)/k;pt.y=view.y+(y-view.y)/k;draw()
 }
 let chosen;
 function drag(e){
  const r=frame.getBoundingClientRect();
  const x=left+(e.clientX-r.left)*w/r.width,y=top+(e.clientY-r.top)*h/r.height;
  if(!chosen){
   const distance=p=>Math.hypot(p.x-x,p.y-y);
   chosen=points.find(p=>p.pin===e.target)||points[distance(points[0])<=distance(points[1])?0:1];
   chosen.pin.focus({preventScroll:true});frame.setPointerCapture(e.pointerId)
  }
  place(chosen,x,y)
 }
 frame.onpointerdown=drag;frame.onpointermove=e=>{if(chosen&&frame.hasPointerCapture(e.pointerId))drag(e)};
 frame.onlostpointercapture=()=>{chosen=null};
 for(const p of points)p.pin.onkeydown=e=>{
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!delta)return;
  e.preventDefault();const step=Math.min(view.r,w)/(e.shiftKey?9:60);
  place(p,p.x+step*delta[0],p.y+step*delta[1])
 };
 draw();
 return draw
}

function fieldWidth(panel,cell,changed){
 const choice=element('select'),width=element('input'),sample=element('div','','sample-line');
 const label=element('output'),count=element('p'),explain=element('small');
 choice.setAttribute('aria-label','Для какой клетки рассчитать поле зрения');
 for(const host of organisms)choice.add(new Option(host.name,host.id));
 choice.value=cell;
 width.type='range';width.min=0;width.max=100;width.value=42;
 width.setAttribute('aria-label','Ширина поля зрения');
 panel.append(element('h3','Сколько клеток поместится в ряд?'),choice,label,width,sample,count,explain);
 function draw(){
  const windowSize=10**(1+width.valueAsNumber/50),host=cells.get(choice.value);
  const size=cellSpan(host),num=Math.floor(windowSize/size);
  label.textContent='Поле зрения  ·  '+length(windowSize);
  sample.style.setProperty('--step',100*size/windowSize+'%');
  sample.style.setProperty('--mark',host.color?'#'+host.color.toString(16).padStart(6,'0'):'#9cd5c9');
  sample.style.setProperty('--shown',Math.min(1,180*size/windowSize));
  count.textContent='Размер модели ≈ '+length(size)+'. '+(num?'Целых клеток в ряду — '+num+'.':'Целая клетка в поле не помещается.');
  explain.textContent=[
   'В 1 мм содержится 1000 мкм. Меняйте ширину поля и сравнивайте клетки.',
   'Ширину поля делим на длину клетки и берём целую часть. Промежутки, отростки и поворот клетки здесь не учитываются.',
   'Оценка для длинной оси тела клетки. При удвоении увеличения ширина поля сокращается вдвое, площадь — вчетверо.'
  ][level()]+(host.id==='australia'?' Для гриба взят видимый фрагмент гифы.':'')
 }
 width.oninput=draw;choice.onchange=()=>changed(choice.value);draw();
 return draw
}
export function fieldbook(panel,levels,{map,cell,site,go}){
 panel.replaceChildren();
 if(site==='syria'&&!map){
  panel.append(element('h3','Две стороны газообмена'),
   element('p','Через открытые устьица углекислый газ поступает в лист, а водяной пар выходит наружу. При нехватке воды устьица могут закрываться. Лист теряет меньше воды, но получает меньше CO₂.'));
  return
 }
 const home=panel.closest('dialog'),links=element('div','','field-links');
 const lesson=element('p','','field-lesson');
 let model=cells.get(cell);
 function add(title,dest){
  const button=element('button',title);button.onclick=()=>go(dest);links.append(button)
 }
 const update=map?mapMeasure(panel,map):fieldWidth(panel,cell,key=>{
  cell=key;model=cells.get(cell);refresh()
 });
 panel.append(lesson,links);
 function refresh(){
  links.replaceChildren();
  if(model){
   add(model.name,{cell});
   if(model.archaea)add('Сравнить двух архей',{cell,withCell:model.id==='magadi'?'salinarum':'magadi'});
   else if(model.human)add('Все клетки человека','human');
   else add(model.pro?'Сравнить с животной клеткой':'Сравнить с бактерией',{cell,withCell:model.pro?'animal':'taiga'})
  }else if(site==='klamath'){
   add('Секвойя',{organism:'forest'});add('Фитопланктон',{organism:'ocean'})
  }else add('Выбрать место','sites');
  levels.replaceChildren(levelSwitch());
  if(model){
   const kind=model.pro?'ДНК в нуклеоиде, оформленного ядра нет.':model.id==='erythrocyte'?'При созревании эта клетка теряет ядро.':'Ядро окружено двойной мембраной.';
   lesson.textContent=level()===0?model.story:level()===1?model.story+' '+kind:model.advanced||model.latin+' · '+model.story
  }
  lesson.hidden=!model;update()
 }
 refresh();
 const off=onLevel(refresh);
 home.addEventListener('close',off,{once:true})
}
