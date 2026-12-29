"""Extra series the report uses on top of ../data. Writes data/extra.json and data/flow.json.

    python3 report/fetch.py          # everything
    python3 report/fetch.py flow     # only what the liquidity map needs
"""
import csv
import io
import json
import sys
import time
import urllib.parse
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

OUT = Path(__file__).parent / "data" / "extra.json"
FRED = dict(bank_assets="TLAACBW027SBOG", bank_credit="TOTBKCR", ci="TOTCI", ndfi="LNFACBW027SBOG", deposits="DPSACBW027SBOG",
            bills="WSHOBL", mbs="WSHOMCB", ust="TREAST", hy="BAMLH0A0HYM2", bb="BAMLH0A1HYBB", ccc="BAMLH0A3HYC", bbb="BAMLC0A4CBBB",
            ig="BAMLC0A0CM", vix="VIXCLS", dgs2="DGS2", dgs10="DGS10", dgs30="DGS30", real10="DFII10", bei="T10YIE", tp="THREEFYTP10",
            broad="DTWEXBGS", spx="SP500", ndq="NASDAQCOM", brent="DCOILBRENTEU", effr="EFFR", gdp="GDP", rpo="RPONTSYD")


def get(url, tries=4):
    for i in range(tries):
        try:
            return urllib.request.urlopen(url, timeout=20).read()   # plain request: FRED stalls on an unfamiliar User-Agent
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(2 * 2 ** i)


FLOW = dict(notes="WLFN", foreign_rrp="WLRRAFOIAL", rrp_rate="RRPONTSYAWARD", srf_rate="SRFTSYD", iorb="IORB", mmf_repo="BOGZ1FL632051000Q", mmf_ust="BOGZ1FL633061105Q")


def fred(kv):
    k, s = kv
    rows = list(csv.reader(io.StringIO(get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={s}&cosd=2019-01-01").decode())))[1:]
    return k, [[d, float(v)] for d, v in rows if v not in ("", ".")]


def dts(table, **q):
    q = {"sort": "-record_date", "page[size]": 5000, **q}
    return json.loads(get("https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/dts/" + table + "?" + urllib.parse.urlencode(q)))["data"]


def main():
    with ThreadPoolExecutor(8) as ex:
        out = dict(ex.map(fred, FRED.items()))
    d = defaultdict(dict)
    for r in dts("debt_subject_to_limit", filter="record_date:gte:2026-06-01"):
        d[r["record_date"]][(r["debt_catg"], r["debt_catg_desc"])] = float(r["close_today_bal"])
    room = []
    for day, x in sorted(d.items()):
        g = lambda s: sum(v for (a, b), v in x.items() if s in f"{a} {b}")
        subj = g("Held by the Public") + g("Intragovernmental") - g("Not Subject to Limit") + g("Guaranteed Debt")
        room.append([day, round(subj / 1000, 1), round(g("Statutory Debt Limit") / 1000, 1)])
    out["debt"] = room                                  # date, debt subject to limit, limit (bn)
    net = defaultdict(float)
    for r in dts("public_debt_transactions", filter="record_date:gte:2026-01-01,security_type:eq:Bills"):
        try:
            net[r["record_date"][:7]] += float(r["transaction_today_amt"]) / 1000 * (1 if r["transaction_type"] == "Issues" else -1)
        except ValueError:
            pass
    out["bills_net"] = [[m, round(v, 1)] for m, v in sorted(net.items())]
    ops = defaultdict(float)
    for a, b in (("2025-07-01", "2025-12-31"), ("2026-01-01", "2026-06-30"), ("2026-07-01", "2026-12-31")):
        for o in json.loads(get(f"https://markets.newyorkfed.org/api/rp/results/search.json?startDate={a}&endDate={b}&operationTypes=repo"))["repo"]["operations"]:
            ops[o["operationDate"]] += float(o.get("totalAmtAccepted") or 0) / 1e9
    out["srf"] = [[k, round(v, 2)] for k, v in sorted(ops.items())]
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text("{\n" + ",\n".join(f'"{k}": {json.dumps(v, separators=(",", ":"))}' for k, v in out.items()) + "\n}\n")
    print({k: v[-1] for k, v in out.items()})


def flow():
    with ThreadPoolExecutor(8) as ex:
        out = dict(ex.map(fred, FLOW.items()))
    r = next(x for x in dts("debt_subject_to_limit", **{"page[size]": 20}) if x["debt_catg"] == "Debt Held by the Public")
    out["public_debt"] = [[r["record_date"], round(float(r["close_today_bal"]) / 1000, 1)]]
    v = json.loads(get("https://markets.newyorkfed.org/api/rates/secured/sofr/last/1.json"))["refRates"][0]
    out["sofr_volume"] = [[v["effectiveDate"], v["volumeInBillions"]]]
    (OUT.parent / "flow.json").write_text("{\n" + ",\n".join(f'"{k}": {json.dumps(v, separators=(",", ":"))}' for k, v in out.items()) + "\n}\n")
    print({k: v[-1] for k, v in out.items()})


if sys.argv[1:] != ["flow"]:
    main()
flow()
