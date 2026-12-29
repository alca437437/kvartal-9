// El pulgar trabaja siempre: o apoya enfrente de los dedos en lo que cogen, o pellizca contra el índice, o abraza el puño por fuera. Va casi recto.
// Ángulos: [cierra, abre, nudillo, punta] y, aparte, `palma` = cuánto baja su base hacia la palma.
import * as THREE from 'three';
const V = THREE.Vector3, LARGOS = ['index', 'middle', 'ring', 'pinky'], lim = THREE.MathUtils.clamp, MARGEN = [[-0.7, 0.9], [-0.8, 0.8], [-0.2, 0.6], [-0.15, 0.5], [-0.8, 0.8]], linea = new THREE.Line3(), q = new V();
export const sitio = (m, h, v = new V()) => v.setFromMatrixPosition(m.local[h]);
export const pon = (m, a, x) => { a.thumb = x.slice(0, 4); a.palma = x[4]; m.dedos(a); return a; };
/** Segmentos de los otros cuatro dedos tal como están. */
export const falanges = (m) => LARGOS.flatMap((d) => [0, 1, 2].map((k) => [sitio(m, `${d}_${k}`), sitio(m, k < 2 ? `${d}_${k + 1}` : d + '_end')]));
export const lejos = (S, p) => { let b = 1; for (const [s, e] of S) { linea.set(s, e).closestPointToPoint(p, true, q); b = Math.min(b, q.distanceTo(p)); } return b; };
/** Puntos del pulgar: [nudillo, media, articulación, yema, punta]. */
export const puntos = (m) => { const a = sitio(m, 'thumb_1'), b = sitio(m, 'thumb_2'), c = sitio(m, 'thumb_end'); return [a, a.clone().lerp(b, 0.5), b, b.clone().lerp(c, 0.6), c]; };
/** Lo que cuesta una postura rara: doblarlo mucho, estirarlo hacia atrás o forzar la base. */
const raro = (x) => 0.02 * (Math.max(0, x[2] - 0.25) + Math.max(0, x[3] - 0.2)) + 0.03 * (Math.max(0, -x[2]) + Math.max(0, -x[3])) + 0.0015 * (x[1] * x[1] + x[4] * x[4]);
/** Baja por la cuesta desde varias salidas. */
export function ajusta(m, a, cuesta, salidas) {
  let mejor = null, mc = 1e9; const val = (x) => { pon(m, a, x); return cuesta(puntos(m)) + raro(x); };
  for (const s of salidas) { let x = [...s], c = val(x); for (let paso = 0.24; paso > 0.012; paso *= 0.55) for (let v = 0; v < 3; v++) { let ha = false; for (let k = 0; k < 5; k++) for (const g of [-1, 1]) { const y = [...x]; y[k] = lim(y[k] + g * paso, ...MARGEN[k]); const d = val(y); if (d < c) { c = d; x = y; ha = true; } } if (!ha) break; } if (c < mc) { mc = c; mejor = x; } }
  pon(m, a, mejor); return { a, coste: mc };
}
const SALIDAS = [[0, 0.1, 0.15, 0.1, 0], [0.4, -0.3, 0.2, 0.1, 0.2], [-0.2, 0.4, 0.1, 0.1, -0.3], [0.3, 0.3, 0.2, 0.15, 0.4]];
/** Con los dedos ya cerrados sobre la cosa, pone la yema del pulgar en la cara de enfrente. */
export function opone(m, vol, iO, a, izq = false) {
  m.dedos(a); const S = falanges(m), otra = sitio(m, 'index_end').add(sitio(m, 'middle_end')).multiplyScalar(0.5), w = new V(), en = (p) => { w.copy(p).applyMatrix4(iO); return vol.lee(w.x, w.y, w.z); };
  return ajusta(m, a, (P) => { let c = Math.abs(en(P[3]) - 0.0085); P.forEach((p, i) => { c += 4 * Math.max(0, [0.0095, 0.0095, 0.009, 0.0082, 0.0078][i] - en(p)) + 2 * Math.max(0, 0.017 - lejos(S, p)); }); return c + 0.6 * Math.max(0, en(P[3].clone().lerp(otra, 0.5)) + 0.002); }, izq ? SALIDAS.map(([x, y, ...z]) => [x, -y, ...z]) : SALIDAS).a;
}
