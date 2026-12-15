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
    def test_known_point_to_point_adapters(self, _):
        agent = panel.node_states['agent']
        agent.update(online=True, updated_at=100,
                     _dac={'ens9f0np0': dict(self='a', seen=['b'])})
        self.host['_dac'] = {'ens9f1np1': dict(self='b', seen=['a'])}
        data = panel.build_snapshot()
        self.assertEqual(data['dac_peers'], {'gpu1': dict(dev='ens9f1np1', agent='ens9f0np0')})
        self.assertFalse(any('_dac' in n for n in data['nodes']))
        # Unique, reciprocal and fresh evidence is necessary for an observed pair.
        agent['_dac']['ens9f0np0']['seen'] = []
        self.assertFalse(panel.build_snapshot()['dac_peers'])
        agent['_dac']['ens9f0np0']['seen'] = ['b', 'other']
        self.assertFalse(panel.build_snapshot()['dac_peers'])
        agent['_dac']['ens9f0np0']['seen'] = ['b']
        agent.update(misses=1)
        self.assertFalse(panel.build_snapshot()['dac_peers'])
        agent.update(misses=0, updated_at=60)
        self.assertFalse(panel.build_snapshot()['dac_peers'])

    def test_slot_inventory(self):
        import demo
        data = demo.snapshot(panel.NODES_META, now=3000)
        for n,counts in zip(data['nodes'], [(16, 8), (16, 16), (7, 7)]):
            slots = n['layout']['dimm_mib']
            self.assertEqual([len(row) for row in slots], [16, 16])
            self.assertEqual(tuple(sum(map(bool,row)) for row in slots), counts)
            self.assertEqual(sum(map(sum, slots)), n['mem_total_gib']*1024)
        compile(panel.REMOTE_SCRIPT.split('\n', 1)[1].rsplit('\nPY', 1)[0], '<remote>', 'exec')

    def test_device_history(self):
        self.host.update(misses=1, nics=[{"state": "up", "rx_mbps": 15, "tx_mbps": 1}])
        router = dict(cpu_load="4%", total_mem="4GiB", free_mem="3072MiB", rtt_ms=23)
        point = panel.history_point(100, [self.host], router)
        self.assertEqual(point["devices"]["router"]["ram"], 25)
        self.assertEqual(point["devices"]["gpu1"]["power_w"], 250)
        self.assertEqual(point["devices"]["gpu1"]["rx_mbps"], 15)
        self.assertTrue(point["devices"]["gpu1"]["delayed"])
        self.assertNotIn("agent", point["devices"])
        self.assertNotIn("gpu1", panel.history_point(155, [], None)["devices"])

    def test_demo_timelines(self):
        import demo
        data = demo.snapshot(panel.NODES_META, now=3000)
        self.assertEqual(len(data["history"]), 120)
        last = data["history"][-1]["devices"]
        self.assertEqual(set(last), {"gpu1", "gpu2", "agent", "router"})
        self.assertEqual(last["agent"]["cpu"], data["nodes"][2]["cpu_pct"])
        self.assertEqual(last["gpu2"]["gpu_count"], 8)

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
