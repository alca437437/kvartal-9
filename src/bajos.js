// Los bajos de los bloques: la entrada de cada portal (rellano, escalera de lado, barandillas y marquesina con sus pies) y lo que
// hay al pie de la fachada: acera perimetral, nieve arrimada, ventanucos del sótano, parterres con arbustos, bancos, papeleras, bicis…
// Todo va en coordenadas de fachada: x a lo largo, y arriba, z hacia la calle (z = 0 es la pared).
import * as THREE from 'three';
import { M, az, entre, uno, lienzo, rotulo, desgaste } from './taller.js';
import { vestir } from './carga.js';
import { dado } from './noche.js';
let gBase, gBola, mSi;

const V = THREE.Vector3, PI = Math.PI;
const indexa = (g) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
/** Tubo redondo entre dos puntos. */
export const tubo = (o, m, a, b, r, base, lados = 8) => { const p = new V(...a), q = new V(...b), d = q.clone().sub(p), l = d.length(), g = new THREE.CylinderGeometry(r, r, l, lados, 1); o.pon(m, g.applyMatrix4(new THREE.Matrix4().compose(p.add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), d.divideScalar(l)), new V(1, 1, 1)).premultiply(base))); };
/** Manto (nieve o tierra) sobre un rectángulo: alto(u, v) con u, v de 0 a 1. UV en metros. */
const manto = (o, m, x0, x1, z0, z1, alto, base, paso = 0.3, esc = 2.2) => {
  const w = x1 - x0, d = z1 - z0, nx = Math.max(2, Math.round(w / paso)), nz = Math.max(3, Math.round(d / (paso * 0.7))), g = new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-PI / 2), p = g.attributes.position, uv = g.attributes.uv, k = az() * 9;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5, v = p.getZ(i) / d + 0.5; p.setY(i, alto(u, v, u * w)); uv.setXY(i, (u * w) / esc + k, (v * d) / esc + k); }
  g.computeVertexNormals(); o.pon(m, g.applyMatrix4(new THREE.Matrix4().makeTranslation((x0 + x1) / 2, 0, (z0 + z1) / 2).premultiply(base)));
};
const onda = (s) => { const a = az() * 9, b = az() * 9, c = az() * 9; return (x) => (Math.sin(x * 0.9 * s + a) * 0.5 + Math.sin(x * 2.3 * s + b) * 0.3 + Math.sin(x * 5.1 * s + c) * 0.2) * 0.5 + 0.5; };

/** Materiales propios: pinturas de barandilla, tierra con nieve, hielo y los papeles pegados junto a la puerta. */
let hechas;
export function pinturas(o) {
  if (o.bajos ??= hechas) return o.bajos; const p = (c) => vestir(o.std({ color: c, roughness: 0.55, metalness: 0.25 }), { nieve: 0.55, detalle: 0.8 });
  const hojas = lienzo(1024, 512, (g, w, h) => {
    const T = [['СЪОБЩЕНИЕ', ['Няма топла вода', 'до второ', 'нареждане.', 'Топлофикация'], '#1d2f55'], ['ВЪЗПОМЕНАНИЕ', ['Една година', 'без теб.', 'Поклон пред', 'светлата памет.'], '#111'], ['ИЗВОЗВАМ', ['стари мебели', 'дърва, въглища', 'мазета, тавани', 'по всяко време'], '#8f2a1e'], ['ОБЩО СЪБРАНИЕ', ['на входа', 'събота, 18 ч.', 'Домоуправител'], '#24421f']];
    T.forEach(([t, l, c], i) => { const x = i * 256; g.fillStyle = ['#d9d5c6', '#e6e4da', '#d8c98e', '#cfd6cf'][i]; g.fillRect(x, 0, 256, h); if (i === 1) { g.strokeStyle = '#111'; g.lineWidth = 12; g.strokeRect(x + 14, 14, 228, h - 28); g.fillStyle = '#6d6d6a'; g.fillRect(x + 78, 92, 100, 126); g.fillStyle = '#a9a7a1'; g.beginPath(); g.arc(x + 128, 140, 26, 0, 7); g.fill(); g.fillRect(x + 92, 172, 72, 46); }
      g.fillStyle = c; g.textAlign = 'center'; g.font = '700 32px Bahnschrift, Arial'; g.fillText(t, x + 128, 64, 214); g.fillStyle = '#2a2a28'; g.font = '400 27px Bahnschrift, Arial'; l.forEach((s, k) => g.fillText(s, x + 128, (i === 1 ? 270 : 140) + k * 48, 208)); });
    desgaste(g, w, h, 200); });
  const portero = lienzo(256, 384, (g, w, h) => { g.fillStyle = '#7d8284'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b2e30'; g.fillRect(24, 20, w - 48, 78); g.fillStyle = '#55595b'; for (let i = 0; i < 6; i++) g.fillRect(34, 30 + i * 11, w - 68, 4); for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) { g.fillStyle = '#d8d5c8'; g.fillRect(26 + i * 108, 116 + j * 31, 66, 20); g.fillStyle = '#1c1e1f'; g.beginPath(); g.arc(108 + i * 108, 126 + j * 31, 9, 0, 7); g.fill(); } desgaste(g, w, h, 120); });
  return (o.bajos = hechas = { tubos: [0xa5802f, 0x55704c, 0x7d3e2c, 0x44627a, 0x9a6a34, 0x8b8e88].map(p), colores: [p(0x35584a), p(0x31506e), p(0x6b3a2b), p(0x585d5f)], hojas, portero, tierra: o.tex('barro', 0xa39a90, {}, { nieve: 0.62 }), rejilla: p(0x2f3336), madera: vestir(o.std({ color: 0x5c4030, roughness: 0.75 }), { nieve: 0.5, detalle: 0.8 }),
    hielo: o.std({ color: 0xd6e4ea, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.72 }) });
}
const papel = (o, base, x, y, z, i, w = 0.21, h = 0.3) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (i + uv.getX(k)) / 4); o.pon(pinturas(o).hojas, g.applyMatrix4(M(x, y, z, 0).multiply(new THREE.Matrix4().makeRotationZ(entre(-0.05, 0.05))).premultiply(base))); };

/** Barandilla entre dos puntos (pie a, pie b): montantes con placa, pasamanos y barrotes. */
export function barandilla(o, m, a, b, base, { alto = 0.95, montantes = null, barrotes = true } = {}) {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = montantes ?? Math.max(1, Math.round(l / 1.1)), en = (k, h) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + h, a[2] + (b[2] - a[2]) * k];
  for (let i = 0; i <= n; i++) { const p = en(i / n, 0); tubo(o, m, [p[0], p[1] - 0.03, p[2]], [p[0], p[1] + alto, p[2]], 0.021, base); o.caja(m, p[0], p[1] + 0.006, p[2], 0.1, 0.014, 0.1, { base }); }
  tubo(o, m, en(0, alto), en(1, alto), 0.026, base, 10); tubo(o, m, en(0, 0.16), en(1, 0.16), 0.014, base, 6); tubo(o, m, en(0, alto - 0.13), en(1, alto - 0.13), 0.014, base, 6);
  if (barrotes) { const k = Math.round(l / 0.13); for (let i = 1; i < k; i++) tubo(o, m, en(i / k, 0.16), en(i / k, alto - 0.13), 0.0075, base, 5); }
}

/** Entrada de un portal. xd = centro de la puerta, zp = cara de la pared, umbral = alto del suelo de la puerta, dintel = alto del hueco, techo = tope para la marquesina. Devuelve la franja de fachada que ocupa. */
export function entrada(o, base, giro, { xd, zp, ancho, umbral, dintel, techo, letra, num, tinta = 0, izq = -3, sencilla = false }) {
  const { mat, mundo, lotes } = o, P = pinturas(o), m = P.colores[tinta % P.colores.length], n = Math.round(umbral / 0.16), alza = umbral / n, huella = 0.3;
  const x0 = xd - 0.98, x1 = xd + 0.98, z1 = zp + 1.42, zA = zp + 0.12, xF = x0 - (n - 1) * huella; // rellano de x0 a x1; la escalera baja hacia −x pegada a la pared
  const fis = (a, b, y0, y1, c, d, op) => { const q = new V((a + b) / 2, 0, (c + d) / 2).applyMatrix4(base); mundo.caja(q.x, q.z, y0, y1, (b - a) / 2, (d - c) / 2, { giro, ...op }); };
  // rellano: cuerpo de hormigón y losa que vuela tres centímetros
  o.caja(mat.hormigon, (x0 + x1) / 2, (umbral - 0.09) / 2, (zp - 0.5 + z1) / 2, x1 - x0, umbral - 0.09, z1 - zp + 0.5, { base }); o.caja(mat.acera, (x0 + x1) / 2, umbral - 0.049 /* 4 mm por debajo del suelo de dentro: a la misma altura, parpadeaban */, (zp - 0.5 + z1 + 0.03) / 2, x1 - x0 + 0.06, 0.09, z1 - zp + 0.53, { base, esc: 2.4 }); fis(x0, x1, 0, umbral, zp - 0.4, z1);
  // peldaños macizos con su huella
  for (let i = 1; i < n; i++) { const y = umbral - i * alza, b = x0 - (i - 1) * huella, a = b - huella; o.caja(mat.hormigon, (a + b) / 2, (y - 0.045) / 2, (zA + z1) / 2, huella, y - 0.045, z1 - zA, { base }); o.caja(mat.acera, (a + b) / 2 - 0.012, y - 0.022, (zA + z1) / 2, huella + 0.03, 0.045, z1 - zA + 0.02, { base, esc: 2.4 }); fis(a, b, 0, y, zA, z1); }
  // zancas: murete inclinado a cada lado, con el canto siguiendo los peldaños
  const zanca = new THREE.Shape([[xF - 0.06, 0], [x0, 0], [x0, umbral - 0.02], [x0 - 0.02, umbral + 0.03], [xF - 0.06, alza + 0.05]].map((q) => new THREE.Vector2(...q)));
  for (const z of [z1 - 0.01, zA - 0.11]) { const g = indexa(new THREE.ExtrudeGeometry(zanca, { depth: 0.12, bevelEnabled: false })), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3); o.pon(mat.hormigon, g.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, z).premultiply(base))); }
  // barandillas: escalera, frente y costado del rellano
  const zB = z1 + 0.05, zR = z1 - 0.07, pie = xF - 0.02; barandilla(o, m, [x0, umbral + 0.03, zB], [pie, alza + 0.05, zB], base, { montantes: 2 }); barandilla(o, m, [x0 + 0.06, umbral, zR], [x1 - 0.08, umbral, zR], base, { montantes: 2 }); barandilla(o, m, [x1 - 0.08, umbral, zR], [x1 - 0.08, umbral, zp + 0.1], base, { montantes: 1 });
  tubo(o, m, [x0, umbral + 0.98, zB], [x0 + 0.06, umbral + 0.95, zR], 0.022, base); tubo(o, m, [pie, alza + 1, zB], [pie - 0.16, alza + 0.93, zB], 0.026, base); // remates del pasamanos
  fis(x0, x1, umbral, umbral + 1, zR - 0.03, zR + 0.05, { mat: 'metal', bala: false, reja: true }); fis(x1 - 0.11, x1 - 0.03, umbral, umbral + 1, zp, zR, { mat: 'metal', bala: false, reja: true });
  for (let i = 0; i < 3; i++) { const w = (x0 - pie) / 3, a = pie + i * w, y = alza + ((umbral - alza) * (i + 0.5)) / 3; fis(a, a + w, 0, y + 1, z1 + 0.02, z1 + 0.1, { mat: 'metal', bala: false, reja: true }); fis(a, a + w, 0, y + 0.05, z1, z1 + 0.11); }
  // marquesina: losa empotrada en la pared, viga de canto y dos pies de acero que apoyan en el rellano
  const yM = techo - 0.14, zM = z1 + 0.22, xa = x0 - 0.2, xb = x1 + 0.2; o.caja(mat.hormigon, (xa + xb) / 2, techo - 0.07, (zp - 0.45 + zM) / 2, xb - xa, 0.14, zM - zp + 0.45, { base }); o.caja(m, (xa + xb) / 2, techo - 0.07, zM + 0.006, xb - xa + 0.03, 0.17, 0.02, { base }); for (const x of [xa - 0.006, xb + 0.006]) o.caja(m, x, techo - 0.07, (zp + zM) / 2, 0.02, 0.17, zM - zp, { base });
  const zP = z1 - 0.2; o.caja(m, (x0 + x1) / 2, yM - 0.05, zP, x1 - x0 + 0.1, 0.1, 0.07, { base });
  for (const x of [x0 + 0.14, x1 - 0.2]) { o.caja(m, x, (umbral + yM - 0.1) / 2, zP, 0.07, yM - 0.1 - umbral, 0.07, { base }); o.caja(m, x, umbral + 0.008, zP, 0.18, 0.016, 0.18, { base }); o.caja(m, x, yM - 0.05, (zp + zP) / 2, 0.05, 0.08, zP - zp, { base }); fis(x - 0.05, x + 0.05, umbral, yM, zP - 0.05, zP + 0.05, { mat: 'metal', marca: false }); for (const [px, pz] of [[-0.065, -0.065], [0.065, -0.065], [-0.065, 0.065], [0.065, 0.065]]) o.caja(P.rejilla, x + px, umbral + 0.02, zP + pz, 0.018, 0.012, 0.018, { base }); }
  { const f = onda(1.4); manto(o, mat.nieve, xa + 0.02, xb - 0.02, zp + 0.02, zM - 0.02, (u, v, x) => { const e = Math.max(0, Math.min(1, Math.min(u, 1 - u) * 9, (1 - v) * 7)); return techo - 0.01 + Math.sqrt(e) * (0.1 + 0.07 * f(x + v * 2)) + (1 - v) * 0.06; }, base, 0.14); }
  for (let i = 0, k = sencilla ? 0 : 5 + Math.floor(az() * 7); i < k; i++) { const l = entre(0.06, 0.26), g = new THREE.ConeGeometry(0.013, l, 6); g.rotateX(PI); o.pon(P.hielo, g.applyMatrix4(M(entre(xa + 0.1, xb - 0.1), techo - 0.15 - l / 2, zM, 0).premultiply(base))); }
  // letrero, foco, portero automático y papeles
  if (letra) { const h = Math.min(0.28, yM - dintel - 0.05); o.caja(mat.negro, xd, dintel + 0.03 + h / 2, zp + 0.012, h * 4.1, h + 0.03, 0.024, { base }); o.cartel(rotulo(`бл. ${num}   вх. ${letra}`, '#1f3f7a', '#f1efe6', 512, 128), xd, dintel + 0.03 + h / 2, zp + 0.027, h * 4, h, 0, base); }
  const xi = xd - ancho / 2 - 0.2; o.caja(P.rejilla, xi, umbral + 1.42, zp + 0.015, 0.17, 0.25, 0.05, { base }); o.pon(P.portero, new THREE.PlaneGeometry(0.15, 0.225).applyMatrix4(M(xi, umbral + 1.42, zp + 0.042).premultiply(base)));
  const hx = xd + ancho / 2 + 0.17; for (let i = 0, k = Math.floor(az() * 4), y = umbral + 1.75; i < k; i++) { papel(o, base, hx + entre(-0.03, 0.03), y, zp + 0.008 + i * 0.002, Math.floor(az() * 4)); y -= entre(0.24, 0.4); } if (!letra) papel(o, base, xd + entre(-0.15, 0.2), umbral + entre(1.35, 1.6), zp + 0.215, Math.floor(az() * 4)); /* solo en las puertas cerradas: con la hoja abierta, el papel se quedaba en el aire */
  { // la bombilla de la marquesina: enjaulada, y encendida en más de la mitad de los portales
    const m0 = base.clone().multiply(M(xd, yM - 0.02, zp + (zM - zp) * 0.45, 0)), e = m0.elements, si = dado(e[12], e[13], e[14], 5)[1] < 0.62; lotes.mete('plafonBase', gBase ??= new THREE.CylinderGeometry(0.1, 0.11, 0.05, 16), P.rejilla, m0, false, { lejos: 40 });
    lotes.mete(si ? 'plafonSi' : 'plafonNo', gBola ??= new THREE.SphereGeometry(0.085, 16, 10, 0, PI * 2, PI / 2, PI / 2).translate(0, -0.02, 0), si ? (mSi ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.2, 1.5) })) : mat.negro, m0, false, { lejos: si ? 200 : 40 }); if (si) (o.otras ??= []).push({ x: e[12], y: e[13] - 0.06, z: e[14], color: [1, 0.62, 0.3], fuerza: 9, radio: 11, tam: 1.3 }); }
  lotes.modelo('foco', null, base.clone().multiply(M(x0 + 0.3, yM - 0.42, zp + 0.13, PI / 2)), {}, { sombra: false, lejos: 45 });
  return { x0: xF - 0.2, x1: x1 + 0.05, z1, xF, xd, umbral, zm: (zA + z1) / 2 };
}

/** Una vez puesto el resto del mapa: viste el pie de cada fachada. `libre(x, z, r)` dice si cabe algo ahí; `calzada(x, z)` si es asfalto. */
export function vestirBajos(o, frentes, { libre, calzada }) {
  const { mat, lotes, mundo } = o, P = pinturas(o); let nBanco = 0, nParterre = 0;
  for (const f of frentes) {
    const { base, giro, L, zocalo, viva, kit } = f, B = P.colores[f.tinta % P.colores.length], mundoDe = (x, z) => { const p = new V(x, 0, z).applyMatrix4(base); return [p.x, p.z]; };
    const cabe = (x, z, r) => { const [a, b] = mundoDe(x, z); return libre(a, b, r) && !calzada(a, b) && !o.botes.some((t) => Math.hypot(t.pos.x - a, t.pos.z - b) < 1.7); };
    const pon = (id, x, y, z, g = 0, e = 1, viste = {}, op = {}) => lotes.modelo(id, null, base.clone().multiply(M(x, y, z, g, e)), viste, op);
    const fis = (x, z, hx, hz, h, g = 0, op = {}) => { const [a, b] = mundoDe(x, z); mundo.caja(a, b, 0, h, hx, hz, { giro: giro + g, ...op }); };
    // tramos de fachada sin portal
    const ocupa = f.entradas.map((e) => [e.x0, e.x1]).sort((a, b) => a[0] - b[0]), libres = []; let x = -L / 2; for (const [a, b] of [...ocupa, [L / 2, L / 2]]) { if (a - x > 0.3) libres.push([x, a]); x = Math.max(x, b); }
    for (const [a, b] of libres) { // acera perimetral y nieve arrimada a la pared
      o.caja(mat.acera, (a + b) / 2, 0.02, 0.36, b - a, 0.14, 0.76, { base, esc: 2.4 }); if (kit === 'b') o.caja(mat.hormigon, (a + b) / 2, 0.21, 0, b - a, 0.42, 0.08, { base });
      const h = onda(0.5), w = onda(0.8); manto(o, mat.nieve, a, b, 0.02, 1.16, (u, v, s) => { const an = 0.35 + 0.5 * w(s), k = Math.max(0, 1 - v / an), c = Math.min(1, Math.max(0, (v - 0.62 - 0.12 * h(s * 3)) / 0.26)); return 0.095 - 0.15 * c * c * (3 - 2 * c) + (0.05 + 0.3 * h(s)) * k * k * (3 - 2 * k) * Math.min(1, Math.min(u, 1 - u) * (b - a) * 2 + 0.25); }, base, 0.32);
    }
    // bajantes con su codo, pintadas: cada bloque de un color, en las esquinas y en alguna junta entre columnas
    const TB = P.tubos[(f.tinta * 5 + 2) % P.tubos.length], bajan = [-1, 1].map((s) => s * (L / 2 - 0.3)); if (viva) { let ult = -L / 2; for (const x of f.juntas || []) if (x - ult > 6.5 && L / 2 - x > 4 && !ocupa.some(([a, b]) => x > a - 0.5 && x < b + 1.4)) { bajan.push(x); ult = x; } }
    for (const xb of bajan) { tubo(o, TB, [xb, 0.42, 0.13], [xb, f.alto - 0.3, 0.13], 0.055, base, 10); for (let y = 1.6; y < f.alto; y += 2.76) o.caja(TB, xb, y, 0.09, 0.14, 0.05, 0.16, { base }); lotes.modelo('codo', null, base.clone().multiply(M(xb, 0.14, 0.2, 0)), { nieve: 0.5 }, { lejos: 40, sombra: false }); }
    if (!viva) continue;
    // ventanucos del sótano con reja, contadores y cajas de luz
    for (let s = -L / 2 + 1.4; s < L / 2 - 1; s += 2.85) { if (az() > 0.5 || ocupa.some(([a, b]) => s > a - 0.8 && s < b + 0.8)) continue; const y = zocalo * 0.6; o.caja(mat.hormigon, s, y, 0.02, 0.86, 0.46, 0.07, { base }); o.caja(mat.negro, s, y, 0.045, 0.7, 0.32, 0.03, { base }); for (let i = -3; i <= 3; i++) o.caja(P.rejilla, s + i * 0.1, y, 0.068, 0.014, 0.32, 0.014, { base }); o.caja(P.rejilla, s, y, 0.076, 0.7, 0.014, 0.012, { base }); }
    for (const e of f.entradas) {
      const xr = e.x1; if (az() < 0.6) pon('contador', xr + 0.75, 0.06, f.zPared + 0.09, 0, 1, { nieve: 0.5 }, { lejos: 45, sombra: false }); else pon('caja_luz', xr + 0.6, 1.15, f.zPared + 0.1, 0, 1, { nieve: 0.6 }, { lejos: 40, sombra: false });
      // el banco de los vecinos, la papelera y la jardinera al pie de la escalera
      const zb = 1.55, xb = xr + 2.05; if (cabe(xb - 0.7, zb, 0.4) && cabe(xb + 0.7, zb, 0.4)) { pon('banco_so', xb, 0.05, zb, entre(-0.05, 0.05), 1.12, { nieve: 0.9 }, { lejos: 90 }); fis(xb, zb, 1.15, 0.36, 0.62, 0, { mat: 'madera' }); nBanco++; }
      const xp = xr + 0.45, zp = e.z1 - 0.1; if (cabe(xp, zp, 0.3)) { const id = az() < 0.6 ? 'papelera_m' : 'papelera_h'; pon(id, xp, 0.06, zp, entre(-0.3, 0.3), 1, { nieve: 0.8 }, { lejos: 60 }); fis(xp, zp, 0.2, 0.16, 0.8, 0, { mat: id === 'papelera_m' ? 'metal' : 'hormigon' }); }
      // la jardinera va delante de la barandilla: al pie de los peldaños cerraba el paso contra el parterre
      let jardinera = null; if (az() < 0.55 && cabe(e.xF - 0.55, e.z1 + 0.75, 0.6)) { const g = az() * 6, g2 = az() * 6, xj = e.xF + 0.7, zj = e.z1 + 0.85; jardinera = () => { pon('jardinera', xj, 0, zj, g, 0.92, { nieve: 0.8 }, { lejos: 55 }); pon('arbusto_c', xj, 0.66, zj, g2, 0.85, { nieve: 0.5 }, { lejos: 60 }); fis(xj, zj, 0.52, 0.48, 0.78, g); }; }
      if (az() < 0.13 && cabe(e.xF + 1, e.z1 + 0.45, 0.3)) { jardinera = null; const z = e.z1 + 0.42; lotes.modelo('bici', null, base.clone().multiply(M(e.xF + 1.1, 0.03, z, PI / 2)).multiply(new THREE.Matrix4().makeRotationZ(0.13)), { nieve: 0.7 }, { lejos: 55 }); fis(e.xF + 1.1, z, 0.85, 0.15, 0.9, 0, { mat: 'metal', bala: false }); }
      else if (az() < 0.3) lotes.modelo('trineo', null, base.clone().multiply(M(e.xF - 1, 0.12, 0.4, 0)).multiply(new THREE.Matrix4().makeRotationX(-1.15)), { nieve: 0.4 }, { lejos: 45 });
      jardinera?.();
    }
    // parterres: bordillo o ruedas, tierra con nieve, arbustos, hierba seca y vallita
    for (const [a0, b0] of libres) {
      let s = a0 + (a0 > -L / 2 + 0.1 ? 3.6 : 0.7); const fin = b0 - (b0 < L / 2 - 0.1 ? 1.5 : 0.7);
      while (s < fin - 2) {
        const l = Math.min(fin - s, entre(4.2, 7.6)), d = entre(1.25, 1.75), z0 = 0.86, z1 = z0 + d, a = s, b = s + l; const hueco = az() < 0.3 ? 3 : entre(0.9, 1.4); s = b + hueco; if (l < 2.2) break;
        if (hueco === 3 && b + 3 < fin && cabe(b + 0.8, 1.35, 0.4) && cabe(b + 2.2, 1.35, 0.4)) { pon('banco_so', b + 1.5, 0.05, 1.3, entre(-0.06, 0.06), 1.12, { nieve: 0.9 }, { lejos: 90 }); fis(b + 1.5, 1.3, 1.15, 0.36, 0.62, 0, { mat: 'madera' }); nBanco++; }
        let ok = true; for (let q = a + 0.3; q <= b && ok; q += 0.6) if (!cabe(q, z0 + 0.45, 0.4) || !cabe(q, z1 - 0.1, 0.4)) ok = false;
        if (!ok) { const xm = (a + b) / 2; if (az() < 0.4 && cabe(xm, 1.3, 0.5)) pon('arbusto_a', xm, 0, 1.25, az() * 6, entre(0.7, 1), { nieve: 0.5 }, { lejos: 70 }); continue; }
        nParterre++; const tipo = az(), ruedas = tipo < 0.2, alto = 0.19, mo = onda(0.9), mu = onda(1.7);
        if (ruedas) { const n = Math.round(l / 0.56); for (let i = 0; i <= n; i++) pon('old_tyre', a + (l * i) / n, -0.3, z1, 0, 1, { nieve: 0.8, tinte: null }, { lejos: 60, color: [[13, 13, 12], [1, 1, 1], [3, 7, 13]][(i + (nParterre % 2)) % 3] }); for (const e of [a, b]) for (let i = 1; i < d / 0.56; i++) pon('old_tyre', e, -0.3, z1 - i * 0.56, PI / 2, 1, { nieve: 0.8 }, { lejos: 60 }); }
        else { const n = Math.max(1, Math.round(l)), w = l / n; for (let i = 0; i < n; i++) o.caja(mat.hormigon, a + w * (i + 0.5), 0.09 + entre(-0.012, 0.012), z1, w - 0.012, 0.3, 0.09, { base, giro: entre(-0.012, 0.012) }); for (const e of [a, b]) for (let i = 0, k = Math.round(d); i < k; i++) o.caja(mat.hormigon, e, 0.09 + entre(-0.012, 0.012), z0 + (d * (i + 0.5)) / k, 0.09, 0.3, d / k - 0.012, { base }); }
        manto(o, P.tierra, a + 0.03, b - 0.03, z0 - 0.05, z1 - 0.03, (u, v, q) => { const e = Math.min(1, Math.min(u, 1 - u) * l * 2.4, Math.min(v + 0.3, 1 - v) * d * 2.4); return alto - 0.03 + e * (0.05 + 0.13 * mo(q + v) + 0.05 * mu(q * 1.3 - v * 3)); }, base, 0.25);
        const yT = alto + 0.05, planta = (id, q, z, e, op = {}) => pon(id, q, yT, z, az() * 6, [e * entre(0.9, 1.1), e * entre(0.88, 1.12), e * entre(0.9, 1.1)], { nieve: 0.5, brisa: /hierba/.test(id) ? 0.55 : 0.09 }, { lejos: /hierba/.test(id) ? 30 : 55, sombra: !/hierba/.test(id), ...op });
        if (tipo > 0.45) { for (let q = a + 0.5; q < b - 0.35; q += entre(0.62, 0.8)) planta(uno(['arbusto_b', 'arbusto_c', 'arbusto_c']), q, z1 - 0.55 + entre(-0.08, 0.08), entre(1.05, 1.4)); } // seto (arbusto_a tiene el triple de triángulos: solo suelto)
        else for (let q = a + entre(0.5, 1); q < b - 0.4; q += entre(0.8, 1.4)) planta(uno(['arbusto_a', 'arbusto_b', 'arbusto_b', 'arbusto_c', 'arbusto_c', 'ramaje_a']), q, entre(z0 + 0.4, z1 - 0.45), entre(1, 1.5));
        for (let i = 0, n = Math.round(l * 1.7); i < n; i++) planta(az() < 0.12 ? 'hierba_b' : 'hierba_c', entre(a + 0.2, b - 0.2), entre(z0 + 0.1, z1 - 0.15), entre(0.6, 1.1));
        if (!ruedas && (tipo < 0.4 || tipo > 0.72)) { const h = 0.46, zv = z1 + 0.1, linea = (p, q) => barandilla(o, B, p, q, base, { alto: h, montantes: Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[2] - p[2]) / 1.5)) }); linea([a - 0.1, 0.02, zv], [b + 0.1, 0.02, zv]); linea([a - 0.1, 0.02, zv], [a - 0.1, 0.02, z0]); linea([b + 0.1, 0.02, zv], [b + 0.1, 0.02, z0]); fis((a + b) / 2, zv, l / 2 + 0.1, 0.03, 0.5, 0, { mat: 'metal', bala: false }); }
        const xh = b + 0.5; if (az() < 0.35 && hueco > 1.15 && hueco < 3 && cabe(xh, 0.95, 0.3)) pon('lena', b + hueco / 2, 0.02, 0.85, az() * 6, 0.62, { nieve: 0.8 }, { lejos: 55 });
      }
    }
  }
  return { bancos: nBanco, parterres: nParterre };
}
