"""The worked calculation behind every score, for the 方法 section.

Numbers come from the same readings the scores use, so the text cannot drift from the
result. `bands` lists every step of a rule as [text, points, a value inside the step];
tests/test_rules.py feeds those values back through rules.py.
"""
import rules
from common import WEIGHTS, month_add


def n(v, dp=1, plus=False):
    s = f"{abs(v):,.{dp}f}"
    zero = float(s.replace(",", "")) == 0
    return ("" if zero else "−" if v < 0 else "+" if plus else "") + s


def pts(v):
    return "0" if not v else n(v, 2 if round(v * 10) != v * 10 else 1 if v % 1 else 0, True)


BANDS = {
    "g3": [["高于 5%", 2, 6], ["1.5% 到 5%", 1, 3], ["−1.5% 到 1.5%", 0, 0], ["−5% 到 −1.5%", -1, -3], ["低于 −5%", -2, -6]],
    "pboc": [["不低于较高值的 97%", 0.5, 1.0], ["低于 97%", 0, 0.9]],
    "spread": [["0 或更低", 1, -3], ["0 到 5", 0, 3], ["5 到 15", -1, 10], ["高于 15", -2, 20]],
    "rrp": [["高于 5,000 亿", 1, 800], ["1,000 亿到 5,000 亿", 0, 300], ["低于 1,000 亿", -1, 50]],
    "net": [["增加超过 1,500 亿", 1, 200], ["±1,500 亿以内", 0, 0], ["减少超过 1,500 亿", -1, -200]],
    "rmp": [["在买", 0, False], ["暂停", -0.5, True]],
    "broad": [["跌超 2%", 2, -3], ["跌 0.75% 到 2%", 1, -1], ["±0.75% 以内", 0, 0], ["涨 0.75% 到 2%", -1, 1], ["涨超 2%", -2, 3]],
    "m2": [["7% 以上", 2, 8], ["4.5% 到 7%", 1, 5], ["2.5% 到 4.5%", 0, 3], ["0 到 2.5%", -1, 1], ["负增长", -2, -1]],
    "accel": [["加快超过 1", 0.5, 2], ["±1 以内", 0, 0], ["放慢超过 1", -0.5, -2]],
    "stable": [["涨超 3%", 0.5, 5], ["±3% 以内", 0, 0], ["跌超 3%", -0.5, -5]],
    "ust": [["3% 或更低", 0.5, 2], ["3% 到 4.25%", 0, 4], ["4.25% 到 5%", -0.5, 4.5], ["5% 以上", -1, 5.2]],
    "tp": [["低于 0.75%", 0, 0.5], ["0.75% 以上", -0.5, 0.9]],
    "hy": [["低于 3.5%", 1, 3], ["3.5% 到 4.5%", 0.5, 4], ["4.5% 到 6%", 0, 5], ["6% 到 8%", -1, 7], ["8% 以上", -2, 9]],
    "ig": [["低于 1%", 0.25, 0.9], ["1% 到 1.6%", 0, 1.2], ["高于 1.6%", -0.5, 2]],
    "vix": [["低于 16", 0.5, 14], ["16 到 20", 0, 18], ["20 到 30", -0.5, 25], ["30 以上", -1.5, 40]],
    "nfci": [["低于 −0.3", 0.5, -0.5], ["−0.3 到 0", 0, -0.1], ["高于 0", -1, 0.2]],
}


def build(d, cur, gauges):
    v, der, r = d.v, cur["derived"], d.r
    why = {k: [w[1] for w in x] for k, x in cur["why"].items()}
    cb = {x["month"]: x for x in d.cb}
    fx = {x["month"]: x for x in d.fx}
    m, m0 = der["g3_month"], month_add(der["g3_month"], -12)
    e, y = fx[m]["eurusd"], fx[m]["usdjpy"]
    usd = lambda q: (cb[q]["fed_usd_bn"] + cb[q]["ecb_eur_bn"] * e + cb[q]["boj_jpy_tn"] * 1000 / y) / 1000
    row = lambda q: f"{cb[q]['fed_usd_bn'] / 1000:.2f} + {cb[q]['ecb_eur_bn'] / 1000:.2f} × {e:.3f} + {cb[q]['boj_jpy_tn']:.0f} ÷ {y:.1f} = {usd(q):.2f} 万亿美元"
    bm = der["broad_month"]
    b1, b0 = fx[bm]["broad_dollar"], fx[month_add(bm, -3)]["broad_dollar"]
    m2 = {x["month"]: x["m2_bn"] for x in d.m2}
    mm = max(m2)
    y12, y6 = month_add(mm, -12), month_add(mm, -6)
    yoy6 = (m2[y6] / m2[month_add(y6, -12)] - 1) * 100
    pl = {x["date"]: x for x in d.pl}
    net = lambda q: f"{pl[q]['total_assets']:,.1f} − {pl[q]['tga']:,.1f} − {pl[q]['on_rrp']:,.1f}"
    day = lambda s: f"{int(s[5:7])} 月 {int(s[8:10])} 日"
    mon = lambda s: f"{s[:4]} 年 {int(s[5:7])} 月"
    sc, pb = r["stablecoin"], r["pboc_assets"]
    peak = max(pb["value"], pb["prev"])
    ref = r["nfci"]["prev"]
    drop = v("nfci") - ref > 0.03
    it = lambda name, how, calc, key, p, extra=None: dict(name=name, how=how, calc=calc, bands=[b[:2] for b in BANDS[key]] if key else extra, pts=p)
    banks = [("美联储", "ffr_upper", 1.0), ("欧央行", "ecb_dfr", 0.5), ("日本央行", "boj_rate", 0.5), ("人民银行", "pboc_rate", 0.5)]
    mv = [(a, r[k]["value"] - r[k]["prev"], w) for a, k, w in banks]
    raw = sum((-w if x > 0 else w if x < 0 else 0) for _, x, w in mv)
    L = {
        "L0": dict(see="央行投放的基础货币在变多还是变少。", items=[
            it("美欧日三大央行资产同比", "美联储资产 + 欧央行资产 × 欧元兑美元 + 日本央行资产 ÷ 美元兑日元，再和 12 个月前相比。两头都用同一个月的平均汇率折算，所以美元涨跌不会造成“假缩表”。",
               [f"{mon(m)}：{row(m)}", f"{mon(m0)}：{row(m0)}", f"{usd(m):.2f} ÷ {usd(m0):.2f} − 1 = {n(der['g3_yoy'], 1, True)}%"], "g3", why["L0"][0]),
            it("人民银行总资产", "最近一个月的总资产，除以最近两个月里较高的那个。没有缩水就加半分。人民币有资本管制，所以只占很小的分量。",
               [f"{pb['value']:.2f} ÷ {peak:.2f} = {pb['value'] / peak * 100:.0f}%"], "pboc", why["L0"][1] if len(why["L0"]) > 1 else 0)],
            past="公式相同，但不含人民银行的半分，因为没有收集到逐月数据。",
            shown=[["美联储、欧央行、日本央行资产", "月末最后一次公布的数，用本国货币"]]),
        "L1": dict(see="美元体系里的钱够不够周转，借一晚上的钱贵不贵。", items=[
            it("SOFR 减 IORB", "SOFR 是用国债作抵押借一晚美元的利率，IORB 是美联储付给银行准备金的利率。前者高过后者，说明愿意出借的钱变少了。单位是基点，1 个基点等于 0.01 个百分点。",
               [f"({v('sofr'):.2f}% − {v('iorb'):.2f}%) × 100 = {n(der['sofr_iorb_bp'], 0, True)} 个基点（{day(r['sofr']['as_of'])}）"], "spread", why["L1"][0]),
            it("隔夜逆回购余额", "货币基金等机构存在美联储的隔夜余钱，取纽约联储公布的单日用量。它是准备金外面的一层垫子，用完以后，发债和缩表会直接消耗准备金。",
               [f"{n(v('on_rrp') * 10, 1)} 亿美元（{day(r['on_rrp']['as_of'])}）"], "rrp", why["L1"][1]),
            it("净流动性的 3 个月变化", "净流动性 = 美联储总资产 − 财政部账户 − 隔夜逆回购，单位十亿美元，取每周三的数，和 3 个月前相比。",
               [f"{day(der['netliq_date'])}：{net(der['netliq_date'])} = {der['netliq']:,.1f}", f"{day(der['netliq_ref'])}：{net(der['netliq_ref'])} = {der['netliq'] - der['netliq_3m']:,.1f}",
                f"相差 {n(der['netliq_3m'] * 10, 0, True)} 亿美元"], "net", why["L1"][2]),
            it("储备管理购债", "美联储为维持准备金而买短债。处于暂停时扣半分。", [f"目前每月 {v('rmp') * 10:.0f} 亿美元" if v("rmp") else "目前暂停"], "rmp", -0.5 if v("rmp") == 0 else 0)],
            past="SOFR 减 IORB 用当月平均值，单日尖峰会被抹平；逆回购和净流动性用当月最后一个周三。2021 年 7 月以前没有 IORB，用当时的超额准备金利率代替。购债暂停只标在 2026 年 8 到 11 月。",
            shown=[["准备金、财政部账户", "当月最后一个周三的余额"]]),
        "L2": dict(see="美国以外的人拿到美元贵不贵。", items=[
            it("广义美元指数的 3 个月涨跌", "美联储编制的贸易加权美元指数，用月平均值，和 3 个月前相比。美元越强，境外借美元的负担越重，所以上涨扣分。",
               [f"{mon(bm)} {b1:.2f} ÷ {mon(month_add(bm, -3))} {b0:.2f} − 1 = {n(der['broad_3m'], 1, True)}%"], "broad", why["L2"][0])],
            past="公式相同。", shown=[["美元兑日元、美元兑人民币", "月平均值"]]),
        "L3": dict(see="银行有没有把钱放大成存款和贷款。", items=[
            it("美国 M2 同比", "M2 是现金、活期、储蓄、小额定期存款和零售货币基金的总和，取季调后的月度数据，和 12 个月前相比。",
               [f"{mon(mm)} {m2[mm]:,.1f} ÷ {mon(y12)} {m2[y12]:,.1f} − 1 = {n(v('us_m2_yoy'), 1, True)}%"], "m2", why["L3"][0]),
            it("同比有没有加速", "现在的同比，减去 6 个月前的同比。变化超过 1 个百分点才计分。",
               [f"{v('us_m2_yoy'):.1f}% − {yoy6:.1f}% = {n(der['m2_accel'], 1, True)} 个百分点"], "accel", why["L3"][1])],
            past="公式相同，用现在能查到的修订后数据，和当时公布的数可能略有出入。", shown=[["美国 M2 余额", "当月值"], ["欧元区 M3 同比", "欧央行公布值"]]),
        "L4": dict(see="银行以外的现金在增加还是撤走。", items=[
            it("稳定币市值变化", "全部美元稳定币的总市值，和近一年的最高点相比。货币基金体量大得多，但它变大可能是避险，也可能是利率高，方向不好判断，所以只展示，不计分。",
               [f"{sc['value'] * 10:,.0f} ÷ {sc['prev'] * 10:,.0f} 亿美元（{sc['prev_label']}）− 1 = {n((sc['value'] / sc['prev'] - 1) * 100, 1, True)}%"], "stable", why["L4"][0])],
            past="改为和 3 个月前相比，“现在”一列是和近一年高点相比，两者口径不同。这一层在综合分里只占 5%。",
            shown=[["货币基金", "美联储资金流量表的季度数，三个月里显示同一个值"]]),
        "L5P": dict(see="钱的价格在涨还是在跌。", items=[
            it("四大央行最近一次利率变动", "看每家央行最近一次是加还是降。美联储计 1 分，欧央行、日本央行、人民银行各计 0.5 分，加息为负，降息为正，合计最多算到 ±1.5。人民银行这次是把政策利率从 7 天期换到隔夜，不完全等于降息。",
               ["，".join(f"{a}{'加' if x > 0 else '降' if x < 0 else '未动'} {n(-w if x > 0 else w if x < 0 else 0, 1, True)}" for a, x, w in mv) + f"，合计 {n(raw, 1, True)}"], None, why["L5P"][0], [["合计后截在 −1.5 到 +1.5", why["L5P"][0]]]),
            it("美国 10 年期国债收益率", "美国财政部每日公布的到期收益率。它是各类资产定价的底，越高扣分越多。", [f"{v('ust10'):.2f}%（{day(r['ust10']['as_of'])}）"], "ust", why["L5P"][1]),
            it("10 年期期限溢价", "投资者持有长债所要的额外补偿，用美联储的 Kim-Wright 模型估算。", [f"{v('tp10'):.2f}%（{day(r['tp10']['as_of'])}）"], "tp", why["L5P"][2])],
            past="利率变动改看过去 3 个月的净变化，3 个月没动记 0，所以加息停下来以后分数会回升。10 年期和期限溢价用月平均值。",
            shown=[["四家央行政策利率", "月末生效的水平"]]),
        "L5R": dict(see="投资者愿不愿意冒险。", items=[
            it("高收益债利差", "低评级公司债比国债多付的利息，用 ICE 美银指数的期权调整利差。越窄说明越不怕违约。", [f"{v('hy_oas'):.2f}%（{day(r['hy_oas']['as_of'])}）"], "hy", why["L5R"][0]),
            it("投资级利差", "高评级公司债的同一种利差。", [f"{v('ig_oas'):.2f}%（{day(r['ig_oas']['as_of'])}）"], "ig", why["L5R"][1]),
            it("VIX", "由标普 500 期权价格推算出的未来 30 天波动率。", [f"{v('vix'):.1f}（{day(r['vix']['as_of'])}）"], "vix", why["L5R"][2]),
            it("金融条件指数 NFCI", "芝加哥联储把 105 个市场和信贷指标合成的周度指数，0 是历史平均，负数是比平均宽松。比约四周前上升超过 0.03，再扣 0.25 分。",
               [f"{n(v('nfci'), 3)}（{day(r['nfci']['as_of'])}），四周前 {n(ref, 3)}，{'上升超过 0.03，扣 0.25 分' if drop else '变化不到 0.03，不另扣分'}"], "nfci", why["L5R"][3])],
            past="四项都用月平均值，不做“比四周前上升”的扣分。两种利差的公开数据只从 2023 年 12 月底开始，更早的月份只有 VIX 和 NFCI 两项，和近年的分数不能直接比高低。",
            shown=[]),
    }
    rows = []
    for k, x in L.items():
        raw_sum = sum(i["pts"] for i in x["items"])
        s = rules.clip(raw_sum)
        assert round(s, 2) == cur["scores"][k], (k, s, cur["scores"][k])
        parts = " ".join((pts(i["pts"]) if j == 0 else ("− " if i["pts"] < 0 else "+ ") + pts(abs(i["pts"])).lstrip("+")) for j, i in enumerate(x["items"]))
        total = (f"{parts} = {pts(raw_sum)}" + (f"，超出范围，截到 {pts(s)}" if s != raw_sum else "")) if len(x["items"]) > 1 else pts(s)
        rows.append(dict(id=k, total=total, **x))
    s, g = cur["scores"], gauges
    l5 = (s["L5P"] + s["L5R"]) / 2
    term = lambda k, val: f"{WEIGHTS[k] * 100:.0f}% × ({n(val, 3 if round(val * 100) != val * 100 else 2, True)})"
    q = " + ".join(term(k, s[k]) for k in ("L0", "L1", "L2", "L3", "L4"))
    return dict(rows=rows, total=[
        ["数量", f"[{q}] ÷ 75% = {n(g['quantity'], 2, True)}", "前五层按权重平均"],
        ["价格", n(g["price"], 2, True), "就是“资金价格”那一行"],
        ["风险偏好", n(g["risk"], 2, True), "就是“风险偏好”那一行"],
        ["综合", f"{q} + {term('L5', l5)} = {n(g['composite'], 2, True)}", "第六层取资金价格和风险偏好的平均"]])
