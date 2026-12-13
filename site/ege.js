import {mountExamChecklist} from './exam-checklist.js';
import {renderWorkshop} from './exam-workshop.js';

const labels={
  biology:['биологии','генетика'],
  chemistry:['химии','электролиз'],
  physics:['физике','импульс']
};

export function mountEge(holder,subject,online){
  const [discipline,example]=labels[subject];
  let exercises;
  return mountExamChecklist(holder,{subject,exam:'ege',online,example,
    title:'Курс по '+discipline+' · ЕГЭ 2027',credit:'Авторские уроки и задания.',
    async openWorkshop(panel,back){
      if(!exercises){
        const result=await fetch('./data/'+subject+'-ege-workshop.json');
        if(!result.ok)throw new Error('Не удалось загрузить практикум.');
        exercises=await result.json();
      }
      renderWorkshop(panel,back,exercises,'ЕГЭ',null,subject);
    }
  });
}
