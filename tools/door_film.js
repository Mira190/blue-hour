// A taken car's driver getting out through its door (issue 288; cars.js doorFor, taken.js), filmed: on the walk at the
// hour asked, a car of the traffic standing still is taken (as tools/take_car.js does), and the world is stepped a
// fifteenth of a second at a time while a free camera holds still beside the car, a frame saved each step, from two
// places: ahead of the door on the driver's side, and behind it looking along the car into the opening. The frames are
// put together into a clip at their own pace and at half of it (ffmpeg). For the owner to see, not a check.
//   xvfb-run -a node tools/door_film.js out_dir [WxH] [hour: blue|night|noon]      MODEL=Car_Sedan to take that model
const { chromium } = require('playwright');
const fs = require('fs');
const { execFileSync } = require('child_process');
const [,, out = '/tmp/door-film', size = '1440x900', hour = 'blue'] = process.argv;
const FPS = 15, SECS = +(process.env.SECS || 3.2);
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, tag = phone ? 'phone' : 'desk';
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 300)}`));
  fs.mkdirSync(out, { recursive: true });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-player', 'kagami'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  await p.evaluate(async hr => {
    const g = window.__game;
    if (g.lateReady) await g.lateReady();
    g.hold(true);
    g.walkStart({ t: hr, w: 'clear' });
    for (let i = 0; i < 40; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
  }, hour);
  await p.waitForFunction(() => { const g = window.__game; return g.vlib.carsFull && g.myCar(); }, null, { timeout: 600000, polling: 1000 });
  // (a car of the traffic standing still, of the model asked if any, you on the ground beside its driver's door)
  const pick = await p.evaluate(model => {
    const g = window.__game, P = g.player;
    for (let i = 0; i < 600; i++) {
      const cs = g.cars.live.filter(c => c.line >= 0 && !c.bus && Math.abs(c.v) < 0.3 && (!model || c.model === model || i > 400) && Math.hypot(c.x - P.x, c.y - P.y) < 200).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y));
      for (const c of cs) {
        for (const s of [-1, 1]) {
          const fx = Math.sin(c.h), fy = Math.cos(c.h), l = s * (c.hw + 0.7), x = c.x - fy * l, y = c.y + fx * l, f = g.nav.floorAt(x, y, c.z + 2);
          if (!f || Math.abs(f.z - c.z) > 0.6) continue;
          Object.assign(P, { x, y, z: f.z, h: c.h, speed: 0 });
          g.advance(0.05);
          const a = g.currentAction();
          if (a && a.car === c && Math.abs(c.v) < 0.4) return { model: c.model, hex: c.hex, at: [c.x, c.y] };
        }
      }
      g.advance(0.25);
    }
    return null;
  }, process.env.MODEL || 'Car_Sedan');
  if (!pick) { console.log('FAIL no car standing in the traffic was offered to take'); await b.close(); process.exit(1); }
  const key = `${pick.model}|${pick.hex}|`;
  await p.waitForFunction(k => (window.__game.takePreps() || []).some(q => q.key.startsWith(k) && q.ready), key, { timeout: 120000, polling: 250 }).catch(() => {});
  // the free camera, the HUD hidden; the car taken, the world held at that step
  const took = await p.evaluate(() => {
    const g = window.__game;
    const st = document.createElement('style');
    st.textContent = '#g-hud, .g-hud, #g-toast, #g-caption, .tour, #g-onboard, #g-tour, #g-area, .g-keys, #g-keys, #g-walk-acts, .g-prompt, #g-prompt { display: none !important; }';
    document.head.appendChild(st);
    window.__shot = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
    const gl = g.renderer, r0 = gl.render;
    gl.render = function (scene, cam) { if (cam === g.camera && window.__shot.on) { cam.position.copy(window.__shot.pos); cam.lookAt(window.__shot.look); cam.updateMatrixWorld(true); } return r0.apply(this, arguments); };
    g.hold(true);
    const a = g.currentAction();
    if (!a || !a.car) return { no: 'not offered' };
    g.interact();
    const m = g.myCar();
    return { model: m.C.name, door: !!m.C.hasDoor, pose: { x: m.D.st.x, y: m.D.st.y, z: m.D.st.z, h: m.D.st.h } };
  });
  if (took.no) { console.log(`FAIL ${took.no}`); await b.close(); process.exit(1); }
  console.log(`took a ${took.model} (a door of its own: ${took.door}) at ${took.pose.x.toFixed(1)},${took.pose.y.toFixed(1)}`);
  // (the state at the moment of E kept, to film it again from the second place: the world is stepped back to it by
  // stepping no further than the first film: each place is its own take, from E)
  const angles = [
    { name: 'front', eye: [3.6, 3.2, 1.45], look: [0.9, 0.1, 0.85] },   // (right of the car and ahead of its door: across it, its hinge nearest)
    { name: 'rear', eye: [2.0, -4.6, 1.6], look: [0.8, 0.8, 0.9] },     // (behind the door on the driver's side, along the car into the opening)
  ];
  const ang = angles[+(process.env.ANGLE || 0)] || angles[0];
  await p.evaluate(([a, pose]) => {
    const g = window.__game, S = window.__shot, fx = Math.sin(pose.h), fy = Math.cos(pose.h), rx = Math.cos(pose.h), ry = -Math.sin(pose.h);
    const at = ([r, f, z]) => new THREE.Vector3(pose.x + rx * r + fx * f, pose.z + z, -(pose.y + ry * r + fy * f));
    S.pos.copy(at(a.eye)); S.look.copy(at(a.look)); S.on = true;
    g.camera.fov = 42; g.camera.updateProjectionMatrix();
  }, [ang, took.pose]);
  const dir = `${out}/${tag}-${ang.name}`;
  fs.mkdirSync(dir, { recursive: true });
  const n = Math.round(SECS * FPS), doors = [];
  for (let i = 0; i < n; i++) {
    const d = await p.evaluate(async dt => {
      const g = window.__game, f = () => new Promise(r => requestAnimationFrame(r));
      if (dt) g.advance(dt);
      const gl = g.renderer; let last = gl.info.render.frame, drawn = 0;
      for (let k = 0; k < 300 && drawn < 2; k++) { await f(); if (gl.info.render.frame !== last) { last = gl.info.render.frame; drawn++; } }
      return +g.myCar().C.door().toFixed(2);
    }, i ? 1 / FPS : 0);
    doors.push(d);
    await p.screenshot({ path: `${dir}/${String(i).padStart(3, '0')}.png` });
  }
  console.log(`${ang.name}: ${n} frames, the door ${doors.join(' ')}`);
  await b.close();
  try {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%03d.png`, '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-pix_fmt', 'yuv420p', `${dir}.mp4`]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS / 2), '-i', `${dir}/%03d.png`, '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-pix_fmt', 'yuv420p', `${dir}-half.mp4`]);
    console.log(`clips: ${dir}.mp4, ${dir}-half.mp4`);
  } catch (e) { console.log(`(no clip: ${String(e).slice(0, 200)})`); }
})().catch(e => { console.log(`FAIL ${String(e).slice(0, 300)}`); process.exit(1); });
