// The longest time each in-arm of a junction waits between its cars' greens, with the world running: a signal that never
// comes round to an arm holds its queue for good (the roads target's watch, a bus at 803 stood 150 s at its light).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/arm_wait.js [junctions=803,801] [seconds=480]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, IDS = '803,801', SECS = '480'] = process.argv;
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
  const r = await p.evaluate(async ([IDS, SECS]) => {
    const g = window.__game, JN = g.junctions, out = [];
    const js = IDS.split(',').map(id => JN.J.find(x => String(x.id) === id)).filter(Boolean);
    const j0 = js[0]; g.hopTo(j0.x + 40, j0.y + 40, g.player.z, 'the kerb'); g.advance(10);
    const st = js.map(j => ({ j, last: j.arms.map(() => 0), worst: j.arms.map(() => 0), log: [] }));
    for (let t = 0; t < SECS; t += 0.5) {
      g.advance(0.5);
      for (const s of st) { const j = s.j; s.j.arms.forEach((a, i) => { if (!a.in) return; if (JN.light(a) === 'g') s.last[i] = t; else s.worst[i] = Math.max(s.worst[i], t - s.last[i]); });
        if (t % 5 === 0) s.log.push(`${t}:${j.ph}${j.st}${Math.round(j.t)}`); }
    }
    for (const s of st) out.push({ id: s.j.id, scr: !!s.j.scramble, arms: s.j.arms.map((a, i) => a.in ? `arm ${i} ph${a.phase} longest red ${s.worst[i]} s` : null).filter(Boolean), log: s.log.join(' ') });
    return out;
  }, [IDS, +SECS]);
  for (const o of r) { console.log(`junction ${o.id}${o.scr ? ' (scramble)' : ''}: ${o.arms.join('; ')}`); if (process.env.TRACE) console.log('  ' + o.log); }
  await b.close();
})();
