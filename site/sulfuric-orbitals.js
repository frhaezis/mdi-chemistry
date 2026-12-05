import {append,node,svg} from './substance-ui.js';

const sites=[
  [221,149,'S','[Ne] 3s² 3p⁴'],
  [93,64,'O','[He] 2s² 2p⁴'],[349,64,'O','[He] 2s² 2p⁴'],
  [93,217,'O','[He] 2s² 2p⁴'],[349,217,'O','[He] 2s² 2p⁴'],
  [349,313,'H','1s¹'],[93,313,'H','1s¹']
];
const connections=[
  [[160,142],[139,83],'S=O слева'],[[282,142],[303,83],'S=O справа'],
  [[187,165],[150,202],'S–O слева'],[[255,165],[292,202],'S–O справа'],
  [[349,239],[349,257],'O–H справа'],[[93,239],[93,257],'O–H слева']
];
const labels={
  double:'S=O · пара вдоль оси',
  so:'S–O · σ-связь в группе –OH',
  oh:'O–H · σ-связь в группе –OH',
  lateral:'S=O · вторая пара в формуле Льюиса'
};
const details={
  double:'Первой черте S=O соответствует σ-связь. Её облако лежит вдоль оси между S и концевым O.',
  so:'Облако σ-связи лежит вдоль оси S–O. Тот же кислород соединён с водородом.',
  oh:'Вклад водорода даёт 1s. Со стороны кислорода участвует направленная комбинация его валентных 2s- и 2p-орбиталей. Это не отдельная ячейка свободного атома O.',
  lateral:'Вторая черта S=O — запись Льюиса. Боковое облако схематически показывает p-вклад концевого O. Это не отдельная локализованная π-орбиталь, и для неё не подставлена 3d-ячейка серы.'
};

const text=(x,y,value,cls)=>svg('text',{x,y,class:cls},value);

export function sulfuricOrbitalScheme(graph,onSelect){
  const drawing=svg('svg',{viewBox:'0 0 442 338',class:'bond-drawing co-configuration sulfuric-config',role:'group',
    'aria-label':'Электронные конфигурации всех семи атомов H₂SO₄ и восемь общих пар'});
  const preview=svg('svg',{viewBox:'0 0 158 54',class:'co-pair-preview',role:'img','aria-label':'Выделенная пара в записи Льюиса'});
  const summary=node('p','muted small'), title=node('h4');
  const status=append(node('div','co-pairs-info sulfuric-config-readout'),preview,title,summary);
  status.setAttribute('role','status');
  const links=[],groups=[];
  let active=null;
  function choose(entry){
    active=active===entry?null:entry;
    for(const link of links)link.button.setAttribute('aria-pressed',String(link===active));
    const atoms=active?graph.edges[active.edge]:[];
    groups.forEach((g,i)=>g.classList.toggle('contributes',atoms.includes(i)));
    title.textContent=active?labels[active.kind]:'Шесть связей · восемь общих пар';
    summary.textContent=active?details[active.kind]:'Нажми на линию между атомами, чтобы выделить пару и соответствующее облако на модели внизу.';
    preview.style.display=active?'':'none';
    if(active){
      preview.replaceChildren(...atoms.map((id,i)=>{
        const {symbol}=graph.atoms[id];
        return text(i?132:26,27,symbol,'co-atom-letter element-letter-'+symbol);
      }));
      const ys=graph.bondOrders[active.edge]===2?[22,32]:[27];
      for(const [i,y] of ys.entries())preview.append(svg('line',{
        x1:51,y1:y,x2:107,y2:y,class:'co-lewis-line'+(i===active.pair?' is-mapped':'')
      }));
    }
    onSelect(active?.key??null,active?.kind==='lateral'?'double':active?.kind);
  }
  for(const [edge,[a,b,name]] of connections.entries()){
    const order=graph.bondOrders[edge];
    for(let pair=0;pair<order;pair++){
      const key=edge+':'+pair;
      const kind=pair?'lateral':edge<2?'double':edge<4?'so':'oh';
      const group=svg('g',{class:'co-config-pair sulfuric-link',role:'button',tabindex:'0','data-cloud':key,
        'aria-label':name+(order===2?(pair?' · вторая пара':' · σ-пара'):' · σ-пара'),'aria-pressed':'false'});
      const [dx,dy]=[b[0]-a[0],b[1]-a[1]],l=Math.hypot(dx,dy),nx=-dy/l,ny=dx/l;
      const offset=order===2?(pair?8:-8):0;
      const p=(t,w)=>[a[0]+t*dx+(offset+w)*nx,a[1]+t*dy+(offset+w)*ny].join(' ');
      const path=`M ${p(0,0)} C ${p(.39,-8)} ${p(.61,8)} ${p(1,0)}`;
      group.append(svg('path',{d:path,class:'sulfuric-link-track','aria-hidden':'true'}),
        svg('path',{d:path,class:'co-orbital-link'+(pair?' sulfuric-side-link':''),'aria-hidden':'true'}));
      const entry={button:group,key,kind,edge,pair};
      group.addEventListener('click',()=>choose(entry));
      group.addEventListener('keydown',event=>{
        if(event.key==='Enter'||event.key===' '){event.preventDefault();choose(entry)}
      });
      links.push(entry);drawing.append(group);
    }
  }
  for(const [id,[x,y,symbol,formula]] of sites.entries()){
    const g=svg('g',{class:'configuration-participant','data-config-atom':symbol,'data-config-index':id});
    const H=symbol==='H',shell=symbol==='S'?3:2;
    const xs=H?[x]:[-47,-16,16,47].map(n=>x+n);
    const headingX=H?x+(x<221?-43:43):x;
    g.append(text(headingX,y+(H?5:-38),symbol+'  '+formula,'co-config-heading sulfuric-atom-heading element-letter-'+symbol),
      text(H?x:xs[0],y-18,H?'1s':shell+'s','co-config-label'),
      ...(!H?[text(xs[2],y-18,shell+'p','co-config-label')]:[]));
    for(const [i,cx] of xs.entries()){
      g.append(append(svg('g',{class:'co-config-cell'}),
        svg('rect',{x:cx-14,y:y-12,width:28,height:26,rx:4}),
        text(cx,y+7,!H&&i<2?'↑↓':'↑','co-spin')));
    }
    groups.push(g);drawing.append(g);
  }
  choose(null);
  return {drawing,status};
}

const cross=(a,b)=>a.map((_,k)=>a[(k+1)%3]*b[(k+2)%3]-a[(k+2)%3]*b[(k+1)%3]);
const unit=v=>v.map(n=>n/Math.hypot(...v));
const add=(a,b,f=1)=>a.map((n,k)=>n+f*b[k]);

export function sulfuricBondClouds(graph){
  const axis=(i,j)=>unit(add(graph.atoms[j].pos,graph.atoms[i].pos,-1));
  const terminalNormal=unit(cross(axis(0,1),axis(0,2)));
  const regions=graph.edges.flatMap(([i,j],edge)=>{
    const a=graph.atoms[i].pos,b=graph.atoms[j].pos,v=axis(i,j);
    const side=edge<2?terminalNormal:unit(cross(v,Math.abs(v[2])>.85?[0,1,0]:[0,0,1]));
    const axes=[v,side,cross(v,side)],len=Math.hypot(...add(b,a,-1));
    const sigma={pos:add(a,v,len*.56),radii:[len*.51,.17,.17],kind:'sigma',key:edge+':0',axes};
    if(edge>=2)return [sigma];
    return [sigma,...[-1,1].map(sign=>({
      pos:add(add(a,v,len*.72),side,sign*.275),radii:[len*.35,.19,.16],
      kind:'pi1',key:edge+':1',axes
    }))];
  });
  return {...graph,atoms:graph.atoms.map(atom=>({...atom,r:atom.r*.87})),bondOrders:null,regions};
}
