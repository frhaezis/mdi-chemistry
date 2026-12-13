import {append,canvas,hot,svg,text} from './explorer-ui.js';
import {molecules} from './data/biology-processes.js';

const path=(d,stroke='#91dcb3',other={})=>svg('path',{d,fill:'none',stroke,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round',...other});
const rect=(x,y,w,h,fill='#285442',stroke='#8cd8b2',rx=9)=>svg('rect',{x,y,width:w,height:h,rx,fill,stroke});
const dot=(cx,cy,r,fill,stroke=fill)=>svg('circle',{cx,cy,r,fill,stroke});
const oval=(cx,cy,rx,ry,fill='#254c40',stroke='#8edcb6')=>svg('ellipse',{cx,cy,rx,ry,fill,stroke,'stroke-width':1.4});
const C={old:'#88d9b1',new:'#a6dcff',pink:'#f4a8ba',warm:'#f3ce83',violet:'#d6b7ff'};
function caption(v,x,y,t){
  const n=text(x,y,t,'ex-svg-label');n.setAttribute('text-anchor','middle');v.append(n);
}
export function molecularPicture(process,i,highlight,onPick){
  const v=canvas('0 0 640 284','Схема процесса: '+process,'bio-molecule-canvas');
  function entity(id,...shapes){
    const g=append(svg('g',{'data-molecular-entity':id}),...shapes);
    g.classList.toggle('is-chosen',id===highlight);
    v.append(hot(g,molecules[id][0],()=>onPick(id)));return g;
  }
  function helix(a,b,y,key='DNA',color=C.old,other=color){
    const offset=f=>20*(process==='replication'&&i===0?Math.cos(4*Math.PI*f):Math.sin(4*Math.PI*f));
    const track=(sign)=>Array.from({length:81},(_,j)=>(j?'L':'M')+(a+(b-a)*j/80)+' '+(y+sign*offset(j/80))).join(' ');
    const rungs=Array.from({length:14},(_,j)=>{
      const x=a+(b-a)*j/14,dy=offset(j/14);return path('M'+x+' '+(y-dy)+' V'+(y+dy),C.warm,{'stroke-width':1.7});
    });
    entity(key,...rungs,path(track(-1),color),path(track(1),other));
  }
  if(process==='replication'){
    v.classList.add('bio-replication');
    if(i<4)caption(v,320,31,'Синтез 5′ → 3′');
    if(i===0){helix(87,555,138);entity('direction',text(52,106,'3′'),text(565,106,'5′'),text(52,183,'5′'),text(565,183,'3′'))}
    else if(i===4){
      helix(89,552,94,'DNA',C.old,C.new);helix(89,552,196,'DNA',C.new,C.old);
      for(const [x,color,name] of [[85,C.old,'Исходная цепь'],[353,C.new,'Новая цепь']]){
        v.append(path('M'+x+' 57 h36',color,{'stroke-width':5}),text(x+47,62,name));
      }
      entity('ligase',rect(286,174,55,42,'#735d36',C.warm),text(302,202,'Л'));
      caption(v,320,257,'В каждой копии одна исходная цепь');
    }else{
      helix(396,551,139);
      entity('helicase',oval(377,138,29,25,'#4b3b64',C.violet),text(369,145,'Х'));
      entity('direction',text(56,106,'3′'),text(56,196,'5′'),
        ...(i>=2?[path('M93 65 H321 M309 60 L321 65 L309 70',C.warm),text(59,69,'5′'),text(326,69,'3′')]:[]));
      entity('DNA',path('M87 102 H302 Q360 102 396 138'),path('M87 192 H302 Q360 192 396 138'));
      if(i>=2){
        entity('primer',path('M106 119 H155',C.pink,{'stroke-width':8}),
          ...(i===3?[152,224,302].map(x=>path('M'+x+' 177 h10',C.pink,{'stroke-width':8})):[]));
        entity('leading',path('M155 119 H'+(i===2?243:345),C.new,{'stroke-width':6}));
        entity('polymerase',oval(i===2?237:339,119,24,17,'#3b5974',C.new),text(i===2?228:330,124,'П'));
      }
      if(i===3){
        entity('lagging',text(59,223,'3′'),text(326,223,'5′'),...[96,170,245].map(x=>
          path('M'+(x+54)+' 219 h-54 m10 -5 l-10 5 10 5',C.warm)));
        entity('okazaki',...[[96,152],[170,224],[245,302]].map(([a,b])=>path('M'+a+' 177 H'+b,C.new,{'stroke-width':6})));
        caption(v,209,261,'Фрагменты Оказаки');
      }
    }
  }else if(process==='transcription'){
    caption(v,320,42,'ВЫБРАННЫЙ УЧАСТОК ДНК');
    if(i===0){helix(70,570,112);entity('template',path('M85 146 H555',C.warm,{'stroke-width':5}),text(248,180,'Матричная цепь'))}
    else{
      entity('template',path('M72 102 H225 Q290 142 349 102 H565',C.old),path('M72 124 H225 Q290 82 349 124 H565',C.old));
      entity('rnaPol',oval(i===1?290:420,115,48,37,'#664b61',C.pink),text(i===1?275:405,121,'РНК'));
      entity('RNA',path(i===1?'M297 123 Q275 178 122 199':'M502 196 Q380 173 250 198 T100 194',C.new,{'stroke-width':6}));
      caption(v,320,250,i===1?'РАСТУЩИЙ ТРАНСКРИПТ':'ОТДЕЛЬНЫЙ ТРАНСКРИПТ');
    }
  }else if(process==='processing'){
    caption(v,320,48,i<2?'ПЕРВИЧНЫЙ ТРАНСКРИПТ':'ЗРЕЛАЯ мРНК');
    const y=122,gap=i===2?0:145;
    entity('exon',rect(118,y,126,37,'#2b5b4b',C.old),rect(244+gap,y,126,37,'#305266',C.new),
      text(151,y+24,'Экзон 1'),text(275+gap,y+24,'Экзон 2'));
    if(i===0)entity('intron',path('M247 140 H383',C.pink,{'stroke-width':7,'stroke-dasharray':'9 6'}),text(285,115,'Интрон'));
    if(i===1){
      entity('intron',path('M239 141 C287 79 349 204 386 142 Q323 228 269 164',C.pink,{'stroke-width':6}));
      entity('splice',rect(267,88,103,30,'#524670',C.violet),text(278,108,'Сплайсосома'));
    }
    if(i===2)entity('mrna',path('M113 195 H375',C.old,{'stroke-width':4}),text(172,225,'Экзоны соединены'));
  }else if(process==='translation'){
    const codons=['AUG','GCU','UAA'],triplet=[0,1,1,2][i];
    entity('mrna',path('M68 174 H577',C.new,{'stroke-width':4}));
    const x=150+triplet*130;
    if(i<3)entity('ribosome',oval(x+50,132,88,57,'#3e5a56',C.old),oval(x+50,180,77,22,'#345256',C.old));
    for(let j=0;j<3;j++)entity('codon',rect(150+j*130,157,100,36,j===triplet?'#585339':'#273d35',j===triplet?C.warm:C.old),text(177+j*130,181,codons[j]));
    if(i===1||i===2){
      entity('trna',path('M'+(x+50)+' 142 v-44 l-18 -14 m18 14 l18 -14',C.pink,{'stroke-width':6}));
      entity('anticodon',text(x+7,146,'3′–CGA–5′'));
      entity('amino',dot(x+50,72,12,C.warm));
    }
    if(i>=2)entity('peptide',path('M214 66 Q248 29 280 60 T337 51',C.violet),...[[214,66],[242,50],[272,55],[304,65],[337,51]].map(([a,b])=>dot(a,b,9,C.violet)));
    caption(v,320,239,i===3?'СТОП · ЦЕПЬ ОСВОБОЖДАЕТСЯ':'КОДОНЫ НА мРНК');
  }else{
    const poses=[
      [[100,115],[157,134],[213,111],[271,137],[328,111],[385,132],[442,112],[500,133]],
      [[164,156],[205,118],[246,146],[281,190],[321,153],[357,91],[405,108],[456,145]],
      [[233,142],[253,91],[309,79],[362,113],[349,160],[303,197],[267,172],[308,139]]
    ];
    const pts=poses[i];
    entity(i===2?'protein':'peptide',path(pts.map(([x,y],j)=>(j?'L':'M')+x+' '+y).join(' '),C.pink,{'stroke-width':9}));
    entity('amino',...pts.map(([x,y],j)=>dot(x,y,9,j%2?C.old:C.warm)));
    if(i===1)entity('chaperone',path('M190 79 Q320 15 472 85 M201 197 Q328 259 471 181',C.violet,{'stroke-width':9,opacity:.66}),text(268,47,'Возможная помощь шаперона'));
    caption(v,320,249,i===2?'ПРОСТРАНСТВЕННАЯ ФОРМА':'ГИБКАЯ ПОЛИПЕПТИДНАЯ ЦЕПЬ');
  }
  return v;
}

function chromo(x,y,duplicated,tone,recombinant=false){
  const g=svg('g',{transform:'translate('+x+' '+y+')'});
  const top=duplicated?'M-8 -14 Q10 0 -8 14 M8 -14 Q-10 0 8 14':'M0 -13 Q-5 0 0 13';
  g.append(path(top,tone,{'stroke-width':5}),dot(0,0,2.4,'#fff1c8'));
  if(recombinant)g.append(path('M6 -12 l-3 5',tone===C.pink?C.new:C.pink,{'stroke-width':5}));
  return g;
}
export function cyclePicture(kind,stage,max=false){
  const v=canvas('0 0 640 280','Модель хромосом и клеток','bio-cycle-canvas');
  const tones=[C.new,C.pink,C.new,C.pink];
  function cell(x,y,r,coords,{duplicated=false,spindle=false,cross=false,nuclear=false}={}){
    const g=append(svg('g'),oval(x,y,r,r*.75,'#1c4136','#90d8ac'));
    if(spindle){
      g.append(dot(x-r*.78,y,3,'#f5cb91'),dot(x+r*.78,y,3,'#f5cb91'));
      for(const [x1,y1] of coords)g.append(path('M'+(x-r*.78)+' '+y+' L'+(x+x1)+' '+(y+y1)+' L'+(x+r*.78)+' '+y,'#77c5a5',{'stroke-width':1,opacity:.43}));
    }
    if(nuclear)g.append(oval(x,y,r*.54,r*.52,'#534364','#d3b6ff'));
    coords.forEach(([a,b,c],i)=>g.append(chromo(x+a,y+b,duplicated,c??tones[i%4],cross&&i===1)));
    v.append(g);
  }
  const four=[[-23,-24],[20,-24],[-23,23],[20,23]];
  const two=[[-13,-11,C.new],[13,11,C.pink]];
  if(stage==='two'||stage==='nuclei'){
    if(stage==='nuclei')v.append(oval(320,130,220,104,'#193d32','#91d3af'));
    cell(193,130,80,four,{nuclear:true});cell(447,130,80,four,{nuclear:true});
  }else if(['first-two','second-align','second-split','four'].includes(stage)){
    if(stage==='four')for(const [x,y] of [[169,80],[468,80],[169,203],[468,203]])cell(x,y,59,two);
    else for(const x of [193,447])cell(x,130,87,stage==='second-align'?[[0,-22,C.new],[0,22,C.pink]]:stage==='second-split'?[[-35,-15,C.new],[35,-15,C.new],[-35,17,C.pink],[35,17,C.pink]]:two,
      {duplicated:stage!=='second-split',spindle:stage!=='first-two'});
  }else{
    const assoc=stage==='pairs'||stage==='pairs-aligned';
    const pts=assoc?(stage==='pairs'?[[-18,-23],[-1,-23],[-18,23],[-1,23]]:[[-9,-23],[9,-23],[-9,23],[9,23]]):
      stage==='aligned'?[[0,-45],[0,-15],[0,15],[0,45]]:
      stage==='separate'?[-65,65].flatMap(x=>[-45,-15,15,45].map(y=>[x,y])):
      stage==='homologs'?[[-57,-22,C.new],[-57,22,C.new],[57,-22,C.pink],[57,22,C.pink]]:four;
    cell(320,132,147,pts,{duplicated:!['single','separate'].includes(stage),
      spindle:['aligned','pairs-aligned','separate','homologs'].includes(stage),cross:assoc,nuclear:['single','copy','copied'].includes(stage)});
    if(stage==='copy')caption(v,320,234,'2C → 4C · КОПИРУЕТСЯ ДНК');
  }
  if(max)v.setAttribute('viewBox','72 14 496 240');
  return v;
}
