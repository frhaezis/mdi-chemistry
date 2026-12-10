import {append,node,p,action} from './explorer-ui.js';

const cases=[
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
    observation:[],options:['Под микроскопом видны клетки.','При нагревании объект меняет цвет.','Клетки делятся, и новым клеткам передаётся наследственная информация.','Объект может перемещаться по наклонной поверхности.'],
    many:true,answer:[0,2],hint:'Ищи сочетание признаков, связанных со строением и воспроизведением живых систем.',
    reason:'Клеточное строение и воспроизведение с передачей наследственной информации лучше отличают клеточный организм от пламени, чем движение или увеличение размера.'
  }
];

export function livingExercise(holder,back){
  const heading=node('h2','','Свойства живых систем');heading.tabIndex=-1;
  const deck=node('div','oge-case');
  const nav=node('div','oge-case-footer');
  const answered=new Set();
  let index=0;
  holder.replaceChildren(action('← К чеклисту',back),heading,p('Сравни наблюдения и реши, какие из них действительно говорят о свойствах живого.'),deck,nav);
  function paint(moveFocus=false){
    const c=cases[index];
    const title=node('h3','',c.title);title.tabIndex=-1;
    const message=node('p','oge-feedback');
    message.setAttribute('role','status');
    const label=node('legend','',c.prompt);
    const group=append(node('fieldset','oge-answers'),label);
    const observation=append(node('ul','oge-observations'),...c.observation.map(text=>node('li','',text)));
    observation.hidden=true;
    const reveal=c.reveal?action(c.reveal,()=>{
      observation.hidden=false;reveal.remove();
      verify.disabled=false;
      for(const field of fields)field.disabled=false;
      fields[0].focus();
    }):null;
    const fields=c.options.map((text,i)=>{
      const input=node('input');input.type=c.many?'checkbox':'radio';input.name='oge-answer';input.value=i;
      input.disabled=Boolean(reveal);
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
    verify.disabled=Boolean(reveal);
    if(c.many)group.append(p('Выбери два ответа.'));
    deck.replaceChildren(p('Ситуация '+(index+1)+' из '+cases.length),title,
      ...(reveal?[reveal,observation]:[]),group,verify,message);
    if(moveFocus)title.focus();
    refreshNav();
  }
  function refreshNav(){
    const prev=action('← Предыдущая',()=>{index--;paint(true);});
    const next=action('Следующая →',()=>{index++;paint(true);});
    prev.disabled=index===0;next.disabled=index===cases.length-1;
    const label=answered.size===cases.length?'Все ситуации решены':'Решено: '+answered.size+' / '+cases.length;
    nav.replaceChildren(prev,next,node('strong','',label));
  }
  paint();
}
