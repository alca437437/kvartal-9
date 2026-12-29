// Granada de mano que lanzan los soldados.
import * as THREE from 'three';
import { modelos } from './carga.js';
/** La cegadora: cuerpo de aluminio con dos filas de agujeros entre dos tapas hexagonales, como las de verdad. */
let cegadora = null; function moldeCegadora() {
  if (cegadora) return cegadora; const g = new THREE.Group(), acero = new THREE.MeshStandardMaterial({ color: 0x4c5153, metalness: 0.85, roughness: 0.42 }), negro = new THREE.MeshStandardMaterial({ color: 0x0a0b0b, roughness: 0.9 }), pon = (q, m, x = 0, y = 0, z = 0) => { const p = new THREE.Mesh(q, m); p.position.set(x, y, z); p.castShadow = true; g.add(p); return p; };
  pon(new THREE.CylinderGeometry(0.0185, 0.0185, 0.082, 24), acero); for (const y of [-0.047, 0.047]) pon(new THREE.CylinderGeometry(0.0222, 0.0222, 0.014, 6), acero, 0, y); for (const y of [-0.02, 0.02]) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; pon(new THREE.CylinderGeometry(0.0062, 0.0062, 0.004, 14).rotateZ(Math.PI / 2), negro, Math.cos(a) * 0.0172, y, Math.sin(a) * 0.0172).rotation.y = -a; }
  pon(new THREE.CylinderGeometry(0.0085, 0.0105, 0.022, 14), acero, 0, 0.063); const p = pon(new THREE.BoxGeometry(0.011, 0.074, 0.0022), acero, 0.021, 0.04); p.rotation.z = -0.09; return (cegadora = g);
}
export function crearGranada(ciega = false) { if (ciega) return moldeCegadora().clone(); const g = new THREE.Group(), m = modelos.granada.scene.clone(); m.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.add(m); return g; }
