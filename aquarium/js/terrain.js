/* terrain.js — turns an ecosystem record into ground, solid shapes, shelters and planting spots (no rendering) */
'use strict';
(function (A) {
  const { clamp, lerp, smooth, rng, fbm2, noise2, TAU, V } = A;
  const geoCache = new Map();
  /* one geometry per (type, seed) — carries an attribute-free triangle list we can also sample */
  A.propGeo = (type, seed) => {
    const k = type + '|' + (seed % 97); let g = geoCache.get(k); if (g) return g;
    g = A.PROPS[type].geo(seed % 97); g.computeBoundingBox(); geoCache.set(k, g); return g;
  };
  A.tank = id => A.TANKS.find(t => t.id === id) || A.TANKS[1];

  A.Terrain = class {
    constructor(eco) {
      this.eco = eco; const T = this.T = A.tank(eco.tank), [W, H, D] = T.dim, E = this.E = A.ENV[eco.env];
      this.W = W; this.H = H; this.D = D; this.hx = W / 2; this.hz = D / 2; this.level = H * .945; this.sd = eco.seed % 997;
      this.nx = Math.round(W * 4); this.nz = Math.round(D * 4); this.cx = W / this.nx; this.cz = D / this.nz;
      this.gh = new Float32Array((this.nx + 1) * (this.nz + 1)); this.th = new Float32Array(this.gh.length);
      this.co = clamp(H / 26, .42, 1); this.ox = Math.ceil(W / this.co) + 1; this.oy = Math.ceil(H / this.co) + 1; this.oz = Math.ceil(D / this.co) + 1; this.occ = new Float32Array(this.ox * this.oy * this.oz);
      this.rebuild();
    }
    /* raw sand surface, before props */
    sand(x, z) {
      const H = this.H, s = this.sd, b = clamp((this.hz - z) / this.D); let y = H * (.052 + .075 * b * b) + (fbm2(x * .13 + s, z * .15 + s * .7, 3) - .5) * H * .1 * (.45 + b);
      for (const m of this.mounds) { const d = Math.hypot(x - m[0], (z - m[1]) * 1.15) / m[2]; if (d < 1) y += m[3] * (1 - d * d) * (1 - d * d); }
      return Math.max(H * .03, y);
    }
    matrixOf(p, out = new THREE.Matrix4()) {
      const e = A.PROPS[p.type], s = p.s; this._q = this._q || new THREE.Quaternion(); this._v = this._v || V(0, 1, 0);
      const y = p.y !== undefined ? p.y : this.ground(p.x, p.z) - (e.wall ? this.H * .06 : e.tall ? .02 * s : e.mat === 'rock' || e.mat === 'reef' ? .07 * s : .02 * s);
      return out.compose(V(p.x, y + (p.lift || 0), p.z), this._q.setFromAxisAngle(this._v.set(0, 1, 0), p.r), V(e.tall ? s * .5 : s, s, e.wall ? this.D / 1.002 : e.tall ? s * .5 : s));
    }
    rebuild() {
      const { nx, nz, eco, H } = this; this.mounds = [];
      for (const p of eco.props) { const e = A.PROPS[p.type]; if (e && (e.mat === 'rock' || e.mat === 'reef' || e.tall)) this.mounds.push([p.x, p.z, Math.min(p.s, H * .7) * (e.tall ? .6 : 1.5), Math.min(H * .06, p.s * .09)]); }
      for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k++) this.gh[k] = this.sand(-this.hx + i * this.cx, -this.hz + j * this.cz);
      this.th.set(this.gh); this.occ.fill(0); this.hides = []; this.air = []; this.smoke = []; this.spots = []; this.walls = []; this.area = 0;
      const m = new THREE.Matrix4(), a = V(0, 0, 0), b = V(0, 0, 0), c = V(0, 0, 0), n = V(0, 0, 0), q = V(0, 0, 0);
      for (const p of eco.props) {
        const e = A.PROPS[p.type]; if (!e) continue; this.matrixOf(p, m); const g = A.propGeo(p.type, p.seed), P = g.attributes.position, I = g.index, nT = (I ? I.count : P.count) / 3, solid = !e.open && !e.wall;
        if (e.wall) { this.walls.push({ x: p.x, z: p.z, r: p.r, id: p.id }); continue; }
        const at = i => I ? I.getX(i) : i, rockish = e.mat === 'rock' || e.mat === 'reef' || p.type === 'column' || p.type === 'arch' || p.type === 'fallen' || p.type === 'wreck' || p.type === 'wood' || p.type === 'root';
        for (let t = 0; t < nT; t++) {
          a.fromBufferAttribute(P, at(t * 3)).applyMatrix4(m); b.fromBufferAttribute(P, at(t * 3 + 1)).applyMatrix4(m); c.fromBufferAttribute(P, at(t * 3 + 2)).applyMatrix4(m);
          const L = Math.max(a.distanceTo(b), b.distanceTo(c), a.distanceTo(c)), k = Math.min(9, Math.ceil(L / .2));
          for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { const U = u / k, W = v / k; q.set(a.x + (b.x - a.x) * U + (c.x - a.x) * W, a.y + (b.y - a.y) * U + (c.y - a.y) * W, a.z + (b.z - a.z) * U + (c.z - a.z) * W); this._mark(q, solid); }
          if (rockish) { n.copy(b).sub(a).cross(q.copy(c).sub(a)); const ar = n.length(); if (ar < 1e-6) continue; n.divideScalar(ar); const cy = (a.y + b.y + c.y) / 3, x = (a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3; if (n.y > .12 && cy > this.ground(x, z) + .12 && Math.abs(x) < this.hx - .3 && Math.abs(z) < this.hz - .3) { this.area += ar; this.spots.push([x, cy, z, n.x, n.y, n.z, this.area, p.id]); } }
        }
        const put = (h, l) => { q.set(h[0], h[1], h[2]).applyMatrix4(m); l.push({ x: clamp(q.x, .5 - this.hx, this.hx - .5), y: q.y, z: clamp(q.z, .5 - this.hz, this.hz - .5), id: p.id, s: p.s, n: h[3] || 1 }); };
        if (e.hide) put(e.hide, this.hides); else if (solid && p.s > H * .1) { put([.62, .12, -.35], this.hides); put([-.6, .12, -.3], this.hides); } else if (p.type === 'wood' || p.type === 'root') { put([0, .16, -.12], this.hides); }
        if (e.air) put([...e.air, e.airN || 1], this.air); if (e.smoke) put(e.smoke, this.smoke);
      }
      // close pin-holes in the walkable surface, then solidify everything underneath it
      const w = nx + 1, t0 = this.th.slice(); for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) { const k = j * w + i, r = (t0[k - 1] + t0[k + 1] + t0[k - w] + t0[k + w]) / 4; this.th[k] = Math.max(t0[k], r * .96); }
      const { ox, oy, oz, co } = this, o = this.occ;
      for (let z = 0; z < oz; z++) for (let x = 0; x < ox; x++) { const h = this.top(-this.hx + x * co, -this.hz + z * co); for (let y = 0; y < oy; y++) if (y * co < h) o[(z * oy + y) * ox + x] = 1; }
      const s = o.slice(), S = (x, y, z) => s[(clamp(z, 0, oz - 1) * oy + clamp(y, 0, oy - 1)) * ox + clamp(x, 0, ox - 1)];
      for (let z = 0; z < oz; z++) for (let y = 0; y < oy; y++) for (let x = 0; x < ox; x++) { const i = (z * oy + y) * ox + x; o[i] = Math.max(s[i], (S(x - 1, y, z) + S(x + 1, y, z) + S(x, y - 1, z) + S(x, y + 1, z) + S(x, y, z - 1) + S(x, y, z + 1)) * .16 + s[i] * .4); }
      this.rev = (this.rev || 0) + 1;
    }
    _mark(q, solid) {
      const i = Math.round((q.x + this.hx) / this.co), j = Math.round(q.y / this.co), k = Math.round((q.z + this.hz) / this.co);
      if (i >= 0 && j >= 0 && k >= 0 && i < this.ox && j < this.oy && k < this.oz) this.occ[(k * this.oy + j) * this.ox + i] = 1;
      if (solid) { const x = Math.round((q.x + this.hx) / this.cx), z = Math.round((q.z + this.hz) / this.cz); if (x >= 0 && z >= 0 && x <= this.nx && z <= this.nz) { const h = z * (this.nx + 1) + x; if (q.y > this.th[h]) this.th[h] = q.y; } }
    }
    _hs(f, x, z) { const u = clamp((x + this.hx) / this.cx, 0, this.nx - .001), v = clamp((z + this.hz) / this.cz, 0, this.nz - .001), i = u | 0, j = v | 0, a = u - i, b = v - j, w = this.nx + 1, k = j * w + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + w] * (1 - a) + f[k + w + 1] * a) * b; }
    ground(x, z) { return this._hs(this.gh, x, z); }
    top(x, z) { return this._hs(this.th, x, z); }
    dens(x, y, z) {
      const { ox, oy, oz, co, occ: o } = this, u = clamp((x + this.hx) / co, 0, ox - 1.001), v = clamp(y / co, 0, oy - 1.001), w = clamp((z + this.hz) / co, 0, oz - 1.001), i = u | 0, j = v | 0, k = w | 0, a = u - i, b = v - j, c = w - k, sx = ox * oy, q = (k * oy + j) * ox + i;
      const e = (p) => (o[p] * (1 - a) + o[p + 1] * a) * (1 - b) + (o[p + ox] * (1 - a) + o[p + ox + 1] * a) * b; return e(q) * (1 - c) + e(q + sx) * c;
    }
    push(x, y, z, out) { const d = this.co * .8; out.x = this.dens(x - d, y, z) - this.dens(x + d, y, z); out.y = this.dens(x, y - d, z) - this.dens(x, y + d, z); out.z = this.dens(x, y, z - d) - this.dens(x, y, z + d); return out; }
    spot(R) { const s = this.spots; if (!s.length) return null; const v = R() * this.area; let a = 0, b = s.length - 1; while (a < b) { const m = (a + b) >> 1; if (s[m][6] < v) a = m + 1; else b = m; } return s[a]; }
  };

  const CLUMP = { carpet: .001, moss: .5, zoa: .5, torch: .5,  rotala: 1, cabomba: 1, vallis: 1, kelp: 1, seagrass: 1, caulerpa: 1, redalgae: 1, tubeworm: 1 };
  const FOOT = { vallis: .13, carpet: .36, sword: .42, rotala: .17, cabomba: .16, fern: .45, moss: .6, lotus: .42, kelp: .13, seagrass: .24, caulerpa: .32, redalgae: .42, staghorn: .5, table: .72, brain: .72, gorgon: .45, sponge: .4, toadstool: .66, zoa: .85, bubble: .62, monti: .75, torch: .62, tubeworm: .3, bamboo: .25, glass: .2 };
  /* choose a home for one piece of flora; returns a flora record or null */
  A.plantOne = (ter, type, R, o = {}) => {
    const F = A.FLORA[type], { hx, hz, H } = ter; let best = null;
    for (let k = 0; k < 60; k++) {
      let x, y, z, n = [0, 0], up = 0; const rock = !F.litter && (F.coral && type !== 'tubeworm' ? ter.spots.length && R() < .9 : F.onRock ? ter.spots.length && R() < .85 : false);
      if (o.x !== undefined) { const a = R() * TAU, r = o.r * (.4 + R() * .6); x = o.x + Math.cos(a) * r; z = o.z + Math.sin(a) * r; if (Math.abs(x) > hx - .35 || Math.abs(z) > hz - .35) continue; y = ter.top(x, z); if (Math.abs(y - o.y) > r * 1.3 + .3) continue; if (!F.coral && !F.onRock && y > ter.ground(x, z) + .08) continue; const e = .3; n = [(ter.top(x - e, z) - ter.top(x + e, z)) / e / 2, (ter.top(x, z - e) - ter.top(x, z + e)) / e / 2]; }
      else if (rock) { const s = ter.spot(R); x = s[0]; y = s[1] - .03; z = s[2]; n = [s[3], s[5]]; up = 1; if (y > H * .74 || Math.abs(z) > hz - F.h * H * .5 || Math.abs(x) > hx - F.h * H * .4) continue; }
      else {
        x = (R() * 2 - 1) * (hx - .5); const tall = F.h > .45; const kin = CLUMP[type] && !rock && type !== 'carpet' && R() < .72 ? ter.eco.flora.filter(f => f.t === type) : 0; if (kin && kin.length) { const f = kin[(R() * kin.length) | 0], a = R() * TAU; const q = f.s * (.28 + R() * .7); x = clamp(f.x + Math.cos(a) * q, .4 - hx, hx - .4); z = clamp(f.z + Math.sin(a) * q, .4 - hz, hz * .4); } else z = type === 'carpet' || type === 'leaf' ? lerp(hz - .3, -hz * .55, Math.pow(R(), .8)) : tall ? lerp(-hz + .5, hz * .15, Math.pow(R(), 1.5)) : lerp(-hz + .6, hz - .8, R());
        y = ter.ground(x, z); if (!F.litter && ter.top(x, z) > y + .14) continue; if (tall && ter.dens(x, y + H * .22, z) > .7) continue; y -= .03;
      }
      const s = F.h * H * (.72 + R() * .56) * (F.coral && y > H * .5 ? .62 : 1), rad = (FOOT[type] || .4) * s; let ok = F.litter || type === 'carpet' || (Math.abs(z) + rad * 1.15 < hz && Math.abs(x) + rad < hx);
      if (type !== 'leaf') for (const f of ter.eco.flora) { if (f.t === 'leaf' || ((f.t === 'carpet') !== (type === 'carpet'))) continue; const need = (rad + (FOOT[f.t] || .4) * f.s) * (F.coral ? .86 : .8), dx = f.x - x, dy = f.y - y, dz = f.z - z; if (dx * dx + dy * dy + dz * dz < need * need) { ok = false; break; } }
      if (!ok) { continue; }
      best = { t: type, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), s: +s.toFixed(3), r: +(R() * TAU).toFixed(2), n: n.map(v => +clamp(v, -1, 1).toFixed(2)), g: o.g !== undefined ? o.g : 1, h: F.hues ? (R() * F.hues.length) | 0 : 0, hp: 1, v: (R() * 3) | 0 }; break;
    }
    return best;
  };
  /* fill a brand-new tank with its environment's hardscape and plants */
  A.furnish = (eco, o = {}) => {
    const E = A.ENV[eco.env], [W, H, D] = A.tank(eco.tank).dim, R = rng(eco.seed), hd = o.hard === undefined ? 1 : o.hard, fd = o.flora === undefined ? 1 : o.flora, asp = clamp(W / H / 1.95, .8, 1.3); let id = 1;
    eco.props = []; const add = (type, x, z, s, r, seed) => eco.props.push({ id: id++, type, x: +clamp(x, .4 - W / 2, W / 2 - .4).toFixed(2), z: +clamp(z, .5 - D / 2, D / 2 - .5).toFixed(2), s: +s.toFixed(2), r: +r.toFixed(2), seed });
    E.props.filter((p, i) => i < Math.ceil(E.props.length * Math.min(1, hd))).forEach(p => {
      const e = A.PROPS[p[0]], rock = e.mat === 'rock' || e.mat === 'reef', piles = rock && !['stalag', 'vent', 'river', 'slate'].includes(p[0]), s = p[3] * H * (piles ? .76 * asp : 1) * (hd > 1 ? 1 + (hd - 1) * .2 : 1), x = p[1] * W / 2 * .95 + (R() - .5) * .4, z = -p[2] * D / 2 * .84;
      const mz = rock ? .62 : e.tall ? .3 : .3, zz = clamp(z, -D / 2 + s * mz * .7, D / 2 - s * mz - .2); add(p[0], x, zz, s, p[4] + (R() - .5) * .5, p[5]);
      if (piles && s > H * .2) for (let i = 0, n = 2 + (R() * 3 * hd | 0); i < n; i++) { const a = R() * TAU, q = s * (.13 + R() * .2), d = s * (.72 + R() * .5); add(p[0], x + Math.cos(a) * d, z + Math.abs(Math.sin(a)) * d * .8 - s * .1, q, R() * TAU, 30 + (R() * 60 | 0)); }
    });
    eco.flora = []; const ter = new A.Terrain(eco), k = clamp(W * D / (27 * 12), .5, 2.6) * fd;
    const big = t => A.FLORA[t].litter ? 9 : t === 'carpet' ? 5 : A.FLORA[t].spread ? 3 : 1 - A.FLORA[t].h; for (const [t, n] of E.flora.slice().sort((a, b) => big(a[0]) - big(b[0]))) for (let i = 0; i < Math.round(n * k); i++) { const f = A.plantOne(ter, t, R, { g: +(lerp(.45, .85, R())).toFixed(2) }); if (f) eco.flora.push(f); }
    eco.pid = id; return ter;
  };
})(window.AQ);
