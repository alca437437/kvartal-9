// Vortex Razor HD Gen II 1-6x24, la misma de Tarkov, con montura Geissele de 30 mm. Hecha aquí con las medidas del fabricante: 256,5 mm de largo,
// tubo de 30 mm, 24 mm de objetivo y unos 10 cm de distancia al ojo. Lo que se ve por el tubo lo pinta una segunda cámara (Bodycam.visor, en bodycam.js).
import * as THREE from 'three';
import { pintable } from './pinturas.js';
import { gasta, malla, caja, conUV, torno, cil, estriado, tornillo } from './piezas.js';

const V = THREE.Vector3, V2 = THREE.Vector2, LARGO = 0.2565, ATRAS = 0.105; // ATRAS = z del borde del ocular en el arma
export const LENTE = { z: ATRAS - 0.004, r: 0.0197, alivio: 0.099, campo: 0.194 }; // alivio = distancia buena del ojo; campo = medio ángulo (tangente) que se ve por el tubo

/** Cuerpo de revolución con surcos: r(s) y hondo(s) a lo largo, n surcos alrededor. s crece hacia delante. */
function surcos(s0, s1, r, hondo, n, m, padre) {
  const A = n * 10, B = 36, p = [], uv = [], ix = [];
  for (let i = 0; i <= B; i++) { const t = i / B, s = s0 + (s1 - s0) * t; for (let j = 0; j <= A; j++) { const a = (j / A) * Math.PI * 2, c = Math.max(0, Math.cos(a * n)), q = r(t) - hondo(t) * c ** 0.8; p.push(Math.sin(a) * q, Math.cos(a) * q, -s); uv.push((j / A) * 6, t); } }
  for (let i = 0; i < B; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return malla(g, m, 0, 0, 0, padre);
}
/** Grabado sobre un cilindro del eje del cañón. centro y ancho en radianes: 0 = abajo, π = arriba, 3π/2 = izquierda. */
function grabado(r, z, l, centro, ancho, w, h, f, padre) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const o = malla(new THREE.CylinderGeometry(r, r, l, 40, 1, true, centro - ancho / 2, ancho).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.6, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0, z, padre); o.castShadow = false; return o;
}

/** Lo que se ve al mirar por el ocular. Trabaja con ángulos, como una lente: cada rayo del ojo se desvía 1/aumento respecto al eje del cañón. */
const visor = () => new THREE.ShaderMaterial({
  uniforms: { img: { value: null }, res: { value: new V2(1, 1) }, tw: { value: new V2(1, 1) }, eje: { value: new V2() }, ojo: { value: new V(0, 0, 0.1) }, au: { value: 1 }, ts: { value: 1 }, on: { value: 0 }, luz: { value: 1 } },
  vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D img; uniform vec2 res,tw,eje; uniform vec3 ojo; uniform float au,ts,on,luz; varying vec2 p;
    float az(vec2 q){ return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453); }
    float ru(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+vec2(1,1)),f.x),f.y); }
    float caja(vec2 q,vec2 c,vec2 m,float w){ vec2 d=abs(q-c)-m; return smoothstep(w,-w,d.x)*smoothstep(w,-w,d.y); }
    void main(){
      float R=${LENTE.r.toFixed(4)}, C=${LENTE.campo.toFixed(4)}; vec2 a=(p-ojo.xy)/max(ojo.z,.01); float r=length(a)/C, w=fwidth(a.x)*.6+1e-6; // a = ángulo aparente respecto al eje
      vec3 col=vec3(0.);
      if(on>.5 && r<1.02){
        vec2 d=((gl_FragCoord.xy/res*2.-1.)*tw-eje)*(1.+.035*r*r)/(au*2.*ts); float ca=.0035*r*r; // el borde estira y separa colores
        col=vec3(texture2D(img,.5+d*(1.+ca)).r,texture2D(img,.5+d).g,texture2D(img,.5+d*(1.-ca)).b)*vec3(.965,.99,.955);
        col*=1.-.30*smoothstep(.55,1.,r);                                                  // luz que se pierde en el borde
        // JM-1 BDC en segundo plano focal (siempre del mismo tamaño). Medidas del manual, en MOA a 6x; dibujada al doble para que se lea en pantalla
        vec2 q=a/${(0.000290888 * 6 * 2).toFixed(6)}; float e=w/${(0.000290888 * 6 * 2).toFixed(6)}, k=0.;
        k=max(k,caja(q,vec2(0.),vec2(15.,.25),e)); k=max(k,caja(q,vec2(0.),vec2(.25,400.),e)); k=max(k,max(caja(q,vec2(215.,0.),vec2(200.,.75),e),caja(q,vec2(-215.,0.),vec2(200.,.75),e))); k=max(k,caja(q,vec2(0.,-235.),vec2(.75,200.),e));
        k=max(k,caja(q,vec2(0.,-2.4),vec2(1.43,.2),e)); k=max(k,caja(q,vec2(0.,-5.6),vec2(1.075,.2),e)); k=max(k,caja(q,vec2(0.,-9.5),vec2(.85,.2),e)); k=max(k,caja(q,vec2(0.,-14.6),vec2(.72,.2),e));
        col*=1.-.97*k; float l=length(q); col=mix(col,vec3(5.,.12,.06),smoothstep(.62+e,.62-e,l)); col+=vec3(.9,.03,.015)*exp(-l*l*.55)*.55; // punto encendido y su halo
        // pupila de salida: si el ojo se sale del haz, entra la sombra por el lado contrario
        vec2 s=ojo.xy+a*(ojo.z-${LENTE.alivio.toFixed(4)}); float rp=max(.0042,.0105/au+.0022); col*=1.-smoothstep(rp*.62,rp*1.3,length(s));
        float g=fwidth(r); col*=1.-smoothstep(1.-g*2.5-.012,1.,r);
      }
      // cristal: huellas, motas y el reflejo morado y verde del tratamiento, más visible donde el fondo es negro
      vec2 h=p/R; float mo=smoothstep(.80,.86,ru(h*46.))*.10+smoothstep(.45,.85,ru(h*vec2(3.1,2.2)+4.))*.035; col=col*(1.-mo)+vec3(.55,.58,.60)*mo*luz*.05*(.4+2.*dot(col,vec3(.33)));
      float f=pow(clamp(length(h),0.,1.),3.); col+=luz*(vec3(.026,.018,.034)*smoothstep(-.6,1.,h.y)*(.25+f)+vec3(.007,.020,.014)*smoothstep(.2,1.,-h.y)*f);
      gl_FragColor=vec4(col,1.); }` });

function montura(N, M, alto, padre) { // y = 0 en el raíl; alto = hasta el eje del tubo
  const g = new THREE.Group(); padre.add(g); const zA = -0.0065, zD = -0.0835, w = 0.0105; // las dos anillas
  const lado = (hx, prof, x, m, ventanas) => { // perfil visto de lado: base, dos pilares y el puente
    const s = new THREE.Shape(), u = (z) => -z; const P = [[-0.040, 0.001], [-0.040, 0.0085], [-0.0375, 0.0108], [-0.012, 0.0108], [-w + u(zA), 0.0165], [-w + u(zA), alto - 0.012], [w + u(zA), alto - 0.012], [w + u(zA), 0.0150], [w + u(zA) + 0.005, 0.0112], [-w + u(zD) - 0.005, 0.0112], [-w + u(zD), 0.0150], [-w + u(zD), alto - 0.012], [w + u(zD), alto - 0.012], [w + u(zD), 0.0145], [0.1005, 0.0085], [0.1005, 0.001]];
    P.forEach(([a, b], i) => s[i ? 'lineTo' : 'moveTo'](a, b)); if (ventanas) for (const [a, b, c, d] of [[u(zA) - 0.0068, 0.0145, 0.0136, 0.0085], [u(zD) - 0.0068, 0.0145, 0.0136, 0.0085], [0.022, 0.0035, 0.019, 0.0045], [0.046, 0.0035, 0.019, 0.0045]]) { const h = new THREE.Path(), r = 0.0016; h.moveTo(a + r, b); h.lineTo(a + c - r, b); h.quadraticCurveTo(a + c, b, a + c, b + r); h.lineTo(a + c, b + d - r); h.quadraticCurveTo(a + c, b + d, a + c - r, b + d); h.lineTo(a + r, b + d); h.quadraticCurveTo(a, b + d, a, b + d - r); h.lineTo(a, b + r); h.quadraticCurveTo(a, b, a + r, b); s.holes.push(h); }
    const e = new THREE.ExtrudeGeometry(s, { depth: prof, bevelEnabled: true, bevelSize: 0.0005, bevelThickness: 0.0005, bevelSegments: 2 }); e.translate(0, 0, -prof / 2); e.rotateY(Math.PI / 2); malla(conUV(e), m, x, 0, 0, g); };
  lado(0, 0.0165, 0, N, false); for (const s of [-1, 1]) lado(0, 0.0022, s * 0.0099, N, true);
  for (const s of [-1, 1]) caja(0.0045, 0.0085, 0.139, 0.0012, N, s * 0.0137, -0.0012, -0.0302, g); caja(0.0305, 0.0045, 0.139, 0.001, N, 0, 0.0024, -0.0302, g);
  for (const z of [0.020, -0.062]) { caja(0.0075, 0.0125, 0.021, 0.0014, N, -0.0165, 0.0008, z, g); cil(0.0062, 0.0050, 'x', M.acero, -0.0213, 0.0008, z, g, 6); cil(0.0036, 0.0054, 'x', N, -0.0216, 0.0008, z, g); cil(0.0030, 0.003, 'x', M.acero, 0.0166, 0.0002, z, g); }
  for (const z of [zA, zD]) { // anilla partida con cuatro tornillos
    const s = new THREE.Shape(), R = 0.0188; s.absarc(0, 0, R, 0, Math.PI * 2); const h = new THREE.Path(); h.absarc(0, 0, 0.0151, 0, Math.PI * 2, true); s.holes.push(h); const e = new THREE.ExtrudeGeometry(s, { depth: 0.019, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2, curveSegments: 48 }); e.translate(0, 0, -0.0095); malla(conUV(e), N, 0, alto, z, g);
    for (const q of [-1, 1]) { caja(0.0062, 0.0118, 0.0196, 0.001, N, q * 0.0196, alto - 0.0066, z, g); caja(0.0062, 0.0092, 0.0196, 0.001, N, q * 0.0196, alto + 0.0052, z, g); for (const b of [-0.0052, 0.0052]) { cil(0.0024, 0.003, 'y', M.acero, q * 0.0201, alto + 0.0092, z + b, g, 20); cil(0.0013, 0.0032, 'y', M.hueco, q * 0.0201, alto + 0.0093, z + b, g, 6); tornillo(0.0019, q * 0.0224, alto - 0.0045, z + b, q, M, g); } }
  }
}

let mat;
export function razor(M, RAIL, OPT) {
  const S = (o) => new THREE.MeshStandardMaterial({ bumpMap: M.grano, bumpScale: 0.35, ...o }), g = new THREE.Group();
  mat ??= { bronce: gasta(S({ color: 0x5a463b, roughness: 0.48, metalness: 0.6 }), [0.30, 0.25, 0.22], 1, 0.38), negro: gasta(S({ color: 0x1b1c1e, roughness: 0.5, metalness: 0.55 }), [0.2, 0.2, 0.21], 1, 0.35), oscuro: S({ color: 0x4a382f, roughness: 0.55, metalness: 0.55 }), cristal: new THREE.MeshStandardMaterial({ color: 0x3c5a44, metalness: 1, roughness: 0.07, envMapIntensity: 1.1 }) }; pintable(mat.bronce, 'm4a4', 0.066); pintable(mat.oscuro, 'm4a4', 0.045);
  const B = mat.bronce, t = new THREE.Group(); t.position.set(0, OPT, ATRAS); g.add(t); // t: origen en el borde del ocular, delante = -z
  // ocular: borde estriado, cuerpo, anillo de aumentos y cono hasta el tubo
  torno([[0.0060, 0.0170], [0.0041, 0.0197], [0.0036, 0.0199], [0.0004, 0.0207]], M.hueco, 0, 0, 0, t, 72); torno([[0.0004, 0.0207], [0, 0.0211], [0.0002, 0.0219], [0.0016, 0.0228], [0.0028, 0.0229]], B, 0, 0, 0, t, 72);
  surcos(0.0028, 0.0130, () => 0.0229, (x) => 0.0009 * Math.min(1, x * 9, (1 - x) * 9), 44, B, t);
  torno([[0.0130, 0.0229], [0.0142, 0.0229], [0.0144, 0.0222], [0.0158, 0.0222], [0.0160, 0.0231], [0.0262, 0.0231], [0.0264, 0.0228], [0.0268, 0.0228], [0.0270, 0.0231], [0.0556, 0.0231], [0.0560, 0.0224], [0.0572, 0.0224]], B, 0, 0, 0, t, 80);
  const an = new THREE.Group(); t.add(an); torno([[0.0572, 0.0224], [0.0574, 0.0236], [0.0580, 0.0239], [0.0622, 0.0239]], B, 0, 0, 0, an, 80);
  surcos(0.0622, 0.0815, (x) => 0.0239 - 0.0010 * x * x, (x) => 0.0021 * Math.min(1, (1 - x) * 6) * Math.sin(Math.min(1, x * 5) * 1.571), 40, B, an); torno([[0.0815, 0.0229], [0.0850, 0.0222], [0.0880, 0.0210]], B, 0, 0, 0, an, 80);
  caja(0.0052, 0.0100, 0.0085, 0.0018, mat.oscuro, 0, 0.0275, -0.0712, an); // aleta para girarlo
  grabado(0.02396, -0.0601, 0.0042, Math.PI, 3.9, 2048, 96, (x, w, h) => { x.fillStyle = 'rgba(232,228,218,.92)'; x.font = '700 62px Bahnschrift, Arial'; x.textAlign = 'center'; for (const n of [1, 1.5, 2, 3, 4, 5, 6]) { x.save(); x.translate(w * (0.5 + (Math.log(n) / Math.log(6)) * 0.42), h / 2); x.rotate(Math.PI); x.fillText(String(n), 0, 22); x.restore(); } }, an);
  // tubo, bloque de las torretas y objetivo
  torno([[0.0880, 0.0208], [0.0905, 0.0190], [0.0935, 0.0165], [0.0960, 0.0153], [0.0985, 0.0150], [0.1245, 0.0150], [0.1275, 0.0153], [0.1305, 0.0166], [0.1335, 0.0184], [0.1365, 0.0192], [0.1575, 0.0192], [0.1605, 0.0184], [0.1635, 0.0166], [0.1665, 0.0153], [0.1695, 0.0150], [0.2300, 0.0150], [0.2306, 0.0148], [0.2312, 0.0150], [0.2325, 0.0151], [0.2330, 0.0164], [0.2338, 0.0166], [LARGO - 0.001, 0.0166], [LARGO, 0.0160], [LARGO, 0.0144]], B, 0, 0, 0, t, 80);
  { const p = []; for (let i = 0; i < 14; i++) p.push([LARGO - i * 0.0009, 0.0143 - (i % 2) * 0.0005]); p.push([LARGO - 0.0135, 0.0126]); torno(p, M.hueco, 0, 0, 0, t, 56); } const ob = malla(new THREE.SphereGeometry(0.042, 40, 10, 0, Math.PI * 2, 0, 0.318).rotateX(-Math.PI / 2), mat.cristal, 0, 0, -(LARGO - 0.0135) + 0.0415, t); ob.castShadow = false;
  const zT = -0.147, torreta = (rot, alto, moneda) => { // base, faldón liso y tapa moleteada
    const h = new THREE.Group(); h.position.set(0, 0, zT); h.rotation.copy(rot); t.add(h); // el eje de la torreta es +z del grupo
    const P = [[0.012, 0.0178], [0.0175, 0.0170], [0.0195, 0.0166], [0.0200, 0.0160], [0.0207, 0.0160], [0.0209, 0.0174], [0.0215, 0.0178], [alto - 0.0072, 0.0178]].map(([a, r]) => new V2(r, a)); malla(new THREE.LatheGeometry(P, 64).rotateX(Math.PI / 2), B, 0, 0, 0, h);
    estriado(0.0181, 0.0008, 54, 0.0050, B, 0, 0, alto - 0.0042, h); const Q = [[alto - 0.0014, 0.0176], [alto - 0.0002, 0.0168], [alto, 0.0158], [alto, moneda ? 0.0136 : 0]].map(([a, r]) => new V2(r, a)); malla(new THREE.LatheGeometry(Q, 64).rotateX(Math.PI / 2), B, 0, 0, 0, h);
    if (moneda) { malla(new THREE.LatheGeometry([[alto, 0.0136], [alto - 0.0012, 0.0134], [alto - 0.0012, 0.0126], [alto - 0.0004, 0.0122], [alto - 0.0002, 0]].map(([a, r]) => new V2(r, a)), 56).rotateX(Math.PI / 2), M.poli, 0, 0, 0, h); caja(0.0022, 0.0130, 0.0008, 0.0003, M.hueco, 0, 0, alto - 0.0002, h); } return h; };
  const E = (x, y) => new THREE.Euler(x, y, 0); torreta(E(-Math.PI / 2, 0), 0.0345, false); torreta(E(0, Math.PI / 2), 0.0335, false); torreta(E(0, -Math.PI / 2), 0.0345, true); // arriba, derecha e iluminación
  const letra = 'rgba(24,17,14,.92)'; grabado(0.02316, -0.0415, 0.0250, Math.PI * 1.5, 0.95, 512, 640, (x, w, h) => { x.translate(w / 2, h / 2); x.rotate(-Math.PI / 2); x.fillStyle = letra; x.textAlign = 'center'; x.font = '800 92px Bahnschrift, Arial'; x.fillText('VORTEX', 30, 8); x.font = '600 44px Bahnschrift, Arial'; x.fillText('RAZOR HD GEN II', 30, 66); x.lineWidth = 20; x.strokeStyle = letra; x.beginPath(); x.moveTo(-268, -56); x.lineTo(-222, 18); x.lineTo(-176, -56); x.stroke(); }, t);
  grabado(0.01664, -(LARGO - 0.0120), 0.0150, Math.PI * 1.5, 2.2, 1024, 256, (x, w, h) => { x.translate(w / 2, h / 2); x.rotate(Math.PI); x.fillStyle = letra; x.textAlign = 'center'; x.font = '700 60px Bahnschrift, Arial'; x.fillText('RAZOR HD  1-6×24', 0, 20); }, t);
  montura(mat.negro, M, OPT - RAIL, (() => { const m = new THREE.Group(); m.position.y = RAIL; g.add(m); return m; })());
  const mt = visor(), le = malla(new THREE.CircleGeometry(LENTE.r, 64), mt, 0, OPT, LENTE.z, g); le.castShadow = false;
  return Object.assign(g, { lente: le, uniformes: mt.uniforms, set aumento(v) { an.rotation.z = -(Math.log(v) / Math.log(6)) * 1.638; } });
}
