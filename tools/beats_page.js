// The page two beats are judged from (docs/score/beats.html): the first picture the player takes, which stops the world,
// with the bar line struck and without it; and the last card's look into that picture, with the coda laid to it.
//   NODE_PATH=$(npm root -g) node tools/beats_page.js      (needs ffmpeg; docs/score/index.html first: its style is this one's)
// The first is the page's own sound (audio.js, music.js) on an offline context: frame 1's cue from its third bar, the
// shutter 10.6 s in, the Stop, and nothing till the end.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const { CLOCK } = require('./offline_clock');
const fs = require('fs'), os = require('os'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'docs/score'), LIFT = 12, SR = 44100, LEN = 17, AT = 10.6;
(async () => {
  const b = await chromium.launch();
  await Promise.all([['before', false], ['after', true]].map(async ([name, struck]) => {
    const p = await b.newPage(); p.on('pageerror', e => console.log('FAIL', String(e)));
    await p.route('https://sound.test/**', r => r.fulfill({ contentType: 'text/html', body: '<html><body></body></html>' })); await p.goto('https://sound.test/');
    await p.addScriptTag({ content: `Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => 5 }); window.__t = 0; { let s = 11; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
      window.AudioContext = class extends OfflineAudioContext { constructor() { super(2, ${SR * LEN}, ${SR}); window.__ctx = this; } get currentTime() { return window.__t; } };
      window.setInterval = f => { window.__tick = f; return 1; };` });
    await p.addScriptTag({ content: CLOCK }); for (const f of ['audio', 'music']) await p.addScriptTag({ path: path.join(ROOT, `web/game/${f}.js`) });
    const r = await p.evaluate(async ([struck, LEN, AT]) => {
      const A = OEAudio; A.start(); await A.ready; const clock = window.__clock(window.__ctx), ticks = new Set(); let done = false;
      const m = OEMusic.create({ persist: false, volume: 0.6 }); const was = window.__tick; m.set({ theme: 0 }); m.start(A.ctx, A.musicBus()); const tick = window.__tick !== was ? window.__tick : null;
      for (let t = 0; t < LEN - 0.1; t += 0.05) { await clock.to(t); if (tick) tick(); if (!done && t >= AT) { done = true; A.sfx('shutter'); if (struck) m.sting('release'); A.hush(true); A.sfx('stop'); A.held(true); m.set({ held: true }); } }
      const buf = await clock.end(), n = buf.length, f = new Float32Array(n * 2); for (let c = 0; c < 2; c++) { const a = buf.getChannelData(c); for (let i = 0; i < n; i++) f[2 * i + c] = a[i]; }
      const u = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s);
    }, [struck, LEN, AT]);
    const pcm = path.join(os.tmpdir(), `beat-${name}.f32`); fs.writeFileSync(pcm, Buffer.from(r, 'base64'));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-ss', '4', '-i', pcm, '-af', `volume=${LIFT}dB,alimiter=limit=0.9:level=disabled,afade=t=in:d=0.4`, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '96k', path.join(OUT, `release-${name}.mp3`)]);
    if (process.env.KEEP) fs.copyFileSync(pcm, path.join(process.env.KEEP, `release-${name}.f32`)); fs.unlinkSync(pcm); await p.close();
  }));
  await b.close();
  // (the picture, cut from the still of it in the player's album: docs/images/first-minute)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(ROOT, 'docs/images/first-minute/first-photograph-phone.jpg'), '-vf', 'crop=178:120:963:197,scale=712:480:flags=lanczos', path.join(OUT, 'first-picture.jpg')]);
  const css = /<style>([\s\S]*?)<\/style>/.exec(fs.readFileSync(path.join(OUT, 'index.html'), 'utf8'))[1], look = /animation:\s*g-story-look ([\d.]+)s ([\d.]+)s ([^;]*?) both/.exec(fs.readFileSync(path.join(ROOT, 'web/game/story.css'), 'utf8'));
  fs.writeFileSync(path.join(OUT, 'beats.html'), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blue Hour: two beats</title>
<style>${css}
.look{overflow:hidden;max-width:520px;aspect-ratio:178/120;background:#111;margin:0 0 12px}.look img{width:100%;display:block;transform-origin:34% 62%}
.look.on img{animation:look ${look[1]}s ${look[2]}s ${look[3]} both}@keyframes look{from{transform:scale(1)}to{transform:scale(2.6)}}
button{font:inherit;color:var(--bg);background:var(--amber);border:0;border-radius:4px;padding:10px 18px;min-height:44px;cursor:pointer}
</style><main><h1>Two beats</h1>
<section><h2>The first picture stops the world</h2><p class="hear">Frame 1's cue has two notes of the tune, and stops before the bar line. Your first release strikes that bar line: one low, open sound with the shutter, which goes out as time does. It does not give away the next note.</p>
<div class="two"><figure><figcaption><b>Without it</b></figcaption><audio controls preload="none" src="release-before.mp3"></audio></figure><figure><figcaption><b>With it</b></figcaption><audio controls preload="none" src="release-after.mp3"></audio></figure></div></section>
<section><h2>The last card looks into that picture</h2><p class="hear">The coda begins with the look, and the lens comes to rest on the old woman on the last note of its first phrase, ${(+look[1] + +look[2]).toFixed(1)} seconds in. If you come to the picture later, as on a phone, the lens waits a little so that it still rests on the music.</p>
<div class="look" id="look"><img alt="The kerb across the road at 17:14, the crowd on it" src="first-picture.jpg"></div><button type="button" id="go">Play the look</button><audio id="coda" preload="auto" src="../../web/assets/story/late/coda.mp3"></audio></section>
<p>The picture here is a small one, cut from a still, and stands in for the player's own. The first pair is ${LIFT} dB louder than in the game.</p>
</main><script>
const L = document.getElementById('look'), C = document.getElementById('coda');
document.getElementById('go').onclick = () => { L.classList.remove('on'); void L.offsetWidth; C.currentTime = 0; C.play().then(() => L.classList.add('on')); };
document.addEventListener('play', e => { for (const a of document.querySelectorAll('audio')) if (a !== e.target) a.pause(); }, true);
</script></html>
`);
  console.log('docs/score/beats.html');
})();
