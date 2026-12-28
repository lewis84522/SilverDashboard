"""Numbers for the template's worked example (US business cycle), all from FRED's public CSV downloads."""
import csv
import io
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

CACHE = Path(__file__).parent / ".cache"
START, SCORE_FROM, MIN_OBS = "2007-01", "1990-01", 120

# id: (layer, name, unit, decimals, signed, direction (+1 = higher is hotter), FRED series, transform, publisher)
IND = {
    "curve": ("L0", "10 年减 3 个月利差", "%", 2, True, 1, "T10Y3M", "level", "美联储"),
    "nfci": ("L0", "金融条件 NFCI", "", 2, False, -1, "NFCI", "level", "芝加哥联储"),
    "sloos": ("L0", "收紧企业贷款的银行净占比", "%", 1, True, -1, "DRTSCILM", "level", "美联储"),
    "permit": ("L1", "营建许可同比", "%", 1, True, 1, "PERMIT", "yoy3", "美国普查局"),
    "newhome": ("L1", "新屋销售同比", "%", 1, True, 1, "HSN1F", "yoy3", "美国普查局"),
    "mort": ("L1", "房贷利率较一年前", "个百分点", 2, True, -1, "MORTGAGE30US", "chg12", "房地美"),
    "ip": ("L2", "工业产出同比", "%", 1, True, 1, "INDPRO", "yoy", "美联储"),
    "capex": ("L2", "核心资本品订单同比", "%", 1, True, 1, "NEWORDER", "yoy3", "美国普查局"),
    "tcu": ("L2", "产能利用率", "%", 1, False, 1, "TCU", "level", "美联储"),
    "pce": ("L3", "实际消费同比", "%", 1, True, 1, "DPCERA3M086SBEA", "yoy", "美国经济分析局"),
    "retail": ("L3", "实际零售同比", "%", 1, True, 1, "RRSFS", "yoy3", "圣路易斯联储"),
    "sent": ("L3", "消费者信心", "", 1, False, 1, "UMCSENT", "level", "密歇根大学"),
    "pay": ("L4", "月均新增非农", "万人", 1, True, 1, "PAYEMS", "add3", "美国劳工统计局"),
    "urchg": ("L4", "失业率较一年前", "个百分点", 1, True, -1, "UNRATE", "chg12", "美国劳工统计局"),
    "claims": ("L4", "初请失业金同比", "%", 1, True, -1, "ICSA", "yoy", "美国劳工部"),
    "cpce": ("L5", "核心 PCE 同比", "%", 1, True, 1, "PCEPILFE", "yoy", "美国经济分析局"),
    "cpi": ("L5", "CPI 同比", "%", 1, True, 1, "CPIAUCSL", "yoy", "美国劳工统计局"),
    "wage": ("L5", "生产岗位时薪同比", "%", 1, True, 1, "AHETPI", "yoy", "美国劳工统计局"),
}
# shown, but not scored
ALSO = {
    "permits": ("L1", "营建许可", "万套", 1, "PERMIT", 0.1, "美国普查局"),
    "mortgage": ("L1", "30 年房贷利率", "%", 2, "MORTGAGE30US", 1, "房地美"),
    "ur": ("L4", "失业率", "%", 1, "UNRATE", 1, "美国劳工统计局"),
}
HOW = {"level": "水平", "yoy": "同比", "yoy3": "3 个月均值的同比", "chg12": "12 个月变化", "add3": "3 个月均值"}


def fetch(ids):
    CACHE.mkdir(exist_ok=True)

    def one(s):
        f = CACHE / f"{s}.csv"
        if not f.exists():
            with urllib.request.urlopen(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={s}&cosd=1960-01-01", timeout=40) as r:
                f.write_bytes(r.read())
        rows = list(csv.reader(io.StringIO(f.read_text())))[1:]
        return s, [(d, float(v)) for d, v in rows if v not in ("", ".")]

    with ThreadPoolExecutor(6) as ex:
        return dict(ex.map(one, sorted(set(ids))))


def add(m, k):
    y, n = int(m[:4]), int(m[5:7]) - 1 + k
    return f"{y + n // 12}-{n % 12 + 1:02d}"


def months(a, b):
    out = [a]
    while out[-1] < b:
        out.append(add(out[-1], 1))
    return out


def monthly(rows):
    acc = {}
    for d, v in rows:
        acc.setdefault(d[:7], []).append(v)
    return {m: sum(x) / len(x) for m, x in acc.items()}


def mean3(s):
    """Three-month average; one missing month (the autumn 2025 shutdown) is tolerated."""
    out = {}
    for m in s:
        w = [s[k] for k in (m, add(m, -1), add(m, -2)) if k in s]
        if len(w) >= 2:
            out[m] = sum(w) / len(w)
    return out


def transform(s, how):
    if how == "yoy3":
        s = mean3(s)
    if how.startswith("yoy"):
        return {m: (v / s[add(m, -12)] - 1) * 100 for m, v in s.items() if add(m, -12) in s}
    if how == "chg12":
        return {m: v - s[add(m, -12)] for m, v in s.items() if add(m, -12) in s}
    if how == "add3":  # thousands to 万人, average monthly change over three months
        return {m: (v - s[add(m, -3)]) / 30 for m, v in s.items() if add(m, -3) in s}
    return dict(s)


def fill_quarters(s, last):
    return {m: s[k] for m in months(min(s), last) for k in [next((x for x in (m, add(m, -1), add(m, -2)) if x in s), None)] if k}


def points(pct):
    return -2 if pct < 10 else -1 if pct < 30 else 0 if pct <= 70 else 1 if pct <= 90 else 2


def score(series, direction, month):
    """Place in the indicator's own history up to that month, turned into −2…+2."""
    if month not in series:
        return None
    seen = [v for m, v in series.items() if SCORE_FROM <= m <= month]
    if len(seen) < MIN_OBS:
        return None
    v = series[month]
    pct = (sum(x < v for x in seen) + 0.5 * sum(x == v for x in seen)) / len(seen) * 100
    return pct, points(pct if direction > 0 else 100 - pct)


def load(now):
    raw = fetch([x[6] for x in IND.values()] + [x[4] for x in ALSO.values()] +
                ["USREC", "CLF16OV", "CE16OV", "CIVPART", "USCONS", "SAHMREALTIME", "FEDFUNDS", "GDPC1", "DPCERE1Q156NBEA", "A011RE1Q156NBEA", "A008RE1Q156NBEA",
                 "A822RE1Q156NBEA", "A019RE1Q156NBEA"])
    mon = {k: monthly(v) for k, v in raw.items()}
    mon["DRTSCILM"] = fill_quarters(mon["DRTSCILM"], now)
    ser = {k: transform(mon[x[6]], x[7]) for k, x in IND.items()}
    return raw, mon, ser
