// Meridional sections of a secretory vesicle. Revolve around the Y axis.
// The first two cubics span the carrier, the third the plasma membrane.
// At the opening the two sheets share a circle with a vertical tangent.
const round=[
 [0,-2.8],[.773,-2.8],[1.4,-2.173],[1.4,-1.4],
 [1.4,-.627],[.773,0],[0,0],[.4,0],[.8,0],[1.2,0]
];
const pore=[
 [0,-2.78],[.82,-2.78],[1.4,-2.24],[1.4,-1.5],
 [1.4,-.81],[.657,-.77],[.657,-.39],[.657,-.15],[.86,0],[1.23,0]
];
const dilated=[
 [0,-1.65],[.71,-1.65],[1.18,-1.45],[1.36,-1],
 [1.47,-.74],[1.44,-.58],[1.55,-.39],[1.67,-.18],[1.93,0],[2.25,0]
];
const relaxed=round.map((_,i)=>[i*.313,0]);
const mix=(a,b,t)=>a+(b-a)*t;
function ease(t,a,b){
 const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
 return u*u*(3-2*u)
}
export const flatHeight=.88;
export const joinIndex=28;
export const samples=joinIndex+2+10+24;
export const packetRadius=j=>.097+.011*Math.sin(j*9);

export function fusionFrame(t,motor=false){
 const open=motor?0:ease(t,.32,.474);
 const expand=motor?0:ease(t,.54,.73);
 const flat=motor?0:ease(t,.73,.92);
 const gap=motor?0:1.55*(1-ease(t,0,.32))+4.6*(1-ease(t,0,.094))+.232*(1-ease(t,.27,.32));
 const cx=motor?14*(t-.5):0,cy=motor?.55:flatHeight-gap-1.4;
 const profile=[];
 const point=i=>round[i].map((v,j)=>mix(mix(mix(v,pore[i][j],open),dilated[i][j],expand),relaxed[i][j],flat));
 for(let c=0;c<3;c++){
  const [a,b,d,e]=[0,1,2,3].map(i=>point(3*c+i)),n=c===2?10:14;
  for(let i=c===1?1:0;i<=n;i++){
   const u=i/n,v=1-u;
   const [r,y]=a.map((x,j)=>v*v*v*x+3*u*v*v*b[j]+3*u*u*v*d[j]+u*u*u*e[j]);
   profile.push([r,y+(c===2?flatHeight:cy+1.4)])
  }
 }
 for(let i=1;i<=24;i++)profile.push([mix(profile[joinIndex+11][0],5,i/24),flatHeight]);
 return {t,motor,cx,cy,profile,gap,open,expand,flat}
}

// Each packet stays in the lumen until there is a continuous passage.
// It narrows towards the aperture, then spreads out on the external side.
export function packet(frame,j){
 const {t,cx,cy,motor}=frame,row=Math.floor(j/6),lane=j%6;
 const h=.277*(3-row)+.029*Math.sin(13*j);
 const a=lane*Math.PI*.228+.119;
 const tilt=a+.076*Math.sin(j*7);
 const w=lane===5?.15:.91-.37*h*h+.046*Math.cos(23*j);
 const angle=lane===5?j*2.7:tilt;
 const x=w*Math.cos(angle),z=-w*Math.abs(Math.sin(angle));
 if(motor)return [cx+x,cy+h,z,1];
 // Stagger the queue along the axis. At the narrowest cross section
 // five streams surround a sixth in the centre of this half-vesicle.
 const throat=lane===5?.022:.302;
 const approach=ease(t,.274+.022*row,.416+.025*row);
 const dt=t-(.512+row*.035+.006*Math.cos(j*2.7));
 const scatter=ease(dt,.03,.225);
 const y=Math.max(cy+h,flatHeight+14*dt);
 return [mix(x,throat*Math.cos(a),approach)+scatter*(x*1.5+.54*Math.cos(j)),
  y,mix(z,-throat*Math.abs(Math.sin(a)),approach)+scatter*z*1.6,1-ease(dt,.178,.254)]
}
