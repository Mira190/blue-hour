// No page of ours but a published one a person opened sends to the project's telemetry endpoint (web/telemetry.js).
// ?telemetry=debug went on to send, and the checks' pages, their deliberately lost WebGL contexts among them, were 70 %
// of the players' data for a month (docs/LEARNING.md, "Players as the outer signal"; docs/LESSONS.md L27). Here
// web/telemetry.js runs without a browser, every request it makes is caught, and a batch is tracked and flushed from:
//   - this machine's checkout (localhost, 127.0.0.1) with and without ?telemetry=debug, automated or not;
//   - a published host in an automated browser, and with ?telemetry=debug;
//   - a published host opened by a person: it must send (else the test would pass on code that sends nothing);
//   - localhost with ?telemetry=<a url of its own>: it sends there, never to the project's endpoint (a harness's sink).
//   node tools/telemetry_local_unit.js        (tools/check.sh runs it with the static checks)
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'web', 'telemetry.js'), 'utf8');
const ENDPOINT = (src.match(/endpoint:\s*'([^']+)'/) || [])[1];
let fails = 0;
const check = (name, ok, got) => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${got}`}`); };
if (!ENDPOINT) { console.log('FAIL: no endpoint in web/telemetry.js CONFIG'); process.exit(1); }

// a permissive stand-in for whatever the page touches that this test does not care about
const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : any()), apply: () => any(), construct: () => any() });
function run({ host, search = '', webdriver = false }) {
  const sent = [];
  const store = new Map();
  const ls = { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  const listeners = {};
  const win = {};
  const ctx = {
    window: win, self: win, globalThis: win,
    location: { search, hostname: host.split(':')[0], host, origin: `https://${host}`, pathname: '/', hash: '', href: `https://${host}/${search}` },
    navigator: { webdriver, doNotTrack: null, userAgent: 'Mozilla/5.0', language: 'en', languages: ['en'], hardwareConcurrency: 8, maxTouchPoints: 0,
      sendBeacon: (u, b) => { sent.push(u); return true; } },
    fetch: u => { sent.push(String(u)); return Promise.resolve({ ok: true, json: () => ({}) }); },
    localStorage: ls, sessionStorage: ls, document: any(), screen: { width: 1440, height: 900 }, innerWidth: 1440, innerHeight: 900,
    performance: Object.assign(any(), { now: () => 0, getEntriesByType: () => [], getEntriesByName: () => [] }),
    addEventListener: (t, f) => { (listeners[t] = listeners[t] || []).push(f); }, removeEventListener() {},
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0,
    PerformanceObserver: function () { return { observe() {}, disconnect() {} }; }, MutationObserver: function () { return { observe() {}, disconnect() {} }; },
    Blob: function (parts) { this.parts = parts; }, URLSearchParams, URL, Math, JSON, Date, Promise, Map, Set, Object, Array, Number, String, RegExp, Error, console: { info() {}, log() {}, warn() {}, error() {} },
    crypto: { getRandomValues: a => a },
  };
  Object.assign(win, ctx);
  // (a global the page touches that this test does not model is given a stand-in, as the script asks for it)
  for (let tries = 0; ; tries++) {
    const c = Object.assign({}, ctx);
    vm.createContext(c);
    try { vm.runInContext(src, c); Object.assign(ctx, c); win.OETelemetry = c.window.OETelemetry; break; } catch (e) {
      const m = /^ReferenceError: (\w+) is not defined/.exec(String(e));
      if (!m || tries > 40) return { err: String(e).slice(0, 160), sent };
      ctx[m[1]] = win[m[1]] = any();
    }
  }
  const T = win.OETelemetry;
  if (!T) return { err: 'no OETelemetry', sent };
  try { for (let i = 0; i < 25; i++) T.track('probe', { i }); if (T.flush) T.flush(); } catch (e) { return { err: String(e).slice(0, 160), sent }; }
  for (const f of listeners.pagehide || []) try { f({}); } catch (e) { /* the page's own handlers */ }
  return { sent };
}
const toProject = r => r.sent.filter(u => u === ENDPOINT).length;
const cases = [
  ['localhost', { host: 'localhost:8870' }],
  ['localhost, ?telemetry=debug', { host: 'localhost:8870', search: '?telemetry=debug' }],
  ['localhost, automated, ?telemetry=debug', { host: 'localhost:8870', search: '?telemetry=debug', webdriver: true }],
  ['127.0.0.1, ?telemetry=debug', { host: '127.0.0.1:8856', search: '?telemetry=debug' }],
  ['a published host, automated', { host: 'blue-hour.example', webdriver: true }],
  ['a published host, ?telemetry=debug', { host: 'blue-hour.example', search: '?telemetry=debug' }],
  ['a published host, automated, ?telemetry=on', { host: 'blue-hour.example', search: '?telemetry=on', webdriver: true }],
];
for (const [name, c] of cases) {
  const r = run(c);
  check(`${name}: nothing to the project's endpoint`, !r.err && toProject(r) === 0, r.err || `${toProject(r)} requests to ${ENDPOINT}`);
}
{ // the control: a person on the published page is heard
  const r = run({ host: 'blue-hour.example' });
  check('a published host opened by a person sends to the project\'s endpoint', !r.err && toProject(r) > 0, r.err || `${r.sent.length} requests, none to ${ENDPOINT}`);
}
{ // a harness's own sink on this machine
  const sink = 'http://localhost:8870/telemetry-sink';
  const r = run({ host: 'localhost:8870', search: `?telemetry=${encodeURIComponent(sink)}`, webdriver: true });
  check('localhost with ?telemetry=<its own sink> sends there and not to the project', !r.err && r.sent.includes(sink) && toProject(r) === 0, r.err || JSON.stringify(r.sent));
}
console.log(fails ? `FAIL telemetry_local: ${fails} cases` : 'ok   telemetry_local: only a published page a person opened reaches the project\'s endpoint');
process.exit(fails ? 1 : 0);
