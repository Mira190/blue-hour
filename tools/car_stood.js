// What holds a car standing near a place (a probe): the world run with the player at a stand, every car stood a second or
// more within R m of the place named every 5 s with its reason (c.why), the car or movement holding it, its movement
// across a junction and its place across the lane.
//   xvfb-run -a node tools/car_stood.js [place x,y=274.1,-993.8] [stand x,y=372,-1010] [seconds=240] [R=6]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, at = '274.1,-993.8', stand = '372,-1010', SECS = '240', RR = '6'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  p.on('console', m => { if (m.text().startsWith('CS ')) console.log(m.text().slice(3)); });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  await p.evaluate(async ([X, Y, SX, SY, SECS, R]) => {
    const g = window.__game, P = g.player, f = v => +(+v).toFixed(2);
    g.hopTo(SX, SY, P.z, 'the kerb'); g.advance(5);
    for (let k = 0; k < SECS * 30; k++) {
      g.frame(1 / 30);
      if (k % 150) { if (k % 300 === 0) await new Promise(r => setTimeout(r, 0)); continue; }
      for (const c of g.cars.live) {
        if (!(c.line >= 0) || (c.still || 0) < 1 || Math.hypot(c.x - X, c.y - Y) > R) continue;
        const by = c.front || c.xBy || c.roomBy;
        console.log('CS ' + JSON.stringify({ t: k / 30, at: [f(c.x), f(c.y)], still: f(c.still), why: c.why, mv: c.mv ? `${c.mv.j.id} ${c.mv.a.i}>${c.mv.e.m.i}` : null, line: c.line, s: f(c.s), lo: f(c.lo || 0), boxD: c.boxD == null ? null : f(c.boxD), by: by ? { at: [f(by.x), f(by.y)], why: by.why, still: f(by.still || 0), mv: by.mv ? `${by.mv.j.id} ${by.mv.a.i}>${by.mv.e.m.i}` : null } : null, bus: c.half > 4 }));
      }
    }
  }, [...at.split(',').map(Number), ...stand.split(',').map(Number), +SECS, +RR]);
  await b.close();
})();
