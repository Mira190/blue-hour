// The next place on a way out is the longest waiting's, across two close junctions too (actors.js theirs, L68), staged at
// 109's fork. A car stands at the line of 804, 9 m short of the fork (803) and crossed with it, bound for the 7.6 m to 800;
// 803's arm 2 is kept full of cars bound there too, under the same green. The lights run as they do. Once it has stood
// CLAIM s at its line and waits for room, none of those that came to theirs after it is let in before it. With no claim
// beyond the second junction up to 7 went first, and it stood 35 s of its greens for room (December 2026).
//   xvfb-run -a node tools/next_place.js [plays=8] [greens=4]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, PLAYS = '8', GREENS = '4'] = process.argv;
const CLAIM = 15; // (s at its line before its claim holds the others back, actors.js theirs)
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  const r = await p.evaluate(([PLAYS, GREENS, TRACE, CLAIM]) => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, cars = g.cars, out = [], pt = {};
    const by = id => JN.J.find(j => j.id === id), fork = by(803), near = by(804), next = by(800);
    const a = near.arms.find(q => q.i === 1), e = JN.exits(a)[0], a1 = JN.armAt(e.m.line, 1 - e.m.end), a2 = fork.arms.find(q => q.i === 2);
    const way = arm => JN.exits(arm).find(x => (JN.armAt(x.m.line, 1 - x.m.end) || {}).j === next), e1 = way(a1), e2 = way(a2);
    if (!e1 || !e2 || e1.m !== e2.m || a1.j !== fork) return [{ skip: 'the fork is not laid out as this stages it' }];
    const far = L.findIndex((q, i) => !q.by && !q.bw && q.len > 40 && (g.roadNet.at(i, 1, pt), Math.hypot(pt.x - fork.x, pt.y - fork.y) > 500));
    g.hopTo(fork.x + 60, fork.y + 60, g.player.z, 'the kerb'); g.advance(5);
    const C0 = JN.choose;
    for (let play = 0; play < PLAYS; play++) {
      let T = null;
      JN.choose = (arm, hw, half, trip, bus, car) => (car === T && arm === a ? e : car === T && arm === a1 ? e1 : arm === a2 ? e2 : C0(arm, hw, half, trip, bus, car));
      const put = (c, arm, gap) => { const l = L[arm.line], d = arm.end ? 1 : -1, sL = d > 0 ? l.len - arm.back : arm.back; cars.putOn(c, arm.line, sL - d * (c.half + gap), d, 0, 0); return c; };
      const spare = () => cars.live.filter(o => !o.bus && o !== T && o.line >= 0 && !o.mv && !o.mv0 && ![a.line, a2.line, e.m.line, e1.m.line].includes(o.line) && Math.hypot(o.x - fork.x, o.y - fork.y) > 90);
      for (const o of cars.live) if ([a.line, a2.line, e.m.line].includes(o.line)) cars.putOn(o, far, 1 + (play * 7 + cars.C.indexOf(o)) % 30, 1);
      // (from the end of a green: the first counted is a whole one)
      for (let t = 0; t < 130 && JN.light(a1, e1) === 'g'; t += 0.25) g.advance(0.25);
      T = put(spare().sort((u, w) => w.half - u.half)[play], a, 0.6); // (a long one: a short one goes on to 803's own line)
      let greens = 0, was = false, went = null, others = 0, jumped = 0, roomT = 0, t = 0; let off = null, stood = 0, wasL = a.line, revd = false; const re0 = T.reroutes || 0, seen = new Set(), why = {}, came = new Map();
      for (; t < 300 && went == null && greens <= GREENS; t += 0.25) {
        const on2 = cars.live.filter(o => o.line === a2.line && o.dir === (a2.end ? 1 : -1)).sort((u, w) => (a2.end ? w.s - u.s : u.s - w.s)), q = on2.filter(o => !o.mv), last = on2[on2.length - 1]; // (one let in is on the piece yet: none is put ahead of it)
        // (arm 2 kept with three waiting: one more behind the last as one goes)
        if (q.length < 3) { const l = L[a2.line], back = last ? Math.max(0.6, (a2.end ? l.len - last.s : last.s) - a2.back + last.half + 1.2) : 0.6, c = spare()[0]; if (c && back + 2 * c.half < l.len - a2.back - 1) put(c, a2, back); }
        if (q[0] && (q[0].v || 0) < 0.6 && q[0].toLine - q[0].half < 2.5) { if (!came.has(q[0])) came.set(q[0], t); } // (since when the head of arm 2 has stood at its line)
        // (for room beyond the fork: with a short car stood between the two junctions it waits for that one, and the others go lawfully)
        roomT = T.why === 'room' && (T.v || 0) < 0.6 && !cars.live.some(o => o.line === e.m.line && o !== T) ? roomT + 0.25 : 0;
        T.idle = 0; T.still = Math.min(T.still || 0, 40); // (a car long still, far from the camera, is taken off the street and put elsewhere, actors.js: this one is watched)
        g.advance(0.25);
        const on = JN.light(a1, e1) === 'g';
        if (on && !was) greens++;
        was = on;
        if (on) { why[T.why || 'goes'] = (why[T.why || 'goes'] || 0) + 0.25; for (const o of fork.active) if (o.k === a2.i && !seen.has(o.c)) { seen.add(o.c); others++; if (t - stood > CLAIM + 1 && roomT > 1.5 && !(came.get(o.c) < stood + 1)) jumped++; } }
        if (T.mv && T.mv.j === fork) went = greens;
        else if (T.line !== a.line && T.line !== e.m.line) { off = `it went another way, onto ${T.line} from ${wasL}${T.reroutes > re0 ? ', sent there after 5 s with no room' : ''}${revd ? ', having backed out' : ''}, after ${t} s`; break; }
        if (T.line !== wasL) stood = t; // (gone on to the fork's own line: its wait there is a new one, as the rule counts it)
        wasL = T.line; if (T.rev) revd = true;
        if (TRACE && on && (t * 4) % 8 === 0) out.push({ note: `${t} s green ${greens}: ${T.why} v ${T.v.toFixed(1)} toLine ${(T.toLine - T.half).toFixed(1)}; on the way out ${cars.live.filter(o => o.line === e1.m.line).length}; claim ${e1.m.rwC ? cars.C.indexOf(e1.m.rwC) + (e1.m.rwC === T ? ' (its)' : '') : '-'}` });
      }
      // (the game may end a play another way, as a driver gives up on a way out: such a play says nothing of whose turn it was,
      // but what was out of turn before it left still is)
      if (off && !jumped) { out.push({ away: off }); continue; }
      out.push({ went, t, others, jumped, why, off });
    }
    JN.choose = C0;
    return out;
  }, [+PLAYS, +GREENS, !!process.env.TRACE, CLAIM]);
  let judged = 0;
  for (const o of r) {
    if (o.note) { console.log('  ' + o.note); continue; }
    if (o.away) { console.log(`  not judged: ${o.away}`); continue; }
    if (o.skip) { bad++; console.log(`FAIL next_place: not staged: ${o.skip}`); continue; }
    judged++;
    const ok = (o.went != null || o.off) && !o.jumped, held = Object.entries(o.why).map(([k, v]) => `${k} ${v} s`).join(', ');
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} the car at 804's line ${o.went != null ? `went in green ${o.went}, ${o.t} s from its coming` : `stood through ${GREENS} greens, ${o.t} s`}, ${o.others} from the fork's other arm before it, ${o.jumped} of them out of turn (its greens: ${held})`);
  }
  if (judged < +PLAYS / 2) { bad++; console.log(`FAIL next_place: ${judged} of ${PLAYS} plays judged, half at least`); }
  console.log(bad ? 'FAIL next_place' : `ok   next_place: the longest waiting has the next place on a way out, across two close junctions too (${judged} plays)`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
