// Your car driven at the guard rails a hero level draws (the owner's report, 27 November 2026: the car stood with the
// white pipes through its bonnet at the Scramble's kerb). At every few metres of rail, your car is put off it, facing it,
// and driven at it, W held, for two seconds of the game; then its body, as drawn, is held against the rails' points
// (tools/rails_drawn.js inBox, drawn in by 0.15 m). Exits 1 on a car with a rail inside it.
// Each drive is played twice: first with nothing solid to the car but its floor (nav.pushFence and nav.push, the walls'
// world, both off), then as the game has it. A drive counts ("live") only where the first goes through the rail: one held
// short of it without them tests nothing. The rails hold a car twice, as fences (nav.pushFence) and as the hero level's
// landmark solids (nav.push), so the old switch, pushFence off, stopped nothing, and the check passed with the rails' push
// taken out of cars.js (10 December 2026; docs/LEARNING.md, "Verify the verifiers"). The car is driven at each rail from
// both sides, the road's and the pavement's, and the check fails when fewer than LIVE (6) drives were live.
// And a rail's end in the car's flank, between two of the circles that hold the body (issue 315: three circles 1.35 m apart
// held a sedan's side only 0.58 m out at their middle, and a drive from the pavement met a rail's end there now and then):
// on four stretches of road away from the rails, a rail's end (a fence 1 cm across, nav.addFences) is put 0.17 m inside the
// flank, half way between the axis's middle circle and its front one, and the car is stepped; it must be pushed off it
// to its side, every time.
//   python3 -m http.server 8800 --directory web &
//   node tools/car_rail.js [level=scramble] [every=6]        (OFF=1: nothing solid in the second drive either, the
//                                                            counterexample, which must fail: tools/check_mutants.py;
//                                                            DRAW=1: every frame of the page drawn)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { railsInPage } = require('./rails_drawn');
const { skip } = require('./draw_skip');
const [,, LEVELS = 'scramble,miyamasu,scramblesq', EVERY = '3'] = process.argv;
(async () => {
  const TL = Date.now(), T = () => `${((Date.now() - TL) / 1000).toFixed(0)} s`;
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 900, height: 560 } });
  // (nothing here reads a picture: the drives read where the car stops, the rails are read from the levels' triangles. So
  // the page's own frames run without their draw calls (tools/draw_skip.js), and the levels' warm-up and upload have the
  // cores to themselves: on a session's machine the Scramble's level was ready in 22 s for 142 s, the whole check 79 s
  // for 286, 9 December 2026; DRAW=1: every frame drawn, as before)
  await skip(p, +(process.env.DRAW || 1000));
  p.on('console', m => { if (/^hero .*ready in/.test(m.text())) console.log(m.text()); });
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 300)}`));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1&overture=0#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 600000 });
  console.log(`the page: ${T()}`);
  await startPlay(p, { asIs: true });
  await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 200 && g.arriving && g.arriving(); i++) { g.settleArrival(); g.advance(0.1); } if (g.cine && g.cine.active) g.cine.skip(); });
  await p.evaluate(railsInPage);
  const R = { tried: 0, live: 0, through: [] };
  for (const LEVEL of LEVELS.split(',')) {
  const r = await p.evaluate(async ([id, EVERY, OFF]) => {
    const g = window.__game, H = g.hero(), L = H.levels.find(q => q.h.id === id), pl = g.player, FORCED = [[373.1, -950.7], [383.7, -975.7], [389.8, -948.2]];
    if (!L) return { err: `no level ${id}` };
    const [x, y] = L.h.at, f = g.nav.floorAt(x, y, (L.h.z ?? g.nav.terrain(x, y)) + 1);
    pl.x = x; pl.y = y; pl.z = f ? f.z : g.nav.terrain(x, y); pl.mode = 'foot';
    const t0 = Date.now();
    // (wall-clock: a level's model coming in: a load)
    while (Date.now() - t0 < 300000 && !(L.root && L.root.visible)) { g.frame(1 / 30); await new Promise(r => setTimeout(r, 200)); }
    const tLevel = Date.now() - t0;
    for (let t = 0; !g.myCar() && t < 120; t++) { await new Promise(r => setTimeout(r, 500)); g.frame(1 / 30); }
    const tCar = Date.now() - t0 - tLevel, td = Date.now();
    const mc = g.myCar(); if (!mc) return { err: 'no car' };
    window.__rails.levels();
    const all = []; for (const l of window.__rails.cells()) if (l[3] && Math.hypot(l[0] - x, l[1] - y) < L.h.r) all.push(l);
    const road = (px, py) => { const q = g.roadNet.nearest(px, py, 12); return q && q.d < 3.5; };
    const out = { rails: all.length, tried: 0, live: 0, through: [] }, done = new Set();
    let m = 0;
    for (const [px, py, pz] of all) {
      const k = `${Math.floor(px / 3)},${Math.floor(py / 3)}`; if (done.has(k)) continue; done.add(k);
      // (and, whatever EVERY picks, the rails where a drive was seen to end inside the car: the Scramble subway entrance's
      // guard, a landmark's rail, at 373.1,-950.7 and its end post at 383.7,-975.7, from the pavement, issue 315)
      const forced = FORCED.some(f => Math.hypot(f[0] - px, f[1] - py) < 2.5);
      if (m++ % EVERY && !forced) continue;
      if (forced) (out.forced = out.forced || []).push([+px.toFixed(1), +py.toFixed(1)]);
      // (the rail's way here, and the side of it the road is on)
      const P = all.filter(q => Math.abs(q[0] - px) < 1.2 && Math.abs(q[1] - py) < 1.2);
      let sxx = 0, sxy = 0, syy = 0, mx = 0, my = 0; for (const q of P) { mx += q[0]; my += q[1]; } mx /= P.length; my /= P.length;
      for (const q of P) { const dx = q[0] - mx, dy = q[1] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
      const a = 0.5 * Math.atan2(2 * sxy, sxx - syy), ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      // (the road's side, the car 5 m off; and the pavement's, the car's nose a metre off, where no kerb stands between)
      let side = 0; for (const sgn of [1, -1]) if (road(px + nx * sgn * 5, py + ny * sgn * 5)) { side = sgn; break; }
      if (!side) continue;
      for (const [sd, off] of [[side, 5], [-side, mc.C.half + 1]]) {
        const sx = px + nx * sd * off, sy = py + ny * sd * off, fl = g.nav.floorAt(sx, sy, pz + 1), h = Math.atan2(px - sx, py - sy);
        if (!fl || Math.abs(fl.z - pz) > 0.6) continue;
        if (window.__rails.inBox(sx, sy, fl.z, h, mc.C.half + 0.1, mc.C.hw + 0.1)) continue; // (a start with a rail in the body already, where the rail turns a corner: no drive at it)
        // (nor one with a wall in it: set 2.3 m into the wall of the subway entrance at 392,-953, in a pocket narrower than
        // the car between it and the rail, the car was pushed out of the wall into the rail in its first frames, standing,
        // a place no car can be driven to: car_rail on the runners, 12 December 2026)
        { const fx = Math.sin(h), fy = Math.cos(h); let inWall = false; for (let o = -(mc.C.half - mc.C.hw); o <= mc.C.half - mc.C.hw + 1e-6 && !inWall; o += 0.5) { const cx = sx + fx * o, cy = sy + fy * o, q = g.nav.push(cx, cy, fl.z, mc.C.hw, 1.6); inWall = Math.hypot(q.x - cx, q.y - cy) > 0.3; } if (inWall) continue; }
        // (W held for two seconds from a stand: where it ends, whether a rail is in it, whether it is over on the far side)
        const drive = () => {
          if (g.player.mode === 'car') g.exitCar();
          // (nobody of the traffic within 30 m, as far as one comes in the drive: put down where a car of the traffic stood, it
          // was pushed out of it, 3.4 m in a tenth of a second, and into the rail it was to be driven at: 1 drive of 76 at
          // Miyamasu on the train's runner, 21 December 2026)
          for (const c of g.cars.C) if (c.line >= 0 && Math.hypot(c.x - sx, c.y - sy) < 30) { c.park = null; c.why = ''; g.cars.take(c); }
          Object.assign(mc.D.st, { x: sx, y: sy, z: fl.z, h, v: 0, speed: 0, vx: 0, vy: 0, r: 0 }); mc.C.place(sx, sy, fl.z, h);
          g.player.mode = 'foot'; g.player.x = sx + 1.5; g.player.y = sy; g.enterCar();
          if (g.player.mode !== 'car') return null;
          // (the body against the rails at every frame of the drive, not only where it ends: a rail in the car at any
          // moment is a car through a rail, and one that slips by a rail's end, or through a gap left for a crossing, is not)
          const st = mc.D.st, body = () => window.__rails.inBox(st.x, st.y, st.z, st.h, mc.C.half - 0.15, mc.C.hw - 0.15);
          let hit = null, hitAt = null;
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true }));
          for (let i = 0; i < 60; i++) { g.frame(1 / 30); if (!hit && (hit = body())) hitAt = { i, x: +st.x.toFixed(2), y: +st.y.toFixed(2), z: +st.z.toFixed(2), h: +st.h.toFixed(3), v: +(st.v || 0).toFixed(2) }; }
          window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w', bubbles: true }));
          for (let i = 0; i < 10; i++) { g.frame(1 / 30); if (!hit && (hit = body())) hitAt = { i: 60 + i, x: +st.x.toFixed(2), y: +st.y.toFixed(2), z: +st.z.toFixed(2), h: +st.h.toFixed(3), v: +(st.v || 0).toFixed(2) }; }
          return { st: { x: st.x, y: st.y }, hit, hitAt, through: !!hit, gap: +(Math.hypot(st.x - px, st.y - py) - mc.C.half).toFixed(1), went: +Math.hypot(st.x - sx, st.y - sy).toFixed(1) };
        };
        const keep = g.nav.pushFence;
        const kp = g.nav.push, none = () => { g.nav.pushFence = null; g.nav.push = (x, y) => ({ x, y }); }, back = () => { g.nav.pushFence = keep; g.nav.push = kp; };
        none(); const without = drive(); back();
        if (OFF) none();
        const d = without && drive(); back();
        if (!d) continue;
        out.tried++;
        const live = without.through; if (live) out.live++;
        (out.end || (out.end = [])).push([sd === side ? 'road' : 'pave', d.gap, d.went, live ? 'live' : 'held']);
        if (live && d.through) out.through.push({ at: [+px.toFixed(1), +py.toFixed(1)], from: sd === side ? 'road' : 'pavement', car: [+d.st.x.toFixed(1), +d.st.y.toFixed(1)], pt: d.hit ? d.hit.map(v => +v.toFixed(2)) : null, hitAt: d.hitAt, start: [+sx.toFixed(2), +sy.toFixed(2), +h.toFixed(3)] });
      }
    }
    Object.assign(out, { level_s: Math.round(tLevel / 1000), car_s: Math.round(tCar / 1000), drives_s: Math.round((Date.now() - td) / 1000) });
    return out;
  }, [LEVEL, +EVERY, !!process.env.OFF]);
  console.log(LEVEL, JSON.stringify(r), T());
  if (r.err) R.err = r.err; else { R.tried += r.tried; R.live += r.live; R.through.push(...r.through); }
  }
  // (a rail's end in the flank between the body's circles: issue 315)
  R.flank = await p.evaluate(() => {
    const g = window.__game, mc = g.myCar(), st = mc.D.st, C = mc.C, out = [], X = 368, Y = -1002, spots = [];
    for (const l of g.roadNet.L) {
      const n = l.pts.length / 3;
      for (let k = 1; k < n - 1; k++) {
        const qx = l.pts[3 * k], qy = l.pts[3 * k + 1], d = Math.hypot(qx - X, qy - Y);
        if (d < 120 || d > 260) continue;
        const h = Math.atan2(l.pts[3 * k + 3] - l.pts[3 * k - 3], l.pts[3 * k + 4] - l.pts[3 * k - 2]), fl = g.nav.floorAt(qx, qy, l.pts[3 * k + 2] + 1);
        if (fl && !spots.some(q => Math.hypot(q[0] - qx, q[1] - qy) < 30)) spots.push([qx, qy, fl.z, h]);
      }
      if (spots.length >= 14) break;
    }
    // (four with a rail's end, nav.addFences; four with a wall's, a landmark's solid: a thin rail a landmark draws, the
    // Scramble's subway entrance's guard, which the walls' push holds, not the rails')
    // (on a stretch with no traffic within 11 m, waited for up to 20 s of the game, or the next stretch: set down on a car stopped
    // there, yours was put 3 m along, out of it and past the wall's end, ride2 of run 52017690684)
    const busy = (x, y) => g.cars.live.some(c => c.line >= 0 && Math.hypot(c.x - x, c.y - y) < 11);
    spots.forEach(([x, y, z, h]) => {
      const i = out.length; if (i >= 8) return;
      for (let k = 0; k < 600 && busy(x, y); k++) g.frame(1 / 30);
      if (busy(x, y)) return;
      const s = i % 2 ? -1 : 1, fx = Math.sin(h), fy = Math.cos(h), u = (C.half - C.hw) / 2, w = s * (C.hw - 0.17), kind = i < 4 ? 'rail' : 'wall';
      const px = x + fx * u + fy * w, py = y + fy * u - fx * w;
      if (g.player.mode === 'car') g.exitCar();
      Object.assign(st, { x, y, z, h, v: 0, speed: 0, vx: 0, vy: 0, r: 0 }); mc.C.place(x, y, z, h);
      if (kind === 'rail') g.nav.addFences([[px - 0.005, py - 0.005, px + 0.005, py + 0.005, z + 0.2, z + 1.0]]);
      else g.nav.col.addBox(px - 0.005, py - 0.005, px + 0.005, py + 0.005, z + 0.2, z + 1.0, g.nav.LANDMARK);
      g.player.mode = 'foot'; g.player.x = x + 3; g.player.y = y; g.enterCar();
      for (let k = 0; k < 20; k++) g.frame(1 / 30);
      const du = (px - st.x) * Math.sin(st.h) + (py - st.y) * Math.cos(st.h), dw = (px - st.x) * Math.cos(st.h) - (py - st.y) * Math.sin(st.h);
      out.push({ kind, at: [+x.toFixed(1), +y.toFixed(1)], side: s, du: +du.toFixed(2), dw: +dw.toFixed(2), inside: Math.abs(du) < C.half - 0.15 && Math.abs(dw) < C.hw - 0.15 });
    });
    return out;
  });
  console.log('flank', JSON.stringify(R.flank));
  const flankIn = (R.flank || []).filter(f => f.inside), flankFew = (R.flank || []).filter(f => f.kind === 'rail').length < 4 || (R.flank || []).filter(f => f.kind === 'wall').length < 4;
  // (the drives the rails had to stop: fewer than LIVE and the check could not tell a rail from none)
  const r = R, LIVE = +(process.env.LIVE || 6), dead = !r.err && r.live < LIVE, bad = r.err || r.through.length || dead || flankIn.length || flankFew;
  console.log(r.err ? `FAIL car_rail: ${r.err}`
    : flankIn.length ? `FAIL car_rail: a ${flankIn[0].kind}'s end left in the car's flank between the body's circles, ${flankIn.length} of ${r.flank.length} (${JSON.stringify(flankIn[0])})`
    : flankFew ? `FAIL car_rail: too few stretches of road for the flank test (${(r.flank || []).length}; four with a rail's end and four with a wall's)`
    : r.through.length ? `FAIL car_rail: ${r.through.length} of ${r.live} drives the rails had to stop ended with a rail inside the car`
    : dead ? `FAIL car_rail: only ${r.live} of ${r.tried} drives reached a rail without it (under ${LIVE}): the check tests nothing`
    : `ok   car_rail: ${r.tried} drives at the rails, ${r.live} of them through a rail that was not solid, none through one that was; a rail's end in the flank pushed off ${r.flank.length} times of ${r.flank.length}`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
