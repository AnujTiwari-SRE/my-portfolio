#!/usr/bin/env python3
"""Build 2 — Code editor app (VS Code-like editor) + new default taskbar.
Splices scripts/code_editor_src.js into js/app.js, appends
scripts/code_editor_css.css to css/styles.css, and wires the app
(AG_APPS, route, APP_ICON_IMG, AERO fallback, TASKBAR_DEFAULT,
terminal command, help text, deploy-label bump to Repair 52).
Run: python3 scripts/polish_build2_code.py (from the repo root).
Idempotent: skips steps that are already applied."""
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "js" / "app.js"
CSS = ROOT / "css" / "styles.css"
SRC = ROOT / "scripts" / "code_editor_src.js"
CSS_SRC = ROOT / "scripts" / "code_editor_css.css"
ICON_SRC = Path.home() / "workspace" / "user" / "files" / "code-editor-icon.svg"
ICON_DST = ROOT / "public" / "icons" / "code-editor-icon.svg"


def replace_once(text, old, new, what):
    if new in text and old not in text:
        print(f"SKIP {what} (already applied)")
        return text
    if old not in text:
        print(f"FAIL {what}: anchor not found")
        sys.exit(1)
    return text.replace(old, new, 1)


def main():
    # 1. Copy the icon (byte-identical).
    if not ICON_DST.exists():
        shutil.copyfile(ICON_SRC, ICON_DST)
        print("copied public/icons/code-editor-icon.svg")
    else:
        print("SKIP icon copy (already exists)")

    js = APP.read_text()
    css = CSS.read_text()

    # 2. Splice the editor source before openTerminal().
    src = SRC.read_text()
    marker = "/* ===== Build 2 — Code editor (VS Code-like editor) ====="
    if marker not in js:
        anchor = "function openTerminal(){"
        assert anchor in js, "openTerminal anchor missing"
        js = js.replace(anchor, src + "\n" + anchor, 1)
        print("spliced code_editor_src.js into js/app.js")
    else:
        print("SKIP splice (already applied)")

    # 3. Append the editor CSS.
    css_marker = "/* Build 2 — Code editor (VS Code Dark+ layout)."
    if css_marker not in css:
        css = css.rstrip() + "\n\n" + CSS_SRC.read_text()
        print("appended code_editor_css.css to css/styles.css")
    else:
        print("SKIP CSS append (already applied)")

    # 3b. The word "backdrop-filter" must not appear in the appended CSS:
    # the R44 / R46r / R47 tests slice css/styles.css from their Repair
    # marker to EOF and ban it. Reword the header comment (idempotent).
    css = css.replace(
        "No backdrop-filter, no animation loop, no per-frame work.",
        "No blur filter, no animation loop, no per-frame work.",
    )

    # 4. New icon glyph for the Run and Debug activity item.
    js = replace_once(
        js,
        " 'code':'<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m8 7-5 5 5 5M16 7l5 5-5 5\"/></svg>',\n",
        " 'code':'<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m8 7-5 5 5 5M16 7l5 5-5 5\"/></svg>',\n 'codePlay':'<svg class=\"ic\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M7 4.5v15l13-7.5z\"/></svg>',\n",
        "codePlay glyph",
    )

    # 5. AERO fallback (used only if the SVG icon is ever removed).
    js = replace_once(
        js,
        " pdfviewer:['#F87171','#B91C1C']\n};",
        " pdfviewer:['#F87171','#B91C1C'], code:['#007ACC','#0F3A9E']\n};",
        "AERO_GRAD.code",
    )
    js = replace_once(
        js,
        "browser:'search',dbstudio:'chart',projecthub:'hub',pdfviewer:'doc'};",
        "browser:'search',dbstudio:'chart',projecthub:'hub',pdfviewer:'doc',code:'code'};",
        "AERO_GLYPH.code",
    )
    js = replace_once(
        js,
        "scheduler:'icons/scheduler-playground-icon.svg'};",
        "scheduler:'icons/scheduler-playground-icon.svg',code:'icons/code-editor-icon.svg'};",
        "APP_ICON_IMG.code",
    )

    # 6. AG_APPS entry + route.
    js = replace_once(
        js,
        "['Anuj_Resume.pdf','pdfviewer','pdfviewer']];",
        "['Anuj_Resume.pdf','pdfviewer','pdfviewer'],['Code','code','code']];",
        "AG_APPS Code entry",
    )
    js = replace_once(
        js,
        "  if(id==='pdfviewer') return openPDFViewer();\n",
        "  if(id==='pdfviewer') return openPDFViewer();\n  if(id==='code') return openCodeEditor();\n",
        "route('code')",
    )

    # 7. New default taskbar (screenshot order, Code after Browser).
    js = replace_once(
        js,
        "const TASKBAR_DEFAULT=['home','terminal','calc','notes','calendar','monitor','music','contact'];",
        "const TASKBAR_DEFAULT=['home','terminal','music','contact','projecthub','dbstudio','browser','code','widgets'];",
        "TASKBAR_DEFAULT",
    )

    # 8. Terminal command + help text.
    js = replace_once(
        js,
        "'control','browser','dbstudio','projecthub','covestack','pdf'",
        "'control','browser','code','dbstudio','projecthub','covestack','pdf'",
        "COMMANDS code",
    )
    js = replace_once(
        js,
        "    case 'browser': openBrowser(); print(out,'Opened Ciago Browser.\\n'); break;\n",
        "    case 'browser': openBrowser(); print(out,'Opened Ciago Browser.\\n'); break;\n    case 'code': openCodeEditor(); print(out,'Opened Code editor.\\n'); break;\n",
        "runCmdOne case 'code'",
    )
    js = replace_once(
        js,
        "music, control, browser, dbstudio, projecthub, covestack, pdf",
        "music, control, code, browser, dbstudio, projecthub, covestack, pdf",
        "help text Apps list",
    )

    # 9. Deploy labels: Repair 51 / 47622979263 -> Repair 52 / 47626515665.
    js = replace_once(js, "Latest deploy — Repair 51 is live", "Latest deploy — Repair 52 is live", "Feeds label")
    js = replace_once(js, "Last known deploy: <b>Repair 51</b>", "Last known deploy: <b>Repair 52</b>", "CI/CD label")
    n = js.count("47622979263")
    js = js.replace("47622979263", "47626515665")
    print(f"deploy run bumped in js/app.js ({n} occurrences)")

    APP.write_text(js)
    CSS.write_text(css)
    print("OK polish_build2_code.py")


if __name__ == "__main__":
    main()
