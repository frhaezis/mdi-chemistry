import {append,node,button,svg,pressed} from './explorer-ui.js';

// Each node is the starting substrate. The centre describes the outgoing step.
const krebs=[
  ['Оксалоацетат','4C + 2C → 6C','Ацетил-КоА отдаёт ацетильную группу. Образуется цитрат.'],
  ['Цитрат','6C → 6C','Через цис-аконитат цитрат превращается в изоцитрат.'],
  ['Изоцитрат','6C → 5C + CO₂','Изоцитрат окисляется. Образуются α-кетоглутарат и НАДН.'],
  ['α-Кетоглутарат','5C → 4C + CO₂','Присоединяется КоА. Образуются сукцинил-КоА и НАДН.'],
  ['Сукцинил-КоА','ГДФ → ГТФ','КоА отделяется. Образуется сукцинат. В некоторых клетках вместо ГТФ синтезируется АТФ.'],
  ['Сукцинат','ФАД → ФАДН₂','Сукцинат окисляется до фумарата на комплексе II внутренней мембраны.'],
  ['Фумарат','+ H₂O','К двойной связи присоединяется вода. Образуется малат.'],
  ['Малат','НАД⁺ → НАДН','Малат окисляется. Оксалоацетат снова готов принять ацетильную группу.']
];
const calvin=[
  ['Рибулозо-1,5-бисфосфат','3 × 5C + 3 CO₂','Рубиско присоединяет CO₂. Три нестойкие молекулы распадаются на шесть трёхуглеродных.'],
  ['3-Фосфоглицерат','Расход · 6 АТФ','Фосфатные группы переходят с АТФ на шесть молекул 3-фосфоглицерата.'],
  ['1,3-Бисфосфоглицерат','Расход · 6 НАДФН','После восстановления образуется шесть молекул триозофосфата. Одна выходит из цикла.'],
  ['Триозофосфат','Расход · 3 АТФ','Из пяти оставшихся молекул восстанавливаются три молекулы акцептора CO₂.']
];
export function cycleDiagram(plant,select){
  const steps=plant?calvin:krebs;
  const radius=46,delta=Math.PI*2/steps.length;
  function xy(angle){return [50+radius*Math.sin(angle),50-radius*Math.cos(angle)]}
  const ring=node('div','bc-ring'),track=svg('svg',{viewBox:'0 0 100 100','aria-hidden':'true'});
  const title=node('strong'),text=node('span');
  const needle=svg('circle',{r:1.75,class:'bc-needle'});
  ring.append(track,append(node('div','bc-center'),title,text));
  const buttons=steps.map(([name],i)=>{
    const a=delta*i,[x,y]=xy(a);
    const [xa,ya]=xy(a+.092),[xb,yb]=xy(a+delta-.092),[xc,yc]=xy(a+delta/2);
    track.append(svg('path',{d:'M'+xa+' '+ya+' A46 46 0 0 1 '+xb+' '+yb}),
      svg('path',{class:'bc-tip',d:'M-3 -1.7 L0 0 L-3 1.7',transform:'translate('+xc+' '+yc+') rotate('+(a+delta/2)*180/Math.PI+')'}));
    const b=button(name,()=>select(i*4),'bc-metabolite');
    if(x<6||x>94)b.classList.add(x<6?'west':'east');
    b.style.left=x+'%';b.style.top=y+'%';ring.append(b);
    return b;
  });
  track.append(needle);
  let current;
  function draw(t){
    const moment=t/4%steps.length,i=Math.floor(moment);
    const [x,y]=xy(moment*delta);
    needle.setAttribute('cx',x);needle.setAttribute('cy',y);
    if(i===current)return;
    current=i;
    title.textContent=steps[i][1];text.textContent=steps[i][2];
    buttons.forEach((b,j)=>pressed(b,i===j));
  }
  draw(0);
  return {ring,draw,get current(){return current}};
}
const glycolysis=[
 ['Глюкоза','2 АТФ → 2 АДФ','Фруктозо-1,6-бисфосфат'],
 ['Фруктозо-1,6-бисфосфат','Расщепление и изомеризация','2 глицеральдегид-3-фосфата'],
 ['2 глицеральдегид-3-фосфата','4 АДФ → 4 АТФ  ·  2 НАД⁺ → 2 НАДН','2 пирувата']
];
export function carbonDiagram(step){
  const [start,yieldText,end]=glycolysis[step];
  return append(node('div','bc-carbon'),node('span','',start),node('strong','',yieldText),node('span','',end));
}

// A schematic marker on the projected structures. Its size, speed and
// pathway are deliberately educational, not a velocity measurement.
export function transferTrace(phase){
  if(!['entry','toGolgi','sorting','release'].includes(phase))return;
  const layer=svg('svg',{'aria-hidden':'true',class:'bc-trace'});
  const track=svg('path',{class:'bc-track'});
  const vesicle=svg('circle',{r:9,class:'bc-carrier'});
  const signals=Array.from({length:3},()=>svg('circle',{r:4.2}));
  const labels=[svg('text',{}),svg('text',{})];
  layer.append(track,vesicle,...signals,...labels);
  const names={
    entry:['Пируват','Ацетил-КоА + CO₂'],
    toGolgi:['ЭПС','Аппарат Гольджи'],
    sorting:['Цис-сторона','Транс-сторона'],
    release:['Гольджи','Мембрана']
  }[phase];
  labels.forEach((text,i)=>text.textContent=names[i]);
  let previous;
  function draw(project,w,h,time){
    let a,b;
    const origin=project('er',.7,.5),golgi=project('golgi',.4,.4);
    if(phase==='entry'){
      a=project('start');b=project('matrix');
    }else if(phase==='toGolgi'){a=origin;b=golgi}
    else if(phase==='release'){
      a=golgi;b=project('membrane',a?.[0]>w/2 ? .9 : .1,.65);
    }else if(golgi){
      const size=Math.max(19,Math.min(w,h)*.068);
      a=[golgi[0]-.25*size,golgi[1]-size];b=[golgi[0]+.25*size,golgi[1]+size];
    }
    const show=a&&b&&Math.hypot(a[0]-b[0],a[1]-b[1])>9;
    layer.style.display=show?'':'none';
    if(!show)return;
    const bend=phase==='sorting'?[.08*w,0]:[0,.13*h];
    const c=[(a[0]+b[0])/2+bend[0],(a[1]+b[1])/2+bend[1]];
    const curve='M'+a+' Q'+c+' '+b;
    if(curve!==previous){
      previous=curve;
      track.setAttribute('d',curve);
      const vertical=Math.abs(a[1]-b[1])>h*.16;
      for(const [i,n] of labels.entries()){
        const [x,y]=i?b:a;
        const upper=vertical?y<((a[1]+b[1])/2):!i;
        const d=Math.min(w/2,n.getComputedTextLength()/2+5);
        n.setAttribute('x',Math.max(d,Math.min(w-d,x)));
        n.setAttribute('y',Math.min(h-35,Math.max(33,y+(upper?-15:28))));
      }
    }
    const t=(time*.28+.26)%1;
    const u=Math.min(1,t/.8);
    const point=[0,1].map(k=>a[k]*(1-u)**2+2*u*(1-u)*c[k]+u*u*b[k]);
    const split=Math.max(0,(t-.67)/.33);
    layer.style.opacity=Math.min(1,t*8,(1-t)*10);
    const enters=phase==='entry',exit=phase==='release';
    vesicle.style.display=enters?'none':'';
    vesicle.setAttribute('r',exit?9*(1-split):9);
    vesicle.setAttribute('cx',point[0]);vesicle.setAttribute('cy',point[1]);
    for(const [i,n] of signals.entries()){
      n.style.display=enters||exit&&split>.25?'':'none';
      const shift=enters?i===2?split*22:0:split*18;
      n.setAttribute('cx',point[0]+(i-1)*7+(exit?(b[0]<w/2?-1:1):1)*shift);
      n.setAttribute('cy',point[1]+(i===1?-4:1)+(exit?(i-1)*shift:shift));
      n.classList.toggle('gas',enters&&i===2&&split>.15);
    }
  }
  return {layer,draw};
}
