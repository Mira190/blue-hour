// One of the Scramble's walkers caught in its road as the cars' green begins clears it (a staged check, issue 224's
// follow-up): run by the roads check. Counted over minutes of play, a stray in the road came and went with where the
// walk's end happened to find someone (0 to 224 walker-seconds on the runners for one commit), so a limit on that count
// failed at random. Here the case is made each time the same way: as the cars' turn begins at the scramble, a walker of
// its crowd is set down in the lane just behind each stop line, off the crosswalk (where the runners found them, 332,-996
// by the western line, a car stood behind one 55 s), strolling to the kerb of that arm, and must be out of the carriageway
// (the crowd's own test, crowd.crossings.road) within CLEAR_S of the world's seconds. The actors.js rule it holds: off the
// walk, a walker out on the road is sent to the nearest pavement and goes through the press at a crosser's pace.
// And one set down round the first car standing at each in-arm's line, at each eighth of a turn, the arm held red and the
// walk kept off: off in time, and never on a way off through a standing car's box (on the runners one sent through the car
// it stood behind walked on the spot against it, the car standing for it; docs/ROADS.md). And one between the two cars
// first at a two-lane arm's line, the kerb's rail beside them (train-4's runner: 40 s in arm 4's lane).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/stray_clear.js [junction=801]       (CLEAR_S=25; ONLY='4 car' one arm's kind; RING=0,4 bearings; REPEAT=n each case n times; SEED=n the draws, random the world's own; LIMIT=n seconds for the cases)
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
  // (the page's draws seeded, and seeded again at each case from the case and SEED: the traffic round a stray the same at each
  // play, a failure replayed as it failed; SEED=random plays the world's own draws, for the tail's rate, the nightly's)
  if (process.env.SEED !== 'random') await p.addInitScript(() => { let x = 1; Math.random = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); window.__reseed = n => { x = (n >>> 0) || 1; if (window.OEActors && window.OEActors.reseed) window.OEActors.reseed(n * 7 + 3); }; });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.crowd && window.__game.crowd.plazas', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  // (and the page's own frames stopped: the world moves only as the cases step it, whatever the machine's pace)
  if (process.env.SEED !== 'random') await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  if (process.env.TRACE) await p.evaluate(() => { window.__strayTrace = 1; });
  if (process.env.ONLY) await p.evaluate(v => { window.__only = v; }, process.env.ONLY);
  if (process.env.RING) await p.evaluate(v => { window.__ring = v; }, process.env.RING);
  if (process.env.AT) await p.evaluate(v => { window.__at = v; }, process.env.AT);
  if (process.env.REPEAT) await p.evaluate(v => { window.__rep = v; }, process.env.REPEAT);
  await p.evaluate(v => { window.__seed0 = v; }, +(process.env.SEED || 1) || 1);
  // (each case told as it ends: the nightly's plays were told together at the end, and a night cut off at its 50 minutes told none
  // of them and read as a failure, 25 December 2026)
  let told = 0;
  await p.exposeFunction('__told', o => {
    told++;
    if (o.skip) { console.log(`  arm ${o.arm}: ${o.skip}`); return; }
    const ok = o.clear != null && o.clear <= CLEAR_S && !o.through && !(o.kind === 'held' && o.banKept);
    if (!ok) bad++;
    if (!ok || process.env.TRACE) for (const l of o.tr || []) console.log('       ' + l);
    console.log(`${ok ? 'ok  ' : 'FAIL'} arm ${o.arm}: ${o.n > 1 ? `${o.n} set down` : 'set down'} at ${o.from.join(',')} ${/by its first car|between/.test(o.arm) ? 'with the cars held at their red' : 'as the cars\' green began'}, ${o.clear != null ? `off the road in ${o.clear} s` : `still on it after 40 s (at ${o.end.join(',')}, ${o.ph})`}; a car stood for it ${o.held} s${o.clear == null && o.why ? `; no way given: ${o.why}` : ''}${o.through ? `; its way off given through a standing car ${o.through} time(s) (first ${o.thru})` : ''}${o.kind === 'held' && o.banKept ? `; its way off given with ${o.banKept} way(s) held on 8 m back still refused` : ''}`);
  });
  const LIMIT = +(process.env.LIMIT || 0); // (seconds of the wall for the cases: none begun after it)
  const r = await p.evaluate(async ([JID, CLEAR, LIMIT]) => {
    const TRACE = !!window.__strayTrace, g = window.__game, JN = g.junctions, C = g.crowd, road = C.crossings.road, L = g.roadNet.L, q = {};
    const j = JN.J.find(x => x.id === JID), pz = C.plazas.find(z => z.j === j);
    if (!j || !pz) return { err: `no scramble ${JID} with a crowd` };
    // (each arm's cars stop with their noses short of its crosswalk's paint, as far before it as its stop line is painted, half
    // a metre given: stopped on the band, the northern arm's first cars closed the way to the kerb from the lane behind them,
    // and a stray there took 34 s, a car standing for it, train-5's runner. junctions.js a.back, road_ground xw and xb)
    const stops = [];
    for (const a of j.arms.filter(x => x.in)) {
      const l = L[a.line]; g.roadNet.at(a.line, Math.max(0, Math.min(l.len, a.end ? l.len - a.back : a.back)), q);
      for (const w of j.walks) {
        if (!w.w) continue;
        const ex = w[2] - w[0], ey = w[3] - w[1], fl = Math.hypot(ex, ey), u = ((q.x - w[0]) * ex + (q.y - w[1]) * ey) / (fl * fl);
        if (u < 0 || u > 1) continue;
        const off = Math.abs((q.x - w[0]) * ey - (q.y - w[1]) * ex) / fl - w.w / 2;
        if (off < 1.5) stops.push(`arm ${a.i}'s cars stop ${off.toFixed(1)} m from its crosswalk's paint (${w.w} m wide), its stop line painted 2 m before it`);
      }
    }
    if (stops.length) return { err: stops.join('; ') };
    // (you away from its kerbs, as junction_flow stands you: at a kerb you press for its walk)
    g.hopTo(j.x + 60, j.y - 60, g.player.z, 'the kerb'); g.advance(20);
    const out = { push: o => window.__told(o) }, noCar = new Set(), t0 = performance.now();
    // (each in-arm twice, the walker in the lane by the kerb and a lane further out: on a runner one 1.7 m out went for the
    // pavement across the lane behind it and stood by the cars going by 22 s)
    // (and a group, a leader with its mates, in the lane by the kerb; and one out in the box, 7 m from its middle toward
    // the arm: on a runner mates sent off stood 12 s in arm 4's lane, and walkers waiting at 375,-996 in the box held
    // arm 4's green 44 s)
    const CASES = [];
    for (const lat of [1.7, 3.4]) for (const a of j.arms.filter(x => x.in)) CASES.push({ a, lat, kind: 'one' });
    for (const a of j.arms.filter(x => x.in)) CASES.push({ a, lat: 1.7, kind: 'group' });
    for (const a of j.arms.filter(x => x.in)) CASES.push({ a, lat: 0, kind: 'box' });
    // (and one 1.7 m out as held once on its way to the kerb, 8 m further out: a way held on is held from where it was held, and
    // from here the kerb's way is open. Kept for good, the way to the kerb held on once in the box shut every way near it, and one
    // took steps round left and right of it for 7 s, 16 s in all where 7 is usual, train-5's roads on a runner. 8 m, as the walker
    // is on its way before its first look, two metres and more: at 4 m one on arm 4 was within 3 m of the place by then)
    for (const a of j.arms.filter(x => x.in)) CASES.push({ a, lat: 1.7, kind: 'held' });
    // (and one set down round the car that stands first at the arm's line, at each eighth of a turn, 0.6 m off its box: on the
    // runners one 1.7 m out with a car 1.6 m off was sent on a way past the car, pressed against its corner, sent again
    // through it, and the two held each other, the car standing for it and it waiting on the car; left to where the queue
    // happened to stand, three plays in five)
    for (const a of j.arms.filter(x => x.in)) for (const b of (window.__ring || '0,1,2,3,4,5,6,7').split(',').map(Number)) CASES.push({ a, lat: b, kind: 'car' });
    // (and on an arm of two lanes, one set down between the two cars standing first at its line, one in each lane, the kerb's
    // rail beside: on train-4's runner one stood there 40 s, every way off refused, past the first car or the second)
    for (const a of j.arms.filter(x => x.in && JN.lanesOf(L[x.line]) > 1)) CASES.push({ a, lat: 0, kind: 'pair' });
    // (and between a bus and a car there, the bus in the lane by the kerb: the gap is 0.76 m, found by the room the step
    // keeps and walked with the wider one, and the walker stood at it 40 s, issue 336. Staged only: a bus is laid)
    if (window.__reseed) for (const a of j.arms.filter(x => x.in && JN.lanesOf(L[x.line]) > 1)) CASES.push({ a, lat: 0, kind: 'bus' });
    // (REPEAT=n: each case n times, at the arm's next greens: the cars come differently each time)
    // (the world's own draws: every case once and then again, so that a play stopped at LIMIT has played them all alike)
    const N = Math.max(1, +window.__rep || 1), C0 = CASES.filter(c => !window.__only || window.__only === `${c.a.i} ${c.kind}`);
    const PLAYS = window.__reseed ? C0.flatMap(c => [...Array(N).keys()].map(rep => ({ ...c, rep }))) : [...Array(N).keys()].flatMap(rep => C0.map(c => ({ ...c, rep })));
    let left = PLAYS.length;
    for (const { a, lat, kind, rep } of PLAYS) {
      if (LIMIT && performance.now() - t0 > LIMIT * 1000) break;
      left--;
      { const key = `${a.i} ${kind} ${lat}`; if (window.__reseed) { let h = (+window.__seed0 || 1) >>> 0; for (const ch of `${key} ${rep}`) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; window.__reseed(h); } }
      const label = kind === 'bus' ? `${a.i} between a bus and a car first at its line` : kind === 'pair' ? `${a.i} between the two cars first at its line` : kind === 'car' ? `${a.i} by its first car, ${lat * 45} degrees round from its nose` : kind === 'box' ? `${a.i} in the box` : kind === 'held' ? `${a.i} ${lat} m out, held 8 m further out` : kind === 'group' ? `${a.i} a group` : `${a.i} ${lat} m out`;
      // (the cars' turn of this arm about to begin: the world on until it is)
      // (or, by a car, the scramble's walk kept off for the case and the arm's light held red: the walker is on its own to get
      // off, and the car stands for its own reason, as it stood for a crossing and for room on the runner)
      const W0 = pz.walk, L0 = JN.light;
      if (kind === 'car' || kind === 'pair' || kind === 'bus') { pz.walk = () => false; JN.light = (arm, ex) => arm === a ? 'r' : L0(arm, ex); }
      // (staged, unless SEED=random: every arm held red and the junction's cars put far off, then the arm's own laid as the case
      // asks, the first at its line in the lane the case's number picks (both lanes for the pair) and one behind each: the
      // same cars round the stray at every play, wherever the world stood when the case began; a failure replays from SEED)
      if ((kind === 'car' || kind === 'pair' || kind === 'bus') && window.__reseed) {
        JN.light = () => 'r';
        const near = g.cars.live.filter(c => c.line >= 0 && Math.hypot(c.x - j.x, c.y - j.y) < 90);
        const farL = L.findIndex(l => l.len > 120 && !l.ow && Math.hypot(l.pts[0] / 1 - j.x, l.pts[1] / 1 - j.y) > 500);
        near.forEach((c, k) => g.cars.putOn(c, farL, 5 + (k % 20) * 5.5, k % 2 ? 1 : -1, 0, 0));
        const lanes = JN.lanesOf(L[a.line]), dir = a.end ? 1 : -1, sLine = a.end ? L[a.line].len - a.back : a.back;
        const want = kind === 'pair' || kind === 'bus' ? [...Array(lanes).keys()].slice(0, 2) : [(lat + rep) % lanes];
        const cars0 = near.filter(c => !c.bus), spare = cars0.length >= 4 ? cars0.slice() : cars0.concat(g.cars.live.filter(c => c.line >= 0 && !near.includes(c) && !c.bus).sort((u, v) => Math.hypot(u.x - j.x, u.y - j.y) - Math.hypot(v.x - j.x, v.y - j.y)).slice(0, 4 - cars0.length)); // (cars, not buses: four at least, a lane's two, both lanes')
        // (the bus first, in the lane by the kerb, a car behind it as behind any)
        if (kind === 'bus') { const B = near.find(c => c.bus) || g.cars.live.find(c => c.line >= 0 && c.bus); if (B) { g.cars.putOn(B, a.line, sLine - dir * (B.half + 0.6), dir, 0, 0); want.shift(); } }
        for (const ln of want) for (let n = 0; n < 2 && spare.length; n++) { const c = spare.shift(); g.cars.putOn(c, a.line, sLine - dir * (c.half + 0.6 + n * (2 * c.half + 2.5)), dir, ln, 0); }
        for (let k = 0; k < 8; k++) g.advance(0.25); // (settled at the red)
      }
      else for (let k = 0; k < 600 && !(j.ph === a.phase && j.st === 'g' && j.t < 1.5); k++) g.advance(0.25);
      // (the lane behind its stop line: 4 m back from it, in the lane nearest the arm's left as it comes in)
      const l = L[a.line], d = a.back + 4, s = a.end ? l.len - d : d;
      g.roadNet.at(a.line, Math.max(0, Math.min(l.len, s)), q);
      const sgn = a.end ? 1 : -1, off = lat * (g.keepSign || 1);
      let x = q.x - q.hy * sgn * off, y = q.y + q.hx * sgn * off;
      if (kind === 'car') {
        // (the car nearest the line coming in on the arm's piece, standing; none there yet, the red held until one comes)
        let c0 = null;
        for (let k = 0; k < (noCar.has(a) ? 0 : 480) && !c0; k++) {
          let cd = Infinity;
          for (const c of g.cars.live) { if (c.line !== a.line || Math.sign(c.dir) !== (a.end ? 1 : -1) || (c.v || 0) > 0.5) continue; const left = a.end ? l.len - c.s : c.s; if (left < cd && left < a.back + 12) { cd = left; c0 = c; } }
          if (!c0) g.advance(0.25);
        }
        if (!c0) { pz.walk = W0; JN.light = L0; noCar.add(a); out.push({ arm: label, skip: 'no car came to stand at its line in two minutes of red' }); continue; }
        const fx = Math.sin(c0.h), fy = Math.cos(c0.h), nx = fy, ny = -fx, ca = Math.cos(lat * Math.PI / 4), sa = Math.sin(lat * Math.PI / 4);
        const k0 = 1 / Math.max(Math.abs(ca) / (c0.half + 0.6), Math.abs(sa) / ((c0.hw || 0.9) + 0.6));
        x = c0.x + (fx * ca + nx * sa) * k0; y = c0.y + (fy * ca + ny * sa) * k0;
      }
      if (kind === 'pair' || kind === 'bus') {
        // (the first standing car of each lane, the red held until both have come, up to four minutes)
        let two = null;
        for (let k = 0; k < 960 && !two; k++) {
          const by = new Map();
          for (const c of g.cars.live) { if (c.line !== a.line || Math.sign(c.dir) !== (a.end ? 1 : -1) || (c.v || 0) > 0.5) continue; const left = a.end ? l.len - c.s : c.s, ln = c.ln || 0; if (left < a.back + 12 && (!by.has(ln) || left < by.get(ln)[0])) by.set(ln, [left, c]); }
          if (by.size >= 2) two = [...by.values()].map(v => v[1]); else g.advance(0.25);
        }
        if (!two) { pz.walk = W0; JN.light = L0; out.push({ arm: label, skip: 'no two cars came to stand side by side at its line in four minutes of red' }); continue; }
        const [c1, c2] = two, gap = Math.hypot(c1.x - c2.x, c1.y - c2.y) - (c1.hw || 0.9) - (c2.hw || 0.9);
        if (gap < 0.6) { pz.walk = W0; JN.light = L0; out.push({ arm: label, skip: `no room between them (${gap.toFixed(2)} m)` }); continue; }
        x = (c1.x + c2.x) / 2; y = (c1.y + c2.y) / 2;
        // (a bus and a car stand with their middles metres apart along the road: the middle of the gap, beside the car)
        if (kind === 'bus') {
          const B = c1.bus ? c1 : c2, o = B === c1 ? c2 : c1, nx = -Math.cos(o.h), ny = Math.sin(o.h), w = (B.x - o.x) * nx + (B.y - o.y) * ny, room = Math.abs(w) - o.hw - B.hw;
          if (!B.bus || room < 0.62) { pz.walk = W0; JN.light = L0; out.push({ arm: label, skip: B.bus ? `no room between them for a walker's step (${room.toFixed(2)} m)` : 'no bus on the roads to lay there' }); continue; }
          x = o.x + nx * Math.sign(w) * (o.hw + room / 2); y = o.y + ny * Math.sign(w) * (o.hw + room / 2);
        }
      }
      // (AT=x,y: set down there instead, a runner's place to be played again)
      if (window.__at && (kind === 'car' || kind === 'pair' || kind === 'bus')) { const [ax, ay] = window.__at.split(',').map(Number); x = ax; y = ay; }
      if (kind === 'box') { const e = Math.hypot(q.x - j.x, q.y - j.y) || 1; x = j.x + (q.x - j.x) / e * 7; y = j.y + (q.y - j.y) / e * 7; }
      if (!road(x, y)) { pz.walk = W0; JN.light = L0; out.push({ arm: label, skip: 'the place is not road' }); continue; }
      // (a walker of the square's crowd: the one nearest the box, taken where it is and put there; of those the crowd keeps, not
      // one past its share, which is taken off the street when out of sight, and was in a case by a car, the case left unjudged)
      let w = null, wd = Infinity;
      for (let i = 0; i < Math.min(C.active, C.want || C.active, C.P.length); i++) { const p = C.P[i]; if (p.pz !== pz || p.lead >= 0 || (kind === 'group') !== !!(p.mates && p.mates.length) || p.ph === 'cross' || (kind === 'group' && p.mates.some(m => C.P[m] && C.P[m].ph === 'cross'))) continue; const e = Math.hypot(p.x - j.x, p.y - j.y); if (e < wd) { wd = e; w = p; } }
      if (!w) { pz.walk = W0; JN.light = L0; out.push({ arm: label, skip: 'nobody of its crowd' }); continue; }
      const group = [w].concat(kind === 'group' ? w.mates.map(m => C.P[m]).filter(Boolean) : []);
      // (staged: the walker's own make as every play has it, whichever of the crowd it is: its pace, its room, its keenness)
      if (window.__reseed && (kind === 'car' || kind === 'pair' || kind === 'bus')) for (const m of group) Object.assign(m, { speed: 1.4, room: 0.85, keen: 0.7, wf: 0, side: 1.2, spread: 0, beat: 1, scale: 1 });
      group.forEach((m, k) => { const mx = x + (k % 2 ? 1 : -1) * 0.75 * Math.ceil(k / 2) * q.hy, my = y - (k % 2 ? 1 : -1) * 0.75 * Math.ceil(k / 2) * q.hx; Object.assign(m, { x: mx, y: my, vx: 0, vy: 0, v: 0, ph: m === w ? 'stroll' : m.ph === 'cross' ? 'stroll' : m.ph, roadT: 0, roadOut: false, sTries: 0, squeeze: 0, pause: 0 }); if (m.T) { m.T.x = mx; m.T.y = my; } });
      // (held: its way to the kerb, straight back across the lane, held on 8 m further out)
      if (kind === 'held') { const e = Math.hypot(q.hy, q.hx) || 1, kx = q.hy * sgn * (g.keepSign || 1) / e, ky = -q.hx * sgn * (g.keepSign || 1) / e; w.outBad = [kx, ky]; w.outBadAt = [x - kx * 8, y - ky * 8]; }
      let t = 0, at = null, held = 0, through = 0, thru = '', lastT = '', banKept = null; const tr = [];
      // (its way off, the straight line to where it is sent, never through a standing car's box grown by the room the step
      // keeps from it, 0.3 m: that way it can only walk on the spot against the car. Less a millimetre and a half: the rule calls
      // a way clear to 1 mm, rightofway.js wayClear, and one along a bus's side was a quarter of a millimetre into its room)
      const inCar = (px, py) => gc.find(c => (c.v || 0) < 0.3 && Math.hypot(c.x - px, c.y - py) < 8 && Math.abs((px - c.x) * Math.sin(c.h) + (py - c.y) * Math.cos(c.h)) < c.half + 0.3 - 1.5e-3 && Math.abs(-(px - c.x) * Math.cos(c.h) + (py - c.y) * Math.sin(c.h)) < (c.hw || 0.9) + 0.3 - 1.5e-3);
      // (where it stood as each place was given, and where the cars did, kept as it is written: read at the step's end, or its start, it was up to 0.3 m
      // off, the whole of the room kept from a car, and a way past a car's corner was one through it: a runner, 22 December 2026)
      const stood = () => g.cars.live.filter(c => Math.hypot(c.x - w.x, c.y - w.y) < 20).map(c => ({ x: c.x, y: c.y, h: c.h, half: c.half, hw: c.hw, v: c.v, why: c.why }));
      let gx = w.x, gy = w.y, gc = stood();
      if (w.T) for (const k of ['x', 'y']) { let v = w.T[k]; Object.defineProperty(w.T, k, { get: () => v, set: n => { if (n !== v) { gx = w.x; gy = w.y; gc = stood(); } v = n; }, configurable: true, enumerable: true }); }
      for (; t < 40; t += 0.25) {
        g.advance(0.25);
        // (judged as it is given, once a way: a car moving when the way was given, that then stood for the walker in it, is the
        // walker's to wait on, not a way given through a standing car; judged every step, train-4's arm 3 at 90 and 180 degrees
        // failed so on a runner)
        const Tk = w.T ? `${w.T.x.toFixed(2)},${w.T.y.toFixed(2)}` : '', fresh = Tk !== lastT; lastT = Tk;
        if (banKept == null && w.roadOut) banKept = w.outBad ? w.outBad.length / 2 : 0; // (the ways still refused as its first way off is given)
        const fx0 = gx, fy0 = gy;
        if (fresh && w.roadOut && road(w.x, w.y) && w.T && Math.hypot(w.T.x - w.x, w.T.y - w.y) > 0.3 && !inCar(fx0, fy0)) { // (a place set where it stands already is no way given: it has got there; nor is one given as it is off the road, its place to wait next: actors.js takes roadOut away at its next look, half a second on, and one 15 m across the box was judged a way off through a car, run 52114073386)
          const e = Math.hypot(w.T.x - fx0, w.T.y - fy0), n = Math.ceil(e / 0.2); for (let k = 1; k <= n; k++) { const c = inCar(fx0 + (w.T.x - fx0) * k / n, fy0 + (w.T.y - fy0) * k / n); if (c) { through++; if (!thru) thru = `at ${t}s from ${w.x.toFixed(1)},${w.y.toFixed(1)} to ${w.T.x.toFixed(1)},${w.T.y.toFixed(1)} through a car at ${c.x.toFixed(1)},${c.y.toFixed(1)} (${c.why})`; break; } } }
        if (TRACE && t % 1 === 0) tr.push(`${t}s ${group.map(m => `${m.ph}${m.lead >= 0 ? '(mate)' : ''} ${m.x.toFixed(1)},${m.y.toFixed(1)} v${(m.v || 0).toFixed(2)}${m.roadOut ? ' out' : ''}${m !== w && m.T ? ` T${m.T.x.toFixed(1)},${m.T.y.toFixed(1)}${m.outBad ? ' bad' + m.outBad.length / 2 : ''} st${(m.outStill || 0).toFixed(1)} rT${(m.roadT || 0).toFixed(1)} ck${(m.roadCk || 0).toFixed(2)} lead${m.lead}` : ''}`).join(' | ')} :: ${(() => { let b = null, bd = 6; for (const c of g.cars.live) { const e = Math.hypot(c.x - w.x, c.y - w.y); if (e < bd) { bd = e; b = c; } } return b ? `car ${bd.toFixed(1)} m v${b.v.toFixed(1)} ${b.why || ''} h${b.h.toFixed(2)}` : 'no car'; })()} :: ${w.ph} ${w.x.toFixed(1)},${w.y.toFixed(1)} v${(w.v || 0).toFixed(2)} T${w.T ? w.T.x.toFixed(1) + ',' + w.T.y.toFixed(1) : '-'} rT${(w.roadT || 0).toFixed(1)}${w.roadOut ? ` out(${w.outHow})` : ''} sq${w.squeeze || 0} ck${(w.roadCk || 0).toFixed(2)} pz${w.pz === pz ? 1 : 0} st${w.state} ln${w.line} reg${w.reg ? 1 : 0} pause${(w.pause || 0).toFixed(1)} jam${(w.jam || 0).toFixed(1)} road${road(w.x, w.y) ? 1 : 0} pzroad${pz.road(w.x, w.y) ? 1 : 0}`);
        if (TRACE && t === 10 && g.cars.near) { // (the step round tried as actors.js tries it, every car's depth along it)
          const cs = []; g.cars.near(w.x, w.y, 14, c => cs.push(c), w.z);
          const deep = (o, px, py, m = 0.3) => { const fx = Math.sin(o.h), fy = Math.cos(o.h), hw = (o.hw || 0.9) + m, dx = px - o.x, dy = py - o.y, a = dx * fx + dy * fy, ea = Math.min(a + o.half + m, o.half + m - a), eb = hw - Math.abs(-dx * fy + dy * fx); return ea > 0 && eb > 0 ? Math.min(ea, eb) : 0; };
          const rows = [];
          for (const o of cs) for (const [ux, uy, nm] of [[Math.sin(o.h), Math.cos(o.h), 'fwd'], [-Math.sin(o.h), -Math.cos(o.h), 'back']]) for (const r of [1.5, 3]) {
            const hits = cs.map(c => { const d0 = deep(c, w.x, w.y); let mx = 0; for (let k = 1; k <= 15; k++) mx = Math.max(mx, deep(c, w.x + ux * r * k / 15, w.y + uy * r * k / 15)); return mx > d0 + 1e-3 ? `${c.half.toFixed(1)}:${d0.toFixed(3)}->${mx.toFixed(3)}` : ''; }).filter(Boolean);
            rows.push(`${nm} of h${o.h.toFixed(2)} ${r} m: ${hits.join(' ') || 'clear'}`);
          }
          tr.push('     steps: ' + rows.join(' | '));
        }
        if (TRACE && t % 2 === 0 && g.cars.near) { const o = []; g.cars.near(w.x, w.y, 6, c => o.push(`${g.cars.C.includes(c) ? 'car' : 'other'} ${c.x.toFixed(1)},${c.y.toFixed(1)} h${(+c.h || 0).toFixed(2)} half ${c.half} hw ${c.hw} v${(+c.v || 0).toFixed(1)}`), w.z); tr.push(`     near it: ${o.join('; ')}`); }
        if (TRACE && t % 2 === 0) tr.push(`     cars by it: ${g.cars.live.filter(c => Math.hypot(c.x - w.x, c.y - w.y) < 10).map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)} v${c.v.toFixed(1)} h${c.h.toFixed(2)} ${c.why || ''}`).join('; ')}`);
        if (w.line < 0 && !w.pz) break; // (taken off the street by the crowd's share as the hour thins it: not judged, below)
        const inRoad = group.filter(m => road(m.x, m.y));
        if (!inRoad.length) { at = t; break; }
        for (const c of g.cars.live) if (c.why === 'person' && inRoad.some(m => Math.hypot(c.x - m.x, c.y - m.y) < 12) && c.v < 0.3) { held += 0.25; break; }
      }
      JN.light = L0; pz.walk = W0;
      if (w.line < 0 && !w.pz) { out.push({ arm: label, skip: 'its walker taken off the street by the crowd\'s share, not judged' }); continue; }
      out.push({ arm: label, kind, banKept, through, thru, why: w.outWhy || '', n: group.length, from: [+x.toFixed(1), +y.toFixed(1)], clear: at, end: [+w.x.toFixed(1), +w.y.toFixed(1)], ph: w.ph, held: +held.toFixed(2), tr });
    }
    return { left };
  }, [+JID, CLEAR_S, LIMIT]);
  if (r.err) { console.log('FAIL ' + r.err); process.exit(1); }
  if (r.left) console.log(`  ${r.left} plays not begun in the ${LIMIT} s given (${told} played)`);
  console.log(bad ? 'FAIL' : `ok   every stray of the Scramble's crowd off its road within ${CLEAR_S} s of the cars' green, and by a standing car on no way through it`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
