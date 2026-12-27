// A load in a tab put away goes on: web/turn.js played on a clock run forward, the page's timers woken once a second as a
// browser wakes a hidden page's, a worker's not. And every pause of the load is taken on it: one left on setTimeout is a second
// after each of its slices (the title was not up after 90 s, December 2026).      node tools/turn_unit.js [web]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const web = process.argv[2] || path.join(__dirname, '../web'), read = f => fs.readFileSync(path.join(web, f), 'utf8');
let bad = 0;
const say = (ok, s) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} turn: ${s}`); };
function page(hidden, broken) {
  const o = { now: 0, q: [], workers: 0, live: 0 }, add = (f, at) => o.q.push([at, o.q.length + at / 1e9, f]);
  const doc = { hidden };
  class Worker {
    constructor() { o.workers++; o.live++; this.on = true; }
    postMessage([id, ms]) { if (broken) add(() => this.onerror && this.onerror(), o.now); else add(() => { if (this.on) this.onmessage({ data: id }); }, o.now + ms + 0.1); }
    terminate() { if (this.on) o.live--; this.on = false; }
  }
  const c = vm.createContext({ document: doc, Worker, Blob: class {}, URL: { createObjectURL: () => 'x', revokeObjectURL() {} }, Map,
    setTimeout: (f, ms = 0) => { const at = o.now + Math.max(ms, 1); add(f, doc.hidden ? Math.ceil((at + 1e-6) / 1000) * 1000 : at); return 1; } });
  c.window = c;
  vm.runInContext(read('turn.js'), c);
  o.doc = doc; o.T = c.OETurn;
  o.run = () => { let n = 0; while (o.q.length && n++ < 1e5) { o.q.sort((a, b) => a[0] - b[0]); const [t, , f] = o.q.shift(); o.now = Math.max(o.now, t); f(); } };
  return o;
}
const pauses = (o, n, each) => { let left = n; const go = () => { if (each) each(n - left); if (left-- > 0) o.T.after(go, 0); else o.done = o.now; }; go(); o.run(); return o.done === undefined ? Infinity : Math.round(o.done); };
let o = page(true), t = pauses(o, 200);
say(t < 2000, `200 pauses of a load in a tab put away took ${t} ms`);
o = page(false); t = pauses(o, 200);
say(t < 2000 && !o.workers, `200 pauses in view took ${t} ms, ${o.workers} workers made`);
o = page(false); t = pauses(o, 200, i => { o.doc.hidden = i >= 50 && i < 150; });
say(t < 3000, `put away after 50 of them and back after 150: ${t} ms`);
o = page(true, true); t = pauses(o, 20);
say(t < 30000, `no worker to be had: the page's own timers, ${t} ms`);
o = page(true); let late = 0; o.T.after(() => { late++; }, 50); o.T.end(); o.run(); pauses(o, 3);
say(late === 1 && o.live === 0 && o.now >= 3000, `the title up: what was waiting ran ${late} time, ${o.live} workers left, and the page rests`);
// the pauses themselves
for (const [f, names] of [['world.js', ['idle', 'painted', 'sleep', 'caughtUp', 'poll', 'readSoon', 'readNow']], ['game/game.js', ['idle', 'painted']], ['buildings-geo.js', ['pause']], ['bank.js', ['step']]]) {
  const s = read(f), left = [];
  for (const n of names) {
    const m = new RegExp(`\\n( *)(?:const ${n} = |(?:async )?function ${n}\\()`).exec(s);
    if (!m) { left.push(`${n} is not there`); continue; }
    const rest = s.slice(m.index + 1), first = rest.split('\n')[0], end = /[{(]\s*$/.test(first) ? rest.search(new RegExp(`\\n${m[1]}[})]`)) : first.length;
    const body = rest.slice(0, end).replace(/root\.OETurn \? .*? : setTimeout\(r, 0\)/, '');
    if (/setTimeout\(/.test(body) || (!/after\(/.test(body) && !/OETurn/.test(rest.slice(0, end)))) left.push(n);
  }
  say(!left.length, `${f}: ${left.length ? `a pause of the load on the page's own timer: ${left.join(', ')}` : `the load's pauses are on the clock (${names.join(', ')})`}`);
}
process.exit(bad ? 1 : 0);
