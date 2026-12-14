// A bus changes lane on a short stretch where its line asks it to (issue 331): a staged check. The generic lane rule
// (junctions.js exits) lets a way onto a two-lane piece go from one lane while the next turn along a bus's line, at the
// piece's far line, goes from the other: the bus must move across on the stretch, under 30 m on six routes of the lines
// (cities/shibuya/bus_lines.json). For each, a bus of the traffic's is put on its line (car.bl) 30 m back on the arm in
// the lane its way in goes from, after the traffic round the place is made (the player taken there) and the cars near
// both junctions put far off, each case from its seed (tools/seed_page.js); it picks its ways as every bus does
// (JN.choose, actors.js busKeeps). It must cross the far line onto its turn's piece within WINDOW s of its lights' green
// (their red added, up to RED_MAX), never leave its line, nor stand in a junction's box more than BOX_S s at a time. One
// held in the queue beyond with its way across taken from the right lane, which the traffic's rule for a car held out of
// view takes off the street, made its change and passes. BLC_DEBUG=1 prints each bus's pieces, and its state every 2 s.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/bus_lanechange.js [max reach m=30] [cases=12]      (SEED=n replays it)
// CARS=1: any car instead, on the shortest two-lane pieces under the first argument's metres, one route each, sent by
// a way in from one lane and a turn at the far line from the other (a car may take another way from its lane: judged
// only that it gets through, never stranded). A sweep, not in roads: CARS=1 node tools/bus_lanechange.js 60 20
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const { seedPage, stillFrames } = require('./seed_page');
const [,, REACH = '30', CASES = '12'] = process.argv;
const WINDOW = 60, RED_MAX = 240, BOX_S = 10;
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:20';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await seedPage(p, +(process.env.SEED || 1));
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await stillFrames(p);
  if (process.env.BLC_DEBUG) await p.evaluate(() => { window.__blcDebug = 1; });
  const r = await p.evaluate(async ([REACH, CASES, WINDOW, RED_MAX, SEED, CARS]) => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, cars = g.cars, pt = {};
    // (the routes: a way onto a two-lane piece from lane ln, and the next turn at its far line not from ln, both on bus lines)
    const routes = [];
    // (each bus line k along arm a's piece: the way out its next step takes, as JN.choose has a bus take it, and at the far
    // arm the turn its step after that takes)
    const { stepOn } = window.OEJunctions;
    const next = (arm, k, n) => { let best = null, bn = Infinity; for (const e of JN.exits(arm)) { const n2 = stepOn(L[e.m.line], k, e.m.end ? -1 : 1); if (n2 > n && n2 - n <= 2 && n2 < bn) { bn = n2; best = e; } } return best ? [best, bn] : null; };
    // (CARS: any car, on the shortest two-lane pieces under REACH m, sent by a way in from lane ln and a turn at the far
    // line not from it; one route a piece)
    if (CARS) for (const j of JN.J) for (const a of j.arms) {
      if (!a.in || L[a.line].len < 40) continue;
      for (const e of JN.exits(a)) {
        const ml = L[e.m.line], a2 = JN.armAt(e.m.line, 1 - e.m.end);
        if (!a2 || a2.j === j || JN.lanesOf(ml) < 2 || ml.len >= REACH || e.land != null || routes.some(q => q.e.m.line === e.m.line)) continue;
        for (const x of JN.exits(a2)) {
          const ln = x.lanes && (e.lanes || []).find(l => !x.lanes.includes(l));
          if (ln != null) { routes.push({ j, a, e, a2, x, ln, k: -1 }); break; }
        }
      }
    }
    if (CARS) routes.sort((p, q) => L[p.e.m.line].len - L[q.e.m.line].len);
    if (!CARS) for (const j of JN.J) for (const a of j.arms) {
      const la = L[a.line], way = a.end ? 1 : -1;
      if (!a.in || la.len < 40 || !la.bl) continue;
      for (let i = 0; i < la.bl.length; i += 3) {
        if (la.bl[i + 2] !== way) continue;
        const k = la.bl[i], n = la.bl[i + 1], f = next(a, k, n);
        if (!f) continue;
        const [e, n2] = f, ml = L[e.m.line], a2 = JN.armAt(e.m.line, 1 - e.m.end);
        if (!a2 || a2.j === j || JN.lanesOf(ml) < 2 || JN.reach(e) >= REACH || e.land != null) continue;
        const f2 = next(a2, k, n2);
        if (!f2 || !f2[0].lanes) continue;
        const x = f2[0], ln = (e.lanes || []).find(l => !x.lanes.includes(l));
        if (ln == null) continue;
        if (!routes.some(q => q.e === e && q.x === x)) routes.push({ j, a, e, a2, x, ln, k });
      }
    }
    const far = L.findIndex((q, i) => !q.by && !q.bw && q.len > 40 && (g.roadNet.at(i, 1, pt), Math.hypot(pt.x - 300, pt.y + 1000) > 500));
    if (far < 0) return { routes: 0, out: [{ id: 0, skip: "no piece far off to put the cars on" }] };
    const away = o => { o.berth = o.berthStood = null; o.dwell = 0; cars.putOn(o, far, 1 + Math.random() * 30, 1); };
    const out = [];
    if (window.__blcDebug) window.__blcLog = [];
    const buses0 = cars.live.filter(o => o.bus).length, busesOn = cars.live.filter(o => o.bus && o.line >= 0).length, all0 = cars.live.length;
    for (const { j, a, e, a2, x, ln, k } of routes.slice(0, CASES)) {
      g.hopTo(j.x + 60, j.y + 60, g.player.z, 'the kerb'); g.advance(5); // (the traffic made round the place, as everywhere a player goes)
      if (window.__reseed) window.__reseed(SEED * 101 + j.id * 7 + a2.j.id);
      for (const o of cars.live) if (Math.hypot(o.x - j.x, o.y - j.y) < 150 || Math.hypot(o.x - a2.j.x, o.y - a2.j.y) < 150) away(o);
      for (const J2 of [j, a2.j]) if (J2.sig && !J2.lead && !J2.co && !J2.scramble) Object.assign(J2, { ph: 1 - ((J2 === j ? a : a2).phase || 0), st: 'r', t: 0, nxt: (J2 === j ? a : a2).phase || 0 });
      const bus = cars.live.find(o => (CARS ? !o.bus && !o.park : o.bus) && o.line >= 0); // (any of the traffic's: those round the junctions were put far off above; with CARS a car, named bus here all the same)
      if (!bus) { out.push({ id: j.id, skip: 'no bus to stage it with' }); continue; }
      const C0 = JN.choose; // (a car sent by e and x; a bus picks its own, on its line)
      if (CARS) JN.choose = (arm, ...r) => r[4] === bus ? (arm === a ? e : arm === a2 ? x : C0(arm, ...r)) : C0(arm, ...r);
      const al = L[a.line], dir = a.end ? 1 : -1, s0 = dir > 0 ? al.len - a.back - 30 - bus.half : a.back + 30 + bus.half;
      bus.berth = bus.berthStood = null; bus.dwell = 0; // (not a layover it was standing in its berth, nor a stop's dwell)
      cars.putOn(bus, a.line, s0, dir, ln, 6);
      bus.ex = e; bus.plan = e.steps.slice(1); bus.nx = e.steps[0]; if (!CARS) bus.bl = k; // (on its line, which takes it by e and x)
      let t = 0, redS = 0, done = null, boxNow = 0, boxMax = 0, why = '', lnAt = null, lost = '';
      const trail = [a.line];
      let wayAt = null, px = null, py = null; // (its place is drawn at its first step: putOn sets its piece, not x and y) // (when it held its way across the far junction by its turn, from a lane the turn goes from)
      const target = x.m.line, outDir = x.m.end === 0 ? 1 : -1;
      for (; t < WINDOW + redS && t < WINDOW + RED_MAX && done == null; t += 0.25) {
        g.advance(0.25);
        if (bus.line !== trail[trail.length - 1]) trail.push(bus.line);
        const l1 = JN.light(a, e), l2 = JN.light(a2, x);
        if ((l1 && l1 !== 'g' && bus.line === a.line) || (l2 && l2 !== 'g' && bus.line !== a.line)) redS += 0.25;
        if (wayAt == null && bus.line === e.m.line && bus.mv && bus.mv.a === a2 && x.lanes.includes(bus.ln || 0)) wayAt = t;
        // (taken off and put back elsewhere in the one step, as the traffic's rule for one held out of view does: a jump, never
        // a way taken; read as one, the bus held at 447's line by someone on its crossing, its lane change made, failed on a runner)
        const jumped = px != null && Math.hypot(bus.x - px, bus.y - py) > 25; px = bus.x; py = bus.y;
        if (bus.line < 0 || jumped || Math.hypot(bus.x - j.x, bus.y - j.y) > 400) { lost = 'taken off the street'; if (wayAt != null) done = wayAt; break; } // (held in the queue past the far junction, out of view, the traffic's rule takes it off: its lane change was made)
        if (bus.line === e.m.line && lnAt == null && Math.abs((e.m.end === 0 ? bus.s : L[e.m.line].len - bus.s) - JN.reach(e)) < 3) lnAt = bus.ln || 0;
        boxNow = bus.mv && bus.v < 0.3 && JN.inner(bus.line) ? boxNow + 0.25 : 0; boxMax = Math.max(boxMax, boxNow);
        why = bus.why || '';
        if (window.__blcLog && t % 2 < 0.25) window.__blcLog.push(`${j.id} t ${t} line ${bus.line} s ${bus.s.toFixed(1)} v ${bus.v.toFixed(1)} ln ${bus.ln} why ${bus.why} dwell ${bus.dwell} stopAt ${bus.stopAt ?? ''} mv ${bus.mv ? bus.mv.j.id : ''} ex ${bus.ex ? bus.ex.m.line : ''} x2 ${bus.x.toFixed(0)},${bus.y.toFixed(0)} heldBy ${bus.heldBy || ''}${bus.why === 'held' && bus.front ? ` [${bus.front.line} s${bus.front.s.toFixed(1)} ln${bus.front.ln} v${bus.front.v.toFixed(1)} ${bus.front.why} mv${bus.front.mv ? bus.front.mv.j.id : ''} at ${(bus.front.x - bus.x).toFixed(1)},${(bus.front.y - bus.y).toFixed(1)}${bus.front.bus ? ' bus' : ''}]` : ''} near ${cars.live.filter(o => o !== bus && o.line >= 0 && Math.hypot(o.x - bus.x, o.y - bus.y) < 30).map(o => `[${o.line} s${o.s.toFixed(0)} ln${o.ln} v${o.v.toFixed(1)} ${o.why} mv${o.mv ? o.mv.j.id : ''}${o.bus ? ' bus' : ''}]`).join(' ')}`);
        if (bus.line === target && Math.sign(bus.dir) === outDir) done = t;
        else if (bus.line !== a.line && bus.line !== e.m.line && !JN.inner(bus.line) && bus.line !== target) { lost = `went another way, onto ${bus.line}`; if (CARS && trail.includes(e.m.line)) { done = t; lost = `through by another way, onto ${bus.line}`; } break; } // (a car, not bound to a line, may take another way from its lane, as a driver does)
      }
      out.push({ id: j.id, arm: a.i, to: `${a2.j.id} arm ${a2.i}`, onto: target, k, reach: +JN.reach(e).toFixed(1), ln, xl: x.lanes, done, redS, boxMax, why, lost, lnAt, trail: trail.join('>'), xs: x.steps.map(q => q[0]).join('>'), es: e.steps.map(q => q[0]).join('>'), at: [bus.x - a2.j.x, bus.y - a2.j.y, bus.v].map(v => +v.toFixed(1)) });
      JN.choose = C0;
      away(bus);
    }
    return { log: window.__blcLog, routes: routes.length, out, buses0, busesOn, all0, far };
  }, [+REACH, +CASES, WINDOW, RED_MAX, +(process.env.SEED || 1), !!process.env.CARS]);
  console.log(`  ${r.all0} cars live, ${r.buses0} buses (${r.busesOn} on a piece); far piece ${r.far}`);
  if (r.log) for (const q of r.log) console.log('    ' + q);
  let judged = 0;
  for (const o of r.out) {
    if (o.skip) { console.log(`  not judged: ${o.id}: ${o.skip}`); continue; }
    judged++;
    const ok = o.done != null && o.boxMax <= BOX_S;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${process.env.CARS ? 'a car' : 'a bus'} from junction ${o.id} arm ${o.arm} in lane ${o.ln}, onto the ${o.reach} m to ${o.to} and on by its turn from lanes [${o.xl}]: ${o.done != null ? `through after ${o.done} s (${o.redS} s of it at red)${!o.lost ? '' : o.lost.startsWith('through') ? ', ' + o.lost : ', its way across held, then ' + o.lost + ' in the queue beyond'}` : o.lost ? o.lost : `not through in ${WINDOW} s of green and ${o.redS} s of red (${o.why})`}, its longest stand in a box ${o.boxMax} s${o.lnAt != null ? `, in lane ${o.lnAt} at the far line` : ''}`);
    if (process.env.BLC_DEBUG) console.log(`      trail ${o.trail}; way ${o.es}; turn ${o.xs}; end ${o.at}`);
  }
  if (!judged) { bad++; console.log('FAIL no route judged'); }
  console.log(bad ? `FAIL bus_lanechange (SEED=${process.env.SEED || 1})` : `ok   bus_lanechange: ${process.env.CARS ? 'a car gets through' : "a bus makes its line's lane change"} on every short stretch staged (${judged} of ${r.routes} routes)`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
