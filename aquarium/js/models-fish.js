/* models-fish.js — turns a fish body plan into skinned-by-shader geometry + textures.
   Space: nose at x=+.5, tail tip at x=-.5, up +y, side ±z. Vertex kinds (aA.x):
   0 body 1 median fin 2 paired fin 3 lower jaw 4 leg 5 claw 6 tentacle 7 bell 8 whisker 9 eye 10 spine 11 comb-row 13 stalk
   uv.x < -.5 → untextured (vertex colour only, uv.y = alpha) */
'use strict';
(function (A) {
  const { Geo, Paint, V, clamp, lerp, smooth, curve, rng, fbm3, noise2, mixc, TAU } = A;
  /* [t, top, bottom, width] — nose → peduncle, 1 = half of the species' max height/width */
  const BODY = {
    fusi: [[0, .06, .06, .08], [.05, .3, .26, .42], [.14, .62, .58, .74], [.3, .96, .94, 1], [.48, 1, 1, .94], [.7, .72, .74, .64], [.87, .42, .42, .34], [1, .34, .34, .16]],
    torp: [[0, .1, .1, .14], [.05, .38, .34, .5], [.15, .74, .7, .85], [.32, 1, 1, 1], [.55, .95, .95, .92], [.78, .62, .62, .58], [.92, .4, .38, .34], [1, .38, .36, .2]],
    deep: [[0, .12, .22, .22], [.035, .3, .46, .5], [.12, .66, .8, .8], [.28, 1, 1, 1], [.5, .98, .92, .9], [.72, .62, .58, .58], [.9, .26, .24, .28], [1, .22, .22, .14]],
    disc: [[0, .05, .06, .12], [.05, .24, .24, .45], [.16, .66, .62, .85], [.36, 1, .98, 1], [.58, .95, .95, .85], [.8, .52, .52, .5], [.93, .2, .2, .25], [1, .16, .16, .12]],
    disc2: [[0, .06, .08, .14], [.05, .3, .28, .5], [.16, .7, .64, .85], [.38, 1, 1, 1], [.62, .94, .94, .85], [.84, .56, .56, .45], [.95, .26, .26, .24], [1, .22, .22, .14]],
    plump: [[0, .08, .1, .14], [.05, .34, .3, .5], [.15, .66, .62, .86], [.38, 1, 1, 1], [.6, .82, .92, .85], [.82, .4, .42, .4], [1, .22, .22, .16]],
    cat: [[0, .1, .16, .4], [.05, .34, .4, .75], [.15, .78, .55, .98], [.3, 1, .6, 1], [.5, .92, .6, .85], [.75, .62, .5, .55], [1, .42, .36, .18]],
    flat: [[0, .1, .2, .5], [.04, .4, .34, .86], [.14, .9, .4, 1], [.28, 1, .42, .96], [.5, .78, .4, .68], [.75, .5, .34, .36], [1, .34, .26, .16]],
    taper: [[0, .1, .1, .2], [.05, .4, .4, .6], [.14, .78, .8, .9], [.28, 1, 1, 1], [.5, .86, .88, .8], [.75, .54, .56, .5], [1, .2, .2, .14]],
    hatchet: [[0, .16, .1, .2], [.06, .3, .34, .6], [.18, .34, 1, .9], [.34, .36, 1.5, 1], [.52, .38, 1.2, .8], [.7, .36, .6, .5], [.88, .28, .24, .3], [1, .22, .2, .16]],
    cich: [[0, .1, .1, .16], [.05, .4, .32, .5], [.15, .78, .66, .85], [.32, 1, .96, 1], [.55, .94, .9, .9], [.78, .6, .6, .55], [.92, .4, .4, .3], [1, .38, .38, .18]],
    hump: [[0, .16, .16, .2], [.035, .6, .36, .5], [.08, 1, .5, .72], [.16, 1.1, .66, .86], [.32, .98, .86, 1], [.55, .88, .84, .86], [.78, .56, .56, .5], [.92, .38, .38, .28], [1, .36, .36, .18]],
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
    long: [[0, .15], [.4, .5], [.8, 1], [1, .85]], point: [[0, .15], [.25, 1], [.5, .45], [1, .2]], thread: [[0, 1], [.08, .5], [.2, .2], [1, .12]], spiky: [[0, .6], [.3, 1], [1, .5]],
    lion: [[0, .7], [.35, 1], [1, .55]], saw: [[0, .8], [.5, 1], [1, .8]], dip: [[0, .5], [.25, .9], [.5, .5], [.7, 1], [1, .5]], shark: [[0, 0], [.55, 1], [.75, .55], [1, .06]], blade: [[0, .7], [.5, 1], [1, .75]],
  };
  const TAIL = {
    fork: a => .5 + .5 * Math.pow(a, 1.15), round: a => 1 - .22 * a * a, trunc: a => .9 + .06 * a, lyre: a => .46 + .54 * Math.pow(a, 2.6), fan: a => 1 - .1 * a * a, veil: a => 1 - .12 * a, point: a => 1 - .6 * a, point2: a => 1 - .35 * a,
    mola: () => 1,
  };

  A.fishModel = function (sp) {
    const m = sp.m, B = new Geo(), F = new Geo(), tail = m.tail, H = m.h * .5, W = m.w * .5, prof = curve(BODY[m.b]), eelish = m.b === 'eel' || m.b === 'gulper' || m.b === 'viper';
    const X = t => .5 - t * (1 - tail), nr = m.nr || (eelish ? 62 : 38), pw = eelish ? 1.12 : 1.35, half = 9, jt = m.jaw ? m.jaw[0] : .08, gap = m.jaw ? m.jaw[1] : .02, up = m.jawUp || 0, under = m.under || 0;
    const ex = m.b === 'box' ? .5 : m.b === 'bat' ? .8 : 1, yc = t => up * H * .5 * Math.pow(clamp(1 - t / (jt * 2.4)), 1.5);
    const wart = m.warts ? (x, y, z) => 1 + (fbm3(x * 14 + 5, y * 16 + 3, z * 14 + 9, 3) - .5) * .5 : null;
    const sgnp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
    const surf = (t, th) => {
      const p = prof(t), c = Math.cos(th), s = Math.sin(th); let y = (c >= 0 ? p[0] : p[1]) * H * sgnp(c, ex), z = p[2] * W * sgnp(s, ex);
      if (wart && t > .02) { const k = wart(X(t), y, z); y *= k; z *= k; } return [X(t), yc(t) + y, z];
    };
    const zAt = (t, yf) => { const p = prof(t); return p[2] * W * Math.pow(Math.max(0, 1 - Math.pow(Math.min(.98, Math.abs(yf)), 2 / ex)), ex / 2); };
    const vOf = th => .5 + .5 * Math.cos(th) * (ex < 1 ? .92 : 1);
    const tOf = i => Math.pow(i / nr, pw), pv = [X(jt), yc(jt), 0], jw = t => 1 - smooth(jt * .55, jt * 1.25, t);
    const MOUTH = '#3a0f10', LIP = m.lips || null;
    // upper half
    B.grid(nr, half, (u, v, i) => { const t = tOf(i), th = lerp(-Math.PI / 2, Math.PI / 2, v); return { p: surf(t, th), uv: [t, vOf(th)], col: '#fff' }; });
    // lower half (jaw)
    const tl = t => t + under * Math.exp(-t / (Math.max(under, .001) * 1.2));
    B.grid(nr, half, (u, v, i) => { const t = tl(tOf(i)), th = lerp(Math.PI / 2, Math.PI * 1.5, v), w = jw(t); return { p: surf(Math.min(t, 1), th), uv: [t, vOf(th)], col: '#fff', k: w > .001 ? 3 : 0, u: w, w: gap, pv }; });
    // palate and mouth floor
    const strip = (lower) => B.grid(10, 6, (u, v) => { const t0 = u * jt * 1.2, t = lower ? tl(t0) : t0, p = prof(t), z = lerp(-1, 1, v) * p[2] * W * .97, y = yc(t) + (lower ? -1 : 1) * (1 - (v * 2 - 1) ** 2) * .16 * (lower ? p[1] : p[0]) * H, skin = !lower && t < under * .92; return { p: [X(t), y, z], uv: skin ? [t, .04] : [-1, 1], col: skin ? '#fff' : MOUTH, k: lower ? 3 : 0, u: lower ? jw(t) : 0, w: gap, pv }; }, { flip: lower });
    strip(false); strip(true);
    // tail cap
    B.grid(1, half * 2, (u, v) => { const p = surf(1, v * TAU); if (u) { p[0] -= .004; p[1] = yc(1); p[2] = 0; } return { p, uv: [.995, vOf(v * TAU)], col: '#fff' }; }, { wrap: true });
    // teeth
    if (m.teeth) {
      const [n, sz] = m.teeth, R = rng(5);
      for (let i = 0; i < n; i++) for (const sd of [-1, 1]) for (const lo of [0, 1]) {
        const tt = (i + (lo ? .5 : 0) + .15) / n * jt * .92, t = lo ? tl(tt) : Math.max(tt, under * .95), p = prof(t), z = sd * p[2] * W * .93, k = sz * (.65 + R() * .6) * (1 - i / n * .35), y = yc(t);
        B.cone([X(t), y - (lo ? 1 : -1) * k * .15, z], [X(t) + k * .06, y + (lo ? 1 : -1) * k, z * 1.01], k * .2, { seg: 4, col: '#f4f1e2', uv: () => [-1, 1], k: lo ? 3 : 0, u: lo ? jw(t) : 0, w: gap, pv });
      }
    }
    if (m.fangs) for (const sd of [-1, 1]) { const t = jt * .12, p = prof(t), z = sd * p[2] * W * .7; B.cone([X(t) - .002, yc(t) - .004, z], [X(t) - m.fangs * .18, yc(t) + m.fangs, z * 1.05], m.fangs * .1, { seg: 5, col: '#f8f6ea', uv: () => [-1, 1], k: 3, u: 1, w: gap, pv }); }
    if (m.beak) for (const lo of [0, 1]) B.ball([X(.012), yc(0) + (lo ? -1 : 1) * .012 * (m.h / .35), 0], [.02, .013, .022].map(x => x * m.h / .34), { su: 6, sv: 8, col: '#f0ead8', uv: () => [-1, 1], k: lo ? 3 : 0, u: 1, w: gap, pv });
    if (LIP) { const pts = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU; pts.push(V(X(.0) + .004 + Math.cos(a * 2) * .004, yc(0) + Math.sin(a) * .024, Math.cos(a) * .062)); } B.tube(pts, () => .011, 7, { col: LIP, uv: () => [-1, 1] }); }
    // eyes
    if (m.eye) {
      const [t, ey, r, ic] = m.eye, p = prof(t), top = ey > .8;
      for (const sd of [-1, 1]) {
        const y = yc(t) + (ey >= 0 ? p[0] : p[1]) * H * (top ? .92 : ey), z = top ? sd * Math.min(p[2] * W * .5, r * 1.5) : sd * (zAt(t, ey) - r * .28), dir = top ? [.25, .35, sd] : [.18, .04, sd];
        if (top) B.ball([X(t), y - r * .2, z], r * 1.18, { col: '#fff', uv: d => [t, .9], su: 8, sv: 10 });
        B.eye([X(t), y + (top ? r * .3 : 0), z], [r, r, r * (top ? 1 : .72)], dir, { col: ic });
      }
    }
    if (m.dome) {
      F.ball([X(.13), H * .62, 0], [.125, H * .82, W * .92], { su: 14, sv: 18, uv: () => [-1, .2], col: '#cfe8ff' });
      for (const sd of [-1, 1]) { B.tube([V(X(.17), H * .5, sd * .034), V(X(.17), H * 1.02, sd * .036)], () => .026, 12, { col: '#1a2420', uv: () => [-1, 1], cap: 1 }); B.ball([X(.17), H * 1.04, sd * .036], [.027, .02, .027], { col: m.dome, uv: () => [-1, 1], g: .9, su: 8, sv: 12 }); }
    }
    // barbels
    if (m.whisk) for (let i = 0; i < m.whisk[0]; i++) {
      const sd = i & 1 ? 1 : -1, row = i >> 1, l = m.whisk[1] * (1 - row * .25), t = .015 + row * .025, p = prof(t), u2 = m.whisk[2] === 'up', b = V(X(t), yc(t) - (u2 ? .2 : .3 + row * .2) * p[1] * H, sd * p[2] * W * .8), pts = [];
      for (let j = 0; j <= 7; j++) { const f = j / 7; pts.push(V(b.x + (u2 ? l * f * .95 : l * (f * .55 - f * f * .75)), b.y + (u2 ? l * f * .35 : -l * f * .55), b.z + sd * l * f * .6)); }
      B.tube(pts, t => .0045 * (1 - t * .8) * (m.h > .2 ? 1.3 : 1), 4, { col: '#fff', uv: t => [.06, .35], k: 8, u: t => t, s: sd, w: row });
    }
    if (m.trunk) B.tube([0, .25, .5, .75, 1].map(f => V(X(0) - .012 + m.trunk * f * .5, -.006 - m.trunk * f * .75, 0)), t => .015 - .006 * t, 7, { uv: t => [.05, .5], col: '#fff', cap: 1, k: 8, u: t => t * .5 });
    if (m.snout) {
      const [ty, l] = m.snout;
      if (ty === 'tube') B.tube([0, .3, .6, 1].map(f => V(X(.05) + (l + .03) * f, yc(0) - .004 * f, 0)), t => lerp(prof(.055)[0] * H * .8, .011, Math.pow(t, .7)), 10, { uv: t => [.03 * (1 - t), .5], col: '#fff', flat: .8, cap: 1 });
      if (ty === 'paddle') B.ball([X(0) + l * .42, .012, 0], [l * .56, .008, .034], { su: 16, sv: 12, uv: d => [.05, .5 + d[1] * .5], col: '#fff', mod: d => 1 });
      if (ty === 'blade') B.grid(14, 10, (u, v) => { const a = v * TAU, r = Math.sqrt(1 - u) * (1 - u * .3); return { p: [X(.06) + (l + .04) * u, .012 + Math.cos(a) * .028 * r, Math.sin(a) * .036 * r], uv: [.04, .5 + .5 * Math.cos(a)], col: '#fff' }; }, { wrap: true, flip: true });
    }
    if (m.horns) for (const sd of [-1, 1]) { const y = prof(.12)[0] * H; B.cone([X(.12), y * .85, sd * W * .55], [X(.12) + m.horns * .8, y * .85 + m.horns * .7, sd * W * .75], .012, { seg: 6, uv: () => [.1, .9], col: '#fff' }); }
    if (m.nose) { B.ball([X(.03), yc(0) + H * .3, 0], [.045, .05, .05], { uv: () => [.1, .6], col: '#f4c0b8' }); B.ball([X(.0), yc(0) + H * .02, 0], [.034, .046, .036], { uv: () => [.1, .6], col: '#eeb0a8' }); }
    if (m.fringe) for (let i = 0; i < 22; i++) { const f = i / 21 * 2 - 1, t = Math.abs(f) * .16, sd = Math.sign(f) || 1, p = prof(t), z = sd * p[2] * W; B.tube([V(X(t), -.01, z * .96), V(X(t) + .01, -.02, z * 1.04 + sd * .006), V(X(t) + .016 + noise2(i, 3) * .014, -.034, z * 1.08 + sd * .012)], t2 => .006 * (1.1 - t2), 4, { uv: () => [.2, .6], col: '#e8d8b8', k: 8, u: t2 => t2 }); }
    if (m.spines) { const [n, l] = m.spines; for (let i = 0; i < n; i++) { const t = lerp(.1, .74, ((i * .618034) % 1)), th = (i / n) * TAU * 7.3, a = surf(t, th), nn = V(-.1, Math.cos(th) / Math.max(H, .01) * W, Math.sin(th)).normalize(), k = l * (.8 + .4 * noise2(i, 1)), pv2 = [nn.x * k, nn.y * k, nn.z * k], n0 = B.n; B.cone(a, [a[0] - k * .95, a[1] + nn.y * k * .2, a[2] + nn.z * k * .2], .005, { seg: 3, col: '#e8dcb8', uv: () => [-1, 1], k: 10, u: t2 => t2, pv: pv2 }); } }
    if (m.gills) { const [gc, gl] = m.gills; for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { const t = .19, b = V(X(t) - i * .008, prof(t)[0] * H * (.55 - i * .35), sd * prof(t)[2] * W * .85), d = V(-.55, .75 - i * .5, sd * .8).normalize(), pts = []; for (let j = 0; j <= 6; j++) { const f = j / 6; pts.push(V(b.x + d.x * gl * f, b.y + d.y * gl * f - f * f * gl * .15, b.z + d.z * gl * f)); } B.tube(pts, q => .0085 * (1 - q * .7) * (gl / .1), 5, { col: gc, uv: () => [-1, 1], k: 8, u: q => q, s: sd, w: i }); for (let j = 1; j < 7; j++) for (const e of [-1, 1]) for (let q = 0; q < 2; q++) { const a = pts[j - 1].clone().lerp(pts[j], q * .5); B.cone([a.x, a.y, a.z], [a.x - gl * .16, a.y + e * gl * .26, a.z + sd * gl * .08], .0035 * (gl / .1), { seg: 3, col: gc, uv: () => [-1, 1], k: 8, u: () => j / 6, s: sd, w: i }); } } }
    if (m.legs) m.legs.forEach(([t, l], li) => { for (const sd of [-1, 1]) { const p = prof(t), b = V(X(t), -p[1] * H * .55, sd * p[2] * W * .8), knee = V(b.x - .02 + li * .01, b.y - l * .35, b.z + sd * l * .6), foot = V(knee.x + l * .25, -p[1] * H * 1.08, knee.z + sd * l * .3), o = { uv: () => [t, .45], col: '#fff', k: 4, s: sd, w: (li * .5 + (sd > 0 ? .5 : 0)) % 1, pv: [b.x, b.y, b.z] }; B.tube([b, b.clone().lerp(knee, .5), knee, knee.clone().lerp(foot, .5), foot], q => l * (.15 - q * .07), 6, Object.assign({ cap: 1, u: q => q }, o)); for (let q = -1; q < 3; q++) B.cone([foot.x, foot.y, foot.z], [foot.x + l * .22, foot.y - .002, foot.z + (q - .5) * l * .12], l * .035, Object.assign({ seg: 4, u: () => 1 }, o)); } });
    if (m.crest) for (let i = 0; i < 9; i++) { const l = m.crest[1] * (1 - i * .07), x0 = X(.012 + i * .004), pts = []; for (let j = 0; j <= 8; j++) { const f = j / 8; pts.push(V(x0 - f * f * l * .55 + f * .01, H * .5 + f * l, 0)); } B.tube(pts, q => .0016 + (q > .9 ? .0022 : 0), 4, { col: m.crest[0], uv: () => [-1, 1], k: 1, u: q => q, w: 1.2 }); }
    if (m.lureN) {
      const ty = m.lureN, t = ty === 1 ? .02 : ty === 2 ? .12 : .16, y = prof(t)[0] * H, l = ty === 1 ? .03 : ty === 2 ? .17 : .36, pts = [];
      for (let j = 0; j <= 10; j++) { const f = j / 10; pts.push(V(X(t) + l * (ty === 3 ? f * f * .95 + f * .1 : f * .6), y * .95 + l * (ty === 3 ? Math.sin(f * 2.2) * .62 : f * .8), 0)); }
      const c = ty === 3 ? '#3a3230' : '#c88a4a'; B.tube(pts, q => .0065 - q * .003, 5, { col: c, uv: () => [-1, 1], k: 8, u: q => q * q, w: .4 });
      const e = pts[10]; B.ball([e.x, e.y, 0], ty === 3 ? .026 : .013, { col: ty === 3 ? m.lureG : '#ffd8c0', uv: () => [-1, 1], g: ty === 3 ? 3 : 0, k: 8, u: 1, w: .4, su: 8, sv: 10 });
      if (ty === 3) for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; B.cone([e.x, e.y, 0], [e.x + .03 + Math.cos(a) * .012, e.y + Math.sin(a) * .035, Math.cos(a * 1.3) * .03], .003, { seg: 3, col: m.lureG, uv: () => [-1, 1], g: q => 2 * q, k: 8, u: () => 1, w: .4 }); }
      if (ty === 2) for (let i = 0; i < 6; i++) B.cone([e.x, e.y, 0], [e.x + .02 * Math.cos(i), e.y + .024 * Math.sin(i * 2), .02 * Math.sin(i * 1.7)], .005, { seg: 3, col: '#ffe8d8', uv: () => [-1, 1], k: 8, u: () => 1, w: .4 });
    }
    if (m.sucker) { const n0 = 14; B.grid(5, 16, (u, v) => { const a = v * TAU, r = W * (1.15 - u * .9); return { p: [X(0) + .012 - u * .035, Math.cos(a) * r, Math.sin(a) * r], uv: [-1, 1], col: u < .2 ? '#a8785a' : mixc('#c8604a', '#30100c', u) }; }, { wrap: true, flip: false }); for (let q = 1; q < 4; q++) for (let i = 0; i < n0; i++) { const a = i / n0 * TAU + q * .2, r = W * (1.05 - q * .24); B.cone([X(0) + .008 - q * .008, Math.cos(a) * r, Math.sin(a) * r], [X(0) + .02 - q * .008, Math.cos(a) * r * .7, Math.sin(a) * r * .7], .0035, { seg: 3, col: '#f0c860', uv: () => [-1, 1] }); } }

    /* fins → F, textured from a 4-cell atlas */
    const cell = (c, s, r) => [(c + .04 + clamp(s) * .92) / 4, .02 + clamp(r) * .96];
    const floppy = l => clamp(l * 3.2, .12, 1.3);
    const median = (f, sg, c) => {
      if (!f) return; const [t0, t1, h, sw, sh] = f, fn = curve(FIN[sh] || FIN.sail), sp2 = sh === 'spiky' ? 9 : sh === 'lion' ? 11 : sh === 'saw' ? 10 : 0, nu = sp2 ? sp2 * 6 : 18;
      F.grid(nu, 6, (s, r) => {
        const t = lerp(t0, t1, s), p = prof(t); let k = fn(s)[0]; if (sp2) { const q = (s * sp2) % 1, tr = 1 - Math.abs(q * 2 - 1); k *= sh === 'lion' ? .16 + .84 * tr ** 2.2 : sh === 'saw' ? .15 + .85 * (1 - q) : .66 + .34 * tr; }
        const y0 = yc(t) + sg * (sg > 0 ? p[0] : p[1]) * H * .95;
        return { p: [X(t) - sw * Math.pow(r, 1.35) * (.45 + s * .75), y0 + sg * h * k * r * (sh === 'long' || sh === 'point' ? 1 - .15 * r : 1), 0], uv: cell(c, s, r), col: '#fff', k: 1, u: r, w: floppy(h * k + sw * .4) * (sh === 'shark' || sh === 'spiky' || sh === 'blade' ? .12 : 1) };
      });
    };
    median(m.d, 1, 0); median(m.d2, 1, 0); median(m.a, -1, 1);
    if (m.flapV) { /* mola / trigger: median fins do the propulsion */ }
    if (m.c) {
      const [l, spr, sh] = m.c, p = prof(1), ph0 = p[0] * H * .92, soft = floppy(l) * (sh === 'veil' ? 1.5 : sh === 'shark' ? .15 : .8), fn = TAIL[sh] || TAIL.round;
      F.grid(sh === 'mola' ? 24 : 22, 7, (s, r) => {
        const a = s * 2 - 1; if (sh === 'mola') return { p: [X(1) + .01 - (l + .02 * Math.cos(s * 40)) * r, lerp(-ph0, ph0, s), 0], uv: cell(2, s, r), col: '#fff', k: 1, u: r * .3, w: .2 };
        let L = fn(Math.abs(a)), ang = a * spr;
        if (sh === 'shark') { L = a > 0 ? lerp(.34, 1.12, Math.pow(a, .85)) : lerp(.34, .62, Math.pow(-a, 1.2)); ang = a > 0 ? lerp(0, .62 * (spr / .85 + .1), a) : lerp(0, -.98, -a); }
        const d = l * L * r, y = yc(1) + a * ph0 * (1 - r * .15) + Math.sin(ang) * d - (sh === 'veil' ? r * r * l * .18 : 0);
        return { p: [X(1) + .006 - Math.cos(ang) * d, y, sh === 'veil' ? Math.sin(s * 14) * r * r * .035 : 0], uv: cell(2, s, r), col: '#fff', k: 1, u: r, w: soft };
      });
    }
    const paired = (f, c, pelvic) => {
      if (!f) return; let [t, yf, l, wd, spl, ty] = pelvic ? [f[0], -.86, f[1], f[1] * .5, .45, f[2]] : f; const p = prof(t); if (pelvic === undefined && ty === undefined) ty = '';
      const y0 = yc(t) + yf * (yf > 0 ? p[0] : p[1]) * H, z0 = pelvic ? p[2] * W * .32 : zAt(t, yf) * .96;
      for (const sd of [-1, 1]) {
        const o = { k: 2, s: sd, pv: [X(t), y0, sd * z0] };
        if (ty === 'thread') { const pts = []; for (let j = 0; j <= 9; j++) { const q = j / 9; pts.push(V(X(t) - l * q * (pelvic ? .62 : .85), y0 - l * q * (pelvic ? .8 : .35), sd * (z0 + l * q * .16))); } B.tube(pts, q => .0042 * (1 - q * .75) * (l > .3 ? 1 : 1.2), 4, { uv: () => [-1, 1], col: m.fin.c[0], k: 8, u: q => q, s: sd, w: 1 }); continue; }
        const shark = ty === 'shark', lion = ty === 'lion', nu = lion ? 60 : 12, D = shark ? V(-.62, -.28, sd * spl) : pelvic ? V(-.75, -.72, sd * spl) : V(-1, -.18, sd * spl);
        D.normalize(); const Wx = shark ? V(-1, 0, 0) : pelvic ? V(-.55, .55, sd * .1) : V(.12, 1, sd * .22 * spl);
        F.grid(nu, lion ? 12 : 8, (s, r) => {
          const a = s * 2 - 1; let q, wv;
          if (lion) { const tr = 1 - Math.abs(((s * 10) % 1) * 2 - 1), ang = a * 1.05, L = l * (.72 + .28 * Math.cos(a * 1.4)) * (r < .45 ? 1 : lerp(1, .5 + .5 * tr ** 2, (r - .45) / .55)), d = L * r; q = [Math.cos(ang) * d, Math.sin(ang) * d]; wv = .6; }
          else if (shark) { const wdt = wd * (1 - r * .82); q = [l * r, (s - .18) * wdt + r * l * .12]; wv = .15; }
          else { const wdt = wd * (.32 + .9 * Math.sin(Math.min(1, r * .75 + .12) * Math.PI * .72)) * (1 - .25 * r * r); q = [l * r * (1 - .24 * a * a), a * .5 * wdt]; wv = .8; }
          return Object.assign({ p: [X(t) + D.x * q[0] + Wx.x * q[1], y0 + D.y * q[0] + Wx.y * q[1], sd * z0 + D.z * q[0] + Wx.z * q[1]], uv: cell(3, s, r), col: '#fff', u: r, w: wv }, o);
        }, { flip: sd > 0 });
      }
    };
    if (m.p !== null) paired(m.p || [.27, -.35, .15, .1, .75], 3); paired(m.v, 3, true);

    /* skins */
    const px = A.paintLo ? 256 : (sp.len || 1) >= 1.6 ? 1024 : 512, P = new Paint(px, px >> 1); m.paint(P);
    if (m.gillN) for (let i = 0; i < m.gillN; i++) P.curveLine([[.2 + i * .018, .4], [.208 + i * .018, .52], [.2 + i * .018, .66]], 'rgba(20,16,12,.65)', .0025);
    if (!LIP && !m.sucker) P.curveLine([[0, .5], [jt * .5, .505], [jt * .95, .5]], 'rgba(20,8,8,.55)', .004);
    return { body: B.build(), fins: F.n ? F.build(false) : null, map: P.c, emis: P._e ? P._e.c : null, finMap: finAtlas(m), finSolid: (m.fin.a || .8) >= .9, model: 'FISH' };
  };

  /* fin atlas: dorsal | anal | caudal | paired */
  function finAtlas(m) {
    const f = m.fin, S = A.paintLo ? 72 : 160, P = new Paint(S * 4, S), g = P.g, a = f.a === undefined ? .8 : f.a, pat = f.pat || [];
    ['d', 'a', 'c', 'p'].forEach((id, i) => {
      const cc = id === 'c' && m.finC ? m.finC : f.c, x0 = i * S, gr = g.createLinearGradient(0, S, 0, 0), c0 = Paint.rgb(cc[0]), c1 = Paint.rgb(cc[1]);
      g.save(); g.beginPath(); g.rect(x0, 0, S, S); g.clip();
      gr.addColorStop(0, `rgba(${c0},${Math.min(1, a + .12)})`); gr.addColorStop(f.tipHard ? .72 : .35, `rgba(${c0},${a})`); gr.addColorStop(f.tipHard ? .78 : 1, `rgba(${c1},${a * (a > .9 ? 1 : .72)})`); g.fillStyle = gr; g.fillRect(x0, 0, S, S);
      const mine = !pat[3] || pat[3] === id;
      if (mine && pat[0] === 'bars') { g.fillStyle = pat[1]; g.globalAlpha = .88; for (let k = 0; k < pat[2]; k++) { const y = S * (1 - (k + .55) / pat[2]); g.beginPath(); for (let x = 0; x <= S; x += 4) g.lineTo(x0 + x, y + Math.sin(x * .09 + k) * 2.5); for (let x = S; x >= 0; x -= 4) g.lineTo(x0 + x, y + S / pat[2] * .46 + Math.sin(x * .08 + k * 2) * 2.5); g.fill(); } g.globalAlpha = 1; }
      if (mine && pat[0] === 'spots') { const R = rng(9 + i); g.fillStyle = pat[1]; for (let k = 0; k < pat[2]; k++) { g.beginPath(); g.arc(x0 + R() * S, R() * S, S * (pat[2] > 30 ? .03 : .045) * (.7 + R() * .6), 0, TAU); g.fill(); } }
      if (mine && pat[0] === 'ocelli') { g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(x0 + S * .72, S * .72, S * .15, 0, TAU); g.fill(); g.fillStyle = pat[1]; g.beginPath(); g.arc(x0 + S * .72, S * .72, S * .1, 0, TAU); g.fill(); }
      if (mine && pat[0] === 'edge') { g.fillStyle = pat[1]; g.fillRect(x0, S * .06, S, S * .2); }
      if (f.edge) { g.fillStyle = f.edge; g.globalAlpha = .9; g.fillRect(x0, 0, S, S * .07); g.globalAlpha = 1; }
      // rays
      const n = id === 'c' ? 20 : 15; for (let k = 0; k <= n; k++) { const x = x0 + (k + .5) / n * S; g.strokeStyle = 'rgba(0,0,0,.24)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, S); g.lineTo(x, 0); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 1.6, S); g.lineTo(x + 1.6, 0); g.stroke(); }
      if (a < .97) { g.globalCompositeOperation = 'destination-out'; const e = g.createLinearGradient(0, 0, 0, S * .22); e.addColorStop(0, 'rgba(0,0,0,.55)'); e.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = e; g.fillRect(x0, 0, S, S * .22); for (let k = 0; k < n; k++) { g.fillStyle = `rgba(0,0,0,${.16 * (1 - a) + .06})`; g.fillRect(x0 + (k + .75) / n * S, 0, S / n * .55, S * .9); } g.globalCompositeOperation = 'source-over'; }
      g.restore();
    });
    return P.c;
  }
})(window.AQ);
