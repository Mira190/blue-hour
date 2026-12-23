// A model that comes late has its vertex buffers sent in slices before its first draw (web/world.js uploadBuffers), each
// slice rendered with the draw gate open. A mesh in the slice whose material had no program yet, or one still linking or
// not yet read, was compiled, waited for and read inside that one render: 6 to 9 s of a 4 MB slice on the runners, where
// a slice whose programs were ready took 10 ms (ride3's "walk never came to rest", December 2026). The slice now has its
// programs made, linked and read off the frame first (world.js settle). This holds it: a mesh with a material nothing has
// compiled is put in the world and sent as a late model's is, and no slice may make or first-read a program in its render.
//   xvfb-run -a node tools/late_buffers.js           (PORT=n: a server there)
'use strict';
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 800, height: 500 } })).newPage();
  await p.addInitScript(() => {
    try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ }
    // (the renderer, and the scene and camera of its biggest render: the world's)
    addEventListener('three-ready', () => {
      const R = THREE.WebGLRenderer;
      THREE.WebGLRenderer = class extends R {
        constructor(...a) {
          super(...a); window.__R = this;
          const render = this.render; // (three.js sets render on the renderer itself, not on its class)
          this.render = function (s, c) { if (s && s.isScene && (!window.__S || s.children.length >= window.__S.children.length)) { window.__S = s; window.__C = c; } return render.call(this, s, c); };
        }
      };
    }, { once: true });
  });
  const fails = [];
  const fail = m => { fails.push(m); console.log('FAIL', m); };
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&lang=en`, { waitUntil: 'domcontentloaded', timeout: 300000 });
  // wall-clock: the page's load, before the world runs
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && window.__R && window.__S && t && !t.hidden; }, null, { timeout: 1200000, polling: 1000 });
  await p.waitForTimeout(2000);
  const r = await p.evaluate(async () => {
    const T = window.THREE, R = window.__R, S = window.__S, C = window.__C, st = OEWorld.bufStats;
    if (!st) return { none: true };
    const before = { made: st.made, unread: st.unread, slices: st.slices }, n0 = R.info.programs.length;
    // (materials nothing has compiled: a define of their own makes each a program new to the page)
    const ms = [];
    for (let i = 0; i < 3; i++) {
      const m = new T.MeshStandardMaterial({ color: 0x808080 + i, roughness: 0.5 });
      m.defines = { LATE_BUFFERS_PROBE: i + 1 + Math.round(Math.random() * 1e6) };
      const mesh = new T.Mesh(new T.BoxGeometry(1 + i, 1, 1, 8, 8, 8), m);
      mesh.position.set(C.position.x, C.position.y - 50, C.position.z);
      S.add(mesh); ms.push(mesh);
    }
    // (and each of them given a variant the slices do not draw with, compiled for a target of another kind and not read: a
    // frame's own variant, which the gate can make between the settle and the slice. It is not the slice's to read, and a
    // measure that counted it failed mem on no read at all, mutants-t4's run 49174929421)
    // (made where the race made it: after the slice's settle, while it waits for the GPU to catch up, world.js caughtUp's fence)
    const other = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }), gl = R.getContext(), fence = gl.fenceSync;
    let staged = 0;
    gl.fenceSync = function () {
      if (!staged && /caughtUp/.test(new Error().stack || '')) { staged = 1; const was = R.getRenderTarget(); R.setRenderTarget(other); for (const mesh of ms) R.compile(mesh, C, S); R.setRenderTarget(was); }
      return fence.apply(this, arguments);
    };
    const t0 = performance.now();
    try { await OEWorld.uploadBuffers(R, S, C, { late: true }); } finally { gl.fenceSync = fence; other.dispose(); }
    const out = { staged, made: st.made - before.made, unread: st.unread - before.unread, slices: st.slices - before.slices, programs: R.info.programs.length - n0, ms: Math.round(performance.now() - t0) };
    for (const m of ms) { S.remove(m); m.geometry.dispose(); m.material.dispose(); }
    return out;
  });
  if (r.none) fail('OEWorld.bufStats is missing: the slices\' record of what they made and read (world.js uploadBuffers)');
  else {
    if (!r.slices) fail(`no slice sent the late meshes (${JSON.stringify(r)})`);
    if (r.programs < 1) fail(`the probe's materials made no program at all: it tests nothing (${JSON.stringify(r)})`);
    if (!r.staged) fail(`the variant the slices do not draw with was not made between the settle and the slice: the race this holds is not staged (${JSON.stringify(r)})`);
    if (r.made || r.unread) fail(`a slice of late buffers made ${r.made} program(s) and first-read ${r.unread} in its own render, on the frame (world.js settle; ${JSON.stringify(r)})`);
  }
  await b.close();
  if (fails.length) process.exit(1);
  console.log(`ok   late_buffers: ${r.slices} slice(s) of late buffers, ${r.programs} new program(s) made and read before them, none in a slice's render (${r.ms} ms)`);
})().catch(e => { console.log('FAIL late_buffers:', String(e).slice(0, 300)); process.exit(1); });
