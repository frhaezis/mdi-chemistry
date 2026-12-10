import {append,node,p,action} from './explorer-ui.js';

const exercises=[
  {name:'Опыт с листьями',question:'Одинаковые растения стояли на свету при одной температуре. Почву закрыли плёнкой. По таблице объясни, какой вывод можно сделать о потере воды листьями. Назови одну причину, по которой нужны повторы.',
    table:[['Состояние листьев','Потеря массы за 2 часа'],['Обе поверхности открыты','4,8 г'],['Нижняя поверхность покрыта вазелином','1,2 г']],
    criteria:['Сравнил потерю массы в двух группах при одинаковых условиях.','Связал уменьшение потери с перекрытием испарения через нижнюю поверхность листа.','Указал, что повторения позволяют оценить разброс и влияние случайных различий.'],
    solution:'При закрытой нижней поверхности растение потеряло в четыре раза меньше массы. Это согласуется с испарением воды через устьица снизу. Для проверки вывода следует сравнить несколько растений в каждой группе.'},
  {name:'Расчёт рациона',question:'В порции 150 г каши и 100 г йогурта. Сколько килокалорий в порции? Запиши число.',
    table:[['Продукт','ккал на 100 г'],['Каша','110'],['Йогурт','65']],answers:['230'],
    solution:'Каша даёт 110 × 1,5 = 165 ккал. Вместе с йогуртом получается 165 + 65 = 230 ккал.'},
  {name:'Последовательность',question:'Расположи события малого круга кровообращения по ходу движения крови. Запиши четыре цифры подряд.',
    items:['1. Кровь поступает в левое предсердие.','2. Правый желудочек сокращается.','3. В капиллярах лёгких кровь отдаёт углекислый газ и получает кислород.','4. Кровь поступает в лёгочный ствол.'],answers:['2431'],
    solution:'Правый желудочек → лёгочный ствол → сосуды лёгких и их капилляры → лёгочные вены → левое предсердие.'},
  {name:'Соответствие',question:'Соотнеси признаки A, Б, В с тканями. 1 — ксилема, 2 — флоэма. Запиши три цифры в порядке АБВ.',
    items:['А. В составе есть ситовидные трубки.','Б. По сосудам переносится вода из корней.','В. Переносит сахара из листьев к растущим плодам.'],answers:['212'],
    solution:'Ситовидные трубки проводят органические вещества и относятся к флоэме. Воду и минеральные соли из корня проводит ксилема.'},
  {name:'Чтение графика',question:'График показывает число проросших семян из 20 при разной температуре. На сколько семян различаются результаты при 20 °C и 30 °C? Запиши число.',graph:true,answers:['6'],
    solution:'При 20 °C проросли 16 семян, при 30 °C — 10. Разность равна 6. Максимальный результат среди измеренных значений приходится на 20 °C.'},
  {name:'Работа с текстом',question:'Прочитай наблюдение. Каким путём изоляция могла привести к различиям между популяциями? Укажи два звена объяснения.',
    passage:'Река сменила русло и разделила популяцию наземных улиток. Улитки редко преодолевают воду. На одном берегу почва светлая, на другом тёмная. Птицы чаще находят улиток с контрастной окраской раковины. Окраска наследуется.',
    criteria:['Указал снижение обмена генами между берегами.','Связал выживание и размножение менее заметных особей с изменением частоты наследственных вариантов окраски за много поколений.'],
    solution:'Через реку особи переходят редко, поэтому обмен генами ослабевает. На разных берегах преимущество имеют разные наследственные окраски. Их носители чаще оставляют потомство, и частоты вариантов расходятся.'}
];

function graph(){
  const ns='http://www.w3.org/2000/svg';
  function el(tag,attrs,text){
    const elem=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(attrs))elem.setAttribute(key,value);
    if(text!==undefined)elem.textContent=text;
    return elem;
  }
  const svg=el('svg',{viewBox:'0 0 380 175',role:'img','aria-label':'Число проростков при 10 °C — 4, при 20 °C — 16, при 30 °C — 10, при 40 °C — 2.'});
  svg.style.maxWidth='440px';svg.style.width='100%';
  svg.append(el('text',{x:7,y:16,fill:'currentColor'},'Проросло семян, шт.'));
  for(const n of [0,4,8,12,16,20]){
    const y=135-n*5;
    svg.append(el('line',{x1:35,x2:351,y1:y,y2:y,stroke:'#456268'}),el('text',{x:7,y:y+4,fill:'currentColor'},n));
  }
  const data=[4,16,10,2];
  svg.append(el('polyline',{points:data.map((n,i)=>(62+i*84)+','+(135-5*n)).join(' '),fill:'none',stroke:'#9edbc1','stroke-width':3}));
  data.forEach((n,i)=>{
    const x=62+i*84;
    svg.append(el('circle',{cx:x,cy:135-n*5,r:4,fill:'#fff'}),el('text',{x,y:156,'text-anchor':'middle',fill:'currentColor'},(i+1)*10+' °C'));
  });
  return svg;
}

export function examWorkshop(holder,back){
  const title=node('h2','','Практикум по формату ОГЭ');title.tabIndex=-1;
  const nav=node('div','oge-case-footer'),deck=node('section','oge-case');
  holder.replaceChildren(action('← К чеклисту',back),title,p('Авторские задачи. В развёрнутых ответах сравни своё объяснение с критериями.'),nav,deck);
  const drafts=exercises.map(()=>({answer:'',checked:false,criteria:[]}));
  const tabs=exercises.map((ex,i)=>action(ex.name,()=>render(i)));
  nav.append(...tabs);
  function render(i){
    const ex=exercises[i],draft=drafts[i];
    tabs.forEach((tab,k)=>tab.setAttribute('aria-pressed',String(i===k)));
    deck.replaceChildren(node('h3','',ex.name));
    if(ex.passage)deck.append(node('blockquote','oge-example',ex.passage));
    if(ex.graph)deck.append(graph());
    if(ex.table){
      const table=node('table');
      ex.table.forEach((row,r)=>table.append(append(node('tr'),...row.map(value=>node(r?'td':'th','',value)))));
      deck.append(table);
    }
    if(ex.items)deck.append(append(node('ul'),...ex.items.map(text=>node('li','',text))));
    const input=node(ex.criteria?'textarea':'input');
    if(ex.criteria)input.rows=4;
    else{input.type='text';input.inputMode='numeric';}
    input.value=draft.answer;
    const label=append(node('label'),node('p','',ex.question),input);
    const feedback=node('div','oge-feedback');feedback.setAttribute('aria-live','polite');
    function evaluate(){
      feedback.replaceChildren();
      if(!input.value.trim()){feedback.append('Сначала введи ответ.');return;}
      if(ex.criteria){
        feedback.append(node('h4','','Пример ответа'),p(ex.solution),node('h4','','Что есть в твоём объяснении?'));
        ex.criteria.forEach((criterion,k)=>{
          const box=node('input');box.type='checkbox';box.checked=Boolean(draft.criteria[k]);
          box.onchange=()=>draft.criteria[k]=box.checked;
          feedback.append(append(node('label','oge-criterion'),box,node('span','',criterion)));
        });
      }else{
        const ok=ex.answers.includes(input.value.replace(/\s+/g,''));
        feedback.dataset.result=ok?'correct':'retry';
        feedback.append(ok?'Верно. '+ex.solution:'Ответ пока не совпадает. Проверь ход решения.');
        if(!ok)feedback.append(action('Разобрать решение',()=>feedback.replaceChildren(p(ex.solution))));
      }
      draft.checked=true;
    }
    input.oninput=()=>{draft.answer=input.value;draft.checked=false;draft.criteria=[];feedback.replaceChildren();};
    deck.append(label,node('p'),action(ex.criteria?'Сравнить с критериями':'Проверить',evaluate),feedback);
    if(draft.checked)evaluate();
  }
  render(0);title.focus();
}
