// Suelo de una pieza: nieve con relieve, asfalto con rodadas, losas y tierra pisada, mezclados por un plano pintado con las calles reales.
import * as THREE from 'three';
import { texturas } from './carga.js';
import { VIAS } from './lyulin.js';
import { az } from './taller.js';
import { sombraLarga } from './bruma.js';
import { uRel, COMUN, CAPAS } from './relieve.js';

const X0 = -240, Z0 = -240, L = 490, N = 2048, PX = N / L;
/** llanos: rectángulos [x0, z0, x1, z1] sin relieve (interiores). extra(g, capa): añade zonas propias al plano (capa 'a' asfalto, 'p' losas, 'w' desgaste). */
let mSuelo; const uPlano = { value: null }, uAltos = { value: null }; // un solo material: de un mapa a otro cambia el plano
export function crearSuelo(escena, extra, llanos = [], vias = VIAS, zanjas = []) {
  const capa = (pinta, borroso) => { const lz = () => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d', { willReadFrequently: true })]; }, [c, g] = lz(), [, b] = lz(); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.lineJoin = g.lineCap = 'round'; g.setTransform(PX, 0, 0, PX, -X0 * PX, -Z0 * PX); pinta(g); b.filter = `blur(${borroso}px)`; b.drawImage(c, 0, 0); /* una sola vez: por trazo tardaba medio minuto */ return b.getImageData(0, 0, N, N).data; };
  const linea = (g, p, w, a = 1, dx = 0) => { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.beginPath(); p.forEach(([x, z], i) => { const q = p[Math.min(i + 1, p.length - 1)], r = p[Math.max(i - 1, 0)], l = Math.hypot(q[0] - r[0], q[1] - r[1]) || 1; g[i ? 'lineTo' : 'moveTo'](x - ((q[1] - r[1]) / l) * dx, z + ((q[0] - r[0]) / l) * dx); }); g.stroke(); };
  const A = capa((g) => { for (const v of vias) if (v.t === 'a') linea(g, v.p, v.w); extra(g, 'a'); }, 0.8);
  const P = capa((g) => { for (const v of vias) if (v.t === 'p') linea(g, v.p, v.w); extra(g, 'p'); }, 0.6);
  const W = capa((g) => { // rodadas y pisadas
    for (const v of vias) if (v.t === 'a') for (const s of v.w > 6 ? [-2.6, -1.1, 1.1, 2.6] : [-0.85, 0.85]) linea(g, v.p, 0.95, 0.9, s); else linea(g, v.p, v.w * 0.55, v.t === 't' ? 0.95 : 0.6);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${az() * 0.4})`; g.beginPath(); g.ellipse(X0 + az() * L, Z0 + az() * L, 0.3 + az() * 1.8, 0.2 + az() * 0.8, az() * 3, 0, 7); g.fill(); } extra(g, 'w'); }, 1);
  const h2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, ruido = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b; };
  const D = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { D[i * 4] = A[i * 4]; D[i * 4 + 1] = P[i * 4]; D[i * 4 + 2] = W[i * 4]; }
  // césped: manchas de hierba seca donde la nieve es fina (canal 4). Se calcula cada 4 puntos y se reparte
  { const M = N / 4 + 1, c = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = X0 + (i * 4) / PX, z = Z0 + (j * 4) / PX, v = ruido(x / 7.5 + 3, z / 7.5) * 0.62 + ruido(x / 2.3, z / 2.3 + 5) * 0.38, u = Math.min(1, Math.max(0, (v - 0.36) / 0.32)); c[j * M + i] = u * u * (3 - 2 * u); }
    for (let j = 0; j < N; j++) { const b = j >> 2, w = (j & 3) / 4; for (let i = 0; i < N; i++) { const k = j * N + i, libre = 255 - D[k * 4] * 1.6 - D[k * 4 + 1] * 1.4; if (libre <= 0) continue; const a = i >> 2, u = (i & 3) / 4, q = b * M + a; D[k * 4 + 3] = libre * (1 - D[k * 4 + 2] / 340) * ((c[q] * (1 - u) + c[q + 1] * u) * (1 - w) + (c[q + M] * (1 - u) + c[q + M + 1] * u) * w); } }
    for (const r of llanos) for (let j = Math.max(0, Math.floor((r[1] - Z0) * PX)); j <= Math.min(N - 1, (r[3] - Z0) * PX); j++) for (let i = Math.max(0, Math.floor((r[0] - X0) * PX)); i <= Math.min(N - 1, (r[2] - X0) * PX); i++) D[(j * N + i) * 4 + 3] = 0; }
  const plano = new THREE.DataTexture(D, N, N); plano.magFilter = THREE.LinearFilter; plano.minFilter = THREE.LinearMipmapLinearFilter; plano.generateMipmaps = true; plano.anisotropy = 8; plano.needsUpdate = true;
  const lee = (x, z) => { const i = Math.round((x - X0) * PX), j = Math.round((z - Z0) * PX); if (i < 0 || j < 0 || i >= N || j >= N) return [0, 0, 0, 0]; const k = (j * N + i) * 4; return [D[k] / 255, D[k + 1] / 255, D[k + 2] / 255, D[k + 3] / 255]; };
  /** Grosor de la nieve: nada en la calzada, un cordón a la orilla y ondas suaves en el césped. */
  const alto = (x, z) => { if (zanjas.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3])) return -2.6; if (llanos.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3])) return 0; const [a, p, w] = lee(x, z); let cerca = 0; for (const [i, j] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) cerca = Math.max(cerca, lee(x + i, z + j)[0]); const libre = 1 - Math.min(1, a * 1.6 + p * 1.4); return -0.012 + libre * (0.035 + 0.07 * ruido(x / 4.3, z / 4.3) + 0.03 * ruido(x / 1.3, z / 1.3) + cerca * 0.2 * ruido(x / 2.1 + 9, z / 2.1)) * (1 - w * 0.6); };
  const malla = (x0, x1, z0, z1, paso, f) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.round((x1 - x0) / paso), Math.round((z1 - z0) / paso)).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, f(p.getX(i), p.getZ(i))); g.computeVertexNormals(); return g; };

  uPlano.value = plano; const m = mSuelo ??= haceMaterial();
  for (const g of [malla(-150, 155, -90, 140, 1, alto), malla(X0 - 102, X0 + L + 102, Z0 - 102, Z0 + L + 102, 6, (x, z) => (zanjas.some((r) => x > r[0] - 6.1 && x < r[2] + 6.1 && z > r[1] - 6.1 && z < r[3] + 6.1) && x > -148 && x < 153 && z > -88 && z < 138 ? -3.4 : x > -148 && x < 153 && z > -88 && z < 138 ? -0.6 : -0.05))]) { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = 2; escena.add(o); }
  /** Plano de alturas de lo construido, para que los charcos reflejen los bloques: `muros` del mundo de colisiones y `nucleos` de los lotes. */
  const reflejos = (muros, nucleos = []) => {
    const n = 1024, c = document.createElement('canvas'), k = n / L; c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighten';
    const pinta = (x, z, hx, hz, co, si, y) => { const v = Math.min(255, Math.round((y / 40) * 255)); g.setTransform(co * k, si * k, -si * k, co * k, (x - X0) * k, (z - Z0) * k); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(-hx, -hz, hx * 2, hz * 2); };
    for (const b of muros) if (b.bala && b.y0 < 1.2 && b.y1 > 1.7) pinta(b.x, b.z, Math.max(b.hx, 0.4), Math.max(b.hz, 0.4), b.c, -b.s, b.y1); for (const b of nucleos) pinta(b.x, b.z, b.hx + 0.45, b.hz + 0.45, b.c, b.s, b.y + 0.45);
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; /* los niveles borrosos hacen de reflejo difuminado */ uAltos.value?.dispose(); uAltos.value = t;
    const d = g.getImageData(0, 0, n, n).data, m = 512, a = new Float32Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) a[j * m + i] = (Math.max(d[(j * 2 * n + i * 2) * 4], d[(j * 2 * n + i * 2 + 1) * 4], d[((j * 2 + 1) * n + i * 2) * 4]) / 255) * 40; sombraLarga(a, m, X0, Z0, L); /* hasta dónde llega la sombra de cada bloque, para la niebla */ return { a, m, x0: X0, z0: Z0, lado: L };
  };
  return { alto, lee, reflejos, soltar() { plano.dispose(); } };
}

function haceMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, map: texturas.nieve.map }); m.customProgramCacheKey = () => 'suelo';
  m.onBeforeCompile = (s) => {
    const t = texturas, u = { nN: t.nieve.normalMap, vD: t.nieve2.map, aD: t.asfalto.map, bD: t.asfalto2.map, bN: t.asfalto2.normalMap, pD: t.acera.map, pN: t.acera.normalMap, tD: t.barro.map };
    Object.assign(s.uniforms, uRel); s.uniforms.plano = uPlano; s.uniforms.altos = uAltos; for (const k in u) s.uniforms[k] = { value: u[k] };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position; vG=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${COMUN}
      varying vec3 vP, vG; uniform sampler2D altos,plano,${Object.keys(u).join(',')}; vec3 sN; float sR, sCh;
      // ruido sin detalle más fino que 12 cm (ni que un píxel, de lejos); m = metros que ocupa la textura
      float liso(sampler2D t, vec2 uv, float m, float px){ return textureLod(t,uv,log2(max(.12,px)*float(textureSize(t,0).x)/m)).g; }
      vec2 gira(vec2 p){ return vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8); }
      // relieve falso: de la nieve, del asfalto o de las losas, según lo que haya debajo
      float rsP; /* cuánto está pisada la nieve aquí */
      float rsH(vec2 p, vec3 w, float l){ float h=0.; if(w.x>.02){ if(rsP<.98) h+=w.x*(1.-rsP)*(.35+.65*textureLod(rlA,vec3(p/2.7,${CAPAS.indexOf('nieve')}.),l).r); if(rsP>.02) h+=w.x*rsP*textureLod(rlA,vec3(gira(p)/2.7,${CAPAS.indexOf('huellas')}.),l).r; } if(w.y>.02) h+=w.y*textureLod(rlA,vec3(gira(p)/3.1,${CAPAS.indexOf('asfalto2')}.),l).r; if(w.z>.02) h+=w.z*textureLod(rlA,vec3(p/2.4,${CAPAS.indexOf('acera')}.),l).r; return h; }`)
      .replace('#include <map_fragment>', `
      { vec2 p=vP.xz; vec4 k=texture2D(plano,(p-vec2(${X0}.,${Z0}.))/${L}.); float rsS=1.; vec2 rsN=vec2(0.);
        { vec3 r=vP-cameraPosition; float ds=length(r), f=rlF*smoothstep(15.,7.,ds), l=rlNiv(dFdx(p/2.7),dFdy(p/2.7)); if(f>.01){ r/=ds; float a=smoothstep(.3,.7,k.r), b=smoothstep(.4,.62,k.g)*(1.-a), co=max(.15,-r.y); rsP=max(smoothstep(.05,.3,k.b),smoothstep(-.1,.9,(texture2D(vD,gira(p)/37.+.61).g-.252)/.097)); /* hay huellas por donde se pasa y en corros sueltos */ vec3 w=vec3(1.-a-b,a,b); float ho=dot(w,vec3(.10+.05*rsP,.055,.06))*f; vec2 s=r.xz*(ho/co); int n=int(mix(24.,9.,co)); float pa=1./float(n), t=0., al=1., h=rsH(p,w,l), ha=h;
          for(int i=0;i<n;i++){ if(h>=1.-t) break; ha=h; al=1.-t; t+=pa; h=rsH(p+s*t,w,l); } float d0=al-ha, d1=h-(1.-t); t=max(0.,t-pa*(1.-clamp(d0/max(d0+d1,1e-4),0.,1.))); p+=s*t; vec3 L=rlLuz(vP,vec3(0.,1.,0.)); vec2 e=L.xz*(ho/max(.16,L.y)); float so=0., z=1.-t; { float e1=2.7/1024.*exp2(l)*1.5; h=rsH(p,w,l); rsN=clamp(vec2(rsH(p+vec2(e1,0.),w,l)-h,rsH(p+vec2(0.,e1),w,l)-h)*ho/e1,-1.4,1.4)*mix(1.,.22,a); /* el asfalto mojado, menos: si no, chispea */ } /* la cuesta del relieve: gira la normal para que la luz lo dibuje */ for(int i=1;i<=6;i++){ float q=float(i)/6., y=t*q; so=max(so,(rsH(p+e*y,w,l)-z-y)/(.10+q*.35)); } rsS=mix(1.,mix(.55,1.05,smoothstep(.1,.6,z))*mix(1.,.42,clamp(so*1.8,0.,1.)),f); } }
        // ruidos centrados en 0 y con desviación 1 (media y desviación medidas en cada textura)
        float g1=(texture2D(vD,gira(p)/7.3).g-.252)/.097, g2=texture2D(map,p/1.9).g, g3=(texture2D(vD,p/31.).g-.252)/.097; float n=clamp(g1*.15+g3*.12+(g2-.378)*2.4,-.5,.5);
        // lo mojado va con un ruido aparte, sin grano fino: si se recorta con el de la nieve, los reflejos salen a manchas duras del tamaño de un píxel
        float px=max(length(dFdx(vP)),length(dFdy(vP))), g2b=liso(map,p/1.9,1.9,px), g1b=(liso(vD,gira(p)/7.3,7.3,px)-.252)/.09, gsb=(liso(vD,gira(p)/17.,17.,px)-.252)/.097, g5b=(liso(vD,gira(p)/27.+.37,27.,px)-.252)/.097, nb=clamp(g1b*.12+g3*.12+(g2b-.378)*2.4,-.45,.45);
        // nieve: dos tamaños girados para que no se vea la repetición
        vec3 nieve=mix(texture2D(map,p/2.7).rgb,texture2D(vD,gira(p)/9.).rgb*vec3(1.5,1.5,1.3),.45); nieve=mix(vec3(dot(nieve,vec3(.333))),nieve,.6)*vec3(.93,.96,1.)*(1.08+.07*g3);
        vec3 nn=mix(texture2D(nN,p/2.7).xyz,texture2D(nN,gira(p)/8.1).xyz,.5)*2.-1.; float nr;
        float pis=smoothstep(.35,.75,k.b+n*.7)*(1.-k.r); vec3 tierra=texture2D(tD,p/2.4).rgb*.55; nieve=mix(nieve,mix(nieve*.62,tierra*.8,.62),pis*.8); nr=mix(.92,.5,pis); // barro pisado: húmedo
        float ces=smoothstep(.3,.85,k.a+n*.5); nieve=mix(nieve,mix(nieve*.72,tierra*vec3(1.02,1.,.72),.55),ces*.6);
        // asfalto: base vieja con nieve apelmazada, y rodadas mojadas más oscuras
        vec3 as=texture2D(aD,p/3.8).rgb, bs=texture2D(bD,gira(p)/3.1).rgb; float gs=(texture2D(vD,gira(p)/17.).g-.252)/.097, rod=smoothstep(.1,.42,k.b*.78+gs*.12+n*.42); vec3 apel=mix(as*vec3(.92,1.,1.),nieve*.8,smoothstep(-.6,1.3,gs+n*1.6)); vec3 ca=mix(apel,vec3(dot(bs,vec3(.333)))*vec3(.47,.48,.51),rod);
        vec3 na=mix(vec3(.5,.5,1.),texture2D(bN,gira(p)/3.1).xyz,.55+.45*rod)*2.-1.; float rodM=smoothstep(-.02,.62,k.b*.78+gsb*.12+nb*.42), ra=mix(.8,.15+.2*g2b+.08*g2,rodM);
        // agua: el asfalto pisado está mojado y en lo hundido se junta en charcos
        float hondo=g5b*.55+gsb*.3+k.b*.55+(.38-g2b)*1.1+(.378-g2)*.35;
        vec3 cp=texture2D(pD,p/2.4).rgb*.72, np=texture2D(pN,p/2.4).xyz*2.-1.; float np1=smoothstep(.42,.6,k.b*.55+.28+n*.9); // losas asomando entre la nieve
        cp*=mix(1.,.7,np1); float fa=smoothstep(.36,.6,k.r+n*.45), fp=smoothstep(.4,.62,k.g+n*.35)*(1.-fa)*np1;
        vec3 c=mix(mix(nieve,cp,fp),ca,fa); sN=mix(mix(nn,np,fp),na,fa); sN.xy+=vec2(-rsN.x,rsN.y); sR=mix(mix(nr,.26+.4*g2b,fp),ra,smoothstep(.26,.72,k.r+nb*.45));
        sCh=max(smoothstep(.40,1.05,hondo)*smoothstep(.25,.85,rodM)*smoothstep(.45,1.,fa), smoothstep(.95,1.3,hondo)*smoothstep(.6,1.,fp)); { float ba=smoothstep(.62,.88,k.b+n*.16)*(1.-fa)*(1.-fp); c=mix(c,tierra*vec3(.5,.46,.42)*(.75+.5*g2),ba*.9); sR=mix(sR,.36,ba); sCh=max(sCh,smoothstep(.82,.98,k.b+nb*.05)*(1.-fa)*(1.-fp)*smoothstep(-.8,.6,gsb+nb)); } /* barro de las rodadas, con agua en lo hundido */ c*=mix(1.,.5,smoothstep(0.,.5,sCh)); sN=mix(sN,vec3(0.,0.,1.),sCh); sR=mix(sR,.045,sCh);
        float orilla=(1.-abs(fa*2.-1.)); c*=1.-orilla*.22; c*=mix(rsS,1.,sCh); diffuseColor.rgb=c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=sR;')
      .replace('#include <normal_fragment_maps>', `{ vec3 g=normalize(vG); float mo=1.-smoothstep(.12,.72,sR), re=mix(.9,.13,mo); /* la película de agua alisa el grano: lo que pierde de relieve lo gana en reflejo borroso */ normal=normalize(mat3(viewMatrix)*normalize(vec3(g.x*(1.-sCh)+sN.x*re,g.y,g.z*(1.-sCh)-sN.y*re)));
        // si la normal cambia más deprisa que los píxeles, el brillo se ensancha en vez de salir a motas (Tokuyoshi y Kaplanyan; Material Advances in WWII)
        vec3 dx=dFdx(normal), dy=dFdy(normal); float va=min(.12,.6*(dot(dx,dx)+dot(dy,dy)))+dot(sN.xy,sN.xy)*.05*mo*(1.-sCh); roughnessFactor=pow(min(1.,pow(roughnessFactor,4.)+va),.25); }`)
      // reflejo de lo construido. No es un rayo que da o no da (eso sale a píxeles sueltos), sino un haz: alto y estrecho, como en el asfalto mojado de verdad, más ancho cuanto más rugoso
      // es el suelo y más lejos está lo reflejado. Se avanza en horizontal por el plano de alturas y se compara lo que levanta cada edificio con la inclinación del haz.
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { float esp=1.-smoothstep(.12,.72,sR); if(esp>.01){ vec3 g=normalize(vG), n0=normalize(vec3((g.x+sN.x*.10)*(1.-sCh),g.y,(g.z-sN.y*.10)*(1.-sCh))), R=reflect(normalize(vP-cameraPosition),n0); R.y=max(R.y,.004);
        float ho=max(length(R.xz),.05), pe=R.y/ho; vec2 ev=R.xz/ho; float an=mix(.035+.30*sR,.010,sCh), la=an*(.10+.9*R.y); // an = abertura de arriba abajo; la = de lado a lado
        float t=.5, ta=0., cu=0., th=60.; const vec2 o=vec2(${X0}.,${Z0}.);
        #define ALT(d) (textureLod(altos,(vP.xz+ev*(d)-o)/${L}.,log2(max(1.,(d)*la*2.*1024./${L}.))).r*40.-vP.y)
        for(int i=0;i<16;i++){ if((pe-an)*t>38.) break; float H=ALT(t), c=smoothstep(pe-an,pe+an,H/t); if(c>cu+.01){ float a=ta,b=t; for(int k=0;k<3;k++){ float m=(a+b)*.5; if(ALT(m)>H*.5) b=m; else a=m; } c=smoothstep(pe-an,pe+an,H/b); th=mix(b,th,cu/max(c,cu)); cu=max(cu,c); if(cu>.98) break; } ta=t; t=t*1.3+.2; }
        float ni=exp(-th*th*.000077); reflectedLight.indirectSpecular*=mix(1.,2.3,esp)*mix(1.,mix(1.,.3,ni),cu*esp);
        // en lo mojado se reflejan las ventanas encendidas de la fachada en la que da el haz: varias muestras de arriba abajo, con el borde tan blando como hueco hay entre ellas
        if(cu>.01){ float al=dot(vP.xz,vec2(-ev.y,ev.x)), y0=vP.y+pe*th, av=an*th/2.75, bl=clamp(la*th/2.9,.05,.9), ve=0., pt=0.;
          for(int k=-2;k<=2;k++){ float kk=float(k)*.42, p=exp(-kk*kk*1.6), bv=.07+av*.35; vec2 ce=vec2(al/2.9,(y0-.9)/2.75+kk*av), fr=abs(fract(ce)-.5); if(ce.y>-.2) ve+=p*smoothstep(.29+bl,.29-bl,fr.x)*mix(smoothstep(.30+bv,.30-bv,fr.y),.6,min(1.,av*.5))*step(.42,fract(sin(dot(floor(ce),vec2(12.9898,78.233)))*43758.5453)); pt+=p; }
          vec2 qh=vP.xz+ev*(th-2.); vec3 lu=lzLuz(vec3(qh.x,clamp(y0,0.,4.),qh.y)); reflectedLight.indirectSpecular+=min(lu*2.2,vec3(.9))*(ve/pt*.8+.12)*cu*esp*ni*(.05+.95*pow(1.-max(0.,dot(normalize(vViewPosition),normal)),4.)); } } }`);
  };
  return m;
}
