import {append,node,p,action,pressed,controls,link} from './explorer-ui.js';

export function guide(data,official,open){
 const [short,long,points,minutes]=data.summary;
 const box=node('details','oge-origin exam-guide');
 const panel=node('section','eg-case');
 const nav=node('details','oge-origin');
 nav.append(node('summary','','Разделы кодификатора · перейти к уроку'),p('Номера относятся к разделам ФИПИ. По каждой ссылке открывается один из уроков для повторения.'));
 for(const [i,[name,id]] of data.chapters.entries())nav.append(action((i+1)+' · '+name,()=>open(id)));
 const tabs=data.drills.map(([id],i)=>action('Задание '+id,()=>show(i)));
 const cases=data.drills.map(([id,max,name,topic,prompt,table,steps])=>{
   const body=node('div','eg-drill');
   const grid=node('table');
   for(const [i,row] of table.entries()){
     const tr=node('tr');
     for(const value of row)tr.append(node(i===0?'th':'td','',String(value)));
     grid.append(tr);
   }
   const status=node('strong'),checkpoints=[];
   const refresh=()=>{
     const solved=checkpoints.filter(Boolean).length;
     status.textContent=solved===steps.length?'Все шаги пройдены. Попробуй записать полное обоснование без подсказок.':'Пройдено шагов · '+solved+' из '+steps.length;
   };
   body.append(node('h3','',name),p('Авторская тренировка по линии '+id+'. Максимум в КИМ — '+max+'. Шаги ниже служат для самопроверки, экзаменационные баллы здесь не выставляются.'),node('p','',prompt),grid);
   for(const [i,[question,correct,hint,why]] of steps.entries()){
     const form=node('form','eg-step'),label=node('label'),input=node('input'),answer=node('p','eg-response');
     input.inputMode='decimal';input.autocomplete='off';input.required=true;
     label.append(node('span','',(i+1)+'. '+question),input);
     answer.setAttribute('role','status');
     const submit=node('button','tool-btn','Проверить');
     submit.type='submit';
     form.append(label,submit,answer);
     form.onsubmit=e=>{
       e.preventDefault();
       const raw=input.value.trim().replace(',','.');
       const ok=typeof correct==='string'?raw===correct:/^\d+(?:\.\d+)?$/.test(raw)&&Number(raw)===correct;
       checkpoints[i]=ok;refresh();
       answer.classList.toggle('eg-ok',ok);
       answer.textContent=ok?'Верно. '+why:'Попробуй ещё раз. '+hint;
     };
     input.oninput=()=>{checkpoints[i]=false;answer.textContent='';refresh()};
     body.append(form);
   }
   refresh();
   body.append(status,action('Повторить тему в курсе',()=>open(topic)));
   return body;
 });
 function show(i){
   tabs.forEach((b,j)=>pressed(b,i===j));panel.replaceChildren(cases[i]);
 }
 box.append(node('summary','','Экзамен 2027 · требования и тренировка'),
   node('strong','',(short+long)+' заданий · '+minutes+' мин · максимум первичных баллов — '+points),
   p('Краткий ответ — '+short+'. Развёрнутый ответ — '+long+'. '+data.note),
   link('Спецификация, кодификатор и демоверсия с критериями · ФИПИ (ZIP)',official),nav,controls('Выбери линию экзамена',...tabs),panel);
 show(0);return box;
}
