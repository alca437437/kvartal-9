// El hilo que dibuja las pinturas, para que ponerse una o coger un arma pintada no pare el juego. Lo abre pinturas.js.
import { pinta } from './estampas.js';
import { trae, pintaGuante } from './guantes.js';

const letra = (async () => { try { const f = new FontFace('Sofia Sans Extra Condensed', `url(${new URL('../public/letra/SofiaSansExtraCondensed.ttf', import.meta.url)})`, { weight: '1 1000' }); self.fonts.add(await f.load()); } catch { /* con la letra del sistema */ } })();
self.onmessage = async ({ data: { n, id, m } }) => { await letra; let r = null; try { r = m.azulejo ? pintaGuante(id, await trae()) : pinta(id, m); } catch (e) { console.error(e); } self.postMessage({ n, r }, r ? [r.a.buffer, r.b.buffer] : []); };
