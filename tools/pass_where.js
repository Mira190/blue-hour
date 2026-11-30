// Where the traffic slows or waits for a person beside its way (issue 276, actors.js traffic: PASS_*), the world run
// without drawing round the player on foot: the car-seconds slowed (the person's pass speed was what set its speed) and
// held (stood for someone standing within PASS_HOLD of its side), by 20 m cell, the busiest first, against all the
// car-seconds within 60 m.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/pass_where.js [x,y=336,-1100] [minutes of world=5]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, at = '336,-1100', mins = '5'] = process.argv;
const [X, Y] = at.split(',').map(Number);
if (!process.env.GAME_TIME) process.env.GAME_TIME = '17:57';
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await p.evaluate(() => window.__game.lateReady && window.__game.lateReady());
  await startPlay(p);
  await p.waitForTimeout(2000);
  const r = await p.evaluate(async ([X, Y, mins]) => {
    const g = window.__game, P = g.player;
    let carS = 0;
    for (let k = 0; k < mins * 60 * 30; k++) {
      Object.assign(P, { x: X, y: Y, speed: 0 });
      g.frame(1 / 30);
      for (const c of g.cars.live) if (c.line >= 0 && Math.abs(c.x - X) < 60 && Math.abs(c.y - Y) < 60) carS += 1 / 30;
      if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
    }
    const S = g.cars.stats();
    return { carS: Math.round(carS), passAt: (S.passAt || []).map(([k, [a, h]]) => [k, +a.toFixed(1), +h.toFixed(1)]) };
  }, [X, Y, +mins]);
  console.log(`${mins} min of world round ${at}: ${r.carS} car-seconds within 60 m`);
  console.log('cell, s slowed, s held:'); for (const e of r.passAt) console.log('  ', JSON.stringify(e));
  await b.close();
})();
