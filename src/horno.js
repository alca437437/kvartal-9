// Luz horneada de los interiores: lo que le llega a cada vértice (bombillas, ventanas y lo que rebota por las paredes) se calcula una sola vez,
// fuera del juego (tools/horno), y aquí solo se lee. Las piezas con esta luz no hacen caso del sol ni del cielo; sí de los fogonazos.
import * as THREE from 'three';
import { vestir } from './carga.js';

export const TOPE = 6; // la luz se guarda en un byte por color, como raíz de luz / TOPE
export const uHor = { value: 3 }; // fuerza general
export const DECAE = 1.7; // las dos bombillas de verdad (calle.js) llevan este decaimiento: aquí ya están contadas
const CH = THREE.ShaderChunk, cambia = (t, a, b) => { if (!t.includes(a)) console.error('horno: no encuentro', a); return t.replace(a, () => b); };
let trozo = null; const luces = () => { if (trozo) return trozo; let t = CH.lights_fragment_begin; t = cambia(t, '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0'); t = cambia(t, '#if ( NUM_HEMI_LIGHTS > 0 )', '#if 0'); t = cambia(t, 'getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight ); if(abs(pointLight.decay-${DECAE})<.001) directLight.color=vec3(0.);`); return (trozo = t); };
const hechos = new Map();
/** Material que se ilumina con la luz horneada de sus vértices. */
export function horneado(m, tinte = null, relieve = m.userData.relieve ?? null) {
  const q = m.uuid + (tinte || ''); if (hechos.has(q)) return hechos.get(q); const v = vestir(m, { nieve: 0, dentro: true, tinte, relieve }), c = v.clone(); hechos.set(q, c); c.envMapIntensity = 0.5;
  const antes = v.onBeforeCompile, k = v.customProgramCacheKey(); c.customProgramCacheKey = () => k + 'horno';
  c.onBeforeCompile = (s, r) => {
    antes.call(v, s, r); s.uniforms.uHor = uHor;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 luz; varying vec3 vLuz;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvLuz=luz.rgb*luz.rgb*${TOPE.toFixed(1)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLuz; uniform float uHor;').replace('#include <lights_fragment_begin>', luces)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance=(vLuz+vec3(.044,.048,.058))*uHor; radiance*=min(.8,dot(irradiance,vec3(.33))*.22);');
  }; return c;
}

const datos = new Map();
export async function cargarHorno(claves) { await Promise.all(claves.map(async (k) => { const r = await fetch(`public/horno/${k}.bin`); if (r.ok) datos.set(k, new Uint8Array(await r.arrayBuffer())); else console.warn('Sin luz horneada:', k); })); }
/** Reparte la luz guardada de una plantilla entre sus piezas, en el mismo orden en que se horneó. */
export function repartirLuz(clave, piezas) {
  const d = datos.get(clave), n = piezas.reduce((s, p) => s + (p.horno ? p.geo.attributes.position.count : 0), 0), vale = d && d.length === n * 3; if (d && !vale) console.warn(`La luz de ${clave} no es de estas piezas (${d.length / 3} vértices, y son ${n}): hay que volver a hornear`);
  let i = 0; for (const p of piezas) { if (!p.horno) continue; const c = p.geo.attributes.position.count, l = new Uint8Array(c * 4); if (vale) for (let j = 0; j < c; j++) { l[j * 4] = d[i++]; l[j * 4 + 1] = d[i++]; l[j * 4 + 2] = d[i++]; } else l.fill(90);
    const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(p.geo.attributes)) if (k !== 'hor') g.setAttribute(k, a); g.setIndex(p.geo.index); g.setAttribute('luz', new THREE.BufferAttribute(l, 4, true)); g.boundingBox = p.geo.boundingBox; g.boundingSphere = p.geo.boundingSphere; g.userData.sinLod = !!p.cascara; p.geoLuz = g; }
}
