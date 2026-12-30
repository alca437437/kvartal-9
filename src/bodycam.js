// Lente de cámara corporal: gran angular curvado, exposición que tarda en adaptarse, color de vídeo, grano y viñeta.
import * as THREE from 'three';
import { Oclusion } from './oclusion.js';
import { uPx } from './ramaje.js';
import { cristalSucio, FRIO } from './frio.js';
import { AMPLIA } from './calidad.js';
import { Desenfoque } from './motor/desenfoque.js';
import { Suavizado } from './suaviza.js';
import { Resplandor } from './resplandor.js';

const VERT = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const RESPLANDOR = 0.15; // cuánto se suma del resplandor
export class Bodycam {
  constructor(render) {
    this.r = render; this.fuerza = 1; this.t = 0; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.golpe = 0; this.hueco = new THREE.Vector4();
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.oc = new Oclusion(); this.oa = new Oclusion({ radio: 0.07, fuerza: 1.7, cerca: 0.018, fina: 0.9, lejos: [3, 4], rebote: 0, contacto: false }); this.re = new Resplandor(); /* la del arma y las manos: la misma cuenta, en centímetros */ this.suave = new Suavizado(); this.des = new Desenfoque();
    const uno = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); this.ex = [uno(), uno()];
    this.mEx = new THREE.ShaderMaterial({ uniforms: { img: { value: null }, prev: { value: null }, k: { value: 1 } }, vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
      fragmentShader: `uniform sampler2D img,prev; uniform float k; varying vec2 u; void main(){ float s=0.; for(int i=0;i<4;i++) for(int j=0;j<4;j++){ vec3 c=clamp(textureLod(img,vec2(.2+.2*float(i),.2+.2*float(j)),6.).rgb,vec3(0.),vec3(4.)); s+=log(dot(c,vec3(.3,.59,.11))+.01); } float l=exp(s/16.); float o=clamp(.15/l,.6,2.5); float p=texture2D(prev,vec2(.5)).r; gl_FragColor=vec4(p<=0.?o:mix(p,o,k)); }` });
    this.mat = new THREE.ShaderMaterial({ uniforms: { img: { value: this.rt.texture }, ex: { value: null }, resp: { value: this.re.textura }, kr: { value: 1 }, asp: { value: 1 }, f: { value: 1 }, t: { value: 0 }, golpe: { value: 0 }, ciega: { value: 0 }, foco: { value: 0 }, agobio: { value: 0 }, mirilla: { value: new THREE.Vector4() }, px: { value: new THREE.Vector2() }, pf: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2() }, reduce: { value: 0 }, sucio: { value: cristalSucio(render) }, frio: { value: (this.frio = new THREE.Vector4(1, 0, 0, 0)) } }, vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: `${FRIO}
        #include <tonemapping_pars_fragment>
        uniform sampler2D img,ex,resp; uniform float kr; ${AMPLIA} uniform float asp,f,t,golpe,foco,ciega,agobio; uniform vec2 px,pf; uniform vec4 mirilla; varying vec2 u;
        float az(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){
          vec2 p=(u-.5)*vec2(asp,1.); float r2=dot(p,p), R=.25*(asp*asp+1.), k=.34*f;
          vec2 q=p*(1.+k*r2)/(1.+k*R); // barril: el centro se acerca y los bordes se curvan
          vec2 d=vec2(1./asp,1.); q.x+=golpe*.006*(az(vec2(floor(u.y*40.),floor(t*30.)))-.5);
          float brillo, dm0=length((.5+q*d-mirilla.xy)*vec2(asp,1.))-mirilla.z, limpio=1.-mirilla.w*smoothstep(.02,-.01,dm0); q+=desvia(u,asp,t,brillo)*limpio*vec2(asp,1.);
          float ca=(.0010+golpe*.004)*f*r2*4.; vec2 c=.5+q*d;
          vec3 col=vec3(texture2D(img,.5+q*(1.+ca)*d).r, texture2D(img,c).g, texture2D(img,.5+q*(1.-ca)*d).b);
          if(reduce>.01) col=max(vec3(0.),col+ampliada(c)-texture2D(img,c).rgb); // la escena viene a menos resolución
          vec3 b=(texture2D(img,c+vec2(px.x,0.)).rgb+texture2D(img,c-vec2(px.x,0.)).rgb+texture2D(img,c+vec2(0.,px.y)).rgb+texture2D(img,c-vec2(0.,px.y)).rgb)*.25;
          // al apuntar con la óptica se enfoca lo que se ve por ella: alrededor queda algo borroso, y dentro no hay grano
          float dm=length((c-mirilla.xy)*vec2(asp,1.))-mirilla.z, fu=mirilla.w*smoothstep(-.004,.05,dm), gr=1.-mirilla.w*.8*smoothstep(.004,-.004,dm);
          if(fu>.01){ vec3 s=col; for(int i=0;i<8;i++){ float an=float(i)*2.4, ra=(.35+.65*fract(float(i)*.618))*.0065*fu; s+=textureLod(img,c+vec2(cos(an),sin(an))*ra*d,1.3*fu).rgb; } col=s/9.; b=col; }
          col=max(vec3(0.),col+(col-b)*(.36*f+.55*reduce));                                   // nitidez de cámara barata
          { vec3 h=textureLod(resp,c,0.).rgb*kr; col+=h*(1.+.9*texture2D(sucio,u).g*frio.x)*mix(1.,.25,mirilla.w*smoothstep(.01,-.01,dm0)); } // las luces se desbordan, y a contraluz se ven las motas del cristal
          col*=mix(1.,texture2D(ex,vec2(.5)).r,.8*f);
          if(frio.x>.01) col=enfria(col,textureLod(img,c,5.).rgb*mix(1.,texture2D(ex,vec2(.5)).r,.8*f),u,asp,t,limpio*(1.-foco*.35),brillo);
          if(agobio>.01){ float bo=smoothstep(.12,.95,sqrt(r2)/sqrt(R))*agobio; vec3 s=col; for(int i=0;i<6;i++){ float an=float(i)*1.047+.4; s+=textureLod(img,c+vec2(cos(an),sin(an))*.008*bo*d,1.6*bo).rgb*mix(1.,texture2D(ex,vec2(.5)).r,.8*f); } col=mix(col,s/7.,min(1.,bo*1.4)); col*=1.-.42*bo; } // con las balas rozándote se cierra la vista por los lados
          float l=dot(col,vec3(.3,.59,.11)); col=mix(col,vec3(l)*vec3(.97,1.,1.02),.22*f+foco*.12+agobio*.22);
          col=mix(col,col*1.04+.006,f);
          float v=smoothstep(.35,1.05,sqrt(r2)/sqrt(R)); col*=1.-v*(.62*f+foco*.25);
          if(ciega>.001){ float ce=min(1.,ciega*1.25), an=smoothstep(.0,.8,sqrt(r2)/sqrt(R)); col=mix(col,vec3(dot(col,vec3(.33)))*vec3(1.05,1.,.93),min(1.,ciega*2.)); col+=vec3(1.,.985,.95)*(ce*ce*9.*(1.-an*.35)); } // el sensor quemado: todo blanco, y vuelve por los bordes
          // ya en color de pantalla, para que el suavizado vea los bordes como los ve el ojo; en alfa va cuánto grano toca aquí. El grano se echa al final (suaviza.js)
          col=ACESFilmicToneMapping(col); col=mix(pow(col,vec3(.41666))*1.055-.055,col*12.92,vec3(lessThanEqual(col,vec3(.0031308)))); gl_FragColor=vec4(col+golpe*vec3(.05,-.01,-.01),f*gr);
        }` });
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); this.malla.frustumCulled = false; this.esc = new THREE.Scene(); this.esc.add(this.malla);
  }
  /** Oclusión ambiental: 0 = apagada, 1 = ligera, 2 = completa. */
  sombrea(nivel) { this.oc.pon(nivel); this.oa.pon(nivel); this.om?.pon(nivel); }
  /** Luz rebotada y sombras de contacto. */
  ilumina(si) { this.luces = si; this.oc.ilumina(si); this.om?.ilumina(si); }
  /** Lo que se ve por la mira: otra cámara, con su propia imagen. Solo se pinta al apuntar, y su tamaño sale de lo que ocupa el ocular en pantalla. */
  visor(escena, cam, v) {
    if (!this.rm) { this.rm = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.om = new Oclusion({ rebote: 0 }); this.om.ilumina(this.luces !== false); this.om.pon(this.oc.nivel); this.cm = new THREE.PerspectiveCamera(20, 1, cam.near, cam.far); }
    const r = this.r, t = Math.min(1024, Math.ceil((v.diametro * this.alto) / 32) * 32), c = this.cm, u = v.uniformes, tw = Math.tan((cam.fov * Math.PI) / 360); if (this.rm.width !== t) { this.rm.setSize(t, t); this.om.tamano(t, t); }
    const ts = Math.tan((v.medio * 1.09) / v.aumento); c.fov = (Math.atan(ts) * 360) / Math.PI; c.updateProjectionMatrix(); c.position.setFromMatrixPosition(cam.matrixWorld);
    c.quaternion.copy(cam.quaternion).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), v.dir)); c.updateMatrixWorld(true);
    u.img.value = this.rm.texture; u.res.value.set(this.rt.width, this.rt.height); u.tw.value.set(tw * cam.aspect, tw); u.eje.value.set(v.dir.x / -v.dir.z, v.dir.y / -v.dir.z); u.ts.value = ts;
    v.antes?.((t * tw) / ts, c, t); const au = escena.matrixWorldAutoUpdate; escena.matrixWorldAutoUpdate = false; uPx.value = (2 * ts) / t; r.setRenderTarget(this.rm); r.clear(); r.render(escena, c); escena.matrixWorldAutoUpdate = au; v.despues?.();
    this.om.pintar(r, this.rm, c);
    if (this.bruma?.activa) { if (!this.bm) { this.bm = new this.bruma.constructor(this.bruma.sol); } if (this.bm.lado !== t) this.bm.tamano((this.bm.lado = t), t); this.bm.pintar(r, this.rm, c); }
  }
  /** w, h = lienzo; la escena se pinta a esa medida por `escala`. */
  tamano(w = this.ancho, h = this.alto, escala = this.escala ?? 1) { this.ancho = w; this.alto = h; this.escala = escala; const a = Math.max(2, Math.round(w * escala)), b = Math.max(2, Math.round(h * escala)), u = this.mat.uniforms; this.rt.setSize(a, b); this.oc.tamano(a, b); this.oa.tamano(a, b); this.re.tamano(a, b); this.suave.tamano(Math.round(w), Math.round(h)); this.bruma?.tamano(a, b); u.px.value.set(1 / a, 1 / b); u.pf.value.set(1 / w, 1 / h); u.res.value.set(a, b); u.reduce.value = 1 - escala; u.asp.value = w / h; }
  pintar(escena, cam, armaEsc, armaCam, dt, foco = 0, visor = null, obtura = 0) { // obtura = segundos que «se queda abierto» el obturador para lo que va en las manos
    const r = this.r, u = this.mat.uniforms; this.t += dt; this.golpe = Math.max(0, this.golpe - dt * 2.6); this.ciega = Math.max(0, (this.ciega || 0) - dt / 2.5); this.mat.uniforms.ciega.value = Math.min(1, this.ciega);
    // lo que va a tapar la mira se marca antes en profundidad: así no se calcula dos veces
    this.disco ??= (() => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.ShaderMaterial({ colorWrite: false, uniforms: { c: { value: new THREE.Vector4() } }, vertexShader: 'uniform vec4 c; void main(){ gl_Position=vec4(c.xy+position.xy*c.zw,-.9999,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }' })); m.frustumCulled = false; m.renderOrder = -1e6; escena.add(m); return m; })(); this.disco.visible = !!visor?.disco;
    if (visor?.disco) this.disco.material.uniforms.c.value.set(visor.centro.x * 2 - 1, visor.centro.y * 2 - 1, visor.disco / cam.aspect, visor.disco);
    uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / this.rt.height; r.setRenderTarget(this.rt); r.clear(); r.render(escena, cam); this.disco.visible = false; this.oc.pintar(r, this.rt, cam, null, !!this.bruma?.activa); this.bruma?.pintar(r, this.rt, cam); if (armaEsc) { if (visor) { this.visor(escena, cam, visor); r.setRenderTarget(this.rt); } r.setRenderTarget(this.rt); r.clearDepth(); r.render(armaEsc, armaCam); this.oa.pintar(r, this.rt, armaCam, visor ? this.hueco.set(visor.centro.x, visor.centro.y, visor.radio, 1) : null); }
    const img = armaEsc && obtura > 0 ? this.des.pinta(r, this.rt, armaEsc, armaCam, obtura, dt) : this.rt.texture; if (armaEsc && (obtura > 0 || this.des.viva)) this.des.guarda(armaEsc, armaCam); this.des.viva = obtura > 0; u.img.value = img;
    this.malla.material = this.mEx; this.mEx.uniforms.img.value = img; this.mEx.uniforms.prev.value = this.ex[0].texture; this.mEx.uniforms.k.value = 1 - Math.exp(-dt * 1.7); r.setRenderTarget(this.ex[1]); r.render(this.esc, this.cam); this.ex.reverse(); this.re.pinta(r, img, this.ex[0].texture, this.rt.width, this.rt.height); u.kr.value = this.re.nivel * RESPLANDOR;
    this.malla.material = this.mat; u.ex.value = this.ex[0].texture; u.f.value = this.fuerza; u.t.value = this.t % 60; u.golpe.value = this.golpe; u.foco.value = foco; u.agobio.value = Math.min(1, this.agobio || 0) * (armaEsc ? 1 : 0); if (visor) u.mirilla.value.set(visor.centro.x, visor.centro.y, visor.radio, visor.fuera); else u.mirilla.value.w = 0; this.suave.pinta(r, this.esc, this.cam, this.t);
  }
}
