// Todo lo que se puede encontrar. t = casillas [ancho, alto], `peso` en kg, `valor` en céntimos de euro, `clase` = en qué hueco del equipo va.
export const OBJETOS = {
  cargador: { nombre: 'Cargador de Glock, 9×19', t: [1, 1], peso: 0.28, valor: 3200, cap: 17 },
  cargadorS: { nombre: 'Cargador de servicio, 9×19', t: [1, 1], peso: 0.24, valor: 2600, cap: 8 },
  cargadorM4: { nombre: 'Cargador de M4, 5,56×45', t: [1, 2], peso: 0.48, valor: 6400, cap: 30 },
  cargadorAK: { nombre: 'Cargador de AK-74, 5,45×39', t: [1, 2], peso: 0.55, valor: 5200, cap: 30 },
  cargadorMP5: { nombre: 'Cargador de MP5, 9×19', t: [1, 2], peso: 0.5, valor: 4800, cap: 30 },
  tubo12: { nombre: 'Tubo de la MR-133', t: [1, 1], peso: 0, valor: 0, cap: 6, fijo: true }, // va dentro del arma: nunca suelto
  municion: { nombre: 'Balas de 9×19', t: [1, 1], peso: 0.24, valor: 4100, para: ['cargador', 'cargadorS', 'cargadorMP5'], balas: 20, tope: 60 },
  municion545: { nombre: 'Balas de 5,45×39', t: [1, 1], peso: 0.32, valor: 6100, para: ['cargadorAK'], balas: 30, tope: 60 },
  municion12: { nombre: 'Cartuchos del 12, postas', t: [1, 1], peso: 0.5, valor: 5600, para: ['tubo12'], balas: 10, tope: 20 },
  municion556: { nombre: 'Balas de 5,56×45', t: [1, 1], peso: 0.36, valor: 7200, para: ['cargadorM4'], balas: 30, tope: 60 },
  venda: { nombre: 'Venda', t: [1, 1], peso: 0.05, valor: 1500, cura: 'leve', tiempo: 6.53, ayuda: 'Corta una hemorragia leve' },
  torniquete: { nombre: 'Torniquete', t: [1, 1], peso: 0.1, valor: 5200, cura: 'grave', tiempo: 6.83, ayuda: 'Corta una hemorragia grave' },
  ferula: { nombre: 'Férula de aluminio', t: [1, 1], peso: 0.2, valor: 6800, cura: 'fractura', tiempo: 5, ayuda: 'Arregla una fractura' },
  botiquin: { nombre: 'Botiquín de coche', t: [2, 1], peso: 0.6, valor: 14500, cura: 'vida', carga: 120, tiempo: 6.99, ayuda: 'Recupera vida y corta hemorragias leves' },
  analgesico: { nombre: 'Analgésicos', t: [1, 1], peso: 0.03, valor: 4900, cura: 'dolor', tiempo: 3.08, ayuda: 'Dos minutos sin cojear ni temblar' },
  conservas: { nombre: 'Lata de carne', t: [1, 1], peso: 0.4, valor: 2800 },
  sal: { nombre: 'Paquete de sal', t: [1, 1], peso: 0.5, valor: 1100 },
  te: { nombre: 'Té de montaña', t: [1, 1], peso: 0.2, valor: 3700 },
  bateria: { nombre: 'Batería de coche', t: [3, 2], peso: 9.5, valor: 19000 },
  cable: { nombre: 'Rollo de cable de cobre', t: [2, 2], peso: 1.8, valor: 10800 },
  bujia: { nombre: 'Bujía', t: [1, 1], peso: 0.15, valor: 4900 },
  grafica: { nombre: 'Tarjeta gráfica', t: [2, 1], peso: 0.9, valor: 72500 },
  reloj: { nombre: 'Reloj de pulsera antiguo', t: [1, 1], peso: 0.08, valor: 23000 },
  icono: { nombre: 'Ángel de latón', t: [1, 2], peso: 0.35, valor: 31000 },
  disco: { nombre: 'Disco duro', t: [1, 1], peso: 0.4, valor: 13500 },
  llaves: { nombre: 'Manojo de llaves de portal', t: [1, 1], peso: 0.1, valor: 9300 },
  dinero: { nombre: 'Fajo de billetes', t: [1, 1], peso: 0.02, valor: 6000 },
  // para el sótano (reformas.js)
  tornillos: { nombre: 'Caja de tornillos', t: [1, 1], peso: 0.4, valor: 2400 },
  cinta: { nombre: 'Cinta aislante', t: [1, 1], peso: 0.1, valor: 1900 },
  bombilla: { nombre: 'Bombilla', t: [1, 1], peso: 0.05, valor: 2100 },
  codo: { nombre: 'Empalme de tubería', t: [1, 1], peso: 0.7, valor: 3600 },
  alicates: { nombre: 'Alicates', t: [1, 1], peso: 0.25, valor: 3300 },
  llave: { nombre: 'Llave inglesa', t: [2, 1], peso: 0.6, valor: 4800 },
  soplete: { nombre: 'Soplete', t: [1, 2], peso: 1.1, valor: 7800 },
  bidon: { nombre: 'Bidón de gasolina', t: [2, 3], peso: 5.5, valor: 13500 },
  tablones: { nombre: 'Haz de tablones', t: [3, 1], peso: 2.2, valor: 3000 },
  manta: { nombre: 'Manta de lana', t: [2, 2], peso: 1.4, valor: 5200 },
  casete: { nombre: 'Reproductor de casetes', t: [1, 1], peso: 0.3, valor: 5600 },
  rakia: { nombre: 'Botella de rakia', t: [1, 2], peso: 0.9, valor: 4600 },
  // lo que solo vale en una casa buena
  jarron: { nombre: 'Jarrón de porcelana', t: [1, 2], peso: 1.1, valor: 24000 },
  candelabro: { nombre: 'Candelabro de latón', t: [1, 2], peso: 0.6, valor: 19000 },
  cuadro: { nombre: 'Cuadro con marco dorado', t: [2, 2], peso: 1.6, valor: 36000 },
  repisa: { nombre: 'Reloj de repisa', t: [2, 1], peso: 1.2, valor: 28000 },
  // armas y equipo
  m4a4: { nombre: 'M4A4', t: [5, 2], peso: 3.6, valor: 430000, clase: 'fusil', mag: 'cargadorM4', auto: true },
  ak74: { nombre: 'AK-74M', t: [5, 2], peso: 3.4, valor: 280000, clase: 'fusil', mag: 'cargadorAK', auto: true },
  mp5: { nombre: 'MP5', t: [4, 2], peso: 2.9, valor: 150000, clase: 'fusil', mag: 'cargadorMP5', auto: true },
  mr133: { nombre: 'Escopeta MR-133', t: [5, 1], peso: 3.3, valor: 57000, clase: 'fusil', mag: 'tubo12' },
  polimero: { nombre: 'Glock 17', t: [2, 1], peso: 0.7, valor: 31000, clase: 'pistola', mag: 'cargador' },
  servicio: { nombre: 'Pistola de servicio', t: [2, 1], peso: 0.8, valor: 24000, clase: 'pistola', mag: 'cargadorS' },
  cuchillo: { nombre: 'Bayoneta M9', t: [2, 1], peso: 0.4, valor: 17500, clase: 'cuchillo' },
  casco: { nombre: 'Casco K6-3', t: [2, 2], peso: 3.6, valor: 54000, clase: 'casco', cubre: ['cabeza'], pasa: 0.45, ayuda: 'Para algo más de la mitad del daño en la cabeza' },
  blindaje: { nombre: 'Portaplacas', t: [3, 3], peso: 7.2, valor: 87000, clase: 'blindaje', cubre: ['torax', 'abdomen'], pasa: 0.5, ayuda: 'Para la mitad del daño en el tórax y el abdomen' },
  auriculares: { nombre: 'Auriculares activos', t: [2, 2], peso: 0.35, valor: 42000, clase: 'auriculares', ayuda: 'Quitan el viento y amortiguan los disparos. Los pasos, la respiración y los cargadores se oyen más y desde más lejos' },
  gafas: { nombre: 'Visor nocturno de cuatro tubos', t: [2, 1], peso: 0.8, valor: 210000, clase: 'gafas' },
};
/** Balas que caben en un cargador de este tipo. */
export const capacidad = (id) => OBJETOS[id].cap || 0;
export const esCargador = (o) => capacidad(o.id) > 0;

/** Las armas largas, de menos a más, y la primera ronda en la que puede salir cada una: en la tienda, por el barrio, y con ella sus cargadores y sus balas. */
export const ESCALA = { mr133: 2, mp5: 3, ak74: 5, m4a4: 7 };
export const ARMAS = Object.keys(ESCALA);
/** 0 = solo pistola; 1 = escopeta… 4 = M4. */
export const grado = (id) => ARMAS.indexOf(id) + 1;
/** Desde qué ronda se ve un objeto. Lo que no es de un arma larga, desde la primera. */
export const desde = (id) => { if (ESCALA[id]) return ESCALA[id]; const l = ARMAS.filter((a) => { const m = OBJETOS[a].mag; return m === id || (OBJETOS[id].para?.includes(m) && !OBJETOS[id].para.includes('cargador')); }); return l.length ? Math.min(...l.map((a) => ESCALA[a])) : 1; };

// Tablas de botín: [objeto, peso de aparición]
export const TABLAS = {
  militar: { min: 2, max: 4, de: [['cargador', 2], ['cargadorS', 1], ['cargadorM4', 4], ['municion', 4], ['municion556', 6], ['ferula', 2], ['torniquete', 3], ['cable', 2], ['polimero', 0.6], ['servicio', 0.6], ['cuchillo', 1.2], ['auriculares', 0.9], ['casco', 0.5], ['blindaje', 0.4], ['gafas', 0.25], ['mr133', 0.22], ['mp5', 0.2], ['ak74', 0.16], ['m4a4', 0.12], ['cargadorAK', 2], ['cargadorMP5', 1.5], ['municion545', 3], ['municion12', 3], ['bidon', 0.8], ['cinta', 1], ['soplete', 0.5]] },
  alijo: { min: 3, max: 4, de: [['grafica', 1.2], ['reloj', 2], ['icono', 2], ['cuadro', 1.2], ['repisa', 1.2], ['jarron', 1.2], ['candelabro', 1.2], ['disco', 2.4], ['botiquin', 2.4], ['auriculares', 1.2], ['casco', 1], ['blindaje', 0.8], ['gafas', 0.35], ['soplete', 1.6], ['bidon', 1.4], ['bateria', 1], ['dinero', 3], ['cuchillo', 1], ['mr133', 0.8], ['mp5', 0.8], ['ak74', 0.7], ['m4a4', 0.5]] },
  medico: { min: 2, max: 3, de: [['venda', 6], ['torniquete', 4], ['ferula', 3], ['botiquin', 3], ['analgesico', 4]] },
  tienda: { min: 1, max: 3, de: [['conservas', 6], ['sal', 5], ['te', 4], ['dinero', 2], ['analgesico', 1], ['rakia', 2], ['bombilla', 1.5], ['cinta', 1.5]] },
  garaje: { min: 1, max: 3, de: [['bujia', 5], ['cable', 4], ['bateria', 3], ['llaves', 2], ['disco', 1], ['grafica', 0.6], ['tornillos', 4], ['llave', 2.5], ['alicates', 2.5], ['cinta', 2], ['soplete', 1.6], ['bidon', 1.6], ['codo', 1.5], ['tablones', 1.5]] },
  maleta: { min: 1, max: 3, de: [['reloj', 2], ['icono', 1.5], ['disco', 3], ['dinero', 5], ['llaves', 3], ['te', 3], ['grafica', 0.5], ['casete', 2], ['manta', 2], ['jarron', 0.7], ['candelabro', 0.8], ['cuadro', 0.6], ['repisa', 0.6]] },
  maletero: { nada: 0.18, min: 1, max: 3, de: [['bujia', 4], ['cable', 3], ['bateria', 3], ['venda', 2], ['botiquin', 0.8], ['conservas', 2], ['llaves', 1], ['dinero', 1], ['te', 1], ['disco', 0.5], ['municion', 0.6], ['cuchillo', 0.3], ['manta', 2], ['cinta', 2], ['llave', 1.5], ['alicates', 1.2], ['bidon', 1.2], ['tornillos', 1.2]] },
  furgon: { nada: 0.1, min: 2, max: 4, de: [['conservas', 5], ['sal', 3], ['te', 3], ['cable', 3], ['bateria', 2], ['analgesico', 1], ['disco', 1], ['grafica', 0.5], ['tablones', 2.5], ['tornillos', 2], ['manta', 2], ['bidon', 0.8], ['soplete', 0.8]] },
  buzon: { nada: 0.45, min: 1, max: 2, de: [['dinero', 4], ['llaves', 3], ['disco', 1], ['analgesico', 0.8], ['reloj', 0.3]] },
  trastero: { nada: 0.25, min: 1, max: 2, de: [['conservas', 4], ['sal', 2], ['te', 2], ['cable', 2], ['bujia', 1], ['llaves', 1], ['disco', 1], ['venda', 1], ['reloj', 0.4], ['icono', 0.4], ['tablones', 2.5], ['tornillos', 2], ['codo', 2.5], ['bombilla', 2], ['manta', 1.5], ['rakia', 1.5], ['alicates', 1], ['casete', 0.8], ['soplete', 0.6], ['cuadro', 0.5], ['candelabro', 0.5], ['jarron', 0.4]] },
  mueble: { nada: 0.2, min: 1, max: 3, de: [['dinero', 3], ['analgesico', 3], ['llaves', 2], ['te', 2], ['reloj', 1.5], ['icono', 1.2], ['venda', 1], ['disco', 1], ['bombilla', 2], ['manta', 2], ['casete', 1.2], ['rakia', 1.2], ['jarron', 0.6], ['candelabro', 0.7], ['cuadro', 0.4], ['repisa', 0.6]] },
  nevera: { nada: 0.25, min: 1, max: 2, de: [['conservas', 6], ['sal', 2], ['te', 1], ['analgesico', 1], ['rakia', 1.6]] },
  electrico: { nada: 0.35, min: 1, max: 1, de: [['cable', 6], ['bateria', 1.2], ['bujia', 0.5], ['grafica', 0.2], ['cinta', 3], ['bombilla', 3], ['alicates', 1.5]] },
  basura: { nada: 0.5, min: 1, max: 2, de: [['conservas', 3], ['cable', 1.5], ['te', 1], ['sal', 1], ['venda', 1], ['disco', 0.6], ['llaves', 0.6], ['dinero', 0.5], ['codo', 1.6], ['tablones', 1.5], ['cinta', 0.8]] },
  petate: { min: 1, max: 3, de: [['venda', 3], ['conservas', 3], ['municion', 2], ['municion556', 1.4], ['municion545', 1], ['municion12', 1], ['torniquete', 1.5], ['cuchillo', 1], ['cargador', 1], ['gafas', 0.3], ['casco', 0.2], ['manta', 1.8], ['rakia', 1]] },
  cadaver: { min: 1, max: 3, de: [['municion', 3], ['municion556', 3], ['venda', 4], ['conservas', 3], ['dinero', 4], ['reloj', 0.7], ['llaves', 1], ['torniquete', 1], ['cuchillo', 0.8], ['rakia', 0.6], ['casete', 0.5]] },
};

/** La caja de balas que sirve para un cargador (o el tubo de la escopeta). */
export const municionDe = (mag) => Object.keys(OBJETOS).find((id) => OBJETOS[id].para?.includes(mag));
/** Lo que llevan encima los soldados: parte es de lo que usas tú, para que registrar un cuerpo sirva de algo. main.js lo cambia con tu arma. */
export const CARTUCHERA = { fusil: null, pistola: 'cargador', ronda: 1 };
const toca = (id) => desde(id) <= CARTUCHERA.ronda || id === CARTUCHERA.fusil || !!OBJETOS[id].para?.includes(CARTUCHERA.fusil); // lo de tu arma sale siempre, aunque te la hayas ganado antes de tiempo
export function cartuchos() {
  const p = Math.random(), id = p < 0.5 ? CARTUCHERA.fusil || CARTUCHERA.pistola : p < 0.78 ? CARTUCHERA.pistola : ((l) => l[Math.floor(Math.random() * l.length)])(['cargador', ...ARMAS.map((a) => OBJETOS[a].mag)].filter(toca)), fijo = OBJETOS[id].fijo, o = nuevo(fijo ? municionDe(id) : id);
  o.balas = Math.max(2, Math.round((fijo ? 10 : OBJETOS[id].cap) * (0.2 + Math.random() * 0.8))); return o;
}

/** Un arma lleva dentro su estado: cargador puesto, recámara y selector. */
export const nuevo = (id) => {
  const d = OBJETOS[id], o = { id };
  if (d.cap) o.balas = d.cap; if (d.balas) o.balas = d.balas; if (d.carga) o.carga = d.carga;
  if (d.mag) o.estado = { cargador: nuevo(d.mag), recamara: true, auto: !!d.auto };
  return o;
};

/** Lo que hay en un sitio. `mas` = objetos de más (los barrios que guardan mercancía). */
/** Uno de una lista de [objeto, peso]. `de(id)` = cuánto más o menos sale ahora (reparto.js). */
export function elige(l, de = () => 1) { const p = l.map(([id, w]) => w * de(id)), t = p.reduce((s, w) => s + w, 0); if (!t) return null; let r = Math.random() * t; for (let i = 0; i < l.length; i++) if ((r -= p[i]) <= 0) return l[i][0]; return l.at(-1)[0]; }
export const sirve = (id) => toca(id);
export function sortear(tabla, mas = 0, de = undefined) {
  const T = TABLAS[tabla], t = { ...T, min: T.min + mas, max: T.max + mas, de: T.de.filter((x) => toca(x[0])) }; mas = 0; if (Math.random() < (t.nada || 0)) return []; const n = t.min + Math.floor(Math.random() * (t.max - t.min + 1));
  return Array.from({ length: n }, () => {
    const o = nuevo(elige(t.de, de)), c = o.estado?.cargador || o;
    if (esCargador(c)) c.balas = Math.ceil(capacidad(c.id) * (0.3 + Math.random() * 0.7));
    return o;
  });
}

const parte = (o) => (OBJETOS[o.id].para ? o.balas / OBJETOS[o.id].balas : 1); // una caja a medias vale y pesa la mitad
export const valor = (lista) => lista.reduce((s, o) => s + OBJETOS[o.id].valor * parte(o), 0);
export const peso = (lista) => lista.reduce((s, o) => s + OBJETOS[o.id].peso * parte(o), 0);
export const euros = (n) => Math.round(n / 100).toLocaleString('es-ES') + ' €';
