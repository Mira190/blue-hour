// A bus keeps to its line where its lane does not go its line's way (junctions.js choose; actors.js, a car's exit taken
// again for its lane; December 2026). At junction 813, the south end of Mark City's terminal, the kerb lane of the street
// up from the south goes only west onto a back street, and the lines go on straight from the second lane: a bus of line
// 27 that could not cross in time was given its lane's way, and ran off its line onto the back streets (main's roads,
// run 1950: buses off their lines 25.5 % of their time). Staged here every time: a bus of the line put in the kerb lane
// 14 m before the junction's line, rolling. Fails where it leaves the junction by any way but its line's, or stands
// there over 135 s (a signal's cycle and more). Taken off the street while held (line -1) is the traffic's own way out
// for a car held long out of sight, and passes.
//   xvfb-run -a node tools/bus_lane_hold.js shibuya [tries=3]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, city = 'shibuya', TRIES = '3'] = process.argv;
const AT = [339.5, -1104.8], LINE = 27;   // (the junction's node, and the line whose bus is put there)

(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:20';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 400)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, city);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars', null, { timeout: 400000 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p, { asIs: true });
  const set = await p.evaluate(([AT, LINE]) => {
    const g = window.__game, L = g.roadNet.L, J = g.junctions, OJ = window.OEJunctions;
    // (the piece the line comes in by, ending at the node; the junction's arm there; the exit the line goes on by)
    let into = -1;
    L.forEach((l, i) => { const P = l.pts, n = P.length - 3; if (Math.hypot(P[n] - AT[0], P[n + 1] - AT[1]) < 1.5 && OJ.stepOn(l, LINE, 1) >= 0) into = i; });
    if (into < 0) return { error: `no piece of line ${LINE} into ${AT}` };
    const arm = J.armAt(into, 1), n = OJ.stepOn(L[into], LINE, 1);
    if (!arm) return { error: `no junction's arm at ${AT}` };
    const ex = J.exits(arm), on = ex.find(e => OJ.stepOn(L[e.m.line], LINE, e.m.end ? -1 : 1) > n);
    if (!on) return { error: `no exit of line ${LINE} at ${AT}` };
    const lane = [0, 1].find(k => !on.lanes.includes(k));
    if (lane == null) return { error: 'every lane goes the line\'s way: nothing to stage' };
    const t0 = g.nav.terrain ? g.nav.terrain(AT[0] - 25, AT[1] + 10) : 0, f = g.nav.floorAt(AT[0] - 25, AT[1] + 10, t0 + 1.5);
    g.hopTo(AT[0] - 25, AT[1] + 10, f ? f.z : t0, 'the junction');
    for (let t = 0; t < 10 && (g.arriving() || g.cine.active); t += 0.25) g.advance(0.25);
    return { into, on: on.m.line, lane, exits: ex.map(e => [e.m.line, e.lanes]) };
  }, [AT, LINE]);
  if (set.error) { console.log(`FAIL bus_lane_hold: ${set.error}`); await b.close(); process.exit(1); }
  console.log(`staged: a bus of line ${LINE} on piece ${set.into} in lane ${set.lane}, its line on by ${set.on}; the exits ${JSON.stringify(set.exits)}`);
  const bad = [];
  for (let k = 0; k < +TRIES; k++) {
    const r = await p.evaluate(([S, LINE]) => {
      const g = window.__game, cars = g.cars, L = g.roadNet.L;
      // (a bus of the traffic, far from here, made one of the line's and put in the kerb lane 14 m short of the line, rolling)
      // (the last try's bus, and anything standing on the piece, sent elsewhere first: one queued ahead of it holds it)
      for (const q of cars.live) if (q.line === S.into || q === window.__blh) cars.unjam(q, true);
      for (let i = 0; i < 30; i++) g.frame(1 / 30);
      const c = cars.live.find(q => q.bus && q.line >= 0 && Math.hypot(q.x - g.player.x, q.y - g.player.y) > 120);
      if (!c) return { error: 'no bus to put there' };
      window.__blh = c;
      c.bl = LINE; c.berth = null; c.dwell = 0;
      cars.putOn(c, S.into, L[S.into].len - 14 - c.half, 1, S.lane, 4);
      let t = 0, went = null, stood = 0, px = c.x, py = c.y;
      for (; t < 160; t += 1 / 30) {
        g.frame(1 / 30);
        // (taken off the street and made again elsewhere in the same frame: a jump, not a way out of the junction)
        if (c.line < 0 || Math.hypot(c.x - px, c.y - py) > 15) { went = -1; break; }
        px = c.x; py = c.y;
        if (c.line !== S.into) { went = c.line; break; }
        stood = c.v < 0.3 ? stood + 1 / 30 : 0;
        if (stood > 135) break;   // (a signal's cycle and more: junction 813 is signalled)
      }
      return { went, t: +t.toFixed(1), stood: +stood.toFixed(1), bl: c.bl, ln: c.ln };
    }, [set, LINE]);
    if (r.error) { bad.push(r.error); break; }
    // (taken off the street, line -1: the traffic's own way out for a car held long out of sight, not a way off its line)
    const ok = r.went === set.on || r.went === -1;
    console.log(`${ok ? 'ok  ' : 'FAIL'} try ${k + 1}: ${r.went == null ? `still on ${set.into} after ${r.t} s (stood ${r.stood} s)` : r.went === -1 ? `held in its lane and taken off the street after ${r.t} s, out of sight` : `out by ${r.went} after ${r.t} s`}${ok ? '' : `, not by its line's ${set.on}`} (lane ${r.ln}, line ${r.bl})`);
    if (!ok) bad.push(`try ${k + 1}: ${r.went == null ? `stood ${r.stood} s in its lane` : `left by ${r.went}, off its line`}`);
  }
  console.log(bad.length ? `FAIL bus_lane_hold: a bus put in a lane that does not go its line's way at ${AT}: ${bad.join('; ')}` : `ok   bus_lane_hold: a bus of line ${LINE} in the lane that does not go its way kept to its line, ${TRIES} times of ${TRIES}`);
  await b.close();
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
