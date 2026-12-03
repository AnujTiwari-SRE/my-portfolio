#!/usr/bin/env python3
"""Use the user's Projects folder icon (image-847f71de.png) as the Projects
folder icon in the side dock (and everywhere the Projects folder shows).

The uploaded image is 125x142: a light folder with a dark developer
emblem, the word 'Projects' below it, all on a solid dark background.
Three problems to fix before it can be an icon:
1. The dark background is opaque — it would paint a dark rectangle in
   the glass dock. Remove it (region-growing from the border: only dark
   pixels connected to the border go transparent, so the dark emblem
   inside the light folder is kept).
2. The word 'Projects' is baked into the image — and the dock already
   shows 'Projects' as the row label, so it would read twice. Crop to
   the folder cluster only (split at the largest vertical gap).
3. It is small (~60px of folder) — upscale to the 256px icon convention
   with a high-quality filter; at the 40px dock size it reads cleanly.
Output: public/icons/win/folder-projects.png (the file the dock,
desktop and Files already map the Projects folder to).
"""
from PIL import Image
from collections import deque

SRC = "/home/hatch/workspace/user/media_library/image/image-847f71de.png"
DST = "/home/hatch/workspace/ciago-os-portfolio/public/icons/win/folder-projects.png"

im = Image.open(SRC).convert("RGBA")
W, H = im.size
px = im.load()

def brightness(x, y):
    r, g, b, a = px[x, y]
    return max(r, g, b)

# 1. Remove the dark background by region-growing from the border.
#    A pixel is background if it is dark (brightness < 110) and reachable
#    from the border through dark pixels. The light folder blocks the
#    growth, so the dark emblem inside it is preserved.
seen = [[False] * W for _ in range(H)]
q = deque()
for x in range(W):
    for y in (0, H - 1):
        if not seen[y][x] and brightness(x, y) < 110:
            seen[y][x] = True; q.append((x, y))
for y in range(H):
    for x in (0, W - 1):
        if not seen[y][x] and brightness(x, y) < 110:
            seen[y][x] = True; q.append((x, y))
removed = 0
while q:
    x, y = q.popleft()
    px[x, y] = (0, 0, 0, 0)
    removed += 1
    for nx, ny in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)):
        if 0 <= nx < W and 0 <= ny < H and not seen[ny][nx] and brightness(nx, ny) < 110:
            seen[ny][nx] = True; q.append((nx, ny))
print(f"background pixels removed: {removed}")

# 2. Find the non-transparent rows and split folder (top) from text (bottom).
rows = [any(px[x, y][3] > 0 for x in range(W)) for y in range(H)]
nz = [y for y, v in enumerate(rows) if v]
print(f"non-transparent rows: {nz[0]}..{nz[-1]}")
# largest gap between consecutive non-transparent rows
best_gap, best_y = 0, None
for a, b in zip(nz, nz[1:]):
    if b - a - 1 > best_gap:
        best_gap, best_y = b - a - 1, a
print(f"largest vertical gap: {best_gap}px after row {best_y}")
folder_rows = [y for y in nz if y <= best_y]
top, bot = folder_rows[0], folder_rows[-1]
cols = [x for x in range(W) if any(px[x, y][3] > 0 for y in range(top, bot + 1))]
left, right = cols[0], cols[-1]
print(f"folder bbox: x {left}..{right}, y {top}..{bot}")

# 3. Crop the folder with a little padding, scale to 256x256 on transparency.
pad = 8
crop = im.crop((max(0, left - pad), max(0, top - pad), min(W, right + 1 + pad), min(H, bot + 1 + pad)))
scale = 256 / max(crop.width, crop.height)
new = (max(1, round(crop.width * scale)), max(1, round(crop.height * scale)))
crop = crop.resize(new, Image.LANCZOS)
out = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
out.paste(crop, ((256 - new[0]) // 2, (256 - new[1]) // 2))
out.save(DST)
print(f"saved {DST} ({out.size}, {len(open(DST,'rb').read())} bytes)")
