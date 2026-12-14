// The world's upkeep follows a held player (game.js settle, issue 334). A harness holds the game and moves the player:
// the world's clock stands, and the once-a-second upkeep that lays the ground's fine tiles round the player (groundLod)
// and builds the buildings' cells there never ran, so the place was drawn as the place before had it. Here the game is
// held, the player put down at places a kilometre and more apart, and only frames drawn, no advance(): at each, the
// ground's tile under the player must be drawn fine (its coarse one hidden) and the buildings' stream must stand there.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/held_upkeep.js
'use strict';
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');

(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  const r = await p.evaluate(async () => {
    const g = window.__game, T = g.groundTiles ? g.groundTiles() : null, C = g.Wd.groundMeshes;
    if (!T || !g.fineTiles) return { error: 'the game hands over no ground tiles' };
    g.hold(true);
    const out = [];
    for (const [x, y] of [[-750, -1128], [900, -2500], [370, -1000], [-1500, -600]]) {
      const pl = g.player; pl.x = x; pl.y = y; pl.z = g.nav.terrain(x, y);
      for (let k = 0; k < 10; k++) await new Promise(r => requestAnimationFrame(r)); // (frames only: the game held, no advance())
      const i = T.findIndex(t => x >= t.x0 && x < t.x1 && y >= t.y0 && y < t.y1), F = g.fineTiles();
      const st = window.__buildings && window.__buildings.stream;
      out.push({ at: [x, y], tile: i, fine: i >= 0 && !!F[i] && F[i].visible, coarseHidden: i >= 0 && !C[i].visible, stream: st && st.at ? +Math.hypot(st.at[0] - x, st.at[1] - y).toFixed(1) : null });
    }
    g.hold(false);
    return { out };
  });
  await b.close();
  if (r.error) { console.log(`FAIL held_upkeep: ${r.error}`); process.exit(1); }
  const bad = r.out.filter(o => o.tile >= 0 && (!o.fine || !o.coarseHidden || (o.stream != null && o.stream > 1)));
  const what = r.out.map(o => `(${o.at}) tile ${o.tile} ${o.fine ? 'fine' : 'coarse'}${o.coarseHidden ? '' : ', its coarse drawn'}, the stream ${o.stream} m off`).join('; ');
  console.log(bad.length ? `FAIL held_upkeep: a held player put down elsewhere, the place drawn as the one before had it: ${what}` : `ok   held_upkeep: a held player put down at ${r.out.length} places, each drawn round them: ${what}`);
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log(`FAIL held_upkeep: ${String(e).slice(0, 300)}`); process.exit(1); });
