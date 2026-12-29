// Hierba seca que asoma entre la nieve del césped. Solo existe alrededor de quien mira: las matas se calculan por cuadros de 6 m según se llega y se guardan.
import * as THREE from 'three';
import { BRISA, uPx, uVi } from './ramaje.js';

const CUADRO = 6, RADIO = 30, POR_CUADRO = 520, TOPE = 14000, HOJAS = 12;
let geo, mat; // los mismos para todos los mapas

/** Una mata: hojas finas que salen del mismo punto y se vencen hacia fuera. hoja = [lado, altura 0–1, semilla]. */
function mata() {
  const p = [], h = [], ix = [];
  for (let i = 0; i < HOJAS; i++) {
    const a = i * 2.4, s = (i * 0.618) % 1, alto = 0.55 + 0.45 * s, vence = 0.25 + 0.5 * ((i * 0.37) % 1), x0 = Math.cos(a) * 0.05 * (0.3 + s), z0 = Math.sin(a) * 0.05 * (0.3 + s), b = p.length / 3;
    for (let k = 0; k < 4; k++) { const u = k / 3, f = vence * u * u; for (const l of k < 3 ? [-1, 1] : [0]) { p.push(x0 + Math.cos(a) * f * alto, u * alto * (1 - vence * u * 0.35), z0 + Math.sin(a) * f * alto); h.push(l, u, s); } }
    ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4, b + 4, b + 5, b + 6);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('hoja', new THREE.Float32BufferAttribute(h, 3)); g.setIndex(ix); return g;
}
function material() {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'hierba';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uVi, uPx });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 hoja; attribute vec4 mata; attribute vec2 mata2; uniform float uPx; varying vec3 vHo; ${BRISA}`)
      .replace('#include <begin_vertex>', `
        float d=distance(cameraPosition,mata.xyz), e=mata2.x*(1.-smoothstep(14.+mata2.y*10.,20.+mata2.y*10.,d)), cg=cos(mata.w), sg=sin(mata.w);
        vec3 q=vec3(position.x*cg+position.z*sg,position.y,position.z*cg-position.x*sg)*e; q.xz+=brisa(mata.xz+q.xz*.6,hoja.y)*e*.46;
        vec3 mira=normalize(cameraPosition-mata.xyz), lado=normalize(cross(vec3(0.,1.,0.),mira)); float w=max(.0026*(1.15-hoja.y),uPx*d*.32*(1.-hoja.y*.6));
        vec3 transformed=mata.xyz+q+lado*hoja.x*w*step(.001,e); vHo=vec3(hoja.y,fract(hoja.z+mata2.y*7.3),mata2.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHo;')
      .replace('#include <color_fragment>', `{ vec3 seca=mix(vec3(.20,.155,.075),vec3(.43,.35,.19),vHo.y), verde=vec3(.115,.125,.05); vec3 c=mix(seca,verde,step(.72,vHo.z)*.75); c*=mix(.42,1.12,vHo.x); c=mix(c,vec3(.62,.65,.69),smoothstep(.7,1.,vHo.x)*step(.62,vHo.y)*.55); diffuseColor.rgb=c; }`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
  };
  return m;
}

export class Hierba {
  /** suelo: el de crearSuelo; mundo: para no nacer dentro de un muro o un banco. */
  constructor(escena, suelo, mundo) {
    geo ??= mata(); mat ??= material(); const g = (this.geo = geo.clone()); this.a = new THREE.InstancedBufferAttribute(new Float32Array(TOPE * 4), 4).setUsage(THREE.DynamicDrawUsage); this.b = new THREE.InstancedBufferAttribute(new Float32Array(TOPE * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('mata', this.a); g.setAttribute('mata2', this.b); g.instanceCount = 0;
    this.suelo = suelo; this.mundo = mundo; this.cuadros = new Map(); this.px = this.pz = 1e9; const m = (this.malla = new THREE.Mesh(g, mat)); m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; m.name = 'hierba'; m.matrixAutoUpdate = false; escena.add(m);
  }
  cuadro(i, j) {
    const k = i * 4096 + j; if (this.cuadros.has(k)) return this.cuadros.get(k); let s = ((i * 73856093) ^ (j * 19349663)) >>> 0 || 1; const az = () => (s = (s * 48271) % 2147483647) / 2147483647, l = []; for (let q = 0; q < 4; q++) az();
    for (let n = 0; n < POR_CUADRO; n++) {
      const x = (i + az()) * CUADRO, z = (j + az()) * CUADRO, c = az(), t = az(), g = az() * 6.28, o = az(), v = this.suelo.lee(x, z)[3]; if (v < 0.12 || c > v * v * 1.05) continue;
      let dentro = false; for (const b of this.mundo.cerca(x, z)) { if (b.y0 > 0.4) continue; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.hx + 0.05 && Math.abs(dx * b.s + dz * b.c) < b.hz + 0.05) { dentro = true; break; } } if (dentro) continue;
      l.push(x, this.suelo.alto(x, z) - 0.03, z, g, (0.13 + 0.26 * t * t * t) * (0.5 + 0.75 * v), o);
    }
    this.cuadros.set(k, l); return l;
  }
  tick(cam) {
    const { x, z } = cam.position; if (Math.hypot(x - this.px, z - this.pz) < 1.5) return; this.px = x; this.pz = z; const c = Math.ceil(RADIO / CUADRO), i0 = Math.floor(x / CUADRO), j0 = Math.floor(z / CUADRO); let n = 0; const A = this.a.array, B = this.b.array;
    for (let r = 0; r <= c; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const l = this.cuadro(i0 + i, j0 + j); for (let q = 0; q < l.length && n < TOPE; q += 6) { if (Math.hypot(l[q] - x, l[q + 2] - z) > RADIO + 1.5) continue; A.set([l[q], l[q + 1], l[q + 2], l[q + 3]], n * 4); B[n * 2] = l[q + 4]; B[n * 2 + 1] = l[q + 5]; n++; } }
    this.geo.instanceCount = n; this.malla.visible = n > 0; this.a.clearUpdateRanges(); this.a.addUpdateRange(0, n * 4); this.b.clearUpdateRanges(); this.b.addUpdateRange(0, n * 2); this.a.needsUpdate = this.b.needsUpdate = true;
  }
  soltar() { this.geo.dispose(); }
}
