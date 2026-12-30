// Nieve, humo, chispas, agujeros de bala, trazadoras y casquillos. Todo con reservas fijas: no se crea nada al disparar.
import * as THREE from 'three';
import { Trazadoras } from './trazadoras.js';
import { casquillo } from './sonido.js';
import { LZ, LEE } from './noche.js';
import { Nieve } from './nieve.js';
import { Sangre } from './sangre.js';

const MAX = 1100, V = THREE.Vector3;
/** Dibuja la marca de una bala. Grano propio, bordes rotos y sin círculos perfectos. */
function marca(k) {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), I = x.createImageData(N, N), D = I.data, sm = THREE.MathUtils.smoothstep, ru = (a, s) => 0.5 + 0.22 * Math.sin(a * 3 + s) + 0.16 * Math.sin(a * 7 + s * 2.3) + 0.1 * Math.sin(a * 13 - s) + 0.07 * Math.sin(a * 29 + s * 5);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N * 2 - 1, v = (j + 0.5) / N * 2 - 1, r = Math.hypot(u, v), a = Math.atan2(v, u), g = Math.random(); let q;
    if (k === 'metal') { const h = 0.3 + 0.03 * ru(a, 1), b = 0.52 + 0.12 * ru(a, 4); q = r < h ? [8, 8, 9, 255] : r < b ? [150 + g * 50, 150 + g * 48, 148 + g * 46, 255 * (1 - sm(r, b - 0.08, b))] : [40, 36, 32, 120 * (1 - sm(r, b, 0.98))]; }
    else if (k === 'madera') { const w = Math.hypot(u * 2.1, v * 0.95), b = 0.55 + 0.4 * ru(a, 2); q = r < 0.16 ? [12, 9, 7, 255] : w < b ? [168 + g * 40, 128 + g * 34, 82 + g * 26, 235 * (1 - sm(w, b - 0.2, b))] : [0, 0, 0, 0]; }
    else { const h = 0.13 + 0.05 * ru(a, 3), b = 0.36 + 0.36 * ru(a, 1.7), l = 0.82 + 0.25 * (v < 0 ? -v : -v * 0.6); q = r < h ? [16, 15, 14, 255] : r < b ? [(150 + g * 40) * l, (145 + g * 38) * l, (136 + g * 36) * l, 245 * (1 - sm(r, b - 0.05, b))] : [70, 67, 62, 90 * (1 - sm(r, b, 1))]; if (r < h * 1.7 && r >= h) q = q.map((z, n) => (n < 3 ? z * 0.55 : z)); }
    D.set(q, (j * N + i) * 4);
  }
  x.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Marcas en paredes y suelo: lo que para las balas es una caja lisa, pero lo que se ve tiene cornisas y nieve hasta 11 cm por delante. La marca se compara 13 cm más cerca del ojo, sin moverse de su sitio en la pantalla. */
function adelanta(m) { const a = m.onBeforeCompile, k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'delante'; m.onBeforeCompile = (s, r) => { a.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{ float lj=length(mvPosition.xyz); gl_Position=projectionMatrix*vec4(mvPosition.xyz*(1.-min(.13/lj,.35)),1.); }'); }; }
/** Cuatro salpicaduras distintas en una lámina: un centro irregular, gotas que se alejan con su cola y algún chorretón. */
function manchon() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), az = (a, b) => a + Math.random() * (b - a);
  for (let k = 0; k < 4; k++) { const cx = (k % 2 + 0.5) * N / 2, cy = ((k >> 1) + 0.5) * N / 2, R = N / 4; x.save(); x.beginPath(); x.rect(cx - R + 2, cy - R + 2, 2 * R - 4, 2 * R - 4); x.clip();
    const gota = (gx, gy, r, a, l, al) => { x.save(); x.translate(gx, gy); x.rotate(a); x.fillStyle = `rgba(${az(104, 138) | 0},${az(6, 12) | 0},${az(5, 10) | 0},${al})`; x.beginPath(); for (let i = 0; i <= 14; i++) { const t = (i / 14) * 6.283, q = r * az(0.86, 1.12); x.lineTo(Math.cos(t) * q * (Math.cos(t) > 0 ? l : 1), Math.sin(t) * q); } x.fill(); x.restore(); };
    const ab = az(0, 6.283), en = (d, a) => [cx + Math.cos(a) * d * (1 + 0.35 * Math.cos(a - ab)), cy + Math.sin(a) * d * (1 + 0.35 * Math.cos(a - ab))], campana = () => (Math.random() + Math.random() + Math.random()) / 3; // más hacia un lado: ninguna sale redonda
    for (let i = 0; i < 240; i++) { const a = az(0, 6.283), d = R * 0.42 * Math.abs(campana() - 0.5) * 2, g = en(d, a); gota(...g, R * az(0.008, 0.045) * (1.1 - d / R), a, az(1, 1.6), az(0.3, 0.62)); } // el centro, a trozos y dejando ver la pared
    for (let i = 0; i < 230; i++) { const a = az(0, 6.283), d = R * (0.12 + 0.56 * Math.random() ** 1.3), g = en(d, a); gota(...g, R * az(0.003, 0.017) * (1.3 - d / R), a, az(1, 3.6), az(0.5, 0.85)); }
    x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let brillo = null; const mancha = () => (brillo ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [t, a] of [[0, 1], [0.08, 0.72], [0.22, 0.34], [0.45, 0.12], [0.72, 0.03], [1, 0]]) q.addColorStop(t, `rgba(255,255,255,${a})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })());
/** Las piezas de una bengala encendida en `p`. Está algo inclinada, como se clava a mano. */
function bengala(p) {
  const g = new THREE.Group(), y = p.y || 0, palo = new THREE.Group(), suma = (color, o = {}) => ({ map: mancha(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o }); g.name = 'bengala'; palo.position.set(p.x, y, p.z); palo.rotation.set(0.16, 0.7, -0.2);
  const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 14).translate(0, 0.13, 0), new THREE.MeshStandardMaterial({ color: 0x9c2c22, roughness: 0.75 })), tapa = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.05, 14).translate(0, 0.262, 0), new THREE.MeshStandardMaterial({ color: 0x1b1d1c, roughness: 0.9, emissive: 0x1c7a3c, emissiveIntensity: 0.6 })); palo.add(tubo, tapa); palo.updateMatrix(); const punta = new THREE.Vector3(0, 0.3, 0).applyMatrix4(palo.matrix);
  const llama = new THREE.Sprite(new THREE.SpriteMaterial(suma(new THREE.Color(3.2, 5.5, 3.4)))), halo = new THREE.Sprite(new THREE.SpriteMaterial(suma(0xffffff))), charco = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(suma(0xffffff, { polygonOffset: true, polygonOffsetFactor: -4 }))); llama.position.copy(punta); llama.position.y += 0.05; halo.position.copy(punta); charco.position.set(p.x, y + 0.035, p.z); charco.renderOrder = 2; g.add(palo, charco, halo, llama); return { g, punta, llama, halo, charco, t: Math.random() * 9 };
}

export class Efectos {
  constructor(escena, techados = []) {
    this.escena = escena; this.techados = techados; this.tTecho = 0;
    // la nevada (nieve.js) y los techos bajo los que no nieva
    this.uNieve = { alto: { value: 900 } }; this.uTecho = { tA: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 1, 0)) }, tB: { value: Array.from({ length: 10 }, () => new V()) } }; this.nieve = new Nieve(escena, this.uTecho); this.sangre = new Sangre(escena);

    // Partículas
    this.par = Array.from({ length: MAX }, () => ({ v: 0, vida: 0 })); this.ip = 0;
    const g = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3); this.aCol = new THREE.BufferAttribute(new Float32Array(MAX * 4), 4); this.aTam = new THREE.BufferAttribute(new Float32Array(MAX), 1);
    g.setAttribute('position', this.aPos); g.setAttribute('col', this.aCol); g.setAttribute('tam', this.aTam);
    this.puntos = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...LZ, alto: this.uNieve.alto }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 col; attribute float tam; varying vec4 c; uniform float alto; ${LEE} void main(){ c=col; if(max(col.r,max(col.g,col.b))<.97) c.rgb*=vec3(.105,.125,.165)+lzLuz(position)*.42; /* el polvo y la nieve no brillan solos; el fuego, sí */ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=tam*alto/max(-m.z,.15); }`,
      fragmentShader: `varying vec4 c; void main(){ float r=length(gl_PointCoord-.5); float a=c.a*smoothstep(.5,.08,r); if(a<.004) discard; gl_FragColor=vec4(c.rgb,a); }` }));
    this.puntos.frustumCulled = false; escena.add(this.puntos);

    // Agujeros de bala, uno por material: desconchón en el muro, chapa hundida con el borde pelado, madera astillada
    this.agujeros = Object.fromEntries(Object.entries({ hormigon: [0.17, 80, 1, 0], metal: [0.055, 40, 0.45, 0.6], madera: [0.12, 40, 1, 0] }).map(([k, [lado, n, roughness, metalness]]) => {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(lado, lado), new THREE.MeshStandardMaterial({ map: marca(k), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness, metalness }), n); adelanta(m.material); m.frustumCulled = false; escena.add(m); return [k, { m, n, i: 0 }]; }));
    { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: manchon(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, roughness: 0.32, metalness: 0 }), 48), g = m.geometry; m.frustumCulled = false; m.renderOrder = 1; g.setAttribute('cual', new THREE.InstancedBufferAttribute(new Float32Array(48), 1)); m.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float cual;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((uv.x+mod(cual,2.))*.5,(uv.y+floor(cual*.5))*.5);'); }; adelanta(m.material); escena.add(m); this.sangres = { m, n: 48, i: 0 }; }
    this.limpiar();

    this.traz = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.011, 1), new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; escena.add(m); return { m, a: new V(), d: new V(), l: 0, s: 0 }; }); this.it = 0; /* las tuyas; las de los soldados, en trazadoras.js */ this.trazas = new Trazadoras(escena, this.nieve.u);
    // vainas a su tamaño: 9 mm recta, de fusil con su cuello y de escopeta con el culote de latón (a lo largo de z, el culote en +z)
    const tor = (l) => new THREE.LatheGeometry(l.map(([r, y]) => new THREE.Vector2(r, y)), 14).rotateX(-Math.PI / 2);
    this.gVaina = { pistola: tor([[0.0042, 0.0095], [0.0049, 0.0095], [0.0049, -0.008], [0.0042, -0.0084], [0.005, -0.0088], [0.005, -0.0096], [0, -0.0096]]), fusil: tor([[0.0027, 0.021], [0.0032, 0.021], [0.0032, 0.0155], [0.0047, 0.012], [0.0049, -0.0185], [0.0042, -0.019], [0.0049, -0.0196], [0.0049, -0.021], [0, -0.021]]), escopeta: tor([[0.0095, 0.034], [0.0102, 0.034], [0.0102, -0.022], [0.0103, -0.0222], [0.0104, -0.033], [0.0112, -0.0332], [0.0112, -0.035], [0, -0.035]]) };
    const gc = this.gVaina.pistola, mc = new THREE.MeshStandardMaterial({ color: 0xb98d3e, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide });
    this.mLaton = mc; this.casq = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(gc, mc); m.visible = false; escena.add(m); return { m, v: new V(), w: new V(), q: true }; }); this.ic = 0;
    this.luz = new THREE.PointLight(0xffb765, 0, 14, 1.6); escena.add(this.luz);
  }

  limpiar() { this.sangre.limpia(); for (const b of (this.ben ??= new Map()).values()) this.escena.remove(b.g); this.ben.clear(); for (const p of this.par || []) p.vida = 0; if (this.luz) this.luz.intensity = 0; this.trazas?.limpia(); const cero = new THREE.Matrix4().makeScale(0, 0, 0); for (const { m, n } of [...Object.values(this.agujeros), this.sangres]) { for (let i = 0; i < n; i++) m.setMatrixAt(i, cero); m.instanceMatrix.needsUpdate = true; } for (const c of this.casq || []) c.m.visible = false; }

  particula(x, y, z, vx, vy, vz, vida, tam, r, g, b, a, { grav = 0, crece = 0, roce = 0 } = {}) {
    const p = this.par[this.ip]; this.ip = (this.ip + 1) % MAX;
    Object.assign(p, { x, y, z, vx, vy, vz, vida, max: vida, tam, r, g, b, a, grav, crece, roce });
  }

  /** Una bala contra algo. Cada material responde a lo suyo: el muro escupe polvo y cascotes, la chapa chispas que rebotan, la madera astillas y la nieve salta. `d` = hacia dónde iba. */
  choque(p, n, mat, d = null) {
    const r = () => Math.random() - 0.5, u = Math.random, k = d ? 2 * (d.x * n.x + d.y * n.y + d.z * n.z) : 0, R = d ? { x: d.x - n.x * k, y: d.y - n.y * k, z: d.z - n.z * k } : n; // R: el rebote
    const x = p.x + n.x * 0.02, y = p.y + n.y * 0.02, z = p.z + n.z * 0.02, chorro = (m, v, ab, vida, tam, c, a, o) => { for (let i = 0; i < m; i++) { const q = v * (0.25 + u() * 0.75), b = 0.35 + u() * 0.4; this.particula(x, y, z, (n.x * (1 - b) + R.x * b + r() * ab) * q, (n.y * (1 - b) + R.y * b + r() * ab) * q, (n.z * (1 - b) + R.z * b + r() * ab) * q, vida * (0.6 + u() * 0.8), tam * (0.6 + u() * 0.9), ...c, a, o); } };
    if (mat === 'metal') { chorro(13, 10, 0.8, 0.2, 0.013, [3.2, 1.9, 0.7], 1, { grav: 9, roce: 2.5 }); chorro(5, 5, 1.6, 0.45, 0.009, [2.4, 1.1, 0.3], 1, { grav: 9, roce: 1 }); this.particula(x, y, z, 0, 0, 0, 0.05, 0.16, 2.6, 1.9, 1, 0.8); chorro(3, 1.2, 0.8, 0.5, 0.05, [0.3, 0.3, 0.3], 0.22, { crece: 0.3, roce: 4 }); return; }
    if (mat === 'nieve') { chorro(9, 4.2, 0.5, 0.55, 0.05, [0.84, 0.87, 0.92], 0.55, { grav: 6, crece: 0.25, roce: 2 }); chorro(16, 4.6, 0.7, 0.6, 0.018, [0.88, 0.91, 0.96], 0.95, { grav: 9.8 }); return; }
    if (mat === 'madera') { chorro(6, 3.4, 0.5, 0.6, 0.05, [0.46, 0.37, 0.27], 0.34, { crece: 0.4, roce: 5 }); chorro(12, 5, 1, 0.55, 0.015, [0.5, 0.36, 0.2], 1, { grav: 9.8, roce: 0.6 }); return; }
    if (mat === 'asfalto') { chorro(6, 5, 0.45, 0.36, 0.035, [0.3, 0.3, 0.31], 0.4, { crece: 0.5, roce: 7 }); chorro(12, 5.5, 0.9, 0.55, 0.012, [0.16, 0.16, 0.17], 1, { grav: 9.8, roce: 0.4 }); chorro(8, 4, 0.7, 0.4, 0.01, [0.7, 0.74, 0.8], 0.5, { grav: 9.8 }); return; } // arenilla oscura y gotas del agua que hay encima
    chorro(8, 6.5, 0.35, 0.42, 0.05, [0.56, 0.54, 0.51], 0.46, { crece: 0.75, roce: 8 }); // el chorro de polvo sale recto y se frena enseguida
    chorro(4, 1.1, 0.7, 1.25, 0.12, [0.55, 0.54, 0.52], 0.16, { crece: 0.4, roce: 2.2, grav: -0.05 }); // y queda una nubecilla
    chorro(13, 6, 0.9, 0.7, 0.016, [0.42, 0.4, 0.37], 1, { grav: 9.8, roce: 0.4 }); if (u() < 0.35) chorro(3, 8, 0.8, 0.14, 0.01, [2.6, 1.5, 0.6], 1, { grav: 9 }); // cascotes y, a veces, un chispazo
  }

  agujero(p, n, mat) {
    const A = this.agujeros[mat] ?? this.agujeros.hormigon, q = new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), new V(n.x, n.y, n.z)).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), Math.random() * 6.283)), e = 0.75 + Math.random() * 0.5;
    A.m.setMatrixAt(A.i, new THREE.Matrix4().compose(new V(p.x + n.x * 0.006, p.y + n.y * 0.006, p.z + n.z * 0.006), q, new V(e, e, e))); A.m.instanceMatrix.needsUpdate = true; A.i = (A.i + 1) % A.n;
  }

  /** Sangre en una pared o en el suelo: `lado` metros de ancho. Quien llama ya ha mirado que quepa. */
  mancha(p, n, lado) {
    const S = this.sangres, N = new V(n.x, n.y, n.z), q = new V(p.x, p.y, p.z);
    const g = new THREE.Quaternion().setFromUnitVectors(new V(0, 0, 1), N); if (Math.abs(n.y) > 0.5) g.multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), Math.random() * 6.283)); S.m.geometry.attributes.cual.setX(S.i, Math.floor(Math.random() * 4)); S.m.geometry.attributes.cual.needsUpdate = true;
    S.m.setMatrixAt(S.i, new THREE.Matrix4().compose(q.addScaledVector(N, 0.007), g, new V(lado, lado, 1))); S.m.instanceMatrix.needsUpdate = true; S.i = (S.i + 1) % S.n;
  }

  /** Una bala en la carne: la nube de sangre (sangre.js). */
  herida(p, d, zona = '', posta = false) { this.sangre.nube(p, d, (zona === 'cabeza' ? 1.5 : /brazo|pierna/.test(zona) ? 0.65 : 1) * (posta ? 0.6 : 1), zona === 'cabeza' ? 0.2 : /brazo|pierna/.test(zona) ? 0.12 : 0.26); }

  /** La bala se ve como un trazo corto que cruza en un par de fotogramas, no como un rayo de lado a lado. `fuerza` = lo que brilla. */
  trazadora(a, b, fuerza = 0.5) {
    const t = this.traz[this.it]; this.it = (this.it + 1) % this.traz.length; t.l = a.distanceTo(b); t.a.copy(a); t.d.subVectors(b, a).divideScalar(t.l || 1); t.s = Math.min(3.5, t.l * 0.3) + Math.random() * 2; t.m.material.opacity = fuerza; t.m.position.copy(a); t.m.lookAt(b); this.trazo(t);
  }
  trazo(t) { const f = Math.min(t.l, t.s), i = Math.max(0, t.s - 7), v = (t.m.visible = i < t.l); if (v) { t.m.position.copy(t.a).addScaledVector(t.d, (f + i) / 2); t.m.scale.set(1, 1, Math.max(0.05, f - i)); } }

  /** chispas = granos de pólvora aún encendidos que salen por la boca. Nada de humo. */
  fogonazo(p, d, fuerza = 1, chispas = 0) {
    this.luz.position.copy(p).addScaledVector(d, 0.3); this.luz.intensity = 48 * fuerza; const r = () => Math.random() - 0.5;
    if (fuerza < 0.7 && fuerza > 0.2) this.particula(p.x, p.y, p.z, 0, 0, 0, 0.05, 0.42, 1, 0.82, 0.45, 0.95);
    for (let i = 0; i < chispas; i++) { const v = 7 + Math.random() * 11; this.particula(p.x, p.y, p.z, d.x * v + r() * 5, d.y * v + r() * 5, d.z * v + r() * 5, 0.07 + Math.random() * 0.12, 0.009, 3, 1.5, 0.45, 1, { grav: 5, roce: 5 }); }
  }

  /** Granada: fogonazo, tierra y nieve levantadas y humo que se queda un rato. */
  explosion(p) {
    const r = () => Math.random() - 0.5; this.luz.position.copy(p); this.luz.position.y += 0.8; this.luz.intensity = 420; for (let i = 0; i < 5; i++) this.particula(p.x + r() * 0.6, p.y + 0.3 + r() * 0.4, p.z + r() * 0.6, r() * 3, 1 + Math.random() * 2, r() * 3, 0.09 + Math.random() * 0.06, 1.5 + Math.random(), 1, 0.78, 0.42, 0.95, { crece: 9 });
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, v = 2 + Math.random() * 6, g = 0.32 + Math.random() * 0.4; this.particula(p.x, p.y + 0.15, p.z, Math.cos(a) * v, 1.5 + Math.random() * 6, Math.sin(a) * v, 1.1 + Math.random() * 1.6, 0.35 + Math.random() * 0.6, g, g * 0.97, g * 0.93, 0.5, { crece: 1.1, roce: 2.6, grav: 1.1 }); }
    for (let i = 0; i < 50; i++) { const a = Math.random() * 6.283, v = 4 + Math.random() * 9; this.particula(p.x, p.y + 0.1, p.z, Math.cos(a) * v, 3 + Math.random() * 8, Math.sin(a) * v, 0.6 + Math.random() * 0.8, 0.03 + Math.random() * 0.05, 0.2, 0.18, 0.16, 1, { grav: 11, roce: 0.6 }); }
  }

  /** Cegadora: un fogonazo blanco, chispas de magnesio y nada más. */
  destello(p) { const r = () => Math.random() - 0.5; this.luz.position.copy(p); this.luz.position.y += 0.5; this.luz.intensity = 900; for (const t of [2.6, 1.1]) this.particula(p.x, p.y + 0.2, p.z, 0, 0, 0, 0.09, t, 3, 3, 2.9, 1, { crece: 6 }); for (let i = 0; i < 34; i++) { const v = 5 + Math.random() * 11; this.particula(p.x, p.y + 0.15, p.z, r() * v * 2, Math.random() * v * 0.8, r() * v * 2, 0.15 + Math.random() * 0.4, 0.016, 3, 2.8, 2.4, 1, { grav: 7, roce: 2.5 }); } }

  /** tipo = 'pistola', 'fusil' o 'escopeta'; `f` = hacia dónde apunta el arma: la vaina sale tumbada como estaba en la recámara y empieza a dar vueltas. */
  casquillo(p, v, tipo = 'pistola', f = null) {
    const c = this.casq[this.ic]; this.ic = (this.ic + 1) % this.casq.length; c.m.geometry = this.gVaina[tipo]; c.m.material = tipo === 'escopeta' ? (this.mVaina ??= new THREE.MeshStandardMaterial({ color: 0x7d1712, roughness: 0.55, side: THREE.DoubleSide })) : this.mLaton; c.m.position.copy(p); c.v.copy(v); if (f) c.m.lookAt(p.x + f.x, p.y + f.y, p.z + f.z); const g = tipo === 'pistola' ? 34 : tipo === 'fusil' ? 26 : 15; c.w.set((Math.random() - 0.5) * g, (0.6 + Math.random() * 0.6) * g, (Math.random() - 0.5) * 6); c.m.visible = true; c.q = false; c.suena = true;
  }

  /** La bengala de la salida: un tubo clavado en la nieve que arde por la punta, con sus chispas, su humo y la luz que echa en el suelo. */
  bengala(p, dt) {
    let b = this.ben.get(p); if (!b) { b = bengala(p); this.ben.set(p, b); this.escena.add(b.g); }
    const r = () => Math.random() - 0.5, q = b.punta; b.t += dt; const k = 0.82 + 0.1 * Math.sin(b.t * 31) + 0.08 * Math.sin(b.t * 53.7 + 1), d = Math.hypot(this.cx - q.x, this.cz - q.z); b.llama.scale.set(0.15 * k, 0.24 * k, 1); b.halo.scale.setScalar((0.75 + Math.min(70, d) * 0.028) * (0.92 + 0.1 * k)); b.halo.material.color.setRGB(0.15 * k, 0.75 * k, 0.29 * k); b.charco.material.color.setRGB(0.045 * k, 0.3 * k, 0.11 * k);
    if (Math.random() < dt * 26) this.particula(q.x, q.y, q.z, r() * 1.6, 0.5 + Math.random() * 1.3, r() * 1.6, 0.25 + Math.random() * 0.35, 0.008 + Math.random() * 0.006, 1.6, 3, 1.5, 1, { grav: 5, roce: 1 });
    if (Math.random() < dt * 13) this.particula(q.x + r() * 0.03, q.y + 0.1, q.z + r() * 0.03, 0.3 + r() * 0.12, 0.75 + Math.random() * 0.35, 0.12 + r() * 0.12, 2.6, 0.06, 0.12, 0.29, 0.19, 0.2, { crece: 0.32, roce: 0.3 });
  }

  tick(dt, cam, alto, suelo) {
    this.cx = cam.x; this.cz = cam.z;
    if ((this.tTecho -= dt) <= 0) { this.tTecho = 0.4; const l = this.techados.map((t) => [t, (t[0] - cam.x) ** 2 + (t[1] - cam.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 10); l.forEach(([t], i) => { this.uTecho.tA.value[i].set(t[0], t[1], Math.cos(t[2]), Math.sin(t[2])); this.uTecho.tB.value[i].set(t[3], t[4], t[5]); }); } // los diez techos más cercanos
    this.uNieve.alto.value = alto; this.nieve.tick(dt, cam, alto, this.asp || 1.78); this.sangre.tick(dt, this.nieve.u.viento.value);
    this.luz.intensity = Math.max(0, this.luz.intensity - dt * 900);
    for (let i = 0; i < MAX; i++) {
      const p = this.par[i];
      if (p.vida <= 0) { this.aTam.array[i] = 0; this.aCol.array[i * 4 + 3] = 0; continue; }
      p.vida -= dt; const f = Math.exp(-p.roce * dt);
      p.vx *= f; p.vy = p.vy * f - p.grav * dt; p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.tam += p.crece * dt;
      this.aPos.array.set([p.x, p.y, p.z], i * 3); this.aCol.array.set([p.r, p.g, p.b, p.a * Math.max(0, p.vida / p.max)], i * 4); this.aTam.array[i] = p.tam;
    }
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aTam.needsUpdate = true;
    this.trazas.tick(dt); for (const t of this.traz) if (t.m.visible) { t.s += dt * 430; this.trazo(t); }
    for (const c of this.casq) if (c.m.visible && !c.q) {
      c.v.y -= 9.8 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt;
      const s = suelo(c.m.position.x, c.m.position.z, c.m.position.y) + 0.008;
      if (c.m.position.y < s) { if (c.suena) { c.suena = false; casquillo(c.m.position); } c.m.position.y = s; if (Math.abs(c.v.y) < 0.8) { c.q = true; c.m.rotation.x = 0; } c.v.y *= -0.3; c.v.x *= 0.5; c.v.z *= 0.5; }
    }
  }
}
