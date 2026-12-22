// The prototype's checks, in seconds and without a browser:  node proto/one-green-light/check.mjs
// (--no-birds plays it with the pigeons gone, which the second puzzle cannot survive: the check must fail then.)
import { readFileSync } from 'node:fs';
import { makeWorld, PUZZLES, REACH, canLie } from './world.js';
import { runCast, runStream, streamNear, together, rng, STEPS } from './sim.js';
import { solve } from './solve.mjs';
let bad = 0; const is = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) bad++; }, W = STEPS + 1;
export const hash = o => { let h = 2166136261; for (const a of [o.X, o.Y]) { const b = new Uint8Array(a.buffer); for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); } return (h >>> 0).toString(16); };

const src = readFileSync(new URL('./sim.js', import.meta.url), 'utf8').replace(/\/\/.*$/gm, ''), used = [...new Set(src.match(/Math\.\w+/g))].filter(m => !['Math.sqrt', 'Math.round', 'Math.imul', 'Math.min'].includes(m));
is(!used.length, 'the simulation uses no function that differs between engines' + (used.length ? ': ' + used : ''));
const w = makeWorld(), base = runCast(w, null), st = runStream(w, base.things);
is(hash(base) === hash(runCast(makeWorld(), null)) && hash(st) === hash(runStream(makeWorld(), base.things)), `the same evening twice (cast ${hash(base)}, stream ${hash(st)})`);
const R = rng(7), movable = w.things.filter(q => !q.still); let early = 0, again = 0, part = 0, n = 0, reused = null;
for (let i = 0; i < 60; i++) {
  const q = movable[Math.floor(R() * movable.length)], a = R() * 6.283, r = R() * REACH, m = { thing: q.id, t: Math.round(R() * 900) / 10, x: q.x + Math.cos(a) * r, y: q.y + Math.sin(a) * r }; if (!canLie(m.x, m.y)) continue; n++;
  const o = runCast(w, m), s1 = Math.round(m.t * 10); reused = runCast(w, m, reused); if (hash(o) !== hash(reused)) again++;
  for (let p = 0; p < w.cast.length; p++) for (let s = 0; s < s1; s++) if (o.X[p * W + s] !== base.X[p * W + s] || o.Y[p * W + s] !== base.Y[p * W + s]) { early++; s = s1; }
  if (i < 12) { const near = streamNear(w, st, [[q.x, q.y], [m.x, m.y]]), some = runStream(w, o.things, { X: st.X.slice(), Y: st.Y.slice(), ST: st.ST.slice() }, near); if (hash(some) !== hash(runStream(w, o.things))) part++; }
}
is(!early, `nothing changes before the second a thing is moved (${n} moves)`); is(!again, 'an evening worked out over an old one is the same as a fresh one');
is(!part, 'the stream walked again only where a thing lay or lies is the whole stream walked again');
for (const p of PUZZLES) is(!together(base, ...p.pair), `${p.who} do not meet in the evening as it is`);
const a = await solve(1.6, 5, process.argv.includes('--no-birds'));
PUZZLES.forEach((p, i) => {
  const r = a.res[i], T = p.things.reduce((s, k) => s + (r.tries[k] || 0), 0), G = p.things.reduce((s, k) => s + (r.wins[k] || 0), 0), ways = Object.entries(r.ways).filter(([k]) => p.things.includes(k.split(':')[0])), kinds = [...new Set(ways.map(([, o]) => o.kind))];
  is(G > 0, `${p.who} can be brought together: ${G} of ${T} tries`); is(G / T < 0.06, `and not by moving things blindly (${(100 * G / T).toFixed(1)}%)`);
  if (i === 1) is(ways.length && ways.every(([, o]) => o.people > 0), 'only through somebody else (a chain of two causes)');
  if (i >= 2) is(kinds.length >= 3, `in ${kinds.length} ways that differ in kind:\n        ${kinds.join('\n        ')}`);
});
for (const p of PUZZLES) for (const q of p.pair) if (!w.cast[q]) is(false, 'a pair of nobody');
// the search's shortcut (find.mjs) against an evening played: where two who do not know each other first see each other is where they meet once they do
{ const { find, worth, strangers } = await import('./find.mjs'), f = worth(await find(3, 20)), n = strangers(); let miss = 0, k = 0;
  for (const p of f) for (const [, o] of p.ways) { if (o.kind.endsWith('it is handed back')) continue; const [a1, b1] = p.pair, z = strangers(); z.cast[a1].knows = [b1]; z.cast[b1].knows = [a1]; k++; if (!together(runCast(z, o.eg), a1, b1)) miss++; }
  is(f.length >= 5 && !miss, `the ${k} ways of ${f.length} pairs the search finds, each played with the two acquainted: ${miss} do not meet`); }
console.log(bad ? `${bad} FAILED` : 'all pass'); process.exit(bad ? 1 : 0);
