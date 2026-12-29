// La hoja «Controles» del menú: dos casillas por acción. Se pulsa una casilla y después la tecla, el botón del ratón o la rueda.
import * as C from './controles.js';
let hoja, pie, espera = null, traga = false, aplaza = 0;
const crea = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
const AYUDA = 'Pulsa una casilla y después la tecla, el botón del ratón o la rueda. Esc siempre pausa. Al apuntar con una mira de aumento, la rueda cambia el aumento.';
/** Lo que dice la línea de arriba, con sus botones: [texto, qué hace]. */
function di(texto, botones = [], mal = false) { pie.classList.toggle('mal', mal); pie.replaceChildren(crea('p', '', texto), ...botones.map(([t, f]) => { const b = crea('button', 'suave', t); b.type = 'button'; b.onclick = f; return b; })); }
const reposo = (texto = AYUDA, mal = false) => di(texto, C.intactas() ? [] : [['Volver a las de fábrica', () => { di('Vas a perder los cambios que hayas hecho en las teclas.', [['Restaurar', () => { C.restaura(); reposo('Teclas de fábrica puestas.'); }], ['Dejarlo', () => reposo()]]); pie.querySelector('button').focus(); }]], mal);
function pinta() {
  for (const b of hoja.querySelectorAll('.casilla')) {
    const l = C.teclas(b.dataset.id), i = +b.dataset.i, n = C.nombre(l[i]), sin = !l[0] && !l[1] && !i, va = espera?.b === b;
    b.textContent = va ? 'Pulsa…' : n || (sin ? 'Sin tecla' : ''); b.classList.toggle('vacia', sin); b.classList.toggle('espera', va); b.setAttribute('aria-label', `${C.ACCIONES.get(b.dataset.id).nombre}, tecla ${i + 1}: ${n || 'ninguna'}`);
  }
}
function empieza(b) { espera = { b, id: b.dataset.id, i: +b.dataset.i }; const a = C.ACCIONES.get(espera.id); pinta(); di(`${a.nombre}: pulsa la tecla o el botón que quieras. Esc lo deja como estaba.`, C.teclas(a.id)[espera.i] ? [['Vaciar la casilla', () => { const q = espera; espera = null; C.pon(q.id, q.i, null); fin(q.b); }]] : []); }
function fin(b, texto, mal) { espera = null; clearTimeout(aplaza); pinta(); reposo(texto, mal); b?.focus({ preventScroll: true }); }
/** Deja de escuchar sin cambiar nada (al cerrar la hoja o al irse de la ventana). */
export function cancela() { if (espera) fin(espera.b); }
function llega(f) {
  const { b, id, i } = espera, a = C.ACCIONES.get(id), n = C.nombre(f);
  if (f === 'Escape') return fin(b); if (C.prohibida(f)) return di(`${n} se la queda el navegador o Windows. Pulsa otra.`, [], true);
  if (a.mantiene && f.startsWith('Rueda')) return di(`${a.nombre} hay que mantenerlo pulsado, y la rueda no se puede mantener. Pulsa otra.`, [], true);
  const otra = C.de(f), pone = () => { C.pon(id, i, f); fin(b, /^Control/.test(f) ? 'Con Ctrl pulsado, algunas teclas son del navegador: Ctrl+W cierra la pestaña. En plena partida te preguntará antes de cerrarla.' : undefined); };
  if (!otra || otra === id) return pone();
  const o = C.ACCIONES.get(otra), queda = C.queda(otra, f).map(C.nombre).join(' y '); espera = null; pinta(); b.classList.add('espera');
  di(`«${n}» ya sirve para «${o.nombre}». Si la pones en «${a.nombre}», «${o.nombre}» se queda ${queda ? `solo con ${queda}` : 'sin tecla'}.`, [['Ponerla aquí', pone], ['Dejarlo', () => fin(b)]], true); pie.querySelector('button').focus({ preventScroll: true });
}
const para = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
/** Mientras se espera una tecla, nada más la oye. Alt Gr llega precedido de un Ctrl que nadie ha pulsado: se aguarda un instante por si es eso. */
function oye() {
  addEventListener('keydown', (e) => { if (!espera) return; para(e); if (e.repeat) return; clearTimeout(aplaza); if (e.code === 'ControlLeft') aplaza = setTimeout(() => espera && llega('ControlLeft'), 40); else llega(e.code); traga = 'keyup'; }, true);
  addEventListener('keyup', (e) => { if (traga === 'keyup') { traga = false; para(e); } }, true);
  addEventListener('mousedown', (e) => { if (!espera || e.target.closest?.('#pieTeclas button')) return; para(e); traga = 'click'; llega('Mouse' + e.button); }, true);
  addEventListener('mouseup', (e) => { if (traga !== 'click') return; para(e); setTimeout(() => { if (traga === 'click') traga = false; }); }, true);
  for (const t of ['click', 'auxclick']) addEventListener(t, (e) => { if (traga === 'click') { traga = false; para(e); } }, true);
  addEventListener('wheel', (e) => { if (!espera || !e.deltaY) return; para(e); llega(e.deltaY < 0 ? 'RuedaArriba' : 'RuedaAbajo'); }, { capture: true, passive: false });
  addEventListener('blur', cancela);
}
export function monta(donde) {
  hoja = donde; const g = crea('div', 'grupos');
  for (const [titulo, l] of C.GRUPOS) { const s = crea('section'); s.append(crea('h3', '', titulo)); for (const [id, nombre] of l) { const f = crea('div', 'accion'); f.append(crea('span', '', nombre)); for (const i of [0, 1]) { const b = crea('button', 'casilla'); b.type = 'button'; b.dataset.id = id; b.dataset.i = i; b.onclick = () => empieza(b); f.append(b); } s.append(f); } g.append(s); }
  pie = crea('div'); pie.id = 'pieTeclas'; pie.setAttribute('aria-live', 'polite'); hoja.append(pie, g); oye(); C.escucha(() => { pinta(); if (!espera) reposo(); });
}
