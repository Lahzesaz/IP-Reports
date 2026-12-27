"""Check after-minus-before calculations without making network requests."""

import unittest

from desktop.engine.comparison import compare_reports


class ComparisonTests(unittest.TestCase):
    def setUp(self):
        before = dict(caseName="A", network="Office", profile="quick", perRound=5,
                      timeout=900, rounds=1, interval=0, stage="Before",
                      started=1000, state="completeRun")
        row = dict(Target="a.example", IPv4="192.0.2.1", Round=1, Status="MEASURED",
                   Median_ms=30, Jitter_ms=None, Loss_pct=10)
        self.data = {
            "before": before,
            "after": before | {"stage": "AfterDirect", "started": 2000},
            "pairs": [[row, row | {"Median_ms": 20, "Loss_pct": 0}]],
        }

    def test_missing_metric_does_not_become_zero(self):
        result = compare_reports(self.data)
        self.assertEqual(result["reasons"], [])
        self.assertEqual(result["differences"], [{"Median_ms": -10, "Loss_pct": -10}])

    def test_incompatible_context(self):
        for key, value in (("stage", "Before"), ("timeout", 1200), ("network", "Home"),
                           ("state", "stoppedRun"), ("started", 500), ("resumed", True)):
            with self.subTest(key=key):
                data = self.data | {"after": self.data["after"] | {key: value}}
                result = compare_reports(data)
                self.assertTrue(result["reasons"])
                self.assertEqual(result["differences"], [{}])

    def test_missing_destination_blocks_all_changes(self):
        self.data["pairs"].append([None, self.data["pairs"][0][1]])
        result = compare_reports(self.data)
        self.assertIn("changedTargets", result["reasons"])
        self.assertEqual(result["differences"], [{}, {}])

    def test_skipped_row_has_no_delta(self):
        self.data["pairs"][0][1]["Status"] = "SKIPPED"
        self.assertEqual(compare_reports(self.data)["differences"], [{}])
