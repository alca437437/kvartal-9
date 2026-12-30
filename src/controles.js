// Qué tecla hace qué. El juego por dentro habla siempre con las teclas de fábrica (tec.has('KeyW') es «adelante», la pulses con lo que la pulses);
// aquí se traduce lo que se pulsa de verdad. Cada acción admite dos: teclas (su `code`, la tecla física), 'Mouse0'…'Mouse4', 'RuedaArriba', 'RuedaAbajo' o 'Rueda' (hacia donde sea).
const CLAVE = 'kvartal9.teclas', PRUEBA = new URLSearchParams(location.search).has('prueba');
/** [identificador, nombre, de fábrica, se mantiene pulsada (la rueda no vale)] por grupos, en el orden en que se enseñan. */
export const GRUPOS = [
  ['Moverse', [['KeyW', 'Adelante', ['KeyW'], 1], ['KeyS', 'Atrás', ['KeyS'], 1], ['KeyA', 'Izquierda', ['KeyA'], 1], ['KeyD', 'Derecha', ['KeyD'], 1], ['ShiftLeft', 'Correr (apuntando, aguantar la respiración)', ['ShiftLeft'], 1], ['KeyC', 'Agacharse', ['KeyC'], 1], ['Space', 'Saltar', ['Space', 'Rueda']], ['KeyQ', 'Asomarse (izda.)', ['KeyQ'], 1], ['KeyE', 'Asomarse (dcha.)', ['KeyE'], 1]]],
  ['Armas', [['Dispara', 'Disparar', ['Mouse0']], ['Apunta', 'Apuntar', ['Mouse2'], 1], ['KeyR', 'Recargar (dos veces, rápida)', ['KeyR']], ['KeyG', 'Meter balas en un cargador', ['KeyG']], ['KeyH', 'Culatazo', ['KeyH']], ['KeyB', 'Ráfaga o tiro a tiro', ['KeyB']], ['KeyV', 'Aumento de mira', ['KeyV']], ['KeyL', 'Linterna', ['KeyL']], ['KeyK', 'Láser', ['KeyK']], ['KeyT', 'Inspeccionar', ['KeyT']], ['Digit1', 'Arma principal', ['Digit1']], ['Digit2', 'Pistola', ['Digit2']], ['Digit3', 'Arma en la espalda', ['Digit3']]]],
  ['Equipo', [['Tab', 'Inventario', ['Tab']], ['KeyF', 'Registrar', ['KeyF']], ...['4', '5', '6', '7', '8', '9', '0'].map((n, i) => ['Digit' + n, 'Uso rápido ' + (i + 1), ['Digit' + n]]), ['KeyO', 'Tiempo y salida', ['KeyO'], 1], ['KeyP', 'Ver el rendimiento', ['KeyP']]]],
];
export const ACCIONES = new Map(GRUPOS.flatMap(([, l]) => l.map(([id, nombre, fabrica, mantiene]) => [id, { id, nombre, fabrica: [fabrica[0], fabrica[1] ?? null], mantiene: !!mantiene }])));
const puestas = new Map(), alCambiar = [], deFabrica = () => { for (const a of ACCIONES.values()) puestas.set(a.id, [...a.fabrica]); };
const rueda = (f) => f?.startsWith('Rueda'), choca = (a, b) => a === b || (rueda(a) && rueda(b) && (a === 'Rueda' || b === 'Rueda'));
const VALE = /^(Key[A-Z]|Digit\d|Mouse[0-4]|Rueda(Arriba|Abajo)?|[A-Z][A-Za-z]+\d*)$/, NO = /^(Escape|Meta\w*|OS\w*|F5|F11|F12|PrintScreen|Unidentified)$/;
/** Se los queda el sistema o el navegador. */
export const prohibida = (f) => !f || NO.test(f) || !VALE.test(f);
/** Quién usa esa tecla. */
export const de = (f) => { if (!f) return null; for (const [id, l] of puestas) if (l.some((q) => q && choca(q, f))) return id; return null; };
export const teclas = (id) => puestas.get(id), hay = (re) => [...puestas.values()].some((l) => l.some((f) => f && re.test(f)));
/** Lo que queda en una casilla al quitarle `f`. Si era «rueda» a secas y se pide un solo sentido, se queda el otro. */
const resto = (q, f) => (!q || !choca(q, f) ? q : q === 'Rueda' && f !== 'Rueda' ? (f === 'RuedaArriba' ? 'RuedaAbajo' : 'RuedaArriba') : null);
const quita = (f) => { for (const l of puestas.values()) for (const i of [0, 1]) l[i] = resto(l[i], f); };
/** Con qué se quedaría una acción si pierde esa tecla. */
export const queda = (id, f) => puestas.get(id).map((q) => resto(q, f)).filter(Boolean);
function guarda() {
  if (!PRUEBA) try { const o = {}; for (const a of ACCIONES.values()) { const l = puestas.get(a.id); if (l[0] !== a.fabrica[0] || l[1] !== a.fabrica[1]) o[a.id] = l; } if (Object.keys(o).length) localStorage.setItem(CLAVE, JSON.stringify(o)); else localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
  for (const f of alCambiar) f();
}
/** Pone la tecla `f` (o nada) en la casilla `i` de una acción; si la tenía otra, la pierde. */
export function pon(id, i, f) { const l = puestas.get(id); if (f) { l[i] = null; quita(f); } l[i] = f || null; guarda(); }
export function restaura() { deFabrica(); guarda(); }
export const intactas = () => [...ACCIONES.values()].every((a) => puestas.get(a.id).every((f, i) => f === a.fabrica[i]));
/** Avisa cada vez que cambian (y una vez al apuntarse). */
export const escucha = (f) => { alCambiar.push(f); f(); };

deFabrica();
try { const v = !PRUEBA && JSON.parse(localStorage.getItem(CLAVE)); if (v && typeof v === 'object') { const m = Object.entries(v).filter(([id, l]) => ACCIONES.has(id) && Array.isArray(l)); for (const [id] of m) puestas.set(id, [null, null]); for (const [id, l] of m) for (const i of [0, 1]) if (typeof l[i] === 'string' && !prohibida(l[i]) && !(rueda(l[i]) && ACCIONES.get(id).mantiene)) { quita(l[i]); puestas.get(id)[i] = l[i]; } } } catch { deFabrica(); }

// --- cómo se llama cada tecla, según el teclado de quien juega
const NOMBRES = { Space: 'Espacio', Tab: 'Tab', Enter: 'Intro', Backspace: 'Retroceso', CapsLock: 'Bloq Mayús', ShiftLeft: 'Mayús izq.', ShiftRight: 'Mayús der.', ControlLeft: 'Ctrl izq.', ControlRight: 'Ctrl der.', AltLeft: 'Alt', AltRight: 'Alt Gr', ArrowUp: 'Flecha arr.', ArrowDown: 'Flecha ab.', ArrowLeft: 'Flecha izq.', ArrowRight: 'Flecha der.', Delete: 'Supr', Insert: 'Insert', Home: 'Inicio', End: 'Fin', PageUp: 'Re Pág', PageDown: 'Av Pág', NumLock: 'Bloq Num', ScrollLock: 'Bloq Despl', Pause: 'Pausa', ContextMenu: 'Menú',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num ,', NumpadEnter: 'Num Intro', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backquote: '`', IntlBackslash: '<',
  Mouse0: 'Clic izq.', Mouse1: 'Clic rueda', Mouse2: 'Clic der.', Mouse3: 'Ratón 4', Mouse4: 'Ratón 5', Rueda: 'Rueda', RuedaArriba: 'Rueda arr.', RuedaAbajo: 'Rueda ab.' };
let plano = null; export const nombre = (f) => (!f ? '' : (!/^(Space|Numpad)/.test(f) && plano?.get(f)?.toUpperCase()) || NOMBRES[f] || f.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '));
/** La primera tecla que tenga una acción, por su nombre. */
export const rotulo = (id) => { const l = puestas.get(id); return nombre(l[0] || l[1]); };
navigator.keyboard?.getLayoutMap?.().then((m) => { plano = m; for (const f of alCambiar) f(); }).catch(() => {});
