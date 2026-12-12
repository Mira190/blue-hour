// A car waiting at one junction's line to cross the next one with it (a pair, actors.js twin), stood long: every 5 s,
// its own light, the second's light and phase, why it waits and who holds its room. The 150 s stand of the roads watch
// at 802 with the Scramble's arm 1, issue 224's follow-up. A probe.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/pair_wait.js [junctions=802,803,800] [seconds=480] [stand x,y=262,-1004]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, IDS = '802,803,800', SECS = '480', AT = '262,-1004'] = process.argv;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  const r = await p.evaluate(async ([IDS, SECS, AT]) => {
    const g = window.__game, JN = g.junctions, ids = new Set(IDS.split(',')), [X, Y] = AT.split(',').map(Number), still = new Map(), log = new Map();
    g.hopTo(X, Y, g.player.z, 'the kerb'); g.advance(10);
    for (let t = 0; t < SECS; t += 1) {
      g.advance(1);
      for (const c of g.cars.live) {
        const a = c.lineArm;
        if (!a || !ids.has(String(a.j.id)) || (c.v || 0) > 0.3 || c.toLine == null || c.toLine > 30) { still.delete(c); continue; }
        const n = (still.get(c) || 0) + 1; still.set(c, n);
        if (n >= 40 && n % 5 === 0) {
          const a2 = c.ex2 && c.ex2.a, j2 = a2 && a2.j;
          const L = log.get(c) || (log.set(c, []), log.get(c));
          L.push(`${n}s at j${a.j.id} arm ${a.i} toLine ${(+c.toLine).toFixed(1)} why ${c.why}${c.heldBy ? '/' + c.heldBy : ''} lt ${JN.light(a, c.lineEx)}${a2 ? ` then j${j2.id} arm ${a2.i} lt2 ${JN.light(a2, c.ex2.e)} ph${j2.ph}${j2.st}${Math.round(j2.t)}${c.ex2.e ? ' >' + c.ex2.e.m.i : ''}` : ''}${c.roomBy ? ` roomBy ${c.roomBy.x.toFixed(0)},${c.roomBy.y.toFixed(0)} ${c.roomBy.why} v${(c.roomBy.v || 0).toFixed(1)}` : ''}${c.xBy ? ` xBy ${c.xBy.x.toFixed(0)},${c.xBy.y.toFixed(0)} ${c.xBy.why}` : ''}${c.front ? ` front ${c.front.why}` : ''}`);
        }
      }
    }
    return [...log.values()].map(L => L.slice(0, 30));
  }, [IDS, +SECS, AT]);
  if (!r.length) console.log('ok   none stood 40 s at those lines');
  for (const L of r) { console.log('car:'); for (const l of L) console.log('   ' + l); }
  await b.close();
})();
