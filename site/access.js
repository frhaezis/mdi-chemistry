// The same policy is bundled into the Worker and imported by the teacher form.
export const sectionNames={
  chemistry:{table:'Таблица Менделеева',substances:'Вещества и сравнение',homework:'Домашние задания',lab:'Лаборатория',ege:'Курс ЕГЭ',game:'Игра «Угадай элемент»'},
  biology:{homework:'Домашние задания',intro:'Систематика и критерии живого',explore:'Интерактивная биология и игры',oge:'Курс ОГЭ',ege:'Курс ЕГЭ'},
  physics:{explore:'Космос и игры',atlas:'Атлас школьной физики',ege:'Курс ЕГЭ'}
};
export const tableSet=['table','substances','homework'];
export function selectedSections(profile,subject){
  if(profile.sections)return profile.sections[subject]??[];
  if(profile.lesson==='systematics')return subject==='biology'?['intro']:[];
  if(profile.lesson==='chemistry-table')return subject==='chemistry'?tableSet:[];
  return Object.keys(sectionNames[subject]).filter(key=>key!=='intro');
}
export function normalizeSections(input,subscriptions){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(s=>!subscriptions.includes(s)))return null;
  const result={};
  for(const s of subscriptions){
    const keys=input[s];
    if(!Array.isArray(keys)||keys.some(k=>!Object.hasOwn(sectionNames[s],k)))return null;
    result[s]=Object.keys(sectionNames[s]).filter(k=>keys.includes(k));
  }
  const chem=result.chemistry??[];
  if(!chem.includes('table')&&(chem.includes('substances')||chem.includes('game')))return null;
  return result;
}
