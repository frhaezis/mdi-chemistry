import {pathways} from './pathways.js';
import {parameters,conditions,normalized,adjustable,referenceFor,activity,level,phosphateFractions,phosphatePK,calvinCycle,flowLabel} from '../../shared/cells/education.js';
import {chemical} from './reactions.js';
import {btn,el} from './study-space.js';
import {box,row,sub,text,hint,range} from './study-tools.js';
import {cellPaths,cells,pathwaysForPart} from '../../shared/cells/models.js';

const signals={
 pmf:['При заданной нагрузке скорость мотора зависит от энергии, которую даёт перенос H⁺ через статор.',
  'Снизьте движущую силу до нуля. Сравните с археллумом, которому для вращения нужен гидролиз АТФ.'],
 buffer:['Раствор при 25 °C','Передвигайте pH. Найдите значение, при котором доли H₂PO₄⁻ и HPO₄²⁻ одинаковы.'],
 glucose:['Чем больше исходного вещества, тем быстрее работает путь. При насыщении фермента дальнейшая прибавка даёт меньший эффект.',
  'Установите глюкозу на ноль, затем сравните 50% и 100%.'],
 oxygen:['При недостатке O₂ замедляется перенос электронов на кислород. Снижается возможность поддерживать протонный градиент и синтезировать АТФ.',
  'Уберите O₂ и проследите за переносом электронов. Гликолиз может продолжаться без O₂, если восполняется НАД⁺.'],
 light:['Без света прекращается возбуждение пигментов. В установившемся режиме градиент, который поддерживал световой перенос, иссякает.',
  'Погасите свет, затем сравните низкую и высокую освещённость.'],
 co2:['Меньшая доступность CO₂ ограничивает его включение в продукты реакции.','Сравните эффект уменьшения CO₂ вдвое и до нуля.'],
 ph:['При изменении кислотности меняются заряды групп фермента. Здесь для кислой гидролазы выбран условный оптимум pH 4,8.',
  'Сравните работу гидролазы при pH 5 и pH 7.'],
 activity:['При избытке субстрата удвоение количества действующего фермента примерно удваивает начальную скорость реакции.',
  'Установите 50%, затем 100%. Изменится ли состав продуктов?'],
 gradient:['Положительный знак означает преобладание входящего потока через выбранный канал. При нуле встречные потоки в среднем равны.',
  'Смените знак движущей силы. Для ионов важны и концентрация, и напряжение.'],
 peroxide:['Фермент может расщеплять больше пероксида, пока субстрат не займёт почти все активные центры.',
  'Сравните избыток пероксида при малой и высокой активности фермента.']
};
export function relevantPath({cell,part,path}){
 const host=cells.get(cell);
 const key=path||pathwaysForPart[part]||host.path||cellPaths[cell]||'atp';
 return pathways.get(key)
}
export const mobileParts=new Set(['vacuole','lipid','mito','chloroplast','thylakoid','carboxysome','golgi','ribosome','smallribosome','peroxisome','lysosome','endosome','proteasome','er','cytoskeleton','actin','microtubule','flagellum','archaellum']);
export function speed(part){
 if(part==='vacuole')return 1; // Both directions remain mobile at zero net flow.
 const path=pathways.get(pathwaysForPart[part]);
 if(!path||!mobileParts.has(part))return 1;
 return Math.abs(activity(path))
}
const rateText=(f,signed)=>flowLabel(Math.abs(f))+(f<0?' наружу':signed&&f>0?' внутрь':'');
function svg(tag,attrs){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [a,b] of Object.entries(attrs))node.setAttribute(a,b);
 return node
}
function curve(path,key,trial,move){
 const [name,,unit,min,max]=parameters[key];
 const node=svg('svg',{viewBox:'0 0 300 135',class:'rate-plot rate-control','role':'img','aria-label':'Зависимость условного потока от параметра «'+name+'»'});
 const signed=key==='gradient';
 const x=v=>44+236*v,y=v=>signed?58-v*46:104-v*92;
 function label(value,x,y,align='middle'){
  const t=svg('text',{x,y,fill:'#c8dbe5','text-anchor':align,'font-size':11});
  t.textContent=value;node.append(t)
 }
 for(const f of [.0,.25,.5,.75,1]){
  const v=signed?2*f-1:f;
  node.append(svg('path',{d:'M44 '+y(v)+'H280 M'+x(f)+' 12V104',stroke:'#c7e9ef22',fill:'none'}));
  if(f%0.5===0){
   label(v*100+'%',37,y(v)+3,'end');
   label(String(min+(max-min)*f).replace('.',',')+(unit==='%'?'%':''),x(f),124)
  }
 }
 node.append(svg('path',{d:'M44 12V104 M44 '+y(0)+'H280',stroke:'#b9ccdaa0',fill:'none'}));
 const ghost=svg('g',{class:'reference-plot'});
 const previous=svg('path',{stroke:'#c4afff','stroke-width':1.9,'stroke-dasharray':'4 4',fill:'none'});
 const reference=svg('circle',{fill:'#172542',r:4.7,stroke:'#d5bfff','stroke-width':2.5});
 ghost.append(previous,reference);
 const line=svg('path',{stroke:'#92e3d3','stroke-width':2.35,fill:'none'});
 const point=svg('circle',{fill:'#ffcca0',r:4.7,stroke:'#ffe4ce','stroke-width':2});
 node.append(line,ghost,point);
 function plot(c,value,target,dot){
  const d=[];
  for(let i=0;i<=80;i++){
   const k=i/80;
   const control=(min+(max-min)*k)/(unit==='%'?100:1);
   const v=activity(path,{...c,[key]:control});
   d.push((i?'L':'M')+x(k).toFixed(2)+' '+y(v).toFixed(2))
  }
  target.setAttribute('d',d.join(''));
  dot.setAttribute('cx',x((value-min)/(max-min)));
  dot.setAttribute('cy',y(activity(path,c)))
 }
 function update(){
  plot(normalized(),conditions[key],line,point);
  ghost.style.display=trial.changed?'':'none';
  if(trial.changed){
   plot(trial.saved.normalized,trial.saved.values[key],previous,reference);
   previous.style.display=previous.getAttribute('d')===line.getAttribute('d')?'none':''
  }
 }
 // The labelled range above remains the keyboard control. Dragging or
 // tapping the graph drives that very same range, including its rounding.
 function read(e){
  const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(node.getScreenCTM().inverse());
  move(min+Math.max(0,Math.min(1,(pt.x-44)/236))*(max-min))
 }
 node.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  node.setPointerCapture(e.pointerId);read(e)
 };
 node.onpointermove=e=>{if(node.hasPointerCapture(e.pointerId))read(e)};
 return {node,update}
}
function bufferExperiment(access){
 const graph=svg('svg',{viewBox:'0 0 270 119',class:'rate-plot','role':'img','aria-label':'Доли четырёх форм фосфата от pH 0 до 14'});
 const x=ph=>12+ph*17.5,y=f=>97-86*f;
 for(const v of [0,.5,1])graph.append(svg('path',{d:'M12 '+y(v)+'H257',stroke:'#c7e9ef33'}));
 for(const ph of [0,2,4,6,8,10,12,14]){
  const label=svg('text',{x:x(ph),y:111,'text-anchor':'middle','font-size':9,fill:'#c8dbe5'});
  label.textContent=ph;graph.append(label)
 }
 const colors=['#ffaf93','#8ce1c3','#b4a7ff','#f4dd8e'];
 const display=box(sub('Доля в растворе · от 0 до 100%'),graph);
 const keys=['acid','dihydrogen','phosphate','orthophosphate'];
 const rows=keys.map((key,i)=>{
  const stroke=colors[i],points=[];
  for(let n=0;n<=140;n++){
   const f=phosphateFractions(n/10)[i];
   points.push((n?'L':'M')+x(n/10).toFixed(2)+' '+y(f).toFixed(2))
  }
  const dot=svg('circle',{fill:stroke,r:3.5,stroke:'#111e32','stroke-width':1});
  graph.append(svg('path',{stroke,fill:'none','stroke-width':2.2,d:points.join('')}),dot);
  const line=el('div','measurement'),value=el('output','buffer-share');
  line.style.color=stroke;
  line.append(el('span','',chemical(key).text),value);display.append(line);
  return {dot,value}
 });
 const cursor=svg('path',{stroke:'#fff8','stroke-dasharray':'3 2'});graph.append(cursor);
 function update(ph){
  conditions.buffer=ph;
  cursor.setAttribute('d','M'+x(ph)+' 8V100');
  phosphateFractions(ph).forEach((f,i)=>{
   rows[i].value.value=(f*100).toFixed(1).replace('.',',')+'%';
   rows[i].dot.setAttribute('cx',x(ph));rows[i].dot.setAttribute('cy',y(f))
  });
  access.condition(normalized())
 }
 const format=v=>v.toFixed(2).replace('.',',');
 const slider=range('pH раствора',0,14,conditions.buffer,.05,update,format);
 const jump=ph=>btn(format(ph),()=>{
  slider.querySelector('input').value=ph;slider.querySelector('output').value=format(ph);
  update(ph)
 });
 const body=el('div','experiment');
 body.append(slider,display,sub('Сравнить при pH'),row(...phosphatePK.map(jump)),
  text('Каждая линия показывает долю частиц одной формы. Вместе они составляют 100%. В точке пересечения двух соседних кривых их доли равны.'),
  hint('Разбавленный водный раствор при 25 °C. Ползунок меняет pH раствора в опыте. Условия в клетке сохраняются.'));
 if(level()===2)body.append(hint('Для соседних форм [основание] / [кислота] = 10^(pH − pKₐ). Значения нормированы по общему содержанию фосфата.'));
 update(conditions.buffer);
 return body
}
export function rates(access,path,records){
 const key=path.control;
 if(key==='buffer')return bufferExperiment(access);
 const inputs=new Map();
 const trial=referenceFor(records,path),signed=key==='gradient';
 const graph=curve(path,key,trial,value=>{
  const slider=inputs.get(key).querySelector('input');
  slider.value=value;slider.dispatchEvent(new Event('input'))
 }),status=el('output','experiment-value');
 const snapshot=el('span','experiment-before');
 const title=el('div','measurement');
 title.append(el('span','',signed?'Суммарный поток':'Условный поток'),status);
 const display=box(title,graph.node,el('div','plot-axis',key==='ph'?'Кислотность, pH':parameters[key][0]),snapshot);
 const wrap=el('div','experiment');
 const read=(k,x)=>{
  const number=String(Number(x.toFixed(2))).replace('.',',');
  return k==='ph'?'pH '+number:number+parameters[k][2]
 };
 function update(){
  const f=activity(path);
  status.value=rateText(f,signed);
  const {rate,values}=trial.saved;
  const names=Object.entries(values).map(([k,v])=>k==='ph'?read(k,v):parameters[k][5]+' '+read(k,v));
  snapshot.textContent='Для сравнения · '+rateText(rate,signed)+'\n'+names.join(' · ');
  snapshot.classList.toggle('has-reference',trial.changed);
  restore.disabled=!trial.changed;
  graph.update();
  access.condition(normalized())
 }
 for(const k of adjustable(path)){
  const [name,,unit,min,max]=parameters[k];
  const slider=range(name,min,max,conditions[k],unit==='%'?1:.1,x=>{conditions[k]=x;update()},x=>read(k,x));
  inputs.set(k,slider);wrap.append(slider)
 }
 function applySaved(reset){
  if(reset)trial.reset();else trial.restore();
  for(const [k,slider] of inputs){
   slider.querySelector('input').value=conditions[k];
   slider.querySelector('output').value=read(k,conditions[k])
  }
  update()
 }
 const baseline=btn('Зафиксировать',()=>{trial.save();update()});
 const restore=btn('Вернуть условия',()=>applySaved(false));
 const play=btn('',()=>access.setRunning(!access.active),'lab-play');
 play.textContent=access.active?'Пауза':'Наблюдать';
 wrap.append(display,row(baseline,restore,btn('Сбросить',()=>applySaved(true)),play),
  hint('Коснитесь графика, чтобы изменить параметр. Зафиксируйте условия и сравните с новым результатом. Сиреневая метка покажет прежний опыт.'),
  text(signals[key][0]));
 if(calvinCycle(path))wrap.append(hint('Свет влияет косвенно. Расчёт упрощённо учитывает постоянную потребность цикла в продуктах световых реакций.'));
 if(level()>0&&key==='oxygen'&&path.key!=='respiration')wrap.append(hint('Влияние O₂ здесь косвенное, через окисление переносчиков дыхательной цепью.'));
 if(level()===2){
  const formula=key==='gradient'?'Поток пропорционален суммарной движущей силе.':key==='pmf'?'При постоянной нагрузке в этой модели частота вращения пропорциональна протонной движущей силе.':key==='ph'?'f = exp(−0,55 × (pH − 4,8)²).':key==='activity'?'Относительная скорость линейно связана с долей действующего фермента.':'Насыщение f(x) = 1,35x / (0,35 + x), где x меняется от 0 до 1. Множители для разных условий перемножаются.';
  wrap.append(hint(formula))
 }
 wrap.append(hint('Учебная зависимость. 100% — максимум этой модели. Параметры остаются общими при переходе между объектами.'));
 update();
 return wrap
}
export const prediction=p=>signals[p.control][1];
