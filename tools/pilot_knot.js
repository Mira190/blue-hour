// Your car on the autopilot on the way to 109 (issue 286), two cases staged where the roads check's drive met them:
//   across   your car at the way out of junction 938 (383,-1229), a car of the traffic stood across its way 16 m on, its
//            centre 2.9 m to one side of your car's line and its nose towards it: by its width 1.9 m clear of the line,
//            by its length 0.5 m into the lane. Once each side. The autopilot goes by it, or waits on it, and never drives
//            more than 0.15 m into it nor stands against it with its way read as clear. The drive's car stood so at 938's
//            way out, its nose in the line the autopilot swung out on round two stood cars, which its look ahead took by
//            their widths: 40 to 114 s against it, in 5 of 40 plays, held by the body's guard with nothing to wait on.
//   queue    two cars of the traffic stand in your lane 15 and 22 m short of where the autopilot drives to, on the drive to
//            109's stretch furthest from any junction's line: the one in front held by a car in its way, the one
//            behind it stood over 10 s behind it in a queue, neither parked. The autopilot waits in the queue, and when the
//            one in front goes on it drives on and pulls in within 12 m of the place. It ended its drive 30 to 38 m short
//            of 109 behind such a queue in 5 of 48 plays, the car stood 10 s taken for parked.
// Fails on any other outcome.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   GAME_TIME=17:57 xvfb-run -a node tools/pilot_knot.js [across|queue]
const { chromium, devices } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const city = 'shibuya', ONLY = process.argv[2] || '', TO = [268, -998.6];

// (in the page) into the driver's seat of your car where it stands
function seat() {
  const g = window.__game, car = g.myCar(), st = car.D.st;
  if (g.pilot()) g.pilotOff();
  for (let k = 0; k < 2 && g.player.mode !== 'car'; k++) {
    const s = (g.KEEP === 'left' ? 1 : -1) * (k ? -1 : 1);
    g.player.x = st.x + Math.cos(st.h) * 2.6 * s; g.player.y = st.y - Math.sin(st.h) * 2.6 * s; g.player.z = st.z;
    g.advance(0.3);
    g.enterCar();
    for (let i = 0; i < 24 && g.player.mode !== 'car'; i++) g.advance(0.5);
  }
  return g.player.mode === 'car' ? null : 'could not get into the car';
}

// (in the page) your car set down at (x, y) heading h, standing; cars of the traffic within r of it sent elsewhere
function put([x, y, h, r]) {
  const g = window.__game, st = g.myCar().D.st, q = g.roadNet.nearest(x, y, 30);
  if (!q) return `no road at ${x},${y}`;
  if (g.pilot()) g.pilotOff();
  for (const c of g.cars.C) if (c.line >= 0 && Math.hypot(c.x - x, c.y - y) < r) g.cars.unjam(c, true);
  if (q.d > 3) { x = q.x; y = q.y; }
  st.x = x; st.y = y; st.z = q.z; st.h = h; st.vx = st.vy = st.v = 0; st.speed = 0; st.steer = 0;
  g.advance(0.1);
  return null;
}

// (in the page) a car of the traffic far from here, taken for the case, put on line `line` at s going dir, and placed at the
// pose given (x, y, h: a car stood across a junction's box), parked there when `park`
function take(at, line, s, dir, pose, park) {
  const g = window.__game, A = g.cars, used = window.__taken || (window.__taken = []);
  const c = A.C.find(o => o.line >= 0 && !o.bus && !used.includes(o) && Math.hypot(o.x - at[0], o.y - at[1]) > 150);
  if (!c) return null;
  used.push(c);
  A.putOn(c, line, s, dir);
  if (pose) { c.x = pose[0]; c.y = pose[1]; c.h = pose[2]; }
  if (park) { c.park = { t: 1e6 }; c.why = 'parked'; c.still = c.stuck = 60; }
  return c;
}

(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext(process.env.PHONE ? { ...devices['iPhone 13'] } : { viewport: { width: 1100, height: 650 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 400)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, city);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars', null, { timeout: 400000 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p, {});
  await p.evaluate(() => { const g = window.__game; for (let t = 0; g.arriving() && t < 10; t += 0.25) g.advance(0.25); g.advance(2); });
  await p.waitForFunction(() => window.__game.myCar && window.__game.myCar(), null, { timeout: 180000 });
  const no = await p.evaluate(seat);
  if (no) { console.log(`FAIL pilot_knot: ${no}`); await b.close(); process.exit(1); }
  const bad = [], oks = [];
  if (process.env.TRACE) await p.evaluate(() => { window.__trace = []; });

  for (const side of [1, -1]) if (!ONLY || ONLY === 'across') {
    const r = await p.evaluate(({ TO, side, put: putS, take: takeS }) => {
      const put = eval(`(${putS})`), take = eval(`(${takeS})`), g = window.__game, A = g.cars;
      const P = [382.92, -1228.87, -0.56];
      const e = put([...P, 60]); if (e) return { no: e };
      if (!g.pilotTo({ id: 'errand', name: '109', at: TO }, { quiet: true })) return { no: 'no road from 938 to 109' };
      const o = g.pilot(), D = o.drv, q = {}, AT = Math.min(D.st.s + 16, D.st.end - 20);
      D.path.at(AT, q);
      // (across the way: its centre 2.9 m to the side of the driver's line there, its nose towards it, so that by its width
      // it is 1.9 m clear of that line and by its length it reaches 0.5 m into the lane the car drives)
      const nx = -q.hy, ny = q.hx, k = D.st.lat * (g.keepSign || 1) + side * 2.9, x = q.x + nx * k, y = q.y + ny * k, h = Math.atan2(-side * nx, -side * ny);
      const near = g.roadNet.nearest(x, y, 12);
      const c = take([x, y], near ? near.line : 0, near ? near.s : 1, 1, [x, y, h], true);
      if (!c) return { no: 'no car of the traffic to take' };
      const pin = () => { c.x = x; c.y = y; c.h = h; c.v = 0; };
      pin(); g.advance(0.02); pin();
      const st = g.myCar().D.st, half = g.myCar().C.half, hw = g.myCar().C.hw;
      let most = 0, t = 0, wedgedBlind = 0, past = false, held = '', stop = 'time';
      for (; t < 40; t += 0.1) {
        if (!g.pilot()) { stop = 'ended'; break; }
        g.advance(0.1); pin();
        most = Math.max(most, A.footprint(st.x, st.y, st.z, st.h, half, hw, 0) * (A.footBy === c ? 1 : 0));
        const d = g.pilot() && g.pilot().drv.st;
        if (!d) { stop = 'no driver'; break; }
        // (stood wedged against it while its way reads clear: what the drive at 938 did)
        wedgedBlind = d.v < 0.3 && d.wedged > 0.5 && / ahead$/.test(d.why || '') ? wedgedBlind + 0.1 : 0;
        if (wedgedBlind > 3) { stop = 'wedged'; break; }
        if ((st.x - q.x) * q.hx + (st.y - q.y) * q.hy > 10) { past = true; stop = 'past'; break; }
        if (t > 30 && d.v < 0.3) held = d.why || '';
      }
      return { most: +most.toFixed(2), t: +t.toFixed(1), past, wedgedBlind: +wedgedBlind.toFixed(1), held, why: g.pilot() ? g.pilot().drv.st.why : 'off', stuck: [+x.toFixed(1), +y.toFixed(1)], s: g.pilot() ? +g.pilot().drv.st.s.toFixed(1) : null, AT: +AT.toFixed(1), at: [+st.x.toFixed(1), +st.y.toFixed(1)], end: g.pilotEnd ? g.pilotEnd() : '', stop };
    }, { TO, side, put: put.toString(), take: take.toString() });
    const name = `across (${side > 0 ? 'one side' : 'the other side'})`;
    if (r.no) bad.push(`${name}: set-up: ${r.no}`);
    else if (r.stop === 'wedged') bad.push(`${name}: your car on the autopilot stood ${r.wedgedBlind} s against a car stood across its way at ${r.stuck} (its nose 0.5 m into the lane), held by its body while its way read clear (why: ${r.why})`);
    else if (r.most > 0.15) bad.push(`${name}: your car on the autopilot went ${r.most} m into a car stood across its way at ${r.stuck}`);
    else if (!r.past && !r.held) bad.push(`${name}: your car on the autopilot neither went by a car stood across its way at ${r.stuck} nor waited on it (why: ${r.why}; at ${r.t} s along ${r.s} of the way, the car at ${r.AT}; your car at ${r.at}; ${r.end}; ${r.stop})`);
    else oks.push(`${name}: ${r.past ? `went by a car stood across its way in ${r.t} s` : `waited on a car stood across its way (${r.held})`}, never more than ${r.most} m into it`);
  }

  if (!ONLY || ONLY === 'queue') {
    const r = await p.evaluate(async ({ TO, put: putS, take: takeS }) => {
      const put = eval(`(${putS})`), take = eval(`(${takeS})`), g = window.__game, L = g.roadNet.L;
      const go = to => g.pilotTo({ id: 'errand', name: 'the errand', at: to }, { quiet: true });
      // the place: on the drive to 109 from the Scramble's kerb, the stretch furthest from any junction's line (a queue
      // there waits on no signal: one at 109's fork read as a queue for its light, which is waited in already)
      let e = put([372, -1041, 0, 10]); if (e) return { no: e };
      if (!go(TO)) return { no: 'no road to 109' };
      let D = g.pilot().drv;
      const lines = (D.st.route.nodes || []).map(nd => D.st.P.cum[Math.min(nd.k, D.st.P.cum.length - 1)]);
      let best = -1, room = 0;
      for (let s = 150; s < D.st.end - 40; s += 2) { const m = lines.reduce((a, v) => Math.min(a, Math.abs(v - s)), Infinity); if (m > room) { room = m; best = s; } }
      if (best < 0 || room < 40) return { no: `no stretch of the drive 40 m from every junction (best ${room.toFixed(0)} m)` };
      const q = {}; D.path.at(best, q); const dest = [q.x, q.y];
      if (!go(dest)) return { no: `no road to ${dest}` };
      D = g.pilot().drv; const E = D.st.end;
      D.path.at(Math.max(0, E - 70), q); const from = [q.x, q.y, Math.atan2(q.hx, q.hy)];
      // (no car parked at the kerb within 80 m of the place: one there is a car to pull in behind, at once, as it should)
      for (const c of g.cars.C) if (c.line >= 0 && (c.park || c.why === 'parked') && Math.hypot(c.x - dest[0], c.y - dest[1]) < 80) { c.park = null; c.why = ''; g.cars.take(c); }
      // the queue: two cars in its lane, the front one 15 m short of the end, the other 7 m behind it
      const at = s => { const r = {}; D.path.at(Math.max(0, Math.min(E, s)), r); const n = g.roadNet.nearest(r.x, r.y, 6); if (!n) return null; const l = L[n.line], k = Math.min(l.pts.length / 3 - 1, 1 + l.cum.findIndex(v => v > n.s) || 1); const lx = l.pts[3 * k] - l.pts[3 * k - 3], ly = l.pts[3 * k + 1] - l.pts[3 * k - 2]; return { line: n.line, s: n.s, dir: lx * r.hx + ly * r.hy >= 0 ? 1 : -1, x: r.x, y: r.y, h: Math.atan2(r.hx, r.hy) }; };
      const fa = at(E - 15), fb = at(E - 22);
      if (!fa || !fb) return { no: 'no lane at the queue' };
      const a = take([fa.x, fa.y], fa.line, fa.s, fa.dir, [fa.x, fa.y, fa.h], false), bq = take([fb.x, fb.y], fb.line, fb.s, fb.dir, [fb.x, fb.y, fb.h], false);
      if (!a || !bq) return { no: 'no cars of the traffic to take' };
      // the front one held where it is by a car in its way (why 'held', as the drives' dumps had it: not a queue for a
      // junction's rule, which is waited in already) and the one behind it stood in its queue, each step of
      // the traffic's (cars.update): left to itself, the one behind turns round after a few seconds stood out of your sight,
      // as a car in a jam does, and the queue the drive met near 109 is never there to meet. 12 s of it before the
      // autopilot sets off; the front one let go 30 s after
      const st = g.myCar().D.st, A = g.cars, pa = { x: a.x, y: a.y, h: a.h, s: a.s, line: a.line }, pb = { x: bq.x, y: bq.y, h: bq.h, s: bq.s, line: bq.line };
      const set = (c, p) => { c.x = p.x; c.y = p.y; c.h = p.h; c.s = p.s; c.line = p.line; c.v = 0; c.q = false; };
      let stood = 0;
      window.__pinQ = dt => { set(a, pa); a.why = 'held'; a.heldBy = 'car'; a.front = null; set(bq, pb); bq.why = 'car'; bq.front = a; bq.stuck = stood += dt; };
      if (!A.__pinWrapped) { const u = A.update; A.update = function (dt) { const r = u.apply(this, arguments); if (window.__pinQ) window.__pinQ(dt); return r; }; A.__pinWrapped = true; }
      g.pilotOff();
      for (let k = 0; k < 120; k++) g.advance(0.1);
      if (!(bq.stuck > 11)) return { no: `the car behind was not held in its queue (stood ${(bq.stuck || 0).toFixed(0)} s)` };
      // and only then your car, set down 70 m short of the place on the same way, the road round it cleared (the queue
      // 48 m and more on is left)
      e = put([...from, 40]); if (e) return { no: e };
      if (!go(dest)) return { no: 'no road to the place after the queue formed' };
      const HOLD = 30;
      if (window.__trace) window.__trace.push(`PRE b rev ${!!bq.rev} ban ${(bq.revBan || 0).toFixed(0)} end ${bq.revEnd || ''} stuck ${(bq.stuck || 0).toFixed(0)} revlog ${JSON.stringify((g.cars.revLog || []).filter(r => r.i === g.cars.C.indexOf(bq)).slice(-3))}`);
      window.__lastE2 = g.pilot().drv.st.end; window.__lastD2 = g.pilot().drv;
      let t = 0, endedAt = null, stuckB = 0, why = '';
      for (; t < 150; t += 0.1) {
        g.advance(0.1);
        if (t >= HOLD && window.__pinQ && window.__trace) { const l = L[bq.line], ae = bq.dir > 0 ? bq.s <= 0.05 : bq.s >= l.len - 0.05; window.__trace.push(`RELEASE b line ${bq.line} len ${l.len.toFixed(1)} s ${bq.s.toFixed(1)} dir ${bq.dir} atEnd ${ae} rev ${!!bq.rev}`); const by = bq.rev && bq.rev.by; for (const o of g.cars.C) if (o !== bq && o.line >= 0 && Math.hypot(o.x - bq.x, o.y - bq.y) < 15) window.__trace.push(`  NEAR car ${g.cars.C.indexOf(o)}${o === by ? ' (BY)' : ''} at ${o.x.toFixed(1)},${o.y.toFixed(1)} h ${o.h.toFixed(2)} line ${o.line} s ${o.s.toFixed(1)} dir ${o.dir} v ${o.v.toFixed(1)} why ${o.why} rev ${!!o.rev} stuck ${(o.stuck || 0).toFixed(0)} half ${o.half} front ${o.front ? g.cars.C.indexOf(o.front) : '-'}`); window.__trace.push(`  YOU at ${st.x.toFixed(1)},${st.y.toFixed(1)} h ${st.h.toFixed(2)}; B at ${bq.x.toFixed(1)},${bq.y.toFixed(1)} h ${bq.h.toFixed(2)}; by ${by ? (by.id || 'car ' + g.cars.C.indexOf(by)) : '-'}`); }
        if (t >= HOLD) window.__pinQ = null;
        stuckB = Math.max(stuckB, bq.stuck || 0);
        const o = g.pilot(); if (o) why = o.drv.st.why;
        if (window.__trace) { const R = bq.rev, k = (R ? 'rev' : 'no') + '|' + (bq.revBan > 0 ? 'ban' : '') + '|' + (bq.revEnd || ''); if (k !== window.__bk) { window.__bk = k; window.__trace.push(`${t.toFixed(1)} B STATE ${k} d ${R ? R.d.toFixed(1) : '-'} wait ${R ? R.wait.toFixed(1) : '-'} box ${R ? (R.boxT || 0).toFixed(1) : '-'} by ${R && R.by ? (R.by.id || 'car ' + g.cars.C.indexOf(R.by)) : '-'} s ${bq.s.toFixed(1)} line ${bq.line} you ${Math.hypot(bq.x - st.x, bq.y - st.y).toFixed(1)} m`); } }
        if (window.__trace && bq.why === 'reversing' && !window.__revSeen) { window.__revSeen = 1; window.__trace.push(`${t.toFixed(1)} B REVERSING from ${bq.x.toFixed(1)},${bq.y.toFixed(1)}; you at ${st.x.toFixed(1)},${st.y.toFixed(1)} ${Math.hypot(bq.x - st.x, bq.y - st.y).toFixed(1)} m; extra ${(g.cars.extra || []).length}; last rev ${JSON.stringify((g.cars.revLog || []).slice(-1))}`); }
        if (!o) { endedAt = { t: +t.toFixed(1), d: +Math.hypot(st.x - dest[0], st.y - dest[1]).toFixed(1), how: g.pilotEnd ? g.pilotEnd() : 'ended', held: t < HOLD }; break; }
        if (window.__trace && window.__lastE2 != null && o.drv.st.end < window.__lastE2 - 0.01) { const d = o.drv.st, bl = d.block; window.__trace.push(`${t.toFixed(1)} END MOVED ${window.__lastE2.toFixed(1)} -> ${d.end.toFixed(1)} at s ${d.s.toFixed(1)} v ${d.v.toFixed(1)} ${d.why} gap ${(+d.gap).toFixed(1)} held ${d.held.toFixed(1)} stall ${d.stall.toFixed(1)} pass ${d.pass} block ${bl ? (bl === a || bl.of === a ? 'A' : bl === bq || bl.of === bq ? 'B' : bl.walker ? 'walker' : 'other') + (bl.stay ? ' stay' : '') + (bl.still ? ' still' : '') : 'none'}`); }
        if (window.__trace && window.__lastD2 !== o.drv) window.__trace.push(`${t.toFixed(1)} NEW DRIVER s ${o.drv.st.s.toFixed(1)} end ${o.drv.st.end.toFixed(1)} rerouted ${o.rerouted || 0}`);
        window.__lastD2 = o.drv;
        window.__lastE2 = o.drv.st.end;
        if (window.__trace && Math.abs(t * 10 % 20) < 0.5) { const d = o.drv.st; window.__trace.push(`${t.toFixed(1)} s ${d.s.toFixed(1)}/${d.end.toFixed(1)} v ${d.v.toFixed(1)} ${d.why} held ${d.held.toFixed(1)} stall ${d.stall.toFixed(1)} | a ${a.v.toFixed(1)} ${a.why} | b ${bq.v.toFixed(1)} ${bq.why} stuck ${(bq.stuck || 0).toFixed(0)}`); }
      }
      if (window.__trace) { window.__trace.push('REVLOG ' + JSON.stringify((g.cars.revLog || []).slice(-4))); window.__trace.push('EXTRA ' + JSON.stringify((g.cars.extra || []).map(o => ({ id: o.id, x: +o.x.toFixed(1), y: +o.y.toFixed(1), half: o.half, ahead: !!o.ahead })))); window.__trace.push(`B ${bq.x.toFixed(1)},${bq.y.toFixed(1)} h${bq.h.toFixed(2)} idx ${g.cars.C.indexOf(bq)} YOU ${st.x.toFixed(1)},${st.y.toFixed(1)} end ${g.pilotEnd ? g.pilotEnd() : ''}`); }
      return { endedAt, stuckB: +stuckB.toFixed(0), why, room: +room.toFixed(0), dest: dest.map(v => +v.toFixed(0)) };
    }, { TO, put: put.toString(), take: take.toString() });
    if (r.no) bad.push(`queue: set-up: ${r.no}`);
    else if (!r.endedAt) bad.push(`queue: the drive never ended (why: ${r.why})`);
    else if (r.endedAt.held || r.endedAt.d > 12) bad.push(`queue: your car on the autopilot ended its drive ${r.endedAt.d} m from ${r.dest} at ${r.endedAt.t} s, ${r.endedAt.held ? `while the queue in front of it stood (its back car stood ${r.stuckB} s behind a held one, neither parked)` : 'after the queue went on'} (${r.endedAt.how})`);
    else oks.push(`queue: waited behind a queue that was not parked (its back car stood ${r.stuckB} s) and pulled in ${r.endedAt.d} m from ${r.dest}, ${r.room} m from any junction's line, at ${r.endedAt.t} s`);
  }
  if (process.env.TRACE) for (const l of await p.evaluate(() => window.__trace)) console.log('   ' + l);
  await b.close();
  if (bad.length) { for (const m of bad) console.log(`FAIL pilot_knot: ${m}`); process.exit(1); }
  console.log(`ok   pilot_knot: ${oks.join('; ')}`);
})().catch(e => { console.log(`FAIL pilot_knot: ${String(e).slice(0, 300)}`); process.exit(1); });
