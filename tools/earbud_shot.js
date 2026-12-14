// The earphones on the one you play (radio.js on foot; people.js earbuds, game.js earTick), looked at close: for each of
// the two people you can play (Kagami as a woman, as a man), the gesture of putting them in from the walk's own camera
// (the hand rising to the ear, at its top, coming down) and then the head close from each side and from in front, the buds
// in, at the walk's hour. An ear covered by hair (a bob) has its bud under the hair, not drawn. Fails if the buds are not hung on the head when they should be, or are when they should not,
// or a bud's middle lies more than 6 mm inside the head's skin or more than 12 mm off it (by a ray from outside, through
// the drawn head: in the ear's bowl, not floating, not sunk), or, put in, the wrist did not come within 22 cm of the ear (the fist under it, the fingers at the bud).
// The stills (ears-<who>-*.png) are the look: hair over a bud, a bud through the cheek, a hand through the head.
//   xvfb-run -a node tools/earbud_shot.js [out_dir] [WxH]        (1440x900 a desktop, 390x844 a phone; HOUR=night|blue)
'use strict';
const { chromium } = require('playwright');
const { worldFor } = require('./world_wait');
const fs = require('fs');
const path = require('path');
const [,, OUT = '/tmp/earbuds', size = '1440x900'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600, HOUR = process.env.HOUR || 'blue';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); }, ok = m => console.log(`ok   ${m}`);
  for (const who of (process.env.WHO || 'W,M').split(',')) {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => { errors.push(String(e).slice(0, 300)); console.log('pageerror', errors[errors.length - 1]); });
  await p.addInitScript(([hour, who]) => {
    try { localStorage.setItem('bh-player', who); localStorage.setItem('bh-quality', 'high'); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: hour, w: 'clear', film: false })); } catch (e) { /* storage blocked */ }
  }, [HOUR, who]);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  await p.waitForFunction(() => window.__game && window.__game.radio && window.__game.radio() && window.__game.player.rig && window.__game.player.rig.earAt, null, { timeout: 300000, polling: 500 });
  if (phone) await p.touchscreen.tap(W / 2, H / 2); else await p.mouse.click(W / 2, H / 2);
  const frames = (n, dt = 0.05) => p.evaluate(([n, dt]) => { const g = window.__game; for (let i = 0; i < n; i++) g.frame(dt); }, [n, dt]);
  const buds = () => p.evaluate(() => { let n = 0; window.__game.player.rig.root.traverse(o => { if (o.userData && o.userData.earbud && o.visible) n++; }); return n; });

  {
    await p.waitForFunction(who => { const r = window.__game.player.rig; return r && r.earAt && (who === 'W' || /_M$/.test(r.character || '')); }, who, { timeout: 400000, polling: 1000 }).catch(async () => fail(`Kagami ${who}: not played (${await p.evaluate(() => window.__game.player.rig.character)})`));
    await frames(20);
    if ((await buds()) !== 0) fail(`Kagami ${who}: buds hung before the earphones were put in`);
    // put in: Z, as a player does, and the gesture's moments from the walk's own camera
    // (after the walk's own camera moves have ended, and with the stations' list in: a camera move or a film takes them out)
    await worldFor(p, () => { const g = window.__game; g.frame(0.05); return !g.cine.active && !(g.overture && g.overture() && g.overture().active); }, null, { timeout: 120000, polling: 300 }).catch(() => fail('the walk\'s camera never settled'));
    await p.evaluate(() => window.__game.radio().foot(1));
    await worldFor(p, () => { const g = window.__game; g.frame(0); return g.radio().ears; }, null, { timeout: 30000, polling: 100 }).catch(() => fail(`Kagami ${who}: the dial on foot did not put the earphones in`));
    let near = 9;
    await p.evaluate(() => window.__game.hold(true)); // (the page's own frames hold still: only these step the gesture)
    let tAt = 0;
    for (const [k, at] of [['rise', 0.28], ['top', 0.52], ['down', 0.8]]) {
      for (; tAt < at; tAt += 0.05) { await frames(1); const d = await p.evaluate(() => { const r = window.__game.player.rig, e = r.earAt(0), f = r.fist(new THREE.Vector3()); return e && f ? e.distanceTo(f) : 9; }); near = Math.min(near, d); }
      // (drawn here, in the same step as the pose: from in front and to the right of her, 1.7 m off, at the head's height)
      const shot = await p.evaluate(() => {
        const g = window.__game, r = g.player.rig, c = g.camera, e0 = r.earAt(0), e1 = r.earAt(1), mid = e0.clone().add(e1).multiplyScalar(0.5);
        r.animate(0, 0, 'ground', 0); r.root.updateMatrixWorld(true);
        const fw = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), e0.clone().sub(e1)).normalize(), side = e0.clone().sub(e1).normalize();
        const from = mid.clone().addScaledVector(fw, 1.4).addScaledVector(side, 0.9).add(new THREE.Vector3(0, -0.05, 0)), fov = c.fov;
        c.fov = 32; c.position.copy(from); c.lookAt(mid.clone().add(new THREE.Vector3(0, -0.22, 0))); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
        if (g.atmos && g.atmos.render) g.atmos.render(g.world, c); else g.renderer.render(g.world, c); c.fov = fov;
        return g.renderer.domElement.toDataURL('image/png');
      });
      fs.writeFileSync(path.join(OUT, `ears-${who}-gesture-${k}.png`), Buffer.from(shot.split(',')[1], 'base64'));
    }
    await frames(30); await p.evaluate(() => window.__game.hold(false)); await p.waitForTimeout(1500); // (the buds are hung by the page's own frame: a few of them)
    if (near > 0.22) fail(`Kagami ${who}: the hand never came to the ear (nearest ${near.toFixed(3)} m)`); else ok(`Kagami ${who}: the hand came to ${(near * 100).toFixed(1)} cm of the ear`);
    const n = await buds();
    const cov = await p.evaluate(() => window.__game.player.rig.earsCovered());
    console.log(`(Kagami ${who}: ears ${cov.map(c => (c ? 'under the hair' : 'open')).join(' and ')})`);
    const want = cov.filter(c => !c).length * 5;
    if (n !== want) fail(`Kagami ${who}: put in, ${n} parts of the buds are hung (want ${want}: five an open ear)`);
    // each bud against the drawn head: a ray from 10 cm out, in along the ear's outward line, to the first of the head's
    // own meshes (not the buds, not the hair's cards)
    const fit = await p.evaluate(() => {
      const g = window.__game, r = g.player.rig, out = [], rc = new THREE.Raycaster(), skin = [];
      r.root.updateMatrixWorld(true);
      r.root.traverse(o => { if (o.isMesh && o.material && /_head$/.test(o.material.name || '')) skin.push(o); });
      for (const k of [0, 1]) {
        const e = r.earAt(k), o = r.earOut(k); if (!e || !o) { out.push(null); continue; }
        rc.set(e.clone().addScaledVector(o, 0.1), o.clone().negate()); rc.far = 0.2;
        const hit = rc.intersectObjects(skin, false)[0];
        out.push(hit ? +((0.1 - hit.distance) * 1000).toFixed(1) : null); // (mm the bud's middle stands out of the skin: + out, - in)
      }
      return out;
    });
    for (const [k, mm] of fit.entries()) {
      if (cov[k]) continue; // (under the hair: in the ear, not drawn)
      if (mm == null) fail(`Kagami ${who}: no head's skin found under the ${k ? 'left' : 'right'} bud`);
      else if (mm < -6 || mm > 12) fail(`Kagami ${who}: the ${k ? 'left' : 'right'} bud's middle ${mm} mm from the skin (want -6 to 12)`);
      else ok(`Kagami ${who}: the ${k ? 'left' : 'right'} bud's middle ${mm} mm out of the skin, in the ear`);
    }
    // close: the camera held at 0.55 m from each ear and 0.75 m in front, drawn by the game's own renderer
    for (const [k, view] of [[0, 'right'], [1, 'left'], [-1, 'front']]) {
      const shot = await p.evaluate(k => {
        const g = window.__game, r = g.player.rig, c = g.camera, e0 = r.earAt(0), e1 = r.earAt(1), mid = e0.clone().add(e1).multiplyScalar(0.5);
        let from;
        if (k >= 0) { const e = k ? e1 : e0; from = e.clone().addScaledVector(r.earOut(k), 0.5).add(new THREE.Vector3(0, 0.05, 0)); }
        else { const fw = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), e0.clone().sub(e1)).normalize(); from = mid.clone().addScaledVector(fw, 0.75).add(new THREE.Vector3(0, 0.04, 0)); }
        window.__earCam = { from, at: k >= 0 ? (k ? e1 : e0) : mid };
        const fov = c.fov; c.fov = 30; c.position.copy(from); c.lookAt(window.__earCam.at); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
        if (g.atmos && g.atmos.render) g.atmos.render(g.world, c); else g.renderer.render(g.world, c); c.fov = fov; // (the game's own grade)
        return g.renderer.domElement.toDataURL('image/png'); // (read in the same task as it is drawn: after it, the canvas's buffer is cleared)
      }, k);
      fs.writeFileSync(path.join(OUT, `ears-${who}-close-${view}.png`), Buffer.from(shot.split(',')[1], 'base64'));
      await p.evaluate(() => { const c = window.__game.camera; c.updateProjectionMatrix(); });
    }
    // out again, and none left hung
    await p.evaluate(() => window.__game.radio().tick(0.05, { foot: true, talk: true }));
    await frames(40); await p.waitForTimeout(1500);
    if ((await buds()) !== 0) fail(`Kagami ${who}: taken out, buds still hung`); else ok(`Kagami ${who}: taken out by a talk, none hung`);
  }
  if (errors.length) fail(`${errors.length} page errors`);
  await b.close();
  }
  console.log(bad ? `FAIL earbuds: ${bad}` : `ok   earbuds: put in and taken out on both people, in their ears (${phone ? 'phone' : 'desktop'})`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
