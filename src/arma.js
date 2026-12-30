// Las armas en primera persona: manos, muelles, recarga a mano, inspección, cambio de arma y puntería libre.
import * as THREE from 'three';
import { crearPistola, TIPOS } from './pistolas.js';
import { Mano, matriz, mezclar, mano } from './manos.js';
import { pista, suave } from './animaciones.js';
import { ponReloj } from './reloj.js';
import { Recarga, Caida, anatomia } from './motor/recarga.js';
import { Tendones, aparta, esferas, mezD } from './motor/esqueleto.js';
import { Curador } from './curas.js';
import { POSTURAS } from './posturas.js';
import { nuevo } from './objetos.js';
import { LENTE } from './razor.js';
import * as S from './sonido.js';
const A1 = new THREE.Vector3(), A2 = new THREE.Vector3();

const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, lerp = THREE.MathUtils.lerp, sm = THREE.MathUtils.smoothstep, lim = THREE.MathUtils.clamp;
const UNO = new V(1, 1, 1), euler = (x, y, z) => new Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));

/** Muelle con masa: persigue `o` y se pasa un poco. */
class Muelle {
  constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  tick(o, dt) { for (let n = Math.ceil(dt / 0.008), h = dt / n; n--;) { this.v += (this.k * (o - this.x) - this.c * this.v) * h; this.x += this.v * h; } return this.x; }
}
/** Retroceso: un golpe que llega a `pico` y vuelve a su sitio antes de la bala siguiente, así todos los de una ráfaga son iguales. `w` = viveza; `z` = freno (por debajo de 1 se pasa un poco al volver). */
class Golpe {
  constructor(w, z) { this.w = w; this.z = z; this.x = 0; this.v = 0; this.f = w * Math.exp((z / Math.sqrt(1 - z * z)) * Math.acos(z)); }
  da(pico) { this.v += pico * this.f; }
  tick(_, dt) { const { w, z } = this; for (let n = Math.ceil(dt / 0.002), h = dt / n; n--;) { this.v += (-w * w * this.x - 2 * z * w * this.v) * h; this.x += this.v * h; } return this.x; }
}
/** Por dónde va el cerrojo `t` segundos después del tiro: se abre de golpe, frena contra el muelle y vuelve cada vez más deprisa. */
const ciclo = (t, [a, b]) => (t < a ? Math.sin((t / a) * Math.PI * 0.5) : t < a + b ? 1 - ((t - a) / b) ** 1.7 : 0);
const POSES = { // posición y giro de la pistola respecto al ojo
  cadera: { p: [0.052, -0.12, -0.465], r: [0.004, 0.006, 0.05] }, carrera: { p: [0.115, -0.165, -0.375], r: [-0.05, 0.27, 0.12] }, baja: { p: [0.05, -0.38, -0.3], r: [-0.9, 0.3, 0.1] },
};
const POSES_F = { // las mismas, con el fusil: va más cerca y la culata queda por detrás del ojo
  cadera: { p: [0.084, -0.145, -0.34], r: [0.012, 0.03, 0.04] }, carrera: { p: [0.092, -0.134, -0.4], r: [-0.27, 0.7, 0.2] }, baja: { p: [0.1, -0.52, -0.2], r: [-1.0, 0.35, 0.1] },
};
export const HOMBRO = { d: new V(0.2, -0.27, 0.25), i: new V(-0.2, -0.28, 0.03) };
/** Correr. `f` avanza π por pisada (0 = cae el pie derecho). Los brazos son pesos colgados del tronco: caen un poco DESPUÉS que el cuerpo, los hombros giran al revés que la cadera,
 *  y el pie derecho pesa algo más que el izquierdo (un ocho perfecto se ve de máquina). Devuelve [x, y, z, cabeceo, giro, alabeo] que se suma a la pose. */
function zancada(f, fusil) {
  const s = Math.sin, k = Math.cos, w = 1 + 0.13 * s(f + 0.4) + 0.1 * s(f * 0.31) + 0.07 * s(f * 0.173 + 1), bote = -k(2 * f - 0.75) - 0.28 * k(4 * f - 1.5); // cae deprisa y sube despacio
  return fusil ? [0.026 * s(f - 0.3) * w, 0.0165 * bote * w, 0.017 * s(f + 0.7), -0.042 * k(2 * f - 1.25) * w + 0.035 * s(f - 0.5), 0.105 * s(f - 0.55) * w, 0.12 * s(f - 0.4) * w]
    : [0.012 - 0.03 * s(f - 0.25), 0.012 * bote * w + 0.034 * s(f - 0.25), -0.082 * s(f - 0.25) * w, 0.15 * s(f - 0.5) * w - 0.035 * k(2 * f - 1.25), 0.15 * s(f - 0.45), 0.09 * s(f - 0.7) * w];
}
/** Con pistola se corre a una mano: la izquierda va suelta, medio cerrada, y bracea al contrario que la derecha. En el marco de la cámara. */
const SUELTA = { thumb: [0.3, 0, 0.2, 0.15], index: [0.72, 0, 0.95, 0.5], middle: [0.82, 0, 1.02, 0.55], ring: [0.9, 0, 1.05, 0.55], pinky: [0.98, 0, 1.05, 0.55] };
const bracea = (f) => { const s = -Math.sin(f - 0.25), y = -Math.cos(2 * f - 0.75); return mano('i', [-0.185 + 0.05 * s, -0.25 + 0.068 * s + 0.01 * y, -0.31 - 0.115 * s], [0.16 + 0.14 * s, 0.68 + 0.04 * s, -0.75], [0.8, 0.5, 0.4]); };
const CADERA = { p: [-0.15, -0.36, -0.2], d: { thumb: [0.1, 0, 0.2, 0.2], index: [0.25, 0, 0.35, 0.2], middle: [0.35, 0, 0.45, 0.25], ring: [0.42, 0, 0.5, 0.3], pinky: [0.5, 0, 0.55, 0.3] } }; // la izquierda, suelta, mientras se gira la pistola con la otra
const BOMBA = 0.7, BOMBEO = [[0.17, 'bombaA', [0.35, 0.55]], [0.4, 'bombaC', [-0.45, -0.7]]]; // la escopeta tras cada tiro: cuándo tira y cuándo empuja
/** El golpe con el arma: se recoge, sale por delante cruzándose y vuelve. [s, x, y, z, cabeceo, giro, alabeo] para arma larga y para pistola. */
const PEGA = 0.56, GOLPE_L = [[0, 0, 0, 0, 0, 0, 0], [0.08, 0.05, -0.01, 0.07, 0.1, -0.25, -0.12], [0.16, -0.07, 0.045, -0.17, 0.22, 0.62, 0.42], [0.24, -0.08, 0.03, -0.13, 0.16, 0.66, 0.46], [0.56, 0, 0, 0, 0, 0, 0]], GOLPE_C = [[0, 0, 0, 0, 0, 0, 0], [0.08, 0.045, 0.02, 0.09, 0.32, -0.12, -0.1], [0.16, -0.055, 0.02, -0.2, -0.1, 0.2, 0.3], [0.24, -0.06, -0.01, -0.15, -0.2, 0.22, 0.34], [0.56, 0, 0, 0, 0, 0, 0]];
const golpea = (t, L) => { let i = 0; while (i < L.length - 2 && t > L[i + 1][0]) i++; const a = L[i], b = L[i + 1], w = sm(t, a[0], b[0]); return a.slice(1).map((v, k) => lerp(v, b[k + 1], w)); };
const FUEGO = 0.045, bomba = (t) => sm(t, 0.17, 0.33) * (1 - sm(t, 0.38, 0.53));
export class Arma {
  constructor(entorno, tela) {
    this.escena = new THREE.Scene(); this.escena.environment = entorno;
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.008, 5);
    this.sol = new THREE.DirectionalLight(0xffd9a6, 1.5); this.escena.add(this.sol, this.sol.target); this.relleno = new THREE.HemisphereLight(0xe6e2da, 0x6f6c66, 0.5); this.escena.add(this.relleno);
    this.luz = new THREE.PointLight(0xffb765, 0, 3, 1.5); this.escena.add(this.luz);
    this.D = new Mano('d'); this.I = new Mano('i'); this.tD = new Tendones(); this.tI = new Tendones(); this.empuje = new V(); this.escena.add(this.D.grupo, this.I.grupo);
    this.curador = new Curador(this.escena);
    this.fuego = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { s: { value: 0 }, n: { value: 5 }, q: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      // lenguas de gas desiguales que nacen en la boca y un núcleo casi blanco; en unas centésimas crece y se apaga de fuera adentro
      fragmentShader: 'varying vec2 u; uniform float s,n,q; void main(){ float r=length(u)*2., a=atan(u.y,u.x), l=pow(.5+.5*sin(a*n+s),2.2)*(.62+.38*sin(a*2.+s*3.7)), d=.10*sin(a*13.+s*5.)+.06*sin(a*23.-s*9.); float R=(.30+.70*l+d*l)*(1.-.35*q), k=smoothstep(R,R*.12,r), c=smoothstep(.30-.12*q,.02,r); vec3 e=mix(vec3(1.,.30,.06),vec3(1.,.70,.32),k)*k*3.4+vec3(1.,.9,.72)*c*6.; gl_FragColor=vec4(e*(1.-q*.75),max(k,c)*(1.-q*.6)); }' }));
    this.fuego.visible = false; this.escena.add(this.fuego); this.dir = new V(0, 0, -1); this.bocaPos = new V(); this.armas = {}; this.obj = null; this.resp = 0; this.temple = this.prisa = 1; /* mejoras: lo que retrocede y lo rápido que recargas */ this.aumento = this.zoomA = 1; // aumento de la óptica: el pedido y el que lleva el anillo ahora this.poner(nuevo('m4a4'));
  }

  /** Apunta en el objeto lo que lleva el arma ahora mismo. */
  anota() { if (this.obj) this.obj.estado = { cargador: this.cargador, recamara: this.recamara, auto: this.auto }; }
  /** Saca un arma del inventario. Cada una guarda su propio cargador. */
  poner(o) {
    const tipo = o.id; this.anota(); this.obj = o;
    if (this.pist) { this.grupo.visible = this.enMano.visible = this.cae.visible = false; }
    this.tipo = tipo; this.cfg = TIPOS[tipo]; this.P = POSTURAS[tipo]; const F = this.cfg.fusil; this.PO = this.cfg.cadera ? { ...(F ? POSES_F : POSES), cadera: this.cfg.cadera, comun: (F ? POSES_F : POSES).cadera } : F ? POSES_F : POSES;
    let a = this.armas[tipo]; if (!a) { a = this.armas[tipo] = this.montar(tipo); }
    this.pist = a.pist; this.grupo = a.pist.grupo; this.enMano = a.enMano; this.cae = a.cae; this.magEnArma = a.magEnArma; this.visor = null; this.grupo.visible = true; this.pist.cargador.visible = !this.cfg.tubo; Object.assign(this, o.estado);
    { const f = this.cfg.fuego; this.fuego.scale.set(f.tam / 0.2, (f.tam / 0.2) * f.chato, 1); this.fuego.material.uniforms.n.value = f.puntas; } this.quieta();
  }
  /** Tras mover cosas en el inventario: si la que llevabas ya no está puesta, pasa a otra; y sin ninguna, manos vacías. */
  ajusta(armas) { if (this.pide && !armas.includes(this.pide)) this.pide = null; if (this.obj && armas.includes(this.obj)) return; const o = armas.find(Boolean); if (o) return this.poner(o); this.cancelar(true); this.anota(); this.obj = null; }
  /** Crea el modelo y las copias del cargador (la de la mano y la que cae). */
  montar(tipo) {
    const pist = crearPistola(tipo); pist.grupo.matrixAutoUpdate = false; this.escena.add(pist.grupo);
    pist.grupo.updateMatrixWorld(true); const magEnArma = pist.cargador.matrixWorld.clone();
    const copia = () => { const g = new THREE.Group(), c = pist.cargador.clone(true); c.matrixAutoUpdate = true; c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); g.add(c); g.matrixAutoUpdate = false; g.visible = false; this.escena.add(g); return g; };
    const cae = copia(), b = cae.getObjectByName('lleno'); if (b) b.visible = false; return { pist, magEnArma, enMano: copia(), cae };
  }

  /** El modelo de un arma aunque no la lleves en la mano: para enseñar su cargador. */
  modelo(tipo) { const a = (this.armas[tipo] ??= this.montar(tipo)); if (this.pist !== a.pist) a.pist.grupo.visible = false; return a; }
  /** El arma en la mano, como nueva. */
  reset() { this.obj.estado = nuevo(this.tipo).estado; Object.assign(this, this.obj.estado); this.quieta(); }
  quieta() {
    Object.assign(this, { accion: null, pide: null, sacando: false, ipU: null, antes: '', t: 0, mira: 0, vMira: 0, encarada: false, carrera: 0, espera: 0, corr: 0, baja: 0, tCz: 9, echada: true, gat: 0, tFuego: 0, dispersion: 0, retraida: 0, guardada: 1, dedo: 0, tBomba: 0, tPega: 0, rapida: false, libre: 0, rx: 0, ry: 0, zoom: 0, foco: 0, lev: 0, hecho: {} });
    // Masa de la pistola: se retrasa al girar, se inclina al arrancar y al frenar, y golpea al disparar
    const F = this.cfg.fusil; this.m = { gx: new Muelle(F ? 92 : 120, F ? 12 : 13), gy: new Muelle(F ? 92 : 120, F ? 12 : 13), px: new Muelle(95, 12), py: new Muelle(110, 12), pz: new Muelle(260, 21), rx: new Muelle(210, 17), ry: new Muelle(190, 17), rz: new Muelle(150, 13), pv: new Muelle(F ? 46 : 60, F ? 6.4 : 7) };
    this.camM = { cab: new Muelle(150, 13), alab: new Muelle(130, 12) }; this.camA = { cab: 0, giro: 0, alab: 0 };
    { const { w, z } = this.cfg.patada, g = (f = 1) => new Golpe(w * f, z); this.k = { z: g(), x: g(), y: g(0.92), r: g(0.85), hz: new Golpe(F ? 13 : 15, 0.6) }; } // hz: lo que el arma se hunde en el hombro; se nota al empezar y al acabar la ráfaga, y no toca la puntería
    this.pist.cargador.visible = !this.cfg.tubo; this.enMano.visible = this.cae.visible = false; this.caida = null; this.tD.suelta(); this.tI.suelta(); this.empuje.set(0, 0, 0);
  }

  get abierta() { return !this.cfg.sinReten && !this.recamara && this.cargador && this.cargador.balas === 0; }
  get ocupada() { return this.accion === 'recarga'; }

  /** Pide otra arma: baja la que lleva y sube la nueva. */
  cambiar(o) { if (!o || this.accion === 'recarga' || (this.pide ?? this.obj) === o) return false; this.cancelar(); this.pide = o; S.rebusca(); return true; }
  /** Anillo de aumentos: `n` pasos (la rueda), o de un extremo al otro sin decir cuánto. Devuelve el aumento, o null si el arma no tiene óptica. */
  gira(n) { const o = this.cfg.optica; if (!this.obj || !o || this.accion || this.pide) return null; const a = this.aumento, v = n ? lim(a * 1.25 ** n, 1, o) : a > 1.05 ? 1 : o; this.aumento = v > o * 0.93 ? o : v < 1.07 ? 1 : v; if (this.aumento !== a) S.clic(2300 + this.aumento * 130); return this.aumento; }
  modo() { if (!this.obj || !this.cfg.auto || this.ocupada) return null; this.auto = !this.auto; S.clic(3400); this.m.rz.v += 0.25; return this.auto ? 'Ráfaga' : 'Tiro a tiro'; }

  /** ¿El arma va a poder disparar enseguida? Entonces el clic se guarda (main.js) en vez de perderse. */
  get enBreve() { return !!this.obj && !this.accion && !this.pide && !(this.cfg.tubo && this.tBomba > 0.3) && (this.espera > 0 || this.carrera > 0.35 || this.guardada > 0.2); }
  /** `nuevo` = acaba de apretar el gatillo; al mantenerlo, solo sigue disparando en automático. */
  disparar(nuevo = true) {
    if (this.accion === 'mirar') { this.cancelar(); return false; } if (this.accion === 'recarga' && this.cfg.tubo && nuevo) { this.clip.corta(this.t); this.dur = this.clip.dur; return false; } // con el gatillo se deja de meter cartuchos
    if (!this.obj || this.accion || this.pide || this.espera > 0 || (!nuevo && (!this.auto || !this.recamara)) || this.carrera > 0.35 || this.guardada > 0.2 || this.retraida > 0.6) return false;
    const R = this.cfg; this.espera = Math.max(this.espera, -0.02) + R.cadencia; this.gat = 1;
    if (!this.recamara) { S.clic(2600); this.m.rx.v -= 0.5; return false; }
    this.recamara = false; if (this.cargador && this.cargador.balas > 0) { this.cargador.balas--; this.recamara = true; }
    const p = R.patada, k = this.temple * lerp(1, p.mirando, this.mira) * (0.96 + Math.random() * 0.08), a = () => Math.random() - 0.5;
    { const q = lerp(1, 0.55, this.mira * (this.zoomA - 1) / 5); this.k.z.da(p.atras * k * q); this.k.x.da(p.sube * k * q); this.k.y.da(-p.lado * (0.5 + a()) * k * q); this.k.r.da(-p.ladea * (0.75 + a() * 0.5) * k * q); this.k.hz.da(p.peso * k); }
    if (R.tubo) this.tBomba = BOMBA; else { this.tCz = 0; this.echada = false; } this.tFuego = FUEGO; this.fuego.rotation.z = R.fuego.chato < 1 ? a() * 0.5 : Math.random() * 6; this.fuego.material.uniforms.s.value = Math.random() * 9; this.dispersion = Math.min(1, this.dispersion + 0.35);
    return true;
  }

  recargar(chaleco) {
    if (!this.obj || this.accion === 'recarga' || this.pide || this.tBomba > 0) return null; const R = this.cfg;
    if (R.tubo) { const hay = chaleco.filter((c) => c.id === R.balas && c.balas > 0).reduce((n, c) => n + c.balas, 0), n = R.capacidad - this.cargador.balas; if (n <= 0) return 'El tubo está lleno'; if (!hay) return `No te quedan cartuchos para la ${R.nombre}`; this.metera = Math.min(n, hay); }
    else {
    const mejor = chaleco.filter((c) => c.id === this.cfg.mag && c.balas > 0).sort((a, b) => b.balas - a.balas)[0];
    if (!mejor) return `No te quedan cargadores con balas para ${this.cfg.nombre}`; if (this.cargadorFuera) { this.acaba = true; this.luego = chaleco; return null; } this.nuevo = mejor; } this.cancelar(true); this.luego = null;
    this.vacia = !this.recamara; this.accion = 'recarga'; this.rapida = false; this.pista = this.vacia ? 'vacia' : 'tactica'; this.clip = new Recarga(this, this.pista); this.dur = this.clip.dur; this.t = 0; this.hecho = {}; this.chaleco = chaleco; this.libre = 0; return null;
  }

  /** Otra vez «recargar» nada más empezar: va más deprisa y el cargador viejo se tira, con las balas que tenga. */
  deprisa() { if (this.accion !== 'recarga' || this.cfg.tubo || this.rapida || this.t > 0.6 || this.vacia) return false; this.rapida = true; return true; }
  /** Culatazo. Devuelve false si no se puede. */
  pega() { if (!this.obj || this.accion === 'recarga' || this.pide || this.tPega > 0 || this.guardada > 0.2 || this.tBomba > 0) return false; this.cancelar(true); this.tPega = PEGA; this.espera = Math.max(this.espera, PEGA * 0.85); S.recarga('ropa', 0.7, !!this.cfg.fusil); return true; }

  inspeccionar() { if (!this.obj || this.accion || this.pide) return false; this.accion = 'mirar'; this.pista = 'mirar'; this.clip = new Recarga(this, 'mirar'); this.dur = this.clip.dur; this.t = 0; this.hecho = {}; this.rx = this.ry = this.zoom = 0; this.acaba = false; this.luego = null; return true; }
  /** Inspeccionando, con el cargador en la mano. */
  get cargadorFuera() { return this.accion === 'mirar' && !this.libre && !!this.clip.G.muestra && this.clip.fuera(this.t) > 0.0005 && this.t < this.clip.G.dentro; }
  /** Deja de inspeccionar. Con el cargador en la mano, primero lo mete, deprisa; con `ya`, se corta donde esté. */
  cancelar(ya = false) { if (!ya && this.cargadorFuera) { this.acaba = true; return; } if (this.accion === 'mirar') { this.accion = null; this.acaba = false; this.resto = this.pr ? [...this.pr] : null; this.restoW = 1; this.libre = 0; this.enMano.visible = false; this.pist.cargador.visible = !this.cfg.tubo; } }

  /** Lo que se ve al mirar el cargador fuera (o la recámara de la escopeta): cuántas quedan. */
  cuenta() { if (!this.cargador) return 'Sin cargador'; const n = this.cargador.balas, c = this.cfg.capacidad, t = this.cfg.tubo; return `${n} de ${c} ${t ? 'cartuchos' : 'balas'}${this.recamara ? ` y ${t ? 'uno' : 'una'} en la recámara` : ', recámara vacía'}`; }
  /** Algo que pasa en un instante de la recarga: suena, empuja el arma y la cámara, y mueve cargadores. */
  suceso(q, e) {
    const m = this.m; const ve = (b) => { const l = this.enMano.getObjectByName('lleno'); if (l) l.visible = b; }; if (q.s) S.recarga(q.s, q.v, !!this.cfg.fusil); if (q.g) { m.rx.v += q.g[0]; m.rz.v += q.g[1]; m.py.v += q.g[2]; m.pz.v += q.g[3]; } if (q.c) { this.camM.cab.v += q.c[0]; this.camM.alab.v += q.c[1]; }
    if (q.f === 'tira') { this.caida = new Caida(this, this.grupo.matrix, new V(0, -1, 0).applyQuaternion(e.camQ.clone().invert())); this.pist.cargador.visible = false; }
    if (q.f === 'saca') { this.pist.cargador.visible = false; this.enMano.visible = true; ve(this.cargador?.balas > 0); } if (q.f === 'cambia') ve(true); if (q.f === 'coge') { this.enMano.visible = true; ve(true); } if (q.f === 'mete') { this.enMano.visible = false; this.cargador.balas += this.chaleco.gasta(this.cfg.balas, 1); } if (q.f === 'encaja') this.encajar(e); if (q.f === 'dice') e.aviso(this.cuenta()); if (q.f === 'vuelve') { this.pist.cargador.visible = true; this.enMano.visible = false; }
    if (q.f === 'cierra') { this.hecho.cierra = true; if (this.cargador.balas > 0) { this.cargador.balas--; this.recamara = true; } }
  }
  /** Un punto del arma (la boca, la ventana) en el espacio de la cámara del mundo: el arma se dibuja con otro campo de visión y así caen en el mismo sitio de la pantalla. */
  enMundo(p) { const v = p.clone().applyMatrix4(this.grupo.matrix); v.x /= this.esc; v.y /= this.esc; return v; }
  una(k, cond, f) { if (cond && !this.hecho[k]) { this.hecho[k] = true; f(); } }

  tick(dt, e) { // e: apuntando, corriendo, vel, fase, dx, dy, temblor, pared, oculta, aspecto, aviso, desvio:{x,y}, acel:{x,z}, vy, sueltaT, fovMundo, camQ, luz, cansancio, sueltaCargador
    const m = this.m, ap = (v, o, k) => lerp(v, o, 1 - Math.exp(-k * dt)); this.espera -= dt; this.tFuego -= dt; this.dispersion = Math.max(0, this.dispersion - dt * 2.6);
    if (this.accion === 'mirar' && (e.apuntando || e.corriendo || e.oculta)) this.cancelar(e.oculta);
    const act = this.accion; { // encarar: el arma arranca con su peso, llega deprisa y se asienta contra la cara
      const o = e.apuntando && !act && !e.pared && !this.pide && !(this.tPega > 0.1) ? 1 : 0, w = this.cfg.encara, j = this.mira - o, q = this.vMira + j * w, x = Math.exp(-w * dt), antes = this.mira; this.mira = lim(o + (j + q * dt) * x, 0, 1); this.vMira = (this.vMira - q * w * dt) * x;
      if (o && antes < 0.9 && this.mira >= 0.9) { m.pz.v += this.cfg.fusil ? 0.09 : 0.05; m.rz.v += 0.12; } if (!!o !== this.encarada) { this.encarada = !!o; if (!act && this.obj && this.guardada < 0.2) S.recarga('ropa', 0.22, !!this.cfg.fusil); }
    } { // arrancar y parar: el arma se queda atrás al salir y se va hacia delante al frenar
      const o = e.corriendo && !act ? 1 : 0; if (o !== this.corria) { if (this.corria !== undefined && this.guardada < 0.2 && !act) { const F = this.cfg.fusil ? 1 : 0.75; if (o) { m.pz.v += 0.34 * F; m.py.v -= 0.26 * F; m.rx.v += 0.5 * F; m.rz.v -= 0.7 * F; S.recarga('ropa', 0.25, !!this.cfg.fusil); } else if (!e.gatillo) { m.pz.v -= 0.4 * F; m.py.v -= 0.22 * F; m.rx.v -= 0.9 * F; m.rz.v += 0.6 * F; } } this.corria = o; }
      const w = e.gatillo ? 36 : o ? 15 : 13, j = this.carrera - o, q = (this.vCarr || 0) + j * w, x = Math.exp(-w * dt); this.carrera = lim(o + (j + q * dt) * x, 0, 1); this.vCarr = ((this.vCarr || 0) - q * w * dt) * x; }
    this.retraida = ap(this.retraida, e.pared && !act ? 1 : 0, 11); this.tBomba = Math.max(0, this.tBomba - dt); this.guardada = ap(this.guardada, e.oculta || (this.pide && !this.acaba) || !this.obj ? 1 : 0, this.pide ? 10 : 6.5);
    if (this.sacando && this.guardada < 0.03) this.sacando = false;
    if (this.pide && this.guardada > 0.95) { const t = this.pide, c = this.carrera; this.poner(t); this.carrera = c; this.sacando = true; this.m.rx.v += 0.8; S.clic(1700); e.aviso(this.cfg.nombre); }
    const mi = this.mira, t = performance.now() / 1000, PO = this.PO;

    // --- acción en curso ---
    let peso = 0; const u = (this.t += act ? dt * (act === 'recarga' ? this.prisa * (this.rapida ? 1.38 : 1) : !this.acaba ? 1 : this.t > this.clip.G.espera[0] && this.t < this.clip.G.espera[1] ? 9 : 2.3) : 0);
    if (act === 'recarga') {
      peso = 1; for (let i = 0; i < this.clip.ev.length; i++) if (u > this.clip.ev[i].t) this.una(i, true, () => this.suceso(this.clip.ev[i], e));
    } else if (act === 'mirar') {
      if (e.sueltaT && !this.libre) this.pulsada = false;
      if (this.pulsada && u > 0.3) this.libre = 1; else if (this.libre && !this.pulsada) this.cancelar();
      if (this.libre) { this.ry = lim(this.ry - e.dx * 0.005, -1, 1); this.rx = lim(this.rx - e.dy * 0.005, -0.45, 0.6); this.t = Math.min(this.t, 0.32); }
      else { const q = this.clip; for (let i = 0; i < q.ev.length; i++) if (u > q.ev[i].t) this.una(i, true, () => this.suceso(q.ev[i], e)); }
      if (this.acaba && this.t > this.clip.G.dentro) { const l = this.luego; this.cancelar(true); this.luego = null; if (l) this.recargar(l); }
      peso = 1;
    }
    if (act && this.t >= this.dur) { this.accion = null; this.libre = peso = 0; }
    this.foco = ap(this.foco, act === 'mirar' ? 1 : 0, 6);

    // --- pose base ---
    const p = new V(), r = new V(), suma = (o, w) => { p.x += o.p[0] * w; p.y += o.p[1] * w; p.z += o.p[2] * w; r.x += o.r[0] * w; r.y += o.r[1] * w; r.z += o.r[2] * w; };
    const g = this.guardada, c = this.carrera * (1 - g), a = peso * (1 - g) * (1 - c), k = Math.max(0, 1 - g - c - a), M = this.cfg.mira;
    let rec = this.accion ? suave(this.clip.arma, this.t, (this.pr ??= [])) : null; if (rec && this.libre) { const y = this.ry, w = this.wl = ap(this.wl ?? 0, 1, 10), q = this.cfg.fusil ? [-0.045, 0.06, -0.02, this.rx + 0.15, y > 0 ? y * 0.6 : y * 0.15, y > 0 ? y * -0.6 : y * -0.8] : [-0.015, 0.085, 0.05, this.rx + 0.18, y > 0 ? y * 0.85 : y * 0.15, y > 0 ? y * -0.35 : y * -1.15]; for (let i = 0; i < 6; i++) rec[i] = lerp(rec[i], q[i], w); } else this.wl = 0;
    if (this.resto) { this.restoW = ap(this.restoW, 0, 11); if (this.restoW < 0.01 || rec) this.resto = null; } // al cortar una animación el arma vuelve sola, sin saltos
    suma(PO.baja, g); suma(PO.carrera, c); suma(PO.cadera, k * (1 - mi)); suma({ p: [-M.x, -M.y, M.ojo ?? -0.47], r: [0, 0, 0] }, k * mi);
    if (rec) { suma(PO.comun ?? PO.cadera, a * (1 - mi)); suma({ p: [-M.x, -M.y, M.ojo ?? -0.47], r: [0, 0, 0] }, a * mi); suma({ p: rec, r: rec.slice(3) }, a); } // va sobre la pose de la que venga
    if (this.resto) suma({ p: this.resto, r: this.resto.slice(3) }, this.restoW * (1 - g));
    const cu = this.curador.tick(dt, e.cura, this.I, this.D, new V(0, -1, 0).applyQuaternion(e.camQ.clone().invert())); if (cu) { this.camM.cab.v += cu.cab; this.camM.alab.v += cu.alab; }
    this.obtura = cu ? 1 / 42 * cu.w : act === 'recarga' ? 1 / 75 : act === 'mirar' ? 1 / 100 : g > 0.02 && g < 0.98 ? 1 / 80 : 0; // cuánto se arrastra la imagen de lo que va en las manos
    { const q = cu ? cu.cam : rec ? suave(this.clip.cam, u, (this.pc ??= [])) : [0, 0, 0], C = this.camA, w = ap(0, 1, 26); this.camM.cab.tick(0, dt); this.camM.alab.tick(0, dt); C.x = lerp(C.x ?? 0, q[0], w); C.y = lerp(C.y ?? 0, q[1], w); C.z = lerp(C.z ?? 0, q[2], w); C.cab = C.x + this.camM.cab.x; C.giro = C.y; C.alab = C.z + this.camM.alab.x; }

    if (this.tPega > 0) { this.tPega = Math.max(0, this.tPega - dt); const q = golpea(PEGA - this.tPega, this.cfg.fusil ? GOLPE_L : GOLPE_C); p.x += q[0]; p.y += q[1]; p.z += q[2]; r.x += q[3]; r.y += q[4]; r.z += q[5]; }
    // --- peso e inercia ---
    const zo = this.zoomA = ap(this.zoomA, this.cfg.optica ? this.aumento : 1, 13), s = (1 - mi * 0.72) * lerp(1, zo ** -0.8, mi), // con aumento, el arma se deja llevar menos al girar
       vv = Math.min(1.5, e.vel / 3.2) * (1 - (rec ? 0.25 : a * 0.6)), ax = lim(e.acel.x, -30, 30), az = lim(e.acel.z, -30, 30), libre = this.libre ? 0 : 1;
    m.gy.tick(lim(e.dx * 0.0032 * libre, -0.16, 0.16) * s, dt); m.gx.tick(lim(e.dy * 0.0030 * libre, -0.13, 0.13) * s, dt);
    m.px.tick(-ax * 0.0011 * s, dt); m.py.tick(lim(-e.vy * 0.0055, -0.03, 0.045) * s, dt); m.pz.tick(-az * 0.0009 * s, dt); m.rx.tick(0, dt); m.ry.tick(0, dt); m.rz.tick(-ax * 0.0075 * s, dt);
    // el arma pivota sobre la empuñadura: se adelanta hacia donde giras, se pasa un poco al parar y se cruza al moverte de lado
    m.pv.tick((0.19 * Math.tanh(((e.vGiro || 0) * libre) / 4.2) * (1 - mi * 0.94) + (lim(-ax * 0.0024, -0.05, 0.05) - lim((e.deLado || 0) * 0.011, -0.034, 0.034)) * (1 - mi * 0.86)) * (1 - a * 0.7), dt);
    const f = e.fase; if (c > 0.01) { const w = c * Math.min(1.1, e.vel / 4.6), z = zancada(f, this.cfg.fusil), n = Math.floor(f / Math.PI); p.x += z[0] * w; p.y += z[1] * w; p.z += z[2] * w; r.x += z[3] * w; r.y += z[4] * w; r.z += z[5] * w;
      if (n !== this.pisada && c > 0.5 && e.vel > 2.5) { const d = n % 2 ? -1 : 1, q = d > 0 ? 1 : 0.82; m.py.v -= 0.13 * q; m.rx.v -= 0.3 * q; m.rz.v += 0.22 * d; } this.pisada = n; } // cada pisada llega al arma como un golpe seco
    const bam = 0.55 * vv * (1 - mi * 0.64) * (1 - c), /* andando el arma va estable: casi todo el paso lo absorben los brazos */ tb = (0.0011 + e.temblor * 0.004 + e.cansancio * 0.0035) * (1 - mi * 0.35) * (1 - 0.88 * (e.firme || 0)), resp = (this.resp += dt * 1.55 * (1 + e.cansancio * 1.6)); // fase acumulada: ver jugador.js
    p.x += Math.sin(f) * 0.0105 * bam + m.px.x + m.gy.x * 0.16 + (Math.sin(t * 1.13) + Math.sin(t * 2.31 + 1) * 0.5) * tb;
    p.y += -Math.abs(Math.cos(f)) * 0.011 * bam + 0.005 * bam + m.py.x - m.gx.x * 0.1 + (Math.sin(resp) + Math.sin(t * 2.87) * 0.35) * tb * 1.2 - this.retraida * 0.09;
    const kk = this.k; for (const i in kk) kk[i].tick(0, dt);
    { const h = this.cfg.patada.brazo; p.y += h * Math.sin(kk.x.x); p.x -= h * Math.sin(kk.y.x); } // gira en el hombro y no en el gatillo: la boca salta y el arma entera sube con ella
    p.z += kk.z.x + kk.hz.x + m.pz.x * 0.62 + this.retraida * 0.1; r.y += kk.y.x + m.gy.x * 0.4 + m.pv.x + m.ry.x * 0.3 + Math.sin(f - 0.5) * 0.045 * bam + (Math.sin(t * 0.9) + Math.sin(t * 0.37 + 2) * 1.4) * tb * 1.6; r.x += kk.x.x + m.gx.x * 0.5 + m.rx.x * 0.62 + Math.sin(f * 2) * 0.01 * bam + Math.sin(t * 1.35 + 2) * tb * 1.4 + this.retraida * 0.55;
    r.z += kk.r.x + m.rz.x * 0.5 + m.gy.x * 0.45 + m.pv.x * 0.7 + Math.sin(f) * 0.026 * bam - (e.lado || 0) * 0.05;

    // La puntería va por delante de la cámara: la pistola gira alrededor del ojo lo que la cámara aún no ha girado
    const fw = lerp(47.4, this.cfg.optica ? 34 : 40.7, mi) + (cu?.campo ?? 0); // las curas piden algo más de campo: los brazos se ven más lejos y tapan menos
    this.cam.aspect = e.aspecto; this.cam.fov = fw; this.cam.updateProjectionMatrix();
    const esc = Math.tan(THREE.MathUtils.degToRad(fw / 2)) / Math.tan(THREE.MathUtils.degToRad(e.fovMundo / 2)), L = (1 - g) * (1 - c * 0.7) * (1 - a * 0.8 * (rec ? Math.min(sm(u, 0, 0.2), 1 - sm(u, this.dur - 0.25, this.dur)) : 1));
    const G = new M4().makeRotationFromQuaternion(euler(Math.atan(Math.tan(e.desvio.y) * esc) * L, Math.atan(Math.tan(e.desvio.x) * esc) * L, 0));
    p.x += M.y * Math.sin(r.z) * mi; p.y += M.y * (1 - Math.cos(r.z)) * mi; // apuntando, el arma se ladea alrededor de la línea de mira y no de su base: al asomarse el ojo sigue centrado
    const A = G.multiply(new M4().compose(p, euler(r.x, r.y, r.z), UNO));
    if (this.cfg.optica && mi > 0.7) { // la cara va pegada a la culata: el ojo nunca se sale tanto del haz como para quedarse a oscuras
      const o = new V().applyMatrix4(A.clone().invert()), x = o.x - M.x, y = o.y - M.y, l = Math.hypot(x, y), t = lerp(0.0045, 0.002, (this.zoomA - 1) / 5), k = l > 1e-5 ? (1 - (t * Math.tanh(l / t)) / l) * sm(mi, 0.7, 0.95) : 0; A.multiply(new M4().makeTranslation(x * k, y * k, 0));
    } this.grupo.matrix.copy(A);
    // Dirección real del cañón, pasada al campo de visión del mundo: las balas van adonde apunta la pistola
    const q = new V(0, 0, -1).transformDirection(A); this.dir.set(q.x / -q.z / esc, q.y / -q.z / esc, -1).normalize(); this.esc = esc;

    if (this.pist.optica) this.mirarPor(A, mi, e);

    // --- piezas ---
    const quiere = this.abierta && act !== 'recarga' ? 1 : act === 'recarga' && this.vacia && !this.cfg.sinReten && !this.hecho.cierra ? 1 : 0, aMano = this.accion && !this.libre ? this.clip.corre(this.t) : null;
    if (this.tCz < 1) { const C = this.cfg.cerrojo, t0 = this.tCz; this.tCz += dt; if (!this.echada && this.tCz > C[0] * 0.75) { this.echada = true; e.expulsa?.(); } if (t0 < C[0] + C[1] && this.tCz >= C[0] + C[1] && !quiere) kk.z.da(-0.1 * this.cfg.patada.atras); if (quiere && t0 < C[0] && this.tCz >= C[0]) S.clic(1500); } // la vaina sale cuando la ventana ya está abierta, y al cerrar el arma se va un pelo hacia delante
    const abre = this.tCz < this.cfg.cerrojo[0]; this.baja = quiere && !abre ? 1 : Math.max(0, this.baja - dt * 26); this.corr = Math.max(this.baja, ciclo(this.tCz, this.cfg.cerrojo)); let cz = aMano ?? (this.tBomba > 0 ? bomba(BOMBA - this.tBomba) : Math.min(1, this.corr)); this.czV = cz;
    if (this.tBomba > 0) for (const [k, s, g] of BOMBEO) if (BOMBA - this.tBomba > k && BOMBA - this.tBomba - dt <= k) { S.recarga(s, 1, true); m.rx.v += g[0]; m.pz.v += g[1]; if (s === 'bombaA') e.expulsa?.(); } // cada tiro de la escopeta: atrás, sale la vaina, y adelante
    this.pist.corredera.z = cz * this.cfg.recorrido; if (this.pist.palanca) { this.pist.palanca.z = aMano ? aMano * this.cfg.recorrido : 0; this.pist.palanca.v = aMano ? this.clip.traba(this.t) : 0; this.pist.selector.v = this.auto ? 2 : 1; } if (this.pist.una || this.pist.elevador) { const d = this.accion && !this.libre ? this.clip.fuera(this.t) : 0, L = this.cfg.riel.tramo; if (this.pist.una) this.pist.una.v = d > 0.002 && d < L ? Math.min(1, Math.min(d, L - d) / 0.008) : 0; else this.pist.elevador.v = d > 0.002 && d < L * 1.3 ? Math.min(1, Math.min(d, L * 1.3 - d) / 0.012) : 0; } this.gat = Math.max(0, this.gat - dt * 8); this.pist.gatillo.v = this.gat; this.pist.martillo.v = Math.max(cz, this.recamara ? 0.0 : 0);
    const hayBalas = this.cargador && this.cargador.balas > 0; if (this.pist.vacio) { this.pist.lleno.visible = hayBalas; this.pist.vacio.visible = !hayBalas; } else this.pist.lleno.visible = hayBalas;
    this.grupo.updateMatrixWorld(true);

    // --- manos ---
    this.dedo = ap(this.dedo, (act || c > 0.3 || g > 0.3) ? 1 : 0, 14); const pd = mezclar(this.P.agarre, this.P.dedoRecto, this.dedo); if (this.gat > 0) { pd.d = { ...pd.d, index: pd.d.index.map((x, i) => x + [0.05, 0, 0.1, 0.1][i] * this.gat) }; }
    let MD = A.clone().multiply(matriz(pd)), dD = pd.d; if (cu) { MD = mix(MD, cu.D, cu.w); dD = mezD(dD, cu.dD, cu.w); } if (this.accion && !this.libre) dD = this.clip.derecha(dD, this.t); dD = this.tD.tick(dD, dt); this.D.dedos(dD); this.D.colocar(MD, cu ? HOMBRO.d.clone().setZ(HOMBRO.d.z - 0.2 * cu.w) : HOMBRO.d, dt); // al curarse, los hombros se ponen de frente
    let MI, dI;
    if (this.accion && !this.libre) { [MI, dI] = this.clip.mano(this.t, A); MI.premultiply(A); }
    else if (this.libre && !this.cfg.fusil) { MI = mano('i', CADERA.p, [0.35, -0.25, -0.9], [0.8, 0.1, 0.3]); dI = CADERA.d; }
    else { MI = matriz(this.P.apoyo); if (this.cfg.tubo) MI.premultiply(new M4().makeTranslation(0, 0, cz * this.cfg.recorrido)); MI.premultiply(A); dI = this.P.apoyo.d; if (!this.cfg.fusil && c > 0.02 && !cu) { const w = sm(c, 0.02, 1); MI = mix(MI, bracea(f), w, 0.03); dI = mezD(dI, SUELTA, w); } }
    // al cambiar de una acción a otra la mano no salta: persigue su sitio, y lo hace pegada al arma para no quedarse atrás cuando esta se mueve
    const pI = new V(), qI = new Q(), sI = new V(); MI.decompose(pI, qI, sI); if (!this.ip) { this.ip = pI.clone(); this.iq = qI.clone(); this.rel = 1; }
    if (this.antes !== act + "" + this.libre && this.ipU) { this.antes = act + '' + this.libre; this.rel = 0; this.ip0 = this.ipU.clone(); this.iq0 = this.iqU.clone(); this.id0 = this.idU; }
    this.rel = Math.min(1, this.rel + dt / 0.28); if (this.rel < 1 && this.ip0) { const w = sm(this.rel, 0, 1), qA = new Q().setFromRotationMatrix(A); pI.lerpVectors(this.ip0.clone().applyMatrix4(A), pI, w); qI.copy(qA.multiply(this.iq0).slerp(qI, w)); dI = mezD(this.id0, dI, w); }
    { const iA = A.clone().invert(); this.ipU = pI.clone().applyMatrix4(iA); this.iqU = new Q().setFromRotationMatrix(iA).multiply(qI); this.idU = dI; } let HI = new M4().compose(pI, qI, UNO); if (cu) { HI = mix(HI, cu.I, cu.w); dI = mezD(dI, cu.dI, cu.w); } dI = this.tI.tick(dI, dt, this.accion && !cu ? this.clip.G.abre : undefined); this.I.dedos(dI);
    { // la mano que viaja es un cuerpo: choca con el arma y con la otra mano, y se aparta sin saltos
      const lib = cu || !this.accion || this.libre ? 0 : this.clip.libreI, meta = new V(); if (lib > 0.01) { const iA = A.clone().invert(), M = iA.clone().multiply(HI); meta.copy(aparta(this.I, M, anatomia(this).vol, esferas(this.D, iA.multiply(MD), (this.esfD ??= [])))).multiplyScalar(lib); } this.empuje.lerp(meta, 1 - Math.exp(-60 * dt)); if (this.empuje.lengthSq() > 1e-9) { const v = this.empuje.clone(), l = v.length(); HI.setPosition(new V().setFromMatrixPosition(HI).add(v.transformDirection(A).multiplyScalar(l))); }
    }
    this.I.colocar(HI, this.cfg.hombro ? HOMBRO.i.clone().setZ(HOMBRO.i.z + this.cfg.hombro * (cu ? 1 - cu.w : 1)) : HOMBRO.i, dt); if (!this.I.reloj) ponReloj(this.I);

    // --- cargadores sueltos ---
    if (this.enMano.visible && this.accion) this.enMano.matrix.copy(A).multiply(this.cfg.tubo && this.accion === 'recarga' ? this.clip.suelto(this.t, A.clone().invert().multiply(this.I.M)) : this.clip.cargador(this.t)).multiply(this.magEnArma);
    if (this.caida) { this.cae.visible = true; this.cae.matrix.copy(this.caida.tick(dt, A)).multiply(this.magEnArma); const c = this.caida, p = c.pos; if (c.libre && c.t > 0.3 && (p.y < p.z * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) - 0.08 || p.length() > 0.95 || c.t > 1.2)) { this.caida = null; e.caeCargador?.(this.cargador, new V(p.x / this.esc, p.y / this.esc, p.z), c.vel.clone()); } /* fuera de la vista: sigue cayendo en el mundo */ } else this.cae.visible = false;

    // --- luz: el sol y el cielo giran con la cámara; bajo techo hay menos ---
    const inv = e.camQ.clone().invert(); this.lev = ap(this.lev, e.luz, 5); this.sol.position.set(72, 62, 62).normalize().applyQuaternion(inv).multiplyScalar(3); this.noche ??= { c: new THREE.Color(0.1, 0.13, 0.2), d: new V(0.6, 0.6, 0.5) }; if (e.lz) { const k = 1 - Math.exp(-dt * 5), [r, g, b] = e.lz.c; this.noche.c.r += (r - this.noche.c.r) * k; this.noche.c.g += (g - this.noche.c.g) * k; this.noche.c.b += (b - this.noche.c.b) * k; this.noche.d.lerp(A1.set(...e.lz.d), k); }
    this.sol.position.copy(this.noche.d).addScaledVector(A2.set(0, 1, 0), 0.25).normalize().applyQuaternion(inv).multiplyScalar(3); this.sol.color.copy(this.noche.c); this.sol.intensity = 1.5; this.relleno.color.setRGB(0.42 + this.noche.c.r * 0.5, 0.55 + this.noche.c.g * 0.5, 0.8 + this.noche.c.b * 0.5); this.relleno.intensity = 0.17; this.escena.environmentIntensity = 1.1; this.escena.environmentRotation.setFromQuaternion(inv);
    this.bocaPos.copy(this.pist.boca).applyMatrix4(A); this.fuego.visible = this.tFuego > 0; this.fuego.material.uniforms.q.value = lim(1 - this.tFuego / FUEGO, 0, 1); this.fuego.position.copy(this.bocaPos); this.luz.position.copy(this.bocaPos); this.pist.adornos?.paso(dt, e.camQ, e.camP); this.luz.intensity = Math.max(0, this.tFuego / FUEGO) * 3 * this.cfg.fuego.luz;
  }

  /** Deja preparada la óptica: dónde está el ojo respecto al ocular y qué tiene que pintar la segunda cámara. */
  mirarPor(A, mi, e) {
    const o = this.pist.optica, u = o.uniformes, L = LENTE, ojo = new V().applyMatrix4(A.clone().invert()); ojo.y -= this.cfg.mira.y; ojo.z -= L.z; u.ojo.value.copy(ojo); u.au.value = this.zoomA; u.luz.value = this.lev; o.aumento = this.zoomA;
    const on = mi > 0.12 && ojo.z > 0.03; u.on.value = on ? 1 : 0; if (!on) { this.visor = null; return; }
    const ta = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)), tw = Math.tan(THREE.MathUtils.degToRad(e.fovMundo / 2)), c = new V(0, this.cfg.mira.y, L.z).applyMatrix4(A), v = (this.visor ??= { centro: new THREE.Vector2(), uniformes: u });
    v.uniformes = u; v.dir = this.dir; v.aumento = this.zoomA; v.medio = (L.campo * tw) / ta; v.diametro = L.campo / ta; v.radio = Math.min(L.campo, L.r / ojo.z) / ta / 2; v.centro.set(0.5 + c.x / -c.z / ta / this.cam.aspect / 2, 0.5 + c.y / -c.z / ta / 2); v.fuera = sm(mi, 0.6, 1) * 0.8;
    // cono que cabe en el tubo y cono que la mira tapa del todo, para no dibujar dos veces lo mismo (mapa.tick)
    v.eje = (v.eje ?? new V()).copy(this.dir).applyQuaternion(e.camQ); v.cono = Math.atan(v.medio * 1.6 / v.aumento) + 0.01; const fuera = 0.221 / ta; v.disco = mi > 0.97 ? fuera : 0; v.tapa = mi > 0.97 ? Math.atan(fuera * tw) - 0.05 : 0;
  }

  encajar(e) {
    this.enMano.visible = false; this.pist.cargador.visible = true;
    const viejo = this.cargador; const tira = viejo && (this.rapida || !viejo.balas); this.chaleco.cambia(this.nuevo, viejo && !tira ? viejo : null); if (tira) e.sueltaCargador?.(viejo); this.cargador = this.nuevo;
  }
}
const mix = (a, b, t, arco = 0) => { const p = new V(), q = new Q(), s = new V(), p2 = new V(), q2 = new Q(); a.decompose(p, q, s); b.decompose(p2, q2, s); p.lerp(p2, t); p.x -= Math.sin(t * Math.PI) * arco; return new M4().compose(p, q.slerp(q2, t), UNO); };
