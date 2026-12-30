import { Raton } from './raton.js';
import * as THREE from 'three';
import { cargarTodo, cielo, texturas, entorno } from './carga.js';
import { crearMapa } from './mapa.js';
import { Bruma, SOL, AIRE } from './bruma.js';
import { vuela as sigue } from './balas.js';
import { HORA, enciende, entornoNocturno, luzEn } from './noche.js';
import { crearCielo } from './cielo.js';
import { crearBarrio } from './barrio.js';
import { Jugador } from './jugador.js';
import { Arma } from './arma.js';
import { TIPOS } from './pistolas.js';
import { Bodycam } from './bodycam.js';
import { cobertura } from './suaviza.js';
import { creaFoco, tickFoco, aireFoco } from './linterna.js';
import { Ritmo } from './calidad.js';
import { Enemigo, NIVEL } from './enemigos.js';
import { Guarnicion, Destellos, aposta, elegirPuestos } from './apostados.js';
import { Zona } from './zona.js';
import { Escuadra } from './escuadra.js';
import { Tactica } from './tactica.js';
import { crearGranada } from './granada.js';
import { vuela, ensaya, cabe, alza } from './vuelo.js';
import { Efectos } from './efectos.js';
import { euros, valor, OBJETOS, CARTUCHERA, capacidad } from './objetos.js';
import { gestoCarga, CARGADORES } from './motor/llenar.js';
import { encajona, meteCreciendo, TECLAS, Contenedor } from './inventario.js';
import * as S from './sonido.js';
import { Voces } from './voces.js';
import { hud, aviso, voz, entrada, $ } from './hud.js';
import * as Variedad from './variedad.js';
import { fachada } from './encendidas.js';
import * as P from './partida.js';
import * as Camino from './camino.js';
import * as plano from './plano.js';
import * as vestidor from './vestidor.js';
import * as sotano from './sotano.js';
import { perfil, paga, pendiente, apunta, salva } from './perfil.js';
import * as R from './reformas.js';
import { aguanta } from './salud.js';
import * as panel from './panel.js';
import * as C from './controles.js';
import { Sueltos } from './sueltos.js';
import { Botin } from './botin.js';
import { reparte } from './reparto.js';
import * as hojaTeclas from './teclas.js';

// Escuadras enemigas y cuántos van en cada una. Con [] la calle queda vacía, para probar a gusto. La puntería y la vista se tocan en NIVEL (enemigos.js).
const DURACION = 15 * 60, ESCUADRAS = [4, 4], V = THREE.Vector3;
// Un solo píxel sin valor (una normal nula) se convierte en un cuadrado negro al desenfocar: se corta en su origen
THREE.ShaderChunk.opaque_fragment = 'outgoingLight = min(max(outgoingLight, vec3(0.)), vec3(500.));\n' + THREE.ShaderChunk.opaque_fragment;
const render = new THREE.WebGLRenderer({ canvas: $('lienzo'), antialias: true, powerPreference: 'high-performance' });
render.toneMapping = THREE.ACESFilmicToneMapping; render.toneMappingExposure = 1.08; render.shadowMap.enabled = true; render.shadowMap.type = THREE.PCFShadowMap; render.autoClear = false;
// De cerca a lejos por franjas de 10 m: lo tapado no llega a sombrearse
render.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || ((a.object.cerca ?? a.z) / 6 | 0) - ((b.object.cerca ?? b.z) / 6 | 0) || a.material.id - b.material.id || a.id - b.id);
const lente = new Bodycam(render), ritmo = new Ritmo(render.getContext(), (e) => lente.tamano(undefined, undefined, e));
const escena = new THREE.Scene(), NIEBLA = HORA.niebla; escena.background = new THREE.Color(NIEBLA); escena.fog = new THREE.FogExp2(NIEBLA, 0.0088);
const cam = new THREE.PerspectiveCamera(80, 1, 0.05, 330);
const sol = new THREE.DirectionalLight(HORA.luna, HORA.fuerzaLuna); sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.04;
Object.assign(sol.shadow.camera, { left: -66, right: 66, top: 66, bottom: -66, near: 1, far: 230 }); escena.add(sol, sol.target); render.shadowMap.autoUpdate = false; { const s = sol.shadow, f = s.updateMatrices; s.updateMatrices = function (l, c) { f.call(this, l, c); mapa?.sombras(l); for (const e of tapados) { const p = l.target.position; e.raiz.visible = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < 70; } }; } /* al pintar las sombras se cambia lo visible por lo que da sombra */ const DESDE = SOL.clone().multiplyScalar(116); let sinSombra = true, par = false;
escena.add(new THREE.HemisphereLight(HORA.cielo, HORA.suelo, HORA.ambiente));

const boveda = crearCielo(NIEBLA); lente.bruma = new Bruma(sol);
 escena.add(boveda);

const tec = new Set(); tec.apunta = false; tec.salta = false; /* por dentro, siempre las teclas de fábrica: las traduce controles.js */ const dentro = new Map(); // lo que está pulsado de verdad → qué acción era al pulsarlo
const raton = new Raton();
let mapa, jug, arma, fx, tac, escuadras = [], enemigos = [], estado = 'carga', tiempo = 0, activas = [], tSalida = 0, bote = null, abierto = false, tBusca = 0, dx = 0, dy = 0, fov = 76, luz = 1, botin = null, lados = [], sens = 1, vol = 0.7, partida = null;
const leer = (k, d) => { try { const v = localStorage.getItem('kvartal9.' + k); return v === null ? d : Number(v); } catch { return d; } };
const guardar = (k, v) => { if (new URLSearchParams(location.search).has('prueba')) return; /* las pruebas no tocan tus ajustes */ try { localStorage.setItem('kvartal9.' + k, v); } catch { /* sin almacenamiento */ } };

function tamano() { const w = innerWidth, h = innerHeight; render.setPixelRatio(Math.min(devicePixelRatio, 1.5)); render.setSize(w, h, false); lente.tamano(render.domElement.width, render.domElement.height); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', tamano); tamano();

// --- el barrio -----------------------------------------------------------------------------
const PARAM = new URLSearchParams(location.search), FIJO = PARAM.has('prueba') && !PARAM.has('barrio'); // las pruebas de siempre van en el Lyulin real; con ?prueba&barrio=semilla, en uno generado
/** Cambia de barrio: el que había se desmonta antes, para no tener dos en la tarjeta. */
/** Qué se pisa: suelo de casa bajo techo, calzada o acera, o nieve. */
S.terreno((p) => {
  if (estado === 'sotano') return 'casa';
  for (const [x, z, g, hx, hz, alto] of mapa.techados) { const dx = p.x - x, dz = p.z - z; if (p.y < alto && Math.abs(dx) < hx + hz && Math.abs(dz) < hx + hz && Math.abs(dx * Math.cos(g) - dz * Math.sin(g)) < hx && Math.abs(dx * Math.sin(g) + dz * Math.cos(g)) < hz) return 'casa'; }
  const [a, l] = mapa.lee(p.x, p.z); return a > 0.3 || l > 0.45 || (p.y > 0.04 && p.y < 2.2) ? 'calle' : 'nieve';
});
function ponerMapa(m) { mapa = m; tac = new Tactica(m); cobertura(escena); fx.techados = m.techados; fx.nieve.azoteas(m.lotes.cajas); fx.nieve.sopla = m.traza?.noche.viento ?? 1; fx.tTecho = 0; jug.mundo = m.mundo; sinSombra = true; porSubir.length = 0; enciende(escena); apuntaTexturas(); }
const destellos = new Destellos(escena); let zona = null; // lo que pasa si cruzas la cinta (solo en los barrios generados)
const voces = new Voces(voz);
function vaciar() { voces.limpiar(); destellos.limpiar(); for (const e of enemigos) e.quitar(); enemigos = []; escuadras = []; tareas.length = 0; for (const g of granadas) escena.remove(g.m); granadas = []; fx.limpiar(); botin?.vacia(); lados = []; activas = []; zona = null; }
/** Levanta un barrio nuevo. Mientras tanto no se pinta nada en 3D: la tienda o la pantalla de carga lo tapan. */
async function otroBarrio(semilla, ronda, avance, noche) { vaciar(); mapa?.desmontar(); mapa = null; const m = await crearBarrio(escena, semilla, ronda, avance, noche); ponerMapa(m); return m; }

// --- partida -----------------------------------------------------------------------------
const nuevaSemilla = Variedad.nueva; let proxima = Number(PARAM.get('barrio')) || nuevaSemilla(); // la primera partida es en el barrio que se ve de fondo en el menú
/** Reparte en el arma, la ropa y el cuerpo lo que has mejorado en la tienda. */
function ponMejoras() { const p = partida, i = jug.inv; arma.temple = P.efecto(p, 'agarre'); arma.prisa = P.efecto(p, 'pozo'); i.refuerzo = { blindaje: P.efecto(p, 'placas'), casco: P.efecto(p, 'forro') }; i.mochila.partes[0] = [...P.efecto(p, 'mochila', [5, 5]), 0, 0]; i.segura.partes[0] = [...(p.e?.caja || [2, 2]), 0, 0]; jug.fuelle = p.e?.fuelle || 1; jug.alivio = P.efecto(p, 'arnes', 0); jug.pulso = P.efecto(p, 'manos'); }
/** Entras en el barrio que esté puesto. `sigue` = ronda siguiente, con lo que llevabas. */
function nuevaIncursion(sigue = false) {
  tiendaAbierta(false); vaciar(); const tipo = Camino.BARRIOS[partida.nodo?.tipo || 'normal']; let ent = mapa.entrada, ola = P.oleada(partida.ronda, tipo, partida.ajuste); mapa.usado = true;
  if (ent) activas = [mapa.salida]; // en los barrios generados entras por una punta y sales por la otra
  else { const l = ['sur', 'norte', 'este'].sort(() => Math.random() - 0.5); ent = mapa.entradas[l[0]]; activas = [mapa.salidas[l[1]], mapa.salidas[Math.random() < 0.5 ? 'garajes' : 'senda']]; ola = { escuadras: ESCUADRAS, casa: 3, tiradores: 2, vida: 100 }; }
  if (!sigue) aguanta(partida.e?.vida); jug.reset(ent, 'polimero', sigue); if (!sigue && partida.e) R.equipa(jug.inv, partida.e); /* siempre se empieza solo con la Glock */ ponMejoras(); jug.dolor = 0; arma.obj = null; arma.ajusta(jug.inv.armas); { const E = jug.inv.equipo, f = E.arma1 || E.arma2; CARTUCHERA.ronda = partida.ronda; CARTUCHERA.fusil = f ? OBJETOS[f.id].mag : null; if (E.funda) CARTUCHERA.pistola = OBJETOS[E.funda.id].mag; } luces(0); mLaser.visible = false; laser = false; tiempo = DURACION; tSalida = 0; cerrarPanel();
  const dado = reparte({ mapa, inv: jug.inv, sueltos: botin.sueltos, ronda: partida.ronda, mas: tipo.mas || 0, falta: R.falta(perfil.sotano), entra: ent, sale: activas[0].pos }); mapa.dado = dado; const chivatazo = dado.alijo ? `Dicen que hay algo escondido ${dado.alijo.donde}. Busca: ${dado.alijo.b.nombre.replace(/^./, (x) => x.toLowerCase())}` : '';
  // cada escuadra sale junta, lejos de ti y de las demás
  const sitios = []; for (const [i, n] of ola.escuadras.entries()) {
    const l = mapa.puestos.filter(([x, z]) => Math.hypot(x - ent.x, z - ent.z) > 70 && sitios.every((s) => Math.hypot(x - s[0], z - s[1]) > (ola.escuadras.length > 2 ? 42 : 60))), lejos = [...mapa.puestos].sort((a, b) => Math.hypot(b[0] - ent.x, b[1] - ent.z) - Math.hypot(a[0] - ent.x, a[1] - ent.z)), [x, z] = l[Math.floor(Math.random() * l.length)] || lejos[i]; sitios.push([x, z]);
    const q = new Escuadra(i, tac, api); escuadras.push(q); for (let k = 0; k < n; k++) { const c = mapa.rejilla.punto(mapa.rejilla.celda(x + (k % 2) * 1.6, z + k * 1.4)); enemigos.push(new Enemigo(escena, mapa, c.x, c.z, enemigos.length, q, ola.vida, ola.trae)); }
  }
  // y los que esperan quietos: dentro de las casas y en ventanas y tejados
  if (ESCUADRAS.length || mapa.entrada) { const s = elegirPuestos(mapa, ent, activas[0], ola); for (const q of [...s.casa, ...s.tiradores]) { const g = new Guarnicion(escuadras.length, tac, api); escuadras.push(g); const e = new Enemigo(escena, mapa, q.x, q.z, enemigos.length, g, ola.vida, ola.trae); aposta(e, q); enemigos.push(e); } }
  for (const e of enemigos) { if (tipo.ve) e.vista = (e.vista || NIVEL.vista) * tipo.ve; if (tipo.oye) e.oido = tipo.oye; }
  enciende(escena); zona = mapa.fuera ? new Zona({ escena, mapa, tac, api, voz, megafono: S.megafono, entra: (e, q) => { enemigos.push(e); escuadras.push(q); }, saca: (e, q) => { destellos.quita(e); e.quitar(); enemigos = enemigos.filter((x) => x !== e); escuadras = escuadras.filter((x) => x !== q); } }) : null;
  entrada(partida.ronda, activas.map((a) => a.nombre), mapa.traza ? (partida.nodo && partida.nodo.tipo !== 'normal' ? `${tipo.nombre}. ` : '') + Variedad.nombre(mapa.traza) : '', chivatazo); if (mapa.traza && !PARAM.has('prueba')) Variedad.apunta(mapa.semilla, partida.ronda);
}

/** Una partida nueva, con lo que tengas montado en el sótano. */
function empieza() { const e = R.efectos(perfil.sotano), o = R.oido(e, 1); partida = P.nuevaPartida(proxima, e); if (o) Camino.suma(partida, o); }
function jugar() {
  S.despertar(); S.ambiente(); S.volumen(vol);
  if (estado === 'pausa') return alJuego(); if (estado === 'carga') return;
  plano.cierra(); capturar(); // el ratón se pide ya, con el clic: si el barrio tarda, luego no lo darían
  const listo = !mapa.usado || FIJO; if (!listo) proxima = nuevaSemilla(); empieza();
  if (listo) { nuevaIncursion(); return alJuego(); } return conPaso('Ronda 1', otroBarrio(P.semillaDe(partida), 1, avanza), false);
}
function alJuego() { hojas(); estado = 'juego'; $('cinta').hidden = false; $('menu').hidden = $('paso').hidden = true; $('hud').hidden = false; antes = performance.now(); capturar(); }
const avanza = (k) => { $('paso').querySelector('i').style.width = k * 100 + '%'; };
/** Tapa la pantalla mientras acaba de hacerse el barrio y entra en él. */
async function conPaso(texto, obra, sigue) {
  estado = 'carga'; $('paso').firstElementChild.textContent = texto; $('menu').hidden = $('panel').hidden = $('hud').hidden = true; $('paso').hidden = false;
  try { await obra; await new Promise((r) => setTimeout(r)); nuevaIncursion(sigue); estado = 'juego'; jug.camara(cam); cam.updateMatrixWorld(true); dibujar(1 / 60); alJuego(); } catch (e) { console.error(e); $('paso').firstElementChild.textContent = 'No se ha podido hacer el barrio. Recarga la página con F5.'; }
}
// --- entre rondas ------------------------------------------------------------------------------
let obra = null; // { n, hecha }: el barrio siguiente, que se va haciendo mientras estás en una parada si ya no hay más que uno al que ir
/** Has llegado a la salida: se cobra, se cura lo que sangra y se abre el plano (camino.js). */
function superada() {
  if (estado !== 'juego') return; suelta(); cerrarPanel(); arma.cancelar(); if (arma.accion) { arma.accion = null; arma.quieta(); } arma.anota(); jug.cura = null;
  const p = partida; p.superadas = p.ronda; for (const k of ['bajas', 'disparos', 'aciertos']) p[k] += jug[k]; p.tiempo += DURACION - tiempo; const B = Camino.BARRIOS[p.nodo?.tipo || 'normal']; P.cobra(p, jug.inv, jug.bajas, (B.paga || 1) * (p.ajuste.paga || 1), R.falta(perfil.sotano)); p.ajuste = {}; obra = null; apunta(p.superadas, jug.inv.segura); for (const z of Object.values(jug.salud.z)) z.leve = z.grave = false;
  if (!p.plano || p.plano.f === p.plano.filas.length - 1) Camino.tramo(p, p.ronda, p.nodo?.tipo); p.ronda++; p.cambios = 0; { const o = p.e && R.oido(p.e, p.ronda); if (o) Camino.suma(p, o); } $('avisos').replaceChildren(); document.exitPointerLock?.(); $('hud').hidden = $('cinta').hidden = true;
  if (B.premio) entraPanel(Camino.PREMIO, 'premio'); else verPlano();
}
/** El plano: se escoge la parada y luego el barrio. */
function verPlano() { tiendaAbierta(false); estado = 'plano'; const l = Camino.salidas(partida); if (l.length === 1 && l[0][2].ronda) levanta(l[0][2]); plano.abre(partida, jug, elige); }
const levanta = (n) => { if (obra?.n !== n) { obra = { n, hecha: FIJO ? Promise.resolve() : otroBarrio(n.semilla, n.ronda, avanza, Camino.BARRIOS[n.tipo].noche) }; obra.hecha.catch(() => {}); } return obra.hecha; };
/** Has llegado andando a un sitio del plano. */
function elige(f, i) {
  const n = Camino.ve(partida, f, i); if (!n) return; S.despertar(); plano.cierra();
  if (n.ronda) { capturar(); ponMejoras(); return conPaso(`Ronda ${n.ronda}`, levanta(n), true); }
  const c = Camino.PARADAS[n.tipo], l = Camino.salidas(partida); if (l.length === 1) levanta(l[0][2]);
  if (c.panel) return entraPanel(c, n.tipo); if (!c.suceso) return c.trineo && hayQueMandar() ? abreTrineo(verPlano) : verPlano();
  estado = 'suceso'; plano.cuenta(Camino.suceso(partida, jug.inv, jug.salud), n.tipo, (o) => { const t = o.hace(); S.clic(1700); arma.ajusta(jug.inv.armas); ponMejoras(); return t; }, verPlano, c.trineo ? { t: `Mandar cosas ${casa().a}`, nota: 'En un trineo, además de lo que hagas aquí', hace: (listo) => { if (!hayQueMandar()) return aviso(`No llevas nada que haga falta en ${casa().en}`); $('suceso').hidden = true; abreTrineo((n) => { $('suceso').hidden = false; estado = 'suceso'; if (n) listo('El trineo ya ha salido'); }); } } : null);
}
// --- el trineo que va al sótano -----------------------------------------------------------------
let trasTrineo = null;
const casa = () => R.casa(perfil.sotano); // cómo se llama el sitio donde vives ahora
const hayQueMandar = () => jug.inv.todo.some((o) => !R.rechaza(perfil.sotano, o));
function abreTrineo(fin) { trasTrineo = fin; const c = Contenedor.crea('trineo', [[...R.efectos(perfil.sotano).trineo, 0, 0]]); c.rechaza = (o) => !!R.rechaza(perfil.sotano, o, c); bote = { nombre: `Trineo para ${casa().en}`, objetos: c }; estado = 'envio'; abierto = true; $('panel').hidden = false; panel.trineo(bote); pintaPanel(); }
function mandaTrineo() { const r = R.llega(perfil.sotano, bote.objetos), n = R.lista(r.entran); salva(); panel.cancela(); panel.trineo(null); bote = null; abierto = false; jug.inv.abierto = null; $('panel').hidden = true; S.despertar(); if (n) { S.rebusca(); aviso(`${casa().a.replace(/^./, (x) => x.toUpperCase())}: ${n}`); } trasTrineo(n); }
/** Para las pruebas: del plano a la calle por el primer sitio que haya, parando donde diga `por` (tipos) si se puede. */
function directo(por = ['atajo']) { for (let k = 0; k < 6 && estado !== 'carga'; k++) { if (estado === 'tienda') siguiente(); if (estado === 'envio') siguiente(); if (estado === 'suceso') { $('suceso').hidden = true; verPlano(); } const l = Camino.salidas(partida), s = l.find((x) => por.includes(x[2].tipo)) || l[0]; const r = elige(s[0], s[1]); if (estado === 'carga') return r; } }
/** Las paradas con baldas: la tienda, el armero, el taller, el alijo y lo que guardaban los soldados. */
function entraPanel(c, tipo) { const p = partida; p.sitio = { nombre: c.nombre, panel: c.panel, gratis: c.panel.gratis || 0, rebaja: c.panel.rebaja || 1 }; if (tipo === 'tienda') P.surte(p, jug.inv); else P.surteSitio(p, jug.inv, tipo); estado = 'tienda'; tiendaAbierta(true); }
function tiendaAbierta(si) { bote = null; abierto = si; $('panel').hidden = !si; $('panel').classList.toggle('tienda', si); panel.tienda(si ? partida : null); if (si) pintaPanel(); else panel.cancela(); }
function siguiente() { if (estado === 'envio') return mandaTrineo(); if (estado !== 'tienda') return; S.despertar(); arma.ajusta(jug.inv.armas); ponMejoras(); verPlano(); }
const suelta = () => { tec.clear(); dentro.clear(); if (arma) arma.pulsada = false; tec.apunta = tec.dispara = false; tec.gatillo = 0; };
// Linterna y láser del fusil. El foco existe siempre (a cero) para que encenderlo no recompile nada
const foco = creaFoco(cam); escena.add(cam);
const mLaser = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.015, 0.01), fog: false })); mLaser.visible = false; escena.add(mLaser);
let linterna = 0, laser = false;
const luces = (v) => { linterna = v; S.clic(3000); };
function tickLuces(dt = 1 / 60) {
  const va = arma.obj && arma.cfg.luces && arma.guardada < 0.5, k = tickFoco(foco, dt, linterna && va, arma.dir); if (arma.pist.foco) arma.pist.foco.emissiveIntensity = 7 * k;
  mLaser.visible = false; if (!laser || !va || arma.accion || arma.carrera > 0.4) return;
  const d = arma.dir.clone().transformDirection(cam.matrixWorld), p = mapa.mundo.rayo(jug.ojo, d, 90); let t = p ? p.t : 90; for (const e of enemigos) { const h = e.rayo(jug.ojo, d, t); if (h) t = h.t; }
  if (t < 90) { mLaser.position.copy(jug.ojo).addScaledVector(d, t - 0.015); mLaser.scale.setScalar(0.007 + t * 0.0028); mLaser.visible = true; }
}
/** Si acabas de soltar el ratón con Escape, el navegador no lo devuelve hasta pasado un segundo largo: se vuelve a pedir una vez. */
const capturar = (otra = true) => { if (document.pointerLockElement) return; const p = $('lienzo').requestPointerLock?.(); p?.catch?.(() => { if (otra) setTimeout(() => { if (estado === 'sotano' || estado === 'carga' || (estado === 'juego' && !abierto)) capturar(false); }, 1400); }); };
function pausa() {
  if (estado !== 'juego') return; estado = 'pausa'; suelta(); cerrarPanel(); S.callar();
  $('fin').hidden = true; $('lema').textContent = `En pausa. Ronda ${partida.ronda}, ${euros(partida.dinero)}.`; pintaMonedas(); $('jugar').textContent = 'Seguir'; $('abandonar').hidden = false; $('pinturas').hidden = $('bajar').hidden = true; $('menu').hidden = false; $('hud').hidden = true;
}
/** Fin de la partida. Con `vivo`, solo de la ronda. */
function terminar(vivo, motivo) {
  if (vivo) return superada(); if (estado !== 'juego' && estado !== 'pausa') return; estado = 'fin'; document.exitPointerLock?.(); suelta(); cerrarPanel();
  const p = partida, salvado = R.llega(perfil.sotano, jug.inv.segura), n = paga(p.superadas), bajas = p.bajas + jug.bajas, t = p.tiempo + DURACION - tiempo, reloj = `${Math.floor(t / 60)} min ${Math.floor(t % 60)} s`;
  $('fin').className = 'mal'; $('fin').hidden = false;
  $('fin').innerHTML = `<h2></h2><p></p><p class="gana"></p><p>${reloj} en la calle. ${bajas} ${bajas === 1 ? 'baja' : 'bajas'}. ${p.aciertos + jug.aciertos} de ${p.disparos + jug.disparos} disparos dieron en el blanco.</p>`;
  $('fin').children[0].textContent = p.superadas ? `Has caído en la ronda ${p.ronda}` : 'No has salido'; $('fin').children[1].textContent = motivo; { const l = R.lista(salvado.entran); $('fin').append(Object.assign(document.createElement('p'), { textContent: l ? `De la caja segura ${casa().a}: ${l}.` : jug.inv.segura.some((o) => !o.propio) ? 'Lo que llevabas en la caja segura no hace falta en casa.' : 'Lo que encuentres y metas en la caja segura llega a tu casa aunque no salgas.' })); }
  if (p.superadas) { const f = document.createElement('div'); f.className = 'barra fila'; f.style.width = 24 * Math.max(10, p.superadas) + 'px'; f.innerHTML = `<i style="width:${24 * p.superadas - 2}px"></i>`; $('fin').children[0].after(f); } /* una ventana por ronda */ $('fin').querySelector('.gana').textContent = n ? `${p.superadas} ${p.superadas === 1 ? 'ronda superada' : 'rondas superadas'}: ganas ${n} monedas.` : 'Sin rondas superadas no hay monedas. La primera da 10.';
  setTimeout(() => { if (estado !== 'fin') return; $('lema').textContent = LEMA; $('jugar').textContent = 'Empezar otra partida'; $('abandonar').hidden = true; $('pinturas').hidden = $('bajar').hidden = false; $('menu').hidden = false; $('hud').hidden = true; pintaMonedas(); }, 1600);
}
/** La tienda de pinturas. Al volver, el barrio se queda sin nadie, de fondo del menú. */
function abrePinturas() { if (estado !== 'menu' && estado !== 'fin') return; vaciar(); mLaser.visible = false; estado = 'pinturas'; $('menu').hidden = $('cinta').hidden = true; vestidor.abre(render, entorno.dia, S.clic); }
function cierraPinturas() { if (estado !== 'pinturas') return; vestidor.cierra(); estado = 'menu'; $('fin').hidden = true; $('menu').hidden = false; pintaMonedas(); }
/** El refugio (el sótano o la casa que tengas): se va desde el menú y se sale por su puerta, que lleva a la calle, o con Escape, que vuelve al menú. */
async function abreSotano() {
  if (estado !== 'menu' && estado !== 'fin') return; S.despertar(); S.volumen(vol); S.cascos(false); capturar(); vaciar(); mLaser.visible = false; const era = estado; estado = 'carga'; $('paso').firstElementChild.textContent = `Volviendo ${casa().a}`; avanza(0.6); $('menu').hidden = $('cinta').hidden = true; $('paso').hidden = false; await new Promise((r) => setTimeout(r, 30));
  try { await sotano.abre(render, lente, cierraSotano); estado = 'sotano'; } catch (e) { console.error(e); estado = era; $('menu').hidden = false; aviso('No se ha podido abrir la puerta de casa'); } $('paso').hidden = true; antes = performance.now(); if (estado === 'sotano' && !document.pointerLockElement) capturar();
}
function cierraSotano(calle = false) { if (estado !== 'sotano') return; sotano.cierra(); sinSombra = true; estado = 'menu'; if (calle) return jugar(); document.exitPointerLock?.(); $('fin').hidden = true; $('menu').hidden = false; pintaMonedas(); }
$('bajar').onclick = abreSotano; $('pinturas').onclick = abrePinturas; $('vVolver').onclick = cierraPinturas;
/** Cierra las hojas del menú. */
const hojas = () => { for (const [b, h] of [['verAjustes', 'ajustes'], ['verTeclas', 'teclas']]) { $(h).hidden = true; $(b).setAttribute('aria-expanded', false); } hojaTeclas.cancela(); };
const titulo = fachada($('fachada')); titulo.carga(0.02);
const LEMA = 'Cruza el barrio y sal por el control de la otra punta. Entre ronda y ronda, elige por dónde sigues.';
const pintaMonedas = () => { $('bajar').textContent = R.casa(perfil.sotano).bajar; $('monedas').textContent = `${perfil.monedas} ${perfil.monedas === 1 ? 'moneda' : 'monedas'}`; $('mejor').textContent = perfil.mejor ? `Tu mejor partida: ${perfil.mejor} ${perfil.mejor === 1 ? 'ronda' : 'rondas'}` : ''; };

// --- mochila y botes ------------------------------------------------------------------------
const quieto = () => estado === 'tienda' || estado === 'envio'; // pantallas en las que no corre el tiempo
const pintaPanel = () => { if (!quieto()) { botin.cuadra(); lados = lados.filter((b) => !b.suelo || (b.objetos.length && botin.suelo.includes(b)) || b === bote); if (bote && !lados.includes(bote)) lados.push(bote); for (const b of botin.suelo) if (b.objetos.length && !lados.some((l) => l.suelo) && b.pos.distanceTo(jug.pos) < 2.3) lados.push(b); } panel.pinta(jug, arma, bote, quieto() ? [] : lados); };
/** El montón que tienes a los pies, o uno nuevo. */
/** Va al suelo, a tus pies: se ve caer y ahí se queda. */
const alSuelo = (o) => botin.tira(o);
panel.enlaza({
  aviso, cerrar: () => { if (!quieto()) cerrarPanel(true); }, siguiente,
  /** Tienda: comprar, vender, curarse y cambiar lo que hay. Lo que devuelve P es por qué no se ha podido. */
  compra: (o) => { const m = P.compra(partida, jug.inv, o); if (m) aviso(m); else { S.clic(1900); S.rebusca(); if (o.mejora) ponMejoras(); arma.ajusta(jug.inv.armas); } pintaPanel(); },
  vende: (o) => { arma.anota(); if (P.vende(partida, jug.inv, o)) S.clic(1500); arma.ajusta(jug.inv.armas); pintaPanel(); },
  medico: () => { const c = P.precioMedico(partida, jug.salud); if (!c) aviso('Estás entero'); else if (partida.dinero < c) aviso('No te llega el dinero'); else { partida.dinero -= c; P.cura(jug.salud); S.clic(1900); } pintaPanel(); },
  cambiaGenero: () => { const m = P.cambia(partida, jug.inv); if (m) aviso(m); else S.rebusca(); pintaPanel(); },
  /** Lo que está en uso no se mueve. */
  ocupado: (o) => { const m = jug.cura?.o === o || jug.cura?.carga?.mag === o ? 'Lo estás usando' : arma.accion === 'recarga' && (o === arma.nuevo || o === arma.obj) ? 'Termina primero de recargar' : null; if (m) aviso(m); return !!m; },
  cambia: (bien = true) => { if (bien) { arma.ajusta(jug.inv.armas); S.rebusca(); } if (abierto) pintaPanel(); },
  usar: (o) => { usar(o); pintaPanel(); },
  llena: (caja, uno) => { if (!quieto()) { cargaBalas(caja, uno); return; } const n = jug.inv.llena(caja, uno); if (caja.balas <= 0) jug.inv.saca(caja); if (n) { aviso(n === 1 ? '1 bala al cargador' : `${n} balas a los cargadores`); S.recarga('agarra', 0.8); } else aviso('No llevas cargadores de ese calibre que llenar'); pintaPanel(); },
  otro: (b) => { bote = b; tBusca = 0; S.rebusca(); pintaPanel(); },
  tirar: (o) => { jug.inv.saca(o); const b = alSuelo(o); if (!bote || bote.suelo) bote = b; arma.ajusta(jug.inv.armas); S.rebusca(); pintaPanel(); },
});
/** En la tienda no corre el tiempo: la cura hace efecto al momento. */
function usarYa(o) { const def = OBJETOS[o.id]; let n = 0; while (n < 20 && jug.salud.curar(o, def) && ++n && o.carga > 0); if (!n) return aviso('Ahora no te hace falta'); if (o.carga === undefined || o.carga <= 0) jug.inv.saca(o); S.rebusca(); }
const usar = (o) => { if (quieto()) return usarYa(o); if (arma.accion === 'recarga') aviso('Termina primero con el arma'); else jug.usar(o, aviso); };
/** Meter balas a mano: con una caja y un cargador concretos, o lo que toque. Al acabar uno sigue con el siguiente. */
function cargaBalas(caja = null, uno = null) {
  if (jug.cura) return; if (arma.accion === 'recarga') return aviso('Termina primero con el arma'); const q = uno ? [caja, uno] : jug.inv.porLlenar(caja, arma.cfg?.mag); if (!q || q[1].balas >= capacidad(q[1].id)) return aviso(uno || !jug.inv.todo.some((o) => OBJETOS[o.id].para) ? (uno ? 'Ese cargador ya está lleno' : 'No llevas balas sueltas') : 'No llevas cargadores de ese calibre que llenar');
  const [k, m] = q, tipo = CARGADORES[m.id].arma, n = Math.min(k.balas, capacidad(m.id) - m.balas); arma.cancelar(true); arma.curador.ponCargador(arma.modelo(tipo), tipo); if (abierto) cerrarPanel(true); tec.apunta = false; jug.llena(k, m, gestoCarga(m.id, n), OBJETOS[m.id].nombre.split(',')[0]);
}
function abrirPanel(b = null) { lados = botin.cercanos(b); bote = b; abierto = true; tBusca = 0; suelta(); document.exitPointerLock?.(); $('panel').hidden = false; $('estado').hidden = true; pintaPanel(); S.rebusca(); }
function cerrarPanel(captura = false) { if (abierto) panel.cancela(); abierto = false; bote = null; lados = []; jug.inv.abierto = null; $('panel').hidden = true; $('estado').hidden = false; if (captura) capturar(); }

/** Coge lo que tienes delante en el suelo. */
function coge(o) { if (!botin.coge(o)) { aviso('No cabe'); return; } arma.ajusta(jug.inv.armas); S.rebusca(); aviso(OBJETOS[o.id].nombre.split(',')[0]); }

// --- disparos -------------------------------------------------------------------------------------
/** El dedo en el gatillo. Si el arma aún no puede (acaba de disparar, o la bajas al correr), el tiro se guarda un instante y sale en cuanto pueda. */
function aprieta() { if (arma.enBreve) tec.gatillo = arma.espera > 0 ? Math.min(0.2, arma.cfg.cadencia + 0.03) : 0.4; else disparoJugador(); }
/** ¿Hay pared lisa alrededor de `q`, hasta `r` metros a cada lado? */
function cabeEn(q, n, r) { const u = new V(0, 1, 0).cross(n); if (u.lengthSq() < 0.1) u.set(1, 0, 0); u.normalize(); const w = new V().crossVectors(n, u), m = n.clone().negate(); return [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([a, b]) => { const h = mapa.mundo.rayo(q.clone().addScaledVector(u, a * r).addScaledVector(w, b * r).addScaledVector(n, 0.3), m, 0.6); return h && Math.abs(h.t - 0.3) < 0.13; }); }
/** La sangre que llega a la pared de detrás, y la que cae a la nieve. Solo donde la mancha cabe entera: si asoma por un canto, flotaría. */
function salpica(p, d, k = 1) {
  const h = mapa.mundo.rayo(p.clone().addScaledVector(d, 0.3), d, 3.2); if (h?.caja?.marca) { const q = p.clone().addScaledVector(d, 0.3 + h.t), n = new V(h.nx, h.ny, h.nz), L = [1.15, 0.75, 0.4].map((l) => l * (0.8 + h.t * 0.2) * k).find((l) => cabeEn(q, n, l * 0.4)); if (L) fx.mancha(q, n, L); }
  const a = p.x + d.x * 0.7 + (Math.random() - 0.5) * 0.5, b = p.z + d.z * 0.7 + (Math.random() - 0.5) * 0.5, y = mapa.mundo.suelo(a, b, p.y), l = 0.32 * k; if (p.y - y < 2.4 && [[l, 0], [-l, 0], [0, l], [0, -l]].every(([u, v]) => Math.abs(mapa.mundo.suelo(a + u, b + v, p.y) - y) < 0.015)) luego(0.35, () => fx.mancha({ x: a, y, z: b }, { x: 0, y: 1, z: 0 }, 0.85 * k));
}
/** Culatazo: para cuando se te echan encima o te quedas seco. */
function culatazo() {
  if (jug.cura || !arma.pega()) return; jug.ruido = Math.max(jug.ruido || 0, 7);
  luego(0.13, () => { if (estado !== 'juego' && estado !== 'prueba') return; const o = jug.ojo.clone(), der = new V().setFromMatrixColumn(cam.matrixWorld, 0), pared = mapa.mundo.rayo(o, jug.dir, 1.75), max = pared ? pared.t : 1.75; let m = null;
    for (const [a, b] of [[0, 0], [0.16, 0], [-0.16, 0], [0, -0.16], [0.3, -0.06], [-0.3, -0.06]]) { const d = jug.dir.clone().addScaledVector(der, a); d.y += b; d.normalize(); for (const e of enemigos) { const h = e.rayo(o, d, m ? m.h.t : max); if (h) m = { e, h, d }; } if (m) break; }
    if (m) { const p = o.clone().addScaledVector(m.d, m.h.t); S.impacto(p, 'carne'); jug.sacudir(1.3); if (m.h.zona === 'cabeza') fx.herida(p, m.d, 'brazo'); const v = !m.e.muerto, a = Math.atan2(jug.pos.x - m.e.pos.x, jug.pos.z - m.e.pos.z) - m.e.giro, sigilo = Math.cos(a) < -0.2 && (m.e.visto || 0) < 0.5; /* por la espalda y sin que te haya visto, basta uno; de frente, dos o tres */ if (m.e.herir('torax', sigilo ? 400 : (arma.cfg.fusil ? 50 : 38) + Math.random() * 8, jug.pos, m.d, 2.6) && v) jug.bajas++; else m.e.aturde?.(0.9); }
    else if (pared) { const p = o.clone().addScaledVector(jug.dir, pared.t); S.impacto(p, pared.caja?.mat || 'nieve'); jug.sacudir(1); } });
}
function disparoJugador(nuevo = true) {
  if (!arma.disparar(nuevo)) return false; const R = arma.cfg, sorda = !!R.silenciada; CARTUCHERA[R.fusil ? 'fusil' : 'pistola'] = R.mag;
  jug.disparos++; sorda ? S.disparoSordo() : R.son ? S.disparoDe(R.son) : S.disparo();
  const disp = (1 - arma.mira) * R.abre + (R.precision ?? 0.0014) + Math.max(0, arma.dispersion - 0.35) * 0.006 * (1 - arma.mira * 0.4) + Math.min(0.03, jug.vel * 0.0032) * (1 - arma.mira * 0.5) + (jug.suelo ? 0 : 0.03) + jug.salud.temblor * 0.006 + jug.agobio * 0.004 * (1 - jug.firme);
  const der = new V().setFromMatrixColumn(cam.matrixWorld, 0), arr = new V().setFromMatrixColumn(cam.matrixWorld, 1);
  const recto = arma.dir.clone().transformDirection(cam.matrixWorld); // hacia donde apunta el cañón, no el centro de la pantalla
  const o = jug.ojo.clone(), dados = new Set(); let dc = null, lejos = 0; for (let i = 0; i < (R.perdigones || 1); i++) { // una bala, o las nueve postas del cartucho
  const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * disp, d = recto.clone().addScaledVector(der, Math.cos(a) * r).addScaledVector(arr, Math.sin(a) * r).normalize();
  const boca = cam.localToWorld(arma.enMundo(arma.pist.boca)); if (!i) { fx.fogonazo(boca, recto, R.fuego.luz, R.fuego.chispas); jug.tiro(R.patada.ojo); }
  const max = sigue(mapa.mundo, o, d, { pasa: R.pasa,
    blanco: (a, v, tope, ya) => { let m = null; for (const e of enemigos) { if (ya.has(e)) continue; const h = e.rayo(a, v, m ? m.h.t : tope); if (h) m = { e, h }; } return m; },
    da: ({ e, h }, p, v, f) => {
      if (!dados.size) { jug.aciertos++; S.impacto(p, h.zona === 'cabeza' ? 'cabeza' : 'carne', p.distanceTo(o)); } const c = h.carne || p, vivo = !e.muerto; if (!dados.has(e) || i % 3 === 0) { fx.herida(c, v, h.zona, !!R.perdigones); salpica(c, v, h.zona === 'cabeza' ? 1.3 : 1); } dados.add(e); const l = p.distanceTo(o);
      if (e.herir(h.zona, f * (Math.max(R.dano * 0.4, R.dano - Math.max(0, l - R.pierde[0]) * R.pierde[1]) * P.efecto(partida, R.fusil ? 'canon' : 'corredera') + Math.random() * (R.perdigones ? 3 : 10)), jug.pos, v, R.perdigones ? 1.7 : R.fusil ? 1.1 : 0.8) && vivo) { jug.bajas++; salpica(c, v, 1.5); } },
    choca: (p, n, mat, v, caja, f, sale) => { const m = mat ?? S.suelo(p); if (!sale || f > 0.3) fx.choque(p, n, m, v); if (caja?.marca) fx.agujero(p, n, m); if (i < 2 && !sale) S.impacto(p, m, p.distanceTo(o)); },
    tramo: (a, b, n) => { if (!n) { if (i < 3 && a.distanceTo(b) > 8) fx.trazadora(boca, b, sorda ? 0.16 : R.perdigones ? 0.2 : 0.34); } else if (!R.perdigones && a.distanceTo(b) > 0.6) { fx.trazas.lanza(a, new V().subVectors(b, a).normalize(), a.distanceTo(b), { brillo: 0.35, vel: 300 }); if (n === 1 && Math.random() < 0.8) S.rebote(a); } } });
  if (max > lejos) { lejos = max; dc = d; }
  }
  const k = 1 - arma.mira * 0.3, sube = R.sube * arma.temple * (0.92 + Math.random() * 0.16) * k * (1 + jug.salud.temblor * 0.4); jug.retrocede(sube, ((Math.random() - 0.5) * (R.fusil ? 0.005 : 0.009) - R.patada.lado * 0.2) * arma.temple * k, R.cadencia); // hacia arriba siempre lo mismo; de lado, cada arma tira un poco hacia donde tira
  for (const e of enemigos) { e.oir(jug.pos, R.oido); if (e.muerto || dados.has(e)) continue; const w = e.ojo().sub(o), t = w.dot(dc); if (t > 0 && t < lejos + 1.5) { const c = w.addScaledVector(dc, -t).length(); if (c < 1.8) e.susto(c, jug.pos); } } // las balas que pasan cerca los agachan
  return true;
}

/** La vaina sale por la ventana del arma cuando el cerrojo la abre (arma.js), o al tirar de la bomba en la escopeta. */
function sueltaVaina() {
  const R = arma.cfg, der = new V().setFromMatrixColumn(cam.matrixWorld, 0), arr = new V().setFromMatrixColumn(cam.matrixWorld, 1), f = arma.dir.clone().transformDirection(cam.matrixWorld), [a, b, c] = R.vaina.v, z = () => 0.85 + Math.random() * 0.3;
  fx.casquillo(cam.localToWorld(arma.enMundo(arma.pist.expulsion)), der.multiplyScalar(a * z()).addScaledVector(arr, b * z()).addScaledVector(f, c * z()).add(new V(jug.vx, 0, jug.vz)), R.vaina.tipo, f);
}

/** Bala enemiga contra el jugador: cabeza, tronco y piernas donde están de verdad, también al asomarse o agacharse. */
function golpeJugador(o, d, max) {
  const J = jug.ojo, P = jug.pos, cad = P.y + jug.alto * 0.52, u = new V(), w = new V(); let r = null;
  const cap = (ax, ay, az, bx, by, bz, rad, z) => { u.set(bx - ax, by - ay, bz - az); w.set(o.x - ax, o.y - ay, o.z - az); const B = d.dot(u), C = u.dot(u), D = d.dot(w), E = u.dot(w), den = C - B * B; const s = Math.max(0, Math.min(1, den > 1e-8 ? (E - B * D) / den : 0)), t = B * s - D; if (t < 0 || t > max || (r && t > r.t)) return; const px = o.x + d.x * t - ax - u.x * s, py = o.y + d.y * t - ay - u.y * s, pz = o.z + d.z * t - az - u.z * s, q = px * px + py * py + pz * pz; if (q < rad * rad) r = { t, zona: z(s, px * d.z - pz * d.x) }; };
  cap(J.x, J.y - 0.06, J.z, J.x, J.y + 0.04, J.z, 0.115, () => 'cabeza');
  cap(P.x, cad, P.z, J.x, J.y - 0.3, J.z, 0.235, (s, l) => (Math.abs(l) > 0.165 ? (l > 0 ? 'brazoD' : 'brazoI') : s > 0.42 ? 'torax' : 'abdomen'));
  cap(P.x, P.y + 0.1, P.z, P.x, cad, P.z, 0.15, (s, l) => (l > 0 ? 'piernaD' : 'piernaI')); return r;
}
const herirJugador = (zona, dano, causa, dir) => { jug.salud.danar(zona, dano * jug.inv.frena(zona), causa); jug.dolor = 1; lente.golpe = 1; jug.sacudir(2.4); S.herida(); jug.cabeceo += (Math.random() - 0.3) * 0.05; jug.giro += (Math.random() - 0.5) * 0.06; };
const tareas = []; // cosas para dentro de un rato, con el reloj del juego y no el del ordenador
const luego = (t, f) => tareas.push({ t, f });
const api = {
  get enemigos() { return enemigos; }, get jugador() { return jug; },
  /** Bala de verdad: sale por la boca del fusil con el desvío que le toque y da en lo primero que encuentre. */
  disparoEnemigo(e, l, d, s, dano = null) {
    const o = e.boca(), a = Math.random() * 6.283, r = s * Math.sqrt(-2 * Math.log(1 - Math.random() * 0.985)), der = new V(-d.z, 0, d.x).normalize(), arr = new V().crossVectors(der, d), f = d.clone().addScaledVector(der, Math.cos(a) * r).addScaledVector(arr, Math.sin(a) * r * 0.8).normalize();
    const A = e.trae; A.pistola ? S.disparo(o, l) : S.disparoFusil(o, l); fx.fogonazo(o, f, A.fogonazo); const h = mapa.mundo.rayo(o, f, 160, true), max = h ? h.t : 160, g = golpeJugador(o, f, max), p = o.clone().addScaledVector(f, g ? g.t : max);
    const llega = fx.trazas.lanza(o, f, g ? g.t : max, { brillo: dano ? 1.5 : 1 }); // de la boca del fusil a donde ha dado de verdad
    if (h && !g && h.nx * f.x + h.ny * f.y + h.nz * f.z > -0.42 && Math.random() < 0.55) { const k = 2 * (h.nx * f.x + h.ny * f.y + h.nz * f.z), q = () => (Math.random() - 0.5) * 0.22, R = new V(f.x - h.nx * k * 0.8 + q(), f.y - h.ny * k * 0.8 + q(), f.z - h.nz * k * 0.8 + q()).normalize(), s = p.clone().addScaledVector(R, 0.05), w = mapa.mundo.rayo(s, R, 55, true); fx.trazas.lanza(s, R, w ? w.t : 55, { brillo: 0.6, retraso: llega, vel: 280 }); } // si da de refilón, rebota
    if (g) { if (estado !== 'fin') herirJugador(g.zona, dano ? dano[0] + Math.random() * (dano[1] - dano[0]) : Math.max(A.dano[2], A.dano[0] + Math.random() * (A.dano[1] - A.dano[0]) - Math.max(0, g.t - A.pierde[0]) * A.pierde[1]), dano ? 'un francotirador' : 'un disparo'); return; }
    const w = new V().subVectors(jug.ojo, o), t = w.dot(f); if (t > 0 && t < max + 1) { const c = w.addScaledVector(f, -t).length(); if (c < 2.2) luego(t / 700, () => { S.silbido(); S.chasca(1 - c / 2.6); jug.agobia((2.4 - c) * (A.pistola ? 0.13 : 0.19)); }); }
    if (h) { const n = { x: h.nx, y: h.ny, z: h.nz }, m = h.caja ? h.caja.mat || 'hormigon' : S.suelo(p); if (p.distanceTo(jug.ojo) < 60) { fx.choque(p, n, m, f); S.impacto(p, m); } if (h.caja?.marca) fx.agujero(p, n, m); }
  },
  /** Lo que se dicen, a voces o por radio (voces.js). */
  voz(e, k, radio) { voces.avisa(e, k, radio); },
  /** Una escuadra pide ayuda: las demás tardan unos segundos en ponerse en marcha. */
  refuerzo(q) { for (const o of escuadras) if (o !== q && o.vivos.length) luego(5 + Math.random() * 5, () => { if (q.contacto) o.acude(q); }); },
  granada(e, T, vale, ciega) { return lanza(e, T, vale, ciega); },
};

// --- granadas ------------------------------------------------------------------------------------------
let granadas = [];
const blando = (p) => (S.pisado(p) === 'nieve' && p.y < 0.2 ? 1 : 0);
/** Busca un arco que no choque con nada de camino y ensaya el vuelo entero, botes incluidos: solo se tira si acaba donde tiene que acabar. T = a dónde (con su altura: su piso).
 *  `vale(p)` = en una escalera: tiro corto y raso, con la mecha ya empezada, y solo si donde acaba de rodar les conviene. */
function lanza(e, T, vale = null, ciega = false) {
  const dentro = !!vale, m = mapa.mundo, o = new V(e.pos.x, e.pos.y + 1.75, e.pos.z), x = T.x - o.x, z = T.z - o.z, l = Math.hypot(x, z) * 0.9, mecha = (dentro ? 2.3 : 3.6) - (ciega && !dentro ? 1.1 : 0); if (!cabe(m, o)) return false;
  for (const t of dentro ? [0.35, 0.5, 0.7, 0.9] : [1.1, 1.4, 1.8]) {
    if (l / t >= 21) continue; const v = new V((x / t) * 0.9, (T.y + 0.1 - o.y + 4.9 * t * t) / t, (z / t) * 0.9), a = o.clone(), b = new V(); let bien = true;
    for (let i = 1; bien && i <= 8; i++) { const k = (i / 8) * t * 0.92; b.set(o.x + v.x * k, o.y + v.y * k - 4.9 * k * k, o.z + v.z * k); bien = m.libre(a, b, true); a.copy(b); } if (!bien) continue; // de un vistazo: ni paredes, ni losas, ni barandillas
    const p = ensaya(m, o, v, mecha, blando); if (!(dentro ? vale(new V(p.x, p.y, p.z)) : Math.hypot(p.x - T.x, p.z - T.z) < 6 && Math.abs(p.y - T.y) < 1.3 && (ciega || Math.hypot(p.x - o.x, p.z - o.z) > 7))) continue;
    const g = crearGranada(ciega); g.position.copy(o); escena.add(g); granadas.push({ m: g, p: g.position, v, ciega, t: mecha }); S.espoleta(o); return true;
  } return false;
}
function tickGranadas(dt) {
  for (const g of granadas) {
    g.t -= dt; const p = g.p; g.oida = (g.oida || 0) - dt; vuela(mapa.mundo, g, dt, (q, k) => { if (g.oida > 0) return; g.oida = 0.07; S.granadaCae(q, k, g.ciega); }, blando); g.m.rotation.x += g.v.length() * dt * 3; g.m.rotation.z += g.v.length() * dt * 2;
    if (g.t <= 0) { escena.remove(g.m); g.ciega ? ciega(p.clone()) : revienta(p.clone()); }
  } granadas = granadas.filter((g) => g.t > 0);
}
/** La cegadora. Cuenta lo cerca que está, si la miras y si hay algo en medio; de espaldas o tras un muro casi no te hace nada. */
function ciega(p) {
  const d = p.distanceTo(jug.ojo); fx.destello(p); p.y += alza(mapa.mundo, p, 0.2); let k = 0; if (estado !== 'fin' && mapa.mundo.libre(p, jug.ojo)) { const mira = p.clone().sub(jug.ojo).normalize().dot(jug.dir), m = THREE.MathUtils.smoothstep(mira, -0.35, 0.62); k = Math.min(1, Math.max(0, 1.25 - d / 20)) * (0.16 + 0.84 * m); }
  S.cegadora(p, d, Math.max(k, d < 9 ? 0.35 * (1 - d / 9) : 0)); lente.ciega = Math.max(lente.ciega || 0, k * 1.35); jug.sacudir(k * 3);
  for (const e of enemigos) { const q = e.ojo(), l = q.distanceTo(p); if (!e.muerto && l < 14 && Math.cos(Math.atan2(p.x - e.pos.x, p.z - e.pos.z) - e.giro) > 0.1 && mapa.mundo.libre(p, q)) e.ciega(2.6 * (1 - l / 18)); }
}
function revienta(p) {
  const d = p.distanceTo(jug.ojo); fx.explosion(p); S.explosion(p, d); p.y += alza(mapa.mundo, p, 0.25); /* sin meterla en la losa de arriba: heriría al otro lado */ jug.sacudir(Math.max(0, 7 - d * 0.25)); lente.golpe = Math.max(lente.golpe || 0, 1 - d / 14); const f = (x) => Math.max(0, 1 - x / 8.5) ** 1.4;
  if (d < 8.5 && estado !== 'fin' && [jug.ojo, new V(jug.pos.x, jug.pos.y + 0.7, jug.pos.z)].some((q) => mapa.mundo.libre(p, q))) { const k = f(d); for (const [z, n] of [['piernaI', 48], ['piernaD', 48], ['abdomen', 62], ['torax', 66], ['brazoI', 36], ['brazoD', 36]]) if (Math.random() < 0.4 + k) herirJugador(z, n * k, 'una granada'); }
  for (const e of enemigos) { const q = e.pos.distanceTo(p); if (!e.muerto && q < 7 && mapa.mundo.libre(p, e.ojo())) e.herir('torax', 130 * f(q), null); }
}

// --- entrada -----------------------------------------------------------------------------------------
addEventListener('keydown', (e) => {
  if (estado === 'pinturas') { if (e.code === 'Escape') cierraPinturas(); return; }
  if (estado === 'plano') return plano.tecla(e);
  if (estado === 'sotano') { const a = C.de(e.code); if (a || ['Tab', 'Space'].includes(e.code)) e.preventDefault(); if (e.code === 'Escape') cierraSotano(); else if (a && !e.repeat) { dentro.set(e.code, a); sotano.pulsaTecla(a); } return; }
  if (quieto()) { if (e.code === 'Tab') e.preventDefault(); else if (!e.repeat && e.code !== 'Escape') panel.tecla({ code: C.de(e.code) }); return; }
  if (estado !== 'juego') return;
  const a = e.code === 'Escape' ? 'Escape' : C.de(e.code); if (a || ['Tab', 'Space'].includes(e.code) || (e.ctrlKey && (e.code !== 'KeyR' || C.hay(/^Control/)))) e.preventDefault();
  if (a && !e.repeat) entra(a, e.code);
});
/** Se ha pulsado algo que hace la acción `a` (con el nombre de su tecla de fábrica); `f` es la tecla o el botón de verdad. */
function entra(a, f) {
  if (a === 'KeyP') $('marca').hidden = !$('marca').hidden;
  if (a === 'Tab') { abierto ? cerrarPanel(true) : abrirPanel(); return; }
  if (a === 'KeyF') { if (abierto) cerrarPanel(true); else { const m = botin.mira(); if (m?.o) coge(m.o); else if (m) abrirPanel(m.b); } return; }
  if (abierto) { panel.tecla({ code: a }); return; }
  if (a === 'Escape') { pausa(); return; }
  dentro.set(f, a); tec.add(a);
  if (a === 'Dispara' && !jug.cura) { tec.dispara = true; aprieta(); } if (a === 'Apunta') tec.apunta = true;
  if (a === 'Space') tec.salta = true;
  if (a === 'KeyH') culatazo();
  if (a === 'KeyR' && !jug.cura) { if (arma.deprisa()) { aviso('Recarga rápida: el cargador cae al suelo'); return; } const m = arma.recargar(jug.inv.aMano); if (m) aviso(m); }
  const nu = /^Digit(\d)$/.exec(a)?.[1], ar = ['1', '2', '3'].indexOf(nu), ra = TECLAS.indexOf(nu);
  if (ar >= 0 && !jug.cura && arma.cambiar(jug.inv.armas[ar])) tec.dispara = false;
  if (ra >= 0 && jug.inv.rapido[ra] && !jug.cura) { const o = jug.inv.del(jug.inv.rapido[ra]); if (o) usar(o); else aviso(`No te queda: ${OBJETOS[jug.inv.rapido[ra]].nombre.toLowerCase()}`); }
  if (jug.cura?.carga && ['Dispara', 'KeyR', 'KeyG', 'ShiftLeft', 'Apunta'].includes(a)) jug.cura.carga.para = true; else if (a === 'KeyG') cargaBalas(); // cualquier cosa urgente corta la carga con la bala que lleves entre los dedos
  if (a === 'KeyB') { const m = arma.modo(); if (m) aviso(m); }
  if (a === 'KeyV') aumenta();
  if (a === 'KeyL' && arma.cfg.luces) luces(linterna ? 0 : 1);
  if (a === 'KeyK' && arma.cfg.luces) { laser = !laser; S.clic(3000); }
  if (a === 'KeyT' && !jug.cura && arma.inspeccionar()) arma.pulsada = true;
}
/** Se ha soltado. Si la misma acción sigue pulsada con su otra tecla, continúa. */
function sale(f) { const a = dentro.get(f); if (!a) return; dentro.delete(f); if ([...dentro.values()].includes(a)) return; if (estado === 'sotano') sotano.sueltaTecla(a); tec.delete(a); if (a === 'Dispara') tec.dispara = false; if (a === 'Apunta') tec.apunta = false; if (a === 'KeyT') arma.pulsada = false; }
addEventListener('keyup', (e) => sale(e.code));
const aumenta = (n) => { const a = arma.gira(n); if (a) aviso(`${a.toFixed(1).replace('.0', '').replace('.', ',')}×`); };
let tRueda = 0; addEventListener('wheel', (e) => { if (estado !== 'juego' || abierto) return; if (tec.apunta && arma.cfg.optica) aumenta(-Math.sign(e.deltaY)); else if (e.deltaY) { const f = e.deltaY < 0 ? 'RuedaArriba' : 'RuedaAbajo', a = C.de(f), t = performance.now(); if (!a || (a !== 'Space' && t - tRueda < 140)) return; tRueda = t; entra(a, f); sale(f); } }, { passive: true }); // de fábrica la rueda salta, para encadenar; apuntando con la óptica, mueve el aumento. Lo demás, una vez por giro
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && ((estado === 'juego' && !abierto) || estado === 'sotano') && document.pointerLockElement) raton.mueve(e); });
addEventListener('mousedown', (e) => {
  if (estado === 'sotano') { if (!document.pointerLockElement) capturar(); return; } if (estado !== 'juego') return; if (e.button > 2) e.preventDefault(); if (abierto && e.button < 3) return; // con el inventario abierto, los clics son suyos
  if (!abierto && !document.pointerLockElement) { capturar(); return; }
  const f = 'Mouse' + e.button, a = C.de(f); if (e.button) e.preventDefault(); if (a) entra(a, f);
});
addEventListener('mouseup', (e) => { if (e.button > 2) e.preventDefault(); /* si no, el navegador va a la página anterior */ sale('Mouse' + e.button); });
addEventListener('beforeunload', (e) => { if (estado === 'juego' && C.hay(/^Control/)) e.preventDefault(); }); // con Ctrl en uso, Ctrl+W cerraría la pestaña en plena partida
hojaTeclas.monta($('teclas')); C.escucha(() => { $('accion').firstElementChild.textContent = C.rotulo('KeyF'); $('accion').firstElementChild.hidden = !C.rotulo('KeyF'); const o = C.rotulo('KeyO'); $('pideSalida').textContent = o ? `Mantén ${o} para ver el tiempo y la salida` : 'El tiempo y la salida no tienen tecla: ponla en Controles'; });
addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('pointerlockchange', () => { raton.empieza(); if (!document.pointerLockElement && estado === 'juego' && !abierto) pausa(); if (!document.pointerLockElement && estado === 'sotano') cierraSotano(); });
addEventListener('blur', () => { if (estado === 'juego' && !abierto) pausa(); else { suelta(); sotano.sueltaTodo(); } });
for (const [b, h] of [['verAjustes', 'ajustes'], ['verTeclas', 'teclas']]) $(b).onclick = () => { const ver = $(h).hidden; hojas(); $(h).hidden = !ver; $(b).setAttribute('aria-expanded', ver); };
$('nevada').onchange = (e) => { fx.nieve.pon(+e.target.value); guardar('nevada', e.target.value); }; $('suaviza').onchange = (e) => { lente.suave.pon(+e.target.value); guardar('suaviza', e.target.value); }; $('oclusion').onchange = (e) => { lente.sombrea(+e.target.value); guardar('oclusion', e.target.value); };
$('luces').onchange = (e) => { lente.ilumina(e.target.value === '1'); guardar('luces', e.target.value); }; $('resplandor').onchange = (e) => { lente.re.nivel = +e.target.value; guardar('resplandor', e.target.value); };
$('jugar').onclick = jugar; $('abandonar').onclick = () => { estado = 'juego'; terminar(false, 'Has abandonado la partida.'); };
const ponerCamara = (v) => { lente.fuerza = v; if (jug) jug.efecto = v; };
$('camara').oninput = (e) => { ponerCamara(+e.target.value); guardar('camara', e.target.value); };
$('escala').onchange = (e) => { ritmo.fija(+e.target.value); guardar('escala', e.target.value); };
$('sens').oninput = (e) => { sens = +e.target.value; guardar('sens', sens); }; $('vol').oninput = (e) => { vol = +e.target.value; guardar('vol', vol); S.volumen(vol); };

// --- bucle ----------------------------------------------------------------------------------------------
const RUMBOS = ['norte', 'noroeste', 'oeste', 'suroeste', 'sur', 'sureste', 'este', 'noreste'];
let ocupadoAntes = false;
function tickEnemigos(dt) {
  for (let i = 0; i < tareas.length; i++) if ((tareas[i].t -= dt) <= 0) tareas.splice(i--, 1)[0].f();
  // te oyen recargar o curarte: es el momento de apretar
  const oc = arma.accion === 'recarga' || !!jug.cura; if (oc && !ocupadoAntes) for (const e of enemigos) if (!e.muerto && e.esc.estado === 'combate' && e.pos.distanceTo(jug.pos) < 22) e.esc.oportunidad = e.esc.t; ocupadoAntes = oc;
  for (const q of escuadras) q.tick(dt); for (const e of enemigos) e.tick(dt, jug, api); S.cascos(jug.inv.equipo.auriculares); voces.tick(dt, escuadras, enemigos, jug, mapa.mundo); tickGranadas(dt);
}
/** La luz que le da a lo que llevas en las manos: la de la calle donde estás o, bajo techo, la de una bombilla. */
const mano = { c: [0, 0, 0], d: [0, 1, 0] };
/** Mientras curas, recargas o metes balas miras de cerca: la vista se hace a la penumbra y las manos no son una mancha negra. */
const CERCA = [0.5, 0.5, 0.52]; function luzMano() { const m = luzSitio(), w = Math.max(arma.curador?.w || 0, arma.accion === 'recarga' ? 0.55 : 0); if (w > 0) { m.c = m.c.map((x, i) => x + Math.max(0, CERCA[i] - x) * w); m.d = [m.d[0] * (1 - w * 0.5), Math.max(m.d[1], 0.8 * w), m.d[2] * (1 - w * 0.5) + 0.35 * w]; } return m; }
function luzSitio() { if (luz < 1) { mano.c = [0.5, 0.36, 0.22]; mano.d = [0.25, 0.9, 0.2]; return mano; } const q = luzEn(jug.pos.x, jug.pos.z), k = q.l / (q.l + 0.12); mano.c = [0.075 + q.c[0] * 0.9, 0.1 + q.c[1] * 0.9, 0.16 + q.c[2] * 0.9]; mano.d = [q.d[0] * k + 0.6 * (1 - k), q.d[1] * k + 0.6 * (1 - k), q.d[2] * k + 0.5 * (1 - k)]; return mano; }
function pasoJuego(dt) {
  if (!(dt > 1e-4)) return; // dos fotogramas en el mismo instante: sin tiempo no hay velocidades (0/0) y la cámara se quedaba sin posición
  tiempo -= dt; jug.dolor = Math.max(0, jug.dolor - dt * 1.8); lente.agobio = jug.agobio;
  { const [x, y] = raton.toma(); dx += x; dy += y; }
  if (!arma.libre) jug.mirar(dx, dy, 0.0021 * sens * (1 - arma.mira * 0.35) * (1 + arma.mira * (arma.zoomA ** -0.8 - 1))); jug.tick(dt, tec, arma, aviso); jug.camara(cam, arma.camA);
  if (jug.ruido) for (const e of enemigos) e.oir(jug.pos, jug.ruido);
  const pared = !arma.accion && mapa.mundo.rayo(jug.ojo, jug.dir, arma.cfg.largo);
  if (Math.random() < 0.15) luz = isFinite(mapa.mundo.techo(jug.pos.x, jug.pos.z, jug.pos.y, 1.6)) ? 0.3 : 1;
  arma.tick(dt, { expulsa: sueltaVaina, gatillo: tec.dispara || tec.gatillo > 0, desvio: jug.desvio, acel: jug.acel, vy: jug.vy, lado: jug.lado, vGiro: jug.vGiro, deLado: jug.vx * Math.cos(jug.giro) - jug.vz * Math.sin(jug.giro), cansancio: 1 - jug.aire / 100, lz: luzMano(), fovMundo: cam.fov, camQ: cam.quaternion, camP: cam.position, luz, sueltaT: !tec.has('KeyT'), sueltaCargador: alSuelo, caeCargador: (o, p, v) => botin.cae(o, cam.localToWorld(p), v.applyQuaternion(cam.quaternion).add(new V(jug.vx, 0, jug.vz))), apuntando: tec.apunta && !jug.cura, corriendo: jug.corriendo, vel: jug.vel, fase: jug.fase, dx, dy, temblor: jug.salud.temblor + (jug.sinAire ? 0.8 : 0) + jug.agobio * 0.7, firme: jug.firme, pared: !!pared?.caja, oculta: jug.cura ? abierto || jug.cura.def.tiempo - jug.cura.t > 0.28 : abierto && !arma.accion && !arma.pide && !arma.sacando, cura: jug.cura, /* con el inventario abierto, lo que tengas a medias sigue hasta el final y entonces se baja el arma */ aspecto: cam.aspect, aviso });
  if (tec.gatillo > 0) { if (abierto || jug.cura || arma.accion) tec.gatillo = 0; else if (arma.enBreve) tec.gatillo -= dt; else { tec.gatillo = 0; disparoJugador(); } }
  if (tec.dispara && arma.auto && !abierto && !jug.cura) disparoJugador(false); tickLuces(dt);
  dx = dy = 0; tickEnemigos(dt); zona?.tick(dt, jug); if (botin.tick(dt, arma.accion === 'recarga')) sinSombra = true;

  if (jug.llenado) { const l = jug.llenado; jug.llenado = null; if (!l.para) { const q = jug.inv.porLlenar(l.caja.balas > 0 ? l.caja : null, l.mag.id); if (q && q[1].id === l.mag.id) cargaBalas(...q); } if (abierto) pintaPanel(); }
  let prog = jug.cura ? [jug.cura.def.nombre + (jug.cura.carga ? `: ${jug.cura.carga.mag.balas} de ${capacidad(jug.cura.carga.mag.id)}` : ''), jug.cura.t / jug.cura.def.tiempo] : null;
  const s = activas.find((a) => Math.hypot(a.pos.x - jug.pos.x, a.pos.z - jug.pos.z) < a.r);
  if (s) { tSalida += dt; prog ??= [`Saliendo por ${s.nombre}`, tSalida / 6]; if (tSalida >= 6) return terminar(true); } else tSalida = 0;
  const falta = abierto && bote?.objetos.find((o) => o.visto === false); if (falta) { tBusca += dt; if (tBusca > 0.75) { tBusca = 0; falta.visto = true; S.rebusca(); pintaPanel(); } }
  if (abierto && (jug.dolor > 0.9 || jug.cura)) { tPanel += dt; if (tPanel > 0.25) { tPanel = 0; pintaPanel(); } }
  const b = !abierto && !jug.cura && !arma.accion ? botin.mira() : null, t = Math.max(0, tiempo);
  const lista = tec.has('KeyO') && { reloj: `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, lista: activas.map((a) => { const x = a.pos.x - jug.pos.x, z = a.pos.z - jug.pos.z; return { nombre: a.nombre, dist: Math.round(Math.hypot(x, z)), rumbo: RUMBOS[(Math.round(Math.atan2(-x, -z) / (Math.PI / 4)) + 8) % 8] }; }) };
  hud(jug, arma, { accion: b && (b.o ? `Coger: ${OBJETOS[b.o.id].nombre.split(',')[0]}` : `${b.b.objetos.length ? 'Registrar' : 'Vacío'}: ${b.b.nombre}`), punto: !!b, progreso: prog, salidas: lista, zona: zona?.estado });
  if (jug.salud.muerto) return terminar(false, `Te ha matado ${jug.salud.causa} (${jug.salud.zonaMortal.toLowerCase()}).`);
  if (tiempo <= 0) terminar(false, 'Se ha acabado el tiempo.');
}
const copos = { antes: (h, camT, altoT) => { copos.a = fx.uNieve.alto.value; fx.uNieve.alto.value = h; { const u = fx.nieve.u; copos.n = [u.asp.value, u.px.value]; u.asp.value = 1; u.px.value = 1 / h; } mapa.tubo(true, camT, altoT); const v = arma.visor, c = cam.position; copos.e = enemigos.filter((e) => { if (!e.raiz.visible) return false; const x = e.pos.x - c.x, y = e.pos.y + 0.9 - c.y, z = e.pos.z - c.z, l = Math.hypot(x, y, z); return l > 3 && Math.acos(Math.min(1, (x * v.eje.x + y * v.eje.y + z * v.eje.z) / l)) - 1.4 / l > v.cono; }); for (const e of copos.e) e.raiz.visible = false; copos.q = fx.casq.filter((q) => q.m.visible && q.m.position.distanceToSquared(c) < 2.2); for (const q of copos.q) q.m.visible = false; }, despues: () => { fx.uNieve.alto.value = copos.a; [fx.nieve.u.asp.value, fx.nieve.u.px.value] = copos.n; mapa.tubo(false); for (const e of copos.e) e.raiz.visible = true; for (const q of copos.q) q.m.visible = true; } }; // lo que cambia mientras se pinta por el tubo: tamaño de la nieve, árboles, soldados y los casquillos que pasan junto a la cara
/** Frío de la cámara: el vaho sigue la respiración, y las gotas solo caen al aire libre, más si miras hacia arriba. */
let tCielo = 0, alAire = 1;
function frioEn(dt, con) {
  const f = lente.frio; f.x = lente.fuerza; if ((tCielo -= dt) <= 0) { tCielo = 0.5; alAire = mapa.mundo.rayo(cam.position, new V(0, 1, 0), 14) ? 0 : 1; }
  const q = con ? (jug.resp / (Math.PI * 2)) % 1 : 0.95, can = con ? 1 - jug.aire / 100 : 0; f.y = q; f.z += ((con ? 0.55 + can * 0.45 : 0) * lente.fuerza - f.z) * Math.min(1, dt * 2); f.w += (alAire * (0.45 + 0.55 * Math.max(0, Math.sin(cam.rotation.x))) * lente.fuerza - f.w) * Math.min(1, dt * 0.7);
}
const tapados = []; // soldados que no se ven en esta imagen: no se dibujan, pero siguen dando sombra
let tPanel = 0, antes = performance.now(), tMenu = 0;
function dibujar(dt) {
  const c = cam.position, conMira = (estado === 'juego' || estado === 'prueba') && arma.visor; mapa.tick(cam, dt, conMira || null, lente.rt.height);
  boveda.position.copy(c); if (estado !== 'pausa') AIRE.viento.value.set(AIRE.viento.value.x + dt * 0.55, 0, AIRE.viento.value.z + dt * 0.28); /* los bancos de niebla van con el viento */
  // el barrio no se mueve: las sombras se rehacen solo al avanzar 7 m (o cada dos fotogramas si hay enemigos cerca)
  const st = sol.target.position; if (Math.hypot(c.x - st.x, c.z - st.z) > 7 || sinSombra) { st.set(Math.round(c.x), 0, Math.round(c.z)); sol.position.copy(st).add(DESDE); render.shadowMap.needsUpdate = true; sinSombra = false; }
  else if ((par = !par) && (granadas.length || enemigos.some((e) => (!e.muerto || e.tMuerte < 4) && Math.hypot(e.pos.x - c.x, e.pos.z - c.z) < 58 && ((e.pos.x - c.x) * -Math.sin(jug.cGiro) + (e.pos.z - c.z) * -Math.cos(jug.cGiro) > -6)))) render.shadowMap.needsUpdate = true;
  if (estado !== 'pausa') { for (const a of activas) if (estado !== 'menu') fx.bengala(a.pos, dt); fx.asp = cam.aspect; fx.tick(dt, c, lente.rt.height, (x, z, y) => mapa.mundo.suelo(x, z, y)); }
  const con0 = (estado === 'juego' || estado === 'prueba') && arma.obj, f = estado === 'juego' || estado === 'prueba' ? 76 - arma.mira * ((arma.cfg.fusil ? 23 : 16) + jug.firme * 5) + Math.min(6, Math.max(0, jug.vel - 3.5) * 1.6) : 62; fov += (f - fov) * (1 - Math.exp(-11 * dt)); { const v = fov + (con0 ? arma.k.z.x * 26 * jug.efecto : 0); if (Math.abs(cam.fov - v) > 0.01) { cam.fov = v; cam.updateProjectionMatrix(); } } // al disparar la imagen se abre medio grado
  const con = estado === 'juego' || estado === 'prueba'; aireFoco(foco, cam); frioEn(dt, con); destellos.tick(enemigos, cam, performance.now() / 1000); tapados.length = 0; for (const e of enemigos) if (e.raiz.visible && !mapa.lotes.ve(e.pos.x, e.pos.y + 0.9, e.pos.z, 1.5)) { tapados.push(e); e.raiz.visible = false; } lente.pintar(escena, cam, con ? arma.escena : null, arma.cam, dt, con ? arma.foco : 0, conMira ? Object.assign(conMira, copos) : null, con && lente.fuerza ? arma.obtura || 0 : 0); for (const e of tapados) e.raiz.visible = true;
  if (con) pintaCinta();
}
let segundo = 0;
function pintaCinta() { const d = new Date(), s = Math.floor(d / 1000); if (s === segundo) return; segundo = s; const n = (x) => String(x).padStart(2, '0'); $('cinta').lastElementChild.textContent = `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}  ${n(d.getHours())}:${n(d.getMinutes())}:${n(d.getSeconds())}`; }
let tReal = performance.now(), tMarca = 0;
/** La cámara del menú: parada en la entrada del barrio, mirando calle adentro y moviéndose muy poco. */
function vistaMenu() {
  const e = mapa.entrada, a = Math.sin(tMenu * 0.07) * 0.6, b = Math.sin(tMenu * 0.05) * 1.6, g = e ? e.giro : 0, s = Math.sin(g), c = Math.cos(g), x = e ? e.x - s * 9 - c * 1.2 : 2.6, z = e ? e.z - c * 9 + s * 1.2 : 13;
  cam.position.set(x + c * a + s * b, 1.7, z - s * a + c * b); cam.rotation.set(0.05, g + (e ? 0.16 : 0.13) + Math.sin(tMenu * 0.06) * 0.07, 0, 'YXZ');
}
const SIN_3D = new Set(['carga', 'tienda', 'envio', 'plano', 'suceso']); // pantallas que lo tapan todo
function bucle() {
  requestAnimationFrame(bucle); const t = performance.now(), dt = Math.max(0.001, Math.min(0.05, (t - antes) / 1000)); antes = t; /* nunca 0: al volver de una pantalla los dos relojes pueden coincidir, y hay velocidades que se dividen por este tiempo */
  if (estado === 'juego') for (let n = Math.max(1, Math.ceil(dt * 40 - 0.01)), k = n; k-- && estado === 'juego';) pasoJuego(dt / n); // con tirones el tiempo se parte en trozos: muelles, choques y animaciones dan siempre lo mismo
  else if (estado === 'menu' && mapa) { tMenu += dt; vistaMenu(); }
  else if (estado === 'fin' && jug.salud.muerto) { cam.position.y += (jug.pos.y + 0.25 - cam.position.y) * (1 - Math.exp(-4 * dt)); cam.rotation.z += (1.1 - cam.rotation.z) * (1 - Math.exp(-3 * dt)); tickEnemigos(dt); }
  if (estado === 'sotano') { const [x, y] = raton.toma(); sotano.gira(x, y, sens); sotano.paso(dt, render, lente); } else if (estado === 'pinturas') vestidor.dibuja(dt); else if (mapa && !SIN_3D.has(estado)) { cam.updateMatrixWorld(); const d = cam.getWorldDirection(new V()); S.oyente(cam.position, d.x, d.y, d.z); ritmo.empieza(); dibujar(dt); ritmo.acaba(); if (porSubir.length) render.initTexture(porSubir.pop()); ritmo.tick((t - tReal) / 1000); if (!$('marca').hidden && (tMarca -= dt) < 0) { tMarca = 0.4; $('marca').textContent = `${Math.round(1000 / ritmo.cuadro)} por segundo · ${ritmo.gpu ? ritmo.gpu.toFixed(1) + ' ms de gráfica · ' : ''}${Math.round(ritmo.escala * 100)} % de resolución`; } } tReal = t;
}

/** Texturas que aún no están en la tarjeta: suben de una en una, para que no haya un tirón al doblar una esquina. */
const porSubir = [];
function apuntaTexturas() { const v = new Set(), ya = (t) => render.properties?.has?.(t) && render.properties.get(t).__version === t.version; escena.traverse((o) => { for (const m of [o.material].flat()) if (m) for (const k in m) if (m[k]?.isTexture && m[k].image && !m[k].isRenderTargetTexture && !ya(m[k])) v.add(m[k]); }); porSubir.push(...v); }
/** Compila los sombreadores en paralelo y sube las texturas antes de enseñar el menú, para que no haya tirones al empezar. */
async function prepara() {
  vistaMenu(); cam.updateMatrixWorld(true); mapa.tick(cam, 0, null, lente.rt.height); const rt = lente.rt; render.setRenderTarget(rt);
  const p = Promise.all([render.compileAsync(escena, cam), render.compileAsync(arma.escena, arma.cam)]); render.setRenderTarget(null); await p;
}

(async () => {
  try {
    await Promise.all([cargarTodo((p) => { titulo.carga(p * 0.8); }), S.cargarSonido()]);
    performance.mark('bajado'); const pm = new THREE.PMREMGenerator(render); entorno.render = render; entorno.dia = pm.fromEquirectangular(cielo).texture; escena.environment = entorno.luz = entornoNocturno(render); escena.environmentIntensity = 0.7;
    mapa = FIJO ? crearMapa(escena) : await crearBarrio(escena, proxima, 1, (k) => { titulo.carga(0.8 + k * 0.2); }); tac = new Tactica(mapa); fx = new Efectos(escena, mapa.techados); cobertura(escena); fx.nieve.azoteas(mapa.lotes.cajas); fx.nieve.sopla = mapa.traza?.noche.viento ?? 1; arma = new Arma(escena.environment, texturas.tela); jug = new Jugador(mapa.mundo); botin = new Botin(new Sueltos(escena, { arma, suena: S.objetoCae, nieve: blando }), () => ({ mapa, jug, enemigos })); jug.dolor = 0; vestidor.viste(); enciende(escena);
    sens = leer('sens', 1); vol = leer('vol', 0.7); $('sens').value = sens; $('camara').value = leer('camara', 1); ponerCamara(+$('camara').value); $('escala').value = leer('escala', 0); ritmo.fija(+$('escala').value); $('vol').value = vol; $('nevada').value = leer('nevada', 2); fx.nieve.pon(+$('nevada').value); $('suaviza').value = leer('suaviza', 1); lente.suave.pon(+$('suaviza').value); $('oclusion').value = leer('oclusion', 2); lente.sombrea(+$('oclusion').value); $('luces').value = leer('luces', 1); lente.ilumina($('luces').value === '1'); $('resplandor').value = leer('resplandor', 1); lente.re.nivel = +$('resplandor').value; { const n = pendiente(); if (n) { $('fin').hidden = false; $('fin').className = 'bien'; $('fin').innerHTML = `<p>La última partida se quedó a medias: tienes ${n} monedas más por las rondas que superaste.</p>`; } } $('lema').textContent = LEMA; pintaMonedas();
    performance.mark('mapa'); await prepara(); apuntaTexturas(); performance.mark('listo');
    $('cargando').hidden = true; $('opciones').hidden = false; titulo.escribe(); estado = 'menu'; antes = performance.now(); bucle();
    // Solo para pruebas en este equipo: http://localhost:5199/?prueba
    if (PARAM.has('prueba')) window.K = { get sueltos() { return botin.sueltos; }, get botin() { return botin; }, sotano, abreSotano, cierraSotano, abreTrineo, R, lente, raton, voces, S, OBJETOS, P, perfil, vestidor, abrePinturas, cierraPinturas, otroBarrio, Camino, plano, verPlano, elige, entraPanel, directo,  ponerMapa, superada, siguiente, get partida() { return partida; }, get obra() { return obra; }, set tiempo(v) { tiempo = v; }, THREE, panel, encajona, alSuelo, escena, cam, get mapa() { return mapa; }, jug, arma, fx, tec, render, api, ritmo, jugar, terminar, disparoJugador, entra, sale, salpica, lente, sol, luces, foco, mLaser, get laser() { return laser; }, set laser(v) { laser = v; }, tickLuces, abrirPanel, cerrarPanel, coge, get botin() { return botin; }, get lados() { return lados; }, boteCerca: () => botin.mira()?.b || null, get bote() { return bote; }, get suelo() { return botin.suelo; }, pasoJuego, dibujar, get tac() { return tac; }, get escuadras() { return escuadras; }, get zona() { return zona; }, get granadas() { return granadas; }, revienta, ciega, lanza, tickEnemigos, get enemigos() { return enemigos; }, get estado() { return estado; }, set estado(v) { estado = v; }, get activas() { return activas; }, get tiempo() { return tiempo; } };
  } catch (e) { console.error(e); $('cargando').innerHTML = '<span></span>'; $('cargando').firstChild.textContent = 'No se ha podido cargar el juego: ' + e.message; }
})();
