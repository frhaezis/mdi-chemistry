import {formulaKeys} from './formula-keys.js';
import {transfer} from './chemistry-electron-transfer.js';
import {carbonateRun,carbonateNotes} from './chemistry-carbonate.js';
import {titration,measurements} from './chemistry-titration.js';
import {trace,cancelIons} from './chemistry-lab-trace.js';
import {append,node,button} from './substance-ui.js';
import {historyButton} from './discovery.js';
import reactions from './chemistry-lab-reactions.js';
import {apparatus} from './chemistry-lab-scene.js';
import {evidence,speciesCount} from './chemistry-lab-evidence.js';
import {particleView} from './chemistry-lab-particles.js';
import {saltModel} from './chemistry-salt.js';

const views=['Тетрадь','Коэффициенты','Электроны','Частицы и продукты','Опыт'];
const ctl=(name,fn)=>button(name,fn,'tool-btn cl-control');
const txt=value=>node('p','cl-text',value);
const live=()=>{const p=node('p','cl-feedback');p.setAttribute('role','status');return p;};
const readout=(label,value)=>append(node('section','cl-entry'),node('h4','',label),txt(value));

function participants(r){
  if(document.body.hasAttribute('data-no-substances'))return document.createDocumentFragment();
  const box=append(node('details','cl-entry cl-details'),node('summary','','Карточки веществ'));
  box.addEventListener('toggle',async()=>{
    if(!box.open||box.children.length>1)return;
    const {substances,openSubstance,prettyFormula}=await import('./substances.js');
    if(box.children.length>1)return;
    const row=node('div','cl-actions');
    for(const f of new Set(r.substances)){
      const item=substances.find(v=>prettyFormula(v.formula)===f);
      if(item){const b=ctl(item.name+' · '+f,()=>openSubstance(item,b));row.append(b);}
    }
    box.append(row.children.length?row:txt('Карточки этих участников ещё не добавлены.'));
  });return box;
}

function equation(r){
  const half=(start,end)=>r.substances.slice(start,end).map((s,i)=>(r.coefficients[start+i]===1?'':r.coefficients[start+i])+s).join(' + ');
  return half(0,r.left)+(r.id==='excess-co2'?' ⇄ ':' → ')+half(r.left);
}

function notebook(r,s){
  const notes=node('textarea','cl-notes');notes.rows=3;notes.value=s.note;notes.placeholder='Моё наблюдение и объяснение';
  notes.addEventListener('input',()=>{s.note=notes.value});
  const e=evidence[r.id],eqs=node('details','cl-entry cl-details');eqs.open=true;
  eqs.append(node('summary','','Уравнения'),readout('Молекулярное',equation(r)));
  if(e.full)eqs.append(readout('Полное ионное',e.full),cancelIons(r,e,s),append(node('details'),node('summary','','Сокращённое ионное'),txt(r.ionic)));
  else eqs.append(txt(r.spectator));
  return append(node('div','cl-page'),readout('Исходные вещества и условия',r.reagents),
    ...(s.prediction===undefined?[]:[readout('Мой прогноз',e.predictions[s.prediction]+(s.progress===100?(s.prediction===e.correct?' · подтвердился':' · не подтвердился'):' · ожидает проверки'))]),
    readout('Наблюдение на выбранной стадии',r.stages[s.progress===0?0:s.progress===100?2:1]),
    eqs,readout('Продукты и вывод',r.conclusion),participants(r),...(r.id==='neutral'?[measurements(s)]:[]),
    append(node('label','cl-entry'),node('strong','','Моя запись на время занятия'),notes),formulaKeys(notes));
}

function balance(r,s){
  const area=node('div','cl-page'),e=evidence[r.id];
  function render(){
    const ionic=s.ionic&&!!e.sides;
    const subs=ionic?e.sides.flat():r.substances,left=ionic?e.sides[0].length:r.left;
    const coeff=ionic?e.coeff:r.coefficients,counts=subs.map(speciesCount);
    const values=ionic?s.ions:s.coeff;
    const controls=node('div','cl-actions');
    if(e.sides)for(const [title,flag] of [['Молекулярное',false],['Ионное',true]]){
      const choice=ctl(title,()=>{s.ionic=flag;render();});choice.setAttribute('aria-pressed',String(!!ionic===flag));controls.append(choice);
    }
    const formula=node('div','cl-balance'),report=live(),table=node('table','cl-audit');
    const inputs=subs.map((substance,i)=>{
      if(i)formula.append(node('b','cl-op',i===left?(r.id==='excess-co2'?'⇄':'→'):'+'));
      const field=node('input');field.type='number';field.min='1';field.max='20';field.step='1';
      field.value=values[i]??'';field.setAttribute('aria-label','Коэффициент перед '+substance);
      field.addEventListener('input',()=>{values[i]=field.value;report.textContent='';audit();});
      formula.append(append(node('label','cl-term'),field,node('b','',substance)));return field;
    });
    const details=node('details','cl-entry cl-details'),filters=node('div','cl-actions'),ledger=node('div','cl-ledger');
    const symbols=[...new Set(counts.flatMap(atom=>Object.keys(atom)))].filter(v=>ionic||v!=='заряд');
    const key=ionic?'ionAudit':'moleculeAudit';
    const initial=coeff.findIndex(n=>n>1);
    if(!symbols.includes(s[key])){
      s[key]=initial<0?symbols[0]:symbols.find(k=>counts[initial][k]&&counts.some((row,j)=>row[k]&&coeff[j]===1))||symbols[0];
    }
    for(const symbol of symbols)filters.append(ctl(symbol,()=>{s[key]=symbol;breakdown()}));
    details.append(node('summary','','Откуда берутся числа в таблице?'),txt('Выбери строку и меняй коэффициенты над таблицей. Первое число показывает коэффициент, второе — вклад одной частицы или формульной единицы.'),filters,ledger);
    function breakdown(){
      const symbol=s[key];
      [...filters.children].forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===symbol)));
      ledger.replaceChildren();
      const totals=[0,0];
      for(let side=0;side<2;side++){
        const block=node('section','cl-entry');
        for(let i=side?left:0;i<(side?subs.length:left);i++){
          const n=counts[i][symbol]||0;
          if(!n&&symbol!=='заряд')continue;
          const amount=inputs[i].validity.valid?Number(inputs[i].value):0;
          const contribution=amount*n;
          totals[side]+=contribution;
          const line=node('p','cl-multiplication');
          line.append(node('b','',subs[i]),node('span','',amount+' × '+(n<0?'('+n+')':n)+' = '+contribution));
          block.append(line);
        }
        block.prepend(node('strong','',(side?'Справа':'Слева')+' · '+symbol+' = '+totals[side]));
        ledger.append(block);
      }
      const difference=totals[0]-totals[1];
      ledger.append(txt(difference?(difference>0?'Слева':'Справа')+' больше на '+Math.abs(difference)+'. '+(symbol==='заряд'?'Складывай заряды с их знаками.':'Коэффициент перед веществом изменит вклад всех входящих в него элементов.'):'Значения совпадают. Проверь остальные строки и сократи общий множитель, если он есть.'));
    }
    function audit(){
      breakdown();
      const totals={};
      counts.forEach((atoms,i)=>Object.entries(atoms).forEach(([symbol,n])=>{
        if(!ionic&&symbol==='заряд')return;
        const pair=totals[symbol]??=[0,0];pair[i<left?0:1]+=n*(inputs[i].validity.valid?Number(inputs[i].value):0);
      }));
      const row=(tag,cols)=>append(node('tr'),...cols.map(c=>node(tag,'',String(c))));
      table.replaceChildren(append(node('thead'),row('th',['Величина','Слева','Справа'])),
        append(node('tbody'),...Object.entries(totals).map(([element,[a,b]])=>{
          const tr=row('td',[element,a,b]);if(a!==b)tr.className='cl-unmatched';return tr;
        })));
      return totals;
    }
    const check=()=>{
      if(inputs.some(el=>!el.value||!el.checkValidity())){report.textContent='Поставь перед каждой формулой целое число от 1 до 20, включая единицы.';return;}
      if(inputs.every((el,i)=>Number(el.value)===coeff[i])){report.textContent='Верно. Баланс соблюдён, коэффициенты минимальны.';return;}
      const mismatch=Object.entries(audit()).filter(([,n])=>n[0]!==n[1]);
      report.textContent=mismatch.length?'Сверь строки: '+mismatch.map(([symbol,[a,b]])=>symbol+' — слева '+a+', справа '+b).join(' · ')+'.':
        'Баланс соблюдён. Сократи все коэффициенты до наименьших целых чисел.';
    };
    area.replaceChildren(node('h4','','Уравняй число атомов'+(ionic?' и общий заряд':'')),controls,
      txt('Коэффициент умножает всю формулу: 2H₂O содержит четыре атома H и два атома O. Индекс внутри формулы задаёт состав самого вещества.'),formula,
      ctl('Проверить коэффициенты',check),report,table,txt('Пустое поле или недопустимое число пока даёт нулевой вклад в таблицу подсчёта.'),details);
    audit();
  }
  render();return area;
}

function electrons(r,s){
  const root=node('div','cl-page');
  function render(){
    root.replaceChildren(node('h4','','Переходят ли электроны между реагентами?'),node('div','cl-eq',r.redox?'Реагирующие частицы · '+r.origin.join(' и '):equation(r)));
    const row=node('div','cl-actions'),status=live();
    ['Да','Нет'].forEach((label,i)=>{
      const b=ctl(label,()=>{s.redox=i===0;s.ox=null;s.red=null;render();});b.setAttribute('aria-pressed',String(s.redox===(i===0)));row.append(b);
    });
    root.append(row,status);
    if(s.redox===undefined)return;
    if(s.redox!==r.redox){status.textContent='Сравни степени окисления одинаковых элементов до и после реакции. '+r.electrons;return;}
    if(!r.redox){status.textContent='Верно. Окислитель и восстановитель здесь отсутствуют.';root.append(readout('Степени окисления',r.electrons),readout('Движущая причина: '+evidence[r.id].driver,r.why));return;}
    status.textContent='Верно. Определи роль каждого участника.';
    const role=(title,key,answer)=>{
      const group=node('div','cl-entry'),items=node('div','cl-actions');
      for(const form of r.origin){
        const b=ctl(form,()=>{s[key]=form;render();});b.setAttribute('aria-pressed',String(s[key]===form));items.append(b);
      }
      group.append(node('h4','',title),items);
      if(s[key]){const message=live();message.textContent=s[key]===answer?'Верно.':key==='ox'?'Ищи частицу, которая принимает электроны.':'Ищи частицу, которая отдаёт электроны.';group.append(message);}
      return group;
    };
    root.append(role('Окислитель','ox',r.oxidizer),role('Восстановитель','red',r.reducer));
    if(s.ox===r.oxidizer&&s.red===r.reducer)root.append(transfer(r,s));
  }
  render();return root;
}

function particles(r,s){
  const root=node('div','cl-page'),e=evidence[r.id];
  function render(){
    const choices=node('div','cl-actions');
    [['До реакции',0],['В ходе опыта',50],['После реакции',100]].forEach(([title,pos])=>{
      const b=ctl(title,()=>{s.progress=pos;render();});
      b.setAttribute('aria-pressed',String(pos===0?s.progress===0:pos===100?s.progress===100:s.progress>0&&s.progress<100));choices.append(b);
    });
    const panel=(name,forms)=>append(node('div','cl-entry'),node('h4','',name),particleView(forms,name));
    const row=node('div','cl-part-stages');
    if(s.progress<100)row.append(panel('Исходные частицы',e.before));
    if(s.progress>0)row.append(panel('Продукты и оставшиеся ионы',e.after));
    root.replaceChildren(choices,row,trace(r,e,s),readout('На этой стадии',r.stages[s.progress===0?0:s.progress===100?2:1]),
      readout('Почему образуются эти продукты',r.why),node('div','cl-eq',r.ionic),txt(r.spectator),txt('В золотой рамке показан состав одной формульной единицы твёрдого вещества или один атом металла. В кристалле такие единицы образуют протяжённую решётку. Числа перед формулами задают соотношение частиц по уравнению. Размеры шаров, углы и расположение ионов условны. Вода-растворитель и избыток реагентов опущены.'));
  }
  render();return root;
}

function experiment(r,s){
  const root=node('div','cl-page');
  const stage=node('div','cl-scene'),slider=node('input');slider.type='range';slider.min='0';slider.max='100';slider.step='1';slider.value=s.progress;
  const report=node('p','cl-observation'),output=node('output');
  const prediction=node('div','cl-entry'),predictionFeedback=live(),answers=node('div','cl-actions'),e=evidence[r.id];
  const pick=(choice)=>{s.prediction=choice;refreshPrediction();};
  const options=e.predictions.map((title,i)=>ctl(title,()=>pick(i)));answers.append(...options);
  prediction.append(node('h4','','Что ты ожидаешь увидеть?'),answers,predictionFeedback);
  function refreshPrediction(){
    options.forEach((b,i)=>b.setAttribute('aria-pressed',String(s.prediction===i)));
    predictionFeedback.textContent=s.prediction===undefined?'':s.progress===0?'Прогноз записан. Проведи опыт и сравни результат.':s.progress<100?'Сравнивай прогноз с изменениями в сосуде.':(s.prediction===e.correct?'Прогноз подтвердился. ':'Наблюдение отличается от прогноза. ')+r.observation;
  }
  function update(){
    s.progress=Number(slider.value);
    const step=s.progress===0?0:s.progress===100?2:1;
    stage.replaceChildren(apparatus(r,s.progress/100));report.textContent=r.stages[step];output.value=s.progress+' %';
    refreshPrediction();
    slider.setAttribute('aria-valuetext',s.progress+' процентов. '+r.stages[step]);
  }
  let frame=0;
  const play=ctl('Провести опыт',()=>{
    if(frame){stop();return;}
    if(s.progress>=100){slider.value=0;update();}
    const initial=s.progress,begin=performance.now();
    play.textContent='Пауза';
    const tick=now=>{
      if(!root.isConnected||root.closest('[hidden]')||document.querySelector('.discovery-sheet[open]')){stop();return;}
      const next=Math.min(100,Math.floor(initial+(now-begin)/60));
      if(Number(slider.value)!==next){slider.value=next;update();}
      if(next<100)frame=requestAnimationFrame(tick);else stop();
    };frame=requestAnimationFrame(tick);
  });
  function stop(){if(frame)cancelAnimationFrame(frame);frame=0;play.textContent='Провести опыт';}
  slider.oninput=()=>{stop();update();};
  const jump=value=>{stop();slider.value=value;update();};
  update();
  return append(root,stage,prediction,append(node('label','cl-timeline'),node('span','','Ход опыта'),slider,output),report,
    append(node('div','cl-actions'),play,ctl('До реакции',()=>jump(0)),ctl('Смешать',()=>jump(50)),ctl('Результат',()=>jump(100))),txt(r.reagents),txt(e.hazard));
}

const builders=[notebook,balance,electrons,particles,experiment];

export function mountLab(host){
  const section=node('section','cl-lab'),selector=node('select'),state=new Map();let view=4,salt;
  reactions.forEach(r=>selector.add(new Option(r.title,r.id)));
  selector.add(new Option('Растворение NaCl: от стакана к ионам','salt-dissolution'));
  const areas=node('div','cl-views'),content=node('section','cl-content');
  const header=append(node('header','cl-header'),append(node('label','cl-picker'),node('span','','Выбрать реакцию'),selector),
    historyButton(()=>reactions.find(r=>r.id===selector.value)?.history??['Поваренная соль и ионы','Соль использовали задолго до появления теории электролитической диссоциации. Идея Аррениуса связала электропроводность водных растворов с наличием ионов.','Nobel Prize · Chemistry 1903','https://www.nobelprize.org/prizes/chemistry/1903/summary/']));
  const prompts=[
    'Сверь наблюдения с уравнениями и запиши свой вывод.',
    'Подбери коэффициенты. Число атомов каждого элемента должно совпасть слева и справа.',
    'Сравни степени окисления и выясни, был ли перенос электронов.',
    'Проследи, какие частицы изменились и какие остались в растворе.',
    'Сделай прогноз и проведи опыт.'
  ];
  const hint=txt('');hint.classList.add('cl-hint');
  const controls=[];
  for(const i of [4,3,2,1,0]){
    const title=views[i];
    const b=ctl(title,()=>{view=i;render();});areas.append(b);controls[i]=b;
  }
  areas.setAttribute('role','group');areas.setAttribute('aria-label','Ракурс реакции');
  const carbon={active:false,saved:[]};
  function render(){
    const r=reactions.find(item=>item.id===selector.value);
    areas.hidden=hint.hidden=!r;
    hint.textContent=prompts[view];
    if(!r){content.setAttribute('aria-label','Растворение соли');content.replaceChildren(txt('Растворение NaCl — физико-химический процесс. Состав и заряды ионов сохраняются при переходе из кристалла в водный раствор.'),salt??=saltModel());return;}
    if(!state.has(r.id))state.set(r.id,{note:'',coeff:[],ions:[],progress:0});
    controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===view)));
    content.setAttribute('aria-label',views[view]+' · '+r.title);
    const current=state.get(r.id);
    const linked=['limewater','excess-co2'].includes(r.id);
    if(linked&&view===4){
      const mode=ctl(carbon.active?'К отдельной стадии':'Весь опыт на одном графике',()=>{
        carbon.active=!carbon.active;render();
      });
      if(carbon.active){
        carbon.second=r.id==='excess-co2';
        carbon.dose=current.progress+(carbon.second?100:0);
        const run=carbonateRun(carbon,(phase,progress)=>{
          selector.value=phase.id;
          if(!state.has(phase.id))state.set(phase.id,{note:'',coeff:[],ions:[]});
          state.get(phase.id).progress=progress;
          content.setAttribute('aria-label','Опыт · '+phase.title);
        });
        content.replaceChildren(mode,run);
        return;
      }
      content.replaceChildren(mode,experiment(r,current));
    }else if(r.id==='neutral'&&view===4){
      const mode=ctl(current.titrating?'Вернуться к демонстрации':'Титрование по каплям',()=>{
        current.titrating=!current.titrating;render();
      });
      content.replaceChildren(mode,current.titrating?titration(r,current):experiment(r,current));
    }else content.replaceChildren(builders[view](r,current));
    if(linked&&view===0&&(carbon.saved.length||carbon.tested))content.querySelector('.cl-page').prepend(carbonateNotes(carbon));
    if(linked){const next=r.id==='limewater'?'excess-co2':'limewater';content.append(ctl(next==='excess-co2'?'Сравнить с избытком CO₂':'Сравнить с ограниченной подачей CO₂',()=>{carbon.active=false;selector.value=next;render();}));}
  }
  selector.addEventListener('change',()=>{carbon.active=false;render();});
  section.append(header,areas,hint,content);host.replaceChildren(section);render();return section;
}
