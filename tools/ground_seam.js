// The ground's seams: where two of its 1 km tiles meet, one drawn coarse and the other fine (game.js groundLod: the 5 m
// version within 260 m of the player), their edges come from two grids and stand apart. Nothing between them, a low eye
// looked through the crack under the higher one to the ground beyond (issue 334). Each tile hangs a skirt down from its
// inner edges (world.js tileGeometry, SKIRT_M). Fails where a tile has no skirt, or where, along any inner edge, the step
// between one tile's coarse edge and its neighbour's fine edge (either way round) is deeper than the skirt.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/ground_seam.js
'use strict';
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');

(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1&keepgeo=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await startPlay(p);
  const r = await p.evaluate(() => {
    const g = window.__game, T = g.groundTiles(), C = g.Wd.groundMeshes, rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
    if (!g.fineTiles || !T || !C) return { error: 'the game hands over no ground tiles' };
    // every tile's fine version built (each laid as the player stands at its middle)
    for (const t of T) g.groundLod((t.x0 + t.x1) / 2, (t.y0 + t.y1) / 2);
    const F = g.fineTiles();
    const at = (o, x, y) => { rc.set(new THREE.Vector3(x, 3000, -y), dn); rc.far = 6000; rc.layers.enableAll(); const h = rc.intersectObject(o, true).filter(h => h.object.name !== 'ground-skirt')[0]; return h ? h.point.y : null; };
    const skirt = o => { let n = 0; o.traverse(q => { if (q.name === 'ground-skirt') n++; }); return n; };
    const out = { tiles: T.length, noSkirt: [], worst: 0, at: null, edges: 0, samples: 0, deep: 0 };
    let SK = null; C.forEach(m => m.traverse(q => { if (q.name === 'ground-skirt' && q.geometry) { const P = q.geometry.attributes.position; if (P.count >= 3) SK = Math.abs(P.getY(0) - P.getY(2)); } }));
    out.skirt = SK;
    T.forEach((t, i) => { if (!skirt(C[i])) out.noSkirt.push(`coarse ${i}`); if (F[i] && !skirt(F[i])) out.noSkirt.push(`fine ${i}`); });
    for (let i = 0; i < T.length; i++) for (let j = 0; j < T.length; j++) {
      const a = T[i], c = T[j];
      let pts = null;
      if (Math.abs(a.x1 - c.x0) < 0.01 && Math.min(a.y1, c.y1) > Math.max(a.y0, c.y0)) { pts = []; for (let y = Math.max(a.y0, c.y0) + 1; y < Math.min(a.y1, c.y1); y += 2) pts.push([a.x1, y, 1, 0]); }
      if (Math.abs(a.y1 - c.y0) < 0.01 && Math.min(a.x1, c.x1) > Math.max(a.x0, c.x0)) { pts = []; for (let x = Math.max(a.x0, c.x0) + 1; x < Math.min(a.x1, c.x1); x += 2) pts.push([x, a.y1, 0, 1]); }
      if (!pts || !F[i] || !F[j]) continue;
      out.edges++;
      for (const [x, y, ux, uy] of pts) {
        const e = 0.02, ac = at(C[i], x - ux * e, y - uy * e), af = at(F[i], x - ux * e, y - uy * e), cc = at(C[j], x + ux * e, y + uy * e), cf = at(F[j], x + ux * e, y + uy * e);
        if (ac == null || af == null || cc == null || cf == null) continue;
        out.samples++;
        for (const d of [Math.abs(ac - cf), Math.abs(af - cc)]) { if (d > out.worst) { out.worst = d; out.at = [+x.toFixed(1), +y.toFixed(1)]; } if (SK != null && d > SK) out.deep++; }
      }
    }
    return out;
  });
  await b.close();
  if (r.error) { console.log(`FAIL ground_seam: ${r.error}`); process.exit(1); }
  const what = `${r.tiles} tiles, ${r.edges} inner edges, ${r.samples} points on them: the deepest step between a coarse edge and a fine one ${r.worst.toFixed(2)} m at ${JSON.stringify(r.at)}, the skirt ${r.skirt == null ? 'none' : r.skirt.toFixed(1) + ' m'}`;
  const bad = r.noSkirt.length || r.skirt == null || r.deep || !r.samples;
  console.log(bad ? `FAIL ground_seam: ${r.noSkirt.length ? `no skirt on ${r.noSkirt.slice(0, 6).join(', ')}; ` : ''}${r.deep ? `${r.deep} points deeper than the skirt; ` : ''}${what}` : `ok   ground_seam: ${what}`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ground_seam: ${String(e).slice(0, 300)}`); process.exit(1); });
