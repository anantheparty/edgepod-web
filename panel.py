#!/usr/bin/env python3
"""EdgePod read-only cluster dashboard, served with the Python standard library."""
from __future__ import annotations

from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import argparse
import json
import os
import subprocess
import shlex
from pathlib import Path
import threading
import time
from urllib.parse import urlsplit

import re

HOST = os.environ.get("BIND_HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "5098"))
HERE = os.path.dirname(os.path.abspath(__file__))
INDEX_PATH = os.path.join(HERE, "index.html")
POLL_INTERVAL_S = 5.0
HISTORY_MAX = 120  # 10 minutes @ 5s

CONFIG = Path.home() / ".config/edgepod"
HOSTS = {}

NODES_META = [
    {
        "id": "gpu1",
        "name": "edgepod-gpu1",
        "role": "4U 8× RTX PRO 6000",
        "cpu_model": "2× Xeon Gold 6530 (128T)",
        "has_gpu": True,
        "disks": ["/"],
        "nics": ["ens9f1np1", "ens31f0", "ens31f2", "ibs100", "ibs108"],
    },
    {
        "id": "gpu2",
        "name": "edgepod-gpu2",
        "role": "4U 8× RTX PRO 6000",
        "cpu_model": "2× Xeon Gold 6530 (128T)",
        "has_gpu": True,
        "disks": ["/"],
        "nics": ["ens9f1np1", "ens31f0", "ens31f2", "ibs100", "ibs108"],
    },
    {
        "id": "agent",
        "name": "edgepod-agent",
        "role": "2U CPU Head / Storage",
        "cpu_model": "2× Xeon Platinum 8558 (192T)",
        "has_gpu": False,
        "disks": ["/", "/data1", "/data2"],
        "nics": ["ens17f0", "ens17f3", "ens9f0np0", "ens9f1np1"],
    },
]

REMOTE_SCRIPT = r'''python3 - << 'PY'
import glob, json, os, re, subprocess, time

out = {"ts": time.time()}

# Hostname, kernel, uptime, load
out["hostname"] = os.uname().nodename
out["kernel"] = os.uname().release
try:
    with open("/proc/uptime") as f:
        out["uptime_s"] = int(float(f.read().split()[0]))
except Exception:
    out["uptime_s"] = 0
try:
    with open("/proc/loadavg") as f:
        p = f.read().split()
        out["load"] = [float(p[0]), float(p[1]), float(p[2])]
except Exception:
    out["load"] = [0.0, 0.0, 0.0]

# CPU stat raw counters for delta %
try:
    with open("/proc/stat") as f:
        parts = [int(x) for x in f.readline().split()[1:9]]
        idle = parts[3] + parts[4]
        total = sum(parts)
        out["cpu_raw"] = [total, idle]
except Exception:
    out["cpu_raw"] = None

# Prefer a whole-system ACPI power meter. Also sample any readable CPU counters.
out["system_power_w"] = None
for meter in sorted(glob.glob("/sys/class/hwmon/hwmon*")):
    try:
        if open(meter + "/name").read().strip() != "power_meter":
            continue
        watts = int(open(meter + "/power1_average").read()) / 1e6
        if 0 < watts < 30000:
            out["system_power_w"] = round(watts, 1)
            break
    except (OSError, ValueError):
        pass
# Only use an existing readable in-band device. No sudo, modules or settings.
if out["system_power_w"] is None and os.access("/dev/ipmi0", os.R_OK | os.W_OK):
    try:
        dcmi = subprocess.run(["ipmitool", "dcmi", "power", "reading"],
                              capture_output=True, text=True, timeout=1.5)
        result = re.search(r"Instantaneous power reading:\s*(\d+)\s*Watts", dcmi.stdout, re.I)
        if dcmi.returncode == 0 and result and 0 < int(result[1]) < 30000:
            out["system_power_w"] = int(result[1])
    except (OSError, subprocess.TimeoutExpired):
        pass
out["pkg_uj"] = {}
for pkg in glob.glob("/sys/class/powercap/intel-rapl:[0-9]*"):
    try:
        if not open(pkg + "/name").read().strip().startswith("package-"):
            continue
        out["pkg_uj"][os.path.basename(pkg)] = int(open(pkg + "/energy_uj").read())
    except (OSError, ValueError):
        pass

# CPU count & NUMA count
out["ncpu"] = os.cpu_count() or 0
out["numa_nodes"] = len(glob.glob("/sys/devices/system/node/node[0-9]*"))

# BIOS version
try:
    with open("/sys/class/dmi/id/bios_version") as f:
        out["bios"] = f.read().strip()
except Exception:
    out["bios"] = ""

# Memory
mem = {}
try:
    with open("/proc/meminfo") as f:
        for ln in f:
            k, v = ln.split(":", 1)
            mem[k] = int(v.strip().split()[0]) * 1024
except Exception:
    pass
total_b = mem.get("MemTotal", 0)
avail_b = mem.get("MemAvailable", 0)
out["mem_total_gib"] = round(total_b / (1024**3), 1)
out["mem_used_gib"] = round((total_b - avail_b) / (1024**3), 1)
out["mem_pct"] = round(((total_b - avail_b) / total_b * 100.0), 1) if total_b else 0.0

# Disks
disks = []
for mp in ("/", "/data1", "/data2"):
    if os.path.ismount(mp) or mp == "/":
        try:
            st = os.statvfs(mp)
            tot = st.f_blocks * st.f_frsize
            free = st.f_bavail * st.f_frsize
            used = tot - free
            disks.append({
                "mount": mp,
                "total_tb": round(tot / (1024**4), 2),
                "used_tb": round(used / (1024**4), 2),
                "pct": round(used / tot * 100.0, 1) if tot else 0.0,
            })
        except Exception:
            pass
out["disks"] = disks

# Network interfaces
nics = []
for dev in ("ens17f0", "ens17f3", "ens31f0", "ens31f2", "ens9f0np0", "ens9f1np1", "ibs100", "ibs108"):
    p = f"/sys/class/net/{dev}"
    if not os.path.isdir(p):
        continue
    def rd(sub, default=""):
        try:
            with open(f"{p}/{sub}") as f:
                return f.read().strip()
        except Exception:
            return default
    oper = rd("operstate", "unknown")
    spd = rd("speed", "")
    rx = int(rd("statistics/rx_bytes", "0") or 0)
    tx = int(rd("statistics/tx_bytes", "0") or 0)
    nics.append({"dev": dev, "state": oper, "speed": spd, "rx": rx, "tx": tx})
out["nics"] = nics

# DMI and EDAC provide the platform and logical DIMM positions without root.
def read_text(path):
    try:
        with open(path) as f:
            return f.read().strip()
    except OSError:
        return ""

board = read_text("/sys/class/dmi/id/board_name")
revision = read_text("/sys/class/dmi/id/board_version")
layout = {}
if board in ("T3DMG", "T3DM"):
    layout["board"] = board
    if re.fullmatch(r"VER\.[A-Z0-9]{1,4}", revision):
        layout["revision"] = revision
    slots = [[0]*16 for _ in range(2)]
    for path in glob.glob("/sys/devices/system/edac/mc/mc*/dimm*"):
        label = read_text(path + "/dimm_label")
        m = re.fullmatch(r"CPU_SrcID#([01])_MC#([0-3])_Chan#([01])_DIMM#([01])", label)
        size = read_text(path + "/size")
        if m and size.isdecimal():
            socket, mc, channel, slot = map(int, m.groups())
            slots[socket][mc*4 + channel*2 + slot] = int(size)
    if any(map(sum, slots)):
        layout["dimm_mib"] = slots
out["layout"] = layout

# Only use the existing cache of the two local DAC interfaces. No probes.
# Match tokens on the panel, never put interface identifiers from ARP on the API.
import hashlib
def token(address):
    return hashlib.sha256(address.lower().encode()).hexdigest()

dac = {}
for dev in ("ens9f0np0", "ens9f1np1"):
    if not any(n["dev"] == dev and n["state"] == "up" for n in nics):
        continue
    addr = read_text("/sys/class/net/" + dev + "/address")
    if re.fullmatch(r"[0-9a-f:]{17}", addr):
        dac[dev] = {"self": token(addr), "seen": []}
for ln in read_text("/proc/net/arp").splitlines()[1:]:
    cols = ln.split()
    if len(cols) == 6 and cols[5] in dac and cols[2] == "0x2":
        peers = dac[cols[5]]["seen"]
        if len(peers) < 8:
            peers.append(token(cols[3]))
out["_dac"] = dac

# Internet check via default route + quick DNS/TCP? Just check default route & chrony synced
try:
    r = subprocess.run(["ip", "route", "show", "default"], capture_output=True, text=True, timeout=2)
    out["has_default_route"] = bool(r.stdout.strip())
except Exception:
    out["has_default_route"] = False

# IB HCA status (for GPU nodes)
ib = []
try:
    for ca in sorted(glob.glob("/sys/class/infiniband/*")):
        ca_name = os.path.basename(ca)
        p1 = f"{ca}/ports/1"
        if not os.path.isdir(p1):
            continue
        def rd2(fp):
            try:
                with open(fp) as f:
                    return f.read().strip()
            except Exception:
                return ""
        ll = rd2(f"{p1}/link_layer")
        if ll != "InfiniBand":
            continue
        ib.append({
            "ca": ca_name,
            "state": rd2(f"{p1}/state"),
            "phys": rd2(f"{p1}/phys_state"),
            "rate": rd2(f"{p1}/rate"),
        })
except Exception:
    pass
out["ib"] = ib

# nvidia-peermem loaded?
try:
    with open("/proc/modules") as f:
        mods = f.read()
    out["peermem"] = ("nvidia_peermem " in mods)
except Exception:
    out["peermem"] = False

# EDAC CE/UE counts
ce_sum, ue_sum = 0, 0
for fp in glob.glob("/sys/devices/system/edac/mc/mc*/ce_count"):
    try: ce_sum += int(open(fp).read().strip())
    except Exception: pass
for fp in glob.glob("/sys/devices/system/edac/mc/mc*/ue_count"):
    try: ue_sum += int(open(fp).read().strip())
    except Exception: pass
out["edac"] = {"ce": ce_sum, "ue": ue_sum}

# GPUs
gpus = []
try:
    r = subprocess.run(
        [
            "nvidia-smi",
            "--query-gpu=index,name,pci.bus_id,temperature.gpu,utilization.gpu,utilization.memory,memory.used,memory.total,power.draw,power.limit,fan.speed,pstate,clocks.sm",
            "--format=csv,noheader,nounits",
        ],
        capture_output=True, text=True, timeout=5
    )
    if r.returncode == 0:
        for ln in r.stdout.strip().splitlines():
            cols = [c.strip() for c in ln.split(",")]
            if len(cols) < 13:
                continue
            def fl(x):
                try: return float(x)
                except Exception: return 0.0
            def it(x):
                try: return int(float(x))
                except Exception: return 0
            gpus.append({
                "idx": it(cols[0]),
                "name": cols[1].replace("NVIDIA ", "").replace(" Workstation Edition", ""),
                "bus": cols[2].replace("00000000:", ""),
                "temp": it(cols[3]),
                "util": it(cols[4]),
                "mem_util": it(cols[5]),
                "mem_used": it(cols[6]),
                "mem_total": it(cols[7]),
                "power": round(fl(cols[8]), 1),
                "power_cap": round(fl(cols[9]), 0),
                "fan": it(cols[10]),
                "pstate": cols[11],
                "sm_mhz": it(cols[12]),
            })
except Exception:
    pass
out["gpus"] = gpus

print(json.dumps(out))
PY
'''

state_lock = threading.Lock()
node_states: dict[str, dict] = {}
prev_counters: dict[str, dict] = {}
router_state: dict = {
    "online": False,
    "rtt_ms": None,
    "uptime": "",
    "version": "",
    "cpu_load": None,
    "free_mem_mb": None,
    "total_mem_mb": None,
    "updated_at": 0,
}
history: deque[dict] = deque(maxlen=HISTORY_MAX)


def _init_states() -> None:
    for meta in NODES_META:
        node_states[meta["id"]] = {
            **meta,
            "sn": "—",
            "online": False,
            "rtt_ms": None,
            "error": "initializing",
            "updated_at": 0,
            "cpu_pct": 0.0,
            "load": [0.0, 0.0, 0.0],
            "mem_used_gib": 0.0,
            "mem_total_gib": 0.0,
            "mem_pct": 0.0,
            "uptime_s": 0,
            "kernel": "",
            "bios": "",
            "numa_nodes": 0,
            "disks": [],
            "nics": [],
            "ib": [],
            "gpus": [],
            "peermem": False,
            "has_default_route": False,
            "edac": {"ce": 0, "ue": 0},
            "bmc_note": "",
        }


def _probe_gpu1_bmc() -> str:
    """When GPU-1 host is offline, query GPU-1 BMC via GPU-2 to report power/BMC status."""
    try:
        target = HOSTS.get("bmc_target")
        if not target:
            return ""
        cred = json.loads((CONFIG / "bmc.json").read_text())
        # Pass the probe on stdin so credentials are not part of local ssh arguments.
        cmd = (
            "target=" + shlex.quote(target) + "\n"
            "redfish=" + shlex.quote(target.replace("%", "%25")) + "\n"
            "user=" + shlex.quote(cred["username"]) + "\n"
            "export IPMI_PASSWORD=" + shlex.quote(cred["password"]) + "\n"
            'curl -g -sk -u "$user:$IPMI_PASSWORD" --max-time 4 '
            '"https://[$redfish]/redfish/v1/Managers/1" '
            '2>/dev/null | python3 -c "import sys,json; d=json.load(sys.stdin); '
            'print(d.get(\'FirmwareVersion\',\'\'))" 2>/dev/null; '
            'ipmitool -I lanplus -H "$target" -U "$user" -E '
            '-R 1 -N 2 chassis power status 2>/dev/null || true'
        )
        r = subprocess.run(
            ["ssh", "-o", "ConnectTimeout=4", "-o", "BatchMode=yes", HOSTS["gpu2"]["ssh"], "sh -s"], input=cmd,
            capture_output=True, text=True, timeout=10,
        )
        lines = [ln.strip() for ln in r.stdout.splitlines() if ln.strip()]
        if lines:
            return " · ".join(lines)
    except Exception:
        pass
    return ""


def _miss(st: dict, error: str = "", bmc_note: str = "") -> None:
    """Keep the last sample during the first two failed probes. Caller holds state_lock."""
    now = time.time()
    failures = st.get("misses", 0) + 1
    st.update(misses=failures, last_attempt=now, error=error)
    if "bmc_note" in st:
        st["bmc_note"] = bmc_note
    if failures >= 3 or (st["online"] and not _fresh(st, now)):
        st.update(online=False, rtt_ms=None)
        if "gpus" in st:
            st["gpus"] = []


def poll_node_loop(meta: dict) -> None:
    nid = meta["id"]
    ssh_host = HOSTS[nid]["ssh"]
    while True:
        t0 = time.monotonic()
        try:
            r = subprocess.run(
                [
                    "ssh",
                    "-o", "ConnectTimeout=4",
                    "-o", "ServerAliveInterval=3",
                    "-o", "ServerAliveCountMax=1",
                    "-o", "BatchMode=yes",
                    ssh_host,
                    REMOTE_SCRIPT,
                ],
                capture_output=True, text=True, timeout=12,
            )
            rtt_ms = round((time.monotonic() - t0) * 1000.0, 1)
            if r.returncode == 0 and r.stdout.strip():
                payload = json.loads(r.stdout.strip().splitlines()[-1])
                now = time.time()

                # Compute CPU % and NIC Mbps from previous counters
                cpu_pct = 0.0
                prev = prev_counters.get(nid, {})
                if payload.get("cpu_raw") and prev.get("cpu_raw"):
                    dt_tot = payload["cpu_raw"][0] - prev["cpu_raw"][0]
                    dt_idle = payload["cpu_raw"][1] - prev["cpu_raw"][1]
                    if dt_tot > 0:
                        cpu_pct = round(max(0.0, min(100.0, (1.0 - dt_idle / dt_tot) * 100.0)), 1)

                dt = now - prev.get("ts", 0)
                prev_nics = prev.get("nics", {})
                new_nics_map = {}
                for nic in payload.get("nics", []):
                    dev = nic["dev"]
                    new_nics_map[dev] = (nic["rx"], nic["tx"])
                    if dev in prev_nics and 0.5 < dt < 60:
                        prx, ptx = prev_nics[dev]
                        nic["rx_mbps"] = round(max(0, nic["rx"] - prx) * 8 / dt / 1e6, 2)
                        nic["tx_mbps"] = round(max(0, nic["tx"] - ptx) * 8 / dt / 1e6, 2)
                    else:
                        nic["rx_mbps"] = 0.0
                        nic["tx_mbps"] = 0.0

                pkg = payload.get("pkg_uj", {})
                old_pkg = prev.get("pkg_uj", {})
                package_w = None
                if pkg and pkg.keys() == old_pkg.keys() and 0.5 < dt < 60 and all(pkg[k] >= old_pkg[k] for k in pkg):
                    package_w = round(sum(pkg[k] - old_pkg[k] for k in pkg) / dt / 1e6, 1)

                prev_counters[nid] = {
                    "pkg_uj": pkg,
                    "ts": now,
                    "cpu_raw": payload.get("cpu_raw"),
                    "nics": new_nics_map,
                }

                with state_lock:
                    st = node_states[nid]
                    st.update({
                        "online": True,
                        "misses": 0,
                        "last_attempt": now,
                        "rtt_ms": rtt_ms,
                        "error": "",
                        "updated_at": now,
                        "cpu_pct": cpu_pct,
                        "system_power_w": payload.get("system_power_w"),
                        "package_w": package_w,
                        "load": payload.get("load", [0, 0, 0]),
                        "mem_used_gib": payload.get("mem_used_gib", 0.0),
                        "mem_total_gib": payload.get("mem_total_gib", 0.0),
                        "mem_pct": payload.get("mem_pct", 0.0),
                        "uptime_s": payload.get("uptime_s", 0),
                        "kernel": payload.get("kernel", ""),
                        "bios": payload.get("bios", ""),
                        "numa_nodes": payload.get("numa_nodes", 0),
                        "disks": payload.get("disks", []),
                        "nics": payload.get("nics", []),
                        "ib": payload.get("ib", []),
                        "layout": payload.get("layout", {}),
                        "_dac": payload.get("_dac", {}),
                        "gpus": payload.get("gpus", []),
                        "peermem": payload.get("peermem", False),
                        "has_default_route": payload.get("has_default_route", False),
                        "edac": payload.get("edac", {"ce": 0, "ue": 0}),
                        "bmc_note": "",
                    })
            else:
                err = (r.stderr or r.stdout or f"exit {r.returncode}").strip().splitlines()[-1][:120]
                bmc_note = _probe_gpu1_bmc() if nid == "gpu1" else ""
                with state_lock:
                    _miss(node_states[nid], err, bmc_note)
        except Exception as exc:
            bmc_note = _probe_gpu1_bmc() if nid == "gpu1" else ""
            with state_lock:
                _miss(node_states[nid], str(exc)[:120], bmc_note)

        elapsed = time.monotonic() - t0
        time.sleep(max(1.0, POLL_INTERVAL_S - elapsed))


def poll_router_loop() -> None:
    while True:
        t0 = time.monotonic()
        try:
            r = subprocess.run(
                [
                    "ssh",
                    "-o", "ConnectTimeout=4",
                    "-o", "BatchMode=yes",
                    HOSTS["router"]["ssh"],
                    "/system resource print",
                ],
                capture_output=True, text=True, timeout=10,
            )
            rtt_ms = round((time.monotonic() - t0) * 1000.0, 1)
            if r.returncode == 0 and "uptime:" in r.stdout:
                kv = {}
                for ln in r.stdout.splitlines():
                    if ":" in ln:
                        k, v = ln.split(":", 1)
                        kv[k.strip()] = v.strip()
                now = time.time()
                with state_lock:
                    router_state.update({
                        "online": True,
                        "misses": 0,
                        "last_attempt": now,
                        "rtt_ms": rtt_ms,
                        "uptime": kv.get("uptime", ""),
                        "version": kv.get("version", ""),
                        "cpu_load": kv.get("cpu-load", ""),
                        "free_mem": kv.get("free-memory", ""),
                        "total_mem": kv.get("total-memory", ""),
                        "updated_at": time.time(),
                    })
            else:
                with state_lock:
                    _miss(router_state)
        except Exception:
            with state_lock:
                _miss(router_state)
        time.sleep(10.0)


def _fresh(st: dict, now: float) -> bool:
    return st["online"] and now - st["updated_at"] < 45


def gpu_sample(gpus):
    if not gpus:
        return {"gpu_count": 0}
    return {
        "gpu_count": len(gpus),
        "gpu_util": round(sum(g["util"] for g in gpus) / len(gpus), 1),
        "power_w": round(sum(g["power"] for g in gpus), 1),
        "vram_gib": round(sum(g["mem_used"] for g in gpus) / 1024, 1),
        "max_temp": max(g["temp"] for g in gpus),
    }


def _mib(value):
    match = re.fullmatch(r"([0-9.]+)\s*(KiB|MiB|GiB|B)", str(value).strip())
    if match:
        return float(match[1]) * {"B": 1/1048576, "KiB": 1/1024, "MiB": 1, "GiB": 1024}[match[2]]


def device_sample(node):
    result = {"rtt_ms": node.get("rtt_ms")}
    if node.get("misses"):
        result["delayed"] = True
    if "cpu_load" in node:
        cpu = str(node.get("cpu_load")).strip().rstrip("%")
        if re.fullmatch(r"\d+(?:\.\d+)?", cpu):
            result["cpu"] = float(cpu)
        free, total = _mib(node.get("free_mem")), _mib(node.get("total_mem"))
        if total and free is not None:
            result.update(ram=round(100*(1-free/total), 1), free_mib=round(free, 1))
        return result
    result.update(cpu=node["cpu_pct"], ram=node["mem_pct"])
    nics = [n for n in node.get("nics", []) if n.get("state") == "up"]
    if nics:
        for metric in ("rx_mbps", "tx_mbps"):
            result[metric] = round(sum(n[metric] for n in nics), 2)
    if node.get("has_gpu"):
        result.update(gpu_sample(node["gpus"]))
    return result


def history_point(ts, servers, router):
    devices = {n["id"]: device_sample(n) for n in servers}
    if router:
        devices["router"] = device_sample(router)
    gpu_nodes = [n for n in servers if n.get("has_gpu")]
    cards = [card for n in gpu_nodes for card in n["gpus"]]
    return {
        "ts": int(ts), "devices": devices,
        "delayed": any(n.get("misses") for n in gpu_nodes),
        "power_w": 0, "gpu_util": 0, "vram_gib": 0, "max_temp": 0,
        **gpu_sample(cards),
    }


def history_loop() -> None:
    while True:
        time.sleep(POLL_INTERVAL_S)
        with state_lock:
            now = time.time()
            live = [st for st in node_states.values() if _fresh(st, now)]
            router = router_state if _fresh(router_state, now) else None
            history.append(history_point(now, live, router))


def confirmed_dacs(nodes: list[dict]) -> dict:
    """Only accept a unique reciprocal match on the known point-to-point NICs."""
    active = {n["id"]: n["_dac"] for n in nodes
              if n.get("online") and not n.get("misses") and n.get("_dac")}
    pairs = []
    for gid in ("gpu1", "gpu2"):
        for dev, g in active.get(gid, {}).items():
            for peer, a in active.get("agent", {}).items():
                if set(g["seen"]) == {a["self"]} and set(a["seen"]) == {g["self"]}:
                    pairs.append((gid, dev, peer))
    return {gid: dict(dev=dev, agent=peer) for gid, dev, peer in pairs
            if sum(gid == g or peer == p for g, _, p in pairs) == 1}


def build_snapshot() -> dict:
    with state_lock:
        nodes = [dict(node_states[m["id"]]) for m in NODES_META]
        router = dict(router_state)
        hist = list(history)

    # Never send SSH connection diagnostics, credentials or raw serials to the browser.
    for node in nodes:
        node.pop("error", None)
        serial = str(HOSTS.get(node["id"], {}).get("sn", ""))
        node["sn"] = "••••" + serial[-4:] if len(serial) > 4 else "—"

    # A blocked poller must not present an old sample as fresh.
    now = time.time()
    for item in [*nodes, router]:
        if item["online"] and not _fresh(item, now):
            item.update(online=False, rtt_ms=None, misses=max(3, item.get("misses", 0)))
            if "gpus" in item:
                item["gpus"] = []
    dacs = confirmed_dacs(nodes)
    for node in nodes:
        node.pop("_dac", None)
    online_nodes = sum(1 for n in nodes if n["online"])
    all_gpus = [g for n in nodes if n["online"] for g in n["gpus"]]
    tot_vram_used = round(sum(g["mem_used"] for g in all_gpus) / 1024.0, 1)
    tot_vram_cap = round(sum(g["mem_total"] for g in all_gpus) / 1024.0, 1)
    tot_power = round(sum(g["power"] for g in all_gpus), 1)
    max_temp = max((g["temp"] for g in all_gpus), default=0)
    avg_util = round(sum(g["util"] for g in all_gpus) / len(all_gpus), 1) if all_gpus else 0.0

    ib_active = 0
    ib_total = 0
    for n in nodes:
        if n["online"] and n["has_gpu"]:
            for p in n.get("ib", []):
                ib_total += 1
                if "ACTIVE" in p.get("state", "").upper():
                    ib_active += 1

    return {
        "ts": int(time.time()),
        "summary": {
            "online_nodes": online_nodes,
            "total_nodes": len(nodes),
            "online_gpus": len(all_gpus),
            "total_gpus": 16,
            "vram_used_gib": tot_vram_used,
            "vram_total_gib": tot_vram_cap,
            "gpu_power_w": tot_power,
            "max_temp_c": max_temp,
            "avg_gpu_util": avg_util,
            "ib_active": ib_active,
            "ib_total": ib_total,
        },
        "nodes": nodes,
        "dac_peers": dacs,
        "router": router,
        "history": hist,
    }


class Handler(BaseHTTPRequestHandler):
    snapshot = staticmethod(build_snapshot)

    def log_message(self, fmt: str, *args) -> None:
        return

    def _send(self, code: int, body: bytes, ctype: str) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        path = urlsplit(self.path).path
        if path in ("/", "/index.html"):
            try:
                with open(INDEX_PATH, "rb") as f:
                    self._send(200, f.read(), "text/html; charset=utf-8")
            except OSError as exc:
                self._send(500, f"index error: {exc}".encode(), "text/plain")
        elif path == "/api/status":
            data = json.dumps(self.snapshot(), ensure_ascii=False).encode("utf-8")
            self._send(200, data, "application/json; charset=utf-8")
        elif path == "/health":
            self._send(200, b'{"ok":true}', "application/json")
        elif path.startswith("/vendor/"):
            rel = os.path.normpath(path[len("/vendor/"):]).lstrip("/")
            base = os.path.realpath(os.path.join(HERE, "vendor", "node_modules"))
            full = os.path.realpath(os.path.join(base, rel))
            if full.startswith(base + os.sep) and os.path.isfile(full):
                ctype = "application/javascript; charset=utf-8" if full.endswith((".js", ".mjs")) else "application/octet-stream"
                try:
                    with open(full, "rb") as f:
                        body = f.read()
                    self.send_response(200)
                    self.send_header("Content-Type", ctype)
                    self.send_header("Content-Length", str(len(body)))
                    self.send_header("Cache-Control", "public, max-age=86400")
                    self.end_headers()
                    self.wfile.write(body)
                except OSError:
                    self._send(500, b"read error", "text/plain")
            else:
                self._send(404, b"Not Found", "text/plain")
        else:
            self._send(404, b"Not Found", "text/plain")


def main() -> None:
    parser = argparse.ArgumentParser(description="EdgePod read-only dashboard")
    parser.add_argument("--demo", action="store_true", help="Generate local samples without SSH or BMC")
    parser.add_argument("--config", type=Path, default=CONFIG / "hosts.json")
    args = parser.parse_args()
    _init_states()
    if args.demo:
        from demo import snapshot
        Handler.snapshot = staticmethod(lambda: snapshot(NODES_META))
    else:
        if not args.config.is_file():
            parser.error("Set up the host inventory or use --demo for a local preview")
        HOSTS.update(json.loads(args.config.read_text()))
        for key in [m["id"] for m in NODES_META] + ["router"]:
            alias = HOSTS.get(key, {}).get("ssh", "")
            if not alias or alias.startswith("-") or any(c.isspace() for c in alias):
                parser.error(f"Missing or invalid SSH alias for {key}")
        for meta in NODES_META:
            threading.Thread(target=poll_node_loop, args=(meta,), daemon=True).start()
        threading.Thread(target=poll_router_loop, daemon=True).start()
        threading.Thread(target=history_loop, daemon=True).start()

    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"pro6000-panel listening on http://{HOST}:{PORT}", flush=True)
    srv.serve_forever()


if __name__ == "__main__":
    main()
