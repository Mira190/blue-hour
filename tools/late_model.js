// A model that comes once the game is playing brings its new programs to the screen a frame's share at a time, never all in
// one frame (world.js gate: predraw; docs/PERFORMANCE.md "Compiled before Play"). A program's first draw is where a GPU builds
// its pipeline (about 150 ms each on an iPhone): a car that came after Play drew eight new programs in one frame, over the
// cap of six (mem's frame_gl on the runners, December 2026), because the gate lets a model in whole, and let it in whole in
// the first frame that had drawn nothing else new, however many it held. frame_gl sees that only when a model happens to come
// inside its window; this puts one there.
// After Play, a model marked whole (userData.whole, as a car, a person and the helicopter are) of TEN parts, each with a
// program of its own, is set before the camera, and the frame each of its programs is first drawn in is noted (useProgram,
// by the page's animation frame). It is compiled first, as the game compiles a model that comes late. It fails if any frame drew
// more than HARD (6) of them, or if the model was not whole on the screen within 90 s.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/late_model.js       (TIERS=high,low: a desktop's page and a phone's; default both)
const { chromium } = require('playwright');
const TIERS = (process.env.TIERS || 'high,low').split(','), PORT = process.env.PORT || 8800, PARTS = 10, HARD = +(process.env.HARD || 6);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  let fail = 0;
  for (const tier of TIERS) {
    const phone = tier === 'low', T = phone ? 'phone' : 'desktop';
    const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', '1'); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, tier);
    await ctx.addInitScript(() => {
      // each program's first draw, by the page's animation frame it fell in
      window.__frameNo = 0; const used = window.__firstUse = new Map();
      const tick = () => { window.__frameNo++; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
      for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (C) { const u = C.prototype.useProgram; C.prototype.useProgram = function (p) { if (p && !used.has(p)) used.set(p, window.__frameNo); return u.call(this, p); }; }
    });
    const p = await ctx.newPage();
    const errors = []; p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
    await p.goto(`http://localhost:${PORT}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && window.__game; }, null, { timeout: 1200000, polling: 500 });
    await p.waitForTimeout(5000);
    await p.evaluate(() => document.getElementById('gt-play').click());
    await p.waitForFunction(() => { const s = window.__game.story.state; return s.phase !== 'idle' && s.phase !== 'dressed'; }, null, { timeout: 600000, polling: 250 });
    await p.waitForTimeout(5000);
    // the model: ten parts, each a material of its own program (a define of its own), two metres before the camera
    await p.evaluate(n => {
      const g = window.__game, T = window.THREE, cam = g.camera, u = new T.Group();
      u.name = 'late-model'; u.userData.whole = true;
      for (let i = 0; i < n; i++) {
        const m = new T.MeshStandardMaterial({ color: 0x808080 + i * 997, roughness: 0.6 });
        m.customProgramCacheKey = () => `late-model-${i}`;
        m.onBeforeCompile = sh => { sh.fragmentShader = `#define OE_LATE_${i}\n${sh.fragmentShader}`; };
        const mesh = new T.Mesh(new T.BoxGeometry(0.2, 0.2, 0.2), m);
        mesh.position.set((i % 5 - 2) * 0.3, Math.floor(i / 5) * 0.3, 0);
        u.add(mesh);
      }
      // (compiled first, as the game compiles a model that comes late before it shows it (game.js compileFor, through
      // lateCompile): what this asks about is its first draws, not how fast a software renderer links. Its compile is asked for
      // out of sight, then it is set before the camera)
      u.visible = false; g.world.add(u); window.__lateModel = u;
      return Promise.resolve(g.lateCompile ? g.lateCompile(u) : null).catch(() => {}).then(() => {
        const d = new T.Vector3(); cam.getWorldDirection(d);
        u.position.copy(cam.position).addScaledVector(d, 2); u.quaternion.copy(cam.quaternion);
        u.visible = true; window.__lateFrom = window.__frameNo;
      });
    }, PARTS);
    // (whole: each part's program drawn; onAfterRender is called for a draw the gate held as well)
    const allUsed = () => { const R = window.__game.renderer; return window.__lateModel.children.every(m => { const cp = R.properties.get(m.material).currentProgram; return cp && window.__firstUse.has(cp.program); }); };
    await p.waitForFunction(allUsed, null, { timeout: 90000, polling: 200 }).catch(() => {});
    const r = await p.evaluate(() => {
      const g = window.__game, R = g.renderer, u = window.__lateModel, by = {};
      let firsts = 0;
      for (const m of u.children) {
        const mp = R.properties.get(m.material);
        for (const q of mp.programs ? mp.programs.values() : []) { const f = window.__firstUse.get(q.program); if (f != null) { by[f] = (by[f] || 0) + 1; firsts++; } }
      }
      return { whole: u.children.every(m => { const cp = R.properties.get(m.material).currentProgram; return cp && window.__firstUse.has(cp.program); }), firsts, frames: by, gate: R.__gate ? R.__gate.n : null };
    });
    const max = Object.values(r.frames).reduce((a, v) => Math.max(a, v), 0), spread = Object.keys(r.frames).length;
    if (!r.whole) { fail++; console.log(`FAIL ${T}: the model of ${PARTS} parts that came after Play was not whole on the screen in 90 s (${r.firsts} of its programs drawn; gate ${JSON.stringify(r.gate)})`); }
    else if (max > HARD) { fail++; console.log(`FAIL ${T}: a model that came after Play drew ${max} programs new to the screen in one frame (cap ${HARD}): its ${r.firsts} came in ${spread} frame${spread > 1 ? 's' : ''} (${JSON.stringify(r.frames)})`); }
    else console.log(`ok   ${T}: a model of ${PARTS} new programs that came after Play drew at most ${max} of them a frame, over ${spread} frames, and was whole on the screen (gate: drawn ahead ${(r.gate && r.gate.pre) || 0})`);
    if (errors.length) { fail++; console.log(`FAIL ${T}: page errors: ${errors.slice(0, 2).join(' | ')}`); }
    await ctx.close();
  }
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
