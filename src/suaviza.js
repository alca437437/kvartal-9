// Antialiasing. Son cuatro cosas, porque los dientes salen de cuatro sitios:
//  1. los bordes de la geometría: cuatro muestras por píxel en la escena (bodycam.js);
//  2. las ramas, hierbas y alambradas recortadas con transparencia: el recorte se reparte entre esas muestras (cobertura) en vez de ser todo o nada;
//  3. los brillos del suelo mojado y del relieve, que chispean al moverse: donde la superficie cambia mucho dentro de un píxel, el brillo se abre (Tokuyoshi y Kaplanyan, 2019);
//  4. lo que queda —bordes muy contrastados, y los que salen de sombreadores— con SMAA (Jimenez y otros, 2012; la versión de three.js) sobre la imagen ya terminada.
import * as THREE from 'three';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

THREE.ShaderChunk.lights_physical_fragment = THREE.ShaderChunk.lights_physical_fragment.replace('material.roughness = min( material.roughness, 1.0 );', `{ vec3 nx=dFdx(normal), ny=dFdy(normal); float a2=material.roughness*material.roughness; a2=sqrt(a2*a2+min(.18,.5*(dot(nx,nx)+dot(ny,ny)))); material.roughness=min(sqrt(a2),1.); }`);

const hechos = new WeakSet();
/** Pasa a cobertura los recortes por transparencia de todo lo que hay en la escena. */
export function cobertura(raiz) { raiz.traverse((o) => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) if (!hechos.has(m)) { hechos.add(m); if (m.alphaTest > 0 && !m.transparent) { m.alphaToCoverage = true; m.needsUpdate = true; } } }); }

export class Suavizado {
  constructor() {
    const rt = () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.a = rt(); this.b = null; this.rt = rt; this.nivel = 1;
    this.mat = new THREE.ShaderMaterial({ uniforms: { img: { value: null }, g: { value: null }, pf: { value: new THREE.Vector2() }, t: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `uniform sampler2D img,g; uniform vec2 pf; uniform float t; varying vec2 u; float az(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){ vec3 c=texture2D(img,u).rgb; float n=az(floor(u/pf)*.37+fract(t)*91.)-.5; gl_FragColor=vec4(c+n*(.052-.030*dot(c,vec3(.33)))*texture2D(g,u).a,1.); }` });
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.malla.frustumCulled = false; this.esc = new THREE.Scene(); this.esc.add(this.malla);
  }
  tamano(w, h) { this.w = w; this.h = h; this.a.setSize(w, h); this.b?.setSize(w, h); this.smaa?.setSize(w, h); this.mat.uniforms.pf.value.set(1 / w, 1 / h); }
  /** nivel: 0 = sin SMAA, 1 = con él. */
  pon(nivel) { this.nivel = nivel; }
  /** Pinta la escena `esc` (la lente) y la lleva a la pantalla suavizada y con el grano encima. */
  pinta(r, esc, cam, t) {
    const u = this.mat.uniforms; r.setRenderTarget(this.a); r.clear(); r.render(esc, cam); u.g.value = u.img.value = this.a.texture;
    if (this.nivel) { if (!this.smaa) { this.smaa = new SMAAPass(); this.b = this.rt(); this.tamano(this.w, this.h); const m = this.smaa._materialEdges; m.defines.SMAA_THRESHOLD = '0.06'; this.smaa._materialWeights.defines.SMAA_MAX_SEARCH_STEPS = '12'; } this.smaa.render(r, this.b, this.a); u.img.value = this.b.texture; }
    u.t.value = t % 60; r.setRenderTarget(null); r.clear(); r.render(this.esc, cam);
  }
}
