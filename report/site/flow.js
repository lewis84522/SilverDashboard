/* 流动性地图: a tank (the Fed's liabilities), the pipes that leave it, and the words around them. Everything shown comes from flow.json. */
{
const L = ['oth', 'cash', 'tga', 'res', 'rrp'];                                       // tank layers, bottom to top
const am = (v, u = 1) => { v = Math.abs(v); return v >= 1000 ? (v / 1000).toFixed(2) + (u ? ' 万亿' : '') : u ? Math.round(v * 10).toLocaleString('en-US') + ' 亿' : (v / 1000).toFixed(2); };
const S = 'http://www.w3.org/2000/svg', el = (t, a = {}, p) => { const e = document.createElementNS(S, t); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e; };
const sum = v => L.reduce((a, k) => a + v[k], 0), still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/* ---------- geometry: one layout for wide maps, one for phones ---------- */
function geo(W) {
  const wide = W >= 620, slim = W < 720, top = 92, h = 500; let N, P, T, G = {};
  if (wide) {
    const tw = Math.min(176, W * .19), x2 = tw + (slim ? 62 : 74), w2 = Math.min(164, W * (slim ? .182 : .175)), r2 = x2 + w2, rw = Math.min(290, W * .295), rx = W - rw - 2, cx = rx + rw * (slim ? .28 : .42);
    T = [2, top, tw, h]; N = { fed: [2, 2, tw, 52], mmf: [x2, 112, w2, 68], bank: [x2, 256, w2, 68], tsy: [x2, 378, w2, 68], hh: [x2, 526, w2 + 74, 64], repo: [rx, 112, rw, 106], lev: [rx, 306, rw, 64], mkt: [rx, 458, rw, 64] };
    const a = r2 + 22, b = r2 + (slim ? 44 : 52), c = rx - (slim ? 42 : 62);
    P = { tax: [[x2 + w2 * .55, 526], [x2 + w2 * .55, 446]], dep: [[x2, 546], [tw + 28, 546], [tw + 28, 306], [x2, 306]], fund: [[b, 526], [b, 126], [r2, 126]], bills: [[r2, 166], [a, 166], [a, 396], [r2, 396]],
      lend: [[r2, 146], [rx, 146]], gap: [[r2, 290], [c, 290], [c, 176], [rx, 176]], srf: [[tw + 2, 28], [cx, 28], [cx, 112]], lever: [[cx, 218], [cx, 306]], trade: [[cx, 370], [cx, 458]],
      coll: [[rx, 474], [rx - 24, 474], [rx - 24, 200], [rx, 200]], supply: [[r2, 428], [c - 10, 428], [c - 10, 500], [rx, 500]] };
    G = { fed: [34, 78], bank: [(tw + x2) / 2 + 1, 272, 'middle'], tga: [(tw + x2) / 2 + 12, 392, 'middle'], rrp: [(tw + x2) / 2 + 1, 126, 'middle'], tax: [x2 + w2 * .55 + 18, 491], dep: [tw + 38, 516], fund: [b + 10, 508], bills: [a - 8, 356, 'end'], lend: [(b + rx) / 2, 128, 'middle'],
      gap: [b + (slim ? 6 : 8), 280], srf: [x2, 19], lever: [cx + 20, 267], trade: [cx + 20, 419], coll: [rx - 14, 404], supply: [c - 3, 490] };
    G.mid = tw + (slim ? 32 : 38); return { W, H: 600, wide, slim, T, N, P, G, k: h / 9000, pw: 8, f: { bills: .62, fund: .4, gap: .62, srf: .6, coll: .4, dep: .7 } };
  }
  const tw = Math.max(96, Math.min(180, W * .29)), x2 = tw + Math.max(46, W * .13), r2 = W - 54, w2 = r2 - x2, l = i => W - 42 + i * 12, half = (W - 44) / 2, hw = Math.max(half, x2 + 34), rx = W - half, cx = rx + half * .3, q = (hw + rx + 1) / 2;
  T = [1, top, tw, h]; N = { fed: [1, 2, tw + 34, 52], mmf: [x2, 112, w2, 68], bank: [x2, 256, w2, 68], tsy: [x2, 378, w2, 68], hh: [1, 640, hw, 64], repo: [rx, 640, half - 1, 112], lev: [rx, 818, half - 1, 64], mkt: [1, 818, half, 64] };
  const a = tw + (x2 - tw) * .3, b = tw + (x2 - tw) * .68, hx = x2 + 14;
  P = { tax: [[hx, 640], [hx, 446]], dep: [[b, 640], [b, 306], [x2, 306]], fund: [[a, 640], [a, 126], [x2, 126]], bills: [[r2, 166], [l(0), 166], [l(0), 412], [r2, 412]], gap: [[r2, 290], [l(1), 290], [l(1), 640]], lend: [[r2, 146], [l(2), 146], [l(2), 640]],
    srf: [[tw + 35, 28], [l(3), 28], [l(3), 640]], lever: [[cx, 752], [cx, 818]], trade: [[rx, 860], [half + 1, 860]], coll: [[half - 20, 818], [half - 20, 778], [rx + 16, 778], [rx + 16, 752]], supply: [[q, 446], [q, 736], [40, 736], [40, 818]] };
  G = { fed: [26, 78] }; G.mid = a;
  return { W, H: 884, wide, slim: true, T, N, P, G, k: h / 9000, pw: 6, f: { bills: .5, lend: .6, gap: .55, srf: .3, fund: .12, dep: .22, tax: .3, coll: .5, trade: .5 } };
}
// boxes of the layers for a state, and the pipes that touch the tank
function layers(v, g) { let y = g.T[1] + g.T[3]; const o = {}; for (const k of L) { const h = v[k] * g.k; o[k] = [y - h, h]; y -= h; } o.top = y; return o; }
function live(id, g, b) {
  const [x, , w] = g.T, R = x + w, at = (k, n) => { const c = b[k][1] > 14 ? b[k][0] + b[k][1] / 2 : b[k][0] + 2, y = g.N[n][1] + 34; const inside = y > b[k][0] + 6 && y < b[k][0] + b[k][1] - 6, s = inside ? y : c, m = g.G.mid; return Math.abs(s - y) < 5 ? [[R, y], [g.N[n][0], y]] : [[R, s], [m, s], [m, y], [g.N[n][0], y]]; };
  if (id === 'fed') return [[x + 16, 54], [x + 16, Math.max(b.top, 104)]];
  if (id === 'bank') return at('res', 'bank'); if (id === 'tga') return at('tga', 'tsy'); if (id === 'rrp') return at('rrp', 'mmf');
  if (id === 'swap') return g.wide ? [[R - 18, b.res[0] + b.res[1] * .62], [R - 18, b.tga[0] + b.tga[1] * .45]] : [[R - 13, b.res[0] + b.res[1] * .76], [R - 13, b.tga[0] + b.tga[1] * .28]];
  return g.P[id];
}
const TWO = new Set(['fed', 'bank', 'tga', 'rrp', 'tax', 'dep', 'fund']);
function path(p, r = 12) { let d = `M${p[0]}`; for (let i = 1; i < p.length - 1; i++) { const [a, b, c] = [p[i - 1], p[i], p[i + 1]], s = (u, t) => { const l = Math.hypot(u[0] - b[0], u[1] - b[1]) || 1, q = Math.min(r, l / 2) / l; return [b[0] + (u[0] - b[0]) * q, b[1] + (u[1] - b[1]) * q]; }; d += `L${s(a)}Q${b} ${s(c)}`; } return d + `L${p.at(-1)}`; }
const tip = (p, n) => { const e = p.at(-1), s = p.at(-2), a = Math.atan2(e[1] - s[1], e[0] - s[0]), q = (d, t) => [e[0] + d * Math.cos(a) - t * Math.sin(a), e[1] + d * Math.sin(a) + t * Math.cos(a)].map(z => z.toFixed(1)).join(); return `${q(1, 0)} ${q(-n * 1.3, n * .85)} ${q(-n * 1.3, -n * .85)}`; };
const trim = (p, n) => { const q = p.map(z => [...z]), e = q.at(-1), s = q.at(-2), l = Math.hypot(e[0] - s[0], e[1] - s[1]) || 1; e[0] -= (e[0] - s[0]) / l * n; e[1] -= (e[1] - s[1]) / l * n; return q; };
const along = (p, f) => { const l = p.slice(1).map((b, i) => Math.hypot(b[0] - p[i][0], b[1] - p[i][1])); let t = l.reduce((a, b) => a + b, 0) * f, i = 0; while (i < l.length - 1 && t > l[i]) t -= l[i++]; const q = l[i] ? t / l[i] : 0; return [p[i][0] + (p[i + 1][0] - p[i][0]) * q, p[i][1] + (p[i + 1][1] - p[i][1]) * q]; };

function html(F, { esc, hd }) {
  const max = Math.max(...F.kinds.items.map(x => x.v)), n2 = v => v.toFixed(2);
  const tank = it => { const t = sum(it.v), H = v => (v / F.cap * 92).toFixed(2) + '%'; return `<li><div class="tk" role="img" aria-label="${esc(it.date)}：总资产 ${am(t)}，准备金 ${am(it.v.res)}，逆回购 ${am(it.v.rrp)}，财政部账户 ${am(it.v.tga)}"><b style="bottom:${H(t)}">${n2(t / 1000)}</b><div style="height:${H(t)}">${[...L].reverse().filter(k => it.v[k] > 60).map(k => `<i class="${k}" style="flex:${it.v[k]} 0 0">${it.v[k] > 700 && k !== 'cash' ? n2(it.v[k] / 1000) : ''}</i>`).join('')}</div></div><p><b>${it.date.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$1 年<br>$2 月 $3 日')}</b>${esc(it.a)}<small>${esc(it.b)}</small></p></li>`; };
  const ring = r => { const c = [172, 106], R = 74, n = r.items.length, pt = (i, q = R) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [c[0] + q * 1.12 * Math.cos(a), c[1] + q * Math.sin(a)]; }; let g = '';
    for (let i = 0; i < n; i++) { const A = -Math.PI / 2 + i * 2 * Math.PI / n, B = A + 2 * Math.PI / n, e = t => [c[0] + R * 1.12 * Math.cos(t), c[1] + R * Math.sin(t)], p = [e(A + .24), e(B - .3), e(B - .22)]; g += `<path d="M${p[0]}A${R * 1.12} ${R} 0 0 1 ${p[1]}" class="ra"/><polygon points="${tip([p[1], p[2]], 8)}" class="rt"/>`; }
    r.items.forEach((t, i) => { const [x, y] = pt(i), side = i === 0 ? 'middle' : i < n / 2 ? 'start' : 'end', cut = t.split('，'); const dy = i === 0 ? -16 : i === 2 || i === 3 ? 25 : 5, dx = [0, 14, -8, 8, -14][i], an = side; g += `<circle cx="${x}" cy="${y}" r="7" class="rd"/>` + (cut.length > 1 ? cut : [t]).map((s, j) => `<text x="${x + dx}" y="${y + dy + j * 18}" text-anchor="${an}">${esc(s)}</text>`).join(''); });
    return `<figure class="rg ${r.tone}"><svg viewBox="0 0 344 212" role="img" aria-label="${esc(r.name)}：${esc(r.items.join('，然后'))}，回到开头">${g}<text x="${c[0]}" y="${c[1] + 9}" text-anchor="middle" class="rn">${esc(r.name)}</text></svg></figure>`; };
  const table = (c, r, k) => `<div class="mt"><table class="${k}"><thead><tr>${c.map(x => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${r.map(x => `<tr>${x.map((y, i) => `<${i ? 'td' : 'th'} data-l="${esc(c[i])}">${esc(y)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<header class="b deep mh"><div class="w"><h1>${hd(F.head.title)}</h1><p>${esc(F.head.body)}</p>
  <div class="ma scroll" role="group" aria-label="选一个动作">${F.actions.map((a, i) => `<button type="button" data-a="${a.id}" aria-pressed="${!i}">${esc(a.name)}</button>`).join('')}</div>
  <div class="mm"><figure><svg id="m-svg" aria-label="水箱和水管示意图"></svg></figure><div id="m-say" aria-live="polite"></div></div></div></header>
  <section class="b" id="m-kinds"><div class="w"><h2>${hd(F.kinds.title)}</h2><p class="ml">${esc(F.kinds.body)}</p><ol class="mk4">${F.kinds.items.map((x, i) => `<li><span><i class="k${i}" style="width:${x.v / max * 100}%"><b>${n2(x.v)}</b></i></span><div><h3>${esc(x.name)}</h3><p>${esc(x.t)}</p></div></li>`).join('')}</ol><p class="sm mut">${esc(F.kinds.note)}</p></div></section>
  <section class="b l0" id="m-level"><div class="w"><h2>${hd(F.level.title)}</h2><div class="mg"><div>${F.level.body.map(p => `<p>${esc(p)}</p>`).join('')}</div><figure><figcaption>${esc(F.level.cap)} <small>${esc(F.level.sub)}</small></figcaption><div class="lg"><span><i class="a rrp"></i>逆回购</span><span><i class="a res"></i>准备金</span><span><i class="a tga"></i>财政部账户</span><span><i class="a cash"></i>现金和其他</span></div><ol class="tks">${F.level.items.map(tank).join('')}</ol></figure></div></div></section>
  <section class="b" id="m-rate"><div class="w"><h2>${hd(F.rate.title)}</h2><div class="mg r"><figure><figcaption>${esc(F.rate.cap)} <small>${esc(F.rate.sub)}</small></figcaption><svg id="m-cor" role="img" aria-label="${esc(F.rate.cap)}"></svg></figure><div><dl class="mr">${[...F.rate.items].reverse().map(x => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl><p>${esc(F.rate.why)}</p></div></div></div></section>
  <section class="b l1" id="m-loop"><div class="w"><h2>${hd(F.loop.title)}</h2><p class="ml">${esc(F.loop.body)}</p><div class="rgs">${F.loop.rings.map(ring).join('')}</div><h3 class="mh3">${esc(F.loop.table_title)}</h3>${table(F.loop.cols, F.loop.rows, 'ep')}</div></section>
  <section class="b" id="m-read"><div class="w"><h2>${hd(F.read.title)}</h2><p class="ml">${esc(F.read.body)}</p>${table(F.read.cols, F.read.rows, 'rq')}</div></section>
  <section class="b l0" id="m-wrong"><div class="w"><h2>${hd(F.wrong.title)}</h2><dl class="mw">${F.wrong.items.map(x => `<div><dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl></div></section>
  <section class="b" id="m-src"><div class="w"><h2>${esc(F.sources.title)}</h2><p class="ml">${esc(F.sources.body)}</p><ul class="ms">${F.sources.items.map(x => `<li><a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a></li>`).join('')}</ul></div></section>`;
}

function run(root, F, { esc, hd, sg, pl, showTip, hideTip }) {
  const svg = root.querySelector('#m-svg'), say = root.querySelector('#m-say'), A = id => F.actions.find(a => a.id === id); let act = A('all'), pick = null, vec = { ...F.now }, g, R = {}, raf = 0;
  const from = a => a.start?.v || F.now, goal = a => { const v = { ...from(a) }; for (const k in a.delta) v[k] = Math.max(0, v[k] + a.delta[k]); return v; };

  function build() {
    g = geo(svg.clientWidth || 340); svg.setAttribute('viewBox', `0 0 ${g.W} ${g.H}`); svg.style.height = g.H + 'px'; svg.replaceChildren(); R = { p: {}, l: {}, n: {}, y: {} };
    const [x, y, w, h] = g.T;
    el('path', { d: `M${x},${y}V${y + h}H${x + w}V${y}`, class: 'tkw' }, svg); R.pipes = el('g', {}, svg); R.tank = el('g', {}, svg); R.on = el('g', {}, svg); R.nodes = el('g', {}, svg); R.badge = el('g', { class: 'bg' }, svg);
    for (const id of [...Object.keys(F.pipes)]) { const e = el('g', { class: 'pp1', 'data-p': id }, R.pipes); R.p[id] = { e, c: el('path', { class: 'pc', 'stroke-width': g.pw + 6 }, e), d: el('path', { class: 'pb' + (id === 'coll' ? ' ds' : ''), 'stroke-width': g.pw }, e), w: el('path', { class: 'pi' + (id === 'coll' ? ' ds' : ''), 'stroke-width': g.pw * .4 }, e), a: el('polygon', { class: 'pa' }, e), b: el('polygon', { class: 'pa' }, e) }; if (g.G[id]) { const [X, Y, an = 'start'] = g.G[id], t = el('text', { x: X, y: Y, 'text-anchor': an, class: 'pt1' }, id === 'fed' ? svg : e); t.textContent = F.pipes[id][0]; R.l[id] = t; } }
    for (const k of L) { const e = el('g', { class: 'ly', tabindex: 0, role: 'button', 'data-n': k, 'aria-label': `${F.nodes[k].name}，${F.nodes[k].sub}` }, R.tank); R.y[k] = { e, r: el('rect', { x: x + 1, width: w - 2, class: k }, e), t: el('text', { x: x + 10, class: 'ln' }, e), s: el('text', { x: x + 10, class: 'ls' }, e) }; R.y[k].t.textContent = F.nodes[k].name; }
    R.old = el('path', { class: 'old' }, R.tank); R.top = el('path', { class: 'srf' }, R.tank); R.lvl = el('text', { x: x + (g.wide ? 34 : 26), class: 'lv' }, R.tank); R.lv2 = el('text', { x: x + (g.wide ? 34 : 26), class: 'lv' }, R.tank);
    for (const id in g.N) { const [X, Y, W, H] = g.N[id], n = F.nodes[id], e = el('g', { class: 'nd', tabindex: 0, role: 'button', 'data-n': id, 'aria-label': `${n.name}，${n.sub}` }, R.nodes); el('rect', { x: X, y: Y, width: W, height: H, rx: 8 }, e); const px = X + (g.slim ? 10 : 14);
      const long = n.name.length > 6 && !g.wide, t = el('text', { x: px, y: Y + (id === 'fed' ? 22 : 28), class: 'nn' }, e); t.textContent = long ? '国债等资产' : n.name; const s = el('text', { x: px, y: Y + (id === 'fed' ? 41 : 50), class: 'ns' }, e); s.textContent = n.sub; R.n[id] = { e, s, w: W }; }
    const [rx, ry, rw] = g.N.repo, q = !g.wide ? 20 : g.slim ? 26 : 34, cx = rx + rw - q - (g.slim ? 10 : 18), cy = ry + (g.wide ? 60 : 99), arc = (a, b) => { const f = t => [cx - q * Math.cos(t * Math.PI), cy - q * Math.sin(t * Math.PI)]; return `M${f(a)}A${q} ${q} 0 0 1 ${f(b)}`; };
    const e = R.n.repo.e; el('path', { d: arc(0, .38), class: 'gz up' }, e); el('path', { d: arc(.42, .62), class: 'gz' }, e); el('path', { d: arc(.66, 1), class: 'gz down' }, e); R.needle = el('path', { d: `M${cx},${cy}L${cx - q + 7},${cy}`, class: 'gn' }, e); R.needle.style.transformOrigin = `${cx}px ${cy}px`; el('circle', { cx, cy, r: 4, class: 'gd' }, e);
    R.sp = el('text', { x: rx + (g.slim ? 10 : 14), y: ry + (g.wide ? 88 : 72), class: 'ns gt' }, e); paint(vec); mark();
  }
  function paint(v) {
    const b = layers(v, g), [x, y, w] = g.T; vec = v; const f = from(act), moving = act.id !== 'all';
    for (const k of L) { const [Y, h] = b[k], o = R.y[k], d = moving && Math.abs((goal(act)[k] || 0) - f[k]) > 20; o.r.setAttribute('y', Y + .75); o.r.setAttribute('height', Math.max(h - 1.5, k === 'rrp' && v[k] < 60 ? 0 : .8)); o.e.style.display = h < 1.5 ? 'none' : '';
      const one = h < 40, was = layers(f, g)[k][0], m = moving && was > Y + 4 && was < Y + h - 40 ? (was + Y + h) / 2 : Y + h / 2; o.t.textContent = one && k === 'tga' ? '财政部' : F.nodes[k].name; o.t.style.display = h < 16 ? 'none' : ''; o.t.setAttribute('y', one ? Y + h / 2 + 5 : m - 4); o.s.setAttribute('y', one ? Y + h / 2 + 5 : m + 16); o.s.style.display = h < 16 || one && g.slim ? 'none' : ''; o.s.setAttribute('x', one ? x + w - 10 : x + 10); o.s.setAttribute('text-anchor', one ? 'end' : 'start');
      const e = goal(act)[k]; o.s.textContent = !d ? am(moving ? e : v[k]) : one ? am(e) : `${(f[k] / 1000).toFixed(2)} → ${(e / 1000).toFixed(2)}${g.slim ? '' : ' 万亿'}`; }
    const wave = (Y, a) => { let d = `M${x + 1},${Y}`; const n = 6, s = (w - 2) / n; for (let i = 0; i < n; i++) d += `q${s / 2},${i % 2 ? a : -a} ${s},0`; return d; };
    R.top.setAttribute('d', wave(b.top, 3)); const gap = b.top - y; R.lvl.setAttribute('y', b.top - (gap > 70 ? 28 : 26)); R.lv2.setAttribute('y', b.top - 9); R.lvl.textContent = g.slim ? '水位' : '水位，联储总资产'; R.lv2.textContent = am(sum(v)); R.lvl.style.display = gap > 40 ? '' : 'none'; if (gap < 40) R.lv2.setAttribute('y', y - 6 + 30);
    for (const id in R.p) lay(R.p[id], live(id, g, b), id); R.b = b;
  }
  function lay(o, p, id) { const n = g.pw, two = TWO.has(id), q = trim(p, n * 1.1), z = two ? trim(q.slice().reverse(), n * 1.1).reverse() : q; for (const e of [o.c, o.d, o.w]) e.setAttribute('d', path(z)); o.a.setAttribute('points', tip(p, n)); two ? o.b.setAttribute('points', tip(p.slice().reverse(), n)) : o.b.removeAttribute('points'); }
  // active pipes, step numbers, what each party gains or loses
  function mark() {
    const on = act.steps.map(s => s.p), all = act.id === 'all'; svg.classList.toggle('quiet', !all); R.on.replaceChildren(); R.badge.replaceChildren(); const b = layers(goal(act), g);
    for (const id in R.p) R.p[id].e.classList.toggle('on', on.includes(id));
    for (const id in R.l) if (id !== 'fed') R.l[id].textContent = act.steps.find(s => s.p === id && s.l)?.l || F.pipes[id][0];
    act.steps.forEach((s, i) => { let p = live(s.p, g, b); if (s.dir < 0) p = p.slice().reverse(); const e = el('g', { class: 'ac ' + s.tone + (s.p === 'swap' ? ' sw' : '') }, s.p === 'swap' ? R.badge : R.on), n = s.p === 'swap' ? 7 : g.pw; el('path', { d: path(trim(p, n * 1.2)), 'stroke-width': n, class: 'aw' }, e); el('path', { d: path(trim(p, n * 1.2)), 'stroke-width': n * .45, class: 'af' }, e); el('polygon', { points: tip(p, n * 1.25) }, e);
      const f = s.p === 'swap' ? .5 : g.f[s.p] ?? .5, c = along(s.dir < 0 ? p.slice().reverse() : p, f), k = el('g', { class: 'no ' + s.tone, transform: `translate(${c[0].toFixed(1)},${c[1].toFixed(1)})` }, R.badge); el('circle', { r: 11 }, k); el('text', { y: 5, 'text-anchor': 'middle' }, k).textContent = i + 1; });
    R.l.fed.textContent = act.start ? pl(act.start.date.slice(0, g.slim ? 7 : 10)) : F.pipes.fed[0]; R.l.fed.classList.toggle('on', !!act.start);
    for (const id in R.n) { const o = R.n[id], t = act.nodes[id]; o.s.textContent = t || (act.start ? '' : F.nodes[id].sub); o.e.classList.toggle('ch', !!t); o.e.classList.toggle('dn', /−|下跌|收缩|打折|卖债还钱/.test(t || '')); o.e.classList.toggle('off', !all && !t && !act.steps.some(s => ends(s.p).includes(id))); o.e.setAttribute('aria-pressed', pick === id); }
    for (const k of L) R.y[k].e.setAttribute('aria-pressed', pick === k);
    R.needle.style.transform = `rotate(${{ '-1': 45, 0: 100, 1: 138, 2: 164 }[act.press]}deg)`; R.sp.textContent = all || !act.press && act.id !== 'pad' ? `SOFR ${sg(F.spread, 0)} 基点` : act.press > 0 ? '压力上升' : act.press < 0 ? '压力下降' : '压力不变'; R.sp.setAttribute('class', 'ns gt ' + (all ? '' : act.press > 0 ? 'down' : act.press < 0 ? 'up' : ''));
    const f = from(act), o = layers(f, g), [x, , w] = g.T; let d = ''; if (!all) { if (Math.abs(sum(goal(act)) - sum(f)) > 20) d += `M${x},${o.top}h${w}`; for (const k of ['res', 'tga']) if (Math.abs(b[k][0] - o[k][0]) > 2 && k === 'tga') d += `M${x},${o[k][0]}h${w}`; } R.old.setAttribute('d', d || 'M0,0');
  }
  const ends = p => ({ fed: ['fed'], bank: ['bank'], tga: ['tsy'], rrp: ['mmf'], tax: ['hh', 'tsy'], dep: ['hh', 'bank'], fund: ['hh', 'mmf'], bills: ['mmf', 'tsy'], lend: ['mmf', 'repo'], gap: ['bank', 'repo'], srf: ['fed', 'repo'], lever: ['repo', 'lev'], trade: ['lev', 'mkt'], coll: ['mkt', 'repo'], swap: ['bank', 'tsy'] })[p] || [];
  function talk() {
    if (pick) { const n = F.nodes[pick]; say.innerHTML = `<h2>${esc(n.name)}</h2><p class="mbig">${esc(n.sub.replace(/^(\d)/, '现在 $1'))}${/万亿|亿$/.test(n.sub) ? '美元' : ''}</p><p>${esc(n.body)}</p><button type="button" class="copy" id="m-back">回到“${esc(act.name)}”</button>`; return; }
    const cls = t => /^\+|下降/.test(t) ? 'up' : /^−|上升|冲高/.test(t) ? 'down' : '';
    say.innerHTML = `<h2>${hd(act.title)}</h2>` + (act.points ? `<dl>${act.points.map(p => `<dt>${esc(p[0])}</dt><dd>${esc(p[1])}</dd>`).join('')}</dl><p class="sm mut">${esc(act.foot)}</p><details class="d"><summary>每根水管里流的是什么</summary><ul>${Object.values(F.pipes).map(p => `<li><b>${esc(p[1])}</b>${esc(p[0])}</li>`).join('')}</ul></details>`
      : `<p>${esc(act.body)}</p><ol class="st">${act.steps.map((s, i) => `<li class="${s.tone}"><b>${i + 1}</b>${esc(s.t)}</li>`).join('')}</ol><dl class="ef">${F.effect.map((k, i) => `<div><dt>${esc(k)}</dt><dd class="${cls(act.effect[i])}">${esc(act.effect[i])}</dd></div>`).join('')}</dl><p class="real"><b>真实发生过</b>${esc(act.real)}</p>`); }
  function go(id) { act = A(id); pick = null; root.querySelectorAll('.ma button').forEach(b => { const on = b.dataset.a === id; b.setAttribute('aria-pressed', on); if (on) { const s = b.parentNode; s.scrollLeft = b.offsetLeft - s.offsetLeft - s.clientWidth / 2 + b.offsetWidth / 2; } });
    const a = act.start?.v || F.now, z = goal(act), t0 = performance.now(), T = still() || document.hidden ? 0 : 900; cancelAnimationFrame(raf); mark(); talk();
    const f = t => { const q = T ? Math.min(1, Math.max(0, (t - t0) / T)) : 1, e = 1 - (1 - q) ** 3, v = {}; for (const k of L) v[k] = a[k] + (z[k] - a[k]) * e; paint(v); if (q < 1) raf = requestAnimationFrame(f); }; T ? raf = requestAnimationFrame(f) : paint(z); }
  const choose = n => { pick = pick === n ? null : n; mark(); talk(); };
  root.querySelector('.ma').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.a); });
  svg.addEventListener('click', e => { const n = e.target.closest('[data-n]'); if (n) choose(n.dataset.n); });
  svg.addEventListener('keydown', e => { const n = e.target.closest('[data-n]'); if (n && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(n.dataset.n); } });
  say.addEventListener('click', e => { if (e.target.id === 'm-back') { const n = pick; pick = null; mark(); talk(); svg.querySelector(`[data-n="${n}"]`)?.focus({ preventScroll: true }); } });

  /* ---------- the corridor ---------- */
  const cor = root.querySelector('#m-cor'), C = F.rate; let hit = [];
  function corridor() {
    const W = cor.clientWidth || 340, H = W < 520 ? 300 : 340, l = 34, r = W < 520 ? 88 : 128, t = 12, bt = H - 26, hi = 35, lo = -20, Y = v => t + (hi - v) / (hi - lo) * (bt - t), D = C.data, d0 = +new Date(D[0][0]), d1 = +new Date(D.at(-1)[0]), X = d => l + (new Date(d) - d0) / (d1 - d0) * (W - l - r);
    cor.setAttribute('viewBox', `0 0 ${W} ${H}`); cor.style.height = H + 'px'; cor.replaceChildren(); el('rect', { x: l, y: Y(C.roof), width: W - l - r, height: Y(C.floor) - Y(C.roof), class: 'cb' }, cor);
    for (const v of [30, 20, 10, 0, -10, -20]) el('text', { x: l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, cor).textContent = v < 0 ? '−' + -v : v;
    [[C.roof, 0], [0, 1], [C.floor, 2]].forEach(([v, i]) => { el('path', { d: `M${l},${Y(v)}H${W - r}`, class: 'cl' + (i === 1 ? ' m' : '') }, cor); el('text', { x: W - r + (W < 520 ? 7 : 10), y: Y(v) + 4, class: 'e' }, cor).textContent = W < 520 ? C.labels[i].replace('准备金利率', '中线') : C.labels[i]; });
    let q = -99; const seen = new Set(); for (const [d] of D) { const m = d.slice(0, 7); if (seen.has(m)) continue; seen.add(m); if (X(d) - q > 58 && X(d) < W - r - 20) { q = X(d); el('text', { x: q, y: H - 6 }, cor).textContent = (m.endsWith('-01') || seen.size === 1 ? m.slice(2, 4) + ' 年 ' : '') + +m.slice(5) + ' 月'; } }
    hit = D.map(([d, v]) => { const x = X(d), y = Y(v); el('circle', { cx: x, cy: y, r: v > C.roof ? 4.5 : 2.6, class: v > C.roof ? 'cw' : 'cd' }, cor); return [x, y, d, v]; });
    for (const [d, s] of [['2025-10-31', '10 月 31 日 +32'], ['2026-11-30', '11 月 30 日 +13']]) { const p = hit.find(z => z[2] === d); if (p) el('text', { x: p[0] + (d > '2026-06' ? -9 : 9), y: p[1] + 4, 'text-anchor': d > '2026-06' ? 'end' : 'start', class: 'e' }, cor).textContent = s; }
  }
  cor.addEventListener('pointermove', e => { const b = cor.getBoundingClientRect(), x = e.clientX - b.left; let m = null; for (const p of hit) if (!m || Math.abs(p[0] - x) < Math.abs(m[0] - x)) m = p; if (m) showTip(e, `<b>${esc(pl(m[2]))}</b><div>${sg(m[3], 0)} 个基点</div>`); }); cor.addEventListener('pointerleave', hideTip);
  const ro = new ResizeObserver(es => { for (const e of es) { const w = Math.round(e.contentRect.width); if (!w || e.target.w === w) continue; e.target.w = w; e.target === svg ? build() : corridor(); } }); ro.observe(svg); ro.observe(cor); talk();
}
(window.TABS ??= {}).map = { html, run };
}
