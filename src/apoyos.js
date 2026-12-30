// Dónde se puede dejar algo encima de un mueble. Se mide la malla de verdad: una rejilla de 2,5 cm por modelo, con las alturas de lo que mira hacia arriba y las de todo lo demás.
// Así una lata va sobre la balda y no en el aire, y no se mete en la tetera que ya había. Sirve para cualquier mueble que esté en los lotes, sin apuntar nada a mano.
import * as THREE from 'three';

const V = THREE.Vector3, C = 0.025, PLANO = 0.93, hechas = new Map(), a = new V(), b = new V(), c = new V(), n = new V(), e1 = new V(), e2 = new V();
const clave = (i, k) => (i + 2048) * 4096 + k + 2048;
/** Rejilla de un modelo a su tamaño: { ups, todo }: por casilla, las alturas de lo llano y las de toda la malla. */
function rejilla(id, geos, e) {
  const kk = id + '|' + e.toFixed(3); if (hechas.has(kk)) return hechas.get(kk); const ups = new Map(), todo = new Map(), mete = (m, k, y) => { const l = m.get(k); if (!l) m.set(k, [y]); else if (!l.some((q) => Math.abs(q - y) < 0.004)) l.push(y); };
  for (const g of geos) {
    const p = g.attributes.position, ix = g.index, t = ix ? ix.count : p.count; for (let i = 0; i < t; i += 3) {
      const [A, B, D] = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); a.fromBufferAttribute(p, A).multiplyScalar(e); b.fromBufferAttribute(p, B).multiplyScalar(e); c.fromBufferAttribute(p, D).multiplyScalar(e); e1.subVectors(b, a); e2.subVectors(c, a); n.crossVectors(e1, e2); const s = n.length(); if (s < 1e-9) continue; const sube = n.y / s > PLANO;
      const u = Math.min(200, Math.max(1, Math.ceil(e1.length() / (C * 0.7)))), v = Math.min(200, Math.max(1, Math.ceil(e2.length() / (C * 0.7)))); for (let q = 0; q <= u; q++) for (let w = 0; w <= v; w++) { const f = q / u, h = w / v; if (f + h > 1.0001) break; const y = a.y + e1.y * f + e2.y * h, k = clave(Math.round((a.x + e1.x * f + e2.x * h) / C), Math.round((a.z + e1.z * f + e2.z * h) / C)); mete(todo, k, y); if (sube) mete(ups, k, y); }
    }
  }
  const r = { ups, todo }; hechas.set(kk, r); return r;
}
/** Nada de la malla entre dos alturas, en un círculo. */
function vacio(R, x, z, r, y0, y1) { const i0 = Math.round(x / C), k0 = Math.round(z / C), m = Math.ceil(r / C); for (let i = -m; i <= m; i++) for (let k = -m; k <= m; k++) { if (Math.hypot(i, k) * C > r + C * 0.5) continue; const l = R.todo.get(clave(i0 + i, k0 + k)); if (l) for (const y of l) if (y > y0 && y < y1) return false; } return true; }
function llano(R, x, z, r, y) { const i0 = Math.round(x / C), k0 = Math.round(z / C), m = Math.ceil(r / C); for (let i = -m; i <= m; i++) for (let k = -m; k <= m; k++) { if (Math.hypot(i, k) * C > r + C * 0.25) continue; const l = R.ups.get(clave(i0 + i, k0 + k)); if (!l || !l.some((q) => Math.abs(q - y) < 0.007)) return false; } return true; }
const RADIOS = [0.05, 0.08, 0.11, 0.15, 0.2], ALTOS = [0.1, 0.16, 0.25, 0.4];
/** Los sitios llanos de un modelo: [{ x, y, z, r, h }], con lo que cabe en cada uno. */
function sitios(R) {
  if (R.sitios) return R.sitios; const l = []; for (const [k, ys] of R.ups) { const i = Math.floor(k / 4096) - 2048, j = (k % 4096) - 2048; if (i % 3 || j % 3) continue; const x = i * C, z = j * C; for (const y of ys) { let r = 0, h = 0; for (const q of RADIOS) { if (!llano(R, x, z, q, y) || !vacio(R, x, z, q, y + 0.012, y + ALTOS[0])) break; r = q; } if (!r) continue; for (const q of ALTOS) { if (!vacio(R, x, z, r, y + 0.012, y + q)) break; h = q; } l.push({ x, y, z, r, h }); } } return (R.sitios = l);
}
export class Apoyos {
  /** lotes: los del barrio, ya volcados. quiere: { modelo: clase }, en qué muebles se deja algo y de qué clase es cada uno. */
  constructor(lotes, quiere) {
    this.g = new Map(); for (const f of lotes.f) { const m = /^([^/]+)\/([^/]*)\/\d+\/(.*)$/.exec(f.clave), k = m ? `${m[1]}/${m[2]}/${m[3]}` : f.clave; if (!this.g.has(k)) this.g.set(k, { k, id: m ? m[1] : k, geos: [], f }); this.g.get(k).geos.push(f.geo); }
    this.celdas = new Map(); this.l = []; for (const g of this.g.values()) { const { f } = g; for (let i = 0; i < f.n; i++) { const r = f.e[i * 6 + 3]; if (r > 2.2) continue; const m = f.m.subarray(i * 16, i * 16 + 16), e = Math.hypot(m[0], m[1], m[2]), q = { g, x: m[12], y: m[13], z: m[14], e, c: m[0] / e, s: m[8] / e, recto: Math.abs(m[5] / e - 1) < 0.002, cx: f.e[i * 6], cy: f.e[i * 6 + 1], cz: f.e[i * 6 + 2], r }; const k = Math.floor(q.cx / 3) + ',' + Math.floor(q.cz / 3); if (!this.celdas.has(k)) this.celdas.set(k, []); this.celdas.get(k).push(q); if (quiere[g.id] && q.recto) this.l.push({ q, clase: quiere[g.id] }); } }
  }
  R(q) { return rejilla(q.g.k, q.g.geos, q.e); }
  /** Al sistema del mueble: solo está girado sobre su eje. */
  local(q, x, z) { const dx = x - q.x, dz = z - q.z; return [dx * q.c - dz * q.s, dx * q.s + dz * q.c]; }
  mundo(q, s) { return new V(q.x + s.x * q.c + s.z * q.s, q.y + s.y, q.z - s.x * q.s + s.z * q.c); }
  /** Los sitios de un mueble donde cabe algo de radio r y alto h. */
  de(q, r, h) { return sitios(this.R(q)).filter((s) => s.r >= r && s.h >= h); }
  /** Nada de lo que hay alrededor estorba en ese hueco. */
  libre(p, r, h, yo) {
    const i = Math.floor(p.x / 3), k = Math.floor(p.z / 3); for (let u = -1; u <= 1; u++) for (let w = -1; w <= 1; w++) for (const q of this.celdas.get(i + u + ',' + (k + w)) || []) {
      if (q === yo || Math.hypot(q.cx - p.x, q.cz - p.z) > q.r + r || q.cy + q.r < p.y || q.cy - q.r > p.y + h) continue; if (!q.recto) return false; const [x, z] = this.local(q, p.x, p.z); if (!vacio(this.R(q), x, z, r + 0.01, p.y - q.y + 0.006, p.y - q.y + h)) return false;
    } return true;
  }
}
