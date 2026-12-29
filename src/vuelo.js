// Lo que se lanza y tiene cuerpo (granadas): una bola que cae, rebota y rueda. Nunca avanza más de media bola de una vez, así que no hay pared, losa ni barandilla
// que pueda saltarse; y si un rincón no la deja salir, se queda donde estaba, que siempre era un sitio libre.
const R = 0.032, H = 1 / 120, FINO = 0.02;
/** Muros que no se ven (los topes del borde del mapa): ni paran una granada ni la harían rebotar en el aire. */
const invisible = (c) => !c.bala && !c.reja && c.y1 - c.y0 > 10;
/** Saca la bola de lo que toque. Devuelve la normal del último golpe en `n` y si ha quedado libre. */
function saca(mundo, p, n, toca) {
  for (let k = 0; k < 5; k++) {
    let peor = 1e-6, nx = 0, ny = 0, nz = 0; if (R - p.y > peor) { peor = R - p.y; ny = 1; }
    for (const c of mundo.cerca(p.x, p.z)) {
      const y = Math.min(p.y - c.y0, c.y1 - p.y) + R; if (y <= peor || invisible(c)) continue; const wx = p.x - c.x, wz = p.z - c.z, x = wx * c.c - wz * c.s, z = wx * c.s + wz * c.c, a = c.hx + R - Math.abs(x), b = c.hz + R - Math.abs(z), m = Math.min(a, b, y); if (m <= peor) continue; peor = m;
      if (m === y) { nx = nz = 0; ny = c.y1 - p.y < p.y - c.y0 ? 1 : -1; } else { const lx = m === a ? Math.sign(x) || 1 : 0, lz = m === a ? 0 : Math.sign(z) || 1; nx = lx * c.c + lz * c.s; nz = -lx * c.s + lz * c.c; ny = 0; }
    }
    if (!nx && !ny && !nz) return true; p.x += nx * (peor + 1e-5); p.y += ny * (peor + 1e-5); p.z += nz * (peor + 1e-5); toca(nx, ny, nz);
  } return false;
}
/** ¿Cabe la bola aquí sin tocar nada? */
export function cabe(mundo, p) { let libre = p.y > R; saca(mundo, { x: p.x, y: p.y, z: p.z }, null, () => { libre = false; }); return libre; }
/** Un paso fijo. g = { p, v }. `suena(p, fuerza)` al golpear; `blando(p)` = cuánto se come el suelo (la nieve). */
function paso(mundo, g, suena, blando) {
  const { p, v } = g; v.y -= 9.8 * H; const l = Math.hypot(v.x, v.y, v.z) * H, n = Math.max(1, Math.ceil(l / FINO)), h = H / n;
  for (let i = 0; i < n; i++) {
    const x = p.x, y = p.y, z = p.z; p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
    const libre = saca(mundo, p, null, (nx, ny, nz) => {
      const k = v.x * nx + v.y * ny + v.z * nz; if (k >= 0) return; const suelo = ny > 0.5, nieve = suelo && blando ? blando(p) : 0, e = k > -0.5 ? 0 : suelo ? 0.36 - 0.24 * nieve : 0.42; v.x -= nx * k * (1 + e); v.y -= ny * k * (1 + e); v.z -= nz * k * (1 + e); // lo que rebota
      const t = Math.hypot(v.x - nx * (v.x * nx + v.y * ny + v.z * nz), v.z - nz * (v.x * nx + v.y * ny + v.z * nz)), roce = Math.min(t, -k * (0.22 + 0.3 * nieve) + (suelo ? (2.2 + 5 * nieve) * h : 0)); if (t > 1e-6 && suelo) { v.x *= 1 - roce / t; v.z *= 1 - roce / t; } // y lo que se frena rodando
      if (suena && k < -0.5) suena(p, -k);
    });
    if (!libre) { p.x = x; p.y = y; p.z = z; v.x = v.y = v.z = 0; break; }
  }
}
/** Avanza `dt` en pasos siempre iguales: lo que se calcula al lanzar es lo que luego pasa. */
export function vuela(mundo, g, dt, suena = null, blando = null) { g.resto = (g.resto || 0) + dt; while (g.resto >= H - 1e-9) { g.resto -= H; paso(mundo, g, suena, blando); } }
/** Dónde acabará si se tira así: la posición a los `t` segundos, o null si `sigue(p, s)` dice que no antes. */
export function ensaya(mundo, o, v, t, blando = null, sigue = null) { const g = { p: { ...xyz(o) }, v: { ...xyz(v) } }; for (let i = 0, n = Math.round(t / H); i < n; i++) { paso(mundo, g, null, blando); if (sigue && i % 6 === 0 && !sigue(g.p, i * H)) return null; } return g.p; }
const xyz = (a) => ({ x: a.x, y: a.y, z: a.z });
/** Un punto por encima de `p`, hasta `sube` metros, sin meterse en un techo. */
export function alza(mundo, p, sube) { const h = mundo.rayo(p, { x: 0, y: 1, z: 0 }, sube + 0.05); return h ? Math.max(0, h.t - 0.05) : sube; }
