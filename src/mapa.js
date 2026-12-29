// Ж.к. Люлин 4, Sofía: las manzanas entre ул. „Батошево“, 409-та, „Георги Апостолов“ y 401-ва, con ул. „Гене Телийски“ en medio.
// Contornos, plantas, calles, sendas, pistas, parques y árboles salen de OpenStreetMap (ver LEEME.md). 1 unidad = 1 m, x = ancho,
// z = largo. La calle real va girada 53° respecto al norte: aquí el eje z sigue ул. „Гене Телийски“.
import * as THREE from 'three';
import { piezas } from './carga.js';
import { Rejilla } from './fisica.js';
import { ARBOLES } from './lyulin.js';
import { Obra, M, az, entre, uno, rotulo, pintada } from './taller.js';
import { piezasCalle } from './calle.js';
import { bloque } from './bloques.js';
import { vestirBajos } from './bajos.js';
import { crearSuelo } from './suelo.js';
import { Hierba } from './hierba.js';
import { Bosque } from './arboles.js';
import * as I from './interiores.js';

const V = THREE.Vector3, PI = Math.PI;
export function crearMapa(escena) {
  const o = new Obra(escena), { mundo, lotes, mat } = o; escena = o.escena;
  const suelo = crearSuelo(escena, (g, c) => {
    const r = (x0, z0, x1, z1, a = 1) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x0, z0, x1 - x0, z1 - z0); };
    if (c === 'a') { r(-8.7, -48, -3, 50); r(95, -4, 123, 14); r(-107, 32, -96, 40); r(-40, -44, -18, -41); r(-25, -72, -17, -57); }
    if (c === 'p') { r(4, -51, 6, 52); r(-10, -48, -8.7, 50); r(31, -32, 34.5, 46); r(-26.4, -37, -24, 56); r(6, -51, 17.4, -33); r(19, 82, 113, 84.5); r(-122, 100, -28, 103); r(-115, -44, -40, -41.5); r(-121, 44.5, -64, 47); r(62, -26, 138, -23.5); r(145.5, -28, 149, 83); r(-139, -78, -137.6, 128); r(-130.4, -70, -129, 128); r(4, 126, 146, 127.5); r(115, 94, 132, 97); }
    if (c === 'w') { r(70, -1, 85, 10, 0.8); r(104, 18, 114, 25, 0.8); r(69, 17, 90, 28, 0.7); r(95, -4, 123, 14, 0.35); r(-41, -44, -18, -40, 0.7); r(5, 44, 14, 52, 0.7); }
  }, [[-40.5, -56, -25, -44], [-26.5, -53.5, -17.5, -44], [6.8, 44.8, 12.6, 50], [137, 87, 142.4, 93], [-128.4, 69.4, -122.8, 74.6], [16.8, -45, 27.4, -33.2]]);
  o.alSoltar = () => suelo.soltar();
  const C = piezasCalle(o, { arboles: ARBOLES }), { acera, local, rincon, cubos, libre, fila, aparca, mueble, alambre, valla, farola, cinta, cordon, paso, calle, numero, alumbra } = C;
  acera(4, 6, -33, 51.8); acera(4, 17.4, -51.2, -33); acera(-10.1, -8.7, -48, 50);
  for (const [x, z, g] of [[1.4, 14, 0.4], [-1.8, -30, 1.1], [0.6, 36, 2], [-60, 91.5, 1], [60, -55, 0.6], [-134, 20, 2], [70, 122.4, 1]]) lotes.modelo('water_manhole_cover', null, M(x, -0.056, z, g), { nieve: 0.25 }, { sombra: false });

  // --- bloques: contornos y plantas reales. Uno de los dos sistemas de panel y un tono para cada uno --------------------------
  const frentes = [], B = (d) => frentes.push(...bloque(o, d).frentes), calido = [1.02, 0.99, 0.93], frio = [0.92, 0.97, 1.02], gris = [0.97, 0.97, 0.97];
  const b423 = { num: '423', caras: 'eo', principal: 'e', parches: 0.3, tono: calido };
  B({ ...b423, x0: 19.1, x1: 31.4, z0: -31.6, z1: -13.3, portales: [1], entradas: ['А'] }); B({ ...b423, x0: 17.7, x1: 30.1, z0: -13.3, z1: 5.3, portales: [1], entradas: ['Б'] }); B({ ...b423, x0: 16.5, x1: 29.3, z0: 5.3, z1: 38.6, portales: [1, 4], entradas: ['В', 'Г'] }); B({ ...b423, x0: 17.6, x1: 28.2, z0: 38.6, z1: 44.6 });
  const b424 = { num: '424', kit: 'b', plantas: 7, caras: 'eo', principal: 'e', parches: 0.28, tono: frio };
  B({ ...b424, x0: -39, x1: -26.4, z0: -37.3, z1: -1.3, portales: [2, 8], entradas: ['Г', 'В'] }); B({ ...b424, x0: -39.8, x1: -27.3, z0: -1.3, z1: 49.3, portales: [4, 12], entradas: ['Б', 'А'] }); B({ ...b424, x0: -38.8, x1: -28.4, z0: 49.3, z1: 55.7 });
  const b422 = { num: '422', kit: 'b', caras: 'ns', principal: 's', parches: 0.24 }; B({ ...b422, x0: 18.8, x1: 25.5, z0: 71, z1: 82 }); B({ ...b422, x0: 25.5, x1: 76, z0: 70.5, z1: 83, portales: [4, 12], entradas: ['А', 'Б'] }); B({ ...b422, x0: 76, x1: 113, z0: 69.4, z1: 82, portales: [4, 9], entradas: ['В', 'Г'] });
  const b425 = { num: '425', caras: 'ns', principal: 'n', parches: 0.26, tono: gris }; B({ ...b425, x0: -122, x1: -101, z0: 106, z1: 118.5, portales: [1], entradas: ['А'] }); B({ ...b425, x0: -101, x1: -64, z0: 104.4, z1: 117.4, portales: [1, 5], entradas: ['Б', 'В'] }); B({ ...b425, x0: -64, x1: -28, z0: 103.4, z1: 116.4, portales: [1, 5], entradas: ['Г', 'Д'] });
  const b426 = { num: '426', kit: 'b', plantas: 7, caras: 'ns', principal: 'n', parches: 0.34, tono: calido }; B({ ...b426, x0: -121, x1: -100, z0: 50.5, z1: 63.3, portales: [4], entradas: ['А'] }); B({ ...b426, x0: -100, x1: -64, z0: 47.4, z1: 60.6, portales: [4, 9], entradas: ['Б', 'В'] });
  const b427 = { num: '427', caras: 'ns', principal: 's', parches: 0.24, tono: [0.95, 0.98, 0.93] }; B({ ...b427, x0: -115, x1: -76, z0: -58.6, z1: -47, portales: [1, 5], entradas: ['А', 'Б'] }); B({ ...b427, x0: -76, x1: -40, z0: -58.3, z1: -44.4, portales: [1, 4], entradas: ['В', 'Г'] });
  const b420 = { num: '420', caras: 'ns', principal: 's', parches: 0.3, tono: calido }; B({ ...b420, x0: 61.8, x1: 102, z0: -38.4, z1: -26.9, portales: [1, 5], entradas: ['А', 'Б'] }); B({ ...b420, x0: 102, x1: 137.7, z0: -38, z1: -26, portales: [1, 4], entradas: ['В', 'Г'] });
  const b421 = { num: '421', kit: 'b', caras: 'eo', principal: 'o', parches: 0.26, tono: [0.98, 0.96, 0.92] }; B({ ...b421, x0: 149, x1: 162, z0: -29, z1: 7, portales: [3, 8], entradas: ['А', 'Б'] }); B({ ...b421, x0: 148.6, x1: 161, z0: 7, z1: 43, portales: [3, 8], entradas: ['В', 'Г'] }); B({ ...b421, x0: 150.6, x1: 164, z0: 43, z1: 83, portales: [3, 9], entradas: ['Д', 'Е'] });
  const lejos = { detalle: false, parches: 0.2 };
  B({ ...lejos, kit: 'b', x0: -123, x1: -109.8, z0: -160.6, z1: -85.5, tono: gris }); B({ ...lejos, x0: -118, x1: -78, z0: -209.5, z1: -197.5, caras: 'ns', principal: 's' }); B({ ...lejos, x0: -78, x1: 12, z0: -212.6, z1: -199, caras: 'ns', principal: 's' });
  B({ ...lejos, x0: 59.8, x1: 72.8, z0: -174, z1: -62.4, tono: frio, detalle: true }); B({ ...lejos, kit: 'b', x0: 143.4, x1: 156, z0: -107, z1: -67.3, detalle: true }); B({ ...lejos, kit: 'b', x0: 143.6, x1: 156.4, z0: -216, z1: -107, tono: calido });
  for (const z of [-185, -94, 1, 94]) B({ ...lejos, kit: 'b', x0: -204, x1: -151, z0: z, z1: z + 14.5, plantas: 14, caras: 'nse', tono: z % 2 ? calido : frio }); // 430–433
  B({ ...lejos, x0: 215.5, x1: 228, z0: -140, z1: -17 });
  for (const [cx, cz] of [[56.3, 139], [75.4, 139], [96, 139]]) B({ ...lejos, kit: 'b', cx, cz, w: 19, d: 16, giro: -0.63, plantas: 3, caras: 'nseo', tono: [1.05, 1, 0.9] }); B({ ...lejos, kit: 'b', x0: 9, x1: 27.4, z0: 128.8, z1: 145, plantas: 3, caras: 'nseo' }); // 444–447
  B({ ...lejos, x0: 46, x1: 107, z0: 169, z1: 183, plantas: 9, caras: 'ns' }); B({ ...lejos, x0: 26, x1: 46, z0: 160, z1: 184, plantas: 9, caras: 'nseo', tono: frio });
  B({ ...lejos, kit: 'b', x0: -14, x1: 4, z0: -144, z1: -112, giro: 0, plantas: 1, caras: 'seo' }); B({ ...lejos, kit: 'b', x0: 4, x1: 30, z0: -146, z1: -110, plantas: 2, caras: 'seo', tono: [1.2, 1.05, 0.8] }); // la escuela infantil

  // --- locales de una planta: muros reales con persianas, letreros y nieve en la cubierta ------------------------------------------
  local({ x0: 17.4, x1: 32.5, z0: -51.2, z1: -44.6, pers: [['o', -47.8], ['n', 21, 1], ['n', 26.5]], letras: [['o', -47.8, 'АПТЕКА', '#e4e6df', '#2c7a4b', 3.4], ['n', 23.8, 'МЕХАНА', '#6d2f22', '#ecd9ac']] });
  local({ x0: 27, x1: 46.6, z0: -49.7, z1: -33.7, m: mat.yesoV, pers: [['n', 36], ['n', 42, 1], ['e', -39], ['s', 40]], letras: [['n', 39, 'АВТОЧАСТИ', '#28333d', '#e2dccb', 5], ['e', -39, 'ВУЛКАНИЗАЦИЯ', '#28333d', '#d8b22f', 5]] });
  local({ x0: 113.4, x1: 132, z0: 69.4, z1: 94, m: mat.yesoO, pers: [['n', 119], ['n', 126, 1], ['e', 76], ['e', 88], ['s', 124]], letras: [['e', 81, 'ПЛОД И ЗЕЛЕНЧУК', '#2f5f3a', '#eee6cc', 5.4], ['n', 122, 'ЖЕЛЕЗАРИЯ', '#3b3f45', '#e5dfcf']] });
  local({ x0: 142, x1: 162, z0: -50, z1: -29.3, m: mat.yesoO, pers: [['o', -46, 1], ['o', -35], ['n', 147], ['n', 154]], letras: [['o', -40, 'ПЕРАЛНЯ', '#2c5d85', '#eef0ea', 4], ['n', 150, 'СУПЕРМАРКЕТ', '#a5322a', '#f2eedf', 6]] });
  local({ x0: -25, x1: -8.6, z0: 100.4, z1: 124.6, m: mat.yeso, pers: [['e', 104], ['e', 119, 1], ['n', -20], ['n', -13]], letras: [['e', 111, 'МЕБЕЛИ', '#5d3b26', '#ecdcb8', 5], ['n', -16.5, 'ФРИЗЬОР', '#7a2f4a', '#f0e4df', 3.4]] });
  local({ x0: -119, x1: -96, z0: 15.4, z1: 31.8, h: 3.8, m: mat.ladrillo, pers: [['s', -113], ['s', -108, 1], ['e', 20], ['n', -101]], letras: [['s', -102, 'КОТЕЛНО', '#4a4f52', '#ddd8c8', 3.6]] });
  local({ x0: 116, x1: 149, z0: 127.5, z1: 135.6, m: mat.yesoV, pers: [['n', 120], ['n', 128, 1], ['n', 138]], letras: [['n', 124, 'ЗАЛОЖНА КЪЩА', '#262b33', '#e2b53c', 5.4], ['n', 143, 'КЪЩА ЗА БАНИЦИ', '#a34a22', '#f2e6c4', 5]] });
  local({ x0: -128, x1: -18, z0: 163, z1: 200, h: 8, m: mat.placas }); local({ x0: -230, x1: -157, z0: 150, z1: 190, h: 8, m: mat.placas });
  for (const [x, z, g] of [[17.2, -45.4, -PI / 2], [46.8, -36, PI / 2], [46.8, -44, PI / 2], [132.2, 84, PI / 2], [141.8, -43, -PI / 2], [-8.4, 115, PI / 2]]) lotes.modelo('aire_c', null, M(x + Math.sin(g) * 0.06, 1.7, z + Math.cos(g) * 0.06, g), {}, { lejos: 50 });

  // --- construcciones con interior --------------------------------------------------------------------------------------------------
  I.tienda(o, 17.4, 26.9, -44.5, -33.7); I.garaje(o, -36.2, -50, 0, 1); I.garaje(o, -29.1, -50, 0, 0); I.subestacion(o, -21.8, -48.6, 0);
  I.quiosco(o, 9.6, 47.4, -PI / 2, 'ЦИГАРИ · КАФЕ'); I.quiosco(o, 139.6, 90, PI, 'ВЕСТНИЦИ · ВОДА'); I.quiosco(o, -125.6, 72, -PI / 2, 'БАНИЦИ · АЙРЯН');
  I.autobus(o, 0.2, -9, 0.9); I.laz(o, -46, 95, PI / 2);
  const peligro = C.peligro();
  o.cartel(peligro, -22.4, 1.7, -44.88, 0.45, 0.45, 0); o.cartel(rotulo('ТРАФОПОСТ', '#d9d2bc', '#2a2d2c', 768, 128), -23.4, 3.1, -44.88, 2.4, 0.4, 0); o.cartel(rotulo('ГАРАЖИ', '#3b4a45', '#d7d2be', 512, 128), -36.2, 3.55, -44.6, 1.7, 0.4, 0);

  // --- contenedores de 1100 litros y basura -----------------------------------------------------------------------------------------------
  cubos(-5.9, -32, PI / 2, ['a', 'z', 'v', 'g']); cubos(35.4, 24, -PI / 2, ['g', 'g']); cubos(-128.6, 44, PI / 2, ['g', 'v', 'a']); cubos(60, 58.8, PI, ['g', 'g', 'v']); cubos(-88, 88, 0, ['g', 'a', 'z']); cubos(108, -51, 0, ['g', 'g', 'v']); cubos(-60, -78, 0, ['g', 'g']); cubos(110, 118, 0, ['v', 'g', 'a']);
  for (const [x, z] of [[-4.9, -28.6], [-7.7, -29.4], [35.6, 21.7], [-128, 41], [63.5, 59.2], [-84.6, 88.4], [111.6, -51.4], [106, 118.6], [15.6, -34.6], [-24, 21]]) { lotes.modelo('bolsas', null, M(x, o.piso(x, z), z, az() * 6), { nieve: 0.8 }, { lejos: 70 }); rincon(x, o.piso(x, z) + 0.35, z, 'Bolsas de basura', 'basura'); }
  for (const [x, z] of [[16.6, -41.3], [33.9, 14.4], [-24, 12.6], [7.6, 43.6], [87, 17], [-43, 88], [147, 14], [147, 50], [-90, 103], [70, 69]]) { const y = o.piso(x, z); o.atrezo('cubo', null, x, z, az() * 6, { y, fis: 'metal' }); rincon(x, y + 0.8, z, 'Cubo de basura', 'basura'); }

  // --- coches ---------------------------------------------------------------------------------------------------------------------------------
  for (let z = -24.5; z < 49; z += 2.8) if (az() < 0.68) aparca(-6.4 + entre(-0.2, 0.2), z, PI / 2);
  fila(40.4, -14, 40.4, 46, 0.6); fila(8, 56.6, 96, 56, 0.45); fila(8, -58, 60, -58, 0.5); fila(76, -58, 140, -58.4, 0.55); fila(8, -52.4, 140, -53, 0.3); fila(-6, 88.9, -40, 89.8, 0.5); fila(-60, 90.2, -124, 91.8, 0.5); fila(-62, 95.8, -126, 97, 0.4); fila(-131.6, -62, -131.6, 30, 0.45); fila(-131.6, 54, -131.6, 88, 0.5); fila(-136.6, -60, -136.6, 120, 0.35);
  fila(-52, -76, -128, -75.4, 0.45); fila(8, 125.2, 34, 125.2, 0.5); fila(44, 125.4, 112, 125.8, 0.55); fila(8, 119.6, 140, 120.4, 0.3); fila(-78, 38.6, -94, 38.9, 0.7, 5); fila(2.9, 60, 2.9, 88, 0.5); fila(2.9, 2, 2.9, 40, 0.35); fila(2.9, 97, 2.9, 116, 0.5);
  o.coche('camion', 92, 53.2, 1.62, { nieve: 1 }); o.coche('zuk', -31.4, 100.6, 0.1); o.coche('samara', 1.6, -21.5, 0.5); o.coche('izh', -47.5, -41.5, 1.3); o.coche('camion', 145.2, 60, 0.02, { nieve: 1 });
  for (const [id, x, z, g, m, lado] of [['camion', 92, 53.2, 1.62, 'wooden_crate_01', 0.3], ['zuk', -31.4, 100.6, 0.1, 'cardboard_box_01', -0.2], ['camion', 145.2, 60, 0.02, 'cardboard_box_01', 0.3]]) { const [a, b] = o.local(x, z, g, lado, -piezas(id).medidas.z / 2 - 0.55); o.bote(m, null, a, b, g + 0.3, id === 'zuk' ? 'Carga de la furgoneta' : 'Carga del camión', 'furgon'); }

  // --- parques, pistas y mobiliario -----------------------------------------------------------------------------------------------------------
  mueble('tobogan', 73.5, 3.6, 0.3); mueble('carrusel', 80.8, 7.2, 0.4); lotes.modelo('columpios', null, M(78, -0.02, 1.8, 1.2), {}); { const [a, b] = o.local(78, 1.8, 1.2, 0, 0); mundo.caja(a, b, 0, 0.8, 0.3, 0.3, { mat: 'metal', marca: false }); }
  mueble('tobogan', 107, 21.4, -1.1); lotes.modelo('columpios', null, M(-85, -0.02, 6, 0.4), {}); mueble('carrusel', -78, 9, 0.2);
  for (const [x, g] of [[96.3, PI / 2], [121.7, -PI / 2]]) { lotes.modelo('canasta', null, M(x + (g > 0 ? 0.6 : -0.6), 0, 5, g), {}); mundo.caja(x, 5, 0, 3.6, 0.2, 0.2, { mat: 'metal', marca: false }); }
  valla(94.4, -4.6, 123.6, -4.6); valla(123.6, -4.6, 123.6, 14.4); valla(123.6, 14.4, 110, 14.4); valla(107.5, 14.4, 94.4, 14.4); valla(94.4, 14.4, 94.4, 7); valla(94.4, 4, 94.4, -4.6); valla(69.6, -1.4, 85.4, -1.4, 1.2); valla(85.4, -1.4, 85.4, 6, 1.2); valla(69.6, -1.4, 69.6, 3, 1.2);
  for (const x of [74.5, 84.5]) o.caja(mat.acero, 79.5 + (x < 79 ? -5 : 5), 1.25, 22.5, 0.08, 2.5, 0.08); { const p = new THREE.PlaneGeometry(10, 0.9), uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 31, uv.getY(i) * 2.8); o.pon(alambre, p.applyMatrix4(M(79.5, 2, 22.5))); } mundo.caja(79.5, 22.5, 1.55, 2.45, 5, 0.04, { bala: false });
  mueble('parada', -49, 100.8, PI, { solido: false }); o.solidos(-49, 100.8, PI, [[-2.3, 2.3, 0, 2.3, -0.9, -0.7, 'metal'], [-2.4, 2.5, 2.3, 2.5, -1, 1, 'metal']]); mueble('parada_vieja', 14, -59.8, 0, { solido: false }); o.solidos(14, -59.8, 0, [[-1.7, 1.7, 0, 2.5, -0.8, -0.65, 'metal'], [-1.7, -1.6, 0, 2.5, -0.8, 0.7, 'metal'], [1.6, 1.7, 0, 2.5, -0.8, 0.7, 'metal']]);
  for (const [x, z, g] of [[-23.4, -26, -PI / 2], [-23.4, 15.6, -PI / 2], [-23.4, 41.6, -PI / 2], [-49.6, 14, -PI / 2], [-49.4, -20, -PI / 2], [35, 16.4, -PI / 2], [7, 29, -PI / 2], [12.6, -35.2, PI], [72, 12, 0], [82, 12, 0], [92.6, 8, PI / 2], [102, 26.4, PI], [134, 0, PI / 2], [134, 32, PI / 2], [60, 84.6, 0], [-60, -24.8, 0], [-80, -4, 0], [-94, 12.4, 0], [50, 99, 0], [84, 99, 0]]) o.atrezo(az() < 0.6 ? 'banco' : 'painted_wooden_bench', null, x, z, g, { y: o.piso(x, z), fis: 'madera' });
  for (const [x, z, g] of [[16.1, 25.6, -PI / 2], [-26, -15.2, PI / 2], [-26.9, 30.2, PI / 2], [30.6, 3, PI / 2], [64, 69.6, PI], [-94, 46.6, PI], [90, -25.6, 0], [148.2, 24, -PI / 2]]) { o.atrezo('utility_box_02', null, x, z, g, { fis: 'metal' }); rincon(x, 0.9, z, 'Armario eléctrico', 'electrico'); }
  for (const [x, z] of [[8, 33], [-30, -40], [34.6, -9.4], [18.9, -52.6], [118, 96], [-100, 41], [143, -52], [-90, 32]]) { o.atrezo('palet', null, x, z, az() * 6, { y: o.piso(x, z), fis: 'madera' }); o.atrezo('cardboard_box_01', null, x + 0.1, z - 0.1, az() * 6, { y: o.piso(x, z) + 0.14, fis: 'madera', e: 1.15 }); rincon(x + 0.1, o.piso(x, z) + 0.4, z - 0.1, 'Caja del palé', 'trastero'); }
  for (const [x, z] of [[-42.5, -42.4], [48.5, -40], [135, 72], [-93.5, 28], [100, 60], [-15, 98]]) { lotes.modelo('escombro', null, M(x, 0, z, az() * 6), { nieve: 0.7 }); mundo.caja(x, z, 0, 0.2, 1, 0.9); }
  for (const [x, z] of [[-41, -40], [-125, -45], [128, 97]]) o.atrezo('barrel_03', null, x, z, 1, { fis: 'metal' });

  // --- farolas -----------------------------------------------------------------------------------------------------------------------------------
  for (const z of [40, 16, -6, -29, 66, 104]) farola(5.6, z, PI / 2); for (const z of [26, 3.2, -19, -45, 78, 116]) farola(-9.4, z, -PI / 2); for (const z of [34, -4, -34]) farola(-50.2, z, PI / 2); for (const z of [32, 2]) farola(36.4, z, -PI / 2);
  for (let x = 30; x < 142; x += 25) { farola(x, -51.4, PI); farola(x, 118.6, PI); farola(x, 58.6, 0); } for (let x = -122; x < -20; x += 25) { farola(x, 99, 0); farola(x, -68.6, 0); } for (let z = -56; z < 122; z += 26) farola(-129.6, z, -PI / 2); for (const z of [-10, 16, 44, 72]) farola(138.4, z, PI / 2);

  // --- cordón de la zona: barreras sueltas y cinta -------------------------------------------------------------------------------------------------
  C.haceKpp();
  cordon(-140, -79, -140, 48.6); cordon(-140, 53.4, -140, 128.5); cordon(-140, 128.5, -4.5, 128.5); cordon(4.5, 128.5, 9, 128.5); cordon(27, 128.5, 44, 128.5); cordon(44, 128.5, 116, 128); cordon(146, 127.6, 146, 83); cordon(146, 83, 151, 83); cordon(146, -50, 146, -51.4); cordon(146, -59.6, 146, -63); cordon(146, -63, -3, -63); cordon(-3, -63, -17, -75.5); cordon(-17, -75.5, -46, -79); cordon(-46, -79, -130, -79);
  mundo.caja(-138.5, -79, 0, 14, 1.6, 0.35, { bala: false }); mundo.caja(148.3, -29.2, 0, 14, 0.8, 0.3, { bala: false });
  paso(0, 128.5, 0, 4.5); paso(-133.5, -79, PI, 3.5); paso(-140, 51, -PI / 2, 2.4); paso(146, -55.5, PI / 2, 4.1);
  for (const [x, z, g] of [[-2.4, 135, 1.3], [2.8, 136, 1.8], [-131, -85, 0.6], [152, -54, 0.3], [153, -57.6, -0.2]]) lotes.modelo(uno(['nexia', 'vaz2107', 'samara']), null, M(x, 0, z, g), {});
  for (const [t, x, z, g] of [['', -1.2, 19.6, 0.1], ['_02', 0.8, 19.9, -0.06], ['', 3.1, 43, 0.25], ['_02', 1.2, 43.4, 0.05], ['_02', -2.6, -39.6, 0.2], ['', -0.8, -39.9, -0.1], ['', 7.4, 21.4, 1.5], ['_02', 11.4, -17, 1.6], ['', -14.8, 7, 1.4], ['_02', -20.6, 33.5, 0.3], ['', 35.4, -3, 1.5], ['_02', -46.6, -9, 0.4], ['', -48, 27, 1.2], ['', -72, 71, 0.4], ['_02', 58, 20, 1.2], ['', 88, 34, 0.1], ['_02', 128, 40, 0.9], ['', -100, -12, 0.7], ['_02', -84, 80, 0.2], ['', -133, -20, 0.1], ['_02', -135, -19.6, -0.1], ['', 60, -55.4, 1.4], ['_02', 61, -53.4, 1.6], ['', 60, 92, 0.3], ['', -66, 92.4, 1.5], ['_02', 100, 122, 1.6]])
    o.atrezo('concrete_road_barrier' + t, null, x, z, g, { y: o.piso(x, z) });

  // --- letreros ----------------------------------------------------------------------------------------------------------------------------------------
  const cG = calle('ул. „Гене Телийски“', 'Gene Teliyski Str.'), cA = calle('ул. „Георги Апостолов“', 'Georgi Apostolov Str.'), c407 = calle('ул. „407-ма“', '407 Str.'), cB = calle('ул. „Батошево“', 'Batoshevo Str.'), c401 = calle('ул. „401-ва“', '401 Str.'), c409 = calle('ул. „409-та“', '409 Str.');
  for (const [x, z, a, b] of [[6.6, -50.4, cG, cA], [6.6, 51.3, cG, c407], [-6.4, 87.2, cG, cB], [6.6, 118.4, cG, c401], [-128.6, 88, cB, cB], [-128.6, -67.6, cB, c409]]) {
    o.caja(mat.acero, x, 1.5, z, 0.07, 3, 0.07); mundo.caja(x, z, 0, 3, 0.06, 0.06, { mat: 'metal', marca: false }); for (const s of [0, PI]) { o.cartel(a, x - (s ? 0.02 : -0.02), 2.8, z + 0.65, 1.2, 0.31, PI / 2 + s); o.cartel(b, x + 0.65, 2.45, z + (s ? -0.02 : 0.02), 1.2, 0.31, s); } }
  for (const [t, x, z, g] of [['423', 25.2, -31.68, PI], ['423', 22.9, 44.68, 0], ['424', -32.7, -37.38, PI], ['424', -33.6, 55.78, 0], ['422', 18.72, 76.6, -PI / 2], ['425', -27.92, 110, PI / 2], ['426', -63.92, 54, PI / 2], ['420', 61.72, -32.6, -PI / 2], ['427', -115.08, -52.8, -PI / 2]]) o.cartel(numero(t), x, 16.6, z, 6, 3, g);
  for (const [t, c, x, y, z, w, g] of [['НЯМА ИЗХОД', '#a8322a', 24, 2.2, 44.69, 4.4, 0], ['ЛЮЛИН 4', '#2f4f86', -32, 2.3, -37.39, 5, PI], ['тук още живеят хора', '#d8d5c8', -32.5, 2.4, 55.79, 5.4, 0], ['НЕ ВЛИЗАЙ', '#a8322a', 17.28, 1.4, -45.6, 1.5, -PI / 2], ['ЛЕВСКИ', '#2b4d8f', 113.3, 1.6, 90, 3.4, -PI / 2], ['БЕЗ СВЕТ ОТ НОЕМВРИ', '#20242a', -95.86, 1.8, 26.4, 4.4, PI / 2]]) o.cartel(pintada(t, c), x, y, z, w, w / 4, g);
  const aviso = C.aviso();
  for (const [x, z, g] of [[17.27, -44.6, -1], [46.72, -41, 1], [-8.52, 108, 1], [113.32, 75, -1], [141.92, -38, -1]]) o.cartel(aviso, x, 1.75, z, 0.5, 0.7, (g * PI) / 2);

  // --- botín al aire libre --------------------------------------------------------------------------------------------------------------------------------
  // cada cosa donde la habría dejado alguien: lo militar en los controles y las barricadas, las medicinas en la farmacia, las herramientas en el taller…
  for (const [id, f, x, z, g, n, t, fis] of [
    ['wooden_military_crate', null, -3.6, 124.6, 0.2, 'Caja del control', 'militar'], ['ammo_box', null, -2.7, 125.6, 0.5, 'Munición del control', 'militar', 'metal'], ['medical_box', null, 3.3, 125, -0.3, 'Maletín del control', 'medico'], ['old_military_crate', '_a$', -131.4, -75.4, 0.3, 'Caja del control', 'militar', 'metal'], ['ammo_box', null, 142.6, -53, 1.2, 'Munición del control', 'militar', 'metal'], ['petate', null, 143.2, -58.2, 1.4, 'Petate del control', 'petate'], ['ammo_box', null, -137.4, 53.6, 0.4, 'Munición del control', 'militar', 'metal'],
    ['ammo_box', null, -0.2, 18.5, 0.4, 'Lata de la barricada', 'militar', 'metal'], ['old_military_crate', '_a$', -1.6, -38.4, 0.3, 'Caja de la barricada', 'militar', 'metal'], ['ammo_box', null, 62.2, -59.8, 1, 'Lata de la barricada', 'militar', 'metal'], ['wooden_military_crate', null, -70.5, 72.6, 0.7, 'Caja de la barricada', 'militar'], ['petate', null, 87.4, 35.2, 0.6, 'Petate de la barricada', 'petate'],
    ['medical_box', null, 16.7, -46.6, -1.5, 'Maletín de la farmacia', 'medico'], ['cardboard_box_01', null, 16.6, -49.6, 0.3, 'Pedido de la farmacia', 'medico'],
    ['herramientas', null, 47.5, -37.2, 1.4, 'Caja del taller', 'garaje', 'metal'], ['wooden_crate_01', null, 39.2, -50.6, 0.1, 'Caja de recambios', 'garaje'], ['wooden_crate_01', null, 122.6, 68.4, 0.1, 'Caja de la ferretería', 'garaje'], ['caja_metal', null, -105.4, 32.6, 0.2, 'Caja del calderero', 'garaje', 'metal'],
    ['cardboard_box_01', null, 143.6, -50.9, 0.2, 'Reparto del supermercado', 'tienda'], ['wooden_crate_01', null, 133.1, 82.8, 1.4, 'Cajón de la frutería', 'tienda'], ['cardboard_box_01', null, 139.6, 126.5, 0.3, 'Reparto de la panadería', 'tienda'], ['mesilla', null, -7.9, 108, 1.5, 'Mesilla de la mueblería', 'mueble'],
    ['vintage_suitcase', '_02_', -46, 101.4, 0.2, 'Maleta de la parada', 'maleta'], ['vintage_suitcase', '_01_', 15.2, -59.7, 0.1, 'Maleta de la parada', 'maleta'], ['petate', null, 75.6, 11.4, 0.5, 'Petate junto al banco', 'petate']]) o.bote(id, f, x, z, g, n, t, { fis });

  // --- árboles: uno por cada árbol del mapa real -----------------------------------------------------------------------------------------------------------
  const bosque = new Bosque(escena);
  for (const [x, z] of ARBOLES) { if (suelo.lee(x, z)[0] > 0.3 || !libre(x, z, 0.8) || o.botes.some((b) => Math.hypot(b.pos.x - x, b.pos.z - z) < 1.6)) continue; bosque.pon(x, z); if (x > -142 && x < 148 && z > -82 && z < 131) mundo.caja(x, z, 0, 3.2, 0.17, 0.17, { mat: 'madera', marca: false }); }
  bosque.hacer();
  for (const [x0, z0, x1, z1, n] of [[4.3, -32, 4.3, 51, 26], [-8.8, -48, -8.8, 50, 24], [36.2, -16, 36.2, 50, 22], [8, -51.6, 140, -52, 30], [8, 58, 98, 57.6, 24], [-6, 87.6, -128, 90, 32], [-6, 95.4, -128, 98, 30], [-130, -66, -130, 124, 40], [-138, -66, -138, 124, 34], [8, 118.8, 140, 119.2, 30], [-46, -69.4, -128, -69, 24]]) C.montones(x0, z0, x1, z1, n);

  // --- los bajos de los bloques: lo último, para que se aparten de lo que ya hay
  const bajos = vestirBajos(o, frentes, { libre: (x, z, r) => libre(x, z, r), calzada: (x, z) => suelo.lee(x, z)[0] > 0.3 });


  // --- volcar todo ----------------------------------------------------------------------------------------------------------------------------------------------
  o.volcar([mat.acera, cinta, mat.sueloIn, mat.hormigonIn, o.bajos.hielo, o.bajos.hojas, o.bajos.portero]); o.anochece(suelo.reflejos(mundo.cajas, o.lotes.cajas)); const hierba = new Hierba(escena, suelo, mundo); o.alSoltar = () => { suelo.soltar(); hierba.soltar(); };
  const donde = (nombre, x, z, r = 2.8) => ({ nombre, pos: new V(x, 0, z), r });
  return {
    mundo, lee: suelo.lee, bajos, azoteas: o.azoteas || [], portales: frentes.flatMap((f) => f.entradas.filter((e) => !e.cerrada).map((e) => { const p = new V(e.xd, 0, e.z1).applyMatrix4(f.base); const q = new V(e.xF - 0.6, 0, e.zm).applyMatrix4(f.base); return { x: p.x, z: p.z, giro: f.giro, umbral: e.umbral, pie: [q.x, q.z], ruta: e.ruta, plantas: e.plantas, pisos: e.pisos, puestos: e.puestos, techo: e.techo }; })), botes: [...o.botes, ...o.dentro], lamparas: o.lamparas, luces: o.luces, farolas: o.farolas || [], techados: [...o.techados, ...o.techosPortal], rejilla: new Rejilla(mundo, -138, 148, -77, 127),
    tick(cam, dt = 0, v = null, alto = 1080) { lotes.tick(cam, alto, v); hierba.tick(cam); bosque.tick(cam, v, dt, lotes); alumbra(cam.position, dt); },
    /** Antes y después de pintar lo que se ve por la óptica. */
    tubo(si, cam, alto) { if (si) lotes.mirar(cam, alto); else lotes.modo(0); bosque.tubo(si); },
    /** Justo antes de pintar las sombras: se enseña lo que las da, aunque no se vea. */
    sombras(luz) { lotes.sombras(luz); }, lotes, desmontar: () => o.desmontar(),
    entradas: { sur: { x: 1.2, z: 123, giro: 0 }, norte: { x: -133.4, z: -71, giro: PI }, este: { x: 139, z: -55.4, giro: PI / 2 } }, // giro 0 = mirando a −z
    salidas: { sur: donde('Control de la 401', 0, 127.6), norte: donde('Control de Batoshevo', -133.5, -77.8), este: donde('Control de Georgi Apostolov', 144.9, -55.5), garajes: donde('Garajes', -32.8, -41.6, 2.4), senda: donde('Senda del bloque 432', -138.8, 51, 2.4) },
    puestos: [[-46, -20], [-46, 30], [-31, -41], [-20, 10], [-16, -20], [21, -41], [10, -22], [11, 30], [35, 0], [35, 40], [0, 14], [-7, 53], [2, -50], [60, 8], [88, 20], [110, 4], [130, 30], [100, 62], [60, 95], [100, 100], [30, 110], [-60, 80], [-100, 82], [-110, 40], [-80, 10], [-110, -30], [-70, -38], [-90, -70], [100, -48], [40, -56], [-60, 98]],
  };
}
