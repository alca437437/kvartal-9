// La curva con la que se recorren las pistas de la férula (motor/curaciones.js). Las armas y las demás curas van en clips horneados.
/** Valor de una pista [t, a, b, …] en el segundo t: curva que pasa por todos los puntos sin frenar en cada uno. */
export function pista(l, t, sal = []) {
  const n = l.length, k = l[0].length - 1; if (t <= l[0][0] || n < 2) { for (let c = 0; c < k; c++) sal[c] = l[0][c + 1]; return sal; } if (t >= l[n - 1][0]) { for (let c = 0; c < k; c++) sal[c] = l[n - 1][c + 1]; return sal; }
  let i = 0; while (t >= l[i + 1][0]) i++; const a = l[i], b = l[i + 1], z = l[i - 1], y = l[i + 2], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
  for (let c = 1; c <= k; c++) {
    const d = (b[c] - a[c]) / h, d0 = z ? (a[c] - z[c]) / (a[0] - z[0]) : 0, d1 = y ? (y[c] - b[c]) / (y[0] - b[0]) : 0; // pendientes: nulas en los extremos y en los picos, para que no se pase de largo
    const ma = z && d0 * d > 0 ? (2 * d0 * d) / (d0 + d) : 0, mb = y && d * d1 > 0 ? (2 * d * d1) / (d + d1) : 0; sal[c - 1] = (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * ma + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * mb;
  } return sal;
}
/** Pesos de una media en el tiempo: [desvío de -1 a 1, peso]. */
export const MEDIA = [-1, -0.667, -0.333, 0, 0.333, 0.667, 1].map((u) => [u, Math.exp(-u * u * 2)]), PESO = MEDIA.reduce((s, m) => s + m[1], 0);
/** La misma pista sin esquinas: la media de lo que hay `r` segundos antes y después. Lo que se mueve en la mano no frena en cada clave, y por eso no tiembla. */
export function suave(l, t, sal = [], r = 0.07) {
  const R = Math.min(r, t - l[0][0], l[l.length - 1][0] - t); if (R <= 1e-4) return pista(l, t, sal); const x = suave.x ??= []; const n = l[0].length - 1; for (let c = 0; c < n; c++) sal[c] = 0;
  for (const [u, w] of MEDIA) { pista(l, t + u * R, x); for (let c = 0; c < n; c++) sal[c] += (x[c] * w) / PESO; } return sal;
}
