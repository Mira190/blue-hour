// Your car on the autopilot on the way to 109 (issue 286), two cases staged where the roads check's drive met them:
//   across   your car at the way out of junction 938 (383,-1229), a car of the traffic stood across its way 16 m on, its
//            centre 2.9 m to one side of your car's line and its nose towards it: by its width 1.9 m clear of the line,
//            by its length 0.5 m into the lane. Once each side. The autopilot goes by it, or waits on it, and never drives
//            more than 0.15 m into it nor stands against it with its way read as clear. The drive's car stood so at 938's
//            way out, its nose in the line the autopilot swung out on round two stood cars, which its look ahead took by
//            their widths: 40 to 114 s against it, in 5 of 40 plays, held by the body's guard with nothing to wait on.
//   queue    two cars of the traffic stand in your lane 15 to 30 m short of 109, the one in front held (as by someone in
//            its way, or no room ahead), the one behind it stood behind it in a queue: neither parked. The autopilot waits
//            in the queue, and when the one in front goes on it drives on to 109 and pulls in there, within 12 m of the end
//            of its route. It ended its drive 30 to 38 m short behind such a queue in 5 of 48 plays, as if that car were
//            parked.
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
      const put = eval(`(${putS})`), take = eval(`(${takeS})`), g = window.__game, A = g.cars, L = g.roadNet.L;
      // your car on the road to 109, 140 m before its end, sent there; the end and the line to it found from its route
      let e = put([372, -1041, 0, 10]); if (e) return { no: e };
      if (!g.pilotTo({ id: 'errand', name: '109', at: TO }, { quiet: true })) return { no: 'no road to 109' };
      const end = g.pilot().drv.st.end, q = {};
      g.pilot().drv.path.at(Math.max(0, end - 140), q);
      e = put([q.x, q.y, Math.atan2(q.hx, q.hy), 60]); if (e) return { no: e };
      if (!g.pilot() && !g.pilotTo({ id: 'errand', name: '109', at: TO }, { quiet: true })) return { no: 'no road to 109 from 140 m short' };
      if (g.pilot() === null) return { no: 'no autopilot' };
      const D = g.pilot().drv, E = D.st.end;
      // the queue: two cars in its lane, the front one's back 15 m short of the end, the other a car's length behind it
      const at = s => { const r = {}; D.path.at(Math.max(0, Math.min(E, s)), r); const n = g.roadNet.nearest(r.x, r.y, 6); if (!n) return null; const l = L[n.line], k = Math.min(l.pts.length / 3 - 1, 1 + l.cum.findIndex(v => v > n.s) || 1); const lx = l.pts[3 * k] - l.pts[3 * k - 3], ly = l.pts[3 * k + 1] - l.pts[3 * k - 2]; return { line: n.line, s: n.s, dir: lx * r.hx + ly * r.hy >= 0 ? 1 : -1, x: r.x, y: r.y, h: Math.atan2(r.hx, r.hy) }; };
      const fa = at(E - 15), fb = at(E - 22);
      if (!fa || !fb) return { no: 'no lane at the queue' };
      const a = take([fa.x, fa.y], fa.line, fa.s, fa.dir, [fa.x, fa.y, fa.h], false), bq = take([fb.x, fb.y], fb.line, fb.s, fb.dir, [fb.x, fb.y, fb.h], false);
      if (!a || !bq) return { no: 'no cars of the traffic to take' };
      // the front one held where it is for 55 s (as by someone in its way), the other left to queue behind it: 14 s of it
      // before the autopilot sets off, so that the one behind has stood over 10 s by the time it comes up to them
      const st = g.myCar().D.st, pin = { x: a.x, y: a.y, h: a.h, s: a.s, line: a.line }, HOLD = 55;
      const hold = () => { a.x = pin.x; a.y = pin.y; a.h = pin.h; a.s = pin.s; a.line = pin.line; a.v = 0; };
      g.pilotOff();
      for (let k = 0; k < 140; k++) { g.advance(0.1); hold(); }
      if (!g.pilotTo({ id: 'errand', name: '109', at: TO }, { quiet: true })) return { no: 'no road to 109 after the queue formed' };
      let t = 14, endedAt = null, stuckB = 0, why = '';
      for (; t < 170; t += 0.1) {
        g.advance(0.1);
        if (t < HOLD) hold();
        stuckB = Math.max(stuckB, bq.stuck || 0);
        const o = g.pilot(); if (o) why = o.drv.st.why;
        if (!o) { endedAt = { t: +t.toFixed(1), d: +Math.hypot(st.x - TO[0], st.y - TO[1]).toFixed(1), left: +(E - (window.__lastS || 0)).toFixed(1), how: g.pilotEnd ? g.pilotEnd() : 'ended', held: t < HOLD }; break; }
        if (window.__trace && window.__lastE != null && o.drv.st.end < window.__lastE - 0.01) { const d = o.drv.st, bl = d.block; window.__trace.push(`${t.toFixed(1)} END MOVED ${window.__lastE.toFixed(1)} -> ${d.end.toFixed(1)} at s ${d.s.toFixed(1)} v ${d.v.toFixed(1)} ${d.why} gap ${(+d.gap).toFixed(1)} held ${d.held.toFixed(1)} stall ${d.stall.toFixed(1)} block ${bl ? (bl === a ? 'A' : bl === bq ? 'B' : bl.of === a ? 'A(still)' : bl.of === bq ? 'B(still)' : bl.walker ? 'walker' : bl.of ? 'car ' + A.C.indexOf(bl.of) + ' ' + bl.of.why + ' still ' + bl.stay : A.C.includes(bl) ? 'car ' + A.C.indexOf(bl) + ' ' + bl.why : 'other') : 'none'}`); }
        if (window.__trace && window.__lastD && window.__lastD !== o.drv) { const r = o.drv.st.route, n = r.pts.length; const e = {}; o.drv.path.at(o.drv.st.end, e); window.__trace.push(`${t.toFixed(1)} NEW DRIVER at s ${o.drv.st.s.toFixed(1)} end ${o.drv.st.end.toFixed(1)} of ${o.drv.path.len.toFixed(1)} ending at ${e.x.toFixed(1)},${e.y.toFixed(1)} (${Math.hypot(e.x - TO[0], e.y - TO[1]).toFixed(1)} m from 109); rerouted ${o.rerouted || 0} ${o.joinWhy || ''}`); }
        window.__lastD = o.drv;
        window.__lastE = o.drv.st.end;
        window.__lastS = o.drv.st.s;
        if (window.__trace && Math.abs(t * 10 % 20) < 0.5) { const d = o.drv.st; window.__trace.push(`${t.toFixed(1)} s ${d.s.toFixed(1)}/${E.toFixed(1)} v ${d.v.toFixed(1)} ${d.why} held ${d.held.toFixed(1)} stall ${d.stall.toFixed(1)} gap ${(+d.gap).toFixed(1)} | a ${a.v.toFixed(1)} ${a.why} | b ${bq.v.toFixed(1)} ${bq.why} stuck ${(bq.stuck || 0).toFixed(0)}`); }
      }
      return { endedAt, stuckB: +stuckB.toFixed(0), why, bWhy: bq.why, bFront: bq.front === a, aWhy: a.why };
    }, { TO, put: put.toString(), take: take.toString() });
    if (r.no) bad.push(`queue: set-up: ${r.no}`);
    else if (r.stuckB <= 10) bad.push(`queue: set-up: the car behind never stood over 10 s in the queue (${r.stuckB} s; ${r.bWhy}, behind the front one ${r.bFront}), so the case tests nothing`);
    else if (!r.endedAt) bad.push(`queue: the drive never ended (why: ${r.why})`);
    else if (r.endedAt.held || r.endedAt.left > 12) bad.push(`queue: your car on the autopilot ended its drive ${r.endedAt.left} m short of its end (${r.endedAt.d} m from 109) at ${r.endedAt.t} s, ${r.endedAt.held ? 'while the queue in front of it stood (the car behind the held one stood ' + r.stuckB + ' s, neither parked)' : 'after the queue went on'} (${r.endedAt.how})`);
    else oks.push(`queue: waited behind a queue that was not parked (its back car stood ${r.stuckB} s) and pulled in ${r.endedAt.left} m from its end, ${r.endedAt.d} m from 109, at ${r.endedAt.t} s`);
  }
  if (process.env.TRACE) for (const l of await p.evaluate(() => window.__trace)) console.log('   ' + l);
  await b.close();
  if (bad.length) { for (const m of bad) console.log(`FAIL pilot_knot: ${m}`); process.exit(1); }
  console.log(`ok   pilot_knot: ${oks.join('; ')}`);
})().catch(e => { console.log(`FAIL pilot_knot: ${String(e).slice(0, 300)}`); process.exit(1); });
