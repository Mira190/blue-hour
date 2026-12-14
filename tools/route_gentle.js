// The guide's routes are built gently (a quarter of the main thread) while nothing reads them and something else wants the
// thread (web/game/cardrive.js, route.js slice): behind the title, through the way in while the player cannot walk yet, and
// while a picture asked for now waits to be sent (world.js uploadUrgent). At full pace the build held the picture queue's
// slots, and your car's pictures were sent 20 s after they were asked for on a slow runner (walk4 on train-3, December 2026).
// A harness cannot make a runner slow, so it holds the rule: on the walk, the player on foot and nothing up, the build is at
// full pace; a picture asked for now (a mesh of its own, OEWorld.upload { now }) makes it gentle; a talk up makes it gentle.
//   xvfb-run -a node tools/route_gentle.js           (PORT=n: a server there)
'use strict';
const { chromium } = require('playwright');
const { worldWait } = require('./world_wait');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  await p.addInitScript(() => {
    try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ }
    addEventListener('three-ready', () => { const R = THREE.WebGLRenderer; THREE.WebGLRenderer = class extends R { constructor(...a) { super(...a); window.__R = this; } }; }, { once: true });
  });
  const fails = [];
  const fail = m => { fails.push(m); console.log('FAIL', m); };
  // (the walk a player sets out on from the title, not ?walk=1, the builder's page, which is never played)
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&lang=en`, { waitUntil: 'domcontentloaded', timeout: 300000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && window.__R && t && !t.hidden; }, null, { timeout: 1200000, polling: 1000 });
  await p.waitForTimeout(2000);
  await p.evaluate(() => window.__game.walkStart({ t: '17:20', w: 'clear' }));
  const rest = await worldWait(p, () => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); return g.player.mode === 'foot' && !g.dlg.open && !g.cine.active && !g.arriving() && !OEWorld.uploadUrgent(); }, { seconds: 240, why: () => { const g = window.__game; return { dlg: !!g.dlg.open, cine: !!g.cine.active, arriving: !!g.arriving(), urgent: OEWorld.uploadUrgent(), mode: g.player.mode }; } });
  if (!rest.met) fail(`the walk never came to rest with no picture waiting, in ${rest.s} s of the world's time (${rest.wall} s of the wall): ${rest.why}`);
  const r = await p.evaluate(() => {
    const g = window.__game, out = {};
    out.idle = g.ways.gentleNow;
    // (a picture asked for now: a mesh of its own, its texture new to the GPU)
    const T = window.THREE, d = new Uint8Array(64 * 64 * 4).fill(200), tex = new T.DataTexture(d, 64, 64); tex.needsUpdate = true;
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex }));
    OEWorld.upload(window.__R, m, { now: true });
    out.urgent = OEWorld.uploadUrgent(); out.withPicture = g.ways.gentleNow;
    return out;
  });
  if (r.idle) fail('on foot on the walk with nothing up and no picture waiting, the route build is still gentle: it never comes to its full pace');
  if (!r.urgent) fail('a picture asked for now is not counted as waiting (world.js uploadUrgent)');
  else if (!r.withPicture) fail('a picture asked for now waits, and the route build is not gentle: it holds the picture queue\'s slots (your car\'s, walk4)');
  const talk = await p.evaluate(() => { const g = window.__game; g.dlg.show({ name: 'route_gentle', role: '' }, ['a line'], null, () => {}); const on = g.dlg.open, gentle = g.ways.gentleNow; if (g.dlg.quit) g.dlg.quit(); return { on, gentle }; });
  if (talk.on && !talk.gentle) fail('a talk up, and the route build is not gentle');
  await b.close();
  if (fails.length) process.exit(1);
  console.log(`ok   route_gentle: at full pace on foot with nothing up; gentle while a picture asked for now waits${talk.on ? ' and while a talk is up' : ''}`);
})().catch(e => { console.log('FAIL route_gentle:', String(e).slice(0, 300)); process.exit(1); });
