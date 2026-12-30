// Pinturas (skins) de cada arma y de los guantes. Solo cambian el aspecto. Cada pintura dice de qué material es cada zona del arma (cajón, madera, cañón, piezas pequeñas…),
// dibuja encima en tres vistas (izquierda, derecha y arriba, en estampas.js) y puede añadir o quitar piezas (adornos.js). El dibujo lleva color, relieve, aspereza, metal y luz propia.
import * as THREE from 'three';
import { pinta } from './estampas.js';
import { trae, pintaGuante } from './guantes.js';
import { ADORNOS } from './adornos.js';

const V4 = THREE.Vector4, V3 = THREE.Vector3;
/** Zonas: 0 cajón o corredera, 1 madera o polímero (lo que se agarra), 2 cañón y miras, 3 piezas pequeñas, 4 cargador, 5 accesorios, 6 tubo del silenciador, 7 lo que una pintura puede quitar (en la M4, la mira).
 *  caja = z, z, y, y y medio ancho del arma en mm; s = puntos por mm; zona(malla, caja del trozo) = a cuál pertenece cada trozo suelto. */
export const ARMAS = {
  polimero: { nombre: 'Glock 17', caja: [-146, 58, -77, 66, 18], s: 7, techo: 27, zona: (n, a, b) => (/^corredera_3/.test(n) ? (b.z - a.z > 60 ? 0 : 3) : /^canon/.test(n) ? 2 : /^armazon_[12]/.test(n) ? 1 : /^cargador/.test(n) ? 4 : 3) },
  mr133: { nombre: 'MR-133', caja: [-708, 434, -150, 54, 28], s: 3.1, zona: (n, a, b) => (/^bomba/.test(n) ? (b.z - a.z > 180 && a.y < -25 ? 1 : 3) : /^armazon/.test(n) ? (a.z > 40 && b.z > 420 ? 1 : a.z < -500 && b.z > 40 ? 0 : a.z < -700 ? 2 : 3) : 3) },
  mp5: { nombre: 'MP5', caja: [-330, 353, -182, 90, 32], s: 4.2, zona: (n, a, b) => (/^cargador/.test(n) ? 4 : /^armazon_1/.test(n) ? (a.x < -22.5 && a.y < -35 && b.z > 100 && a.z < -280 ? 0 : (a.z > 70 && b.z > 340) || (a.y < -130) || (a.x < -29 && b.z < -95) ? 1 : a.y > -1 && b.z < -65 && a.z > -120 && b.x - a.x > 38 ? 0 : b.z < -90 ? 2 : 3) : 3) },
  ak74: { nombre: 'AK-74M', caja: [-585, 360, -191, 75, 25], s: 3.5, zona: (n, a, b) => (/^cargador/.test(n) ? 4 : /^armazon/.test(n) ? (b.z - a.z > 250 && a.z < -100 && b.z > 100 ? 0 : (a.z > 110 && b.z > 355 && a.y < -70) || a.y < -120 || (a.z < -314 && b.z < -140 && b.z > -190 && b.x > 16) || (Math.abs(a.x) > 16.5 && Math.abs(b.x) > 16.5 && a.z < -290 && b.z < -146 && b.z > -150) ? 1 : (a.z < -400 && b.z < -300) || (b.x > 12 && a.y > 20 && b.y > 68 && a.z < -180) ? 2 : (a.x < -20 && b.x < -16 && a.z < -49 && b.z > 74) || (a.x < -15.5 && b.x < -10.5 && a.y > -17.5 && b.y < -14.5 && b.z < -15) ? 7 : 3) : 3) },
  m4a4: { nombre: 'M4A4', caja: [-660, 330, -184, 95, 36], s: 3.2, zona: (n, a, b) => (n === 'Base' ? (b.z - a.z > 12 ? 0 : 3) : n === 'Grip' || n === 'Stock' ? 1 : n === 'Magazine' ? 4 : n === 'Barrel' ? (b.x - a.x > 30 ? 5 : 2) : n ? 3 : b.z < -514 ? 6 : b.z < -495 ? 3 : a.z > -170 && b.y > 58 ? 7 : a.y > 50 ? 5 : 1) },
};
/** precio = monedas; zonas: { n: [color, aspereza, metal, cuánto dibujo lleva, cuánto se nota el sombreado de debajo, relieve] } (0 en el color = como viene de fábrica); desg = desgaste; hueco = cuánto se oscurece lo hundido; quita = zonas que desaparecen. */
export const PINTURAS = {
  rosa: { de: 'polimero', nombre: 'Rosa de Kazanlak', dice: 'Acero pavonado con rosas embutidas en oro. Cachas de palisandro.', precio: 90, fondo: '#141a26', zonas: { 0: [0x1a2236, 0.24, 1, 1, 0.3, 1], 1: [0x17130f, 0.62, 0, 1, 0.55, 0.8], 2: [0xc8963a, 0.24, 1, 0, 0.3, 0], 3: [0xb9862f, 0.3, 1, 0, 0.4, 0], 4: [0x15161a, 0.4, 0.8, 0, 0.5, 0] }, desg: 0.25, hueco: 2.4 },
  troyan: { de: 'polimero', nombre: 'Barro de Troyan', dice: 'Esmalte de la gota, como los platos de la cerámica de Troyan. El armazón se queda en barro.', precio: 60, fondo: '#5b2d14', zonas: { 0: [0x5b2d14, 0.13, 0, 1, 0.25, 0.5], 1: [0x8a4727, 0.86, 0, 1, 0.6, 0.6], 2: [0x8b5a2e, 0.35, 1, 0, 0.3, 0], 3: [0x2c1a10, 0.3, 0, 0, 0.4, 0], 4: [0x6d3820, 0.8, 0, 0, 0.5, 0] }, desg: 0.12, hueco: 1.2 },
  bloque: { de: 'polimero', nombre: 'Bloque 329', dice: 'La corredera es un bloque de paneles con las ventanas encendidas. Lleva compensador.', precio: 130, fondo: '#6f6d68', zonas: { 0: [0x716e68, 0.88, 0, 1, 0.25, 1.5], 1: [0x3c3d3e, 0.86, 0, 1, 0.6, 0.8], 2: [0x8a6a3c, 0.4, 1, 0, 0.3, 0], 3: [0x4a2c1d, 0.7, 0.5, 0, 0.5, 0], 4: [0x37383a, 0.8, 0, 0, 0.5, 0] }, desg: 0.1, hueco: 1.6 },
  boyana: { de: 'mr133', nombre: 'Cacería de Boyana', dice: 'Cajón plateado con ciervos y abetos grabados a buril, nogal picado y canana de cuero.', precio: 110, fondo: '#a9a59b', zonas: { 0: [0xa39f95, 0.3, 1, 1, 0.15, 1], 1: [0x4a2614, 0.4, 0, 1, 0.35, 0.8], 2: [0x12151c, 0.3, 1, 0, 0.4, 0], 3: [0xb08038, 0.3, 1, 0, 0.4, 0] }, desg: 0.3, hueco: 2.6 },
  cobre: { de: 'mr133', nombre: 'Cobre de calderero', dice: 'Cobre batido a martillo con cardenillo en los huecos. Culata forrada en cuero cosido.', precio: 80, fondo: '#a4552c', zonas: { 0: [0xa4552c, 0.34, 1, 1, 0.2, 1.3], 1: [0x53301b, 0.72, 0, 1, 0.3, 1.2], 2: [0x7a4426, 0.4, 1, 1, 0.3, 1], 3: [0x1c1a18, 0.45, 0.9, 0, 0.5, 0] }, desg: 0.2, hueco: 2 },
  kukeri: { de: 'mr133', nombre: 'Kukeri', dice: 'La máscara que asusta al invierno, con pelo de cabra, dientes y dos cencerros que se mueven.', precio: 130, fondo: '#1a1512', zonas: { 0: [0x7d1a18, 0.6, 0, 1, 0.3, 1.1], 1: [0x1c1613, 0.9, 0, 1, 0.3, 1.4], 2: [0x181512, 0.55, 0.5, 0, 0.5, 0], 3: [0x9c6a2c, 0.42, 1, 0, 0.4, 0] }, desg: 0.45, hueco: 1.8 },
  escarcha: { de: 'mp5', nombre: 'Helada negra', dice: 'Acero azul de noche con helechos de escarcha y carámbanos.', precio: 80, fondo: '#0d1c30', zonas: { 0: [0x1b3f66, 0.3, 0.85, 1, 0.3, 1], 1: [0x13263c, 0.48, 0.3, 1, 0.4, 1], 2: [0x3d5a78, 0.3, 1, 0, 0.3, 0], 3: [0x7f9bb5, 0.28, 1, 0, 0.3, 0], 4: [0x0f1f33, 0.35, 0.8, 1, 0.4, 0.8] }, desg: 0.12, hueco: 0.9 },
  mosaico: { de: 'mp5', nombre: 'Mosaico de parada', dice: 'Teselas de vidrio puestas una a una, con el sol y las palomas de los murales de los setenta.', precio: 100, fondo: '#77716a', zonas: { 0: [0x77716a, 0.9, 0, 1, 0.12, 1.3], 1: [0x77716a, 0.9, 0, 1, 0.12, 1.3], 2: [0x6d6a64, 0.8, 0.1, 0, 0.4, 0], 3: [0xb58a35, 0.35, 1, 0, 0.4, 0], 4: [0x77716a, 0.9, 0, 1, 0.12, 1.3] }, desg: 0.05, hueco: 1.1 },
  neon: { de: 'mp5', nombre: 'Rótulo de Lyulin', dice: 'Negro lacado con tubos de neón que se encienden de verdad.', precio: 140, fondo: '#08080c', zonas: { 0: [0x08080c, 0.2, 0.2, 1, 0.3, 0.5], 1: [0x0b0b10, 0.3, 0, 1, 0.4, 0.5], 2: [0x34343c, 0.3, 1, 0, 0.3, 0], 3: [0x55555f, 0.28, 1, 0, 0.3, 0], 4: [0x0a0a0e, 0.25, 0.2, 1, 0.3, 0.5] }, desg: 0.12, hueco: 1 },
  tryavna: { de: 'ak74', nombre: 'Talla de Tryavna', dice: 'Nogal tallado con el sol de los techos de Tryavna. Cajón pavonado, sin raíl y con filetes de plata.', precio: 120, fondo: '#5a2f16', zonas: { 0: [0x222c40, 0.27, 1, 1, 0.3, 1], 1: [0x5a2f16, 0.42, 0, 1, 0.3, 1.5], 2: [0x14171d, 0.34, 1, 0, 0.4, 0], 3: [0xa89f8e, 0.3, 1, 0, 0.4, 0], 4: [0x171a20, 0.36, 0.9, 1, 0.5, 0.8] }, desg: 0.25, hueco: 2.8, quita: [7] },
  kilim: { de: 'ak74', nombre: 'Kilim de Chiprovtsi', dice: 'Forrado con alfombra de Chiprovtsi, tejida y rematada, y una martenitsa colgada del cañón.', precio: 100, fondo: '#7d1f20', zonas: { 0: [0x1b1a1a, 0.46, 0.8, 1, 0.5, 0.9], 1: [0x7d1f20, 0.95, 0, 1, 0.22, 1.3], 2: [0x1a1918, 0.45, 0.9, 0, 0.5, 0], 3: [0x2b2724, 0.42, 0.9, 0, 0.5, 0], 4: [0x6d1a1c, 0.55, 0.1, 1, 0.4, 0.8] }, desg: 0.35, hueco: 1.5 },
  placa: { de: 'ak74', nombre: 'Placa de calle', dice: 'Chapa esmaltada de las esquinas de Lyulin, con sus desconchones, y el número del portal atornillado.', precio: 70, fondo: '#123a78', zonas: { 0: [0x0f3473, 0.2, 0, 1, 0.25, 1], 1: [0xcfd0c6, 0.45, 0, 1, 0.35, 0.8], 2: [0x2a2b2d, 0.5, 0.8, 0, 0.5, 0], 3: [0x3a3a3b, 0.45, 0.9, 0, 0.5, 0], 4: [0x0f3473, 0.22, 0, 1, 0.35, 0.8] }, desg: 0.3, hueco: 1.2, quita: [7] },
  vitosha: { de: 'm4a4', nombre: 'Vitosha', dice: 'El monte de Sofía en láminas recortadas, con la senda marcada hasta Cherni Vrah. Culata de fresno y una brújula colgada.', precio: 120, fondo: '#10273f', mira: [0x10161d, 0.42, 0.8, 0, 0.5, 0], zonas: { 0: [0x3f7f9d, 0.5, 0, 1, 0.22, 1.3], 1: [0xc99c63, 0.4, 0, 1, 0.35, 0.8], 2: [0x1a2028, 0.34, 1, 0, 0.4, 0], 3: [0x232b34, 0.36, 0.95, 0, 0.45, 0], 4: [0x17466a, 0.5, 0, 1, 0.3, 1.3], 5: [0x17466a, 0.5, 0, 1, 0.4, 1.2], 6: [0x10273f, 0.5, 0, 1, 0.2, 1.3] }, desg: 0.1, hueco: 1.3 },
  leon: { de: 'm4a4', nombre: 'León', dice: 'Esmalte verde sobre metal labrado en rayos, con el león y los filetes en oro.', precio: 150, fondo: '#07412a', mira: [0x121615, 0.42, 0.8, 0, 0.5, 0], zonas: { 0: [0x07412a, 0.14, 0.55, 1, 0.2, 1], 1: [0xd4cbb4, 0.4, 0, 1, 0.35, 0.8], 2: [0x15181a, 0.35, 1, 0, 0.4, 0], 3: [0xc4943a, 0.26, 1, 0, 0.3, 0], 4: [0x07412a, 0.16, 0.55, 1, 0.3, 0.9], 5: [0x14191a, 0.4, 0.8, 1, 0.5, 0.5], 6: [0x07412a, 0.16, 0.5, 1, 0.2, 0.8] }, desg: 0.12, hueco: 1.6 },
  pravets: { de: 'm4a4', nombre: 'Právets 82', dice: 'El ordenador de los colegios: plástico crema, pantalla de fósforo encendida, teclas en la culata y el cargador hecho placa.', precio: 160, fondo: '#c9bfa5', mira: [0x2b231b, 0.5, 0.1, 0, 0.5, 0], zonas: { 0: [0xc9bfa5, 0.6, 0, 1, 0.35, 1], 1: [0xc9bfa5, 0.6, 0, 1, 0.4, 0.9], 2: [0xa9aaa6, 0.32, 1, 0, 0.35, 0], 3: [0x33291f, 0.55, 0, 0, 0.45, 0], 4: [0x0c4a2c, 0.3, 0, 1, 0.3, 1], 5: [0x9a9c9c, 0.42, 0, 1, 0.45, 1], 6: [0xc9bfa5, 0.6, 0, 1, 0.25, 1.2] }, desg: 0.1, hueco: 1.4 },
  lana: { de: 'guantes', nombre: 'Martenitsa', dice: 'Los hilos rojo y blanco de marzo: dorso rojo, lados blancos y tiras trenzadas.', precio: 40, rel: 1, hueco: 0.8 },
  shevitsa: { de: 'guantes', nombre: 'Bordado de Lyulin', dice: 'Cuero negro y granate con las estrellas de ocho puntas bordadas a punto de cruz en el dorso.', precio: 60, rel: 1.3, hueco: 0.8 },
  soldador: { de: 'guantes', nombre: 'Cuero de soldador', dice: 'Serraje tostado con pespuntes amarillos, tiras de latón y las puntas tiznadas.', precio: 30, rel: 1, hueco: 0.8 },
};
/** Qué se puede pintar y con qué, en el orden en que se consiguen las armas. */
export const PIEZAS = Object.fromEntries([...['polimero', 'mr133', 'mp5', 'ak74', 'm4a4'].map((k) => [k, ARMAS[k].nombre]), ['guantes', 'Guantes']].map(([k, nombre]) => [k, { nombre, de: Object.keys(PINTURAS).filter((p) => PINTURAS[p].de === k) }]));

let liso; const nada = () => (liso ??= (() => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 0]), 1, 1); t.needsUpdate = true; return t; })());
const U = Object.fromEntries(Object.keys(PIEZAS).map((k) => [k, { pOn: { value: 0 }, pC: { value: Array.from({ length: 8 }, () => new V4(-1, 0, 0, 0)) }, pM: { value: Array.from({ length: 8 }, () => new V4(1, 0, 0, 0)) }, pQ: { value: 0 }, pS: { value: new V4(1, 1, 1, 1) }, pB: { value: new V4() }, pE: { value: new THREE.Vector2(1, 1) }, pV: { value: 0 }, pD: { value: 1 }, pZ: { value: 1 }, pT1: { value: null }, pT2: { value: null } }]));
for (const u of Object.values(U)) u.pT1.value = u.pT2.value = nada();

/** Los puntos de una pintura. Lo usa también el hilo aparte (pintor.js). */
const medidas = (id) => { const p = PINTURAS[id]; return p.de === 'guantes' ? { azulejo: true } : { caja: ARMAS[p.de].caja, s: ARMAS[p.de].s, azulejo: false, fondo: p.fondo }; };
const hechos = new Map(), esperan = new Map(); let hilo, turno = 0;
/** Dibuja una pintura sin parar el juego: en otro hilo, y si el navegador no puede, aquí mismo. Lo guarda hasta que nadie lo quiera. */
function dibuja(id) {
  if (hechos.has(id)) return hechos.get(id); const q = { listo: null }; hechos.set(id, q); const aqui = async () => (q.listo = PINTURAS[id].de === 'guantes' ? pintaGuante(id, await trae()) : pinta(id, medidas(id)));
  if (hilo === undefined) try { hilo = new Worker(new URL('./pintor.js', import.meta.url), { type: 'module' }); hilo.onmessage = ({ data: d }) => { esperan.get(d.n)?.(d.r); esperan.delete(d.n); }; hilo.onerror = () => { hilo = null; for (const f of esperan.values()) f(null); esperan.clear(); }; } catch { hilo = null; }
  q.va = hilo ? new Promise((bien) => { const n = ++turno; esperan.set(n, bien); hilo.postMessage({ n, id, m: medidas(id) }); }).then((r) => (q.listo = r ?? aqui())) : Promise.resolve().then(aqui); return q;
}
const textura = (d, W, H, sr, g) => { const x = new THREE.DataTexture(d, W, H); x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.anisotropy = 8; if (sr) x.colorSpace = THREE.SRGBColorSpace; if (g) x.wrapS = x.wrapT = THREE.RepeatWrapping; x.needsUpdate = true; return x; };
/** Tira los dibujos que ya no lleva nadie. */
const limpia = () => { const usa = new Set([...Object.values(quiere), ...Object.values(puesta)]); for (const id of hechos.keys()) if (!usa.has(id)) hechos.delete(id); };
const puesta = {}, quiere = {}, vivas = new Map(), C = new THREE.Color(); // puesta = lo que se ve ahora; quiere = lo elegido, que no se dibuja hasta que hay un arma a la que ponérselo
/** Trozos sueltos de una geometría, juntando los vértices que están en el mismo sitio: el número de trozo de cada vértice. */
function trozos(geo) {
  const p = geo.attributes.position, ix = geo.index, de = new Map(), rep = new Int32Array(p.count), pa = [], raiz = (i) => { while (pa[i] !== i) i = pa[i] = pa[pa[i]]; return i; };
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 20000)},${Math.round(p.getY(i) * 20000)},${Math.round(p.getZ(i) * 20000)}`; let q = de.get(k); if (q === undefined) { q = pa.length; de.set(k, q); pa.push(q); } rep[i] = q; }
  const n = ix ? ix.count : p.count, g = (i) => rep[ix ? ix.getX(i) : i]; for (let i = 0; i < n; i += 3) { const a = raiz(g(i)); pa[raiz(g(i + 1))] = a; pa[raiz(g(i + 2))] = raiz(a); } for (let i = 0; i < rep.length; i++) rep[i] = raiz(rep[i]); return rep;
}
/** Apunta en cada vértice dónde está en el arma y de qué zona es. Solo hace falta la primera vez que se pinta. */
function marca(tipo, piezas) {
  const v = new V3(), N = new THREE.Matrix3(); for (const [o, m] of piezas) {
    const g = o.geometry; if (g.attributes.aZ) continue; const p = g.attributes.position, n = g.attributes.normal, A = new Float32Array(p.count * 3), B = new Float32Array(p.count * 3), Z = new Float32Array(p.count), t = trozos(g), c = new Map(); N.getNormalMatrix(m); let q = o, nom = ''; while (q && !nom) { nom = q.name; q = q.parent; }
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(A, i * 3); let b = c.get(t[i]); if (!b) c.set(t[i], (b = new THREE.Box3())); b.expandByPoint(v.multiplyScalar(1000)); v.fromBufferAttribute(n, i).applyMatrix3(N).normalize().toArray(B, i * 3); }
    const z = new Map([...c].map(([k, b]) => [k, ARMAS[tipo].zona(nom, b.min, b.max)])); for (let i = 0; i < p.count; i++) Z[i] = z.get(t[i]); g.setAttribute('aA', new THREE.BufferAttribute(A, 3)); g.setAttribute('aN', new THREE.BufferAttribute(B, 3)); g.setAttribute('aZ', new THREE.BufferAttribute(Z, 1));
  }
}
/** Un arma recién montada, con todo en su sitio: se apunta para vestirla. Devuelve el arma. */
export function apunta(tipo, arma) {
  if (!U[tipo]) return arma; arma.grupo.updateMatrixWorld(true); const inv = arma.grupo.matrixWorld.clone().invert(), l = []; arma.grupo.traverse((o) => { if (o.isMesh && o.material.userData.pinta === tipo) l.push([o, inv.clone().multiply(o.matrixWorld)]); });
  if (!vivas.has(tipo)) vivas.set(tipo, []); const e = { arma, l, adornos: [] }; vivas.get(tipo).push(e); arma.adornos = { paso: (dt, giro, sitio) => { for (const a of e.adornos) a.paso?.(dt, giro, sitio); } }; if (quiere[tipo] !== undefined) { const id = quiere[tipo]; if (puesta[tipo] === id && (!id || hechos.get(id)?.listo)) adorna(tipo, e, id); else pon(tipo, id); } return arma;
}
/** Un arma que ya no se va a ver. Si era la última de su clase, se sueltan sus mapas. */
export function olvida(tipo, arma) { const l = vivas.get(tipo), i = l?.findIndex((e) => e.arma === arma) ?? -1; if (i < 0) return; adorna(tipo, l[i], null); l.splice(i, 1); if (l.length) return; vivas.delete(tipo); const u = U[tipo]; for (const t of [u.pT1, u.pT2]) { if (t.value !== liso) t.value.dispose(); t.value = nada(); } u.pOn.value = 0; delete puesta[tipo]; }
function adorna(tipo, e, id) { if (id) marca(tipo, e.l); for (const a of e.adornos) a.quita(); e.adornos = id && ADORNOS[id] ? ADORNOS[id](e.arma) : []; }

/** Pone una pintura (null = como viene de fábrica) en todos los modelos de esa pieza. Sin ningún arma montada se queda dibujada y pendiente. Devuelve una promesa: se ve en cuanto está dibujada. */
export function pon(pieza, id) {
  id ||= null; quiere[pieza] = id; limpia(); const q = id ? dibuja(id) : null, l = vivas.get(pieza); if ((pieza !== 'guantes' && !l) || puesta[pieza] === id) return q?.va ?? Promise.resolve(); puesta[pieza] = id;
  if (!q || q.listo) { viste(pieza, id, q?.listo); return Promise.resolve(); } return q.va.then(() => { if (puesta[pieza] === id) viste(pieza, id, q.listo); });
}
function viste(pieza, id, d) {
  const guante = pieza === 'guantes', u = U[pieza], p = PINTURAS[id]; for (const t of [u.pT1, u.pT2]) { if (t.value !== liso) t.value.dispose(); t.value = nada(); } for (const e of vivas.get(pieza) || []) adorna(pieza, e, id); if (!p) { u.pOn.value = 0; return; }
  const m = { W: d.W, H: d.H, a: textura(d.a, d.W, d.H, true, guante), b: textura(d.b, d.W, d.H, false, guante) }; u.pT1.value = m.a; u.pT2.value = m.b; u.pOn.value = 1; u.pV.value = p.hueco || 0; u.pD.value = p.desg ?? 1; u.pQ.value = (p.quita || []).reduce((a, z) => a + 2 ** z, 0); u.pE.value.set(1 / m.W, 1 / m.H);
  if (guante) { u.pB.value.set(1, 1, p.rel, 1); return; }
  const [z0, z1, y0, y1, xh] = ARMAS[pieza].caja, L = z1 - z0, H = 2 * (y1 - y0) + 2 * xh; u.pS.value.set(1000 / L, 1000 / H, (y1 - y0) / 1000, xh / 1000); u.pB.value.set(z0 / 1000, y1 / 1000, L / m.W, (ARMAS[pieza].techo ?? -999) / 1000);
  for (let i = 0; i < 8; i++) { const z = p.zonas[i] ?? (i === 7 ? p.mira ?? p.zonas[3] : i > 4 ? p.zonas[1] : p.zonas[3]); if (!z[0]) { u.pC.value[i].set(-1, 0, 0, 0); continue; } C.set(z[0]); u.pC.value[i].set(C.r, C.g, C.b, z[3]); u.pM.value[i].set(z[1], z[2], z[4], z[5]); }
}
/** La que lleva puesta ahora. */
export const lleva = (pieza) => puesta[pieza] ?? null;

const VERT = ['varying vec3 vA, vAn, vEx, vEy, vEz; varying float vZ;', 'vEx=normalize((modelViewMatrix*vec4(1.,0.,0.,0.)).xyz); vEy=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz); vEz=normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz);'];
const CABEZA = `varying vec3 vA, vAn, vEx, vEy, vEz; varying float vZ; uniform float pOn, pV, pD, pQ; uniform vec4 pC[8], pM[8], pS, pB; uniform vec2 pE; uniform sampler2D pT1, pT2;
  vec3 pMira(vec2 u, out vec4 m){ m=texture2D(pT2,u); float a=texture2D(pT2,u+vec2(pE.x,0.)).r, b=texture2D(pT2,u-vec2(pE.x,0.)).r, c=texture2D(pT2,u+vec2(0.,pE.y)).r, d=texture2D(pT2,u-vec2(0.,pE.y)).r, h=texture2D(pT2,u,3.5).r; return vec3(a-b,c-d,m.r-h); }`;
/** Lo de las armas: tres vistas mezcladas según hacia dónde mira la superficie. */
const ARMA = `float pA=0., pRu=0., pMe=0., pLu=0.; vec3 pNo=vec3(0.);
  if(pOn>.5){ int z=int(vZ+.5); vec4 zc=pC[z], zm=pM[z]; if(mod(floor(pQ/exp2(float(z))+.001),2.)>.5) discard;
    if(zc.r>=0.){ pA=1.; vec3 n=normalize(vAn), q=abs(n); float ar=smoothstep(-.12,.12,q.y-q.x), fr=1.-smoothstep(.72,.92,q.z), sg=n.x<0.?1.:-1.; vec4 m1,m2;
      float uz=(vA.z-pB.x)*pS.x; vec2 a=vec2(n.x<0.?uz:1.-uz,((n.x<0.?0.:pS.z)+pB.y-vA.y)*pS.y), b=vec2(uz,(2.*pS.z+pS.w-vA.x)*pS.y); vec3 g1=pMira(a,m1), g2=pMira(b,m2); vec4 c=mix(texture2D(pT1,a),texture2D(pT1,b),ar), m=mix(m1,m2,ar);
      float t=c.a*zc.a*fr*(1.-ar*step(vA.y,pB.w)), l=dot(diffuseColor.rgb,vec3(.3,.59,.11))/pL, cav=mix(g1.z,g2.z,ar)*zc.a*fr; vec3 k=mix(zc.rgb,c.rgb,t); k*=mix(1.,clamp(l,.25,1.8),zm.z)*(1.+clamp(cav*pV,-.75,.3)); diffuseColor.rgb=k; pRu=mix(zm.x,m.g,t); pMe=mix(zm.y,m.b,t); pLu=m.a*t*4.;
      float e=.5*zm.w*zc.a*fr/(2.*pB.z); pNo=(vEz*g1.x*sg-vEy*g1.y)*e*(1.-ar)+(vEz*g2.x-vEx*g2.y)*e*ar*step(pB.w,vA.y); } }`;
/** Lo de los guantes: el dibujo sigue el patrón del guante, que ya trae su grano y sus costuras. */
const GUANTE = `float pA=0., pRu=0., pMe=0., pLu=0.; vec3 pNo=vec3(0.);
  if(pOn>.5){ pA=1.; vec4 m; vec3 g=pMira(vA.xy,m); diffuseColor.rgb=texture2D(pT1,vA.xy).rgb*(1.+clamp(g.z*pV,-.7,.3)); pRu=m.g; pMe=m.b;
    vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); vec2 dh=vec2(dFdx(m.r),dFdy(m.r))*.0006*pB.z; vec3 N0=normalize(vNormal), r1=cross(dy,N0), r2=cross(N0,dx); float de=dot(dx,r1); pNo=clamp((sign(de)*(dh.x*r1+dh.y*r2))/max(abs(de),1e-9),-1.,1.); }`;

/** Prepara un material para llevar pintura. luz = lo claro que es de media lo de debajo, para conservar su sombreado. */
export function pintable(m, pieza, luz = 0.03) {
  if (m.userData.pinta) return m; m.userData.pinta = pieza; const g = pieza === 'guantes', u = U[pieza], antes = m.onBeforeCompile, clave = m.customProgramCacheKey.bind(m), k0 = antes === THREE.Material.prototype.onBeforeCompile ? '' : clave();
  m.customProgramCacheKey = () => k0 + 'pinta' + g; m.onBeforeCompile = (s, r) => {
    antes?.call(m, s, r); Object.assign(s.uniforms, u, { pL: { value: luz } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${g ? '' : 'attribute vec3 aA, aN; attribute float aZ;'} ${VERT[0]}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${g ? 'vA=vec3(uv.x,1.-uv.y,0.); vAn=normal; vZ=0.;' : 'vA=aA; vAn=aN; vZ=aZ;'} ${VERT[1]}`);
    s.fragmentShader = s.fragmentShader.replace('*uGas;', '*uGas*(pOn>.5?pD:1.);').replace('#include <common>', `#include <common>\nuniform float pL; ${CABEZA}`).replace('#include <map_fragment>', `#include <map_fragment>\n${g ? GUANTE : ARMA}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(pA>.5) normal=normalize(normal-(pNo-normal*dot(pNo,normal)));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(pA>.5){ metalnessFactor=pMe; roughnessFactor=pRu; }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*pLu;');
  }; m.needsUpdate = true; return m;
}
