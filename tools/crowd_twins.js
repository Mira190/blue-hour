// Two of one body near each other (issue 321): the crowd at the Scramble, the world held and stepped a second at a time,
// every walker drawn within R m of the player compared with every other: the same body (people.js p.body: the cast member
// they are drawn as, its avatar and head) within N m. Fails on a pair both waiting (at a square's kerb, held at a crossing,
// at a stop) within N m of each other 3 s and more: the clone the owner's still showed, two of one face and hair side by side
// in two colours of clothes. Pairs passing, and walkers jammed still in a crossing's flow, are counted, not failed: no cast is
// large enough for none at the Scramble's density (#322). Each of SEEDS plays its own page, its random numbers seeded, as two
// short samples say more than one long one of a crowd that changes this much from run to run.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/crowd_twins.js [WxH=1440x900]    (N=m (3), R=m (60), SECS=s (40), SEEDS=1,2, AT=x,y where the player
//                                                              stands, TIER=high|medium|low)
'use strict';
const { chromium, devices } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [W, H] = (process.argv[2] || '1440x900').split('x').map(Number), PHONE = W < 600;
const N = +(process.env.N || 3), R = +(process.env.R || 60), SECS = +(process.env.SECS || 40), AT = process.env.AT ? process.env.AT.split(',').map(Number) : null;

(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  let bad = 0;
  for (const seed of (process.env.SEEDS || '1,2').split(',').map(Number)) {
  const ctx = await b.newContext(PHONE ? { ...devices['iPhone 13'], viewport: { width: W, height: H } } : { viewport: { width: W, height: H } });
  const p = await ctx.newPage();
  await p.addInitScript(seed => { let x = seed >>> 0 || 1; Math.random = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }, seed);
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(t => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); if (t) localStorage.setItem('bh-quality', t); } catch (e) { /* */ } }, process.env.TIER || ''); // (TIER=high: the desktop's cast of twenty; a software renderer picks the low tier's eight for itself)
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  const r = await p.evaluate(async ([N, R, SECS, AT]) => {
    const g = window.__game, C = g.crowd, P = C.P, me = g.player;
    if (!P.length || P[0].body === undefined) return { error: 'the crowd has no bodies to tell apart (people.js p.body)' };
    g.hold(true);
    if (AT) { me.x = AT[0]; me.y = AT[1]; me.z = g.nav.terrain(AT[0], AT[1]); }
    g.advance(8);
    const bodies = new Map(); for (const q of P) bodies.set(q.body, (bodies.get(q.body) || 0) + 1);
    const pairs = new Map(), still = new Map(), bothWait = new Map(); let near = 0, frames = 0, stood = 0, waited = 0; const seen = [], seenStill = [], seenWait = []; const crowdMax = { 3: 0, 5: 0, 8: 0 };
    for (let s = 0; s < SECS; s++) {
      g.advance(1); frames++;
      const A = [];
      for (let i = 0; i < C.active; i++) { const q = P[i]; if ((q.line >= 0 || q.pz) && !q.seat && q.inPic !== false && Math.hypot(q.x - me.x, q.y - me.y) < R) A.push([i, q]); }
      near = Math.max(near, A.length);
      for (const [, q] of A) for (const rr of [3, 5, 8]) { let n = 1; for (const [, o] of A) if (o !== q && Math.hypot(o.x - q.x, o.y - q.y) < rr) n++; if (n > crowdMax[rr]) crowdMax[rr] = n; } // (the most people within rr of anyone: the bodies a cast needs to keep each one's double that far off)
      for (let a = 0; a < A.length; a++) for (let c = a + 1; c < A.length; c++) {
        const [i, q] = A[a], [j, o] = A[c];
        if (q.body !== o.body || Math.abs((q.z || 0) - (o.z || 0)) > 3) continue;
        const d = Math.hypot(q.x - o.x, q.y - o.y);
        if (d >= N) continue;
        const k = i + '-' + j; pairs.set(k, (pairs.get(k) || 0) + 1);
        const waits = w => (w.pz && (w.ph === 'wait' || w.lst)) || !!w.kerbNext || !!w.kerbBack || w.state === 'atStop' || !!(w.reg && w.reg.there);
        if (waits(q) && waits(o)) { const n = (bothWait.get(k) || 0) + 1; bothWait.set(k, n); if (n === 3) { waited++; if (seenWait.length < 8) seenWait.push({ t: s, body: q.body, d: +d.toFixed(1), a: [+q.x.toFixed(1), +q.y.toFixed(1), q.state, q.ph || '', q.kerbNext ? 'kerb' : '', q.pz ? 'sq' : 'line', q.T ? [+q.T.x.toFixed(1), +q.T.y.toFixed(1)] : null, q.g ? [+q.g.x.toFixed(0), +q.g.y.toFixed(0)] : null], b: [+o.x.toFixed(1), +o.y.toFixed(1), o.state, o.ph || '', o.kerbNext ? 'kerb' : '', o.pz ? 'sq' : 'line', o.T ? [+o.T.x.toFixed(1), +o.T.y.toFixed(1)] : null, o.g ? [+o.g.x.toFixed(0), +o.g.y.toFixed(0)] : null] }); } } else bothWait.set(k, 0);
        if ((q.v || 0) < 0.3 && (o.v || 0) < 0.3) { const n = (still.get(k) || 0) + 1; still.set(k, n); if (n === 3) { stood++; if (seenStill.length < 12) seenStill.push({ t: s, body: q.body, d: +d.toFixed(1), a: [+q.x.toFixed(1), +q.y.toFixed(1), q.state, q.ph || ''], b: [+o.x.toFixed(1), +o.y.toFixed(1), o.state, o.ph || ''] }); } } else still.set(k, 0);
        if (seen.length < 6 && pairs.get(k) === 1) seen.push({ t: s, body: q.body, d: +d.toFixed(1), a: [+q.x.toFixed(1), +q.y.toFixed(1), q.state, q.pz ? 'square' : 'line'], b: [+o.x.toFixed(1), +o.y.toFixed(1), o.state, o.pz ? 'square' : 'line'] });
      }
    }
    g.hold(false);
    const lib = g.crowdLib ? g.crowdLib() : null;
    return { seenWait, waited, stood, seenStill, crowdMax, lib, frames, near, pairs: pairs.size, steps: [...pairs.values()].reduce((a, v) => a + v, 0), seen, bodies: bodies.size, pool: P.length, at: [+me.x.toFixed(0), +me.y.toFixed(0)] };
  }, [N, R, SECS, AT]);
  await ctx.close();
  if (r.error) { console.log(`FAIL crowd_twins: ${r.error}`); process.exit(1); }
  // (a pair that stands, both still, side by side three seconds and more is the clone a player sees, waiting at a kerb in the one pose;
  // two passing on a crossing of three hundred is not, and no cast is large enough for none: those are counted, not failed)
  const what = `seed ${seed}: ${r.waited} pairs of one body both waiting within ${N} m of each other 3 s and more; ${r.stood} pairs of one body standing within ${N} m of each other 3 s and more (waiting or jammed); ${r.pairs} pairs passing within it (${r.steps} of ${r.frames} seconds' looks), of up to ${r.near} walkers within ${R} m of the player at (${r.at}); ${r.bodies} bodies among ${r.pool} walkers`;
  if (r.waited) bad++;
  console.log(r.waited ? `FAIL crowd_twins: ${what}` : `ok   crowd_twins: ${what}`);
  for (const s of r.seenWait) console.log(`  waiting: ${JSON.stringify(s)}`);
  for (const s of r.seenStill) console.log(`  standing: ${JSON.stringify(s)}`);
  console.log(`  the most people within 3, 5 and 8 m of anyone: ${r.crowdMax[3]}, ${r.crowdMax[5]}, ${r.crowdMax[8]}${r.lib ? `; the library: ${JSON.stringify(r.lib)}` : ''}`);
  for (const s of r.seen) console.log(`  ${JSON.stringify(s)}`);
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL crowd_twins: ${String(e).slice(0, 300)}`); process.exit(1); });
