"""Shared helpers: file locations, CSV/JSON access, month arithmetic, layer metadata."""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SERIES = DATA / "series"
OUT = ROOT / "site" / "data" / "liquidity.json"

WEIGHTS = {"L0": 0.15, "L1": 0.25, "L2": 0.15, "L3": 0.15, "L4": 0.05, "L5": 0.25}
ROWS = [  # rows of the history picture, top (closest to the central bank) to bottom
    ("L0", "央行资产", "央行资产负债表"),
    ("L1", "美元管道", "准备金、逆回购与财政部账户"),
    ("L2", "美元汇率", "离岸美元的价格"),
    ("L3", "广义货币", "银行创造的存款与贷款"),
    ("L4", "非银现金", "货币基金与稳定币"),
    ("L5P", "资金价格", "政策利率与长端利率"),
    ("L5R", "风险偏好", "信用利差、波动率、金融条件"),
]


def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf8"))


def write_json_lines(path, rows):
    """One record per line, so a diff shows exactly which reading moved."""
    body = ",\n".join(" " + json.dumps(r, ensure_ascii=False) for r in rows)
    Path(path).write_text("[\n" + body + "\n]\n", encoding="utf8")


def read_series(name):
    path = SERIES / f"{name}.csv"
    if not path.exists():
        return []
    rows = []
    with open(path, newline="", encoding="utf8") as f:
        for raw in csv.DictReader(f):
            row = {}
            for k, v in raw.items():
                if k in ("date", "month", "bank"):
                    row[k] = v
                else:
                    row[k] = float(v) if v not in ("", None) else None
            rows.append(row)
    return rows


def write_series(name, cols, rows):
    with open(SERIES / f"{name}.csv", "w", newline="", encoding="utf8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(cols)
        for r in rows:
            w.writerow(["" if r.get(c) is None else r[c] for c in cols])


def month_add(m, k):
    t = int(m[:4]) * 12 + int(m[5:7]) - 1 + k
    return f"{t // 12}-{t % 12 + 1:02d}"


def months(a, b):
    out = [a]
    while out[-1] < b:
        out.append(month_add(out[-1], 1))
    return out


def label(score):
    if score is None:
        return "无数据"
    return ("偏紧" if score <= -1.5 else "略紧" if score <= -0.5 else "中性" if score < 0.5
            else "略松" if score < 1.5 else "偏松")
