// The title's shader programs, written down for web/bank.js to link from the page's start (docs/PERFORMANCE.md "The title's
// programs, linked while the page downloads").
//   xvfb-run -a node tools/bank_record.js [low,medium,high] [--root web]    writes data/<map>/programs_<tier>.json under the root
//   xvfb-run -a node tools/bank_record.js check [low]                       records into a folder of its own and loads with it
// Recorded as a deploy is made (.github/workflows/pages.yml), from the scripts it sends, and never kept in the repository: a
// list in it would be out of date with the next change to any material.
// check: the page records its list as this machine's GPU, then loads again as an iPhone (Safari's name, sixteen texture units,
// no filtering of float textures) with it. The list has to be the title's (at most MISS_MAX, 3,
// never asked for), each program has to link, and half of them at least have to be ready as three.js asks.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');
const args = process.argv.slice(2), at = args.indexOf('--root'), root = path.resolve(at >= 0 ? args.splice(at, 2)[1] : path.join(__dirname, '..', 'web'));
const checking = args[0] === 'check', tiers = ((checking ? args[1] : args[0]) || (checking ? 'low' : 'low,medium,high')).split(',');
const MAP = 'shibuya', MISS_MAX = +(process.env.MISS_MAX || 3);
const extra = checking ? fs.mkdtempSync(path.join(os.tmpdir(), 'programs-')) : null; // (a check's list, served as if it lay in web/)
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((q, r) => {
  const rel = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'), own = extra && path.join(extra, path.basename(rel)), f = own && fs.existsSync(own) ? own : path.join(root, rel);
  if (!f.startsWith(root) && f !== own) { r.writeHead(403); r.end(); return; }
  fs.readFile(f, (e, body) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(body); });
});
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
async function load(b, port, tier, { query, iphone = false, net = false }) {
  const phone = tier === 'low';
  const ctx = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, ...(iphone ? { userAgent: IPHONE } : {}) } : { viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(({ tier, iphone }) => {
    window.OE_BANK_REC = [];
    try { localStorage.setItem('bh-quality', tier); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ }
    if (!iphone) return;
    const P = WebGL2RenderingContext.prototype, gp = P.getParameter, ge = P.getExtension, gs = P.getSupportedExtensions, no = ['OES_texture_float_linear', 'WEBGL_clip_cull_distance', 'EXT_disjoint_timer_query_webgl2'];
    P.getParameter = function (k) { return k === 0x8872 || k === 0x8B4C ? 16 : k === 0x8B4D ? 32 : gp.call(this, k); };
    P.getExtension = function (e) { return no.includes(e) ? null : ge.call(this, e); };
    P.getSupportedExtensions = function () { return gs.call(this).filter(e => !no.includes(e)); };
  }, { tier, iphone });
  const p = await ctx.newPage(), errors = [];
  p.on('console', m => { if (m.type() === 'error' && /WebGL|link|program|shader/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
  if (net) { const c = await ctx.newCDPSession(p); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 30e6 / 8, uploadThroughput: 5e6 / 8 }); } // (a city's 4G: what the bank links by is the time the packs take)
  await p.goto(`http://127.0.0.1:${port}/?${query}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && window.__game; }, null, { timeout: 600000, polling: 200 });
  const r = await p.evaluate(() => {
    const mark = k => { const m = performance.getEntriesByName(`oe:${k}`, 'mark')[0]; return m ? m.startTime : 0; }, M = { built: mark('built'), warm: mark('warm-programs'), frame: mark('frame') };
    return { M, n: OEBank.stats(), rec: window.OE_BANK_REC.filter(q => q[3] < M.frame) };
  });
  await ctx.close();
  return { ...r, errors };
}
// each source as the lines it is made of, and each line written once: 81 programs are 6.5 MB, and 1 MB so (0.12 gzipped)
function pack(rec) {
  const lines = new Map(), ids = s => s.split('\n').map(l => { if (!lines.has(l)) lines.set(l, lines.size); return lines.get(l); }), seen = new Set(), programs = [];
  for (const [v, f, a] of rec) { const k = `${a}\n${v}\n${f}`; if (!seen.has(k)) { seen.add(k); programs.push([ids(v), ids(f), a]); } }
  return { attrs: rec[0][4], lines: [...lines.keys()], programs };
}
(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  const port = server.address().port, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  let bad = 0;
  for (const tier of tiers) {
    const r = await load(b, port, tier, { query: 'programs=off' });
    if (r.rec.length < 20) { console.log(`FAIL ${tier}: ${r.rec.length} programs before the first frame: nothing recorded`); bad++; continue; }
    const D = pack(r.rec), text = JSON.stringify(D), out = path.join(extra || path.join(root, 'data', MAP), `programs_${tier}.json`);
    fs.writeFileSync(out, text);
    console.log(`${checking ? 'recorded' : 'ok  '} ${tier}: ${D.programs.length} programs of the title, ${(text.length / 1e6).toFixed(2)} MB (${Math.round(require('zlib').gzipSync(text).length / 1024)} KB gzipped)`);
    if (!checking) continue;
    const w = await load(b, port, tier, { query: `programs=1`, iphone: tier === 'low', net: true }), n = w.n, s = x => (x / 1000).toFixed(1);
    const why = [], other = n.listed - n.hit - n.late; // (listed, and never asked for)
    if (other > MISS_MAX) why.push(`${other} of ${n.listed} were never asked for: the title's programs are not the ones recorded`);
    if (n.hit < n.listed / 2) why.push(`${n.late} asked for before their turn`);
    if (w.errors.length) why.push(w.errors[0]);
    console.log(`${why.length ? 'FAIL' : 'ok  '} ${tier}${tier === 'low' ? ' as an iPhone' : ''}: ${n.hit} of ${n.listed} programs linked ahead and taken, ${n.late} asked for before their turn, ${other} never; the last linked at ${s(n.done_ms)} s, the game built at ${s(w.M.built)}, its programs ready ${s(w.M.warm - w.M.built)} s after it (${s(r.M.warm - r.M.built)} recording)${why.length ? `: ${why.join('; ')}` : ''}`);
    if (why.length) bad++;
  }
  await b.close(); server.close(); if (extra) fs.rmSync(extra, { recursive: true, force: true });
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL ${e && e.message}`); process.exit(1); });
