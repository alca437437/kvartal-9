// El terreno visto por un militar: dónde hay cobertura y contra qué lado, qué se ve desde un punto y por dónde se llega sin que te vean.
// Las rutas con peligro siguen la idea de tactical-bot-core (Clement, MIT): el mismo A*, con un coste distinto por casilla según el papel de cada uno.
import { Edificios } from './edificios.js';
const DIR = Array.from({ length: 8 }, (_, d) => [Math.sin((d * Math.PI) / 4), Math.cos((d * Math.PI) / 4)]); // [x, z]; 0 = hacia +z, como el giro de los enemigos
const rumbo = (dx, dz) => (Math.round(Math.atan2(dx, dz) / (Math.PI / 4)) + 8) & 7;
export const AGACHADO = 0.85, DE_PIE = 1.55;

export class Tactica {
  constructor(mapa) {
    this.m = mapa.mundo; this.r = mapa.rejilla; this.edif = new Edificios(mapa); this.asaltos = new Map(); const { w, h, x0, z0, ocupada } = this.r, N = w * h;
    this.tapa = new Uint8Array(N); this.bajo = new Uint8Array(N); this.alto = new Uint8Array(N); this.cubos = new Map(); this.ojos = new Map();
    // lo que tapa la vista de un hombre de pie
    for (const c of this.m.cajas) {
      if (!c.bala || c.y0 > 1.2 || c.y1 < 1.6) continue; const ex = Math.abs(c.c) * c.hx + Math.abs(c.s) * c.hz + 0.5, ez = Math.abs(c.s) * c.hx + Math.abs(c.c) * c.hz + 0.5;
      for (let j = Math.max(0, Math.floor(c.z - ez - z0)); j <= Math.min(h - 1, Math.ceil(c.z + ez - z0)); j++) for (let i = Math.max(0, Math.floor(c.x - ex - x0)); i <= Math.min(w - 1, Math.ceil(c.x + ex - x0)); i++) {
        const dx = i + x0 - c.x, dz = j + z0 - c.z; if (Math.abs(dx * c.c - dz * c.s) < c.hx + 0.4 && Math.abs(dx * c.s + dz * c.c) < c.hz + 0.4) this.tapa[j * w + i] = 1;
      }
    }
    // coberturas: casillas libres pegadas a algo, con los lados que tapan agachado y de pie
    const o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 }, choca = (x, y, z, k) => { o.x = x; o.y = y; o.z = z; d.x = DIR[k][0]; d.z = DIR[k][1]; return !!this.m.rayo(o, d, 1.5)?.caja; };
    let n = 0; for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const k = j * w + i; if (ocupada[k] || this.r.zona[k] !== this.r.mayor) continue; if (!(ocupada[k - 1] || ocupada[k + 1] || ocupada[k - w] || ocupada[k + w])) continue;
      const x = i + x0, z = j + z0; let b = 0, a = 0; for (let q = 0; q < 8; q++) if (choca(x, 0.75, z, q)) { b |= 1 << q; if (choca(x, DE_PIE, z, q)) a |= 1 << q; }
      if (!b) continue; this.bajo[k] = b; this.alto[k] = a; const c = (Math.floor(x / 8) + 64) * 256 + Math.floor(z / 8) + 64; if (!this.cubos.has(c)) this.cubos.set(c, []); this.cubos.get(c).push(k); n++;
    }
    this.n = n;
  }

  /** Casillas que ve alguien de pie en (x, z): abanico de rayos sobre la rejilla. Se guarda hasta que se mueve 2 m. */
  ve(x, z, alcance = 62) {
    const v = (this.vista ??= { a: new Uint8Array(this.r.w * this.r.h), x: 1e9, z: 1e9 }); if (Math.hypot(v.x - x, v.z - z) < 2) return v.a;
    v.a.fill(0); v.x = x; v.z = z; const { w, h, x0, z0 } = this.r, cx = x - x0, cz = z - z0; if (cx > 0 && cz > 0 && cx < w - 1 && cz < h - 1) v.a[Math.round(cz) * w + Math.round(cx)] = 1;
    for (let q = 0; q < 760; q++) { const a = (q / 760) * Math.PI * 2, sx = Math.sin(a) * 0.7, sz = Math.cos(a) * 0.7; let px = cx, pz = cz; for (let t = 0; t < alcance; t += 0.7) { px += sx; pz += sz; const i = Math.round(px), j = Math.round(pz); if (i < 0 || j < 0 || i >= w || j >= h) break; const k = j * w + i; if (this.tapa[k]) { if (t > 0.9) break; else continue; } v.a[k] = 1; } }
    return v.a;
  }

  /** Camino hasta un punto. `amenaza` = dónde se cree que está el jugador; `miedo` = cuánto pesa ir a la vista; `lejos` = metros que no se quiere acercar. */
  ruta(de, a, amenaza = null, miedo = 0, lejos = 0) {
    const D = this.edif.donde(de), junta = (r, l) => { const v = r.visto || 0, n = r.largo || 0; return Object.assign(l, { visto: v, largo: n + 12 }); }; // dentro de un portal se va por su hilo
    if (D && a.p === D.p) return junta({}, this.edif.tramo(this.edif.l[D.p], D.s, a.s));
    if (D) { const P = this.edif.l[D.p], r = this.ruta({ x: P.pie.x, z: P.pie.z, y: 0 }, a, amenaza, miedo, lejos); return junta(r, [...this.edif.tramo(P, D.s, 0), ...r]); }
    if (a.p >= 0) { const P = this.edif.l[a.p], r = this.ruta(de, { x: P.pie.x, z: P.pie.z }, amenaza, miedo, lejos); return junta(r, [...r, ...this.edif.tramo(P, 0, Math.max(0.01, a.s))]); }
    let coste = null, veta = null; if (amenaza && miedo) { const v = this.ve(amenaza.x, amenaza.z), { w, x0, z0 } = this.r, ax = amenaza.x - x0, az = amenaza.z - z0; coste = (k) => { let c = v[k] ? miedo : 0; if (lejos) { const d = Math.hypot((k % w) - ax, Math.floor(k / w) - az); if (d < lejos) c += ((lejos - d) / lejos) * 6; } return c; }; veta = (k) => v[k]; }
    const c = this.r.camino(de.x, de.z, a.x, a.z, coste); if (!c.length) return c; const n = veta ? c.filter((p) => veta(this.k(p))).length / c.length : 0; const s = this.r.alisa(c, de, n < 0.25 ? veta : null); s.visto = n; s.largo = c.length; return s;
  }
  k(p) { return Math.round(p.z - this.r.z0) * this.r.w + Math.round(p.x - this.r.x0); }

  *alrededor(x, z, radio) { for (let i = Math.floor((x - radio) / 8); i <= Math.floor((x + radio) / 8); i++) for (let j = Math.floor((z - radio) / 8); j <= Math.floor((z + radio) / 8); j++) { const l = this.cubos.get((i + 64) * 256 + j + 64); if (l) yield* l; } }

  /** La mejor cobertura cerca de `de` contra `amenaza`. `ideal` = distancia a la que se quiere pelear; `lado` = [ángulo desde la amenaza, cuánto importa];
   *  `otros` = sitios ya cogidos. La puntuación (tapa, distancia, compañeros, ángulo, y que se pueda tirar desde ella) parte de CoverEvaluator, de DynamicPlanningAI (MIT). */
  cobertura({ de, amenaza, radio = 22, ideal = 26, lado = null, otros = [], tira = true }) {
    const mejores = [], T = { x: amenaza.x, y: DE_PIE, z: amenaza.z };
    for (const k of this.alrededor(de.x, de.z, radio)) {
      const p = this.r.punto(k), dy = Math.hypot(p.x - de.x, p.z - de.z); if (dy > radio) continue; const dx = amenaza.x - p.x, dz = amenaza.z - p.z, dT = Math.hypot(dx, dz); if (dT < 6) continue;
      const q = rumbo(dx, dz), v = 1 << q, l = (1 << ((q + 1) & 7)) | (1 << ((q + 7) & 7)); if (!(this.bajo[k] & v)) continue;
      let s = 30 + (this.alto[k] & v ? 5 : 0) + ((this.bajo[k] & l) ? 4 : 0) + ((this.bajo[k] & l) === l ? 4 : 0) - dy * 0.9 - Math.abs(dT - ideal) * 0.7;
      for (const o of otros) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < 1.6) s -= 200; else if (d < 5) s -= (5 - d) * 6; }
      if (lado) { const a = Math.atan2(p.x - amenaza.x, p.z - amenaza.z) - lado[0]; s -= Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * lado[1]; }
      if (mejores.length < 12) { mejores.push([s, k, p, q]); mejores.sort((a, b) => b[0] - a[0]); } else if (s > mejores[11][0]) { mejores[11] = [s, k, p, q]; mejores.sort((a, b) => b[0] - a[0]); }
    }
    let res = null; for (const [s, k, p] of mejores) {
      if (res && s < res.s) break; if (this.m.libre(T, { x: p.x, y: AGACHADO, z: p.z })) continue; // de verdad tiene que tapar
      const a = this.asomo(p, T), t = s - (a ? 0 : tira ? 22 : 4); if (!res || t > res.s) res = { x: p.x, z: p.z, k, s: t, asomo: a, amenaza: { x: amenaza.x, z: amenaza.z } };
    }
    return res;
  }

  /** Desde dónde se tira estando en una cobertura: levantándose, o saliendo un paso por un lado. */
  asomo(p, T) {
    if (this.m.libre({ x: p.x, y: DE_PIE, z: p.z }, T)) return { x: p.x, z: p.z, tipo: 'arriba' };
    const l = Math.hypot(T.x - p.x, T.z - p.z), nx = (T.x - p.x) / l, nz = (T.z - p.z) / l;
    for (const d of [0.8, 1.3]) for (const s of [1, -1]) { const x = p.x + nz * s * d, z = p.z - nx * s * d, k = this.k({ x, z }); if (this.r.ocupada[k]) continue; if (this.m.libre({ x, y: DE_PIE, z }, T)) return { x, z, tipo: 'lado', s }; }
    return null;
  }
}
