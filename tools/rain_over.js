// What stands over a hero level's floor, as high as it goes, and what the rain's cover map says there (issue 239).
// tools/rain_roof.js asks for a roof within 12 m of a head; this one looks all the way up, through glass too, and says
// for each point what the first thing over it is, how high, whether the cover map holds it (a see-through material, one
// that writes no depth or is drawn from its back is left out of the map: weather.js hidden), and whether the rain falls.
//   xvfb-run -a node tools/rain_over.js [WxH]     LEVEL=skylobby  STEP=2 (m)  WIND=<from deg>,<m/s>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { startPlay } = require('./start_play');
const [,, size = '1440x900'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600;
const city = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'cities', 'shibuya', 'city.json'), 'utf8'));
const LEVEL = process.env.LEVEL || 'skylobby', STEP = +(process.env.STEP || 2);
const WIND = process.env.WIND ? process.env.WIND.split(',').map(Number) : null;
(async () => {
  const lv = (city.game.hero || []).find(h => h.id === LEVEL);
  if (!lv) throw new Error(`no hero level ${LEVEL}`);
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 300)}`));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1&overture=0#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 900000 });
  await startPlay(p, { asIs: true });
  await p.evaluate(({ at, wind }) => {
    const g = window.__game;
    g.setClock(g.clock.y, 10, 10, 30);
    g.weather.set('rain', { now: true });
    if (wind) g.weather.set({ rain: 0.85, cloud: 1, wind: wind[1], windFrom: wind[0] }, { now: true });
    for (let i = 0; i < 200 && g.arriving && g.arriving(); i++) { g.settleArrival(); g.advance(0.1); }
    if (g.governor) g.governor.auto = false;
    g.spawn(at);
  }, { at: lv.at, wind: WIND });
  const t0 = Date.now();
  while (Date.now() - t0 < 600000 && await p.evaluate(() => { const h = window.__game.hero && window.__game.hero(); return !!h && h.state().some(q => q.state === 'loading'); })) await p.waitForTimeout(1000);
  await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 12; i++) g.frame(0.05); });
  await p.waitForTimeout(1500);
  const res = await p.evaluate(({ at, half, STEP }) => {
    const g = window.__game, T = window.THREE, Wt = g.weather, R = g.renderer, world = g.world;
    Wt.cover.draw(performance.now() / 1000, true); Wt.cover.draw(performance.now() / 1000 + 50, true);
    const occ = Wt.occ, U = Wt.U, box = U.uOeOccBox.value, base = U.uOeOccBase.value, n = occ.width;
    const tilt = U.uOeOccTilt && U.uOeOccTilt.value ? U.uOeOccTilt.value : { x: 0, y: 0 };
    const buf = new Uint16Array(n * n * 4);
    R.readRenderTargetPixels(occ, 0, 0, n, n, buf);
    const half16 = T.DataUtils.fromHalfFloat;
    // (the map as the shaders read it: weather.js oeCover, the key along the drops' fall)
    const mapAt = (x, y, z) => { const kx = x + tilt.x * (z - base), kz = -y + tilt.y * (z - base); const u = (kx - box.x) / box.z + 0.5, v = (kz - box.y) / box.w + 0.5; if (u < 0 || v < 0 || u >= 1 || v >= 1) return null; const i = Math.floor(v * n) * n + Math.floor(u * n); const a = half16(buf[i * 4 + 3]), top = half16(buf[i * 4]) + base; return a > 0.5 && z < top - 0.05; };
    const hide = new Set(Wt.cover.hidden ? Wt.cover.hidden() : []);
    const nobody = new Set((window.OEPeople && OEPeople.uncovered) || []);
    const cand = [];
    world.traverseVisible(o => {
      if (!(o.isMesh || o.isInstancedMesh || o.isBatchedMesh) || o.isSkinnedMesh) return;
      for (let q = o; q; q = q.parent) if (nobody.has(q) || q.userData.oeTree || q.userData.shKeys) return;
      if (!o.geometry || !o.geometry.attributes.position) return;
      const bb = new T.Box3(); try { bb.setFromObject(o); } catch (e) { return; }
      if (bb.isEmpty() || bb.max.x < at[0] - half - 1 || bb.min.x > at[0] + half + 1 || bb.max.z < -at[1] - half - 1 || bb.min.z > -at[1] + half + 1) return;
      cand.push({ o, b: bb });
    });
    const rc = new T.Raycaster(), up = new T.Vector3(0, 1, 0), hits = [], rows = [];
    for (let dy = -half; dy <= half; dy += STEP) for (let dx = -half; dx <= half; dx += STEP) {
      const x = at[0] + dx, y = at[1] + dy;
      const f = g.nav.floorAt(x, y, g.nav.terrain(x, y) + 30);
      if (!f || !g.nav.walk(x, y, f.z).ok) continue;
      rc.set(new T.Vector3(x, f.z + 2.1, -y), up); rc.near = 0; rc.far = 400;
      let first = null;
      for (const c of cand) {
        if (x < c.b.min.x || x > c.b.max.x || -y < c.b.min.z || -y > c.b.max.z || c.b.max.y < f.z + 2.1) continue;
        hits.length = 0; try { c.o.raycast(rc, hits); } catch (e) { continue; }
        for (const h of hits) if (!first || h.distance < first.d) first = { d: h.distance, o: c.o };
      }
      const m = first && (Array.isArray(first.o.material) ? first.o.material[0] : first.o.material);
      let inMap = null;
      if (first) { inMap = true; for (let q = first.o; q; q = q.parent) if (hide.has(q)) inMap = false; }
      rows.push({ at: [+x.toFixed(1), +y.toFixed(1), +f.z.toFixed(2)], over: first ? +first.d.toFixed(1) : null, mesh: first ? (first.o.name || first.o.type) + (first.o.parent ? ' < ' + (first.o.parent.name || first.o.parent.type) : '') : null,
        mat: m ? `${m.name || m.type}${m.transparent ? ` see-through ${m.opacity.toFixed(2)}` : ''}${m.depthWrite === false ? ' no-depth' : ''}${m.side ? ` side ${m.side}` : ''}` : null, inMap, covered: mapAt(x, y, f.z + 1.7) });
    }
    return { rows, tilt: [tilt.x, tilt.y], wind: Wt.state.wind, covered: Wt.state.covered };
  }, { at: lv.at, half: Math.min(lv.r, 20), STEP });
  const by = new Map();
  for (const r of res.rows) { const k = r.mesh ? `${r.mesh} [${r.mat}] in the map: ${r.inMap}` : 'open sky'; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  console.log(`${LEVEL}: ${res.rows.length} points; the drops' tilt ${res.tilt.map(v => v.toFixed(2))}, wind ${(+res.wind).toFixed(1)} m/s`);
  for (const [k, l] of by) console.log(`  under ${k}: ${l.length} points, ${l.filter(r => r.covered).length} covered by the map; ${l.slice(0, 3).map(r => `(${r.at.join(', ')}) ${r.over} m`).join('; ')}`);
  fs.writeFileSync(path.join(process.env.OUT || '/tmp', `rain-over-${LEVEL}.json`), JSON.stringify(res, null, 1));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
