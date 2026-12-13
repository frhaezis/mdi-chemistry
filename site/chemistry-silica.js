import {append,button,node} from './substance-ui.js';
import {spatial,electronPlan} from './chemistry-molecules-scene.js';

// A central SiO4 tetrahedron and the next Si on each of its four bridges.
export function silicaViews(){
  const atoms=[['Si',0,0,0,0,0,0]],bonds=[],lone=[0];
  const tilt=36*Math.PI/180;
  for(const [i,d] of [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]].entries()){
    const n=d.map(x=>x/Math.sqrt(3)),t=[d[1]/Math.SQRT2,-d[0]/Math.SQRT2,0];
    const a=2*Math.PI*i/4+.24,X=Math.cos(a),Y=Math.sin(a);
    const p=n.map(v=>1.61*v);
    atoms.push(['O',0,...p,1.3*X,1.3*Y],['Si',0,...p.map((v,k)=>v+1.61*(n[k]*Math.cos(tilt)+t[k]*Math.sin(tilt))),2.6*X,2.6*Y]);
    lone.push(2,0);
    bonds.push([0,2*i+1,1],[2*i+2,2*i+1,1]);
  }
  const state={edge:0,yaw:.33,pitch:.16,zoom:1,measure:'',focus:false};
  const frame=node('section','cm-molecule'),tabs=node('div','cm-tabs'),main=node('div','cm-layout');
  let tab=0;
  const labels=['Строение','Электронные пары','Формула Льюиса','Электронные конфигурации'];
  labels.forEach((s,i)=>tabs.append(button(s,()=>{tab=i;draw()},'tool-btn cm-action')));
  function choose(i){state.edge=i;draw()}
  function draw(){
    [...tabs.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===tab)));
    const panel=node('div','cm-panel'),side=node('aside','cm-side'),list=node('select','cm-select');
    bonds.forEach(([si,o],i)=>list.add(new Option('Si '+(si/2+1)+' — O '+((o+1)/2),i)));
    list.selectedIndex=state.edge;list.onchange=()=>choose(list.selectedIndex);
    panel.append(append(node('label','cm-choose'),node('span','','Связь'),list));
    if(tab===1||tab===2){
      const flat=electronPlan(atoms,bonds,lone,state,choose,tab===1);
      flat.setAttribute('aria-label','Фрагмент сетки кварца · '+labels[tab]);
      panel.append(append(node('div','cm-plan-wrap'),flat));
    }else{
      if(tab===3){
        const grid=node('div','cm-orbitals');
        for(const [symbol,config,s,p] of [['Si','[Ne] 3s² 3p²',3,['↑','↑','']],['O','[He] 2s² 2p⁴',2,['↑↓','↑','↑']]]){
          const cells=node('div','cm-orb-cells');
          ['↑↓',...p].forEach((v,i)=>cells.append(append(node('span','cm-orbital'),node('small','',s+(i?'p':'s')),node('b','',v||' '))));
          grid.append(append(node('div','cm-orb-row'),node('strong','',symbol+' '+config),cells));
        }
        panel.append(grid);
      }
      const view=spatial(atoms,bonds,[],state,{clouds:tab===3,onSelect:choose,onChange:()=>{}});
      panel.append(view.picture,append(node('div','cm-controls'),
        button('Si–O ≈ 161 пм',()=>{state.measure=state.measure?'':'length';draw()}),
        button('Сброс',()=>{Object.assign(state,{yaw:.33,pitch:.16,zoom:1,measure:''});draw()})));
    }
    side.append(node('h4','','Почему SiO₂, если вокруг Si четыре O?'),
      node('p','','Каждый O соединяет два Si. На один Si приходится 4 × ½ = 2 атома O. За четырьмя крайними Si сетка продолжается.'),
      node('p','',[
        'Поверни фрагмент. В центре тетраэдр с идеализированными углами O–Si–O около 109,5°. Мостики Si–O–Si изогнуты. Реальные углы зависят от структуры.',
        'В рамке × обозначает вклад Si, точка — O. У каждого мостикового O две общие и две неподелённые пары.',
        'Две одинарные связи у каждого O. Формальные заряды в этой записи равны нулю. Видимые концы обозначают границу рисунка.',
        'Ячейки описывают свободные атомы. В сетке у Si четыре σ-связи. Облака условно показывают области вдоль связей.'
      ][tab]),Object.assign(node('a','','Структура кварца · Webmineral'),{href:'https://webmineral.com/data/Quartz.shtml',target:'_blank',rel:'noopener'}));
    main.replaceChildren(panel,side);
  }
  draw();return append(frame,tabs,main);
}
