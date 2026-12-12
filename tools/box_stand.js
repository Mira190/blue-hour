// Cars stood in a junction's box (issue 224's ring, a probe): a junction lets a car into its box only where its way out
// holds it, and a car that stands in a box behind another, or for room beyond, holds the box's other ways; round the
// block south of the Scramble such boxes each waiting on the next stood 10 to 14 cars for 150 s. With you stood as
// tools/junction_flow.js stands you, every car of the traffic within R m is looked at each second: one holding a
// junction's movement, its middle inside that junction's box (on a piece the junction has for its own, or nearer the
// junction than an arm's stop line), stood (under 0.3 m/s) behind a car or for room, is counted against that junction.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/box_stand.js [minutes=8] [stand x,y=372,-1010] [R=300]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, MIN = '8', stand = '372,-1010', RR = '300'] = process.argv;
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
  const [X0, Y0] = stand.split(',').map(Number);
  const r = await p.evaluate(async ([X, Y, SECS, R]) => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, P = g.player;
    { const FN = g.footNet, LL = g.cars.netL, at = {}, far = JN.scrambles || [];
      const HALF = { motorway: 7, trunk: 6, primary: 6, secondary: 5, tertiary: 4.5, residential: 3.5, unclassified: 3 };
      const clear = (px, py) => { const q = g.roadNet.nearest(px, py, 14); return !q || q.d > (HALF[LL[q.line].c] || 3.5) + 1.5; };
      let k0 = null, bd = 110;
      for (const i of new Set(FN.near(X, Y, 0, 110))) { const l = FN.L[i]; for (let s = 0; s <= l.len; s += 2) { FN.at(i, s, at); const d = Math.hypot(at.x - X, at.y - Y); if (d < bd && clear(at.x, at.y) && !far.some(q => Math.hypot(q.x - at.x, q.y - at.y) < (q.reach || 30) + 14)) { bd = d; k0 = { x: at.x, y: at.y, z: at.z }; } } }
      g.hopTo(k0 ? k0.x : X, k0 ? k0.y : Y, k0 ? k0.z : P.z, 'the kerb'); g.advance(30); }
    const inBox = c => {
      const mv = c.mv; if (!mv) return false;
      if (JN.inner && JN.inner(c.line) && mv.j.inner && mv.j.inner.has && mv.j.inner.has(c.line)) return true;
      for (const q of [mv.a, mv.e && mv.e.m]) if (q && q.line === c.line) { const d = q.end ? L[c.line].len - c.s : c.s; if (d < (q.back || 0) - 0.5) return true; }
      return false;
    };
    const by = {}, why = {}, det = {}, held = {};
    let carS = 0;
    for (let t = 0; t < SECS; t++) {
      g.advance(1);
      for (const c of g.cars.live) {
        if (c.line < 0 || (c.v || 0) >= 0.3 || Math.hypot(c.x - X, c.y - Y) > R) continue;
        carS++;
        if (!inBox(c) || !/^(car|held|room)$/.test(c.why || '')) continue;
        const k = `j${c.mv.j.id}${c.mv.j.sig ? (c.mv.j.scramble ? ' scramble' : ' signals') : ''} ${c.mv.a.i}>${c.mv.e.m.i}`;
        by[k] = (by[k] || 0) + 1; why[c.why] = (why[c.why] || 0) + 1;
        if (c.why === 'held') { const j = c.mv.j, h = c.front, A = j.active.find(o => o.c === c), B = h && j.active.find(o => o.c === h);
          const hk = !h ? 'held by nothing' : !B ? (h.mv ? `holder let into j${h.mv.j.id}` : 'holder not let into any box') + (h.line === c.line ? ' (same piece)' : '') : `holder in the box ${B.k}>${B.m & 15}, ${JN.conflict(j, A ? A.k : c.mv.a.i, A ? A.m : 0, B.k, B.m) ? 'a conflict let in together' : 'no conflict by the ways'}`;
          const H = held[k] || (held[k] = {}); H[hk] = (H[hk] || 0) + 1; }
        { const f = c.front, fk = f ? `${f.why || '-'}${inBox(f) ? ' in a box' : ''}${f.mv && f.mv.j !== c.mv.j ? ` j${f.mv.j.id}` : ''}${f.line === c.mv.e.m.line ? ' on the exit' : ''}${f.bus ? ' bus' : ''}` : (c.roomBy ? 'room by one' : 'none');
          const D = det[k] || (det[k] = { reach: +(JN.reach(c.mv.e) || 0).toFixed(1), half: +c.half.toFixed(1), ahead: {} }); D.ahead[fk] = (D.ahead[fk] || 0) + 1; if (!D.eg && c.line === c.mv.e.m.line) { const q = c.mv.e.m, d = q.end ? L[c.line].len - c.s : c.s; D.eg = `on the exit ${d.toFixed(1)} m from its end (back ${(q.back || 0).toFixed(1)}), half ${c.half.toFixed(1)}${f ? `, the car ahead ${(q.end ? L[c.line].len - f.s : f.s).toFixed(1)} m${f.line !== c.line ? ' (another piece)' : ''} why ${f.why} v ${(f.v || 0).toFixed(1)}` : ''}`; } }
      }
      if (t % 30 === 0) await new Promise(rr => setTimeout(rr, 0));
    }
    return { by, why, carS, det, held };
  }, [X0, Y0, +MIN * 60, +RR]);
  const tot = Object.values(r.by).reduce((u, v) => u + v, 0);
  for (const [k, v] of Object.entries(r.by).sort((u, w) => w[1] - u[1]).slice(0, 20)) { const D = r.det[k]; console.log(`${String(v).padStart(5)} car-s  ${k}  (its exit's reach ${D.reach} m; ahead: ${Object.entries(D.ahead).sort((u, w) => w[1] - u[1]).map(([a, n]) => `${a} ${n}`).join('; ')})${D.eg ? '\n           e.g. ' + D.eg : ''}${r.held[k] ? '\n           held: ' + Object.entries(r.held[k]).sort((u, w) => w[1] - u[1]).map(([a, n]) => `${a} ${n}`).join('; ') : ''}`); }
  console.log(`${tot} car-seconds stood inside a junction's box behind a car or for room (${JSON.stringify(r.why)}), of ${r.carS} car-seconds stood within ${RR} m`);
  await b.close();
})();
