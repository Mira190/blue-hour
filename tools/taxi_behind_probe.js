// How often a taxi of the traffic can have your car set down behind it at once (tools/taxi_behind.js, a probe): from places
// round the walk, the world run a while at each, the old rule (30 m straight behind a taxi on the move, no car within 6 m)
// against the new (along the taxi's lane, 20 to 70 m, on the move first, then any), each tried without the world moving on.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/taxi_behind_probe.js [places=12] [hour=18:20]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, N = '12', HOUR = '18:20'] = process.argv;
(async () => {
  process.env.GAME_TIME = HOUR;
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 800, height: 500 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.pursuit', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  const r = await p.evaluate(async n => {
    const g = window.__game, P = g.player, S = g.pursuit(), R = g.roadNet, q0 = {}, q = {};
    const places = [[372, -1041], [480, -722], [560, -1100], [247, -964], [300, -1120], [420, -900], [330, -990], [505, -996], [390, -1220], [260, -1060], [450, -1060], [350, -880]].slice(0, n);
    const clearAt = (x, y, c) => !g.cars.live.some(o => o !== c && o.line >= 0 && Math.hypot(o.x - x, o.y - y) < 6);
    const onRoad = (x, y, z) => { const f = g.nav.floorAt(x, y, z + 2); return f && Math.abs(f.z - z) <= 0.8 && (!g.nav.carriageway || g.nav.carriageway(x, y) === true); };
    const out = [];
    for (const [x, y] of places) {
      g.hopTo(x, y, P.z, 'the kerb'); g.advance(60);
      const taxis = g.cars.live.filter(c => c.line >= 0 && c.taxi && !c.park && Math.hypot(c.x - P.x, c.y - P.y) < 500), moving = taxis.filter(c => c.v > 3);
      let old = 0, neu = 0;
      for (const c of moving) { const fx = Math.sin(c.h), fy = Math.cos(c.h), x2 = c.x - fx * 30, y2 = c.y - fy * 30; if (onRoad(x2, y2, c.z) && clearAt(x2, y2, c)) old++; }
      for (const c of taxis) {
        const L = R.L[c.line]; let ok = false;
        for (let bb = 20; bb <= 70 && !ok; bb += 2.5) {
          const s = c.s - (c.dir > 0 ? 1 : -1) * bb; if (s < 0 || s > L.len) continue;
          R.at(c.line, c.s, q0); const h0 = Math.atan2(q0.hx, q0.hy), off = (c.x - q0.x) * Math.cos(h0) - (c.y - q0.y) * Math.sin(h0);
          R.at(c.line, s, q); const h1 = Math.atan2(q.hx, q.hy), x2 = q.x + Math.cos(h1) * off, y2 = q.y - Math.sin(h1) * off;
          if (onRoad(x2, y2, q.z) && clearAt(x2, y2, c)) ok = true;
        }
        if (ok) neu++;
      }
      out.push({ at: [x, y], taxis: taxis.length, moving: moving.length, old, neu });
      await new Promise(rr => setTimeout(rr, 0));
    }
    return out;
  }, +N);
  for (const o of r) console.log(`${o.at.join(',')}: ${o.taxis} taxis within 500 m, ${o.moving} on the move; a place behind at once: 30 m straight ${o.old}, along the lane ${o.neu}`);
  console.log(`places where the old rule had none: ${r.filter(o => !o.old).length} of ${r.length}; the new: ${r.filter(o => !o.neu).length}`);
  await b.close();
})();
