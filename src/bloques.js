// Bloques de viviendas montados panel a panel con dos sistemas reales de prefabricado (public/models/panel_a.glb y panel_b.glb).
import * as THREE from 'three';
import { modulo, moduloAbierto } from './carga.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, az, azar, entre, uno } from './taller.js';
import { entrada } from './bajos.js';
import { interior, entradaAbierta, elige, HUECO, PLANTAS, BAJA } from './portal.js';
import { columnas, cerradasDe } from './traza.js';

const mover = (x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z);
// Aislamiento «a parches»: cada vecino forra su piso de un color. Multiplican la textura del panel.
const FORROS = [[1.3, 1.08, 0.62], [1.28, 0.86, 0.62], [0.86, 1.08, 0.78], [1.3, 1.28, 1.2], [0.8, 0.98, 1.22], [1.32, 1.2, 0.92], [1.25, 0.8, 0.72], [1.1, 0.95, 0.8]];
let nBloque = 0; export const cuenta = (n) => { nBloque = n; };
/** Zócalo del sistema «b» sin la rampa de nieve pintada que trae al pie: la acera y la nieve de verdad las pone bajos.js. */
const cacheZ = {}; const zocaloB = (l) => cacheZ[l] ??= (() => { const g = modulo('panel_b', l ? 'Khroosh_foond_L' : 'foond_S').geo.clone(), p = g.attributes.position, ix = g.index.array, r = []; for (let i = 0; i < ix.length; i += 3) if (Math.max(p.getZ(ix[i]), p.getZ(ix[i + 1]), p.getZ(ix[i + 2])) < 0.05) r.push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(r); return g; })();

/** x0,x1,z0,z1 = planta (o cx,cz,w,d con giro). caras: lados con ventanas (e,o,n,s). portales: columnas con puerta en `principal`. */
export function bloque(obra, { x0, x1, z0, z1, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, giro = 0, plantas = 8, kit = 'a', caras = 'eo', principal = 'e', portales = [], entradas = [], num = '', parches = 0.25, tono = [1, 1, 1], farmacia = null, detalle = true, solido = true, columnas: nCol = 0, vigia = null, escuela = false }) {
  if (!caras.includes(principal)) principal = caras[0];
  const { lotes, mundo, mat } = obra, A = kit === 'a', grupo = 'b' + nBloque++, raiz = M(cx, 0, cz, giro);
  const hp = A ? 2.736 : 2.76, hb = A ? 1.637 : 1.19, sy = A ? 1.14 : 0.92, alto = hb + plantas * hp + (A ? 1.35 : 0.55);
  const tono1 = (k = 1) => { const v = entre(0.9, 1.08) * k; return tono.map((c) => c * v); };
  const mete = (nombre, m4, color, id = A ? 'panel_a' : 'panel_b') => { const p = modulo(id, nombre); lotes.mete(id + nombre, p.geo, p.mat, m4, false, { color, lejos: 400, grupo }); };
  const frentes = [], tinta = nBloque; let fP = null;
  const frenteP = { e: d, o: d, s: w, n: w }[principal], hondo = { e: w, o: w, s: d, n: d }[principal], huecos = [];
  const hueco = A ? 1.5 : 0.32, ciego = A ? 0.1 : hueco, ex = /[eo]/.test(caras) ? hueco : ciego, ez = /[ns]/.test(caras) ? hueco : ciego; /* en el sistema «b» los testeros también llevan ventanas: el macizo no puede asomar por ellas */
  if (!portales.length) { if (solido) mundo.caja(cx, cz, 0, alto, w / 2, d / 2, { giro }); obra.caja(mat.placas, 0, (alto - 0.4) / 2, 0, w - ex * 2, alto - 0.4, d - ez * 2, { base: raiz, esc: 4 }); lotes.nucleo(raiz, -w / 2 + ex, w / 2 - ex, -d / 2 + ez, d / 2 - ez, alto - 0.4); } // núcleo: da sombra y tapa el interior
  obra.caja(mat.techo, 0, alto - 0.35, 0, w - 0.3, 0.2, d - 0.3, { base: raiz, esc: 4 }); obra.caja(mat.nieve, 0, alto - 0.22, 0, w - 0.5, 0.1, d - 0.5, { base: raiz, esc: 3 });
  for (const [a, b, c, e] of [[0, d / 2 - 0.12, w, 0.26], [0, -d / 2 + 0.12, w, 0.26], [w / 2 - 0.12, 0, 0.26, d], [-w / 2 + 0.12, 0, 0.26, d]]) obra.caja(mat.hormigon, a, alto + 0.04, b, c + 0.16, 0.24, e + 0.16, { base: raiz }); // albardilla

  for (const c of 'eosn') {
    const lat = c === 'e' || c === 'o', L = lat ? d : w, base = raiz.clone().multiply(M(c === 'e' ? w / 2 : c === 'o' ? -w / 2 : 0, 0, c === 's' ? d / 2 : c === 'n' ? -d / 2 : 0, { e: Math.PI / 2, o: -Math.PI / 2, s: 0, n: Math.PI }[c]));
    const en = (x, y, z = 0, sx = 1, s2 = sy, sz = 1) => base.clone().multiply(mover(x, y, z, sx, s2, sz)), viva = caras.includes(c);
    const giroC = giro + { e: Math.PI / 2, o: -Math.PI / 2, s: 0, n: Math.PI }[c], frente = { base, giro: giroC, L, zocalo: hb, viva, kit, tinta, alto, zPared: 0, entradas: [] }; if (num) frentes.push(frente); if (c === principal) fP = frente;
    // reparto de columnas: anchuras del sistema ajustadas a la medida real de la fachada
    const unidad = A ? 5.7 : 3.25, n = lat === /[eo]/.test(principal) && nCol ? nCol : Math.max(1, Math.round(L / unidad)), cerr = c === principal && !portales.length && L > 8 ? cerradasDe(kit, n, escuela) : [], conPuerta = c === principal ? [...portales, ...cerr] : [], cols = columnas(kit, n, viva, conPuerta);
    const suma = cols.reduce((s, q) => s + q.k, 0); let x = -L / 2; for (const q of cols) { q.w = (q.k / suma) * L; q.x = x + q.w / 2; x += q.w; }
    frente.juntas = cols.slice(1).filter((q, i) => !q.bal && !cols[i].bal && !conPuerta.includes(q.i) && !conPuerta.includes(cols[i].i)).map((q) => q.x - q.w / 2);
    // pisos forrados: dos o tres paneles seguidos del mismo color
    const forro = new Map(); if (viva && parches) for (let p = 0; p < plantas; p++) for (let i = 0; i < n; i++) if (az() < parches / 2.2) { const k = uno(FORROS), l = az() < 0.5 ? 1 : 2; for (let j = i; j <= Math.min(n - 1, i + l); j++) if (!forro.has(p * 100 + j)) forro.set(p * 100 + j, k); i += l + 1; }
    if (!viva && parches && az() < 0.5) { const k = uno(FORROS); for (let p = 0; p < plantas; p++) for (let i = 0; i < n; i++) if (i < n / 2) forro.set(p * 100 + i, k); } // medio testero forrado
    /** Tapajuntas de hormigón: el cuerpo de un portal (o de la farmacia) es 8 cm más estrecho que su hueco y, sin esto, por la junta se veía el interior del edificio. */
    const pilastra = (x) => obra.caja(mat.hormigon, x, (hb + hp) / 2, -0.075, 0.22, hb + hp, 0.25, { base });
    const puerta = c === principal ? portales : [], abre = new Map(); // pisos en los que se entra: su ventana no lleva cristal, porque detrás hay una habitación de verdad
    for (const i of puerta) { const q = cols[i], cabe = viva && plantas > 3 && i > 0 && i < n - 1 && Math.abs(q.w - (A ? 5.7 : 3.6)) < 0.03 && (A || (Math.abs(cols[i - 1].w - 3) < 0.03 && Math.abs(cols[i + 1].w - 3) < 0.03)) && q.x - 6.7 > -L / 2 && q.x + 7.2 < L / 2; q.plantilla = cabe ? elige() : plantas > 3 ? 0 : BAJA; for (const [lado, p] of PLANTAS[q.plantilla].pisos) abre.set(p * 100 + i + (lado === 'der' ? 1 : -1), lado === 'der'); }
    const pisa = (i, p) => abre.has(p * 100 + i) || (puerta.includes(i) && (abre.has(p * 100 + i - 1) || abre.has(p * 100 + i + 1))); // ¿ocupa un piso abierto parte de esta columna? El salón entra casi un metro en la del portal
    const abierto = (q, p, m4, col) => { const r = A ? moduloAbierto('panel_a', 'Fasad_01', 1, abre.get(p * 100 + q.i)) : moduloAbierto('panel_b', 'panel_s_w1', 0); lotes.mete('abierto' + kit + abre.get(p * 100 + q.i), r.geo, r.mat, m4, false, { color: col, lejos: 400, grupo }); };
    for (const q of cols) {
      const cerrada = cerr.includes(q.i), portal = cerrada || puerta.includes(q.i), bot = farmacia && farmacia[0] === c && (farmacia[1] === q.i || farmacia[1] + 1 === q.i);
      if (A) {
        if (!portal && !bot) mete('Zocalo', en(q.x, 0, 0, q.w / 4.95), tono1());
        for (let p = 0; p < plantas; p++) {
          if (p === 0 && (portal || bot)) continue; const f = forro.get(p * 100 + q.i), y = hb + p * hp, col = f ? f.map((v) => v * entre(0.96, 1.04)) : tono1();
          if (abre.has(p * 100 + q.i)) abierto(q, p, en(q.x, y, 0, q.w / 4.95), col);
          else if (!viva) mete('Muro', en(q.x, y, 0.05, q.w / 4.95), col);
          else if (q.bal && !pisa(q.i, p) && !pisa(q.i, p + 1) /* el balcón es más alto que su planta: asomaba 15 cm por el suelo del piso abierto de encima */) mete(uno(['Balkon_01', 'Balkon_02', 'Balkon_03']), en(q.x, y, 0, q.w / 5.25, sy, 1.14 + (q.i % 2) * 0.005 /* dos balcones seguidos no comparten plano */), col);
          else mete(uno(['Fasad_01', 'Fasad_02', 'Fasad_03']), en(q.x, y, 0, q.w / 4.95), col);
        }
        mete('Muro', en(q.x, hb + plantas * hp, 0.05, q.w / 4.95, 0.56), tono1(0.95));
      } else {
        const L36 = q.k === 3.6; let xb = q.x, wb = q.w; for (const s of [-1, 1]) if (conPuerta.includes(q.i + s)) { const v = cols[q.i + s], borde = v.x - s * 2.5 * Math.max(0.86, Math.min(v.w, 5.9) / 5.08), otro = q.x - (s * q.w) / 2; xb = (borde + otro) / 2; wb = Math.abs(borde - otro); } // el cuerpo del portal es más ancho que su columna: el bajo de al lado se estrecha
        if (!portal) lotes.mete('zocalo_b' + L36, zocaloB(L36), modulo('panel_b', L36 ? 'Khroosh_foond_L' : 'foond_S').mat, en(xb, -0.02, 0, wb / (L36 ? 3.6 : 3)), false, { color: tono1(), lejos: 400, grupo });
        for (let p = 0; p < plantas; p++) {
          if (p < 1 && portal) continue; const f = forro.get(p * 100 + q.i), y = hb + p * hp, col = f ? f.map((v) => v * entre(0.96, 1.04)) : tono1(), t = L36 ? 'panel_l_' : 'panel_s_', e = p ? en(q.x, y, 0, q.w / (L36 ? 3.6 : 3)) : en(xb, y, 0, wb / (L36 ? 3.6 : 3));
          if (abre.has(p * 100 + q.i)) abierto(q, p, e, col);
          else if (!viva && !(q.i === 1 || q.i === n - 2)) mete('Ciego', en(q.x, y, 0, q.w / 3.6), col);
          else if (q.bal && p > 0) mete(uno(['panel_bal_w1_M', 'panel_bal_p_w', 'panel_bal_p', 'panel_bal_P_M', 'panel_bal_O', 'panel_bal_O']), e, tono1());
          else if (f) mete(t + 'A', e, col); else mete(t + uno(L36 ? ['w', 'w1', 'p', 'p'] : ['w2', 'w1', 'p', 'p']), e, col);
        }
        mete('Ciego', en(q.x, hb + plantas * hp, 0, q.w / 3.6, 0.18), tono1(0.95));
      }
      if (portal) {
        const z = A ? 0 : 0.62, k = Math.max(A ? 0 : 0.86, Math.min(q.w, 5.9) / 5.08); { const p = cerrada ? modulo('panel_a', 'Entrance_02') : entradaAbierta(); lotes.mete(cerrada ? 'entrada_cerrada' : 'entrada_abierta', p.geo, p.mat, en(q.x, 0, z, k), false, { lejos: 400, grupo }); }
        if (!A) for (const s of [-1, 1]) { const a = s < 0 ? 2.5 * k - 0.07 : Math.max(2.5 * k - 0.07, 1.33 * k + 1.005) /* por la derecha, sin asomar al zaguán */, b = 2.5 * k + 0.1; obra.caja(mat.hormigon, q.x + (s * (a + b)) / 2, 1.75, 0.215, b - a, 3.5, 0.83, { base }); if (s > 0 && a > 2.5 * k - 0.06) obra.caja(mat.hormigon, q.x + (a + 2.5 * k - 0.07) / 2, 1.75, 0.54, a - 2.5 * k + 0.07, 3.5, 0.18, { base }); } // costados del cuerpo que sobresale: tapan también la junta con la fachada
        else for (const s of [-1, 1]) pilastra(q.x + s * (q.w / 2 - 0.02));
        if (!A) { const an = 5 * k + 0.16, y1 = 3.555; // cubierta del cuerpo y dintel hasta el panel de encima: sin esto, desde arriba se veía el zaguán
          obra.caja(mat.hormigon, q.x, 3.512, 0.27, an, 0.086, 0.82, { base }); obra.caja(mat.nieve, q.x, y1 + 0.02, 0.33, an - 0.02, 0.05, 0.64, { base }); obra.caja(mat.hormigon, q.x, (3.47 + hb + hp) / 2 + 0.003, -0.08, an, hb + hp - 3.464, 0.13, { base });
          if (solido) { const v = new THREE.Vector3(q.x, 0, 0.26).applyMatrix4(base); mundo.caja(v.x, v.z, 3.47, 3.58, an / 2, 0.4, { giro: giroC }); } }
        const letra = cerrada ? null : entradas[puerta.indexOf(q.i)]; frente.entradas.push(entrada(obra, base, giroC, { xd: q.x + 1.33 * k, zp: z + 0.03, ancho: 1.04 * k, umbral: 1.25 * sy, dintel: 3.45 * sy, techo: A ? 4.3 : 3.6, letra, num, tinta, sencilla: !detalle })); Object.assign(frente.entradas.at(-1), { xc: q.x, medio: A ? q.w / 2 : 2.5 * k }); if (cerrada) { frente.entradas.at(-1).cerrada = true; if (solido) { const v = new THREE.Vector3(q.x, 0, (z + 0.2) / 2).applyMatrix4(base); mundo.caja(v.x, v.z, 0, 3.55, 2.54 * k, (z + 0.2) / 2, { giro: giroC }); } } else { const xd = q.x + 1.33 * k, umbral = 1.25 * sy, zI = z - 0.19; Object.assign(frente.entradas.at(-1), interior(obra, base, giroC, { kit, xd, zI, umbral, k, sy, n: q.plantilla })); huecos.push({ pisos: frente.entradas.at(-1).plantas, xd, umbral, zI, k, x: q.x, base, giroC, vacios: frente.entradas.at(-1).vacios }); }
        obra.caja(mat.placas, q.x, alto + 1.2, -(lat ? w : d) / 2, 3.6, 2.8, 4.6, { base, esc: 4 }); obra.caja(mat.nieve, q.x, alto + 2.68, -(lat ? w : d) / 2, 3.7, 0.14, 4.7, { base }); // cuarto del ascensor
      }
      if (viva && detalle && !q.bal) for (let p = 1; p < plantas; p++) { if (abre.has(p * 100 + q.i)) continue; // aparatos de aire y antenas
        const y = hb + p * hp; if (az() < 0.085) lotes.modelo((q.i + p) % 2 ? 'aire_b' : 'aire_c', null, en(q.x + (A ? -0.52 : 0), y + (A ? 0.19 : -0.24), 0.23, 1, 1), { nieve: 0.8 }, { sombra: false, lejos: 55 });
        else if (az() < 0.06) lotes.modelo('antena', null, en(q.x + (A ? -0.45 : 1.25), y + 1.2, 0.36, 1, 1), { nieve: 0.8 }, { sombra: false, lejos: 60 });
      }
    }
    if (farmacia && farmacia[0] === c) { const a = cols[farmacia[1]], b = cols[farmacia[1] + 1]; mete('Entrada_farmacia', en((a.x + b.x) / 2, 0, 0, (a.w + b.w) / 10.03), [1, 1, 1]); pilastra(a.x - a.w / 2 + 0.02); pilastra(b.x + b.w / 2 - 0.02); }
    if (!num) for (const s of [-1, 1]) obra.caja(mat.acero, s * (L / 2 - 0.3), alto / 2, 0.09, 0.11, alto - 0.3, 0.11, { base }); // bajantes
  }
  if (huecos.length) macizo(obra, { huecos, L: frenteP, D: hondo, alto, solido, A, eF: hueco, eT: /[eo]/.test(principal) === /[eo]/.test(caras) ? hueco : ciego, eL: ciego, sy });
  const fN = frentes.find((f) => f.entradas.length) || frentes.find((f) => f.viva); if (fN && detalle && solido && plantas > 3) nido(obra, fN, alto); if (vigia && fP) for (const k of fP.L > 26 ? [-0.36, 0.36] : [0]) nido(obra, fP, alto, vigia, fP.L * k);
  for (let i = 0; i < 4 + w * d / 220; i++) { const x = entre(-w / 2 + 1.5, w / 2 - 1.5), z = entre(-d / 2 + 1.5, d / 2 - 1.5), h = entre(0.8, 1.5); obra.caja(mat.placas, x, alto + h / 2 - 0.3, z, 0.7, h, 1.1, { base: raiz }); obra.caja(mat.nieve, x, alto + h - 0.25, z, 0.9, 0.12, 1.3, { base: raiz }); } // chimeneas de ventilación
  return { alto, hb, hp, frentes };
}

/** Cuerpo de un bloque con portales: lo mismo que un bloque macizo, pero en trozos que dejan libre el hueco de cada escalera.
 *  Coordenadas de la fachada principal: x a lo largo, z = 0 la pared, z < 0 hacia dentro. eF, eT, eL = lo que se mete el núcleo visible por delante, por detrás y por los lados. */
function macizo(o, { huecos, L, D, alto, solido, A, eF, eT, eL, sy }) {
  const { base, giroC: giro } = huecos[0], { x0, x1, E, fondo, hp } = HUECO; huecos.sort((a, b) => a.xd - b.xd);
  const vacios = huecos.flatMap((q) => q.vacios), ve = (a0, b0, y00, y10, c0, d0) => { for (const [a, b, y0, y1, c, d] of resta([a0, b0, y00, y10, c0, d0], vacios.map((v) => v.map((q, i) => q + (i % 2 ? 0.04 : -0.04))))) if (b - a > 0.02 && y1 - y0 > 0.02 && d - c > 0.02) o.caja(o.mat.placas, (a + b) / 2, (y0 + y1) / 2, (c + d) / 2, b - a, y1 - y0, d - c, { base, esc: 4 }); };
  const fis = (a0, b0, y00, y10, c0, d0) => { if (solido) for (const [a, b, y0, y1, c, d] of resta([a0, b0, y00, y10, c0, d0], vacios)) uno(a, b, y0, y1, c, d); }, uno = (a, b, y0, y1, c, d) => { if (b - a < 0.02) return; const q = new THREE.Vector3((a + b) / 2, 0, (c + d) / 2).applyMatrix4(base); o.mundo.caja(q.x, q.z, y0, y1, (b - a) / 2, (d - c) / 2, { giro }); };
  const zI = huecos[0].zI, U = huecos[0].umbral, zA = zI - E, zF = zA + fondo, h = L / 2, tapa = alto - 0.4, g = 0.04; // g: el núcleo visible no toca las paredes del portal
  fis(-h, h, 0, alto, -D, zF); ve(-h + eL, h - eL, 0, tapa, -D + eT, zF - g); o.lotes.nucleo(base, -h + eL, h - eL, -D + eT, zF - g, tapa); let x = -h; const zW = zI + 0.22;
  for (const q of huecos) { const top = U + hp * q.pisos, a = q.xd + x0, b = q.xd + x1, w = 0.52 * q.k, yD = U + 2.17 * sy; // yD = alto del hueco de la puerta
    fis(x, a, 0, alto, zF, 0); ve(x === -h ? x + eL : x + g, a - g, 0, tapa, zF - g, -eF); x = b;
    fis(a, b, top, alto, zF, 0); ve(a - g, b + g, top + g, tapa, zF - g, -eF); fis(a, b, U + hp - 0.18, top, zA, 0); ve(a - g, b + g, U + hp - 0.18 + g, top + g, zA + g, -eF); // sobre el zaguán, hasta la fachada
    fis(a, b, 0, U, zF, zW - 0.1); fis(a, q.xd - w, U, U + hp, zI, zW); fis(q.xd + w, b, U, U + hp, zI, zW); fis(q.xd - w, q.xd + w, yD, U + hp, zI, zW);
    if (!A) { const c = 2.54 * q.k; fis(q.x - c, a, 0, 3.55, 0, zW); fis(b, q.x + c, 0, 3.55, 0, zW); fis(a, b, U + 2.3, 3.55, 0, zW); }
  }
  fis(x, h, 0, alto, zF, 0); ve(x + g, h - eL, 0, tapa, zF - g, -eF);
}
/** Una caja menos otras: lo que queda, en cajas. Cada una es [x0, x1, y0, y1, z0, z1]. */
export function resta(caja, l) {
  let r = [caja]; for (const h of l) r = r.flatMap((c) => { for (let k = 0; k < 6; k += 2) if (h[k] >= c[k + 1] - 1e-4 || h[k + 1] <= c[k] + 1e-4) return [c]; const q = [], d = [...c]; for (const k of [2, 0, 4]) { if (h[k] > d[k] + 1e-4) { const a = [...d]; a[k + 1] = h[k]; q.push(a); d[k] = h[k]; } if (h[k + 1] < d[k + 1] - 1e-4) { const a = [...d]; a[k] = h[k + 1]; q.push(a); d[k + 1] = h[k + 1]; } } return q; }); return r;
}

let saco; const sacos = () => { if (saco) return saco; const g = new RoundedBoxGeometry(0.56, 0.17, 0.3, 4, 0.08), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = 1 - 0.35 * (x / 0.28) ** 4; p.setY(i, p.getY(i) * k + 0.006 * Math.sin(x * 40)); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); const l = [], r = azar(77); for (const [y, n, q] of [[0.08, 4, 0], [0.235, 3, 0.02], [0.39, 4, 0.03]]) for (let i = 0; i < n; i++) { const c = g.clone().rotateY((r() - 0.5) * 0.24).rotateZ((r() - 0.5) * 0.06); c.translate((i - (n - 1) / 2) * 0.53, y, q + (r() - 0.5) * 0.05); l.push(c); } for (const s of [-1, 1]) for (const y of [0.08, 0.235]) { l.push(g.clone().rotateY(1.25 * s + (r() - 0.5) * 0.2).translate(s * 1.13, y, -0.3)); } return (saco = mergeGeometries(l)); };
/** Nido de tirador en el borde del tejado: sacos terreros y el sitio desde el que se tira. */
function nido(o, f, alto, lista = (o.azoteas ??= []), en = null) {
  const { base } = f, x = en ?? (az() - 0.5) * Math.max(0, f.L - 9), m = base.clone().multiply(M(x, alto - 0.18, -0.62)), p = new THREE.Vector3(x, 0, -1.42).applyMatrix4(base), q = new THREE.Vector3(x, 0, -0.62).applyMatrix4(base), giro = f.giro; o.caja(o.mat.tablas, x, alto - 0.09, -1.55, 1.7, 0.18, 1.5, { base, esc: 1.1 }); o.lotes.mete('saco', sacos(), o.mat.saco, m, true, { lejos: 200 }); o.mundo.caja(q.x, q.z, alto, alto + 0.29, 1.1, 0.16, { giro, mat: 'nieve', marca: false }); lista.push({ clase: 'azotea', x: p.x, y: alto, z: p.z, giro });
}
