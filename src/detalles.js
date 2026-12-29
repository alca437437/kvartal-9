// Lo que da vida a la calle, sacado de los vídeos de referencia: escaleras metálicas de servicio, cables de bloque a bloque, escaparates tapiados, alambre de espino,
// puestos con sacos y tablones, el camión militar, barro con rodadas, montones de grava y ramas caídas. Lo monta barrio.js en dos veces: lo que ocupa sitio, antes que los
// coches; lo que cuelga o se cae de los árboles, al final. Lleva su propio azar para no cambiar lo demás.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, azar } from './taller.js';
import { piezas } from './carga.js';
import { barandilla, tubo, pinturas } from './bajos.js';
import { tablones, hoja } from './consultorio.js';

const V = THREE.Vector3, PI = Math.PI;
const dados = (T, k) => { const r = azar(1 + ((T.semilla * 6007 + k * 7717) % 2147480000)); for (let i = 0; i < 7; i++) r(); return { r, en: (a, b) => a + r() * (b - a), uno: (l) => l[Math.floor(r() * l.length)], sale: (p) => r() < p }; };

/** Rodadas de camión por los patios y los parques, con sus charcos. Se decide antes de hacer el suelo. */
export function barrizales(T) {
  const { en, sale } = dados(T, 1), l = []; for (const p of [...T.patios, ...T.manzanas.filter((m) => m.recreo || m.centro).map((m) => m.u)]) {
    const w = p.x1 - p.x0, d = p.z1 - p.z0; if (Math.min(w, d) < 8 || !sale(0.7)) continue; const enX = w > d, L = Math.min(enX ? w : d, 34) - 3, c = enX ? en(p.x0 + L / 2 + 1, p.x1 - L / 2 - 1) : en(p.z0 + L / 2 + 1, p.z1 - L / 2 - 1), f = en(0.3, 0.7), a = en(0.5, 1.4), fa = en(0, 6), pts = [];
    for (let i = 0; i <= 18; i++) { const t = (i / 18 - 0.5) * L, u = (enX ? p.z0 + d * f : p.x0 + w * f) + Math.sin(t * 0.17 + fa) * a; pts.push(enX ? [c + t, u] : [u, c + t]); } const ch = []; for (let i = 0; i < 5; i++) { const q = pts[Math.floor(en(2, 16))]; ch.push([q[0] + en(-1, 1), q[1] + en(-1, 1), en(0.45, 1.1), en(0.3, 0.6), en(0, 3)]); } l.push({ pts, ch }); }
  return l;
}
/** Las pinta en el plano de desgaste del suelo: por encima de 0,9, fuera del asfalto, el suelo hace charco. */
export function pintaBarro(g, l) {
  const linea = (p, w, a, dx = 0) => { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); p.forEach(([x, z], i) => { const q = p[Math.min(i + 1, p.length - 1)], r = p[Math.max(i - 1, 0)], k = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1; g[i ? 'lineTo' : 'moveTo'](x - ((q[1] - r[1]) / k) * dx, z + ((q[0] - r[0]) / k) * dx); }); g.stroke(); };
  for (const { pts, ch } of l) { linea(pts, 3.2, 0.34); for (const s of [-0.95, 0.95]) { linea(pts, 1.1, 0.4, s); linea(pts, 0.62, 1, s); } g.fillStyle = '#fff'; for (const [x, z, a, b, r] of ch) { g.beginPath(); g.ellipse(x, z, a, b, r, 0, 7); g.fill(); } }
}

/** El montón de grava viene con las normales tumbadas (ni luz ni nieve por arriba) y el saco, con la tela casi negra: se arreglan una vez, para todo el mapa. */
let listo; export const arregla = () => { if (listo) return; listo = true; for (const p of piezas('grava')) p.geo.computeVertexNormals(); for (const p of piezas('saco_uno')) p.mat.color.setRGB(5.2, 6.6, 7.6); };

// --- piezas ---------------------------------------------------------------------------------------------------------------------------------
let gEspino, gJaula; /** Un metro de alambre de espino en rollo, a lo largo de x y apoyado en y = 0. */
const espino = () => gEspino ??= (() => { const R = 0.2, n = 4, p = []; for (let i = 0; i <= n * 13; i++) { const a = (i / 13) * 2 * PI; p.push(new V(i / (n * 13) - 0.5, R + Math.sin(a) * R, Math.cos(a) * R)); } const l = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), n * 13, 0.0045, 3, false)]; for (let i = 3; i < p.length; i += 4) for (const g of [0.7, -0.7]) l.push(new THREE.BoxGeometry(0.05, 0.005, 0.005).rotateZ(g).rotateY(i).translate(p[i].x, p[i].y, p[i].z)); return mergeGeometries(l.map((g) => { const q = g.index ? g.toNonIndexed() : g; return q; })); })();
/** Rollo de espino entre dos puntos, a la altura y. */
export function rollo(o, x0, z0, x1, z1, y) { const l = Math.hypot(x1 - x0, z1 - z0), g = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(l)); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; o.lotes.mete('espino', espino(), o.mat.acero, M(x0 + (x1 - x0) * k, y, z0 + (z1 - z0) * k, g, [l / n, 1, 1]), false, { lejos: 34 }); } for (let i = 0, k = Math.max(1, Math.round(l / 3)); i <= k; i++) { const t = 0.02 + (i / k) * 0.96; o.caja(o.mat.acero, x0 + (x1 - x0) * t, y + 0.17, z0 + (z1 - z0) * t, 0.03, 0.42, 0.03, { giro: g }); } }
/** 90 cm de escala de gato con su jaula, pegada a una pared que mira a +z. */
const jaula = () => gJaula ??= (() => { const l = [], c = (r, h) => new THREE.CylinderGeometry(r, r, h, 6); for (const s of [-0.22, 0.22]) l.push(c(0.02, 0.9).translate(s, 0.45, 0.2)); for (let i = 0; i < 3; i++) l.push(c(0.012, 0.44).rotateZ(PI / 2).translate(0, 0.15 + i * 0.3, 0.2)); l.push(new THREE.TorusGeometry(0.36, 0.012, 5, 14, PI).rotateX(PI / 2).translate(0, 0.45, 0.24)); for (const a of [0.5, PI / 2, PI - 0.5]) l.push(c(0.009, 0.9).translate(Math.cos(a) * 0.36, 0.45, 0.24 + Math.sin(a) * 0.36)); for (const s of [-0.22, 0.22]) l.push(new THREE.BoxGeometry(0.03, 0.03, 0.22).translate(s, 0.45, 0.09)); return mergeGeometries(l.map((g) => g.toNonIndexed())); })();

/** Escalera metálica de servicio en un testero: dos tramos hasta una puerta del primer piso y, desde ahí, escala de gato a la azotea. xc = centro, s = hacia dónde queda la puerta. */
function escalera(o, f, xc, s) {
  const { mat, mundo, lotes } = o, { base, giro } = f, P = pinturas(o), B = P.colores[(f.tinta + 1) % P.colores.length], yD = f.zocalo + 2.736, N = 24, alza = yD / N, paso = 0.27, yM = yD / 2, A = [1.1, 1.92], D = [0.14, 0.96], X = (x) => xc + s * x;
  const caja = (m, x0, x1, y0, y1, z0, z1, op) => o.caja(m, (X(x0) + X(x1)) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, { base, esc: 1.4, ...op });
  const fis = (x0, x1, y0, y1, z0, z1, op) => { const q = new V((X(x0) + X(x1)) / 2, 0, (z0 + z1) / 2).applyMatrix4(base); mundo.caja(q.x, q.z, y0, y1, (x1 - x0) / 2, (z1 - z0) / 2, { giro, mat: 'metal', ...op }); }, R = { bala: false, reja: true };
  const xa = 1.5, xb = xa - paso * (N / 2 - 1), zanca = (x0, y0, x1, y1, z) => { const a = Math.atan2(y1 - y0, X(x1) - X(x0)), l = Math.hypot(x1 - x0, y1 - y0); const m = new THREE.Matrix4().makeTranslation((X(x0) + X(x1)) / 2, (y0 + y1) / 2 - 0.09, z).multiply(new THREE.Matrix4().makeRotationZ(a)); o.pon(B, new THREE.BoxGeometry(l + 0.1, 0.2, 0.014).applyMatrix4(m.premultiply(base))); };
  // peldaños de chapa plegada, cerrados por delante: ni se ve ni se dispara entre ellos
  for (const [k0, z, sg] of [[0, A, -1], [N / 2, D, 1]]) for (let i = 1; i < N / 2; i++) { const y = (k0 + i) * alza, x = sg < 0 ? [xa - i * paso, xa - (i - 1) * paso] : [xb + (i - 1) * paso, xb + i * paso]; caja(mat.acero, x[0], x[1], y - 0.025, y, z[0], z[1]); const xr = sg < 0 ? x[1] : x[0]; caja(mat.acero, xr - 0.006, xr + 0.006, y - alza, y - 0.025, z[0] + 0.004, z[1] - 0.004); fis(x[0], x[1], y - alza - 0.02, y, z[0], z[1]); }
  for (const [xr, y, z] of [[xb, yM, A], [xa, yD, D]]) caja(mat.acero, xr - 0.006, xr + 0.006, y - alza, y - 0.05, z[0] + 0.004, z[1] - 0.004);
  for (const z of [A[0] - 0.008, A[1] + 0.008]) zanca(xa, alza * 0.5, xb, yM, z); for (const z of [D[0] - 0.008, D[1] + 0.008]) zanca(xb, yM + alza * 0.5, xa, yD, z);
  // rellanos: chapa sobre un marco, con pies en el suelo y atados a la pared
  for (const [x0, x1, y] of [[xb - 1.08, xb, yM], [xa, xa + 1.1, yD]]) { caja(mat.acero, x0, x1, y - 0.05, y, 0.1, 1.94); for (const z of [0.13, 1.91]) caja(B, x0 + 0.01, x1 - 0.01, y - 0.2, y - 0.05, z - 0.025, z + 0.025); for (const x of [x0 + 0.04, x1 - 0.04]) { caja(B, x - 0.025, x + 0.025, y - 0.2, y - 0.05, 0.16, 1.88); caja(B, x - 0.035, x + 0.035, 0, y - 0.2, 1.86, 1.93); caja(B, x - 0.1, x + 0.1, 0.0, 0.14, 1.79, 2); fis(x - 0.05, x + 0.05, 0, y - 0.2, 1.84, 1.95, { marca: false }); caja(B, x - 0.05, x + 0.05, y - 0.22, y - 0.04, -0.06, 0.11); } fis(x0, x1, y - 0.2, y, 0, 1.96); }
  const baranda = (a, b, op) => barandilla(o, B, [X(a[0]), a[1], a[2]], [X(b[0]), b[1], b[2]], base, op), sube = (x0, y0, x1, y1, z) => { baranda([x0, y0, z], [x1, y1, z], { montantes: 3 }); for (let i = 0; i < 4; i++) { const a = x0 + ((x1 - x0) * i) / 4, b = x0 + ((x1 - x0) * (i + 1)) / 4, h = y0 + ((y1 - y0) * (i + 1)) / 4; fis(Math.min(a, b), Math.max(a, b), Math.max(0, h - 0.6), h + 0.95, z - 0.02, z + 0.02, R); } };
  sube(xa - 0.08, alza, xb, yM, A[1] - 0.03); sube(xa - 0.08, alza, xb + 0.06, yM, A[0] + 0.03); sube(xb - 0.0, yM + 0.02, xa, yD, D[1] - 0.03);
  const L = xb - 1.05, T1 = xa + 1.07; baranda([xb, yM, 1.89], [L, yM, 1.89], { montantes: 1 }); baranda([L, yM, 1.89], [L, yM, 0.16], { montantes: 1 }); baranda([xa + 0.03, yD, 1.89], [T1, yD, 1.89], { montantes: 1 }); baranda([T1, yD, 1.89], [T1, yD, 0.16], { montantes: 1 }); baranda([xa + 0.03, yD, 1.89], [xa + 0.03, yD, 1.0], { montantes: 1 });
  fis(xb - 1.08, xb, yM, yM + 0.95, 1.87, 1.91, R); fis(L - 0.02, L + 0.02, yM, yM + 0.95, 0.1, 1.9, R); fis(xa, T1, yD, yD + 0.95, 1.87, 1.91, R); fis(T1 - 0.02, T1 + 0.02, yD, yD + 0.95, 0.1, 1.9, R); fis(xa + 0.01, xa + 0.05, yD, yD + 0.95, 1.0, 1.9, R);
  // la puerta, cerrada con candado, y la escala que sigue hasta arriba
  const xp = xa + 0.56; caja(mat.porton, xp - 0.43, xp + 0.43, yD, yD + 2.02, -0.06, 0.018); for (const [a, b, c, d] of [[-0.5, -0.43, 0, 2.09], [0.43, 0.5, 0, 2.09], [-0.43, 0.43, 2.02, 2.09]]) caja(B, xp + a, xp + b, yD + c, yD + d, -0.06, 0.03); caja(mat.acero, xp - 0.36, xp - 0.2, yD + 1.0, yD + 1.05, 0, 0.05); caja(mat.negro, xp - 0.31, xp - 0.25, yD + 0.9, yD + 0.99, 0.01, 0.045); for (const y of [0.35, 1.0, 1.65]) caja(mat.porton, xp - 0.4, xp + 0.4, yD + y - 0.02, yD + y + 0.02, 0, 0.03);
  for (let y = yD + 2.35; y < f.alto + 0.6; y += 0.9) lotes.mete('jaula', jaula(), B, base.clone().multiply(M(X(xp), y, 0)), false, { lejos: 120 });
  return { alto: yD, rellano: [X(xp), 0.62], via: [[xa + 0.9, 1.5], [xb - 0.5, 1.5], [xb - 0.5, 0.55], [xa + 0.35, 0.55]].map(([x, z]) => { const p = new V(X(x), 0, z).applyMatrix4(base); return [p.x, p.z]; }) };
}

/** Puesto: parapeto de sacos en U, cubierta de tablones sobre cuatro pies y una caja dentro. Mira a +z de su giro. */
export function puesto(o, x, z, g, { en, r, sale }) {
  const { mat, lotes, mundo } = o, y0 = o.piso(x, z) - 0.02, base = M(x, y0, z, g), H = 6, saco = (lx, h, lz, gi) => lotes.modelo('saco_uno', null, base.clone().multiply(M(lx + en(-0.015, 0.015), h * 0.158, lz + en(-0.02, 0.02), gi + en(-0.07, 0.07), [en(0.96, 1.03), en(0.95, 1.05), 1])), { nieve: h === H - 1 ? 0.7 : 0.25 }, { lejos: 110 });
  for (let h = 0; h < H; h++) { const d = (h % 2) * 0.28; for (let i = 0; i < 4; i++) if (!(h === H - 1 && (i === 1 || i === 2))) saco(-0.98 + i * 0.56 + d, h, 0.9, 0); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) if (h < H - (i === 2 ? 2 : 0)) saco(s * 1.28, h, 0.62 - i * 0.56 + (s > 0 ? d : -d) * 0.5, PI / 2); }
  const c = 0.158; o.solidos(x, z, g, [[-1.45, -0.42, 0, c * H, 0.72, 1.08, 'nieve', false], [0.42, 1.45, 0, c * H, 0.72, 1.08, 'nieve', false], [-0.42, 0.42, 0, c * (H - 1), 0.72, 1.08, 'nieve', false], [-1.46, -1.1, 0, c * H, -0.35, 0.9, 'nieve', false], [1.1, 1.46, 0, c * H, -0.35, 0.9, 'nieve', false], [-1.46, -1.1, 0, c * (H - 2), -0.8, -0.35, 'nieve', false], [1.1, 1.46, 0, c * (H - 2), -0.8, -0.35, 'nieve', false]], y0);
  // cubierta: pies, dos largueros y tablones encima, con caída hacia atrás
  const pie = (a, b, h) => o.caja(mat.tablas, a, h / 2, b, 0.09, h, 0.09, { base, esc: 1.2 }), hf = 2.12, hb = 1.94; for (const s of [-1.55, 1.55]) { pie(s, 1.0, hf); pie(s, -0.95, hb); const m = base.clone().multiply(new THREE.Matrix4().makeTranslation(s, (hf + hb) / 2 + 0.045, 0.025)).multiply(new THREE.Matrix4().makeRotationX(-Math.atan2(hf - hb, 1.95))); o.pon(mat.tablas, new THREE.BoxGeometry(0.07, 0.09, 2.3).applyMatrix4(m)); }
  o.solidos(x, z, g, [-1.55, 1.55].flatMap((s) => [[s - 0.05, s + 0.05, 0, hf, 0.95, 1.05, 'madera'], [s - 0.05, s + 0.05, 0, hb, -1, -0.9, 'madera']]), y0); const an = Math.atan2(hf - hb, 1.95);
  for (let i = 0; i < 11; i++) { if (i === 7 && sale(0.6)) continue; const lz = -1.08 + i * 0.215, m = base.clone().multiply(new THREE.Matrix4().makeTranslation(en(-0.06, 0.06), hb + 0.105 + (lz + 0.95) * Math.tan(an) + (i % 2) * 0.004, lz)).multiply(new THREE.Matrix4().makeRotationX(-an)).multiply(new THREE.Matrix4().makeRotationY(en(-0.02, 0.02))), G = new THREE.BoxGeometry(3.45 + en(-0.1, 0.12), 0.026, 0.2), u = G.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 2 + i * 0.37, u.getY(k) * 0.12 + i * 0.19); o.pon(mat.tablas, G.applyMatrix4(m)); }
  o.solidos(x, z, g, [[-1.72, 1.72, hb + 0.02, hf + 0.14, -1.15, 1.2, 'madera']], y0);
  { const [a, b] = o.local(x, z, g, -0.72, 0.28); o.bote('wooden_military_crate', null, a, b, g + en(-0.12, 0.12), 'Munición del puesto', 'militar', { y: y0 + 0.02 }); } lotes.modelo('tablas_b', null, base.clone().multiply(M(1.66, 0, -0.1, PI / 2)).multiply(new THREE.Matrix4().makeRotationX(0.13)), { nieve: 0.4 }, { lejos: 70 });
}

/** Escaparate tapiado: marco, cristal negro y tablones clavados. zf = cara del muro, s = hacia dónde mira. */
export function tapiado(o, x, zf, s, r) {
  const base = M(x, 0, zf, s > 0 ? 0 : PI), { mat } = o, w = 2.3, y0 = 0.62, y1 = 2.5, c = (m, a, b, u, v, k) => o.caja(m, (a + b) / 2, (u + v) / 2, k / 2, b - a, v - u, k, { base }); c(mat.cristal, -w / 2, w / 2, y0, y1, 0.02);
  for (const a of [-w / 2, -0.03, w / 2 - 0.06]) c(mat.acero, a, a + 0.06, y0, y1, 0.06); for (const v of [y0, y1 - 0.06]) c(mat.acero, -w / 2, w / 2, v, v + 0.06, 0.062); c(mat.hormigon, -w / 2 - 0.08, w / 2 + 0.08, y0 - 0.09, y0, 0.16);
  tablones(o, base, 0, y0 + 0.08, y1 - 0.02, 0.062, w - 0.1, r, 7); if (r() < 0.6) hoja(o, base.clone().multiply(M(w / 2 + 0.28, 0, 0.004)), 0, 1.62, r() < 0.5 ? 1 : 3, (r() - 0.5) * 0.15, 0.24);
}

// --- colocación -----------------------------------------------------------------------------------------------------------------------------
/** Primera vuelta: lo que ocupa sitio. */
export function detalles(o, T, { frentes, cabe, libre, reserva, lejosDe, valla }) {
  arregla(); const { mundo, lotes } = o, D = dados(T, 2), { en, uno, sale } = D, cuenta = { escaleras: 0, puestos: 0, camiones: 0, montones: 0, subidas: [], sitios: [] };
  const busca = (n, f, hx, hz, calle = false) => { for (let i = 0; i < n; i++) { const p = f(); if (p && cabe(p[0], p[1], p[2], hx, hz, calle)) return p; } return null; }, zona = (q) => () => [en(q.x0 + 1, q.x1 - 1), en(q.z0 + 1, q.z1 - 1), en(0, 6.28)];
  // escaleras de servicio en los testeros ciegos
  for (const f of frentes) { if (f.viva || f.kit !== 'a' || f.L < 11 || f.alto < 12 || cuenta.escaleras > 3 || !sale(0.62)) continue; for (const s of sale(0.5) ? [1, -1] : [-1, 1]) { const xc = s * (f.L / 2 - 3.2), en3 = (x, z) => { const p = new V(x, 0, z).applyMatrix4(f.base); return [p.x, p.z]; }, [a, b] = en3(xc, 1.75); if (!cabe(a, b, f.giro, 2.9, 0.95) || ![-2.6, 0, 2.6].every((k) => libre(...en3(xc + k, 3.6), 0.6)) || !libre(...en3(xc + s * 2.6, 2.2), 0.6)) continue;
    const e = escalera(o, f, xc, s), [bx, bz] = en3(e.rellano[0] + s * 0.05, 0.42); if (sale(0.6)) o.bote(...uno([['petate', null], ['caja_metal', null], ['cardboard_box_01', null]]), bx, bz, f.giro + en(-0.3, 0.3), 'Trastos del rellano', uno(['petate', 'garaje', 'militar']), { y: e.alto, solido: false }); for (const k of [-2.2, 0, 2.2]) reserva.push([...en3(xc + k, 1.3), 1.5]); cuenta.escaleras++; cuenta.subidas.push({ via: e.via, alto: e.alto, giro: f.giro }); break; } }
  // el camión militar: en una explanada, en un patio o arrimado a la acera
  const grandes = T.calles.filter((c) => !c.pasaje), enCalle = (c, t, d) => (c.eje === 'z' ? [c.x + d, t, 0] : [t, c.z + d, PI / 2]), expl = T.manzanas.filter((m) => m.explanada).map((m) => ({ x0: m.explanada[0], z0: m.explanada[1], x1: m.explanada[2], z1: m.explanada[3] }));
  { const p = (expl.length && busca(50, zona(uno(expl)), 1.75, 4.1, true)) || busca(120, () => { const c = uno(grandes), s = uno([-1, 1]); if (c.w < 6) return null; const q = enCalle(c, en(c.a + 14, c.b - 14), s * (c.w / 2 - 1.6)); if (c.cortes.some((k) => Math.abs(k - (c.eje === 'z' ? q[1] : q[0])) < 11) || !lejosDe(q[0], q[1], 22)) return null; q[2] += (s > 0 ? 0 : PI) + en(-0.05, 0.05); return q; }, 1.6, 3.95, true) || busca(60, zona(uno(T.patios)), 1.75, 4.1);
    if (p) { const [x, z, g] = p; lotes.modelo('ural', null, M(x, o.piso(x, z) - 0.02, z, g), { nieve: 0.9 }, { lejos: 190 }); o.solidos(x, z, g, [[-1.28, 1.28, 0, 3.12, -3.65, 0.85, 'metal'], [-1.15, 1.15, 0, 2.5, 0.85, 2.1, 'metal'], [-1.15, 1.15, 0, 1.75, 2.1, 3.65, 'metal']]); for (const [a, n] of [[-0.75, 'Caja del camión militar'], [0.6, 'Carga del camión militar']]) { const [bx, bz] = o.local(x, z, g, a, -4.25); if (libre(bx, bz, 0.35)) o.bote('wooden_military_crate', null, bx, bz, g + en(-0.4, 0.4), n, 'militar', { y: o.piso(bx, bz) }); } reserva.push([...o.local(x, z, g, 0, -4.6), 1.4]); cuenta.camiones++; cuenta.sitios.push(['camion', ...p]); } }
  // puestos con sacos y tablones, con un trozo de valla de espino al lado
  const sitios = [...T.patios, ...expl, ...T.manzanas.filter((m) => m.recreo || m.centro || m.aparcamiento).map((m) => m.u)].filter((q) => Math.min(q.x1 - q.x0, q.z1 - q.z0) > 7); for (let k = 0; k < 12 && cuenta.puestos < 4 && sitios.length; k++) { const p = busca(14, zona(uno(sitios)), 2, 1.6, true); if (!p || !lejosDe(p[0], p[1], 20)) continue; puesto(o, ...p, D); reserva.push([p[0], p[1], 1.6], [...o.local(...p, 0, -1.9), 1.3]); cuenta.puestos++; cuenta.sitios.push(['puesto', ...p]);
    for (const s of [-1, 1]) { const l = 2.7, [a, b] = o.local(...p, s * (1.95 + l / 2), 1.0); if (!cabe(a, b, p[2], l / 2, 0.3, true) || ![-1, 0, 1].every((i) => { const [u, v] = o.local(...p, s * (1.95 + l / 2) + i * 1.3, 2.1); return libre(u, v, 0.5); })) continue; const q0 = o.local(...p, s * 1.9, 1.0), q1 = o.local(...p, s * (1.9 + l), 1.0); valla(...q0, ...q1, 1.9); rollo(o, ...q0, ...q1, 1.86); break; } }
  // montones de grava y de tierra que dejó una zanja sin acabar
  for (const q of [...T.patios, ...expl, ...T.manzanas.filter((m) => m.recreo || m.centro).map((m) => m.u)]) { if (!sale(0.55)) continue; const id = sale(0.5) ? 'grava' : 'tierra_nieve', e = id === 'grava' ? en(0.7, 0.95) : en(1, 1.3), s = piezas(id).medidas, p = busca(12, zona(q), (s.x * e) / 2, (s.z * e) / 2, true); if (!p) continue; const [x, z, g] = p, y = o.piso(x, z) - 0.05; lotes.modelo(id, null, M(x, y, z, g, e), id === 'grava' ? { nieve: 0.85, ralo: 0.22 } : { nieve: 0.4 }, { lejos: 110 }); const X = (s.x * e) / 2, Z = (s.z * e) / 2, H = s.y * e; o.solidos(x, z, g, [[-X * 0.78, X * 0.78, 0, H * 0.36, -Z * 0.78, Z * 0.78, 'nieve'], [-X * 0.5, X * 0.5, 0, H * 0.68, -Z * 0.5, Z * 0.5, 'nieve'], [-X * 0.22, X * 0.22, 0, H * 0.92, -Z * 0.25, Z * 0.25, 'nieve']], y); cuenta.montones++; }
  return cuenta;
}

/** Segunda vuelta, con los árboles ya puestos: ramas caídas y cables de fachada a fachada. */
export function colgados(o, T, { frentes, arboles, libre }) {
  const { lotes, mundo, mat } = o, { en, uno, sale } = dados(T, 3), cuenta = { cables: 0, ramas: 0, vanos: [] };
  for (const [x, z] of arboles) { if (x < T.X0 || x > T.X1 || z < T.Z0 || z > T.Z1) continue; if (sale(0.3)) { const a = en(0, 6.28), d = en(0.7, 2.2), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (libre(px, pz, 0.5)) { lotes.modelo(uno(['rama_a', 'rama_b', 'rama_b']), null, M(px, o.piso(px, pz) + 0.01, pz, en(0, 6.28), en(0.8, 1.15)), { nieve: 0.6 }, { lejos: 40, sombra: false }); cuenta.ramas++; } }
    if (sale(0.035)) { const g = en(0, 6.28), px = x + Math.sin(g) * 3.1, pz = z + Math.cos(g) * 3.1; if ([-2, -1, 0, 1, 2].every((k) => libre(px + Math.sin(g) * k, pz + Math.cos(g) * k, 0.5))) { const y = o.piso(px, pz) - 0.02; lotes.modelo('tronco', null, M(px, y, pz, g), { nieve: 0.7 }, { lejos: 80 }); mundo.caja(px, pz, y, y + 0.4, 0.14, 2.3, { giro: g, mat: 'madera', marca: false }); cuenta.ramas++; } } }
  // cables: de una junta de la fachada a la del bloque de enfrente, si no hay nada en medio
  const q = new V(), d = new V(), cable = (a, b, cae, rad) => { const p = []; for (let i = 0; i <= 14; i++) { const t = i / 14, v = a.clone().lerp(b, t); v.y -= cae * 4 * t * (1 - t); p.push(v); } o.pon(mat.negro, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 14, rad, 4, false)); };
  const vivos = frentes.filter((f) => f.viva && f.juntas?.length), usados = []; for (const f of vivos) for (let k = 0; k < 4; k++) {
    const x = uno(f.juntas), y = f.zocalo + 2.74 * uno([1, 2, 2, 3]) + 2.45; if (y > f.alto - 1.5) continue; const a = new V(x, y, 0.16).applyMatrix4(f.base); if (usados.some((u) => u.distanceTo(a) < 9)) continue; let mejor = null; d.set(0, 0, 1).transformDirection(f.base);
    for (const g of vivos) { if (g === f) continue; const n = new V(0, 0, 1).transformDirection(g.base); if (n.dot(d) > -0.7 || y > g.alto - 1.5) continue; for (const xg of g.juntas) { q.set(xg, y, 0.16).applyMatrix4(g.base); const l = q.distanceTo(a), rec = q.clone().sub(a).normalize().dot(d); if (l < 8 || l > 36 || rec < 0.9 || (mejor && mejor.l < l)) continue; if (!mundo.libre({ x: a.x + d.x * 0.4, y, z: a.z + d.z * 0.4 }, { x: q.x + n.x * 0.4, y, z: q.z + n.z * 0.4 })) continue; mejor = { b: q.clone(), l, g, xg }; } }
    if (!mejor) continue; usados.push(a, mejor.b); const n = 2 + Math.floor(en(0, 3)); for (const [h, hx] of [[f, x], [mejor.g, mejor.xg]]) { o.caja(mat.acero, hx, y, 0.09, 0.05, 0.05, 0.2, { base: h.base }); o.caja(mat.acero, hx, y, 0.012, 0.12, 0.3, 0.02, { base: h.base }); o.caja(mat.negro, hx, y - 0.34, 0.06, 0.17, 0.22, 0.1, { base: h.base }); }
    for (let i = 0; i < n; i++) { const e = (i - (n - 1) / 2) * 0.035; cable(a.clone().setY(y + 0.03 + e), mejor.b.clone().setY(y + 0.03 - e * 0.5), mejor.l * en(0.018, 0.045), en(0.012, 0.02)); } cuenta.cables++; cuenta.vanos.push([a.toArray(), mejor.b.toArray()]); }
  return cuenta;
}
