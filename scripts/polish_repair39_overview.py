#!/usr/bin/env python3
"""Repair 39: Activities overview — windows must be sharp, bright and clickable.
Root cause: #overview is position:fixed z-index:4999 with backdrop-filter blur(8px).
The windows live inside #desktop (position:relative z-index:2), so they are
trapped BELOW the overlay no matter their own z-index (5000). The overlay's
dark background dims them and its backdrop-filter BLURS them (unreadable, as in
the user's screenshot), and it intercepts every click — so clicking a window
just closes the overview without switching to it (the window's own _ovClick
never fires). The Dynamic Island (z-index 9400) also covers the overview
search bar at the top.
Fix:
  - #overview z-index 4999 -> 1 (below #desktop's 2): the overlay now dims the
    wallpaper only; the windows sit above it, sharp, bright and clickable.
  - Remove backdrop-filter from #overview (main rule + the Repair 15 phone
    media-query rule): no blur anywhere in the overview (lag-free rule), the
    dark background alone dims the wallpaper.
  - Hide the Dynamic Island + toasts while the overview is open (body.ov-open),
    so the island no longer covers the overview search bar.
  - The overlay is now below #desktop, so its own background-click-to-close
    can no longer fire. Add a document capture-phase handler (ovBgClose) while
    the overview is open: a click on empty desktop closes it; clicks on a
    window, the overview UI or the taskbar are left alone.
"""
P_CSS = '/home/hatch/workspace/ciago-os-portfolio/css/styles.css'
P_JS = '/home/hatch/workspace/ciago-os-portfolio/js/app.js'

css = open(P_CSS, encoding='utf-8').read()
orig_css = css

# 1. #overview: z-index 4999 -> 1, drop the backdrop-filter blur (keep the dim).
old_ov = "#overview{position:fixed;left:0;right:0;top:0;bottom:60px;z-index:4999;background:rgba(8,10,16,.55);backdrop-filter:blur(8px) saturate(1.2);-webkit-backdrop-filter:blur(8px) saturate(1.2)}"
new_ov = "#overview{position:fixed;left:0;right:0;top:0;bottom:60px;z-index:1;background:rgba(8,10,16,.55)}"
assert old_ov in css, 'overview rule not found'
css = css.replace(old_ov, new_ov, 1)

# 2. Repair 15 phone media-query rule for #overview: drop its blur too.
old_mq = "  #overview{backdrop-filter:blur(4px) saturate(1.2);-webkit-backdrop-filter:blur(4px) saturate(1.2)}"
assert old_mq in css, 'overview media-query rule not found'
css = css.replace(old_mq, "", 1)

# 3. Hide the island + toasts while the overview is open (body.ov-open).
anchor = ".window.ov{will-change:transform;cursor:pointer}"
assert anchor in css
css = css.replace(anchor, "body.ov-open #dyn-island,body.ov-open #toasts{display:none}\n" + anchor, 1)

assert css != orig_css
open(P_CSS, 'w', encoding='utf-8').write(css)

js = open(P_JS, encoding='utf-8').read()
orig_js = js

# 4. openOverview: mark the body (hides island/toasts) + install the
#    background-click-to-close handler (capture phase).
old_open = "  overviewOpen=true; overviewWins=list.map(([id,el])=>({id,el}));"
assert old_open in js
js = js.replace(old_open, old_open + "\n  document.body.classList.add('ov-open');\n  document.addEventListener('click', ovBgClose, true);", 1)

# 5. closeOverview: unmark the body + remove the handler.
old_close = "  overviewOpen=false;\n  const ov=document.getElementById('overview'); if(ov) ov.style.display='none';"
assert old_close in js
js = js.replace(old_close, "  overviewOpen=false;\n  document.body.classList.remove('ov-open');\n  document.removeEventListener('click', ovBgClose, true);\n  const ov=document.getElementById('overview'); if(ov) ov.style.display='none';", 1)

# 6. Add the ovBgClose handler just before toggleOverview.
anchor_fn = "function toggleOverview(){ overviewOpen?closeOverview():openOverview(); }"
assert anchor_fn in js
handler = """function ovBgClose(e){
  if(!overviewOpen) return;
  if(e.target.closest('.window')||e.target.closest('#overview')||e.target.closest('#taskbar')) return;
  e.stopPropagation();
  closeOverview();
}
"""
js = js.replace(anchor_fn, handler + anchor_fn, 1)

assert js != orig_js
open(P_JS, 'w', encoding='utf-8').write(js)
print('Repair 39 overview patch applied')
