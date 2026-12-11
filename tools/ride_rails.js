// The cars that come for you against the rails as drawn (issue 208: the car that came to pick you up drove through a
// railing). From kerbs round the Scramble, Hachiko Square, the station's east side and Miyamasu (frame 5's and frame 6's
// places), a ride is ordered as the phone orders one (the walk's, and the story's frame 6 sends yours the same way:
// rides.js orderRide) and stepped a game frame at a time (advance(1/30)) until it has pulled in, with its box (less 5 cm)
// held against the guard rails, bollards and posts the hero levels draw on every step (tools/rails_drawn.js); and at its
// stop, the line from its kerb-side door 2.2 m out over the pavement must cross none of them: a car stops at a kerb with
// nothing between it and you.
//   PORT=8800 xvfb-run -a node tools/ride_rails.js              (PHONE=1: as a phone; HAIL=1: a taxi hailed, rides.js hail)
// Exits 1 when a ride meets a rail or stops behind one, 2 when the page fails.
const { open } = require('./cam_jumps');
const { railsInPage } = require('./rails_drawn');

// where you stand to order it: on the pavement, round the places the story and the walk take you
const SPOTS = process.env.AT ? JSON.parse(process.env.AT) : [[498, -1046], [503.2, -1040.6], [494, -1012], [520, -1030], [372.5, -1042.5], [356, -1030], [385, -1020], [395, -990], [345, -985], [360, -960], [408, -1052], [452, -1018]];

if (require.main === module) (async () => {
  const { b, p } = await open('shibuya', { width: 800, height: 500 });
  await p.evaluate(railsInPage);
  let bad = 0;
  const blind = await p.evaluate(() => window.__rails.selfTest());
  if (blind) { console.log(`the rail check is blind: ${blind}`); bad++; }
  // (no pick-up inside a junction's box, from a grid round the Scramble: a car is never stopped there, and given one it
  // stopped short of the box beside a rail nobody had looked for, the door onto it; cardrive.js pickupNear)
  { const r = await p.evaluate(() => {
      const g = window.__game, J = g.junctions, out = { n: 0, bad: [] };
      const inBox = (line, s) => { const L = g.roadNet.L[line]; if (J.inner && J.inner(line)) return true; for (const end of [0, 1]) { const a = J.armBy(line, end); if (a && (end ? L.len - s : s) < (a.back || 0) + 3) return true; } return false; };
      for (let x = 250; x <= 560; x += 10) for (let y = -1130; y <= -900; y += 10) {
        const st = g.nav.stand(x, y, g.nav.terrain(x, y) + 1.5, { rMax: 3 }); if (!st) continue;
        const pl = g.pickupNear(st.x, st.y, st.z, 120); if (!pl) continue;
        out.n++; if (inBox(pl.line, pl.s) && out.bad.length < 400) out.bad.push(`${x},${y} -> line ${pl.line} s ${pl.s.toFixed(1)}`);
      }
      return out;
    });
    if (r.bad.length) { console.log(`FAIL pick-ups inside a junction's box: ${r.bad.length} of ${r.n} (${r.bad.slice(0, 5).join('; ')})`); bad++; }
    else console.log(`ok   ${r.n} pick-ups round the Scramble, none inside a junction's box`);
  }
  for (const [x, y] of SPOTS.slice(0, +(process.env.SPOTS || SPOTS.length))) {
    const r = await p.evaluate(async ([x, y, hail]) => {
      const g = window.__game, R = window.__rails, st0 = g.nav.stand(x, y, g.nav.terrain(x, y) + 1.5, { rMax: 3 });
      if (!st0) return { at: [x, y], skip: 'nowhere to stand' };
      // (the last spot's car driven off first: one still standing within 25 m is taken back where it stands, rides.js backIn,
      // and that ride's pick-up is wherever the last one stopped, not one chosen from here)
      if (g.ride()) { g.cancelRide(); for (let i = 0; i < 60; i++) { g.advance(0.25); const q = g.ride(); if (!q || q.phase !== 'leaving' || Math.hypot(q.drv.st.x - st0.x, q.drv.st.y - st0.y) > 30) break; } }
      g.player.x = st0.x; g.player.y = st0.y; g.player.z = st0.z; g.player.mode = 'foot';
      g.advance(1);
      for (let i = 0; i < 60; i++) { R.levels(); g.advance(0.1); await new Promise(r => setTimeout(r, 100)); if (g.hero().state().every(L => L.state !== 'loading')) break; }
      R.levels();
      if (hail) g.hail(); else g.orderRide({ id: 'test', name: 'Hachiko', at: [372.5, -1042.5] });
      const o = g.ride();
      if (!o) return { at: [x, y], skip: 'no ride came' };
      const blindAtOrder = !!o.railBlind, takenBack = o.phase !== 'coming'; // (takenBack: the last ride's car, still standing by, taken back where it stood: rides.js backIn)
      const hits = [], out = { at: [+st0.x.toFixed(1), +st0.y.toFixed(1)], pickup: [+o.pickup.x.toFixed(1), +o.pickup.y.toFixed(1)] };
      let t = 0;
      for (; t < 150 && g.ride() === o && o.phase === 'coming'; t += 1 / 30) {
        g.advance(1 / 30);
        const c = o.drv.st, h = R.inBox(c.x, c.y, c.z, c.h, o.C.half - 0.05, o.C.hw - 0.05);
        if (h && hits.length < 6) hits.push({ t: +t.toFixed(1), toEnd: +(c.end - c.s).toFixed(1), car: [+c.x.toFixed(2), +c.y.toFixed(2), +c.h.toFixed(2)], v: +c.v.toFixed(1), rail: h });
        if (Math.round(t * 30) % 60 === 0) await new Promise(r => setTimeout(r, 0));
      }
      out.t = +t.toFixed(0); out.phase = o.phase;
      // (still coming: what holds it, as the ride's check prints a ride's state: its reason, the junction and its light, what
      // it brakes for, and the head of the queue in front of it)
      if (o.phase === 'coming') { const d = o.drv.st, a = d.lineAt, bk = d.block; let hd = bk; for (let k = 0; k < 30 && hd && hd.front && (hd.why === 'car' || hd.why === 'held'); k++) hd = hd.front;
        out.held = { why: d.why, intent: d.intent || '', jn: d.junction || '', sig: a && a.j ? `${a.j.id} arm ${a.i}${a.j.scramble ? ' scr' : ''} ph${a.j.ph}/${a.phase} ${a.j.st} t${(+a.j.t).toFixed(0)}` : '', blk: bk ? `${bk.walker ? 'walker' : 'car'} at ${(+bk.x).toFixed(1)},${(+bk.y).toFixed(1)} v${(+(bk.v || 0)).toFixed(1)} ${bk.why || ''}` : '',
          head: hd && hd !== bk ? `${(+hd.x).toFixed(1)},${(+hd.y).toFixed(1)} ${hd.why || ''} still ${(+(hd.still || 0)).toFixed(0)} s${hd.lineArm ? ` at ${hd.lineArm.j.id} arm ${hd.lineArm.i}` : ''}` : '' }; }
      const c = o.drv.st, seat = o.C.seats[g.rideSeat(o)], fx = Math.sin(c.h), fy = Math.cos(c.h), l = Math.sign(seat.x || 1) * (o.C.hw + 0.05), f = seat.z;
      const dx = c.x + fx * f - fy * l, dy = c.y + fy * f + fx * l, ox = -fy * Math.sign(l), oy = fx * Math.sign(l);
      out.stop = [+c.x.toFixed(1), +c.y.toFixed(1)];
      out.door = R.across(dx + ox * 2.2, dy + oy * 2.2, dx - ox * 0.3, dy - oy * 0.3, c.z).slice(0, 2);
      out.hits = hits;
      out.blind = { takenBack, line: o.pickup.line, atOrder: blindAtOrder, moved: o.railMoved ?? null, loading: (g.hero().state() || []).filter(L => L.state === 'loading').map(L => L.id) }; // (the rails round the pick-up unknown when it was ordered, and whether it was sent on: rides.js railsLate)
      if (out.door.length) { const [rx, ry] = out.door[0]; out.why = { gameRail: (g.G.hero || []).some(h => h.rail && h.rail(rx, ry)), cells: (g.G.hero || []).map(h => h.railCells || 0), back: o.kerbBack || 0 }; }
      return out;
    }, [x, y, !!process.env.HAIL]);
    const fail = !r.skip && (r.hits.length || r.door.length || r.phase === 'coming');
    if (fail) bad++;
    const cause = r.skip ? '' : r.hits.length ? 'through a rail' : r.door.length ? `rail at the door (${r.why && r.why.gameRail ? 'known to the game' : 'not known to the game'}, ordered ${r.blind.takenBack ? 'as the last ride taken back where it stood' : r.blind.atOrder ? 'blind to the rails' : 'with the rails known'}, pick-up on line ${r.blind.line}${r.blind.loading && r.blind.loading.length ? `, ${r.blind.loading.join(' ')} loading` : ''}${r.blind.moved != null ? `, sent on ${r.blind.moved} m` : ''})` : r.phase === 'coming' ? `held ${r.held ? `by ${r.held.why} ${r.held.intent}` : ''}` : '';
    console.log(`${fail ? 'FAIL' : r.skip ? 'skip' : 'ok  '} from ${r.at.join(', ')}: ${cause ? `${cause}; ` : ''}${r.skip || `pick-up ${r.pickup.join(', ')}, ${r.phase} after ${r.t} s, stopped at ${r.stop.join(', ')}${r.held ? `; held: ${JSON.stringify(r.held)}` : ''}${r.hits.length ? `; through a rail ${JSON.stringify(r.hits)}` : ''}${r.door.length ? `; a rail between its door and the pavement at ${JSON.stringify(r.door)} ${JSON.stringify(r.why)}` : ''}`}`);
  }
  console.log(`rails read: ${await p.evaluate(() => window.__rails.points())} points`);
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
