// Barrios generados: toma una traza (traza.js) y la levanta con las mismas piezas que el Lyulin real. Va por trozos, cediendo el paso a la página,
// para poder hacerlo mientras estás en la tienda. La misma semilla y la misma ronda dan siempre el mismo barrio.
import * as THREE from 'three';
import { piezas } from './carga.js';
import { Rejilla } from './fisica.js';
import { Obra, M, az, azar, entre, uno, rotulo, pintada, siembra } from './taller.js';
import { piezasCalle } from './calle.js';
import { bloque, cuenta } from './bloques.js';
import { vestirBajos, pinturas } from './bajos.js';
import { callejones } from './callejones.js';
import { taller as portales, reparte as repartePortales } from './portal.js';
import { reparte as reparteCoches } from './maleteros.js';
import { crearSuelo } from './suelo.js';
import { Hierba } from './hierba.js';
import { Bosque } from './arboles.js';
import { traza, LEJOS } from './traza.js';
import { borde, pinturas as pintaBorde } from './borde.js';
import { parcelas, pinturas as pintaParcelas } from './parcelas.js';
import { HORA } from './noche.js';
import * as I from './interiores.js';
import { consultorio, mehana } from './consultorio.js';
import { barrizales, pintaBarro, detalles, colgados, tapiado } from './detalles.js';

const V = THREE.Vector3, PI = Math.PI;
/** Deja respirar a la página si ya llevamos un rato. Con un canal y no con setTimeout, que en segundo plano se frena. */
const cede = (() => { const c = new MessageChannel(), l = []; let t = 0; c.port1.onmessage = () => { t = performance.now(); l.shift()(); }; return () => (performance.now() - t < 14 ? null : new Promise((r) => { l.push(r); c.port2.postMessage(0); })); })();

/** Hace un barrio y comprueba que se puede jugar; si algo no cuadra, prueba con otra semilla. */
/** `noche` cambia la luz y el viento que tocaban (los barrios con apagón o ventisca del plano). */
export async function crearBarrio(escena, semilla, ronda = 1, avance = () => {}, noche = null) {
  for (let k = 0; k < 8; k++) {
    const T = traza(semilla + k * 1009, ronda); if (!T) continue; Object.assign(T.noche, noche); const m = await levanta(escena, T, avance), falla = revisa(m); if (!falla) return m;
    console.warn(`Barrio ${T.semilla} descartado: ${falla}`); m.desmontar();
  } throw new Error('no ha salido ningún barrio con esta semilla');
}

const TIN_CARGA = { medico: [['medical_box', null], ['cardboard_box_01', null]], tienda: [['cardboard_box_01', null], ['wooden_crate_01', null]], garaje: [['wooden_crate_01', null], ['herramientas', null], ['caja_metal', null]], petate: [['petate', null]], mueble: [['mesilla', null]], trastero: [['cardboard_box_01', null]], maleta: [['vintage_suitcase', '_02_'], ['vintage_suitcase', '_01_']], militar: [['ammo_box', null], ['old_military_crate', '_a$'], ['wooden_military_crate', null]] };
const PINTADAS = [['НЯМА ИЗХОД', '#a8322a'], ['ЛЮЛИН', '#2f4f86'], ['тук още живеят хора', '#d8d5c8'], ['НЕ ВЛИЗАЙ', '#a8322a'], ['БЕЗ СВЕТ ОТ НОЕМВРИ', '#20242a'], ['ВЪРНЕТЕ СЕ', '#d8d5c8'], ['ТИХО', '#20242a'], ['ВОДА НЯМА', '#2b4d8f']];
const QUIOSCOS = ['ЦИГАРИ · КАФЕ', 'ВЕСТНИЦИ · ВОДА', 'БАНИЦИ · АЙРЯН', 'СЕМКИ · БОЗА', 'ТОТО · ЛОТАРИЯ'];

async function levanta(escenaMadre, T, avance) {
  const o = new Obra(escenaMadre), { mundo, lotes, mat } = o, escena = o.escena, { X0, X1, Z0, Z1, entrada: E, salida: S } = T; pinturas(o); pintaBorde(o); pintaParcelas(o); portales(o).n = 0; // lo común a todos los mapas, antes de sembrar
  siembra(T.semilla * 31 + 17); repartePortales(1 + (T.semilla % 99991)); reparteCoches(1 + (T.semilla % 88883)); cuenta(T.semilla % 4); o.firma(); Object.assign(HORA, { encendidas: T.noche.encendidas, farolas: T.noche.farolas }); // cuánta luz hay esta noche
  try {
    const paso1 = async (k) => { avance(k); await cede(); };
    // vados: por dónde entran los coches a un aparcamiento, a una explanada o a un patio
    for (const m of T.manzanas) {
      const lado = m.lados.e === 'calle' && (m.lados.o !== 'calle' || az() < 0.5) ? 'e' : 'o', borde = lado === 'e' ? m.x1 : m.x0, s = lado === 'e' ? -1 : 1, L = m.aparcamiento || m.explanada;
      if (L) { const z = (L[1] + L[3]) / 2, x = lado === 'e' ? L[2] : L[0]; m.vado = { lado, a: z - 2.6, b: z + 2.6 }; T.asfalto.push([Math.min(borde, x) - 1, z - 2.6, Math.max(borde, x) + 1, z + 2.6]); }
      else if (m.tipo === 'viviendas') { const p = T.patios.find((q) => q.x0 >= m.x0 && q.x1 <= m.x1 && q.z0 >= m.z0 && q.z1 <= m.z1); if (!p || p.z1 - p.z0 < 13 || Math.abs((lado === 'e' ? p.x1 : p.x0) - (lado === 'e' ? m.u.x1 : m.u.x0)) > 1 || m.forma === 'torres' || az() < 0.25) continue;
        const z = entre(p.z0 + 5.5, p.z1 - 5.5), l = entre(13, 19), xb = lado === 'e' ? m.u.x1 : m.u.x0; m.plaza = { x0: Math.min(xb, xb + s * l), x1: Math.max(xb, xb + s * l), z0: z - 5.4, z1: z + 5.4 }; m.vado = { lado, a: z - 2.2, b: z + 2.2 }; T.asfalto.push([m.plaza.x0, z - 5.2, m.plaza.x1, z + 5.2, 0.9], [Math.min(borde, xb) - 1, z - 2.2, Math.max(borde, xb) + 1, z + 2.2]); }
    }
    const barro = barrizales(T), azT = azar(1 + (T.semilla % 65537)); const suelo = crearSuelo(escena, (g, c) => {
      const r = (x0, z0, x1, z1, a = 1) => { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x0, z0, x1 - x0, z1 - z0); };
      if (c === 'a') for (const q of T.asfalto) r(...q); if (c === 'p') for (const q of T.losas) r(...q); if (c === 'w') for (const q of T.tierra) r(...q);
      if (c === 'p') { for (const k of T.calles) if (!k.pasaje) for (const s of [-1, 1]) { const a = s > 0 ? k.w / 2 - 0.2 : -k.w / 2 - 2.1, l = k.eje === 'z' ? LEJOS : 0; if (k.eje === 'z') r(k.x + a, k.a - l, k.x + a + 2.3, k.b + l); else r(k.punta === 'o' ? k.a - LEJOS : k.a, k.z + a, k.punta === 'e' ? k.b + LEJOS : k.b, k.z + a + 2.3); } for (const m of T.manzanas) if (m.pista) r(...m.pista, 0.85); }
      if (c === 'w') { pintaBarro(g, barro); for (const q of T.asfalto) for (let i = 0; i < 5; i++) { const x = entre(q[0], q[2]); r(x, q[1], x + entre(0.5, 1.2), q[3], entre(0.3, 0.7)); } for (const q of T.patios) if (q.x1 - q.x0 > 8) { const w = (q.x1 - q.x0) / 3, d = (q.z1 - q.z0) / 3; r(q.x0 + w, q.z0 + d, q.x1 - w, q.z1 - d, 0.6); } for (const m of T.manzanas) if (m.juegos) r(m.juegos[0] - 7, m.juegos[1] - 4, m.juegos[0] + 7, m.juegos[1] + 4, 0.8); }
    }, T.llanos, T.vias, T.zanjas); o.alSoltar = () => suelo.soltar(); await paso1(0.12);
    const C = piezasCalle(o, { semilla: 1 + (T.semilla % 7777) }), { acera, local, rincon, cubos, libre, fila, mueble, valla, farola, cordon, paso, calle, numero, montones } = C, calzada = (x, z) => suelo.lee(x, z)[0] > 0.3;

    // --- aceras con bordillo, abiertas en los vados
    for (const m of T.manzanas) { const { n, s, o: w, e } = m.lados, A = 2, tira = (x0, x1, z0, z1) => { if (x1 - x0 > 0.3 && z1 - z0 > 0.3) acera(x0, x1, z0, z1); };
      if (n === 'calle') tira(m.x0, m.x1, m.z0, m.z0 + A); if (s === 'calle') tira(m.x0, m.x1, m.z1 - A, m.z1);
      for (const [q, x0, x1] of [[w, m.x0, m.x0 + A, 'o'], [e, m.x1 - A, m.x1, 'e']].map(([a, b, c, d]) => [[a, d], b, c])) { if (q[0] !== 'calle') continue; const a = m.z0 + (n === 'calle' ? A : 0), b = m.z1 - (s === 'calle' ? A : 0); if (m.vado?.lado === q[1]) { tira(x0, x1, a, m.vado.a); tira(x0, x1, m.vado.b, b); } else tira(x0, x1, a, b); } }

    // --- edificios
    const frentes = []; let k = 0; for (const c of T.casas) { frentes.push(...bloque(o, c).frentes); await paso1(0.15 + (0.3 * ++k) / T.casas.length); } const vigias = []; for (const c of T.lejos) { bloque(o, { ...c, vigia: c.plantas < 12 ? vigias : null }); await cede(); }
    const todas = frentes.flatMap((f) => f.entradas.map((e) => { const p = new V(e.xd, 0, e.z1).applyMatrix4(f.base), q = new V(e.xF - 0.6, 0, e.zm).applyMatrix4(f.base); return { x: p.x, z: p.z, giro: f.giro, umbral: e.umbral, pie: [q.x, q.z], ruta: e.ruta, plantas: e.plantas, pisos: e.pisos, puestos: e.puestos, techo: e.techo, cerrada: e.cerrada }; })), entradas = todas.filter((e) => !e.cerrada);
    const reserva = [[E.x, E.z, 7], [S.x, S.z, 7], ...todas.flatMap((e) => [[...e.pie, 2.6], [e.x + Math.sin(e.giro) * 1.6, e.z + Math.cos(e.giro) * 1.6, 1.6]])]; for (const m of T.manzanas) if (m.vado) reserva.push([m.vado.lado === 'e' ? m.x1 - 1.6 : m.x0 + 1.6, (m.vado.a + m.vado.b) / 2, 3.2]);
    /** ¿Cabe aquí algo de medio ancho hx y medio largo hz? Ni encima de nada, ni en el paso de un portal, ni (salvo que se diga) en la calzada. */
    const cabe = (x, z, g, hx, hz, enCalle = false) => { if (x < X0 + 1.5 || x > X1 - 1.5 || z < Z0 + 1.5 || z > Z1 - 1.5 || reserva.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + Math.max(hx, hz) * 0.8)) return false; const nx = Math.ceil(hx / 0.6), nz = Math.ceil(hz / 0.6); for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) { const [a, b] = o.local(x, z, g, (i / nx) * hx, (j / nz) * hz); if (!libre(a, b, 0.45) || (!enCalle && calzada(a, b))) return false; } return !o.botes.some((b) => Math.hypot(b.pos.x - x, b.pos.z - z) < Math.max(hx, hz) + 0.7); };
    const busca = (n, f, hx, hz, enCalle) => { for (let i = 0; i < n; i++) { const [x, z, g = az() * 6.28] = f(); if (cabe(x, z, g, hx, hz, enCalle)) return [x, z, g]; } return null; };
    const enU = (m) => () => [entre(m.u.x0 + 0.5, m.u.x1 - 0.5), entre(m.u.z0 + 0.5, m.u.z1 - 0.5)], caja = (t, x, z, g, nombre) => { const [id, f] = uno(TIN_CARGA[t]); o.bote(id, f, x, z, g, nombre, t, { fis: /metal|ammo|military_crate|herr/.test(id) && !/wooden/.test(id) ? 'metal' : undefined }); };

    for (const l of T.locales) {
      if (l.q) { (l.q === 'consultorio' ? consultorio : mehana)(o, l, Math.floor(az() * 1e4)); await cede(); continue; }
      const [t, fondo, tinta, nombre, tabla] = l.rubro, cx = (l.x0 + l.x1) / 2, w = l.x1 - l.x0, zf = l.cara === 's' ? l.z1 : l.z0, s = l.cara === 's' ? 1 : -1, n = w > 15 ? 3 : 2, px = Array.from({ length: n }, (_, i) => l.x0 + (w * (i + 0.5)) / n), libreP = Math.floor(az() * n), tapia = px.map(() => azT() < 0.45);
      local({ x0: l.x0, x1: l.x1, z0: l.z0, z1: l.z1, h: l.h, m: mat[l.muro], pers: px.map((x) => [l.cara, x, az() < 0.35 ? 1 : 0]).filter((_, i) => !tapia[i]), letras: [[l.cara, cx, t, fondo, tinta, Math.min(w - 1.5, 2 + t.length * 0.36)]] }); lotes.modelo('aire_c', null, M(l.x1 - 0.9, l.h - 1.35, zf + s * 0.24, s > 0 ? 0 : PI), {}, { lejos: 50 });
      px.forEach((x, i) => { if (tapia[i]) tapiado(o, x, zf, s, azT); }); const x = px[libreP] + (n > 1 ? w / n / 2 : 1.6) * (libreP ? -1 : 1), z = zf + s * 0.62; caja(tabla, x, z, entre(-0.3, 0.3), nombre); if (az() < 0.6) o.cartel(C.aviso(), px[0] - w / n / 2 + 0.55, 1.7, zf + s * 0.02, 0.5, 0.7, s > 0 ? 0 : PI); await cede();
    }
    let qk = Math.floor(az() * 5); for (const q of T.obras) {
      if (q.q === 'tienda') I.tienda(o, q.x0, q.x1, q.z0, q.z1); if (q.q === 'garaje') { I.garaje(o, q.x, q.z, q.giro, q.lleno); } if (q.q === 'quiosco') { I.quiosco(o, q.x, q.z, q.giro, QUIOSCOS[qk++ % 5]); reserva.push([...o.local(q.x, q.z, q.giro, -0.1, -3), 1.6]); }
      if (q.q === 'subestacion') { I.subestacion(o, q.x, q.z, q.giro); const pon = (m, lx, y, w, h) => { const [a, b] = o.local(q.x, q.z, q.giro, lx, 3.78); o.cartel(m, a, y, b, w, h, q.giro); }; pon(C.peligro(), -0.6, 1.7, 0.45, 0.45); pon(rotulo('ТРАФОПОСТ', '#d9d2bc', '#2a2d2c', 768, 128), -1.6, 3.1, 2.4, 0.4); }
      if (/garaje|subest/.test(q.q)) reserva.push([...o.local(q.x, q.z, q.giro, 1.2, 6.6), 2.2]); await cede();
    }
    // el campo de deporte y su alambrada, antes que nada de lo que busca sitio: si no, acaban con la valla por medio
    for (const m of T.manzanas) { if (m.pista) { const [x0, z0, x1, z1] = m.pista, mz = (z0 + z1) / 2; if (x1 - x0 > 12) { for (const [x, g] of [[x0 + 1.2, PI / 2], [x1 - 1.2, -PI / 2]]) { lotes.modelo('canasta', null, M(x + (g > 0 ? 0.6 : -0.6), 0, mz, g), {}); mundo.caja(x, mz, 0, 3.6, 0.2, 0.2, { mat: 'metal', marca: false }); } const p = 2.8, mx = (x0 + x1) / 2; valla(x0, z0, x1, z0); valla(x0, z1, mx - p, z1); valla(mx + p, z1, x1, z1); valla(x0, z0, x0, mz - p); valla(x0, mz + p, x0, z1); valla(x1, z0, x1, z1); reserva.push([mx, z1, 2.6], [x0, mz, 2.6]); } } }
    const lejosDe = (x, z, d) => Math.hypot(x - E.x, z - E.z) > d && Math.hypot(x - S.x, z - S.z) > d, propias = await parcelas(o, T, { C, cabe, reserva, caja, barreras, lejosDe, cede, vigias }), cuentas = detalles(o, T, { frentes, cabe, libre, reserva, lejosDe, valla }); await cede();
    await callejones(o, T, { cabe, reserva, caja, cede, montones }); await paso1(0.52);

    // --- autobuses: uno atravesado en una calle, y otro parado junto a la marquesina
    const grandes = T.calles.filter((c) => !c.pasaje), enCalle = (c, t, d = 0) => (c.eje === 'z' ? [c.x + d, t] : [t, c.z + d]), cruce = (c, t, r) => (c.cortes.some((q) => Math.abs(q - t) < r) || (c.eje === 'x' && (t < c.a + r - 3 || t > c.b - r + 3)));
    { const p = busca(60, () => { const c = uno(grandes), t = entre(c.a + 12, c.b - 12), [x, z] = enCalle(c, t, entre(-0.6, 0.6)); return lejosDe(x, z, 38) && !cruce(c, t, 11) ? [x, z, (c.eje === 'z' ? 0 : PI / 2) + uno([-1, 1]) * entre(0.42, 0.75) + (az() < 0.5 ? PI : 0)] : [1e4, 0, 0]; }, 1.7, 5.9, true); if (p) I.autobus(o, ...p); }
    { const p = busca(80, () => { const c = uno(grandes), s = uno([-1, 1]), t = entre(c.a + 12, c.b - 12), [x, z] = enCalle(c, t, s * (c.w / 2 + 1.05)); return !cruce(c, t, 9) && !T.manzanas.some((m) => m.vado && Math.hypot((m.vado.lado === 'e' ? m.x1 : m.x0) - x, (m.vado.a + m.vado.b) / 2 - z) < 9) ? [x, z, c.eje === 'z' ? (-s * PI) / 2 : s > 0 ? PI : 0] : [1e4, 0, 0]; }, 2.7, 0.75);
      if (p) { const [x, z, g] = p, y = o.piso(x, z); lotes.modelo('parada', null, M(x, y - 0.02, z, g), {}); o.solidos(x, z, g, [[-2.3, 2.3, 0, 2.4, -0.9, -0.7, 'metal'], [-2.4, 2.5, 2.4, 2.6, -1, 1, 'metal']]); const [a, b] = o.local(x, z, g, 1.7, -0.25); caja('maleta', a, b, g + 0.2, 'Maleta de la parada'); const [c, d] = o.local(x, z, g, -7.5, 2.2), v = g - PI / 2; if (cabe(c, d, v, 1.3, 4.6, true)) I.laz(o, c, d, v); } }
    await paso1(0.56);

    // --- coches: en fila junto a la acera, en los aparcamientos y en las placitas de los patios
    for (const c of grandes) for (const s of c.w > 6.8 ? [-1, 1] : [uno([-1, 1])]) { const d = s * (c.w / 2 - 1.15), pr = s > 0 ? entre(0.35, 0.55) : entre(0.15, 0.35), ini = c.punta === 'o' ? 14 : 5, fin = c.punta === 'e' ? 14 : 5, cor = [c.a + ini - 6, ...[...c.cortes].sort((a, b) => a - b), c.b - fin + 6]; for (let i = 0; i < cor.length - 1; i++) if (cor[i + 1] - cor[i] > 20) fila(...enCalle(c, cor[i] + 7.5, d), ...enCalle(c, cor[i + 1] - 7.5, d), pr); await cede(); }
    const bateria = (x0, x1, z, pr) => { for (let x = x0 + 1.6; x < x1 - 1.4; x += 2.85) if (az() < pr && !reserva.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + 2)) C.aparca(x, z + entre(-0.2, 0.2), 0); };
    for (const m of T.manzanas) {
      if (m.aparcamiento) { const [x0, z0, x1, z1] = m.aparcamiento, d = z1 - z0; bateria(x0 + 2, x1 - 2, z0 + 3.2, 0.5); if (d > 17) bateria(x0 + 9, x1 - 9, z1 - 3.2, 0.4); if (d > 27) bateria(x0 + 8, x1 - 8, (z0 + z1) / 2, 0.45); }
      if (m.plaza) { const p = m.plaza; bateria(p.x0 + 1, p.x1 - 1, p.z0 + 2.6, 0.55); bateria(p.x0 + 1, p.x1 - 1, p.z1 - 2.6, 0.4); }
      if (m.explanada) { const [x0, z0, x1, z1] = m.explanada; for (const [id, n, carga] of [['camion', 1, 'Carga del camión'], ['zuk', 1, 'Carga de la furgoneta'], ['izh', 1], ['covered_car', 3], ['samara', 1], ['vaz2104', 1]]) for (let i = 0; i < n; i++) { const s = piezas(id).medidas, p = busca(24, () => [entre(x0 + 4, x1 - 4), entre(z0 + 4, z1 - 4)], s.x / 2 + 0.3, s.z / 2 + 0.6, true); if (!p) continue; o.coche(id, ...p, { nieve: 1 }); if (carga) { const [a, b] = o.local(...p, 0.3, -s.z / 2 - 0.55); if (libre(a, b, 0.4)) o.bote(id === 'zuk' ? 'cardboard_box_01' : 'wooden_crate_01', null, a, b, p[2] + 0.3, carga, 'furgon'); } } }
    } await paso1(0.62);

    // --- parques, patios y recreo
    const suelto = (id, p, op) => p && (o.atrezo(id, null, ...p, { y: o.piso(p[0], p[1]), ...op }), p), banco = (p) => suelto(az() < 0.6 ? 'banco' : 'painted_wooden_bench', p, { fis: 'madera' });
    const juegos = (x, z) => { const l = [['tobogan', 0.5, 3.1], ['carrusel', 1.3, 1.3], ['columpios', 2.9, 1.4]]; for (const [id, hx, hz] of l) { const p = busca(14, () => [x + entre(-7, 7), z + entre(-5, 5)], hx + 0.5, hz + 0.4); if (!p) continue; if (id === 'columpios') { lotes.modelo(id, null, M(p[0], -0.02, p[1], p[2]), {}); mundo.caja(p[0], p[1], 0, 0.8, 0.3, 0.3, { mat: 'metal', marca: false }); reserva.push([p[0], p[1], 2.4]); } else mueble(id, ...p); } for (let i = 0; i < 3; i++) { const p = busca(14, () => { const a = az() * 6.28; return [x + Math.cos(a) * 8, z + Math.sin(a) * 6.5, Math.atan2(-Math.cos(a), -Math.sin(a))]; }, 1, 0.5); if (p) { banco(p); if (i === 0 && az() < 0.5) { const [a, b] = o.local(...p, 1.4, 0.1); if (cabe(a, b, 0, 0.35, 0.35)) caja('petate', a, b, 1, 'Petate junto al banco'); } } } };
    for (const m of T.manzanas) {
      if (m.juegos) juegos(...m.juegos);
      if (m.recreo) { const [x0, z0, x1, z1] = m.recreo; juegos(x0 + 10, (z0 + z1) / 2 + entre(-3, 3)); for (let i = 0; i < 3; i++) banco(busca(14, () => [entre(x0, x1), entre(z0, z1)], 1.1, 0.6)); }
      if (m.centro) for (let i = 0; i < 4; i++) { const a = (i * PI) / 2 + 0.3; const p = [m.centro[0] + Math.cos(a) * 5.4, m.centro[1] + Math.sin(a) * 5.4, Math.atan2(-Math.cos(a), -Math.sin(a))]; if (cabe(...p, 1, 0.4)) banco(p); }
    }
    for (const p of T.patios) { const w = p.x1 - p.x0, d = p.z1 - p.z0; if (w < 7 || d < 7) continue; const f = () => [entre(p.x0 + 1, p.x1 - 1), entre(p.z0 + 1, p.z1 - 1)]; if (w * d > 420 && Math.min(w, d) > 12) { const q = busca(12, () => [entre(p.x0 + 8, p.x1 - 8), entre(p.z0 + 6, p.z1 - 6), 0], 2.5, 2.5); if (q) juegos(q[0], q[1]); }
      for (let i = 0; i < 1 + w * d / 260; i++) banco(busca(8, f, 1.1, 0.6)); for (let i = 0; i < w * d / 330; i++) { const q = busca(8, f, 1.7, 0.8); if (q) barreras(...q); } } await paso1(0.68);

    // --- basura, armarios de luz, palés y escombros
    /** Parapeto: dos barreras de hormigón juntas, un poco torcidas. */
    function barreras(x, z, g) { for (const s of [-1, 1]) { const [a, b] = o.local(x, z, g, s * 0.86, s * entre(-0.2, 0.2)); o.atrezo('concrete_road_barrier' + (az() < 0.5 ? '_02' : ''), null, a, b, g + entre(-0.12, 0.12), { y: o.piso(a, b) }); } }
    for (const m of T.manzanas) {
      const f = enU(m), L = [['g', 'g'], ['g', 'v', 'a'], ['a', 'z', 'v', 'g'], ['g', 'g', 'v'], ['v', 'g', 'a']]; { const l = uno(L), h = l.length * 0.75 + 0.1, p = busca(50, () => { const n = az(), [x, z] = f(); return n < 0.25 ? [x, m.u.z0 + 0.3, 0] : n < 0.5 ? [x, m.u.z1 - 0.3, PI] : n < 0.75 ? [m.u.x0 + 0.3, z, PI / 2] : [m.u.x1 - 0.3, z, -PI / 2]; }, h, 0.75); if (p) { cubos(...p, l); const q = busca(10, () => o.local(...p, uno([-1, 1]) * (h + 1), entre(-0.4, 0.8)), 0.6, 0.6); if (q) { lotes.modelo('bolsas', null, M(q[0], o.piso(q[0], q[1]), q[1], q[2]), { nieve: 0.8 }, { lejos: 70 }); rincon(q[0], o.piso(q[0], q[1]) + 0.35, q[1], 'Bolsas de basura', 'basura'); } } }
      { const p = busca(16, f, 0.4, 0.4); if (p) { const y = o.piso(p[0], p[1]); o.atrezo('cubo', null, ...p, { y, fis: 'metal' }); rincon(p[0], y + 0.8, p[1], 'Cubo de basura', 'basura'); } }
      for (let i = 0; i < 2; i++) if (az() < 0.6) { const p = busca(12, f, 0.9, 0.9); if (!p) continue; const y = o.piso(p[0], p[1]); o.atrezo('palet', null, ...p, { y, fis: 'madera' }); o.atrezo('cardboard_box_01', null, p[0] + 0.1, p[1] - 0.1, az() * 6, { y: y + 0.14, fis: 'madera', e: 1.15 }); rincon(p[0] + 0.1, y + 0.4, p[1] - 0.1, 'Caja del palé', 'trastero'); }
      if (az() < 0.45) { const p = busca(12, f, 1.3, 1.2); if (p) { lotes.modelo('escombro', null, M(p[0], 0, p[1], p[2]), { nieve: 0.7 }); mundo.caja(p[0], p[1], 0, 0.2, 1, 0.9); } }
      if (m.explanada) { const e = m.explanada, en = () => [entre(e[0] + 2, e[2] - 2), entre(e[1] + 2, e[3] - 2)]; for (let i = 0; i < 4; i++) { const q = busca(12, en, 1.7, 0.7, true); if (q) barreras(...q); } for (let i = 0; i < 2; i++) { const q = busca(16, en, 2.4, 0.8, true); if (q) cubos(...q, ['g', 'g', 'v']); } for (let i = 0; i < 6; i++) suelto('barrel_03', busca(10, en, 0.4, 0.4, true), { fis: 'metal' }); const p = busca(20, f, 0.6, 0.6, true); if (p) caja('garaje', ...p, 'Caja de herramientas'); }
      await cede();
    }
    for (const c of T.casas) if (!c.escuela && az() < 0.45) { // armario eléctrico pegado al testero
      const lat = /[eo]/.test(c.principal), s = uno([-1, 1]), x = lat ? (c.x0 + c.x1) / 2 + entre(-3, 3) : s > 0 ? c.x1 + 0.5 : c.x0 - 0.5, z = lat ? (s > 0 ? c.z1 + 0.5 : c.z0 - 0.5) : (c.z0 + c.z1) / 2 + entre(-3, 3), g = lat ? (s > 0 ? 0 : PI) : (s * PI) / 2; if (!libre(x + (lat ? 0 : s * 0.6), z + (lat ? s * 0.6 : 0), 0.4) || calzada(x, z)) continue; o.atrezo('utility_box_02', null, x, z, g, { fis: 'metal' }); rincon(x, 0.9, z, 'Armario eléctrico', 'electrico'); }
    for (const c of grandes) for (let t = c.a + entre(8, 20); t < c.b - 6; t += entre(35, 60)) { const [x, z] = enCalle(c, t, entre(-1.5, 1.5)); lotes.modelo('water_manhole_cover', null, M(x, -0.056, z, az() * 6), { nieve: 0.25 }, { sombra: false }); }

    // --- barricadas en las calles: algo donde cubrirse cada treinta metros, con lo que dejaron los soldados
    const lineas = (c) => { const l = [c.a, ...[...c.cortes].sort((a, b) => a - b), c.b]; return l.slice(1).map((b, i) => [l[i] + (i || c.punta === 'o' ? 8 : 6), b - 8]); };
    for (const c of grandes) for (const [a, b] of lineas(c)) for (let t = a + entre(6, 14); t < b - 3; t += entre(24, 38)) { const s = uno([-1, 1]), [x, z] = enCalle(c, t, s * (c.w / 2 - 1.9)), g = (c.eje === 'z' ? 0 : PI / 2) + entre(-0.25, 0.25); if (!lejosDe(x, z, 16) || !cabe(x, z, g, 1.7, 0.6, true)) continue; barreras(x, z, g); const q = busca(8, () => [...enCalle(c, t + uno([-1, 1]) * entre(1, 1.6), s * (c.w / 2 - entre(1, 2.6)))], 0.4, 0.4, true); if (q && az() < 0.55) caja(az() < 0.72 ? 'militar' : 'petate', ...q, az() < 0.5 ? 'Lata de la barricada' : 'Caja de la barricada'); }
    // los dos controles
    for (const [P, l] of [[S, [['militar', 'Munición del control'], ['militar', 'Caja del control'], ['medico', 'Maletín del control']]], [E, [['petate', 'Petate del control']]]]) for (const [t, n] of l) { const s = P.borde === X0 ? 1 : -1, p = (() => { for (let i = 0; i < 20; i++) { const x = P.borde + s * entre(3, 6), z = P.z + uno([-1, 1]) * entre(2.9, 4.6); if (libre(x, z, 0.6) && !o.botes.some((b) => Math.hypot(b.pos.x - x, b.pos.z - z) < 1.2)) return [x, z, az() * 6]; } })(); if (p) caja(t, ...p, n); }
    await paso1(0.74);

    // --- farolas y cordón
    for (const c of grandes) { let s = uno([-1, 1]); for (let t = c.a + entre(6, 12); t < c.b - 4; t += 21) { s = -s; const [x, z] = enCalle(c, t, s * (c.w / 2 + 1.65)); if (!cruce(c, t, 5.2) && !reserva.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2])) farola(x, z, c.eje === 'z' ? 0 : PI / 2); } }
    for (const p of [...T.patios, ...T.manzanas.filter((m) => m.centro || m.aparcamiento || m.explanada || m.recreo || m.propia).map((m) => m.u)]) { const q = busca(12, () => [entre(p.x0, p.x1), entre(p.z0, p.z1)], 0.5, 0.5, true); if (q) farola(...q); }
    const R = 4, fuera = await borde(o, T, C, cede); fuera.vigias.push(...vigias); fuera.reserva = [];
    /* tejados del propio barrio que miran a la cinta: solo se usan si desde los de fuera no se te ve (pegado al tren, en las esquinas) */ for (const f of frentes) { const nx = Math.sin(f.giro), nz = Math.cos(f.giro), c = new V(0, 0, 0).applyMatrix4(f.base), al = Math.min(nx > 0.7 ? X1 - c.x : 1e3, nx < -0.7 ? c.x - X0 : 1e3, nz > 0.7 ? Z1 - c.z : 1e3, nz < -0.7 ? c.z - Z0 : 1e3); if (al > 45) continue; const n = Math.max(2, Math.round(f.L / 9)); for (let i = 0; i < n; i++) { const p = new V((i / (n - 1) - 0.5) * (f.L - 3), 0, -0.95).applyMatrix4(f.base); fuera.reserva.push({ clase: 'azotea', x: p.x, y: f.alto - 0.17, z: p.z, giro: f.giro }); } } for (const P of [E, S]) { const corte = T.cortes[P.borde === X0 ? 'o' : 'e']; paso(P.borde, P.z, P.borde === X0 ? -PI / 2 : PI / 2, R); if (corte !== 'tren' && corte !== 'canal') for (const s of [-1, 1]) lotes.modelo(uno(['nexia', 'vaz2107', 'samara']), null, M(P.borde + (P.borde === X0 ? -1 : 1) * entre(8, 11), 0, P.z + s * 1.7, PI / 2 + entre(-0.5, 0.5)), {}); }

    // --- letreros: nombres de las calles, números de los bloques y pintadas
    const nom = new Map(), rot = (c) => { if (!nom.has(c)) nom.set(c, calle(/^\d/.test(c.nombre[0]) ? `ул. „${c.nombre[0]}“` : /шосе/.test(c.nombre[0]) ? c.nombre[0] : `ул. „${c.nombre[0]}“`, /shose/.test(c.nombre[1]) ? c.nombre[1] : `${c.nombre[1]} Str.`)); return nom.get(c); };
    for (const c of grandes) if (c.eje === 'x') for (const v of grandes) if (v.eje === 'z' && (Math.abs(v.x - c.a) < 6 || Math.abs(v.x - c.b) < 6)) { const d = v.x < (c.a + c.b) / 2 ? 1 : -1, x = v.x + d * (v.w / 2 + 0.7), z = c.z + c.w / 2 + 0.7; if (!libre(x, z, 0.3)) continue;
      o.caja(mat.acero, x, 1.5, z, 0.07, 3, 0.07); mundo.caja(x, z, 0, 3, 0.06, 0.06, { mat: 'metal', marca: false }); for (const s of [0, PI]) { o.cartel(rot(v), x - (s ? 0.02 : -0.02), 2.8, z + 0.65, 1.2, 0.31, PI / 2 + s); o.cartel(rot(c), x + d * 0.65, 2.45, z + (s ? -0.02 : 0.02), 1.2, 0.31, s); } }
    const nums = new Map(); for (const c of T.casas) { if (c.escuela || c.caras.length > 2) continue; const lat = c.caras === 'eo', s = uno([-1, 1]), alto = (c.kit === 'a' ? 1.637 : 1.19) + c.plantas * 2.74 - 5; if (!nums.has(c.num)) nums.set(c.num, numero(c.num)); for (const t of [s, -s]) { const en = (y, w, h, m) => (lat ? o.cartel(m, (c.x0 + c.x1) / 2, y, t > 0 ? c.z1 + 0.09 : c.z0 - 0.09, w, h, t > 0 ? 0 : PI) : o.cartel(m, t > 0 ? c.x1 + 0.09 : c.x0 - 0.09, y, (c.z0 + c.z1) / 2, w, h, (t * PI) / 2)); if (t === s) en(alto, 6, 3, nums.get(c.num)); else if (az() < 0.4) { const [q, col] = uno(PINTADAS); en(2.3, 4.6, 1.15, pintada(q, col)); } } } await paso1(0.8);

    // --- árboles: en hilera por las calles, sueltos por los patios y un cinturón fuera del cordón
    const bosque = new Bosque(escena), aCasa = (x, z, l) => l.reduce((d, c) => Math.min(d, Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1))), 99), puestosA = [];
    const enCorte = (x, z) => { const nx = Math.max(X0 - x, x - X1), nz = Math.max(Z0 - z, z - Z1), l = (k) => T.cortes[k] === 'tren' || T.cortes[k] === 'canal'; return (Math.max(nx, nz) < 14) || (nz < 14 && nz > -1 && l(z < Z0 + 9 ? 'n' : 's')) || (nx < 14 && nx > -1 && l(x < X0 + 9 ? 'o' : 'e')); }; // ni en la vía ni en el canal
    const planta = (x, z, dentro = true) => { const [a, p, w] = suelo.lee(x, z); if (a > 0.25 || p > 0.35 || w > 0.7 || puestosA.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3.4)) return; if (dentro) { if (aCasa(x, z, T.casas) < 3.1 || aCasa(x, z, T.locales) < 1.6 || !libre(x, z, 0.8) || reserva.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2]) || o.botes.some((b) => Math.hypot(b.pos.x - x, b.pos.z - z) < 1.6) || T.manzanas.some((m) => m.pista && x > m.pista[0] - 1 && x < m.pista[2] + 1 && z > m.pista[1] - 1 && z < m.pista[3] + 1)) return; mundo.caja(x, z, 0, 3.2, 0.17, 0.17, { mat: 'madera', marca: false }); } else if (aCasa(x, z, T.lejos) < 3 || aCasa(x, z, T.filas) < 3 || enCorte(x, z)) return; puestosA.push([x, z]); bosque.pon(x, z); };
    for (const c of grandes) for (const s of [-1, 1]) for (let t = c.a + entre(5, 10); t < c.b - 4; t += entre(7.5, 11)) if (az() < 0.72) planta(...enCalle(c, t, s * (c.w / 2 + 3)));
    for (const m of T.manzanas) { const pr = { viviendas: 0.5, parque: 0.8, escuela: 0.42, mercado: 0.2, servicios: 0.3, solar: 0.06, apartadero: 0.05, bazar: 0.05, plaza: 0.34, campamento: 0.14 }[m.tipo]; for (let x = m.x0 + 3; x < m.x1 - 2; x += 5.2) for (let z = m.z0 + 3; z < m.z1 - 2; z += 5.2) if (az() < pr) planta(x + entre(-1.9, 1.9), z + entre(-1.9, 1.9)); await cede(); }
    for (let x = X0 - 66; x < X1 + 66; x += 8.5) { for (let z = Z0 - 66; z < Z1 + 66; z += 8.5) { const a = x + entre(-3, 3), b = z + entre(-3, 3); if (a > X0 - 1.5 && a < X1 + 1.5 && b > Z0 - 1.5 && b < Z1 + 1.5) continue; if (az() < 0.5) planta(a, b, false); } await cede(); }
    bosque.hacer(); for (const c of grandes) for (const s of [-1, 1]) montones(...enCalle(c, c.a, s * (c.w / 2 - 0.1)), ...enCalle(c, c.b, s * (c.w / 2 - 0.1)), Math.round((c.b - c.a) / 3.4)); await paso1(0.86);

    Object.assign(cuentas, colgados(o, T, { frentes, arboles: puestosA, libre })); await cede();
    // --- los bajos de los bloques, lo último: se apartan de lo que ya hay
    let bajos = { bancos: 0, parterres: 0 }; for (const f of frentes) { const b = vestirBajos(o, [f], { libre, calzada }); bajos.bancos += b.bancos; bajos.parterres += b.parterres; await cede(); } avance(0.92);
    o.volcar([...fuera.sinSombra, mat.acera, C.cinta, mat.sueloIn, mat.hormigonIn, o.bajos.hielo, o.bajos.hojas, o.bajos.portero]); o.anochece(suelo.reflejos(mundo.cajas, lotes.cajas)); const hierba = new Hierba(escena, suelo, mundo); o.alSoltar = () => { suelo.soltar(); hierba.soltar(); }; await cede();
    const rejilla = new Rejilla(mundo, X0 - 2, X1 + 2, Z0 - 2, Z1 + 2); for (const c of fuera.topes) mundo.quita(c); await cede();
    const s = S.borde === X0 ? 1 : -1, pisable = suelo.lee, salida = { nombre: `el control de ${((n) => (/shose/.test(n) ? n : `la calle ${n}`))(T.calles.find((c) => c.punta === (S.borde === X0 ? 'o' : 'e')).nombre[1])}`, pos: new V(S.borde + s * 1.2, 0, S.z), r: 2.9 }; avance(1);
    return {
      traza: T, semilla: T.semilla, frentes, cuentas, propias, barro, fuera, mundo, lee: pisable, bajos, portales: entradas, azoteas: o.azoteas || [], botes: [...o.botes, ...o.dentro], lamparas: o.lamparas, luces: o.luces, farolas: o.farolas || [], techados: [...o.techados, ...o.techosPortal], rejilla, lotes, centro: [E.x, E.z], entrada: { x: E.x, z: E.z, giro: E.giro }, salida, puestos: [], arboles: puestosA.length,
      tick(cam, dt = 0, v = null, alto = 1080) { lotes.tick(cam, alto, v); hierba.tick(cam); bosque.tick(cam, v, dt, lotes); C.alumbra(cam.position, dt); },
      tubo(si, cam, alto) { if (si) lotes.mirar(cam, alto); else lotes.modo(0); bosque.tubo(si); }, sombras(luz) { lotes.sombras(luz); }, desmontar: () => o.desmontar(),
    };
  } catch (e) { o.desmontar(); throw e; } finally { o.firma(false); }
}

/** Lo que un mapa no puede tener mal. Devuelve qué falla, o null. De paso quita el botín al que no se llega y reparte los puestos de los soldados. */
function revisa(m) {
  const { rejilla: R, portales: P } = m, a = new Uint8Array(R.w * R.h), l = [R.celda(m.entrada.x, m.entrada.z)]; if (l[0] < 0) return 'entrada tapada'; a[l[0]] = 1;
  while (l.length) { const k = l.pop(), i = k % R.w; for (const q of [i ? k - 1 : -1, i < R.w - 1 ? k + 1 : -1, k - R.w, k + R.w]) if (q >= 0 && q < a.length && !a[q] && !R.ocupada[q] && R.abierto(k, q)) { a[q] = 1; l.push(q); } }
  const llega = (x, z, r) => { for (let j = Math.ceil(z - r); j <= z + r; j++) for (let i = Math.ceil(x - r); i <= x + r; i++) { const c = i - R.x0, f = j - R.z0; if (c >= 0 && f >= 0 && c < R.w && f < R.h && a[f * R.w + c] && Math.hypot(i - x, j - z) <= r) return true; } return false; };
  if (!llega(m.salida.pos.x, m.salida.pos.z, 2.2)) return 'no se llega a la salida'; const sin = P.filter((p) => !llega(...p.pie, 3)); if (sin.length) return `${sin.length} portales sin acceso`;
  m.botes = m.botes.filter((b) => b.sitio === 'portal' || b.sitio === 'tienda' || llega(b.pos.x, b.pos.z, 2.2)); if (m.botes.length < 60) return 'poco que registrar';
  const { X0, X1, Z0, Z1 } = m.traza, c = []; for (let k = 0; k < a.length; k++) if (a[k]) { const x = (k % R.w) + R.x0, z = ((k / R.w) | 0) + R.z0; if (x > X0 + 4 && x < X1 - 4 && z > Z0 + 4 && z < Z1 - 4 && Math.hypot(x - m.entrada.x, z - m.entrada.z) > 45) c.push([x, z]); }
  for (let i = 0; i < 400 && m.puestos.length < 34; i++) { const p = c[Math.floor(az() * c.length)]; if (m.puestos.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 17)) m.puestos.push(p); } return m.puestos.length < 14 ? 'sin sitio para las patrullas' : null;
}
