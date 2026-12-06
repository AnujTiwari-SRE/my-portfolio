#!/usr/bin/env python3
"""Build 3 patch 4: update deploy-label pins in the 5 runtime harnesses."""
import pathlib

ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")
FILES = {
    "scripts/check_browser_proxy_mode_runtime.js": (5, 1),
    "scripts/check_build2_runtime.js": (5, 1),
    "scripts/check_repair46r_runtime.js": (1, 1),
    "scripts/check_repair51_runtime.js": (5, 4),
    "scripts/check_repair52_runtime.js": (6, 1),
}
for rel, (want_fix, want_run) in FILES.items():
    p = ROOT / rel
    src = p.read_text()
    got_fix = src.count("Browser fix 10")
    got_run = src.count("47676677422")
    assert got_fix == want_fix, f"{rel}: Browser fix 10 expected {want_fix}, got {got_fix}"
    assert got_run == want_run, f"{rel}: run expected {want_run}, got {got_run}"
    src = src.replace("Browser fix 10", "Build 3 NVIDIA Chat")
    src = src.replace("47676677422", "47679826742")
    p.write_text(src)
    print(f"{rel}: labels updated")
print("harness labels patched")
