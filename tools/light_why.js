// Cars held long under the reason 'light' while their own line's light is green: what holds them (the junction just
// after, crossed with this one, and its light; issue 224's follow-up, a bus stood 150 s at 803 under 'light' while every
// arm of 803 had its green within 76 s, tools/arm_wait.js).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/light_why.js [x,y=262,-1004] [seconds=360]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, AT = '262,-1004', SECS = '360'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  const r = await p.evaluate(async ([AT, SECS]) => {
    const g = window.__game, JN = g.junctions, [X, Y] = AT.split(',').map(Number), held = new Map(), out = {};
    g.hopTo(X, Y, g.player.z, 'the kerb'); g.advance(5);
    for (let t = 0; t < SECS; t += 0.5) {
      g.advance(0.5);
      for (const c of g.cars.live) {
        if (Math.hypot(c.x - X, c.y - Y) > 250 || c.why !== 'light' || (c.v || 0) > 0.15) { held.delete(c); continue; }
        const a = c.lineArm, own = a ? JN.light(a, c.lineEx) : null;
        if (own !== 'g') { held.delete(c); continue; }
        const n = (held.get(c) || 0) + 0.5; held.set(c, n);
        if (n % 10 === 0) {
          const a2 = c.ex2 && c.ex2.a, k = `${c.bus ? 'bus' : 'car'} at ${a.j.id} arm ${a.i} (ph${a.phase}, j ph${a.j.ph}${a.j.st}) then ${a2 ? `${a2.j.id} arm ${a2.i} ph${a2.phase} light ${JN.light(a2, c.ex2.e)} j ph${a2.j.ph}${a2.j.st}${a2.j.scramble ? ' scramble' : ''}` : 'no second'}`;
          out[k] = Math.max(out[k] || 0, n);
        }
      }
    }
    return out;
  }, [AT, +SECS]);
  const e = Object.entries(r).sort((u, v) => v[1] - u[1]);
  if (!e.length) console.log('ok   none held under light with its own light green');
  for (const [k, n] of e) console.log(`held ${n} s under 'light' on its own green: ${k}`);
  await b.close();
})();
