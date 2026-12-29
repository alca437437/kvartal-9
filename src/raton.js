// El ratón, sin los picos falsos. Al recolocar el puntero en el centro de la ventana, Chrome a veces lo cuenta como un movimiento de media pantalla en un solo aviso y la vista daba un salto.
// Cada aviso se compara con lo que puede correr una mano en el tiempo que ha pasado desde el anterior; lo imposible se tira. Va con los avisos sueltos (varios por imagen) para que un giro rápido de verdad no se confunda.
const RAPIDO = 14, SUELTO = 110; // píxeles por milisegundo que aún son una mano, y margen
export class Raton {
  constructor() { this.x = 0; this.y = 0; this.t = 0; this.tirados = 0; }
  /** Puntero recién capturado: lo que se moviera antes no cuenta. */
  empieza(t = performance.now()) { this.x = this.y = 0; this.t = t; }
  uno(x, y, t) { const dt = Math.min(60, Math.max(0, t - this.t)); this.t = Math.max(this.t, t); if (Math.hypot(x, y) > SUELTO + RAPIDO * dt) { this.tirados++; return; } this.x += x; this.y += y; }
  mueve(e) {
    const l = e.getCoalescedEvents?.() || []; let x = 0, y = 0; for (const q of l) { x += q.movementX; y += q.movementY; }
    if (l.length > 1 && Math.abs(x - e.movementX) < 3 && Math.abs(y - e.movementY) < 3) for (const q of l) this.uno(q.movementX, q.movementY, q.timeStamp); else this.uno(e.movementX, e.movementY, e.timeStamp);
  }
  /** Lo acumulado desde la última vez. */
  toma() { const r = [this.x, this.y]; this.x = this.y = 0; return r; }
}
