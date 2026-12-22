/* models-other.js — crustaceans, cephalopods, jellies, echinoderms, rays, turtles …
   Crawlers stand on y=0. Sessile animals grow up from y=0. Everything is ~1 unit long, nose +x. */
'use strict';
(function (A) {
  const { Geo, Paint, V, clamp, lerp, smooth, rng, fbm3, noise2, noise3, mixc, TAU, col } = A;
  const N = o => Object.assign({ uv: () => [-1, 1] }, o);                       // untextured opaque
  const G = (a, o) => Object.assign({ uv: () => [-1, a] }, o);                   // untextured translucent
  const seg = (a, b, n = 4) => Array.from({ length: n + 1 }, (_, i) => a.clone().lerp(b, i / n));
  const path = (...p) => { const c = new THREE.CatmullRomCurve3(p.map(q => V(...q))); return n => c.getPoints(n); };
  const fan = (g, base, dir, l, w, c, o = {}) => { const d = V(...dir).normalize(), up = V(...(o.up || [0, 0, 1])); g.grid(5, 6, (r, s) => { const a = (s - .5) * w, q = l * r * (1 - .3 * (s * 2 - 1) ** 2); return Object.assign({ p: [base[0] + d.x * q * Math.cos(a) + up.x * q * Math.sin(a), base[1] + d.y * q * Math.cos(a) + up.y * q * Math.sin(a), base[2] + d.z * q * Math.cos(a) + up.z * q * Math.sin(a)], uv: [-1, 1], col: typeof c === 'function' ? c(r, s) : c, u: r }, o); }); g.grid(5, 6, (r, s) => { const a = (s - .5) * w, q = l * r * (1 - .3 * (s * 2 - 1) ** 2); return Object.assign({ p: [base[0] + d.x * q * Math.cos(a) + up.x * q * Math.sin(a), base[1] + d.y * q * Math.cos(a) + up.y * q * Math.sin(a) - .001, base[2] + d.z * q * Math.cos(a) + up.z * q * Math.sin(a)], uv: [-1, 1], col: typeof c === 'function' ? c(r, s) : c, u: r }, o); }, { flip: true }); };
  const stalkEye = (g, p, r, c, dir, sc) => { g.tube(seg(V(p[0] - dir[0] * r * 2.6, p[1] - dir[1] * r * 2.6, p[2] - dir[2] * r * 2.6), V(...p), 3), () => r * .5, 6, N({ col: sc || c })); g.eye(p, r, dir, { col: c }); };

  /* walking leg: hip → knee → foot */
  const leg = (g, hip, sd, out, fwd, up, r, c, w, tip) => {
    const k = V(hip[0] + fwd * .5, hip[1] + up, sd * (Math.abs(hip[2]) + out * .55)), f = V(hip[0] + fwd, 0, sd * (Math.abs(hip[2]) + out)), h = V(hip[0], hip[1], sd * Math.abs(hip[2])), m = k.clone().lerp(f, .45).add(V(0, up * .18, 0));
    g.tube(new THREE.CatmullRomCurve3([h, k, m, f]).getPoints(8), t => r * (1 - t * .78) * (1 + .18 * Math.sin(t * 19)), 5, N({ col: tip ? t => (Math.sin(t * 16) > .1 ? c : tip) : c, k: 4, u: t => t, s: sd, w, pv: [h.x, h.y, h.z] }));
  };
  /* pincer arm */
  const claw = (g, sh, sd, S, c, o = {}) => {
    const e = V(sh[0] + .1 * S + .03, sh[1] + .03, sd * (sh[2] + .09 * S)), w = V(e.x + .1 * S, e.y - .01, sd * (sh[2] + .045 * S)), at = { k: 5, s: sd, w: o.w || 0, pv: [sh[0], sh[1], sd * sh[2]] }, c2 = o.c2 || c;
    g.tube(new THREE.CatmullRomCurve3([V(sh[0], sh[1], sd * sh[2]), e, w]).getPoints(7), t => .022 * S * (1 + t * .35), 7, N(Object.assign({ col: c, u: 0 }, at)));
    const P = [w.x + .085 * S, w.y + .005, w.z - sd * .015 * S]; g.ball(P, [.1 * S, .048 * S, .06 * S], N(Object.assign({ col: (d) => mixc(c, c2, clamp(d[1] * .6 + .5)), u: 0, su: 12, sv: 14 }, at)));
    for (const f of [0, 1]) { const q = [P[0] + .06 * S, P[1], P[2] + sd * (f ? -.032 : .026) * S], pts = [0, .33, .66, 1].map(t => V(q[0] + .125 * S * t, q[1], q[2] + sd * S * (f ? .045 * t * t - .02 * Math.sin(t * 3) : -.03 * t * t + .016 * Math.sin(t * 3)))); g.tube(pts, t => .024 * S * (1 - t * .85), 6, N(Object.assign({ col: t => mixc(c2, o.tip || '#f0e0c8', t * t), u: f ? 1 : -1 }, at))); }
  };
  const antenna = (g, b, sd, l, r, c, up = .35, curl = .4) => { const pts = []; for (let i = 0; i <= 12; i++) { const f = i / 12; pts.push(V(b[0] + l * f * (1 - f * curl * .6), b[1] + l * up * Math.sin(f * 2.2), sd * (Math.abs(b[2]) + l * f * f * curl))); } g.tube(pts, t => r * (1 - t * .85), 4, N({ col: c, k: 8, u: t => t, s: sd, w: .8 })); };
  const speck = (c1, c2, sc = 16, th = .5, sh = 6) => (x, y, z) => mixc(c1, c2, clamp((fbm3(x * sc + 9, y * sc + 4, z * sc + 7, 3) - th) * sh + .5));

  /* overlapping armour plates along x (abdomen) */
  const plates = (g, x0, x1, n, y, r, colr, o = {}) => { const m = 9; g.grid(n * m, 22, (u, v, i) => { const q = u * n, k = Math.min(n - 1, Math.floor(q - 1e-6 < 0 ? 0 : q - 1e-6)), f = q - k, a = v * TAU, R = r(u) * (.9 + .13 * Math.pow(f, .55) - (f > .93 ? .1 : 0)), c = Math.cos(a), s = Math.sin(a), low = c < -.25 ? .72 : 1; return { p: [lerp(x0, x1, u), y + c * R * (o.vy || .74) * low + Math.sin(u * 2.4) * (o.arch || 0), s * R], uv: [-1, 1], col: colr(k, f, a, u), k: 12, u, w: 0, pv: [x0, y, 0] }; }, { wrap: true }); };
  const M = A.MODELS = {
    crab(m) {
      const g = new Geo(), bs = m.bodyS || .62, h = m.long ? .3 : .17, L = m.legL || 1, W = .25 * m.w * bs / .62, Lx = .19 * bs / .62, sp = speck(m.body[0], m.body[1], m.maze ? 26 : 18, m.maze ? .5 : .56, m.maze ? 30 : 7);
      g.ball([0, h, 0], [Lx, .085 * bs / .62, W], N({ su: 18, sv: 28, mod: (d) => { const a = Math.atan2(d[2], d[0]), sq = 1 + .1 * Math.cos(a * 4 + Math.PI) + (d[0] > .3 ? .035 * Math.sin(a * 34) : 0); return sq * (1 + (noise3(d[0] * 4 + 3, d[1] * 4, d[2] * 4) - .5) * .1); }, col: d => d[1] < -.15 ? mixc(m.body[1], '#fff0d8', .5) : sp(d[0] * .3, d[1] * .3, d[2] * .3) }));
      for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) leg(g, [Lx * (.42 - i * .32), h - .015, W * .82], sd, (.27 - Math.abs(i - 1.3) * .02) * L, (.13 - i * .1) * L, (m.long ? .16 : .1) * Math.sqrt(L), .02 * (m.long ? .8 : 1), m.leg, (i * .25 + (sd > 0 ? .5 : 0)) % 1, m.band);
      [-1, 1].forEach((sd, i) => claw(g, [Lx * .72, h - .015, W * .62], sd, m.clawS[i] * (m.long ? 1.9 : 1), m.claw, { w: i, c2: mixc(m.claw, '#fff', .25) }));
      for (const sd of [-1, 1]) stalkEye(g, [Lx * .95, h + (m.eyeS || .06) + .03, sd * W * .28], .022, '#0a0a0a', [.3, .9, sd * .15], m.leg);
      if (m.pom) for (const sd of [-1, 1]) { const c = [.27, h + .02, sd * .2]; for (let i = 0; i < 46; i++) { const a = i * 2.4, y = 1 - i / 46 * 1.4, r = Math.sqrt(1 - Math.min(1, y * y)); g.cone(c, [c[0] + Math.cos(a) * r * .09, c[1] + y * .085, c[2] + Math.sin(a) * r * .09], .012, N({ seg: 4, col: t => mixc('#c8e8c0', '#ff9ad8', t), k: 5, s: sd, w: 0, pv: [Lx * .72, h, sd * W * .62] })); } }
      return { body: g.build(), model: 'CRUST', rough: .42 };
    },
    shrimp(m) {
      const g = new Geo(), [c1, c2] = m.body, st = m.stripe, h = .15, sp = m.blot ? speck('#fbf4ee', m.blot[0], 11, .54, 40) : null, sp2 = m.blot && speck('#fbf4ee', m.blot[1], 9, .6, 40);
      const spine = path([.24, h + .02, 0], [.12, h + .035, 0], [0, h + .05, 0], [-.12, h + .055, 0], [-.24, h + .02, 0], [-.33, h - .04, 0], [-.39, h - .075, 0])(30);
      const bc = (t, a) => sp ? (noise2(t * 4, 9) > .5 ? sp : sp2)(t * 1.2, Math.cos(a) * .06, Math.sin(a) * .06) : st ? (m.snap ? (Math.sin(t * 34) > .2 ? c2 : c1) : Math.abs(a / TAU - .5) > .44 ? st : Math.abs(a / TAU - .5) > .3 ? c2 : c1) : mixc(c1, c2, clamp(noise2(t * 30, a * 2) * 1.2 - .1));
      g.tube(spine, t => .062 * Math.pow(Math.sin(Math.min(1, t * 2.6 + .18) * 1.57), .8) * (1 - Math.pow(t, 2.2) * .72) * (1 + (t > .38 ? .06 * Math.sin(t * 58) : 0)), 14, N({ col: bc, flat: .82, cap: 1 }));
      g.cone([.22, h + .05, 0], [.37, h + .085, 0], .012, N({ seg: 5, col: c2 }));
      for (const sd of [-1, 1]) {
        stalkEye(g, [.27, h + .055, sd * .045], .017, '#0c0808', [.4, .3, sd], c1);
        for (let i = 0; i < 4; i++) leg(g, [.17 - i * .055, h - .03, .03], sd, .085, .07 - i * .05, .03, .0075, st && !m.snap ? '#fbf6ee' : c1, (i * .27 + (sd > 0 ? .5 : 0)) % 1);
        for (let i = 0; i < 5; i++) { const x = -.02 - i * .06, y = h + .0 - (i > 2 ? (i - 2) * .02 : 0); fan(g, [x, y, sd * .022], [-.35, -1, sd * .25], .062, .9, mixc(c1, '#fff', .35), { k: 7, s: sd, w: i * .16, pv: [x, y, sd * .022], up: [1, 0, 0] }); }
        fan(g, [-.38, h - .07, sd * .008], [-1, -.12, sd * .42], .12, 1, (r) => mixc(c1, st && !m.snap ? '#fff' : c2, r > .6 ? 1 : 0), { up: [0, 0, 1] });
        antenna(g, [.26, h + .035, .02], sd, .5 * (m.antL || .7), .0038, m.ant || c2, .5, .7); antenna(g, [.26, h + .045, .014], sd, .34 * (m.antL || .7), .003, m.ant || c2, 1.1, .35);
        if (m.paddle) for (const f of [0, 1]) fan(g, [.27, h - .02 + f * .02, sd * .05], [.7, .1 + f * .4, sd * .7], .15, 1.8, (r, s) => mixc('#fbf4ee', m.blot[f], clamp((noise2(r * 5 + f, s * 6) - .45) * 14)), { up: [0, 1, 0], k: 5, s: sd, pv: [.2, h, sd * .03] });
      }
      claw(g, [.2, h - .02, .035], 1, m.snap ? 1.35 : .38, c1, { c2 }); claw(g, [.2, h - .02, .035], -1, .38, c1, { c2 });
      return { body: g.build(), model: 'CRUST', rough: .3, sheen: .4 };
    },
    lobster(m) {
      const g = new Geo(), [c1, c2] = m.body, h = .115, sp = speck(c1, c2, 22, .5, 6);
      const car = path([.3, h + .01, 0], [.2, h + .025, 0], [.05, h + .03, 0], [-.05, h + .02, 0])(20);
      g.tube(car, t => .078 * Math.pow(Math.sin(Math.min(1, t * 1.6 + .14) * 1.57), .9) * (t > .93 ? .9 : 1) * (Math.abs(t - .55) < .03 ? .93 : 1), 18, N({ col: (t, a) => mixc(sp(t * .4, Math.cos(a) * .07, Math.sin(a) * .07), '#e8c8a0', clamp((Math.abs(a / TAU - .5) < .16 ? .55 : 0))), cap: 1, flat: .92 }));
      plates(g, -.03, -.35, 6, h + .012, t => .074 - t * .03, (k, f, a, u) => Math.cos(a) < -.35 ? mixc(c1, '#f0d8b8', .6) : m.band && f > .72 && f < .9 ? m.band : f > .9 ? mixc(c2, '#000', .4) : sp(u * .4, Math.cos(a) * .07, Math.sin(a) * .07), { vy: .84, arch: .012 });
      const tx = -.345; for (const [z, a] of [[0, 0], [.03, .5], [-.03, -.5], [.045, .95], [-.045, -.95]]) fan(g, [tx, h - .02, z * .6], [-1, -.1, a], .13, .75, r => m.band && r > .75 ? m.band : mixc(c1, c2, r), { up: [0, 0, 1], k: 12, u: 1, w: tx, pv: [-.05, h, 0] });
      for (const sd of [-1, 1]) {
        for (let i = 0; i < 4; i++) leg(g, [.17 - i * .06, h - .035, .05], sd, .19, .1 - i * .075, .055, .0125, m.leg || mixc(c1, c2, .4), (i * .25 + (sd > 0 ? .5 : 0)) % 1, m.leg ? c2 : null);
        if (m.claw) claw(g, [.23, h - .015, .045], sd, m.claw * (sd > 0 ? 1.12 : .98), c1, { c2, tip: '#f0b090' });
        stalkEye(g, [.305, h + .055, sd * .038], .015, '#0a0808', [.6, .3, sd], c2);
        antenna(g, [.3, h + .015, .035], sd, .62 * (m.antL || 1), m.antR || .0055, m.leg || c2, .42, .45); antenna(g, [.31, h + .03, .015], sd, .2, .003, c2, .8, .3);
        for (let i = 0; i < 4; i++) fan(g, [-.08 - i * .055, h - .04, sd * .025], [-.4, -1, sd * .3], .05, .8, mixc(c1, '#fff', .3), { k: 7, s: sd, w: i * .2, pv: [-.08 - i * .055, h - .04, sd * .025], up: [1, 0, 0] });
      }
      if (m.spikes) for (let i = 0; i < 60; i++) { const t = (i * .618) % 1, a = (noise2(i, 5) - .5) * 3.4, x = lerp(.27, -.04, t), r = .074; g.cone([x, h + .028 + Math.cos(a) * r * .95, Math.sin(a) * r], [x + .02, h + .028 + Math.cos(a) * r * (1.2 + .14 * m.spikes), Math.sin(a) * r * (1.2 + .1 * m.spikes)], .006, N({ seg: 4, col: m.band || '#e8a070' })); }
      if (m.spikes >= 1) for (const sd of [-1, 1]) g.cone([.28, h + .06, sd * .03], [.37, h + .12, sd * .045], .013, N({ seg: 5, col: m.band || c2 }));
      return { body: g.build(), model: 'CRUST', rough: .36 };
    },
    mantis(m) {
      const g = new Geo(), bd = m.body || ['#1c7a4a', '#0e5a6a'], lg = m.leg || '#e8402a', tail = m.tail || ['#d8301e', '#1a5ad8'], club = m.club || '#ff6a2a', h = .12, sp = !!m.spear;
      // segmented abdomen
      plates(g, .09, -.41, 8, h + .012, t => (sp ? .06 : .068) + .022 * Math.sin(t * 2.5), (k, f, a, u) => { const under = Math.cos(a) < -.3; if (sp) return under ? '#f4ead0' : f > .45 ? bd[1] : bd[0]; if (under) return '#f2b888'; if (f > .88) return '#ff6a2a'; if (f > .74) return '#0a2418'; const n2 = noise2(k * 3 + f * 5, Math.sin(a) * 4 + 9); return mixc(mixc('#2a9a4a', '#0f6a72', u * .8 + .1), '#b8d048', clamp(n2 * 2 - 1.05) + clamp(Math.abs(Math.sin(a)) - .82) * 3); }, { arch: .022 });
      // carapace shield & head
      g.ball([.135, h + .03, 0], [.085, .055, .062], N({ su: 14, sv: 20, mod: d => d[0] < 0 ? 1 : 1 - .12 * d[0], col: d => sp ? mixc(bd[0], bd[1], clamp(Math.sin(d[0] * 9) * 3)) : mixc('#2f8a4a', '#d8dc70', clamp((noise3(d[0] * 7, d[1] * 7 + 2, d[2] * 7) - .5) * 5 + .15)) }));
      g.ball([.215, h + .035, 0], [.04, .036, .036], N({ su: 10, sv: 14, col: sp ? bd[0] : '#2a7a5a' }));
      const tx = -.42; g.ball([tx, h + .012, 0], [.055, .036, .07], N({ col: d => mixc(tail[0], sp ? tail[1] : '#e8a02a', clamp(d[0] + .6 + Math.abs(d[2]) * .3)), k: 12, u: 1, w: tx, pv: [.04, h, 0] }));
      for (const sd of [-1, 1]) for (const q of [0, 1]) fan(g, [tx + .005, h - .012, sd * .035], [-1, -.1, sd * (.45 + q * .75)], .13 - q * .015, .7, r => r > .8 ? '#e8302a' : mixc(tail[0], tail[1], r > .35 ? 1 : 0), { up: [0, 0, 1], k: 12, u: 1, w: tx, pv: [.04, h, 0] });
      for (const sd of [-1, 1]) {
        // compound eyes: tilted capsules with mid-band
        const e = [.268, h + .098, sd * .046]; g.tube(seg(V(.225, h + .055, sd * .022), V(e[0], e[1] - .01, e[2]), 3), () => .011, 7, N({ col: sp ? '#d8c080' : '#3a8ad8' }));
        g.ball(e, [.024, .032, .026], N({ su: 14, sv: 16, col: d => { const b = Math.abs(d[1] * .8 + d[2] * sd * .45); return b < .09 ? '#1a0c18' : b < .2 ? (sp ? '#e8f0d0' : '#ff9ad0') : Math.abs(d[2] * sd - .5) < .13 && d[0] > .2 ? '#0a0a0c' : sp ? '#7ad8b0' : '#b89ae8'; }, k: 8, u: .6, s: sd, w: .25, g: .06 }));
        // antennal scales — leopard-spotted paddles
        fan(g, [.225, h + .01, sd * .035], [.62, .12, sd * .8], .14, 1.1, (r, s) => sp ? mixc('#f0e0a8', '#4a3a24', r > .8 ? 1 : 0) : mixc('#f4e8c8', '#5a2a1a', noise2(r * 7 + 3, s * 8) > .56 ? 1 : 0), { up: [0, 1, 0], k: 8, s: sd, w: .3 });
        antenna(g, [.24, h + .03, .015], sd, .32, .0045, sp ? '#d8b870' : '#d82a4a', .9, .35); antenna(g, [.24, h + .04, .01], sd, .25, .004, sp ? '#d8b870' : '#d82a4a', 1.4, .5);
        // raptorial strike arm, folded like a mantis
        const s0 = V(.17, h + .005, sd * .048), o = { k: 5, s: sd, w: 0, u: 0, pv: [s0.x, s0.y, s0.z] };
        if (sp) { g.tube([s0, V(.27, h - .03, sd * .062), V(.35, h + .02, sd * .06)], t => .02 - t * .004, 8, N(Object.assign({ col: club }, o))); g.tube([V(.35, h + .022, sd * .06), V(.3, h + .062, sd * .062), V(.2, h + .07, sd * .064)], t => .011 * (1.05 - t), 6, N(Object.assign({}, o, { col: '#f8f0d8', u: 2 }))); for (let i = 0; i < 7; i++) { const f = i / 7, b = V(.35, h + .022, sd * .06).lerp(V(.2, h + .07, sd * .064), f); g.cone([b.x, b.y, b.z], [b.x + .01, b.y - .042 * (1 - f * .5), b.z], .005, N(Object.assign({}, o, { seg: 3, col: '#fff', u: 2 }))); } }
        else { g.tube([s0, V(.225, h - .035, sd * .07), V(.292, h - .022, sd * .068)], t => .021 + .007 * Math.sin(t * 3), 9, N(Object.assign({}, o, { col: t => mixc('#e8d8a0', club, clamp(t * 2.2)) }))); g.ball([.262, h + .012, sd * .07], [.056, .031, .029], N(Object.assign({}, o, { su: 12, sv: 14, u: 2, col: d => mixc(club, d[0] < -.2 ? '#f8f0e0' : '#d8281a', clamp(Math.abs(d[0]) * 1.2 - .2)) }))); g.ball([.31, h - .008, sd * .07], [.024, .026, .023], N(Object.assign({}, o, { u: 2, col: '#fff0dc' }))); }
        for (let i = 0; i < 3; i++) leg(g, [.075 - i * .035, h - .03, .04], sd, .15, .06 - i * .06, .035, .011, lg, (i * .33 + (sd > 0 ? .5 : 0)) % 1);
        for (let i = 0; i < 5; i++) { const x = -.05 - i * .055; fan(g, [x, h - .035, sd * .035], [-.3, -1, sd * .35], .062, 1, r => mixc(lg, '#ffb08a', r), { k: 7, s: sd, w: i * .17, pv: [x, h - .035, sd * .035], up: [1, 0, 0] }); }
      }
      return { body: g.build(), model: 'CRUST', rough: .28, sheen: .8 };
    },
    hermit(m) {
      const g = new Geo(), [c1, c2] = m.body, h = .13, sp = speck(c1, c2, 30, .6, 30);
      shell(g, [-.12, .24, 0], .25, 2.8, m.shell, 1.15, -.5, 0);
      g.ball([.16, h + .02, 0], [.12, .05, .06], N({ su: 12, sv: 16, col: d => sp(d[0] * .1, d[1] * .1, d[2] * .1) }));
      for (const sd of [-1, 1]) { for (let i = 0; i < 2; i++) leg(g, [.17 - i * .06, h, .05], sd, .24, .16 - i * .12, .11, .024, c1, (i * .5 + (sd > 0 ? .25 : 0)) % 1, c2); claw(g, [.22, h, .04], sd, sd > 0 ? .75 : 1.05, c1, { c2: c1 }); stalkEye(g, [.27, h + .12, sd * .035], .016, '#1a3a5a', [.4, .9, sd * .2], c2); antenna(g, [.25, h + .04, .02], sd, .4, .004, '#ff9a5a', .5, .6); }
      return { body: g.build(), model: 'CRUST', rough: .5 };
    },
    isopod(m) {
      const g = new Geo(), [c1, c2] = m.body, h = .11, n = 12;
      for (let i = 0; i < n; i++) { const f = i / (n - 1), x = .34 - f * .66, w = .19 * Math.pow(Math.sin(clamp(f * .82 + .14) * Math.PI), .55); g.ball([x, h + .02, 0], [.05, .1 * Math.pow(Math.sin(clamp(f * .8 + .15) * Math.PI), .6), w], N({ su: 14, sv: 22, mod: d => d[1] < 0 ? .55 : 1, col: d => d[0] < -.55 ? mixc(c1, '#5a4a48', .55) : d[1] < -.2 ? '#f0e4dc' : mixc(c1, c2, clamp(noise3(d[0] * 4 + i, d[1] * 4, d[2] * 6) + .1)) })); }
      for (const sd of [-1, 1]) { g.ball([.33, h + .035, sd * .075], [.032, .03, .04], N({ su: 8, sv: 12, col: d => mixc('#d8e8d0', '#6a8a7a', clamp(d[1] + .3)), g: .15 })); for (let i = 0; i < 7; i++) leg(g, [.24 - i * .065, h - .02, .1], sd, .13, .07 - i * .025, .02, .012, mixc(c2, '#fff', .3), (i * .15 + (sd > 0 ? .5 : 0)) % 1); antenna(g, [.36, h, .04], sd, .26, .006, c1, -.05, .9); fan(g, [-.34, h, sd * .06], [-1, -.08, sd * .4], .12, .8, c2, { up: [0, 0, 1] }); }
      fan(g, [-.32, h + .015, 0], [-1, 0, 0], .16, 1.3, r => mixc(c1, c2, r), { up: [0, 0, 1] });
      return { body: g.build(), model: 'CRUST', rough: .5 };
    },
    triops(m) {
      const g = new Geo(), [c1, c2] = m.body, h = .06, sp = speck(c1, c2, 20, .5, 6);
      g.grid(14, 28, (u, v) => { const a = v * TAU, notch = Math.abs(a - Math.PI) < .7 ? 1 - .38 * Math.cos((a - Math.PI) / .7 * 1.57) : 1, r = u * notch; return { p: [.17 + Math.cos(a) * .26 * r, h + .075 * Math.pow(1 - u * u, .6), Math.sin(a) * .2 * r], uv: [-1, 1], col: sp(Math.cos(a) * r * .2, u * .1, Math.sin(a) * r * .2) }; }, { wrap: true, flip: true });
      g.grid(4, 28, (u, v) => { const a = v * TAU, r = 1 - u * .2; return { p: [.17 + Math.cos(a) * .26 * r * (Math.abs(a - Math.PI) < .7 ? .64 : 1), h - .004, Math.sin(a) * .2 * r], uv: [-1, 1], col: c2 }; }, { wrap: true });
      g.tube(path([.08, h + .02, 0], [-.1, h + .02, 0], [-.3, h + .015, 0])(20), t => .038 * (1 - t * .7) * (1 + .14 * Math.sin(t * 70)), 9, N({ col: t => mixc('#c86a3a', c1, t), k: 6, u: t => t * .4, s: Math.PI, w: 0 }));
      for (const sd of [-1, 1]) { g.tube(path([-.3, h + .015, sd * .008], [-.4, h + .02, sd * .05], [-.52, h + .015, sd * .09])(10), t => .006 * (1.1 - t), 4, N({ col: '#b85a34', k: 6, u: t => .4 + t * .5, s: Math.PI, w: 0 })); g.ball([.31, h + .058, sd * .032], [.018, .012, .013], N({ col: '#140c0a' })); for (let i = 0; i < 8; i++) { const x = .22 - i * .045; fan(g, [x, h - .005, sd * .02], [-.3, -.7, sd], .07, .7, '#d88a5a', { k: 7, s: sd, w: i * .12, pv: [x, h, sd * .02], up: [1, 0, 0] }); } antenna(g, [.26, h - .01, .08], sd, .2, .004, '#c86a3a', -.02, .8); }
      g.ball([.3, h + .062, 0], [.008, .008, .008], N({ col: '#e8e0c0' }));
      return { body: g.build(), model: 'CRUST', rough: .4 };
    },
    horseshoe(m) {
      const g = new Geo(), [c1, c2] = m.body, h = .03, sp = speck(c1, c2, 12, .5, 4);
      g.grid(16, 36, (u, v) => { const a = v * TAU, back = Math.cos(a) < -.2 ? .62 : 1, ridge = Math.exp(-((Math.abs(Math.sin(a)) * u - .4) ** 2) / .006) * .014; return { p: [.17 + Math.cos(a) * .3 * u * back, h + .13 * Math.pow(1 - Math.pow(u, 2.4), .7) + ridge * (1 - u), Math.sin(a) * .245 * u], uv: [-1, 1], col: sp(Math.cos(a) * u * .3, 0, Math.sin(a) * u * .3) }; }, { wrap: true, flip: true });
      g.grid(12, 24, (u, v) => { const a = v * TAU, r = u * (1 + .05 * Math.sin(a * 12)); return { p: [-.05 + Math.cos(a) * .2 * r, h + .105 * Math.pow(1 - Math.pow(u, 2.2), .7), Math.sin(a) * .18 * r * (Math.cos(a) < 0 ? .75 : 1.1)], uv: [-1, 1], col: sp(Math.cos(a) * u * .3 + 1, 0, Math.sin(a) * u * .3), k: 12, u: .3, w: -.08, pv: [.02, h, 0] }; }, { wrap: true, flip: true });
      g.tube(seg(V(-.2, h + .02, 0), V(-.5, h + .03, 0), 10), t => .014 * (1.1 - t), 7, N({ col: c1, k: 8, u: t => t, w: .2 })); for (const sd of [-1, 1]) { g.ball([.2, h + .098, sd * .115], [.02, .01, .009], N({ col: '#141008' })); for (let i = 0; i < 5; i++) { g.cone([-.1 - i * .03, h + .01, sd * (.14 - i * .012)], [-.14 - i * .032, h + .012, sd * (.185 - i * .016)], .007, N({ seg: 4, col: c2, k: 12, u: .3, w: -.1, pv: [.02, h, 0] })); leg(g, [.27 - i * .045, .05, .05], sd, .1, .03 - i * .02, .01, .009, c1, (i * .2 + (sd > 0 ? .5 : 0)) % 1); } }
      return { body: g.build(), model: 'CRUST', rough: .3 };
    },
    waterbug(m) {
      const g = new Geo(), [c1, c2] = m.body, h = .09, sp = speck(c1, c2, 16, .5, 5);
      g.ball([-.05, h, 0], [.33, .055, .15], N({ su: 20, sv: 22, col: d => { const x = d[0], z = Math.abs(d[2]); return Math.abs(z - Math.max(0, (.45 - x) * .22)) < .035 ? '#241808' : sp(x * .3, d[1] * .1, z * .3); } }));
      g.ball([.24, h + .006, 0], [.1, .05, .12], N({ su: 12, sv: 18, col: d => sp(d[0] * .1 + 2, d[1] * .1, d[2] * .1) })); g.ball([.35, h, 0], [.045, .034, .055], N({ col: c1 }));
      g.cone([.38, h - .01, 0], [.43, h - .05, 0], .012, N({ col: '#1a1008' }));
      for (const sd of [-1, 1]) { g.eye([.365, h + .012, sd * .04], .022, [.3, .4, sd], { col: '#2a1a10' }); const s0 = [.28, h - .01, sd * .07], o = { k: 5, s: sd, w: 0, u: 0, pv: s0 }; g.tube([V(...s0), V(.36, h + .01, sd * .17), V(.46, h, sd * .13)], t => .03 - t * .012, 8, N(Object.assign({ col: c2 }, o))); g.tube([V(.46, h, sd * .13), V(.49, h, sd * .06), V(.44, h, sd * .015)], t => .014 * (1.1 - t), 6, N(Object.assign({}, o, { col: c1, u: 1 }))); leg(g, [.1, h - .02, .1], sd, .2, -.02, .02, .014, c2, sd > 0 ? 0 : .5, c1); leg(g, [-.05, h - .02, .1], sd, .24, -.18, .02, .016, c2, sd > 0 ? .5 : 0, c1); }
      return { body: g.build(), model: 'CRUST', rough: .35 };
    },
    snail(m) {
      const g = new Geo(); shell(g, [-.04, .2, 0], .27, m.turns, m.shell, m.tall || .8, -.25, m.stripe); foot(g, m.foot, .4);
      return { body: g.build(), model: 'SNAIL', rough: .25 };
    },
    cone(m) {
      const g = new Geo(), [c1, c2] = m.shell;
      g.grid(34, 28, (u, v) => { const a = v * TAU, r = u < .8 ? .035 + .115 * Math.pow(u / .8, .9) : .15 * (1 - (u - .8) / .2) * (1 + .1 * Math.sin((u - .8) * 90)); return { p: [.28 - u * .62, .15 + Math.cos(a) * r + (u - .5) * .04, Math.sin(a) * r], uv: [-1, 1], col: mixc(c1, c2, smooth(.47, .54, fbm3(u * 9, Math.cos(a) * 3 + 4, Math.sin(a) * 3 + 4, 3)) * (.5 + .5 * Math.abs(Math.sin(u * 9 + 1)))) }; }, { wrap: true });
      foot(g, m.foot, .46); g.tube(path([.26, .12, 0], [.38, .16, .02], [.48, .22, .0])(8), t => .024 - t * .006, 8, N({ col: t => Math.sin(t * 20) > 0 ? '#e8d8c8' : '#4a2a20', k: 8, u: t => t, w: .6, cap: 1 }));
      return { body: g.build(), model: 'SNAIL', rough: .22 };
    },
    nudi(m) {
      const g = new Geo(), [c1, c2] = m.body, W = m.cerata ? .1 : .2;
      g.grid(26, 30, (u, v) => { const a = v * TAU, f = u * Math.PI, w = Math.pow(Math.sin(f), .55), c = Math.cos(a), s = Math.sin(a), edge = Math.pow(Math.abs(s), 3), ruff = m.cerata ? 0 : edge * Math.sin(u * 46) * .035; return { p: [.42 - u * .84, .035 + (c > 0 ? c * (m.cerata ? .085 : .07) * w : c * .03 * w) + ruff + edge * .02, s * W * w * (1 + (m.cerata ? 0 : .25 * edge))], uv: [-1, 1], col: edge > .75 && m.edge ? mixc(c1, m.edge, (edge - .75) * 4) : mixc(c1, c2, clamp(fbm3(u * 9, c * 2 + 3, s * 2 + 3, 3) * 2 - .7)), k: m.cerata ? 0 : 1, u: edge, w: .5 }; }, { wrap: true });
      for (const sd of [-1, 1]) g.cone([.33, .08, sd * .035], [.38, m.cerata ? .24 : .16, sd * .07], m.cerata ? .018 : .014, N({ seg: 7, col: t => m.face ? (t > .75 ? '#3a2a3a' : c1) : c2, k: 8, u: t => t, w: .3, s: sd }));
      if (m.gill) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.tube([V(-.25, .08, 0), V(-.25 + Math.cos(a) * .04, .13, Math.sin(a) * .04), V(-.25 + Math.cos(a) * .09, .17, Math.sin(a) * .09)], t => .012 * (1.2 - t), 5, N({ col: t => mixc(m.gill, '#fff', t * .6), k: 8, u: t => t, w: .5, s: i % 2 ? 1 : -1 })); }
      if (m.cerata) for (let r = 0; r < 9; r++) for (let j = 0; j < 7; j++) { const x = .22 - r * .066, a = (j / 6 - .5) * 2.5, l = .15 * (.6 + .4 * Math.sin(r / 8 * Math.PI)) * (.8 + .4 * noise2(r, j)), b = V(x, .05 + Math.cos(a) * .06, Math.sin(a) * .08), d = V(-.35, Math.cos(a) * .9 + .25, Math.sin(a)).normalize(); g.tube([b, b.clone().addScaledVector(d, l * .4), b.clone().addScaledVector(d, l * .75), b.clone().addScaledVector(d, l)], t => .023 * Math.sin((t * .82 + .14) * 3.14), 7, N({ col: t => mixc(m.cerata[0], m.cerata[1], smooth(.6, .95, t)), k: 8, u: t => t * .6, w: .3, s: j % 2 ? 1 : -1, cap: 1, g: .12 })); }
      if (m.face) for (const sd of [-1, 1]) { g.ball([.395, .075, sd * .022], .011, N({ col: '#0a0a0a' })); g.ball([.4, .05, sd * .036], .012, N({ col: '#ff9ab8' })); }
      return { body: g.build(), model: 'SNAIL', rough: .3 };
    },
    clione() {
      const g = new Geo(), t0 = new Geo(), B = path([.42, 0, 0], [.32, 0, 0], [.22, 0, 0], [.05, 0, 0], [-.2, 0, 0], [-.46, 0, 0])(26), r = t => (.02 + .1 * Math.pow(Math.sin(clamp(t * 1.1 + .05) * Math.PI), .7)) * (Math.abs(t - .28) < .07 ? .72 : 1) * (1 - t * .25);
      t0.tube(B, r, 14, G(.34, { col: '#d8ecff', cap: 1 })); g.tube(path([.3, 0, 0], [.12, 0, 0], [-.12, 0, 0])(14), t => .05 * Math.sin(clamp(t * .9 + .08) * Math.PI), 10, N({ col: t => mixc('#ff5a2a', '#ff9a4a', t), g: .5 }));
      for (const sd of [-1, 1]) { t0.cone([.4, .02, sd * .03], [.5, .07, sd * .06], .016, G(.6, { col: '#ffb898' })); g.ball([.39, 0, sd * .01], .018, N({ col: '#ff6a3a', g: .5 })); t0.grid(8, 8, (s, r2) => ({ p: [.2 - (s - .5) * .16 * (1 - r2 * .3) - r2 * .02, .01, sd * (.05 + r2 * .24)], uv: [-1, .42], col: '#e8f4ff', k: 2, u: r2, s: sd, w: 2.2, pv: [.2, .01, sd * .05] })); }
      return { body: g.build(), fins: t0.build(), model: 'CLIONE', rough: .15 };
    },
    clam(m) {
      const g = new Geo(), wavy = (u, v) => Math.sin(u * TAU * 3.5) * .05 * v * v;
      for (const sd of [-1, 1]) {
        const at = (u, v, inn) => { const x = (u - .5) * (.5 + .5 * Math.pow(v, .5)), env = Math.pow(Math.sin(clamp(u * .94 + .03) * Math.PI), .45), z = sd * ((.17 * Math.sin(v * 2.3) * (1 - inn * .12) + wavy(u, v)) * env + .006); return [x, .02 + v * .4 * env + wavy(u + .07, v) * .5, z]; };
        const o = { k: 5, s: sd, pv: [0, .02, 0] };
        g.grid(48, 14, (u, v) => { const rib = Math.sin(u * TAU * 7); return Object.assign({ p: at(u, v, 0).map((c, i) => i === 2 ? c + sd * rib * .008 * v : c), uv: [-1, 1], col: mixc(m.shell, '#8a7a6a', clamp((fbm3(u * 14, v * 9, sd, 3) - .42) * 3)), u: v }, o); }, { flip: sd < 0 });
        g.grid(48, 8, (u, v) => { const e = at(u, .96, 1), k = 1 - v; return Object.assign({ p: [e[0] * (.9 + .1 * k), e[1] - (1 - k) * .03 + Math.sin(u * TAU * 7 + v * 3) * .008, lerp(sd * .012, e[2] * 1.04 + sd * .012, k)], uv: [-1, 1], col: (() => { const n = fbm3(u * 26, v * 7, 3 + sd, 3); return v < .1 ? '#0a1a3a' : n > .52 ? m.mantle[1] : n > .44 ? '#0c2a6a' : m.mantle[0]; })(), g: .28, u: 1 }, o); }, { flip: sd > 0 });
      }
      g.tube(path([.12, .36, 0], [.12, .41, 0])(3), () => .032, 10, N({ col: '#2ab8d8', g: .2 }));
      return { body: g.build(), model: 'CLAM', rough: .5 };
    },
    nautilus() {
      const g = new Geo(), pts = [], n = 120, turns = 2.3;
      for (let i = 0; i <= n; i++) { const f = i / n, a = -2.1 + f * turns * TAU * -1, r = .285 * Math.pow(f, 1.75) + .008; pts.push([-.1 + Math.cos(a) * r, .06 + Math.sin(a) * r, r, f]); }
      g.grid(n, 18, (u, v, i) => { const q = pts[i], nx = pts[Math.min(n, i + 1)], pr = pts[Math.max(0, i - 1)], dx = nx[0] - pr[0], dy = nx[1] - pr[1], L = Math.hypot(dx, dy) || 1, rad = .17 * Math.pow(q[3], 1.7) + .004, a = v * TAU, cx = Math.cos(a) * rad * 1.05, cz = Math.sin(a) * rad * .92, out = Math.cos(a); const str = Math.sin(q[3] * 58 + Math.abs(cz) * 14) > .25 && q[3] < .9 && Math.abs(cz) < rad * .97; return { p: [q[0] + (-dy / L) * -cx, q[1] + (dx / L) * -cx, cz], uv: [-1, 1], col: str ? mixc('#a8421a', '#c8602a', noise2(i, v * 9)) : mixc('#fbf4e8', '#f0e0c8', noise2(i * .2, v * 5)) }; }, { wrap: true, flip: false });
      const e = pts[n]; g.ball([e[0] + .03, e[1], 0], [.12, .14, .13], N({ col: d => mixc('#e8d0b0', '#a85a30', clamp(d[1] * 1.3)) })); g.ball([e[0] + .05, e[1] + .09, 0], [.15, .055, .12], N({ col: d => speck('#b05a2c', '#f4e4cc', 20, .58, 20)(d[0] * .1, d[1] * .1, d[2] * .1) }));
      for (const sd of [-1, 1]) g.eye([e[0] + .06, e[1] + .005, sd * .115], .036, [.2, 0, sd], { col: '#e8dcc4' });
      for (let i = 0; i < 34; i++) { const a = i * 2.399, r = Math.sqrt(i / 34) * .085, b = V(e[0] + .11, e[1] - .02 + Math.cos(a) * r, Math.sin(a) * r), l = .13 + .1 * noise2(i, 4); g.tube([0, .3, .6, 1].map(f => V(b.x + l * f, b.y - f * f * .06 + Math.cos(a) * f * .05, b.z + Math.sin(a) * f * .07)), t => .0085 * (1.15 - t), 4, N({ col: t => mixc('#e8c8a8', '#fbf0e0', t), k: 8, u: t => t, w: .5, s: i % 2 ? 1 : -1 })); }
      return { body: g.build(), model: 'HOVER', rough: .22, sheen: .5 };
    },
    octo(m) {
      const g = new Geo(), [c1, c2] = m.body, sp = speck(c1, c2, 11, .5, 5), al = .52 * m.arm, wt = m.warts ? .1 : .05, bump = d => 1 + (noise3(d[0] * 9 + 3, d[1] * 9, d[2] * 9) - .5) * wt * 2;
      g.ball([-.17, .27, 0], [.19, .14, .135], N({ su: 20, sv: 24, mod: (d) => bump(d) * (d[0] > .3 ? .85 : 1), col: d => sp(d[0] * .3, d[1] * .3, d[2] * .3), k: 6, u: 0, w: 3 })); g.ball([.02, .17, 0], [.1, .1, .1], N({ su: 14, sv: 18, mod: bump, col: d => sp(d[0] * .2 + 1, d[1] * .2, d[2] * .2), k: 6, u: 0, w: 3 }));
      for (const sd of [-1, 1]) { g.ball([.025, .235, sd * .07], [.042, .04, .034], N({ col: sp(0, 0, sd) })); g.eye([.04, .245, sd * .086], .024, [.45, .2, sd], { col: '#f0d060' }); g.tube(path([-.02, .15, sd * .08], [.02, .14, sd * .12])(4), t => .022 - t * .008, 7, N({ col: c2 })); }
      const A8 = 8; g.grid(8, 48, (r, v) => { const a = v * TAU, w = .5 + .5 * Math.cos(a * A8), R = lerp(.05, .12 + .1 * w * m.arm, r); return { p: [.03 + Math.cos(a) * R, lerp(.13, .035, Math.pow(r, .6)), Math.sin(a) * R], uv: [-1, 1], col: sp(Math.cos(a) * R, r * .2, Math.sin(a) * R), k: 6, u: r * .28, s: a, w: 0 }; }, { wrap: true, flip: true });
      for (let i = 0; i < A8; i++) {
        const a = i / A8 * TAU, L = al * (.86 + .28 * noise2(i, 2)), pts = []; for (let j = 0; j <= 18; j++) { const f = j / 18, R = .05 + L * f; const cu = Math.sin(f * 4 + i) * .06 * f; pts.push(V(.03 + Math.cos(a + cu * 2.2) * R, .115 * Math.pow(1 - f, 2.2) + .028 * (1 - f) + .012 + (f > .86 ? (f - .86) * .35 : 0), Math.sin(a + cu * 2.2) * R)); }
        g.tube(pts, t => .05 * m.arm ** .4 * Math.pow(1 - t, .85) + .004, 9, N({ col: (t, q) => Math.abs(q / TAU - .5) < .17 ? (Math.sin(t * 90) > 0 ? '#fbeee0' : mixc(c2, '#fff', .3)) : sp(Math.cos(a) * t, t * .4, Math.sin(a) * t), k: 6, u: t => t, s: a, w: i }));
      }
      if (m.rings) { const ring = (c, n, r, o) => { const q = V(...n).normalize(), ax = Math.abs(q.y) > .9 ? V(1, 0, 0) : V(0, 1, 0), u = q.clone().cross(ax).normalize(), w = q.clone().cross(u); g.grid(3, 12, (s, v) => { const a = v * TAU, R = r * (.35 + s * .65); return Object.assign({ p: [c[0] + (u.x * Math.cos(a) + w.x * Math.sin(a)) * R + q.x * .003, c[1] + (u.y * Math.cos(a) + w.y * Math.sin(a)) * R + q.y * .003, c[2] + (u.z * Math.cos(a) + w.z * Math.sin(a)) * R + q.z * .003], uv: [-1, 1], col: s < .1 || s > .9 ? '#0a1a40' : m.rings, g: s < .1 || s > .9 ? 0 : 1.6 }, o); }, { wrap: true, flip: true }); }; const R = rng(4); for (let i = 0; i < 24; i++) { const a = R() * TAU, y = R() * 1.1 - .2, s = Math.sqrt(1 - Math.min(1, y * y)), d = [Math.cos(a) * s, y, Math.sin(a) * s]; ring([-.17 + d[0] * .192, .27 + d[1] * .143, d[2] * .138], d, .018 + R() * .01, { k: 6, u: 0, w: 3 }); } for (let i = 0; i < A8; i++) for (let j = 0; j < 3; j++) { const a = i / A8 * TAU, f = .15 + j * .18, RR = .05 + al * f; ring([.03 + Math.cos(a) * RR, .115 * Math.pow(1 - f, 2.2) + .028 * (1 - f) + .012 + .046 * Math.pow(1 - f, .85), Math.sin(a) * RR], [0, 1, 0], .017 - j * .003, { k: 6, u: f, s: a, w: i }); } }
      return { body: g.build(), model: 'OCTO', rough: .42 };
    },
    dumbo(m) {
      const g = new Geo(), [c1, c2] = m.body;
      g.ball([.12, 0, 0], [.27, .21, .22], N({ su: 20, sv: 26, col: d => mixc(c1, c2, clamp(.5 - d[1] * .5 + (noise3(d[0] * 5, d[1] * 5, d[2] * 5) - .5) * .6)), k: 7, u: .15 }));
      for (const sd of [-1, 1]) {
        g.eye([.05, -.03, sd * .19], .05, [.1, 0, sd], { col: m.eyeC || '#6a3a2a', k: 9 });
        for (const f of [0, 1]) g.grid(10, 10, (s, r) => { const a = (s - .5) * 2.2; return { p: [.2 + Math.sin(a) * .13 * r * (1 + r * .3) * m.ear, .06 + r * .1 * m.ear, sd * (.15 + Math.cos(a) * .25 * r * m.ear + r * .02) + (f ? .002 : 0)], uv: [-1, 1], col: mixc(c1, c2, r), k: 2, u: r, s: sd, w: 1.8, pv: [.2, .06, sd * .15] }; }, { flip: f ? sd > 0 : sd < 0 });
        if (m.glow) g.ball([.24, .13, sd * .12], .016, N({ col: m.glow, g: 2.4, k: 7, u: .15 }));
      }
      for (const f of [0, 1]) g.grid(12, 64, (r, v) => { const a = v * TAU, w = .5 + .5 * Math.cos(a * 8), R = lerp(.14, .2 + .08 * w, r) * (m.web ? 1.05 : 1); return { p: [-.02 - r * (.24 + .16 * w) * (m.web ? 1.2 : 1), Math.cos(a) * R, Math.sin(a) * R], uv: [-1, 1], col: f ? mixc(c1, '#1a0408', m.web ? .7 : .25) : mixc(c1, c2, r * .7 + .3 * w), k: 7, u: .2 + r * .8, s: a }; }, { wrap: true, flip: !f });
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, pts = []; for (let j = 0; j <= 10; j++) { const r = j / 10, R = lerp(.13, .275, r); pts.push(V(-.02 - r * .42 * (m.web ? 1.2 : 1), Math.cos(a) * R, Math.sin(a) * R)); } g.tube(pts, t => .022 * (1.08 - t), 6, N({ col: t => mixc(c1, c2, .5 + t * .4), k: 7, u: t => .2 + t * .8, s: a, g: t => m.glow && t > .93 ? 2 : 0 })); if (m.web) for (let j = 3; j < 10; j++) for (const e of [-1, 1]) { const p = pts[j]; g.cone([p.x, p.y, p.z], [p.x + .01, p.y * .78, p.z * .78 + e * .01], .004, N({ seg: 3, col: '#ffb0a0', k: 7, u: () => .2 + j * .08, s: a })); } }
      return { body: g.build(), model: 'DUMBO', rough: .45, sss: c2 };
    },
    cuttle() {
      const g = new Geo(), t0 = new Geo(), f = (u, y, z) => { const n = fbm3(u * 7 + 2, y * 9, z * 9, 3), b = Math.sin(u * 22 + n * 9); return b > .55 ? '#f8d820' : b > .1 ? '#6a1a3a' : b > -.4 ? '#a82a4a' : '#f0e8e0'; };
      g.ball([-.1, 0, 0], [.3, .13, .17], N({ su: 24, sv: 24, col: d => d[1] < -.45 ? '#f8e8e0' : f(d[0] * .3, d[1] * .2, d[2] * .2), g: .12, k: 0 })); g.ball([.2, 0, 0], [.12, .095, .11], N({ su: 14, sv: 18, col: d => f(d[0] * .1 + 1, d[1] * .2, d[2] * .2), g: .1 }));
      for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU, b = V(.28, Math.cos(a) * .045, Math.sin(a) * .06); g.tube([0, .33, .66, 1].map(q => V(b.x + q * .2, b.y * (1 + q * .5) - q * q * .05, b.z * (1 + q * .7))), t => .026 * (1.12 - t), 7, N({ col: t => mixc('#c83a5a', '#f0b0c0', t), k: 8, u: t => t, w: .5, s: i % 2 ? 1 : -1 })); }
      for (const sd of [-1, 1]) { g.eye([.2, .035, sd * .096], .036, [.15, .1, sd], { col: '#f0c840' }); for (let j = 0; j < 4; j++) g.cone([-.25 + j * .13, .11, sd * .06], [-.27 + j * .13, .17, sd * .075], .024, N({ seg: 6, col: '#f8d820' })); g.cone([-.1, -.1, sd * .09], [-.06, -.18, sd * .1], .035, N({ seg: 7, col: '#8a2a4a' })); t0.grid(20, 5, (s, r) => ({ p: [.16 - s * .54, .0, sd * (.165 * Math.sqrt(1 - Math.pow((.16 - s * .54 + .1) / .32, 2) * .95) + r * .07)], uv: [-1, .7], col: '#ffe8f0', k: 1, u: r, w: 1.4 })); }
      return { body: g.build(), fins: t0.build(), model: 'HOVER', rough: .4, flash: 1 };
    },
    jelly(m) {
      const g = new Geo(), [b1, b2] = m.bell, R = .42, H = R * m.flat, gl = m.glow, lobes = 16;
      const bell = (inn) => g.grid(18, 48, (u, v) => { const a = v * TAU, th = u * 1.62, sc = 1 - inn * .1, w = u > .85 ? 1 + .03 * Math.sin(a * lobes) * (u - .85) * 7 : 1; return { p: [Math.sin(th) * R * Math.cos(a) * w * sc, Math.cos(th) * H * sc - inn * .02, Math.sin(th) * R * Math.sin(a) * w * sc], uv: [-1, inn ? .16 : .26 + .2 * Math.pow(u, 4)], col: mixc(b1, b2, clamp(.5 + .5 * Math.cos(a * lobes) * u)), k: 7, u, s: a, g: gl * (1 + 2 * Math.pow(u, 6)) }; }, { wrap: true, flip: !inn });
      bell(1); bell(0);
      if (m.gonad) for (let q = 0; q < 4; q++) { const a0 = q / 4 * TAU + .4, pts = []; for (let i = 0; i <= 14; i++) { const a = -2.3 + i / 14 * 4.6; const cx = .155 + Math.cos(a) * -.075, cz = Math.sin(a) * .08; pts.push(V(Math.cos(a0) * cx - Math.sin(a0) * cz, H * .72, Math.sin(a0) * cx + Math.cos(a0) * cz)); } g.tube(pts, () => .017, 7, G(.7, { col: m.gonad, k: 7, u: .3, s: a0, g: gl * 2 })); }
      const [ac, al] = m.arm; for (let q = 0; q < 4; q++) { const a0 = q / 4 * TAU + .8; g.grid(30, 6, (u, v) => { const w = (v - .5) * .13 * (1 - u * .6) * (1 + .4 * Math.sin(u * 50)), ru = Math.sin(u * 60 + v * 3) * .026 * Math.abs(v - .5) * 2, rr = .035 + .05 * Math.sin(u * 2.5); return { p: [Math.cos(a0) * rr - Math.sin(a0) * w + ru, H * .35 - u * al * .62, Math.sin(a0) * rr + Math.cos(a0) * w + ru], uv: [-1, .42 * (1 - u * .55)], col: ac, k: 6, u: u, s: a0, w: al, g: gl * 1.2 }; }); }
      const [tn, tl] = m.tent; for (let i = 0; i < tn; i++) { const a = i / tn * TAU, r = R * .985, l = tl * .62 * (.75 + .5 * noise2(i, 8)), pts = []; for (let j = 0; j <= 9; j++) { const f = j / 9; pts.push(V(Math.cos(a) * r * (1 + f * .04), -.02 - f * l, Math.sin(a) * r * (1 + f * .04))); } g.tube(pts, t => (tn > 40 ? .003 : .0055) * (1 - t * .6), 4, G(.6, { col: m.tentC || b2, k: 6, u: t => t, s: a, w: tl, g: gl })); }
      return { fins: g.build(), body: null, model: 'JELLY', rough: .12, add: 1 };
    },
    manowar() {
      const g = new Geo(); g.ball([0, .1, 0], [.34, .13, .12], G(.5, { su: 18, sv: 24, col: d => mixc('#4a6af0', '#ff6ac0', clamp(d[1] * .9 + .3)), g: .18, mod: d => 1 + (d[1] > .3 ? Math.sin(d[0] * 22) * .05 : 0) }));
      g.grid(24, 5, (s, r) => { const x = (s - .5) * .56; return { p: [x, .1 + .13 * Math.sqrt(1 - (x / .34) ** 2) * .95 + r * .07 * Math.sin(s * Math.PI), Math.sin(s * 40) * .012 * r], uv: [-1, .7], col: mixc('#d86ae8', '#ff8ac8', r), g: .25 }; });
      for (let i = 0; i < 46; i++) { const x = (noise2(i, 1) - .5) * .5, z = (noise2(i, 2) - .5) * .14, l = i < 10 ? 1.7 + noise2(i, 3) : .22 + noise2(i, 4) * .3, pts = []; for (let j = 0; j <= 14; j++) { const f = j / 14; pts.push(V(x + (i < 10 ? Math.sin(f * 34 + i) * .02 : 0), .01 - f * l, z + (i < 10 ? Math.cos(f * 34 + i) * .02 : 0))); } g.tube(pts, t => (i < 10 ? .009 : .017) * (1.05 - t), 4, G(.75, { col: t => mixc('#2a3ae0', i % 3 ? '#5a8aff' : '#b05af0', t), k: 6, u: t => t, s: i, w: i < 10 ? 1.2 : .4, g: .2 })); }
      return { fins: g.build(), body: null, model: 'JELLY', rough: .1, add: 1 };
    },
    comb() {
      const g = new Geo(); for (const inn of [1, 0]) g.ball([0, 0, 0], inn ? [.16, .3, .13] : [.3, .44, .24], G(inn ? .12 : .2, { su: 24, sv: 40, col: '#d0e8ff', g: .1, mod: (d) => { const a = Math.atan2(d[2], d[0]); return 1 + (inn ? 0 : .07 * Math.cos(a * 8)) * (1 - Math.abs(d[1])) + (d[1] < -.3 ? .12 * Math.cos(a * 2) * -d[1] : 0); } }));
      for (let q = 0; q < 8; q++) { const a = (q + .5) / 8 * TAU; g.grid(40, 2, (u, v) => { const th = .35 + u * 2.15, r = Math.sin(th) * (1 - .07 + .02), w = (v - .5) * .035; return { p: [Math.cos(a) * r * .3 - Math.sin(a) * w, Math.cos(th) * .44, Math.sin(a) * r * .24 + Math.cos(a) * w], uv: [-1, .95], col: '#fff', k: 11, u, s: a, g: 1 }; }); }
      return { fins: g.build(), body: null, model: 'JELLY', rough: .08, add: 1 };
    },
    anemone(m) {
      const g = new Geo(), n = m.carpet ? 330 : 150, H = m.carpet ? .12 : .26, R = m.carpet ? .46 : .3;
      g.grid(14, 28, (u, v) => { const a = v * TAU, r = u < .6 ? lerp(.17, R * .8, Math.pow(u / .6, 1.6)) : R * (.8 + .2 * Math.sin((u - .6) / .4 * 3.14)) * (1 - (u - .6) / .4 * .98), y = u < .6 ? u / .6 * H : H + .03 * Math.sin((u - .6) / .4 * 1.57) - (u - .6) * .1; return { p: [Math.cos(a) * r, y + (m.carpet ? Math.sin(a * 5) * .03 * (r / R) : 0), Math.sin(a) * r], uv: [-1, 1], col: u < .58 ? mixc(m.col, '#fff', .1 + .1 * Math.sin(a * 24)) : '#b8986a' }; }, { wrap: true, flip: true });
      for (let i = 0; i < n; i++) { const f = (i + .5) / n, r = Math.sqrt(f) * R * .97, a = i * 2.39996, l = (m.carpet ? .055 : .27) * (.75 + .5 * noise2(i, 6)), b = V(Math.cos(a) * r, H + (m.carpet ? Math.sin(a * 5) * .03 * (r / R) : .02 - f * .05), Math.sin(a) * r), lean = f * (m.carpet ? .4 : .95), pts = []; for (let j = 0; j <= 6; j++) { const q = j / 6; pts.push(V(b.x + Math.cos(a) * l * q * lean, b.y + l * q * (1 - lean * .35 * q), b.z + Math.sin(a) * l * q * lean)); } g.tube(pts, t => (m.carpet ? .014 : .0155) * (1 - t * .35) * (t > .85 ? 1.25 : 1), 5, N({ col: t => t > .84 ? m.tent[2] : mixc(m.tent[0], m.tent[1], t), k: 6, u: t => t, s: a, w: l, cap: 1, g: t => t > .84 ? .35 : .08 })); }
      return { body: g.build(), model: 'ANEM', rough: .35, sss: m.tent[1] };
    },
    seapen(m) {
      const g = new Geo(), [c1, c2] = m.body, stalk = t => V(0, t, 0); g.tube(Array.from({ length: 22 }, (_, i) => stalk(i / 21)), t => .04 * (1 - t * .7) + (t < .3 ? .02 : 0), 9, N({ col: mixc(c1, '#fff', .3), k: 13, u: t => t, cap: 1 }));
      for (let i = 0; i < 26; i++) for (const sd of [-1, 1]) { const f = .28 + i / 26 * .7, l = .26 * Math.pow(Math.sin(clamp((f - .24) / .78) * Math.PI), .6) + .015; for (const q of [0, 1]) g.grid(6, 4, (r, s) => ({ p: [sd * l * r, f + l * .4 * r * r + (s - .5) * .05, .02 + (s - .5) * .07 * (1 - r * .3) + Math.sin(r * 4 + s * 6) * .008 + q * .001], uv: [-1, 1], col: mixc(c1, c2, clamp(r * .8 + (s > .7 ? .4 : 0))), k: 13, u: f, g: .1 }), { flip: q ? sd > 0 : sd < 0 }); }
      return { body: g.build(), model: 'STALK', rough: .5 };
    },
    star(m) {
      const g = new Geo(), n = m.arms, [c1, c2] = m.body, disc = m.disc || .12, sp = speck(c1, c2, 40, .56, 10);
      g.ball([0, .04, 0], [disc * 1.1, .045, disc * 1.1], N({ su: 12, sv: Math.max(24, n * 2), col: d => sp(d[0] * .2, d[1] * .2, d[2] * .2), k: 6, u: 0, w: 0 }));
      for (let i = 0; i < n; i++) { const a = i / n * TAU, L = m.arms > 9 ? .4 + .06 * noise2(i, 3) : .5, pts = []; for (let j = 0; j <= 16; j++) { const f = j / 16, w = m.snake ? Math.sin(f * 7 + i * 1.7) * .1 * f : 0; pts.push(V(Math.cos(a + w * 1.6) * L * f, .035 * (1 - f * .5), Math.sin(a + w * 1.6) * L * f)); } g.tube(pts, t => (m.thin * .55) * (m.snake ? 1 - t * .85 : Math.pow(1 - t * .72, .8)), 10, N({ flat: m.snake ? 1 : 1.35, col: (t, q) => m.snake ? (Math.sin(t * 60) > .3 ? c2 : c1) : sp(Math.cos(a) * t * .5, Math.cos(q) * .05, Math.sin(a) * t * .5), k: 6, u: t => t, s: a, w: i, cap: 1 })); if (m.snake || m.soft) for (let j = 1; j < (m.snake ? 15 : 9); j++) for (const e of [-1, 1]) { const p = pts[Math.min(16, m.snake ? j : j * 2 - 1)], l = m.snake ? .035 : .02; g.cone([p.x, p.y, p.z], [p.x - Math.sin(a) * e * l, p.y + (m.snake ? .006 : l), p.z + Math.cos(a) * e * l], .003, N({ seg: 3, col: m.snake ? c2 : '#ffe0c0', k: 6, u: () => j / 16, s: a, w: i })); } }
      return { body: g.build(), model: 'STAR', rough: .7, snake: m.snake ? 1 : .22 };
    },
    crinoid(m) {
      const g = new Geo(), [c1, c2] = m.body; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.tube([V(0, .09, 0), V(Math.cos(a) * .06, .06, Math.sin(a) * .06), V(Math.cos(a) * .09, 0, Math.sin(a) * .09)], () => .008, 4, N({ col: c2 })); } g.ball([0, .1, 0], .035, N({ col: c1 }));
      for (let i = 0; i < 24; i++) { const a = i * 2.399, tilt = .35 + .95 * (i / 24), L = .52 * (.8 + .3 * noise2(i, 7)), pts = []; for (let j = 0; j <= 14; j++) { const f = j / 14, th = tilt * (.5 + f * .5) - f * f * .55; const R = L * f * Math.sin(th); pts.push(V(Math.cos(a) * R, .1 + L * f * Math.cos(th), Math.sin(a) * R)); } const o = { k: 6, s: a, w: .6 }; g.tube(pts, t => .0095 * (1 - t * .6), 4, N(Object.assign({ col: c2, u: t => t }, o))); for (let j = 1; j <= 14; j++) for (const e of [-1, 1]) { const p = pts[j], q = pts[j - 1], l = .075 * Math.pow(Math.sin(j / 15 * Math.PI * .85 + .3), .5), sx = -Math.sin(a) * e * l, sz = Math.cos(a) * e * l, dx = (p.x - q.x) * .9, dy = (p.y - q.y) * .9, dz = (p.z - q.z) * .9; for (const h of [0, .5]) { const b = [lerp(q.x, p.x, h), lerp(q.y, p.y, h), lerp(q.z, p.z, h)]; g.cone(b, [b[0] + sx + dx, b[1] + dy + .012, b[2] + sz + dz], .0042, N(Object.assign({ seg: 3, col: t => mixc(c1, '#fff6a0', t), u: () => j / 14 }, o))); } } }
      return { body: g.build(), model: 'ANEM', rough: .6 };
    },
    urchin(m) {
      const g = new Geo(), y = .17; g.ball([0, y, 0], [.13, .115, .13], N({ su: 16, sv: 30, col: d => { const a = Math.atan2(d[2], d[0]); return Math.abs(Math.sin(a * 2.5)) < .12 && d[1] > 0 ? '#3a5ad8' : mixc(m.body[0], m.body[1], noise3(d[0] * 6, d[1] * 6, d[2] * 6)); } }));
      g.ball([0, y + .115, 0], [.022, .024, .022], N({ col: d => d[1] > .55 ? '#0a0a0a' : m.eyeG, g: .5 })); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.ball([Math.cos(a) * .06, y + .103, Math.sin(a) * .06], .008, N({ col: '#f8fcff', g: .3, su: 6, sv: 8 })); }
      for (let i = 0; i < 230; i++) { const f = (i + .5) / 230, c = 1 - f * 1.72, s = Math.sqrt(Math.max(0, 1 - c * c)), a = i * 2.39996, l = (.24 + .17 * noise2(i, 2)) * (c < -.2 ? .4 : 1), d = [Math.cos(a) * s, c, Math.sin(a) * s]; g.cone([d[0] * .12, y + d[1] * .105, d[2] * .12], [d[0] * (.12 + l), Math.max(.004, y + d[1] * (.105 + l)), d[2] * (.12 + l)], .0052, N({ seg: 4, col: t => mixc(m.spine, '#3a3454', t * .7), k: 8, u: t => t, w: .22, s: i % 2 ? 1 : -1 })); }
      return { body: g.build(), model: 'HOVER', rough: .35 };
    },
    seapig() {
      const g = new Geo(), c1 = '#f0b8b8', c2 = '#fbdcd4'; g.ball([0, .22, 0], [.34, .15, .17], N({ su: 20, sv: 24, col: d => mixc(c1, c2, clamp(.5 - d[1] * .4 + (noise3(d[0] * 5, d[1] * 5, d[2] * 5) - .5))), mod: d => 1 + .05 * Math.sin(d[0] * 14) }));
      for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) leg(g, [.22 - i * .088, .15, .1], sd, .09, .01, .02, .03, c2, (i * .17 + (sd > 0 ? .5 : 0)) % 1);
      for (const [x, z] of [[.16, .06], [.16, -.06], [-.18, .06], [-.18, -.06]]) g.tube(path([x, .32, z], [x - .04, .43, z * 1.8], [x - .13, .54, z * 2.4])(8), t => .024 * (1.1 - t * .8), 7, N({ col: c1, k: 8, u: t => t, w: .5, cap: 1 }));
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; g.tube([V(.3, .17, 0), V(.35, .15 + Math.cos(a) * .04, Math.sin(a) * .05), V(.37, .12 + Math.cos(a) * .06, Math.sin(a) * .08)], () => .011, 5, N({ col: '#e89a9a', k: 8, u: t => t, w: .5, cap: 1 })); }
      return { body: g.build(), model: 'CRUST', rough: .22, sss: '#ff8a8a' };
    },
    bobbit() {
      const g = new Geo(), n = 90; g.tube(Array.from({ length: n + 1 }, (_, i) => V(0, i / n * .94, 0)), t => .036 * (.8 + .2 * Math.abs(Math.sin(t * 100))) * (t > .97 ? .9 : 1), 12, N({ flat: 1.25, col: (t, a) => { const h = noise2(t * 40, a); return Math.abs(t - .9) < .008 ? '#f4f0e8' : mixc(mixc('#6a2a3a', '#2a4a7a', clamp(Math.sin(a * 2 + t * 30) * .5 + .5)), '#3ab8a0', h * .5); }, k: 13, u: t => t, cap: 1 }));
      for (let i = 0; i < 60; i++) for (const sd of [-1, 1]) { const y = .06 + i / 60 * .82; g.cone([0, y, sd * .042], [.004, y - .01, sd * .078], .006, N({ seg: 3, col: '#e8a88a', k: 13, u: () => y })); }
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI - Math.PI / 2; g.tube(path([-.01, .94, Math.sin(a) * .02], [-.02 + Math.cos(a) * .03, 1.0, Math.sin(a) * .07], [Math.cos(a) * .06, 1.05, Math.sin(a) * .13])(8), t => .009 * (1.15 - t), 5, N({ col: t => Math.sin(t * 26) > 0 ? '#fff4e8' : '#a83a4a', k: 13, u: () => 1 })); }
      for (const sd of [-1, 1]) { g.tube(path([.01, .93, sd * .02], [.04, .975, sd * .085], [.04, 1.03, sd * .075], [.035, 1.07, sd * .02])(12), t => .013 * (1.1 - t * .8), 6, N({ col: t => mixc('#4a1a2a', '#f8e8d8', t), k: 5, s: sd, u: 1, pv: [0, .93, 0] })); g.ball([.015, .95, sd * .03], .008, N({ col: '#0a0a0a', k: 13, u: 1 })); }
      return { body: g.build(), model: 'STALK', rough: .18, sheen: 2.2 };
    },
    geel() {
      const g = new Geo(), n = 50, pts = Array.from({ length: n + 1 }, (_, i) => { const f = i / n; return V(f > .86 ? Math.pow((f - .86) / .14, 1.6) * .05 : 0, f * .96, 0); }); g.tube(pts, t => .02 * (t > .93 ? 1.12 - (t - .93) * 5 : 1), 10, N({ col: (t, a) => t > .3 && ((Math.abs(t - .62) < .02 || Math.abs(t - .84) < .02) && Math.abs(Math.sin(a)) > .5) ? '#0c0c0c' : noise2(t * 160, a * 3) > .66 ? '#2a241c' : '#f4ecd8', k: 13, u: t => t, cap: 1 }));
      for (const sd of [-1, 1]) g.eye([.03, .945, sd * .017], .011, [.3, .2, sd], { col: '#f0e8c8' }); g.cone([.05, .95, 0], [.075, .952, 0], .012, N({ seg: 6, col: '#f0e4c8', k: 13, u: () => 1 })); g.grid(24, 2, (s, r) => ({ p: [-.018 - r * .018, .3 + s * .6, 0], uv: [-1, 1], col: '#f8f4e8', k: 13, u: .3 + s * .6 }));
      return { body: g.build(), model: 'STALK', rough: .35 };
    },
    seahorse(m) {
      const g = new Geo(), t0 = new Geo(), [c1, c2, c3] = m.body, D = m.dragon, S = D ? .8 : 1;
      const P = D ? path([.33, .14, 0], [.24, .2, 0], [.12, .16, 0], [.02, .02, 0], [-.1, -.06, 0], [-.24, -.08, 0], [-.38, -.16, 0], [-.48, -.3, 0])(60) : path([.06, .36, 0], [-.02, .39, 0], [-.09, .32, 0], [-.07, .18, 0], [.02, .04, 0], [0, -.1, 0], [-.05, -.22, 0], [-.04, -.34, 0], [.03, -.42, 0], [.1, -.4, 0], [.11, -.34, 0], [.06, -.32, 0])(74);
      const rr = D ? t => .018 + .042 * Math.exp(-(((t - .42) / .16) ** 2)) + .018 * Math.exp(-((t / .1) ** 2)) : t => (.02 + .072 * Math.exp(-(((t - .4) / .13) ** 2)) + .028 * Math.exp(-((t / .12) ** 2))) * (1 - Math.max(0, t - .5) * 1.35);
      g.tube(P, t => rr(t) * (1 + .1 * Math.sin(t * 190)) , 12, N({ flat: .72, col: (t, a) => mixc(mixc(c1, c2, clamp(.5 - Math.cos(a) * .5 + Math.sin(t * 190) * .22)), c3, clamp((noise2(t * 24, a * 2) - .62) * 7)), k: 6, u: t => Math.max(0, t - .5) * .3, s: 0, w: .15, cap: 1 }));
      const hx = D ? .33 : .05, hy = D ? .14 : .365; g.tube(D ? [V(hx - .02, hy + .01, 0), V(hx + .08, hy - .02, 0), V(hx + .19, hy - .05, 0)] : [V(hx - .01, hy, 0), V(hx + .06, hy - .035, 0), V(hx + .135, hy - .07, 0)], t => lerp(D ? .02 : .036, .012, Math.pow(t, .5)) + (t > .9 ? .004 : 0), 10, N({ col: mixc(c1, c2, .4), cap: 1 }));
      for (const sd of [-1, 1]) { g.eye([hx, hy + .014, sd * (D ? .016 : .027)], D ? .013 : .017, [.2, .1, sd], { col: '#f0d890' }); t0.grid(6, 4, (s, r) => ({ p: [(D ? .2 : -.055) - r * .035 + s * .01, (D ? .19 : .29) + (s - .5) * .05, sd * (.03 + r * .02)], uv: [-1, .4], col: c2, k: 2, u: r, s: sd, w: 2, pv: [D ? .2 : -.055, D ? .19 : .29, sd * .03] })); }
      if (!D) { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.cone([-.03, .415, 0], [-.035 + Math.cos(a) * .025, .47, Math.sin(a) * .022], .009, N({ seg: 4, col: c3 })); } for (let i = 4; i < 34; i += 2) { const p = P[i + 10], q = P[i + 11], nx = -(q.y - p.y), ny = q.x - p.x, l = Math.hypot(nx, ny); g.cone([p.x, p.y, 0], [p.x - nx / l * -(rr((i + 10) / 74) + .012), p.y - ny / l * -(rr((i + 10) / 74) + .012), 0], .008, N({ seg: 4, col: c3 })); } }
      t0.grid(10, 5, (s, r) => { const i = D ? 26 + s * 12 | 0 : 24 + s * 12 | 0, p = P[i]; return { p: [p.x - (D ? .0 : .055) - r * (D ? .0 : .075), p.y + (D ? .05 + r * .05 : 0) , 0], uv: [-1, .42], col: '#fff2c0', k: 1, u: r, w: 2.4 }; });
      if (D) { const leaf = (b, d, l, w, i) => { for (const f of [0, 1]) g.grid(7, 4, (r, s) => { const a = s * 2 - 1, wd = w * Math.sin(Math.min(1, r * .85 + .12) * Math.PI) * (1 + .5 * Math.sin(r * 16)); return { p: [b.x + d[0] * l * r - d[1] * a * wd, b.y + d[1] * l * r + d[0] * a * wd - r * r * .02, b.z + (d[2] || 0) * l * r + Math.sin(r * 5 + i) * .012 + f * .001], uv: [-1, 1], col: mixc(m.leaf, '#d8c86a', clamp(r * .7 + noise2(i, r * 4) * .4)), k: 8, u: r, w: .8, s: i % 2 ? 1 : -1 }; }, { flip: !!f }); }; [[2, .5, .9, .1], [10, -.2, 1, .17], [20, -.4, .9, .16], [22, .3, -1, .17], [27, .4, -1, .14], [30, -.3, 1, .19], [36, .1, -1, .14], [40, -.5, .9, .18], [45, -.3, -1, .13], [48, -.6, .8, .17], [54, -.8, .4, .16], [57, .1, -1, .13], [60, -.7, -.7, .18]].forEach(([i, dx, dy, l], q) => { const L = Math.hypot(dx, dy), p = P[i]; for (const z of [-.45, .45]) { leaf(p, [dx / L, dy / L, z], l, .026, q * 2 + z); leaf(V(p.x + dx / L * l * .55, p.y + dy / L * l * .55, p.z + z * l * .55), [(dx + dy * .8) / L * .8, (dy - dx * .8) / L * .8, z], l * .6, .02, q * 3 + z); } }); }
      return { body: g.build(), fins: t0.build(), model: 'HOVER', rough: .45, upright: 1 };
    },
    ray(m) {
      const g = new Geo(), T = m.manta, R = m.round, [c1, c2] = m.body, tl = m.tail * .5, W = T ? .56 : .42, x0 = .5, bl = T ? .52 : .62, nU = 40, nV = 40;
      const half = u => T ? .1 + (W - .1) * Math.pow(Math.max(0, Math.sin(clamp((u - .05) / .85) * Math.PI)), 1.5) * (u > .5 ? .92 : 1) : W * Math.pow(Math.max(0, Math.sin(clamp(u * (R ? 1 : .93) + .02) * Math.PI)), R ? .5 : .62);
      const sheet = up => g.grid(nU, nV, (u, v) => { const a = v * 2 - 1, w = half(u) + .001, z = a * w, body = Math.exp(-((z / (T ? .12 : .15)) ** 2)) * Math.pow(Math.sin(clamp(u * .95 + .03) * Math.PI), .6), sw = T ? -Math.pow(Math.abs(a), 1.6) * .13 * (w / W) : 0, thick = (up ? .085 : -.04) * body + (up ? .008 : -.004) * (1 - Math.abs(a)); return { p: [x0 - u * bl + sw, thick, z], uv: up ? [u * .5, v] : [.5 + u * .5, v], col: '#fff', k: 0, u: Math.abs(z), w: Math.sign(z) }; }, { flip: !up });
      sheet(1); sheet(0);
      g.tube(Array.from({ length: 18 }, (_, i) => V(x0 - bl + .03 - i / 17 * (tl + (T ? .16 : .1)), .012, 0)), t => (T ? .012 : R ? .032 : .024) * (1.04 - t), 8, N({ col: m.spot === 2 ? (t, a) => Math.abs(Math.sin(a)) > .55 ? c2 : c1 : c1, k: 13, u: t => t }));
      if (R || !T) { const f = R ? .2 : .1; g.grid(8, 4, (s, r) => ({ p: [x0 - bl - .12 - s * f - (R ? tl * .3 : tl * .5), .012 + r * (R ? .1 : .03) * Math.sin(s * 3), 0], uv: [-1, 1], col: c1, k: 13, u: .5 })); }
      if (T) for (const sd of [-1, 1]) g.grid(8, 5, (r, s) => ({ p: [x0 - .02 + r * .13, .01 + (s - .5) * .055 - r * .03, sd * (.085 - r * .02 + Math.sin(s * 3) * .012)], uv: [-1, 1], col: s > .6 ? c2 : c1 })); else g.cone([x0 - bl - .1, .02, 0], [x0 - bl - .22, .05, 0], .006, N({ col: '#f0e8d0', seg: 4, k: 13, u: () => .4 }));
      for (const sd of [-1, 1]) { const e = T ? [x0 - .035, .02, sd * .115] : [x0 - .17, .082, sd * .058]; if (!T) g.ball([e[0], e[1] - .008, e[2]], .026, N({ col: c1 })); g.eye(e, T ? .014 : .019, T ? [.2, .1, sd] : [.3, .5, sd], { col: '#e8c860' }); }
      const P = new Paint(1024, 512), Rn = rng(8); P.fill(c1); if (m.spot === 1) P.spots(90, [.006, .013], c2, { x: [0, .5], y: [.02, .98], gap: 1.5, ring: ['#e8e4d0', .001], seed: 2, ry: 2 }); if (m.spot === 2) { P.mottle('#8a6a34', 4, .5, { a: .6 }); P.spots(80, [.004, .0085], c2, { x: [0, .5], y: [.02, .98], gap: 1.6, ring: ['#0a4a9a', .0015], seed: 5, ry: 2 }); } if (m.spot === 3) { P.mottle(c2, 9, .5, { a: .8 }); P.mottle('#3a2416', 14, .55, { a: .8, seed: 5 }); }
      if (T) { P.poly([[.08, .3], [.2, .16], [.16, .42]], '#c8d0d4'); P.poly([[.08, .7], [.2, .84], [.16, .58]], '#c8d0d4'); } P.g.fillStyle = T ? '#eef2f2' : '#f6f0e6'; P.g.fillRect(P.W / 2, 0, P.W / 2, P.H); if (T) { P.spots(20, [.004, .008], '#1a1c22', { x: [.68, .85], y: [.36, .64] }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) P.curveLine([[.57 + i * .02, .5 + s * .04], [.575 + i * .02, .5 + s * .1], [.565 + i * .02, .5 + s * .15]], '#4a525a', .003); } else { for (let i = 0; i < 5; i++) for (const s of [-1, 1]) P.curveLine([[.62 + i * .018, .5 + s * .08], [.622 + i * .018, .5 + s * .1], [.617 + i * .018, .5 + s * .12]], '#b0a090', .003); P.curveLine([[.58, .45], [.585, .5], [.58, .55]], '#8a7060', .004); }
      return { body: g.build(), map: P.c, model: 'RAY', rough: .45, wide: T ? 1 : 0 };
    },
    turtle(m) {
      const g = new Geo(), [s1, s2] = m.shell, [k1, k2] = m.skin, sn = m.snap, y = sn ? .16 : 0, skin = speck(k1, k2, m.scutes ? 34 : 14, .5, m.scutes ? 26 : 5);
      const scute = (x, z) => { if (!m.scutes && !sn) return 0; const a = Math.abs(z) < .075 ? [Math.round(x / .105) * .105, 0] : [Math.round((x - .05) / .12) * .12 + .05, Math.sign(z) * .13], b = Math.abs(z) < .075 ? 0 : 1; const dx = Math.abs(x - a[0]) / (b ? .06 : .0525), dz = Math.abs(Math.abs(z) - (b ? .135 : 0)) / (b ? .06 : .075); return Math.max(dx, dz); };
      g.ball([-.03, y + .02, 0], [.29, .125, .22], N({ su: 26, sv: 40, mod: (d) => { const q = scute(d[0] * .29, d[2] * .22); return d[1] < 0 ? 1 : 1 + (sn ? Math.max(0, .13 * (1 - q)) * d[1] : 0) + (d[0] < -.6 ? .05 : 0); }, col: d => { if (d[1] < -.1) return m.pig ? '#e8e4d4' : '#e8d8a0'; const q = scute(d[0] * .29, d[2] * .22); return q > .9 ? mixc(s1, '#0c0a06', .5) : m.scutes ? mixc(s1, s2, clamp(fbm3(d[0] * 5 + 3, d[2] * 14, q * 4, 3) * 2.6 - .8)) : mixc(s1, s2, clamp(fbm3(d[0] * 7 + 3, d[1] * 5, d[2] * 7, 3) * 1.8 - .4)); } }));
      const hs = sn ? 1.5 : 1, hx = .33; g.tube(path([.2, y + .01, 0], [.28, y + .02, 0], [hx + .03, y + .03, 0])(6), () => .05 * hs, 10, N({ col: () => skin(.2, .1, .1) }));
      g.ball([hx + .06, y + .035, 0], [.085 * hs, .052 * hs, .055 * hs], N({ su: 14, sv: 18, mod: d => d[0] > .5 && !m.pig ? 1 + (d[0] - .5) * .2 : 1, col: d => skin(d[0] * .2, d[1] * .2, d[2] * .2) })); if (m.pig) { g.tube([V(hx + .12, y + .035, 0), V(hx + .19, y + .035, 0)], () => .022, 10, N({ col: k2, cap: 1 })); } if (sn) { g.cone([hx + .15, y + .06, 0], [hx + .21, y + .005, 0], .034, N({ col: '#5a4c30', seg: 7 })); g.ball([hx + .08, y - .01, 0], [.1, .035, .07], N({ col: '#3a3020', k: 3, u: 1, w: .06, pv: [hx, y, 0] })); g.tube(path([hx + .08, y + .02, 0], [hx + .12, y + .035, .01], [hx + .15, y + .03, -.01])(6), t => .007 * (1.1 - t * .6), 5, N({ col: '#ff4a5a', k: 8, u: t => t, w: .5 })); }
      for (const sd of [-1, 1]) {
        g.eye([hx + .085 * hs, y + .055 * hs, sd * .043 * hs], .015 * hs, [.3, .3, sd], { col: sn ? '#c8a840' : '#2a2418' });
        const flip = (b, d, l, w, ph) => { for (const f of [0, 1]) g.grid(12, 8, (r, s) => { const a = s * 2 - 1, wd = w * (1 - r * r * .55) * (.55 + .7 * Math.sin(Math.min(1, r + .1) * 2.4)), dx = d[0] * r * l - (r * r) * l * .55, dz = d[2] * r * l, th = (f ? -1 : 1) * .012 * (1 - Math.abs(a)) * (1 - r * .7); return { p: [b[0] + dx + a * wd * .8, b[1] - r * .02 + th, sd * (b[2] + dz) + 0], uv: [-1, 1], col: skin(r * .5 + ph, a * .1, sd * .2), k: 4, u: r, s: sd, w: ph, pv: [b[0], b[1], sd * b[2]] }; }, { flip: f ? sd > 0 : sd < 0 }); };
        if (sn) { leg(g, [.16, y - .03, .14], sd, .2, .1, .02, .048, k1, sd > 0 ? 0 : .5); leg(g, [-.2, y - .03, .14], sd, .17, -.08, .02, .045, k1, sd > 0 ? .5 : 0); } else { flip([.15, -.01, .14], [.35, 0, 1], m.pig ? .27 : .36, m.pig ? .075 : .08, 0); flip([-.24, -.01, .1], [-.6, 0, .7], .17, .065, .5); }
      }
      g.cone([-.28, y, 0], [sn ? -.62 : -.38, y - (sn ? .08 : 0), 0], sn ? .04 : .022, N({ seg: 7, col: k1, k: 8, u: t => t, w: .3 }));
      return { body: g.build(), model: sn ? 'CRUST' : 'TURTLE', rough: .55 };
    },
  };
  /* helicospiral shell: opening faces forward-down */
  function shell(g, c, R, turns, cols, tall, tilt, stripe) {
    const n = Math.round(turns * 26), pts = [], rad = []; for (let i = 0; i <= n; i++) { const f = i / n, a = f * turns * TAU + .4, k = Math.pow(f, 1.35); pts.push(V(Math.cos(a) * R * .5 * k, Math.sin(a) * R * .5 * k, (1 - k) * R * tall)); rad.push(R * .52 * k + .003); }
    const rot = new THREE.Euler(-Math.PI / 2 + .55, tilt, 0), v = V(0, 0, 0), s0 = g.n;
    g.tube(pts, t => rad[Math.round(t * n)], 16, N({ col: (t, a) => stripe ? mixc(cols[0], cols[1], clamp(Math.sin(t * turns * TAU * stripe * .5 + Math.sin(a * 2) * 1.2 + noise2(t * 30, a) * 1.4) * 5)) : mixc(cols[0], cols[1], clamp(fbm3(t * 40, Math.cos(a) * 2, Math.sin(a) * 2, 3) * 3 - 1.1)) }));
    for (let i = s0; i < g.n; i++) { v.set(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]).applyEuler(rot); g.p[i * 3] = v.x + c[0]; g.p[i * 3 + 1] = Math.max(.02, v.y + c[1]); g.p[i * 3 + 2] = v.z + c[2]; }
  }
  function foot(g, c, L) {
    g.ball([.02, .03, 0], [L, .035, .11], N({ su: 12, sv: 18, col: c, k: 14, u: 1 })); g.tube(path([L * .55, .05, 0], [L * .85, .1, 0], [L * 1.02, .1, 0])(6), t => .055 - t * .012, 9, N({ col: c, cap: 1 }));
    for (const sd of [-1, 1]) { g.tube(path([L * .92, .11, sd * .03], [L * 1.08, .17, sd * .07], [L * 1.2, .2, sd * .1])(7), t => .009 * (1.1 - t * .7), 5, N({ col: c, k: 8, u: t => t, w: .6, s: sd })); g.ball([L * .93, .135, sd * .035], .011, N({ col: '#0a0a0a', su: 6, sv: 8 })); }
  }
  A.buildModel = sp => sp.m.k === 'fish' ? A.fishModel(sp) : M[sp.m.k](sp.m);
})(window.AQ);
