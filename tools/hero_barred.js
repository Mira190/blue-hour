// Where does something solid stand on a line of the crowd's inside a hero level? The probe behind tools/game_check.js's
// step "nothing solid stands on the crowd's lines in the hero level" (issue 496), without the free game's long run: plays a
// city's game (web/ served on PORT or 8800, under xvfb-run), stands in each hero level until it is shown, walks every line of
// the crowd's network inside it every half metre, and prints each point where the walking grid says "wall" (merged within 3 m),
// with the nearest solid's name where the grid knows it. Exits 1 if any level has one.
//   xvfb-run -a node tools/hero_barred.js shibuya
const { chromium } = require('playwright');
const { worldFor } = require('./world_wait');
const { startPlay } = require('./start_play');
const [,, city = 'shibuya'] = process.argv;
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1${process.env.QS || ''}#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await startPlay(p);
  await p.evaluate(() => { const g = window.__game; if (g.cine.active) g.cine.skip(); g.advance(0.5); });
  console.log('the crowd network: ' + JSON.stringify(await p.evaluate(() => { const n = window.__game.crowdNet; let len = 0; for (const l of n.L) len += l.len; return { lines: n.L.length, km: +(len / 1000).toFixed(2) }; })));
  const levels = await p.evaluate(() => (window.__game.G.hero || []).filter(h => h.at && h.r).map(h => h.id));
  let bad = 0;
  for (const id of levels) {
    // (stood in the level at its own height: a level high over the street (h.zr, SKY STAGE on the tower's roof) is fetched only
    // with the camera near it in height, and stood on the street 240 m under it the wait for it to show ran out every time,
    // unseen behind a catch, and the roof was never walked: 150 s of the wall's each run, 150 s of the world's once the wait was
    // the world's, past the step's 900 s on a slow runner, train-4's ride2)
    await p.evaluate(id => { const g = window.__game, h = g.G.hero.find(q => q.id === id), pl = g.player; pl.x = h.at[0]; pl.y = h.at[1]; const t = g.nav.terrain(pl.x, pl.y), f = h.zr ? g.nav.floorAt(pl.x, pl.y, h.z + h.zr) : null; pl.z = f ? f.z : h.zr ? h.z : t; g.advance(0.5); }, id);
    const shown = await worldFor(p, id => { const g = window.__game, h = g.hero(), s = h && h.state().find(q => q.id === id); g.frame(0.05); return !!(s && s.shown); }, id, { timeout: 150000, polling: 500 }).then(() => true, e => String(e.message || e));
    if (shown !== true) { bad++; console.log(`FAIL ${id}: never shown with the player stood in it (${shown}): its crowd lines are not walked`); continue; }
    const r = await p.evaluate(id => {
      const g = window.__game, H = g.G.hero.find(q => q.id === id), net = g.crowdNet, tmp = {}, bars = [], rr = Math.min(H.r || 100, 110);
      for (let li = 0; li < net.L.length; li++) for (let d = 0; d <= net.L[li].len; d += 0.5) {
        net.at(li, d, tmp);
        if (Math.hypot(tmp.x - H.at[0], tmp.y - H.at[1]) > rr) continue;
        const f = g.nav.floorAt(tmp.x, tmp.y, tmp.z + 0.6);
        if (!f || Math.abs(f.z - tmp.z) > 0.6) continue;
        const w = g.nav.walk(tmp.x, tmp.y, f.z);
        if (!w.ok && w.why === 'wall' && !bars.some(b => Math.hypot(b.x - tmp.x, b.y - tmp.y) < 3)) bars.push({ x: +tmp.x.toFixed(1), y: +tmp.y.toFixed(1), z: +f.z.toFixed(2), line: li, d, kind: f.kind, by: w.by || w.what || null });
      }
      return bars;
    }, id);
    bad += r.length;
    console.log(`${r.length ? 'FAIL' : 'ok  '} ${id}: ${r.length} point(s) where a crowd line meets a wall`);
    for (const q of r) console.log('  ' + JSON.stringify(q));
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
