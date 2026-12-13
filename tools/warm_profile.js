// Where a phone's warm-up spends the main thread (the first minute's work, December 2026): a CPU profile of the page from
// the game built (oe:built) to its first frame (oe:frame), on the phone's tier at DevTools' Fast 4G and a CPU four times
// slower (as tools/title_path.js plays it, served by a host's rules), summed by function (self time) and by script.
//   xvfb-run -a node tools/warm_profile.js [out.cpuprofile]       (TITLE_PORT=n: a server there instead of its own)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), zlib = require('zlib');
const out = process.argv[2] || '', CPU = +(process.env.CPU || 4);
function host() { // (web/ as tools/title_path.js serves it: text gzipped)
  const ROOT = path.join(__dirname, '..', 'web'), TEXT = /\.(html|js|mjs|css|json|svg|txt)$/;
  const sv = http.createServer((q, r) => {
    let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch (e) { r.writeHead(404); r.end(); return; }
    let body = fs.readFileSync(f); const h = {};
    if (/\.js$|\.mjs$/.test(f)) h['Content-Type'] = 'text/javascript'; else if (/\.html$/.test(f)) h['Content-Type'] = 'text/html'; else if (/\.json$/.test(f)) h['Content-Type'] = 'application/json'; else if (/\.css$/.test(f)) h['Content-Type'] = 'text/css'; else if (/\.svg$/.test(f)) h['Content-Type'] = 'image/svg+xml'; else if (/\.wasm$/.test(f)) h['Content-Type'] = 'application/wasm';
    if (TEXT.test(f) && /gzip/.test(q.headers['accept-encoding'] || '')) { body = zlib.gzipSync(body, { level: 6 }); h['Content-Encoding'] = 'gzip'; }
    r.writeHead(200, h); r.end(body);
  });
  return new Promise(res => sv.listen(0, '127.0.0.1', () => res(sv)));
}
(async () => {
  const sv = process.env.TITLE_PORT ? null : await host(), PORT = process.env.TITLE_PORT || sv.address().port; // (not PORT: tools/check.sh exports its own server's)
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('bh-quality', 'low'); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } });
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 165, downloadThroughput: 9e6 * 0.9 / 8, uploadThroughput: 1.5e6 * 0.9 / 8 });
  if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 300000 });
  const FROM = process.env.FROM || 'built', TO = process.env.TO || 'frame'; // (FROM=decoded TO=built: the build; TO=press: to the title shown)
  await p.waitForFunction(k => performance.getEntriesByName(`oe:${k}`, 'mark').length > 0, FROM, { timeout: 1200000, polling: 50 });
  await cdp.send('Profiler.start');
  const t0 = await p.evaluate(() => performance.now());
  await p.waitForFunction(k => (k === 'press' ? (t => t && !t.hidden)(document.getElementById('g-title')) : performance.getEntriesByName(`oe:${k}`, 'mark').length > 0), TO, { timeout: 1200000, polling: 50 });
  const { profile } = await cdp.send('Profiler.stop');
  const t1 = await p.evaluate(() => performance.now());
  await b.close(); if (sv) sv.close();
  if (out) fs.writeFileSync(out, JSON.stringify(profile));
  // self time by node, then by function (name, script, line) and by script
  const byId = new Map(profile.nodes.map(n => [n.id, n])), self = new Map();
  for (let i = 0; i < profile.samples.length; i++) self.set(profile.samples[i], (self.get(profile.samples[i]) || 0) + (profile.timeDeltas[i] || 0));
  const fn = new Map(), file = new Map(); let total = 0;
  for (const [id, us] of self) {
    const n = byId.get(id), cf = n.callFrame, url = (cf.url || '').replace(/^https?:\/\/[^/]+\//, '') || `(${cf.functionName || 'program'})`;
    const k = `${cf.functionName || '(anonymous)'} ${url}:${cf.lineNumber + 1}`;
    fn.set(k, (fn.get(k) || 0) + us); file.set(url, (file.get(url) || 0) + us); total += us;
  }
  const ms = us => (us / 1000).toFixed(0).padStart(6);
  console.log(`oe:${FROM} to oe:${TO}: ${((t1 - t0) / 1000).toFixed(1)} s of the page's clock, ${(total / 1e6).toFixed(1)} s sampled (CPU x${CPU})`);
  console.log('by script (self ms):'); for (const [k, v] of [...file].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log(`  ${ms(v)}  ${k}`);
  console.log('by function (self ms):'); for (const [k, v] of [...fn].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log(`  ${ms(v)}  ${k.slice(0, 150)}`);
})().catch(e => { console.error(e); process.exit(2); });
