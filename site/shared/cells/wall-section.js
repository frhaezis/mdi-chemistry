import * as T from '../../engine/three.module.min.js';
import {envelopes} from './envelopes.js';

// Inner and outer envelopes share the vertex order (including the taper
// at the hyphal tip). Slice the actual shell volume, not a screen outline.
// All lengths here are in micrometres, unlike the nanometre flight.
export function wallSection(id,inner,outer){
  const profile=envelopes[id];
  const a=inner.attributes.position,b=outer.attributes.position,n=a.count;
  const ix=inner.index.array,values=new Float32Array(2*n);
  const geometry=new T.BufferGeometry();
  const mat=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(profile.tint).convertLinearToSRGB()}},
    defines:id==='ocean'?{CYANO:1}:{},
    side:T.DoubleSide,
    vertexShader:`
      attribute float across;
      varying float u;
      varying vec3 p;
      void main(){
        p=position;u=across;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float u;
      varying vec3 p;
      void main(){
        float grain=.048*sin(dot(p,vec3(57.,81.,28.))+u*9.);
        vec3 col=tint*(.70+.14*cos(u*21.)+grain);
        #ifdef CYANO
          col=mix(vec3(.18,.31,.39),vec3(.99,.74,.43),1.-smoothstep(.055,.15,abs(u-.48)));
          col=mix(col,tint,smoothstep(.78,.87,u));
        #endif
        float lip=max(.05,min(.2,.8*fwidth(u)));
        col=mix(vec3(.87,.98,.98),col,smoothstep(.0,lip,u));
        col+=.13*smoothstep(.86,1.,u);
        gl_FragColor=vec4(col,1.);
      }`
  });
  const mesh=new T.Mesh(geometry,mat);
  mesh.name='section-'+profile.part;
  mesh.visible=mesh.frustumCulled=false;
  const previous=new T.Vector4(),plane=new T.Vector4(),inverse=new T.Quaternion(),axis=new T.Vector3();
  let coords,fractions,count=0;
  function allocate(size){
    const c=new Float32Array(size*3),u=new Float32Array(size);
    if(coords){c.set(coords);u.set(fractions);geometry.dispose()}
    coords=c;fractions=u;
    geometry.setAttribute('position',new T.BufferAttribute(c,3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('across',new T.BufferAttribute(u,1).setUsage(T.DynamicDrawUsage));
  }
  // An edge crosses the plane once. Interpolate both position and
  // layer coordinate with the same fraction, including oblique sections.
  function edge(i,j){
    const t=values[i]/(values[i]-values[j]);
    const src=i<n?a.array:b.array,dst=j<n?a.array:b.array;
    const k=(i%n)*3,l=(j%n)*3;
    if(count===fractions.length)allocate(count*2);
    for(let d=0;d<3;d++)coords[3*count+d]=src[k+d]+t*(dst[l+d]-src[k+d]);
    fractions[count++]=(i<n?0:1-t)+(j<n?0:t);
  }
  const pos=[],neg=[];
  function tetra(i,j,k,l){
    pos.length=neg.length=0;
    (values[i]<0?neg:pos).push(i);
    (values[j]<0?neg:pos).push(j);
    (values[k]<0?neg:pos).push(k);
    (values[l]<0?neg:pos).push(l);
    if(!pos.length||!neg.length)return;
    const [one,many]=pos.length<=neg.length?[pos,neg]:[neg,pos];
    edge(one[0],many[0]);edge(one[0],many[1]);
    if(one.length===1){edge(one[0],many[2]);return}
    edge(one[1],many[0]);
    edge(one[1],many[0]);edge(one[0],many[1]);edge(one[1],many[1]);
  }
  function update(rotation,z,enabled){
    mesh.visible=enabled;
    if(!enabled)return;
    axis.set(0,0,1).applyQuaternion(inverse.copy(rotation).invert());
    plane.set(axis.x,axis.y,axis.z,z);
    if(plane.equals(previous))return;
    previous.copy(plane);
    if(!coords)allocate(8192);
    count=0;
    for(const attr of [a,b]){
      const offset=attr===a?0:n;
      for(let i=0;i<n;i++)values[offset+i]=axis.x*attr.getX(i)+axis.y*attr.getY(i)+axis.z*attr.getZ(i)-z;
    }
    for(let f=0;f<ix.length;f+=3){
      let i=ix[f],j=ix[f+1],k=ix[f+2];
      if(Math.min(values[i],values[j],values[k],values[n+i],values[n+j],values[n+k])>=0||
         Math.max(values[i],values[j],values[k],values[n+i],values[n+j],values[n+k])<0)continue;
      // Same diagonal on both sides of each face shared by adjacent prisms.
      if(j<i)[i,j]=[j,i];
      if(k<j)[j,k]=[k,j];
      if(j<i)[i,j]=[j,i];
      tetra(i,j,k,n+k);tetra(i,j,n+j,n+k);tetra(i,n+i,n+j,n+k);
    }
    geometry.setDrawRange(0,count);
    for(const attr of Object.values(geometry.attributes))attr.needsUpdate=true;
  }
  return {mesh,update};
}
