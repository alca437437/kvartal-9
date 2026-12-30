// El botín de cada incursión. Los muebles y el barrio son los que son; lo que hay en ellos cambia cada vez: qué zona ha quedado sin saquear, qué han vaciado ya otros, dónde hay un alijo,
// qué se ha dejado alguien encima de una mesa y qué se le ha caído a quien salió corriendo. Los objetos a la vista son los mismos modelos del suelo (sueltos.js), apoyados de verdad (apoyos.js).
import * as THREE from 'three';
import { Apoyos } from './apoyos.js';
import { OBJETOS, TABLAS, CARTUCHERA, nuevo, sortear, elige, sirve, municionDe } from './objetos.js';
import { encajona } from './inventario.js';

const V = THREE.Vector3;
/** En qué muebles se deja algo a la vista, y qué clase de sitio es cada uno. */
export const MUEBLES = {
  CoffeeTable_01: 'salon', vintage_cabinet_01: 'salon', wooden_bookshelf_worn: 'salon', sofa_02: 'salon', sofa_03: 'salon', painted_wooden_chair_01: 'salon', mesilla: 'dormitorio', old_bed_frame: 'dormitorio', painted_wooden_cabinet: 'cocina', nevera: 'cocina', nevera_ussr: 'cocina', alacena: 'cocina', electric_stove: 'cocina',
  mesa_of: 'oficina', estanteria: 'oficina', mesa_metal: 'consulta', armario_m: 'consulta', cama_a: 'consulta', cama_b: 'consulta', camilla: 'consulta', barra: 'bar', mueble_bar: 'bar', barril: 'bar', steel_frame_shelves_01: 'almacen', palet: 'almacen', taquilla: 'almacen', taburete: 'almacen', taburete_b: 'almacen', lavadora: 'almacen', barrel_03: 'almacen', ladrillos: 'almacen',
  banco: 'banco', banco_so: 'banco', painted_wooden_bench: 'banco', buzones_v: 'portal', buzones: 'portal',
};
/** Qué se deja a la vista en cada clase de sitio: [objeto, peso]. */
export const VISTA = {
  salon: [['te', 4], ['casete', 2.5], ['dinero', 2], ['rakia', 2.5], ['llaves', 2], ['analgesico', 2], ['reloj', 0.7], ['icono', 0.9], ['disco', 0.6], ['bombilla', 1.2], ['cinta', 1], ['jarron', 0.9], ['candelabro', 1], ['repisa', 0.8]],
  dormitorio: [['analgesico', 4], ['manta', 3], ['llaves', 2], ['reloj', 1.4], ['dinero', 1.6], ['bombilla', 1.5], ['casete', 1.5], ['icono', 0.8], ['cargador', 0.6]],
  cocina: [['conservas', 5], ['sal', 4], ['te', 4], ['rakia', 2], ['bombilla', 1], ['analgesico', 1], ['cuchillo', 0.25]],
  oficina: [['disco', 2], ['llaves', 3], ['te', 2.5], ['dinero', 1.5], ['cinta', 2], ['grafica', 0.35], ['casete', 1], ['bombilla', 1]],
  consulta: [['venda', 6], ['torniquete', 3], ['ferula', 2], ['analgesico', 4], ['botiquin', 1.2], ['rakia', 0.4]],
  bar: [['rakia', 6], ['te', 2], ['sal', 2], ['conservas', 2], ['dinero', 2], ['casete', 0.8], ['llaves', 0.8]],
  almacen: [['tornillos', 4], ['cinta', 3], ['bombilla', 2], ['alicates', 2], ['llave', 2], ['codo', 2.5], ['cable', 1.6], ['bujia', 2], ['soplete', 1], ['conservas', 1.5], ['bateria', 0.5]],
  banco: [['te', 2], ['rakia', 2.5], ['llaves', 2], ['dinero', 1.2], ['conservas', 2], ['manta', 1], ['casete', 0.6], ['venda', 1]],
  portal: [['llaves', 4], ['dinero', 1.5], ['bombilla', 2], ['cinta', 1.5], ['analgesico', 0.8]],
};
/** Lo que se le cayó a alguien: junto a qué clase de bulto aparece, y qué. */
const ESCENAS = [
  { junto: ['tienda', 'furgon', 'nevera', 'basura'], cae: ['conservas', 'conservas', 'te', 'sal', 'rakia'], n: [2, 4] }, { junto: ['medico', 'petate', 'cadaver'], cae: ['venda', 'venda', 'analgesico', 'torniquete', 'ferula'], n: [2, 3] },
  { junto: ['garaje', 'electrico', 'trastero', 'furgon'], cae: ['tornillos', 'llave', 'cinta', 'alicates', 'bujia', 'codo', 'cable'], n: [2, 4] }, { junto: ['maleta', 'mueble'], cae: ['manta', 'casete', 'dinero', 'llaves', 'reloj', 'te'], n: [2, 3] }, { junto: ['militar', 'petate'], cae: ['balas', 'cargadorPropio', 'venda', 'conservas'], n: [2, 3] },
];
const FUERA = new Set(['almacen', 'banco']);
/** Lo que se tiene de pie si hay sitio: botellas, latas, botes y paquetes. */
export const DE_PIE = new Set(['conservas', 'rakia', 'te', 'sal', 'analgesico', 'soplete', 'casete', 'icono', 'tornillos', 'jarron', 'candelabro', 'repisa']);
const az = (a, b) => a + Math.random() * (b - a), tira = (l) => l[Math.floor(Math.random() * l.length)], mezcla = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };

/** Lo que pesa cada cosa esta vez: más lo que te hace falta (sin pasarse: nunca llega al doble) y menos lo que ya ha salido, para que no toque tres veces lo mismo. */
function pesos({ inv, falta }) {
  const llevo = {}; for (const o of inv.todo) llevo[o.id] = (llevo[o.id] || 0) + 1; const curas = ['venda', 'torniquete', 'ferula', 'botiquin', 'analgesico'], van = {};
  return { van, de: (id) => { let k = 1; if (falta[id]) k *= 1.45; if (curas.includes(id)) k *= (llevo[id] || 0) >= 3 ? 0.6 : llevo[id] ? 1 : 1.35; if (OBJETOS[id].para?.includes(CARTUCHERA.fusil) || id === CARTUCHERA.fusil) k *= 1.3; return k / (1 + 0.22 * Math.max(0, (van[id] || 0) - 2)); }, sale: (id) => { van[id] = (van[id] || 0) + 1; } };
}
/** Un sitio desde el que una persona de pie lo ve y lo alcanza. */
function aMano(mundo, p, libre) {
  const d = new V(), ojo = new V(); for (let i = 0; i < 8; i++) { const g = (i / 8) * 6.2832; ojo.set(p.x + Math.cos(g) * 0.95, 0, p.z + Math.sin(g) * 0.95); const s = mundo.suelo(ojo.x, ojo.z, p.y + 0.1); if (p.y - s > 1.85 || p.y - s < -0.05) continue; ojo.y = s + 1.55; if (!libre(ojo.x, s, ojo.z)) continue; d.subVectors(p, ojo); const l = d.length(), h = mundo.rayo(ojo, d.divideScalar(l), l); if (!h || h.t > l - 0.1 || contiene(h.caja, p)) return true; } return false;
}
/** El punto está dentro de esa caja: el propio mueble donde se apoya. */
export const contiene = (c, p, m = 0.06) => { if (!c) return false; const x = p.x - c.x, z = p.z - c.z; return p.y > c.y0 - m && p.y < c.y1 + m && Math.abs(x * c.c - z * c.s) < c.hx + m && Math.abs(x * c.s + z * c.c) < c.hz + m; };
const cabeDePie = (mundo) => (x, s, z) => { for (const q of mundo.cerca(x, z)) { if (q.y1 < s + 0.3 || q.y0 > s + 1.6) continue; const dx = x - q.x, dz = z - q.z; if (Math.abs(dx * q.c - dz * q.s) < q.hx + 0.12 && Math.abs(dx * q.s + dz * q.c) < q.hz + 0.12) return false; } return true; };

/** Llena el barrio. Devuelve { alijo, sueltos, rica }: dónde está el alijo (para contarlo al entrar) y cuánto ha quedado a la vista. */
export function reparte({ mapa, inv, sueltos, ronda, mas = 0, falta = {}, entra, sale }) {
  const P = pesos({ inv, falta }), botes = mapa.botes, r = { alijo: null, sueltos: 0, escenas: 0 }, largo = Math.hypot(sale.x - entra.x, sale.z - entra.z) || 1, mundo = mapa.mundo;
  // una zona que nadie ha tocado, y otra por la que ya ha pasado gente
  const foco = botes.length ? tira(botes).pos : new V(), otros = botes.filter((b) => b.pos.distanceTo(foco) > 60), pelada = otros.length ? tira(otros).pos : null; r.rica = foco;
  for (const b of botes) { const rica = b.pos.distanceTo(foco) < 26, visitado = !rica && Math.random() < (pelada && b.pos.distanceTo(pelada) < 32 ? 0.55 : 0.1); b.visitado = visitado; b.objetos = visitado ? [] : sortear(b.tabla, mas + (rica ? 1 : 0), P.de); for (const o of b.objetos) P.sale(o.id); b.alijo = false; }
  // el alijo: lejos de la entrada y nunca en la calle por la que se va derecho a la salida
  const lejos = botes.filter((b) => ['militar', 'trastero', 'mueble', 'garaje', 'maleta', 'petate', 'furgon', 'maletero', 'medico', 'tienda'].includes(b.tabla) && Math.hypot(b.pos.x - entra.x, b.pos.z - entra.z) > 45 && Math.hypot(b.pos.x - sale.x, b.pos.z - sale.z) > 18), unicos = lejos.filter((b) => lejos.filter((q) => q.nombre === b.nombre).length === 1), al = tira(unicos.length ? unicos : lejos);
  if (al) { al.alijo = true; al.objetos = sortear('alijo', ronda > 3 ? 1 : 0, P.de); if (CARTUCHERA.fusil) al.objetos.push(nuevo(municionDe(CARTUCHERA.fusil))); const k = ((al.pos.x - entra.x) * (sale.x - entra.x) + (al.pos.z - entra.z) * (sale.z - entra.z)) / largo ** 2; r.alijo = { b: al, donde: k < 0.36 ? 'no lejos de donde entras' : k > 0.66 ? 'cerca de la salida' : 'a medio camino' }; }
  for (const b of botes) encajona(b);
  // a la vista, encima de los muebles
  const A = (mapa.apoyos ??= new Apoyos(mapa.lotes, MUEBLES)), libre = cabeDePie(mundo), puestos = [], quiero = Math.round(32 + Math.min(12, ronda * 2) + mas * 5 + az(-4, 5)); let intentos = 0;
  const cola = mezcla([...A.l]).sort((a, b) => peso(b) - peso(a)); function peso(m) { m.dado ??= 0; return (m.dado = Math.random() + (foco.distanceTo(new V(m.q.x, m.q.y, m.q.z)) < 26 ? 0.35 : 0) - (FUERA.has(m.clase) ? 0.3 : 0)); }
  for (const m of cola) {
    if (r.sueltos >= quiero || ++intentos > 260) break; const cerca = puestos.filter((p) => Math.abs(p.y - m.q.y) < 2.2 && Math.hypot(p.x - m.q.x, p.z - m.q.z) < 4).length; if (cerca >= 2) continue;
    const id = elige(VISTA[m.clase].filter(([x]) => sirve(x)), P.de); if (!id) continue; const o = nuevo(id), M = sueltos.molde(id), pose = sueltos.postura(id, DE_PIE.has(id)), rr = Math.min(0.2, Math.hypot(pose.m.x, pose.m.z) * 0.92), h = pose.m.y * 2 + 0.01; if (!M || Math.max(pose.m.x, pose.m.z) > 0.26) continue;
    let bien = null; const l = A.de(m.q, rr, h); for (let i = 0; i < 6 && l.length; i++) { const s = tira(l), p = A.mundo(m.q, s); if (p.y - mundo.suelo(p.x, p.z, p.y + 0.02) < -0.03 || puestos.some((q) => q.distanceTo(p) < 0.32) || !A.libre(p, rr, h, m.q) || !aMano(mundo, p, libre)) continue; bien = p; break; }
    if (!bien) continue; if (o.balas && OBJETOS[id].cap) o.balas = Math.ceil(o.balas * az(0.3, 1)); o.visto = true; sueltos.coloca(o, bien, az(0, 6.283), DE_PIE.has(id)); puestos.push(bien); P.sale(id); r.sueltos++;
  }
  // y lo que se le cayó a alguien, junto a un bulto de lo mismo
  const suelo = mezcla(botes.filter((b) => b !== al && !b.coche)); const cuantas = 4 + Math.floor(Math.random() * 3), d = new V(), usados = [];
  for (const b of suelo) { if (r.escenas >= cuantas) break; const E = tira(ESCENAS.filter((q) => q.junto.includes(b.tabla))); if (!E || usados.some((u) => u.b.pos.distanceTo(b.pos) < 22) || usados.filter((u) => u.E === E).length > 1) continue; const y = mundo.suelo(b.pos.x, b.pos.z, b.pos.y - 0.02); if (b.pos.y - y > 0.75) continue; const base = Math.random() * 6.283, l = mezcla([...E.cae]); let n = 0; const hasta = Math.round(az(...E.n));
    for (let i = 0; i < 12 && n < hasta; i++) { const g = base + az(-0.9, 0.9), D = az(0.55, 1.15); d.set(Math.cos(g), 0, Math.sin(g)); const ojo = new V(b.pos.x, y + 0.75, b.pos.z), h = mundo.rayo(ojo, d, D + 0.25); if (h && !contiene(h.caja, b.pos, 0.2)) continue; const p = new V(b.pos.x + d.x * D, y + 0.35, b.pos.z + d.z * D); if ([[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([u, w]) => Math.abs(mundo.suelo(p.x + u, p.z + w, p.y) - y) > 0.12) || /* ni en un escalón */ !libre(p.x, y, p.z)) continue; let id = l[n % l.length]; if (id === 'balas') id = municionDe(CARTUCHERA.fusil || CARTUCHERA.pistola); if (id === 'cargadorPropio') id = CARTUCHERA.pistola; const o = nuevo(id); if (OBJETOS[id].cap) o.balas = Math.ceil(o.balas * az(0.2, 0.9)); o.visto = true; const x = sueltos.echa(o, p, new V(az(-0.4, 0.4), 0, az(-0.4, 0.4)), mundo, true); x.fijo = true; P.sale(id); n++; }
    if (n) { usados.push({ E, b }); r.escenas++; r.sueltos += n; } }
  return r;
}
