// Nevada: miles de copos por capas alrededor de la cámara, todos movidos en la tarjeta gráfica. Cada copo es una mancha irregular que se estira con lo que
// se mueve respecto a la cámara (como en un vídeo de verdad), se enciende al pasar junto a una farola o una ventana y se apaga bajo techo.
import * as THREE from 'three';
import { LZ, LEE } from './noche.js';
import { HAZ, LEE_HAZ } from './linterna.js';

// caja (ancho, alto, fondo), copos, tamaño en metros (mín., máx.), opacidad, desde y hasta dónde se ve, y a = capa a ras de suelo
const CAPAS = [
  { n: 5200, caja: [15, 9, 15], tam: [0.0045, 0.011], op: 0.85, cerca: [0.35, 1.3], lejos: [5, 7.4] },
  { n: 26000, caja: [44, 24, 44], tam: [0.009, 0.021], op: 0.8, cerca: [2.5, 6], lejos: [15, 22] },
  { n: 34000, caja: [120, 44, 120], tam: [0.03, 0.07], op: 0.85, cerca: [13, 22], lejos: [42, 60] },
  { n: 12000, caja: [46, 1.15, 46], tam: [0.007, 0.018], op: 0.75, cerca: [0.8, 2.4], lejos: [14, 22], suelo: 1 },
];
// velos de ventisca: láminas grandes y muy tenues, con el dibujo del aire dentro. A ras de suelo alrededor de la cámara, y colgando de las cornisas
const VELO = `varying vec2 v; varying vec4 c; varying vec3 sm; uniform float pasa;
  float h2(vec2 p){ p=mod(p,289.); return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float rd(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
  void main(){ vec2 q=vec2(v.x*sm.y*.55-pasa*(1.+.25*sm.x),v.y*sm.x*3.2); float n=rd(q+sm.x*7.)*.55+rd(q*vec2(2.3,2.1)+3.)*.3+rd(q*vec2(5.1,4.3))*.15, b=smoothstep(0.,.28,v.x)*smoothstep(1.,.45,v.x)*smoothstep(1.,.25,abs(v.y*2.-1.)); float a=c.a*b*smoothstep(.36,.78,n); if(a<.004) discard; gl_FragColor=vec4(c.rgb,a); }`;
// A qué altura del MUNDO va la ventisca rasante: la calle está en 0 y, si debajo hay una cubierta y se mira desde más arriba, encima de ella. Nunca a la altura del jugador: subiría con él por las escaleras. -10 = bajo techo.
const BASE = `float base(vec2 p){ for(int i=0;i<10;i++){ vec2 z=p-tA[i].xy, l=vec2(z.x*tA[i].z-z.y*tA[i].w,z.x*tA[i].w+z.y*tA[i].z); if(abs(l.x)<tB[i].x&&abs(l.y)<tB[i].y) return cam.y>tB[i].z+.3?tB[i].z+.27:-10.; } return .03; }
  float borde(vec2 p){ float d=9.; for(int i=0;i<10;i++){ vec2 z=p-tA[i].xy, l=abs(vec2(z.x*tA[i].z-z.y*tA[i].w,z.x*tA[i].w+z.y*tA[i].z))-tB[i].xy; d=min(d,abs(length(max(l,0.))+min(max(l.x,l.y),0.))); } return d; }`; // metros hasta el borde de techo más cercano
export const NIVEL = [0.25, 0.6, 1]; // cuánta nieve según el ajuste del menú

export class Nieve {
  constructor(escena, uTecho) {
    this.u = { ...LZ, ...HAZ, ...uTecho, cam: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, viento: { value: new THREE.Vector3() }, corre: { value: new THREE.Vector3() }, t: { value: 0 }, pasa: { value: 0 }, asp: { value: 1.78 }, px: { value: 1 / 900 }, racha: { value: 0.5 } };
    this.g = new THREE.Group(); this.g.name = 'nevada'; this.capas = CAPAS.map((c) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const p = new Float32Array(c.n * 4); for (let i = 0; i < p.length; i++) p[i] = Math.random(); g.setAttribute('copo', new THREE.InstancedBufferAttribute(p, 4)); g.instanceCount = c.n;
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.u, L: { value: new THREE.Vector3(...c.caja) }, tam: { value: new THREE.Vector2(...c.tam) }, op: { value: c.op }, ver: { value: new THREE.Vector4(...c.cerca, ...c.lejos) } }, defines: c.suelo ? { SUELO: 1 } : c.cerca[0] > 10 ? { LEJOS: 1 } : {},
        vertexShader: `attribute vec4 copo; uniform vec3 cam,vel,viento,corre,L; uniform vec2 tam; uniform vec4 ver,tA[10]; uniform vec3 tB[10]; uniform float t,asp,px,op,racha; varying vec2 v; varying vec4 c; varying float s; ${LEE} ${LEE_HAZ}
          ${BASE}
          void main(){ v=position.xy; s=copo.w*61.; float k=.72+.56*copo.w; vec3 q=copo.xyz*L, w;
            #ifdef SUELO
              // la que corre a ras de suelo: a tiras, y con las rachas se levanta
              q+=vec3(corre.x*(1.5+k),0.,corre.z*(1.5+k)); q.xz+=.25*sin(vec2(t*2.1+s,t*1.7+s*1.7)); w=vec3(viento.x*(1.5+k),.12*sin(t*3.+s),viento.z*(1.5+k)); q.xz=mod(q.xz-cam.xz,L.xz)-L.xz*.5+cam.xz;
              float h=copo.y*copo.y*copo.y, b0=base(q.xz); if(b0<-9.){ gl_Position=vec4(2.,2.,2.,1.); return; } q.y=b0+.03+h*L.y*(.35+.9*racha)+.03*sin(t*4.+s); vec2 e=q.xz-corre.xz*1.9; float tira=sin(e.x*.33+sin(e.y*.21)*2.1)*sin(e.y*.29+1.3+sin(e.x*.17)*1.7); float a=smoothstep(.05,.6,tira+racha*.55)*(1.-h*.6);
            #else
              // cae meciéndose; cada copo pesa distinto y el aire hace remolinos
              vec3 m=vec3(sin(t*(.9+copo.w)+s),sin(t*1.3+s*2.),cos(t*(.8+copo.x)+s*1.3)); q+=corre*k+m*vec3(.22,.06,.22); w=viento*k+m.zxy*vec3(.24,.05,.24);
              vec3 o=vec3(sin(q.z*.31+t*.6)+sin(q.y*.7+t*.9),.35*sin(q.x*.4+t*.8),cos(q.x*.27-t*.5)+sin(q.y*.55-t*.7)); q+=o*.32*(.4+racha); q=mod(q-cam,L)-L*.5+cam; float a=1.;
            #endif
            vec4 p=viewMatrix*vec4(q,1.); float d=-p.z, dc=length(q-cam); a*=op*smoothstep(ver.x,ver.y,d)*(1.-smoothstep(ver.z,ver.w,dc)); float f=projectionMatrix[1][1];
            if(a<.004||d<.05||abs(p.y)*f>d*1.1||abs(p.x)*f>d*asp*1.1){ gl_Position=vec4(2.,2.,2.,1.); return; } // lo que no se ve se deja antes de echar cuentas
            #if !defined(LEJOS) && !defined(SUELO)
              for(int i=0;i<10;i++){ vec2 z=q.xz-tA[i].xy, l=vec2(z.x*tA[i].z-z.y*tA[i].w,z.x*tA[i].w+z.y*tA[i].z); if(abs(l.x)<tB[i].x&&abs(l.y)<tB[i].y&&q.y<tB[i].z){ gl_Position=vec4(2.,2.,2.,1.); return; } } // bajo techo no nieva
            #endif
            // tamaño y estela: lo que recorre en la pantalla mientras el obturador está abierto (1/40 s)
            float r=mix(tam.x,tam.y,copo.w*copo.w), rp=max(r*f/d,px*1.1); a*=min(1.,(r*f/d)/(px*1.1)+.25);
            vec3 vv=mat3(viewMatrix)*(w-vel)*.025; vec2 ev=(vv.xy+p.xy/d*vv.z)*f/d; float le=min(length(ev)*.5,.09); vec2 u=le>1e-5?normalize(ev):vec2(0.,1.); a*=pow(rp/(rp+le),.55);
            vec4 g=projectionMatrix*p; vec2 o2=u*position.y*(rp+le)+vec2(u.y,-u.x)*position.x*rp; g.xy+=o2*vec2(1./asp,1.)*g.w; gl_Position=g; v.y*=(rp+le)/rp; s=(rp+le)/rp; 
            vec3 luz=lzLuz(q)+hzLuz(q)*.16; c=vec4(vec3(.115,.135,.175)+luz*.62,a*(1.+min(.5,dot(luz,vec3(.4))))); }`,
        fragmentShader: `varying vec2 v; varying vec4 c; varying float s; void main(){ float y=max(0.,abs(v.y)-(s-1.)), r=length(vec2(v.x*(1.+.9*abs(v.y)/s*step(1.6,s)),y)); /* la estela se afila hacia las puntas */ r+=.16*sin(atan(v.y,v.x)*3.+s*9.)*step(s,1.6); float a=c.a*smoothstep(1.,.25,r)*mix(1.,smoothstep(1.02,.35,abs(v.y)/s),step(1.6,s)); if(a<.004) discard; gl_FragColor=vec4(c.rgb,min(a,.95)); }` }));
      m.frustumCulled = false; m.renderOrder = 6; m.userData.n = c.n; this.g.add(m); return m; });
    this.velos = this.velo(70, null); escena.add(this.g); this.antes = new THREE.Vector3(NaN); this.nivel = 2; this.v = 0; this.a = 0.6; this.sopla = 1; // cuánto viento hace en este barrio
  }
  /** Láminas de ventisca. cornisas = null: las de ras de suelo; si no, [x, y, z] de cada punto del que sale nieve. */
  velo(n, cornisas) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const p = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set(cornisas ? cornisas[i] : [Math.random(), Math.random(), Math.random()], i * 4); p[i * 4 + 3] = Math.random(); } g.setAttribute('copo', new THREE.InstancedBufferAttribute(p, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...this.u, L: { value: 64 } }, defines: cornisas ? { CORNISA: 1 } : {}, fragmentShader: VELO,
      vertexShader: `attribute vec4 copo; uniform vec3 cam,viento,corre; uniform vec4 tA[10]; uniform vec3 tB[10]; uniform float t,L,racha; varying vec2 v; varying vec4 c; varying vec3 sm; ${LEE}
        ${BASE}
        void main(){ v=position.xy; float s=copo.w*61.; vec3 w=normalize(vec3(viento.x,0.,viento.z)), o; vec2 tam; float a;
          #ifdef CORNISA
            o=copo.xyz; tam=vec2(3.5+4.*copo.w,1.1+1.1*fract(s)); a=.34*smoothstep(.25,.85,racha+.25*sin(t*.7+s)); vec3 fin=w*tam.x+vec3(0.,-.16*tam.x,0.); float dc=distance(o,cam); a*=smoothstep(95.,60.,dc)*smoothstep(3.,8.,dc);
          #else
            o=copo.xyz*L+corre*1.25; o.xz=mod(o.xz-cam.xz,L)-L*.5+cam.xz; float b0=base(o.xz); o.y=b0+.03; tam=vec2(5.+5.*copo.w,.45+.75*fract(s)); a=.30*smoothstep(.2,.8,racha+.3*sin(t*.5+s)); vec3 fin=w*tam.x; float dc=distance(o.xz,cam.xz); a*=smoothstep(31.,20.,dc)*smoothstep(2.5,7.,dc); if(b0<-9.||abs(base(o.xz+fin.xz)-b0)>.1||abs(base(o.xz+fin.xz*.5)-b0)>.1) a=0.; else a*=smoothstep(0.,1.6,min(borde(o.xz),min(borde(o.xz+fin.xz*.5),borde(o.xz+fin.xz)))); /* ni bajo techo ni con un pie en la calle y otro en una cubierta */ { vec2 me=o.xz+fin.xz*.5-cam.xz; a*=smoothstep(.10,.34,abs(me.x*w.z-me.y*w.x)/max(length(me),1.)); } /* de canto sería una raya */
          #endif
          if(a<.004){ gl_Position=vec4(2.,2.,2.,1.); return; } vec3 q=o+fin*v.x;
          #ifdef CORNISA
            vec3 al=normalize(cross(fin,cam-o)); q+=al*(v.y-.5)*tam.y*(.35+.9*v.x);
          #else
            q.y+=v.y*tam.y;
          #endif
          sm=vec3(copo.w,tam.x,0.); c=vec4(vec3(.10,.118,.155)+lzLuz(q)*.55,a); gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }` }));
    m.frustumCulled = false; m.renderOrder = 5; m.userData.n = n; m.visible = this.nivel !== 0; this.g.add(m); return m;
  }
  /** Al cambiar de barrio: la nieve que el viento arranca de las azoteas. cajas = volúmenes de los bloques. */
  azoteas(cajas) {
    if (this.cornisas) { this.g.remove(this.cornisas); this.cornisas.geometry.dispose(); this.cornisas.material.dispose(); this.cornisas = null; }
    const l = []; for (const b of cajas) { if (b.y < 6) continue; const n = Math.min(18, Math.round((b.hx + b.hz) / 3)); for (let i = 0; i < n; i++) { const cara = Math.random() * 4 | 0, k = Math.random() * 2 - 1, x = cara < 2 ? (cara ? 1 : -1) * (b.hx + 0.7) : k * b.hx, z = cara < 2 ? k * b.hz : (cara === 2 ? 1 : -1) * (b.hz + 0.7); l.push([b.x + x * b.c - z * b.s, b.y + 0.75, b.z + x * b.s + z * b.c]); } }
    if (l.length) this.cornisas = this.velo(l.length, l);
  }
  pon(nivel) { this.nivel = nivel; for (const m of this.capas) m.geometry.instanceCount = Math.round(m.userData.n * NIVEL[nivel]); for (const m of [this.velos, this.cornisas]) if (m) m.visible = nivel > 0; }
  /** Racha de viento de 0 a 1: sopla a golpes, con calmas en medio. */
  static racha(t) { const a = 0.5 + 0.5 * Math.sin(t * 0.23 + 1.7 * Math.sin(t * 0.071)), b = 0.5 + 0.5 * Math.sin(t * 0.61 + 2 * Math.sin(t * 0.13)); return Math.min(1, a * a * 0.85 + b * b * 0.3); }
  tick(dt, cam, alto, asp) {
    const u = this.u, q = (u.racha.value += (Math.min(1, Nieve.racha((u.t.value += dt)) * this.sopla) - u.racha.value) * Math.min(1, dt * 2)), rumbo = 0.35 + 0.4 * Math.sin(u.t.value * 0.05), f = 0.8 + q * 4.6; u.viento.value.set(Math.cos(rumbo) * f, -1.15 - q * 0.5, Math.sin(rumbo) * f); u.corre.value.addScaledVector(u.viento.value, dt);
    u.pasa.value += dt * (1.6 + 1.2 * q); // lo que ha corrido el dibujo de los velos. Se va sumando: con reloj × velocidad, cada cambio de la racha lo movía de golpe tantos metros como minutos llevaras jugando, y parpadeaba
    if (dt > 0 && this.antes.distanceToSquared(cam) < 4) u.vel.value.lerp(new THREE.Vector3().subVectors(cam, this.antes).divideScalar(dt), Math.min(1, dt * 14)); else u.vel.value.set(0, 0, 0); this.antes.copy(cam); u.cam.value.copy(cam); u.asp.value = asp; u.px.value = 1 / alto;
  }
}
