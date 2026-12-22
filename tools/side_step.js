// A car part way across to its lane with somebody beside it, and its own way ahead clear (docs/ROADS.md, "Who goes
// first"): it goes straight on where it is and moves across once it is by. Never stood for good beside them, never into
// them. The step a car takes along its road and the step it takes across it were one step, refused whole: on the one-way
// street out of junction 1971 a car on its way to the near lane stood 165 s beside your car, refused even the metres
// straight ahead, and your car stood against its flank with its own way read as clear (the drives to 109, start 2).
// Three cases, each with the body beside it on the side it wants to go: your car stood there, the narrowest car of the
// traffic, and the widest.
// Fails when the car has not gone 12 m in 12 s of the game's time, or goes more than 0.05 m into the body beside it.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   GAME_TIME=17:57 xvfb-run -a node tools/side_step.js [yours|traffic]          (TRACE=1: each second of it; ROOM=0.03: metres between them, 0.12 and 0.06 unless given)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const city = 'shibuya', ONLY = process.argv[2] || '';

// (in the page) one case: `who` stands beside
function stage({ who, trace, ROOM }) {
  const g = window.__game, A = g.cars, N = g.roadNet, S = g.keepSign || (g.KEEP === 'left' ? 1 : -1);
  const n = N.nearest(539, -970, 30), l = N.L[n.line];
  if (l.ow !== 1 && l.ow !== -1) return { no: `line ${n.line} is not one-way` };
  const JN = A.junctions, dir = l.ow, near = S * JN.shiftOf(l, 0), far = S * JN.shiftOf(l, 1);
  if (JN.lanesOf(l) < 2) return { no: `line ${n.line} has one lane` };
  const s = dir > 0 ? Math.min(l.len * 0.35, l.len - 30) : Math.max(l.len * 0.65, 30);
  for (const c of A.C) if (c.line >= 0 && Math.hypot(c.x - n.x, c.y - n.y) < 120) A.take(c); // (the street to themselves)
  // (of the cars that are on now, A.active: one past them is not stepped, and no car sees it)
  const on = A.C.slice(0, A.active).filter(c => !c.bus && c.half < 2.6), free0 = on.filter(c => c.line < 0);
  if (free0.length < 3) free0.push(...on.filter(c => c.line >= 0 && !c.park && Math.hypot(c.x - n.x, c.y - n.y) > 150).slice(0, 6));
  if (free0.length < 2) return { no: 'no cars of the traffic to take' };
  // (beside it the narrowest car there is, then the widest: drawn by chance, a fault of one width came and went)
  free0.sort((u, v) => u.hw - v.hw);
  const o = who === 'wide' ? free0.pop() : free0.shift(), c = free0[0];
  A.putOn(o, n.line, s, dir, 1); // (the body beside it, in the lane the car is on its way to)
  const at = { x: o.x, y: o.y, z: o.z, h: o.h };
  A.putOn(c, n.line, s, dir, 0);
  // (its nose level with theirs, over towards them as far as it can be with 0.12 m between the two)
  const hw = who === 'yours' ? g.myCar().C.hw : o.hw, gap = Math.abs(far - near), over = Math.max(0, gap - c.hw - hw - ROOM);
  c.ln = 1; c.lcT = 0; c.lo = near + Math.sign(far - near) * over;
  { const d = c.lo - near; c.x -= Math.cos(c.h) * d; c.y += Math.sin(c.h) * d; } // (and its body there: left in the lane, its first step was a jump across)
  // (your car out of the traffic's case: left standing where the first case put it, a car narrower than it was laid 3 cm off
  // it and held by it, the runners' roads, 22 December 2026)
  if (who !== 'yours') { const st = g.myCar().D.st, q = N.nearest(372, -1041, 60); st.x = q.x; st.y = q.y; st.z = q.z; st.v = st.vx = st.vy = st.speed = 0; }
  if (who === 'yours') { A.take(o); const st = g.myCar().D.st; st.x = at.x; st.y = at.y; st.z = at.z; st.h = at.h; st.v = st.vx = st.vy = st.speed = 0; }
  const X = who === 'yours' ? g.myCar().D.st : o, half = who === 'yours' ? g.myCar().C.half : o.half, s0 = c.s, out = [];
  let t = 0, deep = 0, gone = 0;
  for (; t < 12; t += 0.1) {
    g.advance(0.1);
    if (who === 'yours') { X.x = at.x; X.y = at.y; X.h = at.h; X.v = X.vx = X.vy = X.speed = 0; } else { o.x = at.x; o.y = at.y; o.h = at.h; o.s = s; o.v = 0; o.stuck = o.still = 0; o.rev = null; }
    if (c.line < 0) return { no: `the car left the traffic at ${t.toFixed(1)} s (${c.why} ${c.heldBy}, hw ${c.hw} half ${c.half} ${c.bus ? 'bus' : ''} ${c.taxi ? 'taxi' : ''})`, out };
    const d = A.footprint(at.x, at.y, at.z, at.h, half, hw, 0);
    if (A.footBy === c || who === 'yours') deep = Math.max(deep, d);
    gone = c.line === n.line ? (c.s - s0) * dir : 99;
    if (trace && Math.abs(t * 10 % 10) < 0.5) out.push(`${t.toFixed(1)} s: gone ${gone.toFixed(1)} v ${c.v.toFixed(1)} lo ${c.lo.toFixed(2)} (from ${near.toFixed(1)} to ${far.toFixed(1)}) ln ${c.ln} why ${c.why} ${c.heldBy} mv ${!!c.mv}; ${d.toFixed(2)} m in by ${A.footBy === c ? 'it' : A.footBy === o ? 'the one beside' : A.C.indexOf(A.footBy)}; front ${c.front === o ? 'the one beside' : c.front ? `${c.front.id || 'car ' + A.C.indexOf(c.front)} at ${(c.front.x - c.x).toFixed(1)},${(c.front.y - c.y).toFixed(1)}` : '-'}; caught ${c.caught ? c.caught.size : 0} tangle ${(+c.tangleT || 0).toFixed(1)}; still ${(c.still || 0).toFixed(1)} rev ${!!c.rev} squeeze ${!!c.squeezing} pass ${!!c.passBy} dodge ${(+c.dodgeT || 0).toFixed(1)}`);
    if (gone > 12) break;
  }
  const m = g.myCar().D.st;
  if (trace) out.push(`car hw ${c.hw.toFixed(3)} half ${c.half.toFixed(2)}, beside hw ${hw.toFixed(3)}; your car ${Math.hypot(m.x - at.x, m.y - at.y).toFixed(1)} m off it, hw ${g.myCar().C.hw}`);
  return { went: gone > 12, gone: +gone.toFixed(1), t: +t.toFixed(1), deep: +deep.toFixed(2), why: `${c.why} ${c.heldBy}`.trim(), line: n.line, out };
}

(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 640, height: 400 } })).newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 400)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, city);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars', null, { timeout: 400000 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p, {});
  await p.evaluate(() => { const g = window.__game; for (let t = 0; g.arriving() && t < 10; t += 0.25) g.advance(0.25); g.advance(1); });
  await p.waitForFunction(() => window.__game.myCar && window.__game.myCar(), null, { timeout: 180000 });
  // (your car near enough for the traffic to be stepped whole there)
  await p.evaluate(() => { const g = window.__game, q = g.roadNet.nearest(539, -970, 30); g.hopTo(q.x + 12, q.y, q.z, 'the street'); for (let t = 0; t < 10 && (g.arriving() || g.cine.active); t += 0.25) g.advance(0.25); g.advance(1); });
  let bad = 0;
  for (const ROOM of process.env.ROOM ? [+process.env.ROOM] : [0.12, 0.06]) for (const who of ['yours', 'traffic', 'wide']) {
    if (ONLY && ONLY !== (who === 'wide' ? 'traffic' : who)) continue;
    const r = await p.evaluate(stage, { who, trace: !!process.env.TRACE, ROOM }), name = who === 'yours' ? 'your car stood beside it' : `the ${who === 'wide' ? 'widest' : 'narrowest'} car of the traffic stood ${ROOM} m beside it`;
    for (const l of r.out || []) console.log(`   ${l}`);
    if (r.no) { bad++; console.log(`FAIL side_step: ${name}: set-up: ${r.no}`); }
    else if (!r.went) { // (as measured, not as rounded for the line: 12.04 m was read as 12.0, and failed)
      bad++; console.log(`FAIL side_step: part way across to its lane, ${name}, its way ahead clear: gone ${r.gone} m in ${r.t} s (${r.why})`); }
    else if (r.deep > 0.05) { bad++; console.log(`FAIL side_step: part way across to its lane, ${name}: ${r.deep} m into it`); }
    else console.log(`ok   side_step: part way across to its lane, ${name}: went on in ${r.t} s, never more than ${r.deep} m into it`);
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL side_step: ${String(e).slice(0, 300)}`); process.exit(1); });
