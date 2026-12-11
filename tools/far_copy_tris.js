// What the far crowd's copies draw at frame 7's kerb (the metrics ledger's shift: the medium tier's frame 7 beats rose a
// tenth after far-tone kept the copies' limbs, 17d5d78a): the walk at the story's frame 7 hour and place, the crowd as
// frame 7 has it, and in the same frame the cast's far copies counted twice, with the coarser copy from COARSE_M m on
// (OLD, 60: as it was) and with the switch as the crowd renderer sets it now (by the walker's height on the screen,
// people.js FINE_PX): how many walkers each copy draws, and its triangles. A frame of the game between the two, with
// time held, so the same walkers stand in the same places.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/far_copy_tris.js [WxH=1440x900]     TIER=medium CROWD=1600 OLD=60 PORT=8800
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const [w, h] = (process.argv[2] || '1440x900').split('x').map(Number);
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 300)}`));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'medium');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1&overture=0#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 600000 });
  await startPlay(p, { asIs: true });
  await p.evaluate(async crowd => {
    const g = window.__game, pl = g.player, nav = g.nav, at = [356.0, -985.3], to = [350.0, -983.5];
    for (let i = 0; i < 200 && g.arriving && g.arriving(); i++) { g.settleArrival(); g.advance(0.1); }
    if (g.cine && g.cine.active) g.cine.skip();
    await new Promise(ok => { const t0 = Date.now(); const f = () => (!g.hero || g.hero().levels.every(q => q.state !== 'loading') || Date.now() - t0 > 300000 ? ok() : setTimeout(f, 1000)); f(); });
    g.setClock(g.clock.y, 10, 10, 17 * 60 + 53); g.clock.scale = 1;
    if (g.crowdAuto) g.crowdAuto(false); g.crowd.active = Math.min(g.crowd.P.length, crowd);
    if (g.governor) g.governor.auto = false;
    pl.x = at[0]; pl.y = at[1]; const f = nav.floorAt(pl.x, pl.y, nav.terrain(pl.x, pl.y) + 1); pl.z = f ? f.z : nav.terrain(pl.x, pl.y);
    pl.h = Math.atan2(to[0] - pl.x, to[1] - pl.y); pl.mode = 'foot'; pl.speed = 0;
    Object.assign(g.cam, { mode: 'chase', yaw: pl.h, snap: true, lastInput: -10, dist: 5.5, pitch: 0.17 });
    for (let i = 0; i < 60; i++) { g.player.speed = 0; g.advance(1); }
  }, +(process.env.CROWD || 1600));
  const count = old => p.evaluate(old => {
    const g = window.__game, C = g.crowdDraw();
    C.coarseM = old;
    for (let i = 0; i < 4; i++) g.advance(0.02); // (time all but held: the walkers move a few centimetres, their copies chosen afresh)
    const out = { fine: 0, coarse: 0, tFine: 0, tCoarse: 0, at: C.coarseNow };
    g.world.traverse(o => {
      if (!o.isInstancedMesh || !o.userData.person || !o.visible || !o.count) return;
      if (o.userData.k == null) return; // (the cast's copies: k 0 the copy, 1 the coarser one; the dolls are neither)
      const gm = o.geometry, tri = (gm.index ? gm.index.count : gm.attributes.position.count) / 3, coarse = o.userData.k === 1;
      if (coarse) { out.coarse += o.count; out.tCoarse += o.count * tri; } else { out.fine += o.count; out.tFine += o.count * tri; }
    });
    C.coarseM = null;
    return out;
  }, old);
  const OLD = +(process.env.OLD || 60);
  await count(OLD); const a = await count(OLD), z = await count(null), a2 = await count(OLD);
  const line = (k, r) => console.log(`${k}: the copy from 14 m to ${r.at.toFixed(1)} m: ${r.fine} walkers, ${(r.tFine / 1e3).toFixed(0)}k triangles; the coarser copy past it: ${r.coarse} walkers, ${(r.tCoarse / 1e3).toFixed(0)}k; all ${((r.tFine + r.tCoarse) / 1e3).toFixed(0)}k`);
  line(`as it was (${OLD} m)`, a); line('by the screen (FINE_PX)', z); line(`as it was again (${OLD} m)`, a2);
  console.log(`the far crowd's triangles in this frame: ${(((z.tFine + z.tCoarse) / (a.tFine + a.tCoarse) - 1) * 100).toFixed(1)} %`);
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
