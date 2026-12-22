import {hosts} from './cell-paths.js';
import {human} from './people.js';
import {specimens,chapters} from './specimens.js';
export const organisms=[
 ...hosts.map(h=>h.id==='pamir'?{...h,id:'animal'}:h),
 ...human
];
export const cells=new Map(organisms.map(h=>[h.id,h]));
export const animal='animal';
export const siteCell=id=>({pamir:animal,rapa:'erythrocyte'})[id]??id;
export const siteOf=id=>cells.get(id)?.human?'rapa':id===animal?'pamir':id==='salinarum'?'magadi':id;
export const cellPaths={animal:'respiration',forest:'light',taiga:'glycolysis',magadi:'halorhodopsin',salinarum:'rhodopsin',australia:'respiration',ocean:'light'};
export const partIndex=[
 ['Энергия и синтез','mito','chloroplast','er','golgi'],...chapters
];
const base={
 mito:['Митохондрия','Наружная мембрана окружает органеллу. Складки внутренней мембраны образуют кристы. В матриксе проходят реакции цикла Кребса.'],
 er:['Эндоплазматическая сеть','Шероховатые участки несут рибосомы. Гладкие трубочки продолжают ту же мембранную сеть. Наружная мембрана ядра связана с ЭПС.'],
 golgi:['Аппарат Гольджи','Стопка уплощённых цистерн модифицирует и сортирует молекулы. На срезе виден груз отделившихся пузырьков.'],
 chloroplast:['Хлоропласт','В строме лежат граны из стопок тилакоидов. Световые реакции идут на мембранах тилакоидов, а фиксация CO₂ — в строме.']
};
export const parts={...specimens,...base};
export const pathwaysForPart={flagellum:'flagmotor',archaellum:'atp',plantwall:'cellulose',fungalwall:'chitin',carboxysome:'calvin',vacuole:'transport',smallribosome:'translation',thylakoid:'light',mito:'respiration',chloroplast:'light',ribosome:'translation',er:'translation',golgi:'secretion',membrane:'transport',lysosome:'hydrolysis',autophagosome:'hydrolysis',endosome:'hydrolysis',vesicle:'secretion',lipid:'lipolysis',peroxisome:'peroxide',cytoskeleton:'atp',actin:'atp',cilium:'atp',proteasome:'atp',microtubule:'secretion',centrosome:'atp',centriole:'atp'};
export const geneticParts=['nucleoid','plasmid','nucleus','nucleolus','pore','lamina','chromatin','chromosome'];
export const wallOf={taiga:'glycanwall',ocean:'glycanwall',magadi:'proteinwall',salinarum:'proteinwall',forest:'plantwall',australia:'fungalwall'};
const special={
 hemoglobin:'erythrocyte',chloroplast:'forest',vacuole:'forest',cilium:'ciliated',smallribosome:'taiga',
 nucleoid:'taiga',thylakoid:'ocean',carboxysome:'ocean',plasmid:'taiga',flagellum:'taiga',archaellum:'magadi',
 glycanwall:'taiga',proteinwall:'magadi',plantwall:'forest',fungalwall:'australia'
};
export const defaultPart=h=>h.id==='erythrocyte'?'hemoglobin':h.pro?'membrane':h.id==='forest'?'chloroplast':h.id==='adipocyte'?'lipid':h.id==='ciliated'?'cilium':h.id==='plasma'?'er':h.id==='neutrophil'?'lysosome':'mito';
export function hasPart(h,id){
 if(id==='membrane')return true;
 if(id.endsWith('wall'))return wallOf[h.id]===id;
 if(id==='archaellum')return !!h.archaea;
 if(id==='flagellum')return h.id==='taiga';
 if(id==='plasmid')return !!h.archaea||h.id==='taiga';
 if(id==='hemoglobin')return h.id==='erythrocyte';
 if(id==='chloroplast')return h.id==='forest';
 if(id==='thylakoid'||id==='carboxysome')return h.id==='ocean';
 if(id==='vacuole')return ['forest','australia'].includes(h.id);
 if(['nucleoid','smallribosome'].includes(id))return !!h.pro;
 if(h.pro||h.id==='erythrocyte')return false;
 if(['centrosome','centriole','cilium','lysosome'].includes(id)&&['australia','forest'].includes(h.id))return false;
 if(id==='cilium')return h.id==='ciliated';
 return true
}
export function attachPart(cell,id){
 if(!hasPart(cells.get(cell),id))cell=special[id]??animal;
 return {cell,part:id}
}

// Approximate long axis of a model soma or visible hyphal fragment, µm.
const sizes={taiga:3.04,magadi:3.22,salinarum:2.42,ocean:1.52,animal:11,forest:30,australia:15.2};
export const cellSpan=h=>sizes[h.id]??Math.max(...h.axes)*2;
