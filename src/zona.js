// Zona batida: lo que hay al otro lado de la cinta. Al cruzarla avisan por megáfono y empieza a correr el tiempo; si no vuelves, un francotirador de los
// tejados de fuera te coge en la mira (se ve el destello) y tira hasta que caigas o vuelvas. Es un soldado más: si lo tumbas, otro ocupa su sitio al rato.
import * as THREE from 'three';
import { Enemigo } from './enemigos.js';
import { Guarnicion, aposta, TIRADOR } from './apostados.js';

const dif = (a) => Math.atan2(Math.sin(a), Math.cos(a)), V = THREE.Vector3;
const PLAZO = [6, 4, 3], AVISOS = [['mega_aviso', 'Внимание! Навлязохте в забранена зона. Върнете се незабавно!', 'Está en zona prohibida. Vuelva de inmediato.'], ['mega_ultimo', 'Последно предупреждение! Ще стреляме!', 'Último aviso: vamos a disparar.'], ['mega_otra', 'Върнете се в квартала! Стреля се без предупреждение!', 'Vuelva al barrio. Se dispara sin avisar.']];
export class Zona {
  /** con: { escena, mapa, tac, api, entra(e, g), saca(e, g), megafono(k, pos, dist), voz(bg, es) } */
  constructor(con) { Object.assign(this, con); this.t = 0; this.dentro = 9; this.veces = 0; this.e = null; this.tBusca = 0; this.espera = 0; this.sinVer = 0; this.estado = null; }
  /** Metros que has pasado de la cinta. Dentro de los dos controles no cuenta. */
  pasado(p) { const T = this.mapa.traza, f = Math.max(T.X0 - p.x, p.x - T.X1, T.Z0 - p.z, p.z - T.Z1); if (f < 4) for (const c of [T.entrada, T.salida]) if (Math.abs(p.x - c.borde) < 4.2 && Math.abs(p.z - c.z) < 4.7) return 0; return f; }
  tick(dt, jug) {
    const f = this.pasado(jug.pos), fuera = f > 0.7 && !jug.salud.muerto; if (!fuera) {
      if (f < 0.35 && (this.dentro += dt) > 0.25) { this.t = 0; this.estado = null; if (this.e) { this.e.vista = 0.01; this.e.ve = false; this.e.visto = 0; this.e.mirando = 0; this.e.tMira = 0; if (this.dentro > 1.5) this.retira(); } } return; }
    if (this.dentro > 1.5 && !this.t) { const k = Math.min(this.veces++, 2), [s, bg, es] = AVISOS[k]; this.plazo = PLAZO[k]; this.voz(bg, es); const l = [...this.mapa.fuera.altavoces].map((a) => [a, a.distanceTo(jug.ojo)]).sort((a, b) => a[1] - b[1]).slice(0, 2); l.forEach(([a, d]) => this.megafono(s, a, d)); }
    this.dentro = 0; this.t += dt; this.estado = { falta: Math.max(0, Math.ceil(this.plazo - this.t)), k: Math.min(1, this.t / this.plazo) }; if (this.e) this.e.vista = TIRADOR.vista; if (this.t < this.plazo) return;
    if (this.e?.muerto) { this.e = this.g = null; this.espera = 5; } if ((this.espera -= dt) > 0) return; // el que has tumbado se queda donde cayó
    if (this.e) { this.sinVer = this.e.ve ? 0 : this.sinVer + dt; if (this.sinVer < 3.5) return; } if ((this.tBusca -= dt) > 0) return; this.tBusca = 0.6; const q = this.sitio(jug); if (!q) return; if (this.e) this.retira(); this.pon(q, jug);
  }
  /** Un tejado de fuera desde el que se te vea, ni encima ni perdido en la niebla. */
  sitio(jug) {
    const c = new V(jug.pos.x, jug.pos.y + jug.alto * 0.66, jug.pos.z), l = []; for (const lista of [this.mapa.fuera.vigias, this.mapa.fuera.reserva]) { if (l.length) break; for (const q of lista) { const x = c.x - q.x, z = c.z - q.z, d = Math.hypot(x, z), g = Math.atan2(x, z), y = q.y + 1.05; if (q === this.q && this.sinVer > 1 || d < 17 || d > 140 || Math.abs(dif(g - q.giro)) > 1.52 || Math.atan2(y - c.y, d) > 0.9 || !this.mapa.mundo.libre({ x: q.x, y, z: q.z }, c)) continue; l.push([Math.abs(d - 55) + Math.random() * 14, q, g]); } }
    l.sort((a, b) => a[0] - b[0]); return l.length ? { ...l[0][1], de: l[0][1], hacia: l[0][2] } : null;
  }
  pon(q, jug) {
    const g = new Guarnicion(90, this.tac, this.api), e = new Enemigo(this.escena, this.mapa, q.x, q.z, 90 + Math.floor(Math.random() * 9), g); g.llamado = true; this.q = q.de; aposta(e, { ...q, giro: q.giro + THREE.MathUtils.clamp(dif(q.hacia - q.giro), -1.1, 1.1) }); e.api = this.api; e.visto = 1; e.tApunta = 1.4; g.recibe({ e, x: jug.pos.x, y: jug.pos.y, z: jug.pos.z, p: -1, s: 0, seguro: true, hecho: g.t }); this.e = e; this.g = g; this.sinVer = 0; this.entra(e, g);
  }
  retira() { if (this.e && !this.e.muerto) this.saca(this.e, this.g); this.e = this.g = null; }
}
