'use strict';

window.holidayFortune = (() => {
 const sectors = [
  ['+100 ФК', 100, '#194954'], ['Удвоение', 0, '#83521c'],
  ['Пусто', 0, '#223454'], ['+500 ФК', 500, '#8a5930'],
  ['Повтор', 0, '#275749'], ['+200 ФК', 200, '#3f3861'],
  ['Сгорание', 0, '#693048'], ['+300 ФК', 300, '#22516c']
 ];
 const fresh = () => ({
  fund:2000, cap:1000, paid:0, player:1, bank:0, remaining:3, done:false,
  history:[], angle:0, spin:null, message:'Первое вращение', effect:''
 });
 const remainingFund = w => w.fund === null ? Infinity : Math.max(0,w.fund-w.paid);
 const limit = w => Math.min(w.cap ?? Infinity,remainingFund(w));
 const locked = w => !!w.spin && Date.now()<w.spin.end;
 const canSpin = w => !locked(w)&&!w.done&&remainingFund(w)>0;
 const canTake = w => !locked(w)&&!w.done&&w.bank>0;
 function finish(w,reason){
  w.done=true;
  w.bank=Math.min(w.bank,limit(w));
  w.paid+=w.bank;
  w.history=[...w.history,{player:w.player,amount:w.bank}].slice(-12);
  w.message=reason || ('Выигрыш · '+w.bank+' ФК');
  w.effect=w.bank>0?'gold':reason?'burn':'';
 }
 function change(raw,action,payload){
  const {undo,...current}=raw??fresh();
  if(locked(current))return;
  if(action==='undo')return undo?{...undo,spin:null}:undefined;
  const w={...current};
  if(action==='spin'&&canSpin(w)){
   const index=payload ?? (crypto.getRandomValues(new Uint32Array(1))[0]%sectors.length);
   const target=(360-index*45)%360;
   const start=w.angle;
   w.angle=target;
   w.spin={start,turn:5*360+(target-start+360)%360,end:Date.now()+6500,index};
   w.effect='';
   w.message=sectors[index][0];
   if(index===4||(w.bank===0&&(index===1||index===6))){
    w.message=index===4?'Повтор · попытка сохранена':'Нулевой банк · бесплатный повтор';
   }else if(index===6){
    w.bank=0;
    w.remaining=0;
    finish(w,'Сгорание · 0 ФК');
   }else{
    const earned=index===1?w.bank*2:w.bank+sectors[index][1];
    w.bank=Math.min(earned,limit(w));
    w.remaining--;
    if(index===1||index===3)w.effect='gold';
    if(w.remaining===0)finish(w);
    else if(earned>w.bank)w.message+=' · достигнут лимит';
   }
  }else if(action==='take'&&canTake(w)){
   finish(w);
  }else if(action==='next'&&w.done){
   Object.assign(w,{player:w.player+1,bank:0,remaining:3,done:false,spin:null,message:'Первое вращение',effect:''});
  }else if(action==='settings'){
   Object.assign(w,payload);
   if(!w.done)w.bank=Math.min(w.bank,limit(w));
  }else if(action==='reset'){
   Object.assign(w,fresh(),{fund:current.fund,cap:current.cap});
  }else return;
  return {...w,undo:{...current,spin:null,effect:''}};
 }
 const money = n => new Intl.NumberFormat('ru').format(n)+' ФК';
 const tau = Math.PI*2;
 function paint(canvas,angle,selected){
  const c=canvas.getContext('2d');
  c.clearRect(0,0,800,800);
  const circle=(x,y,r,fill)=>{
   c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill();
  };
  const gradient=c.createLinearGradient(98,45,710,760);
  for(const [at,color] of [[0,'#614323'],[.18,'#f8dda0'],[.38,'#9b622f'],[.63,'#e6b874'],[.81,'#fff0bb'],[1,'#88602c']])gradient.addColorStop(at,color);
  c.save();
  c.translate(400,409);
  c.rotate(angle*Math.PI/180);
  circle(0,0,368,gradient);
  circle(0,0,348,'#2d1f24');
  sectors.forEach(([label,,color],i)=>{
   const a=i*tau/8-Math.PI/2;
   c.beginPath();c.moveTo(0,0);c.arc(0,0,343,a-tau/16,a+tau/16);c.closePath();
   c.fillStyle=color;c.fill();
   c.strokeStyle='#e2bd78';c.lineWidth=2;c.stroke();
   if(i===selected){
    c.fillStyle='#ffdb706b';c.fill();
    c.strokeStyle='#fff0b3';c.lineWidth=6;c.stroke();
   }
   c.save();
   c.translate(Math.cos(a)*246,Math.sin(a)*246);
   c.rotate(-angle*Math.PI/180);
   c.font='700 36px system-ui, sans-serif';
   c.textAlign='center';c.textBaseline='middle';
   c.fillStyle='#fff5dc';c.shadowColor='#080c16';c.shadowBlur=6;
   c.fillText(label,0,0,181);
   c.restore();
   const peg=a+tau/16;
   circle(354*Math.cos(peg),354*Math.sin(peg),7,'#3f271b');
   circle(354*Math.cos(peg)-1,354*Math.sin(peg)-1,5,'#fff0b3');
  });
  circle(0,0,93,gradient);
  circle(0,0,82,'#11212b');
  for(let i=0;i<9;i++){
   const a=i*tau/9;
   circle(Math.cos(a)*57,Math.sin(a)*57,9,i%3===0?'#f7d387':'#6fb9b4');
  }
  circle(0,0,37,gradient);
  circle(0,0,21,'#f7dc9f');
  c.restore();
 }
 function confetti(node){
  for(let i=0;i<28;i++){
   const particle=document.createElement('i');
   const angle=i*tau/28;
   const radius=90+i%5*51;
   particle.style.setProperty('--x',Math.cos(angle)*radius+'px');
   particle.style.setProperty('--y',Math.sin(angle)*radius+'px');
   particle.style.setProperty('--twist',i*61+'deg');
   node.append(particle);
  }
 }
 function projector(stage,w,element){
  const display=element(stage,'div',undefined,'fortune-layout');
  const wheel=element(display,'div',undefined,'fortune-wheel');
  const canvas=element(wheel,'canvas');
  canvas.width=canvas.height=800;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label','Восемь секторов: '+sectors.map(x=>x[0]).join(', '));
  const pointer=element(wheel,'div',undefined,'fortune-pointer');
  const readout=element(display,'div',undefined,'fortune-readout');
  element(readout,'h1','Колесо фортуны');
  const participant=element(readout,'p','Игрок '+w.player);
  participant.className='fortune-player';
  const bankLabel=element(readout,'p','Банк раунда');
  const bank=element(readout,'strong');
  const tries=element(readout,'div',undefined,'fortune-tries');
  const result=element(readout,'p',undefined,'fortune-result');
  result.setAttribute('role','status');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const update=(snapshot,message)=>{
   bankLabel.textContent=snapshot.done?'Итоговый выигрыш':'Банк раунда';
   bank.textContent=money(snapshot.bank);
   tries.replaceChildren();
   tries.setAttribute('aria-label','Осталось вращений: '+snapshot.remaining+' из 3');
   for(let i=0;i<3;i++)element(tries,'span',undefined,i<snapshot.remaining?'available':'');
   result.textContent=message;
  };
  const animate=()=>{
   if(!display.isConnected)return;
   if(locked(w)){
    const progress=Math.max(0,Math.min(1,1-(w.spin.end-Date.now())/6500));
    const eased=1-Math.pow(1-progress,3)*(1+3*progress);
    const angle=w.spin.start+w.spin.turn*eased;
    if(!reduced){
     paint(canvas,angle,-1);
     const phase=((angle+22.5)%45)/45;
     pointer.style.transform='translateX(-50%) rotate('+(-22*Math.sin(Math.PI*Math.min(1,phase*3)))+'deg)';
    }
    requestAnimationFrame(animate);
    return;
   }
   pointer.style.transform='';
   paint(canvas,w.angle,w.spin?.index??-1);
   update(w,w.message);
   if(!reduced&&w.effect==='gold')confetti(element(wheel,'div',undefined,'fortune-confetti'));
   if(!reduced&&w.effect==='burn')bank.classList.add('fortune-burn');
  };
  if(locked(w)){
   update(w.undo??w,'Колесо вращается');
   paint(canvas,w.spin.start,-1);
  }
  animate();
 }
 return {fresh,change,locked,canSpin,canTake,projector,money,remainingFund};
})();
