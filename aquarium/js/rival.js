/* rival.js — quarrels: who cannot stand whom, how a fight is staged (display → clash → lock → chase),
   who comes out on top, and the scramble when food hits the water. Loaded after move.js. */
'use strict';
(function (A) {
  const { clamp, lerp, TAU } = A, R = Math.random, P = A.Sim.prototype, H3 = Math.hypot, len = a => a.sp.len * a.g;
  const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const MOVES = { swim: 1, hover: 1, bottom: 1, crawl: 1 };

  /* temper towards their own kind; `kin` on the species sheet is used where it is higher */
  const TEMPER = {
    tigerbarb: .55, angel: .45, discus: .4, guppy: .22, koi: .14, goldfish: .14, zebrapleco: .5, elephant: .5, demasoni: .85, labido: .55, frontosa: .5, bichir: .3, piranha: .5, payara: .4, tigerfish: .45,
    peacockbass: .55, redtail: .5, goonch: .4, archer: .35, mudskipper: .75, foureye: .2, clown: .45, chromis: .4, anthias: .35, bluetang: .6, yellowtang: .6, emperor: .8, moorish: .45, firefish: .45, mandarin: .6,
    banggai: .5, boxfish: .35, cowfish: .3, prawngoby: .55, lionfish: .35, moray: .4, grouper: .55, barracuda: .25, blacktip: .2, wolfeel: .55, porcupine: .3, fangtooth: .35, gar: .2, eeel: .55, snapper: .8, axolotl: .2,
    cleaner: .3, pistol: .5, spiny: .35, fiddler: .7, pompom: .4, emerald: .35, spidercrab: .35, hermit: .5, waterbug: .6, cuttle: .5, bluering: .7, gpo: .8, triops: .3, stingray: .2, rasbora: .16, rummy: 0,
  };
  const temper = sp => sp._tmp === undefined ? sp._tmp = Math.max(sp.kin || 0, TEMPER[sp.id] || 0) : sp._tmp;
  /* mouths locked, pushing back and forth: cichlids, labyrinth fish and other jaw wrestlers */
  const LOCK = new Set('betta paradise demasoni labido frontosa peacockbass angel discus snakehead wolf arowana garibaldi tomato clown trigger emperor grouper mudskipper gramma piranha wolfeel moray lungfish'.split(' '));
  /* [who starts it, whom it picks on, heat, what it does] — the grudges promised on the cards */
  const FEUD = [
    ['tigerbarb', 'angel', .9, '咬长鳍'], ['tigerbarb', 'betta', .9, '咬大尾巴'], ['tigerbarb', 'guppy', .9, '咬花尾巴'], ['tigerbarb', 'discus', .7, '咬长鳍'], ['betta', 'paradise', 1, ''], ['paradise', 'betta', 1, ''], ['betta', 'guppy', .9, '咬花尾巴'], ['paradise', 'guppy', .7, '咬花尾巴'],
    ['gspuffer', 'archer', .7, '咬鳍'], ['gspuffer', 'foureye', .7, '咬鳍'], ['gspuffer', 'mudskipper', .7, '咬鳍'], ['tomato', 'clown', .9, '抢海葵'], ['clown', 'tomato', .4, '抢海葵'], ['bluetang', 'yellowtang', .7, ''], ['yellowtang', 'bluetang', .7, ''],
    ['demasoni', 'angel', .9, '咬'], ['demasoni', 'neon', .7, '咬'], ['demasoni', 'labido', .5, ''], ['labido', 'demasoni', .45, ''], ['trigger', 'lionfish', .8, '啃长鳍'], ['goldfish', 'axolotl', .55, '啄外鳃'], ['koi', 'axolotl', .55, '啄外鳃'], ['wolfeel', 'gpo', .6, '抢洞穴'], ['gpo', 'wolfeel', .6, '抢洞穴'],
  ];
  const feud = {}; for (const f of FEUD) feud[f[0] + '|' + f[1]] = f; const starts = new Set(FEUD.map(f => f[0]));
  /* whatever the cards recommend as company stays company */
  const advised = (p, q) => !!A.relations && A.relations(p).good.some(x => x.sp === q);
  /* does p pick quarrels with q? → {k: heat 0–1, nip: one-sided harassment, x: wording} */
  A.rival = (p, q) => {
    const memo = p._rv || (p._rv = {}); if (memo[q.id] !== undefined) return memo[q.id]; const id = p.id + '|' + q.id; let r = null; const tp = temper(p), tq = temper(q), ok = MOVES[p.hab] && MOVES[q.hab] && !p.still, f = feud[id];
    if (ok && p === q) { if (tp >= .12) r = { k: tp }; } else if (ok && f) r = { k: f[2], nip: !feud[q.id + '|' + p.id], x: f[3] };
    else if (ok && p.w === q.w && !A.friends(p, q) && !p.clean && !q.clean && !q.toxic && !q.still && !advised(p, q) && !advised(q, p)) {
      const s = q.len / p.len, crust = a => a.cls === 'crust' || a.cls === 'insect', fishy = a => a.cls === 'fish' || a.cls === 'rept';
      if (fishy(p) && fishy(q)) { const a = p.kin || 0, b = q.kin || 0; if (p.hab === q.hab && p.tier && !p.deep === !q.deep) { if (a >= .35 && b >= .35 && q.tier && s > .6 && s < 1.7) r = { k: Math.min(a, b) * .8 }; else if (a >= .7 && p.cls === 'fish' && s > .3 && s < 1.2 && q.tier <= p.tier && q.school < .7) r = { k: a * .45, nip: 1, x: '，要赶出地盘' }; } }
      else if (crust(p) && crust(q) && tp >= .4 && tq >= .3 && s > .5 && s < 2) r = { k: Math.min(tp, tq) * .8 };
    }
    return memo[q.id] = r;
  };
  A.temper = temper;

  const power = a => len(a) * (.55 + .45 * clamp(a.hp)) * (1 + temper(a.sp) * .2) * (a.sex ? .94 : 1.04) * (H3(a.px - a.hx, a.pz - a.hz) < 4 ? 1.12 : 1) * (a.subT > 0 ? .8 : 1);
  const burst = a => a.sp.spd * (a.sp.burst || 2.5) * (.75 + .25 * a.g), crawls = a => a.sp.hab === 'crawl';
  const mouth = a => { const L = len(a) * .47, c = Math.cos(a.pitch); return [a.px + Math.cos(a.yaw) * c * L, a.py + Math.sin(a.pitch) * L, a.pz - Math.sin(a.yaw) * c * L]; };
  const go = (a, x, y, z, w, acc) => { a.dx = x; a.dy = y; a.dz = z; a.dw = w; a.da = acc; a.dg = 0; };
  const hold = (a, x, y, z, yaw, k) => { a.dx = x; a.dy = y; a.dz = z; a.dyaw = yaw; a.dk = k; a.dg = 1; };

  A.steer = { go, hold }; A.power = power;

  /* ───────── who starts it ───────── */
  P.fightCap = function () { if (this.t > (this.fcT || 0)) { this.fcT = this.t + 1; let n = 0; for (const a of this.ag) if (a.sp && MOVES[a.sp.hab] && (temper(a.sp) >= .3 || starts.has(a.s))) n++; this.fc = n ? Math.min(9, 1 + Math.round(n / 7)) : 1; } return this.fc; };
  P.rivalry = function (a, awake) {
    const sp = a.sp, L = len(a); if (!MOVES[sp.hab] || sp.still) return false;
    if (a.subT > 0 && a.boss && !a.boss.gone && a.av <= 0) { const b = a.boss, d = H3(b.px - a.px, b.py - a.py, b.pz - a.pz); if (d < 1.3 + L * .6 + len(b) * .5) { a.av = 3 + R() * 4; a.fx = a.px - b.px; a.fy = (a.py - b.py) * .5; a.fz = a.pz - b.pz; a.mode = 'flee'; a.fT = .45 + R() * .3; return true; } }
    if (a.kc > 0) return false; const T = temper(sp); if (T < .12 && !starts.has(a.s) || a.g < .3 || a.hp < .3) { a.kc = 6; return false; }
    if (this.duels.length >= this.fightCap()) { a.kc = .4 + R() * 1.2; return false; }
    const sight = crawls(a) ? (2.4 + L * 2.2) * (T >= .8 ? 1.7 : 1) : 3 + L * 2.4; let best = null, bs = 0, br = null, near = 0;
    for (const b of this.ag) {
      if (b === a) continue; const dx = b.px - a.px; if (dx > sight + 2 || dx < -sight - 2) continue; const r = A.rival(sp, b.sp); if (!r) continue; const d = H3(dx, b.py - a.py, b.pz - a.pz) - len(b) * .3; if (d > sight) continue; near++;
      if (b.duel || b.att || b.held || b.stun > 0 || b.fade < .5 || b.g < .3 || b.mode === 'hide' || b.mode === 'hunt' || b.mode === 'flee' || crawls(a) && b.py - this.ter.top(b.px, b.pz) > L * .7) continue; if (b.s !== a.s && (A.canEat(sp, a.g, b.sp, b.g) || A.canEat(b.sp, b.g, sp, a.g))) continue;
      const same = b.s === a.s, sx = !same ? 1 : a.sex !== b.sex && (a.sex ? a : b).gv > .8 ? .12 : T >= .9 ? 1 : a.sex || b.sex ? a.sex !== b.sex ? .45 : .6 : 1, sc = r.k * (1.3 - d / sight) * sx * (b.boss === a && b.subT > 0 ? .6 : 1) * (a.boss === b && a.subT > 0 ? .15 : 1) * (b.fresh > 0 ? 1.8 : 1) * (.55 + R() * .9); if (sc > bs) { bs = sc; best = b; br = r; }
    }
    a.crowd = near; if (!best || a.wd > .45 && R() < .8 || R() > clamp(br.k * (.3 + near * .05)) * (awake ? 1 : .3)) { a.kc = .3 + R() * .6; return false; }
    this.startDuel(a, best, br); return true;
  };
  P.seek = function (a) { // hot-headed animals go looking for their rival
    if (temper(a.sp) < .5 && !starts.has(a.s) || a.kc > 2 || R() > .45 || !MOVES[a.sp.hab]) return null; const n = this.ag.length; for (let i = 0; i < 12; i++) { const b = this.ag[R() * n | 0]; if (b && b !== a && !b.duel && A.rival(a.sp, b.sp) && !(a.boss === b && a.subT > 0)) return b; } return null;
  };
  P.startDuel = function (a, b, r) {
    const pa = power(a), pb = power(b), bal = Math.min(pa, pb) / Math.max(pa, pb), cr = crawls(a) && crawls(b), mix = crawls(a) !== crawls(b), full = !r.nip && !mix && (bal > .7 || cr && bal > .5) && !(b.boss === a && b.subT > 0) && b.hp > .4;
    const w = !full ? a : R() < pa ** 4 / (pa ** 4 + pb ** 4) ? a : b, D = { a, b, r, k: r.k, st: cr ? (a.sp.act === 'punch' || a.sp.act === 'spear' ? 'punch' : 'claw') : 'fish', full, w, l: w === a ? b : a, ph: full ? 'meet' : 'stalk', t: 0, T: 0, on: 1, dir: R() < .5 ? -1 : 1, th: 0, n: 0, hits: 0, c: { x: 0, y: 0, z: 0 }, nt: 0 };
    a.duel = b.duel = D; a.foe = b; b.foe = a; for (const x of [a, b]) { if (x.held) this.drop(x); x.tw = x.beat = x.da_ = 0; go(x, x.px, x.py, x.pz, x.v, 3); } this.duels.push(D); return D;
  };
  P.endDuel = function (D, done) {
    if (!D.on) return; D.on = 0; const { a, b, w, l } = D, i = this.duels.indexOf(D); if (i >= 0) this.duels.splice(i, 1); D.off = this.t;
    for (const x of [a, b]) { x.duel = null; x.foe = null; x.da_ = 0; x.beat = 0; x.dg = 0; x.kc = lerp(11, 4.4, D.k) * (.7 + R() * .8) / (1 + Math.min(1.2, (x.crowd || 0) * .06)); x.tT = 0; x.think = .05; if (x.mode !== 'flee' && x.mode !== 'hide' || x === l && done) x.mode = 'wander'; }
    if (!done || a.gone || b.gone) return; w.kc *= .8; l.kc = 9 + R() * 12; l.boss = w; l.subT = 25 + R() * 40; l.av = 2; w.glow = 1.6; w.wins = (w.wins || 0) + 1; l.st = Math.min(1, l.st + .04);
    const h = this.hideFor(l, 7 + len(l)); if (h && R() < .6) { l.mode = 'hide'; this.setGoal(l, h.x, Math.max(h.y, this.ter.ground(h.x, h.z) + len(l) * .2), h.z, 5); l.fT = 3 + R() * 4; } else { l.mode = 'flee'; l.fx = l.px - w.px; l.fy = 0; l.fz = l.pz - w.pz; l.fT = .7; }
    const n = A.short ? A.short : s => s.n, same = a.s === b.s, g = 'd' + a.s + b.s, x = D.r.say ? D.r.say : D.r.nip ? `${n(w.sp)}追着${n(l.sp)}${D.r.x || '咬'}` : same ? (w.name || l.name ? `${w.name || '一只' + n(w.sp)}打赢了${l.name || '同类'}` : `两只${n(w.sp)}打了一架，输的逃开了`) : `${n(w.sp)}打赢了${n(l.sp)}`;
    this.log('act', x, { g, f: k => D.r.nip ? `${x}，共 ${k} 回` : `${n(a.sp)}${same ? '同类' : '和' + n(b.sp)}打了 ${k} 架` });
  };
  /* tell the keeper, now and then, that something is going on */
  P.cry = function (D) { const k = D.a.s < D.b.s ? D.a.s + D.b.s : D.b.s + D.a.s, T = this.told = this.told || {}; if (T[k] > this.t || this.cryT > this.t) return; T[k] = this.t + 400; this.cryT = this.t + 45; const n = A.short || (s => s.n); this.toasts.push({ k: 'fight', x: D.r.say ? D.r.say : D.r.nip ? `${n(D.a.sp)}在追${n(D.b.sp)}${D.r.x || ''}` : D.a.s === D.b.s ? `两只${n(D.a.sp)}打起来了` : `${n(D.a.sp)}和${n(D.b.sp)}打起来了`, D }); };

  /* ───────── blows ───────── */
  P.nip = function (w, l, D, f = 1) {
    if (w.gone || l.gone) return; const lw = len(w), ll = len(l), k = D.k, fx = this.w && this.w.fx, deep = D.soft ? .2 : A.deadly(w.sp, l.sp, D.r) * (w.s === l.s && w.sex !== l.sex ? .6 : 1); l.st = Math.min(1, l.st + .016); l.lastHit = this.t; l.sore = 1; w.actT = Math.max(w.actT, .2); D.hits++;
    const dx = l.px - w.px, dz = l.pz - w.pz, d = H3(dx, dz) || 1, q = burst(l) * .55 * clamp(lw / ll, .5, 1.5); l.kx = (l.kx || 0) + dx / d * q; l.kz = (l.kz || 0) + dz / d * q; l.ky = (l.ky || 0) + (R() - .4) * q * .4; if (!crawls(l)) l.roll += (R() < .5 ? -1 : 1) * (.5 + R() * .5); l.yr += (R() - .5) * 9;
    if (fx) {
      const m = crawls(w) ? [lerp(w.px, l.px, .5), lerp(w.py, l.py, .5) + ll * .16, lerp(w.pz, l.pz, .5)] : mouth(w), fin = l.sp.m.fin && l.sp.m.fin.c ? l.sp.m.fin.c[0] : null, n = Math.round((6 + 6 * ll) * f), s = clamp(ll * .022, .016, .05);
      for (let i = 0; i < n; i++) fx.add(3, m[0] + (R() - .5) * ll * .16, m[1] + (R() - .5) * ll * .16, m[2] + (R() - .5) * ll * .16, dx / d * q * .3 + (R() - .5) * 1.7, (R() - .35) * 1.2, dz / d * q * .3 + (R() - .5) * 1.7, s * (.6 + R()), 1.6 + R() * 2.6, i % 3 === 0 && fin && fin[0] === '#' ? fin : '#eef4f6', .95);
      fx.add(1, m[0], m[1], m[2], dx / d * .5, .1, dz / d * .5, .1 + ll * .1, 1.1, '#cfe4ea', .22, 2.4); if (k >= .8 && l.sp.cls === 'fish' && f >= 1 && R() < .5) fx.add(1, m[0], m[1], m[2], (R() - .5) * .4, .05, (R() - .5) * .4, .08 + ll * .06, 1.8, '#8a2018', .35, 2.4); for (let i = 0; i < 2; i++) this.w.bubbles(m[0], m[1], m[2], 1, .035, ll * .1);
      const tp = this.ter.top(l.px, l.pz); if (l.py < tp + .5) this.w.puff(l.px, tp + .03, l.pz, 4, null, .22 + ll * .06);
    } this.sfx('nip', .16); this.hurt(l, w, A.biteOf(deep) * clamp(lw / ll, .6, 1.6) * f, deep);
  };
  P.sfx = function (k, gap) { const T = this.sfT = this.sfT || {}; if (!this.onSound || T[k] > this.t) return; T[k] = this.t + gap; this.onSound(k); };

  /* a way out: a point away from `w` that is open water and not a corner */
  P.escape = function (a, w, r = 1) {
    const t = this.ter, L = len(a), mx = Math.max(.6, t.hx - L * .5 - .35), mz = Math.max(.4, t.hz - L * .42 - .3), a0 = Math.atan2(-(a.pz - w.pz), a.px - w.px); let bx = a.px, by = a.py, bz = a.pz, bs = -1e9;
    for (let i = 0; i < 9; i++) { const an = a0 + (R() - .5) * 3.4, s = (3 + R() * 4) * r, x = clamp(a.px + Math.cos(an) * s, -mx, mx), z = clamp(a.pz - Math.sin(an) * s, -mz, mz), y = crawls(a) ? 0 : clamp(a.py + (R() - .5) * 3, t.ground(x, z) + L * .3 + .1, t.level - L * .2 - .1), sc = H3(x - w.px, z - w.pz) + H3(x - a.px, z - a.pz) * .5 - (crawls(a) ? 0 : t.dens(x, y, z) * 9 + t.dens((x + a.px) / 2, (y + a.py) / 2, (z + a.pz) / 2) * 7) - (Math.abs(x) > mx * .96 || Math.abs(z) > mz * .96 ? .8 : 0) - Math.abs(wrap(an - a.yaw)) * .5; if (sc > bs) { bs = sc; bx = x; by = y; bz = z; } }
    return [bx, by, bz];
  };

  /* ───────── the staging, once per step ───────── */
  P.brawls = function (dt) {
    for (const a of this.ag) {
      a.subT = (a.subT || 0) - dt; a.av = (a.av || 0) - dt; if (a.fresh > 0) a.fresh -= dt; if (a.exc > 0) a.exc = Math.max(0, a.exc - dt * .11); if (a.glow > 0) a.glow -= dt; if (a.sore > 0) a.sore = Math.max(0, a.sore - dt * .8); if (a.bump > 0) a.bump -= dt; if (a.shk > 0) a.shk -= dt;
      const show = a.duel ? a.da_ || 0 : a.glow > 0 ? .7 : a.mode === 'mirror' && a.v < .5 ? 1 : 0; a.fl = (a.fl || 0) + (show - (a.fl || 0)) * Math.min(1, dt * (show > (a.fl || 0) ? 7 : 2.4)); const c = a.duel ? (a.duel.ph === 'chase' && a === a.duel.l ? -.8 : .8) : a.glow > 0 ? .9 : a.subT > 0 ? -.55 : 0; a.flu = (a.flu || 0) + (c - (a.flu || 0)) * Math.min(1, dt * 1.6);
      if (a.kx || a.kz || a.ky) { const e = Math.max(0, 1 - dt * 5.5); a.px += a.kx * dt; a.pz += a.kz * dt; if (!crawls(a)) a.py += (a.ky || 0) * dt; a.kx *= e; a.kz *= e; a.ky = (a.ky || 0) * e; if (Math.abs(a.kx) + Math.abs(a.kz) < .02) a.kx = a.kz = a.ky = 0; }
    }
    for (let i = this.duels.length - 1; i >= 0; i--) { const D = this.duels[i]; if (D.a.gone || D.b.gone || D.a.att || D.b.att || D.st !== 'punch' && (D.a.stun > 0 || D.b.stun > 0)) { this.endDuel(D); continue; } D.t += dt; D.nt -= dt; this[D.st === 'fish' ? '_fish' : '_claw'](D, dt); }
  };
  P._next = function (D, ph, T) { D.ph = ph; D.t = 0; D.T = T; D.l0 = undefined; };
  P._centre = function (D, r) { const t = this.ter, c = D.c, mx = Math.max(.3, t.hx - r - .3), mz = Math.max(.25, t.hz - r - .3); c.x = clamp(c.x, -mx, mx); c.z = clamp(c.z, -mz, mz); const lo = t.top(c.x, c.z) + r * .45 + .15, hi = t.level - r * .35 - .2; c.y = clamp(c.y, Math.min(lo, hi), hi); };
  P._near = function (D) { const { a, b } = D; return H3(b.px - a.px, b.py - a.py, b.pz - a.pz); };

  P._stalk = function (D) { // one-sided: slip up on the victim, then go for it
    const { w, l } = D, d = this._near(D), lw = len(w), ll = len(l); w.mode = 'chase'; w.da_ = .4; go(w, l.px - Math.cos(l.yaw) * ll * .3, crawls(w) ? 0 : l.py, l.pz + Math.sin(l.yaw) * ll * .3, burst(w) * (d < 2 + lw ? .95 : .6), 8);
    if (d < lw * .5 + ll * .4 + .3) { this.nip(w, l, D, .8); l.scare = 0; this._next(D, 'chase', 2 + R() * 2.4 + D.k * 1.6); this.cry(D); this._chase(D, 0); } else if (D.t > 3.4 || d > 8 + lw) this.endDuel(D);
  };
  P._chase = function (D, dt) {
    const { w, l } = D, lw = len(w), ll = len(l), d = this._near(D); w.mode = 'chase'; l.mode = 'yield'; w.da_ = .35; l.da_ = 0; w.beat = l.beat = 0;
    if ((D.rt = (D.rt || 0) - dt) <= 0 || H3(l.dx - l.px, l.dz - l.pz) < .8 + ll * .5) { D.rt = .5 + R() * .5; const e = this.escape(l, w); D.e = e; } go(l, D.e[0], D.e[1], D.e[2], burst(l) * lerp(1.05, .75, clamp(D.t / 6)) * (crawls(l) ? 1.1 : 1), 12); go(w, l.px - Math.cos(l.yaw) * ll * .25, l.py, l.pz + Math.sin(l.yaw) * ll * .25, Math.max(burst(w), burst(l) * .96) * lerp(1.1, .8, clamp(D.t / 6)), 12);
    const m = mouth(w), md = H3(m[0] - l.px, crawls(w) ? 0 : m[1] - l.py, m[2] - l.pz); if (md < ll * .46 + .18 + lw * .08 && D.nt <= 0) { D.nt = .55 + R() * .5; this.nip(w, l, D, .6); l.v = Math.max(l.v, burst(l) * 1.15); w.v *= .7; D.rt = 0; }
    if (D.t > D.T || d > 5 + lw * 1.5 && D.t > 1.4) this.endDuel(D, 1);
  };
  P._meet = function (D) {
    const { a, b } = D, la = len(a), lb = len(b), d = this._near(D) || .01, cr = crawls(a), gap = (la + lb) * (cr ? .4 : .5) + .15, ux = (b.px - a.px) / d, uz = (b.pz - a.pz) / d; a.mode = b.mode = 'show'; const near = d < gap + 2.4; a.da_ = b.da_ = near ? 1 : .3;
    go(a, b.px - ux * gap * .9, b.py, b.pz - uz * gap * .9, a.sp.spd * (near ? .8 : 1.5), 6); go(b, a.px + ux * gap * .9, a.py, a.pz + uz * gap * .9, b.sp.spd * (near ? .7 : 1), 5);
    if (d < gap * 1.2 + .25 || D.t > 3) { if (d > gap * 2 + 2) return this.endDuel(D); if (cr && Math.abs(a.py - b.py) > .25 + (la + lb) * .22) { this._next(D, 'chase', 2 + R() * 2); this.cry(D); this._chase(D, 0); return; } D.c.x = (a.px + b.px) / 2; D.c.y = (a.py + b.py) / 2; D.c.z = (a.pz + b.pz) / 2; D.th = Math.atan2(-(a.pz - b.pz), a.px - b.px); D.front = R() < (a.s === 'betta' ? .55 : .3); this._next(D, 'show', 1.5 + R() * 1.7 + (D.k > .8 ? .8 : 0)); this.cry(D); }
  };

  P._fish = function (D, dt) {
    const { a, b, c } = D, la = len(a), lb = len(b), Lm = (la + lb) / 2, T = this.t; if (D.ph === 'stalk') return this._stalk(D); if (D.ph === 'chase') return this._chase(D, dt); if (D.ph === 'meet') return this._meet(D);
    if (D.ph === 'show') { // flank to flank, head to tail, fins and gill covers spread, beating water at each other
      a.mode = b.mode = 'show'; a.da_ = b.da_ = 1; const f = D.front, w = (f ? .7 : 1.7) / (.6 + Lm * .45); D.th += D.dir * w * dt; this._centre(D, Lm * .7); const r = f ? Lm * .56 + .1 : Lm * .2 + .16, cx = Math.cos(D.th), cz = -Math.sin(D.th), h = D.th + D.dir * Math.PI / 2, k = Math.min(1, D.t * 1.5) * 7, by = Math.sin(T * 2.3 + a.n) * Lm * .05;
      hold(a, c.x + cx * r, c.y + by, c.z + cz * r, f ? D.th + Math.PI : h, k); hold(b, c.x - cx * r, c.y - by, c.z - cz * r, f ? D.th : h + Math.PI, k); const p = .45 + .4 * Math.max(0, Math.sin(T * 2.1 + a.n)); a.beat = p; b.beat = 1.2 - p; a.qv = b.qv = 1;
      if (this.w && R() < dt * 2.2) this.w.fx.add(1, c.x + (R() - .5) * Lm, c.y, c.z + (R() - .5) * Lm * .5, (R() - .5) * .5, 0, (R() - .5) * .5, .1 + Lm * .08, 1, '#d6e8ec', .12, 2.6);
      if (D.t > D.T) { D.n = 2 + (R() * 2 + D.k * 1.6 | 0); D.at = R() < .6 ? D.w : D.l; this._next(D, 'clash', 9); } return;
    }
    if (D.ph === 'clash') { // turns of darting in and swerving off
      a.mode = b.mode = 'fight'; a.da_ = b.da_ = .75; a.beat = b.beat = 0; if (D.l0 === undefined) { D.l0 = -.15; D.sd = R() < .5 ? -1 : 1; } D.l0 += dt; const s = D.at, v = s === a ? b : a, ls = len(s), lv = len(v), dx = v.px - s.px, dz = v.pz - s.pz, d = H3(dx, dz) || 1;
      if (D.l0 < 0) { go(s, s.px - dx / d * 2 + dz / d * D.sd, s.py, s.pz - dz / d * 2 - dx / d * D.sd, burst(s) * .4, 9); go(v, v.px + dx / d * 2, v.py, v.pz + dz / d * 2, burst(v) * .4, 9); return; }
      go(s, v.px, v.py + lv * .04, v.pz, burst(s) * 1.1, 16); const e = clamp(1.4 - d / (1 + lv)); go(v, v.px - dz / d * D.sd * 2 + dx / d, v.py + D.sd * .4, v.pz + dx / d * D.sd * 2 + dz / d, burst(v) * (.2 + .45 * e), 10);
      const m = mouth(s), md = H3(m[0] - v.px, m[1] - v.py, m[2] - v.pz), hit = md < lv * .3 + .14 + ls * .05; if (hit || D.l0 > 1.1) { if (hit) { this.nip(s, v, D, 1); s.v *= .5; s.yr += D.sd * 5; } D.n--; D.l0 = -.28 - R() * .2; D.sd = -D.sd; D.at = R() < (v === D.w ? .72 : .45) ? v : s; if (D.n <= 0) { D.c.x = (a.px + b.px) / 2; D.c.y = (a.py + b.py) / 2; D.c.z = (a.pz + b.pz) / 2; D.th = Math.atan2(-(b.pz - a.pz), b.px - a.px); const lock = LOCK.has(a.s) && LOCK.has(b.s) && R() < .6; this._next(D, lock ? 'lock' : 'chase', lock ? 1.8 + R() * 1.8 : 2.4 + D.k * 2 + R() * 1.6); } } return;
    }
    if (D.ph === 'lock') { // jaws locked, shoving and twisting
      a.mode = b.mode = 'fight'; a.da_ = b.da_ = .9; a.beat = b.beat = 1; a.jaw = b.jaw = 1; D.th += D.dir * (.55 + .5 * Math.sin(T * 1.7 + a.n)) * dt; const ux = Math.cos(D.th), uz = -Math.sin(D.th), push = (Math.sin(T * 3.1 + a.n) * .9 + (D.w === a ? .35 : -.35)) * Lm * dt; c.x += ux * push; c.z += uz * push; c.y += Math.sin(T * 1.9 + b.n) * .12 * dt; this._centre(D, Lm * .95); const k = Math.min(1, .3 + D.t) * 9;
      hold(a, c.x - ux * la * .49, c.y, c.z - uz * la * .49, D.th, k); hold(b, c.x + ux * lb * .49, c.y, c.z + uz * lb * .49, D.th + Math.PI, k); a.tw = Math.sin(T * 2.4 + a.n) * .55; b.tw = Math.sin(T * 2.4 + a.n + .6) * .55;
      if (this.w && R() < dt * 3) this.w.fx.add(3, c.x, c.y, c.z, (R() - .5) * 1.2, (R() - .3) * .8, (R() - .5) * 1.2, clamp(Lm * .02, .015, .04), 2, '#eef4f6', .9); if (this.w && R() < dt * 2) this.w.bubbles(c.x, c.y, c.z, 1, .03, .05);
      if (D.t > D.T) { this.nip(D.w, D.l, D, 1.2); this._next(D, 'chase', 2.4 + D.k * 2.2 + R() * 1.6); }
    }
  };
  P._claw = function (D, dt) {
    const { a, b, c } = D, la = len(a), lb = len(b), Lm = (la + lb) / 2, T = this.t; if (D.ph === 'stalk') return this._stalk(D); if (D.ph === 'chase') return this._chase(D, dt); if (D.ph === 'meet') return this._meet(D);
    if (D.t > .4 && Math.abs(a.py - b.py) > .4 + Lm * .5) { this._next(D, 'chase', 2 + R() * 2); return this._chase(D, 0); }
    const pu = D.st === 'punch', grap = D.ph === 'clash'; this._centre(D, Lm * .8); D.th += D.dir * (grap ? .25 : .55) * dt; const ux = Math.cos(D.th), uz = -Math.sin(D.th);
    if (!grap) { // claws up, sidling round each other
      a.mode = b.mode = 'show'; a.da_ = b.da_ = pu ? .35 : 1; const r = Lm * (pu ? .62 : .54) + .08; hold(a, c.x + ux * r, 0, c.z + uz * r, D.th + Math.PI, 5); hold(b, c.x - ux * r, 0, c.z - uz * r, D.th, 5); a.beat = b.beat = .6; if (D.t > D.T) { D.n = 3 + (R() * 3 | 0); D.at = R() < .6 ? D.w : D.l; D.pt = .2; this._next(D, 'clash', pu ? 9 : 2 + R() * 2); } return;
    }
    a.mode = b.mode = 'fight'; const sw = Math.sin(T * 3.4 + a.n), r = Lm * (pu ? .58 : .44) + .05; if (!pu) { const s = (D.w === a ? -1 : 1) * (.35 + sw * .5) * Lm * dt; c.x += ux * s; c.z += uz * s; } hold(a, c.x + ux * r, 0, c.z + uz * r, D.th + Math.PI, 8); hold(b, c.x - ux * r, 0, c.z - uz * r, D.th, 8); a.beat = b.beat = 1; a.da_ = pu ? .3 : .55 + .45 * sw; b.da_ = pu ? .3 : .55 - .45 * sw; D.pt -= dt;
    if (D.pt <= 0) { const s = D.at, v = s === a ? b : a; if (pu) { this.punch(s, null); s.bc = 0; D.pt = .55 + R() * .5; v.stun = 0; } else D.pt = .5 + R() * .4; this.nip(s, v, D, pu ? 1.5 : .6); if (this.w) this.w.puff(c.x, this.ter.top(c.x, c.z) + .04, c.z, 3, null, .2); D.at = R() < .6 ? D.w : D.l; D.n--; if (D.n <= 0 || D.t > D.T) this._next(D, 'chase', 2 + R() * 2); }
  };

  /* residents turn on a newcomer; a newcomer has no ground of its own yet */
  const add0 = P.add; P.add = function (...q) { const L = add0.apply(this, q); for (const a of L) { a.fresh = 40; a.kc = 1.5 + R() * 3; } const S = new Set(L.map(a => a.s)); for (const b of this.ag) if (!b.duel && b.kc > 0 && !(b.subT > 0) && [...S].some(s => A.rival(b.sp, A.SP[s]))) b.kc = R() * 3; return L; };

  /* ───────── the scramble for food ───────── */
  P.excite = function (x, z, tags, k = 1) { this.fz = { x, z, t: this.t }; for (const D of this.duels.slice()) if (D.ph === 'meet' || D.ph === 'show' || D.ph === 'stalk') this.endDuel(D); for (const a of this.ag) { if (a.sp.hab === 'sess' || !tags.some(g => A.eats(a.sp, g))) continue; const d = H3(a.px - x, a.pz - z); a.exc = Math.max(a.exc || 0, k * clamp(1.25 - d / 26, .4, 1)); if (a.mode === 'rest' || a.mode === 'wander' || a.mode === 'graze' || a.mode === 'guard' || a.mode === 'ambush') a.think = Math.min(a.think, .05 + d * .03 + R() * .2); } };
  P.drop = function (a) { const f = a.held; a.held = null; if (f) { f.by = null; f.vx = (R() - .5) * .8; f.vz = (R() - .5) * .8; f.vy = 0; } };
  P.rob = function (a, f) { // a gets its mouth on something another animal is carrying
    const b = f.by, la = len(a), lb = len(b); if (a.bc > 0) return; a.bc = .3; a.actT = .2; const win = R() < la * (1 + temper(a.sp) * .3) / (la + lb) + .1; const dx = b.px - a.px, dz = b.pz - a.pz, d = H3(dx, dz) || 1, q = Math.min(3, burst(a) * .5); b.roll += (R() - .5) * 1.4; b.kx = (b.kx || 0) + dx / d * q; b.kz = (b.kz || 0) + dz / d * q; if (this.w) { for (let i = 0; i < 5; i++) this.w.fx.add(3, f.x, f.y, f.z, (R() - .5) * 1.4, (R() - .3), (R() - .5) * 1.4, .02 + R() * .02, 2, f.k.blood ? '#c86a5a' : '#e8d0a0', .85); this.w.bubbles(f.x, f.y, f.z, 2, .03, .1); } this.sfx('nip', .16);
    if (win) { b.held = null; b.think = 0; b.mode = 'food'; f.by = a; f.ct = Math.max(f.ct, .7 + R() * .8); a.held = f; a.mode = 'carry'; a.think = 0; f.rob = (f.rob || 0) + 1; if (f.rob === 2) this.note(a, `${A.short ? A.short(a.sp) : a.sp.n}从别人嘴里抢走了食物`); } else f.ct = Math.min(f.ct, .5 + R() * .4);
  };
  P.carry = function (a) { let w = null, wd = 6; for (const b of this.ag) if (b !== a && b.fd === a.held && b.mode === 'food') { const d = H3(b.px - a.px, b.py - a.py, b.pz - a.pz); if (d < wd) { wd = d; w = b; } } a.mode = 'carry'; if (!w) { a.held.ct = Math.min(a.held.ct, .35); w = { px: a.px - Math.cos(a.yaw), pz: a.pz + Math.sin(a.yaw), py: a.py }; } const e = this.escape(a, w, .8); this.setGoal(a, e[0], e[1], e[2], 1); };
  P.splash = function (a, f) { const w = this.w, L = len(a); if (!w) return; const lv = w.levelNow || this.ter.level; w.ripple(f.x, f.z, clamp(.08 + L * .1, .1, .34)); const n = Math.round(3 + L * 4 * clamp(a.v / 3, .4, 1.4)); for (let i = 0; i < n; i++) { const an = R() * TAU, s = .4 + R() * (1 + L * .5); w.fx.add(5, f.x, lv + .04, f.z, Math.cos(an) * s, .9 + R() * (1.1 + L * .5), Math.sin(an) * s, .014 + R() * .02 * Math.min(2, .6 + L * .5), .28 + R() * .3, '#e2f6ff', .85); } this.sfx('sip', .07); };
})(window.AQ);
