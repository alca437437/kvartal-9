// Herramientas con las que se construye el mapa: azar fijo, letreros pintados, cajas con textura en metros y piezas sólidas.
import * as THREE from 'three';
import { ponCantos } from './relieve.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { texturas, piezas, vestir } from './carga.js';
import { Lotes } from './lotes.js';
import { Mundo } from './fisica.js';
import { calcula, halos } from './noche.js';

const V = THREE.Vector3;
let semilla = 7, propias = null;
export const az = () => { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }; // azar fijo: el barrio es siempre el mismo
/** Cambia el barrio que va a salir. Las mismas semillas dan los mismos mapas. */
export const siembra = (s) => { semilla = 1 + (Math.abs(Math.floor(s)) % 2147483645); };
/** Otro azar fijo aparte: lo que se añade con él no mueve lo que ya estaba puesto con `az`. */
export const azar = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
export const entre = (a, b) => a + az() * (b - a), uno = (l) => l[Math.floor(az() * l.length)];
export const M = (x, y, z, giro = 0, e = 1) => new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), giro), Array.isArray(e) ? new V(...e) : new V(e, e, e));

export function lienzo(w, h, pinta, transparente = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); pinta(g, w, h);
  const t = new THREE.CanvasTexture(c); propias?.push(t); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, transparent: transparente, ...(transparente ? { depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 } : {}) });
}
export const desgaste = (g, w, h, n = 260) => {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${az() < 0.5 ? '40,30,24' : '210,212,210'},${az() * 0.2})`; g.fillRect(az() * w, az() * h, az() * 14, az() * 5); }
  for (let i = 0; i < n / 14; i++) { const x = az() * w, l = h * (0.2 + az() * 0.8), d = g.createLinearGradient(0, 0, 0, l); d.addColorStop(0, `rgba(46,36,28,${az() * 0.35})`); d.addColorStop(1, 'rgba(46,36,28,0)'); g.fillStyle = d; g.fillRect(x, 0, 2 + az() * w * 0.012, l); }
};
export const rotulo = (txt, fondo, tinta, w = 1024, h = 192) => lienzo(w, h, (g) => {
  g.fillStyle = fondo; g.fillRect(0, 0, w, h); g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle';
  let px = h * 0.68; do { g.font = `700 ${px}px Bahnschrift, "Arial Narrow", Arial, sans-serif`; px -= 4; } while (g.measureText(txt).width > w * 0.9);
  g.fillText(txt, w / 2, h / 2 + 4); desgaste(g, w, h);
});
export const pintada = (txt, color, giro = -0.05) => lienzo(1024, 256, (g, w, h) => {
  g.translate(w / 2, h / 2); g.rotate(giro); g.font = 'italic 700 132px "Segoe Print", "Comic Sans MS", cursive';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.globalAlpha = 0.82; g.fillText(txt, 0, 0);
  for (let i = 0; i < 9; i++) g.fillRect((az() - 0.5) * w * 0.7, 20, 3 + az() * 3, az() * 80);
}, true);

let MAT = null; // los materiales de obra son los mismos en todos los mapas: así cambiar de barrio no recompila nada
export class Obra {
  constructor(escena) { this.raiz = escena; this.escena = new THREE.Group(); this.escena.name = 'mapa'; escena.add(this.escena); this.techados = []; this.propias = []; this.mundo = new Mundo(); this.lotes = new Lotes(); this.monton = new Map(); this.lamparas = []; this.botes = []; this.dentro = []; this.techosPortal = []; // `dentro`: botín que no cuenta para repartir la decoración
    const std = (o) => new THREE.MeshStandardMaterial(o), tex = (k, color = 0xffffff, ex = {}, v = {}) => vestir(std({ ...texturas[k], color, roughness: 1, ...ex }), v);
    this.std = std; this.tex = tex;
    this.mat = MAT ??= { nieve: std({ ...texturas.nieve, color: 0xe4e6e9, roughness: 1 }), acera: tex('acera', 0xb4b7ba, {}, { nieve: 0.75 }), hormigon: tex('hormigon', 0xa9aaa8), placas: tex('placas', 0xc2c0b8), yeso: tex('yeso2', 0xd8d2c2, {}, { muro: true }), yesoV: tex('yeso2', 0xb9c4b4, {}, { muro: true }), yesoO: tex('yeso2', 0xd2bd92, {}, { muro: true }), yesoIn: tex('yeso', 0xc9c6bb, {}, { nieve: 0, relieve: 'pintura' }),
      ladrillo: tex('ladrillo', 0xb5a398), chapa: tex('chapa', 0x9aa09c, { metalness: 0.35 }), techo: std({ ...texturas.asfalto2, color: 0x6a6b6c, roughness: 1 }), sueloIn: tex('acera', 0x8f8d88, {}, { nieve: 0 }), hormigonIn: tex('grano', 0x9b9a96, {}, { nieve: 0 }),
      negro: std({ color: 0x17191b, roughness: 0.8 }), acero: vestir(std({ color: 0x5b6164, roughness: 0.5, metalness: 0.75 }), {}), madera: std({ color: 0x6d5a45, roughness: 0.9 }), tablas: tex('tarima', 0xa89a88, {}, { nieve: 0.7 }), porton: tex('chapa', 0xc8ccc8, { metalness: 0.2 }, { nieve: 0 }), chapaV: tex('chapa', 0x7f8f86, { metalness: 0.25 }), saco: tex('saco', 0xab9c74, {}, { nieve: 0.55 }), cristal: std({ color: 0x10161b, roughness: 0.1, metalness: 0.5, envMapIntensity: 1.4 }), blanco: std({ color: 0xe6e6e2, roughness: 0.45 }) };
  }
  /** De aquí en adelante, los letreros que se pinten son solo de este mapa y se tiran con él. */
  firma(si = true) { propias = si ? this.propias : null; }
  /** Quita el mapa de la escena y suelta lo que era solo suyo. Las piezas, los materiales y los árboles se quedan para el siguiente. */
  desmontar() {
    this.raiz.remove(this.escena); this.escena.traverse((n) => { if (n.isInstancedMesh) n.dispose(); else if (n.isMesh) n.geometry.dispose(); else if (n.isLight) n.dispose(); });
    for (const t of this.propias) t.dispose(); this.propias = []; this.alSoltar?.();
  }
  pon(m, g) { if (!this.monton.has(m)) this.monton.set(m, []); this.monton.get(m).push(g); }
  /** Caja visible con UV en metros. `esc` = metros por repetición. */
  caja(m, x, y, z, w, h, d, { giro = 0, esc = 3, base = null } = {}) {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), [a, b] = ax > 0.5 ? [d, h] : ay > 0.5 ? [w, d] : [w, h]; uv.setXY(i, (uv.getX(i) * a) / esc + x * 0.13, (uv.getY(i) * b) / esc + z * 0.07); }
    const mt = M(x, y, z, giro); if (base) mt.premultiply(base); this.pon(m, g.applyMatrix4(mt)); return g;
  }
  /** Muro: visible y sólido, dado por sus esquinas. */
  muro(m, x0, x1, y0, y1, z0, z1, op = {}) {
    const g = this.caja(m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, op); if (!op.base && !op.giro) (this.muros ??= []).push({ g, b: [x0, x1, y0, y1, z0, z1] }); this.mundo.caja((x0 + x1) / 2, (z0 + z1) / 2, y0, y1, (x1 - x0) / 2, (z1 - z0) / 2, { mat: op.fis });
  }
  cartel(m, x, y, z, w, h, giro, base = null) { const mt = M(x, y, z, giro); if (base) mt.premultiply(base); const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h).applyMatrix4(mt), m); o.receiveShadow = true; this.escena.add(o); this.lotes.suelta(o); return o; }
  atrezo(id, filtro, x, z, giro = 0, { y = 0, e = 1, fis = 'hormigon', solido = true, alto = null, marca = true, viste = {}, color = null, lejos = 0 } = {}) {
    this.lotes.modelo(id, filtro, M(x, y, z, giro, e), viste, { color, lejos }); const s = piezas(id, filtro).medidas;
    if (solido) this.mundo.caja(x, z, y, y + (alto ?? s.y * e), (s.x * e) / 2, (s.z * e) / 2, { giro, mat: fis, marca });
  }
  /** Cajas sólidas en coordenadas de un objeto girado: [x0, x1, y0, y1, z0, z1, material?] */
  solidos(x, z, giro, lista, y = 0) {
    const c = Math.cos(giro), s = Math.sin(giro);
    for (const [x0, x1, y0, y1, z0, z1, mat = 'metal', marca = false] of lista) { const lx = (x0 + x1) / 2, lz = (z0 + z1) / 2; this.mundo.caja(x + lx * c + lz * s, z - lx * s + lz * c, y + y0, y + y1, (x1 - x0) / 2, (z1 - z0) / 2, { giro, mat, marca }); }
  }
  /** Punto del mundo para una posición local de un objeto girado. */
  local(x, z, giro, lx, lz) { return [x + lx * Math.cos(giro) + lz * Math.sin(giro), z - lx * Math.sin(giro) + lz * Math.cos(giro)]; }
  piso(x, z) { return this.mundo.suelo(x, z, -0.2); }
  bote(id, filtro, x, z, giro, nombre, tabla, op = {}) {
    const y = op.y ?? this.piso(x, z), s = piezas(id, filtro).medidas;
    this.lotes.modelo(id, filtro, M(x, y, z, giro), { nieve: op.dentro ? 0 : 0.8 }); if (op.solido !== false) this.mundo.caja(x, z, y, y + s.y, s.x / 2, s.z / 2, { giro, mat: op.fis || 'madera' });
    this.botes.push({ pos: new V(x, y + s.y * 0.7, z), nombre, tabla });
  }
  /** La luz de la calle: lo que echan las ventanas, las farolas y los apliques sobre todo lo demás. */
  anochece(alturas) { const f = this.farolas || [], a = this.otras || []; this.luces = calcula(this.lotes, alturas, f, a); const h = [...f, ...a.filter((q) => q.tam)]; if (h.length) halos(this.escena, h); }
  /** Esquinas al aire de los muros: las que no tocan a otro muro, y el borde de arriba. Ahí el relieve muerde la silueta. */
  esquinas() {
    const l = this.muros || [], dentro = (x, y, z, yo) => l.some(({ b }) => b !== yo && x > b[0] - 0.005 && x < b[1] + 0.005 && y > b[2] - 0.005 && y < b[3] + 0.005 && z > b[4] - 0.005 && z < b[5] + 0.005);
    for (const { g, b } of l) { const p = g.attributes.position, n = g.attributes.normal, y = (b[2] + b[3]) / 2; if (b[3] - b[2] < 0.6) continue; ponCantos(g, (i) => { const nx = n.getX(i), nz = n.getZ(i); if (Math.abs(n.getY(i)) > 0.5) return null; const tx = nz, tz = -nx, [c0, c1] = Math.abs(tx) > 0.5 ? [b[0], b[1]] : [b[4], b[5]], s = tx + tz, q = Math.abs(tx) > 0.5 ? p.getX(i) : p.getZ(i), cara = Math.abs(nx) > 0.5 ? (nx > 0 ? b[1] : b[0]) : nz > 0 ? b[5] : b[4], libre = (e, d) => { const v = e + d * 0.04, a = cara - (nx + nz) * 0.04; return Math.abs(tx) > 0.5 ? !dentro(v, y, a, b) : !dentro(a, y, v, b); }; if (c1 - c0 < 0.5) return null; const [m, M1] = [libre(c0, -1) ? q - c0 : null, libre(c1, 1) ? c1 - q : null]; return s > 0 ? [m, M1, null, null] : [M1, m, null, null]; }); }
    this.muros = null;
  }
  volcar(sinSombra = []) {
    this.esquinas(); for (const gs of this.monton.values()) if (gs.some((g) => g.attributes.canto)) for (const g of gs) if (!g.attributes.canto) ponCantos(g);
    for (const [m, gs] of this.monton) { // por cuadros grandes, para no dibujar lo que queda a la espalda
      const z = new Map(), tris = gs.reduce((s, g) => s + (g.index?.count ?? g.attributes.position.count) / 3, 0), lado = tris < 2500 ? 1e4 : tris < 12000 ? 90 : 45; for (const g of gs) { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new V()), k = Math.floor(c.x / lado + 0.5) + ',' + Math.floor(c.z / lado + 0.5); if (!z.has(k)) z.set(k, []); z.get(k).push(g); }
      for (const l of z.values()) { const o = new THREE.Mesh(mergeGeometries(l), m); o.castShadow = !sinSombra.includes(m); o.receiveShadow = true; this.escena.add(o); this.lotes.suelta(o); }
    }
    this.monton.clear(); this.lotes.volcar(this.escena);
  }
}
