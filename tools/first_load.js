// The first load as a player on a given connection has it: every file the page asks for, when, how many bytes crossed
// the wire for it, and where in the load it fell (before the title could be pressed, or after), with the page's own
// stages (the oe: marks) and the moment the title takes a press. Chromium's network emulation holds the connection.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/first_load.js [desktop|phone] [cable|4g|fast3g|none] [out.json]
// NET profiles (Chrome DevTools' presets, and a desktop's cable): cable 20 Mbps down / 5 up, 5 ms; 4g 9 Mbps / 1.5, 85 ms
// (Lighthouse's "slow 4G" is 1.6; this is a good 4G's); fast3g 1.6 Mbps / 0.75, 150 ms (DevTools' "Fast 3G", Lighthouse's mobile).
// The local server sends files as they are: GZ=1 counts text files gzipped as a host would send them (the wire column);
// a real host's brotli is a little smaller still. RUNS=n prints each run and the median. --files prints each file.
// TIER overrides the tier (desktop: high, phone: low). Q='?x=y' adds to the page's address. BASE=https://host/ for a real host.
// What it says, for each run:
//   stages: fetched / decoded / built / first frame / title (the title's buttons take a press) / the loader gone
//   bytes before the title (and how many files), bytes in the 30 s after it (AFTER=s), and the largest files before it.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const args = process.argv.slice(2), pos = args.filter(a => !a.startsWith('--')), flags = args.filter(a => a.startsWith('--'));
const [kind = 'desktop', netName = 'cable', outFile = ''] = pos;
const phone = kind === 'phone';
const NETS = {
  cable: { latency: 5, down: 20e6, up: 5e6 },
  '4g': { latency: 85, down: 9e6, up: 1.5e6 },
  fast3g: { latency: 150, down: 1.6e6, up: 0.75e6 },
  none: null,
};
const NET = NETS[netName];
if (NET === undefined) { console.error(`no network profile ${netName}: ${Object.keys(NETS).join(', ')}`); process.exit(2); }
const RUNS = +(process.env.RUNS || 1), AFTER = +(process.env.AFTER || 30) * 1000;
const BASE = process.env.BASE || `http://localhost:${process.env.PORT || 8800}/`;
// (--write records the page's own asks, without the preload's: they would keep a stale list stale)
if (flags.includes('--write') && !/preload=off/.test(process.env.Q || '')) process.env.Q = (process.env.Q ? process.env.Q + '&' : '?') + 'preload=off';
const ROOT = path.join(__dirname, '..', 'web'), TEXT = /\.(json|js|mjs|css|html|svg|txt|bin)$/;
const med = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
const mb = x => (x / 1e6).toFixed(1);
const gzCache = new Map();
function wireOf(u, bytes) {
  // the local server sends no compression: count what a host's gzip would send for a text or pack file
  if (!process.env.GZ || BASE.indexOf('localhost') < 0) return bytes;
  const p = decodeURIComponent(new URL(u).pathname), f = path.join(ROOT, p === '/' ? 'index.html' : p);
  if (!TEXT.test(f) || !fs.existsSync(f)) return bytes;
  if (!gzCache.has(f)) gzCache.set(f, zlib.gzipSync(fs.readFileSync(f), { level: 6 }).length);
  return gzCache.get(f);
}

async function once(b) {
  const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 3 : 1, hasTouch: phone, isMobile: phone,
    ...(BASE.indexOf('localhost') < 0 ? { userAgent: 'blue-hour-tools (+https://github.com/Mira190/blue-hour)' } : {}) });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); if (location.hostname !== 'localhost') localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  if (process.env.LV) await ctx.addInitScript(n => { try { localStorage.setItem('bh-lv', n); } catch (e) { /* storage blocked */ } }, process.env.LV); // (a phone's level, quality.js level)
  await ctx.addInitScript(() => {
    // the title's first press: the moment #g-title is shown and its first button can be pressed
    window.__titleAt = null;
    const look = () => { const t = document.getElementById('g-title'); if (t && !t.hidden && window.__titleAt == null) window.__titleAt = performance.now(); else if (window.__titleAt == null) requestAnimationFrame(look); };
    requestAnimationFrame(look);
    // the main thread's long tasks (the loader's bar and the title's frames stand still for them)
    window.__long = [];
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] }); } catch (e) { /* none */ }
  });
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
  if (NET) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NET.latency, downloadThroughput: NET.down / 8, uploadThroughput: NET.up / 8 });
  const req = new Map(), files = [];
  let t0 = null;
  cdp.on('Network.requestWillBeSent', e => { if (t0 == null) t0 = e.timestamp; req.set(e.requestId, { url: e.request.url, at: e.timestamp }); });
  cdp.on('Network.responseReceived', e => { const r = req.get(e.requestId); if (r) { r.type = e.type; r.cached = e.response.fromDiskCache || e.response.fromMemoryCache; } });
  cdp.on('Network.loadingFinished', e => {
    const r = req.get(e.requestId); if (!r) return;
    files.push({ url: r.url, start: r.at - t0, end: e.timestamp - t0, bytes: e.encodedDataLength, wire: wireOf(r.url, e.encodedDataLength), type: r.type, cached: !!r.cached });
  });
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  const navAt = Date.now();
  await p.goto(`${BASE}${process.env.Q || ''}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
  await p.waitForFunction(() => window.__titleAt != null, null, { timeout: 1800000, polling: 250 });
  const st = await p.evaluate(() => {
    const o = {}; for (const k of ['fetched', 'decoded', 'built', 'frame', 'title-early', 'title-live']) { const m = performance.getEntriesByName(`oe:${k}`, 'mark').pop(); if (m) o[k] = m.startTime / 1000; }
    o.title = window.__titleAt / 1000;
    const L = window.__long.filter(l => l[0] < window.__titleAt);
    o.longMs = Math.round(L.reduce((s, x) => s + x[1], 0)); o.longMax = Math.round(Array.from(L.map(x => x[1])).reduce((m, v) => Math.max(m, v), 0));
    return o;
  });
  // the loader gone (the street fully drawn behind the title), at most a minute more
  await p.waitForFunction(() => { const l = document.getElementById('g-loader'); return !l || l.hidden || l.classList.contains('out'); }, null, { timeout: 60000, polling: 250 }).catch(() => null);
  st.loaderGone = await p.evaluate(() => performance.now() / 1000);
  const navOff = (await p.evaluate(() => performance.timeOrigin)) - navAt; // (small: the page's clock starts at the navigation)
  void navOff;
  await p.waitForTimeout(AFTER);
  const pre = await p.evaluate(() => (window.OEBoot && OEBoot.preStats) || null);
  const lv = await p.evaluate(() => { try { return window.OEQuality ? OEQuality.city().lighter : 0; } catch (e) { return 0; } });
  const before = files.filter(f => f.end <= st.title), after = files.filter(f => f.end > st.title);
  const sum = l => l.reduce((s, f) => s + f.wire, 0);
  const out = { kind, net: netName, pre, lv, st, before: { n: before.length, bytes: sum(before) }, after: { n: after.length, bytes: sum(after) },
    top: before.slice().sort((x, y) => y.wire - x.wire).slice(0, 15).map(f => ({ f: new URL(f.url).pathname, kb: Math.round(f.wire / 1024), end: +f.end.toFixed(2) })), files, errors };
  await ctx.close();
  return out;
}

(async () => {
  const b = await chromium.launch(process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const runs = [];
  for (let i = 0; i < RUNS; i++) {
    const r = await once(b);
    runs.push(r);
    const s = r.st, f = x => (x == null ? '  -  ' : x.toFixed(1).padStart(5));
    console.log(`${kind} ${netName} run ${i + 1}: fetched ${f(s.fetched)} decoded ${f(s.decoded)} built ${f(s.built)} frame ${f(s.frame)} title ${f(s.title)} loader-gone ${f(s.loaderGone)} s${r.pre && r.pre.asked ? ` | preloaded ${r.pre.got}/${r.pre.asked} (${(r.pre.kb / 1024).toFixed(1)} MB), used ${r.pre.used}` : ''} | before the title ${mb(r.before.bytes)} MB in ${r.before.n} files, ${AFTER / 1000} s after ${mb(r.after.bytes)} MB in ${r.after.n} | long tasks before the title ${s.longMs} ms, longest ${s.longMax} ms${r.errors.length ? ' | page errors: ' + r.errors.join(' / ') : ''}`);
    if (flags.includes('--files')) for (const t of r.top) console.log(`   ${String(t.kb).padStart(6)} KB  in at ${t.end.toFixed(1).padStart(5)} s  ${t.f}`);
  }
  if (RUNS > 1) {
    const m = k => med(runs.map(r => r.st[k])), f = x => (x == null ? '-' : x.toFixed(1));
    console.log(`${kind} ${netName} median of ${RUNS}: built ${f(m('built'))} frame ${f(m('frame'))} title ${f(m('title'))} loader-gone ${f(m('loaderGone'))} s, before the title ${mb(med(runs.map(r => r.before.bytes)))} MB`);
  }
  if (outFile) fs.writeFileSync(outFile, JSON.stringify(runs, null, 1));
  // --write: the files this load asked for before its title, in the order it asked, as the page's preload list for this
  // tier (web/data/<map>/first.json; index.html asks for them at once). Only what the page fetches (not its scripts,
  // pictures in <img> or the page): the packs, the models, the JSON. The player's own model is written with {player}.
  if (flags.includes('--write')) {
    const r = runs[0], map = process.env.MAP || 'shibuya', file = path.join(ROOT, 'data', map, 'first.json');
    const lean = phone && (process.env.TIER || 'low') === 'low' && !/district=off|map=whole/.test(process.env.Q || '');
    const key = `${lean ? 'd' : 'full'}-${process.env.TIER || (phone ? 'low' : 'high')}${lean ? `-${r.lv}` : ''}`; // (a phone's by its level)
    const seen = new Set(), list = [];
    for (const f of r.files.slice().sort((x, y) => x.start - y.start)) {
      if (f.end > r.st.title || !/^(Fetch|XHR)$/.test(f.type || '')) continue;
      let p = decodeURIComponent(new URL(f.url).pathname).replace(/^\//, '');
      if (!/^(data|assets)\//.test(p) || /(^|\/)(first|cities)\.json$/.test(p) || /\/hero\//.test(p)) continue; // (a hero level comes after the title, by its own queue)
      p = p.replace(/H_Kagami_[WM]\.glb$/, 'H_Kagami_{player}.glb');
      if (!seen.has(p)) { seen.add(p); list.push(p); }
    }
    let F = { note: 'The files a load asks for before its title, a list for each tier, in the order it asks: index.html asks for them at once (docs/PERFORMANCE.md "The first load: the network and the set-up side by side"). Written by tools/first_load.js --write; tools/first_check.py fails on a file that is not there.', sets: {} };
    try { F = Object.assign(F, JSON.parse(fs.readFileSync(file, 'utf8'))); } catch (e) { /* a new list */ }
    F.sets[key] = list;
    fs.writeFileSync(file, JSON.stringify(F, null, 1) + '\n');
    console.log(`wrote ${list.length} files for ${key} to ${path.relative(path.join(__dirname, '..'), file)}`);
  }
  // what the page asked for ahead and never used (index.html's preload; the list is stale when this is not 0)
  for (const r of runs) if (r.pre && r.pre.wasted) console.log(`preload: ${r.pre.wasted} of ${r.pre.asked} files asked for ahead were never used: write the list again (--write)`);
  await b.close();
})();
