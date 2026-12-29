// La partida: lo que se gana y se gasta hasta morir. Nada de aquí se guarda; lo que queda para siempre (monedas y pinturas) está en perfil.js.
import { OBJETOS, ARMAS, ESCALA, grado, nuevo, municionDe } from './objetos.js';
import { ZONAS } from './salud.js';
import { azar } from './taller.js';
import { deRonda } from './variedad.js';

export const TOPE = 20; // soldados como mucho a la vez
/** Cuántas escuadras y de cuántos en cada ronda. La puntería y la cabeza de los soldados son siempre las del nivel máximo: lo que crece es cuántos son y, desde la quinta, lo que aguantan. */
const OLEADAS = [[4], [3, 3], [4, 3], [4, 4], [4, 3, 3], [4, 4, 4]], CASA = [2, 3, 3, 4, 4, 5], TIRADORES = [1, 1, 2, 2, 3, 3]; // en la calle por escuadras; dentro de las casas; en ventanas y tejados
const toca = (l, ronda) => l[Math.min(ronda, l.length) - 1];
/** La primera ronda es más blanda: van con pistola, tardan más en darse cuenta de que estás ahí (`atento` multiplica lo rápido que te ven) y en tirar (`reflejos`, el tiempo hasta el primer tiro). Sin francotiradores, que con pistola no pintan nada: ese hombre espera dentro de una casa. */
export const ESTRENO = { arma: 'pistola', atento: 0.6, reflejos: 1.5 };
/** Los soldados de una ronda. `tipo` = la clase de barrio (BARRIOS en camino.js) y `aj` = lo que has cambiado por el camino. */
export function oleada(ronda, tipo = {}, aj = {}) {
  const e = [...toca(OLEADAS, ronda), ...(tipo.escuadras || []), ...(aj.escuadras || [])]; let menos = aj.menos || 0; while (menos > 0 && Math.max(...e) > 2) { e[e.indexOf(Math.max(...e))]--; menos--; }
  const q = { escuadras: e, casa: toca(CASA, ronda) + (tipo.casa || 0), tiradores: Math.max(0, toca(TIRADORES, ronda) + (tipo.tiradores || 0) + (aj.tiradores || 0)), vida: 100 * Math.min(1.8, 1 + Math.max(0, ronda - 4) * 0.08) };
  while (e.reduce((s, n) => s + n, 0) + q.casa + q.tiradores > TOPE && Math.max(...e) > 2) e[e.indexOf(Math.max(...e))]--;
  if (ronda === 1) { q.casa += q.tiradores; q.tiradores = 0; q.trae = ESTRENO; } return q;
}

/** Monedas por las rondas superadas: 10 la primera y dos más cada una de las siguientes. Morir en la primera no da nada. */
export const monedas = (rondas) => rondas * (rondas + 9);

/** Mejoras del equipo, solo para esta partida. `por` = lo que multiplica (o suma) cada nivel. */
export const MEJORAS = {
  canon: { nombre: 'Cañón y silenciador a medida', foto: 'mCanon', precio: 95000, por: [1.12, 1.25, 1.4], ayuda: (v) => `El fusil hace un ${Math.round(v * 100 - 100)} % más de daño` },
  agarre: { nombre: 'Empuñadura de competición', foto: 'mAgarre', precio: 70000, por: [0.85, 0.72, 0.6], ayuda: (v) => `Un ${Math.round(100 - v * 100)} % menos de retroceso con todas las armas` },
  pozo: { nombre: 'Pozo de cargador abocinado', foto: 'cargadorM4', precio: 60000, por: [1.15, 1.3, 1.45], ayuda: (v) => `Recargas un ${Math.round(v * 100 - 100)} % más rápido` },
  corredera: { nombre: 'Cañón de pistola a medida', foto: 'polimero', precio: 45000, por: [1.2, 1.4, 1.6], ayuda: (v) => `La pistola hace un ${Math.round(v * 100 - 100)} % más de daño` },
  placas: { nombre: 'Placas de más grosor', foto: 'blindaje', precio: 110000, por: [0.82, 0.66, 0.52], ayuda: (v) => `El portaplacas deja pasar un ${Math.round(100 - v * 100)} % menos` },
  forro: { nombre: 'Casco con forro de aramida', foto: 'casco', precio: 85000, por: [0.8, 0.62, 0.48], ayuda: (v) => `El casco deja pasar un ${Math.round(100 - v * 100)} % menos` },
  mochila: { nombre: 'Mochila más grande', foto: 'mochila', precio: 55000, por: [[6, 5], [7, 5], [7, 6]], ayuda: ([w, h]) => `${w * h} casillas en vez de 25` },
  arnes: { nombre: 'Arnés de carga', foto: 'chaleco', precio: 50000, por: [5, 10, 16], ayuda: (v) => `Los primeros ${v} kg de más no te frenan` },
  manos: { nombre: 'Curso de primeros auxilios', foto: 'botiquin', precio: 40000, por: [1.3, 1.6, 2], ayuda: (v) => `Te curas un ${Math.round(v * 100 - 100)} % más rápido` },
};
export const nivelTope = (id) => MEJORAS[id].por.length;

/** `e` = lo que te da el sótano (efectos, en reformas.js). */
export function nuevaPartida(semilla, e = null) { return { semilla, e, ronda: 1, superadas: 0, dinero: e?.dinero || 0, bajas: 0, tiempo: 0, disparos: 0, aciertos: 0, mejoras: Object.fromEntries((e?.mejora || []).map((id) => [id, 1])), cambios: 0, oferta: null, ganado: null, plano: null, nodo: null, sitio: null, ajuste: {}, vistos: [] }; }
/** El barrio de la ronda: el que has escogido en el plano, o el que tocaría sin plano. Una semilla da siempre el mismo plano. */
export const semillaDe = (p) => p.nodo?.semilla || deRonda(p.semilla, p.ronda, (p.barrios ??= []));

/** Lo que vale ahora mismo una mejora; `si` = lo que vale sin ella. */
export const efecto = (p, id, si = 1) => { const n = p?.mejoras[id] || 0; return n ? MEJORAS[id].por[n - 1] : si; };

// --- dinero ------------------------------------------------------------------------------------
const deValor = (o) => { const d = OBJETOS[o.id]; return !(d.clase || d.cura || d.para || d.cap); };
/** Lo que dan por un objeto en la tienda: lo de valor entero y el equipo a menos de la mitad. */
export const venta = (o) => { const d = OBJETOS[o.id]; let k = deValor(o) ? 1 : 0.4; if (d.para) k *= o.balas / d.balas; if (d.cap) k *= 0.4 + 0.6 * (o.balas / d.cap); if (d.carga) k *= o.carga / d.carga; return Math.round((d.valor * k) / 100) * 100; };
/** Al extraer: se vende solo todo lo que no sirve para nada más que venderlo, y se cobra la ronda y las bajas. Lo de la caja segura no se toca, ni lo que hace falta en el sótano: `guarda` = { objeto: cuántos }. */
export function cobra(p, inv, bajas, por = 1, guarda = {}) {
  const q = { ...guarda }; for (const o of inv.segura) if (q[o.id]) q[o.id]--; let guardadas = 0; const l = inv.todo.filter((o) => deValor(o) && !inv.segura.includes(o) && !(q[o.id] > 0 && (q[o.id]--, ++guardadas))), botin = l.reduce((s, o) => s + venta(o), 0); for (const o of l) inv.saca(o);
  p.ganado = { botin, piezas: l.length, ronda: Math.round((55000 + 20000 * p.ronda) * por / 100) * 100, bajas: bajas * 9000, muertos: bajas, guardadas }; p.dinero += p.ganado.botin + p.ganado.ronda + p.ganado.bajas; return p.ganado;
}

// --- la tienda ----------------------------------------------------------------------------------
const redondo = (n) => Math.round(n / 500) * 500, sube = (p) => 1 + 0.06 * (p.ronda - 1);
export const precioMejora = (p, id) => redondo(MEJORAS[id].precio * 1.7 ** (p.mejoras[id] || 0));
const precio = (p, id) => redondo(OBJETOS[id].valor * 1.4 * sube(p));
export const precioCambio = (p) => redondo((3000 + 2000 * p.ronda) * 1.6 ** p.cambios);
/** Curarte del todo: se paga por lo que te falta. */
export const precioMedico = (p, s) => { const roto = ['leve', 'grave', 'fractura'].reduce((n, k) => n + Object.values(s.z).filter((z) => z[k]).length, 0), falta = s.maximo - s.total; return falta < 1 && !roto ? 0 : redondo((falta * 160 + roto * 2500) * sube(p)) || 500; };

/** Lo mejor que llevas: 0 = solo pistola, 4 = la M4. */
export const tienes = (inv) => Math.max(0, ...[...inv.todo, inv.equipo.arma1, inv.equipo.arma2].filter(Boolean).map((o) => grado(o.id)));
/** Las armas mejores que la tuya que ya pueden salir en esta ronda, de menos a más. */
export const mejores = (inv, ronda) => ARMAS.filter((id) => grado(id) > tienes(inv) && ESCALA[id] <= ronda);

const SUELTO = [['venda', 3], ['torniquete', 3], ['ferula', 2], ['analgesico', 2], ['botiquin', 2]];
/** Qué hay esta vez: siempre algo para curarte y balas del fusil, lo que te falte de lo básico, y lo demás al azar. Cuatro mejoras de las que aún puedes subir. */
export function surte(p, inv) {
  const r = azar(1 + ((p.semilla * 13 + p.ronda * 101 + p.cambios * 7) % 1e9)), saca = (l) => { let t = l.reduce((s, x) => s + x[1], 0) * r(); return l.find((x) => (t -= x[1]) <= 0) || l[0]; }, pone = (id) => ({ ...nuevo(id), oferta: true, precio: precio(p, id) });
  for (let i = 0; i < 4; i++) r(); const suyas = [inv.equipo.arma1, inv.equipo.arma2].filter(Boolean).map((o) => o.id), mags = (suyas.length ? suyas : [inv.equipo.funda?.id || 'polimero']).map((id) => OBJETOS[id].mag); // balas y cargadores, de lo que llevas
  const l = ['botiquin', municionDe(mags[0])]; const M = mejores(inv, p.ronda); if (M.length) l.push(M[0]); if (M.length > 1) l.push(M.at(-1)); /* siempre el escalón siguiente y lo mejor que haya salido ya */ for (const s of ['blindaje', 'casco']) if (!inv.equipo[s]) l.push(s);
  if (!inv.equipo.auriculares && !inv.todo.some((o) => o.id === 'auriculares')) l.push('auriculares'); // siempre hay unos si no tienes
  const pi = inv.equipo.funda && OBJETOS[inv.equipo.funda.id].mag, bolsa = [...SUELTO, ...mags.flatMap((c) => [[municionDe(c), 4 / mags.length], ...(OBJETOS[c].fijo ? [] : [[c, 3 / mags.length]])]), ['municion', 2], ...(pi ? [[pi, 2]] : [])]; while (l.length < 8) { const id = saca(bolsa)[0]; if (l.filter((x) => x === id).length < 2) l.push(id); }
  const m = Object.keys(MEJORAS).filter((id) => (p.mejoras[id] || 0) < nivelTope(id)), sale = []; while (m.length && sale.length < 4) sale.push(...m.splice(Math.floor(r() * m.length), 1));
  p.oferta = { cosas: l.map(pone), mejoras: sale.map((id) => ({ mejora: id })) }; return p.oferta;
}
/** Lo que hay en los demás sitios del plano (camino.js), en las mismas baldas que la tienda. Donde es gratis, `p.sitio.gratis` dice cuántas cosas te puedes llevar. */
export function surteSitio(p, inv, tipo) {
  const r = azar(1 + ((p.semilla * 29 + p.ronda * 977 + tipo.length * 53) % 1e9)), k = p.sitio.rebaja || 1; for (let i = 0; i < 4; i++) r(); const baraja = (l) => l.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const pone = (id) => ({ ...nuevo(id), oferta: true, precio: p.sitio.gratis ? 0 : redondo(precio(p, id) * k) }), puede = (l) => baraja(l.filter((id) => (p.mejoras[id] || 0) < nivelTope(id))), M = mejores(inv, p.ronda), suya = inv.equipo.arma1 || inv.equipo.arma2 || inv.equipo.funda || { id: 'polimero' }, mag = OBJETOS[suya.id].mag, balas = municionDe(mag), extra = OBJETOS[mag].fijo ? balas : mag;
  let cosas = [], mejoras = [];
  if (tipo === 'armero') { cosas = [...M, balas, balas, extra, ...(balas === 'municion' ? [extra] : ['municion', 'cargador']), ...(inv.equipo.cuchillo ? [] : ['cuchillo'])]; mejoras = puede(['canon', 'agarre', 'pozo', 'corredera']); }
  else if (tipo === 'taller') mejoras = puede(Object.keys(MEJORAS)).slice(0, 3);
  else if (tipo === 'alijo') cosas = [...baraja([...['blindaje', 'casco', 'auriculares'].filter((s) => !inv.equipo[s]), 'botiquin', 'icono', 'reloj', ...(M.length && r() < 0.35 ? [M[0]] : [])]).slice(0, 3), balas, baraja(['torniquete', 'ferula', 'analgesico', 'disco'])[0]];
  else if (tipo === 'premio') { const sig = mejores(inv, p.ronda + 1).slice(0, 2).at(-1); /* como mucho dos escalones de golpe */ cosas = [sig || 'gafas', 'grafica', ...['blindaje', 'casco'].filter((s) => !inv.equipo[s]).slice(0, 1)]; mejoras = puede(Object.keys(MEJORAS)).slice(0, 2); }
  p.oferta = { cosas: cosas.slice(0, 10).map(pone), mejoras: mejoras.map((id) => ({ mejora: id })) }; return p.oferta;
}
/** Lo que cuesta ahora mismo algo de las baldas. */
export const cuesta = (p, o) => (p.sitio?.gratis ? 0 : o.mejora ? redondo(precioMejora(p, o.mejora) * (p.sitio?.rebaja || 1)) : o.precio);
/** Compra algo. Devuelve null si ha ido bien, o por qué no. */
export function compra(p, inv, o) {
  if (o.vendido) return 'Ya está vendido'; const c = cuesta(p, o); if (p.dinero < c) return 'No te llega el dinero';
  if (o.mejora) { if ((p.mejoras[o.mejora] || 0) >= nivelTope(o.mejora)) return 'Ya no se puede mejorar más'; p.mejoras[o.mejora] = (p.mejoras[o.mejora] || 0) + 1; }
  else { const n = nuevo(o.id), g = OBJETOS[o.id].mag; n.visto = true; if (!inv.guarda(n)) return 'No te cabe'; if (g) { const m = nuevo(OBJETOS[g].fijo ? municionDe(g) : g); m.visto = true; inv.guarda(m); } /* un arma viene con otro cargador, si te cabe */ }
  o.vendido = o.tuyo = true; p.dinero -= c; if (p.sitio?.gratis && !--p.sitio.gratis) { for (const x of [...p.oferta.cosas, ...p.oferta.mejoras]) x.vendido = true; p.sitio.gratis = 0; p.sitio.hecho = true; } return null;
}
/** Cambia lo que hay por otra cosa; cada vez cuesta más, y en la siguiente tienda vuelve a empezar. */
export function cambia(p, inv) { const c = precioCambio(p); if (p.dinero < c) return 'No te llega el dinero'; p.dinero -= c; p.cambios++; surte(p, inv); return null; }
export function vende(p, inv, o) { const v = p.sitio?.panel.vende === false ? 0 : venta(o); if (!inv.saca(o)) return false; p.dinero += v; return true; }
export function cura(s) { for (const [k, z] of Object.entries(s.z)) Object.assign(z, { vida: ZONAS[k].max, leve: false, grave: false, fractura: false }); }
