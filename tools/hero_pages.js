// A hero level stands where its model puts it, the same on every page: on a desktop's page of the whole map and on a phone's
// page of its district (issue 338: the Scramble's drawn paving 2.9 cm lower on the district's page, h.height 15.250 against
// 15.279 at the same point, from the same model). This opens the walk on each page, takes the player to each level, and
// reads at the same points its drawn ground (game.js heroCover h.height), the walking grid's floor (nav.floorAt) and the
// terrain under it (nav.terrain). Fails when one page's drawn ground is more than MAX_MM (5) from the first page's.
//   xvfb-run -a node tools/hero_pages.js [pages]      pages: a comma list of tier:district, high:off,low:on by default
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const PAGES = (process.argv[2] || 'high:off,low:on').split(',').map(s => { const [tier, d] = s.split(':'); return { tier, district: d }; });
const MAX_MM = +(process.env.MAX_MM || 5), IDS = process.env.LEVELS ? process.env.LEVELS.split(',') : null;
// (the points: the level's middle and a ring round it at half its radius and at four fifths, and the issue's own point)
const pointsOf = h => {
  const P = [[h.at[0], h.at[1]]];
  for (const f of [0.5, 0.8]) for (let k = 0; k < 8; k++) P.push([h.at[0] + f * h.r * Math.cos(k * Math.PI / 4), h.at[1] + f * h.r * Math.sin(k * Math.PI / 4)]);
  if (h.id === 'scramble') P.push([377.52, -1031.44]);
  return P;
};
async function page(b, pg) {
  const p = await b.newPage({ viewport: { width: 800, height: 500 } });
  p.on('pageerror', e => console.log(`  page error (${pg.tier}:${pg.district}): ${e.message.slice(0, 160)}`));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, pg.tier);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?${process.env.STORY ? 'overture=0' : 'walk=1'}&district=${pg.district}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 900000, polling: 1000 });
  await startPlay(p, { timeout: 900000, asIs: true });
  const ids = await p.evaluate(() => (window.__game.G.hero || []).map(h => h.id));
  const out = {};
  for (const id of ids.filter(i => !IDS || IDS.includes(i))) {
    if (!process.env.STORY) await p.evaluate(id => { const g = window.__game, h = g.G.hero.find(q => q.id === id); g.spawn([h.at[0], h.at[1]]); }, id); // (STORY=1: the story's own pages, the level as its first frame brings it)
    const ok = await p.waitForFunction(id => { const g = window.__game, h = g.G.hero.find(q => q.id === id), L = g.hero().state().find(q => q.id === id); return L && L.state === 'ready' && h.height; }, id, { timeout: 600000, polling: 1000 }).then(() => true, () => false);
    if (!ok) { out[id] = null; continue; }
    // (read as it has come, shown or not, and again once shown: a level is shown by the camera's distance alone, hero.js update,
    // and the floor a body stands on is to be one floor either way, nav.js lift; issue 338)
    const P = pointsOf(await p.evaluate(id => { const h = window.__game.G.hero.find(q => q.id === id); return { id: h.id, at: h.at, r: h.r }; }, id));
    const read = () => p.evaluate(([id, P]) => {
      const g = window.__game, h = g.G.hero.find(q => q.id === id), nav = g.nav, num = f => (typeof f === 'number' ? f : f && typeof f.z === 'number' ? f.z : null);
      return { lift: h.lift, shown: !!h.shown, pts: P.map(([x, y]) => { const z = h.height(x, y), t = nav.terrain(x, y); return { x, y, h: z, floor: num(nav.floorAt(x, y, (z == null ? t : z) + 0.5)), t, bare: nav.bare ? nav.bare(x, y) : null, drawnAt: nav.drawnAt ? nav.drawnAt(x, y) : null }; }) };
    }, [id, P]);
    // (held not shown for the first reading, its show distance one no camera meets, hero.js update: as a camera past it has it)
    await p.evaluate(id => { window.__game.G.hero.find(q => q.id === id).show_m = -1e9; }, id);
    await p.waitForFunction(id => !window.__game.G.hero.find(q => q.id === id).shown, id, { timeout: 120000, polling: 250 }).catch(() => {});
    const pre = await read();
    await p.evaluate(id => { delete window.__game.G.hero.find(q => q.id === id).show_m; }, id);
    await p.waitForFunction(id => !!window.__game.G.hero.find(q => q.id === id).shown, id, { timeout: 300000, polling: 500 }).catch(() => {});
    out[id] = Object.assign(await read(), { pre });
  }
  await p.close();
  return out;
}
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const R = [];
  for (const pg of PAGES) { R.push(await page(b, pg)); console.log(`page ${pg.tier}:${pg.district} read`); }
  await b.close();
  let fail = false;
  if (process.env.OUT) require('fs').writeFileSync(process.env.OUT, JSON.stringify({ PAGES, R }));
  const f3 = v => (typeof v !== 'number' ? '   -   ' : v.toFixed(3));
  // the floor as the level came, not shown, against the floor once shown, on each page
  R.forEach((Rk, k) => { for (const [id, A] of Object.entries(Rk)) {
    const tag = `${PAGES[k].tier}:${PAGES[k].district}`;
    if (!A || !A.shown) { console.log(`FAIL ${id}: not shown on ${tag}`); fail = true; continue; }
    if (A.pre.shown) { console.log(`note ${id}: shown as soon as it came on ${tag}: its floor not shown is not read there`); continue; }
    let worst = null;
    A.pts.forEach((a, i) => { const q = A.pre.pts[i]; if (a.floor == null || q.floor == null || a.h == null) return; const d = (q.floor - a.floor) * 1000; if (!worst || Math.abs(d) > Math.abs(worst.d)) worst = { d, a, q }; });
    if (!worst) continue;
    const line = `${id}: the floor not shown ${Math.abs(worst.d).toFixed(1)} mm from the floor shown at most (${tag}), at (${worst.a.x.toFixed(2)}, ${worst.a.y.toFixed(2)}): ${worst.q.floor.toFixed(3)} against ${worst.a.floor.toFixed(3)}`;
    if (Math.abs(worst.d) > MAX_MM) { console.log(`FAIL ${line} (MAX_MM ${MAX_MM})`); fail = true; } else console.log(`ok   ${line}`);
  } });
  for (const id of Object.keys(R[0])) {
    const A = R[0][id];
    for (let k = 1; k < R.length; k++) {
      const B = R[k][id];
      if (!A || !B) { console.log(`FAIL ${id}: not ready on ${!A ? PAGES[0].tier + ':' + PAGES[0].district : PAGES[k].tier + ':' + PAGES[k].district}`); fail = true; continue; }
      let worst = null;
      A.pts.forEach((a, i) => { const q = B.pts[i]; if (a.h == null || q.h == null) return; const d = (q.h - a.h) * 1000; if (!worst || Math.abs(d) > Math.abs(worst.d)) worst = { d, a, q }; });
      const tag = `${PAGES[0].tier}:${PAGES[0].district} against ${PAGES[k].tier}:${PAGES[k].district}`;
      if (process.env.VERBOSE) A.pts.forEach((a, i) => { const q = B.pts[i]; console.log(`   (${a.x.toFixed(2)}, ${a.y.toFixed(2)})  drawn ${f3(a.h)} ${f3(q.h)}  floor ${f3(a.floor)} ${f3(q.floor)}  terrain ${f3(a.t)} ${f3(q.t)}  bare ${f3(a.bare)} ${f3(q.bare)}  drawnAt ${f3(a.drawnAt)} ${f3(q.drawnAt)}  shown ${a.shown} ${q.shown}`); });
      if (!worst) { console.log(`FAIL ${id}: no point of its drawn ground read on both pages (${tag})`); fail = true; continue; }
      const line = `${id}: the drawn ground ${Math.abs(worst.d).toFixed(1)} mm apart at most (${tag}), at (${worst.a.x.toFixed(2)}, ${worst.a.y.toFixed(2)}): ${worst.a.h.toFixed(3)} against ${worst.q.h.toFixed(3)}, the terrain ${worst.a.t.toFixed(3)} against ${worst.q.t.toFixed(3)}`;
      if (Math.abs(worst.d) > MAX_MM) { console.log(`FAIL ${line} (MAX_MM ${MAX_MM})`); fail = true; } else console.log(`ok   ${line}`);
    }
  }
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log(`FAIL hero_pages: ${e.message}`); process.exit(1); });
