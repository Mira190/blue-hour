// The headroom of the mix (docs/SOUND.md "How loud the whole is"): every loud sound the game can make, at its fullest and
// nearest, rendered through audio.js as the page plays it, and the most of them that can fall together; fails on one whose
// true peak is over -1 dBTP. The whole is one gain with no limiter behind it, so this is what holds it.
//   NODE_PATH=$(npm root -g) node tools/loud_peaks.js      (half a minute; needs ffmpeg)
const { chromium } = require('playwright');
const { spawnSync } = require('child_process');
const { CLOCK } = require('./offline_clock');
const fs = require('fs'), os = require('os'), path = require('path');
const SR = 48000, TOP = -1;
const UNDER = `for (let t = 0; t < 4; t += 0.05) { await at(t); A.mix('deck', 0); A.place('viaduct'); A.trainAt(0, { near: 3 + Math.abs(t - 2) * 4, above: 6, v: 15, a: 0.6, len: 20, pan: 0, under: true }, 0.05); }`;
const CASES = {
  'a horn beside you': [2, `await at(0.2); A.honk(1, 1); A.horn();`],
  'thunder overhead': [6, `await at(0.2); A.thunder(200);`],
  'a crack': [2, `await at(0.2); A.crack();`],
  'a bicycle bell, a chime, a thump': [3, `await at(0.2); A.bikeBell(); A.thump(); A.chime();`],
  "a platform's melody and its doors": [9, `await at(0.2); A.melody(1, 0, 0); A.platformChime(1, 0); A.doorChime(1, 0); A.announce(1);`],
  'every walk call at once': [2, `await at(0.2); for (const k of ['piyo', 'piyopiyo', 'kakko', 'kakakko']) A.walkCall(k, 1, 0);`],
  'a train over your head': [4, UNDER],
  'a car skidding at speed': [4, `for (let t = 0; t < 4; t += 0.05) { await at(t); A.car(1, 1, 1); A.skid(1); A.wind(0.8, 0.8); }`],
  "the helicopter's cabin": [4, `for (let t = 0; t < 4; t += 0.05) { await at(t); A.mix('heli', 0); A.rotor(1); A.wind(1, 1); }`],
  'a storm, thunder, a horn and a train': [6, `await at(0.1); A.rain(1, false, true, 0); A.wind(1, 1); A.thunder(200); A.honk(1, 1); ${UNDER.replace("A.mix('deck', 0); A.place('viaduct');", '')}`],
  'the shutter, the bar line and the Stop': [4, `await at(0.2); A.sfx('shutter'); A.sfx('wind'); A.sfx('found'); A.hush(true); A.sfx('stop'); A.held(true);`],
  'the case settled: right, stamp, found, end': [6, `await at(0.2); for (const k of ['right', 'stamp', 'found', 'end']) A.sfx(k);`],
  'a line spoken': [2, `for (let k = 0; k < 16; k++) { await at(0.2 + k * 0.07); A.voice({ pitch: 150 }); A.sfx('key'); }`],
};
(async () => {
  const b = await chromium.launch(), fails = [], q = Object.entries(CASES), rows = [];
  await Promise.all(Array.from({ length: 3 }, async () => { while (q.length) {
    const [name, [secs, src]] = q.shift(), p = await b.newPage(); p.on('pageerror', e => fails.push(`${name}: ${String(e).slice(0, 120)}`));
    await p.route('https://sound.test/**', r => r.fulfill({ contentType: 'text/html', body: '<html><body></body></html>' })); await p.goto('https://sound.test/');
    await p.addScriptTag({ content: `Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }); window.__t = 0; { let s = 5; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
      window.AudioContext = class extends OfflineAudioContext { constructor() { super(2, ${SR * secs}, ${SR}); window.__ctx = this; } get currentTime() { return window.__t; } };` });
    await p.addScriptTag({ content: CLOCK }); await p.addScriptTag({ path: process.env.AUDIO_JS || path.join(__dirname, '../web/game/audio.js') });
    const r = await p.evaluate(async src => { const A = OEAudio; A.start(); await A.ready; const clock = window.__clock(window.__ctx); let err = '';
      try { await (0, eval)(`(async (A, at) => { ${src} })`)(A, t => clock.to(t)); } catch (e) { err = String(e); }
      const buf = await clock.end(), n = buf.length, f = new Float32Array(n * 2); for (let c = 0; c < 2; c++) { const a = buf.getChannelData(c); for (let i = 0; i < n; i++) f[2 * i + c] = a[i]; }
      const u = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return { b64: btoa(s), err }; }, src);
    if (r.err) fails.push(`${name}: ${r.err}`);
    const f = path.join(os.tmpdir(), `lp-${process.pid}-${rows.length}-${secs}-${name.length}.f32`); fs.writeFileSync(f, Buffer.from(r.b64, 'base64'));
    const e = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr.toString(); fs.unlinkSync(f);
    const tail = e.slice(e.lastIndexOf('Summary:')), tp = +(/Peak:\s+(-?[\d.]+)/.exec(tail) || [0, -99])[1]; rows.push([name, tp]);
    if (tp > TOP) fails.push(`${name}: true peak ${tp} dBTP, over ${TOP}`); if (tp < -70) fails.push(`${name}: nothing sounded`); await p.close();
  } }));
  await b.close(); rows.sort((a, c) => c[1] - a[1]); for (const [n, t] of rows) console.log(`${n.padEnd(46)} ${t} dBTP`);
  for (const f of fails) console.log('FAIL', f);
  console.log(fails.length ? `FAIL the mix's headroom (${fails.length})` : `PASS the loudest the game can be is ${rows[0][1]} dBTP (${rows[0][0]}), under ${TOP}`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('FAIL', String(e).slice(0, 300)); process.exit(1); });
