// The coda: the piece the evening ends on, over the last card (docs/SOUND.md "The coda"), written here and rendered by a
// small synthesiser of its own, no sample and no recording: a felt piano, a section of strings, a cello and a bell.
// It is the score's own tune (web/game/music.js HER, HIS, ANSWER, in their rhythm) said whole for the first time:
//   bars 1-6    hers alone on the piano, in C sharp minor, and its second half after it
//   bars 7-12   his under it on the cello, the strings coming in
//   bars 13-20  the same five notes with E major under them, which the score has kept from them all evening
//   bars 21-25  the two notes the loading screen began with, and the chord they were waiting for
// It ends, and is not a loop: after it the last card has the rain.
//   node tools/coda_render.js            (writes web/assets/story/late/coda.mp3; needs ffmpeg; about ten seconds)
//   node tools/coda_render.js --check    (static: the file is this script's)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const OUT = path.join(__dirname, '..', 'web/assets/story/late/coda.mp3'), LUFS = -19; // (the opening scores' level on a phone, whose element's volume no page can set: the level in the file is the level heard)
const MARK = 'blue-hour-coda ' + require('crypto').createHash('sha256').update(fs.readFileSync(__filename)).digest('hex').slice(0, 12);
const SR = 44100, TAU = 2 * Math.PI, hz = m => 440 * Math.pow(2, (m - 69) / 12), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let seed = 0x10101964; const R = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---- the music ----
const BARS = 25, BPM = 58;
// (the pace: it leans into the major and lets go at the end; the seconds a beat falls at, summed from the pace of each bar)
const PACE = Array.from({ length: BARS + 2 }, (_, b) => BPM * (b < 2 ? 0.968 : b === 12 ? 0.9 : b >= 13 && b < 18 ? 1.04 : b === 18 ? 0.92 : b === 22 ? 0.86 : b >= 23 ? 0.76 : 1));
const T0 = 0.05, at = beat => { let t = T0, b = 0; while (beat >= (b + 1) * 4 && b < PACE.length - 1) { t += 240 / PACE[b]; b++; } return t + (beat - b * 4) * 60 / PACE[Math.min(b, PACE.length - 1)]; };
// (where a lens may come to rest: the last note of each phrase of the tune, and every bar line; story.js CODA is this)
const marks = () => { const r = t => +t.toFixed(1); return { ends: [1, 4, 7, 10, 13, 16, 19].map(b => r(at(b * 4 + 4))), bars: Array.from({ length: BARS - 1 }, (_, b) => r(at((b + 1) * 4))) }; };
// (the last card looks into the first photograph as the piece begins, and the lens comes to rest on her on the first phrase's
// last note: the look's seconds are story.css's)
if (process.argv.includes('--check')) {
  const fresh = fs.existsSync(OUT) && fs.readFileSync(OUT).subarray(0, 4096).includes(MARK), look = /animation:\s*g-story-look ([\d.]+)s ([\d.]+)s/.exec(fs.readFileSync(path.join(__dirname, '../web/game/story.css'), 'utf8'));
  const said = /const CODA = (\{[^;]*\});/.exec(fs.readFileSync(path.join(__dirname, '../web/game/story.js'), 'utf8')), want = JSON.stringify(marks()), kept = !!said && JSON.stringify(JSON.parse(said[1].replace(/(\w+):/g, '"$1":'))) === want;
  if (!kept) console.log(`FAIL story.js CODA is not where the coda's phrases end and its bars begin: ${want}`);
  const rest = look ? +look[1] + +look[2] : null, last = at(4 - 2 + 6), lands = rest != null && Math.abs(rest - last) < 0.12;
  if (!fresh) console.log('FAIL web/assets/story/late/coda.mp3 is not what tools/coda_render.js writes now: run it');
  if (!lands) console.log(`FAIL the look into the first photograph rests at ${rest} s (story.css g-story-look) and the coda's phrase at ${last.toFixed(2)}`);
  if (fresh && lands && kept) console.log(`ok   the coda is the file tools/coda_render.js writes, and its first phrase ends as the look rests (${last.toFixed(2)} s, ${rest})`);
  process.exit(fresh && lands && kept ? 0 : 1);
}
const LEN = at((BARS - 1) * 4) + 9.5, N = Math.ceil(LEN * SR);
const CS = 61, SCALE = [0, 2, 3, 5, 7, 8, 10], HER = [4, 2, 1, 0, 2], HIS = [0, 2, 3, 4, 2], ANSWER = [6, 5, 4, 3, 2], AT = [0, 1, 2, 5, 6], HOLD = [1, 1, 3, 1, 4];
const note = (d, oct = 0) => CS + SCALE[d] + 12 * oct;
// a chord a bar: [the bass, the tones over it], MIDI
const CH = [[37, 56, 61, 64], [33, 57, 61, 64], [32, 56, 61, 64], [42, 57, 61, 64], [37, 56, 59, 64], [33, 57, 61, 64], [32, 56, 59, 63],
  [33, 57, 61, 64], [37, 56, 61, 64], [42, 57, 61, 64], [35, 54, 59, 63], [37, 56, 61, 64], [35, 54, 57, 63],
  [40, 56, 59, 64], [37, 56, 59, 64], [33, 57, 61, 64], [32, 56, 59, 64], [42, 57, 61, 64], [35, 54, 59, 63],
  [33, 57, 59, 64], [40, 56, 59, 64], [33, 57, 61, 64], [40, 56, 59, 64], [33, 57, 61, 64], [28, 56, 59, 64]];
// the tune's phrases: [the bar the third note falls on, line, who sings it, octave, level]
const TUNE = [[1, HER, 'piano', 1, 0.62], [4, ANSWER, 'piano', 1, 0.56],
  [7, HER, 'piano', 1, 0.66], [7, HIS, 'cello', -1, 0.75], [10, ANSWER, 'piano', 1, 0.66], [10, HIS, 'cello', -1, 0.8],
  [13, HER, 'both', 1, 0.86], [13, HIS, 'cello', -1, 0.7], [16, ANSWER, 'both', 1, 0.9], [16, HIS, 'cello', -1, 0.8],
  [19, HER, 'both', 1, 0.74], [19, HIS, 'cello', -1, 0.8]];

// ---- the instruments: each adds its note to a pair of tracks (dry) and to what the room hears ----
const dry = [new Float32Array(N), new Float32Array(N)], send = [new Float32Array(N), new Float32Array(N)];
function put(t, a, pan, gain, wet) { const i0 = Math.round(t * SR), l = Math.cos((pan + 1) * Math.PI / 4) * gain, r = Math.sin((pan + 1) * Math.PI / 4) * gain; for (let i = 0; i < a.length && i0 + i < N; i++) { const x = a[i], j = i0 + i; dry[0][j] += x * l; dry[1][j] += x * r; send[0][j] += x * l * wet; send[1][j] += x * r * wet; } }
const biquad = (f, q) => { const w = TAU * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al, b1 = (1 - c) / a0, b0 = b1 / 2, a1 = -2 * c / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = b0 * (x + x2) + b1 * x1 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; return (y1 = y); }; };
// a piano with felt between the hammer and the strings: partials a little sharp of whole numbers, each two strings a hair
// apart, a fast decay and a slow one, the upper ones there only when it is played louder; the felt's own thud under it
function piano(t, m, dur, vel, pan = 0) {
  const f = hz(m), slow = clamp(5 * Math.sqrt(130 / f), 1.1, 7), n = Math.ceil(Math.min(dur + 1.4, slow * 2) * SR), a = new Float32Array(n), B = 0.00032;
  for (let k = 1; k <= 10; k++) {
    const fk = f * k * Math.sqrt(1 + B * k * k); if (fk > 6000) break;
    const amp = Math.pow(k, -1.5) * Math.pow(0.35 + 0.55 * vel, k - 1), tf = slow * 0.2 / (1 + 0.45 * k), ts = slow / (1 + 0.32 * (k - 1));
    for (const det of [1, 1.0006]) { const w = TAU * fk * det / SR, c = 2 * Math.cos(w), p = R() * 0.4; let s1 = Math.sin(p), s0 = Math.sin(p - w), ef = 0.6, es = 0.4; const kf = Math.exp(-1 / (tf * SR)), ks = Math.exp(-1 / (ts * SR)); for (let i = 0; i < n; i++) { a[i] += amp * 0.5 * (ef + es) * s1; const s2 = c * s1 - s0; s0 = s1; s1 = s2; ef *= kf; es *= ks; } }
  }
  const lp = biquad(260, 0.6), up = Math.round(0.006 * SR), off = Math.round(dur * SR);
  for (let i = 0; i < n; i++) { let e = i < up ? 0.5 - 0.5 * Math.cos(Math.PI * i / up) : 1; if (i > off) e *= Math.exp(-(i - off) / (0.38 * SR)); if (i > n - 400) e *= (n - i) / 400; a[i] = (a[i] + lp(i < 900 ? (R() * 2 - 1) * (1 - i / 900) : 0) * 0.5) * e * vel; }
  put(t, a, pan, 0.3, 0.55);
}
// bowed strings: saws without their edge (partials summed to 4 kHz), each player's pitch and vibrato their own
function bowed(t, m, dur, vel, o) {
  const f = hz(m), rel = o.rel, n = Math.ceil((dur + rel) * SR), K = Math.min(o.partials, Math.floor(3800 / f));
  for (let pl = 0; pl < o.players; pl++) {
    const a = new Float32Array(n), det = Math.pow(2, ((R() - 0.5) * o.spread) / 1200), vr = 4.7 + R() * 1.1, vd = o.vib * (0.7 + 0.6 * R()), late = R() * o.late; let ph = R(), vp = R() * TAU;
    const tab = new Float32Array(2049); for (let i = 0; i < 2049; i++) for (let k = 1; k <= K; k++) tab[i] += Math.sin(TAU * k * i / 2048) * Math.pow(k, -1.15) * (o.body ? 1 + 1.2 * Math.exp(-Math.pow((f * k - 430) / 220, 2)) + 0.6 * Math.exp(-Math.pow((f * k - 1100) / 350, 2)) : 1) / (1 + Math.pow(f * k / o.cut, 2));
    for (let i = 0; i < n; i++) {
      const s = i / SR; vp += TAU * vr / SR; ph += f * det * (1 + vd * Math.sin(vp) * clamp((s - 0.25) / 0.7, 0, 1)) / SR; ph -= Math.floor(ph);
      const x = ph * 2048, j = x | 0, y = tab[j] + (tab[j + 1] - tab[j]) * (x - j);
      let e = clamp((s - late) / o.att, 0, 1); e = e * e * (3 - 2 * e); if (s > dur) { const q = clamp(1 - (s - dur) / rel, 0, 1); e *= q * q; }
      a[i] = y * e * (0.92 + 0.08 * Math.sin(vp * 0.13));
    }
    put(t, a, o.pan + (pl / Math.max(1, o.players - 1) - 0.5) * o.width, vel * o.gain / Math.sqrt(o.players), o.wet);
  }
}
const strings = (t, m, dur, vel, pan) => bowed(t, m, dur, vel, { players: 5, spread: 16, vib: 0.0028, late: 0.09, att: 1.3, rel: 1.8, partials: 14, cut: 1100, pan, width: 0.7, gain: 0.062, wet: 0.7 });
const cello = (t, m, dur, vel) => bowed(t, m, dur, vel, { players: 1, spread: 2, vib: 0.0042, late: 0, att: 0.2, rel: 0.4, partials: 22, cut: 1500, body: true, pan: -0.25, width: 0, gain: 0.1, wet: 0.6 });
function bell(t, m, vel) { const n = Math.ceil(4.2 * SR), a = new Float32Array(n), f = hz(m); for (let i = 0; i < n; i++) { const s = i / SR; a[i] = Math.min(1, s / 0.03) * (Math.sin(TAU * f * s) * Math.exp(-s / 1.1) + 0.14 * Math.sin(TAU * 2 * f * s) * Math.exp(-s / 0.4)) * vel * (1 - i / n); } put(t, a, 0.22, 0.13, 0.9); }
function low(t, m, dur, vel) { const n = Math.ceil((dur + 0.9) * SR), a = new Float32Array(n), f = hz(m); for (let i = 0; i < n; i++) { const s = i / SR; a[i] = (Math.sin(TAU * f * s) + 0.3 * Math.sin(TAU * 2 * f * s)) * Math.min(1, s / 0.12) * (s > dur ? Math.pow(1 - (s - dur) / 0.9, 2) : 1) * vel; } put(t, a, 0, 0.12, 0.1); }

// ---- the playing ----
const hand = () => (R() - 0.5) * 0.016;
CH.forEach(([bass, ...v], b) => {
  const t = at(b * 4), end = at(b * 4 + 4), dur = end - t, last = b === BARS - 1, major = b >= 13 && b < 21, two = b >= 7 && b < 13;
  // the left hand: a rolled chord at first; then the chord broken in quavers under the two lines
  if (last) [28, 40, 47, 52, 56, 59, 64].forEach((m, i) => piano(t + i * 0.13, m, 8, 0.42 - i * 0.02, -0.3 + i * 0.1));
  else if (!two && !major) { piano(t + hand(), bass + (bass < 36 ? 12 : 0), dur * 1.1, 0.36, -0.25); v.slice(0, 2).forEach((m, i) => piano(at(b * 4 + 1 + i * 0.5) + hand(), m, dur * 0.8, 0.24, -0.1)); }
  else [bass + (bass < 36 ? 12 : 0), v[0], v[1], v[2], v[1], v[0], v[1], v[0]].forEach((m, i) => piano(at(b * 4 + i / 2) + hand(), m - (i === 0 || m < 60 ? 0 : 0), dur * 0.7, (i === 0 ? 0.4 : 0.2 + 0.04 * Math.sin(i * 0.9)) * (major ? 1.12 : 0.95), -0.25 + i * 0.03));
  // the strings, from the seventh bar: in under the cello, whole in the major, and the last chord theirs too
  const sv = b < 7 ? 0 : two ? 0.34 + 0.07 * (b - 7) : major ? (b < 19 ? 1 : 0.8) : b < BARS - 1 ? 0.5 : 0.42;
  if (sv) { v.forEach((m, i) => strings(t - 0.35, m, dur + 0.35 + (last ? 3.2 : 0), sv, -0.35 + i * 0.35)); if (major) strings(t - 0.35, v[2] + 12, dur + 0.35, sv * 0.34, 0.45); }
  if (b >= 7) low(t, bass < 33 ? bass + 12 : bass, dur * (last ? 1.4 : 0.96), major ? 0.9 : 0.55);
});
for (const [bar, line, who, oct, vel] of TUNE) for (let j = 0; j < 5; j++) {
  const beat = bar * 4 - 2 + AT[j], t = at(beat) + (who === 'cello' ? 0 : hand()), dur = at(beat + HOLD[j]) - at(beat), m = note(line[j], oct), v = vel * [0.86, 0.9, 1, 0.84, 0.95][j];
  if (who === 'cello') cello(t - 0.05, m, dur + 0.06, v);
  else { piano(t, m, dur * 1.05, v, 0.12); if (who === 'both') { piano(t + 0.012, m - 12, dur, v * 0.5, 0.05); bell(t, m, v * 0.6); } }
}
// (the two notes the evening began with, and this time something falls on the bar line after them)
[[90, HER[0]], [91, HER[1]]].forEach(([beat, d], i) => { piano(at(beat), note(d, 1), 2.4 + i, 0.44 - i * 0.04, 0.12); bell(at(beat), note(d, 1), 0.26); });
piano(at(96) + 0.95, 76, 7, 0.34, 0.12); bell(at(96) + 0.95, 76, 0.3);

// ---- the room: a feedback network of eight delays (Jot and Chaigne, 1991), dark, three seconds and a half long ----
const D = [1423, 1777, 2137, 2521, 2887, 3271, 3643, 4001], RT = 3.6, buf = D.map(d => new Float32Array(d)), idx = D.map(() => 0), z = D.map(() => 0), g = D.map(d => Math.pow(10, -3 * d / SR / RT)), out = [new Float32Array(N), new Float32Array(N)];
const pre = Math.round(0.024 * SR);
for (let i = 0; i < N; i++) {
  const l = i >= pre ? send[0][i - pre] : 0, r = i >= pre ? send[1][i - pre] : 0; let sum = 0; const y = [];
  for (let k = 0; k < 8; k++) { z[k] += (buf[k][idx[k]] - z[k]) * 0.42; y[k] = z[k] * g[k]; sum += y[k]; }
  let wl = 0, wr = 0;
  for (let k = 0; k < 8; k++) { buf[k][idx[k]] = (k % 2 ? r : l) * 0.5 + y[k] - sum * 0.25; if (++idx[k] >= D[k]) idx[k] = 0; if (k % 2) wr += (k & 2 ? -1 : 1) * y[k]; else wl += (k & 2 ? -1 : 1) * y[k]; }
  out[0][i] = dry[0][i] + wl * 0.55; out[1][i] = dry[1][i] + wr * 0.55;
}
let peak = 0; for (const a of out) for (let i = 0; i < N; i++) { const left = (N - i) / (3 * SR); if (left < 1) a[i] *= left * left; peak = Math.max(peak, Math.abs(a[i])); }
const pcm = Buffer.alloc(N * 8), h = Buffer.alloc(44); for (let i = 0; i < N; i++) { pcm.writeFloatLE(out[0][i] / peak * 0.7, i * 8); pcm.writeFloatLE(out[1][i] / peak * 0.7, i * 8 + 4); }
h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
const wav = path.join(os.tmpdir(), `coda-${process.pid}.wav`); fs.writeFileSync(wav, Buffer.concat([h, pcm]));
const loud = f => { const e = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr.toString(), s = e.slice(e.lastIndexOf('Summary:')); return { i: +/I:\s+(-?[\d.]+)/.exec(s)[1], lra: +/LRA:\s+([\d.]+)/.exec(s)[1], tp: +/Peak:\s+(-?[\d.]+)/.exec(s)[1] }; };
const m = loud(wav);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', `volume=${(LUFS - m.i).toFixed(2)}dB`, '-map_metadata', '-1', '-metadata', `comment=${MARK}`, '-id3v2_version', '3', '-c:a', 'libmp3lame', '-b:a', '96k', '-cutoff', '12000', OUT]);
if (process.env.WAV) fs.copyFileSync(wav, process.env.WAV);
fs.unlinkSync(wav);
const f = loud(OUT);
console.log(`${path.relative(process.cwd(), OUT)}: ${LEN.toFixed(1)} s, ${f.i} LUFS, range ${f.lra} LU, true peak ${f.tp} dBTP, ${Math.round(fs.statSync(OUT).size / 1024)} kB`);
