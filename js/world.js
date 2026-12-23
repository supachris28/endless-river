// The endless river: a deterministic generator shared by the page and its background worker.
// Coordinates are metres. Heading 0 points down -z; +x is to the right of it.
export function WorldCore() {
  const { sin, cos, abs, min, max, floor, sqrt, exp, hypot, PI, imul } = Math;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const hash = (x, y, s) => {
    let h = imul(x, 374761393) ^ imul(y, 668265263) ^ imul(s | 0, 1274126177);
    h = imul(h ^ (h >>> 13), 1274126177);
    h = imul(h ^ (h >>> 15), 85734257);
    return (h ^ (h >>> 16)) >>> 0;
  };
  const rng = seed => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = imul(a ^ (a >>> 15), 1 | a);
      t = (t + imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const GX = new Float64Array(32), GY = new Float64Array(32);
  for (let i = 0; i < 32; i++) { GX[i] = cos(i * PI / 16) * 1.45; GY[i] = sin(i * PI / 16) * 1.45; }
  function noise(x, y, s) {
    const X = floor(x), Y = floor(y), fx = x - X, fy = y - Y;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    const a = hash(X, Y, s) & 31, b = hash(X + 1, Y, s) & 31, c = hash(X, Y + 1, s) & 31, d = hash(X + 1, Y + 1, s) & 31;
    const p = GX[a] * fx + GY[a] * fy, q = GX[b] * (fx - 1) + GY[b] * fy;
    const r = GX[c] * fx + GY[c] * (fy - 1), t = GX[d] * (fx - 1) + GY[d] * (fy - 1);
    const m = p + (q - p) * u, n = r + (t - r) * u;
    return m + (n - m) * v;
  }
  function fbm(x, y, o, s) {
    let a = 0.5, f = 0;
    for (let i = 0; i < o; i++) { f += a * noise(x, y, s + i); const t = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6; x = t; a *= 0.5; }
    return f;
  }
  function ridged(x, y, o, s) {
    let a = 0.5, f = 0, w = 1;
    for (let i = 0; i < o; i++) { let n = 1 - abs(noise(x, y, s + i)); n *= n; f += a * n * w; w = clamp(n * 1.4, 0, 1); const t = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6; x = t; a *= 0.5; }
    return f;
  }

  // ---- places -------------------------------------------------------------
  // half-width, hill height, distance over which hills rise, then 0..1 mixes
  const K = ['w', 'amp', 'rise', 'rock', 'forest', 'pine', 'autumn', 'field', 'reed', 'build', 'r', 'g', 'b', 'willow', 'bank', 'mist'];
  const NP = K.length, IX = {}; K.forEach((k, i) => (IX[k] = i));
  const B = (id, label, A, Z, ...p) => ({ id, label, A, Z, p });
  const BIOMES = [
    B('meadow', 'Water meadows', ['Willow', 'Otter', 'Lark', 'Heron', 'Clover', 'Kingfisher'], ['Meadows', 'Reach', 'Leas', 'Water'],
      25, 22, 300, 0, .3, .04, .03, 1, .8, .25, .94, 1.0, .74, .7, 1.0, .5),
    B('wood', 'Old woodland', ['Bluebell', 'Badger', 'Hollow', 'Fern', 'Owl', 'Oaken'], ['Wood', 'Hanger', 'Copse', 'Dell'],
      20, 34, 170, .05, .86, .16, .03, 0, .4, .08, .72, .85, .55, .4, 1.3, .6),
    B('autumn', 'Autumn woods', ['Amber', 'Russet', 'Copper', 'Bracken', 'Chestnut', 'Maple'], ['Woods', 'Glade', 'Vale', 'Bend'],
      21, 42, 170, .08, .8, .14, .92, .1, .35, .1, .98, .84, .5, .25, 1.3, .7),
    B('gorge', 'Rocky gorge', ['Raven', 'Eagle', 'Slate', 'Thunder', 'Wolf', 'Granite'], ['Gorge', 'Narrows', 'Crags', 'Pass'],
      17, 118, 95, 1, .5, .85, .08, 0, .03, 0, .78, .84, .56, 0, 1.8, .35),
    B('lake', 'Open lake', ['Swan', 'Silver', 'Mirror', 'Long', 'Still', 'Moon'], ['Lake', 'Mere', 'Broad', 'Water'],
      92, 62, 330, .12, .55, .4, .06, .35, .45, .3, .84, .95, .62, .35, .9, .5),
    B('village', 'Riverside village', ['Alder', 'Mill', 'Ash', 'Thorn', 'Wren', 'Brook'], ['ford', 'bridge', 'wick', 'combe', 'ham', 'stow'],
      24, 18, 330, 0, .24, .06, .06, .8, .25, 1, .92, 1.0, .7, .6, 1.1, .3),
    B('loch', 'Mountain loch', ['Glen', 'Storm', 'Stag', 'Osprey', 'Heather', 'Cairn'], ['Loch', 'Sound', 'Deep', 'Tarn'],
      74, 205, 330, .7, .5, .95, .1, 0, .08, .08, .82, .8, .52, 0, 1.4, .5),
    B('fen', 'Reed beds', ['Bittern', 'Sedge', 'Marsh', 'Harrier', 'Rushy', 'Teal'], ['Fen', 'Marshes', 'Flats', 'Levels'],
      30, 4, 300, 0, .1, .02, .06, .3, 2.2, .1, 1.05, .98, .62, .5, .55, 1)
  ];
  const BI = {}; BIOMES.forEach((b, i) => (BI[b.id] = i));
  function placeName(bi, seed) {
    const r = rng(seed ^ 0x51ab), b = BIOMES[bi];
    const a = b.A[floor(r() * b.A.length)], z = b.Z[floor(r() * b.Z.length)];
    return b.id === 'village' ? a + z : a + ' ' + z;
  }

  // ---- river segments -----------------------------------------------------
  const STEP = 10;
  function rootDesc(seed, biome) {
    return { id: seed + '/' + biome, seed, x: 0, z: 0, h: 0, side: 0, b0: biome, b: biome, len: 760, w0: 26, name: placeName(biome, seed) };
  }
  function childDescs(n) {
    const r = rng(hash(n.d.seed, 77, 3)), e = n.n - 1;
    const pool = BIOMES.map((_, i) => i).filter(i => i !== n.d.b);
    const out = [];
    for (const side of [-1, 1]) {
      const bi = pool.splice(floor(r() * pool.length), 1)[0], seed = hash(n.d.seed, side + 5, 9);
      out.push({ id: n.d.id + ':' + seed, seed, x: n.X[e], z: n.Z[e], h: n.H[e], side, b0: n.d.b, b: bi,
        len: floor((74 + r() * 46)) * 10, w0: min(n.W[e], 34) * .82, name: placeName(bi, seed) });
    }
    return out;
  }
  function build(d) {
    const r = rng(d.seed), n = d.len / STEP + 1, P0 = BIOMES[d.b0].p, P1 = BIOMES[d.b].p, bio = BIOMES[d.b].id;
    const o = { d, n, X: new Float64Array(n), Z: new Float64Array(n), H: new Float64Array(n), W: new Float64Array(n), T: new Float64Array(n), isl: [], feat: [] };
    const h1 = clamp((d.h + d.side * .5) * .45 + (r() - .5) * .5, -.6, .6);
    const mA = (bio === 'lake' || bio === 'loch' ? .22 : bio === 'gorge' ? .5 : .55) * (.7 + r() * .6), mL = 52 + r() * 45, mP = r() * 6.28;
    // islands first, since the river widens to pass them
    const big = P1[0] > 60, ni = big ? 2 + floor(r() * 2.5) : r() < .45 && bio !== 'gorge' ? 1 : 0;
    for (let i = 0; i < ni; i++) {
      const s = d.len * (big ? lerp(.3, .75, (i + r() * .6) / ni) : lerp(.38, .6, r()));
      const rw = big ? 11 + r() * 17 : 9 + r() * 5;
      o.isl.push({ s, rw, rl: rw * (1.7 + r()), off: big ? (r() < .5 ? -1 : 1) * (rw + 20 + r() * 18) : 0 });
    }
    let x = d.x, z = d.z;
    for (let i = 0; i < n; i++) {
      const s = i * STEP, env = ss(110, 280, s) * (1 - ss(d.len - 200, d.len - 40, s));
      const base = d.h + d.side * .66 * ss(0, 130, s);
      const h = lerp(base, h1, ss(d.len * .3, d.len, s)) + env * mA * sin(s / mL + mP + .8 * sin(s / 97));
      const t = ss(0, 260, s);
      let w = lerp(P0[0] > 60 ? min(d.w0, 34) : d.w0, P1[0], ss(20, big ? 300 : 200, s));
      w *= 1 + .16 * noise(s / 85, d.seed % 997, 5);
      const e = ss(d.len - 240, d.len - 20, s); w = lerp(w, min(w, 33), e);
      for (const I of o.isl) if (!I.off) w += I.rw * 1.05 * (1 - ss(I.rl * .7, I.rl + 65, abs(s - I.s)));
      o.X[i] = x; o.Z[i] = z; o.H[i] = h; o.W[i] = w; o.T[i] = t;
      x += sin(h) * STEP; z -= cos(h) * STEP;
    }
    o.P0 = P0; o.P1 = P1;
    for (const I of o.isl) { const p = at(o, I.s); I.x = p.x + cos(p.h) * I.off; I.z = p.z + sin(p.h) * I.off; I.c = cos(p.h); I.q = sin(p.h); }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < n; i++) { x0 = min(x0, o.X[i]); x1 = max(x1, o.X[i]); z0 = min(z0, o.Z[i]); z1 = max(z1, o.Z[i]); }
    o.box = [x0, z0, x1, z1];
    features(o, r, bio);
    return o;
  }
  function at(o, s) {
    const f = clamp(s / STEP, 0, o.n - 1.001), i = floor(f), t = f - i;
    return { x: lerp(o.X[i], o.X[i + 1], t), z: lerp(o.Z[i], o.Z[i + 1], t), h: lerp(o.H[i], o.H[i + 1], t), w: lerp(o.W[i], o.W[i + 1], t) };
  }
  function features(o, r, bio) {
    const L = o.d.len, F = o.feat;
    const nearIsl = (s, m) => o.isl.some(I => abs(I.s - s) < I.rl + m);
    const put = (t, s, side, off, rad, extra) => {
      const p = at(o, s), k = side * (p.w + off);
      const f = { t, s, side, x: p.x + cos(p.h) * k, z: p.z + sin(p.h) * k, h: p.h, w: p.w, r: rad, v: r(), u: r(), ...extra };
      if (F.some(g => hypot(g.x - f.x, g.z - f.z) < (g.r + rad) * .9)) return null;
      F.push(f); return f;
    };
    const bridgeP = { meadow: .75, village: 1, wood: .55, autumn: .6, fen: .3, gorge: .4 }[bio] || 0;
    if (r() < bridgeP) {
      let s = L * lerp(.42, .7, r()); if (nearIsl(s, 60)) s = L * .8;
      if (!nearIsl(s, 50)) { const p = at(o, s); F.push({ t: 'bridge', s, side: 0, x: p.x, z: p.z, h: p.h, w: p.w, r: 9, v: r(), u: r() }); }
    }
    const jetty = (s, side) => { const f = put('jetty', s, side, 0, 9, {}); if (f && r() < .8) put('moored', s + 9, side, -6.5, 3, {}); return f; };
    if (bio === 'village') {
      for (const side of [-1, 1]) {
        put('church', L * lerp(.45, .6, r()) + side * 40, side, 62, 20, {});
        for (let s = 210; s < L - 190; s += 19 + r() * 17) { if (r() < .84) put('house', s, side, 15 + r() * 7, 10, {}); if (r() < .5) put('house', s + 8, side, 44 + r() * 16, 11, {}); }
        for (let s = 240; s < L - 200; s += 60 + r() * 60) jetty(s, side);
      }
    } else {
      const c = BIOMES[o.d.b].p[IX.build], nc = floor(c * 14 + r() * 1.6);
      for (let i = 0; i < nc; i++) { const s = lerp(230, L - 180, r()), sd = r() < .5 ? -1 : 1; if (put('house', s, sd, 16 + r() * 22, 11, {}) && r() < .6) jetty(s + 12, sd); }
      if (r() < .8 && bio !== 'gorge' && bio !== 'fen') { const s = lerp(.3, .7, r()) * L, sd = r() < .5 ? -1 : 1; put('boathouse', s, sd, 1.5, 9, {}); jetty(s + 22, sd); }
      if (bio === 'lake' || bio === 'loch') for (let i = 0; i < 3; i++) jetty(lerp(200, L - 200, r()), r() < .5 ? -1 : 1);
      if ((bio === 'fen' && r() < .9) || (bio === 'meadow' && r() < .6)) put('mill', lerp(.35, .65, r()) * L, r() < .5 ? -1 : 1, 26, 9, {});
      if (bio === 'meadow' && r() < .5) put('church', lerp(.35, .75, r()) * L, r() < .5 ? -1 : 1, 85, 20, {});
      if ((bio === 'loch' && r() < .9) || (bio === 'gorge' && r() < .6)) put('castle', lerp(.42, .6, r()) * L, r() < .5 ? -1 : 1, bio === 'loch' ? 20 : 26, 22, {});
    }
  }

  // ---- field queries ------------------------------------------------------
  let nodes = [];
  const cache = new Map();
  function setActive(descs) {
    nodes = descs.map(d => { let n = cache.get(d.id); if (!n) cache.set(d.id, (n = build(d))); return n; });
    if (cache.size > 60) for (const k of cache.keys()) { if (cache.size <= 40) break; if (!nodes.includes(cache.get(k))) cache.delete(k); }
    return nodes;
  }
  // The river pieces that matter for a box, grouped by segment
  function gather(x0, z0, x1, z1) {
    const res = [];
    for (const far of [900, 1e9]) {
      for (const n of nodes) {
        const gap = hypot(max(n.box[0] - x1, 0, x0 - n.box[2]), max(n.box[1] - z1, 0, z0 - n.box[3])); if (gap > far) continue;
        // full detail close by, coarse steps further off, so neighbouring tiles always agree
        const idx = [], sts = [];
        for (let i = 0; i < n.n - 1; i += 5) {
          const e = min(i + 5, n.n - 1), m = (i + e) >> 1, d = hypot(max(n.X[m] - x1, 0, x0 - n.X[m]), max(n.Z[m] - z1, 0, z0 - n.Z[m]));
          if (d < 210) for (let k = i; k < e; k++) { idx.push(k); sts.push(1); } else { idx.push(i); sts.push(e - i); }
        }
        res.push({ n, idx, sts });
      }
      if (res.length) break;
    }
    const roads = [], fts = [];
    for (const n of nodes) for (const f of n.feat) {
      if (f.t === 'bridge') { if (f.x > x0 - 260 && f.x < x1 + 260 && f.z > z0 - 260 && f.z < z1 + 260) roads.push(f); }
      else if (f.x > x0 - 30 && f.x < x1 + 30 && f.z > z0 - 30 && f.z < z1 + 30) fts.push(f);
    }
    res.roads = roads; res.fts = fts;
    return res;
  }
  const P = new Float64Array(NP), Q = { sd: 0, fx: 0, fz: 0, node: null, s: 0, d: 0, isl: 0 };
  function query(x, z, G) {
    let sd = 1e9, W = 0, best = 1e9; P.fill(0); Q.node = null; Q.isl = 0; let fx = 0, fz = 0;
    for (const g of G) {
      const { n, idx, sts } = g; let bs = 1e9, bi = 0, bt = 0, bd = 0, bw = 1, tw = 0, ts = 0;
      for (let k = 0; k < idx.length; k++) {
        const i = idx[k], st = sts[k], j = i + st, ax = n.X[i], az = n.Z[i], dx = n.X[j] - ax, dz = n.Z[j] - az;
        let t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = x - ax - dx * t, ez = z - az - dz * t, dd = sqrt(ex * ex + ez * ez), s = dd - (n.W[i] + (n.W[j] - n.W[i]) * t);
        let v = 1 / (max(s, 0) + 14); v *= v; v *= v * st; tw += v; ts += v * (n.T[i] + (n.T[j] - n.T[i]) * t);
        if (s < bs) { bs = s; bi = i; bt = t; bd = dd; bw = st; }
      }
      for (const I of n.isl) {
        const ex = x - I.x, ez = z - I.z, a = ex * I.q - ez * I.c, b = ex * I.c + ez * I.q, k = hypot(a / I.rl, b / I.rw);
        if (k < 3) { const v = (1 - k) * I.rw * (k > 1 ? 1.4 : 1); if (v > bs) { bs = v; Q.isl = 1; } }
      }
      const w = (1 - .999 * ss(550, 900, bs)) / Math.pow(max(bs, 0) + 14, 3), t = ts / tw, ww = w; W += ww;
      for (let q = 0; q < NP; q++) P[q] += ww * (n.P0[q] + (n.P1[q] - n.P0[q]) * t);
      const h = n.H[bi]; fx += ww * sin(h); fz -= ww * cos(h);
      if (bs < best) { best = bs; Q.node = n; Q.s = (bi + bt * bw) * STEP; Q.d = bd; }
      const kk = 14, m = clamp(.5 + .5 * (sd - bs) / kk, 0, 1);
      sd = sd > 1e8 ? bs : lerp(sd, bs, m) - kk * m * (1 - m);
    }
    if (W) { for (let q = 0; q < NP; q++) P[q] /= W; Q.fx = fx / W; Q.fz = fz / W; } else { P.set(BIOMES[0].p); sd = 900; }
    // ragged natural shoreline
    const near = 1 - ss(30, 90, abs(sd));
    if (near > 0) sd += near * (fbm(x * .021, z * .021, 2, 11) * 9 + fbm(x * .11, z * .11, 2, 14) * 2.6);
    Q.sd = sd;
    return sd;
  }
  function hills(x, z, rock) {
    const a = clamp(.5 + .95 * fbm(x * .0031, z * .0031, 4, 21), 0, 1.5);
    if (rock < .02) return a;
    return lerp(a, .32 + 1.05 * ridged(x * .0042, z * .0042, 5, 31), min(1, rock * .85));
  }
  // Height of the ground, after query()
  function height(x, z) {
    const sd = Q.sd;
    if (sd <= 0) { const t = -sd / 9; return -4.2 * (1 - exp(-t * sqrt(t + .12))) + .1 * fbm(x * .3, z * .3, 2, 3) * min(1, -sd); }
    const rock = P[3];
    let h = P[14] * (1 - exp(-sd / 2.6)) + (.45 + .55 * fbm(x * .035, z * .035, 3, 7)) * ss(0, 22, sd) * 1.3;
    const k = ss(6, P[2], sd);
    if (Q.isl && sd < 60) return h + sd * .06;
    let H = hills(x, z, rock) * max(P[1], 36 * ss(650, 1600, sd)) * (1 + (.9 + 1.9 * min(1, rock * 1.3)) * ss(420, 2300, sd)) * Math.pow(k, 1.25);
    if (rock > .05) { const c = ss(4, 40, sd) * rock; H += c * (ridged(x * .021, z * .021, 4, 41) * 13 - 3 + abs(noise(x * .09, z * .09, 47)) * 2.4); }
    // far ranges that belong to the world, not to any one river
    const far = ss(800, 2200, sd); Q.range = 0;
    if (far > 0) { const m = far * ss(-.22, .34, noise(x * .00034, z * .00034, 77)) * (.34 + .66 * min(1, rock * 1.5)); Q.range = m; if (m > .01) H += m * 640 * ridged(x * .0011, z * .0011, 5, 51); }
    return h + max(H, 0);
  }
  function roadMask(x, z, roads) {
    let m = 0;
    for (const f of roads) {
      const c = cos(f.h), q = sin(f.h), ex = x - f.x, ez = z - f.z, a = ex * c + ez * q, b = ex * q - ez * c;
      const wob = 5 * sin(a * .02 + f.v * 6) * ss(f.w + 20, f.w + 90, abs(a));
      if (abs(a) < 250) m = max(m, 1 - ss(2.2, 4.4, abs(b - wob)));
    }
    return m;
  }
  const F = [0, 0];
  function fieldAt(x, z) { // patchwork: returns [id, distance to hedge]
    const u = (x * .94 + z * .34 + 22 * noise(x * .004, z * .004, 61)) / 150, v = (z * .94 - x * .34 + 18 * noise(x * .005, z * .005, 62)) / 104;
    const iu = floor(u + (floor(v) & 1) * .43), iv = floor(v), fu = u + (iv & 1) * .43 - iu, fv = v - iv;
    F[0] = hash(iu, iv, 63); F[1] = min(min(fu, 1 - fu) * 150, min(fv, 1 - fv) * 104);
  }
  const forestAt = (x, z) => clamp((.5 + .95 * fbm(x * .0075, z * .0075, 3, 71) - (1 - P[4])) * 3.2 + (P[4] > .7 ? .35 : 0), 0, 1);

  // Colour and kind of ground at a point, after query()
  const C = { r: 1, g: 1, b: 1, dk: 1, rock: 0, dirt: 0, sand: 0, fo: 0 };
  function surface(x, z, sd, G) {
      const fo = sd > 1 ? forestAt(x, z) : 0, fl = P[7] * ss(24, 44, sd) * (1 - ss(.25, .6, fo)) * (1 - ss(.2, .5, P[3]));
      let r = P[10], g = P[11], b = P[12]; const v = 1 + .22 * fbm(x * .017, z * .017, 3, 81); r *= v * (1 + .1 * noise(x * .01, z * .01, 85)); g *= v; b *= v;
      let dirt = fo * .8, sand = 1 - ss(-.6, 1.3, sd + noise(x * .13, z * .13, 9) * .9), rock = max(P[3], min(1, (Q.range || 0) * 2));
      if (fl > .02) {
        fieldAt(x, z); const id = F[0] % 100; let q = [.95, 1.02, .7], dd = 0;
        if (id < 14) q = [1.75, 1.4, .62]; else if (id < 22) { q = [1.25, 1.0, .78]; dd = .85; } else if (id < 28) q = [2.0, 1.75, .3]; else if (id < 55) q = [.78, 1.0, .6]; else if (id < 75) q = [1.12, 1.08, .74];
        r = lerp(r, q[0], fl); g = lerp(g, q[1], fl); b = lerp(b, q[2], fl); dirt = lerp(dirt, dd, fl);
      }
      const rd = G.roads.length ? roadMask(x, z, G.roads) * ss(0, 3, sd) : 0; dirt = lerp(dirt, .95, rd); if (rd > 0) { r = lerp(r, 1.4, rd); g = lerp(g, 1.2, rd); b = lerp(b, 1.05, rd); }
      const dk = 1 - .5 * fo * (1 - rd);
      Object.assign(C, { r, g, b, dk, rock, dirt, sand, fo });
  }
  // The whole distance as one coarse ring, from the same land as the detailed tiles
  function distant(bx, bz, near) {
    const A = 180, R = 32, n = A * R, pos = new Float32Array(n * 3), tin = new Uint8Array(n * 4), mat = new Uint8Array(n * 4), G = gather(bx - 1500, bz - 1500, bx + 1500, bz + 1500);
    for (let r = 0; r < R; r++) { const rad = near * Math.pow(6200 / near, Math.pow(r / (R - 1), 1.25)); for (let a = 0; a < A; a++) {
      const k = r * A + a, t = (a + (r & 1) * .5) / A * 2 * PI, x = bx + cos(t) * rad, z = bz + sin(t) * rad, sd = query(x, z, G); let h = height(x, z); surface(x, z, sd, G); const { r: cr, g: cg, b: cb, rock, fo, sand } = C;
      const m = sd > 3 ? min(1, fo * 1.15) * (1 - .7 * rock) : 0, p = P[5], au = P[6]; pos[k * 3] = x - bx; pos[k * 3 + 1] = sd < 0 ? min(h, -.3) : h + 5 * m; pos[k * 3 + 2] = z - bz;
      tin[k * 4] = clamp(lerp(cr, lerp(lerp(.60, 1.35, au), .30, p), m) * 110, 0, 255); tin[k * 4 + 1] = clamp(lerp(cg, lerp(lerp(.58, .60, au), .36, p), m) * 110, 0, 255); tin[k * 4 + 2] = clamp(lerp(cb, lerp(.62, .55, p), m) * 110, 0, 255); mat[k * 4] = rock * 255; mat[k * 4 + 1] = C.dirt * (1 - m) * (fo > .3 ? 0 : 1) * 255; mat[k * 4 + 2] = sand * 255;
    } }
    return { far: 1, bx, bz, A, R, pos, tin, mat };
  }

  // ---- mesh building ------------------------------------------------------
  const CH = 128;
  function chunk(cx, cz, N, want) {
    const x0 = cx * CH, z0 = cz * CH, st = CH / N, M = N + 3, G = gather(x0 - 4, z0 - 4, x0 + CH + 4, z0 + CH + 4);
    const Hh = new Float32Array(M * M), V = N + 1, tot = V * V + 4 * V;
    const pos = new Float32Array(tot * 3), nrm = new Int8Array(tot * 4), tin = new Uint8Array(tot * 4), mat = new Uint8Array(tot * 4);
    const wat = new Float32Array(V * V * 4); let anyW = false, lo = 1e9, hi = -1e9;
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const x = x0 + (i - 1) * st, z = z0 + (j - 1) * st; query(x, z, G); const h = height(x, z); Hh[j * M + i] = h;
      if (i < 1 || j < 1 || i > V || j > V) continue;
      const k = (j - 1) * V + i - 1, sd = Q.sd;
      pos[k * 3] = (i - 1) * st; pos[k * 3 + 1] = h; pos[k * 3 + 2] = (j - 1) * st; lo = min(lo, h); hi = max(hi, h);
      const e = min(1, -sd / 14); const sp = sd < 0 ? .35 + .65 * e : .2;
      wat[k * 4] = -h; wat[k * 4 + 1] = Q.fx * sp; wat[k * 4 + 2] = Q.fz * sp; wat[k * 4 + 3] = sd; if (sd < 5) anyW = true;
      surface(x, z, sd, G); const { r, g, b, dk, rock, dirt, sand, fo } = C;
      tin[k * 4] = clamp(r * dk * 110, 0, 255); tin[k * 4 + 1] = clamp(g * dk * 110, 0, 255); tin[k * 4 + 2] = clamp(b * dk * 110, 0, 255); tin[k * 4 + 3] = P[6] * fo * 255;
      mat[k * 4] = rock * 255; mat[k * 4 + 1] = clamp(dirt, 0, 1) * 255; mat[k * 4 + 2] = sand * 255; mat[k * 4 + 3] = fo * 255;
    }
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const a = (j + 1) * M + i + 1, nx = Hh[a - 1] - Hh[a + 1], nz = Hh[a - M] - Hh[a + M], ny = 2 * st, l = 127 / sqrt(nx * nx + ny * ny + nz * nz), k = (j * V + i) * 4;
      nrm[k] = nx * l; nrm[k + 1] = ny * l; nrm[k + 2] = nz * l;
    }
    // where each point sits on the next coarser level, so a change of detail starts out invisible
    const mh = new Float32Array(tot), mn = new Int8Array(tot * 4), lev = N === 64 ? 127 : N === 32 ? 0 : -127;
    for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
      const k = j * V + i; let a = k, b = k; if (N > 16) { const oi = i & 1, oj = j & 1; if (oi && oj) { if ((((i - 1) >> 1) + ((j - 1) >> 1)) & 1) { a = k + V - 1; b = k - V + 1; } else { a = k - V - 1; b = k + V + 1; } } else if (oi) { a = k - 1; b = k + 1; } else if (oj) { a = k - V; b = k + V; } }
      mh[k] = (pos[a * 3 + 1] + pos[b * 3 + 1]) / 2; for (let q = 0; q < 3; q++) mn[k * 4 + q] = (nrm[a * 4 + q] + nrm[b * 4 + q]) >> 1; mn[k * 4 + 3] = lev;
    }
    let o = V * V; const skirt = 2 + st * .9; // hidden edges that close gaps between detail levels
    for (let e = 0; e < 4; e++) for (let i = 0; i < V; i++, o++) {
      const k = e === 0 ? i : e === 1 ? N * V + i : e === 2 ? i * V : i * V + N;
      pos[o * 3] = pos[k * 3]; pos[o * 3 + 1] = pos[k * 3 + 1] - skirt; pos[o * 3 + 2] = pos[k * 3 + 2];
      for (let q = 0; q < 4; q++) { nrm[o * 4 + q] = nrm[k * 4 + q]; tin[o * 4 + q] = tin[k * 4 + q]; mat[o * 4 + q] = mat[k * 4 + q]; mn[o * 4 + q] = mn[k * 4 + q]; } mh[o] = mh[k] - skirt;
    }
    let wix = null; if (anyW) { const q = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * V + i; if (Math.min(wat[k * 4 + 3], wat[k * 4 + 7], wat[(k + V) * 4 + 3], wat[(k + V) * 4 + 7]) > 7) continue; if ((i + j) & 1) q.push(k, k + V, k + 1, k + 1, k + V, k + V + 1); else q.push(k, k + V, k + V + 1, k, k + V + 1, k + 1); } wix = new Uint16Array(q); }
    const out = { wix, cx, cz, N, pos, nrm, tin, mat, mh, mn, wat: anyW ? wat : null, lo, hi };
    if (want) Object.assign(out, scatter(x0, z0, G, hash(cx, cz, 501)));
    return out;
  }
  // Tree kinds: 0,1 broadleaf  2 birch  3 willow  4,5 spruce  6 pine  7 bush
  function scatter(x0, z0, G, seed) {
    const r = rng(seed), T = [], R = [], S = 6.4, n = CH / S;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + (i + r()) * S, z = z0 + (j + r()) * S, a = r(), b = r(), c = r(), rot = r() * 6.283, sz = r(), hue = r();
      query(x, z, G); const sd = Q.sd; if (sd < .7) { if (sd > -5 && P[3] > .3 && a < .4 * P[3]) rock(x, z, r, R, .6); continue; }
      if (G.fts.some(f => hypot(f.x - x, f.z - z) < f.r)) continue;
      if (G.roads.length && (roadMask(x, z, G.roads) > 0 || G.roads.some(f => hypot(f.x - x, f.z - z) < f.w + 13 && abs((x - f.x) * sin(f.h) - (z - f.z) * cos(f.h)) < 8))) continue;
      let fo = forestAt(x, z), k = -1; const bank = 1 - ss(3, 15, sd), pi = P[5], au = P[6]; if (Q.isl) fo = max(fo, .55);
      const h = height(x, z);
      if (P[3] > .2) { const e = 2.5; query(x + e, z, G); const hx = height(x + e, z); query(x, z + e, G); const hz = height(x, z + e); query(x, z, G);
        const sl = hypot(hx - h, hz - h) / e; if (sl > 1.15) { if (a < .12) rock(x, z, r, R, 1); continue; } fo *= 1 - ss(.75, 1.15, sl); if (h > 150) fo *= 1 - ss(150, 210, h); }
      let p = fo * .8;
      const fl = P[7] * ss(24, 44, sd) * (1 - ss(.25, .6, fo));
      if (fl > .3) { fieldAt(x, z); if (F[1] < 3.6) { if (a < .85) k = c < .2 ? 0 : 7; } else p *= .25; if (k < 0) p = max(p * .3, .004); }
      if (k < 0 && bank > .1 && b < bank * (.1 + .3 * P[13])) k = c < P[13] ? 3 : c < .8 ? 7 : 2;
      if (k < 0 && a < p) k = b < pi ? (c < .3 && P[3] < .5 ? 6 : c < .66 ? 4 : 5) : c < .4 ? 0 : c < .74 ? 1 : c < .87 ? 2 : 7;
      if (k < 0 && a < p + .035 * (1 - bank) * P[4]) k = 7;
      if (k < 0) { if (a > .985 - .1 * P[3]) rock(x, z, r, R, .7); continue; }
      let s = .72 + .55 * sz; if (sd < 4 && k < 3) s *= .8; if (fl > .3 && k === 7) s *= .8;
      let tr = .88 + .26 * hue, tg = .92 + .16 * b, tb = .85 + .3 * hue;
      if (k !== 4 && k !== 5 && k !== 6 && c * .97 < au) { // autumn colours
        const q = hue; if (q < .3) { tr = 3.1; tg = 1.3; tb = .5; } else if (q < .62) { tr = 2.9; tg = .85; tb = .5; } else if (q < .84) { tr = 2.3; tg = 1.35; tb = .55; } else { tr = 1.5; tg = 1.15; tb = .7; }
        const m = .75 + .45 * sz; tr *= m; tg *= m; tb *= m;
      }
      T.push(x - x0, h - .15, z - z0, s, rot, k, tr, tg, tb);
    }
    // shuffle so that a distant chunk can draw just the first part of its list
    const m = T.length / 9, A = new Float32Array(T.length), order = [...Array(m).keys()];
    for (let i = m - 1; i > 0; i--) { const j = floor(r() * (i + 1)); const t = order[i]; order[i] = order[j]; order[j] = t; }
    order.forEach((q, i) => { for (let e = 0; e < 9; e++) A[i * 9 + e] = T[q * 9 + e]; });
    const RA = new Float32Array(R); for (let i = 0; i < RA.length; i += 9) { RA[i] -= x0; RA[i + 2] -= z0; }
    return { trees: A, rocks: RA };
  }
  function rock(x, z, r, R, k) {
    const h = height(x, z), s = (.4 + r() * r() * 2.2) * k, g = .8 + r() * .35;
    R.push(x, max(h, -1.4) - s * .15, z, s, r() * 6.283, .6 + r() * .5, g, g, g);
  }
  // Grass, flowers and reeds for one small cell near the boat
  const DC = 32;
  function detail(cx, cz) {
    const x0 = cx * DC, z0 = cz * DC, G = gather(x0, z0, x0 + DC, z0 + DC), r = rng(hash(cx, cz, 907)), A = [];
    query(x0 + 16, z0 + 16, G); if (Q.sd < -40 || Q.sd > 110) return { cx, cz, grass: new Float32Array(0) };
    const S = .74, n = floor(DC / S);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = x0 + (i + r()) * S, z = z0 + (j + r()) * S, a = r(), sz = r(), rot = r() * 6.283, b = r();
      const sd = query(x, z, G); if (sd < -2.6 || sd > 75) continue;
      const rd = P[8], patch = .5 + noise(x * .035, z * .035, 91) * 1.1; const h = height(x, z);
      const v = 1 + .22 * fbm(x * .017, z * .017, 3, 81);
      if (sd < 1.6 && h > -.85) {
        const lim = -.4 - rd * .9;
        if (sd > lim && patch * rd > .33 + .25 * a) { for (let q = 0; q < 2; q++) { const xx = x + (r() - .5) * .8, zz = z + (r() - .5) * .8; A.push(xx - x0, h - .05, zz - z0, (.62 + .6 * r()) * min(1, .45 + (patch * rd - .33) * 2.2), rot + q, 2, .78 + .3 * sz, .98 + .14 * a, .74); } continue; }
        if (h < .03) continue;
      }
      if (sd < .5 || (G.roads.length && roadMask(x, z, G.roads) > .2) || G.fts.some(f => f.t !== 'jetty' && hypot(f.x - x, f.z - z) < f.r * .55)) continue;
      const fo = forestAt(x, z); if (fo > .5 && a < fo * .75) continue; if (P[3] > .5 && a < .45) continue;
      const tall = patch > .62 && sd < 24, fl = b < .05 * (1 - fo) * (1 - P[3]);
      const dk = 1 - .4 * fo;
      A.push(x - x0, h - .04, z - z0, (tall ? .75 + .45 * sz : .42 + .3 * sz), rot, fl ? 3 : tall ? 1 : 0, P[10] * v * dk, P[11] * v * dk, P[12] * v * dk);
    }
    const m = A.length / 9, o = new Float32Array(A.length), ord = [...Array(m).keys()];
    for (let i = m - 1; i > 0; i--) { const j = floor(r() * (i + 1)); const t = ord[i]; ord[i] = ord[j]; ord[j] = t; }
    ord.forEach((q, i) => { for (let e = 0; e < 9; e++) o[i * 9 + e] = A[q * 9 + e]; });
    return { cx, cz, grass: o };
  }
  const sample = (x, z) => { const G = gather(x - 1, z - 1, x + 1, z + 1); query(x, z, G); return { sd: Q.sd, h: height(x, z), fx: Q.fx, fz: Q.fz, node: Q.node, s: Q.s, P: Array.from(P) }; };
  
  return { BIOMES, IX, STEP, CH, DC, rootDesc, childDescs, build, at, setActive, chunk, detail, distant, sample, placeName, noise, fbm, rng, hash, ss, lerp, clamp };
}
