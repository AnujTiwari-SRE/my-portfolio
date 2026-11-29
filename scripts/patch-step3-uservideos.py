import pathlib

P = pathlib.Path('/home/hatch/workspace/ciago-os-portfolio')
JS = P / 'js/app.js'
UP = P / 'scripts/upload-videos.py'

def rep(path, old, new, n=1):
    s = path.read_text()
    c = s.count(old)
    assert c == n, f'{path.name}: expected {n} of {old[:60]!r}, found {c}'
    path.write_text(s.replace(old, new, 1))
    print('ok:', old[:60].replace('\n', ' '))

# User's real videos as presets (compressed WebM versions; originals kept in
# public/assets/ as bg-video-gojo-desktop.mp4 / bg-video-data-breach.mp4).
rep(JS, r"""'video-rain':'Matrix Rain — video','video-neon':'Neon Grid — video','video-custom':'Custom Video URL'};""",
        r"""'video-rain':'Matrix Rain — video','video-neon':'Neon Grid — video','video-custom':'Custom Video URL','video-gojo':'Gojo — live wallpaper','video-breach':'Data Breach — live wallpaper'};""")
rep(JS, r"""const BG_ORDER=['assassin','hacker','anime','skull','mystic','itachi','video-rain','video-neon'];""",
        r"""const BG_ORDER=['assassin','hacker','anime','skull','mystic','itachi','video-rain','video-neon','video-gojo','video-breach'];""")
rep(JS, r"""const VIDEO_PRESETS={'video-rain':{src:'assets/bg-video-rain.webm',poster:'assets/bg-video-rain.jpg'},'video-neon':{src:'assets/bg-video-neon.webm',poster:'assets/bg-video-neon.jpg'}};""",
        r"""const VIDEO_PRESETS={'video-rain':{src:'assets/bg-video-rain.webm',poster:'assets/bg-video-rain.jpg'},'video-neon':{src:'assets/bg-video-neon.webm',poster:'assets/bg-video-neon.jpg'},'video-gojo':{src:'assets/bg-video-gojo.webm',poster:'assets/bg-video-gojo.jpg'},'video-breach':{src:'assets/bg-video-breach.webm',poster:'assets/bg-video-breach.jpg'}};""")
rep(JS, r"""<option value="video-neon">Neon Grid — video</option><option value="video-custom">Custom video URL…</option>""",
        r"""<option value="video-neon">Neon Grid — video</option><option value="video-gojo">Gojo — live wallpaper</option><option value="video-breach">Data Breach — live wallpaper</option><option value="video-custom">Custom video URL…</option>""")

# Upload script: include the user's compressed videos + posters at final deploy.
rep(UP, r'''    "bg-video-neon.webm",
    "bg-video-neon.jpg",
]''',
        r'''    "bg-video-neon.webm",
    "bg-video-neon.jpg",
    "bg-video-gojo.webm",
    "bg-video-gojo.jpg",
    "bg-video-breach.webm",
    "bg-video-breach.jpg",
]''')

print('ALL USER-VIDEO PATCHES OK')
