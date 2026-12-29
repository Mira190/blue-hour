// The title's shader programs, linked from the page's start (docs/PERFORMANCE.md "The title's programs, linked while the
// page downloads"). The title draws with about 80 programs, the same ones on every load, and each is about 0.15 s of an
// iPhone's GPU. They could be asked for only as the build made each material, between tasks that left the GPU no turn: nearly
// all of them waited until the city stood, 9 s of an iPhone's 20. Their sources are recorded as a deploy is made
// (tools/bank_record.js: data/<map>/programs_<tier>.json) and linked here on the game's own context while the packs are still
// on their way; three.js takes a linked program for one it would have made (vendor/three, "OEBank").
// The text decides: a program is given only for the same two sources and the same first attribute, so what is drawn is what
// three.js asked for. A device that asks for others stops the bank after ABORT of them, and loads as it did without one.
// ?programs=off leaves it out; ?programs=1 asks for the list where no deploy has stamped the page.
(function () {
  'use strict';
  // FLIGHT: linking at once. Few, since a synchronous call of the build waits behind them on a GPU that takes one at a time;
  // more than one, since the build's long tasks seldom let the next be sent
  const FLIGHT = 4, POLL_MS = 16, ABORT = 8;
  const EXT = ['WEBGL_multi_draw', 'EXT_clip_control', 'WEBGL_clip_cull_distance', 'EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear', 'WEBGL_multisampled_render_to_texture'];
  const byKey = new Map(), n = { listed: 0, made: 0, hit: 0, late: 0, miss: 0, done_ms: 0 };
  let gl = null, canvas = null, queue = [], over = false;
  // (glcare.js writes the GPU's texture units into a comment: not a difference)
  const plain = s => s.replace(/\/\/ oe-samplers \d+ of \d+/, '');
  const keyOf = (v, f, a) => `${a}\n${plain(v)}\n${plain(f)}`;
  const letGo = q => { if (!q.p) return; try { gl.deleteShader(q.v); gl.deleteShader(q.f); gl.deleteProgram(q.p); } catch (e) { /* the context is gone */ } q.p = null; };
  // no more are linked, and what nobody took is let go: the title is shown, the context was lost, or the device asks for others
  function end() {
    if (over) return;
    over = true; queue = [];
    for (const q of byKey.values()) letGo(q);
    byKey.clear();
    if (canvas) canvas.removeEventListener('webglcontextlost', end);
  }
  function make(q) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    q.v = sh(gl.VERTEX_SHADER, q.vs); q.f = sh(gl.FRAGMENT_SHADER, q.fs); q.vs = q.fs = null;
    q.p = gl.createProgram(); gl.attachShader(q.p, q.v); gl.attachShader(q.p, q.f);
    if (q.a) gl.bindAttribLocation(q.p, 0, q.a);
    gl.linkProgram(q.p); n.made++;
  }
  function run(D) {
    canvas = document.getElementById('game-gl');
    if (over || !canvas || !D || !D.programs) return;
    // (the attributes three.js will ask with, game.js: a canvas keeps the context it was first asked for)
    gl = canvas.getContext('webgl2', D.attrs);
    const par = gl && gl.getExtension('KHR_parallel_shader_compile');
    if (!par) { end(); return; } // (a program could not be asked after without waiting for it)
    for (const e of EXT) gl.getExtension(e); // (a shader that names an extension compiles once it is on)
    canvas.addEventListener('webglcontextlost', end);
    const text = ids => { let s = ''; for (let i = 0; i < ids.length; i++) s += (i ? '\n' : '') + D.lines[ids[i]]; return s; };
    const flying = [];
    queue = D.programs.map(p => ({ from: p })); n.listed = queue.length;
    // (every key at once: three.js may ask for one before its turn, and it is then not linked twice)
    for (const q of queue) { q.vs = text(q.from[0]); q.fs = text(q.from[1]); q.a = q.from[2]; q.from = null; byKey.set(keyOf(q.vs, q.fs, q.a), q); }
    const step = () => {
      if (over) return;
      for (let i = 0; i < flying.length;) { if (!flying[i].p || gl.getProgramParameter(flying[i].p, par.COMPLETION_STATUS_KHR)) flying.splice(i, 1); else break; }
      while (queue.length && flying.length < FLIGHT) { const q = queue.shift(); if (!q.gone) { make(q); flying.push(q); } }
      if (queue.length || flying.length) OETurn.after(step, POLL_MS); else n.done_ms = Math.round(performance.now());
    };
    step();
  }
  // three.js asks for a program (vendor/three): { p, v, f }, its own from now on, or null to make it itself
  function take(ctx, v, f, a) {
    if (window.OE_BANK_REC && ctx.canvas && ctx.canvas.id === 'game-gl') window.OE_BANK_REC.push([v, f, a, performance.now(), ctx.getContextAttributes()]);
    if (over || ctx !== gl) return null;
    const k = keyOf(v, f, a), q = byKey.get(k);
    if (q) byKey.delete(k);
    if (q && q.p) { n.hit++; return q; }
    if (q) { q.gone = true; n.late++; return null; } // (its turn had not come: three.js makes it, and it is not made twice)
    if (++n.miss >= ABORT && n.miss > n.hit) end();
    return null;
  }
  window.OEBank = { take, end, stats: () => n };
  try {
    const s = location.search, map = document.documentElement.getAttribute('data-map'), tier = window.OEQuality && OEQuality.city ? OEQuality.city().name : '';
    const file = `data/${map}/programs_${tier}.json`, at = window.OEV ? OEV(file) : file;
    if (!map || !tier || /[?&](programs=off|bake=)/.test(s) || !(at !== file || /[?&]programs=1\b/.test(s))) return;
    fetch(file).then(r => (r.ok ? r.json() : null)).then(run).catch(e => { console.warn('programs', e); end(); });
  } catch (e) { /* the page makes them as it goes */ }
})();
