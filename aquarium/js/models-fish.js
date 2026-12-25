/* models-fish.js — turns a fish body plan into skinned-by-shader geometry + textures.
   Space: nose at x=+.5, tail tip at x=-.5, up +y, side ±z. Vertex kinds (aA.x):
   0 body 1 median fin 2 paired fin 3 lower jaw 4 leg 5 claw 6 tentacle 7 bell 8 whisker 9 eye 10 spine 11 comb-row 13 stalk
   uv.x < -.5 → untextured (vertex colour only, uv.y = alpha) */
'use strict';
(function (A) {
  const { Geo, Paint, V, clamp, lerp, smooth, curve, rng, fbm3, noise2, mixc, TAU } = A;
  /* [t, top, bottom, width] — nose → peduncle, 1 = half of the species' max height/width */
  const BODY = {
    fusi: [[0, .1, .1, .14], [.04, .36, .33, .5], [.13, .68, .64, .8], [.3, .96, .94, 1], [.48, 1, 1, .94], [.7, .72, .74, .64], [.87, .42, .42, .34], [1, .34, .34, .16]],
    torp: [[0, .1, .1, .14], [.05, .38, .34, .5], [.15, .74, .7, .85], [.32, 1, 1, 1], [.55, .95, .95, .92], [.78, .62, .62, .58], [.92, .4, .38, .34], [1, .38, .36, .2]],
    deep: [[0, .12, .22, .22], [.035, .3, .46, .5], [.12, .66, .8, .8], [.28, 1, 1, 1], [.5, .98, .92, .9], [.72, .62, .58, .58], [.9, .26, .24, .28], [1, .22, .22, .14]],
    disc: [[0, .06, .07, .14], [.05, .29, .28, .5], [.16, .66, .62, .85], [.36, 1, .98, 1], [.58, .95, .95, .85], [.8, .52, .52, .5], [.93, .2, .2, .25], [1, .16, .16, .12]],
    disc2: [[0, .06, .08, .14], [.05, .3, .28, .5], [.16, .7, .64, .85], [.38, 1, 1, 1], [.62, .94, .94, .85], [.84, .56, .56, .45], [.95, .26, .26, .24], [1, .22, .22, .14]],
    plump: [[0, .1, .12, .16], [.045, .42, .38, .6], [.14, .74, .7, .92], [.38, 1, 1, 1], [.6, .82, .92, .85], [.82, .4, .42, .4], [1, .22, .22, .16]],
    cat: [[0, .1, .16, .4], [.05, .34, .4, .75], [.15, .78, .55, .98], [.3, 1, .6, 1], [.5, .92, .6, .85], [.75, .62, .5, .55], [1, .42, .36, .18]],
    flat: [[0, .1, .2, .5], [.04, .4, .34, .86], [.14, .9, .4, 1], [.28, 1, .42, .96], [.5, .78, .4, .68], [.75, .5, .34, .36], [1, .34, .26, .16]],
    taper: [[0, .1, .1, .2], [.05, .4, .4, .6], [.14, .78, .8, .9], [.28, 1, 1, 1], [.5, .86, .88, .8], [.75, .54, .56, .5], [1, .2, .2, .14]],
    hatchet: [[0, .16, .1, .2], [.06, .3, .34, .6], [.18, .34, 1, .9], [.34, .36, 1.5, 1], [.52, .38, 1.2, .8], [.7, .36, .6, .5], [.88, .28, .24, .3], [1, .22, .2, .16]],
    cich: [[0, .1, .1, .16], [.05, .4, .32, .5], [.15, .78, .66, .85], [.32, 1, .96, 1], [.55, .94, .9, .9], [.78, .6, .6, .55], [.92, .4, .4, .3], [1, .38, .38, .18]],
    hump: [[0, .13, .16, .18], [.04, .42, .36, .46], [.095, .84, .55, .72], [.16, 1.09, .69, .86], [.235, 1.12, .8, .96], [.36, 1, .9, 1], [.55, .88, .84, .86], [.78, .56, .56, .5], [.92, .38, .38, .28], [1, .36, .36, .18]],
    eel: [[0, .16, .16, .2], [.02, .5, .46, .55], [.06, .9, .9, .95], [.12, 1, 1, 1], [.5, .96, .96, .92], [.8, .7, .7, .6], [.95, .36, .36, .26], [1, .16, .16, .08]],
    aro: [[0, .3, .06, .16], [.05, .44, .34, .5], [.12, .56, .72, .8], [.25, .66, 1, 1], [.5, .72, 1.1, 1], [.75, .64, .9, .7], [.92, .44, .5, .36], [1, .36, .38, .16]],
    gar: [[0, .16, .16, .34], [.05, .24, .22, .42], [.13, .36, .32, .5], [.2, .8, .74, .92], [.28, 1, .96, 1], [.7, .98, .96, .96], [.88, .66, .64, .58], [1, .5, .48, .3]],
    gar2: [[0, .16, .24, .2], [.06, .42, .42, .44], [.16, .76, .72, .8], [.3, 1, .96, 1], [.65, .94, .92, .92], [.86, .56, .54, .5], [1, .42, .42, .2]],
    snake: [[0, .14, .18, .34], [.04, .44, .44, .72], [.13, .8, .76, .98], [.26, 1, .94, 1], [.55, .92, .9, .86], [.8, .68, .68, .52], [1, .46, .46, .18]],
    bass: [[0, .14, .18, .2], [.05, .42, .36, .5], [.15, .8, .7, .86], [.32, 1.02, .96, 1], [.55, .88, .86, .88], [.78, .54, .54, .5], [.92, .38, .38, .3], [1, .38, .38, .18]],
    axo: [[0, .3, .24, .5], [.03, .62, .5, .9], [.1, .82, .66, 1.15], [.17, .76, .66, 1], [.24, .78, .74, .72], [.4, 1, 1, .86], [.58, .9, .9, .7], [.75, .7, .7, .4], [1, .3, .3, .08]],
    archer: [[0, .06, .08, .14], [.06, .22, .34, .5], [.16, .44, .66, .84], [.35, .72, 1.02, 1], [.6, .86, 1, .85], [.8, .58, .64, .5], [.93, .3, .32, .26], [1, .28, .28, .14]],
    puffer: [[0, .12, .14, .2], [.05, .42, .4, .56], [.15, .82, .8, .92], [.34, 1, 1.04, 1], [.52, .9, .94, .9], [.72, .54, .54, .54], [.88, .3, .3, .3], [1, .26, .26, .16]],
    goby: [[0, .2, .16, .4], [.04, .6, .44, .8], [.12, .96, .66, 1], [.25, 1, .74, 1], [.5, .84, .68, .8], [.8, .62, .54, .5], [1, .48, .42, .2]],
    tang: [[0, .06, .06, .16], [.05, .22, .2, .46], [.16, .7, .6, .8], [.36, 1, .98, 1], [.6, .95, .95, .86], [.82, .5, .5, .46], [.94, .18, .18, .24], [1, .16, .16, .14]],
    box: [[0, .14, .14, .2], [.05, .44, .4, .5], [.13, .86, .9, .86], [.22, 1, 1, 1], [.62, 1, 1, 1], [.72, .86, .86, .8], [.8, .34, .34, .36], [1, .2, .2, .16]],
    mola: [[0, .1, .1, .2], [.05, .34, .32, .5], [.16, .66, .66, .86], [.42, 1, 1, 1], [.7, .94, .94, .76], [.9, .84, .84, .4], [1, .78, .78, .1]],
    shark: [[0, .1, .04, .16], [.05, .42, .3, .5], [.14, .76, .62, .86], [.32, 1, .94, 1], [.5, .92, .9, .92], [.72, .5, .54, .56], [.9, .26, .26, .26], [1, .24, .24, .14]],
    stone: [[0, .3, .2, .5], [.04, .6, .4, .8], [.12, .86, .54, 1], [.26, 1, .6, 1], [.5, .84, .54, .8], [.75, .54, .42, .46], [1, .34, .3, .2]],
    frog: [[0, .24, .24, .4], [.05, .6, .54, .76], [.18, .96, .92, 1], [.4, 1.02, 1.1, 1], [.65, .8, .9, .76], [.85, .46, .5, .4], [1, .28, .28, .2]],
    angler: [[0, .3, .34, .5], [.06, .6, .66, .8], [.2, .92, .98, 1], [.42, 1, 1.06, 1], [.65, .7, .74, .7], [.85, .34, .36, .34], [1, .24, .24, .16]],
    viper: [[0, .3, .3, .5], [.03, .7, .7, .9], [.08, 1, 1, 1], [.3, .92, .92, .95], [.7, .7, .7, .7], [1, .3, .3, .2]],
    fang: [[0, .2, .24, .4], [.05, .52, .5, .7], [.16, .94, .9, 1], [.34, 1.04, .96, 1], [.6, .76, .72, .7], [.82, .36, .36, .34], [1, .26, .26, .16]],
    gulper: [[0, .3, .4, .6], [.04, .6, 1, 1], [.14, .8, 1.5, 1.1], [.24, .7, 1.1, .9], [.32, .4, .5, .5], [.6, .2, .2, .24], [1, .04, .04, .04]],
    blob: [[0, .4, .4, .7], [.05, .7, .6, .95], [.18, 1, .72, 1.05], [.35, .92, .7, .92], [.6, .56, .5, .55], [.85, .34, .3, .26], [1, .28, .26, .14]],
    bat: [[0, .3, .2, .2], [.06, .5, .3, .4], [.2, .9, .4, .75], [.42, 1, .44, 1], [.56, .8, .4, .72], [.64, .6, .36, .3], [1, .3, .26, .12]],
    trig: [[0, .1, .1, .16], [.06, .28, .28, .4], [.2, .64, .66, .76], [.42, 1, 1, 1], [.6, .94, .96, .9], [.8, .5, .52, .5], [.93, .24, .24, .26], [1, .22, .22, .14]],
  };
  const FIN = {
    tri: [[0, .1], [.3, 1], [1, .35]], sail: [[0, .2], [.15, .85], [.4, 1], [1, .5]], round: [[0, .3], [.3, .9], [.6, 1], [1, .5]], flat: [[0, .35], [.1, .85], [.85, 1], [1, .6]],
    long: [[0, .15], [.4, .5], [.8, 1], [1, .85]], point: [[0, .15], [.25, 1], [.5, .45], [1, .2]], thread: [[0, 1], [.035, .7], [.08, .42], [.16, .27], [.4, .22], [.75, .2], [1, .12]], spiky: [[0, .6], [.3, 1], [1, .5]],
    lion: [[0, .7], [.35, 1], [1, .55]], saw: [[0, .8], [.5, 1], [1, .8]], dip: [[0, .5], [.25, .9], [.5, .5], [.7, 1], [1, .5]], shark: [[0, 0], [.55, 1], [.75, .55], [1, .06]], blade: [[0, .7], [.5, 1], [1, .75]],
  };
  const TAIL = {
    fork: a => .5 + .5 * Math.pow(a, 1.15), round: a => 1 - .22 * a * a, trunc: a => .9 + .06 * a, lyre: a => .46 + .54 * Math.pow(a, 2.6), fan: a => 1 - .1 * a * a, veil: a => 1 - .12 * a, point: a => 1 - .6 * a, point2: a => 1 - .35 * a,
    mola: () => 1,
  };

  const NOSCALE = new Set(['cat', 'flat', 'axo', 'puffer', 'box', 'mola', 'stone', 'frog', 'angler', 'blob', 'bat', 'eel', 'gulper', 'viper']);
  /* fins that carry real spines; [count, membrane height between spines] */
  const SPINY = { spiky: [9, .62], lion: [12, .2], saw: [10, .25] };
  A.fishModel = function (sp, lo) {
    const m = sp.m, B = new Geo(), F = new Geo(), tail = m.tail, H = m.h * .5, W = m.w * .5, prof0 = curve(BODY[m.b]), eelish = m.b === 'eel' || m.b === 'gulper' || m.b === 'viper';
    const P = new Paint(lo ? 512 : 1024, lo ? 256 : 512); m.paint(P); // first: skin metadata (scale rows, gill position) also drives the sculpt
    const big = (sp.len || 1) > 1.15, ul = !lo && A.paintUltra ? 1.6 : 1, nr = Math.round((m.nr || (eelish ? 84 : 60) * (lo ? .6 : big ? 1.35 : 1.1)) * ul), half = lo ? 10 : Math.round((big ? 20 : 16) * ul), pw = eelish ? 1.15 : 1.5;
    const X = t => .5 - t * (1 - tail), jt = m.jaw ? m.jaw[0] : .066, gap = m.jaw ? m.jaw[1] : .02, up = m.jawUp || 0, under = m.under || 0, gt = P.gl || (eelish ? .12 : .23);
    const ex = m.b === 'box' ? .5 : m.b === 'bat' ? .8 : 1, yc = t => up * H * .5 * Math.pow(clamp(1 - t / (jt * 2.4)), 1.5);
    /* blunt template noses are closed into a rounded snout */
    const t0 = m.sucker ? 1e-6 : m.b === 'gulper' || m.b === 'viper' ? .02 : Math.min(.045, jt * .6), prof = (t, tr = t) => { if (tr >= t0) return prof0(t); const q = tr / t0, p = prof0(Math.max(t, lerp(t0 * .5, t0, q))), r = Math.sqrt(Math.max(0, 1 - (1 - q) * (1 - q))); return p.map(x => x * r); };
    const wart = m.warts ? (x, y, z) => 1 + (fbm3(x * 14 + 5, y * 16 + 3, z * 14 + 9, 4) - .5) * .5 : null;
    const deepB = clamp((m.h / m.w - 1.4) / 2), sgnp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e), gs = (x, s) => Math.exp(-x * x / (s * s));
    const ey = m.eye, eyV = ey ? Math.acos(clamp(ey[1], -1, 1)) / Math.PI : .4;
    const surf = (t, th, tr) => {
      const p = prof(t, tr), c = Math.cos(th), s = Math.sin(th), v = Math.abs(Math.atan2(s, c)) / Math.PI; let y = (c >= 0 ? p[0] : p[1]) * H * sgnp(c, ex), z = p[2] * W * sgnp(s, ex);
      if (ex === 1) { // keeled back and belly, muscle groove, gill plate, cheek
        z *= 1 - (.1 + .24 * deepB) * Math.max(0, c) ** 2 - (.04 + .16 * deepB) * Math.max(0, -c) ** 2;
        if (!wart) { const xg = gt - (v > .56 ? .95 : .6) * (v - .56) ** 2; if (t > .9 && !eelish) z *= 1 - .8 * smooth(.86, 1, t); z *= 1 + .06 * smooth(xg - .13, xg - .02, t) * (1 - smooth(xg - .012, xg + .016, t)) * gs(v - .62, .2) - .03 * gs(v - .47, .06) * smooth(gt, gt + .1, t) - .05 * gs(t - gt * .62, .035) * gs(v - .6, .12); if (ey && ey[1] < .8 && ey[1] > -.5) { const de = Math.hypot((t - ey[0]) * (1 - tail), (v - eyV) * (H + W) * 1.45) / ey[2]; z += ey[2] * .16 * gs(de - 1.15, .42) * Math.sign(z || 1) * Math.min(1, Math.abs(s) * 1.6); } }
      }
      if (wart && t > .02) { const k = wart(X(t), y, z); y *= k; z *= k; }
      let x = X(t); if (t > .985 && !eelish) x -= .012 * (1 - c * c) * (t - .985) / .015; return [x, yc(t) + y, z];
    };
    const zAt = (t, yf) => Math.abs(surf(t, Math.acos(clamp(yf, -1, 1)))[2]);
    const vOf = th => 1 - Math.abs(Math.atan2(Math.sin(th), Math.cos(th))) / Math.PI, tOf = i => Math.pow(i / nr, pw), pv = [X(jt), yc(jt), 0], jw = t => 1 - smooth(jt * .55, jt * 1.25, t);
    const MOUTH = '#4a1416', LIP = m.lips || null;
    B.grid(nr, half, (u, v, i) => { const t = tOf(i), th = lerp(-Math.PI / 2, Math.PI / 2, v); return { p: surf(t, th), uv: [t, vOf(th)], col: '#fff' }; });
    const tl = t => t + under * Math.exp(-t / (Math.max(under, .001) * 1.2));
    B.grid(nr, half, (u, v, i) => { const ti = tOf(i), t = tl(ti), th = lerp(Math.PI / 2, Math.PI * 1.5, v), w = jw(t); return { p: surf(Math.min(t, 1), th, ti), uv: [t, vOf(th)], col: '#fff', k: w > .001 ? 3 : 0, u: w, w: gap, pv }; });
    // palate and mouth floor
    const strip = lower => B.grid(10, 8, (u, v) => { const q = u * jt * 1.25, t = lower ? tl(q) : q, p = prof(t, q), z = lerp(-1, 1, v) * p[2] * W * .985, y = yc(t) + (lower ? -1 : 1) * (1 - (v * 2 - 1) ** 2) * .3 * (lower ? p[1] : p[0]) * H * (m.trunk ? .3 : 1), skin = !lower && t < under * .92; return { p: [X(t), y, z], uv: skin ? [t, .04] : [-1, 1], col: skin ? '#fff' : mixc('#c8685e', MOUTH, Math.min(1, u * 1.6)), k: lower ? 3 : 0, u: lower ? jw(t) : 0, w: gap, pv }; }, { flip: lower });
    strip(false); strip(true);
    if (gap > .1) B.ball([X(jt * .55), yc(jt * .5) - prof(jt * .5)[1] * H * .16, 0], [jt * .34, prof(jt * .5)[1] * H * .12, prof(jt * .5)[2] * W * .5], { su: 8, sv: 12, uv: () => [-1, 1], col: '#d8807a', k: 3, u: .8, w: gap, pv });
    // rounded tail stump under the fin
    B.grid(3, half * 2, (u, v) => { const p = surf(1, v * TAU), k = Math.sqrt(1 - u * u); return { p: [p[0] - u * .012, yc(1) + (p[1] - yc(1)) * k, p[2] * k], uv: [.995, vOf(v * TAU)], col: '#fff' }; }, { wrap: true });
    // lips: soft rolls that follow the gape
    if (!m.sucker && !m.beak && m.lip !== 0 && !LIP) {
      const R0 = (m.lip || 1) * Math.min(.0095, Math.max(.0026, m.h * .021)), n = lo ? 10 : 16;
      for (const lower of [0, 1]) { const pts = [], ts = []; for (let i = -n; i <= n; i++) { const q = Math.abs(i) / n, a = q * q * jt * 1.02, t = lower ? tl(a) : Math.max(a, under * .95), p = prof(t, Math.max(a, lower ? 0 : under * .95)); pts.push(V(X(t) - R0 * 1.05 * (1 - q * q), yc(t) + (lower ? -1 : 1) * R0 * .72 * (1 - q * .55), Math.sign(i) * (p[2] * W * .985 - R0 * (.12 + .5 * q)))); ts.push(t); }
        const N = pts.length - 1; B.tube(pts, q => { const e = Math.abs(q * 2 - 1); return R0 * 1.12 * (1 - e ** 3 * .7) * (lower ? 1.06 : 1) * (1 + .05 * Math.sin(q * 60)); }, 12, { uv: q => [Math.max(.004, ts[Math.round(q * N)]), lower ? .44 : .56], col: '#fff', k: lower ? 3 : 0, u: q => lower ? jw(ts[Math.round(q * N)]) : 0, w: gap, pv }); }
    }
    // teeth: flattened, slightly recurved blades rooted in the gum
    if (m.teeth) {
      const [n, sz] = m.teeth, R = rng(5), wide = sp.id === 'piranha', sp1 = jt * .92 * (1 - tail) / n;
      for (let i = 0; i < n; i++) for (const sd of [-1, 1]) for (const low of [0, 1]) {
        const q = (i + (low ? .5 : 0) + .15) / n, tt = q * q * .35 * jt + q * .57 * jt, t = low ? tl(tt) : Math.max(tt, under * .95), p = prof(t), e = prof(t + .004), z = sd * p[2] * W * .9, k = sz * (wide ? .95 + .1 * R() : .6 + R() * .7) * (1 - i / n * .35), y = yc(t), g = low ? 1 : -1;
        const tg = V(-.004 * (1 - tail), 0, sd * (e[2] - p[2]) * W * .9).normalize(), bw = wide ? Math.max(sp1 * .62, k * .42) : Math.min(sp1 * .5, k * .24), n0 = B.n;
        B.grid(4, 6, (u, v) => { const a = v * TAU, r = Math.pow(1 - u, wide ? .8 : .72), l = u * k, c = Math.cos(a) * bw * r, d = Math.sin(a) * bw * (wide ? .3 : .75) * r, cv = wide ? 0 : u * u * k * -.14; return { p: [X(t) + tg.x * c - tg.z * d * sd + cv, y - g * k * .12 + g * l, z + tg.z * c + tg.x * d * sd], uv: [-1, 1], col: mixc('#e4d8b4', '#fffdf4', Math.min(1, u * 2)), k: low ? 3 : 0, u: low ? jw(t) : 0, w: gap, pv }; }, { wrap: true });
      }
    }
    if (m.fangs) for (const sd of [-1, 1]) { const t = jt * .14, p = prof(t), z = sd * p[2] * W * .7, b = V(X(t), yc(t) - .006, z); B.tube([b, V(b.x - m.fangs * .02, b.y + m.fangs * .5, z * 1.05), V(b.x - m.fangs * .16, b.y + m.fangs, z * 1.05)], q => m.fangs * .085 * (1 - q) + 1e-4, 8, { col: q => mixc('#e4d8b4', '#fffef8', q * 2), uv: () => [-1, 1], k: 3, u: 1, w: gap, pv }); }
    if (m.beak) for (const low of [0, 1]) for (const sd of [-1, 1]) B.ball([X(.012), yc(0) + (low ? -1 : 1) * .014 * (m.h / .35), sd * .0085 * m.h / .34], [.021, .015, .0105].map(x => x * m.h / .34), { su: 8, sv: 12, col: d => mixc('#d8c8a0', '#fbf6e6', d[0] * .5 + .6), uv: () => [-1, 1], k: low ? 3 : 0, u: 1, w: gap, pv });
    if (m.beak || LIP) for (const low of [0, 1]) { const pts = [], w = LIP ? .062 : W * .34; for (let i = 0; i <= 16; i++) { const a = (i / 16 - .5) * Math.PI; pts.push(V(X(.012) + Math.cos(a) * .012, yc(0) + (low ? -1 : 1) * (LIP ? .014 : .026 * m.h / .35) * Math.cos(a), Math.sin(a) * w)); } B.tube(pts, q => (LIP ? .0125 : .0095) * (1 - Math.abs(q * 2 - 1) ** 3 * .6), 9, { col: LIP || '#fff', uv: () => LIP ? [-1, 1] : [.02, .5], k: low ? 3 : 0, u: .8, w: gap, pv }); }
    // eyes
    if (ey) {
      const [t, yf, r, ic] = ey, p = prof(t), top = yf > .8;
      for (const sd of [-1, 1]) {
        const y = yc(t) + (yf >= 0 ? p[0] : p[1]) * H * (top ? .92 : yf), z = top ? sd * Math.min(p[2] * W * .5, r * 1.5) : sd * (zAt(t, yf) - r * (m.b === 'eel' ? .3 : .36)), dir = top ? [.25, .35, sd] : [.12, .05, sd];
        if (top) B.ball([X(t), y - r * .7, z], [r * 1.55, r * 1.3, r * 1.12], { col: '#fff', uv: d => [clamp(t - d[0] * r * 1.55 / (1 - tail), .01, .9), clamp(.8 + .13 * d[1], 0, 1)], su: 20, sv: 28, mod: d => 1 + .05 * Math.exp(-(((d[1] - .52) / .16) ** 2)) });
        B.eye([X(t), y - (top ? r * .16 : 0), z], [r, r, r * (top ? 1 : .6)], dir, { col: ic, su: 24, sv: 32, sq: top ? [1.12, 1.12] : [1.24, 1.24] });
      }
    }
    if (m.dome) {
      F.ball([X(.13), H * .62, 0], [.125, H * .82, W * .92], { su: 20, sv: 28, uv: () => [-1, .2], col: '#cfe8ff' });
      for (const sd of [-1, 1]) { B.tube([V(X(.17), H * .5, sd * .034), V(X(.17), H * .8, sd * .036), V(X(.17), H * 1.02, sd * .036)], () => .026, 18, { col: q => mixc('#0e1614', '#2c4038', q), uv: () => [-1, 1], cap: 1 }); B.ball([X(.17), H * 1.04, sd * .036], [.027, .02, .027], { col: m.dome, uv: () => [-1, 1], g: .9, su: 12, sv: 18 }); }
    }
    if (m.whisk) for (let i = 0; i < m.whisk[0]; i++) {
      const sd = i & 1 ? 1 : -1, row = i >> 1, l = m.whisk[1] * (1 - row * .25), t = .015 + row * .025, p = prof(t), u2 = m.whisk[2] === 'up', b = V(X(t), yc(t) - (u2 ? .2 : .3 + row * .2) * p[1] * H, sd * p[2] * W * .8), pts = [];
      for (let j = 0; j <= 14; j++) { const f = j / 14; pts.push(V(b.x + (u2 ? l * f * .95 : l * (f * .55 - f * f * .75)), b.y + (u2 ? l * f * .35 : -l * f * .55), b.z + sd * l * f * .6)); }
      B.tube(pts, t => .0052 * (1 - t * .85) * (m.h > .2 ? 1.3 : 1), 7, { col: '#fff', uv: t => [.06 + t * .02, .35], k: 8, u: t => t, s: sd, w: row, cap: 1 });
    }
    if (m.trunk) B.tube([0, .15, .3, .45, .6, .75, .9, 1].map(f => V(X(0) - .012 + m.trunk * f * .5, -.006 - m.trunk * f * .75, 0)), t => .016 - .006 * t, 14, { uv: t => [.05 + .01 * t, .5], col: '#fff', cap: 1, k: 8, u: t => t * .5 });
    if (m.snout) {
      const [ty, l] = m.snout;
      if (ty === 'tube') B.tube(Array.from({ length: 12 }, (_, i) => V(X(.05) + (l + .03) * i / 11, yc(0) - .004 * i / 11, 0)), t => lerp(prof(.055)[0] * H * .8, .011, Math.pow(t, .7)) + (t > .93 ? .0025 : 0), 18, { uv: t => [.03 * (1 - t) + .004, .5], col: '#fff', flat: .8, cap: 1 });
      if (ty === 'paddle') B.ball([X(0) + l * .42, .012, 0], [l * .56, .0085, .036], { su: 26, sv: 20, uv: d => [.05 + .02 * d[2], .5 + d[1] * .5], col: '#fff' });
      if (ty === 'blade') B.grid(20, 18, (u, v) => { const a = v * TAU, r = Math.sqrt(1 - u) * (1 - u * .3); return { p: [X(.06) + (l + .04) * u, .012 + Math.cos(a) * .028 * r, Math.sin(a) * .036 * r], uv: [.04 * (1 - u) + .003, vOf(a)], col: '#fff' }; }, { wrap: true, flip: true });
    }
    if (m.horns) for (const sd of [-1, 1]) { const y = prof(.12)[0] * H; B.cone([X(.12), y * .85, sd * W * .55], [X(.12) + m.horns * .8, y * .85 + m.horns * .7, sd * W * .75], .012, { seg: 10, uv: () => [.1, .9], col: '#fff' }); }
    if (m.nose) { B.ball([X(.03), yc(0) + H * .3, 0], [.045, .05, .05], { su: 16, sv: 22, uv: d => [.05, .8], col: '#fff' }); B.ball([X(.0), yc(0) + H * .02, 0], [.034, .046, .036], { su: 14, sv: 18, uv: d => [.05, .7], col: '#f8dcd8' }); }
    if (m.fringe) for (let i = 0; i < 30; i++) { const f = i / 29 * 2 - 1, t = .004 + Math.abs(f) * .16, sd = Math.sign(f) || 1, p = prof(t), z = sd * p[2] * W, l = 1 + noise2(i, 3) * .9; for (const br of [0, 1]) B.tube([V(X(t), -.01, z * .96), V(X(t) + .01 * l, -.018, z * 1.04 + sd * .006 * l + br * .004), V(X(t) + .018 * l - br * .008, -.03, z * 1.08 + sd * .012 * l + br * .007)], t2 => .0048 * (1.1 - t2), 6, { uv: () => [.2, .6], col: '#e8d8b8', k: 8, u: t2 => t2 }); }
    if (m.spines) { const [n, l] = m.spines; for (let i = 0; i < n; i++) { const t = lerp(.1, .74, ((i * .618034) % 1)), th = (i / n) * TAU * 7.3, a = surf(t, th), nn = V(-.1, Math.cos(th) / Math.max(H, .01) * W, Math.sin(th)).normalize(), k = l * (.8 + .4 * noise2(i, 1)), pv2 = [nn.x * k, nn.y * k, nn.z * k]; B.cone(a, [a[0] - k * .95, a[1] + nn.y * k * .2, a[2] + nn.z * k * .2], .0055, { seg: 5, col: q => mixc('#c8b488', '#f8f0d8', q), uv: () => [-1, 1], k: 10, u: t2 => t2, pv: pv2 }); } }
    if (m.gills) { const [gc, gl] = m.gills, gd = mixc(gc, '#5a0a18', .45); for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const t = .19, b = V(X(t) - i * .008, prof(t)[0] * H * (.55 - i * .35), sd * prof(t)[2] * W * .85), d = V(-.55, .75 - i * .5, sd * .8).normalize(), pts = [], J = 12; for (let j = 0; j <= J; j++) { const f = j / J; pts.push(V(b.x + d.x * gl * f, b.y + d.y * gl * f - f * f * gl * .15, b.z + d.z * gl * f)); } B.tube(pts, q => .0085 * (1 - q * .75) * (gl / .1), 8, { col: q => mixc(gd, gc, q), uv: () => [-1, 1], k: 8, u: q => q, s: sd, w: i }); const nf = lo ? 12 : 26; for (let j = 1; j < nf; j++) { const f = j / nf, a = pts[Math.min(J - 1, Math.floor(f * J))].clone().lerp(pts[Math.min(J, Math.floor(f * J) + 1)], f * J % 1), ln = gl * .3 * (1 - f * .5); for (const e of [-1, 1]) B.tube([a, V(a.x - ln * .3, a.y + e * ln * .5, a.z + sd * ln * .2), V(a.x - ln * .75, a.y + e * ln * .8, a.z + sd * ln * .3)], q => .0026 * (gl / .1) * (1 - q * .7), 4, { col: q => mixc(gc, '#ff8a9a', q * .6), uv: () => [-1, 1], k: 8, u: () => f, s: sd, w: i }); } } }
    if (m.legs) m.legs.forEach(([t, l], li) => { for (const sd of [-1, 1]) { const p = prof(t), b = V(X(t), -p[1] * H * .5, sd * p[2] * W * .72), knee = V(b.x - .02 + li * .01, b.y - l * .35, b.z + sd * l * .62), foot = V(knee.x + l * .25, -p[1] * H * 1.08, knee.z + sd * l * .3), o = { uv: q => [t, .45 - .1 * (q || 0)], col: '#fff', k: 4, s: sd, w: (li * .5 + (sd > 0 ? .5 : 0)) % 1, pv: [b.x, b.y, b.z] }; B.tube(new THREE.CatmullRomCurve3([b, b.clone().lerp(knee, .6), knee, knee.clone().lerp(foot, .55), foot]).getPoints(14), q => l * (.17 - q * .1 + .025 * gs(q - .5, .1)), 10, Object.assign({ cap: 1, u: q => q }, o)); B.ball([foot.x + l * .04, foot.y, foot.z], [l * .1, l * .045, l * .1], Object.assign({ u: 1, su: 8, sv: 10 }, o, { uv: () => [t, .4] })); const nt = li ? 5 : 4; for (let q = 0; q < nt; q++) { const a = (q / (nt - 1) - .5) * 1.7, e = V(foot.x + Math.cos(a) * l * .34, foot.y - .002, foot.z + sd * .1 * l + Math.sin(a) * l * .3); B.tube([foot, foot.clone().lerp(e, .5).add(V(0, l * .03, 0)), e], z => l * .034 * (1 - z * .45), 6, Object.assign({}, o, { u: () => 1, cap: 1 })); } } });
    if (m.crest) for (let i = 0; i < 9; i++) { const l = m.crest[1] * (1 - i * .07), x0 = X(.012 + i * .004), pts = []; for (let j = 0; j <= 14; j++) { const f = j / 14; pts.push(V(x0 - f * f * l * .55 + f * .01, H * .5 + f * l, 0)); } B.tube(pts, q => .0016 + (q > .9 ? .0026 : 0), 6, { col: m.crest[0], uv: () => [-1, 1], k: 1, u: q => q, w: 1.2 }); }
    if (m.lureN) {
      const ty = m.lureN, t = ty === 1 ? .02 : ty === 2 ? .12 : .16, y = prof(t)[0] * H, l = ty === 1 ? .03 : ty === 2 ? .17 : .36, pts = [];
      for (let j = 0; j <= 18; j++) { const f = j / 18; pts.push(V(X(t) + l * (ty === 3 ? f * f * .95 + f * .1 : f * .6), y * .95 + l * (ty === 3 ? Math.sin(f * 2.2) * .62 : f * .8), 0)); }
      const c = ty === 3 ? '#3a3230' : '#c88a4a'; B.tube(pts, q => .0075 - q * .0038 + .0006 * Math.sin(q * 60), 8, { col: c, uv: () => [-1, 1], k: 8, u: q => q * q, w: .4 });
      const e = pts[18]; B.ball([e.x, e.y, 0], ty === 3 ? .026 : .013, { col: ty === 3 ? m.lureG : '#ffd8c0', uv: () => [-1, 1], g: ty === 3 ? 3 : 0, k: 8, u: 1, w: .4, su: 14, sv: 18, mod: d => 1 + .12 * noise2(d[0] * 5 + 9, d[1] * 5 + d[2] * 3) });
      if (ty === 3) for (let i = 0; i < 16; i++) { const a = i * 2.4, z = Math.cos(a * 1.3) * .03, x = .034 + Math.cos(a) * .018; B.tube([V(e.x, e.y, 0), V(e.x + x * .6, e.y + Math.sin(a) * .024, z * .8), V(e.x + x, e.y + Math.sin(a) * .036 - .01, z * 1.3)], q => .0022 * (1 - q * .7), 4, { col: m.lureG, uv: () => [-1, 1], g: q => 2 * q, k: 8, u: () => 1, w: .4 }); }
      if (ty === 2) for (let i = 0; i < 18; i++) { const a = i * 2.4; B.tube([V(e.x, e.y, 0), V(e.x + .014 * Math.cos(a), e.y + .016 * Math.sin(a * 2), .014 * Math.sin(a * 1.7)), V(e.x + .026 * Math.cos(a), e.y + .026 * Math.sin(a * 2) - .006, .024 * Math.sin(a * 1.7))], q => .0032 * (1.1 - q), 5, { col: '#ffe8d8', uv: () => [-1, 1], k: 8, u: () => 1, w: .4 }); }
    }
    if (m.sucker) {
      B.grid(8, 36, (u, v) => { const a = v * TAU, r = W * (1.16 - u * .9) * (1 + (u < .15 ? .04 * Math.sin(a * 24) : 0)); return { p: [X(0) + .012 - u * .035, Math.cos(a) * r, Math.sin(a) * r], uv: [-1, 1], col: u < .15 ? '#b88468' : mixc('#c8604a', '#30100c', u) }; }, { wrap: true, flip: false });
      B.tube(Array.from({ length: 37 }, (_, i) => V(X(0) + .01, Math.cos(i / 36 * TAU) * W * 1.12, Math.sin(i / 36 * TAU) * W * 1.12)), () => W * .1, 9, { uv: () => [.01, .5], col: '#fff' });
      for (let q = 0; q < 5; q++) for (let i = 0; i < 18 - q; i++) { const a = i / (18 - q) * TAU + q * .2, r = W * (1.06 - q * .19), h = .014 + q * .002; B.cone([X(0) + .009 - q * .007, Math.cos(a) * r, Math.sin(a) * r], [X(0) + .009 + h - q * .007, Math.cos(a) * r * .8, Math.sin(a) * r * .8], .0042, { seg: 6, col: c => mixc('#b8782a', '#ffd878', c), uv: () => [-1, 1] }); }
    }

    /* ── fins → F; ray structure is drawn per pixel (see FISH fin shading in render.js) ── */
    const cell = (c, s, r) => [(c + .04 + clamp(s) * .92) / 4, .02 + clamp(r) * .96], floppy = l => clamp(l * 3.2, .12, 1.3), q1 = lo ? .5 : 1;
    const corner = (s, a, b, fl) => s < a ? Math.sqrt(1 - (1 - s / a) ** 2) : s > 1 - b ? fl + (1 - fl) * Math.sqrt(Math.max(0, 1 - ((s - 1 + b) / b) ** 2)) : 1;
    const fc = Paint.rgb(m.fin.c[0]).map(x => Math.pow(x / 255, 2.2)), fc2 = Paint.rgb(m.fin.c[1]).map(x => Math.pow(x / 255, 2.2));
    const median = (f, sg, c) => {
      if (!f) return; const [ta, tb, h, sw, sh] = f, fn = curve(FIN[sh] || FIN.sail), S = SPINY[sh], nu = S ? S[0] * 8 : Math.round((sh === 'thread' ? 84 : 36) * q1);
      const at = (s, r) => { const t = lerp(ta, tb, s), p = prof(t); let k = fn(s)[0], cr = 1; if (S) { const q = s * S[0] % 1; k *= lerp(S[1], 1, Math.pow(Math.abs(q * 2 - 1), sh === 'lion' ? 2.6 : 1.8)); } else { cr = corner(s, sh === 'shark' ? .02 : sh === 'thread' ? .012 : .1, sh === 'shark' ? .02 : .16, .12); k *= cr; } const y0 = yc(t) + sg * (sg > 0 ? p[0] : p[1]) * H * .93; return [X(t) - sw * Math.pow(r, 1.35) * (sh === 'thread' ? Math.pow(k, 1.1) : (.45 + s * .75) * (s > .5 ? .25 + .75 * cr : 1)), y0 + sg * h * k * r * (sh === 'long' || sh === 'point' ? 1 - .15 * r : 1), 0, k]; };
      const wv = k => floppy(h * k + sw * .4) * (S || sh === 'shark' || sh === 'blade' ? .12 : 1);
      F.grid(nu, Math.round(9 * q1) + 1, (s, r) => { const a = at(s, r); return { p: a.slice(0, 3), uv: cell(c, s, r), col: '#fff', k: 1, u: r, w: wv(fn(s)[0]) }; });
      if (S) for (let i = 0; i <= S[0]; i++) { const s = clamp(i / S[0], .004, .996), pts = [0, .25, .5, .75, 1, 1.06].map(r => { const a = at(s, r); return V(a[0], a[1], 0); }), ln = h * fn(s)[0], pat = m.fin.pat; B.tube(pts, r => Math.max(.0008, Math.min(.007, .0035 + ln * .012) * (1 - r * .85)), 7, { uv: () => [-1, 1], col: r => pat && pat[0] === 'bars' ? (Math.sin(r * pat[2] * 5) > 0 ? col3(pat[1]) : fc) : [lerp(fc[0], fc2[0], r) * 1.15, lerp(fc[1], fc2[1], r) * 1.15, lerp(fc[2], fc2[2], r) * 1.15], k: 1, u: r => Math.min(1, r), w: wv(fn(s)[0]) }); }
    };
    const col3 = c => Paint.rgb(c).map(x => Math.pow(x / 255, 2.2));
    median(m.d, 1, 0); median(m.d2, 1, 0); median(m.a, -1, 1);
    if (m.c) {
      const [l, spr, sh] = m.c, p = prof(1), ph0 = p[0] * H * .9, soft = floppy(l) * (sh === 'veil' ? 1.5 : sh === 'shark' ? .15 : .8), fn = TAIL[sh] || TAIL.round;
      F.grid(Math.round((sh === 'veil' ? 48 : 38) * q1), Math.round(12 * q1), (s, r) => {
        const a = s * 2 - 1, aa = Math.abs(a); if (sh === 'mola') return { p: [X(1) + .01 - (l + .012 * Math.cos(s * 50)) * r * Math.sqrt(1 - aa ** 6 * .8), lerp(-ph0, ph0, s), 0], uv: cell(2, s, r), col: '#fff', k: 1, u: r * .3, w: .2 };
        let L = fn(aa), ang = a * spr;
        if (sh === 'shark') { L = a > 0 ? lerp(.34, 1.12, Math.pow(a, .85)) : lerp(.34, .62, Math.pow(-a, 1.2)); ang = a > 0 ? lerp(0, .62 * (spr / .85 + .1), a) : lerp(0, -.98, -a); L *= 1 - .2 * smooth(.9, 1, aa); }
        else { const e = clamp((aa - .8) / .2); L *= 1 - (sh === 'fork' || sh === 'lyre' ? .1 : .22) * e * e; ang *= .62 + .42 * Math.pow(r, .6); }
        const d = l * L * (r * 1.06 - .06), y = yc(1) + a * ph0 * (1 - r * .15) + Math.sin(ang) * d - (sh === 'veil' ? r * r * l * .18 : 0);
        return { p: [X(1) + .004 - Math.cos(ang) * d, y, sh === 'veil' ? Math.sin(s * 14) * r * r * .035 : 0], uv: cell(2, s, r), col: '#fff', k: 1, u: r, w: soft };
      });
    }
    const paired = (f, c, pelvic) => {
      if (!f) return; const [t, yf, l, wd, spl, ty] = pelvic ? [f[0], -.86, f[1], f[1] * .5, .45, f[2]] : f, p = prof(t), y0 = yc(t) + yf * (yf > 0 ? p[0] : p[1]) * H, z0 = pelvic ? p[2] * W * .32 : zAt(t, yf) * .95;
      for (const sd of [-1, 1]) {
        const o = { k: 2, s: sd, pv: [X(t), y0, sd * z0] };
        if (ty === 'thread') { const pts = []; for (let j = 0; j <= 18; j++) { const q = j / 18; pts.push(V(X(t) - l * q * (pelvic ? .62 : .85), y0 - l * q * (pelvic ? .8 : .35), sd * (z0 + l * q * .16))); } B.tube(pts, q => .0042 * (1 - q * .75) * (l > .3 ? 1 : 1.2), 6, { uv: () => [-1, 1], col: m.fin.c[0], k: 8, u: q => q, s: sd, w: 1 }); continue; }
        const shark = ty === 'shark', lion = ty === 'lion', nu = lion ? 91 : Math.round(26 * q1), D = shark ? V(-.62, -.28, sd * spl) : pelvic ? V(-.75, -.72, sd * spl) : V(-1, -.18, sd * spl);
        D.normalize(); const Wx = shark ? V(-1, 0, 0) : pelvic ? V(-.55, .55, sd * .1) : V(.12, 1, sd * .22 * spl), NR = 13, half2 = Math.atan2(wd * .5, l * .62);
        const at = (s, r) => {
          const a = s * 2 - 1;
          if (lion) { const tr = Math.abs((s * NR % 1) * 2 - 1), ang = a * 1.05, L = l * (.72 + .28 * Math.cos(a * 1.4)) * lerp(.42, 1, Math.pow(tr, 5)); return [Math.cos(ang) * L * r, Math.sin(ang) * L * r]; }
          if (shark) { const wdt = wd * (1 - r * .82) * (1 - .3 * smooth(.85, 1, r)); return [l * r * (1 - .1 * (1 - s) * r), (s - .18) * wdt + r * r * l * .16]; }
          const ang = a * half2 * (.7 + .3 * r) * 1.1 + .06, L = l * (.84 + .16 * Math.cos(a * 1.9 - .5)) * (1 - .3 * clamp((Math.abs(a) - .72) / .28) ** 2) * 1.04; return [Math.cos(ang) * L * r, Math.sin(ang) * L * r + a * wd * .3 * Math.sqrt(1 - r)];
        };
        const pos = (s, r) => { const q = at(s, r); return [X(t) + D.x * q[0] + Wx.x * q[1], y0 + D.y * q[0] + Wx.y * q[1], sd * z0 + D.z * q[0] + Wx.z * q[1]]; };
        F.grid(nu, lion ? 14 : Math.round(12 * q1), (s, r) => Object.assign({ p: pos(s, r), uv: cell(3, s, r), col: '#fff', u: r, w: lion ? .6 : shark ? .15 : .8 }, o), { flip: sd > 0 });
        if (lion) for (let i = 0; i <= NR; i++) { const s = clamp(i / NR, .002, .998); B.tube([0, .2, .4, .6, .8, 1, 1.05].map(r => V(...pos(s, r))), r => .0045 * (1 - r * .8), 6, Object.assign({ uv: () => [-1, 1], col: r => Math.sin(r * 26 + i) > .1 ? '#8a2a20' : '#f4e8d8', u: r => Math.min(1, r), w: .6 }, o)); }
      }
    };
    if (m.p !== null && !m.legs && !m.sucker || m.legs && m.p) paired(m.p || [.27, -.35, .15, .1, .75], 3); paired(m.v, 3, true);

    if (!LIP && !m.sucker && under === 0) P.curveLine([[0, .5], [jt * .5, .505], [jt * .95, .5]], 'rgba(20,8,8,.35)', .003);
    const G = Math.PI * Math.sqrt((H * H + W * W) / 2), shk = !!m.gillN;
    if (!P.sc && !shk && !wart && !NOSCALE.has(m.b) && !m.spines && !m.sucker && !m.nude) { const nx = Math.round(46 + 14 * Math.min(2.4, sp.len || 1)); P.sc = { nx, ny: Math.max(8, Math.round(nx * G / (1 - tail) * 1.05)), x0: .22, a: -.05, col: '#4a4a44' }; }
    const bake = {
      sc: P.sc && m.b !== 'box' ? [P.sc.nx, P.sc.ny, P.sc.x0, Math.min(1, .35 + P.sc.a)] : [0, 0, 1, 0], scol: P.sc ? P.sc.col : '#000', shine: P.sc && P.sc.shine ? P.sc.shine : null, gill: shk || m.sucker || m.b === 'axo' || (m.b === 'eel' && m.p === null) || m.gills ? 0 : gt, slits: m.gillN || (m.sucker ? 7 : 0),
      eye: ey && ey[1] < .8 ? [ey[0], ey[1] >= 0 || true ? Math.acos(clamp(ey[1], -1, 1)) / Math.PI : .5, ey[2] / (1 - tail), ey[2] / G] : [9, 9, .01, .01], jaw: jt, L: 1 - tail, G, skin: shk ? 2 : wart ? 3 : m.b === 'box' ? 4 : P.sc ? 1 : 0, big, grain: P.grain || (m.b === 'angler' ? 2.4 : 0), sil: shk || wart ? 0 : clamp(((m.sheen || [])[1] || 0) * 1.05 + (P.sc && P.sc.shine ? .18 : .05)),
    };
    const rn = c => c === 2 ? 17 : 14, cnt = f => f ? SPINY[f[4]] ? SPINY[f[4]][0] * 2 : f[4] === 'shark' ? 0 : Math.round(clamp((f[1] - f[0]) * 46, 7, 60)) : 12;
    return { body: B.build(), fins: F.n ? F.build(false) : null, map: P.c, bake, emis: P._e ? P._e.c : null, finMap: finAtlas(m, lo, P), finSolid: (m.fin.a || .8) >= .9, rays: [cnt(m.d), cnt(m.a), m.c && (m.c[2] === 'shark' || m.c[2] === 'mola') ? 0 : rn(2), m.p && m.p[5] === 'shark' ? 0 : m.p && m.p[5] === 'lion' ? 13 : 14], model: 'FISH', gx: X(gt) };
  };

  /* fin colour atlas: dorsal | anal | caudal | paired */
  function finAtlas(m, lo, skin) {
    const f = m.fin, S = lo ? 96 : 256, sd = skin.g.getImageData(0, 0, skin.W, skin.H).data, body = (x, y) => { let r = 0, g = 0, b = 0, n = 0; for (let q = -2; q <= 2; q++) { const i = ((clamp(y + q * .012, .01, .99) * skin.H | 0) * skin.W + (clamp(x + q * .006, .01, .985) * skin.W | 0)) * 4; r += sd[i]; g += sd[i + 1]; b += sd[i + 2]; n++; } return [r / n | 0, g / n | 0, b / n | 0]; }, P = new Paint(S * 4, S), g = P.g, a = f.a === undefined ? .8 : f.a, pat = f.pat || [];
    ['d', 'a', 'c', 'p'].forEach((id, i) => {
      const cc = id === 'c' && m.finC ? m.finC : f.c, x0 = i * S, gr = g.createLinearGradient(0, S, 0, 0), c0 = Paint.rgb(cc[0]), c1 = Paint.rgb(cc[1]);
      g.save(); g.beginPath(); g.rect(x0, 0, S, S); g.clip();
      gr.addColorStop(0, `rgba(${c0},${Math.min(1, a + .12)})`); gr.addColorStop(f.tipHard ? .72 : .35, `rgba(${c0},${a})`); gr.addColorStop(f.tipHard ? .78 : 1, `rgba(${c1},${a * (a > .9 ? 1 : .78)})`); g.fillStyle = gr; g.fillRect(x0, 0, S, S);
      const mine = !pat[3] || pat[3] === id;
      if (mine && pat[0] === 'bars') { g.fillStyle = pat[1]; g.globalAlpha = .88; for (let k = 0; k < pat[2]; k++) { const y = S * (1 - (k + .55) / pat[2]); g.beginPath(); for (let x = 0; x <= S; x += 4) g.lineTo(x0 + x, y + Math.sin(x / S * 14 + k) * S * .016 + (noise2(x / S * 22, k * 9) - .5) * S * .03); for (let x = S; x >= 0; x -= 4) g.lineTo(x0 + x, y + S / pat[2] * .46 + Math.sin(x / S * 13 + k * 2) * S * .016 + (noise2(x / S * 22, k * 9 + 4) - .5) * S * .03); g.fill(); } g.globalAlpha = 1; }
      if (mine && pat[0] === 'spots') { const R = rng(9 + i); g.fillStyle = pat[1]; for (let k = 0; k < pat[2]; k++) { g.beginPath(); g.ellipse(x0 + R() * S, R() * S, S * (pat[2] > 30 ? .03 : .045) * (.7 + R() * .6), S * (pat[2] > 30 ? .03 : .045) * (.7 + R() * .6), 0, 0, TAU); g.fill(); } }
      if (mine && pat[0] === 'ocelli') { g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(x0 + S * .72, S * .72, S * .15, 0, TAU); g.fill(); g.fillStyle = pat[1]; g.beginPath(); g.arc(x0 + S * .72, S * .72, S * .1, 0, TAU); g.fill(); }
      if (mine && pat[0] === 'edge') { g.fillStyle = pat[1]; g.fillRect(x0, S * .06, S, S * .2); }
      if (f.edge) { const e = g.createLinearGradient(0, S * .13, 0, S * .05); e.addColorStop(0, Paint.clear(f.edge)); e.addColorStop(1, f.edge); g.fillStyle = e; g.fillRect(x0, 0, S, S * .13); }
      /* skin and small scales creep up the fin base, so no fin looks stuck on */
      const rg = id === 'd' ? m.d : id === 'a' ? m.a : null, st = 3; if (id !== 'p' || m.p) for (let x = 0; x < S; x += st) { const s = clamp((x / S - .04) / .92), cl = id === 'c' ? body(.965, 1 - s * .9 - .05) : rg ? body(lerp(rg[0], rg[1], s), id === 'd' ? .05 : .95) : id === 'p' && m.p ? body(m.p[0] + .02, .5 - m.p[1] * .5) : null; if (!cl) continue; const hh = S * (id === 'c' ? .3 : .17) * (.55 + .9 * noise2(x / S * 26, i * 7)), e = g.createLinearGradient(0, S, 0, S - hh); e.addColorStop(0, `rgba(${cl},1)`); e.addColorStop(.35, `rgba(${cl},.8)`); e.addColorStop(1, `rgba(${cl},0)`); g.fillStyle = e; g.fillRect(x0 + x, S - hh, st + .5, hh); }
      g.restore();
    });
    return P.c;
  }
})(window.AQ);
