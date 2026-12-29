// Coches con el maletero abierto: se recorta el portón de la malla del modelo, se gira sobre su bisagra y se pone dentro una cuba con lo que
// llevaba el dueño. Las texturas son las mismas del coche cerrado: no se descarga nada más. Medidas en metros sobre cada modelo (delante = +z).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, azar } from './taller.js';
import { piezas, vestir } from './carga.js';

let suerte = azar(911); export const reparte = (s) => { suerte = azar(s); };
const V = THREE.Vector3, tira = (l) => l[Math.floor(suerte() * l.length)];
const caja = (x0, x1, y0, y1, z0, z1) => [[1, 0, 0, x1], [-1, 0, 0, -x0], [0, 1, 0, y1], [0, -1, 0, -y0], [0, 0, 1, z1], [0, 0, -1, -z0]];
/** Plano inclinado: deja dentro lo que queda por detrás de la línea que va de (y0, z0) a (y1, z1). */
const detras = (y0, z0, y1, z1) => { const m = (z1 - z0) / (y1 - y0), l = Math.hypot(1, m); return [0, -m / l, 1 / l, (z0 - m * y0) / l]; };
// hojas: [planos del corte, bisagra, giro (rad), eje]. cuba: hueco interior; abre = caras que no tiene. y = suelo donde se apoyan las cosas
const COCHES = {
  vaz2107: { hojas: [[caja(-0.6, 0.6, 0.775, 1.05, -2.2, -1.32), [0, 0.93, -1.32], 1.15, 'x']], cuba: [-0.62, 0.62, 0.42, 0.9, -1.96, -1.2], abre: 'y', nombre: 'Maletero del Lada' },
  vaz2104: { hojas: [[[...caja(-0.535, 0.535, 0.655, 1.405, -2.3, -1.2), detras(0.655, -1.78, 1.405, -1.36)], [0, 1.4, -1.46], 1.35, 'x']], quita: [-0.75, 0.75, 0.94, 0.96, -1.8, -1.0], cuba: [-0.6, 0.6, 0.6, 0.95, -1.84, -0.75], abre: 'yz', nombre: 'Maletero del Lada familiar' },
  nexia: { hojas: [[caja(-0.62, 0.62, 0.885, 1.12, -2.3, -1.62), [0, 1.02, -1.62], 1.1, 'x']], cuba: [-0.68, 0.68, 0.45, 0.97, -2.0, -1.35], abre: 'y', nombre: 'Maletero del Daewoo' },
  samara: { hojas: [[[...caja(-0.62, 0.62, 0.735, 1.315, -2.2, -1.0), detras(0.735, -1.76, 1.315, -1.06)], [0, 1.31, -1.16], 1.25, 'x']], cuba: [-0.62, 0.62, 0.55, 0.92, -1.82, -1.0], abre: 'yz', nombre: 'Maletero del Samara' },
  trabant: { hojas: [[caja(-0.5, 0.5, 0.51, 1.0, -1.9, -1.3), [0, 0.93, -1.3], 1.2, 'x']], cuba: [-0.52, 0.52, 0.48, 0.9, -1.68, -1.05], abre: 'yz', nombre: 'Maletero del Trabant' },
  izh: { hojas: [[caja(-0.04, 0.535, 0.5, 1.65, -2.4, -1.9), [0.535, 0, -2.02], -1.9, 'y'], [caja(-0.62, -0.04, 0.5, 1.65, -2.4, -1.9), [-0.62, 0, -2.02], 1.75, 'y']], cuba: [-0.68, 0.68, 0.52, 1.68, -1.96, -0.35], abre: 'z', nombre: 'Caja de la furgoneta', tabla: 'furgon' },
};
export const seAbre = (id) => id in COCHES;

/** Parte una geometría por un convexo: lo de dentro y lo de fuera, sin índices. */
function corta(geo, planos) {
  const nom = Object.keys(geo.attributes), at = nom.map((n) => geo.attributes[n]), ip = nom.indexOf('position'), ix = geo.index, n = ix ? ix.count : at[0].count, fuera = [], dentro = [];
  const tri = (l, q) => { for (let i = 2; i < q.length; i++) l.push(q[0], q[i - 1], q[i]); }, lee = (i) => at.map((a) => Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)));
  for (let i = 0; i < n; i += 3) {
    let q = [0, 1, 2].map((k) => lee(ix ? ix.getX(i + k) : i + k)); const dist = ([a, b, c, d], v) => v[ip][0] * a + v[ip][1] * b + v[ip][2] * c - d;
    if (planos.some((p) => q.every((v) => dist(p, v) >= 0))) { fuera.push(...q); continue; }
    for (const p of planos) { const f = [], g = []; for (let k = 0; k < q.length; k++) { const a = q[k], b = q[(k + 1) % q.length], da = dist(p, a), db = dist(p, b); (da > 0 ? f : g).push(a); if (da > 0 !== db > 0) { const t = da / (da - db), r = a.map((w, j) => w.map((y, o) => y + (b[j][o] - y) * t)); f.push(r); g.push(r); } } tri(fuera, f); q = g; if (q.length < 3) break; }
    tri(dentro, q);
  }
  return [dentro, fuera].map((l) => { if (!l.length) return null; const g = new THREE.BufferGeometry(); nom.forEach((s, j) => g.setAttribute(s, new THREE.Float32BufferAttribute(l.flatMap((v) => v[j]), at[j].itemSize))); return g; });
}

/** Quita los triángulos que caben enteros en una caja: la bandeja que taparía el maletero. */
function sin(geo, [x0, x1, y0, y1, z0, z1]) { const p = geo.attributes.position, ix = geo.index.array, r = [], en = (i) => p.getX(i) > x0 && p.getX(i) < x1 && p.getY(i) > y0 && p.getY(i) < y1 && p.getZ(i) > z0 && p.getZ(i) < z1; for (let i = 0; i < ix.length; i += 3) if (!(en(ix[i]) && en(ix[i + 1]) && en(ix[i + 2]))) r.push(ix[i], ix[i + 1], ix[i + 2]); const g = geo.clone(); g.setIndex(r); return g; }
const hechos = {};
/** Mallas del coche abierto: [{ geo, mat, cuba? }]. */
export function abierto(id, o) {
  if (hechos[id]) return hechos[id]; const C = COCHES[id], r = [];
  for (const p of piezas(id)) { let queda = C.quita ? sin(p.geo, C.quita) : p.geo; const l = []; for (const [planos, eje, ang, por] of C.hojas) { if (!queda) break; const [d, f] = corta(queda, planos); if (d) { l.push(d.translate(-eje[0], -eje[1], -eje[2])[por === 'x' ? 'rotateX' : 'rotateY'](ang).translate(...eje)); } if (d) queda = f; } if (queda && queda !== p.geo) l.push(queda); else if (queda) l.push(queda.index ? queda.toNonIndexed() : queda.clone()); r.push({ geo: mergeGeometries(l), mat: p.mat }); }
  const [x0, x1, y0, y1, z0, z1] = C.cuba, caras = [], cara = (w, h, m) => caras.push(new THREE.PlaneGeometry(w, h).applyMatrix4(m)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, h = y1 - y0, d = z1 - z0, RX = (a, x, y, z) => new THREE.Matrix4().makeRotationX(a).setPosition(x, y, z);
  cara(w, d, RX(-Math.PI / 2, cx, y0, cz)); cara(d, h, M(x0, cy, cz, Math.PI / 2)); cara(d, h, M(x1, cy, cz, -Math.PI / 2)); cara(w, h, M(cx, cy, z1, Math.PI)); if (!C.abre.includes('y')) cara(w, d, RX(Math.PI / 2, cx, y1, cz)); if (!C.abre.includes('z')) cara(w, h, M(cx, cy, z0, 0));
  r.push({ geo: mergeGeometries(caras), mat: (o.cuba ??= vestir(o.std({ color: 0x4a4a48, roughness: 0.95, ...{ map: o.mat.hormigonIn.map, normalMap: o.mat.hormigonIn.normalMap } }), { nieve: 0 })), cuba: true });
  return (hechos[id] = r);
}

// lo que se ve dentro: [modelo, filtro, escala, giro]; la primera cosa va a la izquierda y la segunda a la derecha
const CARGA = [['herramientas', null, 0.95, 0.1], ['herramientas_b', null, 1, -0.2], ['caja_metal', null, 1, 0.15], ['petate', null, 0.68, 0.05], ['plastic_crate_02', null, 0.8, 0.1], ['cardboard_box_01', null, 0.6, 0.25], ['old_tyre', null, 0.75, 0], ['medical_box', null, 0.9, 0.2], ['vintage_suitcase', '_01_', 0.62, 0.1]];
/** Coloca un coche con el maletero abierto y su botín. */
export function cocheAbierto(o, id, x, z, giro, viste) {
  const C = COCHES[id], base = M(x, 0, z, giro), L = { lejos: 170 }; abierto(id, o).forEach((p, i) => o.lotes.mete(`${id}_ab/${i}/${p.cuba ? '' : JSON.stringify(viste)}`, p.geo, p.cuba ? p.mat : vestir(p.mat, viste), base, !p.cuba, L));
  const [x0, x1, y0, , z0, z1] = C.cuba, cz = (z0 + z1) / 2, pon = (q, lx, lz) => { const [m, f, e, g] = q, s = piezas(m, f).medidas, k = Math.min(e, (z1 - z0 - 0.06) / (s.z * Math.cos(g) + s.x * Math.abs(Math.sin(g))), ((x1 - x0) / 2 + 0.08) / s.x); o.lotes.modelo(m, f, base.clone().multiply(M(lx, y0 + 0.004, lz, g, k)), { nieve: 0 }, { lejos: 40 }); return s.y * k; };
  const a = tira(CARGA); let b = tira(CARGA); while (b === a) b = tira(CARGA); const h = pon(a, (x0 + x1) / 2 - (x1 - x0) * 0.25, cz); if (suerte() < 0.6) pon(b, (x0 + x1) / 2 + (x1 - x0) * 0.26, cz);
  if (id === 'izh') { pon(['cardboard_box_01', null, 0.9, 0.1], -0.3, -0.75); o.solidos(x, z, giro, [[0.5, 0.75, 0.5, 1.65, -2.6, -2.05], [-0.8, -0.56, 0.5, 1.65, -2.6, -2.05]]); }
  const [px, pz] = o.local(x, z, giro, 0, id === 'izh' ? z0 + 0.35 : cz - 0.05); o.dentro.push({ pos: new V(px, y0 + Math.max(0.16, h * 0.7), pz), nombre: C.nombre, tabla: C.tabla || 'maletero', sitio: 'coche', coche: [x, z, giro, id, -piezas(id).medidas.z / 2 + 0.3] });
}
