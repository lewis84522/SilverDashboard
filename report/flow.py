"""Words and numbers of the 流动性地图 tab. build.py writes the result to site/flow.json; site/flow.js draws it.

Every amount is worked out here from the same weekly H.4.1 figures the rest of the page uses, so the text moves with the data.
Check the sentences after each update: the code changes the numbers, not the judgement around them.
"""
import json
from pathlib import Path

HERE = Path(__file__).parent
STEP = 500      # every action moves 5,000 亿 unless it says otherwise


def amt(v, dp=2):
    """十亿美元 to 亿 or 万亿, unsigned."""
    v = abs(v)
    return f"{v / 1000 + 1e-9:,.{dp}f} 万亿" if v >= 1000 else f"{v * 10:,.0f} 亿"


def move(v):
    return ("增加 " if v > 0 else "减少 ") + amt(v)


def day(d, year=False):
    y, m, x = d.split("-")
    return (f"{y} 年 " if year else "") + f"{int(m)} 月 {int(x)} 日"


def make(D, X, PL, SPREAD):
    Z = json.loads((HERE / "data/flow.json").read_text())
    at = lambda s, d: [v for a, v in s if a <= d][-1]
    P = {r["date"]: r for r in PL}

    def state(d):
        r, cash = P[d], at(Z["notes"], d) / 1000
        return dict(oth=round(r["total_assets"] - r["reserves"] - r["tga"] - r["on_rrp"] - cash, 1), cash=round(cash, 1), tga=r["tga"], res=r["reserves"], rrp=r["on_rrp"])

    tot = lambda d: P[d]["total_assets"]
    dlt = lambda a, b: {k: P[b][k] - P[a][k] for k in ("total_assets", "reserves", "tga", "on_rrp")}
    now = PL[-1]["date"]
    S, ago = state(now), f"{int(now[:4]) - 1}-12-24"
    peak = max(PL, key=lambda r: r["total_assets"])["date"]
    q0, q1 = "2022-06-01", "2025-12-03"            # runoff started on 1 June 2022 and stopped on 1 December 2025
    qt, yr = dlt(q0, q1), dlt(ago, now)
    rebuild, drain23, drain25, pad = dlt("2025-07-02", "2025-10-29"), dlt("2023-01-18", "2023-05-31"), dlt("2025-01-22", "2025-07-02"), dlt("2023-05-31", "2023-08-30")
    share = qt["on_rrp"] / qt["total_assets"] * 100
    ba, dep = X["bank_assets"][-1][1], X["deposits"][-1][1]
    ba0 = at(X["bank_assets"], "2025-12-17")
    ratio, ratio0 = S["res"] / ba * 100, P[ago]["reserves"] / ba0 * 100
    ratio_loan = S["res"] / (ba + STEP) * 100
    mmf = next(x["v"] for x in D["scale"] if "货币" in x["name"]) * 1000
    pub, vol = Z["public_debt"][-1][1], Z["sofr_volume"][-1][1]
    sp, spd = SPREAD[-1][1], SPREAD[-1][0]
    C = [r for r in SPREAD if r[0] >= "2025-07-01"]
    floor, roof = round((Z["rrp_rate"][-1][1] - Z["iorb"][-1][1]) * 100), round((Z["srf_rate"][-1][1] - Z["iorb"][-1][1]) * 100)
    year = [v for d, v in SPREAD if d > f"{int(spd[:4]) - 1}{spd[4:]}"]
    srf = {d: v for d, v in X["srf"]}
    cash_yr = S["cash"] - state(ago)["cash"]
    room = X["debt"][-1][2] - X["debt"][-1][1]
    last = lambda k: X[k][-1][1]
    rrp_day = next(r for r in D["readings"] if r["id"] == "on_rrp")
    spx = lambda d: at(X["spx"], d)
    assert spx("2023-08-30") > spx("2023-05-31") and spx("2025-10-29") > spx("2025-07-02")      # quoted under 误会
    assert abs(sum(S.values()) - tot(now)) < .2 and C and max(v for d, v in C if d == "2025-10-31") == 32

    A = lambda i, name, title, body, steps, effect, nodes, real, delta=None, start=None, press=0, amount=STEP: dict(
        id=i, name=name, title=title, body=body, steps=[dict(p=s[0], dir=s[1], tone=s[2], t=s[3], **({"l": s[4]} if len(s) > 4 else {})) for s in steps], effect=effect, nodes=nodes, real=real, delta=delta or {}, start=start, press=press, amount=amount)
    ST = "5,000 亿"
    actions = [
        dict(id="all", name="全图", title="先认三样东西", steps=[], nodes={}, delta={}, start=None, press=0, points=[
            ["水箱", f"里面是联储发行的钱，水位就是联储总资产，现在 {amt(tot(now))}美元。联储买债，水位上升；联储缩表，水位下降。别人只能在格子之间搬水，或者向联储借一点。"],
            ["格子", "每一层属于一类在联储有账户的人。准备金归银行，财政部账户归财政部，逆回购归货币基金，现金在所有人手里。水位不变时，一层变厚，别的层就要变薄。"],
            ["水管和压力表", "企业、居民和对冲基金在联储没有账户，只能用银行存款，或者去回购市场借。回购市场上的压力表往右偏，说明借一晚美元变贵了。"]],
            foot="动作里的 5,000 亿美元是示意，统一大小是为了比较方向。点图上任意一块，看它是谁、现在多大。"),
        A("buy", "联储买债", "联储买债，水位上升", "这是给整个水箱加水的主要办法。联储付出去的钱是当场新造的，不从任何人那里拿。",
          [("fed", 1, "cool", "联储买入短期国债，把新造的准备金记到银行账上。"), ("bank", 1, "cool", "卖债的投资者在银行多了一笔存款，银行在联储多了同样多的准备金。")],
          [f"+{ST}", f"+{ST}", f"最多 +{ST}", "下降"], dict(fed=f"资产 +{ST}", bank=f"准备金 +{ST}", hh="卖债换来存款"),
          f"过去一年联储总资产增加 {amt(yr['total_assets'])}，准备金只增加 {amt(yr['reserves'])}。加进去的水大多被财政部账户（增加 {amt(yr['tga'])}）和流通中的现金分走了。缩表就是把这两步倒过来走。", dict(res=STEP), press=-1),
        A("issue", "财政部存钱", "财政部存钱，银行那一格变薄", "发国债和收税对银行体系是同一件事：客户的存款付给财政部，银行的准备金跟着划走。联储总资产没有变，水位也没有变。",
          [("tax", 1, "warm", "投资者用存款买新发的国债，或者企业交税。", "买国债、交税"), ("swap", 1, "warm", "银行替客户付款，准备金从银行那一格划进财政部那一格。")],
          ["0", f"−{ST}", f"−{ST}", "上升"], dict(bank=f"准备金 −{ST}", hh=f"存款 −{ST}", tsy=f"账户 +{ST}"),
          f"2025 年 7 月 2 日到 10 月 29 日，财政部账户{move(rebuild['tga'])}，准备金{move(rebuild['reserves'])}，10 月 31 日 SOFR 高出准备金利率 32 个基点。2027 年一季度财政部计划把账户升到 1 万亿，走的就是这条路。",
          dict(tga=STEP, res=-STEP), press=1),
        A("spend", "财政部花钱", "财政部花钱，水回到银行", "债务碰到上限以后，财政部不能净增发债，只好花账户里的存款。钱付给企业和居民，准备金随之回升。",
          [("swap", -1, "cool", "财政部付款，钱从它那一格划回银行那一格。"), ("tax", -1, "cool", "收款的企业和居民多了一笔存款。", "领到付款")],
          ["0", f"+{ST}", f"+{ST}", "下降"], dict(bank=f"准备金 +{ST}", hh=f"存款 +{ST}", tsy=f"账户 −{ST}"),
          f"放水不一定全进准备金。2023 年 1 到 5 月账户{move(drain23['tga'])}，准备金只{move(drain23['reserves'])}；2025 年 1 到 7 月账户{move(drain25['tga'])}，准备金反而{move(drain25['reserves'])}。两次都有联储缩表同时在抽水，还有一部分钱回到了逆回购。",
          dict(tga=-STEP, res=STEP), press=-1),
        A("pad", "逆回购来垫", "有垫子的时候，发债伤不到银行", "这张图倒回 2023 年 5 月底，最上面还有 2.25 万亿美元逆回购。货币基金把停在联储的钱取出来买短债，财政部账户多出来的部分由它付。",
          [("rrp", 1, "cool", "货币基金从联储逆回购里取出现金。"), ("bills", 1, "cool", "它用这笔钱买财政部新发的短债。"), ("tga", -1, "cool", "钱进了财政部账户。银行那一格没有动。")],
          ["0", "0", "0", "基本不变"], dict(fed="资产不变", mmf="逆回购换成短债", tsy=f"账户 +{ST}", bank="准备金不变"),
          f"2023 年 5 月 31 日到 8 月 30 日，财政部账户{move(pad['tga'])}，逆回购{move(pad['on_rrp'])}，准备金只{move(pad['reserves'])}。现在逆回购只剩 {rrp_day['value'] * 10:.1f} 亿，这条路已经走不通，同样的发债会直接落到准备金上。",
          dict(tga=STEP, rrp=-STEP), start=dict(date="2023-05-31", v=state("2023-05-31"))),
        A("loan", "银行放贷", "银行放贷造出存款，准备金一分没多", "银行批出一笔贷款时，同时在借款人账户里记一笔存款。钱就这样多了出来，水箱里却没有变化。",
          [("dep", -1, "cool", "银行记一笔贷款，也记一笔同样大的存款。", "贷款变存款")],
          ["0", "0", f"+{ST}", "先不变，越积越紧"], dict(bank=f"贷款 +{ST}", hh=f"存款 +{ST}"),
          f"过去一年银行总资产增加 {amt(ba - ba0)}，准备金只增加 {amt(yr['reserves'])}，准备金占银行资产从 {ratio0:.2f}% 降到 {ratio:.2f}%。按图里的 {ST}再放一次，比率会到 {ratio_loan:.2f}%。同样一格水，要支撑的付款越来越多。"),
        A("shift", "存款搬进货基", "存款搬家，回购市场多了出借人", "居民嫌存款利息低，把钱换成货币基金份额。基金拿到钱以后借给回购市场，或者存回联储，两种去向结果不同。",
          [("fund", 1, "cool", "存款换成货币基金份额。"), ("lend", 1, "cool", "基金把钱在回购市场借出一晚，借款人花出去后又变成别人的存款。")],
          ["0", "0", "换了主人，总额不变", "下降"], dict(hh="存款换成份额", mmf=f"份额 +{ST}", repo="可借的现金变多"),
          f"货币基金现在有 {amt(mmf)}。三季度末它们借给回购市场 {amt(last_z(Z, 'mmf_repo'))}，持有国债 {amt(last_z(Z, 'mmf_ust'))}。要是基金把钱存进联储逆回购，准备金和存款会一起减少。2021 到 2022 年逆回购涨到两万多亿，走的就是这条路。", press=-1),
        A("stress", "月末缺钱", "月末缺钱，先涨价，再找联储", "借钱的人没少，愿意转手的交易商少了。价格涨到一定程度，银行才肯把准备金借出来；再不够，就到联储的窗口。",
          [("lend", 1, "warm", "交易商在月末收缩账面，货币基金的钱转不到借款人手里，报价上升。", "转手变贵"), ("gap", 1, "warm", "SOFR 越过准备金利率，银行才愿意借出一部分准备金。"),
           ("srf", 1, "cool", f"还不够，交易商和银行按 {Z['srf_rate'][-1][1]:.2f}% 押国债向联储借，水位临时升高，第二天归还。")],
          ["+500 亿，隔天退回", "+500 亿，隔天退回", "看谁来借", "冲高后被压住"], dict(fed="临时借出 500 亿", repo="交易商收缩账面", bank="准备金 +500 亿"),
          f"2026 年 11 月 27 日到 12 月 1 日，常备回购依次借出 {srf['2026-11-27'] * 10:.0f} 亿、{srf['2026-11-30'] * 10:.0f} 亿和 {srf['2026-12-01'] * 10:.0f} 亿，SOFR 高出准备金利率 8 到 13 个基点。", dict(res=50), press=2, amount=50),
        A("delever", "被迫去杠杆", "水箱一滴没少，市场照样缺钱", "这种缺钱发生在水管末端。借来的钱要押国债，国债跌价或者波动变大，同样的抵押品就借不到原来那么多。",
          [("lever", 1, "warm", "波动变大，保证金提高，杠杆投资者能借到的钱变少。", "借不到那么多"), ("trade", 1, "warm", "它们卖出国债和信用债还钱。", "卖债换钱"), ("coll", 1, "warm", "价格再跌，抵押品更不值钱，下一轮借钱更难。", "押品缩水")],
          ["0", "0", "0", "上升"], dict(lev="卖债还钱", mkt="价格下跌", repo="押品打折更狠"),
          "2020 年 3 月就是这样。联储研究人员估计，大型对冲基金当月净卖出 1,730 亿美元国债，和外国投资者、共同基金一起抛售。水箱加水只能间接帮忙，联储最后从 3 月到 6 月买了约 1.6 万亿美元国债，直接接住卖盘。", press=2),
    ]
    for a in actions:                                                       # both sides of the balance sheet have to move together
        if a["id"] not in ("all", "buy", "stress"):
            assert sum(a["delta"].values()) == 0, a["id"]

    node = lambda name, sub, body: dict(name=name, sub=sub, body=body)
    ust = (at(X["ust"], now) + at(X["mbs"], now)) / 1000
    nodes = dict(
        fed=node("美联储", f"总资产 {amt(tot(now))}", f"唯一能给水箱加水和放水的人。资产里国债和房贷证券合计 {amt(ust)}，其中短债 {amt(last('bills') / 1000)}。现在每月净买 100 亿美元短债。"),
        res=node("准备金", amt(S["res"]), f"银行存在联储的钱，也是银行之间付款的最终手段。联储给它付 {Z['iorb'][-1][1]:.2f}% 的利息。它占银行总资产 {ratio:.2f}%，2020 年 3 月以来最低是 11.07%。"),
        tga=node("财政部账户", amt(S["tga"]), "财政部在联储的活期账户。收税和发债时变厚，付工资、养老金和利息时变薄。4 月报税季和债务上限前后波动最大。"),
        rrp=node("逆回购", amt(S["rrp"]), f"货币基金等机构把用不完的现金存在联储过夜，利率 {Z['rrp_rate'][-1][1]:.2f}%。2022 年 12 月 30 日最高有 2.55 万亿，现在几乎为零。它是准备金外面的一层垫子。"),
        cash=node("流通中的现金", amt(S["cash"]), f"钞票。跟着经济规模和海外需求增长，过去一年多了 {amt(cash_yr)}（{cash_yr / state(ago)['cash'] * 100:.1f}%）。它长期往上走，所以联储什么都不做，准备金也会一点点被挤薄。"),
        oth=node("其他负债", amt(S["oth"]), f"主要是外国央行存在联储的逆回购（{amt(at(Z['foreign_rrp'], now) / 1000)}）、政府支持机构和清算机构的存款，减去联储账面上的累计亏损。平时变化不大。"),
        mmf=node("货币基金", f"规模 {amt(mmf)}", f"把居民和企业的零钱集中起来，隔夜借出去。它们只当出借人，手里的钱在三处来回搬：短债、回购市场、联储逆回购。三季度末持有国债 {amt(last_z(Z, 'mmf_ust'))}，借给回购市场 {amt(last_z(Z, 'mmf_repo'))}。"),
        bank=node("银行", f"资产 {amt(ba)}", f"一头在联储有准备金，一头给客户记存款。放贷会造出存款，付款要用掉准备金。回购利率高过准备金利率时，大银行会拿准备金去回购市场放一晚，这是市场自己的缓冲。"),
        tsy=node("财政部", f"离上限 {amt(room)}", f"公众持有的国债有 {amt(pub)}。它发多少债、账户里留多少钱，决定水在银行和它自己之间怎么分。离债务上限还有 {amt(room)}，碰到以后就只能花存款。"),
        hh=node("居民和企业", f"存款 {amt(dep)}", "在联储没有账户。对他们来说，钱就是银行存款和货币基金份额。交税、买国债会让存款减少，领取财政支出、拿到贷款会让存款增加。"),
        repo=node("回购市场", f"每天 {amt(vol)}", f"押国债借一晚现金的地方，交易商在中间转手。SOFR 就是这里的平均利率，{day(spd)}为 4.22%，比准备金利率高 {sp} 个基点。水箱的松紧先在这里显出来。"),
        lev=node("杠杆投资者", "国债多头 2.4 万亿", "主要是对冲基金，买国债的钱大多从回购市场借来。大型对冲基金的国债总敞口从 2023 年到 2025 年 9 月翻了一倍，到 4.0 万亿美元，其中多头 2.4 万亿。仓位留不留得住，取决于第二天能不能续借。"),
        mkt=node("国债、信用债、股票", f"10 年期 {last('dgs10'):.2f}%", f"水管的末端。{day(X['hy'][-1][0])}高收益债利差 {last('hy'):.2f}%，VIX {last('vix'):.1f}。价格稳，押品值钱，前面的人就能借更多；价格一跌，压力沿原路传回回购市场。"))

    pipes = dict(fed=["买债进，缩表出", "联储和水箱"], bank=["准备金", "准备金和银行"], tga=["收支", "财政部账户和财政部"], rrp=["存取", "逆回购和货币基金"], tax=["交税、领钱", "居民企业和财政部"], dep=["存款、贷款", "居民企业和银行"],
                 fund=["买份额", "居民企业到货币基金"], bills=["买短债", "货币基金到财政部"], lend=["隔夜借出", "货币基金到回购市场"], gap=["价高才借", "银行到回购市场"], srf=[f"常备回购，{Z['srf_rate'][-1][1]:.2f}% 借给交易商和银行", "联储到回购市场"],
                 lever=["押国债，借现金", "回购市场到杠杆投资者"], trade=["买国债、信用债", "杠杆投资者到市场"], coll=["押品价格", "市场回到回购市场"], supply=["发国债", "财政部到市场"])

    hist = [("2019-09-18", "准备金薄，没有垫子", "前一天 SOFR 冲到 5.25%"), (peak, "水位最高", "疫情后买债的结果"), ("2022-12-28", "垫子厚，准备金先降", "多余的现金停在逆回购"),
            ("2025-10-29", "垫子用完", "当天宣布停止缩表"), (now, "现在", "加了一点水，垫子没有回来")]
    over = [r for r in C if r[1] > roof]
    return dict(
        cutoff=now, cap=9000, now=S, tone=dict(res="c1", rrp="c2", tga="c3"),
        head=dict(title="总水量由联储定，水归谁由别人定", body="把美国金融体系想成一个水箱接着一套水管。水箱里是联储发行的钱，银行、财政部和货币基金各占一格，一格多了，别的格就要少。钱从水箱出来，经过回购市场，变成国债、信用债和股票的买盘。选一个动作，看钱从哪里来，到哪里去。"),
        actions=actions, nodes=nodes, pipes=pipes, effect=["联储总资产", "准备金", "银行存款", "回购压力"], spread=sp,
        kinds=dict(title="四层钱，越往上越多，兑现却要靠最下面一层", body="平时这四层可以随手互换，没有人分辨。紧张的时候，人人都想换成下面那一层，上面几层就显得太多。流动性讲的就是这种互换能不能随时办成。",
                   note=f"单位万亿美元，条的宽度按比例画。存款为 {day(X['deposits'][-1][0])}，国债为 {day(Z['public_debt'][-1][0])}公众持有额，央行的钱为 {day(now)}。各层有重叠，不能相加。",
                   items=[dict(name="国债，当抵押品用", v=round(pub / 1000, 2), t="国债自己不能付款，押出去一晚却能换到现金，所以整个回购市场靠它运转。发得越多，需要借来持有它的现金也越多。"),
                          dict(name="银行存款", v=round(dep / 1000, 2), t="银行放贷或买债时记出来，贷款收回时消失。银行承诺随时可以取现、可以转到别家，兑现要用准备金。"),
                          dict(name="货币基金份额", v=round(mmf / 1000, 2), t="用起来像存款，但没有存款保险。钱投在短债和回购上，遇到集中赎回，要等这些资产到期或者卖掉。"),
                          dict(name="央行的钱", v=round((S["res"] + S["cash"]) / 1000, 2), t=f"准备金 {amt(S['res'])}，加上现金 {amt(S['cash'])}。只有联储能造。准备金只在联储的账上转，企业和居民碰不到它，可是他们的每一笔转账，最后都靠它结清。")]),
        level=dict(title=f"缩表抽走 {amt(qt['total_assets'])}，垫子承担了八成", cap="水箱在五个时点的样子", sub="万亿美元；美联储 H.4.1，每周三",
                   body=[f"2022 年 6 月到 2025 年 12 月初，联储总资产从 {amt(tot(q0))}降到 {amt(tot(q1))}，减少 {amt(qt['total_assets'])}。同一时期逆回购减少 {amt(qt['on_rrp'])}，占 {share:.0f}%，准备金只减少 {amt(qt['reserves'])}。",
                         "过程并不整齐。头半年准备金先降，逆回购还在涨。2023 年 6 月债务上限解决，短债大量发行，货币基金才把停在联储的现金取出来买债。这些钱本来就闲着，取走它，银行的日常付款不受影响。垫子退完以后，再抽一块钱，准备金就少一块钱。2025 年秋天财政部重建账户，正好撞上垫子见底，回购利率开始频繁跳动。",
                         f"{day(now)}的 {amt(tot(now))}里，逆回购只有 {amt(S['rrp'])}。往后财政部每存一块钱，几乎都直接从银行那一格拿，除非联储同时加水。"],
                   items=[dict(date=d, v=state(d), a=a, b=b) for d, a, b in hist]),
        rate=dict(title="隔夜利率本该在一条走廊里走，冲出去就是在报警", cap=f"过去一年半有 {len(over)} 天越过天花板", sub=f"SOFR 减准备金利率，个基点；纽约联储，2025 年 7 月 1 日到 {day(spd, True)}",
                  floor=floor, roof=roof, data=[[d, v] for d, v in C], labels=[f"天花板 {Z['srf_rate'][-1][1]:.2f}%", f"准备金利率 {Z['iorb'][-1][1]:.2f}%", f"地板 {Z['rrp_rate'][-1][1]:.2f}%"],
                  items=[["地板，逆回购利率", f"货币基金随时可以按 {Z['rrp_rate'][-1][1]:.2f}% 把钱交给联储，没有理由更便宜地借给别人。"],
                         ["中线，准备金利率", f"银行把钱放在联储不动就有 {Z['iorb'][-1][1]:.2f}%。市场给得更高，银行才会借出来。SOFR 长期高过中线，说明出借人已经不够，要靠涨价把银行请出来。"],
                         ["天花板，常备回购利率", f"一级交易商和登记过的银行可以按 {Z['srf_rate'][-1][1]:.2f}% 押国债向联储借，照理不会有人出更高的价。"]],
                  why=f"天花板还是会被冲破，因为对冲基金不能直接找联储，要靠交易商转手。交易商在月末、季末会收缩账面，转手的差价随之变大。所以这张图要看两件事：越线多高，连着几天。截至 {day(spd)}的一年里，SOFR 有 {sum(v > 5 for v in year)} 天高出中线 5 个基点以上，{sum(v > roof for v in year)} 天高过天花板。"),
        loop=dict(title="水管末端是杠杆，它能放大，也能掐断", body="回购市场借钱要押国债。国债价格稳，保证金就低，同样的本金能借更多，买盘又让价格更稳。方向反过来，每一步都会加重下一步。学术上叫保证金螺旋，由 Brunnermeier 和 Pedersen 在 2009 年提出。水箱的水多，只能让这个圈不容易反转，反转以后要有人接住卖盘才会停。",
                  rings=[dict(name="顺风", tone="cool", items=["隔夜钱便宜", "借钱买国债", "价格稳，波动低", "保证金要求低", "能借得更多"]), dict(name="逆风", tone="warm", items=["隔夜钱变贵", "平仓卖国债", "价格跌，波动高", "保证金提高", "能借得更少"])],
                  table_title="四次缺钱，缺在不同的地方", cols=["时间", "哪里先出问题", "水箱里发生了什么", "谁接住"],
                  rows=[["2019 年 9 月", "准备金", "企业交税加上国债交割，两个交易日抽走约 1,200 亿准备金。9 月 17 日 SOFR 冲到 5.25%。", "联储临时放回购，后来买短债加水"],
                        ["2020 年 3 月", "杠杆和抵押品", "水箱本身不算缺水。基金和外国投资者同时卖国债换现金，交易商接不过来。", "联储 3 到 6 月买约 1.6 万亿国债"],
                        ["2025 年 10 月", "财政部账户", f"账户四个月{move(rebuild['tga'])}，垫子只剩 {amt(P['2025-10-29']['on_rrp'])}，准备金{move(rebuild['reserves'])}。", "联储停止缩表，12 月起买短债"],
                        ["2026 年 11 月底", "发债和月末叠加", f"11 月短债净发行 {dict(map(tuple, X['bills_net']))['2026-11'] * 10:,.0f} 亿，月末交易商又收缩账面。", f"常备回购最多借出 {srf['2026-11-30'] * 10:.0f} 亿，12 月重启买短债"]]),
        read=dict(title="看新闻时，按这个顺序问五个问题", body="从水箱问到水管，再问到末端。前面的问题没有变化，后面的波动多半很快过去；前三个同时变差，就值得重视。",
                  cols=["问题", "看哪个数", "现在", "怎么理解"],
                  rows=[["总水位在升还是在降", "联储总资产，每周四公布", f"{amt(tot(now))}，一年增加 {amt(yr['total_assets'])}", "在慢慢加水，速度赶不上银行资产的增长"],
                        ["水被谁拿走了", "财政部账户和逆回购", f"{amt(S['tga'])}和 {rrp_day['value'] * 10:.1f} 亿", "垫子没有了，财政部存多少，银行就少多少"],
                        ["银行够不够用", "准备金占银行资产", f"{ratio:.2f}%", "离 2020 年 3 月以来的低点 11.07% 很近"],
                        ["价格有没有越线", "SOFR 减准备金利率", f"+{sp} 个基点", "超过 5 个基点，出借人已经不宽裕"],
                        ["杠杆有没有被迫收缩", "VIX 和高收益债利差", f"{last('vix'):.1f} 和 {last('hy'):.2f}%", "指数平静，CCC 级已经掉队"]]),
        wrong=dict(title="六个常见的误会", items=[
            ["“银行有很多准备金不肯借给企业。”", "准备金离不开联储的账，借不到企业手里。银行放贷时造出的是存款，准备金总量不变。限制放贷的主要是资本、利润和有没有好客户。"],
            ["“缩表多少，准备金就少多少。”", f"要看谁付这笔钱。2022 到 2025 年缩表 {amt(qt['total_assets'])}，准备金只少了 {amt(qt['reserves'])}。垫子没了以后，这句话才接近正确。"],
            ["“联储总资产涨了，就是在放水。”", f"还要看水去了哪一格。过去一年总资产增加 {amt(yr['total_assets'])}，准备金只增加 {amt(yr['reserves'])}，其余大多进了财政部账户和现金。"],
            ["“一边加息一边买债，自相矛盾。”", "加息管钱的价格，买短债管钱的数量。每月 100 亿美元只够补上现金增长等漏水的地方，抵消不了加息。"],
            ["“准备金多，市场就不会缺钱。”", "总量够，也可能分布不均，或者交易商不愿意转手。2020 年 3 月的问题出在抵押品和杠杆，水箱里并不缺水。"],
            ["“财政部抽水，股票就会跌。”", "2023 年和 2025 年两次抽水期，标普 500 都在涨。水位的变化先影响回购利率，只有利率失控、杠杆被迫收缩时，才会传到股票。"]]),
        sources=dict(title="资料来源", body="机制参照下列原文，数字由本页用公开数据计算。对冲基金敞口来自联储研究人员的估计。最后两篇只读到摘要。", items=[
            ["纽约联储，Roberto Perli 讲话：储备管理购债与充裕准备金（2026 年 3 月 26 日）", "https://www.newyorkfed.org/newsevents/speeches/2026/per260326"],
            ["联储研究札记：财政部账户波动对联储资产负债表的影响（2025 年 8 月 6 日）", "https://www.federalreserve.gov/econres/notes/feds-notes/fluctuations-in-the-treasury-general-account-and-their-effect-on-the-feds-balance-sheet-20250806.html"],
            ["联储研究札记：回购市场与联储资产负债表（2026 年 8 月 26 日）", "https://www.federalreserve.gov/econres/notes/feds-notes/repo-markets-and-the-feds-balance-sheet-implications-for-monetary-policy-implementation-20260826.html"],
            ["联储研究札记：季末的回购市场发生了什么（2025 年 6 月 6 日）", "https://www.federalreserve.gov/econres/notes/Feds-notes/what-happens-on-quarter-ends-in-the-repo-market-20250606.html"],
            ["联储研究札记：2019 年 9 月货币市场发生了什么（2020 年 2 月 27 日）", "https://www.federalreserve.gov/econres/notes/feds-notes/what-happened-in-money-markets-in-september-2019-20200227.html"],
            ["联储研究札记：对冲基金的国债活动与持仓（2021 年 10 月 6 日）", "https://www.federalreserve.gov/econres/notes/feds-notes/sizing-hedge-funds-treasury-market-activities-and-holdings-20211006.html"],
            ["联储研究札记：拆解对冲基金的国债敞口（2026 年 6 月 22 日）", "https://www.federalreserve.gov/econres/notes/feds-notes/decomposing-hedge-funds-u-s-treasury-exposures-20260622.html"],
            ["纽约联储，Lorie Logan 讲话：国债市场流动性与疫情冲击的早期教训（2020 年 10 月 23 日）", "https://www.newyorkfed.org/newsevents/speeches/2020/log201023"],
            ["纽约联储，常备回购操作问答", "https://www.newyorkfed.org/markets/repo-agreement-ops-faq"], ["纽约联储，逆回购操作问答", "https://www.newyorkfed.org/markets/rrp_faq"],
            ["美联储，12 月 9 日执行细则", "https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a1.htm"],
            ["Brunnermeier 和 Pedersen：市场流动性与融资流动性（2009 年）", "https://www.princeton.edu/~markus/research/papers/liquidity.pdf"],
            ["英国央行：现代经济中的货币创造（2014 年）", "https://www.bankofengland.co.uk/quarterly-bulletin/2014/q1/money-creation-in-the-modern-economy"]]))


def last_z(Z, k):
    return Z[k][-1][1] / 1000
