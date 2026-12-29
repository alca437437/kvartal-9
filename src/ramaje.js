// Árboles de invierno hechos rama a rama, sin recortes de foto. Hay dos clases de geometría:
//  · madera: tronco y ramas gordas, tubos con corteza escaneada;
//  · hilos: las ramitas, cintas de un solo eje que se giran hacia la cámara en el sombreador. Nunca miden menos de un píxel: cuando de lejos
//    les tocaría menos, se quedan en un píxel y se vuelven transparentes en la misma proporción. Por eso no parpadean ni se ven pixeladas.
import * as THREE from 'three';

const V = THREE.Vector3, V3 = (x, y, z) => new V(x, y, z), PI = Math.PI;
const dado = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** alto, r = radio del tronco; limpio = parte del tronco sin ramas; horca = [cuántos troncos, a qué altura, ángulo]; copa = forma;
 *  por nivel (1 rama, 2 ramo, 3 ramita, 4 punta): d = hijas por metro, l = largo respecto a la madre, a = ángulo, q = torcido, s = hacia arriba (+) o colgando (−). */
export const ESPECIES = {
  tilo: { alto: 10.5, r: 0.175, limpio: 0.2, copa: (t) => 0.3 + 0.7 * Math.sin(PI * Math.min(1, 0.22 + t * 0.78)), n1: 30, l1: 0.4, a1: [70, 22], corteza: 'corteza', madera: [0.62, 0.6, 0.58], punta: [0.2, 0.135, 0.105],
    d: [0, 4.4, 8.5, 11], l: [0, 0, 0.46, 0.5, 0.5], a: [0, 0, 48, 46, 42], q: [0.05, 0.13, 0.17, 0.2, 0.2], s: [0.02, 0.07, 0.05, 0.05, 0.06] },
  arce: { alto: 9.2, r: 0.19, limpio: 0.24, horca: [5, 0.27, 33], copa: (t) => 0.95 - 0.35 * t, n1: 7, l1: 0.38, a1: [62, 40], corteza: 'corteza', madera: [0.5, 0.47, 0.45], punta: [0.17, 0.115, 0.095],
    d: [0, 4.6, 7.6, 10.5], l: [0, 0, 0.42, 0.5, 0.52], a: [0, 0, 50, 48, 45], q: [0.05, 0.12, 0.17, 0.2, 0.2], s: [0.02, 0.06, 0.07, 0.07, 0.08] },
  castano: { alto: 9.6, r: 0.21, limpio: 0.22, horca: [4, 0.34, 30], copa: (t) => 1.05 - 0.45 * t, n1: 11, l1: 0.38, a1: [74, 46], corteza: 'corteza2', madera: [0.72, 0.68, 0.64], punta: [0.19, 0.125, 0.095],
    d: [0, 4, 6.4, 8.5], l: [0, 0, 0.44, 0.5, 0.46], a: [0, 0, 55, 50, 40], q: [0.06, 0.15, 0.2, 0.22, 0.2], s: [0.02, 0.04, 0.09, 0.13, 0.16] },
  abedul: { alto: 11.5, r: 0.125, limpio: 0.18, copa: (t) => 1.02 - 0.78 * t, n1: 38, l1: 0.27, a1: [56, 24], corteza: 'corteza3', madera: [1, 1, 1], punta: [0.105, 0.07, 0.06], fina: 0.3,
    d: [0, 5.4, 8, 7], l: [0, 0, 0.46, 0.66, 0.72], a: [0, 0, 42, 38, 32], q: [0.04, 0.1, 0.13, 0.12, 0.1], s: [0.02, 0.05, -0.05, -0.2, -0.26] },
  chopo: { alto: 14.5, r: 0.19, limpio: 0.1, copa: (t) => 0.5 + 0.5 * Math.sin(PI * Math.min(1, 0.25 + t * 0.7)), n1: 46, l1: 0.23, a1: [36, 15], corteza: 'corteza', madera: [0.7, 0.68, 0.62], punta: [0.21, 0.155, 0.115],
    d: [0, 4.2, 6.6, 8], l: [0, 0, 0.4, 0.46, 0.5], a: [0, 0, 30, 34, 34], q: [0.03, 0.07, 0.12, 0.15, 0.16], s: [0.02, 0.12, 0.14, 0.12, 0.1] },
};

const grosor = (L) => 0.0088 * Math.pow(L, 1.22);
/** Esqueleto: lista de ramas { n: nivel, p: puntos, r: radios, L }. */
export function esqueleto(E, semilla) {
  const z = dado(semilla), ra = (a, b) => a + (b - a) * z(), l = [];
  const crece = (n, o, d, L, r0, pasos, fin) => {
    const p = [o.clone()], r = [r0], h = L / pasos, q = o.clone(); d = d.clone().normalize(); const giro = V3(ra(-1, 1), ra(-0.4, 0.4), ra(-1, 1)).multiplyScalar(E.q[n] * 0.35);
    for (let i = 1; i <= pasos; i++) { d.x += giro.x + ra(-1, 1) * E.q[n]; d.y += giro.y + ra(-1, 1) * E.q[n] * 0.7 + E.s[n]; d.z += giro.z + ra(-1, 1) * E.q[n]; d.normalize(); q.addScaledVector(d, h); p.push(q.clone()); const t = i / pasos; r.push(r0 * (fin + (1 - fin) * Math.pow(1 - t, n ? 0.85 : 0.9))); }
    const b = { n, p, r, L }; l.push(b); return b;
  };
  const en = (b, t) => { const f = Math.min(b.p.length - 1.001, t * (b.p.length - 1)), i = Math.floor(f), k = f - i; return { p: b.p[i].clone().lerp(b.p[i + 1], k), d: b.p[i + 1].clone().sub(b.p[i]).normalize(), r: b.r[i] + (b.r[i + 1] - b.r[i]) * k }; };
  const sale = (d, ang, giro) => { const u = Math.abs(d.y) < 0.9 ? V3(0, 1, 0).cross(d).normalize() : V3(1, 0, 0).cross(d).normalize(); return d.clone().applyAxisAngle(u, ang).applyAxisAngle(d, giro); };
  const PASOS = [14, 9, 6, 4, 2];
  const hijas = (b) => {
    const n = b.n + 1; if (n > 4) return; const N = Math.max(n === 2 ? 3 : 2, Math.round(b.L * E.d[b.n] * (b.n === 3 ? 1.25 : 1))), t0 = b.n === 1 ? (b.lider ? 0.16 : 0.18) : 0.12; let g = z() * 6.28;
    for (let i = 0; i < N; i++) {
      const t = t0 + (1 - t0) * Math.pow((i + ra(0.15, 0.85)) / N, 0.85), q = en(b, Math.min(0.985, t)); g += 2.4 + ra(-0.5, 0.5);
      let L = b.L * E.l[n] * (b.lider ? 0.92 : 1) * (1.15 - 0.72 * t) * ra(0.65, 1.25); if (n === 4) L = Math.max(0.1, Math.min(E.s[4] < 0 ? 0.75 : 0.34, L)); else if (n === 3) L = Math.max(0.3, L); else L = Math.max(0.6, L);
      const d = sale(q.d, ((E.a[n] + ra(-13, 13)) * PI) / 180, g); if (n === 2 && d.y < -0.25) d.y *= 0.4;
      hijas(crece(n, q.p, d, L, Math.min(q.r * 0.82, grosor(L) * ra(0.9, 1.15)), PASOS[n], n === 4 ? 0.35 : 0.3));
    }
  };
  const H = E.alto, hF = E.horca ? H * E.horca[1] : 0;
  const tr = crece(0, V3(0, -0.25, 0), V3(ra(-0.05, 0.05), 1, ra(-0.05, 0.05)), E.horca ? hF + 0.25 : H, E.r, E.horca ? 8 : PASOS[0], E.horca ? 0.8 : 0.1); let g = z() * 6.28;
  if (E.horca) for (let i = 0; i < E.horca[0]; i++) { // el tronco se abre en varios
    const q = en(tr, 0.93 + 0.06 * z()), L = (H - hF) * ra(0.84, 1.06), b = (g += (2 * PI) / E.horca[0] + ra(-0.3, 0.3), crece(1, q.p, sale(q.d, ((i ? E.horca[2] : E.horca[2] * 0.35) + ra(-5, 5)) * PI / 180, g), L, E.r * ra(0.5, 0.62), 12, 0.09)); b.lider = true; hijas(b);
  }
  for (let i = 0; i < E.n1; i++) {
    const t = E.limpio + (1 - E.limpio) * Math.pow((i + ra(0.1, 0.9)) / E.n1, 0.92), u = (t - E.limpio) / (1 - E.limpio), q = en(tr, E.horca ? 0.62 + 0.36 * u : Math.min(0.985, t)); g += 2.4 + ra(-0.35, 0.35);
    const L = Math.max(0.5, H * E.l1 * E.copa(u) * ra(0.78, 1.15)), a = E.a1[0] + (E.a1[1] - E.a1[0]) * u + ra(-8, 8); hijas(crece(1, q.p, sale(q.d, (a * PI) / 180, g), L, Math.min(q.r * 0.72, grosor(L) * 1.12), PASOS[1], 0.16));
  }
  return l;
}

/** Niveles de detalle: tubo = hasta qué nivel de rama es tubo; caras por nivel; hilos = [salto de puntos por nivel, parte de las puntas que se conserva]. */
const NIV = [
  { tubo: 2, caras: [16, 8, 5], salto: [1, 1, 1, 1, 1], queda: [1, 1, 1, 1, 1] },
  { tubo: 1, caras: [10, 6], salto: [1, 1, 2, 2, 2], queda: [1, 1, 1, 1, 0.42] },
  { tubo: 1, caras: [7, 4], salto: [2, 2, 3, 4, 2], queda: [1, 1, 1, 0.8, 0.05] },
  { tubo: 0, caras: [5], salto: [3, 3, 6, 4, 2], queda: [1, 1, 1, 0.3, 0] },
];
export const NIVELES = NIV.length;

export function mallas(esq, E, k) {
  const C = NIV[k], z = dado(77), P = [], N = [], U = [], K = [], I = [], hp = [], hd = [], hh = [], hi = [];
  for (const b of esq) {
    if (b.n <= C.tubo) tubo(b); else { const q = C.queda[b.n]; if (!q || z() > q) continue; hilo(b, 1 / q); }
  }
  function tubo(b) {
    const s = C.salto[b.n] > 1 ? C.salto[b.n] : 1, ix = []; for (let i = 0; i < b.p.length - 1; i += s) ix.push(i); ix.push(b.p.length - 1); if (!b.n && k < 2) ix.splice(1, 0, 0.18, 0.4, 0.7); // más anillos en el pie
    const m = C.caras[b.n], de = (a, f) => { const i = Math.min(a.length - 2, Math.floor(f)), t = f - i; return a[i].clone ? a[i].clone().lerp(a[i + 1], t) : a[i] + (a[i + 1] - a[i]) * t; };
    const f = Math.max(1, Math.round((2 * PI * b.r[0]) / 1.05)), v1 = f / Math.max(0.16, 2 * PI * b.r[0]), base = P.length / 3; let u = null, an = null, v = 0; const fase = z() * 6.28;
    ix.forEach((f0, j) => {
      const c = de(b.p, f0), d = de(b.p, Math.min(b.p.length - 1, f0 + 0.5)).sub(de(b.p, Math.max(0, f0 - 0.5))).normalize(); let r = de(b.r, f0);
      if (!u) u = (Math.abs(d.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0)).cross(d).normalize(); else u.sub(d.clone().multiplyScalar(u.dot(d))).normalize(); const w = d.clone().cross(u); if (an) v += an.distanceTo(c) * v1; an = c;
      const y = c.y, pie = b.n ? 0 : Math.exp(-Math.max(0, y + 0.05) / 0.2); if (b.n) r *= 1 + 0.55 * Math.exp((-f0 * b.L) / (b.p.length - 1) / (b.r[0] * 2.2)); // ensanche donde nace
      for (let i = 0; i <= m; i++) { const a = (i / m) * 2 * PI, x = Math.cos(a), q = Math.sin(a), e = b.n ? 1 : 1 + pie * (0.5 + 0.3 * Math.sin(a * 5 + fase) + 0.12 * Math.sin(a * 3 + fase * 2)) + 0.05 * Math.sin(a * 3 + y * 1.7 + fase) + 0.03 * Math.sin(a * 5 - y * 3.1); const nx = u.x * x + w.x * q, ny = u.y * x + w.y * q, nz = u.z * x + w.z * q; P.push(c.x + nx * r * e, c.y + ny * r * e, c.z + nz * r * e); N.push(nx, ny, nz); { const q = Math.min(1, Math.max(0, (r - 0.007) / 0.026)), f = E.fina ?? 0.72; const v = f + (1 - f) * q; K.push(v, v * (0.86 + 0.14 * q), v * (0.8 + 0.2 * q)); } U.push((i / m) * f, v); }
      if (j) for (let i = 0; i < m; i++) { const A = base + (j - 1) * (m + 1) + i, B = A + m + 1; I.push(A, A + 1, B, A + 1, B + 1, B); }
    });
  }
  function hilo(b, ancho) {
    const s = C.salto[b.n], ix = []; for (let i = 0; i < b.p.length - 1; i += s) ix.push(i); ix.push(b.p.length - 1); const base = hp.length / 3, azar = z();
    ix.forEach((i, j) => { const c = b.p[i], a = b.p[ix[Math.max(0, j - 1)]], e = b.p[ix[Math.min(ix.length - 1, j + 1)]], d = e.clone().sub(a).normalize(); for (const l of [-1, 1]) { hp.push(c.x, c.y, c.z); hd.push(d.x, d.y, d.z); hh.push(l, b.r[i] * ancho, azar, b.n / 4); } if (j) { const A = base + j * 2; hi.push(A - 2, A - 1, A, A - 1, A + 1, A); } });
  }
  const f = (a, n) => new THREE.Float32BufferAttribute(a, n), gT = new THREE.BufferGeometry(), gH = new THREE.BufferGeometry();
  gT.setAttribute('position', f(P, 3)); gT.setAttribute('normal', f(N, 3)); gT.setAttribute('uv', f(U, 2)); gT.setAttribute('color', f(K, 3)); gT.setIndex(I);
  if (k < 2) { const uv = gT.attributes.normal.array.slice(); gT.computeVertexNormals(); const n = gT.attributes.normal, m = C.caras[0] + 1; for (let i = m * 9; i < n.count; i++) n.setXYZ(i, uv[i * 3], uv[i * 3 + 1], uv[i * 3 + 2]); for (let j = 0; j * m + m - 1 < Math.min(n.count, m * 9); j++) { const a = j * m, b = a + m - 1, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), q = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, q) || 1; n.setXYZ(a, x / l, y / l, q / l); n.setXYZ(b, x / l, y / l, q / l); } }
  gH.setAttribute('position', f(hp, 3)); gH.setAttribute('normal', f(hd, 3)); gH.setAttribute('hilo', f(hh, 4)); gH.setIndex(hi);
  return [gT, gH];
}

/** Lo que mide un píxel a un metro, para la imagen que se está pintando. */
export const uPx = { value: 0.001 }, uVi = { value: 0 };
const VIENTO = `uniform float uVi; vec3 viento(vec3 p, vec3 o){ float f=uVi+dot(o,vec3(.21,0.,.17)), k=p.y*p.y*.00022; return vec3(sin(f*.9)*k+sin(f*2.3+p.y*.6+p.x)*k*.5, 0., cos(f*.7+1.)*k*.7+sin(f*2.9+p.z*1.3+p.y*.4)*k*.4); }`;
/** Brisa a ras de suelo: rachas suaves que cruzan el barrio, más un temblor propio de cada mata. `o` = sitio en el mundo, `y` = altura de 0 (raíz) a 1 (punta). */
export const BRISA = `uniform float uVi; vec2 brisa(vec2 o, float y){ float a=dot(o,vec2(.78,.62)), r=.5+.5*sin(a*.17-uVi*.95+1.7*sin(o.y*.07+uVi*.21)), f=dot(o,vec2(3.1,4.7)); r*=r*(.6+.4*sin(a*.05-uVi*.27+2.)); return (vec2(.78,.62)*(.14+1.4*r)+vec2(sin(uVi*4.1+f),cos(uVi*3.4+f*1.3))*(.15+.38*r))*y*y; }`;
export function conViento(m) { const a = m.onBeforeCompile, k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'viento'; m.onBeforeCompile = (s, r) => { a.call(m, s, r); s.uniforms.uVi = uVi; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VIENTO).replace('#include <project_vertex>', '#ifdef USE_INSTANCING\ntransformed+=viento(transformed,instanceMatrix[3].xyz);\n#endif\n#include <project_vertex>'); }; return m; }

const EJE = (ve, ancho) => `{ mat3 mI=mat3(instanceMatrix); float e2=dot(mI[0],mI[0]); vec3 T=normal, W=${ve}; vec3 S=cross(T,W); S/=max(length(S),1e-4); ${ancho} }`;
/** Material de las ramitas. color = corteza joven; la nieve se posa en las que van tumbadas, por arriba. */
export function matHilos(color, nieve = 1) {
  const m = new THREE.MeshLambertMaterial({ color: new THREE.Color(...color), transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'hilos';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uPx, uVi, uNi: { value: nieve } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 hilo; uniform float uPx; varying vec4 vHi; varying vec3 vNw; ${VIENTO}`)
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal, hiP=position; ${EJE('transpose(mI)*(cameraPosition-(modelMatrix*instanceMatrix*vec4(position,1.)).xyz)/e2', `
        float di=length(W)*sqrt(e2); W/=max(length(W),1e-4); vec3 F=normalize(cross(S,T)); if(dot(F,W)<0.) F=-F;
        float r=hilo.y, w=max(r,uPx*di*.62/sqrt(e2)); hiP=position+S*hilo.x*w; objectNormal=normalize(S*hilo.x*.85+F*.55); vHi=vec4(r/w,1.-T.y*T.y,hilo.z,hilo.w); vNw=normalize(mI*objectNormal);`)}`)
      .replace('#include <begin_vertex>', 'vec3 transformed=hiP+viento(position,instanceMatrix[3].xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vHi; varying vec3 vNw; uniform float uNi;')
      .replace('#include <color_fragment>', `diffuseColor.a=vHi.x; diffuseColor.rgb*=.72+.56*vHi.z; float nvH=smoothstep(.34,.72,normalize(vNw).y+(vHi.z-.5)*.3)*smoothstep(.25,.7,vHi.y)*uNi; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.65,.68),nvH);`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
  };
  return m;
}
/** Sombra de las ramitas: miran al sol, y las más finas que un punto del mapa de sombras salen solo de vez en cuando, para no oscurecer de más. */
export function matSombra(punto = 0.0115) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'hilosS';
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 hilo;').replace('#include <begin_vertex>', `vec3 transformed=position; ${EJE('transpose(mI)*vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])', `float p=${punto}/sqrt(e2); transformed+=S*hilo.x*(hilo.y>p?hilo.y:hilo.z<hilo.y/p?p:0.);`)}`); };
  return m;
}
