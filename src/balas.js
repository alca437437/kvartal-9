// Lo que hace una bala tuya desde que sale: atraviesa lo fino, pierde fuerza, rebota de refilón y sigue. Cada material cuesta lo suyo por metro,
// y cada arma lleva una penetración (`pasa` en TIPOS, en metros de madera). Las de los soldados no atraviesan nada: que te den a través de una puerta no tiene gracia.
import * as THREE from 'three';
const V = THREE.Vector3;
/** Cuánto cuesta un metro de cada cosa, contando la madera como 1. Un cuerpo gasta lo que 20 cm de madera. */
export const DUREZA = { madera: 1, nieve: 3.2, metal: 14, hormigon: 6, asfalto: 9 }, CUERPO = 0.2;
/** De qué se rebota, y con qué inclinación como mucho (coseno con la perpendicular). */
const RESBALA = { metal: [0.5, 0.8], hormigon: [0.3, 0.5], asfalto: [0.3, 0.6] };

/** Por dónde sale de una caja un rayo que ya está dentro: metros desde `o`. */
function salida(o, d, c) {
  const wx = o.x - c.x, wz = o.z - c.z, p = [wx * c.c - wz * c.s, o.y, wx * c.s + wz * c.c], v = [d.x * c.c - d.z * c.s, d.y, d.x * c.s + d.z * c.c], a = [-c.hx, c.y0, -c.hz], b = [c.hx, c.y1, c.hz]; let t = Infinity;
  for (let i = 0; i < 3; i++) if (Math.abs(v[i]) > 1e-9) t = Math.min(t, Math.max((a[i] - p[i]) / v[i], (b[i] - p[i]) / v[i])); return t;
}
/** La caja que para balas en la que cae un punto, si cae en alguna: los muros van a trozos y al salir de uno se puede estar en el siguiente. */
function dentro(m, p) { for (const c of m.celdas.get(Math.floor(p.x / 8) * 4096 + Math.floor(p.z / 8)) || []) { if (!c.bala || p.y < c.y0 || p.y > c.y1) continue; const x = p.x - c.x, z = p.z - c.z; if (Math.abs(x * c.c - z * c.s) <= c.hx && Math.abs(x * c.s + z * c.c) <= c.hz) return c; } return null; }
/** Intenta cruzar lo que hay desde el punto de entrada. Devuelve { p, resta } al otro lado, o null si se queda dentro. */
export function cruza(m, p, d, caja, pasa) {
  const q = p.clone().addScaledVector(d, 0.002); let c = caja;
  for (let n = 0; n < 5 && c; n++) { const t = salida(q, d, c); if (!(t < 3)) return null; pasa -= t * (DUREZA[c.mat] ?? 6); if (pasa <= 0) return null; q.addScaledVector(d, t + 0.003); c = dentro(m, q); }
  return c || q.y < 0.02 ? null : { p: q, resta: pasa };
}
/** Hacia dónde sale rebotada, o null. */
export function rebota(d, n, mat, azar = Math.random) {
  const R = RESBALA[mat], co = -(d.x * n.x + d.y * n.y + d.z * n.z); if (!R || co > R[0] || azar() > R[1]) return null; const q = () => (azar() - 0.5) * 0.16;
  return new V(d.x + n.x * co * 1.7 + q(), d.y + n.y * co * 1.7 + q(), d.z + n.z * co * 1.7 + q()).normalize();
}
/** Sigue una bala hasta que se para. `blanco(o, d, max, ya)` = el cuerpo más cercano, { e, h } o null; avisa con `da(blanco, punto, d, fuerza)` y `choca(punto, normal, material, d, caja, fuerza, sale)`.
 *  `tramo(a, b, n, d)` = cada trecho recto que recorre. Devuelve los metros del primer trecho. */
export function vuela(m, o, d, { pasa = 0.1, largo = 160, blanco, da, choca, tramo }) {
  let fuerza = 1, primero = null; const ya = new Set(); o = o.clone(); d = d.clone();
  for (let n = 0; n < 6 && fuerza > 0.15; n++) {
    const pared = m.rayo(o, d, largo), max = pared ? pared.t : largo, b = blanco(o, d, max, ya), t = b ? b.h.t : max, p = o.clone().addScaledVector(d, t); primero ??= t; tramo?.(o, p, n, d);
    if (b) { ya.add(b.e); da(b, p, d, fuerza); pasa -= CUERPO; if (pasa <= 0) break; fuerza *= 0.6; o = p.addScaledVector(d, 0.12); largo -= t; continue; }
    if (!pared) break; const N = new V(pared.nx, pared.ny, pared.nz), mat = pared.caja ? pared.caja.mat || 'hormigon' : null; choca(p, N, mat, d, pared.caja, fuerza, false);
    const r = rebota(d, N, mat ?? 'asfalto'); if (r) { fuerza *= 0.45; pasa *= 0.3; d = r; o = p.addScaledVector(N, 0.02); largo = Math.min(largo - t, 60); continue; }
    if (!pared.caja) break; const x = cruza(m, p, d, pared.caja, pasa); if (!x) break; fuerza *= 0.35 + 0.65 * (x.resta / pasa); pasa = x.resta; choca(x.p, d, mat, d, pared.caja, fuerza, true); o = x.p; largo -= t;
  }
  return primero ?? 0;
}
