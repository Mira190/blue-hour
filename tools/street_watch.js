// The street watched as a player's page watches it (web/telemetry.js `watch`, version 10), every step of a world
// played without drawing: at the Scramble and each crossing within RANGE m of it, the player stood on a kerb and then
// in the carriageway, the crowd and the traffic running round them. Counts what the watch finds:
//   clip    walker in walker, walker in the player, a walker's middle in a building's solid or a post;
//   yield   a vehicle within a body's width of a person, by vehicle (bus, taxi, car) and by what it was doing (stopped,
//           slowing, moving) and whether its body was in the person (_into);
// with the places, so that a still can be taken where they gather. Exits 1 on a vehicle moving into a person (a car
// that drove through someone), on more than CLIP_MAX walker clips a minute, or more than SOLID_MAX s a minute of walkers in
// a solid (before the square's walkers were gated on walls and posts, 11 s a minute at the Scramble; after, 0.1: what is
// left is issue 277's).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/street_watch.js [WxH=1440x900] [seconds at each stand=40]
// env: RANGE=m (150), CENTRE=x,y (370,-1000: the Scramble is the scramble nearest it), PLACES=x,y;x,y (instead of the crossings found), CLIP_MAX (2 s a minute), SOLID_MAX (1 s a minute), TRACE=1 (every finding)
const { chromium, devices } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock'); // (GAME_TIME=17:57: the hour the checks play the roads at)
const [,, size = '1440x900', SECS = '40'] = process.argv;
const [W, H] = size.split('x').map(Number), PHONE = W < 600;
const RANGE = +(process.env.RANGE || 150), CLIP_MAX = +(process.env.CLIP_MAX || 2), SOLID_MAX = +(process.env.SOLID_MAX || 1);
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
  const places = await p.evaluate(([RANGE, given, C]) => {
    const g = window.__game, J = g.junctions.J;
    if (given) return given.split(';').map(s => { const [x, y] = s.split(',').map(Number); return { name: `${x},${y}`, x, y }; });
    const scr = J.filter(j => j.scramble).sort((a, b) => Math.hypot(a.x - C[0], a.y - C[1]) - Math.hypot(b.x - C[0], b.y - C[1]))[0]; // (the Scramble: the one by Hachiko)
    return J.filter(j => (j.sig || j.scramble) && Math.hypot(j.x - scr.x, j.y - scr.y) < RANGE)
      .sort((a, b) => Math.hypot(a.x - scr.x, a.y - scr.y) - Math.hypot(b.x - scr.x, b.y - scr.y))
      .map(j => ({ name: `${j.scramble ? 'scramble' : 'junction'} ${j.id} (${Math.round(j.x)},${Math.round(j.y)})`, x: j.x, y: j.y }));
  }, [RANGE, process.env.PLACES || null, (process.env.CENTRE || '370,-1000').split(',').map(Number)]);
  console.log(`${places.length} places within ${RANGE} m of the Scramble, ${SECS} s at each of two stands, ${PHONE ? 'phone' : 'desktop'} ${size}`);
  const total = { steps: 0, by: {}, into: [], solid: [], walker: 0 };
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
        let walker = 0;
        for (let k = 0; k < steps; k++) {
          g.frame(1 / 30);
          if (stand === 'road') Object.assign(P, { x: best.x, y: best.y, speed: 0 }); // (held there: a player stood in the road)
          for (const f of w.step(g, k / 30, true)) {
            const sub = f.kind === 'clip' ? `clip ${f.what}` : f.kind === 'yield' ? `${f.vehicle} ${f.how}${f.into > 0 ? ' into' : ''} ${f.who}` : `guide ${f.how}`;
            by[sub] = (by[sub] || 0) + 1;
            if (f.kind === 'clip' && f.what === 'walker') walker++;
            // (one case a place and a second: a body stood in for many steps is one case)
            const key = `${sub}|${Math.round(f.x / 2)},${Math.round(f.y / 2)}`, at = seen.get(key);
            if (at != null && k - at < 60) { seen.set(key, k); continue; }
            seen.set(key, k);
            if (f.kind === 'yield' && f.into > 0 && f.how === 'moving' && into.length < 20) into.push(Object.assign({ t: +(k / 30).toFixed(1) }, f));
            if (f.kind === 'yield' && f.who === 'player' && f.how !== 'stopped') passes.push([+(k / 30).toFixed(1), f.vehicle, f.how, f.v, f.gap, f.into, f.why || '']);
            if (f.kind === 'clip' && f.what === 'solid' && solid.length < 20) solid.push(f);
            if (TRACE) console.log(JSON.stringify(f));
          }
          if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
        }
        return { at: [+best.x.toFixed(1), +best.y.toFixed(1)], steps, by, into, solid, walker, passes };
      }, [pl, stand, +SECS, !!process.env.TRACE]);
      if (r.error) { console.log(`  ${pl.name} ${stand}: ${r.error}`); continue; }
      total.steps += r.steps; total.walker += r.walker;
      for (const k in r.by) total.by[k] = (total.by[k] || 0) + r.by[k];
      total.into.push(...r.into.map(f => Object.assign({ place: pl.name, stand }, f))); total.solid.push(...r.solid.map(f => Object.assign({ place: pl.name, stand }, f)));
      console.log(`  ${pl.name} ${stand} at ${r.at}: ${JSON.stringify(r.by)}`);
      for (const f of r.into) console.log('     moving into a person:', JSON.stringify(f));
      // (each vehicle that came within half a metre of the player on the move, once a place and a second: [t, kind, how, m/s, gap m, into m, why])
      if (r.passes.length) console.log('     past the player on the move:', JSON.stringify(r.passes.slice(0, 12)));
    }
  }
  const mins = total.steps / 30 / 60, rate = total.walker / 30 / mins, solidRate = (total.by['clip solid'] || 0) / 30 / mins; // (walker clips and walkers in a solid, in walker-seconds a minute)
  console.log(`\n${mins.toFixed(1)} min of world; finding-steps (1/30 s each):`, JSON.stringify(total.by));
  console.log(`walker in walker: ${rate.toFixed(2)} s a minute (limit ${CLIP_MAX}); walkers in a solid: ${solidRate.toFixed(2)} s a minute in ${total.solid.length} cases (limit ${SOLID_MAX}); vehicles moving into a person: ${total.into.length} cases`);
  for (const f of total.solid.slice(0, 10)) console.log('  in a solid:', JSON.stringify(f));
  const fail = bad || total.into.length || solidRate > SOLID_MAX || rate > CLIP_MAX;
  console.log(fail ? 'FAIL' : 'ok');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
