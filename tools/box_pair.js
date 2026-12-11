// A car standing in one junction's box for room or a light at the junction just after it (a pair crossed together,
// junctions.js twin; issue 224's box rule): what it was let in for, where it stands and what it waits on. A probe.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/box_pair.js [junction=801] [seconds=360]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, JID = '801', SECS = '360'] = process.argv;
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
  const r = await p.evaluate(async ([JID, SECS]) => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, j = JN.J.find(x => String(x.id) === JID), out = [], seen = new Map();
    g.hopTo(j.x + 40, j.y - 40, g.player.z, 'the kerb'); g.advance(20);
    const A = a => a ? `j${a.j.id} arm ${a.i}` : '-';
    for (let t = 0; t < SECS; t++) {
      g.advance(1);
      for (const c of g.cars.live) {
        if (c.line < 0 || (c.v || 0) >= 0.3 || Math.hypot(c.x - j.x, c.y - j.y) > (j.reach || 25) + 6) continue;
        if (!/^(room|light|car|held)$/.test(c.why || '')) continue;
        const n = (seen.get(c) || 0) + 1; seen.set(c, n);
        if (n !== 8) continue; // (stood 8 s there: described once)
        const l = L[c.line];
        out.push(`${t}s ${c.bus ? 'bus' : 'car'} ${c.x.toFixed(1)},${c.y.toFixed(1)} why ${c.why} on line ${c.line} (${l.len.toFixed(1)} m) s ${(+c.s).toFixed(1)} dir ${c.dir}; mv ${c.mv ? `${A(c.mv.a)}>${c.mv.e && c.mv.e.m.i}` : '-'}; mv0 ${c.mv0 ? `${A(c.mv0.a)}>${c.mv0.e && c.mv0.e.m.i}` : '-'}; its line ${A(c.lineArm)} toLine ${c.toLine != null ? (+c.toLine).toFixed(1) : '-'} light ${c.lineArm ? JN.light(c.lineArm, c.lineEx) : '-'}; ex2 ${c.ex2 ? A(c.ex2.a) + ' light ' + JN.light(c.ex2.a, c.ex2.e) : '-'}; roomBy ${c.roomBy ? `${c.roomBy.x.toFixed(0)},${c.roomBy.y.toFixed(0)} ${c.roomBy.why} v${(c.roomBy.v || 0).toFixed(1)}` : '-'}; front ${c.front ? `${c.front.x.toFixed(0)},${c.front.y.toFixed(0)} ${c.front.why}` : '-'}`);
      }
      for (const c of [...seen.keys()]) if ((c.v || 0) >= 0.3) seen.delete(c);
    }
    return out;
  }, [JID, +SECS]);
  for (const l of r.slice(0, 40)) console.log(l);
  await b.close();
})();
