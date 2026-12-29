/* Renders topic.json and report.md. Topic-neutral: to change the subject, change those two files, not this one. */
{
const $ = i => document.getElementById(i), app = $('app'), tip = $('tip');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d = 0) => (v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const sg = (v, d = 1) => (+Math.abs(v).toFixed(d) ? v > 0 ? '+' : '−' : '') + Math.abs(v).toFixed(d);
const s2 = v => sg(v, Number.isInteger(+(v * 10).toFixed(6)) ? 1 : 2);
const hd = t => esc(t).split(/(?<=[，、：])/).map(s => `<span class="ph">${s}</span>`).join('');
const uniq = a => [...new Set(a)];
// a value with its unit; amounts given in 十亿 are written in 亿 or 万亿
function fv(v, unit = '', dp = 1, signed) {
  if (v == null) return null; let t; const b = /^十亿(.*)$/.exec(unit);
  if (b) t = (Math.abs(v) >= 1000 ? nf(v / 1000, 2) + ' 万亿' : nf(v * 10, v && Math.abs(v) < 1 ? 1 : 0) + ' 亿') + b[1];
  else t = nf(v, dp) + (unit === '%' ? '%' : unit ? ' ' + unit : '');
  return signed && +v.toFixed(dp) > 0 ? '+' + t : t;
}
// periods: 2026, 2026Q3, 2026-11 or 2026-11-05
const kind = p => /^\d{4}$/.test(p) ? 'y' : /Q/.test(p) ? 'q' : 'm';
const UNIT = { y: ['年', '每格一年', '当年', '逐年'], q: ['季度', '每格一个季度', '当季', '逐季'], m: ['月', '每格一个月', '当月', '逐月'] };
const pl = p => { const [y, a, d] = p.split(/-|Q/); return /Q/.test(p) ? `${y} 年 ${a} 季度` : y + ' 年' + (a ? ` ${+a} 月` : '') + (d ? ` ${+d} 日` : ''); };
const pn = p => { const [y, a] = p.split(/-|Q/); return /Q/.test(p) ? `${y.slice(2)} 年 ${a} 季` : a ? `${y.slice(2)} 年 ${+a} 月` : y; };
const ps = p => /Q/.test(p) ? 'Q' + p.slice(-1) : p.length > 4 ? '' + +p.slice(5, 7) : "’" + p.slice(2);
const pt = p => { const [y, a, d] = p.split(/-|Q/).map(Number); return (/Q/.test(p) ? new Date(y, a * 3 - 2, 15) : new Date(y, a ? a - 1 : 6, d || (a ? 15 : 1))).getTime(); };

// one colour rule: the hue says which side, the strength says how far from zero
let D, MD = '', PROMPT = '', S = { period: null, on: null, sim: null, f: '计分用', q: '', topic: '', focus: '' };
const mixp = s => Math.round(100 * Math.pow(Math.min(Math.abs(s), 2) / 2, .72));
const tone = s => s == null ? 'none' : Math.abs(s) < .05 ? 'var(--mid)' : `color-mix(in oklab,var(--${s < 0 ? 'neg' : 'pos'}) ${mixp(s)}%,var(--mid))`;
const chip = (s, dark) => `background:${tone(s)};color:${dark ? (Math.abs(s) >= .9 ? '#03202a' : '#eef7f7') : `light-dark(${Math.abs(s) >= 1.4 ? '#fff' : '#05222d'},${Math.abs(s) >= .9 ? '#03202a' : '#eef7f7'})`}`;
const LB = v => { const n = D.scale[v < 0 ? 'neg' : 'pos'].name, a = Math.abs(v); return a < .5 ? '中性' : (a < 1.5 ? '略' : '偏') + n; };
const pill = (s, dark, pre = '') => `<span class="pill" style="${chip(s, dark)}">${pre}<b>${s2(s)}</b>${LB(s)}</span>`;
const showTip = (e, h) => { tip.innerHTML = h; tip.style.display = 'block'; const w = tip.offsetWidth, H = tip.offsetHeight; let x = e.clientX + 16, y = e.clientY + 16; if (x + w > innerWidth - 8) x = e.clientX - w - 16; if (y + H > innerHeight - 8) y = e.clientY - H - 16; tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px'; };
const hideTip = () => tip.style.display = 'none';
const copy = async (btn, text, ok = '已复制') => { const was = btn.dataset.t ??= btn.textContent; let done = 1; try { await navigator.clipboard.writeText(text); } catch { done = 0; } btn.textContent = done ? ok : '浏览器不允许复制'; setTimeout(() => btn.textContent = was, 2500); return done; };

/* ---------- charts ---------- */
const charts = new Map, indOf = id => D.history.ind.find(x => x.id === id), PAL = ['var(--c1)', 'var(--c2)', 'var(--c3)'];
const ro = new ResizeObserver(es => { for (const e of es) { const c = charts.get(e.target); if (c && c.w !== e.contentRect.width) { c.w = e.contentRect.width; draw(c); } } });
function series(c) {
  return c.series.map((s, i) => { const x = s.ind && indOf(s.ind), d = x ? D.history.periods.map((p, j) => [p, x.v[j]]) : s.data;
    return { n: s.name, c: PAL[i % 3], d: d.filter(q => q[1] != null), u: s.unit ?? x?.unit ?? c.unit ?? '', dp: s.dp ?? x?.dp ?? c.dp ?? 1, sg: x?.signed, live: !!x }; });
}
function nice(lo, hi, n = 4) { const r = (hi - lo) / n || 1, p = 10 ** Math.floor(Math.log10(r)), st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= r), a = Math.floor(lo / st) * st, t = []; for (let v = a; v < hi + st * .999; v += st) t.push(+v.toFixed(8)); return { lo: a, hi: t.at(-1), t, st }; }
function mount(el, c) {
  const o = { c, el, w: 0, s: series(c) }; charts.set(el, o); ro.observe(el); o.w = el.clientWidth; draw(o);
  const move = e => { if (!o.x) return; const px = e.clientX - el.getBoundingClientRect().left; let b = o.xs[0]; for (const t of o.xs) if (Math.abs(o.x(t) - px) < Math.abs(o.x(b) - px)) b = t;
    const g = el.querySelector('.cx'); g.setAttribute('x1', o.x(b)); g.setAttribute('x2', o.x(b)); g.style.display = '';
    const p = o.lab.get(b), last = o.s[0].live && p === D.history.periods.at(-1);
    showTip(e, `<b>${last ? '现在，最新读数' : esc(pl(p))}</b>` + o.s.filter(s => s.m.has(b)).map(s => `<div>${o.s.length > 1 ? `<i style="background:${s.c}"></i>` : ''}<b>${esc(fv(s.m.get(b), s.u, s.dp, s.sg))}</b>${o.s.length > 1 ? esc(s.n) : ''}</div>`).join('')); };
  el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move); el.addEventListener('pointerleave', () => { hideTip(); const g = el.querySelector('.cx'); if (g) g.style.display = 'none'; });
}
function draw(o) {
  const { el, c } = o, W = o.w; if (!W) return; const H = c.h || (W < 380 ? 200 : 240), R = 14, T = 12, B = 26, stack = c.type === 'stack';
  o.lab = new Map; for (const s of o.s) { s.m = new Map; for (const [p, v] of s.d) { const t = pt(p); s.m.set(t, v); o.lab.set(t, p); } }
  o.xs = [...o.lab.keys()].sort((a, b) => a - b); const x0 = o.xs[0], x1 = o.xs.at(-1), all = stack ? o.xs.map(t => o.s.reduce((a, s) => a + (s.m.get(t) || 0), 0)) : o.s.flatMap(s => [...s.m.values()]);
  const ref = c.ref || [], sc = c.y ? { ...nice(c.y[0], c.y[1]), lo: c.y[0], hi: c.y[1] } : nice(Math.min(...all, ...ref.map(r => r[0]), ...(c.area || stack ? [0] : [])), Math.max(...all, ...ref.map(r => r[0])));
  const ak = c.axis || 1, adp = (String(+(sc.st * ak).toFixed(8)).split('.')[1] || '').length, tick = v => nf(v * ak, adp); // c.axis rescales the axis labels only, so they match the unit named in the subtitle
  const L = Math.max(...sc.t.map(v => tick(v).length)) * 8 + 12, x = o.x = t => L + (t - x0) / (x1 - x0) * (W - L - R), y = v => T + (sc.hi - Math.max(sc.lo, Math.min(sc.hi, v))) / (sc.hi - sc.lo) * (H - T - B);
  let g = ''; if (c.bands) for (const [a, b] of D.bands || []) { const p = Math.max(x(pt(a)), L), q = Math.min(x(pt(b)), W - R); if (q > p) g += `<rect x="${p}" y="${T}" width="${Math.max(q - p, 3)}" height="${H - T - B}" fill="var(--mut)" opacity=".2"/>`; }
  for (const v of sc.t) if (v >= sc.lo && v <= sc.hi) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${tick(v)}</text>`;
  const y0 = new Date(x0).getFullYear(), y9 = new Date(x1).getFullYear();
  if (y9 - y0 < 2) { let lx = -99, was = ''; o.xs.forEach((t, i) => { const n = pn(o.lab.get(t)).replace(/^\d\d 年 /, ''), q = x(t); if (n === was) return; was = n; if (q - lx < 52 || q > W - R - 10) return; lx = q; g += `<text x="${q}" y="${H - 6}" text-anchor="${i ? 'middle' : 'start'}">${esc(n)}</text>`; }); }
  else { const st = Math.max(1, Math.ceil((y9 - y0 + 1) * 46 / (W - L - R))); let lx = -99; for (let k = y0; k <= y9; k += st) { const t = kind(o.lab.get(x0)) === 'y' ? new Date(k, 6, 1).getTime() : new Date(k, 0, 1).getTime(), q = Math.min(W - R - 14, x(t)); if (t >= x0 - 3e9 && q - lx >= 40) { lx = q; g += `<text x="${q}" y="${H - 6}" text-anchor="middle">${k}</text>`; } } }
  if (stack) { let base = o.xs.map(() => 0); for (const s of o.s) { const top = o.xs.map((t, i) => base[i] + (s.m.get(t) || 0)), P = a => o.xs.map((t, i) => `${x(t).toFixed(1)},${y(a[i]).toFixed(1)}`); g += `<path d="M${P(top).join('L')}L${P(base).reverse().join('L')}Z" fill="${s.c}" stroke="var(--bg)" stroke-width="1.5"/>`; base = top; } }
  else for (const s of o.s) { const p = o.xs.filter(t => s.m.has(t)).map(t => [x(t), y(s.m.get(t))]); let d = ''; p.forEach((q, i) => d += (i ? c.step ? `V${q[1].toFixed(1)}H${q[0].toFixed(1)}` : `L${q[0].toFixed(1)} ${q[1].toFixed(1)}` : `M${q[0].toFixed(1)} ${q[1].toFixed(1)}`));
    if (c.area) g += `<path d="${d}V${y(Math.max(sc.lo, 0))}H${p[0][0]}Z" fill="${s.c}" opacity=".16"/>`;
    g += `<path d="${d}" fill="none" stroke="${s.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${p.at(-1)[0]}" cy="${p.at(-1)[1]}" r="4.5" fill="${s.c}" stroke="var(--bg)" stroke-width="2"/>`; }
  // put a reference label where it is furthest from the lines
  const spot = (ry, t) => { const w = [...t].reduce((a, ch) => a + (ch > '\u2e80' ? 13 : 7.5), 0), free = a => Math.min(...o.s.flatMap(s => o.xs.filter(q => s.m.has(q) && x(q) > a - 6 && x(q) < a + w + 6).map(q => Math.abs(y(s.m.get(q)) - ry + 10)))); return [.02, .2, .4, .6, .8].map(k => L + (W - L - R) * k).filter(a => a + w < W - R).sort((a, b) => free(b) - free(a))[0] ?? L + 6; };
  for (const [v, t] of ref) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="6 4"/>${t ? `<text x="${spot(y(v), t)}" y="${y(v) - 6}" class="e" style="paint-order:stroke;stroke:var(--bg);stroke-width:4px">${esc(t)}</text>` : ''}`;
  el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.setAttribute('height', H); el.innerHTML = g + `<line class="cx" y1="${T}" y2="${H - B}" stroke="var(--ink)" style="display:none"/>`;
}
function hbars(c) { const v = c.items.map(i => i.v), lo = Math.min(0, ...v), hi = Math.max(0, ...v), W = lo < 0 ? 72 : 78, k = W / (hi - lo || 1), z = lo < 0 ? -lo * k + 12 : 0;
  return `<div class="hb">${c.items.map(i => { const w = Math.abs(i.v) * k, neg = i.v < 0; return `<div><span>${esc(i.name)}</span><s><i class="${neg ? 'm' : i.strong ? 'k' : ''}" style="left:${neg ? z - w : z}%;width:${w}%"></i><b style="${neg ? `right:${100 - z + w}%` : `left:${z + w}%`}">${esc(fv(i.v, c.unit || '', c.dp ?? 1))}</b></s></div>`; }).join('')}</div>`; }
const rowsOf = c => { const s = series(c), P = uniq(s.flatMap(q => q.d.map(r => r[0]))).sort(); return { s, P, at: s.map(q => new Map(q.d)) }; };
function fig(id, where) { const c = D.charts[id]; if (!c) return ''; const multi = c.series?.length > 1;
  return `<figure data-c="${esc(id)}"><figcaption>${esc(c.title)} <small>${esc(c.sub || '')}</small></figcaption>${multi ? `<div class="lg">${c.series.map((s, i) => `<span><i class="${c.type === 'stack' ? 'a' : ''}" style="background:${PAL[i % 3]}"></i>${esc(s.name)}</span>`).join('')}</div>` : ''}${c.type === 'bars' ? hbars(c) : c.type === 'flow' ? `<ol class="flow">${c.items.map(i => `<li><b>${esc(i[0])}</b>${esc(i[1] || '')}</li>`).join('')}</ol>` : `<svg class="ch" id="c-${esc(id)}-${where}" role="img" aria-label="${esc(c.title)}"></svg><details class="d" data-f="${esc(id)}"><summary>看数据</summary></details>`}</figure>`; }
function mountAll(root) {
  root.querySelectorAll('svg.ch').forEach(el => mount(el, D.charts[el.closest('figure').dataset.c]));
  root.querySelectorAll('details[data-f]').forEach(d => d.addEventListener('toggle', () => { if (!d.open || d.dataset.ok) return; d.dataset.ok = 1; const { s, P, at } = rowsOf(D.charts[d.dataset.f]), w = document.createElement('div'); w.className = 'scroll'; w.tabIndex = 0;
    w.innerHTML = `<table><tr><th>时间</th>${s.map(q => `<th>${esc(q.n)}</th>`).join('')}</tr>${P.reverse().map((p, i) => `<tr><td>${i || !s[0].live ? esc(p) : '现在'}</td>${at.map((m, j) => `<td>${esc(fv(m.get(p), s[j].u, s[j].dp, s[j].sg) ?? '')}</td>`).join('')}</tr>`).join('')}</table>`; d.append(w); }));
}
// a chart as Markdown: its title and its numbers, thinned to one row a year when the series is long
function figMd(id) { const c = D.charts[id], h = `**图：${c.title}**（${c.sub || ''}）\n\n`;
  if (c.type === 'flow') return h + c.items.map(i => `${i[0]}（${i[1]}）`).join(' → ');
  if (c.type === 'bars') return h + `| 项目 | 数值 |\n| --- | --- |\n` + c.items.map(i => `| ${i.name} | ${fv(i.v, c.unit || '', c.dp ?? 1)} |`).join('\n');
  const { s, P, at } = rowsOf(c), thin = P.length > 36, K = thin ? P.filter((p, i) => i === P.length - 1 || p.slice(0, 4) !== P[i + 1].slice(0, 4)) : P;
  return h + `| 时间 | ${s.map(q => q.n).join(' | ')} |\n| --- | ${s.map(() => '---').join(' | ')} |\n` + K.map(p => `| ${p === P.at(-1) && s[0].live ? '现在' : p} | ${at.map((m, j) => fv(m.get(p), s[j].u, s[j].dp, s[j].sg) ?? '').join(' | ')} |`).join('\n') + (thin ? '\n\n每年取最后一期。' : ''); }

/* ---------- first screen ---------- */
const GLASS = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="7.5" cy="7.5" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m11.3 11.3 4.7 4.7" stroke="currentColor" stroke-width="1.8"/></svg>';
const arrow = d => `<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;
function hero() {
  const H = D.history, G = D.gauges || [];
  return `<header class="b deep hero" id="top"><div class="w top"><h1>${hd(D.hero.headline)}</h1><p>${esc(D.hero.lead)}</p></div>
  <div id="plot"><div class="axis"><div></div><div class="mid ev" id="ev"></div><div></div></div><div class="core" id="core"></div>
  <div class="axis rul"><div></div><div class="mid" id="yr"></div><div><p>现在</p></div></div><div class="lens" id="lens" aria-hidden="true"></div></div>
  <div class="w"><div class="key"><span>每行一层${H ? '，' + UNIT[kind(H.periods[0])][1] : ''}　${esc(D.scale.neg.name)}<span class="ramp">${[-2, -1, 0, 1, 2].map(s => `<i style="background:${tone(s)}"></i>`).join('')}</span>${esc(D.scale.pos.name)}</span><span>数据截至 ${pl(D.meta.cutoff)}</span>${H ? `<button type="button" id="lens-b" aria-controls="then">${GLASS}<span id="lens-t"></span></button><span id="lens-h">拖动它，看任一${{ m: '个月', q: '个季度', y: '年' }[kind(H.periods[0])]}的各项指标</span>` : ''}</div>
  ${H ? '<section class="then" id="then"></section>' : ''}
  ${G.length ? `<div class="dials" style="--k:${G.length}">${G.map(g => { const x = v => 4 + (v + 2) / 4 * 192, p = g.prev ?? 0; return `<div><span>${esc(g.name)}<span class="mut">　${esc(g.note || '')}</span></span><strong>${sg(g.value, 2)}</strong><span>${LB(g.value)}${g.prev == null ? '' : `<span class="mut">，${esc(g.prev_label)}为 ${sg(g.prev, 2)}</span>`}</span><svg class="track" viewBox="0 0 200 30" preserveAspectRatio="none" aria-hidden="true"><line x1="4" x2="196" y1="15" y2="15" stroke="var(--line)" stroke-width="2" vector-effect="non-scaling-stroke"/><line x1="100" x2="100" y1="8" y2="22" stroke="var(--mut)" vector-effect="non-scaling-stroke"/>${g.prev == null ? '' : `<line x1="${x(p)}" x2="${x(g.value)}" y1="15" y2="15" stroke="${tone(g.value < 0 ? -2 : 2)}" stroke-width="4" vector-effect="non-scaling-stroke"/>`}<line x1="${x(g.value)}" x2="${x(g.value)}" y1="4" y2="26" stroke="var(--ink)" stroke-width="4" vector-effect="non-scaling-stroke"/></svg></div>`; }).join('')}</div>` : ''}
  ${H ? `<details class="d" id="hd"><summary>看${UNIT[kind(H.periods[0])][3]}分数</summary></details>` : '<div style="height:28px"></div>'}</div></header>`;
}
function plot() {
  const H = D.history, M = H?.periods, n = H ? M.length - 1 : 0;
  $('core').innerHTML = D.rows.map(r => { const v = H?.rows[r.id];
    return `<div class="r"><div class="n"><a href="#${esc(r.id)}">${esc(r.name)}</a></div>${H ? `<svg viewBox="0 0 ${n} 1" preserveAspectRatio="none" data-r="${esc(r.id)}">${v.slice(0, n).map((s, i) => s == null ? '' : `<rect x="${i}" width="1.04" height="1" style="fill:${tone(s)}"/>`).join('')}</svg>` : `<span class="void">${esc(r.text || '')}</span>`}<div class="now" style="${chip(r.score, 1)}"><b>${s2(r.score)}</b>${LB(r.score)}</div></div>`; }).join('');
  if (!H) { $('lens').hidden = true; return; }
  const h = $('hd'); h.addEventListener('toggle', () => { if (!h.open || h.dataset.ok) return; h.dataset.ok = 1; const w = document.createElement('div'); w.className = 'scroll'; w.tabIndex = 0;
    w.innerHTML = `<table><tr><th>时间</th>${D.rows.map(r => `<th>${esc(r.name)}</th>`).join('')}</tr>${M.map((m, i) => `<tr><td>${i === n ? '现在' : m}</td>${D.rows.map(r => `<td>${H.rows[r.id][i] == null ? '' : sg(H.rows[r.id][i], 2)}</td>`).join('')}</tr>`).reverse().join('')}</table>`; h.append(w); });
  lens(M, n);
}
// the magnifier: a few periods enlarged in place, the chosen period's readings underneath
function lens(M, n) {
  const L = $('lens'), P = $('plot'), H = D.history, ind = H.ind || [], last = n, K = kind(M[0]), U = UNIT[K], EV = H.events || [], miss = H.missing || '未收录';
  let i = M.indexOf(S.period ?? H.default); if (i < 0 || i >= n) i = Math.max(0, n - 1); let geo = {}, cells = [], lo = 0;
  $('ev').innerHTML = EV.map(e => `<button type="button" data-m="${esc(e[0])}" style="left:${(M.indexOf(e[0]) + .5) / n * 100}%">${esc(e[1])}</button>`).join('');
  $('yr').innerHTML = `<svg viewBox="0 0 ${n} 8" preserveAspectRatio="none" aria-hidden="true">${M.slice(0, n).map((m, j) => !j || m.slice(0, 4) !== M[j - 1].slice(0, 4) ? `<line x1="${j}" x2="${j}" y1="0" y2="6" stroke="var(--mut)" vector-effect="non-scaling-stroke"/>` : '').join('')}</svg><span id="yl" style="position:static;transform:none"></span><input type="range" id="s-month" min="0" max="${n - 1}" step="1" aria-label="选择时间" style="left:calc(${50 / n}% - 12px);width:calc(${100 - 100 / n}% + 24px)">`;
  const R = $('s-month');
  // drop labels that would collide; the ones marked in the data as least important go first
  const labels = () => { const b = [...$('ev').children], took = []; b.forEach(x => x.style.visibility = ''); for (const k of b.map((_, j) => j).sort((a, c) => (EV[a][3] || 0) - (EV[c][3] || 0) || a - c)) { const r = b[k].getBoundingClientRect(); if (took.some(q => r.left < q.right - 4 && r.right > q.left + 4)) b[k].style.visibility = 'hidden'; else took.push(r); } };
  $('then').innerHTML = `<div class="thh"><button type="button" id="m-p" aria-label="上一期">${arrow('M11 3 5 9l6 6')}</button><h2 id="m-t"></h2><button type="button" id="m-n" aria-label="下一期">${arrow('m7 3 6 6-6 6')}</button><p id="m-e"></p></div><div class="thg" style="--n:${D.rows.length > 7 ? 4 : D.rows.length}">${D.rows.map(r => `<div><h3>${esc(r.name)}<span class="pill"></span></h3><dl>${ind.filter(x => x.row === r.id).map(x => `<dt>${esc(x.name)}</dt><dd><b></b><span></span></dd>`).join('')}</dl></div>`).join('')}</div><p class="sm mut" id="m-f" style="margin-top:14px;max-width:none"></p>`;
  const pills = [...$('then').querySelectorAll('.pill')], bs = [...$('then').querySelectorAll('dd')], flat = D.rows.flatMap(r => ind.filter(x => x.row === r.id));
  const years = () => { const g = {}; M.slice(0, n).forEach((m, j) => (g[m.slice(0, 4)] ??= []).push(j)); const w = $('yr').clientWidth || 600, k = Object.keys(g), st = Math.ceil(k.length * (w < 460 ? 32 : 46) / w); $('yl').innerHTML = k.map((y, j) => (k.length - 1 - j) % st || g[y].length < 1 ? '' : `<span style="left:${(g[y][0] + g[y].at(-1) + 1) / 2 / n * 100}%">${w < 460 ? "’" + y.slice(2) : y}</span>`).join(''); };
  const build = () => { const a = $('core').querySelector('svg').getBoundingClientRect(), p = P.getBoundingClientRect(), small = a.width < 460; if (!a.width) return; years(); labels(); geo = { x: a.left - p.left, y: a.top - p.top, w: a.width, side: small ? 1 : 2, sw: small ? 22 : 34, mw: small ? 80 : 112 };
    const k = geo.side * 2 + 1; geo.lw = geo.side * 2 * (geo.sw + 2) + geo.mw; L.style.width = geo.lw + 'px'; L.style.top = geo.y + 'px'; L.innerHTML = [...D.rows, 0].map(() => `<div>${'<i></i>'.repeat(k)}</div>`).join(''); cells = [...L.children].map(d => [...d.children]); show(); };
  const panel = () => { const on = S.on, j = on ? i : last, m = M[j]; $('m-t').textContent = on ? pl(m) : '现在'; $('m-p').disabled = i === 0; $('m-n').disabled = i === n - 1;
    const e = on && EV.find(e => e[0] === m); $('m-e').textContent = [e && e[2], ...(H.notes?.[m] || [])].filter(Boolean).join('；');
    D.rows.forEach((r, a) => { const v = H.rows[r.id][j]; pills[a].style.cssText = v == null ? '' : chip(v, 1); pills[a].innerHTML = v == null ? '无数据' : `<b>${s2(v)}</b>${LB(v)}`; });
    flat.forEach((x, a) => { const [b, s] = bs[a].children, was = fv(x.v[j], x.unit, x.dp, x.signed), cur = fv(x.v[last], x.unit, x.dp, x.signed), tail = t => / (万亿|亿)?[^\d\s]*$/.exec(t || '')?.[0]; b.className = was == null ? 'no' : ''; b.textContent = was ?? miss;
      s.textContent = !on || cur == null ? '' : '→ ' + (was && tail(was) && tail(was) === tail(cur) ? cur.slice(0, -tail(cur).length) : cur); }); };
  const show = () => { if (!S.on || !geo.w) return panel(); const k = geo.side * 2 + 1; lo = Math.max(0, Math.min(n - k, i - geo.side)); const on = i - lo, cx = geo.x + (i + .5) / n * geo.w; L.style.left = Math.max(geo.x, Math.min(geo.x + geo.w - geo.lw, cx - on * (geo.sw + 2) - geo.mw / 2)) + 'px';
    cells.forEach((row, a) => { row[0].parentNode.style.gridTemplateColumns = row.map((_, b) => (b === on ? geo.mw : geo.sw) + 'px').join(' '); row.forEach((c, b) => { const m = M[lo + b]; if (a === D.rows.length) { c.className = b === on ? 'on' : ''; c.textContent = b === on ? geo.side > 1 ? pl(m) : pn(m) : ps(m); return; }
      const v = H.rows[D.rows[a].id][lo + b]; c.style.cssText = v == null ? '' : chip(v, 1); c.innerHTML = b === on ? v == null ? '无数据' : `<b>${s2(v)}</b>${LB(v)}` : ''; }); });
    S.period = M[i]; R.value = i; R.setAttribute('aria-valuetext', pl(M[i])); panel(); };
  const set = (on, save) => { S.on = on; L.hidden = R.hidden = $('m-p').hidden = $('m-n').hidden = $('lens-h').hidden = !on; $('core').classList.toggle('off', !on); $('then').classList.toggle('off', !on); $('lens-t').textContent = on ? '关闭放大镜' : '打开放大镜';
    $('m-f').innerHTML = on ? esc(H.foot || `粗体是${U[2]}数值，箭头后面是现在。`) : `每一项都是现在的读数${D.ledger ? '，观测日期见<a href="#ledger">台账</a>' : ''}。`; $('then').setAttribute('aria-label', on ? '所选时间的各项指标' : '现在的各项指标'); hideTip();
    if (save) try { localStorage.setItem('lens', on ? '1' : '0'); localStorage.setItem('lens-period', M[i]); } catch { } show(); };
  let raf = 0; const go = j => { j = Math.max(0, Math.min(n - 1, Math.round(j))); if (j === i) return; i = j; cancelAnimationFrame(raf); raf = requestAnimationFrame(show); };
  // press the picture to bring the lens there; press the lens itself to drag it without a jump; the slider keeps focus so arrow keys work
  let drag = null; P.addEventListener('mousedown', e => { if (e.target.closest('.lens,#core svg')) e.preventDefault(); });
  P.addEventListener('pointerdown', e => { if (!S.on || e.button || e.target.closest('a,button,input')) return; const q = e.clientX - P.getBoundingClientRect().left - geo.x, inL = e.target.closest('.lens'); if (!inL && (q < 0 || q > geo.w || !e.target.closest('#core'))) return;
    if (!inL) go(q / geo.w * n - .5); drag = { x: e.clientX, i }; P.setPointerCapture(e.pointerId); R.focus({ preventScroll: true }); });
  P.addEventListener('pointermove', e => { if (drag) go(drag.i + (e.clientX - drag.x) / geo.w * n); }); for (const k of ['pointerup', 'pointercancel']) P.addEventListener(k, () => drag = null);
  R.addEventListener('input', () => go(+R.value)); R.addEventListener('keydown', e => { if (e.key === 'Escape') { set(false, 1); $('lens-b').focus(); } }); $('m-p').onclick = () => go(i - 1); $('m-n').onclick = () => go(i + 1); $('lens-b').onclick = () => set(!S.on, 1);
  $('ev').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { if (!S.on) set(true, 1); go(M.indexOf(b.dataset.m)); } });
  for (const k of ['pointermove', 'pointerdown']) $('core').addEventListener(k, e => { if (S.on) return; const s = e.target.closest('svg'); if (!s) return hideTip(); const b = s.getBoundingClientRect(), j = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - b.left) / b.width * n))), r = D.rows.find(r => r.id === s.dataset.r), v = H.rows[r.id][j]; showTip(e, `<b>${esc(r.name)}　${pl(M[j])}</b><br>${v == null ? '没有可用数据' : s2(v) + ' ' + LB(v)}`); });
  $('core').addEventListener('pointerleave', hideTip);
  if (S.on == null) { S.on = true; try { if (localStorage.getItem('lens') === '0') { S.on = false; const j = M.indexOf(localStorage.getItem('lens-period')); if (j >= 0 && j < n) i = j; } } catch { } }
  build(); set(S.on); lensRo.observe(P); lensBuild = build;
}
let lensBuild = null; const lensRo = new ResizeObserver(() => lensBuild?.());

/* ---------- sections ---------- */
const sec = (id, cls, body) => `<section class="b ${cls}" id="${id}"><div class="w">${body}</div></section>`, head = x => `<h2>${hd(x.title)}</h2>${x.body ? `<p style="margin-top:14px">${esc(x.body)}</p>` : ''}`;
function idea() { const x = D.idea; if (!x) return ''; return sec('idea', '', `<div class="two"><div><h2>${hd(x.title)}</h2><p style="margin-top:16px">${esc(x.body)}</p>${x.tri ? `<div class="tri">${x.tri.map(t => `<div><b>${esc(t[0])}</b><span class="sm mut">${esc(t[1])}</span></div>`).join('')}</div>` : ''}</div>${x.bars ? `<figure><figcaption>${esc(x.bars.title)} <small>${esc(x.bars.sub || '')}</small></figcaption>${hbars(x.bars)}${x.note ? `<p class="sm mut" style="margin-top:12px">${esc(x.note)}</p>` : ''}</figure>` : ''}</div>`); }
function layers() { if (!D.layers) return ''; const N = D.layers.items, n = N.length;
  return `<div id="layers">${N.map((t, i) => { const g = Math.round(i * 5 / Math.max(1, n - 1)), dk = g > 2, r = D.rows.find(r => r.id === t.id), [a, ...rest] = t.charts || [];
    return `<section class="b layer l${g} ${dk ? 'deep' : ''}" id="${esc(t.id)}"><div class="w"><div class="lh"><b>${esc(t.tag || t.id)} ${esc(t.name)}</b><span class="mut">${esc(t.ask || '')}</span>${pill(r.score, dk)}</div><div class="g"><div><h3>${hd(t.title)}</h3><p>${esc(t.body)}</p><div class="reads">${(t.reads || []).map(q => `<div><span><b>${esc(q[0])}</b>${esc(q[1])}</span><strong>${esc(q[2])}</strong></div>`).join('')}</div>${t.trap ? `<p class="trap"><b>容易看错：</b>${esc(t.trap)}</p>` : ''}</div><div>${a ? fig(a, 'o') : ''}${rest.length ? `<div class="multi x" style="--n:${Math.min(rest.length, 2)};margin-top:18px">${rest.map(c => fig(c, 'o')).join('')}</div>` : ''}</div></div>
    ${t.down ? `<div class="down"><svg viewBox="0 0 16 24" aria-hidden="true"><path d="${i < n - 1 ? 'M8 1v21M2 16l6 6 6-6' : 'M8 23V2M2 8l6-6 6 6'}" fill="none" stroke="currentColor" stroke-width="2"/></svg><span>${esc(t.down)}</span></div>` : ''}</div></section>`; }).join('')}</div>`; }
function sim() { const x = D.sim; if (!x) return ''; return sec('sim', '', `${head(x)}<div class="sim"><div><div class="btns" id="pre">${(x.presets || []).map((p, i) => `<button type="button" data-p="${i}">${esc(p.name)}</button>`).join('')}</div><div style="margin-top:14px">${x.inputs.map(q => `<div class="sl"><label for="s-${esc(q.id)}">${esc(q.name)}</label><output id="o-${esc(q.id)}"></output><input type="range" id="s-${esc(q.id)}" min="${q.min}" max="${q.max}" step="${q.step}"></div>`).join('')}</div></div>
  <div aria-live="polite"><p class="mut">${esc(x.result.name)}</p><div class="res" id="res"></div><p id="verdict" style="margin-top:8px"></p><div class="gg" id="gg"></div></div></div>${x.note ? `<p class="sm mut" style="margin-top:20px;max-width:60em">${esc(x.note)}</p>` : ''}`); }
function simRun() { const x = D.sim; if (!x) return; const R = x.result, u = R.unit || '', V = S.sim ??= Object.fromEntries(x.inputs.map(q => [q.id, q.value]));
  const go = () => { const v = R.base + R.terms.reduce((a, t) => a + t.of.reduce((p, k) => p * V[k], t.k), 0), at = q => Math.max(0, Math.min(100, (q - R.min) / (R.max - R.min) * 100));
    for (const q of x.inputs) { $('s-' + q.id).value = V[q.id]; $('o-' + q.id).textContent = fv(V[q.id], q.unit, q.dp, q.min < 0); }
    document.querySelectorAll('#pre button').forEach((b, i) => b.setAttribute('aria-pressed', x.inputs.every(q => (x.presets[i].set[q.id] ?? q.value) === V[q.id])));
    const d = R.now == null ? null : v - R.now, small = u === '%' ? ' 个百分点' : u ? ' ' + u : ''; $('res').innerHTML = `${esc(fv(v, u, R.dp))} <small>${d == null ? '' : +Math.abs(d).toFixed(R.dp) === 0 ? '和现在一样' : `比现在${d > 0 ? '高' : '低'} ${/^十亿/.test(u) ? esc(fv(Math.abs(d), u, R.dp)) : nf(Math.abs(d), R.dp) + esc(small)}`}</small>`;
    const f = (R.verdicts || []).find(q => v < q.below); $('verdict').innerHTML = f ? `<span class="pill" style="${chip(f.score)};white-space:normal">${esc(f.text)}</span>` : '';
    $('gg').innerHTML = (R.now == null ? '' : `<i class="n" style="left:${at(R.now)}%"></i><span class="n" style="left:${at(R.now)}%">${esc(R.now_label || '现在')} ${esc(fv(R.now, u, R.dp))}</span>`) + (R.marks || []).map(m => `<i style="left:${at(m[0])}%"></i><span style="left:${at(m[0])}%">${esc(m[1])}</span>`).join('') + `<u style="left:${at(v)}%"></u>`; };
  for (const q of x.inputs) $('s-' + q.id).addEventListener('input', e => { V[q.id] = +e.target.value; go(); }); $('pre').addEventListener('click', e => { const p = x.presets[e.target.dataset.p]; if (p) { for (const q of x.inputs) V[q.id] = p.set[q.id] ?? q.value; go(); } }); go(); }
function matrix() { const m = D.matrix; if (!m) return ''; return sec('matrix', '', `${head(m)}<div class="scroll" tabindex="0"><table class="mx"><thead><tr><th></th>${m.cols.map(c => `<th>${esc(c.name)}<small>${esc(c.sub || '')}</small></th>`).join('')}</tr></thead><tbody>${m.rows.map(r => `<tr><th scope="row">${esc(r.name)}<small>${esc(r.sub || '')}</small></th>${r.cells.map(c => `<td class="${c.score == null ? 'na' : ''}" style="${c.score == null ? '' : chip(c.score)}"><b>${esc(c.main)}</b><small>${esc(c.sub || '')}</small></td>`).join('')}</tr>`).join('')}</tbody></table></div>${m.note ? `<p class="sm mut" style="margin-top:10px">${esc(m.note)}</p>` : ''}`); }
const CMP = { '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '<': (a, b) => a < b };
function chains() { const c = D.chains; if (!c) return ''; const at = (s, v) => Math.max(0, Math.min(100, (v - s.min) / (s.max - s.min) * 100));
  return sec('chains', 'l5 deep', `${head(c)}<div class="chs">${c.items.map(k => { const ok = k.steps.map(s => CMP[s.op](s.value, s.threshold)), f = ok.indexOf(false); return `<div><h3>${esc(k.name)}</h3><p class="sm mut" style="margin-top:4px">${esc(k.path || '')}</p><p style="margin-top:10px">${esc(k.logic || '')}</p><ol>${k.steps.map((s, i) => `<li class="${ok[i] ? 'y' : i === f ? 'go' : ''}"><b>${esc(s.text)}</b><div class="mk"><i style="left:${at(s, s.threshold)}%"></i><u style="left:${at(s, s.value)}%"></u></div><div class="li2"><span>现在 ${esc(fv(s.value, s.unit, s.dp))}</span><span>${ok[i] ? '已触发' : `还差 ${esc(fv(Math.abs(s.threshold - s.value), s.unit === '%' ? '个百分点' : s.unit, s.dp))}`}</span></div><p>${esc(s.then || '')}</p></li>`).join('')}</ol></div>`; }).join('')}</div>`); }
const LIM = { d: 7, '10d': 25, w: 14, m: 75, q: 200, hy: 210, y: 500, e: 9999 };
function age(r) { const p = r.as_of.split('-').map(Number), ref = p[2] ? new Date(p[0], p[1] - 1, p[2]) : new Date(p[0], p[1] || 12, 0), now = new Date; now.setHours(0, 0, 0, 0); const a = Math.max(0, Math.round((now - ref) / 864e5)); return { a, old: a > (LIM[r.freq] || 75) || !!r.next && pt(r.next) <= now }; }
function ledger() { const x = D.ledger; if (!x) return ''; const cal = (x.calendar || []).filter(c => pt(c.date) >= Date.now() - 864e5).slice(0, 5);
  return sec('ledger', '', `<h2>${hd(x.title)}</h2><p style="margin-top:14px" id="ledp"></p>${cal.length ? `<div class="next">${cal.map(c => `<div><b>${+c.date.slice(5, 7)} 月 ${+c.date.slice(8)} 日</b>${esc(c.name)}</div>`).join('')}</div>` : '<div style="height:20px"></div>'}<div class="flt"><div class="btns" id="flt" role="group" aria-label="按层筛选"></div><div class="btns"><input id="q" type="search" placeholder="搜指标或来源" aria-label="搜索指标"><button class="copy" id="copy" type="button">复制为表格</button></div></div><table class="led"><thead><tr><th>指标</th><th class="r">最新</th><th class="r">对比</th><th>观测日</th><th>来源</th></tr></thead><tbody id="led"></tbody></table>`); }
function ledRun() { const x = D.ledger; if (!x) return; const A = x.readings, name = id => D.rows.find(r => r.id === id)?.name || id, old = A.filter(r => age(r).old).length, sc = A.filter(r => r.scored).length, F = [...(sc && sc < A.length ? ['计分用'] : []), '全部', ...uniq(A.map(r => r.layer))]; if (!F.includes(S.f)) S.f = F[0];
  $('ledp').textContent = `共 ${A.length} 项${sc ? `，其中 ${sc} 项参与计分` : ''}。${old ? `今天看，${old} 项放得太久，用空心点标出。` : '今天看，全部都在有效期内。'}`;
  $('flt').innerHTML = F.map(f => `<button type="button" data-f="${esc(f)}">${esc(/^(计分用|全部)$/.test(f) ? f : name(f))}</button>`).join('');
  const go = () => { document.querySelectorAll('#flt button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === S.f)); const q = S.q.trim().toLowerCase(), L = A.filter(r => q ? (r.name + r.source + name(r.layer)).toLowerCase().includes(q) : S.f === '全部' || (S.f === '计分用' ? r.scored : r.layer === S.f));
    $('led').innerHTML = L.map(r => { const a = age(r), pp = r.unit === '%'; return `<tr><td>${esc(r.name)}<small>${esc(name(r.layer))}${r.note ? '，' + esc(r.note) : ''}</small></td><td class="r v">${esc(fv(r.value, r.unit, r.dp, r.signed))}</td><td class="r c">${r.prev == null ? '' : `${esc(fv(r.value - r.prev, pp ? '个百分点' : r.unit, r.dp, 1))}<small>${esc(r.prev_label || '上期')} ${esc(fv(r.prev, r.unit, r.dp, r.signed))}</small>`}</td><td class="ag ${a.old ? 'o' : ''}">${esc(r.as_of)}<small>${a.a ? a.a + ' 天前' : '当期'}</small></td><td class="s"><a href="${esc(/^https?:/.test(r.url) ? r.url : '#ledger')}" target="_blank" rel="noopener">${esc(r.source)}</a></td></tr>`; }).join('') || '<tr><td colspan="5">没有匹配的指标。</td></tr>'; };
  $('flt').addEventListener('click', e => { if (e.target.dataset.f) { S.f = e.target.dataset.f; S.q = $('q').value = ''; go(); } }); $('q').value = S.q; $('q').addEventListener('input', e => { S.q = e.target.value; go(); });
  $('copy').addEventListener('click', e => copy(e.currentTarget, [['层', '指标', '最新', '单位', '观测日', '对比值', '对比期', '来源', '链接'], ...A.map(r => [name(r.layer), r.name, r.value, r.unit, r.as_of, r.prev ?? '', r.prev_label ?? '', r.source, r.url])].map(r => r.join('\t')).join('\n'), '已复制，可粘贴到表格')); go(); }
// method.calc: how every number is computed, what it reads now, and which step of the scale it lands on
function calcs(c) { const g = (dt, dd, big) => `<dt>${esc(dt)}</dt><dd${big ? ' class="big"' : ''}>${esc(dd)}</dd>`;
  return c.rows.map(m => { const r = D.rows.find(r => r.id === m.id); return `<article class="cal" id="m-${esc(m.id)}"><h3>${esc(r.tag || r.id)} ${esc(r.name)} ${pill(r.score)}</h3><p>${esc(m.see)}</p>${m.items.map(i => { const on = i.bands.find(b => b[1] === i.pts) || i.bands.find(b => b[1] - .25 === i.pts); return `<div class="ci"><div><h4>${esc(i.name)}</h4><p>${esc(i.how)}</p></div><div><div class="cx2">${i.calc.map(k => `<div>${esc(k)}</div>`).join('')}</div><div class="bd">${i.bands.map(b => `<span${b === on ? ` style="${chip(b[1])}"` : ''}>${esc(b[0])}<b>${b[1] ? s2(b[1]) : '0'}</b></span>`).join('')}</div></div></div>`; }).join('')}<dl class="cf">${g('这一行合计', m.total, 1)}${m.past ? g('历史月份', m.past) : ''}${m.shown?.length ? g('只展示不计分', m.shown.map(s => s[0] + '：' + s[1]).join('；') + '。') : ''}</dl></article>`; }).join('')
    + (c.total ? `<article class="cal"><h3>${esc(c.total_title || '汇总分')}</h3>${c.total_body ? `<p>${esc(c.total_body)}</p>` : ''}<dl class="cf" style="margin-top:16px">${c.total.map(t => `<dt>${esc(t[0])}</dt><dd><span class="big">${esc(t[1])}</span><br><span class="mut">${esc(t[2])}</span></dd>`).join('')}</dl></article>` : ''); }
function method() { const x = D.method; if (!x) return ''; return sec('method', 'l0', `${head(x)}${x.calc ? calcs(x.calc) : ''}<div class="pts">${(x.points || []).map(p => { const r = D.rows.find(r => r.id === p.id); return `<div><h4><span>${esc(p.id)} ${esc(p.name)}</span>${pill(r.score)}</h4><ul>${p.items.map(i => `<li><span>${esc(i[0])}<span class="mut">，${esc(i[1])}</span></span><b>${i[2] ? s2(i[2]) : '0'}</b></li>`).join('')}</ul></div>`; }).join('')}</div>${x.how ? `<div class="how" style="margin-top:44px">${x.how.map(h => `<div><h4>${esc(h[0])}</h4><p>${esc(h[1])}</p></div>`).join('')}</div>` : ''}`); }

/* ---------- report: a small Markdown reader (headings, lists, tables, quotes, code, links, formulas, {{fig:id}}) ---------- */
let math = [];
function inline(t) { const keep = [], hold = h => `\u0001${keep.push(h) - 1}\u0001`;
  t = t.replace(/\\\$/g, '\u0002').replace(/`([^`]+)`/g, (_, c) => hold(`<code>${esc(c)}</code>`)).replace(/\$([^$\n]+)\$/g, (_, x) => hold(tex(x, 0)));
  return esc(t).replace(/\[([^\]]+)\]\(((?:https?:|#)[^)\s]+)\)/g, (_, a, u) => `<a href="${u}"${u[0] === '#' ? '' : ' target="_blank" rel="noopener"'}>${a}</a>`).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/\u0002/g, '$').replace(/\u0001(\d+)\u0001/g, (_, i) => keep[i]); }
const tex = (x, block) => { math.push(x); return `<span class="math ${block ? '' : 'i'}" data-b="${block ? 1 : ''}"><code>${esc(x.trim())}</code></span>`; };
function markdown(md) { const L = md.replace(/\r/g, '').split('\n'), out = [], toc = []; let i = 0;
  const list = ind => { const ol = /^\s*\d+[.)] /.test(L[i]); let h = ol ? '<ol>' : '<ul>'; while (i < L.length) { const m = /^(\s*)(?:[-*]|\d+[.)]) +(.*)$/.exec(L[i]); if (!m) { if (/^\s*$/.test(L[i]) && /^\s*(?:[-*]|\d+[.)]) /.test(L[i + 1] || '') && L[i + 1].search(/\S/) >= ind) { i++; continue; } break; } const d = m[1].length; if (d < ind) break; if (d > ind) { h = h.replace(/<\/li>$/, '') + list(d) + '</li>'; continue; } h += `<li>${inline(m[2])}</li>`; i++; } return h + (ol ? '</ol>' : '</ul>'); };
  while (i < L.length) { const l = L[i]; let m;
    if (/^\s*$/.test(l)) i++;
    else if (/^```/.test(l)) { const a = []; for (i++; i < L.length && !/^```/.test(L[i]); i++) a.push(L[i]); i++; out.push(`<pre class="scroll"><code>${esc(a.join('\n'))}</code></pre>`); }
    else if (/^\$\$\s*$/.test(l)) { const a = []; for (i++; i < L.length && !/^\$\$\s*$/.test(L[i]); i++) a.push(L[i]); i++; out.push(tex(a.join('\n'), 1)); }
    else if (m = /^(#{2,4}) +(.+)$/.exec(l)) { i++; if (m[1].length === 2) { out.title ??= m[2]; } else if (m[1].length === 3) { const id = 'r' + (toc.length + 1); toc.push([id, m[2]]); out.push(`<h2 id="${id}">${hd(m[2])}</h2>`); } else out.push(`<h3>${inline(m[2])}</h3>`); }
    else if (m = /^\{\{fig:([\w-]+)\}\}\s*$/.exec(l)) { i++; out.push(fig(m[1], 'r')); }
    else if (/^\|/.test(l) && /^\|[\s:|-]+\|\s*$/.test(L[i + 1] || '')) { const cut = r => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => inline(c.trim())), h = cut(l); i += 2; const b = []; while (i < L.length && /^\|/.test(L[i])) b.push(cut(L[i++])); out.push(`<div class="tb ${h.length > 3 ? 'wide' : ''}" tabindex="0"><table><thead><tr>${h.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${b.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); }
    else if (/^>/.test(l)) { const a = []; while (i < L.length && /^>/.test(L[i])) a.push(L[i++].replace(/^> ?/, '')); out.push(`<blockquote>${a.join('\n').split(/\n\s*\n/).map(p => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`).join('')}</blockquote>`); }
    else if (/^\s*(?:[-*]|\d+[.)]) /.test(l)) out.push(list(l.search(/\S/)));
    else { const a = []; while (i < L.length && !/^\s*$/.test(L[i]) && !/^(#{2,4} |\||>|```|\$\$|\{\{fig:|\s*(?:[-*]|\d+[.)]) )/.test(L[i])) a.push(L[i++]); if (!a.length) a.push(L[i++]); out.push(`<p>${inline(a.join('\n')).replace(/\n/g, '<br>')}</p>`); } }
  return { html: out.join('\n'), toc, title: out.title }; }
function report() { if (!D.report) return ''; math = []; const r = markdown(MD), n = checkTopic(D, MD).count;
  return `<div id="report" hidden><header class="b deep rh"><div class="w"><h1>${hd(r.title || '深度报告')}</h1><div class="m"><span>正文 ${nf(n)} 字</span><span>数据截至 ${pl(D.meta.cutoff)}</span><button class="copy" id="cp-md" type="button">复制 Markdown</button></div></div></header><div class="b"><div class="w rp"><nav class="toc" aria-label="报告目录">${r.toc.map(t => `<a href="#${t[0]}">${esc(t[1])}</a>`).join('')}</nav><article class="md">${r.html}</article></div></div></div>`; }
function reportRun() { if (!D.report) return; const btn = $('cp-md'), out = () => MD.replace(/\{\{fig:([\w-]+)\}\}/g, (_, k) => D.charts[k] ? figMd(k) : '');
  btn.addEventListener('click', async () => { if (!await copy(btn, out(), '已复制，可粘贴到 Notion') && !$('raw')) { const t = document.createElement('textarea'); t.id = 'raw'; t.className = 'raw'; t.readOnly = true; t.value = out(); t.setAttribute('aria-label', '报告的 Markdown 原文'); document.querySelector('.md').prepend(t); t.select(); } });
  if (!math.length) return; const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.11/', css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = CDN + 'katex.min.css'; js.src = CDN + 'katex.min.js';
  js.onload = () => document.querySelectorAll('.math').forEach(e => { try { window.katex.render(e.textContent, e, { displayMode: !!e.dataset.b, throwOnError: true }); } catch { } }); document.head.append(css, js); }

/* ---------- prompt: only in the template itself ---------- */
function promptView() { if (!D.prompt) return ''; return `<div id="prompt" hidden><section class="b"><div class="w pp"><div><h2>换成你的主题</h2><p style="margin-top:14px">填好题目，复制 prompt，发给 Claude。它会照这份模版做出一个新的 artifact：看板和深度报告都换成你的内容，版式不变。</p>
  <label for="p-topic">主题</label><input id="p-topic" type="text" placeholder="例如：中国房地产周期、全球半导体产业链、某家公司"><label for="p-focus">侧重点 <small>可以不填</small></label><textarea id="p-focus" rows="3" placeholder="例如：重点看库存和价格的先后关系，时间从 2010 年开始"></textarea><button class="pbtn" id="p-copy" type="button">复制 prompt</button>
  <ol><li>数据从哪来、分几层、怎么打分，prompt 里都写了规则，查不到的数不许编。</li><li>“深度报告”一栏要写 7,500 到 9,000 字，图表嵌在正文里，末尾附可点击的来源。</li><li>主题色只由一个数字控制，默认沿用现在的深海蓝绿。</li></ol></div><pre class="pt" id="p-text" tabindex="0"></pre></div></section></div>`; }
function promptRun() { if (!D.prompt) return; const text = () => PROMPT.replace(/\[\[(主题|侧重点)\]\]/g, (_, k) => k === '主题' ? S.topic.trim() || '（在这里写主题）' : S.focus.trim() || '没有特别要求，由你判断最重要的问题'), go = () => $('p-text').textContent = text();
  for (const k of ['topic', 'focus']) { $('p-' + k).value = S[k]; $('p-' + k).addEventListener('input', e => { S[k] = e.target.value; go(); }); } $('p-copy').addEventListener('click', e => copy(e.currentTarget, text(), '已复制，发给 Claude 即可')); go(); }

/* ---------- frame ---------- */
const VIEW = ['overview', 'report', 'prompt'], tabs = () => D.tabs || [];   // tabs: extra views, each drawn by its own script through window.TABS[id]
function bar() { const s = [['layers', D.layers, '分层'], ['sim', D.sim, '情景实验'], ['matrix', D.matrix, '对比'], ['chains', D.chains, '传导链'], ['ledger', D.ledger, '台账'], ['method', D.method, '方法']].filter(x => x[1]);
  return `<div class="b deep bar"><nav class="w scroll" id="nav" aria-label="导航"><b><a href="#top">${esc(D.meta.short || D.meta.title)}</a></b><a class="t" href="#top" data-v="overview">总览</a>${D.report ? '<a class="t" href="#report" data-v="report">深度报告</a>' : ''}${tabs().map(t => `<a class="t" href="#${t.id}" data-v="${t.id}">${esc(t.nav)}</a>`).join('')}${D.prompt ? '<a class="t" href="#prompt" data-v="prompt">用这个模版</a>' : ''}${s.map(x => `<a class="s" data-in="overview" href="#${x[0]}">${esc(x[1].nav || x[2])}</a>`).join('')}${tabs().flatMap(t => (t.links || []).map(l => `<a class="s" data-in="${t.id}" href="#${l[0]}">${esc(l[1])}</a>`)).join('')}</nav></div>`; }
const kit = { esc, nf, sg, hd, pl, showTip, hideTip };
let cur = 'overview';
function view(v) { if (!$(v)) v = 'overview'; const same = v === cur; cur = v; for (const k of VIEW) if ($(k)) $(k).hidden = k !== v; document.querySelectorAll('#nav .s').forEach(a => a.hidden = a.dataset.in !== v); document.querySelectorAll('#nav .t').forEach(a => a.dataset.v === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); hideTip(); if (!same && v === 'overview') lensBuild?.(); spy(); return same; }
function route(jump) { const id = decodeURIComponent(location.hash.slice(1)), t = id && $(id), v = !t ? 'overview' : VIEW.find(k => $(k)?.contains(t)) || 'overview'; view(v); if (!t || id === 'top' || VIEW.includes(id)) { if (jump) scrollTo(0, 0); } else t.scrollIntoView(); }
function spy() { const rep = cur === 'report', as = [...document.querySelectorAll(rep ? '.toc a' : '#nav .s:not([hidden])')], nav = $('nav'); let c = null; for (const a of as) { const e = document.querySelector(a.getAttribute('href')); if (e && e.getBoundingClientRect().top <= innerHeight * .3) c = a; }
  for (const a of as) if ((a === c) !== a.hasAttribute('aria-current')) { a === c ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); if (a === c && !rep) nav.scrollLeft = a.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + a.offsetWidth / 2; } if (!c && !rep) nav.scrollLeft = 0; }

const start = async st => { if (st?.S) S = { ...S, ...st.S };
  const get = async (f, t) => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw new Error(f + ' ' + r.status); return r[t](); };
  try { D = await get('topic.json', 'json'); [MD, PROMPT] = await Promise.all([D.report ? get(D.report, 'text') : '', D.prompt ? get(D.prompt, 'text') : '']);
    await Promise.all(tabs().map(async t => { VIEW.push(t.id); const css = document.createElement('link'), js = document.createElement('script'); css.rel = 'stylesheet'; css.href = t.css; js.src = t.js; document.head.append(css, js); [t.d] = await Promise.all([get(t.data, 'json'), new Promise((ok, no) => { js.onload = ok; js.onerror = () => no(new Error(t.js)); })]); })); } catch (e) { app.innerHTML = `<div class="b deep hero"><div class="w top"><p>数据没有载入：${esc(e.message)}。请刷新重试。</p></div></div>`; return; }
  const bad = checkTopic(D, MD).errors; if (bad.length) console.error('topic.json 或 report.md 有问题：\n' + bad.join('\n'));
  const root = document.documentElement; if (Number.isFinite(D.meta.hue)) root.style.setProperty('--h', D.meta.hue); root.dataset.neg = D.scale.neg.color;
  const b = D.meta.banner;
  try { app.innerHTML = bar() + (bad.length ? `<div id="err" style="display:block"><b>数据有 ${bad.length} 处问题：</b>${bad.slice(0, 6).map(esc).join('；')}</div>` : '') + `<div id="overview">${b ? `<div class="b deep note"><div class="w"><p>${esc(b.text)}</p>${b.link ? `<a href="${esc(b.href)}">${esc(b.link)}</a>` : ''}</div></div>` : ''}${hero()}<main>${idea()}${layers()}${sim()}${matrix()}${chains()}${ledger()}${method()}</main></div>${report()}${tabs().map(t => `<div id="${t.id}" hidden>${window.TABS[t.id].html(t.d, kit)}</div>`).join('')}${promptView()}<footer class="b deep foot"><div class="w sm mut"><p>数据截至 ${pl(D.meta.cutoff)}。${esc(D.meta.footer || '')}</p></div></footer>`;
    plot(); mountAll(app); simRun(); ledRun(); reportRun(); tabs().forEach(t => window.TABS[t.id].run($(t.id), t.d, kit)); promptRun(); } catch (e) { console.error(e); app.insertAdjacentHTML('afterbegin', `<div id="err" style="display:block">页面没有画完：${esc(e.message)}</div>`); }
  let t = 0; addEventListener('scroll', () => { hideTip(); t ||= requestAnimationFrame(() => { t = 0; spy(); }); }, { passive: true }); addEventListener('hashchange', () => route(true));
  $('nav').addEventListener('click', e => { const a = e.target.closest('a'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); route(true); } });
  window.claude?.hot?.snapshot?.(() => ({ S })); route(false); };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
