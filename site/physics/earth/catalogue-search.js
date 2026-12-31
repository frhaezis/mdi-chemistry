import {molecules} from '../../molecular-registry.js';
import {ribosomePart,ribosomeAt} from '../../shared/cells/ribosomes.js';
import {cells,hasPart} from '../../shared/cells/models.js';
import {pathways,routeToPath} from './pathways.js';
import {geneRoute} from './study-index.js';
import {codonTable} from './genetic-code.js';

// Synonyms are separate from descriptions. In particular a molecule
// must rank above the many reactions and structures mentioning it.
const aliases={
 carboxysome:'рубиско цианобактерия карбоангидраза кальвина фиксация углерода',
 smallribosome:'рибосома бактерии археи прокариоты полисома 70s 50s 30s',nucleoid:'нуклеоид днк',thylakoid:'тилакоид фотосинтез',
 chloroplast:'пластидная рибосома хлоропласта строма 70s 50s 30s',
 mito:'кристы атф митохондрии миторибосома митохондриальная рибосома 55s 28s 39s',er:'эпс эпр шероховатая гранулярная гладкая ретикулум',
 golgi:'гольджи диктиосома',centrosome:'клеточный центр',chromosome:'центромера',ribosome:'полисома рнк рибосома эукариоты 80s 60s 40s',
 pore:'поровый комплекс',membrane:'липидный бислой плазмалемма фосфолипиды каналы оболочка',
 glycanwall:'стенка бактерии цианобактерии муреин пептидогликан',proteinwall:'стенка археи белковая решетка s слой',
 plantwall:'клеточная стенка растения целлюлоза пектин',fungalwall:'клеточная стенка гриба хитин глюкан',
 plasmid:'кольцевая днк',flagellum:'жгутик бактерии мотор вращение',archaellum:'архелла архееллум жгутик археи мотор',
 vesicle:'транспортный пузырек везикулы',cilium:'реснички',lipid:'жир капля',
 erythrocyte:'красная клетка кровь гемоглобин',rod:'фоторецептор',beta:'бета инсулин',
 animal:'барс животное',forest:'растительная растение секвойя',australia:'грибная гриб гифа пряжка',
 ocean:'фитопланктон',taiga:'бактерия прокариоты',magadi:'архея прокариоты солелюбивая галородопсин',
 salinarum:'газовые везикулы галофильная архея прокариоты протонный насос бактериородопсин',
 rapa:'остров Пасхи Рапануи турист моаи',pamir:'ирбис',light:'фотосинтез световая фаза',
 calvin:'темновая фаза фиксация углерода',respiration:'дыхательная цепь перенос электронов',
 dna:'днк двойная спираль ядро ядре',translation:'трансляция',inheritance:'наследственность мендель',
 pump:'натриевый насос активный транспорт',transport:'пассивный транспорт диффузия осмос'
};
const names={animal:'барс животная',forest:'секвойя растение мезофилл',australia:'гриб гифа',ocean:'цианобактерия фитопланктон',
 magadi:'магади',salinarum:'галобактерия',taiga:'бацилла',beta:'бета β',rod:'сетчатка',plasma:'плазмоцит'};
export function normalize(s){
 return s.toLowerCase().replaceAll('ё','е').replace(/\b(28|30|39|40|50|55|60|70|80)\s*[sс](?![a-zа-я])/g,'$1s').replace(/[₀-₉]/g,n=>n.charCodeAt(0)-8320)
  .replace(/[^a-zа-я0-9α-ω]+/gi,' ').trim()
}
// Support Cyrillic letters in familiar formulae such as Н₂О and СО₂.
// Apply the substitution only to a whole formula, never to Russian words.
const symbols={с:'c',о:'o',н:'h',а:'a',р:'p',к:'k',в:'b',е:'e'};
const formula=s=>s.replace(/[сонаркве]/g,v=>symbols[v]);
const forms=new Set([...molecules.values()].map(m=>m.formula.toLowerCase()));
function term(s){
 const ascii=formula(s);
 return forms.has(ascii)?ascii:s
}
const stem=s=>s.length>=4?s.replace(/(иями|ами|ями|ому|ему|ого|его|иях|ях|ах|ов|ев|ам|ом|ям|ем|ии|ия|ий|ой|ая|ые|ый|ое|ую|ы|а|у|е|и|я|ю|ь)$/u,''):s;
const ignore=new Set(['у','и','на','в','во','для','по','из','к','внутри','при','с','весь','как','от']);
const hosts=new Map();
for(const h of cells.values()){
 for(const word of normalize([h.id,h.name,names[h.id]??'',h.human?'':h.latin].join(' ')).split(' ')){
  if(['белый','клетка','палочка','миоцит','гладкий','архея','сенная','smooth','muscle','плазматическая'].includes(word))continue;
  const root=stem(word);
  if(root.length>=3&&!hosts.has(root))hosts.set(root,h.id)
 }
}
const hostPhrases=[['сенн','палочк','taiga'],['гладк','миоцит','smooth-muscle'],['плазматическ','клетк','plasma'],['β','клетк','beta'],['палочк','сетчатк','rod'],['архе','магад','magadi'],['бел','адипоцит','adipocyte']];
function parseHost(words,context){
 const stems=words.map(stem);
 for(const [a,b,id] of hostPhrases){
  if(stems.includes(a)&&stems.includes(b))return {id,filter:words.filter((w,i)=>![a,b].includes(stems[i]))}
 }
 for(let i=0;i<stems.length;i++){
  const id=hosts.get(stems[i]);
  if(!id)continue;
  const filter=words.filter((w,j)=>j!==i&&!['клетк','человек','человеческ'].includes(stems[j]));
  if(filter.length)return {id,filter}
 }
 // General group names come after a named tissue or species.
 const h=cells.get(context);
 for(const [root,id] of [['архе',h?.archaea?context:'magadi'],['человек',h?.human&&context!=='erythrocyte'?context:'keratinocyte']]){
  if(stems.includes(root)&&words.length>1)return {id,filter:words.filter(w=>stem(w)!==root)}
 }
}
const primary={light:['фотосинтез'],transcription:['рнк','мрнк'],dna:['днк','днк ядре'],er:['эпс','эпр'],
  respiration:['дыхание','дыхательная цепь'],membrane:['бислой','мембрана'],centrosome:['клеточный центр'],mito:['митохондрии'],
  ribosome:['рибосомы','80s','60s','40s'],smallribosome:['70s','50s','30s'],flagellum:['жгутик'],archaellum:['архелла'],pump:['натрий калиевый насос'],
  translation:['генетический код','трансляция']};
export function catalogItem(tab,key,title,subtitle,dest,group,image='',alias=''){
 const query=normalize([title,subtitle,alias,aliases[key]??'',key].join(' '));
 const m=tab==='molecules'&&molecules.get(key);
 const direct=[title,key,...(key==='translation'&&tab==='paths'?[]:primary[key]??[]),...(m?[m.label,m.formula,...m.aliases.split(' ')]:[])].map(normalize);
 return {tab,key,title,subtitle,dest,group,image,query,direct,terms:query.split(' ')}
}

function score(row,words){
 const phrase=words.join(' ');
 if(row.direct.includes(phrase))return row.tab==='molecules'?110:100;
 if(row.direct[0].startsWith(phrase))return 95;
 const tokens=row.terms;
 let weight=0;
 for(const word of words){
  if(tokens.includes(word))weight+=12;
  else if(word.length>=2&&tokens.some(t=>t.startsWith(word)))weight+=8;
  else if(word.length>=4&&tokens.some(t=>stem(t)===stem(word)))weight+=6;
  else if(word.length>=4&&row.query.includes(word))weight+=3;
  else return 0
 }
 const alias=normalize(aliases[row.key]??'');
 if(alias===phrase)return 93;
 return Math.min(weight,60)+(row.direct[0].includes(phrase)?24:row.query.includes(phrase)?8:0)
}
function atHost(row,cell){
 const h=cells.get(cell),d=row.dest;
 switch(row.tab){
  case 'wheat':if(cell==='syria')return d;break;
  case 'parts':if(hasPart(h,d.part))return {cell,part:d.part};break;
  case 'paths':if(pathways.get(d.path).rule(h))return routeToPath(cell,d.path,d.step);break;
  case 'gene':{
   const next=geneRoute(cell,d.gene);
   if(next.cell===cell)return next;
   break
  }
  case 'molecules':return {cell,molecule:d.molecule}
 }
}
const rna={А:'A',У:'U',Ц:'C',Г:'G'};
export function findCatalog(items,input,tab='all',context={},compare=false){
 const rows=tab==='all'?items:items.filter(row=>row.tab===tab||tab==='cells'&&row.tab==='human');
 const words=normalize(input).split(' ').filter(Boolean).map(term);
 if(!words.length)return rows;
 const active=words.filter(w=>!ignore.has(w));
 const phrase=words.join(' ');
 // A place alias such as «Triticum aestivum» names the whole journey.
 // Only treat a species name as a qualifier when more is being requested.
 const requested=!compare&&active.length>1&&!rows.some(r=>r.direct[0]===phrase||
  r.tab==='places'&&r.query.includes(phrase))&&parseHost(active,context.cell);
 const narrowed=Boolean(requested&&requested.filter.length);
 const filter=narrowed?requested.filter:active.length?active:words;
 const cell=narrowed?requested.id:context.cell;
 const ranked=[];
 const askMammal=filter.some(t=>['55s','28s','39s'].includes(t));
 const genericRibosome=filter.length===1&&stem(filter[0])==='рибосом';
 const candidate=filter[filter.length-1].toUpperCase().replace(/[АУЦГ]/g,b=>rna[b]);
 if(['all','gene'].includes(tab)&&!compare&&Object.hasOwn(codonTable,candidate)&&
    (filter.length===1||filter.length===2&&filter[0]==='кодон')){
  const g=geneRoute(cell,'translation');
  const id=codonTable[candidate],value=id==='stop'?'Стоп-сигнал':molecules.get(id).name;
  if(!narrowed||g.cell===cell)ranked.push([120,catalogItem('gene','codon-'+candidate,'Кодон '+candidate,value+' · '+cells.get(g.cell).name,{...g,codon:candidate},'Генетический код')])
 }
 for(const row of rows){
  const step=row.tab==='paths'&&filter.length>1&&/^\d+$/.test(filter.at(-1))?Number(filter.at(-1)):null;
  const numbered=step>0&&!row.key.startsWith('step-')&&pathways.get(row.dest.path)?.steps.length>=step;
  const tokens=numbered?filter.slice(0,-1).filter(t=>t!=='шаг'&&t!=='этап'):filter;
  if(!tokens.length)continue;
  let rank=score(row,tokens);
  if(!rank)continue;
  let result=row;
  if(narrowed){
   const dest=atHost(row,cell);
   if(!dest)continue;
   const previous=cells.get(row.dest.cell).name+' · ';
   const label=row.subtitle.startsWith(previous)?row.subtitle.slice(previous.length):row.subtitle;
   result={...row,dest,subtitle:cells.get(cell).name+(row.tab==='parts'?'':' · '+label)}
  }
  if(row.tab==='parts'){
   if(genericRibosome&&row.key===ribosomePart(cells.get(cell)))rank+=35;
   if(askMammal&&row.key==='mito'&&ribosomeAt(cells.get(result.dest.cell),'mito')?.size!=='55S'){
    if(narrowed)continue;
    result={...result,dest:{cell:'animal',part:'mito'},subtitle:cells.get('animal').name}
   }
  }
  if(numbered){
   const path=pathways.get(row.dest.path);
   const dest=routeToPath(result.dest.cell,path.key,step-1);
   result={...result,dest,subtitle:cells.get(dest.cell).name+' · '+step+'. '+path.steps[step-1].title};
   rank+=22
  }
  ranked.push([rank,result])
 }
 return ranked.sort((a,b)=>b[0]-a[0]).map(x=>x[1])
}

// Explain genuine anatomical exclusions separately from missing content.
// Never substitute a different organism for an explicitly named one.
export function absence(input){
 const request=parseHost(normalize(input).split(' ').filter(w=>!ignore.has(w)));
 const none='Совпадений нет. Проверьте название или попробуйте другой раздел.';
 if(!request?.filter.length)return {text:none};
 const h=cells.get(request.id);
 const q=request.filter.join(' ');
 if(h.id==='erythrocyte'&&/ядр|митохонд|рибосом|\d+s|хромосом|днк|дыхательн|трансляци|репликаци|транскрипци/.test(q)){
  return {text:'Зрелый эритроцит человека утратил ядро, митохондрии и рибосомы. АТФ он получает с помощью гликолиза.',examples:['Гликолиз эритроцита','Ядро лимфоцита','Гемоглобин']}
 }
 if(h.pro&&/80s|60s|40s/.test(q))return {text:'У этого прокариота рибосомы 70S. Их субъединицы — 30S и 50S.',examples:['Рибосома 70S '+h.name,'Рибосома 80S']};
 if((h.human||h.id==='animal')&&/стенк|муреин|пептидогликан/.test(q)){
  return {text:'У животных клеточной стенки нет. Клетку ограничивает плазматическая мембрана.',examples:['Мембрана '+h.name,'Стенка растения','Стенка гриба']}
 }
 if(h.pro&&/ядр|митохонд|хлоропласт|гольджи|эндоплазм|эпс/.test(q)){
  return {text:h.name+' относится к прокариотам. ДНК находится в нуклеоиде. Здесь нет ядра, митохондрий и хлоропластов.',examples:['Нуклеоид '+h.name,h.id==='ocean'?'Тилакоиды':'Рибосома 70S','Ядро нейрона']}
 }
 if(!pathways.get('light').rule(h)&&/хлоропласт|фотосинтез|тилакоид/.test(q)){
  return {text:'У пшеницы и секвойи фотосинтез идёт в хлоропластах. У цианобактерии есть собственные тилакоиды.',examples:['Хлоропласт пшеницы','Фотосинтез цианобактерии']}
 }
 return {text:none}
}
