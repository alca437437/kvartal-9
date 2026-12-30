// Las pinturas de los guantes. Se dibujan sobre el patrón del propio guante (public/models/guantes/color.webp, 1024 × 1024) y por piezas: la malla clara de los lados, el panel del dorso,
// sus tiras de goma, el ante de la palma y las costuras. Las piezas se sacan del dibujo de fábrica, y su grano, sus arrugas y su desgaste se conservan encima del color nuevo.
import { Tabla, azar, luz, mancha, hoja } from './estampas.js';

const L = 1024, PI2 = Math.PI * 2; let base; // píxeles del patrón de fábrica
export const trae = () => (base ??= (async () => { const i = await createImageBitmap(await (await fetch(new URL('../public/models/guantes/color.webp', import.meta.url))).blob()), c = hoja(L, L), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, L, L); return g.getImageData(0, 0, L, L).data; })().catch((e) => { base = null; throw e; }));
const DORSO = [[88, 385], [176, 385], [180, 590], [184, 590], [182, 355], [278, 355], [274, 520], [262, 640], [278, 780], [274, 830], [314, 962], [90, 966], [142, 830], [138, 800], [118, 700], [88, 620]];
const ANTE = [
  [[712, 522], [745, 518], [768, 562], [800, 518], [835, 523], [858, 567], [890, 533], [918, 538], [940, 587], [965, 560], [998, 570], [994, 692], [960, 692], [860, 648], [840, 670], [770, 625], [718, 600]], [[843, 690], [870, 688], [1024, 742], [1024, 866], [900, 860], [862, 820]],
  [[652, 618], [690, 623], [760, 680], [800, 735], [797, 770], [740, 772], [688, 742], [652, 682]], [[388, 580], [600, 583], [602, 692], [560, 742], [510, 774], [468, 752], [443, 690], [393, 642]],
];
const CLARA = [ // meñique, índice, pulgar, correa y las dos yemas
  [[10, 575], [8, 500], [20, 462], [40, 448], [58, 460], [70, 490], [72, 575], [70, 590], [66, 650], [80, 720], [100, 770], [130, 805], [130, 850], [90, 962], [10, 966]], [[309, 490], [308, 360], [322, 332], [348, 320], [374, 332], [389, 360], [387, 490], [385, 770], [377, 830], [374, 862], [362, 915], [334, 958], [322, 957], [293, 890], [276, 806], [290, 770], [302, 740], [306, 690], [302, 600], [309, 560]],
  [[459, 584], [458, 530], [472, 488], [500, 464], [530, 460], [560, 470], [580, 496], [588, 540], [588, 584]], [[385, 772], [420, 760], [440, 747], [455, 736], [470, 757], [490, 769], [510, 774], [540, 766], [570, 749], [590, 726], [603, 706], [600, 800], [593, 916], [540, 906], [480, 899], [440, 889], [428, 875], [410, 867], [390, 870], [378, 882], [382, 830]],
  [[662, 138], [672, 115], [690, 90], [710, 70], [740, 50], [780, 42], [840, 40], [920, 38], [960, 34], [985, 18], [990, 50], [1000, 100], [1003, 152], [990, 140], [920, 132], [860, 132], [800, 138], [730, 142]], [[80, 385], [60, 352], [85, 325], [115, 310], [150, 315], [175, 345], [190, 330], [205, 270], [223, 227], [245, 260], [270, 305], [290, 342], [278, 358], [182, 356], [176, 386]],
], HUECOS = [[[64, 828], [119, 837], [70, 910], [47, 905]], [[290, 835], [342, 830], [342, 908], [319, 908]], [[694, 117], [734, 68], [739, 70], [740, 117]], [[766, 66], [800, 60], [842, 66], [834, 110], [826, 117], [766, 117]]];
const desenfoca = (v, r) => { let a = v, b = new Float32Array(L * L); for (let vez = 0; vez < 2; vez++) for (const [p, q] of [[1, L], [L, 1]]) { for (let j = 0; j < L; j++) { let s = 0; for (let i = -r; i <= r; i++) s += a[j * q + Math.min(L - 1, Math.max(0, i)) * p]; for (let i = 0; i < L; i++) { b[j * q + i * p] = s / (2 * r + 1); s += a[j * q + Math.min(L - 1, i + r + 1) * p] - a[j * q + Math.max(0, i - r) * p]; } } const t = a === v ? new Float32Array(L * L) : a; a = b; b = t; } return a; };
let piezas; /** { clara, dorso, tiras, ante, costura } en 0..1 y el detalle (1 = como la media de su pieza). */
function separa(d) {
  if (piezas) return piezas; const N = L * L, y = new Float32Array(N), azul = new Float32Array(N); for (let i = 0; i < N; i++) { const [r, g, b] = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; y[i] = r * 0.3 + g * 0.59 + b * 0.11; azul[i] = b - r; }
  const poligono = (l) => { const c = hoja(L, L), g = c.getContext('2d', { willReadFrequently: true }); for (const p of l) { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); g.fill(); } const q = g.getImageData(0, 0, L, L).data, r = new Float32Array(N); for (let i = 0; i < N; i++) r[i] = q[i * 4 + 3] / 255; return r; };
  const D = poligono([DORSO]), A = poligono(ANTE), K = poligono(CLARA), H = poligono(HUECOS), ym = desenfoca(y, 1), am = desenfoca(azul, 2), s = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, clara = new Float32Array(N), tiras = new Float32Array(N), costura = new Float32Array(N), ante = new Float32Array(N), dorso = new Float32Array(N), y8 = desenfoca(y, 9);
  for (let i = 0; i < N; i++) { clara[i] = Math.max(K[i], s(ym[i], 95, 125) * s(am[i], 8, 14) * (1 - A[i]) * (1 - D[i])) * (1 - H[i]); tiras[i] = D[i] * s(y[i], 72, 92) * (1 - s(azul[i], 10, 18)) * (1 - clara[i]); dorso[i] = D[i] * (1 - clara[i]) * (1 - tiras[i]); costura[i] = (1 - clara[i]) * (1 - D[i]) * s(y[i] - y8[i], 52, 78); ante[i] = A[i] * (1 - clara[i]) * (1 - costura[i]); }
  const det = new Float32Array(N); { const w = [clara, tiras, dorso, ante], resto = new Float32Array(N); for (let i = 0; i < N; i++) resto[i] = Math.max(0, 1 - clara[i] - tiras[i] - dorso[i] - ante[i] - costura[i]); for (const m of [...w, resto]) { const a = desenfoca(y.map((v, i) => v * m[i]), 14), b = desenfoca(m, 14); for (let i = 0; i < N; i++) if (m[i] > 0.01) det[i] += (m[i] * y[i]) / Math.max(1, a[i] / Math.max(1e-3, b[i])); } for (let i = 0; i < N; i++) { det[i] += costura[i]; det[i] = Math.min(1.7, Math.max(0.35, det[i])); } }
  return (piezas = { clara, dorso, tiras, ante, costura, det });
}
/** Pinta en `o` solo lo que cae en una pieza. fn dibuja en una tabla aparte y tiene que cubrirla entera. */
function en(o, m, fn) {
  const t = new Tabla([0, L, 0, 0, 0], o.s, true), c = hoja(L, L), g = c.getContext('2d'), im = g.createImageData(L, L); for (let i = 0; i < L * L; i++) im.data[i * 4 + 3] = m[i] * 255; g.putImageData(im, 0, 0); t.cara(0, () => fn(t));
  ['c', 'h', 'm', 'e'].forEach((k) => { const q = t[k]; q.globalCompositeOperation = 'destination-in'; q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, t.W, t.W); o[k].save(); o[k].setTransform(1, 0, 0, 1, 0, 0); o[k].drawImage(q.canvas, 0, 0); o[k].restore(); q.canvas.width = 1; });
}
const lisa = (t, col, rug, met = 0) => t.capa({ col, rug, met, alto: 0 }, (g) => g.fillRect(0, 0, L, L));
/** Punto de cruz: cuadrícula de lado p desde (x, y); f(i, j) da el color o nada. */
const cruz = (t, x, y, n, m, p, f, sobre = '#0c0908') => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const c = f(i, j); if (!c) continue; const u = x + i * p, v = y + j * p; t.capa({ col: sobre, rug: 0.9, alto: -0.35 }, (g) => g.fillRect(u, v, p, p)); for (const [s, l, a] of [[-1, -0.14, 0.4], [1, 0.1, 0.75]]) t.capa({ col: luz(c, l), rug: 0.62, alto: a }, (g) => { g.lineWidth = p * 0.36; g.beginPath(); g.moveTo(u + p * 0.16, v + p * (s > 0 ? 0.16 : 0.84)); g.lineTo(u + p * 0.84, v + p * (s > 0 ? 0.84 : 0.16)); g.stroke(); }); } };
/** Estrella de ocho puntas del bordado, en 17 × 17 puntos. */
const estrella = (R, B, O) => (i, j) => { const a = Math.abs(i - 8), b = Math.abs(j - 8), M = Math.max(a, b), m = Math.min(a, b), d = M - m; if (!M) return O; if (m === 0 && M <= 6) return null; if (m >= 1 && d <= 4 && M <= 7 && m <= 4) return d === 0 ? O : (m + M) % 3 ? R : B; return null; };
const trenza = (t, col, col2, paso = 11) => { lisa(t, col, 0.8); t.capa({ col: col2, rug: 0.8, alto: 0.3 }, (g) => { for (let i = -L; i < L * 2; i += paso) { g.beginPath(); g.moveTo(0, i); g.lineTo(L, i - L * 0.6); g.lineTo(L, i - L * 0.6 + paso * 0.5); g.lineTo(0, i + paso * 0.5); g.fill(); } }); };

export const ARTE_GUANTES = {
  lana(o, z) { // martenitsa: hilo rojo y blanco
    const R = '#a5121c', B = '#c9bfab'; lisa(o, '#2a0a0d', 0.85); en(o, z.ante, (t) => lisa(t, '#4c0d13', 0.9));
    en(o, z.dorso, (t) => { lisa(t, R, 0.92); t.capa({ col: '#7d0c14', rug: 0.94, alto: -0.2 }, (g) => { for (let x = 0; x < L; x += 5) for (let y = 0; y < L; y += 6) g.fillRect(x + ((y / 6) % 2) * 2.5, y, 1.1, 4.2); }); });
    en(o, z.clara, (t) => { lisa(t, B, 0.9); t.capa({ col: R, rug: 0.92, alto: 0.12 }, (g) => { // franjas y rombos donde se ven: yemas, pulgar, correa y lados
      for (const [x, y, w] of [[8, 545, 72], [8, 531, 72], [308, 458, 90], [308, 444, 90], [455, 560, 145], [455, 545, 145]]) g.fillRect(x, y, w, 7); const rombo = (x, y, a, b) => { g.beginPath(); g.moveTo(x, y - b); g.lineTo(x + a, y); g.lineTo(x, y + b); g.lineTo(x - a, y); g.fill(); };
      for (let i = 0; i < 11; i++) { rombo(41, 612 + i * 23, 10, 9); rombo(350 - i * 1.5, 524 + i * 26, 11, 10); } for (let i = 0; i < 7; i++) rombo(405 + i * 29, 830, 11, 15); for (let i = 0; i < 3; i++) rombo(862 + i * 22, 82, 8, 14); }); });
    en(o, z.tiras, (t) => trenza(t, B, R, 26)); en(o, z.costura, (t) => trenza(t, B, '#c9b9a4', 9));
  },
  shevitsa(o, z) { // cuero negro bordado a punto de cruz
    const R = '#c01e28', B = '#e8dfcc', O = '#dd9c2c', V = '#2f6b3c', cuero = (t, col, s) => { const r = azar(s); lisa(t, col, 0.5); t.capa({ col: luz(col, -0.5), rug: 0.62, alto: -0.25, op: 0.7 }, (g) => { g.lineWidth = 0.8; g.beginPath(); for (let i = 0; i < 9000; i++) { const x = r() * L, y = r() * L, a = r() * PI2; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); } g.stroke(); }); };
    cuero(o, '#141011', 3); en(o, z.ante, (t) => lisa(t, '#1f1718', 0.9));
    en(o, z.dorso.map((v, i) => Math.min(1, v + z.tiras[i])), (t) => { cuero(t, '#161112', 5); const p = 5.2, E = estrella(R, B, O); for (const [x, y] of [[183, 684], [186, 772]]) cruz(t, x - 8.5 * p, y - 8.5 * p, 17, 17, p, E);
      const cadena = (x, y, n) => cruz(t, x - 4.5 * p, y, 9, n, p, (i, j) => { const a = Math.abs(i - 4), b = Math.abs((j % 10) - 5), s = a + b; return s === 0 ? O : s === 4 ? R : s === 2 ? B : null; }); cadena(133, 398, 38); cadena(229, 372, 43); // por los dos dedos
      const franja = (x, y, n) => cruz(t, x, y, n, 7, p, (i, j) => { if (j === 0 || j === 6) return R; const a = Math.abs((i % 8) - 4), b = Math.abs(j - 3), s = a + b; return s === 0 ? O : s === 2 ? B : s === 3 ? V : null; }); franja(122, 846, 33); franja(100, 916, 41); });
    en(o, z.clara, (t) => { cuero(t, '#7a141b', 8); cruz(t, 26, 604, 6, 58, 5, (i, j) => { const a = Math.abs(((j + 3) % 6) - 3); return i === Math.round(a * 0.9) + 1 ? B : null; }, '#2b0709'); cruz(t, 334, 512, 6, 64, 5, (i, j) => { const a = Math.abs(((j + 3) % 6) - 3); return i === Math.round(a * 0.9) + 1 ? B : null; }, '#2b0709'); cruz(t, 400, 816, 36, 7, 5, (i, j) => { const a = Math.abs((i % 8) - 4), s = a + Math.abs(j - 3); return s === 0 ? O : s === 3 ? B : null; }, '#2b0709'); });
    en(o, z.costura, (t) => lisa(t, '#d8343c', 0.6));
  },
  soldador(o, z) { // serraje quemado
    const r = azar(4), piel = (t, col, s) => { const q = azar(s); lisa(t, col, 0.95); for (let i = 0; i < 160; i++) t.capa({ col: luz(col, [-0.35, 0.18, -0.2][i % 3]), rug: 0.96, op: 0.16 }, (g) => { mancha(g, q() * L, q() * L, 14 + q() * 46, i); g.fill(); }); t.capa({ col: luz(col, 0.25), rug: 0.97, alto: 0.2, op: 0.35 }, (g) => { for (let i = 0; i < 26000; i++) g.fillRect(q() * L, q() * L, 2.6, 0.9); }); };
    piel(o, '#4a3322', 1); en(o, z.ante, (t) => piel(t, '#6b4425', 2)); en(o, z.dorso, (t) => piel(t, '#7d4f29', 3)); en(o, z.clara, (t) => piel(t, '#c08a4a', 4)); en(o, z.tiras, (t) => { lisa(t, '#b98a3c', 0.34, 1); t.capa({ col: '#5d4218', rug: 0.6, met: 0.9, op: 0.5 }, (g) => { for (let i = 0; i < 700; i++) { mancha(g, 90 + r() * 220, 380 + r() * 580, 1 + r() * 4, i); g.fill(); } }); }); en(o, z.costura, (t) => lisa(t, '#f0bd38', 0.7));
    const chispa = (x, y, s, i) => { o.capa({ col: '#2a1810', rug: 0.97, op: 0.45 }, (g) => { mancha(g, x, y, s * 2.4, i); g.fill(); }); o.capa({ col: '#100b08', rug: 0.98, alto: -0.6 }, (g) => { mancha(g, x, y, s, i + 4); g.fill(); }); }; for (let i = 0; i < 74; i++) { const [a, b, c, d] = [[10, 580, 380, 380], [90, 390, 190, 200], [390, 460, 210, 450], [310, 330, 80, 170]][i % 4]; chispa(a + r() * c, b + r() * d, 1.4 + r() * r() * 6, i); }
    for (const [x, y, s] of [[350, 345, 44], [230, 330, 42], [130, 350, 40], [45, 470, 40], [528, 478, 52]]) for (let k = 0; k < 22; k++) o.capa({ col: '#17100c', rug: 0.97, op: 0.06 }, (g) => { mancha(g, x, y, s * (1.25 - k * 0.045), k + x); g.fill(); }); // las puntas, tiznadas
  },
};
/** Dibuja la pintura y le devuelve el grano del guante: arrugas, trama y roces. */
export function pintaGuante(id, d, s = 2) {
  const o = new Tabla([0, L, 0, 0, 0], s, true), z = separa(d); o.fondo('#222'); o.cara(0, () => ARTE_GUANTES[id](o, z)); const [a, b] = o.datos(), W = o.W; for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, k = z.det[Math.floor(y / s) * L + Math.floor(x / s)]; for (let c = 0; c < 3; c++) a[i + c] = Math.min(255, a[i + c] * (0.25 + 0.75 * k)); } return { a, b, W, H: W };
}
