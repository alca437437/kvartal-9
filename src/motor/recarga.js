// Una recarga en marcha. El cargador va por un riel: su único movimiento es «cuánto ha salido» a lo largo del hueco. La mano o lo lleva cogido, y entonces
// son una sola pieza, o viaja sola, y entonces choca con el arma y se aparta.
import * as THREE from 'three';
import { matriz } from '../manos.js';
import { pista, MEDIA } from '../animaciones.js';
import { gesto, tubo, tuboCorta } from './gestos.js';
import { mezD, espejo } from './esqueleto.js';
import { Volumen, triangulos, muestras } from './volumen.js';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, sm = THREE.MathUtils.smoothstep, lim = THREE.MathUtils.clamp, UNO = new V(1, 1, 1);
/** Posturas de los dedos cuando la mano no sujeta nada. */
export const SUELTOS = {
  media: { thumb: [-0.1, 0.1, 0.05, 0.1], index: [0, 0, 0.3, 0.15], middle: [0.08, 0, 0.35, 0.2], ring: [0.14, 0, 0.4, 0.22], pinky: [0.2, 0, 0.42, 0.25] },
  abierta: { thumb: [-0.25, 0.3, -0.1, 0], index: [-0.25, -0.05, 0.02, 0], middle: [-0.22, 0, 0.04, 0], ring: [-0.2, 0.04, 0.06, 0.02], pinky: [-0.18, 0.1, 0.08, 0.04] },
  puno: { palma: 0.192, thumb: [0.663, -0.76, 0.588, 0.2], /* recto, por fuera, cruzado sobre el índice y el corazón (pruebas/puno.js) */ index: [1.15, 0, 1.45, 0.9], middle: [1.2, 0, 1.5, 0.9], ring: [1.25, 0, 1.5, 0.9], pinky: [1.3, 0, 1.5, 0.9] },
};
const TOCA = /^(apoyo|cargador|reten|corredera|atras)$/;
/** El riel del arma: a `d` metros de su sitio, dónde está el cargador. Un solo número manda: primero lo que pida el arma (inclinarse sobre una pestaña, seguir un arco, resbalar) y luego recto hacia fuera. */
export function rielDe(pist) {
  const r = pist.cfg.riel, w = pist.pozo, T = (v, k) => new M4().makeTranslation(v.x * k, v.y * k, v.z * k); if (!r) return (d) => T(w, d);
  if (r.va) { const u = new V(...r.va), e = 0.016; return (d) => { const x = d - r.tramo, f = x <= -e ? 0 : x >= e ? x : (x + e) ** 2 / (4 * e); return T(u, d - f).multiply(T(w, f)); }; } // la esquina entre bajar y entrar va redondeada
  const [y, z] = r.gira; return (d) => T(w, Math.max(0, d - r.tramo)).multiply(new M4().makeTranslation(0, y, z)).multiply(new M4().makeRotationX(r.ang * Math.min(1, d / r.tramo))).multiply(new M4().makeTranslation(0, -y, -z));
}
/** Lo que se sabe de un arma para animarla: su volumen y el riel del cargador. Se calcula una vez. */
export function anatomia(a) {
  if (a.pist.anat) return a.pist.anat; const mag = a.pist.cargador, vis = mag.visible; mag.visible = true; a.grupo.updateMatrixWorld(true); const inv = a.grupo.matrixWorld.clone().invert();
  const vol = new Volumen(triangulos(a.grupo, inv, (q) => q === mag)), pm = muestras(triangulos(mag, inv), 0.006), w = a.pist.pozo.clone(), posa = rielDe(a.pist), q = new V(); mag.visible = vis;
  const dentro = (d) => { const m = posa(d); return pm.reduce((n, p) => n + (vol.dist(q.copy(p).applyMatrix4(m)) < -0.002), 0); }; let L = Math.max(0.03, a.cfg.riel?.tramo ?? 0); for (let d = 0; d < 0.2; d += 0.004) if (dentro(d) > 1) L = d + 0.004; // hasta dónde hay que sacarlo para que quede libre
  const mL = posa(L), pl = pm.map((p) => p.clone().applyMatrix4(mL).addScaledVector(w, -L)), caja = new THREE.Box3().setFromPoints(pl); let alto = -1e9; for (const p of pl) alto = Math.max(alto, -p.dot(w)); const c = caja.getCenter(new V()), boca = c.clone().addScaledVector(w, -(alto + c.dot(w))); // el labio de arriba: lo primero que entra, y alrededor de lo que se ladea
  return (a.pist.anat = { vol, pm, w, posa, L: L + 0.006, boca });
}
const IZQ = Object.fromEntries(Object.entries(SUELTOS).map(([k, d]) => [k, espejo(d)])); // aquí siempre es la izquierda
const ESTIRA = { thumb: [-0.45, -0.3, 0, 0.1], index: [-0.05, 0, 0.12, 0.05], middle: [-0.05, 0, 0.14, 0.05], ring: [-0.03, 0, 0.16, 0.06], pinky: [0, 0, 0.18, 0.06] };
/** La mano en C: dedos estirados por delante y pulgar por detrás, para que el cargador quepa entre ellos. */
const ABRE = { thumb: [-0.7, 0.55, 0, 0.05], index: [-0.45, 0, 0.05, 0], middle: [-0.45, 0, 0.05, 0], ring: [-0.45, 0, 0.05, 0], pinky: [-0.45, 0, 0.05, 0], palma: -0.24 };
/** Cómo se llama el gesto de un arma: las dos pistolas comparten los suyos. */
export const nombreGesto = (arma, que) => `${/^(polimero|servicio)$/.test(arma) ? 'pistola' : arma}-${que}`;
export class Recarga { // también lleva las inspecciones: son gestos como los demás
  constructor(a, tipo) {
    this.a = a; this.tipo = tipo; this.nombre = nombreGesto(a.tipo, tipo); this.pone(a.cfg.tubo && tipo !== 'mirar' ? tubo(this.n = a.metera, tipo === 'vacia') : gesto(this.nombre));
  }
  pone(G) { this.G = G; this.dur = G.dur; this.ev = [...G.ev].sort((x, y) => x.t - y.t); this.arma = G.arma; this.cam = G.cam; this.an = anatomia(this.a); this.agarre = this.a.cfg.fusil ? this.a.P.cargador : this.a.P.base; }
  /** Deja de meter cartuchos: acaba el que lleva en la mano y vuelve a empuñar. */
  corta(t) { const n = tuboCorta(this.n, t); if (n < this.n) this.pone(tubo(this.n = n, this.tipo === 'vacia')); }
  fuera(t) { return this.G.cargador ? Math.max(0, pista(this.G.cargador, t)[0]) : 0; }
  /** Corredera, cerrojo o palanca a mano: 0 = delante, 1 = atrás. null si el gesto no la toca. */
  corre(t) { return this.G.corre ? lim(pista(this.G.corre, t)[0], 0, 1) : null; }
  /** Palanca enganchada en su muesca (MP5). */
  traba(t) { return this.G.traba ? lim(pista(this.G.traba, t)[0], 0, 1) : 0; }
  /** Cargador a `d` metros de su sitio, en el marco del arma (identidad = encajado). Mientras una parte siga dentro va recto; luego se ladea poco a poco. */
  riel(d) {
    const { L, boca, w } = this.an, c = this.G.curva, m = this.an.posa(d), N = this.G.nariz; if (N) { const [y, z] = N.centro; return m.multiply(new M4().makeTranslation(0, y, z)).multiply(new M4().makeRotationX(N.ang * sm(d, ...N.de))).multiply(new M4().makeTranslation(0, -y, -z)); } if (!c || d <= L) return m; const u = sm(d, L, L + 0.2);
    m.premultiply(new M4().makeTranslation(-boca.x - w.x * d, -boca.y - w.y * d, -boca.z - w.z * d)).premultiply(new M4().makeRotationFromEuler(new THREE.Euler(c.cabeceo * u, c.giro * u, c.alabeo * u, 'YXZ'))); // aquí el labio está en el origen: se ladea a su alrededor
    return m.premultiply(new M4().makeTranslation(boca.x + w.x * d + c.lado * u, boca.y + w.y * d, boca.z + w.z * d + c.frente * u));
  }
  cargador(t) { return this.vista(t, this.fuera(t)); }
  /** Al inspeccionar, el cargador ya fuera del todo se lleva delante de la cara con la boca hacia los ojos. G.muestra = { k: [segundo, 0…1], p: dónde queda la boca, r: [cabeceo, giro, alabeo] }, en el marco del ojo. */
  vista(t, d) {
    const m = this.riel(d), q = this.G.muestra, u = q && this.iA ? lim(pista(q.k, t)[0], 0, 1) : 0; if (u <= 0) return m; const { boca, w } = this.an, p0 = boca.clone().applyMatrix4(m), q0 = new Q().setFromRotationMatrix(m), qA = new Q().setFromRotationMatrix(this.iA);
    const p1 = new V(...q.p).applyMatrix4(this.iA), q1 = qA.clone().multiply(new Q().setFromEuler(new THREE.Euler(...q.r, 'YXZ'))).multiply(new Q().setFromUnitVectors(w.clone().negate(), new V(0, 1, 0)));
    const x = p0.lerp(p1, u).addScaledVector(new V(-1, -0.35, 0).applyQuaternion(qA), Math.sin(Math.PI * u) * 0.05); return new M4().compose(x, q0.slerp(q1, u), UNO).multiply(new M4().makeTranslation(-boca.x, -boca.y, -boca.z)); // da un rodeo por fuera: no cruza el arma
  }
  /** Un cartucho suelto va en la mano, no en su carril, hasta que lo empuja el pulgar. `H` = mano ya colocada, en el marco del arma. */
  suelto(t, H) { return this.fuera(t) > (this.a.cfg.riel?.mano ?? (this.a.cfg.fusil ? 0 : 0.012)) ? H.clone().multiply(this.iAg ??= matriz(this.agarre).invert()) : this.cargador(t); }
  /** Matriz de la mano y sus dedos en una clave. `iA` pasa del ojo al arma. */
  sitio(k, t, iA) {
    const P = this.a.P, C = this.a.cfg, R = C.recorrido, co = this.corre(t), z = co === null ? R : co * R, rel = (p, z = 0) => { const m = new M4().makeTranslation(0, 0, z).multiply(matriz(p)); return k.d ? m.premultiply(new M4().makeTranslation(...k.d)) : m; }; switch (k.en) {
      case 'apoyo': return [rel(P.apoyo, C.tubo ? (co ?? 0) * R : 0), P.apoyo.d]; case 'reten': return [rel(P.reten ?? P.apoyo), (P.reten ?? P.apoyo).d];
      case 'cargador': { const d = this.fuera(t), /* en la pistola, al final la mano resbala por el cargador: si no, los dedos chocan con la empuñadura */ n = C.riel?.mano ?? (C.fusil ? 0 : 0.012); return [this.vista(t, Math.max(d, n)).multiply(matriz(this.agarre)), d < n && P.empuja ? mezD(P.empuja.d, this.agarre.d, sm(d, 0, n)) : this.agarre.d]; } // el cartucho lo acaba de meter el pulgar: la mano no cabe en el tubo
      case 'corredera': { const m = rel(P.corredera, z), v = this.traba(t); return [v && C.riel ? new M4().makeTranslation(0, 0.0415, 0).multiply(new M4().makeRotationZ(-v * 0.62)).multiply(new M4().makeTranslation(0, -0.0415, 0)).multiply(m) : m, P.corredera.d]; } case 'atras': return [rel(P.corredera, R + 0.004), P.corredera.d];
      default: { const m = new M4().compose(new V(...k.p), new Q(...k.q), UNO); return [k.en === 'ojo' ? m.premultiply(iA) : m, k.dedos === 'pinza' ? this.agarre.d : typeof k.dedos === 'object' ? k.dedos : IZQ[k.dedos] ?? IZQ.media]; }
    }
  }
  /** Agarres que rodean una empuñadura: antes de irse hay que estirar los dedos, y al llegar se cierran con la palma ya apoyada. */
  envuelve(en) { return !this.a.cfg.tubo && en === 'cargador' ? ABRE : en === 'apoyo' && this.a.cfg.fusil ? this.a.cfg.sale?.abre ?? ESTIRA : null; }
  /** Por dónde se despega la mano de cada sitio, en el marco del arma. Arranca y frena desde cero: una mano no pasa de quieta a 4 m/s en un fotograma. */
  sale(en) { const F = this.a.cfg.fusil, s = this.a.cfg.sale?.[en]; if (s) return new V(...s); if (en === 'apoyo') return F ? new V(-0.07, -0.09, 0) : new V(-0.05, -0.04, -0.03); if (en === 'cargador') return new V(-0.075, 0, 0).addScaledVector(this.an.w, 0.035); if (en === 'reten') return new V(-0.12, 0, 0.01); if (en === 'corredera') return new V(-0.035, 0.03, 0); if (en === 'atras') return new V(-0.015, 0.05, 0.03); return null; }
  /** El viaje en curso: [cuándo suelta, cuándo vuelve a tocar]. null si está agarrada. */
  viaje(t) { const l = this.G.izq, C = (k) => TOCA.test(k.en) && !k.d; let i = 0; while (i < l.length - 2 && t > l[i + 1].t) i++; if (C(l[i]) && C(l[i + 1]) && (l[i].en === l[i + 1].en || /corr|atras/.test(l[i].en + l[i + 1].en) && /corr|atras/.test(l[i].en) && /corr|atras/.test(l[i + 1].en))) return null; let a = i, b = i + 1; while (a > 0 && !C(l[a])) a--; while (b < l.length - 1 && !C(l[b])) b++; return [l[a].t, l[b].t]; }
  /** Mano izquierda en el marco del arma, sus dedos y lo libre que va (0 = agarrada, 1 = viajando y con choques). Todo el viaje es una sola curva: se promedia lo que hay alrededor de cada instante, menos cuanto más cerca del agarre. */
  mano(t, A) {
    const v = this.viaje(t), r = v ? Math.min(0.085, t - v[0], v[1] - t) : 0; if (r <= 1e-3) return this.camino(t, A); const p = new V(), s = new V(), q = new Q(), x = new V(), P = new V(), S = [0, 0, 0, 0]; let n = 0, q0 = null;
    for (const [u, w] of MEDIA) { this.camino(t + u * r, A)[0].decompose(x, q, s); P.addScaledVector(x, w); n += w; const a = q.toArray(), k = q0 && a[0] * q0[0] + a[1] * q0[1] + a[2] * q0[2] + a[3] * q0[3] < 0 ? -w : w; q0 ??= a; for (let i = 0; i < 4; i++) S[i] += a[i] * k; }
    const [, d] = this.camino(t, A); return [new M4().compose(p.copy(P).multiplyScalar(1 / n), new Q(...S).normalize(), UNO), d];
  }
  camino(t, A) {
    const l = this.G.izq, iA = (this.iA = A.clone().invert()); let i = 0; while (i < l.length - 2 && t > l[i + 1].t) i++; const a = l[i], b = l[i + 1], [Ma, da] = this.sitio(a, t, iA); this.libreI = this.viaja = 0;
    if (t <= a.t || (a.en === b.en && TOCA.test(a.en) && !a.d && !b.d)) { const E = this.envuelve(a.en); if (!E) return [Ma, da]; const va = i + 2 < l.length ? (E === ABRE ? sm(t, b.t - 0.13, b.t - 0.05) : sm(t, b.t - 0.15, b.t - 0.07)) : 0, viene = i > 0 && l[i - 1].en !== a.en ? 1 - sm(t, a.t, a.t + 0.1) : 0; return [Ma, mezD(da, E, Math.max(va, viene))]; } const [Mb, db] = this.sitio(b, t, iA); if (t >= b.t) return [Mb, db];
    const h = b.t - a.t, u = (t - a.t) / h, w0 = sm(u, 0, 1), P = (m) => new V().setFromMatrixPosition(m), p0 = P(Ma), p1 = P(Mb), ta = TOCA.test(a.en), tb = TOCA.test(b.en), tan = (j) => { const k = l[j], x = l[j - 1], y = l[j + 1]; if (!x || !y || TOCA.test(k.en) || (x.en === k.en && x.p?.join() === k.p?.join()) || (y.en === k.en && y.p?.join() === k.p?.join())) return new V(); return P(this.sitio(y, t, iA)[0]).sub(P(this.sitio(x, t, iA)[0])).multiplyScalar((h * 0.85) / (y.t - x.t)); };
    const largo = ta && tb ? 1 : Math.min(1, Math.max(0, p0.distanceTo(p1) - 0.05) / 0.2), m0 = tan(i), m1 = tan(i + 1), // si el tramo es corto no hace falta apartarse: hacerlo es un latigazo
      u2 = u * u, u3 = u2 * u, u4 = u3 * u, u5 = u4 * u, qn = 10 * u3 - 15 * u4 + 6 * u5, w = ta || tb ? qn : w0, // junto al arma, primero se despega y luego viaja: el camino arranca más despacio que la separación
      p = ta || tb ? p0.multiplyScalar(1 - qn).addScaledVector(m0, u - 6 * u3 + 8 * u4 - 3 * u5).addScaledVector(p1, qn).addScaledVector(m1, -4 * u3 + 7 * u4 - 3 * u5) : p0.multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(m0, u3 - 2 * u2 + u).addScaledVector(p1, 3 * u2 - 2 * u3).addScaledVector(m1, u3 - u2), sa = this.sale(a.en), sb = this.sale(b.en), corr = /corr|atras/; if (!(corr.test(a.en) && corr.test(b.en)) && a.en !== b.en) { const lejos = (x) => 49 * x * x * (1 - x) ** 3 * largo; if (sa) p.addScaledVector(sa, lejos(u)); if (sb) p.addScaledVector(sb, lejos(1 - u)); }
    const q = new Q().setFromRotationMatrix(Ma).slerp(new Q().setFromRotationMatrix(Mb), w); let d;
    if ((corr.test(a.en) && corr.test(b.en)) || (a.en === b.en && ta)) d = db; else { const ea = this.envuelve(a.en), eb = this.envuelve(b.en), M = IZQ.media, x = ta ? (ea ? mezD(ea, M, sm(u, 0.35, 0.65)) : mezD(da, M, sm(u, 0, 0.3))) : da, y = tb ? (eb ? mezD(M, eb, sm(u, 0.35, 0.65)) : mezD(M, db, sm(u, 0.72, 1))) : db; d = ta || tb ? mezD(x, y, ta && tb ? sm(u, 0.4, 0.7) : ta ? sm(u, 0.3, 0.8) : sm(u, 0.2, 0.7)) : mezD(da, db, w); this.viaja = (ta ? sm(u, 0.04, 0.28) : 1) * (tb ? 1 - sm(u, 0.8, 0.98) : 1); this.libreI = (ta ? sm(u, 0.04, 0.45) : 1) * (tb ? 1 - sm(u, 0.65, 0.98) : 1); } // los dedos solo se abren al soltar y solo se cierran al llegar
    return [new M4().compose(p, q, UNO), d];
  }
  /** La derecha no suelta el arma: solo aprieta el botón, con el índice en el fusil y con el pulgar en la pistola. */
  derecha(d, t) { if (this.G.pulsa === undefined) return d; const x = lim(1 - Math.abs(t - this.G.pulsa) / 0.11, 0, 1); if (!x) return d; const y = sm(x, 0, 1); return this.a.cfg.fusil ? { ...d, index: d.index.map((v, i) => v + [0.12, 0.06, 0.2, 0.1][i] * y) } : { ...d, thumb: d.thumb.map((v, i) => v + [0.1, 0.02, 0.22, 0.16][i] * y) }; }
}

/** El cargador vacío que cae: mientras está dentro resbala por el riel y se lleva el arma consigo; al salir es un cuerpo libre con la gravedad de verdad. */
export class Caida {
  constructor(a, A, abajo) { this.a = a; this.an = anatomia(a); this.d = 0; this.v = 0.35; this.libre = false; this.t = 0; this.M = A.clone(); this.g = abajo.clone().multiplyScalar(9.8); }
  tick(dt, A) {
    this.t += dt; const { w, L, boca } = this.an, W = w.clone().transformDirection(A);
    if (!this.libre) { this.v += Math.max(2.5, this.g.dot(W)) * dt; this.d += this.v * dt; this.M.copy(A).multiply(this.an.posa(this.d)); if (this.d >= L) { this.libre = true; this.vel = W.multiplyScalar(this.v); this.c = boca.clone().addScaledVector(w, 0.07); this.pos = this.c.clone().applyMatrix4(this.M); this.q = new Q().setFromRotationMatrix(this.M); this.om = new V(1.6, 0, 0.9).transformDirection(A).multiplyScalar(2.2); } return this.M; }
    this.vel.addScaledVector(this.g, dt); this.pos.addScaledVector(this.vel, dt); const l = this.om.length() * dt; this.q.premultiply(new Q().setFromAxisAngle(this.om.clone().normalize(), l)); return this.M.compose(this.pos, this.q, UNO).multiply(new M4().makeTranslation(-this.c.x, -this.c.y, -this.c.z));
  }
}
