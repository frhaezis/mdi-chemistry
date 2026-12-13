import {append,node,button} from './substance-ui.js';

const halves={
 silver:['Cu → Cu²⁺ + 2e⁻','Ag⁺ + e⁻ → Ag',1],
 copper:['Fe → Fe²⁺ + 2e⁻','Cu²⁺ + 2e⁻ → Cu',2],
 'zinc-cell':['Zn → Zn²⁺ + 2e⁻','Cu²⁺ + 2e⁻ → Cu',2],
 iodine:['C₆H₈O₆ → C₆H₆O₆ + 2H⁺ + 2e⁻','I₂ + 2e⁻ → 2I⁻',2]
};
export function transfer(r,state){
  const [donate,accept,received]=halves[r.id];
  const n=state.multipliers??=[1,1];
  const panel=node('section','cl-transfer'),feedback=node('p','cl-feedback'),result=node('div','cl-entry');
  feedback.setAttribute('role','status');
  const controls=[],outputs=[];
  panel.append(node('h4','','Уравняй число электронов'),node('p','cl-text','Измени множители целых полуреакций. Один кружок соответствует одному электрону. Подбери наименьшие целые множители.'));
  for(const [i,half] of [donate,accept].entries()){
    const name=i?'Принято':'Отдано';
    const row=node('div','cl-actions'),meter=node('div','cl-meter');
    const buttons=[];
    for(const k of [1,2,3,4]){
      const b=button('×'+k,()=>{n[i]=k;state.transferChecked=false;paint()},'tool-btn cl-control');
      b.setAttribute('aria-label',(i?'Восстановление':'Окисление')+' ×'+k);
      row.append(b);buttons.push(b);
    }
    controls.push(buttons);
    const total=node('strong');
    outputs.push({meter,total,name});
    panel.append(append(node('section','cl-half'),node('strong','',half),row,total,meter));
  }
  function paint(){
    const a=2*n[0],b=received*n[1];
    outputs.forEach(({meter,total,name},i)=>{
      const count=i?b:a;
      total.textContent=name+' · '+count+'e⁻';
      controls[i].forEach((el,j)=>el.setAttribute('aria-pressed',String(j+1===n[i])));
      meter.replaceChildren();
      for(let j=0;j<Math.max(a,b);j++){
        const token=node('span',j>=count?'missing':j>=Math.min(a,b)?'excess':'','−');
        token.setAttribute('aria-hidden','true');meter.append(token);
      }
    });
    result.replaceChildren();
    feedback.textContent='';
    if(!state.transferChecked)return;
    if(a!==b)feedback.textContent=a>b?'Остаётся без получателя '+(a-b)+'e⁻. Сколько электронов принимает одна частица '+r.oxidizer+'?':
      'Не хватает '+(b-a)+'e⁻. Сравни число частиц восстановителя и окислителя.';
    else if(n[0]!==1)feedback.textContent='Электроны уравнены. Сократи оба множителя в '+n[0]+' раза.';
    else{
      feedback.textContent='Верно. При сложении полуреакций два электрона сокращаются.';
      result.append(node('strong','','Электронный баланс'),node('p','cl-text',r.electrons),node('div','cl-eq',r.ionic));
      if(r.id==='silver')result.append(node('p','cl-text','Два Ag⁺ требуют двух AgNO₃. Две группы NO₃⁻ остаются в растворе с одним Cu²⁺. В записи Cu(NO₃)₂ индекс 2 относится ко всей группе в скобках.'));
    }
  }
  panel.append(button('Проверить перенос',()=>{state.transferChecked=true;paint()},'tool-btn cl-control'),feedback,result);
  paint();return panel;
}
