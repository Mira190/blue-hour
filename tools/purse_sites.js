// Where the walk's machines and shop can stand (web/assets/pastimes/shops.json, docs/PURSE.md): round each centre given,
// the spots on the pavement with a straight wall behind them, as the walking grid has it (vending.js seat()), the
// pavement free in front, and no carriageway. Prints the best few each, nearest the centre first.
//   xvfb-run -a node tools/purse_sites.js '[[x, y, "name", width_m], ...]'
'use strict';
const { chromium } = require('playwright');
const [,, pts = '[]'] = process.argv;
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.nav && window.OEVending', null, { timeout: 600000 });
  await p.waitForTimeout(5000);
  const out = await p.evaluate(P => P.map(([cx, cy, name, wide = 2.4, R = 10]) => {
    const nav = window.__game.nav, got = [];
    const free = (x, y, z) => { const w = nav.walk(x, y, z + 0.05, true); return w && w.ok && Math.abs((w.z != null ? w.z : z) - z) < 0.35 && !(nav.carriageway && nav.carriageway(x, y) === true); };
    for (let dx = -R; dx <= R; dx += 0.75) for (let dy = -R; dy <= R; dy += 0.75) {
      const x = cx + dx, y = cy + dy, S = OEVending.seat(nav, x, y);
      if (!S || S.r > 1.1 || S.r < 0.25) continue;
      // a straight wall the width wanted: solid 15 cm behind its line, the pavement free 1.2 m in front of it, all along
      let ok = true;
      for (let a = -wide / 2; a <= wide / 2 + 1e-6; a += 0.2) {
        const wx = S.at[0] + S.d[0] * a, wy = S.at[1] + S.d[1] * a;
        if (free(wx - S.n[0] * 0.15, wy - S.n[1] * 0.15, S.z)) { ok = false; break; }
        for (const out of [0.2, 0.7, 1.2]) if (!free(wx + S.n[0] * out, wy + S.n[1] * out, S.z)) { ok = false; break; }
        if (!ok) break;
      }
      if (ok) got.push({ at: [+S.at[0].toFixed(2), +S.at[1].toFixed(2)], n: S.n.map(v => +v.toFixed(3)), z: +S.z.toFixed(2), off: +Math.hypot(S.at[0] - cx, S.at[1] - cy).toFixed(1) });
    }
    got.sort((a, b) => a.off - b.off);
    const keep = [];
    for (const g of got) if (keep.every(k => Math.hypot(k.at[0] - g.at[0], k.at[1] - g.at[1]) > 2)) keep.push(g);
    return { name, centre: [cx, cy], spots: keep.slice(0, 6) };
  }), JSON.parse(pts));
  for (const o of out) console.log(JSON.stringify(o));
  await b.close();
})();
