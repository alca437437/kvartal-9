// La Glock, el AK-74M, el MP5 y la escopeta MR-133: monta los modelos que prepara tools/armas.mjs (créditos en LEEME.md) y dice qué se mueve en cada uno.
// Misma convención que el resto: boca hacia -Z, arriba +Y, en metros. Cada constructor devuelve las piezas que mueve arma.js.
import * as THREE from 'three';
import { modelos } from './carga.js';
import { pintable } from './pinturas.js';
import { gasta, materiales, malla } from './piezas.js';

const V = THREE.Vector3;
/** Carga las piezas por su nombre. `pieza` = con qué pinturas se viste; `luz` = lo clara que es de media la textura; `tono` = [cuánto oscurece, aspereza, reflejo]: las texturas de fuera vienen la mitad de ásperas que la del M4 y espejaban el cielo. */
function abre(id, pieza, luz, roce = 0, tono = [1, 1, 1.15]) {
  const g = new THREE.Group(), o = {}, M = (modelos[id].mats ??= new Map());
  for (const n of modelos[id].scene.children) { const c = n.clone(true); c.traverse((q) => { if (!q.isMesh) return; const a = q.material; if (!M.has(a)) { const m = a.clone(); m.color.multiplyScalar(tono[0] * (a.name === 'Inside' ? 0.18 : 1)); /* el alza del MP5 venía en gris claro */ m.roughness *= tono[1]; m.envMapIntensity = tono[2]; if (roce) gasta(m, [0.34, 0.34, 0.35], 1, roce); pintable(m, pieza, luz); M.set(a, m); } q.material = M.get(a); q.castShadow = true; }); o[c.name] = c; g.add(c); }
  return { g, o };
}
/** Mete una pieza en un eje para que gire alrededor de `p`. */
function gira(g, pieza, p) { const e = new THREE.Group(); e.position.set(...p); g.add(e); pieza.position.sub(e.position); e.add(pieza); return e; }
const primera = (o) => { let m = null; o.traverse((q) => { if (q.isMesh) m ??= q; }); return m; };
/** Cargador con balas a la vista arriba del todo. `l` = dónde va cada una. */
function cargador(g, pieza, bala, l) { const c = new THREE.Group(), lleno = new THREE.Group(); lleno.name = 'lleno'; g.add(c); c.add(pieza, lleno); const caja = new THREE.Box3().setFromObject(bala), m = caja.getCenter(new V()); for (const p of l) { const b = bala.clone(true); b.position.set(p[0], p[1], p[2]).sub(m); b.visible = true; lleno.add(b); } return { c, lleno }; }
const suelta = (g, bala) => { const s = new THREE.Group(), b = bala.clone(true), c = new THREE.Box3().setFromObject(bala).getCenter(new V()); b.position.sub(c); s.add(b); s.visible = false; bala.visible = false; g.add(s); return s; };

export function glock() {
  const { g, o } = abre('glock', 'polimero', 0.016), { c, lleno } = cargador(g, o.cargador, o.bala, [[0, 0.0395, 0.0035]]), bala = suelta(g, o.bala), gat = gira(g, o.gatillo, [0, 0.0273, -0.0413]), cz = { v: 0 }, y0 = o.canon.position.y;
  return { grupo: g, partes: o, armazon: o.armazon, piezasCorredera: [primera(o.corredera)], cargador: c, lleno, vacio: null, bala,
    corredera: { set z(v) { cz.v = v; o.corredera.position.z = v; const k = Math.min(1, v / 0.004); o.canon.position.z = k * 0.003; o.canon.rotation.x = k * 0.022; o.canon.position.y = y0 - k * 0.0016; }, get z() { return cz.v; } }, // al abrirse, el cañón se desacerroja: retrocede un poco y levanta la boca
    gatillo: { set v(x) { gat.rotation.x = x * 0.3; } }, martillo: { set v(x) {} }, mallaGatillo: primera(o.gatillo) };
}
export function ak74() {
  const { g, o } = abre('ak74', 'ak74', 0.02, 0.3, [0.8, 1.7, 0.85]), { c, lleno } = cargador(g, o.cargador, o.bala, [[0.0028, 0.0135, -0.063], [-0.0034, 0.0065, -0.063]]), bala = suelta(g, o.bala), gat = gira(g, o.gatillo, [0, -0.008, 0.016]), sel = gira(g, o.selector, [0.02, 0.016, 0.052]), una = gira(g, o['uña'], [0, -0.019, -0.022]), cz = { v: 0 };
  return { grupo: g, partes: o, armazon: o.armazon, piezasCorredera: [primera(o.cerrojo)], cargador: c, lleno, vacio: null, bala, corredera: { set z(v) { cz.v = v; o.cerrojo.position.z = v; }, get z() { return cz.v; } }, palanca: { set z(v) {}, get z() { return 0; } }, una: { set v(x) { una.rotation.x = -x * 0.3; } },
    gatillo: { set v(x) { gat.rotation.x = x * 0.3; } }, martillo: { set v(x) {} }, selector: { set v(x) { sel.rotation.x = x > 1.5 ? 0.1 : 0.2; } }, mallaGatillo: primera(o.gatillo) };
}
export function mp5() {
  const { g, o } = abre('mp5', 'mp5', 0.03, 0.2, [0.75, 1.75, 0.85]), M = materiales(), vaina = new THREE.Group(); malla(new THREE.CylinderGeometry(0.0049, 0.0049, 0.0185, 16).rotateX(Math.PI / 2), M.laton, 0, 0, 0, vaina); malla(new THREE.SphereGeometry(0.0045, 16, 12).scale(1, 1, 1.7), M.cobre, 0, 0, -0.0095, vaina); g.add(vaina);
  const { c, lleno } = cargador(g, o.cargador, vaina, [[0.0028, 0.0172, -0.069], [-0.0036, 0.0098, -0.0705]]), bala = suelta(g, vaina), gat = gira(g, o.gatillo, [0, -0.026, 0.008]), sel = gira(g, o.selector, [0, -0.012, 0.024]), pal = gira(g, o.palanca, [0, 0.0415, 0]), cz = { v: 0 }, pz = { v: 0 };
  return { grupo: g, partes: o, armazon: o.armazon, piezasCorredera: [primera(o.palanca)], cargador: c, lleno, vacio: null, bala, corredera: { set z(v) { cz.v = v; o.cerrojo.position.z = v; }, get z() { return cz.v; } },
    palanca: { set z(v) { pz.v = v; pal.position.z = v; }, get z() { return pz.v; }, set v(x) { pal.rotation.z = -x * 0.62; } }, // v = 1: enganchada arriba en su muesca
    gatillo: { set v(x) { gat.rotation.x = x * 0.3; } }, martillo: { set v(x) {} }, selector: { set v(x) { sel.rotation.x = x > 1.5 ? 0.9 : 0.45; } }, mallaGatillo: primera(o.gatillo) };
}
/** Eje largo de una pieza alargada y cuánto mide. */
function largoDe(m) { const P = [], v = new V(), c = new V(), u = new V(0.6, 0.6, 0.5); m.updateWorldMatrix(true, true); m.traverse((o) => { if (o.isMesh) { const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) P.push(new V().fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld)); } }); for (const p of P) c.addScaledVector(p, 1 / P.length); for (let k = 0; k < 24; k++) { v.set(0, 0, 0); for (const p of P) { const d = p.clone().sub(c); v.addScaledVector(d, d.dot(u)); } u.copy(v.normalize()); } let a = 1e9, b = -1e9; for (const p of P) { const d = p.dot(u); a = Math.min(a, d); b = Math.max(b, d); } return { u, l: b - a }; }
export function mr133() {
  const { g, o } = abre('mr133', 'mr133', 0.05, 0.15, [0.75, 2.3, 0.8]), gat = gira(g, o.gatillo, [0, -0.014, 0.012]), ele = gira(g, o.elevador, [0, -0.008, -0.064]), cz = { v: 0 };
  malla(new THREE.SphereGeometry(0.0021, 20, 14), materiales().laton, 0, 0.0518, -0.7, g); malla(new THREE.CylinderGeometry(0.0009, 0.0012, 0.003, 12), materiales().laton, 0, 0.0498, -0.7, g); // punto de mira: una bolita de latón
  // el cartucho viene en diagonal: se busca su eje, se tumba con el culote hacia atrás y se pone en la boca del tubo
  const t = new THREE.Group(), b = new THREE.Box3().setFromObject(o.cartucho), m = b.getCenter(new V()), p = new THREE.Group(); o.cartucho.position.sub(m); p.add(o.cartucho); const eje = largoDe(o.cartucho); p.quaternion.setFromUnitVectors(eje.u, new V(0, 0, 1)); p.scale.setScalar(0.066 / eje.l); t.add(p); t.position.set(0, -0.0045, -0.19); const c = new THREE.Group(); c.add(t); g.add(c); const lleno = new THREE.Group(); lleno.name = 'lleno'; c.add(lleno);
  const bala = t.clone(true); bala.position.set(0, 0, 0); bala.visible = false; g.add(bala);
  return { grupo: g, partes: o, armazon: o.armazon, piezasCorredera: [primera(o.bomba)], cargador: c, lleno, vacio: null, bala, tubo: true, corredera: { set z(v) { cz.v = v; o.bomba.position.z = v; }, get z() { return cz.v; } }, palanca: { set z(v) {}, get z() { return 0; } }, elevador: { set v(x) { ele.rotation.x = x * 0.16; } },
    gatillo: { set v(x) { gat.rotation.x = x * 0.25; } }, martillo: { set v(x) {} }, selector: { set v(x) {} }, mallaGatillo: primera(o.gatillo) };
}
