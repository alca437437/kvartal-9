// Carga de modelos y texturas, y colocación en lotes (InstancedMesh) para gastar pocas llamadas de dibujo.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { cargarManos } from './manos.js';
import { cargarClips } from './motor/clip.js';
import { cargarCine } from './motor/cine.js';
import { cargarRelieve, relieveDe, ponRelieve, claveRelieve } from './relieve.js';
import { cargarHabitaciones, acristala, conHabitaciones } from './ventanas.js';
import { cargarHorno } from './horno.js';
/** Hay modelos (una mesa, un vagón) que traen todos sus colores de vértice a cero y saldrían negros: se dejan en blanco. */
const sinNegro = (g) => { const k = g.attributes.color; if (!k) return; for (let i = 0; i < k.count; i++) if (k.getX(i) + k.getY(i) + k.getZ(i) > 0) return; for (let i = 0; i < k.count; i++) k.setXYZ(i, 1, 1, 1); };
import { BRISA, uVi } from './ramaje.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

/** Los objetos que se ven sueltos por el suelo (tools/sueltos.mjs). */
const SUELTOS = ['municion', 'municion556', 'venda', 'botiquin', 'analgesico', 'conservas', 'te', 'bateria', 'cable', 'bujia', 'grafica', 'reloj', 'icono', 'disco', 'llaves', 'dinero', 'casco', 'blindaje', 'auriculares', 'gafas', 'cuchillo', 'bombilla', 'cinta', 'codo', 'llave', 'alicates', 'soplete', 'casete', 'rakia', 'bidon', 'jarron', 'candelabro', 'cuadro', 'repisa'].map((k) => 'sueltos/' + k);
/** Muebles del sótano (tools/sotano.mjs). */
const SOTANO = ['barrel_stove', 'portable_generator', 'power_box_01', 'metal_toolbox', 'old_drill_press', 'vintage_oil_lamp', 'vintage_electric_kettle', 'pot_enamel_01', 'desk_lamp_arm_01', 'painted_wooden_shelves', 'boombox', 'pull_chain_light_socket', 'wooden_axe'].map((k) => 'sotano/' + k);
export const MODELOS = [...SUELTOS, ...SOTANO, 'electric_stove', 'street_lamp_01', 'concrete_road_barrier', 'concrete_road_barrier_02', 'covered_car', 'metal_trash_can', 'trashbag',
  'wooden_crate_01', 'old_military_crate', 'wooden_military_crate', 'ammo_box', 'medical_box', 'russian_food_cans_01', 'painted_wooden_bench',
  'old_tyre', 'barrel_03', 'utility_box_02', 'water_manhole_cover', 'cardboard_box_01', 'rollershutter_door', 'vintage_suitcase', 'maniqui', 'glock', 'pistola_servicio', 'm4a4', 'ak74', 'mp5', 'mr133', 'soldado', 'granada',
  'buzones', 'buzones_v', 'radiador', 'carrito', 'ascensor', 'puerta_a', 'puerta_b', 'puerta_c', 'puerta_d', 'nevera', 'nevera_ussr', 'tele', 'lavadora', 'taburete', 'taburete_b', 'herramientas', 'herramientas_b', 'caja_metal', 'mesilla', 'alacena', 'petate', // portales y maleteros
  'sofa_03', 'sofa_02', 'CoffeeTable_01', 'vintage_cabinet_01', 'Television_01', 'ArmChair_01', 'potted_plant_01', 'potted_plant_04', 'Chandelier_03', 'fancy_picture_frame_01', 'wall_clock', 'painted_wooden_cabinet', 'painted_wooden_chair_01', 'old_bed_frame', 'wooden_bookshelf_worn', 'tea_set_01', 'binder_notebook', 'vintage_radio_transceiver', 'lightbulb_01', 'dead_quiver_branch_01', // pisos (tools/pisos.mjs)
  // alta definición (tools/hd.mjs)
  'panel_a', 'panel_b', 'vaz2107', 'vaz2104', 'nexia', 'samara', 'trabant', 'zuk', 'izh', 'camion', 'autobus', 'laz', 'quiosco', 'subestacion', 'garaje', 'parada', 'parada_vieja', 'tobogan', 'columpios', 'carrusel',
  'contenedor', 'cubo', 'antena', 'banco', 'canasta', 'palet', 'estanteria', 'cajas_fruta', 'escombro', 'bolsas', 'plastic_crate_02',
  'banco_so', 'papelera_h', 'papelera_m', 'bici', 'contador', 'caja_luz', 'lena', 'trineo', 'jardinera', 'arbusto_a', 'arbusto_b', 'arbusto_c', 'ramaje_a', 'hierba_b', 'hierba_c', 'foco', 'codo', // los bajos de los bloques
  'ural', 'cama_a', 'cama_b', 'armario_m', 'suero', 'biombo', 'mesa_of', 'silla_of', 'corcho', 'mesa_metal', 'silla_rueda', 'taquilla', 'barra', 'mueble_bar', 'taburete_bar', 'barril', 'lampara_bar', 'fluorescente', 'tablilla', 'extintor', 'steel_frame_shelves_01', // ambulatorio, oficina y bar
  'tablas_a', 'tablas_b', 'saco_uno', 'grava', 'tierra_nieve', 'tronco', 'rama_a', 'rama_b', 'torre', 'poste', 'aire_b', 'aire_c', 'reloj',
  'med_sobre', 'med_bolsa', 'med_jeringa', 'med_bote', 'med_tapon', 'med_gasa', 'med_torniquete', 'med_ferula', // curas
  'vagon_a', 'vagon_b', 'vagon_p', 'vagon_g', 'via', 'valla_po', 'muro_pintado', 'excavadora', 'tractor', 'grua', 'andamio', 'hormigonera', 'ladrillos', 'cascote_a', 'altavoz']; // el borde del barrio
const TEX = { asfalto: 'asphalt_snow', asfalto2: 'asphalt_02', balasto: 'gravel_stones', nieve: 'snow_02', nieve2: 'snow_field_aerial', barro: 'brown_mud_leaves_01', acera: 'concrete_pavement', yeso: 'worn_plaster_wall', pintura: 'painted_plaster_wall', yeso2: 'plastered_wall_04', grano: 'granular_concrete',
  hormigon: 'concrete_layers_02', placas: 'concrete_panels', ocre: 'yellow_plaster', chapa: 'rusty_metal_sheet', ladrillo: 'red_brick_03', tela: 'rough_linen', corteza: 'bark_willow_02', corteza2: 'bark_platanus', corteza3: 'abedul',
  desconchada: 'peeling_painted_wall', yesoRoto: 'damaged_plaster', papelViejo: 'decrepit_wallpaper', papelFlor: 'floral_jacquard', parque: 'herringbone_parquet', tarima: 'wood_floor_worn', cascote: 'painted_concrete_02', saco: 'hessian_230' };
/** Dibujos sueltos, hechos con tools/horno: suelo de terrazo, alfombras, pintadas y mugre. */
const DIBUJOS = { terrazo: 'jpg', alfombra: 'jpg', tapiz: 'jpg', mugre: 'webp', pintada0: 'webp', pintada1: 'webp', pintada2: 'webp' };

export const modelos = {}, texturas = {}, imagenes = {};
export let cielo = null;
export const entorno = { luz: null, render: null }; // el cielo ya filtrado: lo usan aparte los materiales de interior

/** Un modelo, listo para usar. */
async function trae(gltf, m) { const g = modelos[m] = await gltf.loadAsync(`public/models/${m}.glb`); g.scene.traverse((o) => { if (o.isMesh) sinNegro(o.geometry); if (o.isMesh && o.material.transmission > 0) { o.material.transmission = 0; if (o.material.name === 'eyes' && !o.material.map) o.material.color.set(0x14110f); } }); }
/** Los que solo hacen falta en un sitio (las casas): se bajan al entrar. */
export async function cargaMas(ids) { const gltf = new GLTFLoader(); await Promise.all(ids.filter((m) => !modelos[m]).map((m) => trae(gltf, m))); }
export async function cargarTodo(progreso) {
  const tareas = [], gltf = new GLTFLoader(), tl = new THREE.TextureLoader();
  for (const m of MODELOS) tareas.push(() => trae(gltf, m)); // un solo material con transmisión obliga a dibujar toda la escena dos veces
  for (const [k, f] of Object.entries(TEX)) {
    texturas[k] = {};
    for (const [t, s] of [['map', 'diff'], ['normalMap', 'nor'], ['roughnessMap', 'rough']]) tareas.push(async () => {
      const x = await tl.loadAsync(`public/textures/${f}_${s}.jpg`);
      x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 16;
      if (t === 'map') x.colorSpace = THREE.SRGBColorSpace;
      texturas[k][t] = x;
    });
  }
  tareas.push(async () => { cielo = await new HDRLoader().loadAsync('public/textures/cielo.hdr'); cielo.mapping = THREE.EquirectangularReflectionMapping;
    const d = cielo.image.data, de = THREE.DataUtils.fromHalfFloat, a = THREE.DataUtils.toHalfFloat; // cielo cubierto: casi gris
    for (let i = 0; i < d.length; i += 4) { const r = de(d[i]), g = de(d[i + 1]), b = de(d[i + 2]), l = r * 0.3 + g * 0.59 + b * 0.11; d[i] = a(l * 0.8 + r * 0.2); d[i + 1] = a(l * 0.8 + g * 0.2); d[i + 2] = a(l * 0.8 + b * 0.2); }
    cielo.needsUpdate = true; });
  for (const [k, e] of Object.entries(DIBUJOS)) tareas.push(async () => { const x = imagenes[k] = await tl.loadAsync(`public/textures/pisos/${k}.${e}`); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 16; x.colorSpace = THREE.SRGBColorSpace; });
  tareas.push(cargarManos, cargarClips, cargarCine, cargarRelieve, cargarHabitaciones, () => cargarHorno(['a0', 'a1', 'a2', 'a3', 'a4', 'b0', 'b1', 'b2', 'b3', 'b4']));
  let n = 0;
  await Promise.all(tareas.map((t) => t().then(() => progreso(++n / tareas.length))));
}

/** Copia de un material con nieve en lo que mira hacia arriba, otro color de pintura o más detalle de cerca.
 *  dentro = interior de un portal, casi sin luz del cielo; nieve 0–1; desde = altura a partir de la que cae (para no nevar dentro); tinte = [r,g,b] que sustituye a los colores vivos; detalle = metros por repetición del grano. */
const parches = new Map();
export function vestir(m, { nieve = 1, desde = -9, tinte = null, detalle = 0, muro = false, dentro = false, brisa = 0, ralo = 0, relieve = null } = {}) {
  const k = [m.uuid, nieve, desde, tinte, detalle, muro, dentro, brisa, ralo, relieve].join('|'); if (parches.has(k)) return parches.get(k);
  const c = m.clone(); parches.set(k, c); const rl = relieveDe(m, relieve ?? (muro ? 'revoco' : null), texturas), panel = relieve === 'fachada'; c.customProgramCacheKey = () => 'vestir' + !!tinte + !!detalle + muro + !!brisa + claveRelieve(rl) + panel;
  c.userData.dentro = !!dentro; if (dentro) { c.envMap = entorno.luz; c.envMapIntensity = dentro === true ? 0.13 : dentro; } // dentro de una casa apenas llega la luz del cielo
  c.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNev: { value: new THREE.Vector2(nieve, desde) }, uTin: { value: new THREE.Vector3(...(tinte || [1, 1, 1])) }, uGra: { value: texturas.grano?.map }, uDet: { value: detalle || 1 }, uRal: { value: ralo } /* nieve a manchas en vez de un manto */, uLad: { value: texturas.ladrillo?.map } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNN, vNP;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 n0=normal; vec4 p0=vec4(position,1.);
      #ifdef USE_INSTANCING
        n0=mat3(instanceMatrix)*n0; p0=instanceMatrix*p0;
      #endif
      vNN=mat3(modelMatrix)*n0; vNP=(modelMatrix*p0).xyz; }`);
    if (brisa) { s.uniforms.uVi = uVi; s.uniforms.uBr = { value: brisa }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uBr; ${BRISA}`).replace('#include <project_vertex>', '#ifdef USE_INSTANCING\n{ mat3 mB=mat3(instanceMatrix); vec2 b=brisa(instanceMatrix[3].xz+transformed.xz*.5,clamp(transformed.y,0.,1.4))*uBr; transformed+=vec3(b.x,0.,b.y)*mB/dot(mB[0],mB[0]); }\n#endif\n#include <project_vertex>'); }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vNN, vNP; uniform vec2 uNev; uniform vec3 uTin; uniform sampler2D uGra, uLad; uniform float uDet, uRal;
      float nvH(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      float nvR(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(nvH(i),nvH(i+vec2(1,0)),f.x),mix(nvH(i+vec2(0,1)),nvH(i+vec2(1,1)),f.x),f.y); }`)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      ${tinte ? '{ vec3 c=diffuseColor.rgb; float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)), sa=(mx-mn)/max(mx,.02); diffuseColor.rgb=mix(c,uTin*mix(mx,dot(c,vec3(.33)),.35)*1.5,smoothstep(.35,.6,sa)*smoothstep(.02,.08,mx)); }' : ''}
      vec3 nvN=vNN/max(length(vNN),1e-4)*(gl_FrontFacing?1.:-1.);
      ${detalle ? '{ vec3 a=abs(nvN); vec2 q=a.y>.6?vNP.xz:a.x>a.z?vNP.zy:vNP.xy; float g=texture2D(uGra,q/uDet).g/.135, h=texture2D(uGra,q/(uDet*5.3)).g/.135; diffuseColor.rgb*=mix(1.,clamp(g*mix(1.,h,.5),.55,1.5),.75*smoothstep(.35,.7,roughnessFactor)); }' : ''}
      ${muro ? `if(abs(nvN.y)<.5){ // revoco viejo: chorretones, salpicadura junto al suelo y desconchones hasta el ladrillo
        vec2 q=abs(nvN.x)>abs(nvN.z)?vNP.zy:vNP.xy; float n=nvR(q*.62)*.55+nvR(q*2.1)*.28+nvR(q*8.3)*.12+nvR(q*31.)*.05, y=vNP.y;
        diffuseColor.rgb*=mix(.8,1.12,nvR(q*.37+7.))*(1.-.34*smoothstep(.5,.95,nvR(vec2(q.x*4.3,q.y*.22)))*smoothstep(.2,2.6,y))*mix(.55,1.,smoothstep(.1,1.2,y+(n-.5)*1.4)); }` : ''}
      /*RELIEVE*/
      { float ru=nvR(vNP.xz*2.6)*.6+nvR(vNP.xz*11.)*.4, nv=smoothstep(.5,.78,nvN.y-uRal+(ru-.5)*(.55+uRal))*uNev.x*step(uNev.y,vNP.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.63,.66)*(.86+.24*ru),nv); roughnessFactor=mix(roughnessFactor,.95,nv); metalnessFactor*=1.-nv; diffuseColor.a=max(diffuseColor.a,nv); }`);
    if (rl) ponRelieve(s, rl, panel); else s.fragmentShader = s.fragmentShader.replace('/*RELIEVE*/', '');
  };
  return c;
}

/** Piezas (geometría + material) de un modelo con las transformaciones ya aplicadas, centradas en X/Z y apoyadas en y=0. */
const cachePiezas = {};
const DOBLES = new Set(['vagon_g']); // modelos que traen triángulos repetidos en el mismo sitio: parpadean
function sinDobles(geo) {
  const g = geo.clone(), p = g.attributes.position, n = g.index ? g.index.count : p.count, ya = new Set(), l = []; const en = (i) => (g.index ? g.index.getX(i) : i), k = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < n; i += 3) { const t = [en(i), en(i + 1), en(i + 2)], q = t.map(k).sort().join(); if (!ya.has(q)) { ya.add(q); l.push(...t); } }
  // y las caras pequeñas puestas justo encima de otra mayor, en el mismo plano y mirando al mismo lado
  const V = THREE.Vector3, T = [], planos = new Map(); for (let i = 0; i < l.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => new V().fromBufferAttribute(p, l[i + k])), N = b.clone().sub(a).cross(c.clone().sub(a)), s = N.length(); if (s < 1e-10) continue; N.divideScalar(s); const t = { i, a, b, c, N, s, d: N.dot(a), m: a.clone().add(b).add(c).divideScalar(3) }; T.push(t); const q = [N.x, N.y, N.z].map((x) => Math.round(x * 50)).join() + '|' + Math.round(t.d * 500); if (!planos.has(q)) planos.set(q, []); planos.get(q).push(t); }
  const e = new V(), h = new V(), lado = (m, A, B, N) => e.subVectors(B, A).cross(h.subVectors(m, A)).dot(N) > 1e-7, quita = new Set(); for (const L of planos.values()) for (const t of L) if (L.some((o) => o !== t && o.s > t.s && Math.abs(o.d - t.d) < 5e-4 && lado(t.m, o.a, o.b, o.N) && lado(t.m, o.b, o.c, o.N) && lado(t.m, o.c, o.a, o.N))) quita.add(t.i);
  g.setIndex(l.filter((_, k) => !quita.has(k - (k % 3)))); return g;
}
export function piezas(id, filtro) {
  const clave = id + (filtro || '');
  if (cachePiezas[clave]) return cachePiezas[clave];
  const esc = modelos[id].scene; esc.updateMatrixWorld(true);
  const re = filtro && new RegExp(filtro), r = [], caja = new THREE.Box3();
  esc.traverse((o) => {
    if (!o.isMesh) return;
    let n = o, vale = !re;
    while (n && !vale) { if (re.test(n.name)) vale = true; n = n.parent; }
    if (!vale) return;
    const g = (DOBLES.has(id) ? sinDobles(o.geometry) : o.geometry.clone()).applyMatrix4(o.matrixWorld); g.deleteAttribute('tangent'); // hay modelos con tangentes nulas
    if (!g.attributes.normal) { g.computeVertexNormals(); o.material.flatShading = false; }
    g.computeBoundingBox(); caja.union(g.boundingBox);
    r.push({ geo: g, mat: o.material });
  });
  if (!r.length) throw new Error('Sin piezas: ' + clave);
  const c = caja.getCenter(new THREE.Vector3());
  for (const p of r) p.geo.translate(-c.x, -caja.min.y, -c.z);
  r.medidas = caja.getSize(new THREE.Vector3());
  return (cachePiezas[clave] = r);
}

export function suelto(id, filtro) {
  const g = new THREE.Group();
  for (const p of piezas(id, filtro)) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = m.receiveShadow = true; g.add(m); }
  return g;
}

/** Pieza de los sistemas de panel, tal cual está en el archivo (el origen es el pie del panel, en el plano de la fachada). */
const cacheMod = {};
export function modulo(id, nombre) {
  if (cacheMod[id + nombre]) return cacheMod[id + nombre];
  let o = null; modelos[id].scene.traverse((q) => { if (q.isMesh && !o && (q.name === nombre || q.parent.name === nombre)) o = q; }); if (!o) throw new Error('Sin módulo: ' + id + '/' + nombre);
  const m = o.material; m.transmission = 0; if (m.transparent) { m.transparent = false; m.alphaTest = 0.45; m.depthWrite = true; }
  o.geometry.deleteAttribute('tangent');
  acristala(o.geometry, id, nombre); const v = vestir(m, { detalle: 0.9, nieve: 0.9, relieve: 'fachada' }); if (!v.conHab) { v.conHab = true; conHabitaciones(v); }
  return (cacheMod[id + nombre] = { geo: o.geometry, mat: v });
}

/** El mismo panel con una ventana sin cristal (la número k), para los pisos en los que se entra. espejo = la ventana, al otro lado. */
export function moduloAbierto(id, nombre, k, espejo = false) {
  const c = id + nombre + 'abierto' + k + espejo; if (cacheMod[c]) return cacheMod[c]; const { geo, mat } = modulo(id, nombre), g = geo.clone(), v = g.attributes.ven, ix = g.index.array, r = [], n = (id === 'panel_a' ? 1 : 11) + k; for (let i = 0; i < ix.length; i += 3) if (v.getW(ix[i]) !== n) espejo ? r.push(ix[i], ix[i + 2], ix[i + 1]) : r.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(r);
  if (espejo) { const p = g.attributes.position, q = g.attributes.normal, h = g.attributes.hab; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); q.setX(i, -q.getX(i)); h.setXYZW(i, -h.getY(i), -h.getX(i), -h.getW(i), -h.getZ(i)); } } g.computeBoundingBox(); g.computeBoundingSphere(); return (cacheMod[c] = { geo: g, mat });
}
