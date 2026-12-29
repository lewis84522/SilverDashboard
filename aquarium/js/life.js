/* life.js — births and deaths. Wounds that stay and can kill, sickness, moulting, old age;
   courtship, eggs, parents that guard them and young that mostly do not make it.
   Figures come from species-life.js and run at the tank's clock: one tank-day ≈ ten real days. Loaded after rival.js and coral.js. */
'use strict';
(function (A) {
  const { clamp, lerp, smooth, TAU } = A, R = Math.random, P = A.Sim.prototype, H3 = Math.hypot, len = a => a.sp.len * a.g, LF = A.LIFE, TEN = 10;
  const nm = a => a.name || A.short(a.sp), sn = s => A.short(A.SP[s]), crawls = a => a.sp.hab === 'crawl', fishy = a => a.sp.cls === 'fish', macro = S => S.speed >= 30;
  const { go, hold } = A.steer, LIVE = new WeakMap();
  Object.assign(A.CAUSE, { ill: '生病', spent: '产后衰竭', moult: '蜕壳失败', fry: '幼年夭折' });
  A.ILL = { 1: '水霉', 2: '白点病', 3: '细菌感染' };
  Object.assign(A.STATE, { court: '求偶', brood: '守护鱼卵' });

  /* ───────── who is male, who is female ───────── */
  const HAREM = new Set('guppy demasoni labido frontosa anthias emperor boxfish cowfish foureye chromis trigger lionfish'.split(' ')), FIRST = new Set(['clown', 'tomato']), MALES = new Set(['betta', 'paradise']);
  const nextSex = (eco, s) => { let f = 0, m = 0; for (const b of LIVE.get(eco) || eco.animals) if (b.s === s && b.g > .4) b.x ? f++ : m++; if (FIRST.has(s)) return f ? 0 : 1; if (MALES.has(s)) return f + 2 <= m ? 1 : 0; if (HAREM.has(s)) return f < m * 2 ? 1 : 0; return f < m ? 1 : f > m ? 0 : R() < .5 ? 0 : 1; };
  const moultDays = (sp, g) => clamp(18 + sp.cm * 3.2, 20, 365) / TEN * lerp(.35, 1, g), moults = sp => sp.cls === 'crust';
  const mk0 = A.mkAnimal; A.mkAnimal = (eco, s, o = {}) => {
    const r = mk0(eco, s, o), sp = A.SP[s], F = LF[s]; if (sp.coral) return r; if (o.x === undefined) r.x = nextSex(eco, s);
    if (F && F.m !== 'none' && r.g > .5) r.gv = +(R() * .85).toFixed(2); if (moults(sp)) r.mt = +(moultDays(sp, r.g) * R()).toFixed(2); return r;
  };
  const im0 = P.initMove; P.initMove = function () { im0.call(this); this.courts = []; LIVE.set(this.eco, this.ag); if (!this.eco.stats.why) this.eco.stats.why = {}; };
  const sp0 = P.spawn; P.spawn = function (r) { const a = sp0.call(this, r); a.gv = r.gv || 0; a.wd = r.wd || 0; a.il = r.il || 0; a.ik = r.ik || 0; a.im = r.im || 0; a.car = r.cr ? { k: r.cr[0], n: r.cr[1], t: r.cr[2], d: r.cr[3] } : null; a.nest = r.ne || 0; a.brd = r.bd || 0; a.so = 0; a.mt = r.mt === undefined ? 1 + R() * 3 : r.mt; a.mum = r.mu || 0; a.old = clamp((r.a / r.l - .82) / .18); a.bn = r.bn || null; a.rd = null; a.slain = r.kn || 0; a.fat = a.car ? .5 : 0; a.once = r.on || 0; return a; };
  const rec0 = P.rec; P.rec = function (a) {
    const o = rec0.call(this, a), r = (v, d = 2) => +(+v).toFixed(d); if (a.sp.coral) return o;
    if (a.gv > .01) o.gv = r(a.gv); if (a.wd > .01) o.wd = r(a.wd); if (a.il > .01) { o.il = r(a.il); o.ik = a.ik; } if (a.im > 0) o.im = r(a.im, 1); if (a.car) o.cr = [a.car.k, a.car.n, r(a.car.t), r(a.car.d)]; if (a.nest) o.ne = a.nest; if (a.brd > 0) o.bd = r(a.brd); if (moults(a.sp)) o.mt = r(a.mt); if (a.mum && a.g < .45) o.mu = a.mum; if (a.bn) o.bn = a.bn; if (a.slain) o.kn = a.slain; if (a.once) o.on = 1; return o;
  };

  /* ───────── telling the keeper ───────── */
  P.tell = function (x, at, k = 'life', gap = 20) { if (macro(this)) return; if (k !== 'die') { const M = this.toldL = this.toldL || {}, y = x.replace(/[\d.万 ]+/g, ''); if (this.tellT > this.t || M[y] > this.t) return; M[y] = this.t + 260; } this.tellT = this.t + gap; this.toasts.push(at && at.court ? { k, x, D: at } : { k, x, p: at }); };

  /* ───────── wounds ───────── */
  /* w hurts l. deep: how far this quarrel is meant to go (0 threats … 1 to the death) */
  P.hurt = function (l, w, dm, deep) {
    if (l.gone) return; const fast = macro(this) ? 1 : Math.pow(Math.max(1, this.speed / 2.2), 1.5), floor = lerp(.5, 0, smooth(.08, .3, deep)); dm *= fast * (l.so > 0 ? 2.6 : 1 - Math.min(.5, l.sp.armor * .15)) * (l.g < .5 ? 1.5 : 1);
    if (l.hp > floor) { l.hp = Math.max(floor, l.hp - dm); l.wd = Math.min(1, l.wd + dm * (floor > 0 ? .5 : .9)); } l.lastHit = this.t; if (l.hp <= 0) this.slay(l, w);
  };
  P.slay = function (l, w) {
    if (l.gone) return; const L = len(l), fx = this.w && this.w.fx; w.glow = 2.4; w.slain = (w.slain || 0) + 1;
    if (fx && !macro(this)) { const c = fishy(l) || l.sp.cls === 'amph' ? '#8a1612' : '#d8c8b0'; for (let i = 0; i < 5 + L * 3; i++) fx.add(1, l.px + (R() - .5) * L * .5, l.py + (R() - .5) * L * .3, l.pz + (R() - .5) * L * .3, (R() - .5) * .6, (R() - .4) * .4, (R() - .5) * .6, .1 + L * .12, 2.4 + R() * 2.4, c, .5, 2); for (let i = 0; i < 12; i++) fx.add(3, l.px, l.py, l.pz, (R() - .5) * 1.4, (R() - .3) * 1.1, (R() - .5) * 1.4, .02 + R() * .03, 4, '#eef4f6', .9); this.blood = { x: l.px, y: l.py, z: l.pz, t: this.t }; }
    for (const o of this.ag) if (o !== w && !o.sp.coral && o.sp.tier < 2 && H3(o.px - l.px, o.py - l.py, o.pz - l.pz) < 4) { o.scare = .6; o.fx = o.px - l.px; o.fy = o.py - l.py; o.fz = o.pz - l.pz; }
    this.die(l, 'fight', w);
  };
  P.causeOf = function (a) { return a.il > .5 ? 'ill' : a.lastHit && this.t - a.lastHit < 20 || a.wd > .3 ? 'fight' : a.why || (a.h > 1 ? 'starve' : 'stress'); };
  const tally = (S, k, n = 1) => { const w = S.eco.stats.why || (S.eco.stats.why = {}); w[k] = (w[k] || 0) + n; };
  const die0 = P.die; P.die = function (a, why, by) {
    if (a.gone) return; tally(this, why); if (a.sp.coral) return die0.call(this, a, why); const s = a.s, sp = a.sp, N = nm(a), U = A.unit(sp); this.eco.stats.died++; if (a.duel) this.endDuel(a.duel); if (a.held) this.drop(a); this.remove(a);
    if (why === 'fry') { this.log('die', `${sp.n}的${A.young(sp)}夭折了`, { g: 'fry' + s, f: n => `${sp.n}的${A.young(sp)}夭折 ${n} 只` }); return; }
    const C = this.eco.corpses, c = { s, g: a.g, x: a.px, y: a.py, z: a.pz, r: a.yaw || 0, t: 0, c: a.c, wd: +Math.max(a.wd, why === 'fight' ? .55 : 0).toFixed(2), il: +(a.il || 0).toFixed(2), ik: a.ik || 0, why, n: a.name || undefined }; if (A.mass(sp, a.g) > .002 && C.filter(q => !q.sh && !A.SP[q.s].coral).length < 24) C.push(c);
    let x, f; if (why === 'old') { x = `${N}寿终正寝，活了 ${Math.round(a.a)} 天`; f = n => `${n} ${U}${sp.n}寿终正寝`; } else if (why === 'fight' && by) { const same = by.s === s, B = nm(by); x = same ? `${by.name || sp.n}打死了${a.name || '同类'}` : `${N}被${B}咬死`; f = n => same ? `${n} ${U}${sp.n}被同类打死` : `${n} ${U}${sp.n}被${sn(by.s)}咬死`; }
    else if (why === 'fight') { x = `${N}伤重不治`; f = n => `${n} ${U}${sp.n}伤重不治`; } else if (why === 'ill') { const k = A.ILL[a.ik] || '病'; x = `${N}死于${k}`; f = n => `${n} ${U}${sp.n}死于${k}`; } else if (why === 'spent') { x = `${N}繁殖完成，耗尽体力死去`; f = n => `${n} ${U}${sp.n}繁殖后死去`; } else { const k = A.CAUSE[why] || '不明原因'; x = `${N}死于${k}`; f = n => `${n} ${U}${sp.n}死于${k}`; }
    this.log('die', x, { g: s + why + (by ? by.s : ''), f }); if (why === 'fight' || a.name || (this.dieT || 0) < this.t) { this.dieT = this.t + 30; this.tell(x, c, 'die', 6); }
  };
  const kill0 = P.kill; P.kill = function (b, a) {
    if (b.gone) return; tally(this, 'eaten'); const c = b.g < .36 && !b.sp.coral ? A.young(b.sp) : ''; if (b.duel) this.endDuel(b.duel); if (!c) return kill0.call(this, b, a);
    a.h = Math.max(0, a.h - clamp(A.mass(b.sp, b.g) / (A.mass(a.sp, a.g) * .1 + .01), .05, 1)); this.eco.stats.eaten++; this.remove(b); if (this.w && !macro(this)) this.w.fx.add(1, b.px, b.py, b.pz, 0, .1, 0, .08, 1, '#d8c8b0', .4, 2);
    const same = a.s === b.s; this.log('eat', same ? `${a.sp.n}吃掉了自己的${c}` : `${a.sp.n}吃掉了${b.sp.n}的${c}`, { g: 'ef' + a.s + b.s, f: n => same ? `${a.sp.n}吃掉了 ${n} 只自己的${c}` : `${a.sp.n}吃掉了 ${n} 只${b.sp.n}的${c}` });
  };

  /* when a day lasts seconds, quarrels are settled by odds, at the rate they are fought in real time */
  P.brawlFast = function (dt) {
    const L = this.ag, n = L.length; for (const a of L.slice()) {
      if (a.gone || a.sp.coral || a.g < .4 || a.car && a.car.k === 'mouth') continue; const T = A.temper(a.sp); if (T < .2) continue; let b = null, r = null; for (let i = 0; i < 8 && !b; i++) { const o = L[R() * n | 0]; if (!o || o === a || o.gone || o.sp.coral || o.g < .4) continue; r = A.rival(a.sp, o.sp); if (r) b = o; } if (!b) continue;
      const same = a.s === b.s, sx = (!same || T >= .9 ? 1 : a.sex || b.sex ? .5 : 1) * (same && T < .9 ? Math.min(1, 7 / (this.cnt[a.s] || 1)) : 1), room = clamp(Math.pow(600 / this.V, .3), .4, 1.5); if (R() > dt * 2.9 * r.k * sx * room) continue; const pa = A.power(a) ** 4, pb = A.power(b) ** 4, w = r.nip || R() < pa / (pa + pb) ? a : b, l = w === a ? b : a, k = A.deadly(w.sp, l.sp, r) * (same && w.sex !== l.sex ? .6 : 1);
      this.hurt(l, w, bite(k) * clamp(len(w) / len(l), .6, 1.6) * (2.4 + R() * 2.4), k); if (!r.nip && !w.gone) this.hurt(w, l, bite(k) * clamp(len(l) / len(w), .6, 1.6) * (.4 + R() * .9), k); l.boss = w;
    }
  };
  const bite = A.biteOf = k => .008 + .075 * k + .05 * k ** 6;
  /* how full the tank is for this species: 1 = as many as the water carries. Young pay first when it is crowded */
  P.packed = function (sp) { const F = LF[sp.id]; return Math.max((this.cnt[sp.id] || 0) / clamp(22 / Math.pow(sp.len, 1.3) * Math.sqrt(this.V / 600) * (F && F.m === 'swarm' ? .4 : 1), 3, 40), this.ag.length / (this.cap * .65)); };

  /* ───────── body: wounds close or fester, shells are shed, age shows. Returns a cause of death or null ───────── */
  P.body = function (a, dt) {
    const sp = a.sp, q = this.eco.water, F = LF[a.s], med = this.eco.med > 0, dirty = clamp(q.nh3 * 1.2 + q.no2 * .25 + Math.max(0, q.no3 - 30) / 90 + q.detritus * .3);
    a.old = clamp((a.a / a.l - .82) / .18); if (a.brd > 0) a.brd -= dt; if (a.im > 0) a.im -= dt; if (a.so > 0) a.so -= dt;
    if (a.wd > 0) { a.wd = Math.max(0, a.wd - dt * .3 * (1 - dirty * .9) * (1 - a.st * .6) * (a.h < .85 ? 1 : .3) * (a.il > .2 ? .2 : 1)); if (a.wd > .8) a.hp -= dt * .3; if (!a.il && !(a.im > 0) && fishy(a) && a.wd > .2 && R() < dt * a.wd * (.1 + dirty * .9)) this.infect(a, this.eco.w === 'F' && R() < .6 ? 1 : 3); }
    if (a.il > 0) {
      const hot = a.ik === 2 && this.eco.w === 'F' && q.temp >= 29.5; a.il += dt * (med ? -.9 : hot ? -.45 : .3 * (.6 + a.st)); if (a.il > .55) a.hp -= dt * (a.il - .3) * .62; if (a.il > 1) a.il = 1;
      if (a.il <= 0 || !med && R() < dt * .26 * (1 - a.st) * clamp(a.hp * 1.3)) { a.il = 0; a.im = 14; this.log('born', `${nm(a)}的${A.ILL[a.ik]}好了`, { g: 'cure' + a.s, f: n => `${n} ${A.unit(sp)}${sp.n}病愈` }); }
    } else if (fishy(a) && !sp.deep && !(a.im > 0) && !med) { const p = dt * ((this.ich || 0) * .5 * (1 + a.st * 2) * (this.cnt.cleaner ? .5 : 1) + .00025 * (a.st > .4 ? 8 : 1) * (a.fresh > 0 ? 4 : 1)); if (R() < p) this.infect(a, 2); }
    if (med && ['crust', 'snail', 'ceph', 'echi', 'cnid', 'insect'].includes(sp.cls)) { a.hp -= dt * (.4 + .6 * a.c); if (a.hp <= 0) return 'med'; }
    if (moults(sp) && (a.mt -= dt) <= 0) { if (a.car) a.mt = .4; else { const r = this.moult(a); if (r) return r; } }
    if (a.car) this.carry_(a, dt); if (a.car && a.car.k === 'mouth' || a.nest && F && F.m === 'brood') a.h = Math.min(a.h, .9);
    a.hp = Math.min(a.hp, 1 - a.wd * .72); a.fat += ((a.car ? a.car.k === 'live' ? .1 + .9 * a.car.t / a.car.d : a.car.k === 'pouch' ? .9 : 0 : F && a.sex && a.gv > .6 && sp.cls === 'fish' ? (a.gv - .6) * 1.1 : 0) - a.fat) * Math.min(1, dt * 6);
    if (a.once && a.a > a.l) return 'spent';
    if (a.g < .34 && F && F.m !== 'none') { const p = [.3, .26, .13, .05][F.r] * (1 + 4 * Math.max(0, q.nh3 - .2)) * (a.h > .85 ? 3 : 1); const cr = this.packed(sp); if (R() < dt * p * (1 + 10 * Math.max(0, cr - .5))) { if (OWN.has(F.m) && sp.cm < 40 && R() < .6) { const b = this.ag.find(o => o.s === a.s && o.g > .6); if (b) { this.kill(a, b); return null; } } return 'fry'; } } return null;
  };
  A.CAUSE.med = '药物中毒';
  P.infect = function (a, k) { a.il = .06; a.ik = k; const x = k === 2 ? `${nm(a)}身上出现白点` : `${nm(a)}的伤口${k === 1 ? '长了水霉' : '感染了'}`; this.log('warn', x, { g: 'ill' + k + a.s, f: n => k === 2 ? `${n} ${A.unit(a.sp)}${a.sp.n}得了白点病` : `${n} ${A.unit(a.sp)}${a.sp.n}${k === 1 ? '长了水霉' : '伤口感染'}` }); this.tell(x + (k === 2 ? '，会传染' : ''), a, 'warn', 12); };
  P.moult = function (a) {
    const sp = a.sp, C = this.eco.corpses; a.mt = moultDays(sp, a.g) * (.85 + R() * .3); if (R() < .004 + (a.st > .5 ? .05 : 0)) return 'moult'; a.so = .16; a.wd *= .4; a.st = Math.min(1, a.st + .08); if (C.filter(c => c.sh).length < 8) C.push({ s: a.s, g: a.g, x: a.px, y: a.py, z: a.pz, r: a.yaw, t: 0, c: a.c, sh: 1 });
    if (!macro(this) && MOVABLE(a)) { const h = this.hideFor(a, 12); a.mode = 'hide'; if (h) this.setGoal(a, h.x, h.y, h.z, 14); a.fT = 12 + R() * 8; } this.log('act', `${sp.n}蜕了一次壳`, { g: 'mo' + a.s, f: n => `${sp.n}蜕壳 ${n} 次` }); if (R() < .2) this.tell(`${nm(a)}蜕下一副空壳，新壳变硬前很脆弱`, a); return null;
  };
  const MOVABLE = a => ['swim', 'bottom', 'hover', 'crawl'].includes(a.sp.hab);

  /* hospital tank: a beaten or sick animal can be taken out and comes back mended */
  P.toWard = function (a) { const r = this.rec(a), d = +(.8 + a.wd * 1.6 + a.il).toFixed(2); (this.eco.ward = this.eco.ward || []).push({ r, d }); if (a.duel) this.endDuel(a.duel); this.remove(a); this._count(); if (this.w) this.w.bubbles(a.px, a.py, a.pz, 6, .06, .5); this.log('add', `把${nm(a)}移到隔离缸养伤`, { g: 'wd' + a.i }); return d; };
  P.fromWard = function (w) { const W = this.eco.ward, i = W.indexOf(w); if (i < 0) return null; W.splice(i, 1); const t = this.ter, r = Object.assign({}, w.r, { hp: Math.max(.6, 1 - w.d * .3), wd: w.d > .2 ? w.r.wd * .5 : 0, il: w.d > .2 ? w.r.il : 0, im: 14, st: .2, h: .2 }); r.p = [clamp(r.p[0], -t.hx + 1, t.hx - 1), t.level - .6 - A.SP[r.s].len * .2, clamp(r.p[2], -t.hz + .8, t.hz - .8)]; const a = this.spawn(r); a.fresh = 20; a.scare = .5; a.fy = -.5; this.ag.push(a); this._count(); if (this.w) this.w.ripple(a.px, a.pz, .3); this.log('add', `${nm(a)}养好伤，回到缸里`, { g: 'wb' + a.i }); this.tell(`${nm(a)}养好伤，回到缸里`, a); return a; };
  /* whole-tank medicine: clears the sickness, hard on anything without a backbone */
  P.medicate = function () { this.eco.med = 3; this.eco.water.bac *= .75; this.log('water', '下药治病，药效三天', { g: 'med', f: n => `下药 ${n} 次` }); };

  const life0 = P._life; P._life = function (dt) {
    let ich = 0, n = 0; for (const a of this.ag) if (fishy(a)) { n++; if (a.ik === 2) ich += a.il; } this.ich = n ? ich / Math.pow(n, .6) : 0; if (this.eco.med > 0) { this.eco.med = Math.max(0, this.eco.med - dt); for (const a of this.ag) if (a.sp.coral) a.hp -= dt * (.2 + .5 * a.c); }
    life0.call(this, dt); if (macro(this)) this.brawlFast(dt); this.eco.eggs.length && this.eco.eggs.forEach(e => { if (!e.i) e.i = this.eco.aid++; });
    const W = this.eco.ward; if (W) for (const w of W.slice()) { w.d -= dt; if (w.d <= 0) { w.d = 0; this.fromWard(w); } }
  };

  /* ───────── pairing ───────── */
  const adult = a => a.g > .74 && a.hp > .45 && !a.duel && !a.att, free = a => !a.car && !a.nest && !(a.brd > 0);
  const TURN = { clown: 1, tomato: 1, anthias: 0 }; /* when the leading sex is gone, the largest of the others changes over */
  P._breed = function (dt) {
    const eco = this.eco, by = {}, mac = macro(this); let load = this.ag.length; for (const e of eco.eggs) if (!e.m) load += e.n; for (const a of this.ag) if (!a.sp.coral && a.g > .5) (by[a.s] = by[a.s] || []).push(a); this.budding(dt);
    for (const s in by) {
      const F = LF[s], sp = A.SP[s], L = by[s]; if (TURN[s] !== undefined) { const to = TURN[s]; if (!L.some(a => (a.sex ? 1 : 0) === to) && !(eco.ward && eco.ward.some(w => w.r.s === s))) { const b = L.reduce((x, y) => y.g > x.g ? y : x); if (b.g > .8 && R() < dt * .4) { b.sex = b.x = to; b.gv = 0; this.log('act', `最大的${sp.n}转成了${to ? '雌' : '雄'}鱼`, { g: 'sx' + b.i }); this.tell(`最大的${nm(b)}转成了${to ? '雌' : '雄'}鱼`, b); } } }
      if (!F || F.m === 'none') continue; const alone = F.self || F.herm, room = clamp(1.6 - 1.6 * this.packed(sp)), carry = /live|berry|mouthF/.test(F.m), wait = Math.max(3, F.ev - (carry ? F.d : 0)) / TEN;
      for (const f of L) {
        if (!alone && !f.sex || !free(f) || f.once || f.g < .74) continue; const ok = f.hp > .6 && f.st < .5 && f.h < .8 && eco.w === sp.w && !(this.den > .3); if (ok) f.gv = Math.min(1.2, f.gv + dt / wait * (1.15 - f.st) * room * (sp.vol > this.V ? .25 : 1)); if (f.gv < 1 || !adult(f) || load >= this.cap) continue;
        let m = null; if (F.self) m = f; else { let bd = 1e9; for (const b of L) if (b !== f && (F.herm || !b.sex) && adult(b) && free(b)) { const d = H3(b.px - f.px, b.pz - f.pz) - b.g * 6; if (d < bd) { bd = d; m = b; } } } if (!m) continue;
        const h = this.hour; if (!mac && F.m === 'pelagic' && (h < 17 || h > 21.5)) continue; if (mac || m === f || !MOVABLE(f) || !MOVABLE(m)) this.lay(f, m, { x: f.px, y: f.py, z: f.pz }); else if (this.courts.length < 2 && f.mode !== 'flee' && f.mode !== 'hunt') this.startCourt(f, m, F); break;
      }
      /* a labyrinth male keeps his raft of bubbles in trim whether or not anyone is looking */
      if (F.m === 'nest') for (const m of L) if (!m.sex && m.g > .7 && m.hp > .5) { if (!m.bn) { const t = this.ter, sx = R() < .5 ? -1 : 1; m.bn = { x: +(sx * (t.hx * (.45 + R() * .4))).toFixed(2), z: +((R() - .5) * t.hz * 1.2).toFixed(2), q: 0 }; } m.bn.q = +clamp(m.bn.q + dt * (m.st < .4 ? .7 : -.4), 0, 1).toFixed(3); }
    }
  };
  /* anemones and corals split by their own rule, which the old bookkeeping already knows */
  P.budding = function (dt) {
    if (!this.nCoral || this.ag.length >= this.cap || this.den > .24) return; const by = {}; for (const a of this.ag) if (a.sp.coral && a.g > .74 && a.h < .6 && a.st < .36 && a.hp > .6) (by[a.s] = by[a.s] || []).push(a);
    for (const s in by) { const L = by[s], sp = A.SP[s], soft = clamp(26 / Math.pow(sp.len, 1.3) * Math.sqrt(this.V / 600), 2, 44), room = 1 - (this.cnt[s] || 0) / soft; if (room <= 0 || R() > 4.2 / A.lifeDays(sp) * L.length * room * dt * (sp.vol > this.V ? .15 : 1)) continue; const mum = L[R() * L.length | 0]; mum.h += .2; this._hatch(s, Math.max(1, Math.round(lerp(sp.brood[0], sp.brood[1], R()) * clamp(room + .3))), mum.x_ !== undefined ? mum.x_ : mum.px, mum.py, mum.pz, '分裂出'); }
  };

  const STYLE = { scatter: 'side', live: 'side', case: 'side', guard: 'turn', cave: 'turn', mouthF: 'turn', mouthM: 'turn', nest: 'wrap', pelagic: 'rise', pouch: 'rise', tail: 'rise' };
  P.siteFor = function (f, m, F) {
    const t = this.ter, Lm = (len(f) + len(m)) / 2, put = (x, z, y) => { x = clamp(x, -t.hx + Lm * .6 + .4, t.hx - Lm * .6 - .4); z = clamp(z, -t.hz + Lm * .5 + .3, t.hz - Lm * .5 - .3); return { x, z, y: y === undefined ? t.top(x, z) + .04 : y }; };
    const flat = (x, z, r) => { let b = put(x, z), bs = 9; for (let i = 0; i < 16; i++) { const q = i ? put(x + (R() - .5) * r, z + (R() - .3) * r) : b, e = .28, s = Math.abs(t.top(q.x + e, q.z) - t.top(q.x - e, q.z)) + Math.abs(t.top(q.x, q.z + e) - t.top(q.x, q.z - e)) + (q.y > t.level * .75 ? 2 : 0) + H3(q.x - x, q.z - z) * .05; if (s < bs) { bs = s; b = q; } } return b; };
    if (F.m === 'nest') { const b = m.bn || { x: f.px, z: f.pz }; return put(b.x, b.z, t.level - .1); }
    if (f.sp.sym === 'anemone') { const o = f.pal && !f.pal.gone && f.pal || this.ag.find(q => q.s === 'anemone' || q.s === 'carpet' || q.sp.host); if (o) { const r = len(o) * .5 + .35, n = R() * TAU; return flat(o.px + Math.cos(n) * r, o.pz + Math.sin(n) * r * .7, 2); } }
    if (F.m === 'guard' || F.m === 'cave' || F.m === 'brood') { const h = this.hideFor(m, 16) || this.hideFor(f, 99); if (h) return flat(h.x, h.z, 2.4); }
    if (F.m === 'scatter' || F.m === 'case') { let b = null, bd = 8; for (const p of this.eco.flora) { const k = A.FLORA[p.t]; if (!k || !k.plant) continue; const d = H3(p.x - f.px, p.z - f.pz) - p.s * .4; if (d < bd) { bd = d; b = p; } } if (b) return put(b.x, b.z, F.m === 'case' ? b.y + b.s * b.g * .5 : undefined); }
    return flat(f.px, f.pz, 1.6);
  };
  P.startCourt = function (f, m, F) {
    const p = this.siteFor(f, m, F), sty = f.sp.hab === 'crawl' ? 'claw' : STYLE[F.m] || 'side', C = { court: 1, a: m, b: f, w: m, l: f, on: 1, st: 'court', ph: 'meet', sty, rise: sty === 'rise', t: 0, T: 0, all: 0, p, c: { x: p.x, y: p.y, z: p.z }, th: R() * TAU, dir: R() < .5 ? -1 : 1, k: .5, r: { k: .5 }, nt: 0 };
    for (const x of [m, f]) { if (x.held) this.drop(x); x.duel = C; x.tw = x.beat = x.da_ = 0; x.rd = null; go(x, x.px, x.py, x.pz, x.v, 3); } m.foe = f; f.foe = m; this.courts.push(C); return C;
  };
  P.endCourt = function (C, done) { if (!C.on) return; C.on = 0; C.off = this.t; const i = this.courts.indexOf(C); if (i >= 0) this.courts.splice(i, 1); for (const x of [C.a, C.b]) { x.duel = null; x.foe = null; x.da_ = 0; x.beat = 0; x.tw = 0; x.dg = 0; x.kc = 6 + R() * 6; x.tT = 0; x.think = .05; if (x.mode === 'court') x.mode = 'wander'; } if (!done) { C.b.gv = Math.min(C.b.gv, .9); return; } if (!C.a.gone && !C.b.gone) this.lay(C.b, C.a, C.p); };
  const ed0 = P.endDuel; P.endDuel = function (D, done) { return D.court ? this.endCourt(D) : ed0.call(this, D, done); };
  const br0 = P.brawls; P.brawls = function (dt) { br0.call(this, dt); for (let i = this.courts.length - 1; i >= 0; i--) { const C = this.courts[i]; if (C) this._court(C, dt); } };
  P._court = function (C, dt) {
    const { a: m, b: f, c, p } = C, lm = len(m), lf = len(f), Lm = (lm + lf) / 2, cr = C.sty === 'claw', T = this.t, fx = this.w && this.w.fx; C.t += dt; C.all += dt;
    if (m.gone || f.gone || m.att || f.att || m.stun > 0 || f.stun > 0 || C.all > 48) return this.endCourt(C); m.mode = f.mode = 'court';
    if (C.ph === 'meet') {
      const ty = cr ? 0 : p.y + (C.sty === 'wrap' ? -Lm * .7 : Lm * .4), df = H3(f.px - p.x, cr ? 0 : f.py - ty, f.pz - p.z), d = H3(m.px - f.px, cr ? 0 : m.py - f.py, m.pz - f.pz), near = d < 2 + Lm; go(f, p.x, ty, p.z, f.sp.spd * (df > 2 ? 1.15 : .5), 4); go(m, f.px - Math.cos(f.yaw) * lf * .5, f.py, f.pz + Math.sin(f.yaw) * lf * .5, m.sp.spd * (near ? 1 : 1.7), 5); m.da_ = near ? .7 : .1; m.beat = near ? .4 : 0;
      if (df < 1.1 + lf * .6 && d < 1.3 + Lm || C.t > 9 && d < 2.4 + Lm) { c.x = (f.px + m.px) / 2; c.z = (f.pz + m.pz) / 2; c.y = C.sty === 'wrap' ? p.y - Lm * .6 : C.sty === 'turn' ? Math.max(p.y + Lm * .4, (f.py + m.py) / 2 - 1) : (f.py + m.py) / 2; C.y0 = c.y; C.ph = 'dance'; C.t = 0; C.T = 4 + R() * 3; C.th = f.yaw; const who = A.short(f.sp); if (T > (this.crtT || 0)) { this.crtT = T + 70; this.tell(C.sty === 'wrap' ? `${who}在泡巢下求偶` : `一对${who}在求偶`, C); } } else if (C.t > 16) this.endCourt(C); return;
    }
    const lay = C.ph !== 'dance', k = Math.min(1, C.t * 1.4) * 6, q = Math.min(1, C.t / C.T), puff = (n, y, col, s, up) => { if (fx) for (let i = 0; i < n; i++) fx.add(3, f.px + (R() - .5) * lf * .4, y + (R() - .5) * lf * .15, f.pz + (R() - .5) * lf * .4, (R() - .5) * .35, up + (R() - .5) * .12, (R() - .5) * .35, s * (.7 + R() * .6), 3.4 + R() * 2.4, col, .95); }, egg = LF[f.s].c || '#f6e8c4';
    if (C.sty === 'claw') { this._centre(C, Lm * .7); const ux = Math.cos(C.th), uz = -Math.sin(C.th), r = Lm * (lay ? .3 : .46); C.th += C.dir * .22 * dt; hold(m, c.x + ux * r, 0, c.z + uz * r, C.th + Math.PI, 5); hold(f, c.x - ux * r, 0, c.z - uz * r, C.th, 5); m.da_ = lay ? .15 : .5 + .5 * Math.sin(T * 3); f.da_ = 0; m.beat = .4; }
    else if (C.sty === 'rise') {
      const top = this.ter.level - Lm * .55, pouch = LF[f.s].m !== 'pelagic', go1 = lay ? 1 : q; c.y = lerp(C.y0, Math.max(C.y0, pouch ? lerp(C.y0, top, .6) : top), go1 * go1 * (3 - 2 * go1)); this._centre(C, Lm * .5); C.th += C.dir * .5 * dt; const r = pouch ? Lm * .17 : Lm * .1, h = C.th + Math.PI / 2, cx = Math.cos(C.th), cz = -Math.sin(C.th);
      hold(m, c.x + cx * r, c.y, c.z + cz * r, pouch ? C.th + Math.PI : h, k + 2); hold(f, c.x - cx * r, c.y + Lm * .03, c.z - cz * r, pouch ? C.th : h, k + 2); m.beat = f.beat = lay ? 1 : .4; m.da_ = .8; if (lay && fx && !pouch && R() < dt * 9) { puff(3, f.py, '#fff6e2', .018, .25); fx.add(1, f.px, f.py, f.pz, (R() - .5) * .2, .2, (R() - .5) * .2, .1 + Lm * .1, 3, '#f4f0e4', .3, 2.4); }
    } else if (C.sty === 'wrap') {
      if (!lay) { const r = Lm * .34 + .08; C.th += C.dir * .9 * dt; const cx = Math.cos(C.th), cz = -Math.sin(C.th); hold(f, c.x, c.y, c.z, C.th * .4, k); hold(m, c.x + cx * r, c.y + .04, c.z + cz * r, C.th + C.dir * Math.PI / 2, k); m.da_ = 1; m.beat = .7; }
      else { const y = c.y - .1 * Math.sin(C.t * 1.4) - .1, h = C.th * .4; hold(f, c.x, y - Lm * .05, c.z, h, 7); hold(m, c.x, y + Lm * .07, c.z, h + 1.35, 7); f.tw = 2.3; m.tw = -1; m.beat = .25; f.beat = .1; m.bend = 1.2; if (R() < dt * 5) puff(1, y - Lm * .16, '#fffaf0', .026, -.28); }
    } else if (C.sty === 'turn') { /* head to tail over the chosen spot */
      const r = Lm * .19 + .1, w = 1.3 / (.6 + Lm * .4); C.th += C.dir * w * dt; c.y += (Math.max(p.y + Lm * (lay ? .24 : .4), this.ter.top(c.x, c.z) + Lm * .2) - c.y) * Math.min(1, dt * 1.5); c.x += (p.x - c.x) * dt; c.z += (p.z - c.z) * dt; this._centre(C, Lm * .6); const cx = Math.cos(C.th), cz = -Math.sin(C.th), h = C.th + C.dir * Math.PI / 2; hold(m, c.x + cx * r, c.y, c.z + cz * r, h, k); hold(f, c.x - cx * r, c.y, c.z - cz * r, h + Math.PI, k); m.da_ = .75; m.beat = lay ? .9 : .5; f.beat = lay ? .3 : .15; if (lay && R() < dt * 4) puff(1, f.py - lf * .18, egg, .024, -.4);
    } else { /* side by side, shivering */
      const r = .55 + Lm * .65, w = (lay ? .35 : .95) / (.6 + Lm * .45); C.th += C.dir * w * dt; this._centre(C, r + Lm * .3); const cx = Math.cos(C.th), cz = -Math.sin(C.th), h = C.th + C.dir * Math.PI / 2, g = lay ? Lm * .1 + .02 : Lm * .2 + .06 * Math.sin(T * 2.2); hold(f, c.x + cx * r, c.y, c.z + cz * r, h, k); hold(m, c.x + cx * (r + g), c.y + Lm * .03, c.z + cz * (r + g), h, k); m.da_ = .6; m.beat = lay ? 1 : .55; f.beat = lay ? .8 : .1; if (lay && LF[f.s].m !== 'live' && R() < dt * 8) puff(2, f.py - lf * .1, egg, .02, -.3);
    }
    if (C.t > C.T) { if (!lay) { C.ph = C.sty === 'wrap' ? 'lock' : 'spawn'; C.t = 0; C.T = C.sty === 'wrap' ? 6 : 3 + R() * 2; } else { const up = C.sty === 'rise' && LF[f.s].m === 'pelagic'; if (up) puff(26, f.py + .05, '#fff6e2', .018, .18); this.endCourt(C, 1); if (up) for (const x of [m, f]) if (!x.gone) { x.mode = 'flee'; x.fx = R() - .5; x.fy = -2; x.fz = R() - .5; x.fT = .7; } } }
  };

  /* ───────── eggs ───────── */
  const shown = (F, n, cr = 0) => { if (F.r > 1) n = Math.ceil(n * clamp(1.35 - cr, .06, 1)); if (!F.r) return 0; if (F.r === 1) return R() < .22 ? Math.min(n, 1 + (R() * 2.6 | 0)) : 0; return clamp(Math.round(1.6 * Math.sqrt(Math.min(n, 90)) * (F.r === 3 ? 1 : .5) * (.7 + R() * .6)), 1, Math.min(n, 14)); };
  P.lay = function (f, m, p) {
    const sp = f.sp, F = LF[f.s], E = this.eco.eggs, n = Math.max(1, Math.round(F.n * (.7 + R() * .6) * (.55 + .45 * f.g))), d = Math.max(.12, F.d / TEN * (.9 + R() * .2)), S = f.s, many = A.grains(n), N = nm(f), egg = (x, o) => this.log('egg', x, Object.assign({ g: 'egg' + S, f: k => `${sp.n}产卵 ${k} 次` }, o)); f.gv = 0; f.h = Math.min(1, f.h + .1); f.st = Math.min(1, f.st + .03);
    if (F.once) { f.once = 1; f.l = Math.min(f.l, f.a + d + .5 + R()); if (m !== f && sp.cls === 'ceph') { m.once = 1; m.l = Math.min(m.l, m.a + 4 + R() * 5); } }
    const who = /mouthM|pouch|tail/.test(F.m) ? m : f, k = { live: 'live', mouthF: 'mouth', mouthM: 'mouth', pouch: 'pouch', tail: 'tail', berry: 'berry', swarm: 'bud', split: 'bud' }[F.m];
    if (k) { who.car = { k, n, t: 0, d }; if (k === 'live') this.log('egg', `${sp.n}怀胎了`, { g: 'egg' + S, f: q => `${sp.n}怀胎 ${q} 次` }); else if (k !== 'bud') { const x = `${sp.n}${{ mouth: (who === f ? '雌鱼' : '雄鱼') + '把卵含进嘴里', pouch: '雄性接过一袋卵', tail: '雄性把卵贴在尾下', berry: '抱卵了' }[k]}，约 ${many}`; egg(x); this.tell(x, who); } return; }
    if (F.m === 'pelagic' || F.m === 'cast') { egg(`${sp.n}${F.m === 'pelagic' ? '黄昏上冲' : ''}散出约 ${many}卵`); this.tell(`${N}${F.m === 'pelagic' ? '冲上水面' : ''}散出约 ${many}卵，随水漂走了`, f); if (F.r && R() < .16) E.push({ i: this.eco.aid++, s: S, n: Math.min(n, 300), x: p.x, y: p.y, z: p.z, t: 0, d: d + .8, m: 'drift', fr: 1 }); return; }
    const t = this.ter, e = { i: this.eco.aid++, s: S, n, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), t: 0, d, m: F.m, fr: 1 }; if (macro(this)) { const q = this.siteFor(f, m, F); e.x = +q.x.toFixed(2); e.y = +q.y.toFixed(2); e.z = +q.z.toFixed(2); } else if (F.m !== 'nest' && F.m !== 'case') e.y = +(t.top(e.x, e.z) + .04).toFixed(2); E.push(e);
    if (F.m === 'guard') { f.nest = m.nest = e.i; } else if (F.m === 'cave' || F.m === 'nest') m.nest = e.i; else if (F.m === 'brood') f.nest = e.i;
    const x = `${sp.n}${F.m === 'nest' ? '在泡巢里' : F.m === 'scatter' ? '在水草间' : F.m === 'cave' ? '在洞里' : ''}产下约 ${many}卵`; egg(x); this.tell(x, { x: e.x, y: e.y, z: e.z, s: S, g: f.g, spot: 1 });
    if (F.m === 'nest' && !macro(this) && !f.gone && !m.gone) { const D = this.startDuel(m, f, { k: .5, nip: 1, x: '', say: `雄${A.short(sp)}把产完卵的雌鱼赶离泡巢` }); D.soft = 1; }
  };
  /* young that a parent carries: born, spat out or shaken loose when the time is up */
  P.carry_ = function (a, dt) {
    const c = a.car, F = LF[a.s], sp = a.sp; c.t += dt; if ((c.k === 'mouth' || c.k === 'berry') && (a.hp < .3 || a.st > .75)) { a.car = null; this.log('egg', `${sp.n}受了惊吓，丢掉了整窝卵`, { g: 'ab' + a.s, f: n => `${sp.n}弃卵 ${n} 次` }); return; } if (c.t < c.d) return; a.car = null; a.h = Math.max(a.h, .45);
    const n = shown(F, c.n, this.packed(sp)), Y = A.young(sp); if (!n) { this.log('egg', `${sp.n}的幼体孵出后漂散，没有活下来`, { g: 'lost' + a.s, f: k => `${sp.n}的幼体漂散 ${k} 批，没有活下来` }); return; }
    const got = this._hatch(a.s, n, a.px, a.py - len(a) * .08, a.pz, '', { mum: c.k === 'mouth' || c.k === 'live' && sp.hab === 'swim' && a.s !== 'guppy' ? a.i : 0, quiet: 1 }); if (!got) return; const x = c.k === 'live' ? `${sp.n}生下 ${got} 只${Y}` : c.k === 'mouth' ? `${sp.n}吐出 ${got} 只${Y}` : c.k === 'pouch' ? `雄${A.short(sp)}生下 ${got} 只${Y}` : c.k === 'bud' ? `${sp.n}增殖出 ${got} 只` : `${sp.n}的${Y}孵出来了，${got} 只`;
    this.log('born', x, { g: 'born' + a.s, n: got, f: k => `${sp.n}迎来 ${k} 只${Y}` }); this.tell(x, a); if (this.w && !macro(this)) this.w.fx.add(1, a.px, a.py, a.pz, 0, .1, 0, .2 + len(a) * .1, 1.6, '#f4efe0', .3, 2);
  };
  const FG = { blacktip: .34, leopardshark: .26, wobbegong: .26, manta: .4, stingray: .28, bluespot: .28, torpedo: .24, foureye: .24, nautilus: .2, anemone: .3, frontosa: .17 }, hatch0 = P._hatch;
  P._hatch = function (s, n, x, y, z, verb, o = {}) {
    const sp = A.SP[s]; if (sp.coral) return hatch0.call(this, s, n, x, y, z, verb); n = Math.min(n, Math.max(0, this.cap - this.ag.length)); if (!n) return 0; const g = FG[s] || (LF[s] && /live|mouth|split/.test(LF[s].m) ? .17 : .14);
    for (let i = 0; i < n; i++) { const r = A.mkAnimal(this.eco, s, { g: +(g * (.92 + R() * .16)).toFixed(3), a: 0, h: .2, x: R() < .5 ? 0 : 1 }); if (o.mum) r.mu = o.mum; r.p = [x + (R() - .5) * .5, y + (R() - .3) * .25, z + (R() - .5) * .5]; this.ag.push(this.spawn(r)); }
    this.eco.stats.born += n; this.cnt[s] = (this.cnt[s] || 0) + n; if (!o.quiet) { const Y = A.young(sp); this.log('born', `${sp.n}的卵孵化，${n} 只${Y}活了下来`, { g: 'born' + s, n, f: k => `${sp.n}迎来 ${k} 只${Y}` }); this.tell(`${sp.n}的卵孵化了，${n} 只${Y}`, { x, y, z, s, g: .3, spot: 1 }); } return n;
  };
  const byId = (S, i) => { if (!i) return null; for (const a of S.ag) if (a.i === i) return a; return null; };
  const robs = a => !a.sp.coral && (fishy(a) || a.sp.cls === 'crust' || a.sp.cls === 'snail' && a.sp.id !== 'clam') && a.g > .3 && !a.sp.still && a.sp.hab !== 'sess' && a.s !== 'seahorse';
  P._eggs = function (dt) {
    const E = this.eco.eggs; if (!E.length) return; const mac = macro(this), thieves = this.ag.reduce((n, a) => n + (robs(a) ? 1 : 0), 0);
    for (let i = E.length - 1; i >= 0; i--) {
      const e = E[i], sp = A.SP[e.s], F = LF[e.s] || {}; e.t += dt; if (e.fr === undefined) e.fr = 1; const G = e.i ? this.ag.filter(a => a.nest === e.i) : [];
      if (e.m !== 'drift') { const kin = this.cnt[e.s] || 0, hide = e.m === 'cave' ? .3 : e.m === 'brood' ? .1 : 1; e.fr -= dt * (.12 + Math.min(1.6, Math.max(0, thieves - kin * .6) / 9) * (mac ? .8 : .3)) * (G.length ? .14 : 1) * hide * (F.r ? 1 : .5) * (.5 + R()); }
      if (e.fr <= .04) { E.splice(i, 1); for (const a of G) a.nest = 0; this.log('eat', `${sp.n}的一窝卵被吃光了`, { g: 'eg' + e.s, f: n => `${sp.n}的卵被吃光 ${n} 窝` }); this.tell(`${sp.n}的一窝卵被吃光了`, { x: e.x, y: e.y, z: e.z, s: e.s, g: .5, spot: 1 }); continue; }
      if (e.t <= e.d) continue; E.splice(i, 1); for (const a of G) { a.nest = 0; a.kc = 3; }
      const n = LF[e.s] && e.m ? shown(F, Math.max(1, e.n * e.fr), this.packed(sp)) : Math.max(1, Math.round(e.n * e.fr)); if (!n) { this.log('egg', `${sp.n}的卵孵化了，幼体没有活下来`, { g: 'lost' + e.s, f: k => `${sp.n}孵化 ${k} 次，幼体没有活下来` }); if (G.length) this.tell(`${sp.n}的卵孵化了，幼体太小，没有活下来`, { x: e.x, y: e.y, z: e.z, s: e.s, g: .5, spot: 1 }); continue; }
      const mum = e.m === 'guard' && G[0]; this._hatch(e.s, n, e.x, e.m === 'nest' ? e.y - .2 : e.y + .15, e.z, '', { mum: mum ? mum.i : 0 }); if (mum) for (const a of G) a.brd = 1.6;
    }
  };

  /* ───────── parents, thieves and fry in motion ───────── */
  /* true when the animal is busy with its brood and should not look for anything else to do */
  P.tend = function (a) {
    const t = this.ter, L = len(a); let x, y, z, r; if (a.nest) { const e = this.eco.eggs.find(q => q.i === a.nest); if (!e) { a.nest = 0; return false; } x = e.x; y = e.y; z = e.z; r = 1.7 + L * .9; } else { x = a.px; y = a.py; z = a.pz; r = 1.3 + L * .6; }
    if (!(a.kc > 0) && a.hp > .3) for (const b of this.ag) { if (b === a || b.sp.coral || b.duel || b.nest === a.nest && a.nest || b.g < .3 && b.s === a.s || b.s === a.s && b.brd > 0 || !MOVABLE(b) || b.sp.still || len(b) < L * .16 || A.friends(a.sp, b.sp) || crawls(a) !== crawls(b) && len(b) > L * 1.4) continue; const d = H3(b.px - x, b.py - y, b.pz - z) - len(b) * .3; if (d > r || A.canEat(b.sp, b.g, a.sp, a.g)) continue; const D = this.startDuel(a, b, { k: .55, nip: 1, x: a.nest ? '，护着卵' : '，护着幼鱼', say: a.s === b.s ? `${A.short(a.sp)}护着${a.nest ? '卵' : '幼鱼'}，把同类赶开` : '' }); D.soft = 1; a.kc = 2; b.rd = null; return true; }
    if (!a.nest) return false; if (a.mode !== 'brood' || a.tT <= 0) { a.mode = 'brood'; const n = R() * TAU, q = (.12 + R() * .3) * (.5 + L); x = clamp(x + Math.cos(n) * q, -t.hx + L * .5, t.hx - L * .5); z = clamp(z + Math.sin(n) * q * .7, -t.hz + L * .4, t.hz - L * .4); this.setGoal(a, x, crawls(a) ? 0 : clamp(y + (y > t.level * .7 ? -L * (.3 + R() * .2) : L * (.25 + R() * .3)), t.ground(x, z) + L * .2, t.level - L * .15), z, 1 + R() * 2.6); } return true;
  };
  const rv0 = P.rivalry; P.rivalry = function (a, awake) {
    if ((a.nest || a.brd > 0) && this.tend(a)) return true; if (a.so > 0 || a.car && (a.car.k === 'mouth' || a.car.k === 'pouch')) return false;
    if (a.rd) { const e = a.rd; if (e.fr > .04 && a.tT > 0 && this.eco.eggs.includes(e)) { if (H3(e.x - a.px, crawls(a) ? 0 : e.y - a.py, e.z - a.pz) < len(a) * .6 + .45 && a.bc <= 0) { a.bc = .8; a.actT = .2; e.fr -= .05 + .05 * Math.min(1, len(a)); a.h = Math.max(0, a.h - .03); if (R() < .35) a.rd = null; } if (a.rd) { a.mode = 'graze'; return true; } } a.rd = null; }
    if (this.eco.eggs.length && !macro(this) && a.h > .08 && R() < .035 && robs(a)) { const t = this.ter, e = this.eco.eggs[R() * this.eco.eggs.length | 0], F = LF[e.s]; if (e.m !== 'drift' && e.m !== 'brood' && a.nest !== e.i && !(F && a.s === e.s && /guard|cave|nest|brood/.test(F.m)) && H3(e.x - a.px, e.z - a.pz) < 11 && !(crawls(a) && e.y > t.top(e.x, e.z) + 1)) { a.rd = e; a.mode = 'graze'; a.cg = null; this.setGoal(a, e.x, crawls(a) ? 0 : clamp(e.y + len(a) * .15, .2, t.level - len(a) * .15), e.z, 7); return true; } }
    return rv0.call(this, a, awake);
  };
  const th0 = P.thinkA; P.thinkA = function (a) { /* a mouth full of eggs cannot eat; a brooding octopus will not */
    if (a.sp.coral) return th0.call(this, a); const fast = a.car && a.car.k === 'mouth' || a.nest && LF[a.s].m === 'brood'; if (fast) { const h = a.h; a.h = 0; th0.call(this, a); a.h = h; return; } th0.call(this, a);
  };
  const ng0 = P.newGoal; P.newGoal = function (a) { if (a.mum && a.g < .42) { const m = byId(this, a.mum); if (m && m.g > a.g * 1.6) { const t = this.ter, r = .25 + len(m) * .45; this.setGoal(a, clamp(m.px + (R() - .5) * r * 2, -t.hx + .3, t.hx - .3), clamp(m.py + (R() - .3) * r, t.ground(m.px, m.pz) + .1, t.level - .1), clamp(m.pz + (R() - .5) * r * 2, -t.hz + .3, t.hz - .3), .7 + R() * 1.2); return; } a.mum = 0; } ng0.call(this, a); };

  /* fish that would never hunt still swallow a hatchling that fits the mouth */
  const ce0 = A.canEat, SNACK = {}, snack = p => SNACK[p.id] === undefined ? SNACK[p.id] = p.cls === 'fish' && p.gape > .05 && p.hab !== 'sess' && !p.still && ['worm', 'crust', 'insect', 'flake', 'meat', 'fish'].some(t => A.eats(p, t)) && !['zebrapleco', 'seahorse', 'seadragon', 'manta', 'mola', 'paddlefish', 'cory'].includes(p.id) : SNACK[p.id];
  A.snacks = snack; const OWN = new Set(['scatter', 'live', 'pelagic']);
  A.canEat = (p, pg, q, qg, pack) => { if (qg < .34 && q.cls === 'fish' && snack(p) && !q.toxic) { if (p === q && !(OWN.has((LF[p.id] || {}).m) && p.cm < 40)) return false; if (q.len * qg < p.len * pg * .3 && pg > .5) return !A.friends(p, q); } return ce0(p, pg, q, qg, pack); };

  /* ───────── the dead stay where they fell ───────── */
  P.pickBody = function (ray) { let best = null, bd = 1e9; for (const c of this.eco.corpses) { if (A.SP[c.s].coral || c.x === undefined) continue; const L = A.SP[c.s].len * c.g, x = c.x - ray.o.x, y = c.y - ray.o.y, z = c.z - ray.o.z, t = x * ray.d.x + y * ray.d.y + z * ray.d.z; if (t < 0) continue; const d = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)); if (d < L * .4 + .25 && t + d * 3 < bd) { bd = t + d * 3; best = c; } } return best && { c: best, d: bd }; };
  P.clearBody = function (c) { const C = this.eco.corpses, i = C.indexOf(c); if (i < 0) return; C.splice(i, 1); if (this.w) this.w.bubbles(c.x, c.y, c.z, 5, .05, .4); this.log('water', c.sh ? `捞走一副${sn(c.s)}的空壳` : `捞走${sn(c.s)}的尸体`, { g: 'cb', f: n => `清理残骸 ${n} 次` }); };
  A.bodyText = c => c.sh ? `${sn(c.s)}蜕下的空壳` : `${c.n || sn(c.s)}的尸体，${{ old: '寿终正寝', fight: '死于争斗', ill: `死于${A.ILL[c.ik] || '病'}`, spent: '繁殖后力竭而死' }[c.why] || '死于' + (A.CAUSE[c.why] || '不明原因')}`;

  /* ───────── drawing eggs: [x, y, z, size, colour] ───────── */
  const PTS = new WeakMap(), col = {}, C3 = c => col[c] || (col[c] = new THREE.Color(c));
  const pts = (S, e) => {
    let L = PTS.get(e); if (L) return L; L = []; const t = S.ter, r = A.rng((e.x * 91 + e.z * 57 + (e.i || 1) * 13) | 0), F = LF[e.s] || {}, sp = A.SP[e.s], big = clamp(.016 + sp.len * .011, .018, .06), c = F.c || (e.m === 'scatter' ? '#f3e6c0' : e.m === 'nest' ? '#fbf8ee' : '#f2d9a8'), n = Math.round(clamp(Math.sqrt(e.n) * 2.6, 3, 64)), top = (x, z) => t.top(clamp(x, -t.hx + .1, t.hx - .1), clamp(z, -t.hz + .1, t.hz - .1));
    if (e.m === 'scatter') for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.pow(r(), .6) * .8, x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d; L.push([x, top(x, z) + .03 + (r() < .45 ? r() * .9 : 0), z, big * .8, c]); }
    else if (e.m === 'nest') for (let i = 0; i < Math.min(n, 34); i++) { const a = r() * TAU, d = Math.sqrt(r()) * .34; L.push([e.x + Math.cos(a) * d, t.level - .075 - r() * .03, e.z + Math.sin(a) * d, big * .75, c]); }
    else if (e.m === 'brood') for (let i = 0; i < 44; i++) { const s = i % 9, a = s * .7 + r() * .1, k = Math.floor(i / 9); L.push([e.x + Math.cos(a) * .24, top(e.x, e.z) + .5 - k * .09, e.z + Math.sin(a) * .24, big * .8, c]); }
    else { /* a neat patch, egg beside egg */ const st = big * 1.9; for (let i = 0; i < n; i++) { const d = st * .56 * Math.sqrt(i), a = i * 2.39996, x = e.x + Math.cos(a) * d, z = e.z + Math.sin(a) * d * (e.m === 'case' ? .5 : 1); L.push([x, e.m === 'case' && e.y > top(x, z) + .3 ? e.y + Math.sin(i * 7.3) * .2 : top(x, z) + big * .7, z, big, c]); } } PTS.set(e, L); return L;
  };
  const eg = [], fm = [], put = (L, i, x, y, z, s, c) => { const o = L[i] || (L[i] = { x: 0, y: 0, z: 0, s: 0, c: null }); o.x = x; o.y = y; o.z = z; o.s = s; o.c = C3(c); };
  P.drawBrood = function (w) {
    let n = 0, k = 0; for (const e of this.eco.eggs) { if (e.m === 'drift') continue; const L = pts(this, e), m = Math.ceil(L.length * clamp(e.fr === undefined ? 1 : e.fr)), dark = clamp((e.t / e.d - .6) * 1.4) * .4; for (let i = 0; i < m && n < 700; i++) { const q = L[i]; put(eg, n++, q[0], q[1], q[2], q[3] * (1 - dark * .2), q[4]); } }
    for (const a of this.ag) {
      if (a.car && (a.car.k === 'berry' || a.car.k === 'tail') && n < 660) { const F = LF[a.s], L = len(a) * a.fade, c = F.c || '#e8a060', tail = a.car.k === 'tail', m = Math.min(tail ? 34 : 26, 6 + Math.round(Math.sqrt(a.car.n) * 1.6)), s = clamp(L * (tail ? .012 : .024), .011, .09), ux = Math.cos(a.yaw), uz = -Math.sin(a.yaw), sx = Math.sin(a.yaw), sz = Math.cos(a.yaw); for (let i = 0; i < m; i++) { const u = (i % 9) / 9, v = ((i * 5) % 7) / 6 - .5, h = ((i * 3) % 5) / 4, lx = L * (tail ? -.12 - u * .24 : a.sp.m.k === 'crab' ? .06 - u * .16 : -.02 - u * .24), ly = L * (tail ? -.045 - u * .2 - h * .015 : -.01 - h * .03) + (tail ? 0 : L * .055), lz = L * v * (tail ? .03 : .09); put(eg, n++, a.px + ux * lx + sx * lz + a.up.x * (crawls(a) ? ly : 0), a.py + ly, a.pz + uz * lx + sz * lz, s, c); } }
      if (a.bn && a.bn.q > .04 && k < 220) { const r = A.rng((a.i * 71) | 0), m = Math.round(a.bn.q * 60), y = this.ter.level; for (let i = 0; i < m && k < 240; i++) { const an = r() * TAU, d = Math.sqrt(r()) * .4 * (.5 + .5 * a.bn.q), s = .028 + r() * .034; put(fm, k++, a.bn.x + Math.cos(an) * d, y - .035 + r() * .03 * (1 - d) + Math.sin(this.t * 1.3 + i) * .004, a.bn.z + Math.sin(an) * d, s, '#eef7f6'); } }
    }
    eg.length = n; fm.length = k; w.drawFood('egg', eg); w.drawFood('foam', fm);
  };
  /* what is going on with this one, for its card */
  A.broodText = (S, a) => { const F = LF[a.s]; if (a.sp.coral || !F) return ''; const d = v => v < .15 ? '马上就好' : `还要 ${v < 1 ? '不到 1' : Math.round(v)} 天`; if (a.car) { const c = a.car; return ({ live: '怀着胎', mouth: `嘴里含着约 ${A.grains(c.n)}卵，不吃东西`, pouch: '育儿袋里揣着卵', tail: '尾下贴着卵', berry: `腹下抱着约 ${A.grains(c.n)}卵`, bud: '正在增殖' })[c.k] + '，' + d(c.d - c.t); } if (a.nest) { const e = S.eco.eggs.find(q => q.i === a.nest); return e ? `守着约 ${A.grains(Math.max(1, Math.round(e.n * e.fr)))}卵，${d(e.d - e.t)}` : ''; } if (a.brd > 0) return '带着刚孵出的幼鱼'; if (a.so > 0) return '刚蜕壳，身体还软'; if (F.m !== 'none' && a.g > .74 && (a.sex || F.self || F.herm) && a.gv > .75) { const alone = !F.self && !S.ag.some(b => b !== a && b.s === a.s && b.g > .74 && (F.herm || !b.sex)); return alone ? '到了繁殖期，还没有配偶' : '快要繁殖了'; } return ''; };
})(window.AQ);
