// Desenfoque de movimiento de lo que se lleva en las manos. Se dibuja aparte la velocidad en pantalla de cada punto (también la de los huesos y la de la tela)
// y luego se arrastra el color en esa dirección, como un obturador abierto. El mundo no se toca, y si nada se mueve deprisa no cuesta nada.
import * as THREE from 'three';
const V2 = THREE.Vector2, M4 = THREE.Matrix4, VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Desenfoque {
  constructor() {
    const rt = (o = {}) => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }); this.vel = rt(); this.a = rt({ depthBuffer: false }); this.b = rt({ depthBuffer: false }); this.sal = rt({ depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.memo = new WeakMap(); this.PV = null; this.n = 0;
    this.mV = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { pvA: { value: new M4() }, mA: { value: new M4() }, hA: { value: null }, tela: { value: 0 }, k: { value: 1 } },
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        uniform mat4 pvA,mA; uniform highp sampler2D hA; uniform float tela; attribute vec3 antes; varying vec4 a,b;
        #ifdef USE_SKINNING
        mat4 hueso(float i){ int s=textureSize(hA,0).x, j=int(i)*4, x=j%s, y=j/s; return mat4(texelFetch(hA,ivec2(x,y),0),texelFetch(hA,ivec2(x+1,y),0),texelFetch(hA,ivec2(x+2,y),0),texelFetch(hA,ivec2(x+3,y),0)); }
        #endif
        void main(){ vec3 transformed=position; vec4 v0=vec4(mix(position,antes,tela),1.);
        #ifdef USE_SKINNING
          #include <skinbase_vertex>
          #include <skinning_vertex>
          vec4 p=bindMatrix*vec4(position,1.); v0=bindMatrixInverse*(hueso(skinIndex.x)*p*skinWeight.x+hueso(skinIndex.y)*p*skinWeight.y+hueso(skinIndex.z)*p*skinWeight.z+hueso(skinIndex.w)*p*skinWeight.w);
        #endif
          a=projectionMatrix*modelViewMatrix*vec4(transformed,1.); b=pvA*mA*v0; gl_Position=a; }`,
      fragmentShader: 'varying vec4 a,b; uniform float k; void main(){ vec2 v=b.w>.004?(a.xy/a.w-b.xy/b.w)*.5*k:vec2(0.); float l=length(v); gl_FragColor=vec4(l>.09?v*.09/l:v,1.,1.); }' });
    this.mD = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new V2() } }, vertexShader: VERT, depthTest: false, depthWrite: false, fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform vec2 d; void main(){ vec2 m=vec2(0.); float l=0.; for(int i=-6;i<=6;i++){ vec2 v=textureLod(t,u+d*float(i),0.).rg; float q=dot(v,v); if(q>l){ l=q; m=v; } } gl_FragColor=vec4(m,0.,1.); }' });
    this.mB = new THREE.ShaderMaterial({ uniforms: { img: { value: null }, vel: { value: null }, dir: { value: null }, s: { value: 0 } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false, fragmentShader: `varying vec2 u; uniform sampler2D img,vel,dir; uniform float s; void main(){ vec3 c=textureLod(img,u,0.).rgb; vec3 p=texture2D(vel,u).rgb; vec2 v=p.b>.5?p.rg:texture2D(dir,u).rg; if(dot(v,v)<1e-6){ gl_FragColor=vec4(c,1.); return; }
      float r=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453+s)-.5; vec3 o=vec3(0.); for(int i=0;i<13;i++){ vec2 q=u+v*((float(i)+r)/12.-.5); bool f=textureLod(vel,q,0.).b>.5; o+=f||p.b>.5?min(textureLod(img,q,0.).rgb,vec3(12.)):c; } gl_FragColor=vec4(o/13.,1.); }` });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mB); this.q.frustumCulled = false; this.esc = new THREE.Scene(); this.esc.add(this.q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  /** Apunta dónde está todo, para medir la velocidad en el fotograma siguiente. */
  guarda(esc, cam) {
    this.n++; esc.updateMatrixWorld(); cam.updateMatrixWorld(); (this.PV ??= new M4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    esc.traverseVisible((o) => { if (!o.isMesh) return; let m = this.memo.get(o); if (!m) this.memo.set(o, (m = { M: new M4(), h: null, n: 0 })); m.M.copy(o.matrixWorld); m.n = this.n; if (o.isSkinnedMesh) { const s = o.skeleton; if (!s.boneTexture) s.computeBoneTexture(); s.update(); if (!m.h) { const t = s.boneTexture; m.h = new THREE.DataTexture(new Float32Array(t.image.data.length), t.image.width, t.image.height, THREE.RGBAFormat, THREE.FloatType); } m.h.image.data.set(s.boneMatrices); m.h.needsUpdate = true; } });
  }
  /** Devuelve la textura ya arrastrada, o la misma si no hay nada que hacer. obtura = segundos de obturador abierto. */
  pinta(r, rt, esc, cam, obtura, dt) {
    if (!this.PV || obtura <= 0 || dt <= 0) return rt.texture; const w = rt.width, h = rt.height, w2 = w >> 1, h2 = h >> 1; if (this.sal.width !== w || this.sal.height !== h) { this.sal.setSize(w, h); this.vel.setSize(w2, h2); this.a.setSize(w >> 2, h >> 2); this.b.setSize(w >> 2, h >> 2); }
    const u = this.mV.uniforms, l = [], bg = esc.background, col = new THREE.Color(), al = r.getClearAlpha(), malla = this.q; r.getClearColor(col); u.pvA.value.copy(this.PV); u.k.value = Math.min(3, obtura / dt);
    esc.traverseVisible((o) => { if (!o.isMesh) return; const m = this.memo.get(o); l.push([o, o.onBeforeRender, o.onAfterRender]); o.onAfterRender = () => {}; o.onBeforeRender = () => { const v = m && m.n === this.n; u.mA.value.copy(v ? m.M : o.matrixWorld); u.hA.value = o.isSkinnedMesh ? (v && m.h) || o.skeleton.boneTexture : null; u.tela.value = o.geometry.attributes.antes ? 1 : 0; this.mV.uniformsNeedUpdate = true; }; });
    esc.background = null; esc.overrideMaterial = this.mV; r.setClearColor(0x000000, 0); r.setRenderTarget(this.vel); r.clear(); r.render(esc, cam); esc.overrideMaterial = null; esc.background = bg; r.setClearColor(col, al); for (const [o, f, g] of l) { o.onBeforeRender = f; o.onAfterRender = g; }
    const pasa = (m, d) => { malla.material = m; r.setRenderTarget(d); r.render(this.esc, this.cam); }, d = this.mD.uniforms; d.t.value = this.vel.texture; d.d.value.set(2 / this.a.width, 0); pasa(this.mD, this.a); d.t.value = this.a.texture; d.d.value.set(0, 2 / this.a.height); pasa(this.mD, this.b);
    const b = this.mB.uniforms; b.img.value = rt.texture; b.vel.value = this.vel.texture; b.dir.value = this.b.texture; b.s.value = (b.s.value + 0.37) % 1; pasa(this.mB, this.sal); return this.sal.texture;
  }
}
