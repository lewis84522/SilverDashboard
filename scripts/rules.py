"""Scoring rules, −2 (tight) … +2 (loose).

The thresholds are the ones used in the 《全球流动性报告》 series, so a score here is
comparable with the scores printed in earlier issues. Every function returns
(score, reasons); a reason is [text, points]. Missing inputs are skipped and named.
"""


def clip(v, lo=-2.0, hi=2.0):
    return max(lo, min(hi, v))


def step(v, table, last):
    """First points whose bound the value falls under; `last` above every bound."""
    for bound, pts in table:
        if v < bound:
            return pts
    return last


def central_banks(g3_yoy, pboc_ratio=None):
    if g3_yoy is None:
        return None, []
    s = 2 if g3_yoy > 5 else 1 if g3_yoy > 1.5 else 0 if g3_yoy >= -1.5 else -1 if g3_yoy >= -5 else -2
    why = [[f"美欧日三大央行资产，剔除汇率后同比 {g3_yoy:+.1f}%", s]]
    if pboc_ratio is not None and pboc_ratio >= 0.97:
        s += 0.5
        why.append(["人民银行总资产处于历史高位附近", 0.5])
    return clip(s), why


def plumbing(spread_bp=None, rrp=None, netliq_3m=None, rmp_paused=False):
    if rrp is None and spread_bp is None:
        return None, []
    s, why = 0.0, []
    if spread_bp is not None:
        p = 1 if spread_bp <= 0 else 0 if spread_bp <= 5 else -1 if spread_bp <= 15 else -2
        s += p
        why.append([f"SOFR 减 IORB 为 {spread_bp:+.0f} 个基点（0 以下无压力，5 以上开始稀缺）", p])
    if rrp is not None:
        p = -1 if rrp < 100 else 1 if rrp > 500 else 0
        s += p
        why.append([f"隔夜逆回购余额 {rrp * 10:,.{1 if rrp < 10 else 0}f} 亿美元（低于 1,000 亿为缓冲耗尽）", p])
    if netliq_3m is not None:
        p = 1 if netliq_3m > 150 else -1 if netliq_3m < -150 else 0
        s += p
        why.append([f"净流动性约 3 个月变化 {netliq_3m * 10:+,.0f} 亿美元（以 ±1,500 亿为界）", p])
    if rmp_paused:
        s -= 0.5
        why.append(["储备管理购债处于暂停", -0.5])
    return clip(s), why


def dollar(broad_3m):
    if broad_3m is None:
        return None, []
    s = 2 if broad_3m < -2 else 1 if broad_3m < -0.75 else 0 if broad_3m <= 0.75 else -1 if broad_3m <= 2 else -2
    return s, [[f"广义美元指数 3 个月 {broad_3m:+.1f}%（美元越强，境外借美元越贵）", s]]


def broad_money(yoy, accel=None):
    if yoy is None:
        return None, []
    p = 2 if yoy >= 7 else 1 if yoy >= 4.5 else 0 if yoy >= 2.5 else -1 if yoy >= 0 else -2
    why = [[f"美国 M2 同比 {yoy:+.1f}%（4.5% 以上偏松，2.5% 以下偏紧）", p]]
    s = p
    if accel is not None:
        a = 0.5 if accel > 1 else -0.5 if accel < -1 else 0
        s += a
        why.append([f"同比较 6 个月前变化 {accel:+.1f} 个百分点（超过 ±1 才计分）", a])
    return clip(s), why


def shadow(stable_chg):
    if stable_chg is None:
        return None, []
    s = 0.5 if stable_chg > 3 else -0.5 if stable_chg < -3 else 0
    return s, [[f"稳定币市值变化 {stable_chg:+.1f}%（以 ±3% 为界；货币基金只描述，不计分）", s]]


POLICY = {"fed": ("美联储", 1.0), "ecb": ("欧央行", 0.5), "boj": ("日本央行", 0.5), "pboc": ("人民银行", 0.5)}


def price(moves, ust10=None, tp10=None):
    """moves: {bank: change in policy rate over the comparison window}."""
    s, why = 0.0, []
    pol = 0.0
    names = []
    for bank, (name, w) in POLICY.items():
        d = moves.get(bank) or 0
        if d:
            pol += -w if d > 0 else w
            names.append(f"{name}{'加' if d > 0 else '降'}")
    pol = clip(pol, -1.5, 1.5)
    if names:
        why.append(["最近一次政策利率变动：" + "、".join(names), pol])
    s += pol
    if ust10 is not None:
        p = -1 if ust10 >= 5 else -0.5 if ust10 >= 4.25 else 0.5 if ust10 <= 3 else 0
        s += p
        why.append([f"美国 10 年期 {ust10:.2f}%（5% 以上显著压制估值）", p])
    if tp10 is not None:
        p = -0.5 if tp10 >= 0.75 else 0
        s += p
        why.append([f"10 年期期限溢价 {tp10:.2f}%", p])
    return clip(s), why


def risk(hy=None, ig=None, vix=None, nfci=None, nfci_ref=None):
    s, why, n = 0.0, [], 0
    if hy is not None:
        p = step(hy, [(3.5, 1), (4.5, 0.5), (6, 0), (8, -1)], -2)
        s += p; n += 1
        why.append([f"高收益债利差 {hy:.2f}%（3.5% 以下为极窄）", p])
    if ig is not None:
        p = 0.25 if ig < 1.0 else -0.5 if ig > 1.6 else 0
        s += p; n += 1
        why.append([f"投资级利差 {ig:.2f}%", p])
    if vix is not None:
        p = step(vix, [(16, 0.5), (20, 0), (30, -0.5)], -1.5)
        s += p; n += 1
        why.append([f"VIX {vix:.1f}", p])
    if nfci is not None:
        p = 0.5 if nfci < -0.3 else -1 if nfci > 0 else 0
        if nfci_ref is not None and nfci - nfci_ref > 0.03:
            p -= 0.25
        s += p; n += 1
        why.append([f"NFCI {nfci:.3f}（负值为宽于历史均值）", p])
    return (clip(s), why) if n else (None, [])
