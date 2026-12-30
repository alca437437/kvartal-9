// El resplandor de lo que alumbra: la bombilla, la ventana y el fogonazo se desbordan un poco en el objetivo, como en cualquier cámara.
// La imagen se va reduciendo a la mitad seis veces y luego se sube sumando cada tamaño: los pequeños hacen el halo ancho y los grandes el borde vivo.
// Método: «Next Generation Post Processing in Call of Duty: Advanced Warfare» (Jimenez, 2014). El código es de aquí.
import * as THREE from 'three';
const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', PISOS = 6;
export class Resplandor {
  constructor() {
    this.nivel = 1; this.l = Array.from({ length: PISOS }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    const mat = (u, f, o = {}) => new THREE.ShaderMaterial({ uniforms: { img: { value: null }, px: { value: new THREE.Vector2() }, ...u }, vertexShader: VERT, fragmentShader: 'uniform sampler2D img; uniform vec2 px; varying vec2 u; vec3 l(float x, float y){ return textureLod(img,u+vec2(x,y)*px,0.).rgb; }' + f, depthTest: false, depthWrite: false, toneMapped: false, ...o });
    // al bajar: trece lecturas en cinco grupos. En el primer paso se queda solo lo que brilla de verdad y cada grupo pesa menos cuanto más brilla: si no, un copo suelto parpadearía
    this.mBaja = mat({ ex: { value: null }, corta: { value: 0 } }, `uniform sampler2D ex; uniform float corta; vec3 q(vec3 c, float p, inout float w){ if(corta>.5){ c=min(c,vec3(40.)); p/=1.+max(c.r,max(c.g,c.b)); } w+=p; return c*p; }
      void main(){ vec3 a=l(-2.,2.), b=l(0.,2.), c=l(2.,2.), d=l(-2.,0.), e=l(0.,0.), f=l(2.,0.), g=l(-2.,-2.), h=l(0.,-2.), i=l(2.,-2.), j=l(-1.,1.), k=l(1.,1.), m=l(-1.,-1.), n=l(1.,-1.); float w=0.;
        vec3 s=q((j+k+m+n)*.25,.5,w); s+=q((a+b+d+e)*.25,.125,w)+q((b+c+e+f)*.25,.125,w)+q((d+e+g+h)*.25,.125,w)+q((e+f+h+i)*.25,.125,w); s/=w;
        if(corta>.5){ float x=max(s.r,max(s.g,s.b))*texture2D(ex,vec2(.5)).r, t=clamp(x-.55,0.,.7); s*=max(x-.9,t*t/1.4)/max(x,1e-4); } gl_FragColor=vec4(s,1.); }`);
    this.mSube = mat({ k: { value: 1 } }, 'uniform float k; void main(){ vec3 s=l(0.,0.)*4.+(l(-1.,0.)+l(1.,0.)+l(0.,-1.)+l(0.,1.))*2.+l(-1.,-1.)+l(1.,-1.)+l(-1.,1.)+l(1.,1.); gl_FragColor=vec4(s*k/16.,1.); }', { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mBaja); this.malla.frustumCulled = false; this.esc = new THREE.Scene(); this.esc.add(this.malla); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  get textura() { return this.l[0].texture; }
  tamano(w, h) { for (const t of this.l) { w = Math.max(2, Math.ceil(w / 2)); h = Math.max(2, Math.ceil(h / 2)); t.setSize(w, h); } }
  /** img = la escena ya montada; ex = la exposición que lleva, para que «lo que brilla» sea lo que se ve brillar. */
  pinta(r, img, ex, w, h) {
    if (!this.nivel) return; const paso = (m, t, x, y, a) => { m.uniforms.img.value = t; m.uniforms.px.value.set(1 / x, 1 / y); this.malla.material = m; r.setRenderTarget(a); r.render(this.esc, this.cam); }, L = this.l, b = this.mBaja.uniforms; b.ex.value = ex;
    for (let i = 0; i < PISOS; i++) { const t = i ? L[i - 1] : null; b.corta.value = i ? 0 : 1; paso(this.mBaja, t ? t.texture : img, t ? t.width : w, t ? t.height : h, L[i]); }
    for (let i = PISOS - 1; i > 0; i--) { this.mSube.uniforms.k.value = i === PISOS - 1 ? 0.8 : 1; const ac = r.autoClear; r.autoClear = false; paso(this.mSube, L[i].texture, L[i].width, L[i].height, L[i - 1]); r.autoClear = ac; }
  }
}
