"""Synthetic data for the standalone Three.js demo. No host access."""
from math import sin, cos


def snapshot(nodes, now=None):
    if now is None:
        from time import time
        now = int(time())
    end = now - now % 5
    cards = []
    history = []
    for stamp in range(end - 595, end + 1, 5):
        t = stamp / 60
        cards = [_gpu(t, i) for i in range(16)]
        history.append({
            "ts": stamp, "gpu_count": len(cards),
            "power_w": round(sum(g["power"] for g in cards), 1),
            "gpu_util": round(sum(g["util"] for g in cards) / 16, 1),
            "vram_gib": round(sum(g["mem_used"] for g in cards) / 1024, 1),
            "max_temp": max(g["temp"] for g in cards)
        })
    last = history[-1]
    status = dict(online=True, updated_at=end, last_attempt=end, misses=0, rtt_ms=4)
    servers = []
    for i, n in enumerate(nodes):
        gpus = cards[i*8:i*8+8]
        cpu = round(32 + 19*sin(t+i), 1)
        capacity = 1024 if gpus else 512
        used = round(capacity * (.36 + .17*cos(t+i)), 1)
        servers.append({
            **n, **status, "name": "demo-" + n["id"], "cpu_pct": cpu, "gpus": gpus,
            "mem_used_gib": used, "mem_total_gib": capacity,
            "mem_pct": round(100*used/capacity, 1), "load": [12, 19, 15],
            "uptime_s": 127020, "bios": "Demo", "kernel": "Demo", "numa_nodes": 2,
            "edac": {"ce": 0, "ue": 0}, "peermem": bool(gpus),
            "system_power_w": round(sum(g["power"] for g in gpus) + 138 + cpu*4, 1),
            "disks": [{"mount": "/", "used_tb": 1.2, "total_tb": 4, "pct": 30}],
            "nics": [dict(dev=dev, state="up", rx_mbps=round(42+26*sin(t+j), 1),
                          tx_mbps=round(50+36*cos(t+j), 1)) for j, dev in enumerate(n["nics"])],
            "ib": [dict(ca=f"IB {j}", state="4: ACTIVE", phys="LinkUp", rate="400 Gb/s")
                   for j in range(2 if gpus else 0)]
        })
    return {
        "demo": True, "ts": now, "nodes": servers, "history": history,
        "router": dict(**status, cpu_load="8%", uptime="2d", version="Demo",
                       free_mem="3150MiB", total_mem="4096MiB"),
        "summary": dict(online_nodes=3, total_nodes=3, online_gpus=16, total_gpus=16,
                        vram_used_gib=last["vram_gib"], vram_total_gib=1536,
                        gpu_power_w=last["power_w"], max_temp_c=last["max_temp"],
                        avg_gpu_util=last["gpu_util"], ib_active=4, ib_total=4)
    }


def _gpu(t, i):
    util = round(54 + 22*cos(t*3+i/7) + 18*sin(i+i/4+t))
    return dict(idx=i % 8, name="RTX PRO 6000", bus=f"DEMO-{i%8}", util=util,
                temp=round(34 + util*.42), mem_util=util//2, mem_total=98304,
                mem_used=round(54321 + 29000*cos(t+i/12)), power=round(40+util*3.85, 1),
                power_cap=450, fan=24+util//2, pstate="P0", sm_mhz=1980)
