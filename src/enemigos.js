// Un soldado: lo que ve y oye, cómo usa la cobertura, cómo dispara y cómo se mueve. Lo que hacen entre todos lo decide escuadra.js.
// Ideas tomadas de SAIN (Solarint) y LAMBS Danger (nkenny), sin su código: esconderse y asomarse, aguantar más escondido cuanto más fuego recibe, cambiar de sitio si lo flanquean.
import * as THREE from 'three';
import { Cuerpo } from './soldado.js';
import { DE_PIE } from './tactica.js';
import { nuevo, sortear, cartuchos } from './objetos.js';
import { encajona } from './inventario.js';
import { apostado, alcanza } from './apostados.js';
import * as S from './sonido.js';

const V = THREE.Vector3, lerp = THREE.MathUtils.lerp, az = (a, b) => a + Math.random() * (b - a), dif = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ZONAS = [['cabeza', 'Head', null, 0.135, 0.1], ['torax', 'Spine1', 'Neck', 0.19], ['abdomen', 'Hips', 'Spine1', 0.175], ['brazoI', 'LeftArm', 'LeftHand', 0.075], ['brazoD', 'RightArm', 'RightHand', 0.075], ['piernaI', 'LeftUpLeg', 'LeftFoot', 0.1], ['piernaD', 'RightUpLeg', 'RightFoot', 0.1]];
const MULT = { cabeza: 1, torax: 1, abdomen: 0.8, brazoI: 0.45, brazoD: 0.45, piernaI: 0.5, piernaD: 0.5 };
/** Lo que llevan. cap = balas; recarga = segundos; entre = segundos entre tiros de una ráfaga; rafaga = [mínimo, variación] de cerca, a media distancia, de lejos y a ciegas; desvio = por cuánto se multiplica el del nivel; dano = [de, a, mínimo]; pierde = [m a partir de los que afloja, lo que pierde por metro]. */
export const LLEVA = {
  fusil: { cap: 30, recarga: 2.6, entre: [0.1, 0.1], rafaga: [[3, 4], [2, 2], [1, 2], [3, 4]], desvio: 1, dano: [25, 35, 8], pierde: [40, 0.12], fogonazo: 0.6 },
  pistola: { pistola: true, cap: 17, recarga: 2.1, entre: [0.19, 0.3], rafaga: [[2, 3], [1, 2], [1, 1], [2, 2]], desvio: 1.6, dano: [19, 26, 8], pierde: [15, 0.25], fogonazo: 0.4 },
};
/** A un francotirador, que es un bulto en una ventana, se le da más fácil cuanto más lejos está: por cuánto se agranda la zona de impacto, de cerca y desde los 70 m. */
export const BLANCO = [1.35, 2.3];
/** Dificultad. vista = metros; detecta = rapidez con que se dan cuenta; punteria y brusca = desvío del arma ya asentada y recién encarada, en radianes; asienta = segundos hasta apuntar bien; reaccion = segundos hasta el primer tiro;
 *  movil = desvío de más por cada m/s que lleves; temple = cuánto los asusta el fuego; pausa = descanso entre ráfagas; aviso = lo que tarda en correrse la voz; granadas = por cabeza, y otras tantas cegadoras; asoman = cuántos a la vez. */
export const NIVELES = {
  medio: { vista: 72, detecta: 1, punteria: 0.0105, brusca: 0.034, asienta: 1.25, reaccion: [0.32, 0.6], movil: 0.0034, temple: 1, pausa: 1, aviso: 1, granadas: 1, asoman: 2 },
  maximo: { vista: 105, detecta: 2.4, punteria: 0.0042, brusca: 0.014, asienta: 0.4, reaccion: [0.15, 0.26], movil: 0.0011, temple: 0.45, pausa: 0.5, aviso: 0.35, granadas: 1, asoman: 3 },
};
export const NIVEL = { ...NIVELES.maximo };

export class Enemigo {
  constructor(escena, mapa, x, z, n, esc, vida = 100, { arma = 'fusil', atento = 1, reflejos = 1 } = {}) {
    this.trae = LLEVA[arma]; this.atento = atento; this.reflejos = reflejos;
    Object.assign(this, { escena, mapa, n, esc, tac: esc.tac, pos: new V(x, 0, z), giro: Math.random() * 6, vida, cabeza: 30, muerto: false, camino: [], visto: 0, ve: false, veCuerpo: false, veCabeza: false, sabe: null, balas: this.trae.cap, granadas: NIVEL.granadas, cegadoras: NIVEL.granadas, ciego: 0,
      miedo: 0, audacia: az(0, 1.2), asentado: 0, tDisp: 0.5, rafaga: 0, recarga: 0, tPensar: Math.random() * 0.12, vel: 0, mx_: 0, mz_: 0, dist: 0, atasco: 0, atascos: 0, pierna: false, fase: 'libre', tFase: 0, cob: null, tCob: 0, alt: 1.62, baja: false, piernas: 0, ladea: 0, alza: 0, espera: az(0, 3), prisa: -9, tramo: -1, api: null });
    this.cu = new Cuerpo(n, arma); this.raiz = this.cu.raiz; this.huesos = this.cu.h; escena.add(this.raiz); esc.miembros.push(this); this.pos.y = mapa.mundo.suelo(x, z, 0.5); this.colocar();
  }
  get estado() { return this.fase === 'libre' && !this.sabe ? (this.esc.estado === 'combate' ? 'busca' : this.esc.estado) : this.sabe && this.esc.t - this.sabe.t < 6 && this.sabe.seguro ? 'combate' : this.esc.estado; }

  /** Pone el cuerpo donde está, sin moverlo (pruebas y primer fotograma). */
  colocar() { this.cu.tick(1 / 60, this.postura({ quieto: 1 }, 1, 0)); }
  postura(marcha, ritmo, ap) { return { x: this.pos.x, y: this.pos.y, z: this.pos.z, giro: this.giro, piernas: this.piernas, alza: this.alza, ladea: this.ladea, mira: this.miraCabeza || 0, marcha, ritmo, ap, detalle: this.detalle !== false }; }
  ojo(v = new V()) { return v.set(this.pos.x, this.pos.y + this.alt, this.pos.z); }
  boca() { return this.cu.boca(); }
  /** Lo que le queda en el cargador, contado como si fuese de 30: así las decisiones valen para cualquier arma. */
  get carga() { return (this.balas / this.trae.cap) * 30; }

  /** Choque de una bala con las cápsulas del cuerpo. */
  rayo(o, d, max) {
    if (this.muerto) return null;
    const cx = this.pos.x - o.x, cz = this.pos.z - o.z, pr = cx * d.x + cz * d.z, h = Math.hypot(d.x, d.z) || 1;
    if (Math.abs(cx * d.z - cz * d.x) / h > 1.1 || pr < -1) return null;
    let mejor = null; const a = new V(), b = new V(), u = new V(), w = new V(), mas = this.tirador ? lerp(...BLANCO, THREE.MathUtils.smoothstep(Math.hypot(cx, cz), 8, 70)) : 1;
    for (const [zona, h1, h2, r, sube] of ZONAS) {
      this.huesos[h1].getWorldPosition(a); if (h2) this.huesos[h2].getWorldPosition(b); else { a.y += sube; b.copy(a); b.y += 0.02; }
      u.subVectors(b, a); w.subVectors(o, a);
      const B = d.dot(u), C = u.dot(u), D = d.dot(w), E = u.dot(w), den = C - B * B;
      let s = den > 1e-8 ? (E - B * D) / den : 0; s = Math.max(0, Math.min(1, s));
      const t = B * s - D; if (t < 0 || t > max) continue;
      const px = o.x + d.x * t - (a.x + u.x * s), py = o.y + d.y * t - (a.y + u.y * s), pz = o.z + d.z * t - (a.z + u.z * s), d2 = px * px + py * py + pz * pz;
      if (d2 < r * r * mas * mas) { const t2 = t - Math.sqrt(Math.max(0, r * r - d2)); /* lo que se agranda no asoma por delante: si no, se le daría a través del pretil */ const q = mas > 1 ? d2 / (r * r) : t2; if (!mejor || q < mejor.q) mejor = { t: t2, zona, q, carne: d2 > r * r ? new V(a.x + u.x * s + (px * r) / Math.sqrt(d2), a.y + u.y * s + (py * r) / Math.sqrt(d2), a.z + u.z * s + (pz * r) / Math.sqrt(d2)) : null /* dónde sangra, si la bala pasó junto al cuerpo */ }; } // con la zona agrandada cuenta la parte del cuerpo más cercana a la bala: un tiro a la cabeza sigue siendo a la cabeza
    }
    return mejor;
  }

  /** `d` = hacia dónde iba la bala y `fuerza` lo que empuja: con eso el cuerpo se dobla y cae hacia donde toca. */
  herir(zona, dano, desde, d = null, fuerza = 1) {
    if (this.muerto) return false; this.desde = desde ? new V(desde.x, desde.y || 0, desde.z) : null;
    if (zona === 'cabeza') this.cabeza -= dano; else this.vida -= dano * MULT[zona];
    if (zona.startsWith('pierna')) { this.pierna = true; this.tDisp = Math.max(this.tDisp, 0.55); this.asentado = 0; this.vel *= 0.2; } /* se le va la pierna */ if (zona.startsWith('brazo')) { this.manco = 7; this.tDisp = Math.max(this.tDisp, 0.8); this.rafaga = 0; } // suelta el gatillo y tira peor un rato
    if (this.vida <= 0 || this.cabeza <= 0) { this.morir(); if (d && !this.puesto) this.empuje = new V(d.x, 0, d.z).multiplyScalar(1.5 * fuerza); return true; }
    if (Math.random() < 0.6) this.esc.voz(this, 'herido');
    this.cu.recibe(d, fuerza); this.tDisp = Math.max(this.tDisp, 0.18 + 0.27 * NIVEL.temple); this.asentado = 0; this.miedo = Math.min(1, this.miedo + 0.5 * NIVEL.temple);
    if (this.fase === 'oculto' || this.fase === 'asoma') { if (this.fase === 'oculto') this.cob = null; this.fase = 'oculto'; this.tFase = az(1, 2.2); } // herido a cubierto: ese sitio ya no vale
    if (desde) this.alertar(desde, true); return false;
  }

  /** El empujón de la última bala: unos centímetros, y sin atravesar paredes. */
  arrastra(dt) { const e = this.empuje, x = this.pos.x, z = this.pos.z; this.pos.addScaledVector(e, dt); this.mapa.mundo.separar(this.pos, 0.3, 0.6); this.cu.mueve(this.pos.x - x, this.pos.z - z); this.bote.pos.x += this.pos.x - x; this.bote.pos.z += this.pos.z - z; e.multiplyScalar(Math.exp(-5.5 * dt)); if (e.lengthSq() < 0.003) this.empuje = null; }

  morir() {
    this.muerto = true; this.cu.muere(); this.tMuerte = 0; const l = [];
    l.push(cartuchos());
    this.bote = encajona({ pos: new V(this.pos.x, this.pos.y + 0.4, this.pos.z), nombre: 'Cadáver de soldado', objetos: [...l, ...sortear('cadaver'), ...(Math.random() < 0.18 ? [nuevo(['casco', 'blindaje', 'auriculares'][Math.floor(Math.random() * 3)])] : [])], cuerpo: true }); this.esc.cae(this);
  }

  /** Un culatazo: pierde el hilo un momento. */
  aturde(s) { if (this.muerto) return; this.tDisp = Math.max(this.tDisp, s); this.rafaga = 0; this.asentado = 0; this.vel = 0; }
  /** Una cegadora le ha dado en los ojos. */
  ciega(s) { if (this.muerto) return; this.ciego = Math.max(this.ciego, s); this.rafaga = 0; this.asentado = 0; this.visto = 0; }
  /** Le han dado o le avisan: sabe más o menos de dónde. */
  alertar(p, seguro = false) { if (!this.muerto) this.esc.informa(this, p.x, p.z, seguro, seguro ? 1.5 : 5, p.y); }
  /** Una bala le ha pasado cerca: se agacha y se hace una idea de dónde ha salido, peor cuanto más lejos. */
  susto(d, p) { if (this.muerto) return; this.miedo = Math.min(1, this.miedo + (1.8 - d) * 0.22 * NIVEL.temple); if (!this.sabe || this.esc.t - this.sabe.t > 2) { this.esc.oye(this, p.x, p.z, Math.min(14, 2 + this.pos.distanceTo(p) * 0.16), p.y); this.miraA = { a: Math.atan2(p.x - this.pos.x, p.z - this.pos.z), t: 2.5 }; } }
  oir(p, alcance) {
    alcance *= this.oido ?? 1;
    const d = Math.hypot(this.pos.x - p.x, (this.pos.y - p.y) * 1.4, this.pos.z - p.z); if (this.muerto || d > alcance || (this.sabe && this.esc.t - this.sabe.t < 1.5)) return; if (alcance < 20 && !this.mapa.mundo.libre(this.ojo(), { x: p.x, y: p.y + 1.2, z: p.z }) && d > alcance * 0.7) return; // los pasos, tras un muro, se oyen menos
    this.esc.oye(this, p.x, p.z, 0.8 + d * 0.13, p.y); if (d < 9) this.miraA = { a: Math.atan2(p.x - this.pos.x, p.z - this.pos.z), t: 1.6 };
  }
  /** Lo más reciente entre lo que sabe él y lo que le han dicho. */
  conoce() { const a = this.sabe, b = this.esc.contacto, c = a && (!b || a.t >= b.t) ? a : b; return c ? { x: c.x, y: c.y || 0, z: c.z, p: c.p ?? -1, s: c.s, seguro: c.seguro, edad: this.esc.t - c.t } : null; }
  /** Desde `q` se vería dónde está `c`: vale para avanzar. Si vale, la coge. */
  ve_a(q, c) { const r = this.tac.ruta(this.pos, q, c, 2.2); if (!r.length || r.largo > 26) return false; this.cob = q; this.camino = r; this.fase = 'va'; return true; }

  percibe(dt, jug) {
    const d = this.pos.distanceTo(jug.pos), ojo = this.ojo(), dx = jug.pos.x - this.pos.x, dz = jug.pos.z - this.pos.z, comb = this.esc.estado === 'combate'; this.dJug = d; this.tPensar -= dt;
    if (this.tPensar <= 0) {
      this.tPensar = d > 60 ? 0.25 : 0.1; this.ve = this.veCabeza = this.veCuerpo = false; const ang = Math.abs(dif(Math.atan2(dx, dz) - this.giro - (this.miraCabeza || 0)));
      if (!jug.salud.muerto && d < (this.vista || NIVEL.vista) && (!this.puesto || alcanza(this, jug)) && (ang < (comb ? 1.35 : 1.13) || d < 2.2)) { this.veCabeza = this.mapa.mundo.libre(ojo, jug.ojo); this.veCuerpo = this.mapa.mundo.libre(ojo, { x: jug.pos.x, y: jug.pos.y + jug.alto * 0.62, z: jug.pos.z }); this.ve = this.veCabeza || this.veCuerpo; this.borde = ang > 0.8; }
    }
    // cuesta más verlo lejos, agachado, quieto o por el rabillo del ojo
    if (this.ve) this.visto = Math.min(1, this.visto + (dt * NIVEL.detecta * this.atento * (comb ? 2.6 : this.esc.estado === 'busca' ? 1.6 : 1) * (jug.alto < 1.3 ? 0.6 : 1) * (jug.vel > 2.5 ? 1.5 : jug.vel < 0.3 ? 0.75 : 1) * (this.borde ? 0.55 : 1) * (this.veCuerpo ? 1 : 0.6)) / (0.25 + d / 32)); else this.visto = Math.max(0, this.visto - dt * 0.4);
    if (this.ve && this.visto >= 1) { if (!this.sabe || this.esc.t - this.sabe.t > 2.5) this.tDisp = Math.max(this.tDisp, az(...NIVEL.reaccion) * this.reflejos); this.esc.informa(this, jug.pos.x, jug.pos.z, true, 0, jug.pos.y); this.asentado = Math.min(1, this.asentado + dt / NIVEL.asienta); } else this.asentado = Math.max(0, this.asentado - dt * 1.4);
  }

  tick(dt, jug, api) {
    if (this.muerto) { if ((this.tMuerte += dt) < 4) { this.cu.tickMuerto(dt, this.enPiso ??= (x, z) => this.mapa.mundo.suelo(x, z, this.pos.y)); if (this.empuje) this.arrastra(dt); } return; } this.api = api;
    this.manco = Math.max(0, (this.manco || 0) - dt); if ((this.ciego -= dt) > 0) { this.ve = this.veCuerpo = this.veCabeza = false; this.tDisp = Math.max(this.tDisp, 0.3); this.miedo = 1; } else this.percibe(dt, jug); this.miedo = Math.max(0, this.miedo - dt * 0.2); this.recarga -= dt; this.tDisp -= dt; const c = this.conoce(), O = { dir: null, v: 0, mira: null, ap: 0, baja: false, ladea: 0, cabeza: 0, alza: null };
    this.aqui = this.tac.edif.donde(this.pos);
    if (this.puesto) apostado(this, dt, jug, c, O); else if (this.esc.asalto) this.asalta(dt, jug, c, O); else if (this.aqui) this.sale(jug, c, O);
    else if (c && (this.esc.estado === 'combate' || (this.sabe?.seguro && c.edad < 3))) this.combate(dt, jug, c, O); else { if (this.fase !== 'libre' && this.esc.estado === 'patrulla') { this.fase = 'libre'; this.cob = null; } this.esc.estado === 'busca' ? this.busca(dt, O) : this.patrulla(dt, O); if (this.carga < 18 && this.recarga <= 0) this.recargar(); }
    if (this.miraA && (this.miraA.t -= dt) > 0) { if (this.esc.estado !== 'combate') O.mira = this.miraA.a; } else this.miraA = null;
    if (this.habla && this.esc.estado === 'patrulla') O.cabeza = THREE.MathUtils.clamp(dif(Math.atan2(this.habla.a.pos.x - this.pos.x, this.habla.a.pos.z - this.pos.z) - this.giro), -1.1, 1.1); // le echa un ojo a quien le habla
    this.mueve(dt, O, api);
  }

  // --- combate -----------------------------------------------------------------------------------------
  combate(dt, jug, c, O) {
    const esc = this.esc, dT = Math.hypot(c.x - this.pos.x, c.z - this.pos.z), hacia = Math.atan2(c.x - this.pos.x, c.z - this.pos.z), rol = esc.rol(this); O.mira = hacia; O.ap = 1; this.tFase -= dt; this.tCob -= dt;
    const viendo = this.ve && this.visto >= 1; if (this.recarga <= 0 && this.balas <= 0) this.recargar();
    // ¿sigue valiendo el sitio? Si la amenaza se ha movido mucho o lo están viendo escondido, hay que cambiar
    if (this.cob && this.fase !== 'va') { const q = this.cob, mov = Math.hypot(q.amenaza.x - c.x, q.amenaza.z - c.z), a = Math.abs(dif(Math.atan2(q.amenaza.x - q.x, q.amenaza.z - q.z) - Math.atan2(c.x - q.x, c.z - q.z))); if ((mov > 4 && a > 0.55) || (dT > 48 && this.tFase < -2) || (rol === 'fuego' && !q.asomo && this.tFase < -3)) this.cob = null; else if (mov > 2.5 && this.fase === 'oculto') { q.amenaza = { x: c.x, z: c.z }; q.asomo = this.tac.asomo(q, { x: c.x, y: DE_PIE, z: c.z }); } }
    if (!this.cob && this.fase !== 'asoma') { this.fase = 'pecho'; this.camino = []; }
    if (!this.cob && this.tCob <= 0) { this.tCob = 0.5; if (!this.cogeCobertura(c, dT, rol)) { this.tCob = 1.6; this.fase = 'pecho'; } }

    if (this.fase === 'va') {
      const p = this.camino, q = this.cob, resta = p.length ? Math.hypot(q.x - this.pos.x, q.z - this.pos.z) : 0;
      if (!p.length) { this.fase = 'oculto'; this.tFase = this.prisa > esc.t ? 0 : az(0.3, 0.9); if (this.esc.plan?.flanco === this && this.meta) this.meta.ya = true; }
      else if (viendo && dT < 20 && this.balas > 0 && this.recarga <= 0 && this.miedo < 0.75) { O.v = 2.3; this.dispara(jug, c, dT, true); } // lo tiene delante: anda tirando
      else if (viendo && this.esc.plan?.flanco === this && this.esc.plan.estado === 'converge' && this.balas > 0) { O.baja = dT > 12; this.dispara(jug, c, dT, true); } // el flanco lo ha cogido de lado
      else { const vista = this.tac.vista?.a[this.tac.k(this.pos)]; O.v = resta < 3 ? 3 : vista || this.miedo > 0.4 || dT > 45 ? 5 : 3.7; O.ap = O.v > 3.2 ? 0 : 1; if (O.v > 3.2) O.mira = null; }
      if (O.v) this.sigue(O); return;
    }
    if (this.fase === 'oculto') {
      const q = this.cob; if (!q) { O.baja = true; return; } this.haciaPunto(O, q, 1.8); O.baja = !(this.tac.alto[q.k] && this.miedo < 0.5) || this.recarga > 0; O.ap = this.recarga > 0 ? 1 : 0.35;
      if (this.carga < 10 && this.recarga <= 0) { this.recargar(); return; }
      if (viendo && this.recarga <= 0 && this.balas > 0) { O.ap = 1; if (dT < 28) { this.fase = 'asoma'; this.asomoYa = { x: this.pos.x, z: this.pos.z }; this.tFase = az(1.2, 2.4); } return; } // lo ve sin asomarse: contesta
      const listo = this.tFase <= 0 || esc.t - esc.oportunidad < 1.5 || this.prisa > esc.t; if (listo && this.recarga <= 0 && this.miedo < 0.8 && rol !== 'retaguardia' && q.asomo && (c.edad < 8 || esc.suprime(this)) && esc.puedeAsomar(this)) { this.fase = 'asoma'; this.asomoYa = q.asomo; this.tFase = esc.suprime(this) ? az(2.8, 4.2) : az(1.7, 3.2); this.rafaga = 0; this.tDisp = Math.max(this.tDisp, 0.15); }
      if (rol === 'retaguardia') { O.mira = hacia + Math.PI + Math.sin(esc.t * 0.5 + this.n) * 0.9; if (viendo) this.fase = 'asoma'; }
      return;
    }
    if (this.fase === 'asoma') {
      const q = this.asomoYa || this.pos; this.haciaPunto(O, q, 2.2); O.ladea = q.s ? -q.s * 0.5 : 0; O.baja = false; const sup = esc.suprime(this);
      if (viendo) { this.dispara(jug, c, dT, true); if (this.tFase < 0.6 && this.miedo < 0.35 && dT > 9) this.tFase = Math.max(this.tFase, 0.4); } else if (sup || c.edad < 2.6) this.dispara(jug, c, dT, false);
      if (this.miedo > 0.72 || this.balas <= 0 || this.tFase <= 0) { this.fase = 'oculto'; this.tFase = az(0.8, 2) + this.miedo * 2.2; this.asomoYa = null; if (this.carga < 14) this.recargar(); }
      return;
    }
    // sin cobertura a mano: rodilla en tierra y a tirar
    O.baja = dT > 9; if (viendo) this.dispara(jug, c, dT, true); else if (c.edad > 3 && dT > 12) { this.fase = 'oculto'; this.cob = null; this.tCob = 0; }
  }

  cogeCobertura(c, dT, rol) {
    const esc = this.esc, otros = esc.vivos.filter((e) => e !== this).map((e) => e.cob || e.pos), rep = esc.t < esc.repliega, op = { amenaza: c, otros, ideal: rep ? 40 : rol === 'flanco' ? 15 : Math.max(15, Math.min(30, dT)), radio: rep ? 26 : 17, de: this.pos };
    if (rol === 'retaguardia') { op.tira = false; op.ideal = Math.min(38, dT + 3); }
    if (dT > 42 && !rep) { const g = esc.angulo ?? Math.atan2(this.pos.x - c.x, this.pos.z - c.z); op.de = { x: c.x + Math.sin(g) * 28, z: c.z + Math.cos(g) * 28 }; op.radio = 18; }
    const q = this.tac.cobertura(op); if (!q) return false; const r = this.tac.ruta(this.pos, q, c, 2.4, dT > 42 ? 14 : 0); if (!r.length && Math.hypot(q.x - this.pos.x, q.z - this.pos.z) > 1.3) return false; this.cob = q; this.camino = r; this.fase = 'va'; return true;
  }

  /** Ráfagas. Con `precisa` apunta a lo que ve; si no, tira al último sitio conocido para fijarlo. */
  dispara(jug, c, dT, precisa) {
    if (this.tDisp > 0 || this.recarga > 0 || this.balas <= 0 || this.cu.apunta < 0.85) return;
    const T = precisa ? new V(jug.pos.x, this.veCuerpo ? jug.pos.y + jug.alto * 0.7 : jug.ojo.y - 0.02, jug.pos.z) : new V(c.x + az(-0.8, 0.8), (c.y || 0) + 1.15 + az(-0.2, 0.4), c.z + az(-0.8, 0.8)), o = this.boca(), d = T.clone().sub(o), l = d.length(); d.divideScalar(l);
    if (Math.abs(dif(Math.atan2(d.x, d.z) - this.giro)) > 0.25) return; if (!this.mapa.mundo.libre(this.ojo(), o)) { this.tDisp = 0.1; return; } /* el cañón no atraviesa la pared */
    if (precisa && !this.mapa.mundo.limpio(o, T)) { T.y = jug.ojo.y - 0.02; if (!this.veCabeza || !this.mapa.mundo.limpio(o, T, 0.05)) { this.tDisp = 0.12; this.rafaga = 0; return; } d.copy(T).sub(o).normalize(); } // ve un trozo de ti, pero hay una barandilla, un peldaño o un canto en medio: no tira
    if (this.esc.cruza(this, o, d, l)) { this.tDisp = 0.25; this.rafaga = 0; return; }
    if (!precisa) { const h = this.mapa.mundo.rayo(o, d, l, true); if (h && h.t < l - 2.6) { this.tDisp = 0.5; return; } } // para fijarte tira a lo que te tapa, nunca a un muro o una escalera que esté a medio camino
    const A = this.trae; if (this.rafaga <= 0) { const [n, m] = A.rafaga[precisa ? (dT < 14 ? 0 : dT < 34 ? 1 : 2) : 3]; this.rafaga = n + Math.floor(Math.random() * m); }
    const s = precisa ? lerp(NIVEL.brusca, NIVEL.punteria, this.asentado) * A.desvio + Math.min(0.016, jug.vel * NIVEL.movil) + this.vel * NIVEL.movil + this.miedo * 0.016 * NIVEL.temple + (this.pierna ? 0.003 : 0) + (this.manco > 0 ? 0.016 : 0) : 0.028; this.balas--; this.rafaga--; this.tDisp = this.rafaga > 0 ? az(...A.entre) : (precisa ? az(0.45, 0.95) + dT * 0.008 : az(0.6, 1.1)) * NIVEL.pausa; this.asentado = Math.max(0, this.asentado - 0.07 * NIVEL.temple);
    this.cu.tira(); this.api.disparoEnemigo(this, dT, d, s);
  }
  recargar() { if (this.recarga > 0 || this.balas >= this.trae.cap) return; this.recarga = this.durRec = this.trae.recarga; this.balas = this.trae.cap; this.rafaga = 0; S.suena('r_reten', { vol: 0.8, pos: this.pos, retraso: this.trae.pistola ? 0.15 : 0.5, via: 'leves' }); S.suena(this.trae.pistola ? 'r_asienta' : 'r_asientaf', { vol: 0.8, pos: this.pos, retraso: this.durRec * 0.63, via: 'leves' }); if (this.esc.estado === 'combate') this.esc.voz(this, 'recarga'); }

  // --- dentro de los edificios ------------------------------------------------------------------------------
  /** Metros de hilo a los que está del portal del asalto; negativo si aún no ha llegado al pie de la escalera. */
  hilo(P) { if (this.aqui?.p === P.i) return this.aqui.s; const [s, l] = this.tac.edif.cercaDe(P, this.pos), d = Math.hypot(P.pie.x - this.pos.x, P.pie.z - this.pos.z); return l < 0.6 && s <= P.sPie + 1.2 ? s : -Math.max(0.1, d); }
  encara(O, q) { const x = q.x - this.pos.x, z = q.z - this.pos.z, l = Math.hypot(x, z); if (l > 0.35) O.mira = Math.atan2(x, z); O.alza = THREE.MathUtils.clamp(Math.atan2(q.y - (this.pos.y + this.alt - 0.15), Math.max(0.5, l)), -0.95, 0.95); }

  /** Asalto a un portal. Los de `orden` van en fila por el hilo, uno tras otro; los demás cierran la calle con la puerta en la mira. */
  asalta(dt, jug, c, O) {
    const esc = this.esc, A = esc.asalto, ed = this.tac.edif, P = ed.l[A.p], k = A.orden.indexOf(this), viendo = this.ve && this.visto >= 1; if (this.recarga <= 0 && this.balas <= 0) this.recargar();
    if (k < 0) { if (this.aqui) return this.sale(jug, c, O); return this.combate(dt, jug, { x: P.frente.x, y: P.frente.y, z: P.frente.z, p: -1, seguro: true, edad: viendo ? 0 : 5 }, O); }
    this.cob = null; this.fase = 'asalto'; O.ap = 1; const s = this.hilo(P), entra = A.fase === 'entra';
    if (this.carga < 12 && !viendo && this.recarga <= 0 && !(k === 0 && A.cerca)) this.recargar();
    if (viendo) { O.mira = Math.atan2(jug.pos.x - this.pos.x, jug.pos.z - this.pos.z); this.dispara(jug, c, this.dJug, true); }
    if (s < 0) { // por la calle, hasta el pie de la escalera de la entrada
      const resta = -s, para = entra ? 0 : 1.1 + k * 1.2; if (resta > para) { if (!this.camino.length || this.alPortal !== P.i || (this.tRuta = (this.tRuta ?? 0) - dt) <= 0) { this.alPortal = P.i; this.tRuta = 4; this.camino = this.tac.ruta(this.pos, { x: P.pie.x, z: P.pie.z }, P.frente, 2.2); } O.v = viendo ? 2.6 : resta < 5 ? 3.2 : 5; if (O.v > 3.5) O.ap = 0; const m = O.mira; this.sigue(O); if (!this.camino.length) this.haciaPunto(O, P.pie, 2.5); if (viendo) O.mira = m; return; }
      this.camino = []; O.baja = true; if (!viendo) O.mira = k % 2 ? Math.atan2(this.pos.x - P.pie.x, this.pos.z - P.pie.z) : Math.atan2(P.frente.x - this.pos.x, P.frente.z - this.pos.z); return;
    }
    this.camino = []; if (!entra) { if (!viendo) this.encara(O, { ...P.frente, y: P.umbral + 1.4 }); O.baja = true; return; }
    const si = A.si || (() => true), Bs = ed.bucle(P, s), yo = Bs ? ed.junto(Bs, s, A.s) : s, u = ed.corto(P, yo, si), fuera = Bs && !si(Bs), mete = (x) => ed.punto(P, ed.largo(P, Math.max(0, x), si)); // fuera: está en un piso en el que ya no pinta nada
    const meta = Math.max(k ? 0 : 0.2, ed.corto(P, A.s, si) - A.dir * 1.15 * k), ds = fuera ? Bs.a - Math.min(yo, Bs.a + Bs.b - yo) - 0.3 : meta - u, sg = Math.sign(ds); if (Math.abs(ds) > 0.12) { const q = fuera ? ed.punto(P, Math.max(Bs.a, Math.min(yo, Bs.a + Bs.b - yo) - 0.55)) : mete(u + sg * Math.min(0.55, Math.abs(ds) + 0.1)), x = q.x - this.pos.x, z = q.z - this.pos.z, l = Math.hypot(x, z); if (l > 0.04) { O.dir = { x: x / l, z: z / l }; O.v = Math.min(A.v + 1, Math.abs(ds) * 4); } }
    if (!viendo) { // cada uno cubre lo suyo: el primero lo que viene, el segundo el hueco de arriba (o debajo de la escalera al llegar), el último la espalda
      const nido = Math.abs(s - P.sHueco) < 1.6, ult = k === A.orden.length - 1 && k > 1; let q;
      if (c && c.p === P.i && c.edad < 4 && Math.abs(c.s - s) < 4.5) q = { x: c.x, y: c.y + 1.3, z: c.z }; else if (nido && (k === 1 || (k === 0 && A.orden.length < 2 && Math.sin(esc.t * 5) > 0))) q = P.hueco; else { const h = mete(u + (ult ? -A.dir : A.dir) * (k === 1 ? 3.6 : 2.3)); q = { x: h.x, y: h.y + 1.35, z: h.z }; }
      this.encara(O, q);
    }
    O.baja = k === 0 && (this.recarga > 0 || (viendo && !O.v)) || (A.refugio !== null && !O.v);
  }
  /** Está dentro de un portal y ya no pinta nada ahí: a la calle, sin dejar de contestar si lo ve. */
  sale(jug, c, O) {
    this.cob = null; this.fase = 'libre'; O.ap = 1; if (!this.camino.length || this.camino.at(-1).p !== this.aqui.p) this.camino = this.tac.ruta(this.pos, { p: this.aqui.p, s: 0 }); O.v = this.esc.estado === 'combate' ? 3.4 : 2; this.sigue(O);
    if (this.ve && this.visto >= 1) { if (this.recarga <= 0 && this.balas <= 0) this.recargar(); O.mira = Math.atan2(jug.pos.x - this.pos.x, jug.pos.z - this.pos.z); this.dispara(jug, c || { x: jug.pos.x, y: jug.pos.y, z: jug.pos.z }, this.dJug, true); }
  }

  // --- búsqueda y patrulla ------------------------------------------------------------------------------
  busca(dt, O) {
    const b = this.esc.busq; if (!b) return; const p = b.p[b.i], a = Math.atan2(p.x - this.pos.x, p.z - this.pos.z), d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); O.mira = a; O.ap = 1;
    const va = this.esc.avanza(this); if (this.tramo !== b.i) { this.tramo = b.i; this.cob = null; const j = this.esc.vivos.indexOf(this); if (va) { const s = (j % 2 ? -1 : 1) * 1.1; this.camino = this.tac.ruta(this.pos, { x: p.x + Math.cos(a) * s, z: p.z - Math.sin(a) * s }); this.espera = (j % 2) * 0.7; } else { this.espera = 0; const q = d > 30 ? null : this.tac.cobertura({ de: this.pos, amenaza: p, radio: 10, ideal: Math.max(10, Math.min(24, d)), otros: this.esc.vivos.filter((e) => e !== this).map((e) => e.cob || e.pos) }); this.cob = q; this.camino = q ? this.tac.ruta(this.pos, q) : d > 30 ? this.tac.ruta(this.pos, p).slice(0, -2) : []; } }
    if ((this.espera -= dt) > 0) return; if (this.camino.length) { const lejos = d > 34; O.v = lejos ? 3.5 : 2; O.ap = lejos ? 0 : 1; if (this.camino.length > 1 || lejos) O.mira = null; this.sigue(O); if (O.mira === null && !lejos && O.dir) O.mira = Math.atan2(O.dir.x, O.dir.z) + Math.sin(this.esc.t * 1.1 + this.n * 2) * 0.55; }
    else { O.baja = !va; if (va) O.mira = a + Math.sin(this.esc.t * 0.9 + this.n) * 1.1; }
  }

  /** Columna: el jefe marca el camino y los demás pisan donde él, cada uno vigilando su lado. Al parar, rodilla en tierra mirando hacia fuera. */
  patrulla(dt, O) {
    const esc = this.esc, j = esc.jefe, i = esc.vivos.indexOf(this);
    if (j === this) {
      if (this.camino.length) { O.v = 1.4; this.sigue(O); O.cabeza = Math.sin(esc.t * 0.6) * 0.5; if (!this.camino.length) this.espera = az(5, 11); return; }
      if ((this.espera -= dt) > 0) { O.baja = this.vel < 0.1 && this.espera < 8; O.cabeza = Math.sin(esc.t * 0.7) * 0.8; return; }
      const l = this.mapa.puestos.map(([x, z]) => ({ x, z, d: Math.hypot(x - this.pos.x, z - this.pos.z) })).filter((p) => p.d > 25 && p.d < 95), p = l[Math.floor(Math.random() * l.length)]; if (p) this.camino = this.tac.ruta(this.pos, p); this.espera = 2; return;
    }
    const r = esc.rastro, p = r[Math.max(0, r.length - 1 - Math.round(i * 5.2))]; if (!p) return; const lado = i % 2 ? 1 : -1, dx = p.x - this.pos.x, dz = p.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d > 12) { if (!this.camino.length || (this.tRuta = (this.tRuta ?? 0) - dt) <= 0) { this.tRuta = 3; this.camino = this.tac.ruta(this.pos, p); } O.v = 3.6; this.sigue(O); return; } this.camino = [];
    if (j.vel > 0.4 ? d > 0.6 : d > 1.6) { O.dir = { x: dx / d, z: dz / d }; O.v = Math.min(3.4, 1.2 + Math.max(0, d - 0.8) * 0.8); O.mira = Math.atan2(dx, dz); O.cabeza = lado * 0.7 + Math.sin(esc.t * 0.8 + i) * 0.3; }
    else { O.mira = j.giro + (i === esc.vivos.length - 1 ? Math.PI : lado * 1.5); O.baja = j.vel < 0.2; O.cabeza = Math.sin(esc.t * 0.7 + i * 2) * 0.6; }
  }

  // --- movimiento ---------------------------------------------------------------------------------------
  sigue(O) { const p = this.camino[0]; if (!p) return; const x = p.x - this.pos.x, z = p.z - this.pos.z, l = Math.hypot(x, z); if (l < (p.r || (this.camino.length > 1 ? 0.6 : 0.3))) { this.camino.shift(); return this.sigue(O); } O.dir = { x: x / l, z: z / l }; if (O.mira === null) O.mira = Math.atan2(x, z); }
  haciaPunto(O, p, v) { const x = p.x - this.pos.x, z = p.z - this.pos.z, l = Math.hypot(x, z); if (l > 0.12) { O.dir = { x: x / l, z: z / l }; O.v = Math.min(v, l * 5); } }

  mueve(dt, O, api) {
    const k = (v) => 1 - Math.exp(-v * dt), d = this.dJug; let v = O.v; if (this.pierna) v *= 0.62; if (O.baja) v = Math.min(v, 1.7);
    if (O.mira !== null) { const e = dif(O.mira - this.giro), max = (this.esc.estado === 'patrulla' ? 3 : 7) * dt; this.giro += THREE.MathUtils.clamp(e * k(9), -max, max); } this.miraCabeza = lerp(this.miraCabeza || 0, O.cabeza, k(4));
    const ax = this.pos.x, azz = this.pos.z; if (O.dir && v) { const q = k(7); this.mx_ = lerp(this.mx_, O.dir.x * v, q); this.mz_ = lerp(this.mz_, O.dir.z * v, q); } else { const q = k(10); this.mx_ = lerp(this.mx_, 0, q); this.mz_ = lerp(this.mz_, 0, q); }
    this.pos.x += this.mx_ * dt; this.pos.z += this.mz_ * dt;
    for (const o of api.enemigos) if (o !== this && !o.muerto) { const ex = this.pos.x - o.pos.x, ez = this.pos.z - o.pos.z, l = Math.hypot(ex, ez); if (l < 0.75 && l > 0.01) { this.pos.x += (ex / l) * (0.75 - l) * 0.5; this.pos.z += (ez / l) * (0.75 - l) * 0.5; } }
    this.mapa.mundo.separar(this.pos, 0.32, 1.75); this.pos.y = lerp(this.pos.y, this.mapa.mundo.suelo(this.pos.x, this.pos.z, this.pos.y), k(14));
    const rx = this.pos.x - ax, rz = this.pos.z - azz, rec = Math.hypot(rx, rz), vr = rec / Math.max(dt, 1e-4); this.vel = lerp(this.vel, vr, k(8));
    if (O.dir && v > 0.8 && vr < v * 0.25) { if ((this.atasco += dt) > 0.7) { this.atasco = 0; if (++this.atascos > 2) { this.atascos = 0; this.camino = []; this.cob = null; this.tCob = 0.3; } else if (this.camino.length) { const f = this.camino.at(-1), g = az(0, 6.28); this.pos.x += Math.sin(g) * 0.15; this.pos.z += Math.cos(g) * 0.15; this.camino = this.tac.ruta(this.pos, f); } } } else this.atasco = Math.max(0, this.atasco - dt);
    this.dist += rec; if (this.dist > (this.vel > 4 ? 1.6 : this.vel > 2 ? 1.2 : 0.78)) { this.dist = 0; this.pasos = (this.pasos || 0) + 1; if (d < (S.conCascos() ? 46 : 34)) S.paso(this.baja ? 0.18 : this.vel > 2.4 ? 0.85 : 0.42, this.pos, this.pos); }
    this.anima(dt, O, k);
  }

  anima(dt, O, k) {
    const vv = this.vel, baja = (this.baja = O.baja), d = this.dJug, c = this.conoce(); this.alt = lerp(this.alt, baja ? 1.08 : 1.62, k(8)); this.ladea = lerp(this.ladea, O.ladea, k(7));
    // las piernas van hacia donde anda; si es hacia atrás, pasos al revés
    let rel = vv > 0.35 ? dif(Math.atan2(this.mx_, this.mz_) - this.giro) : 0, atras = Math.abs(rel) > 1.9; if (atras) rel = dif(rel + Math.PI); this.piernas += dif(THREE.MathUtils.clamp(rel, -1.35, 1.35) - this.piernas) * k(9);
    const viendo = this.ve && O.ap === 1, T = this.api?.jugador; this.alza = lerp(this.alza, O.alza !== null && !viendo ? O.alza : viendo && T ? THREE.MathUtils.clamp(Math.atan2(T.ojo.y - 0.25 - (this.pos.y + this.alt - 0.15), Math.max(1, d)), -0.95, 0.95) : c && O.ap === 1 && this.esc.estado === 'combate' ? 0 : -0.08, k(9));
    const m = {}, q = Math.min(1, vv / 0.6); if (baja) { m.agachado = 1 - q; m.agachadoAnda = q; } else { const co = THREE.MathUtils.smoothstep(vv, 3.9, 4.7), tr = THREE.MathUtils.smoothstep(vv, 1.7, 2.6) * (1 - co); m.quieto = 1 - q; m.corre = q * co; m.trota = q * tr; m.anda = q * (1 - co - tr); }
    const nat = baja ? 1.25 : vv > 4.3 ? 5.4 : vv > 2.2 ? 3.3 : 1.3; this.cu.recargando = this.recarga > 0 ? 1 - this.recarga / this.durRec : 0; this.detalle = d < 85 || !!this.tirador; /* sin detalle no levanta el arma, y los tiradores de lejos no llegaban a disparar */
    this.cu.tick(dt, this.postura(m, (atras ? -1 : 1) * THREE.MathUtils.clamp(vv / nat, 0.55, 1.5), O.ap));
  }

  quitar() { this.escena.remove(this.raiz); this.raiz.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); } // cada esqueleto tiene su textura de huesos en la tarjeta
}
