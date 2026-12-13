import {solubility,solids} from './chemistry-solubility.js';
import {counts} from './chemistry-catalog.js';
import {append,node,button} from './substance-ui.js';

const profiles={
 acid:['SO₃ + H₂O → H₂SO₄ (суммарно). В промышленности SO₃ поглощают концентрированной кислотой, затем разбавляют олеум.','H₂SO₄ + 2NaOH → Na₂SO₄ + 2H₂O','Производство удобрений, электролит свинцовых аккумуляторов.','Как кислота стала промышленным продуктом','В 1746 году Джон Робак применил свинцовые камеры для производства серной кислоты. Они позволили работать с куда большими объёмами, чем стеклянные сосуды. Позже контактный процесс дал возможность получать более концентрированную кислоту.','sulfuric-acid'],
 permanganate:['В промышленности манганат калия окисляют до перманганата.','2KMnO₄ → K₂MnO₄ + MnO₂ + O₂ (разложение)','Аналитическая химия, очистка воды.','От цвета к измерению','В XIX веке Маргеритт предложил определять железо раствором перманганата. Пока в пробе остаются ионы Fe²⁺, фиолетовая окраска в кислой среде исчезает. Устойчивая бледно-розовая окраска выдаёт первый избыток реагента.','potassium-permanganate'],
 methane:['Выделение из природного газа и биогаза.','CH₄ + 2O₂ → CO₂ + 2H₂O','Сырьё для получения водорода, топливо.','Пузырьки со дна озера','В 1776 году Алессандро Вольта собирал пузырьки газа из донных отложений озера Маджоре. Он обнаружил, что газ горит. Сегодня мы знаем, что в бескислородных условиях метан могут образовывать археи.','methane'],
 ethene:['Крекинг углеводородов, например C₂H₆ → C₂H₄ + H₂.','nCH₂=CH₂ → (–CH₂–CH₂–)ₙ','Полиэтилен, управление созреванием плодов.','Что случилось с проростками','На рубеже XIX и XX веков Дмитрий Нелюбов заметил необычный рост проростков гороха в лаборатории. След привёл к этилену в светильном газе. Позднее выяснилось, что растения сами вырабатывают этот регулятор роста.','ethylene'],
 co:['При неполном сгорании углерода образуется CO.','Fe₂O₃ + 3CO → 2Fe + 3CO₂','Восстановление железа из руды. CO токсичен.','Газ, который ещё может гореть','В 1800 году Уильям Крюйкшенк установил, что угарный газ состоит из углерода и кислорода. В отличие от углекислого газа он способен дальше окисляться. В доменной печи источником кислорода для этого превращения служит оксид железа.','carbon-monoxide'],
 carbonate:['Ca²⁺ + CO₃²⁻ → CaCO₃↓','CaCO₃ + 2HCl → CaCl₂ + CO₂↑ + H₂O','Цемент, мел, наполнитель бумаги.','Воздух, запертый в камне','В XVIII веке Джозеф Блэк исследовал газ, выделявшийся из мела при действии кислоты. Его «связанный воздух» отличался от обычного воздуха. В уравнении реакции это CO₂, а углерод в нём пришёл из карбонат-иона.','calcium-carbonate'],
 fullerene:['Выделение из углеродной сажи, образующейся при испарении графита.','C₆₀ + 60O₂ → 60CO₂ (полное сгорание)','Исследования органических полупроводников.','Почему именно шестьдесят','В 1985 году команда Гарольда Крото, Роберта Кёрла и Ричарда Смолли заметила особенно сильный пик для кластера из 60 атомов углерода. Объяснением стала замкнутая оболочка из пятиугольников и шестиугольников. Её форма напомнила исследователям купола Бакминстера Фуллера.','fullerene']
};
export function profile(item){
  const [preparation,reaction,use,title,story,slug]=profiles[item.id];
  return {...item,preparation,reaction,use,history:[title,story,'Подробнее о веществе · Britannica','https://www.britannica.com/science/'+slug]};
}
export function facts(item){
  const out=node('dl','cc-facts');
  for(const [label,key] of [['Получение','preparation'],['Пример реакции','reaction'],['Применение','use']]){
    const value=append(node('dd'),node('span','cc-solution',pretty(item[key])));
    const terms=key==='use'?null:equation(item[key]);
    if(terms)value.append(practice(terms,item[key].includes('⇄')?'⇄':'→'));
    const precipitate=terms?.find(t=>t.side===1&&t.formula.endsWith('↓'))?.formula.slice(0,-1);
    if(solids[precipitate])value.append(solubility(precipitate));
    append(out,node('dt','',label),value);
  }
  return out;
}

function pretty(text){
  return text.replace(/\.(?=\d+H2O)/g,'·').replace(/([A-Za-z)])(\d+)/g,(_,a,n)=>a+[...n].map(d=>'₀₁₂₃₄₅₆₇₈₉'[d]).join(''));
}

export function equation(text){
  const raw=text.split(/ \((?=[а-яё0-9])/i)[0].replace(/[₀-₉]/g,ch=>'₀₁₂₃₄₅₆₇₈₉'.indexOf(ch));
  const sides=raw.split(/ [→⇄] /);
  if(sides.length!==2)return null;
  const terms=[];
  for(const [side,part] of sides.entries()){
    for(const token of part.split(' + ')){
      const match=token.match(/^(\d*)([A-Z(][a-zA-Z0-9()=·.]*)([↓↑]?)$/);
      if(!match)return null;
      const [,n,formula,arrow]=match;
      terms.push({side,n:Number(n||1),formula:formula+arrow,atoms:counts(formula.replaceAll('·','.'))});
    }
  }
  return terms;
}

function practice(terms,arrow){
  const panel=append(node('details','cc-balance'),node('summary','','Расставить коэффициенты'));
  const line=node('div','cc-terms'),chart=node('div'),result=node('p');
  result.setAttribute('role','status');
  const inputs=terms.map(({formula,side},i)=>{
    const input=Object.assign(node('input'),{type:'number',inputMode:'numeric',min:'1',max:'999',value:'1'});
    input.setAttribute('aria-label','Коэффициент перед '+pretty(formula));
    input.addEventListener('input',update);
    if(i)line.append(node('span','',side===terms[i-1].side?'+':arrow));
    line.append(append(node('label'),input,node('span','',pretty(formula))));
    return input;
  });
  const atoms=[...new Set(terms.flatMap(t=>Object.keys(t.atoms)))];
  function update(){
    chart.replaceChildren();
    if(inputs.some(el=>!el.value || !el.validity.valid)){
      result.textContent='Введи целые числа от 1 до 999.';return;
    }
    let mismatch='';
    for(const symbol of atoms){
      const amounts=[0,0],parts=[[],[]];
      terms.forEach(({atoms,side},i)=>{
        if(!atoms[symbol])return;
        const n=inputs[i].valueAsNumber;
        amounts[side]+=n*atoms[symbol];
        parts[side].push(n+'×'+atoms[symbol]);
      });
      const [a,b]=amounts;
      if(!mismatch && a!==b)mismatch=symbol+' · '+(a>b?'слева':'справа')+' больше на '+Math.abs(a-b)+'.';
      const row=node('div','cc-count'+(a===b?' equal':''));
      for(const [side,n] of amounts.entries()){
        const bar=node('span','',parts[side].join(' + ')+ ' = '+n);
        bar.style.setProperty('--ratio',100*n/Math.max(a,b)+'%');
        if(side)row.append(node('strong','',symbol+(a===b?' =':' ≠')));
        row.append(bar);
      }
      chart.append(row);
    }
    const gcd=(a,b)=>b?gcd(b,a%b):a;
    const divisor=inputs.map(i=>i.valueAsNumber).reduce(gcd);
    result.textContent=mismatch || (divisor>1?'Баланс верный. Сократи все коэффициенты на '+divisor+'.':'Готово! Число атомов каждого элемента совпадает.');
  }
  update();
  return append(panel,node('p','','Меняй числа перед формулами. Слева — реагенты, справа — продукты. Для каждого элемента умножь коэффициент на число его атомов в формуле.'),line,chart,result,button('Заново',()=>{inputs.forEach(i=>i.value='1');update()}));
}
