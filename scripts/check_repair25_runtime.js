// One-off runtime check for Repair 25: extract feOrigDir + its dependencies
// from js/app.js and run them in Node with mocks, proving the /home tree
// resolves at runtime (not just in a string assertion).
const fs = require('fs');
const src = fs.readFileSync('js/app.js', 'utf8');

function extract(re, name) {
  const m = src.match(re);
  if (!m) throw new Error('could not extract ' + name);
  return m[0];
}
// VFS literal (up to the closing "};" of the const)
const vfsSrc = extract(/const VFS = \{[\s\S]*?\n\};/, 'VFS');
// The functions we need (feFull, feBaseList, feOrigDir, fileList)
const feFullSrc = extract(/function feFull\(path, name\)\{[\s\S]*?\n\}/, 'feFull');
const feBaseListSrc = extract(/function feBaseList\(path\)\{[\s\S]*?\n\}/, 'feBaseList');
const feOrigDirSrc = extract(/function feOrigDir\(eff\)\{[\s\S]*?\n\}/, 'feOrigDir');
const fileListSrc = extract(/function fileList\(path\)\{[\s\S]*?\n\}/, 'fileList');

// Mocks for the browser/data layer
const D = { projects: [
  {slug:'campus-meet'},{slug:'linux-perf-doctor'},{slug:'local-ci'},{slug:'elitesand'},
  {slug:'covestack-cloud'},{slug:'skills'},{slug:'shopping-app'},{slug:'contribution-city'}
]};
const SSH_KEYS = null;
const extraFolders = {};
const feState = { names:{}, gone:{}, moved:{}, trash:[] };
const deskList = () => ['README.md','Projects','Resume.pdf','guestbook.log','Trash'];

const sandbox = { VFS: null, D, SSH_KEYS, extraFolders, feState, deskList };
const code = vfsSrc + '\n' + feFullSrc + '\n' + feBaseListSrc + '\n' + feOrigDirSrc + '\n' + fileListSrc +
  '\n;module.exports={feOrigDir, feBaseList, fileList};';
const mod = { exports: {} };
new Function('module','exports','VFS','D','SSH_KEYS','extraFolders','feState','deskList',
  code.replace('const VFS', 'var VFS'))(mod, mod.exports, null, D, SSH_KEYS, extraFolders, feState, deskList);
const { feOrigDir, feBaseList, fileList } = mod.exports;

const cases = [
  ['/home/anuj', '/home/anuj'],
  ['/home/anuj/projects', '/home/anuj/projects'],
  ['/home/anuj/experience', '/home/anuj/experience'],
  ['/home/anuj/skills', '/home/anuj/skills'],
  ['/home/anuj/Desktop', '/home/anuj/Desktop'],
  ['/home/anuj/.ssh', '/home/anuj/.ssh'],
  ['/home', '/home'],
  ['/root', '/root'],
  ['/etc', '/etc'],
  ['/var', '/var'],
  ['/var/log', '/var/log'],
  ['/', '/'],
  ['/home/anuj/nope', null],
  ['/home/anuj/projects/nope', null],
  ['/nope', null],
];
let fail = 0;
for (const [input, want] of cases) {
  const got = feOrigDir(input);
  const ok = got === want;
  if (!ok) fail++;
  console.log((ok ? 'PASS' : 'FAIL') + ' feOrigDir(' + input + ') = ' + JSON.stringify(got) + ' (want ' + JSON.stringify(want) + ')');
}
// feBaseList on the Projects folder must return the 8 project .md files
const proj = feBaseList('/home/anuj/projects');
console.log((proj.length === 8 ? 'PASS' : 'FAIL') + ' feBaseList(/home/anuj/projects) = ' + proj.length + ' files: ' + proj.join(','));
if (proj.length !== 8) fail++;
const home = feBaseList('/home/anuj');
console.log((home.length === 14 ? 'PASS' : 'FAIL') + ' feBaseList(/home/anuj) = ' + home.length + ' items');
if (home.length !== 14) fail++;
const desk = feBaseList('/home/anuj/Desktop');
console.log((desk.length === 5 ? 'PASS' : 'FAIL') + ' feBaseList(/home/anuj/Desktop) = ' + desk.length + ' items');
if (desk.length !== 5) fail++;
console.log(fail === 0 ? 'ALL RUNTIME CHECKS PASS' : fail + ' RUNTIME CHECK(S) FAILED');
process.exit(fail === 0 ? 0 : 1);
