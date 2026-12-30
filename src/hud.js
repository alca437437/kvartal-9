import { ZONAS } from './salud.js';
import { cuerpo, pintaCuerpo } from './encendidas.js';

const $ = (id) => document.getElementById(id);
$('figura').innerHTML = cuerpo;
const poner = (el, v) => { if (el.textContent !== v) el.textContent = v; };

export function aviso(txt) {
  const d = document.createElement('div'); d.textContent = txt; $('avisos').append(d);
  while ($('avisos').children.length > 4) $('avisos').firstChild.remove();
  setTimeout(() => { d.style.opacity = 0; }, 2800); setTimeout(() => d.remove(), 3400);
}

/** Lo que se oye gritar a los soldados, en búlgaro y traducido. */
let tVoz = 0;
export function voz(bg, es, dura = 2.3) { const d = $('voces'), l = document.createElement('div'), b = document.createElement('b'); b.textContent = bg; l.append(b, ' ' + es); d.append(l); while (d.children.length > 2) d.firstChild.remove(); clearTimeout(tVoz); setTimeout(() => { l.style.opacity = 0; }, dura * 1000); setTimeout(() => l.remove(), dura * 1000 + 600); }

/** «el control de X» → «Control de X». */
const sitio = (n) => n.replace(/^(el|la) /, '').replace(/^./, (c) => c.toUpperCase());
/** Al empezar: el número de ronda en una placa y por dónde se sale. Se va sola. */
let tEntra = 0;
export function entrada(ronda, salidas, lugar = '', dicen = '') { const e = $('entrada'); e.children[0].textContent = ronda; e.children[0].setAttribute('aria-label', `Ronda ${ronda}`); e.children[1].textContent = `${salidas.length > 1 ? 'Salidas' : 'Salida'}: ${salidas.map(sitio).join(' o ')}`; e.children[3].textContent = lugar; e.children[4].textContent = dicen; e.hidden = false; e.style.opacity = 1; clearTimeout(tEntra); tEntra = setTimeout(() => { e.style.opacity = 0; tEntra = setTimeout(() => { e.hidden = true; }, 800); }, dicen ? 10000 : 7000); }

let clave = '';
export function hud(jug, arma, { accion, punto, progreso, salidas, zona }) {
  const s = jug.salud;
  const k = Object.values(s.z).map((z) => `${Math.ceil(z.vida)}${+z.leve}${+z.grave}${+z.fractura}`).join() + (s.sinDolor > 0);
  if (k !== clave) {
    clave = k;
    pintaCuerpo($('figura'), s);
    const h = [];
    for (const id in s.z) { const z = s.z[id], n = ZONAS[id].nombre.toLowerCase(); if (z.grave) h.push(['grave', `Hemorragia grave: ${n}`]); if (z.leve) h.push(['leve', `Hemorragia leve: ${n}`]); if (z.fractura) h.push(['fractura', `Fractura: ${n}`]); }
    if (s.sinDolor > 0) h.push(['', 'Sin dolor']);
    $('heridas').innerHTML = h.map(([c, t]) => `<div class="${c}">${t}</div>`).join('');
  }
  $('aire').style.width = jug.aire + '%'; $('aire').style.background = jug.sinAire ? 'var(--averia)' : '';
  poner($('postura'), jug.alto < 1.3 ? 'Agachado' : jug.corriendo ? 'Corriendo' : '');
  $('punto').style.opacity = punto ? 0.85 : 0;
  $('accion').hidden = !accion; if (accion) poner($('accion').lastElementChild, accion);
  $('progreso').hidden = !progreso; if (progreso) { $('progreso').classList.toggle('manos', !!jug.cura); /* a un lado: en el centro taparía las manos */ poner($('progreso').firstElementChild, progreso[0]); $('progreso').querySelector('i').style.width = progreso[1] * 100 + '%'; }
  $('zona').hidden = !zona; if (zona) { poner($('zona').firstElementChild, zona.falta ? 'Zona batida' : 'Te están apuntando'); poner($('zona').lastElementChild, zona.falta ? `Vuelve al barrio: ${zona.falta}` : 'Vuelve al barrio o ponte a cubierto'); $('zona').classList.toggle('ya', !zona.falta); }
  $('salidas').hidden = !salidas; if (salidas) { $('entrada').hidden = true; const h = `<div class="reloj">${salidas.reloj}</div>` + salidas.lista.map((x) => `<div class="sitio"><span>${x.dist} m, ${x.rumbo}</span><span class="placa">${sitio(x.nombre)}</span></div>`).join(''); if ($('salidas').innerHTML !== h) $('salidas').innerHTML = h; }
  $('dano').style.opacity = Math.min(1, jug.dolor * 0.8 + Math.max(0, 0.45 - s.total / s.maximo) * 1.3);
}

export { $ };
