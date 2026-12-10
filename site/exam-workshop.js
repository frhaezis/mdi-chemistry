import {append,node,p,action} from './explorer-ui.js';

export function renderWorkshop(holder,back,exercises,exam,graph){
  const title=node('h2','','Практикум по формату '+exam);title.tabIndex=-1;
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
    else{input.type='text';input.inputMode=ex.decimal?'decimal':'numeric';}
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
        const value=input.value.trim().replace(',','.');
        const ok=exam==='ЕГЭ'
          ? /^[+-]?\d+(?:\.\d+)?$/.test(value)&&ex.answers.some(answer=>Number(answer)===Number(value))
          : ex.answers.includes(value.replace(/\s+/g,''));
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
