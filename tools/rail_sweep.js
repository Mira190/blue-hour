// The game check's level crossing (tools/autopilot_step.js railStep) played on each of the busiest streets near the start,
// not only on the busiest one: the check lays its crossing on whichever street has the most cars moving when it gets
// there, which changes from run to run, and a street where the queue never goes on once the crossing opens showed in one
// run and not the next (gc12, December 2026). One page, the world held (lockstep) as the game check holds it; for each
// street its line, class, where, how many queued while it was shut and whether the first went on within 20 s of it opening.
//   xvfb-run -a node tools/rail_sweep.js [n]        (the page served on PORT, 8800; n streets, 12; LINES=a,b those lines)
const { chromium } = require('playwright');
const { railStep, railChecks } = require('./autopilot_step');
const N = +(process.argv[2] || 12), ONLY = process.env.LINES ? process.env.LINES.split(',').map(Number) : null; // (LINES=a,b: those lines only)
(async () => {
  const b = await chromium.launch(process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 800, height: 500 } });
  p.on('pageerror', e => console.log(`page error: ${e.message.slice(0, 200)}`));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.roadNet', null, { timeout: 300000 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); });
  // the streets: those with the most cars on the move within 400 m over 20 s, long enough, with no crossing of their own
  const lines = await p.evaluate(n => {
    const g = window.__game, A = g.cars, J = g.junctions, L = g.roadNet.L, m = new Map();
    for (let t = 0; t < 20; t++) { g.advance(1); for (const c of A.C) if (c.line >= 0 && !c.park && c.v > 2 && Math.hypot(c.x - g.player.x, c.y - g.player.y) < 400) m.set(c.line, (m.get(c.line) || 0) + 1); }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]).filter(i => L[i].len >= 90 && !(J.midsOn(i) || []).length).slice(0, n);
  }, N);
  if (ONLY) lines.splice(0, lines.length, ...ONLY);
  let bad = 0;
  for (const line of lines) {
    const r = await p.evaluate(railStep, { line });
    if (r.none) { console.log(`line ${line}: ${r.none}`); continue; }
    const [clear, goes] = railChecks(r);
    if (!clear[0] || !goes[0]) bad++;
    console.log(`${clear[0] && goes[0] ? 'ok  ' : 'FAIL'} line ${line} (${r.cls}) at ${r.at}: ${goes[1]}${clear[0] ? '' : `; ${clear[1]}`}`);
  }
  console.log(`${bad ? 'FAIL' : 'ok  '} rail sweep: ${lines.length} streets, ${bad} where the crossing failed`);
  await b.close();
  process.exit(bad ? 1 : 0);
})();
