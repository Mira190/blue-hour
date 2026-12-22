// The story's score held to what docs/SOUND.md "The score" says of it (web/game/music.js).
//   node tools/music_check.js --static     the notes, in Node on a context that only writes down what it is asked for
//                                          (static score_cues, under a second):
//     - a frame's cue has as many notes of her tune as the roll has frames and two more, in the tune's own rhythm, and no
//       two frames have the same chords under the same piano; frame 6 has his line first, frame 7 the tune's second half
//     - a cue is 16 bars, then its rest, in which nothing at all begins; nothing begins while time is held
//     - no note of the tune begins while someone speaks, and the piano waits while a question does
//     - time let run, a cue begins from its first bar within half a second, whatever bar the Stop came in
//     - no cue asks for more voices at once than MOST (what the audio thread of a phone is given to do at a time)
//   NODE_PATH=$(npm root -g) node tools/music_check.js [out-dir]     the sound, rendered in Chromium (target audio):
//     - each cue and each sting: no NaN, its peak, its loudness and how much of it is over 4 kHz; silent in its rest and
//       in a Stop and nowhere else; two renders the same
//     - the loading screen's file (tools/load_cue.js) and the coda (tools/coda_render.js) are what the score is now
// One run is about half a minute. (MUSIC=<file>: another music.js, for a counterexample.)
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..'), CODE = fs.readFileSync(process.env.MUSIC || path.join(ROOT, 'web/game/music.js'), 'utf8');
const HER = [4, 2, 1, 0, 2], HIS = [0, 2, 3, 4, 2], ANSWER = [6, 5, 4, 3, 2], AT = [0, 1, 2, 5, 6], SCALE = [0, 2, 3, 5, 7, 8, 10], MOST = 34;
let failed = 0;
const fail = (what, why) => { failed++; console.log(`FAIL ${what}: ${why}`); };
const state = i => ({ palette: 'bluehour', theme: i, mode: i === 3 ? 'heli' : 'foot', rain: i === 6 ? 0.8 : 0 });

// ---- the notes ----
function stub() { // a context that keeps every source: its pitch, when it starts and stops, how loud it gets
  const c = { currentTime: 0, sampleRate: 8000, state: 'running', notes: [] };
  const param = v => { const p = { value: v, peak: 0 }; for (const k of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime']) p[k] = x => { p.peak = Math.max(p.peak, Math.abs(x)); return p; }; p.cancelScheduledValues = () => p; return p; };
  const node = o => Object.assign({ to: [], connect(d) { this.to.push(d); return d; }, disconnect() {}, gain: param(1), frequency: param(440), Q: param(1), detune: param(0), pan: param(0) }, o);
  const source = kind => { const s = node({ kind, wave: null, setPeriodicWave(w) { this.wave = w; }, start(t) { this.t = t; c.notes.push(this); }, stop(t) { this.end = t; } }); return s; };
  c.destination = node(); c.createGain = () => node(); c.createBiquadFilter = () => node(); c.createWaveShaper = () => node(); c.createStereoPanner = () => node(); c.createConvolver = () => node();
  c.createOscillator = () => source('osc'); c.createBufferSource = () => source('buffer'); c.createPeriodicWave = (re, im) => ({ im });
  c.createBuffer = (ch, n) => ({ getChannelData: () => new Float32Array(n) });
  return c;
}
const midi = f => Math.round(69 + 12 * Math.log2(f / 440));
function load() { let tick = null; const win = {}; new Function('window', 'setInterval', 'clearInterval', 'setTimeout', CODE)(win, fn => { tick = fn; return 1; }, () => {}, () => {}); return { M: win.OEMusic, tick: () => tick && tick() }; }
// a score played live on that context, a tenth of a second at a time; `play` changes its state as it goes
function live(seconds, first, play = () => {}, speech = () => 0) {
  const { M, tick } = load(), c = stub(), m = M.create({ persist: false, volume: 0.6, speech: () => speech(c.currentTime) });
  m.set(first); m.start(c, c.destination);
  for (let n = 1; n <= seconds * 10; n++) { c.currentTime = n / 10; play(c.currentTime, m); tick(); }
  return c.notes.filter(n => n.kind === 'osc').map(n => ({ t: n.t, end: n.end, m: midi(n.frequency.value), wave: n.wave, low: !n.wave && n.type === 'sine', to: n.to[0] }));
}
function sung(notes, line, oct, spb, n = 5) { // where a line is begun, in its rhythm, by its pitches
  const out = [], want = line.slice(0, n).map(d => 61 + 12 * oct + SCALE[d]);
  for (const a of notes) if (a.m === want[0] && want.every((m, j) => notes.some(b => b.m === m && Math.abs(b.t - a.t - AT[j] * spb) < 0.05))) out.push(a.t);
  return out.filter((t, i) => !i || t - out[i - 1] > 1);
}
function statics() {
  const { M } = load(), seen = {}, lines = [];
  M.cues.forEach((q, i) => {
    const name = `frame ${i + 1}`, spb = 60 / (q.bpm * (i === 6 ? 1 - 0.08 * 0.8 : 1)), bar = 4 * spb, cue = q.bars * bar, turn = cue + q.rest * bar, all = live(Math.ceil(turn + 6 * bar), state(i)), t0 = all.reduce((a, n) => Math.min(a, n.t), Infinity);
    const notes = all.filter(n => n.t < t0 + cue - 0.02), rest = all.filter(n => n.t > t0 + cue - 0.02 && n.t < t0 + turn - 0.03), again = all.filter(n => n.t >= t0 + turn - 0.03);
    if (rest.length) fail(name, `${rest.length} notes begin in its rest`);
    if (!again.length) fail(name, 'the cue does not come back after its rest');
    const glow = notes.filter(n => !n.wave), oct = 1, n = Math.min(5, 2 + i), full = sung(glow, HER, oct, spb, n), more = n < 5 ? sung(glow, HER, oct, spb, n + 1) : [];
    if (!full.length) fail(name, `the first ${n} notes of her tune are not in it, in its rhythm`);
    if (more.length) fail(name, `it knows ${n + 1} notes of her tune, one more than the roll has earned`);
    if (i === 5) { const his = sung(notes, HIS, 0, spb); if (!his.length || his[0] > full[0]) fail(name, 'his line does not come before hers'); }
    if (i === 6 && !sung(glow, ANSWER, oct, spb).length) fail(name, "the tune's second half is not in it");
    const pads = notes.filter(n => n.wave && n.wave.im.length === 6), felts = notes.filter(n => n.wave && n.wave.im.length === 5), of = (list, step) => [...new Set(list.map(n => `${Math.round((n.t - t0) / step)}:${n.m % 12}`))].sort().join(' '), key = of(pads, 2 * bar) + '|' + of(felts, spb);
    if (seen[key]) fail(name, `the same chords and the same piano as ${seen[key]}`); seen[key] = name;
    let most = 0; for (const a of all) most = Math.max(most, all.filter(b => b.t <= a.t && b.end > a.t).length);
    if (most > MOST) fail(name, `${most} oscillators at once, over ${MOST}`);
    // someone speaks all through it; a question waits all through it
    const spoken = live(cue - 1, state(i), undefined, () => 1), asked = live(cue - 1, state(i), undefined, () => 2), felt = asked.filter(n => n.wave && n.wave.im.length === 5);
    if (sung(spoken.filter(n => !n.wave), HER, oct, spb, 2).length) fail(name, 'her tune begins under a voice');
    if (!i && felt.length) fail(name, `the piano goes on while a question waits (${felt.length} notes)`);
    // a Stop in its seventh bar, eleven seconds long, and the next frame's cue after it
    const s = 6.4 * bar, stopped = live(s + 20, state(i), (t, m) => { if (Math.abs(t - s) < 0.05) m.set({ held: true }); if (Math.abs(t - s - 11) < 0.05) m.set(Object.assign({ held: false }, state((i + 1) % 7))); });
    const inIt = stopped.filter(n => n.t > s + 0.35 && n.t < s + 11), after = stopped.filter(n => n.t >= s + 11);
    if (inIt.length) fail(name, `${inIt.length} notes begin while time is held`);
    if (!after.length || after[0].t - s - 11 > 0.6) fail(name, `the cue after a Stop begins ${after.length ? (after[0].t - s - 11).toFixed(1) + ' s' : 'never'} after time runs`);
    lines.push(`${name}: ${n} notes of hers, ${cue.toFixed(0)} s and ${(q.rest * bar).toFixed(0)} s of rest, ${most} oscillators at most`);
  });
  if (process.env.VERBOSE) for (const l of lines) console.log('    ' + l);
  console.log(failed ? `FAIL the score's cues (${failed})` : `ok   ${M.cues.length} cues, each its own, the tune as far as the roll has got, none of it under a voice, every rest and Stop empty`);
}

// ---- the sound ----
async function sounds(out) {
  const { chromium } = require('playwright'), { execFileSync } = require('child_process');
  if (out) fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), db = v => +(20 * Math.log10(Math.max(v, 1e-9))).toFixed(1), jobs = [];
  const cues = load().M.cues, kinds = load().M.stings;
  cues.forEach((q, i) => jobs.push([`frame ${i + 1}`, state(i), (q.bars + q.rest + 1) * 240 / q.bpm / (i === 6 ? 0.936 : 1), q, i]));
  jobs.push(['a Stop', [Object.assign({ at: 0 }, state(3)), { at: 14, held: true }, { at: 44, held: false }], 62]);
  jobs.push(['the stings', [{ at: 0, theme: 6, held: true, stings: kinds.map((k, i) => [1 + i * 9, k]) }], 1 + kinds.length * 9]);
  const page = async () => { const p = await b.newPage(); p.on('pageerror', e => fail('page', String(e).slice(0, 200))); await p.addScriptTag({ content: CODE }); await p.evaluate(() => {
    window.__run = async (secs, st, rate) => { const buf = await OEMusic.bounce(secs, st, rate), L = buf.getChannelData(0), R = buf.getChannelData(1), W = rate / 2, win = []; let peak = 0, bad = 0, hi = 0, all = 0, l = 0, r = 0;
      const k = 1 - Math.exp(-2 * Math.PI * 4000 / rate); let a1 = 0, a2 = 0;
      for (let i = 0; i < L.length; i++) { const x = L[i], y = R[i]; if (!isFinite(x) || !isFinite(y)) { bad++; continue; } peak = Math.max(peak, Math.abs(x), Math.abs(y)); a1 += (x - a1) * k; a2 += (a1 - a2) * k; hi += (x - a2) * (x - a2) * (Math.abs(x) > 0 ? 1 : 0); all += x * x; l += x * x + y * y; if ((i + 1) % W === 0) { win.push(Math.sqrt(l / (2 * W))); l = 0; } }
      window.__last = [L, R]; return { peak, bad, win, rms: Math.sqrt(all / L.length) }; };
    window.__high = async (rate) => { const [L] = window.__last, c = new OfflineAudioContext(1, L.length, rate), s = c.createBufferSource(), nb = c.createBuffer(1, L.length, rate); nb.copyToChannel(L, 0); s.buffer = nb; let n = s; for (const q of [0.54, 1.31]) { const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 4000; h.Q.value = q; n.connect(h); n = h; } n.connect(c.destination); s.start(); const o = (await c.startRendering()).getChannelData(0); let a = 0, e = 0; for (let i = 0; i < o.length; i++) { a += o[i] * o[i]; e += L[i] * L[i]; } return a / (e || 1); };
  }); return p; };
  const RATE = 24000;
  await Promise.all(Array.from({ length: 3 }, async () => {
    const p = await page();
    while (jobs.length) {
      const [name, st, secs, q, i] = jobs.shift(), r = await p.evaluate(([s, st, rate]) => window.__run(s, st, rate), [secs, st, RATE]), high = await p.evaluate(rate => window.__high(rate), RATE);
      if (r.bad) fail(name, `${r.bad} samples are not numbers`);
      if (r.peak > 0.4) fail(name, `peak ${db(r.peak)} dBFS, over -8`);
      if (high > 0.03) fail(name, `${(high * 100).toFixed(1)}% of it is over 4 kHz`);
      const over = (a, z) => r.win.slice(Math.ceil(a * 2), Math.floor(z * 2)), quiet = (a, z) => over(a, z).reduce((m, v) => Math.max(m, v), 0), least = (a, z) => over(a, z).reduce((m, v) => Math.min(m, v), Infinity);
      if (q) {
        const bar = 240 / q.bpm / (i === 6 ? 0.936 : 1), cue = q.bars * bar, end = (q.bars + q.rest) * bar, body = r.win.slice(4, Math.floor(cue * 2)), rms = Math.sqrt(body.reduce((a, v) => a + v * v, 0) / body.length);
        if (db(rms) < -31 || db(rms) > -20) fail(name, `its loudness is ${db(rms)} dBFS RMS, outside -31 to -20`);
        if (db(least(3, cue)) < -50) fail(name, `it falls silent inside the cue (${db(least(3, cue))} dBFS)`);
        if (db(quiet(cue + 7, end)) > -60) fail(name, `its rest is not silent (${db(quiet(cue + 7, end))} dBFS)`);
        console.log(`${name.padEnd(12)} peak ${db(r.peak)} dBFS, ${db(rms)} dBFS RMS, its rest ${db(quiet(cue + 7, end))}, over 4 kHz ${(high * 100).toFixed(3)}%`);
      } else if (name === 'a Stop') {
        if (db(quiet(26, 43)) > -70) fail(name, `the score still sounds while time is held (${db(quiet(26, 43))} dBFS)`);
        if (db(quiet(48, 60)) < -40) fail(name, 'the score did not come back after time ran');
        console.log(`${name.padEnd(12)} held ${db(quiet(26, 43))} dBFS, back at ${db(quiet(48, 60))}`);
      } else kinds.forEach((k, j) => { const v = quiet(1 + j * 9, 6 + j * 9); if (db(v) < -45) fail(`sting ${k}`, `not heard (${db(v)} dBFS)`); });
    }
    await p.close();
  }));
  // twice the same; and the loading screen's file against the cue it is the first eight bars of
  const p = await page();
  const file = fs.readFileSync(path.join(ROOT, 'web/assets/story/late/cue.mp3')).toString('base64'), turn = 8 * 240 / cues[0].bpm;
  const d = await p.evaluate(async ([b64, turn, rate]) => {
    const st = { theme: 0 }, a = (await OEMusic.bounce(turn, st, rate)).getChannelData(0), a2 = (await OEMusic.bounce(turn, st, rate)).getChannelData(0); let far = 0; for (let i = 0; i < a.length; i++) far = Math.max(far, Math.abs(a[i] - a2[i]));
    const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), f = (await new OfflineAudioContext(2, rate, rate).decodeAudioData(u.buffer)).getChannelData(0), W = rate / 2; let best = { worst: 1e9, at: 0 };
    for (let ms = -60; ms <= 60; ms += 5) { const o = Math.round((0.25 + ms / 1000) * rate); let worst = 0, at = 0; // (a decoder's padding: the shift that fits best)
    for (let w = 16; (w + 1) * W < a.length; w++) { let x = 0, y = 0; for (let i = w * W; i < (w + 1) * W; i++) { x += a[i] * a[i]; y += f[i + o] * f[i + o]; } const q = Math.abs(10 * Math.log10((y + 1e-12) / (x + 1e-12))); if (q > worst) { worst = q; at = w / 2; } }
      if (worst < best.worst) best = { worst, at }; }
    return Object.assign({ far }, best);
  }, [file, turn, 44100]); // (the file's own rate: the room's noise is made a sample at a time, and another rate is another room)
  if (d.far > 2e-5) fail('frame 1', `two renders differ by ${d.far}`);
  if (d.worst > 1) fail('the loading cue', `its file is not the first frame's cue as it is now: ${d.worst.toFixed(1)} dB apart at ${d.at} s (run tools/load_cue.js)`);
  await b.close();
  try { console.log(execFileSync('node', [path.join(__dirname, 'coda_render.js'), '--check']).toString().trim()); } catch (e) { fail('the coda', 'its file is not what tools/coda_render.js writes'); }
  console.log(failed ? `FAIL the score (${failed})` : `PASS the score: ${cues.length} cues and ${kinds.length} stings at their level, silent in their rests and in a Stop, the loading cue (within ${d.worst.toFixed(1)} dB) and the coda up to date`);
}
if (process.argv.includes('--static')) { statics(); process.exit(failed ? 1 : 0); }
else sounds(process.argv[2]).then(() => process.exit(failed ? 1 : 0), e => { console.log(`FAIL ${String(e && e.stack || e).slice(0, 300)}`); process.exit(1); });
