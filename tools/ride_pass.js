// Does a ride's car pass a person beside its way as the traffic does? A ride is ordered on the walk; while it comes at
// speed, you are set in the carriageway beside its way ahead, a metre from where its side will pass (as one of the
// Scramble's crossers stands on its kerbs' edge), and the world stepped on: abeam of you it must be down to a walk.
// The ride's driver braked only for someone on its way and came round the Scramble at 6 m/s past its crossers, one
// stepping into its bonnet (ride_people's "a car in a person", 25 failures from November to December 2026); the rule is
// now the traffic's own (actors.js passPerson), and this is that case forced every run.
//   GAME_TIME=17:57 xvfb-run -a node tools/ride_pass.js shibuya         PORT (8800)
// Exits 1 if no ride came at speed, if it passed you faster than V_MAX, or if it was ever in you.
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const [,, city = 'shibuya'] = process.argv;
const V_MAX = +(process.env.V_MAX || 1.5); // m/s abeam of you, a metre clear of its side: the rule's walk, 1.2, and a little (beside its back half, outside the box its way's points made, it went at 1.6 to 2.6 and speeding up)

(async () => {
  const b = await chromium.launch(process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 800, height: 500 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 400)));
  await pinClock(p, city);
  await p.addInitScript(seed => { let x = seed >>> 0 || 1; Math.random = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }, +(process.env.SEED || 1));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 400000 });
  await p.evaluate(() => window.__game.lateReady && window.__game.lateReady());
  await startPlay(p);
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const r = await p.evaluate(V_MAX => {
    const g = window.__game, out = { tries: [] };
    for (let t = 0; g.arriving() && t < 10; t += 0.25) g.advance(0.25);
    // (tries: a ride that comes slowly the whole way, or along a way with no carriageway beside it, is ordered again. The
    // ride is the nearest car that can come in time (rides.js rideFromAround), most often 55 to 75 m of way from you, and
    // in Shibuya's slow streets from the 40 to 110 m ring. A fixed 70 m of way at 5 m/s was there in one ride of two or
    // three here, and in none of ten on a runner at train-5 (49e2acc1: every try "waiting", len0 55 and 65, vmax 0, read
    // there as the traffic stood still); so the way asked is what the judging needs, need below, about 50 m. Ten tries,
    // and no more than fifteen minutes of the game's time in all)
    const t0 = g.t ? g.t() : 0;
    for (let attempt = 0; attempt < 10 && (!g.t || g.t() - t0 < 900); attempt++) {
      const pl = g.player, home = [pl.x, pl.y, pl.z], dest = g.destinations(pl.x, pl.y)[attempt % 3];
      let o = null;
      for (let i = 0; i < 4 && !o; i++) { if (dest && g.orderRide(dest) && g.ride() && g.ride().phase === 'coming') o = g.ride(); else g.advance(5); }
      if (!o) { out.tries.push({ why: 'no ride came' }); continue; }
      // (on its way at speed, far enough from where it pulls in for you that it is not braking for that)
      let set = null; const seen = { len0: null, vmax: 0, why: {} };
      for (let t = 0; t < 150 && !set && g.ride() === o && o.phase === 'coming'; t += 0.5) {
        g.advance(0.5);
        const st = o.drv.st;
        if (seen.len0 == null) seen.len0 = Math.round(st.end - st.s);
        // (the way it needs left: to where you are set, ten of its points ahead, past you by its length, and 32 m more, outside
        // the 30 m in which a ride stood for a person pulls in where it is, cars.js; and the half minute's probes beside its body)
        const need = 10 * st.pst + o.C.half + 32;
        seen.need = Math.round(need);
        if (st.end - st.s >= need) { seen.vmax = Math.max(seen.vmax, +st.v.toFixed(1)); if (st.v < 5) { const w = String(st.why || '?').replace(/[0-9.]+/g, 'n'); seen.why[w] = (seen.why[w] || 0) + 1; } }
        if (st.v < 5 || st.end - st.s < need || st.np < 14) continue;
        const k = 10, x = st.ps[2 * k], y = st.ps[2 * k + 1], x1 = st.ps[2 * k + 2], y1 = st.ps[2 * k + 3], l = Math.hypot(x1 - x, y1 - y) || 1, nx = -(y1 - y) / l, ny = (x1 - x) / l;
        const off = o.C.hw + 0.25 + 0.8; // (a metre short of a metre clear of its side: passed at a walk, PASS_WALK)
        for (const sd of [1, -1]) {
          const px = x + nx * off * sd, py = y + ny * off * sd, cw = g.nav.carriageway ? g.nav.carriageway(px, py) : null, f = g.nav.floorAt(px, py, st.z + 1);
          if (cw === false || !f || Math.abs(f.z - st.z) > 0.6) continue;
          pl.x = px; pl.y = py; pl.z = f.z; pl.vx = pl.vy = 0;
          set = { at: [+px.toFixed(1), +py.toFixed(1)], car: [+st.x.toFixed(1), +st.y.toFixed(1)], v: +st.v.toFixed(1), side: sd, cw };
          break;
        }
      }
      if (!set) { out.tries.push({ why: 'no ride at speed with the carriageway beside its way', phase: o.phase, ...seen }); g.cancelRide && g.cancelRide(); pl.x = home[0]; pl.y = home[1]; pl.z = home[2]; g.advance(2); continue; }
      // (asked about you: passed at a speed, st.pv, or waited for as one in its way, its gap's blocker a walker. Beside the nose
      // where its line bends towards you, you are nearer than it passes anyone, and it stands for you: ride1 on main, 23 December 2026)
      const asked = st => st.pv < Infinity || !!(st.block && st.block.walker);
      // stepped on: its speed while its body is abeam of you, and whether it was ever in you
      let vAbeam = -1, inYou = 0, passed = false, why = '', loose = 0, looseAt = null;
      const fp = [pl.x, pl.y];
      for (let i = 0; i < 30 * 12 && !passed; i++) {
        g.frame(1 / 30);
        pl.x = fp[0]; pl.y = fp[1];
        const st = o.drv.st, fx = Math.sin(st.h), fy = Math.cos(st.h), dx = pl.x - st.x, dy = pl.y - st.y, along = dx * fx + dy * fy, across = -dx * fy + dy * fx;
        if (Math.abs(along) < o.C.half - 0.3) { // (its body beside you, not its tail as it draws away)
          if (st.v > vAbeam) { vAbeam = st.v; why = st.why || ''; }
          // (and at every step of it the rule asked, the speed it may pass you at in its driver's st.pv: a step free of it,
          // beside its back half, is a car let speed up past you, however little it had gained by the time it was by, which
          // its speed alone showed one run in two)
          if (!asked(st)) { loose++; if (!looseAt) looseAt = { along: +along.toFixed(2), v: +st.v.toFixed(2), why: st.why || '' }; }
        }
        if (Math.abs(along) < o.C.half && Math.abs(across) < o.C.hw + 0.05) inYou++;
        if (along < -o.C.half - 1) passed = true;
      }
      // (and you set beside its body, both sides, every half metre from its nose to its tail, a step each: the rule asked
      // at every one, st.pv. Whether the box its way's points make leaves out a spot beside its back half turns on the
      // road's heading and the side, so the run past you alone missed it one run in two)
      const unasked = [];
      for (const sd2 of [1, -1]) for (let a = o.C.half - 0.3; a >= -(o.C.half - 0.3); a -= 0.5) {
        const st = o.drv.st, fx = Math.sin(st.h), fy = Math.cos(st.h), off = o.C.hw + 0.25 + 0.8;
        pl.x = st.x + fx * a - fy * sd2 * off; pl.y = st.y + fy * a + fx * sd2 * off;
        g.frame(1 / 30);
        if (o.drv.st.end - o.drv.st.s < 30) break;
        if (!asked(o.drv.st)) unasked.push([+a.toFixed(1), sd2]);
      }
      return Object.assign(out, { set, vAbeam: +vAbeam.toFixed(2), why, inYou, passed, loose, looseAt, unasked });
    }
    return out;
  }, V_MAX);
  console.log(JSON.stringify(r));
  let bad = 0;
  const fail = m => { bad++; console.log('FAIL ' + m); };
  if (!r.set) fail(`no ride came at speed along a way with the carriageway beside it (${JSON.stringify(r.tries)})`);
  else {
    if (r.inYou) fail(`the ride's car was in you, standing beside its way: ${r.inYou} steps (${JSON.stringify(r.set)})`);
    if (r.vAbeam > V_MAX) fail(`the ride passed you at ${r.vAbeam} m/s, standing in the road a metre from its side (at most ${V_MAX}: the traffic's walk, 1.2), braking for "${r.why}"`);
    if (r.unasked && r.unasked.length) fail(`set beside its body, you were not asked about by its driver at ${r.unasked.length} spot(s) (along, side): ${JSON.stringify(r.unasked.slice(0, 6))}`);
    if (r.loose) fail(`beside you, its body passing, the ride's driver did not ask the rule about you on ${r.loose} step(s): first ${JSON.stringify(r.looseAt)}`);
    if (r.vAbeam < 0 && r.passed === false) console.log(`(it never came abeam of you in 12 s: stopped short, ${r.why})`);
    if (!bad) console.log(`ok   a ride came at ${r.set.v} m/s and passed you at ${r.vAbeam} m/s, standing in the road beside its way ("${r.why}")`);
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
