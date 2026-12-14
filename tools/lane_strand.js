// No way into a stretch lands its cars in a lane that has no way on at the stretch's next line, where the stretch is too
// short to move across on (junctions.js exits: land, oneLaneOn; issue 306). Read off the road graph as the page builds it,
// every junction prepared: for each arm on a two-lane piece under 60 m with a lane its ways on do not go from (a second
// lane that ends before the junction, in another arm's way), the ways in from the junction before, and the lane each one's
// cars land in. Before, 13 ways in on the map fed such a lane: 1470's onto the 24 m to 1471, 1779's onto the 47 m to 1776
// (the two prepared each from the other), and the fork's at 109 where 803's arm 2 starved; their cars came to the line in
// the lane that ends and moved across, or stood, in a queue.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/lane_strand.js
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  const r = await p.evaluate(() => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, rows = [];
    const all = [];
    for (const j of JN.J) for (const a of j.arms) if (a.in) for (const e of JN.exits(a)) all.push([a, e]); // (every junction prepared)
    let short = 0;
    for (const j of JN.J) for (const a of j.arms) {
      if (!a.in || JN.lanesOf(L[a.line]) < 2 || L[a.line].len > 60) continue;
      const ex = JN.exits(a);
      if (!ex.length) continue;
      for (const ln of [0, 1]) if (!ex.some(e => e.lanes && e.lanes.includes(ln))) {
        short++;
        for (const [u, e] of all) {
          if (e.m.line !== a.line || 1 - e.m.end !== a.end) continue;
          const lands = e.land != null ? [e.land] : e.lanes || [];
          if (lands.includes(ln)) rows.push(`${u.j.id} arm ${u.i} onto the ${L[a.line].len.toFixed(1)} m to ${j.id} arm ${a.i}: from lanes [${e.lanes}] its cars land in lane ${ln}, which has no way on there`);
        }
      }
    }
    return { short, rows };
  });
  for (const s of r.rows) { bad++; console.log(`FAIL ${s}`); }
  console.log(bad ? `FAIL lane_strand: ${r.rows.length} way(s) in land cars in a lane with no way on (of ${r.short} such lanes under 60 m)` : `ok   lane_strand: no way in lands its cars in a lane with no way on at the next line of a stretch too short to move across on (${r.short} such lanes under 60 m)`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
