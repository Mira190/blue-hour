// What the traffic does about a dog loose in the road (?dog=1; actors.js passWary; docs/DOG_DAY.md, "The road"): the Scramble's
// lights put to the cars' green, and he is run out from a kerb in front of what is coming, stands in the road, goes on, and
// comes back, over and over, in every car's way there is. Read from the cars as they move, each frame. Fails if:
//   - a car at more than a walk (1.3 m/s; at 1.2 the rule lets it crawl by) is nearer than NEAR m to him, its body to his middle;
//   - a car brakes for him harder than HARD m/s²;
//   - a car that stood for him goes on while he is still in its way;
//   - left standing on the crossing for a minute, one that stands for him turns round, backs off or is gone (the traffic's clocks
//     for a car stuck are 20 and 40 s; STAND=0 leaves this out);
//   - too little came of it to say: fewer than MET cars that slowed or stood for him.
//   PAGE=1 node tools/dog_road.js         in the page tools/dogday_play.js KEEP=1 has open (CDP, 9333); without it, its own
//   RUNS=10 (runs out into the road), SEED=1
'use strict';
const { chromium } = require('playwright');
const { skip } = require('./draw_skip');
const E = process.env, NEAR = 2.5, HARD = 4.5, MET = 6;
(async () => {
  const PAGE = E.PAGE === '1', b = PAGE ? await chromium.connectOverCDP(`http://127.0.0.1:${E.CDP || 9333}`) : await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = PAGE ? b.contexts()[0].pages()[0] : await b.newPage({ viewport: { width: 800, height: 500 } });
  let bad = 0; const fail = m => { bad++; console.log(`FAIL ${m}`); };
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
  if (!PAGE) {
    await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'low'); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } });
    await skip(p, 1e9);
    await p.goto(`http://localhost:${E.PORT || 8800}/?dog=1&lang=en#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction('window.__game && window.__game.dogPlay && window.__game.dogPlay.on && window.__game.dogPlay.dog.ready && window.__game.dogDay.day', null, { timeout: 900000, polling: 500 });
    // (the crossing's own ground in, whose carriageway this is read by)
    await p.waitForFunction(() => { const g = window.__game; return g.nav.carriageway && g.junctions.scrambles.some(j => g.nav.carriageway(j.x, j.y) !== null); }, null, { timeout: 600000, polling: 500 });
    await p.evaluate(() => { window.__frames = { cbs: [], t: performance.now() }; window.requestAnimationFrame = cb => { window.__frames.cbs.push(cb); return window.__frames.cbs.length; }; });
    await p.waitForFunction(() => window.__frames.cbs.length, null, { timeout: 60000, polling: 100 });
  }
  await p.evaluate(seed => {
    const g = window.__game, P = g.dogPlay, J = g.junctions.J.find(j => j.scramble && Math.hypot(j.x - 368, j.y + 1002) < 60);
    let s = seed * 7919; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const R = window.__road = { near: [], hard: [], left: [], met: new Set(), stood: new Set(), slow: 99, frames: 0, onRoad: 0, runs: 0, was: new Map() };
    const road = (x, y) => g.nav.carriageway(x, y) === true;
    // from a kerb of the crossing: a point on the footway by the road, and one out on it
    const kerbs = []; for (let a = 0; a < 6.28; a += 0.1) { let last = null; for (let d = 4; d < 45; d += 0.5) { const x = J.x + Math.sin(a) * d, y = J.y + Math.cos(a) * d, on = road(x, y); if (last === true && !on && g.nav.walk(x, y, g.player.z, true).ok) { kerbs.push([[x + Math.sin(a) * 1.5, y + Math.cos(a) * 1.5], [x - Math.sin(a) * (4 + rnd() * 14), y - Math.cos(a) * (4 + rnd() * 14)]]); break; } last = on; } }
    const dt = 0.05, sides = c => { const dx = g.player.x - c.x, dy = g.player.y - c.y, f = Math.sin(c.h), k = Math.cos(c.h), a = Math.max(0, Math.abs(dx * f + dy * k) - c.half), e = Math.max(0, Math.abs(-dx * k + dy * f) - c.hw); return [Math.hypot(a, e), dx * f + dy * k]; };
    R.frame = to => { const F = window.__frames; let x = 0, y = 0; if (to) { const r = Math.atan2(to[0] - g.player.x, to[1] - g.player.y) - g.cam.yaw; x = Math.sin(r); y = Math.cos(r); } g.stick(x, y); window.__draw.on = false; F.t += dt * 1000; const q = F.cbs; F.cbs = []; for (const f of q) f(F.t);
      R.frames++; const on = road(g.player.x, g.player.y); if (on) R.onRoad++;
      for (const c of g.cars.live) { if (c.line < 0 || Math.abs(c.z - g.player.z) > 3) continue; const [d, ahead] = sides(c), w = R.was.get(c), id = g.cars.live.indexOf(c), log = (w && w.log) || []; if (d < 45) { log.push([+d.toFixed(1), +c.v.toFixed(1), c.why || '', on ? 1 : 0, +P.state.v.toFixed(0)]); if (log.length > 50) log.shift(); } R.was.set(c, { v: c.v, d, why: c.why, log });
        if (d > 45) continue; if (c.why === 'wary') { R.met.add(id); if (c.v < 0.3) R.stood.add(id); }
        if (!w || !on || R.quiet) continue; const dec = (w.v - c.v) / dt;
        // (its own driving: the way it closes on him by its speed, not he on it)
        if (d < 2.5 && c.v > 1.3 && ahead > -c.half * 0.5) R.near.push([+d.toFixed(2), +c.v.toFixed(2), id, c.why, +ahead.toFixed(1)]), R.how = R.how || log.filter((q, i) => i % 5 === 0).map(q => q.join(' '));
        if (dec > 4.5 && c.why === 'wary') R.hard.push([+dec.toFixed(1), c.brkWhy || '', +w.v.toFixed(1), +d.toFixed(1), id]);
        if (w.why === 'wary' && w.v < 0.2 && c.v > 0.5 && d < 3 && ahead > 0) R.left.push([id, +d.toFixed(1)]);
        if (d < 12) R.slow = Math.min(R.slow, 99); } };
    R.run = () => { const [k, out] = kerbs[Math.floor(rnd() * kerbs.length)], w = g.nav.walk(k[0], k[1], g.player.z, true); R.runs++;
      g.player.x = k[0]; g.player.y = k[1]; if (w.ok) g.player.z = w.z; P.state.vx = P.state.vy = 0;
      // (the cars' green, and a while of it for them to be coming at speed)
      Object.assign(J.co || J, { ph: 0, st: 'g', t: 0 }); for (let i = 0; i < 80 + rnd() * 60; i++) R.frame(null);
      const go = (to, secs) => { for (let i = 0; i < secs / dt && Math.hypot(to[0] - g.player.x, to[1] - g.player.y) > 0.8; i++) R.frame(to); };
      go(out, 5); for (let i = 0; i < 90; i++) R.frame(null); go([J.x + (rnd() - 0.5) * 12, J.y + (rnd() - 0.5) * 12], 5); for (let i = 0; i < 50; i++) R.frame(null); go(k, 7); };
    // a minute of him stood where the cars are held, by whoever is held
    R.stand = secs => { let q = null; R.quiet = true; P.bus.busy = true;
      // (in the way of whoever is coming now: twenty metres on from a car on the move by the crossing)
      for (let i = 0; i < 600 && !q; i++) { if (i % 300 === 0) Object.assign(J.co || J, { ph: 0, st: 'g', t: 0 }); R.frame(null); for (const c of g.cars.live) { const x = c.x + Math.sin(c.h) * 20, y = c.y + Math.cos(c.h) * 20; if (c.line >= 0 && c.v > 3 && Math.hypot(x - J.x, y - J.y) < 40 && road(x, y)) { q = [x, y]; break; } } }
      if (!q) return { odd: [], longest: 0, at: 'nowhere' };
      const w = g.nav.walk(q[0], q[1], g.player.z, true); g.player.x = q[0]; g.player.y = q[1]; if (w.ok) g.player.z = w.z; P.state.vx = P.state.vy = 0;
      const held = new Map(), odd = []; let longest = 0;
      for (let i = 0; i < secs / dt; i++) { if (i % 400 === 0) Object.assign(J.co || J, { ph: 0, st: 'g', t: 0 }); R.frame(null); for (const [c, h] of held) { if (h.done) continue; if (c.line < 0 || c.rev || Math.cos(c.h - h.h) < 0.5) { h.done = true; odd.push([c.line < 0 ? 'gone' : c.rev ? 'backs' : 'turned', +((i - h.i) * dt).toFixed(0), +sides(c)[0].toFixed(1)]); } else if (c.why !== 'wary') held.delete(c); else longest = Math.max(longest, (i - h.i) * dt); }
        for (const c of g.cars.live) if (c.line >= 0 && c.why === 'wary' && c.v < 0.2 && !held.has(c)) held.set(c, { h: c.h, i }); }
      return { odd, longest, at: [+g.player.x.toFixed(1), +g.player.y.toFixed(1)], road: road(g.player.x, g.player.y) }; };
  }, +(E.SEED || 1));
  for (let i = 0; i < +(E.RUNS || 6); i++) await p.evaluate(() => window.__road.run());
  const S = E.STAND === '0' ? null : await p.evaluate(() => window.__road.stand(60));
  if (S) { console.log(`     stood a minute at ${S.at}${S.road ? '' : ' (off the road)'}: a car waited for him ${S.longest.toFixed(0)} s`); if (S.odd.length) fail(`tired of waiting for him: ${JSON.stringify(S.odd.slice(0, 5))}`); if (S.longest < 45) fail(`nobody had to wait for him 45 s: nothing to say of the clocks`); }
  const r = await p.evaluate(() => { const R = window.__road; return { near: R.near, hard: R.hard, left: R.left, how: R.how, met: R.met.size, stood: R.stood.size, secs: R.frames * 0.05, road: R.onRoad * 0.05, runs: R.runs }; });
  const least = r.near.reduce((m, q) => (q[0] < m[0] ? q : m), [99]), fast = r.near.reduce((m, q) => (q[1] > m[1] ? q : m), [0, 0]), worst = r.hard.reduce((m, q) => (q[0] > m[0] ? q : m), [0]);
  console.log(`     ${r.runs} runs, ${r.secs.toFixed(0)} s, ${r.road.toFixed(0)} of them in the road; ${r.met} cars slowed or stood for him, ${r.stood} stood`);
  if (r.met < MET) fail(`only ${r.met} cars met him: nothing to say`);
  if (r.near.length) fail(`a car moving within ${NEAR} m of him in ${r.near.length} frames, nearest (m, m/s) ${JSON.stringify(least)}, fastest ${JSON.stringify(fast)}`);
  if (r.how && E.V) console.log(`     the first of them, every quarter second (m from him, m/s, why, he is in the road, his m/s): ${r.how.join(' | ')}`);
  if (r.hard.length) fail(`braked harder than ${HARD} m/s² for him ${r.hard.length} times, worst ${JSON.stringify(worst)}`);
  if (r.left.length) fail(`went on with him in its way: ${JSON.stringify(r.left.slice(0, 4))}`);
  if (!bad) console.log(`ok   dog_road: no moving car within ${NEAR} m of him, none braked hard, none went on before he had gone`);
  if (!PAGE) await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
