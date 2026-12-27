"""Check scoring against the original report rules."""

import unittest

from desktop.engine.analysis import analyze, ping_summary, quality


class AnalysisTests(unittest.TestCase):
    def setUp(self):
        self.row = dict(Status="MEASURED", Ping_sent="5", Median_ms="80",
                        Jitter_ms="5", Loss_pct="0", TCP443="2/2")

    def test_reference_score(self):
        self.assertEqual(quality(self.row), {"Score": 96.5, "Coverage_pct": 100})

    def test_no_tcp(self):
        for ratio in ("NOT_TESTED", "2/1", "1/1", ""):
            result = quality(self.row | {"TCP443": ratio})
            self.assertEqual(result, {"Score": None, "Coverage_pct": 60})

    def test_threshold_with_zero_score(self):
        row = dict(Status="MEASURED", Ping_sent=5, Loss_pct=100, TCP443="0/2")
        self.assertEqual(quality(row), {"Score": 0.0, "Coverage_pct": 65})

    def test_ineligible(self):
        for change in ({"Status": "STOPPED"}, {"Local_errors": 1}, {"Median_ms": 1}):
            self.assertEqual(quality(self.row | change), {"Score": None, "Coverage_pct": 0})

    def test_round_metrics(self):
        result = analyze([{"Status": "MEASURED", "samples": [10, 14, None, 31, 37]}])[0]
        self.assertEqual(result["Jitter_ms"], 5)
        self.assertEqual(result["Median_ms"], 22.5)
        self.assertEqual(result["P95_ms"], 37)
        self.assertEqual(result["Loss_pct"], 20)
        self.assertIsNone(result["Score"])
        self.assertEqual(result["Coverage_pct"], 60)

    def test_absence_and_loss_differ(self):
        self.assertIsNone(ping_summary([])["Loss_pct"])
        self.assertEqual(ping_summary([None])["Loss_pct"], 100)
        self.assertIsNone(ping_summary([None])["Median_ms"])
