// Animaciones horneadas: se calculan fuera del juego (tools/anim) con las manos y las armas de verdad, y aquí solo se leen.
//   Cada fotograma: pose del arma sobre la cadera (6), cámara (3), corredera, palanca trabada, mano izquierda (sitio 3, giro 4, dedos 21), mano derecha (igual),
//   cargador (sitio 3, giro 4) y dónde está: 0 = puesto, 1 = en la mano, -1 = no hay. Manos y cargador van en el marco del arma.
import * as THREE from 'three';
const M4 = THREE.Matrix4, V = THREE.Vector3, Q = THREE.Quaternion, UNO = new V(1, 1, 1);
const DEDOS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
export const CLIPS = {};
const lee = (j) => { const b = Uint8Array.from(atob(j.datos), (c) => c.charCodeAt(0)), u = new Uint16Array(b.buffer), F = new Float32Array(u.length), k = j.canales; for (let i = 0; i < u.length; i++) F[i] = j.lo[i % k] + u[i] * j.esc[i % k]; const { datos, lo, esc, ...r } = j; return { ...r, F }; };
export async function cargaClip(n, base = 'public/anim/clips/') { return (CLIPS[n] = lee(await (await fetch(`${base}${n}.json`)).json())); }
export async function cargarClips() { const j = await (await fetch('public/anim/clips/indice.json')).json(); await Promise.all(j.clips.map((n) => cargaClip(n))); CLIPS.armas = j.armas; }
/** Los canales en el segundo `t`, entre fotograma y fotograma. */
export function muestrea(c, t, o = []) {
  const k = c.canales, x = Math.min(c.n - 1, Math.max(0, t * c.fps)), i = Math.min(c.n - 2, Math.floor(x)), w = x - i, a = i * k, b = a + k; for (let j = 0; j < k; j++) o[j] = c.F[a + j] + (c.F[b + j] - c.F[a + j]) * w; return o;
}
const p_ = new V(), q_ = new Q();
export const matrizDe = (o, i, m = new M4()) => m.compose(p_.set(o[i], o[i + 1], o[i + 2]), q_.set(o[i + 3], o[i + 4], o[i + 5], o[i + 6]).normalize(), UNO);
export const dedosDe = (o, i) => { const d = {}; for (let j = 0; j < 5; j++) d[DEDOS[j]] = [o[i + j * 4], o[i + j * 4 + 1], o[i + j * 4 + 2], o[i + j * 4 + 3]]; d.palma = o[i + 20]; return d; };
export const EN = { arma: 0, cam: 6, corre: 9, traba: 10, I: 11, dI: 18, D: 39, dD: 46, mag: 67, va: 74 };

const sm = THREE.MathUtils.smoothstep, lim = THREE.MathUtils.clamp;
/** Mezcla de dos juegos de dedos. */
export function mezD(a, b, w) { if (w <= 0) return a; if (w >= 1) return b; const d = {}; for (const f of DEDOS) d[f] = a[f].map((x, i) => x + (b[f][i] - x) * w); d.palma = (a.palma ?? 0) + ((b.palma ?? 0) - (a.palma ?? 0)) * w; return d; }
/** El riel del arma: a `d` metros de su sitio, dónde está el cargador. Primero lo que pida el arma (inclinarse sobre una pestaña, resbalar) y luego recto hacia fuera. */
export function rielDe(pist) {
  const r = pist.cfg.riel, w = pist.pozo, T = (v, k) => new M4().makeTranslation(v.x * k, v.y * k, v.z * k); if (!r) return (d) => T(w, d);
  if (r.va) { const u = new V(...r.va), e = 0.016; return (d) => { const x = d - r.tramo, f = x <= -e ? 0 : x >= e ? x : (x + e) ** 2 / (4 * e); return T(u, d - f).multiply(T(w, f)); }; }
  const [y, z] = r.gira; return (d) => T(w, Math.max(0, d - r.tramo)).multiply(new M4().makeTranslation(0, y, z)).multiply(new M4().makeRotationX(r.ang * Math.min(1, d / r.tramo))).multiply(new M4().makeTranslation(0, -y, -z));
}
/** Una animación en marcha sobre un arma. Las de la escopeta se hornean con tres cartuchos y aquí se repiten los de en medio. */
export class Toma {
  constructor(a, tipo) { this.a = a; this.tipo = tipo; this.C = CLIPS[`${a.tipo}-${tipo}`]; this.anat = CLIPS.armas[a.tipo]; this.w = a.pist.pozo; this.boca = this.anat && new V(...this.anat.boca); this.o = []; this.monta(this.C.tubo ? a.metera : 0); }
  monta(n) {
    this.n = n; const C = this.C, u = C.tubo; if (!u) { this.dur = C.dur; this.ev = C.ev; return; } this.dur = C.dur + (n - u.n) * u.TC; this.ev = []; const fin = u.T0 + (u.n - 1) * u.TC;
    for (const e of C.ev) { if (e.t < u.T0) this.ev.push(e); else if (e.t >= fin) this.ev.push({ ...e, t: e.t + (n - u.n) * u.TC }); else for (let k = Math.floor((e.t - u.T0) / u.TC); k < n - 1; k += u.n - 1) this.ev.push({ ...e, t: e.t + (k - Math.floor((e.t - u.T0) / u.TC)) * u.TC }); } this.ev.sort((x, y) => x.t - y.t);
  }
  /** Segundo de la animación horneada que toca en el segundo `t`. */
  donde(t) { const u = this.C.tubo; if (!u || t < u.T0) return t; const k = Math.floor((t - u.T0) / u.TC); return k >= this.n - 1 ? t + (u.n - this.n) * u.TC : t - k * u.TC + (k % (u.n - 1)) * u.TC; }
  /** Deja de meter cartuchos: acaba el que lleva en la mano y vuelve a empuñar. */
  corta(t) { const u = this.C.tubo, n = Math.min(this.n, Math.max(1, Math.ceil((t - u.T0 - 0.12) / u.TC))); if (n === this.n) return false; this.monta(n); this.t = null; return true; }
  en(t) { if (this.t !== t) { this.t = t; muestrea(this.C, this.donde(t), this.o); this.sitio = Math.round(this.C.F[Math.round(Math.min(this.C.n - 1, Math.max(0, this.donde(t) * this.C.fps))) * this.C.canales + EN.va]); } return this.o; }
  /** Metros que el cargador ha salido de su sitio. */
  fuera(t) { this.en(t); if (this.sitio !== 1 || !this.boca) return 0; return new V().copy(this.boca).applyMatrix4(matrizDe(this.o, EN.mag)).sub(this.boca).length(); }
  toca(cual) { const k = this.C.canales; return (this['_' + cual] ??= (() => { for (let i = 0; i < this.C.n; i++) if (this.C.F[i * k + cual] > 0.01) return true; return false; })()); }
  corre(t) { return this.toca(EN.corre) ? lim(this.en(t)[EN.corre], 0, 1) : null; }
  traba(t) { return lim(this.en(t)[EN.traba], 0, 1); }
  mano(t, l) { const o = this.en(t), i = l === 'i' ? EN.I : EN.D; return [matrizDe(o, i), dedosDe(o, i + 7)]; }
  cargador(t) { return matrizDe(this.en(t), EN.mag); }
}
/** Un clip suelto (golpe, sacar, bombeo…) en el segundo t. */
export const suelto = (n, t, o = []) => muestrea(CLIPS[n], t, o);

/** El cargador vacío que cae: mientras está dentro resbala por el riel y se lleva el arma consigo; al salir es un cuerpo libre con la gravedad de verdad. */
export class Caida {
  constructor(a, A, abajo) { const n = CLIPS.armas[a.tipo]; this.w = a.pist.pozo.clone(); this.L = n.L + 0.006; this.boca = new V(...n.boca); this.posa = rielDe(a.pist); this.d = 0; this.v = 0.35; this.libre = false; this.t = 0; this.M = A.clone(); this.g = abajo.clone().multiplyScalar(9.8); }
  tick(dt, A) {
    this.t += dt; const { w, L, boca } = this, W = w.clone().transformDirection(A);
    if (!this.libre) { this.v += Math.max(2.5, this.g.dot(W)) * dt; this.d += this.v * dt; this.M.copy(A).multiply(this.posa(this.d)); if (this.d >= L) { this.libre = true; this.vel = W.multiplyScalar(this.v); this.c = boca.clone().addScaledVector(w, 0.07); this.pos = this.c.clone().applyMatrix4(this.M); this.q = new Q().setFromRotationMatrix(this.M); this.om = new V(1.6, 0, 0.9).transformDirection(A).multiplyScalar(2.2); } return this.M; }
    this.vel.addScaledVector(this.g, dt); this.pos.addScaledVector(this.vel, dt); const l = this.om.length() * dt; this.q.premultiply(new Q().setFromAxisAngle(this.om.clone().normalize(), l)); return this.M.compose(this.pos, this.q, UNO).multiply(new M4().makeTranslation(-this.c.x, -this.c.y, -this.c.z));
  }
}
