#!/usr/bin/env python3
"""Repair 14, part 5: tests. Updates the old monitor/btop/widget assertions
that pinned the simulated values, and appends the Repair round 14 describe.
"""
import io

P = '/home/hatch/workspace/ciago-os-portfolio/tests/test.js'
s = io.open(P, encoding='utf-8').read()

def rep(old, new, count=1):
    global s
    n = s.count(old)
    assert n == count, 'anchor count %d (want %d) for: %r' % (n, count, old[:90])
    s = s.replace(old, new)

# 1. The old monitor test pinned the simulated footer.
rep("""  test('System Monitor: 1s updates, labelled demo (not real hardware telemetry), process list', () => {
    const js = read('js/app.js');
    for (const needle of ['function openMonitor()', "case 'monitor'", 'performance.memory', 'are simulated in your browser', 'tm-edge', 'tm-svc', '/api/os/sysinfo', 'tm-canvas', 'setInterval']) {
      assert.ok(js.includes(needle), `System Monitor missing: ${needle}`);
    }
  });""",
"""  test('System Monitor: 1s updates, real browser numbers, process list', () => {
    const js = read('js/app.js');
    for (const needle of ['function openMonitor()', "case 'monitor'", 'mainThreadLoad', 'jsHeapInfo', 'A browser cannot measure per-window CPU or memory', 'tm-edge', 'tm-svc', '/api/os/sysinfo', 'tm-canvas', 'setInterval']) {
      assert.ok(js.includes(needle), `System Monitor missing: ${needle}`);
    }
  });""")

# 2. btop test: the simulated-CPU label is gone; MAIN is the main-thread load.
rep("""    assert.ok(js.includes("CPU simulated in-browser"), 'btop labels its simulated CPU honestly');""",
"""    assert.ok(js.includes('MAIN is this tab') && js.includes('main-thread load'), 'btop labels MAIN as this tab\\u2019s main-thread load, not system CPU');
    assert.ok(!js.includes('CPU simulated in-browser'), 'no simulated CPU label left in btop');""")

# 3. Old Conky widget labels: CPU card is now a real main-thread number.
rep("""    assert.ok(js.includes('Simulated in-browser'), 'the CPU widget labels its simulated numbers honestly');
    assert.ok(js.includes('JS heap — real'), 'the Memory widget says when its number is the real JS heap');""",
"""    assert.ok(js.includes('Main thread'), 'the old CPU card now labels its real main-thread number');
    assert.ok(js.includes('JS heap — real'), 'the Memory widget says when its number is the real JS heap');
    assert.ok(!js.includes('Simulated in-browser'), 'no simulated label left in the old widget code');""")

# 4. Monitor columns sort by Name, Status, Opened, Size now.
rep("""    assert.ok(js.includes('data-sort="name"') && js.includes('data-sort="cpu"') && js.includes('data-sort="mem"'), 'process columns sort by Name, CPU, Memory');""",
"""    assert.ok(js.includes('data-sort="name"') && js.includes('data-sort="status"') && js.includes('data-sort="opened"') && js.includes('data-sort="size"'), 'process columns sort by Name, Status, Opened, Size');""")
rep("""    assert.ok(js.includes('cpuHist.length>60'), 'the graph keeps 60 seconds of history');""",
"""    assert.ok(js.includes('mainHist.length>60'), 'the graph keeps 60 seconds of history');""")

# 5. Monitor polish test: no Disk/Network columns any more.
rep("""    for (const needle of ['tm-status', 'tm-table-wrap', 'data-sort="disk"', 'data-sort="net"', 'Mbps', 'widgetsRail', 'rgba(96,205,255,.14)']) {""",
"""    for (const needle of ['tm-status', 'tm-table-wrap', 'data-sort="status"', 'data-sort="opened"', 'data-sort="size"', 'widgetsRail', 'rgba(96,205,255,.14)']) {""")

R14 = '''
describe('Repair round 14 (user, 2026-12-04 12:10 IST): real numbers in monitor, btop and System widget — no local agent, browser/edge APIs only', () => {
  const grabFn = (src, name) => {
    const start = src.indexOf('function ' + name);
    const brace = src.indexOf('{', start);
    let i = brace, depth = 0, j = i;
    for (; j < src.length; j++) { if (src[j] === '{') depth++; if (src[j] === '}') { depth--; if (depth === 0) { j++; break; } } }
    return src.slice(start, j);
  };
  const monitorSrc = () => {
    const js = read('js/app.js');
    return js.slice(js.indexOf('function openMonitor()'), js.indexOf('function searchItems()'));
  };
  const btopSrc = () => {
    const js = read('js/app.js');
    return js.slice(js.indexOf('async function openBtop(out)'), js.indexOf('async function printFetch(out)'));
  };

  test('the shared real-number helpers exist (main-thread load, heap, battery, storage, latency)', () => {
    const js = read('js/app.js');
    for (const needle of ['function mtlLoadFromGaps(gaps)', 'function mainThreadLoad()', 'function jsHeapInfo()', 'function getBatteryInfo()', 'function getStorageInfo()', 'function measureLatency()', 'function netConnInfo()', 'function fmtAgo(ms)', 'function fmtBytes(bytes)', 'function winStatus(id)', 'function winSize(id)', 'requestAnimationFrame']) {
      assert.ok(js.includes(needle), `helper missing: ${needle}`);
    }
  });

  test('the main-thread load math is right on synthetic frame gaps', () => {
    const js = read('js/app.js');
    const mtlLoadFromGaps = eval('(' + grabFn(js, 'mtlLoadFromGaps') + ')');
    assert.strictEqual(mtlLoadFromGaps([]), 0, 'no frames, no load');
    assert.strictEqual(mtlLoadFromGaps(Array(60).fill(16.7)), 0, 'a steady 60fps stream is ~0% load');
    assert.strictEqual(mtlLoadFromGaps(Array(10).fill(100)), 83, 'every frame 100ms late is ~83% busy (got ' + mtlLoadFromGaps(Array(10).fill(100)) + ')');
    assert.strictEqual(mtlLoadFromGaps([16.7, 16.7, 50]), 40, 'one 50ms gap in three frames is 40% busy');
    assert.strictEqual(mtlLoadFromGaps([16.7, 16.7, 16.7, 16.7, 100]), 50, 'one 100ms gap in five frames is 50% busy');
    assert.ok(mtlLoadFromGaps(Array(10).fill(500)) <= 100, 'load is capped at 100%');
    const fmtAgo = eval('(' + grabFn(js, 'fmtAgo') + ')');
    assert.strictEqual(fmtAgo(5000), '5s', '5s');
    assert.strictEqual(fmtAgo(134000), '2m 14s', '2m 14s');
    assert.strictEqual(fmtAgo(3720000), '1h 02m', '1h 02m');
    assert.strictEqual(fmtAgo(-1), '\\u2014', 'an unknown open time shows an em dash');
  });

  test('the Processes table shows real window facts, not fake CPU/Memory/Disk/Network', () => {
    const mon = monitorSrc();
    for (const needle of ['data-sort="status"', 'data-sort="opened"', 'data-sort="size"', 'winStatus(id)', 'fmtAgo', '_openedAt', 'A browser cannot measure per-window CPU or memory']) {
      assert.ok(mon.includes(needle), `Processes table missing: ${needle}`);
    }
    for (const banned of ['procVals', 'Math.random', 'Math.sin', 'data-sort="cpu"', 'data-sort="disk"', 'data-sort="net"', 'Mbps', '(simulated)']) {
      assert.ok(!mon.includes(banned), `Processes table must not contain: ${banned}`);
    }
    const srcMon = read('scripts/new_monitor.js');
    assert.ok(srcMon.includes('data-sort="status"') && srcMon.includes('winStatus(id)'), 'the monitor source carries the same real columns');
    assert.ok(!srcMon.includes('Math.random') && !srcMon.includes('procVals'), 'the monitor source has no fake values either');
  });

  test('the Performance tab plots the real main-thread load and the real JS heap, with a real Device block', () => {
    const mon = monitorSrc();
    const css = read('css/styles.css');
    for (const needle of ['data-res="main"', 'data-res="heap"', 'Main thread', 'JS heap', 'mainThreadLoad()', 'jsHeapInfo()', 'tm-device', 'hardwareConcurrency', 'getBatteryInfo', 'getStorageInfo', 'measureLatency', 'netConnInfo', 'tm-graph-msg', 'JS heap is not available in this browser']) {
      assert.ok(mon.includes(needle), `Performance tab missing: ${needle}`);
    }
    assert.ok(!mon.includes('(simulated)'), 'no simulated label anywhere in the monitor');
    assert.ok(css.includes('.tm-device{display:flex;') && css.includes('.tm-graph-msg{position:absolute;'), 'the Device block and the heap message are styled');
    const calCss = read('scripts/new_taskman_calendar.css');
    assert.ok(calCss.includes('.tm-device{display:flex;'), 'the Device block CSS is in the calendar CSS too');
  });

  test('btop shows MAIN (main-thread load) and MEM (real heap) with real device rows', () => {
    const bt = btopSrc();
    for (const needle of ['MAIN ', 'MEM ', 'mainThreadLoad()', 'jsHeapInfo()', 'Cores', 'Battery', 'Storage', 'Net ', 'getBatteryInfo', 'getStorageInfo', 'measureLatency', 'MAIN is this tab', 'JS heap not available in this browser']) {
      assert.ok(bt.includes(needle), `btop missing: ${needle}`);
    }
    for (const banned of ['Math.random', 'Math.sin', 'CPU simulated in-browser', 'let cpu=32']) {
      assert.ok(!bt.includes(banned), `btop must not contain: ${banned}`);
    }
    const js = read('js/app.js');
    assert.ok(js.includes("e.key==='q'") && js.includes("e.key==='p'"), 'q still quits and p still pauses btop');
  });

  test('the System widget ring is Main thread, driven by the shared helper', () => {
    const js = read('js/app.js');
    assert.ok(js.includes("wg2Ring('main'"), 'the System widget builds a main ring, not a cpu ring');
    assert.ok(js.includes("({main:'Main thread'"), 'the ring is labelled Main thread');
    assert.ok(js.includes("setRing('main',main)"), 'the ring is painted from the main-thread load');
    assert.ok(!js.includes("setRing('cpu'"), 'no cpu ring is painted any more');
    assert.ok(!js.includes('CPU % not reported by the edge'), 'the old edge-CPU note is gone');
    assert.ok(!js.includes('SYSINFO.cpu'), 'nothing reads a CPU field from sysinfo any more');
  });

  test('no Math.random() or sine-wave numbers remain in the monitor/btop/widget code paths', () => {
    const js = read('js/app.js');
    const paths = [
      ['openMonitor (js/app.js)', monitorSrc()],
      ['openMonitor (new_monitor.js)', read('scripts/new_monitor.js')],
      ['openBtop', btopSrc()],
      ['wg2Paint', grabFn(js, 'wg2Paint')],
      ['tickWidgets', grabFn(js, 'tickWidgets')],
      ['renderConky', grabFn(js, 'renderConky')],
    ];
    for (const [name, src] of paths) {
      assert.ok(!src.includes('Math.random'), `${name} must not contain Math.random`);
      assert.ok(!src.includes('Math.sin'), `${name} must not contain Math.sin`);
    }
  });
});
'''

s = s.rstrip() + '\n' + R14
io.open(P, 'w', encoding='utf-8').write(s)
print('tests patched')
