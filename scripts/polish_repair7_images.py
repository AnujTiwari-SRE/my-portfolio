#!/usr/bin/env python3
"""Repair 7 (user, 2026-12-03 20:54 IST) — icons and images load slowly.

Root cause: Repair 6 made only the videos immutable; every .jpg/.png
was still served `no-store`, so the logo, the aurora wallpaper and all
20 icons were re-downloaded from the worker on EVERY page load (about
1.1 MB, each file a separate worker + KV read). Now images get the same
year-long immutable cache as the videos, and the two images every visit
needs first (logo, aurora wallpaper) are preloaded in <head>.

Caveat, kept honest: an image that later changes under the SAME
filename would stay cached for up to a year — new images in this
project get new filenames, and a hard refresh still fixes it.
"""
import io

def patch(path, old, new):
    s = io.open(path, encoding='utf-8').read()
    assert old in s, 'NOT FOUND in %s :: %s' % (path, old[:80])
    assert s.count(old) == 1, 'NOT UNIQUE in %s :: %s (x%d)' % (path, old[:80], s.count(old))
    io.open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))
    print('patched %s :: %s' % (path, old[:70].replace('\n', ' ')))

WORKER = 'scripts/kv-worker.js'
HTML = 'index.html'

patch(WORKER,
      '    const IMMUTABLE_MEDIA = new Set([".webm", ".mp4"]); /* Repair 6: video wallpapers never change under the same name — let the browser cache them */',
      '    const IMMUTABLE_MEDIA = new Set([".webm", ".mp4", ".jpg", ".jpeg", ".png", ".svg", ".webp"]); /* Repair 7: images + videos never change under the same name — let the browser cache them (a changed image gets a new filename) */')
patch(HTML,
      '  <link rel="icon" type="image/png" href="icons/ciago-os-logo.png">',
      '  <link rel="icon" type="image/png" href="icons/ciago-os-logo.png">\n'
      '  <link rel="preload" as="image" href="icons/ciago-os-logo.png">\n'
      '  <link rel="preload" as="image" href="assets/bg-aurora.jpg">')

print('repair 7 images done')
