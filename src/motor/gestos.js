// Los gestos con las armas, como datos. Son el punto de partida: si existe public/anim/gestos/<nombre>.json (lo guarda el editor), manda ese.
//   arma:     [segundo, x, y, z, cabeceo, giro, alabeo] sobre la pose de cadera
//   abre:     con qué prisa se estiran los dedos al soltar (por defecto, 34; cerrar siempre es rápido);   nariz: lo que se levanta la punta del cartucho mientras está fuera
//   cargador: [segundo, metros fuera de su sitio] a lo largo de su hueco. No hay más ejes: por eso no puede entrar de lado ni cruzar el arma
//   corre:    [segundo, 0…1] corredera, palanca o bomba movidas a mano;   traba: [segundo, 0…1] palanca enganchada atrás
//   curva:    cómo se separa del eje cuando ya está lejos del brocal (metros y radianes)
//   izq:      { t, en, dedos, d } con en = apoyo | cargador | reten | corredera | atras | ojo | arma; «ojo» y «arma» llevan su propia p, q; d = apartada [x, y, z] de ese sitio
//   muestra:  { k: [segundo, 0…1], p, r } el cargador, ya fuera, delante de la cara;   espera: [de, a] mientras se mira;   dentro: cuándo vuelve a estar puesto (si se corta, se salta la espera y se acaba deprisa)
//   ev:       lo que suena y pasa: f = tira (cae solo) | saca | cambia | coge | encaja | cierra | mete (un cartucho) | dice (cuánto queda) | vuelve (el mismo, a su sitio)
import { mano } from '../manos.js';
import * as THREE from 'three';
const suelta = (en, p, f, n, dedos) => { const q = new THREE.Quaternion().setFromRotationMatrix(mano('i', [0, 0, 0], f, n)).toArray().map((x) => +x.toFixed(4)); return { en, p, q, dedos }; };
const FUERA = () => suelta('ojo', [-0.19, -0.4, -0.3], [0.35, 0.1, -0.93], [0.8, 0.35, 0.3], 'media');
const LADO = () => suelta('arma', [-0.205, 0.045, 0.07], [0.5, 0.5, -0.7], [0.85, -0.35, 0.3], 'media'); // rodea la pistola por la izquierda, sin cruzarla
/** Rodeando un arma larga por la izquierda, para pasar del cargador a lo alto o de lo alto al guardamanos sin cruzarla. */
const ALTO = () => suelta('arma', [-0.217, 0.072, -0.058], [0.75, 0.25, -0.6], [0.5, -0.7, 0.35], 'media'), BAJA = () => suelta('arma', [-0.2, 0.064, -0.143], [0.55, 0.12, -0.82], [0.8, -0.1, 0.5], 'media'), CRUZA = () => suelta('arma', [-0.165, -0.02, -0.07], [0.3, 0.12, -0.95], [0.95, 0, 0.3], 'media');
const CINTURA = () => suelta('ojo', [-0.15, -0.36, -0.2], [0.35, -0.25, -0.9], [0.8, 0.1, 0.3], 'media');
// --- Piezas de una recarga. Cada una añade sus claves a partir de un segundo y devuelve cuándo acaba. Las reglas salen de medir recargas de animador (LEEME.md, 10 a 14):
//     el arma pesa, lo que se empuja responde, y la mano llega rápido, tantea y remata.
const redondo = (l) => l.map((x) => +x.toFixed(4));
/** P = pose en la que se enseña el brocal; W = cuánto se nota cada golpe (1 un fusil, menos una pistola, que se sujeta con el brazo recogido). */
const obra = (P, W, curva) => { const o = { P, W, curva, abre: 20, arma: [[0, 0, 0, 0, 0, 0, 0]], cargador: [], izq: [{ t: 0, en: 'apoyo' }], cam: [[0, 0, 0, 0]], ev: [{ t: 0.02, s: 'ropa', v: 0.8 }] }; o.pon = (t, B, ...d) => o.arma.push(redondo([t, ...B.map((x, i) => x + (d[i] || 0) * (i < 3 ? W : Math.sqrt(W)))])); o.va = (t, ...d) => o.pon(t, o.P, ...d); o.mano = (...l) => o.izq.push(...l); o.son = (...l) => o.ev.push(...l); return o; };
const CERO = [0, 0, 0, 0, 0, 0];
/** Se hunde, sube con las dos manos y, al irse la izquierda, cae un poco hasta que la derecha la recoge. */
function levanta(o, suelta, coge) { o.pon(0.1, CERO, 0, -0.013, 0.012, -0.05, 0, 0.025); o.pon(suelta + 0.03, CERO.map((x, i) => o.P[i] * 0.3), 0, 0.022, -0.004, 0.02, 0, 0.02); o.va(suelta + 0.22, 0.004, -0.03, 0.006, -0.07, -0.02, 0.1); if (!coge) o.va(suelta + 0.42, 0, 0.004, 0, 0.012, 0, -0.03); o.mano({ t: suelta, en: 'apoyo' }); }
/** Agarra el cargador, tira de él y se lo lleva por debajo. El arma se va detrás y rebota al soltarse. */
function saca(o, t, { corto, lejos, reten = 'reten', v = 1 }) {
  o.mano({ t, en: 'cargador' }); o.son({ t: t - 0.01, s: 'agarra', v: 0.55, g: [0.15, -0.15, 0.05, 0] }, { t: t + 0.06, s: reten, v, f: 'saca', c: [0.06, 0] }, { t: t + 0.44, s: 'bolsa', v: 0.88, f: 'cambia' });
  o.cargador.push([t + 0.06, 0], [t + 0.16, corto], [t + 0.37, lejos], [t + 0.52, lejos]); o.va(t + 0.16, 0.004, -0.034, 0.01, -0.085, -0.01, 0.09); o.va(t + 0.36, 0, 0.007, -0.003, 0.025, 0, -0.025); return t + 0.52;
}
/** El cargador nuevo: sube deprisa, tantea el brocal, entra y se remata de un golpe que levanta el arma. Devuelve cuándo encaja. */
function mete(o, t, { lejos, boca, casi, roza = 0.8, g = [0.7, 0.2, 0.2, 0] }) {
  const S = t + 0.6; if (o.cargador.at(-1)[0] < t - 0.01) o.cargador.push([t, lejos]); o.cargador.push([t + 0.21, boca + 0.02], [t + 0.33, boca], [t + 0.46, casi], [t + 0.52, casi - Math.min(0.004, casi * 0.15)], [S, 0]);
  o.va(t + 0.2, 0.003, -0.006, 0.003, -0.018, 0.005, -0.045); o.va(t + 0.34, 0.001, -0.004, 0, -0.008, 0.002, -0.03); o.va(t + 0.5, 0.002, -0.012, 0.003, -0.032, 0.01, -0.02); o.va(S + 0.05, -0.006, 0.034, -0.008, 0.09, -0.03, 0.09); o.va(S + 0.24, 0.001, -0.004, 0.001, -0.015, 0.005, 0.01);
  o.son({ t: t + 0.27, s: 'roza', v: roza, g: [0.2, 0.1, 0.03, 0] }, { t: S - 0.01, s: 'asienta', v: 1, f: 'encaja', g, c: [0.26, 0.12] }); o.mano({ t: S + 0.07, en: 'cargador' }); return S;
}
/** La mano vuelve y, ya con ella puesta, el arma se endereza, cae un poco por el tirón y se asienta. `desde` = pose de la que viene. */
function vuelve(o, t, u, desde = o.P) { const m = (k) => desde.map((x) => x * k); o.mano({ t: u, en: 'apoyo' }); o.son({ t: u - 0.02, s: 'agarra', v: 0.7, g: [0.3, -0.15, 0.06, 0] }); if (u - t > 0.3) o.pon(u - 0.16, m(0.62), 0, -0.004, 0, -0.01, 0, 0); o.pon(u + 0.03, m(0.2), 0.002, -0.02, 0.004, 0.02, 0, 0.01); o.pon(u + 0.19, CERO, 0.003, -0.011, 0.008, -0.022, 0, 0.03); o.pon(u + 0.4, CERO, 0, 0.002, -0.001, 0.005, 0, -0.005); o.pon(u + 0.6, CERO); return cierra(o, u + 0.6); }
function cierra(o, dur) { o.mano({ t: dur, en: 'apoyo' }); o.cam.push([dur, 0, 0, 0]); const { arma, cargador, izq, cam, ev, curva, abre } = o; return { dur: +dur.toFixed(3), ...(curva ? { curva } : {}), abre, ...(o.pulsa ? { pulsa: o.pulsa } : {}), arma, cargador, ...(o.corre ? { corre: o.corre } : {}), ...(o.traba ? { traba: o.traba } : {}), ...(o.muestra ? { muestra: o.muestra, espera: o.espera, dentro: o.dentro } : {}), izq: izq.map((k) => ({ ...k, t: +k.t.toFixed(3) })), cam, ev: ev.sort((a, b) => a.t - b.t).map((e) => ({ ...e, t: +e.t.toFixed(3) })) }; }
const camara = (o, ...l) => o.cam.push(...l), bolsa = (t) => [{ t, ...suelta('ojo', [-0.2, -0.37, -0.33], [0.3, 0, -0.95], [0.8, 0.35, 0.3], 'media') }, { t: t + 0.17, ...suelta('ojo', [-0.175, -0.42, -0.24], [0.4, 0.15, -0.9], [0.8, 0.35, 0.3], 'media') }];

const PF = [-0.018, 0.052, -0.078, 0.47, 0.33, -0.64], RECTO = { lado: -0.03, frente: 0.1, cabeceo: 0.32, giro: 0, alabeo: 0.1 }, GANCHO = { lado: -0.03, frente: 0.1, cabeceo: -0.1, giro: 0, alabeo: 0.1 };
const MAG = { m4a4: { corto: 0.03, lejos: 0.52, boca: 0.09, casi: 0.02 }, ak74: { corto: 0.055, lejos: 0.58, boca: 0.085, casi: 0.046 }, mp5: { corto: 0.075, lejos: 0.5, boca: 0.095, casi: 0.02 }, pistola: { corto: 0.04, lejos: 0.42, boca: 0.128, casi: 0.028 } };
/** Recarga con bala en la recámara: solo se cambia el cargador. */
function tactica(id, P, W, curva, { suelta = 0.18, coge = 0.48, v = 1, pulsa = null } = {}) { const o = obra(P, W, curva), M = MAG[id]; if (pulsa) o.pulsa = coge + 0.04; levanta(o, suelta, true); const t = saca(o, coge, { ...M, v }), S = mete(o, t, M); camara(o, [coge, -0.012, 0.004, 0.012], [S - 0.3, -0.016, 0.004, -0.008], [S + 0.05, -0.005, 0.002, -0.013]); return vuelve(o, S + 0.07, S + 0.47); }
/** M4 sin balas: el cargador vacío cae solo, y al final se le da una palmada al retén. */
function m4vacia() {
  const o = obra(PF, 1, RECTO), M = MAG.m4a4; o.pulsa = 0.27; levanta(o, 0.19); o.son({ t: 0.27, s: 'reten', v: 1, f: 'tira', g: [0.25, -0.2, 0.05, 0] }, { t: 0.69, s: 'bolsa', v: 0.9, f: 'coge' }); o.mano(...bolsa(0.42), { t: 0.82, en: 'cargador' }); o.cargador.push([0.76, M.lejos]);
  const S = mete(o, 0.86, M), R = S + 0.4; o.mano({ t: R, en: 'reten' }, { t: R + 0.05, en: 'reten' }); o.va(R - 0.07, -0.004, -0.004, 0.002, -0.05, -0.02, 0.05); o.va(R + 0.08, 0.016, 0.006, -0.004, 0.0, -0.1, 0.17); o.va(R + 0.21, 0.004, -0.003, 0.002, -0.08, -0.05, 0.16);
  o.son({ t: R, s: 'palmada', v: 0.8, g: [-0.1, 0.6, 0, 0], c: [-0.08, 0.2] }, { t: R + 0.02, s: 'cerrojo', v: 1, f: 'cierra', g: [-0.4, 0.15, 0, -0.5] }); camara(o, [0.4, -0.012, 0.004, 0.014], [S - 0.3, -0.016, 0.004, -0.01], [S + 0.05, -0.006, 0.002, -0.014], [R + 0.08, -0.008, -0.004, 0.006]); return vuelve(o, R + 0.05, R + 0.42, PF.map((x, i) => x * (i > 3 ? 0.75 : 1)));
}
/** AK sin balas: después del cargador, se ladea a la derecha y se monta pasando la mano por encima. Al tirar, el arma se viene hacia atrás; al soltar, salta hacia delante. */
function akvacia() {
  const o = obra(PF, 1, GANCHO), M = MAG.ak74, C = [-0.02, -0.022, -0.06, 0.2, 0.14, 0.3]; levanta(o, 0.18, true); const S = mete(o, saca(o, 0.48, M), M), A = S + 0.5; o.mano({ t: S + 0.24, ...ALTO() }, { t: A - 0.07, en: 'corredera', d: [-0.012, 0.04, -0.012] }, { t: A, en: 'corredera' }, { t: A + 0.17, en: 'corredera' }, { t: A + 0.23, en: 'atras' }, { t: A + 0.45, ...BAJA() });
  o.corre = [[A + 0.03, 0], [A + 0.17, 1], [A + 0.2, 1], [A + 0.24, 0]]; o.pon(A - 0.17, C.map((x, i) => x * 0.35 + PF[i] * 0.45), 0, -0.004, 0, 0, 0, 0); o.pon(A + 0.02, C, 0, 0.004, -0.014, 0.03, 0, -0.03); o.pon(A + 0.18, C, 0.006, -0.012, 0.042, -0.1, -0.02, 0.05); o.pon(A + 0.29, C, 0, 0.004, -0.02, 0.05, 0, -0.06); o.pon(A + 0.43, C.map((x) => x * 0.8), 0, -0.004, 0.004, -0.01, 0, 0);
  o.son({ t: A, s: 'agarra', v: 0.6, g: [0.1, 0, 0, 0] }, { t: A + 0.04, s: 'tira', v: 1, g: [0.1, -0.1, 0, 0.25] }, { t: A + 0.23, s: 'cerrojo', v: 1, f: 'cierra', g: [-0.3, 0.2, 0, -0.45], c: [0.12, -0.16] }); camara(o, [0.43, -0.012, 0.004, 0.014], [S - 0.3, -0.016, 0.004, -0.01], [S + 0.05, -0.006, 0.002, -0.014], [A + 0.18, -0.01, -0.002, 0.016]); return vuelve(o, A + 0.45, A + 0.7, C);
}
/** MP5 sin balas: la palanca atrás y a su muesca, el cargador, y una palmada desde arriba que la suelta. */
function mp5vacia() {
  const o = obra(PF, 0.9, RECTO), M = MAG.mp5, A = 0.42, C = [-0.01, 0.024, -0.032, 0.24, 0.21, -0.26]; o.pon(0.1, CERO, 0, -0.013, 0.012, -0.05, 0, 0.025); o.pon(0.22, C.map((x) => x * 0.35), 0, 0.02, -0.004, 0.02, 0, 0.02); o.pon(A - 0.04, C, 0.003, -0.02, 0.004, -0.05, 0, 0.06); o.pon(A + 0.04, C, 0, 0.003, -0.012, 0.03, 0, -0.03); o.pon(A + 0.21, C, 0.003, -0.012, 0.036, -0.07, -0.14, 0.05); o.pon(A + 0.33, C, -0.002, 0.012, 0.006, 0.05, -0.2, -0.04);
  o.mano({ t: 0.1, en: 'apoyo' }, { t: A, en: 'corredera' }, { t: A + 0.32, en: 'corredera' }, { t: A + 0.47, ...CRUZA() }, { t: A + 0.6, en: 'cargador', d: [-0.062, -0.012, 0] }); o.corre = [[A + 0.05, 0], [A + 0.21, 1], [0, 1], [0, 0]]; o.traba = [[A + 0.21, 0], [A + 0.3, 1], [0, 1], [0, 0]];
  o.son({ t: A, s: 'agarra', v: 0.5 }, { t: A + 0.06, s: 'tira', v: 1, g: [0.1, -0.1, 0, 0.25] }, { t: A + 0.29, s: 'roza', v: 0.9, g: [-0.1, 0.2, 0, 0] }); const G = A + 0.66; const S = mete(o, saca(o, G, { ...M, v: 0.95 }), M), H = S + 0.42, B = [-0.004, 0.004, -0.105, 0.26, 0.2, -0.22];
  o.mano({ t: H - 0.07, en: 'reten', d: [-0.035, 0.062, 0.005] }, { t: H, en: 'reten' }, { t: H + 0.09, en: 'reten', d: [-0.075, -0.05, 0.03] }, { t: H + 0.25, ...BAJA(), p: [-0.208, 0.02, -0.134] }); o.corre[2][0] = H; o.corre[3][0] = H + 0.05; o.traba[2][0] = H - 0.01; o.traba[3][0] = H + 0.02;
  o.pon(H - 0.13, B.map((x, i) => x * 0.8 + PF[i] * 0.2), 0, 0.004, 0, 0.02, 0, 0); o.pon(H - 0.01, B, 0, 0.007, 0, 0.03, 0, -0.02); o.pon(H + 0.09, B, 0.004, -0.03, -0.012, -0.07, -0.02, 0.07); o.pon(H + 0.22, B, 0, 0.004, 0.003, 0.02, 0, -0.02);
  o.son({ t: H, s: 'palmada', v: 0.9, g: [-0.3, 0.3, -0.1, 0], c: [-0.12, 0.2] }, { t: H + 0.03, s: 'cerrojo', v: 1, f: 'cierra', g: [-0.3, 0.1, 0, -0.45] }); camara(o, [0.5, -0.008, 0.004, 0.012], [G, -0.014, 0.004, 0.006], [S - 0.3, -0.016, 0.004, -0.01], [S + 0.05, -0.006, 0.002, -0.014], [H + 0.09, -0.014, 0, 0.004]); return vuelve(o, H + 0.25, H + 0.52, B);
}
const PP = [0.004, 0.066, 0.055, 0.45, 0.36, -0.54], /* con más giro, la muñeca izquierda no llega al cargador */ CP = { lado: -0.02, frente: 0.05, cabeceo: 0.3, giro: 0, alabeo: 0.12 };
/** Pistola sin balas: cae el cargador, entra el nuevo y se tira de la corredera por encima. Las dos manos tiran en contra: la derecha empuja hacia delante. */
function pistolaVacia() {
  const o = obra(PP, 0.75, CP), M = MAG.pistola; o.pulsa = 0.2; levanta(o, 0.09); o.son({ t: 0.2, s: 'reten', v: 0.95, f: 'tira', g: [0.2, -0.2, 0.04, 0] }, { t: 0.55, s: 'bolsa', v: 0.85, f: 'coge' }); o.mano(...bolsa(0.34), { t: 0.66, en: 'cargador' }); o.cargador.push([0.64, M.lejos]);
  const S = mete(o, 0.7, M), A = S + 0.44, C = [0.016, 0.002, -0.095, 0.07, 0.24, 0.02]; o.mano({ t: S + 0.22, ...LADO() }, { t: A - 0.07, en: 'corredera', d: [-0.022, 0.032, 0.004] }, { t: A, en: 'corredera' }, { t: A + 0.05, en: 'corredera' }, { t: A + 0.16, en: 'atras' }, { t: A + 0.34, ...LADO() });
  o.pon(A - 0.15, C.map((x, i) => x * 0.55 + PP[i] * 0.45), 0, 0, 0, 0, 0, 0); o.pon(A + 0.02, C, 0, -0.004, 0.012, -0.01, 0, 0.02); o.pon(A + 0.14, C, 0, 0.004, -0.026, 0.02, 0.02, -0.03); o.pon(A + 0.24, C, 0, -0.004, -0.004, -0.07, -0.02, 0.03); o.pon(A + 0.36, C.map((x) => x * 0.75), 0, 0.003, 0, 0.015, 0, 0);
  o.son({ t: A, s: 'agarra', v: 0.6 }, { t: A + 0.16, s: 'corredera', v: 1, f: 'cierra', g: [-0.3, -0.2, 0, -0.45], c: [0.1, -0.13] }); camara(o, [0.4, -0.01, 0.004, 0.012], [S - 0.25, -0.014, 0.004, -0.008], [S + 0.05, -0.004, 0.002, -0.012], [A + 0.15, 0.003, 0, 0.01]); return vuelve(o, A + 0.34, A + 0.56, C);
}
/** Inspección. Primero, cuántas balas quedan: el cargador sale entero, se lleva delante de la cara con la boca hacia los ojos y vuelve a su sitio. Después, un lado del arma y el otro.
 *  C = pose con el brocal a mano; A y B = lado izquierdo y derecho; `muestra` = dónde se mira el cargador; `luego` = la izquierda mientras se enseñan los lados. */
function mirar(id, W, A, B, C, { curva, muestra: q, luego = null }) {
  const o = obra(C, W, curva), M = MAG[id], F = M.boca + 0.1, G = 0.49, V0 = G + 0.86, V1 = V0 + 1.05, D = [0.05, -0.05, 0.012, -0.1, -0.12, 0.16];
  o.pon(0.1, CERO, 0, -0.013, 0.012, -0.05, 0, 0.025); o.pon(0.24, C.map((x) => x * 0.45), 0, 0.016, -0.004, 0.02, 0, 0.02); o.va(G - 0.03, 0.004, -0.018, 0.004, -0.04, -0.02, 0.05); o.mano({ t: 0.16, en: 'apoyo' }, { t: G, en: 'cargador' });
  o.son({ t: G - 0.01, s: 'agarra', v: 0.5, g: [0.12, -0.12, 0.04, 0] }, { t: G + 0.07, s: 'reten', v: 0.75, f: 'saca', c: [0.05, 0] }, { t: V0 - 0.02, f: 'dice' }); if (id === 'm4a4' || id === 'pistola') o.pulsa = G + 0.06;
  o.cargador.push([G + 0.07, 0], [G + 0.18, M.corto], [G + 0.4, F], [V1 + 0.44, F]); o.va(G + 0.17, 0.004, -0.03, 0.01, -0.075, -0.01, 0.08); o.va(G + 0.36, 0.006, 0.004, 0, 0.02, 0, 0); // el tirón se nota en el arma, que rebota al soltarse
  o.muestra = { k: [[G + 0.36, 0], [V0, 1], [V1, 1], [V1 + 0.4, 0]], ...q }; o.espera = [V0, V1]; o.va(V0, ...D); o.va((V0 + V1) / 2, ...D.map((x, k) => x + [0.001, -0.004, 0, 0.006, 0, -0.01][k])); o.va(V1, ...D); // mientras, el arma se aparta y se queda sujeta con la derecha
  const S = mete(o, V1 + 0.44, { ...M, lejos: F, roza: 0.6, g: [0.6, 0.2, 0.16, 0] }), e = o.ev.find((x) => x.f === 'encaja'); e.f = 'vuelve'; e.v = 0.85; o.dentro = S + 0.05;
  const H = S + 0.46, a = H + 0.2, b = a + 1.05; if (luego) o.mano({ t: H - 0.02, ...luego() }, { t: b + 0.62, ...luego() }); else o.mano({ t: H, en: 'apoyo' }); o.son({ t: H, s: 'agarra', v: 0.6 }, { t: b - 0.46, s: 'ropa', v: 0.6 }, { t: b + 0.62, s: 'ropa', v: 0.5 });
  o.pon(a, A, 0, 0.006, 0, 0.02, 0.03, -0.045); o.pon(a + 0.2, A, 0, -0.003, 0, -0.01, -0.01, 0.015); o.pon(b - 0.5, A, 0.003, -0.01, 0.003, 0.004, 0.02, -0.04); o.pon(b, B, -0.004, 0.008, 0, 0.02, -0.03, 0.07); o.pon(b + 0.2, B, 0, -0.004, 0, -0.012, 0.012, -0.02); o.pon(b + 0.62, B, 0.002, -0.008, 0.002, -0.02, 0.03, -0.045);
  camara(o, [G, -0.012, 0.004, 0.012], [V0, -0.012, 0.018, -0.008], [V1, -0.012, 0.018, -0.006], [S, -0.008, 0.003, -0.012], [a + 0.1, -0.007, 0.006, -0.012], [b, -0.012, -0.006, 0.02], [b + 0.6, -0.012, -0.006, 0.016]); return vuelve(o, b + 0.66, b + 1.05, B);
}
const LARGO = [[-0.002, 0.068, -0.064, 0.29, 0.48, -0.53], [-0.12, 0.058, -0.06, 0.29, -0.38, 0.33], [0.003, 0.075, -0.072, 0.4, 0.44, -0.6]], CARA = { p: [-0.056, -0.02, -0.3], r: [1.1, 0.3, 0.02] };
export const GESTOS = {
  'm4a4-vacia': m4vacia(), 'm4a4-tactica': tactica('m4a4', PF, 1, RECTO, { v: 0.95, pulsa: true }), 'ak74-vacia': akvacia(), 'ak74-tactica': tactica('ak74', PF, 1, GANCHO), 'mp5-vacia': mp5vacia(), 'mp5-tactica': tactica('mp5', PF, 0.9, RECTO, { v: 0.95 }),
  'pistola-vacia': pistolaVacia(), 'pistola-tactica': tactica('pistola', PP, 0.75, CP, { suelta: 0.09, coge: 0.37, v: 0.85, pulsa: true }),
  ...Object.fromEntries([['m4a4', RECTO], ['ak74', GANCHO], ['mp5', RECTO]].map(([id, curva]) => [id + '-mirar', mirar(id, 1, ...LARGO, { curva, muestra: id === 'ak74' ? { ...CARA, p: [-0.056, 0.005, -0.3] } : CARA })])),
  'pistola-mirar': mirar('pistola', 0.75, [-0.01, 0.085, 0.052, 0.23, 0.68, -0.32], [-0.049, 0.087, 0.029, 0.52, 0.3, 1.08], PP, { curva: CP, muestra: CARA, luego: CINTURA }),
  'mr133-mirar': { dur: 4.7, corre: [[0.78, 0], [1.02, 0.42], [1.78, 0.42], [1.98, 0]], // no tiene cargador: lo primero es abrir la bomba lo justo para ver el cartucho de la recámara, y cerrarla. Después, los dos lados
    arma: [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.002, -0.017, 0.012, 0.035, 0.02, -0.04], [0.5, -0.062, 0.058, -0.09, 0.27, -0.03, 0.62], [0.72, -0.059, 0.046, -0.098, 0.235, 0.02, 0.54], [1.0, -0.06, 0.034, -0.066, 0.2, 0.01, 0.6], [1.14, -0.06, 0.044, -0.076, 0.24, 0.01, 0.57], [1.76, -0.06, 0.038, -0.074, 0.23, 0.015, 0.57], [1.94, -0.056, 0.054, -0.118, 0.29, 0, 0.52], [2.1, -0.052, 0.04, -0.092, 0.22, 0.02, 0.5], [2.4, -0.05, 0.046, -0.09, 0.24, 0.0, 0.54], [2.94, 0, 0.074, -0.066, 0.3, 0.52, -0.58], [3.16, -0.002, 0.065, -0.064, 0.265, 0.5, -0.52], [3.66, 0.001, 0.058, -0.061, 0.28, 0.49, -0.54], [4.14, 0.003, -0.012, 0.009, -0.024, 0, 0.035], [4.4, -0.001, 0.003, -0.002, 0.007, 0, -0.006], [4.7, 0, 0, 0, 0, 0, 0]],
    izq: [{ t: 0, en: 'apoyo' }, { t: 4.7, en: 'apoyo' }],
    cam: [[0, 0, 0, 0], [0.55, -0.012, -0.006, 0.018], [1.8, -0.014, -0.008, 0.018], [2.95, -0.006, 0.006, -0.012], [3.6, -0.006, 0.006, -0.012], [4.7, 0, 0, 0]],
    ev: [{ t: 0.04, s: 'ropa', v: 0.7 }, { t: 0.79, s: 'bombaA', v: 0.6, g: [0.2, -0.2, 0, 0.4] }, { t: 1.12, f: 'dice' }, { t: 1.82, s: 'bombaC', v: 0.8, g: [-0.3, 0.2, 0, -0.5] }, { t: 2.45, s: 'ropa', v: 0.6 }] },
};
/** La escopeta se carga por el tubo, de cartucho en cartucho. El ritmo y las fuerzas salen de medir la recarga de un animador (pruebas/estudio.js):
 *  el arma se levanta con las dos manos y cae un poco al soltarla; la mano llega deprisa, tantea la ventana, coge impulso y empuja; el empujón levanta el arma, que luego se vence hasta el siguiente. */
const T0 = 0.6, TC = 0.94, PUSH = 0.6; // cartucho en la mano · un cartucho entero · cuándo termina de entrar
/** Cómo se ladea la escopeta para enseñar la ventana de carga: [x, y, z, cabeceo, giro, alabeo]. */
export const LADEO = [-0.02, 0.03, -0.05, 0.26, 0.44, -1.12];
export const tuboCorta = (n, t) => Math.min(n, Math.max(1, Math.ceil((t - T0 - 0.12) / TC)));
const V0 = [[0.35, 0.1, -0.93], [0.8, 0.35, 0.3]], V1 = [[0.14, 0.38, -0.91], [0.9, 0.08, 0.06]], V2 = [[-0.04, 0.55, -0.83], [0.93, -0.12, -0.18]], ojo = (t, x, y, z, dedos, [f, n] = V0) => ({ t, ...suelta('ojo', [x, y, z], f, n, dedos) });
export function tubo(n, vacia) {
  const P = LADEO, mas = (...d) => P.map((x, i) => x + (d[i] || 0)), arma = [[0, 0, 0, 0, 0, 0, 0], [0.1, 0, -0.012, 0.012, -0.05, 0, 0.01], [0.23, 0.002, 0.03, -0.016, 0.03, 0, 0.02], [0.34, -0.004, 0.022, -0.02, 0.2, 0.02, -0.32], [0.5, ...mas(0.004, -0.036, 0.004, 0.06, 0.03, 0.1)], [T0 + 0.06, ...mas(0, 0.008, 0, -0.035, 0, -0.03)]];
  const cargador = [[T0, 0.3]], cam = [[0, 0, 0, 0], [0.12, 0.004, 0, 0.002], [0.5, -0.016, 0.004, 0.012], [T0 + 0.1, -0.012, 0.004, 0.014]], izq = [{ t: 0, en: 'apoyo' }, { t: 0.23, en: 'apoyo' }, ojo(0.41, -0.15, -0.17, -0.41, 'abierta'), ojo(0.51, -0.215, -0.23, -0.24, 'media'), ojo(T0, -0.238, -0.296, -0.168, 'pinza')], ev = [{ t: 0.03, s: 'ropa', v: 0.8 }];
  let e = 0; for (let i = 0; i < n; i++) {
    const k = T0 + i * TC, q = i % 2 ? 1 : -1, r = (x) => x * (1 + 0.18 * q), ult = i === n - 1; e = k + PUSH; // ninguno sale clavado al anterior
    if (i) { arma.push([k, ...mas(0.001, 0.006, 0.002, -0.03, 0.02, 0.06)]); cargador.push([k - 0.001, 0], [k, 0.3]); }
    arma.push([k + 0.3, ...mas(0, -0.003, 0, 0.0, 0, -0.03)], [k + 0.45, ...mas(-0.002, -0.006, 0.002, 0.008, 0, -0.045)], [k + 0.53, ...mas(-0.008, -0.004, -0.004, 0.01, -0.01, -0.05)], [k + PUSH + 0.03, ...mas(-0.022, r(0.026), -0.012, r(-0.075), -0.04, r(0.14))]);
    if (!ult) arma.push([k + 0.76, ...mas(-0.004, 0.002, -0.008, -0.04, 0.02, 0.09)]);
    cargador.push([k + 0.1, 0.3], [k + 0.27, 0.112], [k + 0.4, 0.103], [k + 0.47, 0.094], [k + PUSH, 0]);
    izq.push(ojo(k + 0.08, -0.2, -0.265, -0.235, 'pinza', V1), ojo(k + 0.17, -0.125, -0.195, -0.33, 'pinza', V2), { t: k + 0.27, en: 'cargador' }, { t: k + PUSH + 0.03, en: 'cargador' });
    if (!ult) izq.push(ojo(k + 0.77, -0.165, -0.16, -0.355, 'abierta', V1), ojo(k + 0.86, -0.222, -0.235, -0.24, 'media'), ojo(k + TC, -0.238, -0.296, -0.168, 'pinza'));
    ev.push({ t: k + 0.002, s: i % 3 ? null : 'bolsa', v: 0.6, f: 'coge' }, { t: k + 0.29, s: 'roza', v: 0.4, g: [0.12, 0.08, 0.02, 0] }, { t: k + PUSH - 0.05, s: 'cartucho', v: 0.9, c: [0.12, 0.05] }, { t: k + PUSH + 0.015, f: 'mete' });
  }
  const u = e + 0.4; izq.push(ojo(e + 0.18, -0.165, -0.165, -0.45, 'abierta'), { t: u, en: 'apoyo' }); // vuelve al guardamanos por delante y el arma se endereza cuando ya la tiene
  arma.push([e + 0.16, ...mas(-0.012, -0.004, -0.014, -0.05, -0.03, 0.4)], [e + 0.29, 0.002, -0.012, -0.018, 0.13, 0.17, -0.42], [u + 0.06, 0.004, -0.014, -0.006, 0.05, 0.01, -0.12]); cam.push([e - 0.1, -0.014, 0.004, -0.012], [u, -0.004, 0, -0.008]);
  ev.push({ t: u - 0.02, s: 'agarra', v: 0.7, g: [0.25, -0.15, 0.06, 0] }); let f = u + 0.06, corre = null;
  if (vacia) { const b = u + 0.2; corre = [[b, 0], [b + 0.1, 1], [b + 0.14, 1], [b + 0.25, 0]]; f = b + 0.25; ev.push({ t: b + 0.01, s: 'bombaA', v: 1, g: [0.3, -0.2, 0, 0.5], c: [0.08, 0.05] }, { t: b + 0.15, s: 'bombaC', v: 1 }, { t: b + 0.25, f: 'cierra', g: [-0.4, 0.2, 0, -0.7], c: [0.1, -0.08] });
    arma.push([b, 0.002, -0.008, -0.012, 0.0, 0, 0.02], [b + 0.11, 0.006, -0.024, 0.026, 0.09, 0.02, 0.12], [b + 0.25, 0.008, -0.02, -0.01, 0.035, 0.01, 0.07]); }
  const dur = f + 0.62; arma.push([f + 0.16, 0.012, -0.013, 0.012, -0.01, 0, 0.04], [f + 0.36, 0.004, 0.003, 0.002, -0.012, 0, -0.008], [dur, 0, 0, 0, 0, 0, 0]); izq.push({ t: dur, en: 'apoyo' }); cam.push([dur, 0, 0, 0]); return { dur, arma, cargador, izq, cam, ev, abre: 15, nariz: { ang: 0.2, centro: [-0.007, -0.19], de: [0.082, 0.112] }, ...(corre ? { corre } : {}) };
}
/** Lo que haya guardado el editor encima de lo de serie. */
export const TUYOS = {};
export async function cargarGestos() { try { for (const n of await (await fetch('public/anim/gestos/lista.json')).json()) TUYOS[n] = await (await fetch(`public/anim/gestos/${n}.json`)).json(); } catch { /* sin retoques: vale lo de serie */ } }
export const gesto = (n) => TUYOS[n] ?? GESTOS[n];
