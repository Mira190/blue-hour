// A junction lets no car into its box unless its exit holds it (issue 224's box rule, the gridlock family): a staged
// check. For each way out of junction J onto a short piece that ends at another junction's signalled line (a pair of
// close junctions, like the Scramble's 801 into 800), that next line is held at red for SECS of the world, so its queue
// fills the short piece; then no car of J's traffic may stand inside J's box behind it, nor wait in it for room there.
// Cars let into a box with no room beyond held the boxes round Shibuya 150 s (803's bus, roads' "vehicles stood 150 s").
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/box_full.js [junctions=801] [seconds=150]      (LIMIT=2: car-seconds in the box allowed a case)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, IDS = '801', SECS = '150'] = process.argv;
const LIMIT = +(process.env.LIMIT || 2);
// (and at least MIN_JUDGED pieces judged with a car come onto them under the red: a piece never empty is not judged, and
// one nobody came to tests nothing, so a list of those must not read as a pass)
const MIN_JUDGED = +(process.env.MIN_JUDGED || 1); // (two was more than the roads list gives on main: 1974's piece is never empty in two minutes, and of 800's and 803's one may see nobody come)
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:57';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  const r = await p.evaluate(async ([IDS, SECS, TRACE]) => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, out = [];
    for (const id of IDS.split(',')) {
      const j = JN.J.find(x => String(x.id) === id);
      if (!j) { out.push({ err: `no junction ${id}` }); continue; }
      const cases = [];
      for (const a of j.arms) if (a.in) for (const e of JN.exits(a)) {
        const a2 = JN.armBy(e.m.line, 1 - e.m.end);
        if (!a2 || !a2.in || !a2.j.sig || a2.j === j || JN.reach(e) > 30) continue;
        if (!cases.some(c => c.e.m.line === e.m.line && c.e.m.end === e.m.end)) cases.push({ a, e, a2 });
      }
      for (const { e, a2 } of cases) {
        // (the next line's red: whichever of its junction's phases shows that arm red, held there)
        const j2 = a2.j, keep = { ph: j2.ph, st: j2.st, t: j2.t, early: j2.early };
        j2.early = null; // (asked in a follower's early slot, its arm from the scramble shows green whatever the phase, and the case was passed over)
        let ph = null; for (const k of [0, 1, 2, 3]) { j2.ph = k; j2.st = 'g'; if (JN.light(a2) === 'r') { ph = k; break; } }
        Object.assign(j2, keep);
        if (ph == null) { out.push({ id, exit: e.m.i, skip: `no phase of ${j2.id} shows its arm ${a2.i} red` }); continue; }
        g.hopTo(j.x + 50, j.y + 50, g.player.z, 'the kerb'); g.advance(5);
        // (and the case made, not waited for: every car but a bus that comes to J by an arm with this way out takes it, so
        // the piece fills behind the red and cars keep coming to its line. Left to their own trips, on main's traffic 800's
        // and 803's pieces often saw nobody in 150 s, and the counterexample passed for want of a car)
        // (and the junctions before J's arms, three deep, send theirs toward those arms: 800's own arms carry a car a minute)
        const sameWay = (x, y) => x.m.line === y.m.line && x.m.end === y.m.end, toward = new Map();
        for (const arm of j.arms) if (arm.in && arm.line !== e.m.line) { const x = JN.exits(arm).find(x => sameWay(x, e)); if (x) toward.set(arm, x); }
        for (let depth = 0, edge = [...toward.keys()]; depth < 3 && edge.length; depth++) {
          const next = [];
          for (const j1 of JN.J) if (j1 !== j) for (const arm of j1.arms) if (arm.in && !toward.has(arm)) {
            const x = JN.exits(arm).find(x => edge.includes(JN.armBy(x.m.line, 1 - x.m.end)));
            if (x) { toward.set(arm, x); next.push(arm); }
          }
          edge = next;
        }
        let held = false, steered = 0, asked = 0; const crossed = new Set();
        // (the junctions before J sending theirs from the start, so they come while the piece empties; J's own arms only once held)
        const C0 = JN.choose; JN.choose = (arm, hw, half, trip, bus, car) => { if (arm.j === j) asked++; const x = !bus && (held || arm.j !== j) && toward.get(arm); if (x) steered++; return x || C0(arm, hw, half, trip, bus, car); };
        // (and held only once the piece is empty and nobody is let in for it: put red at once, with no amber, it caught cars a
        // green had rightly let in, two of them standing in 800's box from the first second counted on a runner)
        // (the piece's own way only: the road is two-way, and waited for empty both ways the wait ran out with cars going this way
        // already on it, and their stands were counted, 1974 on the roads list. Not empty in two minutes, the case is not judged)
        const goesOut = c => c.line === e.m.line && Math.sign(c.dir) === (e.m.end ? -1 : 1);
        let clear = false;
        for (let k = 0; k < 480; k++) { if (!g.cars.live.some(c => (c.mv && c.mv.j === j && sameWay(c.mv.e, e)) || goesOut(c))) { clear = true; break; } g.advance(0.25); }
        if (!clear) { JN.choose = C0; out.push({ id, exit: e.m.i, skip: `${id} out by its arm ${e.m.i}: the piece never empty in two minutes, not judged` }); continue; }
        // (held where the cars read it: the light that arm shows them, red throughout; its junction runs on for the others)
        const L0 = JN.light; JN.light = (arm, ex) => arm === a2 ? 'r' : L0(arm, ex); const hold = () => {}; held = true;
        let boxS = 0, came = 0, worst = '', seen = new Set(), queued = 0; const letIn = new Map();
        // (a stand judged only where the rule is at stake: a car let in behind one already on the piece, or let in for it, and
        // stood 5 s running. A car alone, mid-crossing, stopped a moment for room further on was counted at 803 on a train's
        // run, 3 car-s with nobody on the piece)
        const behindOne = new Map(), still = new Map(), onPiece = c => c.line === e.m.line && Math.sign(c.dir) === (e.m.end ? -1 : 1);
        // (a car on the piece counts going out by it: one coming the other way stood at this junction's own red is not in its box)
        const inBox = c => (c.mv && c.mv.j === j && sameWay(c.mv.e, e) && c.line !== e.m.line && (c.line !== c.mv.a.line || (c.toLine != null && c.toLine < 0))) || // (let in and over its own line)
          (c.line === e.m.line && Math.sign(c.dir) === (e.m.end ? -1 : 1) && (e.m.end ? L[c.line].len - c.s : c.s) < (e.m.back || 0) - 0.5 + c.half);
        // (and held on past SECS, up to twice that, while nobody has come onto the piece yet: about one car a case comes onto 800's
        // and 803's, and on train-4's runner neither saw one in 120 s, so no piece was judged and the floor failed)
        for (let t = 0; t < SECS || (came === 0 && t < 2 * SECS); t += 0.5) {
          hold(); g.advance(0.5); hold();
          let q = 0;
          for (const c of g.cars.live) if (c.mv && c.mv.j === j) crossed.add(c);
          for (const c of g.cars.live) if (c.mv && c.mv.j === j && sameWay(c.mv.e, e) && !behindOne.has(c)) behindOne.set(c, g.cars.live.some(o => o !== c && (onPiece(o) || (o.mv && o.mv.j === j && sameWay(o.mv.e, e) && behindOne.has(o)))));
          if (TRACE) for (const c of g.cars.live) if (c.mv && c.mv.j === j && sameWay(c.mv.e, e) && !letIn.has(c)) letIn.set(c, `let in at ${t}s from arm ${c.mv.a.i}, toLine ${c.toLine != null ? (+c.toLine).toFixed(1) : '-'}, v ${(c.v || 0).toFixed(1)}; the exit then ${g.cars.live.filter(o => o.line === e.m.line).map(o => `${(e.m.end ? L[o.line].len - o.s : o.s).toFixed(1)} v${(o.v || 0).toFixed(1)}`).join(' ') || 'empty'}; in the box for it ${j.active.filter(x => x.c !== c && (x.m & 15) === e.m.i).length}${c.overWhy ? '; over its line: ' + c.overWhy : ''}${c.ex2 ? '; crossed with ' + c.ex2.a.j.id : ''}`);
          for (const c of g.cars.live) {
            if (c.line === e.m.line && Math.sign(c.dir) === (e.m.end ? -1 : 1)) { q++; if (!seen.has(c)) { seen.add(c); came++; } }
            const st = (c.v || 0) < 0.3 && inBox(c) && t > 20 ? (still.get(c) || 0) + 0.5 : 0; still.set(c, st);
            if (st >= 5 && behindOne.get(c) !== false) { boxS += st === 5 ? 5 : 0.5; if (!worst) worst = `${t}s a ${c.bus ? 'bus' : 'car'} at ${c.x.toFixed(1)},${c.y.toFixed(1)} why ${c.why}${c.front ? ` behind one ${c.front.why}` : ''}${TRACE ? ` [half ${c.half.toFixed(1)} ln ${c.ln} line ${c.line === e.m.line ? 'the exit at ' + (e.m.end ? L[c.line].len - c.s : c.s).toFixed(1) + ' (back ' + (e.m.back || 0).toFixed(1) + ')' : c.line === (c.mv && c.mv.a.line) ? 'its own, toLine ' + (+c.toLine).toFixed(1) : 'in the box'}; mv ${c.mv ? c.mv.a.i + '>' + c.mv.e.m.i : '-'}; front ${c.front ? `${c.front.line === e.m.line ? 'on the exit at ' + (e.m.end ? L[c.front.line].len - c.front.s : c.front.s).toFixed(1) : 'elsewhere'} ln ${c.front.ln} half ${c.front.half.toFixed(1)}` : '-'}; ${letIn.get(c) || 'not seen let in'}; on the exit then ${g.cars.live.filter(o => o.line === e.m.line).map(o => `${(e.m.end ? L[o.line].len - o.s : o.s).toFixed(1)}/${o.dir}/ln${o.ln}`).join(' ')}]` : ''}`; }
          }
          queued = Math.max(queued, q);
        }
        JN.light = L0; JN.choose = C0;
        out.push({ id, from: e.m.i, to: `${j2.id} arm ${a2.i}`, reach: +JN.reach(e).toFixed(1), came, queued, boxS, worst, steered, asked, crossed: crossed.size, live: g.cars.live.length });
        g.advance(30); // (the held line let go: the queue away before the next case)
      }
    }
    return out;
  }, [IDS, +SECS, !!process.env.TRACE]);
  let judged = 0;
  for (const o of r) {
    if (o.err || o.skip) { console.log(`  not judged: ${o.err || o.skip}`); continue; }
    if (o.came > 0) judged++;
    const ok = o.boxS <= LIMIT;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} junction ${o.id} out by its arm ${o.from} (${o.reach} m to ${o.to}, held red): ${o.queued} at most on the piece, ${o.came} came (${o.crossed} crossed ${o.id}, ${o.steered} of ${o.asked} asked sent this way, ${o.live} cars live); ${o.boxS} car-s stood in ${o.id}'s box${o.worst ? ' (first: ' + o.worst + ')' : ''}`);
  }
  if (!bad && judged < MIN_JUDGED) { bad++; console.log(`FAIL only ${judged} piece(s) judged with a car come onto them under the red (${MIN_JUDGED} at least)`); }
  console.log(bad ? 'FAIL' : `ok   no car let into a box its exit could not hold (${judged} pieces judged with cars come onto them)`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
