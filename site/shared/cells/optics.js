import * as T from '../../engine/three.module.min.js';

export function sequence(seed){
  return ()=>{seed=seed*16807%2147483647;return seed/2147483647};
}
// At this point the surface shader no longer samples the organelle pass.
export const opaqueFilm=.35;
export const patchFocus={value:new T.Vector2()};
const rand=sequence(804);
export const clock={value:0}, cut={value:45}, immersion={value:0};
const noise=new T.DataTexture(Uint8Array.from({length:256*256},()=>rand()*255),256,256,T.RedFormat);
noise.wrapS=noise.wrapT=T.RepeatWrapping;
noise.minFilter=T.LinearMipMapLinearFilter;noise.magFilter=T.LinearFilter;
noise.generateMipmaps=true;noise.needsUpdate=true;

// Scene colours are painted directly in display space. Shared soft-box and backlight.
export function pigment(hex,scale=6,alpha=1,flags={}){
  return new T.ShaderMaterial({
    uniforms:{t:clock,cut,patchFocus,depth:immersion,tex:{value:noise},scale:{value:scale},
      tone:{value:new T.Color(hex).convertLinearToSRGB()},base:{value:alpha}},
    defines:flags,transparent:alpha<1,depthWrite:alpha===1,
    side:flags.REAR?T.BackSide:flags.SHEET?T.DoubleSide:T.FrontSide,
    vertexShader:`
    varying vec3 localP,N,V;
    varying float shade;
    uniform float t,cut;
    uniform vec2 patchFocus;
    #ifdef PATCH
      varying float frontDepth;
    #endif
    #ifdef PORE
      varying float poreDepth;
    #endif
    #ifdef PROTEIN
      attribute float ao;
    #endif
    #ifdef CREST
      attribute float edge;
    #endif
    void main(){
      vec3 p=position,n=normal;
      shade=1.;
      #ifdef PROTEIN
        shade=.21+.79*ao;
        p+=.022*n*sin(t*1.6+p.z*2.+p.y);
      #endif
      #ifdef USE_INSTANCING
        p=(instanceMatrix*vec4(p,1.)).xyz;
        n=mat3(instanceMatrix)*normal;
        vec3 c=instanceMatrix[3].xyz;
        float phase=13.*c.x+4.*c.y;
        shade=.91+.105*sin(phase);
        #ifdef LIPID
          #ifdef PATCH
            vec2 delta=(modelMatrix*vec4(c,1.)).xy-patchFocus;
            float front=dot(delta,normalize(cameraPosition.xy-patchFocus+vec2(.0001)));
          #else
            float front=dot(c.xy,normalize(cameraPosition.xy+vec2(.0001)));
          #endif
          if(front>cut+.18){gl_Position=vec4(3.,3.,3.,1.);return;}
          // Patch chunks translate as a unit when the leaflets wrap.
          #ifdef DOME
            vec3 eye=normalize(cameraPosition-modelMatrix[3].xyz-c);
            vec3 u=normalize(cross(eye,vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y)));
            n=mat3(u,cross(eye,u),eye)*position;
            p=c+n*(.966*length(instanceMatrix[0].xyz));
          #elif defined(CREST)
            vec3 eye=normalize(cameraPosition-modelMatrix[3].xyz-p);
            vec3 across=normalize(cross(n,eye)+vec3(1e-7));
            n=across*edge+cross(across,n)*(1.-abs(edge));
            p+=.135*n;
          #endif
          p=mix(c,p,1.-smoothstep(cut-.04,cut+.19,front));
          p.xy+=.036*vec2(sin(t*1.8+phase),cos(t*1.5+phase));
          p.z+=.046*sin(phase*.42+t*2.)+.105*sin(p.x*1.3+p.y*.65+t*.63);
          shade*=.64+.36*smoothstep(3.,4.6,length(c.xy));
        #endif
        #ifdef FLOATING
          p+=.018*vec3(sin(phase+t),cos(phase+t*.72),sin(phase-t*.8));
        #endif
      #endif
      #ifdef PORE
        shade*=.47+.53*smoothstep(.55,1.58,length(p.xy));
        vec2 eye=cameraPosition.xy-modelMatrix[3].xy;
        poreDepth=dot((mat3(modelMatrix)*p).xy,normalize(eye+vec2(.0001)));
      #endif
      #ifdef PATCH
        frontDepth=dot((modelMatrix*vec4(p,1.)).xy-patchFocus,normalize(cameraPosition.xy-patchFocus+vec2(.0001)));
      #endif
      localP=p;
      vec4 mv=modelViewMatrix*vec4(p,1.);
      V=-mv.xyz;N=normalize(normalMatrix*n);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    uniform sampler2D tex;
    uniform vec3 tone;
    uniform float scale,base,depth;
    uniform float cut;
    #ifdef PORE
      varying float poreDepth;
    #endif
    #ifdef PATCH
      varying float frontDepth;
    #endif
    varying vec3 localP,N,V;
    varying float shade;
    float field(vec3 p){
      return texture2D(tex,(p.xy+p.z*vec2(.43,.86))/256.).r+
             texture2D(tex,(p.yz+p.x*vec2(-.83,.24))/256.).r-1.;
    }
    void main(){
      #if defined(PATCH) && defined(PROTEIN)
        if(frontDepth>cut+2.6)discard;
      #endif
      #ifdef PORE
        // At grazing incidence expose the lumen and the solutes in transit.
        if(poreDepth>.02+2.1*max(0.,cut-1.3))discard;
      #endif
      vec3 v=isOrthographic?vec3(0.,0.,1.):normalize(V),n=normalize(N)*(gl_FrontFacing?1.:-1.);
      #ifdef DOME
        // A cone has linear depth, but its interpolated transverse normal
        // already gives the radius at which a sphere would be sampled.
        vec3 tangent=N-dot(N,v)*v;
        n=tangent+v*sqrt(max(0.,1.-dot(tangent,tangent)));
      #endif
      float rim=pow(1.-clamp(dot(n,v),0.,1.),2.);
      vec3 p=localP*scale;
      float grain=field(p)*.54+field(p*3.1)*.33+field(p*9.7)*.23;
      float amt=base;
      #ifdef VEIL
        float nearSkin=smoothstep(.10,.29,depth);
        grain+=field(p*31.)*.24+field(p*119.)*.19;
        amt=mix(min(.98,base+rim*.88+grain*.19),1.,nearSkin);
      #endif
      // Surface gradient of a three-dimensional height field, without UV seams.
      vec3 a=dFdx(-V),b=dFdy(-V),u=cross(b,n),w=cross(n,a);
      float det=dot(a,u);
      vec3 grad=(u*dFdx(grain)+w*dFdy(grain))*sign(det);
      n=normalize(n-.117*grad/(scale*max(1.e-12,abs(det))+.29*length(grad)+1.e-12));
      vec3 light=normalize(vec3(-.6,.89,.54));
      float key=clamp(dot(n,light)*.55+.47,.0,1.);
      float gloss=pow(max(0.,dot(n,normalize(light+v))),23.);
      float contour=pow(max(0.,dot(n,normalize(vec3(.8,.46,-.4)))),3.);
      vec3 rgb=tone*(vec3(.31,.345,.46)+key*vec3(.82,.77,.71)+grain*.205)*shade;
      rgb+=vec3(.76,.82,1.)*(.29*rim+.315*contour)*shade+vec3(1.,.89,.8)*.33*gloss;
      #ifdef VEIL
        rgb+=vec3(.53,.69,.83)*rim*.69;
        rgb=mix(rgb,vec3(.49,.43,.61)+.235*grain,smoothstep(.17,.33,depth)*.77);
      #endif
      #ifdef TAIL
        rgb*=.71+.28*abs(p.z/scale)/2.;
      #endif
      gl_FragColor=vec4(rgb,amt);
    }`
  });
}

// Lens pass for each physical scale. Blur distant objects and apply short-range
// contact shadows using camera-space distances reconstructed from the depth buffer.
export function lens(renderer){
  const targets=[0,1].map(()=>new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),minFilter:T.LinearFilter,magFilter:T.LinearFilter
  }));
  const params=targets.map(()=>new T.Vector4());
  const tissue={value:null},amount={value:0},registration={value:new T.Vector4()};
  const tissueOrigin={value:new T.Vector4()},refocus={value:1};
  const uniforms={tissue,amount,registration,tissueOrigin,refocus,descent:{value:0},mixing:{value:0},pixel:{value:new T.Vector2()}};
  params.forEach((param,i)=>{
    uniforms['pic'+i]={value:null}; uniforms['z'+i]={value:null};
    uniforms['opt'+i]={value:param};
  });
  const shader=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
    varying vec2 q;
    uniform sampler2D pic0,pic1,z0,z1,tissue;
    uniform vec4 registration,tissueOrigin;
    uniform float amount,refocus;
    uniform vec4 opt0,opt1;
    uniform float mixing,descent;
    uniform vec2 pixel;
    float linearZ(float z,vec4 o){return o.x*o.y/(o.y-z*(o.y-o.x));}
    vec3 expose(sampler2D pic,sampler2D z,vec4 o,bool distant){
      float d=linearZ(texture2D(z,q).r,o);
      float delta=d/o.z-1.;
      float blur=smoothstep(.09,.47,abs(delta))*o.w;
      if(descent>0.){
        // pic0 is the view into the cell, pic1 the near membrane.
        // Let the lens refocus while the lower leaflet clears the eye.
        blur+=distant?
          6.4*(1.-smoothstep(.15,.83,descent)):3.7*smoothstep(.39,.92,descent);
      }
      vec3 c=texture2D(pic,q).rgb;
      float ao=0.;
      vec2 ray=vec2(1.,0.);
      for(int i=1;i<=12;i++){
        ray=mat2(-.737,.675,-.675,-.737)*ray;
        vec2 dr=ray*pixel*sqrt(float(i)/12.);
        // A point on the focal plane has zero blur. Its 12 colour
        // samples would all be identical. Depth samples still give AO.
        if(blur>0.)c+=texture2D(pic,q+dr*blur).rgb;
        float dist=(d-linearZ(texture2D(z,q+dr*8.).r,o))/d;
        ao+=smoothstep(.001,.017,dist)*(1.-smoothstep(.018,.064,dist));
      }
      if(blur>0.)c*=1./13.;
      c*=1.-ao*.062;
      c=mix(c,vec3(.095,.167,.274),smoothstep(.13,1.15,delta)*.85);
      return c;
    }
    void main(){
      vec3 a=vec3(0.),b=a;
      if(mixing<1.)a=expose(pic0,z0,opt0,true);
      if(mixing>0.)b=expose(pic1,z1,opt1,false);
      // During entry the molecular membrane moves above the eye. The
      // cytoplasm is visible through the opening, not an empty backdrop.
      float coverage=mixing;
      if(descent>0.){
        float open=smoothstep(opt1.z+6.,opt1.z+21.,linearZ(texture2D(z1,q).r,opt1));
        coverage=(1.-smoothstep(.66,1.,descent))*(1.-open*smoothstep(0.,.39,descent));
      }
      vec3 c=mix(a,b,coverage);
      if(amount>0.){
        // Keep the surroundings in soft focus behind the actual meshes.
        mat2 uv=mat2(registration.xy,registration.zw);
        vec2 st=uv*(q-tissueOrigin.zw)+tissueOrigin.xy;
        vec3 bg=texture2D(tissue,st,3.55*refocus).rgb;
        float behind=smoothstep(.999996,1.,texture2D(z0,q).r);
        float rim=1.-.56*dot(q-.5,q-.5);
        c=mix(c,bg*vec3(.69,.73,.81)+vec3(.021,.038,.07),rim*amount*behind);
      }
      float dust=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
      c=(c-.4)*1.12+.39;
      gl_FragColor=vec4(c*(1.07-.93*dot(q-.5,q-.5))+.023*(dust-.5),1.);
    }`
  });
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),shader);
  plane.frustumCulled=false;
  const cam=new T.Camera();
  return {
    background(plate,depth){
      amount.value=plate?T.MathUtils.lerp(1,.60,plate.fraction)*T.MathUtils.smoothstep(-depth,.42,1.84):0;
      if(!amount.value)return;
      const {image}=plate;
      if(tissue.value?.image!==image){
        tissue.value?.dispose();
        tissue.value=new T.Texture(image);tissue.value.needsUpdate=true
      }
      const k=Math.exp(-.32*(depth+1.85));
      registration.value.fromArray(plate.matrix).multiplyScalar(k);
      tissueOrigin.value.fromArray(plate.origin);
      refocus.value=plate.fraction
    },
    size(w,h){for(const x of targets)x.setSize(w,h);uniforms.pixel.value.set(1/w,1/h)},
    draw(i,scene,camera,focus,blur){
      params[i].set(camera.near,camera.far,focus,blur);
      renderer.setRenderTarget(targets[i]);renderer.render(scene,camera);
      uniforms['pic'+i].value=targets[i].texture;
      uniforms['z'+i].value=targets[i].depthTexture;
    },
    finish(k,depth=0){
      uniforms.descent.value=depth;uniforms.mixing.value=k;
      renderer.setRenderTarget(null);renderer.render(plane,cam);
      // Only bind passes drawn in this frame. Three uploads even an unused
      // sampler. Rebinding a suspended pass here can recreate its immutable
      // depth storage at the old dimensions before its next colour pass.
      uniforms.pic0.value=uniforms.pic1.value=uniforms.z0.value=uniforms.z1.value=null;
    }
  };
}
