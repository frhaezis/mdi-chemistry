// The local axes of the two mitochondrial membranes flex together in
// mito-studio.js. Evaluate only the few triangles under the pointer.
export function bend(p,{elapsed,variant,hostMotion}){
 const t=elapsed.value,v=variant.value;
 const {sin,cos}=Math;
 p.y+=.004*(sin(2.94*p.x+t*.27)-sin(2.94*p.x))+.0015*p.x*sin(t*.23);
 p.z+=.003*(sin(3.75*p.x-t*.29)-sin(3.75*p.x));
 const phase=13*p.x+7*p.y+4*p.z;
 p.x+=.0026*(sin(phase+t*.59)-sin(phase))*cos(p.z*6);
 if(hostMotion&&!hostMotion.value)return p;
 const x=p.x;
 p.x+=.021*sin(6*x+v)*sin(v);
 p.y+=.084*sin(v)*cos(2.7*x+v)+.061*sin(2.3*x+.89*t)+.032*x*cos(t*.76);
 p.z+=.046*sin(v*.68)*sin(3.4*x+v)+.041*cos(2.6*x-t*.58);
 return p
}
