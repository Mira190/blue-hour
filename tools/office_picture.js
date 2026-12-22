// The first photograph has the old woman in it, to be found by whoever looks and plain at the end of the last card's push in
// (docs/STORY.md, "The first photograph"). The office's picture is taken from where the street is given and from two other
// places on that kerb; in each, by the lens as it was: how much of the picture she is, whether anyone else's body lies over
// hers or against it, and how many of the canvas's own pixels she has in the second picture, taken through the lens closed on her.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/office_picture.js out_dir [WxH]      (out_dir: the two pictures of each, and job.json for tools/story_play.js JOBSHOT)
// Fails if anybody stands across her or within GAP of her own width, if she is under SHARE of the second picture's height, or
// has fewer than PX pixels in it.
const { chromium } = require('playwright');
const fs = require('fs');
const { skip } = require('./draw_skip');
const [,, out = '/tmp/office-picture', size = '1440x900'] = process.argv;
const GAP = 0.5, SHARE = 0.33, PX = +(process.env.PX || 90);
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500;
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] });
  const errors = [], fail = m => { errors.push(m); console.log('FAIL', m); };
  for (const [name, side, back] of [['kerb', 0, 0], ['left', -4, 0], ['right', 4, 2]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +process.env.DPR || (phone ? 3 : 1), hasTouch: phone, isMobile: phone });
    p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 200)}`));
    await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'medium'));
    // (who is where as the picture is read: the frame of the Stop in which the page takes it, before the lens comes down)
    await p.addInitScript(() => { const look = () => { requestAnimationFrame(look); const g = window.__game, st = g && g.story && g.story.state; if (!st || !st.jobShot || window.__who || !st.jobShot.at) return;
      const c = g.camera, T = window.THREE, v = new T.Vector3(), box = (x, y, z, tall) => { if (v.set(x, z + 1, -y).applyMatrix4(c.matrixWorldInverse).z > -0.5) return null; /* (behind the lens) */ const P = [[x, y, z], [x, y, z + tall]].map(([a, b, d]) => { v.set(a, d, -b).project(c); return [v.x * 0.5 + 0.5, 0.5 - v.y * 0.5, v.z]; }); if (P[0][2] > 1 || P[1][2] > 1) return null; const hh = Math.abs(P[0][1] - P[1][1]), ww = hh * c.projectionMatrix.elements[0] / c.projectionMatrix.elements[5] * 0.42 / tall * 0.5; return [P[0][0] - ww, Math.min(P[0][1], P[1][1]), P[0][0] + ww, Math.max(P[0][1], P[1][1])]; };
      const drawn = g.crowdDraw && g.crowdDraw(), her = st.cast[st.fr.job.her], C = g.crowd, others = [];
      for (let i = 0; i < C.active; i++) { const q = C.P[i]; if (q.line < 0 && !q.pz) continue; if (Math.hypot((q.rx ?? q.x) - c.position.x, (q.ry ?? q.y) + c.position.z) > Math.hypot(her.x - c.position.x, her.y + c.position.z) + 4) continue; /* (well behind her: in the station, past its glass) */ const qx = q.rx ?? q.x, qy = q.ry ?? q.y, qz = q.rz ?? q.z ?? her.z; if (g.nav.col.pick(c.position.x, -c.position.z, c.position.y, qx, qy, qz + 1.3)) continue; /* (behind a wall: in the station, not in the picture) */ const e = box(q.rx ?? q.x, q.ry ?? q.y, q.rz ?? q.z ?? her.z, 1.7); if (e) others.push(e.concat([+(Math.hypot(qx - c.position.x, qy + c.position.z)).toFixed(1), +Math.hypot(qx - her.x, qy - her.y).toFixed(1), drawn ? (drawn.shows(i) ? 1 : 0) : -1, i, q.pz ? 1 : 0, q.line])); }
      window.__who = { her: box(her.x, her.y, her.z, 1.55), others, canvas: [g.renderer.domElement.width, g.renderer.domElement.height] }; }; requestAnimationFrame(look); });
    await skip(p, 15);
    await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&preface=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 300000, polling: 300 });
    await p.evaluate(() => document.getElementById('gt-play').click());
    await p.waitForFunction(() => { const st = window.__game.story.state, o = document.getElementById('g-story-order'); if (o && o.classList.contains('on')) document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true })); return st.beat === 'job' && st.jobReady && st.cast[st.fr.job.her].rig; }, null, { timeout: 300000, polling: 300 });
    await p.evaluate(([side, back]) => { const g = window.__game, pl = g.player, J = g.story.state.fr.job.at, dx = J[0] - pl.x, dy = J[1] - pl.y, l = Math.hypot(dx, dy); pl.x += dy / l * side - dx / l * back; pl.y += -dx / l * side - dy / l * back; pl.h = g.cam.yaw = Math.atan2(J[0] - pl.x, J[1] - pl.y); g.cam.pitch = 0.3; }, [side, back]);
    await p.waitForTimeout(700); await p.evaluate(() => window.__game.story.raise(true));
    await p.waitForFunction(() => window.__game.story.state.jobT > 0.6, null, { timeout: 120000, polling: 100 });
    await p.evaluate(() => { window.__draw.all = true; window.__game.story.shoot(); });
    await p.waitForFunction(() => { const q = window.__game.story.state.jobShot; return !!(q && q.src); }, null, { timeout: 60000, polling: 100 }).catch(() => {});
    const r = await p.evaluate(() => ({ job: window.__game.story.state.jobShot, who: window.__who || null })), J = r.job;
    if (!J || !J.at || !J.near || !r.who) { fail(`${name}: she is not in the picture, or was not taken again: ${JSON.stringify(J && { her: J.her, at: J.at, near: !!J.near })}`); await p.close(); continue; }
    for (const k of ['src', 'near']) fs.writeFileSync(`${out}/${name}-${k}.jpg`, Buffer.from(J[k].split(',')[1], 'base64'));
    if (name === 'kerb') fs.writeFileSync(`${out}/job.json`, JSON.stringify(J));
    const H = r.who.her, ww = H[2] - H[0], over = r.who.others.filter(o => o[2] > H[0] && o[0] < H[2] && o[3] > H[1] && o[1] < H[3]).length;
    const gap = r.who.others.filter(o => o[3] > H[1] && o[1] < H[3]).reduce((m, o) => Math.min(m, Math.max(o[0] - H[2], H[0] - o[2]) / ww), 9);
    const [cw, ch] = r.who.canvas, sh = Math.min(cw, ch * 1.5) / 1.5, tall = (H[3] - H[1]) * ch, k = J.at[2] - J.at[0], share = tall / sh / k, px = Math.round(share * Math.min(sh, 480));
    console.log(`${name}: she is ${(tall / sh * 100).toFixed(1)}% of the picture's height, the nearest body ${gap.toFixed(1)} of her width away, ${over} over her; in the second picture ${(share * 100).toFixed(0)}%, ${px} pixels (canvas ${cw}x${ch})${over ? ` over her: ${JSON.stringify(r.who.others.filter(o => o[2] > H[0] && o[0] < H[2] && o[3] > H[1] && o[1] < H[3]).map(o => o.slice(4)))}` : ''}`);
    if (over || gap < GAP) fail(`${name}: ${over ? `${over} people stand across her` : `somebody stands ${gap.toFixed(2)} of her width from her`} in the first photograph`);
    if (share < SHARE) fail(`${name}: she is ${(share * 100).toFixed(0)}% of the last picture's height`);
    if (px < PX) fail(`${name}: she has ${px} pixels in the last picture`);
    await p.close();
  }
  await b.close();
  if (errors.length) { console.log(`${errors.length} failure(s)`); process.exit(1); }
  console.log('ok');
})().catch(e => { console.error(e); process.exit(2); });
