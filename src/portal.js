// Los portales por dentro: zaguán, escalera de dos tramos con sus rellanos, puertas, pisos en los que se entra, trastos y botín.
// Todo va en coordenadas del hueco: x a lo largo de la fachada (0 = eje de la puerta), y desde el suelo del zaguán, z < 0 hacia dentro
// (z = 0 es la pared de los rellanos de arriba; el zaguán sigue hasta z = E, detrás de la puerta de la calle).
// Hay unas pocas plantillas por sistema de paneles, con todo puesto siempre igual: así su luz se puede calcular de antemano (tools/horno, horno.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, azar, lienzo } from './taller.js';
import { modulo, piezas, texturas, imagenes } from './carga.js';
import { horneado, repartirLuz } from './horno.js';
import { cantos, ponCantos } from './relieve.js';
import { enseres, papel, pasamanos, persianaRota } from './consultorio.js';
import { piso, cascotes, manto, lamina, SALA } from './piso.js';

const V = THREE.Vector3, PI = Math.PI;
export const HUECO = { x0: -3.2, x1: 1, E: 1.4, fondo: -5.7, hp: 2.72, pisos: 4 }; // cuatro plantas: zaguán y tres rellanos; más arriba, reja. En los bloques de tres plantas, una menos (BAJA)
const { x0: X0, x1: X1, E, fondo: ZF, hp: HP } = HUECO, LOSA = 0.18, ZR = -2.5, ZM = -4.46, XE = -0.75, XA = -1.9, XB = -2, YM = HP / 2, ALZA = HP / 16, HUELLA = 0.28, FRISO = 1.45, [ZP0, ZP1] = SALA.puerta, ZP = (ZP0 + ZP1) / 2;
let suerte = azar(4129); export const reparte = (s) => { suerte = azar(s); mazo = []; };

/** Qué hay en cada plantilla: pisos abiertos [lado, planta, tipo] y lo que da cada bombilla (0 = rota, solo en el zaguán, donde entra la luz de la calle; las flojas están para que ningún rellano se quede a oscuras). */
const FLOJA = 0.75, DESCANSO = 0.6;
export const PLANTAS = [
  { pisos: [], luz: [1, FLOJA, 1, 1] },
  { pisos: [['der', 1, 'b'], ['der', 3, 'a']], luz: [0, 1, FLOJA, 1] },
  { pisos: [['izq', 1, 'a'], ['izq', 2, 'b']], luz: [1, 1, 1, FLOJA] },
  { pisos: [['izq', 1, 'b'], ['der', 2, 'a'], ['izq', 3, 'b']], luz: [1, 1, FLOJA, 1] },
  { pisos: [], luz: [1, FLOJA, 1], plantas: 3 },
];
export const BAJA = 4; // la de los bloques de tres plantas: con cuatro, el tejado la cortaba por la mitad
export const CLAVES = ['a', 'b'].flatMap((k) => PLANTAS.map((_, n) => k + n));

// --- la cáscara: paredes partidas en cuadros de un palmo, para que la luz horneada tenga dónde caer -------------------------------------------
const ESC = { pared: 2.6, yeso: 2.8, suelo: 1.6, hierro: 1.6, flores: 0.87, cal: 2, parque: 1.25, papelViejo: 2.38, tarima: 1.67, marcoa: 1.4, marcob: 1.4 };
const ALB = { pared: [0.09, 0.12, 0.1], yeso: [0.3, 0.27, 0.23], suelo: [0.15, 0.14, 0.12], hierro: [0.08, 0.05, 0.04], flores: [0.42, 0.33, 0.19], cal: [0.7, 0.67, 0.6], parque: [0.25, 0.13, 0.06], papelViejo: [0.2, 0.16, 0.12], tarima: [0.16, 0.08, 0.03], marcoa: [0.6, 0.57, 0.5], marcob: [0.35, 0.32, 0.26] }; // con qué color rebota la luz
class Malla {
  constructor(clave) { this.l = []; this.clave = clave; this.esc = ESC[clave] || 2; this.planos = []; }
  /** Cuadrilátero a-b-c-d en sentido contrario al reloj visto desde donde se ve. UV en metros. */
  quad(a, b, c, d, esc = null, paso = 0.21) {
    esc ??= this.esc; const A = new V(...a), B = new V(...b), C = new V(...c), D = new V(...d), n = B.clone().sub(A).cross(D.clone().sub(A)).normalize(), nu = Math.max(1, Math.ceil(Math.max(A.distanceTo(B), D.distanceTo(C)) / paso)), nv = Math.max(1, Math.ceil(Math.max(A.distanceTo(D), B.distanceTo(C)) / paso)), cen = A.clone().add(B).add(C).add(D).multiplyScalar(0.25), p = [], h = [], uv = [], no = [], ix = [], q = new V(), w = new V();
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; q.copy(A).lerp(B, u); w.copy(D).lerp(C, u); q.lerp(w, v); const { x, y, z } = q; p.push(x, y, z); no.push(n.x, n.y, n.z); uv.push(...(Math.abs(n.y) > 0.7 ? [x / esc, z / esc] : Math.abs(n.x) > Math.abs(n.z) ? [z / esc, y / esc] : [x / esc, y / esc])); w.copy(cen).sub(q); const l = w.length(); q.addScaledVector(w, Math.min(0.03, l * 0.4) / (l || 1)); h.push(q.x, q.y, q.z); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('hor', new THREE.Float32BufferAttribute(h, 3)); g.setIndex(ix); g.userData.plano = this.planos.length; g.userData.lados = [A, B, C, D]; this.l.push(g); this.planos.push([a, b, c, d]);
  }
  /** Pared vertical entre dos puntos de la planta, vista con `a` a la izquierda. */
  pared(a, b, y0, y1, esc) { this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], esc); }
  /** Lo mismo con huecos: [de, a, y0, y1], en metros desde `a`. */
  muro(a, b, y0, y1, huecos = []) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), en = (t) => [a[0] + ((b[0] - a[0]) * t) / L, a[1] + ((b[1] - a[1]) * t) / L], corta = (l, x, y) => [...new Set([x, y, ...l.filter((v) => v > x + 1e-4 && v < y - 1e-4)])].sort((p, q) => p - q);
    const T = corta(huecos.flatMap((h) => [h[0], h[1]]), 0, L); for (let i = 0; i < T.length - 1; i++) { const m = (T[i] + T[i + 1]) / 2, hs = huecos.filter((h) => m > h[0] && m < h[1]), Y = corta(hs.flatMap((h) => [h[2], h[3]]), y0, y1); for (let j = 0; j < Y.length - 1; j++) { const n = (Y[j] + Y[j + 1]) / 2; if (!hs.some((h) => n > h[2] && n < h[3])) this.pared(en(T[i]), en(T[i + 1]), Y[j], Y[j + 1]); } }
  }
  suelo(x0, x1, z0, z1, y, esc, paso) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], esc, paso); }
  techo(x0, x1, z0, z1, y, esc, paso) { this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], esc, paso); }
  caja(x0, x1, y0, y1, z0, z1, esc = null) {
    esc ??= this.esc; const c = (q) => Math.max(1, Math.ceil(q / 0.33)), g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, c(x1 - x0), c(y1 - y0), c(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); Math.abs(n.getY(i)) > 0.5 ? uv.setXY(i, x / esc, z / esc) : Math.abs(n.getX(i)) > 0.5 ? uv.setXY(i, z / esc, y / esc) : uv.setXY(i, x / esc, y / esc); } this.l.push(g);
  }
  tubo(a, b, r, lados = 6) { const p = new V(...a), q = new V(...b), d = q.clone().sub(p), l = d.length(); this.l.push(new THREE.CylinderGeometry(r, r, l, lados, 1).applyMatrix4(new THREE.Matrix4().compose(p.add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.divideScalar(l)), new V(1, 1, 1)))); }
  /** Tramo de escalera macizo: perfil dentado por arriba e inclinado por debajo. sz = −1 si sube hacia dentro. */
  tramo(x0, x1, z0, y0, sz) {
    const n = 7, P = [[0, y0]]; for (let j = 1; j <= n; j++) P.push([(j - 1) * HUELLA, y0 + j * ALZA], [j * HUELLA, y0 + j * ALZA]); P.push([n * HUELLA, y0 + YM - LOSA], [0.3, y0 - 0.02 - (y0 > 1 ? 0.02 : 0)], [0, y0 - (y0 > 1 ? 0.12 : 0)]);
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(P.map((q) => new THREE.Vector2(...q))), { depth: x1 - x0, bevelEnabled: false }), p = g.attributes.position, m = g.attributes.normal, uv = g.attributes.uv; // (u, y, prof) → (x, y, z)
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), y = p.getY(i), w = p.getZ(i), nu = m.getX(i), ny = m.getY(i), nw = m.getZ(i), x = sz < 0 ? x0 + w : x1 - w, z = z0 + sz * u; p.setXYZ(i, x, y, z); m.setXYZ(i, sz < 0 ? nw : -nw, ny, sz * nu); Math.abs(nw) > 0.5 ? uv.setXY(i, z / 1.6, y / 1.6) : uv.setXY(i, x / 1.6, (Math.abs(ny) > 0.5 ? z : y) / 1.6); }
    g.setIndex([...Array(p.count).keys()]); this.l.push(g);
  }
  /** Todo junto. `hor` = dónde se mide la luz de cada vértice: algo separado de la pared y de las esquinas. */
  geo() { const w = new V(); for (const g of this.l) { const c = this.cantos?.[g.userData.plano], p = g.attributes.position; if (c?.some(Boolean)) { const [A, B, , D] = g.userData.lados, u = B.clone().sub(A), v = D.clone().sub(A), lu = u.length(), lv = v.length(); u.divideScalar(lu); v.divideScalar(lv); ponCantos(g, (i) => { w.fromBufferAttribute(p, i).sub(A); const s = w.dot(u), t = w.dot(v); return [c[0] ? s : null, c[1] ? lu - s : null, c[2] ? t : null, c[3] ? lv - t : null]; }); } else ponCantos(g); }
    for (const g of this.l) { if (g.attributes.hor) continue; const p = g.attributes.position, n = g.attributes.normal, h = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { h[i * 3] = p.getX(i) + n.getX(i) * 0.012; h[i * 3 + 1] = p.getY(i) + n.getY(i) * 0.012; h[i * 3 + 2] = p.getZ(i) + n.getZ(i) * 0.012; } g.setAttribute('hor', new THREE.BufferAttribute(h, 3)); } return mergeGeometries(this.l); }
}
/** Pared con friso de pintura, raya y revoco encima. */
const pintada = (m, a, b, techo = HP, h = []) => { m.pared.muro(a, b, 0, FRISO, h); m.hierro.muro(a, b, FRISO, FRISO + 0.045, h); m.yeso.muro(a, b, FRISO + 0.045, techo, h); };
/** Franja de pintura que sigue a un tramo, pegada a la pared: de (za, ya) a (zb, yb). */
const franja = (m, x, za, ya, zb, yb, mira) => { const e = 0.005 * mira, f = (q, y0, y1, k) => { const A = [x + e * k, ya + y0, za], B = [x + e * k, yb + y0, zb], C = [x + e * k, yb + y1, zb], D = [x + e * k, ya + y1, za]; q.quad(...((zb - za) * mira < 0 ? [A, B, C, D] : [B, A, D, C])); }; f(m.pared, -0.1, FRISO, 1); f(m.hierro, FRISO, FRISO + 0.045, 1.3); };

/** Una planta de la escalera. abre = lados con el piso abierto. */
function planta(m, i, tExt, abre, N) {
  const S = m.suelo, z1 = i ? 0 : E, reja = i === N - 1;
  if (i) { S.suelo(X0, X1, ZR, 0, 0, 1.6); S.quad([XE, -LOSA, ZR], [X0, -LOSA, ZR], [X0, 0, ZR], [XE, 0, ZR], 1.6); m.yeso.techo(X0, X1, ZR, 0, -LOSA); pintada(m, [X1, 0], [X0, 0]); }
  else { // zaguán: llega hasta la puerta de la calle
    S.suelo(X0, X1, ZF, E, 0, 1.6); const H = tExt, a = 0.6, h = H - 0.06; m.yeso.techo(X0, X1, 0, E, H); if (H < HP - LOSA - 0.01) m.yeso.pared([X1, 0], [X0, 0], H, HP);
    for (const [p, q] of [[X1, a], [-a, X0]]) { m.pared.pared([p, E], [q, E], 0, FRISO); m.hierro.pared([p, E], [q, E], FRISO, FRISO + 0.045); m.yeso.pared([p, E], [q, E], FRISO + 0.045, H); } m.yeso.pared([a, E], [-a, E], h, H);
    m.yeso.pared([a, E], [a, E + 0.22], 0, h); m.yeso.pared([-a, E + 0.22], [-a, E], 0, h); S.suelo(-a, a, E, E + 0.3, 0, 1.6);
  }
  pintada(m, [X0, z1], [X0, ZR], HP, abre.has('izq') ? [[z1 - ZP1, z1 - ZP0, -1, SALA.dintel]] : []); pintada(m, [X1, ZR], [X1, z1], HP, abre.has('der') ? [[ZP0 - ZR, ZP1 - ZR, -1, SALA.dintel]] : []); pintada(m, [XE, ZR], [X1, ZR]); // izquierda, derecha y frente del ascensor
  m.yeso.pared([X0, ZR], [X0, ZF], 0, HP); m.yeso.pared([XE, ZF], [XE, ZR], 0, HP); m.yeso.pared([X0, ZF], [XE, ZF], 0, HP); // caja de la escalera
  franja(m, XE, ZR, 0.1, ZM, YM, -1); franja(m, X0, ZM, YM, ZR, HP, 1); franja(m, X0, ZF, YM, ZM, YM, 1); franja(m, XE, ZM, YM, ZF, YM, -1);
  m.pared.pared([X0, ZF + 0.005], [XE, ZF + 0.005], YM, YM + FRISO); m.hierro.pared([X0, ZF + 0.007], [XE, ZF + 0.007], YM + FRISO, YM + FRISO + 0.045);
  S.tramo(XA, XE, ZR, 0, -1); S.suelo(X0, XE, ZF, ZM, YM, 1.6); S.techo(X0, XE, ZF, ZM, YM - LOSA, 1.6); S.quad([X0, YM - LOSA, ZM], [XE, YM - LOSA, ZM], [XE, YM, ZM], [X0, YM, ZM], 1.6); S.tramo(X0, XB, ZM, YM, 1);
  // barandilla del ojo de la escalera
  const x = (XA + XB) / 2, R = m.hierro, H = 0.92, L = [[[x, ALZA, ZR - 0.05], [x, YM, ZM - 0.02]], [[x, YM + ALZA, ZM + 0.05], [x, HP, ZR + 0.02]]];
  for (const [a, b] of L) { const en = (k, h) => a.map((q, j) => q + (b[j] - q) * k + (j === 1 ? h : 0)); R.tubo(en(0, H), en(1, H), 0.026, 8); R.tubo(en(0, 0.1), en(1, 0.1), 0.012, 5); for (let k = 0; k <= 14; k++) R.tubo(en(k / 14, k % 7 ? 0.1 : -0.15), en(k / 14, H), k % 7 ? 0.0075 : 0.018, 5); }
  R.tubo([x, YM + H, ZM - 0.02], [x, YM + ALZA + H, ZM + 0.05], 0.026, 8);
  // bajante de basura con su trampilla, en el descansillo
  S.l.push(new THREE.CylinderGeometry(0.17, 0.17, HP, 18, 1, true).translate(-1, HP / 2, ZF + 0.25)); R.caja(-1.15, -0.85, YM + 0.75, YM + 1.05, ZF + 0.36, ZF + 0.47); R.caja(-1.18, -0.82, YM + 1.05, YM + 1.08, ZF + 0.34, ZF + 0.5); R.caja(-1.06, -0.94, YM + 0.98, YM + 1, ZF + 0.47, ZF + 0.5);
  if (reja) { for (let k = 0; k <= 9; k++) R.tubo([XA - 0.02 + k * 0.127, 0, ZR - 0.06], [XA - 0.02 + k * 0.127, HP - LOSA, ZR - 0.06], 0.011, 6); for (const y of [0.05, 1.05, 2.1, HP - LOSA - 0.05]) R.caja(XA - 0.04, XE, y - 0.02, y + 0.02, ZR - 0.075, ZR - 0.045); R.caja(-1.42, -1.28, 1.02, 1.2, ZR - 0.1, ZR - 0.02); m.yeso.techo(X0, X1, ZF, ZR, HP); m.yeso.techo(X0, X1, ZR, 0, HP - LOSA); }
}

/** Entrada del modelo sin la puerta ni el porche que traía hacia dentro. */
let entradaA = null;
export function entradaAbierta() {
  if (entradaA) return entradaA; const { geo, mat } = modulo('panel_a', 'Entrance_02'), p = geo.attributes.position, ix = geo.index.array, fuera = [], hoja = [];
  for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]], z = t.map((k) => p.getZ(k)), x = t.map((k) => p.getX(k)), y = t.map((k) => p.getY(k)); if (Math.min(...z) < -0.04 || (Math.min(...x) > 0.1 && Math.min(...z) < 0 && Math.max(...y) > 1.3)) continue; (Math.min(...x) > 0.8 && Math.max(...x) < 1.86 && Math.min(...z) > 0.225 && Math.max(...z) < 0.24 ? hoja : fuera).push(...t); }
  const g = geo.clone(); g.setIndex(fuera); // la hoja: cara, revés y cantos, con la bisagra en el origen
  const h = geo.clone(); h.setIndex(hoja); const a = h.toNonIndexed().translate(-1.85, -1.28, -0.23), b = a.clone().translate(0, 0, 0.045), q = b.index ? b : b; { const n = q.attributes.normal; for (let i = 0; i < n.count; i++) n.setZ(i, 1); for (const at of Object.values(q.attributes)) { const s = at.itemSize, v = at.array; for (let i = 0; i < at.count; i += 3) for (let k = 0; k < s; k++) { const t = v[(i + 1) * s + k]; v[(i + 1) * s + k] = v[(i + 2) * s + k]; v[(i + 2) * s + k] = t; } } }
  return (entradaA = { geo: g, mat, hoja: mergeGeometries([a, b]), canto: new THREE.BoxGeometry(1.036, 2.13, 0.024).translate(-0.52, 1.07, 0.0225) /* un centímetro por dentro de las dos caras: de lejos no se pisan */ });
}


// --- plantillas ---------------------------------------------------------------------------------------------------------------------------
const PINTURAS = [[0.62, 0.8, 0.68], [0.58, 0.72, 0.88], [0.98, 0.86, 0.6], [0.72, 0.86, 0.8], [0.92, 0.7, 0.58], [0.8, 0.82, 0.86]];
let hecho; // materiales: los mismos en todos los mapas
export function taller(o) {
  if (o.portal ??= hecho) return o.portal; const { std } = o, tex = (k, color = 0xffffff, ex = {}) => std({ ...texturas[k], color, roughness: 1, ...ex }), foto = (k, ex = {}) => std({ map: imagenes[k], roughness: 1, ...ex }), calca = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }, doble = { side: THREE.DoubleSide };
  const m = { pared: tex('desconchada', 0xc4d2c8), yeso: tex('yesoRoto', 0xb9b6ac), suelo: foto('terrazo', { roughness: 0.34, userData: { relieve: 'terrazo' } }), hierro: tex('chapa', 0x9a7c66), flores: tex('papelFlor', 0xf2dfb0, { roughness: 0.85, normalScale: new THREE.Vector2(0.5, 0.5) }), cal: std({ color: 0xe9e4d6, roughness: 1, userData: { relieve: 'pintura' } }), parque: tex('parque'), papelViejo: tex('papelViejo'), tarima: tex('tarima', 0xb8b0a4), marcoa: std({ color: 0xe0dacb, roughness: 0.5 }), marcob: tex('desconchada', 0xb9b3a4, { roughness: 0.8 }) };
  const cifras = lienzo(1024, 256, (g, w, h) => { g.fillStyle = 'rgba(38,40,44,.7)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 150px Bahnschrift, Arial'; ['', 'ет. 1', 'ет. 2', 'ет. 3'].forEach((t, i) => g.fillText(t, 128 + i * 256, h / 2, 236)); }, true);
  const vidrio = (on) => std(on ? { color: 0xfff0d0, emissive: 0xffd9a0, emissiveIntensity: 2.4 } : { color: 0x9a988f, roughness: 0.4 });
  const bola = new THREE.SphereGeometry(0.11, 16, 8, 0, PI * 2, PI / 2, PI / 2).scale(1, 0.9, 1), plafon = new THREE.CylinderGeometry(0.125, 0.125, 0.03, 18).translate(0, -0.015, 0), piso = (i) => { const g = lamina(0.62, 0.62), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / 4); return g; };
  const E = enseres(o); return (o.portal = hecho = { m, cifras, hojas: E.hojas, lama: E.lama, persiana: persianaRota(), madera: tex('tarima', 0x8a6a4a, { roughness: 0.6 }), soporte: std({ color: 0x2c2f31, roughness: 0.6, metalness: 0.4 }), piso: [0, 1, 2, 3].map(piso), on: vidrio(true), floja: std({ color: 0xffd9a0, emissive: 0xffa85a, emissiveIntensity: 1.3 }), off: vidrio(false), bola: bola.translate(0, -0.03, 0), plafon, blanco: o.mat.blanco, n: 0, hechas: {},
    alfombra: foto('alfombra'), tapiz: foto('tapiz'), alfombraCanto: std({ color: 0x2a1512, roughness: 1 }), visillo: std({ color: 0xf4f0e4, transparent: true, opacity: 0.42, roughness: 1, userData: { orden: 8 }, ...doble }) /* lo último, y con profundidad: así la oclusión cae sobre la tela y no sobre los radiadores de detrás */, cortina: std({ color: 0x8c4a34, roughness: 1, ...doble }), trapo: std({ color: 0x6f8478, roughness: 1, ...doble }), barra: std({ color: 0x5a4430, roughness: 0.6 }),
    cristal: std({ color: 0x0c1012, roughness: 0.04, transparent: true, opacity: 0.12, depthWrite: false, ...doble }), esquirla: std({ color: 0x1a2022, roughness: 0.05, transparent: true, opacity: 0.45, ...doble }), cascote: tex('cascote', 0xcfc6b6, { flatShading: false }), nieve: std({ ...texturas.nieve, color: 0xe4eaf2, roughness: 1 }), mugre: foto('mugre', calca), pintadas: ['pintada0', 'pintada1', 'pintada2'].map((k) => foto(k, calca)) });
}

const TRASTOS = { // [modelo, filtro, nombre, tabla, escala, giro]
  rellano: [['cardboard_box_01', null, 'Caja de un vecino', 'trastero', 1, 10], ['mesilla', null, 'Mesilla', 'mueble', 1, 0], ['alacena', null, 'Alacena', 'mueble', 1, 0], ['nevera_ussr', null, 'Nevera vieja', 'nevera', 1, 0], ['nevera', null, 'Nevera oxidada', 'nevera', 1, 0], ['lavadora', null, 'Lavadora', 'trastero', 1, 0], ['petate', null, 'Petate', 'petate', 1, 6], ['vintage_suitcase', '_01_', 'Maleta olvidada', 'maleta', 1, 12], ['caja_metal', null, 'Caja metálica', 'garaje', 1, 17], ['wooden_crate_01', null, 'Cajón de madera', 'trastero', 0.8, 6]],
  hueco: [['carrito', null, 'Cochecito', 'trastero'], ['cardboard_box_01', null, 'Cajas del trastero', 'trastero'], ['herramientas', null, 'Caja de herramientas', 'garaje'], ['wooden_crate_01', null, 'Cajón de madera', 'trastero'], ['metal_trash_can', null, 'Cubo de la portería', 'basura']],
};
const indexada = (g) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
/** Lo que se va apuntando de una plantilla: piezas que dibujar, planos en los que rebota la luz, luces, sólidos, botín, pisos y puestos. */
class Plantilla {
  constructor(T, kit, n) { Object.assign(this, { T, kit, n, x0: X0, x1: X1, hp: HP, fuera: kit === 'a' ? 1.78 : 1.14, piezas: [], planos: [], luces: [], solidos: [], botes: [], lamparas: [], huecos: [], pisos: [], puestos: [] }); }
  cascara(l) { return Object.fromEntries(l.map((k) => [k, new Malla(k)])); }
  cierra(m, y, { lejos }) { { const l = Object.values(m).flatMap((q) => q.planos), c = cantos(l); let k = 0; for (const q of Object.values(m)) q.cantos = q.planos.map(() => c[k++]); } for (const [k, q] of Object.entries(m)) { if (!q.l.length) continue; this.piezas.push({ geo: q.geo(), mat: horneado(this.T.m[k]), m: M(0, y, 0), lejos, cascara: true, horno: true, da: true, tinta: k === 'pared' || k === 'hierro' ? k : null }); for (const p of q.planos) this.planos.push({ p: p.map(([a, b, c]) => [a, b + y, c]), alb: ALB[k] }); } }
  /** Pieza hecha a medida. da = si tapa la luz al hornear */
  malla(geo, mat, m, { lejos = 26, da = true, horno = true, color = null } = {}) { this.piezas.push({ geo: indexada(geo), mat: horno ? horneado(mat) : mat, m, lejos, horno, da, color }); }
  suelta(geo, mat, m, op = {}) { this.malla(geo, mat, m, { horno: false, da: false, lejos: 60, ...op }); }
  /** Coloca un modelo apoyado en y, colgado (cuelga = altura del techo sobre el suelo de su planta) o pegado a una pared: [eje, dónde, hacia dónde]. Devuelve lo que ocupa. */
  pon(id, x, y, z, g, { nivel = 0, e = 1, rx = 0, filtro = null, solido = null, lejos = 0, tinte = null, color = null, pega = null, cuelga = null, hunde = 0, da = true } = {}) {
    const l = piezas(id, filtro), G = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((rx * PI) / 180, g, 0, 'YXZ')).multiply(new THREE.Matrix4().makeScale(e, e, e)), b = new THREE.Box3(), v = new V(); for (const { geo } of l) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(G)); }
    const c = b.getCenter(new V()), d = new V(x - c.x, cuelga === null ? y - b.min.y : nivel * HP + cuelga - b.max.y, z - c.z); if (pega) { const [eje, donde, s] = pega; d[eje] = donde - (s > 0 ? b.min : b.max)[eje] - s * hunde; } b.translate(d); const m = new THREE.Matrix4().makeTranslation(d.x, d.y, d.z).multiply(G), s = b.getSize(new V()), k = tinte ? null : color, tin = tinte && new THREE.Color(tinte).toArray();
    for (const { geo, mat } of l) this.piezas.push({ geo: indexada(geo), mat: horneado(mat, tin), m, lejos: lejos || (Math.max(s.x, s.y, s.z) > 0.8 ? 34 : 20), horno: true, da, color: k ? new THREE.Color(k).toArray() : null });
    if (solido ?? (s.y > 0.3 && !rx)) { const q = l.medidas; this.solidos.push({ x: d.x + c.x, z: d.z + c.z, y0: b.min.y, y1: b.max.y, hx: (q.x * e) / 2, hz: (q.z * e) / 2, g }); } return b;
  }
}

/** Una plantilla entera, en coordenadas del hueco. Se hace una vez y sirve para todos los mapas. */
export function plantilla(T, kit, n) {
  const clave = kit + n; if (T.hechas[clave]) return T.hechas[clave]; const P = (T.hechas[clave] = new Plantilla(T, kit, n)), D = PLANTAS[n], N = (P.plantas = D.plantas || HUECO.pisos), r = azar(911 + n * 53 + (kit === 'b' ? 7 : 0)), tira = (l) => l[Math.floor(r() * l.length)], techo = kit === 'a' ? HP - LOSA : 2.3, pared = { izq: ['x', X0, 1], der: ['x', X1, -1] };
  for (let i = 0; i < N; i++) { const m = P.cascara(['pared', 'yeso', 'suelo', 'hierro']); planta(m, i, techo, new Set(D.pisos.filter((q) => q[1] === i).map((q) => q[0])), N); P.cierra(m, i * HP, { lejos: i ? 16 : 80 }); }
  for (const [lado, nivel, tipo] of D.pisos) piso(P, { kit, lado, nivel, tipo });
  const bote = (...q) => P.botes.push(q), en = (x, y, z, g = 0) => M(x, y, z, g);
  for (let i = 0; i < N; i++) { const y = i * HP, abre = (l) => D.pisos.some((q) => q[0] === l && q[1] === i), on = D.luz[i], p = [-1.1, y + HP - LOSA, -1.2], tono = tira([0xffcf94, 0xffd9ab, 0xe6efff]);
    P.suelta(T.bola, on === 1 ? T.on : on ? T.floja : T.off, en(...p), { lejos: 40 }); P.suelta(T.plafon, T.blanco, en(...p), { lejos: 14 }); if (on) { P.luces.push({ t: 'b', pos: [p[0], p[1] - 0.3, p[2]], color: tono, flujo: 21 * on }); P.lamparas.push({ x: p[0], y: p[1] - 0.28, z: p[2], color: tono, fuerza: 5.5 * on, alcance: 7.5 }); }
    P.pon('ascensor', 0.2, y, ZR, 0, { nivel: i, pega: ['z', ZR, 1], hunde: 0.045, solido: false, lejos: 16 });
    for (const l of ['izq', 'der']) if (!abre(l)) { const q = tira(['puerta_a', 'puerta_c', 'puerta_d']); P.pon(q, 0, y, ZP, l === 'izq' ? PI / 2 : -PI / 2, { nivel: i, pega: pared[l], hunde: q === 'puerta_d' ? 0.13 : 0.02, solido: false, lejos: 16 }); }
    if (i) { for (const x of [-2.4, 0.15]) { const q = tira(['puerta_a', 'puerta_c', 'puerta_d']); P.pon(q, x, y, 0, PI, { nivel: i, pega: ['z', 0, -1], hunde: q === 'puerta_d' ? 0.13 : 0.02, solido: false, lejos: 16 }); } P.pon('caja_luz', -1.12, y + 1.42, 0, PI, { nivel: i, pega: ['z', 0, -1], solido: false, lejos: 14 }); bote(-1.12, y + 1.65, -0.1, 'Cuadro de contadores', 'electrico', 0.55); P.malla(T.piso[i], T.cifras, en(-1.12, y + 2.2, -0.012, PI), { da: false, lejos: 14 }); }
    if (i < N - 1) { const q = [-2, y + YM + HP - LOSA, (ZF + ZM) / 2]; P.suelta(T.bola, T.floja, en(...q), { lejos: 24 }); P.suelta(T.plafon, T.blanco, en(...q), { lejos: 14 }); P.luces.push({ t: 'b', pos: [q[0], q[1] - 0.3, q[2]], color: 0xffcf94, flujo: 21 * DESCANSO }); P.lamparas.push({ x: q[0], y: q[1] - 0.28, z: q[2], color: 0xffcf94, fuerza: 5.5 * DESCANSO, alcance: 5 }); // el plafón del descansillo: sin él, entre planta y planta no se veía nada
      P.pon('radiador', -2.05, y + YM + 0.12, ZF, 0, { nivel: i, pega: ['z', ZF, 1], tinte: 0xb9b1a0, solido: true, lejos: 14 }); bote(-1, y + YM + 0.9, ZF + 0.46, 'Bajante de basura', 'basura', 0.4); }
  }
  // zaguán: nieve que ha entrado por la puerta, buzones reventados, escombros y lo que han ido dejando
  P.pon('buzones_v', X0, 0.95, 0.42, PI / 2, { pega: pared.izq, solido: true, lejos: 30, color: 0xb3a79a }); bote(X0 + 0.25, 1.3, 0.42, 'Buzones', 'buzon', 1); P.pon('radiador', -2.0, 0.12, E, PI, { pega: ['z', E, -1], tinte: 0xb9b1a0, solido: true, lejos: 24 });
  P.pon('lavadora', X0, 0, -0.82, PI / 2 - 0.12, { pega: pared.izq, hunde: -0.05 }); bote(X0 + 0.3, 0.5, -0.82, 'Lavadora', 'trastero', 0.6); P.pon('trashbag', 0.7, 0, -0.95, 0.4, { solido: false }); P.pon('trashbag', 0.66, 0, -0.52, 2.3, { e: 0.8, solido: false }); bote(0.68, 0.35, -0.75, 'Bolsas de basura', 'basura', 0.7); P.pon('old_tyre', 0.6, 0, -0.12, 0.35, { rx: 90, solido: false }); P.pon('tele', -2.8, 0, 1.0, PI / 2 + 0.6, {}); P.pon('cardboard_box_01', -0.42, 0, -2.2, 0.4, {}); P.pon('taburete_b', -2.35, 0, -0.45, 0.9, { rx: 90, solido: false }); P.pon('dead_quiver_branch_01', 0.35, 0, -1.35, 0, { solido: false, e: 0.8 });
  { const w = [...Array(9)].map(() => [0.6 + r() * 2.4, 0.6 + r() * 2.4, r() * 6, 0.2 + r() * 0.8]); P.malla(manto(X0 + 0.01, X1 - 0.01, -1.6, E - 0.005, (x, z) => { const h = w.reduce((a, [q, u, f, k]) => a + Math.sin(x * q * 2 + z * u * 2 + f) * k * 0.01, 0), d = Math.hypot((x - 0.1) * 0.75, z - 1), b = Math.min(x - X0, X1 - x); return 0.16 * Math.exp(-d * d * 0.26) + 0.09 * Math.exp(-b * 3.2) * Math.exp(-Math.max(0, 0.6 - z) * 0.8) - 0.06 + h * 0.8; }), T.nieve, en(0, 0, 0), { lejos: 40 }); }
  P.malla(cascotes(r, [[-2.5, -2.0, 1, 110], [0.5, -1.9, 0.8, 80], [-1.2, -0.8, 1.8, 50]], [X0, X1, -2.45, E]), T.cascote, en(0, 0, 0), { lejos: 24 }); P.malla(lamina(3.6, 3.4, 0.3).rotateX(-PI / 2), T.mugre, en(-1.1, 0.006, -0.9), { da: false }); P.malla(lamina(1.5, 0.7), T.pintadas[0], en(X1 - 0.012, 1.72, -0.42, -PI / 2), { da: false, lejos: 40 }); P.malla(lamina(1.1, 0.52), T.pintadas[1], en(X0 + 0.012, HP + 1.7, -0.62, PI / 2), { da: false });
  { const [m, f, t, tabla] = tira(TRASTOS.hueco), b = P.pon(m, -2.65, 0, -3.2, m === 'carrito' ? PI + 0.2 : 0.15, { filtro: f }); bote(-2.65, Math.max(0.25, b.max.y * 0.6), -3.2, t, tabla, 1); if (r() < 0.6) P.pon('bici', -1.45, 0, ZF + 0.42, PI / 2 + 0.03, { solido: false }); else P.pon('cardboard_box_01', -1.5, 0, ZF + 0.45, 0.4, {}); if (m !== 'carrito') P.pon('trineo', -2.6, 0, -4.6, 0.1, { solido: false }); }
  // rellanos: un trasto con algo dentro, escombro y alguna bolsa en el descansillo
  const usados = new Set(); for (let i = 1; i < N; i++) { const y = i * HP; let q; do q = tira(TRASTOS.rellano); while (usados.has(q[0])); usados.add(q[0]); const [m, f, t, tabla, e, g] = q, b = P.pon(m, -1.14, y, 0, PI + (g * PI) / 180, { nivel: i, filtro: f, e, pega: ['z', 0, -1], hunde: -0.05 }); bote(-1.14, y + Math.max(0.2, (b.max.y - y) * 0.62), (b.min.z + b.max.z) / 2, t, tabla, 0.85); if (m === 'mesilla') P.pon('tele', -1.14, b.max.y, (b.min.z + b.max.z) / 2, PI + 0.1, { nivel: i, e: 0.8, solido: false });
    P.malla(cascotes(r, [[-0.4 + r() * 0.8, -0.5, 0.9, 40], [-2.6, -0.4, 0.7, 40]], [X0, X1, ZR + 0.05, -0.02]), T.cascote, en(0, y, 0), { lejos: 14 }); P.malla(lamina(3.4, 2.2, 0.3).rotateX(-PI / 2), T.mugre, en(-1.1, y + 0.005, -1.2), { da: false, lejos: 14 }); if (r() < 0.6) { const ym = y - YM; P.pon('trashbag', -2.85, ym, ZF + 0.35, r() * 6, { nivel: i, e: 0.8, solido: false, lejos: 14 }); bote(-2.85, ym + 0.3, ZF + 0.35, 'Bolsa de basura', 'basura', 0.8); }
    P.puestos.push({ clase: 'rellano', x: i % 2 ? 0.55 : -0.2, y, z: -0.6, g: Math.atan2(-2.6 - 0.2, -3.6), nivel: i }); }
  // en la pared: pasamanos de los dos tramos, el tablón de la comunidad, avisos y la tablilla de las lecturas
  { const barra = (a, b, n) => { const A = new V(...a), u = new V(...b).sub(A), l = u.length(), N0 = new V(n, 0, 0); u.divideScalar(l); const m0 = new THREE.Matrix4().makeBasis(u, N0.clone().cross(u), N0).setPosition(A.addScaledVector(u, l / 2)), [liston, hierros] = pasamanos(l); P.malla(liston, T.madera, m0, { lejos: 20 }); P.malla(hierros, T.soporte, m0, { lejos: 12, da: false }); };
    for (let i = 0; i < N - 1; i++) { const y = i * HP, H = 0.9; barra([XE - 0.004, y + YM + H, ZM - 0.02], [XE - 0.004, y + ALZA + H, ZR - 0.06], -1); barra([X0 + 0.004, y + HP + H, ZR + 0.02], [X0 + 0.004, y + YM + ALZA + H, ZM + 0.06], 1); }
    const q = azar(5077 + n * 31), hoja = (i, x, y, z, g, w = 0.2 + q() * 0.03) => P.malla(papel(i, w, (q() - 0.5) * 0.16), T.hojas, en(x, y, z, g), { da: false, lejos: 16 });
    P.pon('corcho', X0, 1.24, -0.68, PI / 2, { pega: pared.izq, solido: false, lejos: 24 }); hoja([3, 7, 0, 3, 7][n], X0 + 0.009, 1.62, 1.14, PI / 2); hoja(5, -0.58, 1.6, ZR + 0.009, 0);
    for (let i = 1; i < N; i++) { const y = i * HP; if ((i + n) % 2) { const m0 = en(-0.6, y + 1.5, -0.014, PI); for (const p of piezas('tablilla')) P.malla(p.geo, p.mat, m0.clone().multiply(new THREE.Matrix4().makeRotationX(PI / 2)), { da: false, lejos: 14 }); P.malla(papel(6, 0.17), T.hojas, m0.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.03, 0.014)), { da: false, lejos: 14 }); } else hoja([2, 4, 5][i - 1], -0.6, y + 1.52, -0.009, PI); hoja([4, 7, 1][(i + n) % 3], -1.58, y - YM + 1.5, ZF + 0.014, 0); if (i === 1 + (n % 3)) P.malla(papel(1, 0.2).rotateX(-PI / 2).rotateY(0.7), T.hojas, en(-1.95, y + 0.008, -1.72), { da: false, lejos: 12 }); } }
  P.luces.push({ t: 'p', pos: [0, 1.1, E - 0.02], u: [0.52, 0, 0], v: [0, 1, 0], n: [-0.1, -0.12, -1], color: 0xc2b8c0, flujo: 11 });
  repartirLuz(clave, P.piezas); return P;
}

/** Plantilla para un portal nuevo: casi siempre con algún piso abierto. */
let mazo = []; export const elige = () => { if (!mazo.length) mazo = [1, 2, 3, 3, 2, 1, 0].map((n) => [suerte(), n]).sort((a, b) => a[0] - b[0]).map((q) => q[1]); return mazo.pop(); };

/** Levanta el interior de un portal. base/giro = fachada; xd = eje de la puerta; zI = cara interior de la pared de la calle; umbral = suelo; k = ancho del módulo; n = plantilla. */
export function interior(o, base, giro, { kit, xd, zI, umbral, k, sy, n = 0 }) {
  const T = taller(o), { lotes, mundo } = o, id = T.n++, grupo = 'portal' + id, W = base.clone().multiply(M(xd, umbral + 0.004 /* sobre el umbral y los huecos de la fachada: a la misma altura, parpadeaban */, zI - E)), P = plantilla(T, kit, n), N = P.plantas, en = (x, y, z, g = 0, e = 1) => W.clone().multiply(M(x, y, z, g, e)), tinta = { pared: PINTURAS[(id * 5 + (id >> 2)) % PINTURAS.length], hierro: [1, 1, 1] };
  const fis = (x0, x1, y0, y1, z0, z1, op) => { const q = new V((x0 + x1) / 2, 0, (z0 + z1) / 2).applyMatrix4(W); mundo.caja(q.x, q.z, umbral + y0, umbral + y1, (x1 - x0) / 2, (z1 - z0) / 2, { giro, ...op }); };
  const mundoDe = (x, y, z) => new V(x, y, z).applyMatrix4(W), clave = 'h' + kit + n + '/'; P.piezas.forEach((p, i) => lotes.mete(clave + i, p.geoLuz || p.geo, p.mat, W.clone().multiply(p.m), !!p.cascara, { color: p.tinta ? tinta[p.tinta] : p.color, lejos: p.lejos, grupo }));
  for (const q of P.solidos) { const c = mundoDe(q.x, 0, q.z); mundo.caja(c.x, c.z, umbral + q.y0, umbral + q.y1, q.hx, q.hz, { giro: giro + q.g, mat: 'madera', marca: false, bala: !q.cristal }); }
  for (const [x, y, z, nombre, tabla, p] of P.botes) if (suerte() < p) o.dentro.push({ pos: mundoDe(x, y, z), nombre, tabla, sitio: 'portal' });
  for (const l of P.lamparas) o.lamparas.push({ pos: mundoDe(l.x, l.y, l.z), color: l.color, fuerza: l.fuerza, alcance: l.alcance });

  // sólidos: escalones, descansillos, losas, reja y barandilla
  for (let i = 0; i < N; i++) { const y = i * HP;
    if (i) fis(X0, X1, y - LOSA, y, ZR, 0);
    if (i < N - 1) { for (let j = 1; j <= 7; j++) { const a = y + j * ALZA, b = y + YM + j * ALZA; fis(XA, XE, Math.max(0, a - 0.36), a, ZR - j * HUELLA, ZR - (j - 1) * HUELLA); fis(X0, XB, b - 0.36, b, ZM + (j - 1) * HUELLA, ZM + j * HUELLA); } fis(X0, XE, y + YM - LOSA, y + YM, ZF, ZM); fis(-1.18, -0.82, y + YM, y + HP - 0.1, ZF, ZF + 0.44); }
  }
  const arriba = (N - 1) * HP; fis(XB, XA, 0, N * HP, ZM, ZR, { mat: 'metal', marca: false, bala: false, reja: true }); fis(XA - 0.05, XE, arriba, N * HP, ZR - 0.1, ZR - 0.02, { mat: 'metal', marca: false, bala: false, reja: true });
  fis(XE, X1, 0, N * HP, ZF, ZR); // caja del ascensor

  // puerta de la calle, abierta contra la pared
  const H = entradaAbierta(), hx = 0.52 * k, ang = 1.5 + suerte() * 0.16, hb = base.clone().multiply(M(xd + hx, 1.28 * sy, zI + 0.02, ang, [k, sy, 1])); lotes.mete('hoja', H.hoja, H.mat, hb, true, { grupo, lejos: 80 }); lotes.mete('canto', H.canto, o.mat.acero, hb, false, { grupo, lejos: 40 });
  fis(hx - 0.03, hx + 0.08, 0, 2.1, E - 1.04 * k, E, { mat: 'metal' });

  const c = mundoDe((X0 + X1) / 2, 0, (E + ZF) / 2); o.techosPortal.push([c.x, c.z, giro, (X1 - X0) / 2, (E - ZF) / 2 + 0.2, umbral + N * HP]); for (const [a, b, , , z0, z1] of P.huecos.filter((q) => q[1] - q[0] > 3)) { const q = mundoDe((a + b) / 2, 0, (z0 + z1) / 2); if (!o.techosPortal.some((t) => Math.hypot(t[0] - q.x, t[1] - q.z) < 1)) o.techosPortal.push([q.x, q.z, giro, (b - a) / 2, (z1 - z0) / 2, umbral + N * HP]); }
  const pies = [[0, E + 0.9], [0, -0.6], [-1.32, -1.9], [-1.32, ZM - 0.45], [-2.6, ZM - 0.45], [-2.6, -1.9]].map(([x, z]) => { const q = mundoDe(x, 0, z); return [q.x, q.z]; });
  return { ruta: pies, plantas: N, techo: umbral + N * HP, pisos: P.pisos, puestos: P.puestos.map((q) => { const p = mundoDe(q.x, q.y, q.z); return { clase: q.clase, tipo: q.tipo, nivel: q.nivel, x: p.x, y: p.y, z: p.z, giro: giro + q.g }; }), vacios: P.huecos.map(([a, b, y0, y1, z0, z1]) => [xd + a, xd + b, umbral + y0, umbral + y1, zI - E + z0, zI - E + z1]) };
}
