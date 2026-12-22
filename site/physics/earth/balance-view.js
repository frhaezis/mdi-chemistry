import {cells} from '../../shared/cells/models.js';
import {level} from '../../shared/cells/education.js';
import {pathways,routeToPath} from './pathways.js';
import {carbonBatch,glucoseBatch} from './path-balance.js';
import {btn,el} from './study-space.js';
import {box,hint,range,row,sub,text} from './study-tools.js';

const controls={
 glucose:[['glucose','Глюкоза',4,1,2],['oxygen','Доступно O₂',24,3,6]],
 carbon:[['water','Расщеплено H₂O',18,2,12],['co2','Поступило CO₂',9,1,6],['atp','Запас АТФ',27,1,18]]
};
function counts(kind){
 return Object.fromEntries(controls[kind].map(([key,,,,initial])=>[key,initial]))
}
function carbonDots(separate,bound){
 const strip=el('div','carbon-dots');
 strip.setAttribute('aria-hidden','true');
 const dot=()=>el('i','');
 for(let i=0;i<separate;i++)strip.append(dot());
 for(let i=0;i<bound;i++){
  const trio=el('span','');trio.append(dot(),dot(),dot());strip.append(trio)
 }
 return strip
}
function reading(label,value,key){
 const line=el('div','measurement'),number=el('output','',value);
 number.dataset.measure=key;
 line.append(el('span','',label),number);
 return line
}

// Keep the same batch during lateral moves. No concentrations, receptor
// occupancies or animation clock speeds are inferred from molecule counts.
export function balanceView(kind,state,records,visit){
 const {cell}=state,grade=level(),isGlucose=kind==='glucose';
 const key='batch/'+kind;
 if(!records.has(key))records.set(key,{input:counts(kind),tissue:'cardiomyocyte'});
 const trial=records.get(key),{input}=trial,red=cell==='erythrocyte';
 if(isGlucose&&!red)trial.tissue=cell;
 const peer=isGlucose?(red?trial.tissue:'erythrocyte'):cell==='ocean'?'forest':'ocean';
 const body=el('div','balance-view'),answer=el('div','balance-result');
 body.dataset.batch=kind;
 answer.setAttribute('aria-live','polite');
 const task=isGlucose?'Куда попадут атомы углерода из глюкозы?':
  grade===0?'Откуда берутся кислород и углерод сахара?':'Сколько молекул трёхуглеродного сахара можно вывести из цикла?';
 const inputs=el('div','batch-inputs'),summary=el('div','batch-summary');
 // On a phone the complete accounting is below the fold. Keep the numbers
 // with the sliders, then let them scroll away with the last input.
 summary.setAttribute('aria-hidden','true');
 inputs.append(summary);
 body.append(sub('Число молекул'),text(task),inputs);
 function summarize(counts){
  summary.replaceChildren();
  for(const [label,value] of counts){
   const item=el('span','',label);
   item.append(el('strong','',value));summary.append(item)
  }
 }
 const fields=new Map();
 function apply(values){
  Object.assign(input,values);
  for(const [k,slider] of fields){
   slider.querySelector('input').value=input[k];
   slider.querySelector('output').value=input[k]
  }
  update()
 }
 for(const [k,title,max,step] of controls[kind]){
  const field=range(title,0,max,input[k],step,v=>{input[k]=v;update()},String);
  field.dataset.amount=k;
  fields.set(k,field);inputs.append(field)
 }
 const zero=isGlucose?{oxygen:0}:{co2:0};
 const reset=btn('Сбросить',()=>apply(counts(kind)));
 body.append(answer,row(btn(isGlucose?'Без O₂':'Без CO₂',()=>apply(zero)),reset));
 const compare=btn('Та же порция · '+cells.get(peer).name,()=>{
  const same=pathways.get(state.path)?.rule(cells.get(peer));
  visit(same?routeToPath(peer,state.path,state.step):{cell:peer})
 },'lesson-link');
 compare.dataset.peer=peer;body.append(compare);
 function link(path,step){
  const p=pathways.get(path);
  const index=p.steps.findIndex(s=>s.key===step);
  const button=btn(p.title,()=>visit(routeToPath(cell,path,index)),'lesson-link');
  button.dataset.process=path;
  return button
 }
 const trail=el('div','balance-steps');
 if(isGlucose){
  trail.append(link('glycolysis','pk'),link('lactate','ldh'));
  if(!red)trail.append(link('pyruvate','pdh'),link('krebs','cs'),link('respiration','complex4'))
 }else trail.append(link('light','ps2'),link('calvin','rubisco'),link('regeneration','rtpi'));
 body.append(sub('Проверить по реакциям'),trail,
  hint('Здесь считаем молекулы в одной порции. Скорости и проценты во вкладке «Опыт» задаются отдельно.'));

 function glucose(){
  const r=glucoseBatch(cell,input);
  summarize([['CO₂',r.co2],['Лактат',r.lactate],['Остаток O₂',r.spare]]);
  const tally=box(sub('Атомы углерода · '+(input.glucose*6)),
   carbonDots(r.co2,r.lactate),reading(grade===0?'Углекислый газ (CO₂)':'CO₂',r.co2,'co2'),
   reading('Лактат',r.lactate,'lactate'),reading(grade===0?'Расход кислорода (O₂)':'Расход O₂',r.used,'oxygen'),
   reading('АТФ от гликолиза',r.atp,'atp'));
  const note=!input.glucose?'Без глюкозы в этой порции нет источника углерода.':
   !r.mitochondria?'У зрелого эритроцита нет митохондрий. Он переносит O₂ и получает АТФ за счёт гликолиза.':
   !input.oxygen?'При нуле O₂ гликолиз может продолжаться. В этой модели весь пируват превращается в лактат.':
   'Сначала направляем на полное окисление столько пирувата, на сколько хватит O₂. Остаток переходит в лактат.';
  answer.append(tally,hint('Одна точка — один атом углерода. В CO₂ он один, в лактате их три.'));
  if(grade===0&&input.glucose){
   answer.append(text('В начале распада глюкоза с шестью атомами углерода даёт две молекулы пирувата по три атома углерода. Этот этап называют гликолизом. Клетка получает на нём энергию в форме АТФ.'))
  }
  answer.append(text(note));
  if(grade>0){
   answer.append(reading('Пируват после гликолиза',r.pyruvate,'pyruvate'),
    reading('Из него окислено полностью',r.oxidized,'oxidized'),
    reading('Не использовано O₂',r.spare,'spare'),
    hint('Учитываем только две ветви. При образовании лактата возвращается НАД⁺. В клетке лактат может образовываться и при избытке O₂.'))
  }
  if(grade===2){
   answer.append(reading('НАД⁺ от образования лактата',r.restored,'restored'));
   if(r.mitochondria)answer.append(
    reading('CO₂ при образовании ацетил-КоА',r.decarboxylation,'decarboxylation'),
    reading('CO₂ в цикле Кребса',r.krebs,'krebs'),
    reading('ГТФ в цикле Кребса',r.gtp,'gtp'),
    reading('Пар электронов передано на O₂',r.pairs,'pairs'),
    hint('На каждый полностью окисленный пируват приходится 6 пар электронов, включая пару от гликолиза, переданную челночной системой. На одну O₂ нужны 2 пары. Выход АТФ от окислительного фосфорилирования зависит от сопряжения и здесь не подсчитан.'))
  }
 }
 function carbon(){
  const r=carbonBatch(input);
  summarize([['Сахар',r.gap],['O₂',r.oxygen],['Остаток АТФ',r.spareATP]]);
  answer.append(box(sub('Атомы углерода · '+input.co2),
   carbonDots(r.spareCO2,r.gap),reading(grade===0?'Трёхуглеродный сахар':'Триозофосфат на выходе',r.gap,'gap'),
   reading('Осталось CO₂',r.spareCO2,'spareCO2'),reading('Выделилось O₂',r.oxygen,'oxygen')),
   hint('Три точки вместе — углерод одной молекулы сахара, отдельные точки — углерод оставшегося CO₂.'),
   text('Кислород образуется при расщеплении воды. Углерод для сахара поступает из CO₂.'));
  if(grade===0)answer.append(text('Установите 6 молекул воды и запас энергии в 9 АТФ. Уберите CO₂ и посмотрите, какой продукт всё ещё образуется. Затем добавьте 3 CO₂.'),
   hint('Расчёт выхода сахара относится к дополнительному материалу. Здесь сахар — это триозофосфат. Одна его молекула содержит вдвое меньше атомов углерода, чем глюкоза.'));
  if(grade>0)answer.append(text('На один триозофосфат нужны 3 CO₂, 9 АТФ и 6 НАДФН. Для ещё одной молекулы не хватает '+r.missing.join(', ')+'.'),
   reading('Образовалось НАДФН',r.nadph,'nadph'),
   reading('Осталось НАДФН',r.spareNADPH,'spareNADPH'),reading('Осталось АТФ',r.spareATP,'spareATP'),
   hint('Считаем полные серии с восстановлением акцептора CO₂. Энергия АТФ и электроны НАДФН расходуются на разных стадиях.'));
  if(grade===2)answer.append(reading('Электроны от воды',r.electrons,'electrons'),
   reading('Триоз на регенерацию РуБФ',r.restored,'restored'),
   hint('Учитываем линейный перенос электронов и избыток НАДФ⁺. Запас АТФ задаётся отдельно, поскольку вклад циклического переноса может меняться. Дыхание и фотодыхание исключены.'))
 }
 function update(){
  answer.replaceChildren();
  if(isGlucose)glucose();else carbon()
 }
 update();
 return body
}
