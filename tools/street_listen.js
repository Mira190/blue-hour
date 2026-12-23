// A kerb as it sounds at a red light and at a green, in its own time (docs/SOUND.md "What a red light sounds like").
// A software-drawn page runs its world at a fifth of the wall's pace, so a recording of it (tools/beds_listen.js) is a street
// slowed down. Here the walk's page is stepped a twelfth of a second at a time by a clock of its own, not drawn, and every
// sound the game asks audio.js for is written down with the world's time; then the list is played to audio.js on an
// offline context at the times it was asked (tools/offline_clock.js). `before` is the same list without what stands: the
// same street, the same cars, the same seconds.
//   NODE_PATH=$(npm root -g) xvfb-run -a node tools/street_listen.js <out-dir>      (PORT: a server of web/; WAS: the audio.js `before` is
//   played by, this one's otherwise; LOG: a log.json to play again)
// Writes red-before.wav, red-after.wav, green-before.wav, green-after.wav and notes.json: tools/street_page.js reads them.
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { CLOCK } = require('./offline_clock');
const fs = require('fs'), path = require('path');
const OUT = process.argv[2] || 'out/street', STEP = 1 / 12, MOST = 40, SR = 44100, AUDIO = path.join(__dirname, '../web/game/audio.js');
const ASKS = ['traffic', 'airBrake', 'walkCall', 'trainAt', 'announce', 'far', 'honk', 'platformChime', 'doorChime', 'melody', 'wind', 'step'];
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ headless: false, args: ['--autoplay-policy=no-user-gesture-required', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  let log = process.env.LOG ? JSON.parse(fs.readFileSync(process.env.LOG, 'utf8')) : null;
  if (!log) {
    const p = await b.newPage({ viewport: { width: 480, height: 300 }, deviceScaleFactor: 1 });
    p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 200)}`));
    await p.addInitScript(() => {
      try { localStorage.setItem('oe3d-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ }
      const raf = window.requestAnimationFrame.bind(window); let q = [], own = false;
      window.requestAnimationFrame = f => { if (!own) return raf(f); q.push(f); return q.length; };
      window.__own = () => { own = true; for (const G of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) if (G) for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) if (G.prototype[k]) G.prototype[k] = () => {}; };
      window.__turn = now => { const w = q; q = []; for (const f of w) f(now); return w.length; };
    });
    await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1&weather=clear#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 600000 });
    await startPlay(p, { asIs: true });
    log = await p.evaluate(async ([ASKS, STEP, MOST]) => {
      const g = window.__game, A = window.OEAudio, L = [];
      if (g.overture && g.overture() && g.overture().active && g.overture().skip) g.overture().skip();
      A.start(); if (A.ctx && A.ctx.state !== 'running') await A.ctx.resume();
      g.clock.scale = 1; g.clock.min = 17 * 60 + 30; g.clock.own = true; g.crowdAuto(true);
      const put = () => { const f = g.nav.floorAt(380, -1028, 400); Object.assign(g.player, { x: 380, y: -1028, z: f ? f.z : g.nav.terrain(380, -1028), speed: 0, vz: 0, ground: true }); };
      put(); for (let i = 0; i < 40; i++) g.advance(0.5);
      let t = 0, on = false, deep = null; const plain = v => JSON.parse(JSON.stringify(v === undefined ? null : v));
      const reach = A.reach; // (what stands between a train and the ear, as the city answers it: kept with the asking)
      for (const k of ASKS) if (A[k]) { const f = A[k]; A[k] = (...a) => { if (on) L.push([+t.toFixed(3), k, plain(a)]); return f(...a); }; }
      window.__own(); let now = performance.now() + 100; await new Promise(r => setTimeout(r, 400));
      const walk = () => !!(g.sound() || {}).walk, sig = []; let was = null, done = { on: 0, off: 0 }, since = 0, whole = false, n = 0;
      for (let i = 0; i < 24; i++) { put(); now += STEP * 1000; window.__turn(now); }
      on = true;
      while (t < 170 && n < 3000) {
        put(); now += STEP * 1000; const c0 = L.length; if (!window.__turn(now)) await new Promise(r => setTimeout(r, 5)); else { t += STEP; n++; }
        for (let i = c0; i < L.length; i++) if (L[i][1] === 'trainAt' && L[i][2][1]) { const s = L[i][2][1], R = reach(s.at, s.ear); L[i][3] = R ? [R.g, R.fc] : null; }
        const w = walk(); if (w !== was) { if (was !== null) { if (whole) done[was ? 'on' : 'off'] = Math.max(done[was ? 'on' : 'off'], t - since); whole = true; } sig.push([+t.toFixed(2), w]); was = w; since = t; }
        if (done.on > 12 && done.off > 12) break;
        if (n % 40 === 0) await new Promise(r => setTimeout(r, 0));
      }
      return { L, sig, t };
    }, [ASKS, STEP, MOST]);
    await p.close(); fs.writeFileSync(path.join(OUT, 'log.json'), JSON.stringify(log));
  }
  const n = {}; for (const [, k] of log.L) n[k] = (n[k] || 0) + 1;
  console.log(`${log.t.toFixed(0)} s of the world; the walk ${log.sig.map(([t, w]) => `${w ? 'on' : 'off'} at ${t}`).join(', ')}; asked: ${JSON.stringify(n)}`);
  const notes = {};
  await Promise.all([['red', false], ['green', true]].flatMap(([name, on]) => {
    const ch = [...log.sig, [log.t, null]]; let best = [0, 0]; for (let i = 0; i < ch.length - 1; i++) if (ch[i][1] === on && ch[i + 1][0] - ch[i][0] > best[1]) best = [ch[i][0], ch[i + 1][0] - ch[i][0]];
    const from = Math.max(0, best[0] - 1), len = Math.min(MOST, best[1] + 1.5);
    return [['before', true], ['after', false]].map(async ([v, old]) => {
      const p = await b.newPage(); p.on('pageerror', e => console.log('pageerror', String(e)));
      await p.route('https://sound.test/**', r => r.fulfill({ contentType: 'text/html', body: '<html><body></body></html>' })); await p.goto('https://sound.test/');
      // (as a touch screen hears it: the stereo pan, since the desktop's panner can stall an offline render)
      await p.addScriptTag({ content: `Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }); window.__t = 0;
        { let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
        window.AudioContext = class extends OfflineAudioContext { constructor() { super(2, ${Math.ceil(SR * (len + 2))}, ${SR}); window.__ctx = this; } get currentTime() { return window.__t; } };` });
      await p.addScriptTag({ content: CLOCK }); await p.addScriptTag({ path: old && process.env.WAS ? process.env.WAS : AUDIO });
      const r = await p.evaluate(async ({ L, from, len, old, STEP }) => {
        const A = window.OEAudio; A.start(); await A.ready; const clock = window.__clock(window.__ctx); let i = 0;
        while (i < L.length && L[i][0] < from - 2) i++;
        const t0 = from - 2;
        for (let t = 0; t < len + 2; t += STEP) {
          await clock.to(t);
          for (; i < L.length && L[i][0] < t0 + t + STEP / 2; i++) {
            const [, k, a, R] = L[i];
            if (old && k === 'airBrake') continue;
            if (k === 'traffic') { const T = (a[0] || []).map(o => (o && old ? (o.v > 1 ? Object.assign({}, o, { a: 0, n: 1 }) : null) : o)); A.traffic(T); continue; }
            if (k === 'trainAt' && a[1] && R) { delete a[1].at; delete a[1].pts; delete a[1].ear; a[1].near = Math.min(239, 240 - (240 - a[1].near) * Math.pow(Math.max(1e-4, R[0]), 1 / 2.2)); }
            A[k](...a);
          }
        }
        const buf = await clock.end(), a = buf.getChannelData(0), c = buf.getChannelData(1), i0 = 2 * buf.sampleRate, n = Math.floor(len * buf.sampleRate), f = new Float32Array(n * 2);
        for (let j = 0; j < n; j++) { f[2 * j] = a[i0 + j] || 0; f[2 * j + 1] = c[i0 + j] || 0; }
        const u = new Uint8Array(f.buffer); let s = ''; for (let j = 0; j < u.length; j += 32768) s += String.fromCharCode.apply(null, u.subarray(j, j + 32768)); return btoa(s);
      }, { L: log.L, from, len, old, STEP });
      const pcm = Buffer.from(r, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
      fs.writeFileSync(path.join(OUT, `${name}-${v}.wav`), Buffer.concat([h, pcm])); notes[`${name}-${v}`] = { seconds: +len.toFixed(1), from: +from.toFixed(1) }; await p.close();
    });
  }));
  fs.writeFileSync(path.join(OUT, 'notes.json'), JSON.stringify(notes)); console.log(JSON.stringify(notes));
  await b.close();
})().catch(e => { console.log('FAIL', String(e && e.stack || e).slice(0, 500)); process.exit(1); });
