// A follower's side road gets its turn into its scramble (junctions.js follow: the early slot). A junction run from a
// scramble beside it (800 from 803, on 801's cycle) gave its side roads their turn only in the scramble's walk, when the
// scramble's arm on the road they share is red: a car a cycle got onto the 7.6 m from 800 to 803 and waited there, the
// next a whole cycle more, and the walk's drive from 477,-726 ran over its limit in a third of its plays. Staged: for each
// such side road, two cars put before its line, bound onto the shared road and through the scramble; each must be through
// the scramble's line within two of its cycles. And the scramble's own plan is not touched: its walk (phase 3) runs its
// full time, to the second, with the slot and without (the story's beats are timed on it), and its other turns' mean
// times are reported both ways.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/follow_slot.js [seconds without and with the slot=360]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, SECS = '360'] = process.argv;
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
  const r = await p.evaluate(async SECS => {
    const g = window.__game, JN = g.junctions, L = g.roadNet.L, cars = g.cars;
    const sides = [];
    for (const j of JN.J) if (j.sig && j.lead) for (const a of j.arms) {
      if (!a.in || a.phase === j.leadPh) continue;
      const into = JN.exits(a).find(e => e.m === j.leadIn);
      if (into && L[a.line].len > 30) sides.push({ j, a, into });
    }
    if (!sides.length) return { err: 'no follower side road with a turn into its scramble' };
    const leaders = [...new Set(sides.map(s => s.j.lead))];
    const S0 = leaders[0], watch = JN.J.filter(j => j.scramble); // (every scramble: the story's beats are timed on them)
    // (the leaders' phases, as they change: [phase, state, seconds])
    const track = () => { const T = new Map(watch.map(S => [S, { ph: S.ph, st: S.st, t0: 0, runs: [] }])); return T; };
    const step = (T, now) => { for (const [S, X] of T) if (S.ph !== X.ph || S.st !== X.st) { X.runs.push([X.ph, X.st, +(now - X.t0).toFixed(2)]); X.ph = S.ph; X.st = S.st; X.t0 = now; } };
    const sum = T => { const o = {}; for (const [S, X] of T) { const by = {}; for (const [ph, st, d] of X.runs.slice(1)) { const k = ph + st; (by[k] = by[k] || []).push(d); } o[S.id] = by; } return o; };
    const far = L.findIndex((q, i) => !q.by && !q.bw && q.len > 40 && (g.roadNet.at(i, 1, {}), true) && Math.hypot((g.roadNet.at(i, 1, {}).x) - S0.x, g.roadNet.at(i, 1, {}).y - S0.y) > 500);
    const out = { sides: [], plan: {} };
    for (const on of [false, true]) {
      JN.setEarly(on);
      g.hopTo(S0.x + 40, S0.y + 40, g.player.z, 'the kerb'); g.advance(5);
      const T = track();
      const fol = [...new Set(sides.map(x => x.j))], lost = new Map(), drainHeld = new Map(), walks0 = S0.walks || 0;
      let now = 0;
      // (the side roads' cases, staged at the start of the run with the slot)
      const staged = [];
      if (on) for (const { j, a, into } of sides) {
        const al = L[a.line], dir = a.end ? 1 : -1;
        for (const o of cars.live) if (o.line === a.line) cars.putOn(o, far, 1 + Math.random() * 30, 1);
        const pool = cars.live.filter(o => !o.bus && o.line >= 0 && o.line !== far && Math.hypot(o.x - j.x, o.y - j.y) > 150).slice(0, 2);
        pool.forEach((c, k) => {
          const s = dir > 0 ? al.len - a.back - 3 - c.half - k * 8 : a.back + 3 + c.half + k * 8;
          cars.putOn(c, a.line, s, dir, (into.lanes || [0])[0], 0);
          c.ex = into; c.plan = into.steps.slice(1); c.nx = into.steps[0];
          staged.push({ c, j, a, into, at: null });
        });
      }
      const C0 = JN.choose;
      JN.choose = (arm, hw, half, trip, bus, car) => { const S = staged.find(x => x.c === car); return S && arm === S.a ? S.into : C0(arm, hw, half, trip, bus, car); };
      for (; now < SECS; now += 0.5) {
        g.advance(0.5); step(T, now);
        if (on) for (const j of fol) if (j.early) lost.set(j, (lost.get(j) || 0) + 0.5); // (the shared road's straight-through held for the slot, its amber and all-red)
        if (on) for (const j of fol) if (j.early && JN.light(j.leadIn) !== 'g') drainHeld.set(j, (drainHeld.get(j) || 0) + 0.5); // (its arm from the scramble held in the slot: the short road toward it does not drain)
        for (const S of staged) if (S.at == null) {
          const c = S.c, ln = c.line;
          if (ln >= 0 && ln !== S.a.line && ln !== S.into.m.line && !(c.mv && (c.mv.j === S.j || c.mv.j === S.j.lead) && JN.inner(ln))) {
            // (past the scramble's line: on a piece beyond it, not the side road nor the road they share)
            if (!(c.mv && c.mv.j === S.j) && Math.hypot(c.x - S.j.lead.x, c.y - S.j.lead.y) < 90) S.at = now; // (and near it: not taken off the street and made elsewhere)
          }
        }
      }
      JN.choose = C0;
      out.plan[on ? 'with' : 'without'] = sum(T);
      if (on) { const cyc = Math.max(1, (T.get(S0).runs.filter(r => r[0] === 3 && r[1] === 'g').length)); out.lost = fol.map(j => ({ j: j.id, s: lost.get(j) || 0, perCycle: +((lost.get(j) || 0) / cyc).toFixed(1), cycles: cyc, drainHeld: drainHeld.get(j) || 0 })); }
      if (on) for (const S of staged) out.sides.push({ j: S.j.id, arm: S.a.i, lead: S.j.lead.id, cycle: S.j.lead.cycle || (S.j.lead.co && S.j.lead.co.cycle) || 113, at: S.at });
      out.walk = Object.fromEntries(watch.map(S => [S.id, S.green && S.green[3]]));
    }
    JN.setEarly(true);
    // and with the scramble's turns cut short, 7 s each, as they are when its own arms stand empty: each side road, a car
    // kept waiting at its line for the turn onto the shared road, has its green within the cycle all the same
    out.short = [];
    {
      const at = sides.map(x => ({ ...x, worst: 0, greens: 0, was: null })), upd = cars.update;
      cars.update = function () { const S = S0.co || S0; if (S.st === 'g' && S.ph < 2 && S.cut == null && S.t >= 7) S.cut = S.t; return upd.apply(this, arguments); };
      const C1 = JN.choose, mine = new Map();
      JN.choose = (arm, hw, half, trip, bus, car) => { const x = mine.get(car); return x && arm === x.a ? x.into : C1(arm, hw, half, trip, bus, car); };
      const turns = [], S1 = S0.co || S0; let ph = S1.ph, t0 = 0;
      for (let now = 0; now < 300; now += 0.5) {
        for (const x of at) {
          if (cars.live.some(c => c.line === x.a.line && c.dir === (x.a.end ? 1 : -1) && c.toLine != null && c.toLine - c.half < 6)) continue;
          const c = cars.live.find(o => !o.bus && o.line >= 0 && !mine.has(o) && !o.park && Math.hypot(o.x - x.j.x, o.y - x.j.y) > 150), al = L[x.a.line], dir = x.a.end ? 1 : -1;
          if (!c) continue;
          cars.putOn(c, x.a.line, dir > 0 ? al.len - x.a.back - 3 - c.half : x.a.back + 3 + c.half, dir, (x.into.lanes || [0])[0], 0);
          c.ex = x.into; c.plan = x.into.steps.slice(1); c.nx = x.into.steps[0]; mine.set(c, x);
        }
        g.advance(0.5);
        if (S1.ph !== ph) { turns.push([ph, +(now - t0).toFixed(1)]); ph = S1.ph; t0 = now; }
        if (now > 5) for (const x of at) { x.worst = Math.max(x.worst, x.a.redQ || 0); const l = JN.light(x.a, x.into); if (l === 'g' && x.was !== 'g') x.greens++; x.was = l; }
      }
      cars.update = upd; JN.choose = C1;
      for (const x of at) out.short.push({ j: x.j.id, arm: x.a.i, worst: +x.worst.toFixed(1), greens: x.greens, cycle: x.j.lead.cycle || (x.j.lead.co && x.j.lead.co.cycle) || 113, turns: turns.slice(0, 9), green: [x.j.lead.green[0], x.j.lead.green[1]].map(v => +(+v).toFixed(0)) });
    }
    return out;
  }, +SECS);
  if (r.err) { console.log(`FAIL follow_slot: ${r.err}`); process.exit(1); }
  for (const s of r.sides) {
    const lim = 2 * s.cycle, ok = s.at != null && s.at <= lim;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} junction ${s.j} arm ${s.arm}, a car turning onto the road it shares with ${s.lead}, toward it: ${s.at == null ? `not through ${s.lead}'s line in ${SECS} s` : `through ${s.lead}'s line after ${s.at} s`} (limit two of ${s.lead}'s cycles, ${lim} s)`);
  }
  for (const s of r.short) {
    const ok = s.worst <= s.cycle + 10;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} junction ${s.j} arm ${s.arm}, its scramble's turns cut short: red ${s.worst} s at most with a car at its line, ${s.greens} greens in 300 s (limit its cycle and 10 s, ${s.cycle + 10}); its scramble's own share a turn ${s.green.join(' and ')} s; the turns as they ran: ${s.turns.map(q => q.join(':')).join(' ')}`);
  }
  // (the leaders' plans: the walk to the second both ways; the other turns' means reported)
  const mean = a => a && a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : null;
  for (const id of Object.keys(r.plan.with)) {
    const W0 = (r.plan.without[id] || {})['3g'] || [], W1 = (r.plan.with[id] || {})['3g'] || [], want = r.walk[id];
    const off = [...W0, ...W1].filter(d => want && Math.abs(d - want) > 1);
    if (off.length) { bad++; console.log(`FAIL scramble ${id}'s walk ran ${JSON.stringify(off)} s, not its ${want} s`); }
    const keys = [...new Set([...Object.keys(r.plan.with[id] || {}), ...Object.keys(r.plan.without[id] || {})])].sort();
    console.log(`  scramble ${id}, mean seconds by turn (phase, state), without the slot / with it: ${keys.map(k => `${k} ${mean((r.plan.without[id] || {})[k])}/${mean((r.plan.with[id] || {})[k])}`).join(', ')}; its walk ${want} s, ran ${W0.length + W1.length} times`);
  }
  for (const x of r.lost || []) console.log(`  junction ${x.j}: the road it shares held ${x.s} s for the side roads' early slot in ${x.cycles} cycles, ${x.perCycle} s a cycle`);
  for (const x of r.lost || []) if (x.drainHeld > 0) { bad++; console.log(`FAIL junction ${x.j}: its arm from its scramble held ${x.drainHeld} s in its early slot: the short road toward it does not drain, and the scramble's ways onto it wait for room (804's queue stood 150 s on the train, ad78386a)`); }
  console.log(bad ? 'FAIL follow_slot' : 'ok   follow_slot: a follower\'s side road gets through its turn into its scramble, and the scramble keeps its plan');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
