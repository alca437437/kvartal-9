// Meter balas en un cargador, una a una. Los movimientos están horneados en public/anim/clips/carga-<arma>.json (tools/anim/balas.py) por trozos que empiezan y acaban
// con la mano en el mismo sitio; aquí se encadenan tantos como balas haya: entra · bala, bala… · puñado (cada 6, vuelta al bolsillo) · sale.
import * as THREE from 'three';
import { CLIPS, EN, muestrea, matrizDe, dedosDe } from './clip.js';
const M4 = THREE.Matrix4, V = THREE.Vector3, sm = THREE.MathUtils.smoothstep, lim = THREE.MathUtils.clamp;
/** De qué arma es cada cargador. */
export const CARGADORES = { cargador: { arma: 'polimero' }, cargadorS: { arma: 'servicio' }, cargadorM4: { arma: 'm4a4' }, cargadorAK: { arma: 'ak74' }, cargadorMP5: { arma: 'mp5' } };
const PUNADO = 6, BALA = 75, r3 = (x) => +x.toFixed(3); // balas que se sacan del bolsillo de una vez · dónde empieza la bala en el clip
/** El gesto de meter `n` balas: los trozos, cuándo entra cada una (`tiempos`) y los sonidos. */
export function gestoCarga(id, n) {
  const arma = CARGADORES[id].arma, C = CLIPS['carga-' + arma], T = C.tramos, partes = [], tiempos = [], ev = []; let t = 0;
  const pon = (k) => { const [a, b, E] = T[k]; partes.push({ t, a, b }); if (E !== null) tiempos.push(r3(t + E - a)); for (const e of C.ev) if (e.t >= a && (e.t < b || k === 'sale')) ev.push({ ...e, t: r3(t + e.t - a) }); t += b - a; };
  pon('entra'); for (let i = 0; i < n; i++) pon(i === n - 1 ? 'sale' : (i + 1) % PUNADO === 0 ? 'puno' : 'b' + (i % 3)); return { arma, C, partes, tiempos, ev, dur: r3(t), campo: C.campo ?? 0 };
}
export class Llenado {
  constructor(escena) { this.g = new THREE.Group(); escena.add(this.g); this.g.visible = false; this.m = {}; this.w = 0; this.o = []; }
  /** El cargador de un arma y una de sus balas. `pist` = el arma montada; `magEnArma` = dónde lleva el cargador. */
  ponCargador({ pist, magEnArma }, arma) {
    if (this.m['mag_' + arma]) return; const i = pist.cargador.children.indexOf(pist.lleno), v = pist.vacio ? pist.cargador.children.indexOf(pist.vacio) : -1;
    const mete = (n, o) => { const c = new THREE.Group(); c.matrixAutoUpdate = false; c.visible = false; c.add(o); o.traverse((q) => { q.frustumCulled = false; if (q.isMesh) q.castShadow = q.receiveShadow = true; }); this.g.add(c); return (this.m[n] = c); };
    const c = pist.cargador.clone(true), g = new THREE.Group(); c.visible = true; g.add(c); magEnArma.decompose(c.position, c.quaternion, c.scale); mete('mag_' + arma, g).userData = { lleno: c.children[i], vacio: v < 0 ? null : c.children[v] };
    const b = pist.bala.clone(true), h = new THREE.Group(); b.visible = true; b.traverse((q) => (q.visible = true)); h.add(b); pist.grupo.updateMatrixWorld(true); pist.grupo.matrixWorld.clone().invert().multiply(pist.bala.matrixWorld).decompose(b.position, b.quaternion, b.scale); b.position.set(0, 0, 0); b.updateMatrixWorld(true); b.position.sub(new THREE.Box3().setFromObject(b).getCenter(new V())); mete('bala_' + arma, h);
  }
  tick(dt, cura) {
    if (cura) this.cura = cura; this.w = lim(this.w + (cura ? dt / 0.22 : -dt / 0.2), 0, 1); const G = this.cura?.gesto; if (!G || this.w <= 0) { this.cura = null; this.g.visible = false; return null; }
    const t = Math.min(this.cura.t, G.dur - 1e-4), p = G.partes.findLast((q) => q.t <= t) ?? G.partes[0], o = muestrea(G.C, Math.min(p.a + t - p.t, p.b), this.o), e = new THREE.Euler(o[3], o[4], o[5], 'YXZ'), A = new M4().makeRotationFromEuler(e).setPosition(o[0], o[1] + 0.022, o[2]); // un poco más arriba que en el horno: los labios del cargador, lejos del borde de la pantalla
    this.g.visible = true; for (const k in this.m) this.m[k].visible = false; const mag = this.m['mag_' + G.arma], b = this.m['bala_' + G.arma], n = this.cura.carga ? this.cura.carga.mag.balas : 0; mag.visible = true; mag.matrix.copy(A); const u = mag.userData, hay = n > 0; if (u.lleno) u.lleno.visible = hay; if (u.vacio) u.vacio.visible = !hay;
    b.visible = o[EN.va] > 0.99; if (b.visible) b.matrix.copy(A).multiply(matrizDe(o, EN.mag));
    return { w: sm(this.w, 0, 1), campo: G.campo * sm(this.w, 0, 1), D: matrizDe(o, EN.D).premultiply(A), I: matrizDe(o, EN.I).premultiply(A), dD: dedosDe(o, EN.dD), dI: dedosDe(o, EN.dI), cam: [o[EN.cam], o[EN.cam + 1], o[EN.cam + 2]], ev: G.ev };
  }
}
