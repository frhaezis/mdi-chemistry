import {append,node,p,action,link} from './explorer-ui.js';
import {formulaKeys} from './formula-keys.js';
import {examFigure} from './exam-figures.js';

const anyOrder={chemistry:[1,3,4,11,12,13,18],biology:[7,11,15,17,18],physics:[5,9,14,18,20]};
const sorted=text=>[...text].sort().join('');
function rules(subject,id,max,extended,unordered){
 if(extended)return 'Запиши обоснование до подсказок. Сравни каждый пункт с образцом. Проверка шагов не оценивает полноту развёрнутого ответа.';
 if(max===1)return 'Для полного балла нужен весь ответ без ошибок.'+(unordered?' Порядок цифр свободный.':'');
 if(unordered)return 'Порядок цифр свободный. Полный набор даёт 2 балла. Одна замена, один пропуск или один лишний символ — 1 балл.';
 if(subject==='biology'&&[8,12,16].includes(id))return 'Важна последовательность. Совпадение даёт 2 балла, до двух неверных позиций — 1 балл. За превышение длины снимают ещё балл, минимум — 0.';
 return 'Порядок важен. За полное совпадение дают 2 балла, за одну ошибочную позицию — 1. При превышении длины — 0.';
}
function review(title,...children){
 return append(node('details','eg-review'),node('summary','',title),...children);
}
function workedSolution(steps,extended){
 const list=node('ol','eg-solutions');
 for(const [question,correct,,why] of steps){
   const item=node('li');
   if(extended){
     const tick=node('input');tick.type='checkbox';
     item.append(append(node('label'),tick,node('span','',why)));
   }else item.append(node('p','',why));
   item.append(node('small','','Ответ на шаг · '+String(correct).replace('.',',')));
   list.append(item);
 }
 return review(extended?'Образец решения и самопроверка':'Разбор решения',
  ...(extended?[p('Отметь рассуждения, которые есть в твоей записи. Число отметок не равно баллу эксперта.')]:[]),list);
}
export function guide(data,official,open,subject,lessons,exam){
 const [short,long,points,minutes]=data.summary;
 const box=node('details','oge-origin exam-guide eg-training');
 const panel=node('section','eg-case');
 const nav=review('Разделы кодификатора',p('В каждом разделе можно открыть один из уроков курса.'));
 for(const [i,[name,id]] of data.chapters.entries())nav.append(action((i+1)+' · '+name,()=>open(id)));
 const select=node('select');
 select.setAttribute('aria-label','Выбери номер задания');
 const done=new Set(),cached=new Map(),progress=node('span','eg-count');
 const groups=[node('optgroup'),node('optgroup')];
 groups[0].label='Краткий ответ';groups[1].label='Развёрнутый ответ';
 const options=data.drills.map(([id,,name],i)=>{
   const option=new Option('№ '+id+' · '+name,String(i));groups[Number(id>short)].append(option);return option;
 });
 select.append(...groups.filter(group=>group.children.length));
 const prev=action('←',()=>show(select.selectedIndex-1)),next=action('→',()=>show(select.selectedIndex+1));
 prev.setAttribute('aria-label','Предыдущее задание');next.setAttribute('aria-label','Следующее задание');
 select.onchange=()=>show(select.selectedIndex);
 const picker=append(node('div','eg-picker'),prev,select,next);
 function draw(index){
   const [id,max,name,topic,prompt,table,steps]=data.drills[index];
   const extended=id>short,unordered=exam==='ege'&&anyOrder[subject].includes(id);
   const body=node('div','eg-drill'),lesson=lessons[topic];
   const [theory,example]=data.focus?.[id]??[lesson.theory,lesson.example];
   const grid=node('table');
   for(const [i,row] of table.entries()){
     const tr=node('tr');
     for(const value of row)tr.append(node(i===0?'th':'td','',String(value)));
     grid.append(tr);
   }
   const status=node('strong'),checkpoints=[];
   const refresh=()=>{
     const solved=checkpoints.filter(Boolean).length,complete=solved===steps.length;
     if(complete)done.add(id);else done.delete(id);
     options[index].textContent=(complete?'✓ ':'')+'№ '+id+' · '+name;
     progress.textContent='Все шаги выполнены в '+done.size+' из '+data.drills.length+' тренировок за этот сеанс';
     status.textContent=complete?'Все шаги пройдены. '+(extended?'Сверь обоснование с образцом.':'Попробуй объяснить ход решения.'):'Пройдено шагов · '+solved+' из '+steps.length;
   };
   body.append(node('h3','','№ '+id+' · '+name),
     p((extended?'Развёрнутый':'Краткий')+' ответ · максимум в КИМ — '+max),
     review('Теория и пример',node('p','',theory),node('strong','','Пример'),node('p','',example)),
     node('p','',prompt));
   const figure=exam==='ege'&&examFigure(subject,id);
   if(figure)body.append(figure);
   body.append(grid);
   if(extended){
     const scratch=node('textarea');scratch.rows=4;
     scratch.placeholder='Запиши ход решения и вывод…';
     body.append(append(node('label','eg-draft'),node('strong','','Твоё решение · до перезагрузки'),scratch));
     if(subject==='chemistry')body.append(formulaKeys(scratch));
   }
   body.append(p(rules(subject,id,max,extended,unordered)));
   for(const [i,[question,correct,hint,why]] of steps.entries()){
     const form=node('form','eg-step'),label=node('label'),input=node('input'),answer=node('p','eg-response');
     input.inputMode=typeof correct==='number'?'decimal':/^\d+$/.test(correct)?'numeric':'text';
     input.autocomplete='off';input.required=true;
     label.append(node('span','',(steps.length===1?'':(i+1)+'. ')+question),input);
     answer.setAttribute('role','status');
     const submit=node('button','tool-btn','Проверить');
     submit.type='submit';form.append(label,submit,answer);
     form.onsubmit=e=>{
       e.preventDefault();
       const raw=input.value.trim().toLowerCase().replace(',','.');
       const ok=typeof correct==='string'?(unordered?sorted(raw)===sorted(correct):raw===correct):/^\d+(?:\.\d+)?$/.test(raw)&&Number(raw)===correct;
       checkpoints[i]=ok;refresh();
       answer.classList.toggle('eg-ok',ok);
       answer.textContent=ok?'Верно. '+why:'Попробуй ещё раз. '+hint;
     };
     input.oninput=()=>{checkpoints[i]=false;answer.classList.remove('eg-ok');answer.textContent='';refresh()};
     body.append(form);
   }
   refresh();
   body.append(status,workedSolution(steps,extended),action('Повторить тему в курсе',()=>open(topic)));
   return body;
 }
 function show(i){
   if(i<0||i>=options.length)return;
   select.selectedIndex=i;prev.disabled=i===0;next.disabled=i===options.length-1;
   if(!cached.has(i))cached.set(i,draw(i));
   panel.replaceChildren(cached.get(i));
 }
 box.append(node('summary','','Экзамен 2027 · требования и тренировка'),
   node('strong','','Вариант '+(exam==='ege'?'ЕГЭ':'ОГЭ')+' · '+(short+long)+' заданий · '+minutes+' мин · до '+points+' первичных баллов'),
   p('Краткий ответ — '+short+'. Развёрнутый ответ — '+long+'. '+data.note),
   link('Спецификация, кодификатор и демоверсия ФИПИ (ZIP)',official),nav,
   node('h3','','Авторские тренировки · '+data.drills.length),picker,progress,panel);
 show(0);return box;
}
