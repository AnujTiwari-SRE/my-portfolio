import re

# System Monitor -> Windows Task Manager style + Calendar -> macOS style
# (user, 2026-12-03 01:05 IST). Replaces the whole openCalendar and
# openMonitor function bodies with the new implementations in
# scripts/new_calendar.js and scripts/new_monitor.js, swaps the old
# .cal-table/.cal-day/.spark CSS for the new .tm-*/.macal-* rules,
# and adds tests pinning the new behaviour.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

# --- openCalendar: from its definition to the System Monitor comment ---
cal_start = js.index("function openCalendar(){")
cal_end = js.index("/* --- System Monitor (demo values, labelled honestly) --- */")
assert cal_start > 0 and cal_end > cal_start, "openCalendar span not found"
new_cal = open("scripts/new_calendar.js", encoding="utf-8").read().rstrip() + "\n"
js = js[:cal_start] + new_cal + js[cal_end:]
print("openCalendar replaced")

# --- openMonitor: from its comment to the File Search comment ---
mon_start = js.index("/* --- System Monitor (demo values, labelled honestly) --- */")
mon_end = js.index("/* --- File Search (dedicated app, beyond Ctrl+K) --- */")
assert mon_start > 0 and mon_end > mon_start, "openMonitor span not found"
new_mon = open("scripts/new_monitor.js", encoding="utf-8").read().rstrip() + "\n"
js = js[:mon_start] + new_mon + js[mon_end:]
print("openMonitor replaced")

open(js_path, "w", encoding="utf-8").write(js)

# --- CSS: drop the dead old rules, append the new ones ---
css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
for block in [
    ".cal-table{width:100%;border-collapse:collapse;text-align:center}\n",
    ".cal-table th{color:var(--green2);padding:6px}\n",
    ".cal-table td{padding:2px;border:0}\n",
    ".cal-day{width:100%;padding:8px 0;background:var(--panel2);border:1px solid var(--border);color:var(--text);border-radius:6px;cursor:pointer}\n",
    ".cal-day:hover{border-color:var(--green)}\n",
    ".cal-day.today{background:var(--green);color:#00150a;font-weight:700}\n",
    ".spark{display:flex;align-items:flex-end;gap:2px;height:60px;background:var(--panel2);border:1px solid var(--border);border-radius:6px;padding:6px;margin-bottom:12px}\n",
    ".spark i{flex:1;background:var(--green2);opacity:.7;border-radius:2px 2px 0 0;min-height:4px}\n",
]:
    assert css.count(block) == 1, "dead CSS block not found: " + block[:40]
    css = css.replace(block, "")
print("dead .cal-table/.cal-day/.spark CSS removed")
css = css.rstrip() + "\n" + open("scripts/new_taskman_calendar.css", encoding="utf-8").read()
open(css_path, "w", encoding="utf-8").write(css)
print("new Task Manager + macOS Calendar CSS appended")

# --- tests ---
t_path = "tests/test.js"
t = open(t_path, encoding="utf-8").read()
anchor = "  test('Bell + widgets repair: bell glyph exists; recovery cannot stick widgets off (user, 2026-12-03 01:08 IST)', () => {"
assert t.count(anchor) == 1, "TM/calendar test anchor not found"
t = t.replace(anchor, """  test('System Monitor is Windows Task Manager style: tabs, canvas graph, sortable processes, End task (user, 2026-12-03 01:05 IST)', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('tm-nav-btn') && js.includes("data-tab=\\"processes\\"") && js.includes("data-tab=\\"performance\\"") && js.includes("data-tab=\\"services\\""), 'left nav rail has Processes, Performance, Services tabs');
    assert.ok(js.includes('<canvas id="tm-canvas">'), 'the history graph is a canvas line chart, not chunky bars');
    assert.ok(js.includes("tm-tip"), 'hovering the graph shows a value tooltip');
    assert.ok(js.includes('data-sort="name"') && js.includes('data-sort="cpu"') && js.includes('data-sort="mem"'), 'process columns sort by Name, CPU, Memory');
    assert.ok(js.includes('id="tm-q"'), 'processes are searchable');
    assert.ok(js.includes("closeWin(id)") && js.includes('id="tm-end"'), 'End task really closes the selected window');
    assert.ok(js.includes("selId==='monitor'"), 'End task cannot end the System Monitor itself');
    assert.ok(js.includes('cpuHist.length>60'), 'the graph keeps 60 seconds of history');
    assert.ok(!js.includes('mon-spark'), 'the chunky bar history is gone');
    assert.ok(!css.includes('.spark{'), 'the dead spark CSS is gone');
    assert.ok(css.includes('.tm-table tbody tr.sel'), 'the selected process row is highlighted');
  });
  test('Calendar is macOS style: sidebar, red today, Month/Week views, no invented events (user, 2026-12-03 01:05 IST)', () => {
    const js = read('js/app.js');
    const css = read('css/styles.css');
    assert.ok(js.includes('macal-side') && js.includes('Calendars'), 'macOS-style sidebar lists Calendars');
    assert.ok(js.includes("data-v=\\"month\\"") && js.includes("data-v=\\"week\\""), 'Month and Week views');
    assert.ok(js.includes('macal-num') && js.includes("' today'"), 'today gets the red-circle treatment');
    assert.ok(css.includes('.macal-num.today{background:#FF3B30'), 'today is a red circle with white text');
    assert.ok(js.includes('No events'), 'no events are invented — the calendar honestly says none are stored');
    assert.ok(js.includes("other?' other':'"), 'adjacent-month days show dimmed');
    assert.ok(!js.includes('cal-table'), 'the old plain-table calendar is gone');
    assert.ok(!css.includes('.cal-day{'), 'the dead old calendar CSS is gone');
    assert.ok(css.includes('.wg-cal .today{background:#FF3B30'), 'the desktop calendar widget matches with a red today circle');
  });
""" + anchor)
open(t_path, "w", encoding="utf-8").write(t)
print("TM + Calendar tests added")
