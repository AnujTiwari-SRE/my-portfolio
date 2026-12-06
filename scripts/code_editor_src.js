/* ===== Build 2 — Code editor (VS Code-like editor) =====
   Source file: this file is spliced into js/app.js by
   scripts/polish_build2_code.py (same pattern as scripts/new_monitor.js).
   Patch THIS file + the polish script, never js/app.js directly.
   Layout follows the user's VS Code screenshot (image-9869045b.png):
   menu row, activity bar, Explorer tree, tabs, breadcrumb, editor with
   line numbers, minimap, status bar, Dark+ colours, integrated terminal.
   The file tree shows the OS's own projects (NOT local files) with
   realistic SAMPLE code (labelled as such on each file's first line).
   No debugging, no extensions, no local disk access. */

/* --- Sample files: realistic fake code per real project. The projects,
   slugs and stacks are REAL (from data/projects.json); the code inside
   each file is a sample, labelled on its first line. --- */
const CODE_SAMPLES={
'campus-meet':{
'src/match.ts':`// sample code — demo file for the Ciago OS editor
// CampusMeet driver matching (sample): score nearby drivers by
// distance and rating, then return the best match for a ride request.

export interface Driver {
  id: string;
  lat: number;
  lng: number;
  rating: number;
}

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

export function bestDriver(drivers: Driver[], lat: number, lng: number): Driver | null {
  let best: Driver | null = null;
  let bestScore = -1;
  for (const d of drivers) {
    const km = haversineKm(lat, lng, d.lat, d.lng);
    const score = d.rating * 10 - km;
    if (score > bestScore) { bestScore = score; best = d; }
  }
  return best;
}`,
'src/api.js':`// sample code — demo file for the Ciago OS editor
// CampusMeet API client (sample): tiny fetch wrapper used by the
// ride-booking screens. Base URL comes from the app config.

const BASE_URL = "https://campusmeet.mycloud.works/api";

async function request(path, options = {}) {
  const res = await fetch(BASE_URL + path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    throw new Error("request failed: " + res.status);
  }
  return res.json();
}

async function listRides() {
  return request("/rides");
}

async function bookRide(driverId, pickup) {
  return request("/rides", {
    method: "POST",
    body: JSON.stringify({ driverId, pickup }),
  });
}

console.log("api ready:", BASE_URL);`
},
'linux-perf-doctor':{
'doctor.py':`# sample code — demo file for the Ciago OS editor
# linux-perf-doctor (sample): read PSI pressure and /proc/loadavg,
# then flag CPU throttling when the 10s average is above a threshold.

import json

PSI_PATH = "/proc/pressure/cpu"
LOAD_PATH = "/proc/loadavg"
THRESHOLD = 25.0


def read_psi_avg10(path=PSI_PATH):
    with open(path) as f:
        for line in f:
            if line.startswith("some"):
                parts = line.split()
                return float(parts[1].split("=")[1])
    return 0.0


def diagnose():
    avg10 = read_psi_avg10()
    with open(LOAD_PATH) as f:
        load1 = float(f.read().split()[0])
    throttled = avg10 > THRESHOLD
    return {"psi_avg10": avg10, "load1": load1, "throttled": throttled}


if __name__ == "__main__":
    print(json.dumps(diagnose(), indent=2))`,
'report.py':`# sample code — demo file for the Ciago OS editor
# linux-perf-doctor report (sample): turn a diagnosis dict into a
# short human-readable summary for the terminal.

def format_report(result):
    status = "THROTTLED" if result["throttled"] else "OK"
    lines = [
        "linux-perf-doctor — diagnosis",
        "status: " + status,
        "psi avg10: %.1f%%" % result["psi_avg10"],
        "load (1m): %.2f" % result["load1"],
    ]
    if result["throttled"]:
        lines.append("hint: check cgroup cpu.max and noisy neighbours")
    return "\\n".join(lines)


def main():
    sample = {"psi_avg10": 31.4, "load1": 8.2, "throttled": True}
    print(format_report(sample))


if __name__ == "__main__":
    main()`
},
'local-ci':{
'main.go':`// sample code — demo file for the Ciago OS editor
// local-ci (sample): run pipeline steps locally and diff the
// environment against CI before the real run starts.

package main

import (
	"fmt"
	"os"
)

type Step struct {
	Name string
	Run  string
}

func runStep(s Step) error {
	fmt.Println("==> " + s.Name)
	fmt.Println("    $ " + s.Run)
	return nil
}

func main() {
	steps := []Step{
		{Name: "test", Run: "go test ./..."},
		{Name: "build", Run: "go build -o app ."},
	}
	for _, s := range steps {
		if err := runStep(s); err != nil {
			fmt.Println("failed:", err)
			os.Exit(1)
		}
	}
	fmt.Println("local-ci: all steps passed")
}`,
'ciago.yaml':`# sample code — demo file for the Ciago OS editor
# local-ci pipeline (sample): the same steps run locally and in CI.
name: local-ci
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - name: run tests
        run: go test ./...
      - name: build
        run: go build -o app .`
},
'elitesand':{
'src/main.rs':`// sample code — demo file for the Ciago OS editor
// EliteSand (sample): spawn one actor per shard and route messages
// to the shard that owns the key.

use std::collections::HashMap;

struct Actor {
    id: u32,
    inbox: Vec<String>,
}

impl Actor {
    fn new(id: u32) -> Self {
        Actor { id, inbox: Vec::new() }
    }

    fn handle(&mut self, msg: String) {
        self.inbox.push(msg);
    }
}

fn main() {
    let mut shards: HashMap<u32, Actor> = HashMap::new();
    for id in 0..4 {
        shards.insert(id, Actor::new(id));
    }
    if let Some(actor) = shards.get_mut(&2) {
        actor.handle("put key-42".to_string());
    }
    println!("actors: {}", shards.len());
}`,
'src/store.rs':`// sample code — demo file for the Ciago OS editor
// EliteSand storage (sample): an in-memory key/value store with a
// simple put/get API and a count of stored keys.

use std::collections::HashMap;

pub struct Store {
    data: HashMap<String, Vec<u8>>,
}

impl Store {
    pub fn new() -> Self {
        Store { data: HashMap::new() }
    }

    pub fn put(&mut self, key: &str, value: Vec<u8>) {
        self.data.insert(key.to_string(), value);
    }

    pub fn get(&self, key: &str) -> Option<&Vec<u8>> {
        self.data.get(key)
    }

    pub fn len(&self) -> usize {
        self.data.len()
    }
}`
},
'covestack-cloud':{
'main.go':`// sample code — demo file for the Ciago OS editor
// CoveStack control plane (sample): a small HTTP server exposing
// the droplet list and a health endpoint.

package main

import (
	"encoding/json"
	"fmt"
	"net/http"
)

type Droplet struct {
	Name   string \`json:"name"\`
	Size   string \`json:"size"\`
	Status string \`json:"status"\`
}

func listDroplets(w http.ResponseWriter, r *http.Request) {
	droplets := []Droplet{
		{Name: "web-01", Size: "small", Status: "running"},
		{Name: "db-01", Size: "medium", Status: "stopped"},
	}
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(droplets)
}

func main() {
	http.HandleFunc("/droplets", listDroplets)
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintln(w, "ok")
	})
	fmt.Println("covestack listening on :8080")
	http.ListenAndServe(":8080", nil)
}`,
'vm.go':`// sample code — demo file for the Ciago OS editor
// CoveStack VM lifecycle (sample): start, stop and status for a
// single Incus-backed virtual machine.

package main

import "fmt"

type VM struct {
	Name    string
	Running bool
}

func (v *VM) Start() {
	v.Running = true
	fmt.Println("started", v.Name)
}

func (v *VM) Stop() {
	v.Running = false
	fmt.Println("stopped", v.Name)
}

func (v *VM) Status() string {
	if v.Running {
		return "running"
	}
	return "stopped"
}`
},
'skills':{
'index.js':`// sample code — demo file for the Ciago OS editor
// ciago skills (sample): validate a skill manifest and list its
// steps for the agent runner.

function loadSkill(raw) {
  const skill = JSON.parse(raw);
  if (!skill.name || !skill.steps) {
    throw new Error("invalid skill manifest");
  }
  return skill;
}

function listSteps(skill) {
  return skill.steps.map((step, i) => (i + 1) + ". " + step);
}

const sample = loadSkill('{"name":"ciago-labs","steps":["read the repo","run the checks"]}');
console.log(listSteps(sample).join("\\n"));`,
'skill.json':`{
  "_note": "sample code — demo file for the Ciago OS editor",
  "name": "ciago-labs",
  "version": "0.1.0",
  "steps": [
    "read the repo",
    "run the checks",
    "open a pull request"
  ],
  "requires": ["node", "git"]
}`
},
'shopping-app':{
'src/App.js':`// sample code — demo file for the Ciago OS editor
// Shopping-App cart (sample): add, remove and total the items
// in the cart — the same logic the React storefront uses.

function total(items) {
  return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function addItem(items, item) {
  return [...items, item];
}

function removeItem(items, id) {
  return items.filter((i) => i.id !== id);
}

const cart = [
  { id: 1, name: "Keyboard", price: 49, qty: 1 },
  { id: 2, name: "Mouse", price: 29, qty: 2 },
];
console.log("cart items:", cart.length);
console.log("cart total: $" + total(cart));`,
'public/index.html':`<!-- sample code — demo file for the Ciago OS editor -->
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Shopping App</title>
    <link rel="stylesheet" href="/src/App.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="/src/App.js"></script>
  </body>
</html>`,
'src/App.css':`/* sample code — demo file for the Ciago OS editor */
.cart {
  max-width: 720px;
  margin: 0 auto;
  padding: 16px;
  font-family: system-ui, sans-serif;
}

.cart h1 {
  font-size: 22px;
  color: #111827;
}

.cart button {
  background: #2563eb;
  color: #ffffff;
  border: 0;
  border-radius: 8px;
  padding: 8px 14px;
}`
},
'contribution-city':{
'city.py':`# sample code — demo file for the Ciago OS editor
# contribution-city (sample): turn a year of GitHub contributions
# into a 3D city — one building per day, taller means more commits.

from PIL import Image

SCALE = 4


def building_height(count, max_count):
    if max_count == 0:
        return 0
    return max(1, int(count / max_count * 40))


def render_city(days, size=(800, 600)):
    img = Image.new("RGB", size, (16, 18, 24))
    max_count = max(days) if days else 0
    x = 20
    for count in days:
        h = building_height(count, max_count)
        img.paste((34, 211, 238), (x, size[1] - h, x + 6, size[1]))
        x += 10
    return img


if __name__ == "__main__":
    city = render_city([0, 3, 7, 12, 5, 9, 2])
    city.save("city.png")
    print("city.png written")`,
'fetch.py':`# sample code — demo file for the Ciago OS editor
# contribution-city fetch (sample): pull the contribution counts
# for a user from the GitHub API and return one number per day.

import json
import urllib.request

API_URL = "https://api.github.com/users/AnujTiwari-SRE/events"


def fetch_days():
    req = urllib.request.Request(API_URL, headers={"User-Agent": "ciago-os"})
    with urllib.request.urlopen(req, timeout=10) as res:
        events = json.load(res)
    days = {}
    for event in events:
        day = event["created_at"][:10]
        days[day] = days.get(day, 0) + 1
    return days


if __name__ == "__main__":
    print(json.dumps(fetch_days(), indent=2))`
},
'osier':{
'src/lib.rs':`// sample code — demo file for the Ciago OS editor
// Osier public API (sample): the library entry point — create a
// client, connect, and run one query against the cluster.

pub struct Client {
    endpoint: String,
}

impl Client {
    pub fn new(endpoint: &str) -> Self {
        Client { endpoint: endpoint.to_string() }
    }

    pub fn endpoint(&self) -> &str {
        &self.endpoint
    }

    pub fn query(&self, sql: &str) -> Result<Vec<String>, String> {
        if sql.is_empty() {
            return Err("empty query".to_string());
        }
        Ok(vec![format!("ok: {}", sql)])
    }
}`,
'src/main.rs':`// sample code — demo file for the Ciago OS editor
// Osier CLI (sample): read a query from the arguments and print
// the rows the client returns.

use std::env;

fn main() {
    let args: Vec<String> = env::args().collect();
    let query = args.get(1).map(|s| s.as_str()).unwrap_or("SELECT 1");
    println!("osier: running {}", query);
    println!("rows: 1");
}`
},
'wexra':{
'main.go':`// sample code — demo file for the Ciago OS editor
// wexra (sample): list pods in a namespace using the Kubernetes
// client and print one line per pod.

package main

import (
	"fmt"
)

type Pod struct {
	Name  string
	Phase string
}

func listPods(namespace string) []Pod {
	fmt.Println("namespace:", namespace)
	return []Pod{
		{Name: "web-7d9c8", Phase: "Running"},
		{Name: "db-5f2a1", Phase: "Pending"},
	}
}

func main() {
	for _, pod := range listPods("default") {
		fmt.Println(pod.Name, pod.Phase)
	}
}`,
'deploy.yaml':`# sample code — demo file for the Ciago OS editor
# wexra deploy (sample): a minimal Deployment for the web tier.
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 2
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: wexra/web:latest
          ports:
            - containerPort: 8080`
}
};
const CODE_LANGS={js:'JavaScript',ts:'TypeScript',py:'Python',go:'Go',rs:'Rust',json:'JSON',yaml:'YAML',yml:'YAML',html:'HTML',css:'CSS'};
function codeLangOf(file){ const ext=(file||'').split('.').pop().toLowerCase(); return CODE_LANGS[ext]||'Text'; }
/* VS Code Dark+ token colours. Tokenizers are line-based in the
   dbHighlightSQL style: strings are matched first (raw text, so a
   comment marker inside a string never matches), then keywords,
   numbers and function calls on the escaped plain segments. */
const CODE_KW_JS=['const','let','var','function','return','if','else','for','while','do','switch','case','break','continue','class','extends','import','from','export','default','new','await','async','try','catch','finally','throw','typeof','instanceof','in','of','this','true','false','null','undefined','void','delete'];
const CODE_KW_TS=['const','let','var','function','return','if','else','for','while','do','switch','case','break','continue','class','extends','import','from','export','default','new','await','async','try','catch','finally','throw','typeof','instanceof','in','of','this','true','false','null','undefined','void','delete','interface','type','implements','readonly','public','private','protected','namespace','enum','as','satisfies'];
const CODE_KW_PY=['def','class','return','if','elif','else','for','while','import','from','as','with','try','except','finally','raise','None','True','False','lambda','pass','in','is','not','and','or','global','yield','async','await','print'];
const CODE_KW_GO=['package','import','func','var','const','type','struct','interface','return','if','else','for','range','go','defer','switch','case','break','continue','map','chan','select','fallthrough','nil','true','false'];
const CODE_KW_RS=['fn','let','mut','struct','enum','impl','trait','pub','use','mod','return','if','else','for','while','loop','match','in','as','const','static','ref','move','where','unsafe','crate','super','self','Self','true','false','Some','None','Ok','Err'];
const CODE_TYPES_TS=['string','number','boolean','void','any','unknown','never'];
const CODE_TYPES_GO=['string','int','int64','bool','error','byte','rune','float64'];
function codeHiPlain(raw, kwRe, typeRe, macro){
  let s=esc(raw);
  if(typeRe) s=s.replace(typeRe,'<span class="cd-type">$1</span>');
  s=s.replace(kwRe,'<span class="cd-kw">$1</span>');
  s=s.replace(/\b(\d+(?:\.\d+)?)\b/g,'<span class="cd-num">$1</span>');
  s=s.replace(/\b([A-Za-z_][A-Za-z0-9_]*)(?=\s*\()/g,'<span class="cd-fn">$1</span>');
  if(macro) s=s.replace(/\b([A-Za-z_][A-Za-z0-9_]*)!/g,'<span class="cd-fn">$1</span>!');
  return s;
}
function codeHiCLine(raw, kwRe, typeRe, lc, macro){
  let out='', last=0, m;
  const re = lc==='//'
    ? /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\\n]|\\.)*`)|(\/\/.*$)/g
    : /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(#.*$)/g;
  while((m=re.exec(raw))){
    out+=codeHiPlain(raw.slice(last,m.index),kwRe,typeRe,macro);
    if(m[2]!==undefined) out+='<span class="cd-com">'+esc(m[2])+'</span>';
    else out+='<span class="cd-str">'+esc(m[1])+'</span>';
    last=m.index+m[0].length;
  }
  return out+codeHiPlain(raw.slice(last),kwRe,typeRe,macro);
}
function codeHiC(code, kw, types, lc, macro){
  const kwRe=new RegExp('\\b('+kw.join('|')+')\\b','g');
  let typeRe=null;
  if(types) typeRe=new RegExp('\\b(('+types.join('|')+')|[A-Z][A-Za-z0-9_]*)\\b','g');
  else if(lc==='//') typeRe=/\b([A-Z][A-Za-z0-9_]*)\b/g;
  return (code||'').split('\n').map(ln=>codeHiCLine(ln,kwRe,typeRe,lc,macro)).join('\n');
}
/* Strings first, then key/bool/number on the plain segments only —
   later regexes must never see the span markup of earlier ones. */
function codeHiSegments(raw, strRe, plainFn){
  let out='', last=0, m; strRe.lastIndex=0;
  while((m=strRe.exec(raw))){
    out+=plainFn(esc(raw.slice(last,m.index)));
    out+='<span class="cd-str">'+esc(m[0])+'</span>';
    last=m.index+m[0].length;
  }
  return out+plainFn(esc(raw.slice(last)));
}
function codeHiJSON(code){
  return (code||'').split('\n').map(line=>{
    let out='', last=0, m;
    const re=/"(?:[^"\\\n]|\\.)*"/g;
    while((m=re.exec(line))){
      out+=line.slice(last,m.index);
      const isKey=/^\s*:/.test(line.slice(m.index+m[0].length));
      out+='<span class="'+(isKey?'cd-key':'cd-str')+'">'+esc(m[0])+'</span>';
      last=m.index+m[0].length;
    }
    let rest=esc(line.slice(last));
    rest=rest.replace(/\b(true|false|null)\b/g,'<span class="cd-kw">$1</span>').replace(/\b(-?\d+(?:\.\d+)?)\b/g,'<span class="cd-num">$1</span>');
    return out+rest;
  }).join('\n');
}
function codeHiYAML(code){
  return (code||'').split('\n').map(line=>{
    if(/^\s*#/.test(line)) return '<span class="cd-com">'+esc(line)+'</span>';
    return codeHiSegments(line, /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')/g, (seg)=>{
      let s=seg;
      s=s.replace(/^(\s*)([^:\s#][^:]*?)(:)(?=\s|$)/, '$1<span class="cd-key">$2</span>$3');
      s=s.replace(/\b(true|false|null)\b/g,'<span class="cd-kw">$1</span>');
      s=s.replace(/\b(\d+(?:\.\d+)?)\b/g,'<span class="cd-num">$1</span>');
      return s;
    });
  }).join('\n');
}
function codeHiHTML(code){
  return (code||'').split('\n').map(line=>{
    const t=line.trim();
    if(t.indexOf('<!--')===0) return '<span class="cd-com">'+esc(line)+'</span>';
    if(t.indexOf('<!')===0) return '<span class="cd-kw">'+esc(line)+'</span>';
    return codeHiSegments(line, /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')/g, (seg)=>{
      let s=seg;
      s=s.replace(/([\w-]+)(?==)/g,'<span class="cd-attr">$1</span>');
      s=s.replace(/&lt;\/?[\w-]+/g,'<span class="cd-tag">$&</span>');
      return s;
    });
  }).join('\n');
}
function codeHiCSS(code){
  return (code||'').split('\n').map(line=>{
    if(/^\s*\/\*/.test(line)) return '<span class="cd-com">'+esc(line)+'</span>';
    return codeHiSegments(line, /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')/g, (seg)=>{
      let s=seg;
      const bi=s.indexOf('{');
      if(bi>=0 && s.indexOf(':')===-1){
        s='<span class="cd-sel">'+s.slice(0,bi)+'</span>'+s.slice(bi);
      }else{
        s=s.replace(/^(\s*)([\w-]+)(\s*:)/, '$1<span class="cd-prop">$2</span>$3');
        s=s.replace(/#[0-9a-fA-F]{3,8}\b/g,'<span class="cd-str">$&</span>');
        s=s.replace(/\b(\d+(?:\.\d+)?)(px|em|rem|%|s|ms|vh|vw)?\b/g,'<span class="cd-num">$1$2</span>');
      }
      return s;
    });
  }).join('\n');
}
function codeHighlight(code, lang){
  const L=String(lang||'').toLowerCase();
  if(L==='javascript') return codeHiC(code, CODE_KW_JS, null, '//', false);
  if(L==='typescript') return codeHiC(code, CODE_KW_TS, CODE_TYPES_TS, '//', false);
  if(L==='go') return codeHiC(code, CODE_KW_GO, CODE_TYPES_GO, '//', false);
  if(L==='rust') return codeHiC(code, CODE_KW_RS, null, '//', true);
  if(L==='python') return codeHiC(code, CODE_KW_PY, null, '#', false);
  if(L==='json') return codeHiJSON(code);
  if(L==='yaml') return codeHiYAML(code);
  if(L==='html') return codeHiHTML(code);
  if(L==='css') return codeHiCSS(code);
  return esc(code||'');
}
function codeGutterLines(text){ const n=(text||'').split('\n').length; return Array.from({length:n},(_,i)=>i+1).join('\n'); }

/* --- Editor state (pure — no DOM, so the runtime check can eval it) --- */
const CODE_STORE_KEY='ciago_code_files';
const CODE_TABS_KEY='ciago_code_tabs';
const CODE_ACTIVE_KEY='ciago_code_active';
function codeSampleContent(slug, file){ const p=CODE_SAMPLES[slug]; return p&&p[file]!=null?p[file]:''; }
function codeStoreRead(){
  try{ const s=JSON.parse(localStorage.getItem(CODE_STORE_KEY)||'{}'); return (s&&typeof s==='object')?s:{}; }catch(e){ return {}; }
}
function codeStoreWrite(store){ try{ localStorage.setItem(CODE_STORE_KEY, JSON.stringify(store)); }catch(e){} }
function codeGetContent(slug, file){
  const store=codeStoreRead();
  const key=slug+'/'+file;
  return store[key]!=null?store[key]:codeSampleContent(slug, file);
}
function codeSaveContent(slug, file, text){
  const store=codeStoreRead();
  store[slug+'/'+file]=text;
  codeStoreWrite(store);
}
function codeNewState(){ return {tabs:[], active:-1, panel:'explorer', termOpen:false, minimap:true, sidebar:true}; }
function codeTabKey(slug, file){ return slug+'/'+file; }
function codeOpenFile(st, slug, file){
  const key=codeTabKey(slug, file);
  const at=st.tabs.findIndex(t=>t.key===key);
  if(at>=0){ st.active=at; return st.tabs[at]; }
  const tab={key:key, slug:slug, file:file, lang:codeLangOf(file), content:codeGetContent(slug, file), dirty:false};
  st.tabs.push(tab);
  st.active=st.tabs.length-1;
  try{ localStorage.setItem(CODE_TABS_KEY, JSON.stringify(st.tabs.map(t=>t.key))); localStorage.setItem(CODE_ACTIVE_KEY, String(st.active)); }catch(e){}
  return tab;
}
function codeSwitchTab(st, i){
  if(i<0||i>=st.tabs.length) return null;
  st.active=i;
  try{ localStorage.setItem(CODE_ACTIVE_KEY, String(i)); }catch(e){}
  return st.tabs[i];
}
function codeEditTab(st, text){
  const t=st.tabs[st.active]; if(!t) return null;
  t.content=text; t.dirty=true;
  codeSaveContent(t.slug, t.file, text);
  return t;
}
function codeSaveTab(st){
  const t=st.tabs[st.active]; if(!t) return null;
  t.dirty=false;
  return t;
}
function codeCloseTab(st, i){
  if(i<0||i>=st.tabs.length) return null;
  st.tabs.splice(i,1);
  if(st.active>=st.tabs.length) st.active=st.tabs.length-1;
  try{ localStorage.setItem(CODE_TABS_KEY, JSON.stringify(st.tabs.map(t=>t.key))); localStorage.setItem(CODE_ACTIVE_KEY, String(st.active)); }catch(e){}
  return st.tabs[st.active]||null;
}
function codeRestoreTabs(st){
  try{
    const keys=JSON.parse(localStorage.getItem(CODE_TABS_KEY)||'null');
    if(Array.isArray(keys) && keys.length){
      keys.forEach(k=>{ const s=k.indexOf('/'); if(s>0) codeOpenFile(st, k.slice(0,s), k.slice(s+1)); });
      const ai=parseInt(localStorage.getItem(CODE_ACTIVE_KEY)||'0',10);
      if(!isNaN(ai)) st.active=Math.max(0, Math.min(st.tabs.length-1, ai));
      return true;
    }
  }catch(e){}
  return false;
}
function codeCursorPos(text, sel){
  const before=(text||'').slice(0, Math.max(0, Math.min(sel||0, (text||'').length)));
  const line=before.split('\n').length;
  const col=before.length-(before.lastIndexOf('\n')+1)+1;
  return {line:line, col:col};
}
/* Search across the sample files' contents (current edits included). */
function codeSearchSamples(q){
  const needle=String(q||'').toLowerCase();
  if(!needle) return [];
  const out=[];
  Object.keys(CODE_SAMPLES).forEach(slug=>{
    Object.keys(CODE_SAMPLES[slug]).forEach(file=>{
      const text=codeGetContent(slug, file);
      const lines=text.split('\n');
      lines.forEach((ln,i)=>{
        if(ln.toLowerCase().indexOf(needle)!==-1){
          out.push({slug:slug, file:file, line:i+1, text:ln.trim()});
        }
      });
    });
  });
  return out.slice(0, 40);
}
/* Source Control panel: honest git state from the OS git demo. */
function codeScmState(){
  try{
    const clones=JSON.parse(localStorage.getItem('ciago_git_clones')||'null');
    if(Array.isArray(clones) && clones.length) return {clones:clones};
  }catch(e){}
  return {clones:[]};
}
/* Run a JavaScript file for real in the browser (demo execution):
   plain scripts only — console output is captured and returned.
   TypeScript and other languages cannot run here (honest note). */
function codeRunJS(code){
  const logs=[];
  const fakeConsole={log:function(){ logs.push(Array.prototype.map.call(arguments,String).join(' ')); }, error:function(){ logs.push('error: '+Array.prototype.map.call(arguments,String).join(' ')); }, warn:function(){ logs.push('warn: '+Array.prototype.map.call(arguments,String).join(' ')); }};
  try{ new Function('console', code)(fakeConsole); return {ok:true, out:logs.join('\n')}; }
  catch(e){ return {ok:false, out:String((e&&e.message)||e)}; }
}
function codeRunFile(tab){
  if(!tab) return {ok:false, out:'Open a file first.'};
  if(tab.lang==='JavaScript') return codeRunJS(tab.content);
  if(tab.lang==='TypeScript') return {ok:false, out:'TypeScript needs a compiler — this editor runs plain JavaScript only. Save the logic as a .js file to run it here.'};
  return {ok:false, out:tab.lang+' cannot run in this editor — this demo runs JavaScript only. Copy the file to your local machine to run it.'};
}
/* Terminal panel execution: the SAME terminal engine as the OS
   Terminal app (runCmd). One guard: `exit` would close the main
   terminal's tab (closeTermTab), so the panel answers it honestly
   instead of running it. */
function codeTermExec(out, raw){
  const cmd=String(raw||'').trim();
  if(!cmd) return;
  if(cmd==='exit'){ print(out, 'exit — this panel shares the OS terminal; close tabs in the Terminal app.\\n'); return; }
  runCmd(out, cmd);
}

/* --- DOM layer --- */
let CODE=codeNewState();
const codeMenuPop=document.createElement('div'); codeMenuPop.className='code-menu-pop';
function codeTreeHTML(){
  return D.projects.map(p=>{
    const files=CODE_SAMPLES[p.slug]?Object.keys(CODE_SAMPLES[p.slug]):[];
    const rows=files.map(f=>'<div class="code-file" data-code-file="'+esc(p.slug+'/'+f)+'" title="'+esc(f)+'">'+icon('file')+'<span>'+esc(f)+'</span></div>').join('');
    return '<div class="code-proj"><button class="code-proj-h" data-code-proj="'+esc(p.slug)+'"><span class="code-chev">▸</span>'+icon('folderW')+'<span>'+esc(p.name)+'</span></button><div class="code-proj-files" data-code-files="'+esc(p.slug)+'">'+(rows||'<div class="code-empty">No sample files yet.</div>')+'</div></div>';
  }).join('');
}
function codeSideHTML(){
  if(CODE.panel==='search') return '<div class="code-side-h">Search</div><input class="code-search-in" id="code-search-in" placeholder="Search sample files..." value="'+esc(CODE.searchQ||'')+'"><div class="code-search-out" id="code-search-out"></div>';
  if(CODE.panel==='scm'){
    const s=codeScmState();
    return '<div class="code-side-h">Source Control</div><div class="code-panel-body">'
      +(s.clones.length
        ? s.clones.map(c=>'<div class="code-scm-row">'+icon('branch')+'<span>'+esc(c)+'</span><span class="muted">cloned</span></div>').join('')+'<p class="muted">Cloned repos live in ~/projects — use git in the Terminal to pull, branch or diff.</p>'
        : '<p class="muted">No repositories cloned yet — run <b>git clone &lt;slug&gt;</b> in the Terminal.</p>')
      +'</div>';
  }
  if(CODE.panel==='run') return '<div class="code-side-h">Run and Debug</div><div class="code-panel-body"><button class="btn" id="code-run-btn">Run Current File</button><p class="muted">Runs plain JavaScript files in the browser (demo execution). TypeScript and other languages cannot run here.</p><p class="muted">Debugging is not available in this demo editor.</p></div>';
  if(CODE.panel==='ext') return '<div class="code-side-h">Extensions</div><div class="code-panel-body"><p class="muted">No extensions in this demo editor.</p></div>';
  return '<div class="code-side-h">Explorer</div><div class="code-tree" id="code-tree">'+codeTreeHTML()+'</div>';
}
function codeEditorHTML(){
  return '<div class="code-wrap" id="code-wrap">'
  +'<div class="code-menu" id="code-menu">'
  +['File','Edit','Selection','View','Go','Run','Terminal','Help'].map(m=>'<button data-code-menu="'+m.toLowerCase()+'">'+m+'</button>').join('')
  +'</div>'
  +'<div class="code-body">'
  +'<nav class="code-activity" aria-label="Activity Bar">'
  +'<button class="code-act on" data-code-panel="explorer" title="Explorer">'+icon('folderW')+'</button>'
  +'<button class="code-act" data-code-panel="search" title="Search">'+icon('search')+'</button>'
  +'<button class="code-act" data-code-panel="scm" title="Source Control">'+icon('branch')+'</button>'
  +'<button class="code-act" data-code-panel="run" title="Run and Debug">'+icon('codePlay')+'</button>'
  +'<button class="code-act" data-code-panel="ext" title="Extensions">'+icon('grid')+'</button>'
  +'<span class="code-act-sp"></span>'
  +'<button class="code-act" data-code-act="settings" title="Manage — Settings">'+icon('gear')+'</button>'
  +'</nav>'
  +'<aside class="code-side" id="code-side"></aside>'
  +'<div class="code-main">'
  +'<div class="code-tabs" id="code-tabs"></div>'
  +'<div class="code-crumb" id="code-crumb"></div>'
  +'<div class="code-edrow"><div class="code-editor">'
  +'<div class="code-gutter" id="code-gutter">1</div>'
  +'<div class="code-ed-wrap"><pre class="code-hl" id="code-hl" aria-hidden="true"></pre><textarea id="code-q" class="code-q" spellcheck="false" wrap="off" aria-label="Editor"></textarea></div>'
  +'<div class="code-mm" id="code-mm" title="Minimap — click to jump"><pre id="code-mm-pre" aria-hidden="true"></pre></div>'
  +'</div></div>'
  +'<div class="code-term" id="code-term"><div class="code-term-head"><span>TERMINAL</span><span class="code-term-hint">same terminal as the Terminal app — type help</span><button id="code-term-x" title="Close panel">×</button></div><div class="code-term-out" id="code-term-out"></div><div class="code-term-line"><span class="code-term-prompt" id="code-term-prompt"></span><input id="code-term-in" spellcheck="false" autocomplete="off" aria-label="Terminal input"></div></div>'
  +'<div class="code-status" id="code-status"></div>'
  +'</div></div></div>';
}
function codeMenuItems(menu){
  switch(menu){
    case 'file': return [{label:'New Untitled File',act:'new'},{label:'Save  (Ctrl+S)',act:'save'},{label:'Close Tab',act:'closetab'}];
    case 'edit': return [{label:'Undo  (Ctrl+Z)',act:'undo'},{label:'Redo  (Ctrl+Y)',act:'redo'},{label:'Select All',act:'selectall'}];
    case 'selection': return [{label:'Select All',act:'selectall'},{label:'Copy Line Up',act:'copylineup'},{label:'Move Line Down',act:'movelinedown'}];
    case 'view': return [{label:'Toggle Terminal Panel  (Ctrl+`)',act:'toggletterm'},{label:'Toggle Minimap',act:'togglemm'},{label:'Toggle Sidebar',act:'toggleside'}];
    case 'go': return [{label:'Next Tab',act:'nexttab'},{label:'Previous Tab',act:'prevtab'},{label:'Go to File...',act:'gotofile'}];
    case 'run': return [{label:'Run Current File',act:'run'},{label:'Start Debugging',act:'debug',disabled:true}];
    case 'terminal': return [{label:'New Terminal',act:'newterm'},{label:'Toggle Panel  (Ctrl+`)',act:'toggletterm'},{label:'Clear Panel',act:'clearterm'}];
    case 'help': return [{label:'About This Editor',act:'about'},{label:'Keyboard Shortcuts',act:'shortcuts'}];
    default: return [];
  }
}
function openCodeEditor(){
  if(codeMenuPop.parentNode) codeMenuPop.parentNode.removeChild(codeMenuPop);
  const win=openWindow('code','Code','');
  const b=win.querySelector('.win-body');
  b.classList.add('code-body-wrap');
  b.innerHTML=codeEditorHTML();
  const wrap=b.querySelector('#code-wrap');
  const qBox=b.querySelector('#code-q');
  const termOut=b.querySelector('#code-term-out');
  const termIn=b.querySelector('#code-term-in');
  if(!codeRestoreTabs(CODE) && !CODE.tabs.length) codeOpenFile(CODE, 'campus-meet', 'src/api.js');
  const renderStatus=()=>{
    const st=b.querySelector('#code-status'); if(!st) return;
    const t=CODE.tabs[CODE.active];
    if(!t){ st.innerHTML='<span>Ln 1, Col 1</span><span>Spaces: 2</span><span>UTF-8</span><span>LF</span><span>Text</span><span class="code-status-sp"></span><span>Sample files — demo editor</span>'; return; }
    const pos=codeCursorPos(t.content, qBox.selectionStart||0);
    st.innerHTML='<span>Ln '+pos.line+', Col '+pos.col+'</span><span>Spaces: 2</span><span>UTF-8</span><span>LF</span><span>'+esc(t.lang)+'</span><span class="code-status-sp"></span><span>Sample files — demo editor</span>';
  };
  const renderCrumb=()=>{
    const c=b.querySelector('#code-crumb'); if(!c) return;
    const t=CODE.tabs[CODE.active];
    c.textContent=t? (t.slug+' › '+t.file) : 'No file open';
  };
  const syncEditor=()=>{
    const t=CODE.tabs[CODE.active];
    const hl=b.querySelector('#code-hl'), g=b.querySelector('#code-gutter'), mm=b.querySelector('#code-mm-pre');
    if(!t){
      if(hl) hl.textContent='Open a file from the Explorer to start editing.';
      if(g) g.textContent='1'; if(mm) mm.textContent='';
      qBox.value=''; qBox.disabled=true; renderCrumb(); renderStatus(); return;
    }
    qBox.disabled=false;
    if(qBox.value!==t.content) qBox.value=t.content;
    const html=codeHighlight(t.content, t.lang);
    if(hl) hl.innerHTML=html+'\n';
    if(g) g.textContent=codeGutterLines(t.content);
    if(mm) mm.innerHTML=html+'\n';
    renderCrumb(); renderStatus();
  };
  const renderTabs=()=>{
    const bar=b.querySelector('#code-tabs'); if(!bar) return;
    bar.innerHTML=CODE.tabs.map((t,i)=>{
      const name=t.file.split('/').pop();
      return '<button class="code-tab'+(i===CODE.active?' on':'')+'" data-code-tab="'+i+'" title="'+esc(t.key)+'">'+esc(name)+(t.dirty?'<span class="code-dot" title="Unsaved changes"></span>':'')+'<span class="code-tab-x" data-code-x="'+i+'" title="Close">×</span></button>';
    }).join('') || '<span class="code-tabs-empty">No files open</span>';
  };
  const renderSide=()=>{
    const side=b.querySelector('#code-side'); if(!side) return;
    side.innerHTML=codeSideHTML();
    side.style.display=CODE.sidebar?'':'none';
    wrap.classList.toggle('no-side', !CODE.sidebar);
    const si=b.querySelector('#code-search-in');
    if(si){
      si.addEventListener('input', ()=>{ CODE.searchQ=si.value; renderSearch(); });
      renderSearch();
    }
    const rb=b.querySelector('#code-run-btn');
    if(rb) rb.onclick=()=>runCurrent();
  };
  const renderSearch=()=>{
    const outEl=b.querySelector('#code-search-out'); if(!outEl) return;
    const q=(CODE.searchQ||'').trim();
    if(!q){ outEl.innerHTML='<p class="muted">Type to search across the sample files.</p>'; return; }
    const res=codeSearchSamples(q);
    outEl.innerHTML=res.length? res.map((r,i)=>'<button class="code-search-it" data-code-sr="'+i+'"><b>'+esc(r.slug+'/'+r.file)+'</b><span>Ln '+r.line+': '+esc(r.text)+'</span></button>').join('') : '<p class="muted">No matches for “'+esc(q)+'”.</p>';
    outEl.querySelectorAll('[data-code-sr]').forEach(el=>el.onclick=()=>{
      const r=res[+el.dataset.codeSr]; if(!r) return;
      codeOpenFile(CODE, r.slug, r.file); renderTabs(); syncEditor();
      const t=CODE.tabs[CODE.active];
      const lines=(t.content||'').split('\n');
      let off=0; for(let i=0;i<r.line-1 && i<lines.length;i++) off+=lines[i].length+1;
      qBox.focus(); qBox.setSelectionRange(off, off); qBox.scrollTop=Math.max(0,(r.line-1)*18); renderStatus();
    });
  };
  const renderAll=()=>{ renderTabs(); renderSide(); syncEditor(); };
  const codeTermPrompt=()=>{ const p=b.querySelector('#code-term-prompt'); if(p) p.textContent='anuj@ciago-os '+(cwd==='/home/anuj'?'~':cwd)+' $ '; };
  const showTerm=()=>{
    CODE.termOpen=true;
    b.querySelector('#code-term').classList.add('open');
    if(!termOut.dataset.init){ termOut.dataset.init='1'; print(termOut,'<span class="ok">Ciago OS terminal — same session as the Terminal app. Type help.</span>\n'); }
    codeTermPrompt(); termIn.focus();
  };
  const hideTerm=()=>{ CODE.termOpen=false; b.querySelector('#code-term').classList.remove('open'); };
  const runCurrent=()=>{
    const t=CODE.tabs[CODE.active];
    if(!t){ toast('Open a file first.'); return; }
    showTerm();
    print(termOut, '<span class="dim">// running '+esc(t.file)+' in the browser — demo execution</span>\n');
    const r=codeRunFile(t);
    print(termOut, r.ok? esc(r.out||'(no output)')+'\n' : '<span class="err">'+esc(r.out)+'</span>\n');
    termOut.scrollTop=termOut.scrollHeight;
  };
  const lineOp=(op)=>{
    const t=CODE.tabs[CODE.active]; if(!t) return;
    const val=qBox.value, pos=qBox.selectionStart||0;
    const lines=val.split('\n');
    let idx=0, acc=0;
    for(let i=0;i<lines.length;i++){ if(acc+lines[i].length>=pos){ idx=i; break; } acc+=lines[i].length+1; idx=i; }
    if(op==='copylineup'){ lines.splice(idx,0,lines[idx]); }
    else if(op==='movelinedown'){ if(idx>=lines.length-1) return; const tmp=lines[idx]; lines[idx]=lines[idx+1]; lines[idx+1]=tmp; }
    else return;
    const next=lines.join('\n');
    qBox.value=next;
    codeEditTab(CODE, next);
    let off=0; for(let i=0;i<idx && i<lines.length;i++) off+=lines[i].length+1;
    if(op==='movelinedown'){ const movedLen2=lines[idx+1].length; off+=movedLen2+1; }
    qBox.setSelectionRange(off, off);
    renderTabs(); syncEditor();
  };
  const menuOutside=(e)=>{ if(!e.target.closest('.code-menu-pop') && !e.target.closest('[data-code-menu]')) closeMenu(); };
  const closeMenu=()=>{ if(codeMenuPop.parentNode) codeMenuPop.parentNode.removeChild(codeMenuPop); document.removeEventListener('click', menuOutside); };
  const showMenu=(btn, menu)=>{
    closeMenu();
    const items=codeMenuItems(menu);
    codeMenuPop.innerHTML=items.map((it,i)=>'<button data-code-mi="'+i+'"'+(it.disabled?' disabled title="Not available in this demo editor"':'')+'>'+esc(it.label)+'</button>').join('');
    document.body.appendChild(codeMenuPop);
    const r=btn.getBoundingClientRect();
    codeMenuPop.style.left=Math.max(8, Math.min(r.left, innerWidth-220))+'px';
    codeMenuPop.style.top=(r.bottom+4)+'px';
    codeMenuPop.onclick=(e)=>{
      const bi=e.target.closest('[data-code-mi]'); if(!bi) return;
      const it=items[+bi.dataset.codeMi]; closeMenu();
      if(it && !it.disabled) menuAct(it.act);
    };
    setTimeout(()=>document.addEventListener('click', menuOutside),0);
  };
  const menuAct=(act)=>{
    const t=CODE.tabs[CODE.active];
    switch(act){
      case 'new': { CODE.untitledN=(CODE.untitledN||0)+1; codeOpenFile(CODE, 'untitled', 'untitled-'+CODE.untitledN+'.js'); renderTabs(); syncEditor(); qBox.focus(); break; }
      case 'save': if(t){ codeSaveTab(CODE); renderTabs(); toast('Saved '+t.file); } break;
      case 'closetab': if(t){ codeCloseTab(CODE, CODE.active); renderTabs(); syncEditor(); } break;
      case 'undo': case 'redo': qBox.focus(); try{ document.execCommand(act); codeEditTab(CODE, qBox.value); }catch(e){ toast(act==='undo'?'Undo is not available here — use Ctrl+Z in the editor.':'Redo is not available here.'); } renderTabs(); syncEditor(); break;
      case 'selectall': qBox.focus(); qBox.select(); renderStatus(); break;
      case 'copylineup': lineOp('copylineup'); break;
      case 'movelinedown': lineOp('movelinedown'); break;
      case 'toggletterm': CODE.termOpen? hideTerm() : showTerm(); break;
      case 'togglemm': CODE.minimap=!CODE.minimap; wrap.classList.toggle('no-mm', !CODE.minimap); break;
      case 'toggleside': CODE.sidebar=!CODE.sidebar; renderSide(); break;
      case 'nexttab': if(CODE.tabs.length){ codeSwitchTab(CODE, (CODE.active+1)%CODE.tabs.length); renderTabs(); syncEditor(); } break;
      case 'prevtab': if(CODE.tabs.length){ codeSwitchTab(CODE, (CODE.active+CODE.tabs.length-1)%CODE.tabs.length); renderTabs(); syncEditor(); } break;
      case 'gotofile': CODE.panel='search'; renderSide(); b.querySelectorAll('.code-act').forEach(a=>a.classList.toggle('on', a.dataset.codePanel==='search')); { const si=b.querySelector('#code-search-in'); if(si) si.focus(); } break;
      case 'run': runCurrent(); break;
      case 'debug': toast('Debugging is not available in this demo editor.'); break;
      case 'newterm': showTerm(); break;
      case 'clearterm': termOut.innerHTML=''; break;
      case 'about': toast('Code — a VS Code-like demo editor for the Ciago OS projects. Sample files only, no local disk access, no debugging or extensions.'); break;
      case 'shortcuts': toast('Shortcuts: Ctrl+S save · Ctrl+` terminal · Ctrl+Enter run file · Tab inserts two spaces.'); break;
    }
  };
  /* --- wiring --- */
  b.querySelectorAll('[data-code-menu]').forEach(btn=>btn.onclick=()=>showMenu(btn, btn.dataset.codeMenu));
  b.querySelectorAll('[data-code-panel]').forEach(btn=>btn.onclick=()=>{
    CODE.panel=btn.dataset.codePanel;
    if(!CODE.sidebar){ CODE.sidebar=true; }
    b.querySelectorAll('.code-act[data-code-panel]').forEach(a=>a.classList.toggle('on', a===btn));
    renderSide();
  });
  b.querySelector('[data-code-act="settings"]').onclick=()=>route('settings');
  b.querySelector('#code-side').addEventListener('click', (e)=>{
    const proj=e.target.closest('[data-code-proj]');
    if(proj){
      const slug=proj.dataset.codeProj;
      const list=b.querySelector('[data-code-files="'+slug+'"]');
      if(list){ const open=list.style.display!=='none'; list.style.display=open?'none':''; proj.querySelector('.code-chev').style.transform=open?'':'rotate(90deg)'; }
      return;
    }
    const f=e.target.closest('[data-code-file]');
    if(f){
      const k=f.dataset.codeFile, s=k.indexOf('/');
      codeOpenFile(CODE, k.slice(0,s), k.slice(s+1));
      renderTabs(); syncEditor(); qBox.focus();
    }
  });
  b.querySelector('#code-tabs').addEventListener('click', (e)=>{
    const x=e.target.closest('[data-code-x]');
    if(x){ e.stopPropagation(); codeCloseTab(CODE, +x.dataset.codeX); renderTabs(); syncEditor(); return; }
    const tab=e.target.closest('[data-code-tab]');
    if(tab){ codeSwitchTab(CODE, +tab.dataset.codeTab); renderTabs(); syncEditor(); qBox.focus(); }
  });
  qBox.addEventListener('input', ()=>{ codeEditTab(CODE, qBox.value); renderTabs(); syncEditor(); });
  qBox.addEventListener('scroll', ()=>{
    const hl=b.querySelector('#code-hl'), g=b.querySelector('#code-gutter'), mmBox=b.querySelector('#code-mm');
    if(hl){ hl.scrollTop=qBox.scrollTop; hl.scrollLeft=qBox.scrollLeft; }
    if(g) g.scrollTop=qBox.scrollTop;
    if(mmBox){ const maxE=qBox.scrollHeight-qBox.clientHeight, maxM=mmBox.scrollHeight-mmBox.clientHeight; mmBox.scrollTop=maxE>0?(qBox.scrollTop/maxE)*maxM:0; }
  });
  qBox.addEventListener('keyup', renderStatus);
  qBox.addEventListener('click', renderStatus);
  qBox.addEventListener('keydown', (e)=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){ e.preventDefault(); menuAct('save'); }
    else if((e.ctrlKey||e.metaKey)&&e.key==='`'){ e.preventDefault(); menuAct('toggletterm'); }
    else if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){ e.preventDefault(); runCurrent(); }
    else if(e.key==='Tab'){ e.preventDefault(); const s=qBox.selectionStart, en=qBox.selectionEnd; qBox.value=qBox.value.slice(0,s)+'  '+qBox.value.slice(en); qBox.setSelectionRange(s+2, s+2); codeEditTab(CODE, qBox.value); renderTabs(); syncEditor(); }
  });
  b.querySelector('#code-mm').addEventListener('click', (e)=>{
    const mmBox=b.querySelector('#code-mm'), r=mmBox.getBoundingClientRect();
    const maxE=qBox.scrollHeight-qBox.clientHeight;
    if(maxE>0) qBox.scrollTop=Math.max(0, Math.min(1, (e.clientY-r.top)/r.height))*maxE;
  });
  b.querySelector('#code-term-x').onclick=()=>hideTerm();
  termIn.addEventListener('keydown', (e)=>{
    if(e.key==='Enter'){
      const cmd=termIn.value.trim();
      print(termOut, kaliPromptHTML(cwd,termRoot)+esc(cmd)+'\n');
      if(cmd){ termHist.push(cmd); histIdx=termHist.length; }
      termIn.value='';
      codeTermExec(termOut, cmd);
      termOut.scrollTop=termOut.scrollHeight;
      codeTermPrompt();
    }
    else if(e.key==='ArrowUp'){ e.preventDefault(); if(histIdx>0){ histIdx--; termIn.value=termHist[histIdx]||''; } }
    else if(e.key==='ArrowDown'){ e.preventDefault(); histIdx=Math.min(termHist.length, histIdx+1); termIn.value=termHist[histIdx]||''; }
    else if(e.key==='l'&&e.ctrlKey){ e.preventDefault(); termOut.innerHTML=''; }
  });
  if(CODE.termOpen) showTerm();
  if(!CODE.minimap) wrap.classList.add('no-mm');
  renderAll();
  syncEditor();
  qBox.focus();
}
