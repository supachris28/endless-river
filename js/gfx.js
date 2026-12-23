// Shared lighting, textures made on the graphics chip, sky with volumetric clouds, and final image processing.
import * as THREE from 'three';
const V3 = THREE.Vector3, { PI, sin, cos, exp, sqrt, max, min, asin, atan2, abs } = Math;

// ---- values every shader shares ------------------------------------------
export const U = {
  uTime: { value: 0 }, uEye: { value: new V3() }, uSunDir: { value: new V3(0, 1, 0) }, uSunCol: { value: new V3(1, 1, 1) },
  uSH: { value: [new V3(), new V3(), new V3(), new V3()] }, uFog: { value: new THREE.Vector4(.0004, 0, 5, 0) },
  uSky: { value: null }, uNoise: { value: null }, uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowP: { value: new V3(0, .0005, 100) },
  uLampPos: { value: new V3() }, uLampDir: { value: new V3(0, 0, -1) }, uLampCol: { value: new V3() }, uNight: { value: 0 }, uExpo: { value: 1 }, uWind: { value: 1 }, uHome: { value: new V3() }, uReach: { value: new THREE.Vector2(600, 790) }
};
export const COMMON = /* glsl */`
#define PI 3.14159265
uniform float uTime,uNight,uExpo,uWind; uniform vec3 uEye,uSunDir,uSunCol,uSH[4],uShadowP,uLampPos,uLampDir,uLampCol; uniform vec4 uFog;
uniform sampler2D uSky,uNoise; uniform highp sampler2DShadow uShadow; uniform mat4 uShadowM;
float sat(float x){return clamp(x,0.,1.);}
vec2 skyUV(vec3 d){ return vec2(atan(d.z,d.x)/(2.*PI)+.5, clamp(sqrt(max(asin(clamp(d.y,-1.,1.)),0.)/(PI*.5)),.004,.997)); }
vec3 sky(vec3 d,float l){ return textureLod(uSky,skyUV(d),l).rgb; }
vec3 ambient(vec3 n){ return max(uSH[0]+uSH[1]*n.x+uSH[2]*n.y+uSH[3]*n.z,vec3(0.)); }
float shadowAt(vec3 p,vec3 n){
  if(uShadowP.x<.5) return 1.;
  vec4 s=uShadowM*vec4(p+n*.09,1.); vec3 c=s.xyz*.5+.5; vec2 e=abs(s.xy); float edge=smoothstep(.82,.98,max(e.x,e.y));
  if(edge>=1.||c.z>1.) return 1.; c.z-=.0007; float t=uShadowP.y,a=0.;
  #ifdef SOFT
  float r=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283; float cs=cos(r),sn=sin(r); mat2 R=mat2(cs,sn,-sn,cs);
  a+=texture(uShadow,vec3(c.xy+R*vec2(-.94,-.40)*t*1.7,c.z)); a+=texture(uShadow,vec3(c.xy+R*vec2(.94,-.77)*t*1.5,c.z));
  a+=texture(uShadow,vec3(c.xy+R*vec2(-.09,-.93)*t*1.7,c.z)); a+=texture(uShadow,vec3(c.xy+R*vec2(.34,.29)*t*1.7,c.z));
  a+=texture(uShadow,vec3(c.xy+R*vec2(-.81,.46)*t*1.7,c.z)); a+=texture(uShadow,vec3(c.xy+R*vec2(.14,.98)*t*1.7,c.z)); a/=6.;
  #else
  a=texture(uShadow,c);
  #endif
  return mix(a,1.,edge);
}
vec3 lamp(vec3 p,vec3 n){ vec3 d=p-uLampPos; float l=length(d); d/=l; float c=smoothstep(.86,.985,dot(d,uLampDir)); return uLampCol*c*(.25+.75*sat(-dot(d,n)))/(1.+.004*l*l)*exp(-l*.008); }
vec3 fogged(vec3 c,vec3 p){
  vec3 v=p-cameraPosition; float d=length(v); v/=d; float od=uFog.x*d;
  float H=uFog.z,y0=abs(cameraPosition.y),y1=abs(p.y),dy=y1-y0; float e0=exp(-y0/H),e1=exp(-y1/H);
  float m=uFog.y*d*(abs(dy)<.02?e0:H*(e0-e1)/dy);
  if(m>.001){ vec2 q=(p.xz-v.xz*min(d,60.)*.5); m*=.25+1.5*textureLod(uNoise,q/256.+vec2(uTime*.0012,uTime*.0007),0.).g; }
  vec3 h=normalize(vec3(v.x,max(v.y,0.)+.035,v.z)); vec3 fc=sky(h,4.);
  vec3 mc=mix(fc,ambient(vec3(0,1,0))/PI*1.1+fc*.35,.45);
  c=mix(c,fc,1.-exp(-od)); return mix(c,mc,1.-exp(-m));
}
float ggx(vec3 n,vec3 v,vec3 l,float r){ vec3 h=normalize(v+l); float a=r*r,a2=a*a,nh=sat(dot(n,h)),d=nh*nh*(a2-1.)+1.; float k=(r+1.)*(r+1.)*.125,nv=sat(dot(n,v))+.001,nl=sat(dot(n,l));
  return a2/(PI*d*d)*nl/((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.); }
float bayer(vec2 p){ return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715)))); }
`;
// Plain lit surface used by ground, props, trees
export const LIT = /* glsl */`
vec3 lit(vec3 alb,vec3 n,float rough,float ao,vec3 p,float sh,float F0){
  vec3 v=normalize(cameraPosition-p); float nl=sat(dot(n,uSunDir));
  vec3 c=alb/PI*(uSunCol*nl*sh+ambient(n)*ao+lamp(p,n));
  float fr=F0+(1.-F0)*pow(1.-sat(dot(n,v)),5.)*(1.-rough)*(1.-rough);
  c+=uSunCol*sh*min(ggx(n,v,uSunDir,rough),40.)*fr;
  c+=sky(reflect(-v,n)*vec3(1,1,1)+vec3(0,.02,0),rough*7.)*fr*ao*(1.-rough*.6);
  return c; }
`;
// Testing aid (?strict): makes undefined power functions fail loudly, as some phone and tablet chips do
// GLSL leaves smoothstep undefined when its first edge is the larger one; this version works either way round
const SAFE = `
float sstep(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t); }
#define smoothstep sstep
`;
const STRICT = typeof location !== 'undefined' && location.search.includes('strict') ? `
float spow(float a,float b){ return a<0.?uintBitsToFloat(0x7fc00000u):pow(a,b); } vec3 spow(vec3 a,vec3 b){ return vec3(spow(a.x,b.x),spow(a.y,b.y),spow(a.z,b.z)); }
#define pow spow
` : '';
export function mat(vs, fs, o = {}) {
  const { uniforms, defines, ...rest } = o;
  return new THREE.ShaderMaterial({ vertexShader: SAFE + STRICT + vs, fragmentShader: SAFE + STRICT + fs, uniforms: { ...U, ...uniforms }, defines: { ...defines }, ...rest });
}

// ---- full-screen passes ---------------------------------------------------
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.BufferGeometry();
fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
fsGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const fsMesh = new THREE.Mesh(fsGeo); fsMesh.frustumCulled = false; const fsScene = new THREE.Scene(); fsScene.add(fsMesh);
const FV = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export const pass = (fs, uniforms = {}, defines = {}) => new THREE.ShaderMaterial({ vertexShader: FV, fragmentShader: SAFE + STRICT + 'varying vec2 vUv;\n' + fs, uniforms, defines, depthTest: false, depthWrite: false });
export function draw(r, m, rt, layer) { fsMesh.material = m; r.setRenderTarget(rt || null, layer); r.render(fsScene, fsCam); }

const TN = /* glsl */`
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 h3(vec3 p){ return vec3(pcg(uvec3(ivec3(p)+4096)))/4294967295.; }
float pn(vec2 p,float per,float s){ vec2 i=floor(p),f=p-i; vec2 u=f*f*f*(f*(f*6.-15.)+10.);
  #define G(o) dot(h3(vec3(mod(i+o,per),s)).xy*2.-1.,f-o)
  return mix(mix(G(vec2(0,0)),G(vec2(1,0)),u.x),mix(G(vec2(0,1)),G(vec2(1,1)),u.x),u.y)*1.4; }
float pf(vec2 p,float per,int o,float s){ float a=.5,f=0.; for(int i=0;i<o;i++){ f+=a*pn(p,per,s+float(i)); p*=2.; per*=2.; a*=.5; } return f; }
vec3 vor(vec2 p,float per,float s){ vec2 i=floor(p),f=p-i; float a=9.,b=9.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 o=vec2(x,y); vec3 h=h3(vec3(mod(i+o,per),s)); float d=length(o+h.xy-f); if(d<a){b=a;a=d;id=h.z;}else if(d<b)b=d; } return vec3(a,b,id); }
`;
export function bakeTextures(r, size) {
  const T = {};
  const opt = (o = {}) => ({ type: THREE.UnsignedByteType, format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: 8, ...o });
  // broad noise used for mist, wind patches and colour variation
  const nz = new THREE.WebGLRenderTarget(256, 256, opt()); draw(r, pass(TN + `void main(){ vec2 p=vUv; gl_FragColor=vec4(.5+pf(p*4.,4.,6,1.),.5+pf(p*6.,6.,4,9.),.5+pf(p*16.,16.,4,17.),h3(vec3(floor(p*256.),3.)).x); }`), nz); T.noise = nz.texture;
  // four ground surfaces: turf, leaf litter, rock, pebbles
  const SURF = TN + /* glsl */`
  uniform int L;
  vec4 surf(vec2 u){ vec3 c; float h;
    if(L==0){ h=.3+.3*pf(u*8.,8.,3,4.); c=mix(vec3(.10,.105,.035),vec3(.13,.15,.05),h);
      for(int k=0;k<9;k++){ float n=26.+float(k)*5.; vec2 q=u*n; vec2 i=floor(q); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 o=i+vec2(x,y); vec3 a=h3(vec3(mod(o,n),float(k)+20.)),b=h3(vec3(mod(o,n),float(k)+50.));
        vec2 d=q-o-a.xy; float an=a.z*6.283; vec2 t=vec2(cos(an),sin(an)); float l=dot(d,t),w=dot(d,vec2(-t.y,t.x))-l*l*(b.x-.5)*.7; float len=.75; float m=smoothstep(.13*(1.-l/len),.02,abs(w))*step(0.,l)*step(l,len);
        float z=.35+.07*float(k)*.8+.25*b.y*l; if(m>.3&&z>h){ h=z; c=mix(vec3(.12,.17,.045),vec3(.25,.29,.085),b.z*.65+l*.45); if(b.y>.93)c=vec3(.36,.31,.16); } } } }
    else if(L==1){ float n=pf(u*6.,6.,5,30.); h=.35+.3*n; c=mix(vec3(.10,.07,.045),vec3(.17,.125,.08),.5+n);
      for(int k=0;k<4;k++){ float n2=14.+float(k)*6.; vec3 v=vor(u*n2,n2,60.+float(k)); float m=smoothstep(.36,.30,v.x); if(m>.5&&v.z>.35){ h=.5+.1*float(k)*v.z+.15*(.36-v.x); c=mix(vec3(.17,.105,.05),vec3(.30,.20,.10),fract(v.z*7.3)); c*=.8+.5*(.36-v.x)/.36; } } }
    else if(L==2){ vec2 w=u+.03*vec2(pf(u*6.,6.,3,70.),pf(u*6.,6.,3,75.)); float n=pf(w*5.,5.,7,80.); vec3 v=vor(w*vec2(5.,5.),5.,90.),v2=vor(w*13.,13.,95.); float cr=smoothstep(0.,.10,v.y-v.x),c2=smoothstep(0.,.12,v2.y-v2.x);
      h=.35+.45*n+.25*v.z*cr+.1*v2.z; h*=.6+.4*cr; h*=.82+.18*c2; c=mix(vec3(.145,.135,.125),vec3(.30,.285,.26),sat2(h*1.1)); c*=.55+.45*cr; c=mix(c,vec3(.19,.20,.12),smoothstep(.05,.3,pf(u*7.,7.,5,99.))*.6); }
    else { float n=pf(u*7.,7.,4,110.); h=.2+.15*n; c=mix(vec3(.20,.165,.115),vec3(.29,.24,.17),.5+n);
      for(int k=0;k<3;k++){ float n2=float(k==0?12:k==1?22:40); vec3 v=vor(u*n2,n2,120.+float(k)); float R=.26+.16*fract(v.z*5.); if(v.x<R&&v.z>.25+.1*float(k)){ float z=sqrt(1.-v.x*v.x/(R*R)); float hh=.25+.5*z/(1.+float(k)*.8); if(hh>h){ h=hh; float g=fract(v.z*13.); c=mix(vec3(.17,.155,.14),vec3(.36,.32,.27),g)*(.55+.45*z); } } } }
    return vec4(c,clamp(h,0.,1.)); }
  `.replace('sat2(', 'clamp(').replace('h*1.1)', 'h*1.1,0.,1.)');
  const mk = () => new THREE.WebGLArrayRenderTarget(size, size, 4, opt()), alb = mk(), nor = mk();
  const mA = pass(SURF + 'void main(){ vec4 s=surf(vUv); gl_FragColor=vec4(sqrt(s.rgb),s.a); }', { L: { value: 0 } });
  const mN = pass(SURF + `uniform float px; void main(){ float h=surf(vUv).a,a=surf(fract(vUv+vec2(px,0.))).a,b=surf(fract(vUv+vec2(0.,px))).a; float k=(L==0?1.6:L==2?5.:3.)*px*512.; vec2 d=vec2(h-a,h-b)*k; vec3 n=normalize(vec3(d,1.)); gl_FragColor=vec4(n*.5+.5,smoothstep(.05,.55,h)); }`, { L: { value: 0 }, px: { value: 1 / size } });
  for (let i = 0; i < 4; i++) { mA.uniforms.L.value = mN.uniforms.L.value = i; draw(r, mA, alb, i); draw(r, mN, nor, i); }
  T.alb = alb.texture; T.nor = nor.texture;
  // water ripples: slope in xy, height in z
  const wr = new THREE.WebGLRenderTarget(512, 512, opt());
  draw(r, pass(TN + `float wv(vec2 u){ vec2 w=u+.018*vec2(pf(u*4.,4.,3,1.),pf(u*4.,4.,3,5.)); float a=0.; a+=.55*(1.-abs(pf(w*vec2(6.,9.),1e4,1,0.)))*0.; a+=.5*pn(w*8.,8.,11.)+.30*pn(w*17.,17.,12.)+.2*pn(w*31.,31.,13.)+.10*(1.-2.*abs(pn(w*43.,43.,14.)))+.05*pn(w*90.,90.,15.); return a; }
   void main(){ float e=1./512.,h=wv(vUv); vec2 d=vec2(wv(vUv+vec2(e,0.))-wv(vUv-vec2(e,0.)),wv(vUv+vec2(0.,e))-wv(vUv-vec2(0.,e))); gl_FragColor=vec4(d*4.5*.5+.5,h*.5+.5,1.); }`), wr); T.water = wr.texture;
  // cloud noise volume
  const N3 = 64, vol = new THREE.WebGL3DRenderTarget(N3, N3, N3, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); vol.texture.wrapR = THREE.RepeatWrapping;
  const mV = pass(TN + `uniform float z; float wl(vec3 p,float n){ p*=n; vec3 i=floor(p),f=p-i; float m=1.; for(int c=-1;c<2;c++)for(int b=-1;b<2;b++)for(int a=-1;a<2;a++){ vec3 o=vec3(a,b,c); vec3 d=o+h3(mod(i+o,n)+n*7.)-f; m=min(m,dot(d,d)); } return 1.-sqrt(m); }
   float gn(vec3 p,float n){ p*=n; vec3 i=floor(p),f=p-i,u=f*f*(3.-2.*f); float r=0.; for(int k=0;k<8;k++){ vec3 o=vec3(k&1,(k>>1)&1,k>>2); vec3 g=h3(mod(i+o,n)+n*3.+500.)*2.-1.; vec3 w=mix(1.-u,u,o); r+=w.x*w.y*w.z*dot(g,f-o); } return r; }
   void main(){ vec3 p=vec3(vUv,z); float pf=gn(p,4.)+.5*gn(p,8.)+.25*gn(p,16.); float w=wl(p,4.)*.625+wl(p,8.)*.25+wl(p,16.)*.125; float pw=clamp((pf*.9+.5),0.,1.); pw=clamp(w+pw*(1.-w)*.75-.12,0.,1.); gl_FragColor=vec4(pw,wl(p,8.)*.6+wl(p,16.)*.4,0.,1.); }`, { z: { value: 0 } });
  for (let i = 0; i < N3; i++) { mV.uniforms.z.value = (i + .5) / N3; draw(r, mV, vol, i); }
  T.vol = vol.texture; r.setRenderTarget(null); U.uNoise.value = T.noise;
  return T;
}

// ---- atmosphere, on the processor for the light colours -------------------
const RE = 6360e3, RA = 6460e3, BR = [5.8e-6, 13.5e-6, 33.1e-6], BO = [.65e-6, 1.881e-6, .085e-6], BM = 5e-6;
const hit = (r, mu, R) => { const b = r * mu, d = b * b - r * r + R * R; return d < 0 ? -1 : -b + sqrt(d); };
function depthTo(h, mu, n = 12) { // optical depth to space
  const r = RE + h, L = hit(r, mu, RA); let R = 0, M = 0, O = 0; const b = r * mu, d = b * b - r * r + RE * RE; if (d > 0 && -b - sqrt(d) > 0) return null;
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, l = t * t * L, dl = 2 * t / n * L, H = sqrt(r * r + l * l + 2 * r * l * mu) - RE; R += exp(-H / 8e3) * dl; M += exp(-H / 1.2e3) * dl; O += max(0, 1 - abs(H - 25e3) / 15e3) * dl; }
  return [R, M, O];
}
export function sunTint(mu, h = 200) { const d = depthTo(h, mu); return d ? BR.map((b, i) => exp(-(b * d[0] + BM * 1.1 * d[1] + BO[i] * d[2]))) : [0, 0, 0]; }
function skyCPU(dir, sun, E) {
  const n = 10, r = RE + 200, mu = max(dir.y, .01), L = hit(r, mu, RA), nu = dir.dot(sun), pr = 3 / (16 * PI) * (1 + nu * nu), g = .76, pm = 3 / (8 * PI) * ((1 - g * g) * (1 + nu * nu)) / ((2 + g * g) * (1 + g * g - 2 * g * nu) ** 1.5);
  let dR = 0, dM = 0, dO = 0; const out = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, l = t * t * L, dl = 2 * t / n * L, R = sqrt(r * r + l * l + 2 * r * l * mu), H = R - RE, a = exp(-H / 8e3) * dl, m = exp(-H / 1.2e3) * dl, o = max(0, 1 - abs(H - 25e3) / 15e3) * dl;
    dR += a; dM += m; dO += o; const ms = (r * sun.y + l * nu) / R, s = depthTo(H, ms, 6);
    for (let k = 0; k < 3; k++) { const T = exp(-(BR[k] * dR + BM * 1.1 * dM + BO[k] * dO)); const S = s ? exp(-(BR[k] * s[0] + BM * 1.1 * s[1] + BO[k] * s[2])) : 0; out[k] += E * T * (S * (BR[k] * a * pr + BM * m * pm) + (S * .06 + .012 * max(0, ms + .12)) * (BR[k] * a + BM * m) * .5); }
  }
  return out;
}
const DIRS = []; for (let i = 0; i < 20; i++) { const y = (i + .5) / 20, a = i * 2.39996, s = sqrt(1 - y * y); DIRS.push(new V3(cos(a) * s, y, sin(a) * s)); }
export function skyLight(sun, E, moon, Em, cover) { // four-term spherical harmonics of the whole surround
  const sh = [new V3(), new V3(), new V3(), new V3()], c = new V3(); let up = new V3();
  const add = (d, c, w) => { sh[0].addScaledVector(c, w * .886 * .2821 * 4); const k = w * 1.023 * .4886 * 4; sh[1].addScaledVector(c, k * d.x); sh[2].addScaledVector(c, k * d.y); sh[3].addScaledVector(c, k * d.z); };
  for (const d of DIRS) { const a = skyCPU(d, sun, E), b = skyCPU(d, moon, Em); c.set(a[0] + b[0], a[1] + b[1], a[2] + b[2]); const l = c.x * .25 + c.y * .6 + c.z * .15; c.lerp(new V3(l * 1.25, l * 1.25, l * 1.28), cover * .75); add(d, c, PI / 2 / 20 * 1.0); up.addScaledVector(c, PI * 2 / 20 * d.y); }
  return { sh, up, add };
}

// ---- sky picture: redrawn a strip at a time, then cross-faded ---------------
const ATM = /* glsl */`
const float RE=6360e3,RA=6460e3; const vec3 BR=vec3(5.8,13.5,33.1)*1e-6,BO=vec3(.65,1.881,.085)*1e-6; const float BM=5e-6;
float hit(float r,float mu,float R){ float b=r*mu,d=b*b-r*r+R*R; return -b+sqrt(max(d,0.)); }
vec3 dens(float H){ return vec3(exp(-H/8e3),exp(-H/1.2e3),max(0.,1.-abs(H-25e3)/15e3)); }
vec3 od2(vec3 d){ return BR*d.x+BM*1.1*d.y+BO*d.z; }
vec3 toSun(float h,float mu){ float r=RE+h,b=r*mu,d=b*b-r*r+RE*RE; if(d>0.&&-b-sqrt(d)>0.) return vec3(0.); float L=hit(r,mu,RA); vec3 s=vec3(0.); for(int i=0;i<6;i++){ float t=(float(i)+.5)/6.,l=t*t*L; s+=dens(sqrt(r*r+l*l+2.*r*l*mu)-RE)*2.*t/6.*L; } return exp(-od2(s)); }
vec3 atmos(vec3 d,vec3 sun,float E){ float r=RE+200.,mu=max(d.y,.004),L=hit(r,mu,RA),nu=dot(d,sun),pr=3./(16.*PI)*(1.+nu*nu),g=.76,pm=3./(8.*PI)*((1.-g*g)*(1.+nu*nu))/((2.+g*g)*pow(1.+g*g-2.*g*nu,1.5)); vec3 D=vec3(0.),o=vec3(0.);
  for(int i=0;i<14;i++){ float t=(float(i)+.5)/14.,l=t*t*L,dl=2.*t/14.*L,R=sqrt(r*r+l*l+2.*r*l*mu); vec3 e=dens(R-RE)*dl; D+=e; float ms=(r*sun.y+l*nu)/R; vec3 S=toSun(R-RE,ms),T=exp(-od2(D)); o+=T*(S*(BR*e.x*pr+BM*e.y*pm)+(S*.06+.012*max(0.,ms+.12))*(BR*e.x+BM*e.y)*.5); } return o*E; }
`;
export class Sky {
  constructor(r, T) {
    this.r = r; this.T = T; this.i = 0; this.mix = 1; this.first = true; this.setSize(1024, 24);
    this.S = { sun: { value: new V3(0, 1, 0) }, moon: { value: new V3() }, Em: { value: 0 }, cover: { value: .4 }, vol: { value: T.vol }, nz: { value: T.noise }, off: { value: new THREE.Vector2() }, amb: { value: new V3() } };
    this.m = pass(`precision highp sampler3D;\n#define PI 3.14159265\n` + ATM + /* glsl */`
      uniform vec3 sun,moon,amb; uniform float Em,cover; uniform sampler3D vol; uniform sampler2D nz; uniform vec2 off;
      const float LO=1300.,HI=3100.;
      float den(vec3 p,float H,bool fine){ vec2 q=p.xz+off; float hh=(H-LO)/(HI-LO); float w=texture(nz,q/42000.).r; float cv=clamp(cover*1.15+(w-.5)*1.1,0.,1.);
        float b=texture(vol,vec3(q.x,H*1.15,q.y)/5600.).r; float shape=smoothstep(0.,.12,hh)*smoothstep(1.,.25+.4*cv,hh); float d=clamp((b*shape-(1.-cv))/max(cv,.05),0.,1.);
        if(fine&&d>0.){ float e=texture(vol,vec3(q.x,H,q.y)/1150.+vec3(.3)).g; d=clamp(d-(1.-e)*.38*(1.-d*.6),0.,1.); } return d; }
      void main(){
        float el=vUv.y*vUv.y*PI*.5,az=(vUv.x-.5)*2.*PI; vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));
        vec3 c=atmos(d,sun,20.)+atmos(d,moon,Em); float T=1.; c+=vec3(.35,.5,1.)*.00035;
        // thin high cloud
        float tc=9000./max(d.y,.05); vec2 cq=(d.xz*tc+off*2.)/90000.; float ci=texture(nz,cq*vec2(1.,2.6)).r*texture(nz,cq*vec2(4.,9.)+.3).b; ci=smoothstep(.26,.6,ci)*.55*smoothstep(.03,.25,d.y)*min(1.,cover*1.7);
        vec3 key=sun.y>-.09?20.*toSun(8000.,sun.y+.045):vec3(0.); float nu=dot(d,sun);
        vec3 cc=(key*(.05+.16*pow(max(nu,0.),6.))+Em*.05*vec3(.8,.9,1.)+amb*.3); c=mix(c,cc,ci*.7); T*=1.-ci*.6;
        // rolling cumulus
        float t0=hit(RE,d.y,RE+LO),t1=hit(RE,d.y,RE+HI); 
        if(cover>.02&&d.y>.012&&t0<70000.){ t1=min(t1,t0+14000.); float st=(t1-t0)/float(STEPS),j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); float tr=1.; vec3 L=vec3(0.); float wd=0.,ws=0.;
          bool day=sun.y>-.07; vec3 sd=day?sun:moon; vec3 sc=day?20.*toSun(2200.,sun.y+.022):vec3(.75,.88,1.)*Em; float n2=dot(d,sd);
          float ph=mix((1.-.49)/pow(1.49-1.4*n2,1.5),(1.-.06)/pow(1.06+.5*n2,1.5),.45)/(4.*PI);
          for(int i=0;i<STEPS;i++){ float t=t0+st*(float(i)+.25+j*.5); vec3 p=d*t; float H=length(p+vec3(0,RE,0))-RE; float a=den(p,H,true);
            if(a>.002){ float o=0.,ls=90.; vec3 q=p; for(int k=0;k<5;k++){ q+=sd*ls; o+=den(q,H+(q.y-p.y),k<2)*ls; ls*=1.7; }
              float hh=clamp((H-LO)/(HI-LO),0.,1.); float od=o*.011; vec3 l=sc*(exp(-od)*ph*1.5+exp(-od*.25)*.045+exp(-od*.07)*.018)*(1.-.55*exp(-a*7.)); l+=amb*(.09+.26*hh);
              float ex=a*st*.013,at=exp(-ex); L+=tr*(1.-at)*l; wd+=t*tr*(1.-at); ws+=tr*(1.-at); tr*=at; if(tr<.01)break; } }
          float far=ws>0.?wd/ws:0.; float fa=exp(-far/33000.)*smoothstep(.012,.05,d.y); float al=(1.-tr)*fa; c=mix(c,L/max(1.-tr,.001),al); T*=1.-al; }
        gl_FragColor=vec4(max(c,0.),T);
      }`, this.S, { STEPS: 24 });
    this.cm = pass('uniform sampler2D a,b; uniform float t,e; uniform vec2 q; vec4 B(sampler2D s){ vec2 o=q*.55; return .25*(texture2D(s,vUv+o)+texture2D(s,vUv-o)+texture2D(s,vUv+o*vec2(1,-1))+texture2D(s,vUv+o*vec2(-1,1))); } void main(){ vec4 c=mix(B(a),B(b),t); gl_FragColor=vec4(min(c.rgb*e,vec3(60.)),c.a); }', { a: { value: null }, b: { value: null }, t: { value: 1 }, e: { value: 1 }, q: { value: new THREE.Vector2() } });
  }
  setSize(w, steps) {
    if (this.w === w) { if (this.m) { this.m.defines.STEPS = steps; this.m.needsUpdate = true; } return; }
    this.w = w; const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping };
    for (const k of ['A', 'B', 'C']) this[k]?.dispose();
    this.A = new THREE.WebGLRenderTarget(w, w / 2, o); this.B = new THREE.WebGLRenderTarget(w, w / 2, o);
    this.C = new THREE.WebGLRenderTarget(w, w / 2, { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); U.uSky.value = this.C.texture; this.first = true; this.i = 0;
    if (this.m) { this.m.defines.STEPS = steps; this.m.needsUpdate = true; }
  }
  // One strip per frame; 'env' holds the wanted sun, moon and cloud state
  step(env, strips, all) {
    const r = this.r, full = this.first || all; let n = full ? 1 : 1;
    if (this.mix >= 1 && !this.busy) { [this.A, this.B] = [this.B, this.A]; this.busy = true; this.i = 0; const S = this.S; S.sun.value.copy(env.sun); S.moon.value.copy(env.moon); S.Em.value = env.Em; S.cover.value = env.cover; S.amb.value.copy(env.amb); S.off.value.copy(env.off); }
    if (this.busy) {
      const h = this.w / 2; let y0 = full ? 0 : Math.floor(this.i * h / strips), y1 = full ? h : Math.floor((this.i + 1) * h / strips);
      this.B.scissorTest = true; this.B.scissor.set(0, y0, this.w, y1 - y0); draw(r, this.m, this.B); this.B.scissorTest = false; this.i++;
      if (full || this.i >= strips) { this.busy = false; this.mix = full ? 1 : 0; }
    } else if (this.mix < 1) this.mix = min(1, this.mix + 1 / strips);
    const c = this.cm.uniforms; c.a.value = this.busy ? this.A.texture : this.A.texture; c.b.value = this.B.texture; c.t.value = this.busy ? 0 : this.mix; c.e.value = U.uExpo.value; c.q.value.set(1 / this.w, 2 / this.w); draw(r, this.cm, this.C); this.first = false; r.setRenderTarget(null);
  }
}
export function skyDome(E) {
  const m = mat('varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }', COMMON + /* glsl */`
    varying vec3 vD; uniform vec3 uSun,uMoon,uDisc; uniform float uStars;
    void main(){ vec3 d=normalize(vD); vec4 s=textureLod(uSky,skyUV(vec3(d.x,max(d.y,.0005),d.z)),0.); vec3 c=s.rgb; float T=s.a*s.a;
      float a=dot(d,uSun); c+=uDisc*T*(smoothstep(.99994,.99997,a)*(.6+.4*smoothstep(.99994,1.,a))+.012*pow(max(a,0.),2600.));
      if(uStars>.001){ // the moon, then stars
        vec3 mx=normalize(cross(uMoon,vec3(0,1,0))),my=cross(mx,uMoon); vec2 m=vec2(dot(d,mx),dot(d,my))/.0125; float r=dot(m,m); if(r<1.&&dot(d,uMoon)>0.){ float z=sqrt(1.-r); float tx=.62+.75*texture(uNoise,m*.21+.4).r*texture(uNoise,m*.09+.1).g+.12*texture(uNoise,m*.7).b; c+=vec3(1.,.97,.9)*2.6*tx*T*smoothstep(1.,.9,r)*(.45+.55*z)*uStars; }
        c+=vec3(.6,.75,1.)*uStars*.05*T*exp(-max(sqrt(r)-1.,0.)*.55);
        vec3 q=d*170.; vec3 i=floor(q); vec3 h=fract(sin(vec3(dot(i,vec3(127.1,311.7,74.7)),dot(i,vec3(269.5,183.3,246.1)),dot(i,vec3(113.5,271.9,124.6))))*43758.5453); float st=length(fract(q)-(.25+.5*h)); float b=pow(h.x,26.)*1.9+step(.965,h.y)*.22; c+=mix(vec3(1.,.82,.62),vec3(.7,.82,1.),h.z)*b*smoothstep(.17,.02,st)*(.75+.25*sin(uTime*(2.+5.*h.z)+h.y*40.))*uStars*T*T*step(1.,r)*smoothstep(0.,.25,d.y)*1.6; }
      gl_FragColor=vec4(min(c,vec3(60.)),s.a); }`, { uniforms: E, side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); o.frustumCulled = false; o.renderOrder = 50; return o;
}

// ---- finishing: bloom, sun shafts, film tone curve ---------------------------
export class Post {
  constructor(r) {
    this.r = r; const t = () => ({ value: null });
    this.down = pass('uniform sampler2D t; uniform vec2 p; uniform float k; void main(){ vec3 c=texture2D(t,vUv).rgb*.5; c+=(texture2D(t,vUv+p*vec2(1,1)).rgb+texture2D(t,vUv+p*vec2(-1,1)).rgb+texture2D(t,vUv+p*vec2(1,-1)).rgb+texture2D(t,vUv-p).rgb)*.125; if(k>0.){ float l=max(c.r,max(c.g,c.b)); c=min(c,vec3(30.)); c*=smoothstep(k*.5,k*2.,l); } gl_FragColor=vec4(c,1.); }', { t: t(), p: { value: new THREE.Vector2() }, k: { value: 0 } });
    this.up = pass('uniform sampler2D t,b; uniform vec2 p; void main(){ vec3 c=texture2D(t,vUv).rgb*.25; c+=(texture2D(t,vUv+p*vec2(1,0)).rgb+texture2D(t,vUv-p*vec2(1,0)).rgb+texture2D(t,vUv+p*vec2(0,1)).rgb+texture2D(t,vUv-p*vec2(0,1)).rgb)*.125; c+=(texture2D(t,vUv+p).rgb+texture2D(t,vUv-p).rgb+texture2D(t,vUv+p*vec2(1,-1)).rgb+texture2D(t,vUv+p*vec2(-1,1)).rgb)*.0625; gl_FragColor=vec4(c*.85+texture2D(b,vUv).rgb,1.); }', { t: t(), b: t(), p: { value: new THREE.Vector2() } });
    this.ray = pass('uniform sampler2D t; uniform vec2 s; uniform float a; void main(){ vec2 d=(s-vUv)/28.; float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec2 u=vUv+d*j; float o=0.,w=1.,n=0.; for(int i=0;i<28;i++){ vec4 c=texture2D(t,clamp(u,.002,.998)); o+=c.a*w; n+=w; w*=.96; u+=d; } gl_FragColor=vec4(vec3(o/n)*a,1.); }', { t: t(), s: { value: new THREE.Vector2() }, a: { value: 1 } });
    this.fin = pass(/* glsl */`
      uniform sampler2D t,b,g; uniform vec2 px; uniform vec3 rc; uniform vec2 sp; uniform float bk,nt,fx,asp;
      vec3 tone(vec3 c){ // filmic curve with soft highlights that keep their hue
        const mat3 I=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
        const mat3 O=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
        c=I*max(c,1e-6); c=clamp((log2(c)+12.47393)/16.5,0.,1.); vec3 x2=c*c,x4=x2*x2; c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
        float l=dot(c,vec3(.2126,.7152,.0722)); c=pow(max(c,0.),vec3(1.24)); c=l+1.24*(c-l); c=O*c; return clamp(c,0.,1.); }
      vec3 smp(vec2 u){ return texture2D(t,u).rgb; }
      void main(){ vec3 c=smp(vUv);
        if(fx>.5){ vec3 L=vec3(.3,.6,.1); vec3 a=smp(vUv+px*vec2(-1,-1)),d=smp(vUv+px*vec2(1,-1)),e=smp(vUv+px*vec2(-1,1)),f=smp(vUv+px); 
          #define LM(v) (dot(v,L)/(1.+dot(v,L)))
          float la=LM(a),ld=LM(d),le=LM(e),lf=LM(f),lc=LM(c),mn=min(lc,min(min(la,ld),min(le,lf))),mx=max(lc,max(max(la,ld),max(le,lf))); vec2 q=vec2(-((la+ld)-(le+lf)),(la+le)-(ld+lf)); float rd=max((la+ld+le+lf)*.03,.008),rm=1./(min(abs(q.x),abs(q.y))+rd); q=clamp(q*rm,-6.,6.)*px;
          if(mx-mn>.04){ vec3 A=.5*(smp(vUv-q/6.)+smp(vUv+q/6.)),B=A*.5+.25*(smp(vUv-q*.5)+smp(vUv+q*.5)); float lb=LM(B); c=lb<mn||lb>mx?A:B; } }
        c+=texture2D(b,vUv).rgb*bk; 
        #ifdef RAYS
        vec2 dd=(vUv-sp)*vec2(asp,1.); c+=texture2D(g,vUv).r*rc*exp(-dot(dd,dd)*1.6);
        #endif
        vec2 v=vUv-.5; c*=1.-dot(v,v)*.42; float l=dot(c,vec3(.25,.6,.15)); c=mix(c,l*vec3(.72,.92,1.35),nt*.38*smoothstep(.5,.02,l));
        c=tone(c); c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/200.; gl_FragColor=vec4(c,1.); }`,
      { t: t(), b: t(), g: t(), px: { value: new THREE.Vector2() }, rc: { value: new V3() }, sp: { value: new THREE.Vector2() }, bk: { value: .06 }, nt: { value: 0 }, fx: { value: 0 }, asp: { value: 1 } });
  }
  setSize(w, h, msaa, rays) {
    if (this.k === [w, h, msaa, rays].join()) return; this.k = [w, h, msaa, rays].join(); this.hdr?.dispose(); this.mips?.forEach(m => m.dispose()); this.up2?.forEach(m => m.dispose()); this.gr?.dispose();
    const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.hdr = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: msaa, depthBuffer: true });
    this.mips = []; this.up2 = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = max(2, a >> 1); b = max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, o)); if (i < 5) this.up2.push(new THREE.WebGLRenderTarget(a, b, o)); }
    this.gr = rays ? new THREE.WebGLRenderTarget(max(2, w >> 2), max(2, h >> 2), o) : null; this.fin.defines = rays ? { RAYS: 1 } : {}; this.fin.needsUpdate = true; this.w = w; this.h = h;
  }
  render(sun, col, night, fx) {
    const r = this.r, D = this.down.uniforms, X = this.up.uniforms, F = this.fin.uniforms; let src = this.hdr;
    this.mips.forEach((m, i) => { D.t.value = src.texture; D.p.value.set(1 / src.width, 1 / src.height); D.k.value = i ? 0 : .9; draw(r, this.down, m); src = m; });
    for (let i = 4; i >= 0; i--) { X.t.value = src.texture; X.b.value = this.mips[i].texture; X.p.value.set(1 / src.width, 1 / src.height); draw(r, this.up, this.up2[i]); src = this.up2[i]; }
    if (this.gr) { const g = this.ray.uniforms; g.t.value = this.hdr.texture; g.s.value.copy(sun); g.a.value = 1; draw(r, this.ray, this.gr); F.g.value = this.gr.texture; F.rc.value.copy(col); F.sp.value.copy(sun); }
    F.t.value = this.hdr.texture; F.b.value = src.texture; F.px.value.set(1 / this.w, 1 / this.h); F.nt.value = night; F.fx.value = fx ? 1 : 0; F.asp.value = this.w / this.h; draw(r, this.fin, null);
  }
}
