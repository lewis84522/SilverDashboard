/* lib.js — math helpers, noise, procedural painter (canvas) and geometry builder */
'use strict';
window.AQ = window.AQ || {};
(function (A) {
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rng = seed => { let s = (seed >>> 0) || 1; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const noise2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
  };
  const fbm2 = (x, y, o = 4) => { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s / n; };
  const noise3 = (x, y, z) => { const zi = Math.floor(z), f = z - zi, w = f * f * (3 - 2 * f); return lerp(noise2(x + zi * 37.17, y + zi * 17.31), noise2(x + (zi + 1) * 37.17, y + (zi + 1) * 17.31), w); };
  const fbm3 = (x, y, z, o = 4) => { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); n += a; x = x * 2.02 + 3.1; y = y * 2.02 + 7.7; z = z * 2.02 + 1.9; a *= .5; } return s / n; };
  /* smooth curve through control points [[t, v0, v1…]…] */
  const curve = pts => t => {
    let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
    const p1 = pts[i], p2 = pts[i + 1], p0 = pts[Math.max(0, i - 1)], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const h = p2[0] - p1[0], f = clamp((t - p1[0]) / h), f2 = f * f, f3 = f2 * f, out = [];
    for (let k = 1; k < p1.length; k++) {
      const m1 = i === 0 ? (p2[k] - p1[k]) / h : (p2[k] - p0[k]) / (p2[0] - p0[0]);
      const m2 = i === pts.length - 2 ? (p2[k] - p1[k]) / h : (p3[k] - p1[k]) / (p3[0] - p1[0]);
      out.push((2 * f3 - 3 * f2 + 1) * p1[k] + (f3 - 2 * f2 + f) * h * m1 + (3 * f2 - 2 * f3) * p2[k] + (f3 - f2) * h * m2);
    }
    return out;
  };

  /* ───────── Paint: tiny DSL for skins. x: 0 nose → 1 tail, y: 0 back → 1 belly ───────── */
  class Paint {
    constructor(w = 512, h = 256, bg) {
      this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h; this.W = w; this.H = h;
      this.g = this.c.getContext('2d', { willReadFrequently: true });
      if (bg) { this.g.fillStyle = bg; this.g.fillRect(0, 0, w, h); }
    }
    get e() { return this._e || (this._e = new Paint(this.W >> 1, this.H >> 1, '#000')); } // emissive layer
    soft(px) { this.g.filter = 'none'; this.g.shadowBlur = 0; this._s = px || 0; return this; }
    fill(col) { this.g.fillStyle = col; this.g.fillRect(0, 0, this.W, this.H); return this; }
    grad(...st) { const g = this.g.createLinearGradient(0, 0, 0, this.H); st.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (st.length - 1), s)); return this.fill(g); }
    gradX(...st) { const g = this.g.createLinearGradient(0, 0, this.W, 0); st.forEach(s => g.addColorStop(s[0], s[1])); return this.fill(g); }
    /* vertical band centred at x, width w (fractions) */
    band(x, w, col, o = {}) {
      const { top = 0, bot = 1, curve: cv = 0, taper = 0, lean = 0, edge, wob = 0 } = o, g = this.g, n = 24, L = [], R = [];
      for (let i = 0; i <= n; i++) {
        const v = lerp(top, bot, i / n), k = (v - .5) * 2, cx = x + cv * (k * k - .5) + lean * k, hw = w * .5 * (1 - taper * Math.pow(Math.abs((i / n) * 2 - 1), 1.6)) * (1 + wob * (noise2(v * 9 + x * 40, x * 99) - .5) * 2);
        L.push([(cx - hw) * this.W, v * this.H]); R.push([(cx + hw) * this.W, v * this.H]);
      }
      g.beginPath(); L.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); R.reverse().forEach(p => g.lineTo(...p)); g.closePath();
      g.fillStyle = col; g.fill(); if (edge) { g.strokeStyle = edge[0]; g.lineWidth = edge[1] * this.W; g.stroke(); } return this;
    }
    /* stripe following points [[x,y,thickness]…] */
    stripe(pts, col) {
      const g = this.g, c = curve(pts), a = pts[0][0], b = pts[pts.length - 1][0], n = 48, up = [], dn = [];
      for (let i = 0; i <= n; i++) { const x = lerp(a, b, i / n), [y, th] = c(x); up.push([x * this.W, (y - th / 2) * this.H]); dn.push([x * this.W, (y + th / 2) * this.H]); }
      g.beginPath(); up.concat(dn.reverse()).forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fillStyle = col; g.fill(); return this;
    }
    spots(n, r, col, o = {}) {
      const { x = [0, 1], y = [0, 1], seed = 7, ry = 1.9, ring, gap = 0 } = o, R = rng(seed), g = this.g, done = [];
      for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) {
        const px = lerp(x[0], x[1], R()), py = lerp(y[0], y[1], R()), rr = lerp(r[0], r[1], R());
        if (gap && done.some(d => Math.hypot(d[0] - px, (d[1] - py) / ry) < (d[2] + rr) * gap)) continue;
        done.push([px, py, rr]); i++;
        g.beginPath(); g.ellipse(px * this.W, py * this.H, rr * this.W, rr * this.W * ry * this.H / this.W * 1.05, 0, 0, TAU);
        g.fillStyle = Array.isArray(col) ? col[(R() * col.length) | 0] : col; g.fill(); if (ring) { g.strokeStyle = ring[0]; g.lineWidth = ring[1] * this.W; g.stroke(); }
      } return this;
    }
    blob(x, y, rx, ry, col, softness = 1) {
      const g = this.g; g.save(); g.translate(x * this.W, y * this.H); g.scale(rx * this.W, ry * this.H);
      if (softness) { const r = g.createRadialGradient(0, 0, 1 - softness, 0, 0, 1); r.addColorStop(0, col); r.addColorStop(1, Paint.clear(col)); g.fillStyle = r; } else g.fillStyle = col;
      g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); return this;
    }
    static clear(col) { const g = Paint._g || (Paint._g = document.createElement('canvas').getContext('2d')); g.fillStyle = col; const s = g.fillStyle; if (s[0] === '#') { const n = parseInt(s.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},0)`; } return s.replace(/[\d.]+\)$/, '0)'); }
    poly(pts, col) { const g = this.g; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0] * this.W, p[1] * this.H) : g.moveTo(p[0] * this.W, p[1] * this.H)); g.closePath(); g.fillStyle = col; g.fill(); return this; }
    curveLine(pts, col, w) { const g = this.g; g.beginPath(); g.moveTo(pts[0][0] * this.W, pts[0][1] * this.H); for (let i = 1; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; g.quadraticCurveTo(a[0] * this.W, a[1] * this.H, (a[0] + b[0]) / 2 * this.W, (a[1] + b[1]) / 2 * this.H); } const l = pts[pts.length - 1]; g.lineTo(l[0] * this.W, l[1] * this.H); g.strokeStyle = col; g.lineWidth = w * this.W; g.lineCap = 'round'; g.stroke(); return this; }
    px(fn) { const d = this.g.getImageData(0, 0, this.W, this.H), a = d.data; for (let y = 0, i = 0; y < this.H; y++) for (let x = 0; x < this.W; x++, i += 4) fn(x / this.W, y / this.H, a, i); this.g.putImageData(d, 0, 0); return this; }
    _mix(col, alphaFn) { const k = Paint.rgb(col); return this.px((x, y, a, i) => { const m = clamp(alphaFn(x, y)); if (m > 0) { a[i] = lerp(a[i], k[0], m); a[i + 1] = lerp(a[i + 1], k[1], m); a[i + 2] = lerp(a[i + 2], k[2], m); a[i + 3] = Math.max(a[i + 3], m * 255); } }); }
    static rgb(col) { const g = Paint._g || (Paint._g = document.createElement('canvas').getContext('2d')); g.fillStyle = '#000'; g.fillStyle = col; const s = g.fillStyle; if (s[0] === '#') { const n = parseInt(s.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; } return s.match(/[\d.]+/g).slice(0, 3).map(Number); }
    /* noise patches (camouflage, koi) */
    mottle(col, sc, thr, o = {}) { const { a = 1, sx = 1, seed = 0, sharp = 14, x: xr = [0, 1], y: yr = [0, 1] } = o; return this._mix(col, (x, y) => x < xr[0] || x > xr[1] || y < yr[0] || y > yr[1] ? 0 : a * clamp((fbm2(x * sc * 2 * sx + seed, y * sc + seed * 1.7, 4) - thr) * sharp)); }
    /* labyrinth lines */
    maze(col, sc, o = {}) { const { a = 1, w = .16, seed = 3, x: xr = [0, 1], y: yr = [0, 1], sx = 1, warp = 1 } = o; return this._mix(col, (x, y) => { if (x < xr[0] || x > xr[1] || y < yr[0] || y > yr[1]) return 0; const n = fbm2(x * sc * 2 * sx + seed, y * sc + seed, 3) * 5.5 * warp, f = Math.abs((n * 2) % 1 - .5) * 2; return a * smooth(1 - w * 3, 1 - w, f); }); }
    /* overlapping scale edges */
    scales(nx, ny, col, a = .35, o = {}) { const { x: xr = [.2, 1], y: yr = [0, 1], shine } = o, c2 = shine && Paint.rgb(shine), k = Paint.rgb(col); return this.px((x, y, d, i) => { if (x < xr[0] || x > xr[1] || y < yr[0] || y > yr[1]) return; const fade = clamp((x - xr[0]) * 14) * clamp((1.02 - y) * 6); let v = y * ny, u = x * nx + (Math.floor(v) & 1) * .5; const fu = u % 1, fv = v % 1 - .5, r = Math.hypot(fu * 1.02, fv * 1.15), e = smooth(.62, .95, r) * a * fade; for (let c = 0; c < 3; c++) { d[i + c] = lerp(d[i + c], k[c], e); if (c2) d[i + c] = lerp(d[i + c], c2[c], (1 - smooth(.1, .6, r)) * a * .8 * fade); } }); }
    speck(a = 18, seed = 1) { return this.px((x, y, d, i) => { const n = (hash2(x * 4096 | 0, (y * 4096 | 0) + seed) - .5) * a + (noise2(x * 60, y * 30) - .5) * a; d[i] += n; d[i + 1] += n; d[i + 2] += n; }); }
    gill(x = .2, a = .35) { this.curveLine([[x - .035, .22], [x + .01, .42], [x + .012, .62], [x - .03, .86]], `rgba(0,0,0,${a})`, .006); this.curveLine([[x - .04, .24], [x + .004, .42], [x + .006, .62], [x - .036, .86]], `rgba(255,255,255,${a * .35})`, .004); return this; }
  }

  /* ───────── Geo: accumulates an animated creature mesh ─────────
     per-vertex aA = (kind, u, side, w), aP = pivot, aG = glow                       */
  const _col = {}; const col = c => { if (Array.isArray(c)) return c; if (_col[c]) return _col[c]; const k = new THREE.Color(c); return _col[c] = [k.r, k.g, k.b]; };
  const mixc = (a, b, t) => { a = col(a); b = col(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
  const val = (f, ...a) => typeof f === 'function' ? f(...a) : f;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  class Geo {
    constructor() { this.p = []; this.uv = []; this.c = []; this.a = []; this.v = []; this.g = []; this.i = []; this.groups = 0; }
    get n() { return this.p.length / 3; }
    vert(p, o) {
      this.p.push(p[0], p[1], p[2]); const c = col(o.col || '#fff'); this.c.push(c[0], c[1], c[2]);
      this.uv.push(...(o.uv || [0, 0])); this.a.push(o.k || 0, o.u || 0, o.s || 0, o.w || 0); this.v.push(...(o.pv || [0, 0, 0])); this.g.push(o.g || 0); return this.n - 1;
    }
    /* fn(u,v,i,j) → {p, uv, col, k, u, s, w, pv, g}; wrap joins v edges */
    grid(nu, nv, fn, o = {}) {
      const s = this.n, m = o.wrap ? nv : nv + 1;
      for (let i = 0; i <= nu; i++) for (let j = 0; j < m; j++) { const r = fn(i / nu, j / nv, i, j); this.vert(r.p, r); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const a = s + i * m + j, b = s + i * m + (j + 1) % m, c = a + m, d = b + m;
        if (o.flip) this.i.push(a, b, c, b, d, c); else this.i.push(a, c, b, b, c, d);
      } return this;
    }
    /* tube along pts with radius fn */
    tube(pts, rad, seg = 6, o = {}) {
      const n = pts.length - 1, T = [], N = []; let nrm = null;
      for (let i = 0; i <= n; i++) { const t = pts[Math.min(n, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); T.push(t); if (!nrm) { nrm = Math.abs(t.y) > .9 ? V(1, 0, 0) : V(0, 1, 0); nrm = nrm.sub(t.clone().multiplyScalar(nrm.dot(t))).normalize(); } else nrm = nrm.clone().sub(t.clone().multiplyScalar(nrm.dot(t))).normalize(); N.push(nrm); }
      const cap = o.cap ? 1 : 0;
      this.grid(n + cap, seg, (u, v, i) => {
        const e = i > n, ii = Math.min(i, n), t = ii / n, a = v * TAU, r = e ? 1e-4 : val(rad, t, a), B = T[ii].clone().cross(N[ii]), q = pts[ii], fl = o.flat || 1;
        const c = Math.cos(a) * r, s2 = Math.sin(a) * r * fl;
        return { p: [q.x + N[ii].x * c + B.x * s2, q.y + N[ii].y * c + B.y * s2, q.z + N[ii].z * c + B.z * s2], uv: o.uv ? o.uv(t, v) : [t, v], col: val(o.col, t, a), k: o.k, u: o.u ? val(o.u, t) : t, s: o.s, w: o.w, pv: o.pv, g: val(o.g, t) };
      }, { wrap: true, flip: true }); return this;
    }
    ball(c, r, o = {}) {
      const { su = 10, sv = 14, mod } = o; r = Array.isArray(r) ? r : [r, r, r];
      return this.grid(su, sv, (u, v) => {
        const th = u * Math.PI, ph = v * TAU, d = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)], m = mod ? mod(d, u, v) : 1;
        return { p: [c[0] + d[0] * r[0] * m, c[1] + d[1] * r[1] * m, c[2] + d[2] * r[2] * m], uv: o.uv ? o.uv(d, u, v) : [v, u], col: val(o.col, d, u, v), k: o.k, u: val(o.u, d), s: o.s, w: o.w, pv: o.pv, g: val(o.g, d) };
      }, { wrap: true, flip: true });
    }
    /* eyeball looking along dir; uv.x carries the angular radius for iris shading */
    eye(c, r, dir, o = {}) { const L = Math.hypot(...dir); dir = dir.map(x => x / L); return this.ball(c, r, Object.assign({ su: 10, sv: 14, k: 9, uv: d => [Math.acos(clamp(d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2], -1, 1)) / (Math.PI / 2), 0] }, o)); }
    cone(a, b, r, o = {}) { const A0 = V(...a), B0 = V(...b); return this.tube([A0, A0.clone().lerp(B0, .5), B0], t => r * (1 - t) + 1e-4, o.seg || 5, o); }
    build(weld = true) {
      const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.Float32BufferAttribute(a, n);
      g.setAttribute('position', f(this.p, 3)); g.setAttribute('uv', f(this.uv, 2)); g.setAttribute('color', f(this.c, 3));
      g.setAttribute('aA', f(this.a, 4)); g.setAttribute('aP', f(this.v, 3)); g.setAttribute('aG', f(this.g, 1)); g.setIndex(this.i);
      g.computeVertexNormals(); if (weld) Geo.weld(g); return g;
    }
    static weld(g) {
      const p = g.attributes.position.array, n = g.attributes.normal.array, m = new Map();
      for (let i = 0; i < p.length; i += 3) { const k = Math.round(p[i] * 2e4) + ',' + Math.round(p[i + 1] * 2e4) + ',' + Math.round(p[i + 2] * 2e4); const e = m.get(k); if (e) { e[0] += n[i]; e[1] += n[i + 1]; e[2] += n[i + 2]; e[3].push(i); } else m.set(k, [n[i], n[i + 1], n[i + 2], [i]]); }
      m.forEach(e => { if (e[3].length < 2) return; const l = Math.hypot(e[0], e[1], e[2]); if (l < .05) return; e[3].forEach(i => { n[i] = e[0] / l; n[i + 1] = e[1] / l; n[i + 2] = e[2] / l; }); });
    }
  }
  Object.assign(A, { TAU, clamp, lerp, smooth, rng, hash2, noise2, fbm2, noise3, fbm3, curve, Paint, Geo, col, mixc, V });
})(window.AQ);
