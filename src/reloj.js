// El reloj de la muñeca izquierda. El modelo viene con la correa estirada: aquí se enrolla sobre la manga tal como es (se mide su contorno), con la caja plana en el dorso,
// algo vuelta hacia el pulgar, que es el lado que se ve al sujetar un arma. Usa los huesos del brazo con los pesos de la tela que tiene debajo: cuando la manga gira o se dobla, la correa va con ella.
import * as THREE from 'three';
import { piezas, modelos } from './carga.js';

const V = THREE.Vector3, ATRAS = 0.018, CAJA = 0.0205, CENTRO = -0.0193, ANCHO = 0.013, GIRO = 0.4, NA = 72, PI2 = Math.PI * 2; // metros: detrás de la muñeca, media caja, su centro en la correa y media anchura
const LUZ = 0.16;
/** Solo la pantalla, sacada del propio dibujo del reloj: es lo único verdoso. Da una luz de fondo muy tenue, la justa para leer la hora de noche. */
function pantalla(t) {
  const c = document.createElement('canvas'), w = (c.width = c.height = 1024), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, w, w); const d = g.getImageData(0, 0, w, w), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const v = THREE.MathUtils.smoothstep((p[i + 1] * 2 - p[i] - p[i + 2]) / (p[i + 1] + 1), 0.1, 0.3) * p[i + 1]; p[i] = p[i + 1] = p[i + 2] = v; } g.putImageData(d, 0, 0); const n = new THREE.CanvasTexture(c); n.flipY = t.flipY; n.wrapS = t.wrapS; n.wrapT = t.wrapT; n.channel = t.channel; n.colorSpace = THREE.SRGBColorSpace; n.anisotropy = 4; return n;
}
let hecho; export const G = { a: GIRO, otra() { hecho = null; } };
function enrolla(T) {
  const H = T.H, e = new V().setFromMatrixPosition(T.B.gira3).sub(H).normalize(), s = new V().setFromMatrixColumn(T.marco, 0), dorso = new V().setFromMatrixColumn(T.marco, 1), C = H.clone().addScaledVector(e, ATRAS), u = dorso.multiplyScalar(Math.cos(G.a)).addScaledVector(s, Math.sin(G.a)); u.addScaledVector(e, -u.dot(e)).normalize(); if (Math.cos(G.a) < 0) e.negate(); const w = new V().crossVectors(e, u);
  // (por dentro va girado media vuelta: así los números quedan derechos al volver la palma hacia la cara)
  // contorno de la tela bajo la correa: el punto más salido en cada dirección, y luego tensado
  const m = new Float32Array(NA), p = T.geo.attributes.position, ix = T.geo.index, a = new V(), b = new V(), c = new V(), q = new V();
  for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)).sub(C); b.fromBufferAttribute(p, ix.getX(i + 1)).sub(C); c.fromBufferAttribute(p, ix.getX(i + 2)).sub(C); if (Math.min(a.dot(e), b.dot(e), c.dot(e)) > ANCHO || Math.max(a.dot(e), b.dot(e), c.dot(e)) < -ANCHO || a.length() > 0.12) continue; for (let j = 0; j <= 4; j++) for (let k = 0; k <= 4 - j; k++) { q.set(0, 0, 0).addScaledVector(a, j / 4).addScaledVector(b, k / 4).addScaledVector(c, 1 - (j + k) / 4); if (Math.abs(q.dot(e)) > ANCHO) continue; const x = q.dot(u), y = q.dot(w), n = Math.floor(((Math.atan2(y, x) / PI2 + 1) % 1) * NA); m[n] = Math.max(m[n], Math.hypot(x, y)); } }
  for (let i = 0; i < NA; i++) if (!m[i]) m[i] = Math.max(m[(i + 1) % NA], m[(i + NA - 1) % NA]); const r1 = m.map((_, i) => { let n = 0; for (let d = -4; d <= 4; d++) n += m[(i + d + NA) % NA]; return Math.max(n / 9, m[i] - 0.0006) + 0.0008; });
  const R = (t) => { const x = (((t / PI2) % 1) + 1) % 1 * NA - 0.5, i = Math.floor(x), f = x - i; return r1[(i + NA) % NA] * (1 - f) + r1[(i + 1) % NA] * f; };
  let alto = 0; for (let t = -0.9; t <= 0.9; t += 0.05) if (Math.abs(R(t) * Math.sin(t)) < CAJA) alto = Math.max(alto, R(t) * Math.cos(t)); const borde = Math.atan2(CAJA, alto), rb = Math.hypot(CAJA, alto);
  const N = 240, tab = []; let l = 0, ax = 0, ay = 0; for (let i = 0; i <= N; i++) { const t = borde + ((PI2 - 2 * borde) * i) / N, k = THREE.MathUtils.smoothstep(Math.min(t - borde, PI2 - borde - t), 0, 0.32), r = Math.max(R(t), rb + (R(t) - rb) * k), x = Math.cos(t) * r, y = Math.sin(t) * r; if (i) l += Math.hypot(x - ax, y - ay); ax = x; ay = y; tab.push([l, x, y]); }
  const en = (d) => { let i = 1; while (i < N && tab[i][0] < d) i++; const A = tab[i - 1], B = tab[i], f = THREE.MathUtils.clamp((d - A[0]) / Math.max(1e-9, B[0] - A[0]), 0, 1), dx = B[1] - A[1], dy = B[2] - A[2], h = Math.hypot(dx, dy); return [A[1] + dx * f, A[2] + dy * f, dx / h, dy / h]; }; // punto y tangente a esa distancia de la caja
  // pesos de la tela: la media de los puntos de la manga más próximos (la caja, que es rígida, toda igual)
  const tela = [], S = T.geo.attributes; { const ya = new Set(); for (let i = 0; i < ix.count; i++) { const j = ix.getX(i); if (ya.has(j)) continue; ya.add(j); a.fromBufferAttribute(p, j); if (a.distanceTo(C) < 0.09 && Math.abs(q.copy(a).sub(C).dot(e)) < 0.04) tela.push([a.clone(), j]); } }
  const pesos = (x) => { const c8 = []; for (const [v, j] of tela) { const d = v.distanceToSquared(x); if (c8.length < 8 || d < c8[7][0]) { c8.push([d, j]); c8.sort((m, n) => m[0] - n[0]); c8.length = Math.min(8, c8.length); } } const h = new Map(); for (const [d, j] of c8) { const w = 1 / (Math.sqrt(d) + 0.002); for (let k = 0; k < 4; k++) { const v = S.skinWeight.getComponent(j, k); if (v) h.set(S.skinIndex.getComponent(j, k), (h.get(S.skinIndex.getComponent(j, k)) || 0) + v * w); } } const l = [...h].sort((m, n) => n[1] - m[1]).slice(0, 4), t = l.reduce((n, m) => n + m[1], 0); while (l.length < 4) l.push([0, 0]); return l.map(([i, w]) => [i, w / t]); };
  const caja = pesos(q.copy(C).addScaledVector(u, alto));
  return piezas('reloj').map(({ geo, mat }) => {
    const sI = [], sW = [];
    const g = geo.clone(), P = g.attributes.position, n = g.attributes.normal; geo.computeBoundingBox(); const L0 = 0.1086, la = L0 + CENTRO - CAJA, lb = L0 - CENTRO - CAJA, k = (l * 1.03) / (la + lb);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i) - CENTRO; let X, Y, tx, ty; if (Math.abs(z) <= CAJA) { X = alto; Y = z; tx = 0; ty = 1; } else { const d = (Math.abs(z) - CAJA) * k; [X, Y, tx, ty] = en(z > 0 ? d : l - d); } // hacia un lado se cuenta desde el principio y hacia el otro desde el final
      const rig = Math.abs(z) <= CAJA + 0.002; const nx = ty, ny = -tx, sube = y + (z < -CAJA && l - (Math.abs(z) - CAJA) * k < lb * k ? 0.0018 : 0); q.copy(C).addScaledVector(e, x).addScaledVector(u, X + nx * sube).addScaledVector(w, Y + ny * sube); P.setXYZ(i, q.x, q.y, q.z); for (const [j, v] of rig ? caja : pesos(q)) { sI.push(j); sW.push(v); } const N3 = [n.getX(i), n.getY(i), n.getZ(i)]; q.set(0, 0, 0).addScaledVector(e, N3[0]).addScaledVector(u, nx * N3[1] + tx * N3[2]).addScaledVector(w, ny * N3[1] + ty * N3[2]).normalize(); n.setXYZ(i, q.x, q.y, q.z);
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sW, 4));
    const M = mat.clone(); if (M.map?.image && !/glass/.test(mat.name)) Object.assign(M, { emissiveMap: pantalla(M.map), emissive: new THREE.Color(0xc8ff9e), emissiveIntensity: LUZ }); M.envMapIntensity = 0.75; M.color.set(0x54585a); if (/glass/.test(mat.name)) Object.assign(M, { transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0, depthWrite: false, map: null, color: new THREE.Color(0x9fb4c0) }); return [g, M];
  });
}
/** Se lo pone a una mano izquierda. */
export function ponReloj(mano) {
  if (!modelos.reloj) return null;
  const G = new THREE.Group(); G.name = 'reloj'; for (const [g, m] of (hecho ??= enrolla(mano.T))) { const o = new THREE.SkinnedMesh(g, m); o.bindMode = THREE.DetachedBindMode; o.bind(mano.malla.skeleton, new THREE.Matrix4()); o.frustumCulled = false; o.castShadow = !m.transparent; o.receiveShadow = true; G.add(o); } mano.grupo.add(G); return (mano.reloj = G);
}
