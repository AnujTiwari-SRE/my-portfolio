#!/usr/bin/env python3
"""CodeMirror 6 editor rebuild (Build 2 engine replacement).
- Replaces the hand-rolled editor section in js/app.js (CODE_LANGS through
  openCodeEditor) with scripts/code_editor_cm6_src.js — the textarea-over-
  highlighted-<pre> engine (codeHighlight/codeHiCLine/...) is deleted, so
  the class="cd-type"> glitch cannot recur; CodeMirror owns rendering
  and the caret.
- Adds the vendored bundle script tag to index.html.
- Replaces the old editor CSS (gutter/textarea/minimap/cd-* tokens) with
  CodeMirror + toolbar + output-panel styles.
- Bumps the deploy labels to Build 2 / run 47629134651.
Idempotent: every step SKIPs when already applied.
Run: python3 scripts/polish_cm6_editor.py
"""
import io, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def read(p):
    with io.open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()

def write(p, s):
    with io.open(os.path.join(ROOT, p), 'w', encoding='utf-8') as f:
        f.write(s)

# ---------- 1. js/app.js: splice the new editor section ----------
js = read('js/app.js')
src = read('scripts/code_editor_cm6_src.js')
start_marker = "const CODE_LANGS={js:'JavaScript'"
end_marker = "\nfunction openTerminal(){"
a = js.find(start_marker)
b = js.find(end_marker)
assert a != -1, 'CODE_LANGS marker missing'
assert b != -1 and b > a, 'openTerminal marker missing'
old_span = js[a:b]
if 'function codeHighlight(' not in old_span and 'codeRunJSSource' in old_span and 'window.CM6' in old_span:
    print('SKIP js/app.js editor splice (already applied)')
else:
    assert 'function codeHighlight(' in old_span, 'expected the old highlighter in the replaced span'
    assert "function openCodeEditor()" in old_span, 'expected openCodeEditor in the replaced span'
    assert 'codeHiCLine' in old_span, 'expected codeHiCLine in the replaced span'
    js = js[:a] + src.rstrip('\n') + js[b:]
    write('js/app.js', js)
    print('OK js/app.js editor splice: replaced %d chars with the CodeMirror 6 editor' % len(old_span))

# ---------- 2. index.html: bundle script tag before js/app.js ----------
html = read('index.html')
tag = '<script src="vendor/codemirror-6.bundle.js"></script>'
if tag in html:
    print('SKIP index.html bundle tag (already present)')
else:
    assert '<script src="js/app.js?v=27"></script>' in html, 'app.js script tag missing'
    html = html.replace('<script src="js/app.js?v=27"></script>', tag + '\n<script src="js/app.js?v=27"></script>', 1)
    write('index.html', html)
    print('OK index.html bundle tag added')

# ---------- 3. css/styles.css: replace the old editor styles ----------
css = read('css/styles.css')
old_ed = """.code-edrow{flex:1;min-height:0;display:flex}
.code-editor{flex:1;min-width:0;display:flex;min-height:0}
.code-gutter{flex:none;width:46px;padding:10px 6px 10px 0;text-align:right;color:#858585;background:#1E1E1E;font:13px/18px Consolas,'Courier New',monospace;white-space:pre;overflow:hidden;user-select:none}
.code-ed-wrap{position:relative;flex:1;min-width:0;overflow:hidden}
.code-hl,.code-q{margin:0;padding:10px 12px;font:13px/18px Consolas,'Courier New',monospace;white-space:pre;tab-size:2}
.code-hl{position:absolute;inset:0;overflow:hidden;color:#D4D4D4}
.code-q{position:absolute;inset:0;width:100%;height:100%;box-sizing:border-box;background:transparent;color:transparent;caret-color:#FFFFFF;border:0;outline:0;resize:none;overflow:auto}
.code-q::selection{background:rgba(38,79,120,.6)}
.code-q:disabled{color:#858585}
.code-mm{flex:none;width:88px;overflow:hidden;position:relative;background:#1E1E1E;border-left:1px solid #2D2D2D;cursor:pointer}
.code-mm pre{margin:0;padding:2px 4px;font:2px/3px Consolas,'Courier New',monospace;white-space:pre;color:#D4D4D4;pointer-events:none}
.code-wrap.no-mm .code-mm{display:none}
.code-term{flex:none;height:190px;display:none;flex-direction:column;background:#1E1E1E;border-top:1px solid #2D2D2D}
.code-term.open{display:flex}
.code-term-head{display:flex;align-items:center;gap:10px;padding:5px 12px;font-size:11px;letter-spacing:.06em;color:#BBBBBB;flex:none}
.code-term-hint{color:#6A6A6A;letter-spacing:0;text-transform:none}
.code-term-head button{margin-left:auto;background:none;border:0;color:#858585;font-size:15px;cursor:pointer;line-height:1}
.code-term-head button:hover{color:#FFFFFF}
.code-term-out{flex:1;overflow-y:auto;font:12px/1.5 Consolas,'Courier New',monospace;color:#CCCCCC;padding:4px 12px;white-space:pre-wrap;word-break:break-word}
.code-term-line{display:flex;align-items:center;gap:6px;padding:5px 12px;flex:none}
.code-term-prompt{color:#2ECC71;font:12px Consolas,'Courier New',monospace;white-space:nowrap}
.code-term-in{flex:1;background:none;border:0;outline:0;color:#FFFFFF;font:12px Consolas,'Courier New',monospace;min-width:0}
"""
new_ed = """.code-edrow{flex:1;min-height:0;display:flex}
.code-cm{flex:1;min-width:0;min-height:0;overflow:hidden;text-align:left}
.code-cm .cm-editor{height:100%;outline:0}
.code-cm .cm-scroller{font-family:Consolas,'Courier New',monospace}
.code-toolbar{flex:none;display:flex;align-items:center;gap:4px;padding:3px 8px;background:#252526;border-bottom:1px solid #2D2D2D}
.code-tb{background:none;border:1px solid transparent;color:#CCCCCC;font-size:11px;padding:3px 8px;border-radius:4px;cursor:pointer}
.code-tb:hover{background:#2D2D2D;color:#FFFFFF}
.code-tb.on{background:#094771;color:#FFFFFF;border-color:#007ACC}
.code-tb-run{color:#4EC9B0}
.code-tb-sep{width:1px;height:16px;background:#3C3C3C;margin:0 4px;flex:none}
.code-tb-font{font-size:11px;color:#858585;min-width:34px;text-align:center}
.code-panel{flex:none;height:190px;display:none;flex-direction:column;background:#1E1E1E;border-top:1px solid #2D2D2D}
.code-panel.open{display:flex}
.code-panel-head{display:flex;align-items:center;gap:2px;padding:0 8px;font-size:11px;letter-spacing:.06em;color:#BBBBBB;flex:none;border-bottom:1px solid #2D2D2D}
.code-panel-tab{background:none;border:0;border-bottom:2px solid transparent;color:#858585;font-size:11px;letter-spacing:.06em;padding:6px 10px;cursor:pointer}
.code-panel-tab:hover{color:#FFFFFF}
.code-panel-tab.on{color:#FFFFFF;border-bottom-color:#007ACC}
.code-panel-head button{margin-left:auto;background:none;border:0;color:#858585;font-size:15px;cursor:pointer;line-height:1}
.code-panel-head button:hover{color:#FFFFFF}
.code-panel-pane{flex:1;min-height:0;display:flex;flex-direction:column}
.code-term-hint{color:#6A6A6A;letter-spacing:0;text-transform:none;margin-left:10px}
.code-term-out{flex:1;overflow-y:auto;font:12px/1.5 Consolas,'Courier New',monospace;color:#CCCCCC;padding:4px 12px;white-space:pre-wrap;word-break:break-word}
.code-term-line{display:flex;align-items:center;gap:6px;padding:5px 12px;flex:none}
.code-term-prompt{color:#2ECC71;font:12px Consolas,'Courier New',monospace;white-space:nowrap}
.code-term-in{flex:1;background:none;border:0;outline:0;color:#FFFFFF;font:12px Consolas,'Courier New',monospace;min-width:0}
.code-out-bar{flex:none;display:flex;align-items:center;gap:8px;padding:5px 12px}
.code-out{flex:1;overflow-y:auto;margin:0;font:12px/1.5 Consolas,'Courier New',monospace;color:#CCCCCC;padding:4px 12px;white-space:pre-wrap;word-break:break-word}
.code-side-tools{flex:none;display:flex;gap:6px;padding:0 10px 8px}
.code-file-act{flex:none;background:none;border:0;color:#858585;font-size:12px;line-height:1;padding:2px 4px;border-radius:3px;cursor:pointer;opacity:0}
.code-file:hover .code-file-act{opacity:1}
.code-file-act:hover{color:#FFFFFF;background:#094771}
.code-rename-in{flex:1;min-width:0;background:#3C3C3C;border:1px solid #007ACC;border-radius:3px;color:#FFFFFF;font-size:12px;padding:2px 4px;outline:none}
.code-tab-lang{font-size:10px;color:#569CD6;text-transform:uppercase;flex:none}
.code-settings label{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0;font-size:12px}
.code-settings select{background:#3C3C3C;border:1px solid #3C3C3C;border-radius:4px;color:#CCCCCC;font-size:12px;padding:4px 6px;outline:none}
.code-settings select:focus{border-color:#007ACC}
.code-set-chk{justify-content:flex-start!important}
.code-set-chk input{accent-color:#007ACC}
"""
if '.code-cm{' in css and '.code-panel{' in css and '.code-q{' not in css:
    print('SKIP css editor styles (already applied)')
else:
    assert old_ed in css, 'old editor CSS block not found verbatim'
    css = css.replace(old_ed, new_ed, 1)
    old_tokens = """/* VS Code Dark+ token colours */
.cd-kw{color:#569CD6}
.cd-str{color:#CE9178}
.cd-num{color:#B5CEA8}
.cd-com{color:#6A9955;font-style:italic}
.cd-fn{color:#DCDCAA}
.cd-type{color:#4EC9B0}
.cd-key{color:#9CDCFE}
.cd-tag{color:#569CD6}
.cd-attr{color:#9CDCFE}
.cd-sel{color:#D7BA7D}
.cd-prop{color:#9CDCFE}
"""
    assert old_tokens in css, 'old cd-* token CSS not found verbatim'
    css = css.replace(old_tokens, "/* CodeMirror 6 owns syntax colours now (Dark+ via the vendored bundle) */\n", 1)
    css = css.replace("  .code-mm{display:none}\n", "", 1)
    css = css.replace("  .code-term{height:150px}\n", "  .code-panel{height:150px}\n", 1)
    assert 'cd-type' not in css and 'code-q' not in css, 'old editor classes still in CSS'
    write('css/styles.css', css)
    print('OK css editor styles replaced (CodeMirror host, toolbar, panel, output)')

# ---------- 4. deploy labels: Repair 52 -> Build 2 ----------
js = read('js/app.js')
changed = 0
for old, new in [
    ('Latest deploy — Repair 52 is live', 'Latest deploy — Build 2 is live'),
    ('Last known deploy: <b>Repair 52</b>', 'Last known deploy: <b>Build 2</b>'),
    ('run 47626515665', 'run 47629134651'),
    ('actions/runs/47626515665', 'actions/runs/47629134651'),
]:
    n = js.count(old)
    if n:
        js = js.replace(old, new)
        changed += n
if changed:
    write('js/app.js', js)
    print('OK deploy labels bumped to Build 2 / 47629134651 (%d replacements)' % changed)
else:
    print('SKIP deploy labels (already Build 2)')
print('DONE polish_cm6_editor')
