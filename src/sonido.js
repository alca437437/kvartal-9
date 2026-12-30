// Sonido con WebAudio: grabaciones (créditos en LEEME.md) más capas sintetizadas (viento, impactos, curas).
let ctx, salida, oidos, final, ruido, tiros = [], vias = null, puestos = false;
const bufs = {};
/** Grabaciones con varias tomas: cuántas hay de cada una. Se van alternando sin repetir la última. */
const TOMAS = { glock: 4, fusil: 4, ak: 4, mp5: 4, escopeta: 3, nieve: 6, calle: 6, casa: 6, casquillo: 3, respira: 4, jadea: 3, equipo: 5 };
/** Curas y cargadores, también grabados: cuántas tomas hay de cada uno (`c_ropa1.wav`…). De dónde sale cada grabación, en LEEME.md. */
const CURAS = { ropa: 3, bolsa: 3, rasga: 2, vuelta: 2, aprieta: 2, velcro: 3, trinquete: 2, enclava: 1, lata: 2, frascos: 2, agita: 2, rosca: 2, tapon: 1, traga: 2, cremallera: 2, bala: 4, balas: 3 };
for (const k in CURAS) TOMAS['c_' + k] = CURAS[k];
/** Sonidos grabados de la recarga; `asientaf` es el cargador del fusil. Lo que no está aquí lo hace MEC. */
const RECARGA = ['ropa', 'traqueteo', 'reten', 'bolsa', 'roza', 'asienta', 'asientaf', 'palmada', 'cerrojo', 'tira', 'corredera', 'agarra', 'bombaA', 'bombaC'];
const ARCHIVOS = { disparo: 'disparo.wav', mega_aviso: 'mega_aviso.wav', mega_ultimo: 'mega_ultimo.wav', mega_otra: 'mega_otra.wav', ...Object.fromEntries(Object.entries(TOMAS).flatMap(([k, n]) => Array.from({ length: n }, (_, i) => [k + (i + 1), `${k}${i + 1}.wav`]))), ...Object.fromEntries(RECARGA.map((k) => ['r_' + k, `r_${k}.wav`])) };

export async function cargarSonido() {
  ctx = new AudioContext();
  salida = ctx.createGain(); salida.gain.value = 0.7;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; oidos = ctx.createBiquadFilter(); oidos.type = 'lowpass'; oidos.frequency.value = 22000; oidos.Q.value = 0.2; final = comp;
  salida.connect(oidos).connect(comp).connect(ctx.destination); vias = tiendeVias(); cascos(puestos, true);
  ruido = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const r = ruido.getChannelData(0);
  for (let i = 0; i < r.length; i++) r[i] = Math.random() * 2 - 1;
  await Promise.all(Object.entries(ARCHIVOS).map(async ([k, f]) => {
    bufs[k] = await ctx.decodeAudioData(await (await fetch('public/sounds/' + f)).arrayBuffer());
  }));
  tiros = separar(bufs.disparo);
}

/** Auriculares activos. Cada sonido va por una vía según lo que es, y ponérselos cambia el nivel de cada una: casi quitan el ambiente, amortiguan los estampidos y realzan lo flojo.
 *  [sin ellos, con ellos]: `nivel` multiplica; `voz` son decibelios en 2,6 kHz, donde se distinguen un paso y un roce; `bajo` corta el retumbar por debajo de esos hercios. */
export const CASCOS = {
  ambiente: { nivel: [1, 0.14] }, // el viento
  leves: { nivel: [1, 2], voz: [0, 6], bajo: [20, 130] }, // pasos, aliento, cargadores, charla y radio de los demás, y lo que rueda por el suelo
  fuertes: { nivel: [1, 0.5] }, // disparos y explosiones, tuyos y de los demás
  mios: { nivel: [1, 0.55] }, // tus propias pisadas, que tapan las de los demás
  alcance: [1, 1.45], // cuánto más lejos llega lo leve
};
function tiendeVias() {
  const v = {}; for (const k of ['ambiente', 'leves', 'fuertes', 'mios']) { const g = ctx.createGain(); v[k] = { g, entra: g }; if (k !== 'leves') { g.connect(salida); continue; } const b = ctx.createBiquadFilter(), p = ctx.createBiquadFilter(); b.type = 'highpass'; b.Q.value = 0.5; p.type = 'peaking'; p.frequency.value = 2600; p.Q.value = 0.7; b.connect(p).connect(g).connect(salida); Object.assign(v[k], { entra: b, b, p }); } return v;
}
/** Ponérselos o quitárselos. Se puede llamar en cada paso: si nada cambia, no hace nada. */
export function cascos(si, ya = false) {
  si = !!si; if (si === puestos && !ya) return; puestos = si; if (!vias) return; const i = si ? 1 : 0, t = ctx.currentTime, a = (p, v) => { p.cancelScheduledValues(t); ya ? p.setValueAtTime(v, t) : p.setTargetAtTime(v, t, 0.09); };
  for (const k in vias) a(vias[k].g.gain, CASCOS[k].nivel[i]); a(vias.leves.p.gain, CASCOS.leves.voz[i]); a(vias.leves.b.frequency, CASCOS.leves.bajo[i]);
}
export const conCascos = () => puestos;

/** La grabación trae varios disparos seguidos: los separa, sin el silencio de delante, para que cada tiro suene una sola vez. */
function separar(b) {
  const sr = b.sampleRate, d = b.getChannelData(0), ini = [], hueco = sr * 0.2;
  for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > 0.3 && (!ini.length || i - ini.at(-1) > hueco)) ini.push(i);
  return ini.map((a, k) => {
    const x = Math.max(0, a - Math.round(sr * 0.002)), n = Math.min((ini[k + 1] ?? d.length) - Math.round(sr * 0.02), x + Math.round(sr * 0.4)) - x, r = ctx.createBuffer(b.numberOfChannels, n, sr), cola = n * 0.4;
    for (let c = 0; c < b.numberOfChannels; c++) { const o = b.getChannelData(c), q = r.getChannelData(c); for (let i = 0; i < n; i++) q[i] = o[x + i] * Math.min(1, (n - i) / cola); }
    return r;
  });
}
const tiro = () => tiros[Math.floor(Math.random() * tiros.length)], ultima = {};
/** Una toma al azar, distinta de la anterior. */
const toma = (k) => { let n; do n = 1 + Math.floor(Math.random() * TOMAS[k]); while (n === ultima[k] && TOMAS[k] > 1); ultima[k] = n; return k + n; };

export const volumen = (v) => { if (salida) salida.gain.value = v; };
export const despertar = () => ctx?.resume();
export const callar = () => ctx?.suspend();

let viento;
export function ambiente() {
  if (viento) return;
  viento = ctx.createBufferSource(); viento.buffer = ruido; viento.loop = true; viento.playbackRate.value = 0.4;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = 0.7;
  const g = ctx.createGain(); g.gain.value = 0.10;
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.09; lg.gain.value = 0.05;
  const lfo2 = ctx.createOscillator(), lg2 = ctx.createGain(); lfo2.frequency.value = 0.13; lg2.gain.value = 140;
  lfo.connect(lg).connect(g.gain); lfo2.connect(lg2).connect(f.frequency);
  viento.connect(f).connect(g).connect(vias.ambiente.entra);
  viento.start(); lfo.start(); lfo2.start();
}

export function oyente(p, fx, fy, fz) {
  if (!ctx) return;
  const l = ctx.listener;
  if (l.positionX) {
    l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
    l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz;
  } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(fx, fy, fz, 0, 1, 0); }
}

/** `via` = de qué clase es el sonido (CASCOS); sin ella va directo. */
function destino(pos, ref = 4, via = null) {
  const a = via ? vias[via].entra : salida; if (!pos) return a; if (via === 'leves') ref *= CASCOS.alcance[puestos ? 1 : 0];
  const p = ctx.createPanner();
  p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1;
  p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
  p.connect(a);
  return p;
}

export function suena(k, { vol = 1, tono = 1, pos = null, retraso = 0, ref = 4, via = null } = {}) {
  if (!ctx || ctx.state !== 'running' || !bufs[k]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = bufs[k]; s.playbackRate.value = tono; g.gain.value = vol;
  s.connect(g).connect(destino(pos, ref, via));
  s.start(ctx.currentTime + retraso);
}

export const descifra = (ab) => ctx.decodeAudioData(ab), grabacion = (k) => bufs[toma(k)];
/** Un sonido que se puede seguir, mover y cortar: voces y respiración. `corte` = apagado por una pared, en hercios. */
export function suelto(buf, { vol = 1, tono = 1, pos, ref = 4, corte = 0, retraso = 0, via = null }) {
  if (!ctx || ctx.state !== 'running' || !buf) return null; const s = ctx.createBufferSource(), g = ctx.createGain(), p = destino(pos, ref, via), t0 = ctx.currentTime + retraso, dura = buf.duration / tono; let fin = t0 + dura; s.buffer = buf; s.playbackRate.value = tono; g.gain.value = vol;
  if (corte) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corte; s.connect(f).connect(g); } else s.connect(g); g.connect(p); s.onended = () => p.disconnect(); s.start(t0);
  return { dura, resta: () => fin - ctx.currentTime, mueve(q) { p.positionX.value = q.x; p.positionY.value = q.y; p.positionZ.value = q.z; }, corta() { const t = ctx.currentTime; if (t >= fin) return; g.gain.setTargetAtTime(0, t, 0.02); s.stop(t + 0.12); fin = t; } };
}

function golpe(dest, { f = 800, q = 0.8, tipo = 'bandpass', dur = 0.1, vol = 0.5, retraso = 0 }) {
  const t = ctx.currentTime + retraso, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = ruido; fl.type = tipo; fl.frequency.value = f; fl.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  s.connect(fl).connect(g).connect(dest);
  s.start(t, Math.random() * 2, dur + 0.05);
}

/** La leña al arder: un chasquido seco y, a veces, dos o tres seguidos. */
export function chasquido(pos) { if (!ctx || ctx.state !== 'running') return; const d = destino(pos, 1.6, 'leves'); for (let i = 0, n = Math.random() < 0.25 ? 3 : 1; i < n; i++) golpe(d, { f: 900 + Math.random() * 2600, q: 1.6 + Math.random() * 2, dur: 0.012 + Math.random() * 0.03, vol: 0.12 + Math.random() * 0.3, retraso: i * (0.03 + Math.random() * 0.05) }); }
/** Lo que suena sin parar hasta que se llama a lo que devuelve: 'zumbido' (la reactancia de un fluorescente) o 'generador' (que está al otro lado de la pared del escape). */
export function bucle(k, pos) {
  if (!ctx || ctx.state !== 'running') return null; const t = ctx.currentTime, d = destino(pos, 1.4), g = ctx.createGain(), f = ctx.createBiquadFilter(), l = []; f.type = 'lowpass'; g.gain.setValueAtTime(0, t); f.connect(g).connect(d);
  const osc = (hz, tipo, v, a = f) => { const o = ctx.createOscillator(), q = ctx.createGain(); o.type = tipo; o.frequency.value = hz; q.gain.value = v; o.connect(q).connect(a); o.start(); l.push(o); };
  if (k === 'zumbido') { f.frequency.value = 900; osc(100, 'sawtooth', 0.5); osc(200.3, 'triangle', 0.3); g.gain.linearRampToValueAtTime(0.02, t + 0.6); }
  else { f.frequency.value = 260; const s = ctx.createBufferSource(), am = ctx.createGain(); s.buffer = ruido; s.loop = true; am.gain.value = 0.5; s.connect(am).connect(f); s.start(); l.push(s); osc(25, 'square', 0.4, am.gain); osc(50, 'sawtooth', 0.35); osc(74.6, 'triangle', 0.2); g.gain.linearRampToValueAtTime(0.085, t + 1.2); }
  return () => { const t1 = ctx.currentTime; g.gain.cancelScheduledValues(t1); g.gain.setTargetAtTime(0, t1, 0.12); for (const o of l) o.stop(t1 + 0.8); };
}
/** Bajo tierra el viento se oye lejos. */
export function bajoTierra(si) { if (vias) vias.ambiente.g.gain.setTargetAtTime((si ? 0.2 : 1) * CASCOS.ambiente.nivel[puestos ? 1 : 0], ctx.currentTime, 0.35); }

/** Un disparo grabado: suena una sola vez. De lejos llega tarde y apagado. */
function detona(k, { pos = null, dist = 0, vol = 1, ref = 9, agudo = 16000 }) {
  if (!ctx || ctx.state !== 'running' || !bufs[k]) return; const lejos = Math.min(1, dist / 70), s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  s.buffer = bufs[k]; s.playbackRate.value = 0.975 + Math.random() * 0.05; f.type = 'lowpass'; f.frequency.value = agudo - lejos * (agudo - 2600); g.gain.value = vol; s.connect(f).connect(g).connect(destino(pos, ref, 'fuertes')); s.start(ctx.currentTime + dist / 340);
}
/** Cuerpo grave de tus propias armas: nace y muere dentro del disparo grabado, así que sigue oyéndose un solo golpe. */
const pecho = (f, dur, vol) => { if (ctx?.state === 'running') grave(ctx.currentTime, f, dur, vol, vias.fuertes.entra); };
export const disparo = (pos = null, dist = 0) => { detona(toma('glock'), { pos, dist, vol: 1.05 }); if (!pos) pecho(78, 0.1, 0.7); };
/** El de cada arma larga sin silenciador. */
export const disparoDe = (son) => { detona(toma(son), { vol: { ak: 1.15, mp5: 0.95, escopeta: 1.3 }[son] ?? 1 }); pecho(...({ ak: [64, 0.085, 0.95], mp5: [88, 0.07, 0.55], escopeta: [46, 0.19, 1.5] }[son] ?? [70, 0.09, 0.7])); };
/** Fusil de los soldados, sin silenciador. */
export const disparoFusil = (pos, dist = 0) => detona(toma('fusil'), { pos, dist, vol: 1.5, ref: 11 });
export function explosion(pos, dist = 0) {
  if (!ctx || ctx.state !== 'running') return; const d = destino(pos, 16, 'fuertes'), retraso = dist / 340, lejos = Math.min(1, dist / 70);
  golpe(d, { f: 70, tipo: 'lowpass', dur: 1.1, vol: 5, retraso }); golpe(d, { f: 420, tipo: 'lowpass', dur: 0.45, vol: 3.2, retraso }); golpe(d, { f: 3000 - lejos * 2200, q: 0.4, dur: 0.12, vol: 2.2 * (1 - lejos * 0.6), retraso }); for (let i = 0; i < 7; i++) golpe(d, { f: 900 + Math.random() * 1800, q: 2, dur: 0.05, vol: 0.22, retraso: retraso + 0.35 + Math.random() * 0.9 });
}
/** Una granada que cae, rebota y rueda. `v` = con qué fuerza toca (m/s). En piso duro canta el metal; en la nieve se queda en un golpe sordo con la espoleta sonando. La cegadora es de aluminio: más hueca y aguda. */
export function granadaCae(pos, v = 3, ciega = false) {
  if (!ctx || ctx.state !== 'running') return; const d = destino(pos, 7, 'leves'), k = Math.min(1, v / 6) ** 0.7, duro = pisa(pos) !== 'nieve', t = az(1, 0.07);
  golpe(d, { f: duro ? 330 : 170, tipo: 'lowpass', dur: duro ? 0.07 : 0.13, vol: (duro ? 2.2 : 3.2) * k }); if (!duro) golpe(d, { f: 900, q: 0.6, dur: 0.11, vol: 0.9 * k }); else golpe(d, { f: 2700, q: 0.7, dur: 0.016, vol: 2 * k });
  for (const [f, q, dur, vol] of ciega ? [[2350, 38, 0.24, 3], [3920, 44, 0.19, 2.2], [6100, 40, 0.12, 1.3]] : [[1180, 26, 0.17, 3.2], [2040, 30, 0.14, 2.4], [3350, 30, 0.09, 1.4]]) golpe(d, { f: f * t, q, dur: dur * (duro ? 1 : 0.45), vol: vol * k * (duro ? 1 : 0.4) });
}
/** Algo que se suelta y da en el suelo. v = m/s; clase = cargador, arma, balas, metal, caja o tela. En la nieve casi todo se queda en un golpe sordo. */
const CAIDAS = { cargador: [420, 1.5, [[1650, 16, 0.07, 1.5], [2900, 20, 0.05, 0.9]]], arma: [210, 2.4, [[880, 12, 0.11, 1.7], [1720, 16, 0.08, 1.2]]], balas: [600, 0.5, [[4300, 30, 0.1, 1.3], [5600, 34, 0.08, 1]]], metal: [520, 1.1, [[1900, 26, 0.13, 1.4], [3300, 30, 0.09, 0.8]]], caja: [360, 1.5, [[1150, 5, 0.04, 0.8]]], tela: [230, 1.3, []] };
export function objetoCae(pos, v = 2, clase = 'caja') {
  if (!ctx || ctx.state !== 'running') return; const [f, cuerpo, canta] = CAIDAS[clase], d = destino(pos, 3, 'leves'), k = Math.min(1, v / 5) ** 0.8, duro = pisa(pos) !== 'nieve', t = az(1, 0.07);
  golpe(d, { f: (duro ? f : f * 0.55) * t, tipo: 'lowpass', dur: duro ? 0.06 : 0.11, vol: cuerpo * k * (duro ? 1.3 : 1.5) }); if (!duro) golpe(d, { f: 950, q: 0.6, dur: 0.09, vol: 0.6 * k }); else if (clase !== 'tela') golpe(d, { f: 2600, q: 0.7, dur: 0.013, vol: 1.1 * k }); for (const [h, q, dur, vol] of canta) golpe(d, { f: h * t, q, dur: dur * (duro ? 1 : 0.4), vol: vol * k * (duro ? 1 : 0.28) });
}
/** El seguro que salta y la palanca que cae al soltarla. */
export function espoleta(pos) { if (!ctx || ctx.state !== 'running') return; const d = destino(pos, 5, 'leves'); golpe(d, { f: 3400, q: 9, dur: 0.05, vol: 2 }); golpe(d, { f: 2300, q: 14, dur: 0.12, vol: 1.6, retraso: 0.07 }); golpe(d, { f: 4100, q: 20, dur: 0.1, vol: 1, retraso: 0.31 }); }
/** La cegadora: un trueno seco y corto. `fuerza` (0–1) = lo que te ha pillado: los oídos se tapan, pitan y vuelven poco a poco. */
export function cegadora(pos, dist = 0, fuerza = 0) {
  if (!ctx || ctx.state !== 'running') return; const d = destino(pos, 18, 'fuertes'), retraso = dist / 340; golpe(d, { f: 130, tipo: 'lowpass', dur: 0.3, vol: 4.5, retraso }); golpe(d, { f: 1400, q: 0.3, dur: 0.09, vol: 4.5, retraso }); golpe(d, { f: 5200, q: 0.5, dur: 0.05, vol: 3, retraso }); if (fuerza < 0.08) return;
  const t = ctx.currentTime + retraso + 0.03, s = 1.2 + fuerza * 3.6, f = oidos.frequency; f.cancelScheduledValues(t); f.setValueAtTime(22000 - fuerza * 21300, t); f.setValueAtTime(22000 - fuerza * 21300, t + s * 0.35); f.exponentialRampToValueAtTime(22000, t + s);
  for (const [hz, v] of [[4150, 0.05], [6230, 0.022]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * fuerza, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0002, t + s * 1.15); o.connect(g).connect(final); o.start(t); o.stop(t + s * 1.2); }
}
let bocina = null;
/** Voz por megafonía: banda estrecha y algo rota, un pitido al abrir y el eco en las fachadas. */
export function megafono(k, pos, dist = 0) {
  if (!ctx || ctx.state !== 'running' || !bufs[k]) return; const t = ctx.currentTime + dist / 340, s = ctx.createBufferSource(), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(), w = ctx.createWaveShaper(), m = ctx.createBiquadFilter(), g = ctx.createGain(), d = destino(pos, 20), pi = ctx.createOscillator(), pg = ctx.createGain();
  bocina ??= Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 3.2) * 0.8); s.buffer = bufs[k]; a.type = 'highpass'; a.frequency.value = 480; b.type = 'lowpass'; b.frequency.value = 3300 - Math.min(1, dist / 90) * 1500; m.type = 'peaking'; m.frequency.value = 1500; m.gain.value = 9; m.Q.value = 1.1; w.curve = bocina; g.gain.value = 0.85;
  s.connect(a).connect(m).connect(w).connect(b).connect(g); g.connect(d); for (const [r, v] of [[0.21, 0.3], [0.47, 0.17], [0.83, 0.08]]) { const e = ctx.createDelay(1), q = ctx.createGain(); e.delayTime.value = r; q.gain.value = v; g.connect(e).connect(q).connect(d); }
  pi.frequency.value = 890; pg.gain.setValueAtTime(0, t); pg.gain.linearRampToValueAtTime(0.16, t + 0.02); pg.gain.setValueAtTime(0.16, t + 0.16); pg.gain.linearRampToValueAtTime(0, t + 0.2); pi.connect(pg).connect(a); pi.start(t); pi.stop(t + 0.22); s.start(t + 0.3);
}
/** Chasquido de la radio al hablar. */
export function radio(pos) { if (!ctx || ctx.state !== 'running') return; const d = destino(pos, 2.5, 'leves'); golpe(d, { f: 2100, q: 4, dur: 0.05, vol: 0.7 }); golpe(d, { f: 1500, q: 1.6, dur: 0.22, vol: 0.32, retraso: 0.05 }); golpe(d, { f: 2300, q: 5, dur: 0.04, vol: 0.6, retraso: 0.9 }); }

/** Con silenciador: un golpe sordo, el aire que escapa y, encima, el cerrojo. */
export function disparoSordo() {
  if (!ctx || ctx.state !== 'running') return;
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  s.buffer = tiro(); s.playbackRate.value = 1.02 + Math.random() * 0.08; f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = 0.4; g.gain.setValueAtTime(0.5, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
  const a = vias.fuertes.entra; s.connect(f).connect(g); g.connect(a); s.start(); s.stop(ctx.currentTime + 0.25);
  golpe(a, { f: 150, tipo: 'lowpass', dur: 0.09, vol: 1.1 }); golpe(a, { f: 1100, q: 0.5, dur: 0.07, vol: 0.42 }); golpe(a, { f: 4200, q: 1.2, dur: 0.022, vol: 0.34, retraso: 0.012 }); golpe(a, { f: 2700, q: 3, dur: 0.03, vol: 0.4, retraso: 0.045 });
}

/** Una bala que llega. `dist` = metros hasta quien dispara: el golpe tarda en volver lo que tarda el sonido. */
export function impacto(pos, mat, dist = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const d = destino(pos, mat === 'carne' || mat === 'cabeza' ? 5 : 3), retraso = dist / 340;
  if (mat === 'carne' || mat === 'cabeza') { // sordo y mojado; en la cabeza, además, un chasquido
    golpe(d, { f: 190, tipo: 'lowpass', dur: 0.1, vol: 3, retraso }); golpe(d, { f: 620, q: 0.8, dur: 0.055, vol: 1.7, retraso }); golpe(d, { f: 1700, q: 0.7, dur: 0.035, vol: 0.55, retraso: retraso + 0.012 }); if (mat === 'cabeza') { golpe(d, { f: 2500, q: 2.2, dur: 0.03, vol: 2.4, retraso }); golpe(d, { f: 1150, q: 3, dur: 0.06, vol: 1.6, retraso }); } return;
  }
  if (mat === 'metal') {
    for (const f of [2100, 3300, 5200]) golpe(d, { f: f * (0.9 + Math.random() * 0.2), q: 24, dur: 0.35, vol: 1.6, retraso }); golpe(d, { f: 900, q: 0.8, dur: 0.03, vol: 1.2, retraso });
  } else golpe(d, { retraso, f: mat === 'madera' ? 420 : mat === 'nieve' ? 500 : 1300, dur: 0.12, vol: mat === 'nieve' ? 0.5 : 1 });
}

/** La bala que se va rebotada: un zumbido que baja de tono. */
export function rebote(pos) { if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), f0 = 2300 + Math.random() * 1600; o.type = 'triangle'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * 0.34, t + 0.42); g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42); const d = destino(pos, 4); o.connect(g).connect(d); o.start(t); o.stop(t + 0.45); golpe(d, { f: f0 * 1.4, q: 9, dur: 0.2, vol: 0.7 }); }
/** El latigazo de una bala que pasa rozando: `k` = 1 junto a la oreja. */
export function chasca(k) { if (ctx?.state !== 'running' || k <= 0) return; golpe(salida, { f: 4200, q: 0.6, dur: 0.014, vol: 1.5 * k }); golpe(salida, { f: 700, tipo: 'lowpass', dur: 0.05, vol: 0.7 * k }); }
/** Tomar aire y aguantarlo, y soltarlo. */
export function aliento(k) { suena(toma(k === 'jadea' ? 'jadea' : 'respira'), { vol: k === 'toma' ? 0.5 : 0.65, tono: k === 'toma' ? 1.2 : 0.95, via: 'mios' }); }
export function silbido() { if (ctx?.state === 'running') golpe(salida, { f: 2600 + Math.random() * 1500, q: 5, dur: 0.12, vol: 0.9 }); }
export function herida() { if (ctx?.state === 'running') { golpe(salida, { f: 160, tipo: 'lowpass', dur: 0.25, vol: 1.6 }); golpe(salida, { f: 900, dur: 0.06, vol: 0.4 }); } }
export function clic(f = 2400) { if (ctx?.state === 'running') golpe(salida, { f, q: 3, dur: 0.03, vol: 0.5 }); }
export function rebusca() { if (ctx?.state === 'running') golpe(salida, { f: 1500 + Math.random() * 1600, q: 0.9, dur: 0.16, vol: 0.12 }); }
/** Sonidos secos y muy cercanos de manejar el arma y curarse, hechos aquí por capas: golpe grave, chasquido con sus resonancias y roce de tela. */
const az = (v, d = 0.08) => v * (1 + (Math.random() * 2 - 1) * d);
/** Pieza que resuena: varios tonos que se apagan enseguida. */
function resuena(t, fs, dur, vol) { for (const [i, f] of fs.entries()) { const o = ctx.createOscillator(), g = ctx.createGain(), d = dur / (1 + i * 0.35); o.type = i ? 'sine' : 'triangle'; o.frequency.value = az(f, 0.03); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol / (1 + i * 0.6), t + 0.0012); g.gain.exponentialRampToValueAtTime(0.0004, t + d); o.connect(g).connect(salida); o.start(t); o.stop(t + d + 0.02); } }
function grave(t, f, dur, vol, a = salida) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.03); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); o.connect(g).connect(a); o.start(t); o.stop(t + dur + 0.02); }
/** Roce: ruido que sube y baja, con barrido de tono y, si se pide, a tirones (rasgar, cremallera, velcro). */
function roce(t, { f = 1500, f2 = f, q = 0.8, dur = 0.2, vol = 0.2, sube = 0.35, tiron = 0, tipo = 'bandpass' }) {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = ruido; fl.type = tipo; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const n = Math.max(12, Math.round(dur * (tiron || 60) * 2)), c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1), e = x < sube ? x / sube : (1 - x) / (1 - sube); c[i] = vol * Math.max(0, e) * (tiron ? (i % 2 ? 1 : 0.12) * (0.6 + Math.random() * 0.4) : 0.75 + Math.random() * 0.25); }
  g.gain.setValueCurveAtTime(c, t, dur); s.connect(fl).connect(g).connect(salida); s.start(t, Math.random() * 2, dur + 0.03);
}
const MEC = {
  cartucho: (t, v) => { roce(t - 0.0, { f: 1500, f2: 2600, q: 1.4, dur: 0.06, vol: 0.4 * v, sube: 0.7 }); golpe(salida, { f: 1800, q: 1.4, dur: 0.028, vol: 0.9 * v, retraso: 0.055 }); resuena(t + 0.056, [az(1450), 2600, 3900], 0.045, 0.13 * v); grave(t + 0.055, 170, 0.06, 0.4 * v); }, // entra en el tubo y salta la uña
  ropa: (t, v) => { roce(t, { f: az(900), f2: 1700, dur: 0.2, vol: 0.2 * v, sube: 0.25 }); roce(t + 0.05, { f: 3600, dur: 0.12, vol: 0.05 * v }); },
  traqueteo: (t, v) => { for (let i = 0; i < 3; i++) resuena(t + i * 0.028 + Math.random() * 0.012, [az(1900), 3300, 4700], 0.03, 0.05 * v); golpe(salida, { f: 700, q: 1, dur: 0.04, vol: 0.14 * v }); },
  reten: (t, v) => { golpe(salida, { f: 3000, q: 1.4, dur: 0.02, vol: 0.75 * v }); resuena(t, [az(2350), 3900, 5600], 0.045, 0.13 * v); grave(t, 210, 0.05, 0.22 * v); roce(t + 0.02, { f: 2600, f2: 1100, q: 1.2, dur: 0.11, vol: 0.32 * v, sube: 0.2 }); resuena(t + 0.085, [1450, 2700], 0.04, 0.07 * v); },
  bolsa: (t, v) => { roce(t, { f: 2600, f2: 3400, q: 0.9, dur: 0.1, vol: 0.2 * v, tiron: 90 }); roce(t + 0.06, { f: 1000, f2: 1500, dur: 0.18, vol: 0.2 * v }); resuena(t + 0.12, [az(1250), 2300], 0.03, 0.05 * v); },
  roza: (t, v) => { golpe(salida, { f: 2300, q: 1.6, dur: 0.03, vol: 0.85 * v }); resuena(t, [az(1700), 2950, 4400], 0.045, 0.15 * v); roce(t + 0.02, { f: 1300, f2: 2500, q: 1.3, dur: 0.1, vol: 0.28 * v, sube: 0.6 }); },
  asienta: (t, v) => { grave(t, 118, 0.12, 0.95 * v); golpe(salida, { f: 420, q: 0.8, dur: 0.06, vol: 0.9 * v }); golpe(salida, { f: 2400, q: 1.1, dur: 0.028, vol: 1.1 * v }); resuena(t + 0.004, [az(2250), 3700, 5300], 0.06, 0.17 * v); resuena(t + 0.045, [1600, 2900], 0.035, 0.07 * v); },
  palmada: (t, v) => { golpe(salida, { f: 780, q: 0.7, dur: 0.05, vol: 1.1 * v }); golpe(salida, { f: 2600, q: 0.8, dur: 0.02, vol: 0.5 * v }); grave(t, 145, 0.07, 0.45 * v); },
  cerrojo: (t, v) => { roce(t, { f: 1800, f2: 3200, q: 1.5, dur: 0.045, vol: 0.4 * v, sube: 0.7 }); grave(t + 0.035, 150, 0.09, 0.7 * v); golpe(salida, { f: 2700, q: 1, dur: 0.035, vol: 1.2 * v, retraso: 0.035 }); resuena(t + 0.036, [az(1950), 3250, 4900, 6700], 0.085, 0.2 * v); resuena(t + 0.09, [2800, 4300], 0.12, 0.022 * v); },
  tira: (t, v) => { roce(t, { f: 1700, f2: 2700, q: 1.6, dur: 0.07, vol: 0.45 * v, sube: 0.4 }); resuena(t + 0.045, [az(1800), 3100], 0.035, 0.1 * v); },
  corredera: (t, v) => { roce(t, { f: 2400, f2: 3300, q: 1.4, dur: 0.035, vol: 0.4 * v, sube: 0.7 }); grave(t + 0.028, 185, 0.06, 0.5 * v); golpe(salida, { f: 3300, q: 1.1, dur: 0.028, vol: 1.15 * v, retraso: 0.028 }); resuena(t + 0.029, [az(2600), 4200, 6100], 0.065, 0.18 * v); },
  rasga: (t, v) => { roce(t, { f: 3200, f2: 5200, q: 0.7, dur: 0.17, vol: 0.55 * v, sube: 0.3, tiron: 130 }); roce(t, { f: 1300, f2: 2100, q: 0.9, dur: 0.17, vol: 0.2 * v }); },
  despega: (t, v) => roce(t, { f: 2400, f2: 1500, q: 0.8, dur: 0.18, vol: 0.2 * v, tiron: 70 }),
  vuelta: (t, v) => { roce(t, { f: 750, f2: 1900, q: 0.8, dur: 0.3, vol: 0.24 * v, sube: 0.45 }); roce(t + 0.14, { f: 3000, f2: 2200, q: 1, dur: 0.13, vol: 0.07 * v, tiron: 80 }); },
  aprieta: (t, v) => { roce(t, { f: 700, f2: 2600, q: 1, dur: 0.2, vol: 0.5 * v, sube: 0.7, tiron: 95 }); grave(t + 0.15, 130, 0.08, 0.3 * v); golpe(salida, { f: 900, q: 0.8, dur: 0.06, vol: 0.4 * v, retraso: 0.15 }); },
  trinquete: (t, v) => { for (let i = 0; i < 4; i++) { golpe(salida, { f: 1500 + i * 160, q: 2.2, dur: 0.022, vol: 0.3 * v, retraso: i * 0.055 }); resuena(t + i * 0.055, [az(1300 + i * 110), 2600], 0.022, 0.05 * v); } roce(t, { f: 600, f2: 1100, q: 1.4, dur: 0.25, vol: 0.2 * v, tiron: 40 }); },
  enclava: (t, v) => { golpe(salida, { f: 1900, q: 1.3, dur: 0.03, vol: 0.9 * v }); resuena(t, [az(1500), 2800, 4100], 0.05, 0.13 * v); grave(t, 190, 0.05, 0.3 * v); },
  velcro: (t, v) => roce(t, { f: 2600, f2: 4200, q: 0.6, dur: 0.2, vol: 0.4 * v, sube: 0.2, tiron: 170 }),
  lata: (t, v) => { resuena(t, [az(620), 1130, 1870], 0.11, 0.09 * v); golpe(salida, { f: 1100, q: 1.2, dur: 0.05, vol: 0.35 * v }); roce(t + 0.03, { f: 1700, f2: 1100, dur: 0.12, vol: 0.14 * v }); },
  blister: (t, v) => { roce(t - 0.0, { f: 3600, q: 1.2, dur: 0.05, vol: 0.2 * v, tiron: 120 }); golpe(salida, { f: 2700, q: 1.6, dur: 0.018, vol: 0.85 * v, retraso: 0.045 }); resuena(t + 0.046, [az(1650), 3500], 0.022, 0.1 * v); },
  traga: (t, v) => { grave(t, 120, 0.09, 0.35 * v); golpe(salida, { f: 480, q: 2.5, dur: 0.06, vol: 0.4 * v }); golpe(salida, { f: 330, q: 3, dur: 0.09, vol: 0.45 * v, retraso: 0.13 }); roce(t + 0.24, { f: 900, f2: 500, q: 0.6, dur: 0.3, vol: 0.09 * v }); },
  cremallera: (t, v) => roce(t, { f: 1700, f2: 4300, q: 2, dur: 0.24, vol: 0.55 * v, sube: 0.5, tiron: 85 }),
  frascos: (t, v) => { for (let i = 0; i < 3; i++) resuena(t + i * 0.045 + Math.random() * 0.03, [az(2300 + i * 420), 4300, 6100], 0.06, 0.055 * v); roce(t, { f: 1200, f2: 1900, dur: 0.2, vol: 0.2 * v, tiron: 35 }); },
  agita: (t, v) => { resuena(t, [az(3100), 5200], 0.03, 0.1 * v); resuena(t + 0.06, [az(2900), 4900], 0.03, 0.09 * v); roce(t, { f: 700, dur: 0.12, vol: 0.12 * v }); },
  espray: (t, v) => { roce(t, { f: 5200, f2: 6400, q: 0.5, dur: 0.44, vol: 0.34 * v, sube: 0.06, tipo: 'highpass' }); golpe(salida, { f: 2500, q: 2, dur: 0.02, vol: 0.3 * v }); },
  agarra: (t, v) => { golpe(salida, { f: 620, q: 0.9, dur: 0.045, vol: 0.9 * v }); resuena(t, [az(980), 1900], 0.03, 0.1 * v); roce(t, { f: 1500, dur: 0.09, vol: 0.12 * v }); },
};
/** Sonido de la recarga: la grabación. `largo` = arma larga, que lleva otro cargador. */
export function recarga(k, v = 1, largo = false) { const q = 'r_' + (k === 'asienta' && largo ? 'asientaf' : k); if (bufs[q]) suena(q, { vol: v, tono: 0.98 + Math.random() * 0.04 }); else hecho(k, v); }
/** Un sonido de cura: la grabación si la hay (una toma distinta cada vez), la de la recarga si es de esas, y si no, el hecho a mano. */
export function mec(k, v = 1) { if (CURAS[k] && bufs[`c_${k}1`]) return suena(toma('c_' + k), { vol: v, tono: 0.96 + Math.random() * 0.08 }); if (bufs['r_' + k]) return suena('r_' + k, { vol: v, tono: 0.97 + Math.random() * 0.06 }); hecho(k, v); }
function hecho(k, v = 1) { if (!ctx || (ctx.state !== 'running' && !ctx.startRendering) || !MEC[k]) return; MEC[k](ctx.currentTime + 0.002, v); }
/** Para las pruebas: graba uno de estos sonidos sin que suene. */
export async function muestra(k, v = 1) { const c0 = ctx, s0 = salida; ctx = new OfflineAudioContext(1, 48000, 48000); salida = ctx.createGain(); salida.connect(ctx.destination); try { MEC[k](0.01, v); return (await ctx.startRendering()).getChannelData(0); } finally { ctx = c0; salida = s0; } }

/** Qué se pisa en cada sitio: 'nieve', 'calle' o 'casa'. Lo pone main.js con cada mapa. */
let pisa = () => 'nieve'; export const terreno = (f) => { pisa = f; }, pisado = (p) => pisa(p);
/** De qué es el suelo donde da una bala. */
export const suelo = (p) => ({ nieve: 'nieve', calle: 'asfalto', casa: 'hormigon' })[pisa(p)] ?? 'nieve';
/** Una pisada. `donde` = dónde está el pie; `pos` solo si es de otro (suena en su sitio). */
export function paso(vol, donde, pos = null) { const k = pisa(donde); suena(toma(k), { vol: vol * (k === 'nieve' ? 1 : 0.85), tono: 0.94 + Math.random() * 0.12, pos, ref: 2.5, via: pos ? 'leves' : 'mios' }); }
/** Casquillo que llega al suelo; en la nieve casi no se oye. */
export function casquillo(pos) { suena(toma('casquillo'), { vol: pisa(pos) === 'nieve' ? 0.35 : 1.6, tono: 0.93 + Math.random() * 0.14, pos, ref: 1.6 }); }
