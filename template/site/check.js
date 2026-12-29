// Checks topic.json and report.md. The page runs it on load and shows any error; on a computer: node check.js topic.json report.md
function checkTopic(D, md) {
  const E = [], N = [], bad = (c, t) => { if (!c) E.push(t); }, arr = x => Array.isArray(x) ? x : [], num = Number.isFinite;
  bad(D.meta?.title && D.meta?.cutoff, 'meta 缺 title 或 cutoff');
  bad(D.hero?.headline && D.hero?.lead, 'hero 缺 headline 或 lead');
  for (const k of ['neg', 'pos']) bad(D.scale?.[k]?.name && /^(warm|cool)$/.test(D.scale[k].color), `scale.${k} 要有 name，color 只能是 warm 或 cool`);
  const rows = arr(D.rows), ids = rows.map(r => r.id);
  bad(rows.length >= 3 && rows.length <= 8, `rows 应为 3 到 8 层，现在 ${rows.length}`);
  for (const r of rows) bad(r.name && num(r.score) && Math.abs(r.score) <= 2, `rows.${r.id} 的 name 或 score 不对，分数在 −2 到 +2 之间`);
  const H = D.history, I = {};
  if (H) {
    const P = arr(H.periods), n = P.length;
    bad(n >= 8, 'history.periods 至少 8 期'); bad(P.every((p, i) => !i || p > P[i - 1]), 'history.periods 必须从早到晚且不重复');
    for (const r of rows) { const v = arr(H.rows?.[r.id]); bad(v.length === n, `history.rows.${r.id} 有 ${v.length} 期，应为 ${n}`); bad(v.every(x => x == null || Math.abs(x) <= 2), `history.rows.${r.id} 有超出 ±2 的分数`); bad(v.at(-1) === r.score, `history.rows.${r.id} 最后一期应等于当前分数 ${r.score}`); }
    for (const x of arr(H.ind)) { I[x.id] = x; bad(ids.includes(x.row), `history.ind.${x.id} 的 row 不存在`); bad(arr(x.v).length === n, `history.ind.${x.id} 有 ${arr(x.v).length} 期，应为 ${n}`); bad(num(x.dp), `history.ind.${x.id} 缺 dp`); if (x.v?.at(-1) == null) N.push(`${x.name} 没有当前读数`); }
    for (const e of arr(H.events)) bad(P.includes(e[0]), `事件 ${e[1]} 的时间 ${e[0]} 不在 periods 里`);
    if (H.default) bad(P.includes(H.default), 'history.default 不在 periods 里');
  } else N.push('没有 history：首屏不画条纹和放大镜');
  for (const [k, c] of Object.entries(D.charts || {})) {
    bad(c.title, `图 ${k} 没有标题`); bad(/^(line|stack|bars|flow)$/.test(c.type), `图 ${k} 的 type 不对`); if (!c.sub) N.push(`图 ${k} 没写单位、来源和截止日`);
    for (const s of arr(c.series)) bad(s.ind ? I[s.ind] : arr(s.data).length > 1, `图 ${k} 的序列 ${s.name || s.ind} 没有数据`);
    if (/bars|flow/.test(c.type)) bad(arr(c.items).length > 1, `图 ${k} 缺 items`); else bad(arr(c.series).length > 0, `图 ${k} 缺 series`);
  }
  const chart = (k, where) => bad(D.charts?.[k], `${where} 引用了不存在的图 ${k}`);
  if (D.layers) { bad(arr(D.layers.items).map(x => x.id).join() === ids.join(), 'layers.items 的顺序要和 rows 一致'); for (const l of arr(D.layers.items)) { bad(l.title && l.body, `层 ${l.id} 缺 title 或 body`); arr(l.charts).forEach(k => chart(k, `层 ${l.id}`)); } }
  if (D.sim) { const s = arr(D.sim.inputs).map(x => x.id); for (const x of arr(D.sim.inputs)) bad(x.value >= x.min && x.value <= x.max, `实验的 ${x.name} 初值超出范围`); for (const t of arr(D.sim.result?.terms)) bad(num(t.k) && arr(t.of).every(o => s.includes(o)), '实验的 terms 引用了不存在的输入'); bad(num(D.sim.result?.base), '实验缺 result.base'); }
  if (D.matrix) for (const r of arr(D.matrix.rows)) bad(arr(r.cells).length === arr(D.matrix.cols).length, `对比表 ${r.name} 的格数和列数不一致`);
  if (D.chains) for (const c of arr(D.chains.items)) for (const s of arr(c.steps)) bad([s.value, s.threshold, s.min, s.max].every(num) && s.min < s.max && /^[<>]=?$/.test(s.op), `传导链“${s.text}”的数字或 op 不全`);
  if (D.method?.calc) { bad(arr(D.method.calc.rows).map(x => x.id).join() === ids.join(), 'method.calc.rows 的顺序要和 rows 一致'); for (const m of arr(D.method.calc.rows)) for (const i of arr(m.items)) bad(i.how && arr(i.calc).length && arr(i.bands).some(b => b[1] === i.pts || b[1] - .25 === i.pts), `方法里“${i.name}”缺公式、代入或对应的档位`); }
  if (D.ledger) for (const r of arr(D.ledger.readings)) bad(r.as_of && r.source && /^https?:/.test(r.url || ''), `台账 ${r.name} 缺日期、来源或链接`);
  else N.push('没有台账');
  let count = 0;
  if (D.report) {
    bad(typeof md === 'string' && md.trim(), 'report.md 没有载入'); md ||= '';
    const h3 = [...md.matchAll(/^### +(.+)$/gm)].map(m => m[1].trim()), main = h3.filter(x => !/资料来源/.test(x));
    bad(/^## +\S/m.test(md), '报告缺 “## ” 总标题'); bad(main.length >= 3 && main.length <= 5, `报告应有 3 到 5 个 “### ” 章节，现在 ${main.length}`); bad(h3.length > main.length, '报告缺 “### 资料来源”');
    const src = md.split(/\n### *资料来源/)[1] || ''; bad((src.match(/\]\(https?:/g) || []).length >= 3, '资料来源里的链接少于 3 条');
    for (const m of md.matchAll(/\{\{fig:([\w-]+)\}\}/g)) chart(m[1], '报告'); bad(!/〔|TODO|XXX/.test(md), '报告里还有没填的占位');
    count = (md.split(/\n### *资料来源/)[0].match(/[\u4e00-\u9fff]/g) || []).length;
    if (count < 7500 || count > 9000) N.push(`报告正文 ${count} 个汉字，正式稿要求 7,500 到 9,000`);
  } else N.push('没有深度报告');
  if (D.meta?.banner || D.prompt) N.push('meta.banner 和 prompt 只属于模版本身，正式页面要删掉');
  return { errors: E, notes: N, count };
}
if (typeof module !== 'undefined' && typeof require !== 'undefined' && require.main === module) {
  const fs = require('fs'), D = JSON.parse(fs.readFileSync(process.argv[2] || 'topic.json', 'utf8')), r = checkTopic(D, D.report ? fs.readFileSync(process.argv[3] || 'report.md', 'utf8') : null);
  r.errors.forEach(e => console.log('错误：' + e)); r.notes.forEach(e => console.log('提示：' + e)); console.log(r.errors.length ? `有 ${r.errors.length} 处错误` : `通过，报告正文 ${r.count} 个汉字`); process.exit(r.errors.length ? 1 : 0);
}
