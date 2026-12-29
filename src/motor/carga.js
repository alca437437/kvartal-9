// Meter balas en un cargador, una a una. La izquierda lo lleva cogido como en la recarga (la misma postura de posturas.js) con los labios hacia los ojos;
// la derecha lleva un puñado en la palma, saca una bala entre el pulgar y el índice, la apoya en los labios y la hunde con la yema del pulgar.
// Cómo se hace de verdad: el pulgar aprieta hacia abajo; en un fusil la bala entra a plomo, y en una pistola entra por delante de los labios y se corre hacia atrás.
import * as THREE from 'three';
import { mano } from '../manos.js';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, UNO = new V(1, 1, 1), r4 = (a) => a.map((x) => +x.toFixed(4)), de = (M) => { const p = new V(), q = new Q(); M.decompose(p, q, new V()); return { p: r4(p.toArray()), q: r4(q.toArray()) }; };
/** De qué arma es cada cargador; `asiento` = dónde queda la bala de arriba (marco del arma), `r` y `l` = radio y media longitud, `corre` = lo que se desliza hacia atrás, `ritmo` = segundos por bala; `index` y `middle` = cómo abrazan por fuera el canto delantero mientras el pulgar aprieta (calibrados con motor/esqueleto.js contra el cargador macizo). */
export const CARGADORES = {
  cargador: { arma: 'polimero', asiento: [0, 0.0395, 0.0035], r: 0.0052, l: 0.0149, corre: 0.013, ritmo: 0.52, index: [0.33, 0.02, 0.4, 0.3], middle: [0.33, 0, 0.45, 0.27] },
  cargadorS: { arma: 'servicio', asiento: [0, 0.0505, 0.001], r: 0.0049, l: 0.0147, corre: 0.013, ritmo: 0.52, index: [0.3, 0.02, 0.4, 0.28], middle: [0.34, 0, 0.45, 0.3] },
  cargadorM4: { arma: 'm4a4', asiento: [-0.002, 0.0075, -0.049], r: 0.0047, l: 0.026, corre: 0, ritmo: 0.46, index: [0.13, 0.02, 0.25, 0.14], middle: [0.13, 0, 0.2, 0.55] },
  cargadorAK: { arma: 'ak74', asiento: [0.0028, 0.0135, -0.063], r: 0.0051, l: 0.0285, corre: 0.004, ritmo: 0.48, index: [0.1, 0.02, 0.18, 0.1], middle: [0.09, 0, 0.15, 0.55] },
  cargadorMP5: { arma: 'mp5', asiento: [0.0028, 0.0172, -0.069], r: 0.0049, l: 0.0132, corre: 0, ritmo: 0.48, index: [0.29, 0.02, 0.35, 0.28], middle: [0.25, 0, 0.35, 0.21] },
};
export const PUNADO = 6; // balas que se sacan del bolsillo de una vez
const AZAR = [0, 0.035, -0.02, 0.015, -0.03, 0.025, -0.01]; // ninguna bala entra igual que la anterior
// la derecha: el pulgar por encima, estirado; el índice y el corazón bajan por el costado del cargador, y los otros dos guardan el puñado
const PULGAR = { palma: -0.2, thumb: [-0.19, -0.4, 0.12, 0.2] }, PUNO = { ring: [1.1, 0, 1.3, 0.8], pinky: [1.2, 0, 1.35, 0.8] };
const PELLIZCA = { ...PULGAR, ...PUNO, index: [0.5, 0, 0.65, 0.33] };
export const YEMA_D = [0.0357, 0.0742, -0.069]; // donde toca la yema con ese pulgar, en el marco de la mano derecha
/** El gesto de meter `n` balas. P = POSTURAS del arma. Devuelve además `tiempos` (cuándo entra cada una). */
export function gestoCarga(id, P, n) {
  const c = CARGADORES[id], APRIETA = { ...PULGAR, ...PUNO, index: c.index, middle: c.middle }, COGE = { ...PELLIZCA, middle: c.middle }, larga = !!P.cargador && !/^(polimero|servicio)$/.test(c.arma), T = larga ? P.cargador : P.base, agarre = new M4().compose(new V(...T.p), new Q(...T.q), UNO), A = new V(...c.asiento);
  const giro = new Q().setFromEuler(new THREE.Euler(0.62, 0.5, 0.1, 'YXZ')), magEn = (x, y, z, g = 0) => { const q = giro.clone().multiply(new Q().setFromAxisAngle(new V(1, 0, 0), g)); return new M4().compose(new V(x, y, z).sub(A.clone().applyQuaternion(q)), q, UNO); };
  const SITIO = [-0.012, -0.078, -0.33], izq = (t, x = 0, y = 0, z = 0, g = 0) => ({ t, ...de(magEn(SITIO[0] + x, SITIO[1] + y, SITIO[2] + z, g).multiply(agarre)), dedos: T.d });
  const eje = (v) => new V(...v).applyQuaternion(giro), F = eje([-0.12, -0.3, -1]), N = eje([-0.94, -0.1, 0.12]), qD = new Q().setFromRotationMatrix(mano('d', [0, 0, 0], F.toArray(), N.toArray())), iD = qD.clone().invert();
  // la bala en la mano: pegada a la yema, con la dirección que lleva en el cargador
  const qB = iD.clone().multiply(giro), enYema = new V(...YEMA_D).add(new V(0, -c.r, -c.l * 0.35).applyQuaternion(qB)), B = (t, k = {}) => ({ t, en: 'd', p: r4(enYema.toArray()), q: r4(qB.toArray()), ...k }), HONDA = { p: [0.006, 0.036, -0.074] };
  const dedo = (t, x, y, z, dedos = APRIETA) => ({ t, sobre: 'mag', punto: r4([A.x + x, A.y + c.r + y, A.z + c.l * 0.35 + z]), yema: YEMA_D, q: r4(qD.toArray()), dedos }), suelta = (t, p, f, m, dedos) => ({ t, p, q: r4(new Q().setFromRotationMatrix(mano('d', [0, 0, 0], f, m)).toArray()), dedos });
  const FD = (t) => suelta(t, [0.21, -0.5, -0.26], [-0.35, 0.5, -0.8], [-0.7, -0.3, 0], 'media'), FI = (t) => ({ t, p: [-0.21, -0.5, -0.24], q: r4(new Q().setFromRotationMatrix(mano('i', [0, 0, 0], [0.4, 0.5, -0.8], [0.6, -0.4, 0])).toArray()), dedos: T.d });
  const BOLSILLO = (t) => suelta(t, [0.17, -0.38, -0.22], [-0.3, -0.35, -0.85], [-0.75, -0.5, 0.1], COGE);
  const L = [FI(0), izq(0.42, 0, -0.006), izq(0.56)], ENTRA = (t) => dedo(t, 0.06, 0.055, -0.014, COGE), R = [FD(0), BOLSILLO(0.26), ENTRA(0.54)], bala = [B(0, { en: 'no' })], cede = [[0, 0, 0, 0]], cam = [[0, 0, 0, 0], [0.5, -0.03, 0.002, 0.004]], ev = [{ t: 0.03, s: 'ropa', v: 0.7 }, { t: 0.2, s: 'balas', v: 0.55 }], tiempos = [];
  let t = 0.56; for (let k = 0; k < n; k++) {
    const a = AZAR[k % AZAR.length], h = c.ritmo * (1 + a), nuevo = k % PUNADO === 0; if (k && nuevo) { R.push(dedo(t + 0.09, 0.045, 0.04, -0.012), BOLSILLO(t + 0.32), BOLSILLO(t + 0.4), ENTRA(t + 0.62)); L.push(izq(t + 0.3, 0.004, -0.008, 0, 0.06)); ev.push({ t: t + 0.32, s: 'balas', v: 0.5 }, { t: t + 0.1, s: 'ropa', v: 0.3 }); t += 0.64; }
    const E = t + h; // el instante en que pasa los labios
    if (!nuevo) R.push(dedo(t + h * 0.1, 0.016, 0.02, -0.01), dedo(t + h * 0.24, 0.028, 0.036 + a * 0.05, -0.012, COGE)); bala.push(B(nuevo ? t - 0.1 : t + h * 0.12, HONDA), B(nuevo ? t : t + h * 0.18, { suave: h * 0.22 }));
    R.push(dedo(t + h * 0.38, 0.012, 0.034 + a * 0.05, -0.01 - c.corre * 0.4), dedo(t + h * 0.5, 0.004, 0.024 + a * 0.05, -c.corre * 0.6), dedo(t + h * 0.74, 0, 0.0095, -c.corre), dedo(E, 0, 0.0008, -c.corre * 0.35), dedo(E + 0.05, 0, 0, 0)); bala.push(B(E + 0.05, { en: 'no' }));
    L.push(izq(t + h * 0.6, 0, 0, 0, a * 0.4)); cede.push([t + h * 0.7, 0, 0, 0], [E, 0, -0.0055, 0.001], [E + 0.1, 0, 0.001, 0]); cam.push([E, -0.034 - a * 0.05, a * 0.06, 0.004 + a * 0.1]); ev.push({ t: E - 0.01, s: 'bala', v: 0.75 + a * 3, g: [-0.05, a] }); tiempos.push(+(E + 0.05).toFixed(3)); t = E + 0.06;
  }
  // un golpe del canto contra la palma para que las balas se asienten atrás, y fuera
  const X = t; R.push(dedo(X + 0.12, 0.045, 0.04, -0.012), suelta(X + 0.32, [0.2, -0.3, -0.28], [-0.5, 0.1, -0.8], [-0.7, -0.5, 0], 'media'), FD(X + 0.55), FD(X + 0.75)); L.push(izq(X + 0.06), izq(X + 0.22, -0.004, 0.006, 0, -0.12), FI(X + 0.6), FI(X + 0.75)); cede.push([X + 0.2, 0, 0, 0]); cam.push([X + 0.3, -0.02, 0, 0], [X + 0.75, 0, 0, 0]); ev.push({ t: X + 0.14, s: 'ropa', v: 0.7 });
  return { dur: +(X + 0.75).toFixed(3), campo: 8, izq: L, der: R, cede, junta: [[0, 1]], cosas: { mag: { m: 'mag_' + c.arma, k: [{ t: 0, en: 'i', ...de(agarre.clone().invert()) }] }, bala: { m: 'bala_' + c.arma, k: bala } }, cam, ev, tiempos, fin: X };
}
