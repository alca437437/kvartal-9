// El dibujo de toda la interfaz son ventanas encendidas, como las del barrio: el título es una fachada que escribe con sus luces, y el cuerpo, una silueta de
// ventanas que se van apagando con la vida. Nada de esto se repinta si no cambia.
import { ZONAS } from './salud.js';

const LETRAS = { K: '10001 10010 10100 11000 10100 10010 10001', V: '10001 10001 10001 10001 10001 01010 00100', A: '01110 10001 10001 11111 10001 10001 10001', R: '11110 10001 10001 11110 10100 10010 10001', T: '11111 00100 00100 00100 00100 00100 00100', L: '10000 10000 10000 10000 10000 10000 11111', 9: '01110 10001 10001 01111 00001 10001 01110', ' ': '0 0 0 0 0 0 0' };
const azar = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** Fachada con `texto` escrito en ventanas. carga(k) enciende casas sueltas según avanza; escribe() las apaga y deja solo el nombre. */
export function fachada(lienzo, texto = 'KVARTAL 9') {
  const filas = Array.from({ length: 7 }, () => ''), S = 1, PIE = 2, M = 2; for (const l of texto) { const f = LETRAS[l].split(' '); for (let i = 0; i < 7; i++) filas[i] += (filas[i] ? '0' : '') + f[i]; }
  const W = filas[0].length + M * 2, H = 7 + S + PIE, letra = (x, y) => filas[y - S]?.[x - M] === '1', n = W * H, orden = Array.from({ length: n }, (_, i) => i).sort((a, b) => azar(a) - azar(b)), luz = new Float32Array(n), g = lienzo.getContext('2d'); let quieto = 0;
  const final = (i) => (letra(i % W, (i / W) | 0) ? 1 : azar(i + 900) < 0.05 ? 0.2 : 0);
  function pinta() {
    const r = lienzo.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * q), h = Math.round((w * H * 1.28) / W); if (!w) return; if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; } const c = w / W, d = h / H; g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(17,26,38,.9)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(150,172,196,.10)'; for (let y = 1; y < H; y++) g.fillRect(0, Math.round(y * d), w, Math.max(1, q * 0.75)); for (let x = 3; x < W; x += 3) g.fillRect(Math.round(x * c), 0, Math.max(1, q * 0.75), h); // las juntas de los paneles
    for (let i = 0; i < n; i++) {
      const x = i % W, y = (i / W) | 0, a = Math.round(x * c + c * 0.15), b = Math.round(y * d + d * 0.15), an = Math.round(c * 0.72), al = Math.round(d * 0.7), l = luz[i], z = azar(i + 40); g.fillStyle = '#1b2838'; g.fillRect(a, b, an, al);
      if (l > 0.01) { g.globalAlpha = l; g.fillStyle = ['#ffd083', '#ffc46c', '#ffdca4', '#ffcb7a', '#ffe2b4'][(z * 5) | 0]; g.fillRect(a, b, an, al); g.fillStyle = 'rgba(196,104,38,.42)'; if (z < 0.4) g.fillRect(a, b, Math.round(an * 0.24), al); else if (z > 0.72) g.fillRect(a, b + Math.round(al * 0.74), an, Math.ceil(al * 0.26)); g.globalAlpha = 1; } // cortinas y muebles
      g.fillStyle = 'rgba(17,26,38,.85)'; g.fillRect(a + Math.round(an * 0.5), b, Math.max(1, Math.round(an * 0.09)), al);
    }
  }
  new ResizeObserver(() => { if (lienzo.offsetParent) pinta(); }).observe(lienzo); // también al volver a verse el menú
  return {
    pinta, carga(k) { cancelAnimationFrame(quieto); const m = k * n * 0.6; luz.fill(0); for (let i = 0; i < m; i++) luz[orden[i]] = 0.25 + 0.6 * azar(orden[i] + 7); pinta(); },
    escribe() { const de = luz.slice(), t0 = performance.now(), dura = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1100; const paso = (t) => { const k = (t - t0) / dura; for (let i = 0; i < n; i++) luz[i] = k > azar(i + 300) * 0.92 ? final(i) : de[i]; pinta(); if (k < 1) quieto = requestAnimationFrame(paso); }; quieto = requestAnimationFrame(paso); },
  };
}

// --- el cuerpo ---------------------------------------------------------------------------------
const COL = 31, FIL = 56, MEDIO = 15, CEL = [4, 4.1], mez = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
/** De qué parte del cuerpo es la ventana (x, y), o null si cae fuera. La derecha del cuerpo queda a la izquierda, como si te miraras de frente. */
function parte(x, y) {
  const s = x - MEDIO, a = Math.abs(s), lado = s < 0 ? 'D' : 'I';
  if (y < 10 && (s / 3.6) ** 2 + ((y - 4.4) / 5) ** 2 <= 1) return 'cabeza'; if (y >= 9 && y < 11 && a <= 1.6) return 'cabeza';
  const c = mez(7.4, 11.6, (y - 12) / 20), g = y < 22 ? mez(2, 1.7, (y - 12) / 10) : mez(1.6, 1.05, (y - 22) / 8); if (y >= 12 && y < 34 && a >= 7 && Math.abs(a - c) <= g && !(y === 12 && a > 8)) return 'brazo' + lado; // hombro, codo y muñeca, que se separan del tronco al bajar
  if (y >= 11 && y < 23 && a <= (y === 11 ? 3.5 : mez(5.6, 4.6, (y - 12) / 9))) return 'torax'; if (y >= 23 && y < 31 && a <= mez(4.4, 5.4, (y - 24) / 6)) return 'abdomen';
  if (y >= 31 && a >= 0.9 && Math.abs(a - mez(3.2, 3.6, (y - 31) / 22)) <= (y >= 54 ? 2.1 : y < 42 ? mez(2.4, 1.6, (y - 31) / 11) : y < 47 ? 1.7 : mez(1.6, 1, (y - 47) / 5))) return 'pierna' + lado; return null; // muslo, rodilla, gemelo y pie
}
const PARTES = {}; for (let y = 0; y < FIL; y++) for (let x = 0; x < COL; x++) { const p = parte(x, y); if (p) (PARTES[p] ??= []).push([azar(x * 31 + y * 17 + 3), `<rect x="${(x * CEL[0] + 0.4).toFixed(1)}" y="${(y * CEL[1] + 0.4).toFixed(1)}" width="${CEL[0] - 0.8}" height="${(CEL[1] - 0.8).toFixed(1)}"/>`]); }
export const cuerpo = `<svg class="cuerpo" viewBox="0 0 ${COL * CEL[0]} ${(FIL * CEL[1]).toFixed(1)}" role="img" aria-label="Estado del cuerpo">${Object.entries(PARTES).map(([id, l]) => `<g data-z="${id}">${l.sort((a, b) => a[0] - b[0]).map((q) => q[1]).join('')}</g>`).join('')}</svg>`;
/** Apaga tantas ventanas de cada parte como vida le falta. Sangrando, la luz es roja; con fractura, la parte tiembla en ámbar oscuro. */
export function pintaCuerpo(svg, salud) { for (const g of svg.querySelectorAll('g')) { const z = salud.z[g.dataset.z], n = g.children.length, l = Math.ceil((Math.max(0, z.vida) / ZONAS[g.dataset.z].max) * n); g.setAttribute('class', z.grave || z.leve ? 'sangra' : z.fractura ? 'rota' : ''); for (let i = 0; i < n; i++) g.children[i].setAttribute('class', i < l ? 'luz' : ''); } }
/** Color de una barra según lo que queda. */
export const tono = (f) => (f <= 0 ? '#22303f' : f > 0.5 ? 'var(--ventana)' : f > 0.25 ? '#f0964a' : 'var(--averia)');
