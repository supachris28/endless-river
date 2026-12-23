// Ground, water and the ripples the boat leaves behind.
import * as THREE from 'three';
import { U, COMMON, LIT, mat, pass, draw } from './gfx.js';

const idxCache = {};
export function gridIndex(N, skirts) {
  const key = N + '' + skirts; if (idxCache[key]) return idxCache[key];
  const V = N + 1, a = [], q = (a0, b, c, d) => a.push(a0, c, b, b, c, d);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * V + i; if ((i + j) & 1) a.push(k, k + V, k + 1, k + 1, k + V, k + V + 1); else a.push(k, k + V, k + V + 1, k, k + V + 1, k + 1); }
  if (skirts) for (let e = 0; e < 4; e++) for (let i = 0; i < N; i++) {
    const s = V * V + e * V + i, k = m => (e === 0 ? m : e === 1 ? N * V + m : e === 2 ? m * V : m * V + N);
    a.push(k(i), k(i + 1), s, s, k(i + 1), s + 1, k(i), s, k(i + 1), s, s + 1, k(i + 1));
  }
  return (idxCache[key] = new THREE.BufferAttribute(new (V * V > 60000 ? Uint32Array : Uint16Array)(a), 1));
}

export function groundMaterial(T, defines = {}) {
  const vs = /* glsl */`attribute vec4 tint,gmat,mn; attribute float mh; uniform vec3 uHome; varying vec3 vP,vN; varying vec4 vT,vM; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=normal;
    #ifndef FAR
    vec2 r=mn.w>.5?vec2(118.,168.):mn.w>-.5?vec2(290.,392.):vec2(1e6,2e6); float m=smoothstep(r.x,r.y,distance(w.xz,uHome.xz)); w.y=mix(w.y,mh,m); vN=mix(normal,mn.xyz,m);
    #endif
    vP=w.xyz; vT=tint; vM=gmat; vec4 e=viewMatrix*w; gl_Position=projectionMatrix*e;
    #ifdef FAR
    vec4 bk=projectionMatrix*vec4(e.xyz*(1.+45./length(e.xyz)),1.); gl_Position.z=bk.z/bk.w*gl_Position.w; // sits just behind the detailed land
    #endif
    }`;
  const fs = COMMON + LIT + /* glsl */`
  precision highp sampler2DArray; uniform sampler2DArray uAlb,uNor; uniform sampler2D uWater; varying vec3 vP,vN; varying vec4 vT,vM; uniform vec3 uHome; uniform vec2 uReach; uniform float uShow;
  vec4 A(vec2 u,float l){ vec4 c=texture(uAlb,vec3(u,l)); c.rgb*=c.rgb; return c; }
  void main(){
    #ifdef EDGE
    float eg=1.-smoothstep(uReach.x,uReach.y,distance(vP.xz,uHome.xz)); if(eg<=.002) discard;
    #endif
    #ifdef FAR
    if(distance(vP.xz,uHome.xz)<uReach.x) discard;
    #ifdef PRE
    gl_FragColor=vec4(0.); return;
    #endif
    if(vP.y<-.05){ vec3 v=normalize(vP-cameraPosition); gl_FragColor=vec4(fogged(sky(normalize(vec3(v.x,abs(v.y)+.06,v.z)),2.)*.72,vP),uShow); return; }
    #endif
    float dist=length(vP-cameraPosition); vec3 n=normalize(vN); vec3 tint=vT.rgb*2.318; vec2 u=vP.xz*.25,u2=vP.zx*.0625+.37;
    float nz=texture(uNoise,vP.xz/128.).r; float steep=smoothstep(.86,.70,n.y+(nz-.5)*.22);
    float rock=max(steep*smoothstep(.15,.5,vM.r),smoothstep(.74,.60,n.y+(nz-.5)*.2)*.0+steep*vM.r); float dirt=max(vM.g,steep*(1.-rock)*.9),sand=vM.b;
    float under=smoothstep(.05,-.25,vP.y); sand=max(sand,under*.9)*(1.-rock);
    float far=smoothstep(25.,140.,dist);
    vec4 g=A(u,0.),g2=A(u2,0.); vec3 gc=mix(g.rgb*.84*(.55+g2.rgb/vec3(.155,.19,.06)*.45),vec3(.118,.155,.046)*(.62+.38*g2.rgb/vec3(.155,.19,.06)),far*.75)*tint*vec3(.80,.94,.84);
    gc*=.8+.45*texture(uNoise,vP.xz/32.+.2).b*1.; float gh=g.a+.1;
    vec4 d=A(u,1.); vec3 dc=mix(d.rgb,vec3(.17,.12,.075),far*.5)*mix(vec3(1),tint*1.05,.55); dc=mix(dc,dc*vec3(1.8,.95,.55),vT.a*.7);
    vec4 s=A(u,3.); vec3 sc=s.rgb;
    float wg=1.; float k=sat((dirt*1.25-.12+(d.a-gh)*.55-.5)*4.+.5); vec3 c=mix(gc,dc,k); float hh=mix(gh,d.a,k),lay=k;
    float ks=sat((sand*1.3-.12+(s.a-hh)*.5-.5)*4.+.5); c=mix(c,sc,ks);
    vec3 tn=mix(mix(texture(uNor,vec3(u,0.)).xyz,texture(uNor,vec3(u,1.)).xyz,k),texture(uNor,vec3(u,3.)).xyz,ks); float ao=mix(mix(texture(uNor,vec3(u,0.)).a,texture(uNor,vec3(u,1.)).a,k),texture(uNor,vec3(u,3.)).a,ks); tn=tn*2.-1.; tn.xy*=(1.-far*.8);
    vec3 N=normalize(n+vec3(tn.x,0.,tn.y)*.8); float rough=.95;
    if(rock>.01){ vec3 b=pow(abs(n),vec3(4.)); b/=b.x+b.y+b.z; float sR=.125; 
      vec4 rx=A(vP.zy*sR,2.),rz=A(vP.xy*sR,2.),ry=A(vP.xz*sR,2.),rf=A(vP.xz*.03125+vP.y*.021,2.); vec3 rc=rx.rgb*b.x+rz.rgb*b.z+ry.rgb*b.y; float rh=rx.a*b.x+rz.a*b.z+ry.a*b.y;
      vec3 q=(texture(uNor,vec3(vP.zy*sR,2.)).xyz*2.-1.),w=(texture(uNor,vec3(vP.xy*sR,2.)).xyz*2.-1.); vec3 rn=normalize(n+vec3(0.,q.y,q.x)*b.x*.9+vec3(w.x,w.y,0.)*b.z*.9);
      float band=texture(uNoise,vec2(vP.y*.028+nz*.12,.31)).r; rc*=(.62+.9*rf.a)*(.72+.6*band); rc=mix(rc,rc*vec3(.62,.72,.42),smoothstep(.5,.85,n.y+nz*.3)*.7);
      float kr=sat((rock*1.35-.18+(rh-hh)*.5-.5)*5.+.5); c=mix(c,rc,kr); N=normalize(mix(N,rn,kr)); ao=mix(ao,smoothstep(.1,.6,rh),kr); rough=mix(rough,.8,kr); }
    float snow=smoothstep(165.,245.,vP.y+nz*60.)*smoothstep(.45,.72,n.y)*step(.1,vM.r); c=mix(c,vec3(.78,.82,.88),snow); 
    float wet=smoothstep(.32,-.02,vP.y+(nz-.5)*.2); c*=1.-.5*wet; rough=mix(rough,.35,wet*.8);
    float sh=shadowAt(vP,n); vec3 o;
    if(vP.y<0.){ vec2 w=vP.xz; float ca=min(texture(uWater,w/8.+uTime*vec2(.021,.013)).z,texture(uWater,w.yx/5.33333-uTime*vec2(.017,.02)).z); ca=pow(sat(1.35-abs(ca-.47)*5.),5.); float at=exp(vP.y*.55); sh*=at*(.7+1.1*ca*smoothstep(0.,-.35,vP.y)*exp(vP.y*.6)); o=c/PI*(uSunCol*sat(dot(N,uSunDir))*sh+ambient(N)*at); }
    else o=lit(c,N,rough,mix(.55+.45*ao,.85,far),vP,sh,.03+.02*wet);
    gl_FragColor=vec4(fogged(o,vP),0.);
    #ifdef FAR
    gl_FragColor.a=uShow;
    #endif
    #ifdef EDGE
    gl_FragColor.a=eg;
    #endif
  }`;
  return mat(vs, fs, { defines, uniforms: { uShow: { value: 1 }, uAlb: { value: T.alb }, uNor: { value: T.nor }, uWater: { value: T.water } } });
}
// Distant land beyond the detailed tiles. A new copy melts in over the old one, then the old one melts away
export const FADE = { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
export class FarLand {
  constructor(T) {
    this.group = new THREE.Group(); this.solid = groundMaterial(T, { FAR: 1 }); this.solid.uniforms.uShow.value = 0; this.next = null; this.t = 2; this.any = false; this.on = 0;
    this.s = [0, 1].map(() => { const g = new THREE.BufferGeometry(), fade = groundMaterial(T, { FAR: 1 }); Object.assign(fade, FADE); const pre = groundMaterial(T, { FAR: 1, PRE: 1 }); Object.assign(pre, { transparent: true, colorWrite: false }); const m = new THREE.Mesh(g, this.solid), p = new THREE.Mesh(g, pre); for (const q of [m, p]) { q.frustumCulled = false; q.visible = false; this.group.add(q); } return { m, p, fade, x: 0, z: 0 }; });
  }
  accept(o) { if (this.any && this.t < 2) { this.next = o; return; }
    this.on ^= 1; const s = this.s[this.on], g = new THREE.BufferGeometry(), { A, R } = o; s.m.geometry.dispose(); s.m.geometry = s.p.geometry = g; s.x = o.bx; s.z = o.bz; g.setAttribute('position', new THREE.BufferAttribute(o.pos, 3)); g.setAttribute('tint', new THREE.BufferAttribute(o.tin, 4, true)); g.setAttribute('gmat', new THREE.BufferAttribute(o.mat, 4, true));
    if (!this.ix) { const ix = []; for (let r = 0; r < R - 1; r++) for (let a = 0; a < A; a++) { const p = r * A + a, q = r * A + (a + 1) % A; if (r & 1) ix.push(p, q, q + A, p, q + A, p + A); else ix.push(p, q, p + A, q, q + A, p + A); } this.ix = new THREE.BufferAttribute(new Uint16Array(ix), 1); } g.setIndex(this.ix); g.computeVertexNormals(); this.t = this.any ? 0 : 2; this.any = true;
  }
  step(dt, O) {
    this.t = Math.min(2, this.t + dt / 7); if (this.t >= 2 && this.next) { const n = this.next; this.next = null; this.accept(n); } const e = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
    this.s.forEach((s, i) => { const cur = i === this.on, a = cur ? e(this.t) : 1 - e(this.t - 1); s.m.visible = this.any && a > .002; const f = a < .998; s.p.visible = s.m.visible && f; s.m.material = f ? s.fade : this.solid; s.fade.uniforms.uShow.value = a; s.m.renderOrder = f ? 52 : 20; s.p.renderOrder = 51; for (const q of [s.m, s.p]) q.position.set(s.x - O.x, 0, s.z - O.z); });
  }
}

// The shape of the water around a planing launch, in the boat's own frame: q.x to the side, q.y aft of the middle
export const WAKE = /* glsl */`
uniform vec4 uBoat,uWk; uniform mat4 uBoatInv; uniform vec2 uWs; uniform sampler2D uWat; uniform vec3 uWatC;
float sq(float x){ return x*x; }
float p72(float x){ x=clamp(x,0.,1.); return sqrt(x)*(.70+.30*x); }                      // about x^0.72
float beamAt(float u){ float a=min(max(u,0.)/.45,1.),t=min(max(u-.45,0.)/.55,1.); return 1.1*(.84+.16*sin(a*1.5708))*p72(1.-t*t*(.72+.28*t)); }
vec2 toBoat(vec2 p){ vec2 d=p-uBoat.xy; return vec2(d.x*uBoat.w+d.y*uBoat.z,-d.x*uBoat.z+d.y*uBoat.w); }
float hullHalf(float z){ return .86*beamAt(clamp((3.7-z)/7.4,0.,1.)); }
// True for any point inside the boat itself, measured on the boat's own (pitching, rolling) hull lines
bool inHull(vec3 w){ vec3 q=(uBoatInv*vec4(w,1.)).xyz; float u=(3.7-q.z)/7.4; if(u<-.01||u>.99||q.y>.95) return false;
  float ku=max(u-.6,0.)/.4,B=beamAt(u),s=.60+.06*(1.-u)*(1.-u)+.30*u*u+.085,k=-.36+ku*ku*(.80+.20*ku)*.98,y0=k+(.22+.16*u)*.9,x0=B*(.74+.1*(1.-u))*(1.-.35*max(0.,u-.6));
  if(q.y<k||q.y>s) return false; float x=q.y<y0?x0*sqrt(max(0.,(q.y-k)/max(y0-k,.01))):x0+(B-x0)*p72((q.y-y0)/max(s-.085-y0,.01)); return abs(q.x)<x-.012; }
// uWs.x is the sideways drift of the wake per metre travelled, uWs.y the speed through the water
float bowLine(float z,float e){ return hullHalf(min(z,3.4))+.06+uWs.x*e; }
float hollow(){ return .35+.50*uWs.y; } // the sides fall in at a fixed rate, so the hole lengthens with speed
float shape(vec2 q){ // x: speed 0..1, y: propeller 0..1, z: where the stem meets the water, w: turn
  float k=uWk.x,ax=abs(q.x),b=q.y-3.62,h=0.; float lean=1.+clamp(uWk.w*sign(q.x),-.6,.6);
  float L=hollow(),sh=smoothstep(.06,.5,k);
  float close=.98*(1.-.62*smoothstep(0.,L*1.9,max(b,0.)));                                      // the hole behind the transom, closing as the sides fall in
  h-=(.05+.34*k)*sh*smoothstep(-.12,.05,b)*exp(-sq(max(b,0.)/(L*.95)))*smoothstep(close+.16,close-.22,ax);
  h+=.30*k*sh*exp(-sq((b-L*1.45)/(L*.55)))*exp(-ax*ax/(.30+.10*L));                           // where they meet the water jumps up
  h-=.10*k*sh*exp(-sq((b-L*2.5)/(L*.6)))*exp(-ax*ax/1.1); h+=.09*k*sh*exp(-sq((b-L*3.5)/(L*.7)))*exp(-ax*ax/1.6);
  if(b>-1.2){ float c=.98+max(b,0.)*uWs.x,w=.13+.035*max(b,0.); h+=(.04+.18*k)*sh*lean*exp(-sq((ax-c)/w))*exp(-max(b,0.)/(2.+5.*k))*smoothstep(-.9,.35,b); }   // ridges thrown off the stern corners
  float d=q.y-uWk.z; if(d>-.6){ float e=max(d,0.),c=bowLine(q.y,e),w=.10+.05*e; float u=(ax-c)/(ax>c?w*1.7:w*.62),r=1./(1.+u*u+.5*u*u*u*u); h+=(.04+.33*k)*sh*lean*r*smoothstep(-.35,.7,d)*exp(-e/(1.3+2.5*k)); // bow wave peeling away
    h-=.08*k*sh*exp(-sq((ax-c+.34+.05*e)/(.2+.04*e)))*smoothstep(.6,1.8,d)*exp(-e/3.)*smoothstep(.6,-.6,b); }
  return h; }
vec3 froth(vec2 q){ // white water: churn, crests, hull line
  float k=uWk.x,pr=uWk.y,ax=abs(q.x),b=q.y-3.62,sh=smoothstep(.10,.6,k); float lean=1.+clamp(uWk.w*sign(q.x),-.6,.6); float L=hollow();
  float cw=.95*exp(.2*log(1.+max(b,0.)/.95)); /* a turbulent wake widens only as the fifth root of distance */ float ch=max(k*.95,pr*.75)*smoothstep(-.02,.35,b)*exp(-max(b-L,0.)/(5.+9.*k))*smoothstep(cw,cw*.3,ax); ch*=.75+.35*smoothstep(L*.6,L*1.5,b);
  float c=.98+max(b,0.)*uWs.x,w=.13+.035*max(b,0.); float cr=sh*lean*exp(-sq((ax-c+.03)/(w*1.1)))*exp(-max(b,0.)/(2.+4.*k))*smoothstep(-.5,.2,b);
  float d=q.y-uWk.z,e=max(d,0.); c=bowLine(q.y,e); w=.10+.05*e; cr+=1.05*sh*lean*exp(-sq((ax-c-.02)/(w*.95)))*smoothstep(-.1,.5,d)*exp(-e/(1.2+2.6*k));
  float hl=smoothstep(.06,.4,k)*exp(-max(ax-hullHalf(q.y),0.)*8.)*smoothstep(.1,.9,d)*step(b,.1);
  return vec3(ch,cr,hl*.8); }
`;

export function waterMaterial(T, own, patch) {
  const vs = patch ? 'uniform sampler2D uSim; uniform float uSimR,uTime; uniform vec2 uSimC; uniform sampler2D uNoise,uKw; uniform vec3 uKwC;' + WAKE + /* glsl */`varying vec3 vP; varying vec4 vW,vR; varying vec3 vQ; uniform mat4 uReflM;
    void main(){ vec2 q=position.xz,p=uBoat.xy+vec2(q.x*uBoat.w-q.y*uBoat.z,q.x*uBoat.z+q.y*uBoat.w); vec2 e=min(vec2(9.-abs(q.x)),vec2(q.y+7.,19.-q.y)); float f=smoothstep(0.,2.4,min(e.x,min(e.y,min(q.y+7.,19.-q.y)))); vec2 u=(p-uSimC)/uSimR+.5; float out1=smoothstep(.1,1.5,max(abs(q.x)-hullHalf(q.y),abs(q.y)-3.7));
      vec3 fr=froth(q); float lump=(textureLod(uNoise,p/3.2+uTime*.05,0.).b-.5)*.34+(textureLod(uNoise,p/1.28-uTime*.07,0.).b-.5)*.16; float rag=.62+.85*textureLod(uNoise,p/11.,0.).b*textureLod(uNoise,p/4.6+.3,0.).g*2.; float h=shape(q)*mix(1.,rag,smoothstep(.9,1.6,abs(q.x)))+(textureLod(uSim,u,0.).r*.3+textureLod(uKw,(p-uKwC.xy)/uKwC.z+.5,0.).r)*out1+lump*min(fr.x*1.1+fr.y*1.25,1.2)*uWk.x; h*=f;
      vec4 w=vec4(p.x,h,p.y,1.); vP=w.xyz; vQ=vec3(q,f); vec2 wu=vec2((p.x-uWatC.x)/uWatC.z+.5,.5-(p.y-uWatC.y)/uWatC.z); vW=textureLod(uWat,wu,0.); vW.x+=h; vR=uReflM*vec4(p.x,0.,p.y,1.); gl_Position=projectionMatrix*viewMatrix*w; }`
    : /* glsl */`attribute vec4 wat; varying vec3 vP; varying vec4 vW,vR; uniform mat4 uReflM; void main(){ vec4 w=modelMatrix*vec4(position.x,0.,position.z,1.); vP=w.xyz; vW=wat; vR=uReflM*w; gl_Position=projectionMatrix*viewMatrix*w; }`;
  const fs = COMMON + WAKE + /* glsl */`
  varying vec3 vP; varying vec4 vW,vR;
  #ifdef PATCH
  varying vec3 vQ;
  #endif
  uniform sampler2D uWater,uRefl,uSim,uKw; uniform vec3 uKwC; uniform float uReflOn,uWave,uSimR; uniform vec3 uHome; uniform vec2 uReach; uniform vec2 uSimC; uniform vec3 uBody;
  void main(){
    if(vW.x<-.9) discard;
    #ifdef PATCH
    vec2 bq=vQ.xy; if(bq.y<3.63&&bq.y>uWk.z+.1&&abs(bq.x)<hullHalf(bq.y)*.93) discard; if(inHull(vP)) discard;
    #else
    vec2 bq=toBoat(vP.xz); if(abs(bq.x)<8.95&&bq.y>-6.95&&bq.y<18.95) discard;
    #endif
    vec3 v=cameraPosition-vP; float dist=length(v); v/=dist; vec2 p=vP.xz,fl=vW.yz*.75;
    float a0=uTime*.1,f0=fract(a0),f1=fract(a0+.5),w=abs(1.-2.*f0); vec2 o0=fl*f0*10.,o1=fl*f1*10.+.0,wd=uTime*vec2(.06,.11);
    vec2 s=vec2(0.);
    #define N2(q,k) (mix(texture(uWater,((q)-o0)*k).xy,texture(uWater,((q)-o1)*k+.43).xy,w)-.5)
    float pn=texture(uNoise,p/256.+uTime*vec2(.0021,.0034)).g; float gust=smoothstep(.40,.66,pn+.18*(texture(uNoise,p/64.-uTime*.004).r-.5));
    float amp=mix(.16,1.,gust)*uWave;
    s+=N2(p+wd*3.,.03125)*.55; s+=N2(p.yx*vec2(1,-1)+wd*4.,.125).yx*vec2(-1,1)*.42*amp;
    float fd=1.-smoothstep(30.,220.,dist); if(fd>0.){ s+=N2(p+wd*2.5,.5)*.34*amp*fd; 
      #ifdef FINE
      s+=N2(p.yx+wd*1.5,1.375).yx*.16*amp*fd*fd;
      #endif
    }
    s*=.24*smoothstep(-.05,.5,vW.x);
    { vec2 kq=(p-uKwC.xy)/uKwC.z; if(max(abs(kq.x),abs(kq.y))<.498){ vec2 kg=texture(uKw,kq+.5).gb; 
      #ifdef PATCH
      kg*=smoothstep(.0,1.,max(abs(bq.x)-hullHalf(bq.y),abs(bq.y)-3.7));
      #endif
      s-=kg; } }
    float foam=0.; vec2 q=(p-uSimC)/uSimR; if(max(abs(q.x),abs(q.y))<.495){ vec2 uv=q+.5; float e=1./SIMN; vec4 c=texture(uSim,uv); vec2 g=vec2(texture(uSim,uv+vec2(e,0)).r-texture(uSim,uv-vec2(e,0)).r,texture(uSim,uv+vec2(0,e)).r-texture(uSim,uv-vec2(0,e)).r)/(2.*e*uSimR); g*=.6; g/=1.+length(g)*3.;
      #ifdef PATCH
      g*=smoothstep(.1,1.5,max(abs(bq.x)-hullHalf(bq.y),abs(bq.y)-3.7));
      #endif
 s-=g*smoothstep(.495,.40,max(abs(q.x),abs(q.y))); foam=c.b; }
    #ifdef PATCH
    vec3 fr=froth(bq); { const float e=.05; vec2 g=vec2(shape(bq+vec2(e,0))-shape(bq-vec2(e,0)),shape(bq+vec2(0,e))-shape(bq-vec2(0,e)))/(2.*e)*vQ.z; g*=mix(1.,.62+1.7*texture(uNoise,p/11.).b*texture(uNoise,p/4.6+.3).g,smoothstep(.9,1.6,abs(bq.x))); float mx=min(fr.x+fr.y*.95,1.)*uWk.x; vec2 t1=(texture(uWater,p*.9+uTime*.05).xy-.5)+(texture(uWater,p.yx*.37-uTime*.04).xy-.5); s-=vec2(g.x*uBoat.w-g.y*uBoat.z,g.x*uBoat.z+g.y*uBoat.w); s+=t1*(.06*smoothstep(.1,.6,uWk.x)*exp(-max(abs(bq.x)-1.2,0.)*.7)+.75*mx)*vQ.z; }
    #endif
    vec3 n=normalize(vec3(s.x,1.,s.y)); float nv=sat(dot(n,v)); float F=.02+.98*pow(1.-max(nv,.02),5.); F=mix(F,F*.82,smoothstep(40.,300.,dist));
    vec3 R=reflect(-v,n); R.y=abs(R.y)+.01; vec3 rf;
    if(uReflOn>.5){ vec2 u=vR.xy/vR.w; vec2 rt=normalize(vec2(-v.z,v.x)); vec2 fw=normalize(-v.xz); float gr=sat(v.y); vec2 ls=s/(1.+length(s)*1.6); vec2 df=vec2(dot(ls,rt)*(.10+.5*gr),dot(ls,fw)*.55);
      u=clamp(u+df,.002,.998); rf=textureLod(uRefl,u,0.).rgb;
      #ifdef FINE
      float sp=(.006+.03*gust*uWave)*smoothstep(6.,90.,dist); rf=rf*.4+.3*(textureLod(uRefl,clamp(u+vec2(0,sp),.002,.998),0.).rgb+textureLod(uRefl,clamp(u-vec2(0,sp),.002,.998),0.).rgb);
      #endif
    } else { rf=sky(normalize(R),1.5); float bank=max(-vW.w,1.); float tr=1.-smoothstep(.1,3.4,R.y/length(R.xz)*(bank+3.)/9.*2.2+(texture(uNoise,p/32.).g-.5)*1.6); tr*=.75+.5*(texture(uNoise,p/64.+R.xz*.1).r-.5); vec3 tc=ambient(vec3(R.x,.2,R.z))*vec3(.022,.034,.012)+uSunCol*vec3(.006,.009,.002); rf=mix(rf,mix(tc,sky(normalize(vec3(R.x,.05,R.z)),4.),1.-exp(-uFog.x*(dist+bank*4.))),sat(tr)); }
    float sh=shadowAt(vP,vec3(0,1,0)); float rough=mix(.05,.13,smoothstep(20.,250.,dist)); vec3 spec=uSunCol*sh*min(ggx(n,v,uSunDir,rough),260.)*(.02+.98*pow(1.-sat(dot(normalize(v+uSunDir),v)),5.));
    vec3 amb=ambient(vec3(0,1,0)); float dep=max(vW.x,0.); float path=dep/max(v.y*.75+.3,.3); vec3 body=uBody*(uSunCol*max(uSunDir.y,0.)*(.35+.65*sh)*.55+amb*.8)/PI; body+=uBody*vec3(.9,1.5,.7)*uSunCol*sh*pow(sat(dot(-v,uSunDir)*.5+.5),4.)*sat(length(s)*2.2)*.12;
    body+=lamp(vP,vec3(0,1,0))*uBody*.8;
    float al=1.-exp(-path*1.05); al=mix(al,1.,smoothstep(120.,320.,dist)*step(.1,dep));
    // foam: churned streaks from the propeller, thin line at the shore
    float fn=texture(uNoise,(p-o0)/8.).b*mix(1.,0.,w)+texture(uNoise,(p-o1)/8.+.3).b*w; float f2=texture(uNoise,p/4.+uTime*.01).r; { float f3=texture(uNoise,p/2.+uTime*.013).b,f4=texture(uWater,p/2.-uTime*.02).z; foam=smoothstep(.34,.88,foam*.95+(fn-.5)*1.1+(f3-.5)*.9+(f4-.5)*.5)*sat(foam*2.6); }
    foam+=smoothstep(.13,.02,dep)*smoothstep(-.02,.03,dep)*smoothstep(.45,.7,fn+.12*sin(uTime*.9+p.x*.3+p.y*.2))*.22; foam=sat(foam)*.85;
    #ifdef PATCH
    { float a1=texture(uNoise,p/4.+uTime*.012).b,a2=texture(uNoise,p/1.6-uTime*.02).b,a3=texture(uWater,p*1.1+uTime*.03).z,a4=texture(uNoise,p/.64).b; float nn=a1*.34+a2*.34+a3*.16+a4*.16-.5; fr=clamp(fr,0.,2.); float w0=fr.x*1.02+fr.y*.92+fr.z*.62; float fm=smoothstep(.36,.74,w0+nn*1.55)*sat(w0*3.); fm=max(fm,.30*smoothstep(.10,.7,w0)); foam=max(foam,fm*vQ.z*.97); }
    #endif
    vec3 fc=vec3(.80,.83,.82)/PI*(uSunCol*max(dot(n,uSunDir)*.7+uSunDir.y*.3,.06)*sh+ambient(n))+lamp(vP,vec3(0,1,0))*.3;
    vec3 c=rf*F+spec+body*al*(1.-F); float cov=1.-(1.-al)*(1.-F); c=mix(c,fc,foam); cov=mix(cov,1.,foam);
    float edge=smoothstep(-.06,.05,vW.x+ .02)*(1.-smoothstep(uReach.x,uReach.y,distance(vP.xz,uHome.xz))); c*=edge; cov*=edge;
    vec3 fg=fogged(c/max(cov,.02),vP); gl_FragColor=vec4(fg*cov,cov);
  }`;
  return mat(vs, fs, { uniforms: own, defines: patch ? { SIMN: '512.', PATCH: 1 } : { SIMN: '512.' }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor });
}

// The travelling wake, from the linear theory of ship waves on deep water (Kelvin 1887; Rabaud & Moisy 2013;
// Darmon, Benzaquen & Raphael 2014). Water waves obey w^2 = g k, so the pattern that keeps pace with a boat at speed U has
// k = (g/U^2)(1+t^2) for waves heading at slope t from the track. Each point sees two of them, from the two roots t.
// Their size follows from the weight of the boat and the length and beam of the hull, which is what narrows the
// visible V from 19.5 degrees at walking pace to about 10 degrees at full speed.
export const wakeSlope = (U, L = 6.4) => { const q = 2 * Math.PI * U * U / (9.81 * L); return q > 1.5 ? Math.sqrt(q - 1) / (2 * q - 1) : 1 / Math.sqrt(8); };
const PN = 30;
export class ShipWaves {
  constructor(r) {
    this.r = r; this.R = 104; this.c = new THREE.Vector3(0, 0, this.R); this.pts = []; this.u = 0; const P = []; for (let i = 0; i < PN; i++) P.push(new THREE.Vector4());
    this.m = pass(/* glsl */`uniform vec4 P[${PN}]; uniform vec3 c; uniform float dx;
      void part(float X,float Y,float U,float xo,float kind,inout vec3 o){ // kind 0: body of the hull, 1: its bow and stern
        X-=xo; float on=smoothstep(.2,2.6,X); if(on<=0.) return; X=max(X,.2); float sy=Y<0.?-1.:1.,y=max(abs(Y),.05),k0=9.81/(U*U),D=X*X-8.*y*y,q=sqrt(max(D,0.));
        float a=mix(2.,1.4,smoothstep(4.,7.,U)),tail=exp(-.5*k0*pow(max(-D,1e-6),.75)/sqrt(max(X,.5)));
        for(int i=0;i<2;i++){ float sg=i==0?1.:-1.,t=(-X+sg*q)/(4.*y),t2=1.+t*t,s=sqrt(t2),ph=k0*s*(X+y*t); vec2 k=k0*s*vec2(1.,t);
          float f2=abs(k0*(X+y*t*(3.+2.*t*t)))/(s*t2),f3=k0*abs(3.*(y-X*t))/(t2*t2*s); float den=sqrt(f2*f2+1.1025*pow(max(f3,1e-9),1.3333));
          float G=exp(-k.y*k.y*.125)*(kind<.5?.84*exp(-k.x*k.x*a*a*.5):.08*exp(-k.x*k.x*.101)); G*=exp(-dot(k,k)*dx*dx*.35);
          float A=k0*k0*1.5/3.14159*t2*G*sqrt(6.28318/max(den,1e-5))*tail*on; float st=A*length(k); A/=sqrt(1.+st*st*9.); float p=ph+sg*.785398; o+=vec3(A*sin(p),A*cos(p)*vec2(k.x,k.y*sy)); } }
      void main(){ vec2 p=(vUv-.5)*c.z+c.xy; float best=1e9,X=0.,Y=0.,U=0.; vec2 T=vec2(0.,1.);
        for(int i=0;i<${PN - 1};i++){ vec2 a=P[i].xy,d=P[i+1].xy-a; float l=length(d); if(l<.01) continue; d/=l; float t=dot(p-a,d),tc=clamp(t,0.,l); vec2 e=p-a-d*tc; float r=dot(e,e); if(r<best){ best=r; float f=tc/l; T=normalize(d); X=P[i].z+(i==0||i==${PN - 2}?t:tc); U=mix(P[i].w,P[i+1].w,f); Y=dot(p-a,vec2(-d.y,d.x)); } }
        vec3 o=vec3(0.); if(U>.5&&X>-3.&&abs(Y)<.42*(X+4.)+2.){ part(X,Y,U,0.,0.,o); part(X,Y,U,-2.6,1.,o); part(X,Y,U,3.4,1.,o); }
        o*=smoothstep(.6,1.7,U)*smoothstep(76.,48.,X); vec2 w=abs(vUv-.5); o*=smoothstep(.5,.44,max(w.x,w.y)); vec2 g=T*o.y+vec2(-T.y,T.x)*o.z; gl_FragColor=vec4(o.x,g,1.); }`, { P: { value: P }, c: { value: this.c }, dx: { value: .4 } });
    this.setSize(256);
  }
  setSize(n) { if (this.n === n) return; this.n = n; this.t?.dispose(); this.t = new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, depthBuffer: false }); this.m.uniforms.dx.value = this.R / n; }
  step(dt, x, z, a, v, O) { // world position; the track is kept as points every 3 m, each remembering its speed
    this.u += (Math.max(0, v) - this.u) * Math.min(1, dt * 1.6); const p = this.pts, q = p[0], d = q ? Math.hypot(x - q.x, z - q.z) : 1e9; if (d > 25) p.length = 0; if (d > 3) { p.unshift({ x, z, u: this.u }); if (p.length > PN) p.pop(); }
    const s = Math.sin(a), c = Math.cos(a), V = this.m.uniforms.P.value; V[0].set(x + s * 8 - O.x, z - c * 8 - O.z, -8, this.u); V[1].set(x - O.x, z - O.z, 0, this.u); let px = x, pz = z, l = 0, lx = -s, lz = c;
    for (let i = 2; i < PN; i++) { const q = p[i - 2 + (p.length > 1 ? 1 : 0)]; let nx, nz, u; if (q) { nx = q.x; nz = q.z; u = q.u; } else { nx = px + lx * 3; nz = pz + lz * 3; u = 0; } const g = Math.hypot(nx - px, nz - pz); if (g > .05) { lx = (nx - px) / g; lz = (nz - pz) / g; } l += g; V[i].set(nx - O.x, nz - O.z, l, u); px = nx; pz = nz; }
    const h = this.R / this.n; this.c.set(Math.round((x - s * 22 - O.x) / h) * h, Math.round((z + c * 22 - O.z) / h) * h, this.R);
  }
  render() { draw(this.r, this.m, this.t); this.r.setRenderTarget(null); }
}

// Fine mesh that carries the wake shape; it rides with the boat and replaces the flat water there
export function patchGeometry(step) {
  const X = [], Z = [], nx = 36 / step; for (let i = -nx; i <= nx; i++) { const t = Math.abs(i / nx); X.push(Math.sign(i) * 9 * (.32 * t + .68 * Math.pow(t, 2.4))); }
  let z = -7; while (z < 19) { Z.push(z); z += step * (z < -3.6 ? .42 : z < 7.5 ? .115 : .115 + (z - 7.5) * .04); } Z.push(19); const p = [], ix = [], w = X.length; for (const z of Z) for (const x of X) p.push(x, 0, z);
  for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}
export const watMaterial = () => new THREE.ShaderMaterial({ vertexShader: 'attribute vec4 wat; varying vec4 v; void main(){ v=wat; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position.x,0.,position.z,1.); }', fragmentShader: 'varying vec4 v; void main(){ gl_FragColor=v; }', side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

// Droplets and mist thrown up by the bow and the propeller
export class Spray {
  constructor(uni, n = 320) {
    this.n = n; this.P = []; for (let i = 0; i < n; i++) this.P.push({ t: 1, l: 0 }); this.i = 0; this.owe = [0, 0, 0]; const g = (this.g = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.a.setUsage(THREE.DynamicDrawUsage); this.b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.a); g.setAttribute('iB', this.b);
    this.mesh = new THREE.Mesh(g, mat(WAKE + /* glsl */`attribute vec4 iA,iB; varying vec2 vU; varying vec3 vP; varying float vA,vS; void main(){ vec3 w=iA.xyz; vec4 c=viewMatrix*vec4(w,1.); vec3 v=(viewMatrix*vec4(iB.xyz,0.)).xyz; vec2 d=v.xy; float l=length(d); d=l>.01?d/l:vec2(0,1); float st=iA.w<.07?1.+min(l*.22,1.6):1.; vec2 q=(position.x*vec2(d.y,-d.x)+position.y*d*st)*iA.w; c.xy+=q; vU=position.xy; vP=w+transpose(mat3(viewMatrix))*vec3(q,0.); vA=iB.w; vS=iA.w; gl_Position=projectionMatrix*c; }`,
      COMMON + WAKE + /* glsl */`varying vec2 vU; varying vec3 vP; varying float vA,vS; void main(){ float r=dot(vU,vU); if(r>1.||inHull(vP)) discard; float a=vA*(vS<.07?smoothstep(1.,.35,r):pow(max(1.-r,1e-4),1.6)); if(vS>.07) a*=.35+1.1*texture(uNoise,vU*.13+vP.xz*.11).b; vec3 v=normalize(vP-cameraPosition); float g=.35+1.4*pow(sat(dot(v,uSunDir)),6.); vec3 c=vec3(.85,.88,.88)/PI*(uSunCol*shadowAt(vP,vec3(0))*g*.9+ambient(vec3(0,1,0)))+lamp(vP,vec3(0,1,0))*.4; gl_FragColor=vec4(fogged(c,vP)*a,a); }`,
      { uniforms: uni, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 70;
  }
  step(dt, x, z, a, v, k, bowZ, turn, prop) {
    const s = Math.sin(a), c = Math.cos(a), R = Math.random, half = z => { const u = Math.min(1, Math.max(0, (3.7 - z) / 7.4)); return .946 * (u < .45 ? .84 + .16 * Math.sin(u / .45 * 1.5708) : Math.max(0, 1 - ((u - .45) / .55) ** 2.35) ** .72); };
    const put = (lx, ly, lz, sx, sy, sz, size, life, al) => { const p = this.P[this.i++ % this.n]; p.x = x + c * lx - s * lz; p.y = ly; p.z = z + s * lx + c * lz; p.vx = c * sx + s * sz; p.vy = sy; p.vz = s * sx - c * sz; p.s = size; p.l = life; p.t = 0; p.a = al; };
    const rate = [90 * Math.max(0, k - .22) ** 1.3 * (1 + turn), 90 * Math.max(0, k - .22) ** 1.3 * (1 - turn), 120 * Math.max(k * k, .12 * prop * (k < .3))]; for (let q = 0; q < 3; q++) { this.owe[q] = Math.min(12, this.owe[q] + rate[q] * dt); while (this.owe[q] > 1) { this.owe[q]--; const mist = R() < .3; if (q < 2) { const g = q ? -1 : 1, lz = bowZ + .5 + R() * 1.5; put(g * (half(lz) + .1 + R() * .16), .08 + R() * .1, lz, g * (.6 + 1.6 * k * R()), (.5 + 1.9 * R()) * k + .2, v * (.35 + .3 * R()), mist ? .12 + R() * .2 : .012 + R() * .026, .3 + R() * .55, mist ? .16 : .8); } else put((R() - .5) * 1.5, -.12 + R() * .1, 3.8 + R() * (1 + 3.4 * k), (R() - .5) * 1.3, (.5 + 2.1 * R()) * k + .25, v * .32 * R(), mist ? .14 + R() * .26 : .012 + R() * .03, .3 + R() * .5, mist ? .17 : .8); } }
    const A = this.a.array, B = this.b.array; this.P.forEach((p, i) => { p.t += dt; const j = i * 4; if (p.t >= p.l) { A[j + 3] = 0; B[j + 3] = 0; A[j + 1] = -99; return; } const f = p.t / p.l, big = p.s > .07; p.vy -= (big ? 3 : 9.8) * dt; const dr = Math.exp(-dt * (big ? 3.2 : .8)); p.vx *= dr; p.vz *= dr; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < -.12) p.t = p.l; A[j] = p.x; A[j + 1] = p.y; A[j + 2] = p.z; A[j + 3] = p.s * (big ? 1 + f * 1.6 : 1); B[j] = p.vx; B[j + 1] = p.vy; B[j + 2] = p.vz; B[j + 3] = p.a * Math.min(1, f * 8) * (1 - f * f); }); this.a.needsUpdate = this.b.needsUpdate = true;
  }
  shift(x, z) { for (const p of this.P) { p.x -= x; p.z -= z; } }
}

// A small patch of real wave simulation that travels with the boat
export class Ripples {
  constructor(r) {
    this.r = r; this.R = 88; this.c = new THREE.Vector2(); this.t = 0; this.last = null;
    this.m = pass(/* glsl */`uniform sampler2D t; uniform vec2 sh,c,b0,b1,d0,d1; uniform float e,R,k,sp,push,df;
      float hull(vec2 p,vec2 b,vec2 d){ p-=b; float u=dot(p,d),v=dot(p,vec2(-d.y,d.x)); float uu=max(u,0.)/3.7,w=1.05*(1.-uu*uu*.9); return smoothstep(1.35,.3,length(vec2(u/3.7,v/max(w,.12)))); }
      void main(){ vec2 u=vUv+sh; if(u.x<e||u.y<e||u.x>1.-e||u.y>1.-e){ gl_FragColor=vec4(0.); return; }
        vec4 s=texture2D(t,u); float l=texture2D(t,u+vec2(e,0)).r,r=texture2D(t,u-vec2(e,0)).r,a=texture2D(t,u+vec2(0,e)).r,b=texture2D(t,u-vec2(0,e)).r;
        float lap=(l+r+a+b)*.25-s.r; float h=s.r+(s.r-s.g)*.9945+lap*k-s.r*.0065; vec2 p=(vUv-.5)*R+c; h+=(hull(p,b0,d0)-hull(p,b1,d1))*push;
        float bd=max(abs(vUv.x-.5),abs(vUv.y-.5)); h*=1.-.08*smoothstep(.40,.5,bd); h=clamp(h,-1.2,1.2);
        float f=s.b*.9958; f+=(texture2D(t,u+vec2(e,e)).b+texture2D(t,u-vec2(e,e)).b-2.*s.b)*df;
        vec2 q=p-b1; float x=dot(q,d1),y=abs(dot(q,vec2(-d1.y,d1.x))); f+=sp*.17*smoothstep(.55,.1,y)*smoothstep(-4.6,-3.6,x)*smoothstep(-2.9,-3.5,x);
        float bw=1.05*sqrt(max(0.,1.-(max(x,0.)/3.6)*(max(x,0.)/3.6))); f+=sp*sp*.055*smoothstep(.45,.0,abs(y-bw-.12))*smoothstep(3.6,2.6,x)*smoothstep(-1.,1.4,x);
        gl_FragColor=vec4(h,s.r,min(f,1.4),1.); }`, { t: { value: null }, sh: { value: new THREE.Vector2() }, c: { value: new THREE.Vector2() }, b0: { value: new THREE.Vector2() }, b1: { value: new THREE.Vector2() }, d0: { value: new THREE.Vector2(0, -1) }, d1: { value: new THREE.Vector2(0, -1) }, e: { value: 1 / 512 }, R: { value: 88 }, k: { value: .2 }, sp: { value: 0 }, push: { value: .5 }, df: { value: .02 } });
    this.setSize(512);
  }
  setSize(n) { if (this.n === n) return; this.n = n; this.A?.dispose(); this.B?.dispose(); const o = { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }; this.A = new THREE.WebGLRenderTarget(n, n, o); this.B = new THREE.WebGLRenderTarget(n, n, o); this.m.uniforms.e.value = 1 / n; const dx = this.R / n; this.m.uniforms.df.value = .02 * (.172 / dx) ** 2; this.m.uniforms.k.value = Math.min(1.6, 4 * (2.7 / 60 / dx) ** 2); for (const t of [this.A, this.B]) { this.r.setRenderTarget(t); this.r.setClearColor(0, 0); this.r.clear(); } this.r.setRenderTarget(null); }
  step(dt, x, z, dx, dz, speed) {
    const M = this.m.uniforms, px = this.R / this.n; if (!this.last) { this.last = { x, z, dx, dz }; this.c.set(x, z); }
    this.t = Math.min(this.t + dt, .067); const n = Math.floor(this.t * 60); if (!n) return; this.t -= n / 60; const L = this.last;
    for (let i = 1; i <= n; i++) {
      const f = i / n, g = (i - 1) / n, nx = Math.round((L.x + (x - L.x) * f) / px) * px, nz = Math.round((L.z + (z - L.z) * f) / px) * px;
      M.sh.value.set((nx - this.c.x) / this.R, (nz - this.c.y) / this.R); this.c.set(nx, nz); M.c.value.copy(this.c);
      M.b0.value.set(L.x + (x - L.x) * g, L.z + (z - L.z) * g); M.b1.value.set(L.x + (x - L.x) * f, L.z + (z - L.z) * f); M.d0.value.set(L.dx, L.dz); M.d1.value.set(i === n ? dx : L.dx, i === n ? dz : L.dz); if (n > 1 && i > 1) M.d0.value.copy(M.d1.value);
      M.sp.value = Math.min(1, Math.max(0, speed / 8)); M.push.value = .26 * Math.max(0, 1 - Math.abs(speed) / 1.6); // only for drifting and idling; the travelling wake is computed below
      M.t.value = this.A.texture; draw(this.r, this.m, this.B);[this.A, this.B] = [this.B, this.A];
    }
    this.last = { x, z, dx, dz };
  }
  shift(ox, oz) { this.c.x -= ox; this.c.y -= oz; if (this.last) { this.last.x -= ox; this.last.z -= oz; } }
}
