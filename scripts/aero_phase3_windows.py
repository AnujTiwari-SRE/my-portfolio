import re

# User (2026-12-02 20:33 IST, screenshots): every app window should open
# at 80% like Files/About (monitor, readme, ...), the Calculator should
# look like the Windows Calculator, and the dock shows the "Notes"
# tooltip twice (custom tip + native title). Also: the guestbook.log
# white-grid tile in their screenshot is the pre-repair code — the
# repair is already live (run 46908843000 success), they need a reload.
#
# Kept small on purpose: Shutdown (420x240 dialog), on-screen Keyboard
# (520x280 utility) and Terminal (720x460, previously accepted) stay.

js_path = "js/app.js"
js = open(js_path, encoding="utf-8").read()

def rep(old, new, label):
    global js
    assert js.count(old) == 1, label + ": expected 1 occurrence, got %d" % js.count(old)
    js = js.replace(old, new)

# --- A. Every app window opens at the 80% default (drop fixed sizes) ---
for old, new, label in [
    ("openWindow('trash','Trash', '', 640, 420)", "openWindow('trash','Trash', '')", "trash"),
    ("openWindow('guestbook','guestbook.log — /var/log/guestbook.log','',620,460)", "openWindow('guestbook','guestbook.log — /var/log/guestbook.log','')", "guestbook"),
    ("openWindow('readme','README.txt', readmeHTML(), 620, 440)", "openWindow('readme','README.txt', readmeHTML())", "readme"),
    ("openWindow('projects','Projects — 8 + Open Source', '', 760, 500)", "openWindow('projects','Projects — 8 + Open Source', '')", "projects"),
    ("openWindow('proj-'+slug, p.name, '', 700, 500)", "openWindow('proj-'+slug, p.name, '')", "project"),
    ("openWindow('scheduler','Scheduler Playground — Ciago CNCP', '', 700, 500)", "openWindow('scheduler','Scheduler Playground — Ciago CNCP', '')", "scheduler"),
    ("openWindow('opensource','Open Source Contributions', '', 720, 500)", "openWindow('opensource','Open Source Contributions', '')", "opensource"),
    ("openWindow('company','Ciago Technologies', '', 680, 480)", "openWindow('company','Ciago Technologies', '')", "company"),
    ("View / Download PDF ↗</a>', 620, 420); }", "View / Download PDF ↗</a>'); }", "resume"),
    ("never stored beyond the queue.</p>', 600, 500);", "never stored beyond the queue.</p>');", "contact"),
    ("Reset progress / theme</button>', 480, 520);", "Reset progress / theme</button>');", "settings"),
    ("openWindow('notes','Notes','',680,460)", "openWindow('notes','Notes','')", "notes"),
    ("openWindow('calendar','Calendar','',520,480)", "openWindow('calendar','Calendar','')", "calendar"),
    ("openWindow('monitor','System Monitor','',620,500)", "openWindow('monitor','System Monitor','')", "monitor"),
    ("openWindow('filesearch','File Search','',600,480)", "openWindow('filesearch','File Search','')", "filesearch"),
    ("openWindow('music','Music Player','',560,460)", "openWindow('music','Music Player','')", "music"),
]:
    rep(old, new, label)
print("16 windows back to the 80% default")

# --- B. Calculator, Windows-like: compact window, display + grid only,
#     buttons stretch to fill so the bottom row is never cut off ---
old_calc = "function calcHTML(){ return '<h3>'+icon('calculator')+' Calculator</h3><p class=\"muted\">Works offline in your browser. Keyboard: type digits/operators, Enter = , Backspace deletes, Esc clears.</p><input id=\"calc-display\" value=\"0\" aria-label=\"Calculator display\" style=\"font-size:20px;text-align:right\">"
new_calc = "function calcHTML(){ return '<input id=\"calc-display\" value=\"0\" aria-label=\"Calculator display\" title=\"Keyboard: type digits/operators, Enter = , Backspace deletes, Esc clears\">"
rep(old_calc, new_calc, "calcHTML")
rep("  const win=openWindow('calc','Calculator','',420,440);\n  const b=win.querySelector('.win-body'); b.innerHTML=calcHTML();",
    "  const win=openWindow('calc','Calculator','',340,540);\n  const b=win.querySelector('.win-body'); b.classList.add('calc-body'); b.innerHTML=calcHTML();",
    "openCalculator")
print("calculator: Windows-like 340x540, display + grid")

# --- C. Dock tooltip shows once: drop the native title, the custom tip
#     reads aria-label instead ---
rep("title=\"'+l+'\"", "aria-label=\"'+l+'\"", "dock title")
rep("title=\"Show Applications\"", "aria-label=\"Show Applications\"", "apps button title")
rep("tip.textContent=b.title;", "tip.textContent=b.getAttribute('aria-label')||'';", "tip text")
print("dock tooltip: aria-label only, no native title")

open(js_path, "w", encoding="utf-8").write(js)

# --- D. CSS: calculator body is a flex column, grid stretches ---
css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()
anchor = ".calc-grid button.calc-eq{background:var(--green);color:#00150a;font-weight:700}"
assert css.count(anchor) == 1, "calc-eq CSS anchor not found"
css = css.replace(anchor, anchor + """
.calc-body{display:flex;flex-direction:column}
.calc-body #calc-display{background:transparent;border:0;outline:none;color:var(--text);font-size:30px;text-align:right;padding:6px 2px;margin-bottom:12px}
.calc-body .calc-grid{flex:1;grid-auto-rows:1fr;margin-top:0}
.calc-body .calc-grid button{padding:0;font-size:18px;border-radius:8px}""")
open(css_path, "w", encoding="utf-8").write(css)
print("css patched")
