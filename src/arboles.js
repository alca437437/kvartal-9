// Los árboles reales del barrio: cinco especies hechas rama a rama (ramaje.js), con cuatro niveles de detalle que se reparten según lo cerca que estés.
import * as THREE from 'three';
import { texturas, vestir } from './carga.js';
import { M, az, entre } from './taller.js';
import { ESPECIES, esqueleto, mallas, matHilos, matSombra, conViento, uVi, NIVELES } from './ramaje.js';

const LIM = [13, 34, 74], nivel = (l) => (l < LIM[0] ? 0 : l < LIM[1] ? 1 : l < LIM[2] ? 2 : 3);
const TIPOS = [['tilo', 11], ['tilo', 23], ['arce', 7], ['arce', 31], ['castano', 5], ['abedul', 3], ['abedul', 17], ['chopo', 9]];
// la especie sale del sitio, no del azar del mapa: así las hileras son del mismo árbol, como en una calle plantada de una vez
const manda = (x, z) => { const n = Math.sin(x * 0.031 + 1.7) + Math.sin(z * 0.043 + x * 0.012) + 0.6 * Math.sin(x * 0.09 - z * 0.07), h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; const e = h < 0.16 ? Math.floor(h * 31) : n > 1.05 ? 3 : n > 0.25 ? 0 : n > -0.55 ? 1 : n > -1.35 ? 2 : 4; const b = Math.floor(h * 1000) % 2; return [b, 2 + b, 4, 5 + b, 7][Math.min(4, e)]; };
const moldes = []; let madera = {}, sombra = null; // cada especie se construye una vez y vale para todos los mapas
const molde = (k) => moldes[k] ??= (() => { const [t, s] = TIPOS[k], E = ESPECIES[t], esq = esqueleto(E, s); return { E, hilos: matHilos(E.punta), n: Array.from({ length: NIVELES }, (_, n) => mallas(esq, E, n)) }; })();
export class Bosque {
  constructor(escena) { this.escena = escena; this.a = []; this.x = this.z = 1e9; }
  pon(x, z) { if (az() >= 0.6) az(); const giro = az() * 6.28, e = entre(0.8, 1.12); this.a.push({ x, z, k: manda(x, z), m: M(x, -0.04, z, giro, e) }); }
  hacer() {
    const pide = (E) => (madera[E.corteza + E.madera] ??= conViento(vestir(new THREE.MeshStandardMaterial({ ...texturas[E.corteza], color: new THREE.Color(...E.madera), roughness: 1, vertexColors: true }), { nieve: 0.75 }))); sombra ??= matSombra();
    this.g = TIPOS.map((_, k) => { const { E, hilos, n: ni } = molde(k), cab = Math.max(1, this.a.filter((q) => q.k === k).length);
      return ni.map((l, n) => l.map((g, h) => { const im = new THREE.InstancedMesh(g, h ? hilos : pide(E), cab); im.frustumCulled = false; im.castShadow = n < 2; im.receiveShadow = !h && n < 2; im.renderOrder = h ? -NIVELES - 1 + (NIVELES - n) : 0; if (h) { im.customDepthMaterial = sombra; } im.count = 0; im.visible = false; this.escena.add(im); return im; })); });
  }
  ordena(p) { for (const t of this.a) t.l = Math.hypot(t.x - p.x, t.z - p.z); this.a.sort((a, b) => b.l - a.l); } // las ramitas son transparentes: primero las de lejos
  /** Reparte los árboles por distancia; solo cuando te has movido o girado lo bastante. */
  tick(cam, v = null, dt = 0, lotes = null) {
    uVi.value += dt; const p = cam.position, d = cam.getWorldDirection(this.d ??= new THREE.Vector3()); if (v) return this.dos(p, d, v, lotes); if (this.gv?.on) { this.gv.on = false; this.antes = null; } if (this.antes && Math.hypot(p.x - this.x, p.z - this.z) < 0.35 && d.dot(this.antes) > 0.985) return;
    this.x = p.x; this.z = p.z; this.antes = d.clone(); const T = lotes?.tapan(p.x, p.y, p.z) ?? []; const n = this.g.map((q) => q.map(() => 0)), fuera = Math.cos(1.31) * Math.hypot(d.x, d.z) - Math.abs(d.y); this.ordena(p); // los que no caben en la imagen no se dibujan (con margen, y sin contar los cercanos, que dan sombra)
    for (const t of this.a) { const l = t.l; if (l > 230 || (l > 30 && (t.x - p.x) * d.x + (t.z - p.z) * d.z < l * fuera) || (l > LIM[1] && this.tapado(lotes, T, t))) continue; const q = nivel(l), i = n[t.k][q]++; for (const im of this.g[t.k][q]) im.setMatrixAt(i, t.m); }
    this.sube(this.g, n);
  }
  /** Detrás de un bloque. La caja del árbol sale de sus ramas; solo se mira en los que ya no dan sombra. */
  tapado(lotes, T, t) { if (!T.length) return false; t.q ??= (() => { const b = new THREE.Box3(); for (const im of this.g[t.k][2]) { im.geometry.computeBoundingBox(); b.union(im.geometry.boundingBox); } b.applyMatrix4(t.m); const q = []; for (let k = 0; k < 8; k++) q.push(k & 1 ? b.max.x + 1 : b.min.x - 1, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z + 1 : b.min.z - 1); return q; })(); return lotes.oculto(T, t.x, 4, t.z, t.q, 0); }
  sube(g, n) { g.forEach((q, k) => q.forEach((l, v) => l.forEach((im) => { im.count = n[k][v]; im.visible = !!im.count; im.instanceMatrix.needsUpdate = true; }))); }
  /** Apuntando con la óptica hay dos repartos: fuera, sin los que tapa la mira y con menos detalle; dentro del tubo, solo los que caben en él, con el detalle que pide el aumento. */
  dos(p, d, v, lotes) {
    const T = lotes?.tapan(p.x, p.y, p.z) ?? [];
    this.gv ??= { on: false, g: this.g.map((q) => q.map((l) => l.map((im) => { const c = new THREE.InstancedMesh(im.geometry, im.material, im.instanceMatrix.count); c.frustumCulled = false; c.renderOrder = im.renderOrder; c.receiveShadow = im.receiveShadow; c.count = 0; c.visible = false; this.escena.add(c); return c; }))) }; this.gv.on = true;
    const n = this.g.map((q) => q.map(() => 0)), m = this.g.map((q) => q.map(() => 0)), z = v.aumento ** 0.6, e = v.eje; this.ordena(p);
    for (const t of this.a) { const dx = t.x - p.x, dz = t.z - p.z, l = t.l || 1; if (l > 230 || (l > LIM[1] && this.tapado(lotes, T, t))) continue; const a = Math.acos(Math.min(1, (dx * e.x + dz * e.z) / (l * Math.hypot(e.x, e.z)))), r = Math.atan(4.5 / l);
      if (a - r < v.cono) { const q = nivel(l / z), i = m[t.k][q]++; for (const im of this.gv.g[t.k][q]) im.setMatrixAt(i, t.m); }
      if (l > 52 && (a + r < v.tapa || dx * d.x + dz * d.z < -8)) continue; const q = nivel(l / 0.6), i = n[t.k][q]++; for (const im of this.g[t.k][q]) im.setMatrixAt(i, t.m); }
    this.sube(this.g, n); this.sube(this.gv.g, m); this.nv = m; this.ng = n; this.tubo(false);
  }
  tubo(si) { this.g.forEach((q, k) => q.forEach((l, v) => l.forEach((im) => { im.visible = !si && !!this.ng[k][v]; }))); this.gv.g.forEach((q, k) => q.forEach((l, v) => l.forEach((im) => { im.visible = si && !!this.nv[k][v]; }))); }
}
