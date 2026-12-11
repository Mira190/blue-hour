// The karaoke box's songs (web/assets/pastimes/songs.json, rendered by web/game/music.js song(); docs/PASTIMES.md),
// rendered in a browser as the box renders them, and held to:
//   - every song renders, the length its bars give, with no sample past 0.9 (the box plays it at the music's level) and
//     a level a person hears (an RMS over the sung part of at least 0.02);
//   - the guide voice's notes are where the lyrics say: the energy in the voice's band rises within 60 ms of each
//     line's first note (the lyrics on the screen and the marks to keep time by are read from the same clock);
//   - each segment's note lies in the song (pitch 0 to 15 over its root, beats inside its two bars, none overlapping
//     the next), and every song's lines have a translation in each language (dyn.karaoke.<id>.<n> in web/i18n).
//   node tools/song_check.js        (serves nothing: needs web/ served on PORT, 8800)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const fail = m => { console.log('FAIL', m); process.exitCode = 1; };
const ok = m => console.log('ok  ', m);
(async () => {
  const root = path.join(__dirname, '..');
  const S = JSON.parse(fs.readFileSync(path.join(root, 'web/assets/pastimes/songs.json'), 'utf8')).songs;
  const langs = ['en', 'zh', 'ja'].map(l => JSON.parse(fs.readFileSync(path.join(root, `web/i18n/${l}.json`), 'utf8')));
  for (const s of S) {
    s.lines.forEach((l, i) => {
      let end = 0;
      for (const [w, b, n, p] of l.segs) {
        if (!w || p < 0 || p > 15 || b < 0 || b + n > 8.001 || b < end - 1e-6) fail(`${s.id} line ${i + 1}: the segment "${w}" (${b}, ${n}, ${p}) lies outside its line or over the one before`);
        end = b + n;
      }
      for (const [k, L] of langs.entries()) if (!L[`dyn.karaoke.${s.id}.${i}`]) fail(`${s.id} line ${i + 1} has no translation in ${['en', 'zh', 'ja'][k]}`);
    });
    for (const [k, L] of langs.entries()) if (!L[`dyn.karaoke.${s.id}`]) fail(`${s.id} has no title in ${['en', 'zh', 'ja'][k]}`);
  }
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage();
  p.on('pageerror', e => fail('page error: ' + e));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/assets/pastimes/songs.json`);
  await p.addScriptTag({ url: '/game/music.js' });
  await p.addScriptTag({ url: '/game/karaoke.js' });
  const out = await p.evaluate(async () => {
    const res = [];
    const doc = await (await fetch('/assets/pastimes/songs.json')).json();
    for (const s of doc.songs) {
      const S = OEKaraoke.score(s), t0 = performance.now();
      const buf = await OEMusic.song(S, 22050);
      const ms = performance.now() - t0, d = buf.getChannelData(0), r = buf.sampleRate;
      let peak = 0, sum = 0, n = 0;
      const a = Math.floor(OEMusic.beatTime(S, s.intro.length * 4) * r), z = Math.floor(OEMusic.beatTime(S, (S.bars - s.outro.length) * 4) * r);
      for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; if (i >= a && i < z) { sum += d[i] * d[i]; n++; } }
      // the voice's onsets: the guide voice rendered alone, its level in 10 ms windows; each line's first note must rise
      // out of the quiet before it within 60 ms of where the lyric puts it
      const solo = (await OEMusic.song(Object.assign({}, S, { solo: 'lead' }), 22050)).getChannelData(0);
      const W = Math.floor(r * 0.01), env = [];
      for (let i = 0, acc = 0; i < solo.length; i++) { acc += solo[i] * solo[i]; if ((i + 1) % W === 0) { env.push(Math.sqrt(acc / W)); acc = 0; } }
      const peakE = Array.from(env).reduce((m, v) => Math.max(m, v), -Infinity), lines = OEKaraoke.lines(s).map(L => L.notes[0].t);
      // (only the lines whose first note comes out of a rest: one sung straight after the last runs into its release)
      const late = lines.map(t => { const k = Math.round(t * 22050 / W); if (Array.from(env.slice(k - 22, k - 6)).reduce((m, v) => Math.max(m, v), -Infinity) > peakE * 0.05) return null; for (let j = k - 8; j < k + 10; j++) if (env[j] > peakE * 0.03 && env[j - 1] <= peakE * 0.03) return Math.round((j - k) * W / 22.05); return 999; }).filter(x => x != null);
      res.push({ id: s.id, seconds: +(d.length / r).toFixed(1), want: +(OEMusic.beatTime(S, S.bars * 4) + 3.5).toFixed(1), peak: +peak.toFixed(3), rms: +Math.sqrt(sum / n).toFixed(4), ms: Math.round(ms), late });
    }
    return res;
  });
  for (const s of out) {
    if (Math.abs(s.seconds - s.want) > 0.1) fail(`${s.id}: ${s.seconds} s rendered, ${s.want} s wanted`);
    if (!(s.peak < 0.9)) fail(`${s.id}: a sample at ${s.peak}`);
    if (!(s.rms > 0.02)) fail(`${s.id}: too quiet to hear (RMS ${s.rms})`);
    const bad = s.late.filter(x => Math.abs(x) > 60);
    if (bad.length || s.late.length < 3) fail(`${s.id}: a line's first note is not where its lyric is (ms off: ${s.late.join(', ')})`);
    else ok(`${s.id}: ${s.seconds} s in ${s.ms} ms, peak ${s.peak}, RMS ${s.rms}, each line's voice within 60 ms of its lyric (${s.late.join(', ')} ms)`);
  }
  await b.close();
})();
