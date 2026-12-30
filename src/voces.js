// Lo que se oye de los soldados sin que disparen: avisos a voces, charla al patrullar, la respiración y los cargadores chocando en el chaleco.
// Todo sale de cada uno y se apaga con la distancia. Los textos están en guion.json y las grabaciones se hacen con tools/voces.py y tools/aliento.py.
// De otros: los turnos y descansos por tipo de aviso son los habituales («barks»); que se comenten la jugada entre ellos es la idea de F.E.A.R.; cambiar un aviso suelto por una conversación corta, la de Republic Commando.
import * as S from './sonido.js';
import G from './guion.json' with { type: 'json' };

const az = (a, b) => a + Math.random() * (b - a), uno = (l) => l[Math.floor(Math.random() * l.length)], dif = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const VOCES = 4, TRANQUILAS = new Set(G.tranquilas), GUARDA = 48;
/** Volumen y distancia de referencia de cada cosa (a esa distancia suena a su volumen; al doble, la mitad), y hasta dónde merece la pena ponerla. */
export const OIDO = { grito: { vol: 1.6, ref: 6, max: 90 }, aviso: { vol: 1.3, ref: 3, max: 45 }, charla: { vol: 1.15, ref: 2.4, max: 48 }, aire: { vol: 0.24, ref: 1, max: 9 }, equipo: { vol: 0.55, ref: 1.5, max: 14 } };

/** Con los auriculares, el aliento y el equipo se oyen desde más lejos, y las paredes apagan menos lo que hay detrás. */
const lejos = (tipo) => OIDO[tipo].max * (S.conCascos() ? 1.5 : 1);

/** Todas las voces vienen en un solo archivo: el índice dice dónde empieza cada una y cuánto ocupa. */
let paquete; const voz = async (n) => { const [ix, b] = await (paquete ??= Promise.all([fetch('public/sounds/voces.json').then((r) => r.json()), fetch('public/sounds/voces.bin').then((r) => r.arrayBuffer())])); const [de, l] = ix[n]; return b.slice(de, de + l); };
export class Voces {
  /** letrero(bg, es, segundos): el subtítulo. */
  constructor(letrero) { this.letrero = letrero; this.archivos = new Map(); this.limpiar(); }
  limpiar() { for (const v of this.vivas || []) v.corta(); this.vivas = new Set(); this.de = new WeakMap(); this.ultima = {}; this.bolsa = []; this.charlas = new Map(); this.cuenta = { avisos: 0, frases: 0, aire: 0, equipo: 0, cortadas: 0 }; }

  carga(n) {
    let p = this.archivos.get(n); if (p) this.archivos.delete(n); else p = voz(n).then(S.descifra).catch(() => null);
    this.archivos.set(n, p); if (this.archivos.size > GUARDA) this.archivos.delete(this.archivos.keys().next().value); return p;
  }
  ficha(e) {
    let f = this.de.get(e); if (f) return f; const i = e.esc.miembros.indexOf(e);
    f = { voz: (e.esc.n + Math.max(0, i)) % VOCES, tono: az(0.97, 1.03), aire: az(0, 3), bulto: az(3, 12), fuelle: 0, pasos: e.pasos || 0, dice: null }; this.de.set(e, f); return f;
  }
  boca(e) { return { x: e.pos.x, y: e.pos.y + e.alt, z: e.pos.z }; }
  /** Distancia contando más los pisos que los metros, y si hay algo en medio. */
  mide(e) { const p = this.jug.pos, d = Math.hypot(e.pos.x - p.x, (e.pos.y - p.y) * 1.7, e.pos.z - p.z); return { d, tapa: d < 60 && !this.mundo.libre(this.boca(e), this.jug.ojo) }; }
  pon(e, buf, tipo, m, { tono = 1, vol = 1, retraso = 0 } = {}) {
    const q = OIDO[tipo], v = S.suelto(buf, { vol: q.vol * vol * (m.tapa ? (S.conCascos() ? 0.7 : 0.5) : 1), ref: q.ref, tono, pos: this.boca(e), corte: m.tapa ? (S.conCascos() ? 2200 : 1300) : 0, retraso, via: tipo === 'grito' ? null : 'leves' }); if (!v) return null; v.e = e; v.tipo = tipo; this.vivas.add(v); return v;
  }

  /** Un aviso: `k` es la clave del guion. Se elige una forma de decirlo distinta de la última; si ya está hablando, espera a acabar. */
  avisa(e, k, radio = false) {
    if (!this.jug) return; const l = G.voz[k], m = this.mide(e), calma = TRANQUILAS.has(k), q = OIDO[calma ? 'aviso' : 'grito']; let i; do i = Math.floor(Math.random() * l.length); while (l.length > 1 && i === this.ultima[k]); this.ultima[k] = i;
    const c = this.charlas.get(e.esc); if (c) this.calla(e.esc, c); if (m.d < (radio ? 22 : calma ? 26 : 48)) this.letrero(...l[i]); if (radio && m.d < 22) S.radio(e.pos); if (m.d > q.max) return;
    const f = this.ficha(e), D = this.de; this.cuenta.avisos++; this.carga(`${k}${i}_${f.voz}`).then((b) => { if (!b || e.muerto || this.de !== D) return; /* D: si entretanto te has ido del barrio, se calla */ const espera = f.dice ? Math.max(0, f.dice.resta()) : 0; if (espera > 1.2) return; f.dice = this.pon(e, b, calma ? 'aviso' : 'grito', m, { tono: f.tono, retraso: espera + (radio ? 0.12 : 0) + m.d / 340 }); });
  }

  // --- charla --------------------------------------------------------------------------------------------
  /** Tranquilos de verdad: nadie ha visto ni oído nada, ni está a medio darse cuenta. */
  tranquila(q) { return !q.fija && q.estado === 'patrulla' && !q.contacto && !q.cola.length && !q.asalto && q.vivos.every((e) => e.visto < 0.3 && !e.miraA); }
  calla(q, c) { if (c.v && c.v.resta() > 0.05) { c.v.corta(); this.cuenta.cortadas++; } c.v = null; c.lineas = null; c.t = az(16, 34); }
  charla(dt, q) {
    let c = this.charlas.get(q); if (!c) this.charlas.set(q, (c = { t: az(3, 12), lineas: null })); if (!this.tranquila(q)) { if (c.lineas) this.calla(q, c); c.t = Math.max(c.t, 9); return; }
    if (!c.lineas) {
      if ((c.t -= dt) > 0) return; const V = q.vivos; c.t = 2; if (V.length < 2) return; const a = uno(V), b = V.filter((e) => e !== a).sort((x, y) => x.pos.distanceTo(a.pos) - y.pos.distanceTo(a.pos))[0]; if (a.pos.distanceTo(b.pos) > 9 || this.mide(a).d > OIDO.charla.max) return;
      if (!this.bolsa.length) this.bolsa = G.charla.map((_, i) => [Math.random(), i]).sort((x, y) => x[0] - y[0]).map((x) => x[1]); const n = this.bolsa.pop(); Object.assign(c, { n, lineas: G.charla[n], i: 0, dos: [a, b], pausa: 0, v: null, pide: false }); return;
    }
    if (c.dos.some((e) => e.muerto)) return this.calla(q, c); if (c.pide || (c.v && c.v.resta() > 0)) return; if ((c.pausa -= dt) > 0) return;
    if (c.i >= c.lineas.length) { c.lineas = c.v = null; c.t = az(12, 32); return; }
    const [bg, es] = c.lineas[c.i], e = c.dos[c.i % 2], otro = c.dos[1 - (c.i % 2)], f = this.ficha(e), L = c.lineas, D = this.de; c.pide = true; this.carga(`c${c.n}_${c.i}_${f.voz}`).then((b) => {
      c.pide = false; if (!b || c.lineas !== L || e.muerto || this.de !== D) return; const m = this.mide(e); c.v = f.dice = this.pon(e, b, 'charla', m, { tono: f.tono }); if (!c.v) { c.pausa = 1; return; } c.i++; c.pausa = az(0.2, 0.85); this.cuenta.frases++; e.habla = { a: otro, t: Math.min(1.1, c.v.dura) }; if (m.d < (m.tapa ? 11 : 20)) this.letrero(bg, es, c.v.dura + 1);
    });
  }

  // --- el cuerpo ------------------------------------------------------------------------------------------
  cuerpo(dt, e) {
    const f = this.ficha(e), M = lejos('equipo'), p = this.jug.pos, cerca = Math.abs(e.pos.x - p.x) < M && Math.abs(e.pos.z - p.z) < M; if (e.habla && (e.habla.t -= dt) <= 0) e.habla = null;
    const esfuerzo = Math.min(1, Math.max(0, (e.vel - 1.7) / 2.6) + e.miedo * 0.6 + (e.esc.estado === 'combate' ? 0.35 : 0)); f.fuelle += (esfuerzo - f.fuelle) * (1 - Math.exp(-dt * (esfuerzo > f.fuelle ? 0.6 : 0.13))); // recuperar el aliento cuesta más que perderlo
    f.aire -= dt; f.bulto -= dt; const anda = (e.pasos || 0) !== f.pasos; f.pasos = e.pasos || 0; if (!cerca) return;
    if (f.aire <= 0) {
      const ap = f.fuelle > 0.42, b = S.grabacion(ap ? 'jadea' : 'respira'), tono = f.tono * (ap ? 1 : 0.94 + f.fuelle * 0.3); if (!b) return; f.aire = b.duration / tono + (ap ? az(0.04, 0.16) : az(0.5, 1.5) * (1 - f.fuelle)); const m = this.mide(e);
      if (m.d < lejos('aire') && !(f.dice?.resta() > 0)) { this.pon(e, b, 'aire', m, { tono, vol: 0.85 + f.fuelle * 0.9 }); this.cuenta.aire++; }
    }
    if ((anda && Math.random() < (e.vel > 2.4 ? 0.35 : 0.14)) || f.bulto <= 0) { if (f.bulto <= 0) f.bulto = az(5, 14); const m = this.mide(e), b = S.grabacion('equipo'); if (b && m.d < M) { this.pon(e, b, 'equipo', m, { tono: az(0.9, 1.1), vol: anda ? (e.vel > 2.4 ? 1.3 : 0.8) : 0.55 }); this.cuenta.equipo++; } } // quieto también: cambia el peso de pierna
  }

  tick(dt, escuadras, enemigos, jug, mundo) {
    this.jug = jug; this.mundo = mundo; for (const v of this.vivas) { if (v.resta() <= 0) { this.vivas.delete(v); continue; } if (v.e.muerto) { v.corta(); this.vivas.delete(v); } else v.mueve(this.boca(v.e)); }
    for (const q of escuadras) if (!q.fija && q.vivos.length) this.charla(dt, q); for (const e of enemigos) if (!e.muerto) this.cuerpo(dt, e);
  }
}
