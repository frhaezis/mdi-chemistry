import {formulaKeys} from './formula-keys.js';
import {guide} from './exam-reasoning.js';
import {append,node,p,action} from './explorer-ui.js';

function number(raw){
  const value=raw.trim().replace(',','.').replace('−','-');
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)?Number(value):NaN;
}

function extension(task,draft){
  const section=node('section','oge-transfer');
  const field=node('input');field.type='text';field.inputMode='decimal';field.value=draft.second;
  const feedback=node('div','oge-feedback');feedback.setAttribute('role','status');
  function evaluate(){
    const n=number(field.value);
    draft.rechecked=true;
    const ok=Math.abs(n-task.answer)<1e-8;
    feedback.dataset.result=ok?'correct':'retry';
    feedback.replaceChildren(!Number.isFinite(n)?'Введи число.':ok?'Верно. '+task.why:task.hint);
    if(!ok&&Number.isFinite(n)){
      feedback.append(action('Сверить решение',()=>feedback.replaceChildren(p(task.why))));
    }
  }
  field.oninput=()=>{draft.second=field.value;draft.rechecked=false;feedback.replaceChildren()};
  field.onkeydown=e=>{if(e.key==='Enter')evaluate()};
  section.append(node('h4','','А если изменить условие?'),
    append(node('label'),node('p','',task.question),field,node('span','',task.unit?' '+task.unit:'')),
    action('Проверить новый ответ',evaluate),feedback);
  if(draft.rechecked)evaluate();
  return section;
}

export function renderWorkshop(holder,back,exercises,exam,graph,subject){
  const title=node('h2','','Практикум по формату '+exam);title.tabIndex=-1;
  const nav=node('div','oge-case-footer'),deck=node('section','oge-case');
  holder.replaceChildren(action('← К чеклисту',back),title,p('Авторские задачи. В развёрнутых ответах сравни своё объяснение с критериями.'),nav,deck);
  const drafts=exercises.map(()=>({answer:'',checked:false,criteria:[],second:'',rechecked:false}));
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
    const prompt=node('p','',ex.question);
    input.setAttribute('aria-label',ex.question);
    const label=append(node('label'),node('span','','Итоговый ответ'),input);
    const feedback=node('div','oge-feedback');feedback.setAttribute('aria-live','polite');
    const next=node('div');
    function extend(){
      if(ex.transfer)next.replaceChildren(extension(ex.transfer,draft));
    }
    function evaluate(){
      feedback.replaceChildren();next.replaceChildren();
      if(!input.value.trim()){feedback.append('Сначала введи ответ.');return;}
      if(ex.criteria){
        feedback.append(node('h4','','Пример ответа'),p(ex.solution),node('h4','','Что есть в твоём объяснении?'));
        const count=p('');
        const score=()=>{
          const done=draft.criteria.filter(Boolean).length;
          count.textContent='Самопроверка · '+done+' из '+ex.criteria.length+
            (done<ex.criteria.length?'. Дополни объяснение по оставшимся пунктам.':'. Все пункты отмечены.');
        };
        ex.criteria.forEach((criterion,k)=>{
          const box=node('input');box.type='checkbox';box.checked=Boolean(draft.criteria[k]);
          box.onchange=()=>{draft.criteria[k]=box.checked;score()};
          feedback.append(append(node('label','oge-criterion'),box,node('span','',criterion)));
        });
        score();feedback.append(count);extend();
      }else{
        const value=exam==='ЕГЭ'?number(input.value):input.value.replace(/\s+/g,'');
        const ok=ex.answers.some(answer=>exam==='ЕГЭ'?Number(answer)===value:answer===value);
        const invalid=exam==='ЕГЭ'?!Number.isFinite(value):!/^[0-9]+$/.test(value);
        feedback.dataset.result=ok?'correct':'retry';
        const hint=invalid?'Проверь формат ответа. Введи только число.':
          Object.hasOwn(ex.diagnosis??{},value)?ex.diagnosis[value]:ex.hint;
        feedback.append(ok?'Верно. '+ex.solution:hint);
        if(ok)extend();
        else feedback.append(action('Разобрать решение',()=>{feedback.replaceChildren(p(ex.solution));extend()}));
      }
      draft.checked=true;
    }
    if(!ex.criteria)input.onkeydown=e=>{if(e.key==='Enter')evaluate()};
    input.oninput=()=>{draft.answer=input.value;draft.checked=false;draft.criteria=[];feedback.replaceChildren();next.replaceChildren();};
    deck.append(prompt,guide(ex.name,draft,input),label,...(ex.criteria&&subject==='chemistry'?[formulaKeys(input)]:[]),node('p'),action(ex.criteria?'Сравнить с критериями':'Проверить',evaluate),feedback,next);
    if(draft.checked)evaluate();
  }
  render(0);title.focus();
}
