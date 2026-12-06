#!/usr/bin/env python3
"""Build 3 patch 3: update deploy-label pins in tests/test.js + add Build 3 describe."""
import pathlib

ROOT = pathlib.Path("/home/hatch/workspace/ciago-os-portfolio")
P = ROOT / "tests/test.js"
src = P.read_text()

reps = [
    ("the deploy labels name Browser fix 10", "the deploy labels name Build 3 NVIDIA Chat", 3),
    ("Feeds + CI/CD name the Browser fix 10 deploy run", "Feeds + CI/CD name the Build 3 NVIDIA Chat deploy run", 3),
    ("the Feeds card names Browser fix 10", "the Feeds card names Build 3 NVIDIA Chat", 3),
    ("the Project Hub CI/CD tab names Browser fix 10", "the Project Hub CI/CD tab names Build 3 NVIDIA Chat", 3),
    ("Latest deploy — Browser fix 10 is live", "Latest deploy — Build 3 NVIDIA Chat is live", 3),
    ("Last known deploy: <b>Browser fix 10</b>", "Last known deploy: <b>Build 3 NVIDIA Chat</b>", 3),
    ("CI/CD names the real last deploy run (Browser fix 10)", "CI/CD names the real last deploy run (Build 3 NVIDIA Chat)", 1),
    ("47676677422", "47679826742", 5),
]
for old, new, want in reps:
    got = src.count(old)
    assert got == want, f"{old!r}: expected {want}, got {got}"
    src = src.replace(old, new)

# The iteration-10 describe name is history, not a label pin — it must survive.
assert src.count("Browser fix 10") == 1, "expected 1 leftover (the iteration-10 describe name), got %d" % src.count("Browser fix 10")
assert "Browser fix 10 — rewriteJsImports" in src

BUILD3_TESTS = """
describe('Build 3 — NVIDIA Chat (POST /api/os/chat)', () => {
  const wk = read('scripts/kv-worker.js');
  const js = read('js/app.js');
  test('the worker has a POST /api/os/chat endpoint relaying to NVIDIA', () => {
    assert.ok(wk.includes('if (p === "/api/os/chat") return handleChat(req, env);'), 'the route is registered next to /api/os/ai');
    assert.ok(wk.includes('async function handleChat(req, env)'), 'handleChat exists');
    assert.ok(wk.includes('https://integrate.api.nvidia.com/v1/chat/completions'), 'it calls the NVIDIA OpenAI-compatible endpoint');
    assert.ok(wk.includes('"nvidia/nemotron-3-ultra-550b-a55b"'), 'the model is Nemotron 3 Ultra 550B');
    assert.ok(wk.includes('CHAT_MAX_TOKENS = 512'), 'max_tokens is generous (512) — the model reasons first, and a 16-token budget returned null content');
  });
  test('the endpoint is rate-limited and never leaks the key', () => {
    assert.ok(wk.includes('rateLimited(ip, "chat", 10, 60 * 1000)'), 'chat has its own 10/min per-IP bucket');
    assert.ok(wk.includes('env.NVIDIA_API_KEY'), 'the key is read from the Worker secret binding');
    assert.ok(!wk.includes('nvapi-'), 'no NVIDIA key literal is in the worker');
    assert.ok(!js.includes('nvapi-'), 'no NVIDIA key literal is in page JS');
    assert.ok(wk.includes('chat is not configured yet'), 'a missing secret is an honest 503, not a silent fallback');
  });
  test('the system context is built from data/*.json in KV', () => {
    assert.ok(wk.includes('CHAT_FILES = ["profile", "company", "projects", "experience", "education", "skills", "opensource", "socials", "system"]'), 'all nine data files are context');
    assert.ok(wk.includes('kvGet(env, "data/" + f + ".json")'), 'context is read from KV, so editing data/*.json + redeploy updates it');
    assert.ok(wk.includes('never invent facts'), 'the system prompt forbids inventing');
  });
  test('the UI wires ChatGPT and the terminal ask command to the endpoint', () => {
    assert.ok(js.includes("fetch('/api/os/chat'"), 'copilotAsk posts to /api/os/chat');
    assert.ok(js.includes('async function copilotAsk(q, mode)'), 'copilotAsk exists');
    assert.ok(js.includes('CO_HIST'), 'a short conversation history is sent');
    assert.ok(js.includes("thinking.textContent=await copilotAsk(q,'ask')"), 'the popover asks the remote endpoint');
    assert.ok(js.includes('esc(await copilotAsk(q, mode))'), 'the terminal ask command asks the remote endpoint');
    assert.ok(js.includes('Answered locally; NVIDIA chat is unavailable right now.'), 'a failed remote call falls back to the local answerer, labelled honestly');
    assert.ok(js.includes('function copilotAnswer(q, mode)'), 'the local answerer is kept for explain mode and the fallback');
  });
  test('the deploy labels name Build 3 NVIDIA Chat', () => {
    assert.ok(js.includes('47679826742'), 'Feeds + CI/CD name the Build 3 deploy run');
    assert.ok(js.includes('Latest deploy — Build 3 NVIDIA Chat is live'), 'the Feeds card names Build 3');
    assert.ok(js.includes('Last known deploy: <b>Build 3 NVIDIA Chat</b>'), 'the Project Hub CI/CD tab names Build 3');
  });
});
"""
assert "Build 3 — NVIDIA Chat" not in src, "Build 3 describe already present"
src = src.rstrip() + "\n" + BUILD3_TESTS
P.write_text(src)
print("tests/test.js patched: labels + Build 3 describe")
