// Por dónde se anda dentro de los portales. La rejilla de los soldados es plana y llega hasta la acera; de ahí para dentro, cada portal es un hilo:
// pie de la escalera de la calle → rellano de la puerta → zaguán → tramo, descansillo, tramo, rellano… `s` son los metros recorridos por ese hilo.
// En cada piso abierto el hilo da un rodeo: entra, llega hasta la ventana y vuelve por sus pasos (un «bucle»). La ida y la vuelta pasan por los mismos sitios, así que
// a cada punto de dentro le tocan dos metros distintos, `s` y su espejo; quien no tiene nada que hacer en ese piso se salta el rodeo entero.
import { HUECO } from './portal.js';

const { x0: X0, x1: X1, E, fondo: ZF, hp: HP } = HUECO, ZR = -2.5, ZM = -4.46, XS = -1.32, XB = -2.6;
export class Edificios {
  constructor(mapa) {
    this.w = mapa.mundo; this.r = mapa.rejilla; const calle = this.calle(...(mapa.centro || [0, 30]));
    this.l = mapa.portales.map((p, i) => {
      const c = Math.cos(p.giro), s = Math.sin(p.giro), [ax, az] = p.ruta[1], ox = ax + 0.6 * s, oz = az + 0.6 * c, P = { i, ox, oz, c, s, umbral: p.umbral }; // origen y ejes del hueco (ver portal.js)
      const pie = this.local(P, p.pie[0], p.pie[1]), ac = this.acceso(p.pie[0], p.pie[1], calle).map((q) => { const l = this.local(P, q.x, q.z); return [l.x, -p.umbral, l.z]; }), N = p.plantas || HUECO.pisos, na = ac.length, v = [...ac, [pie.x, -p.umbral, pie.z], [pie.x + 0.5, -p.umbral, pie.z], [-0.98, 0, pie.z], [0, 0, E + 0.9], [0, 0, -0.6]]; P.rellano = []; P.bucles = []; const rell = [], bucle = (n, lado) => { const q = (p.pisos || []).find((o) => o.nivel === n && o.lado === lado); if (!q) return; const y = n * HP, i0 = v.length - 1, ida = [[lado === 'der' ? 0.4 : -2.8, y, -1.78], ...q.via.map(([x, z]) => [x, y, z])]; v.push(...ida, ...ida.slice(0, -1).reverse(), [...v[i0]]); P.bucles.push({ i0, i1: v.length - 1, nivel: n, lado, tipo: q.tipo, caja: q.caja, y }); };
      for (let n = 0; n < N - 1; n++) { const y = n * HP, m = y + HP / 2; v.push([XS, y, -1.9]); if (n) bucle(n, 'der'); v.push([XS, y, ZR], [XS, m, ZM], [XS, m, ZM - 0.45], [XB, m, ZM - 0.45], [XB, m, ZM], [XB, y + HP, ZR], [XB, y + HP, -1.9]); rell.push(v.length - 1); bucle(n + 1, 'izq'); }
      v.push([0.2, (N - 1) * HP, -1.3]); bucle(N - 1, 'der'); let t = 0; P.v = v.map(([x, y, z], k) => { if (k) t += Math.hypot(x - v[k - 1][0], y - v[k - 1][1], z - v[k - 1][2]); return { ...this.mundo(P, x, z), y: p.umbral + y, s: t }; });
      P.fin = t; P.pie = P.v[0]; P.sPie = P.v[na].s; P.sPuerta = P.v[na + 3].s; P.sZaguan = P.v[na + 4].s; P.sHueco = P.v[na + 5].s; for (const k of rell) P.rellano.push(P.v[k].s); for (const b of P.bucles) { b.a = P.v[b.i0].s; b.b = P.v[b.i1].s; }
      P.hueco = { ...this.mundo(P, -2.65, -4), y: p.umbral + 0.8 }; P.frente = { ...this.mundo(P, 0, E + 1.6), y: p.umbral }; return P;
    });
  }
  /** Casillas de la rejilla unidas a la calle (las que están encerradas no cuentan). */
  calle(x, z) { const { w, h, ocupada } = this.r, a = new Uint8Array(w * h), l = [this.r.celda(x, z)]; a[l[0]] = 1; while (l.length) { const k = l.pop(), i = k % w; for (const q of [i ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) if (q >= 0 && q < w * h && !a[q] && !ocupada[q] && this.r.abierto(k, q)) { a[q] = 1; l.push(q); } } return a; }
  /** De la casilla de calle más a mano al pie de la escalera, buscando a palmos: entre la barandilla y la jardinera a veces se pasa justo. */
  acceso(x, z, calle) {
    const G = 0.25, R = 44, n = R * 2 + 1, i0 = Math.round(x / G) - R, j0 = Math.round(z / G) - R, de = new Int32Array(n * n).fill(-2), cabe = (a, b, m = 0.05) => { const p = { x: a, y: 0, z: b }; this.w.separar(p, 0.35, 1.7, 0.1); return Math.hypot(p.x - a, p.z - b) < m; };
    const ini = R * n + R; de[ini] = -1; const l = [ini]; let fin = -1; for (let q = 0; q < l.length && fin < 0; q++) { const k = l[q], i = k % n, j = (k / n) | 0, a = (i + i0) * G, b = (j + j0) * G; if (Number.isInteger(a) && Number.isInteger(b) && calle[(b - this.r.z0) * this.r.w + a - this.r.x0]) { fin = k; break; } for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const s = i + u, t = j + v; if (s < 0 || t < 0 || s >= n || t >= n || de[t * n + s] !== -2 || !cabe((s + i0) * G, (t + j0) * G)) continue; de[t * n + s] = k; l.push(t * n + s); } }
    if (fin < 0) { console.warn('portal sin acceso para los soldados', x, z); return []; }
    const p = []; for (let k = fin; k >= 0; k = de[k]) p.push({ x: ((k % n) + i0) * G, z: (((k / n) | 0) + j0) * G }); // de la calle al pie, quitando los puntos que sobran
    const recto = (a, b) => { const m = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1); for (let i = 1; i < m; i++) if (!cabe(a.x + ((b.x - a.x) * i) / m, a.z + ((b.z - a.z) * i) / m)) return false; return true; }, r = [p[0]]; for (let i = 0; i < p.length - 1;) { let j = p.length - 1; while (j > i + 1 && !recto(p[i], p[j])) j--; r.push(p[j]); i = j; } if (r.length > 1) r.pop(); return r;
  }

  local(P, x, z) { const a = x - P.ox, b = z - P.oz; return { x: a * P.c - b * P.s, z: a * P.s + b * P.c }; }
  mundo(P, x, z) { return { x: P.ox + x * P.c + z * P.s, z: P.oz - x * P.s + z * P.c }; }

  /** ¿En qué portal está esta posición? `fuera` = en la escalera de la calle, sin haber entrado. null si está a pie de calle. */
  donde(q) {
    for (const P of this.l) {
      const a = q.x - P.ox, b = q.z - P.oz; if (a * a + b * b > 90) continue; const l = this.local(P, q.x, q.z), y = (q.y || 0) - P.umbral; for (const b of P.bucles) { const [xa, xb, z0, z1] = b.caja; if (l.x > xa - 0.12 && l.x < xb + 0.12 && l.z > z0 - 0.12 && l.z < z1 + 0.5 && y > b.y - 0.4 && y < b.y + 2.3) return { p: P.i, s: this.cercaDe(P, q, b.i0 + 2, b.i1)[0], fuera: false, piso: b }; }
      const dentro = l.x > X0 - 0.2 && l.x < X1 + 0.2 && l.z > ZF - 0.2 && l.z < E + 0.2 && y > -0.35; if (!dentro && !(q.y > 0.11 && l.z >= E && l.z < E + 2 && l.x > -4.2 && l.x < 1.1)) continue;
      return { p: P.i, s: this.proyecta(P, q), fuera: !dentro };
    } return null;
  }
  /** Metros de hilo del punto más cercano. La altura pesa el triple, para no confundir una planta con otra. */
  proyecta(P, q) { return this.cercaDe(P, q)[0]; }
  /** [metros de hilo, distancia al hilo] */
  cercaDe(P, q, de = 1, a1 = P.v.length - 1) {
    let m = 1e9, r = 0; for (let k = de; k <= a1; k++) { const a = P.v[k - 1], b = P.v[k], dx = b.x - a.x, dy = (b.y - a.y) * 3, dz = b.z - a.z, px = q.x - a.x, py = (q.y - a.y) * 3, pz = q.z - a.z, t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz || 1))), d = (px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2; if (d < m) { m = d; r = a.s + (b.s - a.s) * t; } } return [r, Math.sqrt(m)];
  }
  punto(P, s) { const v = P.v; if (s <= 0) return v[0]; for (let k = 1; k < v.length; k++) if (s <= v[k].s) { const a = v[k - 1], b = v[k], t = (s - a.s) / (b.s - a.s); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }; } return v.at(-1); }
  /** Puntos de paso para ir de un metro a otro del hilo. */
  tramo(P, de, a) {
    const D = this.bucle(P, de), F = this.bucle(P, a); if (D && D === F) de = this.junto(D, de, a); else { if (D) de = a > de ? Math.max(de, D.a + D.b - de) : Math.min(de, D.a + D.b - de); if (F) a = de < F.a ? Math.min(a, F.a + F.b - a) : Math.max(a, F.a + F.b - a); }
    const l = P.v.filter((q) => (q.s - de) * (a - de) > 0.05 && Math.abs(q.s - de) < Math.abs(a - de) && !P.bucles.some((b) => b !== D && b !== F && q.s > b.a + 0.01 && q.s < b.b - 0.01)); if (a < de) l.reverse(); const f = (q, s) => ({ x: q.x, z: q.z, r: 0.28, p: P.i, s }); return [...l.map((q) => f(q, q.s)), f(this.punto(P, a), a)]; }
  /** Rodeo en el que cae un metro del hilo, si cae en alguno. */
  bucle(P, s) { return P.bucles.find((b) => s > b.a + 0.05 && s < b.b - 0.05); }
  /** De los dos metros que le tocan a un punto de un piso, el más cercano a `a`. */
  junto(b, s, a) { const e = b.a + b.b - s; return Math.abs(e - a) < Math.abs(s - a) ? e : s; }
  /** Metros contando solo los rodeos que interesan, y al revés. */
  corto(P, s, si) { let r = s; for (const b of P.bucles) if (!si(b)) { if (s >= b.b) r -= b.b - b.a; else if (s > b.a) r -= s - b.a; } return r; }
  largo(P, u, si) { for (const b of P.bucles) if (!si(b) && u > b.a + 1e-6) u += b.b - b.a; return u; }
  /** Portales con la puerta a menos de `r` metros, el más cercano primero. */
  cerca(x, z, r) { return this.l.map((P) => [Math.hypot(P.frente.x - x, P.frente.z - z), P]).filter((q) => q[0] < r).sort((a, b) => a[0] - b[0]); }
}
