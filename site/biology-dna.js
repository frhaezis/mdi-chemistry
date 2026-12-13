import {append,node,svg,hot,controls,action,pressed} from './explorer-ui.js';

const sequence='АТГЦАГТЦАГЦ',partner={А:'Т',Т:'А',Г:'Ц',Ц:'Г'};
const pigments={А:'#ffcb7a',Т:'#f39ca5',Г:'#89dcbb',Ц:'#a0caff'};
const names={А:'аденин',Т:'тимин',Г:'гуанин',Ц:'цитозин'};
const line=(x1,y1,x2,y2,stroke,width=1,extra={})=>svg('line',{x1,y1,x2,y2,stroke,'stroke-width':width,'stroke-linecap':'round',...extra});
const label=(x,y,s,fill='#dcf6ef',size=14)=>svg('text',{x,y,fill,'font-size':size,'text-anchor':'middle','font-weight':650},s);
const bonds=a=>a==='Г'||a==='Ц'?3:2;

export function dnaFragment(box){
  const range=Object.assign(node('input'),{type:'range',min:'1',max:'4',value:'1'});
  range.setAttribute('aria-label','Развернуть фрагмент ДНК');
  const status=node('p','bio-dna-status'),info=node('p','bio-dna-info');
  status.setAttribute('role','status');
  const test=action('Подобрать основание',()=>{quiz=!quiz;render();});
  const answers=controls('Выбери основание второй цепи');
  const tools=controls('Работа с парой',test);
  const control=append(node('label','ex-slider'),node('span','','Развернуть фрагмент двойной цепи'),range);
  box.setAttribute('viewBox','0 0 360 218');box.classList.add('bio-dna');
  let chosen=2,quiz=false;
  for(const letter of Object.keys(partner))answers.append(action(letter,()=>{
    const base=sequence[chosen];
    if(letter===partner[base]){
      quiz=false;render();
      info.textContent='Верно. '+info.textContent;test.focus({preventScroll:true});
    }else{
      info.textContent=letter===base?'Другой цепи нужно комплементарное основание. Копировать букву нельзя.':
        'Проверь сочетание. В стандартной паре с основанием «'+base+'» образуется '+bonds(base)+' водородные связи. Попробуй ещё раз.';
    }
  }));
  function render(){
    const count=Number(range.value),pairs=count*2+3;
    chosen=Math.min(chosen,pairs-1);
    const start=180-13.5*(pairs-1),end=360-start;
    box.replaceChildren();
    // Orthographic projection of two backbones, drawn in depth order with their rungs.
    const point=(i,offset)=>{const a=i*2*Math.PI/10.5+offset;return [start+i*27,45+25*Math.sin(a),Math.cos(a)]};
    const strokes=[];
    for(const phase of [0,Math.PI])for(let n=0;n<(pairs-1)*6;n++){
      const [x,y,z]=point(n/6,phase),[u,v]=point((n+1)/6,phase);
      const rib=line(x,y,u,v,phase?'#98e2bf':'#93bcff',4.3+z);
      rib.setAttribute('opacity',.73+.27*z);strokes.push([z,rib]);
    }
    const a=sequence[chosen],b=partner[a];
    const x0=start+chosen*27;
    box.append(svg('rect',{x:x0-13,y:7,width:26,height:205,rx:11,fill:'#ffe0a6','fill-opacity':.10,stroke:'#f9ce87','stroke-width':1.2}));
    for(let i=0;i<pairs;i++){
      const [x,y]=point(i,0),[,v]=point(i,Math.PI);
      strokes.push([0,line(x,y,x,v,i===chosen?'#ffcd77':'#81a9aa',i===chosen?5:3)]);
    }
    for(const [,s] of strokes.sort((a,b)=>a[0]-b[0]))box.append(s);
    box.append(line(start-8,103,end+8,103,'#93bcff',3),line(start-8,193,end+8,193,'#98e2bf',3),
      label(start-25,108,'5′'),label(end+25,108,'3′'),label(start-25,198,'3′'),label(end+25,198,'5′'));
    for(let i=0;i<pairs;i++){
      const x=start+i*27,letter=sequence[i],other=partner[letter],n=bonds(letter),hidden=quiz&&i===chosen;
      const hit=hot(svg('g',{'data-dna-index':i,'aria-pressed':String(i===chosen)}),'Пара '+(i+1)+' · '+letter+' и '+(hidden?'неизвестное основание':other),()=>{
        chosen=i;render();box.querySelector('[data-dna-index="'+i+'"]').focus({preventScroll:true});
      });
      hit.append(svg('rect',{x:x-13,y:6,width:26,height:205,fill:'transparent'}));
      for(const [letterHere,y,hide] of [[letter,121,false],[other,175,hidden]]){
        hit.append(line(x,y<150?103:193,x,y,'#b3c9ce',2),
          svg('rect',{x:x-11,y:y-12,width:22,height:24,rx:5,fill:hide?'#fff':pigments[letterHere]}),
          label(x,y+5,hide?'?':letterHere,'#112435',15));
      }
      for(let j=0;j<n;j++){
        const dx=(j-(n-1)/2)*5;
        hit.append(line(x+dx,137,x+dx,159,i===chosen?'#ffda88':'#adc3cd',1.6,{'stroke-dasharray':'3 4'}));
      }
      box.append(hit);
    }
    status.textContent=pairs+' пар оснований · '+count+' из 4';
    info.textContent=quiz?'Какое основание встанет напротив «'+a+'»? Подсказка — посчитай пунктирные линии.':
      'Пара '+(chosen+1)+' · '+names[a]+' и '+names[b]+'. Между ними '+bonds(a)+' водородные связи. Выбери другую пару и сравни.';
    test.textContent=quiz?'Показать ответ':'Подобрать основание';pressed(test,quiz);answers.hidden=!quiz;
  }
  range.oninput=render;render();
  return [control,status,info,tools,answers,node('p','muted small','Сверху показан виток в проекции, снизу тот же участок в развёрнутом виде. Цепи направлены противоположно. Синяя идёт от 5′ к 3′ слева направо, зелёная — справа налево.')];
}
