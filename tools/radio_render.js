// Renders the car radio (docs/SOUND.md "The radio"): every station's songs, each with the station's ident before it,
// from tools/radio_synth.js, to web/assets/radio/<station>-<n>.mp3, and the list the page reads
// (web/assets/radio/stations.json: each station's songs, their lengths, where the ident ends). Each file is brought to
// one loudness (EBU R128's two passes in ffmpeg's loudnorm: LUFS below, true peak under -1.5 dBTP), so that a turn of
// the dial changes the music and not the level: on an iPhone a page cannot set a media element's volume, and the level
// in the file is the level heard.
//   node tools/radio_render.js            (all; needs ffmpeg with libmp3lame; four songs at a time)
//   node tools/radio_render.js kissa      (one station)
//   WAV=dir node tools/radio_render.js    (also keeps each render as a WAV there, to listen to)
'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const S = require('./radio_synth');

const OUT = path.join(__dirname, '..', 'web', 'assets', 'radio');
const LUFS = -18, TP = -1.5, KBPS = 96;

function wav(L, R, rate) {
  const n = L.length, pcm = Buffer.alloc(n * 4), head = Buffer.alloc(44);
  for (let i = 0; i < n; i++) { pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), i * 4); pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), i * 4 + 2); }
  head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}
// two passes of loudnorm: measure, then bring it to LUFS by one gain (linear: no compression of its own)
function encode(src, dst) {
  const m = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', src, '-af', `loudnorm=I=${LUFS}:TP=${TP}:LRA=11:print_format=json`, '-f', 'null', '-']).stderr.toString(); // (loudnorm reports on stderr)
  const j = JSON.parse(m.slice(m.lastIndexOf('{'), m.lastIndexOf('}') + 1));
  const af = `loudnorm=I=${LUFS}:TP=${TP}:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true,aresample=44100`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-af', af, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', `${KBPS}k`, '-cutoff', '15000', dst]);
  return { lufs: +j.input_i, tp: +j.input_tp };
}

if (!isMainThread) {
  const { id, i } = workerData, r = S.render(id, i), tmp = path.join(os.tmpdir(), `radio-${id}-${i}-${process.pid}.wav`);
  fs.writeFileSync(tmp, wav(r.L, r.R, S.SR));
  const file = `${id}-${i + 1}.mp3`, m = encode(tmp, path.join(OUT, file));
  if (process.env.WAV) fs.copyFileSync(tmp, path.join(process.env.WAV, `${id}-${i + 1}.wav`));
  fs.unlinkSync(tmp);
  parentPort.postMessage({ id, i, file, seconds: +r.seconds.toFixed(3), ident: +r.ident.toFixed(3), measured: m, sound: S.describe(r.L, r.R, r.ident) });
} else {
  (async () => {
    fs.mkdirSync(OUT, { recursive: true });
    const only = process.argv[2], jobs = [];
    for (const st of S.STATIONS) if (!only || st.id === only) st.songs.forEach((s, i) => jobs.push({ id: st.id, i }));
    const done = [], t0 = Date.now(), N = Math.max(1, Math.min(4, os.cpus().length));
    let k = 0;
    await Promise.all(Array.from({ length: N }, async () => {
      while (k < jobs.length) {
        const job = jobs[k++];
        const r = await new Promise((ok, no) => { const w = new Worker(__filename, { workerData: job }); w.on('message', ok); w.on('error', no); });
        done.push(r);
        const kb = Math.round(fs.statSync(path.join(OUT, r.file)).size / 1024);
        console.log(`${r.file}: ${r.seconds.toFixed(1)} s (ident ${r.ident.toFixed(2)} s), rendered at ${r.measured.lufs.toFixed(1)} LUFS, ${kb} kB`);
      }
    }));
    // the list the page reads: kept for the stations not rendered this time
    const listFile = path.join(OUT, 'stations.json'), old = fs.existsSync(listFile) ? JSON.parse(fs.readFileSync(listFile, 'utf8')) : { stations: [] };
    const stations = S.STATIONS.map(st => {
      const mine = done.filter(d => d.id === st.id).sort((a, b) => a.i - b.i);
      if (!mine.length) return old.stations.find(o => o.id === st.id);
      return { id: st.id, freq: st.freq, colour: st.colour, songs: mine.map(d => ({ file: d.file, seconds: d.seconds, ident: d.ident, title: st.songs[d.i].title, by: st.songs[d.i].by, sound: d.sound })) };
    }).filter(Boolean);
    const synth = require('crypto').createHash('sha1').update(fs.readFileSync(path.join(__dirname, 'radio_synth.js'))).digest('hex').slice(0, 12); // (tools/radio_files.js: rendered from the synthesiser as it is)
    fs.writeFileSync(listFile, JSON.stringify({ synth, lufs: LUFS, kbps: KBPS, stations }, null, 1) + '\n');
    const total = stations.reduce((a, s) => a + s.songs.reduce((b, x) => b + fs.statSync(path.join(OUT, x.file)).size, 0), 0);
    console.log(`${path.relative(process.cwd(), listFile)}: ${stations.length} stations, ${stations.reduce((a, s) => a + s.songs.length, 0)} songs, ${(total / 1048576).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  })();
}
