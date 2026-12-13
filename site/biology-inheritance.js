import {append,node,p,svg,action,pressed,controls,link} from './explorer-ui.js';
import {bioHistory} from './biology-history.js';

const models=[
 ['Целиком','Консервативная модель. Исходная двойная спираль сохраняется целиком. Вторая молекула состоит из двух новых цепей.'],
 ['По цепи','Полуконсервативная модель. Цепи расходятся. Каждая служит матрицей для одной новой цепи.'],
 ['По участкам','Дисперсивная модель. В обеих цепях каждой копии чередуются исходные и новые участки. В модели метка распределена поровну между молекулами.']
];
// Fraction of originally labelled nitrogen per duplex, with equal-length copies.
export function populations(model,n){
 const total=2**n;
 if(!n)return [1];
 if(model===0)return Array.from({length:total},(_,i)=>i===0?1:0);
 if(model===1)return Array.from({length:total},(_,i)=>i<2 ? .5 : 0);
 return Array(total).fill(1/total);
}
const observations=[[1],[.5],[.5,0]];
const bands=fractions=>Array.from(new Set(fractions)).map(x=>[x,fractions.filter(f=>f===x).length]);
const old='#88d9b1',fresh='#a6dcff';
function tracks(model,n){
 const list=populations(model,n);
 const fig=svg('svg',{viewBox:'0 0 360 174',role:'img','aria-label':'Число молекул ДНК в модели — '+list.length+'. Доля исходной метки в каждой группе — '+bands(list).map(([v,count])=>v*100+' % ('+count+' шт.)').join(', ')});
 const rows=Math.min(4,list.length),cols=list.length/rows;
 list.forEach((v,i)=>{
   const w=Math.min(267,324/cols-9),x=(360-cols*(w+9))/2+4.5+Math.floor(i/rows)*(w+9),y=87+(i%rows-(rows-1)/2)*41;
   const g=svg('g',{transform:'translate('+x+' '+y+')','data-label':v});
   for(let a=5;a<w;a+=9)g.append(svg('path',{d:'M'+a+' -7 v14',stroke:'#cdb58c','stroke-width':1.3}));
   for(let k=0;k<2;k++){
     const top=14*k-10;
     const whole=v===1||model===1&&v===.5&&k===i%2;
     g.append(svg('rect',{x:0,y:top,width:w,height:6,rx:2,fill:whole?old:fresh,'data-strand':whole?'original':model===2&&v?'mixed':'new'}));
     if(model===2&&v<1&&v>0){
       for(let j=0;j<3;j++)g.append(svg('rect',{x:(j+(k ? .75 : .18)*(1-v))*w/3,y:top,width:w*v/3,height:6,fill:old}));
     }
   }
   fig.append(g);
 });
 return fig;
}

function density(predicted,n){
 const fig=svg('svg',{viewBox:'0 0 360 224',role:'img','aria-label':'Прогноз. '+bands(predicted).map(([v,count])=>count+' из '+predicted.length+' с долей метки '+v*100+' %').join(', ')+'. '+(observations[n]?'Наблюдаемые полосы при доле метки '+observations[n].map(v=>v*100+' %').join(' и '):'Показан только прогноз.')});
 const label=(x,y,t,anchor='middle')=>fig.append(svg('text',{x,y,fill:'#e5f1f8','font-size':13,'text-anchor':anchor},t));
 const row=v=>60+v*124;
 for(const [v,title] of [[0,'Лёгкая'],[.5,'Средняя'],[1,'Тяжёлая']]){
   const y=row(v);
   label(3,y+4,title,'start');
   fig.append(svg('path',{d:'M81 '+y+' H355',stroke:'#657e88','stroke-dasharray':'3 5'}));
 }
 for(const [x,name,distribution] of [[143,'Прогноз',bands(predicted)],[280,'Наблюдение',observations[n]?.map(v=>[v,1])]]){
   label(x,18,name);
   fig.append(svg('path',{d:'M'+(x-28)+' 34 v150 a28 27 0 0 0 56 0 V34 Z',fill:'#304755',stroke:'#88a9b5','stroke-width':1.3}),
    svg('ellipse',{cx:x,cy:34,rx:28,ry:4,fill:'#1b3341',stroke:'#99bac9'}),
    svg('path',{d:'M'+(x-21)+' 43 V180',stroke:'#5b7987','stroke-width':3}));
   if(!distribution){label(x,125,'?');continue}
   for(const [v,count] of distribution){
     const y=row(v);
     for(const [h,opacity] of [[15,.13],[9,.35],[4,1]])fig.append(svg('rect',{x:x-26,y:y-h/2,width:52,height:h,fill:'#ffde9a',opacity}));
     if(x===143)label(x+34,y+4,count+'/'+predicted.length,'start');
   }
 }
 return fig;
}
export function inheritance(stop){
 const box=node('details','bio-inherit ex-panel');
 const heading=node('summary','','Как доказали, что каждая копия сохраняет одну цепь?');
 const body=node('div','bio-inherit-body'),view=node('section'),readings=node('section'),note=node('p','muted');
 const review=node('div','ex-panel'),answer=node('p','muted');
 answer.setAttribute('role','status');
 let model=0,n=1,selected;
 const buttons=models.map(([title],index)=>action(title,()=>{model=index;paint()}));
 const gens=[0,1,2,3,4].map(i=>action(String(i),()=>{n=i;paint()}));
 const checks=models.map(([title],i)=>action(title,()=>{selected=i;paint()}));
 const key=append(node('div','bio-strand-key'),node('span','','Исходная метка'),node('span','','Новый материал'));
 function paint(){
   buttons.forEach((b,i)=>pressed(b,i===model));gens.forEach((b,i)=>pressed(b,i===n));checks.forEach((b,i)=>pressed(b,i===selected));
   const distribution=populations(model,n);
   note.textContent=models[model][1];
   view.replaceChildren(node('h4','','Молекулы ДНК · '+distribution.length),tracks(model,n),key,
     p('Каждая лесенка — фрагмент одной молекулы. Цвет показывает, какой материал сохранился от исходной ДНК. Длины условны.'));
   readings.replaceChildren(node('h4','','Плотность ДНК'),density(distribution,n),
     p(n===0?'До копирования вся ДНК тяжёлая. Здесь три гипотезы совпадают.':
       n===1?['Две отдельные полосы противоречат одной наблюдаемой полосе.','Промежуточная плотность совпадает. Сравни с гипотезой «По участкам».','Результат тот же, что в модели «По цепи». Для различения нужен второй цикл.'][model]:
       n===2?['Тяжёлая полоса по-прежнему предсказывается, но её нет среди наблюдений.','Половина молекул гибридная, вторая половина лёгкая. Обе полосы совпали с наблюдением.','Модель даёт одну полосу ближе к лёгкой. В опыте видны две разные полосы.'][model]:
       'Здесь показан только прогноз модели. Объясни, почему доля исходного материала падает вдвое за цикл.'));
   answer.textContent=selected===undefined?'':[
     'Проверь первый цикл. Если бы исходная молекула оставалась целой, тяжёлая полоса сохранилась бы.',
     'Верно. Первый цикл исключил сохранение исходной молекулы целиком. Во втором появились лёгкая и промежуточная полосы. Это отличает сохранение целых цепей от распределения участков.',
     'Одна промежуточная полоса согласуется с первым циклом. Проверь второй. При равномерном распределении участков получилась бы всего одна полоса.'
   ][selected];
 }
 box.ontoggle=()=>{if(box.open)stop()};
 body.append(view,readings);
 review.append(node('h4','','Какая гипотеза объясняет оба наблюдения?'),controls('Вывод по двум циклам',...checks),answer);
 box.append(heading,append(node('div','discovery-row'),node('strong','','Опыт Мезельсона и Сталя · 1958'),bioHistory(()=> 'replication')),
   p('Исходная ДНК содержит тяжёлый азот ¹⁵N, новый материал — лёгкий ¹⁴N. В одном цикле каждая молекула удваивается. Сравни предсказания с упрощённой схемой опубликованных наблюдений.'),
   controls('Гипотеза',...buttons),note,append(node('div','bio-generations'),node('strong','','Цикл'),controls('Число удвоений',...gens)),body,
   p('Полоса объединяет молекулы одинаковой плотности. Дробь рядом с ней показывает их долю в прогнозе. Яркость условна. Положение полосы зависит от доли тяжёлой метки.'),review,
   link('Первичная публикация · PNAS, 1958','https://doi.org/10.1073/pnas.44.7.671'));
 paint();return box;
}
