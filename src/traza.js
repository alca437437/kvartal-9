// La traza de un barrio nuevo: calles, manzanas y qué va en cada una. Solo números, sin nada que dibujar: barrio.js la convierte en un mapa.
// Se entra por una punta y se sale por la otra; en medio, dos o tres calles de lado a lado parten el terreno en franjas, y cada franja la cruza una calle
// a distinta altura que la de al lado: así todo se comunica, pero nunca se ve la salida desde la entrada.
// Ideas de partida (ver LEEME.md): partir por el lado largo (MapGenerator), plantillas de manzana (city-tour) y probar con otra semilla si algo no vale (RogueWave).

/** Azar con semilla: la misma da siempre lo mismo. */
export const dado = (s) => { let a = (Math.imul(s ^ 0x9e3779b9, 0x85ebca6b) ^ (s >>> 7)) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const CALLES = [['Добринова скала', 'Dobrinova skala'], ['Живко Николов', 'Zhivko Nikolov'], ['Филиповско шосе', 'Filipovsko shose'], ['Царица Йоанна', 'Tsaritsa Yoanna'], ['Панчо Владигеров', 'Pancho Vladigerov'], ['Обелско шосе', 'Obelsko shose'], ['Гене Телийски', 'Gene Teliyski'], ['Георги Апостолов', 'Georgi Apostolov'], ['Батошево', 'Batoshevo'], ['401-ва', '401'], ['407-ма', '407'], ['409-та', '409'], ['Орион', 'Orion'], ['Сребърна', 'Srebarna']];
const TONOS = [[1.02, 0.99, 0.93], [0.92, 0.97, 1.02], [0.97, 0.97, 0.97], [0.95, 0.98, 0.93], [0.98, 0.96, 0.92], [1.06, 1, 0.88]];
// --- lo que da personalidad a cada barrio: cómo son las calles, qué altura y qué colores tienen los bloques y cómo está la noche
const CARACTER = {
  normal: { cruce: [5.6, 6, 6.4], calle: [4.8, 5.2, 5.8], dos: 0.5, parte: 66 },
  angosto: { cruce: [4.8, 5.2, 5.4], calle: [4.6, 4.8, 5], dos: 0.8, parte: 56 }, // muchas callejas y pasajes
  bulevar: { cruce: [5.6, 6], calle: [5, 5.6], dos: 0.4, parte: 66, ancha: 9.4 }, // una avenida ancha, con coches a los dos lados
  abierto: { cruce: [5.6, 6.4], calle: [5.2, 6], dos: 0.15, parte: 76 }, // manzanas grandes con patios hondos
};
const PALETAS = {
  gris: TONOS, ocre: [[1.14, 1, 0.74], [1.06, 0.96, 0.8], [1.18, 1.06, 0.86], [1.02, 0.98, 0.92]], salmon: [[1.14, 0.9, 0.78], [1.06, 0.92, 0.86], [1.16, 0.98, 0.86], [1, 0.95, 0.9]],
  menta: [[0.86, 1.02, 0.9], [0.92, 1, 0.94], [0.8, 0.94, 0.88], [1, 1, 0.94]], azul: [[0.82, 0.93, 1.08], [0.9, 0.97, 1.06], [0.96, 0.98, 1.02], [0.78, 0.88, 1]],
  retales: [[1.14, 1, 0.74], [1.12, 0.89, 0.8], [0.84, 1, 0.9], [0.84, 0.94, 1.08], [1, 1, 1]], // cada comunidad pintó el suyo
};
const PORTE = { medio: { a: [5, 8, 8, 8], b: [5, 7, 7, 8] }, bajo: { a: [3, 4, 5, 5], b: [3, 4, 4, 5] }, alto: { a: [8, 9, 10, 11], b: [7, 8, 8, 9] }, mezcla: { a: [3, 5, 8, 11], b: [4, 5, 8, 9] } };
/** Manzanas con algo propio (parcelas.js), además de las que levanta barrio.js. El nombre es el que sale al entrar. */
export const LUGARES = { solar: 'la obra parada', apartadero: 'el apartadero', bazar: 'el bazar', plaza: 'el monumento', campamento: 'el campamento militar', escuela: 'la escuela', parque: 'el parque', servicios: 'los garajes', mercado: 'el mercado' };
export const LEJOS = 145; // hasta dónde siguen las calles fuera del barrio
export const MARGEN = { calle: 1.9, cordon: 1.8, pasaje: 0.7 };

const PROPIAS = { solar: ['tierra', 0.7], apartadero: ['tierra', 0.62], bazar: ['asfalto', 0.8], plaza: ['losas', 0.92], campamento: ['tierra', 0.55] };

/** Reparto de columnas de una fachada: anchuras del sistema y cuáles llevan balcón. Junto a un portal van siempre columnas lisas, que es donde están los pisos en los que se entra. */
export function columnas(kit, n, viva = true, portales = []) {
  const A = kit === 'a', l = Array.from({ length: n }, (_, i) => { const f = n < 4 ? 9 : A ? i % 4 : i % 6, bal = viva && (A ? n > 2 && (f === 0 || f === 3) : f === 2 || f === 3); return { i, bal, k: A ? 5 : bal ? 3.6 : i % 2 ? 3 : 3.6 }; });
  if (!A) for (const p of portales) { l[p].k = 3.6; for (const q of [l[p - 1], l[p + 1]]) if (q) { q.k = 3; q.bal = false; } } return l;
}
/** Largo exacto de una fachada para que ninguna columna se estire: 5,7 m por columna en el sistema «a», y lo que sumen en el «b». */
export const largoDe = (kit, n, portales) => (kit === 'a' ? n * 5.7 : columnas(kit, n, true, portales).reduce((s, q) => s + q.k, 0));

/** Columnas con puerta cerrada de un bloque en el que no se entra: ningún edificio se queda sin portal. */
export const cerradasDe = (kit, n, escuela = false) => { const c = escuela ? 1 : kit === 'a' ? (n < 6 ? 1 : n < 9 ? 2 : 3) : n < 3 ? 0 : n < 11 ? 1 : n < 17 ? 2 : 3; return Array.from({ length: c }, (_, i) => Math.max(0, Math.min(n - 1, Math.round(((i + 0.5) * n) / c - 0.5)))); };

export function traza(semilla, ronda = 1) {
  const r = dado(semilla), en = (a, b) => a + r() * (b - a), uno = (l) => l[Math.floor(r() * l.length)], sale = (p) => r() < p, baraja = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const caracter = uno(['normal', 'normal', 'angosto', 'angosto', 'bulevar', 'abierto']), CA = CARACTER[caracter], paleta = uno(Object.keys(PALETAS)), porte = uno(['medio', 'medio', 'bajo', 'alto', 'mezcla', 'mezcla']), pKit = uno([0.5, 0.15, 0.85]), kitDe = () => (sale(pKit) ? 'a' : 'b');
  const largo = 182 + 10 * Math.min(ronda - 1, 5) + en(-5, 5), ancho = en(112, 134), X0 = Math.round(5 - largo / 2), X1 = Math.round(5 + largo / 2), Z0 = Math.round(25 - ancho / 2), Z1 = Math.round(25 + ancho / 2);
  const T = { semilla, ronda, X0, X1, Z0, Z1, vias: [], calles: [], manzanas: [], casas: [], locales: [], obras: [], patios: [], asfalto: [], tierra: [], losas: [], lejos: [], llanos: [], caracter, paleta, porte, sector: 1 + Math.floor(r() * 10) }, nombres = baraja(CALLES);

  // --- calles
  const nc = largo > 204 || (largo > 183 && caracter === 'angosto') ? 3 : 2, baila = nc === 2 ? 10 : 4, avenida = CA.ancha ? Math.floor(r() * nc) : -1, cruces = Array.from({ length: nc }, (_, i) => ({ x: X0 + ((X1 - X0) * (i + 1)) / (nc + 1) + en(-baila, baila), w: i === avenida ? CA.ancha : uno(CA.cruce) }));
  const alturas = () => { const l = []; for (let i = 0; i <= nc; i++) { const punta = i === 0 || i === nc; if (punta || !sale(CA.dos)) l.push([en(Z0 + 33, Z1 - 33)]); else { const a = en(Z0 + 31, Z1 - 70); l.push([a, en(a + 36, Z1 - 31)]); } } return l; };
  let zs = null; for (let t = 0; t < 400; t++) { const l = alturas(), d = 14; if (l.every((q, i) => !i || q.every((z) => l[i - 1].every((y) => Math.abs(y - z) >= d))) && Math.abs(l[0][0] - l[nc][0]) >= 22) { zs = l; break; } } if (!zs) return null;
  for (const c of cruces) { T.vias.push({ t: 'a', w: c.w, p: [[c.x, Z0 - LEJOS], [c.x, Z1 + LEJOS]] }); T.calles.push({ eje: 'z', x: c.x, w: c.w, a: Z0, b: Z1, nombre: nombres.pop(), cortes: [] }); }
  const wP = 6, tramos = zs.map((l, i) => l.map((z) => ({ z, w: i === 0 || i === nc ? wP : uno(CA.calle) })));
  const franjas = tramos.map((l, i) => ({ xa: i ? cruces[i - 1].x + cruces[i - 1].w / 2 : X0, xb: i < nc ? cruces[i].x - cruces[i].w / 2 : X1, l }));
  franjas.forEach((f, i) => { for (const c of f.l) { const a = i ? cruces[i - 1].x : X0 - LEJOS, b = i < nc ? cruces[i].x : X1 + LEJOS; T.vias.push({ t: 'a', w: c.w, p: [[a, c.z], [b, c.z]] }); T.calles.push({ eje: 'x', z: c.z, w: c.w, a: f.xa, b: f.xb, nombre: nombres.pop(), punta: i === 0 ? 'o' : i === nc ? 'e' : null, cortes: [] }); if (i) T.calles[i - 1].cortes.push(c.z); if (i < nc) T.calles[i].cortes.push(c.z); } });
  const alReves = sale(0.5), oeste = { x: X0 + 6, z: tramos[0][0].z, giro: -Math.PI / 2, borde: X0 }, este = { x: X1 - 6, z: tramos[nc][0].z, giro: Math.PI / 2, borde: X1 };
  T.entrada = alReves ? este : oeste; T.salida = alReves ? oeste : este; T.cruces = cruces;

  // --- manzanas: lo que queda entre calles. Las muy largas se parten con un pasaje
  franjas.forEach((f, i) => {
    const l = [...f.l].sort((a, b) => a.z - b.z), o = i ? 'calle' : 'cordon', e = i < nc ? 'calle' : 'cordon'; let z = Z0, n = 'cordon';
    const mete = (z0, z1, n, s) => {
      if (z1 - z0 > CA.parte) { const k = z0 + (z1 - z0) * en(0.43, 0.57), w = uno([3.2, 3.6, 4]), a = i ? f.xa : f.xa + 7, b = i < nc ? f.xb : f.xb - 7; T.vias.push({ t: 'a', w, p: [[i ? a - 3 : a, k], [i < nc ? b + 3 : b, k]] }); T.calles.push({ eje: 'x', z: k, w, a, b, pasaje: true, cortes: [] }); mete(z0, k - w / 2, n, 'pasaje'); mete(k + w / 2, z1, 'pasaje', s); return; }
      T.manzanas.push({ x0: f.xa, x1: f.xb, z0, z1, lados: { n, s, o, e }, i, u: { x0: f.xa + MARGEN[o], x1: f.xb - MARGEN[e], z0: z0 + MARGEN[n], z1: z1 - MARGEN[s] } });
    };
    for (const c of l) { mete(z, c.z - c.w / 2, n, 'calle'); z = c.z + c.w / 2; n = 'calle'; } mete(z, Z1, n, 'cordon');
  });

  // --- qué va en cada manzana: tres o cuatro con algo que registrar, y el resto viviendas
  const M = T.manzanas, tam = (m) => [m.u.x1 - m.u.x0, m.u.z1 - m.u.z0], cabe = { mercado: (w, d) => w > 40 && d > 29, servicios: (w, d) => w > 38 && d > 28, parque: (w, d) => w > 34 && d > 28, escuela: (w, d) => w > 42 && d > 44, solar: (w, d) => Math.max(w, d) > 38 && Math.min(w, d) > 25, apartadero: (w, d) => Math.max(w, d) > 40 && Math.min(w, d) > 24, bazar: (w, d) => w > 30 && d > 25, plaza: (w, d) => w > 28 && d > 28, campamento: (w, d) => Math.max(w, d) > 36 && Math.min(w, d) > 27 };
  const especiales = [...baraja(['solar', 'apartadero', 'bazar', 'plaza', 'campamento']).slice(0, M.length > 9 ? 3 : 2), ...baraja(['mercado', 'servicios', 'parque', 'escuela']).slice(0, M.length > 7 ? 2 : 1)]; // siempre algo de lo nuevo y algo de lo de toda la vida
  if (!especiales.some((q) => q === 'mercado' || q === 'servicios' || q === 'bazar')) especiales[especiales.length - 1] = uno(['mercado', 'servicios']); T.lugares = [];
  for (const q of especiales) { const l = M.filter((m) => !m.tipo && cabe[q](...tam(m))).sort((a, b) => tam(a)[1] - tam(b)[1]), m = q === 'escuela' ? l.at(-1) : l[Math.floor(r() * Math.min(l.length, 4))]; if (m) { m.tipo = q; T.lugares.push(q); } } // lo pequeño para lo que no son viviendas
  const nums = baraja(Array.from({ length: 40 }, (_, i) => 401 + i + Math.floor(en(0, 5)) * 100));
  for (const m of M) { m.tipo ??= 'viviendas'; ({ viviendas, mercado, servicios, parque, escuela })[m.tipo]?.(m); if (m.tipo in PROPIAS) propia(m); }
  if (T.casas.filter((c) => c.portales.length).length < 5) return null;
  if (T.casas.some((a, i) => T.casas.some((b, j) => j > i && a.x0 < b.x1 + 2.7 && a.x1 > b.x0 - 2.7 && a.z0 < b.z1 + 2.7 && a.z1 > b.z0 - 2.7))) return null; // dos bloques demasiado juntos: que lo intente otra semilla

  // --- los locales que se pueden visitar: el más ancho es el consultorio y el siguiente la mehana
  { const l = T.locales.filter((q) => !q.q && q.x1 - q.x0 >= 12.4 && q.z1 - q.z0 >= 9.3).sort((a, b) => b.x1 - b.x0 - a.x1 + a.x0), bar = T.locales.some((q) => q.q === 'mehana'); if (l.length && (bar || l.length > 1 || r() < 0.6)) l.shift().q = 'consultorio'; const k = T.locales.filter((q) => !q.q && q.x1 - q.x0 >= 8.4 && q.z1 - q.z0 >= 9.3).sort((a, b) => a.x1 - a.x0 - b.x1 + b.x0)[0]; if (k && !bar) k.q = 'mehana'; for (const q of T.locales) if (q.q) T.llanos.push([q.x0 - 0.5, q.z0 - 0.5, q.x1 + 0.5, q.z1 + 0.5]); }

  // --- con qué está cortado cada lado. La vía y el canal siguen más allá de las esquinas, así que van en lados opuestos: o al norte y al sur, o al este y al oeste
  { const q = dado(semilla ^ 0x1b07de), par = q() < 0.5, giro = q() < 0.5, vuelta = q() < 0.5, [a, b] = giro ? ['tren', 'canal'] : ['canal', 'tren'], [c, d] = vuelta ? ['obra', 'derrumbe'] : ['derrumbe', 'obra']; T.cortes = par ? { n: a, s: b, e: c, o: d } : { n: c, s: d, e: a, o: b };
    for (const s of [-1, 1]) { T.vias.push({ t: 'a', w: 6, p: [[X0 - LEJOS, (s < 0 ? Z0 : Z1) + s * 40], [X1 + LEJOS, (s < 0 ? Z0 : Z1) + s * 40]] }, { t: 'a', w: 6, p: [[(s < 0 ? X0 : X1) + s * 40, Z0 - LEJOS], [(s < 0 ? X0 : X1) + s * 40, Z1 + LEJOS]] }); }
    T.zanjas = []; for (const [k, v] of Object.entries(T.cortes)) if (v === 'canal') { const m = 57; if (k === 'n') T.zanjas.push([X0 - m, Z0 - 12.9, X1 + m, Z0 - 3.3]); if (k === 's') T.zanjas.push([X0 - m, Z1 + 3.3, X1 + m, Z1 + 12.9]); if (k === 'e') T.zanjas.push([X1 + 3.3, Z0 - m, X1 + 12.9, Z1 + m]); if (k === 'o') T.zanjas.push([X0 - 12.9, Z0 - m, X0 - 3.3, Z1 + m]); } }
  const linea = (k) => T.cortes[k] === 'tren' || T.cortes[k] === 'canal';

  // --- lo que se ve al fondo, fuera del cordón
  const fondo = (x0, x1, z0, z1, caras, principal, pl = uno([7, 8, 8, 8])) => T.lejos.push({ x0, x1, z0, z1, caras, principal, plantas: pl, kit: kitDe(), tono: uno(PALETAS[paleta]), parches: 0.2, detalle: false });
  for (const [z, s] of [[Z0, -1], [Z1, 1]]) { const cor = [linea('o') ? X0 + 1 : X0 - 40, ...cruces.map((c) => c.x), linea('e') ? X1 - 1 : X1 + 40]; for (let i = 0; i < cor.length - 1; i++) { let x = cor[i] + (i ? 10 : 0); const fin = cor[i + 1] - (i < cor.length - 2 ? 10 : 0); while (fin - x > 20) { const l = Math.min(fin - x, en(30, 52)), d = en(12, 13), h = en(14, 22), a = z + s * h; fondo(x, x + l, Math.min(a, a + s * d), Math.max(a, a + s * d), 'ns', s < 0 ? 's' : 'n'); x += l + en(7, 16); } } for (let i = 0; i < 2; i++) { const x = en(X0 + 10, X1 - 60); if (cruces.some((c) => c.x > x - 8 && c.x < x + 58)) continue; const a = z + s * en(58, 66); fondo(x, x + 50, Math.min(a, a + s * 14.5), Math.max(a, a + s * 14.5), 'nse', s < 0 ? 's' : 'n', 14); } }
  for (const [x, s, zc] of [[X0, -1, tramos[0][0].z], [X1, 1, tramos[nc][0].z]]) for (const [a, b] of [[Z0 - (linea('n') ? -1 : 4), zc - 11], [zc + 11, Z1 + (linea('s') ? -1 : 4)]]) { let z = a; while (b - z > 20) { const l = Math.min(b - z, en(30, 50)), h = x + s * en(14, 22), d = en(12, 13); fondo(Math.min(h, h + s * d), Math.max(h, h + s * d), z, z + l, 'eo', s < 0 ? 'e' : 'o'); z += l + en(7, 15); } }
  { const q = dado(semilla ^ 0x3c6ef3); T.noche = { encendidas: 0.4 + q() * 0.3, farolas: 0.28 + q() * 0.3, viento: 0.65 + q() * 0.95 }; if (q() < 0.16) T.noche.encendidas = 0.3; } // algunas noches falta la luz en medio barrio, y unas sopla más que otras
  return T;

  // ------------------------------------------------------------------------------------------------------------------------------------------------
  /** Bloque con portales; `a la larga` según el lado al que dan las puertas. */
  function casa(m, x0, x1, z0, z1, principal, op = {}) {
    const lat = principal === 'e' || principal === 'o', k = m.estilo; let L = lat ? z1 - z0 : x1 - x0; const u = k.kit === 'a' ? 5.7 : 3.2; let n = Math.floor(L / u + 0.02);
    const reparto = () => { const cuantos = k.kit === 'a' ? (n < 3 ? 0 : n < 6 ? 1 : n < 9 ? 2 : 3) : n < 6 ? 0 : n < 11 ? 1 : n < 17 ? 2 : 3, borde = k.kit === 'a' ? 1 : 2; return Array.from({ length: cuantos }, (_, i) => Math.max(borde, Math.min(n - 1 - borde, Math.round(((i + 0.5) * n) / cuantos - 0.5)))); };
    let portales = reparto(); const puertas = () => (portales.length ? portales : cerradasDe(k.kit, n)); while (n > 2 && largoDe(k.kit, n, puertas()) > L + 0.05) { n--; portales = reparto(); } { const s = (L - largoDe(k.kit, n, puertas())) / 2; if (lat) { z0 += s; z1 -= s; } else { x0 += s; x1 -= s; } } L = lat ? z1 - z0 : x1 - x0; // el bloque se ajusta a columnas enteras
    const eje = (i) => { const l = columnas(k.kit, n, true, puertas()), s = l.reduce((a, q) => a + q.k, 0); return ((l.slice(0, i).reduce((a, q) => a + q.k, 0) + l[i].k / 2) / s - 0.5) * L; }; // centro de una columna
    const c = { x0, x1, z0, z1, principal, caras: lat ? 'eo' : 'ns', kit: k.kit, plantas: k.plantas, tono: k.tono, parches: k.parches, num: k.num, portales, columnas: n, entradas: portales.map(() => 'АБВГДЕЖЗ'[(m.letra = (m.letra ?? -1) + 1) % 8]), ...op }; T.casas.push(c);
    // de cada portal sale un sendero hasta el camino que va por delante de la fachada
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, F = 5.4, f = { n: z0 - F, s: z1 + F, e: x1 + F, o: x0 - F }[principal], pared = { n: z0, s: z1, e: x1, o: x0 }[principal]; T.vias.push({ t: 'p', w: 2.1, p: lat ? [[f, z0 - 2.5], [f, z1 + 2.5]] : [[x0 - 2.5, f], [x1 + 2.5, f]] });
    for (const i of puertas()) { const lx = eje(i) - 1.4, [x, z] = { s: [cx + lx, 0], n: [cx - lx, 0], e: [0, cz - lx], o: [0, cz + lx] }[principal]; T.vias.push({ t: 'p', w: 2.4, p: lat ? [[pared, z], [f, z]] : [[x, pared], [x, f]] }); } return c;
  }
  function viviendas(m) {
    const { u } = m, W = u.x1 - u.x0, D = u.z1 - u.z0, kit = kitDe(); m.estilo = { kit, plantas: uno(PORTE[porte][kit]), tono: uno(PALETAS[paleta]), parches: en(0.2, 0.36), num: String(nums.pop()) };
    const f = () => en(12, 13), l = [], quita = 0.6; if (D >= 30) l.push('hilera', 'hilera'); if (D >= 48) l.push('dos', 'dos', 'dos'); if (W >= 42 && D >= 30) l.push('columnas', 'columnas'); if (D >= 48 && W >= 38) l.push('ele', 'ele'); if (D >= 36 && W >= 48) l.push('torres'); if (D >= 47 && W >= 47) l.push('u', 'u'); if (D >= 33 && W >= 44) l.push('sierra', 'sierra'); const t = m.forma = uno(l.length ? l : ['hilera']);
    const patio = (x0, x1, z0, z1) => T.patios.push({ x0, x1, z0, z1 });
    /** Una fila de bloques de oeste a este: uno largo, o dos algo desplazados con un paso en medio. */
    const hilera = (z, cara, hacia) => { const d = f(), a = u.x0 + en(0.5, 3), b = u.x1 - en(0.5, 3), L = b - a, pon = (p, q, dz) => { const y = z + hacia * dz; casa(m, p, q, Math.min(y, y + hacia * d), Math.max(y, y + hacia * d), cara); }; if (L > 50 || (L > 42 && sale(0.55))) { const g = en(2.9, 4.2), k = a + (L - g) * en(0.42, 0.58); pon(a, k, 0); pon(k + g, b, en(0, 1.6)); } else pon(a, b, 0); return d + 3; };
    const columna = (x, cara, hacia, a, b) => { const d = f(), L = b - a, pon = (p, q, dx) => { const y = x + hacia * dx; casa(m, Math.min(y, y + hacia * d), Math.max(y, y + hacia * d), p, q, cara); }; if (L > 50 || (L > 44 && sale(0.4))) { const g = en(2.9, 4.2), k = a + (L - g) * en(0.42, 0.58); pon(a, k, 0); pon(k + g, b, en(0, 1.4)); } else pon(a, b, 0); return d + 2.5; };
    if (t === 'hilera') { const norte = sale(0.5), h = norte ? hilera(u.z0 + quita, 's', 1) : hilera(u.z1 - quita, 'n', -1); norte ? patio(u.x0, u.x1, u.z0 + quita + h + 6, u.z1) : patio(u.x0, u.x1, u.z0, u.z1 - quita - h - 6); }
    if (t === 'dos') { const a = hilera(u.z0 + quita, 's', 1), b = hilera(u.z1 - quita, 'n', -1); patio(u.x0, u.x1, u.z0 + quita + a + 6, u.z1 - quita - b - 6); }
    if (t === 'columnas') { const a = columna(u.x0 + quita, 'e', 1, u.z0 + en(0.5, 2), u.z1 - en(0.5, 2)), b = columna(u.x1 - quita, 'o', -1, u.z0 + en(0.5, 2), u.z1 - en(0.5, 2)); patio(u.x0 + quita + a + 6, u.x1 - quita - b - 6, u.z0, u.z1); }
    if (t === 'ele') { const norte = sale(0.5), h = norte ? hilera(u.z0 + quita, 's', 1) : hilera(u.z1 - quita, 'n', -1), a = norte ? u.z0 + quita + h + 9 : u.z0 + 1, b = norte ? u.z1 - 1 : u.z1 - quita - h - 9, izq = sale(0.5), c = izq ? columna(u.x0 + quita, 'e', 1, a, b) : columna(u.x1 - quita, 'o', -1, a, b); patio(izq ? u.x0 + quita + c + 6 : u.x0, izq ? u.x1 : u.x1 - quita - c - 6, a, b); }
    if (t === 'u') { // tres lados cerrados: se entra al patio por el que queda abierto
      const norte = sale(0.5), h = norte ? hilera(u.z0 + quita, 's', 1) : hilera(u.z1 - quita, 'n', -1), a = norte ? u.z0 + quita + h + 9 : u.z0 + 1, b = norte ? u.z1 - 1 : u.z1 - quita - h - 9, c = columna(u.x0 + quita, 'e', 1, a, b), d = columna(u.x1 - quita, 'o', -1, a, b); patio(u.x0 + quita + c + 6, u.x1 - quita - d - 6, a, b); }
    if (t === 'sierra') { // bloques cortos, cada uno metido unos metros más que el anterior
      const norte = sale(0.5), n = W > 56 ? 3 : 2, g = 3.4, L = (W - 2 - g * (n - 1)) / n, hondo = Math.min(9, D - 12.6 - 9) / (n - 1), sube = sale(0.5); let fin = 0; for (let i = 0; i < n; i++) { const d = f(), k = (sube ? i : n - 1 - i) * hondo, x = u.x0 + 1 + i * (L + g), z = norte ? u.z0 + quita + k : u.z1 - quita - k - d; casa(m, x, x + L, z, z + d, norte ? 's' : 'n'); fin = Math.max(fin, k + d); } norte ? patio(u.x0, u.x1, u.z0 + quita + fin + 6, u.z1) : patio(u.x0, u.x1, u.z0, u.z1 - quita - fin - 6); }
    if (t === 'torres') { m.estilo.kit = 'a'; m.estilo.plantas = uno([10, 11, 12]); const filas = D > 62 ? 2 : 1, w = 19; for (let j = 0; j < filas; j++) { const zc = u.z0 + (D * (j + 0.5)) / filas + en(-2, 2), hueco = W - w * 2; for (let i = 0; i < 2; i++) { const x = u.x0 + hueco * 0.12 + i * (w + hueco * 0.62) + en(-1, 1), z = zc - 8 + en(-2, 2); casa(m, x, x + w, z, z + 16, uno(['n', 's']), { caras: 'nseo' }); } } patio(u.x0, u.x1, u.z0, u.z1); }
  }
  /** Manzanas que levanta parcelas.js: aquí solo el suelo que pisan. */
  function propia(m) { const { u } = m, q = [u.x0 + 0.6, u.z0 + 0.6, u.x1 - 0.6, u.z1 - 0.6]; m.propia = true; const [t, a] = PROPIAS[m.tipo]; T[t].push([...q, a]); }
  function mercado(m) { // tienda abierta en la esquina, locales cerrados en fila y aparcamiento con quioscos
    const { u } = m, norte = sale(0.5), z0 = norte ? u.z0 + 1 : u.z1 - 11.8, x = u.x0 + 5, d = 10.8; T.obras.push({ q: 'tienda', x0: x, x1: x + 9.5, z0, z1: z0 + d }); T.llanos.push([x - 0.6, z0 - 0.6, x + 10.1, z0 + d + 0.6]);
    let a = x + 9.6; const c = norte ? 's' : 'n', L = baraja(RUBROS); while (u.x1 - a > 11 && T.locales.length < 9) { const w = Math.min(u.x1 - a - 0.5, en(11, 19)); T.locales.push({ x0: a, x1: a + w, z0: z0 + (norte ? en(-0.6, 0.4) : en(0, 0.8)), z1: z0 + d + (norte ? en(-0.8, 0) : en(-0.4, 0.6)), h: en(3.3, 3.9), cara: c, rubro: L.pop(), muro: uno(['yeso', 'yesoV', 'yesoO']) }); a += w + (sale(0.35) ? 4 : 0.1); if (u.x1 - a < 14) break; }
    const pz0 = norte ? z0 + d + 4.6 : u.z0 + 0.5, pz1 = norte ? u.z1 - 0.5 : z0 - 4.6; T.asfalto.push([u.x0 + 1, pz0, u.x1 - 1, pz1]); T.vias.push({ t: 'p', w: 3.4, p: [[u.x0 + 1, norte ? z0 + d + 2.4 : z0 - 2.4], [u.x1 - 1, norte ? z0 + d + 2.4 : z0 - 2.4]] });
    m.aparcamiento = [u.x0 + 1, pz0, u.x1 - 1, pz1]; T.obras.push({ q: 'quiosco', x: u.x1 - 6, z: norte ? pz1 - 4 : pz0 + 4, giro: norte ? Math.PI : 0 }); if (u.x1 - u.x0 > 48) T.obras.push({ q: 'quiosco', x: u.x1 - 13, z: norte ? pz1 - 4 : pz0 + 4, giro: norte ? Math.PI : 0 }); if (sale(0.5)) T.obras.push({ q: 'quiosco', x: u.x0 + 6, z: norte ? pz1 - 4 : pz0 + 4, giro: norte ? Math.PI : 0 });
  }
  function servicios(m) { // garajes abiertos, el trafoposta, la sala de calderas y una explanada con trastos
    const { u } = m, norte = sale(0.5), g = norte ? 0 : Math.PI, z = norte ? u.z0 + 6.2 : u.z1 - 6.2, W = u.x1 - u.x0, n = W > 46 ? 3 : 2; let x = u.x0 + 4.4; const lleno = Math.floor(r() * n);
    for (let i = 0; i < n; i++) { T.obras.push({ q: 'garaje', x, z, giro: g, lleno: +(i === lleno) }); T.llanos.push([x - 3.7, z - 5.7, x + 3.7, z + 5.7]); x += 7.1; } x += 1.6; T.obras.push({ q: 'subestacion', x, z: z - (norte ? 1.4 : -1.4), giro: g }); T.llanos.push([x - 4, z - 6, x + 4, z + 6]); x += 6;
    if (u.x1 - x > 11) T.locales.push({ x0: x, x1: Math.min(u.x1 - 0.5, x + 18), z0: norte ? u.z0 + 0.6 : u.z1 - 11, z1: norte ? u.z0 + 11 : u.z1 - 0.6, h: 4, cara: norte ? 's' : 'n', rubro: ['КОТЕЛНО', '#4a4f52', '#ddd8c8', 'Caja del calderero', 'garaje'], muro: 'ladrillo' });
    const h = Math.min(en(20, 25), u.z1 - u.z0 - 12.8), e = norte ? [u.x0 + 0.5, z + 5.6, u.x1 - 0.5, z + 5.6 + h] : [u.x0 + 0.5, z - 5.6 - h, u.x1 - 0.5, z - 5.6]; T.patios.push({ x0: u.x0, x1: u.x1, z0: norte ? e[3] + 1 : u.z0, z1: norte ? u.z1 : e[1] - 1 }); T.asfalto.push([...e, 0.72]); m.explanada = e;
  }
  function parque(m) {
    const { u } = m, cx = (u.x0 + u.x1) / 2, cz = (u.z0 + u.z1) / 2, W = u.x1 - u.x0, D = u.z1 - u.z0; for (const p of [[[m.x0, m.z0], [cx, cz], [m.x1, m.z1]], [[m.x0, m.z1], [cx, cz], [m.x1, m.z0]]]) T.vias.push({ t: 'p', w: 2.6, p }); T.vias.push({ t: 'p', w: 9, p: [[cx, cz], [cx + 0.1, cz]] });
    m.centro = [cx, cz]; m.juegos = [cx, u.z0 + D * 0.17]; if (W > 40) m.pista = [cx - 10, u.z1 - Math.min(15.5, D * 0.42), cx + 10, u.z1 - 1.5]; T.obras.push({ q: 'quiosco', x: u.x0 + W * 0.13, z: cz, giro: Math.PI / 2 }); m.verde = true;
    if (W > 36 && D > 30) T.locales.push({ x0: u.x1 - 10.4, x1: u.x1 - 0.8, z0: cz - 4.9, z1: cz + 4.9, h: 3.6, cara: sale(0.5) ? 's' : 'n', rubro: RUBROS[1], muro: 'yesoO', q: 'mehana' }); // la mehana del parque
  }
  function escuela(m) {
    const { u } = m, W = u.x1 - u.x0, L = Math.min(W - 4, en(36, 46)), x = u.x0 + (W - L) / 2, norte = sale(0.5), z = norte ? u.z0 + 3 : u.z1 - 17, d = 14; T.casas.push({ x0: x, x1: x + L, z0: z, z1: z + d, principal: norte ? 's' : 'n', caras: 'nseo', kit: 'b', plantas: 3, tono: uno([[1.2, 1.05, 0.8], [1.05, 1, 0.9], [0.95, 1.05, 1.12]]), parches: 0.1, num: '101', portales: [], entradas: [], escuela: true });
    const p = norte ? [u.x0 + 0.5, z + d + 6, u.x1 - 0.5, u.z1 - 0.5] : [u.x0 + 0.5, u.z0 + 0.5, u.x1 - 0.5, z - 6]; m.recreo = p; T.vias.push({ t: 'p', w: 3, p: [[(p[0] + p[2]) / 2, norte ? z + d : z], [(p[0] + p[2]) / 2, norte ? m.z1 : m.z0]] });
    const cx = (p[0] + p[2]) / 2; if (p[3] - p[1] > 17) { const zz = (p[1] + p[3]) / 2; m.pista = [cx + 3, zz - 7, Math.min(p[2] - 1.5, cx + 23), zz + 7]; }
  }
}
// rótulo, fondo, tinta, y lo que dejaron en la puerta
export const RUBROS = [['АПТЕКА', '#e4e6df', '#2c7a4b', 'Pedido de la farmacia', 'medico'], ['МЕХАНА', '#6d2f22', '#ecd9ac', 'Cajas del mesón', 'tienda'], ['АВТОЧАСТИ', '#28333d', '#e2dccb', 'Caja de recambios', 'garaje'], ['ВУЛКАНИЗАЦИЯ', '#28333d', '#d8b22f', 'Caja del taller', 'garaje'], ['ПЛОД И ЗЕЛЕНЧУК', '#2f5f3a', '#eee6cc', 'Cajón de la frutería', 'tienda'], ['ЖЕЛЕЗАРИЯ', '#3b3f45', '#e5dfcf', 'Caja de la ferretería', 'garaje'], ['ПЕРАЛНЯ', '#2c5d85', '#eef0ea', 'Bolsa de la lavandería', 'petate'], ['МЕБЕЛИ', '#5d3b26', '#ecdcb8', 'Mesilla de la mueblería', 'mueble'], ['ФРИЗЬОР', '#7a2f4a', '#f0e4df', 'Caja de la peluquería', 'trastero'], ['ЗАЛОЖНА КЪЩА', '#262b33', '#e2b53c', 'Maleta empeñada', 'maleta'], ['КЪЩА ЗА БАНИЦИ', '#a34a22', '#f2e6c4', 'Reparto de la panadería', 'tienda']];
