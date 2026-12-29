// El plano entre ronda y ronda. Un tramo son cuatro rondas: barrio, parada, barrio, parada… hasta un control militar por el que hay que pasar, y de ahí sale el tramo siguiente.
// Solo se puede ir a donde llega una calle desde donde estás, y se ve el tramo entero, para poder pensarlo. Con la misma semilla sale siempre el mismo plano.
// Quién lo pinta: plano.js. Qué se vende o se regala en cada sitio: surteSitio en partida.js.
import { azar } from './taller.js';
import { traza } from './traza.js';
import { escoge, huella, nombre } from './variedad.js';
import { OBJETOS, nuevo, euros } from './objetos.js';
import { cura, mejores, tienes, MEJORAS } from './partida.js';
import { ZONAS } from './salud.js';

export const RONDAS = 3; // rondas nuevas en cada tramo; la última es el control militar
/** Clases de barrio. `escuadras`, `casa` y `tiradores` = soldados de más; `paga` = por lo que se multiplica la ronda; `premio` = al salir escoges algo; `noche` = cómo está el tiempo y la luz; `ve` y `oye` = lo que ven y oyen los soldados. */
export const BARRIOS = {
  normal: { nombre: 'Barrio', ayuda: 'Los soldados de siempre' },
  vigilado: { nombre: 'Barrio vigilado', ayuda: 'Una escuadra y un francotirador más. La ronda se paga vez y media y, al salir, te quedas con algo de lo que guardaban', escuadras: [3], tiradores: 1, paga: 1.5, premio: true, peligro: true },
  apagon: { nombre: 'Apagón', ayuda: 'Casi sin luz en las casas ni en la calle. Los soldados ven a la mitad de distancia; tú tampoco ves mucho', noche: { encendidas: 0.07, farolas: 0.05 }, ve: 0.5 },
  ventisca: { nombre: 'Ventisca', ayuda: 'El viento tapa el ruido: tus pasos y tus disparos se oyen a la mitad de distancia', noche: { viento: 2.3 }, oye: 0.5, ve: 0.8 },
  mercancia: { nombre: 'Almacén del contrabando', ayuda: 'Una cosa más en cada caja, bolsa y mueble, y dos soldados más dentro de las casas', casa: 2, mas: 1 },
  control: { nombre: 'Control militar', ayuda: 'Hay que pasar por aquí. Una escuadra más de cuatro soldados. Se paga el doble y te quedas con algo de lo que guardaban', escuadras: [4], paga: 2, premio: true, peligro: true },
};
/** Paradas. `panel` = se abre con las baldas de la tienda; `bg` = el rótulo; `gratis` = cuántas cosas te llevas; `vende` = compran lo tuyo; `servicios` = médico y cambio de género. */
export const PARADAS = {
  tienda: { nombre: 'Tienda', ayuda: 'De todo un poco, y médico. Compran lo que lleves', panel: { bg: 'Клек шоп', vende: true, servicios: true } },
  atajo: { nombre: 'Atajo', ayuda: 'Sigues sin pararte: dos soldados menos en la ronda que viene, y se paga una cuarta parte más. Pasa un trineo que puede llevar cosas a tu sótano', trineo: true },
  armero: { nombre: 'Armero', ayuda: 'Todas las armas que haya, balas y piezas, un 15 % más baratas que en la tienda', panel: { bg: 'Оръжейник', vende: true, rebaja: 0.85 } },
  taller: { nombre: 'Taller', ayuda: 'Te hacen gratis una mejora de tres', panel: { bg: 'Работилница', gratis: 1, vende: false } },
  alijo: { nombre: 'Alijo', ayuda: 'Un trastero con cosas escondidas. Te llevas dos', panel: { bg: 'Склад', gratis: 2, vende: false } },
  refugio: { nombre: 'Refugio', ayuda: 'Un piso con la estufa encendida: descansar, llenar los cargadores o escuchar la radio. Desde aquí se pueden mandar cosas a tu sótano', suceso: true, trineo: true },
  incognita: { nombre: 'Portal abierto', ayuda: 'No se sabe qué hay dentro', suceso: true },
};
export const PREMIO = { nombre: 'Lo que guardaban', panel: { bg: 'Трофеи', gratis: 1, vende: false } };
const PESO_P = { refugio: 2.2, incognita: 2.6, alijo: 1.5, taller: 1.4, armero: 1.7 }, PESO_B = { vigilado: 2.3, apagon: 1, ventisca: 1.1, mercancia: 1.3 };
export const clase = (n) => (n.ronda ? BARRIOS : PARADAS)[n.tipo];

/** Un tramo del plano. `ronda` = la del primer barrio, que ya está pasado. filas[f][i] = { tipo, ronda?, semilla?, lugar?, sale: [a qué puestos de la fila siguiente] } */
export function tramo(p, ronda, tipo = 'normal') {
  let filas; for (let k = 0; k < 60; k++) { filas = sortea(p, ronda, tipo, azar(1 + ((p.semilla * 41 + ronda * 6007 + k * 389) % 2147483000))); if (vale(filas)) break; }
  const vistas = [p.nodo?.semilla || p.semilla].map((s) => huella(s, ronda)).filter(Boolean), r = azar(1 + ((p.semilla * 59 + ronda * 7907) % 2147483000)); for (let i = 0; i < 4; i++) r();
  for (const F of filas.slice(1)) for (const n of F) if (n.ronda) { n.semilla = escoge(Array.from({ length: 10 }, () => 1 + Math.floor(r() * 9e5)), vistas, n.ronda); const T = traza(n.semilla, n.ronda); n.lugar = T ? nombre(T) : ''; const h = huella(n.semilla, n.ronda); if (h) { vistas.unshift(h); vistas.length = Math.min(vistas.length, 5); } }
  p.plano = { ronda, filas, f: 0, i: 0, hecho: [[0, 0]] }; return p.plano;
}
function sortea(p, ronda, tipo, r) {
  for (let i = 0; i < 5; i++) r(); const saca = (pesos, n, no = []) => { const l = Object.entries(pesos).filter(([k]) => !no.includes(k)), s = []; while (s.length < n && l.length) { let t = l.reduce((a, x) => a + x[1], 0) * r(), i = l.findIndex((x) => (t -= x[1]) <= 0); if (i < 0) i = 0; s.push(l.splice(i, 1)[0][0]); } return s; }, baraja = (l) => l.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const filas = [[{ tipo, ronda, semilla: p.nodo?.semilla || p.semilla, sale: [] }]];
  for (let k = 1; k <= RONDAS; k++) {
    // la parada: siempre una tienda y un atajo, y una o dos cosas más. Recién pasado un control, un refugio seguro
    const fijas = ['tienda', 'atajo', ...(k === 1 && ronda > 1 ? ['refugio'] : [])], n = filas.at(-1).length > 2 || r() < 0.5 ? 4 : 3; filas.push(baraja([...fijas, ...saca(PESO_P, n - fijas.length, fijas)]).map((t) => ({ tipo: t, sale: [] })));
    const R = ronda + k; if (k === RONDAS) filas.push([{ tipo: 'control', ronda: R, sale: [] }]);
    else { const m = r() < 0.6 ? 3 : 2; filas.push(baraja(['normal', ...saca(PESO_B, m - 1, R < 3 ? ['vigilado'] : [])]).map((t) => ({ tipo: t, ronda: R, sale: [] }))); }
  }
  // las calles: se recorren las dos filas a la vez de arriba abajo, así que nunca se cruzan y no queda ningún sitio suelto
  for (let f = 0; f < filas.length - 1; f++) { const A = filas[f], B = filas[f + 1]; if (!(f % 2)) { reparte(A, B.length, r); continue; } let i = 0, j = 0; for (;;) { A[i].sale.push(j); if (i === A.length - 1 && j === B.length - 1) break; const a = i < A.length - 1, b = j < B.length - 1; if (a && b) { const q = r(); if (q < 0.34) i++; else if (q < 0.6) j++; else { i++; j++; } } else if (a) i++; else j++; } }
  return filas;
}
/** De un barrio salen siempre dos calles o más: cada uno se queda con un trozo de la fila siguiente, y dos vecinos pueden compartir el sitio del medio. */
function reparte(A, m, r) { let a = 0; A.forEach((n, i) => { const quedan = A.length - 1 - i, max = m - 1 - quedan, b = quedan ? a + 1 + Math.floor(r() * (max - a)) : m - 1; for (let j = a; j <= b; j++) n.sale.push(j); a = b < max && r() < 0.5 ? b + 1 : b; }); }
/** Que haya donde elegir: de cada barrio salen al menos dos paradas, y nunca se pasan dos paradas seguidas sin poder llegar a una tienda. */
function vale(filas) {
  const tienda = (f, i) => filas[f][i].sale.some((j) => filas[f + 1][j].tipo === 'tienda');
  for (let f = 0; f < filas.length - 1; f += 2) for (let i = 0; i < filas[f].length; i++) {
    const s = filas[f][i].sale; if (s.length < 2) return false;
    if (!tienda(f, i) && filas[f + 2]?.[0] && f + 3 < filas.length && s.some((j) => filas[f + 1][j].sale.every((k) => !tienda(f + 2, k)))) return false;
  } return true;
}
export const donde = (p) => p.plano.filas[p.plano.f][p.plano.i];
/** A qué sitios se puede ir ahora: [fila, puesto, sitio]. */
export const salidas = (p) => donde(p).sale.map((i) => [p.plano.f + 1, i, p.plano.filas[p.plano.f + 1][i]]);
/** Vas a un sitio. Devuelve el sitio, o null si no hay calle hasta allí. */
export function ve(p, f, i) {
  const P = p.plano; if (f !== P.f + 1 || !donde(p).sale.includes(i)) return null; P.f = f; P.i = i; P.hecho.push([f, i]); const n = donde(p);
  if (n.ronda) p.nodo = n; else if (n.tipo === 'atajo') suma(p, { menos: 2, paga: 1.25 }); return n;
}
/** Cambia la ronda que viene. Se gasta al salir de ella. */
export function suma(p, a) { const j = p.ajuste; j.menos = (j.menos || 0) + (a.menos || 0); j.tiradores = (j.tiradores || 0) + (a.tiradores || 0); j.paga = (j.paga || 1) * (a.paga || 1); if (a.escuadras) j.escuadras = [...(j.escuadras || []), ...a.escuadras]; return j; }
/** Lo que te espera en la ronda que viene, en palabras. */
export function previsto(p) { const j = p.ajuste, l = [], n = (k, s) => `${k} ${s}${k === 1 ? '' : 's'}`; if (j.menos) l.push(`${n(j.menos, 'soldado')} menos`); if (j.escuadras) l.push(`${n(j.escuadras.reduce((a, b) => a + b, 0), 'soldado')} más`); if (j.tiradores) l.push(j.tiradores < 0 ? 'un francotirador menos' : 'un francotirador más'); if (j.paga > 1) l.push(`${Math.round(j.paga * 100 - 100)} % más de paga`); return l.join(', '); }

// --- lo que pasa en el refugio y en los portales ---------------------------------------------------------------------------------------------
const da = (c, ...ids) => { const l = [], no = []; for (const id of ids) { const o = nuevo(id); o.visto = true; (c.inv.guarda(o) ? l : no).push(OBJETOS[id].nombre); } return (l.length ? `Te llevas: ${l.join(', ')}.` : '') + (no.length ? ` No te cabe: ${no.join(', ')}.` : ''); };
const paga = (n) => ({ no: (c) => (c.p.dinero < n ? 'No te llega el dinero' : ''), cobra: (c) => { c.p.dinero -= n; } }), quita = (c, id) => { const o = c.inv.del(id); if (o) c.inv.saca(o); return o; }, falta = (id, t) => (c) => (c.inv.del(id) ? '' : t);
const llena = (c) => { let n = 0; for (const o of [...c.inv.todo, ...Object.values(c.inv.equipo).filter(Boolean).map((a) => a.estado?.cargador).filter(Boolean)]) { const cap = OBJETOS[o.id].cap; if (cap && o.balas < cap) { n += cap - o.balas; o.balas = cap; } } return n; };
export const REFUGIO = {
  titulo: 'Refugio', texto: 'Alguien ha dejado una estufa encendida y tres mantas en un sexto piso. Hay tiempo para una sola cosa.',
  opciones: [
    { t: 'Dormir unas horas', nota: 'Te curas del todo', hace: (c) => { cura(c.salud); return 'Te despiertas con los dedos calientes y sin una sola herida abierta.'; } },
    { t: 'Llenar los cargadores', nota: 'Todos los que llevas, hasta arriba', no: (c) => ([...c.inv.todo, ...Object.values(c.inv.equipo).filter(Boolean).map((a) => a.estado?.cargador).filter(Boolean)].some((o) => OBJETOS[o.id].cap && o.balas < OBJETOS[o.id].cap) ? '' : 'Ya están llenos'), hace: (c) => { const n = llena(c); return `En el armario había una caja de munición a medias. ${n === 1 ? 'Metes una bala' : `Metes ${n} balas`}.`; } },
    { t: 'Escuchar la radio', nota: 'Un francotirador y un soldado menos en la ronda que viene', hace: (c) => { suma(c.p, { tiradores: -1, menos: 1 }); return 'Entre interferencias se oye el relevo de la guardia. Ya sabes a qué hora se queda sola una azotea.'; } },
  ],
};
/** `cuando` = si puede salir ahora. En cada opción, `no` = por qué no se puede, y `hace` = lo que pasa y cómo se cuenta. */
export const PORTALES = {
  herido: { titulo: 'Un vecino sangra en la escalera', texto: 'Le han dado en la pierna al bajar a por agua. Señala hacia la calle y dice que lleva toda la mañana contando soldados desde la ventana.', opciones: [
    { t: 'Vendarle la pierna', nota: 'Gastas una venda', no: falta('venda', 'No llevas vendas'), hace: (c) => { quita(c, 'venda'); suma(c.p, { menos: 1, tiradores: -1 }); return 'Te dibuja en la palma por dónde pasan. En la ronda que viene habrá un soldado y un francotirador menos en tu camino.'; } },
    { t: 'Dejarle el botiquín', nota: 'Pierdes el botiquín', no: falta('botiquin', 'No llevas botiquín'), hace: (c) => { quita(c, 'botiquin'); return `Insiste en que te lleves lo que guardaba para irse. ${da(c, 'icono', 'dinero')}`; } },
    { t: 'Seguir subiendo', nota: 'No pasa nada', hace: () => 'Cierras la puerta con cuidado. Se le oye hasta el tercero.' } ] },
  cartas: { titulo: 'Partida de cartas en el sótano', texto: 'Tres hombres juegan al belot sobre una caja de cerveza. Hacen sitio sin preguntar quién eres.', opciones: [100, 400].map((n) => ({ t: `Jugarte ${n} €`, nota: `La mitad de las veces ganas otros ${n} €`, no: paga(n * 100).no, hace: (c) => { if (c.r() < 0.5) { c.p.dinero += n * 100; return `Ganas la mano. Te llevas ${n} € y nadie te mira al salir.`; } c.p.dinero -= n * 100; return `Pierdes ${n} €. El más viejo te da una palmada en el hombro.`; } })).concat({ t: 'Calentarte las manos y marcharte', nota: 'No pasa nada', hace: () => 'Te quedas dos manos mirando. El de la gorra hace trampas.' }) },
  coche: { titulo: 'Un coche con el maletero mal cerrado', texto: 'Está en el patio de detrás, con la alarma parpadeando. Dentro se ve una manta tapando algo.', opciones: [
    { t: 'Forzarlo', nota: 'Dos veces de cada tres sale bien. Si suena la alarma, tres soldados más en la ronda que viene', hace: (c) => { const l = [['grafica', 'conservas'], ['reloj', 'botiquin'], ['cable', 'disco'], ['icono', 'dinero']][Math.floor(c.r() * 4)]; if (c.r() < 0.66) return `La cerradura cede a la primera. ${da(c, ...l)}`; suma(c.p, { escuadras: [3] }); return `Salta la alarma y se encienden medio bloque de ventanas. Coges lo que puedes y corres. ${da(c, l[1])}`; } },
    { t: 'Dejarlo', nota: 'No pasa nada', hace: () => 'La luz roja sigue parpadeando cuando doblas la esquina.' } ] },
  desertor: { titulo: 'Un soldado sin insignias', texto: 'Ha dejado el fusil en el suelo, lejos de la mano. Quiere irse a Pernik y le hace falta dinero o algo con lo que curarse.', cuando: (c) => mejores(c.inv, c.p.ronda + 1).length > 0, opciones: [
    { t: 'Comprarle el arma', de: (c) => { const id = mejores(c.inv, c.p.ronda + 1)[0]; return { id, n: Math.round(OBJETOS[id].valor * 0.7 / 500) * 500 }; }, nota: (c, d) => `${OBJETOS[d.id].nombre} por ${euros(d.n)}`, no: (c, d) => paga(d.n).no(c), hace: (c, d) => { const antes = tienes(c.inv), s = da(c, d.id); if (tienes(c.inv) === antes) return 'No tienes donde llevarla, y se queda con ella.'; c.p.dinero -= d.n; return `Cuenta los billetes dos veces. ${s}`; } },
    { t: 'Darle un botiquín', nota: 'Dos soldados y un francotirador menos en la ronda que viene', no: falta('botiquin', 'No llevas botiquín'), hace: (c) => { quita(c, 'botiquin'); suma(c.p, { menos: 2, tiradores: -1 }); return 'Te cuenta el turno entero, con nombres. A dos los puede convencer de que se vayan con él.'; } },
    { t: 'Dejarlo marchar', nota: 'No pasa nada', hace: () => 'Asiente, recoge la mochila y baja por la escalera de incendios.' } ] },
  vecina: { titulo: 'Huele a sopa en el cuarto piso', texto: 'La señora Vanya tiene la puerta abierta y dos platos puestos. Dice que su nieto tampoco comía.', opciones: [
    { t: 'Sentarte a comer', nota: 'Te curas del todo', hace: (c) => { cura(c.salud); return 'Repites. Cuando te levantas ya no te duele nada, y te ha cosido la manga.'; } },
    { t: 'Pedirle algo para el camino', nota: 'Comida y medicinas', hace: (c) => `Llena una bolsa sin decir nada. ${da(c, 'conservas', 'te', 'analgesico', 'venda')}` } ] },
  paso: { titulo: 'Dos guardias cortan la escalera', texto: 'No llevan radio y no parece que quieran avisar a nadie. Uno se frota el índice con el pulgar.', opciones: [
    { t: 'Pagarles 150 €', nota: 'Y seguir tu camino', no: paga(15000).no, hace: (c) => { c.p.dinero -= 15000; suma(c.p, { menos: 1 }); return 'Se apartan. Uno de ellos hoy ya no va a trabajar más.'; } },
    { t: 'Salir corriendo', nota: 'Una bala en la pierna la mitad de las veces', hace: (c) => { if (c.r() < 0.5) return 'Bajas los escalones de cuatro en cuatro. Los oyes reírse arriba.'; const z = c.salud.z.piernaI; z.vida = Math.max(5, z.vida - ZONAS.piernaI.max * 0.5); return 'Suena un disparo en el hueco de la escalera. Llegas a la calle, pero con la pierna izquierda tocada.'; } } ] },
  paquete: { titulo: 'Un paquete en el ascensor', texto: 'Está a nombre de alguien que ya no vive aquí. Pesa, y el ascensor no va a volver a subir.', opciones: [
    { t: 'Abrirlo', nota: 'Una mejora del equipo, a sorteo', hace: (c) => { const l = Object.keys(MEJORAS).filter((id) => (c.p.mejoras[id] || 0) < MEJORAS[id].por.length); if (!l.length) return `Dentro hay latas. ${da(c, 'conservas', 'conservas')}`; const id = l[Math.floor(c.r() * l.length)]; c.p.mejoras[id] = (c.p.mejoras[id] || 0) + 1; return `${MEJORAS[id].nombre}, sin estrenar. ${MEJORAS[id].ayuda(MEJORAS[id].por[c.p.mejoras[id] - 1])}.`; } },
    { t: 'Venderlo sin abrir', nota: '350 €', hace: (c) => { c.p.dinero += 35000; return 'El del kiosco lo agita, lo huele y paga.'; } } ] },
};
/** Qué hay en la parada en la que estás. No se repite nada hasta haberlo visto todo. Devuelve { titulo, texto, opciones: [{ t, nota, no, hace }] } ya con sus textos. */
export function suceso(p, inv, salud) {
  const r = azar(1 + ((p.semilla * 23 + p.ronda * 4001 + p.plano.i * 71) % 2147483000)); for (let i = 0; i < 5; i++) r(); const c = { p, inv, salud, r }; let S = REFUGIO;
  if (donde(p).tipo !== 'refugio') { const hay = Object.keys(PORTALES).filter((k) => !PORTALES[k].cuando || PORTALES[k].cuando(c)); let l = hay.filter((k) => !p.vistos.includes(k)); if (!l.length) { p.vistos = []; l = hay; } const k = l[Math.floor(r() * l.length)]; p.vistos.push(k); S = PORTALES[k]; }
  return { titulo: S.titulo, texto: S.texto, opciones: S.opciones.map((o) => { const d = o.de?.(c), v = (x) => (typeof x === 'function' ? x(c, d) : x || ''); return { t: o.t, nota: v(o.nota), no: v(o.no), hace: () => o.hace(c, d) }; }) };
}
