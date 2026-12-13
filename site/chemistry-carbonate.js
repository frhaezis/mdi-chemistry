import {append,node,svg,button} from './substance-ui.js';
import {apparatus} from './chemistry-lab-scene.js';
import {series} from './chemistry-lab-series.js';

// Amounts in hundredths of a mmol, school molar mass of CaCO3 = 100 g/mol.
export function account(dose){
  const converted=Math.min(100,dose),dissolved=dose-converted;
  return {mass:converted-dissolved,ca:100-converted+dissolved,oh:2*(100-converted),bicarbonate:2*dissolved};
}
const fmt=n=>(n/100).toFixed(2).replace('.',',');
const action=(title,fn)=>button(title,fn,'tool-btn cl-control');
const note=t=>node('p','cl-text',t);
const row=(...items)=>append(node('div','cl-actions'),...items);
const label=(x,y,t,anchor='middle')=>svg('text',{x,y,fill:'#dce4f6','font-size':15,'text-anchor':anchor},t);
const phases=series.filter(r=>['limewater','excess-co2'].includes(r.id));
export function carbonateRun(data,change){
  const root=node('div','cl-page cl-carbonate');
  const vessel=node('div','cl-carbonate-vessel'),stage=node('strong'),read=node('output'),ions=note('');
  const chart=svg('svg',{viewBox:'0 0 360 204',role:'img'});
  const slider=node('input');slider.type='range';slider.min=0;slider.max=200;slider.step=1;
  slider.setAttribute('aria-label','Поглощённый CO₂ в сотых долях ммоль');
  const save=action('Записать в тетрадь',()=>{
    if(!data.saved.includes(data.dose))data.saved.push(data.dose);
    render(data.dose);
  });
  const control=n=>action(fmt(n)+' ммоль',()=>render(n));
  const result=note('');result.setAttribute('role','status');
  const question=node('div','cl-entry');
  const answers=['В обоих масса вырастет','В первом вырастет, во втором уменьшится','В обоих уменьшится'];
  const choices=answers.map((answer,i)=>action(answer,()=>{data.guess=i;data.tested=false;feedback();}));
  const test=action('Проверить порцией CO₂',()=>{data.tested=true;feedback();render(60);});
  const compare=row(control(60),control(160));
  function feedback(){
    test.disabled=data.guess===undefined;
    choices.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===data.guess)));
    compare.hidden=!data.tested;
    result.textContent=!data.tested?'':[
      'Во втором стакане щёлочь уже израсходована. Избыток CO₂ переводит карбонат в раствор.',
      'Верно. В первом стакане ещё есть OH⁻, во втором CO₂ уже растворяет осадок.',
      'В первом стакане остаётся щёлочь. Пока она есть, новая порция CO₂ даёт дополнительный осадок.'
    ][data.guess]+' Первый стакан — 60 мг, второй — 40 мг. Сравни обе точки на графике.';
  }
  feedback();
  question.append(node('h4','','Одинаковый осадок, разный результат'),note('Два стакана поглотили 0,50 и 1,50 ммоль CO₂ соответственно. В обоих по 50 мг CaCO₃. Что будет с осадком после ещё 0,10 ммоль CO₂ в каждом?'),row(...choices),row(test),result,compare);
  function render(dose){
    data.dose=dose;
    slider.value=dose;slider.setAttribute('aria-valuetext',fmt(dose)+' ммоль');
    const {mass,ca,oh,bicarbonate}=account(dose);
    const second=dose>100||(dose===100&&data.second),r=phases[+second],progress=dose-(second?100:0);
    data.second=second;
    change(r,progress);
    const image=apparatus(r,progress/100,undefined,dose);
    image.setAttribute('aria-label','Взвесь карбоната кальция, '+mass+' мг осадка');
    vessel.replaceChildren(image);
    read.textContent=fmt(dose)+' ммоль CO₂ · '+mass+' мг CaCO₃';
    stage.textContent=dose===0?'В растворе ещё нет карбоната':dose===100?'Максимум осадка. Щёлочь израсходована':dose===200?'В модели весь кальций снова в растворе':second?'CaCO₃ + CO₂ + H₂O ⇄ Ca²⁺ + 2HCO₃⁻':'Ca²⁺ + 2OH⁻ + CO₂ → CaCO₃↓ + H₂O';
    ions.textContent='В растворе, ммоль · Ca²⁺ '+fmt(ca)+' · OH⁻ '+fmt(oh)+' · HCO₃⁻ '+fmt(bicarbonate);
    const x=42+dose*1.46,y=166-mass*1.26;
    chart.setAttribute('aria-label',read.textContent);
    chart.replaceChildren(label(8,18,'Осадок CaCO₃, мг','start'),label(350,18,'CO₂, ммоль','end'));
    for(const n of [0,50,100]){
      const yy=166-1.26*n;
      chart.append(svg('path',{d:'M42 '+yy+'H334',stroke:'#38526a'}),label(34,yy+5,n,'end'));
    }
    for(const n of [0,50,100,150,200])chart.append(label(42+n*1.46,189,fmt(n)));
    const shape='M42 166 L188 40 L334 166';
    chart.append(svg('path',{d:shape,stroke:'#6f7d95','stroke-dasharray':'4 5',fill:'none','stroke-width':2}),
      svg('path',{d:'M42 166 '+(second?'L188 40 ':'')+'L'+x+' '+y+' V166Z',fill:'#6de3cd25'}),
      svg('path',{d:'M42 166 '+(second?'L188 40 ':'')+'L'+x+' '+y,fill:'none',stroke:'#8eead6','stroke-width':3}),
      svg('path',{d:'M'+x+' 166V'+y,stroke:'#ffd192'}));
    for(const n of new Set([...data.saved,...(data.tested?[60,160]:[])])){
      chart.append(svg('circle',{cx:42+n*1.46,cy:166-account(n).mass*1.26,r:5,fill:'#18273e',stroke:'#ffe2ae','stroke-width':2}));
    }
    chart.append(svg('circle',{cx:x,cy:y,r:6,fill:'#ffc577',stroke:'#fff0cd'}));
    save.disabled=data.saved.includes(dose);save.textContent=save.disabled?'В тетради':'Записать в тетрадь';
  }
  slider.oninput=()=>render(+slider.value);
  render(data.dose);
  return append(root,node('h4','','1,00 ммоль Ca(OH)₂ · от осаждения до растворения'),
    append(node('div','cl-carbonate-layout'),vessel,chart),
    append(node('label','cl-carbonate-slider'),read,slider),stage,ions,
    row(control(0),control(100),control(200),save),question,
    note('Стехиометрическая модель. Принято M(CaCO₃) ≈ 100 г/моль. Показано количество поглощённого газа. В реальном растворе стадии перекрываются, а растворимость, pH и обмен газом с воздухом сглаживают максимум.'));
}
export function carbonateNotes(data){
  const box=append(node('div','cl-entry'),node('h4','','Измерения · весь ход опыта'));
  for(const n of [...data.saved].sort((a,b)=>a-b)){
    const v=account(n);
    box.append(note(fmt(n)+' ммоль CO₂ → '+v.mass+' мг CaCO₃ · в растворе '+fmt(v.ca)+' ммоль Ca²⁺'));
  }
  if(data.tested)box.append(note('Прогноз '+(data.guess===1?'подтвердился':'не подтвердился')+'. После добавки 0,10 ммоль CO₂ масса осадка изменилась с 50 до 60 мг и с 50 до 40 мг соответственно.'));
  return box;
}
