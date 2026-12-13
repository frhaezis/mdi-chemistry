import {mountExamChecklist} from './exam-checklist.js';
import {livingExercise} from './biology-oge-living.js';
import {examWorkshop} from './biology-oge-workshop.js';

export function mountOge(holder,options={}){
  return mountExamChecklist(holder,{...options,subject:'biology',exam:'oge',
    title:'Курс по биологии · ОГЭ 2027',example:'фотосинтез',
    credit:'139 тем адаптированы из чеклиста Никиты Павлова. Раздел о клетке и наследственности дополняет чеклист. В упражнении «Свойства живых систем» использованы темы конспекта Никиты Павлова «Свойства живого». Ситуации и задания авторские.',
    openWorkshop:examWorkshop,special:{id:'living-systems',render:livingExercise}});
}
