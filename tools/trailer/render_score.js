// A shot list's score rendered to a wav (tools/trailer/score.js in a blank page's OfflineAudioContext): used by
// tools/trailer.js for the films and tools/trailer_short.js for their short cuts.
//   const { renderScore } = require('./trailer/render_score'); await renderScore(score, shots, total, 'out.wav');
// shots: [{id, t0, dur}], the cues' times named by them (score.js when()).
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

// The recorded instruments (docs/TRAILER.md, "The score's instruments"): the VSCO 2 Community Edition (CC0), fetched
// by tools/trailer/fetch_samples.sh into TRAILER_SAMPLES (~/.cache/blue-hour/VSCO-2-CE), not kept in the repository.
// For each part, one recording a note (the loudest layer), its pitch from its name: the library names a note an octave
// low (its A3 sounds at 440 Hz, measured), so midi = 12 * (octave + 2) + the pitch class. None there: the score is
// synthesised as before.
const SAMPLES = process.env.TRAILER_SAMPLES || path.join(require('os').homedir(), '.cache', 'blue-hour', 'VSCO-2-CE');
const PC = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const PARTS = [
  ['violin', 'Strings/Violin Section/susVib', /_([A-G]#?)(\d)_v(\d)/], ['viola', 'Strings/Viola Section/susvib', /_([A-G]#?)(\d)_v(\d)_/],
  ['cello', 'Strings/Cello Section/susvib', /susvib_([A-G]#?)(\d)_v(\d)/], ['bass', 'Strings/Solo Contrabass/SusVib', /_([A-G]#?)(\d)_v(\d)_rr1/],
  ['horn', 'Brass/F Horn/sus', /_([A-G]#?)(\d)_v(\d)_1/], ['trombone', 'Brass/Tenor Trombone/sus', /_([A-G]#?)(\d)_v(\d)_1/],
  ['tuba', 'Brass/Tuba/sus', /_([A-G]#?)(\d)_v(\d)_rr1/], ['harp', 'Strings/Harp', /KSHarp_([A-G]#?)(\d)_/], ['glock', 'Percussion/Glock', /glock_medium_([A-G]#?)(\d)/],
];
function sampleList() {
  if (!fs.existsSync(SAMPLES)) return null;
  const url = f => `http://samples.invalid/${encodeURIComponent(path.relative(SAMPLES, f))}`, out = {};
  for (const [name, dir, re] of PARTS) {
    const d = path.join(SAMPLES, dir);
    if (!fs.existsSync(d)) continue;
    const best = new Map();
    for (const f of fs.readdirSync(d)) {
      const m = re.exec(f);
      if (!m) continue;
      const note = 12 * (+m[2] + 2) + PC[m[1]], v = +(m[3] || 1), was = best.get(note);
      if (!was || v > was.v) best.set(note, { v, f: path.join(d, f) });
    }
    out[name] = [...best].map(([note, q]) => ({ note, url: url(q.f) }));
  }
  const pd = path.join(SAMPLES, 'Keys/Upright Piano'), chart = path.join(pd, 'MappingChart.txt');
  if (fs.existsSync(chart)) {
    const key = Object.fromEntries(fs.readFileSync(chart, 'utf8').split('\n').map(l => l.trim().split('=')).filter(p => /^\d{3}$/.test(p[0])));
    out.piano = fs.readdirSync(pd).map(f => /Player_dyn2_rr1_(\d{3})\.wav$/.exec(f)).filter(Boolean).map(m => ({ note: +key[m[1]], url: url(path.join(pd, m[0])) }));
  }
  const tp = path.join(SAMPLES, 'Percussion/Timpani');
  if (fs.existsSync(tp)) out.timp = fs.readdirSync(tp).filter(f => /_Hit_v3_rr1_Sum\.wav$/.test(f)).map((f, i) => ({ note: i, url: url(path.join(tp, f)) }));
  const pp = path.join(SAMPLES, 'Percussion');
  if (fs.existsSync(pp)) out.bdrum = fs.readdirSync(pp).filter(f => /^BDrumNewhit_v6_rr[12]_Sum\.wav$/.test(f)).map((f, i) => ({ note: i, url: url(path.join(pp, f)) }));
  for (const k of Object.keys(out)) if (!out[k].length) delete out[k];
  return Object.keys(out).length ? out : null;
}

async function renderScore(score, shots, total, file) {
  const b = await chromium.launch({ args: ['--mute-audio'] });
  try {
    const p = await b.newPage();
    const samples = score.synth ? null : sampleList();
    if (samples) {
      score = Object.assign({}, score, { samples });
      await p.route('http://samples.invalid/**', r => r.fulfill({ path: path.join(SAMPLES, decodeURIComponent(new URL(r.request().url()).pathname.slice(1))), headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'audio/wav' } }));
      console.log(`  score: recorded parts ${Object.entries(samples).map(([k, v]) => `${k} ${v.length}`).join(', ')}`);
    }
    // a voice cue's file read here and handed to the page as base64 (score.js voice)
    score = Object.assign({}, score, { events: score.events.map(e => (e.kind === 'voice' && e.file ? Object.assign({}, e, { data: fs.readFileSync(path.resolve(e.file)).toString('base64') }) : e)) });
    await p.setContent('<!doctype html><title>score</title>');
    await p.addScriptTag({ path: path.join(__dirname, 'score.js') });
    const b64 = await p.evaluate(async ({ score, shots, total }) => {
      const ch = await window.OETrailerScore.render(score, shots, total), n = ch[0].length, buf = new Int16Array(n * 2);
      for (let i = 0; i < n; i++) { buf[2 * i] = Math.max(-1, Math.min(1, ch[0][i])) * 32767; buf[2 * i + 1] = Math.max(-1, Math.min(1, ch[1][i])) * 32767; }
      let s = ''; const u8 = new Uint8Array(buf.buffer);
      for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      return btoa(s);
    }, { score, shots, total });
    const raw = Buffer.from(b64, 'base64'), wav = Buffer.alloc(44);
    wav.write('RIFF', 0); wav.writeUInt32LE(36 + raw.length, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
    wav.writeUInt32LE(48000, 24); wav.writeUInt32LE(48000 * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(raw.length, 40);
    fs.writeFileSync(file, Buffer.concat([wav, raw]));
    console.log(`${file}: ${(raw.length / 4 / 48000).toFixed(1)} s`);
    return file;
  } finally { await b.close(); }
}
module.exports = { renderScore };
