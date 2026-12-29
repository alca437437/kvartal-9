// Niebla con volumen: la luz del sol entra entre los bloques y los árboles y se ve en el aire, en haces. Por cada punto de la pantalla se avanza hacia lo que hay
// detrás y en cada paso se pregunta si ahí da el sol: cerca, con el mapa de sombras de la escena (ramas, balcones, cables); lejos, con un plano que dice hasta qué
// altura llega la sombra de los edificios. Se calcula a media resolución, se suaviza respetando los bordes y se suma a la imagen antes de dibujar el arma.
// La idea de marchar por el mapa de sombras es la de three-good-godrays (Ameobea) y goodGodRays (n8python), escrita de nuevo para este motor.
import * as THREE from 'three';
import { LZ, LEE } from './noche.js';
import { HAZ, LEE_HAZ } from './linterna.js';

/** Hacia dónde está el sol: bajo, de mañana de invierno, y hacia el lado de la salida. */
export const SOL = (() => { const e = (25 * Math.PI) / 180, a = (34 * Math.PI) / 180; return new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)); })();
export const uSombra = { value: null }; // altura de la sombra de los edificios en cada punto del barrio
export const uCaja = { value: new THREE.Vector3(0, 0, 1) }; // esquina (x, z) y lado de ese plano

/** De las alturas de lo construido (n × n, en metros) a la altura hasta la que tapan el sol. Se barre desde el lado del sol: cada celda hereda la sombra de la anterior, algo más baja. */
export function sombraLarga(alturas, n, x0, z0, lado) {
  const S = new Float32Array(alturas), h = Math.hypot(SOL.x, SOL.z), ux = SOL.x / h, uz = SOL.z / h, porX = Math.abs(ux) >= Math.abs(uz), a = porX ? ux : uz, b = porX ? uz : ux, paso = Math.sign(a), corre = b / Math.abs(a), baja = ((lado / n) * SOL.y) / h / Math.abs(a);
  const en = porX ? (p, q) => q * n + p : (p, q) => p * n + q;
  for (let k = 1; k < n; k++) { const p = paso > 0 ? n - 1 - k : k, ant = p + paso; for (let q = 0; q < n; q++) { const f = q + corre, i = Math.floor(f), u = f - i; if (i < 0 || i >= n - 1) continue; const v = S[en(ant, i)] * (1 - u) + S[en(ant, i + 1)] * u - baja, c = en(p, q); if (v > S[c]) S[c] = v; } }
  const H = new Uint16Array(n * n); for (let i = 0; i < n * n; i++) H[i] = THREE.DataUtils.toHalfFloat(S[i]); uSombra.value?.dispose(); const t = new THREE.DataTexture(H, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; uSombra.value = t; uCaja.value.set(x0, z0, lado); return S;
}

let ruido3 = null; // ruido suave que se repite, para que la niebla vaya a bancos
function ruido() {
  if (ruido3) return ruido3; const n = 32, d = new Uint8Array(n ** 3); let s = 91; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, capas = [4, 8, 16].map((m) => [m, Float32Array.from({ length: m ** 3 }, az)]), su = (t) => t * t * (3 - 2 * t);
  for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0, p = 0.57; for (const [m, c] of capas) { const x = (i / n) * m, y = (j / n) * m, z = (k / n) * m, a = x | 0, b = y | 0, e = z | 0, u = su(x - a), w = su(y - b), t = su(z - e), q = (r, o, l) => c[(((e + l) % m) * m + ((b + o) % m)) * m + ((a + r) % m)]; const f = (l) => (q(0, 0, l) * (1 - u) + q(1, 0, l) * u) * (1 - w) + (q(0, 1, l) * (1 - u) + q(1, 1, l) * u) * w; v += p * (f(0) * (1 - t) + f(1) * t); p *= 0.5; } d[(k * n + j) * n + i] = Math.min(255, v * 255); }
  ruido3 = new THREE.Data3DTexture(d, n, n, n); Object.assign(ruido3, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); return ruido3;
}

const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const COMUN = `uniform highp sampler2D prof; uniform vec2 px; uniform vec4 pr; varying vec2 u; float zv(vec2 q){ float d=textureLod(prof,q,0.).r; return pr.x*pr.y/(pr.y-d*(pr.y-pr.x)); }
  /* cuánto cuenta un vecino que está a zq para un punto que está a z: lo de delante, nada; lo de detrás, poco, para que una rama fina sin vecinos suyos lleve la niebla del fondo sin que el canto de un bloque coja cerco */
  float cerca(float z, float zq, float tol){ return zq<z?max(1e-4,1.-(z-zq)/tol):max(.05,1.-(zq-z)/(tol*2.)); }`;
/** Lo que se comparte entre la vista y el tubo de la mira. */
export const AIRE = { luz: { value: new THREE.Color().setRGB(0.045, 0.062, 0.1) }, sombra: { value: new THREE.Color(0x161f2c) }, fuerza: { value: 1 }, banco: { value: 1 }, viento: { value: new THREE.Vector3() } };
export class Bruma {
  constructor(sol) {
    this.sol = sol; this.activa = true; const rt = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.a = rt(); this.b = rt();
    const u = () => ({ prof: { value: null }, px: { value: new THREE.Vector2() }, pr: { value: new THREE.Vector4() } }), mat = (f, ex = {}, op = {}) => new THREE.ShaderMaterial({ uniforms: { ...u(), ...ex }, vertexShader: VERT, fragmentShader: COMUN + f, depthTest: false, depthWrite: false, toneMapped: false, ...op });
    this.mMa = mat(`${LEE} ${LEE_HAZ} uniform highp sampler2DShadow sombra; uniform highp sampler3D ruido; uniform sampler2D larga; uniform mat4 aLuz, giro; uniform vec3 ojo, sol, luz, turbio, caja, viento; uniform float fuerza, banco; uniform vec2 zona;
      float da(vec3 p){ // 1 = al sol
        vec2 q=(p.xz-caja.xy)/caja.z; float h=textureLod(larga,q,0.).r, l=smoothstep(h-1.2,h+1.8,p.y); vec4 c=aLuz*vec4(p,1.); vec2 e=abs(c.xy-.5)*2.; float k=smoothstep(1.,.86,max(e.x,e.y)); if(k<=0.||c.z>1.) return l;
        return mix(l,texture(sombra,vec3(c.xy,c.z-.0008)),k); }
      // claros entre las nubes: el sol no llega parejo, y lo que pasa baja en columnas que corren despacio
      float claro(vec3 p){ vec3 e=normalize(vec3(-sol.z,0.,sol.x)), f=cross(sol,e); vec2 q=vec2(dot(p,e),dot(p,f))+viento.xz*.22; float a=textureLod(ruido,vec3(q*.027,.21),0.).r, b=textureLod(ruido,vec3(q*.105+.4,.63),0.).r; return mix(.04,2.1,smoothstep(.40,.64,a*.5+b*.5)); }
      void main(){
        float z=zv(u); vec3 v=vec3((u*2.-1.)*pr.zw,-1.); float lv=length(v); vec3 d=mat3(giro)*(v/lv); float L=min(z*lv,zona.x);
        float g=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), c=dot(d,sol);
        float fase=.13+.62*pow(max(0.,.5+.5*c),5.)+.85*pow(max(0.,c),12.); // casi toda la luz sigue hacia delante: los haces se ven mirando hacia el sol
        vec3 s=vec3(0.); float T=1., t0=0.;
        for(int i=0;i<PASOS;i++){ float k=(float(i)+1.)/float(PASOS), t1=L*k*(.35+.65*k), dt=t1-t0, t=t0+dt*g; t0=t1; vec3 p=ojo+d*t;
          float n=textureLod(ruido,(p+viento)*vec3(.021,.034,.021),0.).r, n2=textureLod(ruido,(p+viento*1.7)*vec3(.067,.09,.067)+.37,0.).r, m=smoothstep(.28,.78,n*.68+n2*.32);
          float ba=.030*banco*m*m*exp(-max(p.y,0.)*.62), ro=.0088*(.35+1.35*m)*exp(-max(p.y,0.)*.022)+ba*.6, a=exp(-ba*dt), b=.0088*t; // ba = bancos pegados al suelo
          s+=T*exp(-b*b)*(ro*dt*fase*da(p)*claro(p)*luz*fuerza+(1.-a)*turbio+(ro+ba*.5)*dt*.4*lzLuz(p)*exp(-max(p.y-5.,0.)*.16)+(ro+ba*.5)*dt*.06*hzLuz(p)); /* la linterna; sin columnas de luz hasta el cielo */ /* el aire también coge la luz de las ventanas y las farolas */ T*=a; }
        gl_FragColor=vec4(s,T); }`, { ...LZ, ...HAZ, sombra: { value: null }, ruido: { value: ruido() }, larga: uSombra, aLuz: { value: new THREE.Matrix4() }, giro: { value: new THREE.Matrix4() }, ojo: { value: new THREE.Vector3() }, sol: { value: SOL }, luz: AIRE.luz, turbio: AIRE.sombra, fuerza: AIRE.fuerza, banco: AIRE.banco, viento: AIRE.viento, caja: uCaja, zona: { value: new THREE.Vector2(170, 0) } }, { defines: { PASOS: 26 } });
    this.mSu = mat(`uniform sampler2D img; uniform vec2 dir; void main(){ float z=zv(u), w=0.; vec4 s=vec4(0.); for(int i=-3;i<=3;i++){ vec2 q=u+dir*px*float(i); float k=exp(-float(i*i)*.1)*cerca(z,zv(q),z*.06+.1); s+=textureLod(img,q,0.)*k; w+=k; } gl_FragColor=s/w; }`, { img: { value: null }, dir: { value: new THREE.Vector2() } });
    // al suavizarla y agrandarla se toma de los vecinos lo que está igual de lejos o más, nunca lo de delante: una rama fina lleva la niebla de lo que tiene detrás (si no, sale a trazos negros) y un muro no deja cerco oscuro en el cielo
    this.mPon = mat(`uniform sampler2D img; void main(){ float z=zv(u), w=0.; vec4 s=vec4(0.); vec2 f=u/px-.5, b=floor(f), r=f-b; for(int i=0;i<4;i++){ vec2 o=vec2(float(i&1),float(i>>1)), q=(b+o+.5)*px; float k=mix(1.-r.x,r.x,o.x)*mix(1.-r.y,r.y,o.y)*cerca(z,zv(q),z*.05+.1)+1e-5; s+=textureLod(img,q,0.)*k; w+=k; } gl_FragColor=s/w; }`, { img: { value: null } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mMa); this.malla.frustumCulled = false; this.esc = new THREE.Scene(); this.esc.add(this.malla); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  tamano(w, h) { this.w = Math.ceil(w / 2); this.h = Math.ceil(h / 2); this.a.setSize(this.w, this.h); this.b.setSize(this.w, this.h); }
  /** Suma la niebla a `rt`, que ya tiene la escena dibujada con su profundidad. */
  pintar(r, rt, cam) {
    const m = this.sol.shadow.map; if (!this.activa || !m?.depthTexture || !uSombra.value) return; const t = Math.tan((cam.fov * Math.PI) / 360), paso = (q, a) => { const u = q.uniforms; u.prof.value = rt.depthTexture; u.px.value.set(1 / this.w, 1 / this.h); u.pr.value.set(cam.near, cam.far, t * cam.aspect, t); this.malla.material = q; r.setRenderTarget(a); r.render(this.esc, this.cam); };
    const u = this.mMa.uniforms; u.sombra.value = m.depthTexture; u.aLuz.value.copy(this.sol.shadow.matrix); u.giro.value.extractRotation(cam.matrixWorld); u.ojo.value.setFromMatrixPosition(cam.matrixWorld);
    paso(this.mMa, this.a); this.mSu.uniforms.img.value = this.a.texture; this.mSu.uniforms.dir.value.set(1, 0); paso(this.mSu, this.b); this.mSu.uniforms.img.value = this.b.texture; this.mSu.uniforms.dir.value.set(0, 1); paso(this.mSu, this.a); this.mPon.uniforms.img.value = this.a.texture; paso(this.mPon, rt);
  }
}
