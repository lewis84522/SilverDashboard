/* focus.js — the close-in view: click an animal, the camera dives to it, and it opens on the specimen table
   with everything worth knowing beside it. Also builds the 建议 / 忌讳 strips used on the species cards. */
'use strict';
(function (A) {
  const { clamp } = A, G = A.G, $ = id => document.getElementById(id), { h, clear, icon, seg, modal, cmT, HAB, HUNT, size, moodOf } = A.ui.kit;
  const face = (id, alt = '') => h('img', { src: `img/sp/${id}.webp`, alt, loading: 'lazy', decoding: 'async', width: 420, height: 264 });
  const F = A.focus = { on: false, mode: 'stage', sp: null, a: null };
  const wide = () => innerWidth >= 761 && innerWidth > innerHeight * .9;

  /* ───────── 建议 / 忌讳 ───────── */
  const who = x => A.short(x.sp);
  /* compact strip under a species card; have(id) says whether that partner is already chosen */
  A.bondStrip = (sp, have = () => false) => {
    const r = A.relations(sp), first = L => [...L.filter(x => have(x.sp.id)), ...L.filter(x => !have(x.sp.id))];
    const chip = (x, k) => h('span.bc.k' + k + (have(x.sp.id) ? '.has' : ''), { title: `${who(x)}：${x.t}` }, face(x.sp.id), who(x));
    const good = first(r.good).slice(0, 3), prey = first(r.prey), hunt = first(r.hunt), mix = first(r.mix);
    const row = (t, L, k) => L.length ? h('div.br', {}, h('small', {}, t), h('div', {}, L.map(x => chip(x, k)))) : null;
    const nb = r.dont[0];
    return h('div.bond', {},
      h('div.bg', {}, h('b', {}, '建议'), row('合得来', good, 'g') || h('p', {}, r.tips[r.tips.length - 1] || '单独养最稳妥'), good.length && r.tips[0] && r.tips[0] !== '它在缸里没有天敌' ? h('p', {}, r.tips[0]) : null),
      h('div.bb', {}, h('b', {}, '忌讳'), row('会吃掉它', prey.slice(0, 3), 'p'), row('会被它吃掉', hunt.slice(0, 3), 'h'), row('合不来', mix.slice(0, prey.length && hunt.length ? 1 : 2), 'm'), nb ? h('p', {}, nb) : !prey.length && !hunt.length && !mix.length ? h('p', {}, '没有明显的对头') : null));
  };
  const relList = (title, L, k, note) => L.length ? [h('h4', {}, title), h('ul.rel.k' + k, {}, L.map(x => h('li', {}, h('button', { 'aria-label': `看${x.sp.n}`, onclick: () => F.open(x.sp, null, null, true) }, face(x.sp.id), h('span', {}, h('b', {}, who(x), G.sim && G.sim.cnt[x.sp.id] ? h('i', {}, '缸里有') : null), h('small', {}, x.t))))))] : note ? h('p.fact', {}, note) : null;

  const lifeRows = sp => { const L = A.lifeWords(sp); return L && L.length ? [h('h3', {}, '生老病死'), h('dl.kv', {}, L.flatMap(([x, y]) => [h('dt', {}, x), h('dd', {}, y)])), h('p.fact', {}, '这些是现实里的数字。缸里一天约等于现实十天，幼体只画出能活下来的几只。')] : null; };

  /* ───────── the sheet ───────── */
  const body = () => {
    const sp = F.sp, a = F.a, b = A.BIO[sp.id], r = A.relations(sp), diet = sp.diet.map(d => A.DIET_N[d]).filter(Boolean).join('、');
    const kv = [['水体', A.WATERS[sp.w]], ['水温', `${sp.t[0]}–${sp.t[1]} °C`], sp.ph && ['酸碱度', `pH ${sp.ph[0]}–${sp.ph[1]}`], ['成体', cmT(sp.cm)], ['寿命', `约 ${sp.yrs} 年`], ...(sp.coral ? A.coralFacts(sp) : [['水层', HAB[sp.hab]]]), sp.vol && ['建议水体', `${sp.vol} 升以上`]].filter(Boolean);
    const more = F.extra;
    return [
      h('div.fx-h', {}, h('h1', {}, a && a.name || sp.n), h('em', {}, (a && a.name ? sp.n + ' · ' : '') + (sp.l || '')), h('div.tags', {}, sp.coral ? h('span', {}, A.CGRP[sp.grp][0]) : h('span.t' + sp.tier, {}, A.TIERS[sp.tier]), h('span', {}, A.CLS_N[sp.cls]), sp.open === 'night' && h('span', {}, '夜里开放'), sp.tox && h('span.t2', {}, '剧毒'), sp.coral && sp.agr > 2 && h('span.t1', {}, '会蜇邻居'), sp.night && h('span', {}, '夜行'), sp.school >= .7 && h('span', {}, '群游'), sp.toxic && h('span.t2', {}, '有毒'), sp.deep && h('span', {}, '深海'), (sp.rare === 2 || !!(sp.coral && sp.rare)) && h('span.rr', {}, '珍奇'))),
      a && h('div.live', {}, h('p.mood', { id: 'cd-m' }), h('div.bars', { id: 'cd-b' }), h('div.acts', {}, h('button', { onclick: () => A.ui.nameIt(a) }, '取名'), sp.hab === 'sess' && h('button', { id: 'fx-mv', onclick: () => { F.close(); A.ui.place([a]); } }, '换个地方'), !sp.coral && h('button', { id: 'fx-ward', hidden: true, onclick: () => A.ui.ward(a) }, '隔离养伤'), h('button.danger', { onclick: () => { G.sim.net(a); G.touch(); F.close(); A.ui.refresh(); } }, `捞出这${A.unit(sp)}`))),
      more && h('div.acts', { style: 'margin-bottom:14px' }, h('button.pri', { onclick: () => { const f = more; F.close(); f(); } }, F.extraN || '选它')),
      h('p.intro', {}, b[1]),
      h('p.where', {}, b[0]),
      h('h3', {}, '特点'), h('ul.feat', {}, b[2].map(x => h('li', {}, x))),
      h('div.did', {}, h('b', {}, '你可能不知道'), h('p', {}, sp.fact)),
      h('h3', {}, '习性'), h('dl.hab', {}, h('dt', {}, '日常'), h('dd', {}, b[3]), h('dt', {}, '吃什么'), h('dd', {}, diet + (sp.hunt ? `。捕食方式：${HUNT[sp.hunt]}` : '')), h('dt', {}, '繁殖'), h('dd', {}, b[4])),
      lifeRows(sp),
      h('h3', {}, '饲养条件'), h('dl.kv', {}, kv.flatMap(([x, y]) => [h('dt', {}, x), h('dd', {}, y)])),
      h('h3.ok', {}, '建议'), r.tips.map(t => h('p.tip', {}, t)), relList('适合一起养', r.good, 'g'),
      h('h3.no', {}, '忌讳'), r.dont.map(t => h('p.tip', {}, t)), relList(`会吃掉它的${r.nPrey > r.prey.length ? `（共 ${r.nPrey} 种）` : ''}`, r.prey, 'p'), relList(`会被它吃掉的${r.nHunt > r.hunt.length ? `（共 ${r.nHunt} 种）` : ''}`, r.hunt, 'h'), relList('合不来的', r.mix, 'm'), !r.prey.length && !r.hunt.length && !r.mix.length && h('p.fact', {}, '没有明显的对头。'),
    ].flat(3).filter(Boolean);
  };
  const VIEWS = [['侧面', 0, .04], ['正脸', 1.45, .06], ['俯视', .25, 1.4], ['背后', Math.PI + .5, .15]];
  const shell = () => {
    const el = $('focus'), sp = F.sp, act = A.actName(sp), live = !!F.a;
    clear(el,
      h('div.fx-top', {}, F.trail.length ? h('button.back', { id: 'fx-b', onclick: F.step }, icon('back'), h('span', {}, `返回${A.short(F.trail[F.trail.length - 1].sp)}`)) : null, h('button.back' + (F.trail.length ? '.out' : ''), { id: 'fx-x', onclick: () => F.close() }, F.trail.length ? null : icon('back'), h('span', {}, F.back ? '返回选择' : '回到水族箱')), live && seg('fx-mode', [['stage', '标本台'], ['tank', '缸内跟拍']], F.mode, m => F.setMode(m), '观看方式')),
      h('div.fx-ctl', { id: 'fx-ctl' }, VIEWS.map(([n, y, p]) => h('button', { onclick: () => { if (F.mode === 'stage') G.stage.look(y, p); else { G.world.look(F.a.yaw + y, p); } } }, n)), act && h('button.act', { id: 'fx-act', onclick: () => { if (F.mode === 'stage') G.stage.play(); else if (F.a && !F.a.gone) { F.a.act = 1.1; F.a.actT = .5; F.a.extT = 3; } } }, act)),
      h('aside.fx-p', { id: 'fx-p', tabindex: -1, 'aria-label': sp.n + '资料' }, body()));
    A.ui.cardLive();
  };
  const layout = () => { /* where the subject may sit */
    const p = $('fx-p'); if (!p || !F.on) return; const W = innerWidth, H = innerHeight, r = p.getBoundingClientRect(); const x = wide() ? (W - r.left) / 2 / W : 0, y = wide() ? .02 : (H - r.top) / 2 / H + .012; G.stage.pad = wide() ? .1 : 104 / H; F.sx = x; F.sy = y; G.stage.shx = x; G.stage.shy = y; const c = G.world.cam; c.shx = F.mode === 'tank' ? x : 0; c.shy = F.mode === 'tank' ? y : 0;
  };
  F.layout = layout;
  let diveT = 0;
  /* hop from animal to animal and find the way back */
  F.trail = []; F.step = () => { const p = F.trail.pop(); if (!p) return F.close(); if (p.a && p.a.gone) p.a = null; F.hop = 1; F.open(p.sp, p.a, null, true); F.extra = p.extra || null; if (F.extra) F.refresh(); };
  F.open = (sp, a, at, hop) => {
    clearTimeout(diveT); const was = F.on; if (!hop) F.trail = []; else if (F.hop) F.hop = 0; else if (was) F.trail.push({ sp: F.sp, a: F.a, extra: F.extra }); if (!was) { F.back = G.cover === 2; F.ret = document.activeElement; F.cam = null; } F.extra = null; F.sp = sp; F.a = a || null; G.sel = F.a; F.on = true; F.mode = 'stage'; G.hover = null; $('hello').hidden = true;
    const stage = () => { shell(); $('focus').hidden = false; document.body.classList.add('focus'); layout(); G.stage.open(sp, a); G.boost(true); $('fx-p').scrollTop = 0; $('fx-x').focus({ preventScroll: true }); };
    if (a && !was && !matchMedia('(prefers-reduced-motion: reduce)').matches && !G.eng.soft) { G.follow(a); G.world.cam.gzoom = 1.5; document.body.classList.add('dive'); diveT = setTimeout(() => { document.body.classList.remove('dive'); if (F.on && F.sp === sp) stage(); }, 720); } else stage();
  };
  F.refresh = () => { if (F.on && $('fx-p')) clear($('fx-p'), body()); A.ui.cardLive(); };
  F.setMode = m => { if (m === F.mode) return; F.mode = m; document.body.classList.toggle('follow', m === 'tank'); if (m === 'tank') { G.stage.close(); G.boost(false); G.follow(F.a); } else { G.world.cam.follow = null; G.world.resetCam(true); G.stage.open(F.sp, F.a); G.boost(true); } layout(); };
  F.close = () => { if (!F.on) return; clearTimeout(diveT); document.body.classList.remove('dive', 'focus', 'follow'); const tank = F.mode === 'tank', a = F.a; F.on = false; G.stage.close(); G.boost(false); $('focus').hidden = true; $('focus').replaceChildren(); const c = G.world.cam; c.shx = c.shy = 0; if (!tank && a && !a.gone && !G.cover) { G.follow(a); G.world.updateCam(5); } G.home(); F.a = F.sp = null; if (F.ret && F.ret.isConnected && F.ret !== document.body) F.ret.focus({ preventScroll: true }); };
  F.frame = () => { if (F.on && F.a && F.a.gone && F.mode === 'tank') { A.ui.toast(`${F.sp.n}已经不在了`); F.close(); } };
  addEventListener('resize', () => setTimeout(layout, 80));
})(window.AQ);
