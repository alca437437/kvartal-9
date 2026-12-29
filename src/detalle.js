// En otro hilo: hace los niveles de detalle de cada pieza con meshoptimizer. Conserva los vértices y solo quita triángulos, así que no gasta memoria de más.
import { MeshoptSimplifier as S } from '../lib/three/examples/jsm/libs/meshopt_simplifier.module.js';
const PASOS = [0.45, 0.16, 0.05];
onmessage = async ({ data: { i, p, n, u, ix } }) => {
  await S.ready; const niveles = [], cuantos = u ? 5 : 3, vs = p.length / 3, a = new Float32Array(vs * cuantos), esc = S.getScale(p, 3); let de = ix, suma = 0;
  for (let v = 0; v < vs; v++) { for (let k = 0; k < 3; k++) a[v * cuantos + k] = n[v * 3 + k]; if (u) { a[v * cuantos + 3] = u[v * 2]; a[v * cuantos + 4] = u[v * 2 + 1]; } }
  try { for (const paso of PASOS) {
    const meta = Math.max(3 * 40, Math.floor((ix.length * paso) / 3) * 3), [r, e] = S.simplifyWithAttributes(de, p, 3, a, cuantos, u ? [0.4, 0.4, 0.4, 0.25, 0.25] : [0.4, 0.4, 0.4], null, meta, paso < 0.1 ? 0.12 : 0.05, paso < 0.4 ? ['Prune'] : []);
    if (r.length > de.length * 0.8) continue; suma = Math.max(suma, e * esc); niveles.push({ indice: r, error: suma }); de = r;
  } } catch { /* una pieza que no se deja reducir: se queda con los niveles que tenga */ }
  postMessage({ i, niveles }, niveles.map((q) => q.indice.buffer));
};
