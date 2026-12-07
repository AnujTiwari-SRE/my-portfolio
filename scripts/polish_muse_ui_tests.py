#!/usr/bin/env python3
"""Update tests/test.js for the muse.ai UI replication build.

- Deploy-label tests now pin the previous deploy: Chat sidebar pages / run 47746366552.
- Replaces the 'Chat sidebar pages' describe block (Search/Projects/Artifacts
  pages) with the muse.ai replication describe: rail pages, sidebar, right
  panel + live activity detail, composer + file picker, Settings, responsive,
  real data only, and the updated no-KV test (exactly two fetches).
Run from the repo root: python3 scripts/polish_muse_ui_tests.py
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OLD_RUN = "47720837476"
NEW_RUN = "47746366552"
OLD_OLD_RUN = "47668482822"

NEW_DESCRIBE = r"""describe('muse.ai UI replication — orange logo, rail pages, right panel, live activity detail, Settings, responsive (user, 2026-12-07)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const chatJs = js.slice(js.indexOf('async function copilotAsk(q, mode){'), js.indexOf('async function pkgFetch(q){'));
  const chatCss = css.slice(css.indexOf('/* ===== Chat UI rebuild — Muse shell (replicates the muse.ai web UI) ===== */'));
  const shellHtml = js.slice(js.indexOf('function muShellHTML(){'), js.indexOf('function muWire('));

  test('the rail has only Chat, Feed, Ideas, Goals, Library and +, centred, with download + menu pinned at the bottom', () => {
    for (const v of ['chat', 'feed', 'ideas', 'goals', 'library', 'new']) {
      assert.ok(shellHtml.includes('data-mu-rail="' + v + '"'), 'the rail has ' + v);
    }
    assert.ok(!shellHtml.includes('data-mu-rail="search"') && !shellHtml.includes('data-mu-rail="projects"') && !shellHtml.includes('data-mu-rail="artifacts"'), 'no Search/Projects/Artifacts on the rail');
    assert.ok(shellHtml.includes('class="mu-rail-main"') && shellHtml.includes('class="mu-rail-bottom"'), 'the rail groups the main icons (centred) and pins download + menu at the bottom');
    assert.ok(css.includes('.mu-rail-main{margin:auto 0;'), 'the main rail group is vertically centred');
    assert.ok(!chatJs.includes('muModelPop') && !chatJs.includes('mu-model') && !chatCss.includes('.mu-model'), 'there is no model picker anywhere in the chat');
  });

  test('the sidebar is Search box, Main chat, Side chats with +, profile at the bottom — no Workspace, no sign-out', () => {
    assert.ok(shellHtml.includes('id="mu-q"') && shellHtml.includes('placeholder="Search chats"'), 'the Search chats box is at the top');
    assert.ok(chatJs.includes("qbox.addEventListener('focus',()=>muSearchOverlay(''));"), 'focusing the box opens the search overlay, not a Search page');
    assert.ok(shellHtml.includes('Main chat') && shellHtml.includes('Side chats'), 'Main chat and Side chats are in the sidebar');
    assert.ok(shellHtml.includes('id="mu-new-side"'), 'Side chats has a + that creates a new side chat');
    assert.ok(chatJs.includes("w.querySelector('#mu-new-side').onclick=()=>muNewChat();"), 'the + wires to muNewChat');
    assert.ok(shellHtml.includes('id="mu-profile"') && shellHtml.includes('Anuj Tiwari'), 'the profile sits at the bottom of the sidebar');
    assert.ok(!shellHtml.includes('Workspace'), 'there is no Workspace section in the sidebar');
    assert.ok(!js.includes('Log out') && !js.includes('Log Out'), 'no Log out anywhere in page JS');
  });

  test('the right panel has Activity, Approvals and Identity tabs with the real data', () => {
    assert.ok(shellHtml.includes('data-mu-tab="activity"') && shellHtml.includes('data-mu-tab="approvals"') && shellHtml.includes('data-mu-tab="identity"'), 'the three tabs exist with list / shield / fingerprint icons');
    assert.ok(chatJs.includes('CHAT_SCHED') && chatJs.includes('scheduled tasks'), 'the Activity tab lists the real scheduled tasks');
    assert.ok(chatJs.includes('CHAT_APPROVALS_SEED') && chatJs.includes("icon:'globe'") && chatJs.includes("a.icon==='globe'"), 'the Approvals tab seeds the real approvals with the globe icon');
    assert.ok(chatJs.includes('11.15.26') && chatJs.includes('12.07.26'), 'the Identity SOUL/MEMORY cards carry the real dates');
    assert.ok(chatJs.includes('mu-id-card soul') && chatJs.includes('mu-id-card memory'), 'the Identity tab has the SOUL and MEMORY cards');
    assert.ok(shellHtml.includes('id="mu-pill"') && shellHtml.includes('id="mu-pill-txt">Connected</span>'), 'the avatar pill carries Anuj + Connected for when the panel is closed');
  });

  test('the activity detail popup is a live view: title + badge, steps, subagent, real command + output', () => {
    assert.ok(chatJs.includes('function muActivityDetail(id)'), 'muActivityDetail exists');
    assert.ok(chatJs.includes("'In progress'") && chatJs.includes("'Complete'"), 'the popup badges In progress / Complete');
    assert.ok(chatJs.includes('Subagent'), 'the popup has a SUBAGENT section with the subagent\'s own steps');
    assert.ok(chatJs.includes('a.work.command') && chatJs.includes('a.work.output'), 'the popup shows the real command and its real output');
    assert.ok(chatJs.includes('if(MU.activityDetailId===id) muActivityDetail(id);'), 'muUpdateActivity re-renders the open popup live as the work progresses');
    assert.ok(chatJs.includes("status:'working'"), 'a working activity carries live steps');
  });

  test('the composer has no model picker and + opens a file picker; the new logo is everywhere', () => {
    assert.ok(chatJs.includes("const CHAT_LOGO='icons/ai-chat-icon.svg';"), 'CHAT_LOGO is the new orange chat-bubble icon');
    assert.ok(js.includes("copilot:'icons/ai-chat-icon.svg'"), 'the taskbar icon is the new logo');
    assert.ok(!js.includes('icons/claude-spark.svg'), 'the Claude spark is gone from page JS');
    assert.ok(exists('public/icons/ai-chat-icon.svg'), 'public/icons/ai-chat-icon.svg exists');
    assert.ok(chatJs.includes('function muFilePicker()') && chatJs.includes('function muRenderAttach()'), 'the + opens a file picker and the attachment chip renders');
    assert.ok(chatJs.includes('MU.attach'), 'the picked file is kept as MU.attach');
    assert.ok(chatJs.includes("'/home/anuj'"), 'the picker lists the real Ciago OS home files');
  });

  test('Settings has all eleven pages from the screenshots — no Messaging channels, no sign-out', () => {
    assert.ok(chatJs.includes("['general','General'],['browser','Browser'],['connectors','Connectors'],['wallet','Wallet'],['secure','Secure Store'],['permissions','Permissions'],['devices','Devices'],['data','Data controls'],['voice','Voice and avatar'],['help','Help and support'],['legal','Legal info']"), 'MU_SETTINGS lists exactly the eleven pages the user screenshotted');
    assert.ok(!chatJs.includes("['messaging'") && !chatJs.includes('Messaging channels'), 'no Messaging channels option');
    assert.ok(chatJs.includes("['Ctrl+K','Open Spotlight search']") && chatJs.includes("['Ctrl+,','Open Chat settings']") && chatJs.includes("['Ctrl+/','Open this list']"), 'the shortcuts popup matches the screenshot');
    assert.ok(chatJs.includes('function muOpenShortcuts()'), 'the shortcuts popup exists');
  });

  test('responsive on every size: container queries for cover/phone/fold/tablet/laptop, right panel collapses to the pill', () => {
    for (const q of ['1599px', '1199px', '839px', '479px', '359px']) {
      assert.ok(chatCss.includes('@container (max-width:' + q + ')'), 'container query for ' + q);
    }
    assert.ok(chatCss.includes('.mu-shell .mu-right{display:none}'), 'below laptop width the right panel is hidden by default');
    assert.ok(chatCss.includes('.mu-pill{position:absolute;top:64px;'), 'the avatar pill sits top centre, below the Dynamic Island');
    assert.ok(chatCss.includes('.mu-shell .mu-side{position:absolute;'), 'below fold width the sidebar becomes an overlay');
    assert.ok(chatCss.includes('.mu-shell .mu-set-layout{grid-template-columns:1fr}'), 'the Settings layout stacks to one column on small widths');
    assert.ok(!chatCss.includes('backdrop-filter:'), 'no backdrop-filter blur anywhere in the chat CSS (lag-free rule)');
    assert.ok(!chatJs.includes('requestAnimationFrame') && !chatJs.includes('setInterval'), 'no per-frame work in the chat JS (lag-free rule)');
  });

  test('every page shows the user\'s real data — no invented posts, ideas, goals or connections', () => {
    assert.ok(chatJs.includes('CHAT_IDEAS') && chatJs.includes('CHAT_GOALS') && chatJs.includes('CHAT_SCHED') && chatJs.includes('CHAT_APPROVALS_SEED'), 'ideas, goals, scheduled tasks and approvals all come from real seeds');
    assert.ok(chatJs.includes("fetch('/api/os/feed'"), 'the Feed page fetches the real GitHub feed');
    assert.ok(chatJs.includes('No spaces yet'), 'an empty Library is an honest empty state, not invented spaces');
    assert.ok(chatJs.includes('No devices found.'), 'an empty Devices list is an honest empty state');
    assert.ok(chatJs.includes('No activity yet') && chatJs.includes('No approvals yet.'), 'empty Activity/Approvals are honest empty states');
  });

  test('the chat UI writes nothing to KV: chats persist to localStorage only, exactly two fetches', () => {
    assert.ok(chatJs.includes("localStorage.setItem('ciago_chats'"), 'saved chats persist to localStorage');
    assert.ok(chatJs.includes("localStorage.setItem('ciago_chat_activity'"), 'activity persists to localStorage');
    assert.ok(!chatJs.includes("localStorage.setItem('ciago_chat_artifacts'"), 'artifacts are gone — nothing to persist for them');
    const fetches = chatJs.match(/fetch\(/g) || [];
    assert.equal(fetches.length, 2, 'the chat UI makes exactly two fetch calls');
    assert.ok(chatJs.includes("fetch('/api/os/chat'"), 'one fetch is the POST to /api/os/chat');
    assert.ok(chatJs.includes("fetch('/api/os/feed'"), 'the other fetch is the GET of the real feed');
    assert.ok(!chatJs.includes('ASSETS'), 'the chat UI never touches the KV binding');
    assert.ok(!chatJs.includes('kvPut'), 'the chat UI never calls the KV put helper');
    const wk = read('scripts/kv-worker.js');
    const hc = wk.slice(wk.indexOf('async function handleChat'), wk.indexOf('async function handleSec'));
    assert.ok(!hc.includes('.put('), 'handleChat writes nothing to KV');
    assert.ok(!hc.includes('ASSETS'), 'handleChat does not even reference the KV binding');
  });
});
"""


def fail(msg):
    print("FAIL:", msg)
    sys.exit(1)


def rep(text, old, new, count):
    n = text.count(old)
    if n != count:
        fail("expected %d occurrences of %r, got %d" % (count, old, n))
    return text.replace(old, new)


def main():
    p = ROOT / "tests/test.js"
    t = p.read_text(encoding="utf-8")

    # ---- deploy labels: previous deploy is now Chat sidebar pages / 47746366552 ----
    t = rep(t, OLD_RUN, NEW_RUN, 6)
    t = rep(t, "Chat UI rebuild is live", "Chat sidebar pages is live", 4)
    t = rep(t, "Last known deploy: <b>Chat UI rebuild</b>",
            "Last known deploy: <b>Chat sidebar pages</b>", 4)
    t = rep(t, "the deploy labels name Chat UI rebuild",
            "the deploy labels name Chat sidebar pages", 4)
    t = rep(t, "Feeds + CI/CD name the Chat UI rebuild deploy run",
            "Feeds + CI/CD name the Chat sidebar pages deploy run", 4)
    t = rep(t, "the Feeds card names Chat UI rebuild",
            "the Feeds card names Chat sidebar pages", 4)
    t = rep(t, "the Project Hub CI/CD tab names Chat UI rebuild",
            "the Project Hub CI/CD tab names Chat sidebar pages", 4)
    t = rep(t, "CI/CD names the real last deploy run (Chat UI rebuild)",
            "CI/CD names the real last deploy run (Chat sidebar pages)", 1)
    # The stale old-run check now pins the run before this one as gone.
    t = rep(t, "!" + "js.includes('" + OLD_OLD_RUN + "')",
            "!" + "js.includes('" + OLD_RUN + "')", 1)

    # ---- replace the sidebar-pages describe (runs to EOF) ----
    marker = ("describe('Chat sidebar pages \u2014 Search/Projects/Artifacts as sidebar "
              "pages, one scrollbar per page (user, 2026-12-07)', () => {")
    i = t.find(marker)
    if i < 0:
        fail("sidebar-pages describe marker not found in tests/test.js")
    t = t[:i] + NEW_DESCRIBE
    p.write_text(t, encoding="utf-8")

    # ---- post-checks ----
    t = p.read_text(encoding="utf-8")
    if t.count(OLD_RUN) != 1 or "!js.includes('" + OLD_RUN + "')" not in t:
        fail("the old run id should appear exactly once in tests/test.js (the gone-check)")
    for bad in ("mu-view-search", "mu-view-projects", "mu-view-artifacts",
                "muRenderSearch", "muRenderProjects", "muRenderArtifacts"):
        if bad in t:
            fail("leftover %r in tests/test.js" % bad)
    for good in ("muse.ai UI replication", NEW_RUN, "Chat sidebar pages",
                 "muSearchOverlay", "muRenderFeed", "muActivityDetail",
                 "ai-chat-icon.svg", "@container (max-width:479px)"):
        if good not in t:
            fail("missing %r in tests/test.js" % good)
    print("tests OK: deploy labels -> Chat sidebar pages / run %s" % NEW_RUN)
    print("tests OK: sidebar-pages describe replaced with the muse.ai replication describe")


if __name__ == "__main__":
    main()
