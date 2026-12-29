// El inventario, sin pantalla: contenedores de casillas, equipo puesto y teclas rápidas. La pantalla está en panel.js.
import { OBJETOS, nuevo, peso, valor, capacidad, esCargador, municionDe } from './objetos.js';

/** Casillas que ocupa un objeto: [ancho, alto], ya girado si lo está. */
export const tam = (o, g = o.g) => { const [w, h] = OBJETOS[o.id].t; return g ? [h, w] : [w, h]; };
/** Lista de objetos con su sitio. Un chaleco tiene varias partes (bolsillos sueltos); una mochila, una sola. Cada objeto guarda p (parte), x, y, g (girado). */
export class Contenedor extends Array {
  static get [Symbol.species]() { return Array; }
  /** partes: [ancho, alto, columna, fila], con la posición en la que se dibujan. */
  static crea(id, partes) { const c = new Contenedor(); c.id = id; c.partes = partes; return c; }
  libre(o, p, x, y, g, sin = o) {
    const P = this.partes[p]; if (!P || this.rechaza?.(o)) return false; const [w, h] = tam(o, g); if (x < 0 || y < 0 || x + w > P[0] || y + h > P[1]) return false;
    for (const q of this) { if (q === sin || q === o || q.p !== p) continue; const [a, b] = tam(q); if (x < q.x + a && x + w > q.x && y < q.y + b && y + h > q.y) return false; } return true;
  }
  /** Primer hueco donde cabe; los bolsillos justos van antes que los grandes. */
  hueco(o) {
    const orden = this.partes.map((P, i) => i).sort((a, b) => this.partes[a][0] * this.partes[a][1] - this.partes[b][0] * this.partes[b][1] || a - b);
    for (const p of orden) for (const g of [false, true]) for (let y = 0; y < this.partes[p][1]; y++) for (let x = 0; x < this.partes[p][0]; x++) if (this.libre(o, p, x, y, g)) return { p, x, y, g }; return null;
  }
  pon(o, s) { Object.assign(o, { p: s.p, x: s.x, y: s.y, g: !!s.g }); if (!this.includes(o)) this.push(o); return true; }
  mete(o) { const s = this.hueco(o); return s ? this.pon(o, s) : false; }
  saca(o) { const i = this.indexOf(o); if (i < 0) return false; this.splice(i, 1); return true; }
}

const CAJAS = { militar: [6, 4], medico: [4, 3], tienda: [4, 4], garaje: [6, 4], maleta: [5, 3], cadaver: [6, 5], suelo: [7, 6] };
/** Convierte lo que hay en un bote en casillas. Lo que no se ha registrado queda con visto = false. */
export function encajona(b, tipo = b.tabla || (b.suelo ? 'suelo' : 'cadaver')) {
  if (b.objetos instanceof Contenedor) return b; const l = b.objetos, [w, h] = CAJAS[tipo] || CAJAS.cadaver, c = Contenedor.crea('bote', [[w, h, 0, 0]]);
  for (const o of l) { o.visto = !!b.suelo; meteCreciendo(c, o); } b.objetos = c; return b;
}
export function meteCreciendo(c, o) { while (!c.mete(o)) c.partes[0][1]++; }

/** Huecos del equipo: qué clase de objeto admite cada uno. */
export const PUESTOS = { auriculares: 'auriculares', gafas: 'gafas', casco: 'casco', blindaje: 'blindaje', arma1: 'fusil', arma2: 'fusil', funda: 'pistola', cuchillo: 'cuchillo' };
export const TECLAS = ['4', '5', '6', '7', '8', '9', '0'];

export class Inventario {
  /** Sin `fusil`, solo con la pistola. */
  constructor(pistola = 'polimero', fusil = null) {
    this.equipo = { auriculares: null, gafas: null, casco: nuevo('casco'), blindaje: nuevo('blindaje'), arma1: fusil ? nuevo(fusil) : null, arma2: null, funda: nuevo(pistola), cuchillo: null };
    for (const o of Object.values(this.equipo)) if (o) o.propio = true;
    this.chaleco = Contenedor.crea('chaleco', [[1, 2, 0, 0], [1, 2, 1, 0], [1, 2, 2, 0], [1, 2, 3, 0], [1, 1, 4, 0], [1, 1, 5, 0], [1, 1, 4, 1], [1, 1, 5, 1]]);
    this.bolsillos = Contenedor.crea('bolsillos', [0, 1, 2, 3].map((i) => [1, 1, i, 0])); this.mochila = Contenedor.crea('mochila', [[5, 5, 0, 0]]); this.segura = Contenedor.crea('segura', [[2, 2, 0, 0]]); this.segura.rechaza = (o) => OBJETOS[o.id].clase === 'fusil'; // las armas largas no entran
    const f = fusil && OBJETOS[fusil].mag; if (!f); else if (OBJETOS[f].fijo) for (let i = 0; i < 2; i++) this.chaleco.mete({ ...nuevo(municionDe(f)), balas: 20 }); else for (let i = 0; i < 4; i++) this.chaleco.mete(nuevo(f)); const m = OBJETOS[pistola].mag; for (let i = 0; i < (pistola === 'servicio' || !f ? 3 : 2); i++) this.chaleco.mete(nuevo(m));
    for (const id of ['venda', 'venda', 'torniquete']) this.bolsillos.mete(nuevo(id)); this.mochila.mete(nuevo('botiquin')); for (const o of this.todo) o.propio = true;
    this.rapido = ['venda', 'torniquete', 'botiquin', null, null, null, null]; // por tipo: al gastar una venda, la tecla sigue con la siguiente
  }
  /** Bote o montón del suelo que se está mirando: cuenta para mover cosas, no como tuyo. */
  abierto = null;
  /** Mejoras de la tienda: lo que multiplica a lo que deja pasar cada pieza puesta. */
  refuerzo = {};
  get contenedores() { return [this.bolsillos, this.chaleco, this.mochila, this.segura]; }
  get todo() { return this.contenedores.flatMap((c) => [...c]); }
  /** Dónde está un objeto: { c } si en un contenedor, { s } si puesto. */
  donde(o) { const c = [...this.contenedores, this.abierto].filter(Boolean).find((q) => q.includes(o)); if (c) return { c }; const s = Object.keys(this.equipo).find((k) => this.equipo[k] === o); return s ? { s } : null; }
  saca(o) { const d = this.donde(o); if (!d) return false; if (d.c) d.c.saca(o); else this.equipo[d.s] = null; return true; }
  admite(s, o) { return PUESTOS[s] === OBJETOS[o.id].clase; }
  puestoLibre(o) { return Object.keys(PUESTOS).find((s) => this.admite(s, o) && !this.equipo[s]) || null; }
  /** Guarda algo recogido donde mejor va: puesto, chaleco para cargadores, y si no la mochila. */
  guarda(o) {
    const s = this.puestoLibre(o); if (s) { this.equipo[s] = o; Object.assign(o, { g: false }); return true; }
    return this.almacena(o);
  }
  almacena(o, no = null) { return (esCargador(o) ? [this.chaleco, this.bolsillos, this.mochila, this.segura] : [this.mochila, this.bolsillos, this.chaleco, this.segura]).some((c) => c !== no && c.mete(o)); }
  /** Mueve un objeto a unas casillas { c, p, x, y, g } o a un hueco del equipo { s }. Si el hueco está ocupado, los cambia. */
  mueve(o, a) {
    const d = this.donde(o); if (!d) return false;
    if (a.c) { if (!a.c.libre(o, a.p, a.x, a.y, a.g)) return false; if (d.c !== a.c) this.saca(o); return a.c.pon(o, a); }
    if (!this.admite(a.s, o) || d.s === a.s) return false; const v = this.equipo[a.s], era = { p: o.p, x: o.x, y: o.y, g: o.g }; this.saca(o);
    if (v) { this.equipo[a.s] = null; const bien = d.s ? (this.equipo[d.s] = v) : (d.c.libre(v, era.p, era.x, era.y, era.g) && d.c.pon(v, era)) || d.c.mete(v) || this.almacena(v); if (!bien) { this.equipo[a.s] = v; d.c.pon(o, era); return false; } }
    this.equipo[a.s] = o; o.g = false; return true;
  }
  /** Traspaso rápido: del bote a ti, y de ti al bote; sin bote, entre la mochila y lo demás. */
  traspasa(o) {
    const d = this.donde(o); if (!d) return false; const era = { p: o.p, x: o.x, y: o.y, g: o.g }, vuelve = () => { d.s ? (this.equipo[d.s] = o) : d.c.pon(o, era); return false; }; this.saca(o);
    if (d.c && d.c === this.abierto) return this.guarda(o) || vuelve(); if (this.abierto) return this.abierto.mete(o) || vuelve();
    return (d.s ? this.almacena(o) : d.c === this.mochila ? this.puestoLibre(o) ? this.guarda(o) : this.almacena(o, this.mochila) : this.mochila.mete(o)) || vuelve();
  }
  /** Fusiles y pistola en el orden de las teclas 1, 2 y 3. */
  get armas() { return [this.equipo.arma1, this.equipo.funda, this.equipo.arma2]; }
  /** Los cargadores a mano: solo chaleco y bolsillos. Lo usa la recarga. */
  get aMano() { const yo = this; return { filter: (f) => [...yo.chaleco, ...yo.bolsillos].filter(f), cambia: (n, v) => yo.cambia(n, v), gasta: (id, n) => yo.gasta(id, n) }; }
  /** Saca hasta `n` balas sueltas de las que llevas a mano, de la caja más vacía primero. Devuelve cuántas. */
  gasta(id, n) { let q = 0; for (const c of [...this.chaleco, ...this.bolsillos].filter((o) => o.id === id).sort((a, b) => a.balas - b.balas)) { const k = Math.min(n - q, c.balas); c.balas -= k; q += k; if (!c.balas) this.saca(c); if (q >= n) break; } return q; }
  /** Saca el cargador nuevo y deja el usado en su mismo hueco. */
  cambia(n, v) { const d = this.donde(n), s = { p: n.p, x: n.x, y: n.y, g: n.g }; this.saca(n); if (v && d?.c) d.c.pon(v, s); }
  /** Pasa balas de una caja a un cargador concreto o, sin él, a todos los que lleves. Devuelve cuántas. */
  llena(caja, uno = null) {
    let n = 0; const para = OBJETOS[caja.id].para, l = uno ? [uno] : this.todo.filter(esCargador).sort((a, b) => b.balas - a.balas);
    for (const c of l) { if (!para.includes(c.id)) continue; const k = Math.max(0, Math.min(capacidad(c.id) - c.balas, caja.balas)); c.balas += k; caja.balas -= k; n += k; } return n;
  }
  /** Una sola bala de la caja al cargador. */
  mete(caja, c) { if (!(caja.balas > 0) || c.balas >= capacidad(c.id)) return false; caja.balas--; c.balas++; return true; }
  /** El cargador que toca llenar con esa caja (o con cualquiera): el del arma que llevas antes que otro, y el más lleno primero. Devuelve [caja, cargador] o null. */
  porLlenar(caja = null, primero = null) {
    const cajas = caja ? [caja] : this.todo.filter((o) => o.balas > 0 && OBJETOS[o.id].para && !OBJETOS[o.id].para.every((c) => OBJETOS[c].fijo)), l = this.todo.filter((o) => esCargador(o) && o.balas < capacidad(o.id)).sort((a, b) => (b.id === primero) - (a.id === primero) || b.balas - a.balas);
    for (const c of l) { const k = cajas.find((q) => q.balas > 0 && OBJETOS[q.id].para.includes(c.id)); if (k) return [k, c]; } return null;
  }
  /** Junta dos cajas de la misma munición. */
  junta(de, a) { const k = Math.min(de.balas, OBJETOS[a.id].tope - a.balas); if (de === a || de.id !== a.id || !(k > 0)) return 0; a.balas += k; de.balas -= k; return k; }
  del(id) { return this.todo.find((o) => o.id === id) || null; }
  get peso() { return 4.6 + peso(this.todo); } // lo puesto va repartido y no frena
  get valor() { return valor(this.todo.filter((o) => !o.propio)) + valor(Object.values(this.equipo).filter((o) => o && !o.propio)); }
  /** Cuánto deja pasar la protección que llevas en esa zona del cuerpo (1 = todo). */
  frena(zona) { return Object.values(this.equipo).reduce((k, o) => (o && OBJETOS[o.id].cubre?.includes(zona) ? k * OBJETOS[o.id].pasa * (this.refuerzo[OBJETOS[o.id].clase] ?? 1) : k), 1); }
}
