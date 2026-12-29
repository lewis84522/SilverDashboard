#!/usr/bin/env python3
"""Turn data/ into site/data/liquidity.json: scores, history, matrix, chains, tracking table.

    python3 scripts/build.py [--today YYYY-MM-DD]
"""
import argparse
import re
import sys
from datetime import date

import method
import rules
from common import (DATA, OUT, ROWS, WEIGHTS, label, month_add, months, read_json, read_series)

START = "2020-01"


def pct(a, b):
    return None if a is None or not b else (a / b - 1) * 100


def monthly_mean(rows, key, xkey="date"):
    acc = {}
    for r in rows:
        if r.get(key) is not None:
            acc.setdefault(r[xkey][:7], []).append(r[key])
    return {m: sum(v) / len(v) for m, v in acc.items()}


def monthly_last(rows, key, xkey="date"):
    return {r[xkey][:7]: r[key] for r in rows if r.get(key) is not None}


def idx(rows, key):
    return {r["month"]: r[key] for r in rows if r.get(key) is not None}


class Data:
    def __init__(self):
        self.readings = read_json(DATA / "readings.json")
        self.r = {x["id"]: x for x in self.readings}
        self.issues = read_json(DATA / "issues.json")
        self.notes = read_json(DATA / "notes.json")
        self.pl = read_series("us_plumbing")
        self.cb = read_series("cb_assets")
        self.fx = read_series("fx")
        self.m2 = read_series("us_m2")
        self.mk = read_series("market_weekly")
        self.cr = read_series("credit")          # date, sofr, iorb, tp10, hy_oas, ig_oas, nfci
        self.st = read_series("stablecoin")      # date, usd_bn
        self.mmf = read_series("mmf")            # date, usd_bn
        self.pol = {}
        for r in read_series("policy_rates"):
            self.pol.setdefault(r["bank"], []).append((r["date"], r["rate"]))

    def v(self, key):
        return self.r[key]["value"]

    def rate_at(self, bank, day):
        out = None
        for d, v in self.pol[bank]:
            if d <= day:
                out = v
        return out


def g3(d, m):
    """Constant-FX YoY of Fed + ECB + BoJ assets in month m, using month m's FX for both ends."""
    cb = {r["month"]: r for r in d.cb}
    fx = {r["month"]: r for r in d.fx}
    a, b, x = cb.get(m), cb.get(month_add(m, -12)), fx.get(m)
    keys = ("fed_usd_bn", "ecb_eur_bn", "boj_jpy_tn")
    if not a or not b or not x or any(a.get(k) is None or b.get(k) is None for k in keys):
        return None
    if x.get("eurusd") is None or x.get("usdjpy") is None:
        return None
    usd = lambda r: r["fed_usd_bn"] + r["ecb_eur_bn"] * x["eurusd"] + r["boj_jpy_tn"] * 1000 / x["usdjpy"]
    return pct(usd(a), usd(b))


def history(d, last):
    """Monthly scores since START with the same rules, from whatever inputs exist that month."""
    ms = months(START, last)
    pl_m = {}
    for r in d.pl:
        pl_m[r["date"][:7]] = r
    net = {m: r["total_assets"] - r["tga"] - r["on_rrp"] for m, r in pl_m.items()
           if None not in (r["total_assets"], r["tga"], r["on_rrp"])}
    broad, m2 = idx(d.fx, "broad_dollar"), idx(d.m2, "m2_bn")
    yoy = {m: pct(v, m2.get(month_add(m, -12))) for m, v in m2.items()}
    ust = monthly_mean(d.mk, "us10y")
    vix = monthly_mean(d.mk, "vix")
    c = {k: monthly_mean(d.cr, k) for k in ("sofr", "iorb", "tp10", "hy_oas", "ig_oas", "nfci")}
    st = monthly_last(d.st, "usd_bn")
    paused = {"2026-08", "2026-09", "2026-10", "2026-11"}
    out = {k: [] for k, _, _ in ROWS}

    def put(key, res):
        out[key].append(None if res[0] is None else round(res[0], 2))

    for m in ms:
        eom = m + "-31"
        put("L0", rules.central_banks(g3(d, m)))
        sp = None
        if m in c["sofr"] and m in c["iorb"]:
            sp = (c["sofr"][m] - c["iorb"][m]) * 100
        rrp = pl_m[m]["on_rrp"] if m in pl_m else None
        n3 = net[m] - net[month_add(m, -3)] if m in net and month_add(m, -3) in net else None
        put("L1", rules.plumbing(sp, rrp, n3, m in paused))
        b3 = pct(broad.get(m), broad.get(month_add(m, -3)))
        put("L2", rules.dollar(b3))
        y, y6 = yoy.get(m), yoy.get(month_add(m, -6))
        put("L3", rules.broad_money(y, y - y6 if y is not None and y6 is not None else None))
        put("L4", rules.shadow(pct(st.get(m), st.get(month_add(m, -3)))))
        prior = month_add(m, -3) + "-31"
        moves = {}
        for bank in rules.POLICY:
            now, was = d.rate_at(bank, eom), d.rate_at(bank, prior)
            moves[bank] = (now - was) if now is not None and was is not None else 0
        put("L5P", rules.price(moves, ust.get(m), c["tp10"].get(m)))
        put("L5R", rules.risk(c["hy_oas"].get(m), c["ig_oas"].get(m), vix.get(m), c["nfci"].get(m)))
    return {"months": ms, "rows": out}


BANKS = {"fed": ("美联储", "ffr_upper"), "ecb": ("欧央行", "ecb_dfr"), "boj": ("日本央行", "boj_rate"), "boe": ("英国央行", "boe_rate"),
         "pboc": ("人民银行", "pboc_rate")}


def indicators(d, ms, cur):
    """The raw inputs behind the picture, month by month, for the magnifier.

    Monthly values are the last observation (stocks, policy rates) or the mean (prices).
    The final element of every list is today's reading, so it can be compared directly.
    """
    der, past = cur["derived"], ms[:-1]
    pl = {k: monthly_last(d.pl, k) for k in ("reserves", "tga", "on_rrp", "total_assets")}
    cb = {k: idx(d.cb, k) for k in ("fed_usd_bn", "ecb_eur_bn", "boj_jpy_tn")}
    fx = {k: idx(d.fx, k) for k in ("broad_dollar", "usdjpy", "usdcny")}
    m2 = idx(d.m2, "m2_bn")
    yoy = {m: pct(v, m2.get(month_add(m, -12))) for m, v in m2.items()}
    net = {m: pl["total_assets"][m] - pl["tga"][m] - pl["on_rrp"][m] for m in pl["reserves"]}
    st, mmf = monthly_last(d.st, "usd_bn"), monthly_last(d.mmf, "usd_bn")
    ez = idx(read_series("ez_m3"), "yoy")
    c = {k: monthly_mean(d.cr, k) for k in ("tp10", "hy_oas", "ig_oas", "nfci")}
    sp = {x[0]: x[1] for x in spreads(d)["monthly"]}
    ust, vix = monthly_mean(d.mk, "us10y"), monthly_mean(d.mk, "vix")
    change = lambda s, m: s[m] - s[month_add(m, -3)] if m in s and month_add(m, -3) in s else None
    grow = lambda s, m: pct(s.get(m), s.get(month_add(m, -3)))
    quarter = lambda m: next((mmf[q] for q in (m, month_add(m, -1), month_add(m, -2)) if q in mmf), None)
    level = lambda s: (lambda m: s.get(m))
    st_last = max(st)
    out = []

    def add(row, name, unit, dp, f, now, signed=False):
        v = [None if (x := f(m)) is None else round(x, dp + (2 if unit.startswith("十亿") else 0)) for m in past]
        out.append(dict(row=row, name=name, unit=unit, dp=dp, signed=signed, v=v + [None if now is None else round(now, dp + 2)]))

    add("L0", "美联储", "十亿", 1, level(cb["fed_usd_bn"]), d.v("fed_assets"))
    add("L0", "欧央行（欧元）", "十亿", 1, level(cb["ecb_eur_bn"]), d.v("ecb_assets"))
    add("L0", "日本央行（日元）", "万亿", 0, level(cb["boj_jpy_tn"]), d.v("boj_assets"))
    add("L0", "三家合计同比", "%", 1, lambda m: g3(d, m), der["g3_yoy"], True)
    add("L1", "准备金", "十亿", 1, level(pl["reserves"]), d.v("reserves"))
    add("L1", "隔夜逆回购", "十亿", 1, level(pl["on_rrp"]), d.v("on_rrp"))
    add("L1", "财政部账户", "十亿", 1, level(pl["tga"]), d.v("tga"))
    add("L1", "SOFR 减 IORB", "基点", 0, level(sp), der["sofr_iorb_bp"], True)
    add("L1", "净流动性 3 个月", "十亿", 1, lambda m: change(net, m), der["netliq_3m"], True)
    add("L2", "广义美元指数", "", 1, level(fx["broad_dollar"]), d.v("broad_dollar"))
    add("L2", "美元 3 个月涨跌", "%", 1, lambda m: grow(fx["broad_dollar"], m), der["broad_3m"], True)
    add("L2", "美元兑日元", "", 1, level(fx["usdjpy"]), d.v("usdjpy"))
    add("L2", "美元兑人民币", "", 2, level(fx["usdcny"]), d.v("usdcny"))
    add("L3", "美国 M2", "十亿", 1, level(m2), d.v("us_m2"))
    add("L3", "美国 M2 同比", "%", 1, level(yoy), d.v("us_m2_yoy"), True)
    add("L3", "同比较半年前（百分点）", "", 1, lambda m: None if yoy.get(m) is None or yoy.get(month_add(m, -6)) is None else yoy[m] - yoy[month_add(m, -6)],
        der["m2_accel"], True)
    add("L3", "欧元区 M3 同比", "%", 1, level(ez), d.v("ez_m3"), True)
    add("L4", "货币基金（季度）", "十亿", 1, quarter, mmf[max(mmf)])
    add("L4", "稳定币", "十亿", 1, level(st), d.v("stablecoin"))
    add("L4", "稳定币 3 个月", "%", 1, lambda m: grow(st, m), pct(st[st_last], st.get(month_add(st_last, -3))), True)
    for bank in ("fed", "ecb", "boj", "pboc"):
        name, key = BANKS[bank]
        add("L5P", name + "利率", "%", 2, lambda m, b=bank: d.rate_at(b, m + "-31"), d.v(key))
    add("L5P", "美国 10 年期", "%", 2, level(ust), d.v("ust10"))
    add("L5P", "期限溢价", "%", 2, level(c["tp10"]), d.v("tp10"))
    add("L5R", "高收益债利差", "%", 2, level(c["hy_oas"]), d.v("hy_oas"))
    add("L5R", "投资级利差", "%", 2, level(c["ig_oas"]), d.v("ig_oas"))
    add("L5R", "VIX", "", 1, level(vix), d.v("vix"))
    add("L5R", "金融条件 NFCI", "", 2, level(c["nfci"]), d.v("nfci"))
    return out


def policy_events(d, ms):
    """What each central bank did in a month, written from the rate history."""
    out = {}
    for bank, (name, _) in BANKS.items():
        rows = d.pol[bank]
        first = {}
        for (_, was), (day, now) in zip(rows, rows[1:]):
            first.setdefault(day[:7], [was, now])[1] = now
        for m, (was, now) in first.items():
            bp = round((now - was) * 100)
            if m not in ms or not bp:
                continue
            text = f"{name}{'加息' if bp > 0 else '降息'} {abs(bp)} 个基点至 {now:.2f}%"
            if bank == "pboc" and m == "2026-11":  # change of tenor, not a like-for-like cut
                text = "人民银行政策利率由 7 天期换锚到隔夜，1.40% 到 1.25%"
            out.setdefault(m, []).append(text)
    return out


def net_liquidity(d):
    rows = [(r["date"], round(r["total_assets"] - r["tga"] - r["on_rrp"], 1)) for r in d.pl
            if None not in (r["total_assets"], r["tga"], r["on_rrp"])]
    last = rows[-1]
    y, m, dd = last[0].split("-")
    back = month_add(f"{y}-{m}", -3) + "-" + dd
    ref = [r for r in rows if r[0] <= back][-1]
    return last, ref


def current(d):
    """Scores for today's readings."""
    m = [r["month"] for r in d.cb if g3(d, r["month"]) is not None][-1]
    yoy = g3(d, m)
    p = d.r["pboc_assets"]
    L = {}
    L["L0"] = rules.central_banks(yoy, p["value"] / max(p["value"], p["prev"]))
    spread = round((d.v("sofr") - d.v("iorb")) * 100)
    days = 0  # consecutive latest observations with SOFR more than 5 bp above IORB
    for x in reversed([x for x in d.cr if x["sofr"] is not None and x["iorb"] is not None]):
        if round((x["sofr"] - x["iorb"]) * 100) <= 5:
            break
        days += 1
    last, ref = net_liquidity(d)
    L["L1"] = rules.plumbing(spread, d.v("on_rrp"), last[1] - ref[1], d.v("rmp") == 0)
    broad = idx(d.fx, "broad_dollar")
    bm = max(broad)
    b3 = pct(broad[bm], broad[month_add(bm, -3)])
    L["L2"] = rules.dollar(b3)
    m2 = idx(d.m2, "m2_bn")
    mm = max(m2)
    y6m = month_add(mm, -6)
    y6 = pct(m2[y6m], m2[month_add(y6m, -12)])
    L["L3"] = rules.broad_money(d.v("us_m2_yoy"), d.v("us_m2_yoy") - y6)
    sc = d.r["stablecoin"]
    L["L4"] = rules.shadow(pct(sc["value"], sc["prev"]))
    moves = {"fed": d.v("ffr_upper") - d.r["ffr_upper"]["prev"], "ecb": d.v("ecb_dfr") - d.r["ecb_dfr"]["prev"],
             "boj": d.v("boj_rate") - d.r["boj_rate"]["prev"], "pboc": d.v("pboc_rate") - d.r["pboc_rate"]["prev"]}
    L["L5P"] = rules.price(moves, d.v("ust10"), d.v("tp10"))
    L["L5R"] = rules.risk(d.v("hy_oas"), d.v("ig_oas"), d.v("vix"), d.v("nfci"), d.r["nfci"].get("prev"))
    scores = {k: round(v[0], 2) for k, v in L.items()}
    cur = {
        "scores": scores,
        "why": {k: v[1] for k, v in L.items()},
        "derived": {
            "g3_yoy": round(yoy, 1), "g3_month": m, "sofr_iorb_bp": spread, "sofr_days": days, "broad_3m": round(b3, 1), "broad_month": bm,
            "netliq": last[1], "netliq_date": last[0], "netliq_3m": round(last[1] - ref[1], 1), "netliq_ref": ref[0],
            "m2_accel": round(d.v("us_m2_yoy") - y6, 1),
        },
    }
    return cur


def gauges(s):
    q = sum(s[k] * WEIGHTS[k] for k in ("L0", "L1", "L2", "L3", "L4"))
    wq = sum(WEIGHTS[k] for k in ("L0", "L1", "L2", "L3", "L4"))
    l5 = (s["L5P"] + s["L5R"]) / 2
    return {"quantity": round(q / wq, 2), "price": s["L5P"], "risk": s["L5R"], "composite": round(q + WEIGHTS["L5"] * l5, 2)}


# ------------------------------------------------------------------ economies

def band(v, small, big):
    """Five-step direction from a signed 'looser' number."""
    if v is None:
        return None
    return 2 if v >= big else 1 if v >= small else -2 if v <= -big else -1 if v <= -small else 0


def matrix(d):
    r = d.r
    fx = {x["month"]: x for x in d.fx}
    fm = month_add(max(m for m in fx if fx[m].get("eurusd")), -2)  # monthly average three months before the spot date

    def qty(key, unit):
        x = r[key]
        ch = pct(x["value"], x.get("year_ago"))
        return dict(main=f"{ch:+.1f}%" if ch is not None else "—", sub=unit, dir=band(ch, 1.5, 5), ids=[key])

    def money(key, name):
        x = r[key]
        ya = x.get("year_ago")
        diff = x["value"] - ya if ya is not None else x["value"] - x["prev"] if x.get("prev") is not None else None
        sub = name + (f"，一年前 {ya:.1f}%" if ya is not None else f"，上月 {x['prev']:.1f}%" if x.get("prev") is not None else "，缺对比值")
        return dict(main=f"{x['value']:.1f}%", sub=sub, dir=band(diff, 0.5, 1.5), ids=[key])

    def rate(key):
        x = r[key]
        ch = round((x["value"] - x["year_ago"]) * 100)
        return dict(main=f"{x['value']:.2f}%", sub=f"2026 年内 {ch:+d} 个基点", dir=band(-ch, 10, 50), ids=[key])

    def long(key):
        x = r[key]
        if x.get("year_ago") is None:
            return dict(main=f"{x['value']:.2f}%", sub="缺年初对比值", dir=None, ids=[key])
        ch = round((x["value"] - x["year_ago"]) * 100)
        return dict(main=f"{x['value']:.2f}%", sub=f"较 2025 年{' 12 月均值' if '月均' in x['ya_label'] else '末'} {ch:+d} 个基点", dir=band(-ch, 10, 50), ids=[key])

    def cur(key, field, invert):
        ch = pct(r[key]["value"], fx[fm][field])
        ch = -ch if invert else ch
        return dict(main=f"{ch:+.1f}%", sub=f"对美元，较 {int(fm[5:])} 月均值", dir=band(ch, 0.75, 2), ids=[key])

    def spread(a, b, name):
        bp = (r[a]["value"] - r[b]["value"]) * 100
        return f"{name} {bp:+.0f} 个基点"

    m2 = idx(d.m2, "m2_bn")
    mm = max(m2)
    ya = pct(m2[month_add(mm, -12)], m2[month_add(mm, -24)])
    us_m = dict(main=f"{d.v('us_m2_yoy'):.1f}%", sub=f"M2，一年前 {ya:.1f}%", dir=band(d.v("us_m2_yoy") - ya, 0.5, 1.5), ids=["us_m2_yoy", "us_m2"])
    broad = idx(d.fx, "broad_dollar")
    bm = max(broad)
    b3 = pct(broad[bm], broad[month_add(bm, -3)])
    res = r["reserves"]
    rows = [
        dict(key="assets", name="央行资产", what="同比", cells=dict(
            US=qty("fed_assets", "6.75 万亿美元"), EZ=qty("ecb_assets", "5.91 万亿欧元"), JP=qty("boj_assets", "628 万亿日元"),
            CN=qty("pboc_assets", "51.4 万亿元"), UK=qty("boe_gilts", "APF 国债 4,824 亿英镑"))),
        dict(key="bank", name="银行体系余额", what="同比", cells=dict(
            US=qty("reserves", spread("sofr", "iorb", "SOFR−IORB")), EZ=qty("ez_excess", spread("estr", "ecb_dfr", "€STR−存款利率")),
            JP=qty("boj_cab", "经常账户 390 万亿日元"),
            CN=dict(main=f"{(d.v('dr001') - d.v('pboc_rate')) * 100:+.0f} 个基点", sub="DR001 减政策利率", dir=band(-(d.v('dr001') - d.v('pboc_rate')) * 100, 5, 15), ids=["dr001", "dr007"]),
            UK=qty("boe_reserves", spread("sonia", "boe_rate", "SONIA−基准利率")))),
        dict(key="fx", name="汇率与美元", what="约 3 个月", cells=dict(
            US=dict(main=f"{b3:+.1f}%", sub="广义美元，走强即全球收紧", dir=band(-b3, 0.75, 2), ids=["broad_dollar", "dxy"]),
            EZ=cur("eurusd", "eurusd", False), JP=cur("usdjpy", "usdjpy", True), CN=cur("usdcny", "usdcny", True), UK=cur("gbpusd", "gbpusd", False))),
        dict(key="money", name="广义货币", what="同比增速", cells=dict(
            US=us_m, EZ=money("ez_m3", "M3"), JP=money("jp_m2", "M2"), CN=money("cn_m2", "M2"), UK=money("uk_m4", "M4"))),
        dict(key="rate", name="政策利率", what="水平", cells=dict(
            US=rate("ffr_upper"), EZ=rate("ecb_dfr"), JP=rate("boj_rate"), CN=rate("pboc_rate"), UK=rate("boe_rate"))),
        dict(key="long", name="10 年期国债", what="收益率", cells=dict(
            US=long("ust10"), EZ=long("bund10"), JP=long("jgb10"), CN=long("cgb10"), UK=long("gilt10"))),
    ]
    # sub-labels that repeat a level are generated, not typed
    f = lambda k, div, dp, u: f"{r[k]['value'] / div:,.{dp}f} {u}"
    rows[0]["cells"]["US"]["sub"] = f("fed_assets", 1000, 2, "万亿美元")
    rows[0]["cells"]["EZ"]["sub"] = f("ecb_assets", 1000, 2, "万亿欧元")
    rows[0]["cells"]["JP"]["sub"] = f("boj_assets", 1, 0, "万亿日元")
    rows[0]["cells"]["CN"]["sub"] = f("pboc_assets", 1, 1, "万亿元")
    rows[0]["cells"]["UK"]["sub"] = "持有国债 " + f("boe_gilts", 0.1, 0, "亿英镑")
    rows[1]["cells"]["JP"]["sub"] = "经常账户 " + f("boj_cab", 1, 0, "万亿日元")
    cols = [dict(id="US", name="美国"), dict(id="EZ", name="欧元区"), dict(id="JP", name="日本"), dict(id="CN", name="中国"), dict(id="UK", name="英国")]
    for c in cols:
        ds = [x["cells"][c["id"]]["dir"] for x in rows]
        ok = [x for x in ds if x is not None]
        c["tight"], c["loose"], c["n"] = sum(1 for x in ok if x < 0), sum(1 for x in ok if x > 0), len(ok)
    return dict(cols=cols, rows=rows)


# ------------------------------------------------------------------ chains of testable conditions

def chains(d, cur):
    der = cur["derived"]
    V = dict((k, x["value"]) for k, x in d.r.items())
    V.update(der)
    out = []
    for ch in read_json(DATA / "chains.json"):
        steps = []
        for s in ch["steps"]:
            v = V[s["metric"]]
            met = v >= s["at"] if s["op"] == ">=" else v > s["at"] if s["op"] == ">" else v < s["at"]
            if s.get("days"):  # the threshold must hold for several observations in a row
                s = {**s, "crossed": met, "run": V[s["run_metric"]]}
                met = met and s["run"] >= s["days"]
            lo, hi = s["scale"]
            pos = lambda x: round(max(0, min(1, (x - lo) / (hi - lo))) * 100, 1)
            steps.append({**s, "value": v, "met": met, "gap": round(abs(s["at"] - v), 4), "pos": pos(v), "mark": pos(s["at"])})
        n = next((i for i, s in enumerate(steps) if not s["met"]), len(steps))
        out.append({**{k: v for k, v in ch.items() if k != "steps"}, "steps": steps, "reached": n, "met": sum(s["met"] for s in steps)})
    return out


# ------------------------------------------------------------------ text with live numbers

def fill(text, values):
    def sub(m):
        key, _, spec = m.group(1).partition(":")
        if key not in values:
            sys.exit(f"notes.json: unknown token {{{key}}}")
        v = values[key]
        shown = format(v, spec) if spec else str(v)
        return shown.replace("-", "−", 1) if shown.startswith("-") else shown
    return re.sub(r"\{([^{}]+)\}", sub, text)


def fill_all(o, values):
    if isinstance(o, str):
        return fill(o, values)
    if isinstance(o, list):
        return [fill_all(x, values) for x in o]
    if isinstance(o, dict):
        return {k: fill_all(v, values) for k, v in o.items()}
    return o


def thin(rows, cols, start="2019-01"):
    return [[(r.get("date") or r.get("month"))] + [r.get(c) for c in cols] for r in rows if (r.get("date") or r.get("month")) >= start]


def spreads(d):
    """SOFR minus IORB in basis points: monthly mean and monthly maximum, then the last 60 days one by one."""
    obs = [(x["date"], round((x["sofr"] - x["iorb"]) * 100)) for x in d.cr if x["sofr"] is not None and x["iorb"] is not None]
    by = {}
    for day, v in obs:
        by.setdefault(day[:7], []).append(v)
    return dict(monthly=[[m, round(sum(v) / len(v), 1), max(v)] for m, v in by.items()], daily=[list(x) for x in obs[-60:]])


def weekly(rows, key):
    """Last observation of each ISO week."""
    out = {}
    for x in rows:
        if x.get(key) is not None:
            out[date.fromisoformat(x["date"]).isocalendar()[:2]] = [x["date"], x[key]]
    return list(out.values())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--today", default=date.today().isoformat())
    a = ap.parse_args()
    d = Data()
    cur = current(d)
    s = cur["scores"]
    g = gauges(s)
    hist = history(d, a.today[:7])
    hist["ind"] = indicators(d, hist["months"], cur)
    hist["policy"] = policy_events(d, hist["months"])
    # the last column is today's reading, scored from the latest observations
    for k in hist["rows"]:
        hist["rows"][k][-1] = s[k]
    issues = [{**i, "gauges": gauges(i["scores"])} for i in d.issues if i["date"] < a.today]
    issues.append({"date": a.today, "label": "本期", "scores": s, "gauges": g})
    r = d.r
    values = {k: x["value"] for k, x in r.items()}
    values.update({k + "_prev": x["prev"] for k, x in r.items() if x.get("prev") is not None})
    values.update({k + "_ya": x["year_ago"] for k, x in r.items() if x.get("year_ago") is not None})
    values.update(cur["derived"])
    tn = lambda k, dp=2: f"{r[k]['value'] / 1000:.{dp}f}"
    values.update(reserves_tn=tn("reserves"), fed_tn=tn("fed_assets"), m2_tn=tn("us_m2", 1), mmf_tn=tn("mmf"), tga_yi=f"{r['tga']['value'] * 10:,.0f}",
                  rrp_yi=f"{r['on_rrp']['value'] * 10:.1f}", m2_per_reserve=f"{r['us_m2']['value'] / r['reserves']['value']:.1f}",
                  scissors=round(r["cn_m2"]["value"] - r["cn_m1"]["value"], 1),
                  res_after=f"{(r['reserves']['value'] - (r['tga_target']['value'] - r['tga']['value'])) / 1000:.2f}",
                  tga_gap_yi=f"{(r['tga_target']['value'] - r['tga']['value']) * 10:,.0f}",
                  res_m2=round(r["reserves"]["value"] / r["us_m2"]["value"] * 100, 1), gov_share=round(r["mmf_gov"]["value"] / r["mmf"]["value"] * 100),
                  hibor_gap=round((r["sofr"]["value"] - r["hibor1m"]["value"]) * 100), curve=round((r["ust10"]["value"] - r["ffr_upper"]["value"]) * 100),
                  ez_excess_yoy=round(pct(r["ez_excess"]["value"], r["ez_excess"]["year_ago"])), boj_yoy=round(pct(r["boj_assets"]["value"], r["boj_assets"]["year_ago"]), 1),
                  pboc_yoy=round(pct(r["pboc_assets"]["value"], r["pboc_assets"]["year_ago"]), 1), ecb_yoy=round(pct(r["ecb_assets"]["value"], r["ecb_assets"]["year_ago"]), 1),
                  fed_yoy=round(pct(r["fed_assets"]["value"], r["fed_assets"]["year_ago"]), 1), stable_chg=round(pct(r["stablecoin"]["value"], r["stablecoin"]["prev"]), 1),
                  pboc_usd=round(r["pboc_assets"]["value"] / r["usdcny"]["value"], 2),
                  **{f"s_{k}": f"{v:+.2g}" for k, v in s.items()}, **{f"g_{k}": f"{v:+.2f}" for k, v in g.items()})
    values.update(tga_wk=f"{abs(r['tga']['value'] - r['tga']['prev']) * 10:,.0f}", tga_dir="多" if r["tga"]["value"] > r["tga"]["prev"] else "少",
                  res_wk=f"{abs(r['reserves']['value'] - r['reserves']['prev']) * 10:,.0f}", res_dir="多" if r["reserves"]["value"] > r["reserves"]["prev"] else "少",
                  hk_yi=f"{r['hk_balance']['value'] * 10:.0f}", stable_yi=f"{r['stablecoin']['value'] * 10:,.0f}", rmp_yi=f"{r['rmp']['value'] * 10:.0f}", srf_yi=f"{r['srf']['value'] * 10:.0f}")
    year = d.mk[-52:]
    hi = max(d.mk[-10:], key=lambda x: x["vix"])
    top = max([x for x in d.cr if x["hy_oas"] is not None][-60:], key=lambda x: x["hy_oas"])
    values.update(vix_hi=hi["vix"], vix_hi_date=f"{int(hi['date'][5:7])} 月 {int(hi['date'][8:])} 日",
                  spx_gap=(1 - d.mk[-1]["spx"] / max(x["spx"] for x in year)) * 100,
                  hy_hi=top["hy_oas"], hy_hi_date=f"{int(top['date'][5:7])} 月 {int(top['date'][8:])} 日", stable_peak_m=int(r["stablecoin"]["prev_label"][5:7]),
                  sofr_date=f"{int(r['sofr']['as_of'][5:7])} 月 {int(r['sofr']['as_of'][8:])} 日", tga_dts_yi=f"{r['tga_dts']['value'] * 10:,.0f}",
                  tga_dts_date=f"{int(r['tga_dts']['as_of'][5:7])} 月 {int(r['tga_dts']['as_of'][8:])} 日",
                  broad_m=int(cur["derived"]["broad_month"][5:]), stable_drop=abs(values["stable_chg"]))
    g4 = r["fed_assets"]["value"] / 1000 + r["ecb_assets"]["value"] * r["eurusd"]["value"] / 1000 + r["boj_assets"]["value"] / r["usdjpy"]["value"] + values["pboc_usd"]
    values["g4_tn"] = round(g4, 1)
    H = dict(total=r["fed_assets"]["value"], reserves=r["reserves"]["value"], tga=r["tga"]["value"], rrp=r["rrp_wed"]["value"], date=r["reserves"]["as_of"])
    H["other"] = round(H["total"] - H["reserves"] - H["tga"] - H["rrp"], 1)
    # which inputs the back-calculated history really has, so the page can say so
    cov = {k: (min(r_["date"] for r_ in d.cr if r_.get(k) is not None) if any(r_.get(k) is not None for r_ in d.cr) else None)
           for k in ("sofr", "tp10", "hy_oas", "ig_oas", "nfci")}
    cov["stablecoin"] = d.st[0]["date"] if d.st else None
    # prose is written by a person: flag every layer whose label moved since then
    old = d.notes["judged_scores"]
    moved = [k for k in s if label(s[k]) != label(old[k])]
    pol = {}
    for bank, rows in d.pol.items():
        pol[bank] = [[x, v] for x, v in rows]
    cutoff = max(x["as_of"] for x in d.readings if len(x["as_of"]) == 10)
    out = dict(
        meta=dict(built=a.today, cutoff=cutoff, readings=len(d.readings), judged=d.notes["judged_on"], moved=moved, coverage=cov),
        notes=fill_all(d.notes, values),
        rows=[dict(id=k, name=n, what=w, score=s[k], label=label(s[k]), why=cur["why"][k]) for k, n, w in ROWS],
        weights=WEIGHTS, gauges=g, gauge_labels={k: label(v) for k, v in g.items()}, issues=issues, derived=cur["derived"],
        history=hist, identity=H,
        scale=[dict(name="银行准备金", v=round(r["reserves"]["value"] / 1000, 2), layer="L1", id="reserves"),
               dict(name="美联储总资产", v=round(r["fed_assets"]["value"] / 1000, 2), layer="L0", id="fed_assets"),
               dict(name="货币市场基金", v=round(r["mmf"]["value"] / 1000, 2), layer="L4", id="mmf"),
               dict(name="境外非银行美元信贷", v=r["usd_credit"]["value"], layer="L2", id="usd_credit"),
               dict(name="美国 M2", v=round(r["us_m2"]["value"] / 1000, 2), layer="L3", id="us_m2"),
               dict(name="稳定币", v=round(r["stablecoin"]["value"] / 1000, 2), layer="L4", id="stablecoin")],
        matrix=matrix(d), chains=chains(d, cur),
        series=dict(
            plumbing=thin(d.pl, ["total_assets", "reserves", "tga", "on_rrp"]),
            cb=thin(d.cb, ["fed_usd_bn", "ecb_eur_bn", "boj_jpy_tn"]),
            fx=thin(d.fx, ["broad_dollar", "usdjpy", "usdcny", "eurusd"]),
            m2=[[r_["month"], None if (p := idx(d.m2, "m2_bn").get(month_add(r_["month"], -12))) is None or r_["m2_bn"] is None else round(pct(r_["m2_bn"], p), 2)] for r_ in d.m2 if r_["month"] >= "2019-01"],
            market=thin(d.mk, ["us10y", "real10", "vix"]),
            spread=spreads(d), hy=weekly(d.cr, "hy_oas"), nfci=weekly(d.cr, "nfci"),
            stable=thin(d.st, ["usd_bn"]), mmf=thin(d.mmf, ["usd_bn"]), policy=pol),
        readings=d.readings, method=method.build(d, cur, g),
    )
    OUT.parent.mkdir(parents=True, exist_ok=True)
    import json
    # top level on separate lines keeps the file diffable without bloating it
    body = ",\n".join(f"{json.dumps(k)}: {json.dumps(v, ensure_ascii=False, separators=(',', ':'))}" for k, v in out.items())
    OUT.write_text("{\n" + body + "\n}\n", encoding="utf8")
    print(f"{OUT.relative_to(DATA.parent)}  {OUT.stat().st_size / 1024:.0f} KB  cutoff {cutoff}")
    if moved:
        print("!! 这些层的判断变了，data/notes.json 里的文字要重写：", ", ".join(f"{k} {label(old[k])}→{label(s[k])}" for k in moved))
    print("scores", s)
    print("gauges", g)
    for k, why in cur["why"].items():
        for t, p in why:
            print(f"  {k:4}{p:+.2f}  {t}")
    return out


if __name__ == "__main__":
    main()
