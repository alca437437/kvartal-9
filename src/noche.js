// La luz de la calle al anochecer. Lo que alumbra el barrio son las ventanas encendidas y alguna farola: cientos de luces, demasiadas para ponerlas de verdad.
// Al montar cada barrio se calcula cuánta luz llega a cada palmo de calle y de dónde viene (contando lo que tapan los edificios) y se guarda en dos planos:
// el color y la dirección. Todos los materiales de fuera, la niebla, la nieve que cae y las armas leen de ahí, así que cuesta lo mismo con diez luces que con mil.
// La idea de guardar la dirección dominante junto a la luz es la de los «directional lightmaps»; aquí el plano es uno para todo el barrio.
import * as THREE from 'three';

/** Colores y fuerzas de la hora: ya no hay sol, queda el azul del cielo. */
export const HORA = {
  niebla: 0x161f2c, luna: 0x9db8e6, fuerzaLuna: 0.24, cielo: 0x6f8fc4, suelo: 0x2c3646, ambiente: 0.17, // cielo y suelo: la luz que llega de todas partes
  encendidas: 0.58, // parte de las habitaciones con la luz dada
  farolas: 0.42, // parte de las farolas que funcionan
};
export const LZ = { lzM: { value: null }, // color a la izquierda y dirección a la derecha, en una sola textura: el suelo ya va justo de ellas
  lzC: { value: new THREE.Vector3(0, 0, 1) }, lzK: { value: 1.9 } };
const N = 768, SODIO = [1, 0.53, 0.19]; let E = null, D = null, caja = [0, 0, 1];

/** El mismo dado que usa el sombreador de las ventanas (ventanas.js), con enteros para que salga igual en la tarjeta y aquí. */
const mezcla = (h) => { h = (h ^ (h >>> 16)) >>> 0; h = Math.imul(h, 0x7feb352d) >>> 0; h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 0x846ca68b) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
export const DADO = `uint hzM(uint h){ h^=h>>16; h*=0x7feb352du; h^=h>>15; h*=0x846ca68bu; h^=h>>16; return h; }
  vec4 dado(vec3 p, float w){ ivec3 o=ivec3(floor(p*4.+.5)); uint s=hzM((uint(o.x)*73856093u)^(uint(o.y)*19349663u)^(uint(o.z)*83492791u)^(uint(w)*2654435761u)); return vec4(float(s&0xffffu),float(hzM(s+1u)&0xffffu),float(hzM(s+2u)&0xffffu),float(hzM(s+3u)&0xffffu))/65536.; }`;
export function dado(x, y, z, w) { const q = (v) => Math.floor(Math.fround(Math.fround(v * 4) + 0.5)) | 0, s = mezcla((Math.imul(q(x), 73856093) ^ Math.imul(q(y), 19349663) ^ Math.imul(q(z), 83492791) ^ Math.imul(w, 2654435761 | 0)) >>> 0); return [s, mezcla((s + 1) >>> 0), mezcla((s + 2) >>> 0), mezcla((s + 3) >>> 0)].map((v) => (v & 0xffff) / 65536); }

/** ¿Funciona esta farola? Siempre la misma respuesta para el mismo sitio. */
export const luce = (x, z) => dado(x, 0, z, 77)[1] < HORA.farolas;

/** alturas: {a, m, x0, z0, lado}, lo que mide lo construido en cada punto. farolas: [{x, y, z}] encendidas. otras: [{x, y, z, color:[r,g,b], fuerza}]. x, y, z es siempre el centro de la bombilla, que es donde se ve el resplandor;
 *  `reparte` = [x, y, z] desde donde se cuenta la luz en el plano, si tiene que ser otro punto (separado de la pared, o más alto que un foco que está en el suelo). `mira` = [x, y, z] hacia dónde alumbra un foco: por detrás no se le ve la luz. */
export function calcula(lotes, alturas, farolas, otras = []) {
  const { a: alt, m, x0, z0, lado } = alturas, p = lado / N, C = new Float32Array(N * N * 3), V = new Float32Array(N * N * 3), tapa = new Uint8Array(N * N); caja = [x0, z0, lado];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) tapa[j * N + i] = alt[Math.min(m - 1, ((j + 0.5) * m / N) | 0) * m + Math.min(m - 1, ((i + 0.5) * m / N) | 0)] > 2.3 ? 1 : 0;
  /** Reparte una luz. n = hacia dónde mira (ventanas) o null (farolas). salva = metros junto a la luz en los que no se mira si hay pared. */
  const echa = (x, y, z, col, f, radio, n, salva) => {
    const i0 = Math.max(0, Math.floor((x - radio - x0) / p)), i1 = Math.min(N - 1, Math.ceil((x + radio - x0) / p)), j0 = Math.max(0, Math.floor((z - radio - z0) / p)), j1 = Math.min(N - 1, Math.ceil((z + radio - z0) / p)), h = Math.max(0.4, y - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * N + i; if (tapa[k]) continue; const dx = x0 + (i + 0.5) * p - x, dz = z0 + (j + 0.5) * p - z, d = Math.hypot(dx, dz); if (d > radio) continue; let co = 1; if (n) { co = dx * n[0] + dz * n[1]; if (co <= 0.05) continue; }
      const r = Math.sqrt(d * d + h * h); let e = f * (n ? co / (r * r * r) : 1 / (r * r)); const u = 1 - (d / radio) ** 2; e *= u * u; if (e < 0.0015) continue;
      let libre = true; for (let t = salva; t < d - p; t += p * 1.3) { const q = Math.floor((z + (dz * t) / d - z0) / p) * N + Math.floor((x + (dx * t) / d - x0) / p); if (tapa[q]) { libre = false; break; } } if (!libre) continue;
      const w = e * (col[0] * 0.3 + col[1] * 0.59 + col[2] * 0.11); C[k * 3] += e * col[0]; C[k * 3 + 1] += e * col[1]; C[k * 3 + 2] += e * col[2]; V[k * 3] -= (dx / r) * w; V[k * 3 + 1] += (h / r) * w; V[k * 3 + 2] -= (dz / r) * w;
    }
  };
  let ventanas = 0, dadas = 0;
  for (const f of lotes.f) {
    const h = f.geo.attributes.hab, v = f.geo.attributes.ven; if (!h) continue; const l = new Map(); for (let i = 0; i < h.count; i++) if (h.getY(i) > h.getX(i) && !l.has(v.getW(i))) l.set(v.getW(i), [(h.getZ(i) + h.getW(i)) / 2, (v.getX(i) + v.getY(i)) / 2, v.getZ(i), (h.getW(i) - h.getZ(i)) * (v.getY(i) - v.getX(i))]);
    for (let q = 0; q < f.n; q++) { const M = f.m, o = q * 16; for (const [w, [cx, cy, cz, area]] of l) {
      ventanas++; const y = M[o + 1] * cx + M[o + 5] * cy + M[o + 9] * cz + M[o + 13]; const s = dado(M[o + 12], M[o + 13], M[o + 14], w); if (s[1] >= HORA.encendidas) continue; dadas++; if (y > 15) continue; // de más arriba apenas llega nada
      const lz = Math.hypot(M[o + 8], M[o + 10]) || 1, n = [M[o + 8] / lz, M[o + 10] / lz], x = M[o] * cx + M[o + 4] * cy + M[o + 8] * cz + M[o + 12], z = M[o + 2] * cx + M[o + 6] * cy + M[o + 10] * cz + M[o + 14], c = s[2] > 0.86 ? [0.8, 0.92, 1] : [1, 0.46 + 0.2 * s[2], 0.15 + 0.2 * s[2]];
      echa(x + n[0] * 0.2, y, z + n[1] * 0.2, c, area * 2.6, 19, n, 1.4);
    } }
  }
  for (const f of farolas) echa(f.x, f.y, f.z, SODIO, 30, 17, null, 0.8);
  for (const o of otras) { const [x, y, z] = o.reparte || [o.x, o.y, o.z]; echa(x, y, z, o.color, o.fuerza, o.radio || 9, null, 1); }
  // junto a las paredes la luz se alarga una casilla hacia dentro: así el muro no coge un borde negro
  for (let v = 0; v < 2; v++) { const nuevas = []; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; if (!tapa[k]) continue; let c = 0; const s = [0, 0, 0, 0, 0, 0]; for (const q of [k - 1, k + 1, k - N, k + N]) if (!tapa[q]) { c++; for (let b = 0; b < 3; b++) { s[b] += C[q * 3 + b]; s[b + 3] += V[q * 3 + b]; } } if (c) nuevas.push(k, ...s.map((x) => x / c)); } for (let i = 0; i < nuevas.length; i += 7) { const k = nuevas[i]; tapa[k] = 0; for (let b = 0; b < 3; b++) { C[k * 3 + b] = nuevas[i + 1 + b]; V[k * 3 + b] = nuevas[i + 4 + b]; } } }
  const A = new Uint16Array(N * N * 8), medio = THREE.DataUtils.toHalfFloat;
  for (let k = 0; k < N * N; k++) { const iA = ((k / N) | 0) * N * 8 + (k % N) * 4, iB = iA + N * 4, w = C[k * 3] * 0.3 + C[k * 3 + 1] * 0.59 + C[k * 3 + 2] * 0.11; if (w < 1e-5) { A[iB + 1] = 0x3c00; continue; } for (let b = 0; b < 3; b++) { A[iA + b] = medio(Math.min(60, C[k * 3 + b])); A[iB + b] = medio(V[k * 3 + b] / w); } }
  LZ.lzM.value?.dispose(); const t = (LZ.lzM.value = new THREE.DataTexture(A, N * 2, N, THREE.RGBAFormat, THREE.HalfFloatType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; LZ.lzC.value.set(x0, z0, lado); E = C; D = V; return { ventanas, dadas, farolas: farolas.length };
}

/** La luz que hay en un punto de la calle: { c: [r, g, b], d: [x, y, z] hacia de dónde viene }. */
const sale = { c: [0, 0, 0], d: [0, 1, 0], l: 0 };
export function luzEn(x, z) { const i = Math.floor(((x - caja[0]) / caja[2]) * N), j = Math.floor(((z - caja[1]) / caja[2]) * N); if (!E || i < 0 || j < 0 || i >= N || j >= N) { sale.c.fill(0); sale.l = 0; return sale; } const k = (j * N + i) * 3; for (let b = 0; b < 3; b++) sale.c[b] = E[k + b]; const l = Math.hypot(D[k], D[k + 1], D[k + 2]) || 1; for (let b = 0; b < 3; b++) sale.d[b] = D[k + b] / l; sale.l = sale.c[0] * 0.3 + sale.c[1] * 0.59 + sale.c[2] * 0.11; return sale; }

/** Lo que hace falta para leer la luz en un sombreador: lzLuz(punto) = color que hay ahí. */
export const LEE = `
  #define HAY_LZ
  uniform sampler2D lzM; uniform vec3 lzC; uniform float lzK;
  float lzAlto(float y){ return exp(-max(0.,y-4.)*.16); }
  vec2 lzPos(vec2 p){ vec2 u=clamp((p-lzC.xy)/lzC.z,0.000651,0.999349); return vec2(u.x*.5,u.y); }
  vec3 lzLuz(vec3 p){ return textureLod(lzM,lzPos(p.xz),0.).rgb*lzAlto(p.y)*lzK; }`;
const APLICA = `#include <lights_fragment_maps>
  { vec3 lzP=cameraPosition+(vec4(geometryPosition,0.)*viewMatrix).xyz, lzN=(vec4(geometryNormal,0.)*viewMatrix).xyz; vec2 lzU=lzPos(lzP.xz+lzN.xz*.8); vec3 lzE=textureLod(lzM,lzU,0.).rgb*lzAlto(lzP.y)*lzK;
    if(lzE.r+lzE.g+lzE.b>.004){ vec3 lzD=textureLod(lzM,lzU+vec2(.5,0.),0.).xyz; float lzL=clamp(length(lzD),.05,1.); IncidentLight lz; lz.visible=true; lz.direction=normalize((viewMatrix*vec4(lzD,0.)).xyz+vec3(0.,1e-4,0.)); lz.color=lzE*lzL;
      RE_Direct(lz,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight); irradiance+=lzE*(.16+.6*(1.-lzL)); } }`;
const hechos = new WeakSet();
/** Hace que un material reciba la luz de la calle. Los de dentro de las casas llevan la suya horneada y no la quieren. */
export function enciende(raiz) {
  let n = 0; raiz.traverse((o) => { for (const m of [o.material].flat()) {
    if (!m || hechos.has(m) || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial)) continue; hechos.add(m); const clave = m.customProgramCacheKey, antes = m.onBeforeCompile, propia = clave !== THREE.Material.prototype.customProgramCacheKey, k0 = propia ? '' : antes.toString(); if (m.userData.dentro || (propia && /horno/.test(clave.call(m)))) continue;
    m.customProgramCacheKey = () => (propia ? clave.call(m) : k0) + '|lz'; n++;
    m.onBeforeCompile = (s, r) => { antes.call(m, s, r); Object.assign(s.uniforms, LZ); s.fragmentShader = s.fragmentShader.replace('#include <common>', () => '#include <common>\n' + LEE).replace('#include <lights_fragment_maps>', () => APLICA); }; m.needsUpdate = true;
  } }); return n;
}

/** El cielo que se refleja en las cosas: azul oscuro arriba, algo más claro y cálido en el horizonte por las luces de la ciudad, y la nieve abajo. */
export function entornoNocturno(render) {
  const e = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } void main(){ vec3 v=normalize(d); float y=v.y, a=atan(v.z,v.x);
      vec3 c=mix(vec3(.050,.066,.105),vec3(.020,.034,.074),smoothstep(0.,.7,y)); c+=vec3(.060,.036,.016)*exp(-abs(y)*7.); if(y<0.) c=mix(c,vec3(.022,.027,.038),smoothstep(0.,-.25,y));
      vec2 q=vec2(floor(a*9.),floor(y*22.)); c+=vec3(1.,.62,.30)*.85*step(.80,h(q))*step(-.02,y)*step(y,.34); /* ventanas */ gl_FragColor=vec4(c,1.); }` })); e.add(m);
  const p = new THREE.PMREMGenerator(render), t = p.fromScene(e, 0.02).texture; m.geometry.dispose(); m.material.dispose(); return t;
}

let mHalo = null;
/** El resplandor de cada farola encendida en el aire frío. */
export function halos(escena, l) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(l.flatMap((f) => [f.x, f.y, f.z]), 3)); g.setAttribute('co', new THREE.Float32BufferAttribute(l.flatMap((f) => [...(f.color || SODIO), f.tam || 3.4]), 4)); g.setAttribute('mira', new THREE.Float32BufferAttribute(l.flatMap((f) => f.mira || [0, 0, 0]), 3));
  mHalo ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { alto: { value: 900 } }, vertexShader: 'attribute vec4 co; attribute vec3 mira; uniform float alto; varying vec4 c; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); float d=-m.z; c=vec4(co.rgb,exp(-d*d*.00008)); if(dot(mira,mira)>.1) c.a*=smoothstep(-.05,.5,dot(mira,normalize(cameraPosition-position))); m.xyz*=1.-min(.5,d*.3)/max(d,.01); gl_Position=projectionMatrix*m; gl_PointSize=min(1000.,co.a*projectionMatrix[1][1]*.5*alto/max(d,.4)); }',
    fragmentShader: 'varying vec4 c; void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float k=1.-r; gl_FragColor=vec4(c.rgb*(k*k*k*.55+pow(k,14.)*2.4)*c.a,1.); }' });
  const p = new THREE.Points(g, mHalo); p.frustumCulled = false; p.renderOrder = 4; p.name = 'halos'; p.onBeforeRender = (r) => { const t = r.getRenderTarget(); mHalo.uniforms.alto.value = t ? t.height : r.domElement.height; mHalo.uniformsNeedUpdate = true; }; escena.add(p); return p;
}
