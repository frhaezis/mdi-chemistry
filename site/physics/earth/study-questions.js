import {level} from '../../shared/cells/education.js';
import {questionsFor,batchQuestion} from './exercise-bank.js';
import {el,btn} from './study-space.js';
import {text,sub} from './study-tools.js';

export function selfTest(state,instrument,experiment,batch){
 const grade=level();
 const custom=batchQuestion(state,grade,batch?.input);
 const standard=questionsFor(state,grade,undefined,instrument);
 const questions=custom?[custom,...standard]:standard;
 const node=el('div','test-card');
 let index=0;
 function render(){
  const [title,correct,a,b,explain]=questions[index];
  const options=[correct,a,b],answers=el('div','test-answers');
  const feedback=el('div','test-result');feedback.setAttribute('role','status');
  // Stable order on revisiting a question, variable correct position.
  const seed=[...(state.molecule??state.part??state.cell)+title].reduce((n,c)=>n+c.charCodeAt(0),grade);
  options.push(...options.splice(0,seed%3));
  for(const item of options){
   const button=btn(String(item).replace(/(\d)\.(\d)/g,'$1,$2'),()=>{
    const right=item===correct;
    button.dataset.result=right?'correct':'retry';
    feedback.replaceChildren(sub(right?'Верно':'Проверьте ещё раз'),text(explain));
    feedback.scrollIntoView({block:'nearest'})
   });
   answers.append(button)
  }
  const header=el('div','question-index');
  const next=btn(index+1===questions.length?'Сначала':'Дальше →',()=>{
   index=(index+1)%questions.length;
   render();
   node.closest('#notebook').scrollTop=0;
   node.querySelector('.question-index button').focus({preventScroll:true})
  },'','Следующее задание');
  const own=custom&&index===0;
  header.append(sub((own?'По опыту · ':'Задание ')+(index+1)+' из '+questions.length),next);
  node.replaceChildren(header,text(title),answers,feedback,
   btn(own?'К балансу':'К опыту',own?batch.review:experiment,'lesson-link'))
 }
 render();
 return node
}
