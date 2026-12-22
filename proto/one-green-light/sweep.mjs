// The cheat the live trails allow: hold, take each thing in turn and rub it over all it can reach, watching for the light
// that says they meet. How many seconds of rubbing does each puzzle last? (8 m/s under the finger, lanes 2 m apart)
//   node proto/one-green-light/sweep.mjs [how much of the time to come a hold shows, in seconds: 100, 20]
import { makeWorld, PUZZLES, REACH, canLie } from './world.js';
import { runCast, together } from './sim.js';
const w = makeWorld(), fars = process.argv[2] ? [+process.argv[2]] : [100, 20]; let o = null;
for (const far of fars) for (const p of PUZZLES) {
  const r = [];
  for (const T of [5, 20, 35, 40, 50]) {
    let run = 0, won = null;
    for (const id of p.things) { const q = w.things.find(k => k.id === id); let dir = 1;
      for (let y = -REACH + 1; y < REACH && won == null; y += 2) { const L = Math.sqrt(REACH * REACH - y * y); for (let u = -L; u <= L; u += 0.8) { run += 0.8; const x = q.x + u * dir, yy = q.y + y; if (!canLie(x, yy)) continue; o = runCast(w, { thing: id, t: T, x, y: yy }, o); const m = together(o, ...p.pair); if (m && m[0] / 10 <= T + far) { won = [run / 8, id]; break; } } dir = -dir; }
      if (won) break; }
    r.push(`held at ${T}: ` + (won ? `${won[0].toFixed(0)} s (${won[1]})` : `never (${(run / 8).toFixed(0)} s)`));
  }
  console.log(`${far} s shown, ${p.who}: ${r.join(', ')}`);
}
