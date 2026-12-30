// A footway's walkers spread across the stripes' width at the Scramble's kerbs stand off its road (the roads check).
// Coming up to a scramble's crosswalk on a footway, the crowd spreads across the width of its stripes, 3.4 m either side of
// the footway's line (actors.js walk, SCR_HW), and waits there for the walk. Where the pavement is narrower than that, the
// place across was taken whatever lay there: at the Scramble's north-west corner footway 3296 runs a metre inside its kerb,
// and its walkers stood 1.7 to 3.4 m out, in the lane of arm 0, 33 and 58 s at a time, five at once in the traffic's turn,
// roads red 2 plays in 15 (tools/junction_flow.js). Here every footway that crosses a scramble's arm on its walk is asked,
// every half metre of the last five before its kerb, from either way, for the place across at each offset out to the
// stripes' width (actors.js spreadOff, as walk asks it), and where the footway's own line there is off the road, each
// place must be off the crowd's road and out of the drawn carriageway.
//   python3 -m http.server 8800 --directory web &
//   GAME_TIME=17:57 xvfb-run -a node tools/kerb_spread.js
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.crowd && window.__game.crowd.plazas && window.__game.crowd.plazas.length && window.__game.crowd.crossings', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const r = await p.evaluate(() => {
    const g = window.__game, C = g.crowd, N = g.crowdNet, cw = g.nav && g.nav.carriageway, HW = 3.4;
    if (!C.spreadOff) return { err: 'the crowd gives no spreadOff to ask' };
    if (!N || !N.at) return { err: 'no crowd network to walk' };
    const out = { lines: 0, asked: 0, road: [], cw: [] }, at = {};
    for (const [line, X] of C.crossings.byLine) for (const x of X) {
      const sc = x.scramble || x.at, pz = sc && sc.plaza;
      if (!pz || !pz.road) continue;
      out.lines++;
      const len = N.L[line].len;
      for (const dir of [1, -1]) for (let k = 0; k <= 10; k++) {
        const s = x.s - dir * (x.kerb + k * 0.5);
        if (s < 0 || s > len) continue;
        N.at(line, s, at);
        if (pz.road(at.x, at.y)) continue; // (its line out on the road there: the walk itself)
        const hx = at.hx * dir, hy = at.hy * dir;
        for (let want = -HW; want <= HW + 1e-6; want += 0.4) {
          const w = C.spreadOff(line, s, dir, want, pz.road), px = at.x - hy * w, py = at.y + hx * w;
          out.asked++;
          const where = `${px.toFixed(2)},${py.toFixed(2)} (footway ${line} s ${s.toFixed(1)} way ${dir}, ${w.toFixed(1)} m across for ${want.toFixed(1)})`;
          if (pz.road(px, py)) out.road.push(where);
          else if (cw && cw(px, py)) out.cw.push(where);
        }
      }
    }
    return out;
  });
  await b.close();
  if (r.err) { console.log(`FAIL kerb_spread: set-up: ${r.err}`); process.exit(1); }
  if (r.lines < 8) { console.log(`FAIL kerb_spread: set-up: only ${r.lines} footways crossing a scramble's arm on its walk (8 at least)`); process.exit(1); }
  if (r.road.length || r.cw.length || bad) {
    if (r.road.length) console.log(`FAIL kerb_spread: ${r.road.length} of ${r.asked} places across a footway at a scramble's kerb in the crowd's road: ${r.road.slice(0, 4).join('; ')}`);
    if (r.cw.length) console.log(`FAIL kerb_spread: ${r.cw.length} of ${r.asked} places across a footway at a scramble's kerb in the drawn carriageway: ${r.cw.slice(0, 4).join('; ')}`);
    process.exit(1);
  }
  console.log(`ok   kerb_spread: ${r.asked} places across ${r.lines} footways at the scrambles' kerbs, none in a road or carriageway`);
})().catch(e => { console.log('FAIL kerb_spread:', String(e).slice(0, 300)); process.exit(1); });
