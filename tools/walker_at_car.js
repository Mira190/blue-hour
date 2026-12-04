// Who stands within half a metre of a stopped car's box, and what holds them (issue 277's gate, a probe): the world run
// with the player at a place, each walker found there named once a second with its kind (the square's, `pz`, with its
// phase, or a footway's), its speed, what held it (p.why, p.whyBad), and the car's own reason.
//   xvfb-run -a node tools/walker_at_car.js [x,y=341.7,-981.7] [seconds=60]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, at = '341.7,-981.7', SECS = '60'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  p.on('console', m => { if (m.text().startsWith('WC ')) console.log(m.text().slice(3)); });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.crowd', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  await p.evaluate(async ([X, Y, SECS]) => {
    const g = window.__game, C = g.crowd, P = g.player;
    g.hopTo(X, Y, P.z, 'the kerb'); g.advance(5);
    C.why = true;
    const last = new Map();
    for (let k = 0; k < SECS * 30; k++) {
      g.frame(1 / 30);
      for (const c of g.cars.live) {
        if (!(c.line >= 0) || (c.v || 0) > 0.3 || Math.hypot(c.x - X, c.y - Y) > 40) continue;
        const fx = Math.sin(c.h), fy = Math.cos(c.h);
        for (let i = 0; i < C.active; i++) {
          const q = C.P[i]; if (!q || Math.abs(q.x - c.x) > c.half + 2 || Math.abs(q.y - c.y) > c.half + 2) continue;
          const dx = q.x - c.x, dy = q.y - c.y, ea = Math.max(0, Math.abs(dx * fx + dy * fy) - c.half), eb = Math.max(0, Math.abs(-dx * fy + dy * fx) - c.hw), gap = Math.hypot(ea, eb) - 0.25;
          if (gap > 0.5 || (last.get(i) || -99) > k - 30) continue;
          last.set(i, k);
          console.log('WC ' + JSON.stringify({ t: +(k / 30).toFixed(1), gap: +gap.toFixed(2), at: [+q.x.toFixed(1), +q.y.toFixed(1)], kind: q.pz ? 'square ' + q.ph : 'footway', state: q.state, v: +(q.v || 0).toFixed(2), lat: q.lat != null ? +q.lat.toFixed(2) : null, why: q.why, whyBad: q.whyBad, jam: q.jam, car: { at: [+c.x.toFixed(1), +c.y.toFixed(1)], why: c.why, still: +(c.still || 0).toFixed(1) } }));
        }
      }
      if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
    }
  }, [...at.split(',').map(Number), +SECS]);
  await b.close();
})();
