// La pantalla del inventario: equipo a la izquierda, lo que llevas en medio, el bote a la derecha y las teclas rápidas abajo.
// Los objetos son solo su icono; el nombre y los detalles salen al pasar el cursor. Aquí se dibuja y se arrastra; las reglas están en inventario.js.
import { OBJETOS, capacidad, esCargador, euros, valor, peso } from './objetos.js';
import { PUESTOS, TECLAS, tam } from './inventario.js';
import { escucha, rotulo } from './controles.js';
import { ZONAS } from './salud.js';
import { cuerpo, pintaCuerpo, tono } from './encendidas.js';
import { perfil } from './perfil.js';
import { quienLuego, faltaTodo, falta, quien, rechaza } from './reformas.js';
import { MEJORAS, nivelTope, precioMedico, precioCambio, venta, cuesta } from './partida.js';

const $ = (id) => document.getElementById(id), foto = (id) => `public/iconos/${id}.webp`, kg = (n) => n.toLocaleString('es-ES', { maximumFractionDigits: n < 0.1 ? 2 : 1 }) + ' kg';
const HUECOS = { auriculares: ['Auriculares', 2, 2, 'auriculares'], gafas: ['Gafas', 2, 2, 'gafas'], casco: ['Casco', 2, 2, 'casco'], blindaje: ['Blindaje', 3, 3, 'blindaje'], arma1: ['Arma principal', 5, 2, 'm4a4'], funda: ['Funda', 2, 2, 'polimero'], arma2: ['A la espalda', 5, 2, 'm4a4'], cuchillo: ['Vaina', 2, 2, 'cuchillo'] };
const LLEVAS = { chaleco: ['Chaleco táctico', 'chaleco'], bolsillos: ['Bolsillos'], mochila: ['Mochila', 'mochila'], segura: ['Caja segura', 'segura'] };
const tipo = (o) => { const d = OBJETOS[o.id]; return d.cura ? 'cura' : d.para || d.cap ? 'bala' : d.clase ? 'equipo' : 'valor'; };

// --- esqueleto ---
$('colEquipo').innerHTML = `<div class="puestos">${Object.entries(HUECOS).map(([s, [n, w, h, f]]) => `<div class="puesto" style="grid-area:${s}"><h3>${n}</h3><div class="hueco" data-s="${s}" style="--w:${w};--h:${h}"><img class="sombra" src="${foto(f)}" alt="" draggable="false"></div></div>`).join('')}</div>`;
$('colSalud').innerHTML = `${cuerpo}<div id="zonas"></div>`;
$('colLlevas').innerHTML = Object.entries(LLEVAS).map(([c, [n, f]]) => `<h3>${n}</h3><div class="fila">${f ? `<div class="bolsa"><img src="${foto(f)}" alt="" draggable="false"></div>` : ''}<div class="rejilla" data-c="${c}"></div></div>`).join('');
$('rapido').innerHTML = `<h3>Uso rápido</h3><div class="fila">${['1', '2', '3', ...TECLAS].map((t, i) => `<div class="tecla" data-k="${i}"><b>${t}</b></div>`).join('')}</div>`;
escucha(() => { for (const el of $('rapido').querySelectorAll('.tecla')) el.firstElementChild.textContent = rotulo('Digit' + ['1', '2', '3', ...TECLAS][el.dataset.k]); });
for (const id in OBJETOS) if (!OBJETOS[id].fijo) new Image().src = foto(id);

let X = null, acc = null, pend = null, arr = null, sobre = null, lado = 48, raton = { x: 0, y: 0 }; // X = { jug, arma, bote, inv }
const mapa = new WeakMap();
const abierta = () => !$('panel').hidden;
export const enlaza = (a) => { acc = a; };
let T = null; // la partida, si esto es la tienda
/** Abre el inventario como tienda (con la partida) o lo deja como siempre (null). */
export const tienda = (p) => { T = p; $('colTienda').hidden = $('siguiente').hidden = !p; $('volver').hidden = !!p; };
let E = null; // el trineo que va al sótano, si es eso lo que se está llenando
/** Abre el inventario con el trineo al lado, o lo deja como siempre (null). */
export const trineo = (b) => { E = b; $('siguiente').hidden = !b; $('volver').hidden = !!b; $('panel').classList.toggle('envio', !!b); $('cogerTodo').textContent = b ? 'Cargar lo que hace falta ahora' : 'Coger todo'; };
/** Lo que hace falta ahora mismo en el sótano, que lleva una casita. */
let hace = {};

// --- dibujo ---
function dibujo(o, oculto = false) {
  const b = document.createElement('button'), [w, h] = tam(o), [w0, h0] = OBJETOS[o.id].t; b.type = 'button'; b.className = `obj ${oculto ? 'oculto' : tipo(o)}`; b.style.cssText = `--w:${w};--h:${h}`; mapa.set(b, o);
  if (oculto) { b.setAttribute('aria-label', 'Sin registrar'); return b; }
  b.setAttribute('aria-label', OBJETOS[o.id].nombre); b.innerHTML = `<img src="${foto(o.id)}" alt="" draggable="false" style="--w0:${w0};--h0:${h0}"${o.g ? ' class="girado"' : ''}>`; if (hace[o.id] && !o.propio && !o.falta) b.append(Object.assign(document.createElement('i'), { className: 'casa' })); if (E && !E.objetos.includes(o) && rechaza(perfil.sotano, o, E.objetos)) b.classList.add('ajeno'); if (arr?.o === o) b.classList.add('lleva'); return b;
}
function rejilla(el, c) {
  const ancho = Math.max(...c.partes.map((P) => P[2] + P[0])), alto = Math.max(...c.partes.map((P) => P[3] + P[1])); el.style.cssText = `--w:${ancho};--h:${alto}`; mapa.set(el, c); let buscando = false;
  el.replaceChildren(...c.partes.map(([w, h, x, y], p) => { const d = document.createElement('div'); d.className = 'parte'; d.dataset.p = p; d.style.cssText = `--w:${w};--h:${h};--x:${x};--y:${y}`; return d; }));
  for (const o of c) { const b = dibujo(o, o.visto === false); b.style.setProperty('--x', o.x); b.style.setProperty('--y', o.y); if (o.visto === false && !buscando) { buscando = true; b.classList.add('buscando'); } el.children[o.p].append(b); }
}
function medida() { lado = Math.floor(Math.max(28, Math.min(64, (innerWidth - 170) / 22, (innerHeight - 300) / 11))); $('panel').style.setProperty('--c', lado + 'px'); }

export function pinta(jug, arma, bote, lados = []) {
  const inv = jug.inv, s = jug.salud; X = { jug, arma, bote, inv }; hace = falta(perfil.sotano); inv.abierto = bote?.objetos || null; arma.anota(); medida();
  for (const el of $('panel').querySelectorAll('.hueco')) { const o = inv.equipo[el.dataset.s]; el.querySelector('.obj')?.remove(); el.classList.toggle('puesta', !!o); if (o) el.append(dibujo(o)); }
  for (const c in LLEVAS) rejilla($('colLlevas').querySelector(`[data-c=${c}]`), inv[c]);
  pestanasCerca(bote, lados); $('colBote').hidden = !bote && !lados.length; for (const id of ['nombreBote', 'bote', 'cogerTodo']) $(id).hidden = !bote; if (bote) { $('nombreBote').textContent = bote.nombre; rejilla($('bote'), bote.objetos); $('cogerTodo').disabled = !bote.objetos.some((o) => o.visto !== false); }
  for (const el of $('rapido').querySelectorAll('.tecla')) { const k = +el.dataset.k, o = k < 3 ? inv.armas[k] : inv.rapido[k - 3] && { id: inv.rapido[k - 3] }; el.querySelector('.obj')?.remove(); if (o) { const b = dibujo({ id: o.id }); b.className = 'obj atajo'; b.style.cssText = '--w:1;--h:1'; mapa.set(b, k < 3 ? o : inv.del(o.id) || { id: o.id, falta: true }); b.classList.toggle('falta', k > 2 && !inv.del(o.id)); el.append(b); } }
  pintaCuerpo($('colSalud').querySelector('.cuerpo'), s);
  $('zonas').innerHTML = Object.keys(s.z).map((id) => { const z = s.z[id], m = ZONAS[id].max, e = [z.vida <= 0 && 'Inutilizada', z.grave && 'Hemorragia grave', z.leve && 'Hemorragia leve', z.fractura && 'Fractura'].filter(Boolean).join(', ');
    return `<div class="zona"><span>${ZONAS[id].nombre}</span><span>${Math.ceil(z.vida)} / ${m}</span><div class="barra"><i style="width:${(z.vida / m) * 100}%;background:${tono(z.vida / m)}"></i></div>${e ? `<em>${e}</em>` : ''}</div>`; }).join('');
  $('resumen').innerHTML = `<span>Vida <b>${Math.ceil(s.total)}</b> / ${s.maximo}</span><span>Peso <b>${kg(inv.peso)}</b></span>`;
  if (T) pintaTienda(); if (E) { $('siguiente').textContent = E.objetos.length ? 'Mandar el trineo y seguir' : 'Seguir sin mandar nada'; $('cogerTodo').disabled = !porCargar().length; } if (arr) marca(); else mira();
}
/** Lo que llevas que hace falta ahora, sin pasarse de lo que pide cada cosa. */
function porCargar() { const q = { ...hace }; for (const o of E.objetos) q[o.id]--; return X.inv.todo.filter((o) => q[o.id] > 0 && !rechaza(perfil.sotano, o, E.objetos) && q[o.id]--); }
/** Los cuerpos y lo que haya por el suelo al alcance de la mano: se pasa de uno a otro sin cerrar. Con uno solo ya abierto no hace falta. */
function pestanasCerca(bote, l) {
  X.lados = l; const c = $('cerca'); c.hidden = l.length < 2 && !!bote; if (c.hidden) return c.replaceChildren(); if (c.children.length !== l.length) c.replaceChildren(...l.map(() => Object.assign(document.createElement('button'), { type: 'button' })));
  l.forEach((b, i) => { const e = c.children[i], n = b.nombre.replace(/^Cuerpo de /, ''); if (e.textContent !== n) e.textContent = n; e.setAttribute('aria-pressed', b === bote); e.classList.toggle('vacio', !b.objetos.length); e.title = b.nombre + (b.objetos.length ? '' : ', vacío'); e.onclick = () => { e.blur(); if (b !== X.bote) acc.otro(b); }; });
}
const otroLado = (n) => { const l = X.lados || []; if (l.length > (X.bote ? 1 : 0)) acc.otro(l[(l.indexOf(X.bote) + n + l.length + (X.bote ? 0 : n < 0 ? 1 : 0)) % l.length]); };
/** Lo que se vende: el icono solo, y el precio debajo. */
function oferta(o, precio, llega) {
  const d = document.createElement('div'), b = document.createElement('button'), e = document.createElement('span'), m = MEJORAS[o.mejora]; d.className = 'oferta'; b.type = 'button'; mapa.set(b, o);
  const [w0, h0] = m ? [1.7, 1.7] : OBJETOS[o.id].t, k = Math.min(1, 1.8 / Math.max(w0, h0)); b.className = `obj ${m ? 'equipo' : tipo(o)}`; b.setAttribute('aria-label', (m || OBJETOS[o.id]).nombre); b.innerHTML = `<img src="${foto(m ? m.foto : o.id)}" alt="" draggable="false" style="--w0:${w0 * k};--h0:${h0 * k}">`;
  if (m) { const n = T.mejoras[o.mejora] || 0, p = document.createElement('i'); p.className = 'niveles'; for (let i = 0; i < nivelTope(o.mejora); i++) p.append(Object.assign(document.createElement('u'), { className: i < n ? 'si' : '' })); d.append(p); }
  b.disabled = !!o.vendido; d.classList.toggle('vendido', !!o.vendido); d.classList.toggle('caro', !llega && !o.vendido); e.textContent = o.vendido ? (T.sitio.panel.gratis ? (o.tuyo ? 'Tuyo' : 'Se queda') : 'Vendido') : precio ? euros(precio) : 'Gratis'; d.prepend(b); d.append(e); return d;
}
function pintaTienda() {
  const S = T.sitio, din = T.dinero, n = S.gratis; $('dinero').textContent = S.panel.gratis ? S.nombre : euros(din); $('dinero').classList.toggle('lugar', !!S.panel.gratis);
  $('ganado').textContent = S.panel.gratis ? (n ? `Puedes llevarte ${n === 1 ? 'una cosa' : `${n} cosas`}` : 'Ya has cogido lo tuyo') : S.rebaja < 1 ? `Todo un ${Math.round(100 - S.rebaja * 100)} % más barato` : ''; $('rotulo').textContent = S.panel.bg; $('servicios').hidden = !S.panel.servicios; $('vende').textContent = S.panel.vende ? 'Suelta aquí lo que quieras vender' : 'Suelta aquí lo que quieras dejar'; $('mejoras').hidden = !T.oferta.mejoras.length && !S.panel.servicios; $('genero').hidden = !T.oferta.cosas.length;
  const llena = (l) => { while (l.length % 5) l.push(Object.assign(document.createElement('div'), { className: 'oferta' })); return l; }; /* la balda llega de lado a lado */ $('mejoras').replaceChildren(...llena(T.oferta.mejoras.map((o) => { const c = cuesta(T, o); return oferta(o, c, din >= c); }))); $('genero').replaceChildren(...llena(T.oferta.cosas.map((o) => { const c = cuesta(T, o); return oferta(o, c, din >= c); })));
  const m = precioMedico(T, X.jug.salud), c = precioCambio(T); $('medico').textContent = m ? `Médico, ${euros(m)}` : 'Médico: estás entero'; $('medico').disabled = !m || din < m; $('otroGenero').textContent = `Ver otras cosas, ${euros(c)}`; $('otroGenero').disabled = din < c; $('siguiente').textContent = 'Volver a la calle';
}

// --- nombre al pasar el cursor ---
function detalles(o) {
  if (o.mejora) { const m = MEJORAS[o.mejora], n = T.mejoras[o.mejora] || 0, l = []; if (n) l.push(`Ahora: ${m.ayuda(m.por[n - 1]).replace(/^./, (c) => c.toLowerCase())}`); if (n < m.por.length) l.push(o.vendido ? 'Más, en otra tienda' : `Nivel ${n + 1}: ${m.ayuda(m.por[n]).replace(/^./, (c) => c.toLowerCase())}`); return l; }
  const d = OBJETOS[o.id], l = [], e = o.estado;
  if (o.falta) return ['No te queda ninguno'];
  if (d.cap) l.push(`${o.balas} de ${d.cap} balas`);
  if (d.para) l.push(d.para.every((c) => OBJETOS[c].fijo) ? `${o.balas} cartuchos. Se meten uno a uno con la R` : `${o.balas} balas. Suéltala sobre un cargador para llenarlo`);
  if (e) l.push((e.cargador ? `${e.cargador.balas} de ${capacidad(e.cargador.id)} balas` : 'Sin cargador') + (e.recamara ? ' y una en la recámara' : ', recámara vacía'));
  if (d.ayuda) l.push(d.ayuda); if (!T || !o.oferta) { const no = E && !E.objetos.includes(o) ? rechaza(perfil.sotano, o, E.objetos) : ''; if (no) l.push(no); else if (hace[o.id] && !o.propio) l.push(`Hace falta en el sótano: ${quien(perfil.sotano, o.id).join(', ').toLowerCase()}`); else if (!o.propio && faltaTodo(perfil.sotano)[o.id]) l.push(`Hará falta más adelante en el sótano: ${quienLuego(perfil.sotano, o.id).join(', ').toLowerCase()}`); } if (o.carga !== undefined) l.push(`Le quedan ${Math.round(o.carga)} de ${d.carga}`);
  l.push(T ? (o.oferta ? kg(peso([o])) : T.sitio.panel.vende ? `${kg(peso([o]))}. Te dan ${euros(venta(o))}` : kg(peso([o]))) : `${kg(peso([o]))}, ${euros(valor([o]))}`); return l;
}
const quita = () => { sobre = null; $('nombre').hidden = true; };
function mira() {
  const b = abierta() && !arr && !$('opc').children.length && document.elementFromPoint(raton.x, raton.y)?.closest?.('#panel .obj'); if (!b) return quita(); const o = mapa.get(b), n = $('nombre'), oculto = b.classList.contains('oculto');
  sobre = oculto ? null : o; n.innerHTML = '<b></b>'; n.firstChild.textContent = oculto ? 'Sin registrar' : (MEJORAS[o.mejora] || OBJETOS[o.id]).nombre; if (!oculto) for (const t of detalles(o)) n.append(Object.assign(document.createElement('span'), { textContent: t }));
  n.hidden = false; const r = n.getBoundingClientRect(); n.style.left = Math.min(raton.x + 16, innerWidth - r.width - 8) + 'px'; n.style.top = (raton.y + 20 + r.height > innerHeight - 8 ? raton.y - r.height - 12 : raton.y + 20) + 'px';
}

// --- arrastrar ---
function empieza(o, dx, dy) { quita(); arr = { o, g: !!o.g, dx, dy }; fantasma(); for (const b of $('panel').querySelectorAll('.obj:not(.atajo)')) if (mapa.get(b) === o) b.classList.add('lleva'); marca(); }
function fantasma() { const { o, g } = arr, b = dibujo({ id: o.id, g }), f = $('fantasma'); f.style.setProperty('--c', lado + 'px'); f.replaceChildren(b); f.hidden = false; f.style.left = raton.x - arr.dx * lado + 'px'; f.style.top = raton.y - arr.dy * lado + 'px'; }
/** Qué pasaría al soltar aquí. */
function destino() {
  const { o, g, dx, dy } = arr, el = document.elementFromPoint(raton.x, raton.y), q = el?.closest?.('.obj:not(.atajo)'), b = q && mapa.get(q), pte = el?.closest?.('.parte'), hue = el?.closest?.('.hueco'), tec = el?.closest?.('.tecla'), ven = T && el?.closest?.('#colTienda');
  if (ven) return { vende: true, el: ven, bien: true };
  if (b && b !== o && b.visto !== false && OBJETOS[o.id].para) { if (OBJETOS[o.id].para.includes(b.id)) return { llena: b, el: q, bien: b.balas < capacidad(b.id) }; if (b.id === o.id) return { junta: b, el: q, bien: b.balas < OBJETOS[b.id].tope }; }
  if (pte) { const c = mapa.get(pte.parentElement), p = +pte.dataset.p, r = pte.getBoundingClientRect(), [w, h] = tam(o, g), P = c.partes[p], aj = (v, m) => Math.max(0, Math.min(Math.max(0, m), Math.round(v))); const x = aj((raton.x - r.left) / lado - dx, P[0] - w), y = aj((raton.y - r.top) / lado - dy, P[1] - h); return { c, p, x, y, g, w: Math.min(w, P[0]), h: Math.min(h, P[1]), pte, bien: c.libre(o, p, x, y, g) }; }
  if (hue) return { s: hue.dataset.s, el: hue, bien: X.inv.admite(hue.dataset.s, o) };
  if (tec) { const k = +tec.dataset.k - 3; return { k, el: tec, bien: k >= 0 && !!OBJETOS[o.id].cura }; }
  return T || E || el?.closest?.('.marco, #pestanas, #volver') ? null : { suelo: true, bien: true };
}
function marca() {
  $('panel').querySelectorAll('.marca').forEach((m) => m.remove()); $('panel').querySelectorAll('.si, .no').forEach((m) => m.classList.remove('si', 'no')); const d = arr && destino(); if (!d) return; const k = d.bien ? 'si' : 'no';
  if (d.pte) { const m = document.createElement('div'); m.className = `marca ${k}`; m.style.cssText = `--x:${d.x};--y:${d.y};--w:${d.w};--h:${d.h}`; d.pte.append(m); } else d.el?.classList.add(k); $('fantasma').classList.toggle('fuera', !!d.suelo);
}
export function cancela() { pend = arr = null; $('fantasma').hidden = true; $('fantasma').replaceChildren(); $('opc').replaceChildren(); quita(); $('panel').querySelectorAll('.lleva').forEach((b) => b.classList.remove('lleva')); marca(); }
function suelta() {
  const d = destino(), { o } = arr; cancela(); if (!d || acc.ocupado(o) || (d.llena && acc.ocupado(d.llena))) return acc.cambia(false); if (!d.bien) return acc.cambia(false); if (d.vende) return acc.vende(o);
  if (d.llena) acc.llena(o, d.llena); else if (d.junta) { X.inv.junta(o, d.junta); if (o.balas <= 0) X.inv.saca(o); acc.cambia(); } else if (d.suelo) acc.tirar(o); else if (d.k !== undefined) asigna(d.k, o); else { if (d.s && X.inv.equipo[d.s] && acc.ocupado(X.inv.equipo[d.s])) return acc.cambia(false); acc.cambia(X.inv.mueve(o, d)); }
}
function asigna(k, o) { const r = X.inv.rapido, i = r.indexOf(o.id); if (i >= 0) r[i] = null; r[k] = o.id; acc.cambia(); }
const rapida = (o) => { if (acc.ocupado(o)) return; if (T) return acc.vende(o); if (E && !E.objetos.includes(o)) { const no = rechaza(perfil.sotano, o, E.objetos); if (no) return acc.aviso(no); } const bien = X.inv.traspasa(o); if (!bien) acc.aviso('No cabe'); acc.cambia(bien); };

// --- menú del botón derecho ---
function opciones(o) {
  const inv = X.inv, d = inv.donde(o), def = OBJETOS[o.id], suyo = d.c && d.c === inv.abierto, l = T ? [[T.sitio.panel.vende ? `Vender por ${euros(venta(o))}` : 'Dejar aquí', () => acc.vende(o)]] : [];
  if (def.cura && !suyo) l.push(['Usar', () => acc.usar(o)]); if (def.para && !suyo && !def.para.every((c) => OBJETOS[c].fijo)) l.push(['Llenar cargadores', () => acc.llena(o)]);
  if (def.clase && !d.s) { const s = inv.puestoLibre(o) || Object.keys(PUESTOS).find((q) => inv.admite(q, o)); l.push([inv.equipo[s] ? 'Cambiar por el puesto' : 'Equipar', () => { if (acc.ocupado(o) || (inv.equipo[s] && acc.ocupado(inv.equipo[s]))) return; const b = inv.mueve(o, { s }); if (!b) acc.aviso('No cabe'); acc.cambia(b); }]); }
  if (suyo) l.push(['Coger', () => rapida(o)]); else if (inv.abierto) l.push([E ? 'Mandar al sótano' : 'Dejar aquí', () => rapida(o)]); else if (d.s && !T) l.push(['Guardar', () => rapida(o)]);
  if (!T && !E && !(suyo && X.bote.suelo)) l.push(['Tirar al suelo', () => { if (!acc.ocupado(o)) acc.tirar(o); }]);
  const m = $('opc'); quita(); m.replaceChildren(...l.map(([t, f]) => Object.assign(document.createElement('button'), { type: 'button', textContent: t, onclick: () => { m.replaceChildren(); f(); } }))); const r = m.getBoundingClientRect(); m.style.left = Math.min(raton.x, innerWidth - r.width - 8) + 'px'; m.style.top = Math.min(raton.y, innerHeight - r.height - 8) + 'px';
}

const pon = (e) => { raton = { x: e.clientX, y: e.clientY }; };
addEventListener('pointerdown', (e) => {
  if (!abierta()) return; pon(e); if (e.target.closest?.('#opc')) return; $('opc').replaceChildren(); const b = e.target.closest?.('#panel .obj'); if (arr) { if (e.button === 2) { cancela(); } return; } if (!b || b.classList.contains('oculto')) return;
  const o = mapa.get(b); if (b.classList.contains('atajo')) { if (e.button === 2 && +b.parentElement.dataset.k > 2) { X.inv.rapido[b.parentElement.dataset.k - 3] = null; acc.cambia(); } return; }
  if (o.oferta || o.mejora) { if (!e.button && !b.disabled) acc.compra(o); return; }
  if (e.button === 2) return opciones(o); if (e.button) return; if (e.ctrlKey) return rapida(o);
  const [w, h] = tam(o), r = b.getBoundingClientRect(); pend = { o, x: e.clientX, y: e.clientY, dx: (e.clientX - (r.left + r.width / 2)) / lado + w / 2, dy: (e.clientY - (r.top + r.height / 2)) / lado + h / 2 };
});
addEventListener('pointermove', (e) => { if (!abierta()) return; pon(e); if (pend && Math.hypot(e.clientX - pend.x, e.clientY - pend.y) > 4) { const p = pend; pend = null; if (acc.ocupado(p.o)) return; empieza(p.o, p.dx, p.dy); } if (arr) { fantasma(); marca(); } else mira(); });
addEventListener('pointerup', (e) => { if (!abierta()) return; pon(e); pend = null; if (arr && e.button === 0) suelta(); });
addEventListener('pointercancel', () => { if (abierta()) cancela(); }); addEventListener('blur', () => { if (abierta()) cancela(); }); addEventListener('resize', () => { if (abierta() && X) { cancela(); acc.cambia(false); } });
$('panel').addEventListener('dragstart', (e) => e.preventDefault());
$('panel').addEventListener('focusin', (e) => { const b = e.target.closest('.obj'); if (b && b.matches(':focus-visible')) { const r = b.getBoundingClientRect(); raton = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; mira(); } });
for (const b of $('pestanas').children) b.onclick = () => { for (const q of $('pestanas').children) q.setAttribute('aria-selected', q === b); $('colEquipo').hidden = b.dataset.p !== 'equipo'; $('colSalud').hidden = b.dataset.p !== 'salud'; b.blur(); };
$('cogerTodo').onclick = () => { if (E) { let n = 0; for (const o of porCargar()) if (X.inv.traspasa(o)) n++; if (porCargar().length) acc.aviso('No cabe todo en el trineo'); acc.cambia(n > 0); $('cogerTodo').blur(); return; } let falta = false, n = 0; for (const o of [...X.bote.objetos]) if (o.visto !== false) X.inv.traspasa(o) ? n++ : (falta = true); if (falta) acc.aviso('No te cabe todo'); acc.cambia(n > 0); $('cogerTodo').blur(); };
$('volver').onclick = () => acc.cerrar();
$('siguiente').onclick = () => acc.siguiente(); $('medico').onclick = () => acc.medico(); $('otroGenero').onclick = () => acc.cambiaGenero();
$('colTienda').addEventListener('keydown', (e) => { const b = e.target.closest('.oferta .obj'); if (b && (e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); const i = [...$('colTienda').querySelectorAll('.oferta .obj')].indexOf(b); acc.compra(mapa.get(b)); $('colTienda').querySelectorAll('.oferta .obj')[i]?.focus(); } });

/** Teclas con el inventario abierto, ya traducidas a las de fábrica (controles.js): R gira lo que arrastras; 4 a 0 asignan lo que tienes bajo el cursor; Q y E pasan al cuerpo de al lado. */
export function tecla(e) {
  if (!e.code) return;
  if (e.code === 'KeyR' && arr) { const { dx, dy } = arr; Object.assign(arr, { g: !arr.g, dx: dy, dy: dx }); fantasma(); marca(); return; }
  if (e.code === 'Escape' && (arr || $('opc').children.length)) return cancela(); if (e.code === 'Escape') return acc.cerrar();
  if (!arr && !T && (e.code === 'KeyQ' || e.code === 'KeyE')) return otroLado(e.code === 'KeyQ' ? -1 : 1);
  const k = TECLAS.indexOf(e.code.replace('Digit', '')); if (k >= 0 && sobre && !sobre.falta && OBJETOS[sobre.id]?.cura && !sobre.oferta && X.inv.donde(sobre)?.c !== X.inv.abierto) asigna(k, sobre);
}
