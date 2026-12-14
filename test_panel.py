"""Deterministic checks for stale readings. No remote requests."""
import unittest
from unittest.mock import patch

import panel


class SnapshotTests(unittest.TestCase):
    def setUp(self):
        panel._init_states()
        self.host = panel.node_states["gpu1"]
        self.host.update(online=True, updated_at=100, rtt_ms=7, gpus=[
            dict(power=250, util=10, temp=46, mem_used=1024, mem_total=8192)
        ])

    @patch("panel.time.time", return_value=110)
    def test_keep_two_then_expire(self, _):
        for count in (1, 2):
            panel._miss(self.host)
            snap = panel.build_snapshot()
            self.assertEqual(snap["summary"]["online_gpus"], 1)
            self.assertEqual(snap["nodes"][0]["updated_at"], 100)
            self.assertEqual(snap["nodes"][0]["misses"], count)
        panel._miss(self.host, bmc_note="Chassis Power is off")
        snap = panel.build_snapshot()
        self.assertFalse(snap["nodes"][0]["online"])
        self.assertEqual(snap["summary"]["online_gpus"], 0)
        self.assertIn("Power is off", snap["nodes"][0]["bmc_note"])

    @patch("panel.time.time", return_value=145)
    def test_stuck_poller(self, _):
        snap = panel.build_snapshot()
        self.assertEqual(snap["summary"]["online_nodes"], 0)
        self.assertEqual(snap["nodes"][0]["gpus"], [])
        self.assertTrue(self.host["online"])
        panel._miss(self.host)
        self.assertFalse(self.host["online"])

    @patch("panel.time.time", return_value=110)
    def test_router_and_cold_start(self, _):
        router = dict(online=True, updated_at=100)
        panel._miss(router)
        self.assertTrue(router["online"])
        panel._miss(panel.node_states["gpu2"])
        self.assertFalse(panel.node_states["gpu2"]["online"])


if __name__ == "__main__":
    unittest.main()
