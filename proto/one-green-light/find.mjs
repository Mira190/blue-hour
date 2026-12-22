// What a fixed set of parts is worth: every two of the thirty taken in turn as a pair, against every thing at every place and
// time. Which of them would make a puzzle, and what each cause and each person is in them.
//   node proto/one-green-light/find.mjs [step in metres = 2] [step in seconds = 10] [--without=train,taxi]
//
// The evening is played with nobody knowing anybody. To know somebody changes nothing until the first sight of them, so the
// first sight in that evening is where two who did know each other would meet: one evening tries all 435 pairs at once.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { makeWorld } from './world.js';
import { runCast, firstSights, SECONDS } from './sim.js';
import { chain, key } from './chain.js';
import { places } from './solve.mjs';

export function strangers(without = []) { const w = makeWorld(); for (const c of w.cast) c.knows = []; w.things = w.things.map(q => without.includes(q.id) ? { ...q, x: 900, y: 900, way: q.way && [[900, 900], [901, 900]] } : q); return w; }
function sweep({ jobs, step, without }) {
  const w = strangers(without), base = runCast(w, null), N = w.cast.length, had = firstSights(w, base), got = {}; let out = null, runs = 0;
  for (const [id, t] of jobs) for (const [x, y] of places(w.things.find(q => q.id === id), step)) {
    const move = { thing: id, t, x, y }; out = runCast(w, move, out); runs++;
    const f = firstSights(w, out);
    for (const k in f) if (!had[k]) {
      const [a, b] = k.split(',').map(Number), s = f[k], cut = { events: [...out.events.filter(e => e.s <= s), { s, kind: 'see', who: a, whom: b, thing: -1 }, { s, kind: 'met', who: a, whom: b, thing: -1 }] }, c = chain(w, base, cut, a, b, move);
      const g = got[k] = got[k] || { n: 0, ways: {} }, o = g.ways[c.sig] = g.ways[c.sig] || { n: 0, people: c.people, kind: c.kind, who: [...c.who], uses: [...new Set([id, ...c.events.map(e => e.thing).filter(i => i >= 0).map(i => w.things[i].id)])], eg: move }; g.n++; o.n++;
    }
  }
  return { got, runs };
}
export async function find(step = 2, dt = 10, without = []) {
  const w = strangers(without), jobs = [], n = Math.max(1, availableParallelism()); for (const q of w.things) if (!q.still && !without.includes(q.id)) for (let t = 0; t < SECONDS; t += dt) jobs.push([q.id, t]);
  const parts = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const W = new Worker(new URL(import.meta.url), { workerData: { find: true, jobs: jobs.filter((_, i) => i % n === k), step, without } }); W.on('message', ok); W.on('error', no); })));
  const got = {}; let runs = 0;
  for (const p of parts) { runs += p.runs; for (const k in p.got) { const g = got[k] = got[k] || { n: 0, ways: {} }; g.n += p.got[k].n; for (const s in p.got[k].ways) { const o = p.got[k].ways[s]; if (g.ways[s]) g.ways[s].n += o.n; else g.ways[s] = o; } } }
  return { w, got, runs };
}
// worth having: found by few blind tries but not by one in a thousand alone, by at least one way through somebody else, and
// by ways that differ in kind (or one that is a chain of three things done)
export function worth({ got, runs }) { return Object.entries(got).map(([k, g]) => { const ways = Object.values(g.ways), kinds = new Set(ways.map(o => o.kind)); return { k, pair: k.split(',').map(Number), rate: g.n / runs, n: g.n, kinds: kinds.size, through: ways.some(o => o.people > 0), ways: Object.entries(g.ways) }; }).filter(p => p.n >= 3 && p.rate < 0.03 && p.through && p.kinds >= 2).sort((a, b) => b.kinds - a.kinds || a.rate - b.rate); }

if (!isMainThread && workerData && workerData.find) parentPort.postMessage(sweep(workerData));
else if (isMainThread && process.argv[1] && process.argv[1].endsWith('find.mjs')) {
  const [step, dt] = process.argv.slice(2).filter(a => a[0] !== '-').map(Number), without = (process.argv.find(a => a.startsWith('--without=')) || '=').split('=')[1].split(',').filter(Boolean), t0 = performance.now();
  const r = await find(step || 2, dt || 10, without), P = worth(r), nm = i => r.w.cast[i].name, causes = {}, parts = {};
  for (const p of P) { const used = new Set(p.ways.flatMap(([, o]) => o.uses)), keys = new Set(p.ways.flatMap(([, o]) => o.who).filter(i => !p.pair.includes(i))); for (const u of used) causes[u] = (causes[u] || 0) + 1; for (const i of p.pair) (parts[nm(i)] = parts[nm(i)] || { pair: 0, key: 0 }).pair++; for (const i of keys) (parts[nm(i)] = parts[nm(i)] || { pair: 0, key: 0 }).key++; }
  console.log(`${r.w.things.length - without.length} causes, ${r.w.cast.length} people, ${Object.keys(r.got).length} pairs that some move brings together, ${P.length} worth having   (${r.runs} evenings, ${((performance.now() - t0) / 1000).toFixed(0)} s)`);
  console.log('puzzles each cause is in: ' + r.w.things.map(q => `${q.id} ${causes[q.id] || 0}`).join(', '));
  const both = Object.values(parts).filter(p => p.pair && p.key).length; console.log(`${both} people are of the pair in one and the key of another`);
  if (!process.argv.includes('--brief')) for (const p of P.slice(0, 14)) { console.log(`\n${p.pair.map(nm).join(' and ')}: ${p.n} tries, ${(100 * p.rate).toFixed(2)}%, ${p.kinds} kinds`); for (const [k, o] of p.ways.sort((a, b) => b[1].n - a[1].n).slice(0, 6)) console.log(`   ${o.n}  ${k} [t ${o.eg.t} ${o.eg.x.toFixed(1)} ${o.eg.y.toFixed(1)}]`); }
}
