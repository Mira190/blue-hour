// What feeds a junction's arm (issue 224, a probe): with the player stood as tools/junction_flow.js stands it, each car
// that goes into junction J's box from arm A is counted with the time since the one before it, whether the arm's light
// was green, and what it stood for in the 40 s before (its reason, c.why, with the junction and arm it stood at:
// c.lineArm), so that a queue let away slowly is traced to the place up the road that holds it.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/arm_feed.js [junction=801] [arm=3] [stand x,y=372,-1010] [minutes=8]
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
  const [X0, Y0] = stand.split(',').map(Number);
  const r = await p.evaluate(async ([X, Y, SECS, JID, AI]) => {
    const g = window.__game, JN = g.junctions, P = g.player, C = g.cars;
    const j = JN.J.find(q => q.id === JID), A = j.arms[AI];
    // (stood on a footway out of every scramble's reach, as tools/junction_flow.js stands: at a scramble's kerb you press
    // for its walk, pilot.js, and its turns are cut short)
    { const FN = g.footNet, L = g.cars.netL, at = {}, far = JN.scrambles || [];
      const HALF = { motorway: 7, trunk: 6, primary: 6, secondary: 5, tertiary: 4.5, residential: 3.5, unclassified: 3 };
      const clear = (px, py) => { const q = g.roadNet.nearest(px, py, 14); return !q || q.d > (HALF[L[q.line].c] || 3.5) + 1.5; };
      let k0 = null, bd = 110;
      for (const i of new Set(FN.near(X, Y, 0, 110))) { const l = FN.L[i]; for (let s = 0; s <= l.len; s += 2) { FN.at(i, s, at); const d = Math.hypot(at.x - X, at.y - Y); if (d < bd && clear(at.x, at.y) && !far.some(q => Math.hypot(q.x - at.x, q.y - at.y) < (q.reach || 30) + 14)) { bd = d; k0 = { x: at.x, y: at.y, z: at.z }; } } }
      g.hopTo(k0 ? k0.x : X, k0 ? k0.y : Y, k0 ? k0.z : P.z, 'the kerb'); g.advance(30); }
    const DT = 1 / 15, hist = new Map(), seen = new Set(), rows = [], sum = {};
    let t = 0, last = null;
    for (let k = 0; k < SECS * 15; k++) {
      g.advance(DT); t += DT;
      if (k % 3 === 0) for (const c of C.live) {
        if (c.v >= 0.3 || c.line < 0) continue;
        const a = c.lineArm, w = (c.why || '?') + (a ? ` @j${a.j.id}:${a.i}${a.j.sig ? '' : '*'}` : '');
        let h = hist.get(c); if (!h) hist.set(c, h = []);
        h.push([t, w]); while (h.length && h[0][0] < t - 40) h.shift();
      }
      for (const o of j.active) {
        if (o.k !== AI || seen.has(o.c)) continue;
        seen.add(o.c);
        const c = o.c, h = hist.get(c) || [], st = {};
        for (const [, w] of h) { st[w] = (st[w] || 0) + 0.2; sum[w] = (sum[w] || 0) + 0.2; }
        rows.push({ t: +t.toFixed(1), dt: last == null ? null : +(t - last).toFixed(1), lt: JN.light(A), bus: c.half > 3.5, st: Object.fromEntries(Object.entries(st).map(([a2, v]) => [a2, +v.toFixed(1)])) });
        last = t;
      }
      for (const c of seen) if (!j.active.some(o => o.c === c)) seen.delete(c);
      if (k % 300 === 0) await new Promise(rr => setTimeout(rr, 0));
    }
    return { rows, sum };
  }, [X0, Y0, +MIN * 60, +JID, +ARM]);
  for (const w of r.rows) console.log(`${String(w.t).padStart(6)} s  +${w.dt ?? '-'}  ${w.lt}${w.bus ? ' bus' : ''}  ${JSON.stringify(w.st)}`);
  // (the arm's discharge: the time between two cars in one green, the first of each green left out)
  const hw = []; for (let i = 1; i < r.rows.length; i++) if (r.rows[i].lt === 'g' && r.rows[i].dt != null && r.rows[i].dt < 15) hw.push(r.rows[i].dt);
  hw.sort((u, v) => u - v);
  if (hw.length) console.log(`between cars in a green: ${hw.length}, a median ${hw[hw.length >> 1]} s, mean ${(hw.reduce((u, v) => u + v, 0) / hw.length).toFixed(2)} s`);
  console.log(`${r.rows.length} into the box from arm ${ARM}; stood in the 40 s before, car-seconds: ` + Object.entries(r.sum).sort((u, v) => v[1] - u[1]).slice(0, 16).map(([k, v]) => `${k} ${v.toFixed(0)}`).join('; '));
  await b.close();
})();
