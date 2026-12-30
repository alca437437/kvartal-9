// Oclusión ambiental: la luz que no llega a los rincones, a los bajos de los coches y a donde una cosa se apoya en otra.
// Para cada punto se mira, en varias direcciones, hasta dónde sube lo que lo rodea (su horizonte) y se calcula cuánto cielo le queda. Se hace a media resolución,
// se suaviza siguiendo la inclinación de cada superficie y se lleva a la imagen entera sin salirse de los bordes. Después se multiplica, antes de la niebla.
// En la misma pasada se saca la luz que rebota (cada cosa que asoma por el horizonte deja en el punto el color que tiene) y las sombras de contacto: la luz de las
// farolas y las ventanas viene de un plano, sin mapa de sombras, así que se camina por la imagen hacia de donde viene y se mira si hay algo en medio.
// El método es el de «Practical Realtime Strategies for Accurate Indirect Occlusion» (Jimenez y otros, 2016); para los detalles se miraron XeGTAO y N8AO. El código es de aquí.
// Lo de la luz sigue a «Screen Space Indirect Lighting with Visibility Bitmask» (Therrien y otros, 2023) y a los HBIL; para las sombras se miraron keijiro/ContactShadows y las de Tomasz Stachowiak.
import * as THREE from 'three';
import { LZ, LEE } from './noche.js';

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
  /** radio = hasta dónde se mira, en metros; fuerza = cuánto se nota; cerca y fina = lo mismo para los rincones pequeños; rebote = cuánta luz rebota; contacto = sombras de contacto; lejos = entre qué distancias se va perdiendo. */
  constructor({ radio = 2.8, fuerza = 2.5, cerca = 0.5, fina = 2.4, lejos = [55, 110], rebote = 1, contacto = true } = {}) {
    const rt = (type, format = THREE.RedFormat) => new THREE.WebGLRenderTarget(4, 4, { format, type, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.z = rt(THREE.FloatType); this.a = rt(THREE.HalfFloatType, THREE.RGBAFormat); this.b = rt(THREE.HalfFloatType, THREE.RGBAFormat); this.rebote = rebote; this.contacto = contacto;
    this.u = { prof: { value: null }, zm: { value: this.z.texture }, ent: { value: new THREE.Vector2(4, 4) }, med: { value: new THREE.Vector2(2, 2) }, pr: { value: new THREE.Vector4() } };
    const mat = (f, ex = {}, op = {}) => new THREE.ShaderMaterial({ uniforms: { ...this.u, ...ex }, vertexShader: VERT, fragmentShader: COMUN + f, depthTest: false, depthWrite: false, toneMapped: false, ...op });
    this.mZ = mat('void main(){ gl_FragColor=vec4(zE(ivec2(gl_FragCoord.xy)*2)); }');
    this.mAO = mat(`uniform float R, Rf, fu, fi; uniform vec2 lejos; uniform sampler2D img; ${contacto ? LEE + ' uniform mat4 giro; uniform vec3 ojo; uniform float contacto;' : ''}
      float falta(float x){ x=clamp(x,-1.,1.); float a=abs(x), r=(-.0187293*a+.0742610)*a-.2121144; r=(r*a+1.5707288)*sqrt(1.-a); return x<0.?3.14159265-r:r; } // arco coseno, aproximado
      bool fino(float a, float b, float z){ return min(abs(a),abs(b))>z*.012&&abs(a-b)>.4*max(abs(a),abs(b)); }
      void main(){ ivec2 i=ivec2(gl_FragCoord.xy), t=i*2; float z=zM(i); if(z>lejos.y||z>pr.y*.98){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
        vec3 p=sitio(t,z), a=pE(t+ivec2(1,0))-p, b=p-pE(t-ivec2(1,0)), c=pE(t+ivec2(0,1))-p, d=p-pE(t-ivec2(0,1)), V=normalize(-p);
        /* si a los dos lados hay un salto, es algo más fino que un punto (una lámina, una brizna): no tiene cara que mirar y se toma de frente */
        bool fx=fino(a.z,b.z,z), fy=fino(c.z,d.z,z); vec3 n=fx||fy?V:normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(d.z)?c:d)); p*=.9985; // se separa un pelo de su superficie
        float alto=clamp(R*AMPLIO/(z*pr.w)*.5,3./float(med.y),.36)/AMPLIO, r=alto*2.*z*pr.w; vec2 paso=vec2(alto*pr.w/pr.z,alto), uv=(vec2(t)+.5)/vec2(ent); // lo que mide el radio en pantalla; muy de cerca se acorta
        float g=fract(52.9829189*fract(dot(vec2(i),vec2(.06711056,.00583715)))), g2=fract(g*7.13+.5*float((i.x+i.y)&1)), ve=0., vf=0., rl=r*1.6; vec3 luz=vec3(0.); float rf=min(Rf,r*.5);
        for(int s=0;s<LADOS;s++){ float f=(float(s)+g)/float(LADOS)*3.14159265; vec2 o=vec2(cos(f),sin(f)); vec3 dir=vec3(o,0.), ort=dir-dot(dir,V)*V, eje=normalize(cross(ort,V)), pn=n-eje*dot(n,eje); float l=length(pn), cn=clamp(dot(pn,V)/max(l,1e-4),0.,1.), an=sign(dot(ort,pn))*falta(cn);
          float m0=cos(an+1.57079633), m1=cos(an-1.57079633), h0=m0, h1=m1, f0=m0, f1=m1, b0=max(m0,-.98), b1=max(m1,-.98);
          for(int k=0;k<PASOS;k++){ float e=(float(k)+g2)/float(PASOS); e=e*e*AMPLIO+1.4/(alto*float(med.y)); vec2 q=o*e*paso;
            ivec2 i0=ivec2((uv+q)*vec2(med)), i1=ivec2((uv-q)*vec2(med)); vec3 v0=sitio(i0*2,zM(i0))-p, v1=sitio(i1*2,zM(i1))-p; float d0=length(v0), d1=length(v1);
            /* lo que queda muy por delante no cuenta: una rama o un poste no oscurecen la pared de detrás */
            float w0=clamp((r-length(vec3(v0.xy,v0.z*1.35)))/(r*.65),0.,1.), w1=clamp((r-length(vec3(v1.xy,v1.z*1.35)))/(r*.65),0.,1.);
            float c0=dot(v0,V)/max(d0,1e-5), c1=dot(v1,V)/max(d1,1e-5); h0=max(h0,mix(m0,c0,w0)); h1=max(h1,mix(m1,c1,w1));
            f0=max(f0,mix(m0,c0,clamp((rf-d0)/(rf*.65),0.,1.))); f1=max(f1,mix(m1,c1,clamp((rf-d1)/(rf*.65),0.,1.)));
            #ifdef REBOTE
              /* lo que asoma por encima de lo ya visto manda su color; pesa según el trozo de horizonte que ocupa y lo de frente que le da a esta cara */
              float nv=log2(max(1.,length(q*vec2(ent))*.22));
              if(c0>b0){ float w=clamp((rl-length(vec3(v0.xy,v0.z*1.2)))/(rl*.5),0.,1.)*max(0.,dot(n,v0)/max(d0,1e-5))*sqrt(max(0.,1.-c0*c0))*(falta(b0)-falta(c0)); if(w>0.) luz+=min(textureLod(img,uv+q,nv).rgb,vec3(5.))*w; b0=c0; }
              if(c1>b1){ float w=clamp((rl-length(vec3(v1.xy,v1.z*1.2)))/(rl*.5),0.,1.)*max(0.,dot(n,v1)/max(d1,1e-5))*sqrt(max(0.,1.-c1*c1))*(falta(b1)-falta(c1)); if(w>0.) luz+=min(textureLod(img,uv-q,nv).rgb,vec3(5.))*w; b1=c1; }
            #endif
          }
          float A=-falta(h1), B=falta(h0), sn=sin(an); ve+=l*(cn+2.*A*sn-cos(2.*A-an)+cn+2.*B*sn-cos(2.*B-an))*.25; A=-falta(f1); B=falta(f0); vf+=l*(cn+2.*A*sn-cos(2.*A-an)+cn+2.*B*sn-cos(2.*B-an))*.25; }
        float o=pow(clamp(ve/float(LADOS),0.,1.),fu)*pow(clamp(vf/float(LADOS),0.,1.),fi*smoothstep(26.,9.,z));
        #ifdef CONTACTO
          if(contacto>0.&&z<46.){ mat3 G=mat3(giro); vec3 P=ojo+G*p, N=G*n; vec2 lu=lzPos(P.xz+N.xz*.8); vec3 E=textureLod(lzM,lu,0.).rgb*lzAlto(P.y)*lzK, D=textureLod(lzM,lu+vec2(.5,0.),0.).xyz; float lE=dot(E,vec3(.3,.59,.11)), L=length(D), nl=0.; vec3 dv=vec3(0.); if(L>.15){ dv=normalize(D)*G; nl=dot(dv,n); }
            if(lE>.012&&nl>.03){ float largo=min(1.7,.35+z*.16), tapa=0.;
              for(int k=0;k<16;k++){ float e=(float(k)+g)/16., s=largo*e*e+.012+z*.0025; vec3 q=p+n*(.004+z*.0016)+dv*s; vec2 w=q.xy/(-q.z*pr.zw)*.5+.5; if(q.z>-.05||w.x<0.||w.x>1.||w.y<0.||w.y>1.) break;
                float h=-q.z-zM(ivec2(w*vec2(med))); if(h>.006-q.z*.0035&&h<.16+s*.45){ tapa=1.-smoothstep(.55,1.,e); break; } }
              float directa=L*nl; o*=1.-contacto*tapa*directa/(directa+.06+.35*(1.-L)+.05/lE)*smoothstep(46.,30.,z)*smoothstep(.03,.15,nl); } }
        #endif
        gl_FragColor=mix(vec4(luz/float(LADOS),o),vec4(0.,0.,0.,1.),smoothstep(lejos.x,lejos.y,z)); }`, { ...(contacto ? LZ : {}), giro: { value: new THREE.Matrix4() }, ojo: { value: new THREE.Vector3() }, contacto: { value: 0.85 }, img: { value: null }, R: { value: radio }, Rf: { value: cerca }, fu: { value: fuerza }, fi: { value: fina }, lejos: { value: new THREE.Vector2(...lejos) } }, { defines: { LADOS: 3, PASOS: 7, AMPLIO: '1.0' } });
    /* los vecinos cuentan si caen en el mismo plano: 1/distancia crece en línea recta por la pantalla, así que se sabe cuánto debería medir cada uno */
    this.mSu = mat(`uniform sampler2D ao; uniform ivec2 dir;
      void main(){ ivec2 i=ivec2(gl_FragCoord.xy); float z=1./zM(i), a=1./zM(i+dir)-z, b=z-1./zM(i-dir), m=abs(a)<abs(b)?a:b, w=0.; vec4 s=vec4(0.); if(abs(a-b)>.4*max(abs(a),abs(b))&&abs(m)>z*.012) m=0.;
        for(int k=-4;k<=4;k++){ ivec2 q=clamp(i+dir*k,ivec2(0),med-1); float e=max(0.,1.-abs(1./zM(q)-z-m*float(k))/(z*.03)), p=exp(-float(k*k)*.09)*e; s+=texelFetch(ao,q,0)*p; w+=p; } gl_FragColor=s/max(w,1e-4); }`, { ao: { value: null }, dir: { value: new THREE.Vector2() } });
    this.mMul = mat(`uniform sampler2D ao, img; uniform float rebote, ver; uniform vec4 mirilla;
      void main(){ ivec2 t=ivec2(gl_FragCoord.xy); float z=zE(t); if(z>pr.y*.98){ if(ver!=1.) discard; gl_FragColor=vec4(.3); return; }
        vec2 h=vec2(t)*.5, f=fract(h); ivec2 i=ivec2(floor(h)); float w=0.; vec4 s=vec4(0.);
        for(int k=0;k<4;k++){ ivec2 o=ivec2(k&1,k>>1), q=clamp(i+o,ivec2(0),med-1); vec2 e=mix(1.-f,f,vec2(o)); float p=(e.x*e.y+.02)/(1e-3+abs(1./zM(q)-1./z)*z); s+=texelFetch(ao,q,0)*p; w+=p; }
        s/=w; float a=clamp(s.a,0.,1.); vec3 c=texelFetch(img,t,0).rgb; float l=dot(c,vec3(.3,.59,.11));
        /* lo que tiene luz propia (bombillas, ventanas encendidas) no se apaga por estar en un hueco */
        a=mix(a,1.,smoothstep(1.,2.4,l)); a=mix(a,1.,mirilla.w*smoothstep(.004,-.004,length((u-mirilla.xy)*vec2(pr.z/pr.w,1.))-mirilla.z));
        /* en un rincón la luz rebota y se lleva el color de lo que hay: por eso el hueco no va a negro ni a gris */
        vec3 k=clamp(c/max(max(c.r,max(c.g,c.b)),1e-4),0.,1.)*.42, A=2.0404*k-.3324, B=-4.7951*k+.6417, C=2.7552*k+.6903; vec3 o=max(vec3(a),((a*A+B)*a+C)*a);
        /* la luz rebotada entra como luz: multiplicada por el color de la superficie, que se saca de cómo se ve. Se expresa como factor porque aquí se multiplica */
        vec3 re=s.rgb*rebote*(k*.75+.16)*a*(.3+.7*a); o+=min(re/max(c,vec3(.003)),vec3(5.))*(1.-smoothstep(1.,2.4,l)); gl_FragColor=vec4(ver>2.5?re*4.:ver>.5?vec3(a*.3):o,1.); }`,
    { ao: { value: this.a.texture }, img: { value: null }, rebote: { value: rebote }, ver: { value: 0 }, mirilla: { value: new THREE.Vector4() } }, { transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true });
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mAO); this.malla.frustumCulled = false; this.esc = new THREE.Scene(); this.esc.add(this.malla); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.pon(2); this.ilumina(true);
  }
  /** 0 = apagada, 1 = ligera, 2 = completa. */
  pon(nivel) { this.nivel = nivel; this.activa = nivel > 0; const n = NIVELES[nivel]; if (n && this.mAO.defines.LADOS !== n[0]) { [this.mAO.defines.LADOS, this.mAO.defines.PASOS] = n; this.mAO.needsUpdate = true; } }
  /** Luz rebotada y sombras de contacto, sí o no. */
  ilumina(si) { const d = this.mAO.defines, r = si && this.rebote > 0, c = si && this.contacto; if (!!d.REBOTE === !!r && !!d.CONTACTO === !!c) return; delete d.REBOTE; delete d.CONTACTO; if (r) d.REBOTE = 1; if (c) d.CONTACTO = 1; d.AMPLIO = r ? '1.6' : '1.0'; this.mMul.uniforms.rebote.value = r ? this.rebote : 0; this.mAO.needsUpdate = true; }
  tamano(w, h) { const a = Math.ceil(w / 2), b = Math.ceil(h / 2); this.u.ent.value.set(w, h); this.u.med.value.set(a, b); for (const t of [this.z, this.a, this.b]) t.setSize(a, b); }
  /** Oscurece lo que haya pintado en `rt`, visto desde `cam`. mirilla = círculo que no se toca (lo que se ve por la óptica). */
  pintar(r, rt, cam, mirilla = null, calle = true) { // calle = false donde no vale la luz del barrio (el sótano)
    if (!this.activa) return; const t = Math.tan((cam.fov * Math.PI) / 360), s = this.mSu.uniforms, m = this.mMul.uniforms, paso = (mat, a) => { this.malla.material = mat; r.setRenderTarget(a); r.render(this.esc, this.cam); };
    this.u.prof.value = rt.depthTexture; this.u.pr.value.set(cam.near, cam.far, t * cam.aspect, t); { const q = this.mAO.uniforms; q.img.value = rt.texture; q.giro.value.extractRotation(cam.matrixWorld); q.ojo.value.setFromMatrixPosition(cam.matrixWorld); q.contacto.value = calle ? this.kc ?? 0.9 : 0; } paso(this.mZ, this.z); paso(this.mAO, this.a);
    s.ao.value = this.a.texture; s.dir.value.set(1, 0); paso(this.mSu, this.b); s.ao.value = this.b.texture; s.dir.value.set(0, 1); paso(this.mSu, this.a);
    m.img.value = rt.texture; if (mirilla) m.mirilla.value.copy(mirilla); else m.mirilla.value.w = 0; this.mMul.blending = m.ver.value ? THREE.NoBlending : THREE.MultiplyBlending; paso(this.mMul, rt);
  }
}
