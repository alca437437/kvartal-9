// Pinturas (skins) del fusil, la pistola y los guantes. Solo cambian el aspecto. El dibujo se calcula en el sombreador sobre la forma de la pieza, así que no depende
// del modelo ni de sus texturas, y respeta los roces y el desgaste que ya tenía. Una pintura nueva es una línea en PINTURAS.
import * as THREE from 'three';

const C = (h) => new THREE.Color(h), N = THREE.Vector3;
/** Azulejo de n × n puntos, sin difuminar de cerca: f(x, y) devuelve un color. */
const azulejo = (n, f) => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = n * 4; const x = c.getContext('2d'); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = f(i, j); x.fillRect(i * 4, j * 4, 4, 4); } t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }; };
/** Elbetitsa: la estrella de ocho puntas del bordado búlgaro, con rombos en las esquinas y una cenefa. */
const bordado = azulejo(26, (i, j) => { const a = Math.abs(i - 12.5) - 0.5, b = Math.abs(j - 12.5) - 0.5, M = Math.max(a, b), m = Math.min(a, b), d = M - m, e = 24 - a - b; if (m >= 0 && m <= 4 && d >= 1 && d <= 5) return m === 2 && d === 3 ? '#1d1a19' : '#a51f22'; if (e <= 1) return '#1d1a19'; if (e <= 4) return '#a51f22'; if (M === 12 && m % 3 === 1) return '#2d5a3a'; if (M === 10 && m < 3) return '#1d1a19'; return (i + j) % 2 ? '#c4bba8' : '#b5ab96'; });
/** Mosaico de las paradas y los portales de los setenta: teselas turquesa, blancas y ocres. */
const mosaico = azulejo(32, (i, j) => { let s = ((i * 73856093) ^ (j * 19349663)) >>> 0; s = (s * 1103515245 + 12345) % 2147483648; const r = s / 2147483648, sol = Math.hypot(i - 15.5, j - 15.5), ray = Math.floor(((Math.atan2(j - 15.5, i - 15.5) + Math.PI) / Math.PI) * 6) % 2; if (sol < 5) return r < 0.5 ? '#d98b2b' : '#e2a042'; if (sol < 10.5 && ray) return r < 0.5 ? '#e8e2d0' : '#d6cfb9'; return ['#1f7f86', '#2a949a', '#176a73', '#3aa7a6'][Math.floor(r * 4)]; });

/** tipo: 1 liso, 2 manchas, 3 azulejo, 4 astillas. col = colores; esc = tamaño del dibujo en metros; pix = lado del píxel; estira = alarga las manchas; deja = cuánto se nota lo de debajo. */
export const PINTURAS = {
  negro: { nombre: 'Negro mate', precio: 10, tipo: 1, col: [0x1b1c1e], rug: 0.62 },
  arena: { nombre: 'Arena', precio: 10, tipo: 1, col: [0x9a8260], rug: 0.75 },
  nieve: { nombre: 'Nieve sucia', precio: 22, tipo: 2, col: [0xc9cdcc, 0x8f979a, 0xe0e2e0, 0x565d61], esc: 0.05, rug: 0.8 },
  astillas: { nombre: 'Astillas del ejército búlgaro', precio: 36, tipo: 4, col: [0x6f7446, 0x3f4a2c, 0x9c8a5a, 0x4a3524], esc: 0.03, rug: 0.82 },
  digital: { nombre: 'Digital urbano', precio: 36, tipo: 2, col: [0x6d7478, 0x363c40, 0xa3a9ab, 0x1c2023], esc: 0.036, pix: 0.0032, rug: 0.75 },
  oxido: { nombre: 'Óxido de garaje', precio: 45, tipo: 2, col: [0x6b3a1e, 0x3a2317, 0x94562a, 0x2a2a2b], esc: 0.022, rug: 0.92 },
  tigre: { nombre: 'Rayas de tigre', precio: 45, tipo: 2, col: [0x7a7350, 0x1d211a, 0x47512f, 0x1d211a], esc: 0.045, estira: [1, 4.2, 0.85], rug: 0.78 },
  mosaico: { nombre: 'Mosaico de parada', precio: 70, tipo: 3, dib: mosaico, esc: 0.062, rug: 0.32 },
  bordado: { nombre: 'Bordado de Lyulin', precio: 70, tipo: 3, dib: bordado, esc: 0.036, rug: 0.85 },
  oro: { nombre: 'Oro viejo', precio: 130, tipo: 1, col: [0xb07f2e], rug: 0.3, metal: 1 },
};
/** Qué se puede pintar y con qué. */
export const PIEZAS = {
  m4a4: { nombre: 'Arma principal', de: ['negro', 'arena', 'nieve', 'astillas', 'digital', 'oxido', 'tigre', 'mosaico', 'bordado', 'oro'] },
  pistola: { nombre: 'Pistola', de: ['arena', 'nieve', 'astillas', 'digital', 'oxido', 'tigre', 'mosaico', 'bordado', 'oro'] },
  guantes: { nombre: 'Guantes', de: ['negro', 'arena', 'nieve', 'astillas', 'digital', 'tigre', 'bordado'] },
};

let liso; const nada = () => (liso ??= (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; })());
const U = Object.fromEntries(Object.keys(PIEZAS).map((k) => [k, { pT: { value: 0 }, pC: { value: [C(0), C(0), C(0), C(0)] }, pE: { value: new N(1, 1, 1) }, pP: { value: 0 }, pM: { value: 0 }, pR: { value: 0.7 }, pD: { value: null } }]));
/** Pone una pintura en una pieza (null = como viene de fábrica). Se ve al momento en todos los modelos de esa pieza. */
export function pon(pieza, id) {
  const u = U[pieza], p = PINTURAS[id]; u.pD.value ??= nada(); if (!p) { u.pT.value = 0; return; } const e = p.esc || 1, s = p.estira || [1, 1, 1], g = pieza === 'guantes' && p.tipo === 3 ? 1.4 : 1;
  u.pT.value = p.tipo; (p.col || []).forEach((h, i) => u.pC.value[i].set(h)); u.pE.value.set(s[0] / e / g, s[1] / e / g, s[2] / e / g); u.pP.value = p.pix || 0; u.pM.value = p.metal || 0; u.pR.value = p.rug; u.pD.value = p.dib ? p.dib() : nada();
}

/** Prepara un material para llevar pintura. luz = lo claro que es de media lo de debajo, para conservar su sombreado; `cuero` = los guantes, que nunca brillan. */
export function pintable(m, pieza, luz = 0.03, cuero = false) {
  if (m.userData.pinta) return m; m.userData.pinta = pieza; const u = U[pieza], antes = m.onBeforeCompile, clave = m.customProgramCacheKey.bind(m); u.pD.value ??= nada(); const k0 = antes === THREE.Material.prototype.onBeforeCompile ? '' : clave();
  m.customProgramCacheKey = () => k0 + 'pinta' + cuero; m.onBeforeCompile = (s, r) => {
    antes?.call(m, s, r); Object.assign(s.uniforms, u, { pL: { value: luz } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPP, vPN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPP=position*length(modelMatrix[0].xyz); vPN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPP, vPN; uniform float pT, pP, pM, pR, pL; uniform vec3 pC[4], pE; uniform sampler2D pD;
      float pH(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      float pN(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(pH(i),pH(i+vec3(1,0,0)),f.x),mix(pH(i+vec3(0,1,0)),pH(i+vec3(1,1,0)),f.x),f.y),mix(mix(pH(i+vec3(0,0,1)),pH(i+vec3(1,0,1)),f.x),mix(pH(i+vec3(0,1,1)),pH(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float pF(vec3 p){ return pN(p)*.6+pN(p*2.1+7.)*.27+pN(p*4.7+3.)*.13; }
      vec3 pV(vec3 p){ vec3 i=floor(p),b=vec3(0.); float d=9.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){ vec3 c=i+vec3(x,y,z), o=c+vec3(pH(c),pH(c+17.),pH(c+31.)), v=abs(o-p); float l=v.x*1.4+v.y+v.z*.75+.35*abs(o.x-p.x+o.z-p.z); if(l<d){ d=l; b=c; } } return b; }`)
    .replace('#include <map_fragment>', `#include <map_fragment>
      if(pT>.5){ vec3 b=pP>0.?(floor(vPP/pP)+.5)*pP:vPP, q=b*pE+40., c=pC[0];
        if(pT>3.5){ float h=pH(pV(q)+5.); c=h<.36?pC[0]:h<.62?pC[1]:h<.85?pC[2]:pC[3]; }
        else if(pT>2.5){ vec3 a=abs(normalize(vPN)); vec2 w=a.x>a.y&&a.x>a.z?q.zy:a.y>a.z?q.xz:q.xy; c=texture2D(pD,w).rgb; }
        else if(pT>1.5){ float x=pF(q),y=pF(q*1.25+19.),z=pF(q*1.7+51.); if(x>.53)c=pC[1]; if(y>.58)c=pC[2]; if(z>.62)c=pC[3]; }
        float l=dot(diffuseColor.rgb,vec3(.3,.59,.11)); diffuseColor.rgb=c*mix(1.,clamp(l/pL,.35,1.7),${cuero ? '.75' : '.35'}); }`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      if(pT>.5){ metalnessFactor=${cuero ? '0.' : 'pM'}; roughnessFactor=${cuero ? 'max(pR,.75)' : 'pR'}; }`);
  }; m.needsUpdate = true; return m;
}
