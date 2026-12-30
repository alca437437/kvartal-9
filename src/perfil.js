// Lo que sobrevive a la muerte: las monedas, las pinturas compradas, tu mejor partida y el sótano. Una sola clave en el navegador, aparte de la partida en curso.
import { monedas } from './partida.js';
import { nuevo } from './objetos.js';
import { vacio, lee, llega, rechaza } from './reformas.js';

const CLAVE = 'kvartal9.perfil', PRUEBA = new URLSearchParams(location.search).has('prueba'); // las pruebas no tocan tu perfil
const VACIO = () => ({ monedas: 0, mejor: 0, partidas: 0, pinturas: [], puestas: {}, enCurso: 0, sotano: vacio() });
export const perfil = VACIO();
try { const v = !PRUEBA && JSON.parse(localStorage.getItem(CLAVE)); if (v && typeof v === 'object') { for (const k of ['monedas', 'mejor', 'partidas', 'enCurso']) if (Number.isFinite(v[k])) perfil[k] = Math.max(0, Math.floor(v[k])); if (Array.isArray(v.pinturas)) perfil.pinturas = v.pinturas.filter((x) => typeof x === 'string'); if (v.puestas && typeof v.puestas === 'object') perfil.puestas = { ...v.puestas }; perfil.sotano = lee(v.sotano); } } catch { /* si está roto, se empieza de cero */ }
// Las primeras pinturas se retiraron: quien las tuviera recupera sus monedas
const VIEJAS = { negro: 10, arena: 10, nieve: 22, astillas: 36, digital: 36, oxido: 45, tigre: 45, mosaico: 70, bordado: 70, oro: 130, rila: 140, grafiti: 80 }, vieja = (k) => { const [p, id] = k.split(':'); return ['m4a4', 'pistola', 'guantes'].includes(p) && VIEJAS[id] || 0; };
/** Quita de un perfil las pinturas retiradas y le devuelve lo que costaron. Dice cuánto. */
export function retira(p) { let n = 0; p.pinturas = p.pinturas.filter((k) => { const v = vieja(k); n += v; return !v; }); for (const k in p.puestas) if (!p.pinturas.includes(`${k}:${p.puestas[k]}`)) delete p.puestas[k]; p.monedas += n; return n; }
export const devueltas = { n: retira(perfil) };
export const salva = () => { if (PRUEBA) return; try { localStorage.setItem(CLAVE, JSON.stringify(perfil)); } catch { /* sin almacenamiento */ } };

if (devueltas.n) salva();

/** Ronda superada: se apunta por si cierras la página a medias, y con ella lo que llevas en la caja segura. */
export const apunta = (rondas, caja = []) => { perfil.enCurso = rondas; perfil.sotano.caja = caja.filter((o) => !rechaza(perfil.sotano, o)).map((o) => o.id); perfil.mejor = Math.max(perfil.mejor, rondas); salva(); };
/** Fin de la partida: paga las monedas. */
export function paga(rondas) { const n = monedas(rondas); perfil.monedas += n; perfil.enCurso = 0; perfil.sotano.caja = []; perfil.partidas++; perfil.mejor = Math.max(perfil.mejor, rondas); salva(); return n; }
/** Si la última vez se cerró la página con rondas superadas, se pagan al volver. */
export const pendiente = () => { if (!perfil.enCurso) return 0; llega(perfil.sotano, perfil.sotano.caja.map((id) => nuevo(id))); return paga(perfil.enCurso); };
