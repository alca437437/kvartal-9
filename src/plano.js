// Cómo se ve el plano entre rondas y lo que pasa en las paradas sin baldas. Cada sitio es un bloque, y lo que hay dentro se lee en sus ventanas encendidas, como el título del juego.
// Las reglas están en camino.js; aquí solo se dibuja y se elige.
import { clase, salidas, previsto, donde } from './camino.js';
import { oleada, tienes } from './partida.js';
import { OBJETOS, ARMAS, euros } from './objetos.js';

const $ = (id) => document.getElementById(id), azar = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const DIBUJO = {
  tienda: '0011100 0100010 1111111 1111111 1111111 1111111 0111110', atajo: '1001000 0100100 0010010 0001001 0010010 0100100 1001000', armero: '0000000 1111111 1111110 1101000 1110000 1100000 1100000',
  taller: '0111110 0111111 0111110 0001000 0001000 0001000 0001000', alijo: '0000000 1111111 1000001 1111111 1001001 1000001 1111111', refugio: '0001000 0011000 0011100 0110110 1100011 1100011 0111110', incognita: '0111110 1100011 0000011 0001110 0001100 0000000 0001100',
  vigilado: '0000000 0011100 0100010 1011101 0100010 0011100 0000000', ventisca: '1001001 0101010 0011100 1111111 0011100 0101010 1001001', mercancia: '0011100 0010100 0011100 1110111 1010101 1110111 0000000', control: '0001000 0001000 1111111 0111110 0011100 0110110 1100011', apagon: '0000000 0000000 0000000 0000010 0000000 0000000 0000000',
};
/** Un bloque con su dibujo en las ventanas. Los barrios corrientes tienen luces sueltas, y son más altos que las paradas. */
export function bloque(tipo, barrio = false, s = 1) {
  const F = DIBUJO[tipo]?.split(' '), alto = barrio ? 9 : 7, tono = clase({ tipo, ronda: barrio ? 1 : 0 })?.peligro ? 'peligro' : tipo === 'ventisca' ? 'frio' : ''; let l = '';
  for (let y = 0; y < alto; y++) for (let x = 0; x < 7; x++) { const si = F ? F[y]?.[x] === '1' : azar(x * 13 + y * 7 + s * 31) < 0.34; l += `<rect x="${x * 10 + 6.5}" y="${y * 10 + 11.5}" width="7" height="7"${si ? ' class="luz"' : ''}/>`; }
  return `<svg class="bloque ${tono}" viewBox="0 0 80 ${alto * 10 + 16}" aria-hidden="true"><path class="muro" d="M2 6H78V${alto * 10 + 16}H2Z"/><path class="nieve" d="M0 8V5Q0 2 4 2.6 12 .4 22 2 34 .2 45 1.8 57 .3 66 2.2 74 .6 78 2.6 80 3 80 5V8Q70 6.4 60 8 48 9.6 38 7.6 24 6.6 14 8.6 6 7 0 8Z"/>${l}</svg>`;
}

let P = null, ir = null, andando = false; // P = { p, jug }
const boton = (f, i) => $('sitios').querySelector(`[data-f="${f}"][data-i="${i}"]`);
/** Enseña el plano. `elige(f, i)` se llama cuando ya has llegado andando al sitio. */
export function abre(p, jug, elige) { P = { p, jug }; ir = elige; andando = false; $('plano').hidden = false; pinta(); }
export function cierra() { $('plano').hidden = true; P = null; }
export const abierto = () => !!P;

function pinta() {
  const { p, jug } = P, { filas, f, i } = p.plano, libres = salidas(p), aqui = donde(p), g = p.ganado, s = jug.salud, fila = (t, v) => (v ? `<span>${t}</span><span>+${euros(v)}</span>` : ''), arma = ARMAS[tienes(jug.inv) - 1];
  $('pDinero').textContent = euros(p.dinero); $('pTitulo').textContent = aqui.ronda ? `Ronda ${p.superadas} superada` : `Ronda ${p.ronda}: elige el barrio`;
  $('pGanado').innerHTML = aqui.ronda && g ? fila('Por la ronda', g.ronda) + fila(`${g.muertos} ${g.muertos === 1 ? 'baja' : 'bajas'}`, g.bajas) + fila(`Botín vendido (${g.piezas})`, g.botin) + (g.guardadas ? `<span>Guardado para el sótano</span><span>${g.guardadas} ${g.guardadas === 1 ? 'cosa' : 'cosas'}</span>` : '') : '';
  $('pEstado').textContent = `Vida ${Math.ceil(s.total)} de ${s.maximo}. ${arma ? OBJETOS[arma].nombre : 'Solo la pistola'}.`;
  $('sitios').replaceChildren(...filas.flatMap((F, a) => F.map((n, b) => {
    const c = clase(n), e = document.createElement('button'), libre = libres.some(([x, y]) => x === a && y === b), hecho = p.plano.hecho.some(([x, y]) => x === a && y === b);
    e.type = 'button'; e.className = `parada${n.ronda ? ' barrio' : ''}${libre ? ' libre' : ''}${hecho ? ' hecho' : ''}${a === f && b === i ? ' aqui' : ''}`; e.dataset.f = a; e.dataset.i = b; e.style.left = `${(a + 0.5) / filas.length * 100}%`; e.style.top = `${(b + 0.5) / F.length * 100}%`;
    e.innerHTML = `${bloque(n.tipo, !!n.ronda, a * 7 + b)}${n.ronda ? `<b>${n.ronda}</b>` : ''}<span>${c.nombre}</span>`; e.setAttribute('aria-disabled', !libre); e.tabIndex = libre ? 0 : -1; e.setAttribute('aria-label', `${c.nombre}${n.ronda ? `, ronda ${n.ronda}` : ''}. ${c.ayuda}`);
    e.onfocus = () => explica(n); e.onpointerenter = (ev) => { if (ev.movementX || ev.movementY || !e.parentElement.contains(document.activeElement)) explica(n); }; e.onpointerleave = () => explica(null); e.onclick = () => { if (libre) camina(a, b); }; return e;
  }))); calles(); explica(null);
}
/** Las calles entre bloques, y las pisadas por donde has venido. */
function calles() {
  if (!P) return; const { filas, hecho, f, i } = P.p.plano, R = $('sitios').getBoundingClientRect(), S = $('calles'), pto = (a, b, lado) => { const r = boton(a, b).querySelector('svg').getBoundingClientRect(); return [(lado > 0 ? r.right : r.left) - R.left + lado * 3, r.bottom - R.top - Math.min(22, r.height * 0.3)]; }, l = [];
  S.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
  filas.forEach((F, a) => F.forEach((n, b) => n.sale.forEach((c) => { const [x0, y0] = pto(a, b, 1), [x1, y1] = pto(a + 1, c, -1), m = (x0 + x1) / 2, k = hecho.findIndex(([x, y]) => x === a && y === b), pisada = k >= 0 && hecho[k + 1]?.[0] === a + 1 && hecho[k + 1][1] === c, libre = a === f && b === i; l.push([pisada ? 2 : libre ? 1 : 0, `<path data-c="${a}-${b}-${c}" class="${pisada ? 'pisada' : libre ? 'libre' : ''}" d="M${x0.toFixed(1)} ${y0.toFixed(1)}C${m.toFixed(1)} ${y0.toFixed(1)} ${m.toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}"/>`]); })));
  l.sort((a, b) => a[0] - b[0]); S.innerHTML = l.map((q) => q[1].replace(/class="[^"]*"/, 'class="calzada"').replace(/data-c="[^"]*"/, '')).join('') + l.map((q) => q[1]).join('');
}
function explica(n) {
  if (!P || andando) return; const { p } = P, el = $('pDetalle'), q = previsto(p); if (!n) { el.innerHTML = '<b></b><span></span>'; el.children[0].textContent = donde(p).ronda ? 'Elige a dónde vas ahora' : 'Elige por qué barrio sigues'; el.children[1].textContent = q ? `En la ronda que viene: ${q}.` : 'Solo puedes ir a los sitios a los que llega una calle desde donde estás.'; return; }
  const c = clase(n); el.innerHTML = '<b></b><span></span>'; el.children[0].textContent = n.ronda ? `${c.nombre}, ronda ${n.ronda}${n.lugar ? `. ${n.lugar}` : ''}` : c.nombre; let t = `${c.ayuda}.`;
  if (n.ronda && n.ronda === p.ronda) { const o = oleada(n.ronda, c, p.ajuste), k = o.escuadras.reduce((a, b) => a + b, 0) + o.casa; t += ` En total, ${k} soldados y ${o.tiradores} ${o.tiradores === 1 ? 'francotirador' : 'francotiradores'}.`; } el.children[1].textContent = t;
}
/** Se ven las pisadas hasta el sitio y luego se entra. */
function camina(f, i) {
  if (andando || !P) return; const de = P.p.plano, c = $('calles').querySelector(`path[data-c="${de.f}-${de.i}-${i}"]`); andando = true; boton(f, i).classList.add('va'); const fin = () => { const g = ir; g(f, i); }; if (!c || matchMedia('(prefers-reduced-motion: reduce)').matches) return fin();
  const L = c.getTotalLength(), n = Math.max(4, Math.round(L / 11)), g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'huellas'); $('calles').append(g); let k = 0;
  const paso = () => { if (!P) return; if (k >= n) return fin(); const q = c.getPointAtLength((k + 0.5) / n * L), h = c.getPointAtLength(Math.min(L, (k + 0.6) / n * L)), a = Math.atan2(h.y - q.y, h.x - q.x), s = k % 2 ? 3 : -3, e = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse'); e.setAttribute('rx', 3.4); e.setAttribute('ry', 1.7); e.setAttribute('transform', `translate(${q.x - Math.sin(a) * s} ${q.y + Math.cos(a) * s}) rotate(${a * 57.3})`); g.append(e); k++; setTimeout(paso, 420 / n); }; paso();
}
/** Flechas para pasar de un sitio a otro; Intro entra. */
export function tecla(e) {
  if (!P || andando) return; const l = salidas(P.p), v = l.findIndex(([f, i]) => boton(f, i) === document.activeElement), d = ['ArrowDown', 'ArrowRight', 'KeyS', 'KeyD'].includes(e.code) ? 1 : ['ArrowUp', 'ArrowLeft', 'KeyW', 'KeyA'].includes(e.code) ? -1 : 0, k = /^Digit[1-4]$/.test(e.code) ? +e.code.slice(5) - 1 : -1;
  if (k >= 0 && l[k]) { e.preventDefault(); return boton(l[k][0], l[k][1]).focus(); } if (d) { e.preventDefault(); const [f, i] = l[v < 0 ? (d > 0 ? 0 : l.length - 1) : (v + d + l.length) % l.length]; boton(f, i).focus(); }
}
new ResizeObserver(() => { if (P && !andando) calles(); }).observe($('sitios'));

/** Una parada con opciones. `elige(o)` devuelve lo que pasa, contado; `fin` = volver al plano; `mas` = algo que se puede hacer además de la opción que se escoja. */
export function cuenta(S, tipo, elige, fin, mas = null) {
  $('suceso').hidden = false; $('sDibujo').innerHTML = bloque(tipo); $('sTitulo').textContent = S.titulo; $('sTexto').textContent = S.texto;
  $('sOpciones').replaceChildren(...S.opciones.map((o) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'suave'; b.disabled = !!o.no; b.innerHTML = '<b></b><span></span>'; b.children[0].textContent = o.t; b.children[1].textContent = o.no || o.nota; b.onclick = () => { $('sTexto').textContent = elige(o); const s = document.createElement('button'); s.type = 'button'; s.className = 'placa'; s.textContent = 'Volver a la calle'; s.onclick = () => { $('suceso').hidden = true; fin(); }; $('sOpciones').replaceChildren(s); s.focus({ focusVisible: false }); if (mas) $('sOpciones').append(otra()); }; return b; }));
  /* aparte de las demás: no gasta el tiempo que hay */ const otra = () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'suave aparte'; b.innerHTML = '<b></b><span></span>'; b.children[0].textContent = mas.t; b.children[1].textContent = mas.no || mas.nota; b.disabled = !!mas.no; b.onclick = () => mas.hace((no) => { mas.no = b.children[1].textContent = no; b.disabled = true; }); return b; }; if (mas) $('sOpciones').append(otra());
}
