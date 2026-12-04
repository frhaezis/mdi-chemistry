const rounds = 6;
const chemistryPool = new Set(['H','He','C','N','O','F','Ne','Na','Mg','Al','Si','P','S','Cl','Ar','K','Ca','Fe','Cu','Zn','Br','Ag','I','Au','Hg','Pb']);
const cellParts = [
  ['Ядро','Где хранится большая часть ДНК растительной клетки?','В ядре находятся хромосомы с большей частью клеточной ДНК.',219,208],
  ['Хлоропласт','Какая структура улавливает свет для фотосинтеза?','В хлоропластах энергия света используется для синтеза сахаров.',252,126],
  ['Митохондрия','Где при клеточном дыхании образуется большая часть АТФ?','Митохондрии вырабатывают большую часть АТФ при аэробном дыхании.',283,292],
  ['Рибосома','На какой структуре из аминокислот собирается белок?','Рибосома читает матричную РНК и соединяет аминокислоты в цепочку.',269,171],
  ['Центральная вакуоль','Что запасает воду и помогает растительной клетке сохранять упругость?','Заполненная клеточным соком вакуоль поддерживает внутреннее давление клетки.',376,205],
  ['Клеточная стенка','Что образует жёсткий наружный каркас растительной клетки?','Стенка с целлюлозой поддерживает форму клетки и защищает её от разрыва.',469,283],
];
const leverSetups = [
  [3,2,2,2], [2,3,3,2], [1,3,2,2], [4,1,1,3], [3,1,2,2], [4,1,2,2],
  [2,2,1,3], [2,1,1,2], [2,3,4,2],
];
const names = {chemistry:'Угадай элемент',biology:'Кто работает в клетке?',physics:'Что перевесит?'};
const subjects = {chemistry:'Химия',biology:'Биология',physics:'Физика'};
const leverChoices = ['Слева','Равновесие','Справа'];

function shuffled(values) {
  const copy = [...values];
  for (let i=copy.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}

function makeRounds(subject,elements) {
  if(subject==='chemistry'){
    const pool=elements.filter(e=>chemistryPool.has(e.s));
    return shuffled(pool).slice(0,rounds).map(e=>({
      answer:e.name, options:shuffled([e.name,...shuffled(pool.filter(other=>other!==e)).slice(0,3).map(other=>other.name)]),
      question:'Как называется этот элемент?', note:`${e.name} обозначается ${e.s}. Число протонов — ${e.z}, это его порядковый номер.`, element:e,
    }));
  }
  if(subject==='biology'){
    return shuffled(cellParts).map(([answer,question,note,x,y])=>({
      answer,question,note,point:[x,y],options:shuffled([answer,...shuffled(cellParts.map(p=>p[0]).filter(n=>n!==answer)).slice(0,3)]),
    }));
  }
  const bank=leverSetups.map(([lm,ld,rm,rd])=>{
    const left=lm*ld,right=rm*rd;
    const tilt=Math.sign(right-left);
    const relation=tilt===0?'равны. Рычаг в равновесии.':`различаются. Опустится ${tilt<0?'левая':'правая'} сторона.`;
    return {answer:leverChoices[tilt+1], question:'Какая сторона рычага опустится?', options:leverChoices, tilt,
      note:`Слева ${lm} × ${ld} = ${left}, справа ${rm} × ${rd} = ${right}. Ускорение свободного падения одинаково, поэтому сравниваем произведения массы на плечо. Они ${relation}`,
      loads:[lm,ld,rm,rd]};
  });
  return shuffled([-1,0,1].flatMap(tilt=>shuffled(bank.filter(r=>r.tilt===tilt)).slice(0,2)));
}

const html=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
};
const button=(text,cls,action)=>{
  const node=html('button',cls,text);
  node.type='button';
  node.addEventListener('click',action);
  return node;
};
function visual(subject,round) {
  const area=html('div','game-visual game-visual--'+subject);
  if(subject==='chemistry'){
    const tile=html('div','game-element');
    tile.dataset.cat=round.element.cat;
    const number=html('span','game-element-number',String(round.element.z));
    number.setAttribute('aria-label','Порядковый номер '+round.element.z);
    tile.append(number,html('strong','',round.element.s),html('span','game-element-caption','Символ элемента'));
    area.append(tile);
  }else if(subject==='biology'){
    const img=html('img','');
    img.src='art/cell.svg';img.alt='Схема растительной клетки';img.width=620;img.height=420;
    const pin=html('span','game-cell-pin');pin.hidden=true;pin.setAttribute('aria-hidden','true');
    pin.style.left=(round.point[0]/620*100)+'%';pin.style.top=(round.point[1]/420*100)+'%';
    area.append(img,pin);
  }else{
    const [lm,ld,rm,rd]=round.loads;
    const lx=160-ld*40,rx=160+rd*40;
    const load=(x,m)=>`<rect class="lever-weight" x="${x-17}" y="57" width="34" height="32" rx="5"/><text x="${x}" y="78" text-anchor="middle">${m} кг</text>`;
    // All interpolated values come from the numeric exercise bank above.
    area.innerHTML=`<svg viewBox="0 0 320 152" role="img" aria-label="Слева: ${lm} кг, плечо ${ld} м. Справа: ${rm} кг, плечо ${rd} м.">
      <path class="lever-base" d="M160 97l-24 34h48z"/><path class="lever-axis" d="M89 131h142"/>
      <g class="lever-arm" style="--tilt:${round.tilt*11}deg">
        <path class="lever-axis" d="M29 97h262"/>${load(lx,lm)}${load(rx,rm)}
        <path class="lever-scale" d="M${lx} 112H${rx} M${lx} 108v8 M160 108v8 M${rx} 108v8"/>
        <text x="${(lx+160)/2}" y="127" text-anchor="middle">${ld} м</text>
        <text x="${(rx+160)/2}" y="127" text-anchor="middle">${rd} м</text>
      </g><circle class="lever-pivot" cx="160" cy="97" r="4"/>
    </svg>`;
  }
  return area;
}

export function bindGames(elements){
  const dialog=document.querySelector('#lab-game');
  let subject,deck,index,score,opener;
  function paint(moveFocus=false){
    const header=html('header','game-top');
    const title=html('h2','',names[subject]);title.id='lab-game-title';
    const words=html('div','');words.append(html('p','lab-kicker',subjects[subject]+' · Мини-игра'),title);
    const close=button('×','game-close',()=>dialog.close());
    close.setAttribute('aria-label','Закрыть игру');header.append(words,close);
    if(index===deck.length){
      const summary=html('div','game-end');
      const finalTitle=html('h3','','Игра завершена');finalTitle.tabIndex=-1;
      summary.append(finalTitle,html('p','game-result',score+' / '+deck.length),
        html('p','game-hint','Правильных ответов'),
        button('Сыграть ещё раз','lab-action',()=>start(subject,opener,true)));
      dialog.replaceChildren(header,summary);finalTitle.focus();return;
    }

    const current=deck[index], content=html('div','game-content');
    const info=html('div','game-info');
    info.append(html('span','','Раунд '+(index+1)+' из '+deck.length),html('span','','Счёт: '+score));
    const progress=html('progress','game-progress');progress.max=deck.length;progress.value=index;progress.setAttribute('aria-label','Пройдено раундов');
    const board=html('div','game-board');
    const drawing=visual(subject,current);
    const controls=html('div','game-controls');
    const question=html('h3','game-question',current.question);question.tabIndex=-1;
    const choices=html('div','game-options');
    const feedback=html('p','game-feedback');feedback.setAttribute('role','status');
    const next=button(index===deck.length-1?'Показать результат':'Следующий раунд','lab-action',()=>{index++;paint(true)});
    next.hidden=true;
    let answered=false;
    for(const choice of current.options){
      const option=button(choice,'game-option',()=>{
        if(answered)return;
        answered=true;
        const correct=choice===current.answer;
        if(correct)score++;
        for(const other of choices.children){
          other.setAttribute('aria-disabled','true');
          if(other.textContent===current.answer){other.dataset.mark='correct';other.setAttribute('aria-label',other.textContent+' — верный ответ');}
        }
        if(!correct){option.dataset.mark='incorrect';option.setAttribute('aria-label',choice+' — неверный ответ');}
        progress.value=index+1;info.lastChild.textContent='Счёт: '+score;
        drawing.classList.add('is-revealed');
        const pin=drawing.querySelector('.game-cell-pin');if(pin)pin.hidden=false;
        feedback.textContent=(correct?'Верно! ':'Не совсем. ')+current.note;
        next.hidden=false;
      });
      choices.append(option);
    }
    controls.append(question,choices,feedback,next);
    board.append(drawing,controls);content.append(info,progress,board);
    dialog.replaceChildren(header,content);
    if(moveFocus)question.focus();
  }
  function start(kind,trigger,restart=false){
    subject=kind;opener=trigger;deck=makeRounds(kind,elements);index=0;score=0;
    paint(restart);
    if(!dialog.open){dialog.showModal();dialog.querySelector('.game-question').focus();}
  }
  document.querySelectorAll('[data-game]').forEach(node=>node.addEventListener('click',()=>start(node.dataset.game,node)));
  dialog.addEventListener('close',()=>opener?.focus());
  window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();});
}
