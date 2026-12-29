// Colisiones sencillas: cajas con giro en Y. Sirven para andar, para las balas y para la vista de los enemigos.
export class Mundo {
  constructor() { this.cajas = []; this.celdas = new Map(); this.nRayo = 0; }

  /** Cajas que pueden tocar un punto (con hasta 1 m de radio): el mapa se reparte en cuadros de 8 m. */
  cerca(x, z) { return this.celdas.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) || []; }

  /** Caja centrada en (x,z), de y0 a y1, con medias medidas hx,hz. `opts`: giro, mat (nieve|hormigon|metal|madera), marca (false = sin agujeros), bala (false = las balas pasan), reja (barandillas: tus balas pasan entre los barrotes, pero los soldados no tiran a través). */
  caja(x, z, y0, y1, hx, hz, opts = {}) {
    const giro = opts.giro || 0;
    const c = { x, z, y0, y1, hx, hz, c: Math.cos(giro), s: Math.sin(giro), r: Math.hypot(hx, hz),
      mat: opts.mat || 'hormigon', marca: opts.marca !== false, bala: opts.bala !== false, reja: !!opts.reja, sello: 0 };
    this.cajas.push(c);
    const ex = Math.abs(c.c) * hx + Math.abs(c.s) * hz + 1, ez = Math.abs(c.s) * hx + Math.abs(c.c) * hz + 1;
    for (let i = Math.floor((x - ex) / 8); i <= Math.floor((x + ex) / 8); i++) for (let j = Math.floor((z - ez) / 8); j <= Math.floor((z + ez) / 8); j++) { const k = i * 4096 + j; if (!this.celdas.has(k)) this.celdas.set(k, []); this.celdas.get(k).push(c); }
    return c;
  }

  /** Quita una caja que solo hacía falta mientras se montaba el mapa. */
  quita(c) { const i = this.cajas.indexOf(c); if (i >= 0) this.cajas.splice(i, 1); for (const l of this.celdas.values()) { const j = l.indexOf(c); if (j >= 0) l.splice(j, 1); } }

  suelo(x, z, y, paso = 0.45) {
    let h = 0;
    for (const c of this.cerca(x, z)) {
      if (c.y1 <= h || c.y1 > y + paso) continue;
      const dx = x - c.x, dz = z - c.z;
      if (Math.abs(dx * c.c - dz * c.s) < c.hx + 0.12 && Math.abs(dx * c.s + dz * c.c) < c.hz + 0.12) h = c.y1;
    }
    return h;
  }

  /** Empuja un círculo fuera de las cajas. Modifica pos. */
  separar(pos, radio, alto, paso = 0.45) {
    for (let it = 0; it < 3; it++) {
      let toca = false;
      for (const c of this.cerca(pos.x, pos.z)) {
        if (c.y1 <= pos.y + paso || c.y0 >= pos.y + alto) continue;
        const dx = pos.x - c.x, dz = pos.z - c.z, rr = c.r + radio;
        if (dx * dx + dz * dz > rr * rr) continue;
        const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        const px = Math.max(-c.hx, Math.min(c.hx, lx)), pz = Math.max(-c.hz, Math.min(c.hz, lz));
        let ex = lx - px, ez = lz - pz;
        const d2 = ex * ex + ez * ez;
        let nx, nz;
        if (d2 > 1e-9) {
          if (d2 >= radio * radio) continue;
          const d = Math.sqrt(d2), k = (radio - d) / d;
          nx = ex * k; nz = ez * k;
        } else { // el centro está dentro: salir por el lado más cercano
          const sx = c.hx - Math.abs(lx), sz = c.hz - Math.abs(lz);
          if (sx < sz) { nx = (lx < 0 ? -1 : 1) * (sx + radio); nz = 0; } else { nx = 0; nz = (lz < 0 ? -1 : 1) * (sz + radio); }
        }
        pos.x += nx * c.c + nz * c.s;
        pos.z += -nx * c.s + nz * c.c;
        toca = true;
      }
      if (!toca) break;
    }
  }

  /** Lo más bajo que tiene encima un cuerpo de este radio (no solo su centro, como `techo`): con lo que daría la cabeza. */
  tope(pos, radio, alto) {
    let t = Infinity;
    for (const c of this.cerca(pos.x, pos.z)) {
      if (c.y0 < pos.y + alto || c.y0 >= t) continue; const dx = pos.x - c.x, dz = pos.z - c.z, ex = Math.max(0, Math.abs(dx * c.c - dz * c.s) - c.hx), ez = Math.max(0, Math.abs(dx * c.s + dz * c.c) - c.hz);
      if (ex * ex + ez * ez < radio * radio) t = c.y0;
    }
    return t;
  }

  techo(x, z, y, alto) {
    let t = Infinity;
    for (const c of this.cerca(x, z)) {
      if (c.y0 < y + alto - 0.2) continue;
      const dx = x - c.x, dz = z - c.z;
      if (Math.abs(dx * c.c - dz * c.s) < c.hx && Math.abs(dx * c.s + dz * c.c) < c.hz) t = Math.min(t, c.y0);
    }
    return t;
  }

  /** Primer choque del rayo. Devuelve {t, nx, ny, nz, caja} o null. Solo mira las cajas de los cuadros de 8 m por los que pasa, de cerca a lejos. */
  rayo(o, d, max = 200, rejas = false) {
    let t = max, res = null;
    if (d.y < -1e-6) { const g = -o.y / d.y; if (g < t) { t = g; res = { t, nx: 0, ny: 1, nz: 0, caja: null }; } }
    const sello = ++this.nRayo, si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1, ax = Math.abs(d.x) > 1e-9 ? 8 / Math.abs(d.x) : Infinity, az = Math.abs(d.z) > 1e-9 ? 8 / Math.abs(d.z) : Infinity;
    let i = Math.floor(o.x / 8), j = Math.floor(o.z / 8), tx = ax < Infinity ? ((d.x > 0 ? i + 1 : i) * 8 - o.x) / d.x : Infinity, tz = az < Infinity ? ((d.z > 0 ? j + 1 : j) * 8 - o.z) / d.z : Infinity;
    for (;;) {
    const lista = this.celdas.get(i * 4096 + j);
    if (lista) for (const c of lista) {
      if (c.sello === sello || !(c.bala || (rejas && c.reja))) continue; c.sello = sello;
      const wx = o.x - c.x, wz = o.z - c.z;
      const ox = wx * c.c - wz * c.s, oz = wx * c.s + wz * c.c;
      const dx = d.x * c.c - d.z * c.s, dz = d.x * c.s + d.z * c.c;
      let t0 = 0, t1 = t, eje = -1, signo = 0;
      const plano = (p, v, a, b, e) => {
        if (Math.abs(v) < 1e-9) return p >= a && p <= b;
        let k0 = (a - p) / v, k1 = (b - p) / v, s = -1;
        if (k0 > k1) { const q = k0; k0 = k1; k1 = q; s = 1; }
        if (k0 > t0) { t0 = k0; eje = e; signo = s; }
        if (k1 < t1) t1 = k1;
        return t0 <= t1;
      };
      if (!plano(ox, dx, -c.hx, c.hx, 0) || !plano(o.y, d.y, c.y0, c.y1, 1) || !plano(oz, dz, -c.hz, c.hz, 2)) continue;
      if (eje < 0 || t0 >= t) continue;
      t = t0;
      const lx = eje === 0 ? signo : 0, lz = eje === 2 ? signo : 0;
      res = { t, nx: lx * c.c + lz * c.s, ny: eje === 1 ? signo : 0, nz: -lx * c.s + lz * c.c, caja: c };
    }
    if (!(Math.min(tx, tz) < t)) break; // así también acaba si le llega algo que no es un número
    if (tx < tz) { i += si; tx += ax; } else { j += sj; tz += az; }
    }
    return res;
  }

  libre(a, b, rejas = false) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz);
    if (l < 1e-4) return true;
    return !this.rayo(a, { x: dx / l, y: dy / l, z: dz / l }, l - 0.05, rejas);
  }
  /** Tiro limpio: ni pared, ni barandilla, ni rozando un canto (se mira también un palmo a cada lado). */
  limpio(a, b, r = 0.07) { const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, x = (-(b.z - a.z) / l) * r, z = ((b.x - a.x) / l) * r; return this.libre(a, b, true) && this.libre(a, { x: b.x + x, y: b.y, z: b.z + z }, true) && this.libre(a, { x: b.x - x, y: b.y, z: b.z - z }, true); }
}

/** Rejilla de 1 m para que los enemigos rodeen los obstáculos (A*). */
export class Rejilla {
  constructor(mundo, x0, x1, z0, z1, radio = 0.42) {
    Object.assign(this, { x0, z0, w: x1 - x0 + 1, h: z1 - z0 + 1 });
    this.ocupada = new Uint8Array(this.w * this.h);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const p = { x: x0 + i, y: 0, z: z0 + j };
      mundo.separar(p, radio, 1.7);
      if (Math.hypot(p.x - x0 - i, p.z - z0 - j) > 0.25) this.ocupada[j * this.w + i] = 1;
    }
    // lo que es más fino que una casilla (barandillas, vallas) corta el paso entre dos casillas libres
    const N = this.w * this.h; this.muroX = new Uint8Array(N); this.muroZ = new Uint8Array(N); const corta = (x, z, dx, dz) => { for (const f of [0.3, 0.5, 0.7]) { const p = { x: x + dx * f, y: 0, z: z + dz * f }; mundo.separar(p, 0.3, 1.7); if (Math.hypot(p.x - x - dx * f, p.z - z - dz * f) > 0.16) return true; } return false; };
    for (let k = 0; k < N; k++) { if (this.ocupada[k]) continue; const i = k % this.w, j = (k / this.w) | 0; if (i < this.w - 1 && !this.ocupada[k + 1] && corta(x0 + i, z0 + j, 1, 0)) this.muroX[k] = 1; if (j < this.h - 1 && !this.ocupada[k + this.w] && corta(x0 + i, z0 + j, 0, 1)) this.muroZ[k] = 1; }
    // qué casillas se comunican entre sí: entre dos zonas distintas no hay camino, y así ni se busca (recorrer el barrio entero para no encontrarlo cuesta 9 ms)
    this.zona = new Uint16Array(N); this.mayor = 0; let max = 0, z = 0; const { w, zona, ocupada } = this;
    for (let s = 0; s < N; s++) { if (zona[s] || ocupada[s]) continue; let n = 0; const l = [s]; zona[s] = ++z; while (l.length) { const k = l.pop(), i = k % w; n++; for (const q of [i ? k - 1 : -1, i < w - 1 ? k + 1 : -1, k - w, k + w]) if (q >= 0 && q < N && !zona[q] && !ocupada[q] && this.abierto(k, q)) { zona[q] = z; l.push(q); } } if (n > max) { max = n; this.mayor = z; } }
  }
  /** ¿Se pasa de una casilla a la de al lado (en cruz)? */
  abierto(a, b) { const d = b - a; return d === 1 ? !this.muroX[a] : d === -1 ? !this.muroX[b] : d > 0 ? !this.muroZ[a] : !this.muroZ[b]; }

  celda(x, z) {
    const ci = Math.round(x - this.x0), cj = Math.round(z - this.z0);
    let mejor = -1, md = Infinity;
    for (let r = 0; r < 5 && mejor < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= this.w || j >= this.h || this.ocupada[j * this.w + i]) continue;
      const d = (i - ci) ** 2 + (j - cj) ** 2;
      if (d < md) { md = d; mejor = j * this.w + i; }
    }
    return mejor;
  }

  punto(k) { return { x: this.x0 + (k % this.w), z: this.z0 + Math.floor(k / this.w) }; }

  /** A* de 8 direcciones. `coste(n)` suma a cada casilla un coste de más (peligro): así se rodea lo que está a la vista del jugador.
   *  Las memorias se reutilizan de una vez a otra; el sello dice qué casillas son de esta búsqueda. */
  camino(ax, az, bx, bz, coste = null) {
    const ini = this.celda(ax, az), fin = this.celda(bx, bz);
    if (ini < 0 || fin < 0 || this.zona[ini] !== this.zona[fin]) return [];
    const { w, h, ocupada } = this, N = w * h, m = (this.mem ??= { g: new Float32Array(N), de: new Int32Array(N), visto: new Uint32Array(N), cerrado: new Uint32Array(N), f: new Float32Array(N * 4), k: new Int32Array(N * 4), sello: 0 });
    const { g, de, visto, cerrado, f, k: mk } = m, sello = ++m.sello, fi = fin % w, fj = Math.floor(fin / w); let n = 0;
    const est = (k) => { const a = Math.abs((k % w) - fi), b = Math.abs(Math.floor(k / w) - fj); return a + b - 0.586 * Math.min(a, b); };
    const sube = (F, K) => { let i = n++; while (i) { const p = (i - 1) >> 1; if (f[p] <= F) break; f[i] = f[p]; mk[i] = mk[p]; i = p; } f[i] = F; mk[i] = K; };
    const saca = () => { const top = mk[0], F = f[--n], K = mk[n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && f[c + 1] < f[c]) c++; if (f[c] >= F) break; f[i] = f[c]; mk[i] = mk[c]; i = c; } f[i] = F; mk[i] = K; return top; };
    g[ini] = 0; de[ini] = -1; visto[ini] = sello; sube(est(ini), ini); let llega = false;
    while (n) {
      const k = saca(); if (cerrado[k] === sello) continue; if (k === fin) { llega = true; break; } cerrado[k] = sello;
      const i = k % w, j = (k / w) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= w || nj >= h) continue;
        const q = nj * w + ni; if (ocupada[q] || cerrado[q] === sello) continue;
        if (di && dj) { const u = j * w + ni, v = nj * w + i; if (ocupada[u] || ocupada[v] || !this.abierto(k, u) || !this.abierto(k, v) || !this.abierto(u, q) || !this.abierto(v, q)) continue; } else if (!this.abierto(k, q)) continue;
        const c = g[k] + (di && dj ? 1.414 : 1) * (1 + (coste ? coste(q) : 0));
        if (visto[q] !== sello || c < g[q]) { g[q] = c; de[q] = k; visto[q] = sello; if (n < N * 4 - 1) sube(c + est(q), q); }
      }
    }
    if (!llega) return [];
    const r = []; for (let k = fin; k >= 0 && k !== ini; k = de[k]) r.push(this.punto(k)); r.coste = g[fin]; return r.reverse();
  }

  /** Se puede ir en línea recta de una casilla a otra. */
  recto(a, b, veta = null) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 2), w = this.w, antes = [-1, -1, -1, -1]; for (let i = 0; i <= n; i++) { const x = a.x + ((b.x - a.x) * i) / n - this.x0, z = a.z + ((b.z - a.z) * i) / n - this.z0; for (let e = 0; e < 4; e++) { const [u, v] = ESQ[e], q = Math.round(z + v) * w + Math.round(x + u), p = antes[e]; if (this.ocupada[q] || veta?.(q)) return false; if (p >= 0 && p !== q) { const dj = Math.round((q - p) / w), m = p + dj * w; if ((dj && !this.abierto(p, m)) || (m !== q && !this.abierto(m, q))) return false; } antes[e] = q; } } return true;
  }

  /** Quita los zigzags: salta los puntos intermedios a los que se llega en línea recta. */
  alisa(c, desde, veta = null) { const r = []; let a = desde, i = 0; while (i < c.length) { let j = i; for (let k = Math.min(c.length - 1, i + 12); k > i; k--) if (this.recto(a, c[k], veta)) { j = k; break; } r.push(c[j]); a = c[j]; i = j + 1; } r.coste = c.coste; return r; }
}
const ESQ = [[0.25, 0.25], [-0.25, 0.25], [0.25, -0.25], [-0.25, -0.25]];
