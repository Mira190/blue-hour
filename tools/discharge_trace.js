// A queue let away at a green, car by car (issue 224, a probe): with the player at a stand, at each green of junction J's
// arm A every car queued on its piece is followed from the green's start: when it starts to move, when its front
// crosses the stop line, the headway to the car before it at the line, and what it stood for (c.why, and the car or
// movement holding it) while the light was green. Prints each green's queue and, at the end, the reasons summed.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/discharge_trace.js [junction=801] [arm=3] [stand x,y=372,-1010] [minutes=8]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, JID = '801', ARM = '3', stand = '372,-1010', MIN = '8'] = process.argv;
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
  await p.evaluate(() => { const g = window.__game; for (let t = 0; g.arriving() && t < 10; t += 0.25) g.advance(0.25); g.advance(2); });
  const [X, Y] = stand.split(',').map(Number);
  const r = await p.evaluate(async ([X, Y, SECS, JID, AI]) => { // eslint-disable-line prefer-const
    const g = window.__game, JN = g.junctions, P = g.player, C = g.cars;
    const j = JN.J.find(q => q.id === JID), A = j.arms[AI];
    // (stood on a footway out of every scramble's reach, as tools/junction_flow.js stands: at a scramble's kerb you press
    // for its walk, pilot.js, and its turns are cut short)
    { const FN = g.footNet, L = g.cars.netL, at = {}, far = JN.scrambles || [];
      const HALF = { motorway: 7, trunk: 6, primary: 6, secondary: 5, tertiary: 4.5, residential: 3.5, unclassified: 3 };
      const clear = (px, py) => { const q = g.roadNet.nearest(px, py, 14); return !q || q.d > (HALF[L[q.line].c] || 3.5) + 1.5; };
      let k0 = null, bd = 110;
      for (const i of new Set(FN.near(X, Y, 0, 110))) { const l = FN.L[i]; for (let s = 0; s <= l.len; s += 2) { FN.at(i, s, at); const d = Math.hypot(at.x - X, at.y - Y); if (d < bd && clear(at.x, at.y) && !far.some(q => Math.hypot(q.x - at.x, q.y - at.y) < (q.reach || 30) + 14)) { bd = d; k0 = { x: at.x, y: at.y, z: at.z }; } } }
      if (k0) { X = k0.x; Y = k0.y; }
      g.hopTo(X, Y, k0 ? k0.z : P.z, 'the kerb'); g.advance(30); }
    const DT = 1 / 15, greens = [], why = {};
    let cur = null, t = 0, wasG = false;
    const onArm = c => c.line === A.line && !c.mv && c.lineArm === A;
    const holder = c => {
      const w = c.why || '?', o = w === 'car' || w === 'held' ? c.front : w === 'room' ? c.roomBy : w === 'cross' || w === 'turn' || w === 'give' ? c.xBy : null;
      if (w === 'car' || w === 'held') return w + (o && o.v > 0.5 ? ' (moving)' : '');
      return w + (o && o.mv ? ` ${o.mv.a.i}>${o.mv.e.m.i}` : '') + (c.junction ? ` [${c.junction}]` : '');
    };
    for (let k = 0; k < SECS * 15; k++) {
      g.advance(DT); t += DT;
      const green = j.ph === A.phase && j.st === 'g';
      if (green && !wasG) {
        cur = { t0: t, cars: [] };
        const q = C.live.filter(onArm).sort((u, v) => u.toLine - v.toLine);
        for (const c of q) if (c.v < 0.5 && c.toLine < 80) cur.cars.push({ c, d: +c.toLine.toFixed(1), go: null, line: null, stood: {} });
        greens.push(cur);
      }
      if (!green && wasG && cur) { cur.len = t - cur.t0; cur = null; }
      wasG = green;
      if (cur && green) for (const e of cur.cars) {
        const c = e.c;
        if (e.go == null && c.v > 0.5) e.go = t - cur.t0;
        if (e.line == null && (c.mv || c.line !== A.line)) e.line = t - cur.t0;
        if (e.line == null && c.v < 0.3 && k % 3 === 0) { const h = holder(c); e.stood[h] = (e.stood[h] || 0) + 0.2; why[h] = (why[h] || 0) + 0.2; }
      }
      if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
    }
    return { greens: greens.map(G => ({ t0: +G.t0.toFixed(0), len: G.len ? +G.len.toFixed(1) : null, cars: G.cars.map(e => ({ d: e.d, go: e.go == null ? null : +e.go.toFixed(1), line: e.line == null ? null : +e.line.toFixed(1), stood: Object.fromEntries(Object.entries(e.stood).map(([k2, v]) => [k2, +v.toFixed(1)])), bus: e.c.half > 3.5 })) })), why, back: A.back };
  }, [X, Y, +MIN * 60, +JID, +ARM]);
  console.log(`junction ${JID} arm ${ARM}: stop line ${r.back.toFixed(1)} m from the middle`);
  const hw = [];
  for (const G of r.greens) {
    let prev = null;
    const row = G.cars.map(e => { const h = e.line != null && prev != null ? e.line - prev : null; if (e.line != null) { if (h != null) hw.push(h); prev = e.line; } return `${e.d}m${e.bus ? '(bus)' : ''}: go ${e.go ?? '-'} line ${e.line ?? '-'}${h != null ? ` (+${h.toFixed(1)})` : ''}${Object.keys(e.stood).length ? ' ' + JSON.stringify(e.stood) : ''}`; });
    console.log(`green at ${G.t0} s, ${G.len} s long, ${G.cars.length} queued:`);
    for (const x of row) console.log('   ' + x);
  }
  hw.sort((u, v) => u - v);
  console.log(`headways at the line: ${hw.map(h => h.toFixed(1)).join(' ')}; median ${hw.length ? hw[hw.length >> 1].toFixed(1) : '-'}`);
  console.log('stood in green, car-seconds: ' + Object.entries(r.why).sort((u, v) => v[1] - u[1]).map(([k2, v]) => `${k2} ${v.toFixed(0)}`).join('; '));
  await b.close();
})();
