// What is stood on in the Scramble's hero level against what it draws (nav.js lift; game.js heroCover h.height): on a
// desktop's page and on a phone's (its user agent, three device pixels to the point, the low tier: the phone's district,
// d/), the level shown, every metre of its drawn ground where a walker may stand asked nav.floorAt, and the floor read
// against the level's own drawn height there. Fails on a gap over GAP_M, and on any floor read from the level's
// configured lift alone while it is shown (nav.fallbacks): the lift is a constant (5 cm at the Scramble), and over
// paving drawn 7.9 cm up it stood bodies 3 cm into it (budget1 on train-5's runner; the coordinator's reading).
// What is drawn is the level's ground and the city's own where it is drawn over it; a landmark's paving is not asked, as none
// lies on a level's ground unhidden (tools/hero_hide.py): Hachiko Square's did, and the walk stood 2 to 9 cm over the
// level's paving on it over 82 m2 (issue 339).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/hero_gap.js
'use strict';
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
// (GAP_M: the level's drawn ground is stood on through its patch, cities/<id>/hero_floor.json in whole centimetres and read
// between its cells, nav.js; a centimetre and a half is that rounding with the reading between, and no more)
const LEVEL = process.env.LEVEL || 'scramble'; // (LEVEL=id: another level, as tools/check.sh asks the Scramble)
const GAP_M = 0.015, PORT = process.env.PORT || 8800;
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1';
(async () => {
  const b = await chromium.launch(process.env.DISPLAY ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'] } : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fails = 0;
  for (const [name, opts, tier] of [['desktop', { viewport: { width: 800, height: 500 } }, 'high'], ['phone', { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, userAgent: IPHONE }, 'low']]) {
    const ctx = await b.newContext(opts), p = await ctx.newPage();
    p.on('pageerror', e => { fails++; console.log(`FAIL ${name}: pageerror ${String(e).slice(0, 200)}`); });
    await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } }, tier);
    await p.goto(`http://localhost:${PORT}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => window.__game && window.__game.player && window.__game.G, null, { timeout: 900000, polling: 500 });
    // (and played: on the title its camera is the title's flight, which passed by the Scramble on one run and not on the next,
    // and the level, shown by the camera's distance, was not shown in 180 s on a desktop)
    await startPlay(p, { timeout: 900000, asIs: true });
    const r = await p.evaluate(async LEVEL => {
      const g = window.__game, nav = g.nav, H = (g.G.hero || []).find(h => h.id === LEVEL);
      if (!H) return { err: `no level ${LEVEL} in the data` };
      if (g.spawn) g.spawn([H.at[0], H.at[1]]); // (the game's own way there: set on the player alone, the camera stayed where it was and the level, shown by the camera's distance, was not shown in 180 s on a desktop)
      const me = g.player; me.x = H.at[0]; me.y = H.at[1];
      for (let i = 0; i < 1800 && !(H.shown && H.height); i++) await new Promise(r => setTimeout(r, 100));
      if (!(H.shown && H.height)) return { err: `the level not shown with its drawn ground in 180 s (shown ${!!H.shown}, height ${!!H.height})` };
      const before = (nav.fallbacks ? nav.fallbacks() : {})[LEVEL] || 0;
      let n = 0, over = 0, worst = 0, at = null;
      for (let x = H.at[0] - H.r; x <= H.at[0] + H.r; x += 1) for (let y = H.at[1] - H.r; y <= H.at[1] + H.r; y += 1) {
        if (Math.hypot(x - H.at[0], y - H.at[1]) > H.r - 2.5) continue; // (the last 2 m of its circle come down to the ground outside, nav.js lift)
        const zl = H.height(x, y); if (zl == null) continue;
        // (what is drawn: the highest of the level's ground, the city's own where it is drawn over it, and another shown level's
        // where the two meet, nav.js lift: at Miyamasu's seam with SKY's forecourt the planks stand 3.5 cm over the asphalt, the
        // floor stood on them, and against Miyamasu's ground alone it read as 3.5 cm off on a desktop, issue 342)
        let z = Math.max(zl, nav.drawnAt ? nav.drawnAt(x, y) : -Infinity);
        for (const o of g.G.hero || []) if (o !== H && o.shown && o.height) { const zo = o.height(x, y); if (zo != null && zo > z) z = zo; }
        const f = nav.floorAt(x, y, z + 0.3); if (!f || f.kind !== 'ground' || Math.abs(f.z - z) > 0.5) continue; // (a planter's top, a plinth, a deck or a roof over it: another floor, drawn by what it is)
        if (!nav.walk(x, y, f.z).ok) continue;
        n++; const d = f.z - z; if (Math.abs(d) > 0.01) { over++; (window.__gaps = window.__gaps || []).push([x, y, +(d * 100).toFixed(1), f.kind, nav.walk(x, y, f.z).kind || '']); } if (Math.abs(d) > Math.abs(worst)) { worst = d; at = [x, y, +z.toFixed(3), +f.z.toFixed(3)]; }
      }
      const fb = ((nav.fallbacks ? nav.fallbacks() : {})[LEVEL] || 0) - before;
      return { gaps: (window.__gaps || []).sort((a, b) => Math.abs(b[2]) - Math.abs(a[2])).slice(0, 82), n, over, worst, at, fb, district: !!g.district || !!(g.G && g.G.district) };
    }, LEVEL);
    if (r.err) { fails++; console.log(`FAIL ${name}: ${r.err}`); await ctx.close(); continue; }
    console.log(`hero_gap ${name}${r.district ? ' (district)' : ''}: ${r.n} metres of ${LEVEL}'s drawn ground stood on, ${r.over} more than 1 cm off it; the worst ${(r.worst * 100).toFixed(1)} cm at ${JSON.stringify(r.at)}; the lift alone stood on ${r.fb} times`);
    if (process.env.GAPS) console.log(`gaps ${name}: ${JSON.stringify(r.gaps)}`);
    if (Math.abs(r.worst) > GAP_M) { fails++; console.log(`FAIL ${name}: the floor stood on is ${(r.worst * 100).toFixed(1)} cm off the drawn ground at ${JSON.stringify(r.at)}`); }
    if (r.fb > 0) { fails++; console.log(`FAIL ${name}: the level stood on by its configured lift alone ${r.fb} times while shown`); }
    await ctx.close();
  }
  console.log(fails ? `FAIL hero_gap: ${fails}` : 'ok   hero_gap: what is stood on is what is drawn, on a desktop and a phone');
  await b.close();
  process.exit(fails ? 1 : 0);
})();
