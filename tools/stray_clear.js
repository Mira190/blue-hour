// One of the Scramble's walkers caught in its road as the cars' green begins clears it (a staged check, issue 224's
// follow-up): run by the roads check. Counted over minutes of play, a stray in the road came and went with where the
// walk's end happened to find someone (0 to 224 walker-seconds on the runners for one commit), so a limit on that count
// failed at random. Here the case is made each time the same way: as the cars' turn begins at the scramble, a walker of
// its crowd is set down in the lane just behind each stop line, off the crosswalk (where the runners found them, 332,-996
// by the western line, a car stood behind one 55 s), strolling to the kerb of that arm, and must be out of the carriageway
// (the crowd's own test, crowd.crossings.road) within CLEAR_S of the world's seconds. The actors.js rule it holds: off the
// walk, a walker out on the road is sent to the nearest pavement and goes through the press at a crosser's pace.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/stray_clear.js [junction=801]       (CLEAR_S=25)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, JID = '801'] = process.argv;
const CLEAR_S = +(process.env.CLEAR_S || 25);
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.crowd && window.__game.crowd.plazas', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  if (process.env.TRACE) await p.evaluate(() => { window.__strayTrace = 1; });
  if (process.env.ONLY) await p.evaluate(v => { window.__only = v; }, process.env.ONLY);
  const r = await p.evaluate(async ([JID, CLEAR]) => {
    const TRACE = !!window.__strayTrace, g = window.__game, JN = g.junctions, C = g.crowd, road = C.crossings.road, L = g.roadNet.L, q = {};
    const j = JN.J.find(x => x.id === JID), pz = C.plazas.find(z => z.j === j);
    if (!j || !pz) return { err: `no scramble ${JID} with a crowd` };
    // (you away from its kerbs, as junction_flow stands you: at a kerb you press for its walk)
    g.hopTo(j.x + 60, j.y - 60, g.player.z, 'the kerb'); g.advance(20);
    const out = [];
    // (each in-arm twice, the walker in the lane by the kerb and a lane further out: on a runner one 1.7 m out went for the
    // pavement across the lane behind it and stood by the cars going by 22 s)
    // (and a group, a leader with its mates, in the lane by the kerb; and one out in the box, 7 m from its middle toward
    // the arm: on a runner mates sent off stood 12 s in arm 4's lane, and walkers waiting at 375,-996 in the box held
    // arm 4's green 44 s)
    const CASES = [];
    for (const lat of [1.7, 3.4]) for (const a of j.arms.filter(x => x.in)) CASES.push({ a, lat, kind: 'one' });
    for (const a of j.arms.filter(x => x.in)) CASES.push({ a, lat: 1.7, kind: 'group' });
    for (const a of j.arms.filter(x => x.in)) CASES.push({ a, lat: 0, kind: 'box' });
    for (const { a, lat, kind } of CASES.filter(c => !window.__only || window.__only === `${c.a.i} ${c.kind}`)) {
      const label = kind === 'box' ? `${a.i} in the box` : kind === 'group' ? `${a.i} a group` : `${a.i} ${lat} m out`;
      // (the cars' turn of this arm about to begin: the world on until it is)
      for (let k = 0; k < 600 && !(j.ph === a.phase && j.st === 'g' && j.t < 1.5); k++) g.advance(0.25);
      // (the lane behind its stop line: 4 m back from it, in the lane nearest the arm's left as it comes in)
      const l = L[a.line], d = a.back + 4, s = a.end ? l.len - d : d;
      g.roadNet.at(a.line, Math.max(0, Math.min(l.len, s)), q);
      const sgn = a.end ? 1 : -1, off = lat * (g.keepSign || 1);
      let x = q.x - q.hy * sgn * off, y = q.y + q.hx * sgn * off;
      if (kind === 'box') { const e = Math.hypot(q.x - j.x, q.y - j.y) || 1; x = j.x + (q.x - j.x) / e * 7; y = j.y + (q.y - j.y) / e * 7; }
      if (!road(x, y)) { out.push({ arm: label, skip: 'the place is not road' }); continue; }
      // (a walker of the square's crowd: the one nearest the box, taken where it is and put there)
      let w = null, wd = Infinity;
      for (let i = 0; i < Math.min(C.active, C.P.length); i++) { const p = C.P[i]; if (p.pz !== pz || p.lead >= 0 || (kind === 'group') !== !!(p.mates && p.mates.length) || p.ph === 'cross' || (kind === 'group' && p.mates.some(m => C.P[m] && C.P[m].ph === 'cross'))) continue; const e = Math.hypot(p.x - j.x, p.y - j.y); if (e < wd) { wd = e; w = p; } }
      if (!w) { out.push({ arm: label, skip: 'nobody of its crowd' }); continue; }
      const group = [w].concat(kind === 'group' ? w.mates.map(m => C.P[m]).filter(Boolean) : []);
      group.forEach((m, k) => { const mx = x + (k % 2 ? 1 : -1) * 0.75 * Math.ceil(k / 2) * q.hy, my = y - (k % 2 ? 1 : -1) * 0.75 * Math.ceil(k / 2) * q.hx; Object.assign(m, { x: mx, y: my, vx: 0, vy: 0, v: 0, ph: m === w ? 'stroll' : m.ph === 'cross' ? 'stroll' : m.ph, roadT: 0, roadOut: false, sTries: 0, squeeze: 0, pause: 0 }); if (m.T) { m.T.x = mx; m.T.y = my; } });
      let t = 0, at = null, held = 0; const tr = [];
      for (; t < 40; t += 0.25) {
        g.advance(0.25);
        if (TRACE && t % 1 === 0) tr.push(`${t}s ${group.map(m => `${m.ph}${m.lead >= 0 ? '(mate)' : ''} ${m.x.toFixed(1)},${m.y.toFixed(1)} v${(m.v || 0).toFixed(2)}${m.roadOut ? ' out' : ''}${m !== w && m.T ? ` T${m.T.x.toFixed(1)},${m.T.y.toFixed(1)}${m.outBad ? ' bad' + m.outBad.length / 2 : ''} st${(m.outStill || 0).toFixed(1)} rT${(m.roadT || 0).toFixed(1)} ck${(m.roadCk || 0).toFixed(2)} lead${m.lead}` : ''}`).join(' | ')} :: ${(() => { let b = null, bd = 6; for (const c of g.cars.live) { const e = Math.hypot(c.x - w.x, c.y - w.y); if (e < bd) { bd = e; b = c; } } return b ? `car ${bd.toFixed(1)} m v${b.v.toFixed(1)} ${b.why || ''} h${b.h.toFixed(2)}` : 'no car'; })()} :: ${w.ph} ${w.x.toFixed(1)},${w.y.toFixed(1)} v${(w.v || 0).toFixed(2)} T${w.T ? w.T.x.toFixed(1) + ',' + w.T.y.toFixed(1) : '-'} rT${(w.roadT || 0).toFixed(1)}${w.roadOut ? ' out' : ''} sq${w.squeeze || 0}`);
        const inRoad = group.filter(m => road(m.x, m.y));
        if (!inRoad.length) { at = t; break; }
        for (const c of g.cars.live) if (c.why === 'person' && inRoad.some(m => Math.hypot(c.x - m.x, c.y - m.y) < 12) && c.v < 0.3) { held += 0.25; break; }
      }
      out.push({ arm: label, n: group.length, from: [+x.toFixed(1), +y.toFixed(1)], clear: at, end: [+w.x.toFixed(1), +w.y.toFixed(1)], ph: w.ph, held: +held.toFixed(2), tr });
    }
    return { out };
  }, [+JID, CLEAR_S]);
  if (r.err) { console.log('FAIL ' + r.err); process.exit(1); }
  for (const o of r.out) {
    if (o.skip) { console.log(`  arm ${o.arm}: ${o.skip}`); continue; }
    const ok = o.clear != null && o.clear <= CLEAR_S;
    if (!ok) bad++;
    if (!ok || process.env.TRACE) for (const l of o.tr || []) console.log('       ' + l);
    console.log(`${ok ? 'ok  ' : 'FAIL'} arm ${o.arm}: ${o.n > 1 ? `${o.n} set down` : 'set down'} at ${o.from.join(',')} as the cars' green began, ${o.clear != null ? `off the road in ${o.clear} s` : `still on it after 40 s (at ${o.end.join(',')}, ${o.ph})`}; a car stood for it ${o.held} s`);
  }
  console.log(bad ? 'FAIL' : `ok   every stray of the Scramble's crowd off its road within ${CLEAR_S} s of the cars' green`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
