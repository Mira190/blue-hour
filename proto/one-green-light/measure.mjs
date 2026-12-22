// What a recompute costs in a browser, as it is and with the processor slowed, and that the page's evening is node's.
//   node proto/one-green-light/measure.mjs      (the repository served on 8822, nothing else running)
import { createRequire } from 'node:module';
import { makeWorld } from './world.js';
import { runCast, runStream } from './sim.js';
const { chromium } = createRequire(import.meta.url)('playwright'), H = o => { let h = 2166136261; for (const a of [o.X, o.Y]) { const b = new Uint8Array(a.buffer); for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619); } return (h >>> 0).toString(16); };
const b = await chromium.launch(), g = await b.newPage(), c = await g.context().newCDPSession(g); await g.goto('http://localhost:8822/proto/one-green-light/words.js');
const run = () => g.evaluate(async H => { const { makeWorld } = await import('./world.js'), { runCast, runStream } = await import('./sim.js'), h = (0, eval)('(' + H + ')'), w = makeWorld(); let o = runCast(w, null); const s = runStream(w, o.things), id = [h(o), h(s)], t = []; for (let i = 0; i < 80; i++) { const a = performance.now(); o = runCast(w, { thing: 'umbrella', t: 20, x: -5 + i / 20, y: 25 }, o); t.push(performance.now() - a); } t.sort((x, y) => x - y); return { id, med: t[40], p95: t[76] }; }, H.toString());
const w = makeWorld(), o = runCast(w, null), node = [H(o), H(runStream(w, o.things))];
for (const rate of [1, 4, 6]) { await c.send('Emulation.setCPUThrottlingRate', { rate }); const r = await run(); console.log(`processor / ${rate}: median ${r.med.toFixed(1)} ms, 95th ${r.p95.toFixed(1)} ms   same evening as node: ${String(r.id) === String(node)}`); }
await b.close();
