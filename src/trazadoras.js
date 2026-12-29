// Balas trazadoras de los soldados: se ve de dónde sale cada tiro y por dónde ha ido. La tarjeta las mueve sola: al disparar solo se apunta salida, llegada y hora.
// Cada bala son dos tiras que miran siempre a la cámara: la que vuela, con lo que recorre mientras el obturador está abierto, y el rastro que deja en la retina, de la boca del fusil hasta la bala.
import * as THREE from 'three';
const N = 96, VEL = 600 /* m/s: algo menos que una de verdad (880), para que dé tiempo a verla */, RASTRO = 0.24 /* s que tarda en apagarse */;
/** Verde, como las del Pacto de Varsovia. Con las ventanas y las farolas en ámbar, no se confunde con nada. */
export const VERDE = [0.1, 1, 0.2];
export class Trazadoras {
  constructor(escena, u) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = at('a', 4); this.b = at('b', 4); this.c = at('c', 2); this.c.array.fill(-99); this.i = 0; this.t = { value: 0 };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { t: this.t, asp: u.asp, px: u.px, color: { value: new THREE.Vector3(...VERDE) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      // a = salida y largo · b = dirección y brillo · c = hora de salida y velocidad (negativa: es el rastro)
      vertexShader: `attribute vec4 a,b; attribute vec2 c; uniform float t,asp,px; varying vec2 v; varying vec3 k;
        void main(){ float e=t-c.x, vel=abs(c.y), rastro=step(c.y,0.); gl_Position=vec4(0.,0.,2.,1.); v=vec2(0.); k=vec3(0.);
          float cab=min(a.w,vel*e+.6), cola=mix(max(0.,vel*(e-.024)),0.,rastro), apaga=mix(1.,exp(-max(0.,e)/${(RASTRO / 3).toFixed(4)}),rastro);
          if(e<0.||cola>=a.w||apaga<.02) return;
          vec3 p=(viewMatrix*vec4(a.xyz+b.xyz*cola,1.)).xyz, q=(viewMatrix*vec4(a.xyz+b.xyz*cab,1.)).xyz; const float C=-.12;
          if(p.z>C&&q.z>C) return; if(p.z>C) p=mix(q,p,(C-q.z)/(p.z-q.z)); else if(q.z>C) q=mix(p,q,(C-p.z)/(q.z-p.z));
          vec4 P=projectionMatrix*vec4(p,1.), Q=projectionMatrix*vec4(q,1.); vec2 r=(Q.xy/Q.w-P.xy/P.w)*vec2(asp,1.); float l=length(r); r=l>1e-5?r/l:vec2(0.,1.);
          float y=position.y; vec4 S=y>.5?Q:P; float z=S.w, w=clamp(mix(.045,.014,rastro)*projectionMatrix[1][1]/z, mix(3.4,1.5,rastro)*px, mix(15.,3.,rastro)*px); // grosor de verdad, pero nunca menos que un par de píxeles
          vec2 o=(vec2(-r.y,r.x)*position.x+r*(y*2.-1.)*(1.-rastro))*w; S.xy+=vec2(o.x/asp,o.y)*S.w; gl_Position=S; v=vec2(position.x,y); k=vec3(b.w*apaga,rastro,min(1.,l/max(w,1e-4)*.25)); }`,
      fragmentShader: `uniform vec3 color; varying vec2 v; varying vec3 k;
        void main(){ float vy=clamp(v.y,0.,1.) /* en el borde, con el suavizado, se sale un pelo de 0 a 1 y una potencia de algo negativo no existe */, x=min(1.,abs(v.x)); /* de frente es un punto redondo; de lado, una tira con la cabeza al rojo blanco */ float y=mix(abs(vy*2.-1.),0.,k.z), d=clamp(length(vec2(x,y)),0.,1.), n=exp(-d*d*16.), h=pow(1.-d,2.2);
          float largo=mix(mix(1.,pow(vy,1.6),k.z),.35+.65*vy,k.y); vec3 f=color*(h*2.4+n*2.)+vec3(1.)*n*1.1*(1.-k.y)*mix(1.,vy,k.z); gl_FragColor=vec4(max(vec3(0.),f*k.x*largo*mix(2.2,1.7,k.y)),1.); }`,
    })); this.m.frustumCulled = false; this.m.renderOrder = 7; this.m.visible = false; escena.add(this.m);
  }
  una(p, d, l, brillo, hora, vel) { const i = this.i; this.i = (i + 1) % N; this.a.array.set([p.x, p.y, p.z, l], i * 4); this.b.array.set([d.x, d.y, d.z, brillo], i * 4); this.c.array.set([hora, vel], i * 2); this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; }
  /** Sale de `p` hacia `d` y se para a los `l` metros. Devuelve los segundos que tarda en llegar. */
  lanza(p, d, l, { brillo = 1, retraso = 0, vel = VEL } = {}) { if (l < 0.5) return 0; const h = this.t.value + retraso; this.una(p, d, l, brillo, h, -vel); this.una(p, d, l, brillo, h, vel); this.hasta = Math.max(this.hasta || 0, h + l / vel + 0.2); return l / vel; }
  tick(dt) { this.t.value += dt; this.m.visible = this.t.value < (this.hasta || 0); }
  /** Barrio nuevo: que no quede nada en el aire. */
  limpia() { this.c.array.fill(-99); this.c.needsUpdate = true; this.hasta = 0; }
}
