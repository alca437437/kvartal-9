// Los objetos que están sueltos por el suelo: cada uno con su modelo, a su tamaño. Al soltarlo cae, rebota y se queda tumbado de plano; luego no gasta nada.
// Las reglas del inventario no cambian: un objeto suelto sigue estando en su montón (main.js), y aquí solo se sabe dónde se ve. Los modelos los prepara tools/sueltos.mjs.
import * as THREE from 'three';
import { ConvexHull } from 'three/addons/math/ConvexHull.js';
import { modelos } from './carga.js';
import { vuela, cabe } from './vuelo.js';
import { enciende } from './noche.js';
import { HECHOS } from './hechos.js';

const V = THREE.Vector3, Q = THREE.Quaternion, ARR = new V(0, 1, 0), BOLA = 0.032, TOPE = 90;
// De dónde sale cada modelo: los cargadores, las balas sueltas y las armas, de las propias armas; dos curas, de las suyas; y el resto, de public/models/sueltos.
const CARGADOR = { cargador: 'polimero', cargadorS: 'servicio', cargadorM4: 'm4a4', cargadorAK: 'ak74', cargadorMP5: 'mp5' }, ARMAS = ['m4a4', 'ak74', 'mp5', 'mr133', 'polimero', 'servicio'], BALAS = { municion545: ['ak74', 9], municion12: ['mr133', 6] }, CURA = { torniquete: ['med_torniquete', 0.13], ferula: ['med_ferula', 0.24] };
/** Cómo suena al caer (S.objetoCae). */
export const TOQUE = (id) => (ARMAS.includes(id) || id === 'bateria' ? 'arma' : CARGADOR[id] ? 'cargador' : /^municion/.test(id) ? 'balas' : /venda|torniquete|ferula|blindaje|dinero|^te$|cable|manta|cinta/.test(id) ? 'tela' : /conservas|casco|cuchillo|llaves?$|bujia|icono|codo|alicates|soplete|bidon|candelabro/.test(id) ? 'metal' : 'caja');

const LUCE = 0.055, BLANCO = new THREE.Color(1, 1, 1);
const nuevos = new Map(); /** El material para fuera: el mismo, pero con la luz de la calle. El del arma en la mano no se toca, que lleva la suya. */
function deFuera(m) {
  if (nuevos.has(m)) return nuevos.get(m); let c; if (!m.isMeshStandardMaterial) c = new THREE.MeshStandardMaterial({ color: 0x0b1116, roughness: 0.12, metalness: 0.4 });
  else { c = m.clone(); if (Object.hasOwn(m, 'onBeforeCompile')) c.onBeforeCompile = m.onBeforeCompile; if (Object.hasOwn(m, 'customProgramCacheKey')) c.customProgramCacheKey = m.customProgramCacheKey; }
  if (!c.emissiveMap && c.emissive && !c.emissive.getHex()) { c.emissiveMap = c.map; c.emissive.setScalar(LUCE).multiply(c.map ? BLANCO : c.color); } nuevos.set(m, c); return c; // un poco de luz propia: si no, de noche no se distinguen de la nieve sucia
}
/** Puntos de lo que se ve de un modelo. */
function puntos(g, tope = 2500) { g.updateMatrixWorld(true); const l = []; let n = 0; g.traverseVisible((o) => { if (o.isMesh) n += o.geometry.attributes.position.count; }); const s = Math.max(1, Math.floor(n / tope)); g.traverseVisible((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += Math.min(s, Math.max(1, p.count >> 4))) l.push(new V().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); }); return l; }
const mide = (g) => new THREE.Box3().setFromPoints(puntos(g, 9000));
/** De qué maneras se tiene quieto un objeto en un suelo llano. Se envuelve en su casco convexo y vale cada cara en la que el centro de masa cae dentro: así un fusil descansa en la empuñadura y la culata, y no tieso en el aire.
 *  Devuelve { h: puntos del casco, c: centro de masa, poses: [{ q: giro que lo deja así, n: qué lado suyo mira arriba }] }. */
function reposo(g) {
  const H = new ConvexHull().setFromPoints(puntos(g)), T = [], c = new V(), h = new Set(); let vol = 0; for (const f of H.faces) { const e = f.edge, a = e.head().point, b = e.next.head().point, d = e.next.next.head().point; T.push({ a, b, d, n: f.normal.clone() }); h.add(a).add(b).add(d); }
  const o = T[0].a; for (const t of T) { const v = new V().subVectors(t.a, o).dot(new V().subVectors(t.b, o).cross(new V().subVectors(t.d, o))); vol += v; c.addScaledVector(new V().add(o).add(t.a).add(t.b).add(t.d), v / 4); } c.divideScalar(vol || 1);
  const dentro = ({ a, b, d }, n) => { const p = c.clone().addScaledVector(n, n.dot(a) - n.dot(c)), k = 1e-4; return [[a, b], [b, d], [d, a]].every(([u, w]) => new V().subVectors(w, u).cross(new V().subVectors(p, u)).dot(n) >= -k * u.distanceTo(w)); };
  const l = [], pie = []; for (const t of T) { let q = pie.find((x) => x.n.angleTo(t.n) < 0.06); if (!q) pie.push((q = { n: t.n.clone(), area: 0, alto: t.n.dot(t.a) - t.n.dot(c), vale: false })); q.area += new V().subVectors(t.b, t.a).cross(new V().subVectors(t.d, t.a)).length() / 2; q.vale ||= dentro(t, t.n); }
  const altas = pie.filter((q) => q.vale && q.area > 6e-4), mas = Math.max(0, ...altas.map((q) => q.alto)), tiesa = altas.filter((q) => q.alto > mas * 0.62).sort((a, b) => b.area - a.area)[0]; // de pie: la base más ancha entre las que lo dejan alto
  for (const t of T) if (dentro(t, t.n)) l.push({ n: t.n.clone().negate(), alto: t.n.dot(t.a) - t.n.dot(c) }); l.sort((a, b) => a.alto - b.alto); const poses = []; for (const p of l) if (p.alto <= l[0].alto * 1.3 + 0.004 && poses.length < 6 && !poses.some((q) => q.n.angleTo(p.n) < 0.2)) poses.push({ n: p.n, q: new Q().setFromUnitVectors(p.n, ARR) });
  const n = tiesa?.n.clone().negate(); return { h: [...h], c, poses: poses.length ? poses : [{ n: ARR.clone(), q: new Q() }], pie: n ? { n, q: new Q().setFromUnitVectors(n, ARR) } : null };
}
function sal() { // el paquete de sal, igual que en su icono
  const q = document.createElement('canvas'); q.width = 256; q.height = 360; const x = q.getContext('2d'); x.scale(0.5, 0.5); x.fillStyle = '#d9dcd8'; x.fillRect(0, 0, 512, 720); x.fillStyle = '#23508c'; x.fillRect(0, 0, 512, 150); x.fillRect(0, 610, 512, 110); x.textAlign = 'center'; x.font = '700 230px Bahnschrift, Arial'; x.fillText('СОЛ', 256, 400); x.font = '600 50px Bahnschrift, Arial'; x.fillText('ЙОДИРАНА', 256, 480); x.fillStyle = '#eef0ee'; x.font = '600 54px Bahnschrift, Arial'; x.fillText('МОРСКА', 256, 96); x.fillText('1 кг', 256, 684);
  const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, ...o }), f = M({ map: t }), l = M({ color: 0x2a5590 }), b = M({ color: 0xd5d8d4 }), g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.055), [l, l, b, b, f, f])); return g;
}

let gHuella, mHuella; /** La sombra de contacto: lo que pega el objeto al suelo cuando la luna no da ahí. */
function huella() {
  if (!gHuella) { const q = document.createElement('canvas'); q.width = q.height = 64; const x = q.getContext('2d'), d = x.createRadialGradient(32, 32, 4, 32, 32, 32); d.addColorStop(0, 'rgba(0,0,0,.8)'); d.addColorStop(0.55, 'rgba(0,0,0,.45)'); d.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = d; x.fillRect(0, 0, 64, 64); gHuella = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); mHuella = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(q), transparent: true, depthWrite: false, opacity: 0.62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: true }); }
  const m = new THREE.Mesh(gHuella, mHuella); m.renderOrder = 1; return m;
}

export class Sueltos {
  /** arma: para sacar los cargadores y las armas. suena(p, fuerza, clase). nieve(p) = 1 si ahí se hunde. */
  constructor(escena, { arma, suena, nieve }) { Object.assign(this, { escena, arma, suena, nieve }); this.moldes = {}; this.l = []; this.de = new Map(); this.cambia = false; }
  /** El modelo de un objeto, tumbado y centrado: { g, m: medio tamaño, dos: vale por las dos caras }. */
  molde(id) {
    if (this.moldes[id]) return this.moldes[id]; let o, metros = 0; const limpio = (q) => { q = q.clone(true); q.matrixAutoUpdate = true; q.position.set(0, 0, 0); q.quaternion.identity(); q.scale.setScalar(1); q.visible = true; return q; };
    if (id === 'sal') o = sal(); else if (HECHOS[id]) o = HECHOS[id](); else if (CARGADOR[id]) o = limpio(this.arma.modelo(CARGADOR[id]).pist.cargador); else if (ARMAS.includes(id)) { const p = this.arma.modelo(id).pist; o = limpio(p.grupo); }
    else if (BALAS[id]) { const [a, n] = BALAS[id], b = limpio(this.arma.modelo(a).pist.bala); b.traverse((q) => { q.visible = true; }); o = new THREE.Group(); const c = mide(b), m = c.getCenter(new V()), t = c.getSize(new V()), r = Math.min(t.x, t.y, t.z) / 2, ancho = Math.max(t.x, t.y, t.z); b.position.sub(m); const eje = new Q().setFromUnitVectors(t.z >= t.x && t.z >= t.y ? new V(0, 0, 1) : t.y > t.x ? new V(0, 1, 0) : new V(1, 0, 0), new V(0, 0, 1)), R = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5; return x - Math.floor(x); };
      const puestas = []; for (let i = 0, v = 0; i < n && v < 400; v++) { const x = (R(v, 1) - 0.5) * ancho * 2.1, z = (R(v, 2) - 0.5) * ancho * 1.9, g = R(v, 3) * 6.28; const pts = [-0.42, -0.14, 0.14, 0.42].map((k) => [x + Math.sin(g) * k * ancho, z + Math.cos(g) * k * ancho]); if (puestas.some((q) => q.some((a) => pts.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r * 2.15)))) continue; puestas.push(pts); i++; const h = new THREE.Group(), e = new THREE.Group(); e.quaternion.copy(eje); e.add(b.clone(true)); h.add(e); h.position.set(x, 0, z); h.rotation.y = g; o.add(h); } } // unas cuantas balas desparramadas, sin pisarse
    else if (CURA[id]) { o = modelos[CURA[id][0]].scene.clone(true); metros = CURA[id][1]; } else o = modelos['sueltos/' + id].scene.clone(true);
    o.traverse((q) => { if (!q.isMesh) return; q.material = Array.isArray(q.material) ? q.material.map(deFuera) : deFuera(q.material); q.castShadow = q.receiveShadow = true; q.frustumCulled = true; if (q.isSkinnedMesh) throw new Error('modelo con huesos: ' + id); }); const fuera = []; o.traverse((q) => { if (q.isLight || q.isSprite || (!q.visible && q !== o)) fuera.push(q); }); for (const q of fuera) q.removeFromParent();
    const g = new THREE.Group(), e = new THREE.Group(); e.add(o); g.add(e); let b = mide(g), t = b.getSize(new V()); if (metros) { e.scale.setScalar(metros / Math.max(t.x, t.y, t.z)); b = mide(g); t = b.getSize(new V()); }
    const F = reposo(g); if (BALAS[id]) { F.poses = [{ n: ARR.clone(), q: new Q() }]; F.pie = null; } e.position.sub(F.c); for (const p of F.h) p.sub(F.c); let k = null; // todo gira alrededor de su centro de masa
    for (const p of [...F.poses, ...(F.pie ? [F.pie] : [])]) { const x = new THREE.Box3(), v = new V(); for (const u of F.h) x.expandByPoint(v.copy(u).applyQuaternion(p.q)); p.m = x.getSize(new V()).multiplyScalar(0.5); p.o = x.getCenter(new V()); k ??= p; } enciende(g); return (this.moldes[id] = { g, h: F.h, poses: F.poses, pie: F.pie, m: k.m });
  }
  /** Cómo se deja un objeto encima de algo: de pie, si se tiene, o tumbado. */
  postura(id, dePie = false) { const M = this.molde(id); return (dePie && M.pie) || M.poses[0]; }
  /** Uno que ya estaba ahí cuando llegaste: apoyado en `p` (la superficie), sin caída. Es del barrio, no de tu montón. */
  coloca(o, p, giro, dePie = false) {
    this.quita(o); const M = this.molde(o.id), P = this.postura(o.id, dePie), g = new THREE.Group(), s = huella(); g.add(M.g.clone(true)); const x = { o, M, g, s, P, p: new V(p.x, p.y + BOLA, p.z), v: new V(), w: new V(), q: new Q().setFromAxisAngle(ARR, giro).multiply(P.q), t: 9, oida: 0, quieto: true, hunde: 0, fijo: true };
    const c = Math.cos(giro), q = Math.sin(giro); x.p.x -= P.o.x * c + P.o.z * q; x.p.z -= -P.o.x * q + P.o.z * c; this.escena.add(g, s); this.l.push(x); this.de.set(o, x); this.dibuja(x); return x; // el centro de lo que ocupa, justo en el punto
  }
  /** Suelta un objeto desde `p` con la velocidad `v`. `ya` = se ve ya caído: ha tenido tiempo de sobra. */
  echa(o, p, v, mundo, ya = false) {
    this.quita(o); const M = this.molde(o.id), g = new THREE.Group(), s = huella(), cu = M.g.clone(true); g.add(cu); if (o.balas === 0) cu.traverse((q) => { if (q.name === 'lleno') q.visible = false; }); if (!cabe(mundo, p)) p.y += 0.1; const x = { o, M, g, cu, s, p: p.clone(), v: v.clone(), q: new Q().setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.9, Math.random() * 6.28, (Math.random() - 0.5) * 0.9)), w: new V(Math.random() - 0.5, (Math.random() - 0.5) * 0.7, Math.random() - 0.5).multiplyScalar(9 / (1 + M.m.length() * 5)), fin: null, t: 0, oida: 0, quieto: false }; if (BALAS[o.id]) { x.w.set(0, 0, 0); x.q.setFromAxisAngle(ARR, Math.random() * 6.28); }
    this.escena.add(g, s); s.visible = false; this.l.push(x); this.de.set(o, x); if (ya) for (let i = 0; i < 240 && !x.quieto; i++) this.paso(x, 1 / 60, mundo, true); this.dibuja(x); while (this.l.length - this.l.filter((q) => q.fijo).length > TOPE) { const vieja = this.l.find((q) => q.o.balas === 0 && q !== x); if (!vieja) break; this.quita(vieja.o); (this.olvida ??= []).push(vieja.o); } return x; // los cargadores vacíos más viejos se van
  }
  /** Un paso de un objeto que aún se mueve. */
  paso(x, dt, mundo, mudo = false) {
    x.t += dt; x.oida -= dt; const y0 = x.p.y; vuela(mundo, x, dt, (p, k) => { if (!x.fin) x.fin = this.tumba(x, mundo); x.w.multiplyScalar(0.55); if (!mudo && x.oida <= 0) { x.oida = 0.09; this.suena(p, k, TOQUE(x.o.id)); } }, this.nieve);
    x.posado = Math.abs(x.p.y - y0) < 0.0004 && Math.abs(x.v.y) < 0.2 ? (x.posado || 0) + 1 : 0; // en lo más alto de un bote también va despacio: hacen falta varios fotogramas seguidos a la misma altura
    if (!x.fin && x.posado > 3) x.fin = this.tumba(x, mundo);
    if (x.fin) { x.q.slerp(x.fin, 1 - Math.exp(-13 * dt)); if (Math.abs(x.v.y) < 0.6) this.aparta(x, dt); } else { const l = x.w.length(); if (l > 1e-3) x.q.premultiply(new Q().setFromAxisAngle(x.w.clone().divideScalar(l), l * dt)); }
    const f = Math.exp(-(x.fin ? 5 : 0) * dt); x.v.x *= f; x.v.z *= f;
    if ((x.fin && x.posado > 4 && x.v.lengthSq() < 0.02 && x.q.angleTo(x.fin) < 0.02) || x.t > 6) { x.q.copy(x.fin ||= this.tumba(x, mundo)); x.v.set(0, 0, 0); x.quieto = true; const h = this.nieve(x.p) ? Math.min(0.012, x.P.m.y * 0.35) : 0; x.hunde = h; this.cambia = true; }
  }
  /** Cómo quedará: en la postura estable más parecida a como viene, y con un giro en el que no se meta en la pared. */
  tumba(x, mundo) {
    let P = null, menos = 9; for (const p of x.M.poses) { const a = new V().copy(p.n).applyQuaternion(x.q).angleTo(ARR); if (a < menos) { menos = a; P = p; } } const q0 = new Q().setFromUnitVectors(new V().copy(P.n).applyQuaternion(x.q), ARR).multiply(x.q), g0 = guinada(q0.clone().multiply(P.q.clone().invert())); let mejor = 0; menos = 1e9; x.P = P; const { x: a, z: b } = P.m;
    for (let i = 0; i < 24 && menos > 0; i++) { const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 12), g = g0 + k, c = Math.cos(g), s = Math.sin(g), cx = x.p.x + P.o.x * c + P.o.z * s, cz = x.p.z - P.o.x * s + P.o.z * c; let n = 0; for (const [u, w] of BORDE) { const px = cx + u * a * c + w * b * s, pz = cz - u * a * s + w * b * c; for (const q of mundo.cerca(px, pz)) { if (q.y1 < x.p.y + 0.02 || q.y0 > x.p.y + 0.1) continue; const dx = px - q.x, dz = pz - q.z; if (Math.abs(dx * q.c - dz * q.s) < q.hx && Math.abs(dx * q.s + dz * q.c) < q.hz) { n++; break; } } } if (n < menos) { menos = n; mejor = k; } }
    return new Q().setFromAxisAngle(ARR, mejor).multiply(q0);
  }
  /** Lo que cae encima de otra cosa se corre a un lado: ni se atraviesan ni se amontonan en el aire. */
  aparta(x, dt) { if (x.t > 1.8) return this.encima(x); for (const y of this.l) { if (y === x || !y.quieto || Math.abs(y.p.y - x.p.y) > 0.12) continue; const dx = x.p.x - y.p.x, dz = x.p.z - y.p.z, d = Math.hypot(dx, dz), a = radio(x, dx, dz) + radio(y, dx, dz) + 0.008 - d; if (a <= 0) continue; const k = Math.min(1.1, 0.35 + a * 6), n = d > 1e-3 ? [dx / d, dz / d] : [Math.cos(x.t * 99), Math.sin(x.t * 99)]; x.v.x = n[0] * k; x.v.z = n[1] * k; } }
  /** Si en casi dos segundos no ha encontrado sitio en el suelo (un pasillo lleno de trastos), se queda encima de lo que tenga debajo. */
  encima(x) { x.v.x = x.v.z = 0; x.sobre = 0; for (const y of this.l) { if (y === x || !y.quieto || Math.abs(y.p.y - x.p.y) > 0.12) continue; const dx = x.p.x - y.p.x, dz = x.p.z - y.p.z; if (Math.hypot(dx, dz) < (radio(x, dx, dz) + radio(y, dx, dz)) * 0.8) x.sobre = Math.max(x.sobre, (y.sobre || 0) + y.P.m.y * 2 - 0.004); } }
  dibuja(x) {
    const e = R.makeRotationFromQuaternion(x.q).elements; let y = 1e9; for (const p of x.M.h) y = Math.min(y, e[1] * p.x + e[5] * p.y + e[9] * p.z); /* su punto más bajo toca siempre el suelo de la bola */ x.g.position.set(x.p.x, x.p.y - BOLA - y - (x.sobre ? 0 : x.hunde || 0) + (x.sobre || 0), x.p.z); x.g.quaternion.copy(x.q); x.s.visible = x.quieto && !x.sobre;
    if (x.quieto) { const g = (x.guinada = guinada(x.q.clone().multiply(x.P.q.clone().invert()))), { o, m } = x.P; x.s.position.set(x.p.x + o.x * Math.cos(g) + o.z * Math.sin(g), x.p.y - BOLA + 0.004, x.p.z - o.x * Math.sin(g) + o.z * Math.cos(g)); x.s.rotation.set(0, g, 0); x.s.scale.set(m.x * 2 + 0.05, 1, m.z * 2 + 0.05); }
  }
  tick(dt, mundo, cam) { for (const x of this.l) { if (!x.quieto) { this.paso(x, dt, mundo); this.dibuja(x); } const v = x.g.position.distanceToSquared(cam) < (x.fijo ? 24 * 24 : 34 * 34); x.g.visible = v; x.s.visible = v && x.quieto && !x.sobre; } }
  quita(o) { const x = this.de.get(o); if (!x) return; this.de.delete(o); this.l.splice(this.l.indexOf(x), 1); this.escena.remove(x.g, x.s); this.cambia = true; for (const y of this.l) if (y.sobre && y.quieto && Math.hypot(y.p.x - x.p.x, y.p.z - x.p.z) < 0.8) { y.p.y += y.sobre; y.sobre = 0; y.quieto = false; y.t = 0.3; y.posado = 0; } } // lo que estaba encima cae
  limpia() { for (const x of [...this.l]) this.quita(x.o); }
  /** Hacia dónde se mira: { x, ang } del más centrado, con `ang` lo que se aparta de su borde, en radianes. */
  apunta(ojo, dir, alcance = 2.4) { let r = null; const d = new V(); for (const x of this.l) { d.subVectors(x.g.position, ojo); const l = d.length(); if (l > alcance) continue; const ang = Math.max(0, Math.acos(Math.min(1, d.dot(dir) / l)) - Math.atan(Math.min(0.2, Math.max(x.M.m.x, x.M.m.z) * 0.7) / l)); if (ang < 0.13 && (!r || ang < r.ang || (ang === r.ang && l < r.l))) r = { x, o: x.o, ang, l }; } return r; }
}
const R = new THREE.Matrix4();
const BORDE = [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0], [1, 0.5], [1, -0.5], [-1, 0.5], [-1, -0.5], [0.5, 1], [0.5, -1], [-0.5, 1], [-0.5, -1]], guinada = (q) => 2 * Math.atan2(q.y, q.w);
/** Lo que ocupa hacia un lado, visto desde arriba. */
const radio = (x, dx, dz) => { const P = x.P || x.M.poses[0], g = guinada(x.q.clone().multiply(P.q.clone().invert())), l = Math.hypot(dx, dz) || 1, a = (dx * Math.cos(g) - dz * Math.sin(g)) / l, b = (dx * Math.sin(g) + dz * Math.cos(g)) / l, { x: w, z: h } = P.m; return Math.min(w / Math.max(1e-3, Math.abs(a)), h / Math.max(1e-3, Math.abs(b))); };
