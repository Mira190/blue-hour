// Every material a train can show is compiled before it is first drawn (web/game/trains.js, its warm-up after the first
// frame: game.js warmFor). A 1000 series that opened its doors at the Ginza line's platform in view drew its open
// doorways' material for the first time in that frame, 2 to 3 s on the runners' mem check (the stations session,
// December 2026): the doorways, the platform doors' leaves and the lamps are made only when first shown, and the warm-up
// had handed over only the cars. This opens the walk on a desktop's tier, waits for the trains' warm-up, and fails where
// any material of a train's mesh (the cars, `train-*`, `psd-*`) has no program yet, or where the doorways or a lamp were
// not made at all.
//   PORT=8800 xvfb-run -a node tools/train_warm.js
'use strict';
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  // (the trains never placed: no train is drawn, so what has a program has it from the warm-up alone, wherever the
  // camera looks. A train in view had drawn its lamps and hidden a warm-up that missed them: here, not on the runners)
  await p.evaluate(() => { const T = window.__game.trains; if (T) T.update = () => {}; });
  await startPlay(p);
  const r = await p.evaluate(async () => {
    const g = window.__game, gl = g.renderer, frame = () => new Promise(res => requestAnimationFrame(res));
    const t0 = performance.now();
    while (!(g.trains && g.trains.models) && performance.now() - t0 < 300000) await frame();
    if (!(g.trains && g.trains.models)) return { fail: 'the trains\' models never came' };
    // the warm-up: its uploads and compiles go a piece a frame; wait until the programs stop coming (8 s without one)
    let n = (gl.info.programs || []).length, quiet = performance.now();
    while (performance.now() - quiet < 8000 && performance.now() - t0 < 400000) {
      await frame();
      const m = (gl.info.programs || []).length;
      if (m !== n) { n = m; quiet = performance.now(); }
    }
    // (what decides a material's program, short of three.js's own key: its kind, its maps, its blend and the mesh's
    // instancing. A material another of the same kind already has a program for is drawn with that program: the lamps,
    // a sprite each, share the first's)
    const sig = (o, m) => [m.type, !!m.map, !!m.emissiveMap, !!m.normalMap, !!m.roughnessMap, !!m.transparent, m.blending, m.side, !!m.vertexColors, m.alphaTest > 0, !!o.isInstancedMesh, !!o.isBatchedMesh, !!o.isSkinnedMesh, JSON.stringify(m.defines || {})].join('|');
    const seen = new Set(), have = new Set(), want = [], made = { doorways: 0, lamps: 0, meshes: 0 };
    g.world.traverse(o => {
      if (!/^(train-|psd-)/.test(o.name || '') || !o.material) return;
      if (o.name === 'train-doorways') made.doorways++;
      if (o.name === 'train-lamp') made.lamps++;
      made.meshes++;
      for (const m of [].concat(o.material)) {
        if (seen.has(m)) continue;
        seen.add(m);
        if (gl.properties.get(m).currentProgram) have.add(sig(o, m)); else want.push([sig(o, m), `${o.name} (${m.type}${m.name ? ' ' + m.name : ''})`]);
      }
    });
    const missing = want.filter(([k]) => !have.has(k)).map(([, what]) => what);
    return { made, materials: seen.size, missing };
  });
  await b.close();
  if (errors.length) console.log(`note: page errors: ${errors.slice(0, 3).join(' | ')}`);
  if (r.fail) { console.log(`FAIL ${r.fail}`); process.exit(1); }
  const fails = [];
  if (!r.made.doorways) fails.push('the open doorways not made by the warm-up');
  if (!r.made.lamps) fails.push('no lamp made by the warm-up');
  if (r.missing.length) fails.push(`${r.missing.length} materials with no program yet: ${r.missing.slice(0, 6).join(', ')}`);
  if (fails.length) { console.log(`FAIL ${fails.join('; ')}`); process.exit(1); }
  console.log(`PASS the trains' ${r.materials} materials (${r.made.meshes} meshes: the cars, the doorways, the platform doors, the lamps) compiled by the warm-up, before any is drawn`);
})();
