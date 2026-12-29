// El esqueleto vivo de la mano. manos.js sabe colocar los huesos; aquí está lo que los mueve:
//  · Tendones: cada articulación es un muelle amortiguado con su velocidad. No salta nunca, y si nadie le pide nada está quieta.
//  · Cuerpo: la mano como veinte esferas pegadas a los huesos; choca con el arma y con la otra mano y se aparta lo justo.
import * as THREE from 'three';
const V = THREE.Vector3, M4 = THREE.Matrix4;
export const DEDOS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
/** Las posturas con nombre están escritas para la derecha; en la izquierda, abrir un dedo de lado va con el signo cambiado. */
export const espejo = (d) => ({ ...d, ...Object.fromEntries(DEDOS.map((f) => [f, [d[f][0], -d[f][1], d[f][2], d[f][3]]])) });
/** Mezcla dos posturas de dedos. `palma` (cuánto se ahueca la mano) es opcional. */
export const mezD = (a, b, t) => { if (t <= 0) return a; if (t >= 1) return b; const r = {}; for (const d of DEDOS) r[d] = a[d].map((x, i) => x + (b[d][i] - x) * t); if (a.palma || b.palma) r.palma = (a.palma || 0) + ((b.palma || 0) - (a.palma || 0)) * t; return r; };

export class Tendones {
  constructor(w = 34) { this.w = w; this.x = null; this.v = new Float64Array(21); } // w = lo rápido que responde un dedo (1/s): 34 son unas 9 centésimas para cerrar
  suelta() { this.x = null; this.v.fill(0); }
  tick(meta, dt, abre = this.w) { // `abre`: con qué prisa se estira un dedo; cerrar siempre es rápido
    const o = []; for (const d of DEDOS) o.push(...meta[d]); o.push(meta.palma || 0); if (!this.x) this.x = Float64Array.from(o);
    for (let i = 0; i < 21; i++) { const d = this.x[i] - o[i], w = d > 0 ? abre : this.w, e = Math.exp(-w * dt), c = this.v[i] + w * d; this.x[i] = o[i] + (d + c * dt) * e; this.v[i] = (this.v[i] - w * c * dt) * e; } // muelle crítico resuelto exacto: estable con cualquier paso
    const r = { palma: this.x[20] }; DEDOS.forEach((d, k) => { r[d] = [this.x[k * 4], this.x[k * 4 + 1], this.x[k * 4 + 2], this.x[k * 4 + 3]]; }); return r;
  }
}

const HUESOS = [...DEDOS.flatMap((d) => [[d + '_0', 0.0105], [d + '_1', 0.0095], [d + '_2', 0.009], [d + '_end', 0.008]]), ['wrist', 0.024]];
/** Esferas de una mano en el marco de quien pregunte. `sal` se reutiliza: [{ c, r }]. */
export function esferas(m, M, sal = []) {
  let n = 0; const mete = (r) => { const e = (sal[n++] ??= { c: new V(), r: 0 }); e.r = r; return e.c; }; for (const [h, r] of HUESOS) if (m.local[h]) mete(r).setFromMatrixPosition(m.local[h]).applyMatrix4(M);
  const a = new V(), b = new V(); for (const d of DEDOS) { for (const [i, j] of [['_0', '_1'], ['_1', '_2']]) { a.setFromMatrixPosition(m.local[d + i]); b.setFromMatrixPosition(m.local[d + j]); mete(0.0098).lerpVectors(a, b, 0.5).applyMatrix4(M); } if (d !== 'thumb') { a.setFromMatrixPosition(m.local.wrist); b.setFromMatrixPosition(m.local[d + '_0']); mete(0.015).lerpVectors(a, b, 0.5).applyMatrix4(M); } } sal.length = n; return sal;
}
const S1 = [], q = new V(), g = new V(), suma = new V();
/** Cuánto hay que mover la mano `m`, puesta en M (marco del arma), para que no se meta en el volumen ni en las esferas `otras`. */
export function aparta(m, M, vol, otras = null, vueltas = 5) {
  suma.set(0, 0, 0); const E = esferas(m, M, S1); for (let k = 0; k < vueltas; k++) { let peor = 0; for (const e of E) { q.copy(e.c).add(suma); if (vol) { const h = e.r - vol.dist(q); if (h > peor) { peor = h; vol.sale(q, g).multiplyScalar(h); } } if (otras) for (const o of otras) { const d = q.distanceTo(o.c), h = e.r + o.r - d; if (h > peor && d > 1e-5) { peor = h; g.copy(q).sub(o.c).multiplyScalar(h / d); } } } if (peor < 0.0005) break; suma.add(g); } return suma;
}
/** Lo hondo que llega a meterse la mano (metros). */
export function hondura(m, M, vol) { let p = 0; for (const e of esferas(m, M, S1)) p = Math.max(p, e.r - vol.dist(e.c)); return p; }
export { M4 };

/** Cierra los dedos alrededor de un objeto: cada articulación avanza hasta que lo que lleva por delante toca. `vol` = volumen del objeto, `iO` = de la mano al objeto, `base` = postura de partida. */
export function cierra(m, vol, iO, base, { dedos = DEDOS, tope = [1.45, 1.6, 1.0], blando = 0.0015 } = {}) {
  const ix0 = [0, 2, 3], a = structuredClone(base), c = new V(), c2 = new V(), toca = (d, k) => { m.dedos(a); for (let j = k; j < 3; j++) { const A = c.setFromMatrixPosition(m.local[`${d}_${j}`]).applyMatrix4(iO), B = c2.setFromMatrixPosition(m.local[j < 2 ? `${d}_${j + 1}` : d + '_end']).applyMatrix4(iO), r = [0.0098, 0.0092, 0.0085][j] - blando; for (const u of [0.35, 0.7, 1]) if (vol.lee(A.x + (B.x - A.x) * u, A.y + (B.y - A.y) * u, A.z + (B.z - A.z) * u) < r) return true; } return false; };
  const tocado = new Set(); for (const d of dedos) { const ix = [0, 2, 3], paso = d === 'thumb' ? [0.03, 0.04, 0.04] : [0.04, 0.05, 0.032], max = d === 'thumb' ? [0.75, 0.85, 0.9] : tope, libre = [true, true, true]; for (let n = 0; n < 60 && libre.some(Boolean); n++) for (let k = 0; k < 3; k++) if (libre[k]) { const x = a[d][ix[k]]; a[d][ix[k]] = x + paso[k]; const c1 = toca(d, k); if (c1) tocado.add(d); if (c1 || a[d][ix[k]] > max[k]) { a[d][ix[k]] = x; libre[k] = false; } } }
  // un dedo que no encuentra nada no se cierra del todo: acompaña al vecino que sí toca
  const F = dedos.filter((d) => d !== 'thumb'); for (const d of F) if (!tocado.has(d)) { const v = F.filter((x) => tocado.has(x)).sort((x, y) => Math.abs(F.indexOf(x) - F.indexOf(d)) - Math.abs(F.indexOf(y) - F.indexOf(d)))[0]; if (v) for (const j of ix0) a[d][j] = Math.min(a[d][j], a[v][j] + 0.08); } if (dedos.includes('thumb') && !tocado.has('thumb')) for (const j of ix0) a.thumb[j] = Math.min(a.thumb[j], 0.35); return a;
}
