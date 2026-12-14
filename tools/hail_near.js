// A taxi hailed by the Scramble's queues is there within half a minute (issue 328; web/game/rides.js bestFrom): the free
// game's hail at Dogenzaka's foot waited 40 s for a taxi made 222 m round, every place within 20 s of the pick-up ruled out as
// "busy" by any slow car within 25 m of it, a queue across the street or round the corner too. A place is busy now only for
// a car in its way there. Played on the walk at 17:57 with the page's frames stopped: you stood at the kerb where the free
// game hails (331,-1086), the traffic's own taxis taken off it so that each ride is made round the corner, then N hails a
// minute of the world apart, each cancelled after: fails if one is planned to take longer than T (30 s, the half minute
// game_check holds).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/hail_near.js          (PORT; N=5; T=30; AT=x,y)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const N = +(process.env.N || 5), T = +(process.env.T || 30);
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.roadNet', null, { timeout: 400000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await p.waitForFunction(() => window.__game.vlib && window.__game.vlib.carsFull, null, { timeout: 120000, polling: 500 }).catch(() => {});
  const r = await p.evaluate(async ([N, at]) => {
    const g = window.__game, me = g.player, out = [];
    const put = () => { me.x = at[0]; me.y = at[1]; me.z = g.nav.terrain(at[0], at[1]); };
    put();
    for (let k = 0; k < 120; k++) { g.advance(0.25); put(); } // (the traffic made round you)
    for (let n = 0; n < N; n++) {
      for (const c of g.cars.live) if (c.taxi) c.taxi = false; // (none of the traffic's: a ride from round the corner)
      if (g.ride()) g.cancelRide();
      g.hail();
      const o = g.ride();
      if (!o) out.push({ n, none: document.getElementById('g-toasts') ? document.getElementById('g-toasts').textContent.slice(-80) : 'no ride' });
      else { out.push({ n, eta: +(g.rideEta ? g.rideEta() : o.drv.timeLeft()).toFixed(1), way: Math.round(o.drv.path.len) }); g.cancelRide(); }
      for (let k = 0; k < 240; k++) { g.advance(0.25); put(); }
    }
    return out;
  }, [N, (process.env.AT || '331,-1086').split(',').map(Number)]);
  let bad = 0;
  for (const o of r) {
    if (o.none != null) { bad++; console.log(`FAIL hail ${o.n + 1}: no taxi came (${o.none})`); }
    else if (o.eta > T) { bad++; console.log(`FAIL hail ${o.n + 1}: a taxi made ${o.way} m round, planned to take ${o.eta} s (over ${T})`); }
    else console.log(`ok   hail ${o.n + 1}: a taxi made ${o.way} m off, there in ${o.eta} s`);
  }
  console.log(bad ? `FAIL ${bad} of ${r.length} hails by the Scramble's queues over half a minute` : `ok   ${r.length} hails by the Scramble's queues, each taxi there within ${T} s`);
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
