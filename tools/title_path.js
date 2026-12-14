// A phone's way from opening the page to a title it can press, on a phone's network and CPU, and what lies on that way.
// The phone tier (low, a phone's viewport and touch), DevTools' "Fast 4G" (9 Mbps down and 1.5 up, each at 0.9, 165 ms: the
// presets' own figures) and the CPU four times slower (Emulation.setCPUThrottlingRate: the page's main thread). The way is
// told in four kinds of time, from the page's own marks (oe:fetched, oe:decoded, oe:built, oe:frame) and the title's first
// press:
//   download  open to every pack in (oe:fetched): the page and its scripts, then the packs, on the network;
//   decode    the packs unpacked in their Worker and parsed (oe:fetched to oe:decoded);
//   build     the game made from them (oe:decoded to oe:built), less its WebGL calls;
//   upload    every WebGL call that sends or compiles before the title (textures, buffers, programs and the waits on
//             them: each call timed on the page), and the warm-up's frames (oe:built to oe:frame) that are not script;
//   then the first frame to the title.
// And the items on that way, the ten that took longest: each file downloaded before every pack was in (its own time on the
// wire: the latency and its bytes at the profile's speed), each step the loading plate named while the game was built and warmed (its time on the plate), and each of the
// warm-up's parts (game.js "warm:"). The WebGL calls are a software renderer's here (llvmpipe): a GPU's upload is faster.
// It serves web/ itself as a host does, text compressed (gzip; a host's brotli is a little smaller still), on a port of its
// own (TITLE_PORT=n: a server already running there instead, as it sends; not PORT, which tools/check.sh exports).
//   xvfb-run -a node tools/title_path.js [out.json]
// CPU=n and NET=fast4g|4g|none change the conditions. The budgets (tools/check.sh mem): TITLE_MAX=s, the title; MB_MAX, the
// megabytes on the wire before its first frame; WAIT_MAX=s, the longest the build may stand on a download (a step of the plate that says
// "Downloading" once the packs are decoded: a file the build needs, still on its way).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), zlib = require('zlib');
const out = process.argv[2] || '';
const NETS = { fast4g: { latency: 165, down: 9e6 * 0.9, up: 1.5e6 * 0.9 }, '4g': { latency: 85, down: 9e6, up: 1.5e6 }, none: null };
const NET = NETS[process.env.NET || 'fast4g'];
// The CPU's slowdown is calibrated to the host, as DevTools' calibrated presets are: Emulation.setCPUThrottlingRate multiplies
// whatever CPU the machine has, and the same load on GitHub's runners took 45 to 61 s with a rate of four, whichever runner it
// drew (main's runs, 12 December 2026: the budget of 60 s failed on no change). A fixed piece of script (bench) is timed on
// the host unthrottled, and the rate is the one that makes it take PHONE_MS: the same phone on every machine. PHONE_MS is
// this session machine's time for it at four times slower (121 ms there, December 2026). CPU=n: a rate of n, uncalibrated.
const PHONE_MS = +(process.env.PHONE_MS || 484);
const BENCH = () => { const t0 = performance.now(); const a = new Float64Array(100000); let s = 0; for (let r = 0; r < 12; r++) { for (let i = 0; i < a.length; i++) a[i] = Math.sin(i * 0.001 + r) * 1e3; a.sort(); s += a[100]; } const o = {}; for (let i = 0; i < 300000; i++) { o['k' + (i % 4000)] = i + s; } const parts = []; for (let i = 0; i < 20000; i++) parts.push(`${i},${i * 2}`); JSON.parse(JSON.stringify(parts)); return performance.now() - t0; };
async function bench(b) { // (the host's time for it: the median of five, after one to warm the engine)
  const p = await b.newPage(); const t = [];
  for (let i = 0; i < 6; i++) t.push(await p.evaluate(BENCH));
  await p.close();
  const r = t.slice(1).sort((x, y) => x - y); return r[2];
}
// web/ as a host serves it: text gzipped, the rest as it is
function host() {
  const ROOT = path.join(__dirname, '..', 'web'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
    '.svg': 'image/svg+xml', '.txt': 'text/plain', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream',
    '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm' };
  const gz = new Map();
  // (HTTP/2 over TLS, as the hosts serve it, GitHub Pages and Vercel both: the page's hundred scripts and its packs on one
  // connection. Over HTTP/1.1 six connections took them a few at a time, each its 165 ms of latency, and the scripts alone
  // held the build 7.9 s. H1=1: HTTP/1.1, to compare. The certificate is made for the run, and the browser told to take it)
  const handler = (q, r) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch (e) { r.writeHead(404); r.end(); return; }
    const ext = path.extname(f), type = TYPES[ext] || 'application/octet-stream', text = /^(text\/|application\/json|image\/svg)/.test(type);
    let body = fs.readFileSync(f);
    const h = { 'Content-Type': type, 'Cache-Control': 'no-cache' };
    if (text && /gzip/.test(q.headers['accept-encoding'] || '')) { if (!gz.has(f)) gz.set(f, zlib.gzipSync(body, { level: 6 })); body = gz.get(f); h['Content-Encoding'] = 'gzip'; }
    h['Content-Length'] = body.length; r.writeHead(200, h); r.end(body);
  };
  let sv;
  if (process.env.H1 === '1') sv = http.createServer(handler);
  else {
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'title-tls-')), key = path.join(dir, 'k.pem'), crt = path.join(dir, 'c.pem');
    require('child_process').execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', crt, '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' });
    sv = require('http2').createSecureServer({ key: fs.readFileSync(key), cert: fs.readFileSync(crt), allowHTTP1: true }, handler);
  }
  return new Promise(res => sv.listen(0, '127.0.0.1', () => res(sv)));
}
(async () => {
  // (its own server unless TITLE_PORT names one: tools/check.sh exports PORT, its own server's, which sends the text as it is,
  // and on the runners the page came uncompressed, 12.2 MB to its packs where a host sends 6.1, 4 s more: main's 60.4 s)
  const sv = process.env.TITLE_PORT ? null : await host(), PORT = process.env.TITLE_PORT || sv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--ignore-certificate-errors'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, ignoreHTTPSErrors: true });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'low');
  await ctx.addInitScript(() => {
    window.__plate = []; window.__gl = []; window.__titleAt = null;
    let last = '';
    const frame = () => {
      const msg = document.getElementById('g-load-msg'), st = document.getElementById('g-load-stage'), l = document.getElementById('g-loader');
      if (l && !l.hidden) { const now = `${st ? st.textContent.trim() : ''} | ${msg ? msg.textContent.trim() : ''}`; if (now !== last) { window.__plate.push([performance.now(), now]); last = now; } }
      const t = document.getElementById('g-title');
      if (t && !t.hidden && window.__titleAt == null) { window.__titleAt = performance.now(); const g = window.__game, n = g && g.nav; window.__tiles = n && n.tiles ? [n.tiles[0], n.tiles[1], n.fineMs, g.crowd ? g.crowd.shutAsked : null] : null; }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    // every WebGL call that sends a picture or a buffer, or compiles, links or waits on a program: its time on the main thread
    const SEND = ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'texStorage2D', 'texStorage3D', 'generateMipmap', 'bufferData', 'bufferSubData'];
    const COMP = ['compileShader', 'linkProgram', 'getProgramParameter', 'getShaderParameter', 'getProgramInfoLog', 'getShaderInfoLog'];
    const wrap = (P, k, kind) => { const f = P[k]; if (typeof f !== 'function') return; P[k] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const ms = performance.now() - t; if (ms > 0.05) window.__gl.push([t, ms, kind, k]); } }; };
    for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (C) { for (const k of SEND) wrap(C.prototype, k, 'upload'); for (const k of COMP) wrap(C.prototype, k, 'compile'); }
  });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  if (NET) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NET.latency, downloadThroughput: NET.down / 8, uploadThroughput: NET.up / 8 });
  const hostMs = await bench(b), CPU = process.env.CPU ? +process.env.CPU : Math.max(1, Math.min(30, PHONE_MS / hostMs));
  if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  const req = new Map(), files = []; let t0 = null;
  cdp.on('Network.requestWillBeSent', e => { if (t0 == null) t0 = e.timestamp; req.set(e.requestId, { url: e.request.url, at: e.timestamp }); });
  cdp.on('Network.loadingFinished', e => { const r = req.get(e.requestId); if (r) files.push({ f: decodeURIComponent(new URL(r.url).pathname), start: r.at - t0, end: e.timestamp - t0, bytes: e.encodedDataLength }); });
  const warm = [];
  p.on('console', m => { const t = m.text(); if (/^(warm|buildings|nav cells): /.test(t)) warm.push(t); });
  const errors = []; p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  // (PROFILE=file: the page's main thread profiled from the open to the title, a .cpuprofile for DevTools or a summary)
  if (process.env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  await p.goto(`${sv && process.env.H1 !== '1' ? 'https' : 'http'}://localhost:${PORT}/${process.env.Q || ''}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
  await p.waitForFunction(() => window.__titleAt != null, null, { timeout: 2400000, polling: 500 });
  if (process.env.PROFILE) { const { profile } = await cdp.send('Profiler.stop'); fs.writeFileSync(process.env.PROFILE, JSON.stringify(profile)); }
  await p.waitForTimeout(1000);
  const r = await p.evaluate(() => ({ wire: (window.OEBoot && OEBoot.preWire) || null, pre: (window.OEBoot && OEBoot.preStats) || null, tiles: window.__tiles, title: window.__titleAt / 1000, plate: window.__plate.map(([t, v]) => [t / 1000, v]), gl: window.__gl.filter(g => g[0] < window.__titleAt).map(([t, ms, kind, k]) => [t / 1000, ms, kind, k]),
    marks: Object.fromEntries(['fetched', 'decoded', 'built', 'frame'].map(k => { const m = performance.getEntriesByName(`oe:${k}`, 'mark')[0]; return [k, m ? m.startTime / 1000 : null]; })) }));
  await b.close();
  if (sv) sv.close();
  // (the network's clock against the page's: the page's first request is its navigation, at its time 0 within a few ms)
  const M = r.marks, T = r.title, before = files.filter(f => f.end <= T);
  const glIn = (a, z, kind) => r.gl.filter(g => g[0] >= a && g[0] < z && (!kind || g[2] === kind)).reduce((s, g) => s + g[1], 0) / 1000;
  const S = {
    download: M.fetched, decode: M.decoded - M.fetched,
    build: (M.built - M.decoded) - glIn(M.decoded, M.built),
    upload: glIn(0, T), warm: M.frame - M.built - glIn(M.built, M.frame), rest: T - M.frame - glIn(M.frame, T),
  };
  const mbOf = l => l.reduce((s, f) => s + f.bytes, 0) / 1e6;
  console.log(`a phone's title, ${process.env.NET || 'fast4g'}, CPU x${CPU.toFixed(1)} (the host's bench ${hostMs.toFixed(0)} ms, a phone's ${PHONE_MS}${process.env.CPU ? ', the rate as given' : ''}): pressable at ${T.toFixed(1)} s; ${mbOf(before).toFixed(1)} MB in ${before.length} files before it`);
  console.log(`  marks: fetched ${M.fetched.toFixed(1)}  decoded ${M.decoded.toFixed(1)}  built ${M.built.toFixed(1)}  first frame ${M.frame.toFixed(1)}  title ${T.toFixed(1)} s`);
  console.log(`  download ${S.download.toFixed(1)} s (${mbOf(files.filter(f => f.end <= M.fetched)).toFixed(1)} MB) | decode ${S.decode.toFixed(1)} s | build ${S.build.toFixed(1)} s | upload ${S.upload.toFixed(1)} s` +
    ` (sends ${glIn(0, T, 'upload').toFixed(1)}, compiles ${glIn(0, T, 'compile').toFixed(1)}) | the warm-up's frames besides ${S.warm.toFixed(1)} s | first frame to title ${S.rest.toFixed(1)} s`);
  // the items on the way
  const items = [];
  // (a download by its own time on the wire, the latency and its bytes at the profile's speed: its time from asked to in
  // is mostly its place in the queue behind the others, which every small script then seemed to cost)
  for (const f of files.filter(f => f.end <= M.fetched && /^\//.test(f.f))) items.push({ kind: 'download', what: f.f, s: NET ? NET.latency / 1000 + f.bytes * 8 / NET.down : f.end - f.start, mb: f.bytes / 1e6 });
  const pl = r.plate.filter(([t]) => t >= M.decoded && t < T);
  for (let i = 0; i < pl.length; i++) { const z = i + 1 < pl.length ? pl[i + 1][0] : T; items.push({ kind: 'step', what: pl[i][1], s: z - pl[i][0], gl: glIn(pl[i][0], z) }); }
  for (const w of warm) { let prev = 0; for (const m of w.matchAll(/([a-z][a-z ]*?) ([\d.]+) s/g)) { const v = +m[2]; items.push({ kind: 'warm', what: m[1].trim(), s: Math.max(0, v - prev) }); prev = v; } }
  items.sort((x, y) => y.s - x.s);
  console.log('  the ten longest on the way:');
  for (const it of items.slice(0, 10)) console.log(`    ${it.s.toFixed(1).padStart(5)} s  ${it.kind.padEnd(8)} ${it.what.slice(0, 110)}${it.mb != null ? `  (${it.mb.toFixed(2)} MB)` : ''}${it.gl ? `  (WebGL ${it.gl.toFixed(1)} s of it)` : ''}`);
  if (errors.length) console.log(`  page errors: ${errors.slice(0, 3).join(' | ')}`);
  // (the walking surface's fine cells laid by the title, nav.js: the tiles under where the title's crowd stands, not those of
  // every footway in its reach, which was 0.8 s of the warm-up while the crowd asked each line it was placed on of its walls)
  if (r.tiles) console.log(`  the walking surface's fine cells laid by the title: ${r.tiles[0]} tiles of ${r.tiles[1]}, ${r.tiles[2].toFixed(0)} ms; footways walked against the walls ${r.tiles[3]}`);
  if (out) fs.writeFileSync(out, JSON.stringify({ tiles: r.tiles, T, M, S, files, plate: r.plate, warm, items, gl: r.gl.length }, null, 1));
  let fail = false;
  const cond = `on ${process.env.NET || 'fast4g'} and CPU x${CPU.toFixed(1)} (bench ${hostMs.toFixed(0)} ms)`, waits = items.filter(it => it.kind === 'step' && /^Downloading\b/.test(it.what)).sort((x, y) => y.s - x.s), wait = waits[0];
  console.log(`  the build stood on a download ${wait ? `${wait.s.toFixed(1)} s at most (${wait.what.slice(0, 90)})` : 'never'}`);
  if (process.env.TITLE_MAX) require('./measure').measure(`title.${process.env.NET || 'fast4g'}.s`, T, +process.env.TITLE_MAX, 'max');
  // (how many tiles the title lays goes with how long it takes, a tile under each walker placed: what is held is the cause,
  // the crowd's footways walked against the walls here rather than read from the set-up's bake, none)
  if (!r.tiles || r.tiles[3] == null || r.tiles[3] > 0) { console.log(`FAIL title: ${r.tiles && r.tiles[3] != null ? r.tiles[3] : 'no count of the'} footways walked against the walls before a phone's title, not read from the set-up's bake (game.js bakeIn 'shut'): the fine cells of every footway in the crowd's reach laid behind it`); fail = true; }
  if (process.env.TITLE_MAX && T > +process.env.TITLE_MAX) { console.log(`FAIL title: a phone's title took ${T.toFixed(1)} s ${cond} (TITLE_MAX ${process.env.TITLE_MAX})`); fail = true; }
  // (the megabytes to the first frame: what comes in behind it, the one you play among them, may land before the title on a
  // slower machine, and is not on the way)
  const toFrame = files.filter(f => f.end <= M.frame);
  console.log(`  ${mbOf(toFrame).toFixed(1)} MB on the wire before the first frame`);
  if (process.env.MB_MAX && mbOf(toFrame) > +process.env.MB_MAX) { console.log(`FAIL title: ${mbOf(toFrame).toFixed(1)} MB on the wire before a phone's first frame ${cond} (MB_MAX ${process.env.MB_MAX}): the largest ${toFrame.slice().sort((x, y) => y.bytes - x.bytes).slice(0, 4).map(f => `${f.f} ${(f.bytes / 1e6).toFixed(2)}`).join(', ')}`); fail = true; }
  if (process.env.WAIT_MAX && wait && wait.s > +process.env.WAIT_MAX) { console.log(`FAIL title: the build stood ${wait.s.toFixed(1)} s on a download before a phone's title ${cond} (WAIT_MAX ${process.env.WAIT_MAX}): ${wait.what.slice(0, 120)}`); fail = true; }
  // The wire in the order the build waits (index.html preload, docs/PERFORMANCE.md "The first load, split"): while the page
  // waits on a file the preload has on its way, no file further down the list is started beside it, to share the wire with
  // the one the build stands on. From the preload's own log: each start inside an open wait. AHEAD_MAX=n fails over n; and a
  // list of the title's files asked for nothing ahead fails too (the preload never let go of its list)
  // and no file of the page's downloaded twice before the title: the set-up's bake was, asked for by the page before the
  // world was made and again by the preload, whose list was let go while the page's own was still on its way (931 KB twice,
  // a second of a phone's wire); and the far land's list, asked for by the world and by farland.js. TWICE_MAX=n fails over n
  { const by = new Map(); for (const f of files) if (f.start <= T && f.f.startsWith('/') && f.bytes > 0) by.set(f.f, (by.get(f.f) || 0) + 1);
    const twice = [...by].filter(([, n]) => n > 1);
    console.log(`  downloaded twice before the title: ${twice.length ? twice.map(([f, n]) => `${f} (${n})`).join(', ') : 'none'}`);
    if (process.env.TWICE_MAX != null && twice.length > +process.env.TWICE_MAX) { console.log(`FAIL title: ${twice.length} files downloaded twice before a phone's title (TWICE_MAX ${process.env.TWICE_MAX}): ${twice.slice(0, 3).map(([f]) => f).join(', ')}`); fail = true; } }
  if (r.wire) {
    const open = new Map(), waits = []; let ahead = [];
    for (const w of r.wire) {
      if (w.e === 'wait') open.set(w.u, w.t);
      else if (w.e === 'in' && open.has(w.u)) { waits.push({ s: (w.t - open.get(w.u)) / 1000, at: open.get(w.u) / 1000, u: w.u }); open.delete(w.u); }
      else if (w.e === 'start' && open.size) ahead.push({ u: w.u, beside: [...open.keys()][0] });
    }
    const nm = u => decodeURIComponent(new URL(u).pathname).replace(/^\//, '');
    const P = r.pre || {};
    console.log(`  the wire: ${P.listed || 0} of the title's files asked for ahead, ${P.used || 0} taken by the page, ${P.held || 0} waits on one on its way${waits.length ? ` (the longest ${waits.sort((a, b) => b.s - a.s).slice(0, 3).map(w => `${w.s.toFixed(1)} s at ${w.at.toFixed(1)}, ${nm(w.u).replace(/^.*\//, '')}`).join('; ')})` : ''}, ${ahead.length} started beside a wait${ahead.length ? `: ${ahead.slice(0, 3).map(a => `${nm(a.u)} beside ${nm(a.beside)}`).join(', ')}` : ''}`);
    if (process.env.AHEAD_MAX != null && ahead.length > +process.env.AHEAD_MAX) { console.log(`FAIL title: ${ahead.length} of the title's files started on the wire while the page waited on another still on its way (AHEAD_MAX ${process.env.AHEAD_MAX}): ${ahead.slice(0, 3).map(a => `${nm(a.u)} beside ${nm(a.beside)}`).join(', ')}`); fail = true; }
    if (process.env.AHEAD_MAX != null && !(P.listed > 0)) { console.log('FAIL title: the title\'s files were never asked for ahead (index.html preload: its list let go of before it was released)'); fail = true; }
  }
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
