// The crowd's footways in the carriageway (a probe, issue 224's follow-up): every footway of the crowd's network sampled
// each metre, and the stretches that lie in a road (the crowd's own carriageway test, crowd.crossings.road) more than
// 4 m from any crossing of that footway (where the signals hold the walkers) summed and listed, nearest the Scramble
// first. A walker on such a stretch walks in the road at any time: south of the Scramble footway 2223 runs inside piece
// 1670's surveyed 14 m carriageway, and its walkers held the Scramble's cars in their green.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/footway_road.js [radius m=400] [centre x,y=369,-1001]
const { chromium } = require('playwright');
const { pinClock } = require('./pin_clock');
const { startPlay } = require('./start_play');
const [,, RAD = '400', AT = '369,-1001'] = process.argv;
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.crowd && window.__game.crowd.crossings', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  const [cx, cy] = AT.split(',').map(Number);
  const r = await p.evaluate(([cx, cy, R]) => {
    const g = window.__game, N = g.crowdNet, road = g.crowd.crossings.road, by = g.crowd.crossings.byLine, at = {}, out = [];
    let total = 0, inRoad = 0; const tot = { along: 0, across: 0 };
    for (let i = 0; i < N.L.length; i++) {
      const l = N.L[i]; if (!l || !l.pts || l.pts.length < 6) continue;
      if (Math.hypot(l.pts[0] - cx, l.pts[1] - cy) > R + l.len) continue;
      const X = (by && by.get(i)) || [];
      let run = 0, s0 = null, worst = 0, along = 0, across = 0;
      for (let s = 0.5; s < l.len; s += 1) {
        N.at(i, s, at);
        if (Math.hypot(at.x - cx, at.y - cy) > R) continue;
        total++;
        const held = X.some(q => Math.abs(q.s - s) < 4);
        if (road(at.x, at.y) && !held) {
          inRoad++; run++; if (s0 == null) s0 = [at.x, at.y]; worst = Math.max(worst, run);
          // (along the road or across it: the footway's heading against the nearest road piece's)
          const q = g.roadNet.nearest(at.x, at.y, 12), hx = at.hx, hy = at.hy;
          if (q) { const rq = {}; g.roadNet.at(q.line, q.s, rq); const sin = Math.abs(hx * rq.hy - hy * rq.hx); if (sin < 0.5) { along++; tot.along++; } else { across++; tot.across++; } }
        } else run = 0;
      }
      if (worst >= 3) out.push({ i, c: l.c || '', len: Math.round(l.len), m: worst, along, across, at: s0.map(v => Math.round(v)), d: Math.round(Math.hypot(s0[0] - cx, s0[1] - cy)) });
    }
    out.sort((u, v) => u.d - v.d);
    return { total, inRoad, out, tot };
  }, [cx, cy, +RAD]);
  for (const o of r.out.slice(0, 25)) console.log(`  footway ${o.i} (${o.c}, ${o.len} m): ${o.m} m running in the road (${o.along} m along it, ${o.across} m across) from ${o.at.join(',')}, ${o.d} m from the centre`);
  console.log(`${r.total} m of the crowd's footways within ${RAD} m; ${r.inRoad} m in the road away from a crossing (${r.tot.along} m along a road, ${r.tot.across} m across one); ${r.out.length} footways with 3 m or more running`);
  await b.close();
})();
