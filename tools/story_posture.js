// The story's old people stoop: the bend laid on their backs (game.js storyFigure, `bend`) brings the head forward of the
// hips along the way they face, never back. Each figure over 70 is measured with its bend and with it taken off, by its
// own bones, and stilled side-on (docs/LESSONS.md L104).
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/story_posture.js [out_dir]
// Fails if the bend moves a head backwards, or by less than 2 cm forward.
const { chromium } = require('playwright');
const fs = require('fs');
const { skip, whole } = require('./draw_skip');
const out = process.argv[2] || '';
(async () => {
  if (out) fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] });
  const p = await b.newPage({ viewport: { width: 900, height: 700 } }), errors = [], fail = m => { errors.push(m); console.log('FAIL', m); };
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 200)}`));
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'low'); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } });
  await skip(p, 15);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&preface=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 300000, polling: 300 });
  await p.evaluate(() => document.getElementById('gt-play').click());
  // (themselves, not whoever stands in while their model comes: storyFigure)
  await p.waitForFunction(() => { const c = window.__game.story.state.cast, L = Object.values(c || {}).filter(f => f.age >= 70); return L.length > 1 && L.every(f => f.rig); }, null, { timeout: 120000, polling: 300 }).catch(() => fail('the old people of the cast never came'));
  await p.waitForTimeout(1500);
  const R = await p.evaluate(() => {
    const T = window.THREE, out = [], c = window.__game.story.state.cast;
    for (const id in c) { const f = c[id]; if (!(f.age >= 70) || !f.rig) continue;
      f.animate(0); // (posed once: the bend is laid on in it)
      const root = f.rig.root, B = {}, bent = []; root.traverse(o => { if (!o.isBone) return; if (/Pelvis$|Hips$/.test(o.name) && !B.hip) B.hip = o; if (/Head$/.test(o.name) && !B.head) B.head = o; if (o.userData.bent) bent.push(o); });
      const ahead = () => { for (const o of bent) o.updateMatrix(); root.updateMatrixWorld(true); const h = new T.Vector3().setFromMatrixPosition(B.head.matrixWorld), q = new T.Vector3().setFromMatrixPosition(B.hip.matrixWorld); return (h.x - q.x) * Math.sin(f.yaw) + (h.z - q.z) * -Math.cos(f.yaw); };
      const on = ahead(); const keep = bent.map(o => o.quaternion.clone()); for (const o of bent) o.quaternion.copy(o.userData.raw); const off = ahead(); bent.forEach((o, i) => o.quaternion.copy(keep[i])); root.updateMatrixWorld(true);
      out.push({ id, at: [f.x, f.y, f.z], yaw: f.yaw, bones: bent.length, bent: +(on * 100).toFixed(1), straight: +(off * 100).toFixed(1) }); }
    return out; });
  for (const r of R) { const by = r.bent - r.straight; console.log(`${by >= 2 ? 'ok  ' : 'FAIL'} ${r.id}: the head ${r.bent} cm ahead of the hips, ${r.straight} with no bend: the bend (${r.bones} bones) moves it ${by.toFixed(1)} cm forward`); if (by < 2) errors.push(r.id); }
  if (out) for (const r of R) { // (side-on, from two and a half metres to their right)
    await p.evaluate(r => { const g = window.__game, T = window.THREE, sx = Math.cos(r.yaw), sy = -Math.sin(r.yaw), c = g.camera; const W = (x, y, z) => new T.Vector3(x, z, -y);
      window.__side = () => { c.position.copy(W(r.at[0] + sx * 2.6, r.at[1] + sy * 2.6, r.at[2] + 1.1)); c.fov = 42; c.near = 1.5; c.updateProjectionMatrix(); c.lookAt(W(r.at[0], r.at[1], r.at[2] + 0.85)); c.updateMatrixWorld(true); }; }, r);
    const src = await p.evaluate(() => { const g = window.__game; window.__side(); const R = g.renderer || (g.gl && g.gl()); if (!R) return null; let sc = g.camera; while (sc.parent) sc = sc.parent; const w = g.world || sc; R.render(w, g.camera); return R.domElement.toDataURL('image/jpeg', 0.9); });
    if (src) fs.writeFileSync(`${out}/${r.id}.jpg`, Buffer.from(src.split(',')[1], 'base64')); else await whole(p, () => p.screenshot({ path: `${out}/${r.id}.png` }));
  }
  await b.close();
  if (errors.length) { console.log(`${errors.length} failure(s)`); process.exit(1); }
  console.log('ok');
})().catch(e => { console.error(e); process.exit(2); });
