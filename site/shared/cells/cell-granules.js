import * as T from '../../engine/three.module.min.js';

// At cell magnification most granules cover only a few pixels. Evaluate
// the actual ellipsoid in the tangent image plane, including the eccentric
// shape imposed by a flattened nucleus. Keep the original depth and motion
// uniforms, and use the mesh when the viewer gets close or takes a section.
export function granuleDetail(obj){
 if(obj.userData.ribosomes)return; // Keep overlay and section shaders during gestures.
 const full=obj.geometry,material=obj.material;
 const pore=!!material.defines?.PORE;
 if(!pore&&(!obj.instanceColor||!material.uniforms.life))return;
 const radius=full.parameters.radius;
 const scale=new T.Matrix4();
 let extent=0;
 for(let i=0;i<obj.count;i++){
  obj.getMatrixAt(i,scale);
  extent=Math.max(extent,radius*scale.getMaxScaleOnAxis())
 }
 if(!extent)return;
 const small=new T.PlaneGeometry(2,2);
 small.boundingSphere=new T.Sphere(new T.Vector3(),radius);
 const proxy=new T.ShaderMaterial({
  uniforms:{...material.uniforms,radius:{value:radius}},
  defines:pore?{PORE:1}:{},transparent:true,depthWrite:true,
  vertexShader:`
    uniform float radius,elapsed,life;
    varying vec2 offset;
    varying float center;
    varying mat3 form;
    varying vec3 tone;
    void main(){
      vec3 point=instanceMatrix[3].xyz;
      #ifdef PORE
        tone=vec3(.86,.59,.56);
      #else
        point+=life*sin(point.zxy*5.+elapsed*vec3(.39,.66,-.48));
        tone=instanceColor;
      #endif
      vec4 view=modelViewMatrix*vec4(point,1.);
      center=-view.z;
      mat3 axes=mat3(modelViewMatrix)*mat3(instanceMatrix)*radius;
      mat3 cov=axes*transpose(axes);
      form=inverse(cov);
      offset=position.xy*sqrt(vec2(cov[0].x,cov[1].y));
      view.xy+=offset;
      gl_Position=projectionMatrix*view;
    }`,
  fragmentShader:`
    uniform mat4 projectionMatrix;
    uniform float plane,section,layer,shell,lining,opacity,span;
    uniform bool slice;
    varying vec2 offset;
    varying float center;
    varying mat3 form;
    varying vec3 tone;
    void main(){
      float a=form[2].z,b=dot(offset,form[2].xy);
      float c=dot(offset,(form*vec3(offset,0.)).xy)-1.;
      float discr=b*b-a*c;
      if(discr<0.)discard;
      float z=(sqrt(discr)-b)/a,d=center-z;
      if(slice&&d-plane<section)discard;
      vec3 n=normalize(form*vec3(offset,z));
      float key=clamp(.46+.58*dot(n,normalize(vec3(-.69,.75,.39))),0.,1.);
      float rim=pow(1.-clamp(n.z,0.,1.),2.);
      #ifdef PORE
        float alpha=1.;
        vec3 color=mix(vec3(.29,.13,.24),tone,key)+.19*rim;
        color=mix(color,vec3(.09,.065,.16),smoothstep(-.52,2.9,d-plane)*.61);
      #else
        float alpha=opacity*(layer<.5?1.:layer<1.5?shell:lining);
        vec3 color=tone*(.29+.84*key)+.31*rim+vec3(.028,.034,.047);
        color=mix(color,vec3(.083,.041,.108),.63*smoothstep(-.23*span,1.12*span,d-plane));
      #endif
      if(alpha<.001)discard;
      gl_FragColor=vec4(color,alpha);
      gl_FragDepth=.5+.5*(projectionMatrix[3][2]/d-projectionMatrix[2][2]);
    }`
 });
 return {obj,small,full,material,proxy,threshold:2.55/extent}
}
