/* eco.js — the living bookkeeping: water chemistry, hunger, growth, breeding, predation odds, ageing and the logbook.
   1 tank-day = 180 s at 1×. Lifespans are compressed 1:10 (one tank-day ≈ ten real days). */
'use strict';
(function (A) {
  const { clamp, lerp, smooth, rng } = A, R = Math.random;
  A.DAY = 180; const SQUEEZE = 10;
  A.SP = Object.fromEntries(A.SPECIES_LIST.map(s => { if (!s.len) s.len = .5 * Math.pow(s.cm / 3, .58); return [s.id, s]; }));
  const CLS = { fish: 'fish', crust: 'crust', insect: 'crust', snail: 'snail', ceph: 'ceph', jelly: 'jelly', echi: 'echi', worm: 'worm', amph: 'amph', cnid: 'coral', rept: 'fish' };
  A.CLS_N = { fish: '鱼类', crust: '甲壳类', insect: '昆虫', snail: '软体', ceph: '头足类', jelly: '水母', echi: '棘皮动物', worm: '环节动物', amph: '两栖类', cnid: '刺胞动物', rept: '爬行类' };
  A.TIERS = ['温和', '领地性', '凶猛', '顶级掠食']; A.WATERS = { F: '淡水', B: '半咸水', S: '海水' };
  A.DIET_N = { flake: '人工饲料', plankton: '浮游生物', worm: '蠕虫', meat: '肉块', fish: '鱼', crust: '虾蟹', snail: '贝螺', echi: '海星海胆', ceph: '章鱼乌贼', plant: '水草', algae: '藻类', detritus: '有机碎屑', coral: '珊瑚', light: '光合共生', jelly: '水母', amph: '蛙与蝾螈', insect: '昆虫' };

  A.FOODS = {
    flake: { n: '薄片', d: '漂在水面再缓缓下沉，中上层鱼最爱', tags: ['flake'], e: .13, n0: 16, s: .13, sink: .28, float: 3, wob: 1 },
    pellet: { n: '沉底颗粒', d: '直落缸底，喂鼠鱼、虾和底栖鱼', tags: ['flake', 'detritus', 'worm'], e: .16, n0: 12, s: .085, sink: 1.5 },
    shrimp: { n: '丰年虾', d: '活的，会到处乱窜', tags: ['plankton', 'crust', 'insect'], e: .14, n0: 20, s: .1, sink: .06, live: 1 },
    worm: { n: '血虫', d: '蜷成一团的红色蠕虫', tags: ['worm', 'meat', 'plankton'], e: .2, n0: 9, s: .16, sink: .5 },
    meat: { n: '鲜肉块', d: '血水散开，掠食者会发狂', tags: ['meat', 'crust'], e: .55, n0: 2, s: .42, sink: .9, blood: 1, bites: 7 },
    fishmeat: { n: '鱼块', d: '适合鲨鱼、海鳝和食腐动物', tags: ['meat', 'fish'], e: .6, n0: 2, s: .42, sink: .8, blood: 1, bites: 7 },
    wafer: { n: '藻片', d: '慢慢化开，螺、异型和倒吊会围上来', tags: ['algae', 'plant', 'detritus', 'flake'], e: .3, n0: 4, s: .2, sink: 1.3, bites: 6 },
    leaf: { n: '菜叶', d: '给龟、锦鲤、倒吊啃的', tags: ['plant', 'algae'], e: .4, n0: 2, s: .55, sink: .35, bites: 8 },
    phyto: { n: '浮游生物液', d: '绿雾般散开，喂珊瑚、水母和滤食者', cloud: 1, tags: ['plankton'], e: 0, n0: 1, s: 1, sink: 0 },
    live: { n: '活饵鱼', d: '五条小鱼，投给掠食者', liveFish: 5, tags: ['fish'], e: 0, n0: 1, s: 1, sink: 0 },
  };
  const D = {}; // diet lookup sets
  A.eats = (sp, tag) => { const d = D[sp.id] || (D[sp.id] = new Set(sp.diet)); return d.has(tag); };
  A.preyTag = sp => CLS[sp.cls] || 'fish';
  const SLIM = { eeel: .4, moray: .3, oarfish: .16, hagfish: .3, lamprey: .3, wolfeel: .35, lungfish: .5, gulper: .2, gardeneel: .15, spidercrab: .12, gpo: .25, blacktip: .7, barracuda: .5, manta: .5, mola: 1.2, bichir: .5, seahorse: .4, seadragon: .3 };
  A.mass = (sp, g = 1) => { if (sp.coral) return .0006 * Math.pow(Math.min(sp.cm, 60) * g, 2); const k = SLIM[sp.id] || { snail: .3, cnid: .3, echi: .3, jelly: .15, crust: .4, insect: .4, worm: .02, ceph: .5 }[sp.cls] || 1; return .012 * k * Math.pow(Math.min(sp.cm, 260) * g, 2); };
  const SYM = { anemone: ['anemone', 'carpet'], pistol: ['pistol'] };
  /* cleaner shrimp are safe with the fish they serve, not with things that swallow whatever moves */
  const cleans = (a, b) => a.clean && b.cls === 'fish' && b.hunt !== 'gulp';
  const hosts = (a, b) => a.sym && (SYM[a.sym].includes(b.id) || a.sym === 'anemone' && b.host);
  A.friends = (a, b) => hosts(a, b) || hosts(b, a) || cleans(a, b) || cleans(b, a);
  /* could p (at size pg) take q (at size qg)? pack = how many hunters are together */
  A.canEat = (p, pg, q, qg, pack = 1) => {
    if (q.coral || p.coral && !p.hunt) return false; if (p.id === 'harlequin' && !['starfish', 'brittle', 'sunflower'].includes(q.id)) return false; if (p === q && (qg > pg * .35 || p.cls === 'jelly' || p.cls === 'cnid' || p.live)) return false; if (A.friends(p, q)) return false; if (!A.eats(p, A.preyTag(q))) return false;
    const lp = p.len * pg, lq = q.len * qg; if (p.gape < .13 && lq > lp * .2) return false; const reach = p.gape * (p.hunt === 'pack' ? 1 + Math.min(1.1, (pack - 1) * .2) : 1);
    if (lq > lp * reach) return false; if (q.armor > 1 && !(p.crush && (q.armor < 3 || p.tier > 2))) return false; if (q.toxic === 2 && qg > .4) return false; if (q.still && q.tier > 1 && qg > .5) return false; return true;
  };
  A.lifeDays = sp => Math.max(26, sp.yrs * 365 / SQUEEZE);
  const hungerRate = sp => { const k = { crust: .7, insect: .6, snail: .4, echi: .35, cnid: .3, jelly: .8, worm: .3, rept: .5, amph: .5 }[sp.cls] || 1; return clamp(.42 * Math.pow(sp.cm, -.28), .08, .32) * k * (sp.deep || sp.still ? .5 : 1); };

  /* ───────── suitability report used by the setup screens ───────── */
  A.advise = cfg => {
    const out = [], E = A.ENV[cfg.env], V = A.tank(cfg.tank).L, T = cfg.temp, w = cfg.w, L = cfg.list.filter(x => x.n > 0).map(x => ({ sp: A.SP[x.s], n: x.n })); const add = (k, t) => out.push({ k, t }); let load = 0, n = 0;
    for (const { sp, n: c } of L) {
      load += A.mass(sp, .85) * c; n += c; if (sp.w !== w && !(sp.w === 'B' && w !== 'B' && 0)) add('bad', `${sp.n}是${A.WATERS[sp.w]}生物，在${A.WATERS[w]}里会因渗透压失衡在几小时内死亡`);
      const d = T < sp.t[0] ? sp.t[0] - T : T > sp.t[1] ? T - sp.t[1] : 0; if (d > 0) add(d > 4 ? 'bad' : 'warn', `${sp.n}适合 ${sp.t[0]}–${sp.t[1]}°C，当前 ${T}°C${T < sp.t[0] ? '偏冷' : '偏热'}`);
      if (sp.vol && sp.vol > V * 1.01) add(sp.vol > V * 3 ? 'bad' : 'warn', `${sp.n}成体需要约 ${sp.vol} 升，这个缸只有 ${V} 升`);
      if (sp.school >= .7 && c < 5) add('warn', `${sp.n}是群游动物，少于 5 只会一直紧张`); if ((sp.kin >= .7 || sp.solo) && c > 1) add('warn', `${sp.n}同类相斗，${c} 只会打到只剩强者`); else if (A.temper && A.temper(sp) >= .4 && c > 1) add('tip', `${A.short ? A.short(sp) : sp.n}会争地盘：能看到张鳍对峙和追打`);
      if (sp.sym && !L.some(o => hosts(sp, o.sp))) add('tip', `给${sp.n}配上${sp.sym === 'anemone' ? '海葵（或榔头、火炬珊瑚）' : '枪虾'}，能看到共生行为`);
    }
    const hunts = []; for (const p of L) { const v = L.filter(q => A.canEat(p.sp, .9, q.sp, .8, p.n)); if (v.length) hunts.push([p.sp, v]); } hunts.sort((a, b) => b[1].length - a[1].length).slice(0, 5).forEach(([p, v]) => add('hunt', `${p.n}会捕食${v.slice(0, 4).map(q => q.sp.n).join('、')}${v.length > 4 ? `等 ${v.length} 种` : ''}`));
    if (A.clash) { let k = 0; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length && k < 5; j++) { const c = A.clash(L[i].sp, L[j].sp); if (c && c.k === 'mix' && !L[i].sp.coral && !L[j].sp.coral) { k++; add('warn', `${A.short(L[i].sp)}配${A.short(L[j].sp)}：${c.t}`); } } }
    const den = load / V; if (den > .3) add('bad', `负载过高（约为安全值的 ${(den / .16).toFixed(1)} 倍），氨会迅速累积`); else if (den > .16) add('warn', '生物偏多，需要强过滤和勤换水');
    if (A.coralAdvice) A.coralAdvice(cfg, L, add); if (E.dark && L.some(x => !x.sp.coral && A.eats(x.sp, 'light'))) add('warn', '这里太暗，靠光合共生的动物会挨饿'); if (n > 0 && L.every(x => x.sp.tier > 1 || x.sp.coral) && L.some(x => !x.sp.coral)) add('tip', '清一色掠食者：记得开自动投喂，否则会互相残杀'); return { out, load: den / .16, n };
  };

  /* ───────── new ecosystem ───────── */
  let uid = 0; A.newId = () => Date.now().toString(36) + (uid++).toString(36) + (R() * 1e6 | 0).toString(36);
  A.newEco = cfg => {
    const E = A.ENV[cfg.env], w = E.any ? cfg.w || 'S' : E.w, seed = cfg.seed || (R() * 1e6 | 0) + 1;
    const eco = { v: 1, id: A.newId(), name: cfg.name || E.n, env: cfg.env, w, tank: cfg.tank, seed, created: Date.now(), updated: Date.now(), time: .42, set: { temp: cfg.temp === undefined ? E.temp : cfg.temp, light: cfg.light === undefined ? .7 : cfg.light, hours: cfg.hours === undefined ? 10 : cfg.hours, flow: cfg.flow === undefined ? E.flow : cfg.flow, filter: cfg.filter === undefined ? .7 : cfg.filter, air: cfg.air === undefined ? .4 : cfg.air, autofeed: cfg.autofeed === undefined ? 1 : +cfg.autofeed, autowc: cfg.autowc === undefined ? 1 : +cfg.autowc },
      water: { nh3: cfg.cycled === false ? .15 : .01, no2: .01, no3: cfg.cycled === false ? 1 : 6, o2: 7.6, temp: cfg.temp === undefined ? E.temp : cfg.temp, ph: E.ph, algae: .05, detritus: .08, bac: cfg.cycled === false ? .06 : .8, turb: .02, plank: .35 }, props: [], flora: [], animals: [], eggs: [], corpses: [], log: [], hist: { step: .25, last: -9, t: [], pop: [], nh3: [], no2: [], no3: [], o2: [], alg: [], bio: [], temp: [], sp: {} }, stats: { born: 0, died: 0, eaten: 0, max: 0 }, aid: 1, pid: 1 };
    A.lastTer = A.furnish(eco, { hard: cfg.hard, flora: cfg.flora });
    const big = x => A.SP[x.s].coral ? A.SP[x.s].len : 0; /* the largest colonies choose their spot first */
    for (const { s, n } of (cfg.list || []).slice().sort((a, b) => big(b) - big(a))) for (let i = 0; i < n; i++) eco.animals.push(A.mkAnimal(eco, s));
    return eco;
  };
  A.mkAnimal = (eco, s, o = {}) => { const sp = A.SP[s], L = A.lifeDays(sp), g = o.g !== undefined ? o.g : .62 + R() * .33; return Object.assign({ i: eco.aid++, s, g, a: L * (g < .4 ? .02 : .12 + R() * .3), l: L * (.88 + R() * .3), h: sp.tier > 1 ? .3 + R() * .25 : .12 + R() * .25, hp: 1, st: .1, x: R() < .5 ? 0 : 1, c: +(R()).toFixed(2), p: null }, sp.coral ? { u: +(sp.mo[R() * sp.mo.length | 0] + (R() - .5) * .16).toFixed(2), b: 0, h: .1, g: o.g === undefined ? .6 + R() * .34 : g } : null, o); };

  const CAUSE = { old: '寿终', starve: '饿死', nh3: '氨中毒', no2: '亚硝酸盐中毒', o2: '缺氧', temp: '水温不适', salt: '渗透压失衡', stress: '长期应激', fight: '争斗受伤', eaten: '被捕食', ph: '酸碱度不适', deep: '强光与失压' }; A.CAUSE = CAUSE;

  /* ───────── simulation core (ecology half; movement lives in move.js) ───────── */
  A.Sim = class {
    constructor(eco, ter, world) {
      this.eco = eco; this.ter = ter; this.w = world || null; this.V = A.tank(eco.tank).L; this.E = A.ENV[eco.env]; this.ag = []; this.food = []; this.acc = 0; this.flAcc = 0; this.cap = world && !world.e.q.hi ? 110 : 160; this.speed = 1; this.t = 0; this.toasts = [];
      eco.animals.forEach(r => this.ag.push(this.spawn(r))); this._count(); this._flora(0); if (this.initMove) this.initMove();
    }
    _count() { const c = {}; for (const a of this.ag) c[a.s] = (c[a.s] || 0) + 1; this.cnt = c; this.nCoral = 0; for (const a of this.ag) if (a.sp.coral) this.nCoral++; let m = 0; for (const a of this.ag) m += A.mass(a.sp, a.g); this.den = m / this.V; this.nFry = 0; for (const a of this.ag) if (a.g < .34 && a.sp.cls === 'fish') this.nFry++; }
    get hour() { return (this.eco.time % 1) * 24; } get day() { return Math.floor(this.eco.time) + 1; }
    lightNow() { const s = this.eco.set, on = 12.5 - s.hours / 2, off = 12.5 + s.hours / 2, h = this.hour; return smooth(on - .5, on + 1, h) * (1 - smooth(off - 1, off + .5, h)) * s.light * (this.E.dark ? 1 - this.E.dark : 1); }
    log(k, t, o = {}) { const L = this.eco.log, l = L[L.length - 1], tm = this.eco.time; if (l && l.k === k && l.g && l.g === o.g && tm - l.t < Math.max(.5, this.speed / 180 * 6)) { l.n = (l.n || 1) + (o.n || 1); l.t = tm; l.x = o.f ? o.f(l.n) : t; } else { L.push({ t: tm, k, x: t, g: o.g, n: o.n || 1 }); if (L.length > 160) L.splice(0, L.length - 160); } this.logRev = (this.logRev || 0) + 1; if (o.toast) this.toasts.push({ k, x: t }); }

    tickEco(days) { const max = .02; let left = days; const n = Math.min(60, Math.ceil(days / max)), dt = days / n; for (let i = 0; i < n; i++) { this.eco.time += dt; this._water(dt); } this.acc += days; const st = this.speed >= 30 ? .1 : .02; let guard = 0; while (this.acc >= st && guard++ < 40) { this.acc -= st; this._life(st); } this.flAcc += days; if (this.flAcc > .12) { this._flora(this.flAcc); this.flAcc = 0; } const h = this.eco.hist; if (this.eco.time - h.last >= h.step) this._hist(); }

    _water(dt) {
      const q = this.eco.water, s = this.eco.set, L = this.lightNow(), den = this.den, pm = this.pm || 0, T = q.temp, hot = Math.pow(1.055, T - 24);
      const ex = den * 11 * hot * (.55 + .45 * (this.fed || .5)), rot = q.detritus * .12 * hot, cor = (this.eco.corpses.length ? this.eco.corpses.reduce((a, c) => a + (c.t < 2.2 && !c.sh ? A.mass(A.SP[c.s], c.g) : 0), 0) / this.V * 7 : 0); q.nh3 += (ex + rot + cor) * dt;
      const cap = q.bac * (.35 + 3.4 * s.filter) * hot, n1 = Math.min(q.nh3, cap * q.nh3 / (q.nh3 + .16) * dt), n2 = Math.min(q.no2, cap * 1.25 * q.no2 / (q.no2 + .14) * dt); q.nh3 -= n1; q.no2 += n1 - n2; q.no3 += n2;
      const up = Math.min(q.no3, pm * (.25 + 1.8 * L) * q.no3 / (q.no3 + 6) * dt); q.no3 -= up; q.nh3 -= Math.min(q.nh3, pm * .5 * L * q.nh3 / (q.nh3 + .3) * dt); q.no3 -= q.no3 * .006 * dt;
      q.bac += (.42 * q.bac * (1 - q.bac) * (q.nh3 + q.no2) / (q.nh3 + q.no2 + .12) * (s.filter > .02 ? 1 : .25) - .012 * q.bac * (1 - s.filter)) * dt + .002 * dt; q.bac = clamp(q.bac, .01, 1);
      const sat = 14.4 - .37 * T + .0053 * T * T, k = 2.2 + 15 * s.air + 9 * s.flow; q.o2 += (k * (sat - q.o2) - den * 62 * hot - q.bac * .9 - q.detritus * 2.4 - pm * 2.2 + pm * L * 11) * dt; q.o2 = clamp(q.o2, 0, sat * 1.25);
      q.temp += (s.temp - q.temp) * Math.min(1, 3 * dt); const base = this.E.ph - q.no3 * (this.eco.w === 'F' ? .009 : .003) - pm * (.12 - .3 * L); q.ph += (clamp(base, 4.8, 8.8) - q.ph) * Math.min(1, 1.6 * dt);
      const nut = q.no3 / (q.no3 + 9) + .12; q.algae += (.16 * L / .7 * nut * (q.algae + .03) * (1 - q.algae) * hot / (1 + pm * 1.1) - (this.graze || 0) * q.algae / (q.algae + .1) - .012 * q.algae) * dt; q.algae = clamp(q.algae, .005, 1);
      q.detritus += (den * .16 + .004 - q.detritus * (.05 + .14 * s.filter) - (this.scav || 0) * q.detritus / (q.detritus + .1)) * dt; q.detritus = clamp(q.detritus, 0, 1);
      const bl = q.algae > .55 && L > .4 ? (q.algae - .55) * .5 : 0; q.turb += (clamp(q.detritus * .12 + bl + Math.max(0, q.nh3 - .8) * .12) - q.turb) * Math.min(1, (.8 + 2.4 * s.filter) * dt); q.plank += ((this.eco.w === 'F' ? .16 : .32) + .2 * L - q.plank) * Math.min(1, .8 * dt); q.plank = clamp(q.plank - (this.filterers || 0) * q.plank * dt, .01, 1.5);
      if (s.autowc && this.eco.time - (this.eco.wc || 0) > 7) { this.eco.wc = this.eco.time; if (q.no3 > 8 || q.nh3 > .2) { this.changeWater(.25, 1); } }
    }
    changeWater(f, auto) { const q = this.eco.water, k = 1 - f; q.nh3 *= k; q.no2 *= k; q.no3 *= k; q.detritus *= 1 - f * 1.3; q.turb *= k * k; q.ph += (this.E.ph - q.ph) * f; q.o2 += (8 - q.o2) * f * .7; q.temp += (this.eco.set.temp - (auto ? 0 : 1.2) - q.temp) * f * .5; if (this.w && this.speed < 30) this.w.drain = 5; this.log('water', auto ? '自动换水 25%' : `换水 ${Math.round(f * 100)}%`, { g: 'wc', f: n => `自动换水 ${n} 次` }); }

    _life(dt) {
      const eco = this.eco, q = eco.water, L = this.lightNow(), macro = this.speed >= 30, cnt = this.cnt; let gz = 0, sc = 0, fl = 0, fedS = 0; const area = this.ter.W * this.ter.D * 2.4, dead = [];
      const auto = eco.set.autofeed, h0 = ((eco.time - dt) % 1) * 24, h1 = h0 + dt * 24, meal = auto && [9, 17].some(m => h0 < m && h1 >= m); if (meal) { if (macro) this.macroMeal = 1; else if (this.autoFeed) this.autoFeed(); }
      this.mealNow = meal; this.coralDay(dt);
      /* standing pressure from rivals; a big enough crowd spreads the anger thin */
      const pr = {}, room = clamp(Math.pow(700 / this.V, .25), .55, 1.2); for (const s in cnt) if (cnt[s] > 0) { let p = 0; for (const t in cnt) { const n = cnt[t] - (t === s ? 1 : 0), r = n > 0 && A.rival && A.rival(A.SP[t], A.SP[s]); if (r) p += r.k * (r.nip ? .8 : 1) * Math.min(1, .6 + n * .2); } const n = cnt[s]; pr[s] = Math.max(0, p - .3) * room * (n > 14 ? .35 : n > 8 ? .6 : 1) * ((A.SP[s].kin || 0) >= .9 && n > 1 ? .62 : .26); }
      for (const a of this.ag) {
        const sp = a.sp; if (sp.coral) { this.coralLife(a, dt, dead); fl += .02 * a.g / Math.sqrt(this.V / 600); fedS += 1 - Math.min(1, a.h); continue; } const eats = t => A.eats(sp, t), m = Math.sqrt(A.mass(sp, a.g)); a.a += dt; a.h += hungerRate(sp) * dt * (a.busy ? 1.6 : 1) * Math.pow(1.04, q.temp - 24); let bite = 0;
        if (eats('algae') && a.h > .12) { const k = Math.min(a.h, .75 * q.algae / (q.algae + .08) * dt); a.h -= k; gz += k / dt * m * .55 * (sp.diet[0] === 'algae' ? 1.7 : .6); } if (eats('detritus') && a.h > .12) { const k = Math.min(a.h, .7 * q.detritus / (q.detritus + .07) * dt); a.h -= k; sc += k / dt * m * .4 * (sp.diet[0] === 'detritus' ? 1.6 : .5); }
        if (eats('plankton') && a.h > .1) { const pr = sp.diet[0] === 'plankton' || sp.diet[1] === 'plankton' && sp.cls !== 'fish' ? 1 : .22, k = Math.min(a.h, .85 * pr * q.plank / (q.plank + .25) * dt); a.h -= k; fl += k / dt * m * .02 / Math.sqrt(this.V / 600); } if (eats('light')) a.h -= Math.min(a.h, L * .5 * dt);
        if (eats('plant') && a.h > .3 && R() < dt * 2.4) bite = this._nibble(a, 'plant'); if (eats('coral') && a.h > (this.nCoral ? .1 : .25) && R() < dt * 2) bite = this._nibble(a, 'coral');
        if (this.macroMeal) { const ok = ['flake', 'meat', 'worm', 'plankton', 'crust', 'algae'].some(eats); if (ok) a.h = Math.min(a.h, sp.tier > 1 ? .26 + R() * .3 : .12 + R() * .2); }
        if (macro && (a.h > (sp.tier > 1 ? .24 : .38) && sp.gape >= .13 || this.nFry && a.h > .16 && A.snacks(sp))) this._macroHunt(a, dt);
        a.h = clamp(a.h, 0, 1.25); fedS += 1 - Math.min(1, a.h);
        /* stress */
        const S = {}; const tM = Math.max(0, sp.t[0] - q.temp, q.temp - sp.t[1]); S.temp = Math.min(1.1, tM / 5); S.nh3 = Math.max(0, q.nh3 - .12) * .62; S.no2 = Math.max(0, q.no2 - .35) * .22; const need = sp.ram || sp.spd > 1.8 ? 5.4 : sp.cls === 'fish' ? 4.4 : 3; S.o2 = Math.max(0, need - q.o2) * .36 * (sp.id === 'lungfish' || sp.id === 'betta' || sp.id === 'paradise' || sp.id === 'gar' || sp.cls === 'rept' ? .15 : 1);
        S.fight = Math.min(sp.kin >= .9 ? .42 : .2, pr[a.s] || 0);
        if (sp.ph) S.ph = Math.max(0, sp.ph[0] - q.ph - .3, q.ph - sp.ph[1] - .3) * .32; const base = Math.max(0, q.no3 - (sp.cls === 'cnid' ? 25 : 70)) / 140 + (sp.vol > this.V ? Math.min(.34, .11 * Math.log2(sp.vol / this.V)) : 0) + clamp((this.den - .2) * .9, 0, .5) + (sp.school >= .7 && cnt[a.s] < 5 ? .2 : 0) + (sp.deep && L > .3 ? .3 : 0) + (a.fear || 0) * .35 + ((sp.den || sp.night) && !this.ter.hides.length && !eco.flora.length ? .14 : 0) + Math.max(0, q.turb - .4) * .3;
        let tgt = base, top = null, tv = 0; for (const k in S) { tgt += S[k]; if (S[k] > tv) { tv = S[k]; top = k; } } a.fear = (a.fear || 0) * Math.pow(.02, dt); a.st += (clamp(tgt) - a.st) * Math.min(1, dt * 5); a.why = tv > .15 ? top : null;
        /* health */
        if (sp.w !== eco.w) { a.hp -= dt * 2.6; a.why = 'salt'; } const hs = a.st > .5 ? -(a.st - .5) * 1.25 : a.h < .85 ? .3 : 0; a.hp += hs * dt; if (a.h > 1) { a.hp -= dt * .3; if (a.why === null) a.why = 'starve'; } if (q.nh3 > 1.2) a.hp -= (q.nh3 - 1.2) * .3 * dt; if (q.o2 < 2.4 && S.o2) a.hp -= dt * 1.4; a.hp = Math.min(1, a.hp); const end = this.body(a, dt); if (end) { dead.push([a, end]); continue; }
        if (a.a > a.l) { dead.push([a, 'old']); continue; } if (a.hp <= 0) { dead.push([a, this.causeOf(a)]); continue; }
        a.g += A.growRate(sp) * Math.max(0, 1.015 - a.g) * clamp(1.15 - a.h) * (1 - a.st * .7) * dt; a.g = Math.min(1, a.g);
      } this.macroMeal = 0; if (meal && macro) q.detritus += .012;
      this.graze = gz / area; this.scav = sc / area; this.filterers = Math.min(6, fl); this.fed = this.ag.length ? fedS / this.ag.length : 0; for (const [a, why] of dead) this.die(a, why); this._breed(dt); this._eggs(dt); this._rot(dt); this._count(); this._warn();
      eco.stats.max = Math.max(eco.stats.max, this.ag.length);
    }
    _nibble(a, kind) { if (kind === 'coral' && this.nCoral) { if (this.speed < 30) return 0; const c = R() < .8 && this.tasty(a); if (c) { this.peck(c, a, 1.6); return 1; } } const L = this.eco.flora, n = L.length; for (let k = 0; k < 8; k++) { const f = L[R() * n | 0]; if (!f) return 0; const F = A.FLORA[f.t]; if (!F[kind] || f.hp <= 0) continue; const b = clamp(A.mass(a.sp, a.g) * .02, .015, .3); if (kind === 'plant') { f.g -= b / (f.s + .4); if (f.g < .08) L.splice(L.indexOf(f), 1); } else f.hp -= b * .4; a.h -= .14; this.floraDirty = 1; return 1; } return 0; }
    _macroHunt(a, dt) {
      const pk = this.cnt[a.s] || 1, L = this.ag, n = L.length, k = 1.2 * (a.h - .18) * (a.sp.tier > 1 ? 1.4 : 1) * (a.sp.still || a.sp.cls === 'cnid' ? .3 : 1); if (R() > dt * k * 6) return; for (let i = 0; i < 7; i++) { const b = L[R() * n | 0]; if (!b || b === a || b.hp <= 0 || !A.canEat(a.sp, a.g, b.sp, b.g, pk)) continue; const safe = clamp(this.eco.flora.length / 500 + this.ter.hides.length / 40, 0, .6) + (b.sp.spd > a.sp.spd * (a.sp.burst || 2) * .7 ? .2 : 0) + (b.sp.toxic || b.sp.act === 'inflate' ? .35 : 0); if (R() < safe) continue; this.kill(b, a); return; }
    }
    /* b is eaten by a */
    kill(b, a) { if (b.gone) return; const e = clamp(A.mass(b.sp, b.g) / (A.mass(a.sp, a.g) * .1 + .01), .12, 1); a.h = Math.max(0, a.h - e); a.kills = (a.kills || 0) + 1; if (a.sp.hunt === 'pack') for (const o of this.ag) if (o.s === a.s && o !== a && R() < .5) o.h = Math.max(0, o.h - e * .5); this.eco.stats.eaten++; this.remove(b); if (this.onKill) this.onKill(b, a); this.log('eat', `${a.sp.n}吃掉了${b.sp.n}`, { g: a.s + b.s, f: n => `${a.sp.n}吃掉了 ${n} 只${b.sp.n}` }); }
    die(a, why) { if (a.gone) return; this.eco.stats.died++; this.remove(a); if (!(a.g < .3 && this.ag.length > 40)) this.log('die', `${a.sp.n}${why === 'old' ? '寿终正寝' : '死于' + (CAUSE[why] || '不明原因')}${why === 'old' ? `，活了 ${Math.round(a.a)} 天` : ''}`, { g: a.s + why, f: n => `${n} ${A.unit(a.sp)}${a.sp.n}${why === 'old' ? '寿终正寝' : '死于' + CAUSE[why]}` }); if (a.sp.coral ? this.eco.corpses.length < 60 : A.mass(a.sp, a.g) > .02 && this.eco.corpses.length < 14) this.eco.corpses.push(a.sp.coral ? { s: a.s, g: a.g, x: a.px, y: a.py, z: a.pz, r: a.yaw || 0, t: 0, c: a.c, u: a.hue, n: a.up.toArray().map(v => +v.toFixed(3)) } : { s: a.s, g: a.g, x: a.x, y: a.y, z: a.z, r: a.yaw || 0, t: 0, c: a.c }); }
    remove(a) { a.gone = 1; const i = this.ag.indexOf(a); if (i >= 0) this.ag.splice(i, 1); this.cnt[a.s] = Math.max(0, (this.cnt[a.s] || 1) - 1); }
    _breed(dt) {
      const eco = this.eco; if (this.ag.length + eco.eggs.reduce((s, e) => s + e.n, 0) >= this.cap || this.den > .24) return; const by = {}; for (const a of this.ag) if (a.g > .74 && a.h < .6 && a.st < .36 && a.hp > .6) (by[a.s] = by[a.s] || []).push(a);
      for (const s in by) { const L = by[s], sp = A.SP[s], herm = ['snail', 'cnid', 'jelly', 'worm'].includes(sp.cls), F = L.filter(a => a.x), M = L.length - F.length; if (!herm && (!F.length || !M)) continue; const n = herm ? L.length : F.length, soft = clamp(26 / Math.pow(sp.len, 1.3) * Math.sqrt(this.V / 600), 2, 44), room = 1 - (this.cnt[s] || 0) / soft; if (room <= 0) continue; const p = 4.2 / A.lifeDays(sp) * n * room * dt * (sp.vol > this.V ? .15 : 1); if (R() > p) continue;
        const mum = herm ? L[R() * L.length | 0] : F[R() * F.length | 0], k = Math.max(1, Math.round(lerp(sp.brood[0], sp.brood[1], R()) * clamp(room + .3))); mum.h += .2; mum.court = 1; if (sp.live || herm && sp.cls !== 'snail') { this._hatch(s, k, mum.x_ !== undefined ? mum.x_ : mum.px, mum.py, mum.pz, sp.live ? '产下' : '分裂出'); } else { const h = this._nest(mum); eco.eggs.push({ s, n: k, x: +h.x.toFixed(2), y: +h.y.toFixed(2), z: +h.z.toFixed(2), t: 0, d: clamp(A.lifeDays(sp) * .025, .8, 5) }); this.log('egg', `${sp.n}产卵了`, { g: 'egg' + s, f: n => `${sp.n}产卵 ${n} 次` }); }
      }
    }
    _nest(a) { const H = this.ter.hides, x = a.px || 0, z = a.pz || 0; if (H.length) { let b = null, bd = 1e9; for (const h of H) { const d = Math.hypot(h.x - x, h.z - z); if (d < bd) { bd = d; b = h; } } if (bd < 9) return { x: b.x, y: this.ter.top(b.x, b.z) + .06, z: b.z }; } return { x, y: this.ter.top(x, z) + .06, z }; }
    _hatch(s, n, x, y, z, verb) { const sp = A.SP[s], room = Math.max(0, this.cap - this.ag.length); n = Math.min(n, room); if (!n) return; for (let i = 0; i < n; i++) { const r = A.mkAnimal(this.eco, s, { g: .2 + R() * .05, a: 0, h: .25 }); if (sp.coral) r.near = [x, z]; else r.p = [x + (R() - .5) * .6, y + R() * .4, z + (R() - .5) * .6]; this.ag.push(this.spawn(r)); } this.eco.stats.born += n; this.log('born', `${sp.n}${sp.coral ? '在旁边长出' : verb || '孵出'}了 ${n} ${sp.coral ? '株新苗' : '只幼体'}`, { g: 'born' + s, n, f: k => sp.coral ? `${sp.n}长出 ${k} 株新苗` : `${sp.n}迎来 ${k} 只幼体` }); }
    _eggs(dt) { const E = this.eco.eggs; for (let i = E.length - 1; i >= 0; i--) { const e = E[i]; e.t += dt; if (R() < dt * .05 * Math.min(3, this.ag.length / 25)) { e.n--; if (e.n <= 0) { E.splice(i, 1); continue; } } if (e.t > e.d) { E.splice(i, 1); this._hatch(e.s, e.n, e.x, e.y + .1, e.z); } } }
    _rot(dt) { const C = this.eco.corpses; for (let i = C.length - 1; i >= 0; i--) { const sp = A.SP[C[i].s]; C[i].t += dt * (sp.coral ? 1 : 1 + (this.scav || 0) * 6); if (C[i].t > (sp.coral ? sp.stony ? 12 : 1.6 : 2.2)) { if (!C[i].sh) this.eco.water.detritus += clamp(A.mass(A.SP[C[i].s], C[i].g) / this.V * 1.5, 0, .15); C.splice(i, 1); } } }
    _warn() { const q = this.eco.water, f = this.fl_ || (this.fl_ = {}), ck = (k, on, off, t) => { if (on && !f[k]) { f[k] = 1; this.log('warn', t, { toast: 1 }); } else if (off) f[k] = 0; }; ck('nh3', q.nh3 > .6, q.nh3 < .25, '氨超标，动物开始中毒：换水、减少投喂或加强过滤'); ck('no2', q.no2 > 1.4, q.no2 < .6, '亚硝酸盐偏高：硝化细菌还没跟上'); ck('o2', q.o2 < 4.3, q.o2 > 5.4, '溶氧过低，鱼儿浮头：打开增氧'); ck('no3', q.no3 > 60, q.no3 < 35, '硝酸盐累积，藻类会疯长：该换水了'); ck('alg', q.algae > .6, q.algae < .35, '藻类爆发，玻璃和石头变绿了'); if (this.ag.length === 0 && !f.empty && this.eco.stats.died + this.eco.stats.eaten > 0) { f.empty = 1; this.log('warn', '缸里已经没有动物了', { toast: 1 }); } if (this.ag.length) f.empty = 0; }

    _flora(dt) {
      const eco = this.eco, q = eco.water, L = this.lightNow(), avgL = eco.set.light * eco.set.hours / 10 * (this.E.dark ? 1 - this.E.dark * .9 : 1), F = eco.flora, T = q.temp, area = this.ter.W * this.ter.D; let pm = 0, bio = 0, wh = 0, cor = 0; const cap = this.w && !this.w.e.q.hi ? 520 : 820, add = [], nut = q.no3 / (q.no3 + 4) + .15;
      for (let i = F.length - 1; i >= 0; i--) {
        const f = F[i], k = A.FLORA[f.t]; if (!k) { F.splice(i, 1); continue; } if (k.litter) { if (eco.time > 25 && R() < dt * .01) { F.splice(i, 1); q.detritus += .004; } continue; } let d = 0; const salt = k.w.includes(eco.w) || eco.w === 'B' && k.w.includes('S') ? 0 : 1;
        if (k.plant) { d = .2 - salt * 1.3 - Math.max(0, .22 - avgL) * 2.4 - Math.max(0, q.algae - .55) * .9 - (k.cold ? Math.max(0, T - 20) * .12 : Math.max(0, 14 - T) * .06 + Math.max(0, T - 32) * .2) - Math.max(0, q.nh3 - 2) * .1; if (f.hp > .5) f.g += k.rate * avgL / .7 * nut * Math.max(0, 1.2 - f.g) * dt; const m = f.s * f.g * f.hp * (f.t === 'carpet' ? 2.4 : 1); pm += m; bio += m; }
        else { const deep = k.deep; d = .12 - salt * 1.5 - (deep ? Math.max(0, T - 14) * .08 : Math.max(0, T - 29.2) * .35 + Math.max(0, 18 - T) * .06 + Math.max(0, .24 - avgL) * 1.3) - Math.max(0, q.no3 - 45) * .006 - Math.max(0, q.nh3 - .4) * .3 - Math.max(0, q.algae - .65) * .5 - Math.max(0, 7.5 - q.ph) * .2; if (f.hp > .55) f.g += k.rate * (deep ? 1 : clamp(avgL / .7, 0, 1.3)) * Math.max(0, 1.15 - f.g) * dt; bio += f.s * f.g * f.hp; cor++; if (f.hp < .4) wh++; }
        f.hp = clamp(f.hp + d * dt, 0, 1); if (f.hp <= 0 && (k.plant || R() < dt * .06)) { F.splice(i, 1); q.detritus += .006; continue; }
        if (f.g > .8 && f.hp > .8 && F.length + add.length < cap && R() < k.rate * (k.spread ? 1.1 : .3) * nut * dt * (k.plant ? 1 : .7)) { const n = A.plantOne(this.ter, f.t, R, { x: f.x, y: f.y, z: f.z, r: f.s * (k.spread ? 1.3 : 1.1) + .3, g: .06 }); if (n && !(this.cor && this.cor.some(c => Math.hypot(c.px - n.x, c.pz - n.z) < A.coralRad(c) + .1))) add.push(n); }
      } F.push(...add); this.pm = clamp(pm / area * 1.15, 0, 2.2); this.bio = bio; this.floraDirty = 1; const fl = this.fl_ || (this.fl_ = {}); if (cor > 4 && wh / cor > .4 && !fl.bl && !fl.cb) { fl.bl = 1; this.log('warn', '珊瑚正在白化：检查水温、光照和硝酸盐', { toast: 1 }); } if (wh / Math.max(1, cor) < .1) fl.bl = 0;
    }
    _hist() { const h = this.eco.hist, q = this.eco.water, r = (v, d = 2) => +v.toFixed(d), P = { t: r(this.eco.time), pop: this.ag.length, nh3: r(q.nh3, 3), no2: r(q.no2, 3), no3: r(q.no3, 1), o2: r(q.o2, 1), alg: r(q.algae), bio: r(this.bio || 0, 1), temp: r(q.temp, 1) }; for (const k in P) h[k].push(P[k]); const n = h.t.length; for (const s in this.cnt) if (this.cnt[s] && !h.sp[s]) h.sp[s] = Array(n - 1).fill(0); for (const s in h.sp) h.sp[s].push(this.cnt[s] || 0); h.last = this.eco.time; if (n >= 240) { for (const k in P) h[k] = h[k].filter((_, i) => i % 2 === 1); for (const s in h.sp) h.sp[s] = h.sp[s].filter((_, i) => i % 2 === 1); h.step *= 2; } }
    /* write live agents back into the plain save record */
    save() { const e = this.eco, r = (v, d = 2) => +(+v).toFixed(d); e.updated = Date.now(); e.animals = this.ag.map(a => this.rec(a)); e.flora.forEach(f => { f.g = r(f.g, 3); f.hp = r(f.hp); delete f.sh; }); return e; }
    rec(a) { const r = (v, d = 2) => +(+v).toFixed(d); return { i: a.i, s: a.s, g: r(a.g, 3), a: r(a.a, 1), l: r(a.l, 1), h: r(a.h), hp: r(a.hp), st: r(a.st), x: a.sex, c: a.c, n: a.name, p: [r(a.px), r(a.py), r(a.pz)], y: r(a.yaw), k: a.kills || 0, gs: a.gs, u: a.sp.coral ? r(a.hue) : undefined, b: a.bl > .005 ? r(a.bl) : undefined }; }
  };
})(window.AQ);
