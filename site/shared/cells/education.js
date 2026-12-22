// Explanatory depth is a preference, never a gate on a model.
export const levels=['ОГЭ','ЕГЭ','Вуз'];
export const levelLabel=['Основные понятия','Механизмы и задачи','Базовый курс бакалавриата'];
export const sources={
 carboxysome:['Томография карбоксисом Synechococcus WH8102','https://pmc.ncbi.nlm.nih.gov/articles/PMC2453779/'],
 australia:['Королевский ботанический сад Виктории · Omphalotus nidiformis','https://data.rbg.vic.gov.au/dev/fungikeys/funkey/key/Funkey%20-%20Key%20to%20the%20Agarics%20of%20Australia/Media/Html/Fact%20Sheets/Omphalotus_nidiformis.htm'],
 magadi:['Natrialba magadii · строение и метаболизм','https://doi.org/10.1186/1471-2164-13-165'],
 salinarum:['Галобактерии · газовые везикулы','https://pmc.ncbi.nlm.nih.gov/articles/PMC4390858/'],
 halorhodopsin:['RCSB PDB · галородопсин 1E12','https://www.rcsb.org/structure/1E12'],
 rhodopsin:['Световые насосы архей','https://pmc.ncbi.nlm.nih.gov/articles/PMC1885257/'],
 hemoglobin:['Оксигемоглобин · структура 1HHO','https://www.rcsb.org/structure/1HHO'],
 oge:['ФИПИ · Биология, ОГЭ','https://doc.fipi.ru/navigator-podgotovki/navigator-oge/MR_biologia_oge_2026.pdf'],
 ege:['ФИПИ · Клетка как система','https://doc.fipi.ru/navigator-podgotovki/navigator-ege/2026/bi-2-kletka.pdf'],
 metabolism:['OpenStax · Гликолиз','https://openstax.org/books/biology-2e/pages/7-2-glycolysis'],
 respiration:['Davies и соавт. · Белки на кристах митохондрий','https://doi.org/10.1073/pnas.1103621108'],
 grana:['Daum и соавт. · Томография тилакоидов','https://academic.oup.com/plcell/article/22/4/1299/6096987'],
 thylakoids:['eLife · Распределение фотосистем в хлоропласте','https://elifesciences.org/articles/105496'],
 light:['OpenStax · Световые реакции','https://openstax.org/books/biology-2e/pages/8-2-the-light-dependent-reactions-of-photosynthesis'],
 calvin:['OpenStax · Цикл Кальвина','https://openstax.org/books/biology-2e/pages/8-3-using-light-energy-to-make-organic-molecules'],
 regeneration:['Реакции цикла Кальвина · University of Kentucky','https://www.uky.edu/~dhild/10/CB%20cycle.pdf'],
 neutrophil:['Frontiers in Immunology · Ядро нейтрофила','https://www.frontiersin.org/journals/immunology/articles/10.3389/fimmu.2018.02867/full'],
 gene:['OpenStax · Генетический код','https://openstax.org/books/biology-2e/pages/15-1-the-genetic-code'],
 er:['Обзор · Строение ЭПС','https://pmc.ncbi.nlm.nih.gov/articles/PMC3729797/'],
 models:['Метод построения конформеров ETKDG','https://doi.org/10.1021/acs.jcim.5b00654']
};
let value=1;
try{const saved=localStorage.getItem('earth-study-level');if(levels.includes(saved))value=levels.indexOf(saved)}catch{}
const listeners=new Set();
export const level=()=>value;
export function changeLevel(index){
 if(index===value||!levels[index])return;
 value=index;
 try{localStorage.setItem('earth-study-level',levels[index])}catch{}
 for(const fn of listeners)fn()
}
export function onLevel(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
export function levelSwitch(){
 const node=document.createElement('div');node.className='level-switch';
 node.setAttribute('role','group');node.setAttribute('aria-label','Уровень объяснения');
 levels.forEach((name,i)=>{
  const button=document.createElement('button');button.textContent=name;button.title=levelLabel[i];
  button.setAttribute('aria-pressed',String(i===level()));
  button.onclick=()=>changeLevel(i);node.append(button)
 });
 return node
}
export const parameters={
 pmf:['Протонная движущая сила',75,'%',0,100,'Энергия градиента H⁺'],
 buffer:['pH раствора',7.2,'',0,14,'pH'],
 glucose:['Доступность глюкозы',70,'%',0,100,'Глюкоза'],oxygen:['Доступность O₂',80,'%',0,100,'Кислород'],
 co2:['Доступность CO₂',70,'%',0,100,'Углекислый газ'],light:['Освещённость',80,'%',0,100,'Свет'],
 peroxide:['Количество H₂O₂',40,'%',0,100,'Пероксид'],ph:['Кислотность',5,' pH',3,8,'pH'],
 gradient:['Движущая сила',60,'%',-100,100,'Градиент'],activity:['Активность фермента',90,'%',0,100,'Фермент'],
 temperature:['Температура',37,' °C',5,65,'Температура']
};
export const initialConditions=()=>Object.fromEntries(Object.entries(parameters).map(([k,p])=>[k,p[1]]));
export const conditions=initialConditions();
export const normalized=()=>Object.fromEntries(Object.entries(conditions).map(([k,v])=>[k,['ph','buffer','temperature'].includes(k)?v:v/100]));
// Stepwise equilibria of dilute aqueous phosphate near 25 °C.
export const phosphatePK=[2.15,7.20,12.35];
export function phosphateFractions(ph){
 const terms=[1];
 for(const p of phosphatePK)terms.push(terms.at(-1)*10**(ph-p));
 const sum=terms.reduce((a,b)=>a+b);
 return terms.map(n=>n/sum)
}
// Relative rates are teaching models. Saturation is dimensionless, no
// measured affinity, cell concentrations or times are implied.
export const flowLabel=n=>n>0&&n<.005?'<1%':Math.round(n*100)+'%';
const saturation=x=>1.35*x/(.35+x);
export const calvinCycle=path=>path?.key==='calvin'||path?.key==='regeneration';
export function activity(path,c=normalized()){
 let result=1;
 switch(path?.control){
  case 'pmf':return c.pmf;
  case 'buffer':return 1; // Composition is an equilibrium, not a velocity.
  case 'ph':result=Math.exp(-.55*(c.ph-4.8)**2);break;
  case 'gradient':result=c.gradient;break;
  case 'co2':result=saturation(c.co2)*(calvinCycle(path)?saturation(c.light):1);break;
  case 'light':result=saturation(c.light);break;
  case 'glucose':result=saturation(c.glucose);break;
  case 'oxygen':result=saturation(c.oxygen);break;
  case 'peroxide':result=saturation(c.peroxide);break
 }
 return result*(path?.control==='gradient'?1:c.activity)
}

export function adjustable(p){
 const keys=[p.control];
 if(calvinCycle(p))keys.push('light');
 if(!['activity','gradient','buffer','pmf'].includes(p.control))keys.push('activity');
 return keys
}
// Save the controls that actually enter this path's equation. Returning
// to an oxygen trial must not silently change a different pH experiment.
export function referenceFor(records,path){
 const keys=adjustable(path);
 function save(){
  const values=Object.fromEntries(keys.map(k=>[k,conditions[k]]));
  const reference={values,normalized:normalized(),rate:activity(path)};
  records.set(path.key,reference);return reference
 }
 if(!records.has(path.key))save();
 return {
  get saved(){return records.get(path.key)},
  get changed(){return keys.some(k=>this.saved.values[k]!==conditions[k])},
  save,
  restore(){Object.assign(conditions,this.saved.values)},
  reset(){for(const k of keys)conditions[k]=parameters[k][1];save()}
 }
}

// Relative availability, not blood pO₂ or a clinical saturation reading.
export const occupancy=x=>x**2.8/(x**2.8+.3**2.8);

// Show one crossing at a time in the selected pore. In N events the
// inward count is round(N * (1 + flux) / 2). The channel keeps working
// at equilibrium. The ordered sequence is an illustration of the mean.
export function crossingDirection(index,flux){
 const fraction=(1+flux)/2;
 return Math.round((index+1)*fraction)>Math.round(index*fraction)?1:-1
}
