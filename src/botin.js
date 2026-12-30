// Qué se puede registrar o coger desde donde estás: muebles y maleteros, cuerpos y objetos sueltos por el suelo. Quién gana cuando hay varios juntos se decide aquí.
import * as THREE from 'three';
import { encajona, meteCreciendo } from './inventario.js';
import { contiene } from './reparto.js';

const V = THREE.Vector3, HUESOS = ['Head', 'Spine2', 'Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftFoot', 'RightFoot'], CUERPO = 0.2, d = new V(), q = new V();
const APELLIDOS = ['Petrov', 'Ivanov', 'Dimitrov', 'Georgiev', 'Stoyanov', 'Nikolov', 'Hristov', 'Todorov', 'Iliev', 'Kolev', 'Marinov', 'Popov', 'Angelov', 'Vasilev', 'Yordanov', 'Atanasov', 'Petkov', 'Kostov', 'Genchev', 'Rusev', 'Tsvetkov', 'Mitev', 'Boyanov', 'Zhelev'];
/** Un hueso del soldado, se llame como se llame en el modelo. */
const hueso = (h, n) => h[n] || h['mixamorig' + n] || h['mixamorig:' + n];

export class Botin {
  /** de() = { mapa, jug, enemigos } en este momento. */
  constructor(sueltos, de) { this.sueltos = sueltos; this.de = de; this.vacia(); }
  vacia() { this.suelo = []; this.pronto = null; this.nombres = []; this.sueltos.limpia(); }

  // --- montones: los objetos del suelo siguen siendo casillas en un contenedor; el modelo que se ve lo lleva sueltos.js ---
  /** El montón al que va lo que sueltes: el que tengas a mano o uno nuevo. */
  monton() { const { jug } = this.de(); let b = this.suelo.find((m) => m.objetos.length && m.pos.distanceTo(jug.pos) < 1.8); if (!b) this.suelo.push((b = encajona({ pos: jug.pos.clone(), nombre: 'En el suelo', suelo: true, objetos: [] }))); return b; }
  tira(o) { const b = this.monton(); o.visto = true; meteCreciendo(b.objetos, o); this.cuadra(); return b; }
  /** De la mano al suelo: medio paso por delante, o a tus pies si hay una pared. */
  lanza(o, p = null, v = null) {
    const { mapa, jug } = this.de(); if (!p) {
      const a = jug.giro + (Math.random() - 0.5) * 0.7, x = -Math.sin(a), z = -Math.cos(a); p = new V(jug.pos.x, jug.ojo.y - 0.42, jug.pos.z); const h = mapa.mundo.rayo(p, d.set(x, 0, z), 0.5), l = Math.max(0, Math.min(0.34, (h ? h.t : 0.5) - 0.1)); p.x += x * l; p.z += z * l; const k = h ? 0.25 : 0.75 + Math.random() * 0.5; v = new V(x * k + jug.vx * 0.5, 0.5, z * k + jug.vz * 0.5);
    } return this.sueltos.echa(o, p, v, mapa.mundo);
  }
  /** Que lo que se ve y lo que hay sean lo mismo. */
  cuadra() { const hay = new Set(); for (const b of this.suelo) for (const o of b.objetos) { hay.add(o); if (!this.sueltos.de.has(o)) this.lanza(o); } if (this.pronto && hay.has(this.pronto)) this.pronto = null; for (const x of [...this.sueltos.l]) if (!x.fijo && !hay.has(x.o) && x.o !== this.pronto) this.sueltos.quita(x.o); }
  /** El cargador vacío que sale del arma: del modelo que cae ante la cámara pasa a ser un objeto del mundo, donde y como iba. */
  cae(o, p, v) { if (!o || this.sueltos.de.has(o)) return; this.pronto = o; this.lanza(o, p, v); }
  tick(dt, recarga) {
    const { mapa, jug } = this.de(); if (this.pronto && !recarga) { this.pronto = null; this.cuadra(); } this.sueltos.tick(dt, mapa.mundo, jug.ojo); for (const o of this.sueltos.olvida?.splice(0) || []) for (const b of this.suelo) b.objetos.saca(o);
    if (!this.sueltos.cambia) return false; this.sueltos.cambia = false; for (const b of this.suelo) { let n = 0; q.set(0, 0, 0); for (const o of b.objetos) { const x = this.sueltos.de.get(o); if (x) { q.add(x.p); n++; } } if (n) b.pos.copy(q.divideScalar(n)); } this.suelo = this.suelo.filter((b) => b.objetos.length || b.abierto); return true;
  }
  /** Lo que has soltado a tu alrededor en varias veces, junto en un solo montón. */
  junta() { const { jug } = this.de(), l = this.suelo.filter((b) => b.objetos.length && b.pos.distanceTo(jug.pos) < 2.3 && this.llega(b.pos, 0.15)), a = l[0]; for (const b of l.slice(1)) for (const o of [...b.objetos]) { b.objetos.saca(o); meteCreciendo(a.objetos, o); } this.suelo = this.suelo.filter((b) => b.objetos.length); return a; }

  // --- cuerpos ---
  /** Los cuerpos ya en el suelo, con la postura en la que han quedado (la caída los deja a más de un metro de donde estaban de pie). */
  cuerpos() {
    const l = []; for (const e of this.de().enemigos) { if (!e.muerto || !(e.tMuerte > 1)) continue; const b = e.bote; if (!b.partes || e.tMuerte < 4 || e.empuje) { const h = e.cu.h, p = []; for (const n of HUESOS) { const w = hueso(h, n); if (w) p.push(new V().setFromMatrixPosition(w.matrixWorld)); } b.partes = p; if (p.length > 2) b.pos.copy(p[2]); }
      if (!b.propio) { const libres = APELLIDOS.filter((n) => !this.nombres.includes(n)), n = libres[Math.floor(Math.random() * libres.length)] || 'soldado'; this.nombres.push(n); b.propio = n; b.nombre = `Cuerpo de ${n}`; } l.push(b); } return l;
  }
  /** Nada en medio entre los ojos y un punto. */
  llega(p, margen = 0.1, dentro = false) { const { mapa, jug } = this.de(); d.subVectors(p, jug.ojo); const l = d.length(), r = mapa.mundo.rayo(jug.ojo, d.divideScalar(l), l); return !r || r.t > l - margen || (dentro && contiene(r.caja, p)); } // en una balda, lo que hay en medio es la propia estantería
  /** Un mueble: lo único que puede haber en medio es el propio mueble; y un maletero, solo desde detrás. */
  alcanza(b, l) {
    const { mapa, jug } = this.de(); if (b.coche) { const [x, z, g] = b.coche; if ((jug.ojo.x - x) * Math.sin(g) + (jug.ojo.z - z) * Math.cos(g) > b.coche[4]) return false; }
    const r = mapa.mundo.rayo(jug.ojo, d.subVectors(b.pos, jug.ojo).divideScalar(l), l); if (!r || r.t > l - 0.12) return true; const c = r.caja; if (!c) return false;
    const x = b.pos.x - c.x, z = b.pos.z - c.z; return b.pos.y > c.y0 - 0.1 && b.pos.y < c.y1 + 0.1 && Math.abs(x * c.c - z * c.s) < c.hx + 0.1 && Math.abs(x * c.s + z * c.c) < c.hz + 0.1;
  }
  /** Se le puede echar mano desde aquí: alguna parte del cuerpo está cerca y a la vista. */
  alaMano(b, lejos = 2.5) { const { jug } = this.de(); return (b.partes || [b.pos]).some((p) => p.distanceTo(jug.ojo) < lejos && this.llega(q.copy(p).setY(p.y + 0.1), 0.25)); }
  /** Lo que tienes justo delante: { b } para registrar, { o } para coger, o null. Gana lo que esté más cerca del centro de la vista; entre dos cuerpos pegados, el que aún tenga algo. */
  mira() {
    const { mapa, jug } = this.de(); let m = null, menos = Infinity; const ve = (ang, x) => { if (ang < menos) { menos = ang; m = x; } };
    for (const b of mapa.botes) { d.subVectors(b.pos, jug.ojo); const l = d.length(); if (l > 2.3) continue; const c = d.dot(jug.dir) / l; if (c <= 0.8) continue; const ang = Math.max(0, Math.acos(Math.min(1, c)) - Math.atan(0.12 / l)); if (ang < menos && this.alcanza(b, l)) ve(ang, { b }); }
    for (const b of this.cuerpos()) { let ang = 9; for (const p of b.partes) { d.subVectors(p, jug.ojo); const l = d.length(); if (l < 2.5) ang = Math.min(ang, Math.acos(Math.min(1, d.dot(jug.dir) / l)) - Math.atan(CUERPO / l)); } if (ang > 0.62) continue; ang = Math.max(ang, -0.05) + (b.objetos.length ? 0 : 0.3); if (ang < menos && this.alaMano(b)) ve(ang, { b }); }
    const s = this.sueltos.apunta(jug.ojo, jug.dir); if (s && s.ang - 0.06 < menos && this.llega(s.x.g.position, 0.12, s.x.fijo)) m = { o: s.o }; return m;
  }
  /** Todo lo que se puede registrar sin moverse: para pasar de uno a otro con el inventario abierto. */
  cercanos(abierto) {
    const { jug } = this.de(), suelo = this.junta(), l = this.cuerpos().filter((b) => this.alaMano(b, 2.9)).sort((a, b) => a.pos.distanceTo(jug.pos) - b.pos.distanceTo(jug.pos)); if (abierto && !abierto.suelo && !l.includes(abierto)) l.unshift(abierto); if (suelo) l.push(suelo); return l;
  }
  /** Coge un objeto suelto. Devuelve si ha cabido. */
  coge(o) { const { jug } = this.de(), b = this.suelo.find((m) => m.objetos.includes(o)); if (!b) { if (!this.sueltos.de.get(o)?.fijo || !jug.inv.guarda(o)) return false; this.sueltos.quita(o); return true; } const era = { p: o.p, x: o.x, y: o.y, g: o.g }; b.objetos.saca(o); if (jug.inv.guarda(o)) { this.cuadra(); return true; } b.objetos.pon(o, era); return false; }
}
