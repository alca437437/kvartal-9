// Lo que algunas pinturas le ponen de más al arma: compensador, canana, neón, carámbanos, placa y colgantes que se balancean. Medidas en mm sobre el arma, como en pinturas.js.
// Nada de esto toca las zonas donde van las manos ni la línea de miras.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = THREE.Vector3, Q = THREE.Quaternion, mm = (x, y, z) => new V(x / 1000, y / 1000, z / 1000), PI = Math.PI;
const M = {}, mat = (id, o) => (M[id] ??= new THREE.MeshStandardMaterial(o)), una = (id, f) => (M['g_' + id] ??= f());
const LATON = () => mat('laton', { color: 0xb98a3c, metalness: 1, roughness: 0.32 }), ACERO = () => mat('acero', { color: 0x8a8d90, metalness: 1, roughness: 0.32 }), NEGRO = () => mat('negro', { color: 0x060606, roughness: 0.95 });
const mete = (padre, g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x / 1000, y / 1000, z / 1000); o.castShadow = true; padre.add(o); return o; };
/** Cuelga un grupo de una pieza y sabe quitarse. */
const fijo = (padre, g) => { padre.add(g); return { g, quita: () => g.removeFromParent() }; };
/** Lienzo de color para piezas pequeñas. */
const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const azar = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

/** Superficie del arma vista desde un lado: para cada (z, y) dice dónde está, para apoyar algo encima. eje: 'x' desde los lados, 'y' desde abajo. solo = nombres de las mallas que cuentan. */
function sonda(pieza, eje = 'x', lado = -1, solo = null) {
  const T = [], v = new V(), inv = pieza.matrixWorld.clone().invert(); pieza.updateWorldMatrix(true, true); inv.copy(pieza.matrixWorld).invert(); pieza.traverse((o) => { if (!o.isMesh || o.userData.adorno || (solo && !solo.test(o.name))) return; const m = inv.clone().multiply(o.matrixWorld), p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count; for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m); T.push(v.x * 1000, v.y * 1000, v.z * 1000); } });
  const A = eje === 'x' ? 1 : 0, C = eje === 'x' ? 0 : 1; return (z, b) => { let r = null; for (let i = 0; i < T.length; i += 9) { const z1 = T[i + 2], z2 = T[i + 5], z3 = T[i + 8]; if ((z1 < z && z2 < z && z3 < z) || (z1 > z && z2 > z && z3 > z)) continue; const b1 = T[i + A], b2 = T[i + 3 + A], b3 = T[i + 6 + A]; if ((b1 < b && b2 < b && b3 < b) || (b1 > b && b2 > b && b3 > b)) continue; const d = (z2 - z3) * (b1 - b3) + (b3 - b2) * (z1 - z3); if (Math.abs(d) < 1e-9) continue; const u = ((z2 - z3) * (b - b3) + (b3 - b2) * (z - z3)) / d, w = ((z3 - z1) * (b - b3) + (b1 - b3) * (z - z3)) / d, q = 1 - u - w; if (u < 0 || w < 0 || q < 0) continue; const c = u * T[i + C] + w * T[i + 3 + C] + q * T[i + 6 + C]; if (r === null || c * lado > r * lado) r = c; } return r; };
}
/** Lámina que se adapta al costado: de z a z y de y a y, con grueso. */
function lamina(so, lado, z0, z1, y0, y1, grueso, n = 14, m = 8) {
  const p = [], uv = [], ix = [], X = []; let peor = 0; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const x = so(z0 + ((z1 - z0) * i) / n, y0 + ((y1 - y0) * j) / m); X.push(x); if (x !== null) peor = Math.max(peor, Math.abs(x)); } for (let i = 0; i < X.length; i++) if (X[i] === null) X[i] = lado * peor * 0.96;
  for (const e of [grueso, -0.6]) for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { p.push((X[i * (m + 1) + j] + lado * e) / 1000, (y0 + ((y1 - y0) * j) / m) / 1000, (z0 + ((z1 - z0) * i) / n) / 1000); uv.push(lado < 0 ? i / n : 1 - i / n, j / m); }
  const N = (n + 1) * (m + 1), k = (a, b, c) => ix.push(...(lado < 0 ? [a, b, c] : [a, c, b])); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; k(a, b, a + 1); k(b, b + 1, a + 1); } const borde = []; for (let i = 0; i <= n; i++) borde.push(i * (m + 1)); for (let j = 1; j <= m; j++) borde.push(n * (m + 1) + j); for (let i = n - 1; i >= 0; i--) borde.push(i * (m + 1) + m); for (let j = m - 1; j >= 0; j--) borde.push(j); for (let i = 0; i < borde.length - 1; i++) { const a = borde[i], b = borde[i + 1]; k(a, a + N, b); k(b, a + N, b + N); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const s = g.toNonIndexed(); s.computeVertexNormals(); return s;
}

/** Algo colgado de un punto del arma: un péndulo con peso que se mueve en el mundo, así que nota los pasos, los giros y el retroceso. */
export class Colgante {
  constructor(padre, x, y, z, obj, largo) { this.g = new THREE.Group(); this.g.position.copy(mm(x, y, z)); this.g.add(obj); padre.add(this.g); this.padre = padre; this.l = largo / 1000; this.p = null; this.v = new V(); this.a = new V(); this.d = new V(); this.q = new Q(); }
  /** giro y sitio = los de la cámara, si el arma se dibuja delante de ella. */
  paso(dt, giro = QUIETO, sitio = CERO) {
    dt = Math.min(dt, 1 / 20); if (dt <= 0) return; const { padre, a, d, v, l } = this; padre.updateWorldMatrix(true, false); a.copy(this.g.position).applyMatrix4(padre.matrixWorld).applyQuaternion(giro).add(sitio); if (!this.p || this.p.distanceTo(a) > l + 0.35) { this.p = a.clone(); this.p.y -= l; v.set(0, 0, 0); }
    const n = Math.ceil(dt / 0.006), h = dt / n; for (let i = 0; i < n; i++) { v.y -= 9.8 * h; v.multiplyScalar(Math.exp(-2.6 * h)); d.copy(this.p).addScaledVector(v, h).sub(a).normalize().multiplyScalar(l).add(a); v.copy(d).sub(this.p).divideScalar(h); if (v.length() > 2.2) v.setLength(2.2); this.p.copy(d); }
    padre.getWorldQuaternion(this.q).premultiply(giro).invert(); d.copy(this.p).sub(a).normalize().applyQuaternion(this.q); this.g.quaternion.setFromUnitVectors(ABAJO, d);
  }
  quita() { this.g.removeFromParent(); }
}
const ABAJO = new V(0, -1, 0), QUIETO = new Q(), CERO = new V();

/* ---------- colgantes ---------- */
const cuerda = (l, r, m1, m2) => { const g = new THREE.Group(); for (const [f, m] of [[0, m1], [PI, m2]]) { const p = []; for (let i = 0; i <= 30; i++) { const t = i / 30, a = t * l * 0.9 + f; p.push(mm(Math.cos(a) * r * 0.55, -t * l, Math.sin(a) * r * 0.55)); } mete(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, (r * 0.62) / 1000, 6), m); } return g; };
/** Martenitsa: dos borlas de lana, roja y blanca, atadas con un cordón de los dos colores. */
function martenitsa() {
  const R = mat('lanaR', { color: 0xa5121b, roughness: 0.98 }), B = mat('lanaB', { color: 0xe9e3d6, roughness: 0.98 }), g = new THREE.Group(), r = azar(77);
  const borla = (m, otro, x, l) => { const b = new THREE.Group(), c = cuerda(l, 1, R, B); b.add(c); const h = una('borla' + (m === R), () => { const t = []; for (let i = 0; i < 74; i++) { const a = r() * 6.28, q = Math.sqrt(r()), w = 2 + q * 3.4, L = 19 + r() * 5; t.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([mm(Math.cos(a) * q * 2.3, 0, Math.sin(a) * q * 2.3), mm(Math.cos(a) * w * 0.96, -7, Math.sin(a) * w * 0.96), mm(Math.cos(a) * w * 1.06, -L, Math.sin(a) * w * 1.06)]), 6, 0.00052, 5)); } return mergeGeometries(t); }); mete(b, h, m, 0, -l - 4, 0); mete(b, new THREE.SphereGeometry(0.0034, 18, 12), m, 0, -l - 2.6, 0); for (let i = 0; i < 3; i++) mete(b, new THREE.TorusGeometry(0.00295, 0.0006, 6, 24).rotateX(PI / 2), otro, 0, -l - 5.6 - i * 1.05, 0); b.position.x = x / 1000; return b; };
  g.add(borla(R, B, -2.6, 15), borla(B, R, 3.4, 24)); mete(g, new THREE.TorusGeometry(0.0026, 0.0009, 8, 22), R); return g;
}
/** Cencerro de chapa de latón, con su badajo. */
function cencerro(e) {
  const g = new THREE.Group(), P = [[0, 0], [5, -0.4], [8.4, -2.4], [9.6, -6], [10.2, -14], [11.6, -21], [13.4, -25], [13, -25.4], [10.6, -21], [9, -14], [8.4, -6], [0, -3]].map(([r, y]) => new THREE.Vector2((r * e) / 1000, (y * e) / 1000));
  const m = mat('bronce', { color: 0xa8763a, metalness: 1, roughness: 0.38, side: THREE.DoubleSide }); mete(g, new THREE.LatheGeometry(P, 40), m, 0, -5 * e, 0).scale.z = 0.86; mete(g, new THREE.TorusGeometry(0.0035 * e, 0.0011 * e, 8, 20), m, 0, -3 * e, 0); mete(g, new THREE.SphereGeometry(0.0034 * e, 14, 10), NEGRO(), 0, -29.5 * e, 0); mete(g, new THREE.CylinderGeometry(0.0007 * e, 0.0007 * e, 0.02 * e, 6), NEGRO(), 0, -19 * e, 0); for (const y of [-13, -24]) mete(g, new THREE.TorusGeometry((y < -20 ? 0.0112 : 0.0085) * e + 0.0006, 0.0005 * e, 6, 40).rotateX(PI / 2), m, 0, y * e - 2 * e, 0).scale.z = 0.86; return g;
}
/** Brújula de latón, colgada de su anilla. */
function brujula() {
  const g = new THREE.Group(), L = LATON(), d = new THREE.Group(); mete(g, new THREE.TorusGeometry(0.0034, 0.0007, 8, 26), L, 0, -3, 0); mete(g, new THREE.CylinderGeometry(0.0016, 0.0016, 0.004, 14), L, 0, -8, 0); d.position.y = -0.022; g.add(d);
  mete(d, una('brujulaC', () => new THREE.LatheGeometry([[0, -3.4], [11.4, -3.4], [12.6, -2.6], [13, 0], [12.6, 2.6], [11.8, 3.4], [10.9, 3.4], [10.7, 2], [0, 2]].map(([r, y]) => new THREE.Vector2(r / 1000, y / 1000)), 56).rotateX(PI / 2)), L);
  const e = mat('brujula', { roughness: 0.5, map: una('brujulaT', () => lienzo(256, 256, (x, w) => { x.fillStyle = '#efe9d8'; x.fillRect(0, 0, w, w); x.translate(w / 2, w / 2); x.strokeStyle = '#20262c'; for (let i = 0; i < 72; i++) { x.lineWidth = i % 6 ? 1.6 : 4; x.beginPath(); x.moveTo(0, -120); x.lineTo(0, i % 6 ? -110 : -102); x.stroke(); x.rotate(PI / 36); } x.fillStyle = '#20262c'; x.font = '800 44px "Sofia Sans Extra Condensed", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [t, a, b] of [['С', 0, -78], ['Ю', 0, 80], ['И', 80, 0], ['З', -80, 0]]) x.fillText(t, a, b); x.rotate(0.6); for (const [c, s] of [['#c8231d', -1], ['#20262c', 1]]) { x.fillStyle = c; x.beginPath(); x.moveTo(-11, 0); x.lineTo(0, s * 88); x.lineTo(11, 0); x.fill(); } })) });
  mete(d, new THREE.CircleGeometry(0.0107, 48), e, 0, 0, 2.15); mete(d, new THREE.SphereGeometry(0.0009, 12, 8), L, 0, 0, 2.4); return g;
}

/* ---------- qué lleva cada pintura ---------- */
export const ADORNOS = {
  /** Compensador con la forma del portal del bloque: sigue al cañón, no a la corredera. */
  bloque(a) {
    const g = new THREE.Group(), c = una('hormigon', () => lienzo(256, 256, (x) => { const r = azar(9); x.fillStyle = '#77746d'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 6000; i++) { const v = 70 + r() * 90; x.fillStyle = `rgba(${v},${v - 2},${v - 8},.35)`; x.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); } for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(40,36,30,.13)'; const a = r() * 256; x.fillRect(a, r() * 60, 3 + r() * 8, 60 + r() * 130); } })), H = mat('hormigon', { map: c, roughness: 0.92 }), uv = (q) => { const p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i)); u.setXY(i, (ax > 0.6 ? p.getZ(i) : p.getX(i)) * 30, (Math.abs(n.getY(i)) > 0.7 ? p.getZ(i) : p.getY(i)) * 30); } return q; };
    mete(g, uv(new RoundedBoxGeometry(0.0258, 0.0315, 0.0275, 3, 0.0011)), H, 0, 44, -160.5); mete(g, uv(new RoundedBoxGeometry(0.0272, 0.0022, 0.0295, 2, 0.0006)), H, 0, 60.2, -160.5); const lz = mat('ventana', { color: 0x1a0d04, emissive: 0xffa646, emissiveIntensity: 1.6, roughness: 0.5 });
    for (const s of [-1, 1]) for (const [z, w] of [[-166.6, 6.4], [-155.2, 6.4]]) { mete(g, new THREE.BoxGeometry(0.0006, 0.0096, w / 1000 + 0.0012), H, s * 13.05, 50.6, z); mete(g, new THREE.BoxGeometry(0.0006, 0.0084, w / 1000), NEGRO(), s * 13.25, 50.6, z); mete(g, new THREE.BoxGeometry(0.0006, 0.0072, w / 1000), lz, s * 13.05, 36, z); mete(g, new THREE.BoxGeometry(0.0009, 0.0074, 0.0004), H, s * 13.2, 36, z); }
    mete(g, new THREE.CylinderGeometry(0.0062, 0.0062, 0.0006, 36).rotateX(PI / 2), NEGRO(), 0, 52, -174.4); mete(g, new THREE.TorusGeometry(0.0066, 0.0009, 10, 40), ACERO(), 0, 52, -174.4); for (const z of [-168, -160, -152]) mete(g, new THREE.BoxGeometry(0.0112, 0.0006, 0.0034), NEGRO(), 0, 61.3, z); const z = a.boca.z; a.boca.z = -0.175; const f = fijo(a.partes.canon, g); return [{ quita: () => { a.boca.z = z; f.quita(); } }]; // el fogonazo sale por la boca del compensador
  },
  /** Canana de cuero en la culata, con cinco cartuchos. */
  boyana(a) {
    const g = new THREE.Group(), so = una('boyana', () => sonda(a.armazon, 'x', -1)), cu = mat('cuero', { map: una('cueroT', () => lienzo(512, 256, (x, w, h) => { const r = azar(31); x.fillStyle = '#5a3319'; x.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { x.fillStyle = r() < 0.5 ? 'rgba(30,14,6,.12)' : 'rgba(150,96,54,.1)'; x.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 2); } x.strokeStyle = '#d8bd86'; x.lineWidth = 3; x.setLineDash([11, 6]); x.strokeRect(12, 12, w - 24, h - 24); })), roughness: 0.62 });
    mete(g, una('boyanaG', () => lamina(so, -1, 206, 312, -52, 4, 1.8)), cu); const rojo = mat('cartucho', { color: 0x8d1a16, roughness: 0.42 });
    for (let i = 0; i < 5; i++) { const z = 219 + i * 20, b = so(z, -24) ?? -18, t = new THREE.Group(); t.position.copy(mm(b - 11.2, -24 - (z - 219) * 0.0, z)); g.add(t); mete(t, new THREE.CylinderGeometry(0.0089, 0.0089, 0.046, 26), rojo, 0, -4, 0); mete(t, new THREE.CylinderGeometry(0.0092, 0.0092, 0.0145, 28), LATON(), 0, 24, 0); mete(t, new THREE.CylinderGeometry(0.0102, 0.0102, 0.0016, 28), LATON(), 0, 31.8, 0); mete(t, new THREE.CylinderGeometry(0.0028, 0.0028, 0.0004, 16), ACERO(), 0, 32.7, 0); mete(t, new THREE.CylinderGeometry(0.0085, 0.0076, 0.0022, 26), rojo, 0, -28, 0).rotation.x = PI; for (const y of [8, -14]) mete(t, new THREE.CylinderGeometry(0.0103, 0.0103, 0.0125, 28, 1, false), cu, 0, y, 0); mete(t, new THREE.BoxGeometry(0.0105, 0.0125, 0.0196), cu, 6.4, 8, 0); mete(t, new THREE.BoxGeometry(0.0105, 0.0125, 0.0196), cu, 6.4, -14, 0); } return [fijo(a.armazon, g)];
  },
  kukeri(a) { const c = (e, l) => { const g = new THREE.Group(), n = mat('correa', { color: 0x3a2113, roughness: 0.8 }); g.add(cuerda(l, 1.1, n, n)); const b = cencerro(e); b.position.y = -l / 1000; g.add(b); return g; }; return [new Colgante(a.grupo, -5, -23, -556, c(1, 9), 32), new Colgante(a.grupo, 6, -23, -552, c(0.72, 22), 40)]; },
  /** Carámbanos por debajo de la culata, del punto de mira y del cañón. */
  escarcha(a) {
    const g = new THREE.Group(), so = una('escarcha', () => sonda(a.armazon, 'y', -1)), r = azar(5), H = (M.hielo ??= new THREE.MeshPhysicalMaterial({ color: 0xbfe0f5, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.62, envMapIntensity: 2.2, emissive: 0x16344d, emissiveIntensity: 0.35, depthWrite: false })), T = [];
    const pon = (z, l) => { const x = (r() - 0.5) * 9, y = so(z, x) ?? so(z, 0); if (y === null) return; const n = 9, P = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push(new THREE.Vector2(((1 - t) ** 0.8 * (0.9 + l * 0.085) * (1 + 0.16 * Math.sin(t * 17 + z)) + 0.05) / 1000, (-t * l) / 1000)); } const c = new THREE.LatheGeometry(P, 9); c.rotateZ((r() - 0.5) * 0.08); c.translate(x / 1000, (y + 1.6) / 1000, z / 1000); T.push(c); };
    const G = una('escarchaG', () => { for (let i = 0; i < 46; i++) pon(158 + r() * 184, 4 + r() ** 2.2 * 26); for (let i = 0; i < 9; i++) pon(-291 + r() * 16, 4 + r() * 15); for (let i = 0; i < 7; i++) pon(-322 + r() * 26, 3 + r() * 9); for (let i = 0; i < 5; i++) pon(-34 + r() * 30, 3 + r() * 6); return mergeGeometries(T); }); mete(g, G, H).castShadow = false; return [fijo(a.armazon, g)];
  },
  /** Rótulo de neón: el nombre del barrio en la culata y una línea a lo largo del cajón, por los dos lados. */
  neon(a) {
    const g = new THREE.Group(), tubo = (id, c, k) => (M[id] ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })), Az = tubo('neonA', 0x2fdcff, 2.6), Ro = tubo('neonR', 0xff2a68, 3), L = { Л: [[[0, 0], [1.4, 1.2], [2.6, 10], [7, 10], [7, 0]]], Ю: [[[0, 0], [0, 10]], [[0, 5], [2.6, 5]], [[6.2, 10], [3.6, 8.6], [2.6, 5], [3.6, 1.4], [6.2, 0], [8.8, 1.4], [9.8, 5], [8.8, 8.6], [6.2, 10]]], И: [[[0, 10], [0, 0], [6.4, 10], [6.4, 0]]], Н: [[[0, 0], [0, 10]], [[6.4, 0], [6.4, 10]], [[0, 5.4], [6.4, 5.4]]] }, W = { Л: 7, Ю: 9.8, И: 6.4, Н: 6.4 };
    for (const lado of [-1, 1]) {
      const so = una('neon' + lado, () => sonda(a.armazon, 'x', lado)), traza = (P, m, alza, r) => { const p = []; for (let i = 0; i < P.length - 1; i++) { const n = Math.max(2, Math.ceil(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) / 3)); for (let j = 0; j < n; j++) p.push([P[i][0] + ((P[i + 1][0] - P[i][0]) * j) / n, P[i][1] + ((P[i + 1][1] - P[i][1]) * j) / n]); } p.push(P.at(-1)); let X = p.map(([z, y]) => so(z, y)); const pe = X.reduce((q, x) => Math.max(q, x === null ? 0 : x * lado), 0); X = X.map((x) => Math.max(x === null ? 0 : x * lado, pe - 5)); for (let k = 0; k < 3; k++) X = X.map((x, i) => Math.max(x, ((X[i - 1] ?? x) + (X[i + 1] ?? x)) / 2)); mete(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.map(([z, y], i) => mm(lado * (X[i] + alza), y, z)), false, 'centripetal'), p.length * 3, r / 1000, 8), m).castShadow = false; for (const i of [0, p.length - 1]) { const c = mete(g, new THREE.CylinderGeometry((r * 1.35) / 1000, (r * 1.35) / 1000, 0.0042, 12).rotateZ(PI / 2), NEGRO()); c.position.copy(mm(lado * (X[i] + alza - 1), p[i][1], p[i][0])); } };
      const t = [...'ЛЮЛИН'], tot = t.reduce((s, c) => s + W[c], 0) + 4 * 3.4 - 2.4, e = 1.72; let x = 0; for (const [i, c] of t.entries()) { if (c === 'Л' && i) x -= 2.4; // la pata de la Л ya deja hueco
        for (const P of L[c]) traza(P.map(([u, v]) => { const q = (x + u - tot / 2) * e, z = 243 + (lado < 0 ? q : -q); return [z, -12 - (z - 243) * 0.2 + (v - 5) * e * 1.18]; }), Az, 2.6, 0.95); x += W[c] + 3.4; }
      traza([[-46, 18], [98, 18]], Ro, 2.4, 1.05);
    } return [fijo(a.armazon, g)];
  },
  kilim(a) { return [new Colgante(a.grupo, 0, 3, -473, martenitsa(), 34)]; },
  /** El número del portal, atornillado a la culata. */
  placa(a) {
    const g = new THREE.Group(), t = una('placaT', () => lienzo(768, 512, (x, w, h) => { x.fillStyle = '#eceae0'; x.fillRect(0, 0, w, h); x.strokeStyle = '#10387c'; x.lineWidth = 20; x.strokeRect(26, 26, w - 52, h - 52); x.fillStyle = '#10387c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 330px "Sofia Sans Extra Condensed", sans-serif'; x.fillText('329', w / 2, h * 0.43); x.font = '700 78px "Sofia Sans Extra Condensed", sans-serif'; x.fillText('ВХОД Б', w / 2, h * 0.82); const r = azar(3); for (const [a, b] of [[70, 70], [w - 70, 70], [70, h - 70], [w - 70, h - 70], [w * 0.3, h - 20]]) for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(${90 + r() * 40},${44 + r() * 20},20,${0.1 + r() * 0.25})`; x.beginPath(); x.ellipse(a + (r() - 0.5) * 50, b + (r() - 0.5) * 50 + i, 5 + r() * 14, 5 + r() * 20, r() * 3, 0, 7); x.fill(); } }));
    const P = new THREE.Group(); P.position.copy(mm(-21.4, -14, 288)); P.rotation.y = -0.03; g.add(P); // chapa recta: apoya en lo que más sobresale de la culata, y por delante del rebaje queda hueco, como cualquier chapa atornillada
    const canto = mat('placaC', { color: 0x9a978c, metalness: 0.7, roughness: 0.4 }), c = mat('placa', { map: t, roughness: 0.18 }); mete(P, una('placaG', () => new THREE.BoxGeometry(0.0012, 0.048, 0.072)), [canto, c, canto, canto, canto, canto]);
    for (const [z, y] of [[-32, 20], [32, 20], [-32, -20], [32, -20]]) { mete(P, new THREE.CylinderGeometry(0.0021, 0.0025, 0.0011, 20).rotateZ(PI / 2), ACERO(), -1.1, y, z); mete(P, new THREE.BoxGeometry(0.0004, 0.0006, 0.0036), NEGRO(), -1.6, y, z).rotation.x = z * 1.3 + y; } return [fijo(a.armazon, g)];
  },
  vitosha(a) { return [new Colgante(a.grupo, -31, 14, -294, brujula(), 26)]; },
  /** Teclado en la culata, por los dos lados: teclas sueltas, cada una con su letra. */
  pravets(a) {
    const g = new THREE.Group(), F = ['ЯВЕРТЪУИОП', 'АСДФГХЙКЛ⏎', 'ЗЬЦЖБНМ,.↑'], N = 10, t = una('teclasT', () => lienzo(1024, 384, (x, w, h) => { x.fillStyle = '#3a2d22'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 62px "Sofia Sans Extra Condensed", sans-serif'; F.forEach((f, j) => [...f].forEach((c, i) => { x.fillStyle = c === '⏎' ? '#7a201a' : i % 9 || c === 'Я' ? '#3f3226' : '#574636'; x.fillRect(i * 102.4, j * 128, 102.4, 128); x.fillStyle = '#ece4d0'; x.fillText(c, (i + 0.5) * 102.4, (j + 0.5) * 128 + 4); })); })), m = mat('teclas', { map: t, roughness: 0.5 });
    for (const lado of [-1, 1]) {
      const so = una('pravets' + lado, () => sonda(a.grupo, 'x', lado, /^Stock/)), T = una('pravetsG' + lado, () => { const l = []; for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const z = 193 + i * 11.6 + j * 2.2, y = 26.5 - j * 11, X = [[-4, -4], [4, -4], [-4, 4], [4, 4], [0, 0]].map(([p, q]) => so(z + p, y + q)); if (X.some((v) => v === null)) continue; const b = Math.max(...X.map((v) => v * lado)), hondo = b - Math.min(...X.map((v) => v * lado)); if (hondo > 8) continue; const alto = 3.4 + hondo, q = new RoundedBoxGeometry(alto / 1000, 0.0094, 0.0096, 3, 0.0011).toNonIndexed(), P = q.attributes.position, U = q.attributes.uv, col = lado < 0 ? i : N - 1 - i; for (let v = 0; v < P.count; v++) { const e = P.getX(v) * lado > 0 ? 0.84 : 1; P.setY(v, P.getY(v) * e); P.setZ(v, P.getZ(v) * e); const u = 0.5 + (lado < 0 ? P.getZ(v) : -P.getZ(v)) / 0.0104, w = 0.5 + P.getY(v) / 0.0104; U.setXY(v, (col + u) / N, 1 - (j + 1 - w) / 3); } q.computeVertexNormals(); q.translate((lado * (b + 2.6 - alto / 2)) / 1000, y / 1000, z / 1000); l.push(q); } return mergeGeometries(l); }); mete(g, T, m);
    } return [fijo(a.grupo, g)];
  },
};
