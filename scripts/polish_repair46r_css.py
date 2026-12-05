#!/usr/bin/env python3
"""Repair 46 revised — CSS for Project Hub + DB Studio redesign.

Appends one scoped section to css/styles.css (last section in the file):
only .ph-*, .db-* and .cs-* selectors, no backdrop-filter, no animations.
Does NOT commit/push. Run: python3 scripts/polish_repair46r_css.py
"""
import io

P = 'css/styles.css'
css = io.open(P, encoding='utf-8').read()
assert 'Repair 46 revised' not in css, 'Repair 46 revised CSS already appended'

BLOCK = '''
/* ---------- Repair 46 revised — Project Hub + DB Studio redesign (scoped to
   .ph-*, .db-*, .cs-*; dark glass #232633, Ciago cyan #22d3ee, gradient
   #22d3ee→#8b5cf6; no blur, no new motion) ---------- */
.win-body.ph-body-wrap{padding:0;display:flex;flex-direction:column;overflow:hidden}
.ph-wrap{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.ph-tabs{display:flex;gap:4px;justify-content:center;padding:10px 12px 0;flex-wrap:wrap}
.ph-tab{background:rgba(255,255,255,.05);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:7px 14px;cursor:pointer;font:inherit;font-size:13px}
.ph-tab.on{background:var(--panel2);border-color:#22d3ee;color:#22d3ee;font-weight:700}
.ph-tab-short{display:none}
.ph-toolbar{display:flex;gap:8px;align-items:center;padding:10px 12px;flex-wrap:wrap;border-bottom:1px solid var(--border)}
.ph-toolbar #ph-search{margin-left:auto;flex:0 1 260px;min-width:160px;background:var(--panel);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:7px 10px;font:inherit}
.ph-proj-sel{display:none;width:calc(100% - 24px);margin:10px 12px 0;background:var(--panel);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:8px 10px;font:inherit}
.ph-body{flex:1;min-height:0;display:flex}
.ph-side{width:230px;flex-shrink:0;overflow:auto;padding:12px;border-right:1px solid var(--border)}
.ph-side h3{margin:14px 0 6px;font-size:13px}
.ph-side h3:first-child{margin-top:0}
.ph-list{display:flex;flex-direction:column;gap:2px}
.ph-proj{display:block;width:100%;text-align:left;background:none;border:0;border-radius:8px;color:var(--text);padding:7px 10px;cursor:pointer;font:inherit}
.ph-proj b{display:block;font-size:13px}
.ph-proj span{font-size:12px;color:var(--muted)}
.ph-proj.on{background:linear-gradient(90deg,#22d3ee,#8b5cf6);color:#fff}
.ph-proj.on span{color:rgba(255,255,255,.85)}
.ph-envs{font-size:12px;color:var(--muted);display:flex;flex-direction:column;gap:6px}
.ph-envs b{color:var(--text)}
.ph-main{flex:1;min-width:0;overflow:auto;padding:14px}
.ph-title{margin:0 0 4px;font-size:18px}
.ph-badge{font-size:11px;font-weight:700;background:rgba(34,211,238,.15);color:#22d3ee;border:1px solid rgba(34,211,238,.4);border-radius:999px;padding:2px 9px;vertical-align:middle}
.ph-tagline{color:var(--muted);margin:0 0 8px}
.ph-chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.ph-chip{background:rgba(255,255,255,.07);border:1px solid var(--border);border-radius:999px;padding:3px 10px;font-size:12px}
.ph-links{font-size:13px;word-break:break-all}
.ph-links a{color:#22d3ee;text-decoration:none}
.ph-actions{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.ph-status{display:flex;flex-direction:column;gap:4px;font-size:13px;background:rgba(255,255,255,.04);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin:12px 0}
.ph-status a{color:#22d3ee;text-decoration:none;word-break:break-all}
.ph-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}
.ph-card{background:rgba(255,255,255,.04);border:1px solid var(--border);border-radius:10px;padding:12px;margin:0 0 12px}
.ph-card h3{margin:0 0 8px;font-size:14px}
.ph-card p{margin:6px 0}
.ph-term{background:#0f1117;color:#e5e7eb;border-radius:8px;padding:10px 12px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-word;margin:0;max-height:220px;overflow:auto}
.ph-assets{display:flex;flex-wrap:wrap;gap:8px}
.ph-asset{background:rgba(255,255,255,.06);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:8px 12px;cursor:pointer;font:inherit;font-size:13px}
.ph-asset:hover{border-color:#22d3ee;color:#22d3ee}
.ph-table{width:100%;border-collapse:collapse;font-size:13px;margin:10px 0}
.ph-table th,.ph-table td{text-align:left;padding:7px 10px;border-bottom:1px solid rgba(255,255,255,.06);vertical-align:top}
.ph-table a{color:#22d3ee;text-decoration:none;word-break:break-all}
.db-main{padding:0}
.db-mtabs{display:none;gap:2px;padding:10px 12px 0;border-bottom:1px solid var(--border);flex-wrap:wrap}
.db-mtab{background:none;border:0;border-bottom:2px solid transparent;color:var(--muted);padding:8px 12px;cursor:pointer;font:inherit;font-size:13px}
.db-mtab.on{color:#22d3ee;border-bottom-color:#22d3ee;font-weight:700}
.db-tabs{padding:10px 12px 0}
.db-qtab{display:inline-block;background:var(--panel2);border:1px solid var(--border);border-bottom:0;border-radius:8px 8px 0 0;padding:6px 14px;font-size:12px;color:var(--text)}
.db-toolbar{display:flex;flex-wrap:wrap;gap:8px;padding:10px 12px;border-bottom:1px solid var(--border)}
.db-crumb{display:flex;justify-content:space-between;gap:10px;padding:8px 12px;font-size:12px;color:var(--muted);border-bottom:1px solid var(--border);flex-wrap:wrap}
.db-crumb-status{color:#4ade80}
.db-panel-editor{display:flex;gap:12px;padding:12px;align-items:flex-start}
.db-ed-col{flex:1;min-width:0}
.db-panel-tree,.db-panel-schema,.db-panel-logs{display:none;padding:12px}
.db-editor{display:flex;border:1px solid var(--border);border-radius:8px;overflow:hidden;background:#0f1117}
.db-gutter{flex-shrink:0;width:38px;padding:8px 4px 8px 0;text-align:right;color:#5b6472;background:#14161d;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre;overflow:hidden;user-select:none}
.db-ed-wrap{position:relative;flex:1;min-width:0}
.db-hl{position:absolute;inset:0;margin:0;padding:8px 10px;white-space:pre;overflow:hidden;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#e5e7eb;pointer-events:none;tab-size:2}
.db-q{position:relative;display:block;width:100%;box-sizing:border-box;padding:8px 10px;border:0;background:transparent;color:transparent;caret-color:#e5e7eb;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;white-space:pre;resize:vertical;overflow:auto;tab-size:2}
.db-q::selection{background:rgba(34,211,238,.3)}
.db-tree-search{width:100%;box-sizing:border-box;background:var(--panel);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:7px 10px;font:inherit;margin-bottom:8px}
.db-tree{font-size:13px}
.db-conn{font-weight:700;margin:2px 0 6px}
.db-node{padding:3px 0;color:var(--text)}
.db-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#4ade80;margin-right:6px}
.db-ind1{padding-left:14px}
.db-ind2{padding-left:28px}
.db-ind3{padding-left:42px}
.db-ind4{padding-left:56px}
.db-tree .db-tbl{padding-left:42px}
.db-tree .db-col{padding-left:56px}
.db-plan{width:250px;flex-shrink:0;background:rgba(255,255,255,.04);border:1px solid var(--border);border-radius:10px;padding:12px;font-size:13px}
.db-plan h3{margin:0 0 8px;font-size:14px}
.db-plan table{width:100%;border-collapse:collapse}
.db-plan th,.db-plan td{text-align:left;padding:4px 6px;border-bottom:1px solid rgba(255,255,255,.06);vertical-align:top}
.db-term{margin:0 12px 12px;background:#0f1117;border:1px solid var(--border);border-radius:10px;overflow:hidden}
.db-term-head{padding:8px 12px;font-size:12px;font-weight:700;color:var(--muted);border-bottom:1px solid var(--border)}
.db-term-log{padding:8px 12px;font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#e5e7eb;max-height:140px;overflow:auto;white-space:pre-wrap;word-break:break-word}
.db-pager{display:flex;align-items:center;justify-content:center;gap:14px;padding:10px 0;font-size:13px}
.db-type{display:block;font-size:11px;color:var(--muted);font-weight:400}
#db-out{overflow-x:auto}
@media (max-width:1199px){
.ph-side{width:190px}
.ph-grid{grid-template-columns:1fr}
.db-side{display:none}
.db-mtabs{display:flex}
.db-mpanel{display:none}
.db-wrap[data-mtab="editor"] .db-panel-editor{display:flex}
.db-wrap[data-mtab="tree"] .db-panel-tree{display:block}
.db-wrap[data-mtab="schema"] .db-panel-schema{display:block}
.db-wrap[data-mtab="logs"] .db-panel-logs{display:block}
.db-panel-editor{flex-direction:column}
.db-plan{width:100%;box-sizing:border-box}
.db-term{display:none}
}
@media (max-width:839px){
.ph-body{flex-direction:column}
.ph-side{width:100%;border-right:0;border-bottom:1px solid var(--border);max-height:200px}
}
@media (max-width:479px){
.ph-side{display:none}
.ph-proj-sel{display:block}
.ph-tab-full{display:none}
.ph-tab-short{display:inline}
.ph-tab{padding:7px 10px;font-size:12px}
.ph-toolbar #ph-search{flex:1 1 100%;margin-left:0}
.ph-title{font-size:16px}
.db-toolbar .btn{padding:6px 10px;font-size:12px}
.db-gutter{width:30px}
.db-plan{font-size:12px}
}
'''

io.open(P, 'w', encoding='utf-8').write(css.rstrip('\n') + '\n' + BLOCK)
print('css: appended Repair 46 revised section')
