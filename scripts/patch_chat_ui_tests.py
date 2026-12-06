#!/usr/bin/env python3
"""Update tests + harnesses for the Chat UI rebuild (Muse shell) and the
LinkedIn card redesign. Line-based replacements keyed on unique message
substrings, so JS escape sequences in the file never need matching.
Fails hard (exit 1) if any anchor is missing or not unique."""
import sys

REPO = '/home/hatch/workspace/ciago-os-portfolio'

def replace_line(text, substr, new_line, label):
    lines = text.split('\n')
    hits = [i for i, l in enumerate(lines) if substr in l]
    if len(hits) != 1:
        print(f'FAIL: {label}: anchor {substr!r} found {len(hits)}x'); sys.exit(1)
    lines[hits[0]] = new_line
    return '\n'.join(lines)

def replace_block(text, start_substr, end_substr, new_block, label):
    lines = text.split('\n')
    s = [i for i, l in enumerate(lines) if start_substr in l]
    e = [i for i, l in enumerate(lines) if end_substr in l]
    if len(s) != 1 or len(e) != 1 or e[0] < s[0]:
        print(f'FAIL: {label}: start {len(s)}x end {len(e)}x'); sys.exit(1)
    return '\n'.join(lines[:s[0]] + new_block.split('\n') + lines[e[0]+1:])

def replace_all(text, old, new, label, expect):
    n = text.count(old)
    if n != expect:
        print(f'FAIL: {label}: expected {expect}, found {n}'); sys.exit(1)
    return text.replace(old, new)

# ---------------- tests/test.js ----------------
t = open(f'{REPO}/tests/test.js').read()
# Deploy labels -> Browser fix 14 / run 47698769230.
t = replace_all(t, 'Browser fix 13', 'Browser fix 14', 'tests deploy label name', 25)
t = replace_all(t, '47693451116', '47698769230', 'tests deploy run id', 6)
# ChatGPT -> Chat (single-line replacements).
t = replace_line(t, 'ChatGPT lives in the taskbar dock as a normal app icon',
    "    assert.ok(js.includes(\"['Chat','copilot']\"), 'Chat lives in the taskbar dock as a normal app icon');", 'spotlight taskbar')
t = replace_line(t, 'Copilot popover and Whats New card shells exist',
    "  test('Chat shell and Whats New card shells exist', () => {", 'popover test name')
t = replace_line(t, 'Copilot popover exists',
    "    assert.ok(!html.includes('id=\"copilot-popover\"'), 'the old ChatGPT popover element is gone');", 'popover gone')
t = replace_line(t, 'function toggleCopilot(',
    "    for (const n of ['function openChat(', 'function copilotAnswer(', 'const CO_CMD_DOCS=', 'function renderWhatsNew(', 'function whatsnewOn(', \"tile('whatsnew'\", \"tile('share'\"]) assert.ok(js.includes(n), 'missing: ' + n);", 'openChat list')
t = replace_line(t, "js.includes(\"const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music']\"), 'eight pinned apps",
    "    assert.ok(js.includes(\"const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music']\"), 'eight pinned apps — Chat is not pinned (user, 2026-12-04)');", 'AG_PINNED msg')
t = replace_line(t, 'the dock icon map has ChatGPT',
    "    assert.ok(js.includes(\"copilot:'copilot'\"), 'the dock icon map has Chat');", 'dock map msg')
t = replace_line(t, 'ChatGPT is in the taskbar dock',
    "    assert.ok(js.includes(\"['Chat','copilot']\"), 'Chat is in the taskbar dock');", 'taskbar dock Chat')
t = replace_line(t, 'ChatGPT is NOT in the Start menu app list any more (user, 2026-12-04)',
    "    assert.ok(!js.includes(\"['Chat','copilot','copilot']\"), 'Chat is NOT in the Start menu app list any more (user, 2026-12-04)');", 'not in Start list')
t = replace_line(t, "js.includes(\"const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music']\"), 'ChatGPT is NOT pinned in Start",
    "    assert.ok(js.includes(\"const AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music']\"), 'Chat is NOT pinned in Start (user, 2026-12-04)');", 'not pinned msg')
t = replace_line(t, 'route(copilot) still opens the ChatGPT popover from the dock',
    "    assert.ok(js.includes(\"if(id==='copilot'){ hideCcPanel(); return openChat(); }\"), 'route(copilot) still opens the Chat window from the dock');", 'route copilot')
t = replace_line(t, 'clicking the dock Copilot icon does not instantly close the popover it just opened',
    "    assert.ok(!js.includes(\"copilot-popover\"), 'the old popover click-outside closer is gone with the popover');", 'popover closer gone')
t = replace_line(t, 'ChatGPT is the name everywhere the user sees it, and it is out of the Start menu only',
    "  test('Chat is the name everywhere the user sees it, and it is out of the Start menu only', () => {", 'repair11 test name')
t = replace_line(t, 'the taskbar dock shows ChatGPT (the icon is the ChatGPT icon)',
    "    assert.ok(js.includes(\"['Chat','copilot']\"), 'the taskbar dock shows Chat (the icon is the Claude spark)');", 'dock shows Chat')
t = replace_line(t, 'Ctrl+K Spotlight still lists ChatGPT',
    "    assert.ok(js.includes(\"['Chat','copilot'],['Action Center','control']\"), 'Ctrl+K Spotlight still lists Chat');", 'spotlight lists Chat')
t = replace_line(t, 'the chat panel header says ChatGPT',
    "    assert.ok(js.includes('mu-top-title\">Chat<'), 'the chat window header says Chat');", 'chat header')
t = replace_line(t, 'the chat greeting says ChatGPT',
    "    assert.ok(js.includes('Good evening'), 'the chat greeting is time-based and addresses Anuj');", 'greeting')
t = replace_line(t, 'the chat input says Ask ChatGPT',
    "    assert.ok(js.includes('placeholder=\"How can I help you today?\"'), 'the chat input invites a question');", 'input placeholder')
t = replace_line(t, 'the "who are you" answer says ChatGPT',
    "    assert.ok(js.includes(\"return 'I am Chat inside Ciago OS\"), 'the \"who are you\" answer says Chat');", 'who are you')
t = replace_line(t, 'the terminal ask help says ChatGPT',
    "    assert.ok(js.includes('asks Chat about Anuj'), 'the terminal ask help says Chat');", 'ask help')
t = replace_line(t, 'ChatGPT is NOT in the Start menu app list (user, 2026-12-04)',
    "    assert.ok(!js.includes(\"['Chat','copilot','copilot']\"), 'Chat is NOT in the Start menu app list (user, 2026-12-04)');", 'not in Start list 2')
t = replace_line(t, "!js.includes(\"AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music','copilot']\"), 'ChatGPT is NOT pinned in Start",
    "    assert.ok(!js.includes(\"AG_PINNED=['terminal','files','projects','calc','notes','calendar','monitor','music','copilot']\"), 'Chat is NOT pinned in Start (user, 2026-12-04)');", 'not pinned 2')
t = replace_line(t, 'the dock icon still opens the ChatGPT panel via route(copilot)',
    "    assert.ok(js.includes(\"if(id==='copilot'){ hideCcPanel(); return openChat(); }\"), 'the dock icon still opens the Chat window via route(copilot)');", 'dock opens Chat')
t = replace_line(t, 'the chat panel has no hidden Copilot label left',
    "  test('the chat window has no hidden Copilot label left', () => {", 'label test name')
t = replace_line(t, 'the popover dialog is labelled ChatGPT',
    "    assert.ok(!html.includes('aria-label=\"ChatGPT\"'), 'no ChatGPT aria-label anywhere in the markup');", 'no ChatGPT aria')
t = replace_line(t, 'the taskbar is pinned + running + the fixed ChatGPT/Widgets buttons',
    "    assert.ok(js.includes(\"const ids=[...pins, ...running, ...TASKBAR_FIXED];\"), 'the taskbar is pinned + running + the fixed Chat/Widgets buttons');", 'taskbar fixed msg')
t = replace_line(t, 'ChatGPT and Widgets show no menu',
    "    assert.ok(js.includes(\"if(!taskbarIsApp(appId)) return; /* ChatGPT / Widgets / logo: no menu */\"), 'Chat and Widgets show no menu');", 'no menu msg')
t = replace_line(t, 'right-clicking ChatGPT/Widgets suppresses the browser menu too',
    "    assert.ok(js.includes(\"e.preventDefault(); /* right-clicking ChatGPT/Widgets shows no menu (and no browser menu) */\"), 'right-clicking Chat/Widgets suppresses the browser menu too');", 'right-click msg')
t = replace_line(t, 'the UI wires ChatGPT and the terminal ask command to the endpoint',
    "  test('the UI wires Chat and the terminal ask command to the endpoint', () => {", 'wiring test name')
t = replace_line(t, 'the popover asks the remote endpoint',
    "    assert.ok(js.includes(\"copilotAsk(q,'ask')\"), 'the chat window asks the remote endpoint');", 'window asks remote')
# Chat panel test -> Muse shell test (block replace, adds 2 assertions).
t = replace_block(t, 'Copilot is a chat panel: bubbles, chips, round send button',
    'chip and typed questions both go through the local engine',
    "  test('Chat is a full window (Muse shell): rail, sidebar, thread, composer, chips', () => {\n"
    "    const css = read('css/styles.css');\n"
    "    const js = read('js/app.js');\n"
    "    assert.ok(css.includes('.mu-shell{'), 'the Muse shell styles exist');\n"
    "    assert.ok(css.includes('.mu-rail{'), 'the left icon rail exists');\n"
    "    assert.ok(css.includes('.mu-side{'), 'the sidebar exists');\n"
    "    assert.ok(css.includes('.mu-composer{'), 'the composer exists');\n"
    "    assert.ok(css.includes('.mu-send{'), 'the send button exists');\n"
    "    assert.ok(css.includes('.mu-user{'), 'user messages get their own bubble');\n"
    "    assert.ok(css.includes('.mu-bot{'), 'Chat answers get their own row');\n"
    "    assert.ok(css.includes('.mu-chip{'), 'suggestion chips sit above the input');\n"
    "    assert.ok(js.includes(\"'What projects use Rust?'\"), 'the Rust chip asks the first question');\n"
    "    assert.ok(js.includes(\"copilotAsk(q,'ask')\"), 'chip and typed questions both go through copilotAsk (remote NVIDIA, local fallback)');",
    'chat panel test block')
# LinkedIn badge test -> own-data card test (block replace).
t = replace_block(t, '6. the LinkedIn card embeds the official dark badge',
    ".br-external .br-badge",
    "  test('6. the LinkedIn card uses Anuj\\'s own profile data — no badge embed (badge deprecated 12/12/2026)', () => {\n"
    "    assert.ok(!js.includes('LI-profile-badge'), 'no LinkedIn badge div any more');\n"
    "    assert.ok(!js.includes(\"s.src='https://platform.linkedin.com/badges/js/profile.js'\"), 'the badge script is gone');\n"
    "    assert.ok(!js.includes('platform.linkedin.com/badges'), 'no badge URL anywhere');\n"
    "    assert.ok(js.includes('br-profile'), 'the card has its own profile block');\n"
    "    assert.ok(js.includes('assets/MyPic.jpeg'), 'the card uses Anuj\\'s own photo');\n"
    "    assert.ok(js.includes('anuj-kumar-tiwari-770a84238'), 'the card links the real LinkedIn profile');\n"
    "    assert.ok(css.includes('.br-profile{'), 'the profile card is styled');",
    'LinkedIn test block')
open(f'{REPO}/tests/test.js', 'w').write(t)
print('tests/test.js patched OK')

# ---------------- deploy-label harnesses ----------------
for f in ['check_browser_proxy_mode_runtime.js', 'check_build2_runtime.js',
          'check_repair46r_runtime.js', 'check_repair51_runtime.js', 'check_repair52_runtime.js']:
    p = f'{REPO}/scripts/{f}'
    s = open(p).read()
    n1 = s.count('Browser fix 13'); n2 = s.count('47693451116')
    s = s.replace('Browser fix 13', 'Browser fix 14').replace('47693451116', '47698769230')
    open(p, 'w').write(s)
    print(f'{f} patched OK ({n1} label + {n2} run)')

# ---------------- check_chat_runtime.js ----------------
p = f'{REPO}/scripts/check_chat_runtime.js'
s = open(p).read()
s = replace_line(s, 'the ChatGPT popover asks the remote endpoint',
    "  ok(js.includes(\"copilotAsk(q,'ask')\"), 'the chat window asks the remote endpoint');", 'chat harness wiring')
open(p, 'w').write(s)
print('check_chat_runtime.js patched OK')

# ---------------- check_proxy_scripts_runtime.js ----------------
p = f'{REPO}/scripts/check_proxy_scripts_runtime.js'
s = open(p).read()
# D mock before the eval of the external-profile helpers.
s = replace_line(s, "eval(js.slice(js.indexOf('const BR_EXTERNAL_PROFILES=')",
    "/* The card reads the portfolio data (D) — mock the real shape. */\n"
    "const D = { profile: { name: 'Anuj Kumar Tiwari', title: 'Software Engineer', location: 'Bangalore, India' }, socials: [{ label: 'LinkedIn', url: 'https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238' }] };\n"
    "eval(js.slice(js.indexOf('const BR_EXTERNAL_PROFILES='), js.indexOf('function bindBrowserPane'))); // eslint-disable-line no-eval",
    'D mock')
s = replace_line(s, 'the LinkedIn card has the official badge div',
    "  ok(liCard.indexOf('LI-profile-badge') === -1, 'the LinkedIn card has no badge div any more');", 'no badge div')
s = replace_line(s, 'the badge uses the dark theme',
    "  ok(liCard.indexOf('br-profile') !== -1, 'the LinkedIn card has its own profile block');", 'profile block')
s = replace_line(s, 'the badge uses the user vanity',
    "  ok(liCard.indexOf('Anuj Kumar Tiwari') !== -1, 'the profile block names Anuj');\n"
    "  ok(liCard.indexOf('assets/MyPic.jpeg') !== -1, 'the profile block uses Anuj\\'s own photo');\n"
    "  ok(liCard.indexOf('anuj-kumar-tiwari-770a84238') !== -1, 'the profile block links the real LinkedIn profile');", 'profile content')
s = replace_line(s, 'the X card has no LinkedIn badge',
    "  ok(xCard.indexOf('br-profile') === -1, 'the X card has no profile block');", 'X no profile')
s = replace_line(s, 'the badge script is loaded as a real script element (innerHTML scripts never run)',
    "  ok(js.indexOf('platform.linkedin.com/badges') === -1, 'no badge URL anywhere in js/app.js');", 'no badge URL')
open(p, 'w').write(s)
print('check_proxy_scripts_runtime.js patched OK')

# ---------------- check_repair42_runtime.js ----------------
p = f'{REPO}/scripts/check_repair42_runtime.js'
s = open(p).read()
s = replace_line(s, 'the fixed ChatGPT/Widgets buttons',
    "  ok(JSON.stringify(dockEl._items) === JSON.stringify(['home', 'terminal', 'calc', 'notes', 'calendar', 'monitor', 'music', 'contact', 'browser', 'copilot', 'widgets']), 'the taskbar renders pinned + user-pinned + the fixed Chat/Widgets buttons');", 'repair42 msg')
open(p, 'w').write(s)
print('check_repair42_runtime.js patched OK')

# ---------------- greeting addresses Anuj (source + spliced copy) ----------------
old_greet = 'return h<5?"It\'s a late-night jam session.":h<12?"Good morning.":h<18?"Good afternoon.":"Good evening.";'
new_greet = 'return h<5?"It\'s a late-night jam session, Anuj.":h<12?"Good morning, Anuj.":h<18?"Good afternoon, Anuj.":"Good evening, Anuj.";'
for f in ['scripts/chat_muse_src.js', 'js/app.js']:
    p = f'{REPO}/{f}'
    s = open(p).read()
    s = replace_line(s, old_greet, 'function muGreeting(){ const h=new Date().getHours(); ' + new_greet + ' }', f'greeting {f}')
    open(p, 'w').write(s)
    print(f'{f} greeting updated OK')

print('ALL TEST/HARNESS PATCHES APPLIED')
