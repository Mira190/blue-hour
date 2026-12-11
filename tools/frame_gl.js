// What each frame asks of the GPU, counted, on the title, the walk's entry and the story's first frame (issue: the first
// players' stalls of 29 November 2026, live main 35752bab: frames of 1 to 5.5 s on the title of an RTX 3050, an M3 Max and
// an RTX 5080, all of it script in game.js's frame, which a software renderer never showed). A software renderer stretches
// every millisecond and hides what a real GPU charges for, so this counts the work rather than timing it: per frame of the
// page (each requestAnimationFrame round) and per task outside one, the programs linked and shaders compiled, the
// synchronous reads that wait on the GPU (a program's status, log, uniforms; getError; readPixels), the bytes of pictures
// and buffers sent, mipmaps made, and which of the page's functions asked for each. A frame that links a dozen programs,
// or sends 60 MB, is a stall on any GPU whatever llvmpipe's clock says.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   tools/job.sh run cost -- xvfb-run -a node tools/frame_gl.js [title|walk|story] [WxH] [out.json]
// GATEDBG=1: the draw gate logs each frame its share went to (world.js gate). SECONDS=n: how long to watch after the first frame (40). TIER=high|medium|low (high; low on a phone's size). Q='?x=y':
// added to the page's address. PLAY=1 (story): taps Play on the title after WAIT seconds (8) and watches the opening and
// frame 1. EMU=ms[,workers]: links as slow as a real GPU's (below). CHECK=1: exits 1 if a frame of the player's (after the
// loader's plate) is over the caps (below; tools/check.sh runs it in the mem target).
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const [,, what = 'title', size = '1440x900', outFile = ''] = process.argv;
const [w, h] = size.split('x').map(Number), phone = w < 600;
const SECONDS = +(process.env.SECONDS || 40), WAIT = +(process.env.WAIT || 8);

(async () => {
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--enable-unsafe-swiftshader']
    : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  const logs = [];
  p.on('console', m => { const t = m.text(); if (/^(warm|compile|buffers|gate|upload|cost:)/.test(t)) logs.push(t.slice(0, 300)); });
  p.on('pageerror', e => logs.push(`pageerror: ${String(e).slice(0, 200)}`));
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  if (process.env.EMU) await p.addInitScript(e => { window.__emu = e; }, process.env.EMU);
  if (process.env.GATEDBG) await p.addInitScript(() => { window.__gateDbg = 1; });
  await p.addInitScript(() => {
    Error.stackTraceLimit = 30;
    const P = WebGL2RenderingContext.prototype, now = () => performance.now();
    const K = window.__cost = { rows: [], cur: null, inFrame: 0, frame: 0, t0: 0 };
    const zero = () => ({ links: 0, shaders: 0, sync: 0, syncMs: 0, texMB: 0, texN: 0, bufMB: 0, mips: 0, glMs: 0, from: {} });
    let acc = zero();
    // the page's functions that asked (the innermost frames outside three.js and the vendor's)
    const who = () => { const s = new Error().stack.split('\n').slice(3); const own = []; for (const l of s) { const m = /at (?:async )?([\w$.<>]+)? ?\(?https?:\/\/[^/]+\/(?!vendor)([\w/]+\.js):(\d+)/.exec(l); if (m && !/telemetry|frame_cost/.test(m[2])) { own.push(`${(m[1] || '?').replace(/^Object\./, '')}@${m[2].replace(/^game\//, '')}:${m[3]}`); if (own.length >= 3) break; } } return own.join('<') || '?'; };
    const note = (kind, x) => { const k = `${kind} ${who()}`; acc.from[k] = (acc.from[k] || 0) + x; };
    // a call that touches a program still being linked (KHR_parallel_shader_compile's COMPLETION_STATUS false) waits for its
    // link on any GPU: Chromium asks for the link status before a useProgram or a uniform's location, and ANGLE finishes the
    // link to answer. That wait is the stall a software renderer's clock hides, so it is named here with who asked.
    const gpp = P.getProgramParameter, src = new WeakMap(), pname = new WeakMap();
    const ss0 = P.shaderSource; P.shaderSource = function (sh, t) { src.set(sh, t); return ss0.call(this, sh, t); };
    const as0 = P.attachShader; P.attachShader = function (pr, sh) { const t = src.get(sh) || '', m = /#define SHADER_NAME (.+)/.exec(t), ty = /#define SHADER_TYPE (\w+)/.exec(t); if (m || (ty && !pname.has(pr))) pname.set(pr, m ? m[1] : ty[1]); return as0.call(this, pr, sh); };
    const LINKCHECK = /[?&]linkcheck=1\b/.test(location.search) || window.__linkcheck; // (opt-in: the check is itself a round trip a draw)
    const linking = (gl, pr) => { try { return LINKCHECK && K.khr && pr && gpp.call(gl, pr, 0x91B1) === false; } catch (e) { return false; } };
    for (const n of ['useProgram', 'getUniformLocation', 'getProgramInfoLog', 'getActiveUniform', 'getAttribLocation', 'getUniformBlockIndex']) {
      const o = P[n]; if (!o) continue;
      P[n] = function (pr, ...a) { if (linking(this, pr)) { acc.waitLink = (acc.waitLink || 0) + 1; note(`LINKING ${n} ${pname.get(pr) || '?'}`, 1); } return o.call(this, pr, ...a); };
    }
    // (which calls asked for a program's parameter, by its name, and who: a program's first use in a frame is one of them)
    // (what a draw drew, for a program's first use in a frame: the renderer's renderBufferDirect, innermost, notes it)
    let cur = null;
    addEventListener('three-ready', () => { const R = THREE.WebGLRenderer; THREE.WebGLRenderer = class extends R { constructor(...a) { super(...a); const r = this, d = r.renderBufferDirect; r.renderBufferDirect = function (cam, sc, g, m, o, gr) { cur = [m, o, r.getRenderTarget(), sc, r]; try { return d.call(this, cam, sc, g, m, o, gr); } finally { cur = null; } }; } }; }, { once: true });
    const path = o => { const n = []; for (let q = o; q && n.length < 3; q = q.parent) n.push(q.name || q.type); return n.join('<'); };
    let cs = 0; // (COMPLETION_STATUS asked in a round: each a round trip)
    // (and, for each program new to the screen, what drew it: its material, the mesh's path, and whose draw, the scene's
    // (the gate's), a shadow map's (no scene), or another scene's or a pass's, so that a frame over the cap names the one
    // the gate let past)
    const drewBy = () => { const [m, o, t, sc, r] = cur || []; if (!m) return 'outside a draw'; const kind = !sc ? 'shadow map' : r && r.__gate && r.__gate.pass ? 'pass' : sc.isScene && sc.name ? `scene ${sc.name}` : sc.isScene ? 'a scene' : 'other'; return `${m.type}${m.name ? ` ${m.name}` : ''} on ${path(o)}, ${kind}${t ? ', to a target' : ''}`; };
    const usedP = new WeakSet(), up0 = P.useProgram; P.useProgram = function (pr) { if (pr && !usedP.has(pr)) { usedP.add(pr); acc.fresh = (acc.fresh || 0) + 1; const k = `new program: ${drewBy()}`; acc.from[k] = (acc.from[k] || 0) + 1; } return up0.call(this, pr); };
    const gppw = P.getProgramParameter; P.getProgramParameter = function (pr, pn) { if (pn === 0x91B1 && round) acc.completion = (acc.completion || 0) + 1; if (pn !== 0x91B1 && round) { const k = `pp ${pn === 0x8B82 ? 'LINK' : pn === 0x8B86 ? 'UNIFORMS' : pn === 0x8B89 ? 'ATTRS' : pn} ${pname.get(pr) || '?'}`; acc.from[k] = (acc.from[k] || 0) + 1; acc.firstUse = (acc.firstUse || 0) + (pn === 0x8B82 ? 1 : 0); if (pn === 0x8B82) { let done = '?'; try { done = gpp.call(this, pr, 0x91B1) ? 'linked' : 'STILL LINKING'; } catch (e) { /* */ } const [m, o, t, sc, rr] = cur || []; let diff = ''; try { const np = rr.info.programs.find(q => q.program === pr), olds = [...(rr.properties.get(m).programs || new Map()).keys()].filter(k => np && k !== np.cacheKey); if (np && olds.length) { const a1 = np.cacheKey.split(','), b1 = olds[0].split(','); diff = ` [new variant: ${a1.map((x, i) => (x !== b1[i] ? `${i}:${b1[i]}>${x}` : '')).filter(Boolean).slice(0, 6).join(' ')}]`; } } catch (e) { /* */ } const k2 = `FIRST USE ${done}${diff} ${pname.get(pr) || '?'}: ${m ? `${m.type} "${m.name}"` : 'outside a draw'} on ${o ? path(o) : '-'} into ${t ? (t.isWebGLCubeRenderTarget ? 'a cube' : `a target ${t.width}x${t.height}`) : cur ? 'the canvas' : '-'}${sc && sc.isScene ? '' : ' (no scene)'} ${who()}`; acc.from[k2] = (acc.from[k2] || 0) + 1; } } return gppw.call(this, pr, pn); };
    // EMU=ms[,workers]: a GPU that links slowly, as a desktop's D3D or Metal compiler and a phone's do and a software renderer
    // does not: a program linked is not ready (COMPLETION_STATUS false) until ms after its turn on one of the workers, and a
    // call that needs it before then (its log, its uniforms, useProgram) is counted as a wait of the time left, in the frame or
    // task it falls in, and the program is ready from then on (the wait is accounted, not spun)
    const EMU = String(window.__emu || '').split(',').map(Number), EMS = EMU[0] || 0, EW = EMU[1] || 2, readyAt = new WeakMap(), lanes = new Array(EW).fill(0);
    if (EMS) {
      const lp1 = P.linkProgram; P.linkProgram = function (pr) { const r = lp1.call(this, pr); let k = 0; for (let i = 1; i < EW; i++) if (lanes[i] < lanes[k]) k = i; const at = Math.max(now(), lanes[k]) + EMS; lanes[k] = at; readyAt.set(pr, at); return r; };
      const need = (pr, what) => { const at = readyAt.get(pr); if (!at) return; const left = at - now(); if (left <= 0) { readyAt.delete(pr); return; } readyAt.delete(pr); acc.emuWait = (acc.emuWait || 0) + left; const [m, o, t] = cur || []; const k = `EMU WAIT ${what} ${pname.get(pr) || '?'}${m ? ` (${m.type} "${m.name}" on ${o ? path(o) : '-'} into ${t ? (t.isWebGLCubeRenderTarget ? 'a cube' : `${t.width}x${t.height}`) : 'the canvas'})` : ''} ${who()}`; acc.from[k] = (acc.from[k] || 0) + Math.round(left); };
      const gpp2 = P.getProgramParameter; P.getProgramParameter = function (pr, pn) { if (pn === 0x91B1) { const at = readyAt.get(pr); if (at && now() < at) return false; } else need(pr, 'getProgramParameter'); return gpp2.call(this, pr, pn); };
      for (const n of ['useProgram', 'getUniformLocation', 'getProgramInfoLog', 'getActiveUniform', 'getAttribLocation', 'getActiveAttrib', 'getUniformBlockIndex']) { const o = P[n]; if (o) P[n] = function (pr, ...a) { if (pr) need(pr, n); return o.call(this, pr, ...a); }; }
    }
    const wrap = (name, fn) => { const o = P[name]; if (!o) return; P[name] = function (...a) { const t = now(); const r = o.apply(this, a); const d = now() - t; acc.glMs += d; fn(a, d, this); return r; }; };
    wrap('linkProgram', (a, d) => { acc.links++; note('link', 1); });
    wrap('compileShader', () => { acc.shaders++; });
    for (const n of ['getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getUniformLocation', 'getActiveUniform', 'getAttribLocation', 'getActiveAttrib', 'getError', 'readPixels', 'getBufferSubData', 'clientWaitSync', 'finish', 'checkFramebufferStatus'])
      wrap(n, (a, d) => { acc.sync++; acc.syncMs += d; if (d > 20) note(`wait ${n}`, Math.round(d)); });
    const px = (f, t) => 4; // (bytes per texel, as sent: an RGBA8 picture; a float target is rarer and sent empty)
    const texBytes = (n, a) => {
      // texImage2D(target, level, ifmt, w, h, border, fmt, type, src) or (target, level, ifmt, fmt, type, src); sub: (target, level, x, y, w, h, fmt, type, src) or (target, level, x, y, fmt, type, src)
      const src = a[a.length - 1];
      if (src && src.byteLength !== undefined) return src.byteLength;
      if (src && src.width && src.height) return src.width * src.height * 4;
      if (n === 'texImage2D' && a.length >= 9) return a[3] * a[4] * 4 * (src === null ? 0 : 1);
      if (n === 'texImage3D' && a.length >= 10) return a[3] * a[4] * a[5] * 4 * (src === null ? 0 : 1);
      return 0;
    };
    for (const n of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'compressedTexImage3D', 'compressedTexSubImage3D'])
      wrap(n, (a, d) => { const B = texBytes(n, a); if (!B) return; acc.texMB += B / 1048576; acc.texN++; if (B > 262144 || d > 20) { const src = a[a.length - 1], dim = src && src.width ? `${src.width}x${src.height}` : (n === 'texSubImage2D' && a.length >= 9 ? `${a[4]}x${a[5]}` : ''); note(`tex ${n.replace(/^(compressed)?[tT]ex/, '$1')} ${dim}`, +(B / 1048576).toFixed(2)); } });
    wrap('generateMipmap', (a, d) => { acc.mips++; if (d > 10) note('mipmap', Math.round(d)); });
    for (const n of ['bufferData', 'bufferSubData']) wrap(n, a => { const s = a[1], B = s && s.byteLength !== undefined ? s.byteLength : (typeof s === 'number' ? s : 0); acc.bufMB += B / 1048576; if (B > 1048576) note('buf', +(B / 1048576).toFixed(2)); });
    // the page's frames: every callback of one requestAnimationFrame round, timed together; work outside a round is a task's
    const raf = window.requestAnimationFrame.bind(window);
    let round = null, roundT = -1;
    const close = () => { if (!round) return; const r = round; round = null; Object.assign(r, acc); r.texMB = +r.texMB.toFixed(2); r.bufMB = +r.bufMB.toFixed(2); r.glMs = Math.round(r.glMs); r.syncMs = Math.round(r.syncMs); r.ms = Math.round(r.ms); acc = zero(); K.rows.push(r); };
    const flushTask = () => { if (acc.links || acc.texMB > 0.25 || acc.bufMB > 1 || acc.syncMs > 20) { K.rows.push(Object.assign({ kind: 'task', t: Math.round(now()), ms: 0 }, acc, { texMB: +acc.texMB.toFixed(2), bufMB: +acc.bufMB.toFixed(2), glMs: Math.round(acc.glMs), syncMs: Math.round(acc.syncMs) })); } acc = zero(); };
    // (a round ends with its last callback: the callbacks asked for before it began are counted, and those asked for in it are
    // the next round's; a task the browser runs after the round is a task's, not the frame's)
    let want = 0, left = 0; const ids = new Map(), caf = window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = fn => { want++; const tag = { live: true }; const id = raf(ts => {
      tag.live = false; ids.delete(id);
      if (roundT !== ts) { close(); flushTask(); roundT = ts; left = want; want = 0; round = { kind: 'frame', t: Math.round(now()), ms: 0, plate: (() => { const L = document.getElementById('g-loader'); return !!(L && !L.hidden); })(), spot: window.__game && window.__game.spot ? String(window.__game.spot()).slice(0, 40) : '' }; setTimeout(close, 0); }
      const t = now(); try { fn(ts); } finally { if (round) round.ms += now() - t; if (--left <= 0) close(); }
    }); ids.set(id, tag); return id; };
    window.cancelAnimationFrame = id => { const tag = ids.get(id); if (tag && tag.live) { tag.live = false; ids.delete(id); want = Math.max(0, want - 1); } caf(id); };
    // a task's work between rounds (the gate's make, a compile's slice, an upload's slice): counted with a timer that runs often
    setInterval(() => { if (!round) flushTask(); }, 4);
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration >= 100) (K.loaf = K.loaf || []).push({ t: Math.round(e.startTime), ms: Math.round(e.duration), block: Math.round(e.blockingDuration || 0), s: (e.scripts || []).slice(0, 3).map(x => `${String(x.sourceURL || '').replace(/^.*\/web\/|^https?:\/\/[^/]+\//, '')}:${x.sourceFunctionName || x.invokerType}:${Math.round(x.duration)}`) }); }).observe({ type: 'long-animation-frame', buffered: true }); } catch (e) { /* no LoAF */ }
    const ge = P.getExtension; P.getExtension = function (n) { const r = ge.call(this, n); if (n === 'KHR_parallel_shader_compile') K.khr = !!r; return r; };
  });
  const q = process.env.Q || '';
  const url = `http://localhost:${process.env.PORT || 8800}/${what === 'walk' ? `?walk=1${q ? `&${q.replace(/^\?/, '')}` : ''}` : q}`;
  const tStart = Date.now();
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  // the first frame of the player's (the loader gone): the title's or the walk's
  await p.waitForFunction(() => { const L = document.getElementById('g-loader'); return window.__game && (!L || L.hidden); }, null, { timeout: 1200000, polling: 500 });
  const tReady = await p.evaluate(() => performance.now());
  console.log(`ready after ${((Date.now() - tStart) / 1000).toFixed(0)} s (KHR_parallel_shader_compile ${await p.evaluate(() => window.__cost.khr)})`);
  // a CPU profile from here on: each long frame's time by the page's functions it was spent under (inclusive), and by self time
  const PROF = !process.env.CHECK, cdp = PROF ? await ctx.newCDPSession(p) : null;
  if (PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); }
  const pT0 = await p.evaluate(() => performance.now()); if (PROF) await cdp.send('Profiler.start');
  let tTap = null;
  if (what === 'story' || process.env.PLAY) {
    await p.waitForTimeout(WAIT * 1000);
    tTap = await p.evaluate(() => { const t = performance.now(); const b = document.getElementById('gt-play'); if (b) b.click(); return t; });
  }
  await p.waitForTimeout(SECONDS * 1000);
  const { profile } = PROF ? await cdp.send('Profiler.stop') : { profile: { nodes: [], samples: [], timeDeltas: [] } };
  const K = await p.evaluate(() => { const K = window.__cost; return { rows: K.rows, loaf: K.loaf || [], gate: window.__gate ? window.__gate.n : null }; });
  await b.close();
  const after = K.rows.filter(r => r.t >= tReady - 50);
  const before = K.rows.filter(r => r.t < tReady - 50);
  const sum = (rs, k) => rs.reduce((s, r) => s + (r[k] || 0), 0);
  const line = r => `${r.kind} ${((r.t - tReady) / 1000).toFixed(1)}s ${r.ms} ms${r.spot ? ` [${r.spot}]` : ''}: links ${r.links}${r.fresh ? `, NEW PROGRAMS DRAWN ${r.fresh}` : ''}${r.emuWait ? `, EMULATED LINK WAIT ${Math.round(r.emuWait)} ms` : ''}${r.completion ? `, COMPLETION ASKED ${r.completion}` : ''}${r.firstUse ? `, FIRST USES ${r.firstUse}` : ''}${r.waitLink ? `, WAITS ON ${r.waitLink} LINKING` : ''}, sync ${r.sync} (${r.syncMs} ms), tex ${r.texMB} MB/${r.texN}, buf ${r.bufMB} MB, mips ${r.mips}, gl ${r.glMs} ms` +
    `${Object.keys(r.from).length ? `\n      ${Object.entries(r.from).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${v}`).join('\n      ')}` : ''}`;
  const frames = after.filter(r => r.kind === 'frame' && !r.plate), tasks = after.filter(r => r.kind === 'task');
  console.log(`before the first frame of the player's: ${sum(before, 'links')} links, ${sum(before, 'texMB').toFixed(0)} MB of pictures`);
  console.log(`after it, ${SECONDS} s${tTap ? ` (Play tapped at ${((tTap - tReady) / 1000).toFixed(1)} s)` : ''}: ${frames.length} frames, ${tasks.length} tasks with GL work; links in frames ${sum(frames, 'links')}, in tasks ${sum(tasks, 'links')}; pictures ${sum(frames, 'texMB').toFixed(1)} MB in frames, ${sum(tasks, 'texMB').toFixed(1)} MB in tasks`);
  const most = (rs, k) => rs.reduce((m, r) => (r[k] > (m ? m[k] : -1) ? r : m), null);
  for (const [k, label] of [['links', 'most links'], ['texMB', 'most picture MB'], ['bufMB', 'most buffer MB'], ['syncMs', 'longest wait on the GPU'], ['ms', 'longest']]) {
    const f = most(frames, k), t = most(tasks, k);
    if (f) console.log(`${label} in a frame: ${line(f)}`);
    if (t && t[k]) console.log(`${label} in a task: ${line(t)}`);
  }
  const emu = after.filter(r => r.emuWait > 0 && !(r.kind === 'frame' && r.plate));
  if (process.env.EMU) { console.log(`EMU=${process.env.EMU}: frames and tasks of the player's that would wait on a link: ${emu.length}, ${Math.round(sum(emu, 'emuWait'))} ms in all; in frames ${Math.round(sum(emu.filter(r => r.kind === 'frame'), 'emuWait'))} ms, the worst frame ${Math.round(Array.from(emu.filter(r => r.kind === 'frame').map(r => r.emuWait)).reduce((m, v) => Math.max(m, v), 0))} ms`); for (const r of emu.sort((a, b) => b.emuWait - a.emuWait).slice(0, 10)) console.log(`  ${line(r)}`); }
  const waited = after.filter(r => r.waitLink);
  console.log(`frames and tasks that touch a program still linking (a wait on a real GPU): ${waited.length}`);
  for (const r of waited.slice(0, 15)) console.log(`  ${line(r)}`);
  const heavy = frames.filter(r => r.links >= 3 || r.texMB >= 8 || r.syncMs >= 50).slice(0, 30);
  console.log(`frames with 3+ links, 8+ MB of pictures or 50+ ms of waits: ${heavy.length}`);
  for (const r of heavy.slice(0, 12)) console.log(`  ${line(r)}`);
  console.log(`long animation frames (100+ ms) after ready: ${K.loaf.filter(l => l.t >= tReady).length}; the worst: ${K.loaf.filter(l => l.t >= tReady).sort((a, b) => b.ms - a.ms).slice(0, 6).map(l => `${((l.t - tReady) / 1000).toFixed(1)}s ${l.ms} ms ${l.s.join(' ')}`).join(' | ')}`);
  console.log(`the draw gate: ${JSON.stringify(K.gate)}`);
  // the profile: samples on the page's clock (its first sample at pT0, within a millisecond or two)
  const nodes = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map();
  for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
  const fname = n => { const c = n.callFrame, u = c.url.replace(/^.*\/web\//, '').replace(/^https?:\/\/[^/]+\//, '').replace(/^game\//, ''); return `${c.functionName || '(anon)'}${u ? `@${u}:${c.lineNumber + 1}` : ''}`; };
  const samples = []; let tt = 0; for (let i = 0; i < profile.samples.length; i++) { tt += profile.timeDeltas[i] / 1000; samples.push([pT0 + tt, profile.samples[i], profile.timeDeltas[i + 1] ? profile.timeDeltas[i + 1] / 1000 : 1]); }
  const slow = after.filter(r => r.kind === 'frame' && r.ms >= +(process.env.SLOW || 150)).sort((a, b) => b.ms - a.ms).slice(0, +(process.env.TOP || 8));
  const prof = [];
  for (const r of slow) {
    const incl = new Map(), self = new Map();
    for (const [t, id, dt] of samples) {
      if (t < r.t || t > r.t + r.ms) continue;
      const n0 = nodes.get(id); self.set(fname(n0), (self.get(fname(n0)) || 0) + dt);
      const seen = new Set();
      for (let q = id; q !== undefined; q = parent.get(q)) { const n = nodes.get(q); if (/vendor|^$/.test(n.callFrame.url) && q !== id) continue; const k = fname(n); if (!seen.has(k)) { seen.add(k); incl.set(k, (incl.get(k) || 0) + dt); } }
    }
    const top = m => [...m].filter(([k]) => !/^\((root|program|anon)\)$/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${Math.round(v)}`);
    console.log(`frame ${((r.t - tReady) / 1000).toFixed(1)}s ${r.ms} ms [${r.spot}]:\n    under: ${top(incl).join(', ')}\n    self: ${top(self).slice(0, 8).join(', ')}`);
    prof.push({ t: r.t, ms: r.ms, incl: top(incl), self: top(self) });
  }
  for (const l of logs.slice(-12)) console.log(`  [page] ${l}`);
  if (outFile) fs.writeFileSync(outFile, JSON.stringify({ what, size, tReady, tTap, rows: K.rows, loaf: K.loaf, logs, prof }, null, 1));
  // CHECK=1: the frames of the player's within the caps (tools/check.sh, in the mem target): with EMU, none waits on a link; none
  // asks the GPU whether a program is ready (COMPLETION_STATUS: a round trip a call), reads a program's first use (its log and
  // uniforms: round trips) or links one; none draws more than NEW programs new to the screen (world.js gate's cap, two a frame,
  // and a model let in whole); none sends more than TEX MB of pictures (the largest single picture, the roofs' photo, is 57 MB)
  if (process.env.CHECK) {
    const NEW = +(process.env.NEW || 6), TEX = +(process.env.TEX || 64);
    const bad = [];
    for (const r of frames) {
      const why = [];
      if (r.emuWait > 0) why.push(`waits ${Math.round(r.emuWait)} ms on a link`);
      if (r.completion) why.push(`asks ${r.completion} times whether a program is ready`);
      if (r.firstUse) why.push(`reads ${r.firstUse} programs' first use`);
      if (r.links) why.push(`links ${r.links} programs`);
      if ((r.fresh || 0) > NEW) why.push(`draws ${r.fresh} programs new to the screen (cap ${NEW})`);
      if (r.texMB > TEX) why.push(`sends ${r.texMB} MB of pictures (cap ${TEX})`);
      if (why.length) {
        bad.push(`${((r.t - tReady) / 1000).toFixed(1)}s ${r.ms} ms: ${why.join(', ')}`);
        console.log(`over the caps, frame ${((r.t - tReady) / 1000).toFixed(1)}s:`); for (const [k, v] of Object.entries(r.from || {}).sort((a, b) => b[1] - a[1]).slice(0, 16)) console.log(`      ${k} ${v}`);
      }
    }
    if (!frames.length) { console.log('FAIL: no frame of the player\'s was seen'); process.exit(1); }
    if (bad.length) { console.log(`FAIL: ${bad.length} of ${frames.length} frames over the caps: ${bad.slice(0, 4).join(' | ')}`); process.exit(1); }
    const fr = frames.map(r => r.fresh || 0);
    console.log(`ok: ${frames.length} frames of ${what === 'walk' ? 'the walk\'s entry' : what === 'story' || process.env.PLAY ? 'the title, the tap and frame 1' : 'the title'}${size === '390x844' || phone ? ' on a phone' : ''} within the caps${process.env.EMU ? ` (links of ${process.env.EMU.split(',')[0]} ms)` : ''}: no link waited on, no readiness asked, no first use read, no link made in a frame; at most ${Array.from(fr).reduce((m, v) => Math.max(m, v), -Infinity)} programs new to the screen a frame, ${Array.from(frames.map(r => r.texMB)).reduce((m, v) => Math.max(m, v), -Infinity)} MB of pictures`);
  }
})().catch(e => { console.error(e); process.exit(2); });
