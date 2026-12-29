// El borde del barrio. Más allá de la cinta la ciudad sigue, pero cada lado está cortado por algo distinto: una vía con un tren parado, un canal helado,
// una obra a medio hacer o un bloque caído. Lo reparte traza.js (T.cortes) y aquí se levanta. Todo se coloca en coordenadas del lado: u a lo largo, v hacia fuera.
// Se puede pasar por los huecos de la cinta: lo que hay entre ella y el corte es zona batida (zona.js).
import * as THREE from 'three';
import { piezas, texturas, vestir } from './carga.js';
import { M, azar, lienzo, rotulo, desgaste } from './taller.js';
import { bloque } from './bloques.js';
import { filas, humos, chimenea } from './lejania.js';

const PI = Math.PI, GIRO = { n: PI, s: 0, e: PI / 2, o: -PI / 2 };
export const HONDO = 13.2, CALLEJON = 46; // hasta dónde se llega fuera de la cinta, y por las calles
/** Sistema de coordenadas de un lado del barrio. */
export function lados(T) {
  const { X0, X1, Z0, Z1 } = T, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
  return Object.fromEntries(Object.entries({ n: [cx, Z0, X1 - X0], s: [cx, Z1, X1 - X0], e: [X1, cz, Z1 - Z0], o: [X0, cz, Z1 - Z0] }).map(([k, [x, z, L]]) => {
    const g = GIRO[k], c = Math.cos(g), s = Math.sin(g), en = (u, v) => [x + u * c + v * s, z - u * s + v * c], de = (a, b) => [(a - x) * c - (b - z) * s, (a - x) * s + (b - z) * c];
    const calles = k === 'n' || k === 's' ? T.cruces.map((q) => ({ u: de(q.x, z)[0], w: q.w })) : [{ u: de(x, (k === 'o') === (T.entrada.borde === X0) ? T.entrada.z : T.salida.z)[0], w: 6, control: true }]; calles.sort((a, b) => a.u - b.u);
    return [k, { k, x, z, L, g, en, de, base: M(x, 0, z, g), calles, corte: T.cortes[k] }];
  }));
}

let P = null; // materiales propios, comunes a todos los mapas
export const pinturas = (o) => P ??= (() => {
  const hielo = new THREE.MeshStandardMaterial({ ...texturas.nieve2, color: 0xffffff, roughness: 1 }); hielo.customProgramCacheKey = () => 'hielo'; hielo.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHi;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHi=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vHi; float hh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float hr(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
      float grieta(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ vec2 g=vec2(x,y), q=g+vec2(hh(i+g),hh(i+g+7.))-f; float d=dot(q,q); if(d<a){ b=a; a=d; } else b=min(b,d); } return sqrt(b)-sqrt(a); }`)
      .replace('#include <map_fragment>', `vec2 q=vHi.xz; float n=hr(q*.23)*.5+hr(q*.9)*.3+hr(q*3.7)*.2, ni=smoothstep(.44,.58,n); vec3 nv=texture2D(map,q/3.1).rgb*1.55; float gr=smoothstep(.05,.0,grieta(q*.32+hr(q*1.7)*.25))*.55+smoothstep(.03,.0,grieta(q*.9+hr(q*2.9)*.2))*.2;
        diffuseColor.rgb=mix(vec3(.085,.115,.125)*(.75+.6*hr(q*.5+9.))+gr*vec3(.42,.47,.5),nv,ni);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.09+.35*gr+.12*hr(q*6.),.95,ni);').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normalize(vNormal),normal,ni));'); };
  const std = o.std, cartel = (l, fondo, tinta) => lienzo(640, 400, (g, w, h) => { g.fillStyle = fondo; g.fillRect(0, 0, w, h); g.strokeStyle = tinta; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = tinta; g.textAlign = 'center'; for (const [t, px, y] of l) { g.font = `700 ${px}px Bahnschrift, "Arial Narrow", Arial, sans-serif`; g.fillText(t, w / 2, y, w * 0.8); } desgaste(g, w, h, 220); });
  return { hielo, balasto: vestir(std({ ...texturas.balasto, color: 0xc9c0b4, roughness: 1 }), { nieve: 0.9, ralo: 0.42 }), rampa: vestir(std({ ...texturas.asfalto2, color: 0xb0aaa2, roughness: 1 }), { nieve: 0.8, ralo: 0.4 }), pilar: vestir(std({ ...texturas.grano, color: 0xb9b6ae, roughness: 1 }), { nieve: 0.8 }), forjado: vestir(std({ ...texturas.grano, color: 0xa9a69e, roughness: 1 }), { nieve: 0.14 }), rejo: std({ color: 0x5a3626, roughness: 0.85, metalness: 0.4 }), oscuro: std({ color: 0x050606, roughness: 1 }), cuartos: ['papelViejo', 'desconchada', 'yesoRoto', 'papelFlor', 'pintura'].map((k) => vestir(std({ ...texturas[k], color: 0xb8b2a8, roughness: 1 }), { nieve: 0.5 })), madera: vestir(std({ ...texturas.tarima, color: 0x8d7f6e, roughness: 1 }), { nieve: 0.6 }), rojo: std({ color: 0x8e2f26, roughness: 0.6 }), blanco: std({ color: 0xd9d6cd, roughness: 0.6 }),
    zona: cartel([['ЗАБРАНЕНА', 104, 132], ['ЗОНА', 104, 234], ['Стреля се без предупреждение', 40, 316]], '#d8d3c4', '#9a2a20'), obra: cartel([['СТРОИТЕЛЕН ОБЕКТ', 66, 110], ['Влизането на външни', 46, 200], ['лица е забранено', 46, 258], ['СК „Люлин строй“ ЕООД', 38, 340]], '#d9b233', '#1d1d1b'), opasno: cartel([['ОПАСНО!', 120, 150], ['Сградата се руши', 54, 240], ['НЕ ПРЕМИНАВАЙ', 60, 326]], '#b8372a', '#efe9da') };
})();

/** Lo que hace falta para construir en coordenadas de un marco d = { x, z, g, base, en }: u a lo largo, v hacia dentro. Lo usan los cuatro lados y las parcelas del interior. */
export function manos(d, X) {
  const { o } = X, { mundo, lotes } = o, tubo = (m, a, b, rad, base) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), l = p.distanceTo(q), g = new THREE.CylinderGeometry(rad, rad, l, 7).translate(0, l / 2, 0), mt = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()), new THREE.Vector3(1, 1, 1)); o.pon(m, g.applyMatrix4(mt.premultiply(base))); };
  return { d, ...X, tubo, pon: (id, u, v, giro = 0, { y = 0, e = 1, nieve = 1, solido = null, fis = 'metal', lejos = 0, filtro = null } = {}) => { const [x, z] = d.en(u, v), g = d.g + giro; lotes.modelo(id, filtro, M(x, y, z, g, e), { nieve }, { lejos }); if (solido) { const s = piezas(id, filtro).medidas, k = solido === true ? 1 : solido; mundo.caja(x, z, y, y + s.y * e * (k < 1 ? 0.92 : 1), (s.x * e * k) / 2, (s.z * e * k) / 2, { giro: g, mat: fis, marca: false }); } return [x, z, g]; },
    caja: (m, u, y, v, w, h, f, op) => o.caja(m, u, y, v, w, h, f, { base: d.base, ...op }), solido: (l, y = 0) => o.solidos(d.x, d.z, d.g, l, y), tira: (m, a, b, rad) => tubo(m, a, b, rad, d.base) };
}

/** Levanta los cuatro lados. `ayuda`: C (piezas de calle), suelo. Devuelve lo que necesita la zona batida y los topes para los enemigos. */
export async function borde(o, T, C, cede) {
  const r = azar(1 + ((T.semilla * 7919) % 2147480000)); for (let i = 0; i < 9; i++) r(); const en = (a, b) => a + r() * (b - a), uno = (l) => l[Math.floor(r() * l.length)], sale = (p) => r() < p, D = lados(T), Q = pinturas(o), topes = [], altavoces = [], vigias = [];
  const { mundo } = o;
  for (const d of Object.values(D)) {
    const K = manos(d, { o, T, C, Q, r, en, uno, sale, vigias });
    cinta(K); CORTES[d.corte](K); await cede();
    // hasta aquí se llega: la fila de bloques de enfrente y, por cada calle, un trecho más
    const m = d.L / 2 + HONDO, corta = d.calles.filter((c) => !c.control || d.corte !== 'derrumbe'); let a = -m; const muro = (u0, u1, v0, v1) => { mundo.caja(...d.en((u0 + u1) / 2, (v0 + v1) / 2), 0, 14, Math.abs(u1 - u0) / 2, Math.abs(v1 - v0) / 2, { giro: d.g, bala: false }); };
    for (const c of [...corta, null]) { const b = c ? c.u - c.w / 2 - 2.2 : m; muro(a, b, HONDO, HONDO + 0.5); if (c) { muro(b - 0.5, b, HONDO, CALLEJON); a = c.u + c.w / 2 + 2.2; muro(a, a + 0.5, HONDO, CALLEJON); muro(b, a, CALLEJON, CALLEJON + 0.5); } }
    // tope para la rejilla de los soldados, que no salen del barrio: se quita en cuanto está hecha
    topes.push(mundo.caja(d.x, d.z, 0, 3, d.L / 2, 0.35, { giro: d.g, bala: false }));
    // megafonía, por dentro de la cinta
    for (const k of [-0.27, 0.27]) { let u = d.L * k; for (const c of d.calles) if (Math.abs(c.u - u) < 7) u = c.u + 7 * Math.sign(u - c.u || 1); for (let i = 0; i < 12; i++) { const [x, z] = d.en(u, -0.9); if (C.libre(x, z, 0.5)) { const [a, b] = K.pon('altavoz', u, -0.9, en(-0.3, 0.3), { lejos: 170 }); mundo.caja(a, b, 0, 5, 0.12, 0.12, { mat: 'madera', marca: false }); altavoces.push(new THREE.Vector3(a, 5, b)); break; } u += 2; } }
  }
  await lejos(o, T, D, { r, en, uno, sale, cede, vigias }); return { D, topes, altavoces, vigias, sinSombra: [Q.hielo] };
}

/** La cinta: barreras, postes y tramos rotos por donde se puede pasar. */
function cinta({ d, o, C, Q, en, sale, caja }) {
  const { mundo, lotes, mat } = o, n = Math.round(d.L / 6), a = d.L / n; let entero = 0;
  for (let i = 0; i <= n; i++) { const u = -d.L / 2 + i * a; if (d.calles.some((c) => c.control && Math.abs(c.u - u) < 4.4)) continue; caja(mat.acero, u, 0.6, 0, 0.05, 1.2, 0.05); }
  for (let i = 0; i < n; i++) {
    const u0 = -d.L / 2 + i * a, u1 = u0 + a, um = u0 + a / 2, calle = d.calles.find((c) => Math.abs(c.u - um) < c.w / 2 + 3); let p = u0, q = u1; if (calle?.control) { if (um < calle.u) q = Math.min(q, calle.u - 4.5); else p = Math.max(p, calle.u + 4.5); if (q - p < 0.4) continue; }
    const rota = !calle?.control && (entero > 2 || sale(0.3)); entero = rota ? 0 : entero + 1; const [x, z] = d.en(um, 0);
    if (!rota) { const l = q - p, g = new THREE.PlaneGeometry(l, 0.09), uv = g.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (uv.getX(k) * l) / 0.72); o.pon(C.cinta, g.applyMatrix4(M((p + q) / 2, 1.08, 0).premultiply(d.base))); mundo.caja(...d.en((p + q) / 2, 0), 0, 1.15, l / 2, 0.06, { giro: d.g, bala: false }); { const gi = d.g + en(-0.12, 0.12); lotes.modelo('concrete_road_barrier' + (i % 3 === 1 ? '_02' : ''), null, M(x, o.piso(x, z) - 0.03, z, gi), {}); mundo.caja(x, z, 0, 0.85, 0.8, 0.3, { giro: gi }); } }
    else { for (const [u, s] of [[u0, 1], [u1, -1]]) { const l = en(0.7, 1.15), g = new THREE.PlaneGeometry(0.09, l, 1, 6), uv = g.attributes.uv, k = g.attributes.position; for (let j = 0; j < uv.count; j++) { uv.setXY(j, ((1 - uv.getY(j)) * l) / 0.72, uv.getX(j)); k.setX(j, k.getX(j) + 0.05 * Math.sin(j * 1.3 + i)); } o.pon(C.cinta, g.applyMatrix4(M(u + s * 0.06, 1.12 - l / 2, 0.03, en(-0.6, 0.6)).premultiply(d.base))); }
      if (i % 2 || calle) { const gi = d.g + en(0.5, 1.2) * (sale(0.5) ? 1 : -1), [bx, bz] = d.en(um + en(-1.4, 1.4), 0.7); lotes.modelo('concrete_road_barrier', null, M(bx, o.piso(bx, bz) - 0.03, bz, gi), {}); mundo.caja(bx, bz, 0, 0.85, 0.8, 0.3, { giro: gi }); } }
    if (i % 5 === 2 && !calle) { for (const s of [-0.5, 0.5]) caja(mat.acero, u0 + 0.75 + s, 0.95, 0.12, 0.045, 1.9, 0.045); caja(mat.negro, u0 + 0.75, 1.55, 0.12, 1.24, 0.78, 0.03); o.cartel(Q.zona, u0 + 0.75, 1.55, 0.1, 1.2, 0.75, PI, d.base); }
  }
}

/** Tramos de un lado entre calle y calle. */
const tramos = (d, L = d.L / 2 + 0.5, hueco = 2.4) => { const l = []; let a = -L; for (const c of [...d.calles, null]) { const b = c ? c.u - c.w / 2 - hueco : L; if (b - a > 1) l.push([a, b]); if (c) a = c.u + c.w / 2 + hueco; } return l; };
/** Tapia de placas de hormigón entre dos puntos de un lado; `falta` = probabilidad de que no esté una placa. */
function tapia({ d, pon, solido, sale, en }, u0, u1, v, falta = 0) { const n = Math.floor((u1 - u0) / 2.3); for (let i = 0; i < n; i++) { if (falta && sale(falta)) continue; const u = u0 + (i + 0.5) * 2.3 + (u1 - u0 - n * 2.3) / 2; pon('valla_po', u, v, (i % 2) * PI + en(-0.015, 0.015), { nieve: 0.7 }); solido([[u - 1.15, u + 1.15, 0, 2.75, v - 0.11, v + 0.11, 'hormigon', true]]); } }

const CORTES = { tren, canal, obra, derrumbe };
/** Terraplén de balasto con una vía y un tren de mercancías parado encima. */
function tren(K) {
  const { d, o, Q, en, uno, sale, pon, caja, solido, tira } = K, U = d.L / 2 + 58, V = 7.6, A = 0.5, pasos = d.calles;
  { const f = new THREE.Shape([[-4.2, -0.1], [4.2, -0.1], [2.5, A], [-2.5, A]].map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(f, { depth: U * 2, bevelEnabled: false, steps: Math.round(U * 1.4) }), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), s = Math.sign(x), k = Math.sin(z * 1.9 + s * 2) * 0.5 + Math.sin(z * 0.63 + s) * 0.6 + Math.sin(z * 4.7) * 0.3; /* la grava se desparrama: ni el pie ni el hombro van a cordel */ if (Math.abs(x) > 3) p.setX(i, x + s * k * 0.34); else p.setY(i, p.getY(i) + k * 0.025); u.setXY(i, z / 2.2, (p.getX(i) + p.getY(i)) / 2.2); } g.computeVertexNormals(); const q = g.applyMatrix4(new THREE.Matrix4().makeRotationY(PI / 2).setPosition(-U, 0, V)).applyMatrix4(d.base); const idx = new Uint32Array(q.attributes.position.count); idx.forEach((_, i) => { idx[i] = i; }); q.setIndex(new THREE.BufferAttribute(idx, 1)); o.pon(Q.balasto, q); }
  for (let u = -U + 2; u < U; u += 4) pon('via', u, V, PI / 2, { y: A - 0.17, nieve: 0.55 }); solido([[-U, U, 0, 0.26, V - 3.4, V + 3.4, 'hormigon'], [-U, U, 0, A + 0.02, V - 2.4, V + 2.4, 'hormigon']]);
  for (const c of pasos) { const w = c.w / 2 + 0.6; caja(Q.madera, c.u, A + 0.09, V, w * 2, 0.26, 1.28); for (const s of [-1, 1]) { caja(Q.madera, c.u, A + 0.09, V + s * 1.75, w * 2, 0.26, 1.7); const f = new THREE.BufferGeometry(), a = V + s * 2.6, b = V + s * 5, y = A + 0.215; f.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w, y, a, w, y, a, w, 0.0, b, -w, 0.0, b]), 3)); f.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, w, 0, w, 1.2, 0, 1.2]), 2)); f.setIndex(s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]); f.computeVertexNormals(); o.pon(Q.rampa, f.translate(c.u, 0, 0).applyMatrix4(d.base)); for (let k = 0; k < 5; k++) solido([[c.u - w, c.u + w, 0, (y * (k + 1)) / 5, V + (s > 0 ? 2.5 : -5 + k * 0.48), V + (s > 0 ? 5 - k * 0.48 : -2.5), 'hormigon']]); }
    solido([[c.u - w, c.u + w, 0, A + 0.215, V - 2.6, V + 2.6, 'madera']]); { const u = c.u + (c.w / 2 + 1.2), v = 1.9; tira(o.mat.acero, [u, 0, v], [u, 3, v], 0.045); for (const s of [-1, 1]) { const m = M(u, 2.75, v - 0.06 - 0.02 * s).multiply(new THREE.Matrix4().makeRotationZ(s * 0.52)).premultiply(d.base); for (const [x, l, q] of [[0, 1.3, Q.blanco], [-0.52, 0.22, Q.rojo], [0.52, 0.22, Q.rojo]]) o.pon(q, new THREE.BoxGeometry(l, 0.13, x ? 0.022 : 0.018).translate(x, 0, 0).applyMatrix4(m)); } solido([[u - 0.06, u + 0.06, 0, 3, v - 0.06, v + 0.06, 'metal']]); } } // cruz de San Andrés
  // el tren: entero en las calles que cortan, y desenganchado en una de ellas o donde está el control
  const libre = d.calles.filter((c) => c.control).concat(d.calles.some((c) => c.control) ? [] : [uno(d.calles)]), W = { vagon_a: 13.2, vagon_b: 13.2, vagon_g: 14.4, vagon_p: 18.5 }; let u = -U + en(0, 9), pas = 0;
  while (u < U - 12) { const id = pas < 2 && sale(0.2) ? 'vagon_p' : uno(['vagon_a', 'vagon_b', 'vagon_b', 'vagon_g', 'vagon_g', 'vagon_g']), K1 = id === 'vagon_p' ? 0.84 : 1 /* el coche de viajeros venía ancho: 3,1 m de caja */, l = W[id], c = libre.find((q) => u < q.u + q.w / 2 + 1.2 && u + l > q.u - q.w / 2 - 1.2); if (c) { u = c.u + c.w / 2 + 1.3; continue; } if (id === 'vagon_p') pas++; const s = piezas(id).medidas; pon(id, u + l / 2, V, PI / 2 + (sale(0.5) ? PI : 0), { y: A + 0.2, e: K1, nieve: 0.8 }); solido([[u + 0.25, u + l - 0.25, A, A + 0.2 + s.y * K1 * 0.96, V - s.x * K1 * 0.44, V + s.x * K1 * 0.44, 'metal']]); u += l + 0.12; }
  for (const [a, b] of tramos(d, d.L / 2 + 12, 4)) { for (let q = a; q < b - 5.6; q += 5.55) if (sale(0.55)) { pon('muro_pintado', q + 2.77, 12.75, -PI / 2, { nieve: 0.6 }); } else tapia(K, q, q + 4.7, 12.75, 0.1); }
  for (let q = -U + 6; q < U; q += en(27, 34)) if (!d.calles.some((c) => Math.abs(c.u - q) < c.w / 2 + 1)) { { const g = en(-0.1, 0.1); pon('poste', q - 0.238 * Math.cos(g), 11.9 + 0.238 * Math.sin(g), g, { lejos: 170 }); } solido([[q - 0.13, q + 0.13, 0, 6, 11.77, 12.03, 'madera']]); }
}

/** Canal helado entre muros de hormigón, con un puente en cada calle. El hoyo lo hace suelo.js con T.zanjas. */
export const CANAL = { a: 4.2, b: 12, hondo: 2.3, hielo: -1.55 };
function canal(K) {
  const { d, o, Q, en, uno, sale, pon, caja, solido, tira } = K, { mat } = o, U = d.L / 2 + 52, { a, b, hielo } = CANAL, m = (a + b) / 2;
  { const g = new THREE.PlaneGeometry(U * 2, b - a, 1, 1).rotateX(-PI / 2), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) * U * 2) / 3.1, (uv.getY(i) * (b - a)) / 3.1); o.pon(Q.hielo, g.translate(0, hielo, m).applyMatrix4(d.base)); }
  for (let u = -U; u < U; u += 12) { const c = u + 6; for (const [v, s] of [[a, -1], [b, 1]]) { caja(mat.hormigon, c, -1.12, v + s * 0.2, 12, 2.36, 0.4, { esc: 3.4 }); caja(mat.placas, c, 0.09, v + s * 0.16, 11.96, 0.16, 0.62, { esc: 2.4 }); } if (Math.abs(c) < d.L / 2 + 24) for (const [v, w] of [[a - 1.35, 1.75], [b + 1.35, 1.75]]) caja(mat.acera, c, 0.06, v, 12, 0.16, w, { esc: 2.4 }); else for (const v of [a - 1.35, b + 1.35]) caja(mat.nieve, c, 0.03, v, 12, 0.14, 1.9); }
  for (const s of [-1, 1]) { caja(mat.hormigon, s * U, -0.7, m, 0.5, 2, b - a + 1.2, { esc: 3 }); o.pon(Q.oscuro, new THREE.CircleGeometry(0.75, 28).rotateY(-s * PI / 2).translate(s * (U - 0.27), -0.95, m).applyMatrix4(d.base)); }
  const puente = d.calles.map((c) => [c.u - c.w / 2 - 1.3, c.u + c.w / 2 + 1.3]); // barandillas en las dos orillas, abiertas en los puentes
  for (const v of [a - 0.12, b + 0.12]) { let p = -U; for (const q of [...puente, null]) { const f = q ? q[0] : U, n = Math.max(1, Math.round((f - p) / 2.4)); for (let i = 0; i <= n; i++) if (Math.abs(p + ((f - p) * i) / n) < d.L / 2 + 40) caja(mat.acero, p + ((f - p) * i) / n, 0.62, v, 0.06, 1.0, 0.06); for (const y of [1.1, 0.64]) caja(mat.acero, (p + f) / 2, y, v, f - p, y > 1 ? 0.06 : 0.035, y > 1 ? 0.06 : 0.035); solido([[p, f, 0, 1.12, v - 0.05, v + 0.05, 'metal']]); o.solidos(d.x, d.z, d.g, [[p, f, 1.12, 14, v - 0.05, v + 0.05]]); o.mundo.cajas.at(-1).bala = false; if (q) p = q[1]; } }
  for (const [u0, u1] of puente) { const c = (u0 + u1) / 2, w = u1 - u0; caja(mat.techo, c, -0.2, m, w, 0.42, b - a + 1.4, { esc: 3.4 }); for (const s of [-1, 1]) { const u = c + s * (w / 2 - 0.16); caja(mat.hormigon, u, 0.42, m, 0.32, 1.25, b - a + 1.9, { esc: 2.2 }); caja(mat.placas, u, 1.08, m, 0.44, 0.1, b - a + 2, { esc: 2 }); solido([[u - 0.18, u + 0.18, 0, 1.13, a - 0.95, b + 0.95, 'hormigon', true]]); caja(mat.hormigon, c + s * w * 0.27, -0.62, m, 0.4, 0.46, b - a, { esc: 2 }); } }
  // lo que ha ido a parar al hielo
  for (let i = 0; i < 16; i++) { const u = en(-d.L / 2 - 10, d.L / 2 + 10), v = en(a + 0.8, b - 0.8); if (puente.some((q) => u > q[0] - 1 && u < q[1] + 1)) continue; const id = uno(['old_tyre', 'barrel_03', 'rama_a', 'rama_b', 'rama_a', 'escombro', 'carrito', 'hierba_b', 'hierba_b']); pon(id, u, v, en(0, 6), { y: hielo - 0.02, nieve: 0.8, lejos: 90 }); }
  for (let i = 0; i < 46; i++) { const u = en(-d.L / 2 - 12, d.L / 2 + 12); pon(uno(['hierba_b', 'hierba_c', 'hierba_b']), u, sale(0.5) ? a + en(0.12, 0.5) : b - en(0.12, 0.5), en(0, 6), { y: hielo, e: en(1.3, 2.4), nieve: 0.4, lejos: 70 }); }
}

/** Obra parada: tapia, estructura de hormigón a medias con andamio, grúa y máquinas. */
function obra(K) {
  const { d, o, Q, en, uno, sale, pon, caja, solido, tira, vigias } = K, { mat, mundo } = o, l = tramos(d).sort((a, b) => b[1] - b[0] - a[1] + a[0]); let grua = false;
  for (const [j, [a, b]] of l.entries()) {
    tapia(K, a, b, 2.15, 0.07); { const u = a + (b - a) * 0.3; caja(mat.negro, u, 1.55, 1.98, 1.72, 1.1, 0.04); o.cartel(Q.obra, u, 1.55, 1.955, 1.66, 1.04, PI, d.base); }
    if (b - a < 14) { pon('ladrillos', (a + b) / 2, 6, 0.3, { solido: 0.8 }); continue; }
    const W = Math.min(26, Math.floor((b - a - 11) / 5) * 5), izq = sale(0.5), x0 = j > 1 ? null : izq ? a + 1 : b - 1 - W, libre = x0 === null || W < 10 ? [a + 1, b - 1] : izq ? [x0 + W + 1, b - 1] : [a + 1, x0 - 1];
    if (x0 !== null && W >= 10) esqueleto(K, x0, W, j ? 3 : uno([5, 6, 6]));
    const w = libre[1] - libre[0], c = (libre[0] + libre[1]) / 2; let u = libre[0] + 2;
    if (!grua && w > 7) { grua = true; const g = uno([0, PI]), [x, z] = d.en(u + 1.5, 9.2), gi = d.g + g + en(-0.5, 0.5), [mx, mz] = pieGrua(); o.lotes.modelo('grua', null, M(x, 0, z, gi).multiply(M(-mx, 0, -mz)), { nieve: 0.5 }, { lejos: 300 }); mundo.caja(x, z, 0, 40, 1.15, 1.15, { giro: gi, mat: 'metal', marca: false }); caja(Q.pilar, u + 1.5, 0.25, 9.2, 3.6, 0.6, 3.6); solido([[u - 0.3, u + 3.3, 0, 0.55, 7.4, 11, 'hormigon']]); u += 6; }
    for (const id of sale(0.5) ? ['excavadora', 'tractor'] : ['tractor', 'excavadora']) { const s = piezas(id).medidas, lar = id === 'excavadora' ? s.z : s.x; if (u + lar > libre[1]) continue; pon(id, u + lar / 2, 7.6, id === 'excavadora' ? PI / 2 + en(-0.12, 0.12) : en(-0.2, 0.2), { solido: 0.82, nieve: 0.9, y: id === 'tractor' ? -0.15 : 0 }); u += lar + 1.6; /* el tractor viene con su trozo de suelo: se entierra */ }
    const q = [['ladrillos', 0.95], ['ladrillos', 0.95], ['hormigonera', 0.8], ['grava', 0.7], ['palet', 1], ['ladrillos', 0.95], ['tierra_nieve', 0.7], ['barrel_03', 1]]; for (let i = 0; i < 9; i++) { const [id, k] = uno(q), uu = en(libre[0] + 1, libre[1] - 1), v = sale(0.6) ? en(3.6, 4.6) : en(11.2, 12.2), [x, z] = d.en(uu, v); if (C_libre(mundo, x, z, 0.9)) pon(id, uu, v, en(0, 6), { solido: k, fis: 'hormigon' }); }
  }
}
const C_libre = (mundo, x, z, r) => { const p = { x, y: 0.2, z }; mundo.separar(p, Math.min(r, 0.95), 3, 0.1); return Math.hypot(p.x - x, p.z - z) < 0.02; };
let pie = null; /** Dónde está el mástil de la grúa respecto al centro del modelo. */
export const pieGrua = () => { if (pie) return pie; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const { geo } of piezas('grua')) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 12 && p.getY(i) < 20) { x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); z0 = Math.min(z0, p.getZ(i)); z1 = Math.max(z1, p.getZ(i)); } } return (pie = [(x0 + x1) / 2, (z0 + z1) / 2]); };
/** Estructura de un edificio sin acabar: pilares, forjados, núcleo de escalera, esperas de hierro y algún muro empezado. */
export function esqueleto(K, x0, W, plantas, { v0 = 5.2, suelto = false } = {}) { // suelto = en medio de una parcela, sin tope detrás
  const { d, o, Q, en, sale, pon, caja, solido, tira, vigias } = K, { mat } = o, v1 = v0 + 7.4, h = 2.95, n = Math.round(W / 5), a = W / n, x1 = x0 + W, S = 0.22;
  for (let p = 0; p <= plantas; p++) {
    const y = p * h, ult = p === plantas; if (p) { const corte = ult ? a * Math.floor(n / 2) : 0; caja(ult || p === plantas - 1 ? Q.pilar : Q.forjado, (x0 + x1 - corte) / 2, y - S / 2, (v0 + v1) / 2, W - corte + 1, S, v1 - v0 + 1, { esc: 2.6 }); solido([[x0 - 0.5, x1 - corte + 0.5, y - S, y, v0 - 0.5, v1 + 0.5, 'hormigon', true]]); }
    for (let i = 0; i <= n; i++) for (const v of [v0, (v0 + v1) / 2, v1]) { const u = x0 + i * a; if (ult && i > n - Math.floor(n / 2)) continue; const alto = ult ? (sale(0.5) ? en(0.6, 1.6) : 0) : h - S; if (alto) { caja(Q.pilar, u, y + alto / 2, v, 0.38, alto, 0.38, { esc: 1.6 }); if (p < 2 || ult) solido([[u - 0.19, u + 0.19, y, y + alto, v - 0.19, v + 0.19, 'hormigon', true]]); } if (ult || (p === plantas - 1 && i > n - Math.floor(n / 2) - 1)) for (const [q, w] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) { const b = y + (ult ? alto : h - S); tira(Q.rejo, [u + q, b - 0.05, v + w], [u + q * 1.25 + en(-0.05, 0.05), b + en(0.7, 1.05), v + w * 1.25], 0.011); } }
    if (!ult) { if (p < 2 || sale(0.35)) for (let i = 0; i < n; i++) if (sale(p ? 0.3 : 0.62)) { const u = x0 + (i + 0.5) * a, alto = sale(0.4) ? h - S : en(0.7, 2); caja(mat.ladrillo, u, y + alto / 2, v0, a - 0.4, alto, 0.24, { esc: 1.5 }); if (p < 2) solido([[u - a / 2 + 0.2, u + a / 2 - 0.2, y, y + alto, v0 - 0.12, v0 + 0.12, 'hormigon', true]]); }
      const u = x0 + a * 0.5; caja(Q.pilar, u, y + (h - S) / 2, v1 - 1.9, a - 0.5, h - S, 0.2, { esc: 2 }); caja(Q.pilar, u + a / 2 - 0.35, y + (h - S) / 2, v1 - 0.95, 0.2, h - S, 1.7, { esc: 2 }); if (p < 2) solido([[u - a / 2 + 0.25, u + a / 2 - 0.25, y, y + h - S, v1 - 2, v1 - 1.8, 'hormigon', true]]); }
  }
  if (!suelto) solido([[x0 - 0.5, x1 + 0.5, 0, 2.7, v1 + 0.2, v1 + 0.4]]); for (let p = 0; p < Math.min(3, plantas - 1); p++) for (const s of [0, 1]) { pon('andamio', x0 + a * 1.5 + s * 3.42, v0 - 2.05, PI / 2, { y: p * 4.24, nieve: 0.6 }); if (!p) solido([[x0 + a * 1.5 + s * 3.42 - 1.7, x0 + a * 1.5 + s * 3.42 + 1.7, 0, 4, v0 - 3.2, v0 - 2.9, 'metal']]); }
  { const [x, z] = d.en(x0 + W * 0.3, v0 + 1.2); vigias.push({ clase: 'azotea', x, y: (plantas - 1) * h, z, giro: d.g + PI }); }
}

/** Bloque caído: dos muñones en pie con los forjados colgando y, en medio, la montaña de cascotes. */
function derrumbe(K) {
  const { d, o, Q, en, uno, sale, pon, caja, solido, tira } = K, { mat } = o, l = tramos(d, d.L / 2 + 0.5, 3).sort((a, b) => b[1] - b[0] - a[1] + a[0]), kit = uno(['a', 'b']), hp = kit === 'a' ? 2.736 : 2.76, hb = kit === 'a' ? 1.637 : 1.19, tono = [en(0.86, 1), en(0.86, 0.96), en(0.8, 0.92)];
  for (const [a, b] of l) {
    if (b - a < 24) { for (let u = a + 5; u < b - 3; u += 9) { pon('escombro', u, en(4, 8), en(0, 6), { e: 1.5, solido: 0.6, fis: 'hormigon' }); } tapia(K, a, b, 11.6, 0.25); continue; }
    const largo = Math.min(b - a, 46), c = (a + b) / 2 + en(-1, 1) * (b - a - largo) / 2, A = c - largo / 2, B = c + largo / 2;
    for (const s of [-1, 1]) {
      const w = kit === 'a' ? 11.4 : 9.6, plantas = s > 0 ? uno([6, 7, 8]) : uno([4, 5, 5]), u0 = s < 0 ? A : B - w, u1 = u0 + w, [xa, za] = d.en(u0, 2.6), [xb, zb] = d.en(u1, 12.4), lat = d.k === 'e' || d.k === 'o';
      bloque(o, { x0: Math.min(xa, xb), x1: Math.max(xa, xb), z0: Math.min(za, zb), z1: Math.max(za, zb), plantas, kit, caras: lat ? 'eo' : 'ns', principal: { n: 's', s: 'n', e: 'o', o: 'e' }[d.k], tono, parches: 0.2, detalle: false });
      const roto = s < 0 ? u1 : u0, dir = -s; for (let p = 1; p <= plantas; p++) { const y = hb + p * hp, k = 1 - p / (plantas + 2); let v = 2.75; while (v < 12.1) { const f = Math.min(en(1.1, 2.6), 12.25 - v), sal = en(0.3, 1.6) + k * en(0.6, 4.2), cae = sal > 2.4 && sale(0.45) ? en(0.2, 0.75) : en(0, 0.05); const m = M(roto, y, v + f / 2).multiply(new THREE.Matrix4().makeRotationZ(-dir * cae)); o.pon(Q.forjado, losa(sal, 0.2, f - 0.02, en).scale(dir, 1, dir).applyMatrix4(m).applyMatrix4(d.base));
          if (p < plantas) { const pared = uno(Q.cuartos), al = hp - 0.2; caja(pared, roto + dir * 0.16, y + al / 2, v + f / 2, 0.08, al, f - 0.02, { esc: 1.9 }); const t = en(0.25, 1.1) + k * en(0, 1.4), at = t > 1 ? en(1.2, al) : al; caja(sale(0.6) ? pared : mat.ladrillo, roto + (dir * t) / 2, y + at / 2, v, t, at, 0.13, { esc: 1.9 }); } for (let q = 0; q < 3; q++) { const h1 = new THREE.Vector3(dir * sal, -0.1, en(-f / 2, f / 2)).applyMatrix4(m); tira(Q.rejo, [h1.x - dir * 0.1, h1.y, h1.z], [h1.x + dir * en(0.2, 0.7), h1.y - en(0, 0.5), h1.z + en(-0.2, 0.2)], 0.012); } v += f; }
      }
    }
    // la montaña: el modelo escaneado, girado y repetido, con losas caídas encima
    const ia = A + 10, ib = B - 10; for (let u = ia + 1, i = 0; u < ib + 1; u += 6.5, i++) { const e = en(1.0, 1.3); pon('cascote_a', u, 7.4 + en(-0.6, 0.6), (i % 2) * PI + en(-0.25, 0.25), { y: -0.25, e, nieve: 0.75 }); }
    solido([[ia - 1, ib + 1, 0, 1.3, 3.6, 11.4, 'hormigon'], [ia, ib, 0, 2.7, 5, 10, 'hormigon']]);
    for (let i = 0; i < 9; i++) { const u = en(ia, ib), v = en(3.4, 10.6), y = v < 4.4 ? 0.35 : v < 5.6 ? 1.25 : 2.35, m = M(u, y, v, en(0, 6)).multiply(new THREE.Matrix4().makeRotationX(en(0.25, 0.8))).premultiply(d.base); { const l = en(1.4, 3.2); o.pon(Q.pilar, losa(l, 0.18, en(1.2, 2.4), en).translate(-l / 2, 0.09, 0).applyMatrix4(m)); } }
    for (let i = 0; i < 7; i++) { const u = en(ia - 2, ib + 2); pon('escombro', u, en(1.5, 3), en(0, 6), { nieve: 0.8, lejos: 110 }); } { const u = (A + B) / 2, v = 0.9; for (const s of [-0.6, 0.6]) caja(mat.acero, u + s, 0.95, v, 0.045, 1.9, 0.045); caja(mat.negro, u, 1.5, v, 1.5, 0.95, 0.03); o.cartel(Q.opasno, u, 1.5, v - 0.02, 1.46, 0.91, PI, d.base); solido([[u - 0.7, u + 0.7, 0, 1.95, v - 0.05, v + 0.05, 'metal']]); }
    for (const [p, q] of [[a, A - 1], [B + 1, b]]) if (q - p > 3) tapia(K, p, q, 11.6, 0.2);
  }
}
/** Trozo de forjado: de x = 0 a x = l, con el canto de fuera partido. */
const losa = (l, h, f, en) => { const p = [[0, -f / 2], [0, f / 2]], n = 5; for (let i = 0; i <= n; i++) p.push([l * (i % 2 ? en(0.68, 0.9) : en(0.86, 1)), f / 2 - (f * i) / n]); const g = new THREE.ExtrudeGeometry(new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, b)).reverse()), { depth: h, bevelEnabled: false }).rotateX(PI / 2), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 2.4, u.getY(i) / 2.4); g.setIndex([...Array(u.count).keys()]); return g; };

/** Lo de más lejos: más filas de bloques, calles con coches y farolas, la chimenea de la térmica y el humo. */
async function lejos(o, T, D, { r, en, uno, sale, cede, vigias }) {
  const { X0, X1, Z0, Z1 } = T, l = [], TONOS = [[1.02, 0.99, 0.93], [0.92, 0.97, 1.02], [0.97, 0.97, 0.97], [0.95, 0.98, 0.93], [0.98, 0.96, 0.92], [1.06, 1, 0.88]], choca = (a) => [...T.lejos, ...l].some((b) => a.x0 < b.x1 + 5 && a.x1 > b.x0 - 5 && a.z0 < b.z1 + 5 && a.z1 > b.z0 - 5);
  const ze = T.entrada.borde === X0 ? T.entrada.z : T.salida.z, zs = T.entrada.borde === X0 ? T.salida.z : T.entrada.z, calle = (a) => T.cruces.some((c) => a.x0 < c.x + 9 && a.x1 > c.x - 9) || (a.x1 < X0 && a.z0 < ze + 9 && a.z1 > ze - 9) || (a.x0 > X1 && a.z0 < zs + 9 && a.z1 > zs - 9);
  const mete = (x0, x1, z0, z1, caras, pl) => { const a = { x0, x1, z0, z1, caras, plantas: pl ?? uno([5, 7, 8, 8, 8, 10]), kit: uno(['a', 'b']), tono: uno(TONOS) }; if (choca(a) || calle(a)) return false; l.push(a); return true; };
  for (const [f, v] of [[0, 48], [1, 78], [2, 110]]) { // tres filas, cada vez más altas
    for (const [z, s] of [[Z0, -1], [Z1, 1]]) for (let x = X0 - 95; x < X1 + 60;) { const L = en(26, 52), a = z + s * (v + en(-2, 5)), y = a + s * 12.4; if (mete(x, x + L, Math.min(a, y), Math.max(a, y), 'ns', f ? uno([8, 8, 10, 12, 14]) : undefined)) x += L + en(8, 20); else x += 6; }
    for (const [x, s] of [[X0, -1], [X1, 1]]) for (let z = Z0 - 30; z < Z1 + 20;) { const L = en(26, 46), a = x + s * (v + en(-2, 5)), y = a + s * 12.4; if (mete(Math.min(a, y), Math.max(a, y), z, z + L, 'eo', f ? uno([8, 8, 10, 12, 14]) : undefined)) z += L + en(8, 18); else z += 6; }
  }
  // cada calle acaba en un bloque atravesado, no en la nada
  for (const c of T.cruces) for (const [z, s] of [[Z0, -1], [Z1, 1]]) { const a = z + s * 142, y = a + s * 13; l.push({ x0: c.x - 24, x1: c.x + 22, z0: Math.min(a, y), z1: Math.max(a, y), caras: 'ns', plantas: uno([10, 12, 14]), kit: 'a', tono: uno(TONOS) }); }
  for (const [x, s, z] of [[X0, -1, ze], [X1, 1, zs]]) { const a = x + s * 142, y = a + s * 13; l.push({ x0: Math.min(a, y), x1: Math.max(a, y), z0: z - 24, z1: z + 22, caras: 'eo', plantas: uno([10, 12, 14]), kit: 'a', tono: uno(TONOS) }); }
  T.filas = l; const mats = filas(o, l); await cede();
  // en las calles de fuera, coches aparcados, farolas y una rodada de nieve a cada lado
  const via = [...T.cruces.flatMap((c) => [[Z0, -1], [Z1, 1]].map(([z, s]) => (t, q) => [c.x + q, z + s * t, 0])), (t, q) => [X0 - t, ze + q, PI / 2], (t, q) => [X1 + t, zs + q, PI / 2]];
  for (const f of via) { for (let t = 19; t < 118; t += 6) for (const s of [-1, 1]) if (sale(t < 46 ? 0.3 : 0.42)) { const [x, z, g] = f(t, s * 2.35), id = uno(['vaz2107', 'vaz2104', 'nexia', 'samara', 'trabant', 'covered_car']), m = piezas(id).medidas; o.lotes.modelo(id, null, M(x, 0, z, g + (sale(0.5) ? PI : 0) + en(-0.04, 0.04)), { nieve: 1 }, { lejos: 150 }); if (t < 50) o.mundo.caja(x, z, 0, m.y * 0.9, m.x * 0.42, m.z / 2, { giro: g, mat: 'metal', marca: false }); } for (let t = 24, s = 1; t < 122; t += 22, s = -s) { const [x, z, g] = f(t, s * 5); o.lotes.modelo('street_lamp_01', null, M(x, 0, z, g, 1.45), {}, { lejos: 160 }); } }
  // la térmica, por el lado que menos da el sol, y humo en unos cuantos tejados
  const cx = sale(0.5) ? X0 - 62 : X1 + 62, cz = sale(0.5) ? Z0 - 100 : Z1 + 100, H = 78, h = []; for (const [i, k] of [[0, 1], [1, 0.8]]) { const x = cx + i * 17, z = cz + i * 6; chimenea(o, x, z, H * k); h.push({ x, y: H * k, z, r: 2.6, largo: 95, sube: 20, k: 0.75 }); }
  for (const c of [...T.lejos, ...l.slice(0, 26)]) if (sale(0.26)) h.push({ x: en(c.x0 + 3, c.x1 - 3), y: (c.kit === 'a' ? 3 : 1.8) + c.plantas * 2.75 + 1.6, z: (c.z0 + c.z1) / 2, r: 0.42, largo: 21, sube: 5, k: 0.42 });
  humos(o, h); return mats;
}
