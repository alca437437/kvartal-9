// Curarse en primera persona. Los gestos están en motor/curaciones.js (o en lo que guarde el editor); aquí se ponen en marcha:
// las manos siguen sus claves, cada cosa va pegada a la mano que la lleva, la tela es tela y lo que se suelta se cae.
import * as THREE from 'three';
import { pista, suave } from './animaciones.js';
import { modelos } from './carga.js';
import { CURACIONES, ROLLO_D, ENTRA } from './motor/curaciones.js';
import { mano as enMundo } from './manos.js';
import { HOMBRO } from './arma.js';
import { TUYOS } from './motor/gestos.js';
import { SUELTOS } from './motor/recarga.js';
import { DEDOS, cierra, esferas, espejo } from './motor/esqueleto.js';
import { opone } from './motor/pulgar.js';
import { Cinta } from './motor/cinta.js';
import * as B from './motor/botica.js';
import * as S from './sonido.js';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, PI = Math.PI, sm = THREE.MathUtils.smoothstep, lim = THREE.MathUtils.clamp, UNO = new V(1, 1, 1);
export const curacion = (n) => TUYOS[n] ?? CURACIONES[n];
/** Más posturas de mano, además de las de recarga.js. */
export const POSTURA = { ...SUELTOS,
  pinza: { thumb: [0.3, 0.12, 0.35, 0.25], index: [0.72, 0, 0.75, 0.4], middle: [0.85, 0, 0.9, 0.5], ring: [1.05, 0, 1.15, 0.7], pinky: [1.15, 0, 1.25, 0.75] },
  pellizco: { palma: -0.205, thumb: [-0.188, -0.4, 0.2, 0.38], index: [0.62, 0, 0.85, 0.45], middle: [0.95, 0, 1.2, 0.7], ring: [1.1, 0, 1.3, 0.8], pinky: [1.2, 0, 1.35, 0.8] }, // un borde fino entre la yema del pulgar y el lado del índice
  cuenco: { thumb: [0.1, 0.15, 0.2, 0.15], index: [0.3, -0.03, 0.42, 0.3], middle: [0.36, 0, 0.46, 0.32], ring: [0.42, 0.03, 0.5, 0.34], pinky: [0.5, 0.06, 0.52, 0.36] },
  palma: { thumb: [-0.12, 0.22, 0, 0.05], index: [-0.05, -0.03, 0.12, 0.08], middle: [0, 0, 0.14, 0.08], ring: [0.03, 0.03, 0.16, 0.1], pinky: [0.06, 0.07, 0.18, 0.12] }, // plana, para apretar o alisar
  cogida: { thumb: [0.05, 0.2, 0.15, 0.2], index: [0.35, 0, 0.6, 0.35], middle: [0.42, 0, 0.66, 0.38], ring: [0.5, 0, 0.7, 0.4], pinky: [0.55, 0, 0.72, 0.42] } }; // a medio cerrar, a punto de coger algo

/** Formas sencillas para cerrar los dedos: distancia a la superficie en el marco de la cosa. */
const FORMA = {
  caja: (a, b, c, x0 = 0, y0 = 0, z0 = 0) => (x, y, z) => { const p = Math.abs(x - x0) - a, q = Math.abs(y - y0) - b, r = Math.abs(z - z0) - c; return Math.hypot(Math.max(p, 0), Math.max(q, 0), Math.max(r, 0)) + Math.min(Math.max(p, q, r), 0); },
  cil: (eje, r, h, h0 = 0) => (x, y, z) => { const [l, a, b] = eje === 'x' ? [x, y, z] : eje === 'y' ? [y, x, z] : [z, x, y], p = Math.hypot(a, b) - r, q = Math.abs(l - h0) - h; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0); },
  canal: (r, g, h) => (x, y, z) => { const p = Math.abs(Math.hypot(x, y - r) - r) - g, a = y < r * 1.1 ? 0 : (y - r * 1.1), q = Math.abs(z) - h; return Math.hypot(Math.max(p, 0), Math.max(q, 0), a) + Math.min(Math.max(p, q), 0); },
};
const local = (k) => new M4().compose(new V(...(k.p ?? [0, 0, 0])), new Q(...(k.q ?? [0, 0, 0, 1])), UNO);

const VUELTAS = 4, zVenda = (x) => 0.024 - x * 0.0165, AF = 2.05; // AF = hacia dónde queda la férula en el antebrazo, vista desde el eje: arriba y hacia los ojos
/** Una mano que llega deprisa y se para no se clava: se pasa un centímetro, vuelve y se queda. Se añade solo donde hay viaje largo y luego reposo. */
const asienta = (l) => l.flatMap((k, i) => { const a = l[i - 1], b = l[i + 1]; if (!a || !b || k.sobre || a.sobre || b.sobre || b.t - k.t < 0.24) return [k]; const p = new V(...k.p), v = p.clone().sub(new V(...a.p)), d = v.length(); if (d < 0.08 || p.distanceTo(new V(...b.p)) > 0.03) return [k]; v.multiplyScalar(Math.min(0.014, d * 0.06) / d); return [{ ...k, p: p.clone().add(v).toArray() }, { ...k, t: k.t + 0.13, p: p.clone().addScaledVector(v, -0.3).toArray() }]; });
export class Curador {
  constructor(escena) {
    const G = (this.g = new THREE.Group()); escena.add(G); G.visible = false; this.m = {}; this.cenidos = [];
    const de = (n) => { let r = null; modelos[n].scene.traverse((o) => { if (o.isMesh) r ??= o.material; }); return r; }, gasa = de('med_gasa'); this.mat = {};
    const trama = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#e4dfd2'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 256; i += 4) { g.fillStyle = `rgba(105,94,74,${0.16 + Math.random() * 0.2})`; g.fillRect(i, 0, 1.4, 256); g.fillRect(0, i, 256, 1.4); g.fillStyle = `rgba(255,253,246,${0.2 + Math.random() * 0.3})`; g.fillRect(i + 2, 0, 1.3, 256); g.fillRect(0, i + 2, 256, 1.3); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })(), col = trama.clone(); col.colorSpace = THREE.SRGBColorSpace;
    Object.assign(gasa, { map: col, bumpMap: trama, bumpScale: 1.2, side: THREE.DoubleSide, roughness: 1 }); gasa.color.set(0xcfc8b8); this.mat.gasa = gasa; modelos.med_torniquete.scene.traverse((o) => { if (o.isMesh && o.material.name === 'correa') Object.assign(this.mat.correa = o.material, { bumpMap: trama, bumpScale: 1.5, side: THREE.DoubleSide }); }); modelos.med_ferula.scene.traverse((o) => { if (o.isMesh && /espuma/.test(o.material.name)) Object.assign(o.material, { bumpMap: trama, bumpScale: 0.5 }); });
    const mete = (o) => { o.traverse((q) => { q.frustumCulled = false; if (q.isMesh) q.castShadow = q.receiveShadow = true; }); const c = new THREE.Group(); c.matrixAutoUpdate = false; c.visible = false; c.add(o); G.add(c); return c; };
    for (const n of ['med_jeringa', 'med_bote', 'med_tapon']) this.m[n] = mete(modelos[n].scene.clone(true)); this.m.med_gasa = mete(B.rollo(gasa, 0.0208, 0.047)); const copia = (n) => modelos[n].scene.clone(true);
    { const x = B.sobre(modelos.med_sobre.scene); this.m.sobre = mete(x.cuerpo); this.m.tira = mete(x.tira); } this.m.bolsa = mete(B.estuche(modelos.med_bolsa.scene, { gasa: copia('med_gasa'), jeringa: copia('med_jeringa'), sobre: copia('med_sobre') }, trama)); this.m.ferula = mete(B.ferula(modelos.med_ferula.scene)); this.m.torni = mete(B.torniquete(modelos.med_torniquete.scene, this.mat.correa)); this.m.pastillas = mete(B.comprimidos()); this.m.med_sobre = this.m.sobre; this.m.med_bolsa = this.m.bolsa; this.m.med_ferula = this.m.ferula; this.m.med_torniquete = mete(copia('med_torniquete')); // las med_* son de las curas que aún no se han rehecho
    // vendaje: una cinta en espiral que se descubre a medida que se enrolla. Los cantos van algo más oscuros, para que se cuenten las vueltas, y la sangre cala desde dentro
    { const N = (this.nV = VUELTAS * 44), w = 0.05, p = [], uv = [], ix = [], col = []; for (let i = 0; i <= N; i++) { const a = -(i / 44) * PI * 2, r = 0.0465 + (i / 44) * 0.0011, z = zVenda(i / 44) + Math.sin(a * 0.5) * 0.003, ar = Math.sin(a * 3.1) * 0.0008; for (let j = 0; j <= 6; j++) { const s = j / 6 - 0.5, b = r + ar - Math.abs(s) ** 3 * 0.01; p.push(Math.cos(a) * b, Math.sin(a) * b, z + s * w); uv.push((i / 44) * 9, j / 6); const c = Math.abs(s) > 0.45 ? 0.62 : 1, da = Math.atan2(Math.sin(a - 0.75), Math.cos(a - 0.75)) * 0.05, dz = z + s * w - 0.002, q = lim(1.25 - Math.hypot(da * 1.1, dz) / 0.0125 + Math.sin(a * 9 + s * 11) * 0.16 + Math.sin(s * 23 + a * 4) * 0.12, 0, 1) * lim(0.92 - (i / 44) * 0.2, 0, 1); col.push(c * (1 - q * 0.42), c * (1 - q * 0.86), c * (1 - q * 0.86)); } if (i < N) for (let j = 0; j < 6; j++) { const q = i * 7 + j; ix.push(q, q + 1, q + 7, q + 1, q + 8, q + 7); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); const m = gasa.clone(); m.vertexColors = true; this.espiral = new THREE.Mesh(g, m); this.m.vendaje = mete(this.espiral); this.cine(g, 0.0432); }
    this.cintas = {}; this.padre = G; this.id = null; this.w = 0; this.t = 0; this.libre = {}; this.antes = {};
  }
  cine(g, base) { const p = g.attributes.position, d = []; for (let i = 0; i < p.count; i++) d.push([Math.atan2(p.getY(i), p.getX(i)), Math.hypot(p.getX(i), p.getY(i)) - base, p.getZ(i)]); this.cenidos.push({ g, d }); }
  /** Ciñe el vendaje al contorno de la manga; con férula, por encima de ella. */
  cinetodo(r, bajo, fase = 0) { for (const { g, d } of this.cenidos) { const p = g.attributes.position; d.forEach(([a, e, z], i) => { const q = (bajo ? Math.max(r(a, z), (this.anchoF ?? 0.05) * sm(1.5 - Math.abs(Math.atan2(Math.sin(a + fase - AF), Math.cos(a + fase - AF))), 0, 0.3)) : r(a, z)) + e; p.setXYZ(i, Math.cos(a) * q, Math.sin(a) * q, z); }); p.needsUpdate = true; g.computeVertexNormals(); } }

  /** El cargador de un arma y una de sus balas, para llenarlo a mano (motor/carga.js). `pist` = el arma montada; `enArma` = dónde lleva el cargador. */
  ponCargador({ pist, magEnArma }, arma) {
    if (this.m['mag_' + arma]) return; const i = pist.cargador.children.indexOf(pist.lleno), v = pist.vacio ? pist.cargador.children.indexOf(pist.vacio) : -1;
    const mete = (n, o) => { const c = new THREE.Group(); c.matrixAutoUpdate = false; c.visible = false; c.add(o); o.traverse((q) => { q.frustumCulled = false; if (q.isMesh) q.castShadow = q.receiveShadow = true; }); this.g.add(c); return (this.m[n] = c); };
    const c = pist.cargador.clone(true), g = new THREE.Group(); c.visible = true; g.add(c); magEnArma.decompose(c.position, c.quaternion, c.scale); mete('mag_' + arma, g).userData = { lleno: c.children[i], vacio: v < 0 ? null : c.children[v] };
    const b = pist.bala.clone(true), h = new THREE.Group(); b.visible = true; b.traverse((q) => (q.visible = true)); h.add(b); pist.grupo.updateMatrixWorld(true); pist.grupo.matrixWorld.clone().invert().multiply(pist.bala.matrixWorld).decompose(b.position, b.quaternion, b.scale); b.position.set(0, 0, 0); b.updateMatrixWorld(true); b.position.sub(new THREE.Box3().setFromObject(b).getCenter(new V())); mete('bala_' + arma, h);
  }
  /** Prepara un gesto: cierra los dedos alrededor de lo que lleven y aplana las claves en pistas. */
  monta(G, D, I) {
    const dedos = {}, agarra = (n, l) => (dedos[n + l] ??= (() => { const c = G.cosas[n], k = c?.toma?.[l] ?? c?.k.find((x) => x.en === l); const lado = (x) => (l === 'i' ? espejo(x) : x); if (!c?.forma || !k) return lado(POSTURA.pinza); const [f, ...a] = c.forma, m = l === 'd' ? D : I, r = cierra(m, { lee: FORMA[f](...a) }, local(k).invert(), lado(c.base ?? { ...POSTURA.abierta, thumb: [-0.2, 0.18, -0.1, 0] })); if (c.blanda) { const F = DEDOS.slice(1), m = [0, 2, 3].map((j) => Math.max(...F.map((f) => r[f][j]))); for (const f of F) [0, 2, 3].forEach((j, k) => { r[f][j] = Math.max(r[f][j], m[k] - 0.22); }); } return opone(m, { lee: FORMA[f](...a) }, local(k).invert(), r, l === 'i'); })()), post = (d, l) => (typeof d === 'object' ? d : d?.[0] === '@' ? agarra(d.slice(1), l) : l === 'i' ? espejo(POSTURA[d] ?? POSTURA.media) : POSTURA[d] ?? POSTURA.media);
    const plana = (claves, l) => { const keys = asienta(claves); let ant = null; return keys.map((k) => { const q = [...k.q]; if (ant && ant.reduce((s, x, i) => s + x * q[i], 0) < 0) q.forEach((x, i) => (q[i] = -x)); ant = q; const d = post(k.dedos, l); return [k.t, ...k.p, ...q, ...DEDOS.flatMap((f) => d[f]), d.palma ?? 0]; }); };
    const M = (l, t) => { const x = suave(l, t, [], 0.055); return new M4().compose(new V(x[0], x[1], x[2]), new Q(x[3], x[4], x[5], x[6]).normalize(), UNO); };
    // claves que se apoyan en una cosa que lleva la otra mano: la muñeca sale de la cosa, así que la mano está siempre justo encima
    const apoya = (keys, l, otra) => plana(keys.map((k) => { if (!k.sobre) return k; const o1 = l === 'd' ? 'i' : 'd'; if (k.punto) { const q = new Q(...k.q), y = new V(...(k.yema ?? [0.03, l === 'd' ? 0.03 : -0.03, -0.108])).applyQuaternion(q); return { ...k, p: new V(...k.punto).applyMatrix4(this.pose(G, k.sobre, k.t, { [o1]: M(otra, k.t), sin: l })).sub(y).toArray() }; } // solo la yema va pegada: la muñeca, como pida la clave
      const c = G.cosas[k.sobre], toma = k.toma ?? c.toma?.[l] ?? c.k.find((x) => x.en === l), o = l === 'd' ? 'i' : 'd', W = this.pose(G, k.sobre, k.t, { [o]: M(otra, k.t), sin: l }).multiply(new M4().makeRotationFromEuler(new THREE.Euler(...(k.gira ?? [0, 0, 0])))).multiply(new M4().makeTranslation(...(k.mas ?? [0, 0, 0]))).multiply(local(toma).invert()), p = new V(), q = new Q(); W.decompose(p, q, new V()); return { ...k, p: p.toArray(), q: q.toArray() }; }), l); let izq, der; this.ang = G.aprieta?.ang ?? AF; this.rPlaca = {}; const suelta = (k) => !k.sobre && !k.vuelta && !k.placa; izq = G.izq.some((k) => k.sobre) ? apoya(G.izq, 'i', plana(G.der.filter(suelta), 'd')) : plana(G.izq, 'i'); der = apoya(G.der.map((k) => (k.vuelta ? this.rodea(k, M(izq, k.t), I) : k.placa ? { ...k, ...this.enPlaca(k, M(izq, k.t), I) } : k)), 'd', izq);
    this.como = {}; for (const n in G.cosas) for (const k of G.cosas[n].k) if (k.como) this.como[n] = M(k.en === 'd' ? der : izq, k.como).invert().multiply(this.aro(M(izq, k.como), I)).multiply(this.vuelto(this.ang)).multiply(local(G.cosas[n].k.find((x) => x.en === 'aro') ?? {})); // cosas que llegan en la mano y se quedan puestas en el brazo
    return { G, izq, der, ev: [...G.ev].sort((a, b) => a.t - b.t) };
  }
  /** El punto donde se trabaja en el antebrazo izquierdo y sus ejes (hacia fuera, arriba, hacia la mano), para una postura de la mano. */
  aro(Mi, I) { const g0 = I.giro, v0 = I.giroV; I.giro = null; I.colocar(Mi, HOMBRO.i, 0); const C = I.cur.getPoint(0.36), Z = I.cur.getTangent().clone().negate(); I.giro = g0; I.giroV = v0; const arr = new V(0, 1, 0).addScaledVector(Z, -Z.y).normalize(); return new M4().makeBasis(new V().crossVectors(arr, Z), arr, Z).setPosition(C); }
  /** El torniquete va con la hebilla hacia los ojos: media vuelta sobre el radio en el que está la placa. */
  vuelto(ang) { return new M4().makeRotationAxis(new V(Math.cos(ang), Math.sin(ang), 0), PI); }
  /** Una clave dada en el marco de la placa del torniquete ya puesto: x = hacia la hebilla, y = hacia fuera del brazo, z = hacia el codo. */
  enPlaca(k, Mi, I) {
    const A = this.aro(Mi, I), a = this.ang, C = new V().setFromMatrixPosition(A), R = (this.rPlaca ??= {})[k.placa] ??= (I.colocar(Mi, HOMBRO.i, 0), I.contorno(C, new V().setFromMatrixColumn(A, 0), new V().setFromMatrixColumn(A, 1), new V().setFromMatrixColumn(A, 2))(a, 0) + 0.0036);
    const W = A.multiply(this.vuelto(a)).multiply(new M4().makeRotationZ(a - PI / 2).setPosition(Math.cos(a) * R, Math.sin(a) * R, 0)).multiply(local(k)), p = new V(), q = new Q(); W.decompose(p, q, new V()); return { p: p.toArray(), q: q.toArray() };
  }
  /** Una clave alrededor del antebrazo izquierdo: [ángulo, radio, avance, ángulo de la palma] con el brazo tal como está en ese instante. */
  rodea(k, Mi, I) {
    const A = this.aro(Mi, I), C = new V().setFromMatrixPosition(A), lat = new V().setFromMatrixColumn(A, 0), arr = new V().setFromMatrixColumn(A, 1), Z = new V().setFromMatrixColumn(A, 2), [g, r, s, h] = k.vuelta, rad = (x) => lat.clone().multiplyScalar(Math.cos((x * PI) / 180)).addScaledVector(arr, Math.sin((x * PI) / 180));
    const W = enMundo('d', [0, 0, 0], rad(h - 90).addScaledVector(Z, -ENTRA).normalize().toArray(), rad(h).negate().toArray()), q = new Q().setFromRotationMatrix(W);
    return { t: k.t, dedos: k.dedos, q: q.toArray(), p: C.addScaledVector(rad(g), r).addScaledVector(Z, s).sub(new V(...ROLLO_D).applyQuaternion(q)).toArray() };
  }
  /** Una mano en el segundo t. */
  mano(l, t) { const x = suave(l, t, [], 0.055), d = {}; DEDOS.forEach((f, i) => { d[f] = x.slice(7 + i * 4, 11 + i * 4); }); d.palma = x[27]; return { M: new M4().compose(new V(x[0], x[1], x[2]), new Q(x[3], x[4], x[5], x[6]).normalize(), UNO), d }; }
  /** Dónde está una cosa en t si alguien la lleva; null = no está. Para monta() vale cualquier clave en la izquierda. */
  pose(G, n, t, H) {
    const l = G.cosas[n].k; let k = null; for (const x of l) if (x.t <= t && x.en !== H.sin) k = x; if (!k || k.en === 'no') return null; if (k.en === 'cae') return 'cae'; if (k.en === 'ojo') return local(k); if (k.en === 'brazo') return H.brazo?.clone() ?? null; if (k.en === 'aro') return H.aro ? H.aro.clone().multiply(this.vuelto(this.ang + (H.gp ?? 0))).multiply(local(k)) : null; const p = k.en === 'd' || k.en === 'i' ? H[k.en] : this.pose(G, k.en, t, H); if (k.como) return p.clone().multiply(this.como[n]); if (k.pega && this.pegado?.[n]) return p.clone().multiply(this.pegado[n]); return p && p !== 'cae' ? p.clone().multiply(local(k)) : null;
  }

  /** Lo que se aprieta cede: con `cede`, el brazo se va detrás del tirón y vuelve.
   *  `cura` = la del jugador o null. Devuelve { w, D, I, dD, dI, cam } para que el arma coloque las manos, o null si no hay nada que mostrar. */
  tick(dt, cura, I, D, abajo = new V(0, -1, 0)) {
    const id = cura?.gesto ? 'carga' : cura && curacion('cura-' + cura.o.id) ? cura.o.id : null; if (id && cura !== this.cura) { this.id = id; this.cura = cura; this.hecho = 0; this.radio = null; this.midio = 0; this.faseV = 0; this.pegado = {}; this.libre = {}; this.antes = {}; this.c = this.monta(this.prueba ?? cura.gesto ?? curacion('cura-' + id), D, I); for (const k in this.cintas) this.cintas[k].quita(); }
    this.w = lim(this.w + (id ? dt / 0.22 : -dt / 0.2), 0, 1); if (!this.id || this.w <= 0) { if (!id) this.id = this.cura = null; this.g.visible = false; return null; }
    const c = this.c, G = c.G, t = (this.t = id ? Math.min(1, cura.t / cura.def.tiempo) * G.dur : G.dur); let cab = 0, alab = 0; if (id && cura.salta) { cura.salta = false; while (this.hecho < c.ev.length && c.ev[this.hecho].t < t) this.hecho++; } if (id && cura.carga) this.balas = cura.carga.mag.balas > 0;
    if (id) while (this.hecho < c.ev.length && t >= c.ev[this.hecho].t) { const e = c.ev[this.hecho++]; S.mec(e.s, e.v); if (e.g) { cab += e.g[0]; alab += e.g[1]; } }
    const d = this.mano(c.der, t), i = this.mano(c.izq, t), T = this.m.torni.children[0].userData; if (G.cede) { const x = suave(G.cede, t, []), w = G.junta ? pista(G.junta, t)[0] : 0; for (const k of [0, 1, 2]) { i.M.elements[12 + k] += x[k]; d.M.elements[12 + k] += x[k] * w; } } this.g.visible = true; for (const q in this.m) this.m[q].visible = false; // `junta`: cuánto acompaña la derecha al brazo mientras trabaja apoyada en él
    // antebrazo: el punto donde se trabaja y sus ejes, sacados del hueso
    const cur = I.cur, C = cur ? cur.getPoint(0.36) : new V(), E = cur ? cur.getTangent(0.4).normalize() : new V(-1, 0, 0), arr = new V(0, 1, 0).addScaledVector(E, -E.y).normalize(), lat = new V().crossVectors(E, arr), Z = E.clone().negate(), v = G.venda, pone = G.cosas.ferula?.k.find((k) => k.en === 'brazo')?.t, mira = Math.min(v?.t0 ?? 99, pone ?? 99, G.aprieta?.t0 ?? 99) - 0.12;
    const ataAlBrazo = G.der.some((k) => k.vuelta || k.placa), piel = I.medidas?.n ? Math.atan2(I.medidas.n.dot(arr), I.medidas.n.dot(lat)) + I.medidas.gira * 0.55 : 0; if (t < Math.min(v?.t0 ?? 99, pone ?? 99, G.aprieta?.t0 ?? 99)) this.piel0 = piel; const dp = piel - (this.piel0 ?? piel), gp = ataAlBrazo ? Math.atan2(Math.sin(dp), Math.cos(dp)) : 0; // lo que va puesto en el brazo gira con la piel
    if (t > mira && (!this.radio || (ataAlBrazo && Math.abs(Math.atan2(Math.sin(piel - this.pielM), Math.cos(piel - this.pielM))) > 0.12) || (this.midio < 3 && t > mira + [0, 0.35, 0.8, 1.6][this.midio]))) { this.pielM = piel; this.midio = (this.midio ?? 0) + 1; this.faseV = 99; this.radio = I.contorno(C, lat, arr, Z); let x = 0; for (let a = AF - 1.3; a < AF + 1.3; a += 0.2) for (const z of pone ? [-0.115, -0.08, 0, 0.08] : [-0.08, 0, 0.08]) x = Math.max(x, this.radio(a, z)); this.rF = Math.min(pone ? 0.064 : 0.055, x + (pone ? 0.001 : 0)); this.anchoF = (this.rF / 0.0436) * 0.0496 + 0.001; this.cinetodo(this.radio, !!pone); } const radio = this.radio ?? (() => 0.055), rF = this.rF ?? 0.052, eF = rF / 0.0436, uF = lat.clone().multiplyScalar(Math.cos(AF)).addScaledVector(arr, Math.sin(AF));
    const H = { d: d.M, i: i.M, gp, aro: new M4().makeBasis(lat, arr, Z).setPosition(C), brazo: new M4().makeBasis(new V().crossVectors(uF.clone().negate(), E), uF.clone().negate(), E).scale(new V(eF, eF, 1)).setPosition(C.clone().addScaledVector(uF, 0.0476 * eF).addScaledVector(E, 0.02)) };
    for (const q of G.anima ?? []) { const x = pista(q.k, t, []), u = this.m[q.m].children[0]; q.que === 'escala' ? u.scale.set(...x) : u.userData[q.que](...x); }
    if (G.aprieta) { const q = G.aprieta, l = (k) => pista(q[k], t)[0]; const u = q.ang + gp; T.pon((a, z) => radio(2 * u - a, -z), l('hol'), l('vuelta'), u, 0, l('cierra')); }
    for (const n in G.cosas) {
      const kp = G.cosas[n].k.findLast((x) => x.t <= t); if (kp?.pega && !this.pegado[n] && this.antes[n] && H[kp.en]) this.pegado[n] = H[kp.en].clone().invert().multiply(this.antes[n].M); // se queda en la mano tal como estaba al cogerla
      const o = this.m[G.cosas[n].m]; let P = this.pose(G, n, t, H); const L = this.libre[n], A = this.antes[n]; if (!P) { this.antes[n] = null; continue; }
      if (P === 'cae') { // cuerpo libre: sale con la velocidad que llevaba la mano
        if (!L) { if (!A) continue; const p = new V(), q = new Q(); A.M.decompose(p, q, new V()); this.libre[n] = { p, q, v: A.v.clone().clampLength(0, 2.2), w: new V(2.5, 1.2, -3) }; } const b = this.libre[n]; b.v.addScaledVector(abajo, 9.8 * dt); b.p.addScaledVector(b.v, dt); b.q.premultiply(new Q().setFromAxisAngle(b.w.clone().normalize(), b.w.length() * dt)); P = new M4().compose(b.p, b.q, UNO); if (b.p.y < -0.6) continue;
      } else { const k = G.cosas[n].k.findLast((x) => x.t <= t); if (k.suave && t < k.t + k.suave && A) { const w = sm(t, k.t, k.t + k.suave), a = new V(), qa = new Q(), sa = new V(), b = new V(), qb = new Q(), sb = new V(); (this.libre[n + '~' + k.t] ??= A.M.clone()).decompose(a, qa, sa); P.decompose(b, qb, sb); P = new M4().compose(a.lerp(b, w), qa.slerp(qb, w), sa.lerp(sb, w)); } const p = new V().setFromMatrixPosition(P); this.antes[n] = { M: P.clone(), p, v: A && dt > 0 ? p.clone().sub(A.p).divideScalar(dt) : new V() }; }
      if (o.userData.lleno) { if (o.userData.vacio) { o.userData.lleno.visible = !!this.balas; o.userData.vacio.visible = !this.balas; } else o.userData.lleno.visible = !!this.balas; }
      o.visible = true; o.matrix.copy(P);
    }
    // tela: sale del brazo por donde toca y va hasta el rollo (o la mano) que tira de ella; el vendaje llega justo hasta ese punto
    const FV = (v?.fase ?? 0) + gp, vk = v?.k ?? [[v?.t0 ?? 0, 0], [v?.t1 ?? 1, v?.n ?? 0]], cubre = (x) => { const o = this.m.vendaje; o.visible = x > 0; o.matrix.copy(H.aro).multiply(new M4().makeRotationZ(FV)); this.espiral.geometry.setDrawRange(0, Math.floor((lim(x, 0, VUELTAS) / VUELTAS) * this.nV) * 36); }; if (v && t >= v.t0) { if (Math.abs(FV - this.faseV) > 0.015) { this.faseV = FV; this.cinetodo((a, z) => radio(a + FV, z), !!pone, FV); } cubre(pista(vk, t)[0]); }
    // la tela rodea las yemas de la mano que tira y la manga; no las cruza
    const dedosD = G.cinta?.some((q) => q.brazo && t >= q.de && t <= q.a) ? esferas(D, d.M, (this.esf ??= [])).filter((e) => e.r < 0.012) : [], w1 = new V(), fuera = (p) => { for (const e of dedosD) { w1.copy(p).sub(e.c); const l = w1.length(), m = e.r + 0.007; if (l < m && l > 1e-5) p.addScaledVector(w1, (m - l) / l); } w1.copy(p).sub(C); const x = w1.dot(lat), y = w1.dot(arr), z = w1.dot(Z), l = Math.hypot(x, y); if (Math.abs(z) < 0.1 && l > 1e-4) { const m = radio(Math.atan2(y, x), z) + 0.007; if (l < m) p.addScaledVector(lat, (x / l) * (m - l)).addScaledVector(arr, (y / l) * (m - l)); } };
    (G.cinta ?? []).forEach((q, n) => { const z = (this.cintas[n + q.mat] ??= new Cinta(this.padre, this.mat[q.mat], q.ancho)); if (t < q.de || t > q.a) return z.quita(); const W = q.cosa ? this.m[G.cosas[q.cosa].m].matrix : d.M, b = new V(...q.p).applyMatrix4(W), eb = new V(...(q.eje ?? [1, 0, 0])).transformDirection(W); let a, ea; if (q.r) { const h = b.clone().sub(C); b.addScaledVector(h.addScaledVector(Z, -h.dot(Z)).normalize(), q.r); }
      if (q.brazo) { const h = b.clone().sub(C), an = Math.atan2(h.dot(arr), h.dot(lat)), l = Math.hypot(h.dot(lat), h.dot(arr)), sobreF = (g) => pone && Math.cos(g - AF) > 0.07 ? this.anchoF + 0.003 : 0, r0 = Math.max(radio(an, 0), sobreF(an)) + 0.004, an2 = an + Math.acos(lim(r0 / Math.max(l, r0), -1, 1)), x0 = pista(vk, t)[0], x = Math.max(0, Math.round(x0 + (an2 - FV) / (2 * PI)) - (an2 - FV) / (2 * PI)), r = Math.max(radio(an2, 0) + 0.004, sobreF(an2)); cubre(x + 0.045); /* un poco por debajo de la tira, para que no quede rendija */ a = C.clone().addScaledVector(lat, Math.cos(an2) * r).addScaledVector(arr, Math.sin(an2) * r).addScaledVector(Z, zVenda(x)); ea = Z.clone(); }
      else if (q.aro) { a = new V(...q.aro).applyMatrix4(this.m.torni.matrix.clone().multiply(T.placa.matrix)); ea = Z.clone(); } else { a = new V(...q.desde); ea = new V(...(q.ancho0 ?? [1, 0, 0])).normalize(); } if (eb.dot(ea) < 0) eb.negate();
      z.tick(dt, a, b, ea, eb, a.distanceTo(b) + pista(q.holgura, t)[0], abajo, q.brazo ? fuera : null); });
    return { w: sm(this.w, 0, 1), campo: (G.campo ?? 0) * sm(this.w, 0, 1), D: d.M, I: i.M, dD: d.d, dI: i.d, cam: suave(G.cam, t, []), cab, alab };
  }
}
