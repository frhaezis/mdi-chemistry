import {append,node,button,svg} from './substance-ui.js';
import {apparatus} from './chemistry-lab-scene.js';

const fmt=(x,n=2)=>x.toFixed(n).replace('.',',');
// Volume in integer hundredths of a mL, concentration in mmol/L.
// Count the excess in units of 10^-8 mol to avoid rounding near equivalence.
export function sample(v,c){
  const diff=v*c-150000;
  const excess=Math.abs(diff)/100000;
  const concentration=excess/(15+v/100);
  const dominant=(concentration+Math.hypot(concentration,2e-7))/2;
  const ph=diff<0?14+Math.log10(dominant):-Math.log10(dominant);
  const ion=diff>0?'H₃O⁺':diff<0?'OH⁻':'';
  const color=ph<3?'#ed4155':ph<5?'#ff8a40':ph<6.5?'#f3d54b':ph<7.5?'#72d78d':ph<9?'#34bdd1':ph<11?'#467fef':'#7459d9';
  return {ph,excess,ion,color};
}
const ctl=(name,action)=>button(name,action,'tool-btn cl-control');
function graph(c,samples){
  const el=svg('svg',{viewBox:'0 0 360 232',role:'img'});
  const x=v=>34+v*.076,y=ph=>202-13*ph;
  const draw=(name,attrs,text)=>append(el,svg(name,attrs,text)).lastChild;
  for(const n of [0,3,7,11,14]){
    draw('path',{d:'M34 '+y(n)+'H338',stroke:n===7?'#81d6a5':'#405368','stroke-dasharray':'4 4'});
    draw('text',{x:25,y:y(n)+5,'text-anchor':'end',fill:'#c8d6e5'},n);
  }
  for(const n of [0,10,20,30,40])draw('text',{x:x(n*100),y:222,'text-anchor':'middle',fill:'#c8d6e5'},n);
  draw('text',{x:33,y:15,fill:'#fff'},'pH');
  draw('text',{x:338,y:45,'text-anchor':'end',fill:'#c8d6e5'},'HCl, мл');
  const eq=150000/c,points=[];
  for(let i=0;i<=4000;i+=i>=eq-30&&i<eq+30?1:10)points.push(x(i)+','+y(sample(i,c).ph).toFixed(2));
  draw('polyline',{points:points.join(' '),fill:'none',stroke:'#c0dafa','stroke-width':2.6});
  draw('path',{d:'M'+x(eq)+' 21V202',stroke:'#e0bd79','stroke-dasharray':'3 4'});
  for(const entry of samples)if(entry.c===c)
    draw('circle',{cx:x(entry.v),cy:y(sample(entry.v,c).ph),r:4,stroke:'#ffdb83',fill:'#122232','stroke-width':2});
  const marker=draw('circle',{r:6,stroke:'#fff','stroke-width':2});
  return {el,move(v,m){
    marker.setAttribute('cx',x(v));marker.setAttribute('cy',y(m.ph));marker.setAttribute('fill',m.color);
    el.setAttribute('aria-label','Кривая титрования. Нейтральная среда при '+fmt(eq/100)+' мл. Сейчас pH '+fmt(m.ph));
  }};
}
export function measurements(s,reset=()=>{}){
  const area=node('section','cl-entry');
  if(s.samples?.length){
    area.append(node('h4','','Замеры · 15 мл NaOH 0,10 моль/л'));
    for(const entry of s.samples)area.append(node('p','cl-text',entry.text));
    area.append(ctl('Очистить замеры',()=>{s.samples=[];area.replaceChildren();reset();}));
  }
  return area;
}
export function titration(r,s){
  s.acid??=100;s.volume??=0;s.samples??=[];
  const root=node('div','cl-page cl-titrate'),vessel=node('div'),plot=node('div'),result=node('output'),value=node('strong');
  const slider=node('input');slider.type='range';slider.min=0;slider.max=4000;slider.step=1;
  slider.setAttribute('aria-label','Объём HCl');
  const choices=node('div','cl-actions'),notes=node('div'),formula=node('p','cl-text');
  const buttons=[50,100,200].map(c=>ctl(fmt(c/1000)+' моль/л',()=>{s.acid=c;curve();}));
  choices.append(...buttons);
  let chart;
  const minus=ctl('− капля',()=>update(s.volume-5)),plus=ctl('+ капля',()=>update(s.volume+5));
  function update(v){
    s.volume=Math.min(4000,Math.max(0,v));slider.value=s.volume;
    const m=sample(s.volume,s.acid),vol=fmt(s.volume/100)+' мл';
    minus.disabled=s.volume===0;plus.disabled=s.volume===4000;
    slider.setAttribute('aria-valuetext',vol);
    value.textContent='HCl · '+vol;
    result.textContent='pH '+fmt(m.ph)+' · '+(m.ion?'избыток '+m.ion:'точка эквивалентности');
    const scene=apparatus(r,s.volume/4000,m.color);
    scene.setAttribute('aria-label',result.textContent);
    scene.setAttribute('viewBox','125 0 370 300');
    vessel.replaceChildren(scene);chart.move(s.volume,m);
    const acid=s.volume*s.acid/100000;
    formula.textContent='NaOH · 1,50 ммоль. HCl · '+fmt(s.acid/1000)+' × '+fmt(s.volume/100)+' = '+fmt(acid,4)+' ммоль. '+
      (m.ion?'После реакции 1 к 1 остаётся '+fmt(m.excess,4)+' ммоль '+m.ion+' в '+fmt(15+s.volume/100)+' мл раствора.':'Количество кислоты равно количеству щёлочи. В воде [H₃O⁺] = [OH⁻] = 10⁻⁷ моль/л.');
  }
  function curve(){
    chart=graph(s.acid,s.samples);plot.replaceChildren(chart.el);
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String([50,100,200][i]===s.acid)));
    update(s.volume);
  }
  function refresh(){notes.replaceChildren(measurements(s,curve));}
  const save=ctl('В тетрадь',()=>{
    const entry='HCl '+fmt(s.acid/1000)+' моль/л · '+fmt(s.volume/100)+' мл · '+result.textContent;
    if(!s.samples.some(row=>row.text===entry))s.samples.push({c:s.acid,v:s.volume,text:entry});
    curve();
    refresh();
  });
  slider.oninput=()=>update(+slider.value);curve();refresh();
  const link=node('a','','OpenStax Chemistry 2e · 14.7 Acid-Base Titrations');
  link.href='https://openstax.org/books/chemistry-2e/pages/14-7-acid-base-titrations';link.target='_blank';link.rel='noopener';
  return append(root,node('h4','','Сколько кислоты нужно для нейтрализации?'),
    node('p','cl-text','В стакане 15 мл NaOH 0,10 моль/л с индикатором. Выбери концентрацию HCl. Что произойдёт с нужным объёмом, если удвоить концентрацию?'),
    choices,append(node('div','cl-titrate-stage'),vessel,plot),
    append(node('div','cl-titrate-values'),value,result),slider,
    append(node('div','cl-actions'),minus,plus,ctl('До скачка',()=>update(150000/s.acid-5)),ctl('Сначала',()=>update(0)),save),
    node('p','cl-text','Нажми «До скачка», затем дважды «+ капля». Сравни три значения pH. Одна капля в модели равна 0,05 мл.'),
    formula,notes,unknown(s),
    append(node('details','cl-entry'),node('summary','','Откуда берётся скачок pH?'),
      node('p','cl-text','Около точки эквивалентности свободных ионов OH⁻ почти не осталось. Следующая капля кислоты уже создаёт избыток H₃O⁺. Изменение pH на единицу соответствует десятикратному изменению активности H₃O⁺.'),
      node('p','cl-text','При 25 °C для идеального раствора принимаем [H₃O⁺][OH⁻] = 10⁻¹⁴. Разность концентраций находим по избытку реагента и общему объёму. Учитываем диссоциацию воды, пренебрегаем влиянием индикатора и отклонением активностей от концентраций. Цвет условный.'),link));
}

// In the independent sample only the sign of the excess is observed.
function unknown(s){
  const area=node('details','cl-entry cl-unknown');
  const summary=node('summary','','Задача · Что можно узнать по двум каплям?');
  area.append(summary);
  const variants=[[12,18.3],[20,23.75],[25,16.45],[10,11.55]];
  s.trial??={i:0};
  function render(){
    const t=s.trial,[volume,lo]=variants[t.i],hi=lo+.05;
    const low=.1*lo/volume,high=.1*hi/volume;
    const question=node('p','cl-text','Другой образец · '+volume+' мл NaOH неизвестной концентрации. Добавляем HCl 0,10 моль/л порциями по 0,05 мл. Датчик показывает только знак отклонения pH от 7. Погрешностью объёмов пренебреги.');
    const strip=node('div','cl-interval');
    for(const [v,sign] of [[lo,'>'],[hi,'<']]){
      strip.append(append(node('div'),node('strong','',fmt(v)+' мл'),node('span','','pH '+sign+' 7')));
    }
    const form=node('form','cl-actions');
    const status=node('p','cl-feedback');status.setAttribute('role','status');
    const fields=['Нижняя граница','Верхняя граница'].map((name,i)=>{
      const input=node('input');input.type='text';input.inputMode='decimal';input.value=t[i]??'';
      input.oninput=()=>{t[i]=input.value;status.textContent='';};
      form.append(append(node('label'),name,input));return input;
    });
    const check=node('button','tool-btn cl-control','Проверить границы');check.type='submit';form.append(check);
    form.onsubmit=e=>{
      e.preventDefault();
      const [a,b]=fields.map(f=>/^\d+(?:[.,]\d+)?$/.test(f.value.trim())?Number(f.value.trim().replace(',','.')):NaN);
      const near=(x,y)=>Math.abs(x-y)<.00000501;
      if(!Number.isFinite(a+b))status.textContent='Введи два числа в моль/л. Можно использовать десятичную запятую.';
      else if(a===b)status.textContent='Между двумя каплями нет измерений. Точного значения из этой пары проб получить нельзя.';
      else if(a>b)status.textContent='Пока pH выше 7, щёлочь ещё в избытке. Эта проба даёт нижнюю границу.';
      else if(near(a,lo*.1))status.textContent='Ты нашёл количество кислоты в ммоль. Чтобы получить моль/л, раздели его на исходный объём щёлочи в мл.';
      else if(near(a,lo*.1/(volume+lo)))status.textContent='Нужна исходная концентрация щёлочи. В знаменателе оставь только объём пробы до добавления кислоты.';
      else if(!near(a,low)||!near(b,high))status.textContent=(near(a,low)?'Нижняя граница верна. ':'')+'На нейтрализацию уходит столько же ммоль HCl, сколько было ммоль NaOH. Для каждой границы вычисли c(HCl) × V(HCl) / V(NaOH).';
      else status.textContent='Верно! '+fmt(low,5)+' < c(NaOH) < '+fmt(high,5)+' моль/л. Ширина интервала равна 0,10 × 0,05 / '+volume+' моль/л. При вдвое меньшей капле интервал был бы вдвое уже.';
    };
    area.replaceChildren(summary,question,strip,node('p','cl-text','В каком интервале лежит исходная концентрация NaOH в моль/л? Округли до пяти знаков после запятой.'),form,status,
      ctl('Другой образец',()=>{s.trial={i:(t.i+1)%variants.length};render();}));
  }
  render();return area;
}
