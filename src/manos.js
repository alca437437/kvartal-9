// Brazos en primera persona: guante, manga, codo y hombro en una sola malla. Los dedos se controlan con ángulos (flexión y separación) y cada postura es un objeto que se puede mezclar.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { pintable } from './pinturas.js';

const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, lim = THREE.MathUtils.clamp;
export const DEDOS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
const ESCALA = 0.0086, MANO = 0.79, PUNO = 0.0788; // el modelo viene en centímetros y con las manos enormes: 26 cm de la muñeca a la punta. MANO las deja en 20,5, las de un adulto con guante. PUNO = de la muñeca de las posturas a los nudillos
const PRIMERO = { thumb: 20, index: 4, middle: 8, ring: 12, pinky: 16 }, PUNTA = { thumb: 0.036, index: 0.032, middle: 0.03, ring: 0.028, pinky: 0.023 }; // numeración de los huesos del modelo
// Dedos en reposo, medio doblados: hacia dónde va cada falange en el marco de la mano derecha (x = índice, y = palma, -z = dedos). Las posturas son ángulos sobre este reposo.
const REPOSO = {
  thumb: [[0.4825, 0.4728, -0.7374], [0.0066, 0.5114, -0.8593], [-0.2964, 0.4763, -0.8278]], index: [[-0.1379, 0.4425, -0.8861], [-0.2249, 0.7194, -0.6572], [-0.2585, 0.8046, -0.5346]], middle: [[-0.1669, 0.4126, -0.8955], [-0.2193, 0.6647, -0.7142], [-0.2337, 0.8387, -0.4919]],
  ring: [[-0.3199, 0.4306, -0.844], [-0.3032, 0.6522, -0.6947], [-0.2772, 0.8269, -0.4894]], pinky: [[-0.3378, 0.3267, -0.8827], [-0.3031, 0.5642, -0.768], [-0.218, 0.7277, -0.6503]],
};
// Mano con dedos de proporciones reales. Con DEDO.largo a false (antes de cargar y de crear la mano) sale la malla original, de dedos cortos: solo lo usan las pruebas.
export const DEDO = { largo: true, antes: false }; // antes = la mano sin el guante de Valve (la horma la usa de medida)
const ESTIRA = { thumb: [1.08, 1.05, 1], index: [1.24, 1.28, 1.08], middle: [1.36, 1.27, 1.16], ring: [1.45, 1.2, 1.2], pinky: [1.5, 1.08, 1.24] }, FINO = [1, 0.95, 0.92]; // largo de cada falange y grosor
// plano en el que se dobla cada dedo: abanico con la mano abierta y hacia dónde se cierra (todos convergen hacia la base del pulgar), en grados; y cuánto está doblado en reposo cada nudillo
const PLANO = { index: [3, -3], middle: [0, 0], ring: [-4, 5], pinky: [-9, 10] }, DOBLA = { index: [0.459, 0.344, 0.133], middle: [0.426, 0.302, 0.267], ring: [0.445, 0.265, 0.264], pinky: [0.333, 0.266, 0.217] };
const plano = (d, n) => { const [b, c] = PLANO[d].map((x) => (x * Math.PI) / 180), e = new V(Math.sin(b), 0, -Math.cos(b)), p = new V(Math.sin(c), n * Math.cos(c), 0); p.addScaledVector(e, -p.dot(e)).normalize(); return { e, p, eje: new V().crossVectors(e, p).normalize() }; };
const reposoNuevo = (d, n) => { const { e, p } = plano(d, n); let a = 0; return DOBLA[d].map((x) => { a += x; return e.clone().multiplyScalar(Math.cos(a)).addScaledVector(p, Math.sin(a)); }); };
/** Lo que una mano puede hacer: el nudillo de la punta sigue al del medio (nunca más doblado que él), nada se dobla hacia atrás y los dedos no se separan con el puño cerrado. */
export function natural(d, a) {
  if (d === 'thumb') return [a[0], a[1], lim(a[2], -0.6, 0.95), lim(a[3], -0.35, 1.15)];
  const r = DOBLA[d], b = lim(a[0] + r[0], -0.35, 1.6), m = lim(a[2] + r[1], 0.03, 1.9), y = lim(a[3] + r[2], 0.22 * m, 0.72 * m + 0.06); return [b - r[0], a[1] * (1 - 0.65 * THREE.MathUtils.smoothstep(b, 0.4, 1.4)), m - r[1], y - r[2]];
}
/** Alarga las falanges en la propia malla; en los nudillos se reparte con los pesos de la piel, así que no quedan escalones. */
function estira(pos, a, B, nom) {
  const de = new Map(); for (const d of DEDOS) { const p = [0, 1, 2].map((k) => sitioDe(B[`${d}_${k}`])), fin = new V(0, 1, 0).transformDirection(B[d + '_2']); let o = p[0].clone(); for (let k = 0; k < 3; k++) { const u = k < 2 ? p[k + 1].clone().sub(p[k]).normalize() : fin, e = ESTIRA[d][k], r = FINO[k], m = (x) => { const w = x.clone().sub(p[k]), l = w.dot(u); return w.multiplyScalar(r).addScaledVector(u, l * (e - r)); }, base = o.clone(); de.set(nom[`${d}_${k}`], (x) => m(x).add(base)); if (k < 2) o = m(p[k + 1]).add(base); B[`${d}_${k}`].setPosition(base); } }
  const v = new V(), s = new V(); for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); s.set(0, 0, 0); let hay = false, t = 0; for (let k = 0; k < 4; k++) { const w = a.skinWeight.getComponent(i, k), f = de.get(a.skinIndex.getComponent(i, k)); if (!w) continue; t += w; if (f) { hay = true; s.addScaledVector(f(v), w); } else s.addScaledVector(v, w); } if (hay) { s.multiplyScalar(1 / t); pos.setXYZ(i, s.x, s.y, s.z); } }
}
/** Deja la mano a su tamaño sin tocar el antebrazo: de la muñeca a los dedos encoge entera, y la manga se afina poco a poco hasta ella. */
function encoge(pos, a, B, nom) {
  const H = sitioDe(B.wrist), e = H.clone().sub(sitioDe(B.gira3)).normalize(), mio = new Set(Object.values(nom)), v = new V(), r = new V();
  for (const k in B) if (!/^(brazo|gira)/.test(k)) B[k].setPosition(sitioDe(B[k]).sub(H).multiplyScalar(MANO).add(H));
  for (let i = 0; i < pos.count; i++) { let w = 0, b = -1; for (let k = 0; k < 4; k++) if (a.skinWeight.getComponent(i, k) > w) { w = a.skinWeight.getComponent(i, k); b = a.skinIndex.getComponent(i, k); } if (!mio.has(b)) continue; v.fromBufferAttribute(pos, i).sub(H); const z = v.dot(e); if (z >= 0) v.multiplyScalar(MANO); else { r.copy(v).addScaledVector(e, -z); v.copy(e).multiplyScalar(z).addScaledVector(r, MANO + (1 - MANO) * THREE.MathUtils.smoothstep(-z, 0, 0.13)); } v.add(H); pos.setXYZ(i, v.x, v.y, v.z); }
}
const CORTE = -0.012, DENTRO = -0.005; // dónde acaba el guante y empieza la manga, medido desde la muñeca; con el guante de Valve la manga sigue por dentro del puño hasta DENTRO
const plantillas = {}, giro = (c, q) => new M4().makeTranslation(c.x, c.y, c.z).multiply(new M4().makeRotationFromQuaternion(q)).multiply(new M4().makeTranslation(-c.x, -c.y, -c.z)), sitioDe = (m) => new V().setFromMatrixPosition(m);

/** La misma malla de los brazos, afinada en Blender con pruebas/mano.py: el triple de puntos en la mano y nudillos suavizados. */
async function afinada() {
  const b = await (await fetch('public/models/brazos2.bin')).arrayBuffer(), [n, m] = new Uint32Array(b, 0, 2), g = new THREE.BufferGeometry(); let o = 8; const lee = (C, k) => { const r = new C(b, o, k); o += r.byteLength; return r; };
  for (const [k, c] of [['position', 3], ['normal', 3], ['uv', 2], ['skinWeight', 4]]) g.setAttribute(k, new THREE.BufferAttribute(lee(Float32Array, n * c), c)); g.setIndex(new THREE.BufferAttribute(lee(Uint32Array, m), 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(lee(Uint16Array, n * 4), 4)); return g;
}
/** El guante de Valve, ya calzado en estos huesos con la horma (pruebas/horma.js). Trae sus propias matrices de reposo, así que las posturas de siempre valen tal cual. */
async function calzado() {
  const b = await (await fetch('public/models/guantes/guante.bin')).arrayBuffer(), l = new Uint32Array(b, 0, 1)[0], cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))); let o = 4 + l; const lee = (C, k) => { const r = new C(b, o, k); o += r.byteLength; return r; };
  for (const s of ['d', 'i']) { const c = cab[s]; Object.assign(c, { position: lee(Float32Array, c.n * 3), normal: lee(Float32Array, c.n * 3), uv: lee(Float32Array, c.n * 2), skinWeight: lee(Float32Array, c.n * 4), skinIndex: lee(Uint16Array, c.n * 4), index: lee(Uint32Array, c.m) }); c.inv = c.inv.map((m) => new M4().fromArray(m)); } return cab;
}
/** Junta guante y manga en una malla. La manga se estrecha por dentro del puño para que no asome. */
function junta(T, C, manga) {
  const a = T.geo.attributes, n0 = T.inv.length, F = T.F, marco = T.marco, usa = new Map(), im = manga.map((i) => { if (!usa.has(i)) usa.set(i, C.n + usa.size); return usa.get(i); }), N = C.n + usa.size, s = { position: 3, normal: 3, uv: 2, skinWeight: 4 }, r = {}; for (const k in s) r[k] = new Float32Array(N * s[k]); const sI = new Uint16Array(N * 4), v = new V(), nm = new THREE.Matrix3().getNormalMatrix(marco), w0 = sitioDe(T.enMano.wrist);
  const NA = 48, R = new Float32Array(NA).fill(1), ang = (x, y) => Math.floor((Math.atan2(y, x) / (Math.PI * 2) + 1) * NA) % NA; let fin = -1; const Z = new Float32Array(NA).fill(-1); for (let i = 0; i < C.n; i++) { const [x, y, z] = [0, 1, 2].map((q) => C.position[i * 3 + q]), k = ang(x - w0.x, y - w0.y); fin = Math.max(fin, z); Z[k] = Math.max(Z[k], z); }
  for (let i = 0; i < C.n; i++) { v.fromArray(C.position, i * 3); if (v.z > fin - 0.012) { const k = ang(v.x - w0.x, v.y - w0.y); if (v.z > Z[k] - 0.0015) { const q = Math.hypot(v.x - w0.x, v.y - w0.y); if (q < R[k]) R[k] = q; } } v.applyMatrix4(marco).toArray(r.position, i * 3); v.fromArray(C.normal, i * 3).applyMatrix3(nm).normalize().toArray(r.normal, i * 3); }
  for (let j = 0; j < 3; j++) for (let k = 0; k < NA; k++) if (R[k] === 1) R[k] = Math.min(R[(k + 1) % NA], R[(k + NA - 1) % NA]);
  r.uv.set(C.uv); r.skinWeight.set(C.skinWeight); for (let i = 0; i < C.n * 4; i++) sI[i] = C.skinIndex[i] + n0;
  for (const [i, j] of usa) { for (const k in s) for (let q = 0; q < s[k]; q++) r[k][j * s[k] + q] = a[k].getComponent(i, q); for (let q = 0; q < 4; q++) sI[j * 4 + q] = a.skinIndex.getComponent(i, q); v.fromBufferAttribute(a.position, i).applyMatrix4(F); const x = v.x - w0.x, y = v.y - w0.y, l = Math.hypot(x, y), t = THREE.MathUtils.smoothstep(v.z, fin, fin + 0.008), m = Math.min(l, Math.min(...[-1, 0, 1].map((d) => R[(ang(x, y) + d + NA) % NA])) - 0.0012 - 0.25 * Math.max(0, fin - v.z)); const e = (l * t + m * (1 - t)) / l; v.set(w0.x + x * e, w0.y + y * e, v.z).applyMatrix4(marco).toArray(r.position, j * 3); }
  const g = new THREE.BufferGeometry(); for (const k in s) g.setAttribute(k, new THREE.BufferAttribute(r[k], s[k])); g.setAttribute('skinIndex', new THREE.BufferAttribute(sI, 4)); g.setIndex([...C.index, ...im]); g.addGroup(0, C.m, 0); g.addGroup(C.m, im.length, 1);
  T.geo = g; T.soloGuante = C.m; T.nombres = C.huesos; T.inv = [...T.inv, ...C.inv.map((m) => m.clone().multiply(F))]; T.puno = fin - w0.z;
}
export async function cargarManos() {
  const trae = async (n) => { const g = await new GLTFLoader().loadAsync(`public/models/${n}.glb`); let sk; g.scene.traverse((o) => { if (o.isSkinnedMesh) sk = o; }); return sk; }, sk = await trae('brazos'), m0 = sk.material, huesos = sk.skeleton.bones, mallas = { '': sk.geometry, ...(DEDO.largo ? { L: await afinada() } : {}) }, valve = DEDO.largo && !DEDO.antes ? await calzado() : null;
  for (const t of [m0.map, m0.normalMap, m0.roughnessMap]) if (t) t.anisotropy = 8; const mat = (extra = {}) => new THREE.MeshStandardMaterial({ map: m0.map, normalMap: m0.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: m0.roughnessMap, aoMap: m0.aoMap, roughness: 1.15, color: 0xd6c6a6, envMapIntensity: 0.75, ...extra });
  plantillas.manga = mat(); if (!valve) plantillas.mat = pintable(mat(), 'guantes', 0.06);
  else { const T = new THREE.TextureLoader(), [c, n] = await Promise.all(['color', 'normal'].map((k) => T.loadAsync(`public/models/guantes/${k}.webp`))); c.colorSpace = THREE.SRGBColorSpace; c.anisotropy = n.anisotropy = 8; plantillas.mat = pintable(new THREE.MeshStandardMaterial({ map: c, normalMap: n, roughness: 0.82, envMapIntensity: 0.75 }), 'guantes', 0.06); }
  for (const X in mallas) { const geo = mallas[X], a = geo.attributes, ix = geo.index, pos = a.position.clone(); for (let i = 0; i < pos.array.length; i++) pos.array[i] *= ESCALA;
  for (const l of ['d', 'i']) {
    const L = l === 'd' ? 'R' : 'L', n = l === 'd' ? 1 : -1, hay = (h) => huesos.findIndex((b) => b.name.startsWith(h)), bind = (i) => { const m = sk.skeleton.boneInverses[i].clone().invert(); return m.setPosition(sitioDe(m).multiplyScalar(ESCALA)); }, hue = (k) => hay(`Bone_${L}${String(k).padStart(3, '0')}`);
    const nom = {}; for (const d of DEDOS) for (let k = 0; k < 3; k++) nom[`${d}_${k}`] = hue(PRIMERO[d] + k + (d === 'thumb' ? 0 : 1)); for (const d of DEDOS.slice(1)) nom[`${d}_meta`] = hue(PRIMERO[d]); nom.wrist = hay('Hand_' + L); nom.brazo = hay('UpArm_' + L); for (const k of [1, 2, 3]) nom['gira' + k] = hay(`BoneTwist_0${k}${L}`);
    const B = Object.fromEntries(Object.entries(nom).map(([k, i]) => [k, bind(i)])); if (X) estira(pos, a, B, nom); encoge(pos, a, B, nom); const P = (k) => sitioDe(B[k]);
    // marco de la mano: f = hacia los nudillos, s = hacia el índice
    const H = P('wrist'), M = P('middle_0'), f = M.clone().sub(H).normalize(), s = P('index_0').sub(P('pinky_0')); s.addScaledVector(f, -s.dot(f)).normalize(); const z = f.clone().negate(), marco = new M4().makeBasis(s, new V().crossVectors(z, s), z).setPosition(M.clone().addScaledVector(f, -PUNO)), F = marco.clone().invert();
    const enMano = Object.fromEntries(Object.entries(B).map(([k, m]) => [k, F.clone().multiply(m)])), ejes = {}, palma = new V(0, n, 0);
    for (const d of DEDOS) { // lleva cada falange a su reposo y saca de ahí los ejes de giro
      const A = new M4(), c = [], dir = []; for (let k = 0; k < 3; k++) { const h = `${d}_${k}`, m = A.clone().multiply(enMano[h]), p = sitioDe(m), sig = k < 2 ? sitioDe(A.clone().multiply(enMano[`${d}_${k + 1}`])) : p.clone().add(new V(0, 1, 0).transformDirection(m)), q = REPOSO[d][k], quiere = X && d !== 'thumb' ? reposoNuevo(d, n)[k] : new V(q[0], q[1] * n, q[2]).normalize(); A.premultiply(giro(p, new Q().setFromUnitVectors(sig.sub(p).normalize(), quiere))); enMano[h] = A.clone().multiply(enMano[h]); c.push(p); dir.push(quiere); }
      enMano[d + '_end'] = new M4().setPosition(c[2].clone().addScaledVector(dir[2], MANO * PUNTA[d] * (X ? ESTIRA[d][2] : 1))); const v = new V(-0.9, 0.9 * n, -1), largo = c[1].clone().sub(c[0]);
      for (let k = 0; k < 3; k++) ejes[`${d}_${k}`] = { c: c[k], flex: (d === 'thumb' ? new V().crossVectors(largo, v) : X ? plano(d, n).eje : new V().crossVectors(dir[k], palma)).normalize(), sep: d === 'thumb' ? new V(0, n, 0) : palma.clone(), ...(d === 'thumb' && !k ? { baja: new V().crossVectors(largo, new V(0, -n, 0)).normalize() } : {}) }; // `baja` acerca la base del pulgar a la palma; los otros dos giros solo lo barren de lado
    }
    // geometría de este lado, en dos partes: guante y manga
    const de = new Set(Object.values(nom)), idx = [[], []], dentro = [], muneca = H.clone().addScaledVector(f, CORTE), lado = (i) => { let w = 0, b = 0; for (let k = 0; k < 4; k++) if (a.skinWeight.getComponent(i, k) > w) { w = a.skinWeight.getComponent(i, k); b = a.skinIndex.getComponent(i, k); } return de.has(b); }, v = new V();
    for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!lado(t[0])) continue; let q = 0; for (const j of t) q += v.fromBufferAttribute(pos, j).sub(muneca).dot(f); idx[q > 0 ? 0 : 1].push(...t); if (q / 3 < DENTRO - CORTE) dentro.push(...t); }
    const g2 = new THREE.BufferGeometry(); for (const k in a) g2.setAttribute(k, k === 'position' ? pos : a[k]); g2.setIndex([...idx[0], ...idx[1]]); g2.addGroup(0, idx[0].length, 0); g2.addGroup(idx[0].length, idx[1].length, 1);
    const nuevo = new Map(Object.entries(nom).map(([k, i]) => [i, B[k]])), inv = huesos.map((_, i) => (nuevo.get(i) ?? bind(i)).clone().invert()); plantillas[l + X] = { largo: !!X, geo: g2, nom, enMano, ejes, inv, B, F, marco, f, s, H, soloGuante: idx[0].length }; if (X && valve) junta(plantillas[l + X], valve[l], dentro);
  } }
}

/** Copia suelta de un guante, abierta y en reposo (la tienda de pinturas). */
export const guante = (lado) => { const m = new Mano(lado); m.dedos(Object.fromEntries(DEDOS.map((d) => [d, d === 'thumb' ? [0, 0.1, 0, 0] : [-0.3, 0, -0.35, -0.2]]))); m.colocar(new M4()); const T = m.T; let g = m.malla.geometry.clone(); g.clearGroups(); if (T.nombres) { g.setIndex(Array.from(g.index.array.subarray(0, T.soloGuante))); g = g.toNonIndexed(); } /* fuera los puntos de la manga, que contarían al medirlo */ else
  { // corte limpio en el puño: entran los triángulos que asoman y lo que cuelga por debajo se lleva al borde
    const p = g.attributes.position, ix = g.index, o = T.H.clone().addScaledVector(T.f, CORTE - 0.006), v = new V(), h = (i) => v.fromBufferAttribute(p, i).sub(o).dot(T.f), l = []; for (let i = 0; i < ix.count; i += 3) { const t = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (t.some((j) => h(j) > 0)) l.push(...t); }
    g.setIndex(l); g = g.toNonIndexed(); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); const d = v.clone().sub(o).dot(T.f); if (d < 0) { v.addScaledVector(T.f, -d); q.setXYZ(i, v.x, v.y, v.z); } } }
  m.malla.geometry = g; m.malla.material = plantillas.mat; return m.grupo; };

/** Una mano con su brazo. Se da la muñeca y los dedos; el brazo sale solo. */
export class Mano {
  constructor(lado) { // 'd' o 'i'
    const T = (this.T = (DEDO.largo && plantillas[lado + 'L']) || plantillas[lado]); this.lado = lado; this.grupo = new THREE.Group(); this.b = {}; const n = T.inv.length - (T.nombres?.length || 0), huesos = Array.from({ length: n }, () => { const h = new THREE.Bone(); h.matrixAutoUpdate = h.matrixWorldAutoUpdate = false; return h; });
    for (const k in T.nom) { this.b[k] = huesos[T.nom[k]]; this.b[k].name = k; } for (const d of DEDOS) { const h = (this.b[d + '_end'] = new THREE.Bone()); h.matrixAutoUpdate = h.matrixWorldAutoUpdate = false; }
    for (const k of T.nombres || []) huesos.push(this.b[k]); // los del guante son los mismos huesos con otro reposo
    this.malla = new THREE.SkinnedMesh(T.geo, [plantillas.mat, plantillas.manga]); this.malla.bindMode = THREE.DetachedBindMode; this.malla.bind(new THREE.Skeleton(huesos, T.inv), new M4()); this.malla.frustumCulled = false; this.malla.receiveShadow = this.malla.castShadow = true; this.grupo.add(this.malla); this.fbx = this.grupo;
    this.local = Object.fromEntries(Object.keys(T.enMano).map((k) => [k, T.enMano[k].clone()])); this.M = new M4(); this.giro = null; this.cur = null; this.medidas = {};
  }
  /** ang: {thumb:[flex0,sep0,flex1,flex2], index:[…], …, palma} en radianes sobre el reposo; `palma` = cuánto baja el pulgar hacia la palma. */
  dedos(ang) {
    const { ejes, enMano } = this.T, q = new Q(), q2 = new Q();
    for (const d of DEDOS) { const a = this.T.largo ? natural(d, ang[d]) : ang[d], A = new M4(); for (let k = 0; k < 3; k++) { const e = ejes[`${d}_${k}`]; q.setFromAxisAngle(e.flex, k ? a[k + 1] : a[0]); if (!k) { q.multiply(q2.setFromAxisAngle(e.sep, a[1])); if (e.baja && ang.palma) q.multiply(q2.setFromAxisAngle(e.baja, ang.palma)); } A.multiply(giro(e.c, q)); this.local[`${d}_${k}`].multiplyMatrices(A, enMano[`${d}_${k}`]); } this.local[d + '_end'].multiplyMatrices(A, enMano[d + '_end']); }
  }
  /** Coloca la mano con una matriz del marco (x = hacia el índice, -z = hacia los dedos). Sin hombro, el brazo sigue recto. */
  /** Contorno de la manga tal como está ahora, alrededor del punto C con ejes (lat, arr, E): devuelve radio(ángulo, z). Con él lo que se enrolla se ciñe a la tela sin atravesarla. */
  contorno(C, lat, arr, E, largo = 0.12) {
    const NA = 40, NZ = 24, m = new Float32Array(NA * NZ), geo = this.malla.geometry, ix = geo.index, g = geo.groups[1], vs = new Map(), l = new V(), pt = (i) => { if (!vs.has(i)) { const v = this.malla.getVertexPosition(i, new V()).sub(C); vs.set(i, new V(v.dot(lat), v.dot(arr), v.dot(E))); } return vs.get(i); };
    for (let i = g.start; i < g.start + g.count; i += 3) { const a = pt(ix.getX(i)), b = pt(ix.getX(i + 1)), c = pt(ix.getX(i + 2)); if (Math.min(a.z, b.z, c.z) > largo || Math.max(a.z, b.z, c.z) < -largo) continue; for (let u = 0; u <= 6; u++) for (let w = 0; w <= 6 - u; w++) { l.set(0, 0, 0).addScaledVector(a, u / 6).addScaledVector(b, w / 6).addScaledVector(c, 1 - (u + w) / 6); const z = Math.floor(((l.z + largo) / (2 * largo)) * NZ), r = Math.hypot(l.x, l.y); if (z < 0 || z >= NZ || r > 0.11) continue; const k = z * NA + (Math.floor((Math.atan2(l.y, l.x) / (Math.PI * 2) + 1) * NA) % NA); if (r > m[k]) m[k] = r; } }
    // los pliegues se tensan: cada punto toma la media de los máximos que lo rodean, y los huecos se rellenan con los vecinos
    const s = new Float32Array(m.length); for (let z = 0; z < NZ; z++) for (let a = 0; a < NA; a++) { let q = 0, n = 0; for (let dz = -1; dz <= 1; dz++) for (let da = -2; da <= 2; da++) { const v = m[lim(z + dz, 0, NZ - 1) * NA + ((a + da + NA) % NA)]; if (v) { q += v; n++; } } s[z * NA + a] = Math.max(n ? q / n : 0.058, m[z * NA + a] - 0.0015); }
    return (ang, z) => { const x = ((ang / (Math.PI * 2) + 2) % 1) * NA - 0.5, y = lim(((z + largo) / (2 * largo)) * NZ - 0.5, 0, NZ - 1.001), a = Math.floor(x), b = Math.floor(y), u = x - a, w = y - b, v = (i, j) => s[j * NA + ((i + NA) % NA)]; return (v(a, b) * (1 - u) + v(a + 1, b) * u) * (1 - w) + (v(a, b + 1) * (1 - u) + v(a + 1, b + 1) * u) * w; };
  }
  colocar(M, hombro = null, dt = 0) { this.M.copy(M); for (const k in this.local) if (this.b[k]) this.b[k].matrixWorld.multiplyMatrices(M, this.local[k]); this.brazo(hombro, dt); }

  /** Hombro y muñeca fijos: el codo gira alrededor de la línea que los une hasta la postura más natural (muñeca recta, antebrazo sin retorcer, codo abajo y afuera). */
  brazo(hombro, dt) {
    const T = this.T, d = this.lado === 'd' ? 1 : -1, w0 = sitioDe(T.enMano.wrist), W = w0.clone().applyMatrix4(this.M), f = new V(0, 0, -1).transformDirection(this.M), s = new V(1, 0, 0).transformDirection(this.M), E0 = sitioDe(T.B.gira3), U0 = sitioDe(T.B.brazo), L2 = E0.distanceTo(T.H), L1 = 0.27;
    let E, S; if (!hombro) { E = W.clone().addScaledVector(f, -L2); S = E.clone().addScaledVector(f, -L1).addScaledVector(s, 0.12); }
    else {
      S = hombro.clone(); const eje = W.clone().sub(S); let D = eje.length(); eje.normalize(); const tope = (L1 + L2) * 0.985; if (D > tope) { S.addScaledVector(eje, D - tope); D = tope; } const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(1e-6, L1 * L1 - a * a)), c = S.clone().addScaledVector(eje, a), u = new V(0.55 * d, -1, 0.12); u.addScaledVector(eje, -u.dot(eje)).normalize(); const v = new V().crossVectors(eje, u), e = new V(), en = (g) => e.copy(c).addScaledVector(u, Math.cos(g) * h).addScaledVector(v, Math.sin(g) * h);
      const cuesta = (g) => { en(g); const m = this.angulos(e, S, W, f, s); return Math.max(0, m.dobla - 0.25) ** 2 * 6 + Math.max(0, Math.abs(m.gira) - 0.5) ** 2 * 1.6 + g * g * 0.5 + (this.giro === null ? 0 : (g - this.giro) ** 2 * 0.35); };
      let mejor = 1e9, g0 = 0; for (let i = -14; i <= 14; i++) { const k = cuesta(i * 0.12); if (k < mejor) { mejor = k; g0 = i * 0.12; } } { const a = cuesta(g0 - 0.12), b = cuesta(g0 + 0.12), c = a + b - 2 * mejor; if (c > 1e-9) g0 += lim((0.06 * (a - b)) / c, -0.06, 0.06); } // el mínimo entre dos pasos: si no, el codo avanza a saltos
      if (this.giro === null || !dt) { this.giro = g0; this.giroV = 0; } else { const w = 13, x = this.giro - g0, c = this.giroV + w * x, k = Math.exp(-w * dt); this.giro = g0 + (x + c * dt) * k; this.giroV = (this.giroV - w * c * dt) * k; } E = en(this.giro).clone(); // el codo pesa: arranca y frena
    }
    const m = (this.medidas = this.angulos(E, S, W, f, s)), base = (o, x, n) => { const y = n.clone().addScaledVector(x, -n.dot(x)).normalize(); return new M4().makeBasis(x, y, new V().crossVectors(x, y)).setPosition(o); }, lleva = (k, o0, x0, o1, x1, giraX = 0, est = 1) => this.b[k].matrixWorld.copy(base(o1, x1, m.n)).multiply(new M4().makeRotationX(giraX)).multiply(new M4().makeScale(est, 1, 1)).multiply(base(o0, x0, T.n0).invert()).multiply(T.B[k]);
    T.n0 ??= new V().crossVectors(E0.clone().sub(U0), T.H.clone().sub(E0)).normalize(); const x0 = T.H.clone().sub(E0).normalize(), x1 = W.clone().sub(E).normalize(), y0 = E0.clone().sub(U0), y1 = E.clone().sub(S);
    lleva('brazo', U0, y0.clone().normalize(), S, y1.clone().normalize(), 0, y1.length() / y0.length()); lleva('gira3', E0, x0, E, x1, m.gira * 0.08); lleva('gira2', E0, x0, E, x1, m.gira * 0.4); lleva('gira1', E0, x0, E, x1, m.gira * 0.75);
    this.codo = E; this.cur = { getPoint: (t) => W.clone().lerp(E, t), getTangent: () => E.clone().sub(W).normalize() };
  }
  /** Cuánto se dobla la muñeca y cuánto se retuerce el antebrazo, en radianes. */
  angulos(E, S, W, f, s) {
    const T = this.T, x = W.clone().sub(E).normalize(), n = new V().crossVectors(E.clone().sub(S), x).normalize(); T.n0 ??= new V().crossVectors(sitioDe(T.B.gira3).sub(sitioDe(T.B.brazo)), T.H.clone().sub(sitioDe(T.B.gira3))).normalize();
    if (T.g0 === undefined) { const x0 = T.H.clone().sub(sitioDe(T.B.gira3)).normalize(), n0 = T.n0.clone().addScaledVector(x0, -T.n0.dot(x0)).normalize(); T.g0 = Math.atan2(T.s.dot(new V().crossVectors(x0, n0)), T.s.dot(n0)); }
    n.addScaledVector(x, -n.dot(x)).normalize(); let g = Math.atan2(s.dot(new V().crossVectors(x, n)), s.dot(n)) - T.g0; g = Math.atan2(Math.sin(g), Math.cos(g)); return { dobla: Math.acos(lim(x.dot(f), -1, 1)), gira: g, n };
  }
}

export const mezclar = (a, b, t) => {
  if (t <= 0) return a; if (t >= 1) return b;
  const r = { p: a.p.map((x, i) => x + (b.p[i] - x) * t), q: new Q(...a.q).slerp(new Q(...b.q), t).toArray(), d: {} };
  for (const d of DEDOS) r.d[d] = a.d[d].map((x, i) => x + (b.d[d][i] - x) * t);
  return r;
};
export const matriz = (p) => new THREE.Matrix4().compose(new V(...p.p), new Q(...p.q), new V(1, 1, 1));

/** Matriz de una mano suelta: dónde está la muñeca, hacia dónde van los dedos (f) y hacia dónde mira la palma (n). */
export function mano(lado, p, f, n) {
  const F = new V(...f).normalize(), N = new V(...n); N.addScaledVector(F, -N.dot(F)).normalize(); const s = new V().crossVectors(N, F).multiplyScalar(lado === 'd' ? -1 : 1), z = F.clone().negate(); return new THREE.Matrix4().makeBasis(s, new V().crossVectors(z, s), z).setPosition(...p);
}
