# SilverDashboard

## 全球流动性剖面

一页中文网页，把全球与美国、欧元区、日本、中国、英国的流动性拆成六层，每层都有量、价、缓冲、规则分和来源。

```
data/readings.json    68 项读数，一行一条：数值、观测日、对比值、下次发布日、来源
data/series/*.csv     时间序列
data/notes.json       页面文字，{id} 会替换成最新数值
data/chains.json      三条传导链的条件与阈值
data/issues.json      往期分数
scripts/fetch.py      从公开接口刷新 data/（无需密钥）
scripts/rules.py      打分规则，−2 紧到 +2 松
scripts/build.py      生成 site/data/liquidity.json
site/                 要发布的网页
tests/                复现往期报告分数、核对恒等式与来源
```

### 更新

```bash
python3 scripts/fetch.py                  # 抓不到的来源保留旧值并报告
python3 scripts/build.py                  # 重算分数、方向、传导链
python3 -m unittest discover -s tests
```

然后重新发布 `site/data/liquidity.json`，`site/index.html` 不用动。

- 没有免费接口的读数（人民银行、BIS、香港金管局、ICI、英国央行等）在 `data/readings.json` 手工改数值、日期和来源。
- `notes.json` 里的标题和判断是人写的。某层评级变化时，`build.py` 会列出要重写的层，页面也会在该层提示。改完文字后，更新 `judged_on` 和 `judged_scores`。
- 出新一期后，把当期分数追加到 `data/issues.json`，下一期就能对比。

### 口径

- 央行资产同比按最新汇率折算两端，避免美元涨跌造成假的扩表或缩表。
- 首屏条纹是用同一套规则逐月回算的，缺输入的月份留空，不插值。
- 首屏放大镜读的是 `history.ind`（`scripts/build.py` 的 `indicators()`）：每个指标一条逐月序列，最后一格是现在。余额和政策利率取月末，价格取月均，没有收录的月份为 `null`。加指标时在 `indicators()` 里多写一行 `add(...)` 即可，页面会自动显示。放大镜关掉后，条纹下方只显示现在的读数；开关状态记在浏览器里。
- 各层规模口径有重叠，不能相加。

## 剖面研究模版（`template/`）

把流动性页面的版式抽成可换主题的模版，导航栏多一栏“深度报告”。

| 文件 | 作用 |
| --- | --- |
| `template/site/index.html`、`style.css`、`page.js`、`check.js` | 外壳、样式、渲染程序、自检，与主题无关 |
| `template/site/topic.json` | 看板的全部内容和数据 |
| `template/site/report.md` | 深度报告，图表用 `{{fig:id}}` 嵌入 |
| `template/site/prompt.md` | 换主题时发给 Claude 的 prompt |
| `template/build_example.py`、`example_data.py`、`report.src.md` | 用 FRED 数据生成示范主题“美国经济周期” |

```bash
cd template && python3 build_example.py                    # 重新生成示范数据
cd site && node check.js topic.json report.md              # 自检
python3 -m http.server                                     # 本地预览
```

换主题色只改 `topic.json` 里的 `meta.hue`。

## 流动性更新报告（`report/`）

用模版的版式，把流动性页面的数据和一篇完整的深度报告装在一起。页面程序和样式直接取自 `template/site/`，这里只放数据、文字和计算。

| 文件 | 作用 |
| --- | --- |
| `report/fetch.py` | 从 FRED、纽约联储、财政部补充银行资产、评级利差、债务上限、常备回购等数据，写入 `report/data/extra.json`；`python3 fetch.py flow` 只更新流动性地图用的 `flow.json` |
| `report/text.py` | 总览页的标题、说明、情景和日程 |
| `report/calc.py` | 打印报告里所有自己算的数字，改稿时用来对照 |
| `report/build.py` | 合并 `site/data/liquidity.json` 和补充数据，生成 `report/site/topic.json` |
| `report/site/report.md` | 深度报告正文 |
| `report/flow.py` | “流动性地图”一栏的文字和数字，水位按 H.4.1 周三数据算出，写入 `report/site/flow.json` |
| `report/site/flow.js`、`flow.css` | “流动性地图”的水箱、水管、动作按钮和下面各节的画法 |

```bash
python3 scripts/fetch.py && python3 scripts/build.py      # 先更新流动性页面的数据
cd report && python3 fetch.py && python3 build.py          # 再更新报告的看板
python3 calc.py                                            # 核对正文里的计算
node site/check.js site/topic.json site/report.md          # 自检
```

要再加一栏，在 `topic.json` 的 `tabs` 里写上 id、栏名、脚本、样式和数据文件，脚本把 `html` 和 `run` 放进 `window.TABS[id]`。

更新数据以后，`report.md`、`text.py` 和 `flow.py` 里的判断要重新写，程序不会替你改结论。
