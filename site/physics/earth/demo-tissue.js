import * as T from '../../engine/three.module.min.js';
import {sequence,immersion} from './demo-optics.js';

// Resolve the organelles first. Each point of the intact surface then sees the
// depth and colour behind it, so turning the cell changes which details survive.
export function tissue(){
  // Volume noise follows the rotating surface without planar texture streaks.
  const next=sequence(51);
  const noise=new T.Data3DTexture(Uint8Array.from({length:64**3},()=>next()*255),64,64,64);
  noise.format=T.RedFormat;noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping;
  noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter;
  noise.generateMipmaps=true;noise.needsUpdate=true;
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)});
  const clip={value:new T.Vector2()},pixel={value:new T.Vector2()};
  function surface(main){
    return new T.ShaderMaterial({
      defines:main?{MAIN_CELL:1}:{},
      uniforms:{tex:{value:noise},stage:immersion,inside:{value:target.texture},
        zbuf:{value:target.depthTexture},clip,pixel},
      vertexShader:`
      varying vec3 localP,N,V;
      void main(){
        localP=position;
        N=normalize(normalMatrix*normal);
        vec4 mv=modelViewMatrix*vec4(position,1.);
        V=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader:`
      varying vec3 localP,N,V;
      uniform highp sampler3D tex;
      uniform sampler2D inside,zbuf;
      uniform float stage;
      uniform vec2 clip,pixel;
      float grain(vec3 p){
        return (texture(tex,p/64.).r-.5)*1.75;
      }
      float dist(vec2 q){
        float z=texture2D(zbuf,q).r;
        return clip.x*clip.y/(clip.y-z*(clip.y-clip.x));
      }
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        vec3 p=localP*19.;
        float mottling=grain(p*.37)*.68+grain(p)*.49;
        p+=vec3(.48,.75,.22)*mottling;
        float folds=grain(p*2.)*.43+grain(p*4.7)*.32;
        float flecks=grain(p*12.)*.58+grain(p*24.)*.37+grain(p*58.)*.25;
        float relief=.59*folds+.63*flecks+.08*mottling;
        float grazing=1.-clamp(dot(n,v),0.,1.);
        vec3 lamp=normalize(vec3(-.84,.88,.06));

        float key=clamp(dot(n,lamp)*.7+.35,0.,1.);
        float halo=pow(grazing,2.);
        float scatter=pow(key,3.8)*(.29+.74*grazing);
        vec3 warm=vec3(1.,.693,.595);
        vec3 rim=warm*scatter*(.98+relief*.66);
        vec3 rgb;
        #ifdef MAIN_CELL
          vec2 uv=gl_FragCoord.xy*pixel;
          // Weak local refraction softens silhouettes of internal structures.
          uv+=pixel*vec2(folds,flecks)*1.28;
          float gap=max(0.,dist(uv)-V.z);
          float extent=smoothstep(.2,4.35,gap);
          float softness=1.21+extent*2.35;
          vec3 through=texture2D(inside,uv).rgb;
          float ao=0.;
          vec2 ray=vec2(1.,0.);
          for(int i=1;i<=8;i++){
            ray=mat2(-.737,.675,-.675,-.737)*ray;
            vec2 offset=ray*pixel*sqrt(float(i)/8.);
            through+=texture2D(inside,uv+offset*softness).rgb;
            float diff=gap+V.z-dist(uv+offset*7.);
            ao+=smoothstep(.012,.14,diff)*(1.-smoothstep(.26,.86,diff));
          }
          through*=1./9.*(1.-.065*ao);
          // Smooth the transition at the boundary of the organelle's optical depth.
          float softGap=0.;
          for(int i=0;i<5;i++){
            ray=mat2(-.737,.675,-.675,-.737)*ray;
            softGap+=smoothstep(.2,4.35,dist(uv+ray*pixel*3.)-V.z);
          }
          extent=mix(extent,softGap/5.,.53);
          float front=smoothstep(.115,.30,stage);
          vec3 film=mix(vec3(.192,.252,.315),vec3(.575,.41,.445),key*key);
          film+=vec3(.029,.024,.021)*mottling+.072*relief;
          float transmit=(1.-front)*(.651-.423*extent)*(1.-.91*halo);
          rgb=mix(film,through,clamp(transmit,0.,1.));
          rgb+=.041*relief+.039*flecks+.008*mottling;
          rgb+=warm*(.018+relief*.095)*key+rim;
          rgb+=warm*pow(key,3.)*.077;
          rgb+=warm*smoothstep(.22,.85,flecks)*(.13+.28*grazing);
          rgb+=vec3(.032,.036,.048)*(1.-key);
          rgb+=vec3(.54,.65,.82)*(.065+key*.09)*halo;
          // Finer structure comes into focus during the approach.
          float small=grain(p*72.)*.54+grain(p*154.)*.44;
          rgb=mix(rgb,vec3(.408,.371,.515)+.18*small+.102*relief,smoothstep(.16,.36,stage));
        #else
          rgb=mix(vec3(.142,.116,.173),vec3(.364,.249,.307),key*key);
          rgb+=.29*rim+.041*halo+.022*mottling+.071*relief;
          rgb+=vec3(.188,.126,.112)*smoothstep(.4,.96,key);
        #endif
        gl_FragColor=vec4(rgb,1.);
      }`
    });
  }
  return {
    shell:surface(true),neighbour:surface(false),
    render(renderer,scene,camera){
      const {width:w,height:h}=renderer.domElement;
      target.setSize(w,h);clip.value.set(camera.near,camera.far);
      pixel.value.set(1/w,1/h);
      renderer.setRenderTarget(target);renderer.render(scene,camera);
    }
  };
}
