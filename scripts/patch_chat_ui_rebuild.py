#!/usr/bin/env python3
"""Splice the Chat UI rebuild (Muse shell) into js/app.js + index.html + css/styles.css.
Patch script for the chat UI rebuild — follows the code_editor_cm6_src.js splice pattern.
Fails hard (exit 1) if any anchor is missing or not unique."""
import sys

REPO = '/home/hatch/workspace/ciago-os-portfolio'

def must_replace(text, old, new, label):
    if old not in text:
        print(f'FAIL: anchor not found: {label}'); sys.exit(1)
    if text.count(old) != 1:
        print(f'FAIL: anchor not unique ({text.count(old)}x): {label}'); sys.exit(1)
    return text.replace(old, new)

def must_replace_all(text, old, new, label, expect):
    n = text.count(old)
    if n != expect:
        print(f'FAIL: {label}: expected {expect} occurrences, found {n}'); sys.exit(1)
    return text.replace(old, new)

# ---------------- js/app.js ----------------
js = open(f'{REPO}/js/app.js').read()
new_src = open(f'{REPO}/scripts/chat_muse_src.js').read().rstrip() + '\n'

# 1. Remove the toggleCopilot one-liner (whole line).
lines = js.split('\n')
idx = [i for i, l in enumerate(lines) if l.startswith('function toggleCopilot(){')]
if len(idx) != 1:
    print(f'FAIL: toggleCopilot line found {len(idx)}x'); sys.exit(1)
del lines[idx[0]]
js = '\n'.join(lines)

# 2. Replace the renderCopilot block (up to pkgFetch) with the new source.
start = js.index('function renderCopilot(){')
end = js.index('async function pkgFetch(q){')
if start < 0 or end < 0 or end <= start:
    print('FAIL: renderCopilot/pkgFetch anchors'); sys.exit(1)
js = js[:start] + new_src + '\n' + js[end:]

# 3. Targeted edits.
js = must_replace(js, "copilot:'icons/mac/chatgpt.png'", "copilot:'icons/claude-spark.svg'", 'APP_ICON_IMG copilot')
js = must_replace(js,
    "const TASKBAR_LABELS={home:'Home',terminal:'Terminal',calc:'Calculator',notes:'Notes',calendar:'Calendar',monitor:'Monitor',music:'Music',contact:'Contact'};",
    "const TASKBAR_LABELS={home:'Home',terminal:'Terminal',calc:'Calculator',notes:'Notes',calendar:'Calendar',monitor:'Monitor',music:'Music',contact:'Contact',copilot:'Chat'};",
    'TASKBAR_LABELS')
js = must_replace(js, "if(id==='copilot'){ hideCcPanel(); return toggleCopilot(); }",
                  "if(id==='copilot'){ hideCcPanel(); return openChat(); }", 'route copilot')
js = must_replace(js, "['ChatGPT','copilot']", "['Chat','copilot']", 'spotlight ChatGPT')
js = must_replace(js, 'asks ChatGPT about', 'asks Chat about', 'CO_CMD_DOCS ask')
js = must_replace(js, 'I am ChatGPT inside Ciago OS', 'I am Chat inside Ciago OS', 'copilotAnswer identity')
js = must_replace(js, 'ChatGPT + Widgets are fixed taskbar buttons', 'Chat + Widgets are fixed taskbar buttons', 'taskbar comment')

# 4. Remove the popover click-outside handler (whole line).
lines = js.split('\n')
idx = [i for i, l in enumerate(lines) if 'copilot-popover' in l and "cp.style.display==='flex'" in l]
if len(idx) != 1:
    print(f'FAIL: popover click handler line found {len(idx)}x'); sys.exit(1)
del lines[idx[0]]
js = '\n'.join(lines)

# 5. Deploy labels -> Browser fix 14 / run 47698769230.
js = must_replace_all(js, 'Browser fix 13', 'Browser fix 14', 'deploy label name', 2)
js = must_replace_all(js, '47693451116', '47698769230', 'deploy run id', 5)

# 6. LinkedIn external-profile card: own data, no badge embed.
old_ext = """function browserExternalHTML(url){
  const host=browserExternalProfile(url);
  const name=host==='linkedin.com'?'LinkedIn':host==='x.com'?'X':'Instagram';
  /* LinkedIn's official profile badge — it runs in the visitor's own
     browser from their IP, not through the Worker, so it renders here. */
  const badge=host==='linkedin.com'
    ? '<div class="badge-base LI-profile-badge" data-locale="en_US" data-size="medium" data-theme="dark" data-type="VERTICAL" data-vanity="anuj-kumar-tiwari-770a84238" data-version="v1"><a class="badge-base__link LI-simple-link" href="https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238?trk=profile-badge">Anuj Kumar Tiwari</a></div>'
    : '';
  return '<div class="br-blocked br-external"><span class="br-badge">External Profile</span><h3>'+esc(name)+'</h3><p>'+esc(url)+'</p><p class="br-reason">'+esc(name)+' only shows profiles to signed-in visitors, so it cannot render inside Ciago Browser — the proxy would be refused too.</p>'+badge+'<a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open in New Tab</a></div>';
}"""
new_ext = """function browserExternalHTML(url){
  const host=browserExternalProfile(url);
  const name=host==='linkedin.com'?'LinkedIn':host==='x.com'?'X':'Instagram';
  /* The LinkedIn badge is gone (deprecated 12/12/2026, rendered name-only):
     the card now uses Anuj's own real profile data instead. */
  const p=D.profile||{};
  const li=(D.socials||[]).find(x=>/linkedin/i.test(x.label||''));
  const profile=host==='linkedin.com'
    ? '<div class="br-profile"><img src="assets/MyPic.jpeg" alt="Anuj Kumar Tiwari"><div><b>'+esc(p.name||'Anuj Kumar Tiwari')+'</b><span>'+esc(p.title||'Software Engineer')+' · '+esc(p.location||'Bangalore, India')+'</span><a href="'+esc(li?li.url:'https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238')+'" target="_blank" rel="noopener">'+esc(li?li.url:'https://www.linkedin.com/in/anuj-kumar-tiwari-770a84238')+'</a></div></div>'
    : '';
  return '<div class="br-blocked br-external"><span class="br-badge">External Profile</span><h3>'+esc(name)+'</h3><p>'+esc(url)+'</p><p class="br-reason">'+esc(name)+' only shows profiles to signed-in visitors, so it cannot render inside Ciago Browser — the proxy would be refused too.</p>'+profile+'<a class="btn" href="'+esc(url)+'" target="_blank" rel="noopener">Open in New Tab</a></div>';
}"""
js = must_replace(js, old_ext, new_ext, 'browserExternalHTML')

old_badge = """  /* The LinkedIn badge script only runs when loaded as a real <script>
     element — a script set through innerHTML never executes. Re-append a
     fresh element each time the card renders so it scans the new badge div;
     the browser cache makes the re-fetch cheap. */
  if(pane.querySelector('.LI-profile-badge')){
    document.querySelectorAll('script[data-li-badge]').forEach(s=>s.remove());
    const s=document.createElement('script');
    s.setAttribute('data-li-badge','1');
    s.src='https://platform.linkedin.com/badges/js/profile.js';
    s.async=true; s.defer=true;
    document.head.appendChild(s);
  }
"""
new_badge = """  /* Any stale LinkedIn badge script from an older render is removed;
     the badge itself is gone — the card uses Anuj's own profile data. */
  document.querySelectorAll('script[data-li-badge]').forEach(s=>s.remove());
"""
js = must_replace(js, old_badge, new_badge, 'badge script block')

open(f'{REPO}/js/app.js', 'w').write(js)
print('js/app.js patched OK')

# ---------------- index.html ----------------
html = open(f'{REPO}/index.html').read()
old_div = '  <div id="copilot-popover" class="gnome-pop" role="dialog" aria-label="ChatGPT" style="display:none"></div>\n'
html = must_replace(html, old_div, '', 'copilot-popover div')
open(f'{REPO}/index.html', 'w').write(html)
print('index.html patched OK')

# ---------------- css/styles.css ----------------
css = open(f'{REPO}/css/styles.css').read()
lines = css.split('\n')
# Remove the popover block: from '#copilot-popover{width:420px' to the '.co-send{...}' line.
s = [i for i, l in enumerate(lines) if l.startswith('#copilot-popover{width:420px')]
e = [i for i, l in enumerate(lines) if l.startswith('#copilot-popover .co-row .co-send{')]
if len(s) != 1 or len(e) != 1 or e[0] <= s[0]:
    print(f'FAIL: popover CSS block anchors: start={len(s)} end={len(e)}'); sys.exit(1)
del lines[s[0]:e[0]+1]
# Remove the v23 popover comment + rule.
lines = [l for l in lines if l != '/* v23: ChatGPT popover — input and Ask button share one line, same height */'
         and l != '#copilot-popover .co-row{align-items:center}']
# Remove '#copilot-popover,' from the Repair 15 media-query selector list.
css = '\n'.join(lines)
css = must_replace(css, '#search-box,#copilot-popover,#side-dock-panel', '#search-box,#side-dock-panel', 'Repair 15 selector')
# Append the new Muse shell CSS.
new_css = open(f'{REPO}/scripts/chat_muse.css').read().rstrip() + '\n'
if not css.endswith('\n'):
    css += '\n'
css += new_css
open(f'{REPO}/css/styles.css', 'w').write(css)
print('css/styles.css patched OK')
print('ALL PATCHES APPLIED')
