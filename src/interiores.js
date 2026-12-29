// Construcciones en las que se puede entrar. Los autobuses y el quiosco vienen modelados por dentro; el garaje y la subestación
// son cáscaras con la puerta abierta en tools/hd.mjs, y aquí se les pone suelo y contenido. Medidas locales: x = ancho, z = largo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, az, entre, rotulo } from './taller.js';

const DENTRO = { nieve: 0 };
/** Autobús oxidado: suelo a 0,3 m, puerta abierta en el costado +x. */
export function autobus(o, x, z, giro) {
  o.lotes.modelo('autobus', null, M(x, 0, z, giro), { nieve: 0.95, desde: 2.3 });
  o.solidos(x, z, giro, [[-1.5, 1.05, 0, 0.3, -5.6, 5.6], [-1.55, -1.4, 0.3, 1.3, -5.4, 5.6], [0.98, 1.12, 0.3, 1.3, -5.4, -1.4], [0.98, 1.12, 0.3, 1.3, -0.3, 5.6], [-1.5, 1.05, 0.3, 1.2, -5.7, -5.35], [-1.5, 1.05, 0.3, 2.5, 5.45, 5.7], [-1.55, 1.1, 2.55, 2.95, -5.6, 5.7],
    [-1.45, -0.6, 0.3, 1.2, -5, -2.75], [0.25, 1, 0.3, 0.95, -4.1, -2.7], [-1.4, -0.75, 0.3, 1.4, -1.5, -1.42], [0.3, 1, 0.3, 1.4, -1.5, -1.42], [-1.4, -0.75, 0.3, 1.4, 0, 0.08], [0.3, 1.1, 0.3, 1.4, 0, 0.12], [-1.4, -0.68, 0.3, 0.95, 0.75, 0.9], [-1.4, -0.68, 0.3, 0.95, 2.1, 3.6], [-1.4, -0.68, 0.3, 1, 4.1, 5.5], [0.18, 1, 0.3, 0.95, 1.5, 3.4], [0.18, 1, 0.3, 1, 4.7, 5.5]]);
  const [bx, bz] = o.local(x, z, giro, -0.95, 0.42); o.bote('vintage_suitcase', '_01_', bx, bz, giro + 1.4, 'Maleta del autobús', 'maleta', { y: 0.3, solido: false, dentro: true });
  const [cx, cz] = o.local(x, z, giro, 0.55, 4.2); o.bote('ammo_box', null, cx, cz, giro + 0.4, 'Lata bajo el asiento', 'militar', { y: 0.3, solido: false, dentro: true });
  o.techados.push([x, z, giro, 1.4, 5.6, 2.5]);
}
/** Autobús LAZ: se sube por la puerta delantera (costado −x), dos escalones y pasillo a 1,1 m. */
export function laz(o, x, z, giro) {
  o.lotes.modelo('laz', null, M(x, 0, z, giro), { nieve: 0.95, desde: 2.6 });
  o.solidos(x, z, giro, [[-1.25, 1.25, 0.2, 1.1, -4.5, 3.1], [-0.15, 1.25, 0.2, 1.1, 3.1, 4.5], [-1.25, -0.15, 0.2, 1.1, 4.1, 4.5], [-1.3, -0.75, 0, 0.42, 3.3, 4.1], [-0.75, -0.15, 0, 0.76, 3.1, 4.1], [-1.28, -0.8, 0.2, 1.9, 3.02, 3.26],
    [-1.3, -1.18, 1.1, 1.75, -4.5, 3.2], [1.18, 1.3, 1.1, 1.75, -4.5, 4.5], [-1.2, 1.2, 1.1, 1.7, 4.35, 4.55], [-1.2, 1.2, 1.1, 1.8, -4.6, -4.4], [-1.2, -0.42, 1.1, 1.75, -2.25, 2.4], [0.42, 1.2, 1.1, 1.75, -3.3, 2.4], [0.2, 1.2, 1.1, 1.9, 2.95, 4.4], [-1.2, -0.52, 1.1, 1.9, 2.84, 2.94], [-1.2, 1.2, 1.1, 1.75, -4.4, -3.75], [-1.3, 1.3, 2.87, 2.98, -4.6, 4.5]]);
  const [bx, bz] = o.local(x, z, giro, -0.75, -2.8); o.bote('vintage_suitcase', '_02_', bx, bz, giro + 0.2, 'Maleta de un viajero', 'maleta', { y: 1.1, solido: false, dentro: true });
  const [cx, cz] = o.local(x, z, giro, 0.05, -3.45); o.bote('medical_box', null, cx, cz, giro, 'Botiquín del autobús', 'medico', { y: 1.1, solido: false, dentro: true });
  o.techados.push([x, z, giro, 1.3, 4.6, 2.9]);
}
/** Quiosco de los noventa: mostrador delante (+z), puerta detrás. */
export function quiosco(o, x, z, giro, letrero, tabla = 'tienda') {
  o.lotes.modelo('quiosco', null, M(x, 0, z, giro), { nieve: 1, desde: 2.4 });
  o.solidos(x, z, giro, [[-1.9, 1.9, 0, 0.1, -2.1, 1.1, 'madera'], [-1.95, -0.66, 0, 3.1, -2.24, -2.04], [0.4, 1.95, 0, 3.1, -2.24, -2.04], [-0.66, 0.4, 1.87, 3.1, -2.24, -2.04], [-1.97, -1.83, 0, 3.1, -2.2, 1.65], [1.83, 1.97, 0, 3.1, -2.2, 1.65], [-2.1, 2.1, 0, 0.66, 1.05, 2.24],
    [-1.9, -0.65, 0.66, 2.1, 1.58, 1.7], [0.5, 1.9, 0.66, 2.1, 1.58, 1.7], [-1.95, 1.95, 2.1, 3.1, 1.58, 1.76], [0.62, 1.72, 0, 2.05, -2, -1.15], [-2.1, 2.1, 3.1, 3.25, -2.2, 1.76]]);
  const b = M(x, 0, z, giro); o.cartel(rotulo(letrero, '#8c3b2c', '#efe6cf', 1024, 160), 0, 2.68, 1.78, 3.4, 0.52, 0, b);
  const [bx, bz] = o.local(x, z, giro, -1.3, 0.55); o.bote('cardboard_box_01', null, bx, bz, giro + 0.4, 'Género del quiosco', tabla, { y: 0.1, solido: false, dentro: true });
  const [px, pz] = o.local(x, z, giro, -1.5, -1.5); o.lotes.modelo('plastic_crate_02', null, M(px, 0.1, pz, giro + 0.2), DENTRO, { lejos: 25 }); o.lotes.modelo('plastic_crate_02', null, M(px, 0.36, pz, giro - 0.1), DENTRO, { lejos: 25 });
  o.techados.push([x, z, giro, 2, 2.2, 3.1]);
}
/** Nave de garaje: la puerta derecha (+z) está abierta. */
export function garaje(o, x, z, giro, lleno = 0) {
  o.lotes.modelo('garaje', null, M(x, 0, z, giro), { nieve: 1, desde: 3.95 }); const b = M(x, 0, z, giro), H = 'hormigon', T = 0.1;
  o.solidos(x, z, giro, [[-3.15, -2.82, 0, 3.95, -5.25, 5.25, H, true], [2.82, 3.15, 0, 3.95, -5.25, 5.25, H, true], [-3.15, 3.15, 0, 3.95, -5.25, -4.85, H, true], [-3.15, 0.28, 0, 3.95, 4.85, 5.25, H, true], [2.48, 3.15, 0, 3.95, 4.85, 5.25, H, true], [0.28, 2.48, 2.34, 3.95, 4.85, 5.25, H, true], [-3.5, 3.5, 3.95, 4.3, -5.5, 5.5, H]]);
  o.caja(o.mat.hormigonIn, 0, 0.02, 0, 6, 0.06, 10, { base: b, esc: 2 }); o.solidos(x, z, giro, [[-3, 3, 0, 0.05, -5, 5, H]]);
  const en = (lx, lz) => o.local(x, z, giro, lx, lz), pon = (id, f, lx, lz, g, op = {}) => { const [px, pz] = en(lx, lz); o.atrezo(id, f, px, pz, giro + g, { y: 0.05, viste: DENTRO, ...op }); };
  // banco de trabajo con cajas de fruta y luz de tubo
  o.caja(o.mat.madera, -2.45, 0.86, -1.5, 0.75, 0.07, 3.2, { base: b }); for (const s of [-1, 1]) for (const t of [-1, 1]) o.caja(o.mat.acero, -2.45 + s * 0.31, 0.44, -1.5 + t * 1.5, 0.05, 0.84, 0.05, { base: b }); o.solidos(x, z, giro, [[-2.85, -2.05, 0, 0.9, -3.1, 0.1, 'madera']]);
  { const [px, pz] = en(-2.45, -1.6); o.lotes.modelo('cajas_fruta', null, M(px, 0.9, pz, giro + Math.PI / 2), DENTRO, { lejos: 40 }); }
  o.caja(o.std({ color: 0xffffff, emissive: 0xe8efff, emissiveIntensity: 1.6 }), 0, 3.7, 0, 0.1, 0.05, 1.3, { base: b });
  pon('barrel_03', null, 2.3, -4.2, 0.4, { fis: 'metal' }); pon('barrel_03', null, 1.6, -4.3, 2, { fis: 'metal' }); pon('palet', null, -1.8, 3.4, 0.2, { fis: 'madera' }); pon('cardboard_box_01', null, -1.7, 3.3, 0.5, { y: 0.2, fis: 'madera' });
  for (const [y, g] of [[0, 0], [0.19, 0.6], [0.38, 1.4]]) { const [px, pz] = en(2.35, 1.8); o.lotes.modelo('old_tyre', null, new THREE.Matrix4().compose(new THREE.Vector3(px, y + 0.13, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, g)), new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -0.3, 0)), DENTRO, { lejos: 60 }); }
  { const [px, pz] = en(-2.3, -1.2); o.bote(lleno ? 'caja_metal' : 'herramientas', null, px, pz, giro + Math.PI / 2 + 0.1, 'Herramientas bajo el banco', 'garaje', { y: 0.05, solido: false, dentro: true }); }
  o.solidos(x, z, giro, [[2.03, 2.67, 0, 0.6, 1.48, 2.12, 'madera']]);
  if (lleno) { const [px, pz] = en(-0.1, -1.6); o.coche('trabant', px, pz, giro + 0.04, { nieve: 0, tinte: [0.26, 0.32, 0.27] }); }
  const [bx, bz] = en(lleno ? 2.2 : -0.2, lleno ? -2.6 : -4.2); o.bote(lleno ? 'old_military_crate' : 'wooden_crate_01', lleno ? '_a$' : null, bx, bz, giro + 0.1, lleno ? 'Cajón escondido' : 'Caja de herramientas', lleno ? 'militar' : 'garaje', { y: 0.05, dentro: true });
  o.techados.push([x, z, giro, 3.2, 5.3, 3.9]);
}
/** Subestación de ladrillo (escaneo): puerta en la cara +z. */
export function subestacion(o, x, z, giro) {
  o.lotes.modelo('subestacion', null, M(x, 0, z, giro), { nieve: 1, desde: 4.75 }); const b = M(x, 0, z, giro), H = 'hormigon';
  o.solidos(x, z, giro, [[-3.6, -3.1, 0, 4.8, -3.75, 3.75, H, true], [2.9, 3.35, 0, 4.8, -3.75, 3.75, H, true], [-3.6, 3.35, 0, 4.8, -3.75, -3.3, H, true], [-3.6, 0.6, 0, 4.8, 3.3, 3.75, H, true], [1.92, 3.35, 0, 4.8, 3.3, 3.75, H, true], [0.6, 1.92, 2.68, 4.8, 3.3, 3.75, H, true], [-3.75, 3.75, 4.8, 5.05, -3.95, 3.95, H]]);
  o.caja(o.mat.hormigonIn, -0.1, 0.02, 0, 6.3, 0.08, 7, { base: b, esc: 2 }); o.solidos(x, z, giro, [[-3.2, 3, 0, 0.06, -3.5, 3.6, H]]);
  o.caja(o.mat.hormigonIn, -0.1, 4.62, 0, 6.9, 0.12, 7.3, { base: b, esc: 2 }); // forjado: el escaneo deja huecos en el borde del techo
  // transformador: cuba con aletas, aisladores y armarios
  o.caja(o.mat.chapa, -1.6, 0.95, -1.2, 1.5, 1.5, 2.3, { base: b, esc: 1.5 }); for (let i = 0; i < 14; i++) for (const s of [-1, 1]) o.caja(o.mat.acero, -1.6 + s * 0.87, 0.95, -2.2 + i * 0.155, 0.24, 1.2, 0.03, { base: b });
  for (const t of [-0.7, 0, 0.7]) { for (const [r, y] of [[0.09, 1.78], [0.07, 1.9], [0.09, 2.0], [0.06, 2.12]]) o.pon(o.mat.blanco, new THREE.CylinderGeometry(r, r * 1.15, 0.12, 14).applyMatrix4(b.clone().multiply(M(-1.6, y, -1.2 + t)))); o.caja(o.mat.acero, -1.6, 3.2, -1.2 + t, 0.03, 2.1, 0.03, { base: b }); }
  o.solidos(x, z, giro, [[-2.6, -0.6, 0, 1.8, -2.4, 0, 'metal']]);
  for (const [lx, lz, g] of [[2.55, -2.4, -Math.PI / 2], [2.55, -1.2, -Math.PI / 2]]) { const [px, pz] = o.local(x, z, giro, lx, lz); o.atrezo('utility_box_02', null, px, pz, giro + g, { y: 0.06, viste: DENTRO, fis: 'metal' }); }
  const [bx, bz] = o.local(x, z, giro, -2.4, 2.3); o.bote('wooden_military_crate', null, bx, bz, giro + 0.2, 'Caja militar', 'militar', { y: 0.06, dentro: true });
  const [cx, cz] = o.local(x, z, giro, 0.9, -2.8); o.lotes.modelo('escombro', null, M(cx, 0.05, cz, 1), DENTRO, { lejos: 40 });
  o.techados.push([x, z, giro, 3.4, 3.7, 4.8]);
}

/** Tienda de la esquina, construida pieza a pieza: es la única que no sale de un modelo. */
export function tienda(o, X0, X1, Z0, Z1) {
  const { mat } = o, m = mat.yeso, i = mat.yesoIn, H = 3.3, P = 0.14, op = { esc: 2.6 }, dos = (x0, x1, y0, y1, z0, z1, eje) => { // tabique de dos caras: revoco fuera, pintura dentro
    const c = { x: [[m, x0, (x0 + x1) / 2, z0, z1], [i, (x0 + x1) / 2, x1, z0, z1]], X: [[i, x0, (x0 + x1) / 2, z0, z1], [m, (x0 + x1) / 2, x1, z0, z1]], z: [[m, x0, x1, z0, (z0 + z1) / 2], [i, x0, x1, (z0 + z1) / 2, z1]], Z: [[i, x0, x1, z0, (z0 + z1) / 2], [m, x0, x1, (z0 + z1) / 2, z1]] }[eje]; for (const [q, a, b, c1, d1] of c) o.muro(q, a, b, y0, y1, c1, d1, op); };
  const D0 = Z0 + 1.2, D1 = D0 + 1.4, E0 = D1 + 1, E1 = Z1 - 1.6;
  dos(X0, X0 + P * 2, 0, H, Z0, D0, 'x'); dos(X0, X0 + P * 2, 2.35, H, D0, D1, 'x'); dos(X0, X0 + P * 2, 0, H, D1, E0, 'x'); dos(X0, X0 + P * 2, 0, 0.95, E0, E1, 'x'); dos(X0, X0 + P * 2, 2.5, H, E0, E1, 'x'); dos(X0, X0 + P * 2, 0, H, E1, Z1, 'x');
  dos(X1 - P * 2, X1, 0, H, Z0, Z1, 'X'); dos(X0, X1, 0, H, Z0, Z0 + P * 2, 'z'); dos(X0, X1, 0, H, Z1 - P * 2, Z1, 'Z');
  const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2; o.muro(mat.hormigonIn, X0 - 0.5, X1, H, H + 0.25, Z0, Z1 + 0.2); o.caja(mat.nieve, cx - 0.1, H + 0.33, cz, X1 - X0 + 0.2, 0.16, Z1 - Z0 - 0.1);
  o.caja(mat.sueloIn, cx, 0.06, cz, X1 - X0 - 0.1, 0.13, Z1 - Z0 - 0.1, { esc: 1.6 }); o.mundo.caja(cx, cz, 0, 0.125, (X1 - X0) / 2, (Z1 - Z0) / 2, { bala: false });
  const n = 3, paso = (E1 - E0) / n; for (let k = 0; k <= n; k++) o.caja(mat.acero, X0 + 0.14, 1.72, E0 + k * paso, 0.08, 1.55, 0.08); for (const y of [0.98, 2.46]) o.caja(mat.acero, X0 + 0.14, y, (E0 + E1) / 2, 0.1, 0.07, E1 - E0);
  const rotos = mergeGeometries([[0.95, 0.75], [1.5, 1.5], [0.35, 0.3]].map(([a, b], k) => { const s = new THREE.Shape(), l = paso / 2 - 0.03; s.moveTo(-l, 0); s.lineTo(l, 0); s.lineTo(l, a); s.lineTo(0.4, b * 0.55); s.lineTo(0.05, a * 0.85); s.lineTo(-0.35, b * 0.4); s.lineTo(-l, b); s.closePath(); return new THREE.ShapeGeometry(s).rotateY(-Math.PI / 2).translate(X0 + 0.14, 0.95, E0 + (k + 0.5) * paso); }));
  o.escena.add(new THREE.Mesh(rotos, o.std({ color: 0xaec3cc, transparent: true, opacity: 0.25, roughness: 0.03, metalness: 0.3, side: 2 })));
  o.caja(mat.negro, X0 - 0.12, 2.95, cz, 0.1, 0.8, 7.2); o.cartel(rotulo('ХРАНИТЕЛНИ СТОКИ', '#23405a', '#e6dfc8', 1024, 128), X0 - 0.18, 2.95, cz, 7, 0.72, -Math.PI / 2);
  const y = 0.125, est = (x, z, g) => o.atrezo('estanteria', null, x, z, g, { y, viste: DENTRO, fis: 'metal', lejos: 60 });
  for (let k = 0; k < 3; k++) { est(X1 - 0.6, Z0 + 2 + k * 2.15, -Math.PI / 2); est(X0 + 3.2 + k * 2.06, Z1 - 0.62, Math.PI); } for (let k = 0; k < 2; k++) { est(cx - 0.9 + k * 2.06, cz + 0.32, 0); est(cx - 0.9 + k * 2.06, cz - 0.26, Math.PI); }
  for (const [a, b] of [[X1 - 0.75, Z0 + 4.15], [X0 + 5.26, Z1 - 0.75], [cx + 0.13, cz + 0.45]]) o.dentro.push({ pos: new THREE.Vector3(a, 1.05, b), nombre: 'Estantería', tabla: 'tienda', sitio: 'tienda' });
  o.lotes.modelo('cajas_fruta', null, M(X0 + 0.75, y, (E0 + E1) / 2, Math.PI / 2), DENTRO, { lejos: 40 }); o.mundo.caja(X0 + 0.75, (E0 + E1) / 2, 0.1, 0.42, 0.3, 1.32, { mat: 'madera', marca: false }); for (const [a, b, g, h] of [[X0 + 3, Z1 - 1.8, 0.3, 0], [X0 + 3.05, Z1 - 1.78, 0.5, 0.26], [X1 - 1.6, Z0 + 0.7, 1.2, 0]]) o.lotes.modelo('plastic_crate_02', null, M(a, y + h, b, g), DENTRO, { lejos: 35 });
  o.caja(mat.madera, X0 + 2.6, 0.62, Z0 + 1.35, 0.7, 1, 1.9); o.caja(mat.blanco, X0 + 2.6, 1.15, Z0 + 1.35, 0.8, 0.06, 2); o.mundo.caja(X0 + 2.6, Z0 + 1.35, 0.1, 1.18, 0.4, 1, { mat: 'madera' });
  o.lamparas.push({ pos: new THREE.Vector3(cx, 2.9, cz), color: 0xdfeaff, fuerza: 14, alcance: 11 }); o.caja(o.std({ color: 0xffffff, emissive: 0xdfeaff, emissiveIntensity: 2 }), cx, 3.22, cz, 1.3, 0.05, 0.12);
  o.bote('medical_box', null, X0 + 2.6, Z0 + 1.7, Math.PI / 2, 'Botiquín de la tienda', 'medico', { y: 1.18, solido: false, dentro: true }); o.bote('wooden_crate_01', null, X1 - 1.7, Z0 + 3.6, 1.2, 'Caja del almacén', 'tienda', { dentro: true }); o.bote('cardboard_box_01', null, cx + 0.1, cz + 1.6, 0.5, 'Caja de reparto', 'tienda', { dentro: true });
  o.techados.push([cx, cz, 0, (X1 - X0) / 2, (Z1 - Z0) / 2, 3.4]);
}
