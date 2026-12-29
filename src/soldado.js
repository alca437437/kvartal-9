// Cuerpo de los soldados: modelo «FSB Operator» con su esqueleto. Las piernas y la espalda usan las animaciones del maniquí, traducidas hueso a hueso;
// los brazos no: el fusil se coloca donde toca (hombro, pecho, recarga) y las manos van a él por cinemática inversa, así el cañón apunta justo a donde dispara.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { modelos } from './carga.js';
import { AGARRE, pistola } from './pistolero.js';

const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, Y = new V(0, 1, 0);
const PAR = { hips: 'Hips', spine001: 'Spine', spine002: 'Spine1', spine003: 'Spine2', neck: 'Neck', head: 'Head',
  ...Object.fromEntries(['L', 'R'].flatMap((l) => { const s = l === 'L' ? 'Left' : 'Right'; return [['shoulder' + l, s + 'Shoulder'], ['upper_arm' + l, s + 'Arm'], ['forearm' + l, s + 'ForeArm'], ['hand' + l, s + 'Hand'], ['thigh' + l, s + 'UpLeg'], ['shin' + l, s + 'Leg'], ['foot' + l, s + 'Foot'], ['toe' + l, s + 'ToeBase']]; })) };
const BRAZOS = /Shoulder|Arm|Hand/;
/** Movimientos que se traducen. Los que llevan `todo` mueven también los brazos (al morir se suelta el fusil). */
const CLIPS = { quieto: 'Pistol_Idle_Loop', anda: 'Walk_Loop', trota: 'Jog_Fwd_Loop', corre: 'Sprint_Loop', agachado: 'Crouch_Idle_Loop', agachadoAnda: 'Crouch_Fwd_Loop', muere: ['Death01', true] };

const huesosDe = (raiz) => { const h = {}; raiz.traverse((o) => { if (o.isBone) h[o.name.replace('DEF-', '')] = o; }); return h; };
const giroDe = (m) => { const p = new V(), q = new Q(), s = new V(); m.decompose(p, q, s); return [q, p]; };
/** Pose de reposo de cada hueso en el mundo, sacada de las matrices de enlace. */
function reposo(raiz, malla, raizHueso) {
  raiz.updateMatrixWorld(true); const sk = malla.skeleton, e = raizHueso ? new V().setFromMatrixScale(raizHueso.matrixWorld).x * 100 : 1, A = raizHueso ? new M4().makeScale(e, e, e) : malla.matrixWorld.clone(), r = {};
  sk.bones.forEach((b, i) => { const [q, p] = giroDe(A.clone().multiply(sk.boneInverses[i].clone().invert())); r[b.name.replace('DEF-', '')] = { q, p }; });
  if (raizHueso) { const x = r.Hips.p.x; for (const k in r) r[k].p.x -= x; } return r;
}

/** El hueso siguiente de cada uno, en los dos esqueletos: da su dirección. */
const SIG = { neck: 'head', shoulder: 'upper_arm', upper_arm: 'forearm', forearm: 'hand', thigh: 'shin', shin: 'foot' };
const HIJO = (a) => { const l = /[LR]$/.test(a) ? a.at(-1) : '', s = SIG[l ? a.slice(0, -1) : a]; return s ? [s + l, PAR[s + l]] : ['', '']; };

let base = null;
/** Una sola vez: traduce los clips y mide cómo coge cada mano el fusil. */
export function prepara() {
  if (base) return base;
  const g = modelos.soldado, t = clone(g.scene); let mt; t.traverse((o) => { if (o.isSkinnedMesh) mt ??= o; });
  const ht = huesosDe(t), raizH = mt.skeleton.bones.find((b) => /rootJoint/.test(b.name)), rt = reposo(t, mt, raizH);
  // pose de referencia: el soldado con el fusil en las manos
  const mx = new THREE.AnimationMixer(t); mx.clipAction(g.animations[0]).play(); mx.update(0.001); t.updateMatrixWorld(true);
  const arma = t.getObjectByName('Arma'), W = (o) => o.matrixWorld.clone(), limpia = (m) => { const [q, p] = giroDe(m); return new M4().compose(p, q, new V(1, 1, 1)); };
  const locales = {}; for (const n in ht) locales[n] = ht[n].quaternion.clone();
  const Ga = limpia(W(arma)), manoD = Ga.clone().invert().multiply(limpia(W(ht.RightHand))), manoI = Ga.clone().invert().multiply(limpia(W(ht.LeftHand))), pecho = limpia(W(ht.Spine2)).invert().multiply(Ga), escArma = new V().setFromMatrixScale(arma.matrixWorld).x;
  // ejes del fusil: el largo es el cañón; la boca, el extremo más lejos de la mano derecha
  const f = t.getObjectByName('Fusil'); let caja = new THREE.Box3(); f.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); caja.union(o.geometry.boundingBox); } });
  // --- traducción de los clips
  const s = clone(modelos.maniqui.scene); let ms; s.traverse((o) => { if (o.isSkinnedMesh) ms ??= o; }); const hs = huesosDe(s), rs = reposo(s, ms, null);
  // un reposo está en T y el otro en A: se gira cada hueso del soldado hasta que apunte como el del maniquí
  for (const [a, b] of Object.entries(PAR)) { const [i, j] = HIJO(a), da = rs[i] && new V().subVectors(rs[i].p, rs[a].p), db = rt[j] && new V().subVectors(rt[j].p, rt[b].p); rt[b].r = rt[b].q.clone(); if (da?.lengthSq() > 1e-6 && db?.lengthSq() > 1e-6 && !/hips|spine|toe|foot/.test(a)) rt[b].r.premultiply(new Q().setFromUnitVectors(db.normalize(), da.normalize())); }
  const esc = rt.Hips.p.y / rs.hips.p.y, clips = {}, qa = new Q(), va = new V();
  const orden = []; t.traverse((o) => { if (o.isBone) orden.push(o); }); const inverso = Object.fromEntries(Object.entries(PAR).map(([a, b]) => [b, a]));
  for (const [k, d] of Object.entries(CLIPS)) {
    const [n, todo] = Array.isArray(d) ? d : [d, false], c = modelos.maniqui.animations.find((a) => a.name === n), N = Math.max(2, Math.round(c.duration * 30) + 1), m2 = new THREE.AnimationMixer(s), ac = m2.clipAction(c); ac.setLoop(THREE.LoopOnce); ac.clampWhenFinished = true; ac.play();
    const tt = new Float32Array(N), giros = {}, cad = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      tt[i] = (i / (N - 1)) * c.duration; ac.time = Math.min(tt[i], c.duration - 1e-4); ac.paused = false; ac.enabled = true; m2.update(0); s.updateMatrixWorld(true); const mundo = {};
      for (const b of orden) {
        const pq = mundo[b.parent.name] || b.parent.getWorldQuaternion(new Q()), o = inverso[b.name];
        if (o) { const w = hs[o].getWorldQuaternion(new Q()).multiply(qa.copy(rs[o].q).invert()).multiply(rt[b.name].r); mundo[b.name] = w; const l = pq.clone().invert().multiply(w); (giros[b.name] ??= new Float32Array(N * 4)).set([l.x, l.y, l.z, l.w], i * 4); } else mundo[b.name] = pq.clone().multiply(b.quaternion);
      }
      hs.hips.getWorldPosition(va).sub(rs.hips.p).multiplyScalar(esc).add(rt.Hips.p); ht.Hips.parent.worldToLocal(va); cad.set([va.x, va.y, va.z], i * 3);
    }
    const pistas = [new THREE.VectorKeyframeTrack('Hips.position', tt, cad)]; for (const b in giros) if (todo || !BRAZOS.test(b)) { const a = giros[b]; for (let i = 4; i < a.length; i += 4) if (a[i] * a[i - 4] + a[i + 1] * a[i - 3] + a[i + 2] * a[i - 2] + a[i + 3] * a[i - 1] < 0) for (let q = 0; q < 4; q++) a[i + q] *= -1; pistas.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', tt, a)); }
    clips[k] = new THREE.AnimationClip(k, c.duration, pistas); m2.stopAllAction();
  }
  return (base = { recta: Object.fromEntries(['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'].map((n) => [n, rt[n].q])), locales, manoD, manoI, pecho, escArma, caja, clips, alto: rt.Head.p.y });
}

const MAT = new Map();
/** Mismo uniforme con otro tono, para que no salgan clavados. */
const tinta = (m, n) => { const k = m.uuid + n; if (!MAT.has(k)) { const c = m.clone(); if (/uniform|pouch|helmet|mask/.test(m.name)) c.color.set([0xffffff, 0xd9dccf, 0xe6ddcc, 0xcfd6da][n % 4]); c.envMapIntensity = 0.8; MAT.set(k, c); } return MAT.get(k); };

const a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(), q1 = new Q(), q2 = new Q(), q3 = new Q(), m1 = new M4(), U = new V(1, 1, 1);
/** Fija el giro de un hueso en el mundo. El padre tiene que tener la matriz al día. */
const giraMundo = (h, q) => { h.parent.matrixWorld.decompose(a4, q3, a3); h.quaternion.copy(q3.invert()).multiply(q); h.updateMatrixWorld(true); };

export class Cuerpo {
  constructor(n, arma = 'fusil') {
    const b = prepara(); this.b = b; this.raiz = clone(modelos.soldado.scene); this.h = huesosDe(this.raiz); this.arma = this.raiz.getObjectByName('Arma'); this.cargador = this.raiz.getObjectByName('Cargador');
    this.raiz.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.material = tinta(o.material, n); } if (o.name === 'Soldado') this.malla = o; });
    for (const k in b.locales) this.h[k].quaternion.copy(b.locales[k]);
    this.mx = new THREE.AnimationMixer(this.raiz); this.ac = {}; this.peso = {};
    for (const k in b.clips) { if (k === 'muere') continue; const a = this.mx.clipAction(b.clips[k]); a.play(); a.setEffectiveWeight(k === 'quieto' ? 1 : 0); this.peso[k] = +(k === 'quieto'); this.ac[k] = a; }
    this.manoD = b.manoD; this.manoI = b.manoI; this.pp = PUNTOS.fusil;
    if (arma === 'pistola') { // guarda el fusil y saca la pistola: otras manos, otros dedos y otra forma de apuntar
      this.raiz.getObjectByName('Fusil').visible = false; this.gl = pistola(); this.gl.g.scale.setScalar(1 / b.escArma); this.arma.add(this.gl.g); this.pp = PUNTOS.pistola; const m = (o) => new M4().compose(new V(...o.p), new Q(...o.q), U); this.manoD = m(AGARRE.D); this.manoI = m(AGARRE.I); for (const k in AGARRE.dedos) this.h[k]?.quaternion.fromArray(AGARRE.dedos[k]);
    }
    this.apunta = 0; this.recargando = 0; this.retroceso = 0; this.golpe = 0; this.golpeLado = 0; this.golpeDel = 1; this.golpeF = 1; this.asoma = 0; this.gArma = new M4(); this.visible = true;
  }

  /** `P`: x, y, z; giro = a dónde mira; piernas = a dónde anda; alza = subida del cañón; pesos de cada marcha; ap 0–1; baja = muerto. */
  tick(dt, P) {
    const k = 1 - Math.exp(-10 * dt); for (const n in this.ac) { this.peso[n] += ((P.marcha[n] || 0) - this.peso[n]) * k; this.ac[n].setEffectiveWeight(this.peso[n]); this.ac[n].timeScale = P.ritmo; }
    this.mx.update(dt); this.raiz.position.set(P.x, P.y, P.z); this.raiz.rotation.y = P.giro + P.piernas; this.raiz.updateMatrixWorld(true);
    if (!P.detalle) { this.colocaArma(P, false); return; }
    const h = this.h, L = this.b.locales, ap = (this.apunta += (P.ap - this.apunta) * (1 - Math.exp(-9 * dt)));
    // espalda: deshace el giro de las piernas, se inclina para asomarse y acompaña al cañón hacia arriba o abajo
    const der = a1.set(-Math.cos(P.giro), 0, Math.sin(P.giro)), del = a2.set(Math.sin(P.giro), 0, Math.cos(P.giro)); this.golpe = Math.max(0, this.golpe - dt * 3.2);
    const g = Math.sin(Math.sqrt(1 - this.golpe) * Math.PI) * 0.3 * this.golpeF * (this.golpe > 0 ? 1 : 0), gd = g * this.golpeDel; /* golpe seco y vuelta lenta */ q1.setFromAxisAngle(Y, -P.piernas / 3).premultiply(q2.setFromAxisAngle(der, (P.alza * 0.7 * ap - 0.07 * ap + gd) / 3)).premultiply(q2.setFromAxisAngle(del, (P.ladea * 0.38 + g * 0.8 * this.golpeLado) / 3)); const qe = q1.clone(), qg = new Q().setFromAxisAngle(Y, P.giro), qp = new Q().setFromAxisAngle(der, 0);
    // al apuntar la espalda se endereza, algo echada adelante; andando sin apuntar conserva el balanceo del clip
    let i = 0; for (const n of ['Spine', 'Spine1', 'Spine2']) { i++; const q = h[n].getWorldQuaternion(new Q()).premultiply(qe); qp.setFromAxisAngle(der, (P.alza * 0.6 - 0.16) * (i / 3) + g * (i / 3)).multiply(qg).premultiply(q2.setFromAxisAngle(del, P.ladea * 0.38 * (i / 3))).multiply(this.b.recta[n]); giraMundo(h[n], q.slerp(qp, 0.3 + 0.55 * ap)); }
    // cabeza: mira a donde mira, y se arrima a la culata al apuntar
    const yc = P.giro + (P.mira || 0), qc = new Q().setFromAxisAngle(del.set(Math.sin(P.giro), 0, Math.cos(P.giro)), (this.gl ? 0 : 0.2 * ap) + P.ladea * 0.2).multiply(q1.setFromAxisAngle(a3.set(-Math.cos(yc), 0, Math.sin(yc)), P.alza - 0.06)).multiply(q2.setFromAxisAngle(Y, yc)).multiply(this.b.recta.Head); giraMundo(h.Head, h.Head.getWorldQuaternion(new Q()).slerp(qc, 0.85));
    for (const l of ['Left', 'Right']) for (const n of ['Shoulder', 'Arm', 'ForeArm']) h[l + n].quaternion.copy(L[l + n]);
    h.Spine2.updateMatrixWorld(true); this.gir = P.giro; this.colocaArma(P, true, ap); this.brazo('Right', this.manoD, null); this.brazo('Left', this.manoI, this.recargando);
  }

  /** Dónde está el fusil: del pecho (en guardia) al hombro (apuntando). */
  colocaArma(P, bien, ap = 0) {
    if (this.gl) return this.colocaPistola(P, ap);
    const h = this.h, sp = h.Spine2.matrixWorld; sp.decompose(a1, q1, a3); m1.compose(a1, q1, U).multiply(this.b.pecho); const p0 = new V(), qq0 = new Q(), s = new V(); m1.decompose(p0, qq0, s);
    if (bien && ap > 0.01) {
      const A = P.giro, c = Math.cos(P.alza), dir = new V(Math.sin(A) * c, Math.sin(P.alza), Math.cos(A) * c), der = new V(-Math.cos(A), 0, Math.sin(A)), arr = new V().crossVectors(der, dir).normalize();
      const q = new Q().setFromRotationMatrix(new M4().makeBasis(der.clone().negate(), arr, dir)).multiply(q2.setFromAxisAngle(a4.set(1, 0, 0), TUMBADO)), p = h.RightArm.getWorldPosition(new V()).addScaledVector(der, HOMBRO.der).addScaledVector(dir, HOMBRO.del - this.retroceso * 0.035).addScaledVector(arr, HOMBRO.arr);
      p.sub(new V(...CULATA).applyQuaternion(q)); this.retroceso = Math.max(0, this.retroceso - 0.12); const e = ap * ap * (3 - 2 * ap); p0.lerp(p, e); qq0.slerp(q, e);
      if (this.recargando > 0) { p0.y -= 0.07 * Math.sin(this.recargando * Math.PI); qq0.multiply(q2.setFromAxisAngle(a4.set(...LARGO), 0.35 * Math.sin(this.recargando * Math.PI))); }
    }
    this.gArma.compose(p0, qq0, U); this.ponArma(this.gArma);
  }
  /** La pistola, con las dos manos: recogida ante el pecho y mirando al suelo, o los brazos al frente con las miras a la altura del ojo. */
  colocaPistola(P, ap) {
    const h = this.h, e = ap * ap * (3 - 2 * ap), rec = this.recargando, r = rec > 0 ? Math.sin(Math.min(1, rec * 1.05) * Math.PI) ** 0.6 : 0, A = P.giro, cab = P.alza * e - GUARDIA.baja * (1 - e) + r * 0.32, c = Math.cos(cab), dir = new V(Math.sin(A) * c, Math.sin(cab), Math.cos(A) * c), der = new V(-Math.cos(A), 0, Math.sin(A)), arr = new V().crossVectors(der, dir).normalize();
    const H = h.RightArm.getWorldPosition(new V()).add(h.LeftArm.getWorldPosition(new V())).multiplyScalar(0.5), del = new V(Math.sin(A), 0, Math.cos(A)), baja = H.clone().addScaledVector(del, GUARDIA.del); baja.y += GUARDIA.arr;
    const ojo = h.Head.getWorldPosition(new V()).addScaledVector(del, OJO.del); ojo.y += OJO.arr; const alta = ojo.addScaledVector(dir, OJO.brazos - this.retroceso * 0.022 - r * 0.13).addScaledVector(arr, -MIRAS - r * 0.1); this.retroceso = Math.max(0, this.retroceso - 0.16); const p = baja.lerp(alta, e);
    const q = new Q().setFromRotationMatrix(new M4().makeBasis(der, arr, dir.clone().negate())); if (this.retroceso) q.multiply(q2.setFromAxisAngle(a4.set(1, 0, 0), this.retroceso * 0.07)); if (r) q.multiply(q2.setFromAxisAngle(a4.set(0, 0, 1), -0.3 * r)); // al recargar la acerca y enseña el pozo a la otra mano
    { // tiene los brazos que tiene: si una mano no llega, la pistola se acerca por la línea de tiro hasta que lleguen las dos
      const l = (this.alcance ??= (h.RightArm.getWorldPosition(new V()).distanceTo(h.RightForeArm.getWorldPosition(new V())) + h.RightForeArm.getWorldPosition(new V()).distanceTo(h.RightHand.getWorldPosition(new V()))) * 0.965); let t = 0;
      for (const [n, m] of [['RightArm', this.manoD], ['LeftArm', rec > 0 ? null : this.manoI]]) { if (!m) continue; const w = new V().setFromMatrixPosition(m).applyQuaternion(q).add(p).sub(h[n].getWorldPosition(new V())), b = w.dot(dir), c = w.lengthSq() - l * l; if (c > 0) t = Math.max(t, b - Math.sqrt(Math.max(0, b * b - c))); }
      p.addScaledVector(dir, -t);
    }
    { // los dedos de la izquierda: se cierran sobre el cargador mientras lo lleva y vuelven a su sitio al abrazar la otra mano
      const k = THREE.MathUtils.smoothstep, x = rec > 0 ? k(rec, 0.22, 0.29) * (1 - k(rec, 0.74, 0.86)) : 0; if (x || this.puno) for (const n in PUNO) for (let i = 1; i < 4; i++) { const o = 'LeftHand' + n + i; this.h[o].quaternion.fromArray(AGARRE.dedos[o]).multiply(q2.setFromAxisAngle(a4.set(1, 0, 0), PUNO[n][i - 1] * x)); } this.puno = x;
    }
    this.gArma.compose(p, q, U); this.ponArma(this.gArma); const g = this.gl; g.corredera.position.z = Math.max(0, this.retroceso - 0.35) * 0.055;
    // el cargador gastado sale por su pozo y cae a plomo hasta el suelo; el nuevo lo sube la mano izquierda (brazo)
    const s = rec > 0 && rec < METE[1] ? 4.9 * (Math.max(0, rec - SUELTA) * 2.1) ** 2 : 0, v = Math.min(s, 0.13); g.cargador.visible = s < p.y - P.y - 0.04 && !(rec > METE[0] && rec < METE[1]); g.cargador.position.set(0, POZO9[0] * v, POZO9[1] * v); if (s > v) g.cargador.position.add(new V(0, v - s, 0).applyQuaternion(q.clone().invert())); g.nuevo.visible = false;
  }
  ponArma(G) { this.arma.parent.updateWorldMatrix(true, false); m1.copy(this.arma.parent.matrixWorld).invert().multiply(new M4().copy(G).scale(a4.setScalar(this.b.escArma))); m1.decompose(this.arma.position, this.arma.quaternion, this.arma.scale); this.arma.updateMatrixWorld(true); }

  /** Dos huesos: lleva la muñeca a su sitio del fusil con el codo hacia abajo y afuera. */
  brazo(l, rel, rec) {
    const h = this.h, G = m1.copy(this.gArma).multiply(rel), T = new V(), qm = new Q(); G.decompose(T, qm, a3);
    if (rec > 0 && this.gl) { /* suelta, va al cinturón a por otro cargador, lo sube cogido con toda la mano y lo mete por debajo */
      const k = THREE.MathUtils.smoothstep, t0 = T.clone(), g = P9.set(Math.sin(this.gir), 0, Math.cos(this.gir)), hom = h.LeftArm.getWorldPosition(new V()), cin = h.Hips.getWorldPosition(new V()).addScaledVector(g, 0.14).addScaledVector(a4.set(g.z, 0, -g.x), 0.17), u = 0.15 * (1 - k(rec, METE[0], METE[1])), x = this.manoI.elements, pz = new V(x[12] + COGE[0], x[13] + COGE[1] + POZO9[0] * u, x[14] + COGE[2] + POZO9[1] * u).applyMatrix4(this.gArma);
      T.lerp(cin, k(rec, 0.03, 0.24)).lerp(pz, k(rec, 0.32, METE[0])).lerp(t0, k(rec, 0.74, 0.95)); T.sub(hom).clampLength(0, this.alcance).add(hom);
      if (rec > 0.28 && rec < METE[1]) { this.gl.nuevo.visible = true; this.gl.nuevo.position.copy(T).applyMatrix4(new M4().copy(this.gArma).invert()).sub(a4.set(x[12] + COGE[0], x[13] + COGE[1], x[14] + COGE[2])); }
    } else if (rec > 0) { /* la mano izquierda baja del guardamanos al cargador, lo cambia y vuelve */ const x = Math.sin(Math.min(1, rec * 1.15) * Math.PI), c = new V(...POZO).applyMatrix4(this.gArma); T.lerp(c, Math.min(1, x * 1.8)); }
    const s = h[l + 'Arm'].getWorldPosition(new V()), e = h[l + 'ForeArm'].getWorldPosition(new V()), w = h[l + 'Hand'].getWorldPosition(new V()), A = s.distanceTo(e), B = e.distanceTo(w), d = new V().subVectors(T, s), D = Math.min(d.length(), (A + B) * 0.995); d.normalize();
    const polo = new V().copy(Y).multiplyScalar(-1).addScaledVector(new V().subVectors(s, h[(l === 'Left' ? 'Right' : 'Left') + 'Arm'].getWorldPosition(new V())).normalize(), l === 'Left' ? 0.25 : 0.7); polo.addScaledVector(d, -polo.dot(d)).normalize();
    const x = (A * A - B * B + D * D) / (2 * D), y = Math.sqrt(Math.max(0, A * A - x * x)), codo = s.clone().addScaledVector(d, x).addScaledVector(polo, y);
    q2.setFromUnitVectors(e.sub(s).normalize(), a2.subVectors(codo, s).normalize()); giraMundo(h[l + 'Arm'], h[l + 'Arm'].getWorldQuaternion(new Q()).premultiply(q2));
    h[l + 'Hand'].getWorldPosition(w); h[l + 'ForeArm'].getWorldPosition(e); q2.setFromUnitVectors(w.sub(e).normalize(), a2.copy(s).addScaledVector(d, D).sub(e).normalize()); giraMundo(h[l + 'ForeArm'], h[l + 'ForeArm'].getWorldQuaternion(new Q()).premultiply(q2));
    giraMundo(h[l + 'Hand'], qm);
  }

  /** Visor largo encima del fusil, para los francotiradores. Devuelve la pieza: su origen es la lente de delante. */
  ponVisor() {
    const g = new THREE.Group(), n = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.45, metalness: 0.5 }), cil = (r0, r1, l, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l, 18).rotateX(Math.PI / 2), n); m.position.z = z; g.add(m); }; cil(0.027, 0.027, 0.09, -0.045); cil(0.027, 0.016, 0.03, -0.105); cil(0.016, 0.016, 0.17, -0.2); cil(0.021, 0.019, 0.08, -0.32); cil(0.026, 0.026, 0.03, -0.2);
    const lente = new THREE.Mesh(new THREE.CircleGeometry(0.024, 18), new THREE.MeshStandardMaterial({ color: 0x2a3550, roughness: 0.05, metalness: 0.9 })); lente.position.z = 0.001; g.add(lente); for (const z of [-0.14, -0.26]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.045, 0.02), n); m.position.set(0, -0.03, z); g.add(m); }
    const q = new Q().setFromAxisAngle(new V(1, 0, 0), -TUMBADO), arr = new V(0, 1, 0).applyQuaternion(q), dir = new V(0, 0, 1).applyQuaternion(q), k = 1 / this.b.escArma; g.position.set(...BOCA).addScaledVector(dir, -0.36).addScaledVector(arr, 0.085).multiplyScalar(k); g.quaternion.copy(q); g.scale.setScalar(k); this.arma.add(g); return (this.visor = g);
  }
  boca(v = new V()) { return v.set(...this.pp.boca).applyMatrix4(this.gArma); }
  tira() { this.retroceso = 1; }
  /** Le entra una bala que iba hacia `d`: el tronco se dobla en esa dirección. */
  recibe(d, fuerza = 1) { this.golpe = 1; this.golpeF = Math.min(1.7, fuerza); const G = this.raiz.rotation.y; if (!d) { this.golpeDel = 1; this.golpeLado = Math.random() < 0.5 ? -0.6 : 0.6; return; } this.golpeDel = -(d.x * Math.sin(G) + d.z * Math.cos(G)); this.golpeLado = -d.x * Math.cos(G) + d.z * Math.sin(G) + (Math.random() - 0.5) * 0.5; }
  mueve(x, z) { if (!this.base) return; this.base.p.x += x; this.base.p.z += z; }
  muere() { if (this.gl) { this.gl.cargador.visible = true; this.gl.cargador.position.set(0, 0, 0); this.gl.nuevo.visible = false; this.gl.corredera.position.z = 0; } this.mx.stopAllAction(); const a = this.mx.clipAction(this.b.clips.muere); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.reset().setEffectiveWeight(1).play(); this.rel = this.h.RightHand.matrixWorld.clone(); const [q, p] = giroDe(this.rel); this.rel = new M4().compose(p, q, U).invert().multiply(this.gArma); }
  /** Cae, se queda apoyado en el suelo (la animación lo hundía unos centímetros) y el fusil se le va de la mano y acaba tumbado a su lado. */
  tickMuerto(dt, piso = null) { // piso(x, z) = altura del suelo ahí: sobre un bordillo o unos escalones el cuerpo se inclina con ellos, en vez de hundirse
    const R = this.raiz, h = this.h; this.base ??= { p: R.position.clone(), q: R.quaternion.clone(), t: 0 }; const B = this.base; B.t += dt; R.position.copy(B.p); R.quaternion.copy(B.q); this.mx.update(dt); R.updateMatrixWorld(true);
    const c = new V().setFromMatrixPosition(h.Hips.matrixWorld), cab = new V().setFromMatrixPosition(h.Neck.matrixWorld), w = 1 - THREE.MathUtils.smoothstep(c.y - B.p.y, 0.08, 0.5);
    const l = new V(cab.x - c.x, 0, cab.z - c.z).normalize(), P = piso && w > 0 ? [-0.85, 0.75].map((k) => THREE.MathUtils.clamp(Math.max(...[-0.16, 0, 0.16].map((d) => piso(c.x + l.x * k - l.z * d, c.z + l.z * k + l.x * d))) - B.p.y, -0.4, 0.4)) : null; const g = new Q().setFromAxisAngle(new V(-l.z, 0, l.x), (0.06 + (P ? Math.atan((P[1] - P[0]) / 1.6) : 0)) * w); R.quaternion.premultiply(g); R.position.sub(c).applyQuaternion(g).add(c); R.position.y += (0.08 + (P ? P[0] + (P[1] - P[0]) * 0.53 : 0)) * w; R.updateMatrixWorld(true);
    if (!B.cae) {
      const [q, p] = giroDe(h.RightHand.matrixWorld); this.gArma.compose(p, q, U).multiply(this.rel);
      if (w > 0.9 || B.t > 2.2) { // de lado: su eje x mira al cielo y el cañón queda en horizontal
        const p0 = new V(), q0 = new Q(), e = new V(); this.gArma.decompose(p0, q0, e); const f = new V(...this.pp.largo).applyQuaternion(q0); f.y = 0; if (f.lengthSq() < 0.05) f.copy(l); f.normalize(); const x = new V(0, 1, 0), z = new M4().makeBasis(x, f, new V().crossVectors(x, f)), loc = new M4().makeBasis(new V(1, 0, 0), new V(...this.pp.largo).normalize(), new V().crossVectors(new V(1, 0, 0), new V(...this.pp.largo).normalize()));
        const lado = p.clone().sub(c); lado.addScaledVector(l, -lado.dot(l)).setY(0).normalize(); const p1 = p.clone().addScaledVector(lado, 0.3); p1.y = (piso ? piso(p1.x, p1.z) : B.p.y) + this.pp.alto; B.cae = { t: 0, p0, q0, p1, q1: new Q().setFromRotationMatrix(z.multiply(loc.invert())) };
      }
    } else { const k = B.cae; k.t = Math.min(1, k.t + dt / 0.38); const a = k.t; this.gArma.compose(new V(THREE.MathUtils.lerp(k.p0.x, k.p1.x, a), THREE.MathUtils.lerp(k.p0.y, k.p1.y, a * a), THREE.MathUtils.lerp(k.p0.z, k.p1.z, a)), new Q().slerpQuaternions(k.q0, k.q1, a), U); }
    this.ponArma(this.gArma);
  }
}
// Puntos del fusil en su propio espacio, en metros: el modelo lo trae inclinado 21° (medido en pruebas/soldado.js)
const TUMBADO = 0.372, LARGO = [0, 0.363, 0.932], CULATA = [0, -0.05, -0.255], BOCA = [0, 0.244, 0.396], POZO = [0.03, 0.07, 0.2];
export const HOMBRO = { der: -0.085, del: 0.09, arr: 0.085 };
// La pistola tiene su propio espacio: cañón hacia -z, arriba +y, en metros
const PUNTOS = { fusil: { boca: BOCA, largo: LARGO, alto: 0.035 }, pistola: { boca: [0, 0.048, -0.148], largo: [0, 0, -1], alto: 0.017 } };
const PUNO = { Thumb: [0, 0.35, 0.45], Index: [0.3, 0.75, 0.6], Middle: [0.25, 0.8, 0.6], Ring: [0.15, 0.7, 0.5], Pinky: [0.2, 0.85, 0.6] }; // cuánto se dobla de más cada falange al coger el cargador
const P9 = new V(), SUELTA = 0.08, METE = [0.5, 0.66], COGE = [0.026, -0.05, 0.034]; // recarga, en tanto por uno: cuándo cae el gastado y entre qué momentos entra el nuevo; y dónde lo coge la mano, respecto a cómo abraza la empuñadura
const POZO9 = [-0.95, 0.3126], MIRAS = 0.0643; // hacia dónde sale el cargador (y, z) y altura de las miras
export const OJO = { del: 0.1, arr: 0.1, brazos: 0.4 }, GUARDIA = { del: 0.27, arr: -0.2, baja: 0.85 };
