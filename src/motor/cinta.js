// Una tira de tela con física: puntos unidos que caen, se tensan y se retrasan. Va de un punto a otro que la arrastran; lo que sobra cuelga.
import * as THREE from 'three';
const V = THREE.Vector3, N = 18;
export class Cinta {
  constructor(padre, mat, ancho) {
    this.ancho = ancho; const g = new THREE.PlaneGeometry(1, 1, N - 1, 4); g.setAttribute('antes', g.attributes.position.clone()); this.m = new THREE.Mesh(g, mat); this.m.frustumCulled = false; this.m.castShadow = this.m.receiveShadow = true; this.m.visible = false; padre.add(this.m); this.uv0 = g.attributes.uv.array.slice(); this.p = Array.from({ length: N }, () => new V()); this.a = this.p.map((x) => x.clone()); this.viva = false;
  }
  quita() { this.viva = false; this.m.visible = false; }
  /** a, b = extremos; ea, eb = hacia dónde va el ancho en cada uno; largo = tela que hay entre medias; abajo = la gravedad en este espacio. */
  tick(dt, a, b, ea, eb, largo, abajo, fuera = null) { // fuera(p) = saca un punto de lo que la tela no puede atravesar
    const { p, a: ant } = this; if (!this.viva) { this.viva = true; p.forEach((x, i) => { x.lerpVectors(a, b, i / (N - 1)); ant[i].copy(x); }); } const L = Math.max(largo, a.distanceTo(b)) / (N - 1), n = Math.min(4, Math.max(1, Math.ceil(dt / 0.006))), h = dt / n, v = new V(), roce = Math.exp(-5 * h);
    for (let s = 0; s < n; s++) { for (let i = 1; i < N - 1; i++) { v.copy(p[i]).sub(ant[i]).multiplyScalar(roce); ant[i].copy(p[i]); p[i].add(v).addScaledVector(abajo, 9.8 * h * h); } p[0].copy(a); p[N - 1].copy(b); for (let k = 0; k < 14; k++) for (let i = 0; i < N - 1; i++) { v.copy(p[i + 1]).sub(p[i]); const d = v.length(); if (d < 1e-7) continue; const e = (d - L) / d, x = i === 0 ? 0 : i === N - 2 ? 1 : 0.5; p[i].addScaledVector(v, e * x); p[i + 1].addScaledVector(v, -e * (1 - x)); p[0].copy(a); p[N - 1].copy(b); } if (fuera) for (let i = 1; i < N - 1; i++) fuera(p[i]); }
    const nace = !this.m.visible, g = this.m.geometry.attributes; g.antes.array.set(g.position.array); g.antes.needsUpdate = true; const w = new V(), t = new V(), o = new V(); for (let i = 0; i < N; i++) { const u = i / (N - 1); t.copy(p[Math.min(N - 1, i + 1)]).sub(p[Math.max(0, i - 1)]).normalize(); w.copy(ea).lerp(eb, u); { const k = THREE.MathUtils.smoothstep(Math.min(u, 1 - u), 0, 0.3); w.addScaledVector(t, -w.dot(t) * k); w.normalize(); } /* en los extremos el canto sigue al vendaje y al rollo; si no, asoma una esquina */ for (let j = 0; j < 5; j++) { const s = j / 4 - 0.5; o.copy(p[i]).addScaledVector(w, s * this.ancho * (1 - 0.1 * Math.sin(u * Math.PI))); g.position.setXYZ(j * N + i, o.x, o.y, o.z); g.uv.setXY(j * N + i, (i * L) / 0.03, j / 4); } } g.position.needsUpdate = g.uv.needsUpdate = true; if (nace) g.antes.array.set(g.position.array); this.m.geometry.computeVertexNormals(); this.m.visible = true;
  }
}
