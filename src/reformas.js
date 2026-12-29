// El sótano del jugador: qué se puede montar, con qué cosas y para qué sirve en la calle. Aquí solo van las reglas; el sitio en 3D está en sotano.js y lo guardado, en perfil.js.
// `h` = perfil.sotano: { nivel: { luz: 1… }, cosas: { tornillos: 3… }, caja: [lo que llevabas en la caja segura en la última ronda superada] }.
import { OBJETOS, nuevo } from './objetos.js';

/** Cada nivel: `pide` = lo que se gasta, `da` = lo que cambia al salir a la calle, `hace` = lo que se ve al montarlo. Nada pasa del nivel que tenga la luz. */
export const MODULOS = {
  luz: { nombre: 'Luz', para: 'Lo demás no puede pasar del nivel que tenga la luz', niveles: [
    { pide: { bombilla: 1, cable: 1 }, hace: 'Una bombilla en el centro' },
    { pide: { bombilla: 3, cinta: 2, alicates: 1 }, hace: 'Dos fluorescentes y un cuadro eléctrico' },
    { pide: { bidon: 2, bateria: 1, bujia: 2, llave: 1 }, hace: 'Un generador y luz en cada rincón' } ] },
  estufa: { nombre: 'Estufa', para: 'Sales con el cuerpo caliente', niveles: [
    { pide: { codo: 2, cinta: 1 }, da: { vida: 1.05 }, hace: 'Un bidón con chimenea' },
    { pide: { codo: 2, tablones: 2, soplete: 1 }, da: { vida: 1.1 }, hace: 'Leña seca para toda la semana' },
    { pide: { manta: 2, tablones: 3, te: 2 }, da: { vida: 1.15 }, hace: 'Un sillón al lado y agua siempre caliente' } ] },
  cama: { nombre: 'Cama', para: 'Aguantas más tiempo corriendo', niveles: [
    { pide: { tablones: 1, manta: 1 }, da: { fuelle: 1.15 }, hace: 'Un colchón en el suelo' },
    { pide: { tablones: 2, manta: 1, tornillos: 2 }, da: { fuelle: 1.3 }, hace: 'Un somier de hierro' },
    { pide: { tablones: 3, manta: 3, reloj: 1 }, da: { fuelle: 1.45 }, hace: 'Una cama de verdad, con lámpara' } ] },
  medico: { nombre: 'Botiquín', para: 'Empiezas con más para curarte', niveles: [
    { pide: { venda: 3, analgesico: 1, tornillos: 1 }, da: { lleva: ['ferula'] }, hace: 'Un armarito en la pared' },
    { pide: { torniquete: 2, ferula: 1, rakia: 1 }, da: { lleva: ['ferula', 'analgesico'] }, hace: 'Una mesa con el instrumental' },
    { pide: { botiquin: 2, rakia: 2, bombilla: 1 }, da: { lleva: ['ferula', 'analgesico', 'botiquin'] }, hace: 'Una camilla con gotero' } ] },
  banco: { nombre: 'Banco de trabajo', para: 'Sales con la pistola mejor preparada', niveles: [
    { pide: { tablones: 2, tornillos: 2 }, da: { lleva: ['cargador'] }, hace: 'Una mesa con caja de herramientas' },
    { pide: { alicates: 1, llave: 1, soplete: 1 }, da: { lleva: ['cargador', 'municion'] }, hace: 'Las herramientas colgadas y un flexo' },
    { pide: { llave: 2, tornillos: 3, bateria: 1 }, da: { lleva: ['cargador', 'municion'], mejora: 'corredera' }, hace: 'Un taladro de columna' } ] },
  radio: { nombre: 'Radio', para: 'Oyes por dónde van las patrullas', niveles: [
    { pide: { casete: 1, cable: 1, cinta: 1 }, da: { escucha: 1 }, hace: 'Un radiocasete con la antena larga' },
    { pide: { casete: 1, bateria: 1, alicates: 1 }, da: { escucha: 2 }, hace: 'Una emisora militar' },
    { pide: { grafica: 1, disco: 2, cable: 2 }, da: { escucha: 3 }, hace: 'Un mapa del barrio con los turnos' } ] },
  caja: { nombre: 'Caja segura', para: 'Lo que va dentro llega aquí aunque te maten', niveles: [
    { pide: { llaves: 1, tornillos: 2 }, da: { caja: [3, 2] }, hace: 'Un arcón con cerradura' },
    { pide: { llaves: 2, soplete: 1 }, da: { caja: [4, 2] }, hace: 'Una taquilla de chapa' },
    { pide: { llaves: 2, soplete: 1, icono: 1 }, da: { caja: [4, 3] }, hace: 'Otra taquilla, atornillada a la pared' } ] },
  trineo: { nombre: 'Trineo', para: 'Lo que cabe cada vez que mandas cosas desde un atajo o un refugio', niveles: [
    { pide: { tablones: 1, tornillos: 1 }, da: { trineo: [4, 3] }, hace: 'Un trineo de madera' },
    { pide: { tablones: 2, cinta: 2, manta: 1 }, da: { trineo: [5, 4] }, hace: 'Una caja atada encima' },
    { pide: { codo: 2, soplete: 1, bujia: 2 }, da: { trineo: [6, 5] }, hace: 'Otro trineo, con patines de hierro' } ] },
  despensa: { nombre: 'Despensa', para: 'Los vecinos te compran comida, y empiezas con dinero', niveles: [
    { pide: { conservas: 3, sal: 1 }, da: { dinero: 15000 }, hace: 'Una balda con latas' },
    { pide: { conservas: 4, te: 2, tablones: 1 }, da: { dinero: 30000 }, hace: 'Un mueble lleno y una cocina eléctrica' },
    { pide: { conservas: 5, rakia: 2, sal: 2 }, da: { dinero: 45000 }, hace: 'Una nevera' } ] },
};
export const TOPE = 3;
const euro = (n) => `${n / 100} €`, casillas = ([w, h]) => `${w * h} casillas`, SIN = { caja: [2, 2], trineo: [3, 2] };
/** Lo que da un nivel, en palabras. */
export function ayuda(id, n) {
  const d = MODULOS[id].niveles[n - 1]?.da; if (id === 'luz') return n ? `Lo demás puede llegar al nivel ${n}` : 'Sin ella no se puede montar nada más';
  if (id === 'caja') return `${casillas(d?.caja || SIN.caja)} a salvo`; if (id === 'trineo') return `Caben ${casillas(d?.trineo || SIN.trineo)} en cada viaje`; if (!d) return 'Todavía nada';
  if (d.vida) return `${Math.round(d.vida * 100 - 100)} % más de vida`; if (d.fuelle) return `Tardas un ${Math.round(d.fuelle * 100 - 100)} % más en cansarte`; if (d.dinero) return `Empiezas con ${euro(d.dinero)}`;
  if (d.escucha) return `Un soldado menos en ${d.escucha === 1 ? 'la primera ronda' : `las ${d.escucha === 2 ? 'dos' : 'tres'} primeras rondas`}${d.escucha === 3 ? ', y ningún francotirador en la primera' : ''}`;
  const l = { ferula: 'una férula', analgesico: 'unos analgésicos', botiquin: 'otro botiquín', cargador: 'otro cargador de Glock', municion: 'una caja de balas' }, q = d.lleva.map((x) => l[x]); if (d.mejora) q.push('el cañón de la pistola a medida'); return `Empiezas con ${q.length > 1 ? `${q.slice(0, -1).join(', ')} y ${q.at(-1)}` : q[0]}`;
}

export const vacio = () => ({ nivel: {}, cosas: {}, caja: [] });
/** Lo que venga del navegador, comprobado pieza a pieza. */
export function lee(v) {
  const h = vacio(); if (!v || typeof v !== 'object') return h; const n = (x, t) => (Number.isFinite(x) ? Math.max(0, Math.min(t, Math.floor(x))) : 0);
  for (const id in MODULOS) { const k = n(v.nivel?.[id], TOPE); if (k) h.nivel[id] = k; } for (const id in OBJETOS) { const k = n(v.cosas?.[id], 999); if (k) h.cosas[id] = k; }
  if (Array.isArray(v.caja)) h.caja = v.caja.filter((id) => typeof id === 'string' && Object.hasOwn(OBJETOS, id)).slice(0, 12); return h;
}
export const nivel = (h, id) => h.nivel[id] || 0;
/** Lo que pide el nivel que toca: [{ id, n, hay }]; vacío si ya está al máximo. */
export const pide = (h, id) => Object.entries(MODULOS[id].niveles[nivel(h, id)]?.pide || {}).map(([o, n]) => ({ id: o, n, hay: Math.min(n, h.cosas[o] || 0) }));
/** Por qué no se puede montar el nivel que toca, o '' si se puede. */
export function no(h, id) {
  const n = nivel(h, id); if (n >= TOPE) return 'Ya no se puede mejorar más'; if (id !== 'luz' && nivel(h, 'luz') <= n) return n ? `Primero sube la luz al nivel ${n + 1}` : 'Primero pon luz';
  const f = pide(h, id).filter((x) => x.hay < x.n).length; return f ? (f === 1 ? 'Te falta una cosa' : `Te faltan ${f} cosas`) : '';
}
/** Monta el nivel que toca y gasta lo que pide. */
export function monta(h, id) { if (no(h, id)) return false; for (const { id: o, n } of pide(h, id)) { h.cosas[o] -= n; if (!h.cosas[o]) delete h.cosas[o]; } h.nivel[id] = nivel(h, id) + 1; return true; }
const cuenta = (h, l) => { const q = {}; for (const [id, de] of l) for (const [o, n] of Object.entries(de)) q[o] = (q[o] || 0) + n; for (const o in q) if ((q[o] -= h.cosas[o] || 0) <= 0) delete q[o]; return q; };
/** Lo que falta para subir todo un nivel: { tornillos: 4… }. Es lo que no se vende solo al extraer. */
export const falta = (h) => cuenta(h, Object.keys(MODULOS).map((id) => [id, MODULOS[id].niveles[nivel(h, id)]?.pide || {}]));
/** Lo que falta para tenerlo todo. Lo que no esté aquí no vale la pena mandarlo. */
export const faltaTodo = (h) => cuenta(h, Object.keys(MODULOS).flatMap((id) => MODULOS[id].niveles.slice(nivel(h, id)).map((n) => [id, n.pide])));
/** Lo mismo, para los niveles de más adelante. */
export const quienLuego = (h, o) => Object.keys(MODULOS).filter((id) => MODULOS[id].niveles.slice(nivel(h, id) + 1).some((n) => n.pide[o])).map((id) => MODULOS[id].nombre);
/** Para qué hace falta un objeto ahora: los nombres de lo que lo pide. */
export const quien = (h, o) => Object.keys(MODULOS).filter((id) => MODULOS[id].niveles[nivel(h, id)]?.pide[o]).map((id) => MODULOS[id].nombre);
/** Por qué una cosa no puede ir al sótano, o '' si puede. Lo que te dan al empezar no cuenta: si no, bastaría con empezar muchas veces. */
export function rechaza(h, o, ya = []) {
  const d = OBJETOS[o.id]; if (o.propio) return 'Es lo que llevas siempre. Al sótano solo va lo que encuentres'; const k = faltaTodo(h)[o.id] || 0; if (!k) return 'En el sótano no hace falta';
  if (d.carga && o.carga < d.carga) return 'Está empezado'; if (d.para && o.balas < d.balas) return 'Está empezada'; return ya.filter((x) => x !== o && x.id === o.id).length >= k ? 'Con las que van ya hay bastantes' : '';
}
/** Llegan cosas. Devuelve { entran: {id: n}, no: n }. */
export function llega(h, lista) { const r = { entran: {}, no: 0 }; for (const o of lista) { if (rechaza(h, o)) { r.no++; continue; } h.cosas[o.id] = (h.cosas[o.id] || 0) + 1; r.entran[o.id] = (r.entran[o.id] || 0) + 1; } return r; }
/** «2 cajas de tornillos» no sale de un nombre suelto: se dice «Caja de tornillos (2)». */
export const lista = (q) => { const l = Object.entries(q).map(([id, n]) => OBJETOS[id].nombre.toLowerCase() + (n > 1 ? ` (${n})` : '')); return l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0] || ''; };

/** Todo lo que te da el sótano al empezar una partida. */
export function efectos(h) {
  const e = { vida: 1, fuelle: 1, dinero: 0, escucha: 0, caja: SIN.caja, trineo: SIN.trineo, lleva: [], mejora: [] };
  for (const id in MODULOS) { const d = MODULOS[id].niveles[nivel(h, id) - 1]?.da; if (!d) continue; for (const k in d) if (k === 'lleva') e.lleva.push(...d.lleva); else if (k === 'mejora') e.mejora.push(d.mejora); else e[k] = d[k]; } return e;
}
/** Lo de más con lo que empiezas. Va marcado como tuyo: no se puede mandar de vuelta. */
export function equipa(inv, e) { for (const id of e.lleva) { const o = nuevo(id); o.propio = o.visto = true; inv.almacena(o); } }
/** Lo que quita la radio en la ronda `r`. */
export const oido = (e, r) => (r <= e.escucha ? { menos: 1, ...(e.escucha === 3 && r === 1 ? { tiradores: -1 } : {}) } : null);
