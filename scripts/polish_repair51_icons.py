#!/usr/bin/env python3
"""Repair 51: install the 5 user-supplied app icons (SVGs) and wire them
into APP_ICON_IMG, plus bump the 'last known deploy' strings from
Repair 49 / run 47556781612 to Repair 50 / run 47607503952.

Run: python3 scripts/polish_repair51_icons.py
"""
import hashlib
import pathlib
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path('/home/hatch/workspace/user/files')

ICONS = {
    'db-studio-icon.svg': 'dbstudio',
    'project-hub-icon.svg': 'projecthub',
    'ciago-browser-icon.svg': 'browser',
    'ciago-settings-icon.svg': 'settings',
    'scheduler-playground-icon.svg': 'scheduler',
}


def sha(p):
    return hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()


def main():
    # 1. Copy the 5 SVGs into public/icons/ (brand-new filenames).
    for name in ICONS:
        src = SRC / name
        dst = ROOT / 'public/icons' / name
        assert src.is_file(), f'missing source icon: {src}'
        assert src.read_bytes()[:5] == b'<svg ', f'{name} is not an SVG'
        assert b'viewBox="0 0 1024 1024"' in src.read_bytes(), f'{name} has no 1024 viewBox'
        shutil.copyfile(src, dst)
        assert sha(src) == sha(dst), f'{name} copy mismatch'
        print(f'  copied {name} ({dst.stat().st_size} bytes)')

    # 2. Patch js/app.js.
    p = ROOT / 'js/app.js'
    s = p.read_text()

    old_img = ("const APP_ICON_IMG={browser:'icons/ciago-os-logo.png',"
               "files:'icons/mac/finder.png',terminal:'icons/mac/terminal.png',"
               "projects:'icons/mac/vscode.png',monitor:'icons/mac/stats.png',"
               "music:'icons/mac/spotify.png',opensource:'icons/mac/github.png',"
               "calendar:'icons/mac/calendar.png',notes:'icons/mac/obsidian.png',"
               "copilot:'icons/mac/chatgpt.png',search:'icons/mac/raycast.png',"
               "widgets:'icons/win/widgets-white.png'};")
    new_img = ("const APP_ICON_IMG={browser:'icons/ciago-browser-icon.svg',"
               "files:'icons/mac/finder.png',terminal:'icons/mac/terminal.png',"
               "projects:'icons/mac/vscode.png',monitor:'icons/mac/stats.png',"
               "music:'icons/mac/spotify.png',opensource:'icons/mac/github.png',"
               "calendar:'icons/mac/calendar.png',notes:'icons/mac/obsidian.png',"
               "copilot:'icons/mac/chatgpt.png',search:'icons/mac/raycast.png',"
               "widgets:'icons/win/widgets-white.png',"
               "dbstudio:'icons/db-studio-icon.svg',"
               "projecthub:'icons/project-hub-icon.svg',"
               "settings:'icons/ciago-settings-icon.svg',"
               "scheduler:'icons/scheduler-playground-icon.svg'};")
    assert s.count(old_img) == 1, 'APP_ICON_IMG anchor not found exactly once'
    s = s.replace(old_img, new_img)

    # 3. Feeds card: Repair 49 / 47556781612 -> Repair 50 / 47607503952.
    old_feed = ("    +'<div class=\"br-feed\"><b>Latest deploy — Repair 49 is live</b>"
                "<span>Deploy Ciago OS to Cloudflare Workers · run 47556781612 · success</span>"
                "<button class=\"btn small ghost\" data-bm=\"https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47556781612\">Open run</button></div>'")
    new_feed = ("    +'<div class=\"br-feed\"><b>Latest deploy — Repair 50 is live</b>"
                "<span>Deploy Ciago OS to Cloudflare Workers · run 47607503952 · success</span>"
                "<button class=\"btn small ghost\" data-bm=\"https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47607503952\">Open run</button></div>'")
    assert s.count(old_feed) == 1, 'Feeds card anchor not found exactly once'
    s = s.replace(old_feed, new_feed)

    # 4. Project Hub CI/CD tab: same bump.
    old_cicd1 = ("    +'<p>Last known deploy: <b>Repair 49</b> · run <b>47556781612</b> · <b>success</b></p>'")
    new_cicd1 = ("    +'<p>Last known deploy: <b>Repair 50</b> · run <b>47607503952</b> · <b>success</b></p>'")
    assert s.count(old_cicd1) == 1, 'CI/CD line 1 anchor not found exactly once'
    s = s.replace(old_cicd1, new_cicd1)
    old_cicd2 = ("    +'<p><button class=\"btn small\" data-ph-open=\"https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47556781612\">Open run 47556781612 in the Browser</button></p></div>';")
    new_cicd2 = ("    +'<p><button class=\"btn small\" data-ph-open=\"https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47607503952\">Open run 47607503952 in the Browser</button></p></div>';")
    assert s.count(old_cicd2) == 1, 'CI/CD line 2 anchor not found exactly once'
    s = s.replace(old_cicd2, new_cicd2)

    assert '47556781612' not in s, 'old run number still present in js/app.js'
    assert 'ciago-os-logo.png' in s, 'the Ciago logo must still be referenced (OS/launcher icon)'
    p.write_text(s)
    print('  js/app.js patched: 5 new APP_ICON_IMG entries, deploy strings -> Repair 50 / 47607503952')


if __name__ == '__main__':
    main()
