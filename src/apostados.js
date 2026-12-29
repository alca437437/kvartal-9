// Los que no patrullan: soldados que esperan dentro de las casas y francotiradores en ventanas y tejados.
// Cada uno va por su cuenta, pero avisa por radio: lo que ve uno de ellos lo acaban sabiendo las escuadras de la calle.
import * as THREE from 'three';
import { Escuadra } from './escuadra.js';
import { NIVEL } from './enemigos.js';

const V = THREE.Vector3, az = (a, b) => a + Math.random() * (b - a), dif = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** Francotirador. vista = metros; apunta = segundos con la mira puesta en ti antes de tirar (el aviso es el destello); cerrojo = pausa entre tiros; punteria = desvío en radianes; movil = desvío de más por cada m/s que lleves; dano = lo que quita. */
export const TIRADOR = { vista: 165, apunta: [1.25, 1.9], cerrojo: [2.1, 3.1], punteria: 0.0013, movil: 0.0026, dano: [54, 66], abajo: [2.2, 4] };

/** Guarnición: uno o dos soldados con un sitio que guardar. No persigue, no asalta ni acude a otros: aguanta, y avisa. */
export class Guarnicion extends Escuadra {
  constructor(...a) { super(...a); this.fija = true; }
  tick(dt) { this.t += dt; const vivos = this.vivos; if (!vivos.length) return; for (let i = 0; i < this.cola.length; i++) if (this.cola[i].t <= this.t) { const c = this.cola.splice(i--, 1)[0]; this.recibe(c); } if (this.contacto && this.edad() > 22) { this.contacto = null; this.estado = 'patrulla'; this.llamado = false; for (const e of vivos) e.sabe = null; } }
  recibe(c) { if (c.e.muerto || (this.contacto && !c.seguro && this.contacto.seguro && this.t - this.contacto.t < 2.5)) return; const nuevo = this.estado !== 'combate' && c.seguro; this.contacto = { x: c.x, y: c.y, z: c.z, p: c.p, px: c.px, s: c.s, t: c.hecho, seguro: c.seguro, vx: 0, vz: 0, ax: c.x, az: c.z }; this.estado = c.seguro ? 'combate' : this.estado === 'combate' ? 'combate' : 'busca'; if (nuevo) { this.voz(c.e, 'contacto'); if (!this.llamado) { this.llamado = true; this.api.refuerzo?.(this); } } }
  acude() {} empiezaBusqueda() {} empiezaAsalto() {}
}

/** Deja a un soldado en su sitio. q = { clase: sala | rellano | ventana | azotea, tipo, x, y, z, giro } */
export function aposta(e, q) { e.puesto = q; e.tirador = q.clase === 'azotea' || q.clase === 'ventana'; e.pos.set(q.x, q.y, q.z); e.giro = q.giro; e.tMira = 0; e.tApunta = az(...TIRADOR.apunta); e.tCerrojo = 0; e.tAbajo = 0; e.lado = 0; e.tLado = az(3, 8); if (e.tirador) { e.granadas = e.cegadoras = 0; e.vista = TIRADOR.vista; e.cu.ponVisor(); } e.colocar(); }

/** Lo que alcanza a ver desde su sitio: el que guarda una casa solo mira dentro de ella. */
export const alcanza = (e, jug) => e.tirador || e.tac.edif.donde(jug.pos)?.p === e.aqui?.p;

export function apostado(e, dt, jug, c, O) {
  const q = e.puesto, viendo = e.ve && e.visto >= 1; e.fase = 'puesto'; e.cob = null; if (e.recarga <= 0 && e.carga <= (viendo ? 0 : 8)) e.recargar(); if (e.tirador) return tirador(e, dt, jug, c, O, q, viendo);
  // el que guarda la casa: encara la puerta, contesta a lo que ve y cambia de sitio un paso cada pocos segundos para no estar donde lo buscas
  if ((e.tLado -= dt) <= 0 || (e.miedo > 0.55 && e.tLado > 1)) { e.tLado = c ? az(1.4, 3) : az(6, 14); e.lado = [-0.55, 0, 0.55][Math.floor(Math.random() * 3)]; } const s = Math.sin(q.giro), k = Math.cos(q.giro), l = q.clase === 'rellano' ? 0.45 : 1; e.haciaPunto(O, { x: q.x + k * e.lado * l, z: q.z - s * e.lado * l }, c ? 2.2 : 1.1);
  if (viendo) { O.ap = 1; O.mira = Math.atan2(jug.pos.x - e.pos.x, jug.pos.z - e.pos.z); O.baja = e.recarga > 0 || e.miedo > 0.7; e.dispara(jug, c || { x: jug.pos.x, y: jug.pos.y, z: jug.pos.z }, e.dJug, true); return; }
  const P = e.aqui && e.tac.edif.l[e.aqui.p]; O.mira = q.giro; if (c && P && c.p === P.i && c.edad < 14) { O.ap = 1; O.baja = Math.abs(e.lado) > 0.3; if (c.edad < 5 && Math.hypot(c.x - e.pos.x, c.z - e.pos.z) < 5 && Math.abs(c.y - e.pos.y) < 1) e.encara(O, { x: c.x, y: c.y + 1.3, z: c.z }); else if (q.clase === 'rellano') { const h = e.tac.edif.punto(P, e.aqui.s + Math.sign(c.s - e.aqui.s) * 2.6); e.encara(O, { x: h.x, y: h.y + 1.3, z: h.z }); } return; }
  O.ap = c && c.edad < 14 ? 1 : 0.4; O.mira = q.giro + Math.sin(e.esc.t * 0.35 + e.n) * 0.3; O.cabeza = Math.sin(e.esc.t * 0.6 + e.n * 2) * 0.5;
}

function tirador(e, dt, jug, c, O, q, viendo) {
  e.tCerrojo -= dt; e.tAbajo -= dt; const azotea = q.clase === 'azotea', s = Math.sin(q.giro), k = Math.cos(q.giro), atras = azotea ? 1.5 : 1.25; e.mirando = 0;
  if (e.miedo > 0.42 && e.tAbajo < -1.5) { e.tAbajo = az(...TIRADOR.abajo); e.lado = az(-1, 1) * (azotea ? 0.55 : 0.3); e.tMira = 0; } // le tiran: se quita de la ventana y vuelve a asomarse un poco más allá
  const abajo = e.tAbajo > 0 || e.recarga > 0; e.haciaPunto(O, { x: q.x + k * e.lado - s * (abajo ? atras : 0), z: q.z - s * e.lado - k * (abajo ? atras : 0) }, 2.4); O.ap = 1; O.baja = azotea || abajo;
  if (abajo) { O.mira = q.giro; O.alza = 0; e.tMira = 0; return; }
  const v = e.apuntaA ??= new V(); if (viendo) { v.set(jug.pos.x, e.veCuerpo ? jug.pos.y + jug.alto * 0.68 : jug.ojo.y - 0.03, jug.pos.z); e.tMira += dt; } else { e.tMira = Math.max(0, e.tMira - dt * 0.8); if (c && c.edad < 12) v.set(c.x, c.y + 1.2, c.z); else { const g = q.giro + Math.sin(e.esc.t * 0.17 + e.n * 1.7) * 0.75, d = 45 + 20 * Math.sin(e.esc.t * 0.11 + e.n); v.set(e.pos.x + Math.sin(g) * d, 1.2, e.pos.z + Math.cos(g) * d); } } // sin nadie a la vista barre la calle despacio
  const g = Math.atan2(v.x - e.pos.x, v.z - e.pos.z); O.mira = q.giro + THREE.MathUtils.clamp(dif(g - q.giro), -1.25, 1.25); O.alza = THREE.MathUtils.clamp(Math.atan2(v.y - (e.pos.y + e.alt - 0.15), Math.max(1, Math.hypot(v.x - e.pos.x, v.z - e.pos.z))), -0.95, 0.95); e.mirando = viendo ? Math.min(1, 0.5 + e.tMira / e.tApunta / 2) : 0.4;
  if (!viendo || e.tMira < e.tApunta || e.tCerrojo > 0 || e.balas <= 0 || Math.abs(dif(g - e.giro)) > 0.12 || e.cu.apunta < 0.85) return;
  const o = e.boca(), d = v.clone().sub(o), l = d.length(); d.divideScalar(l); if (!e.mapa.mundo.libre(e.ojo(), o) || !e.mapa.mundo.limpio(o, v, 0.05) || e.esc.cruza(e, o, d, l)) return; // el cañón no atraviesa la pared, ni se tira a través de los suyos
  e.balas -= 5; e.tCerrojo = az(...TIRADOR.cerrojo); e.tMira = 0; e.tApunta = az(...TIRADOR.apunta) * 0.8; e.cu.tira(); e.api.disparoEnemigo(e, l, d, TIRADOR.punteria + Math.min(0.02, jug.vel * TIRADOR.movil) + e.miedo * 0.004, TIRADOR.dano);
}

// --- el destello de la mira ---------------------------------------------------------------------------------
let textura = null; const estrella = () => { if (textura) return textura; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.globalCompositeOperation = 'lighter'; const r = g.createRadialGradient(64, 64, 0, 64, 64, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.2, 'rgba(255,255,255,.85)'); r.addColorStop(0.5, 'rgba(215,230,255,.22)'); r.addColorStop(1, 'rgba(200,220,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); for (const [w, h] of [[62, 1.6], [1.6, 40]]) { g.save(); g.translate(64, 64); g.scale(w, h); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(210,228,255,0)'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); } textura = new THREE.CanvasTexture(c); return textura; };
/** Un brillo pequeño en la mira de cada francotirador: se ve cuando mira hacia ti, y se enciende del todo cuando te está apuntando. */
export class Destellos {
  constructor(escena) { this.escena = escena; this.l = new Map(); }
  quita(e) { const s = this.l.get(e); if (s) { this.escena.remove(s); s.material.dispose(); this.l.delete(e); } }
  limpiar() { for (const s of this.l.values()) { this.escena.remove(s); s.material.dispose(); } this.l.clear(); }
  tick(enemigos, cam, t) {
    const a = new V(), b = new V(), p = cam.position; for (const e of enemigos) { if (!e.tirador) continue; let s = this.l.get(e); if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ map: estrella(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); s.renderOrder = 5; this.l.set(e, s); this.escena.add(s); }
      s.visible = false; if (e.muerto || !e.mirando) continue; e.cu.visor.getWorldPosition(a); const alza = e.alza || 0; b.set(Math.sin(e.giro) * Math.cos(alza), Math.sin(alza), Math.cos(e.giro) * Math.cos(alza)); const d = a.distanceTo(p), hx = (p.x - a.x) / d, hy = (p.y - a.y) / d, hz = (p.z - a.z) / d, da = Math.max(0, b.x * hx + b.y * hy + b.z * hz), al = THREE.MathUtils.smoothstep(da, 0.62, 0.995); if (al < 0.02 || d < 4) continue;
      const tiembla = 0.72 + 0.2 * Math.sin(t * 7.3 + e.n * 3) + 0.12 * Math.sin(t * 23.1 + e.n), I = (0.35 + 0.65 * al) * (0.45 + 0.75 * e.mirando) * tiembla; s.position.set(a.x + hx * 0.4, a.y + hy * 0.4, a.z + hz * 0.4); s.scale.setScalar((0.16 + d * 0.026) * (0.55 + 0.8 * I) * (cam.fov / 80)); s.material.color.setRGB(5 * I, 5.4 * I, 6.4 * I); s.material.rotation = 0.15 * Math.sin(e.n); s.visible = true; }
  }
}

// --- reparto --------------------------------------------------------------------------------------------------
/** Elige sitios: `casa` soldados en pisos y rellanos y `tiradores` en ventanas y tejados, lejos de la entrada y con vistas a las calles por las que hay que pasar. */
export function elegirPuestos(mapa, ent, meta, { casa = 0, tiradores = 0 }) {
  const sal = meta.pos || meta;
  const w = mapa.mundo, baraja = (l) => l.map((q) => [Math.random(), q]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), todos = mapa.portales.flatMap((p, i) => (p.puestos || []).map((q) => ({ ...q, portal: i }))), lejos = (q, m) => Math.hypot(q.x - ent.x, q.z - ent.z) > m;
  const calle = mapa.puestos.filter(([x, z]) => Math.hypot(x - ent.x, z - ent.z) > 14), dx = sal.x - ent.x, dz = sal.z - ent.z, L = Math.hypot(dx, dz) || 1, peso = ([x, z]) => 1 / (1 + Math.abs((x - ent.x) * dz - (z - ent.z) * dx) / L / 25); // lo que cae cerca de la línea entre la entrada y la salida pesa más
  const cand = baraja([...todos.filter((q) => q.clase === 'ventana' && q.tipo === 'b'), ...(mapa.azoteas || [])].filter((q) => lejos(q, 42))).slice(0, 36).map((q) => { const o = { x: q.x, y: q.y + (q.clase === 'azotea' ? 1.05 : 1.5), z: q.z }; let n = 0; for (const p of calle) { const x = p[0] - q.x, z = p[1] - q.z, d = Math.hypot(x, z); if (d > 12 && d < 140 && Math.abs(dif(Math.atan2(x, z) - q.giro)) < 1.1 && w.libre(o, { x: p[0], y: 1.4, z: p[1] })) n += peso(p); } return { q, n: n * az(0.7, 1.3) }; }).filter((q) => q.n > 0.4).sort((a, b) => b.n - a.n);
  const T = []; for (const m of [34, 16]) for (const { q } of cand) if (T.length < tiradores && !T.includes(q) && T.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > m) && !(T.some((o) => o.clase === q.clase) && T.length === 1 && cand.some((r) => r.q.clase !== q.clase && r.n > 0.6 && Math.hypot(T[0].x - r.q.x, T[0].z - r.q.z) > m))) T.push(q); // si puede ser, uno en una ventana y otro en un tejado
  const C = []; for (const tope of [1, 2]) for (const q of baraja(todos.filter((o) => o.clase !== 'ventana' && lejos(o, 26)))) if (C.length < casa && !C.includes(q) && C.filter((o) => o.portal === q.portal).length < tope && !T.some((o) => o.portal === q.portal && o.nivel === q.nivel)) C.push(q);
  return { casa: C, tiradores: T };
}
