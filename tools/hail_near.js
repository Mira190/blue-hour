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
    // (the rule itself, staged: a place on a two-way street by you, a car of the traffic stood across the street on another
    // piece 6 to 15 m from it (no car in its way: not busy), then one stood 10 m ahead of it on its own piece and way (busy))
    const L = g.roadNet.L, q = {}, rule = {};
    let pl = null, xs = null, nNear = 0;
    for (let i = 0; i < L.length && !pl; i++) {
      const l = L[i]; if (l.len < 24) continue;
      g.roadNet.at(i, l.len / 2, q); if (Math.hypot(q.x - me.x, q.y - me.y) > 200) continue; nNear++;
      const cand = { line: i, s: l.len / 2, dir: l.ow ? Math.sign(l.ow) : 1, x: q.x, y: q.y, z: q.z };
      for (let k = 0; k < L.length && !xs; k++) { if (k === i) continue; const m = L[k]; for (let u = 0; u <= m.len; u += 2) { g.roadNet.at(k, u, q); const d = Math.hypot(q.x - cand.x, q.y - cand.y); if (d > 8 && d < 18 && Math.abs(q.z - cand.z) < 3) { xs = { line: k, s: u }; break; } } }
      if (xs) pl = cand;
    }
    if (pl) {
      const cars = g.cars.live.filter(c => c.line >= 0 && !c.bus && !c.taxi), [X, Y] = cars.slice(-2), farL = L.findIndex(m => m.len > 150 && !m.ow && Math.hypot(m.pts[0] - pl.x, m.pts[1] - pl.y) > 600);
      g.cars.live.filter(c => c.line >= 0 && Math.hypot(c.x - pl.x, c.y - pl.y) < 40).forEach((c, k) => g.cars.putOn(c, farL, 5 + (k % 25) * 5.5, 1, 0, 0));
      g.cars.putOn(X, xs.line, xs.s, 1, 0, 0); rule.across = g.rideBusy(pl);
      g.cars.putOn(Y, pl.line, pl.s + 10 * pl.dir, pl.dir, 0, 0); rule.ahead = g.rideBusy(pl);
      rule.where = `${pl.x.toFixed(0)},${pl.y.toFixed(0)} on piece ${pl.line}, the car across on ${xs.line}`;
    } else rule.none = `${L.filter(l => l.len >= 24).length} pieces of 24 m and more, ${nNear} by you; you at ${me.x.toFixed(0)},${me.y.toFixed(0)}`;
    out.rule = rule;
    for (let n = 0; n < N; n++) {
      for (const c of g.cars.live) if (c.taxi) c.taxi = false; // (none of the traffic's: a ride from round the corner)
      if (g.ride()) g.cancelRide();
      g.hail();
      const o = g.ride();
      if (!o) out.push({ n, none: document.getElementById('g-toasts') ? document.getElementById('g-toasts').textContent.slice(-80) : 'no ride' });
      else { out.push({ n, eta: +(g.rideEta ? g.rideEta() : o.drv.timeLeft()).toFixed(1), way: Math.round(o.drv.path.len) }); g.cancelRide(); }
      for (let k = 0; k < 240; k++) { g.advance(0.25); put(); }
    }
    return { hails: out, rule: out.rule };
  }, [N, (process.env.AT || '331,-1086').split(',').map(Number)]);
  let bad = 0;
  const R = r.rule;
  if (R.none) { bad++; console.log(`FAIL no place by you with a piece across the street to stage the rule (${R.none})`); }
  else if (R.across || !R.ahead) { bad++; console.log(`FAIL the rule at ${R.where}: ${R.across ? 'busy for a car stood across the street on another piece, none in its way' : 'not busy for a car stood 10 m ahead of it on its own piece and way'}`); }
  else console.log(`ok   a place to make a taxi at ${R.where}: not busy for a car across the street, busy for one 10 m ahead in its way`);
  r.hails.n = r.hails.length;
  for (const o of r.hails) {
    if (o.none != null) { bad++; console.log(`FAIL hail ${o.n + 1}: no taxi came (${o.none})`); }
    else if (o.eta > T) { bad++; console.log(`FAIL hail ${o.n + 1}: a taxi made ${o.way} m round, planned to take ${o.eta} s (over ${T})`); }
    else console.log(`ok   hail ${o.n + 1}: a taxi made ${o.way} m off, there in ${o.eta} s`);
  }
  console.log(bad ? `FAIL ${bad} of the rule and ${r.hails.length} hails by the Scramble's queues: a taxi over half a minute, or a place busy wrongly` : `ok   ${r.hails.length} hails by the Scramble's queues, each taxi there within ${T} s, and the rule held`);
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
