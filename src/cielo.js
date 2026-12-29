// El cielo: una foto de nubes de invierno (Poly Haven, CC0) a la hora azul: el sol se ha ido y solo queda claridad por donde se puso y el resplandor de la ciudad. En el horizonte se deshace en la niebla.
import * as THREE from 'three';
import { SOL } from './bruma.js';

const FOTO = { u: 0.599, alto: (13.2 * Math.PI) / 180 }; // dónde está el sol en la foto
/** El cielo se dibuja lo último y muy lejos: solo se calcula donde se ve. */
export function crearCielo(niebla) {
  const uniforms = { n: { value: new THREE.Color(niebla) }, s: { value: SOL }, img: { value: null }, t: { value: 0 } }, as = Math.atan2(SOL.z, SOL.x) / (Math.PI * 2), es = Math.asin(SOL.y);
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 n, s; uniform sampler2D img; uniform float t;
      void main(){ vec3 v=normalize(d); float e=asin(clamp(v.y,-1.,1.)), a=atan(v.z,v.x)/6.2831853;
        // la foto se estira un poco hacia arriba para que su sol (${((FOTO.alto * 180) / Math.PI).toFixed(0)}°) suba hasta el del juego (${((es * 180) / Math.PI).toFixed(0)}°)
        float x=e/1.5707963, k=${(es / (Math.PI / 2)).toFixed(4)}, f=${(FOTO.alto / (Math.PI / 2)).toFixed(4)}, y=x<k?x/k*f:mix(f,1.,(x-k)/(1.-k)); y=mix(y,x,smoothstep(k,1.,x)*.6);
        vec2 q=vec2(${FOTO.u}+a-(${as.toFixed(5)}),clamp(y,.004,.998)); vec2 dx=dFdx(vec2(a,y)), dy=dFdy(vec2(a,y)); dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5);
        vec3 c=pow(textureGrad(img,q,dx,dy).rgb,vec3(2.2)); c=1.5*c/(1.004-c); float l=dot(c,vec3(.3,.59,.11)), co=max(0.,dot(v,s));
        c=mix(vec3(l),c,.72)*n*vec3(1.98,1.95,1.93); c=mix(c,n*vec3(.62,.70,.82),.12); c=c/(1.+max(0.,l-1.1)*.22); // apagado y frío, sin que las nubes blancas quemen
        c*=mix(1.15,.62,smoothstep(.1,.9,v.y)); vec2 ho=normalize(v.xz+1e-5); float po=.5+.5*dot(ho,normalize(s.xz)); // por donde se fue el sol queda un rescoldo
        vec3 baja=vec3(.040,.026,.014)*exp(-max(v.y,0.)*5.)+vec3(.115,.052,.028)*pow(po,5.)*exp(-pow((v.y-.12)*5.5,2.)); c+=baja*(.45+.55*smoothstep(.2,1.4,l));
        gl_FragColor=vec4(mix(n+baja*.5,c,smoothstep(.015,.30,v.y)),1.); }` }));
  m.frustumCulled = false; m.renderOrder = 3; m.name = 'cielo';
  new THREE.TextureLoader().load('public/textures/cielo_nubes.webp', (x) => { x.wrapS = THREE.RepeatWrapping; x.colorSpace = THREE.NoColorSpace; x.anisotropy = 4; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter; uniforms.img.value = x; });
  return m;
}
