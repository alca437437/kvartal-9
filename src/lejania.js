// Lo que se ve más allá del borde: dos o tres filas más de bloques, con las ventanas encendidas, y el humo de los tejados y de la central térmica.
// Las fachadas lejanas son fotos (color y relieve) de los paneles de verdad, hechas una sola vez al cargar; cada bloque es una caja con esa foto
// repetida, y el sombreador decide en cada ventana si hay luz y de qué color forró su piso cada vecino. Todo el fondo son unas pocas llamadas de dibujo.
import * as THREE from 'three';
import { modulo, entorno } from './carga.js';
import { M } from './taller.js';
import { uVi } from './ramaje.js';

const KIT = { a: { id: 'panel_a', hp: 2.736, hb: 1.637, sy: 1.14, col: [5.7, 5.7, 5.7, 5.7], alto: 1.35 }, b: { id: 'panel_b', hp: 2.76, hb: 1.19, sy: 0.92, col: [3.6, 3, 3.6, 3.6, 3.6, 3], alto: 0.55 } }, PISOS = 4;
const fachadas = {};
/** Fotografía 4 pisos por 4 o 6 columnas de paneles. En la foto de color, el canal alfa vale 0 en los cristales; en la del relieve, dice de qué habitación es cada punto. */
function fachada(kit) {
  if (fachadas[kit]) return fachadas[kit]; const K = KIT[kit], W = K.col.reduce((a, b) => a + b, 0), H = K.hp * PISOS, r = entorno.render, esc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-W / 2, W / 2, H, 0, 0.1, 40); cam.position.z = 20; cam.updateMatrixWorld();
  let s = 4711; const az = () => (s = (s * 16807) % 2147483647) / 2147483647, uno = (l) => l[Math.floor(az() * l.length)], modo = { value: 0 }, mats = new Map();
  const mat = (m) => { if (!mats.has(m)) mats.set(m, new THREE.ShaderMaterial({ uniforms: { map: { value: m.map }, co: { value: m.color }, modo, cuarto: { value: new THREE.Vector2() } }, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 hab; varying vec2 vU; varying vec3 vN, vQ; varying float vC; void main(){ vU=uv; vN=mat3(modelMatrix)*normal; vQ=position; vC=hab.y>hab.x?1.:0.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D map; uniform vec3 co; uniform float modo; uniform vec2 cuarto; varying vec2 vU; varying vec3 vN, vQ; varying float vC; void main(){ vec4 t=texture2D(map,vU); float c=step(.5,vC); if(c<.5&&t.a<.45) discard; if(modo<.5){ float ho=mix(.42,1.,smoothstep(-1.3,.1,vQ.z)); gl_FragColor=vec4(mix(t.rgb*co*ho,vec3(.05,.06,.07),c),1.-c); } else { vec3 n=normalize(vN); if(n.z<0.) n=-n; gl_FragColor=vec4(n*.5+.5,vQ.x<-.12?cuarto.x:cuarto.y); } }' })); return mats.get(m); };
  const pon = (n, x, y, sx, sz = 1) => { const p = modulo(K.id, n), g = p.geo, m = new THREE.Mesh(g, mat(p.mat)); m.scale.set(sx, K.sy, sz); m.position.set(x, y, 0); m.frustumCulled = false; const c = [Math.floor(az() * 15.99) / 15, Math.floor(az() * 15.99) / 15]; m.onBeforeRender = () => { m.material.uniforms.cuarto.value.set(c[0], c[1]); m.material.uniformsNeedUpdate = true; }; esc.add(m); };
  for (let p = -1; p <= PISOS; p++) { let x = -W / 2; K.col.forEach((w, i) => { const c = x + w / 2, y = p * K.hp; x += w; if (kit === 'a') i === 0 || i === 3 ? pon(uno(['Balkon_01', 'Balkon_02', 'Balkon_03']), c, y, w / 5.25, 1.14) : pon(uno(['Fasad_01', 'Fasad_02', 'Fasad_03']), c, y, w / 4.95); else if (i === 2 || i === 3) pon(uno(['panel_bal_w1_M', 'panel_bal_p_w', 'panel_bal_p', 'panel_bal_P_M', 'panel_bal_O']), c, y, 1); else pon((w > 3.3 ? 'panel_l_' : 'panel_s_') + uno(w > 3.3 ? ['w', 'w1', 'p'] : ['w2', 'w1', 'p']), c, y, 1); }); }
  const antes = r.getRenderTarget(), color = new THREE.Color(), alfa = r.getClearAlpha(), auto = r.autoClear, sombra = r.shadowMap.autoUpdate; r.getClearColor(color); r.autoClear = true; r.shadowMap.autoUpdate = false;
  const foto = (k, cs) => { const t = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.UnsignedByteType, colorSpace: cs, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 }); modo.value = k; r.setClearColor(k ? 0x8080ff : 0x555555, 1); r.setRenderTarget(t); r.render(esc, cam); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; return t.texture; };
  const map = foto(0, THREE.NoColorSpace), nor = foto(1, THREE.NoColorSpace); r.setRenderTarget(antes); r.setClearColor(color, alfa); r.autoClear = auto; r.shadowMap.autoUpdate = sombra; for (const m of mats.values()) m.dispose();
  const m = new THREE.MeshStandardMaterial({ map, normalMap: nor, roughness: 0.95 }); m.customProgramCacheKey = () => 'lejos'; m.onBeforeCompile = (q) => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 lote; varying vec4 vLo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLo=lote;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vLo; float lh(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }`)
      .replace('#include <map_fragment>', `vec4 fo=texture2D(map,vMapUv); float cr=smoothstep(.75,.25,fo.a), blo=floor(vLo.w+.5); /* redondeado: el dado amplifica el error de interpolar y saldría grano */ vec2 lo=floor(vMapUv); float cu=floor(textureLod(normalMap,vMapUv,0.).a*15.+.5), la=lh(vec3(cu,lo+blo)), lb=lh(vec3(cu+9.,lo.yx+blo)); vec3 forro=lb<.07?vec3(1.3,1.08,.62):lb<.13?vec3(.84,1.05,.8):lb<.18?vec3(1.28,.86,.66):lb<.24?vec3(1.25,1.22,1.15):vec3(1.);
        diffuseColor=vec4(mix(fo.rgb*vLo.rgb*forro,vec3(.02,.025,.03),cr),1.); float enc=cr*step(la,.46); vec3 lam=mix(vec3(1.,.58,.28),vec3(1.,.84,.62),lb)*(.35+.75*lh(vec3(la*91.,lb*17.,3.)));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,cr);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=lam*enc;'); };
  return (fachadas[kit] = { m, W, H });
}

/** Junta las fachadas de los bloques en una malla por sistema de panel. l = [{x0,x1,z0,z1,plantas,kit,caras,tono}] */
export function filas(o, l) {
  const { mat, lotes } = o, B = { a: [], b: [] };
  l.forEach((c, i) => {
    const K = KIT[c.kit], f = fachada(c.kit), alto = K.hb + c.plantas * K.hp + K.alto, w = c.x1 - c.x0, d = c.z1 - c.z0, cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, raiz = M(cx, 0, cz);
    o.caja(mat.placas, 0, (alto - 0.1) / 2, 0, w - 0.1, alto - 0.1, d - 0.1, { base: raiz, esc: 4 }); lotes.nucleo(raiz, -w / 2, w / 2, -d / 2, d / 2, alto);
    for (let k = 0; k < 3; k++) o.caja(mat.placas, w * (-0.3 + 0.3 * k), alto + 0.9, ((i + k) % 3 - 1) * d * 0.22, k === 1 ? 3.6 : 0.9, k === 1 ? 2.6 : 1.8, k === 1 ? 4.4 : 1.2, { base: raiz, esc: 4 });
    for (const s of c.caras) { const lat = s === 'e' || s === 'o', L = lat ? d : w, n = Math.max(1, Math.round((L / f.W) * K.col.length)) / K.col.length, g = new THREE.PlaneGeometry(L, c.plantas * K.hp).translate(0, K.hb + (c.plantas * K.hp) / 2, 0), u = g.attributes.uv, q = new Float32Array(16); for (let j = 0; j < 4; j++) { u.setXY(j, u.getX(j) * n, (u.getY(j) * c.plantas) / PISOS); q.set([...c.tono, i * 7 + s.charCodeAt(0)], j * 4); } g.setAttribute('lote', new THREE.BufferAttribute(q, 4));
      B[c.kit].push(g.applyMatrix4(M(s === 'e' ? c.x1 : s === 'o' ? c.x0 : cx, 0, s === 's' ? c.z1 : s === 'n' ? c.z0 : cz, { e: Math.PI / 2, o: -Math.PI / 2, s: 0, n: Math.PI }[s]))); }
  });
  for (const k of 'ab') if (B[k].length) { const { m } = fachada(k); for (const g of B[k]) o.pon(m, g); } return [fachadas.a?.m, fachadas.b?.m].filter(Boolean);
}

// --- humo -------------------------------------------------------------------------------------------------------------------
let mHumo = null;
/** Penachos: cada uno es una ristra de nubes que nacen en la boca, crecen, se las lleva el viento y se deshacen. l = [{x, y, z, r (radio de la boca), largo, sube, k (cuánto se ve)}] */
export function humos(o, l, n = 16) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(l.length * n * 4), b = a.slice(); l.forEach((h, i) => { for (let j = 0; j < n; j++) { const q = (i * n + j) * 4; a.set([h.x, h.y, h.z, j / n + ((i * 0.37) % 1) / n], q); b.set([h.r, h.largo, h.sube, h.k], q); } });
  g.setAttribute('de', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('co', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = l.length * n;
  mHumo ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uVi },
    vertexShader: `#include <common>\n#include <fog_pars_vertex>\nattribute vec4 de, co; uniform float uVi; varying vec2 vU; varying float vA, vE;
      void main(){ float t=fract(de.w+uVi*4.2/co.y), g=de.w*40.; vU=position.xy; vE=g+floor(de.w+uVi*4.2/co.y)*7.; float R=co.x*(1.+t*(2.+co.y*.05)); vA=co.w*smoothstep(0.,.05,t)*pow(1.-t,1.5);
        vec3 c=de.xyz+vec3(.89,0.,.45)*co.y*t*(.6+.4*t)+vec3(0.,co.z*(1.-exp(-t*2.6)),0.)+vec3(sin(g*3.+t*4.),sin(g*5.+t*3.)*.6,cos(g*4.+t*5.))*R*.35;
        vec4 mvPosition=viewMatrix*vec4(c,1.); mvPosition.xy+=position.xy*R*1.5; gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}`,
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nvarying vec2 vU; varying float vA, vE; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float r(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p=vU*2.1+vE; float n=r(p)*.55+r(p*2.3)*.28+r(p*5.1)*.17, d=length(vU), a=smoothstep(1.,.15,d+(n-.5)*.9)*vA; if(a<.004) discard; gl_FragColor=vec4(mix(vec3(.030,.038,.055),vec3(.085,.088,.10),clamp(.5+vU.y*.35+(n-.5)*.9,0.,1.)),a);\n#include <fog_fragment>\n}` });
  const m = new THREE.Mesh(g, mHumo); m.frustumCulled = false; m.renderOrder = 4; m.name = 'humo'; o.escena.add(m); return m;
}

let gChim = null;
/** Chimenea de la central térmica: hormigón, con franjas rojas y blancas arriba y dos pasarelas. */
export function chimenea(o, x, z, H = 78) {
  const m = o.mat.chimenea ??= (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#8f8d88'; g.fillRect(0, 0, 256, 1024); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#c9c4ba' : '#8e3a2e'; g.fillRect(0, i * 62, 256, 62); } for (let i = 0; i < 900; i++) { const a = Math.sin(i * 91.7) * 1e4, b = Math.sin(i * 47.3) * 1e4, p = a - Math.floor(a), q = b - Math.floor(b); g.fillStyle = `rgba(${i % 3 ? '38,34,30' : '205,205,200'},${0.05 + q * 0.12})`; g.fillRect(p * 256, q * 1024, 2 + p * 5, 20 + q * 160); } for (let y = 0; y < 1024; y += 26) { g.fillStyle = 'rgba(30,28,26,.22)'; g.fillRect(0, y, 256, 1.5); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95, side: THREE.DoubleSide }); })();
  gChim ??= new THREE.LatheGeometry([[4.1, 0], [3.7, 8], [3.25, 22], [2.85, 45], [2.6, 62], [2.5, 78], [2.2, 78], [2.2, 74]].map(([a, b]) => new THREE.Vector2(a, b / 78)), 40); { const u = gChim.attributes.uv, p = gChim.attributes.position; for (let i = 0; i < u.count; i++) u.setY(i, Math.min(1, p.getY(i))); }
  o.pon(m, gChim.clone().scale(1, H, 1).translate(x, 0, z)); for (const [y, r] of [[0.79, 2.75], [0.965, 2.65]]) { o.pon(o.mat.acero, new THREE.CylinderGeometry(r + 0.8, r + 0.8, 0.12, 32).translate(x, y * H, z)); o.pon(o.mat.acero, new THREE.TorusGeometry(r + 0.78, 0.035, 5, 32).rotateX(Math.PI / 2).translate(x, y * H + 1.05, z)); for (let i = 0; i < 16; i++) o.pon(o.mat.acero, new THREE.BoxGeometry(0.05, 1.05, 0.05).translate(x + Math.cos((i * Math.PI) / 8) * (r + 0.78), y * H + 0.55, z + Math.sin((i * Math.PI) / 8) * (r + 0.78))); }
}
