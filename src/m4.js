// M4A4 modificada: el arma es un modelo CC0 y los accesorios están hechos aquí (silenciador, mira Razor, empuñadura inclinada, linterna y láser).
// Misma convención que las pistolas: cañón hacia -Z, arriba +Y, en metros. Eje del cañón en y = EJE.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { modelos } from './carga.js';
import { gasta, materiales, malla, caja, conUV, torno, cil, estriado, tornillo } from './piezas.js';
import { razor } from './razor.js';
import { pintable } from './pinturas.js';

const V = THREE.Vector3, EJE = 0.0209, RAIL = 0.0512, OPT = 0.0905; // OPT = altura del centro de la mira

function silenciador(M, z0) { // z0 = donde empieza, en la boca del cañón
  const g = new THREE.Group(); g.position.set(0, EJE, z0); const L = 0.172;
  torno([[-0.004, 0.0098], [-0.004, 0.0128], [-0.002, 0.0142], [0.006, 0.0142], [0.008, 0.0128], [0.012, 0.0128]], M.acero, 0, 0, 0, g);
  estriado(0.0172, 0.0011, 30, 0.017, M.collar, 0, 0, -0.019, g);
  const t = torno([[0.029, 0.0125], [0.029, 0.0165], [0.032, 0.0188], [0.05, 0.0192], [0.0505, 0.0184], [0.053, 0.0184], [0.0535, 0.0192], [0.057, 0.0192], [0.0575, 0.0184], [0.06, 0.0184], [0.0605, 0.0192], [L - 0.02, 0.0192], [L - 0.0195, 0.0185], [L - 0.0165, 0.0185], [L - 0.016, 0.0192], [L - 0.002, 0.0192], [L, 0.0176], [L, 0.012], [L - 0.0035, 0.0105], [L - 0.0035, 0.0045], [L - 0.03, 0.0045]], M.tubo, 0, 0, 0, g, 72);
  { const p = t.geometry.attributes.position, uv = t.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setY(i, -p.getZ(i) / L); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; cil(0.0017, 0.004, 'z', M.hueco, Math.cos(a) * 0.0148, Math.sin(a) * 0.0148, -L + 0.0016, g, 12); }
  cil(0.0044, 0.002, 'z', M.hueco, 0, 0, -L + 0.02, g); g.largo = L; return g;
}

/** Empuñadura corta girada hacia la izquierda, sobre un soporte que se agarra al raíl de abajo. Al ir ladeada, el puño queda al lado del arma con el dorso hacia arriba, y el reloj se ve.
 *  CANTO: giro alrededor del cañón (rad), distancia del cañón a la base (m) y cuánto se adelanta la punta (m). */
export const CANTO = { giro: -0.9, base: 0.0365, avanza: 0.012, z: -0.205 };
function empunadura(M) {
  const g = new THREE.Group(), e = new THREE.Group(), { giro, base, avanza, z } = CANTO; g.position.set(0, EJE, z); e.rotation.z = giro; e.position.set(Math.sin(giro) * base, -Math.cos(giro) * base, 0); g.add(e);
  // soporte: mordaza en el raíl de abajo, cuña y placa ladeada
  { const c = Math.cos(giro), s = Math.sin(giro), en = (x, y) => [e.position.x + x * c - y * s, e.position.y + x * s + y * c], b = -EJE, sh = new THREE.Shape([[0.0142, b - 0.0055], [0.0142, b - 0.0135], [0.0118, b - 0.0158], en(0.0165, -0.0035), en(0.0142, -0.0052), en(-0.0142, -0.0052), en(-0.0155, -0.0035), en(-0.0155, 0.0032), en(0.002, 0.0052), [-0.0142, b - 0.0085], [-0.0142, b - 0.0105]].map(([x, y]) => new THREE.Vector2(x, y))), G = new THREE.ExtrudeGeometry(sh, { depth: 0.046, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0009, bevelSegments: 3 }); malla(conUV(G), M.negro, 0, 0, -0.023, g); }
  for (const q of [-0.0135, 0.0135]) { tornillo(0.0036, 0.0152, -EJE - 0.0098, q, 1, M, g); tornillo(0.0026, 0.0158, -0.0008, q, 1, M, e); }
  const L = 0.081, N = 72, K = 48, p = [], ix = []; for (let i = 0; i <= N; i++) { const t = i / N, y = -0.004 - t * L, surco = t > 0.16 && t < 0.86 ? Math.max(0, Math.sin((t - 0.16) * Math.PI * 2 * 10)) * 0.0009 : 0, cierre = t > 0.94 ? Math.sqrt(Math.max(0, 1 - ((t - 0.94) / 0.06) ** 2)) * 0.4 + 0.6 : 1, an = t < 0.1 ? 1 + (0.1 - t) * 2.4 : 1 + 0.09 * Math.sin(t * Math.PI * 1.1) + (t > 0.84 ? (t - 0.84) * 0.9 : 0);
    for (let j = 0; j <= K; j++) { const a = (j / K) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), h = 2 / 2.6, rx = (0.0138 * an - surco) * cierre, rz = (0.0175 * an - surco) * cierre; p.push(Math.sign(c) * Math.abs(c) ** h * rx, y, Math.sign(s) * Math.abs(s) ** h * rz - t * avanza); } }
  const c0 = p.length / 3; p.push(0, -0.0042 - L, -avanza); for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } for (let j = 0; j < K; j++) ix.push(N * (K + 1) + j, N * (K + 1) + j + 1, c0);
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setIndex(ix); G.computeVertexNormals(); g.mango = malla(conUV(G), M.tierra, 0, 0, 0, e); return g;
}

function linterna(M) { // al lado derecho del guardamanos
  const g = new THREE.Group(); g.position.set(0.0475, EJE - 0.0005, -0.243);
  caja(0.012, 0.018, 0.036, 0.002, M.negro, -0.0125, 0, 0.004, g); tornillo(0.0032, -0.0062, 0.0062, 0.013, 1, M, g);
  torno([[-0.052, 0], [-0.052, 0.0092], [-0.05, 0.0108], [-0.036, 0.0108], [-0.035, 0.0116], [0.026, 0.0116], [0.034, 0.0136], [0.056, 0.0142], [0.057, 0.0134], [0.057, 0.0118], [0.05, 0.0112]], M.negro, 0, 0, 0, g);
  estriado(0.0121, 0.0007, 26, 0.02, M.negro, 0, 0, 0.012, g); for (let i = 0; i < 4; i++) torno([[0.036 + i * 0.0035, 0.0138], [0.0365 + i * 0.0035, 0.0151], [0.038 + i * 0.0035, 0.0151], [0.0385 + i * 0.0035, 0.0138]], M.negro, 0, 0, 0, g);
  const f = malla(new THREE.CircleGeometry(0.0117, 32).rotateY(Math.PI), M.foco, 0, 0, -0.0515, g); g.foco = f; return g;
}
function laser(M) { // caja del láser delante, sobre el raíl superior
  const g = new THREE.Group(); g.position.set(0, RAIL, -0.262);
  caja(0.03, 0.009, 0.05, 0.0015, M.negro, 0, 0.001, 0, g); caja(0.0355, 0.0155, 0.062, 0.003, M.tierra, 0, 0.0118, 0, g); caja(0.03, 0.0022, 0.03, 0.001, M.goma, 0, 0.0198, 0.012, g);
  for (const s of [-1, 1]) { cil(0.0052, 0.006, 'z', M.negro, s * 0.0095, 0.0122, -0.0315, g); malla(new THREE.CircleGeometry(0.0037, 24).rotateY(Math.PI), M.lente, s * 0.0095, 0.0122, -0.0347, g); } tornillo(0.0036, 0.0182, 0.0125, 0.012, 1, M, g); tornillo(0.0026, 0.0182, 0.0135, -0.012, 1, M, g);
  return g;
}

export function m4() {
  const M = materiales(), g = new THREE.Group(), o = {}, fusil = new THREE.Group(); fusil.position.x = 0.00076; g.add(fusil);
  clone(modelos.m4a4.scene).traverse((n) => { if (n.isMesh) o[n.name] = n; }); for (const n of Object.values(o)) { fusil.add(n); n.castShadow = true; }
  const base = modelos.m4a4.mat ??= (() => { const a = o.Base.material.clone(); a.envMapIntensity = 1.15; const b = a.clone(); b.map = null; b.metalnessMap = null; b.metalness = 0; b.roughnessMap = null; b.roughness = 0.72; b.color = new THREE.Color(0x5f523d); gasta(a); gasta(b, [0.3, 0.255, 0.19], 0); pintable(a, 'm4a4', 0.03); for (const m of [b, M.tierra, M.tubo, M.collar]) pintable(m, 'm4a4', 0.09); return { a, b }; })();
  for (const k in o) o[k].material = k === 'Grip' || k === 'Stock' ? base.b : base.a;
  // bloque de gases bajo y tramo de cañón limpio
  caja(0.0215, 0.027, 0.024, 0.003, M.negro, 0, EJE + 0.004, -0.334, g); for (const z of [-0.341, -0.327]) cil(0.002, 0.0225, 'x', M.hueco, 0, EJE - 0.007, z, g, 6);
  const sil = silenciador(M, -0.486), opt = razor(M, RAIL, OPT), emp = empunadura(M), lin = linterna(M), las = laser(M); g.add(sil, opt, emp, lin, las);
  // cable de la linterna al láser
  const cable = new THREE.CatmullRomCurve3([new V(0.0475, EJE, -0.192), new V(0.046, EJE + 0.012, -0.178), new V(0.034, 0.05, -0.18), new V(0.019, 0.06, -0.2), new V(0.0135, 0.062, -0.228)]); malla(new THREE.TubeGeometry(cable, 40, 0.0017, 8), M.goma, 0, 0, 0, g);
  // tapas de goma en el raíl izquierdo y abatible trasero
  for (let i = 0; i < 3; i++) caja(0.0052, 0.0195, 0.036, 0.0018, M.tierra, -0.0312, EJE - 0.0012, -0.15 - i * 0.042, g); caja(0.026, 0.0075, 0.03, 0.0015, M.negro, 0, RAIL + 0.002, 0.082, g); caja(0.012, 0.0045, 0.022, 0.0012, M.negro, 0, RAIL + 0.0075, 0.08, g); caja(0.031, 0.132, 0.008, 0.003, M.goma, 0, -0.033, 0.316, g).rotation.x = 0.145;
  // cargador con balas a la vista
  const carg = new THREE.Group(); fusil.add(carg); carg.add(o.Magazine); const lleno = new THREE.Group(); lleno.name = 'lleno'; carg.add(lleno); const vaina = new THREE.CylinderGeometry(0.0046, 0.0047, 0.036, 16).rotateX(-Math.PI / 2), punta = new THREE.ConeGeometry(0.0029, 0.017, 16).rotateX(-Math.PI / 2);
  for (const [x, y] of [[-0.0028, 0.0075], [0.0022, 0.0012]]) { malla(vaina, M.laton, x, y, -0.041, lleno); malla(punta, M.cobre, x, y, -0.0665, lleno); } caja(0.0225, 0.013, 0.064, 0.003, M.goma, 0, -0.1755, -0.0745, carg).rotation.x = 0.17;
  const bala = new THREE.Group(); malla(vaina, M.laton, 0, 0, 0, bala); malla(punta, M.cobre, 0, 0, -0.0255, bala); bala.visible = false; g.add(bala);
  const eje = new THREE.Group(); eje.position.set(0, -0.029, 0.021); fusil.add(eje); o.Trigger.position.set(0, 0.029, -0.021); eje.add(o.Trigger);
  const sel = new THREE.Group(); sel.position.set(-0.01, -0.0165, 0.0602); fusil.add(sel); o.Firemode_Selector.position.set(0.01, 0.0165, -0.0602); sel.add(o.Firemode_Selector);
  let zc = 0, zp = 0;
  return { grupo: g, armazon: o.Base, empunadura: o.Grip, guardamanos: o.Barrel, mango: emp.mango, piezasCorredera: [o.Charging_Handle], cargador: carg, lleno, vacio: null, bala, optica: opt, foco: M.foco, focoMalla: lin.foco,
    corredera: { set z(v) { zc = v; o.Ejector_2.position.z = v; }, get z() { return zc; } }, palanca: { set z(v) { zp = v; o.Charging_Handle.position.z = v; }, get z() { return zp; } },
    gatillo: { set v(x) { eje.rotation.x = x * 0.28; } }, martillo: { set v(x) {} }, selector: { set v(x) { sel.rotation.x = x * 1.5; } }, mallaGatillo: o.Trigger };
}
