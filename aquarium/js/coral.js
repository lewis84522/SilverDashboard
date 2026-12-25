/* coral.js — how corals live: light and food, opening and closing, bleaching, border wars, who nibbles them and
   who sleeps in them; where they are planted; and what their cards say about neighbours.
   The cards are written from the same rules the tank runs on. */
'use strict';
(function (A) {
  const { clamp, lerp, TAU } = A, R = Math.random, P = A.Sim.prototype, H3 = Math.hypot;
  const set = s => new Set(s.split(' '));

  A.CGRP = {
    sps: ['SPS 硬珊瑚', '小水螅体硬珊瑚（SPS）', '骨架坚硬、珊瑚虫细小，要强光和翻腾的水流'],
    lps: ['LPS 硬珊瑚', '大水螅体硬珊瑚（LPS）', '肉厚触手长，中等光线就能养，有的很会蜇邻居'],
    soft: ['软珊瑚', '软珊瑚', '没有石头骨架，随水摇摆，触手都是八条'],
    poly: ['纽扣与菇', '纽扣与菇类', '一片一片铺开，最容易养活'],
    gorg: ['柳珊瑚', '柳珊瑚与黑珊瑚', '立在水流里的扇子、羽毛和鞭子'],
    cold: ['冷水珊瑚', '深海冷水珊瑚', '不要光，只要冷水和飘来的碎屑'],
  };
  const LUXN = ['不需要光', '弱光', '弱到中等', '中等', '较强', '强光'], FLON = ['', '平缓', '中等', '强'], AGRN = ['几乎没有', '弱', '中等', '强，触手能伸很远'];
  A.coralFacts = sp => [['类型', A.CGRP[sp.grp][1]], ['光照', LUXN[sp.lux]], ['水流', FLON[sp.flo]], ['蜇刺', AGRN[sp.agr]], ['张开', sp.open === 'night' ? '夜里' : sp.open === 'day' ? '白天' : '白天为主'], ['种在', { rock: '石头上', sand: '沙面上', any: '石头或沙面' }[sp.place]]];
  A.unit = sp => sp.coral ? '株' : '只';
  /* "3 只、2 株珊瑚" */
  A.tally = (n, c) => c ? `${n - c ? `${n - c} 只、` : ''}${c} 株珊瑚` : `${n} 只`;

  /* half width and height of each sculpt as a share of its length */
  const BOX = {}; 'muricata:71/92 hyacinthus:56/36 elkhorn:77/74 hystrix:60/69 pocillo:48/53 digitata:48/50 porites:52/65 heliopora:45/49 hammer:50/42 bubblecoral:49/44 fungia:48/22 trachy:47/36 acan:47/25 candy:41/47 cynarina:44/40 duncan:40/51 dipsastraea:50/50 diploria:46/51 alveopora:47/42 chalice:51/18 dendrogyra:42/58 micranthus:27/59 sinularia:51/58 carnation:39/58 xenia:44/48 clove:55/21 deadman:34/35 palythoa:53/25 rhodactis:44/24 elephantear:48/32 seafan:40/97 seaplume:42/94 redcoral:32/64 blackcoral:42/99 paragorgia:46/86 millepora:56/37 echinata:76/93 humilis:54/28 stylo:51/45 monticap:48/59 pavona:56/44 milleporid:57/62 torch:55/46 frogspawn:47/41 elegance:54/40 heliofungia:59/36 lobo:49/40 donut:44/36 blasto:47/24 scoly:44/30 platygyra:46/49 favites:47/47 goniopora:53/48 turbinaria:50/41 galaxea:41/38 suncoral:47/46 leather:46/52 kenya:29/41 chili:40/55 gsp:50/17 pipeorgan:46/38 zoanthus:49/18 discosoma:43/21 ricordea:41/21 strawberry:48/21 melithaea:45/94 seawhip:29/89 wirecoral:22/95 lophelia:73/70 bamboocoral:58/95'.split(' ').forEach(x => { const [k, v] = x.split(':'), [w, h] = v.split('/'); BOX[k] = [w / 100, h / 100]; });
  const rw = sp => (BOX[sp.id] || [.45])[0], rh = sp => (BOX[sp.id] || [0, .45])[1], len = a => a.sp.len * a.g;
  const rad = (sp, g) => sp.coral ? sp.len * g * rw(sp) : sp.len * g * .45; A.coralRad = a => rad(a.sp, a.g); A.coralTall = a => len(a) * rh(a.sp);

  /* ───────── kinship and grudges ───────── */
  const KIN = [set('torch hammer frogspawn'), set('zoanthus palythoa'), set('discosoma rhodactis ricordea elephantear'), set('platygyra dipsastraea favites diploria')], kin = (a, b) => a === b || KIN.some(k => k.has(a.id) && k.has(b.id));
  const SHELTER = set('muricata millepora hyacinthus echinata elkhorn hystrix stylo pocillo'), CREEP = set('gsp xenia clove');
  const REACH = [0, .03, .1, .34], beats = (p, q) => kin(p, q) ? 0 : p.agr >= 2 && p.agr > q.agr ? p.agr - q.agr : CREEP.has(p.id) && !CREEP.has(q.id) && q.agr < 2 ? .4 : 0;
  A.nibbles = (p, q) => q.coral && !p.coral && A.eats(p, 'coral') && !q.chem;
  A.coralHost = sp => sp.host;

  /* ───────── the day of a coral ───────── */
  const WANT = [0, .12, .2, .3, .4, .48];
  A.dayLight = (set, E) => set.light * set.hours / 10 * (E.dark ? 1 - E.dark * .9 : 1);
  P.coralDay = function (dt) { const C = this.cor = this.ag.filter(a => a.sp.coral); this.sun = A.dayLight(this.eco.set, this.E); let ch = 0; for (const a of C) if (a.sp.chem) ch += len(a); this.chem = ch / Math.pow(this.V / 300, .6) * (1 - this.eco.set.filter * .45); if (C.length > 1) this.border(dt); const w = C.filter(a => a.bl > .35).length, f = this.fl_ || (this.fl_ = {}); if (w && !f.cb) { f.cb = 1; const a = C.find(x => x.bl > .35), q = this.eco.water; this.log('warn', `${a.sp.n}正在白化：${q.temp > a.sp.t[1] + .6 ? '水太热' : q.temp < a.sp.t[0] - 1 ? '水太冷' : a.dim ? '光照不够' : q.no3 > 40 ? '硝酸盐太高' : '光太强'}`, { toast: 1 }); } else if (!w) f.cb = 0; };
  P.coralLife = function (a, dt, dead) {
    const sp = a.sp, q = this.eco.water, want = WANT[sp.lux], lit = sp.lux > 0, T = q.temp, sun = this.sun * (.72 + .45 * clamp(a.py / this.ter.level)), pk = q.plank / (q.plank + .4);
    a.a += dt; a.h += (lit ? .2 : .15) * dt; if (lit) a.h -= .44 * Math.min(1, sun / want) * (1 - a.bl * .85) * dt; a.h -= (lit ? .1 : .14) * pk * dt; if (this.macroMeal || this.mealNow) a.h -= .07; a.h = clamp(a.h, 0, 1.25);
    /* the algae inside leave when it is too hot, too cold, too dim or too rich */
    const hot = Math.max(0, T - sp.t[1] - .6), cold = Math.max(0, sp.t[0] - 1 - T), dim = lit ? Math.max(0, .62 - sun / want) : 0, glare = lit ? Math.max(0, sun - want - .5) : 0, rich = Math.max(0, q.no3 - 40) * .006; a.dim = dim > .05;
    const lose = lit ? hot * .24 + cold * .1 + dim * .5 + glare * .5 + rich : 0; a.bl = clamp(a.bl + (lose > .03 ? lose : -.15) * dt);
    if (sp.hunt && this.speed >= 30 && R() < dt * .2) { const v = this.ag.filter(b => b.sp.hab !== 'glass' && A.canEat(sp, a.g, b.sp, b.g)); if (v.length) this.kill(v[R() * v.length | 0], a); }
    a.why = null; let hp = .12; if (sp.w !== this.eco.w) { hp = -2.6; a.why = 'salt'; } else {
      const bad = [['temp', (Math.max(0, hot - (lit ? 3.5 : 1)) + Math.max(0, cold - 2)) * .16], ['nh3', Math.max(0, q.nh3 - .3) * .7], ['bleach', a.bl > .82 ? .16 : 0], ['starve', a.h > 1 ? .14 : 0], ['sting', a.sc > .02 ? a.hurt || 0 : 0], ['ph', sp.stony ? Math.max(0, 7.6 - q.ph) * .3 : 0]]; let s = 0, top = 0; for (const [k, v] of bad) { s += v; if (v > top) { top = v; a.why = k; } } if (s > .02) hp = -s; if (!a.why && a.bl > .3) a.why = 'bleach'; if (!a.why && a.nb > .1) a.why = 'nibble'; }
    a.hp = Math.min(1, a.hp + hp * dt); a.sc *= Math.pow(.02, dt); a.nb = (a.nb || 0) * Math.pow(.2, dt); if (a.sc < .02) a.hurt = 0; a.st += (clamp(a.bl * .7 + (hp < 0 ? .35 : 0) + a.sc * .35 + Math.max(0, a.h - .8)) - a.st) * Math.min(1, dt * 4);
    if (a.a > a.l) { dead.push([a, 'old']); return; } if (a.hp <= 0) { dead.push([a, a.why || 'stress']); return; }
    a.g = Math.min(1, a.g + 2.4 / sp.gd * Math.max(0, 1.02 - a.g) * clamp(1.1 - a.h) * (1 - a.bl) * (1 - a.st * .6) / (sp.stony ? 1 + (this.chem || 0) * .5 : 1) * dt);
  };
  /* where two colonies meet, the one with the stronger sting wins ground */
  P.border = function (dt) {
    const C = this.cor, night = this.lightNow() < .12, seen = this.seen || (this.seen = new Set()); for (const a of C) a.sw = 0;
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const a = C[i], b = C[j], dx = a.px - b.px, dz = a.pz - b.pz, m = 3.4; if (dx > m || dx < -m || dz > m || dz < -m) continue; const d = H3(dx, dz, (a.py - b.py) * .7) - (rad(a.sp, a.g) + rad(b.sp, b.g)) * .86, w = beats(a.sp, b.sp), l = beats(b.sp, a.sp), k = w || l; if (!k) continue; const p = w ? a : b, v = w ? b : a; if (d > REACH[p.sp.agr] * len(p) * (night && p.sp.agr > 2 ? 1.5 : 1)) continue;
      v.sc = 1; v.hurt = Math.max(v.hurt || 0, .035 + .035 * k); if (p.sp.agr > 2) p.sw = 1; const id = p.i + '-' + v.i; if (!seen.has(id)) { seen.add(id); const x = CREEP.has(p.sp.id) ? `${p.sp.n}长得太快，正在盖住${v.sp.n}` : `${p.sp.n}伸出触手灼伤了旁边的${v.sp.n}`; this.log('fight', x, { g: 'st' + p.s + v.s, f: n => n > 1 ? `${p.sp.n}多次灼伤${v.sp.n}` : x }); this.toasts.push({ k: 'warn', x, at: v }); } }
  };
  /* a mouthful taken by a fish or a slug */
  P.peck = function (c, a, k = 1) {
    const b = clamp(.03 + a.sp.cm * .001, .03, .08) * k; c.hp -= b; c.nb = 1; c.scare = 1; c.shy = this.t + 6 + R() * 8; a.h = Math.max(0, a.h - .06 * k); const w = this.w; if (w && this.speed < 30) for (let i = 0; i < 4; i++) w.fx.add(3, c.px + (R() - .5) * len(c) * .5, c.py + len(c) * rh(c.sp) * .6, c.pz + (R() - .5) * len(c) * .4, (R() - .5) * .8, R() * .5, (R() - .5) * .8, .016 + R() * .02, 1.6 + R(), '#e8dcc0', .8);
    if (c.sp.tox) { a.hp -= .16; a.scare = 1; a.fx = a.px - c.px; a.fy = .5; a.fz = a.pz - c.pz; a.why = 'poison'; this.log('act', `${a.sp.n}啃了${c.sp.n}，中毒了`, { g: 'tox' + a.s, f: n => `${a.sp.n}啃${c.sp.n}中毒 ${n} 次` }); } else this.log('act', `${a.sp.n}在啃${c.sp.n}`, { g: 'pk' + a.s + c.s, f: n => `${a.sp.n}啃了${c.sp.n} ${n} 口` }); if (c.hp <= 0) this.die(c, 'nibble'); };
  P.tasty = function (a, r = 99) { let b = null, bd = r; for (const c of this.ag) if (c.sp.coral && A.nibbles(a.sp, c.sp)) { const d = H3(c.px - a.px, c.pz - a.pz) * (.5 + R()) + (c.sp.tox ? 9 : 0); if (d < bd) { bd = d; b = c; } } return b; };
  /* branches a small fish can sleep in or bolt into */
  P.branch = function (a, r = 12) { let b = null, bd = r; for (const c of this.ag) if (SHELTER.has(c.s) && len(c) > a.sp.len * a.g * 1.6) { const d = H3(c.px - a.px, c.pz - a.pz); if (d < bd) { bd = d; b = c; } } if (!b) return null; const L = len(b), q = rw(b.sp) * L * .75 * Math.sqrt(R()), n = R() * TAU; return { x: b.px + Math.cos(n) * q, y: b.py + L * rh(b.sp) * (b.s === 'hyacinthus' ? .22 : .3 + R() * .45), z: b.pz + Math.sin(n) * q }; };
  P.coralFeed = function (k) { this.smell = this.t; for (const a of this.ag) if (a.sp.coral) a.h = Math.max(0, a.h - k); };

  P.coralThink = function (a) {
    const sp = a.sp, fast = this.speed >= 30, day = fast || this.lit > .2; let c = sp.open === 'night' ? (fast ? .25 : day ? .74 : 0) : sp.open === 'day' ? (day ? 0 : .8) : day ? 0 : sp.lux ? .3 : 0;
    if (sp.diet.length > 1 || sp.diet[0] !== 'light') { const s = this.t - (this.smell === undefined ? -99 : this.smell); if (s < 34) c *= .2; }
    if (!fast) { if (a.scare > .35) a.shy = Math.max(a.shy, this.t + 7 + R() * 9); else if (!SHELTER.has(sp.id) && R() < .16) { const L = len(a), r = rad(sp, a.g) * .8; for (const b of this.ag) if (!b.sp.coral && b.sp.hab !== 'sess' && !A.friends(b.sp, sp) && Math.abs(b.px - a.px) < r && Math.abs(b.pz - a.pz) < r && b.py < a.py + L * rh(sp) * 1.05 && b.sp.len * b.g > L * .3 && b.v > .15) { a.shy = this.t + 3 + R() * 4; break; } } }
    a.exT = this.t < a.shy ? .92 : clamp(Math.max(c, a.bl * .55, a.hp < .4 ? .6 : 0, a.h > .8 ? .5 : 0, a.sc > .1 ? .55 : 0), 0, .95); a.swT = a.sw && (!day || fast) ? 1 : 0;
    a.mode = a.sc > .1 ? 'cstung' : a.bl > .35 ? 'cbleach' : a.swT ? 'csting' : a.exT > .5 ? 'cclose' : sp.diet[0] === 'light' && day ? 'csun' : 'copen';
  };
  Object.assign(A.STATE, { copen: '触手张开，在捕食', csun: '张开晒光', cclose: '触手收拢', csting: '伸出扫触手', cstung: '被邻居灼伤', cbleach: '正在白化' });
  Object.assign(A.CAUSE, { bleach: '白化', sting: '被邻居蜇伤', nibble: '被鱼啃食', poison: '中毒' });
  P.coralSit = function (a, dt) {
    const sp = a.sp, t = this.ter, L = len(a), k = Math.min(1, dt * 4); a.v = 0; a.ph += dt * 2.2 * (.55 + this.eco.set.flow * .9); if (!a.hold) { a.py += (t.top(a.px, a.pz) - .04 - a.py) * k; this.leanTo(a, this._y); a.up.lerp(this._y, Math.min(1, dt * 2)).normalize(); }
    a.ext += (a.exT - a.ext) * Math.min(1, dt * (a.exT > a.ext ? 3.4 : .42)); a.act += (a.swT - a.act) * Math.min(1, dt * .5); a.amp = a.hue; a.bend = a.bl; a.fade = Math.min(1, a.fade + dt * .4); if (this.speed >= 30) return;
    if (this.food.length && a.h > .04) for (const f of this.food) if (!f.gone && !f.by && f.s < L * .2 && f.k.tags.some(g => A.eats(sp, g)) && Math.abs(f.x - a.px) < L * .4 && Math.abs(f.z - a.pz) < L * .4 && f.y < a.py + L * rh(sp) * 1.05) { this.gulp(a, f); this.done(f, a); this.smell = this.t; break; }
    if (sp.hunt === 'sting' && (a.bc -= dt) <= 0) for (const b of this.ag) if (b !== a && b.sp.hab !== 'glass' && A.canEat(sp, a.g, b.sp, b.g) && H3(b.px - a.px, b.pz - a.pz) < L * .5 && b.py < a.py + L * .8 && R() < .3) { a.bc = 50 + R() * 60; b.stun = 3; b.hp -= .5 + R() * .4; b.lastHit = this.t; a.shy = this.t + 14; if (b.hp <= .25) { this.kill(b, a); this.note(a, `${sp.n}合拢伞面，闷住了${b.sp.n}`); } break; }
  };
  P.leanTo = function (a, o) { const t = this.ter, e = .25 + rad(a.sp, a.g) * .6; return o.set((t.top(a.px - e, a.pz) - t.top(a.px + e, a.pz)) / (2 * e), 1.5, (t.top(a.px, a.pz - e) - t.top(a.px, a.pz + e)) / (2 * e)).normalize(); };

  /* ───────── planting ───────── */
  P.coralSpot = function (sp, g, near) {
    const t = this.ter, L = sp.len * g, r = rad(sp, g), H = L * rh(sp), mx = Math.max(.4, t.hx - r - .1), mz = Math.max(.4, t.hz - r - .1), sand = sp.place === 'sand' || sp.place === 'any' && R() < .5, rock = !sand && t.spots.length, F = this.eco.flora; let best = null;
    for (let k = 0; k < 90; k++) {
      let x, z, c = R() * .12; if (near) { const n = R() * TAU, d = L * (.8 + R() * 1.1); x = near[0] + Math.cos(n) * d; z = near[1] + Math.sin(n) * d; } else if (rock && k % 6) { const s = t.spot(R); x = s[0]; z = s[2]; } else { x = (R() * 2 - 1) * mx; z = (R() * 2 - 1) * mz; }
      if (Math.abs(x) > mx || Math.abs(z) > mz) { x = clamp(x, -mx, mx); z = clamp(z, -mz, mz); c += .15; } const y = t.top(x, z), up = y - t.ground(x, z), e = .2 + r * .55, gx = (t.top(x + e, z) - t.top(x - e, z)) / (2 * e), gz = (t.top(x, z + e) - t.top(x, z - e)) / (2 * e), sl = H3(gx, gz), face = gz < -.3 && Math.abs(gx) < -gz * 1.2; let hid = 0; if (up > .15) for (let i = 1; i < 5; i++) { const q = z + i * .9; if (q < t.hz && t.top(x, q) > y + H * .5 + i * .12) hid = 1; }

      c += Math.max(0, y + H - t.level * .95) * 2.2 + Math.max(0, sl - (face ? 1.7 : .75)) * 1.1 + hid * .5 + (rock && !face ? .1 : 0) + (sand ? Math.min(2, up * 5) : rock ? Math.max(0, .15 - up) * 5 : 0) + (sp.lux > 3 ? .45 * (1 - y / t.level) : sp.lux < 3 ? .35 * y / t.level : 0);
      for (const b of this.ag) if (b.sp.hab === 'sess') { const d = H3(b.px - x, b.pz - z), n = r + rad(b.sp, b.g), q = n + (b.sp.coral && sp !== b.sp ? .34 * Math.max(REACH[sp.agr] * L * (beats(sp, b.sp) ? 1.6 : 0), REACH[b.sp.agr] * len(b) * (beats(b.sp, sp) ? 1.6 : 0)) * 2 : .04); if (d < q) c += (q - d) / q * 5; }
      if (F.length < 400) for (const f of F) { const K = A.FLORA[f.t]; if (K && !K.litter && Math.abs(f.x - x) < r && Math.abs(f.z - z) < r) c += K.coral ? .2 : .03; }
      if (!best || c < best[3]) best = [x, y, z, c]; if (c < .24) break;
    } this.tight = (this.tight || 0) + (best[3] > 1.6 ? 1 : 0); return best;
  };
  /* scenery steps aside for a living colony */
  P.clearFor = function (a) { const r = rad(a.sp, a.g) * .85, F = this.eco.flora; let n = 0; for (let i = F.length - 1; i >= 0; i--) { const f = F[i], K = A.FLORA[f.t]; if (!K || K.litter) continue; if (H3(f.x - a.px, f.z - a.pz) < r + f.s * f.g * (K.coral ? .3 : .08) && f.y < a.py + len(a) && f.y > a.py - 1) { F.splice(i, 1); n++; } } if (n) this.floraDirty = 1; };
  P.seat = function (a, r) { const q = this.coralSpot(a.sp, a.g, r.near); a.px = q[0]; a.py = q[1] - .04; a.pz = q[2]; delete r.near; this.clearFor(a); a.yaw = (R() - .5) * (['gorg', 'cold'].includes(a.sp.grp) || a.sp.id === 'milleporid' ? .9 : TAU); };
  P.resettle = function (a, x, z) { const t = this.ter, r = Math.min(rad(a.sp, a.g), .8); a.px = clamp(x, -t.hx + r * .8, t.hx - r * .8); a.pz = clamp(z, -t.hz + r * .8, t.hz - r * .8); a.py = t[a.sp.bury ? 'ground' : 'top'](a.px, a.pz) - .04; a.hx = a.px; a.hz = a.pz; if (!a.sp.bury) this.leanTo(a, a.up); a.shy = this.t + 5; a.scare = .6; if (a.sp.coral) this.clearFor(a); if (this.w) { this.w.puff(a.px, a.py + .1, a.pz, 8, null, .3); this.w.shadowDirty = 1; } };
  /* what will go wrong here, in a few words */
  P.crowd = function (a) { if (!a.sp.coral) return ''; for (const b of this.ag) if (b !== a && b.sp.hab === 'sess') { const d = H3(b.px - a.px, b.pz - a.pz) - rad(a.sp, a.g) - rad(b.sp, b.g), n = A.short(b.sp); if (b.sp.coral) { if (beats(a.sp, b.sp) && d < REACH[a.sp.agr] * len(a) * 1.4) return `离${n}太近，会灼伤它`; if (beats(b.sp, a.sp) && d < REACH[b.sp.agr] * len(b) * 1.4) return `离${n}太近，会被它灼伤`; } if (d < -.25) return `和${n}挤在一起了`; } const y = a.py / this.ter.level; if (a.sp.place === 'sand' && a.py > this.ter.ground(a.px, a.pz) + .3) return '它更喜欢沙面'; if (a.sp.lux > 4 && y < .12) return '它要强光，放高一点更好'; if (a.sp.lux < 2 && y > .6) return '它怕强光，放低一点更好'; return '这里很合适'; };
  /* scenery corals look like someone you can meet */
  const TWIN = { staghorn: 'muricata', table: 'hyacinthus', brain: 'platygyra', gorgon: 'seafan', toadstool: 'leather', zoa: 'zoanthus', bubble: 'bubblecoral', monti: 'monticap', torch: 'torch', bamboo: 'bamboocoral' };
  P.pickScenery = function (r) { const g = this.w.pickGround(r, true); let b = null, bd = 1e9; const far = g ? H3(g.x - r.o.x, g.y - r.o.y, g.z - r.o.z) + 1 : 1e9; for (const f of this.eco.flora) { if (!TWIN[f.t]) continue; const x = f.x - r.o.x, y = f.y + f.s * f.g * .4 - r.o.y, z = f.z - r.o.z, t = x * r.d.x + y * r.d.y + z * r.d.z; if (t < 0 || t > far) continue; const d = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)); if (d < f.s * f.g * .5 + .08 && t + d < bd) { bd = t + d; b = f; } } return b && A.SP[TWIN[b.t]]; };

  /* ───────── cards ───────── */
  const ov = (a, b) => Math.min(a.t[1], b.t[1]) - Math.max(a.t[0], b.t[0]);
  A.coralClash = (a, b) => {
    if (a === b || ov(a, b) < 0 || a.w !== b.w) return null;
    if (a.coral && b.coral) { if (beats(a, b) >= 1) return { k: 'mix', soft: 1, t: a.agr > 2 ? '挨得近会被它灼伤，留一掌宽的空' : '紧挨着会被它蜇伤' }; if (beats(b, a) >= 1) return { k: 'mix', soft: 1, t: b.agr > 2 ? '夜里会伸长触手灼伤邻居' : '紧挨着会蜇伤它' }; if (a.chem && b.grp === 'sps') return { k: 'mix', soft: 1, t: '会被它放的化学物质拖慢生长' }; if (b.chem && a.grp === 'sps') return { k: 'mix', soft: 1, t: '会放化学物质拖慢它生长' }; return null; }
    const c = a.coral ? a : b, f = a.coral ? b : a; if (A.nibbles(f, c)) return { k: 'mix', t: c.tox ? (a.coral ? '啃它会中毒，但也会把它啃秃' : '有剧毒，啃了会中毒') : a.coral ? '会啃它的珊瑚虫' : '会忍不住啃它' }; return null;
  };
  const SLEEP = 'chromis anthias banggai gramma firefish'.split(' '), GRAZE = [['turbo', '刮掉它脚边的藻，不碰它'], ['bluetang', '只啃海藻，帮它守住地盘'], ['yellowtang', '只啃海藻，帮它守住地盘'], ['emerald', '会吃掉盖住它的气泡藻'], ['mandarin', '在石缝里挑小虫吃，不碰它'], ['hermit', '捡走残饵，不碰它'], ['brittle', '夜里出来收拾残饵'], ['cleaner', '在旁边开清洁站，互不打扰'], ['feather', '同样靠滤食，要的水流也差不多'], ['seapen', '同样站在水流里滤食'], ['isopod', '慢慢捡沉底的碎屑'], ['seapig', '只吃泥里的碎屑']];
  /* what an animal's own card says about corals: one or two lines, not a catalogue */
  A.coralBonds = sp => { const S = A.SP, g = [], m = []; if (sp.sym === 'anemone') g.push({ sp: S.hammer, t: '没有海葵时，会钻进它的触手里住', v: 9 }); if (SLEEP.includes(sp.id)) g.push({ sp: S.muricata, t: '夜里会钻进枝杈里睡觉', v: 9 }); if (['turbo', 'bluetang', 'yellowtang'].includes(sp.id)) g.push({ sp: S.platygyra, t: '只啃藻，不伤珊瑚', v: 7.5 }); if (sp.w === 'S' && A.eats(sp, 'coral')) for (const id of ['acan', 'muricata', 'strawberry']) { const c = A.coralClash(sp, S[id]); if (c && m.length < 2) m.push({ sp: S[id], t: c.t, v: 9 }); } return { g, m }; };
  A.coralRelations = sp => {
    const L = A.SPECIES_LIST, S = A.SP, good = [], mix = [], hunt = [], tips = [], dont = [], warm = sp.t[1] > 21;
    for (const q of L) if (!q.coral && q.w === 'S' && A.canEat(sp, .95, q, .85, 1)) hunt.push({ sp: q, t: '游到伞面上会被它合拢闷住', v: ov(sp, q) + 3 - q.tier });
    const eaten = new Set(hunt.map(x => x.sp.id));
    if (sp.host) for (const id of ['clown', 'tomato']) good.push({ sp: S[id], t: '缸里没有海葵时，会把它当家', v: 14 });
    if (SHELTER.has(sp.id)) for (const id of SLEEP.slice(0, 2)) good.push({ sp: S[id], t: '夜里成群钻进枝杈里睡觉', v: 13 });
    GRAZE.forEach(([id, t], i) => { const q = S[id]; if (q && !eaten.has(id) && ov(sp, q) >= (warm ? 2 : 3) && (id !== 'feather' && id !== 'seapen' || sp.flo > 1 && !sp.lux) && (!!q.deep === !!sp.deep || !warm)) good.push({ sp: q, t, v: 8 - i * .35 + (sp.cm * 7 + i * 3) % 5 * .3 }); });
    const near = []; for (const q of L) if (q.coral && q !== sp && ov(sp, q) >= 2 && !A.coralClash(sp, q)) { const dl = q.lux - sp.lux, k = kin(sp, q); near.push({ sp: q, v: (k ? 6 : 0) + (q.grp === sp.grp ? 2 : 0) - Math.abs(dl) * 1.1 - Math.abs(q.flo - sp.flo) + (q.rare ? -1 : 0) + ((q.cm * 7 + sp.cm * 3) % 5) * .25, t: k ? (sp.agr > 2 ? '同一家的，挨着放也不互蜇' : '能挨着长成一片') : !dl && q.flo === sp.flo ? (sp.lux ? '要的光照和水流一样，可以放在同一层' : '都不要光，都靠水流送饭') : dl < -1 ? '要的光少，放在它下方的背阴处' : dl > 1 ? '要的光多，放在它上方' : '光照水流相近，隔开一点就行' }); } near.sort((x, y) => y.v - x.v);
    good.sort((x, y) => y.v - x.v); const G = [...good.slice(0, 3), ...near.slice(0, 3)]; for (const x of [...good.slice(3), ...near.slice(3)]) if (G.length < 6) G.push(x);
    const add = (q, v) => { const c = q && A.coralClash(sp, q); if (c && !mix.some(x => x.sp === q)) mix.push({ sp: q, t: c.t, v }); };
    for (const id of ['emperor', 'garibaldi']) add(S[id], 9); if (sp.agr > 1) for (const id of ['acan', 'candy', 'digitata', 'carnation']) if (mix.length < 3) add(S[id], 8); for (const id of ['hammer', 'galaxea', 'strawberry']) if (mix.length < 3) add(S[id], 7); for (const id of ['leather', 'muricata', 'trigger', 'nudi', 'chalice', 'moorish']) if (mix.length < 5) add(S[id], 6);
    tips.push(sp.place === 'sand' ? `${LUXN[sp.lux]}光照，直接放在沙面上` : !sp.lux ? `不靠光，放在背阴、${sp.flo > 2 ? '水流强的地方' : '有水流的地方'}` : `${sp.lux > 3 ? '要' + (sp.lux > 4 ? '强光' : '较强的光') : sp.lux === 3 ? '中等光照' : '弱一点的光就够'}、${['', '缓流', '中等水流', '强水流'][sp.flo]}，放在石头${sp.lux > 4 ? '最高处' : sp.lux > 3 ? '上半部' : sp.lux === 3 ? '中层' : '低处'}`);
    if (!sp.lux) tips.push('没有共生藻，要常喂浮游生物液'); else if (A.eats(sp, 'meat')) tips.push('偶尔喂点血虫或鲜肉，长得更快');
    if (hunt.length) dont.push('会合拢伞面闷住小鱼，别和小型鱼同缸'); if (sp.agr > 2) dont.push('四周留一掌宽：夜里会伸长触手灼伤邻居'); else if (sp.agr === 2) dont.push('会蜇伤紧挨着的珊瑚，留出一指宽'); if (sp.chem) dont.push('会放化学物质压制硬珊瑚，要勤换水'); if (sp.tox) dont.push('含剧毒，啃它的鱼会中毒'); if (CREEP.has(sp.id)) dont.push('长得太快会盖住邻居，最好单独占一块石头'); if (!warm) dont.push(`要 ${sp.t[0]}–${sp.t[1]} °C 的冷水，不能进热带缸`); else if (sp.lux && sp.stony) dont.push(`水温长时间超过 ${sp.t[1] + 1} °C 会白化`); if (!sp.lux) dont.push('长期不喂会慢慢饿死'); if (!dont.length) dont.push('自己几乎不会反击，别挨着榔头、棘杯这类凶的');
    hunt.sort((x, y) => y.v - x.v); return { good: G, prey: [], hunt: hunt.slice(0, 6), mix: mix.slice(0, 5), tips, dont, nPrey: 0, nHunt: hunt.length };
  };
  /* lines for the "会发生什么" list */
  A.coralAdvice = (cfg, L, add) => {
    const C = L.filter(x => x.sp.coral); if (!C.length) return; const E = A.ENV[cfg.env], names = (l, n = 3) => l.slice(0, n).map(x => A.short(x.sp)).join('、') + (l.length > n ? `等 ${l.length} 种` : ''), sun = A.dayLight({ light: cfg.light === undefined ? .7 : cfg.light, hours: cfg.hours === undefined ? 10 : cfg.hours }, E), dim = C.filter(x => x.sp.lux && sun * .9 < WANT[x.sp.lux] * .62), hungry = C.filter(x => !x.sp.lux), mean = C.filter(x => x.sp.agr > 2), chem = C.filter(x => x.sp.chem), sps = C.filter(x => x.sp.grp === 'sps'), biters = L.filter(x => C.some(c => ov(x.sp, c.sp) >= 0 && A.nibbles(x.sp, c.sp)));
    if (dim.length) add('bad', `光照不够，${names(dim)}会慢慢白化`); if (biters.length) add('hunt', `${names(biters)}会啃珊瑚`); if (mean.length && C.length > 1) add('tip', `${names(mean)}会伸触手灼伤邻居，给它们留出空`); if (chem.length && sps.length) add('warn', `${names(chem, 2)}会压制硬珊瑚生长，要勤换水`); if (hungry.length) add('tip', `${names(hungry)}不靠光合，要常喂浮游生物液`);
  };
})(window.AQ);
