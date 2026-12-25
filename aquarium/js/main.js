/* main.js — boots the renderer, keeps the clock, turns pointer input into things that happen in the water */
'use strict';
(function (A) {
  const { clamp, lerp, smooth } = A, $ = id => document.getElementById(id), R = Math.random;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const G = A.G = { eco: null, sim: null, world: null, eng: null, speed: 1, lastSpeed: 1, tool: 'look', food: 'flake', amount: 1, prop: null, stage: null, sel: null, selProp: null, hover: null, df: 1, dh: 12.5, dirty: 0, starter: false, cover: 0 };
  const canvas = $('tank');

  G.view = () => { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; return [w, h]; };
  /* ───────── quality ladder ───────── */
  const LV = [{ pr: 1.75, ms: 4, vol: 1, sh: 1 }, { pr: 1.3, ms: 4, vol: 1, sh: 1 }, { pr: 1, ms: 4, vol: 1, sh: 2 }, { pr: .85, ms: 2, vol: 1, sh: 3 }, { pr: .7, ms: 0, vol: 1, sh: 6 }, { pr: .5, ms: 0, vol: 0, sh: 12 }];
  let lv = 1, fA = 0, fN = 0, ups = 0; G.quality = 'auto';
  const setLv = n => { lv = clamp(n, 0, LV.length - 1); const q = LV[lv], e = G.eng; e.q.pr = Math.min(q.pr, (window.devicePixelRatio || 1) * (q.pr > 1 ? 1 : q.pr)); if (q.pr > 1) e.q.pr = Math.min(q.pr, window.devicePixelRatio || 1); e.q.ms = q.ms; e.q.vol = q.vol; if (!q.vol) { e.r.setRenderTarget(e.vA || null); if (e.vA) e.r.clear(); e.r.setRenderTarget(null); } e.resize(...G.view()); };
  G.setQuality = m => { G.quality = m; fN = fA = ups = 0; setLv(m === 'high' ? 0 : m === 'low' ? 4 : G.eng.soft ? 5 : G.eng.q.hi ? 1 : 2); };
  /* the specimen table is a light scene: give it more pixels while it is open */
  let lv0 = -1; G.boost = on => { if (G.eng.soft) return; if (on && lv0 < 0) { lv0 = lv; if (lv > 1 && G.quality !== 'low') setLv(Math.max(0, Math.min(1, lv - 2))); } else if (!on && lv0 >= 0) { const l = lv0; lv0 = -1; if (l !== lv) setLv(l); } if (on) { G.eng.q.vol = 0; } };
  const adapt = ms => { if (G.quality !== 'auto' || G.cover || G.stage.on) return; fA += ms; fN++; if (fN >= 45) { const m = fA / fN; fA = fN = 0; if (m > 27 && lv < 5) { setLv(lv + 1); ups++; } else if (m < 12.5 && lv > (G.eng.q.hi ? 0 : 2) && ups < 2) { setLv(lv - 1); } } };

  /* ───────── opening and closing an ecosystem ───────── */
  G.open = (eco, o = {}) => {
    if (G.sim) { G.sim.disposePools(); if (A.genGeoCache) A.genGeoCache.clear(); } G.eco = eco; const ter = A.lastTer && A.lastTer.eco === eco ? A.lastTer : new A.Terrain(eco); A.lastTer = null; G.world.build(eco, ter); G.sim = new A.Sim(eco, ter, G.world); G.sim.onSound = k => A.snd && A.snd.play(k); G.sim.onGlass = a => { G.world.shake = .5; A.ui.toast(`${a.sp.n}一拳砸在玻璃上`); }; G.starter = !!o.starter; G.dirty = 0; G.sel = G.selProp = null; G.hover = null; G.lastFl = 0; G.speed = o.speed === undefined ? 1 : o.speed; G.lastSpeed = G.speed || 1; G.tool = 'look'; G.shotAt = null; G.df = G.sim.lightNow() / Math.max(.05, eco.set.light); G.world.still = reduce.matches; for (let i = 0; i < 40; i++) G.world.fx.update(.12, i * .12, G.world); A.ui.bind(); if (!G.starter && o.save !== false) G.save(true);
    A.Store && G.store.shots(eco.id).then(L => { if (G.eco === eco) { G.shotAt = L.length ? L[L.length - 1].t : -1; } });
  };
  G.touch = () => { if (G.starter) { G.starter = false; A.ui.saved(); } G.dirty = 1; };
  let saving = 0, thumbT = 0;
  G.save = async (now) => { if (!G.sim || G.starter || saving) return; saving = 1; const e = G.sim.save(); let th = null; if (!G.stage.on && (now || performance.now() - thumbT > 60000)) { thumbT = performance.now(); G.wantThumb = 1; await new Promise(y => { G.onThumb = y; setTimeout(y, 900); }); th = G.thumbImg; G.thumbImg = null; } try { await G.store.put(e, th, now); G.dirty = 0; } finally { saving = 0; } A.ui.saved(); };

  /* album frame: always the same framing at noon so the pictures line up as a time-lapse */
  const grab = (w, h, q) => { const c = document.createElement('canvas'), s = canvas, k = Math.max(w / s.width, h / s.height); c.width = w; c.height = h; c.getContext('2d').drawImage(s, (w - s.width * k) / 2, (h - s.height * k) / 2, s.width * k, s.height * k); return c.toDataURL('image/jpeg', q); };
  const album = () => {
    const c = G.world.cam, keep = Object.assign({}, c), ap = G.eng.mOut.uniforms.ap.value, ring = G.world.ring.visible, cam = G.eng.cam, asp = cam.aspect; G.world.ring.visible = false; Object.assign(c, { follow: null, tx: 0, ty: G.world.ter.H * .478, tz: 0, gx: 0, gy: G.world.ter.H * .478, gz: 0, yaw: 0, gyaw: 0, pitch: .035, gpitch: .035, zoom: 1, gzoom: 1, d: 0, oy: 0, op: 0, gy2: 0, gp2: 0, shx: 0, shy: 0, vo: 0, vox: 0, spin: 0 }); G.world.updateCam(0); G.eng.mOut.uniforms.ap.value = 0; G.world.light(12.5, G.eco.set, G.world.E.dark ? .9 : 1); G.eng.r.shadowMap.needsUpdate = true; G.eng.render(G.world.t); const img = grab(720, 405, .74); Object.assign(c, keep); G.eng.mOut.uniforms.ap.value = ap; G.world.ring.visible = ring; cam.aspect = asp; G.world.updateCam(0); return img;
  };
  const MS = [0, 1, 2, 4, 7, 10, 14, 19, 25, 32, 40, 50, 60, 75, 90, 110, 130, 150, 180, 210, 250, 300, 350, 400, 500, 600, 750, 900, 1200];
  const nextShot = t => { for (const m of MS) if (m > t + .01) return m; return Math.ceil(t / 400 + .01) * 400; };

  /* ───────── frame ───────── */
  let last = 0, n = 0, acc = 0; const pq = { x: 0, y: 0, on: false };
  const frame = ts => {
    requestAnimationFrame(frame); const raw = ts - last; last = ts; if (!G.sim || document.hidden) return; const { sim, world, eco, eng } = G; const stg = G.stage.on; if (G.cover === 2 && !stg) return; const dt = clamp(raw / 1000, .001, .1); n++; if (raw < 400) adapt(raw);
    if (G.speed > 0 && G.cover !== 2) { sim.tick(dt, G.speed); A.ui.live(); }
    if (stg) { const v = G.view(); G.stage.w = v[0]; G.stage.h = v[1]; eng.r.shadowMap.autoUpdate = false; G.stage.frame(Math.min(dt, .05), ts / 1000); A.focus.frame(dt); return; } falls(dt);
    const st = G.speed >= 120, h = sim.hour, s = eco.set, on = 12.5 - s.hours / 2, off = 12.5 + s.hours / 2, f = s.hours <= .01 ? 0 : smooth(on - .5, on + 1, h) * (1 - smooth(off - 1, off + .5, h)); G.df += ((st ? .94 : f) - G.df) * Math.min(1, dt * (st ? 1.5 : 3.5)); G.dh = st ? 12.5 : h; world.light(G.dh, s, G.df);
    acc += dt; if (acc > .22) { acc = 0; const a = world.algA; let m = 0; for (let i = 0; i < a.length; i += 7) m += a[i]; m /= Math.ceil(a.length / 7); const d = eco.water.algae - m; if (Math.abs(d) > .004) world.growAlgae(d * (d > 0 ? .5 : .8)); }
    if (sim.floraDirty && ts - (G.lastFl || 0) > (G.speed > 5 ? 420 : 1500)) { G.lastFl = ts; sim.floraDirty = 0; world.syncFlora(); }
    sim.syncPools(); pointer(dt); world.update(G.speed ? dt * (G.speed > 1 ? Math.min(1.5, 1 + G.speed / 100) : 1) : dt * .35, ts / 1000); if (sim.w.shake > 0 && !reduce.matches) { eng.cam.position.x += (R() - .5) * sim.w.shake * .22; eng.cam.position.y += (R() - .5) * sim.w.shake * .22; }
    eng.r.shadowMap.autoUpdate = false; if (n % LV[lv].sh === 0 || world.shadowDirty > 0) { eng.r.shadowMap.needsUpdate = true; world.shadowDirty = 0; }
    if (G.shotAt !== null && !G.starter && n > 20 && eco.time >= (G.shotAt < 0 ? 0 : nextShot(G.shotAt))) { G.shotAt = eco.time; const img = album(); G.store.addShot(eco.id, eco.time, img).then(() => A.ui.album()); }
    eng.render(ts / 1000); if (G.wantThumb) { G.wantThumb = 0; G.thumbImg = grab(480, 300, .72); G.onThumb && G.onThumb(); } if (G.onGrab) { const g = G.onGrab; G.onGrab = null; const q = document.createElement('canvas'); q.width = canvas.width; q.height = canvas.height; q.getContext('2d').drawImage(canvas, 0, 0); g(q); }
    A.ui.frame(dt); A.focus.frame(dt);
  };

  /* ───────── props that sink into place ───────── */
  const falling = new Set(), radiusOf = p => p.s * .62;
  const attached = p => { const t = G.world.ter; return G.eco.flora.filter(f => { if (Math.hypot(f.x - p.x, f.z - p.z) > radiusOf(p) || f.y < t.ground(f.x, f.z) + .12) return false; let b = p, bd = Math.hypot(f.x - p.x, f.z - p.z) / p.s; for (const q of G.eco.props) { const d = Math.hypot(f.x - q.x, f.z - q.z) / q.s; if (d < bd) { bd = d; b = q; } } return b === p; }); };
  const settle = () => { const t = G.world.ter; G.world.reshape(); for (const a of G.sim.ag) { if (a.sp.hab === 'sess' || a.sp.hab === 'crawl') continue; if (t.dens(a.px, a.py, a.pz) > .5) { a.py = Math.min(t.level - .5, t.top(a.px, a.pz) + .6); } } G.eco.flora.forEach(f => { const g = t.ground(f.x, f.z); if (f.y < g + .15 || f.loose) { const y = t.top(f.x, f.z); f.y = f.loose ? y : Math.max(f.y, g); delete f.loose; } }); G.world.syncFlora(); G.touch(); };
  const falls = dt => { for (const p of falling) { p.vy = (p.vy || 0) + (-7.5 - (p.vy || 0)) * Math.min(1, dt * 1.6); p.lift += p.vy * dt; if (R() < dt * 30) G.world.bubbles(p.x, G.world.ter.ground(p.x, p.z) + p.lift + p.s * .5, p.z, 1, .07, p.s * .5); if (p.lift <= 0) { delete p.lift; delete p.vy; falling.delete(p); const g = G.world.ter.ground(p.x, p.z); G.world.puff(p.x, g + .1, p.z, 14, null, .3 + p.s * .12); G.sim.startle(p.x, g, p.z, 6 + p.s, 1); A.snd && A.snd.play('drop'); G.world.shake = .12; settle(); } else { const m = G.world.pm.get(p.id); if (m) { G.world.ter.matrixOf(p, m.matrix); m.matrixWorldNeedsUpdate = true; } } } };
  G.dropProp = (type, x, z) => { const t = G.world.ter, H = t.H, k = { pot: .26, amphora: .34, column: .8, fallen: .4, arch: .7, wreck: .6, chest: .24, skull: .32, pipe: .26, mirror: .45, bottle: .36, divider: 1, airstone: .1, vent: .55, wood: .6, root: .9, slate: .4 }[type] || .32, p = { id: G.eco.pid++, type, x: +clamp(x, -t.hx + .6, t.hx - .6).toFixed(2), z: type === 'divider' ? 0 : +clamp(z, -t.hz + .6, t.hz - .6).toFixed(2), s: +(H * k * (type === 'divider' ? 1 : .9 + R() * .2)).toFixed(2), r: type === 'mirror' ? -Math.PI / 2 + .1 : type === 'divider' ? 0 : +(R() * 6.28).toFixed(2), seed: 1 + (R() * 900 | 0) }; p.lift = H * .8 - (p.s > H * .5 ? p.s * .5 : 0); G.eco.props.push(p); falling.add(p); G.world.syncProps(); G.world.ripple(p.x, p.z, .4); G.sim.startle(p.x, H, p.z, 7, .7); G.sim.log('prop', `放入${A.PROPS[type].n}`, { g: 'p' + type, f: n => `放入 ${n} 件${A.PROPS[type].n}` }); G.touch(); return p; };
  const propById = id => G.eco.props.find(p => p.id === id);
  G.editProp = (p, d) => { const rock = attached(p), x0 = p.x, z0 = p.z, s0 = p.s, H = G.world.ter.H; if (d.r) p.r = +(p.r + d.r).toFixed(3); if (d.s) p.s = +clamp(p.s * d.s, H * .05, H * (p.type === 'divider' ? 1 : 1.05)).toFixed(2); const c = Math.cos(d.r || 0), s = Math.sin(d.r || 0), k = p.s / s0, g = G.world.ter.ground(p.x, p.z); rock.forEach(f => { const x = (f.x - x0) * k, z = (f.z - z0) * k; f.x = p.x + x * c + z * s; f.z = p.z - x * s + z * c; f.y = g + (f.y - g) * k; if (f.n) { const a = f.n[0], b = f.n[1]; f.n = [a * c + b * s, -a * s + b * c]; } }); G.sim.startle(p.x, H * .3, p.z, 4, .6); settle(); };
  G.dropSel = () => { const p = G.selProp; if (!p) return; const L = attached(p); G.eco.props.splice(G.eco.props.indexOf(p), 1); L.forEach(f => { if (R() < .5) f.loose = 1; else f.dead = 1; }); G.eco.flora = G.eco.flora.filter(f => !f.dead); G.selProp = null; G.world.puff(p.x, G.world.ter.ground(p.x, p.z) + .1, p.z, 10, null, .4); G.sim.startle(p.x, 2, p.z, 6, .8); G.sim.log('prop', `移走${A.PROPS[p.type].n}`); settle(); A.ui.select(); };

  /* ───────── pointer ───────── */
  const nd = (x, y) => { const b = canvas.getBoundingClientRect(); return [(x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2]; };
  const P = new Map(); let panKey = false, mode = null, moved = 0, t0 = 0, pinch = 0, grabP = null, sprinkle = 0;
  const surfaceHit = r => { const t = (G.world.ter.level - r.o.y) / r.d.y, w = G.world.ter; let p = t > 0 ? { x: r.o.x + r.d.x * t, z: r.o.z + r.d.z * t } : null; if (!p || Math.abs(p.z) > w.hz) { const m = G.world.pickMid(r, .5); p = m ? { x: m.x, z: m.z } : null; } return p && { x: clamp(p.x, -w.hx + .5, w.hx - .5), z: clamp(p.z, -w.hz + .5, w.hz - .5) }; };
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; t0 = e.timeStamp; panKey = e.button === 1 || e.button === 2; if (!G.sim) return; if (G.stage.on) { if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } mode = 'stage'; return; } A.ui.hideHint(); const [nx, ny] = nd(e.clientX, e.clientY), r = G.world.ray(nx, ny); pq.on = true; pq.nx = nx; pq.ny = ny;
    if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); mode = 'pinch'; return; }
    mode = 'drag'; if (G.tool === 'scrape') { mode = 'scrape'; scrape(r); } else if (G.tool === 'feed') { mode = 'feed'; } else if (G.tool === 'prop' && !G.prop && G.selProp) { const h = G.world.pickProp(r); if (h && h.id === G.selProp.id) { mode = 'move'; const g = G.world.pickGround(r); grabP = { p: G.selProp, L: attached(G.selProp).map(f => [f, f.x - G.selProp.x, f.z - G.selProp.z, f.y - G.world.ter.ground(G.selProp.x, G.selProp.z)]), dx: g ? G.selProp.x - g.x : 0, dz: g ? G.selProp.z - g.z : 0 }; } }
  });
  const scrape = r => { const g = G.world.pickGlass(r); if (!g) return; const k = G.world.scrape(g, G.world.ter.H * .085); G.eco.water.algae = Math.max(.005, G.eco.water.algae - k); if (R() < .3) G.world.fx.add(1, g.x - g.nx * .15, g.y, g.z - g.nz * .15, (R() - .5) * .3, -.3, -.1, .12, 2, '#4a6a28', .3, 1.5); G.touch(); };
  canvas.addEventListener('pointermove', e => {
    const [nx, ny] = nd(e.clientX, e.clientY); pq.nx = nx; pq.ny = ny; pq.mouse = e.pointerType === 'mouse'; pq.on = true; const q = P.get(e.pointerId); if (!q || !G.sim) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; P.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); const [w, h] = G.view();
    if (G.stage.on) { if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); G.stage.zoomBy(d / (pinch || d)); pinch = d; G.stage.orbit(dx / w * .5, dy / h * .5); } else { const m = Math.min(w, h * 1.4); G.stage.orbit(dx / m, dy / h); } return; }
    if (mode === 'pinch' && P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = nd((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); G.world.zoomBy(d / (pinch || d), c[0], c[1]); pinch = d; if (!G.world.cam.follow) G.world.pan(dx / w * .5, dy / h * .5); return; }
    if (mode === 'scrape') scrape(G.world.ray(nx, ny)); else if (mode === 'move' && grabP) { const g = G.world.pickGround(G.world.ray(nx, ny)); if (g) { const p = grabP.p, t = G.world.ter; p.x = clamp(g.x + grabP.dx, -t.hx + .5, t.hx - .5); p.z = p.type === 'divider' ? 0 : clamp(g.z + grabP.dz, -t.hz + .5, t.hz - .5); const m = G.world.pm.get(p.id); if (m) { t.matrixOf(p, m.matrix); m.matrixWorldNeedsUpdate = true; } const gy = t.gh ? G.world.ter.ground(p.x, p.z) : 0; grabP.L.forEach(([f, x, z, y]) => { f.x = p.x + x; f.z = p.z + z; f.y = gy + y; }); if (grabP.L.length && n % 2 === 0) G.world.syncFlora(); if (R() < .3) G.world.puff(p.x, gy + .05, p.z, 1, null, .3); G.world.shadowDirty = 1; } } else if (mode === 'drag' && moved > 6 || mode === 'feed' && moved > 40 && e.pointerType !== 'mouse' && 0) { if ((panKey || e.shiftKey) && !G.world.cam.follow) G.world.pan(dx / w, dy / h); else { const m = Math.min(w, h * 1.4); G.world.orbit(dx / m, dy / h); } }
  });
  const up = e => {
    const q = P.get(e.pointerId); P.delete(e.pointerId); if (!q || !G.sim) return; if (e.pointerType !== 'mouse') pq.on = false; if (G.stage.on || mode === 'stage') { mode = null; return; } if (mode === 'pinch') { mode = P.size ? 'drag' : null; moved = 99; return; } if (mode === 'move' && grabP) { const p = grabP.p; p.x = +p.x.toFixed(2); p.z = +p.z.toFixed(2); grabP = null; mode = null; if (moved > 4) { G.sim.startle(p.x, 2, p.z, 5, .7); settle(); } return; }
    const tap = moved < 9 && e.timeStamp - t0 < 700; const m = mode; mode = null; if (m === 'feed' && moved < 9) { return feedAt(1); } if (!tap || m === 'scrape') return; click(...nd(q[0], q[1]));
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', e => { P.delete(e.pointerId); mode = null; if (grabP) { grabP = null; settle(); } }); canvas.addEventListener('pointerleave', () => { if (!P.size) pq.on = false; });
  const feedAt = () => { const p = surfaceHit(G.world.ray(pq.nx, pq.ny)); if (!p) return; G.sim.feed(G.food, p.x, p.z, G.amount); G.touch(); };
  const click = (nx, ny) => {
    const r = G.world.ray(nx, ny), sim = G.sim;
    if (G.tool === 'prop' && G.prop) { const g = G.world.pickGround(r); if (g) { const p = G.dropProp(G.prop, g.x, g.z); G.selProp = p; if (A.PROPS[G.prop].wall || G.prop === 'mirror') { G.prop = null; } A.ui.select(); A.ui.tray(); } return; }
    if (G.tool === 'tap') { const g = G.world.pickGlass(r); if (g) { sim.tap(g.x, g.y, g.z); G.world.fx.add(4, g.x - g.nx * .1, g.y, g.z - g.nz * .1, 0, 0, 0, .3, .5, '#d8fff4', .7, 5); A.snd && A.snd.play('tap'); sim.log('act', '敲击玻璃', { g: 'tap', f: n => `敲击玻璃 ${n} 次` }); G.touch(); } return; }
    const a = sim.pick(r), hp = G.world.pickProp(r); if (G.tool === 'net') { if (a) { sim.net(a); if (G.sel === a) G.sel = null; G.touch(); A.ui.refresh(); } return; }
    if (G.tool === 'prop') { G.selProp = hp && propById(hp.id) || null; A.ui.select(); return; } if (a) A.focus.open(a.sp, a, [nx, ny]);
  };
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (!G.sim) return; if (G.stage.on) return G.stage.zoomBy(Math.exp(-clamp(e.deltaY, -120, 120) * .0016)); const [nx, ny] = nd(e.clientX, e.clientY); G.world.zoomBy(Math.exp(-clamp(e.deltaY, -120, 120) * .0016), nx, ny); }, { passive: false });
  canvas.addEventListener('dblclick', e => { if (G.tool !== 'look' || !G.sim || G.stage.on || A.focus.on) return; G.home(); });
  /* look in on a quarrel: keep both in frame until it is over, linger a moment, then step back */
  G.watch = D => { if (!D || D.a.gone || D.b.gone) return false; G.sel = null; const c = G.world.cam; c.spin = 0; c.gzoom = 1; c.follow = () => { if (D.a.gone || D.b.gone || !D.on && G.sim.t - D.off > 2.5) return null; const a = D.a, b = D.b, d = Math.hypot(b.px - a.px, b.py - a.py, b.pz - a.pz), q = a.sp.hab === 'crawl' ? a.sp.len * a.g * .2 : 0; return { x: (a.px + b.px) / 2, y: (a.py + b.py) / 2 + q, z: (a.pz + b.pz) / 2, r: clamp(d * .34 + (a.sp.len * a.g + b.sp.len * b.g) * .2, .6, 3.4) }; }; return true; };
  G.follow = a => { G.sel = a; G.world.cam.gzoom = 1; G.world.cam.follow = () => a.gone ? null : { x: a.px, y: a.py + (a.sp.hab === 'crawl' || a.sp.hab === 'sess' ? a.sp.len * a.g * .2 : 0), z: a.pz, r: a.sp.len * a.g * .5 }; }; G.home = () => { G.sel = null; G.world.resetCam(); };
  const pointer = dt => {
    const w = G.world, ring = w.ring; ring.visible = false; canvas.style.cursor = G.tool === 'look' ? (G.hover ? 'pointer' : 'grab') : G.tool === 'scrape' ? 'cell' : 'crosshair'; if (!pq.on || pq.nx === undefined) { G.hover = null; return; } const r = w.ray(pq.nx, pq.ny);
    if (mode === 'feed' && moved < 9 && performance.now() - t0 > 420 || mode === 'feed' && moved >= 9) { sprinkle -= dt; if (sprinkle <= 0) { sprinkle = .22; const p = surfaceHit(r), F = A.FOODS[G.food]; if (p && !F.liveFish && !F.cloud) { G.sim.feed(G.food, p.x, p.z, .22 * G.amount); G.touch(); } } }
    const place = G.tool === 'prop' && G.prop, sel = G.tool === 'prop' && !G.prop && G.selProp; if (place || sel) { const g = sel ? G.selProp : w.pickGround(r); if (g) { ring.visible = true; ring.position.set(g.x, w.ter.top(g.x, g.z) * (sel ? 0 : 1) + (sel ? w.ter.ground(g.x, g.z) : 0) + .06, g.z); ring.scale.setScalar(sel ? sel.s * .62 : w.ter.H * .1); } } else if (G.tool === 'feed') { const p = surfaceHit(r); if (p) { ring.visible = true; ring.position.set(p.x, w.ter.level - .05, p.z); ring.scale.setScalar(1.1); } }
    if (pq.mouse && (G.tool === 'look' || G.tool === 'net') && !P.size) { if (n % 4 === 0) G.hover = G.sim.pick(r); } else G.hover = null;
  };
  G.screenOf = a => { const v = new THREE.Vector3(a.px, a.py + a.sp.len * a.g * .28 + .15, a.pz).project(G.eng.cam), b = canvas.getBoundingClientRect(); return [b.left + (v.x + 1) / 2 * b.width, b.top + (1 - v.y) / 2 * b.height, v.z < 1]; };
  addEventListener('resize', () => { if (G.eng) { clearTimeout(G.rz); G.rz = setTimeout(() => { G.eng.resize(...G.view()); if (G.world.ter) G.world.updateCam(0); }, 60); } });

  /* ───────── boot ───────── */
  const say = (t, p) => { $('boot-t').textContent = t; $('boot-b').style.width = p + '%'; }, rest = () => new Promise(r => setTimeout(r, 16));
  G.boot = async hot => {
    try {
      if (!window.THREE) throw new Error('lib'); say('正在注水', 40); await rest(); G.eng = new A.Engine(canvas); G.stage = new A.Stage(G.eng); G.world = new A.World(G.eng); G.setQuality('auto'); say('正在布置石头与珊瑚', 58); await rest(); G.store = await new A.Store().open(); G.store.onChange = () => A.ui.saved(); G.store.onNewer = (id, m) => A.ui.newer(id, m); A.snd = new A.Sound(); let eco = null, starter = false, speed = 1;
      if (hot && hot.eco && A.validEco(hot.eco)) { eco = hot.eco; starter = !!hot.starter; speed = hot.speed; } if (!eco) for (const m of G.store.list()) { const e = await G.store.get(m.id).catch(() => null); if (A.validEco(e)) { eco = e; break; } } if (!eco) { eco = A.newEco(A.presetCfg(A.PRESETS[0])); starter = true; }
      say('正在放入生物', 76); await rest(); A.ui.init(); G.open(eco, { starter, speed, save: false }); G.sim.syncPools(); say('打开灯光', 92); await rest(); G.world.light(G.sim.hour, eco.set, G.df); G.world.update(.02, 0); G.eng.render(0); last = performance.now(); requestAnimationFrame(frame); await rest(); document.body.classList.add('ready'); setTimeout(() => $('boot').remove(), 900); G.ready = 1; G.store.connect(); A.ui.start();
    } catch (e) { console.error(e); $('boot-t').textContent = window.THREE ? '这个浏览器没能启动 WebGL2 三维画面。请换用较新的 Chrome、Edge、Safari 或 Firefox，并打开硬件加速。' : '三维图形库没有加载成功。请检查网络后刷新页面。'; $('boot').classList.add('bad'); }
  };
  setInterval(() => { if (G.dirty || G.speed > 0) G.save(); }, 15000); document.addEventListener('visibilitychange', () => { if (document.hidden && G.sim && !G.starter) G.store.put(G.sim.save(), null, true); }); addEventListener('pagehide', () => { if (G.sim && !G.starter) G.store.put(G.sim.save(), null, true); });
})(window.AQ);
