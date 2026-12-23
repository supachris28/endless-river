// Trees, bushes, grass, reeds and boulders. Everything is grown and painted in code at start-up.
import * as THREE from 'three';
import { U, COMMON, LIT, mat, pass, draw } from './gfx.js';
const { PI, sin, cos, sqrt, max, min, floor, abs } = Math, V3 = THREE.Vector3;
export const SKYMASK = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.ZeroFactor };

// ---- painted leaf and grass cut-outs ---------------------------------------
function toTex(cv, tile) { // keep colour under transparent texels so edges never go dark
  const x = cv.getContext('2d'), d = x.getImageData(0, 0, cv.width, cv.height), a = d.data, W = cv.width, H = cv.height, tw = W / tile[0], th = H / tile[1];
  for (let ty = 0; ty < tile[1]; ty++) for (let tx = 0; tx < tile[0]; tx++) { let s = [0, 0, 0, 0]; const it = f => { for (let y = ty * th; y < (ty + 1) * th; y++) for (let q = tx * tw; q < (tx + 1) * tw; q++) f((y * W + q) * 4); };
    it(k => { if (a[k + 3] > 200) { s[0] += a[k]; s[1] += a[k + 1]; s[2] += a[k + 2]; s[3]++; } }); it(k => { if (a[k + 3] < 90) for (let c = 0; c < 3; c++) a[k + c] = s[c] / s[3]; }); }
  const t = new THREE.DataTexture(new Uint8Array(a.buffer), W, H, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
function leafAtlas(R) {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S * 2; const x = cv.getContext('2d', { willReadFrequently: true });
  const col = (l, h = 0) => `rgb(${l * (.93 + h) | 0},${l | 0},${l * (.72 - h) | 0})`;
  const clip = (i, j, f) => { x.save(); x.beginPath(); x.rect(i * S + 3, j * S + 3, S - 6, S - 6); x.clip(); x.translate(i * S, j * S); f(); x.restore(); };
  const leaf = (px, py, a, l, w, g) => { x.save(); x.translate(px, py); x.rotate(a); const gr = x.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, col(g * 1.08, .05)); gr.addColorStop(.49, col(g)); gr.addColorStop(.51, col(g * .78)); gr.addColorStop(1, col(g * .88)); x.fillStyle = gr; x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(l * .25, -w, l * .7, -w * .8, l, 0); x.bezierCurveTo(l * .7, w * .8, l * .25, w, 0, 0); x.fill(); x.restore(); };
  clip(0, 0, () => { // broad leaves on twigs
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + R() * .5; x.strokeStyle = 'rgb(110,92,66)'; x.lineWidth = 3; x.beginPath(); x.moveTo(256, 256); x.lineTo(256 + cos(a) * 190, 256 + sin(a) * 190); x.stroke(); }
    for (let k = 0; k < 270; k++) { const r = sqrt(R()) * 206 * (.8 + .2 * sin(k)), a = R() * 6.283, l = 30 + R() * 22; leaf(256 + cos(a) * r, 256 + sin(a) * r, a + (R() - .5) * 1.9, l, l * .3, 74 + 95 * (k / 270) + R() * 80); } });
  clip(1, 0, () => { // spruce bough, stem at the top
    x.lineCap = 'round'; const spr = (x0, y0, a, L, w) => { const n = L / 3.2; for (let i = 0; i < n; i++) { const t = i / n, px = x0 + cos(a) * L * t, py = y0 + sin(a) * L * t; for (const s of [-1, 1]) { const an = a + s * (.75 + R() * .5), l = w * (1 - t * .55) * (.8 + R() * .4); x.strokeStyle = col(105 + R() * 95, -.06); x.lineWidth = 2.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + cos(an) * l, py + sin(an) * l); x.stroke(); } } };
    x.strokeStyle = 'rgb(96,78,58)'; x.lineWidth = 7; x.beginPath(); x.moveTo(256, 4); x.lineTo(256, 480); x.stroke();
    for (let i = 0; i < 21; i++) { const t = i / 21, y = 12 + t * 440, L = (1 - t * .74) * 232 * (.8 + R() * .25); for (const s of [-1, 1]) spr(256, y, PI / 2 - s * (1.05 - t * .35), L, 31); } spr(256, 12, PI / 2, 492, 34); });
  clip(0, 1, () => { // willow strands, hanging from the top
    for (let k = 0; k < 15; k++) { let px = 34 + R() * 444, dx = (R() - .5) * .3; const len = 330 + R() * 178; x.strokeStyle = 'rgb(140,136,84)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, 0); for (let y = 0; y < len; y += 11) { px += dx + sin(y * .02 + k) * .8; x.lineTo(px, y); } x.stroke(); px = px; let q = 34 + (px - 34); 
      let zx = px; for (let y = len; y > 0; y -= 9.5) { zx -= (dx + sin(y * .02 + k) * .8) * .86; leaf(zx, y, PI / 2 + (R() < .5 ? -1 : 1) * (.25 + R() * .4), 40 + R() * 14, 5.4, 140 + R() * 95); } } });
  clip(1, 1, () => { // pine needle tufts
    for (let c = 0; c < 26; c++) { const r = sqrt(R()) * 176, a = R() * 6.283, cx = 256 + cos(a) * r, cy = 256 + sin(a) * r, g = 95 + c / 26 * 100; for (let k = 0; k < 85; k++) { const b = R() * 6.283, l = 40 + R() * 30; x.strokeStyle = col(g + R() * 45, -.04); x.lineWidth = 2.3; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + cos(b) * l, cy + sin(b) * l - 9); x.stroke(); } } });
  return toTex(cv, [2, 2]);
}
function grassAtlas(R) {
  const S = 512, cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S; const x = cv.getContext('2d', { willReadFrequently: true });
  const blade = (bx, h, w, lean, c0, c1) => { const g = x.createLinearGradient(0, S, 0, S - h); g.addColorStop(0, c0); g.addColorStop(1, c1); x.fillStyle = g; const tx = bx + lean, ty = S - h, mx = bx + lean * .25, my = S - h * .6; x.beginPath(); x.moveTo(bx - w, S); x.quadraticCurveTo(mx - w * .9, my, tx, ty); x.quadraticCurveTo(mx + w * .9, my, bx + w, S); x.fill(); };
  const col = (r, g, b, k) => `rgb(${r * k | 0},${g * k | 0},${b * k | 0})`;
  const cl = (i, f) => { x.save(); x.beginPath(); x.rect(i * S + 3, 0, S - 6, S); x.clip(); x.translate(i * S, 0); f(); x.restore(); };
  const tuft = (n, H, w, sp) => { for (let k = 0; k < n; k++) { const q = .6 + R() * .45; blade(256 + (R() - .5) * 460, H * (.3 + R() * .7), w * (.7 + R() * .6), (R() - .5) * sp, col(92, 112, 48, .55 * q), col(190, 208, 104, q)); } };
  cl(0, () => tuft(46, 430, 5, 330));
  cl(1, () => { tuft(44, 390, 5, 260); for (let k = 0; k < 24; k++) { const bx = 60 + R() * 390, h = 340 + R() * 160, l = (R() - .5) * 130; blade(bx, h, 2.6, l, 'rgb(110,112,60)', 'rgb(196,180,120)'); for (let i = 0; i < 26; i++) { x.fillStyle = col(214, 190, 138, .8 + R() * .3); x.beginPath(); x.ellipse(bx + l * (1 - i * .009) + (R() - .5) * 13, S - h + i * 3.1, 2.2, 5.5, (R() - .5) * .9, 0, 7); x.fill(); } } });
  cl(2, () => { for (let k = 0; k < 40; k++) { const q = .62 + R() * .45; blade(256 + (R() - .5) * 400, 330 + R() * 165, 6 + R() * 3.5, (R() - .5) * 170, col(96, 104, 52, .55 * q), col(172, 186, 98, q)); } for (let k = 0; k < 9; k++) { const bx = 50 + R() * 410, h = 390 + R() * 100; blade(bx, h, 2.6, 8, 'rgb(105,102,58)', 'rgb(170,160,96)'); x.fillStyle = col(112, 74, 42, .8 + R() * .3); x.beginPath(); x.ellipse(bx + 7, S - h + 28, 6.5, 32, .02, 0, 7); x.fill(); } });
  cl(3, () => { tuft(44, 330, 5, 300); const C = ['#fff7ea', '#ffd84a', '#e8dcff', '#fffdf5', '#ff9fb4']; for (let k = 0; k < 30; k++) { const bx = 50 + R() * 410, h = 190 + R() * 230, l = (R() - .5) * 60; blade(bx, h, 2.2, l, 'rgb(80,96,42)', 'rgb(140,160,80)'); const c = C[floor(R() * C.length)]; for (let i = 0; i < 7; i++) { x.fillStyle = c; x.beginPath(); x.ellipse(bx + l + cos(i * .9) * 7, S - h + sin(i * .9) * 5.5, 6, 4, i * .9, 0, 7); x.fill(); } x.fillStyle = '#e0a82c'; x.beginPath(); x.arc(bx + l, S - h, 4, 0, 7); x.fill(); } });
  return toTex(cv, [4, 1]);
}

// ---- growing trees -----------------------------------------------------------
class Grow {
  constructor() { this.p = []; this.n = []; this.u = []; this.d = []; this.i = []; this.c = 0; }
  v(p, n, u, w, d) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, w); this.d.push(...d); return this.c++; }
  tube(pts, rad, sides) {
    const up = new V3(), a = new V3(), b = new V3(), q = new V3(), n = new V3(); let prev = null;
    pts.forEach((p, i) => { const t = (pts[min(i + 1, pts.length - 1)].clone().sub(pts[max(i - 1, 0)])).normalize(); up.set(abs(t.y) > .9 ? 1 : 0, abs(t.y) > .9 ? 0 : 1, 0); a.crossVectors(t, up).normalize(); b.crossVectors(t, a); const row = [];
      for (let s = 0; s <= sides; s++) { const g = s / sides * 2 * PI; n.copy(a).multiplyScalar(cos(g)).addScaledVector(b, sin(g)); q.copy(p).addScaledVector(n, rad[i]); row.push(this.v(q, n, s / sides, p.y * .3 + i * .1, [0, .8, min(1, p.y / 14), 0])); }
      if (prev) for (let s = 0; s < sides; s++) this.i.push(prev[s], row[s], prev[s + 1], prev[s + 1], row[s], row[s + 1]); prev = row; });
  }
  card(c, right, up, w, h, tile, nrm, ao, sway, ph, hang) { // tile: column,row in atlas; hang: hold by the top edge
    const tx = tile[0] * .5 + .004, ty = tile[1] * .5 + .004, s = .492, base = this.c, q = new V3(), y0 = hang ? 0 : .5, y1 = hang ? -1 : -.5;
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { q.copy(c).addScaledVector(right, (i - .5) * w).addScaledVector(up, (j ? y1 : y0) * h); this.v(q, nrm(q), tx + i * s, ty + j * s, [1, ao(q), sway * (hang ? .3 + j : 1), ph]); }
    this.i.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('data', new THREE.Float32BufferAttribute(this.d, 4)); g.setIndex(this.i); return g; }
}
const KINDS = [
  { t: 'broad', h: 14, trunk: 3.0, rad: .42, spread: 5.6, leaf: [.082, .118, .034], clusters: 62, bark: [.16, .13, .10] },
  { t: 'broad', h: 18, trunk: 4.2, rad: .40, spread: 5.0, leaf: [.092, .134, .038], clusters: 66, bark: [.17, .145, .115] },
  { t: 'broad', h: 13, trunk: 2.8, rad: .17, spread: 2.7, leaf: [.120, .170, .042], clusters: 34, bark: [.62, .60, .56], cs: .82 },
  { t: 'willow', h: 11.5, trunk: 2.6, rad: .46, spread: 5.4, leaf: [.125, .165, .055], bark: [.17, .145, .11] },
  { t: 'spruce', h: 19, rad: .28, spread: 3.7, leaf: [.040, .072, .034], bark: [.13, .10, .08] },
  { t: 'spruce', h: 14, rad: .22, spread: 3.2, leaf: [.050, .084, .040], bark: [.13, .10, .08] },
  { t: 'pine', h: 17, trunk: 7.5, rad: .30, spread: 4.2, leaf: [.052, .088, .046], clusters: 30, bark: [.27, .15, .085] },
  { t: 'bush', h: 2.9, spread: 2.0, leaf: [.075, .115, .030], clusters: 17, bark: [.15, .12, .09] }
];
function grow(K, lod, R) {
  const G = new Grow(), up = new V3(0, 1, 0), rv = () => new V3(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize(), H = K.h;
  const sub = s => { let a = (s * 48271 + 12345) % 2147483647; const f = () => (a = (a * 16807 + 7) % 2147483647) / 2147483647; f(); f(); return f; };
  const cc = new V3(0, H * .62, 0), cr = new V3(K.spread, H * .42, K.spread);
  const crownN = (c, k) => q => { const a = q.clone().sub(cc); a.y *= .8; a.normalize(); const b = c ? q.clone().sub(c).normalize() : a; return a.multiplyScalar(1 - k).addScaledVector(b, k).add(new V3(0, .22, 0)).normalize(); };
  const ao = q => { const d = q.clone().sub(cc); d.set(d.x / cr.x, d.y / cr.y, d.z / cr.z); const l = min(1, d.length()); return max(.22, .2 + .62 * l * l + .22 * d.y); };
  if (K.t === 'spruce') {
    G.tube([0, .5, 1].map(t => new V3(0, t * H, 0)), [K.rad, K.rad * .55, .02], lod ? 4 : 7);
    const W = 30; for (let i = 0; i < W; i++) { const t = (i + .3) / W, y = H * (.07 + .92 * t), rw = sub(i + 1), L = K.spread * Math.pow(1 - t, .82) * (.9 + rw() * .2) + .25, n = 7;
      for (let k = 0; k < n; k++) { const rk = sub(i * 40 + k + 500), a = (k + rk() * .5) / n * 6.283 + i * 2.4, dr = .34 - t * .55 + (rk() - .5) * .16, l = L * (.8 + rk() * .3), ph = rk(); const d = new V3(cos(a) * cos(dr), -sin(dr), sin(a) * cos(dr)), sd = new V3(-sin(a), 0, cos(a)); const nn = q => new V3(q.x, 0, q.z).normalize().multiplyScalar(.75).add(new V3(0, .65, 0)).normalize(); const aof = q => min(1, .28 + .75 * Math.hypot(q.x, q.z) / (K.spread * (1 - t) + .4));
        const c = new V3(0, y, 0); for (const s of lod ? [0, PI / 2] : [-.45, .45, PI / 2]) { const r = sd.clone().multiplyScalar(cos(s)).addScaledVector(up, sin(s)); G.card(c, r, d.clone().negate(), l * (s > 1 ? .62 : lod ? 1.0 : .86) + .15, l, [1, 0], nn, aof, .35 + t * .4, ph, true); } } }
    return G.geo();
  }
  const trunkTop = K.trunk || 0, clusters = []; const bend = new V3((R() - .5) * .9, 0, (R() - .5) * .9);
  const tp = t => new V3(bend.x * t * t * 1.6, t * H * .8, bend.z * t * t * 1.6);
  if (K.t !== 'bush') { const n = lod ? 4 : 8, P = [], Q = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push(tp(t)); Q.push(K.rad * (1 - t * .86) * (t === 0 ? 1.5 : 1)); } G.tube(P, Q, lod ? 5 : 9); }
  if (K.t === 'willow') {
    const nb = 11; for (let i = 0; i < nb; i++) { const rb = sub(i + 900), a = i / nb * 6.283 + rb() * .4, L = K.spread * (.6 + rb() * .45), y0 = trunkTop + rb() * 2.4, top = H * (.78 + rb() * .2), pts = []; for (let s = 0; s <= 6; s++) { const t = s / 6; pts.push(new V3(cos(a) * L * t, y0 + (top - y0) * sin(t * 2.1) / sin(1.57), sin(a) * L * t)); }
      G.tube(pts, pts.map((_, s) => .15 * (1 - s / 7)), lod ? 3 : 5); const ns = 15;
      for (let s = 0; s < ns; s++) { const rs = sub(i * 60 + s + 3000), t = .22 + .8 * (s + rs()) / ns, f = min(5.99, t * 6), k = floor(f), p = pts[k].clone().lerp(pts[k + 1], f - k).add(new V3((rs() - .5) * 2.2, rs() * .5, (rs() - .5) * 2.2)); const l = min(p.y - .5, (2.6 + rs() * 3.6) * (.6 + t * .6)), b = rs() * 6.283, ph = [rs(), rs()]; const o = new V3(p.x, 0, p.z).normalize();
        for (let q = 0; q < (lod ? 1 : 2); q++) G.card(p, new V3(cos(b + q * 1.6), 0, sin(b + q * 1.6)), up, lod ? 2.05 : 1.65, l, [0, 1], v => o.clone().multiplyScalar(.75).add(new V3(0, .15 + .55 * (v.y / H), 0)).normalize(), v => max(.25, min(1, .25 + .55 * Math.hypot(v.x, v.z) / K.spread + .3 * v.y / H)), .9, ph[q], true); } }
    return G.geo();
  }
  // broadleaf, pine and bush: boughs ending in leafy clumps
  const N = K.clusters, y0 = trunkTop, top = H; for (let i = 0; i < N; i++) {
    const g = i * 2.39996, f = (i + .5) / N; let dir = new V3(cos(g) * sqrt(1 - (2 * f - 1) ** 2), 2 * f - 1, sin(g) * sqrt(1 - (2 * f - 1) ** 2)); if (K.t === 'bush') dir.y = abs(dir.y);
    const r = .56 + .42 * Math.pow(R(), .6) + (R() - .5) * .34; const mid = (y0 + top) / 2, hh = (top - y0) / 2 * (K.t === 'pine' ? .8 : .95); const sh = dir.y < 0 ? 1.0 : 1 - .18 * dir.y;
    const c = new V3(dir.x * K.spread * r * sh, (K.t === 'bush' ? .5 : mid + (K.t === 'pine' ? hh * .3 : 0)) + dir.y * hh * r, dir.z * K.spread * r * sh); if (K.t === 'pine') c.y = floor(c.y / 1.7) * 1.7 + R() * .5; clusters.push(c); }
  if (K.t !== 'bush') clusters.forEach((c, i) => { if (lod && i % 2) return; const t = min(.96, max(.24, (c.y / H - .16) / .8)), s = tp(t), m = s.clone().lerp(c, .5).add(new V3(0, -.35 + sub(i + 70)() * .5, 0)); const r = K.rad * .30 * (1 - t * .5); G.tube([s, m, c], [r, r * .6, r * .16], lod ? 3 : 4); });
  const S = (K.cs || 1) * (K.t === 'bush' ? .62 : 1), nc = K.t === 'pine' ? 9 : 13, keep = lod ? (K.t === 'pine' ? 5 : 7) : nc, size = (lod ? 2.2 : 1.75) * S * (K.t === 'pine' ? 1.05 : 1), cr2 = 1.35 * S;
  clusters.forEach((c, ci) => { for (let k = 0; k < keep; k++) { const rc = sub(ci * 20 + k + 9000), rv2 = () => new V3(rc() * 2 - 1, rc() * 2 - 1, rc() * 2 - 1).normalize(), kk = (k * 5) % nc; const o = rv2().multiplyScalar(cr2 * Math.pow(rc(), .4) * (lod ? .9 : 1)); if (K.t === 'pine') o.y *= .4; const p = c.clone().add(o); let n = rv2().addScaledVector(o.clone().normalize(), .8).normalize(); if (K.t === 'pine') n.y = abs(n.y) + .5; n.normalize(); const r = new V3().crossVectors(n, abs(n.y) > .9 ? new V3(1, 0, 0) : up).normalize(), u = new V3().crossVectors(r, n); const z = size * (.8 + rc() * .45);
    const cn = crownN(c, .55), ca = q => { const v = q.clone().sub(c); return ao(q) * min(1, max(.34, .52 + .34 * v.length() / cr2 + .30 * v.y / cr2)); }; G.card(p, r, u, z, z, K.t === 'pine' ? [1, 1] : [0, 0], q => cn(q).addScaledVector(n, .38).normalize(), ca, .6 + rc() * .3, kk / nc * .5 + rc() * .5, false); } });
  return G.geo();
}

const TREEV = /* glsl */`attribute vec4 data,iA,iB; varying vec2 vU; varying vec3 vP,vN,vT; varying vec4 vD; uniform vec4 uRange; varying vec2 vF;
  uniform float uTime,uWind; uniform vec3 uEye;
  void main(){ float c=cos(iB.x),s=sin(iB.x); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 q=position*iA.w; float h=position.y; float ph=iA.x*.21+iA.z*.17;
    #ifndef BAKE
    float g=.5+.5*sin(uTime*.35+ph*.6); float a=(sin(uTime*1.05+ph)+.4*sin(uTime*2.3+ph*2.))*(.35+.65*g)*uWind; q.xz+=vec2(.8,.6)*a*h*h*.00075; float fl=data.z*data.x; q+=normal*fl*.05*uWind*sin(uTime*(2.6+data.w*2.)+data.w*40.+position.x)*(.4+.6*g); if(h<9.&&data.z>.95) q.xz+=vec2(.5,.35)*fl*.13*sin(uTime*1.3+position.x*.8+ph)*uWind;
    #endif
    vec3 w=R*q+iA.xyz; vP=w; vN=R*normal; vU=uv; vD=data; vT=iB.yzw; float d=distance(iA.xz,uEye.xz); vF=vec2(smoothstep(uRange.x,uRange.y,d),smoothstep(uRange.z,uRange.w,d)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); if(vF.x<=0.||vF.y>=1.) gl_Position=vec4(2.,2.,2.,0.); }`;
export const LEAFLIT = /* glsl */`
  vec3 leafLit(vec3 alb,vec3 n,float ao,vec3 p,float sh){ vec3 v=normalize(cameraPosition-p); float nl=dot(n,uSunDir); float wrap=sat((nl+.35)/1.35); wrap*=wrap; float back=pow(sat(dot(-v,uSunDir)),3.)*.9+.22; float tr=sat(-nl*.6+.55)*back; float sT=mix(sh,1.,.16);
    vec3 c=alb/PI*(uSunCol*(sh*wrap*1.15*mix(.35,1.,ao)+sT*tr*vec3(1.3,1.4,.55)*mix(.35,1.,ao))+ambient(n)*ao*1.08+lamp(p,n)*1.6);
    c+=uSunCol*sh*ao*.018*pow(sat(dot(n,normalize(v+uSunDir))),18.); return c; }`;
const TREEF = COMMON + LIT + LEAFLIT + /* glsl */`uniform sampler2D uLeaf; uniform vec3 uLeafC,uBark; varying vec2 vU; varying vec3 vP,vN,vT; varying vec4 vD; varying vec2 vF;
  void main(){ float al=1.; vec3 alb,n=normalize(vN); float b=bayer(gl_FragCoord.xy);
    #ifndef BAKE
    if(b>=vF.x||b<vF.y) discard;
    #endif
    if(vD.x>.5){ vec4 t=texture2D(uLeaf,vU); vec2 dx=dFdx(vU)*1024.,dy=dFdy(vU)*1024.; float l=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); t.a*=1.+l*.22; al=clamp((t.a-.42)/max(fwidth(t.a),.0001)+.5,0.,1.); 
      #ifdef A2C
      if(al<.06) discard;
      #else
      if(t.a<.42) discard;
      #endif
      alb=t.rgb*1.7*uLeafC*vT*(.66+.62*vD.w); }
    else { float bk=texture2D(uNoise,vU*vec2(.5,.35)).b*1.3+texture2D(uNoise,vU*vec2(1.5,.12)).r*.5-.35; alb=uBark*(.35+1.1*bk); if(uBark.r>.5) alb*=mix(1.,.16,smoothstep(.62,.70,texture2D(uNoise,vU*vec2(.12,1.4)).g)); if(!gl_FrontFacing) n=-n; }
    #ifdef BAKE
    #if BAKE==1
    gl_FragColor=vec4(sqrt(alb*2.2),1.);
    #else
    gl_FragColor=vec4(n*.5+.5,vD.y);
    #endif
    #else
    float sh=shadowAt(vP,vD.x>.5?n*3.:n); vec3 c=vD.x>.5?leafLit(alb,n,vD.y,vP,sh):lit(alb,n,.95,vD.y*.8,vP,sh,.02); gl_FragColor=vec4(fogged(c,vP),al);
    #endif
  }`;
const DEPTHF = `uniform sampler2D uLeaf; varying vec2 vU; varying vec4 vD; varying vec2 vF; void main(){ if(vD.x>.5&&texture2D(uLeaf,vU).a<.4) discard; gl_FragColor=vec4(1.); }`;

function instGeo(g, cap) { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); o.setAttribute('iA', a); o.setAttribute('iB', b); o.instanceCount = 0; return o; }

export class Flora {
  constructor(r, W) {
    this.r = r; const R = W.rng(4242); this.leaf = leafAtlas(R); this.gtex = grassAtlas(R); this.group = new THREE.Group(); this.casters = []; this.imps = []; this.grasses = []; this.rockM = [];
    this.kinds = KINDS.map((K, k) => { const o = { K, lod: [] }; for (const l of [0, 1]) { const geo = grow(K, l, W.rng(100 + k * 7)); geo.computeBoundingBox(); const g = instGeo(geo, l ? 1800 : 260); const u = { uLeaf: { value: this.leaf }, uLeafC: { value: new V3(...K.leaf).multiplyScalar(1.0) }, uBark: { value: new V3(...K.bark) }, uRange: { value: new THREE.Vector4(-1, 0, 40, 48) } };
      const m = mat(TREEV, TREEF, { uniforms: u, side: THREE.DoubleSide, ...SKYMASK }), dm = mat(TREEV, DEPTHF, { uniforms: { ...u, uRange: { value: new THREE.Vector4(-1, 0, 900, 901) } }, side: THREE.DoubleSide }); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = l + 1; m.uniforms.uLeafC.value.multiplyScalar(l ? 1 : 1); this.group.add(mesh); o.lod.push({ mesh, geo, m, dm, cap: l ? 1800 : 260, n: 0 }); this.casters.push({ mesh, dm }); } return o; });
    this.setImpostor(512); this.grassMaterial(); this.rocks(W);
  }
  setImpostor(S) { // photograph each tree from twelve sides, for use far away
    if (this.S === S) return; this.S = S; const r = this.r, V = 12, N = 8, o = { generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }; this.ia?.dispose(); this.ib?.dispose(); this.ia = new THREE.WebGLRenderTarget(S * V, S * N, o); this.ib = new THREE.WebGLRenderTarget(S * V, S * N, o); this.ia.texture.anisotropy = 2;
    const dims = (this.dims = []), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, 0, .1, 200); cam.position.z = 90; cam.updateMatrixWorld(); const one = new THREE.WebGLRenderTarget(S, S, { samples: 4, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), copy = pass('uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,vUv); }', { t: { value: one.texture } });
    for (const p of [1, 2]) { const rt = p === 1 ? this.ia : this.ib;
      this.kinds.forEach((o, k) => { const P = o.lod[0].geo.attributes.position; let hw = 0; for (let i = 0; i < P.count; i++) hw = max(hw, Math.hypot(P.getX(i), P.getZ(i))); hw *= 1.07; const h = o.lod[0].geo.boundingBox.max.y * 1.09; dims[k] = new THREE.Vector4(hw, h, 0, 0); cam.left = -hw; cam.right = hw; cam.top = h; cam.updateProjectionMatrix();
        const c = o.lod[0].m.uniforms.uLeafC.value, g = instGeo(o.lod[0].geo, 1); g.attributes.iA.setXYZW(0, 0, 0, 0, 1); g.instanceCount = 1; const m = mat(TREEV, TREEF, { uniforms: { uLeaf: { value: this.leaf }, uLeafC: o.lod[0].m.uniforms.uLeafC, uBark: o.lod[0].m.uniforms.uBark, uRange: { value: new THREE.Vector4(-2, -1, 1e8, 2e8) } }, defines: { BAKE: p }, side: THREE.DoubleSide }), me = new THREE.Mesh(g, m); me.frustumCulled = false; sc.add(me);
        const q = v => Math.sqrt(v * 1.25 * 2.2), bg = pass(p === 1 ? `void main(){ gl_FragColor=vec4(${[c.x, c.y, c.z].map(v => q(v * .5).toFixed(4)).join()},0.); }` : 'void main(){ gl_FragColor=vec4(.5,.62,.85,.75); }');
        for (let v = 0; v < V; v++) { const x = v * S, y = k * S; g.attributes.iB.setXYZW(0, -v / V * 2 * PI, 1, 1, 1); g.attributes.iB.needsUpdate = true; r.setRenderTarget(one); r.clear(); draw(r, bg, one); r.render(sc, cam); rt.viewport.set(x, y, S, S); rt.scissor.set(x, y, S, S); rt.scissorTest = true; if (k === N - 1 && v === V - 1) rt.texture.generateMipmaps = true; draw(r, copy, rt); } sc.remove(me); m.dispose(); g.dispose(); bg.dispose(); }); rt.scissorTest = false; rt.viewport.set(0, 0, S * V, S * N); }
    one.dispose(); copy.dispose(); r.setRenderTarget(null); if (this.im) { for (const m of [this.im, this.imd]) { m.uniforms.uIA.value = this.ia.texture; m.uniforms.uIB.value = this.ib.texture; } return; }
    const vs = /* glsl */`attribute vec4 iA,iB; attribute float iK; uniform vec4 uDim[8],uRange; uniform vec3 uEye,uSunDir,uHome; uniform vec2 uReach; uniform float uTime,uWind; varying vec4 vU; varying float vMix,vS; varying vec3 vP,vT,vR,vG; varying vec2 vF;
      void main(){ vec3 b=(modelMatrix*vec4(iA.xyz,1.)).xyz; int k=int(iK+.5); vec4 D=uDim[k]; D.xy*=vec2(1.,1.)*sqrt(max(0.,1.-smoothstep(uReach.x,uReach.y-20.,distance(b.xz,uHome.xz))));
      #ifdef CAST
      vec2 f=normalize(uSunDir.xz+vec2(1e-4,0.)); vec3 R=vec3(f.y,0.,-f.x),Up=normalize(vec3(0,1,0)-uSunDir*uSunDir.y); float ex=mix(D.y,D.x*2.,smoothstep(.2,1.,uSunDir.y)); vec3 w=b+vec3(0,D.y*.5*iA.w,0)+R*position.x*D.x*iA.w+Up*(position.y-.5)*ex*iA.w;
      #else
      vec2 f=normalize(cameraPosition.xz-b.xz); vec3 R=vec3(f.y,0.,-f.x); vec3 w=b+R*position.x*D.x*iA.w+vec3(0,position.y*D.y*iA.w,0); float ph=iA.x*.21+iA.z*.17,g=.5+.5*sin(uTime*.35+ph*.6),h=position.y*D.y; w.xz+=vec2(.8,.6)*(sin(uTime*1.05+ph)+.4*sin(uTime*2.3+ph*2.))*(.35+.65*g)*uWind*h*h*.00075;
      #endif
      vR=R; vS=D.x*iA.w*1.15+1.; vG=vec3(f.x,0.,f.y); vP=w; vT=iB.yzw*(iK>3.5&&iK<5.5?.87:1.); float a=(atan(f.x,f.y)-iB.x)/6.2831853*12.; a=mod(a,12.); float v=floor(a); vMix=smoothstep(.12,.88,a-v); vec2 t=mix(vec2(.008),vec2(.992),vec2(position.x*.5+.5,position.y)); float y=(floor(iK+.5)+t.y)/8.; vU=vec4((v+t.x)/12.,y,(mod(v+1.,12.)+t.x)/12.,y);
      float d=distance(b.xz,uEye.xz); vF=vec2(smoothstep(uRange.x,uRange.y,d),smoothstep(uRange.z,uRange.w,d)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); if(vF.x<=0.||vF.y>=1.||D.x<.05) gl_Position=vec4(2.,2.,2.,0.); }`;
    const uni = { uIA: { value: this.ia.texture }, uIB: { value: this.ib.texture }, uDim: { value: dims }, uRange: { value: new THREE.Vector4(100, 112, 1e5, 2e5) } };
    this.im = mat(vs, COMMON + LEAFLIT + /* glsl */`uniform sampler2D uIA,uIB; varying vec4 vU; varying float vMix,vS; varying vec3 vP,vT,vR,vG; varying vec2 vF;
      void main(){ float bb=bayer(gl_FragCoord.xy); if(bb>=vF.x||bb<vF.y) discard; vec4 p=texture(uIA,vU.xy,-.5),q=texture(uIA,vU.zw,-.5); float ta=mix(p.a,q.a,vMix)*step(fract(vU.y*8.),.955)*step(abs(fract(vU.x*12.)-.5),.475); vec2 dx=dFdx(vU.xy)*vec2(textureSize(uIA,0)); float l=max(0.,log2(length(dx)+.001)); float a=ta*(1.+l*.12); float al=clamp((a-.42)/max(fwidth(a),.0001)+.5,0.,1.);
      #ifdef A2C
      if(al<.06) discard;
      #else
      if(a<.42) discard;
      #endif
      float wq=vMix*(q.a+.02)/max(mix(p.a,q.a,vMix)+.02,.001); wq=clamp(wq,0.,1.); vec3 rt=mix(p.rgb,q.rgb,wq); vec3 alb=rt*rt/2.2; alb*=mix(vec3(1),vT,smoothstep(1.02,1.16,alb.g/max(alb.r,.001))); vec4 nt=mix(texture(uIB,vU.xy),texture(uIB,vU.zw),wq); vec3 m=nt.xyz*2.-1.; vec3 n=normalize(vR*m.x+vec3(0,1,0)*m.y+vG*m.z);
      float sh=shadowAt(vP+uSunDir*vS,vec3(0))*mix(FARLO,FARHI,smoothstep(-.45,.75,dot(n,uSunDir))); vec3 c=leafLit(alb,n,nt.a*mix(.62,1.02,nt.a),vP,sh); gl_FragColor=vec4(fogged(c,vP),al); }`, { uniforms: uni, defines: { FARLO: '.10', FARHI: '.80' }, side: THREE.DoubleSide, ...SKYMASK });
    this.imd = mat(vs, 'uniform sampler2D uIA; varying vec4 vU; varying float vMix; varying vec2 vF; void main(){ if(fract(vU.y*8.)>.955||mix(texture2D(uIA,vU.xy).a,texture2D(uIA,vU.zw).a,vMix)<.4) discard; gl_FragColor=vec4(1.); }', { uniforms: { ...uni, uRange: { value: new THREE.Vector4(100, 101, 1e5, 2e5) } }, defines: { CAST: 1 }, side: THREE.DoubleSide });
    this.quad = new THREE.BufferGeometry(); this.quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); this.quad.setIndex([0, 1, 2, 2, 1, 3]);
  }
  forest(tr) { // far trees for one ground tile
    const n = tr.length / 9, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', this.quad.attributes.position); g.setIndex(this.quad.index); const A = new Float32Array(n * 4), B = new Float32Array(n * 4), K = new Float32Array(n);
    for (let i = 0; i < n; i++) { const k = i * 9; A.set([tr[k], tr[k + 1], tr[k + 2], tr[k + 3]], i * 4); B.set([tr[k + 4], tr[k + 6], tr[k + 7], tr[k + 8]], i * 4); K[i] = tr[k + 5]; }
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(K, 1)); g.instanceCount = n; const m = new THREE.Mesh(g, this.im); m.userData.n = n; return m;
  }
  rebucket(tiles, ex, ez, r0, r1) { // choose which trees get full detail
    for (const k of this.kinds) k.lod[0].n = k.lod[1].n = 0; const m = 7;
    for (const t of tiles) { const T = t.trees; if (!T) continue; const ox = t.x, oz = t.z; if (Math.hypot(max(ox - ex, 0, ex - ox - 128), max(oz - ez, 0, ez - oz - 128)) > r1 + m) continue;
      for (let i = 0; i < T.length; i += 9) { const x = T[i] + ox, z = T[i + 2] + oz, d = Math.hypot(x - ex, z - ez); if (d > r1 + m) continue; const K = this.kinds[T[i + 5]]; for (const l of [0, 1]) { if (l ? d < r0 * .80 - m : d > r0 + m) continue; const L = K.lod[l]; if (L.n >= L.cap) continue; const A = L.mesh.geometry.attributes.iA.array, B = L.mesh.geometry.attributes.iB.array, q = L.n++ * 4; A[q] = x; A[q + 1] = T[i + 1]; A[q + 2] = z; A[q + 3] = T[i + 3]; B[q] = T[i + 4]; B[q + 1] = T[i + 6]; B[q + 2] = T[i + 7]; B[q + 3] = T[i + 8]; } } }
    for (const k of this.kinds) for (const L of k.lod) { const g = L.mesh.geometry; g.instanceCount = L.n; L.mesh.visible = L.n > 0; for (const a of ['iA', 'iB']) { const b = g.attributes[a]; b.clearUpdateRanges(); b.addUpdateRange(0, L.n * 4); b.needsUpdate = true; } }
  }
  setRanges(r0, r1, a2c) {
    // the next version fades in fully before the last one leaves, so there is never a gap
    const a0 = r0 * .80, am = r0 * .9, b1 = r1 * .74, bm = r1 * .87, R = (m, ...v) => m.uniforms.uRange.value.set(...v);
    for (const k of this.kinds) { R(k.lod[0].m, -2, -1, am, r0); R(k.lod[0].dm, -2, -1, r0 * .89, r0 * .89 + .1); if (r0 > 0) { R(k.lod[1].m, a0, am, bm, r1); R(k.lod[1].dm, r0 * .89 - .1, r0 * .89, r1 * .9, r1 * .9 + .1); } else { R(k.lod[1].m, -2, -1, bm, r1); R(k.lod[1].dm, -2, -1, r1 * .9, r1 * .9 + .1); } }
    R(this.im, b1, bm, 1e5, 2e5); R(this.imd, r1 * .9 - .1, r1 * .9, 1e5, 2e5);
    for (const m of [this.im, this.gm, ...this.kinds.flatMap(k => k.lod.map(l => l.m))]) if (!!m.defines.A2C !== a2c) { if (a2c) m.defines.A2C = 1; else delete m.defines.A2C; m.alphaToCoverage = a2c; m.needsUpdate = true; }
  }
  grassMaterial() {
    this.gm = mat(/* glsl */`attribute vec4 iA,iB; attribute float iK; varying vec2 vU; varying vec3 vP,vT; varying float vH; uniform float uTime,uWind,uGrassR; uniform vec3 uEye;
      void main(){ vec3 b=(modelMatrix*vec4(iA.xyz,1.)).xyz; float d=distance(b.xz,uEye.xz); float k=1.-smoothstep(uGrassR*.72,uGrassR,d+fract(iB.x*9.)*8.); float s=iA.w; float c=cos(iB.x),n=sin(iB.x); float tall=iK>1.5&&iK<2.5?2.5:iK>.5&&iK<1.5?1.25:.78; vec3 q=position*vec3(tall>2.?1.5:1.7,tall,tall>2.?1.5:1.7)*s; q.y*=k; q=vec3(c*q.x+n*q.z,q.y,-n*q.x+c*q.z); float g=texture2D(uNoise0,b.xz/64.-uTime*vec2(.035,.02)).r; float bend=(g-.35)*.75*uWind+.12*sin(uTime*2.2+b.x*1.3+b.z)*uWind; q.xz+=vec2(.8,.6)*bend*position.y*position.y*tall*s*.55; vec3 w=b+q; vP=w; vT=iB.yzw; vH=position.y; vU=vec2((iK+mix(.006,.994,uv.x))*.25,1.-uv.y*.985); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); if(k<=.01) gl_Position=vec4(2.,2.,2.,0.); }`.replace('uniform vec3 uEye;', 'uniform vec3 uEye; uniform sampler2D uNoise0;'),
      COMMON + LEAFLIT + /* glsl */`uniform sampler2D uG; varying vec2 vU; varying vec3 vP,vT; varying float vH; void main(){ vec4 t=texture2D(uG,vU); vec2 dx=dFdx(vU)*vec2(2048.,512.); float l=max(0.,log2(length(dx)+.001)); t.a*=1.+l*.25; float al=clamp((t.a-.4)/max(fwidth(t.a),.0001)+.5,0.,1.);
      #ifdef A2C
      if(al<.06) discard;
      #else
      if(t.a<.4) discard;
      #endif
      vec3 alb=t.rgb*vec3(.47,.47,.40)*vT; float ao=.42+.58*smoothstep(0.,.6,vH); vec3 n=normalize(vec3(uSunDir.x*.25,1.,uSunDir.z*.25)); vec3 c=leafLit(alb,n,ao,vP,shadowAt(vP,vec3(0,2,0))); gl_FragColor=vec4(fogged(c,vP),al); }`,
      { uniforms: { uG: { value: this.gtex }, uGrassR: { value: 70 }, uNoise0: U.uNoise }, side: THREE.DoubleSide, ...SKYMASK });
    const g = (this.tuft = new THREE.BufferGeometry()), p = [], u = [], ix = []; for (let k = 0; k < 3; k++) { const a = k * PI / 3, c = cos(a) * .5, s = sin(a) * .5, b = p.length / 3; p.push(-c, 0, -s, c, 0, s, -c, 1, -s, c, 1, s); u.push(0, 0, 1, 0, 0, 1, 1, 1); ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  }
  grass(a) { const n = a.length / 9; if (!n) return null; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', this.tuft.attributes.position); g.setAttribute('uv', this.tuft.attributes.uv); g.setIndex(this.tuft.index); const A = new Float32Array(n * 4), B = new Float32Array(n * 4), K = new Float32Array(n); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const k = i * 9; A.set([a[k], a[k + 1], a[k + 2], a[k + 3]], i * 4); lo = min(lo, a[k + 1]); hi = max(hi, a[k + 1]); B.set([a[k + 4], a[k + 6], a[k + 7], a[k + 8]], i * 4); K[i] = a[k + 5]; } g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(K, 1)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new V3(16, (lo + hi) / 2 + 1, 16), 23 + (hi - lo) / 2 + 2); const m = new THREE.Mesh(g, this.gm); m.userData.n = n; m.renderOrder = 4; return m; }
  rocks(W) {
    for (const lev of [3, 1]) { const g = new THREE.IcosahedronGeometry(1, lev), p = g.attributes.position, v = new V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = v.clone(); let k = 1 + .35 * W.noise(q.x * 1.3 + 5, q.y * 1.3 + q.z * 1.7, 3) + .14 * W.noise(q.x * 3 + q.z, q.y * 3 - q.z, 4); for (const [a, b, c, d] of [[.7, .5, .5, .72], [-.6, .7, .3, .78], [.1, .6, -.8, .74], [-.4, .3, -.8, .8], [.2, 1, .1, .7]]) { const l = Math.hypot(a, b, c), t = (q.x * a + q.y * b + q.z * c) / l; if (t * k > d) k = d / t; } v.multiplyScalar(k); v.y *= .78; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); if (lev === 3) this.rgeo = g; else this.rfar = g; }
    this.rm = mat(`attribute vec4 iA,iB; varying vec3 vP,vN,vL; varying float vG; void main(){ float c=cos(iB.x),s=sin(iB.x); mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c); vec3 q=R*(position*vec3(1.,iB.y,1.))*iA.w; vec4 w=modelMatrix*vec4(q+iA.xyz,1.); vP=w.xyz; vL=position*iA.w+iA.xyz; vN=R*normal; vG=iB.z; gl_Position=projectionMatrix*viewMatrix*w; }`,
      COMMON + LIT + /* glsl */`precision highp sampler2DArray; uniform sampler2DArray uAlb,uNor; varying vec3 vP,vN,vL; varying float vG; void main(){ vec3 n=normalize(vN),b=pow(abs(n),vec3(4.)); b/=b.x+b.y+b.z; vec3 q=vL*.33; vec4 a=texture(uAlb,vec3(q.zy,2.))*b.x+texture(uAlb,vec3(q.xz,2.))*b.y+texture(uAlb,vec3(q.xy,2.))*b.z; vec3 c=a.rgb*a.rgb*vG*1.15; vec3 t=texture(uNor,vec3(q.xz+q.y,2.)).xyz*2.-1.; vec3 N=normalize(n+vec3(t.x,0.,t.y)*.5); float mo=smoothstep(.45,.8,n.y+(texture(uNoise,q.xz*.3).r-.5)*.8); c=mix(c,vec3(.075,.10,.028),mo*.6); float wet=smoothstep(.35,.0,vP.y); c*=1.-.55*wet; vec3 o=lit(c,N,mix(.9,.3,wet),.45+.55*a.a,vP,shadowAt(vP,n),.04); if(vP.y<0.) o*=exp(vP.y*.8); gl_FragColor=vec4(fogged(o,vP),0.); }`, { uniforms: { uAlb: { value: null }, uNor: { value: null } } });
  }
  boulders(a) { // largest first, so distant ground can draw only the big ones
    const n = a.length / 9; if (!n) return null; const ord = [...Array(n).keys()].sort((x, y) => a[y * 9 + 3] - a[x * 9 + 3]), A = new Float32Array(n * 4), B = new Float32Array(n * 4); ord.forEach((q, i) => { const k = q * 9; A.set([a[k], a[k + 1], a[k + 2], a[k + 3]], i * 4); B.set([a[k + 4], a[k + 5], a[k + 6], 1], i * 4); });
    const iA = new THREE.InstancedBufferAttribute(A, 4), iB = new THREE.InstancedBufferAttribute(B, 4), mk = r => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', r.attributes.position); g.setAttribute('normal', r.attributes.normal); g.setAttribute('iA', iA); g.setAttribute('iB', iB); g.instanceCount = n; return g; }; const m = new THREE.Mesh(mk(this.rgeo), this.rm); m.userData = { n, near: m.geometry, far: mk(this.rfar) }; return m;
  }
}
