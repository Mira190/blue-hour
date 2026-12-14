// A way out too short to change lanes on is counted lane by lane where nobody needs to (actors.js room): a
// staged check. For each way out of a junction onto a two-lane piece shorter than four cars' room, ending at another
// junction's line, that line is held red and the piece's first lane filled to its back; then a car comes to the first
// junction in the second lane, its turn at the next line one that goes from the second lane. It must be let in onto the
// empty lane within SECS. Counted lane-blind, such a car waited 5 to 25 s for room its own lane
// had, or was never let in (December 2026).
// (The other half, a car whose next turn needs the full lane held out, is tools/box_full.js's.)
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/box_lanes.js [cases=4] [seconds=25]      (SEED=n replays a play exactly)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const { seedPage, stillFrames } = require('./seed_page');
const [,, CASES = '4', SECS = '25'] = process.argv;
const RED_MAX = 180; // (s: the most of a red the window is lengthened by)
const ROOM_S = 3; // (s: the most it may wait for room it has in its own lane; with the lanes counted blind, 8 to 25 s)
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:20';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  // (played from a seed, SEED (1): the traffic's own draws are seeded already, so a play replays exactly; a red names it)
  await seedPage(p, +(process.env.SEED || 1));
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await stillFrames(p);
  const r = await p.evaluate(async ([CASES, SECS, RED_MAX, SEED]) => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, cars = g.cars, out = [], pt = {};
    // (the cases: the junctions nearest the Scramble first, where the story is played)
    const sc = JN.scrambles[0] || JN.J[0], cases = [];
    for (const j of [...JN.J].sort((x, y) => Math.hypot(x.x - sc.x, x.y - sc.y) - Math.hypot(y.x - sc.x, y.y - sc.y))) {
      if (cases.length >= CASES) break;
      for (const a of j.arms) {
        if (!a.in || JN.lanesOf(L[a.line]) < 2 || L[a.line].len < a.back + 30) continue; // (room on the arm to come to the line from 20 m back)
        for (const e of JN.exits(a)) {
          const ml = L[e.m.line], a2 = JN.armAt(e.m.line, 1 - e.m.end);
          if (!a2 || a2.j === j || e.m.line === a.line || JN.lanesOf(ml) < 2 || !e.lanes || !e.lanes.includes(1) || JN.reach(e) < 14 || JN.reach(e) >= 4 * (2 * 2.3 + 2.5)) continue;
          const x2 = JN.exits(a2).find(x => x.lanes && x.lanes.includes(1)), x0 = JN.exits(a2).find(x => x.lanes && x.lanes.includes(0));
          if (!x2 || !x0 || cases.some(c => c.e.m.line === e.m.line)) continue;
          cases.push({ j, a, e, a2, x2, x0 });
          break;
        }
        if (cases.length >= CASES) break;
      }
    }
    const far = L.findIndex((q, i) => !q.by && !q.bw && q.len > 40 && (g.roadNet.at(i, 1, pt), Math.hypot(pt.x - sc.x, pt.y - sc.y) > 500));
    const away = o => { o.berth = o.berthStood = null; o.dwell = 0; cars.putOn(o, far, 1 + Math.random() * 30, 1); };
    for (const { j, a, e, a2, x2, x0 } of cases) {
      if (window.__reseed) window.__reseed(SEED * 101 + j.id); // (each case from its own number: it replays alone)
      if (j.sig && !j.lead && !j.co && !j.scramble) Object.assign(j, { ph: 1 - (a.phase || 0), st: 'r', t: 0, nxt: a.phase || 0 }); // (and its own signal from one place in its cycle: red, its arm's turn next)
      g.hopTo(j.x + 60, j.y + 60, g.player.z, 'the kerb'); g.advance(3);
      const ml = L[e.m.line], out1 = e.m.end === 0 ? 1 : -1, al = L[a.line], inDir = a.end ? 1 : -1;
      // (the line ahead red throughout; the piece and the arm's last 40 m cleared of the traffic)
      const L0 = JN.light, C0 = JN.choose;
      JN.light = (arm, ex) => arm === a2 ? 'r' : L0(arm, ex);
      for (const o of cars.live) if (o.line === e.m.line || o.line === a.line || Math.hypot(o.x - j.x, o.y - j.y) < 150) away(o); // (and every car round the junction: the case from the seed alone, the load's traffic not in it)
      const pool = cars.live.filter(o => !o.bus && o.line >= 0 && o.line !== far && Math.hypot(o.x - j.x, o.y - j.y) > 150);
      // (the first lane filled from the line back, each car's turn there one that goes from the first lane, as a car on it has)
      const fill = [];
      for (let s = a2.back + 0.5; pool.length; ) {
        const o = pool.pop(), sAt = s + o.half;
        if (sAt + o.half > ml.len - e.m.back) { pool.push(o); break; }
        cars.putOn(o, e.m.line, out1 > 0 ? ml.len - sAt : sAt, out1, 0, 0);
        o.ex = x0; o.plan = x0.steps.slice(1); o.nx = x0.steps[0];
        fill.push(o); s = sAt + o.half + 1.2;
      }
      const T = pool.pop();
      if (!T || !fill.length) { JN.light = L0; out.push({ id: j.id, skip: 'no cars to stage it with' }); continue; }
      // (the car: in the second lane, 20 m from the first junction's line, sent out by this way and on from the second lane)
      JN.choose = (arm, hw, half, trip, bus, car) => car === T ? (arm === a ? e : arm === a2 ? x2 : C0(arm, hw, half, trip, bus, car)) : C0(arm, hw, half, trip, bus, car);
      const s0 = inDir > 0 ? al.len - a.back - 20 - T.half : a.back + 20 + T.half;
      cars.putOn(T, a.line, s0, inDir, 1, 4);
      T.ex = e; T.plan = e.steps.slice(1); T.nx = e.steps[0];
      let t = 0, inT = null, why = '', roomS = 0, redS = 0;
      // (its window: SECS of the time its movement may go, the junction's own red not counted, up to RED_MAX more. A fixed 25 s
      // failed a car waiting lawfully at 867's red (SEED 7): the window is the light's, then room's)
      for (; t < SECS + redS && t < SECS + RED_MAX && inT == null; t += 0.25) {
        g.advance(0.25);
        if (JN.light(a, e) && JN.light(a, e) !== 'g') redS += 0.25;
        if (T.line === e.m.line && Math.sign(T.dir) === out1) inT = t;
        else if (T.mv && T.mv.j === j && T.mv.e !== e) { why = `sent another way out, by its arm ${T.mv.e.m.i}`; break; } // (given up on this one: another way out after 5 s)
        why = T.why || '';
        if (why === 'room') roomS += 0.25;
      }
      const r = { end: [+T.x.toFixed(3), +T.y.toFixed(3), +T.v.toFixed(3)], id: j.id, arm: a.i, to: `${a2.j.id} arm ${a2.i}`, reach: +JN.reach(e).toFixed(1), filled: fill.length, inT, why, ln: T.ln, roomBy: T.roomBy && T.roomBy.ln != null ? `a car in lane ${T.roomBy.ln}${fill.includes(T.roomBy) ? ' (one put there)' : ' (of the traffic)'}, its next turn ${T.roomBy.ex ? `from lanes [${T.roomBy.ex.lanes}]` : 'not known'}${T.roomBy.line === e.m.line ? '' : `, on ${T.roomBy.line}`}` : '', roomS, redS };
      JN.light = L0; JN.choose = C0;
      for (const o of [...fill, T]) away(o);
      out.push(r);
    }
    return out;
  }, [+CASES, +SECS, RED_MAX, +(process.env.SEED || 1)]);
  let judged = 0;
  for (const o of r) {
    if (o.skip) { console.log(`  not judged: junction ${o.id}: ${o.skip}`); continue; }
    judged++;
    const ok = o.inT != null && o.roomS <= ROOM_S;
    if (!ok) bad++;
    const what = o.inT == null ? `not let in in ${SECS} s of its movement's green, ${o.redS} s of red besides (${o.why}${o.roomBy ? `, room waits on ${o.roomBy}` : ''}; it was in lane ${o.ln})` : `let in after ${o.inT} s, ${o.roomS} s of it waiting for room${o.roomS > ROOM_S ? ` (over ${ROOM_S} s: the full lane counted against it)` : ''}`;
    console.log(`${ok ? 'ok  ' : 'FAIL'} junction ${o.id} arm ${o.arm} onto the ${o.reach} m to ${o.to} (its first lane held full, ${o.filled} cars): a car in the second lane, its next turn from it, ${what}`);
  }
  if (!bad && !judged) { bad++; console.log('FAIL no way out judged: no short two-lane piece found to stage'); }
  console.log(bad ? `FAIL box_lanes (SEED=${process.env.SEED || 1})` : `ok   box_lanes: a short way out counted lane by lane where nobody changes lane on it (${judged} judged)`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
