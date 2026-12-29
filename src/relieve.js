// Geometría falsa: paredes y suelos son planos, pero se ven con bulto de verdad. En cada punto de la pantalla se sigue la mirada dentro de un plano de alturas hasta dar
// con el fondo (parallax occlusion mapping: Tatarchuk, 2006) y con ese punto se hace todo lo demás, como si hubiera triángulos:
//  - se pinta lo que hay ahí, afinando el choque por bisección para que los cantos salgan limpios;
//  - se escribe su profundidad (los primeros 12 mm), así que lo que toca la pared se clava en el relieve;
//  - se busca la luz más fuerte (farola, ventana o bombilla) y, si algo la tapa, queda en sombra;
//  - y donde la pared se acaba, lo que se sale del canto no se pinta: la silueta queda mordida, no recta.
// Solo se hace a menos de una docena de metros; más lejos queda el sombreado, que no cuesta casi nada. Las alturas salen de tools/relieve.py, todas en una textura de capas.
import * as THREE from 'three';

export const CAPAS = ['asfalto', 'asfalto2', 'nieve', 'acera', 'barro', 'yeso', 'yeso2', 'grano', 'hormigon', 'placas', 'ladrillo', 'desconchada', 'yesoRoto', 'papelViejo', 'parque', 'tarima', 'fachada', 'pintura', 'terrazo', 'revoco', 'huellas'];
const N = 1024, n = (k) => CAPAS.indexOf(k);
/** Hondura, en metros, de cada foto. */
const FOTO = { acera: 0.05, yeso: 0.035, grano: 0.02, hormigon: 0.05, placas: 0.06, ladrillo: 0.075, desconchada: 0.055, yesoRoto: 0.08, papelViejo: 0.028, parque: 0.012, tarima: 0.022, barro: 0.05, asfalto2: 0.04 };
/** Los inventados van en metros de pared: [capa, metros que mide el dibujo, hondura]. */
const DIBUJO = { fachada: ['fachada', 3.3, 0.075], pintura: ['pintura', 2.3, 0.038], terrazo: ['terrazo', 2.4, 0.022], revoco: ['revoco', 3.4, 0.12] };
export const uRel = { rlA: { value: null }, rlF: { value: 1 }, rlLam: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) } }; // rlF: 0 lo apaga

export async function cargarRelieve() {
  const D = new Uint8Array(N * N * CAPAS.length), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), l = await Promise.all(CAPAS.map(async (k) => createImageBitmap(await (await fetch(`public/textures/relieve/${k}.jpg`)).blob())));
  l.forEach((im, k) => { g.setTransform(1, 0, 0, -1, 0, N); g.drawImage(im, 0, 0); im.close(); const d = g.getImageData(0, 0, N, N).data, o = k * N * N; for (let i = 0; i < N * N; i++) D[o + i] = d[i * 4]; }); // del revés, como las fotos
  const t = new THREE.DataArrayTexture(D, N, N, CAPAS.length); Object.assign(t, { format: THREE.RedFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, unpackAlignment: 1, needsUpdate: true }); uRel.rlA.value = t;
}

export const COMUN = `uniform highp mat4 projectionMatrix; uniform highp sampler2DArray rlA; uniform float rlF; uniform vec4 rlLam[4];
  float rlAlt(vec3 u, float l, float ll){ return max(textureLod(rlA,u,l).r,ll); }
  /* Baja por la mirada: u = dónde entra, s = lo que se corre si llega hasta el fondo. Devuelve lo que se ha corrido y la altura a la que da. */
  vec3 rlBaja(vec2 u, float c, vec2 s, float l, float ll, int n){ float p=1./float(n), t=0., h=rlAlt(vec3(u,c),l,ll); if(h>.995) return vec3(0.,0.,1.); for(int i=0;i<n;i++){ t+=p; h=rlAlt(vec3(u+s*t,c),l,ll); if(h>=1.-t) break; }
    float a=t-p, b=t; for(int i=0;i<5;i++){ t=(a+b)*.5; if(rlAlt(vec3(u+s*t,c),l,ll)>=1.-t) b=t; else a=t; } return vec3(s*b,1.-b); }
  float rlNiv(vec2 a, vec2 b){ return clamp(.5*log2(max(max(dot(a,a),dot(b,b)),1e-12))+${Math.log2(N).toFixed(1)},0.,10.); }
  /* De dónde viene la luz en este punto: en la calle lo dice el mapa de luz; dentro, las cuatro bombillas más cercanas. */
  vec3 rlLuz(vec3 P, vec3 n){ vec3 L=n*.06;
    #ifdef HAY_LZ
      L+=textureLod(lzM,lzPos(P.xz+n.xz*.8)+vec2(.5,0.),0.).xyz*min(1.,dot(lzLuz(P),vec3(1.5)))+vec3(-.12,.16,-.09);
    #else
      for(int i=0;i<4;i++){ vec3 d=rlLam[i].xyz-P; float q=dot(d,d); L+=d*rlLam[i].w*max(0.,sign(dot(d,n)))/(q*sqrt(q)+.05); } L+=vec3(0.,.05,0.);
    #endif
    return normalize(L); }
  /* ¿Le da la luz? Se sale desde el fondo hacia ella y se mira si algo la tapa: 1 = le da de lleno. s = lo que se corre hacia la luz por cada palmo que sube. */
  float rlSombra(vec2 u, float c, float z, vec2 s, float l, float ll){ float o=0.; for(int i=1;i<=8;i++){ float k=float(i)*.125, y=(1.-z)*k; o=max(o,(rlAlt(vec3(u+s*y,c),l,ll)-z-y)/(.10+k*.35)); } return 1.-clamp(o*1.8,0.,1.); }
  /* Aleja la profundidad de este píxel lo que ha entrado la mirada, sin pasar de 12 mm hacia dentro: detrás de la cara de una pared puede haber otras cosas y no deben asomar. h = metros hacia dentro. */
  float rlHonda(float h, float ds, float t){ t*=min(1.,.012/max(h,1e-4)); float F=(1.-projectionMatrix[2][2])*.5; return F-(F-gl_FragCoord.z)*ds/(ds+t); }`;
const VUELCA = (s) => { // la distancia de cada punto a los cantos de su pared: 99 − metros, para que quien no la traiga se quede sin cantos
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 canto; varying vec4 vCan;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCan=99.-canto;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vCan;').replace('void main() {', 'void main() {\n gl_FragDepth=gl_FragCoord.z;');
};
/** Cantos al aire de unas paredes: para cada lado de cada cuadro, si ahí se acaba la pared y vuelve hacia atrás. planos: [[a,b,c,d]…] con a→b en horizontal; mira si algo sigue más allá. */
export function cantos(planos) {
  const V3 = THREE.Vector3, L = planos.map((p) => { const [a, b, c, d] = p.map((q) => new V3(...q)), u = b.clone().sub(a), v = d.clone().sub(a), n = u.clone().cross(v).normalize(); return { a, u, v, n, uu: u.lengthSq(), vv: v.lengthSq(), m: a.clone().add(c).multiplyScalar(0.5) }; }), w = new V3();
  const toca = (q, p) => { w.copy(p).sub(q.a); if (Math.abs(w.dot(q.n)) > 0.015) return false; const s = w.dot(q.u) / q.uu, t = w.dot(q.v) / q.vv, e = 0.01 / Math.sqrt(q.uu), f = 0.01 / Math.sqrt(q.vv); return s > -e && s < 1 + e && t > -f && t < 1 + f; };
  return L.map((q) => [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([i, j]) => { if (Math.abs(q.n.y) > 0.5) return false; const p = q.m.clone().addScaledVector(q.u, i / 2).addScaledVector(q.v, j / 2), fuera = p.clone().addScaledVector(q.u, (i * 0.04) / Math.sqrt(q.uu)).addScaledVector(q.v, (j * 0.04) / Math.sqrt(q.vv)); let vuelve = false; for (const o of L) { if (o === q) continue; if (Math.abs(o.n.dot(q.n)) > 0.98) { if (toca(o, fuera)) return false; } else if (!vuelve && toca(o, p) && w.copy(o.m).sub(p).dot(q.n) < -0.02) vuelve = true; } return vuelve; }));
}
/** Atributo de cantos de una malla de cuadros: `f(i)` da [izquierda, derecha, abajo, arriba] en metros para el vértice i, o null donde no hay canto. */
export function ponCantos(g, f) { const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const q = f?.(i); for (let k = 0; k < 4; k++) a[i * 4 + k] = q && q[k] !== null ? 99 - q[k] : 0; } g.setAttribute('canto', new THREE.BufferAttribute(a, 4)); return g; }

/** Prepara el sombreador de un material de foto: se corre la propia foto, con sus normales. */
function deFoto(s, k, hondo) {
  VUELCA(s); s.fragmentShader = s.fragmentShader.replace('/*RELIEVE*/', '');
  Object.assign(s.uniforms, uRel, { rlP: { value: new THREE.Vector2(n(k), hondo) } });
  const muda = (t) => t.replace(/v(Map|NormalMap|RoughnessMap)Uv/g, '(v$1Uv+rlD)'), CH = THREE.ShaderChunk;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', () => `#include <common>\n${COMUN} uniform vec2 rlP;`)
    .replace('#include <map_fragment>', () => `vec2 rlD=vec2(0.); float rlS=1.;
      { vec3 P=-vViewPosition, px=dFdx(P), py=dFdy(P); vec2 ux=dFdx(vMapUv), uy=dFdy(vMapUv); float ds=length(P), f=rlF*smoothstep(17.,8.,ds);
        if(f>.01){ vec3 G=normalize(cross(px,py)), a=cross(py,G), b=cross(G,px); float de=dot(px,a); vec3 gu=(a*ux.x+b*uy.x)/de, gv=(a*ux.y+b*uy.y)/de, r=P/ds; float co=max(.13,-dot(r,G)), l=rlNiv(ux,uy);
          vec2 sl=vec2(dot(gu,r),dot(gv,r))*(rlP.y*f/co); vec3 q=rlBaja(vMapUv,rlP.x,sl,l,0.,int(mix(30.,10.,co))); rlD=q.xy; vec3 Nw=(vec4(G,0.)*viewMatrix).xyz, rw=(vec4(r,0.)*viewMatrix).xyz, Tw=normalize(vec3(Nw.z,1e-5,-Nw.x)); float tt=(1.-q.z)*rlP.y*f/co;
          if(abs(Nw.y)<.5){ vec2 m=vec2(dot(rw,Tw),rw.y)*tt; if(m.x<-vCan.x||m.x>vCan.y||m.y<-vCan.z||m.y>vCan.w) discard; } gl_FragDepth=rlHonda(tt*co,ds,tt);
          vec3 Lw=rlLuz(cameraPosition+rw*ds,Nw), Lv=(viewMatrix*vec4(Lw,0.)).xyz; float hu=smoothstep(.0,.5,q.z), so=rlSombra(vMapUv+rlD,rlP.x,q.z,vec2(dot(gu,Lv),dot(gv,Lv))*rlP.y/max(.2,dot(Lw,Nw)),l,0.); rlS=mix(1.,mix(.40,1.05,so)*mix(.55,1.04,hu),f); } }
      ${muda(CH.map_fragment)}\ndiffuseColor.rgb*=rlS;`)
    .replace('#include <roughnessmap_fragment>', () => muda(CH.roughnessmap_fragment)).replace('#include <normal_fragment_maps>', () => muda(CH.normal_fragment_maps).replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale*(1.+.55*step(rlS,.9999));'));
}
/** Los inventados: se calculan sobre la pared, en metros, encima de lo que ya tenga pintado el material. */
function deDibujo(s, k, panel) {
  const [capa, lado, hondo] = DIBUJO[k]; Object.assign(s.uniforms, uRel); VUELCA(s);
  const color = { // rlh = altura; c = color que ya había
    fachada: 'float ho=1.-smoothstep(.44,.60,h), gr=(1.-smoothstep(.60,.74,h))*(1.-ho); float gris=dot(c,vec3(.33)); c=mix(c,vec3(1.06,1.,.92)*(gris*.55+.10)*(.55+1.5*h),ho); c*=1.-gr*.6;',
    pintura: 'float ba=1.-smoothstep(.46,.60,h), ho=1.-smoothstep(.12,.26,h); c=mix(c*mix(.93,1.1,smoothstep(.68,.95,h)),min(vec3(.44,.40,.34),c*1.15+.015)*(.55+1.2*h),ba); c=mix(c,vec3(.24,.17,.13)*(.6+2.*h),ho);',
    terrazo: 'c*=mix(.38,1.,smoothstep(.45,.76,h));',
    revoco: 'rlL=1.-smoothstep(.49,.55,h); c=mix(c*mix(.7,1.,smoothstep(.55,.84,h)),texture2D(uLad,(q+rlM)/1.7).rgb*vec3(.8,.74,.7)*mix(.35,1.1,smoothstep(.1,.42,h)),rlL);' }[k];
  const tapa = { fachada: '.95*smoothstep(.56,.44,nvR(q*.31+21.)*.75+nvR(q*1.1)*.25+.18*smoothstep(1.6,.2,vNP.y))', pintura: '.72*smoothstep(.46,.34,nvR(q*.5+9.))', terrazo: '0.', revoco: '.86*smoothstep(.60,.50,nvR(q*.24+5.)*.7+nvR(q*.9)*.3+.24*smoothstep(1.9,.2,vNP.y))' }[k];
  s.fragmentShader = s.fragmentShader.replace('#include <common>', () => `#include <common>\n${COMUN}`).replace('#include <map_fragment>', 'vec3 rlN=vec3(0.); float rlL=0.; vec2 rlM=vec2(0.);\n#include <map_fragment>').replace('/*RELIEVE*/', () => `
    { vec3 n=vNN/max(length(vNN),1e-4)*(gl_FrontFacing?1.:-1.), r=vNP-cameraPosition; float ds=length(r); bool su=abs(n.y)>.7; vec3 T=su?vec3(1.,0.,0.):normalize(vec3(n.z,0.,-n.x)), B=su?vec3(0.,0.,1.):vec3(0.,1.,0.); vec2 q=vec2(dot(vNP,T),dot(vNP,B)), u=q/${lado.toFixed(2)};
      float l=rlNiv(dFdx(u),dFdy(u)); if(ds<70.${panel ? '&&vHab.y<=vHab.x&&roughnessFactor>.4' : ''}){ r/=ds; float ll=${tapa}, f=rlF*smoothstep(17.,8.,ds), h, so=1.; vec2 d=vec2(0.);
      if(f>.01){ float co=max(.13,-dot(r,n)); vec3 z=rlBaja(u,${n(capa)}.,vec2(dot(r,T),dot(r,B))*(${(hondo / lado).toFixed(5)}*f/co),l,ll,int(mix(30.,10.,co))); d=z.xy; float tt=(1.-z.z)*${hondo.toFixed(4)}*f/co; vec2 m=vec2(dot(r,T),r.y)*tt; if(!su&&(m.x<-vCan.x||m.x>vCan.y||m.y<-vCan.z||m.y>vCan.w)) discard; gl_FragDepth=rlHonda(tt*co,ds,tt);
        if(z.z<.995||f>.5){ vec3 Lw=rlLuz(vNP,n); so=mix(1.,rlSombra(u+d,${n(capa)}.,z.z,vec2(dot(Lw,T),dot(Lw,B))*${(hondo / lado).toFixed(5)}/max(.2,dot(Lw,n)),l,ll),f); } h=mix(rlAlt(vec3(u,${n(capa)}.),l,ll),z.z,f); } else h=rlAlt(vec3(u,${n(capa)}.),l,ll);
      rlM=d*${lado.toFixed(2)}; vec3 c=diffuseColor.rgb; ${color}
      if(ds<30.){ float e=exp2(l)*${(1.5 / N).toFixed(6)}, hx=rlAlt(vec3(u+d+vec2(e,0.),${n(capa)}.),l,ll)-rlAlt(vec3(u+d-vec2(e,0.),${n(capa)}.),l,ll), hy=rlAlt(vec3(u+d+vec2(0.,e),${n(capa)}.),l,ll)-rlAlt(vec3(u+d-vec2(0.,e),${n(capa)}.),l,ll); vec2 gr=clamp(vec2(hx,hy)*${(hondo / lado / 2).toFixed(5)}/e,-1.6,1.6)*smoothstep(30.,18.,ds); rlN=(viewMatrix*vec4(T*gr.x+B*gr.y,0.)).xyz; c*=1.-clamp(gr.y*.5,-.12,.45); }
      diffuseColor.rgb=c*mix(.40,1.05,so); roughnessFactor=mix(roughnessFactor,1.,.7*(1.-smoothstep(.5,.7,h))); } }`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal-rlN);');
}
/** Qué relieve le toca a un material: el que se pida, o el de su foto. */
export const relieveDe = (m, pide, texturas) => { if (pide === false) return null; if (pide) return pide; if (!m.map) return null; for (const k in FOTO) if (texturas[k]?.map === m.map) return k; return null; };
export function ponRelieve(s, k, panel = false) { DIBUJO[k] ? deDibujo(s, k, panel) : deFoto(s, k, FOTO[k]); }
export const claveRelieve = (k) => (k ? '|rl' + (DIBUJO[k] ? k : 'foto') : '');
