// What a junction with signals passes (issue 175): stand at a kerb by it for some minutes of the game's time and
// measure, as a traffic engineer's count at the stop line would,
//   the cycle      each phase's green, its change, and the whole: the mean, the longest, each phase's share
//   the flow       per arm, the vehicles that went into the box in each of its greens, against the queue that waited
//                  when the green began, and the headway between them once the first has gone
//   the loss       per arm, the seconds of its green that the vehicle at its line stood, by the reason it gave
// for the junctions with signals within R (45 m) of each place given.
//   xvfb-run -a node tools/junction_flow.js shibuya [minutes=6] [x,y ...]       (PHONE=1: a phone's district; CYCLES=1:
//   every cycle printed)
// The places default to the Scramble and the foot of Dogenzaka at 109. With CHECK=1 it fails where the figures of
// docs/ROADS.md ("The junctions' capacity") are not kept: a cycle over 130 s, a queued arm's green that passes
// nobody, an arm that passes under a third of its queue, a scramble's main arms' queues away at more than HEAD_MAX s a car at their lower quartile, pooled.
const { chromium, devices } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, city = 'shibuya', MIN = '6', ...at] = process.argv;
const PLACES = at.length ? at.map(s => s.split(',').map(Number)) : [[372, -1010], [268, -998.6]];
const R = +(process.env.R || 45);
const ROAD_MEAN = +(process.env.ROAD_MEAN || 0.5), ROAD_MAX = +(process.env.ROAD_MAX || 4), STRAY_RUN = +(process.env.STRAY_RUN || 30); // (of the crowd in a scramble's carriageway in the cars' greens)
const HEAD_MAX = +(process.env.HEAD_MAX || 4); // (s: a scramble's main arms' queues, pooled, the lower quartile of the time between their
// cars as they go: 2 s here, issue 224 asked about 2, and its fault, each car waiting for the one ahead to clear the exit, had
// every car of every green at 5 to 9 s. Not the median: the headways fall in two, most at 2 s and a few of 10 to 26 s where a
// car waited at its green for a walker still in the box or for room on its exit, and the median of some 13 lay between them,
// 3.5 s here and 7.5 s on a runner for the same commit)

// (in the page) watch the junctions within R of (x, y) for `secs`
function watch({ x, y, secs, R }) {
  const g = window.__game, JN = g.junctions, cars = g.cars, C = cars.C, L = cars.netL, FN = g.footNet, at = {};
  const HALF = { motorway: 7, trunk: 6, primary: 6, secondary: 5, tertiary: 4.5, residential: 3.5, unclassified: 3 };
  const clear = (px, py) => { const r = g.roadNet.nearest(px, py, 14); return !r || r.d > (HALF[L[r.line].c] || 3.5) + 1.5; };
  // (on a footway out of every scramble's reach: on foot at a scramble's kerb you press for its walk, pilot.js, and
  // the count would be of a junction whose turns you keep cutting short)
  const far = JN.scrambles || [];
  let k = null, bd = 110;
  for (const i of new Set(FN.near(x, y, 0, 110))) { const l = FN.L[i]; for (let s = 0; s <= l.len; s += 2) { FN.at(i, s, at); const d = Math.hypot(at.x - x, at.y - y); if (d < bd && clear(at.x, at.y) && !far.some(j => Math.hypot(j.x - at.x, j.y - at.y) < (j.reach || 30) + 14)) { bd = d; k = { x: at.x, y: at.y, z: at.z }; } } }
  g.hopTo(k ? k.x : x, k ? k.y : y, k ? k.z : g.player.z, 'the kerb');
  g.advance(30); // (the traffic settles round the new place)
  const JS = JN.J.filter(j => j.sig && !j.rail && j.mid == null && Math.hypot(j.x - x, j.y - y) < R);
  const out = JS.map(j => ({ id: j.id, at: [Math.round(j.x), Math.round(j.y)], scramble: !!j.scramble, green: j.green.slice(), phases: [], arms: j.arms.filter(a => a.in).map(a => ({ i: a.i, phase: a.phase, c: L[a.line].c, lanes: JN.lanesOf(L[a.line]), dir: Math.round(Math.atan2(Math.sin(a.out), Math.cos(a.out)) * 180 / Math.PI), greens: [], lost: {}, cur: null })) }));
  const S = JS.map(j => ({ ph: j.ph, st: j.st, t0: 0, seen: new Set(j.active.map(o => o.c)) }));
  const DT = 0.25;
  for (let t = 0; t < secs; t += DT) {
    g.advance(DT);
    JS.forEach((j, n) => {
      const s = S[n], o = out[n];
      if (j.ph !== s.ph || j.st !== s.st) { o.phases.push([s.ph, s.st, +(t - s.t0).toFixed(2), s.held || null]); s.ph = j.ph; s.st = j.st; s.t0 = t; s.held = null; }
      // (an all-red held past its own length, and what held it: the movements still in the box, a bus or a car, and the walkers
      // still on the road; the walk's call waits on them, junctions.js, and a cycle of 134 s at the Scramble went unexplained)
      if (j.st === 'r' && t - s.t0 > (j.allred || 2) + 0.5) { const b = j.active.map(q => `${q.c.bus ? 'bus' : q.c.half > 3.5 ? 'truck' : 'car'} ${q.k}>${q.m & 15}${q.forced ? ' forced' : ''}${q.c.v < 0.3 ? ` stood (${q.c.why}${q.c.heldBy ? '/' + q.c.heldBy : ''}${q.c.front ? `, behind a ${q.c.front.bus ? 'bus' : 'car'} ${q.c.front.why || ''} v${(q.c.front.v || 0).toFixed(1)} ${Math.round(q.c.front.x)},${Math.round(q.c.front.y)}${q.c.front.mv ? ' in ' + q.c.front.mv.j.id + ' ' + q.c.front.mv.a.i + '>' + (q.c.front.mv.e ? q.c.front.mv.e.m.i : '?') : ''}` : ''}) at ${Math.round(q.c.x)},${Math.round(q.c.y)}${q.c.who >= 0 && g.crowd && g.crowd.P[q.c.who] ? (w => `, for one ${w.ph || w.state}${w.roadOut ? ' (sent off)' : ''} v${(w.v || 0).toFixed(1)} at ${w.x.toFixed(1)},${w.y.toFixed(1)}${w.T ? ' to ' + w.T.x.toFixed(1) + ',' + w.T.y.toFixed(1) : ''}`)(g.crowd.P[q.c.who]) : ''}` : ''}`); s.held = b.length ? b.join(', ') : j.busy > 0 ? `${j.busy} walkers on the road` : 'nothing seen'; }
      const now = new Set();
      for (const q of j.active) { now.add(q.c); if (!s.seen.has(q.c)) { const A = o.arms.find(a => a.i === q.k); if (A && A.cur) A.cur.in.push(+(t - A.cur.t0).toFixed(2)); else if (A) A.late = (A.late || 0) + 1; } }
      s.seen = now;
      // (a scramble's crowd off its walk: who stands in the carriageway while the traffic has its turn, sampled each second)
      if (j.scramble && j.ph < 2 && j.st === 'g' && j.t > 3 && Math.abs(t - Math.round(t)) < 1e-6 && g.crowd && g.crowd.P && g.crowd.crossings) {
        let n = 0; const P = g.crowd.P, road = g.crowd.crossings.road;
        // (and the scramble's own walkers out on its road off the walk, strolling to a kerb or standing about, not crossing: strays.
        // Not those waiting at a kerb: their places are behind it, and one at the kerb's edge is within the road's slack, out of a car's way)
        const seen = new Set();
        // (not a stray on its way off the road or standing in it with no way: those are the strays' count, below; at 347,-1014 and
        // 365,-1020 train-4's runners read strays standing so as places to wait)
        // (and nobody's place to wait for the walk inside the drawn carriageway, where the traffic stands for them: one given a place
        // in a hole of the crowd's road test mid-box held a car crossing 4>3, and the car the walk, a 134 s cycle on a runner)
        const cw = g.nav && g.nav.carriageway;
        // (in its road as its traffic reads it, actors.js onRoadB: in a hero level its drawn carriageway, elsewhere the crowd's
        // road. The crowd's road alone takes the nearest piece's class width where the survey has none: south of the Scramble
        // piece 4300 is 9 m wide by its class, and footway 2272, drawn on the pavement 4 m from its line, was counted in the
        // road, five of its walkers at once in the press at the corner, where no car stands for them: roads' flow red 2 in 15)
        const inRd = (x, y) => { const c = cw ? cw(x, y) : null; return c === null || c === undefined ? road(x, y) : c; };
        if (cw) for (let i = 0; i < Math.min(g.crowd.active, P.length); i++) { const q = P[i]; if (q.pz && q.pz.j === j && q.ph === 'wait' && q.T && cw(q.T.x, q.T.y)) { const stray = q.roadOut || q.outWhy || q.outLeg, W = stray ? (o.strayWait || (o.strayWait = {})) : (o.waitIn || (o.waitIn = {})), k = `${stray ? (q.roadOut || q.outLeg ? 'on its way off at ' : 'standing with no way at ') : ''}${Math.round(q.T.x)},${Math.round(q.T.y)}`; W[k] = (W[k] || 0) + 1; } }
        for (let i = 0; i < Math.min(g.crowd.active, P.length); i++) { const q = P[i]; if (q.pz && (q.ph === 'stroll' || q.ph === 'linger' || q.roadOut) && Math.hypot(q.x - j.x, q.y - j.y) < (j.reach || 30) + 12 && inRd(q.x, q.y)) { o.strayN = (o.strayN || 0) + 1; const R = o.run || (o.run = new Map()), r = (o.runAt === Math.round(t) - 1 ? R.get(q) || 0 : 0) + 1; R.set(q, r); seen.add(q); if (r > (o.runMax || 0)) { o.runMax = r; o.runWho = `${q.ph} at ${q.x.toFixed(1)},${q.y.toFixed(1)}${q.T ? ` to ${q.T.x.toFixed(1)},${q.T.y.toFixed(1)}` : ''}${q.roadOut ? ' sent off' : ''} ph${j.ph}${j.st} t${Math.round(j.t)}`; } const k = `${q.ph} at ${Math.round(q.x / 4) * 4},${Math.round(q.y / 4) * 4} v${(q.v || 0) < 0.3 ? 0 : 1}${q.T ? ` to ${Math.round(q.T.x)},${Math.round(q.T.y)}` : ''}${q.lead >= 0 ? ' mate' : ''}${q.roadOut ? ' out' : ''} ph${j.ph}${j.st} t${Math.round(j.t)}`; (o.strays || (o.strays = {}))[k] = (o.strays[k] || 0) + 1; } }
        if (o.run) for (const q of o.run.keys()) if (!seen.has(q)) o.run.delete(q); o.runAt = Math.round(t);
        for (let i = 0; i < Math.min(g.crowd.active, P.length); i++) { const q = P[i]; if ((q.line >= 0 || q.pz) && (q.v || 0) < 0.3 && Math.hypot(q.x - j.x, q.y - j.y) < (j.reach || 30) + 12 && inRd(q.x, q.y)) { n++; const k = `${Math.round(q.x / 4) * 4},${Math.round(q.y / 4) * 4} ${q.pz ? q.ph : 'footway'}`; (o.inRoad || (o.inRoad = {}))[k] = (o.inRoad[k] || 0) + 1; } }
        o.roadN = (o.roadN || 0) + n; o.roadT = (o.roadT || 0) + 1; o.roadMax = Math.max(o.roadMax || 0, n); { const W = o.who || (o.who = {}); for (let i = 0; i < Math.min(g.crowd.active, P.length); i++) { const q = P[i]; if ((q.line >= 0 || q.pz) && Math.hypot(q.x - 352, q.y + 988) < 6 && inRd(q.x, q.y)) { const w = W[i] || (W[i] = { n: 0, at: [] }); w.n++; if ((q.v || 0) < 0.3 && !w.full && (w.n > 4)) w.full = Object.keys(q).filter(k => q[k] != null && typeof q[k] !== 'object' && typeof q[k] !== 'function').map(k => k + '=' + (typeof q[k] === 'number' ? (+q[k]).toFixed(2) : q[k])).join(' ') + (q.T ? ` T=${q.T.x.toFixed(1)},${q.T.y.toFixed(1)}` : '') + ` lineEnds=${(() => { const L = g.crowdNet && g.crowdNet.L[q.line]; return L ? `${L.pts[0].toFixed(1)},${L.pts[1].toFixed(1)}..${L.pts[L.pts.length - 3].toFixed(1)},${L.pts[L.pts.length - 2].toFixed(1)} len ${L.len.toFixed(1)}` : '?'; })()}`; if (w.at.length < 5) w.at.push(`t${Math.round(j.t)} ph${j.ph}${j.st} ${q.x.toFixed(1)},${q.y.toFixed(1)} v ${(q.v || 0).toFixed(2)} line ${q.line} s ${(+q.s || 0).toFixed(1)} dir ${q.dir} st ${q.state} ph ${q.ph || ''} pz ${q.pz ? 1 : 0} wait ${(+q.wait || 0).toFixed(1)} held ${q.held || ''} jam ${(+q.jam || 0).toFixed(1)} pause ${(+q.pause || 0).toFixed(1)} stuck ${(+q.stuck || 0).toFixed(1)} sq ${q.squeeze || ''} T ${q.T ? q.T.x.toFixed(1) + ',' + q.T.y.toFixed(1) : ''} lead ${q.lead} out ${q.roadOut ? 1 : 0}`); } } }
      }
      for (const A of o.arms) {
        const a = j.arms[A.i], lt = JN.light(a);
        if (lt === 'g' && !A.cur) A.cur = { t0: t, q: a.qn || 0, in: [] };
        // (the amber's cars count to the green they came through on; the green's record closes at the red)
        if (lt === 'r' && A.cur) { A.cur.len = +(t - A.cur.t0).toFixed(1); A.greens.push(A.cur); A.cur = null; }
        if (lt === 'g') { // the vehicle at this arm's line, standing in its green: why
          let head = null;
          for (let i = 0; i < Math.min(C.length, cars.active); i++) { const c = C[i]; if (c.line >= 0 && c.lineArm === a && c.toLine - c.half < 3 && (!head || c.toLine < head.toLine)) head = c; }
          // (or the one that waits for this arm at the line of the junction before, too close to wait between)
          if (!head) for (let i = 0; i < Math.min(C.length, cars.active); i++) { const c = C[i]; if (c.line >= 0 && c.ex2 && c.ex2.a === a && c.lineArm && c.lineArm !== a && c.toLine - c.half < 3 && (c.v || 0) < 0.3) { head = c; break; } }
          const me = g.pilot && g.pilot() ? g.pilot().drv.st : null;
          if (me && me.lineAt === a && me.toLine - 2.3 < 3 && me.v < 0.3) A.lost[`you: ${me.junction || '?'}`] = (A.lost[`you: ${me.junction || '?'}`] || 0) + DT;
          else if (head && head.v < 0.3) {
            let w = `${head.lineArm !== a ? 'one junction back: ' : ''}${head.why || '?'}${head.heldBy ? '/' + head.heldBy : ''}`;
            // (held by a movement in the box: the first there that crosses its own, from which arm to which)
            if (head.why === 'cross' && head.lineEx) { const m = JN.mv(head, head.lineEx), by = j.active.find(q => q.c !== head && (JN.conflict(j, a.i, m, q.k, q.m) || q.c.half > 3.5 || head.half > 3.5)); if (by) w += ` by ${by.k}>${by.m & 15}${by.c.half > 3.5 ? ' bus' : ''}${(by.c.v || 0) < 0.3 ? ' standing ' + (by.c.why || '') : ''}`; }
            A.lost[w] = (A.lost[w] || 0) + DT;
            // (held by someone on foot, at its line or of the car in the box it waits on: who, where, doing what)
            const stoodFor = head.why === 'person' ? head : head.why === 'cross' ? (j.active.find(q => q.c !== head && (q.c.v || 0) < 0.3 && q.c.why === 'person') || {}).c : null;
            if (stoodFor) {
              const fx = stoodFor.x + Math.sin(stoodFor.h) * (stoodFor.half + 2), fy = stoodFor.y + Math.cos(stoodFor.h) * (stoodFor.half + 2); let who = null, bd = 6;
              const P = g.crowd && g.crowd.P ? g.crowd.P : [];
              for (let i = 0; i < Math.min(g.crowd ? g.crowd.active : 0, P.length); i++) { const q = P[i], d = Math.hypot(q.x - fx, q.y - fy); if (d < bd) { bd = d; who = `walker ${q.ph || ''}${q.wait ? ' waiting' : ''} v ${(q.v || 0).toFixed(1)}`; } }
              for (const n of g.npcs || []) { const d = Math.hypot(n.x - fx, n.y - fy); if (d < bd) { bd = d; who = `npc ${n.id || n.name}`; } }
              { const d = Math.hypot(g.player.x - fx, g.player.y - fy); if (d < bd) { bd = d; who = 'you'; } }
              const key = `${who || 'nobody found'} near ${Math.round(fx / 3) * 3},${Math.round(fy / 3) * 3} in ph ${j.ph}${j.st} `;
              (o.people || (o.people = {}))[key] = (o.people[key] || 0) + DT;
            }
          }
        }
      }
    });
  }
  return out;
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
  await startPlay(p, { asIs: !!process.env.ASIS });
  await p.evaluate(() => { const g = window.__game; for (let t = 0; g.arriving() && t < 10; t += 0.25) g.advance(0.25); g.advance(2); });
  if (process.env.DUMP) { // the junctions as built: their arms, stop lines, ways across and which of them cross
    for (const [x, y] of PLACES) console.log(await p.evaluate(({ x, y, R, foot }) => {
      const g = window.__game, JN = g.junctions, L = g.cars.netL, out = [];
      g.hopTo(x, y, g.player.z, 'the kerb'); g.advance(40);
      for (const j of JN.J.filter(q => q.sig && q.mid == null && Math.hypot(q.x - x, q.y - y) < R)) {
        out.push(`junction ${j.id} at ${j.x.toFixed(0)},${j.y.toFixed(0)}${j.scramble ? ' scramble, reach ' + j.reach.toFixed(0) : ''} green ${j.green} allred ${j.allred || 1} amber ${j.amber} arrow ${!!j.arrow}${j.lead ? `, run from scramble ${j.lead.id} (its stage ${j.leadPh} with that one's traffic)` : ''}${j.cycle ? `, cycle ${j.cycle} s at most` : ''}${j.co ? `, on scramble ${j.co.id}'s cycle` : ''}${j.staged ? ', stages set by what crosses' : ''}`);
        if (j.scramble) out.push(`  (all scrambles: ${JN.scrambles.map(q => `${q.id} at ${q.x.toFixed(0)},${q.y.toFixed(0)}`).join('; ')}; run from one: ${JN.J.filter(q => q.lead).map(q => `${q.id} at ${q.x.toFixed(0)},${q.y.toFixed(0)} from ${q.lead.id}`).join('; ')})`);
        const M = [];
        for (const a of j.arms) {
          const l = L[a.line], far = JN.armBy(a.line, 1 - a.end);
          out.push(`  arm ${a.i}: ${l.c}${l.ow ? ' one-way' : ''} line ${a.line} len ${l.len.toFixed(0)} m, heading out ${Math.round(a.out * 180 / Math.PI)} deg, ${a.in ? 'in' : 'out only'}, phase ${a.phase}, line ${a.back.toFixed(1)} m back, lanes ${a.lanes}, far end ${far ? 'junction ' + far.j.id + (far.j.sig ? ' (lights)' : '') : 'none'}`);
          if (a.in) for (const e of JN.exits(a)) { const w = e.way, len = w ? (w.length / 2 - 1) * 1.2 : 0; out.push(`     to arm ${e.m.i}: turn ${Math.round(e.turn * 180 / Math.PI)} deg${e.across ? ' across' : ''}, way ${len.toFixed(0)} m, lanes ${e.lanes}`); M.push([a, e]); }
        }
        // (where the crowd's footways cross its arms: how far out from the node, against the arm's stop line)
        { const by = g.crowd && g.crowd.crossings ? g.crowd.crossings.byLine : null, FN = g.crowdNet, at = {};
          if (by && FN) for (const [fi, X] of by) for (const x of X) { if (x.a && x.a.j === j) { FN.at(fi, x.s, at); out.push(`  footway ${fi} crosses arm ${x.a.i} at ${at.x.toFixed(0)},${at.y.toFixed(0)}, ${Math.hypot(at.x - x.a.x, at.y - x.a.y).toFixed(0)} m out (its line ${x.a.back.toFixed(0)} m), kerb ${x.kerb.toFixed(1)} m${x.scramble ? ', a mapped crosswalk' : ''}`); } } }
        for (let u = 0; u < M.length; u++) { const [a, e] = M[u], X = []; for (let v = 0; v < M.length; v++) { const [b, f] = M[v]; if (b !== a && JN.conflict(j, a.i, e.m.i, b.i, f.m.i)) {
              // (how: the least distance between the two ways and how far along this one, and whether their lines cut each other)
              const A = e.way, B = f.way; let md = 1e9, at = 0, cut = false;
              for (let i = 0; i < A.length; i += 2) for (let q = 0; q < B.length; q += 2) { const d = Math.hypot(A[i] - B[q], A[i + 1] - B[q + 1]); if (d < md) { md = d; at = i / 2 * 1.2; } }
              const ccw = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
              for (let i = 2; i < A.length && !cut; i += 2) for (let q = 2; q < B.length; q += 2) if (ccw(A[i - 2], A[i - 1], A[i], A[i + 1], B[q - 2], B[q - 1]) * ccw(A[i - 2], A[i - 1], A[i], A[i + 1], B[q], B[q + 1]) < 0 && ccw(B[q - 2], B[q - 1], B[q], B[q + 1], A[i - 2], A[i - 1]) * ccw(B[q - 2], B[q - 1], B[q], B[q + 1], A[i], A[i + 1]) < 0) { cut = true; break; }
              X.push(`${b.i}>${f.m.i}${b.phase === a.phase ? '*' : ''}(${cut ? 'cuts' : f.m.i === e.m.i ? 'joins' : 'near ' + md.toFixed(1)} at ${at.toFixed(0)} m)`);
            } } out.push(`  ${a.i}>${e.m.i} (phase ${a.phase}) crosses (* in its own stage): ${X.join(' ') || 'none'}`); }
      }
      // (FOOT=n: a footway of the crowd's as built: its points, whether each is in a carriageway, where it is held to
      // cross a road on a signal, and who stands on it in a road after a minute and a half)
      if (foot != null && g.crowdNet.L[foot]) {
        const f = g.crowdNet.L[foot], road = g.crowd.crossings.road, X = g.crowd.crossings.byLine.get(foot) || [];
        out.push(`footway ${foot}: ${f.c || ''} len ${f.len.toFixed(0)} m; points ${Array.from({ length: f.pts.length / 3 }, (_, k) => `${f.pts[3 * k].toFixed(0)},${f.pts[3 * k + 1].toFixed(0)}${road(f.pts[3 * k], f.pts[3 * k + 1]) ? ' road' : ''}`).join(' | ')}`);
        out.push(`  its crossings: ${X.map(q => `s ${q.s.toFixed(0)} kerb ${q.kerb.toFixed(1)} at junction ${q.a ? q.a.j.id : '?'} arm ${q.a ? q.a.i : '?'}${q.at ? ' on scramble ' + q.at.id + "'s walk" : ''}`).join('; ') || 'none'}`);
        g.advance(90);
        const P = g.crowd.P; for (let i = 0; i < Math.min(g.crowd.active, P.length); i++) { const q = P[i]; if (q.line === foot && road(q.x, q.y)) out.push(`  walker ${i} at ${q.x.toFixed(1)},${q.y.toFixed(1)} s ${(+q.s).toFixed(1)} dir ${q.dir} v ${(q.v || 0).toFixed(2)} state ${q.state} ph ${q.ph} pz ${!!q.pz} wait ${(q.wait || 0).toFixed(0)} still ${(q.still || 0).toFixed(0)} pause ${(q.pause || 0).toFixed(1)} why ${q.why || q.held || ''} keys ${Object.keys(q).filter(k => typeof q[k] === 'number' && q[k] && /wait|hold|held|stop|x[A-Z]|cross|kerb|gate|red/.test(k)).map(k => k + '=' + (+q[k]).toFixed(1)).join(' ')}`); }
      }
      return out.join('\n');
    }, { x, y, R, foot: process.env.FOOT != null ? +process.env.FOOT : null }));
    await b.close(); return;
  }
  let bad = 0;
  const NAME = ['main', 'cross', 'arrow', 'walk'], f1 = v => v.toFixed(1), mean = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const seen = new Set();
  for (const [x, y] of PLACES) {
    const js = await p.evaluate(watch, { x, y, secs: +MIN * 60, R });
    for (const j of js) {
      if (seen.has(j.id)) continue;
      seen.add(j.id);
      // the cycles: from one start of the main road's green to the next
      const cyc = []; let cur = null;
      for (const [ph, st, d, held] of j.phases) { if (ph === 0 && st === 'g') { if (cur) cyc.push(cur); cur = { len: 0, g: [0, 0, 0, 0], red: 0, redAfter: -1, held: null }; } if (cur) { cur.len += d; if (st === 'g') cur.g[ph] += d; if (st === 'r' && d > cur.red) { cur.red = d; cur.redAfter = ph; cur.held = held; } } }
      const lens = cyc.map(c => c.len), share = [0, 1, 2, 3].map(ph => (cyc.length ? cyc.reduce((s, c) => s + c.g[ph], 0) / cyc.reduce((s, c) => s + c.len, 0) : 0));
      console.log(`junction ${j.id} at ${j.at}${j.scramble ? ' (scramble)' : ''}: ${cyc.length} cycles, mean ${f1(mean(lens))} s, longest ${f1(Array.from(lens).reduce((m, v) => Math.max(m, v), 0))} s; green ${[0, 1, 2, 3].filter(ph => share[ph] > 0).map(ph => `${NAME[ph]} ${f1(mean(cyc.map(c => c.g[ph])))} s (${Math.round(share[ph] * 100)}%)`).join(', ')}`);
      if (process.env.CYCLES || process.env.CHECK) for (const c of cyc) console.log(`   cycle ${f1(c.len)} s: ${c.g.map((v, ph) => `${NAME[ph]} ${f1(v)}`).join(', ')}; longest all-red ${f1(c.red)} s after ${NAME[c.redAfter] || '?'}${c.held ? `, held by ${c.held}` : ''}`);
      const perHour = 3600 / Math.max(1, mean(lens));
      const mainQh = [];
      for (const A of j.arms) {
        const G = A.greens, n = G.reduce((s, q) => s + q.in.length, 0), queued = G.filter(q => q.q > 0), none = queued.filter(q => !q.in.length).length;
        const heads = []; for (const q of G) for (let i = 1; i < q.in.length; i++) heads.push(q.in[i] - q.in[i - 1]);
        const first = G.filter(q => q.in.length && q.q > 0).map(q => q.in[0]);
        const lost = Object.entries(A.lost).sort((u, v) => v[1] - u[1]).slice(0, 6).map(([w, s]) => `${w} ${Math.round(s)} s`).join(', ');
        const qMean = mean(queued.map(q => q.q)), passQ = mean(queued.map(q => q.in.length));
        console.log(`   arm ${A.i} (${A.c}, ${A.lanes} lane${A.lanes > 1 ? 's' : ''}, ${NAME[A.phase]}): ${n} in over ${G.length} greens of ${f1(mean(G.map(q => q.len)))} s = ${f1(G.length ? n / G.length : 0)} a green, ${Math.round((G.length ? n / G.length : 0) * perHour)} an hour; queued greens ${queued.length}, queue ${f1(qMean)}, passed ${f1(passQ)}, none through in ${none}; first away after ${f1(mean(first))} s, headway ${f1(mean(heads))} s${A.late ? `; ${A.late} in at a red` : ''}${lost ? `; stood at the line in green: ${lost}` : ''}`);
        if (process.env.CHECK) {
          if (queued.length >= 3 && none > Math.max(1, queued.length / 4)) { bad++; console.log(`FAIL junction ${j.id} arm ${A.i}: ${none} of ${queued.length} greens with a queue passed nobody`); }
          if (queued.length >= 3 && qMean >= 2 && passQ < Math.min(qMean, 3) / 3) { bad++; console.log(`FAIL junction ${j.id} arm ${A.i}: a queue of ${f1(qMean)} and ${f1(passQ)} through a green`); }
          // (a scramble's queue let away a car at a time with the box cleared between: the headways between the cars of
          // its queued greens over HEAD_MAX s at their lower quartile, where a real arm discharges at about 2 s a car once moving and the Scramble's were 5
          // to 9 s, each car waiting for the one ahead to clear the exit before it moved, issue 224)
          const qh = []; for (const q of queued) for (let i = 1; i < Math.min(q.in.length, Math.ceil(q.q)); i++) qh.push(q.in[i] - q.in[i - 1]);
          if (j.scramble && A.phase === 0) mainQh.push(...qh); // (pooled over its main arms below: an arm's few cars a green read alone are a few seconds either way)
        }
      }
      if (j.who) console.log('   WHO ' + Object.entries(j.who).sort((u, v) => v[1].n - u[1].n).slice(0, 8).map(([id, w]) => `#${id} ${w.n}s: ${w.at.join(' / ')}${w.full ? '\n   FULL ' + w.full : ''}`).join('\n   WHO '));
      if (j.roadT) console.log(`   standing in the carriageway in the traffic's turns: ${f1(j.roadN / j.roadT)} of the crowd at a time, ${j.roadMax} at most; where: ${Object.entries(j.inRoad || {}).sort((u, v) => v[1] - u[1]).slice(0, 6).map(([w, n]) => `${w} ${f1(n / j.roadT)}`).join('; ')}`);
      // (and the crowd off the road in the cars' greens: on average no more than ROAD_MEAN in a scramble's carriageway, never more
      // than ROAD_MAX. Walkers on pavements drawn inside the carriageway and strollers caught out by the walk's end stood
      // there 0.8 at a time and 5 at most, 2.4 and 14 on a runner, and held the Scramble's arm 0 for 55 s at its green:
      // pipeline/footway_clear.py, actors.js offWalk)
      // (and none of its own walkers off the walk in its road longer than STRAY_RUN seconds at a stretch: the rule bounds it,
      // a second to see one there and its way to the nearest pavement at a crosser's pace, tools/stray_clear.js. A limit on
      // the walker-seconds of them all came and went with where the walk's end happened to find someone: 0 to 224 on the
      // runners for one commit)
      if (j.scramble && j.roadT) console.log(`   its own walkers strolling or standing about in its road in the traffic's turns: ${j.strayN || 0} walker-seconds in ${j.roadT} s, ${j.runMax || 0} s at most at a stretch (${j.runWho || 'none'})${j.strays ? '; where: ' + Object.entries(j.strays).sort((u, v) => v[1] - u[1]).slice(0, 8).map(([k, v]) => `${k} ${v}`).join('; ') : ''}`);
      if (process.env.CHECK && j.scramble && j.roadT >= 20) { const { measure } = require('./measure'); measure(`${j.id}.road_mean`, j.roadN / j.roadT, ROAD_MEAN, 'max'); measure(`${j.id}.road_max`, j.roadMax, ROAD_MAX, 'max'); }
      if (process.env.CHECK && j.scramble && j.roadT >= 20 && ((j.runMax || 0) > STRAY_RUN || j.roadN / j.roadT > ROAD_MEAN || j.roadMax > ROAD_MAX)) { bad++; console.log(`FAIL junction ${j.id}: the crowd in its carriageway in the traffic's turns, ${f1(j.roadN / j.roadT)} at a time and ${j.roadMax} at most (${ROAD_MEAN} and ${ROAD_MAX} at most), one of its own walkers off the walk in it ${j.runMax || 0} s at a stretch (${STRAY_RUN} at most: ${j.runWho || 'none'})`); }
      if (j.strayWait) console.log(`   strays in 'wait' in the drawn carriageway, the strays' count's, not places to wait (walker-seconds): ${Object.entries(j.strayWait).sort((u, v) => v[1] - u[1]).slice(0, 8).map(([k, n]) => `${k} ${n}`).join('; ')}`);
      if (process.env.CHECK && j.waitIn && Object.keys(j.waitIn).length) { bad++; console.log(`FAIL junction ${j.id}: a place to wait for the walk in the drawn carriageway, where the traffic stands for them (walker-seconds by place: ${Object.entries(j.waitIn).map(([k, n]) => `${k} ${n}`).join('; ')})`); }
      if (j.people) console.log(`   stood for people: ${Object.entries(j.people).sort((u, v) => v[1] - u[1]).slice(0, 8).map(([w, t]) => `${w}${Math.round(t)} s`).join('; ')}`);
      if (process.env.CHECK && j.scramble && mainQh.length >= 8) { mainQh.sort((u, v) => u - v); const md = mainQh[mainQh.length >> 1]; const lq = mainQh[mainQh.length >> 2], hs = mainQh.map(f1).join(' '); console.log(`   its main arms' queues away at ${f1(lq)} s a car at their lower quartile, a median ${f1(md)} (${mainQh.length} headways over ${cyc.length} cycles: ${hs}; ${HEAD_MAX} at most)`); if (lq > HEAD_MAX) { bad++; console.log(`FAIL junction ${j.id}: its main arms' queues away at ${f1(lq)} s a car at their lower quartile (${HEAD_MAX} at most; ${mainQh.length} headways over ${cyc.length} cycles: ${hs})`); } }
      if (process.env.CHECK && cyc.length && Array.from(lens).reduce((m, v) => Math.max(m, v), -Infinity) > 130) { bad++; console.log(`FAIL junction ${j.id}: a cycle of ${f1(Array.from(lens).reduce((m, v) => Math.max(m, v), -Infinity))} s (130 at most)`); }
    }
  }
  // (the cars that stood for a post near the places, where and for what: actors.js postLog)
  const pl = await p.evaluate(at => (window.__game.cars.postLog || []).filter(q => at.some(([x, y]) => Math.hypot(q.x - x, q.y - y) < 80)), PLACES);
  for (const q of pl) console.log(`   stood for a post: car ${q.i} at ${q.x},${q.y} on piece ${q.line} s ${q.s} dir ${q.dir} lane ${q.ln} lo ${q.lo} off ${q.off} way points ${q.np} to its line ${q.toLine}${q.mv ? ` in ${q.mv}` : ''}, a ${q.kind} r ${q.r} at ${q.at}`);
  if (process.env.CHECK && !bad) console.log('ok   the junctions keep their cycles and pass their queues');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
