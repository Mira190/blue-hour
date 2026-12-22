// What there is to hear at a kerb: Hachiko's, on the walk's page at 17:30, through one whole cycle of the Scramble's
// signal, second by second of the world's clock (docs/SOUND.md "What a red light sounds like"): the signal's state, the
// cars and buses within 90 m (moving and standing, how far, how fast, how long), the bicycles, and who within 12 m has a
// case on wheels. The page's world stepped and not drawn: about a minute after the load. Prints a line a second and OUT as JSON.
//   NODE_PATH=$(npm root -g) xvfb-run -a node tools/street_probe.js [seconds]      (PORT: a server of web/)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const SECS = +(process.argv[2] || 150);
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 480, height: 300 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 200)}`));
  await p.addInitScript(() => { try { localStorage.setItem('oe3d-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1&weather=clear#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 600000 });
  await startPlay(p, { asIs: true });
  const r = await p.evaluate(async secs => {
    const g = window.__game, rows = [];
    if (g.overture && g.overture() && g.overture().active && g.overture().skip) g.overture().skip();
    g.clock.scale = 1; g.clock.min = 17 * 60 + 30; g.clock.own = true; g.crowdAuto(true);
    const at = [376.5, -1018]; g.player.x = at[0]; g.player.y = at[1];
    for (let i = 0; i < 40; i++) g.advance(0.5);
    const J = g.junctions.J.filter(j => j.scramble).sort((a, b) => Math.hypot(a.x - at[0], a.y - at[1]) - Math.hypot(b.x - at[0], b.y - at[1]))[0];
    for (let s = 0; s < secs; s++) {
      for (let i = 0; i < 4; i++) g.advance(0.25);
      const near = []; for (const c of g.cars.live) { const d = Math.hypot(c.x - at[0], c.y - at[1]); if (c.line >= 0 && d < 90) near.push([Math.round(d), +c.v.toFixed(1), +(c.half || 0).toFixed(1), c.kind || c.type || c.model || '']); }
      near.sort((a, b) => a[0] - b[0]); rows.push({ s, st: J.st, walk: J.st === 'g', t: +(J.t || 0).toFixed(1), near: near.slice(0, 9), n: near.length });
      if (s % 10 === 0) await new Promise(r => setTimeout(r, 0));
    }
    return { rows, keys: Object.keys(g.cars.live[0] || {}).join(' '), game: Object.keys(g).filter(k => /bike|crowd|bus|prop|audio/i.test(k)) };
  }, SECS);
  console.log(r.keys); console.log(r.game.join(' '));
  for (const q of r.rows) console.log(`${String(q.s).padStart(3)} ${q.st} ${q.t}  ${q.n}: ${q.near.map(c => c.join('/')).join('  ')}`);
  if (process.env.OUT) require('fs').writeFileSync(process.env.OUT, JSON.stringify(r.rows));
  await b.close();
})().catch(e => { console.error(String(e).slice(0, 400)); process.exit(1); });
