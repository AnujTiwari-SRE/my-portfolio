#!/usr/bin/env python3
"""Repair 51 tests: bump the pinned deploy-run assertions from
Repair 49 / 47556781612 to Repair 50 / 47607503952, and append a
describe('Repair 51 — …') block asserting the 5 new app icons.

Run: python3 scripts/polish_repair51_tests.py
"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

BLOCK = """
describe('Repair 51 — the 5 new user-supplied app icons (SVG)', () => {
  const js = read('js/app.js');
  test('1. APP_ICON_IMG points the 5 apps at their new SVG icons', () => {
    assert.ok(js.includes("dbstudio:'icons/db-studio-icon.svg'"), 'DB Studio uses the new D-shaped SVG icon (Repair 51)');
    assert.ok(js.includes("projecthub:'icons/project-hub-icon.svg'"), 'Project Hub uses the new orange hub SVG icon (Repair 51)');
    assert.ok(js.includes("browser:'icons/ciago-browser-icon.svg'"), 'Ciago Browser uses the new blue-C SVG icon (Repair 51)');
    assert.ok(js.includes("settings:'icons/ciago-settings-icon.svg'"), 'Settings uses the new gear SVG icon (Repair 51)');
    assert.ok(js.includes("scheduler:'icons/scheduler-playground-icon.svg'"), 'Scheduler Playground uses the new arcs SVG icon (Repair 51)');
  });
  test('2. the 5 SVG files exist under public/icons/ and the browser no longer uses the Ciago logo', () => {
    assert.ok(exists('public/icons/db-studio-icon.svg'), 'public/icons/db-studio-icon.svg exists (Repair 51)');
    assert.ok(exists('public/icons/project-hub-icon.svg'), 'public/icons/project-hub-icon.svg exists (Repair 51)');
    assert.ok(exists('public/icons/ciago-browser-icon.svg'), 'public/icons/ciago-browser-icon.svg exists (Repair 51)');
    assert.ok(exists('public/icons/ciago-settings-icon.svg'), 'public/icons/ciago-settings-icon.svg exists (Repair 51)');
    assert.ok(exists('public/icons/scheduler-playground-icon.svg'), 'public/icons/scheduler-playground-icon.svg exists (Repair 51)');
    assert.ok(read('public/icons/db-studio-icon.svg').includes('viewBox="0 0 1024 1024"'), 'the DB Studio SVG is a 1024 viewBox icon (Repair 51)');
    assert.ok(!js.includes("browser:'icons/ciago-os-logo.png'"), 'the browser icon is no longer the Ciago logo PNG (Repair 51)');
    assert.ok(exists('public/icons/ciago-os-logo.png'), 'the Ciago logo file itself still exists — it stays the OS/launcher icon (Repair 51)');
  });
  test('3. the old gradient glyphs stay in the code as fallback', () => {
    assert.ok(js.includes("dbstudio:'chart'") && js.includes("projecthub:'hub'") && js.includes("settings:'gear'") && js.includes("scheduler:'gauge'"), 'AERO_GLYPH still lists the old glyphs as fallback (Repair 51)');
    assert.ok(js.includes("browser:'search'"), 'the browser glyph fallback is still present (Repair 51)');
  });
});
"""


def main():
    p = ROOT / 'tests/test.js'
    s = p.read_text()
    old1 = ("    assert.ok(js.includes('47556781612'), 'CI/CD names the real last deploy run (Repair 49)');")
    new1 = ("    assert.ok(js.includes('47607503952'), 'CI/CD names the real last deploy run (Repair 50)');")
    assert s.count(old1) == 1, 'run assertion 1 anchor not found exactly once'
    s = s.replace(old1, new1)
    old2 = ("    assert.ok(js.includes('https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47556781612'), 'the run link is the real GitHub Actions run');")
    new2 = ("    assert.ok(js.includes('https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47607503952'), 'the run link is the real GitHub Actions run');")
    assert s.count(old2) == 1, 'run assertion 2 anchor not found exactly once'
    s = s.replace(old2, new2)
    assert '47556781612' not in s, 'old run number still present in tests/test.js'
    assert 'Repair 51' not in s, 'Repair 51 block already present'
    if not s.endswith('\n'):
        s += '\n'
    s += BLOCK
    p.write_text(s)
    print('  tests/test.js patched: run assertions -> Repair 50 / 47607503952, Repair 51 block appended')


if __name__ == '__main__':
    main()
