// Lo que se hace con las manos fuera del arma: curarse y meter balas. Aquí solo se decide quién lo mueve y se sueltan los sonidos a su hora.
//   venda, torniquete, botiquín y analgésico → motor/cine.js (hechas en Blender, con sus propios brazos) · férula → motor/ferula.js · balas → motor/llenar.js
import { Ferula } from './motor/ferula.js';
import { Cine, CINE } from './motor/cine.js';
import { Llenado } from './motor/llenar.js';
import * as S from './sonido.js';
export class Curador {
  constructor(escena) { this.ferula = new Ferula(escena); this.cine = new Cine(escena); this.lleno = new Llenado(escena); this.id = null; this.hecho = 0; }
  get w() { return Math.max(this.ferula.w, this.cine.w, this.lleno.w); }
  /** Deja las manos libres de golpe. */
  quieta() { for (const x of [this.ferula, this.cine, this.lleno]) { x.w = 0; x.id = x.cura = null; } this.cura = this.id = null; }
  ponCargador(modelo, tipo) { this.lleno.ponCargador(modelo, tipo); }
  tick(dt, cura, I, D, abajo) {
    const cine = cura && !cura.gesto && CINE[cura.o.id] ? cura : null, f = this.ferula.tick(dt, cura && !cura.gesto && !cine ? cura : null, I, D, abajo), l = this.lleno.tick(dt, cura?.gesto ? cura : null), c = this.cine.tick(dt, cine), q = cine ? c : cura?.gesto ? l : cura ? f : c ?? l ?? f;
    this.id = cura ? (cura.gesto ? 'carga' : cura.o.id) : null; if (!q || q === f) { this.cura = null; return q; } let cab = 0, alab = 0;
    if (cura && cura !== this.cura) { this.cura = cura; this.hecho = 0; } if (!cura) this.cura = null;
    if (cura) { const e = q.ev; if (cura.salta) { cura.salta = false; while (this.hecho < e.length && e[this.hecho].t < cura.t) this.hecho++; } while (this.hecho < e.length && cura.t >= e[this.hecho].t) { const x = e[this.hecho++], g = x.g ?? x.c; S.mec(x.s, x.v); if (g) { cab += g[0]; alab += g[1]; } } }
    q.cab = cab; q.alab = alab; return q;
  }
}
