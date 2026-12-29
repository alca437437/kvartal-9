// Oclusión ambiental: la luz que no llega a los rincones, a los bajos de los coches y a donde una cosa se apoya en otra.
// Para cada punto se mira, en varias direcciones, hasta dónde sube lo que lo rodea (su horizonte) y se calcula cuánto cielo le queda. Se hace a media resolución,
// se suaviza siguiendo la inclinación de cada superficie y se lleva a la imagen entera sin salirse de los bordes. Después se multiplica, antes de la niebla.
// El método es el de «Practical Realtime Strategies for Accurate Indirect Occlusion» (Jimenez y otros, 2016); para los detalles se miraron XeGTAO y N8AO. El código es de aquí.
import * as THREE from 'three';

const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
/* Un punto de media resolución (i) es el punto 2i de la imagen entera: así su distancia y su sitio son exactos, y un suelo visto de lado no se mancha solo. */
const COMUN = `precision highp float; precision highp sampler2D; uniform sampler2D prof, zm; uniform ivec2 ent, med; uniform vec4 pr; varying vec2 u;
  float lin(float d){ return pr.x*pr.y/(pr.y-d*(pr.y-pr.x)); }
  float zE(ivec2 t){ return lin(texelFetch(prof,clamp(t,ivec2(0),ent-1),0).r); }
  float zM(ivec2 i){ return texelFetch(zm,clamp(i,ivec2(0),med-1),0).r; }
  vec3 sitio(ivec2 t, float z){ return vec3(((vec2(t)+.5)/vec2(ent)*2.-1.)*pr.zw*z,-z); }
  vec3 pE(ivec2 t){ return sitio(t,zE(t)); }`;
/** Calidad: direcciones y pasos por lado. */
const NIVELES = [null, [2, 5], [3, 7]];

export class Oclusion {
  /** radio = hasta dónde se mira, en metros; fuerza = cuánto se nota; lejos = entre qué distancias se va perdiendo. */
  constructor({ radio = 2.4, fuerza = 2.2, lejos = [55, 110] } = {}) {
    const rt = (type) => new THREE.WebGLRenderTarget(4, 4, { format: THREE.RedFormat, type, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.z = rt(THREE.FloatType); this.a = rt(THREE.UnsignedByteType); this.b = rt(THREE.UnsignedByteType);
    this.u = { prof: { value: null }, zm: { value: this.z.texture }, ent: { value: new THREE.Vector2(4, 4) }, med: { value: new THREE.Vector2(2, 2) }, pr: { value: new THREE.Vector4() } };
    const mat = (f, ex = {}, op = {}) => new THREE.ShaderMaterial({ uniforms: { ...this.u, ...ex }, vertexShader: VERT, fragmentShader: COMUN + f, depthTest: false, depthWrite: false, toneMapped: false, ...op });
    this.mZ = mat('void main(){ gl_FragColor=vec4(zE(ivec2(gl_FragCoord.xy)*2)); }');
    this.mAO = mat(`uniform float R; uniform vec2 lejos;
      float falta(float x){ x=clamp(x,-1.,1.); float a=abs(x), r=(-.0187293*a+.0742610)*a-.2121144; r=(r*a+1.5707288)*sqrt(1.-a); return x<0.?3.14159265-r:r; } // arco coseno, aproximado
      bool fino(float a, float b, float z){ return min(abs(a),abs(b))>z*.012&&abs(a-b)>.4*max(abs(a),abs(b)); }
      void main(){ ivec2 i=ivec2(gl_FragCoord.xy), t=i*2; float z=zM(i); if(z>lejos.y||z>pr.y*.98){ gl_FragColor=vec4(1.); return; }
        vec3 p=sitio(t,z), a=pE(t+ivec2(1,0))-p, b=p-pE(t-ivec2(1,0)), c=pE(t+ivec2(0,1))-p, d=p-pE(t-ivec2(0,1)), V=normalize(-p);
        /* si a los dos lados hay un salto, es algo más fino que un punto (una lámina, una brizna): no tiene cara que mirar y se toma de frente */
        bool fx=fino(a.z,b.z,z), fy=fino(c.z,d.z,z); vec3 n=fx||fy?V:normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(d.z)?c:d)); p*=.9985; // se separa un pelo de su superficie
        float alto=clamp(R/(z*pr.w)*.5,3./float(med.y),.30), r=alto*2.*z*pr.w; vec2 paso=vec2(alto*pr.w/pr.z,alto), uv=(vec2(t)+.5)/vec2(ent); // lo que mide el radio en pantalla; muy de cerca se acorta
        float g=fract(52.9829189*fract(dot(vec2(i),vec2(.06711056,.00583715)))), g2=fract(g*7.13+.5*float((i.x+i.y)&1)), ve=0.;
        for(int s=0;s<LADOS;s++){ float f=(float(s)+g)/float(LADOS)*3.14159265; vec2 o=vec2(cos(f),sin(f)); vec3 dir=vec3(o,0.), ort=dir-dot(dir,V)*V, eje=normalize(cross(ort,V)), pn=n-eje*dot(n,eje); float l=length(pn), cn=clamp(dot(pn,V)/max(l,1e-4),0.,1.), an=sign(dot(ort,pn))*falta(cn);
          float m0=cos(an+1.57079633), m1=cos(an-1.57079633), h0=m0, h1=m1;
          for(int k=0;k<PASOS;k++){ float e=(float(k)+g2)/float(PASOS); e=e*e+1.4/(alto*float(med.y)); vec2 q=o*e*paso;
            ivec2 i0=ivec2((uv+q)*vec2(med)), i1=ivec2((uv-q)*vec2(med)); vec3 v0=sitio(i0*2,zM(i0))-p, v1=sitio(i1*2,zM(i1))-p; float d0=length(v0), d1=length(v1);
            /* lo que queda muy por delante no cuenta: una rama o un poste no oscurecen la pared de detrás */
            float w0=clamp((r-length(vec3(v0.xy,v0.z*1.35)))/(r*.65),0.,1.), w1=clamp((r-length(vec3(v1.xy,v1.z*1.35)))/(r*.65),0.,1.);
            h0=max(h0,mix(m0,dot(v0,V)/max(d0,1e-5),w0)); h1=max(h1,mix(m1,dot(v1,V)/max(d1,1e-5),w1)); }
          float A=-falta(h1), B=falta(h0), sn=sin(an); ve+=l*(cn+2.*A*sn-cos(2.*A-an)+cn+2.*B*sn-cos(2.*B-an))*.25; }
        gl_FragColor=vec4(mix(clamp(ve/float(LADOS),0.,1.),1.,smoothstep(lejos.x,lejos.y,z))); }`, { R: { value: radio }, lejos: { value: new THREE.Vector2(...lejos) } }, { defines: { LADOS: 3, PASOS: 7 } });
    /* los vecinos cuentan si caen en el mismo plano: 1/distancia crece en línea recta por la pantalla, así que se sabe cuánto debería medir cada uno */
    this.mSu = mat(`uniform sampler2D ao; uniform ivec2 dir;
      void main(){ ivec2 i=ivec2(gl_FragCoord.xy); float z=1./zM(i), a=1./zM(i+dir)-z, b=z-1./zM(i-dir), m=abs(a)<abs(b)?a:b, s=0., w=0.; if(abs(a-b)>.4*max(abs(a),abs(b))&&abs(m)>z*.012) m=0.;
        for(int k=-4;k<=4;k++){ ivec2 q=clamp(i+dir*k,ivec2(0),med-1); float e=max(0.,1.-abs(1./zM(q)-z-m*float(k))/(z*.03)), p=exp(-float(k*k)*.09)*e; s+=texelFetch(ao,q,0).r*p; w+=p; } gl_FragColor=vec4(s/max(w,1e-4)); }`, { ao: { value: null }, dir: { value: new THREE.Vector2() } });
    this.mMul = mat(`uniform sampler2D ao, img; uniform float fuerza, ver; uniform vec4 mirilla;
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); float z=zE(t); if(z>pr.y*.98){ if(ver!=1.) discard; gl_FragColor=vec4(.3); return; }
        vec2 h=vec2(t)*.5, f=fract(h); ivec2 i=ivec2(floor(h)); float s=0., w=0.;
        for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1), q=clamp(i+o,ivec2(0),med-1); vec2 e=mix(1.-f,f,vec2(o)); float p=(e.x*e.y+.02)/(1e-3+abs(1./zM(q)-1./z)*z); s+=texelFetch(ao,q,0).r*p; w+=p; }
        float a=pow(clamp(s/w,0.,1.),fuerza); vec3 c=texelFetch(img,t,0).rgb; float l=dot(c,vec3(.3,.59,.11));
        /* lo que tiene luz propia (bombillas, ventanas encendidas) no se apaga por estar en un hueco */
        a=mix(a,1.,smoothstep(.7,1.8,l)); a=mix(a,1.,mirilla.w*smoothstep(.004,-.004,length((u-mirilla.xy)*vec2(pr.z/pr.w,1.))-mirilla.z));
        /* en un rincón la luz rebota y se lleva el color de lo que hay: por eso el hueco no va a negro ni a gris */
        vec3 k=clamp(c/max(max(c.r,max(c.g,c.b)),1e-4),0.,1.)*.42, A=2.0404*k-.3324, B=-4.7951*k+.6417, C=2.7552*k+.6903; vec3 o=max(vec3(a),((a*A+B)*a+C)*a); gl_FragColor=vec4(ver>.5?vec3(a*a*.3):o,1.); }`,
    { ao: { value: this.a.texture }, img: { value: null }, fuerza: { value: fuerza }, ver: { value: 0 }, mirilla: { value: new THREE.Vector4() } }, { transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true });
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mAO); this.malla.frustumCulled = false; this.esc = new THREE.Scene(); this.esc.add(this.malla); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.pon(2);
  }
  /** 0 = apagada, 1 = ligera, 2 = completa. */
  pon(nivel) { this.nivel = nivel; this.activa = nivel > 0; const n = NIVELES[nivel]; if (n && this.mAO.defines.LADOS !== n[0]) { [this.mAO.defines.LADOS, this.mAO.defines.PASOS] = n; this.mAO.needsUpdate = true; } }
  tamano(w, h) { const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.u.ent.value.set(w, h); this.u.med.value.set(a, b); for (const t of [this.z, this.a, this.b]) t.setSize(a, b); }
  /** Oscurece lo que haya pintado en `rt`, visto desde `cam`. mirilla = círculo que no se toca (lo que se ve por la óptica). */
  pintar(r, rt, cam, mirilla = null) {
    if (!this.activa) return; const t = Math.tan((cam.fov * Math.PI) / 360), s = this.mSu.uniforms, m = this.mMul.uniforms, paso = (mat, a) => { this.malla.material = mat; r.setRenderTarget(a); r.render(this.esc, this.cam); };
    this.u.prof.value = rt.depthTexture; this.u.pr.value.set(cam.near, cam.far, t * cam.aspect, t); paso(this.mZ, this.z); paso(this.mAO, this.a);
    s.ao.value = this.a.texture; s.dir.value.set(1, 0); paso(this.mSu, this.b); s.ao.value = this.b.texture; s.dir.value.set(0, 1); paso(this.mSu, this.a);
    m.img.value = rt.texture; if (mirilla) m.mirilla.value.copy(mirilla); else m.mirilla.value.w = 0; this.mMul.blending = m.ver.value ? THREE.NoBlending : THREE.MultiplyBlending; paso(this.mMul, rt);
  }
}
