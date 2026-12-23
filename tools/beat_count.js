// What one frame asks of the GPU, counted at the context as the page draws it: the draw calls, the triangles, the
// full-screen passes (a three-vertex draw without an index, as the telemetry counts them: web/telemetry.js), the pixels
// those passes shade, the targets the scene is drawn into and their pixels, and what WebGL holds while it does (with
// tools/gl_mem.js: textures, buffers, renderbuffers). The counts are the page's own asks, so they are the same under a
// software renderer as on a GPU: what a beat of the story brings into its frame (docs/PERFORMANCE.md, "A budget for
// every beat"). What they cost in milliseconds only a device says (`?perf`, the telemetry).
//   await ctx.addInitScript(require('./beat_count').hook);          // after any script that wraps the draw calls itself
//   const c = await require('./beat_count').sample(page);           // two frames of the game's, the heavier of them
exports.hook = () => {
  const P = WebGL2RenderingContext.prototype, B = window.__beat = { on: false, cur: null, group: '' };
  const fresh = () => ({ draws: 0, tris: 0, passes: 0, pass_px: 0, targets: new Map(), clears: 0, blits: 0, by: new Map(), groups: new Map(), sky: 0, sky_draws: 0, sky_tris: 0, sync: 0, syncs: new Map(), load: false });
  B.begin = () => { B.cur = fresh(); B.on = true; };
  B.end = () => {
    B.on = false; const c = B.cur; B.cur = null; if (!c) return null;
    // (a target's pixels: the largest viewport the scene's own draws had in it; a pass's are counted where it is drawn)
    let scene_px = 0, scene_targets = 0; for (const t of c.targets.values()) if (t.scene) { scene_px += t.px; scene_targets++; }
    return { draws: c.draws, tris: Math.round(c.tris), passes: c.passes, pass_px: c.pass_px, scene_px, scene_targets, targets: c.targets.size, clears: c.clears, blits: c.blits,
      sky_refresh: c.sky, sky_draws: c.sky_draws, sky_tris: Math.round(c.sky_tris),
      sync: c.load ? 0 : c.sync, sync_top: c.load ? '' : [...c.syncs.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([w, n]) => `${w} x${n}`).join(', '), load: c.load,
      groups: [...c.groups.entries()].map(([k, v]) => ({ group: k, draws: v.draws, tris: Math.round(v.tris) })).sort((a, b) => b.tris - a.tris).slice(0, B.top || 40), // (BUDGET_GROUPS=n in tools/story_play.js: the n heaviest)
      by: [...c.by.entries()].map(([k, v]) => ({ target: k, draws: v.draws, tris: Math.round(v.tris), passes: v.passes })).sort((a, b) => b.tris - a.tris || b.draws - a.draws) };
  };
  // the context's state as the page sets it: the framebuffer drawn into, and the viewport
  const st = new WeakMap(), of = gl => { let s = st.get(gl); if (!s) st.set(gl, s = { fb: null, id: 0, ids: new WeakMap(), w: gl.drawingBufferWidth, h: gl.drawingBufferHeight }); return s; };
  { const f = P.bindFramebuffer; P.bindFramebuffer = function (t, fb) { if (t !== 0x8CA8) of(this).fb = fb; return f.call(this, t, fb); }; } // (not READ_FRAMEBUFFER)
  { const f = P.viewport; P.viewport = function (x, y, w, h) { const s = of(this); s.w = w; s.h = h; return f.call(this, x, y, w, h); }; }
  const tri = (gl, mode, count, inst, indexed) => {
    const c = B.cur, s = of(gl);
    let k = 'canvas'; if (s.fb) { k = s.ids.get(s.fb); if (!k) s.ids.set(s.fb, k = `fb${++s.id}`); }
    k = `${k} ${s.w}x${s.h}`;
    let t = c.targets.get(k); if (!t) c.targets.set(k, t = { px: 0, scene: false });
    let b = c.by.get(k); if (!b) c.by.set(k, b = { draws: 0, tris: 0, passes: 0 });
    const n = mode === 4 ? (count / 3) * inst : mode === 5 || mode === 6 ? Math.max(0, count - 2) * inst : 0;
    c.draws++; c.tris += n; b.draws++; b.tris += n;
    if (B.group) { const gk = `${s.w}x${s.h} ${B.group}`; let q = c.groups.get(gk); if (!q) c.groups.set(gk, q = { draws: 0, tris: 0 }); q.draws++; q.tris += n; }
    if (mode === 4 && count === 3 && !indexed && inst === 1) { c.passes++; b.passes++; c.pass_px += s.w * s.h; }
    else { t.scene = true; t.px = Math.max(t.px, s.w * s.h); }
  };
  // (a frame the harness does not draw, tools/story_play.js DRAW=n, asks for its draws all the same and they are passed over: not counted)
  const wrap = (k, fn) => { const f = P[k]; if (!f) return; P[k] = function (...a) { if (B.on && !(window.__draw && !window.__draw.on)) { if (B.aside) aside(this, k, a); else fn(this, a); } return f.apply(this, a); }; };
  // The sky's light taken afresh (world.js setSun: three.js's PMREMGenerator.fromScene, the sky dome drawn into a cube and
  // its mips, a dozen targets of 256 x 256 and smaller) when the sun or the sky has moved on enough: once in a while, in
  // whichever frame it falls, and counted with that frame it doubled the frame's targets and showed as a beat's cost
  // (issue 151). It is counted as what it is: sky_refresh, with its draws and triangles beside the frame's, not in them
  const aside = (gl, k, a) => { const c = B.cur; if (!/^draw/.test(k)) return; const mode = a[0], count = k === 'drawRangeElements' ? a[3] : k === 'drawElements' || k === 'drawElementsInstanced' ? a[1] : a[2], inst = k === 'drawArraysInstanced' ? a[3] : k === 'drawElementsInstanced' ? a[4] : 1; c.sky_draws++; c.sky_tris += mode === 4 ? (count / 3) * inst : mode === 5 || mode === 6 ? Math.max(0, count - 2) * inst : 0; };
  // The same for a kept cube's light (a hero level's reflection probe, hero.js probe: three.js makes its glass's map of it
  // with PMREMGenerator.fromCubemap once the cube is whole, and once when it is first filled with the sky). Since the cube
  // is taken a face a frame (issue 192) that is two conversions as a level comes into view, each in whichever frame it
  // falls: in the full play both fell on frame 4's lift ride and its second heaviest still read 5.8 canvases of pixels
  // shaded over a ceiling of 5.43, a once-a-level cost read as the beat's (main red, 24 November). Counted beside the
  // frame's, as the sky's is (sky_refresh; tools/beat_count.js report), not in them
  addEventListener('three-ready', () => { const G = window.THREE && window.THREE.PMREMGenerator; if (!G || G.prototype.__beat) return; G.prototype.__beat = true;
    for (const k of ['fromScene', 'fromCubemap', 'fromEquirectangular']) { const f = G.prototype[k]; if (!f) continue; G.prototype[k] = function (...a) { const was = B.aside; if (B.on && B.cur && !was) B.cur.sky++; B.aside = true; try { return f.apply(this, a); } finally { B.aside = was; } }; } }, { once: true });
  wrap('drawArrays', (gl, a) => tri(gl, a[0], a[2], 1, false));
  wrap('drawElements', (gl, a) => tri(gl, a[0], a[1], 1, true));
  wrap('drawRangeElements', (gl, a) => tri(gl, a[0], a[3], 1, true));
  wrap('drawArraysInstanced', (gl, a) => tri(gl, a[0], a[2], a[3], false));
  wrap('drawElementsInstanced', (gl, a) => tri(gl, a[0], a[1], a[4], true));
  // many meshes of one material in one call (web/batch.js, WEBGL_multi_draw): one draw, the triangles of all of them
  { const ge = P.getExtension, done = new WeakSet(); P.getExtension = function (n) { const e = ge.call(this, n), gl = this;
    if (e && n === 'WEBGL_multi_draw' && !done.has(e)) { done.add(e); const f = e.multiDrawElementsWEBGL;
      e.multiDrawElementsWEBGL = function (mode, cs, co, t, os, oo, dn) { if (B.on && !(window.__draw && !window.__draw.on)) { let n = 0; for (let i = 0; i < dn; i++) n += cs[co + i]; if (B.aside) aside(gl, 'drawElements', [mode, n]); else tri(gl, mode, n, 1, true); } return f.call(this, mode, cs, co, t, os, oo, dn); }; }
    return e; }; }
  wrap('clear', () => { B.cur.clears++; });
  // A question put to GL that waits for its answer (a state read, an error, pixels read into the page, a finish): it waits
  // for the GPU process to do everything sent before it, a frame's draws and the programs still compiling among them. The
  // shader gate read the scissor box so for every part it drew beforehand, and as the helicopter came in on SKY's roof that
  // was 2.2 s in 15 on a phone (world.js predraw, December 2026). Counted in a drawn frame, by the line that asked; a frame
  // that links or compiles a program is a load, and what a load asks is not counted. The game's own error check, asked at a
  // frame's start once a fence says the frame before is done (game.js glEarly, every few seconds), waits on nothing and is
  // not counted either
  const pack = new WeakMap();
  { const f = P.bindBuffer; P.bindBuffer = function (t, b) { if (t === 0x88EB) pack.set(this, !!b); return f.call(this, t, b); }; } // (PIXEL_PACK_BUFFER: pixels read into a buffer, asked for later, wait for nothing)
  const SYNC = { getParameter: 1, isEnabled: 1, getFramebufferAttachmentParameter: 1, getError: 1, readPixels: 1, finish: 1, checkFramebufferStatus: 1, getBufferSubData: 1, clientWaitSync: 1, getRenderbufferParameter: 1, getTexParameter: 1 };
  for (const k of Object.keys(SYNC)) wrap(k, (gl, a) => {
    if (k === 'readPixels' && pack.get(gl)) return;
    if (k === 'clientWaitSync' && !a[2]) return; // (a timeout of 0 asks without waiting)
    if (k === 'getBufferSubData' && a[0] === 0x88EB) return; // (a pixel-pack buffer is read only once its fence has passed: world.js pollReads, game.js; each held to that by static glsync. Counted, frame 7's read of the light failed budget3, December 2026)
    const st = (new Error().stack || '').split('\n').slice(3), at = st.find(l => !/beat_count|telemetry|gl_mem|draw_skip|<anonymous>/.test(l)) || st[0] || '';
    if (/glEarly|glCheck/.test(st.slice(0, 3).join(' '))) return;
    const where = `${k} ${(at.match(/([\w.]+\.js):(\d+)/) || []).slice(1, 3).join(':') || at.trim().slice(0, 60)}`;
    B.cur.sync++; B.cur.syncs.set(where, (B.cur.syncs.get(where) || 0) + 1);
  });
  wrap('linkProgram', () => { B.cur.load = true; });
  wrap('compileShader', () => { B.cur.load = true; });
  wrap('blitFramebuffer', () => { B.cur.blits++; });
  // names(true): each draw put down to the thing drawn, by the names up its parents. three.js draws every thing through
  // its renderer's renderBufferDirect, the shadows' map and a pass with an override material included (the rain's cover
  // map), so the name is noted there; not in a thing's onBeforeRender, which the rain's cover takes as a sign to leave
  // the thing out (weather.js hidden). names(false): the renderer as it was
  let wrapped = null;
  B.names = on => {
    if (wrapped) { wrapped.r.renderBufferDirect = wrapped.was; wrapped = null; }
    B.group = '';
    const g = window.__game, r = g && g.atmos && g.atmos.composer && g.atmos.composer.renderer;
    if (!on || !r || !g.world) return;
    let root = g.world; while (root.parent) root = root.parent;
    const names = new WeakMap();
    const nameOf = o => { const n = []; for (let q = o; q && q !== root; q = q.parent) if (q.name && !/^(Scene|Group)$/.test(q.name)) n.push(q.name.replace(/[_-]?\d+$/, '')); if (n.length) return n.length > 1 ? `${n[n.length - 1]}/${n[0]}` : n[0]; const m = Array.isArray(o.material) ? o.material[0] : o.material; return `${o.isInstancedMesh ? 'InstancedMesh' : o.isSkinnedMesh ? 'SkinnedMesh' : o.type}:${(m && (m.name || m.type)) || ''}:${o.userData && Object.keys(o.userData).slice(0, 3).join(',')}`; };
    const was = r.renderBufferDirect;
    wrapped = { r, was };
    r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      if (object) { let k = names.get(object); if (!k) names.set(object, k = nameOf(object)); B.group = k; }
      return was.call(this, camera, scene, geometry, material, object, group);
    };
  };
  // the frames counted as one line: the heaviest by its triangles, and element by element the larger of them for what is
  // drawn in one and not another (the passes, the pixels); with what WebGL holds now (tools/gl_mem.js, where its hook is
  // in the page) and the page's own state
  B.report = got => {
    got = got.filter(c => c && c.draws).sort((a, b) => b.tris - a.tris);
    const c = got[0] || { draws: 0, tris: 0, passes: 0, pass_px: 0, scene_px: 0, by: [], groups: [] }, g = window.__game, gl = document.querySelector('#game-gl'), M = window.__memReport ? window.__memReport(0) : null;
    for (const o of got.slice(1)) for (const k of ['draws', 'passes', 'pass_px', 'scene_px']) c[k] = Math.max(c[k], o[k]);
    for (const o of got) if ((o.sync || 0) > (c.sync || 0)) { c.sync = o.sync; c.sync_top = o.sync_top; } // (a wait asked of GL in any counted frame outside a load: tools/beat_budget.py holds it at none)
    const mb = v => +(v / 1048576).toFixed(1);
    // (crowd_mb: the textures of the crowd's characters nobody draws now, which no other drawn thing wears: who the crowd
    // has loaded differs from play to play, and beat_budget.py reads a beat's memory with this share apart; issue 314)
    let crowd = 0;
    const L = g && g.peopleLib, R = g && g.renderer && g.renderer.properties;
    if (M && L && L.rigsOf && L.shown && R && window.__mem) {
      const hid = new Set(), keep = new Set(), add = (o, S) => { for (const m of [].concat(o.material || [])) if (m) for (const k in m) { const v = m[k]; if (v && v.isTexture) S.add(v); } };
      for (const n in L.rigsOf) { const S = L.npcs && L.npcs[n] && !L.shown(n) ? hid : keep; for (const r of L.rigsOf[n]) if (r && r.root) r.root.traverse(o => add(o, S)); }
      for (const t of hid) { if (keep.has(t)) continue; const w = R.get(t).__webglTexture, e = w && window.__mem.tex.get(w); if (e) crowd += e.bytes; }
    }
    return { ...c, frames: got.length, canvas: gl ? [gl.width, gl.height] : null, scale: g && g.pxScale ? +g.pxScale().toFixed(2) : null,
      ...(M ? { tex_n: M.nTex, tex_mb: mb(M.tex), buf_mb: mb(M.buf), rb_mb: mb(M.rb), gpu_mb: mb(M.now), gpu_peak_mb: mb(M.peak), crowd_mb: mb(crowd) } : {}) };
  };
};

// Two of the game's frames counted (a frame the cap passes over draws nothing and is not one), and the heavier kept:
// the wet street's mirror is drawn every other frame, the shadows' cache and the rain's cover in whichever finds them
// stale. by=true: and by what was drawn.
exports.sample = (p, frames = 2, by = false) => p.evaluate(([frames, by]) => new Promise(done => {
  const B = window.__beat, got = []; let tries = 0;
  B.names(by);
  const step = () => {
    const c = B.end(); if (c && c.draws) got.push(c);
    if (got.length >= frames || ++tries > 40) { B.names(false); return done(B.report(got)); }
    B.begin(); requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}), [frames, by]);
// One frame the caller draws itself, counted from begin to end: a still's own frame, drawn whole (tools/story_play.js),
// which costs a play no frame more.
// On a busy runner a second of the game's frames is now and then drawn before the count is ended, and the still was
// given both: twice its draws, triangles and passes (22 passes of 12, 3.07 M triangles of 1.5 M, main red on it,
// issues 151 and 162). The frames drawn between begin and end are counted (the harness's own count, __draw.drawn), and
// a count of more than one is brought to a frame's.
exports.begin = (p, by = false) => p.evaluate(by => { const B = window.__beat; B.names(by); B.drawn0 = window.__draw ? window.__draw.drawn : null; B.begin(); }, by);
exports.end = p => p.evaluate(() => {
  const B = window.__beat, c = B.end(); B.names(false);
  const n = c && B.drawn0 != null && window.__draw ? Math.max(1, window.__draw.drawn - B.drawn0) : 1;
  if (c && n > 1) for (const k of ['draws', 'tris', 'passes', 'pass_px', 'scene_px', 'clears', 'blits']) c[k] = Math.round(c[k] / n);
  return { ...B.report([c]), frames: n };
});
