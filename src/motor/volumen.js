// El volumen de un arma como campo de distancias: a cuántos metros está cada punto de su superficie (negativo = dentro). Con él, manos y cargadores
// saben si tocan el arma y hacia dónde hay que apartarse. Se calcula una vez por arma; preguntar cuesta ocho lecturas.
import * as THREE from 'three';
const V = THREE.Vector3;
/** Triángulos visibles de `o` en el marco `inv`, saltando las ramas que diga `salta`. */
export function triangulos(o, inv, salta = () => false) {
  const l = [], ve = (q) => { if (!q.visible || salta(q)) return; if (q.isMesh && !q.material.transparent && !q.material.isShaderMaterial) { const p = q.geometry.attributes.position, ix = q.geometry.index, n = ix ? ix.count : p.count, m = inv.clone().multiply(q.matrixWorld); for (let i = 0; i < n; i++) l.push(new V().fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m)); } q.children.forEach(ve); }; ve(o); return l;
}
/** Recorre la superficie dejando un punto cada `s` metros como mucho. */
export function puntea(t, s, f) { const e = new V(); for (let i = 0; i < t.length; i += 3) { const A = t[i], B = t[i + 1], C = t[i + 2], n = Math.max(1, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), A.distanceTo(C)) / s)); for (let j = 0; j <= n; j++) for (let k = 0; k <= n - j; k++) f(e.set(0, 0, 0).addScaledVector(A, j / n).addScaledVector(B, k / n).addScaledVector(C, 1 - (j + k) / n)); } }
/** Una muestra por celda de `s` metros. */
export function muestras(t, s) { const m = new Map(); puntea(t, s, (e) => { const c = ((Math.round(e.x / s) + 512) * 1024 + Math.round(e.y / s) + 512) * 1024 + Math.round(e.z / s) + 512; if (!m.has(c)) m.set(c, e.clone()); }); return [...m.values()]; }

export class Volumen {
  constructor(tri, paso = 0.004, margen = 0.06) {
    const c = new THREE.Box3().setFromPoints(tri).expandByScalar(margen), s = c.getSize(new V()), N = (this.N = [s.x, s.y, s.z].map((x) => Math.ceil(x / paso) + 1)), [X, Y, Z] = N, G = new Uint8Array(X * Y * Z), id = (x, y, z) => (z * Y + y) * X + x; this.min = c.min; this.paso = paso;
    puntea(tri, paso * 0.6, (e) => { G[id(Math.round((e.x - c.min.x) / paso), Math.round((e.y - c.min.y) / paso), Math.round((e.z - c.min.z) / paso))] = 1; });
    const cola = new Int32Array(G.length); let a = 0, b = 1; cola[0] = 0; G[0] = 2; while (a < b) { const q = cola[a++], x = q % X, y = ((q / X) | 0) % Y, z = (q / X / Y) | 0; for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const x1 = x + i, y1 = y + j, z1 = z + k; if (x1 < 0 || y1 < 0 || z1 < 0 || x1 >= X || y1 >= Y || z1 >= Z) continue; const w = id(x1, y1, z1); if (!G[w]) { G[w] = 2; cola[b++] = w; } } } // 2 = aire que llega de fuera
    const f1 = this.edt(G, (g) => g !== 2), f2 = this.edt(G, (g) => g === 2), D = (this.D = new Float32Array(G.length)); for (let i = 0; i < D.length; i++) D[i] = (G[i] === 2 ? Math.sqrt(f1[i]) - 0.5 : 0.5 - Math.sqrt(f2[i])) * paso;
  }
  /** Distancia al cuadrado, en celdas, a la celda más cercana que cumple `es` (Felzenszwalb, eje a eje). */
  edt(G, es) {
    const [X, Y, Z] = this.N, F = new Float32Array(G.length), n = Math.max(X, Y, Z), f = new Float32Array(n), d = new Float32Array(n), v = new Int32Array(n), z = new Float32Array(n + 1), INF = 1e9; for (let i = 0; i < F.length; i++) F[i] = es(G[i]) ? 0 : INF;
    const una = (o, p, m) => { for (let i = 0; i < m; i++) f[i] = F[o + i * p]; let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < m; q++) { let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); while (k > 0 && s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); } if (s <= z[k]) { v[k] = q; } else { k++; v[k] = q; z[k] = s; } z[k + 1] = INF; } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; } for (let i = 0; i < m; i++) F[o + i * p] = d[i]; };
    for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) una((k * Y + j) * X, 1, X); for (let k = 0; k < Z; k++) for (let i = 0; i < X; i++) una(k * Y * X + i, X, Y); for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) una(j * X + i, X * Y, Z); return F;
  }
  /** Distancia de un punto a la superficie. Fuera de la caja devuelve algo grande. */
  dist(p) { return this.lee(p.x, p.y, p.z); }
  lee(px, py, pz) {
    const h = this.paso, [X, Y, Z] = this.N, x = (px - this.min.x) / h, y = (py - this.min.y) / h, z = (pz - this.min.z) / h; if (!(x > 0 && y > 0 && z > 0 && x < X - 1 && y < Y - 1 && z < Z - 1)) return 1; const i = x | 0, j = y | 0, k = z | 0, u = x - i, v = y - j, w = z - k, D = this.D, o = (k * Y + j) * X + i, m = (a, b, t) => a + (b - a) * t, c = o + X * Y;
    return m(m(m(D[o], D[o + 1], u), m(D[o + X], D[o + X + 1], u), v), m(m(D[c], D[c + 1], u), m(D[c + X], D[c + X + 1], u), v), w);
  }
  /** Hacia dónde se sale antes. */
  sale(p, o) { const h = this.paso; o.set(this.lee(p.x + h, p.y, p.z) - this.lee(p.x - h, p.y, p.z), this.lee(p.x, p.y + h, p.z) - this.lee(p.x, p.y - h, p.z), this.lee(p.x, p.y, p.z + h) - this.lee(p.x, p.y, p.z - h)); const l = o.length(); return l > 1e-9 ? o.divideScalar(l) : o.set(-1, 0, 0); }
}
