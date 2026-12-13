import {append,node,svg,button} from './substance-ui.js';

// Rounded classroom values at 25 °C. All four salts have 1:1 stoichiometry.
export const solids={
  AgCl:['AgCl','Ag⁺','Cl⁻',1.8e-10,'белый','#f5fafc'],
  AgBr:['AgBr','Ag⁺','Br⁻',5e-13,'кремовый','#ffdfab'],
  AgI:['AgI','Ag⁺','I⁻',8.3e-17,'жёлтый','#ffcf54'],
  BaSO4:['BaSO₄','Ba²⁺','SO₄²⁻',1.1e-10,'белый','#f5fafc']
};
export function partition(a,b,k){
  const q=a*b;
  // Stable even with a large excess of one ion. (a-x)(b-x)=Ksp.
  const saturated=Math.abs(q-k)<=k*1e-10;
  const solid=saturated||q<k?0:2*(q-k)/(a+b+Math.sqrt((a-b)**2+4*k));
  return {q,solid,saturated};
}
function scientific(n){
  if(!n)return '0';
  const [m,e]=n.toExponential(2).split('e');
  return Number(m).toLocaleString('ru')+' × 10'+String(Number(e)).replace(/[-0-9]/g,x=>x==='-'?'⁻':'⁰¹²³⁴⁵⁶⁷⁸⁹'[x]);
}
function diagram(cation,anion,k){
  const plot=svg('svg',{viewBox:'0 0 336 273',class:'cc-phase',role:'img'});
  const x=v=>50+(v+9)*44,y=v=>221-(v+9)*31;
  const line=(u,v,r,s,color,width=1)=>svg('line',{x1:u,y1:v,x2:r,y2:s,stroke:color,'stroke-width':width});
  const label=(u,v,s,fill='#c7d6ef',anchor='middle')=>svg('text',{x:u,y:v,'font-size':13,'text-anchor':anchor,fill},s);
  const c=Math.log10(k),lo=Math.max(-9,c+3),hi=Math.min(-3,c+9);
  const path=[[x(lo),y(c-lo)],[x(hi),y(c-hi)],[x(-3),y(-3)]];
  if(hi< -3)path.splice(2,0,[x(-3),y(-9)]);
  if(hi< -3)path.push([x(lo),y(-3)]);
  plot.append(svg('rect',{x:50,y:35,width:264,height:186,fill:'#14354c'}),
    svg('polygon',{points:path.map(p=>p.join(',')).join(' '),fill:'#593f29'}));
  for(let i=-9;i<=-3;i++){
    plot.append(line(x(i),35,x(i),221,'#ffffff28'),line(50,y(i),314,y(i),'#ffffff28'));
    if(i%2)plot.append(label(x(i),239,scientific(10**i).slice(4)),label(43,y(i)+5,scientific(10**i).slice(4),'#c7d6ef','end'));
  }
  plot.append(label(50,21,anion+' · моль/л ↑','#c7d6ef','start'),label(314,263,cation+' · моль/л →','#c7d6ef','end'),
    line(x(lo),y(c-lo),x(hi),y(c-hi),'#ffdf97',2.4));
  const cross=svg('g',{});
  plot.append(cross);
  return [plot,(u,v,status)=>{
    const a=x(u),b=y(v);
    cross.replaceChildren(line(50,b,a,b,'#faebcc',1.3),line(a,b,a,221,'#faebcc',1.3),
      svg('circle',{cx:a,cy:b,r:10,fill:'#ffffff30'}),
      svg('circle',{cx:a,cy:b,r:5,fill:'#07182c',stroke:'white','stroke-width':2.8}));
    plot.setAttribute('aria-label',status+' По горизонтали концентрация '+cation+', по вертикали '+anion+'.');
  }];
}
export function solubility(key){
  const [name,cation,anion,k,color,tint]=solids[key];
  const panel=append(node('details','cc-solubility'),node('summary','','Всегда ли выпадает осадок '+name+'?'));
  const wrap=node('div','cc-sol-grid'),controls=node('div'),result=node('div','cc-sol-result');
  const [plot,move]=diagram(cation,anion,k);
  const fields=[cation,anion].map(ion=>{
    const slider=Object.assign(node('input'),{type:'range',min:'-9',max:'-3',step:'any',value:'-5'});
    slider.setAttribute('aria-label','Концентрация '+ion);
    const value=node('span');
    controls.append(append(node('label'),node('b','',ion),value,slider));
    slider.oninput=()=>update();
    return {slider,value};
  });
  let original=null;
  const dilution=button('Разбавить в 10 раз',()=>{
    if(original){
      fields.forEach(({slider},i)=>slider.value=original[i]);
      original=null;
    }else{
      original=fields.map(({slider})=>slider.valueAsNumber);
      fields.forEach(({slider},i)=>slider.value=original[i]-1);
    }
    update();
  });
  const resultNote=node('p','cc-dilution');
  function select(e){
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(plot.getScreenCTM().inverse());
    fields[0].slider.value=(p.x-50)/44-9;
    fields[1].slider.value=(221-p.y)/31-9;
    update();
  }
  plot.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    plot.setPointerCapture(e.pointerId);
    select(e);
  });
  plot.addEventListener('pointermove',e=>{if(plot.hasPointerCapture(e.pointerId))select(e);});
  const status=node('strong'),equation=node('p'),explain=node('p'),bars=node('div','cc-sol-bars');
  status.setAttribute('role','status');
  function update(){
    const log=fields.map(({slider,value})=>{
      const v=slider.valueAsNumber;
      value.textContent=scientific(10**v)+' моль/л';
      slider.setAttribute('aria-valuetext',value.textContent);
      return v;
    });
    if(original&&log.some((v,i)=>Math.abs(v-original[i]+1)>1e-8))original=null;
    dilution.disabled=!original&&Math.min(...log)<-8;
    dilution.textContent=original?'Вернуть смесь':'Разбавить в 10 раз';
    resultNote.textContent=original?'До осаждения обе концентрации уменьшились в 10 раз. Поэтому Q уменьшилось в 100 раз.':dilution.disabled?'При разбавлении точка уйдёт за пределы шкалы.':'';
    resultNote.hidden=!resultNote.textContent;
    const [a,b]=log.map(v=>10**v),{q,solid,saturated}=partition(a,b,k);
    status.textContent=solid?'Возможно осаждение '+name:saturated?'Раствор насыщен':'Осадок не образуется';
    status.style.color=solid?'#ffde99':'#96e8ec';
    equation.textContent='Q = ['+cation+'] × ['+anion+'] = '+scientific(q)+(solid?' > ':saturated?' = ':' < ')+scientific(k)+' (ПР)';
    if(!saturated&&scientific(q)===scientific(k))equation.textContent='При округлении Q ≈ ПР. До округления Q '+(solid?'больше':'меньше')+' ПР.';
    move(...log,status.textContent);
    bars.replaceChildren();
    for(const [ion,amount] of [[cation,a],[anion,b]]){
      const fraction=Math.min(1,solid/amount);
      const mark=node('i');
      mark.style.width=100*fraction+'%';
      mark.style.background=tint;
      const label=fraction>.999?' >99,9':fraction>0&&fraction<.001?'<0,1':(100*fraction).toLocaleString('ru',{maximumFractionDigits:1});
      bars.append(append(node('div'),node('b','',ion),append(node('span'),mark),node('span','',label+' %')));
    }
    explain.textContent=solid?'В осадке при равновесии '+scientific(solid)+' моль на литр. Числа ионов равны, доли могут различаться. Цвет — '+color+'. Следовые количества могут быть незаметны.':
      saturated?'Произведение концентраций уже равно ПР. Добавь один из ионов, чтобы началось осаждение.':
      'Ионов недостаточно для насыщения. Увеличь одну концентрацию или обе, чтобы пересечь золотую линию.';
  }
  const boundary=button('На границу насыщения',()=>{
    for(const {slider} of fields)slider.value=String(Math.log10(k)/2);
    update();
  });
  controls.append(append(node('div','cc-terms'),boundary,dilution),resultNote);
  result.append(status,equation,node('small','','Доля каждого иона в осадке'),bars,explain);
  wrap.append(append(node('div'),plot,node('small','','Перемещай точку. В золотой зоне возможен осадок. Шаг сетки — в 10 раз.')),append(controls,result));
  const source=Object.assign(node('a','', 'OpenStax · равновесие растворимости'),{href:'https://openstax.org/books/chemistry-2e/pages/15-1-precipitation-and-dissolution',target:'_blank',rel:'noopener noreferrer'});
  panel.append(node('p','',cation+' + '+anion+' ⇄ '+name+'↓. Меняй концентрации свободных ионов сразу после смешения, до образования осадка. Предскажи, что изменит разбавление в 10 раз.'),wrap,
    node('small','','При 25 °C в разбавленном растворе сравниваем произведение концентраций Q с произведением растворимости (ПР). Значения приближённые. Учитываем только эту пару ионов, без побочных реакций и задержки кристаллизации. '),source);
  update();return panel;
}
