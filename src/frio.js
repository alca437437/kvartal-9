// Frío y suciedad en el objetivo de la cámara, muy suaves: escarcha en las esquinas, motas y huellas, gotas de nieve derretida y el vaho al respirar.
import * as THREE from 'three';
const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
/** Se dibuja una vez: r = escarcha, g = motas y huellas, b = pelusas y arañazos, a = ruido que se repite, para el vaho. */
export function cristalSucio(render) {
  const rt = new THREE.WebGLRenderTarget(1280, 720, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, fragmentShader: `varying vec2 u;
    vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
    float vn(vec2 p, float per){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); 
      #define H(o) h2(mod(i+o,per)+7.3).x
      return mix(mix(H(vec2(0.)),H(vec2(1.,0.)),f.x),mix(H(vec2(0.,1.)),H(vec2(1.)),f.x),f.y); }
    float fbm(vec2 p, float per){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*vn(p,per); p*=2.; per*=2.; a*=.5; } return s; }
    float celda(vec2 p, out float borde){ vec2 i=floor(p), f=fract(p); float a=9., b=9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); float d=length(g+h2(i+g)-f); if(d<a){ b=a; a=d; } else b=min(b,d); } borde=b-a; return a; }
    void main(){ vec2 p=(u-.5)*vec2(1.7778,1.); vec2 w=p+.09*vec2(fbm(p*5.,64.),fbm(p*5.+9.,64.));
      // escarcha: agujas que crecen desde las esquinas
      float b1,b2; celda(w*17.,b1); celda(w*vec2(44.,40.)+3.,b2); float agu=(1.-smoothstep(0.,.13,b1))*.8+(1.-smoothstep(0.,.16,b2))*.45+fbm(w*30.,256.)*.35;
      vec2 e=abs(u-.5)*2.; float bo=pow(max(e.x,e.y),5.)*.55+pow(e.x*e.y,2.2)*.95; float es=smoothstep(.36,1.05,bo+(fbm(p*4.+2.,64.)-.5)*.55)*clamp(agu,0.,1.);
      // motas desenfocadas y huellas
      float mo=0.; for(int i=0;i<46;i++){ vec2 q=h2(vec2(float(i),3.7)), k=h2(vec2(float(i),9.1)); vec2 d=(u-q)*vec2(1.7778,1.); d*=1.+.35*sin(atan(d.y,d.x)*3.+k.x*6.); float r=.0022+k.x*k.x*k.x*.016; mo=max(mo,(1.-smoothstep(r*.55,r,length(d)))*(.35+.65*k.y)); }
      float hu=0.; for(int i=0;i<3;i++){ vec2 q=vec2[3](vec2(.80,.30),vec2(.16,.70),vec2(.60,.88))[i], d=(u-q)*vec2(1.7778,1.); float a=vec3(.6,-.4,1.2)[i]; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; float l=length(d*vec2(1.5,1.)); hu=max(hu,smoothstep(.10,.03,l)*(.35+.65*smoothstep(.2,.8,.5+.5*sin((length(d*vec2(1.3,1.)+vec2(.01,.03))+fbm(d*14.,64.)*.02)*620.)))*fbm(d*20.+q*9.,64.)); }
      hu=max(hu,smoothstep(.52,.75,fbm(vec2(p.x*1.6+p.y*.8,p.y*7.-p.x*2.),64.))*.35);
      // pelusas y arañazos
      float pe=0.; for(int i=0;i<9;i++){ vec2 q=h2(vec2(float(i),21.3)), k=h2(vec2(float(i),33.9)); vec2 d=(u-q)*vec2(1.7778,1.); float a=k.x*6.28; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; float L=.015+.05*k.y; d.y-=sin(d.x*(30.+40.*k.x))*.005*step(4.,float(i)); pe=max(pe,(1.-smoothstep(.0004,.0014,abs(d.y)))*(1.-smoothstep(L*.7,L,abs(d.x)))*(.4+.6*k.y)); }
      gl_FragColor=vec4(es,clamp(mo+hu*.55,0.,1.),pe,fbm(u*vec2(8.,8.),8.)); }` }));
  m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); const a = render.getRenderTarget(); render.setRenderTarget(rt); render.render(s, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); render.setRenderTarget(a); m.geometry.dispose(); m.material.dispose(); return rt.texture;
}
/** GLSL que se añade al sombreador final de la cámara. */
export const FRIO = `uniform sampler2D sucio; uniform vec4 frio; // frio: x = fuerza, y = fase de la respiración (0–1), z = cuánto vaho, w = gotas
  float hf(float n){ return fract(sin(n)*43758.5453); }
  /** Lo que desvían la luz la escarcha y las gotas. */
  vec2 desvia(vec2 u, float asp, float t, out float brillo){ brillo=0.; vec2 e=vec2(.0012,0.), o=vec2(texture2D(sucio,u+e).r-texture2D(sucio,u-e).r,texture2D(sucio,u+e.yx).r-texture2D(sucio,u-e.yx).r)*.0045*frio.x;
    if(frio.w>.01) for(float i=0.;i<6.;i++){ float v=t/(7.+i*1.3)+i*.37, n=floor(v), f=fract(v); vec2 q=vec2(hf(n*7.1+i*3.3),hf(n*3.7+i*9.1)); q.y-=f*f*.03; float r=(.0045+.0085*hf(n+i*5.7))*smoothstep(0.,.03,f)*(1.-smoothstep(.55,1.,f)); vec2 d=(u-q)*vec2(asp,1.); d.y*=.85; float l=length(d)/max(r,1e-4); if(l<1.){ float k=(1.-l*l)*frio.w; o-=d*vec2(1./asp,1.)*k*2.6; brillo+=k*(.10*smoothstep(.3,-.9,d.y/r)-.10*smoothstep(-.2,1.,d.y/r)); } }
    return o; }
  vec3 enfria(vec3 col, vec3 halo, vec2 u, float asp, float t, float fuera, float brillo){
    vec4 s=texture2D(sucio,u); float f=frio.x*fuera, l=dot(halo,vec3(.33));
    col=mix(col,halo*.72+l*.16+.03,s.r*.34*f);                    // escarcha
    col*=1.-s.g*.13*f; col+=s.g*max(vec3(0.),halo-.25)*.055*f;     // motas: oscuras, y a contraluz brillan un poco
    col*=1.-s.b*.16*f; col*=1.+brillo*fuera;
    // vaho: sale de abajo al soltar el aire, sube y se deshace
    if(frio.z>.01){ float p=frio.y, sale=smoothstep(0.,.10,p)*(1.-smoothstep(.22,.78,p)); if(sale>.001){ vec2 q=(u-vec2(.5+.03*sin(t*.4),-.06+p*.42))*vec2(asp,1.); float n=texture2D(sucio,u*vec2(.55,.42)+vec2(t*.013,-t*.055)).a*.6+texture2D(sucio,u*vec2(1.3,1.)-vec2(t*.02,t*.09)).a*.4;
      float d=(1.-smoothstep(.05,.34+p*.30,length(q*vec2(.8,1.25))))*smoothstep(.36,.68,n)*sale; col=mix(col,vec3(l*.75+.12)*vec3(.97,1.,1.03),d*.30*frio.z*fuera); } }
    float lu=dot(col,vec3(.3,.59,.11)); col=mix(col,col*vec3(.945,.992,1.055)+vec3(-.0015,.001,.004)*(1.-smoothstep(0.,.35,lu)),frio.x*.8); // sombras frías
    return col; }`;
