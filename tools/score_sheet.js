// The score set down: every cue the story plays, rendered as the game asks for it, and measured (docs/SOUND.md "The
// score", the table there is this one's). For each: how long it is, its tempo and key, its loudness as a player hears it
// (integrated, the loudest 400 ms and the true peak by EBU R128, ffmpeg's ebur128, at the level the mix gives the
// score) and the seconds of it that are silence; and the files the page plays, each with its download.
//   NODE_PATH=$(npm root -g) node tools/score_sheet.js [out-dir]      (needs ffmpeg; under a minute)
//   REF=<commit>   the score as it was at that commit
//   MP3=1          an mp3 of each in out-dir as well as its line in out-dir/sheet.json (tools/score_page.js reads both)
const { chromium } = require('playwright');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ROOT = path.join(__dirname, '..'), RATE = 44100, HEARD = 0.6 * 0.55 * (process.env.LOUD || 2.82); // (the score's own volume, and the mix's: audio.js main)
// what story.js frame(i) asks of the score, and the sting each beat plays
const FRAMES = [['1-job', 0], ['2-pitch', 1], ['3-police-box', 2], ['4-roof', 3], ['5-brother', 4], ['6-his-kerb', 5], ['7-rain', 6]]
  .map(([name, i]) => [name, { palette: 'bluehour', slot: i < 3 ? 'evening' : 'night', hour: 17.3 + i * 0.55, rain: i === 6 ? 0.8 : 0, mode: i === 3 ? 'heli' : 'foot', theme: i }]);
const STINGS = [['note', 2], ['turn', 3], ['doubt', 2], ['title', 0], ['meet', 6], ['found', 6]];
const SECONDS = +(process.env.SECONDS || 96);

function measure(wav) {
  const e = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', wav, '-af', 'ebur128=peak=true:framelog=verbose,silencedetect=n=-62dB:d=1.5', '-f', 'null', '-'], { maxBuffer: 1 << 28 }).stderr.toString();
  const tail = e.slice(e.lastIndexOf('Summary:')), num = re => { const m = re.exec(tail); return m ? +m[1] : null; };
  let silent = 0; for (const m of e.matchAll(/silence_duration: ([\d.]+)/g)) silent += +m[1];
  return { lufs: num(/I:\s+(-?[\d.]+) LUFS/), tp: num(/Peak:\s+(-?[\d.]+|-inf) dBFS/), silent: +silent.toFixed(1) };
}
function write(file, pcm) {
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(RATE, 24); h.writeUInt32LE(RATE * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, pcm]));
}
(async () => {
  const out = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'score-sheet-')); fs.mkdirSync(out, { recursive: true });
  const code = process.env.REF ? execFileSync('git', ['-C', ROOT, 'show', `${process.env.REF}:web/game/music.js`], { maxBuffer: 1 << 26 }).toString() : fs.readFileSync(path.join(ROOT, 'web/game/music.js'), 'utf8');
  const jobs = FRAMES.map(([n, s]) => [n, s, SECONDS]).concat(STINGS.map(([k, theme]) => [`sting-${k}`, [{ at: 0, palette: 'bluehour', slot: 'evening', theme, held: true, stings: [[1, k]] }], 13]));
  const b = await chromium.launch(), rows = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    const p = await b.newPage(); await p.addScriptTag({ content: code });
    while (jobs.length) {
      const [name, state, secs] = jobs.shift();
      const r = await p.evaluate(async ([state, secs, rate, k]) => {
        const buf = await window.OEMusic.bounce(secs, state, rate), n = buf.length, f = new Float32Array(n * 2);
        for (let c = 0; c < 2; c++) { const a = buf.getChannelData(c); for (let i = 0; i < n; i++) f[2 * i + c] = a[i] * k; }
        const u = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
        return { b64: btoa(s), what: window.OEMusic.describe(Array.isArray(state) ? state[0] : state) };
      }, [state, secs, RATE, HEARD]);
      const wav = path.join(out, `${name}.wav`); write(wav, Buffer.from(r.b64, 'base64'));
      rows.push(Object.assign({ name, seconds: secs, what: r.what }, measure(wav)));
      if (process.env.MP3) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '64k', '-cutoff', '9000', path.join(out, `${name}.mp3`)]);
      fs.unlinkSync(wav);
    }
  }));
  await b.close();
  const late = path.join(ROOT, 'web/assets/story/late');
  if (!process.env.REF) for (const f of fs.readdirSync(late).filter(f => f.endsWith('.mp3'))) {
    const d = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(late, f)]).toString();
    rows.push(Object.assign({ name: f, seconds: +d.toFixed(1), what: `${Math.round(fs.statSync(path.join(late, f)).size / 1024)} kB` }, measure(path.join(late, f))));
  }
  rows.sort((x, y) => x.name.localeCompare(y.name));
  for (const r of rows) console.log(`${r.name.padEnd(22)} ${String(r.seconds).padStart(6)} s  ${String(r.lufs).padStart(6)} LUFS  peak ${String(r.tp).padStart(6)} dBTP  silent ${String(r.silent).padStart(5)} s  ${r.what}`);
  fs.writeFileSync(path.join(out, 'sheet.json'), JSON.stringify(rows, null, 1) + '\n');
})().catch(e => { console.error(e); process.exit(1); });
