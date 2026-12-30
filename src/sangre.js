// La sangre al dar a alguien: una nube que sale de golpe por detrás, siguiendo la bala, otra más corta por donde entra, y gotas que caen en arco.
// Cada soplo se apunta una vez al dispararse y de moverlo se encarga la tarjeta gráfica, así que no cuesta nada mientras no hay ninguno.
// El aire la frena enseguida: hace casi todo el recorrido en la primera décima, se queda flotando, se la lleva el viento y se deshace a jirones.
import * as THREE from 'three';
import { LZ, LEE } from './noche.js';
import { HAZ, LEE_HAZ } from './linterna.js';

const MAX = 420, V = THREE.Vector3;
export class Sangre {
  constructor(escena) {
    const g = new THREE.InstancedBufferGeometry(), at = (k, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = MAX;
    this.p = at('sitio', 4); /* de dónde sale y cuándo */ this.v = at('vuela', 4); /* velocidad y cuánto dura */ this.k = at('como', 4); /* tamaño al salir, lo que crece, opacidad (negativa = gota) y semilla */
    this.u = { ...LZ, ...HAZ, t: { value: 0 }, viento: { value: new V() } }; this.i = 0; this.hasta = 0;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: `attribute vec4 sitio,vuela,como; uniform float t; uniform vec3 viento; varying vec2 v; varying vec4 c; varying vec3 q; ${LEE} ${LEE_HAZ}
        void main(){ float e=t-sitio.w, k=e/vuela.w; v=position.xy; if(e<0.||k>=1.||vuela.w<=0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
          bool gota=como.z<0.; float ro=gota?.9:9., f=(1.-exp(-ro*e))/ro; vec3 p=sitio.xyz+vuela.xyz*f; p.y-=gota?4.9*e*e:.10*e*e; if(!gota) p+=viento*.16*e*smoothstep(0.,.5,e);
          vec4 m=viewMatrix*vec4(p,1.); vec2 o=position.xy; float r=como.x+como.y*(1.-exp(-13.*e))+(gota?0.:como.y*.45*k);
          if(gota){ vec3 w=vuela.xyz*exp(-ro*e); w.y-=9.8*e; vec2 l=(mat3(viewMatrix)*w).xy; float a=length(l); vec2 h=a>.01?l/a:vec2(0.,1.); o=h*o.y*(1.+min(9.,a*1.4))+vec2(h.y,-h.x)*o.x; r=max(r,-m.z*.0011); }
          m.xy+=o*r; vec4 s=projectionMatrix*m; vec4 cerca=projectionMatrix*(m+vec4(0.,0.,min(.22,-m.z*.5),0.)); s.z=cerca.z/cerca.w*s.w; /* la profundidad, un palmo hacia la cámara: si no, el cuerpo la corta en línea recta */ gl_Position=s;
          vec3 luz=vec3(.20,.205,.22)+lzLuz(p)*.31+hzLuz(p)*.10; float me=dot(luz,vec3(.33)); c=vec4(vec3(.27,.0085,.0065)*mix(luz,vec3(me),.6),gota?-como.z:como.z*smoothstep(0.,.02,e)); /* bajo una farola naranja sigue siendo roja */ q=vec3(k,como.w,gota?1.:0.); }`,
      fragmentShader: `varying vec2 v; varying vec4 c; varying vec3 q; float h2(vec2 p){ return fract(sin(dot(mod(p,97.),vec2(12.9898,78.233)))*43758.5453); } float rd(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y); }
        void main(){ float r=length(v); if(r>1.) discard; if(q.z>.5){ gl_FragColor=vec4(c.rgb*.7,c.a*smoothstep(1.,.5,r)*(1.-q.x*q.x)); return; }
          float s=q.y*37., a=q.y*6.28; vec2 p=mat2(cos(a),-sin(a),sin(a),cos(a))*v; p+=.35*vec2(rd(p*2.2+s)-.5,rd(p*2.2+s+19.)-.5); float n=rd(p*2.6+s)*.5+rd(p*5.7+s*1.7+q.x)*.3+rd(p*12.+s*2.3)*.2;
          float d=smoothstep(1.,.35,r)*smoothstep(.34+.30*q.x,.60+.34*q.x,n+.26*(1.-r)-.05); /* con el tiempo se abre a jirones */ float o=c.a*d*pow(1.-q.x,1.1); if(o<.004) discard; gl_FragColor=vec4(c.rgb*(1.55-.95*d)*(.85+.3*v.y),o); }` }));
    this.m.frustumCulled = false; this.m.renderOrder = 5; this.m.visible = false; this.m.name = 'sangre'; escena.add(this.m);
  }
  una(x, y, z, vx, vy, vz, dura, sale, crece, op) { const i = this.i; this.i = (i + 1) % MAX; this.p.setXYZW(i, x, y, z, this.u.t.value); this.v.setXYZW(i, vx, vy, vz, dura); this.k.setXYZW(i, sale, crece, op, Math.random()); this.hasta = Math.max(this.hasta, this.u.t.value + dura); }
  /** p = dónde entra la bala, d = hacia dónde va. `fuerza`: 1 en el cuerpo, más en la cabeza, menos en brazos y piernas o con perdigones. */
  nube(p, d, fuerza = 1, grueso = 0.26) {
    const r = () => Math.random() * 2 - 1, u = Math.random, F = Math.sqrt(fuerza), x = p.x + d.x * grueso, y = p.y + d.y * grueso, z = p.z + d.z * grueso;
    // por detrás: el chorro, en cono
    for (let i = 0, n = Math.round(9 * F); i < n; i++) { const k = (i + 0.5) / n, w = (1.2 + 6.4 * k) * F, ab = 0.5 * w + 0.7; this.una(x + r() * 0.04, y + r() * 0.04, z + r() * 0.04, d.x * w + r() * ab, d.y * w + r() * ab + 0.5, d.z * w + r() * ab, 0.7 + u() * 0.6, 0.05, (0.13 + 0.15 * u()) * F, 0.85 - 0.25 * k); }
    // por delante, hacia quien dispara: más corta, pero es la que siempre se ve
    for (let i = 0, n = Math.round(6 * F); i < n; i++) { const w = -(0.5 + 2.2 * u()) * F; this.una(p.x - d.x * 0.05, p.y - d.y * 0.05, p.z - d.z * 0.05, d.x * w + r() * 2.6 * F, d.y * w + r() * 1.9 * F + 0.6, d.z * w + r() * 2.6 * F, 0.55 + u() * 0.5, 0.04, (0.10 + 0.13 * u()) * F, 0.72); }
    // lo más fino se queda en el aire un poco más
    this.una(x, y, z, d.x * 1.8 * F, 0.5, d.z * 1.8 * F, 1.5, 0.08, 0.4 * F, 0.24);
    for (let i = 0, n = Math.round(24 * F); i < n; i++) { const a = i % 3 ? 1 : -0.45, w = a * (1 + 4.5 * u()); this.una(a > 0 ? x : p.x, a > 0 ? y : p.y, a > 0 ? z : p.z, d.x * w + r() * 2.4, d.y * w + 0.8 + r() * 2.2, d.z * w + r() * 2.4, 0.4 + u() * 0.45, 0.004 + 0.007 * u() * u(), 0, -0.95); }
    this.p.needsUpdate = this.v.needsUpdate = this.k.needsUpdate = true; this.m.visible = true;
  }
  limpia() { this.v.array.fill(0); this.v.needsUpdate = true; this.hasta = 0; this.m.visible = false; }
  tick(dt, viento) { this.u.t.value += dt; if (viento) this.u.viento.value.copy(viento); if (this.m.visible && this.u.t.value > this.hasta) { this.m.visible = false; if (this.u.t.value > 60) this.u.t.value = this.hasta = 0, this.v.array.fill(0), this.v.needsUpdate = true; } }
}
