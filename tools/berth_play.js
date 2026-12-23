// The buses' layover in a terminal's pool (pipeline/bus_ways.py berths, junctions.js choose, actors.js; December 2026):
// the street played at the west exit's pool without the story, MIN minutes of the world. Fails where no bus stands in a
// berth, where one stands with a corner outside the pool's painted outline (cities/shibuya/terminal_paint.json, as the
// hero level paints it) by more than OVER m, where two buses are in one berth at once, or where a bus stands on a minute after its layover.
// And, after the watch, each berth driven into with a bus standing in the others: where the one driven in does not stand
// its layover inside 90 s, or stands with a corner over the paint by more than OVER m.
// And where, after the world has run AWAY s with the player 150 m off, the player comes to the pool and finds under
// OCC of its berths with a bus in them. (Not the average over the watch: none of its buses drives in while it is
// watched from 28 m, the 125 m nothing is made within keeping arrivals to the junctions south of Mark City, where
// one waited four minutes; so the average is the luck of how long the two made there before stand, 39 to 68 % in the
// plays of December 2026. It is reported, not held.)
//   xvfb-run -a node tools/berth_play.js shibuya [minutes=6] [away=180]      (GAME_TIME=17:20: its nine minutes inside an hour)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, city = 'shibuya', MIN = '6', AWAY = 180] = process.argv;

const OVER = 0.5;  // (m: a corner over the painted line by this much at most, a bus standing up to the line)
const OCC = 0.5;   // (the share of the berths with a bus in them when the player comes to the pool, at least)
// the pool's outline as pipeline/traced.py curve rounds it (Chaikin, three times), closed across its foot
const T = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'cities', city, 'terminal_paint.json'), 'utf8'));
let co = T.loop.map(q => q.slice(0, 2));
for (let k = 0; k < 3; k++) { const q = [co[0]]; for (let i = 0; i + 1 < co.length; i++) { const [a, b] = [co[i], co[i + 1]]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(co[co.length - 1]); co = q; }
const at = co.reduce((s, q) => [s[0] + q[0] / co.length, s[1] + q[1] / co.length], [0, 0]);

(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:20'; // (not across an hour: the traffic is made again at one, every bus with it)
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 400)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, city);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars', null, { timeout: 400000 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p, { asIs: true });
  const n = await p.evaluate(([at, poly, AWAY]) => {
    // (first 150 m off by the east exit and facing away from the pool, AWAY s of the world while it is out of sight and
    // past the 125 m nearer than which no vehicle is made; then on the pavement by Hachiko, facing it: not in it, where a
    // bus waits for the player in its way. As a player comes to it: put there, not hopped, for a hop makes the traffic again)
    const g = window.__game, floor = (x, y) => { const t0 = g.nav.terrain ? g.nav.terrain(x, y) : 0, f = g.nav.floorAt(x, y, t0 + 1.5); return f ? f.z : t0; };
    const face = h => { g.player.h = h; g.player.speed = 0; g.cam.yaw = h; g.cam.snap = true; };
    g.hopTo(at[0] + 150, at[1] - 10, floor(at[0] + 150, at[1] - 10), 'here', { yaw: Math.PI / 2 });
    for (let t = 0; t < 10 && (g.arriving() || g.cine.active); t += 0.25) g.advance(0.25);
    face(Math.PI / 2);
    for (let k = 0; k < 30 * AWAY; k++) { g.frame(1 / 30); if (k % 30 === 0) g.cam.yaw = Math.PI / 2; }
    Object.assign(g.player, { x: at[0] + 28, y: at[1], z: floor(at[0] + 28, at[1]) });
    face(-Math.PI / 2);
    for (let k = 0; k < 30; k++) g.frame(1 / 30);
    const L = g.roadNet.L, berths = [];
    L.forEach((l, i) => { if (l.by) berths.push(i); });
    window.__bp = { poly, berths, frames: 0, edge: null, inside: null, stood: new Map(), out: [], two: [], stuck: [], seen: new Set(), l0: g.cars.layovers || 0 };
    return berths.length;
  }, [at, co, AWAY]);
  if (!n) { console.log('FAIL berth_play: no berth in the road graph (pipeline/bus_ways.py by)'); await b.close(); process.exit(1); }
  // (staged first: a berth held for a bus that no longer goes to it is free, one held for a bus that has it in its way
  // ahead is not. junctions.js berthFree; a hold kept by car.berth alone stayed with a bus sent elsewhere by actors.js
  // busKeeps, and the berth stood empty and taken: December 2026)
  const lapse = await p.evaluate(() => {
    const g = window.__game, J = g.junctions, W = window.__bp, B = W.berths[0];
    const buses = g.cars.live.filter(q => q.bus && q.line >= 0 && q.line !== B);
    if (buses.length < 2) return { skip: 'fewer than two buses' };
    const [c, d] = buses, keep = { berth: c.berth, ex: c.ex, exA: c.exA, ex2: c.ex2, plan: c.plan };
    J.holdBerth(B, c); c.berth = B;
    c.ex = { m: { line: B } }; c.exA = c.ex2 = null; c.plan = null;
    const bound = J.berthFree(B, d);                          // (its exit the berth: held)
    c.ex = null;
    const gone = J.berthFree(B, d);                           // (sent elsewhere: free)
    Object.assign(c, keep); J.holdBerth(B, d); d.berth = null; // (the hold given to one not bound for it: lapses at once)
    return { bound, gone };
  });
  // (where a bus stands its layover, behind the line of the junction at the berth's end: past it, the bus is in that
  // junction's box for minutes and every arm gives way to it; issue 328 item 8, junctions.js)
  const over = await p.evaluate(() => {
    const g = window.__game, L = g.roadNet.L, out = [];
    for (const i of window.__bp.berths) {
      const l = L[i], nose = l.len - (l.bs || l.len - 3);
      for (const e of [0, 1]) { const a = g.junctions.armAt(i, e); if (a && a.in && a.back > nose - 0.2) out.push(`berth ${i}: a bus stands its layover with its nose ${nose.toFixed(1)} m from the end, past junction ${a.j.id} arm ${a.i}'s line ${a.back.toFixed(1)} m from it: in its box, every arm giving way`); }
    }
    return out;
  });
  if (over.length) { for (const o of over) console.log(`FAIL berth_play: ${o}`); await b.close(); process.exit(1); }
  console.log(`ok   berth_play: every berth's bus stands its layover behind the line of the junction at its end`);
  if (lapse.skip) console.log(`note berth_play: the hold's lapse not staged (${lapse.skip})`);
  else if (lapse.bound || !lapse.gone) { console.log(`FAIL berth_play: a berth's hold ${lapse.bound ? 'let go by a bus still bound for it' : 'kept by a bus sent elsewhere'} (junctions.js berthFree)`); await b.close(); process.exit(1); }
  else console.log('ok   berth_play: a berth held for a bus bound for it is taken, and free once that bus is sent elsewhere');
  const steps = Math.round(+MIN * 60 * 30), chunk = 30 * 20;
  for (let s = 0; s < steps; s += chunk) {
    const r = await p.evaluate(([k, OVER]) => {
      const g = window.__game, W = window.__bp;
      const edge = (x, y) => { let m = Infinity; const P = W.poly; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ax = P[j][0], ay = P[j][1], bx = P[i][0] - ax, by = P[i][1] - ay, t = Math.max(0, Math.min(1, ((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1))); m = Math.min(m, Math.hypot(x - ax - bx * t, y - ay - by * t)); } return m; };
      const inside = (x, y) => { let c = false; const P = W.poly; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
      W.edge = edge; W.inside = inside;
      for (let f = 0; f < k; f++) {
        g.frame(1 / 30); W.frames++;
        if (W.frames % 15) continue;
        const on = new Map();
        W.occ = W.occ || 0; W.samples = (W.samples || 0) + 1;
        const first = W.samples === 1;
        for (const c of g.cars.live) {
          if (!c.bus || c.line < 0 || W.berths.indexOf(c.line) < 0) continue;
          const id = g.cars.C.indexOf(c);
          on.set(c.line, (on.get(c.line) || []).concat(id));
          if (c.dwell > 0 && c.berthStood === c.line) {
            if (!W.stood.has(id)) W.stood.set(id, { t: W.frames / 30, line: c.line, left: false });
            // (its four corners, from its middle along its heading: half its length, and its width's half, 1.25 m)
            const fx = Math.sin(c.h), fy = Math.cos(c.h), hl = c.half, hw = 1.25;
            for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
              const x = c.x + fx * hl * a - fy * hw * b, y = c.y + fy * hl * a + fx * hw * b;
              if (!inside(x, y) && edge(x, y) > OVER && W.out.length < 6) { W.out.push([id, +x.toFixed(1), +y.toFixed(1), +edge(x, y).toFixed(2)]); break; }
            }
          }
        }
        for (const [line, ids] of on) if (ids.length > 1 && W.two.length < 6) W.two.push([line, ids]);
        W.occ += on.size / W.berths.length;   // (the share of the berths with a bus in them, sampled)
        if (first) W.occ0 = on.size / W.berths.length;   // (as the player comes to it)
        // (a bus whose layover is over and stands on yet: its time out, a minute and more, and still in the berth)
        for (const [id, st] of W.stood) { const c = g.cars.C[id]; if (!st.left && (!c || c.line !== st.line)) st.left = true; else if (!st.left) { if (c.dwell > 0) st.over = null; else if (st.over == null) st.over = W.frames / 30; } }
      }
      const stood = [...W.stood.values()];
      return { t: W.frames / 30, stood: stood.length, left: stood.filter(q => q.left).length, occ0: W.occ0 ?? 0, held: stood.filter(q => !q.left && q.over != null && W.frames / 30 - q.over > 60).length, out: W.out.length, two: W.two.length, lay: (g.cars.layovers || 0) - W.l0, occ: W.samples ? W.occ / W.samples : 0 };
    }, [Math.min(chunk, steps - s), OVER]);
    console.log(`${r.t.toFixed(0)} s: ${r.stood} buses stood in a berth (${r.lay} layovers), ${r.left} came out again, the berths ${(r.occ0 * 100).toFixed(0)} % full as you came, ${(r.occ * 100).toFixed(0)} % over the watch; outside the paint ${r.out}, two in one berth ${r.two}`);
    if (s + chunk >= steps) {
      const W = await p.evaluate(() => ({ out: window.__bp.out, two: window.__bp.two }));
      const bad = [];
      // (and each berth driven into, staged, not left to the arrivals' chance: a bus put at the berth's start as it comes
      // off the pool's head, sent to the berth, until it stands; its body then inside the paint. A bus made in a berth is
      // placed straight on its line, and one that drove in was drawn with its rear still trailing the swing's turn, half
      // a radian off and 1.9 m over the paint (actors.js trail; step-times' run 49185304888, December 2026))
      for (const B of await p.evaluate(() => window.__bp.berths)) {
        await p.evaluate(B => {
          const g = window.__game, cars = g.cars, L = g.roadNet.L, W = window.__bp, l = L[B], pt = {};
          for (const o of cars.live) if (o.bus && o.line === B) { // (whoever stands in it now: off, far from the pool)
            const far = L.findIndex((q, i) => !q.by && !q.bw && q.len > 30 && (g.roadNet.at(i, 1, pt), Math.hypot(pt.x - W.poly[0][0], pt.y - W.poly[0][1]) > 400));
            o.berth = o.berthStood = null; o.dwell = 0; cars.putOn(o, far, 1, 1);
          }
          // (every other berth with a bus standing its layover in it: the hard case, coming in beside one)
          const free = () => cars.live.find(o => o.bus && o.line >= 0 && !L[o.line].by && !L[o.line].bw && !(o.dwell > 0));
          for (const O of W.berths) {
            if (O === B || cars.live.some(o => o.bus && o.line === O && o.dwell > 0 && o.berthStood === O)) continue;
            const d = free(); if (!d) continue;
            cars.putOn(d, O, Math.max(d.half + 0.5, (L[O].bs || L[O].len - 3) - d.half), 1);
            g.junctions.holdBerth(O, d); d.berth = d.berthStood = O; d.dwell = 200; d.bl = -1;
          }
          const c = free();
          if (!c) { W.drive = { B, none: true }; return; }
          cars.putOn(c, B, 0.5, 1, 0, 4);
          g.junctions.holdBerth(B, c); c.berth = B; c.berthStood = null; c.dwell = 0; c.bl = -1;
          W.drive = { B, c, t: 0, len: l.len };
        }, B);
        let r2 = null;
        for (let k = 0; k < 6 && !r2; k++) r2 = await p.evaluate(() => {
          const g = window.__game, W = window.__bp, D = W.drive;
          if (D.none) return { none: true };
          const c = D.c;
          for (let f = 0; f < 30 * 15; f++) {
            g.frame(1 / 30); D.t += 1 / 30;
            if (Math.round(D.t * 30) % 30 === 0) (D.tr = D.tr || []).push([Math.round(D.t), c.line, +c.s.toFixed(1), +c.v.toFixed(1), c.why || '', c.heldBy ?? '', c.front && c.front.x != null ? [c.front.line, +c.front.s.toFixed(1), +c.front.x.toFixed(1), +c.front.y.toFixed(1), +c.front.h.toFixed(2), c.front.bus ? 'bus' : 'car', +(c.front.dwell || 0).toFixed(0)] : null]);
            if (c.line !== D.B && D.t > 2) return { B: D.B, gone: c.line, t: D.t, tr: D.tr.slice(-8) };
            if (c.dwell > 0 && c.berthStood === D.B) {
              for (let k = 0; k < 30; k++) g.frame(1 / 30);
              const fx = Math.sin(c.h), fy = Math.cos(c.h), hl = c.half, hw = 1.25;
              let worst = 0, at = null;
              for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
                const x = c.x + fx * hl * a - fy * hw * b, y = c.y + fy * hl * a + fx * hw * b;
                const e = W.inside(x, y) ? 0 : W.edge(x, y);
                if (e > worst) { worst = e; at = [+x.toFixed(1), +y.toFixed(1)]; }
              }
              return { B: D.B, t: D.t, waits: D.tr.filter(q => q[3] < 0.3).length, worst, at, pose: [+c.x.toFixed(2), +c.y.toFixed(2), +c.h.toFixed(3), +c.s.toFixed(2)] };
            }
          }
          return null;
        });
        if (!r2) r2 = { B, stuck: true };
        console.log(`driven into berth ${B}: ${JSON.stringify(r2)}`);
        if (r2.none) { bad.push('no bus to drive into a berth'); break; }
        if (r2.stuck || r2.gone != null) bad.push(`a bus driven into berth ${B} did not stand its layover in it (${r2.stuck ? 'not in 90 s' : `went on to ${r2.gone}`})`);
        else if (r2.worst > OVER) bad.push(`a bus driven into berth ${B} stands with a corner ${r2.worst.toFixed(2)} m outside the pool's paint at ${JSON.stringify(r2.at)} (its middle and heading ${JSON.stringify(r2.pose)})`);
      }
      // (last, for it takes buses from where they are: a bus put on a street from anywhere stands for nothing it stood for there: one taken out of its berth for the ring
      // stood its layover out in the road, 187 s in the way through 800 and 803, and 20 vehicles behind it. And one at its stop
      // short of a line asks for no way across until it goes, where the same bus with no stop to stand has it at once. L66)
      const left = await p.evaluate(() => {
        const g = window.__game, cars = g.cars, J = g.junctions, L = g.roadNet.L, W = window.__bp, out = [], per = {};
        for (const c of cars.live.filter(q => q.bus && q.line >= 0).slice(0, 3)) {
          Object.assign(c, { dwell: 300, deliver: true, backoff: 9, boxT: 9, postPass: 9 });
          cars.take(c);
          for (let t = 0; t < 20 && c.line < 0; t += 0.1) g.advance(0.1);
          if (c.line < 0) continue;
          per.put = (per.put || 0) + 1;
          const inBerth = W.berths.includes(c.line) && c.berthStood === c.line;
          if (!inBerth && c.dwell > 0 || c.deliver || c.backoff > 1 || c.boxT > 1 || c.postPass > 1) out.push(`a bus put on piece ${c.line} came with what it had where it was: ${JSON.stringify({ dwell: c.dwell, deliver: c.deliver, backoff: c.backoff, boxT: c.boxT, postPass: c.postPass })}`);
        }
        // (near you: past the ring a bus is put somewhere else before it has asked)
        const sc = J.J.filter(j => !j.sig && !j.rail && j.mid == null && Math.hypot(j.x - g.player.x, j.y - g.player.y) < 250).flatMap(j => j.arms.filter(a => a.in && !a.sign && L[a.line].bus && L[a.line].len > a.back + 25 && !W.berths.includes(a.line)));
        const c = cars.live.find(q => q.bus && q.line >= 0 && !(q.dwell > 0));
        for (const a of sc) {
          if (per.free || !c) break;
          const l = L[a.line], dir = a.end ? 1 : -1, sL = dir > 0 ? l.len - a.back : a.back;
          const go = dwell => { cars.putOn(c, a.line, sL - dir * (c.half + 1.5), dir, 0, 0); c.dwell = dwell; for (let t = 0; t < 4; t += 0.1) { g.advance(0.1); if (c.line !== a.line) return null; for (const m of [c.mv, c.mv0]) if (m && m.j === a.j) return true; } return false; };
          for (const o of cars.live) if (o !== c && o.line === a.line) cars.take(o);
          if (go(0) !== true) continue; // (its way is not free here: another arm)
          per.free = 1; per.at = `${a.j.id} arm ${a.i}`;
          const holds = go(60);
          if (holds === null) out.push(`the bus stood at its stop at junction ${per.at} left the piece it was put on`);
          if (holds) out.push(`a bus standing at its stop at junction ${per.at} holds the way across it`);
        }
        if (!per.put || !per.free) out.push(`not staged: ${JSON.stringify(per)} (${sc.length} arms)`);
        if (c) cars.take(c);
        return { out, per };
      });
      bad.push(...left.out);
      if (!left.out.length) console.log(`ok   berth_play: ${left.per.put} buses put afresh carry nothing of where they were, and one at its stop holds no way across (junction ${left.per.at})`);
      if (!r.stood) bad.push(`no bus stood in any of the pool's ${n} berths`);
      else if (r.occ0 < OCC) bad.push(`the berths were ${(r.occ0 * 100).toFixed(0)} % full as the player came to the pool, under ${OCC * 100} %: a pool that stands empty`);
      if (r.out) bad.push(`a bus standing in a berth with a corner outside the pool's paint: ${JSON.stringify(W.out)}`);
      if (r.two) bad.push(`two buses in one berth at once: ${JSON.stringify(W.two)}`);
      if (r.held) bad.push(`${r.held} bus(es) stood on in a berth a minute and more after their layover and never came out`);
      if (r.stood && !r.left) bad.push('no bus that stood in a berth came out of it again');
      console.log(bad.length ? `FAIL berth_play: ${bad.join('; ')}` : `ok   berth_play: ${r.stood} buses laid over in the pool's ${n} berths, inside its paint, one a berth, ${r.left} out again by its mouth`);
      await b.close();
      process.exit(bad.length ? 1 : 0);
    }
  }
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
