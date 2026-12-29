// Reescalado con nitidez y resolución automática. La escena se pinta a menos resolución y se agranda siguiendo la dirección de los bordes.
// `ampliada` adapta el paso EASU de FidelityFX Super Resolution 1 (AMD, licencia MIT: el texto está en LICENCIAS-IA.txt).
export const PASOS = [1, 0.85, 0.77, 0.67, 0.59, 0.5];
export const AMPLIA = `uniform vec2 res; uniform float reduce;
  vec3 tA(vec2 p){ vec3 c=textureLod(img,(p+.5)/res,0.).rgb; return c/(1.+max(c.r,max(c.g,c.b))); }
  float lA(vec3 c){ return c.b*.5+(c.r*.5+c.g); }
  void borde(inout vec2 dir, inout float len, float w, float a, float b, float c, float d, float e){
    float x=d-b, m=max(abs(d-c),abs(c-b)), l=clamp(abs(x)/max(m,1e-5),0.,1.); dir.x+=x*w; len+=l*l*w;
    float y=e-a; m=max(abs(e-c),abs(c-a)); l=clamp(abs(y)/max(m,1e-5),0.,1.); dir.y+=y*w; len+=l*l*w; }
  void toma(inout vec3 s, inout float sw, vec2 o, vec2 dir, vec2 l2, float lob, float clp, vec3 c){
    vec2 v=vec2(dot(o,dir),dot(o,vec2(-dir.y,dir.x)))*l2; float d=min(dot(v,v),clp), b=.4*d-1., a=lob*d-1.; b*=b; a*=a; b=1.5625*b-.5625; float w=b*a; s+=c*w; sw+=w; }
  vec3 ampliada(vec2 uv){
    vec2 q=uv*res-.5, f=floor(q); q-=f;
    vec3 b=tA(f+vec2(0,-1)), c=tA(f+vec2(1,-1)), e=tA(f+vec2(-1,0)), F=tA(f), g=tA(f+vec2(1,0)), h=tA(f+vec2(2,0)), i=tA(f+vec2(-1,1)), j=tA(f+vec2(0,1)), k=tA(f+vec2(1,1)), l=tA(f+vec2(2,1)), n=tA(f+vec2(0,2)), o=tA(f+vec2(1,2));
    float Lb=lA(b),Lc=lA(c),Le=lA(e),Lf=lA(F),Lg=lA(g),Lh=lA(h),Li=lA(i),Lj=lA(j),Lk=lA(k),Ll=lA(l),Ln=lA(n),Lo=lA(o); vec2 dir=vec2(0.); float len=0.;
    borde(dir,len,(1.-q.x)*(1.-q.y),Lb,Le,Lf,Lg,Lj); borde(dir,len,q.x*(1.-q.y),Lc,Lf,Lg,Lh,Lk); borde(dir,len,(1.-q.x)*q.y,Lf,Li,Lj,Lk,Ln); borde(dir,len,q.x*q.y,Lg,Lj,Lk,Ll,Lo);
    float r=dot(dir,dir); if(r<1./32768.) dir=vec2(1.,0.); else dir*=inversesqrt(r); len*=.5; len*=len;
    vec2 l2=vec2(1.+(1./max(abs(dir.x),abs(dir.y))-1.)*len,1.-.5*len); float lob=.5-.29*len, clp=1./lob; vec3 s=vec3(0.); float sw=0.;
    toma(s,sw,vec2(0,-1)-q,dir,l2,lob,clp,b); toma(s,sw,vec2(1,-1)-q,dir,l2,lob,clp,c); toma(s,sw,vec2(-1,1)-q,dir,l2,lob,clp,i); toma(s,sw,vec2(0,1)-q,dir,l2,lob,clp,j); toma(s,sw,-q,dir,l2,lob,clp,F); toma(s,sw,vec2(-1,0)-q,dir,l2,lob,clp,e);
    toma(s,sw,vec2(1,1)-q,dir,l2,lob,clp,k); toma(s,sw,vec2(2,1)-q,dir,l2,lob,clp,l); toma(s,sw,vec2(2,0)-q,dir,l2,lob,clp,h); toma(s,sw,vec2(1,0)-q,dir,l2,lob,clp,g); toma(s,sw,vec2(1,2)-q,dir,l2,lob,clp,o); toma(s,sw,vec2(0,2)-q,dir,l2,lob,clp,n);
    s=clamp(s/sw,min(min(F,g),min(j,k)),max(max(F,g),max(j,k))); return s/max(1.-max(s.r,max(s.g,s.b)),1e-3); }`;

/** Mide lo que tarda la tarjeta en cada imagen y decide a qué resolución pintar. modo: 0 = automática; si no, la escala fija. */
export class Ritmo {
  constructor(gl, aplica) { this.gl = gl; this.ex = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.aplica = aplica; this.modo = 0; this.i = 0; this.gpu = 0; this.cuadro = 16; this.espera = 4; this.mal = this.bien = 0; this.tope = 1000 / 60; this.freno = 20; }
  get escala() { return this.modo || PASOS[this.i]; }
  fija(modo) { this.modo = modo; this.mal = this.bien = 0; this.aplica(this.escala); }
  empieza() { const g = this.gl; if (!this.ex || this.q) return; this.q = g.createQuery(); g.beginQuery(this.ex.TIME_ELAPSED_EXT, this.q); this.abierta = true; }
  acaba() { if (this.abierta) { this.gl.endQuery(this.ex.TIME_ELAPSED_EXT); this.abierta = false; } }
  /** Una vez por imagen, con el tiempo real desde la anterior. */
  tick(dt) {
    dt = Math.min(dt, 0.1); const g = this.gl, ms = dt * 1000; this.cuadro += (ms - this.cuadro) * 0.05;
    if (this.q && !this.abierta && g.getQueryParameter(this.q, g.QUERY_RESULT_AVAILABLE)) { if (!g.getParameter(this.ex.GPU_DISJOINT_EXT)) { const v = g.getQueryParameter(this.q, g.QUERY_RESULT) / 1e6; this.gpu += (v - this.gpu) * (this.gpu ? 0.12 : 1); } g.deleteQuery(this.q); this.q = null; }
    if (this.modo) return; if (this.espera > 0) { if ((this.espera -= dt) <= 0) this.gpu = 0; return; } const n = PASOS.length - 1;
    const lento = this.cuadro > this.tope * 1.12, g0 = this.ex ? this.gpu : 0;
    // ¿ha servido el último paso? Si el que no llega es el procesador, quitar píxeles no arregla nada: se deshace y no se insiste en un rato
    if (this.prueba) { if ((this.mira -= dt) > 0) return; const [c, v] = this.prueba; this.prueba = null; if (this.cuadro > c * 0.94 && (!v || g0 > v * 0.94)) { this.pasa(-1); this.espera = 45; return; } }
    // se baja si no salen 60 imágenes por segundo, y se sube cuando sobra sitio para el paso siguiente
    const sube = this.i && g0 ? g0 * (0.35 + 0.65 * (PASOS[this.i - 1] / PASOS[this.i]) ** 2) : 0; this.mal = lento && (!g0 || g0 > this.tope * 0.7) ? this.mal + dt : 0; this.bien = !lento && sube < this.tope * 0.72 ? this.bien + dt : 0;
    if (this.mal > 1 && this.i < n) { this.prueba = [this.cuadro, g0]; this.mira = 1.2; this.pasa(1); } else if (this.i && this.bien > (g0 ? 4 : this.freno)) { if (!g0) this.freno *= 2; this.pasa(-1); }
  }
  pasa(d) { this.i = Math.max(0, Math.min(PASOS.length - 1, this.i + d)); this.mal = this.bien = 0; this.espera = 1.5; this.gpu = 0; this.aplica(this.escala); }
}
