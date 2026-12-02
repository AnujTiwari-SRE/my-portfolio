import re

# Aero Phase 3 — Icons: CSS for the squircle glass tiles + avatar rounding.

css_path = "css/styles.css"
css = open(css_path, encoding="utf-8").read()

def sub_once(old, new, text, label):
    assert text.count(old) == 1, label + ": expected 1 occurrence"
    return text.replace(old, new)

# Base tile rules, right after the dock icon sizing.
anchor = ".dock-item .ico img{width:44px;height:44px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.4))}"
addition = anchor + """
.aero-ico{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:12px;background:linear-gradient(155deg,var(--g1),var(--g2));color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 -8px 14px rgba(0,0,0,.18),0 2px 6px rgba(0,0,0,.45);flex:none}
.aero-ico .ic{width:56%;height:56%}
.dock-item .ico .aero-ico{width:44px;height:44px}
#taskbar .dock-item .ico .aero-ico{width:38px;height:38px;border-radius:10px}
.ag-tile .aero-ico{width:56px;height:56px;border-radius:14px}
.dicon .aero-ico{width:48px;height:48px;border-radius:12px}
.dock-avatar{width:38px;height:38px;border-radius:10px;object-fit:cover;filter:drop-shadow(0 2px 4px rgba(0,0,0,.4))}
.ag-avatar{width:56px;height:56px;border-radius:14px;object-fit:cover;filter:drop-shadow(0 4px 8px rgba(0,0,0,.5))}"""
css = sub_once(anchor, addition, css, "aero-ico base")

# Small screens (<=700px): 34px tiles.
css = sub_once(
    ".dock-item .ico svg,.dock-item .ico img{width:34px;height:34px}",
    ".dock-item .ico svg,.dock-item .ico img{width:34px;height:34px}.dock-item .ico .aero-ico,.dock-avatar{width:34px;height:34px;border-radius:9px}",
    css, "700px dock")
# Small-profile desktop icons: 40px tiles.
css = sub_once(
    ".dicon img{width:40px;height:40px}",
    ".dicon img{width:40px;height:40px}.dicon .aero-ico{width:40px;height:40px}",
    css, "small dicon")
# Cover profile: 34px tiles.
css = sub_once(
    'body[data-vp="cover"] .dock-item .ico svg,body[data-vp="cover"] .dock-item .ico img{width:34px;height:34px}',
    'body[data-vp="cover"] .dock-item .ico svg,body[data-vp="cover"] .dock-item .ico img{width:34px;height:34px}body[data-vp="cover"] .dock-item .ico .aero-ico,body[data-vp="cover"] .dock-avatar{width:34px;height:34px;border-radius:9px}',
    css, "cover dock")
# Desktop/ultrawide: fluid tile size matching the icons.
css = sub_once(
    'body[data-vp="desktop"] .dock-item .ico svg,body[data-vp="desktop"] .dock-item .ico img{width:clamp(44px,2.6vw,56px);height:clamp(44px,2.6vw,56px)}',
    'body[data-vp="desktop"] .dock-item .ico svg,body[data-vp="desktop"] .dock-item .ico img{width:clamp(44px,2.6vw,56px);height:clamp(44px,2.6vw,56px)}body[data-vp="desktop"] .dock-item .ico .aero-ico{width:clamp(44px,2.6vw,56px);height:clamp(44px,2.6vw,56px)}',
    css, "desktop dock")

open(css_path, "w", encoding="utf-8").write(css)
print("css patched")
