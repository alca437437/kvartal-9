// El mando de la escuadra: qué sabe del jugador, qué hace cada uno y cuándo. Nadie sabe lo que nadie ha visto u oído.
// La maniobra (reparto de papeles, plazos y cuándo se corta el fuego de cobertura) está adaptada de SquadManeuver, de COMET (© 2026 Chazut, licencia MIT):
// el más dispuesto flanquea, el más alejado cuida la espalda y los demás son la base de fuego. La alternancia de la base y las rutas de rodeo son propias.
import * as THREE from 'three';
import { NIVEL } from './enemigos.js';

const V = THREE.Vector3, az = (a, b) => a + Math.random() * (b - a), giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const MANIOBRA = { minimo: 10, maximo: 80, edad: 9, confirma: 2, dura: 26, parado: 3.5, repite: 6, balas: 12, converge: 5 };

export class Escuadra {
  constructor(n, tac, api) { this.n = n; this.tac = tac; this.api = api; this.t = 0; this.miembros = []; this.estado = 'patrulla'; this.contacto = null; this.cola = []; this.plan = null; this.enfria = 0; this.rastro = []; this.tVoz = {}; this.tAsoma = 0; this.tSalto = 0; this.turno = 0; this.tTurno = 0; this.oportunidad = -9; this.tGranada = 12; this.quieto = 0; this.llamado = false; this.repliega = 0; this.apoya = null; this.asalto = null; this.limpios = new Map(); }
  get vivos() { return this.miembros.filter((e) => !e.muerto); }
  get jefe() { return this.miembros.find((e) => !e.muerto); }

  // --- lo que se sabe -----------------------------------------------------------------------------------
  /** Uno lo ha visto (seguro) o lo ha oído. A los demás les llega con retraso: a voces si están cerca, por radio si no. Si cae antes de avisar, no se enteran. */
  informa(e, x, z, seguro, error = 0, y = 0) {
    const D = this.tac.edif.donde({ x, y, z }); if (!D) { x += az(-error, error); z += az(-error, error); y = 0; } // dentro de un portal lo que cuenta es a qué altura de la escalera
    const L = { x, y, z, p: D && !D.fuera ? D.p : -1, px: D ? D.p : -1, s: D ? Math.max(0, D.s + az(-1, 1) * Math.min(3, error)) : 0 }; e.sabe = { ...L, t: this.t, seguro };
    if (this.cola.some((c) => c.e === e && c.seguro === seguro && this.t - c.hecho < 0.35)) return;
    const fresco = this.contacto && this.t - this.contacto.t < 1.5, cerca = this.vivos.some((o) => o !== e && o.pos.distanceTo(e.pos) < 25);
    this.cola.push({ t: this.t + ((fresco ? 0.12 : cerca ? az(0.4, 0.75) : az(0.8, 1.3)) * NIVEL.aviso), hecho: this.t, ...L, seguro, e });
  }
  recibe(c) {
    if (c.e.muerto) return; const k = this.contacto; if (k && !c.seguro && k.seguro && this.t - k.t < 2.5) return;
    const dt = k ? c.hecho - k.t : 0, vx = k && dt > 0.05 && dt < 1.5 ? (c.x - k.x) / dt : 0, vz = k && dt > 0.05 && dt < 1.5 ? (c.z - k.z) / dt : 0; this.quieto = k && Math.hypot(c.x - k.ax, c.z - k.az) < 3 ? this.quieto : 0;
    this.contacto = { x: c.x, y: c.y, z: c.z, p: c.p, px: c.px, s: c.s, t: c.hecho, seguro: c.seguro, vx: k ? k.vx * 0.6 + vx * 0.4 : 0, vz: k ? k.vz * 0.6 + vz * 0.4 : 0, ax: this.quieto ? k.ax : c.x, az: this.quieto ? k.az : c.z };
    if (c.seguro) { if (this.estado !== 'combate') { this.estado = 'combate'; this.busq = null; this.enfria = this.t + az(1.5, 3.5); this.voz(c.e, 'contacto'); for (const e of this.vivos) e.cob = null; } } else if (this.estado === 'patrulla') { this.voz(c.e, 'oye'); this.empiezaBusqueda(); } else if (this.estado === 'busca') this.empiezaBusqueda();
  }
  edad() { return this.contacto ? this.t - this.contacto.t : 1e9; }
  oye(e, x, z, error, y = 0) { if (!this.tac.edif.donde({ x, y, z }) && this.estado === 'busca' && this.busq && Math.hypot(this.contacto.x - x, this.contacto.z - z) < 5) { this.contacto.t = this.t; return; } this.informa(e, x, z, false, error, y); }

  // --- pulso del mando ----------------------------------------------------------------------------------
  tick(dt) {
    this.t += dt; const vivos = this.vivos; if (!vivos.length) return;
    for (let i = 0; i < this.cola.length; i++) if (this.cola[i].t <= this.t) { const c = this.cola.splice(i--, 1)[0]; this.recibe(c); }
    const j = this.jefe, u = this.rastro.at(-1); if (!j.aqui && (!u || Math.hypot(u.x - j.pos.x, u.z - j.pos.z) > 0.6)) { this.rastro.push({ x: j.pos.x, z: j.pos.z }); if (this.rastro.length > 60) this.rastro.shift(); }
    if (this.apoya) { const o = this.apoya; if (!o.vivos.length || o.estado === 'patrulla') this.apoya = null; else if (o.contacto && o.contacto.t > (this.contacto?.t ?? -9) + 1.2) this.contacto = { ...o.contacto }; } // todas las escuadras llevan el mismo reloj
    if (this.asalto) this.asalta(dt, vivos); else if (this.estado === 'combate') this.combate(dt, vivos); else if (this.estado === 'busca') this.busca(dt, vivos);
  }

  /** Bajas: con media escuadra fuera se pide ayuda. */
  pide(vivos, edad) { if (this.llamado || !(vivos.length <= this.miembros.length / 2 || (edad < 3 && this.t - (this.tInicio ??= this.t) > 14 * NIVEL.aviso))) return false; this.llamado = true; this.voz(this.jefe, 'refuerzo', true); this.api.refuerzo?.(this); return vivos.length <= this.miembros.length / 2; }
  combate(dt, vivos) {
    const c = this.contacto, edad = this.edad(); this.quieto += dt; if (c?.p >= 0) return this.empiezaAsalto(c.p);
    if (edad > 10 && !this.plan) { this.voz(this.jefe, 'perdido'); this.empiezaBusqueda(); return; }
    this.tTurno -= dt; if (this.tTurno <= 0) { this.tTurno = az(2.6, 3.8); this.turno++; }
    // bajas: con media escuadra fuera, se repliega a cubierto y pide ayuda
    if (this.pide(vivos, edad)) { { this.repliega = this.t + 16 * NIVEL.temple; this.plan = this.idea = null; this.voz(this.jefe, 'repliegue'); for (const e of vivos) e.cob = null; } }
    this.maniobra(dt, vivos, c, edad); if (!this.plan && this.t > this.repliega) this.salta(vivos, c, edad); this.granada(dt, vivos, c, edad);
  }

  // --- maniobra: base de fuego, flanco y retaguardia -------------------------------------------------------
  rol(e) { return this.plan?.papeles.get(e) || 'fuego'; }
  maniobra(dt, vivos, c, edad) {
    const p = this.plan; if (this.idea) return this.piensa(vivos, c, edad);
    if (p) {
      const fin = (q) => { this.plan = null; this.ultima = q; this.enfria = this.t + MANIOBRA.repite * az(0.7, 1.3); for (const e of vivos) if (p.papeles.get(e) === 'flanco') e.meta = null; };
      if (p.flanco.muerto) return fin('flanco abatido'); if (this.t > p.hasta) return fin(p.estado === 'converge' ? 'cumplida' : 'plazo');
      const f = p.flanco; if (p.estado === 'prepara' && p.apoyo.some((e) => !e.muerto && (e.fase !== 'va' || !e.camino.length))) { p.estado = 'activa'; p.lista = this.t; this.voz(f, p.lado > 0 ? 'derecha' : 'izquierda'); }
      if (p.estado === 'prepara' && this.t - p.desde > MANIOBRA.confirma) { p.estado = 'activa'; this.voz(f, p.lado > 0 ? 'derecha' : 'izquierda'); }
      // el flanco lo ve ya de lado (o lo tiene encima) o ha llegado: se corta el fuego de cobertura y aprietan todos
      if (p.estado !== 'converge' && ((f.ve && f.visto >= 1 && (Math.abs(giro(Math.atan2(f.pos.x - c.x, f.pos.z - c.z) - p.base)) > 0.75 || f.dJug < 13)) || (f.fase !== 'va' && p.estado === 'activa' && f.meta?.ya))) { p.estado = 'converge'; p.hasta = Math.min(p.hasta, this.t + MANIOBRA.converge); this.voz(f, 'ahora'); for (const e of p.apoyo) e.prisa = this.t + 1.2; }
      return;
    }
    if (this.t < this.enfria || this.t < this.repliega || edad > MANIOBRA.edad || vivos.length < 2) return; this.enfria = this.t + 2;
    const cand = vivos.filter((e) => { const d = Math.hypot(e.pos.x - c.x, e.pos.z - c.z); return d > MANIOBRA.minimo && d < MANIOBRA.maximo; }); if (cand.length < 2) return;
    let f = null, mejor = -1e9; for (const e of cand) { if (e.pierna || e.carga < MANIOBRA.balas || (e.ve && e.visto >= 1)) continue; const s = e.audacia + e.vida * 0.005 + e.carga * 0.01 - e.miedo; if (s > mejor) { mejor = s; f = e; } } if (!f) return;
    const resto = vivos.filter((e) => e !== f), papeles = new Map([[f, 'flanco']]); let atras = null;
    if (vivos.length >= 4) { for (const e of resto) if (!atras || e.pos.distanceToSquared(new V(c.x, 0, c.z)) > atras.pos.distanceToSquared(new V(c.x, 0, c.z))) atras = e; papeles.set(atras, 'retaguardia'); }
    const apoyo = resto.filter((e) => e !== atras); for (const e of apoyo) papeles.set(e, 'fuego');
    // por qué lado: se miran cuatro rutas de rodeo, una por fotograma para no dar tirones, y se coge la que menos se ve
    const bx = apoyo.reduce((s, e) => s + e.pos.x, 0) / apoyo.length, bz = apoyo.reduce((s, e) => s + e.pos.z, 0) / apoyo.length, base = Math.atan2(bx - c.x, bz - c.z); this.idea = { f, resto, papeles, atras, apoyo, base, op: null, quedan: [[1, 1.5], [-1, 1.5], [1, 2.2], [-1, 2.2]] };
  }
  piensa(vivos, c, edad) {
    const { f, resto, papeles, atras, apoyo, base, quedan } = this.idea; let op = this.idea.op; if (f.muerto || edad > MANIOBRA.edad) { this.idea = null; return; }
    for (const [lado, ab] of [quedan.shift()]) {
      const g = base + lado * ab, de = { x: c.x + Math.sin(g) * 16, z: c.z + Math.cos(g) * 16 }, q = this.tac.cobertura({ de, amenaza: c, radio: 13, ideal: 15, lado: [g, 10], otros: resto.map((e) => e.cob || e.pos) }); if (!q) continue;
      const r = this.tac.ruta(f.pos, q, c, 4, 15); if (!r.length || r.largo > 150) continue; const s = r.largo * (1 + r.visto * 2.5); if (!op || s < op.s) op = { s, q, r, lado };
    } this.idea.op = op; if (quedan.length) return; this.idea = null;
    if (!op) { this.enfria = this.t + 5; return; }
    this.plan = { base, papeles, flanco: f, apoyo, atras, estado: 'prepara', desde: this.t, hasta: this.t + Math.max(MANIOBRA.dura, op.r.largo / 2.6 + 8), lado: op.lado, visto: op.r.visto }; f.meta = { ...op.q, ya: false }; f.cob = op.q; f.camino = op.r; f.fase = 'va'; if (atras) atras.cob = null; this.nPlanes = (this.nPlanes || 0) + 1; this.voz(f, 'cubre');
  }
  /** ¿Puede este tirar a ciegas para fijar al jugador? Solo mientras el flanco se mueve, y por turnos: uno tira mientras otro recarga. */
  suprime(e) { const p = this.plan; if (!p || p.estado !== 'activa' || p.papeles.get(e) !== 'fuego' || this.edad() > 14) return false; const l = p.apoyo.filter((o) => !o.muerto); return l.length < 2 || l[this.turno % l.length] === e; }

  /** Avance por saltos: se mueve uno y solo si otro está tirando o vigilando. */
  salta(vivos, c, edad) {
    if (this.t < this.tSalto || edad > 9 || vivos.length < 2) return; this.tSalto = this.t + 1; const quien = vivos.filter((e) => e.fase === 'oculto' && e.miedo < 0.35 && !e.ve && e.carga > 10).sort((a, b) => b.pos.distanceToSquared(new V(c.x, 0, c.z)) - a.pos.distanceToSquared(new V(c.x, 0, c.z)))[0];
    if (!quien || !vivos.some((e) => e !== quien && e.fase === 'asoma')) return; const d = Math.hypot(quien.pos.x - c.x, quien.pos.z - c.z); if (d < 15) return;
    const k = Math.min(1, 9 / d), q = this.tac.cobertura({ de: { x: quien.pos.x + (c.x - quien.pos.x) * k, z: quien.pos.z + (c.z - quien.pos.z) * k }, amenaza: c, radio: 9, ideal: Math.max(13, d - 10), otros: vivos.filter((e) => e !== quien).map((e) => e.cob || e.pos) });
    if (q && Math.hypot(q.x - c.x, q.z - c.z) < d - 3 && quien.ve_a(q, c)) { this.tSalto = this.t + az(4, 7); this.voz(quien, 'avanza'); }
  }

  /** Asomarse también va por turnos: nunca todos a la vez, y nunca dos en el mismo instante. */
  puedeAsomar(e) { const n = this.vivos.filter((o) => o !== e && o.fase === 'asoma').length, max = this.plan?.estado === 'converge' || this.t - this.oportunidad < 2 ? 3 : NIVEL.asoman; if (n >= max || this.t < this.tAsoma) return false; this.tAsoma = this.t + az(0.25, 0.6) * NIVEL.pausa; return true; }
  /** Algún compañero cruza la línea de tiro ahora o dentro de 0,3 s (la prueba de SquadFireGeometry.Crosses, de COMET). */
  cruza(e, o, d, l) { // por encima de uno agachado sí se tira
    for (const m of this.api.enemigos) { if (m === e || m.muerto) continue; for (const [k, r] of [[0, 0.45], [0.3, 0.6]]) { const x = m.pos.x + m.mx_ * k - o.x, y = m.pos.y + 1.1 - o.y, z = m.pos.z + m.mz_ * k - o.z, s = x * d.x + y * d.y + z * d.z; if (s < 0.3 || s > l) continue; const alto = 1.1 - (y - d.y * s); if (Math.hypot(x - d.x * s, z - d.z * s) < r && alto > -0.1 && alto < (m.baja ? 1.45 : 2.1)) return true; } } return false; }

  granada(dt, vivos, c, edad) {
    this.tGranada -= dt; if (this.tGranada > 0 || edad > 5 || this.quieto < 7 * NIVEL.pausa || !this.api.granada) return;
    const entran = this.plan?.estado === 'converge', cerca = vivos.some((e) => Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 8); // la cegadora, para entrar detrás de ella; la de verdad, para sacarte de donde estás
    const clase = [entran ? 'cegadoras' : 'granadas', entran ? 'granadas' : 'cegadoras'].find((k) => !(k === 'granadas' && cerca) && vivos.some((q) => q[k] > 0)); if (!clase) return; const T = new V(c.x, c.y || 0, c.z), e = vivos.filter((q) => q[clase] > 0 && q.fase === 'oculto' && q.pos.distanceTo(T) > 11 && q.pos.distanceTo(T) < 30).sort((a, b) => a.pos.distanceToSquared(T) - b.pos.distanceToSquared(T))[0]; if (!e) return;
    if (!this.api.granada(e, T, null, clase === 'cegadoras')) { this.tGranada = 3; return; } e[clase]--; this.tGranada = az(18, 28) * NIVEL.pausa; this.quieto = 0; this.voz(e, clase === 'cegadoras' ? 'cegadora' : 'granada'); for (const o of vivos) o.prisa = this.t + 4;
  }

  // --- asalto a un portal: se juntan al pie, entran en fila, suben tramo a tramo y uno se queda fuera cerrando la puerta ----------
  empiezaAsalto(i) {
    const P = this.tac.edif.l[i], o = this.tac.asaltos.get(i), l = this.vivos.sort((a, b) => a.pos.distanceToSquared(P.pie) - b.pos.distanceToSquared(P.pie)); this.plan = this.idea = null; for (const e of this.vivos) { e.cob = null; e.camino = []; }
    this.asalto = { p: i, fase: 'reune', t: 0, s: 0, v: 2, dir: 1, meta: 0, refugio: null, hasta: 0, embiste: 0, tGr: 0.4, seguro: 0, llego: false, cerca: false, orden: [], fuera: l, tReparto: 0 }; if (!o || !o.vivos.length || o.asalto?.p !== i) this.tac.asaltos.set(i, this);
    this.reparte(); this.voz(this.jefe, this.estado === 'combate' ? 'dentro' : 'registra'); if (this.asalto.fuera[0]) this.voz(this.asalto.fuera[0], 'cierra');
  }
  /** Quién entra y quién cierra. Dos escuadras no se meten a la vez por la misma puerta: la segunda la cierra y entra cuando a la primera no le quedan más de uno. */
  reparte() {
    const A = this.asalto, o = this.tac.asaltos.get(A.p), otra = o && o !== this && o.asalto?.p === A.p && o.asalto.orden.filter((e) => !e.muerto).length > 1, l = [...A.orden, ...A.fuera].filter((e) => !e.muerto);
    const solo = l.length === 1 && A.t < 40 && this.api.enemigos.some((e) => !e.muerto && e.esc !== this); /* uno solo no entra si vienen más: guarda la puerta y los espera */
    if (otra || solo) { A.orden = []; A.fuera = l; return; } if (o !== this) this.tac.asaltos.set(A.p, this); const n = l.length > 2 ? l.length - 1 : l.length; // con dos o uno, entran todos
    if (A.orden.length && A.orden.every((e) => !e.muerto) && A.orden.length >= Math.min(n, 2)) return; A.orden = l.slice(0, n); A.fuera = l.slice(n);
  }
  finAsalto() { const A = this.asalto; if (this.tac.asaltos.get(A.p) === this) this.tac.asaltos.delete(A.p); this.asalto = null; for (const e of this.vivos) { e.camino = []; e.cob = null; e.fase = 'libre'; } }
  asalta(dt, vivos) {
    const A = this.asalto, ed = this.tac.edif, P = ed.l[A.p], c = this.contacto, edad = this.edad(), aqui = c && c.px === A.p; A.t += dt; this.quieto += dt; this.pide(vivos, edad);
    if (c && !aqui && edad < 2.5) return this.finAsalto(); // ha salido, o está en otro sitio
    if (A.orden.some((e) => e.muerto) || (A.tReparto -= dt) <= 0) { A.tReparto = 1; A.orden = A.orden.filter((e) => !e.muerto); A.fuera = A.fuera.filter((e) => !e.muerto); this.reparte(); }
    const L = A.orden; if (!L.length) { if (A.t > 6 && this.tac.asaltos.get(A.p) !== this && !this.tac.asaltos.get(A.p)?.asalto) this.finAsalto(); return; }
    if (A.fase === 'reune') { // se espera a los demás al pie, pero no mucho
      const n = L.filter((e, k) => e.hilo(P) > -(2.6 + k * 1.4)).length; A.tJunto = n ? (A.tJunto || 0) + dt : 0; if (n === L.length || (n && A.tJunto > (edad < 6 ? 3 : 6))) { L.sort((a, b) => b.hilo(P) - a.hilo(P)); A.fase = 'entra'; A.s = Math.max(0, L[0].hilo(P)); this.voz(L[0], 'entra'); } else return;
    }
    // a dónde: al último sitio conocido; si ya no está, hasta arriba del todo, mirando los pisos abiertos que haya de camino
    const uno = L[0],  sabe = aqui && edad < 45 /* de un portal cerrado no se sale sin que lo vean */, viendo = L.some((e) => e.ve && e.visto >= 1); if (aqui && c.t !== A.tC) { A.tC = c.t; A.llego = false; } if (sabe && !A.llego && !viendo) { const b = ed.bucle(P, c.s); if (Math.abs(A.s - (b ? ed.junto(b, c.s, A.s) : c.s)) < 1.6) A.llego = true; }
    const va = sabe && !A.llego, Bc = sabe ? ed.bucle(P, c.s) : null, Ba = ed.bucle(P, A.s); let cs = sabe ? c.s : 0; if (Bc) cs = Bc === Ba ? ed.junto(Bc, cs, A.s) : A.s < Bc.a ? Math.min(cs, Bc.a + Bc.b - cs) : Math.max(cs, Bc.a + Bc.b - cs);
    if (Ba && va && Bc !== Ba) A.s = cs < A.s ? Math.min(A.s, Ba.a + Ba.b - A.s) : Math.max(A.s, Ba.a + Ba.b - A.s); const si = (A.si = va ? (b) => b === Bc || b === Ba : () => true), U = (s) => ed.corto(P, s, si), h1 = uno.hilo(P), B1 = h1 > 0 && ed.bucle(P, h1), s1 = h1 < 0 ? h1 : U(B1 ? ed.junto(B1, h1, A.s) : h1), fin = U(P.fin), cu = U(cs); let as = U(A.s);
    A.meta = va ? cu : fin; const dc = sabe ? Math.abs(cu - s1) : 99; A.cerca = dc < 7; if (Math.abs(A.meta - as) > 0.6) A.dir = Math.sign(A.meta - as);
    if (!viendo && A.refugio === null) A.seguro = ed.largo(P, Math.max(0, as - A.dir * 0.7), si);
    if (this.t > A.hasta) A.refugio = null; if (A.refugio === null && viendo && uno.miedo > 0.8 && L.length < 3) { A.refugio = A.seguro; A.hasta = this.t + az(0.7, 1.2); }
    if ((A.tGr -= dt) <= 0) { A.tGr = 0.5; if (!viendo && sabe && !A.llego && A.refugio === null && edad < 30 && dc > 2.5 && dc < 13) this.granadaDentro(A, P, L, c); }
    let v = A.embiste > this.t ? 3.6 : sabe && edad < 25 ? 2.8 : 1.8, a = A.meta; if (A.refugio !== null) { a = U(A.refugio); v = 3; } else if (viendo) v = dc > 5 ? 1.8 : dc > 2.6 ? 1 : 0; if (uno.recarga > 0 && A.refugio === null && A.cerca) v = 0; A.v = v;
    if (va && A.refugio === null) a = cu - A.dir * 1.2; const d = a - as; as += Math.sign(d) * Math.min(Math.abs(d), v * dt); as = A.refugio === null ? THREE.MathUtils.clamp(as, s1 - 1, Math.max(0, s1) + 1) : Math.max(0, as); A.s = ed.largo(P, as, si);
    for (let n = 0; n < P.rellano.length; n++) if (sabe && cu > s1 + 6 && Math.abs(s1 - P.sHueco) < 1) this.voz(uno, 'arriba');
    if (as > fin - 0.5 && s1 > fin - 1.2 && !viendo && !(sabe && !A.llego)) { this.limpios.set(A.p, this.t); this.voz(uno, 'limpio'); this.finAsalto(); if (this.busq) this.siguiente(vivos); else this.empiezaBusqueda(); }
  }
  /** Granada escaleras arriba: a un punto desde el que alcance al jugador y no a los nuestros, que se recogen hasta que revienta. */
  granadaDentro(A, P, L, c) {
    const ed = this.tac.edif, w = this.tac.m, T = { x: c.x, y: c.y + 1.3, z: c.z }, cand = []; for (let k = -6; k <= 3; k++) { const s = c.s + k * 0.7; if (s < P.sZaguan || s > P.fin) continue; const q = ed.punto(P, s), h = { x: q.x, y: q.y + 0.3, z: q.z }, d = Math.hypot(q.x - T.x, h.y - T.y, q.z - T.z); if (d < 5 && w.libre(h, T)) cand.push([d, q, h]); } cand.sort((a, b) => a[0] - b[0]);
    let r = 0; const ve = (h, u, y) => w.libre(h, { x: u.x, y: u.y + y, z: u.z }), vale = (p) => { // dónde acaba de rodar: que le dé a él y que los nuestros lleguen a tiempo a un sitio tapado
      const h = { x: p.x, y: p.y + 0.25, z: p.z }; if (Math.hypot(p.x - T.x, h.y - T.y, p.z - T.z) > 4.6 || !(w.libre(h, T) || w.libre(h, { ...T, y: c.y + 0.7 }))) return false; if (vivosCerca.some((e) => e.pos.distanceTo(p) < 7.5 && ve(h, e.pos, 1.5))) return false;
      for (let s = A.s; s > A.s - 5.5 && s > -0.5; s -= 0.5) if (L.every((e, k) => { const u = ed.punto(P, Math.max(0, s - 1.15 * k)); return Math.hypot(u.x - p.x, u.y - p.y, u.z - p.z) > 8 || (!ve(h, u, 1.62) && !ve(h, u, 1.1)); })) { r = s; return true; } return false; };
    const vivosCerca = this.api.enemigos.filter((e) => !e.muerto && !L.includes(e));
    for (const [, q] of cand.slice(0, 5)) for (const e of L) {
      const ciega = e.cegadoras > 0; if ((!ciega && e.granadas < 1) || e.recarga > 0 || Math.hypot(e.pos.x - q.x, e.pos.y - q.y, e.pos.z - q.z) < 2.5) continue; if (!this.api.granada(e, new V(q.x, q.y, q.z), vale, ciega)) continue;
      e[ciega ? 'cegadoras' : 'granadas']--; this.voz(e, ciega ? 'cegadora' : 'granada'); A.refugio = Math.max(0, r - 0.3); A.hasta = this.t + 2.6; A.embiste = this.t + 6; A.tGr = az(2.6, 5); return;
    }
  }

  // --- búsqueda por parejas: una avanza a mirar un sitio y la otra la cubre; luego se cambian ----------------------
  empiezaBusqueda() {
    this.estado = 'busca'; this.plan = this.idea = null; const c = this.contacto, p = [{ x: c.x, z: c.z }], ox = c.x + THREE.MathUtils.clamp(c.vx * 4, -14, 14), oz = c.z + THREE.MathUtils.clamp(c.vz * 4, -14, 14), l = [];
    for (const k of this.tac.alrededor(ox, oz, 24)) { const q = this.tac.r.punto(k); l.push([Math.hypot(q.x - ox, q.z - oz) + az(0, 9), q]); } l.sort((a, b) => a[0] - b[0]);
    for (const [, q] of l) if (p.length < 6 && p.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > 8)) p.push(q);
    const po = this.tac.edif.cerca(c.x, c.z, 17).filter(([, P]) => this.t - (this.limpios.get(P.i) ?? -99) > 60).slice(0, 2).map(([d, P]) => ({ d, x: P.pie.x, z: P.pie.z, portal: P.i })); if (po[0]) p.splice(po[0].d < 8 ? 0 : 1, 0, po[0]); if (po[1]) p.push(po[1]); // los portales de al lado también se miran
    this.busq = { p, i: 0, turno: 0, t: 0 }; for (const e of this.vivos) { e.cob = null; e.camino = []; e.fase = 'va'; e.tramo = -1; }
  }
  /** Pareja a la que pertenece: 0 o 1. */
  pareja(e) { return Math.min(1, Math.floor(this.vivos.indexOf(e) / Math.max(1, Math.ceil(this.vivos.length / 2)))); }
  avanza(e) { return this.vivos.length < 3 ? this.vivos.indexOf(e) === this.busq.i % this.vivos.length : this.pareja(e) === this.busq.turno; }
  busca(dt, vivos) {
    const b = this.busq; if (!b) return this.empiezaBusqueda(); b.t += dt; const p = b.p[b.i], van = vivos.filter((e) => this.avanza(e)); if (!van.length) { b.turno ^= 1; return; } if (p.portal !== undefined && van.some((e) => Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 14)) return this.empiezaAsalto(p.portal);
    if (van.some((e) => Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 3) || b.t > 18) { this.siguiente(vivos); }
  }
  siguiente(vivos) { const b = this.busq; b.i++; b.turno ^= 1; b.t = 0; if (b.i >= b.p.length) { this.voz(this.jefe, 'limpio'); this.estado = 'patrulla'; this.busq = null; this.contacto = null; this.llamado = false; this.tInicio = undefined; for (const e of vivos) { e.camino = []; e.cob = null; e.sabe = null; } } }

  /** Otra escuadra pide ayuda: se va hacia allí por el lado contrario. */
  acude(o) { if (this.estado === 'combate' || !o.contacto) return; this.apoya = o; this.contacto = { ...o.contacto }; this.estado = 'combate'; this.busq = null; this.asalto = null; this.llamado = true; const j = o.jefe || this.jefe; this.angulo = Math.atan2(j.pos.x - o.contacto.x, j.pos.z - o.contacto.z) + (Math.random() < 0.5 ? 1 : -1) * az(1.7, 2.5); for (const e of this.vivos) { e.cob = null; e.camino = []; } this.voz(this.jefe, 'voy', true); }
  cae(e) { const o = this.vivos.filter((q) => q.pos.distanceTo(e.pos) < 30); for (const q of o) q.miedo = Math.min(1, q.miedo + 0.35); if (o.length) this.voz(o[0], 'baja'); if (o.length && this.estado === 'patrulla') { o[0].alertar(e.desde || e.pos, false); } }
  /** Uno avisa a los demás. `k` es la clave de guion.json. */
  voz(e, k, radio = false) { if (!e || (this.tVoz[k] ?? -9) > this.t - (k === 'recarga' ? 9 : 6)) return; this.tVoz[k] = this.t; this.api.voz?.(e, k, radio); }
}
