import {svg,hot} from './explorer-ui.js';
import {structures} from './data/biology-atlas.js';

// Coordinates are local to each 627 px quadrant. All marks and energy paths
// use the same transform as the illustration, including after a zoom.
export const plates={
  bacterium:{origin:[0,0],scale:1,energy:[[164,372],[386,360],[370,213]],
    caption:'Бактерия со жгутиком. ДНК в нуклеоиде не окружена ядерной оболочкой.',
    sites:[
      ['cytoplasm',161,368,48,18],['wall',266,190,154,10],['membrane',274,213,151,7],
      ['nucleoid',265,301,172,67,-5],['plasmid',452,323,25,24],['flagellum',577,288,46,16,-35],
      ['ribosome',118,241,16,14],['ribosome',479,268,16,16],['ribosome',351,375,14,13]
    ]},
  archaeon:{origin:[627,0],scale:.94,energy:[[156,352],[375,368],[380,200]],
    caption:'Архея с белковым поверхностным слоем и археллумами. Оболочки разных архей устроены по-разному.',
    sites:[
      ['cytoplasm',156,352,37,18,40],['wall',305,159,58,18],['membrane',363,197,72,8,7],
      ['nucleoid',272,302,166,75,-12],['plasmid',446,340,26,25],['archaellum',568,297,50,35,-10],
      ['ribosome',135,249,18,16],['ribosome',436,287,17,14],['ribosome',305,392,17,14]
    ]},
  plant:{origin:[0,627],scale:.78,energy:[[330,120],[275,138],[275,131]],
    caption:'Клетка листа. Крупная вакуоль оттесняет ядро и хлоропласты к периферии. В этой же клетке есть митохондрии.',
    sites:[
      ['cytoplasm',332,126,29,18],['wall',318,92,193,10],['membrane',324,110,148,6],
      ['vacuole',383,305,117,129],['nucleus',150,293,84,86],['envelope',83,289,16,57,9],
      ['pore',88,283,8,9],['nucleolus',179,303,28,29],['chromatin',155,252,31,20],
      ['er',149,401,71,20,7],['er',143,192,79,22,-19],['golgi',539,306,32,49,9],
      ['mitochondrion',275,138,39,19],['mitochondrion',531,207,36,17,-43],['mitochondrion',259,442,41,20,15],
      ['chloroplast',128,148,69,26,-18],['chloroplast',451,152,74,32,12],
      ['chloroplast',506,421,67,31,-28],['chloroplast',111,439,64,28,22],
      ['ribosome',202,173,14,13],['vesicle',551,243,11,11],['cytoskeleton',319,151,24,7]
    ]},
  fungus:{origin:[627,627],scale:.78,energy:[[349,158],[273,148],[273,140]],
    caption:'Дрожжевая клетка. Видны ядро, вакуоль и митохондрии. В стенке есть хитин и глюканы. Хлоропластов нет.',
    sites:[
      ['cytoplasm',349,158,26,31],['wall',315,84,77,11],['membrane',328,105,86,6],
      ['vacuole',412,213,105,92,-14],['nucleus',176,294,94,93],['envelope',101,295,15,57],
      ['nucleolus',198,305,32,31],['chromatin',174,257,35,19],['pore',99,302,8,10],
      ['er',174,416,107,22,6],['er',73,267,59,17,-66],['golgi',482,367,62,43],
      ['mitochondrion',273,148,47,24,-33],['mitochondrion',356,334,50,27,34],
      ['mitochondrion',536,290,43,21,-40],['mitochondrion',270,447,42,21,-13],['mitochondrion',392,434,49,21,15],
      ['ribosome',151,183,16,15],['vesicle',455,419,13,13],['cytoskeleton',350,464,29,10]
    ]}
};
export function stagePoint(type,[x,y]){
  const scale=plates[type].scale;
  return [380+(x-313.5)*scale,212+(y-300)*scale];
}
export function cutaway(type,select){
  const {origin:[x,y],scale,sites}=plates[type];
  const [left,top]=stagePoint(type,[0,0]);
  const group=svg('g',{transform:'translate('+left+' '+top+') scale('+scale+')'});
  const layer=svg('svg',{width:627,height:627,viewBox:[x,y,627,627].join(' '),overflow:'hidden','aria-hidden':'true'});
  layer.append(svg('image',{href:'art/cell-atlas.webp',width:1254,height:1254}));
  group.append(layer);
  if(select)sites.forEach(([id,x,y,rx,ry,r=0],i)=>{
    const target=svg('g',{'data-structure':id,'data-instance':i,class:'bio-organelle bio-plate-target',
      transform:'translate('+x+' '+y+') rotate('+r+')'});
    target.append(svg('ellipse',{rx,ry,class:'bio-plate-hit'}));
    group.append(hot(target,structures[id][0],()=>select(id,true,i)));
  });
  return group;
}
