import {append,node,p,action} from './explorer-ui.js';

function shuffled(items){
  const copy=[...items];
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}

export function sectionTest(groups,lessons){
  return groups.flatMap(({topics})=>shuffled(topics).slice(0,2).map(([id,title])=>{
    const [main,other]=shuffled(lessons[id].tasks);
    const context=lessons[id].example;
    return {...main,topic:title,context,other:other&&{...other,topic:title,context}};
  }));
}

let serial=0;
export function courseLesson(holder,{title,lesson,questions,back,onStudy,reviewing=false,returnLabel}){
  const radioGroup='oge-course-answer-'+(++serial);
  const heading=node('h2','',title);
  heading.tabIndex=-1;
  holder.replaceChildren(action(reviewing?'← К первому результату':returnLabel?'← '+returnLabel:'← К чеклисту',back),heading);
  if(lesson){
    holder.append(node('p','oge-theory',lesson.theory),
      append(node('aside','oge-example'),node('strong','','Пример'),node('p','',lesson.example)));
  }
  const deck=node('div','oge-case');
  holder.append(deck);
  let index=0,firstTry=0;
  const mistakes=[];
  function render(){
    const task=questions[index];
    const label=node('legend','',task.q);
    const group=append(node('fieldset','oge-answers'),label);
    const message=node('p','oge-feedback');
    message.setAttribute('role','status');
    let checkedOnce=false;
    const fields=shuffled(task.options.map((text,i)=>({text,i}))).map(({text,i})=>{
      const input=node('input');input.type='radio';input.name=radioGroup;input.value=i;
      group.append(append(node('label'),input,node('span','',text)));
      return input;
    });
    const check=action('Проверить',()=>{
      const answer=fields.find(field=>field.checked);
      if(!answer){message.textContent='Выбери ответ.';return;}
      const correct=Number(answer.value)===task.correct;
      if(!checkedOnce){
        if(correct)firstTry++;
        else mistakes.push({task,chosen:task.options[Number(answer.value)]});
        checkedOnce=true;
      }
      message.dataset.result=correct?'correct':'retry';
      if(!correct){
        message.textContent='Попробуй ещё раз. '+task.why;
        return;
      }
      message.textContent='Верно. '+task.why;
      fields.forEach(field=>field.disabled=true);
      check.hidden=true;next.hidden=false;next.focus();
    });
    const next=action(index+1===questions.length?'Показать результат':'Следующее задание →',()=>{
      index++;
      if(index===questions.length)finish();else render();
    });
    next.hidden=true;
    const count=node('h3','','Задание '+(index+1)+' из '+questions.length);
    count.tabIndex=-1;
    deck.replaceChildren(count,...(task.topic?[p(task.topic)]:[]),...(task.context?[node('blockquote','oge-example',task.context)]:[]),group,check,message,next);
    if(index)count.focus();
  }
  function finish(){
    const result=node('h3','','Результат');result.tabIndex=-1;
    deck.replaceChildren(result,node('p','','Верно с первой попытки: '+firstTry+' из '+questions.length+'.'));
    if(mistakes.length){
      const recap=node('ul','oge-recap');
      for(const {task,chosen} of mistakes){
        recap.append(append(node('li'),node('strong','',task.topic||title),p(task.q),
          p('Первый ответ — '+chosen),p('Верный ответ — '+task.options[task.correct]),p(task.why)));
      }
      const alternate=mistakes.every(({task})=>task.other);
      const review=action(alternate?'Другие задачи по этим темам':'Повторить ошибки',()=>{
        const original=[...holder.childNodes];
        const selection=shuffled(mistakes.map(({task})=>task.other??task));
        courseLesson(holder,{title:'Работа над ошибками',questions:selection,reviewing:true,
          back:()=>{holder.replaceChildren(...original);result.focus()}});
      });
      if(!reviewing)deck.append(review);
      deck.append(node('h4','','Что повторить'),recap);
    }
    if(onStudy){
      const info=p('');
      const mark=action('Отметить тему как изученную',async()=>{
        mark.disabled=true;
        try{await onStudy();info.textContent='Тема отмечена в чеклисте.';}
        catch(err){mark.disabled=false;info.textContent=err.message||'Не удалось сохранить отметку.';}
      });
      info.setAttribute('role','status');deck.append(mark,info);
    }
    deck.append(action(reviewing?'Вернуться к первому результату':returnLabel||'Вернуться к темам',back));result.focus();
  }
  render();heading.focus();
}
