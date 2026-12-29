// La linterna de la M4. Una de verdad no da un disco liso: tiene un centro intenso, una corona que cae alrededor y una luz difusa, ancha y muy tenue, que es con la que se ve
// la habitación. Aquí se cambia el foco redondo de Three.js (solo hay uno en el juego) por ese reparto, y se deja la misma cuenta a mano para la niebla y los copos.
// El reparto sale de fotos y medidas de linternas de fusil de ~1500 lúmenes (enlaces en LEEME.md).
import * as THREE from 'three';
const V = THREE.Vector3;
/** Fuerza encendida, y lo que tarda en encender y en apagarse del todo (s). */
export const FUERZA = 125, SUBE = 0.05, BAJA = 0.11;
export const HAZ = { hzP: { value: new V() }, hzD: { value: new V(0, 0, -1) }, hzL: { value: new THREE.Color(0, 0, 0) } }; // en el mundo: de dónde sale, hacia dónde y cuánta luz

/** hzReparto(coseno con el eje) = color relativo; hzLejos(metros) = cuánto llega. De cerca se frena: la cámara de verdad cerraría el diafragma y aquí la pared se quemaba. */
const REPARTO = `
  vec3 hzReparto(float c){ float a=sqrt(max(0.,2.-2.*c)), h=a/.095, k=a/.19;
    return vec3(1.,.975,.93)*exp(-h*h)+vec3(.34,.315,.27)*exp(-k*k)+vec3(.052,.056,.06)*smoothstep(.62,.40,a)*(1.+.35*exp(-pow((a-.44)/.05,2.))); }
  float hzLejos(float d){ float f=d/62.; f=max(0.,1.-f*f*f*f); return f*f/(d*sqrt(d)+6.); }`;
export const LEE_HAZ = `uniform vec3 hzP,hzD,hzL; ${REPARTO}
  vec3 hzLuz(vec3 p){ vec3 v=p-hzP; float d=length(v), c=dot(v,hzD)/max(d,1e-3); if(hzL.r<=0.||c<.8) return vec3(0.); return hzL*hzReparto(c)*hzLejos(d); }`;
{
  const CH = THREE.ShaderChunk, cambia = (a, b) => { if (!CH.lights_pars_begin.includes(a)) return console.error('linterna: no encuentro', a); CH.lights_pars_begin = CH.lights_pars_begin.replace(a, () => b); };
  cambia('float getSpotAttenuation(', REPARTO + '\nfloat getSpotAttenuation('); cambia('light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );', 'light.color *= hzLejos( lightDistance );');
  // el reflector nunca es perfecto: un dibujo muy leve de aros y gajos, fijo respecto a la linterna (que va con la cámara)
  cambia('light.color = spotLight.color * spotAttenuation;', 'vec2 hzE = light.direction.xy - spotLight.direction.xy; float hzA = length( hzE ); light.color = spotLight.color * spotAttenuation * hzReparto( angleCos ) * ( 1. + smoothstep( .02, .12, hzA ) * ( .05 * sin( hzA * 74. ) + .035 * sin( atan( hzE.y, hzE.x ) * 7. + hzA * 9. ) ) );');
}

/** El foco existe siempre, apagado a cero, para que encenderlo no recompile nada. */
export function creaFoco(cam) { const f = new THREE.SpotLight(0xfff4e4, 0, 62, 0.62, 0.06, 1); f.position.set(0.1, -0.12, -0.2); f.target.position.set(0, 0, -10); cam.add(f, f.target); f.k = 0; return f; }
/** Enciende o apaga poco a poco. `dir` = hacia dónde apunta el arma, en el marco de la cámara. Devuelve de 0 a 1 lo encendida que está. */
export function tickFoco(f, dt, si, dir) { f.k = si ? Math.min(1, f.k + dt / SUBE) : Math.max(0, f.k - dt / BAJA); f.intensity = FUERZA * f.k * f.k; f.target.position.copy(dir).multiplyScalar(10); return f.k; }
/** Justo antes de dibujar, con la cámara ya en su sitio. */
export function aireFoco(f, cam) { cam.updateMatrixWorld(); HAZ.hzP.value.setFromMatrixPosition(f.matrixWorld); HAZ.hzD.value.setFromMatrixPosition(f.target.matrixWorld).sub(HAZ.hzP.value).normalize(); HAZ.hzL.value.copy(f.color).multiplyScalar(f.intensity); }
