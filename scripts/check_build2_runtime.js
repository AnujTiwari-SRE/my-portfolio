#!/usr/bin/env node
/* Build 2 runtime check (no browser): evals the REAL Code editor pure
   slice (CodeMirror 6 rebuild) + the REAL terminal path (splitCommands,
   runCmd, runCmdOne, fileList, fileContent) from js/app.js against mocks,
   and proves the editor + terminal panel behaviour end to end.
   Run: node scripts/check_build2_runtime.js */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(ROOT, 'js', 'app.js'), 'utf8');

function slice(fromMarker, toMarker) {
  const a = js.indexOf(fromMarker);
  if (a === -1) throw new Error('marker missing: ' + fromMarker);
  const b = toMarker ? js.indexOf(toMarker, a) : js.length;
  if (b === -1) throw new Error('end marker missing: ' + toMarker);
  return js.slice(a, b);
}
function lineStarting(prefix) {
  const line = js.split('\n').find((l) => l.indexOf(prefix) === 0);
  if (!line) throw new Error('line missing: ' + prefix);
  return line;
}

// Real data (the same data/*.json the site reads).
function readJson(rel) { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); }
const D = {
  profile: readJson('data/profile.json'),
  experience: readJson('data/experience.json'),
  education: readJson('data/education.json'),
  projects: readJson('data/projects.json'),
  skills: readJson('data/skills.json'),
  opensource: readJson('data/opensource.json'),
  company: readJson('data/company.json'),
  socials: readJson('data/socials.json'),
};

// Real slices.
const pure = slice(
  '/* ===== Build 2 — Code editor (VS Code-like editor) =====',
  '/* --- DOM layer --- */',
);
const escFn = lineStarting('const esc = s =>');
const splitQuotedFn = lineStarting('function splitQuoted(');
const term = slice('function splitCommands(raw){', '/* ---------- init ---------- */');
const fileFns = (() => {
  const a = js.indexOf('function fileList(path){');
  const b = js.indexOf('\nfunction ', js.indexOf('function fileContent(name, path){'));
  return js.slice(a, b);
})();

const stubSrc = [
  'var D = ' + JSON.stringify(D) + ';',
  'var APPJS = ' + JSON.stringify(js) + ';',
  // localStorage mock.
  'var __store = {};',
  'var localStorage = { getItem: function(k){ return k in __store ? __store[k] : null; }, setItem: function(k,v){ __store[k]=String(v); }, removeItem: function(k){ delete __store[k]; } };',
  // Output sink (print appends, like the real one writes to an element).
  'function print(out, html){ out.innerHTML = (out.innerHTML||"") + html; }',
  'function toast(){}',
  'function saveFlags(){}',
  'function setTermTitle(){}',
  'var closeTermTabCalled = false;',
  'function closeTermTab(){ closeTermTabCalled = true; }',
  'function route(){}',
  'function openWindow(){}',
  'function deskList(){ return []; }',
  'var SSH_KEYS = null;',
  'var gitClones = [];',
  'var cwd = "/home/anuj";',
  'var termRoot = false;',
  'var flags = {flag:false, idor:false, root:false};',
  'var INSTRUCTION_TXT = "(instruction text)";',
  'var DESK = {files:{}, dirs:{}};',
  'var VFS = {"/home/anuj":["Desktop","Documents","Downloads","Projects","README.txt","about.txt","experience.log","skills.json","stats.txt","education.txt","contact.txt","instruction.txt",".ssh",".flag.txt"]};',
].join('\n');

const testSrc = [
  'var failures = 0, passes = 0;',
  'function ok(c, name){ if(c){ passes++; console.log("PASS " + name); } else { failures++; console.log("FAIL " + name); } }',
  '// 1. samples cover all 10 real projects, labelled as sample code',
  'var slugs = D.projects.map(function(p){ return p.slug; });',
  'ok(slugs.length === 10, "10 real projects in data/projects.json");',
  'var allSamples = true, minFiles = true;',
  'slugs.forEach(function(s){ if(!CODE_SAMPLES[s]) allSamples = false; else if(Object.keys(CODE_SAMPLES[s]).length < 2) minFiles = false; });',
  'ok(allSamples, "CODE_SAMPLES has all 10 projects");',
  'ok(minFiles, "every project has at least 2 sample files");',
  'var labelled = true, firstLine = true;',
  'Object.keys(CODE_SAMPLES).forEach(function(s){ Object.keys(CODE_SAMPLES[s]).forEach(function(f){ var c = CODE_SAMPLES[s][f]; if(c.indexOf("sample code — demo file for the Ciago OS editor") === -1) labelled = false; if(c.split("\\n").slice(0,3).join("\\n").indexOf("sample code") === -1) firstLine = false; }); });',
  'ok(labelled, "every sample file is labelled as sample code");',
  'ok(firstLine, "the sample label is within the first 3 lines of every file (JSON puts it on line 2 — no comments in JSON)");',
  '// 2. open a sample file: tab created, language detected by extension',
  'var st = codeNewState();',
  'codeOpenFile(st, "linux-perf-doctor", "doctor.py");',
  'var t = st.tabs[st.active];',
  'ok(t && t.file === "doctor.py" && t.lang === "Python", "opening doctor.py creates a Python tab");',
  'ok(codeLangOf("src/api.js") === "JavaScript" && codeLangOf("src/match.ts") === "TypeScript" && codeLangOf("skill.json") === "JSON" && codeLangOf("ciago.yaml") === "YAML" && codeLangOf("notes.md") === "Markdown", "language detection by extension (js/ts/json/yaml/md)");',
  'ok(codeLangKeyOf("src/api.js") === "js" && codeLangKeyOf("src/match.ts") === "ts" && codeLangKeyOf("notes.md") === "md" && codeLangKeyOf("file.txt") === null, "CodeMirror language keys map extensions, unknown files get plain text");',
  '// 3. tab switching keeps each file content',
  'codeOpenFile(st, "campus-meet", "src/api.js");',
  'codeSwitchTab(st, 0);',
  'ok(st.tabs[st.active].file === "doctor.py" && st.tabs[st.active].content.indexOf("def diagnose") !== -1, "switching back keeps doctor.py content");',
  'codeSwitchTab(st, 1);',
  'ok(st.tabs[st.active].file === "src/api.js", "switching forward keeps src/api.js");',
  '// 4. editing marks dirty + saves to localStorage',
  'var before = st.tabs[st.active].content;',
  'codeEditTab(st, before + "\\n// edited");',
  'ok(st.tabs[st.active].dirty === true, "editing marks the tab dirty");',
  'var saved = JSON.parse(localStorage.getItem("ciago_code_files") || "{}");',
  'ok(saved["campus-meet/src/api.js"] && saved["campus-meet/src/api.js"].indexOf("// edited") !== -1, "edit saves to localStorage ciago_code_files");',
  '// 5. search across workspace contents',
  'var hits = codeSearchSamples("match");',
  'ok(hits.length > 0 && hits[0].slug === "campus-meet", "search finds campus-meet for \\"match\\"");',
  '// 6. source control state from the OS git demo',
  'localStorage.setItem("ciago_git_clones", JSON.stringify(["campus-meet"]));',
  'var scm = codeScmState();',
  'ok(scm.clones.indexOf("campus-meet") !== -1 && scm.clones.length === 1, "SCM state reads ciago_git_clones");',
  '// 7. workspace file ops: create / rename / delete / Reset Workspace',
  'codeCreateFile("local", "notes.md", "# hello");',
  'var ws = codeWorkspaceList();',
  'var local = ws.filter(function(g){ return g.slug === "local"; })[0];',
  'ok(local && local.files.indexOf("notes.md") !== -1, "a created file appears in Local Files");',
  'codeRenameFile("local", "notes.md", "todo.md");',
  'var local2 = codeWorkspaceList().filter(function(g){ return g.slug === "local"; })[0];',
  'ok(local2.files.indexOf("todo.md") !== -1 && local2.files.indexOf("notes.md") === -1, "rename moves the file and keeps it listed");',
  'ok(codeGetContent("local", "todo.md") === "# hello", "rename keeps the file content");',
  'codeDeleteFile("local", "todo.md");',
  'var local3 = codeWorkspaceList().filter(function(g){ return g.slug === "local"; })[0];',
  'ok(local3.files.indexOf("todo.md") === -1, "delete removes the local file");',
  'codeDeleteFile("campus-meet", "src/api.js");',
  'ok(codeWorkspaceList().filter(function(g){ return g.slug === "campus-meet"; })[0].files.indexOf("src/api.js") === -1, "deleting a sample file hides it");',
  'codeResetWorkspace();',
  'ok(codeWorkspaceList().filter(function(g){ return g.slug === "campus-meet"; })[0].files.indexOf("src/api.js") !== -1, "Reset Workspace restores the hidden sample file");',
  'ok(codeWorkspaceList().filter(function(g){ return g.slug === "local"; })[0].files.length === 0, "Reset Workspace clears local files");',
  '// 8. Run: Worker source executes JS for real; Piston payloads are pinned',
  'var wsrc = codeRunJSSource(\'console.log("hi"); console.log(1+1);\');',
  'var got = null;',
  'new Function("postMessage", wsrc)(function(m){ got = m; });',
  'ok(got && got.type === "done" && got.out === "hi\\n2", "the Worker source executes JS with captured console (hi, 2)");',
  'var pGo = codePistonPayload("Go", "package main");',
  'ok(pGo && pGo.language === "go" && pGo.version === "1.16.2" && pGo.files[0].name === "main.go", "Go Piston payload is pinned (go 1.16.2, main.go)");',
  'var pPy = codePistonPayload("Python", "print(1)");',
  'ok(pPy && pPy.language === "python" && pPy.version === "3.10.0", "Python Piston payload is pinned (python 3.10.0)");',
  'var pTs = codePistonPayload("TypeScript", "console.log(1)");',
  'ok(pTs && pTs.language === "typescript" && pTs.version === "5.0.3", "TypeScript Piston payload is pinned (typescript 5.0.3)");',
  'var pRs = codePistonPayload("Rust", "fn main(){}");',
  'ok(pRs && pRs.language === "rust" && pRs.version === "1.68.2", "Rust Piston payload is pinned (rust 1.68.2)");',
  'var rJs = codeRunFile({lang:"JavaScript", content:""});',
  'ok(rJs.ok === true && rJs.worker === true, "Run routes JavaScript to the Worker");',
  'var rGo = codeRunFile({lang:"Go", content:""});',
  'ok(rGo.ok === true && rGo.piston === true && rGo.lang === "Go", "Run routes Go to Piston");',
  'var rMd = codeRunFile({lang:"Markdown", content:""});',
  'ok(rMd.ok === false && rMd.out.indexOf("cannot run") !== -1, "Run on a Markdown file gives an honest cannot-run note");',
  '// 9. terminal panel: the real runCmd',
  'var out = {innerHTML:""};',
  'codeTermExec(out, "help");',
  'ok(out.innerHTML.indexOf("code, browser") !== -1, "terminal panel runs help through the real command path (lists the code command)");',
  'out = {innerHTML:""};',
  'codeTermExec(out, "ls");',
  'ok(out.innerHTML.indexOf("Desktop") !== -1, "terminal panel runs ls and lists the real home entries");',
  'out = {innerHTML:""};',
  'closeTermTabCalled = false;',
  'codeTermExec(out, "exit");',
  'ok(out.innerHTML.indexOf("shares the OS terminal") !== -1 && closeTermTabCalled === false, "exit in the panel is intercepted honestly and does not close the main terminal tab");',
  '// 10. cursor position',
  'var pos = codeCursorPos("a\\nbc", 3);',
  'ok(pos.line === 2 && pos.col === 2, "cursor position Ln 2, Col 2 for offset 3");',
  '// 11. labels + taskbar (string checks on the app source)',
  'ok(APPJS.indexOf("47679826742") !== -1, "Feeds + CI/CD name the Build 3 NVIDIA Chat deploy run");',
  'ok(APPJS.indexOf("Latest deploy — Build 3 NVIDIA Chat is live") !== -1, "the Feeds card names Build 3 NVIDIA Chat");',
  'ok(APPJS.indexOf("Last known deploy: <b>Build 3 NVIDIA Chat</b>") !== -1, "the Project Hub CI/CD tab names Build 3 NVIDIA Chat");',
  'ok(APPJS.indexOf("const TASKBAR_DEFAULT=[\'home\',\'terminal\',\'music\',\'contact\',\'projecthub\',\'dbstudio\',\'browser\',\'code\',\'widgets\'];") !== -1, "TASKBAR_DEFAULT is the new list with code after browser");',
  'ok(APPJS.indexOf("[\'Code\',\'code\',\'code\']") !== -1, "AG_APPS has the Code app");',
  'ok(APPJS.indexOf("codeTermExec(termOut, cmd)") !== -1, "the editor panel input goes through codeTermExec");',
  'console.log("---");',
  'console.log(passes + " passed, " + failures + " failed");',
  'if(failures) process.exitCode = 1;',
].join('\n');

const src = [stubSrc, escFn, splitQuotedFn, pure, fileFns, term, testSrc].join('\n');
try {
  eval(src);
} catch (e) {
  console.error('RUNTIME CHECK CRASHED:', e && e.stack || e);
  process.exitCode = 1;
}
