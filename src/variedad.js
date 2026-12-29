// Que dos barrios seguidos no se parezcan. La traza de un barrio es barata (0,2 ms), así que se prueban varias semillas y se escoge la que menos se parece a los últimos en los
// que has estado. La misma semilla sigue dando siempre el mismo barrio: aquí solo se decide cuál toca. Entre una partida y otra se recuerdan en el navegador.
import { traza, dado, LUGARES } from './traza.js';

const CLAVE = 'k9-barrios', MEMORIA = 6;
/** Lo que hace reconocible un barrio. null si con esa semilla no sale nada. */
export function huella(semilla, ronda = 1) { const T = traza(semilla, ronda); return T && { lugares: T.lugares, caracter: T.caracter, paleta: T.paleta, porte: T.porte, cruces: T.cruces.length, sentido: T.entrada.x < T.salida.x, norte: T.cortes.n, este: T.cortes.e, formas: T.manzanas.map((m) => m.forma).filter(Boolean), manzanas: T.manzanas.length }; }
/** De 0 (gemelos) a 1 (nada que ver). Lo que más pesa es a qué sitios se va. */
export function distancia(a, b) {
  const comun = (p, q) => { const P = new Set(p), Q = new Set(q), n = [...P].filter((x) => Q.has(x)).length; return 1 - n / Math.max(1, P.size + Q.size - n); };
  return 0.42 * comun(a.lugares, b.lugares) + 0.13 * (a.caracter !== b.caracter) + 0.13 * (a.paleta !== b.paleta) + 0.1 * (a.porte !== b.porte) + 0.07 * comun(a.formas, b.formas) + 0.05 * (a.cruces !== b.cruces) + 0.04 * (a.sentido !== b.sentido) + 0.03 * (a.norte !== b.norte) + 0.03 * (a.este !== b.este);
}
/** De varias semillas, la del barrio más distinto de los anteriores; cuanto más reciente es uno, más cuenta. `previas`: huellas, de la más nueva a la más vieja. */
export function escoge(semillas, previas, ronda = 1) {
  let mejor = semillas[0], nota = -1; for (const s of semillas) { const h = huella(s, ronda); if (!h) continue; let n = 2; previas.forEach((p, i) => { n = Math.min(n, distancia(h, p) + i * 0.07); }); if (n > nota) { nota = n; mejor = s; } } return mejor;
}
const lee = () => { try { const l = JSON.parse(localStorage.getItem(CLAVE)); return Array.isArray(l) ? l.filter((q) => Number.isFinite(q?.[0])) : []; } catch { return []; } };
/** Apunta un barrio en el que has entrado. */
export function apunta(semilla, ronda = 1) { try { localStorage.setItem(CLAVE, JSON.stringify([[semilla, ronda], ...lee().filter((q) => q[0] !== semilla)].slice(0, MEMORIA))); } catch { /* sin memoria se elige igual, pero sin comparar */ } }
/** Semilla para una partida nueva. */
export const nueva = () => escoge(Array.from({ length: 24 }, () => 1 + Math.floor(Math.random() * 9e5)), lee().map(([s, r]) => huella(s, r)).filter(Boolean));
/** Semillas de las rondas de una partida: salen todas de la primera, y cada una se aparta de las anteriores. */
export function deRonda(semilla, ronda, hechas = []) {
  hechas[0] = semilla; for (let i = 1; i < ronda; i++) hechas[i] ??= (() => { const q = dado(semilla * 31 + i * 7907), l = Array.from({ length: 16 }, () => 1 + Math.floor(q() * 9e5)); return escoge(l, hechas.slice(Math.max(0, i - 4), i).map((s, k) => huella(s, Math.max(0, i - 4) + k + 1)).reverse().filter(Boolean), i + 1); })();
  return hechas[ronda - 1];
}
/** Cómo se llama el sitio: «Lyulin 4: el bazar y la obra parada». */
export const nombre = (T) => { const l = T.lugares.slice(0, 2).map((q) => LUGARES[q]); return `Lyulin ${T.sector}${l.length ? `: ${l.join(' y ')}` : ''}`; };
