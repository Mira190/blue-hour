// A desktop that died loads a tier lighter (web/quality.js tier, December 2026). A phone's set has gone a level lighter
// after each death since issue 443; a desktop's tier did not, and an 8 GB M2 died twice on the same title. The memory a
// browser reports is capped at 8 GB, so the deaths are the signal. No browser: quality.js is run on a modelled device
// (a desktop GPU that would take high, a phone) with the map's death note in its storage. Checked:
//   - a desktop with no death takes high; one death on this map, medium; two or more, low;
//   - a death fourteen days old counts no more; another map's death does not count here;
//   - a tier the visitor chose is theirs whatever the deaths; a phone's tier is untouched (its level carries its deaths).
//   node tools/quality_unit.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const file = path.join(__dirname, '..', 'web', 'quality.js');
let fails = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails++; };
// a WebGL 2 context as a desktop's GPU answers the probe: big textures, four samples, half-float targets complete
function gl(renderer) {
  const g = {
    MAX_TEXTURE_SIZE: 1, MAX_SAMPLES: 2, RENDERER: 3, FRAMEBUFFER: 4, FRAMEBUFFER_COMPLETE: 5, TEXTURE_2D: 6, RENDERBUFFER: 7, COLOR_ATTACHMENT0: 8, RGBA16F: 9, RGBA: 10, HALF_FLOAT: 11,
    getParameter: k => (k === 1 ? 16384 : k === 2 ? 8 : k === 'UNMASKED' ? renderer : renderer),
    getExtension: n => (n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 'UNMASKED' } : n === 'WEBGL_lose_context' ? { loseContext() {} } : {}),
    getSupportedExtensions: () => ['KHR_parallel_shader_compile', 'EXT_color_buffer_float'],
    getError: () => 0, createFramebuffer: () => ({}), bindFramebuffer() {}, deleteFramebuffer() {}, checkFramebufferStatus: () => 5,
    createTexture: () => ({}), bindTexture() {}, texImage2D() {}, framebufferTexture2D() {}, deleteTexture() {},
    createRenderbuffer: () => ({}), bindRenderbuffer() {}, renderbufferStorageMultisample() {}, framebufferRenderbuffer() {}, deleteRenderbuffer() {},
  };
  return g;
}
function load({ store = {}, phone = false, hash = '#play-shibuya' } = {}) {
  const S = Object.assign({}, store);
  const window = { devicePixelRatio: phone ? 3 : 2 };
  const ctx = { window, navigator: { webdriver: false, deviceMemory: 8, hardwareConcurrency: 8, maxTouchPoints: phone ? 5 : 0, userAgent: phone ? 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131 Mobile' : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131' },
    location: { search: '', hash }, localStorage: { getItem: k => (k in S ? S[k] : null), setItem: (k, v) => { S[k] = String(v); }, removeItem: k => { delete S[k]; }, key: () => null, length: 0 },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { createElement: () => ({ getContext: () => gl('NVIDIA GeForce RTX 3070') }), documentElement: { dataset: {} }, hidden: false },
    matchMedia: q => ({ matches: phone && /coarse/.test(q) }), innerWidth: phone ? 390 : 1440, innerHeight: phone ? 844 : 900, screen: { width: phone ? 390 : 1440, height: phone ? 844 : 900 }, console, Math, Date, JSON };
  ctx.globalThis = ctx; ctx.self = ctx;
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx);
  return window.OEQuality;
}
const died = (n, daysAgo = 1) => JSON.stringify({ n, t: Date.now() - daysAgo * 864e5, ready: true, lv: 1 });
const name = Q => Q.tier().name;
check(name(load()) === 'high', `a desktop with no death takes high (${name(load())})`);
check(name(load({ store: { 'bh-died-shibuya': died(1) } })) === 'medium', `one death on this map: medium (${name(load({ store: { 'bh-died-shibuya': died(1) } }))})`);
check(name(load({ store: { 'bh-died-shibuya': died(2) } })) === 'low', `two deaths: low (${name(load({ store: { 'bh-died-shibuya': died(2) } }))})`);
check(name(load({ store: { 'bh-died-shibuya': died(5) } })) === 'low', `five: low, no lower (${name(load({ store: { 'bh-died-shibuya': died(5) } }))})`);
check(name(load({ store: { 'bh-died-shibuya': died(2, 15) } })) === 'high', `a death fifteen days old counts no more (${name(load({ store: { 'bh-died-shibuya': died(2, 15) } }))})`);
check(name(load({ store: { 'bh-died-tokyo': died(2) } })) === 'high', `another map's death does not count here (${name(load({ store: { 'bh-died-tokyo': died(2) } }))})`);
check(name(load({ store: { 'bh-died-shibuya': died(2), 'bh-quality': 'high' } })) === 'high', 'a tier the visitor chose is theirs');
const ph = load({ phone: true, store: { 'bh-died-shibuya': died(1) } });
check(name(ph) === 'low', `a phone's tier stays low, its level carrying the death (${name(ph)}, level ${ph.level('shibuya')})`);
// OEQuality.tier() is an object ({ name, auto, settings, ... }): a script that asks it whether it is a tier's name is never
// answered yes. farland.js asked it whether it was 'low', and every phone fetched, decoded and sent the far land's 2.5
// megapixel photograph it meant to leave out, the last link of a chain the build waited on (tools/title_path.js, December
// 2026). Its name is tier().name; a small device is city().small.
{
  const W = path.join(__dirname, '..', 'web'), bad = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!/^(vendor|data|assets)$/.test(e.name)) walk(f); } else if (e.name.endsWith('.js')) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (/\btier\(\)\s*[!=]==?\s*['"`]|['"`]\s*[!=]==?\s*(?:window\.)?OEQuality\.tier\(\)/.test(l)) bad.push(`${path.relative(W, f)}:${i + 1}`); }); } } };
  walk(W);
  check(!bad.length, bad.length ? `OEQuality.tier() is an object, not a tier's name: compared with a string at ${bad.join(', ')} (tier().name, or city().small)` : 'no script asks OEQuality.tier(), an object, whether it is a tier\'s name');
}
console.log(fails ? `FAIL: ${fails}` : 'PASS');
process.exit(fails ? 1 : 0);
