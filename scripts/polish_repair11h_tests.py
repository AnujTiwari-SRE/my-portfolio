#!/usr/bin/env python3
"""Append the Repair 11h describe to tests/test.js."""
APPEND = """
describe('Repair round 11h (browser check, 2026-12-04 01:33-01:36 IST): clicking the dock search box collapses the dock', () => {
  test('clicking the search box (or the header) does not toggle the dock shut', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("if(!e.target.closest('.sd-item')&&!e.target.closest('#sd-search')&&!e.target.closest('.sd-head')) sd.classList.toggle('open');"), 'the dock click toggle ignores the search box and the header');
    assert.ok(js.includes("sd.addEventListener('mouseenter',()=>sd.classList.add('open'))"), 'hover still opens the dock');
  });
});
"""
s = open("tests/test.js").read()
assert "Repair round 11h" not in s, "Repair 11h describe already appended"
open("tests/test.js", "w").write(s.rstrip() + "\n" + APPEND)
print("appended Repair 11h describe")
