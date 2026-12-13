import {append,node,button,svg} from './substance-ui.js';
import {speciesCount} from './chemistry-lab-evidence.js';

function term(formula){
  const [,n,s]=formula.match(/^(\d*)(.+)$/);
  const atoms=speciesCount(s.replace(/\([а-я.]+\)/g,''));
  delete atoms.заряд;
  return {formula,atoms,n:Number(n||1)};
}
export const inventory=e=>[e.before,e.after].map(side=>side.map(term));

const questions={
  chalk:['Ca','Почему кальций выпал в осадок, хотя натрий остался в растворе?'],
  bubbles:['C','Почему часть углерода остаётся в растворе после выделения газа?'],
  neutral:['O','Почему в записи с гидроксонием образуются две молекулы воды?'],
  silver:['Ag','Откуда берётся металл на ветвях кристаллов?'],
  copper:['Cu','Откуда берётся красноватый налёт на железе?'],
  lime:['Mg','Куда переходит магний, когда взвесь становится прозрачной?'],
  iodine:['I','Куда исчезает окраска иода?'],
  limewater:['C','Как углерод из газа оказывается в осадке?'],
  'excess-co2':['C','Почему на один ион кальция получается два гидрокарбонат-иона?'],
  baking:['Na','Улетает ли натрий с газообразными продуктами?'],
  'hydration-heat':['O','Почему для формулы Ca(OH)₂ нужны оба реагента?'],
  'zinc-cell':['Cu','Почему масса медного электрода увеличивается?']
};
const explanations={
  chalk:'Ca²⁺ входит в малорастворимый CaCO₃. Ионы Na⁺ и Cl⁻ остаются в воде.',
  bubbles:'В сокращённой записи уксусная кислота отдаёт протон. Два атома C её углеродного скелета остаются в ацетат-ионе, а гидрокарбонат даёт CO₂.',
  neutral:'У H₃O⁺ и OH⁻ по одному атому O. После передачи протона каждый оказывается в составе молекулы воды.',
  silver:'Два иона Ag⁺ из раствора принимают по одному электрону. Один атом Cu отдаёт оба электрона и переходит в раствор. Ионы NO₃⁻ сохраняются.',
  copper:'Ион Cu²⁺ принимает два электрона от железа и становится атомом металла на пластинке.',
  lime:'Магний переходит из малорастворимого гидроксида в раствор в виде гидратированного Mg²⁺.',
  iodine:'Из I₂ получаются два бесцветных в разбавленном растворе иона I⁻. Элемент остаётся в системе.',
  limewater:'Растворённый CO₂ взаимодействует со щёлочью. Карбонат-ион с Ca²⁺ образует осадок.',
  'excess-co2':'Один атом C даёт исходный карбонат, второй поступает с CO₂. Два HCO₃⁻ вместе компенсируют заряд одного Ca²⁺.',
  baking:'Оба атома Na остаются в твёрдом карбонате. Масса остатка уменьшается за счёт CO₂ и водяного пара.',
  'hydration-heat':'В записи один атом O поступает с CaO, второй — с водой. В продукте две гидроксильные группы.',
  'zinc-cell':'На катоде Cu²⁺ принимает два электрона и переходит в металлическую медь. По проводу приходят электроны.'
};

export function trace(r,e,s){
  const sides=inventory(e),[key,question]=questions[r.id];
  const elements=Object.keys(Object.assign({},...sides[0].map(t=>t.atoms)));
  const box=node('section','cl-trace'),buttons=node('div','cl-actions'),figure=node('div'),detail=node('p','cl-text');
  const controls=elements.map(symbol=>button(symbol,()=>{s.trace=symbol;paint()},'tool-btn cl-control'));
  buttons.append(...controls);
  function paint(){
    const symbol=s.trace??key;
    controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(elements[i]===symbol)));
    const total=side=>side.reduce((n,t)=>n+t.n*(t.atoms[symbol]||0),0);
    const count=total(sides[0]);
    const height=72+Math.max(...sides.map(side=>side.length))*47;
    const g=svg('svg',{viewBox:'0 0 392 '+height,role:'img','aria-label':symbol+' · '+sides.map(side=>side.map(t=>t.formula+' — '+t.n*(t.atoms[symbol]||0)).join(', ')).join('. После реакции ')});
    const label=(x,y,text,fill='#dce7f4',size=17)=>g.append(svg('text',{x,y,fill,'font-size':size,'text-anchor':'middle'},text));
    const accent='#8fecd5';
    for(const [k,side] of sides.entries()){
      const x=k?304:88;
      label(x,23,(k?'После':'До')+' · '+total(side)+' '+symbol,accent);
      const step=(height-48)/side.length;
      side.forEach(({formula,n,atoms},i)=>{
        const y=40+step*(i+.5),amount=(atoms[symbol]||0)*n;
        if(amount){
          const from=k?213:162,to=k?230:179;
          g.append(svg('path',{d:'M'+from+' '+(k?height/2+14:y)+' C196 '+(k?height/2+14:y)+' 196 '+(k?y:height/2+14)+' '+to+' '+(k?y:height/2+14),stroke:accent,'stroke-width':3+amount/count*6,fill:'none'}));
        }
        g.append(svg('rect',{x:x-74,y:y-20,width:148,height:40,rx:9,fill:amount?'#173e41':'#152237',stroke:amount?'#68bbaf':'#31435c'}));
        label(x-17,y+6,formula,amount?'#f0fffc':'#acb8ca',formula.length>9?14:16);
        label(x+55,y+6,String(amount),amount?accent:'#91a3bd');
      });
    }
    g.append(svg('circle',{cx:196,cy:height/2+14,r:19,fill:'#24334b',stroke:accent}));
    label(196,height/2+20,symbol,accent,16);
    figure.replaceChildren(g);
    detail.textContent=symbol===key?explanations[r.id]:'Числа справа от формул показывают вклад в общий баланс '+symbol+'. Коэффициент умножает число атомов в одной частице.';
  }
  paint();
  return append(box,node('h4','',question),buttons,figure,detail,node('small','','Числа у формул — количество атомов выбранного элемента по уравнению. Линии показывают общий баланс. Определить путь отдельного атома по балансу нельзя.'));
}

export function cancelIons(r,e,s){
  const sides=e.full.split(/ [→⇄] /).map(side=>side.split(' + '));
  const common=sides[0].filter(f=>sides[1].includes(f));
  const selected=s.cancelled??=new Set();
  const box=append(node('section','cl-ion-task'),node('h4','','Сократи ионное уравнение'),node('p','','Отметь частицы, которые остались в растворе без изменения. Если таких нет, сразу проверь ответ.'));
  const feedback=node('p','cl-feedback'),result=node('div');
  feedback.setAttribute('role','status');
  const buttons=[];
  function paint(){
    feedback.textContent='';result.replaceChildren();
    for(const b of buttons)b.setAttribute('aria-pressed',String(selected.has(b.textContent)));
  }
  sides.forEach((side,i)=>{
    const row=node('div','cl-actions');
    for(const f of side){
      const b=button(f,()=>{
        if(selected.has(f))selected.delete(f);else selected.add(f);
        paint();
      },'tool-btn cl-control');
      buttons.push(b);row.append(b);
    }
    box.append(append(node('div','cl-entry'),node('strong','',i?'Справа':'Слева'),row));
  });
  const check=button('Проверить сокращение',()=>{
    const wrong=[...selected].find(f=>!common.includes(f));
    feedback.textContent=wrong?wrong+' участвует в превращении. Сверь состав, заряд и состояние частицы с обеих сторон.':
      common.some(f=>!selected.has(f))?'Ещё есть одинаковые ионы с обеих сторон. Проверь их коэффициенты.':
      common.length?'Верно. Ионы-наблюдатели остались в растворе.':'Верно. Здесь нет одинаковых частиц для сокращения.';
    result.replaceChildren();
    if(!wrong&&common.length===selected.size)result.append(node('div','cl-eq',r.ionic),node('p','cl-text',r.spectator));
  });
  paint();return append(box,check,feedback,result);
}
