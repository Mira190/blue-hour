// The car's chase view with a post on the line from the lens to the car, seen past and not (web/lens.js peek, game.js
// updateCamera): a still of each, for the eye, beside tools/peek_check.js, which measures it on foot.
//   python3 -m http.server 8800 --directory web &   xvfb-run -a node tools/peek_car_shot.js out_dir [1440x900]
const { chromium } = require('playwright');
const fs = require('fs');
const { startPlay } = require('./start_play');
const [,, OUT = '/tmp/peek-car', SIZE = '1440x900'] = process.argv;
const [w, h] = SIZE.split('x').map(Number), PORT = process.env.PORT || 8800;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(process.env.DISPLAY ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] } : {});
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +process.env.DPR || 1 }); // (DPR=2: the pattern judged as a person sees it)
  await ctx.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); localStorage.setItem('bh-onboard', '1'); } catch (e) { /* storage blocked */ } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await p.goto(`http://localhost:${PORT}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await startPlay(p);
  await p.waitForFunction(() => { const g = window.__game, q = g && g.peekState && g.peekState(); return q && q.on; }, null, { timeout: 900000, polling: 1000 });
  // into your car: brought to you and got into
  await p.evaluate(() => { const g = window.__game; if (g.bringCar) g.bringCar(); });
  await p.waitForTimeout(3000);
  await p.evaluate(() => { const g = window.__game; if (g.advance) g.advance(0.3); g.enterCar(); });
  await p.waitForFunction(() => { const g = window.__game, q = g.peekState(); return g.player.mode === 'car' && q.on && q.k > 0.9; }, null, { timeout: 120000, polling: 500 });
  // (driven on two seconds, so that the chase view has come round behind the car and follows it)
  await p.keyboard.down('w'); await p.waitForTimeout(2500); await p.keyboard.up('w'); await p.keyboard.down('s'); await p.waitForTimeout(1500); await p.keyboard.up('s');
  await p.waitForFunction(() => { const g = window.__game, THREE = window.THREE, q = g.peekState(), t = new THREE.Vector3(...q.target).applyMatrix4(g.camera.matrixWorldInverse); return -t.z > 3 && Math.abs(t.x / -t.z) < 0.5; }, null, { timeout: 120000, polling: 500 }).catch(() => console.log('(the chase view did not come round behind the car)'));
  const r = await p.evaluate(async () => {
    const g = window.__game, THREE = window.THREE, cam = g.camera, q = g.peekState();
    const frame = () => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
    const d = Math.max(cam.near + 0.5, Math.min(2.2, q.near - 0.4)), at = cam.localToWorld(new THREE.Vector3(q.sx * d, q.sy * d, -d));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 4, 16), new THREE.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.5 }));
    post.position.copy(at); g.world.add(post); window.__post = post;
    for (let i = 0; i < 4; i++) await frame();
    const sp = at.clone().project(cam);
    const dir = cam.getWorldDirection(new THREE.Vector3()); window.__peekProbe = { pos: cam.position.toArray().map(v => +v.toFixed(1)), dir: dir.toArray().map(v => +v.toFixed(2)), target: q.target, parent: cam.parent ? cam.parent.type : null, mwPos: new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld).toArray().map(v => +v.toFixed(1)) };
    const car = new THREE.Vector3(...q.target).applyMatrix4(cam.matrixWorldInverse), cs = [+(car.x / -car.z).toFixed(3), +(car.y / -car.z).toFixed(3)], ps = [+q.sx.toFixed(3), +q.sy.toFixed(3)];
    return { near: q.near, d, mode: g.player.mode, camNear: cam.near, cs, ps, carD: +(-car.z).toFixed(2), sp: [+sp.x.toFixed(2), +sp.y.toFixed(2), +sp.z.toFixed(3)], vis: post.visible, inWorld: !!post.parent };
  });
  // (the camera held where it is for both: no input, the post on its line)
  await p.evaluate(async () => { const was = OELens.peek; window.__was = was; OELens.peek = () => was(0); await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))); });
  await p.screenshot({ path: `${OUT}/car-whole.png`, timeout: 180000 });
  await p.evaluate(async () => { OELens.peek = window.__was; await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res))); });
  await p.screenshot({ path: `${OUT}/car-peek.png`, timeout: 180000 });
  console.log(JSON.stringify(await p.evaluate(() => window.__peekProbe)));
  console.log(`car chase, a post ${r.d.toFixed(1)} m from the lens (the band to ${r.near.toFixed(1)} m, the near plane ${r.camNear} m, on the screen at ${r.sp}, drawn ${r.vis} ${r.inWorld}; the fade's line ${r.ps}, the line to the car ${r.cs} at ${r.carD} m), ${r.mode}: ${OUT}/car-peek.png, ${OUT}/car-whole.png${errs.length ? '; page errors: ' + errs.join('; ') : ''}`);
  await b.close();
})();
