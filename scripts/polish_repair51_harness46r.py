#!/usr/bin/env python3
"""Repair 51: bump the pinned deploy-run assertion in the Repair 46 revised
runtime harness from Repair 49 / 47556781612 to Repair 50 / 47607503952.

Run: python3 scripts/polish_repair51_harness46r.py
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent


def main():
    p = ROOT / 'scripts/check_repair46r_runtime.js'
    s = p.read_text()
    old = ("ok(hub.indexOf('47556781612') !== -1, 'CI/CD names the real last deploy run (Repair 49)');")
    new = ("ok(hub.indexOf('47607503952') !== -1, 'CI/CD names the real last deploy run (Repair 50)');")
    assert s.count(old) == 1, 'harness anchor not found exactly once'
    s = s.replace(old, new)
    assert '47556781612' not in s, 'old run number still present in check_repair46r_runtime.js'
    p.write_text(s)
    print('  scripts/check_repair46r_runtime.js patched: run assertion -> Repair 50 / 47607503952')


if __name__ == '__main__':
    main()
