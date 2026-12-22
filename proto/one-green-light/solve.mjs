// Proves the puzzles: every thing, at every place it can be carried to, at every time, played whole.
//   node proto/one-green-light/solve.mjs [step in metres = 1.25] [step in seconds = 5] [--all: things a puzzle does not offer too]
// For each puzzle: how many of the tries bring the two together (what a player moving things blindly would get), and the
// different ways, told apart by the chain of causes behind the meeting and not by where the thing was put.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { makeWorld, PUZZLES, REACH, canLie } from './world.js';
import { runCast, together, SECONDS } from './sim.js';
import { chain, key } from './chain.js';

export function places(q, step) { const r = []; for (let x = -REACH; x <= REACH; x += step) for (let y = -REACH; y <= REACH; y += step) if (x * x + y * y <= REACH * REACH && canLie(q.x + x, q.y + y)) r.push([q.x + x, q.y + y]); return r; }

function sweep({ things, step, noBirds }) {
  const w = makeWorld(); if (noBirds) for (const q of w.things) if (q.kind === 'birds') q.x = 900;
  const base = runCast(w, null), met0 = new Set(base.events.filter(e => e.kind === 'met').map(key)); let out = null;
  const res = PUZZLES.map(() => ({ tries: {}, wins: {}, ways: {} })), also = {}; let runs = 0;
  for (const { id, ts } of things) { const q = w.things.find(o => o.id === id);
    for (const t of ts) for (const [x, y] of places(q, step)) {
      const move = { thing: id, t, x, y }; out = runCast(w, move, out); runs++;
      for (const e of out.events) if ((e.kind === 'met' || e.kind === 'give') && !met0.has(key(e))) { const k = `${w.cast[e.who].name} and ${w.cast[e.whom].name} (${e.kind})`; also[k] = (also[k] || 0) + 1; }
      PUZZLES.forEach((p, i) => { const r = res[i]; r.tries[id] = (r.tries[id] || 0) + 1; if (!together(out, ...p.pair)) return; r.wins[id] = (r.wins[id] || 0) + 1; const c = chain(w, base, out, ...p.pair, move), o = r.ways[c.sig] = r.ways[c.sig] || { n: 0, people: c.people, kind: c.kind, eg: move }; o.n++; });
    } }
  return { res, also, runs };
}
export async function solve(step = 1.25, dt = 5, noBirds = false) {
  const w = makeWorld(), jobs = [], n = Math.max(1, availableParallelism());
  for (const q of w.things) if (!q.still) for (let t = 0; t < SECONDS; t += dt) jobs.push([q.id, t]);
  const parts = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => {
    const m = {}; jobs.forEach(([id, t], i) => { if (i % n === k) (m[id] = m[id] || []).push(t); });
    const W = new Worker(new URL(import.meta.url), { workerData: { sweep: true, things: Object.entries(m).map(([id, ts]) => ({ id, ts })), step, noBirds } });
    W.on('message', ok); W.on('error', no);
  })));
  const all = { runs: 0, also: {}, res: PUZZLES.map(() => ({ tries: {}, wins: {}, ways: {} })) }, add = (o, p) => { for (const k in p) o[k] = (o[k] || 0) + p[k]; };
  for (const p of parts) { all.runs += p.runs; add(all.also, p.also); p.res.forEach((r, i) => { add(all.res[i].tries, r.tries); add(all.res[i].wins, r.wins); for (const k in r.ways) { const o = all.res[i].ways[k]; if (o) o.n += r.ways[k].n; else all.res[i].ways[k] = r.ways[k]; } }); }
  return all;
}
if (!isMainThread && workerData && workerData.sweep) parentPort.postMessage(sweep(workerData));
else if (isMainThread && process.argv[1] && process.argv[1].endsWith('solve.mjs')) {
  const [step, dt] = process.argv.slice(2).filter(a => a[0] !== '-').map(Number), t0 = performance.now(), a = await solve(step || 1.25, dt || 5), every = process.argv.includes('--all');
  PUZZLES.forEach((p, i) => {
    const r = a.res[i], ids = every ? Object.keys(r.tries) : p.things, T = ids.reduce((s, k) => s + (r.tries[k] || 0), 0), G = ids.reduce((s, k) => s + (r.wins[k] || 0), 0);
    console.log(`\n${p.who}: ${G} of ${T} tries (${(100 * G / T).toFixed(1)}%)   ${ids.map(k => k + ' ' + (r.wins[k] || 0) + '/' + r.tries[k]).join('  ')}`);
    for (const [k, o] of Object.entries(r.ways).filter(([k]) => ids.includes(k.split(':')[0])).sort((x, y) => y[1].n - x[1].n)) console.log(`  ${String(o.n).padStart(4)}  ${k}   [t ${o.eg.t}, ${o.eg.x.toFixed(1)}, ${o.eg.y.toFixed(1)}]`);
  });
  console.log('\nmeetings anywhere on the crossing that the evening as it is does not have:'); for (const [k, n] of Object.entries(a.also).sort((x, y) => y[1] - x[1])) console.log(`  ${n}  ${k}`);
  console.log(`\n${a.runs} evenings in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
}
