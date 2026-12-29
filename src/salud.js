// Salud por zonas: cada parte tiene su vida, y perder una pierna no es lo mismo que perder un brazo.
export const ZONAS = {
  cabeza: { nombre: 'Cabeza', max: 30, vital: true },
  torax: { nombre: 'Tórax', max: 80, vital: true },
  abdomen: { nombre: 'Abdomen', max: 65 },
  brazoI: { nombre: 'Brazo izquierdo', max: 55, tipo: 'brazo' },
  brazoD: { nombre: 'Brazo derecho', max: 55, tipo: 'brazo' },
  piernaI: { nombre: 'Pierna izquierda', max: 60, tipo: 'pierna' },
  piernaD: { nombre: 'Pierna derecha', max: 60, tipo: 'pierna' },
};
const IDS = Object.keys(ZONAS), BASE = Object.fromEntries(IDS.map((id) => [id, ZONAS[id].max]));
/** Cuánto aguanta tu cuerpo: 1 = lo normal. Lo sube la estufa del sótano; hay que ponerlo antes de crear la Salud. */
export const aguanta = (k = 1) => { for (const id of IDS) ZONAS[id].max = Math.round(BASE[id] * k); };

export class Salud {
  constructor() {
    this.z = Object.fromEntries(IDS.map((id) => [id, { vida: ZONAS[id].max, leve: false, grave: false, fractura: false }]));
    this.muerto = false; this.causa = ''; this.sinDolor = 0;
  }

  get total() { return IDS.reduce((s, id) => s + this.z[id].vida, 0); }
  get maximo() { return IDS.reduce((s, id) => s + ZONAS[id].max, 0); }

  danar(zona, dano, causa = 'un disparo', heridas = true) {
    if (this.muerto) return;
    const z = this.z[zona];
    if (z.vida <= 0 && !ZONAS[zona].vital) { // una zona perdida ya no absorbe: el golpe se reparte
      const vivas = IDS.filter((id) => this.z[id].vida > 0);
      for (const id of vivas) this.quitar(id, (dano * 0.8) / vivas.length, causa);
      return;
    }
    this.quitar(zona, dano, causa);
    if (!heridas || this.muerto) return;
    if (Math.random() < 0.5) z.leve = true;
    if (Math.random() < 0.18) z.grave = true;
    if (ZONAS[zona].tipo && Math.random() < 0.22) z.fractura = true;
  }

  quitar(id, dano, causa) {
    const z = this.z[id];
    z.vida = Math.max(0, z.vida - dano);
    if (z.vida <= 0 && ZONAS[id].vital && !this.muerto) { this.muerto = true; this.causa = causa; this.zonaMortal = ZONAS[id].nombre; }
  }

  tick(dt) {
    if (this.muerto) return;
    this.sinDolor = Math.max(0, this.sinDolor - dt);
    let sangria = 0;
    for (const id of IDS) sangria += (this.z[id].leve ? 0.35 : 0) + (this.z[id].grave ? 1.3 : 0);
    if (sangria) {
      const vivas = IDS.filter((id) => this.z[id].vida > 0);
      for (const id of vivas) this.quitar(id, (sangria * dt * 1.6) / vivas.length, 'la hemorragia');
    }
  }

  hay(tipo) { return IDS.some((id) => this.z[id][tipo]); }
  malas(tipo) { return IDS.filter((id) => ZONAS[id].tipo === tipo && (this.z[id].vida <= 0 || this.z[id].fractura)).length; }
  get cojera() { return this.sinDolor > 0 ? 0 : this.malas('pierna'); }
  get temblor() { return this.sinDolor > 0 ? 0 : this.malas('brazo'); }

  /** Aplica un objeto médico. Devuelve un texto con lo que ha hecho, o null si no hacía falta. */
  curar(obj, def, aplicar = true) {
    const zona = (f) => IDS.find((id) => f(this.z[id], id));
    if (def.cura === 'dolor') { if (aplicar) this.sinDolor = 120; return 'El dolor afloja'; }
    if (def.cura === 'vida') {
      const id = IDS.filter((i) => this.z[i].vida > 0 && (this.z[i].vida < ZONAS[i].max || this.z[i].leve))
        .sort((a, b) => (ZONAS[b].vital ? 1 : 0) - (ZONAS[a].vital ? 1 : 0) || this.z[a].vida / ZONAS[a].max - this.z[b].vida / ZONAS[b].max)[0];
      if (!id) return null;
      if (aplicar) {
        const n = Math.min(obj.carga, 45, ZONAS[id].max - this.z[id].vida);
        this.z[id].vida += n; this.z[id].leve = false; obj.carga -= Math.max(n, 5);
      }
      return `${ZONAS[id].nombre}: curada`;
    }
    const id = zona((z) => z[def.cura]);
    if (!id) return null;
    if (aplicar) this.z[id][def.cura] = false;
    return `${ZONAS[id].nombre}: ${def.cura === 'fractura' ? 'fractura sujeta' : 'hemorragia cortada'}`;
  }
}
