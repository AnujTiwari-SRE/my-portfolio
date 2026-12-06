"""Repair 52 patch 1/6: wallpaper wiring + music icon + deploy strings (js/app.js),
moonlit CSS rule (css/styles.css), preload + sd-edge markup (index.html)."""
import io, sys

def patch(path, pairs):
    with io.open(path, encoding='utf-8') as f:
        s = f.read()
    for old, new, count in pairs:
        n = s.count(old)
        assert n == count, '%s: expected %d x %r, found %d' % (path, count, old[:70], n)
        s = s.replace(old, new)
    with io.open(path, 'w', encoding='utf-8') as f:
        f.write(s)
    print('patched', path)

# ---------------- js/app.js ----------------
patch('js/app.js', [
    # BG_DEFAULTS: moonlit is the new default (fresh visitors get it; a saved
    # ciago_bg style in localStorage still wins — intended, no force-migration).
    (r"""const BG_DEFAULTS={style:'mountains',emblem:'>_',rain:'medium',videoUrl:''};""",
     r"""const BG_DEFAULTS={style:'moonlit',emblem:'>_',rain:'medium',videoUrl:''};""", 1),
    # BG_LABELS: moonlit first.
    (r"""const BG_LABELS={mountains:'Mountains — lake sunset',""",
     r"""const BG_LABELS={moonlit:'Moonlit Mountains — blossom tree',mountains:'Mountains — lake sunset',""", 1),
    # BG_ORDER: moonlit first (cycle order + the v23 unknown-style check).
    (r"""const BG_ORDER=['mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];""",
     r"""const BG_ORDER=['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic','itachi','video-aurora','video-gojo','video-breach','video-breach60'];""", 1),
    # bgImageUrlFor: moonlit resolves to its assets/ file (also used by the
    # setWallpaper preload check).
    (r"""(['mountains','valley','aurora','assassin','hacker','anime','skull','mystic'].includes(s) ? 'assets/bg-'+s+'.jpg' : '')""",
     r"""(['moonlit','mountains','valley','aurora','assassin','hacker','anime','skull','mystic'].includes(s) ? 'assets/bg-'+s+'.jpg' : '')""", 1),
    # Settings dropdown: moonlit first and marked default; mountains loses (default).
    (r"""<select id="set-bg-style"><option value="mountains">Mountains — lake sunset (default)</option>""",
     r"""<select id="set-bg-style"><option value="moonlit">Moonlit Mountains — blossom tree (default)</option><option value="mountains">Mountains — lake sunset</option>""", 1),
    # Music app icon: the user's new purple note SVG replaces the Spotify PNG.
    # The spotify.png file stays in the repo, just unused for the app icon.
    (r"""music:'icons/mac/spotify.png',""",
     r"""music:'icons/music-app-icon.svg',""", 1),
    # "Last known deploy" strings: Repair 50 / 47607503952 -> Repair 51 / 47622979263.
    (r"""<b>Latest deploy — Repair 50 is live</b><span>Deploy Ciago OS to Cloudflare Workers · run 47607503952 · success</span><button class="btn small ghost" data-bm="https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47607503952">""",
     r"""<b>Latest deploy — Repair 51 is live</b><span>Deploy Ciago OS to Cloudflare Workers · run 47622979263 · success</span><button class="btn small ghost" data-bm="https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47622979263">""", 1),
    (r"""<p>Last known deploy: <b>Repair 50</b> · run <b>47607503952</b> · <b>success</b></p>'""",
     r"""<p>Last known deploy: <b>Repair 51</b> · run <b>47622979263</b> · <b>success</b></p>'""", 1),
    (r"""data-ph-open="https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47607503952">Open run 47607503952 in the Browser""",
     r"""data-ph-open="https://github.com/AnujTiwari-SRE/my-portfolio/actions/runs/47622979263">Open run 47622979263 in the Browser""", 1),
])

# ---------------- css/styles.css ----------------
patch('css/styles.css', [
    # The wallpaper image itself is applied by the body[data-bg] rule (not by
    # bgImageUrlFor, which only feeds the setWallpaper preload check).
    (r"""body[data-bg="mountains"]{background:#0d1526 url(/assets/bg-mountains.jpg) center/cover no-repeat fixed}""",
     r"""body[data-bg="moonlit"]{background:#0d1526 url(/assets/bg-moonlit.jpg) center/cover no-repeat fixed}
body[data-bg="mountains"]{background:#0d1526 url(/assets/bg-mountains.jpg) center/cover no-repeat fixed}""", 1),
])

# ---------------- index.html ----------------
patch('index.html', [
    # The default wallpaper is preloaded.
    (r"""<link rel="preload" as="image" href="assets/bg-mountains.jpg">""",
     r"""<link rel="preload" as="image" href="assets/bg-moonlit.jpg">""", 1),
    # The dock opener markup: the curved svg bump is back (Repair 34 shape).
    # Fill path carries the translucent-black File Explorer background; the
    # chevron path sits at the bump tip. NO gradient def, NO gradient line.
    (r"""<div id="sd-edge" aria-hidden="true"><svg class="sd-edge-chev" viewBox="0 0 6 10" width="6" height="10" aria-hidden="true"><path d="M1 1.5 4.5 5 1 8.5" stroke="#22d3ee" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></div>""",
     r"""<svg id="sd-edge" aria-hidden="true"><path id="sd-edge-fill" fill="rgba(35,38,51,.78)"/><path id="sd-edge-cv" class="sd-edge-chev" fill="none" stroke="#22d3ee" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="M-3.5 -8L4.5 0L-3.5 8"/></svg>""", 1),
])

print('Repair 52 patch 1 done')
