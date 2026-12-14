// A queue whose head waits on you is not backed out of (actors.js youAhead; the drive from the north on one-way 4267, December
// 2026): a car behind one that stood for your car counted itself stuck in a jam, backed out to the junction behind, and the
// four behind it after it, one by one. Staged: on a one-way piece in sight, its cars put far off, four laid in a queue, and a
// car of yours (a ride stood on its way, as game.js keeps api.extra) in the lane just ahead of the first, kept there 45 s of
// the world, more than twice the traffic's STUCK. Fails if the first does not wait on you, or if any of them backs out.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/queue_you.js          (PORT)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.roadNet', null, { timeout: 400000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  if (process.env.TRACE) await p.evaluate(() => { window.__qyT = []; });
  const r = await p.evaluate(() => {
    const g = window.__game, A = g.cars, L = g.roadNet.L, me = g.player;
    for (let k = 0; k < 80; k++) g.advance(0.25); // (the traffic made round you)
    // (the one-way piece nearest you, long enough for a queue of four, no crossing on it)
    let line = -1, bd = Infinity;
    L.forEach((l, i) => { if (!l.ow || l.len < 70 || (g.junctions.midsOn(i) || []).length || g.junctions.lanesOf(l) !== 1) return;  const q = {}; g.roadNet.at(i, l.len / 2, q); const d = Math.hypot(q.x - me.x, q.y - me.y); if (d < bd) { bd = d; line = i; } });
    if (line < 0) return { err: 'no one-way piece' };
    const l = L[line], dir = l.ow > 0 ? 1 : -1, s0 = dir > 0 ? 40 : l.len - 40; // (near the piece's start: the junction behind within a back-out's reach, as on 4267)
    const cars = A.live.filter(c => c.line >= 0 && !c.bus && !c.park && !c.rev);
    if (cars.length < 5) return { err: `${cars.length} cars in the traffic` };
    const farL = L.findIndex(m => m.len > 150 && !m.ow && Math.hypot(m.pts[0] - me.x, m.pts[1] - me.y) > 600);
    A.live.filter(c => c.line === line).forEach((c, k) => A.putOn(c, farL, 5 + k * 6, 1, 0, 0));
    const Q = cars.filter(c => c.line !== line).slice(0, 4);
    let s = s0; for (const c of Q) { A.putOn(c, line, s, dir, 0, 0); s -= dir * (2 * c.half + 2.5); }
    const q = {}; g.roadNet.at(line, s0, q);
    // (you there to see it: the player stood beside the piece, so that the queue is in sight and not sent elsewhere)
    me.x = q.x + 14 * q.hy; me.y = q.y - 14 * q.hx;
    const H = Q[0], ahead0 = (() => { const fx = Math.sin(H.h), fy = Math.cos(H.h), d = H.half + 2.3 + 4; return { id: 'ride', x: H.x + fx * d, y: H.y + fy * d, z: H.z, h: H.h, half: 2.3, hw: 0.9, v: 0, line: 0, top: 1.5, soft: false, ps: null, np: 0, mv: null, live: true }; })(), ahead = () => ahead0; // (as game.js gives a ride stood on its way, laid once where it stands)
    // (yours put in each frame as game.js puts its own: after it has made the list again, before the traffic reads it)
    const up = A.update; A.update = function (...a) { A.extra.push(ahead()); return up.apply(this, a); };
    (A.revLog || []).splice(0);
    const at0 = Q.map(c => `line ${c.line} s ${(+c.s).toFixed(1)} dir ${c.dir} ln ${c.ln}`).join('; '), lenL = l.len;
    let you = 0;
    for (let t = 0; t < 45; t += 0.25) {
      g.advance(0.25);
      if (H.why === 'you') you += 0.25;
      if (window.__qyT && Math.round(t * 4) % 40 === 0) window.__qyT.push(`${t}s ` + Q.map(c => `${c.why}${c.q ? ' q' : ''} st${(+c.stuck || 0).toFixed(1)}${c.rev ? ' rev' : ''}`).join(' | '));
    }
    A.update = up;
    const revs = (A.revLog || []).filter(e => Q.some(c => A.C.indexOf(c) === e.i));
    return { line, you, revs: revs.map(e => `car ${e.i} ${e.tag}`), whys: Q.map(c => `${c.why || '-'} v${c.v.toFixed(1)} line ${c.line} s ${(+c.s).toFixed(1)}${c.rev ? ' reversing' : ''}`), at0 };
  });
  let bad = 0;
  if (r.err) { console.log(`FAIL ${r.err}`); await b.close(); process.exit(1); }
  if (r.you < 30) { bad++; console.log(`FAIL the first of the queue on one-way ${r.line} waited on you ${r.you} s of 45 (${r.whys.join('; ')}): the case is not made`); }
  if (r.revs.length) { bad++; console.log(`FAIL a queue whose head waits on you backed out of, on one-way ${r.line}: ${r.revs.join('; ')}`); }
  if (!bad) console.log(`ok   a queue of four on one-way ${r.line}, its head waiting on you 45 s: none backed out (${r.whys.join('; ')})`);
  if (process.env.TRACE) console.log(`  laid: ${r.at0}\n${await p.evaluate(() => (window.__qyT || []).join('\n'))}`);
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
