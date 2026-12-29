// La tienda de pinturas del menú: la pieza de verdad girando en un fondo liso, y debajo las pinturas. Se paga con las monedas de las partidas.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { PINTURAS, PIEZAS, pon } from './pinturas.js';
import { perfil, salva } from './perfil.js';
import { crearPistola } from './pistolas.js';
import { guante } from './manos.js';

const $ = (id) => document.getElementById(id), escena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.01, 20), eje = new THREE.Group(); escena.add(eje); escena.background = new THREE.Color(0x141f2c);
const luz = new THREE.DirectionalLight(0xfff0dc, 3.4), otra = new THREE.DirectionalLight(0xb9d2ff, 3); luz.position.set(-2, 3, 3); otra.position.set(3, 1.5, -3); escena.add(luz, otra, new THREE.HemisphereLight(0xdfe6ea, 0x3a3630, 1.1));
let pieza = 'm4a4', vista = null, giro = 0.55, alza = 0.12, arrastra = null, quieta = 0, modelos = {}, foto = {}, R = null, tipoPistola = 'polimero', tipoFusil = 'm4a4', suena = () => {};

export const clave = (p, id) => `${p}:${id}`;
/** Pone en el arma y los guantes lo que tengas elegido. */
export const viste = () => { for (const p in PIEZAS) { const id = perfil.puestas[p]; pon(p, id && perfil.pinturas.includes(clave(p, id)) ? id : null); } };

function modelo(p) {
  const k = p === 'pistola' ? tipoPistola : p === 'm4a4' ? tipoFusil : p; if (modelos[k]) return modelos[k]; const g = new THREE.Group(), d = new THREE.Group(); g.add(d);
  if (p === 'guantes') for (const [l, s] of [['i', -1], ['d', 1]]) { const m = guante(l), h = new THREE.Group(); h.add(m); d.add(h); h.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(h, true), c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()); m.position.sub(c); h.scale.setScalar(0.2 / Math.max(t.x, t.y, t.z)); h.userData.lado = s; }
  else d.add(crearPistola(k).grupo);
  if (p === 'guantes') { d.children.forEach((h) => { h.rotation.set(Math.PI / 2, 0, h.userData.lado * 0.12); h.position.x = h.userData.lado * 0.075; }); }
  d.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(d, true), c = b.getCenter(new THREE.Vector3()); d.position.sub(c); g.userData.r = b.getSize(new THREE.Vector3()).length() / 2; g.traverse((o) => { o.frustumCulled = false; }); return (modelos[k] = g);
}
function coloca(p, a = 1.78, lejos = 1) { const g = modelo(p); eje.clear(); eje.add(g); const h = p === 'guantes' ? 1.25 : 1; cam.aspect = a; cam.position.set(0, 0, (g.userData.r * h * lejos) / Math.tan((cam.fov * Math.PI) / 360) / Math.min(1.25, Math.max(0.6, a * 0.75))); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); }
const orienta = (g, a) => eje.rotation.set(a, g, 0, 'XYZ');

/** Icono de cada pintura: la pieza fotografiada en una esquina del lienzo. */
function fotografia(p) {
  const k = p === 'pistola' ? tipoPistola : p === 'm4a4' ? tipoFusil : p; if (foto[k]) return foto[k]; const W = 216, H = 132, l = {}, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), tam = R.getSize(new THREE.Vector2()), q = R.getPixelRatio(), f = escena.background, w = W / q, h = H / q; escena.background = null;
  R.setRenderTarget(null); R.setViewport(0, 0, w, h); R.setScissor(0, 0, w, h); R.setScissorTest(true); const col = new THREE.Color(); R.getClearColor(col); const al = R.getClearAlpha(); R.setClearColor(0x1f2c3b, 1); coloca(p, W / H, p === 'm4a4' ? 0.66 : p === 'guantes' ? 0.8 : 0.78); orienta(p === 'guantes' ? 0.1 : Math.PI / 2 + 0.2, 0.08);
  for (const id of [null, ...PIEZAS[p].de]) { pon(p, id); R.clear(); R.render(escena, cam); x.drawImage(R.domElement, 0, R.domElement.height - H, W, H, 0, 0, W, H); l[id] = c.toDataURL('image/webp', 0.9); }
  R.setScissorTest(false); R.setViewport(0, 0, tam.x, tam.y); R.setClearColor(col, al); escena.background = f; return (foto[k] = l);
}

const tuya = (id) => !id || perfil.pinturas.includes(clave(pieza, id)), puesta = (id) => (perfil.puestas[pieza] || null) === id;
function pinta() {
  $('vMonedas').textContent = `${perfil.monedas} ${perfil.monedas === 1 ? 'moneda' : 'monedas'}`; for (const b of $('vPiezas').children) b.setAttribute('aria-selected', b.dataset.p === pieza); const f = fotografia(pieza); pon(pieza, vista);
  $('vMuestras').replaceChildren(...[null, ...PIEZAS[pieza].de].map((id) => {
    const d = document.createElement('div'), b = document.createElement('button'), t = document.createElement('span'); d.className = 'muestra' + (puesta(id) ? ' puesta' : '') + (id === vista ? ' vista' : ''); b.type = 'button'; b.dataset.id = id || ''; b.setAttribute('aria-label', id ? PINTURAS[id].nombre : 'De fábrica'); b.innerHTML = `<img src="${f[id]}" alt="" draggable="false">`;
    b.onclick = () => { vista = id; suena(); pinta(); $('vMuestras').querySelector(`[data-id="${id || ''}"]`).focus({ preventScroll: true }); }; t.textContent = puesta(id) ? 'Puesta' : tuya(id) ? 'Tuya' : PINTURAS[id].precio; if (!tuya(id)) t.className = perfil.monedas < PINTURAS[id].precio ? 'precio caro' : 'precio'; d.append(b, t); return d;
  }));
  const a = $('vAccion'), p = vista && PINTURAS[vista]; a.disabled = puesta(vista) || (!tuya(vista) && perfil.monedas < p.precio); a.textContent = puesta(vista) ? 'Ya la llevas puesta' : tuya(vista) ? (vista ? 'Ponértela' : 'Dejarlo de fábrica') : perfil.monedas < p.precio ? `Te faltan ${p.precio - perfil.monedas} monedas` : `Comprar por ${p.precio} monedas`;
}
function accion() { if (!tuya(vista)) { const c = PINTURAS[vista].precio; if (perfil.monedas < c) return; perfil.monedas -= c; perfil.pinturas.push(clave(pieza, vista)); } if (vista) perfil.puestas[pieza] = vista; else delete perfil.puestas[pieza]; salva(); suena(1900); pinta(); }
function elige(p) { viste(); pieza = p; vista = perfil.puestas[p] || null; giro = p === 'guantes' ? 0.15 : Math.PI / 2 + 0.35; alza = 0.12; quieta = 0; pinta(); }

export function abre(render, entorno, pistola, clic, fusil = 'm4a4') { R = render; escena.environment = entorno; escena.environmentIntensity = 0.55; tipoPistola = pistola; tipoFusil = fusil; suena = clic; $('vestidor').hidden = false; elige(pieza); }
export function cierra() { $('vestidor').hidden = true; $('nombre').hidden = true; arrastra = null; viste(); }
/** Un fotograma: gira sola despacio hasta que la mueves tú. */
export function dibuja(dt) { const s = R.getSize(new THREE.Vector2()); quieta = Math.max(0, quieta - dt); if (!arrastra && !quieta) giro += dt * 0.22; coloca(pieza, s.x / s.y, 1.12); eje.position.y = 0; orienta(giro, alza); cam.setViewOffset(s.x, s.y, 0, s.y * 0.1, s.x, s.y); R.setRenderTarget(null); R.clear(); R.render(escena, cam); cam.clearViewOffset(); }

$('vPiezas').innerHTML = Object.entries(PIEZAS).map(([k, p]) => `<button type="button" data-p="${k}">${p.nombre}</button>`).join(''); for (const b of $('vPiezas').children) b.onclick = () => { suena(); elige(b.dataset.p); }; $('vAccion').onclick = accion;
// El nombre, solo al pasar el cursor
const nombra = (e) => { const b = e.target.closest?.('.muestra button'), n = $('nombre'); if (!b) { n.hidden = true; return; } const id = b.dataset.id; n.innerHTML = '<b></b>'; n.firstChild.textContent = id ? PINTURAS[id].nombre : 'De fábrica'; n.hidden = false; const r = b.getBoundingClientRect(), q = n.getBoundingClientRect(); n.style.left = Math.max(8, Math.min(innerWidth - q.width - 8, r.left + r.width / 2 - q.width / 2)) + 'px'; n.style.top = r.top - q.height - 10 + 'px'; };
$('vestidor').addEventListener('pointermove', nombra); $('vestidor').addEventListener('focusin', nombra);
$('vestidor').addEventListener('pointerdown', (e) => { if (e.target.id === 'vestidor') { arrastra = [e.clientX, e.clientY]; e.target.setPointerCapture?.(e.pointerId); } });
$('vestidor').addEventListener('pointermove', (e) => { if (!arrastra) return; giro += (e.clientX - arrastra[0]) * 0.008; alza = Math.max(-1.2, Math.min(1.2, alza + (e.clientY - arrastra[1]) * 0.006)); arrastra = [e.clientX, e.clientY]; }); for (const t of ['pointerup', 'pointercancel']) $('vestidor').addEventListener(t, () => { if (arrastra) { arrastra = null; quieta = 4; } });
