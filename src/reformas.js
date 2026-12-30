// El refugio del jugador: qué se puede montar, con qué cosas y para qué sirve en la calle. Empieza en un sótano y, a base de mejoras y mudanzas, acaba en una casa con Sofía entera delante.
// Aquí solo van las reglas; el sótano en 3D está en sotano.js, las demás casas en casas.js y lo guardado, en perfil.js.
// `h` = perfil.sotano: { fase: 0 (sótano) a 3 (Boyana), nivel: { luz: 1… }, cosas: { tornillos: 3… }, caja: [lo que llevabas en la caja segura en la última ronda superada] }.
import { OBJETOS, nuevo } from './objetos.js';

/** Cada nivel: `pide` = lo que se gasta, `da` = lo que cambia al salir a la calle, `hace` = lo que se ve al montarlo. Nada pasa del nivel que tenga la luz. */
export const MODULOS = {
  luz: { nombre: 'Luz', para: 'Lo demás no puede pasar del nivel que tenga la luz', niveles: [
    { pide: { bombilla: 1, cable: 1 }, hace: 'Una bombilla en el centro' },
    { pide: { bombilla: 3, cinta: 2, alicates: 1 }, hace: 'Dos fluorescentes y un cuadro eléctrico' },
    { pide: { bidon: 2, bateria: 1, bujia: 2, llave: 1 }, hace: 'Un generador y luz en cada rincón' },
    { pide: { bombilla: 4, cable: 2, cinta: 2 }, hace: 'Una lámpara de techo y otra de pie' },
    { pide: { bombilla: 5, cable: 3, alicates: 2 }, hace: 'Lámparas de fábrica colgadas del techo' },
    { pide: { bombilla: 6, cable: 3, candelabro: 2 }, hace: 'Una araña en el centro del salón' } ] },
  estufa: { nombre: 'Estufa', para: 'Sales con el cuerpo caliente', niveles: [
    { pide: { codo: 2, cinta: 1 }, da: { vida: 1.05 }, hace: 'Un bidón con chimenea' },
    { pide: { codo: 2, tablones: 2, soplete: 1 }, da: { vida: 1.1 }, hace: 'Leña seca para toda la semana' },
    { pide: { manta: 2, tablones: 3, te: 2 }, da: { vida: 1.15 }, hace: 'Un sillón al lado y agua siempre caliente' },
    { pide: { codo: 3, cinta: 2, soplete: 1 }, da: { vida: 1.2 }, hace: 'La estufa, conectada a la chimenea del bloque' },
    { pide: { codo: 3, tablones: 4, soplete: 2 }, da: { vida: 1.25 }, hace: 'Una estufa de obra que guarda el calor toda la noche' },
    { pide: { tablones: 5, repisa: 1, candelabro: 1 }, da: { vida: 1.3 }, hace: 'La chimenea de piedra, encendida todo el día' } ] },
  cama: { nombre: 'Cama', para: 'Aguantas más tiempo corriendo', niveles: [
    { pide: { tablones: 1, manta: 1 }, da: { fuelle: 1.15 }, hace: 'Un colchón en el suelo' },
    { pide: { tablones: 2, manta: 1, tornillos: 2 }, da: { fuelle: 1.3 }, hace: 'Un somier de hierro' },
    { pide: { tablones: 3, manta: 3, reloj: 1 }, da: { fuelle: 1.45 }, hace: 'Una cama de verdad, con lámpara' },
    { pide: { manta: 3, tablones: 2, te: 2 }, da: { fuelle: 1.6 }, hace: 'Un diván con mesilla' },
    { pide: { manta: 4, tornillos: 3, repisa: 1 }, da: { fuelle: 1.75 }, hace: 'Una cama grande delante del cristal' },
    { pide: { manta: 4, cuadro: 1, jarron: 1 }, da: { fuelle: 1.9 }, hace: 'Un dormitorio como los de antes' } ] },
  medico: { nombre: 'Botiquín', para: 'Empiezas con más para curarte', niveles: [
    { pide: { venda: 3, analgesico: 1, tornillos: 1 }, da: { lleva: ['ferula'] }, hace: 'Un armarito en la pared' },
    { pide: { torniquete: 2, ferula: 1, rakia: 1 }, da: { lleva: ['ferula', 'analgesico'] }, hace: 'Una mesa con el instrumental' },
    { pide: { botiquin: 2, rakia: 2, bombilla: 1 }, da: { lleva: ['ferula', 'analgesico', 'botiquin'] }, hace: 'Una camilla con gotero' },
    { pide: { torniquete: 3, venda: 4, analgesico: 2 }, da: { lleva: ['ferula', 'analgesico', 'botiquin', 'torniquete'] }, hace: 'Un armario de medicinas' },
    { pide: { botiquin: 2, ferula: 2, bombilla: 2 }, da: { lleva: ['ferula', 'analgesico', 'botiquin', 'torniquete', 'venda', 'venda'] }, hace: 'Una enfermería detrás de un biombo' },
    { pide: { botiquin: 3, analgesico: 3, jarron: 1 }, da: { lleva: ['ferula', 'analgesico', 'botiquin', 'botiquin', 'torniquete', 'venda', 'venda'] }, hace: 'Una consulta entera en casa' } ] },
  banco: { nombre: 'Banco de trabajo', para: 'Sales con la pistola mejor preparada', niveles: [
    { pide: { tablones: 2, tornillos: 2 }, da: { lleva: ['cargador'] }, hace: 'Una mesa con caja de herramientas' },
    { pide: { alicates: 1, llave: 1, soplete: 1 }, da: { lleva: ['cargador', 'municion'] }, hace: 'Las herramientas colgadas y un flexo' },
    { pide: { llave: 2, tornillos: 3, bateria: 1 }, da: { lleva: ['cargador', 'municion'], mejora: 'corredera' }, hace: 'Un taladro de columna' },
    { pide: { llave: 2, alicates: 2, tornillos: 4 }, da: { lleva: ['cargador', 'cargador', 'municion'], mejora: ['corredera'] }, hace: 'El banco con todo a mano' },
    { pide: { soplete: 2, bateria: 1, bujia: 3 }, da: { lleva: ['cargador', 'cargador', 'municion'], mejora: ['corredera', 'pozo'] }, hace: 'Un taller con su cajonera' },
    { pide: { grafica: 1, llave: 3, soplete: 2 }, da: { lleva: ['cargador', 'cargador', 'municion'], mejora: ['corredera', 'pozo', 'agarre'] }, hace: 'Una armería' } ] },
  radio: { nombre: 'Radio', para: 'Oyes por dónde van las patrullas', niveles: [
    { pide: { casete: 1, cable: 1, cinta: 1 }, da: { escucha: 1 }, hace: 'Un radiocasete con la antena larga' },
    { pide: { casete: 1, bateria: 1, alicates: 1 }, da: { escucha: 2 }, hace: 'Una emisora militar' },
    { pide: { grafica: 1, disco: 2, cable: 2 }, da: { escucha: 3 }, hace: 'Un mapa del barrio con los turnos' },
    { pide: { casete: 2, cable: 2, cinta: 2 }, da: { escucha: 4 }, hace: 'La emisora con un monitor' },
    { pide: { disco: 2, grafica: 1, bateria: 2 }, da: { escucha: 5 }, hace: 'Tres pantallas y el plano en la pared' },
    { pide: { grafica: 2, disco: 3, repisa: 1 }, da: { escucha: 6 }, hace: 'Un puesto de escucha para toda la ciudad' } ] },
  caja: { nombre: 'Caja segura', para: 'Lo que va dentro llega aquí aunque te maten', niveles: [
    { pide: { llaves: 1, tornillos: 2 }, da: { caja: [3, 2] }, hace: 'Un arcón con cerradura' },
    { pide: { llaves: 2, soplete: 1 }, da: { caja: [4, 2] }, hace: 'Una taquilla de chapa' },
    { pide: { llaves: 2, soplete: 1, icono: 1 }, da: { caja: [4, 3] }, hace: 'Otra taquilla, atornillada a la pared' },
    { pide: { llaves: 3, tornillos: 3, soplete: 1 }, da: { caja: [5, 3] }, hace: 'Una cómoda con doble fondo' },
    { pide: { llaves: 3, cuadro: 1 }, da: { caja: [5, 4] }, hace: 'Taquillas detrás de un cuadro' },
    { pide: { llaves: 4, icono: 2 }, da: { caja: [6, 4] }, hace: 'Un armario que no abre nadie más' } ] },
  trineo: { nombre: 'Trineo', para: 'Lo que cabe cada vez que mandas cosas desde un atajo o un refugio', niveles: [
    { pide: { tablones: 1, tornillos: 1 }, da: { trineo: [4, 3] }, hace: 'Un trineo de madera' },
    { pide: { tablones: 2, cinta: 2, manta: 1 }, da: { trineo: [5, 4] }, hace: 'Una caja atada encima' },
    { pide: { codo: 2, soplete: 1, bujia: 2 }, da: { trineo: [6, 5] }, hace: 'Otro trineo, con patines de hierro' },
    { pide: { codo: 2, cinta: 2, bujia: 2 }, da: { trineo: [7, 5] }, hace: 'Una bici para tirar de él' },
    { pide: { codo: 3, tornillos: 4, bateria: 1 }, da: { trineo: [8, 5] }, hace: 'Un carrito de bebé, que carga más de lo que parece' },
    { pide: { bidon: 2, bateria: 2, bujia: 3 }, da: { trineo: [8, 6] }, hace: 'Una furgoneta en la puerta' } ] },
  despensa: { nombre: 'Despensa', para: 'Los vecinos te compran comida, y empiezas con dinero', niveles: [
    { pide: { conservas: 3, sal: 1 }, da: { dinero: 15000 }, hace: 'Una balda con latas' },
    { pide: { conservas: 4, te: 2, tablones: 1 }, da: { dinero: 30000 }, hace: 'Un mueble lleno y una cocina eléctrica' },
    { pide: { conservas: 5, rakia: 2, sal: 2 }, da: { dinero: 45000 }, hace: 'Una nevera' },
    { pide: { conservas: 5, te: 3, sal: 2 }, da: { dinero: 60000 }, hace: 'Una cocina con su mesa' },
    { pide: { conservas: 6, rakia: 3, jarron: 1 }, da: { dinero: 75000 }, hace: 'Una cocina larga y una mesa para seis' },
    { pide: { rakia: 4, te: 4, candelabro: 1 }, da: { dinero: 90000 }, hace: 'Un comedor y una bodega' } ] },
};
export const TOPE = 6;
/** Las casas, de peor a mejor. `tope` = nivel al que puede llegar todo allí; `mejoras` = las que hay que tener hechas, entre todas, para mudarse; `pide` = lo que cuesta la mudanza. */
export const CASAS = [
  { id: 'sotano', nombre: 'El sótano', a: 'al sótano', en: 'el sótano', bajar: 'Bajar al sótano', tope: 3 },
  { id: 'piso', nombre: 'Un piso en el octavo', a: 'al piso', en: 'el piso', bajar: 'Subir al piso', tope: 4, mejoras: 14, pide: { llaves: 3, manta: 2, dinero: 2, cinta: 2 }, anuncio: 'Octavo sin ascensor. Dos ventanas a la calle, radiador y un balcón desde el que se ve medio Lyulin' },
  { id: 'atico', nombre: 'El ático', a: 'al ático', en: 'el ático', bajar: 'Subir al ático', tope: 5, mejoras: 26, pide: { llaves: 4, dinero: 3, tablones: 3, cuadro: 1 }, anuncio: 'La última planta del bloque más alto. Una pared entera de cristal y Vitosha al fondo' },
  { id: 'mansion', nombre: 'La casa de Boyana', a: 'a la casa de Boyana', en: 'la casa', bajar: 'Ir a la casa', tope: 6, mejoras: 38, pide: { llaves: 5, dinero: 5, icono: 1, cuadro: 1, jarron: 1 }, anuncio: 'En la ladera de Vitosha. Chimenea, araña y una terraza con Sofía entera abajo' },
];
export const casa = (h) => CASAS[h.fase || 0], tope = (h) => casa(h).tope;
/** Mejoras hechas, entre todas. */
export const total = (h) => Object.values(h.nivel).reduce((s, n) => s + n, 0);
/** Lo que pide la casa siguiente: [{ id, n, hay }]. */
export const pideCasa = (h) => Object.entries(CASAS[(h.fase || 0) + 1]?.pide || {}).map(([id, n]) => ({ id, n, hay: Math.min(n, h.cosas[id] || 0) }));
/** Por qué no te puedes mudar aún, o '' si puedes. */
export function noCasa(h) {
  const c = CASAS[(h.fase || 0) + 1]; if (!c) return 'No hay nada mejor'; const m = c.mejoras - total(h); if (m > 0) return m === 1 ? 'Falta una mejora más aquí' : `Faltan ${m} mejoras más aquí`;
  const f = pideCasa(h).filter((x) => x.hay < x.n).length; return f ? (f === 1 ? 'Te falta una cosa' : `Te faltan ${f} cosas`) : '';
}
export function muda(h) { if (noCasa(h)) return false; for (const { id, n } of pideCasa(h)) { h.cosas[id] -= n; if (!h.cosas[id]) delete h.cosas[id]; } h.fase = (h.fase || 0) + 1; return true; }
const euro = (n) => `${n / 100} €`, casillas = ([w, h]) => `${w * h} casillas`, SIN = { caja: [2, 2], trineo: [3, 2] };
/** Lo que da un nivel, en palabras. */
export function ayuda(id, n) {
  const d = MODULOS[id].niveles[n - 1]?.da; if (id === 'luz') return n ? `Lo demás puede llegar al nivel ${n}` : 'Sin ella no se puede montar nada más';
  if (id === 'caja') return `${casillas(d?.caja || SIN.caja)} a salvo`; if (id === 'trineo') return `Caben ${casillas(d?.trineo || SIN.trineo)} en cada viaje`; if (!d) return 'Todavía nada';
  if (d.vida) return `${Math.round(d.vida * 100 - 100)} % más de vida`; if (d.fuelle) return `Tardas un ${Math.round(d.fuelle * 100 - 100)} % más en cansarte`; if (d.dinero) return `Empiezas con ${euro(d.dinero)}`;
  if (d.escucha) return `Un soldado menos en ${d.escucha === 1 ? 'la primera ronda' : `las ${['dos', 'tres', 'cuatro', 'cinco', 'seis'][d.escucha - 2]} primeras rondas`}${d.escucha > 4 ? ', y ningún francotirador en las dos primeras' : d.escucha > 2 ? ', y ningún francotirador en la primera' : ''}`;
  const l = { ferula: ['una férula'], analgesico: ['unos analgésicos'], botiquin: ['otro botiquín', 'otros dos botiquines'], cargador: ['otro cargador de Glock', 'otros dos cargadores de Glock'], municion: ['una caja de balas'], torniquete: ['un torniquete'], venda: ['otra venda', 'otras dos vendas'] }, q = [...new Set(d.lleva)].map((x) => l[x][d.lleva.filter((y) => y === x).length - 1]); for (const m of [d.mejora || []].flat()) q.push({ corredera: 'el cañón de la pistola a medida', pozo: 'el pozo de cargador', agarre: 'la empuñadura de competición' }[m]); return `Empiezas con ${q.length > 1 ? `${q.slice(0, -1).join(', ')} y ${q.at(-1)}` : q[0]}`;
}

export const vacio = () => ({ fase: 0, nivel: {}, cosas: {}, caja: [] });
/** Lo que venga del navegador, comprobado pieza a pieza. */
export function lee(v) {
  const h = vacio(); if (!v || typeof v !== 'object') return h; const n = (x, t) => (Number.isFinite(x) ? Math.max(0, Math.min(t, Math.floor(x))) : 0);
  h.fase = n(v.fase, CASAS.length - 1); for (const id in MODULOS) { const k = n(v.nivel?.[id], tope(h)); if (k) h.nivel[id] = k; } for (const id in OBJETOS) { const k = n(v.cosas?.[id], 999); if (k) h.cosas[id] = k; }
  if (Array.isArray(v.caja)) h.caja = v.caja.filter((id) => typeof id === 'string' && Object.hasOwn(OBJETOS, id)).slice(0, 24); return h;
}
export const nivel = (h, id) => h.nivel[id] || 0;
/** Lo que pide el nivel que toca: [{ id, n, hay }]; vacío si ya está al máximo. */
export const pide = (h, id) => Object.entries(MODULOS[id].niveles[nivel(h, id)]?.pide || {}).map(([o, n]) => ({ id: o, n, hay: Math.min(n, h.cosas[o] || 0) }));
/** Por qué no se puede montar el nivel que toca, o '' si se puede. */
export function no(h, id) {
  const n = nivel(h, id); if (n >= TOPE) return 'Ya no se puede mejorar más'; if (n >= tope(h)) return 'Aquí ya no cabe nada mejor'; if (id !== 'luz' && nivel(h, 'luz') <= n) return n ? `Primero sube la luz al nivel ${n + 1}` : 'Primero pon luz';
  const f = pide(h, id).filter((x) => x.hay < x.n).length; return f ? (f === 1 ? 'Te falta una cosa' : `Te faltan ${f} cosas`) : '';
}
/** Monta el nivel que toca y gasta lo que pide. */
export function monta(h, id) { if (no(h, id)) return false; for (const { id: o, n } of pide(h, id)) { h.cosas[o] -= n; if (!h.cosas[o]) delete h.cosas[o]; } h.nivel[id] = nivel(h, id) + 1; return true; }
const cuenta = (h, l) => { const q = {}; for (const [id, de] of l) for (const [o, n] of Object.entries(de)) q[o] = (q[o] || 0) + n; for (const o in q) if ((q[o] -= h.cosas[o] || 0) <= 0) delete q[o]; return q; };
/** Lo que falta para subir todo un nivel: { tornillos: 4… }. Es lo que no se vende solo al extraer. */
export const falta = (h) => cuenta(h, [...Object.keys(MODULOS).map((id) => [id, (nivel(h, id) < tope(h) && MODULOS[id].niveles[nivel(h, id)]?.pide) || {}]), ['casa', CASAS[(h.fase || 0) + 1]?.pide || {}]]);
/** Lo que falta para tenerlo todo. Lo que no esté aquí no vale la pena mandarlo. */
export const faltaTodo = (h) => cuenta(h, Object.keys(MODULOS).flatMap((id) => MODULOS[id].niveles.slice(nivel(h, id)).map((n) => [id, n.pide])).concat(CASAS.slice((h.fase || 0) + 1).map((c) => ['casa', c.pide])));
/** Lo mismo, para los niveles de más adelante. */
export const quienLuego = (h, o) => Object.keys(MODULOS).filter((id) => MODULOS[id].niveles.slice(nivel(h, id) + 1).some((n) => n.pide[o])).map((id) => MODULOS[id].nombre);
/** Para qué hace falta un objeto ahora: los nombres de lo que lo pide. */
export const quien = (h, o) => [...Object.keys(MODULOS).filter((id) => nivel(h, id) < tope(h) && MODULOS[id].niveles[nivel(h, id)]?.pide[o]).map((id) => MODULOS[id].nombre), ...(CASAS[(h.fase || 0) + 1]?.pide[o] ? ['Mudanza'] : [])];
/** Por qué una cosa no puede ir al sótano, o '' si puede. Lo que te dan al empezar no cuenta: si no, bastaría con empezar muchas veces. */
export function rechaza(h, o, ya = []) {
  const d = OBJETOS[o.id]; if (o.propio) return 'Es lo que llevas siempre. Solo se manda lo que encuentres'; const k = faltaTodo(h)[o.id] || 0; if (!k) return `En ${casa(h).en} no hace falta`;
  if (d.carga && o.carga < d.carga) return 'Está empezado'; if (d.para && o.balas < d.balas) return 'Está empezada'; return ya.filter((x) => x !== o && x.id === o.id).length >= k ? 'Con las que van ya hay bastantes' : '';
}
/** Llegan cosas. Devuelve { entran: {id: n}, no: n }. */
export function llega(h, lista) { const r = { entran: {}, no: 0 }; for (const o of lista) { if (rechaza(h, o)) { r.no++; continue; } h.cosas[o.id] = (h.cosas[o.id] || 0) + 1; r.entran[o.id] = (r.entran[o.id] || 0) + 1; } return r; }
/** «2 cajas de tornillos» no sale de un nombre suelto: se dice «Caja de tornillos (2)». */
export const lista = (q) => { const l = Object.entries(q).map(([id, n]) => OBJETOS[id].nombre.toLowerCase() + (n > 1 ? ` (${n})` : '')); return l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0] || ''; };

/** Todo lo que te da el sótano al empezar una partida. */
export function efectos(h) {
  const e = { vida: 1, fuelle: 1, dinero: 0, escucha: 0, caja: SIN.caja, trineo: SIN.trineo, lleva: [], mejora: [] };
  for (const id in MODULOS) { const d = MODULOS[id].niveles[nivel(h, id) - 1]?.da; if (!d) continue; for (const k in d) if (k === 'lleva') e.lleva.push(...d.lleva); else if (k === 'mejora') e.mejora.push(...[d.mejora].flat()); else e[k] = d[k]; } return e;
}
/** Lo de más con lo que empiezas. Va marcado como tuyo: no se puede mandar de vuelta. */
export function equipa(inv, e) { for (const id of e.lleva) { const o = nuevo(id); o.propio = o.visto = true; inv.almacena(o); } }
/** Lo que quita la radio en la ronda `r`. */
export const oido = (e, r) => (r <= e.escucha ? { menos: 1, ...((e.escucha > 2 && r === 1) || (e.escucha > 4 && r === 2) ? { tiradores: -1 } : {}) } : null);
