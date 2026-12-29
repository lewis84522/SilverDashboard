"""Regression tests: the rules must reproduce the scores printed in the earlier reports."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import build  # noqa: E402
import method  # noqa: E402
import rules  # noqa: E402

HIKES = {"fed": 0.25, "ecb": 0.25, "boj": 0.25, "pboc": -0.15}


class PublishedIssues(unittest.TestCase):
    def check(self, issue, got):
        want = next(i for i in json.loads((ROOT / "data/issues.json").read_text()) if i["date"] == issue)["scores"]
        self.assertEqual({k: round(v[0], 2) for k, v in got.items()}, want)

    def test_october(self):
        self.check("2026-10-10", {
            "L0": rules.central_banks(-2.8, 49.86 / 50.21), "L1": rules.plumbing(-3, 2.3, 21.6, True),
            "L2": rules.dollar(-0.7), "L3": rules.broad_money(5.66, 1.07), "L4": rules.shadow(-4.5),
            "L5P": rules.price({**HIKES, "pboc": 0}, 5.22, 1.08), "L5R": rules.risk(3.15, 0.82, 15.4, -0.494, -0.545)})

    def test_december(self):
        self.check("2026-12-15", {
            "L0": rules.central_banks(-3.0, 1.0), "L1": rules.plumbing(0, 0.3, 106.5, False),
            "L2": rules.dollar(3.3), "L3": rules.broad_money(5.89, 1.49), "L4": rules.shadow(-13.5),
            "L5P": rules.price(HIKES, 4.88, 0.87), "L5R": rules.risk(3.76, 0.97, 26.23, -0.423)})


class MethodText(unittest.TestCase):
    def test_bands_match_rules(self):
        """Every step printed in 方法 gives the points it claims."""
        f = {
            "g3": lambda v: rules.central_banks(v), "pboc": lambda v: rules.central_banks(0, v), "spread": lambda v: rules.plumbing(v),
            "rrp": lambda v: rules.plumbing(rrp=v), "net": lambda v: rules.plumbing(3, None, v), "rmp": lambda v: rules.plumbing(3, rmp_paused=v),
            "broad": rules.dollar, "m2": rules.broad_money, "accel": lambda v: rules.broad_money(3, v), "stable": rules.shadow,
            "ust": lambda v: rules.price({}, v), "tp": lambda v: rules.price({}, None, v), "hy": lambda v: rules.risk(hy=v),
            "ig": lambda v: rules.risk(ig=v), "vix": lambda v: rules.risk(vix=v), "nfci": lambda v: rules.risk(nfci=v)}
        self.assertEqual(set(f), set(method.BANDS))
        for key, bands in method.BANDS.items():
            for text, points, sample in bands:
                self.assertEqual(f[key](sample)[0], points, f"{key} {text}")


class Output(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = json.loads((ROOT / "site/data/liquidity.json").read_text())

    def test_identity_balances(self):
        i = self.d["identity"]
        self.assertAlmostEqual(i["total"], i["reserves"] + i["tga"] + i["rrp"] + i["other"], places=1)

    def test_weights(self):
        self.assertAlmostEqual(sum(self.d["weights"].values()), 1)

    def test_composite(self):
        s = {r["id"]: r["score"] for r in self.d["rows"]}
        self.assertEqual(build.gauges(s), self.d["gauges"])

    def test_reasons_add_up(self):
        for r in self.d["rows"]:
            self.assertAlmostEqual(rules.clip(sum(p for _, p in r["why"])), r["score"], places=2, msg=r["id"])

    def test_every_reading_is_traceable(self):
        for r in self.d["readings"]:
            for key in ("value", "as_of", "source", "url", "freq"):
                self.assertIsNotNone(r.get(key), f"{r['id']}.{key}")
            self.assertTrue(r["url"].startswith("http"), r["id"])

    def test_history_is_complete(self):
        h = self.d["history"]
        n = len(h["months"])
        self.assertEqual(h["months"], build.months(h["months"][0], h["months"][-1]))
        for v in [*h["rows"].values(), *(x["v"] for x in h["ind"])]:
            self.assertEqual(len(v), n)
        self.assertEqual({k: v[-1] for k, v in h["rows"].items()}, {r["id"]: r["score"] for r in self.d["rows"]})
        for x in h["ind"]:
            self.assertIsNotNone(x["v"][-1], x["name"])

    def test_no_unfilled_tokens(self):
        self.assertNotRegex(json.dumps(self.d["notes"], ensure_ascii=False), r"\{[a-z_0-9]+(:[^}]*)?\}")


if __name__ == "__main__":
    unittest.main()
