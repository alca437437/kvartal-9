// Las curas hechas en Blender (Desktop\curas-blender), tal cual: tools/curas/exporta.py saca los huesos, las piezas y las telas a 60 por segundo, vistos desde su cámara, y aquí se
// ponen en el mismo sitio. Llevan sus propios brazos: los agarres están hechos para esa mano y con otra los dedos no caerían donde tocan.
import * as THREE from 'three';
const V = THREE.Vector3, M4 = THREE.Matrix4, sm = THREE.MathUtils.smoothstep, lim = THREE.MathUtils.clamp, TIPO = { f: Float32Array, I: Uint32Array, H: Uint16Array, B: Uint8Array, h: Int16Array };
/** Qué cura usa cada cosa y con qué brazos. Los sonidos: a mano, porque en Blender iban mudas. [segundo, sonido, volumen, cabeceo, alabeo] */
export const CINE = {
  venda: { brazos: 'torniquete', ev: [[0.45, 'ropa', 0.7], [0.84, 'rasga', 1, 0.06, -0.2], [1.44, 'bolsa', 0.7], [2.3, 'vuelta', 0.9, 0.05, -0.1], [3.1, 'vuelta', 0.95, 0.05, -0.1], [3.8, 'vuelta', 0.95, 0.05, -0.1], [4.5, 'aprieta', 0.9, 0.08, -0.12], [5.25, 'rasga', 0.8, 0.05, 0.1], [5.8, 'ropa', 0.7]] },
  torniquete: { brazos: 'torniquete', sitio: [0.012, -0.045, -0.045], ev: [[0.1, 'ropa', 0.7], [1.0, 'ropa', 0.6], [1.6, 'velcro', 0.35, 0.02, 0], [1.96, 'velcro', 0.6], [2.3, 'aprieta', 0.9, 0.05, -0.08], [2.68, 'aprieta', 1, 0.07, -0.1], [2.95, 'velcro', 0.8], [3.75, 'trinquete', 0.7], [4.4, 'trinquete', 0.85], [5.1, 'trinquete', 1], [5.9, 'enclava', 1, -0.04, 0.05], [6.4, 'ropa', 0.7]] },
  botiquin: { brazos: 'botiquin', ev: [[0.6, 'velcro', 0.8], [0.94, 'velcro', 0.9], [1.16, 'ropa', 0.4], [1.52, 'bolsa', 0.7], [1.93, 'ropa', 0.5], [2.22, 'ropa', 0.5], [2.61, 'ropa', 0.4], [3.24, 'lata', 0.5], [3.82, 'enclava', 0.55], [4.05, 'enclava', 0.55], [4.28, 'enclava', 0.55], [4.51, 'enclava', 0.55], [4.74, 'enclava', 0.55], [4.96, 'enclava', 0.55], [5.19, 'enclava', 0.55], [5.64, 'lata', 0.4], [5.94, 'velcro', 0.6], [6.08, 'velcro', 0.9], [6.39, 'palmada', 0.7]] },
  analgesico: { brazos: 'torniquete', ev: [[0.08, 'ropa', 0.7], [0.75, 'tapon', 0.8, 0.03, -0.05], [1.25, 'aprieta', 0.8, 0.12, 0.05], [1.4, 'trinquete', 0.5], [2.3, 'ropa', 0.7]] },
};
const CERO = [0, 0, 0], RUTA = 'public/anim/curas/', packs = {}, tx = {};
async function paquete(n) { const [j, b] = await Promise.all([fetch(`${RUTA}${n}.json`).then((r) => r.json()), fetch(`${RUTA}${n}.bin`).then((r) => r.arrayBuffer())]); j.de = (k) => { const x = j.ix[k]; return x && new TIPO[x[2]](b, x[0], x[1]); }; return (packs[n] = j); }
const textura = (n, color) => (tx[n] ??= (() => { const t = new THREE.TextureLoader().load(`${RUTA}${n}.webp`); t.flipY = true; t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; })());
export async function cargarCine() { const n = Object.keys(CINE); await Promise.all([...n, ...new Set(n.map((k) => 'brazos_' + CINE[k].brazos))].map((k) => paquete(k).catch((e) => console.error('cura sin datos:', k, e)))); }
export const duraCine = (n) => packs[n]?.dur;
/** Pista guardada en enteros → n × c reales en el instante t. */
function lee(j, p, t, o, fps = j.fps) { const D = (p.D ??= j.de(p.k)), L = (p.L ??= j.de(p.k + '_lo')), E = (p.E ??= j.de(p.k + '_es')), c = p.c, x = lim(t * fps, 0, p.n - 1), i = Math.min(p.n - 2, Math.floor(x)), f = x - i; for (let k = 0; k < c; k++) { const a = D[i * c + k], b = D[(i + 1) * c + k]; o[k] = L[k] + E[k] * (a + (b - a) * f); } return o; }
const pon = (m, o, i) => { const e = m.elements; for (let c = 0; c < 4; c++) { e[c * 4] = o[i + c]; e[c * 4 + 1] = o[i + 4 + c]; e[c * 4 + 2] = o[i + 8 + c]; e[c * 4 + 3] = c === 3 ? 1 : 0; } return m; };
const mat = (n, mas = {}) => new THREE.MeshStandardMaterial({ map: textura(n + '_color', true), normalMap: textura(n + '_normal'), roughnessMap: textura(n + '_orm'), metalnessMap: textura(n + '_orm'), roughness: 1, metalness: 1, side: THREE.DoubleSide, ...mas });
const ESP = { vidrio: () => new THREE.MeshPhysicalMaterial({ color: 0xf2fffa, roughness: 0.04, transparent: true, opacity: 0.22, depthWrite: false }), liquido: () => new THREE.MeshPhysicalMaterial({ color: 0xf0901a, roughness: 0.08, transparent: true, opacity: 0.85 }) };
/** Un trozo de textura que cambia con el tiempo (la sangre del corte, la gasa que se empapa): los instantes van en cuadrícula y se funde de uno al siguiente. */
function pasa(m, j, conRug) {
  const u = { fase: { value: 0 }, sec: { value: textura(j.tex + '_color', true) }, secR: { value: conRug ? textura(j.tex + '_orm') : null }, caja: { value: new THREE.Vector4(...j.caja) }, rej: { value: new THREE.Vector3(j.cols, j.filas, j.n) }, borde: { value: new THREE.Vector2(...j.borde) } }; m.userData.fase = u.fase;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float fase; uniform sampler2D sec; ${conRug ? 'uniform sampler2D secR;' : ''} uniform vec4 caja; uniform vec3 rej; uniform vec2 borde;
vec4 cuadro(sampler2D s, vec2 q, float i) { i = clamp(i, 0., rej.z - 1.); vec2 c = vec2(mod(i, rej.x), rej.y - 1. - floor(i / rej.x)); return texture2D(s, (c + clamp(q, borde, 1. - borde)) / rej.xy); }`)
    .replace('#include <map_fragment>', `#include <map_fragment>
vec2 qs = (vMapUv - caja.xy) / (caja.zw - caja.xy); bool den = all(greaterThan(qs, vec2(0.))) && all(lessThan(qs, vec2(1.))); float f0 = floor(fase); if (den) diffuseColor.rgb = mix(cuadro(sec, qs, f0), cuadro(sec, qs, f0 + 1.), fase - f0).rgb;`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${conRug ? '\nif (den) roughnessFactor = mix(cuadro(secR, qs, f0), cuadro(secR, qs, f0 + 1.), fase - f0).g;' : ''}`); }; return m;
}
export class Cine {
  constructor(escena) { this.g = new THREE.Group(); this.g.visible = false; escena.add(this.g); this.w = 0; this.brazos = {}; this.hechas = {}; this.o = []; for (const n in CINE) this.monta(n); }
  geo(j, k, piel) { const g = new THREE.BufferGeometry(); for (const [a, b, c] of [['position', '_p', 3], ['normal', '_n', 3], ['uv', '_u', 2]]) g.setAttribute(a, new THREE.BufferAttribute(j.de(k + b), c)); g.setIndex(new THREE.BufferAttribute(j.de(k + '_i'), 1)); if (piel) { g.setAttribute('skinIndex', new THREE.BufferAttribute(j.de(k + '_h'), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(j.de(k + '_w'), 4, true)); } return g; }
  mete(p, m) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; p.add(m); return m; }
  haceBrazos(n) {
    const j = packs['brazos_' + n], G = new THREE.Group(), B = { G, hu: {}, piel: null, reloj: { value: 0 } }; this.g.add(G); G.visible = false; const T = 'brazos_' + n, mt = { guante: mat(T + '_guante'), ropa: mat(T + '_ropa') };
    for (const l in j.huesos) { const bs = j.huesos[l].map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = false; G.add(b); return b; }); B.hu[l] = new THREE.Skeleton(bs, bs.map(() => new M4())); }
    for (const p of j.partes) { const g = this.geo(j, p.k, true); let m = mt[p.tex];
      if (p.tex === 'piel') { m = mat(T + '_piel'); if (j.sangre) B.piel = pasa(m, j.sangre, true); } if (p.tex === 'grapas') { m = new THREE.MeshStandardMaterial({ color: 0xccccca, metalness: 1, roughness: 0.22 }); g.setAttribute('tl', new THREE.BufferAttribute(j.de(p.k + '_tl'), 1)); m.onBeforeCompile = (s) => { s.uniforms.reloj = B.reloj; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tl; varying float vTl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTl = tl;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float reloj; varying float vTl;').replace('#include <map_fragment>', '#include <map_fragment>\nif (vTl > reloj) discard;'); }; }
      if (p.formas) { g.morphAttributes.position = p.formas.map((f) => new THREE.BufferAttribute(j.de(`${p.k}_${f}`), 3)); g.morphTargetsRelative = true; }
      const s = this.mete(G, new THREE.SkinnedMesh(g, m)); s.bindMode = 'detached'; s.bind(B.hu[p.lado], new M4()); if (p.formas) B.formas = s.morphTargetInfluences; }
    return B;
  }
  monta(n) {
    const j = packs[n]; if (!j || !packs['brazos_' + CINE[n].brazos]) return; const G = new THREE.Group(), H = { G, j, tro: [], bla: [], brazos: (this.brazos[CINE[n].brazos] ??= this.haceBrazos(CINE[n].brazos)), ev: CINE[n].ev.map(([t, s, v, a = 0, b = 0]) => ({ t, s, v, g: [a, b] })) }; this.g.add(G); G.visible = false; const cosas = mat(n + '_cosas'), esp = {};
    for (const t of j.trozos) H.tro.push({ m: this.mete(G, new THREE.Mesh(this.geo(j, t.k), t.mat ? (esp[t.mat] ??= ESP[t.mat]()) : cosas)), p: t.m, v: j.de(t.k + '_v') });
    for (const b of j.blandos) { const g = new THREE.BufferGeometry(), base = j.de(b.k + '_0'); for (const a of ['position', 'normal']) g.setAttribute(a, new THREE.BufferAttribute(new Float32Array(b.nv * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(j.de(b.k + '_u'), 2)); g.setIndex(new THREE.BufferAttribute(j.de(b.k + '_i'), 1)); let m = cosas; if (b.k === 'b_GASA' && j.gasa) m = H.gasa = pasa(mat(n + '_cosas', { normalMap: null, roughnessMap: null, metalnessMap: null, metalness: 0, roughness: 0.95 }), j.gasa, false); H.bla.push({ m: this.mete(G, new THREE.Mesh(g, m)), p: b.m, w: b.w, base, B: j.de(b.k + '_b'), K: b.K, n: b.nv, v: j.de(b.k + '_v'), a: null }); }
    this.hechas[n] = H;
  }
  /** Para compilar antes de la partida: todo a la vista un momento. */
  todo(si) { this.g.visible = si; for (const n in this.hechas) { const H = this.hechas[n]; H.G.visible = H.brazos.G.visible = si; for (const x of [...H.tro, ...H.bla]) x.m.visible = si; } }
  tick(dt, cura) {
    const id = cura?.o.id; if (id && cura !== this.cura) { this.cura = cura; this.id = id; this.cam0 = null; } this.w = lim(this.w + (cura ? dt / 0.24 : -dt / 0.24), 0, 1); const H = this.hechas[this.id]; if (!H || this.w <= 0) { this.cura = this.id = null; this.g.visible = false; return null; }
    const { j, brazos: B } = H, t = Math.min(j.dur, this.cura.t), o = this.o, i = Math.round(lim(t * 60, 0, j.n - 1)), w = sm(this.w, 0, 1); this.g.visible = true; for (const n in this.hechas) this.hechas[n].G.visible = this.hechas[n] === H; for (const n in this.brazos) this.brazos[n].G.visible = this.brazos[n] === B;
    for (const l in B.hu) { lee(j, j.huesos[l], t, o); B.hu[l].bones.forEach((b, k) => pon(b.matrix, o, k * 12)); }
    for (const x of H.tro) if ((x.m.visible = !!x.v[i])) pon(x.m.matrix, lee(j, x.p, t, o), 0);
    for (const x of H.bla) if ((x.m.visible = !!x.v[i])) {
      pon(x.m.matrix, lee(j, x.p, t, o), 0); const P = x.m.geometry.attributes.position.array, N = x.m.geometry.attributes.normal.array, c = (x.c ??= new Float32Array(x.n * 6)); c.set(x.base); lee(j, x.w, t, o); for (let k = 0; k < x.K; k++) { const f = o[k], D = x.B, d = k * x.n * 6; if (Math.abs(f) < 1e-9) continue; for (let q = 0; q < c.length; q++) c[q] += f * D[d + q]; }
      for (let q = 0, a = 0, b = 0; q < x.n; q++, a += 3, b += 6) { P[a] = c[b]; P[a + 1] = c[b + 1]; P[a + 2] = c[b + 2]; N[a] = c[b + 3]; N[a + 1] = c[b + 4]; N[a + 2] = c[b + 5]; } x.m.geometry.attributes.position.needsUpdate = x.m.geometry.attributes.normal.needsUpdate = true;
    }
    if (B.formas && !j.formas) B.formas.fill(0); if (j.formas && B.formas) { lee(j, j.formas, t, o); for (let k = 0; k < j.formas.c; k++) B.formas[k] = o[k]; if (j.reloj) B.reloj.value = lee(j, j.reloj, t, o)[0]; } if (B.piel) B.piel.userData.fase.value = (t / j.dur) * (packs['brazos_' + CINE[this.id].brazos].sangre.n - 1); if (H.gasa) H.gasa.userData.fase.value = lim((t - j.gasa.t0) / (j.gasa.t1 - j.gasa.t0), 0, 1) * (j.gasa.n - 1);
    const c = lee(j, j.cam, t, o).slice(0, 6), c0 = (this.cam0 ??= lee(j, j.cam, 0, []).slice(0, 6)); const s = CINE[this.id].sitio || CERO; this.g.position.set(s[0], s[1] - 0.34 * (1 - w) ** 2, s[2] + 0.03 * (1 - w)); this.g.rotation.set(0, 0, 0); this.g.updateMatrix(); // la cámara de Blender mira a donde miraba al empezar; entran y salen por abajo
    return { cine: true, w, fov: j.fov, cam: [(c[0] - c0[0]) * w, (c[1] - c0[1]) * w, -(c[2] - c0[2]) * w], baja: (c[5] - c0[5]) * w, ev: H.ev };
  }
  /** Suma a la entrada y salida el vaivén de quien anda: metros y radianes, alrededor del ojo. */
  pesa(x, y, z, cab, giro, alab) { const g = this.g, w = this.w; g.position.x += x * w; g.position.y += y * w; g.position.z += z * w; g.rotation.set(cab * w, giro * w, alab * w, 'YXZ'); g.updateMatrix(); }
}
