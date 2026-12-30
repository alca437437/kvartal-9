// Las armas del juego, con la misma estructura: cañón hacia -Z, arriba +Y, en metros, y cada pieza móvil por separado.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { modelos } from './carga.js';
import { m4 } from './m4.js';
import { glock, ak74, mp5, mr133 } from './armeria.js';
import { apunta } from './pinturas.js';

const V = THREE.Vector3;
// patada: atras = m que retrocede; sube, lado y ladea = rad que levanta, se va a la derecha y se tuerce; w y z = viveza y freno del muelle (w alto: vuelve antes; z bajo: se pasa un poco); peso = m que el arma empuja en el hombro y tarda en soltar; brazo = m del punto en que gira (hombro o codos) por detrás; mirando = cuánto queda de todo eso al apuntar; ojo = lo que sacude la cámara
// cadera = su propia pose a la cadera, si no vale la común: la M4 va un poco más alta, adelantada y ladeada para que se lea el reloj. Los gestos (recargar, mirarla) parten siempre de la común
// cerrojo = s que tarda en abrirse y en cerrarse; encara = lo deprisa que sube a la cara; fuego = fogonazo: tamaño (m), puntas, aplastado y luz; vaina = calibre y cómo sale: m/s a la derecha, arriba y hacia delante
// cadencia = s entre disparos; sube = lo que levanta la puntería (rad); abre = dispersión sin apuntar; oido = m a los que se oye; largo = m que necesita por delante; dano = por bala (o por posta); pierde = [m a partir de los que afloja, daño que pierde por metro]. De la Glock a la M4, cada una es mejor que la anterior: node pruebas/armas.mjs
// Para soltar la empuñadura de la M4 el pulgar, que la abraza, se descruza primero; al volver es lo último que se cierra. Con otra apertura la atravesaba 20 mm.
const SUELTA_M4 = { thumb: [-0.7, 0.5, 0, 0.05], index: [-0.4, 0, 0.12, 0.05], middle: [-0.4, 0, 0.14, 0.05], ring: [-0.38, 0, 0.16, 0.06], pinky: [-0.35, 0, 0.18, 0.06], palma: -0.7 };
export const TIPOS = {
  servicio: { pasa: 0.1, nombre: 'Pistola de servicio', mag: 'cargadorS', cadencia: 0.13, patada: { atras: 0.017, sube: 0.054, lado: 0.007, ladea: 0.022, w: 38, z: 0.64, peso: 0.003, brazo: 0.2, mirando: 0.6, ojo: 1 }, cerrojo: [0.02, 0.044], encara: 19, fuego: { tam: 0.16, puntas: 5, chato: 1, luz: 1 }, vaina: { tipo: 'pistola', v: [2.3, 2, -0.5] }, dano: 40, pierde: [12, 0.6], sube: 0.0135, abre: 0.006, oido: 58, largo: 0.62, capacidad: 8, recorrido: 0.03, mira: { x: 0, y: 0.0795, detras: 0.028, delante: -0.163 }, boca: [0, 0.0615, -0.176], expulsion: [0.018, 0.07, -0.03], pozo: [0, -0.972, 0.234] },
  polimero: { pasa: 0.12, nombre: 'Glock 17', mag: 'cargador', cadencia: 0.13, patada: { atras: 0.018, sube: 0.057, lado: 0.008, ladea: 0.024, w: 38, z: 0.62, peso: 0.003, brazo: 0.2, mirando: 0.6, ojo: 1 }, cerrojo: [0.02, 0.042], encara: 20, fuego: { tam: 0.17, puntas: 5, chato: 1, luz: 1 }, vaina: { tipo: 'pistola', v: [2.4, 2.1, -0.5] }, dano: 44, pierde: [14, 0.6], sube: 0.0135, abre: 0.006, oido: 58, largo: 0.62, capacidad: 17, recorrido: 0.037, mira: { x: 0, y: 0.0643, detras: 0.034, delante: -0.139 }, boca: [0, 0.048, -0.148], expulsion: [0.016, 0.056, -0.045], pozo: [0, -0.95, 0.3126] },
  m4a4: { pasa: 0.42, nombre: 'M4A4', fusil: true, cadera: { p: [0.09, -0.104, -0.4], r: [0.012, 0.03, 0.02] }, auto: true, silenciada: true, luces: true, optica: 6, precision: 0.0006, mag: 'cargadorM4', cadencia: 0.08, patada: { atras: 0.0105, sube: 0.0135, lado: 0.003, ladea: 0.011, w: 60, z: 0.7, peso: 0.0011, brazo: 0.26, mirando: 0.66, ojo: 0.7 }, cerrojo: [0.02, 0.034], encara: 17, fuego: { tam: 0.045, puntas: 5, chato: 1, luz: 0.08 }, vaina: { tipo: 'fusil', v: [3.1, 1.3, -0.9] }, dano: 64, pierde: [70, 0.3], sube: 0.0058, abre: 0.0085, oido: 22, largo: 0.92, capacidad: 30, recorrido: 0.055, mira: { x: 0, y: 0.0905, detras: 0.0, delante: -0.05, ojo: -0.2 }, boca: [0, 0.0209, -0.66], expulsion: [0.03, 0.024, -0.03], pozo: [0, -0.985, -0.17], sale: { apoyo: [-0.08, -0.04, 0.05], abre: SUELTA_M4 } },
  // riel: cómo sale el cargador antes de quedar suelto. gira = se inclina alrededor de un punto [y, z] durante `tramo` metros; va = se desliza en esa dirección. Después baja por `pozo`
  // sinReten: el cerrojo no se queda atrás con el cargador vacío, hay que montarla a mano        sale: por dónde se separa la mano izquierda de cada sitio        hombro: cuánto se adelanta el izquierdo
  ak74: { pasa: 0.46, nombre: 'AK-74M', fusil: true, auto: true, sinReten: true, son: 'ak', precision: 0.0011, mag: 'cargadorAK', cadencia: 0.092, patada: { atras: 0.0155, sube: 0.0205, lado: 0.007, ladea: 0.024, w: 51, z: 0.66, peso: 0.0018, brazo: 0.27, mirando: 0.68, ojo: 1.15 }, cerrojo: [0.026, 0.046], encara: 15.5, fuego: { tam: 0.36, puntas: 4, chato: 0.6, luz: 1.25, chispas: 4 }, vaina: { tipo: 'fusil', v: [4.2, 1.5, 1.6] }, dano: 62, pierde: [55, 0.3], sube: 0.0082, abre: 0.0095, oido: 95, largo: 0.92, capacidad: 30, recorrido: 0.092, mira: { x: 0, y: 0.0697, ojo: -0.2 }, boca: [0, 0.021, -0.59], expulsion: [0.03, 0.034, -0.08], pozo: [0, -0.94, -0.34], riel: { gira: [0.01, -0.099], ang: 0.44, tramo: 0.05 }, sale: { apoyo: [-0.12, -0.12, 0], corredera: [-0.03, 0.09, 0], atras: [-0.03, 0.09, 0.02] }, hombro: -0.05 },
  mp5: { pasa: 0.15, nombre: 'MP5', fusil: true, auto: true, sinReten: true, son: 'mp5', precision: 0.0014, mag: 'cargadorMP5', cadencia: 0.075, patada: { atras: 0.0085, sube: 0.0105, lado: 0.003, ladea: 0.009, w: 64, z: 0.72, peso: 0.0008, brazo: 0.24, mirando: 0.66, ojo: 0.6 }, cerrojo: [0.02, 0.034], encara: 19, fuego: { tam: 0.17, puntas: 6, chato: 1, luz: 0.8 }, vaina: { tipo: 'pistola', v: [4, 1.7, -0.6] }, dano: 36, pierde: [24, 0.5], sube: 0.0045, abre: 0.007, oido: 70, largo: 0.72, capacidad: 30, recorrido: 0.088, mira: { x: 0, y: 0.0769, ojo: -0.24 }, boca: [0, 0.021, -0.333], expulsion: [0.022, 0.03, -0.07], pozo: [0, -0.9406, -0.3396], riel: { gira: [0.068, -0.465], ang: 0.1875, tramo: 0.075 }, sale: { apoyo: [-0.12, -0.12, 0], corredera: [-0.05, 0.015, -0.03], reten: [-0.05, 0.015, -0.02] }, hombro: -0.02 },
  mr133: { pasa: 0.05, nombre: 'MR-133', fusil: true, tubo: true, sinReten: true, son: 'escopeta', perdigones: 9, precision: 0.012, mag: 'tubo12', balas: 'municion12', cadencia: 0.82, patada: { atras: 0.036, sube: 0.074, lado: 0.012, ladea: 0.03, w: 17.5, z: 0.7, peso: 0.009, brazo: 0.24, mirando: 0.55, ojo: 2.3 }, cerrojo: [0, 0], encara: 14.5, fuego: { tam: 0.4, puntas: 7, chato: 1, luz: 1.4, chispas: 9 }, vaina: { tipo: 'escopeta', v: [2.1, 1.7, 0] }, dano: 21, pierde: [18, 0.35], sube: 0.034, abre: 0.006, oido: 100, largo: 0.98, capacidad: 6, recorrido: 0.092, mira: { x: 0, y: 0.057, ojo: -0.08 }, boca: [0, 0.034, -0.712], expulsion: [0.024, 0.026, -0.1], pozo: [0, -0.93, 0.36], riel: { va: [0, 0, 1], tramo: 0.078, mano: 0.034 }, sale: { apoyo: [-0.06, -0.09, 0.01] }, hombro: -0.13 },
};

function servicio() {
  const g = new THREE.Group(), giro = new THREE.Group(); giro.rotation.y = Math.PI / 2; g.add(giro);
  const o = {}; clone(modelos.pistola_servicio.scene).traverse((n) => { if (n.isMesh) o[n.name.replace('service_pistol_', '')] = n; });
  const s = new THREE.Group(), pon = (n, x, y, z, padre = giro) => { const m = o[n]; m.position.set(x, y, z); m.castShadow = true; padre.add(m); return m; };
  const mat = o.pistol_a.material; mat.envMapIntensity = 1.25;
  giro.add(s);
  pon('pistol_a', 0, 0, 0); pon('slide_a', 0.0302, 0.061, 0, s); const martillo = pon('hammer_a', -0.029, 0.0494, 0), gatillo = pon('trigger_a', 0.0512, 0.0358, 0);
  const carg = new THREE.Group(); giro.add(carg); carg.position.set(-0.0135, 0.0015, 0);
  const lleno = pon('magazine_loaded', 0, 0, 0, carg), vacio = pon('magazine_empty', 0, 0, 0, carg); vacio.visible = false;
  const bala = o.bullet; bala.geometry = bala.geometry.clone().center(); bala.position.set(0, 0, 0); bala.rotation.set(0, 0, -Math.PI / 2); bala.visible = false; giro.add(bala);
  return { grupo: g, armazon: o.pistol_a, piezasCorredera: [o.slide_a], corredera: { set z(v) { s.position.x = -v; }, get z() { return -s.position.x; } }, cargador: carg, lleno, vacio, bala,
    gatillo: { set v(x) { gatillo.rotation.z = -x * 0.32; } }, martillo: { set v(x) { martillo.rotation.z = x * 0.75; } }, mallaGatillo: gatillo };
}

export function crearPistola(tipo = 'polimero') {
  const c = TIPOS[tipo], r = { m4a4: m4, servicio, polimero: glock, ak74, mp5, mr133 }[tipo]();
  return apunta(tipo, { ...r, tipo, cfg: c, boca: new V(...c.boca), expulsion: new V(...c.expulsion), pozo: new V(...c.pozo).normalize() });
}
