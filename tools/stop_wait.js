// People waiting at a bus stop, and getting on (actors.js crowd busWait, waitTick, board; December 2026): the street
// played at a stop without the story, MIN minutes of the world. Fails where nobody stands waiting at any time, where
// none of them gets on a bus that stops there, where one waits inside a wall or a post (nav.solid at their feet), or
// where one is in the carriageway, standing there or on the way (ride1 found one crossing a street to its stop).
//   xvfb-run -a node tools/stop_wait.js shibuya [minutes=6] [x,y=506,-1020]      (GAME_TIME=17:57 as the roads check)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, city = 'shibuya', MIN = '6', AT = '506,-1020'] = process.argv;
const at = AT.split(',').map(Number);

(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 400)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, city);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars', null, { timeout: 400000 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p, { asIs: true });
  await p.evaluate(at => {
    const g = window.__game, q = g.roadNet.nearest(at[0], at[1], 60);
    g.hopTo(q.x, q.y, q.z, 'the stop');
    for (let t = 0; t < 10 && (g.arriving() || g.cine.active); t += 0.25) g.advance(0.25);
    window.__sw = { most: 0, inWall: [], onRoad: [], w0: g.crowd.waiting, b0: g.crowd.waitBoarded, here: new Set(), frames: 0, at };
  }, at);
  const steps = Math.round(+MIN * 60 * 30), chunk = 30 * 20;
  for (let s = 0; s < steps; s += chunk) {
    const r = await p.evaluate(n => {
      const g = window.__game, W = window.__sw, C = g.crowd;
      for (let k = 0; k < n; k++) {
        g.frame(1 / 30); W.frames++;
        if (W.frames % 15) continue;
        let m = 0;
        for (let i = 0; i < C.active; i++) {
          const q = C.P[i];
          if (q.state !== 'atStop') continue;
          m++;
          if (q.reg && q.reg.there && g.nav.solid(q.x, q.y, q.z, 0.15) && W.inWall.length < 6) W.inWall.push([+q.x.toFixed(2), +q.y.toFixed(2)]);
          if (C.crossings && C.crossings.road(q.x, q.y) && W.onRoad.length < 6) W.onRoad.push([+q.x.toFixed(2), +q.y.toFixed(2)]); // (on its way there or standing: never in the carriageway)
        }
        W.most = Math.max(W.most, m);
        for (const c of g.cars.live) if (c.bus && c.dwell > 0 && Math.hypot(c.x - W.at[0], c.y - W.at[1]) < 25) W.here.add(`${g.cars.C.indexOf(c)}:${c.stopped}`); // (a bus standing at this stop)
      }
      return { t: W.frames / 30, most: W.most, stood: C.waiting - W.w0, on: C.waitBoarded - W.b0, stopped: W.here.size, inWall: W.inWall.length, onRoad: W.onRoad.length };
    }, Math.min(chunk, steps - s));
    console.log(`${r.t.toFixed(0)} s: waiting at most ${r.most} at once, ${r.stood} came to wait, ${r.on} got on; buses stood here ${r.stopped}; in a wall ${r.inWall}`);
    if (s + chunk >= steps) {
      const bad = [];
      if (!r.most) bad.push('nobody waited at a stop');
      if (r.stopped && !r.on) bad.push(`${r.stopped} buses stood here and none of those waiting got on`);
      if (r.onRoad) bad.push(`waiting or on the way to wait in the carriageway: ${JSON.stringify(await p.evaluate(() => window.__sw.onRoad))}`);
      if (r.inWall) bad.push(`waiting inside a wall or a post: ${JSON.stringify(await p.evaluate(() => window.__sw.inWall))}`);
      console.log(bad.length ? `FAIL stop_wait: ${bad.join('; ')}` : `ok   stop_wait: up to ${r.most} waiting at once, ${r.on} of them on a bus`);
      await b.close();
      process.exit(bad.length ? 1 : 0);
    }
  }
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
