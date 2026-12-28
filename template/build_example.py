"""Build the template's worked example: site/topic.json and site/report.md.

    python3 build_example.py            # reuse cached FRED downloads
    rm -r .cache && python3 build_example.py   # fetch again

Another topic does not need this file. It needs a topic.json and a report.md in the same shape (see site/prompt.md).
"""
import json
import re
from datetime import date
from pathlib import Path

from example_data import ALSO, HOW, IND, START, add, load, mean3, months, score

HERE = Path(__file__).parent
SITE = HERE / "site"
NOW = "2026-12"
CUTOFF = "2026-12-28"
LAYERS = [("L0", "金融条件"), ("L1", "住房"), ("L2", "投资与生产"), ("L3", "消费"), ("L4", "就业"), ("L5", "通胀")]
SERIES_URL = "https://fred.stlouisfed.org/series/"

raw, mon, ser = load(NOW)
ms = months(START, NOW)
past = ms[:-1]
latest = lambda s: s[max(s)]
r = lambda v, d: None if v is None else round(v, d)

# ---------- scores, month by month, no look-ahead
now_pts = {k: score(ser[k], x[5], max(m for m in ser[k] if m <= NOW)) for k, x in IND.items()}
hist = {}
for lid, _ in LAYERS:
    ids = [k for k, x in IND.items() if x[0] == lid]
    row = []
    for m in past:
        got = [p[1] for k in ids if (p := score(ser[k], IND[k][5], m))]
        row.append(r(sum(got) / len(got), 2) if got else None)
    hist[lid] = row + [r(sum(now_pts[k][1] for k in ids) / len(ids), 2)]
now = {k: v[-1] for k, v in hist.items()}


def ind_row(k, lid, name, unit, dp, signed, s, scale=1):
    return dict(id=k, row=lid, name=name, unit=unit, dp=dp, signed=signed,
                v=[r(s[m] * scale, dp) if m in s else None for m in past] + [r(latest(s) * scale, dp)])


ind = [ind_row(k, x[0], x[1], x[2], x[3], x[4], ser[k]) for k, x in IND.items()]
ind += [ind_row(k, x[0], x[1], x[2], x[3], False, mon[x[4]], x[5]) for k, x in ALSO.items()]
order = ["curve", "nfci", "sloos", "permits", "permit", "newhome", "mortgage", "mort", "capex", "ip", "tcu", "pce", "retail", "sent",
         "pay", "ur", "urchg", "claims", "cpce", "cpi", "wage"]
ind.sort(key=lambda x: order.index(x["id"]))
at = {x["id"]: dict(zip(ms, x["v"])) for x in ind}

# ---------- facts used in the text
rec = mon["USREC"]
span = sorted(rec)
starts = [m for m in span if rec[m] and not rec.get(add(m, -1), 0)]
ends = [m for m in span if rec[m] and not rec.get(add(m, 1), 0)]
ym0 = lambda m: f"{m[:4]} 年"
gap = lambda a, b: (int(b[:4]) - int(a[:4])) * 12 + int(b[5:]) - int(a[5:])
permits3, ur = mean3(mon["PERMIT"]), mon["UNRATE"]
lead, frm = [], ends[0]
for s, e in zip(starts[1:], ends[1:]):  # permits start in 1960, so the 1960 recession has no run-up to look at
    win = [m for m in span if frm <= m <= s]
    top, low = max((m for m in win if m in permits3), key=permits3.get), min((m for m in win if m in ur), key=ur.get)
    lead.append(dict(start=s, top=top, top_v=permits3[top] / 10, top_lead=gap(top, s), low=low, low_v=ur[low], low_lead=gap(low, s)))
    frm = e
cold = [m for m in span if add(m, 24) <= max(span) and not rec[m] and ser["permit"].get(m, 9) <= -8]
spells = []
for m in cold:
    if spells and gap(spells[-1][1], m) <= 6:
        spells[-1][1] = m
    else:
        spells.append([m, m])
hit = [a for a, _ in spells if any(rec.get(add(a, i)) for i in range(1, 25))]
F_first = ym0(starts[1])
assert len(lead) == 8 and permits3["2022-03"] == max(v for m, v in permits3.items() if m > "2020-05")

# BLS put new population controls into the household survey in January 2026, so labour-force levels before and
# after are not comparable. Everything below starts from January 2026.
BREAK, END = "2026-01", max(mon["CLF16OV"])
L1 = mon["CLF16OV"][END]
u1, u0 = latest(ur), ur[add(max(ur), -12)]
per_month = lambda s: (mon[s][END] - mon[s][BREAK]) / gap(BREAK, END) / 10      # 万人/月
lf_m, emp_m = per_month("CLF16OV"), per_month("CE16OV")
u_after = lambda lf, emp: u1 + 12 * ((1 - u1 / 100) * lf - emp) / (L1 / 10) * 100
hold = (1 - u1 / 100) * lf_m
u3 = mean3(ur)
floor = min(u3[m] for m in months(add(max(ur), -12), max(ur)) if m in u3)
trig = floor + 0.5
capex3 = mean3(mon["NEWORDER"])
tcu_avg = sum(v for m, v in mon["TCU"].items() if m >= "1990-01") / len([m for m in mon["TCU"] if m >= "1990-01"])
assert max(capex3, key=capex3.get) == "2026-11"
ym = lambda m: f"{m[:4]} 年 {int(m[5:7])} 月"
sg = lambda v, d=1: f"{'+' if v > 0 else '−' if v < 0 else ''}{abs(v):.{d}f}"
pct_of = {k: v[0] for k, v in now_pts.items()}
F = dict(
    permits=at["permits"][NOW], permits_top=permits3["2022-03"] / 10, permits_drop=(permits3["2026-11"] / permits3["2022-03"] - 1) * 100,
    permit=-at["permit"][NOW], newhome=-at["newhome"][NOW], mortgage=at["mortgage"][NOW], mort=at["mort"][NOW],
    mort_pct=100 - pct_of["mort"], capex=at["capex"][NOW], capex_lv=capex3["2026-11"] / 100, ip=at["ip"][NOW], tcu=at["tcu"][NOW], tcu_avg=tcu_avg,
    pce=at["pce"][NOW], retail=at["retail"][NOW], sent=at["sent"][NOW], sent_pct=pct_of["sent"], pay=at["pay"][NOW], pay_nov=(mon["PAYEMS"][END] - mon["PAYEMS"][add(END, -1)]) / 10, part=mon["CIVPART"][END], part0=mon["CIVPART"][BREAK], ur=u1, ur0=u0,
    claims=-at["claims"][NOW], cpce=at["cpce"][NOW], cpi=at["cpi"][NOW], wage=at["wage"][NOW], curve=at["curve"][NOW], nfci=sg(at["nfci"][NOW], 2),
    sloos=at["sloos"][NOW], lf=lf_m, emp=emp_m, hold=hold, ur_jan=ur[BREAK], up10=u_after(10, emp_m) - u1, trig=trig, floor=floor, lf_total=L1 / 10, ff=latest(mon["FEDFUNDS"]), sahm=sg(latest(mon["SAHMREALTIME"]), 2),
    cons=(mon["USCONS"]["2026-11"] / mon["USCONS"]["2025-11"] - 1) * 100, nsp=len(spells), nhit=len(hit), nmiss=len(spells) - len(hit), since_top=gap("2022-03", "2026-11"), nlead=len(lead), longer=sum(x["top_lead"] < gap("2022-03", "2026-11") for x in lead), median=sorted(x["top_lead"] for x in lead)[3:5], stay=(1 - u1 / 100),
    lead_min=min(x["top_lead"] for x in lead), lead_max=max(x["top_lead"] for x in lead), res=raw["A011RE1Q156NBEA"][-1][1], con=raw["DPCERE1Q156NBEA"][-1][1],
    du=u_after(lf_m, emp_m) - u1)
T = lambda s: re.sub(r"\{(\w+)(?::(\.?\d*f?))?\}", lambda m: m[0] if m[1] not in F else format(F[m[1]], m[2]) if m[2] else str(F[m[1]]), s)

# ---------- page text
layer = {
    "L0": dict(ask="借钱容易吗？", title="曲线仍平，但银行没有明显收紧", down="借钱的价格先传到最依赖贷款的部门：买房。",
               body="10 年期比 3 个月期国债高 {curve:.2f} 个百分点，在 1990 年以来的历史里偏低。芝加哥联储的金融条件指数是 {nfci}，比长期平均宽松；银行收紧企业贷款的净占比只有 {sloos:.1f}%。信贷价格偏贵，但没有断供。",
               reads=[["价", "10 年减 3 个月", "{curve:.2f}%"], ["量", "收紧贷款的银行净占比", "{sloos:.1f}%"], ["松紧", "NFCI", "{nfci}"]],
               trap="曲线倒挂往往早于衰退，但衰退常在曲线重新变陡之后才来，不能把“不再倒挂”当成解除警报。", charts=["curve", "nfci", "sloos"]),
    "L1": dict(ask="最先转向的部门动了吗？", title="房贷利率回到 7% 以上，许可和销售一起下滑", down="住房少建，先影响建材和施工，再影响家电、家具这些大件消费。",
               body="30 年期房贷利率 {mortgage:.2f}%，比一年前高 {mort:.2f} 个百分点，这个升幅超过 1990 年以来约九成的月份。三个月平均的营建许可同比少 {permit:.1f}%，新屋销售少 {newhome:.1f}%。许可从 2022 年 3 月的高点已经累计回落 {permits_drop_abs:.0f}%。",
               reads=[["量", "营建许可，年化", "{permits:.1f} 万套"], ["价", "30 年期房贷利率", "{mortgage:.2f}%"], ["方向", "新屋销售同比", "−{newhome:.1f}%"]],
               trap="住房只占美国 GDP 的 {res:.1f}%，转冷本身拖不垮经济。它的用处是早，不是大。", charts=["permits", "mortgage", "newhome"]),
    "L2": dict(ask="企业在扩张还是收缩？", title="设备订单创新高，工厂却没有更忙", down="订单变成产量和招聘，工资再变成消费。",
               body="剔除飞机的核心资本品订单三个月平均为每月 {capex_lv:.0f} 亿美元，是有数据以来最高，同比多 {capex:.1f}%。但工业产出只增长 {ip:.1f}%，产能利用率 {tcu:.1f}%，低于 1990 年以来 {tcu_avg:.1f}% 的平均。",
               reads=[["量", "核心资本品订单同比", "+{capex:.1f}%"], ["量", "工业产出同比", "+{ip:.1f}%"], ["余量", "产能利用率", "{tcu:.1f}%"]],
               trap="订单是名义金额，涨价也会推高它。产出和产能利用率没跟上时，不能只凭订单说经济过热。", charts=["capex", "ip", "tcu"]),
    "L3": dict(ask="占 GDP 三分之二的那部分稳吗？", title="嘴上悲观，手上照花", down="消费稳，企业就不急着裁人。",
               body="密歇根消费者信心 {sent:.1f}，1990 年以来只有约 {sent_pct:.0f}% 的月份更低。实际消费却仍同比增长 {pce:.1f}%，实际零售增长 {retail:.1f}%。信心和支出已经分开走了几年。",
               reads=[["量", "实际消费同比", "+{pce:.1f}%"], ["量", "实际零售同比", "+{retail:.1f}%"], ["情绪", "消费者信心", "{sent:.1f}"]],
               trap="信心低迷近年并没有带来支出收缩。要等实际消费增速掉到 1.5% 以下，才算真的转弱。", charts=["pce", "sent", "retail"]),
    "L4": dict(ask="裁员开始了吗？", title="招得少，裁得也少，失业率反而在降", down="就业紧不紧，决定工资，工资再决定服务价格。",
               body="近三个月平均每月新增非农 {pay:.1f} 万人，低于 1990 年以来近八成的月份。失业率却从一年前的 {ur0:.1f}% 降到 {ur:.1f}%，因为找工作的人几乎没有增加：今年 1 月以来，劳动力平均每月只多 {lf:.1f} 万人。初请失业金人数比一年前少 {claims:.0f}%，没有裁员潮。",
               reads=[["量", "月均新增非农", "{pay:.1f} 万人"], ["松紧", "失业率", "{ur:.1f}%"], ["先兆", "初请失业金同比", "−{claims:.0f}%"]],
               trap="失业率下降也可能是因为找工作的人没有增加。只看失业率，会把劳动力停滞误读成就业强劲。", charts=["pay", "ur", "claims"]),
    "L5": dict(ask="最后才动的那一层在哪？", title="通胀离 2% 还远，工资没有跟着加速", down="通胀决定联储能不能降息，又回到最上面的金融条件。",
               body="核心 PCE 同比 {cpce:.1f}%，CPI 同比 {cpi:.1f}%，都高于 1990 年以来八成以上的月份。生产岗位时薪同比 {wage:.1f}%，处在历史中间位置。",
               reads=[["价", "核心 PCE 同比", "{cpce:.1f}%"], ["价", "CPI 同比", "{cpi:.1f}%"], ["成本", "时薪同比", "{wage:.1f}%"]],
               trap="通胀是最滞后的一层。等它回落才承认经济转弱，通常已经晚了。", charts=["infl", "wage"]),
}
F["permits_drop_abs"] = -F["permits_drop"]
F["tcu_gap"] = tcu_avg - F["tcu"]
assert F["pay_nov"] < 0 < F["lf"]          # the text says so
F["pay_nov_abs"] = -F["pay_nov"]


def deep(x):
    return T(x) if isinstance(x, str) else [deep(i) for i in x] if isinstance(x, list) else {k: deep(v) for k, v in x.items()} if isinstance(x, dict) else x


def ln(title, sub, *series, **kw):
    return dict(type="line", title=title, sub=sub, bands=True, series=[dict(name=n, ind=i) for n, i in series], **kw)


FR = "FRED，截至 2026 年 "
charts = deep({
    "curve": ln("长短利差已经回正，仍然偏窄", "%，10 年减 3 个月，月均，" + FR + "12 月", ("10 年减 3 个月", "curve"), ref=[[0, "0 倒挂线"]]),
    "nfci": ln("金融条件比长期平均宽松", "指数，0 为长期平均，越高越紧，" + FR + "12 月", ("NFCI", "nfci"), ref=[[0, "长期平均"]]),
    "sloos": ln("银行没有明显收紧贷款", "%，收紧减放松的银行占比，季度，" + FR + "10 月", ("净占比", "sloos"), ref=[[0, "持平"]]),
    "permits": ln("营建许可从 2022 年高点退下来", "万套，年化，" + FR + "11 月", ("营建许可", "permits"), area=True),
    "mortgage": ln("房贷利率重回 7% 以上", "%，30 年固定，月均，" + FR + "12 月", ("30 年期房贷", "mortgage"), ref=[[7, "7%"]]),
    "newhome": ln("新屋销售转为负增长", "%，3 个月均值的同比，" + FR + "11 月", ("新屋销售同比", "newhome"), ref=[[0, ""]]),
    "capex": ln("设备订单加速", "%，核心资本品，3 个月均值的同比，" + FR + "11 月", ("核心资本品订单同比", "capex"), area=True),
    "ip": ln("工业产出只是缓慢增长", "%，同比，" + FR + "11 月", ("工业产出同比", "ip"), ref=[[0, ""]]),
    "tcu": ln("产能利用率低于长期平均", "%，" + FR + "11 月", ("产能利用率", "tcu"), ref=[[round(tcu_avg, 1), "1990 年以来平均"]]),
    "pce": ln("实际消费仍在稳步增长", "%，同比，纵轴截在 −6 到 10，" + FR + "11 月", ("实际消费同比", "pce"), y=[-6, 10], ref=[[1.5, "1.5% 转弱线"]]),
    "sent": ln("信心停在低位", "指数，" + FR + "11 月", ("消费者信心", "sent")),
    "retail": ln("实际零售温和增长", "%，3 个月均值的同比，纵轴截在 ±20，" + FR + "11 月", ("实际零售同比", "retail"), y=[-20, 20], ref=[[0, ""]]),
    "pay": ln("新增就业降到很低", "万人，3 个月平均，纵轴截在 ±100，" + FR + "11 月", ("月均新增非农", "pay"), y=[-100, 100], ref=[[0, ""]]),
    "ur": ln("失业率一年来在降", "%，" + FR + "11 月", ("失业率", "ur")),
    "claims": ln("初请失业金比一年前少", "%，同比，纵轴截在 +100，" + FR + "12 月", ("初请同比", "claims"), y=[-80, 100], ref=[[0, ""]]),
    "infl": ln("两个口径的通胀都在 3% 以上", "%，同比，" + FR + "11 月", ("CPI", "cpi"), ("核心 PCE", "cpce"), ref=[[2, "2% 目标"]]),
    "wage": ln("时薪增速回到中间位置", "%，生产和非管理岗位，同比，" + FR + "11 月", ("时薪同比", "wage")),
    "lead": dict(type="bars", title="住房见顶到衰退开始，短的 {lead_min} 个月，长的 {lead_max} 个月", sub="月，营建许可 3 个月均值见顶到 NBER 衰退首月，本页计算",
                 unit="个月", dp=0, items=[dict(name=ym(x["start"]) + "衰退", v=x["top_lead"]) for x in lead]),
    "flow": dict(type="flow", title="周期按这个顺序往下传", sub="逻辑示意，不含数据",
                 items=[["利率", "借钱变贵或变便宜"], ["住房", "最依赖贷款，先动"], ["投资", "订单先于产量"], ["消费", "工资和信心决定"], ["就业", "企业最后才裁人"], ["通胀", "工资传到价格"]]),
})


def reading(k):
    lid, name, unit, dp, signed, _, sid, how, pub = IND[k]
    s = ser[k]
    m = max(x for x in raw[sid] if x[0][:7] <= NOW)[0]
    base = add(max(s), -12)
    return dict(name=name, layer=lid, value=r(latest(s), dp), dp=dp, unit=unit, signed=signed, prev=r(s[base], dp) if base in s else None, prev_label="一年前",
                as_of=m, freq="m" if sid not in ("ICSA", "NFCI", "MORTGAGE30US", "T10Y3M", "DRTSCILM") else "q" if sid == "DRTSCILM" else "w",
                source=f"{pub}，FRED {sid}", url=SERIES_URL + sid, note=HOW[how], scored=True)


readings = [reading(k) for k in order if k in IND]
for k, (lid, name, unit, dp, sid, sc, pub) in ALSO.items():
    d, v = raw[sid][-1]
    m = d[:7]
    readings.append(dict(name=name, layer=lid, value=r(v * sc, dp), dp=dp, unit=unit, prev=r(mon[sid][add(m, -12)] * sc, dp) if add(m, -12) in mon[sid] else None,
                         prev_label="一年前", as_of=d, freq="w" if sid == "MORTGAGE30US" else "m", source=f"{pub}，FRED {sid}", url=SERIES_URL + sid, note="水平", scored=False))


def cell(lid, m, main, sub):
    i = ms.index(m)
    val = lambda k: next(x for x in ind if x["id"] == k)

    def show(k):
        x = val(k)
        v = x["v"][i]
        return "未公布" if v is None else (sg(v, x["dp"]) if x["signed"] else f"{v:.{x['dp']}f}") + (x["unit"] if x["unit"] == "%" else " " + x["unit"] if x["unit"] else "")
    return dict(main=show(main), sub=f"{sub[1]} {show(sub[0])}", score=hist[lid][i])


COLS = [("2007-12", "2007 年 12 月", "衰退前一个月"), ("2019-12", "2019 年 12 月", "疫情之前"), ("2022-06", "2022 年 6 月", "CPI 同比最高"), ("2025-12", "2025 年 12 月", "一年前"), (NOW, "现在", "最新读数")]
PAIR = {"L0": ("curve", ("nfci", "NFCI")), "L1": ("permit", ("mortgage", "房贷利率")), "L2": ("capex", ("tcu", "产能利用率")), "L3": ("pce", ("sent", "信心")),
        "L4": ("ur", ("pay", "新增非农")), "L5": ("cpce", ("wage", "时薪同比"))}
WHAT = {"L0": "10 年减 3 个月利差", "L1": "营建许可同比", "L2": "核心资本品订单同比", "L3": "实际消费同比", "L4": "失业率", "L5": "核心 PCE 同比"}
grp = lambda ids, i: sum(hist[k][i] for k in ids) / len(ids)
yr = ms.index("2025-12")
gauge = lambda name, note, ids: dict(name=name, note=note, value=r(grp(ids, -1), 2), prev=r(grp(ids, yr), 2), prev_label="一年前")
mean_label = lambda m: "NBER 认定的衰退期" if rec.get(m) else "不在衰退期"
notes = {m: [mean_label(m), f"联邦基金利率月均 {mon['FEDFUNDS'][m]:.2f}%"] for m in past}
notes[NOW] = [f"最近一个月（11 月）联邦基金利率月均 {F['ff']:.2f}%"]
top_mort = max((m for m in past if m >= "2020-01"), key=lambda m: at["mortgage"][m])

topic = deep(dict(
    meta=dict(title="美国经济周期剖面", cutoff=CUTOFF, built=CUTOFF, hue=219,
              banner=dict(text="这是一份模版，示范内容是用真实数据填的美国经济周期。", link="换成你的主题", href="#prompt"),
              footer="分数是对公开数据的机械读数，仅作模版示范，不构成投资建议。"),
    hero=dict(headline="住房先转冷，投资还在创新高",
              lead="房贷利率回到 {mortgage:.2f}%，营建许可和新屋销售都比一年前少。设备订单却创下新高，失业率降到 {ur:.1f}%，核心通胀仍有 {cpce:.1f}%。最早转向的部门已经冷了，最晚转向的还热着。"),
    scale=dict(neg=dict(name="冷", color="cool"), pos=dict(name="热", color="warm")),
    rows=[dict(id=k, name=n, score=now[k]) for k, n in LAYERS],
    bands=[[s, e] for s, e in zip(starts, ends) if e >= START], band_name="衰退期",
    history=dict(periods=ms, rows=hist, ind=ind, default="2022-06", missing="当月未公布", notes=notes,
                 events=[["2008-09", "雷曼破产", "雷曼兄弟申请破产"], ["2020-03", "疫情停摆", "疫情使经济活动骤停"], ["2022-06", "通胀高点", "CPI 同比升到这一轮最高"],
                         [top_mort, "房贷高点", f"30 年期房贷利率月均升到 {at['mortgage'][top_mort]:.2f}%", 1]],
                 foot="粗体是当月数值，箭头后面是现在。房贷、利差、初请等高频数据取月均，其余为当月公布值。2025 年 10 月的家庭调查和 CPI 因政府停摆没有公布。"),
    gauges=[gauge("领先", "金融条件、住房", ["L0", "L1"]), gauge("同步", "投资、消费、就业", ["L2", "L3", "L4"]), gauge("滞后", "通胀", ["L5"]),
            gauge("综合", "六层平均", [k for k, _ in LAYERS])],
    idea=dict(title="周期不是一起转的，是从小部门传到大部门",
              body="靠贷款买的东西最先对利率有反应，所以住房总是走在前面。它只占 GDP 的 {res:.1f}%，影响却会沿着订单、工资和支出往下传。最大的一块是消费，占 {con:.1f}%，转得慢，也最难被拖倒。",
              tri=[["早", "这一层什么时候转向"], ["大", "它在经济里占多少"], ["准", "它说错过几次"]],
              bars=dict(title="各部门占美国 GDP 的比重", sub="%，2026 年三季度，美国经济分析局", unit="%", dp=1,
                        items=[dict(name="住宅投资", v=F["res"], strong=True), dict(name="企业投资", v=raw["A008RE1Q156NBEA"][-1][1]),
                               dict(name="政府支出", v=raw["A822RE1Q156NBEA"][-1][1]), dict(name="个人消费", v=F["con"])]),
              note="没有列出库存变动和净出口（净出口为 " + sg(raw["A019RE1Q156NBEA"][-1][1]) + "%），所以加起来不等于 100%。"),
    layers=dict(nav="六层", items=[dict(id=k, name=n, **layer[k]) for k, n in LAYERS]),
    charts=charts,
    sim=dict(nav="失业率实验", title="就业增得这么少，失业率为什么还会降",
             body="失业率由两件事决定：找工作的人多了多少，找到工作的人多了多少。拖动滑块，看一年后的失业率。",
             inputs=[dict(id="lf", name="劳动力每月变化", unit="万人", dp=1, min=-10, max=30, step=0.1, value=r(lf_m, 1)),
                     dict(id="emp", name="就业每月变化（家庭调查）", unit="万人", dp=1, min=-40, max=40, step=0.1, value=r(emp_m, 1))],
             result=dict(name="一年后的失业率", unit="%", dp=1, base=u1, now=u1, now_label="现在", min=2.5, max=8,
                         terms=[dict(k=12 * (1 - u1 / 100) / (L1 / 10) * 100, of=["lf"]), dict(k=-12 / (L1 / 10) * 100, of=["emp"])],
                         marks=[[r(trig, 2), f"{trig:.1f}% 衰退警戒"]],
                         verdicts=[dict(below=r(u1 - 0.15, 2), score=1, text="失业率继续下降，工资压力上升"), dict(below=r(trig, 2), score=0, text="大体稳定，没有触到警戒线"),
                                   dict(below=99, score=-2, text="越过警戒线，以往多半对应衰退")]),
             presets=[dict(name="照今年 1 月以来的速度", set=dict(lf=r(lf_m, 1), emp=r(emp_m, 1))), dict(name="劳动力恢复增长", set=dict(lf=10, emp=r(emp_m, 1))),
                      dict(name="招聘停下", set=dict(lf=r(lf_m, 1), emp=0)), dict(name="开始裁员", set=dict(lf=r(lf_m, 1), emp=-15))],
             note=f"按定义推算：失业率变化 ≈（（1 − 失业率）× 劳动力变化 − 就业变化）÷ 劳动力 × 12。起点是 2026 年 11 月，劳动力 {F['lf_total'] / 10000:.2f} 亿人。警戒线取过去 12 个月失业率三个月均值的最低点再加 0.5 个百分点，即萨姆规则的写法。变化速度从 2026 年 1 月算起，因为当月启用了新的人口口径，前后的人数不可比。"),
    matrix=dict(nav="时点对比", title="和以往几个时点放在一起看", body="每格是当时的代表指标和那一层的分数。现在的组合最像哪一列，取决于你更信住房还是更信订单。",
                cols=[dict(name=n, sub=s) for _, n, s in COLS],
                rows=[dict(name=n, sub=WHAT[k], cells=[cell(k, m, PAIR[k][0], PAIR[k][1]) for m, _, _ in COLS]) for k, n in LAYERS],
                note="颜色按各自时点的历史分位打分，当时还没发生的数据不参与。"),
    chains=dict(nav="传导链", title="三条链，看到哪一环了", body="每条链按先后排列，前一环亮了再看下一环。阈值由本页设定，用来提醒，不是预测。", items=[
        dict(name="住房拖累就业", path="利率 → 许可 → 施工 → 失业", logic="房子卖不动，先停新项目，再裁施工队。", steps=[
            dict(text="30 年期房贷利率升到 7%", value=F["mortgage"], op=">=", threshold=7, min=5, max=8, dp=2, unit="%", then="买房人的月供上限被压低。"),
            dict(text="营建许可同比降 10%", value=at["permit"][NOW], op="<=", threshold=-10, min=-25, max=15, dp=1, unit="%", then="开工的项目开始变少。"),
            dict(text="建筑业就业同比转负", value=r(F["cons"], 1), op="<=", threshold=0, min=-4, max=4, dp=1, unit="%", then="施工队开始裁人。"),
            dict(text="失业率比低点高 0.5 个百分点", value=r(latest(mon["SAHMREALTIME"]), 2), op=">=", threshold=0.5, min=-0.2, max=1, dp=2, unit="个百分点", then="萨姆规则触发。")]),
        dict(name="投资过热推高利率", path="订单 → 通胀 → 工资 → 曲线", logic="订单太满会抬价格，联储只好把利率留在高位。", steps=[
            dict(text="设备订单同比升到 10%", value=at["capex"][NOW], op=">=", threshold=10, min=-10, max=20, dp=1, unit="%", then="设备和施工开始抢资源。"),
            dict(text="核心 PCE 同比升到 3%", value=at["cpce"][NOW], op=">=", threshold=3, min=1.5, max=5, dp=1, unit="%", then="降息的空间消失。"),
            dict(text="时薪同比升到 4%", value=at["wage"][NOW], op=">=", threshold=4, min=2, max=6, dp=1, unit="%", then="价格压力从商品转到服务。"),
            dict(text="10 年减 3 个月利差转负", value=at["curve"][NOW], op="<=", threshold=0, min=-2, max=3, dp=2, unit="%", then="市场开始押注政策过紧。")]),
        dict(name="消费者先撑不住", path="信心 → 零售 → 消费 → 招聘", logic="信心差可以拖很久，支出一旦跟上，企业很快停止招聘。", steps=[
            dict(text="消费者信心跌破 55", value=at["sent"][NOW], op="<=", threshold=55, min=40, max=100, dp=1, unit="", then="这一环已经亮了很久，单独看没有用。"),
            dict(text="实际零售同比转负", value=at["retail"][NOW], op="<=", threshold=0, min=-5, max=8, dp=1, unit="%", then="大件和非必需品先减。"),
            dict(text="实际消费同比低于 1.5%", value=at["pce"][NOW], op="<=", threshold=1.5, min=0, max=5, dp=1, unit="%", then="服务支出也开始收缩。"),
            dict(text="月均新增非农转负", value=at["pay"][NOW], op="<=", threshold=0, min=-20, max=30, dp=1, unit="万人", then="收入下降，回头再压消费。")])]),
    ledger=dict(nav="台账", title="每个数都有日期和来源", readings=readings),
    method=dict(nav="方法", title="分数怎么来的",
                body="每个指标和自己 1990 年以来的历史比，只用到当时为止的数据。落在最低一成记 −2，一到三成记 −1，中间记 0，七到九成记 +1，最高一成记 +2。房贷利率、初请失业金这类越高越冷的指标反向计分。一层的分数是它各指标的平均。",
                points=[dict(id=k, name=n, items=[[IND[i][1], f"历史第 {now_pts[i][0]:.0f} 百分位", now_pts[i][1]] for i in order if i in IND and IND[i][0] == k]) for k, n in LAYERS],
                how=[["每月更新", "重新运行构建脚本，只替换 topic.json 和 report.md，页面不用动。"], ["历史会修订", "就业、消费等数据会被修订，条纹用的是修订后的数值，和当时公布的可能不同。"],
                     ["分位的局限", "分位只说明在历史里偏高还是偏低，不说明原因，也不等于好坏。"]]),
    report="report.md", prompt="prompt.md"))

# ---------- report
rows = "\n".join(f"| {ym(x['start'])} | {ym(x['top'])}，{x['top_v']:.0f} 万套 | {x['top_lead']} 个月 | {ym(x['low'])}，{x['low_v']:.1f}% | {x['low_lead']} 个月 |" for x in lead)
src = {"PERMIT": "营建许可", "HSN1F": "新屋销售", "MORTGAGE30US": "30 年期固定房贷利率", "NEWORDER": "核心资本品新订单", "TCU": "产能利用率", "INDPRO": "工业产出指数",
       "DPCERA3M086SBEA": "实际个人消费支出数量指数", "RRSFS": "实际零售与餐饮销售", "UMCSENT": "密歇根大学消费者信心", "PAYEMS": "非农就业人数", "UNRATE": "失业率",
       "CLF16OV": "劳动力人数", "CE16OV": "家庭调查口径就业人数", "CIVPART": "劳动参与率", "ICSA": "初请失业金人数", "PCEPILFE": "核心 PCE 价格指数", "AHETPI": "生产和非管理岗位时薪", "T10Y3M": "10 年减 3 个月国债利差", "USREC": "NBER 衰退期标记", "SAHMREALTIME": "萨姆规则实时读数", "USCONS": "建筑业就业人数", "A011RE1Q156NBEA": "住宅投资占 GDP 比重"}
body = T((HERE / "report.src.md").read_text(encoding="utf8")).replace("[[lead_rows]]", rows).replace(
    "[[sources]]", "\n".join(f"- [{n}（FRED {s}）]({SERIES_URL}{s})，最新观测 {raw[s][-1][0][:10 if s in ('MORTGAGE30US', 'T10Y3M', 'ICSA') else 7]}" for s, n in src.items()) +
    "\n- [2026 年 1 月人口口径调整说明（美国劳工统计局）](https://www.bls.gov/cps/methods/population-controls/population-control-adjustments-2026.pdf)")
assert "{{" in body and not re.search(r"(?<!\{)\{\w+[:}](?!\})", re.sub(r"\$\$?.+?\$\$?", "", body, flags=re.S).replace("{{", "").replace("}}", "")), "unfilled token"
SITE.mkdir(exist_ok=True)
(SITE / "report.md").write_text(body, encoding="utf8")


def dump(d):
    """One record per line where lists are long, so the file can be read and diffed."""
    parts = []
    for k, v in d.items():
        if k == "history":
            inner = [f'  {json.dumps(a)}: {json.dumps(b, ensure_ascii=False, separators=(",", ":"))}' if a != "ind" else
                     '  "ind": [\n' + ",\n".join("   " + json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in b) + "\n  ]" for a, b in v.items()]
            parts.append(' "history": {\n' + ",\n".join(inner) + "\n }")
        else:
            parts.append(f" {json.dumps(k)}: " + json.dumps(v, ensure_ascii=False, indent=1).replace("\n", "\n "))
    return "{\n" + ",\n".join(parts) + "\n}\n"


(SITE / "topic.json").write_text(dump(topic), encoding="utf8")
print("scores", now, "| lead", [(x["start"], x["top_lead"], x["low_lead"]) for x in lead], "| spells", spells, "hit", hit)
print({k: (round(v, 2) if isinstance(v, float) else v) for k, v in F.items()})
print("report", len(re.findall(r"[\u4e00-\u9fff]", re.split(r"\n### *资料来源", body)[0])), "字 | topic.json", (SITE / "topic.json").stat().st_size // 1024, "KB")
