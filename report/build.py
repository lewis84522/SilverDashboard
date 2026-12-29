"""Turn the liquidity dashboard into the template's topic.json, with a full report beside it.

    python3 scripts/fetch.py && python3 scripts/build.py     # dashboard data
    python3 report/fetch.py                                  # extra series used only here
    python3 report/build.py                                  # writes report/site

Page text lives in text.py, the report itself in site/report.md. Every number the report derives is printed by facts().
"""
import csv
import json
import re
import shutil
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent
SITE = HERE / "site"
D = json.loads((ROOT / "site/data/liquidity.json").read_text(encoding="utf8"))
X = json.loads((HERE / "data/extra.json").read_text())
PL = [{k: (v if k == "date" else float(v or 0)) for k, v in r.items()} for r in csv.DictReader(open(ROOT / "data/series/us_plumbing.csv"))]
RD = {r["id"]: r for r in D["readings"]}
H, M = D["history"], D["history"]["months"]
at = lambda s, d: [v for a, v in s if a <= d][-1]
rd = lambda k: RD[k]["value"]
tag = {"L5P": "L5", "L5R": "L5"}
IDS = ["fed", "ecb", "boj", "g3", "reserves", "rrp", "tga", "spread", "netliq", "broad", "broad3", "usdjpy", "usdcny", "m2", "m2yoy", "m2acc", "m3",
       "mmf", "stable", "stable3", "ffr", "dfr", "bojr", "pbocr", "ust10", "tp10", "hy", "ig", "vix", "nfci"]
PRICE = {"ffr_upper", "ecb_dfr", "boj_rate", "boe_rate", "pboc_rate", "ust2", "ust10", "real10", "tp10", "jgb10", "bund10", "gilt10", "cgb10", "brent", "core_pce", "jan_hike"}
SCORED = {"fed_assets", "ecb_assets", "boj_assets", "pboc_assets", "rmp", "reserves", "tga", "on_rrp", "rrp_wed", "sofr", "iorb", "broad_dollar", "us_m2_yoy",
          "stablecoin", "ffr_upper", "ecb_dfr", "boj_rate", "boe_rate", "pboc_rate", "ust10", "tp10", "hy_oas", "ig_oas", "vix", "nfci"}

# reserve management purchases announced for each monthly period (start date, bn): newyorkfed.org, "Treasury Securities Operational Details"
RMP = [("2025-12-12", 40), ("2026-01-15", 40), ("2026-02-13", 40), ("2026-03-13", 40), ("2026-04-14", 25), ("2026-05-14", 10), ("2026-06-12", 10), ("2026-07-14", 10), ("2026-08-14", 0), ("2026-09-15", 0),
       ("2026-10-15", 0), ("2026-11-16", 0), ("2026-12-14", 10)]


def facts():
    """Numbers derived here and quoted in the report."""
    F = {}
    ba = X["bank_assets"]
    F["ratio"] = [[r["date"], round(r["reserves"] / at(ba, r["date"]) * 100, 2)] for r in PL if r["date"] >= ba[0][0]]
    w0, w1 = PL[-1], ba[-1]
    F["ratio_now"] = F["ratio"][-1]
    F["ratio_low"] = min((v, d) for d, v in F["ratio"] if d >= "2021")
    F["ratio_below"] = [d for d, v in F["ratio"] if v < F["ratio_low"][0]][-1]
    prev = at(ba, f"{int(w1[0][:4]) - 1}{w1[0][4:]}")
    F["ba_yoy"] = (w1[1] / prev - 1) * 100
    F["need_year"] = w0["reserves"] * (w1[1] / prev - 1)
    F["room"] = X["debt"][-1][2] - X["debt"][-1][1]
    F["room_date"] = X["debt"][-1][0]
    P = {r["date"]: r for r in PL}
    F["rebuild"] = [[a, b, {k: round(P[b][k] - P[a][k], 1) for k in ("tga", "on_rrp", "reserves", "total_assets")}] for a, b in
                    (("2023-05-31", "2023-08-30"), ("2025-07-02", "2025-10-29"))]
    F["drain"] = [[a, b, {k: round(P[b][k] - P[a][k], 1) for k in ("tga", "on_rrp", "reserves", "total_assets")}] for a, b in
                  (("2023-01-18", "2023-05-31"), ("2025-01-22", "2025-07-02"))]
    F["q1"] = {n: round(w0["reserves"] - (rd("tga_target") - w0["tga"]) + b, 1) for n, b in (("none", 0), ("ten", 30), ("db", 90))}
    F["q1"]["jan"] = round(w0["reserves"] - (1025 - w0["tga"]) + 10, 1)  # Treasury: account may peak near 1.025 trillion in late January
    F["ccc_bb"] = {d: round(at(X["ccc"], d) - at(X["bb"], d), 2) for d in ("2025-12-31", "2026-06-30", X["ccc"][-1][0])}
    F["bills_yoy"] = (X["bills"][-1][1] - at(X["bills"], "2025-12-24")) / 1000
    F["mbs_yoy"] = (X["mbs"][-1][1] - at(X["mbs"], "2025-12-24")) / 1000
    F["broad3"] = (X["broad"][-1][1] / at(X["broad"], "2026-09-24") - 1) * 100
    F["over5"] = {y: sum(1 for d, v in SPREAD if d[:4] == y and v > 5) for y in ("2025", "2026")}
    return F


SPREAD = [[r["date"], round((float(r["sofr"]) - float(r["iorb"])) * 100)] for r in csv.DictReader(open(ROOT / "data/series/credit.csv")) if r["sofr"] and r["iorb"]]
F = facts()


def main():
    import flow
    from text import text
    T = text(D, X, F, RD)
    ind = [dict(id=i, **x) for i, x in zip(IDS, H["ind"], strict=True)]
    assert [x["name"] for x in ind][4:8] == ["准备金", "隔夜逆回购", "财政部账户", "SOFR 减 IORB"] and ind[24]["name"] == "美国 10 年期"
    wk = lambda k, a, n=5: [r for i, r in enumerate([r for r in X[k] if r[0] >= a][::-1]) if i % n == 0][::-1]
    B = lambda v: v / 1000
    ln = lambda key, *s, **k: dict(type="line", title=T["charts"][key][0], sub=T["charts"][key][1], series=[dict(name=n, **({"ind": q} if isinstance(q, str) else {"data": q})) for n, q in s], **k)
    bars = lambda key, items, strong=(), **k: dict(type="bars", title=T["charts"][key][0], sub=T["charts"][key][1], items=[dict(name=n, v=v, strong=i in strong) for i, (n, v) in enumerate(items)], **k)
    rb = F["rebuild"]
    charts = {
        "gap": ln("gap", ("资金价格", [list(x) for x in zip(M, H["rows"]["L5P"]) if x[1] is not None]), ("风险偏好", [list(x) for x in zip(M, H["rows"]["L5R"]) if x[1] is not None]), y=[-2, 2], unit="分", dp=2),
        "g3": ln("g3", ("三家合计同比", "g3"), ref=[[0, ""]]),
        "plumb": dict(type="stack", title=T["charts"]["plumb"][0], sub=T["charts"]["plumb"][1], series=[dict(name="准备金", ind="reserves"), dict(name="隔夜逆回购", ind="rrp"), dict(name="财政部账户", ind="tga")], axis=.001),
        "ratio": ln("ratio", ("准备金占银行资产", [r for i, r in enumerate(F["ratio"][::-1]) if i % 2 == 0][::-1]), ref=[[F["ratio_now"][1], "现在"]], unit="%", dp=1),
        "sofr": ln("sofr", ("SOFR 减 IORB", [r for r in SPREAD if r[0] >= "2025-09-01"]), ref=[[5, "警戒线"]], unit="个基点", dp=0),
        "usd": ln("usd", ("广义美元指数", wk("broad", "2022-01-01")), unit="", dp=1),
        "jpy": ln("jpy", ("美元兑日元", "usdjpy"), ref=[[160, "160"]]),
        "m2": ln("m2", ("美国 M2", "m2yoy"), ("欧元区 M3", "m3"), ref=[[0, ""]]),
        "mmf": ln("mmf", ("货币市场基金", "mmf"), area=True, axis=.001),
        "stable": ln("stable", ("稳定币", "stable"), area=True, axis=10),
        "policy": ln("policy", ("美联储", "ffr"), ("欧央行", "dfr"), ("日本央行", "bojr"), step=True),
        "us10": ln("us10", ("10 年期", wk("dgs10", "2020-01-01")), ("实际收益率", wk("real10", "2020-01-01")), unit="%", dp=2),
        "hy": ln("hy", ("高收益债利差", wk("hy", "2023-12-29")), unit="%", dp=2),
        "tiers": ln("tiers", ("CCC 及以下", wk("ccc", "2023-12-29")), ("BB", wk("bb", "2023-12-29")), unit="%", dp=2, area=False),
        "vix": ln("vix", ("VIX", wk("vix", "2024-01-01", 1)), unit="", dp=1),
        "room": ln("room", ("法定上限剩余空间", [[d, round(l - s, 1)] for d, s, l in X["debt"]]), area=True, unit="十亿美元", dp=0, axis=.001),
        "rebuild": bars("rebuild", [("2023 年，逆回购垫付", -rb[0][2]["on_rrp"]), ("2023 年，准备金减少", -rb[0][2]["reserves"]), ("2025 年，逆回购垫付", -rb[1][2]["on_rrp"]), ("2025 年，准备金减少", -rb[1][2]["reserves"])], unit="十亿美元", dp=0, strong=(1, 3)),
        "q1": bars("q1", [(n, rd("reserves") - F["q1"][k]) for n, k in (("1 月末高点，已买 100 亿", "jan"), ("3 月末，一分不买", "none"), ("3 月末，每月买 100 亿", "ten"), ("3 月末，德意志银行的节奏", "db"))], unit="十亿美元", dp=0),
        "rmp": bars("rmp", [(f"{a[2:4]} 年 {int(a[5:7])} 月", v) for a, v in RMP], unit="十亿美元", dp=0),
        "path": dict(type="flow", title=T["charts"]["path"][0], sub=T["charts"]["path"][1], items=T["path"]),
    }
    S = {r["id"]: r for r in D["rows"]}
    old = D["issues"][-2] if D["issues"][-1]["date"] == D["meta"]["cutoff"] else D["issues"][-1]
    I = D["identity"]
    norm = lambda s: s.replace("-", "−") if re.match(r"^-\d", s) else s.replace(" -", " −")
    led = [dict(name=r["name"], layer=("L5P" if r["id"] in PRICE else "L5R") if r["layer"] == "L5" else r["layer"], value=r["value"], dp=r["dp"], unit=r["unit"], prev=r.get("prev"), prev_label=r.get("prev_label"),
                as_of=r["as_of"], freq=r["freq"], next=r.get("next"), source=r["source"], url=r["url"], note=r.get("note"), scored=r["id"] in SCORED, signed=False) for r in D["readings"]]
    fr = "https://fred.stlouisfed.org/series/"
    ex = lambda n, l, v, dp, u, a, f, s, url, note=None, prev=None, pl=None: dict(name=n, layer=l, value=v, dp=dp, unit=u, prev=prev, prev_label=pl, as_of=a, freq=f, source=s, url=url, note=note, scored=False, signed=False)
    led += [ex("债务上限剩余空间", "L1", round(F["room"], 1), 1, "十亿美元", F["room_date"], "d", "财政部每日报表，本页计算", "https://fiscaldata.treasury.gov/datasets/daily-treasury-statement/debt-subject-to-limit", "上限 41.104 万亿美元"),
            ex("准备金占银行总资产", "L1", F["ratio_now"][1], 2, "%", F["ratio_now"][0], "w", "美联储 H.4.1 与 H.8，本页计算", fr + "TLAACBW027SBOG", "银行总资产取最近一周", 11.57, "2025-10-29"),
            ex("广义美元指数（日度）", "L2", round(X["broad"][-1][1], 2), 2, "指数", X["broad"][-1][0], "d", "美联储 H.10（FRED DTWEXBGS）", fr + "DTWEXBGS", None, round(at(X["broad"], "2026-09-24"), 2), "9/24"),
            ex("联储持有的短期国债", "L0", round(X["bills"][-1][1] / 1000, 1), 1, "十亿美元", X["bills"][-1][0], "w", "美联储 H.4.1（FRED WSHOBL）", fr + "WSHOBL", None, round(at(X["bills"], "2025-12-24") / 1000, 1), "一年前"),
            ex("美国银行总资产", "L3", round(X["bank_assets"][-1][1], 1), 1, "十亿美元", X["bank_assets"][-1][0], "w", "美联储 H.8（FRED TLAACBW027SBOG）", fr + "TLAACBW027SBOG", None, round(at(X["bank_assets"], "2025-12-17"), 1), "一年前"),
            ex("CCC 及以下利差", "L5R", X["ccc"][-1][1], 2, "%", X["ccc"][-1][0], "d", "ICE BofA（FRED BAMLH0A3HYC）", fr + "BAMLH0A3HYC", None, at(X["ccc"], "2025-12-31"), "2025 年末"),
            ex("BB 利差", "L5R", X["bb"][-1][1], 2, "%", X["bb"][-1][0], "d", "ICE BofA（FRED BAMLH0A1HYBB）", fr + "BAMLH0A1HYBB", None, at(X["bb"], "2025-12-31"), "2025 年末")]
    run = 0
    for _, v in reversed(SPREAD):
        if v <= 5:
            break
        run += 1

    def st(s):
        if s["metric"] == "sofr_iorb_bp":
            return dict(text=s["text"], value=run, op=">=", threshold=3, min=0, max=6, dp=0, unit="天", then=s["then"])
        return dict(text=s["text"], value=s["value"], op=s["op"], threshold=s["at"], min=s["scale"][0], max=s["scale"][1], dp=s["dp"], unit=s["unit"], then=s["then"])

    topic = dict(
        meta=dict(title=T["title"], short=T["short"], cutoff=D["meta"]["cutoff"], built=D["meta"]["built"], hue=219, footer=T["footer"]),
        hero=T["hero"], scale=dict(neg=dict(name="紧", color="warm"), pos=dict(name="松", color="cool")),
        rows=[dict(id=r["id"], tag=tag.get(r["id"], r["id"]), name=r["name"], score=r["score"]) for r in D["rows"]],
        history=dict(periods=M, rows={k: v[:-1] + [S[k]["score"]] for k, v in H["rows"].items()}, ind=ind, default="2023-03", missing="没有收集到", notes={k: v for k, v in H["policy"].items() if k in M},
                     events=[["2020-03", "疫情放水", "疫情冲击，联储降到零利率并重启量化宽松"], ["2022-03", "联储加息", "联储结束零利率，开始 2022 到 2023 年的加息"], ["2023-03", "硅谷银行", "硅谷银行倒闭，联储开出紧急贷款", 1],
                             ["2024-08", "套息平仓", "日元套息平仓，VIX 盘中急升", 1], ["2025-12", "联储重启购债", "联储停止缩表，开始储备管理购债"]], foot=T["foot"]),
        gauges=[dict(name=n, note=t, value=D["gauges"][k], prev=old["gauges"][k], prev_label=old["label"]) for k, n, t in (("quantity", "数量", "前五行"), ("price", "价格", "资金价格"), ("risk", "风险偏好", "最后一行"), ("composite", "综合", "全部"))],
        idea=dict(T["idea"], bars=dict(title="几层美元放在同一把尺子上", sub="万亿美元", unit="万亿美元", dp=2, items=[dict(name=x["name"], v=x["v"]) for x in D["scale"]])),
        layers=dict(nav="分层", items=[dict(id=k, tag=tag.get(k, k), name=S[k]["name"], **T["layers"][k]) for k in S]),
        charts=charts,
        sim=dict(T["sim"], inputs=[dict(id="a", name="美联储总资产", unit="十亿美元", dp=0, min=6400, max=7200, step=5, value=I["total"]), dict(id="t", name="财政部账户", unit="十亿美元", dp=0, min=100, max=1200, step=5, value=I["tga"]),
                                   dict(id="r", name="隔夜逆回购", unit="十亿美元", dp=0, min=0, max=400, step=5, value=I["rrp"])],
                 result=dict(name="银行准备金", unit="十亿美元", dp=1, base=-I["other"], now=I["reserves"], now_label="现在", min=2500, max=3900, terms=[dict(k=1, of=["a"]), dict(k=-1, of=["t"]), dict(k=-1, of=["r"])],
                             marks=[[2827.9, "去年 10 月低点"]],
                             verdicts=[dict(below=2827.9, score=-2, text="低于 2025 年 10 月 29 日的 2.83 万亿，当时联储宣布停止缩表"), dict(below=2950, score=-1, text="落在 2025 年四季度的区间，回购利率那时常越过 IORB"),
                                       dict(below=3300, score=0, text="和 2026 年大部分时间相近"), dict(below=9999, score=1, text="准备金比 2026 年多数时候宽裕")]),
                 presets=[dict(name=n, set={**dict(a=I["total"]), **s}) for n, s in T["presets"]]),
        matrix=dict(nav="经济体", title=D["notes"]["matrix"]["title"], body=D["notes"]["matrix"]["body"], cols=[dict(name=c["name"], sub=f"{c['tight']} 项收紧，{c['loose']} 项放松") for c in D["matrix"]["cols"]],
                    rows=[dict(name=r["name"], sub=r["what"], cells=[dict(main=norm(r["cells"][c["id"]]["main"]), sub=norm(r["cells"][c["id"]]["sub"]), score=r["cells"][c["id"]]["dir"]) for c in D["matrix"]["cols"]]) for r in D["matrix"]["rows"]],
                    note="灰色表示缺少可比的历史值，不作判断。"),
        chains=dict(nav="传导链", title=D["notes"]["chains"]["title"], body=D["notes"]["chains"]["body"], items=[dict(name=c["name"], path=c["path"], logic=c["logic"], steps=[st(s) for s in c["steps"]]) for c in D["chains"]]),
        ledger=dict(nav="台账", title="每个数都有日期和来源", readings=led, calendar=T["calendar"]),
        method=dict(nav="方法", title="每个指标怎么算，每一分从哪里来", body=T["method"], calc=dict(rows=D["method"]["rows"], total=D["method"]["total"], total_title="四个汇总分", total_body="首屏下方的数量、价格、风险偏好和综合，由上面七行合成。"), how=T["how"]),
        report="report.md",
        tabs=[dict(id="map", nav="流动性地图", js="flow.js", css="flow.css", data="flow.json", links=[["m-kinds", "四层钱"], ["m-level", "水位"], ["m-rate", "利率"], ["m-loop", "杠杆"], ["m-read", "读数"], ["m-wrong", "误会"]])])
    for x in topic["layers"]["items"]:
        x["title"], x["body"]
    SITE.mkdir(exist_ok=True)
    for f in ("style.css", "page.js", "check.js"):
        shutil.copy(ROOT / "template/site" / f, SITE / f)
    page = (ROOT / "template/site/index.html").read_text(encoding="utf8")
    page = re.sub(r"<title>.*?</title>", f"<title>{T['title']}</title>", page)
    page = re.sub(r'(<meta name="claude:search" content=").*?(">)', lambda m: m[1] + T["search"] + m[2], page)
    (SITE / "index.html").write_text(page, encoding="utf8")
    parts = []
    for k, v in topic.items():
        if k == "history":
            inner = [f'  {json.dumps(a)}: {json.dumps(b, ensure_ascii=False, separators=(",", ":"))}' if a != "ind" else '  "ind": [\n' + ",\n".join("   " + json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in b) + "\n  ]" for a, b in v.items()]
            parts.append(' "history": {\n' + ",\n".join(inner) + "\n }")
        elif k == "charts":
            parts.append(' "charts": {\n' + ",\n".join(f"  {json.dumps(a)}: {json.dumps(b, ensure_ascii=False, separators=(',', ':'))}" for a, b in v.items()) + "\n }")
        else:
            parts.append(f" {json.dumps(k)}: " + json.dumps(v, ensure_ascii=False, indent=1).replace("\n", "\n "))
    (SITE / "flow.json").write_text(json.dumps(flow.make(D, X, PL, SPREAD), ensure_ascii=False, indent=1), encoding="utf8")
    (SITE / "topic.json").write_text("{\n" + ",\n".join(parts) + "\n}\n", encoding="utf8")
    print("topic.json", (SITE / "topic.json").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    print({k: v for k, v in F.items() if k != "ratio"})
    main()
