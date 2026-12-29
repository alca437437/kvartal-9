// Dibuja solo lo que se ve. Cada pieza del barrio es un único lote (InstancedMesh) por imagen, y en él solo entran los ejemplares que caben
// en la vista, no están tapados por un bloque y no quedan demasiado lejos; cada uno con el detalle que pide su tamaño en pantalla.
// Hay tres repartos: el de la vista, el de las sombras y el del tubo de la mira.
import * as THREE from 'three';
import { piezas, vestir } from './carga.js';

const HOLGURA = 0.35, GIRO = 0.085, MARGEN = 0.1; // lo que se puede mover (m) y girar (rad) la cámara sin repartir otra vez, y lo que se abre de más el ángulo
const ERROR = 1.1, ERROR_SOMBRA = 0.025, NIVELES = 4; // píxeles (y metros, en las sombras) que puede desviarse un nivel de detalle
const O = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), mI = new THREE.Matrix4(), Q = new THREE.Quaternion();
const caja8 = new Float32Array(24);
class Reparto {
  constructor(escena, nombre) { this.g = new THREE.Group(); this.g.name = nombre; this.g.updateMatrixWorld = () => {}; this.g.visible = false; escena.add(this.g); this.m = []; this.sueltas = null; }
  malla(f, k) {
    const j = f.id * NIVELES + k; if (this.m[j]) return this.m[j]; const im = new THREE.InstancedMesh(k ? f.lod[k - 1].geo : f.geo, f.mat, f.n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (f.col) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(f.n * 3), 3); im.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    im.renderOrder = f.mat.userData.orden || 0; im.frustumCulled = false; im.matrixAutoUpdate = false; im.boundingSphere = new THREE.Sphere(); im.receiveShadow = this.g.name !== 'sombra'; im.castShadow = this.g.name === 'sombra'; im.count = 0; im.visible = false; im.firma = 0; im.nueva = 0; im.cerca = 0; this.g.add(im); return (this.m[j] = im);
  }
}

const hechos = new WeakMap(); // niveles de detalle ya calculados, por índice de triángulos: sirven para el mapa siguiente y para las piezas que solo cambian en la luz
export class Lotes {
  constructor() { this.l = new Map(); this.cajas = []; this.sueltas = []; this.f = []; this.version = 0; }
  /** op: color ([r,g,b]), lejos (metros a los que deja de verse) */
  mete(clave, geo, mat, matriz, sombra = true, { color = null, lejos = 0 } = {}) {
    const k = clave + '|' + sombra; if (!this.l.has(k)) this.l.set(k, { geo, mat, m: [], c: null, lej: [], sombra });
    const l = this.l.get(k); if (color) { l.c ??= []; l.c[l.m.length] = color; } l.m.push(matriz); l.lej.push(lejos);
  }
  modelo(id, filtro, matriz, vestido = null, op = {}) { piezas(id, filtro).forEach((p, i) => this.mete(`${id}/${filtro || ''}/${i}/${vestido ? JSON.stringify(vestido) : ''}`, p.geo, vestido ? vestir(p.mat, vestido) : p.mat, matriz, op.sombra ?? true, op)); }
  /** Volumen macizo que tapa lo que hay detrás: caja apoyada en el suelo, en coordenadas de `base`. Se encoge un poco para que valga aunque la cámara se mueva. */
  nucleo(base, x0, x1, z0, z1, alto) {
    const g = HOLGURA + 0.1, p = new THREE.Vector3((x0 + x1) / 2, 0, (z0 + z1) / 2).applyMatrix4(base), e = base.elements, l = Math.hypot(e[0], e[2]); if (x1 - x0 < 3 || Math.abs(z1 - z0) < 3 || alto < 2.5) return;
    this.cajas.push({ x: p.x, z: p.z, c: e[0] / l, s: e[2] / l, hx: (x1 - x0) / 2 - g, hz: Math.abs(z1 - z0) / 2 - g, y: alto - g });
  }
  /** Una malla fija que no se repite (muros, carteles): entra o no entera. */
  suelta(m) { m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); m.updateMatrixWorld(true); m.matrixAutoUpdate = false; m.frustumCulled = false; const s = m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld), q = new Float32Array(24); esquinas(m.geometry.boundingBox, m.matrixWorld.elements, q, 0); m.cerca = 0; this.sueltas.push({ m, x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius, q, da: m.castShadow, v: [false, false, false] }); }
  volcar(escena) {
    for (const [clave, { geo, mat, m, c, lej, sombra }] of this.l) {
      if (!geo.boundingBox) geo.computeBoundingBox(); if (!geo.boundingSphere) geo.computeBoundingSphere(); const n = m.length, bs = geo.boundingSphere, f = { id: this.f.length, clave, geo, mat, n, sombra, m: new Float32Array(n * 16), q: new Float32Array(n * 24), e: new Float32Array(n * 6), col: c ? new Float32Array(n * 3).fill(1) : null, lod: [], tris: (geo.index ? geo.index.count : geo.attributes.position.count) / 3 };
      m.forEach((x, i) => { x.toArray(f.m, i * 16); const k = x.getMaxScaleOnAxis(), r = bs.radius * k; O.copy(bs.center).applyMatrix4(x); const l = lej[i] ? lej[i] * 1.3 : Math.min(400, Math.max(r < 0.15 ? 30 : 48, r * 120)); f.e.set([O.x, O.y, O.z, r, l, k], i * 6); esquinas(geo.boundingBox, x.elements, f.q, i * 24); if (c?.[i]) f.col.set(c[i], i * 3); });
      this.f.push(f);
    }
    // zonas de 14 m: si un bloque tapa la zona entera, o no la toca, no hace falta mirar pieza a pieza
    const zonas = new Map(); for (const f of this.f) { f.zona = new Uint16Array(f.n); for (let i = 0; i < f.n; i++) { const k = [0, 1, 2].map((a) => Math.floor(f.e[i * 6 + a] / (a === 1 ? 9 : 14))).join(); let z = zonas.get(k); if (!z) zonas.set(k, (z = { id: zonas.size, b: new THREE.Box3() })); f.zona[i] = z.id; for (let j = 0; j < 24; j += 3) z.b.expandByPoint(O.set(f.q[i * 24 + j], f.q[i * 24 + j + 1], f.q[i * 24 + j + 2])); } }
    this.zonas = [...zonas.values()].map(({ b }) => { const q = new Float32Array(24); esquinas(b, new THREE.Matrix4().elements, q, 0); const s = b.getBoundingSphere(new THREE.Sphere()); return { x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius, q }; }); this.como = new Uint8Array(this.zonas.length);
    this.l.clear(); this.vista = new Reparto(escena, 'vista'); this.sombra = new Reparto(escena, 'sombra'); this.tubo = new Reparto(escena, 'tubo'); for (const f of this.f) this.vista.malla(f, 0); this.niveles();
  }
  /** Los niveles de detalle se calculan aparte (en otro hilo) al cargar: menos triángulos sobre los mismos vértices, con el error medido en metros. */
  niveles() {
    const geos = new Map(); const monta = (geo, niveles) => niveles.map(({ indice, error }) => { const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.setIndex(indice); g.boundingBox = geo.boundingBox; g.boundingSphere = geo.boundingSphere; return { geo: g, error }; });
    for (const f of this.f) if (f.geo.index && f.tris > 350 && !f.geo.userData.sinLod) { const k = f.geo.index; if (hechos.has(k)) { f.lod = f.geo.userData.lod ??= monta(f.geo, hechos.get(k)); continue; } if (!geos.has(k)) geos.set(k, []); geos.get(k).push(f); }
    const l = [...geos]; if (!l.length) { this.pendientes = 0; this.version++; return; } const w = new Worker('src/detalle.js', { type: 'module' }); this.pendientes = l.length; const fin = () => { w.terminate(); this.version++; this.pendientes = 0; };
    w.onerror = (e) => { console.warn('Sin niveles de detalle:', e.message); fin(); };
    w.onmessage = ({ data: { i, niveles } }) => { const [k, fs] = l[i], n = fs[0].geo.attributes.position.count, q = niveles.map(({ indice, error }) => ({ indice: new THREE.BufferAttribute(n < 65536 ? new Uint16Array(indice) : indice, 1), error })); hechos.set(k, q); for (const f of fs) f.lod = f.geo.userData.lod ??= monta(f.geo, q); if (!--this.pendientes) fin(); };
    l.forEach(([, [{ geo: g }]], i) => { const plano = (a, n) => { const r = new Float32Array(a.count * n); for (let j = 0; j < a.count; j++) { r[j * n] = a.getX(j); r[j * n + 1] = a.getY(j); if (n > 2) r[j * n + 2] = a.getZ(j); } return r; }, a = g.attributes; const p = plano(a.position, 3), n = plano(a.normal, 3), u = a.uv ? plano(a.uv, 2) : null, ix = new Uint32Array(g.index.array); w.postMessage({ i, p, n, u, ix }, [p.buffer, n.buffer, ix.buffer, ...(u ? [u.buffer] : [])]); });
  }
  /** Cámara de un reparto: ejes, aperturas y bloques que pueden tapar algo. */
  ojo(cam, margen) {
    const e = cam.matrixWorld.elements, t = Math.tan((cam.fov * Math.PI) / 360); O.set(e[12], e[13], e[14]); X.set(e[0], e[1], e[2]); Y.set(e[4], e[5], e[6]); Z.set(-e[8], -e[9], -e[10]); const ax = Math.min(1.55, Math.atan(t * cam.aspect) + margen), ay = Math.min(1.55, Math.atan(t) + margen);
    const v = { px: O.x, py: O.y, pz: O.z, cx: Math.cos(ax), sx: Math.sin(ax), cy: Math.cos(ay), sy: Math.sin(ay), t, tapan: this.tapan(O.x, O.y, O.z) }; return v;
  }
  tapan(x, y, z) {
    const l = []; for (const b of this.cajas) { const dx = x - b.x, dz = z - b.z, lx = dx * b.c + dz * b.s, lz = dz * b.c - dx * b.s; if (Math.abs(lx) < b.hx && Math.abs(lz) < b.hz && y < b.y) continue; const d = Math.hypot(Math.max(0, Math.abs(lx) - b.hx), Math.max(0, Math.abs(lz) - b.hz)); l.push({ b, lx, lz, y, k: Math.max(b.hx, b.hz) / (d + 2) }); }
    return l.sort((a, b) => b.k - a.k).slice(0, 16);
  }
  /** ¿Lo tapa entero un solo bloque? La sombra de una caja vista desde un punto es convexa: si caen dentro las ocho esquinas, cae todo. */
  oculto(tapan, cx, cy, cz, q, i) { for (const o of tapan) { if (!corta(o, cx, cy, cz)) continue; let k = 0; while (k < 24 && corta(o, q[i + k], q[i + k + 1], q[i + k + 2])) k += 3; if (k === 24) return true; } return false; }
  zona(tapan, z) { let algo = 1; for (const o of tapan) { let k = +corta(o, z.x, z.y, z.z); for (let j = 0; j < 24; j += 3) k += +corta(o, z.q[j], z.q[j + 1], z.q[j + 2]); if (k === 9) return 0; if (k) algo = 2; } return algo; }
  /** Rellena un reparto. n = 0 vista, 1 sombra, 2 tubo. acepta(x,y,z,r) → distancia, o −1 si no entra. */
  reparte(R, n, v, acepta, kp) {
    const cols = this.version; for (const im of R.m) if (im) { im.nueva = 0; im.h = 2166136261; im.cerca = 1e9; }
    let hay = 0; const como = this.como; // 0 no se ve, 1 se ve, 2 a medias
    this.zonas.forEach((q, i) => { const dx = q.x - v.px, dy = q.y - v.py, dz = q.z - v.pz, d = Math.hypot(dx, dy, dz); como[i] = acepta(dx, dy, dz, q.r, d, 1e9) < 0 && d > q.r + 24 ? 0 : n === 1 ? 1 : d < q.r + 1 ? 2 : this.zona(v.tapan, q); });
    for (const f of this.f) {
      if (n === 1 && !f.sombra) continue; const e = f.e;
      for (let i = 0, j = 0; i < f.n; i++, j += 6) {
        const zo = como[f.zona[i]]; if (!zo) continue;
        const x = e[j], y = e[j + 1], z = e[j + 2], r = e[j + 3], dx = x - v.px, dy = y - v.py, dz = z - v.pz, l = e[j + 4] + r, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l * l) continue;
        const d = acepta(dx, dy, dz, r, Math.sqrt(d2), l); if (d < 0) continue; if (zo === 2 && d > r + 1 && this.oculto(v.tapan, x, y, z, f.q, i * 24)) continue;
        let k = 0; const lim = kp ? (Math.max(0.4, d - r) / kp) * ERROR : ERROR_SOMBRA; while (k < f.lod.length && f.lod[k].error * e[j + 5] < lim) k++;
        const im = R.m[f.id * NIVELES + k] || R.malla(f, k); if (!im.nueva) { im.h = 2166136261; im.cerca = 1e9; } const c = im.nueva++; im.h = Math.imul(im.h ^ (i + 1), 16777619); if (im.lista === undefined) im.lista = new Uint16Array(f.n); im.lista[c] = i; if (d - r < im.cerca) im.cerca = d - r; hay++;
      }
    }
    for (let j = 0; j < R.m.length; j++) { const im = R.m[j]; if (!im) continue; const c = im.nueva; im.visible = c > 0; im.count = c; if (!c || (im.h === im.firma && im.antes === c)) continue; im.firma = im.h; im.antes = c;
      const f = this.f[(j / NIVELES) | 0], a = im.instanceMatrix; for (let q = 0; q < c; q++) { const s = im.lista[q] * 16; for (let t = 0; t < 16; t++) a.array[q * 16 + t] = f.m[s + t]; } a.clearUpdateRanges(); a.addUpdateRange(0, c * 16); a.needsUpdate = true;
      if (f.col) { const b = im.instanceColor; for (let q = 0; q < c; q++) { const s = im.lista[q] * 3; b.array[q * 3] = f.col[s]; b.array[q * 3 + 1] = f.col[s + 1]; b.array[q * 3 + 2] = f.col[s + 2]; } b.clearUpdateRanges(); b.addUpdateRange(0, c * 3); b.needsUpdate = true; } }
    for (const s of this.sueltas) { if (n === 1 && !s.da) { s.v[1] = false; continue; } const dx = s.x - v.px, dy = s.y - v.py, dz = s.z - v.pz, dd = Math.hypot(dx, dy, dz), d = acepta(dx, dy, dz, s.r, dd, 400); s.v[n] = d >= 0 && (n === 1 || d < s.r + 1 || !this.oculto(v.tapan, s.x, s.y, s.z, s.q, 0)); if (!n) s.m.cerca = Math.max(0, dd - s.r); }
    R.v = v; R.version = cols; R.hay = hay;
  }
  /** Vista principal. mira = datos de la óptica al apuntar: lo que tapa su tubo no se dibuja fuera, y lo pequeño y lejano, borroso alrededor, tampoco. */
  tick(cam, alto, mira = null) {
    const R = this.vista, q = R.q ??= new THREE.Quaternion(9, 0, 0, 0), e = cam.matrixWorld.elements; Q.setFromRotationMatrix(mI.extractRotation(cam.matrixWorld)); const p = R.v, giro = 2 * Math.acos(Math.min(1, Math.abs(Q.dot(q))));
    if (!p || R.version !== this.version || mira || R.mira || giro > GIRO || cam.fov > R.fov + 0.6 || cam.fov < R.fov - 5 || R.alto !== alto || R.asp !== cam.aspect || Math.hypot(e[12] - p.px, e[13] - p.py, e[14] - p.pz) > HOLGURA) {
      const v = this.ojo(cam, mira ? 0.02 : MARGEN), kp = alto / (2 * v.t), ex = mira?.eje; q.copy(Q); this.ejes = [X.x, X.y, X.z, Y.x, Y.y, Y.z, Z.x, Z.y, Z.z]; R.fov = cam.fov; R.alto = alto; R.asp = cam.aspect; R.mira = !!mira;
      this.reparte(R, 0, v, (x, y, z, r, d, l) => { const f = x * Z.x + y * Z.y + z * Z.z; if (Math.abs(x * X.x + y * X.y + z * X.z) * v.cx - f * v.sx > r || Math.abs(x * Y.x + y * Y.y + z * Y.z) * v.cy - f * v.sy > r) return -1; if (ex && d - r > 6) { if (d - r > l * 0.6) return -1; const a = Math.acos(Math.min(1, (x * ex.x + y * ex.y + z * ex.z) / d)); if (a + Math.asin(Math.min(1, r / d)) < mira.tapa) return -1; } return d; }, mira ? kp * 0.5 : kp);
    }
    this.modo(0);
  }
  /** Lo que da sombra alrededor del jugador. Se rehace solo cuando se mueve la zona de sombras. */
  sombras(luz) {
    const c = luz.shadow.camera, R = this.sombra, p = luz.target.position; if (!R.v || R.version !== this.version || R.x !== p.x || R.z !== p.z) { R.x = p.x; R.z = p.z; const e = c.matrixWorld.elements, a = [e[0], e[1], e[2]], b = [e[4], e[5], e[6]], s = c.right;
      this.reparte(R, 1, { px: p.x, py: p.y, pz: p.z }, (x, y, z, r, d) => (r < 0.12 && d > 22 || Math.abs(x * a[0] + y * a[1] + z * a[2]) > s + r || Math.abs(x * b[0] + y * b[1] + z * b[2]) > s + r ? -1 : d), 0); }
    this.modo(1);
  }
  /** Lo que cabe en el tubo de la mira; `cam` ya es la cámara de la óptica. */
  mirar(cam, alto) { const v = this.ojo(cam, 0.01); this.reparte(this.tubo, 2, v, (x, y, z, r, d) => { const f = x * Z.x + y * Z.y + z * Z.z; return Math.abs(x * X.x + y * X.y + z * X.z) * v.cx - f * v.sx > r || Math.abs(x * Y.x + y * Y.y + z * Y.z) * v.cy - f * v.sy > r ? -1 : d; }, alto / (2 * v.t)); this.modo(2); }
  /** ¿Se ve algo de este bulto (un soldado) desde la vista actual? */
  ve(x, y, z, r) { const v = this.vista.v, dx = x - v.px, dy = y - v.py, dz = z - v.pz, d = Math.hypot(dx, dy, dz), e = this.ejes; if (d < r + 1) return true; if (e && (Math.abs(dx * e[0] + dy * e[1] + dz * e[2]) * v.cx - (dx * e[6] + dy * e[7] + dz * e[8]) * v.sx > r || Math.abs(dx * e[3] + dy * e[4] + dz * e[5]) * v.cy - (dx * e[6] + dy * e[7] + dz * e[8]) * v.sy > r)) return false; for (let k = 0; k < 8; k++) { caja8[k * 3] = x + (k & 1 ? r : -r); caja8[k * 3 + 1] = y + (k & 2 ? r : -r); caja8[k * 3 + 2] = z + (k & 4 ? r : -r); } return !this.oculto(v.tapan, x, y, z, caja8, 0); }
  modo(n) { this.vista.g.visible = n === 0; this.sombra.g.visible = n === 1; this.tubo.g.visible = n === 2; for (const s of this.sueltas) s.m.visible = s.v[n]; }
}
function esquinas(b, e, q, i) { for (let k = 0; k < 8; k++) { const x = k & 1 ? b.max.x : b.min.x, y = k & 2 ? b.max.y : b.min.y, z = k & 4 ? b.max.z : b.min.z; q[i + k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; q[i + k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; q[i + k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } }
/** ¿El tramo de la cámara a este punto entra en la caja? */
function corta(o, x, y, z) {
  const b = o.b, ax = x - b.x, az = z - b.z, dx = ax * b.c + az * b.s - o.lx, dz = az * b.c - ax * b.s - o.lz, dy = y - o.y; let a = 0, c = 1, t0, t1;
  if (Math.abs(dx) < 1e-6) { if (Math.abs(o.lx) > b.hx) return false; } else { t0 = (-b.hx - o.lx) / dx; t1 = (b.hx - o.lx) / dx; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; } if (t0 > a) a = t0; if (t1 < c) c = t1; if (a > c) return false; }
  if (Math.abs(dz) < 1e-6) { if (Math.abs(o.lz) > b.hz) return false; } else { t0 = (-b.hz - o.lz) / dz; t1 = (b.hz - o.lz) / dz; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; } if (t0 > a) a = t0; if (t1 < c) c = t1; if (a > c) return false; }
  if (dy > 1e-6) { t1 = (b.y - o.y) / dy; if (t1 < c) c = t1; } else if (dy < -1e-6) { t0 = (b.y - o.y) / dy; if (t0 > a) a = t0; } else if (o.y > b.y) return false; return a <= c;
}
