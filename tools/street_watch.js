// The street watched as a player's page watches it (web/telemetry.js `watch`, version 11), every step of a world
// played without drawing: at the Scramble and each crossing within RANGE m of it, the player stood on a kerb and then
// in the carriageway, the crowd and the traffic running round them. Counts what the watch finds:
//   clip    walker in walker, walker in the player, a walker's middle in a building's solid or a post;
//   yield   a vehicle within a body's width of a person, by vehicle (bus, taxi, car) and by what it was doing (stopped,
//           slowing, moving) and whether its body was in the person (_into);
// with the places, so that a still can be taken where they gather. Exits 1 on a vehicle moving into a person (a car
// that drove through someone), on more than CLIP_MAX walker clips a minute, or more than SOLID_MAX s a minute of walkers in
// a solid or a post of any kind, signal poles too (before the square's walkers were gated on walls and posts, 11 s a minute
// at the Scramble; after, 0.1; with the footways' walkers gated the same way and the square's every move, issue 277, under
// 0.1 with signal poles counted).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/street_watch.js [WxH=1440x900] [seconds at each stand=40]
// The first 2 s at each stand are left out of what the vehicles did by the player: they are put down there, beside or in
// front of a car on the move, which no driver could have seen coming (walkers and solids are counted from the first step).
// env: RANGE=m (150), CENTRE=x,y (370,-1000: the Scramble is the scramble nearest it), PLACES=x,y;x,y (instead of the crossings found), EXTRA=x,y;x,y (as well as them), CLIP_MAX (2 s a minute), SOLID_MAX (0.5 s a minute, solids and posts together), TRACE=1 (every finding)
const { chromium, devices } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock'); // (GAME_TIME=17:57: the hour the checks play the roads at)
const [,, size = '1440x900', SECS = '40'] = process.argv;
const [W, H] = size.split('x').map(Number), PHONE = W < 600;
const RANGE = +(process.env.RANGE || 150), CLIP_MAX = +(process.env.CLIP_MAX || 2), SOLID_MAX = +(process.env.SOLID_MAX || 0.5);
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext(PHONE ? { ...devices['iPhone 13'], viewport: { width: W, height: H } } : { viewport: { width: W, height: H } });
  const p = await ctx.newPage();
  let bad = 0;
  p.on('pageerror', e => { bad++; console.log('pageerror', String(e).slice(0, 300)); });
  if (process.env.TRACE) p.on('console', m => { if (/^\{"kind"/.test(m.text())) console.log(m.text()); });
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.OETelemetry && window.OETelemetry.watch', null, { timeout: 600000, polling: 500 });
  await p.evaluate(() => window.__game.lateReady && window.__game.lateReady());
  await startPlay(p);
  await p.waitForTimeout(2000);
  const places = await p.evaluate(([RANGE, given, C, EXTRA]) => {
    const g = window.__game, J = g.junctions.J;
    const named = s => s.split(';').filter(Boolean).map(s => { const [x, y] = s.split(',').map(Number); return { name: `${x},${y}`, x, y }; });
    if (given) return named(given);
    const scr = J.filter(j => j.scramble).sort((a, b) => Math.hypot(a.x - C[0], a.y - C[1]) - Math.hypot(b.x - C[0], b.y - C[1]))[0]; // (the Scramble: the one by Hachiko)
    return J.filter(j => (j.sig || j.scramble) && Math.hypot(j.x - scr.x, j.y - scr.y) < RANGE)
      .sort((a, b) => Math.hypot(a.x - scr.x, a.y - scr.y) - Math.hypot(b.x - scr.x, b.y - scr.y))
      .map(j => ({ name: `${j.scramble ? 'scramble' : 'junction'} ${j.id} (${Math.round(j.x)},${Math.round(j.y)})`, x: j.x, y: j.y })).concat(named(EXTRA));
  }, [RANGE, process.env.PLACES || null, (process.env.CENTRE || '370,-1000').split(',').map(Number), process.env.EXTRA || '']);
  console.log(`${places.length} places within ${RANGE} m of the Scramble, ${SECS} s at each of two stands, ${PHONE ? 'phone' : 'desktop'} ${size}`);
  const total = { steps: 0, by: {}, into: [], solid: [], walker: 0, fast: 0, fastV: 0, went: 0 };
  for (const pl of places) {
    for (const stand of ['kerb', 'road']) {
      const r = await p.evaluate(async ([pl, stand, SECS, TRACE]) => {
        const g = window.__game, P = g.player, nav = g.nav, w = window.OETelemetry.watch;
        // the stand: the walkable point nearest the junction's middle that is a footway (kerb) or the carriageway (road)
        let best = null;
        for (let r = 0; r <= 30 && !best; r += 1) for (let a = 0; a < 16; a++) {
          const x = pl.x + r * Math.cos(a * Math.PI / 8), y = pl.y + r * Math.sin(a * Math.PI / 8), z = nav.terrain(x, y);
          const ok = nav.walk(x, y, z + 0.5, true).ok, road = g.crowd.crossings.road(x, y);
          if (ok && (stand === 'road' ? road : !road)) { best = { x, y, z }; break; }
        }
        if (!best) return { error: `no ${stand} stand near ${pl.name}` };
        Object.assign(P, { x: best.x, y: best.y, z: best.z, speed: 0, vz: 0, ground: true });
        w.reset();
        const by = {}, into = [], solid = [], seen = new Map(), passes = [];
        const steps = Math.round(SECS * 30);
        let walker = 0, fast = 0, fastV = 0, settled = 0; const went = new Set(); const SETTLE = 60; // (the first 2 s at a stand)
        for (let k = 0; k < steps; k++) {
          g.frame(1 / 30);
          if (stand === 'road') Object.assign(P, { x: best.x, y: best.y, speed: 0 }); // (held there: a player stood in the road)
          // (each vehicle whose box comes within 1 m of the player's body, 0.25 m round their middle, faster than a walking pace,
          // 1.5 m/s: a pass the law asks to be slow or wide, #276; by step and the fastest)
          if (k >= SETTLE) for (const c of g.cars.live) {
            if (!(c.line >= 0) || Math.abs(c.x - P.x) > c.half + 2 || Math.abs(c.y - P.y) > c.half + 2 || Math.abs((c.z || 0) - (P.z || 0)) > 2) continue;
            const fx = Math.sin(c.h), fy = Math.cos(c.h), dx = P.x - c.x, dy = P.y - c.y, ea = Math.max(0, Math.abs(dx * fx + dy * fy) - c.half), eb = Math.max(0, Math.abs(-dx * fy + dy * fx) - c.hw);
            const clear = Math.hypot(ea, eb) - 0.25, v = Math.abs(c.v || 0);
            if (clear < 1 && v > 1.5 && dx * fx + dy * fy > -c.half) { fast++; if (v > fastV) fastV = v; } // (the player abeam of it or ahead: not one it drives away from)
          }
          // (the traffic still going: the cars that went by within 12 m of the stand at over 2 m/s, each once)
          for (const c of g.cars.live) if (c.line >= 0 && Math.abs(c.v) > 2 && Math.hypot(c.x - P.x, c.y - P.y) < 12) went.add(c);
          for (const f of w.step(g, k / 30, true)) {
            if (k < SETTLE && f.kind === 'yield' && f.who === 'player') { settled++; continue; } // (the player put down beside a car on the move: no driver could have seen them)
            const sub = f.kind === 'clip' ? `clip ${f.what}` : f.kind === 'yield' ? `${f.vehicle} ${f.how}${f.into > 0 ? ' into' : ''} ${f.who}` : `guide ${f.how}`;
            by[sub] = (by[sub] || 0) + 1;
            if (f.kind === 'clip' && f.what === 'walker') walker++;
            // (one case a place and a second: a body stood in for many steps is one case)
            const key = `${sub}|${Math.round(f.x / 2)},${Math.round(f.y / 2)}`, at = seen.get(key);
            if (at != null && k - at < 60) { seen.set(key, k); continue; }
            seen.set(key, k);
            if (f.kind === 'yield' && f.into > 0 && f.how === 'moving' && into.length < 20) {
              // (with what the driver was doing: the car whose box is nearest the person)
              let car = null, bd = 1e9;
              for (const c of g.cars.live) { if (!(c.line >= 0)) continue; const d = Math.hypot(c.x - f.x, c.y - f.y); if (d < bd) { bd = d; car = c; } }
              const r2 = v => +(+v || 0).toFixed(2);
              into.push(Object.assign({ t: +(k / 30).toFixed(1) }, f, car ? { car: { v: r2(car.v), why: car.why, heldBy: car.heldBy, mv: !!car.mv, sq: !!car.squeezing, pw: r2(car.pw), who: car.who, tangle: r2(car.tangleT), post: r2(car.postPass), back: r2(car.backoff), half: r2(car.half) } } : {}));
            }
            if (f.kind === 'yield' && f.who === 'player' && f.how !== 'stopped') passes.push([+(k / 30).toFixed(1), f.vehicle, f.how, f.v, f.gap, f.into, f.why || '']);
            if (f.kind === 'clip' && f.what !== 'walker' && f.what !== 'player' && solid.length < 20) solid.push(f); // (a solid, or a post of any kind: a signal pole too, issue 277)
            if (TRACE) console.log(JSON.stringify(f));
          }
          if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
        }
        return { at: [+best.x.toFixed(1), +best.y.toFixed(1)], steps, by, into, solid, walker, passes, fast, fastV: +fastV.toFixed(1), went: went.size, settled };
      }, [pl, stand, +SECS, !!process.env.TRACE]);
      if (r.error) { console.log(`  ${pl.name} ${stand}: ${r.error}`); continue; }
      total.steps += r.steps; total.walker += r.walker; total.fast += r.fast; total.fastV = Math.max(total.fastV, r.fastV); total.went += r.went;
      for (const k in r.by) total.by[k] = (total.by[k] || 0) + r.by[k];
      total.into.push(...r.into.map(f => Object.assign({ place: pl.name, stand }, f))); total.solid.push(...r.solid.map(f => Object.assign({ place: pl.name, stand }, f)));
      console.log(`  ${pl.name} ${stand} at ${r.at}: ${r.went} cars went by; ${JSON.stringify(r.by)}${r.settled ? ` (${r.settled} steps of the first 2 s left out, a car beside the player as they were put down)` : ''}${r.fast ? ` fast within 1 m: ${r.fast} steps, up to ${r.fastV} m/s` : ''}`);
      for (const f of r.into) console.log('     moving into a person:', JSON.stringify(f));
      // (each vehicle that came within half a metre of the player on the move, once a place and a second: [t, kind, how, m/s, gap m, into m, why])
      if (r.passes.length) console.log('     past the player on the move:', JSON.stringify(r.passes.slice(0, 12)));
    }
  }
  const mins = total.steps / 30 / 60, rate = total.walker / 30 / mins, solidRate = Object.keys(total.by).filter(k => /^clip /.test(k) && k !== 'clip walker' && k !== 'clip player').reduce((t, k) => t + total.by[k], 0) / 30 / mins; // (walker clips, and walkers in a solid or a post of any kind, the junctions' signal poles among them, in walker-seconds a minute: issue 277)
  console.log(`\n${mins.toFixed(1)} min of world; finding-steps (1/30 s each):`, JSON.stringify(total.by));
  console.log(`cars that went by within 12 m of the stands at over 2 m/s: ${total.went}`);
  console.log(`vehicles past the player within 1 m faster than 1.5 m/s: ${total.fast} steps, the fastest ${total.fastV} m/s`);
  console.log(`walker in walker: ${rate.toFixed(2)} s a minute (limit ${CLIP_MAX}); walkers in a solid or a post: ${solidRate.toFixed(2)} s a minute in ${total.solid.length} cases (limit ${SOLID_MAX}); vehicles moving into a person: ${total.into.length} cases`);
  for (const f of total.solid.slice(0, 10)) console.log(`  in a ${f.what}:`, JSON.stringify(f));
  const fail = bad || total.into.length || solidRate > SOLID_MAX || rate > CLIP_MAX;
  console.log(fail ? 'FAIL' : 'ok');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
