// Movimiento con masa. En el suelo hay aceleración y rozamiento; en el aire se gana velocidad girando mientras te mueves de lado
// (salto encadenado), y asomarse con Q/E es un muelle que responde rápido a los cambios de lado.
import * as THREE from 'three';
import { Salud } from './salud.js';
import { OBJETOS } from './objetos.js';
import { Inventario } from './inventario.js';
import * as S from './sonido.js';

const lerp = THREE.MathUtils.lerp, lim = THREE.MathUtils.clamp;
export const MOV = {
  andar: 2.9, correr: 5.2, agachado: 1.5, acelera: 7.2, roce: 6.2, freno: 1.3, // suelo
  aire: 32, topeAire: 0.62, salto: 3.95, gravedad: 11.8, margen: 0.12, maxima: 7.4, // aire: `margen` = segundos de tolerancia para encadenar
  cambio: 1.9, tCambio: 0.2, asomo: 0.5, // cambio de lado rápido
};
class Muelle { constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; } tick(o, dt) { for (let n = Math.ceil(dt / 0.008), h = dt / n; n--;) { this.v += (this.k * (o - this.x) - this.c * this.v) * h; this.x += this.v * h; } return this.x; } }

const NADA = { cab: 0, giro: 0, alab: 0 };
/** El cuerpo sube un escalón o lo aparta una esquina en una sola imagen; los ojos llegan en unas dos décimas. Muelle sin rebote: [fuerza, freno]. */
const BLANDO = [480, 44];
/** Altura de los ojos. Los de los soldados quedan a 1,57 (1,71 con casco): con 1,68 se miraba a todo el mundo desde arriba. */
const OJOS = { pie: 1.6, agachado: 0.98 };
export class Jugador {
  constructor(mundo) { this.mundo = mundo; this.pos = new THREE.Vector3(); this.ojo = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.efecto = 1; this.reset({ x: 0, z: 0, giro: 0 }); }

  /** `sigue` = ronda siguiente de la misma partida: conservas las heridas y todo lo que llevas; solo se te corta la sangre. */
  reset(e, pistola, sigue = false, fusil = null) {
    if (sigue) for (const z of Object.values(this.salud.z)) z.leve = z.grave = false;
    this.pos.set(e.x, 0, e.z);
    Object.assign(this, { giro: e.giro, cabeceo: 0, cGiro: e.giro, cCab: 0, vx: 0, vz: 0, vy: 0, suelo: true, tSuelo: 1, alto: OJOS.pie, aire: 100, sinAire: false, fase: 0, dist: 0, ruido: 0, sacX: 0, sacG: 0, pend: { x: 0, y: 0 }, tTiro: 9, saltos: 0, saltoPedido: 9, tCambio: 0, ladoAntes: 0, resp: 0,
      salud: sigue ? this.salud : new Salud(), inv: sigue ? this.inv : new Inventario(pistola, fusil), alivio: sigue ? this.alivio : 0, pulso: sigue ? this.pulso : 1, cura: null, bajas: 0, disparos: 0, aciertos: 0, corriendo: false, vel: 0, acel: { x: 0, z: 0 }, agobio: 0, firme: 0, aguanta: false });
    this.asomo = new Muelle(105, 18); // casi sin rebote y con masa: tarda unas tres décimas en salir
    this.cadera = new Muelle(196, 28); this.cadera.x = OJOS.pie;
    this.falta = { x: new Muelle(...BLANDO), y: new Muelle(...BLANDO), z: new Muelle(...BLANDO) }; // metros que les faltan a los ojos para llegar al cuerpo
    this.g = { cab: new Muelle(3025, 110), alab: new Muelle(3025, 110) }; // sacudida del disparo: corta, no se acumula en una ráfaga
    this.c = { y: new Muelle(170, 15), x: new Muelle(150, 14), cab: new Muelle(150, 13), giro: new Muelle(150, 13), alab: new Muelle(110, 12) }; // cuerpo que lleva la cámara
  }

  get lado() { return this.asomo.x; }
  get peso() { return this.inv.peso; }

  usar(o, aviso) {
    if (this.cura) return; const def = OBJETOS[o.id];
    if (!this.salud.curar(o, def, false)) { aviso('Ahora no te hace falta'); return; }
    this.cura = { o, def, t: 0 };
  }

  /** Empieza a meter balas de `caja` en `mag`, una a una. `gesto` = gestoCarga de motor/llenar.js. */
  llena(caja, mag, gesto, nombre) { this.cura = { o: caja, def: { nombre, tiempo: gesto.dur }, t: 0, gesto, carga: { caja, mag, n: 0 } }; }
  /** Cada bala cuenta en cuanto pasa los labios. Si se pide parar, acaba la que lleva entre los dedos y se salta las demás. */
  cargando() {
    const c = this.cura, k = c.carga, l = c.gesto.tiempos; while (k.n < l.length && c.t >= l[k.n]) { this.inv.mete(k.caja, k.mag); k.n++; this.ruido = Math.max(this.ruido || 0, 6); if (k.para && k.n < l.length) { c.t = l.at(-1) + (c.t - l[k.n - 1]); c.salta = true; k.n = l.length; } }
    if (k.para && !k.n && c.t < 0.45) { this.cura = null; return; } if (c.t < c.def.tiempo) return; this.cura = null; if (k.caja.balas <= 0) this.inv.saca(k.caja); this.llenado = { caja: k.caja, mag: k.mag, para: !!k.para };
  }

  /** El ratón mueve la puntería; la cámara la sigue con retraso (ver camara). */
  mirar(dx, dy, sens) { this.mG = (this.mG || 0) - dx * sens; if (dy > 0) this.sacX = Math.max(0, this.sacX - dy * sens); { const g = dx * sens; if (this.sacG * g > 0) this.sacG = Math.abs(g) > Math.abs(this.sacG) ? 0 : this.sacG - g; } this.giro -= dx * sens; this.cabeceo = lim(this.cabeceo - dy * sens, -1.45, 1.45); }

  tick(dt, tec, arma, aviso) {
    if (!(dt > 0)) return;
    const sal = this.salud, M = MOV;
    let ax = (tec.has('KeyD') ? 1 : 0) - (tec.has('KeyA') ? 1 : 0), az = (tec.has('KeyS') ? 1 : 0) - (tec.has('KeyW') ? 1 : 0); const lateral = ax, l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
    const mueve = !!(ax || az), techo = this.mundo.tope(this.pos, 0.29, 0.9) - this.pos.y, agachado = tec.has('KeyC') || techo < 1.75, carga = Math.max(0, (this.peso - 11.5 - this.alivio) / 30);
    this.corriendo = !!(tec.has('ShiftLeft') && az < -0.3 && !agachado && !this.sinAire && !sal.cojera && !arma.ocupada && !this.cura && !tec.apunta && !tec.dispara && !(tec.gatillo > 0) && (this.suelo || this.corriendo));
    if (this.corriendo !== this.corria) { if (this.corria !== undefined && this.suelo) { this.c.cab.v += this.corriendo ? -0.42 : 0.3; this.c.y.v -= this.corriendo ? 0.3 : 0.22; } this.corria = this.corriendo; } this.corre = lerp(this.corre || 0, this.corriendo ? 1 : 0, 1 - Math.exp(-6 * dt)); // el cuerpo se echa hacia delante al arrancar y se endereza al frenar
    let v = this.corriendo ? M.correr : agachado ? M.agachado : M.andar;
    if (tec.apunta) v *= 0.68; if (this.cura) v *= 0.5; v *= (1 - 0.28 * sal.cojera) * (1 - Math.min(0.45, carga));
    // Saltar no cansa: mientras encadenas saltos (saltos > 0) el aire se recupera, también en el vuelo
    if (this.corriendo && this.suelo && !this.saltos) { this.aire -= (dt * (11 + carga * 22)) / (this.fuelle || 1); if (this.aire <= 0) { this.aire = 0; this.sinAire = true; } } else { this.aire = Math.min(100, this.aire + dt * (mueve ? 9 : 16)); if (this.aire > 28) this.sinAire = false; }
    this.resp += dt * (1.5 + (1 - this.aire / 100) * 2.2); // fase de la respiración: se acumula; con tiempo × ritmo, cada cambio de aire la hacía saltar y todo temblaba

    const s = Math.sin(this.giro), c = Math.cos(this.giro), wx = ax * c + az * s, wz = -ax * s + az * c, v0x = this.vx, v0z = this.vz;
    // Salto: se guarda la pulsación un instante, y si llega justo al caer no hay rozamiento
    this.saltoPedido += dt; if (tec.salta) { this.saltoPedido = 0; tec.salta = false; } this.tSuelo = this.suelo ? this.tSuelo + dt : 0;
    if (this.suelo && this.saltoPedido < M.margen && !agachado && !sal.cojera) {
      const enc = this.tSuelo < 0.07 && this.saltos > 0; this.saltos = enc ? this.saltos + 1 : 1; this.vy = M.salto * (1 - carga * 0.35); this.suelo = false; this.saltoPedido = 9; S.paso(0.5, this.pos);
      const h = Math.hypot(this.vx, this.vz), tope = M.maxima * (1 - carga * 0.5); if (h > tope) { const k = tope / h; this.vx *= k; this.vz *= k; }
      this.c.y.v += 0.35; this.c.cab.v += 0.35;
    }
    if (this.suelo) {
      if (this.tSuelo > 0.25) this.saltos = 0;
      // Cambio brusco de lado (A-D-A): empuje extra, breve, para asomarse y volver
      if (lateral && lateral !== this.ladoAntes) { if (this.ladoAntes) this.tCambio = M.tCambio; this.ladoAntes = lateral; } this.tCambio = Math.max(0, this.tCambio - dt);
      const h = Math.hypot(this.vx, this.vz); if (h > 0.001) { const k = Math.max(0, h - Math.max(h, M.freno) * M.roce * (1 - carga * 0.3) * dt) / h; this.vx *= k; this.vz *= k; }
      if (mueve) { const act = this.vx * wx + this.vz * wz, falta = v - act; if (falta > 0) { const k = Math.min(falta, M.acelera * (1 - carga * 0.4) * (this.tCambio > 0 && !this.corriendo ? M.cambio : 1) * Math.max(v, 1.6) * dt); this.vx += wx * k; this.vz += wz * k; } }
    } else if (mueve) { // en el aire solo cuenta la velocidad en la dirección pedida: de ahí sale la ganancia al girar
      const act = this.vx * wx + this.vz * wz, falta = Math.min(v, M.topeAire) - act; if (falta > 0) { const k = Math.min(falta, M.aire * v * dt); this.vx += wx * k; this.vz += wz * k; }
    }

    const x0 = this.pos.x, z0 = this.pos.z; this.pos.x += this.vx * dt; this.pos.z += this.vz * dt; this.mundo.separar(this.pos, 0.3, agachado ? 1.1 : 1.75);
    const rx = this.pos.x - x0, rz = this.pos.z - z0, rec = Math.hypot(rx, rz); this.vel = rec / Math.max(dt, 1e-4);
    const ex = rx - this.vx * dt, ez = rz - this.vz * dt, em = Math.hypot(ex, ez);
    if (em > 1e-4) { // contra la pared se pierde lo que empuja hacia ella, y nada más: que una esquina te aparte no te da velocidad
      const nx = ex / em, nz = ez / em, vn = this.vx * nx + this.vz * nz, da = Math.hypot(this.vx, this.vz) * dt + 0.015; if (vn < 0) { this.vx -= nx * vn; this.vz -= nz * vn; }
      if (rec > da) { const k = 1 - da / rec; this.falta.x.x -= rx * k; this.falta.z.x -= rz * k; } // te ha movido más de lo que andabas
    }
    const dvx = (this.vx - v0x) / dt, dvz = (this.vz - v0z) / dt; this.acel.x = lerp(this.acel.x, dvx * c - dvz * s, 1 - Math.exp(-22 * dt)); this.acel.z = lerp(this.acel.z, dvx * s + dvz * c, 1 - Math.exp(-22 * dt));

    this.vy -= M.gravedad * dt; const y0 = this.pos.y, h = this.mundo.suelo(this.pos.x, this.pos.z, y0), alto = agachado ? 1.1 : 1.75; this.pos.y += this.vy * dt;
    if (this.vy > 0) { const t = this.mundo.tope(this.pos.y > y0 ? { x: this.pos.x, y: y0, z: this.pos.z } : this.pos, 0.3, alto) - alto - 0.002; if (this.pos.y > t) { this.pos.y = Math.max(y0, t); this.vy = 0; this.c.cab.v -= 0.25; this.c.y.v -= 0.2; } } // la cabeza da con el techo y ahí se acaba el salto; antes el cuerpo se metía y salía despedido de lado
    if (this.pos.y <= h || (this.suelo && this.pos.y - h < 0.25 && this.vy <= 0)) {
      if (!this.suelo) { const g = -this.vy; S.paso(0.75, this.pos); this.ruidoSalto = 12; this.c.y.v -= Math.min(1.5, g * 0.2); this.c.cab.v -= Math.min(1.3, g * 0.17); this.c.alab.v += (Math.random() - 0.5) * 0.5; if (g > 8) { sal.danar('piernaI', 18, 'una caída'); sal.danar('piernaD', 18, 'una caída'); } }
      if (this.suelo || h > y0) this.falta.y.x += y0 - h; this.pos.y = h; this.vy = 0; this.suelo = true; // un escalón: los ojos van detrás
    } else this.suelo = false;

    for (const k in this.falta) { const m = this.falta[k]; m.x = lim(m.x, -0.5, 0.5); m.tick(0, dt); }
    this.ruido = this.ruidoSalto || 0; this.ruidoSalto = 0;
    if (this.suelo && this.vel > 0.3) {
      const largo = lerp(agachado ? 0.8 : 0.86, 1.5, this.corre), f0 = Math.floor(this.fase / Math.PI); this.fase += (rec / largo) * Math.PI;
      if (Math.floor(this.fase / Math.PI) !== f0) { // cada pisada sacude el cuerpo que lleva la cámara
        const f = this.corriendo ? 1 : agachado ? 0.3 : 0.5, pie = Math.sin(this.fase) > 0 ? 1 : -1, R = this.corre; S.paso(this.corriendo ? 0.75 : agachado ? 0.12 : 0.36, this.pos); this.ruido = this.corriendo ? 19 : agachado ? 2.5 : 9;
        this.c.y.v -= (0.3 + 0.16 * R) * f; this.c.cab.v -= (0.12 + Math.random() * 0.08 + 0.13 * R) * f; this.c.giro.v += pie * (0.09 + 0.05 * R) * f; this.c.alab.v += pie * (0.15 + 0.12 * R) * f; this.c.x.v += pie * 0.08 * f;
      }
    }

    // Asomarse, solo si hay hueco
    let lado = (tec.has('KeyE') ? 1 : 0) - (tec.has('KeyQ') ? 1 : 0);
    if (lado) { const r = this.mundo.rayo({ x: this.pos.x, y: this.pos.y + 1.3, z: this.pos.z }, { x: c * lado, y: 0, z: -s * lado }, 0.85); if (r) lado *= Math.max(0, (r.t - 0.3) / 0.55); }
    this.asomo.tick(this.corriendo ? 0 : lado, dt); this.alto = this.cadera.tick(agachado ? OJOS.agachado : OJOS.pie, dt); // al agacharte coges velocidad y frenas; no arranca de golpe

    if (this.cura) {
      this.cura.t += dt * this.pulso;
      if (this.cura.carga) this.cargando(); else if (this.cura.t >= this.cura.def.tiempo) { const { o, def } = this.cura, txt = sal.curar(o, def); this.cura = null; if (txt) aviso(txt); if (o.carga === undefined || o.carga <= 0) this.inv.saca(o); }
    }
    sal.tick(dt);
    // apuntando y quieto de piernas, correr es aguantar la respiración: el pulso casi desaparece mientras quede aire. Al soltarla se jadea un momento
    { const q = !!tec.apunta && tec.has('ShiftLeft') && !this.sinAire && !this.cura && this.suelo && !arma.ocupada && this.aire > (this.aguanta ? 0 : 22); if (q !== !!this.aguanta) { // los dos han de ser sí o no: en el refugio no hay arma y `apunta` no existe; sin el !! sonaba un suspiro en cada paso
      this.aguanta = q; S.aliento(q ? 'toma' : this.aire < 30 ? 'jadea' : 'suelta'); } if (q) { this.aire -= dt * (mueve ? 34 : 24) + dt * (mueve ? 9 : 16); if (this.aire <= 0) { this.aire = 0; this.sinAire = true; } } this.firme = lerp(this.firme || 0, q ? 1 : 0, 1 - Math.exp(-(q ? 9 : 5) * dt)); }
    this.agobio = Math.max(0, (this.agobio || 0) - dt * (0.16 + 0.5 * (this.agobio || 0)));
    // Retroceso: cada bala sube lo mismo, repartido en unas centésimas. Al soltar el gatillo baja algo más de la mitad (menos lo que ya hayas corregido tú)
    { const w = 1 - Math.exp(-38 * dt), y = this.pend.y * w, x = this.pend.x * w; this.pend.y -= y; this.pend.x -= x; this.cabeceo += y; this.sacX += y; this.giro += x; this.sacG += x; this.tTiro -= dt; }
    const q = this.tTiro > 0 ? 0 : 1 - Math.exp(-7 * dt), rr = this.sacX * q; this.sacX -= rr; this.cabeceo = lim(this.cabeceo - rr * 0.55, -1.45, 1.45); { const g = this.tTiro > 0 ? 0 : this.sacG * (1 - Math.exp(-11 * dt)); this.sacG -= g; this.giro -= g * 0.55; } // de lado vuelve antes que de arriba

    // La cámara persigue a la puntería: primero gira la pistola y luego el cuerpo
    const m = arma.mira, zona = lerp(0.135, 0.03, m) * (0.35 + 0.65 * this.efecto), kk = lerp(7.4, 17, m); let dg = this.giro - this.cGiro, dc = this.cabeceo - this.cCab;
    dg -= dg * (1 - Math.exp(-kk * dt)); dc -= dc * (1 - Math.exp(-kk * dt)); dg = lim(dg, -zona, zona); dc = lim(dc, -zona * 0.8, zona * 0.8); this.cGiro = this.giro - dg; this.cCab = this.cabeceo - dc; this.desvio = { x: dg, y: dc };
    // lo que giras con el ratón, en radianes por segundo: con ello se vence el cuerpo y pivota el arma
    { const v = (this.mG || 0) / Math.max(dt, 1e-3); this.mG = 0; this.vGiro = lerp(this.vGiro || 0, lim(v, -9, 9), 1 - Math.exp(-16 * dt)); if (!Number.isFinite(this.vGiro)) this.vGiro = 0; }
    const C = this.c, a = this.acel; this.g.cab.tick(0, dt); this.g.alab.tick(0, dt); C.y.tick(0, dt); C.x.tick(lim(-a.x * 0.0009, -0.03, 0.03), dt); C.cab.tick(lim(a.z * 0.0011, -0.035, 0.035), dt); C.giro.tick(0, dt); C.alab.tick(lim(-a.x * 0.0018, -0.045, 0.045) + lim(this.vGiro * 0.0085, -0.034, 0.034) * (1 - m * 0.6) - lateral * 0.01 * (this.suelo ? 1 : 0.4), dt);
  }

  /** Una bala que ha pasado cerca: te encoge y te enturbia la vista un par de segundos. */
  agobia(k) { this.agobio = Math.min(1, (this.agobio || 0) + k); this.c.cab.v -= 0.5 * k; this.c.alab.v += (Math.random() - 0.5) * 1.6 * k; this.c.y.v -= 0.25 * k; }
  retrocede(y, x, cadencia) { this.pend.y += y; this.pend.x += x; this.tTiro = cadencia * 1.6; }
  tiro(f) { this.g.cab.v += 0.38 * f; this.g.alab.v += (Math.random() - 0.35) * 0.8 * f; }
  sacudir(f) { const r = () => Math.random() - 0.5; this.c.cab.v += 0.36 * f; this.c.giro.v += r() * 0.4 * f; this.c.alab.v += r() * 0.75 * f; this.c.y.v += 0.06 * f; }

  /** `A` = lo que añade a la cámara la animación en curso (recargar, curarse). */
  camara(cam, A = NADA) {
    const am = this.suelo ? Math.min(1.4, this.vel / 3.6) : 0.1, s = Math.sin(this.cGiro), c = Math.cos(this.cGiro), l = this.lado * MOV.asomo, C = this.c, e = this.efecto, t = performance.now() / 1000, can = 1 - this.aire / 100, f = this.fase, L = this.falta, R = (this.corre || 0) * (this.suelo ? 1 : 0.2), zan = Math.sin(f - 0.35) + 0.16 * Math.sin(f * 0.31);
    const pulso = (0.0016 + can * 0.0035) * e * (1 - 0.85 * (this.firme || 0)), lx = l + C.x.x * e + Math.sin(f) * (0.025 + 0.012 * R) * am * e; // respiración y pulso, nunca quieta del todo
    this.ojo.set(this.pos.x + L.x.x + c * lx, this.pos.y + L.y.x + this.alto - Math.abs(this.lado) * 0.085 + C.y.x * e + Math.abs(Math.sin(f)) * (0.028 + 0.012 * e) * am - Math.cos(2 * f - 0.5) * 0.013 * R * e + Math.sin(this.resp) * (0.003 + can * 0.007) * e, this.pos.z + L.z.x - s * lx); cam.position.copy(this.ojo); cam.position.y += A.baja ?? 0;
    cam.rotation.set(this.cCab + A.cab + (C.cab.x + this.g.cab.x + Math.sin(t * 1.27) * pulso + Math.sin(t * 3.1 + 2) * pulso * 0.4 + Math.sin(f * 2 + 0.6) * (0.0062 + 0.0045 * R) * am - 0.02 * R) * e, this.cGiro + A.giro + (C.giro.x + Math.sin(t * 0.83 + 1) * pulso * 1.1 + Math.sin(t * 2.6) * pulso * 0.4 + Math.sin(f) * (0.0078 + 0.0085 * R) * am) * e, -this.lado * 0.115 + A.alab + (C.alab.x + this.g.alab.x + zan * (0.0135 + 0.0095 * R) * am + Math.sin(t * 0.61) * pulso * 1.3) * e, 'YXZ');
    cam.updateMatrixWorld(true); this.dir.set(-Math.sin(this.giro) * Math.cos(this.cabeceo), Math.sin(this.cabeceo), -Math.cos(this.giro) * Math.cos(this.cabeceo));
  }
}
