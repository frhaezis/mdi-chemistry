import {moreCases} from './biology-living-cases.js';
import {observation as figure} from './biology-observations.js';
import {append,node,p,action} from './explorer-ui.js';

export const cases=[
  {
    title:'Кристалл и проросток',
    prompt:'Что отличает развитие проростка от увеличения кристалла?',
    observation:['Через три дня кристалл стал крупнее: на его поверхности осела соль.','Через три дня у проростка появились корень и первые листья.'],
    reveal:'Сравнить через три дня',
    options:['Оба объекта увеличились в размере.','У проростка появились новые органы.','Кристалл вырос быстрее проростка.'],
    answer:1, hint:'Рост — это увеличение размера. Ищи наблюдение о том, что изменилось в строении.',
    reason:'Появление новых органов показывает качественное изменение строения. Кристалл тоже может расти за счёт осаждения вещества.'
  },
  {
    title:'Сухие и увлажнённые семена',
    prompt:'Две группы семян лежали при одинаковой температуре и с доступом воздуха. Одну увлажнили. Какой вывод поддерживают наблюдения?',
    observation:['На сухой салфетке семена фасоли не проросли.','На влажной салфетке у семян из той же партии появились корешки.'],
    reveal:'Посмотреть результат опыта',
    options:['На сухой салфетке все семена были мёртвыми.','Для прорастания в этом опыте нужна вода.','Увлажнение превращает неживое вещество в живое.'],
    answer:1,hint:'В опыте изменили только одно условие. Отсутствие прорастания за несколько дней не говорит само по себе, что семя погибло.',
    reason:'При увлажнении семена смогли начать прорастать. Непроросшие семена в сухой группе могут оставаться жизнеспособными.'
  },
  {
    title:'Свет в аквариуме',
    prompt:'Одноклеточные водоросли сместились к освещённому краю сосуда. Какое свойство прямо показало это наблюдение?',
    observation:['Когда лампу переставили, водоросли собрались у нового освещённого края.'],
    reveal:'Переставить лампу',
    options:['Раздражимость — реакцию на изменение условий.','Размножение — образование новых организмов.','Наследственность — передачу признаков потомству.'],
    answer:0,hint:'Что изменил наблюдатель и что в ответ изменили клетки?',
    reason:'Положение водорослей менялось вслед за источником света. Простое перемещение объекта само по себе не доказывает, что он живой.'
  },
  {
    title:'Пламя и живой организм',
    prompt:'Пламя растёт и для горения расходует кислород. Какие два наблюдения вместе дают гораздо более убедительное основание считать другой объект живым?',
    reveal:'Проследить изменения',observation:['Пламя становится больше. При делении клетки образуются две дочерние клетки с наследственным материалом.'],options:['Под микроскопом видны клетки.','При нагревании объект меняет цвет.','Клетки делятся, и новым клеткам передаётся наследственная информация.','Объект может перемещаться по наклонной поверхности.'],
    many:true,answer:[0,2],hint:'Ищи сочетание признаков, связанных со строением и воспроизведением живых систем.',
    reason:'Клеточное строение и воспроизведение с передачей наследственной информации лучше отличают клеточный организм от пламени, чем движение или увеличение размера.'
  },
  {
    title:'Постоянство внутренней среды',
    prompt:'В учебной модели человек некоторое время находится в прохладной комнате. Какой вывод согласуется с показаниями двух термометров?',
    reveal:'Охладить воздух',
    observation:['Воздух остыл с 24 до 8 °C. Внутренняя температура тела изменилась с 36,6 до 36,5 °C. Данные условны.'],
    options:['Организм не обменивается теплом со средой.','Температура тела всегда точно равна 36,6 °C.','Температура тела регулируется и может немного колебаться.'],
    answer:2,hint:'Сравни изменение температуры воздуха с изменением температуры тела. Различай постоянство и полную неизменность.',
    reason:'Воздух остыл на 16 °C, а тело лишь на 0,1 °C. Сохранение параметров внутренней среды в узких пределах — проявление гомеостаза.'
  }
,...moreCases];

export function livingExercise(holder,back){
  const heading=node('h2','','Свойства живых систем');heading.tabIndex=-1;
  const deck=node('div','oge-case');
  const nav=node('div','oge-case-footer');
  const answered=new Set(),seen=new Set(),drafts=new Map();
  const picker=node('select','living-picker');
  picker.setAttribute('aria-label','Выбрать ситуацию');
  picker.onchange=()=>{index=Number(picker.value);paint(true)};
  let index=0;
  holder.replaceChildren(action('← К чеклисту',back),heading,p('Сравни наблюдения и реши, какие из них действительно говорят о свойствах живого.'),picker,deck,nav);
  function paint(moveFocus=false){
    const c=cases[index];
    const title=node('h3','',c.title);title.tabIndex=-1;
    const message=node('p','oge-feedback');
    message.setAttribute('role','status');
    const label=node('legend','',c.prompt);
    const group=append(node('fieldset','oge-answers'),label);
    const observation=append(node('ul','oge-observations'),...c.observation.map(text=>node('li','',text)));
    observation.hidden=!seen.has(index);
    const picture=figure(index,seen.has(index),c.reveal,()=>{
      seen.add(index);observation.hidden=false;
      verify.disabled=false;
      for(const field of fields)field.disabled=false;
    });
    const fields=c.options.map((text,i)=>{
      const input=node('input');input.type=c.many?'checkbox':'radio';input.name='oge-answer';input.value=i;
      input.disabled=!seen.has(index);
      input.checked=drafts.get(index)?.includes(i)??false;
      input.onchange=()=>{
        drafts.set(index,fields.flatMap((f,k)=>f.checked?[k]:[]));
        message.textContent='';delete message.dataset.result;
      };
      group.append(append(node('label'),input,node('span','',text)));
      return input;
    });
    const verify=action('Проверить',()=>{
      const selected=fields.flatMap((field,i)=>field.checked?[i]:[]);
      if(selected.length!==(c.many?2:1)){
        delete message.dataset.result;
        message.textContent=c.many?'Выбери ровно два наблюдения.':'Выбери один ответ.';
        return;
      }
      const expected=c.many?c.answer:[c.answer];
      const correct=expected.every((value,i)=>value===selected[i]);
      message.textContent=correct?'Верно. '+c.reason:c.hint;
      message.dataset.result=correct?'correct':'retry';
      if(correct){answered.add(index);refreshNav();}
    });
    if(answered.has(index)){
      const expected=c.many?c.answer:[c.answer];
      if(expected.every(i=>fields[i].checked)&&fields.filter(f=>f.checked).length===expected.length){
        message.textContent='Верно. '+c.reason;
        message.dataset.result='correct';
      }
    }
    verify.disabled=!seen.has(index);
    if(c.many)group.append(p('Выбери два ответа.'));
    deck.replaceChildren(p('Ситуация '+(index+1)+' из '+cases.length),title,
      picture,observation,group,verify,message);
    if(moveFocus)title.focus();
    refreshNav();
  }
  function refreshNav(){
    picker.replaceChildren(...cases.map((c,i)=>new Option((answered.has(i)?'✓ ':'')+(i+1)+'. '+c.title,i)));
    picker.value=index;
    const prev=action('← Предыдущая',()=>{index--;paint(true);});
    const next=action('Следующая →',()=>{index++;paint(true);});
    prev.disabled=index===0;next.disabled=index===cases.length-1;
    const label=answered.size===cases.length?'Все ситуации решены':'Решено: '+answered.size+' / '+cases.length;
    nav.replaceChildren(prev,next,node('strong','',label));
  }
  paint();
}
