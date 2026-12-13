import {node,button} from './substance-ui.js';

// Insert real Unicode so drafts, copy/paste and browser selection stay plain text.
export function formulaKeys(field){
  const block=node('div','formula-keys');
  const keys=node('div','fk-row'),extra=node('div','fk-row'),status=node('span','fk-status');
  status.setAttribute('role','status');
  block.setAttribute('role','group');
  block.setAttribute('aria-label','Символы для химических формул');
  field.spellcheck=false;field.autocapitalize='off';field.autocomplete='off';
  const insert=text=>{
    const a=field.selectionStart,b=field.selectionEnd;
    if(field.maxLength>=0&&field.value.length-(b-a)+text.length>field.maxLength){
      status.textContent='Достигнут предел длины ответа.';return;
    }
    const scroll=field.scrollTop;
    field.focus({preventScroll:true});
    field.setRangeText(text,a,b,'end');
    field.scrollTop=scroll;
    field.dispatchEvent(new Event('input',{bubbles:true}));
  };
  field.addEventListener('input',()=>{status.textContent=''});
  function add(row,symbol,name){
    const key=button(symbol,()=>insert(symbol),'fk-key');
    key.setAttribute('aria-label',name);key.title=name;
    key.addEventListener('mousedown',e=>e.preventDefault());
    row.append(key);
  }
  keys.append(node('span','','Индексы'));
  for(const n of [2,3,4,5,6,7,8,9,0,1])add(keys,'₀₁₂₃₄₅₆₇₈₉'[n],'Нижний индекс '+n);
  add(keys,'→','Стрелка реакции');
  const toggle=button('Заряды и знаки',()=>{
    extra.hidden=!extra.hidden;toggle.setAttribute('aria-expanded',String(!extra.hidden));
  },'fk-key fk-more');
  toggle.setAttribute('aria-expanded','false');keys.append(toggle);extra.hidden=true;
  for(const [n,symbol] of [...'⁰¹²³⁴⁵⁶⁷⁸⁹'].entries())add(extra,symbol,'Верхний индекс '+n);
  for(const [symbol,name] of [['⁺','Положительный заряд'],['⁻','Отрицательный заряд'],['⇄','Обратимая реакция'],['↑','Выделяется газ'],['↓','Выпадает осадок'],['·','Знак в кристаллогидрате'],['−','Минус'],['+','Плюс']])add(extra,symbol,name);
  block.append(keys,extra,status);
  return block;
}
