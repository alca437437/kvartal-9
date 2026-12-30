// La tienda de pinturas del menú: la pieza de verdad girando en un fondo liso, y debajo sus pinturas. Se paga con las monedas de las partidas.
import * as THREE from 'three';
import { PINTURAS, PIEZAS, pon, olvida } from './pinturas.js';
import { perfil, salva, devueltas } from './perfil.js';
import { crearPistola } from './pistolas.js';
import { guante } from './manos.js';

const $ = (id) => document.getElementById(id), escena = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.01, 20), eje = new THREE.Group(); escena.add(eje); escena.background = new THREE.Color(0x141f2c);
const luz = new THREE.DirectionalLight(0xfff0dc, 3.4), otra = new THREE.DirectionalLight(0xb9d2ff, 3); luz.position.set(-2, 3, 3); otra.position.set(3, 1.5, -3); escena.add(luz, otra, new THREE.HemisphereLight(0xdfe6ea, 0x3a3630, 1.1));
let pieza = 'polimero', vista = null, giro = 0.55, alza = 0.12, arrastra = null, quieta = 0, modelos = {}, R = null, suena = () => {};

export const clave = (p, id) => `${p}:${id}`;
/** Pone en las armas y los guantes lo que tengas elegido. */
export const viste = () => { for (const p in PIEZAS) { const id = perfil.puestas[p]; pon(p, PINTURAS[id]?.de === p && perfil.pinturas.includes(clave(p, id)) ? id : null); } };

function modelo(p) {
  if (modelos[p]) return modelos[p]; const g = new THREE.Group(), d = new THREE.Group(); g.add(d);
  if (p === 'guantes') for (const [l, s] of [['i', -1], ['d', 1]]) { const m = guante(l), h = new THREE.Group(); h.add(m); d.add(h); h.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(h, true), c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()); m.position.sub(c); h.scale.setScalar(0.2 / t.z); h.userData.lado = s; }
  else { g.userData.arma = crearPistola(p); d.add(g.userData.arma.grupo); }
  if (p === 'guantes') { d.children.forEach((h) => { h.rotation.set(Math.PI / 2, 0, h.userData.lado * 0.12); h.position.x = h.userData.lado * 0.075; }); }
  d.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(d, true), c = b.getCenter(new THREE.Vector3()); d.position.sub(c); g.userData.r = b.getSize(new THREE.Vector3()).length() / 2; g.traverse((o) => { o.frustumCulled = false; }); return (modelos[p] = g);
}
function coloca(p, a = 1.78, lejos = 1) { const g = modelo(p); if (eje.children[0] !== g) { eje.clear(); eje.add(g); } const h = p === 'guantes' ? 1.25 : 1; cam.aspect = a; cam.position.set(0, 0, (g.userData.r * h * lejos) / Math.tan((cam.fov * Math.PI) / 360) / Math.min(1.25, Math.max(0.6, a * 0.75))); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix(); return g; }
const orienta = (g, a) => eje.rotation.set(a, g, 0, 'XYZ');

const ENCUADRE = { polimero: [0.86, 0, 0], guantes: [0.8, 0, 0], mr133: [0.4, 0.32, -0.06], mp5: [0.56, 0.02, 0], ak74: [0.45, 0.2, -0.02], m4a4: [0.44, 0.34, 0.02] }; // del icono: lo cerca que está y adónde mira, en radios de la pieza
/** Foto de una pintura para su icono (los de public/pinturas los hace pruebas/pinturas.js). lado = giro de la pieza. */
export async function retrato(render, entorno, p, id, W = 432, H = 264, lado = null, lejos = null, alto = 0.1) {
  const rt = new THREE.WebGLRenderTarget(W * 2, H * 2, { samples: 4, type: THREE.HalfFloatType }), f = escena.background, fin = new THREE.WebGLRenderTarget(W * 2, H * 2), px = new Uint8Array(W * H * 16); escena.environment = entorno; escena.environmentIntensity = 0.55; const g = coloca(p, W / H, lejos ?? ENCUADRE[p][0]); if (lejos === null) eje.position.set(-ENCUADRE[p][1] * g.userData.r, -ENCUADRE[p][2] * g.userData.r, 0); else eje.position.set(0, 0, 0); orienta(lado ?? (p === 'guantes' ? 0.1 : Math.PI / 2 + 0.2), alto); await pon(p, id); eje.updateMatrixWorld(true); for (let i = 0; i < 90; i++) g.userData.arma?.adornos.paso(0.016);
  escena.background = new THREE.Color(0x1f2c3b); render.setRenderTarget(rt); render.clear(); render.render(escena, cam); escena.background = f; const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ gl_FragColor=vec4(texture2D(t,u).rgb,1.); \n#include <tonemapping_fragment>\n vec3 c=gl_FragColor.rgb; gl_FragColor.rgb=mix(c*12.92,1.055*pow(max(c,0.),vec3(.41667))-.055,step(.0031308,c)); }', depthTest: false }));
  render.setRenderTarget(fin); const s = new THREE.Scene(); s.add(q); q.frustumCulled = false; render.render(s, cam); render.readRenderTargetPixels(fin, 0, 0, W * 2, H * 2, px); render.setRenderTarget(null); rt.dispose(); fin.dispose(); q.material.dispose(); const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const x = c.getContext('2d'), im = x.createImageData(W * 2, H * 2); for (let y = 0; y < H * 2; y++) im.data.set(px.subarray((H * 2 - 1 - y) * W * 8, (H * 2 - y) * W * 8), y * W * 8); x.putImageData(im, 0, 0); return c;
}

const tuya = (id) => !id || perfil.pinturas.includes(clave(pieza, id)), puesta = (id) => (perfil.puestas[pieza] || null) === id;
function pinta() {
  $('vMonedas').textContent = `${perfil.monedas} ${perfil.monedas === 1 ? 'moneda' : 'monedas'}`; for (const b of $('vPiezas').children) b.setAttribute('aria-selected', b.dataset.p === pieza); modelo(pieza); pon(pieza, vista);
  $('vMuestras').replaceChildren(...[null, ...PIEZAS[pieza].de].map((id) => {
    const d = document.createElement('div'), b = document.createElement('button'), t = document.createElement('span'); d.className = 'muestra' + (puesta(id) ? ' puesta' : '') + (id === vista ? ' vista' : ''); b.type = 'button'; b.dataset.id = id || ''; b.setAttribute('aria-label', id ? PINTURAS[id].nombre : 'De fábrica'); b.innerHTML = `<img src="public/pinturas/${pieza}_${id || 'fabrica'}.webp" alt="" draggable="false">`;
    b.onclick = () => { vista = id; devueltas.n = 0; suena(); if (pieza !== 'guantes' && Math.cos(giro) ** 2 > 0.3) giro = Math.PI / 2 + 0.35; /* si te pilla de punta, se pone de lado */ pinta(); $('vMuestras').querySelector(`[data-id="${id || ''}"]`).focus({ preventScroll: true }); }; t.textContent = puesta(id) ? 'Puesta' : tuya(id) ? 'Tuya' : PINTURAS[id].precio; if (!tuya(id)) t.className = perfil.monedas < PINTURAS[id].precio ? 'precio caro' : 'precio'; d.append(b, t); return d;
  }));
  const a = $('vAccion'), p = vista && PINTURAS[vista], [h, d] = $('vNombre').children; h.textContent = p ? p.nombre : 'De fábrica'; d.textContent = devueltas.n ? `Las pinturas de antes se han retirado. Te hemos devuelto ${devueltas.n} monedas.` : p ? p.dice : `${pieza === 'guantes' ? 'Los guantes' : `${pieza === 'mr133' ? 'La' : 'El arma'} ${pieza === 'mr133' ? PIEZAS[pieza].nombre : ''}`.trim()} tal como ${pieza === 'guantes' ? 'vienen' : 'viene'}.`;
  a.disabled = puesta(vista) || (!tuya(vista) && perfil.monedas < p.precio); a.textContent = puesta(vista) ? 'Ya la llevas puesta' : tuya(vista) ? (vista ? 'Ponértela' : 'Dejarlo de fábrica') : perfil.monedas < p.precio ? `Te faltan ${p.precio - perfil.monedas} monedas` : `Comprar por ${p.precio} monedas`;
}
function accion() { if (!tuya(vista)) { const c = PINTURAS[vista].precio; if (perfil.monedas < c) return; perfil.monedas -= c; perfil.pinturas.push(clave(pieza, vista)); } if (vista) perfil.puestas[pieza] = vista; else delete perfil.puestas[pieza]; salva(); suena(1900); pinta(); }
/** Suelta los modelos de la tienda: cada arma pintada pesa lo suyo en la gráfica y solo hace falta la que se ve. */
function recoge(menos) { for (const p in modelos) { if (p === menos || p === 'guantes') continue; olvida(p, modelos[p].userData.arma); modelos[p].removeFromParent(); delete modelos[p]; } }
function elige(p) { viste(); recoge(p); pieza = p; vista = perfil.puestas[p] || null; giro = p === 'guantes' ? 0.15 : Math.PI / 2 + 0.35; alza = 0.12; quieta = 0; pinta(); }

export function abre(render, entorno, clic) { R = render; escena.environment = entorno; escena.environmentIntensity = 0.55; suena = clic; $('vestidor').hidden = false; elige(pieza); }
export function cierra() { $('vestidor').hidden = true; $('nombre').hidden = true; arrastra = null; devueltas.n = 0; recoge(); viste(); }
/** Un fotograma: gira sola despacio hasta que la mueves tú. */
export function dibuja(dt) { const s = R.getSize(new THREE.Vector2()); quieta = Math.max(0, quieta - dt); if (!arrastra && !quieta) giro += dt * (pieza === 'guantes' ? 0.22 : 0.1 + 0.75 * Math.cos(giro) ** 2); // de punta pasa deprisa; de lado, que es donde está el dibujo, despacio
  const g = coloca(pieza, s.x / s.y, pieza === 'guantes' || pieza === 'polimero' ? 1.12 : 0.92); eje.position.set(0, 0, 0); orienta(giro, alza); g.userData.arma?.adornos.paso(dt); cam.setViewOffset(s.x, s.y, 0, s.y * 0.12, s.x, s.y); R.setRenderTarget(null); R.clear(); R.render(escena, cam); cam.clearViewOffset(); }

$('vPiezas').innerHTML = Object.entries(PIEZAS).map(([k, p]) => `<button type="button" data-p="${k}">${p.nombre}</button>`).join(''); for (const b of $('vPiezas').children) b.onclick = () => { suena(); elige(b.dataset.p); }; $('vAccion').onclick = accion;
// El nombre, solo al pasar el cursor
const nombra = (e) => { const b = e.target.closest?.('.muestra button'), n = $('nombre'); if (!b) { n.hidden = true; return; } const id = b.dataset.id; n.innerHTML = '<b></b>'; n.firstChild.textContent = id ? PINTURAS[id].nombre : 'De fábrica'; n.hidden = false; const r = b.getBoundingClientRect(), q = n.getBoundingClientRect(); n.style.left = Math.max(8, Math.min(innerWidth - q.width - 8, r.left + r.width / 2 - q.width / 2)) + 'px'; n.style.top = r.top - q.height - 10 + 'px'; };
$('vestidor').addEventListener('pointermove', nombra); $('vestidor').addEventListener('focusin', nombra);
$('vestidor').addEventListener('pointerdown', (e) => { if (e.target.id === 'vestidor') { arrastra = [e.clientX, e.clientY]; e.target.setPointerCapture?.(e.pointerId); } });
$('vestidor').addEventListener('pointermove', (e) => { if (!arrastra) return; giro += (e.clientX - arrastra[0]) * 0.008; alza = Math.max(-1.2, Math.min(1.2, alza + (e.clientY - arrastra[1]) * 0.006)); arrastra = [e.clientX, e.clientY]; }); for (const t of ['pointerup', 'pointercancel']) $('vestidor').addEventListener(t, () => { if (arrastra) { arrastra = null; quieta = 4; } });
