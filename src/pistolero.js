// La Glock de los soldados: el modelo, aligerado, y cómo la cogen. El agarre está pasado de las manos del jugador a las suyas con pruebas/pistolero.js: no lo cambies a mano.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { modelos } from './carga.js';

/** Muñecas respecto a la pistola y giro de cada falange respecto a la anterior. */
export const AGARRE = {"D":{"p":[0.0093,-0.0204,0.1509],"q":[0.5039,0.5991,-0.476,-0.4008]},"I":{"p":[-0.077,-0.048,0.0956],"q":[0.6388,-0.1626,0.3794,-0.6492]},"dedos":{"RightHandThumb1":[-0.0128,-0.4786,-0.4121,0.7752],"RightHandThumb2":[0.2319,0.0698,0.1637,0.9563],"RightHandThumb3":[0.1781,0.121,0.0107,0.9765],"RightHandIndex1":[0.0121,0.0199,-0.1182,0.9927],"RightHandIndex2":[0.1684,-0.0014,0.0567,0.9841],"RightHandIndex3":[0.0372,-0.0001,0.013,0.9992],"RightHandMiddle1":[-0.0259,-0.0145,-0.0137,0.9995],"RightHandMiddle2":[0.4392,0.0619,0.0383,0.8954],"RightHandMiddle3":[0.3481,-0.0003,0.0542,0.9359],"RightHandRing1":[0.2413,-0.0441,0.0642,0.9673],"RightHandRing2":[0.4135,0.1043,-0.0036,0.9045],"RightHandRing3":[0.33,0.0046,0.043,0.943],"RightHandPinky1":[0.2875,0.0206,0.0507,0.9562],"RightHandPinky2":[0.2838,0.0513,-0.0021,0.9575],"RightHandPinky3":[0.2347,0.0265,0.0236,0.9714],"LeftHandThumb1":[0.0498,0.2909,0.4783,0.8271],"LeftHandThumb2":[0.2212,0.0033,-0.3122,0.9239],"LeftHandThumb3":[0.1212,-0.0247,-0.0577,0.9906],"LeftHandIndex1":[0.1551,-0.0182,0.0443,0.9867],"LeftHandIndex2":[0.2226,-0.0008,-0.0491,0.9737],"LeftHandIndex3":[0.1901,0.0021,-0.0369,0.9811],"LeftHandMiddle1":[0.2555,-0.0096,0.0233,0.9665],"LeftHandMiddle2":[0.247,-0.0066,-0.0339,0.9684],"LeftHandMiddle3":[0.2078,-0.002,-0.0261,0.9778],"LeftHandRing1":[0.3818,-0.0137,0.0265,0.9238],"LeftHandRing2":[0.3635,-0.0251,-0.0252,0.9309],"LeftHandRing3":[0.2932,-0.0026,-0.0266,0.9557],"LeftHandPinky1":[0.3561,-0.0272,-0.0048,0.934],"LeftHandPinky2":[0.2836,-0.0329,0.0014,0.9584],"LeftHandPinky3":[0.2352,-0.0016,-0.0049,0.9719]}};

let piezas = null;
/** Tres piezas y una malla por material: hay muchos soldados y cada malla es una llamada de dibujo. */
function prepara() {
  const grupos = { armazon: ['armazon', 'gatillo', 'tripa', 'reten', 'canon'], corredera: ['corredera'], cargador: ['cargador'] }, mats = new Map(); piezas = {}; modelos.glock.scene.updateMatrixWorld(true);
  for (const [k, l] of Object.entries(grupos)) {
    const por = new Map(); for (const n of l) modelos.glock.scene.getObjectByName(n)?.traverse((o) => { if (!o.isMesh) return; const g = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) { const q = o.geometry.attributes[a], n = q.itemSize, l = new Float32Array(q.count * n); for (let i = 0; i < q.count; i++) for (let c = 0; c < n; c++) l[i * n + c] = q.getComponent(i, c); g.setAttribute(a, new THREE.BufferAttribute(l, n)); } g.setIndex(o.geometry.index); g.applyMatrix4(o.matrixWorld); if (!por.has(o.material)) por.set(o.material, []); por.get(o.material).push(g); });
    piezas[k] = [...por].map(([m, gs]) => { if (!mats.has(m)) { const c = m.clone(); c.envMapIntensity = 0.9; mats.set(m, c); } return [gs.length > 1 ? mergeGeometries(gs) : gs[0], mats.get(m)]; });
  }
}
export function pistola() {
  if (!piezas) prepara(); const r = { g: new THREE.Group() }; for (const k in piezas) { r[k] = new THREE.Group(); r.g.add(r[k]); for (const [g, m] of piezas[k]) { const o = new THREE.Mesh(g, m); o.castShadow = k !== 'cargador'; o.receiveShadow = true; r[k].add(o); } } r.nuevo = r.cargador.clone(); r.nuevo.visible = false; r.g.add(r.nuevo); return r;
}
