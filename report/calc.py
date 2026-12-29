"""Prints every number the report works out for itself, so the text can be checked against it."""
from datetime import date, timedelta
import build
X, at, P = build.X, build.at, {r["date"]: r for r in build.PL}
back = lambda s, w=52: at(s, (date.fromisoformat(s[-1][0]) - timedelta(weeks=w)).isoformat())
yoy = lambda k: (X[k][-1][1] / back(X[k]) - 1) * 100
now, ago = build.PL[-1], P[(date.fromisoformat(build.PL[-1]["date"]) - timedelta(weeks=52)).isoformat()]
R0, T0, BA = now["reserves"], now["tga"], X["bank_assets"][-1][1]
print("一年增速", {k: round(yoy(k), 2) for k in ("bank_assets", "bank_credit", "ci", "ndfi", "deposits")}, "银行资产增加", round(BA - back(X["bank_assets"]), 1))
print("联储一年", now["date"], ago["date"], {k: round(now[k] - ago[k], 1) for k in ("total_assets", "reserves", "tga", "on_rrp")}, "其他负债", round((now["total_assets"] - now["reserves"] - now["tga"] - now["on_rrp"]) - (ago["total_assets"] - ago["reserves"] - ago["tga"] - ago["on_rrp"]), 1))
ratio = lambda r, m: r / (BA * (1 + yoy("bank_assets") / 100) ** (m / 12)) * 100
print("比率", round(R0 / BA * 100, 2), "一年前", round(ago["reserves"] / back(X["bank_assets"]) * 100, 2), "倍数", round(BA / R0, 2), round(back(X["bank_assets"]) / ago["reserves"], 2))
print("保持比率每年需要", round(R0 * yoy("bank_assets") / 100, 1), "每月", round(R0 * yoy("bank_assets") / 1200, 1))
for n, t, buy, m in (("1 月末高点", 1025, 10, 1.4), ("1 月末 上沿", 1075, 10, 1.4), ("3 月末 不买", 1000, 0, 3.5), ("3 月末 每月 100 亿", 1000, 30, 3.5), ("3 月末 德银", 1000, 90, 3.5)):
    r = R0 - (t - T0) + buy
    print(n, round(r, 1), f"{ratio(r, m):.2f}%")
hold = min(v for d, v in build.F["ratio"] if d >= "2020-04") / 100 * BA * (1 + yoy("bank_assets") / 100) ** (3.5 / 12)
print("守住最低比率，一季度要买", round(hold - (R0 - (1000 - T0)), 1), "银行资产", round(BA * (1 + yoy("bank_assets") / 100) ** (3.5 / 12), 1))
top = R0 - (1000 - T0) + 30
for n, t in (("德银 2,050 亿", 205), ("账户降 4,000 亿", 600)):
    low = top + (1000 - t) - 120
    print("上限期", n, "准备金", round(low, 1), "增加", round(low - top, 1), "重建后", round(low - (1000 - t) + 120, 1), "减少", round((1000 - t) - 120, 1))
r = {d: l - s for d, s, l in X["debt"]}
d0, d1 = "2026-09-30", X["debt"][-1][0]
p = (r[d0] - r[d1]) / (date.fromisoformat(d1) - date.fromisoformat(d0)).days
print("上限余量", round(r[d1], 1), "每天", round(p, 2), "可用天数", round(r[d1] / p), date.fromisoformat(d1) + timedelta(days=r[d1] / p))
print("2026 净发短债", round(sum(v for m, v in X["bills_net"] if m >= "2026"), 1), "联储增持短债", round((X["bills"][-1][1] - at(X["bills"], "2025-12-31")) / 1000, 1))
peak = {}
for k in ("ig", "bbb", "bb", "hy", "ccc"):
    s = [x for x in X[k] if x[0] >= "2026"]
    m = max(s, key=lambda x: x[1]); a = at(X[k], "2025-12-31")
    print(k, a, at(X[k], "2026-08-28"), m, s[-1], "收回", round((m[1] - s[-1][1]) / (m[1] - a) * 100), "%")
print("10 年期一年", {k: (at(X[k], "2025-12-31"), X[k][-1]) for k in ("dgs10", "real10", "bei", "tp", "dgs2")})
for a, b in (("2023-01-18", "2023-05-31"), ("2023-05-31", "2023-08-30"), ("2025-01-22", "2025-07-02"), ("2025-07-02", "2025-10-29")):
    s = [v for d, v in build.SPREAD if a <= d <= b]
    print(a, b, "标普", round((at(X["spx"], b) / at(X["spx"], a) - 1) * 100, 1), "10 年期", round((at(X["dgs10"], b) - at(X["dgs10"], a)) * 100), "SOFR−IORB>5 天数", sum(v > 5 for v in s), len(s), {k: round(P[b][k] - P[a][k], 1) for k in ("total_assets", "reserves", "tga", "on_rrp")})
for y in ("2019", "2025", "2026"):
    print(y, "SOFR−IORB>5", [d for d, v in build.SPREAD if d[:4] == y and v > 5][-12:], sum(v > 5 for d, v in build.SPREAD if d[:4] == y))
q = sorted((round(v, 2), d) for d, v in build.F["ratio"])
print("比率低点", [x for x in q if x[1] >= "2020-04"][:4], [x for x in q if "2019-09-01" < x[1] < "2020-03-31"][:2], [x for x in q if "2020-01" <= x[1] < "2020-04"][-1:])
