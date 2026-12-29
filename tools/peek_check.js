// A thin thing near the lens between it and the player is seen past (web/lens.js peek, game.js updateCamera): the still
// review of December 2026 found a black column across the middle third of the chase view, and the genre sees the player
// past a post, a column or a trunk in the first metres from the lens. On the walk's page, as a desktop and as a phone
// draw it, the chase camera is turned round the player until something drawn stands on the line from the lens to the
// player within 3 m of the lens. That view is drawn three ways: with the fade game.js asks for, with none, and with the
// thing itself hidden. Where the line crosses it, the faded picture must be near the hidden one (the player and what
// stands behind seen) and the unfaded one far from it; and once the frame is drawn the fade is off again, so that no
// other camera (a cube's, a print's, a shadow's) draws with it.
//   python3 -m http.server 8800 --directory web &   xvfb-run -a node tools/peek_check.js [desktop,phone]
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pageWait } = require('./world_wait');
const [,, WHICH = 'desktop,phone,car'] = process.argv;
const PORT = process.env.PORT || 8800, MAX = +(process.env.PEEK_MAX || 0.45);

async function one(b, kind) {
  const phone = kind === 'phone', car = kind === 'car'; // (car: the desktop, in your car, its chase view behind it)
  const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-onboard', '1'); } catch (e) { /* storage blocked */ } }, phone ? 'low' : 'high');
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await p.goto(`http://localhost:${PORT}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await startPlay(p);
  await p.waitForFunction(() => { const g = window.__game; return g && g.player && g.cam && g.cam.mode === 'chase' && window.OELens && OELens.peek; }, null, { timeout: 300000, polling: 500 });
  // (the arrival's shot first: the chase view takes over after it, and the fade is asked for there)
  await p.waitForFunction(() => { const g = window.__game, q = g && g.peekState && g.peekState(); return q && q.on && q.k > 0.9; }, null, { timeout: 300000, polling: 500 }).catch(() => {});
  if (car) { // (into your car and on a moment, so that the chase view has come round behind it: tools/peek_car_shot.js)
    await p.evaluate(() => { const g = window.__game; if (g.bringCar) g.bringCar(); });
    await p.waitForTimeout(3000);
    await p.evaluate(() => { const g = window.__game; if (g.advance) g.advance(0.3); g.enterCar(); });
    await p.waitForFunction(() => { const g = window.__game, q = g.peekState(); return g.player.mode === 'car' && q.on && q.k > 0.9; }, null, { timeout: 120000, polling: 500 });
    // (the view behind the car and at rest there, come from where you stood when the check put you in: 60 m, on the page's own
    // clock. The car is not driven: rolling, it takes the lens on past the post between two draws)
    const behind = await pageWait(p, () => { const g = window.__game, q = g.peekState(), c = g.camera, t = new window.THREE.Vector3(...q.target).applyMatrix4(c.matrixWorldInverse), T = g.t(), was = window.__lens;
      if (!was || T > was.t) window.__lens = { t: T, at: c.position.clone(), moved: was ? c.position.distanceTo(was.at) / (T - was.t) : 99 }; // (m/s, between frames the page's clock ran in)
      return window.__lens.moved < 0.05 && -t.z > 3 && -t.z < 14 && Math.abs(t.x / -t.z) < 0.5; }, { seconds: 15, wall: 600000, why: () => ({ moved: +window.__lens.moved.toFixed(2), d: +window.__game.camera.position.distanceTo(new window.THREE.Vector3(...window.__game.peekState().target)).toFixed(1) }) });
    if (!behind.met) { await ctx.close(); return [`FAIL ${kind}: the chase view is not behind the car in ${behind.s} s of the page's time (${behind.wall} s of the wall; ${JSON.stringify(behind.why)}): nothing measured`]; }
  }
  const r = await p.evaluate(async () => {
    const g = window.__game, THREE = window.THREE, cam = g.camera, R = g.renderer, gl = R.getContext(), W = g.world;
    const frame = () => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
    // a column of its own, 0.4 m across and 3 m tall in a lit material as the map's posts and columns are, stood on the
    // line from the lens to your head 1.5 m from the lens; and one with the leaves' userData.noPeek beside the line's end
    // of the band, which must stay whole. The map's own things are the same materials, so what holds for these holds for
    // them; a place on the map with a post in the way was not found every run by rays alone
    for (let i = 0; i < 4; i++) await frame();
    const head = () => new THREE.Vector3(g.player.x, g.player.z + 1.5, -g.player.y);
    const h = head(), dir = h.clone().sub(cam.position), dAll = dir.length(); dir.normalize();
    if (dAll < 3) return { none: true, why: `the lens ${dAll.toFixed(2)} m from your head` };
    const col = (m, at) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 3, 16), m); o.position.copy(at); W.add(o); o.updateMatrixWorld(); return o; };
    // (on the line the fade is made along: from the lens to what the chase view looks at, game.js camTarget, read from the
    // page; nearer than the band's far end. A ray from the lens is one point of the picture: the target's own)
    await frame(); const st0 = g.peekState ? g.peekState() : null; // (its line as the last frame drew it: game.js peekLine)
    if (st0 && st0.on && cam.near + 0.4 > st0.near - 0.3) return { none: true, why: `the near plane (${cam.near} m) leaves no band to measure in (${st0.near} m)` };
    if (st0 && st0.target) { const t = new THREE.Vector3(...st0.target).applyMatrix4(cam.matrixWorldInverse), dz = -t.z; if (dz > 0.5 && Math.hypot(t.x / dz - st0.sx, t.y / dz - st0.sy) > 0.05) return { none: true, why: `the fade's line points off what the view follows (${[st0.sx, st0.sy].map(v => v.toFixed(3))} against ${[t.x / dz, t.y / dz].map(v => v.toFixed(3))})` }; }
    if (!st0 || !st0.on) return { none: true, why: `the chase view on foot does not ask for the fade (${JSON.stringify(st0)}): game.js updateCamera` };
    const dist1 = Math.max(cam.near + 0.4, Math.min(1.8, st0.near - 0.5)), at1 = cam.localToWorld(new THREE.Vector3(st0.sx * dist1, st0.sy * dist1, -dist1));
    const post = col(new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.6 }), at1);
    const leafy = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.6 }); leafy.userData.noPeek = true;
    R.compile(post, cam, W); for (let i = 0; i < 4; i++) await frame(); // (compiled, and drawn by the frame with the fade as game.js asks)
    const found = { hit: { object: post, point: at1, distance: dist1 }, yaw: g.cam.yaw, d: dAll, at: [+g.player.x.toFixed(1), +g.player.y.toFixed(1)] };
    const asked = { k: null }; // (what game.js asked for in this frame: read through its own call)
    { const was = OELens.peek; OELens.peek = (k, ...r) => { if (k > 0) asked.k = k; return was(k, ...r); }; await frame(); await frame(); OELens.peek = was; }
    // the fade as the frame drew it, read back: game.js set it before the frame's render and put it back after
    const after = OELens.peekOn;
    const state = g.peekState ? g.peekState() : null, mode = { cam: g.cam.mode, pm: g.player.mode };
    // drawn three ways, the camera where the frame left it
    const v = head().applyMatrix4(cam.matrixWorldInverse), dz = -v.z, near = Math.min(3, dz - 1.2);
    const s = found.hit.point.clone().project(cam), px = Math.round((s.x * 0.5 + 0.5) * gl.drawingBufferWidth), py = Math.round((s.y * 0.5 + 0.5) * gl.drawingBufferHeight);
    const N = 14, x0 = Math.max(0, Math.min(gl.drawingBufferWidth - N, px - N / 2)), y0 = Math.max(0, Math.min(gl.drawingBufferHeight - N, py - N / 2));
    const read = () => { const a = new Uint8Array(N * N * 4); gl.readPixels(x0, y0, N, N, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    const draw = (fade, hide) => { const o = found.hit.object, was = o.visible; o.visible = !hide; OELens.peek(fade, near, v.x / dz, v.y / dz); R.setRenderTarget(null); R.render(W, cam); const a = read(); OELens.peek(0); o.visible = was; return a; };
    const faded = draw(1, false), whole = draw(0, false), gone = draw(0, true);
    const m0 = post.material; post.material = leafy; await frame(); const leafFaded = draw(1, false); post.material = m0; W.remove(post);
    // (and a floor in the band stays whole: a slab 1.6 m square lying on the line where the post stood, its face up; what
    // is faded is what stands up across the line, never the ground under the lens: lens.js oeSide)
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 1.6), new THREE.MeshStandardMaterial({ color: 0xd8d2c4, emissive: 0x6a665e, roughness: 0.8 }));
    // (on the line where the post stood, its face up but tipped 30 degrees towards the lens: mostly a floor, |n.up| 0.87,
    // and seen. Lying level on a line nearly level it is seen edge on, and a metre under it is out of the picture)
    slab.position.copy(at1);
    { const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion); right.y = 0; right.normalize(); slab.quaternion.setFromAxisAngle(right, Math.PI / 6); const nrm = new THREE.Vector3(0, 1, 0).applyQuaternion(slab.quaternion); if (nrm.dot(cam.position.clone().sub(at1)) < 0) slab.quaternion.setFromAxisAngle(right, -Math.PI / 6); }
    W.add(slab); slab.updateMatrixWorld();
    // (its program compiled before it is measured: the page's gate holds back a draw whose program is not ready, and a new
    // material's was, now and then, through every draw here)
    R.compile(slab, cam, W); for (let i = 0; i < 6; i++) await frame();
    let fs = at1.clone().project(cam);
    const readF = () => { fs = slab.position.clone().project(cam); const fx = Math.round((fs.x * 0.5 + 0.5) * gl.drawingBufferWidth), fy = Math.round((fs.y * 0.5 + 0.5) * gl.drawingBufferHeight), a = new Uint8Array(N * N * 4); gl.readPixels(Math.max(0, Math.min(gl.drawingBufferWidth - N, fx - N / 2)), Math.max(0, Math.min(gl.drawingBufferHeight - N, fy - N / 2)), N, N, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; }; // (where the slab is in this draw: the camera follows on between frames)
    const floorOf = (fade, hide) => { const was = slab.visible; slab.visible = !hide; // (set each time: the page's visibility sweep may have put it out in the frame between)
      OELens.peek(fade, near, v.x / dz, v.y / dz); R.setRenderTarget(null); R.render(W, cam); const a = readF(); OELens.peek(0); slab.visible = was; return a; };
    { const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); slab.visible = true; window.__slabDbg = { vis: slab.visible, parent: slab.parent === W, layers: slab.layers.mask, camLayers: cam.layers.mask, inFr: fr.intersectsObject(slab), d: +slab.position.distanceTo(cam.position).toFixed(2), wVis: W.visible }; }
    const fF = floorOf(1, false), fW = floorOf(0, false), fG = floorOf(0, true); W.remove(slab);
    const diff = (a, c) => { let s2 = 0; for (let i = 0; i < a.length; i += 4) s2 += Math.abs(a[i] - c[i]) + Math.abs(a[i + 1] - c[i + 1]) + Math.abs(a[i + 2] - c[i + 2]); return s2 / (a.length / 4) / 3; };
    let n = found.hit.object, path = []; for (let q = n; q && q !== W && path.length < 3; q = q.parent) if (q.name) path.push(q.name);
    return { at: found.at, yaw: +found.yaw.toFixed(2), what: 'a post of the check\'s own', dist: +found.hit.distance.toFixed(2), toYou: +found.d.toFixed(2), faded: +diff(faded, gone).toFixed(1), whole: +diff(whole, gone).toFixed(1), leaf: +diff(leafFaded, gone).toFixed(1), floorFaded: +diff(fF, fG).toFixed(1), floorWhole: +diff(fW, fG).toFixed(1), floorDbg: { slab: window.__slabDbg, sp: [+fs.x.toFixed(3), +fs.y.toFixed(3)], w: [...fW.slice(0, 4)], g: [...fG.slice(0, 4)], f: [...fF.slice(0, 4)] }, asked: asked.k, after, state, mode, px: [px, py, gl.drawingBufferWidth, gl.drawingBufferHeight], sample: [...whole.slice(0, 4)], sampleGone: [...gone.slice(0, 4)] };
  });
  await ctx.close();
  const out = [];
  if (r.none) out.push(`FAIL ${kind}: nothing measured: ${r.why}`);
  else {
    const ratio = r.whole > 0.5 ? r.faded / r.whole : 1;
    const say = `${r.what} ${r.dist} m from the lens (you ${r.toYou} m) at ${r.at}: faded ${r.faded}, whole ${r.whole} from the picture without it`;
    if (r.whole <= 2) out.push(`FAIL ${kind}: ${say}: the thing found does not show where the line crosses it, nothing measured (${JSON.stringify({ px: r.px, sample: r.sample, gone: r.sampleGone })})`);
    else if (ratio > MAX) out.push(`FAIL ${kind}: a thin thing near the lens is not seen past: ${say} (${ratio.toFixed(2)} of its own, over ${MAX})`);
    else out.push(`ok   ${kind}: seen past: ${say} (${ratio.toFixed(2)} of its own)`);
    if (!(r.asked > 0.5)) out.push(`FAIL ${kind}: the chase view on foot did not ask for the fade (${r.asked}; ${JSON.stringify({ state: r.state, mode: r.mode })}): game.js updateCamera`);
    if (r.whole > 2 && r.leaf / r.whole < 0.7) out.push(`FAIL ${kind}: a material that must stay whole (userData.noPeek, the leaves) was faded too (${(r.leaf / r.whole).toFixed(2)} of its own)`);
    if (r.floorWhole > 2 && r.floorFaded / r.floorWhole < 0.85) out.push(`FAIL ${kind}: a floor in the band is faded too (${(r.floorFaded / r.floorWhole).toFixed(2)} of its own, a slab lying on the line): only what stands up across it may be`);
    else if (r.floorWhole <= 2) out.push(`FAIL ${kind}: the floor's slab did not show where the line crosses it (${r.floorWhole}; ${JSON.stringify(r.floorDbg)}): nothing measured`);
    else out.push(`ok   ${kind}: a floor in the band stays whole (${(r.floorFaded / r.floorWhole).toFixed(2)} of its own)`);
    if (r.after) out.push(`FAIL ${kind}: the fade was still on after the frame was drawn: another camera would draw with it`);
  }
  if (errs.length) out.push(`FAIL ${kind}: page errors: ${errs.slice(0, 2).join('; ')}`);
  return out;
}

(async () => {
  const b = await chromium.launch(process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let bad = 0;
  for (const k of WHICH.split(',')) {
    let lines;
    try { lines = await one(b, k); } catch (e) { lines = [`FAIL ${k}: ${String(e).slice(0, 200)}`]; }
    for (const l of lines) { console.log(l); if (l.startsWith('FAIL')) bad++; }
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
