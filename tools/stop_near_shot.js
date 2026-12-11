// The opening film at a moment, with a handbill of the stopped air set near its camera, drawn with stopfx.js's rule
// against the lens (oeNear) and without it: the before and after of a thing that hangs coming as near a film's camera as
// it falls (the first-minute session's still at 18 s on a phone, December 2026). What hangs is placed at random, so a
// still of the film at that second need not catch one near the lens; this sets one there, square to the lens, as
// tools/stop_near.js does on a bare page, and draws the frame the film draws.
// "Without" is the same build with the rule's size set to nought on each material (uOeR: no size, never shrunk).
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/stop_near_shot.js out_dir [WxH, 390x844] [seconds into the film, 18] [metres off the lens, 1.5]
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [,, out = 'stop-near-shot', size = '390x844', atArg = '18', dArg = '1.5'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 700, AT = +atArg, D = +dArg, PORT = process.env.PORT || 8800;
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, hasTouch: phone, isMobile: phone });
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 300)));
  await p.addInitScript({ path: path.join(__dirname, 'film', 'clock.js') });
  await p.addInitScript(q => { try { localStorage.setItem('bh-quality', q); localStorage.removeItem('bh-overture'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await p.goto(`http://localhost:${PORT}/index.html?overture=1#play-shibuya`);
  await p.waitForFunction(() => window.__game && document.getElementById('g-loader') && document.getElementById('g-loader').classList.contains('out'), null, { timeout: 1500000, polling: 1000 });
  await p.evaluate(() => { __vt.start(); document.getElementById('gt-play').click(); });
  await p.waitForFunction(() => __vt.pending > 0, null, { timeout: 120000, polling: 100 });
  await p.evaluate(() => { const r = __game.renderer, f = r.render.bind(r); r.render = (sc, c) => { if (c && c.isPerspectiveCamera && sc === __game.world) window.__lastCam = c; return f(sc, c); }; });
  const step = n => p.evaluate(n => { for (let i = 0; i < n; i++) __vt.step(1000 / 24); }, n);
  // to the second asked for, on the film's own clock, and a few frames for the ground's detail to settle
  const total = await p.evaluate(() => __game.overture().total);
  for (let i = 0; i < 2; i++) { await p.evaluate(({ t, total }) => __game.cine.seek(t / total), { t: AT, total }); await step(4); }
  const shot = async (tag, rule) => {
    const r = await p.evaluate(({ t, d, rule }) => {
      const G = __game, o = G.overture(), fx = G.stopFx, THREE = window.THREE;
      const s = o.shots.find(x => t >= x.t0 && t < x.t0 + x.dur) || o.shots[o.shots.length - 1], q = o.sample(s, (t - s.t0) / s.dur);
      if (!fx.groups().length) fx.air(q.pos.clone().setY(q.pos.y - 1.6));
      const [leaves] = fx.groups(); if (!leaves) return { err: 'no stopped air' };
      // (the camera the frame is drawn with, as the renderer was last handed it: the film's pose is its own, not the sample's)
      const cam = window.__lastCam; if (cam) { cam.updateMatrixWorld(); q.pos.setFromMatrixPosition(cam.matrixWorld); q.look.copy(q.pos).add(new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion()))); }
      const bill = leaves.children[2], fwd = q.look.clone().sub(q.pos).normalize();
      const m = new THREE.Matrix4().lookAt(q.pos, q.look, new THREE.Vector3(0, 1, 0)), Q = new THREE.Quaternion().setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)));
      const P = q.pos.clone().addScaledVector(fwd, d).sub(leaves.parent.position);
      // (the card's own place, turn and size, held still: stopfx's tick lays every card's matrix from them each frame)
      const c = leaves.userData.it.find(x => x.bill); c.p.copy(P); c.e.setFromQuaternion(Q); c.s = 0.43; c.v.set(0, 0, 0); c.w.set(0, 0, 0); c.rest = 0;
      for (const g of fx.groups()) for (const c of g.children) { const u = c.material.userData.r; if (u) { u.keep = u.keep ?? u.value; u.value = rule ? u.keep : 0; } }
      return { shot: s.id, k: +((t - s.t0) / s.dur).toFixed(2), cam: q.pos.toArray().map(v => +v.toFixed(1)), near: cam && cam.near, air: leaves.parent.position.toArray().map(v => +v.toFixed(1)), shown: [leaves.parent.visible, leaves.visible, bill.visible, bill.material.opacity, fx.airShown] };
    }, { t: AT, d: D, rule });
    await step(1);
    const f = path.join(out, `${size}-${AT}s-${tag}.jpg`);
    fs.writeFileSync(f, await p.screenshot({ type: 'jpeg', quality: 90 }));
    console.log(`${f}: ${JSON.stringify(r)}`);
  };
  await shot('without', false);
  await shot('with', true);
  if (errs.length) console.log('page errors:', errs.join(' | '));
  await b.close();
})();
