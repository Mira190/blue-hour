// A car in a junction's box is on its movement's way (issue 285). The junction works out each movement's way across its
// box (junctions.js wayOf, its place across from wayOff) and keeps the other movements and the signal poles out of it
// (driven); a car whose own place across the box is not that way drives where nothing was kept clear. Held to the place
// it went in at, a car turning from a two-way street into a one-way one with its lane set off the line came out of
// junction 1995 a lane's width off its way, at the signal pole there.
// The world is run with the player stood at each place, and every car in a box (on its arm's last metres, the box's own
// pieces, or the exit's first metres, holding its movement) is measured against its way: how far its middle is from the
// way's line (its own small offset, c.off, taken off). Exits 1 where more than SHARE of those car-steps are over OFF m off,
// or one is over FAR m off.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/box_way.js [seconds at each place=120] [places x,y;x,y=470,-722;370,-1000;291,-993]
// env: OFF (0.5 m), SHARE (0.02), FAR (1.2 m), PORT
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, SECS = '120', PLACES = '470,-722;370,-1000;291,-993'] = process.argv;
const OFF = +(process.env.OFF || 0.5), SHARE = +(process.env.SHARE || 0.02), FAR = +(process.env.FAR || 1.2);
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
  await startPlay(p);
  const all = { steps: 0, off: 0, worst: [] };
  for (const pl of PLACES.split(';')) {
    const [X, Y] = pl.split(',').map(Number);
    const r = await p.evaluate(async ([X, Y, SECS, OFF]) => {
      const g = window.__game, JN = g.junctions, L = g.roadNet.L, P = g.player;
      const inBox = c => {
        const mv = c.mv; if (!mv) return false;
        if (JN.inner && JN.inner(c.line)) return true;
        for (const q of [mv.a, mv.e && mv.e.m]) if (q && q.line === c.line) { const d = q.end ? L[c.line].len - c.s : c.s; if (d < (q.back || 0) + 1) return true; }
        return false;
      };
      // (the distance from (x, y) to a way's line, segment by segment)
      const toWay = (W, x, y) => {
        let best = Infinity, past = false;
        for (let i = 0; i + 3 < W.length; i += 2) {
          const ax = W[i], ay = W[i + 1], bx = W[i + 2], by = W[i + 3], ux = bx - ax, uy = by - ay, uu = ux * ux + uy * uy || 1;
          // (along the way only: a car whose middle is not yet at its first point or already past its last, on its arm's last
          // metre or its exit's first, is measured by neither end; it is out of what the junction keeps clear for the way)
          const t0 = ((x - ax) * ux + (y - ay) * uy) / uu, t = Math.max(0, Math.min(1, t0)), d = Math.hypot(ax + ux * t - x, ay + uy * t - y);
          if (d < best) { best = d; past = (i === 0 && t0 < 0) || (i + 4 >= W.length && t0 > 1); }
        }
        return past ? Infinity : best;
      };
      const out = { steps: 0, off: 0, worst: [], noWay: 0 };
      const wentIn = new Map(); // (car -> [its movement, the lane it held it in on the arm or in the box])
      g.hopTo(X, Y, P.z, 'the kerb'); g.advance(20); // (the traffic made round the place)
      for (let k = 0; k < SECS * 30; k++) {
        Object.assign(P, { x: X, y: Y, speed: 0 });
        g.frame(1 / 30);
        for (const c of g.cars.live) if (c.mv && c.mv.e && c.line >= 0 && c.line !== c.mv.e.m.line) wentIn.set(c, [c.mv, c.ln || 0]); // (every car's, near or far, settling or not: one seen only on its exit had none, 3 % of the steps)
        if (k < 150) continue; // (the traffic settles round the place first)
        for (const c of g.cars.live) {
          if (c.line < 0 || !inBox(c) || !c.mv.e || !c.mv.e.ways || Math.hypot(c.x - X, c.y - Y) > 120) continue;
          if (c.half > 3.5) continue; // (a bus swings wide at a tight corner, actors.js swingAt, and the junction sweeps its way 4.4 m wide for it: WIDE)
          // (a car going from a lane its exit is not laid for, as a car that found no way on from its own lane may, #144, has no
          // way of its own: the junction holds every movement against it. Counted apart)
          // (the lane it went in by: on the exit's first metres a car has the exit's lane already, not its arm's, and read
          // from that, 1108 car-steps of 22344 were counted as from a lane the exit is not laid for and never measured,
          // every one of them a car out of lane 1 onto an exit of one lane. Kept from the arm and the box instead)
          const e = c.mv.e;
          const was = wentIn.get(c), lnIn = was && was[0] === c.mv ? was[1] : c.line === e.m.line ? null : c.ln || 0;
          const li = lnIn == null ? -1 : e.lanes ? e.lanes.indexOf(lnIn) : 0;
          if (li < 0) { out.noWay++; continue; }
          const W = e.ways[li] || e.way;
          if (!W || W.length < 4) continue;
          // (the way's ends: from its arm's stop line, and the car's middle comes to it a half length later)
          const dw = toWay(W, c.x, c.y);
          if (dw === Infinity) continue; // (past either end of its way)
          const d = Math.max(0, dw - Math.abs(c.off || 0));
          out.steps++;
          if (d > OFF) {
            out.off++;
            if (out.worst.length < 400) out.worst.push({ d: +d.toFixed(2), j: c.mv.j.id, mv: `${c.mv.a.i}>${e.m.i}`, at: [+c.x.toFixed(1), +c.y.toFixed(1)], line: c.line, ln: c.ln || 0, lo: +(c.lo || 0).toFixed(2), v: +c.v.toFixed(1), boxD: c.boxD == null ? null : +c.boxD.toFixed(1), off: +(c.off || 0).toFixed(2), why: c.why, inner: !!(JN.inner && JN.inner(c.line)), onA: c.line === c.mv.a.line, onM: c.line === e.m.line, nL: c.nx ? c.nx[0] : null });
          }
        }
        if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
      }
      return out;
    }, [X, Y, +SECS, OFF]);
    all.steps += r.steps; all.off += r.off; all.worst.push(...r.worst);
    const byMv = {};
    for (const w of r.worst) { const k = `j${w.j} ${w.mv}`; byMv[k] = Math.max(byMv[k] || 0, w.d); }
    console.log(`${pl}: ${r.steps} car-steps in a box, ${r.off} over ${OFF} m off the way (${(100 * r.off / Math.max(1, r.steps)).toFixed(1)}%), ${r.noWay} from a lane its exit is not laid for; the most off by movement: ${JSON.stringify(byMv)}`);
  }
  all.worst.sort((a, b2) => b2.d - a.d);
  for (const w of all.worst.slice(0, 6)) console.log('  off its way:', JSON.stringify(w));
  const share = all.off / Math.max(1, all.steps), far = all.worst.length ? all.worst[0].d : 0;
  console.log(`in a box ${all.steps} car-steps; over ${OFF} m off the way: ${(100 * share).toFixed(2)}% (limit ${100 * SHARE}%); the farthest ${far} m (limit ${FAR})`);
  const fail = bad || !all.steps || share > SHARE || far > FAR;
  console.log(fail ? 'FAIL' : 'ok');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
