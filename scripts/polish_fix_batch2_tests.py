#!/usr/bin/env python3
"""Test updates for fix batch 2 (user-approved 2026-12-07).
Updates the pinning assertions that tracked the old behaviour (scheduled
tasks, approval history, 9-file context, 680px Settings card, old empty
state) and appends a new describe block pinning each fix.
Run once from the repo root; aborts if any anchor is missing (count != 1).
"""
import pathlib
import sys

ROOT = pathlib.Path('/home/hatch/workspace/ciago-os-portfolio')
p = ROOT / 'tests' / 'test.js'
src = p.read_text()

def rep(old, new):
    global src
    n = src.count(old)
    if n != 1:
        print(f'ABORT: anchor found {n}x (want 1): {old[:90]!r}')
        sys.exit(1)
    src = src.replace(old, new, 1)

# data/ciago-os.json joins the parse list (alphabetical: before company).
rep("""  'data/company.json',""",
    """  'data/ciago-os.json',
  'data/company.json',""")

# 3. Activity tab no longer lists scheduled tasks.
rep("""    assert.ok(chatJs.includes('CHAT_SCHED') && chatJs.includes('scheduled tasks'), 'the Activity tab lists the real scheduled tasks');""",
    """    assert.ok(!chatJs.includes('CHAT_SCHED') && !chatJs.includes('mu-sched-h') && !chatJs.includes('See all scheduled tasks'), 'no scheduled tasks are shown anywhere in the chat UI');""")

# 5. Approvals tab no longer seeds/renders history.
rep("""    assert.ok(chatJs.includes('CHAT_APPROVALS_SEED') && chatJs.includes("icon:'globe'") && chatJs.includes("a.icon==='globe'"), 'the Approvals tab seeds the real approvals with the globe icon');""",
    """    assert.ok(!chatJs.includes('CHAT_APPROVALS_SEED') && chatJs.includes('No approval history.'), 'the Approvals tab shows an honest empty state, not the old history');""")

# 5710: ideas/goals still come from real seeds; sched/approvals seeds are gone.
rep("""    assert.ok(chatJs.includes('CHAT_IDEAS') && chatJs.includes('CHAT_GOALS') && chatJs.includes('CHAT_SCHED') && chatJs.includes('CHAT_APPROVALS_SEED'), 'ideas, goals, scheduled tasks and approvals all come from real seeds');""",
    """    assert.ok(chatJs.includes('CHAT_IDEAS') && chatJs.includes('CHAT_GOALS'), 'ideas and goals come from real seeds');""")

# 5714: the Approvals empty state text changed.
rep("""    assert.ok(chatJs.includes('No activity yet') && chatJs.includes('No approvals yet.'), 'empty Activity/Approvals are honest empty states');""",
    """    assert.ok(chatJs.includes('No activity yet') && chatJs.includes('No approval history.'), 'empty Activity/Approvals are honest empty states');""")

# 7. Ten context files now, and the prompt covers the Ciago OS guide.
rep("""    assert.ok(wk.includes('CHAT_FILES = ["profile", "company", "projects", "experience", "education", "skills", "opensource", "socials", "system"]'), 'all nine data files are context');""",
    """    assert.ok(wk.includes('CHAT_FILES = ["profile", "company", "projects", "experience", "education", "skills", "opensource", "socials", "system", "ciago-os"]'), 'all ten data files are context');
    assert.ok(wk.includes('CIAGO-OS section describes Ciago OS itself'), 'the system prompt tells the model the guide covers the OS');""")

# 1. Settings card is 760px wide now.
rep("""    assert.ok(chatCss.includes('.mu-modal-card.mu-settings-card{width:min(680px,94%);height:min(560px,86%);max-height:86%;overflow:hidden;display:flex;flex-direction:column}'), 'the Settings popup has one fixed width and height');""",
    """    assert.ok(chatCss.includes('.mu-modal-card.mu-settings-card{width:min(760px,94%);height:min(560px,86%);max-height:86%;overflow:hidden;display:flex;flex-direction:column}'), 'the Settings popup has one fixed width and height');""")

p.write_text(src)
print('tests/test.js pinning assertions updated')

NEW = """
describe('Fix batch 2 — Settings width, dock full-screen gate, no scheduled tasks / approval history, crisp replies, Ciago OS guide, new resume + Bitbucket (user, 2026-12-07)', () => {
  const js = read('js/app.js');
  const css = read('css/styles.css');
  const wk = read('scripts/kv-worker.js');

  test('1. the Settings popup is wider (760px), still one fixed size; the chat window is untouched', () => {
    assert.ok(css.includes('.mu-modal-card.mu-settings-card{width:min(760px,94%);height:min(560px,86%);max-height:86%;overflow:hidden;display:flex;flex-direction:column}'), 'the Settings popup is 760px wide and still one fixed size');
    assert.ok(!css.includes('.mu-modal-card.mu-settings-card{width:min(680px,94%)'), 'the old 680px width is gone');
  });

  test('2. the side dock never opens while a window is maximised', () => {
    assert.ok(js.includes('function anyWinMax(){'), 'anyWinMax checks every window for the max class');
    assert.ok(js.includes("if(open && anyWinMax()) return;"), 'dockSetOpen refuses to open while a window is full screen');
    assert.ok(js.includes("if(hit && anyWinMax() && sd.classList.contains('open')) dockSetOpen(false);"), 'a window going full screen closes the dock');
    assert.ok(js.includes("w.classList.contains('max')"), 'the check is the maximised class');
  });

  test('4. the centred avatar pill stands out from the thread', () => {
    assert.ok(css.includes('.mu-pill{position:absolute;top:64px;left:50%;transform:translateX(-50%);z-index:8;display:flex;align-items:center;gap:8px;background:#2b2b2e;border:1px solid rgba(255,255,255,.38);'), 'the pill has a solid background and a strong border');
    assert.ok(css.includes('box-shadow:0 8px 24px rgba(0,0,0,.65)'), 'the pill has a shadow');
    assert.ok(css.includes('.mu-shell .mu-pill{top:56px;'), 'the pill is still top centre below the Dynamic Island on small widths');
  });

  test('6. AI reply text is crisp: sans-serif like the rest of the UI', () => {
    assert.ok(css.includes('.mu-bot{display:flex;gap:12px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;font-size:16px;line-height:1.65;max-width:100%}'), 'the reply uses the system sans stack at the same size');
    assert.ok(!css.includes(".mu-bot{display:flex;gap:12px;font-family:Georgia"), 'the serif reply face is gone');
  });

  test('7. the Ciago OS guide is in the chat context and in the deploy set', () => {
    const os = readJson('data/ciago-os.json');
    assert.strictEqual(os.apps.length, 20, 'the guide covers all 20 apps');
    const hub = os.apps.find(a => a.id === 'projecthub');
    assert.ok(hub && hub.what.includes('Developer Interaction Center'), 'Project Hub is described from the real code');
    assert.ok(JSON.stringify(os).length < 12000, 'the guide fits in the 12000-char context slice (got ' + JSON.stringify(os).length + ')');
    assert.ok(wk.includes('CIAGO-OS section describes Ciago OS itself'), 'the system prompt tells the model the guide covers the OS');
    const { execSync } = require('child_process');
    const out = execSync(
      'python3 -c "import sys; sys.path.insert(0, \\'scripts\\'); ' +
      'from make_kv_bulk import collect; ' +
      'print(\\'OK\\' if \\'data/ciago-os.json\\' in collect() else \\'MISSING\\')"',
      { cwd: ROOT }).toString().trim();
    assert.ok(out === 'OK', 'data/ciago-os.json must be collected for deploy, got: ' + out);
  });

  test('8. the new Linux/SRE resume is in place and the data matches it', () => {
    const pdf = fs.readFileSync(path.join(ROOT, 'public', 'Anuj_Resume.pdf'));
    assert.strictEqual(pdf.length, 136118, 'public/Anuj_Resume.pdf is the new Linux resume (got ' + pdf.length + ' bytes)');
    assert.strictEqual(pdf.slice(0, 4).toString(), '%PDF', 'it is a real PDF');
    const prof = readJson('data/profile.json');
    assert.strictEqual(prof.title, 'Software Engineer — Linux, SQL, Bash, SRE and Backend Systems', 'the title matches the new resume');
    assert.ok(prof.summary.includes('Linux, SQL and Bash for SRE'), 'the summary matches the new resume');
    const exp = readJson('data/experience.json');
    assert.strictEqual(exp[0].role, 'Founder', 'the Founder entry is kept first');
    assert.ok(exp.find(e => e.role.includes('Graduate Apprentice')) && exp.find(e => e.role.includes('Graduate Apprentice')).company === 'Reliance Jio', 'the Jio role matches the new resume');
    assert.strictEqual(exp.find(e => e.company.includes('Synapsesphere')).points.length, 7, 'Synapsesphere has all 7 new-resume bullets');
    const sk = readJson('data/skills.json');
    assert.ok(sk['Linux'] && sk['Linux'].includes('system profiling'), 'skills use the new resume Linux category');
    assert.ok(sk['SQL and Databases'] && sk['SQL and Databases'].includes('PostgreSQL'), 'skills use the new resume SQL category');
    assert.ok(!sk['DevOps and Cloud'] && !sk['Leadership and Growth'], 'the old skill categories are gone');
    const projs = readJson('data/projects.json');
    assert.strictEqual(projs.length, 10, 'the portfolio still has 10 projects');
  });

  test('8b. the chat knows all three accounts: GitHub, GitLab and Bitbucket', () => {
    const soc = readJson('data/socials.json');
    const gh = soc.find(x => x.label === 'GitHub');
    const gl = soc.find(x => x.label === 'GitLab');
    const bb = soc.find(x => x.label === 'Bitbucket');
    assert.ok(gh && gh.url === 'https://github.com/AnujTiwari-Student', 'GitHub is in the accounts data');
    assert.ok(gl && gl.url === 'https://gitlab.com/AnujTiwari-Student', 'GitLab is in the accounts data');
    assert.ok(bb && bb.url === 'https://bitbucket.org/anujtiwari-sre' && bb.handle === 'anujtiwari-sre', 'Bitbucket is in the accounts data with the workspace URL');
    assert.ok(bb.repos && bb.repos.includes('wexra') && bb.repos.includes('campus-meet'), 'the Bitbucket workspace repos are listed');
  });
});
"""

with open(p, 'a') as f:
    f.write(NEW)
print('new Fix batch 2 describe block appended')
