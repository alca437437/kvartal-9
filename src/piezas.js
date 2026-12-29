// Taller de los accesorios: materiales gastados y piezas básicas (cajas redondeadas, torneados, estriados, tornillos). Medidas en metros.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const V = THREE.Vector3, V2 = THREE.Vector2;

/** Uso y roce: cantos pelados donde la pieza se curva, arañazos finos, polvo y brillo irregular. pelado = color de debajo; metal = si lo de debajo es metal. */
export function gasta(m, pelado = [0.34, 0.34, 0.35], metal = 1, k = 1) {
  m.customProgramCacheKey = () => 'gasta' + metal; m.onBeforeCompile = (s) => {
    s.uniforms.uPel = { value: new V(...pelado) }; s.uniforms.uGas = { value: k };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP, vGN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP=position*length(modelMatrix[0].xyz); vGN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGP, vGN; uniform vec3 uPel; uniform float uGas;
      float gH(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float gR(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(gH(i),gH(i+vec3(1,0,0)),f.x),mix(gH(i+vec3(0,1,0)),gH(i+vec3(1,1,0)),f.x),f.y),mix(mix(gH(i+vec3(0,0,1)),gH(i+vec3(1,0,1)),f.x),mix(gH(i+vec3(0,1,1)),gH(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      { float cu=length(fwidth(normalize(vGN)))/max(length(fwidth(vGP)),1e-6)*.0015, a=gR(vGP*52.+3.), b=gR(vGP*260.), c=gR(vGP*1100.);
        float canto=smoothstep(.22,.85,cu)*smoothstep(.34,.62,b*.6+c*.25+a*.25), raya=smoothstep(.83,.93,gR(vec3(vGP.x*60.,vGP.y*1700.+vGP.z*500.,vGP.z*75.)))*smoothstep(.5,.75,a);
        float w=clamp(canto*.9+raya*.45,0.,1.)*uGas; diffuseColor.rgb*=.80+.42*a*(.6+.4*b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.20,.165),smoothstep(.56,.85,gR(vGP*38.+9.))*.22*uGas);
        diffuseColor.rgb=mix(diffuseColor.rgb,uPel,w); roughnessFactor=clamp(roughnessFactor+(b-.5)*.22+(a-.5)*.18,.12,1.); roughnessFactor=mix(roughnessFactor,${metal ? '.34' : '.7'},w); metalnessFactor=mix(metalnessFactor,${metal ? '.9' : '0.'},w); }`); };
  return m;
}

let mats;
export function materiales() {
  if (mats) return mats;
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const grano = lienzo(256, 256, (x) => { x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { const v = 90 + Math.random() * 90; x.fillStyle = `rgba(${v},${v},${v},.55)`; x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 1.6, 1 + Math.random() * 1.6); } });
  const tubo = lienzo(512, 512, (x) => { // cerámica del silenciador: tierra, tiznada hacia la boca, con roces
    x.fillStyle = '#6a5c45'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 5000; i++) { const v = Math.random() < 0.5; x.fillStyle = v ? 'rgba(60,48,32,.05)' : 'rgba(190,170,135,.05)'; x.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 14, 1 + Math.random() * 3); }
    const g = x.createLinearGradient(0, 512, 0, 0); g.addColorStop(0, 'rgba(30,24,20,.25)'); g.addColorStop(0.12, 'rgba(30,24,20,0)'); g.addColorStop(0.6, 'rgba(40,30,34,0)'); g.addColorStop(0.86, 'rgba(38,28,30,.45)'); g.addColorStop(1, 'rgba(14,12,12,.92)'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(205,198,185,${Math.random() * 0.22})`; x.lineWidth = 0.5 + Math.random(); x.beginPath(); const a = Math.random() * 512, b = Math.random() * 512; x.moveTo(a, b); x.lineTo(a + Math.random() * 26 - 13, b + Math.random() * 50 - 25); x.stroke(); }
    x.fillStyle = 'rgba(28,24,20,.85)'; x.font = '600 21px sans-serif'; x.save(); x.translate(388, 330); x.rotate(-Math.PI / 2); x.fillText('KV-9  5.56×45', 0, 0); x.font = '15px sans-serif'; x.fillText('N.º 00417', 0, 20); x.restore(); });
  tubo.colorSpace = THREE.SRGBColorSpace;
  const M = (o) => new THREE.MeshStandardMaterial(o), b = { bumpMap: grano, bumpScale: 0.6 };
  const claro = [0.3, 0.255, 0.19]; return (mats = { grano, negro: gasta(M({ color: 0x1d1e20, roughness: 0.52, metalness: 0.55, ...b })), acero: M({ color: 0x35373a, roughness: 0.34, metalness: 0.9 }), poli: gasta(M({ color: 0x1b1c1d, roughness: 0.78, ...b, bumpScale: 1.2 }), [0.06, 0.06, 0.062], 0), goma: M({ color: 0x121314, roughness: 0.96, ...b }),
    tierra: gasta(M({ color: 0x5f523d, roughness: 0.74, ...b, bumpScale: 1.2 }), claro, 0), tubo: gasta(M({ map: tubo, roughness: 0.58, metalness: 0.25, ...b }), [0.36, 0.34, 0.31], 1, 0.8), collar: gasta(M({ color: 0x4a4035, roughness: 0.5, metalness: 0.6 })), hueco: M({ color: 0x050505, roughness: 1 }),
    laton: M({ color: 0xb98d3e, metalness: 0.9, roughness: 0.3 }), cobre: M({ color: 0xa8623c, metalness: 0.9, roughness: 0.32 }), vidrio: new THREE.MeshPhysicalMaterial({ color: 0x9fc6c4, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.07, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide }),
    lente: M({ color: 0x31204d, metalness: 1, roughness: 0.08 }), foco: M({ color: 0xcfd6da, metalness: 1, roughness: 0.12, emissive: 0xfff2d8, emissiveIntensity: 0 }) });
}
export const conUV = (g, k = 26) => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); uv.set(ax > ay && ax > az ? [p.getZ(i) * k, p.getY(i) * k] : ay > az ? [p.getX(i) * k, p.getZ(i) * k] : [p.getX(i) * k, p.getY(i) * k], i * 2); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
export const malla = (g, m, x = 0, y = 0, z = 0, padre) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; padre?.add(o); return o; };
export const caja = (w, h, l, r, m, x, y, z, padre) => malla(conUV(new RoundedBoxGeometry(w, h, l, 4, r)), m, x, y, z, padre);
/** Pieza torneada a lo largo del cañón: perfil = [[z hacia delante, radio], ...]. */
export const torno = (perfil, m, x, y, z, padre, seg = 56) => { const g = new THREE.LatheGeometry(perfil.map(([a, r]) => new V2(r, a)), seg); g.rotateX(-Math.PI / 2); return malla(g, m, x, y, z, padre); };
export const cil = (r, l, eje, m, x, y, z, padre, seg = 28) => { const g = new THREE.CylinderGeometry(r, r, l, seg); if (eje === 'x') g.rotateZ(Math.PI / 2); if (eje === 'z') g.rotateX(Math.PI / 2); return malla(g, m, x, y, z, padre); };
/** Anillo estriado para agarrarlo con los dedos. */
export const estriado = (r, hondo, n, l, m, x, y, z, padre) => { const s = new THREE.Shape(); for (let i = 0; i <= n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2, q = i % 4 < 2 ? r : r - hondo; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } const g = new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 2 }); g.translate(0, 0, -l / 2); return malla(g, m, x, y, z, padre); };
export const rect = (w, h, r, C = THREE.Shape) => { const s = new C(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
/** Tornillo Allen. `eje` es hacia dónde mira la cabeza. */
export const tornillo = (r, x, y, z, lado, M, padre) => { cil(r, 0.0026, 'x', M.acero, x, y, z, padre, 20); cil(r * 0.52, 0.0027, 'x', M.hueco, x + lado * 0.0002, y, z, padre, 6); };
