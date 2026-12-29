// Objetos del sótano para los que no había modelo libre: la manta, el haz de tablones y la caja de tornillos. En metros, apoyados en y=0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = THREE.Vector3, azar = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const lienzo = (w, h, f, color = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const cache = {}, una = (k, f) => (cache[k] ??= f());

/** Lana de los Ródope: cuadros rojos, negros y crudos con el pelo cardado. */
export const lana = (tono = 0) => una('lana' + tono, () => {
  const r = azar(77 + tono), C = [['#7d1f1c', '#1d1a1a', '#b9a98c'], ['#6d5a3e', '#33291f', '#a8987a'], ['#3b4a3a', '#20261f', '#8f8a6c']][tono]; const pelo = (g, w, h, a) => { for (let i = 0; i < 26000; i++) { const x = r() * w, y = r() * h, q = r(); g.strokeStyle = q < 0.5 ? `rgba(0,0,0,${a * r()})` : `rgba(255,240,220,${a * 0.6 * r()})`; g.lineWidth = 0.6 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 7, y + (r() - 0.5) * 11); g.stroke(); } };
  const map = lienzo(512, 512, (g, w, h) => { g.fillStyle = C[0]; g.fillRect(0, 0, w, h); g.fillStyle = C[1]; g.globalAlpha = 0.82; for (const [a, b] of [[40, 86], [300, 86]]) { g.fillRect(a, 0, b, h); g.fillRect(0, a, w, b); } g.globalAlpha = 0.85; g.fillStyle = C[2]; for (const a of [160, 420]) { g.fillRect(a, 0, 15, h); g.fillRect(0, a, w, 15); } g.globalAlpha = 1; pelo(g, w, h, 0.34); });
  const b = lienzo(512, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); pelo(g, w, h, 0.9); }, false); return new THREE.MeshStandardMaterial({ map, bumpMap: b, bumpScale: 5, roughness: 1 });
});
/** Una manta doblada en capas: se dibuja de perfil, como un muelle aplastado, y se extruye. */
export function manta(w = 0.42, d = 0.3, capas = 4, g = 0.02, tono = 0) {
  const pts = [], n = 10, R = g * 0.62; for (let i = 0; i < capas; i++) { const y = g / 2 + i * g * 1.24, s = i % 2 ? -1 : 1, hx = d / 2 - R - (i % 3) * 0.004; for (let k = 0; k <= n; k++) { const x = (-hx + (2 * hx * k) / n) * s; pts.push([x, y + Math.sin(k * 1.7 + i * 2.1) * 0.0018]); } if (i < capas - 1) for (let k = 1; k < 7; k++) { const a = (k / 7) * Math.PI; pts.push([s * (hx + Math.sin(a) * R), y + R - Math.cos(a) * R]); } }
  const cu = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new V(x, y, 0)), false, 'centripetal'), N = capas * 26, P = [], U = [], I = [], L = cu.getLength(), f = 0.47, r = azar(31), on = Array.from({ length: 5 }, () => r() * 6);
  // sección ovalada: canto redondo a los lados, para que no parezca cartón
  const sec = []; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); sec.push([Math.sign(c) * Math.abs(c) ** 0.28 * (w / 2), Math.sign(q) * Math.abs(q) ** 0.75 * f * g]); }
  for (let i = 0; i <= N; i++) { const t = i / N, p = cu.getPointAt(t), T = cu.getTangentAt(t); for (let k = 0; k <= 16; k++) { const [z, e] = sec[k % 16], o = Math.sin(z * 19 + t * 9 + on[k % 5]) * 0.0016; P.push(p.x - T.y * (e + o), Math.max(0, p.y + T.x * (e + o)), z * (1 + Math.sin(t * 40) * 0.006)); U.push(t * L * 2.2, z * 2.2); } }
  for (let i = 0; i < N; i++) for (let k = 0; k < 16; k++) { const a = i * 17 + k, b = a + 17; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); ge.setIndex(I); ge.computeVertexNormals(); const m = lana(tono).clone(); m.side = THREE.DoubleSide; return new THREE.Mesh(ge, m);
}

const veta = () => una('veta', () => { const r = azar(911), dib = (g, w, h, c) => { for (let i = 0; i < 260; i++) { const y = r() * h, a = 1 + r() * 5, f = r() * 6; g.strokeStyle = c(r()); g.lineWidth = 0.5 + r() * 2; g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.006 + f) * a); g.stroke(); } };
  const map = lienzo(1024, 256, (g, w, h) => { g.fillStyle = '#a98a62'; g.fillRect(0, 0, w, h); dib(g, w, h, (q) => (q < 0.6 ? `rgba(74,48,24,${q * 0.5})` : `rgba(226,200,156,${(q - 0.5) * 0.5})`)); for (let i = 0; i < 6; i++) { const x = r() * w, y = r() * h; for (let k = 9; k > 0; k--) { g.fillStyle = k % 2 ? 'rgba(58,34,16,.4)' : 'rgba(120,84,48,.35)'; g.beginPath(); g.ellipse(x, y, k * 2.6, k * 1.4, 0, 0, 7); g.fill(); } } for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,30,22,${r() * 0.16})`; g.fillRect(r() * w, r() * h, 20 + r() * 90, 3 + r() * 16); } });
  const b = lienzo(1024, 256, (g, w, h) => { g.fillStyle = '#888'; g.fillRect(0, 0, w, h); dib(g, w, h, (q) => `rgba(0,0,0,${q * 0.6})`); }, false); return { map, b }; });
export const madera = (color = 0xffffff) => una('madera' + color, () => new THREE.MeshStandardMaterial({ map: veta().map, bumpMap: veta().b, bumpScale: 2.5, roughness: 0.86, color }));
/** Una tabla con la veta a lo largo de su lado mayor y los cantos matados. */
export function tabla(w, h, d, dado = Math.random()) {
  const c = Math.min(w, h, d) * 0.09, s = new THREE.Shape(), a = [w, h, d], eje = a.indexOf(Math.max(...a)), [p, q] = (eje === 0 ? [2, 1] : eje === 1 ? [0, 2] : [0, 1]).map((k) => a[k] / 2 - c); s.moveTo(-p, -q); s.lineTo(p, -q); s.lineTo(p, q); s.lineTo(-p, q); s.closePath();
  const ge = new THREE.ExtrudeGeometry(s, { depth: a[eje] - 2 * c, bevelEnabled: true, bevelSize: c, bevelThickness: c, bevelSegments: 1 }); ge.translate(0, 0, -(a[eje] - 2 * c) / 2); const P = ge.attributes.position, U = ge.attributes.uv, N = ge.attributes.normal;
  for (let i = 0; i < P.count; i++) { const cara = Math.abs(N.getX(i)) > 0.7 ? P.getY(i) : P.getX(i); if (Math.abs(N.getZ(i)) > 0.9) U.setXY(i, dado + P.getX(i) * 0.12, dado * 3 + P.getY(i) * 3); else U.setXY(i, dado + P.getZ(i) * 0.75, dado * 3.7 + cara * 2.4); }
  if (eje === 0) ge.rotateY(Math.PI / 2); else if (eje === 1) ge.rotateX(-Math.PI / 2); return ge;
}
export function tablones(n = 5, largo = 0.86) {
  const g = new THREE.Group(), r = azar(53), l = []; let y = 0; for (let f = 0; f < Math.ceil(n / 2); f++) { const h = 0.021; for (let k = 0; k < (f === Math.ceil(n / 2) - 1 && n % 2 ? 1 : 2); k++) { const ge = tabla(largo * (0.94 + r() * 0.1), h, 0.092 + r() * 0.01, r()); ge.rotateY((r() - 0.5) * 0.03); ge.translate((r() - 0.5) * 0.03, y + h / 2, n % 2 && f === Math.ceil(n / 2) - 1 ? 0.012 : (k ? 1 : -1) * 0.0515); l.push(ge); } y += h + 0.0006; }
  g.add(new THREE.Mesh(mergeGeometries(l), madera())); const cu = una('cuerda', () => new THREE.MeshStandardMaterial({ color: 0x9c8a63, roughness: 1, bumpMap: lienzo(64, 64, (x) => { x.fillStyle = '#777'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#ddd'; x.lineWidth = 9; for (let i = -64; i < 128; i += 21) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 40, 64); x.stroke(); } }, false), bumpScale: 4 }));
  const alto = y, medio = 0.1015; for (const x of [-largo * 0.3, largo * 0.29]) for (const q of [0, 0.007]) { const e = 0.0032, sup = n % 2 ? 0.06 : medio, p = [[-medio, 0], [medio, 0], [medio, alto - (n % 2 ? 0.021 : 0)], [sup, alto], [-sup + 0.02, alto], [-medio, alto - (n % 2 ? 0.021 : 0)]].map(([a, b]) => new V(x + q + a * 0.02, b + Math.sign(b - alto / 2) * e * 0.6 + (b ? 0 : e), a + Math.sign(a) * e * 0.6)); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, true, 'catmullrom', 0.12), 60, e, 6, true), cu)); }
  return g;
}

const acero = () => una('acero', () => new THREE.MeshStandardMaterial({ color: 0xb59a5a, roughness: 0.34, metalness: 0.9 }));
let gTornillo = null; const tornillo = () => { if (gTornillo) return gTornillo; const p = [[0, 0], [0.0004, 0.002]]; for (let y = 0.005; y < 0.025; y += 0.0024) p.push([0.0014, y], [0.0021, y + 0.0012]); p.push([0.0015, 0.027], [0.0016, 0.031], [0.0038, 0.0345], [0.0038, 0.0352], [0.0014, 0.0352], [0.0009, 0.0338], [0, 0.0338]); return (gTornillo = new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 9)); };
/** Una cajita de cartón abierta, llena hasta arriba. */
export function tornillos() {
  const g = new THREE.Group(), W = 0.1, D = 0.068, H = 0.042, e = 0.0014, r = azar(19), cart = una('carton', () => { const p = (x, w, h, t) => { x.fillStyle = '#b08a55'; x.fillRect(0, 0, w, h); if (t) { x.fillStyle = '#e8e2cf'; x.fillRect(0, h * 0.16, w, h * 0.68); x.fillStyle = '#1f4d8a'; x.fillRect(0, h * 0.16, w, h * 0.13); x.fillStyle = '#20262c'; x.textAlign = 'center'; x.font = `700 ${h * 0.27}px Bahnschrift, Arial`; x.fillText('ВИНТОВЕ', w / 2, h * 0.57); x.font = `600 ${h * 0.15}px Bahnschrift, Arial`; x.fillText('4 × 35 мм, 200 бр.', w / 2, h * 0.77); } for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(60,36,14,${r() * 0.12})`; x.fillRect(r() * w, r() * h, 1 + r() * 12, 1 + r() * 2); } }; return [0, 1].map((t) => new THREE.MeshStandardMaterial({ map: lienzo(512, 220, (x, w, h) => p(x, w, h, t)), roughness: 0.92, side: THREE.DoubleSide })); });
  const c = (w, h, d, x, y, z, m, rx = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.rotation.x = rx; g.add(q); return q; }; c(W, e, D, 0, e / 2, 0, cart[0]); for (const s of [-1, 1]) { c(W, H, e, 0, H / 2, s * (D / 2), cart[1]); c(e, H, D, s * (W / 2), H / 2, 0, cart[0]); } c(W, 0.03, e, 0, H + 0.0105, -D / 2 - 0.0095, cart[0], -0.72); // la solapa, abierta hacia atrás
  const l = [], q = new THREE.Quaternion(); c(W - 0.004, H * 0.6, D - 0.004, 0, H * 0.3, 0, una('fondo', () => new THREE.MeshStandardMaterial({ color: 0x2b2416, roughness: 0.8, metalness: 0.4 }))); for (let i = 0; i < 44; i++) { const ge = tornillo().clone(), a = r() * 6.28; ge.translate(0, -0.0175, 0); q.setFromEuler(new THREE.Euler(Math.PI / 2 + (r() - 0.5) * 0.4, a, 0, 'YXZ')); ge.applyQuaternion(q); const kx = W / 2 - 0.003 - Math.abs(Math.sin(a)) * 0.018, kz = D / 2 - 0.003 - Math.abs(Math.cos(a)) * 0.018; ge.translate((r() * 2 - 1) * kx, H * 0.63 + (i / 44) * 0.0115, (r() * 2 - 1) * kz); l.push(ge); } g.add(new THREE.Mesh(mergeGeometries(l), acero())); return g;
}
export const HECHOS = { manta: () => manta(), tablones: () => tablones(), tornillos: () => tornillos() };
