// The minute after Play on a phone (the first minute, December 2026). The page is opened as a phone: the low tier, a phone's
// viewport and touch, DevTools' Fast 4G, and a CPU slowed to a phone's (calibrated to the host as tools/title_path.js does
// it). Play is pressed by taps a screen at a time, and every frame of the next SECONDS (60) of the game's own clock is weighed
// (each frame counted at most a twentieth of a second, as the game counts it).
// A frame's weight is the main thread's busy time inside it: the CPU profile's samples between two requestAnimationFrame
// callbacks that are not idle. That is what a phone's player feels. Its wait on the GPU is left out: the GPU here is a software
// renderer, as slow on any frame, and the frames' spacing on the wall clock is said beside the weight. A frame busy more than
// LONG ms (50) is a long frame, and each is given its causes from what happened inside it:
//   compile   shaders compiled and programs linked, and the reads that wait on them (WebGL calls, timed on the page);
//   upload    pictures and buffers sent (WebGL calls, timed on the page);
//   gc        the garbage collector (the profile's samples);
//   layout    style and layout (the Long Animation Frames API: the frame's own, and what a script forced);
//   script    the page's own script, by its heaviest functions (the profile's self time);
//   level     a hero level made ready in it (hero.js's "hero <id>: ... ready" line);
//   audio     the street's sound held or let go in it (an AudioContext suspended or resumed: audio.js's hold).
// The cause named is the largest of compile, upload, gc, layout and script; a level or audio is said beside it.
// Prints the count of long frames, the worst frame and the 95th percentile (by weight), the long frames by cause, and each
// long frame with its moment (the story's phase, beat and frame), its causes and its heaviest functions.
//   xvfb-run -a node tools/play_minute.js [out.json]        (its own server, as a host serves web/; PM_PORT=n: one there)
// LONG_MAX=n: exit 1 when more than n frames are long (tools/check.sh mem, with HITCH=2: a frame is long when it is busier than
// twice the minute's own median frame and over 100 ms, which holds from one machine to another). SECONDS, LONG, WAIT (wall seconds on the title
// before its first tap, 8), CPU=n (a rate, uncalibrated), NET=fast4g|none, TIER (low), WALL_MAX (wall seconds at most, 1500).
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), zlib = require('zlib');
const out = process.argv[2] || '';
const SECONDS = +(process.env.SECONDS || 60), LONG = +(process.env.LONG || 50), WAIT = +(process.env.WAIT || 8), WALL_MAX = +(process.env.WALL_MAX || 1500);
const NET = (process.env.NET || 'fast4g') === 'none' ? null : { latency: 165, down: 9e6 * 0.9, up: 1.5e6 * 0.9 };
// the host's bench, as tools/title_path.js times it, and the phone's time for it (PHONE_MS)
const PHONE_MS = +(process.env.PHONE_MS || 484);
const BENCH = () => { const t0 = performance.now(); const a = new Float64Array(100000); let s = 0; for (let r = 0; r < 12; r++) { for (let i = 0; i < a.length; i++) a[i] = Math.sin(i * 0.001 + r) * 1e3; a.sort(); s += a[100]; } const o = {}; o.s = s; return performance.now() - t0; };
async function bench(b) { const p = await b.newPage(); const t = []; for (let i = 0; i < 6; i++) t.push(await p.evaluate(BENCH)); await p.close(); return t.slice(1).sort((x, y) => x - y)[2]; }
function host() { // (web/ as a host serves it: text gzipped)
  const ROOT = path.join(__dirname, '..', 'web'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm' };
  const gz = new Map();
  const sv = http.createServer((q, r) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch (e) { r.writeHead(404); r.end(); return; }
    const type = TYPES[path.extname(f)] || 'application/octet-stream', text = /^(text\/|application\/json|image\/svg)/.test(type);
    let body = fs.readFileSync(f); const h = { 'Content-Type': type, 'Cache-Control': 'no-cache' };
    if (text && /gzip/.test(q.headers['accept-encoding'] || '')) { if (!gz.has(f)) gz.set(f, zlib.gzipSync(body, { level: 6 })); body = gz.get(f); h['Content-Encoding'] = 'gzip'; }
    h['Content-Length'] = body.length; r.writeHead(200, h); r.end(body);
  });
  return new Promise(res => sv.listen(0, '127.0.0.1', () => res(sv)));
}
(async () => {
  const sv = process.env.PM_PORT ? null : await host(), PORT = process.env.PM_PORT || sv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const hostMs = await bench(b), CPU = process.env.CPU ? +process.env.CPU : Math.max(1, PHONE_MS / hostMs);
  // (a phone's viewport at one pixel to the point: the software renderer draws a phone's three in seconds a frame, and the
  // pixels drawn are the GPU's, which is not what is weighed)
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); localStorage.setItem('bh-onboard', '1'); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'low');
  // MUT=1: what the page's script changes in the document over the minute, by element and attribute (a MutationObserver from
  // the tap on): style and layout a frame have a cause in what was changed, which the frames' causes do not name
  if (process.env.MUT) await ctx.addInitScript(() => {
    const M = window.__pmM = new Map(), who = n => { const e = n.nodeType === 1 ? n : n.parentElement; if (!e) return '?'; return `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.classList && e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : ''}`; };
    const go = () => new MutationObserver(list => { if (!window.__pmTap) return; for (const m of list) { const k = `${who(m.target)} ${m.type}${m.attributeName ? ' ' + m.attributeName : ''}`, f = (window.__pmF || []).length, o = M.get(k) || { n: 0, frames: 0, last: -1 }; o.n++; if (o.last !== f) { o.frames++; o.last = f; } M.set(k, o); } })
      .observe(document, { subtree: true, attributes: true, childList: true, characterData: true });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
  });
  await ctx.addInitScript(() => {
    const F = window.__pmF = [], E = window.__pmE = [], L = window.__pmL = [], H = window.__pmH = [];
    window.__pmG = 0; let last = 0;
    const where = () => { const g = window.__game, s = g && g.story && g.story.state; return s ? `${s.phase || ''}${s.beat ? ' ' + s.beat : ''}${s.fi != null ? ' f' + s.fi : ''}` : ''; };
    const tick = t => { if (last) window.__pmG += Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t; F.push([t, window.__pmG, where()]); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    // the WebGL calls that compile or send, each with its time on the main thread
    const SEND = ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'texStorage2D', 'texStorage3D', 'generateMipmap', 'bufferData', 'bufferSubData'];
    const COMP = ['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog', 'getUniformLocation', 'getActiveUniform', 'getAttribLocation'];
    const wrap = (P, k, kind) => { const f = P[k]; if (typeof f !== 'function') return; P[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const ms = performance.now() - t; if (ms > 0.05) E.push([t, ms, kind]); } }; };
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (C) { for (const k of SEND) wrap(C.prototype, k, 'upload'); for (const k of COMP) wrap(C.prototype, k, 'compile'); }
    // the street's sound held and let go (audio.js: a phone's context suspended while a level, a person or a late part comes in)
    if (window.AudioContext) for (const k of ['suspend', 'resume']) { const f = AudioContext.prototype[k]; AudioContext.prototype[k] = function (...a) { E.push([performance.now(), 0, 'audio']); return f.apply(this, a); }; }
    // a hero level made ready (hero.js's line), on the page's clock
    const info = console.info; console.info = function (...a) { const s = String(a[0] || ''); if (/^hero \S+: .*ready in/.test(s)) H.push([performance.now(), s.slice(0, 110)]); return info.apply(this, a); };
    // the long animation frames, with their scripts and their style and layout
    try {
      new PerformanceObserver(l => { for (const e of l.getEntries()) L.push({ t: e.startTime, d: e.duration, layout: e.styleAndLayoutStart ? Math.max(0, e.startTime + e.duration - e.styleAndLayoutStart) : 0,
        forced: (e.scripts || []).reduce((s, x) => s + (x.forcedStyleAndLayoutDuration || 0), 0) }); }).observe({ type: 'long-animation-frame', buffered: true });
    } catch (e) { /* no LoAF */ }
  });
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  if (NET) { await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NET.latency, downloadThroughput: NET.down / 8, uploadThroughput: NET.up / 8 }); }
  if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await p.goto(`http://localhost:${PORT}/?lang=en`, { waitUntil: 'domcontentloaded', timeout: 300000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden; }, null, { timeout: 1800000, polling: 500 });
  await p.waitForTimeout(WAIT * 1000);
  // the title by taps, a screen at a time, as tools/story_play.js goes through it on a phone: the press, the menu's story, its
  // Begin, and who you play; Play is the tap that leaves the title
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
  // TRACE=1: the browser's own style, layout and paint, from its trace (devtools.timeline), summed over the minute by event:
  // the frames' "layout" cause is the frame's tail from its style and layout on, the paint and the commit with it (on a
  // software renderer the commit's wait on the GPU), which alone cannot tell a page that is laid out again from a frame that
  // waits on the GPU
  const trace = [];
  if (process.env.TRACE) { cdp.on('Tracing.dataCollected', e => { for (const x of e.value) if (x.ph === 'X' && /^(UpdateLayoutTree|Layout|Paint|PrePaint|Layerize|Commit|RecalculateStyles|ParseHTML|FireAnimationFrame|FunctionCall)$/.test(x.name)) trace.push([x.name, x.dur || 0, x.ts]); }); await cdp.send('Tracing.start', { categories: 'devtools.timeline', transferMode: 'ReportEvents' }); }
  const a0 = await p.evaluate(() => performance.now()); await cdp.send('Profiler.start'); const a1 = await p.evaluate(() => performance.now());
  let t0 = null;
  for (let k = 0; k < 14 && t0 == null; k++) {
    const at = await p.evaluate(() => { const t = document.getElementById('g-title'), g = window.__game, ph = g && g.story && g.story.state.phase; return !t || t.hidden || (ph && ph !== 'idle' && ph !== 'dressed') ? 'in' : t.dataset.screen || 'menu'; });
    if (at === 'in') { t0 = await p.evaluate(() => window.__pmTap); break; }
    const vis = q => p.evaluate(q => { const e = document.querySelector(q), r = e && e.getBoundingClientRect(); return !!e && !e.hidden && r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; }, q);
    const sel = at === 'press' ? '#gt-press-go' : at === 'who' ? '#gt-who [data-c="W"]' : at === 'story' ? ((await vis('#gt-play')) ? '#gt-play' : '#gt-continue') : (await vis('#gt-story-go')) ? '#gt-story-go' : '#gt-play';
    await p.evaluate(() => { window.__pmTap = performance.now(); });
    await p.tap(sel, { timeout: 60000 }).catch(() => {});
    if (at === 'who') { await p.waitForTimeout(500); await p.evaluate(() => { window.__pmTap = performance.now(); }); await p.tap('#gt-who-go', { timeout: 60000 }).catch(() => {}); }
    await p.waitForTimeout(1500);
  }
  if (t0 == null) { console.log('FAIL play_minute: the title was not got through to the story by taps'); process.exit(1); }
  const wall0 = Date.now();
  await p.waitForFunction(([t0, S]) => { const F = window.__pmF, i = F.findIndex(f => f[0] >= t0); return i >= 0 && F[F.length - 1][1] - F[i][1] >= S; }, [t0, SECONDS], { timeout: WALL_MAX * 1000, polling: 2000 }).catch(() => {});
  const { profile } = await cdp.send('Profiler.stop');
  if (process.env.TRACE) { const done = new Promise(r => cdp.once('Tracing.tracingComplete', r)); await cdp.send('Tracing.end'); await done;
    const by = {}; for (const [n, d] of trace) by[n] = (by[n] || 0) + d / 1000;
    console.log(`  the browser's own work over the minute, from its trace (TRACE): ${Object.entries(by).sort((x, y) => y[1] - x[1]).map(([n, ms]) => `${n} ${(ms / 1000).toFixed(1)} s`).join(', ')}`); }
  if (process.env.PROFILE) fs.writeFileSync(process.env.PROFILE, JSON.stringify(profile)); // (PROFILE=file: the CPU profile of the minute, for DevTools)
  const r = await p.evaluate(t0 => ({ F: window.__pmF.filter(f => f[0] >= t0 - 1), E: window.__pmE.filter(e => e[0] >= t0 - 1), L: window.__pmL.filter(l => l.t + l.d >= t0), H: window.__pmH.filter(h => h[0] >= t0) }), t0);
  const wallS = (Date.now() - wall0) / 1000;
  // (and, with MUT_MAX, a fault: a node written in more than that share of the minute's frames. A write in every frame is a
  // style pass in every frame whether or not it changed anything (a same value set is a change to the page): the HUD's
  // hidden flags and buttons, every frame of the minute until game.js steady; what changes in most frames of a walk is rare)
  let mutBad = [];
  if (process.env.MUT) {
    const n = await p.evaluate(t0 => window.__pmF.filter(f => f[0] >= t0).length, t0), m = await p.evaluate(() => [...window.__pmM.entries()].sort((a, b) => b[1].frames - a[1].frames).slice(0, 30));
    console.log(`  what the script changed in the document over the minute (MUT), in how many of its ${n} frames: ${m.map(([k, o]) => `${k} in ${o.frames} (x${o.n})`).join('; ')}`);
    if (process.env.MUT_MAX) mutBad = m.filter(([, o]) => o.frames > +process.env.MUT_MAX * n).map(([k, o]) => `${k} in ${o.frames} of ${n} frames`);
  }
  await b.close(); if (sv) sv.close();
  // the profile's samples on the page's clock: its start lies between the two reads taken round Profiler.start
  const off = (a0 + a1) / 2 - profile.startTime / 1000, byId = new Map(profile.nodes.map(n => [n.id, n]));
  const S = []; { let t = profile.startTime; for (let i = 0; i < profile.samples.length; i++) { t += profile.timeDeltas[i] || 0; S.push([t / 1000 + off, profile.samples[i]]); } }
  const frames = [];
  for (let i = 1; i < r.F.length; i++) frames.push({ a: r.F[i - 1][0], z: r.F[i][0], wall: r.F[i][0] - r.F[i - 1][0], g: r.F[i][1] - r.F[0][1], at: r.F[i][2], busy: 0 });
  const nameOf = id => { const c = byId.get(id).callFrame; return `${c.functionName || '(anonymous)'} ${(c.url || '').split('/').slice(-2).join('/')}${c.url ? ':' + (c.lineNumber + 1) : ''}`; };
  // each sample's time to the frame it falls in (both lists in time order)
  let j = 0;
  for (let i = 1; i < S.length; i++) {
    const t = S[i][0], dt = S[i][0] - S[i - 1][0];
    while (j < frames.length && frames[j].z <= t) j++;
    if (j >= frames.length) break;
    const f = frames[j]; if (t < f.a) continue;
    const n = byId.get(S[i][1]).callFrame.functionName;
    if (n === '(idle)' || n === '(root)') continue;
    f.busy += dt;
    (f.S || (f.S = [])).push([n, S[i][1], dt]);
  }
  const inF = (f, t) => t >= f.a && t < f.z;
  // (HITCH=k: a long frame is one busier than k times the minute's own median frame, and over 100 ms: a hitch above the steady
  // frame, which holds from one machine to another where a fixed figure did not: a runner's steady frame is heavier than a
  // session's, its CPU slowed more for the same phone, and 250 ms counted 158 there against 70 to 86 here)
  const HITCH = +(process.env.HITCH || 0), med0 = (() => { const B = frames.map(f => f.busy).sort((x, y) => x - y); return B.length ? B[Math.floor(B.length / 2)] : 0; })();
  const longOver = HITCH ? Math.max(100, HITCH * med0) : LONG;
  const long = frames.filter(f => f.busy > longOver);
  let e0 = 0;
  for (const f of long) {
    const c = { compile: 0, upload: 0, gc: 0, layout: 0, script: 0, level: 0, audio: 0 }, fns = new Map();
    for (const e of r.E) if (inF(f, e[0])) { if (e[2] === 'audio') c.audio += 1; else c[e[2]] += e[1]; }
    for (const h of r.H) if (inF(f, h[0])) { c.level += 1; f.level = h[1]; }
    for (const l of r.L) if (l.t < f.z && l.t + l.d > f.a) c.layout += l.layout + l.forced;
    for (const [n, id, dt] of f.S || []) { if (n === '(garbage collector)') c.gc += dt; else if (n !== '(program)') { c.script += dt; const k = nameOf(id); fns.set(k, (fns.get(k) || 0) + dt); } }
    c.script = Math.max(0, c.script - c.compile - c.upload - c.layout); // (a WebGL call's and a layout's own time is theirs, not the script's round it)
    f.c = c; f.fns = [...fns].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(0)}`);
    f.cause = Object.entries({ compile: c.compile, upload: c.upload, gc: c.gc, layout: c.layout, script: c.script }).sort((x, y) => y[1] - x[1])[0][0];
    delete f.S;
  }
  void e0;
  for (const f of frames) delete f.S;
  const W = frames.map(f => f.busy).sort((x, y) => x - y), pct = (A, q) => (A.length ? A[Math.min(A.length - 1, Math.floor(q * A.length))] : 0);
  const worst = frames.reduce((m, f) => (f.busy > m.busy ? f : m), { busy: 0 });
  const WA = frames.map(f => f.wall).sort((x, y) => x - y);
  const by = {}; for (const f of long) by[f.cause] = (by[f.cause] || 0) + 1;
  const game = frames.length ? frames[frames.length - 1].g : 0;
  const cond = `Fast 4G${NET ? '' : ' off'}, CPU x${CPU.toFixed(1)} (the host's bench ${hostMs.toFixed(0)} ms, a phone's ${PHONE_MS})`;
  console.log(`the minute after Play on a phone (${process.env.TIER || 'low'}), ${cond}: ${frames.length} frames in ${game.toFixed(0)} s of the game (${wallS.toFixed(0)} s of the wall), ${long.length} busy over ${longOver.toFixed(0)} ms${HITCH ? ` (${HITCH} times the median)` : ''}; the worst ${worst.busy.toFixed(0)} ms (${worst.at || ''}, ${(worst.g || 0).toFixed(1)} s in), the 95th percentile ${pct(W, 0.95).toFixed(0)} ms, the median ${pct(W, 0.5).toFixed(0)} ms`);
  console.log(`  the frames' spacing on the wall (the software renderer's GPU in it): median ${pct(WA, 0.5).toFixed(0)} ms, 95th percentile ${pct(WA, 0.95).toFixed(0)} ms`);
  console.log(`  long frames by cause: ${Object.entries(by).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}; with a level made ready ${long.filter(f => f.c.level).length}, with the sound held or let go ${long.filter(f => f.c.audio).length}`);
  for (const f of long.slice().sort((x, y) => y.busy - x.busy).slice(0, +(process.env.SHOW || 40))) {
    const c = f.c, parts = ['compile', 'upload', 'gc', 'layout', 'script'].filter(k => c[k] >= 1).map(k => `${k} ${c[k].toFixed(0)}`);
    console.log(`  ${f.g.toFixed(1).padStart(5)} s ${f.busy.toFixed(0).padStart(5)} ms ${f.cause.padEnd(7)} [${f.at}] ${parts.join(' ')}${c.level ? ` | ${f.level}` : ''}${c.audio ? ` | audio x${c.audio}` : ''} | ${f.fns.join('; ')}`);
  }
  if (game < SECONDS - 1) console.log(`  (the game's clock reached ${game.toFixed(1)} s of ${SECONDS} in WALL_MAX ${WALL_MAX} s)`);
  if (errors.length) console.log(`  page errors: ${errors.slice(0, 3).join(' | ')}`);
  if (out) fs.writeFileSync(out, JSON.stringify({ cond, frames: frames.map(f => ({ g: +f.g.toFixed(2), busy: +f.busy.toFixed(1), wall: +f.wall.toFixed(1), at: f.at })), long: long.map(f => ({ g: f.g, busy: f.busy, at: f.at, cause: f.cause, c: f.c, fns: f.fns, level: f.level })), by, worst: worst.busy, p95: pct(W, 0.95), median: pct(W, 0.5) }, null, 1));
  if (process.env.LONG_MAX) require('./measure').measure(HITCH ? `play_minute.hitch${HITCH}x` : `play_minute.long${LONG}`, long.length, +process.env.LONG_MAX, 'max'); // (the margins ledger, tools/measure.js)
  if (mutBad.length) { console.log(`FAIL play_minute: a node of the page written in most frames of the minute, a style pass a frame whether or not it changed (MUT_MAX ${process.env.MUT_MAX}; game.js steady): ${mutBad.join('; ')}`); process.exitCode = 1; }
  if (process.env.LONG_MAX && long.length > +process.env.LONG_MAX) { console.log(`FAIL play_minute: ${long.length} frames busy over ${longOver.toFixed(0)} ms${HITCH ? ` (${HITCH} times the median)` : ''} in the minute after Play on a phone ${cond} (LONG_MAX ${process.env.LONG_MAX}): ${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(', ')}`); process.exit(1); }
})().catch(e => { console.log('FAIL play_minute:', String(e).slice(0, 300)); process.exit(1); });
