// Piezas con las que se monta una calle: aceras, locales, coches, contenedores, vallas, farolas, el cordón y los letreros. Las usan el barrio real (mapa.js) y los generados (barrio.js).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { piezas } from './carga.js';
import { cocheAbierto, seAbre } from './maleteros.js';
import { luce } from './noche.js';
import { uRel } from './relieve.js';
import { M, az, azar, entre, uno, lienzo, rotulo, desgaste } from './taller.js';

const V = THREE.Vector3, PI = Math.PI;
const TIN = [null, null, [0.62, 0.63, 0.64], [0.75, 0.74, 0.7], [0.1, 0.13, 0.16], [0.14, 0.24, 0.18], [0.4, 0.08, 0.07], [0.5, 0.45, 0.33], [0.13, 0.2, 0.34]], MODELO = ['vaz2107', 'vaz2107', 'vaz2104', 'vaz2104', 'nexia', 'nexia', 'nexia', 'samara', 'samara', 'trabant', 'izh', 'covered_car', 'zuk'];
let gLuz, mLuz, gM, mM; // montones de nieve: los mismos para todos los mapas

/** arboles: [x, z] que ya se sabe que irán, para no aparcar encima. semilla: la de los maleteros abiertos. */
export function piezasCalle(o, { arboles = [], semilla = 77 } = {}) {
  const { mundo, lotes, mat } = o;
  const acera = (x0, x1, z0, z1) => { o.caja(mat.acera, (x0 + x1) / 2, 0.055, (z0 + z1) / 2, x1 - x0, 0.14, z1 - z0, { esc: 2.4 }); mundo.caja((x0 + x1) / 2, (z0 + z1) / 2, 0, 0.125, (x1 - x0) / 2, (z1 - z0) / 2, { bala: false }); };
  const local = ({ x0, x1, z0, z1, h = 3.4, m = mat.yeso, letras = [], pers = [] }) => {
    o.muro(m, x0, x1, 0, h, z0, z1, { esc: 2.8 }); const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    o.caja(mat.hormigon, cx, 0.22, cz, w + 0.08, 0.44, d + 0.08); o.caja(mat.hormigon, cx, h + 0.08, cz, w + 0.6, 0.2, d + 0.6); o.caja(mat.nieve, cx, h + 0.24, cz, w + 0.35, 0.14, d + 0.35);
    const cara = { e: [x1, 1, PI / 2], o: [x0, -1, -PI / 2], s: [z1, 1, 0], n: [z0, -1, PI] };
    for (const [c, p, f] of pers) { const [q, s, g] = cara[c]; lotes.modelo('rollershutter_door', f ? 'graffiti' : '^rollershutter_door(?!_graffiti)', /[eo]/.test(c) ? M(q + s * 0.18, 0, p, g, [2.2, 1, 1]) : M(p, 0, q + s * 0.18, g, [2.2, 1, 1])); }
    for (const [c, p, t, fondo, tinta, l = 4.4] of letras) { const [q, s, g] = cara[c], mt = rotulo(t, fondo, tinta, 1024, 150); /[eo]/.test(c) ? o.cartel(mt, q + s * 0.14, h - 0.42, p, l, 0.64, g) : o.cartel(mt, p, h - 0.42, q + s * 0.14, l, 0.64, g); /[eo]/.test(c) ? o.caja(mat.negro, q + s * 0.06, h - 0.42, p, 0.12, 0.72, l + 0.1) : o.caja(mat.negro, p, h - 0.42, q + s * 0.06, l + 0.1, 0.72, 0.12); }
  };
  const maletas = azar(semilla); // uno de cada tres coches tiene el maletero abierto, si detrás hay sitio para una persona
  o.coche = (id, x, z, giro, { tinte = null, nieve = 0.9, abre = maletas() < 0.36 } = {}) => {
    const s = piezas(id).medidas, l = s.z / 2, van = id === 'zuk' || id === 'camion', [tx, tz] = o.local(x, z, giro, 0, -l - 0.75);
    if (abre && seAbre(id) && (() => { const p = { x: tx, y: 0.2, z: tz }; mundo.separar(p, 0.5, 1.7, 0.1); return Math.hypot(p.x - tx, p.z - tz) < 0.02; })()) cocheAbierto(o, id, x, z, giro, { nieve, tinte }); else lotes.modelo(id, null, M(x, 0, z, giro), { nieve, tinte }, { lejos: 170 });
    if (van) o.solidos(x, z, giro, [[-s.x / 2 + 0.15, s.x / 2 - 0.15, 0, s.y, -l, l]]); else o.solidos(x, z, giro, [[-0.82, 0.82, 0, 0.88, -l, l], [-0.66, 0.66, 0.88, s.y - 0.04, -l * 0.62, l * 0.38]]);
  };
  const peligro = () => lienzo(300, 300, (g, w, h) => { g.fillStyle = '#e2b52c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b1b19'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#1b1b19'; g.beginPath(); for (const [i, [x, y]] of [[168, 34], [104, 122], [146, 122], [122, 196], [200, 96], [156, 96], [190, 34]].entries()) g[i ? 'lineTo' : 'moveTo'](x, y); g.fill(); g.font = '700 34px Bahnschrift, Arial'; g.textAlign = 'center'; g.fillText('НЕ ПИПАЙ!', w / 2, 232); g.font = '700 23px Bahnschrift, Arial'; g.fillText('ОПАСНО ЗА ЖИВОТА', w / 2, 268); desgaste(g, w, h, 90); });
  const rincon = (x, y, z, nombre, tabla) => o.dentro.push({ pos: new V(x, y, z), nombre, tabla, sitio: 'calle' }); // se registra algo que ya está puesto como decorado
  const cubos = (x, z, giro, l) => l.forEach((t, i) => { const [a, b] = o.local(x, z, giro, i * 1.5 - (l.length - 1) * 0.75, 0); o.atrezo('contenedor', null, a, b, giro + entre(-0.12, 0.12), { fis: 'metal', viste: { nieve: 1, tinte: { a: [0.85, 0.62, 0.1], v: [0.12, 0.34, 0.16], g: [0.33, 0.34, 0.35], z: null }[t] } }); if (i === 0 || i === 2) rincon(a, 1, b, 'Contenedor de basura', 'basura'); });
  const cerca = (x, z, r) => arboles.some((a) => Math.hypot(a[0] - x, a[1] - z) < r), libre = (x, z, r = 1.5) => { const p = { x, y: 0.2, z }; mundo.separar(p, Math.min(r, 0.95), 5, 0.1); return Math.hypot(p.x - x, p.z - z) < 0.02; };
  const aparca = (x, z, giro, id = uno(MODELO)) => { const g = giro + (az() < 0.5 ? PI : 0) + entre(-0.05, 0.05), [a, b] = o.local(x, z, g, 0, 1.5), [c, d] = o.local(x, z, g, 0, -1.5); if (cerca(x, z, 1.5) || cerca(a, b, 1.2) || cerca(c, d, 1.2) || !libre(x, z) || !libre(a, b) || !libre(c, d)) return; o.coche(id, x, z, g, { tinte: /vaz|nexia|trabant/.test(id) ? (id === 'trabant' ? uno([[0.3, 0.35, 0.29], [0.2, 0.28, 0.35], [0.4, 0.35, 0.22]]) : uno(TIN)) : null }); };
  const fila = (x0, z0, x1, z1, prob, paso = 5.9) => { const l = Math.hypot(x1 - x0, z1 - z0), g = Math.atan2(x1 - x0, z1 - z0); for (let k = 3; k < l - 2; k += paso) if (az() < prob) aparca(x0 + ((x1 - x0) * k) / l, z0 + ((z1 - z0) * k) / l, g); };
  const mueble = (id, x, z, g, op) => o.atrezo(id, null, x, z, g, { y: o.piso(x, z) - 0.02, fis: 'metal', ...op });
  const alambre = lienzo(256, 256, (g, w) => { g.clearRect(0, 0, w, w); g.strokeStyle = '#8b9092'; g.lineWidth = 5; for (let i = -4; i < 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 256, 256); g.moveTo(i * 64, 256); g.lineTo(i * 64 + 256, 0); g.stroke(); } }); Object.assign(alambre, { alphaTest: 0.3, side: 2, metalness: 0.6, roughness: 0.5, alphaToCoverage: true }); alambre.map.wrapS = alambre.map.wrapT = THREE.RepeatWrapping;
  /** Valla de alambre de 3 m, con huecos para pasar. */
  const valla = (x0, z0, x1, z1, h = 3) => { const l = Math.hypot(x1 - x0, z1 - z0), g = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(l / 2.6)); for (let i = 0; i <= n; i++) o.caja(mat.acero, x0 + ((x1 - x0) * i) / n, h / 2, z0 + ((z1 - z0) * i) / n, 0.06, h, 0.06); for (const y of [0.1, h - 0.04]) o.caja(mat.acero, (x0 + x1) / 2, y, (z0 + z1) / 2, l, 0.04, 0.04, { giro: g }); const p = new THREE.PlaneGeometry(l, h - 0.1), uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * l) / 0.32, (uv.getY(i) * h) / 0.32); o.pon(alambre, p.applyMatrix4(M((x0 + x1) / 2, h / 2, (z0 + z1) / 2, g))); mundo.caja((x0 + x1) / 2, (z0 + z1) / 2, 0, h, l / 2, 0.06, { giro: g, bala: false }); };
  const farola = (x, z, g) => { if (!libre(x, z, 0.3)) return; if (luce(x, z)) { const y = o.piso(x, z) + 4.78; lotes.mete('farolaLuz', gLuz ??= new THREE.CylinderGeometry(0.075, 0.095, 0.3, 12), mLuz ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.1, 1.05) }), M(x, y, z), false, { lejos: 300 }); (o.farolas ??= []).push({ x, y: y - 0.05, z }); } lotes.modelo('street_lamp_01', null, M(x, o.piso(x, z), z, g, 1.45), {}, { lejos: 170 }); mundo.caja(x, z, 0.1, 5, 0.09, 0.09, { mat: 'metal', marca: false }); };
  const cinta = lienzo(128, 16, (g, w, h) => { g.fillStyle = '#d9d6cd'; g.fillRect(0, 0, w, h); g.fillStyle = '#a5322a'; for (let i = -1; i < 4; i++) { g.beginPath(); g.moveTo(i * 32, h); g.lineTo(i * 32 + 16, h); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 16, 0); g.fill(); } });
  cinta.map.wrapS = THREE.RepeatWrapping; cinta.side = THREE.DoubleSide;
  const cordon = (x0, z0, x1, z1) => {
    const l = Math.hypot(x1 - x0, z1 - z0), giro = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(l / 6));
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k; if (!libre(x, z, 0.5)) continue; lotes.modelo('concrete_road_barrier' + (i % 3 === 1 ? '_02' : ''), null, M(x, 0, z, giro + entre(-0.12, 0.12)), {}); mundo.caja(x, z, 0, 0.85, 0.8, 0.3, { giro }); }
    for (let i = 0; i <= n; i++) o.caja(mat.acero, x0 + ((x1 - x0) * i) / n, 0.6, z0 + ((z1 - z0) * i) / n, 0.05, 1.2, 0.05);
    const g = new THREE.PlaneGeometry(l, 0.09), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * l) / 0.72); o.pon(cinta, g.applyMatrix4(M((x0 + x1) / 2, 1.08, (z0 + z1) / 2, giro)));
    mundo.caja((x0 + x1) / 2, (z0 + z1) / 2, 0, 14, l / 2, 0.35, { giro, bala: false });
  };
  /** Salida en el cordón: hueco entre dos esquinas con barreras, cartel y un tope invisible detrás. */
  const paso = (x, z, giro, r = 4) => { o.solidos(x, z, giro, [[-r, r, 0, 14, 3, 3.6], [-r - 0.5, -r, 0, 14, -0.3, 3.5], [r, r + 0.5, 0, 14, -0.3, 3.5]]); for (const c of mundo.cajas.slice(-3)) c.bala = false; for (const s of [-1, 1]) { const [a, b] = o.local(x, z, giro, s * (r - 1.2), 0); o.atrezo('concrete_road_barrier', null, a, b, giro + s * 0.12); } const b = M(x, 0, z, giro + PI), lx = r - 1; for (const s of [-0.8, 0.8]) o.caja(mat.acero, lx + s, 1, 0.45, 0.06, 2, 0.06, { base: b }); o.caja(mat.negro, lx, 1.75, 0.5, 1.9, 0.46, 0.05, { base: b }); o.cartel(haceKpp(), lx, 1.75, 0.53, 1.84, 0.4, 0, b); };
  let kpp; const haceKpp = () => (kpp ??= rotulo('КПП · СТОП', '#a5322a', '#eee9dc', 1024, 220));
  const calle = (bg, lat) => lienzo(768, 200, (g, w, h) => { g.fillStyle = '#1f3f7a'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#f1efe6'; g.lineWidth = 6; g.strokeRect(9, 9, w - 18, h - 18); g.textAlign = 'center'; g.font = '700 74px Bahnschrift, Arial'; g.fillText(bg, w / 2, 98, w * 0.9); g.font = '400 42px Bahnschrift, Arial'; g.fillText(lat, w / 2, 160, w * 0.9); desgaste(g, w, h, 90); });
  const numero = (t) => lienzo(768, 384, (g, w, h) => { g.fillStyle = 'rgba(42,58,70,.82)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 330px Bahnschrift, Arial'; g.fillText(t, w / 2, h / 2 + 18); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(0,0,0,${az() * 0.6})`; g.fillRect(az() * w, az() * h, az() * 16, az() * 6); } }, true);
  const aviso = () => lienzo(256, 360, (g, w, h) => { g.fillStyle = '#cfc8b4'; g.fillRect(0, 0, w, h); g.fillStyle = '#8f2f24'; g.fillRect(0, 0, w, 74); g.fillStyle = '#efe8d4'; g.font = '700 42px Bahnschrift, Arial'; g.textAlign = 'center'; g.fillText('ВНИМАНИЕ', w / 2, 52); g.fillStyle = '#2b2a27'; g.font = '600 24px Bahnschrift, Arial'; ['Квартал 9', 'е под', 'карантина.', 'Преминаването', 'е забранено.'].forEach((t, i) => g.fillText(t, w / 2, 128 + i * 42)); desgaste(g, w, h, 160); });
  if (!gM) {
    gM = new THREE.IcosahedronGeometry(1, 11); gM.deleteAttribute('normal'); gM.deleteAttribute('uv'); gM = mergeVertices(gM, 1e-4); { const p = gM.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.12 * Math.sin(x * 3 + z * 2) + 0.07 * Math.sin(z * 5 - x * 4) + 0.03 * Math.sin(x * 13 + y * 9) + 0.02 * Math.sin(z * 19 + x * 7) + 0.012 * Math.sin(x * 31 + z * 23) * Math.sin(z * 27 - y * 17); p.setXYZ(i, x * k, Math.max(-0.1, y * k), z * k); } gM.computeVertexNormals(); const uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * 0.5 + 0.5; uv[i * 2 + 1] = p.getZ(i) * 0.5 + 0.5 + p.getY(i) * 0.2; } gM.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    mM = mat.nieve.clone(); for (const t of ['map', 'normalMap', 'roughnessMap']) { mM[t] = mM[t].clone(); mM[t].repeat.set(2, 1.4); }
  }
  /** Montones de nieve a lo largo de una línea. */
  const montones = (x0, z0, x1, z1, n, bajo = false) => { for (let i = 0; i < n; i++) { const k = az(), x = x0 + (x1 - x0) * k + entre(-0.25, 0.25), z = z0 + (z1 - z0) * k + entre(-0.25, 0.25); lotes.mete('monton', gM, mM, bajo ? M(x, -0.02, z, Math.atan2(x1 - x0, z1 - z0) + entre(-0.15, 0.15), [entre(0.3, 0.55), entre(0.07, 0.19), entre(0.9, 1.9)]) : M(x, 0, z, az() * 6, [entre(0.35, 0.8), entre(0.14, 0.4), entre(0.5, 1.4)]), true, { lejos: 90 }); } };
  // --- bombillas: dos luces de verdad que van siempre a las dos lámparas más cercanas
  const focos = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 8, 1.7); o.escena.add(l); return { l, a: null, k: 0 }; }); let tLuz = 0, reloj = 0;
  const alumbra = (c, dt) => {
    reloj += dt; if ((tLuz -= dt) <= 0) { tLuz = 0.15; const l = o.lamparas.map((a) => [a, Math.hypot(a.pos.x - c.x, (a.pos.y - c.y) * 1.6, a.pos.z - c.z)]).filter((q) => q[1] < 26).sort((a, b) => a[1] - b[1]).map((q) => q[0]); uRel.rlLam.value.forEach((v, i) => (l[i] ? v.set(l[i].pos.x, l[i].pos.y, l[i].pos.z, l[i].fuerza) : v.set(0, -99, 0, 0))); l.length = Math.min(2, l.length); /* las cuatro primeras dan sombra en el relieve */ for (const f of focos) if (!l.includes(f.a)) f.a = null; for (const a of l) if (!focos.some((f) => f.a === a)) { const f = focos.find((q) => !q.a); f.a = a; f.k = 0; f.l.position.copy(a.pos); f.l.color.set(a.color); f.l.distance = a.alcance; } }
    const mal = Math.sin(reloj * 23) * Math.sin(reloj * 7.3) * Math.sin(reloj * 1.7) > 0.32; if (o.tuboFalla) o.tuboFalla.emissiveIntensity = mal ? 0.25 : 2.6;
    for (const f of focos) { f.k = Math.min(1, f.k + dt * 5); f.l.intensity = f.a ? f.a.fuerza * f.k * (f.a.parpadea && mal ? 0.12 : 1) : 0; }
  };
  return { acera, local, peligro, rincon, cubos, libre, cerca, aparca, fila, mueble, alambre, valla, farola, cinta, cordon, paso, haceKpp, calle, numero, aviso, montones, alumbra };
}
