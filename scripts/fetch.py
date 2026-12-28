#!/usr/bin/env python3
"""Refresh data/ from public sources that need no API key.

    python3 scripts/fetch.py            # everything
    python3 scripts/fetch.py fred ecb   # only these sources

Each source is independent: one that cannot be reached is reported and its old data
stays. Readings that have no free machine-readable source (BIS, PBoC, HKMA, ICI and
some central-bank pages) are edited by hand in data/readings.json.
"""
import csv
import io
import json
import sys
import urllib.error
import urllib.request

from common import DATA, month_add, read_json, read_series, write_json_lines, write_series

UA = {"User-Agent": "Mozilla/5.0 (compatible; liquidity-dashboard)"}
SINCE = "2018-01-01"


def get(url, timeout=60):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read().decode("utf8")


def fred(series):
    """[(date, value)] from FRED's public CSV download."""
    rows = csv.reader(io.StringIO(get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={series}&cosd={SINCE}")))
    next(rows)
    return [(d, float(v)) for d, v in rows if v not in ("", ".")]


def monthly(pairs, how):
    acc = {}
    for d, v in pairs:
        acc.setdefault(d[:7], []).append(v)
    return {m: (sum(x) / len(x) if how == "mean" else x[-1]) for m, x in acc.items()}


def set_reading(rs, key, day, value, pairs=None, back=5):
    """Move a reading forward; the comparison value is the observation `back` steps earlier."""
    r = rs[key]
    if day <= r["as_of"] and value == r["value"]:
        return False
    if day < r["as_of"][: len(day)]:
        return False
    r["as_of"], r["value"] = day, value
    if pairs and len(pairs) > back:
        d0, v0 = pairs[-1 - back]
        r["prev"], r["prev_label"] = v0, (f"{int(d0[5:7])}/{int(d0[8:10])}" if len(day) == 10 else f"{int(d0[5:7])} 月")
    return True


# ---------------------------------------------------------------- sources

def src_fred(rs):
    moved = []

    def upd(key, pairs, scale=1.0, dp=2, back=5, monthly_date=False):
        pairs = [(d, round(v * scale, dp)) for d, v in pairs]
        d, v = pairs[-1]
        if set_reading(rs, key, d[:7] if monthly_date else d, v, pairs, back):
            moved.append(key)

    # H.4.1, Wednesday levels, $ millions -> $bn
    walcl = fred("WALCL")
    res = fred("WRBWFRBL")
    tga = fred("WDTGAL")
    rrp = fred("WLRRAOL")
    on = dict(fred("RRPONTSYD"))
    A, B, C, D = (dict(x) for x in (walcl, res, tga, rrp))
    write_series("us_plumbing", ["date", "total_assets", "reserves", "tga", "on_rrp"], [
        dict(date=d, total_assets=round(A[d] / 1000, 1), reserves=round(B[d] / 1000, 1), tga=round(C[d] / 1000, 1),
             on_rrp=round(on.get(d, D[d] / 1000), 2))
        for d in sorted(A) if d in B and d in C and d in D])
    for key, s in (("fed_assets", walcl), ("reserves", res), ("tga", tga), ("rrp_wed", rrp)):
        upd(key, s, 1 / 1000, 1, 1)
        year = [v for d, v in s if d <= f"{int(s[-1][0][:4]) - 1}{s[-1][0][4:]}"][-1]
        rs[key]["year_ago"], rs[key]["ya_label"] = round(year / 1000, 1), "一年前同周"
    upd("on_rrp", sorted(on.items()))

    # central-bank balance sheets, month end
    fed_m = monthly(walcl, "last")
    ecb = fred("ECBASSETSW")
    boj = fred("JPNASSETS")
    ecb_m, boj_m = monthly(ecb, "last"), monthly(boj, "last")
    write_series("cb_assets", ["month", "fed_usd_bn", "ecb_eur_bn", "boj_jpy_tn"], [
        dict(month=m, fed_usd_bn=round(fed_m[m] / 1000, 1), ecb_eur_bn=round(ecb_m[m] / 1000, 1) if m in ecb_m else None,
             boj_jpy_tn=round(boj_m[m] / 10000, 2) if m in boj_m else None) for m in sorted(fed_m)])

    # FX: H.10 monthly averages
    cols = {"broad_dollar": "TWEXBGSMTH", "eurusd": "EXUSEU", "usdjpy": "EXJPUS", "usdcny": "EXCHUS", "gbpusd": "EXUSUK", "usdhkd": "EXHKUS"}
    fx = {k: {d[:7]: v for d, v in fred(s)} for k, s in cols.items()}
    write_series("fx", ["month", *cols], [dict(month=m, **{k: fx[k].get(m) for k in cols}) for m in sorted(fx["usdjpy"])])
    bd = sorted(fx["broad_dollar"].items())
    rs["broad_dollar"].update(value=round(bd[-1][1], 1), as_of=bd[-1][0], prev=round(bd[-2][1], 1), prev_label=f"{int(bd[-2][0][5:])} 月",
                              year_ago=round(bd[-13][1], 1), ya_label=bd[-13][0])

    # money
    m2 = fred("M2SL")
    write_series("us_m2", ["month", "m2_bn"], [dict(month=d[:7], m2_bn=v) for d, v in m2])
    upd("us_m2", m2, 1, 1, 1, True)
    lv = {d[:7]: v for d, v in m2}
    yoy = [(d, (v / lv[month_add(d[:7], -12)] - 1) * 100) for d, v in m2 if month_add(d[:7], -12) in lv]
    upd("us_m2_yoy", yoy, 1, 1, 1, True)
    rs["us_m2_yoy"].update(source="美联储 H.6（FRED M2SL，本站计算同比）", url="https://fred.stlouisfed.org/series/M2SL")
    upd("mortgage", fred("MORTGAGE30US"), back=1)

    # prices of money and risk
    daily = {k: fred(s) for k, s in {"sofr": "SOFR", "iorb": "IORB", "hy_oas": "BAMLH0A0HYM2", "ig_oas": "BAMLC0A0CM", "nfci": "NFCI",
                                     "tp10": "THREEFYTP10"}.items()}
    ioer = [p for p in fred("IOER") if p[0] < "2021-07-29"]
    daily["iorb"] = ioer + [p for p in daily["iorb"] if p[0] >= "2021-07-29"]
    byday = {}
    for k, s in daily.items():
        for d, v in s:
            byday.setdefault(d, {"date": d})[k] = v
    # weekly thinning keeps the file small; SOFR and IORB are averaged by month in build.py
    keep = [byday[d] for d in sorted(byday) if d >= "2019-01-01"]
    write_series("credit", ["date", "sofr", "iorb", "tp10", "hy_oas", "ig_oas", "nfci"], keep)
    for k in ("sofr", "hy_oas", "ig_oas"):
        upd(k, daily[k])
    upd("tp10", daily["tp10"], 1, 2, 20)
    upd("nfci", daily["nfci"], 1, 3, 4)
    for key, s in (("ust2", "DGS2"), ("ust10", "DGS10"), ("real10", "DFII10"), ("vix", "VIXCLS")):
        upd(key, fred(s))

    # long yields of other economies: only used to supply a year-end comparison when one is missing
    bund = {d[:7]: v for d, v in fred("IRLTLT01DEM156N")}
    if rs["bund10"].get("year_ago") is None and "2025-12" in bund:
        rs["bund10"].update(year_ago=round(bund["2025-12"], 2), ya_label="2025-12 月均")
        moved.append("bund10.year_ago")
    return moved


def src_ecb(rs):
    base = "https://data-api.ecb.europa.eu/service/data/"

    def series(key, start="2018-01"):
        rows = csv.DictReader(io.StringIO(get(f"{base}{key}?format=csvdata&startPeriod={start}")))
        return [(r["TIME_PERIOD"], float(r["OBS_VALUE"])) for r in rows if r["OBS_VALUE"]]

    moved = []
    estr = series("EST/B.EU000A2X2A25.WT", "2026-01-01")
    if set_reading(rs, "estr", estr[-1][0], round(estr[-1][1], 3), estr, 1):
        rs["estr"].update(source="ECB 数据门户", url="https://data.ecb.europa.eu/data/datasets/EST/EST.B.EU000A2X2A25.WT")
        moved.append("estr")
    m3 = series("BSI/M.U2.Y.V.M30.X.I.U2.2300.Z01.A")
    if set_reading(rs, "ez_m3", m3[-1][0], round(m3[-1][1], 1), [(d + "-01", round(v, 1)) for d, v in m3], 1):
        moved.append("ez_m3")
    rs["ez_m3"].update(year_ago=round(m3[-13][1], 1), ya_label=m3[-13][0], source="ECB 数据门户", url="https://data.ecb.europa.eu/data/datasets/BSI/BSI.M.U2.Y.V.M30.X.I.U2.2300.Z01.A")
    write_series("ez_m3", ["month", "yoy"], [dict(month=d, yoy=v) for d, v in m3])
    return moved


def src_treasury(rs):
    """Daily Treasury Statement: the operating cash balance, five to six days ahead of H.4.1."""
    q = ("https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/operating_cash_balance"
         "?fields=record_date,account_type,open_today_bal&filter=account_type:eq:Treasury%20General%20Account%20(TGA)%20Closing%20Balance"
         "&sort=-record_date&page[size]=10")
    rows = json.loads(get(q))["data"]
    d, v = rows[0]["record_date"], round(float(rows[0]["open_today_bal"]) / 1000, 1)
    rs["tga"]["note"] = f"财政部日报 {int(d[5:7])}/{int(d[8:])} 收盘 {v * 10:,.0f} 亿美元"
    return [f"tga.note {d} {v}"]


def src_nyfed(rs):
    rows = json.loads(get("https://markets.newyorkfed.org/api/rates/secured/sofr/last/6.json"))["refRates"]
    rows.sort(key=lambda r: r["effectiveDate"])
    pairs = [(r["effectiveDate"], r["percentRate"]) for r in rows]
    return ["sofr"] if set_reading(rs, "sofr", *pairs[-1], pairs, 5) else []


def src_github(rs):
    """VIX daily history (public mirror of CBOE data), reachable even where FRED is not."""
    rows = list(csv.DictReader(io.StringIO(get("https://raw.githubusercontent.com/datasets/finance-vix/main/data/vix-daily.csv"))))
    pairs = [(r["DATE"], float(r["CLOSE"])) for r in rows if r["DATE"] >= SINCE]
    mk = read_series("market_weekly")
    i = 0
    for r in mk:
        while i + 1 < len(pairs) and pairs[i + 1][0] <= r["date"]:
            i += 1
        r["vix"] = pairs[i][1]
    write_series("market_weekly", ["date", "us2y", "us10y", "us30y", "real10", "brent", "gold", "eurusd", "usdjpy", "spx", "vix"], mk)
    return ["vix"] if set_reading(rs, "vix", *pairs[-1], pairs, 5) else []


def src_llama(rs):
    rows = json.loads(get("https://stablecoins.llama.fi/stablecoincharts/all"))
    from datetime import datetime, timezone
    pairs = [(datetime.fromtimestamp(int(r["date"]), timezone.utc).date().isoformat(), r["totalCirculatingUSD"]["peggedUSD"] / 1e9) for r in rows]
    week = [p for i, p in enumerate(pairs) if p[0] >= "2019-01-01" and (i % 7 == 0 or i == len(pairs) - 1)]
    write_series("stablecoin", ["date", "usd_bn"], [dict(date=d, usd_bn=round(v, 1)) for d, v in week])
    d, v = pairs[-1]
    rs["stablecoin"].update(value=round(v, 1), as_of=d)
    return ["stablecoin"]


SOURCES = {"github": src_github, "fred": src_fred, "ecb": src_ecb, "treasury": src_treasury, "nyfed": src_nyfed, "llama": src_llama}


def main():
    names = sys.argv[1:] or list(SOURCES)
    rows = read_json(DATA / "readings.json")
    rs = {r["id"]: r for r in rows}
    failed = 0
    for n in names:
        try:
            print(f"{n:9} ok       {', '.join(SOURCES[n](rs)) or '没有新数据'}")
        except (urllib.error.URLError, OSError, KeyError, ValueError, IndexError) as e:
            failed += 1
            print(f"{n:9} skipped  {type(e).__name__}: {str(e)[:120]}")
    write_json_lines(DATA / "readings.json", rows)
    print(f"{len(names) - failed}/{len(names)} sources refreshed. Next: python3 scripts/build.py")


if __name__ == "__main__":
    main()
