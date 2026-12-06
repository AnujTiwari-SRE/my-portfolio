#!/usr/bin/env python3
"""Repair 51: update the two older test assertions that pinned the browser
icon to the Ciago logo PNG. Repair 51 (user-approved, 2026-12-06) gives the
Ciago Browser its own icon (icons/ciago-browser-icon.svg); the Ciago logo
stays the OS/launcher icon everywhere else (favicon, boot splash, lock
screen, taskbar Start button, preload, og:image — those assertions are
untouched and still pass).

Run: python3 scripts/polish_repair51_tests47.py
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent


def main():
    p = ROOT / 'tests/test.js'
    s = p.read_text()

    # Step 5 test: 'the four apps are registered in AG_APPS + route + icons'.
    old1 = ('    assert.ok(js.includes("browser:\'icons/ciago-os-logo.png\'"), '
            "'the browser icon is the Ciago logo, the same asset as the OS launcher');")
    new1 = ('    assert.ok(js.includes("browser:\'icons/ciago-browser-icon.svg\'"), '
            "'the browser has its own icon since Repair 51 (the Ciago logo stays the OS/launcher icon)');")
    assert s.count(old1) == 1, 'Step 5 browser-icon anchor not found exactly once'
    s = s.replace(old1, new1)

    # Repair 47 test 7: name + assertion both named the Ciago logo icon.
    old_name = ("  test('7. the browser has the Aero layout (sidebar, tab bar, bookmarks bar, start page) and the Ciago logo icon', () => {")
    new_name = ("  test('7. the browser has the Aero layout (sidebar, tab bar, bookmarks bar, start page) and its own Ciago Browser icon', () => {")
    assert s.count(old_name) == 1, 'Repair 47 test-7 name anchor not found exactly once'
    s = s.replace(old_name, new_name)
    old2 = ('    assert.ok(js.includes("browser:\'icons/ciago-os-logo.png\'"), '
            "'the browser icon is the Ciago logo (same asset as the OS launcher)');")
    new2 = ('    assert.ok(js.includes("browser:\'icons/ciago-browser-icon.svg\'"), '
            "'the browser icon is its own blue-C SVG since Repair 51 (the Ciago logo stays the OS/launcher icon)');")
    assert s.count(old2) == 1, 'Repair 47 test-7 assertion anchor not found exactly once'
    s = s.replace(old2, new2)

    p.write_text(s)
    print('  tests/test.js patched: 2 older browser-icon assertions -> the new Repair 51 icon')


if __name__ == '__main__':
    main()
