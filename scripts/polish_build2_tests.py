#!/usr/bin/env python3
"""Build 2 — tests: bump the deploy-label assertions to Repair 52 and
append the Code editor describe block. Run: python3 scripts/polish_build2_tests.py."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TESTS = ROOT / "tests" / "test.js"
HARNESS46R = ROOT / "scripts" / "check_repair46r_runtime.js"

BLOCK = '''
describe('Build 2 — Code editor (VS Code-like) + new default taskbar', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  test('1. the Code app is registered in AG_APPS + route + icon + terminal command', () => {
    assert.ok(js.includes(`['Code','code','code']`), 'AG_APPS has the Code app');
    assert.ok(js.includes(`if(id==='code') return openCodeEditor();`), 'route opens the editor');
    assert.ok(js.includes("code:'icons/code-editor-icon.svg'"), 'the Code app uses the blue </> SVG icon');
    assert.ok(exists('public/icons/code-editor-icon.svg'), 'public/icons/code-editor-icon.svg exists (Build 2)');
    assert.ok(read('public/icons/code-editor-icon.svg').includes('viewBox="0 0 1024 1024"'), 'the Code SVG is a 1024 viewBox icon');
    assert.ok(js.includes("code:['#007ACC','#0F3A9E']") && js.includes("code:'code'"), 'AERO gradient + glyph exist as fallback');
    assert.ok(js.includes("case 'code': openCodeEditor();"), 'terminal command `code` opens the editor');
    assert.ok(js.includes("'control','browser','code','dbstudio'"), 'COMMANDS includes code');
    assert.ok(js.includes('function openCodeEditor()'), 'openCodeEditor exists');
  });
  test('2. the Explorer tree lists all 10 real projects with sample files', () => {
    const projects = readJson('data/projects.json');
    assert.strictEqual(projects.length, 10, '10 real projects');
    for (const p of projects) {
      assert.ok(js.includes(`'${p.slug}':{`), `CODE_SAMPLES has ${p.slug}`);
    }
    assert.ok(js.includes('function codeTreeHTML()') && js.includes('D.projects.map'), 'the tree is built from the real projects');
    assert.ok(js.includes('// sample code — demo file for the Ciago OS editor'), 'JS/Go/Rust samples are labelled as sample code');
    assert.ok(js.includes('# sample code — demo file for the Ciago OS editor'), 'Python/YAML samples are labelled as sample code');
    assert.ok(js.includes('<!-- sample code — demo file for the Ciago OS editor -->'), 'HTML samples are labelled as sample code');
    assert.ok(js.includes('/* sample code — demo file for the Ciago OS editor */'), 'CSS samples are labelled as sample code');
    assert.ok(js.includes(`"_note": "sample code — demo file for the Ciago OS editor"`), 'JSON samples carry the sample note (JSON has no comments)');
    assert.ok(js.includes("'doctor.py':") && js.includes("'main.go':") && js.includes("'src/main.rs':") && js.includes("'ciago.yaml':") && js.includes("'skill.json':") && js.includes("'src/App.css':") && js.includes("'public/index.html':") && js.includes("'deploy.yaml':"), 'sample files match the real project stacks (Python, Go, Rust, YAML, JSON, CSS, HTML)');
  });
  test('3. the editor renders tabs, breadcrumb, gutter, minimap, status bar, Dark+ colours', () => {
    assert.ok(js.includes('code-tabs') && js.includes('code-crumb') && js.includes('code-gutter') && js.includes('code-mm') && js.includes('code-status'), 'tabs, breadcrumb, gutter, minimap and status bar exist');
    assert.ok(js.includes('function codeHighlight('), 'the Dark+ highlighter exists');
    assert.ok(css.includes('.cd-kw{color:#569CD6}') && css.includes('.cd-str{color:#CE9178}') && css.includes('.cd-num{color:#B5CEA8}') && css.includes('.cd-com{color:#6A9955'), 'Dark+ token colours (keyword/string/number/comment)');
    assert.ok(css.includes('.cd-fn{color:#DCDCAA}') && css.includes('.cd-type{color:#4EC9B0}'), 'Dark+ function/type colours');
    assert.ok(js.includes('(\\\\/\\\\/.*$)') && js.includes('(#.*$)'), 'the highlighter captures comments as a group (cd-com), not a string');
    assert.ok(css.includes('background:#1E1E1E'), 'editor background is the Dark+ #1E1E1E');
    assert.ok(css.includes('background:#007ACC'), 'status bar uses the VS Code blue');
    assert.ok(js.includes('Spaces: 2') && js.includes('UTF-8') && js.includes('LF'), 'status bar shows real editor state (Spaces, UTF-8, LF)');
    assert.ok(js.includes('codeCursorPos'), 'line/column come from the real cursor position');
  });
  test('4. the integrated terminal panel reuses the real terminal engine', () => {
    assert.ok(js.includes('code-term-out') && js.includes('function codeTermExec('), 'the terminal panel exists');
    assert.ok(js.includes('codeTermExec(termOut, cmd)'), 'panel input goes through codeTermExec');
    assert.ok(js.includes('runCmd(out, cmd);'), 'codeTermExec calls the real runCmd (same engine as the Terminal app)');
    assert.ok(js.includes('exit — this panel shares the OS terminal'), '`exit` is intercepted honestly in the panel instead of closing the main terminal tab');
    assert.ok(js.includes("Toggle Terminal Panel  (Ctrl+`)"), 'the terminal panel toggles with Ctrl+`');
  });
  test('5. no debugging, no extensions; Run executes JavaScript for real', () => {
    assert.ok(js.includes('No extensions in this demo editor'), 'Extensions panel is an honest empty state');
    assert.ok(js.includes('Debugging is not available in this demo editor'), 'Run and Debug offers Run only');
    assert.ok(js.includes("label:'Start Debugging',act:'debug',disabled:true"), 'the Debug menu item is disabled');
    assert.ok(js.includes('function codeRunJS(') && js.includes("new Function('console', code)"), 'JavaScript files run for real in the browser with captured console output');
    assert.ok(js.includes('TypeScript needs a compiler'), 'TypeScript files get an honest cannot-run note');
  });
  test('6. the new default taskbar pins (screenshot order, Code after Browser)', () => {
    assert.ok(js.includes("const TASKBAR_DEFAULT=['home','terminal','music','contact','projecthub','dbstudio','browser','code','widgets'];"), 'TASKBAR_DEFAULT is the new list with code after browser');
  });
  test('7. the deploy labels name Repair 52', () => {
    assert.ok(js.includes('47626515665'), 'Feeds + CI/CD name the Repair 52 deploy run');
    assert.ok(js.includes('Latest deploy — Repair 52 is live'), 'the Feeds card names Repair 52');
    assert.ok(js.includes('Last known deploy: <b>Repair 52</b>'), 'the Project Hub CI/CD tab names Repair 52');
  });
});
'''


def replace_once(text, old, new, what):
    if new in text and old not in text:
        print(f"SKIP {what} (already applied)")
        return text
    if old not in text:
        print(f"FAIL {what}: anchor not found")
        sys.exit(1)
    return text.replace(old, new, 1)


def main():
    t = TESTS.read_text()
    # Bump the deploy-label assertions (Repair 51 -> Repair 52).
    n = t.count("47622979263")
    t = t.replace("47622979263", "47626515665")
    print(f"deploy run bumped in tests/test.js ({n} occurrences)")
    t = replace_once(t, "CI/CD names the real last deploy run (Repair 51)", "CI/CD names the real last deploy run (Repair 52)", "CI/CD assertion message")
    t = replace_once(t, "Feeds + CI/CD name the Repair 51 deploy run", "Feeds + CI/CD name the Repair 52 deploy run", "Repair 52 describe assertion 1")
    t = replace_once(t, "Latest deploy — Repair 51 is live", "Latest deploy — Repair 52 is live", "Repair 52 describe assertion 2")
    t = replace_once(t, "Last known deploy: <b>Repair 51</b>", "Last known deploy: <b>Repair 52</b>", "Repair 52 describe assertion 3")

    # The new default taskbar replaces the old list in the two tests that
    # pin it (the 2026-12-02 taskbar test and the Repair 42 dynamic-list test).
    t = replace_once(t, "const TASKBAR_DEFAULT=['home','terminal','calc','notes','calendar','monitor','music','contact'];", "const TASKBAR_DEFAULT=['home','terminal','music','contact','projecthub','dbstudio','browser','code','widgets'];", "taskbar default in 2026-12-02 test")
    t = replace_once(t, "const TASKBAR_DEFAULT=['home','terminal','calc','notes','calendar','monitor','music','contact'];", "const TASKBAR_DEFAULT=['home','terminal','music','contact','projecthub','dbstudio','browser','code','widgets'];", "taskbar default in Repair 42 test")
    t = replace_once(t, "the default is the current taskbar (Home, Terminal, Calculator, Notes, Calendar, Monitor, Music, Contact)", "the default is the new taskbar (Home, Terminal, Music, Contact, Project Hub, DB Studio, Browser, Code, Widgets)", "Repair 42 test message")

    if "Build 2 — Code editor" not in t:
        t = t.rstrip() + "\n" + BLOCK
        print("appended the Code editor describe block")
    else:
        print("SKIP describe append (already applied)")
    TESTS.write_text(t)

    h = HARNESS46R.read_text()
    h = replace_once(h, "47622979263", "47626515665", "check_repair46r run")
    h = replace_once(h, "CI/CD names the real last deploy run (Repair 51)", "CI/CD names the real last deploy run (Repair 52)", "check_repair46r message")
    HARNESS46R.write_text(h)
    print("OK polish_build2_tests.py")


if __name__ == "__main__":
    main()
