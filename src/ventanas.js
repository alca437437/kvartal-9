// Habitaciones falsas detrás de los cristales («interior mapping», lo que usan Matrix Awakens o los Spider-Man): no hay geometría, el sombreador
// calcula qué se vería por la ventana. De cada habitación hay fotos hechas desde fuera (tools/interiores): la habitación entera, la habitación
// sin muebles y la profundidad a la que empieza y acaba cada mueble. El rayo de la vista entra por el cristal, se busca el mueble con el que choca
// comparando con esas dos profundidades y, si no choca con ninguno, se ve la pared. Delante van las cortinas, que se dibujan aquí mismo.
import * as THREE from 'three';
import { uPx, uVi } from './ramaje.js';
import CRISTALES from './cristales.js';
import { DADO, HORA } from './noche.js';

const N = 12, W = 1024, H = 768; // las siete primeras son de ventana ancha; las cinco últimas, estrechas
const u = { uFot: { value: null }, uMur: { value: null }, uPro: { value: null }, uPx, uVi, uEnc: { get value() { return HORA.encendidas; } } };
export async function cargarHabitaciones() {
  const datos = [0, 1, 2].map((i) => new Uint8Array(W * H * N * (i < 2 ? 4 : 2)));
  await Promise.all(Array.from({ length: N }, async (_, h) => {
    const [f, b, d] = await Promise.all(['f', 'b', 'd'].map(async (l) => { const r = await fetch(`public/interiores/h${h}_${l}.webp`); if (!r.ok) throw new Error('Falta la habitación ' + h); const m = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const c = new OffscreenCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(m, 0, 0); m.close(); return g.getImageData(0, 0, W, H).data; }));
    const o = h * W * H; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = ((H - 1 - y) * W + x) * 4, q = o + y * W + x; for (let c = 0; c < 3; c++) { datos[0][q * 4 + c] = f[p + c]; datos[1][q * 4 + c] = b[p + c]; } datos[0][q * 4 + 3] = datos[1][q * 4 + 3] = d[p + 2]; datos[2][q * 2] = d[p]; datos[2][q * 2 + 1] = d[p + 1]; }
  }));
  datos.forEach((a, i) => { const t = new THREE.DataArrayTexture(a, W, H, N); if (i < 2) { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; } else { t.format = THREE.RGFormat; t.minFilter = t.magFilter = THREE.NearestFilter; } t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; }; u[['uFot', 'uMur', 'uPro'][i]].value = t; });
}

/** Por panel: [x de la habitación a, b, cristal x a, b, y a, b, z]. El orden es el de cristales.js. */
const L = [-1.7, 1.7, -0.99, 0.96, 0.91, 2.23, -0.12], B = [-1.75, 1.75, -1.59, 1.58, 1.12, 2.8, 1.08], F = [[-2.42, -0.42, -1.63, -1.1, 0.9, 1.93, -0.22], [-0.32, 2.42, 0.36, 1.89, 0.9, 1.93, -0.22]];
const CUARTOS = { Fasad: F, Balkon_01: [[-2.5, -0.18, -2.13, -0.24, 1.04, 2.25, -0.16], [-0.18, 2.5, -0.12, 2.24, 1.04, 2.25, -0.16]], Balkon_02: [[-2.5, -0.05, -2.14, -0.18, 0.88, 2.33, -0.09], [0.05, 2.5, 0.41, 1.55, 0.19, 1.66, -1.28]], Balkon_03: [[-2.5, -0.13, -2.15, -0.19, 1.02, 2.21, -0.13], [-0.13, 2.5, -0.07, 2.26, 1.02, 2.21, -0.13]], panel_s: [[-1.45, 1.45, -0.66, 0.69, 0.93, 2.23, -0.15]], panel_l: [L], panel_bal_O: [L], panel_bal: [B] };
/** Apunta en los vértices de cada cristal a qué habitación da. Los que no son cristal se quedan sin nada (0, 0). */
export function acristala(geo, id, nombre) {
  const l = CRISTALES[id]?.[nombre]; if (!l) return false; const c = CUARTOS[nombre] || CUARTOS[Object.keys(CUARTOS).find((k) => nombre.startsWith(k))], ix = Array.from(geo.index.array), n0 = geo.attributes.position.count, nuevos = [], de = [];
  l.forEach((tri, k) => { const mapa = new Map(); for (const t of tri) for (let i = 0; i < 3; i++) { const v = ix[t * 3 + i]; if (!mapa.has(v)) { mapa.set(v, n0 + nuevos.length); nuevos.push(v); de.push(k); } ix[t * 3 + i] = mapa.get(v); } });
  for (const [k, a] of Object.entries(geo.attributes)) { const b = new a.array.constructor((n0 + nuevos.length) * a.itemSize), s = a.isInterleavedBufferAttribute; for (let i = 0; i < n0 + nuevos.length; i++) for (let j = 0; j < a.itemSize; j++) b[i * a.itemSize + j] = s ? a.data.array[(i < n0 ? i : nuevos[i - n0]) * a.data.stride + a.offset + j] : a.array[(i < n0 ? i : nuevos[i - n0]) * a.itemSize + j]; geo.setAttribute(k, new THREE.BufferAttribute(b, a.itemSize, a.normalized)); }
  const h = new Float32Array((n0 + nuevos.length) * 4), v = h.slice(); de.forEach((k, i) => { const q = c[k]; h.set(q.slice(0, 4), (n0 + i) * 4); v.set([q[4], q[5], q[6], id === 'panel_a' ? 1 + k : 11 + k], (n0 + i) * 4); });
  geo.setAttribute('hab', new THREE.BufferAttribute(h, 4)); geo.setAttribute('ven', new THREE.BufferAttribute(v, 4)); geo.setIndex(ix); return true;
}

const FRAG = `
  uniform float uEnc;
  precision highp sampler2DArray;
  uniform sampler2DArray uFot, uMur, uPro; uniform float uPx, uVi;
  flat varying vec4 vHab, vVen, vAz; flat varying vec3 vOjo; varying vec3 vPm;
  float vh(float n){ return fract(sin(n)*43758.5453); }
  float vr(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float a=i.x+i.y*57.; return mix(mix(vh(a),vh(a+1.),f.x),mix(vh(a+57.),vh(a+58.),f.x),f.y); }
  const float HC=3.4, HD=4.2; // desde dónde se hizo la foto y fondo de la habitación
  vec2 foto(vec3 q){ return .5+(q.xy-.5)*HC/(HC+q.z*HD); }
  vec3 interior(vec3 po, vec3 rd, float lejos){
    float alto=vVen.w>10.?2.62:2.66, y0=vVen.w>10.?.06:.05, an=vHab.y-vHab.x; bool ancha=an>2.6;
    vec3 rn=vec3(rd.x/an, rd.y/alto, -rd.z/HD), p0=vec3((po.x-vHab.x)/an, (po.y-y0)/alto, 0.);
    float esp=step(.5,vAz.w); if(esp>.5){ p0.x=1.-p0.x; rn.x=-rn.x; } // la mitad, en espejo
    float capa=ancha?min(6.,floor(vAz.x*6.6)):7.+min(4.,floor(vAz.x*4.7));
    vec3 q=(step(vec3(0.),rn)-p0)/(rn+vec3(equal(rn,vec3(0.)))*1e-6); float tf=max(0.,min(min(q.x,q.y),q.z)), th=tf; bool da=false;
    if(lejos<75.){ // busca el mueble; el desfase de cada píxel cambia el escalonado por un grano fino
      float n=lejos<22.?30.:14., g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), a=0.;
      for(float i=0.;i<n;i++){ float t=tf*(i+g)/n; vec3 p=p0+rn*t; vec2 d=textureLod(uPro,vec3(foto(p),capa),0.).rg; if(p.z>=d.r&&p.z<=d.g+.6*tf*rn.z/n){ float b=t; for(int k=0;k<5;k++){ float m=(a+b)*.5; vec3 o=p0+rn*m; vec2 e=textureLod(uPro,vec3(foto(o),capa),0.).rg; if(o.z>=e.r&&o.z<=e.g+.02) b=m; else a=m; } th=b; da=true; break; } a=t; }
    }
    if(!da&&lejos<75.){ vec3 p=p0+rn*tf; vec2 d=textureLod(uPro,vec3(foto(p),capa),0.).rg; da=d.r<.999&&p.z>=d.r-.012&&p.z<=d.g+.035; } // muebles pegados a la pared
    vec3 p=p0+rn*th; vec2 c=clamp(foto(p),.002,.998); float lod=max(0.,log2(uPx*(lejos+th)*${W}./an*HC/(HC+p.z*HD))); vec4 f=da||lejos>=75.?textureLod(uFot,vec3(c,capa),lod):textureLod(uMur,vec3(c,capa),lod);
    // la luz: por la ventana ya solo entra el azul del anochecer; en más de la mitad de las casas está la lámpara encendida y en unas pocas solo la tele
    float en=step(vAz.y,uEnc), tele=step(.94,vAz.y); vec3 lam=mix(vec3(1.,.60,.30),vec3(1.,.80,.56),vAz.z); if(vAz.z>.86) lam=vec3(.86,.96,1.);
    float par=.55+.45*vr(vec2(uVi*3.1+vAz.x*90.,1.))*(.6+.4*vr(vec2(uVi*11.,vAz.x*50.)));
    vec3 dia=vec3(.55,.75,1.2)*(.050*exp(-p.z*1.5)+.006);
    f.rgb=pow(f.rgb,vec3(1.18))*1.12; return f.rgb*((1.-f.a)*dia*1.5+f.a*(lam*en*.72+vec3(.30,.50,1.)*tele*par*.8+.004));
  }
  vec3 cortinas(vec3 c, vec3 po, vec3 rd, float lejos){
    float s=-.075/min(rd.z,-.05); vec2 p=po.xy+rd.xy*s; float g=vVen.y-p.y, ga=vHab.w-vHab.z, x=(p.x-vHab.z)/ga, paso=uPx*lejos/max(.15,abs(rd.z)), fino=smoothstep(.05,.012,paso);
    float h1=vh(vAz.x*917.+3.), h2=vh(vAz.y*613.+7.), h3=vh(vAz.z*411.+1.), en=step(vAz.y,uEnc); vec3 lam=mix(vec3(1.,.40,.11),vec3(1.,.58,.25),vAz.z)*en; if(vAz.z>.86) lam=vec3(.80,.94,1.)*en;
    float on=p.x*31.+sin(p.x*9.+vAz.x*20.)*1.6+sin(p.y*1.7+p.x*4.)*.35, pl=.5+.5*sin(on), pf=mix(.5,pl,fino); vec3 fuera=vec3(.014,.019,.029);
    if(h3<.15){ // persiana de láminas
      float baja=h1<.2?1.05:mix(.2,.62,h1), la=fract(p.y/.028), v=mix(.62,smoothstep(.12,.2,la)*smoothstep(1.,.72,la),smoothstep(.02,.006,paso)); if(g<baja*(vVen.y-vVen.x)) c=mix(c,vec3(.80,.78,.70)*(fuera*(.75+.35*la)+lam*.34),v); return c; }
    if(h1<.42){ // visillo
      float ab=h1<.15?0.:mix(.35,.75,h2), borde=ab>0.?smoothstep(-.02,.02,abs(x-.5-(h3-.5)*.4)-ab*.5*(1.+.12*sin(p.y*3.)-.18*smoothstep(.3,1.4,g))):1.; float enc=mix(.5,vr(p*vec2(46.,46.)),fino), a=(.50+.24*pf+.10*enc)*borde; a=mix(a,min(1.,a+.2),smoothstep(vVen.x+.2,vVen.x+.05,p.y));
      c=mix(c,vec3(.93,.92,.88)*(fuera*(.72+.45*pf)+lam*.50*(1.15-pf*.4)),a); }
    if(h2<.55){ // cortina gorda, a los lados o cerrada
      float cierra=h2<.05?1.05:mix(.10,.30,h3), l=min(x+.04,1.04-x)-cierra*.5*(1.+.05*sin(on*.5)); if(vVen.w>10.&&h2>=.05) l=x-cierra*.7; float a=smoothstep(.012,-.012,l), d=vh(h2*77.); vec3 k=d<.2?vec3(.30,.09,.07):d<.4?vec3(.36,.29,.16):d<.6?vec3(.13,.20,.15):d<.8?vec3(.42,.38,.31):vec3(.14,.18,.27); k*=1.+.18*mix(0.,step(.5,fract(p.y*3.1+floor(p.x*7.)*.5))-.5,fino*step(.5,h3));
      c=mix(c,k*(fuera*(.45+1.05*pf*pf)+lam*.50*(1.-.5*pf)),a); }
    return c;
  }`;
/** Añade las habitaciones a un material de fachada. Los cristales dejan de ser un espejo gris: reflejan un poco el cielo y dejan ver dentro. */
export function conHabitaciones(m) {
  const a = m.onBeforeCompile, k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'hab';
  m.onBeforeCompile = (s, r) => {
    a.call(m, s, r); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 hab, ven; flat varying vec4 vHab, vVen, vAz; flat varying vec3 vOjo; varying vec3 vPm; ${DADO}`)
      .replace('#include <project_vertex>', `vHab=vec4(0.); vVen=vec4(0.); vAz=vec4(0.); vOjo=vPm=vec3(0.);
      #ifdef USE_INSTANCING
      if(hab.y>hab.x){ mat4 mt=modelMatrix*instanceMatrix; vec3 e2=vec3(dot(mt[0],mt[0]),dot(mt[1],mt[1]),dot(mt[2],mt[2])), e=sqrt(e2);
        vOjo=(transpose(mat3(mt))*(cameraPosition-mt[3].xyz))/e; vPm=position*e; vHab=hab*e.x; vVen=vec4(ven.xy*e.y,ven.z*e.z,ven.w);
        vAz=dado(mt[3].xyz,ven.w); }
      #endif
      #include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG)
      .replace('#include <alphatest_fragment>', 'bool cristal=vHab.y>vHab.x; if(cristal) diffuseColor.a=1.;\n#include <alphatest_fragment>')
      .replace('#include <normal_fragment_begin>', `vec3 dentro=vec3(0.);
        if(cristal){ vec3 rd=vPm-vOjo; float lj=length(rd); rd/=lj; diffuseColor.rgb=vec3(0.); metalnessFactor=0.; roughnessFactor=.06;
          if(rd.z<-.02){ dentro=cortinas(interior(vPm,rd,lj),vPm,rd,lj);
            float ba=smoothstep(.30,.0,vPm.y-vVen.x)*(.35+.65*vr(vPm.xy*vec2(7.,3.)+vAz.xy*40.))*step(.42,vAz.z), su=vr(vPm.xy*3.+vAz.zw*30.)*.6+vr(vPm.xy*17.)*.4; // vaho abajo y polvo
            dentro=mix(dentro,vec3(dot(dentro,vec3(.33)))*.8+vec3(.012,.016,.022),ba*.55); dentro*=1.-smoothstep(.45,.9,su)*.16; roughnessFactor+=ba*.4+su*.05; } }
        #include <normal_fragment_begin>`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        if(cristal){ material.specularColor=material.specularColorBlended=vec3(.042); float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),5.); totalEmissiveRadiance+=dentro*(1.-fr); }`);
  };
  return m;
}
