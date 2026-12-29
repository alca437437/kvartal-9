// El sótano de tu bloque: el único sitio que queda entre partida y partida. Se anda por él, y cada mueble enseña el nivel que tiene. Las reglas y lo que pide cada nivel, en reformas.js.
// Es una escena aparte, con luces de verdad (son pocas) y las sombras hechas una sola vez cada vez que cambia algo.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { texturas, imagenes, piezas, vestir, entorno, modelos } from './carga.js';
import { Obra, lienzo, azar } from './taller.js';
import { Jugador } from './jugador.js';
import { OBJETOS } from './objetos.js';
import { manta, tabla, madera, HECHOS } from './hechos.js';
import { perfil, salva } from './perfil.js';
import * as R from './reformas.js';
import { rotulo } from './controles.js';
import * as S from './sonido.js';

const V = THREE.Vector3, PI = Math.PI, $ = (id) => document.getElementById(id), std = (o) => new THREE.MeshStandardMaterial(o);
const X = 3.9, Z = 2.7, H = 2.5; // medias medidas del cuarto y su altura
const SODIO = 0xffa04a, TUNGSTENO = 0xffc27a, FRIO = 0xdcebe2;
/** Dónde está cada cosa: `p` = a lo que se mira, `s` = hueco del suelo marcado con tiza mientras no hay nada: [x, z, ancho, fondo], y `r` = el rótulo en la pared: [x, y, z, giro]. */
const SITIO = {
  luz: { p: [-3.75, 1.5, -1.05], r: [-X, 1.62, -1.05, PI / 2] }, estufa: { p: [-2.2, 0.75, -2.1], s: [-2.2, -2.15, 0.9, 0.9], r: [-2.2, 1.45, -Z, 0] },
  radio: { p: [-0.3, 0.9, -2.4], s: [-0.3, -2.35, 1, 0.6], r: [-0.3, 1.2, -Z, 0] }, banco: { p: [2.05, 0.95, -2.3], s: [2.05, -2.3, 1.7, 0.75], r: [2.05, 1.45, -Z, 0] },
  cama: { p: [3.2, 0.5, -0.75], s: [3.2, -0.75, 1.25, 2.1], r: [X, 1.45, -0.75, -PI / 2] }, medico: { p: [3.6, 1.2, 1.55], s: [3.45, 1.6, 0.8, 1.3], r: [X, 1.45, 1.55, -PI / 2] },
  despensa: { p: [2.05, 1, 2.45], s: [1.75, 2.35, 2.2, 0.65], r: [1.75, 1.45, Z, PI] }, caja: { p: [-1.85, 0.8, 2.4], s: [-1.85, 2.35, 1, 0.6], r: [-1.85, 1.45, Z, PI] },
  trineo: { p: [-3.5, 0.7, 1.45], s: [-3.5, 1.5, 0.6, 1.1], r: [-X, 1.45, 1.5, PI / 2] },
};
const PUERTA = { p: [-3.85, 1.15, 0.2] }, BALDAS = { p: [-0.45, 1.05, 2.4] };

let aire = null, esc = null, obra = null, vivo = null, cajas = [], jug = null, luces = {}, tec = new Set(), mira = null, tiempo = 0, pulsa = 0, funde = null, nieve = null, brasas = [], suena = {}, alSalir = null, M = {};
const cam = new THREE.PerspectiveCamera(74, 1, 0.04, 40), NADA = { ocupada: false, mira: 0, cfg: {}, libre: false };
const h = () => perfil.sotano, nv = (id) => R.nivel(perfil.sotano, id);

// --- piezas ------------------------------------------------------------------------------------
const pieles = new Map();
/** El material de un modelo, para aquí: sin la luz de la calle, y el cristal, transparente. */
function piel(m, tinte) {
  const k = m.uuid + (tinte || ''); if (pieles.has(k)) return pieles.get(k); const c = m.clone(); c.envMap = entorno.luz; c.envMapIntensity = 0.55; if (c.transmission !== undefined) c.transmission = 0; if (tinte) c.color.multiply(new THREE.Color(tinte));
  if (/glass|vidrio|cristal/i.test(m.name) && !/base/.test(m.name)) Object.assign(c, { transparent: true, opacity: 0.32, depthWrite: false, roughness: 0.08 }); pieles.set(k, c); return c;
}
/** Un modelo del juego, apoyado en `y`. `f` = qué partes; `solido` = si se choca con él. */
function pon(id, x, y, z, g = 0, { e = 1, f = null, solido = false, tinte = null, gx = 0, gz = 0, sombra = true, donde = vivo, sin = null } = {}) {
  const o = new THREE.Group(), P = piezas(id, f), t = P.medidas, E = Array.isArray(e) ? e : [e, e, e]; for (const p of P) { queda.add(p.geo); if (sin?.test(p.mat.name)) continue; const m = new THREE.Mesh(p.geo, piel(p.mat, tinte)); m.castShadow = sombra && !m.material.transparent; m.receiveShadow = true; o.add(m); }
  o.position.set(x, y, z); o.rotation.set(gx, g, gz, 'YXZ'); o.scale.set(...E); donde.add(o); if (solido) choca(x, z, y, y + t.y * E[1], t.x * E[0] / 2, t.z * E[2] / 2, g); o.userData.id = id; o.userData.t = [t.x * E[0], t.y * E[1], t.z * E[2]]; return o;
}
/** Lo que ocupa sitio, siempre alto: por un taburete se subiría andando a la mesa. */
const choca = (x, z, y0, y1, hx, hz, giro = 0) => cajas.push(obra.mundo.caja(x, z, y0, Math.max(y1, 1.2), hx, hz, { giro, mat: 'madera' }));
/** Uno de los objetos que se recogen, puesto en su sitio. */
function cosa(id, x, y, z, g = 0, op = {}) { if (HECHOS[id] || !modelos['sueltos/' + id]) { const o = HECHOS[id] ? una('h_' + id, HECHOS[id]).clone() : null; if (!o) return null; o.traverse((q) => { if (q.isMesh) { q.castShadow = q.receiveShadow = true; } }); o.position.set(x, y, z); o.rotation.set(op.gx || 0, g, op.gz || 0, 'YXZ'); if (op.e) o.scale.setScalar(op.e); vivo.add(o); return o; } return pon('sueltos/' + id, x, y, z, g, op); }
const guardado = {}, queda = new Set(), una = (k, f) => { if (!guardado[k]) { const r = (guardado[k] = f()); if (r?.isBufferGeometry) queda.add(r); if (r?.g?.isBufferGeometry) queda.add(r.g); r?.traverse?.((o) => o.geometry && queda.add(o.geometry)); } return guardado[k]; }; // lo que se hace una vez y vale para siempre
const malla = (ge, m, x = 0, y = 0, z = 0, g = 0, op = {}) => { const o = new THREE.Mesh(ge, m); o.position.set(x, y, z); o.rotation.set(op.gx || 0, g, op.gz || 0, 'YXZ'); o.castShadow = op.sombra !== false; o.receiveShadow = true; (op.donde || vivo).add(o); return o; };
/** Un tubo por unos puntos, con los codos redondos. */
const tubo = (pts, r, m, op = {}) => { const c = new THREE.CurvePath(), P = pts.map((p) => new V(...p)), q = op.codo ?? r * 1.8; let a = P[0]; for (let i = 1; i < P.length - 1; i++) { const u = P[i - 1].clone().sub(P[i]).normalize(), w = P[i + 1].clone().sub(P[i]).normalize(), k = Math.min(q, P[i - 1].distanceTo(P[i]) / 2, P[i + 1].distanceTo(P[i]) / 2), b = P[i].clone().addScaledVector(u, k), d = P[i].clone().addScaledVector(w, k); c.add(new THREE.LineCurve3(a, b)); c.add(new THREE.QuadraticBezierCurve3(b, P[i], d)); a = d; } c.add(new THREE.LineCurve3(a, P.at(-1))); return malla(new THREE.TubeGeometry(c, op.n || pts.length * 14, r, op.lados || 14), m, 0, 0, 0, 0, op); };
const tablon = (w, a, d, x, y, z, op = {}) => malla(tabla(w, a, d, op.dado ?? az()), madera(op.color ?? 0xb7a48c), x, y, z, op.g || 0, op);
let az = azar(4242);

// --- el cuarto ------------------------------------------------------------------------------------
function materiales() {
  const t = (k, color, ex = {}, v = {}) => vestir(std({ ...texturas[k], color, roughness: 1, ...ex }), { nieve: 0, dentro: 0.3, ...v });
  M = { cal: t('yeso', 0xb9b4a6, {}, { relieve: 'pintura' }), zocalo: t('pintura', 0x4f6e62, { roughness: 0.62 }, { relieve: 'pintura' }), suelo: t('grano', 0x7d7b77, { roughness: 0.92 }), techo: t('grano', 0x96948e), canto: t('grano', 0x807d77), chapa: t('chapa', 0x76807c, { metalness: 0.35, roughness: 0.7 }), chapaR: t('chapa', 0x8d5d47, { metalness: 0.3 }),
    acero: std({ color: 0x4b5053, roughness: 0.46, metalness: 0.8, envMap: entorno.luz, envMapIntensity: 0.8 }), hierro: std({ color: 0x1d1c1b, roughness: 0.62, metalness: 0.55, envMap: entorno.luz, envMapIntensity: 0.7 }), tubo: std({ color: 0x6f7672, roughness: 0.55, metalness: 0.35, bumpMap: texturas.chapa?.map, bumpScale: 1.2, envMap: entorno.luz, envMapIntensity: 0.6 }), venda: t('tela', 0xb9ae94), cable: std({ color: 0x101112, roughness: 0.6 }), blanco: std({ color: 0xc9c8c0, roughness: 0.5 }), nieve: std({ ...texturas.nieve, color: 0xdfe4ea, roughness: 1 }), colchon: colchon(), sabana: t('tela', 0xd6d2c6), goma: std({ color: 0x15171a, roughness: 0.75 }) };
}
/** Letra de tiza en la pared, con el polvo que deja. */
function tiza(txt, w = 1.05) {
  return una('tiza_' + txt, () => { const m = lienzo(1024, 300, (g, W, Hh) => { const r = azar(txt.length * 331 + txt.charCodeAt(0)); g.translate(W / 2, Hh / 2); g.rotate(-0.025); g.font = '600 158px "Segoe Print", "Ink Free", "Comic Sans MS", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; let px = 158; while (g.measureText(txt).width > W * 0.9) g.font = g.font.replace(/\d+px/, `${(px -= 6)}px`); g.fillStyle = 'rgba(236,234,224,.86)'; g.fillText(txt, 0, 0); g.globalAlpha = 0.16; g.filter = 'blur(7px)'; g.fillText(txt, 5, 9); g.filter = 'none'; g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.55})`; g.fillRect((r() - 0.5) * W, (r() - 0.5) * Hh, 1 + r() * 4, 1 + r() * 2); } }, true); m.roughness = 1; return { m, g: new THREE.PlaneGeometry(w, w * 0.293) }; });
}
function hueco(w, d) { return una(`hueco${w}x${d}`, () => { const P = 220, m = lienzo(Math.round((w + 0.1) * P), Math.round((d + 0.1) * P), (g, W, Hh) => { const r = azar(Math.round(w * 97 + d * 13)); g.strokeStyle = 'rgba(232,230,220,.72)'; g.lineCap = 'round'; const L = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { if (r() < 0.12) continue; g.lineWidth = 2 + r() * 4; g.globalAlpha = 0.35 + r() * 0.6; const u = i / n, q = (i + 1) / n, j = () => (r() - 0.5) * 3; g.beginPath(); g.moveTo(x0 + (x1 - x0) * u + j(), y0 + (y1 - y0) * u + j()); g.lineTo(x0 + (x1 - x0) * q + j(), y0 + (y1 - y0) * q + j()); g.stroke(); } }, a = 11; L(a - 5, a, W - a + 6, a + 2); L(W - a, a - 6, W - a - 1, Hh - a + 5); L(W - a + 7, Hh - a, a - 4, Hh - a - 1); L(a, Hh - a + 6, a + 1, a - 7); }, true); m.roughness = 1; return { m, g: new THREE.PlaneGeometry(w + 0.1, d + 0.1).rotateX(-PI / 2) }; }); }

const VENT = { x0: -0.85, x1: 0.25, y0: 1.78, y1: 2.24 }; // el tragaluz, a ras de acera
function cuarto() {
  materiales(); obra = new Obra(esc); obra.std = std; const o = obra, G = 0.32, zoc = 1.28;
  const pared = (x0, x1, z0, z1, y0 = 0, y1 = H) => { if (y0 < zoc) o.muro(M.zocalo, x0, x1, y0, Math.min(zoc, y1), z0, z1, { esc: 1.6 }); if (y1 > zoc) o.muro(M.cal, x0, x1, Math.max(zoc, y0), y1, z0, z1, { esc: 2.4 }); };
  o.muro(M.suelo, -X - G, X + G, -0.3, 0, -Z - G, Z + G, { esc: 2.6 }); o.muro(M.techo, -X - G, X + G, H, H + 0.3, -Z - G, Z + G, { esc: 2 });
  // las paredes; en la del norte, el tragaluz, y en la del oeste, la puerta
  pared(-X - G, VENT.x0, -Z - G, -Z); pared(VENT.x1, X + G, -Z - G, -Z); pared(VENT.x0, VENT.x1, -Z - G, -Z, 0, VENT.y0); pared(VENT.x0, VENT.x1, -Z - G, -Z, VENT.y1, H); pared(-X, X, Z, Z + G); pared(X, X + G, -Z, Z + G);
  pared(-X - G, -X, -Z, -0.28); pared(-X - G, -X, 0.68, Z + G); pared(-X - G, -X, -0.28, 0.68, 2.06, H); o.muro(M.canto, -X - G - 0.05, -X - G + 0.02, 0, 2.06, -0.28, 0.68);
  for (const x of [-1.32, 1.3]) o.caja(M.canto, x, H - 0.09, 0, 0.24, 0.18, 2 * Z, { esc: 1.4 }); // dos vigas: el techo son placas
  o.caja(M.canto, 0, 0.045, Z - 0.012, 2 * X, 0.09, 0.024); o.caja(M.canto, X - 0.012, 0.045, 0, 0.024, 0.09, 2 * Z); // rodapié de cemento
  // el alféizar en cuesta
  o.caja(M.canto, (VENT.x0 + VENT.x1) / 2, VENT.y0 - 0.02, -Z + 0.02, 1.2, 0.05, 0.12); o.volcar();
  const f = new THREE.Group(); esc.add(f); const d = { donde: f };
  // tuberías del bloque, colgadas del techo con sus abrazaderas
  tubo([[-X, 2.2, 2.52], [X, 2.2, 2.52]], 0.055, M.venda, { ...d, n: 40 }); tubo([[-X, 2.33, 2.36], [2.9, 2.33, 2.36], [2.9, 2.33, 2.6], [2.9, H, 2.6]], 0.027, M.tubo, d); tubo([[-X, 2.2, 2.36], [3.55, 2.2, 2.36], [3.55, 0, 2.36]].map(([a, b, c]) => [a, b, c + 0.03]), 0.022, M.tubo, d);
  for (const x of [-3.2, -1.7, -0.1, 1.7, 3.1]) { malla(new THREE.BoxGeometry(0.03, 0.02, 0.3), M.hierro, x, 2.135, 2.45, 0, d); for (const z of [2.31, 2.6]) malla(new THREE.CylinderGeometry(0.005, 0.005, 0.37, 6), M.hierro, x, 2.315, z, 0, d); } for (const x of [-2.6, 0.8, 3.3]) malla(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 18).rotateZ(PI / 2), M.hierro, x, 2.2, 2.52, 0, d);
  tragaluz(f); puerta(f);
  // sumidero, en el punto bajo del suelo
  { const m = lienzo(256, 256, (g) => { g.fillStyle = '#26282a'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#5b5f61'; g.fillRect(0, 0, 256, 16); g.fillRect(0, 240, 256, 16); g.fillRect(0, 0, 16, 256); g.fillRect(240, 0, 16, 256); for (let i = 0; i < 7; i++) g.fillRect(30 + i * 29, 16, 14, 224); }); m.metalness = 0.5; malla(new THREE.PlaneGeometry(0.24, 0.24).rotateX(-PI / 2), m, 0.9, 0.003, 0.75, 0, { ...d, sombra: false }); }
}
function tragaluz(f) {
  const { x0, x1, y0, y1 } = VENT, cx = (x0 + x1) / 2, d = { donde: f }, q = (w, a, g, x, y, z) => malla(new THREE.BoxGeometry(w, a, g), M.acero, x, y, z, 0, d);
  // lo que se ve: la acera nevada a la altura de los ojos, el bloque de enfrente con sus ventanas y una farola
  const vista = lienzo(1024, 512, (g, W, A) => { const r = azar(88); const c = g.createLinearGradient(0, 0, 0, A); c.addColorStop(0, '#0d1624'); c.addColorStop(0.62, '#1d2b3e'); c.addColorStop(1, '#4a4a4c'); g.fillStyle = c; g.fillRect(0, 0, W, A); g.fillStyle = '#131c29'; g.fillRect(90, 0, 640, 372); g.filter = 'blur(4px)'; for (let i = 0; i < 13; i++) for (let j = 0; j < 7; j++) { const a = r(); g.fillStyle = a < 0.42 ? `rgb(255,${168 + r() * 50 | 0},${84 + r() * 50 | 0})` : a < 0.5 ? '#a9c9e6' : '#0c141e'; g.fillRect(112 + i * 48, 8 + j * 52, a < 0.5 ? 20 : 22, 25); } g.filter = 'blur(5px)'; g.fillStyle = '#8f959f'; g.fillRect(0, 366, W, 160); g.fillStyle = 'rgba(255,170,90,.55)'; g.beginPath(); g.ellipse(850, 420, 190, 60, 0, 0, 7); g.fill(); g.filter = 'blur(2px)'; g.fillStyle = '#0c1118'; g.fillRect(846, 30, 8, 350); g.filter = 'blur(9px)'; g.fillStyle = '#ffd9a0'; g.beginPath(); g.arc(850, 34, 24, 0, 7); g.fill(); g.filter = 'none'; });
  const mv = new THREE.MeshBasicMaterial({ map: vista.map, color: new THREE.Color(0.85, 0.85, 0.9), toneMapped: true }); malla(new THREE.PlaneGeometry(4.4, 2.2), mv, cx + 0.2, 2.55, -Z - 2.4, 0, { ...d, sombra: false });
  // nieve amontonada contra el cristal
  { const n = 26, k = 8, P = [], U = [], I = [], r = azar(15), o = Array.from({ length: 6 }, () => r() * 6); for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const u = i / n, v = j / k, x = x0 - 0.5 + u * (x1 - x0 + 1), al = 0.1 + 0.07 * Math.sin(u * 5 + o[0]) + 0.03 * Math.sin(u * 17 + o[1]) + 0.13 * u * u; P.push(x, y0 - 0.02 + al * Math.sin(Math.min(1, v * 2.4) * PI / 2) + v * 0.1, -Z - 0.27 - v * 1.7); U.push(x * 0.9, v * 1.5); } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j; I.push(a, a + k + 1, a + 1, a + 1, a + k + 1, a + k + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = M.nieve.clone(); m.side = THREE.DoubleSide; malla(g, m, 0, 0, 0, 0, { ...d, sombra: false }); }
  const zf = -Z - 0.2; q(x1 - x0, 0.04, 0.05, cx, y0 + 0.02, zf); q(x1 - x0, 0.04, 0.05, cx, y1 - 0.02, zf); for (const x of [x0 + 0.02, cx, x1 - 0.02]) q(0.04, y1 - y0, 0.05, x, (y0 + y1) / 2, zf); for (let i = 1; i < 8; i++) if (i !== 4) malla(new THREE.CylinderGeometry(0.0075, 0.0075, y1 - y0, 8), M.hierro, x0 + (i / 8) * (x1 - x0), (y0 + y1) / 2, -Z - 0.09, 0, d); malla(new THREE.BoxGeometry(x1 - x0, 0.012, 0.03), M.hierro, cx, (y0 + y1) / 2, -Z - 0.09, 0, d);
  const vid = std({ color: 0x9fb4c4, transparent: true, opacity: 0.16, roughness: 0.15, metalness: 0.1, envMap: entorno.luz, depthWrite: false }); malla(new THREE.PlaneGeometry(x1 - x0, y1 - y0), vid, cx, (y0 + y1) / 2, zf, 0, { ...d, sombra: false });
  const n = 90, P = new Float32Array(n * 3), r = azar(5); nieve = { v: [] }; for (let i = 0; i < n; i++) { P[i * 3] = x0 - 0.6 + r() * 2.4; P[i * 3 + 1] = 1.9 + r() * 1.1; P[i * 3 + 2] = -Z - 0.4 - r() * 1.6; nieve.v.push(0.35 + r() * 0.4, r() * 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); nieve.p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe8eef6, size: 0.014, transparent: true, opacity: 0.85, depthWrite: false })); nieve.p.frustumCulled = false; esc.add(nieve.p);
}
/** Puerta de sótano: chapa sobre bastidor, con cerrojo y bisagras. */
function puerta(f) {
  const d = { donde: f }, x = -X - 0.06, z = 0.2, q = (w, a, g, dx, y, dz, m = M.hierro) => malla(new THREE.BoxGeometry(w, a, g), m, x + dx, y, z + dz, 0, d); q(0.05, 2.02, 0.92, 0, 1.03, 0, M.chapa); for (const s of [-1, 1]) q(0.13, 2.06, 0.05, 0.02, 1.03, s * 0.465); q(0.13, 0.05, 0.96, 0.02, 2.05, 0); q(0.1, 0.02, 0.92, 0.01, 0.012, 0);
  for (const y of [0.16, 0.72, 1.3, 1.88]) q(0.022, 0.05, 0.84, 0.034, y, 0, M.chapa); for (const s of [-1, 1]) q(0.022, 1.78, 0.05, 0.034, 1.02, s * 0.4, M.chapa); for (const y of [0.35, 1.02, 1.7]) malla(new THREE.CylinderGeometry(0.016, 0.016, 0.13, 12), M.hierro, x + 0.05, y, z - 0.44, 0, d);
  malla(new THREE.CylinderGeometry(0.011, 0.011, 0.36, 12).rotateX(PI / 2), M.acero, x + 0.065, 1.52, z + 0.28, 0, d); for (const s of [0.16, 0.34, 0.455]) q(0.035, 0.05, 0.022, 0.055, 1.52, s, M.acero); malla(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 8), M.acero, x + 0.08, 1.545, z + 0.24, 0, d); // cerrojo
  tubo([[x + 0.045, 0.96, z + 0.33], [x + 0.1, 0.96, z + 0.33], [x + 0.1, 1.12, z + 0.33], [x + 0.045, 1.12, z + 0.33]], 0.0085, M.acero, { ...d, codo: 0.03, n: 40 }); choca0(-X - 0.1, 0.2, 0, 2.06, 0.1, 0.5);
}
const choca0 = (...a) => { const c = cajas; cajas = []; choca(...a); cajas = c; };

// --- lo que hay en cada nivel -----------------------------------------------------------------------
/** Tela de colchón: rayas, y las manchas de los años. */
const colchon = () => { const m = lienzo(512, 1024, (g, W, A) => { const r = azar(27); g.fillStyle = '#b9b2a0'; g.fillRect(0, 0, W, A); for (let i = 0; i < 16; i++) { g.fillStyle = '#5d6a78'; g.fillRect(i * 32 + 6, 0, 7, A); g.fillStyle = 'rgba(93,106,120,.6)'; g.fillRect(i * 32 + 17, 0, 2, A); } for (let i = 0; i < 16; i++) { const x = r() * W, y = r() * A, q = 30 + r() * 110, d = g.createRadialGradient(x, y, q * 0.3, x, y, q); d.addColorStop(0, `rgba(116,88,48,${0.06 + r() * 0.12})`); d.addColorStop(0.85, `rgba(96,70,36,${0.1 + r() * 0.14})`); d.addColorStop(1, 'rgba(96,70,36,0)'); g.fillStyle = d; g.fillRect(0, 0, W, A); } }); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.roughness = 1; return m; };
const patas = (x, z, w, d, a) => { for (const i of [-1, 1]) for (const j of [-1, 1]) tablon(0.07, a, 0.07, x + i * (w / 2 - 0.06), a / 2, z + j * (d / 2 - 0.06)); };
/** La boca de la estufa: su puertecilla de hierro, con las rendijas por donde se ve el fuego. */
function boca(x, z) { const m = una('ascua', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.3, 0.04) })); malla(new RoundedBoxGeometry(0.26, 0.2, 0.03, 2, 0.008), M.hierro, x, 0.34, z); for (let i = 0; i < 4; i++) malla(new THREE.BoxGeometry(0.15, 0.011, 0.004), m, x - 0.01, 0.295 + i * 0.03, z + 0.0155, 0, { sombra: false }); for (const s of [-1, 1]) malla(new THREE.CylinderGeometry(0.008, 0.008, 0.045, 10), M.acero, x - 0.128, 0.34 + s * 0.06, z + 0.014); malla(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 10).rotateX(PI / 2), M.acero, x + 0.105, 0.34, z + 0.035); }
/** Mesa de tablas clavadas, a lo largo de X. */
function mesa(x, z, w, d, a) { const n = Math.round(d / 0.14), k = d / n; for (let i = 0; i < n; i++) tablon(w + (az() - 0.5) * 0.02, 0.032, k - 0.004, x, a - 0.016, z - d / 2 + k * (i + 0.5)); patas(x, z, w, d, a - 0.032); for (const s of [-1, 1]) { tablon(w - 0.1, 0.09, 0.025, x, a - 0.09, z + s * (d / 2 - 0.03)); tablon(0.025, 0.09, d - 0.1, x + s * (w / 2 - 0.03), a - 0.09, z); } choca(x, z, 0, a, w / 2, d / 2); }
const NIVEL = {
  luz(n) {
    const l = [0, 0]; if (n === 1) { const o = pon('sotano/pull_chain_light_socket', ...l.toSpliced(1, 0, H - 0.17)); o.position.y = H - 0.18; bombilla(0, H - 0.21, 0, TUNGSTENO, 1, true); tubo([[0, H - 0.012, 0], [-2, H - 0.012, 0], [-X + 0.015, H - 0.012, -0.5], [-X + 0.015, 1.65, -1.05]], 0.0055, M.cable, { lados: 7, n: 60 }); interruptor(1.6); }
    if (n >= 2) { for (const x of [-1.95, 1.95]) fluor(x, 0.05); pon('sotano/power_box_01', -X + 0.205, 1.28, -1.05, PI / 2); tubo([[-X + 0.02, 1.76, -1.05], [-X + 0.02, H - 0.02, -1.05], [-1.95, H - 0.02, 0.05]], 0.011, M.tubo, { n: 40 }); tubo([[-1.95, H - 0.02, 0.05], [1.95, H - 0.02, 0.05]], 0.009, M.cable, { n: 4 }); }
    if (n >= 3) { pon('sotano/portable_generator', -3.4, 0, -2.2, PI / 2, { solido: true }); tubo([[-3.55, 0.35, -2.55], [-3.55, 0.35, -Z + 0.03], [-3.55, 0.35, -Z - 0.05]], 0.03, M.hierro); tubo([[-3.7, 0.4, -2.0], [-X + 0.02, 0.4, -1.7], [-X + 0.02, 1.28, -1.1]], 0.01, M.cable, { n: 30 }); pon('sueltos/bidon', -3.62, 0, -1.55, 0.3, {}); choca(-3.62, -1.55, 0, 0.5, 0.18, 0.1, 0.3); for (const [x, z] of [[-3.1, -1.4], [3.2, -2.05], [0.1, 1.75]]) aplique(x, z); }
  },
  estufa(n) {
    const x = -2.2, z = -2.12; pon('sotano/barrel_stove', x, 0, z, 0, { solido: true }); boca(x, z + 0.292); malla(new THREE.CylinderGeometry(0.292, 0.292, 0.018, 40), M.hierro, x, 0.853, z); const y = 0.84; tubo([[x, y, z - 0.12], [x, 2.02, z - 0.12], [x, 2.02, -Z - 0.05]], 0.06, M.hierro, { codo: 0.11, n: 60 }); for (const q of [1.15, 1.6]) malla(new THREE.CylinderGeometry(0.064, 0.064, 0.035, 20), M.acero, x, q, z - 0.12); malla(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 24).rotateX(PI / 2), M.acero, x, 2.02, -Z + 0.006); { const m = lienzo(256, 256, (g) => { g.fillStyle = '#7b7f80'; g.fillRect(0, 0, 256, 256); const r = azar(3); for (let i = 0; i < 400; i++) { const x = r() * 256, y = r() * 256, q = 6 + r() * 30, d = g.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, `rgba(40,30,24,${r() * 0.09})`); d.addColorStop(1, 'rgba(40,30,24,0)'); g.fillStyle = d; g.fillRect(x - q, y - q, q * 2, q * 2); } }); m.metalness = 0.5; malla(new THREE.BoxGeometry(1.05, 0.008, 1.0), m, x, 0.004, z + 0.05); }
    if (n >= 2) { pon('lena', -1.42, 0, -2.38, 0, { e: [0.5, 0.62, 0.36], solido: true }); { const o = pon('sotano/wooden_axe', -0.98, 0, -2.6, 0.2, { gx: -0.12 }); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true); o.position.y -= b.min.y; o.position.z += -Z + 0.004 - b.min.z; } }
    if (n >= 3) { pon('ArmChair_01', -1.35, 0, -1.15, -2.45 + PI, { solido: true, tinte: 0x9a8a72 }); pon('sotano/vintage_electric_kettle', x + 0.08, 0.862, z + 0.1, 0.7); const o = manta(0.5, 0.34, 3, 0.018, 1); o.position.set(-1.35, 0.44, -1.13); o.rotation.y = 0.7; o.castShadow = true; vivo.add(o); }
  },
  cama(n) {
    const x = 3.2, z = -0.75, al = n === 1 ? 0 : n === 2 ? 0.36 : 0; if (n < 3) { if (n === 2) pon('old_bed_frame', x + 0.12, 0, z, 0, {}); malla(new RoundedBoxGeometry(n === 1 ? 0.92 : 0.84, 0.15, 1.9, 4, 0.05), M.colchon, x + 0.12, al + 0.075, z); malla(new RoundedBoxGeometry(0.52, 0.12, 0.34, 5, 0.055), M.sabana, x + 0.12, al + 0.2, z - 0.72, 0.1); const o = manta(0.7, 0.44, 3, 0.022, 0); o.position.set(x + 0.12, al + 0.15, z + 0.55); o.rotation.y = 1.5; o.traverse((q) => { q.castShadow = true; }); vivo.add(o); choca(x + 0.12, z, 0, al + 0.3, 0.47, 0.98); }
    else { pon('cama_a', x, 0, z, PI, { solido: true }); pon('mesilla', 3.55, 0, 0.62, -PI / 2, { solido: true }); const l = pon('sotano/vintage_oil_lamp', 3.58, 0.6, 0.62, 0.4, { e: 0.62, sin: /flame|glass/ }); candil(l, 0.62); const m = std({ map: imagenes.alfombra, roughness: 1 }); malla(new RoundedBoxGeometry(1.1, 0.012, 1.7, 2, 0.005), m, 1.75, 0.006, -0.6, 0, { sombra: false }); }
  },
  medico(n) {
    { const o = pon('medical_box', 0, 0, 0, 0, { gx: PI / 2 }), g = new THREE.Group(); o.removeFromParent(); g.add(o); g.position.set(X - 0.002, 1.66, 1.55); g.rotation.set(0, -PI / 2, PI, 'YXZ'); vivo.add(g); }
    if (n >= 2) { const y = 0.77; pon('mesa_metal', X - 0.44, 0, 1.65, PI / 2, { e: [0.76, 1, 0.92], solido: true }); pon('med_bote', 3.5, y, 1.2, 0.4); pon('med_bote', 3.6, y, 1.27, 2); pon('med_bolsa', 3.72, y, 1.42, 0.8); pon('med_jeringa', 3.35, y, 1.55, 0.5); pon('med_sobre', 3.35, y + 0.001, 1.8, 0.4, { gz: PI / 2 }); pon('med_gasa', 3.55, y, 1.55, 1); pon('sueltos/venda', 3.4, y, 1.36, 0.3); pon('med_ferula', 3.6, y, 1.72, 1.2); }
    if (n >= 3) { { const o = pon('suero', 2.72, 0, 1.45, 0.5); tubo([[0.18, 1.66, -0.04], [0.18, 1.3, -0.04], [0.12, 1.1, -0.015], [0.07, 1.16, 0.012], [0.07, 1.36, 0.012]], 0.0026, una('goma', () => std({ color: 0xd8dcd6, roughness: 0.25, transparent: true, opacity: 0.7 })), { donde: o, codo: 0.09, lados: 7, n: 60, sombra: false }); } choca(2.72, 1.45, 0, 1.8, 0.14, 0.14); pon('taburete_b', 2.8, 0, 1.95, 0.3, { solido: true }); pon('sueltos/botiquin', 3.62, 0.77, 2.12, -PI / 2 + 0.2, {}); }
  },
  banco(n) {
    const x = 2.05, z = -2.33, a = 0.88; mesa(x, z, 1.7, 0.68, a); tablon(1.5, 0.025, 0.5, x, 0.22, z); pon('sotano/metal_toolbox', x + 0.45, 0.235, z, 0.12); pon('sueltos/llave', x - 0.35, a, z + 0.12, 1.9); cosa('tornillos', x - 0.12, a, z + 0.02, 0.4);
    if (n < 3) pon('caja_metal', x + 0.5, a, z - 0.12, 0.2);
    if (n >= 2) { // el panel con las herramientas colgadas de sus clavos
      for (let i = 0; i < 5; i++) tablon(1.5, 0.138, 0.02, x, 1.22 + i * 0.142, -Z + 0.012, { color: 0x8f8271 }); const cu = (id, dx, y, gz, f) => { const o = pon('sueltos/' + id, x + dx, y, -Z + 0.045, 0, { gx: PI / 2 }); o.rotation.set(PI / 2, 0, 0); const p = new THREE.Group(); o.removeFromParent(); o.position.set(0, 0, 0); p.add(o); p.position.set(x + dx, y, -Z + 0.026); p.rotation.z = gz; vivo.add(p); malla(new THREE.CylinderGeometry(0.0025, 0.0025, 0.05, 6).rotateX(PI / 2), M.acero, x + dx, y + (f ?? 0.07), -Z + 0.04); };
      cu('alicates', -0.55, 1.6, 0); cu('llave', -0.35, 1.58, 0, 0.1); cu('llave', -0.18, 1.58, 0.05, 0.1); cu('alicates', 0.02, 1.6, 0); cu('soplete', 0.55, 1.55, 0, 0.12); malla(new THREE.TorusGeometry(0.09, 0.018, 10, 30), M.cable, x + 0.28, 1.58, -Z + 0.045); malla(new THREE.CylinderGeometry(0.003, 0.003, 0.06, 6).rotateX(PI / 2), M.acero, x + 0.28, 1.652, -Z + 0.045);
      const l = pon('sotano/desk_lamp_arm_01', x - 0.68, a + 0.0, z - 0.12, 0.5); l.updateMatrixWorld(true); flexo(l); }
    if (n >= 3) pon('sotano/old_drill_press', x + 0.58, a, z + 0.02, 0);
  },
  radio(n) {
    const x = -0.3, z = -2.4, a = 0.74; mesa(x, z, 1.0, 0.52, a); tubo([[x + 0.3, a + 0.2, z - 0.1], [x + 0.36, 1.4, -Z + 0.02], [x + 0.36, VENT.y0 + 0.02, -Z + 0.02], [x + 0.36, VENT.y0 + 0.03, -Z - 0.2]], 0.0028, M.cable, { lados: 6, n: 50 });
    if (n < 2) pon('sotano/boombox', x - 0.02, a, z, 0.08, { e: 0.78 }); else { pon('vintage_radio_transceiver', x + 0.05, a, z - 0.02, 0.05, { e: 1.35 }); pon('sotano/boombox', x - 0.1, 0.0, z + 0.02, 0.2, { e: 0.72 }); pon('sueltos/auriculares', x - 0.39, a, z + 0.16, 0.5); }
    pon('taburete_b', x + 0.1, 0, z + 0.62, 0.3, { solido: true });
    if (n >= 3) { pon('corcho', 0.74, 1.32, -Z + 0.022, 0, {}); const m = una('plano', planoPared); malla(new THREE.PlaneGeometry(0.72, 0.5), m, 0.74, 1.665, -Z + 0.047, 0, { sombra: false }); for (const [u, w] of [[-0.34, 0.23], [0.34, 0.23], [-0.34, -0.23], [0.34, -0.23]]) malla(new THREE.SphereGeometry(0.008, 10, 8), una('chincheta', () => std({ color: 0xa01f1a, roughness: 0.35 })), 0.74 + u, 1.665 + w, -Z + 0.051); }
  },
  caja(n) {
    const x = -1.85, z = 2.4; if (n === 1) { pon('old_military_crate', x, 0, z, PI, { f: '_a$', solido: true }); candado(x, 0.2, z - 0.245); } if (n >= 2) { pon('taquilla', x, 0, 2.41, PI, { solido: true }); candado(x + 0.05, 1.0, 2.41 - 0.285); } if (n >= 3) { pon('taquilla', x - 1.02, 0, 2.41, PI, { solido: true, tinte: 0xb9c4b4 }); candado(x - 0.97, 1.0, 2.41 - 0.285); }
  },
  trineo(n) {
    const o = pon('trineo', -3.62, 0.52, 1.35, 0, {}); o.rotation.set(0, 0, 0); recuesta(o, -3.58, 1.2); if (n >= 2) { pon('wooden_crate_01', -3.66, 0, 2.38, PI / 2 + 0.05, { e: 0.62, solido: true }); const m = manta(0.34, 0.22, 3, 0.02, 2); m.position.set(-3.66, piezas('wooden_crate_01').medidas.y * 0.62, 2.38); m.rotation.y = PI / 2; vivo.add(m); } if (n >= 3) { const q = pon('trineo', 0, 0, 0, 0, { tinte: 0x9fb0b8 }); recuesta(q, -3.45, 1.7); }
    choca(-3.6, n >= 3 ? 1.45 : 1.2, 0, 1.1, 0.28, n >= 3 ? 0.5 : 0.26);
  },
  despensa(n) {
    const x = 2.4, z = 2.46; pon('sotano/painted_wooden_shelves', x, 0, 2.5, PI, { e: [1.5, 1.35, 1], solido: true }); const BALDA = una('altDespensa', () => alturas('sotano/painted_wooden_shelves', 1.35)); const latas = (f, k) => { const a = medida('conservas')[1]; for (let i = 0; i < k; i++) { const p = i / 6 | 0, q = i % 6; cosa('conservas', x - 0.27 + q * 0.105 + p * 0.05, BALDA[f] + p * a, z - 0.03, i * 1.3); } };
    latas(1, n > 1 ? 11 : 6); if (n > 1) { latas(2, 2); cosa('te', x - 0.0, BALDA[2], z - 0.03, PI + 0.3); cosa('te', x + 0.17, BALDA[2], z - 0.02, PI - 0.2); cosa('sal', x + 0.26, BALDA[2], z - 0.03, PI + 0.2); } else cosa('sal', x + 0.1, BALDA[2], z - 0.03, PI + 0.1);
    if (n >= 2) { pon('electric_stove', 1.66, 0, 2.37, PI, { solido: true }); pon('sotano/pot_enamel_01', 1.55, 0.862, 2.3, 0.5); }
    if (n >= 3) { pon('nevera', 0.78, 0, 2.37, PI, { solido: true }); cosa('rakia', 1.05, 1.352, 2.42, 0.4); }
  },
};
/** Apoya un trineo de pie contra la pared del oeste. */
function recuesta(o, x, z) { o.position.set(x, 0, z); o.rotation.set(0, PI / 2, PI / 2 - 0.16, 'YXZ'); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true); o.position.y -= b.min.y; o.position.x += -X + 0.01 - b.min.x; }
function candado(x, y, z) { malla(new RoundedBoxGeometry(0.045, 0.04, 0.018, 2, 0.005), una('laton', () => std({ color: 0xa98442, roughness: 0.35, metalness: 0.9, envMap: entorno.luz })), x, y, z); malla(new THREE.TorusGeometry(0.014, 0.004, 8, 18, PI), M.acero, x, y + 0.02, z); }
const planoPared = () => lienzo(1024, 720, (g, W, A) => { const r = azar(61); g.fillStyle = '#d9d2bd'; g.fillRect(0, 0, W, A); g.fillStyle = '#b9b19a'; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if (r() < 0.85) { const w = 60 + r() * 80, a = 34 + r() * 60; g.fillRect(50 + i * 160 + r() * 20, 50 + j * 160 + r() * 20, w, a); } g.strokeStyle = '#8f8872'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, 26 + i * 162); g.lineTo(W, 30 + i * 160 + r() * 14); g.stroke(); } g.strokeStyle = '#a3231c'; g.lineWidth = 6; g.beginPath(); g.moveTo(80, 600); for (const [x, y] of [[230, 520], [250, 350], [480, 330], [510, 170], [790, 180], [900, 80]]) g.lineTo(x, y); g.stroke(); for (const [x, y, t] of [[250, 350, '02:40'], [510, 170, '03:15'], [790, 180, '04:00']]) { g.beginPath(); g.arc(x, y, 26, 0, 7); g.stroke(); g.fillStyle = '#23407a'; g.font = '600 44px "Segoe Print", cursive'; g.fillText(t, x + 34, y + 54); } });
/** Las cosas guardadas, en sus baldas: se ve lo que hay sin abrir nada. */
function baldas() {
  const { p: [x] } = BALDAS, z = 2.42, alt = una('altBaldas', () => alturas('steel_frame_shelves_01', 0.1)); pon('steel_frame_shelves_01', x, 0, z, 0, { e: [0.115, 0.09, 0.09], solido: true }); if (!nv('luz')) { pon('wooden_crate_01', 0, 0, -0.15, 0.35, { solido: true }); const t = piezas('wooden_crate_01').medidas.y, l = pon('sotano/vintage_oil_lamp', 0.02, t, -0.15, 0.4, { e: 0.62, sin: /flame|glass/ }); candil(l, 0.62); }
  // cada cosa en su columna: las iguales, una detrás de otra; lo grande abajo y en medio, lo pequeño arriba
  const l = Object.entries(h().cosas).filter(([id, n]) => n && medida(id)).map(([id, n]) => { let [a, y, b] = medida(id), g = 0; if (b > a) { g = PI / 2; [a, b] = [b, a]; } return { id, n: Math.min(n, 5), a, y, b, g }; }).filter((o) => o.a < 1.12).sort((p, q) => q.a * q.b - p.a * p.b), orden = [0, 1, 2, 3, 4]; const fin = orden.map(() => -0.56);
  for (const o of l) { let q = o.n; while (q > 0) { const f = orden.find((k) => alt[k] !== undefined && fin[k] + o.a < 0.57); if (f === undefined) break; const hondo = o.b * o.a > 0.2 ? 1 : Math.max(1, Math.min(4, Math.floor(0.4 / (o.b + 0.02)))), k = Math.min(q, hondo), pila = o.y < 0.16 && o.a > 0.3 ? 2 : 1; for (let i = 0; i < k; i++) cosa(o.id, x + fin[f] + o.a / 2, alt[f] * 0.9, z - 0.16 + (hondo > 1 ? i * (o.b + 0.02) + o.b / 2 - 0.04 : 0.15), o.g + (az() - 0.5) * 0.16); q -= k; if (pila > 1 && q > 0 && k === 1) { cosa(o.id, x + fin[f] + o.a / 2, alt[f] * 0.9 + o.y, z - 0.01, o.g + 0.05); q--; } fin[f] += o.a + 0.03; } }
}
const medida = (id) => una('med_' + id, () => { if (HECHOS[id]) { const b = new THREE.Box3().setFromObject(una('h_' + id, HECHOS[id])); return b.getSize(new V()).toArray(); } if (!modelos['sueltos/' + id]) return null; return piezas('sueltos/' + id).medidas.toArray(); });
/** A qué altura tiene las baldas un mueble: caras grandes que miran hacia arriba. */
function alturas(id, e) { const q = new Map(), a = new V(), b = new V(), c = new V(), n = new V(); for (const { geo } of piezas(id)) { const p = geo.attributes.position, ix = geo.index, N = ix ? ix.count : p.count; for (let i = 0; i < N; i += 3) { const [u, v, w] = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); a.fromBufferAttribute(p, u); b.fromBufferAttribute(p, v); c.fromBufferAttribute(p, w); n.subVectors(b, a).cross(c.clone().sub(a)); const s = n.length() / 2; if (n.y / (2 * s) < 0.95) continue; const y = Math.round(a.y * e * 100) / 100; q.set(y, (q.get(y) || 0) + s * e * e); } } const l = [...q].sort((x, y) => x[0] - y[0]), r = []; for (const [y, s] of l) { if (s < 0.12) continue; if (r.length && y - r.at(-1) < 0.12) r[r.length - 1] = y; else r.push(y); } return r; }

// --- luces --------------------------------------------------------------------------------------------
const halo = una.bind(null, 'halo', () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), d = x.createRadialGradient(64, 64, 0, 64, 64, 64); d.addColorStop(0, 'rgba(255,255,255,.55)'); d.addColorStop(0.25, 'rgba(255,255,255,.14)'); d.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = d; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); });
function brillo(x, y, z, color, t = 0.5) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(x, y, z); s.scale.setScalar(t); vivo.add(s); return s; }
const LUZ = (l, x, y, z, color, f) => { l.position.set(x, y, z); l.color.set(color); l.intensity = l.userData.f = f; };
/** La bombilla encendida, boca abajo. */
function bombilla(x, y, z, color, f, principal) { const o = pon('lightbulb_01', x, y, z, 0, { gx: PI, sombra: false }); o.traverse((q) => { if (q.isMesh && /glass/i.test(q.material.name)) { q.material = std({ color: 0xffe2b0, emissive: color, emissiveIntensity: 5 }); } }); brillo(x, y - 0.06, z, color, 0.55); if (principal) LUZ(luces.a, x, y - 0.13, z, color, 12 * f); }
function fluor(x, z) { const i = x < 0 ? 'b' : 'c'; malla(new THREE.BoxGeometry(0.13, 0.045, 1.24), M.blanco, x, H - 0.0225, z); const t = una('tuboF', () => std({ color: 0xffffff, emissive: FRIO, emissiveIntensity: 4.2 })); for (const s of [-1, 1]) { malla(new THREE.CylinderGeometry(0.013, 0.013, 1.14, 12).rotateX(PI / 2), t, x + s * 0.035, H - 0.066, z, 0, { sombra: false }); for (const q of [-1, 1]) malla(new THREE.BoxGeometry(0.035, 0.05, 0.02), M.blanco, x + s * 0.035, H - 0.06, z + q * 0.58); } LUZ(luces[i], x, H - 0.17, z, FRIO, 6.5); }
function aplique(x, z) { const y = H - 0.02; malla(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 18), M.hierro, x, H - 0.025, z); bombilla(x, H - 0.05, z, TUNGSTENO, 0); const m = M.hierro; for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; tubo([[x + Math.cos(a) * 0.05, y - 0.03, z + Math.sin(a) * 0.05], [x + Math.cos(a) * 0.058, y - 0.12, z + Math.sin(a) * 0.058], [x, y - 0.175, z]], 0.0022, m, { lados: 5, n: 14, sombra: false }); } malla(new THREE.TorusGeometry(0.056, 0.0024, 6, 24).rotateX(PI / 2), m, x, y - 0.09, z, 0, { sombra: false }); const k = ['d', 'e', 'f'].find((q) => !luces[q].intensity); if (k) LUZ(luces[k], x, H - 0.24, z, TUNGSTENO, 2.4); }
/** La llama de un quinqué. */
function candil(o, e) { const p = o.position, y = p.y + 0.5 * e, m = una('llama', () => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.5, 0.5) })); const g = una('gotaLlama', () => new THREE.LatheGeometry([[0, 0], [0.006, 0.004], [0.0085, 0.013], [0.006, 0.026], [0.002, 0.04], [0, 0.046]].map(([a, b]) => new THREE.Vector2(a, b)), 12)); const f = malla(g, m, p.x, y, p.z, 0, { sombra: false }); brasas.push({ o: f }); const s = brillo(p.x, y + 0.02, p.z, 0xffc27c, 0.4); brasas.push({ s }); malla(una('tubo de cristal', () => new THREE.LatheGeometry([[0.016, 0], [0.0165, 0.014], [0.028, 0.04], [0.0275, 0.062], [0.0175, 0.098], [0.015, 0.13], [0.0145, 0.215], [0.0165, 0.222]].map(([a, b]) => new THREE.Vector2(a, b)), 28)), una('cristal fino', () => std({ color: 0xffe9cc, transparent: true, opacity: 0.17, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false, envMap: entorno.luz, envMapIntensity: 1.6 })), p.x, p.y + 0.435 * e, p.z, 0, { sombra: false }); o.traverse((q) => { if (q.isMesh) q.castShadow = false; }); LUZ(luces.q, p.x, y + 0.05, p.z - 0.0, 0xffa048, nv('luz') ? 0.7 : 9); }
/** El foco del flexo: sale de su tulipa. */
function flexo(o) { const b = new THREE.Box3().setFromObject(o), p = new V((b.min.x + b.max.x) / 2, b.max.y - 0.12, b.max.z - 0.07); luces.g.position.copy(p); luces.g.target.position.set(p.x + 0.1, 0.88, p.z + 0.08); luces.g.color.set(TUNGSTENO); luces.g.intensity = luces.g.userData.f = 5; }
function interruptor(y) { malla(new RoundedBoxGeometry(0.03, 0.085, 0.085, 2, 0.008), una('baquelita', () => std({ color: 0x17120e, roughness: 0.4 })), -X + 0.015, y, -1.05); malla(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 12).rotateZ(PI / 2), M.blanco, -X + 0.04, y, -1.05); }

/** Pone en el cuarto lo que toque a cada nivel. */
function amuebla() {
  if (vivo) { esc.remove(vivo); vivo.traverse((o) => { if (o.isSprite) o.material.dispose(); else if (o.geometry && !queda.has(o.geometry)) o.geometry.dispose(); }); } for (const c of cajas) obra.mundo.quita(c); cajas = []; brasas = []; vivo = new THREE.Group(); esc.add(vivo); az = azar(4242); for (const k in luces) if (k !== 'v') luces[k].intensity = luces[k].userData.f = 0;
  for (const id in R.MODULOS) { const n = nv(id), s = SITIO[id]; if (n) { NIVEL[id](n); continue; } const q = tiza(R.MODULOS[id].nombre), [x, y, z, g] = s.r; malla(q.g, q.m, x + Math.sin(g) * 0.012, y, z + Math.cos(g) * 0.012, g, { sombra: false }); if (s.s) { const a = hueco(s.s[2], s.s[3]); malla(a.g, a.m, s.s[0], 0.004, s.s[1], 0, { sombra: false }); } }
  baldas(); aire.intensity = [0.45, 0.35, 0.55, 0.6][nv('luz')]; if (nv('estufa')) { LUZ(luces.s, -2.2, 0.36, -1.8, 0xff6a1c, 6); luces.s.target.position.set(-2.1, 0.1, -0.6); } vivo.updateMatrixWorld(true);
}
function monta() {
  esc = new THREE.Scene(); esc.background = new THREE.Color(0x05070a); esc.environment = entorno.luz; esc.environmentIntensity = 0.1; esc.add((aire = new THREE.HemisphereLight(0x8f9cab, 0x6a5c4e, 0.3)));
  const p = (k, sombra) => { const l = (luces[k] = new THREE.PointLight(0xffffff, 0, 0, 1.7)); l.userData.f = 0; if (sombra) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.002; l.shadow.normalBias = 0.02; l.shadow.camera.near = 0.06; l.shadow.radius = 3; } esc.add(l); }; p('a', true); p('b', true); p('c', true); for (const k of 'defq') p(k, k === 'q'); luces.s = new THREE.SpotLight(0xffffff, 0, 6, 1.25, 1, 1.6); esc.add(luces.s, luces.s.target);
  luces.g = new THREE.SpotLight(0xffffff, 0, 3, 0.75, 0.6, 1.6); esc.add(luces.g, luces.g.target); const v = (luces.v = new THREE.SpotLight(SODIO, 95, 14, 0.24, 0.5, 1.6)); v.userData.f = 95; v.position.set(1.7, 4.6, -Z - 5.4); v.target.position.set(-0.75, 0.9, -Z + 1.2); v.castShadow = true; v.shadow.mapSize.set(2048, 2048); v.shadow.bias = -0.0006; v.shadow.camera.near = 1; esc.add(v, v.target);
  cuarto(); jug = new Jugador(obra.mundo); amuebla();
}

// --- la hoja de lo que miras -----------------------------------------------------------------------
const foto = (id) => `public/iconos/${id}.webp`, txt = (t, c, s) => Object.assign(document.createElement(t), { className: c || '', textContent: s ?? '' });
const cosita = (id, t, falta) => { const d = txt('div', 'cosa' + (falta ? ' falta' : '')), i = document.createElement('img'); i.src = foto(id); i.alt = ''; d.append(i, txt('span', '', OBJETOS[id].nombre), txt('b', '', t)); return d; };
let pintado = '';
function hoja() {
  const H0 = $('reforma'), t = rotulo('KeyF') || 'usar'; const k = mira ? mira + JSON.stringify(h()) + t : ''; if (k === pintado) return; pintado = k; H0.hidden = !mira; if (!mira) return;
  const l = []; if (mira === 'puerta') l.push(txt('h2', '', 'La calle'), txt('p', '', 'Sales con la Glock, el casco, el portaplacas y lo que te da el sótano.'), ...Object.keys(R.MODULOS).filter((id) => id !== 'luz' && nv(id)).map((id) => txt('p', 'da', R.ayuda(id, nv(id)) + '.')), tecla(t, 'Empezar partida'));
  else if (mira === 'baldas') { const c = Object.entries(h().cosas), f = Object.entries(R.falta(h())); l.push(txt('h2', '', 'Lo que tienes guardado')); if (c.length) { const d = txt('div', 'cosas'); d.append(...c.map(([id, n]) => cosita(id, n))); l.push(d); } else l.push(txt('p', '', 'Nada todavía. Lo que metas en la caja segura llega aquí aunque te maten, y desde un atajo o un refugio puedes mandar un trineo.')); if (f.length) { const d = txt('div', 'cosas'); d.append(...f.map(([id, n]) => cosita(id, n, true))); l.push(txt('h3', '', 'Falta para subir todo un nivel'), d); } }
  else { const m = R.MODULOS[mira], n = nv(mira), v = txt('div', 'ventanas'), no = R.no(h(), mira); for (let i = 0; i < R.TOPE; i++) v.append(txt('i', i < n ? 'si' : '')); v.setAttribute('role', 'img'); v.setAttribute('aria-label', n ? `Nivel ${n} de ${R.TOPE}` : 'Sin montar'); l.push(txt('h2', '', m.nombre), v, txt('p', '', `${m.para}.`)); if (n) l.push(txt('p', 'da', `Ahora: ${R.ayuda(mira, n).replace(/^./, (c) => c.toLowerCase())}.`));
    if (n < R.TOPE) { const d = txt('div', 'cosas'); d.append(...R.pide(h(), mira).map((x) => cosita(x.id, `${x.hay} de ${x.n}`, x.hay < x.n))); l.push(txt('h3', '', `${m.niveles[n].hace}`), txt('p', '', `${R.ayuda(mira, n + 1)}.`), d, no ? txt('p', 'no', `${no}.`) : tecla(t, n ? 'Mantén para mejorarlo' : 'Mantén para montarlo')); } else l.push(txt('p', 'no', 'Está al máximo.')); }
  H0.replaceChildren(...l);
}
const tecla = (t, s) => { const d = txt('div', 'pulsa'); d.append(txt('b', '', t), txt('span', '', s), txt('i')); return d; };

// --- estar dentro ---------------------------------------------------------------------------------------
/** Prepara el sótano (la primera vez se construye) y deja al jugador junto a la puerta. `fin(calle)` = al salir: true si sales a jugar. */
export async function abre(render, lente, fin) {
  alSalir = fin; if (!esc) monta(); else amuebla(); jug.reset({ x: -3.05, z: 0.2, giro: -PI / 2 }); jug.efecto = lente.fuerza; tec.clear(); mira = null; pintado = ' '; pulsa = 0; funde = null; tiempo = 0; $('oscuro').style.opacity = 0; esc.updateMatrixWorld(true); jug.camara(cam); sombras(render); await render.compileAsync(esc, cam); hoja(); $('sotano').hidden = false; S.ambiente(); S.bajoTierra(true);
}
const sombras = (render) => { render.shadowMap.needsUpdate = true; };
export function cierra() { $('sotano').hidden = true; $('reforma').hidden = true; tec.clear(); calla(); S.bajoTierra(false); }
export const pulsaTecla = (a) => { tec.add(a); if (a === 'Space') tec.salta = true; if (a === 'KeyF' && mira === 'puerta' && !funde) alSalir(true); };
export const sueltaTecla = (a) => { tec.delete(a); if (a === 'KeyF') pulsa = 0; };
export const sueltaTodo = () => { tec.clear(); pulsa = 0; };
export const gira = (x, y, s) => jug?.mirar(x, y, 0.0021 * s);

function apunta() {
  const o = jug.ojo, d = jug.dir, v = new V(); let r = null, mejor = 9; for (const [id, s] of [...Object.entries(SITIO), ['puerta', PUERTA], ['baldas', BALDAS]]) { v.set(...s.p).sub(o); const l = Math.hypot(v.x, v.z); if (l > 2.5) continue; const a = Math.atan2(v.x, v.z), b = Math.atan2(d.x, d.z), g = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); if (g > 0.62) continue; const c = g + l * 0.12; if (c < mejor) { mejor = c; r = id; } } return r;
}
/** Se monta: unos segundos de trabajo a oscuras, con sus golpes, y al volver la luz ya está puesto. */
function obras(id, render) { funde = { t: 0, id, hecho: false, golpes: [0.35, 0.62, 0.9, 1.25, 1.5].map((t) => t + Math.random() * 0.06) }; void render; S.rebusca(); }
function sonidos(dt) { const e = nv('estufa'), g = nv('luz') === 3; suena.t = (suena.t || 0) - dt; if (e && suena.t <= 0) { suena.t = 0.15 + Math.random() * 1.1; S.chasquido(new V(-2.2, 0.5, -2.1)); } { if (g && !suena.g) suena.g = S.bucle('generador', new V(-3.4, 0.4, -2.2)); const f = nv('luz') === 2 || g; if (f && !suena.f) suena.f = S.bucle('zumbido', new V(0, H, 0)); } }
function calla() { for (const k of ['g', 'f']) { suena[k]?.(); suena[k] = null; } }
/** Un fotograma entero. */
export function paso(dt, render, lente) {
  tiempo += dt; const quieto = !!funde; for (let n = Math.max(1, Math.ceil(dt * 60 - 0.01)), k = n; k--;) jug.tick(dt / n, quieto ? new Set() : tec, NADA, () => {}); jug.camara(cam); const w = innerWidth / innerHeight; if (cam.aspect !== w) { cam.aspect = w; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true);
  mira = funde ? null : apunta(); hoja(); const puede = mira && SITIO[mira] && nv(mira) < R.TOPE && !R.no(h(), mira); if (puede && tec.has('KeyF')) { pulsa += dt / 0.9; if (pulsa >= 1) { pulsa = 0; tec.delete('KeyF'); obras(mira, render); } } else pulsa = 0; { const i = $('reforma').querySelector('.pulsa i'); if (i) i.style.transform = `scaleX(${pulsa})`; }
  if (funde) { const f = funde; f.t += dt; while (f.golpes.length && f.t > f.golpes[0]) { f.golpes.shift(); S.objetoCae(new V(...SITIO[f.id].p), 2.6, Math.random() < 0.5 ? 'metal' : 'arma'); } if (f.t > 1 && !f.hecho) { f.hecho = true; if (R.monta(h(), f.id)) salva(); amuebla(); esc.updateMatrixWorld(true); sombras(render); } $('oscuro').style.opacity = Math.max(0, Math.min(1, f.t < 1.7 ? f.t * 4 : 1 - (f.t - 1.7) * 2)); if (f.t > 2.2) { funde = null; $('oscuro').style.opacity = 0; S.clic(1500); } }
  // lo único que se mueve: la llama, las brasas y la nieve de fuera
  const fl = 0.86 + 0.09 * Math.sin(tiempo * 11.3) + 0.05 * Math.sin(tiempo * 23.7 + 1) + 0.05 * Math.sin(tiempo * 5.1); luces.q.intensity = luces.q.userData.f * fl; luces.s.intensity = luces.s.userData.f * (0.8 + 0.2 * Math.sin(tiempo * 7.3) * Math.sin(tiempo * 3.1) + 0.12 * Math.sin(tiempo * 17)); for (const b of brasas) { if (b.o) b.o.scale.set(1, 0.85 + fl * 0.25, 1); if (b.s) b.s.material.opacity = 0.42 * fl; }
  { const P = nieve.p.geometry.attributes.position; for (let i = 0; i < P.count; i++) { let y = P.getY(i) - nieve.v[i * 2] * dt; if (y < 1.85) y += 1.2; P.setY(i, y); P.setX(i, P.getX(i) + Math.sin(tiempo * 1.3 + nieve.v[i * 2 + 1]) * 0.06 * dt); } P.needsUpdate = true; }
  { const d = cam.getWorldDirection(new V()); S.oyente(cam.position, d.x, d.y, d.z); } sonidos(dt); const f = lente.frio, vaho = nv('estufa') ? 0 : 0.5; f.x = lente.fuerza; f.y = (jug.resp / (PI * 2)) % 1; f.z += (vaho * lente.fuerza - f.z) * Math.min(1, dt * 2); f.w += (0 - f.w) * Math.min(1, dt * 3); const br = lente.bruma; lente.bruma = null; lente.pintar(esc, cam, null, null, dt, 0, null); lente.bruma = br;
}
/** Para las pruebas. */
export const _ = { get esc() { return esc; }, get jug() { return jug; }, cam, luces, amuebla: (r) => { amuebla(); esc.updateMatrixWorld(true); r.shadowMap.needsUpdate = true; pintado = ' '; }, get mira() { return mira; }, get mundo() { return obra.mundo; }, tec, SITIO, get funde() { return funde; }, get vivo() { return vivo; }, alturas };
