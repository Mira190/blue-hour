// The car radio's music (docs/SOUND.md "The radio"): four stations, each three songs and an ident, made here from
// nothing but arithmetic, sample by sample, and rendered ahead (tools/radio_render.js) to the files a car plays
// (web/assets/radio/). No sample, no recording, no voice: every instrument below is a few lines of synthesis.
//
// Why not music.js's own engine: the score is a handful of soft Web Audio voices written live, 300 ms ahead. A radio
// station needs a drum kit, a slap bass, a funk guitar, a walking bass, a piano trio, a supersaw and a sidechain, a
// tape's wow and a record's crackle, mixed and mastered: hundreds of thousands of voices in a song. Here each voice is a
// loop over a Float32Array, so a song renders in seconds on any machine with Node, the same bits every time (seeded
// noise, no clock), and the page only plays a file. What is shared with the score is its way of thinking: the seeded
// mulberry32, the felt piano's partials, the voice-leading that moves each chord tone the least way.
//
// What was learnt from, and how (the designs only, no code; the licences are in docs/SOUND.md):
//   - Freeverb (Jezar at Dreampoint, public domain): eight damped combs and four allpasses a side, the reverb below
//   - Tone.js (MIT): its FMSynth (a two-operator FM voice: the tine piano), MembraneSynth (a sine whose pitch falls: the
//     kicks), MetalSynth (inharmonic square partials: the hats and the ride)
//   - Karplus and Strong, "Digital synthesis of plucked-string and drum timbres" (1983): the guitars
//   - Zavalishin, "The Art of VA Filter Design" (2012): the topology-preserving state-variable filter
//   - Välimäki and Huovilainen, polyBLEP (2007): saws and squares without aliasing
//   - the TR-808's hat (six square oscillators through a band-pass): published service notes, the idea only
//
//   const S = require('./radio_synth');  S.STATIONS;  S.render('avenue', 0) -> { L, R, seconds, title, ... }
'use strict';

const SR = 44100, TAU = Math.PI * 2;
const TAB = 8192, SINT = new Float32Array(TAB + 1);
for (let i = 0; i <= TAB; i++) SINT[i] = Math.sin(TAU * i / TAB);
function sn(ph) { ph -= Math.floor(ph); const x = ph * TAB, i = x | 0; return SINT[i] + (SINT[i + 1] - SINT[i]) * (x - i); } // sin(2π ph)
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function prng(a) { // mulberry32, as music.js
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
let R = prng(1); // the voices' noise and their small differences: seeded per song (render)
const rnd = (a = 0, b = 1) => a + (b - a) * R();
const pick = a => a[Math.floor(R() * a.length)];
const noise = () => R() * 2 - 1;

// ---------------------------------------------------------------- building blocks
function blep(t, dt) { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }
// a state-variable filter (Zavalishin's TPT form): lp, bp, hp of one input, cutoff and Q settable per sample
function svf() {
  let ic1 = 0, ic2 = 0, g = 0, k = 1, a1 = 0, a2 = 0, a3 = 0, fc = -1, q = -1;
  const o = { lp: 0, bp: 0, hp: 0,
    set(f, Q) { if (f === fc && Q === q) return; fc = f; q = Q; g = Math.tan(Math.PI * clamp(f, 10, SR * 0.45) / SR); k = 1 / Q; a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; },
    run(x) { const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3; ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2; o.lp = v2; o.bp = v1; o.hp = x - k * v1 - v2; return v2; } };
  return o;
}
function onePole(f) { const a = Math.exp(-TAU * f / SR); let z = 0; return x => (z = x + (z - x) * a); }
// filter a whole array in place: 'lp' | 'hp' | 'bp', 12 dB an octave
function filt(a, type, f, Q = 0.707) { const s = svf(); s.set(f, Q); for (let i = 0; i < a.length; i++) { s.run(a[i]); a[i] = s[type]; } return a; }
const sec = n => Math.ceil(n * SR);
// the 808's way to a metallic hit: six squares at inharmonic ratios
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];
function metal(n, scale) {
  const out = new Float32Array(n), ph = METAL.map(() => R());
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 6; k++) { ph[k] += METAL[k] * scale / SR; ph[k] -= Math.floor(ph[k]); s += ph[k] < 0.5 ? 1 : -1; } out[i] = s / 6; }
  return out;
}

// ---------------------------------------------------------------- the instruments: each returns a mono note
const V = {
  // a tine electric piano: two-operator FM, the hammer's brightness falling away fast, a bell of the tine over it
  ep(f, dur, vel, o = {}) {
    const tauA = clamp(1.5 * Math.sqrt(262 / f), 0.5, 2.6) * (o.long || 1), len = Math.min(dur + 0.3, tauA * 5), n = sec(len), out = new Float32Array(n);
    const I0 = (o.bark ?? 1.4) * vel, Ib = 0.22, tine = 0.11 * vel * Math.min(1, 400 / f);
    let pc = R(), pm = R(), pt = R();
    for (let i = 0; i < n; i++) {
      const t = i / SR, I = Ib + I0 * Math.exp(-t / 0.22);
      let a = Math.exp(-t / tauA) * Math.min(1, t / 0.002);
      if (t > dur) a *= Math.exp(-(t - dur) / 0.07);
      out[i] = (sn(pc + I * sn(pm) / TAU * 1.0) + tine * Math.exp(-t / 0.05) * sn(pt)) * a * vel;
      pc += f / SR; pm += f / SR; pt += f * 7.02 / SR;
    }
    return out;
  },
  // an acoustic piano: stretched partials (inharmonicity), each a pair of strings a hair apart, a fast and a slow decay
  piano(f, dur, vel, o = {}) {
    const P = f < 180 ? 12 : f < 420 ? 9 : 6, B = 0.00035, tau0 = clamp(4.2 * Math.sqrt(130 / f), 0.9, 6), len = Math.min(dur + 0.35, tau0 * 2.2 + 0.1), n = sec(len), out = new Float32Array(n);
    const fr = [], am = [], tf = [], ts = [], ph = [];
    for (let k = 1; k <= P; k++) {
      const fk = f * k * Math.sqrt(1 + B * k * k); if (fk > 9000) break;
      fr.push(fk); am.push(Math.pow(k, -1.25) * Math.pow(vel, 0.25 * (k - 1)) * (k === 1 ? 1 : 0.9)); tf.push(tau0 * 0.22 / (1 + 0.5 * (k - 1))); ts.push(tau0 / (1 + 0.28 * (k - 1))); ph.push(R(), R());
    }
    const lp = onePole(1800 + 2500 * vel);
    for (let i = 0; i < n; i++) {
      const t = i / SR; let s = 0;
      for (let k = 0; k < fr.length; k++) {
        const e = 0.65 * Math.exp(-t / tf[k]) + 0.35 * Math.exp(-t / ts[k]);
        s += am[k] * e * (sn(ph[2 * k]) + sn(ph[2 * k + 1]));
        ph[2 * k] += fr[k] / SR; ph[2 * k + 1] += fr[k] * 1.0007 / SR;
      }
      let a = Math.min(1, t / 0.0015); if (t > dur) a *= Math.exp(-(t - dur) / (o.pedal ? 0.5 : 0.09));
      out[i] = (s * 0.5 + (t < 0.012 ? lp(noise()) * 0.25 * (1 - t / 0.012) : lp(0) * 0)) * a * vel * 0.55;
    }
    return out;
  },
  // a vibraphone: three bar modes, the motor's tremolo
  vibes(f, dur, vel, o = {}) {
    const len = Math.min(dur + 1.2, 4), n = sec(len), out = new Float32Array(n), r = [1, 3.93, 9.54], a = [1, 0.22, 0.06], d = [2.6, 0.45, 0.1], ph = r.map(() => R()), mot = o.motor ?? 5.2;
    let pm = R();
    for (let i = 0; i < n; i++) {
      const t = i / SR; let s = 0;
      for (let k = 0; k < 3; k++) { if (f * r[k] < 12000) s += a[k] * Math.exp(-t / d[k]) * sn(ph[k]); ph[k] += f * r[k] / SR; }
      let e = Math.min(1, t / 0.002) * (1 - 0.22 * (0.5 + 0.5 * sn(pm))); pm += mot / SR;
      if (t > dur + 0.25) e *= Math.exp(-(t - dur - 0.25) / 0.25); // (the pedal up a little after the note)
      out[i] = s * e * vel * 0.6;
    }
    return out;
  },
  // a double bass, plucked: a few partials that die fast, a slide up into the note, the thump of the finger
  upright(f, dur, vel) {
    const len = Math.min(dur + 0.08, 2.5), n = sec(len), out = new Float32Array(n), am = [1, 0.55, 0.32, 0.16, 0.08], tk = [1.4, 0.55, 0.3, 0.18, 0.12], ph = am.map(() => R()), th = onePole(180);
    for (let i = 0; i < n; i++) {
      const t = i / SR, ff = f * (1 + 0.012 * Math.exp(-t / 0.02)); let s = 0;
      for (let k = 0; k < 5; k++) { s += am[k] * Math.exp(-t / tk[k]) * sn(ph[k]); ph[k] += ff * (k + 1) / SR; }
      let e = Math.min(1, t / 0.006); if (t > dur) e *= Math.exp(-(t - dur) / 0.03);
      out[i] = (s * 0.6 + th(t < 0.03 ? noise() : 0) * 1.6) * e * vel;
    }
    return out;
  },
  // an electric bass: a saw and a sine through a low-pass that opens with the pluck; slap: brighter and shorter
  ebass(f, dur, vel, o = {}) {
    const len = dur + 0.05, n = sec(len), out = new Float32Array(n), F = svf(), slap = !!o.slap;
    let ph = R(), ps = R(); const dt = f / SR;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      if ((i & 15) === 0) F.set(220 + (slap ? 3800 : 1500) * vel * Math.exp(-t / (slap ? 0.05 : 0.11)), slap ? 1.4 : 0.9);
      const saw = 2 * ph - 1 - blep(ph, dt);
      ph += dt; ph -= Math.floor(ph); ps += dt;
      let e = Math.min(1, t / 0.003) * (0.75 + 0.25 * Math.exp(-t / 0.15)); if (t > dur) e *= Math.exp(-(t - dur) / 0.012);
      out[i] = (F.run(saw) * 0.7 + sn(ps) * 0.6 + (slap && t < 0.004 ? noise() * 0.4 : 0)) * e * vel;
    }
    return out;
  },
  // a sub bass: a sine with a little second harmonic, soft in and out
  sub(f, dur, vel) {
    const n = sec(dur + 0.08), out = new Float32Array(n); let ph = R();
    for (let i = 0; i < n; i++) { const t = i / SR; let e = Math.min(1, t / 0.01); if (t > dur) e *= Math.exp(-(t - dur) / 0.03); const s = sn(ph); out[i] = Math.tanh(1.3 * (s + 0.15 * sn(2 * ph))) * e * vel; ph += f / SR; }
    return out;
  },
  // a resonant saw bass for the dance floor: the filter's envelope is the accent
  acid(f, dur, vel, o = {}) {
    const n = sec(dur + 0.03), out = new Float32Array(n), F = svf(), cut = o.cut || 900, res = o.res || 3.5; let ph = R(), ps = R(); const dt = f / SR;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      if ((i & 15) === 0) F.set(cut * 0.25 + cut * (0.4 + vel) * Math.exp(-t / (o.decay || 0.13)), res);
      const saw = 2 * ph - 1 - blep(ph, dt); ph += dt; ph -= Math.floor(ph); ps += dt / 2;
      let e = Math.min(1, t / 0.002); if (t > dur) e *= Math.exp(-(t - dur) / 0.01);
      out[i] = (Math.tanh(F.run(saw) * 1.5) * 0.6 + sn(ps) * (o.subOct ?? 0.35)) * e * vel;
    }
    return out;
  },
  // a pad of detuned saws: stereo, slow
  pad(f, dur, vel, o = {}) {
    const att = o.att ?? 0.6, rel = o.rel ?? 0.9, n = sec(dur + rel), L = new Float32Array(n), Rr = new Float32Array(n);
    const det = o.det ?? [-14, -7, 0, 7, 14], ph = det.map(() => R()), fs = det.map(c => f * Math.pow(2, c / 1200)), FL = svf(), FR = svf(), cut = o.cut || 2400;
    let lfo = R();
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      if ((i & 31) === 0) { const c = cut * (1 + 0.15 * sn(lfo)); FL.set(c, 0.8); FR.set(c * 1.03, 0.8); }
      lfo += 0.13 * 32 / SR / 32;
      let l = 0, r = 0;
      for (let k = 0; k < fs.length; k++) { const dt = fs[k] / SR, s = 2 * ph[k] - 1 - blep(ph[k], dt); ph[k] += dt; ph[k] -= Math.floor(ph[k]); if (k % 2) l += s; else r += s; if (k === 2) { l += s * 0.5; r += s * 0.5; } }
      let e = Math.min(1, t / att); if (t > dur) e *= Math.max(0, 1 - (t - dur) / rel);
      e = e * e * vel * 0.22;
      L[i] = FL.run(l) * e; Rr[i] = FR.run(r) * e;
    }
    return [L, Rr];
  },
  // a brass section's stab out of saws: a scoop up to the note, the filter opening as it blows
  brass(f, dur, vel) {
    const n = sec(dur + 0.12), out = new Float32Array(n), det = [-6, 0, 6], ph = det.map(() => R()), F = svf();
    for (let i = 0; i < n; i++) {
      const t = i / SR, sc = Math.pow(2, -0.35 / 12 * Math.exp(-t / 0.035));
      if ((i & 15) === 0) F.set(500 + 3400 * vel * (1 - Math.exp(-t / 0.03)) * Math.exp(-t / 0.35), 1.1);
      let s = 0; for (let k = 0; k < 3; k++) { const dt = f * sc * Math.pow(2, det[k] / 1200) / SR; s += 2 * ph[k] - 1 - blep(ph[k], dt); ph[k] += dt; ph[k] -= Math.floor(ph[k]); }
      let e = Math.min(1, t / 0.018); if (t > dur) e *= Math.exp(-(t - dur) / 0.045);
      out[i] = F.run(s / 3) * e * vel;
    }
    return out;
  },
  // a synth lead: half square, half saw, a vibrato that comes in late, a glide from the last note
  lead(f, dur, vel, o = {}) {
    const n = sec(dur + 0.15), out = new Float32Array(n), F = svf(), from = o.from || f; let ph = R(), lfo = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, vib = 1 + 0.006 * Math.min(1, Math.max(0, (t - 0.25) / 0.4)) * sn(lfo), ff = (f + (from - f) * Math.exp(-t / 0.035)) * vib, dt = ff / SR;
      lfo += 5.4 / SR;
      if ((i & 15) === 0) F.set((o.cut || 2600) * (0.6 + 0.4 * Math.exp(-t / 0.2)), 0.8);
      const saw = 2 * ph - 1 - blep(ph, dt), q = ph < 0.5 ? 1 : -1, sq = q + blep(ph, dt) - blep((ph + 0.5) % 1, dt);
      ph += dt; ph -= Math.floor(ph);
      let e = Math.min(1, t / 0.012); if (t > dur) e *= Math.exp(-(t - dur) / 0.05);
      out[i] = F.run(saw * (o.saw ?? 0.5) + sq * (1 - (o.saw ?? 0.5))) * e * vel * 0.5;
    }
    return out;
  },
  // a pluck for the arpeggios: a saw whose filter shuts at once
  pluck(f, dur, vel, o = {}) {
    const n = sec(Math.min(dur, 0.6) + 0.25), out = new Float32Array(n), F = svf(); let ph = R(), p2 = R();
    for (let i = 0; i < n; i++) {
      const t = i / SR; if ((i & 15) === 0) F.set(300 + (o.cut || 4200) * vel * Math.exp(-t / (o.decay || 0.09)), 1.6);
      const dt = f / SR, s = 2 * ph - 1 - blep(ph, dt), d2 = f * 1.004 / SR, s2 = 2 * p2 - 1 - blep(p2, d2); ph += dt; ph -= Math.floor(ph); p2 += d2; p2 -= Math.floor(p2);
      const e = Math.min(1, t / 0.002) * Math.exp(-t / 0.35);
      out[i] = F.run((s + s2) * 0.5) * e * vel * 0.8;
    }
    return out;
  },
  // a plucked string (Karplus-Strong): nylon or steel by its damping; mute: a funk guitar's scratch
  string(f, dur, vel, o = {}) {
    const t60 = o.mute ? 0.07 : (o.t60 || 2.2), len = Math.min(dur + 0.12, t60 * 1.2 + 0.05), n = sec(len), out = new Float32Array(n);
    const D = SR / f, N = Math.ceil(D) + 2, buf = new Float32Array(N), bright = o.bright ?? 0.5, g = Math.pow(0.001, 1 / (f * t60));
    let lp = 0; for (let i = 0; i < N; i++) { lp += (noise() - lp) * (0.15 + 0.8 * bright); buf[i] = lp * vel; }
    let w = 0, prev = 0; const damp = o.damp ?? 0.5;
    for (let i = 0; i < n; i++) {
      const rp = w - D + N * 4, i0 = Math.floor(rp), fr = rp - i0, a = buf[i0 % N], b = buf[(i0 + 1) % N], y = a + (b - a) * fr;
      const avg = (1 - damp) * y + damp * prev; prev = y;
      buf[w % N] = avg * g; w++;
      let e = 1; if (i / SR > dur) e = Math.exp(-(i / SR - dur) / 0.02);
      out[i] = y * e;
    }
    return o.body ? filt(out, 'bp', o.body, 0.6) : out;
  },
  // a soft bell for the idents
  bell(f, dur, vel) {
    const n = sec(dur + 1.8), out = new Float32Array(n); let pc = R(), pm = R();
    for (let i = 0; i < n; i++) { const t = i / SR, I = 1.6 * Math.exp(-t / 0.4); out[i] = sn(pc + I * sn(pm) / TAU) * Math.exp(-t / 0.9) * Math.min(1, t / 0.003) * vel * 0.5; pc += f / SR; pm += f * 3.5 / SR; }
    return out;
  },
};

// ---------------------------------------------------------------- the drums
const D = {
  kick(vel, kind = 'pop') {
    const k = { pop: [55, 120, 0.03, 0.2, 0.6], house: [48, 150, 0.04, 0.32, 0.5], boom: [44, 80, 0.06, 0.38, 0.15], jazz: [58, 40, 0.05, 0.18, 0.1], tight: [52, 130, 0.025, 0.16, 0.7] }[kind];
    const n = sec(k[3] * 4), out = new Float32Array(n), hp = svf(); hp.set(3000, 0.7); let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / SR, f = k[0] + k[1] * Math.exp(-t / k[2]); ph += f / SR; out[i] = (Math.tanh(1.8 * sn(ph)) * Math.exp(-t / k[3]) + (t < 0.003 ? (hp.run(noise()), hp.hp) * k[4] : 0)) * Math.min(1, t / 0.0008) * vel; }
    return kind === 'boom' ? filt(out, 'lp', 900) : out;
  },
  snare(vel, kind = 'pop') {
    const dark = kind === 'lofi', n = sec(0.45), out = new Float32Array(n), bp = svf(), hp = svf(); bp.set(dark ? 1800 : 2800, 0.6); hp.set(dark ? 700 : 1100, 0.7);
    let p1 = 0, p2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR, tone = (sn(p1) * 0.55 + sn(p2) * 0.3) * Math.exp(-t / 0.07); p1 += 185 / SR; p2 += 330 / SR;
      bp.run(noise()); hp.run(bp.bp);
      out[i] = (tone + hp.hp * 1.4 * Math.exp(-t / (dark ? 0.16 : 0.13))) * Math.min(1, t / 0.0007) * vel;
    }
    return dark ? filt(out, 'lp', 4200) : out;
  },
  clap(vel) {
    const n = sec(0.35), out = new Float32Array(n), F = svf(); F.set(1250, 1.4);
    for (let i = 0; i < n; i++) { const t = i / SR; let e = 0; for (const o of [0, 0.009, 0.018]) if (t >= o) e = Math.max(e, Math.exp(-(t - o) / 0.0045)); if (t > 0.024) e = Math.max(e, 0.55 * Math.exp(-(t - 0.024) / 0.11)); F.run(noise()); out[i] = F.bp * e * vel * 2.2; }
    return out;
  },
  hat(vel, open = false, kind = 'metal') {
    const dec = open ? 0.24 : 0.034, n = sec(dec * 5), F = svf(), H = svf(); F.set(kind === 'soft' ? 8000 : 10000, 0.9); H.set(kind === 'soft' ? 6000 : 7500, 0.7);
    const m = kind === 'soft' ? null : metal(n, 1.7), out = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i / SR, x = m ? m[i] * 0.7 + noise() * 0.35 : noise(); F.run(x); H.run(F.bp); out[i] = H.hp * Math.exp(-t / dec) * Math.min(1, t / 0.0005) * vel * (kind === 'soft' ? 0.7 : 1); }
    return out;
  },
  ride(vel) {
    const n = sec(1.6), m = metal(n, 2.4), out = new Float32Array(n), H = svf(); H.set(4500, 0.6); let pb = 0;
    for (let i = 0; i < n; i++) { const t = i / SR; H.run(m[i] * 0.6 + noise() * 0.25); pb += 2650 / SR; out[i] = (H.hp * Math.exp(-t / 0.45) + 0.18 * sn(pb) * Math.exp(-t / 0.12)) * Math.min(1, t / 0.0006) * vel * 0.5; }
    return out;
  },
  brush(vel, swish = false) {
    const n = sec(swish ? 0.5 : 0.3), out = new Float32Array(n), F = svf(); F.set(swish ? 4500 : 6000, 0.5);
    for (let i = 0; i < n; i++) { const t = i / SR, e = swish ? Math.sin(Math.PI * Math.min(1, t / 0.45)) * 0.5 : Math.min(1, t / 0.004) * Math.exp(-t / 0.08); F.run(noise()); out[i] = (F.bp + F.hp * 0.3) * e * vel; }
    return out;
  },
  rim(vel) {
    const n = sec(0.08), out = new Float32Array(n); let a = 0, b = 0;
    for (let i = 0; i < n; i++) { const t = i / SR; out[i] = (sn(a) * Math.exp(-t / 0.012) * 0.7 + sn(b) * Math.exp(-t / 0.025) * 0.4 + (t < 0.002 ? noise() * 0.6 : 0)) * vel; a += 1720 / SR; b += 470 / SR; }
    return out;
  },
  shaker(vel) {
    const n = sec(0.12), out = new Float32Array(n), F = svf(); F.set(6500, 0.7);
    for (let i = 0; i < n; i++) { const t = i / SR, e = Math.min(1, t / 0.012) * Math.exp(-t / 0.035); F.run(noise()); out[i] = F.hp * e * vel * 0.8; }
    return out;
  },
  crash(vel, len = 2.2) {
    const n = sec(len), m = metal(n, 3.1), out = new Float32Array(n), H = svf(); H.set(5000, 0.6);
    for (let i = 0; i < n; i++) { const t = i / SR; H.run(m[i] * 0.4 + noise() * 0.6); out[i] = H.hp * Math.exp(-t / (len * 0.3)) * Math.min(1, t / 0.001) * vel * 0.6; }
    return out;
  },
  // a riser: noise through a band-pass that climbs, swelling, over len seconds
  riser(vel, len) {
    const n = sec(len), out = new Float32Array(n), F = svf();
    for (let i = 0; i < n; i++) { const u = i / n; if ((i & 31) === 0) F.set(300 * Math.pow(30, u), 2.2); F.run(noise()); out[i] = F.bp * u * u * vel; }
    return out;
  },
};

// ---------------------------------------------------------------- the mix: buses, sends, the room, the master
function Mix(seconds) {
  const n = Math.ceil(seconds * SR), buses = {};
  const M = {
    n, buses, kicks: [],
    bus(name, o = {}) { if (!buses[name]) buses[name] = Object.assign({ L: new Float32Array(n), R: new Float32Array(n), gain: 1, rev: 0, dly: 0, sc: 0, hp: 0, lp: 0, chorus: 0, trem: 0, sat: 0 }, o); return buses[name]; },
    add(name, t, mono, pan = 0, gain = 1) {
      const b = M.bus(name), i0 = Math.round(t * SR), gl = Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2 * gain, gr = Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2 * gain;
      for (let i = 0; i < mono.length; i++) { const j = i0 + i; if (j < 0) continue; if (j >= n) break; b.L[j] += mono[i] * gl; b.R[j] += mono[i] * gr; }
    },
    addSt(name, t, [L, Rr], gain = 1) {
      const b = M.bus(name), i0 = Math.round(t * SR);
      for (let i = 0; i < L.length; i++) { const j = i0 + i; if (j < 0) continue; if (j >= n) break; b.L[j] += L[i] * gain; b.R[j] += Rr[i] * gain; }
    },
  };
  return M;
}
// Freeverb's design (public domain): eight damped feedback combs and four allpasses a side, the right a little longer
function freeverb(L, Rr, room = 0.8, damp = 0.4) {
  const C = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], A = [556, 441, 341, 225], SP = 23, n = L.length;
  const side = (input, spread) => {
    const out = new Float32Array(n), combs = C.map(d => ({ b: new Float32Array(d + spread), i: 0, z: 0 })), aps = A.map(d => ({ b: new Float32Array(d + spread), i: 0 }));
    const fb = room * 0.28 + 0.7;
    for (let i = 0; i < n; i++) {
      const x = input[i] * 0.015; let s = 0;
      for (const c of combs) { const y = c.b[c.i]; c.z = y * (1 - damp) + c.z * damp; c.b[c.i] = x + c.z * fb; if (++c.i >= c.b.length) c.i = 0; s += y; }
      for (const a of aps) { const bo = a.b[a.i], y = -s + bo; a.b[a.i] = s + bo * 0.5; if (++a.i >= a.b.length) a.i = 0; s = y; }
      out[i] = s * 3; // (Freeverb's wet scale)
    }
    return out;
  };
  return [side(L, 0), side(Rr, SP)];
}
// a ping-pong echo: time in seconds, feedback darkened each time round
function echo(L, Rr, time, fb = 0.38, lp = 3200) {
  const n = L.length, d = Math.round(time * SR), bl = new Float32Array(d), br = new Float32Array(d), oL = new Float32Array(n), oR = new Float32Array(n), fl = onePole(lp), fr = onePole(lp);
  let w = 0;
  for (let i = 0; i < n; i++) {
    const yl = bl[w], yr = br[w];
    bl[w] = fl((L[i] + Rr[i]) * 0.5 + yr * fb); br[w] = fr(yl * fb);
    oL[i] = yl; oR[i] = yr; if (++w >= d) w = 0;
  }
  return [oL, oR];
}
function chorus(L, Rr, depth = 0.5) { // a short delay that sways, each side the other way
  const n = L.length, N = 2048, bl = new Float32Array(N), br = new Float32Array(N); let w = 0, p = 0;
  for (let i = 0; i < n; i++) {
    bl[w] = L[i]; br[w] = Rr[i];
    const m = 0.5 + 0.5 * sn(p), dl = SR * (0.008 + 0.004 * depth * m), dr = SR * (0.008 + 0.004 * depth * (1 - m));
    const rd = (b, dd) => { const rp = w - dd + N, i0 = Math.floor(rp), f = rp - i0; return b[i0 % N] + (b[(i0 + 1) % N] - b[i0 % N]) * f; };
    L[i] = L[i] * 0.75 + rd(bl, dl) * 0.45; Rr[i] = Rr[i] * 0.75 + rd(br, dr) * 0.45;
    p += 0.6 / SR; w = (w + 1) % N;
  }
}
// A tape: wow and flutter (a delay that drifts), its saturation, its top rolled off. A record: crackle and hiss
function tape(L, Rr, o) {
  const n = L.length, N = 4096, bl = new Float32Array(N), br = new Float32Array(N), fl = onePole(o.lp || 5200), fr = onePole(o.lp || 5200); let w = 0, p1 = R(), p2 = R();
  for (let i = 0; i < n; i++) {
    bl[w] = L[i]; br[w] = Rr[i];
    const d = SR * (0.012 + (o.wow ?? 1) * (0.0022 * sn(p1) + 0.00025 * sn(p2)));
    p1 += 0.47 / SR; p2 += 6.3 / SR;
    const rp = w - d + N, i0 = Math.floor(rp), f = rp - i0;
    L[i] = Math.tanh(fl(bl[i0 % N] + (bl[(i0 + 1) % N] - bl[i0 % N]) * f) * 1.3) / 1.3;
    Rr[i] = Math.tanh(fr(br[i0 % N] + (br[(i0 + 1) % N] - br[i0 % N]) * f) * 1.3) / 1.3;
    w = (w + 1) % N;
  }
}
function vinyl(L, Rr, amount) {
  const n = L.length, h = svf(), hl = svf(); h.set(1500, 0.7); hl.set(5000, 0.7);
  for (let i = 0; i < n; i++) {
    hl.run(noise()); let x = hl.lp * 0.0035 * amount;
    if (R() < 7 / SR * amount) { const a = rnd(0.02, 0.12) * amount * (R() < 0.1 ? 2.5 : 1); x += a * (R() < 0.5 ? 1 : -1); }
    h.run(x); L[i] += h.hp; Rr[i] += h.hp * 0.9;
  }
}
// the whole mix down to two channels
function master(M, o = {}) {
  const n = M.n, L = new Float32Array(n), Rr = new Float32Array(n), revL = new Float32Array(n), revR = new Float32Array(n), dlyL = new Float32Array(n), dlyR = new Float32Array(n);
  // the sidechain: every kick pulls the buses that ask for it down and lets them back up
  const sc = new Float32Array(n).fill(1);
  if (M.kicks.length) for (const t of M.kicks) { const i0 = Math.round(t * SR); for (let i = 0; i < sec(0.3) && i0 + i < n; i++) { const u = i / SR, g = u < 0.004 ? 1 - u / 0.004 : 1 - Math.exp(-(u - 0.004) / 0.085); sc[i0 + i] = Math.min(sc[i0 + i], g); } }
  for (const name in M.buses) {
    const b = M.buses[name];
    if (b.hp) { filt(b.L, 'hp', b.hp); filt(b.R, 'hp', b.hp); }
    if (b.lp) { filt(b.L, 'lp', b.lp); filt(b.R, 'lp', b.lp); }
    if (b.chorus) chorus(b.L, b.R, b.chorus);
    let tp = R();
    for (let i = 0; i < n; i++) {
      let l = b.L[i], r = b.R[i];
      if (b.trem) { const m = sn(tp); tp += b.trem / SR; l *= 1 - 0.35 * (0.5 + 0.5 * m); r *= 1 - 0.35 * (0.5 - 0.5 * m); }
      if (b.sat) { l = Math.tanh(l * b.sat) / b.sat; r = Math.tanh(r * b.sat) / b.sat; }
      const g = b.gain * (b.sc ? 1 - b.sc * (1 - sc[i]) : 1); l *= g; r *= g;
      L[i] += l; Rr[i] += r; revL[i] += l * b.rev; revR[i] += r * b.rev; dlyL[i] += l * b.dly; dlyR[i] += r * b.dly;
    }
    b.L = b.R = null;
  }
  if (o.dly) { const [eL, eR] = echo(dlyL, dlyR, o.dly, o.dlyFb ?? 0.38, o.dlyLp ?? 3200); for (let i = 0; i < n; i++) { L[i] += eL[i]; Rr[i] += eR[i]; revL[i] += (eL[i] + eR[i]) * 0.15; revR[i] += (eL[i] + eR[i]) * 0.15; } }
  const [wL, wR] = freeverb(revL, revR, o.room ?? 0.8, o.damp ?? 0.4), wet = o.wet ?? 1;
  for (let i = 0; i < n; i++) { L[i] += wL[i] * wet; Rr[i] += wR[i] * wet; }
  if (o.tape) tape(L, Rr, o.tape);
  if (o.vinyl) vinyl(L, Rr, o.vinyl);
  filt(L, 'hp', 28); filt(Rr, 'hp', 28);
  if (o.lp) { filt(L, 'lp', o.lp); filt(Rr, 'lp', o.lp); }
  // glue: a slow compressor on the sum, then a soft ceiling
  let env = 0; const at = Math.exp(-1 / (0.01 * SR)), rl = Math.exp(-1 / (0.25 * SR)), th = o.th ?? 0.25, ratio = o.ratio ?? 2.2;
  for (let i = 0; i < n; i++) { const x = Math.max(Math.abs(L[i]), Math.abs(Rr[i])); env = x > env ? x + (env - x) * at : x + (env - x) * rl; const g = env > th ? Math.pow(env / th, 1 / ratio - 1) : 1; L[i] *= g; Rr[i] *= g; }
  // the fades a song's file has: in from nothing, out at its end
  const fi = sec(o.fadeIn ?? 0.01), fo = sec(o.fadeOut ?? 3);
  for (let i = 0; i < fi && i < n; i++) { L[i] *= i / fi; Rr[i] *= i / fi; }
  for (let i = 0; i < fo && i < n; i++) { const k = i / fo, j = n - 1 - i; L[j] *= k * k; Rr[j] *= k * k; }
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rr[i]));
  const s = peak > 0 ? 0.7 / peak : 1; for (let i = 0; i < n; i++) { L[i] *= s; Rr[i] *= s; } // (the level is set by the encoder's loudness pass: radio_render.js)
  return { L, R: Rr };
}

// ---------------------------------------------------------------- harmony
const Q = { maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], 9: [0, 4, 7, 10, 14],
  '7sus': [0, 5, 7, 10, 14], 13: [0, 4, 10, 14, 21], '7b9': [0, 4, 7, 10, 13], '7alt': [0, 4, 10, 13, 15], m6: [0, 3, 7, 9, 14], 6: [0, 4, 7, 9, 14], m11: [0, 3, 7, 10, 14, 17],
  add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], m: [0, 3, 7], M: [0, 4, 7], mmaj7: [0, 3, 7, 11], sus2: [0, 2, 7] };
const MAJ = [0, 2, 4, 5, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10];
// a progression written bar by bar: each bar a list of [root in semitones over the key, quality, beats]
function chordsOf(key, bars) { const out = []; let at = 0; for (const bar of bars) for (const [r, q, b] of bar) { out.push({ at, beats: b, root: key + r, q, iv: Q[q] }); at += b; } return out; }
const pc = m => ((m % 12) + 12) % 12;
const near = (p, c) => { let m = c - pc(c - p); if (c - m > 6) m += 12; return m; };
// each chord tone to the voice that has least way to go (music.js voiceLead)
function voice(prev, pcs, centre) {
  let v;
  if (prev && prev.length === pcs.length) {
    const left = pcs.slice(); v = prev.map(p => { let bi = 0, bd = 99; left.forEach((q, i) => { const d = Math.abs(near(q, p) - p); if (d < bd) { bd = d; bi = i; } }); return near(left.splice(bi, 1)[0], p); });
  } else v = pcs.map(q => near(q, centre));
  for (let i = 0; i < v.length; i++) { while (v[i] < centre - 8) v[i] += 12; while (v[i] > centre + 10) v[i] -= 12; if (v.indexOf(v[i]) < i) v[i] += 12; }
  return v.sort((a, b) => a - b);
}
// the notes a melody may use over a chord: its own tones, and the key's that do not rub a semitone against them
function tonesFor(ch, scale, key) {
  const own = ch.iv.map(x => pc(ch.root + x)), sc = scale.map(x => pc(key + x)).filter(p => own.includes(p) || !own.some(q => Math.abs(((p - q + 18) % 12) - 6) === 5));
  return { own, all: [...new Set(own.concat(sc))].sort((a, b) => a - b) };
}
function snapTo(m, set) { let best = m, bd = 99; for (let d = -6; d <= 6; d++) if (set.includes(pc(m + d)) && Math.abs(d) < bd) { bd = Math.abs(d); best = m + d; } return best; }
function stepIn(m, set, dir) { for (let d = 1; d <= 4; d++) if (set.includes(pc(m + d * dir))) return m + d * dir; return m; }

// A melody: a two-bar motif (its rhythm from a few of the idiom's, its pitches a walk on the chord's tones), said,
// answered a step away, said again, and closed on a long chord tone. beats: the song's chords; from, bars: where and how long
const RHYTHMS = { // in sixteenths: [start, length]
  pop: [[[0, 3], [3, 3], [6, 2], [8, 4], [14, 2], [16, 3], [19, 3], [22, 6]], [[2, 2], [4, 2], [6, 4], [10, 2], [12, 4], [18, 2], [20, 2], [22, 8]], [[0, 2], [2, 2], [4, 4], [10, 2], [12, 2], [14, 6], [22, 2], [24, 6]]],
  swing: [[[0, 4], [4, 2], [6, 2], [8, 6], [14, 2], [16, 4], [20, 2], [22, 10]], [[2, 2], [4, 2], [6, 2], [8, 4], [12, 4], [16, 2], [18, 2], [20, 12]]],
  ballad: [[[0, 6], [6, 2], [8, 8], [16, 4], [20, 4], [24, 8]], [[4, 4], [8, 4], [12, 4], [16, 12], [28, 4]]],
  sparse: [[[0, 4], [6, 2], [8, 8], [20, 4], [24, 8]], [[2, 2], [4, 6], [12, 4], [18, 2], [20, 10]]],
};
function melody(chords, opt) {
  const { key, scale, from, bars, centre = 72, style = 'pop', bpb = 4, vel = 0.7, range = 7 } = opt, out = [], rh = pick(RHYTHMS[style]), steps = bpb * 4;
  const chAt = b => { let c = chords[0]; for (const x of chords) if (x.at <= b + 1e-6) c = x; return c; };
  let m = centre, motif = null;
  for (let p = 0; p < bars; p += 2) {
    const phrase = (p / 2) % 4, base = from + p * bpb, last = phrase === 3 || p + 2 >= bars;
    if (phrase === 0 || !motif) { // a new motif: its contour drawn now and kept
      motif = rh.map(([s], i) => (i === 0 ? 0 : pick([-2, -1, -1, 1, 1, 2, 0])));
    }
    if (phrase === 1) m = centre + pick([-3, 2, 4]); if (phrase === 2) m = centre + pick([0, 2]);
    rh.forEach(([s, l], i) => {
      if (last && s >= steps + 4) return; // (the close: the second bar held)
      const b = base + s / 4, ch = chAt(b), T = tonesFor(ch, scale, key), strong = s % 4 === 0;
      if (i === 0) m = snapTo(m, T.own); else { const dir = Math.sign(motif[i]) || (m > centre ? -1 : 1); for (let k = 0; k < Math.abs(motif[i]) || k < 1 && motif[i] === 0; k++) m = motif[i] === 0 ? m : stepIn(m, T.all, dir); if (strong) m = snapTo(m, T.own); }
      if (m > centre + range) m = snapTo(m - 12, T.own); if (m < centre - range) m = snapTo(m + 12, T.own);
      let len = l / 4; if (last && s >= steps - 4 && s < steps + 4) len = Math.max(len, (steps * 2 - s) / 4 - 0.5);
      out.push({ b, len: len * 0.92, m: last && i === rh.length - 1 ? snapTo(m, [pc(ch.root), pc(ch.root + ch.iv[1])]) : m, v: vel * (strong ? 1 : 0.85) * rnd(0.9, 1.05) });
    });
  }
  return out;
}

// ---------------------------------------------------------------- time
// beat -> seconds, with swing on the offbeats of the eighths (sw8) or the sixteenths (sw16), and a hand's looseness
function clock(bpm, o = {}) {
  const spb = 60 / bpm, sw8 = o.sw8 || 0.5, sw16 = o.sw16 || 0.5, start = o.start || 0;
  return (b, loose = 0) => {
    const w = Math.floor(b), f = b - w;
    let g = f;
    if (sw8 !== 0.5) g = f < 0.5 ? f / 0.5 * sw8 : sw8 + (f - 0.5) / 0.5 * (1 - sw8);
    else if (sw16 !== 0.5) { const h = Math.floor(f * 2) / 2, q = (f - h) * 2; g = h + (q < 0.5 ? q / 0.5 * sw16 : sw16 + (q - 0.5) / 0.5 * (1 - sw16)) / 2; }
    return start + (w + g) * spb + (loose ? rnd(-loose, loose) : 0);
  };
}

// ---------------------------------------------------------------- the stations
// Every song: an intro, its A and B, A again, an outro; the station's sound in its instruments and its mix
const STATIONS = [
  { id: 'avenue', freq: '82.4', colour: '#ffb37a', style: 'city pop and AOR after dark: a slap bass, a funk guitar, tine keys and brass',
    songs: [
      { title: 'Glass Avenue', by: 'Sakuragaoka Lights', key: 5, bpm: 96, seed: 11, feel: 'funk', lead: 'synth',
        A: [[[5, 'maj7', 4]], [[4, '7', 4]], [[9, 'm7', 4]], [[7, 'm7', 2], [0, '9', 2]], [[5, 'maj7', 4]], [[4, '7b9', 4]], [[9, 'm7', 2], [7, 'm7', 2]], [[2, 'm7', 2], [7, '7sus', 2]]],
        B: [[[2, 'm7', 4]], [[7, '9', 4]], [[4, 'm7', 4]], [[9, '7', 4]], [[2, 'm7', 4]], [[7, '9', 4]], [[5, 'maj7', 2], [4, 'm7', 2]], [[2, 'm7', 2], [7, '7sus', 2]]] },
      { title: 'Last Train, Slow Lane', by: 'Hotel Lumen', key: 1, bpm: 74, seed: 23, feel: 'ballad', lead: 'piano', form: { intro: 2, outro: 4, a2: false },
        A: [[[0, 'maj9', 4]], [[9, 'm9', 4]], [[2, 'm9', 4]], [[7, '13', 4]], [[0, 'maj9', 4]], [[9, 'm9', 4]], [[5, 'maj7', 2], [7, '7sus', 2]], [[0, 'maj9', 4]]],
        B: [[[5, 'maj7', 4]], [[7, '7', 4]], [[4, 'm7', 4]], [[9, 'm7', 4]], [[2, 'm7', 4]], [[7, '7', 4]], [[5, 'maj7', 4]], [[7, '7sus', 4]]] },
      { title: 'Neon in the Rain', by: 'Mirror Coast', key: 3, bpm: 122, seed: 37, feel: 'disco', lead: 'brass', minor: true, form: { intro: 8, outro: 8, a2: true },
        A: [[[9, 'm7', 4]], [[2, 'm7', 4]], [[7, '9', 4]], [[0, 'maj7', 4]], [[5, 'maj7', 4]], [[11, 'm7b5', 2], [4, '7', 2]], [[9, 'm7', 4]], [[9, 'm7', 2], [7, '7sus', 2]]],
        B: [[[5, 'maj7', 4]], [[4, 'm7', 4]], [[2, 'm7', 4]], [[0, 'maj7', 4]], [[5, 'maj7', 4]], [[4, '7', 4]], [[9, 'm7', 2], [7, 'm7', 2]], [[2, 'm7', 2], [7, '7sus', 2]]] },
    ] },
  { id: 'kissa', freq: '79.6', colour: '#e9c48f', style: 'late-night jazz from a coffee house down a flight of stairs: a piano trio, vibes, a record',
    songs: [
      { title: 'Basement, 11 p.m.', by: 'Shinonome Trio', key: 1, bpm: 66, seed: 41, feel: 'ballad', lead: 'vibes', form: { intro: 2, outro: 2, a2: false },
        A: [[[0, 'maj7', 4]], [[9, '7b9', 4]], [[2, 'm9', 4]], [[7, '13', 4]], [[4, 'm7', 2], [9, '7b9', 2]], [[2, 'm7', 2], [7, '7', 2]], [[0, '6', 2], [9, 'm7', 2]], [[2, 'm7', 2], [7, '7alt', 2]]],
        B: [[[5, 'maj7', 4]], [[5, 'm6', 4]], [[4, 'm7', 4]], [[9, '7b9', 4]], [[2, 'm9', 4]], [[7, '13', 4]], [[0, 'maj7', 4]], [[2, 'm7', 2], [7, '7alt', 2]]] },
      { title: 'Coffee After the Last Train', by: 'The Dogenzaka Four', key: 0, bpm: 112, seed: 53, feel: 'swing', lead: 'piano', minor: true,
        A: [[[0, 'm7', 4]], [[5, 'm7', 4]], [[0, 'm7', 4]], [[0, 'm7', 4]], [[5, 'm9', 4]], [[5, 'm9', 4]], [[0, 'm7', 4]], [[0, 'm7', 4]], [[8, '7', 4]], [[7, '7alt', 4]], [[0, 'm7', 2], [8, '7', 2]], [[2, 'm7b5', 2], [7, '7alt', 2]]],
        B: null },
      { title: 'Umbrella Bossa', by: 'Yoru Ensemble', key: 7, bpm: 138, seed: 67, feel: 'bossa', lead: 'guitar',
        A: [[[0, 'maj7', 4]], [[0, 'maj7', 4]], [[2, '9', 4]], [[2, '9', 4]], [[2, 'm7', 4]], [[1, '7', 4]], [[0, 'maj7', 4]], [[1, '7', 4]]],
        B: [[[5, 'maj7', 4]], [[5, 'maj7', 4]], [[6, '9', 4]], [[6, '9', 4]], [[7, 'm7', 4]], [[3, '9', 4]], [[2, 'm7', 4]], [[7, '7b9', 4]]] },
    ] },
  { id: 'drizzle', freq: '85.9', colour: '#9fc3e8', style: 'lo-fi beats for the rain on the windscreen: a worn tape, a record, a felt-soft piano',
    songs: [
      { title: 'window seat', by: 'tsubu', key: 8, bpm: 78, seed: 71, feel: 'boombap', lead: 'guitar',
        A: [[[0, 'maj9', 4]], [[7, 'm9', 4]], [[5, 'm9', 4]], [[3, 'maj7', 2], [10, '13', 2]]], B: [[[1, 'maj7', 4]], [[0, 'm7', 4]], [[10, 'm9', 4]], [[3, '7sus', 4]]] },
      { title: 'puddle light', by: 'hum', key: 2, bpm: 90, seed: 83, feel: 'jazzhop', lead: 'vibes', minor: true, form: { intro: 2, outro: 4, a2: true },
        A: [[[0, 'm9', 4]], [[5, 'm9', 4]], [[10, '13', 4]], [[3, 'maj7', 4]]], B: [[[8, 'maj7', 4]], [[7, 'm7', 4]], [[0, 'm9', 4]], [[7, '7alt', 4]]] },
      { title: 'kerbside, 2 a.m.', by: 'nanao', key: 5, bpm: 62, seed: 97, feel: 'ambient', lead: 'piano', form: { intro: 2, outro: 2, a2: false },
        A: [[[9, 'm9', 4]], [[5, 'maj9', 4]], [[2, 'm11', 4]], [[4, '7b9', 4]]], B: [[[5, 'maj7', 4]], [[7, '6', 4]], [[4, 'm7', 4]], [[9, 'm9', 4]]] },
    ] },
  { id: 'scramble', freq: '90.1', colour: '#7ee0d2', style: 'electronic from the crossing: a four-to-the-floor kick, a bass that pumps, arpeggios in the echo',
    songs: [
      { title: 'Green Man', by: 'Signal Phase', key: 9, bpm: 126, seed: 101, kind: 'melodic', feel: 'melodic', lead: 'arp',
        A: [[[0, 'm', 4]], [[8, 'M', 4]], [[3, 'M', 4]], [[10, 'M', 4]]], B: [[[5, 'm', 4]], [[8, 'M', 4]], [[3, 'M', 4]], [[7, 'M', 4]]] },
      { title: 'After the Last Bus', by: 'Night Grid', key: 5, bpm: 116, seed: 113, kind: 'deep', feel: 'deep', lead: 'stab',
        A: [[[0, 'm9', 4]], [[0, 'm9', 4]], [[5, 'm9', 4]], [[3, 'maj7', 2], [10, '7sus', 2]]], B: [[[8, 'maj7', 4]], [[7, 'm7', 4]], [[5, 'm9', 4]], [[10, '7sus', 4]]] },
      { title: 'Overpass', by: 'Lane Change', key: 2, bpm: 104, seed: 127, kind: 'drive', feel: 'drive', lead: 'synth',
        A: [[[0, 'm', 4]], [[10, 'M', 4]], [[8, 'M', 4]], [[7, 'M', 4]]], B: [[[5, 'm', 4]], [[3, 'M', 4]], [[10, 'M', 4]], [[7, 'M', 4]]] },
    ] },
];

// a song's plan: intro, A, B, A, outro; bars of four beats (A and B as written, repeated to eight bars)
function plan(song) {
  const F = Object.assign({ intro: 4, outro: 4, a2: true }, song.form), introBars = F.intro, outroBars = F.outro;
  const A = song.A, B = song.B || song.A;
  const pad8 = s => s.length >= 8 ? s : s.concat(s).slice(0, Math.max(8, s.length));
  const a = pad8(A), b = pad8(B), sections = [], bars = [];
  const add = (name, list) => { sections.push({ name, from: bars.length, bars: list.length }); bars.push(...list); };
  add('intro', a.slice(0, introBars)); add('A', a); add('B', b); if (F.a2) add('A2', a); add('outro', a.concat(a).slice(0, outroBars));
  return { sections, bars };
}
const sect = (P, bar) => P.sections.find(s => bar >= s.from && bar < s.from + s.bars);

// ---------------------------------------------------------------- AVENUE 82.4: city pop
// A station of one genre plays more than one song: the uptempo funk with its slap bass and synth lead, the AOR ballad on a
// piano over a half-time kit, the minor-key disco with four on the floor, octave bass and a brass lead
function avenue(M, song, t0) { return song.feel === 'ballad' ? avenueBallad(M, song, t0) : song.feel === 'disco' ? avenueDisco(M, song, t0) : avenueFunk(M, song, t0); }
function avenueBallad(M, song, t0) {
  const T = clock(song.bpm, { start: t0, sw16: 0.52 }), key = 48 + song.key, P = plan(song), C = chordsOf(key, P.bars), beats = P.bars.length * 4, spb = 60 / song.bpm;
  M.bus('drums', { gain: 0.7, rev: 0.1 }); M.bus('snare', { gain: 0.7, rev: 0.55 }); M.bus('bass', { gain: 0.8, sat: 1.2 }); M.bus('keys', { gain: 0.45, rev: 0.3, chorus: 0.5 });
  M.bus('strings', { gain: 0.5, rev: 0.5 }); M.bus('lead', { gain: 0.7, rev: 0.32 });
  const chAt = b => { let c = C[0]; for (const x of C) if (x.at <= b + 1e-6) c = x; return c; };
  for (let bar = 0; bar < P.bars.length; bar++) {
    const S = sect(P, bar), b0 = bar * 4, intro = S.name === 'intro', ch = chAt(b0), ch2 = chAt(b0 + 2), nx = chAt(b0 + 4);
    // a half-time kit: the kick on the one and before three, the snare on three in a big room, soft eighths on the hat
    if (!intro) for (let s = 0; s < 16; s += 2) {
      const b = b0 + s / 4;
      if (s === 0 || (s === 10 && bar % 2)) M.add('drums', T(b, 0.004), D.kick(0.85, 'pop'));
      if (s === 8) M.add('snare', T(b, 0.004), D.snare(0.8));
      M.add('drums', T(b, 0.004), D.hat(s % 4 ? 0.12 : 0.2, false, 'soft'), 0.3);
    }
    // the bass held, the root and the fifth, a step into the next chord
    const r = 28 + pc(ch.root - 4) + 4, r2 = 28 + pc(ch2.root - 4) + 4;
    M.add('bass', T(b0, 0.004), V.ebass(mtof(r), spb * 1.8, 0.85));
    M.add('bass', T(b0 + 2, 0.004), V.ebass(mtof(ch2 !== ch ? r2 : r + 7), spb * 1.4, 0.7));
    if (pc(nx.root) !== pc(ch2.root)) M.add('bass', T(b0 + 3.5, 0.004), V.ebass(mtof(28 + pc(nx.root - 4) + 4 - 1), spb * 0.45, 0.55));
    // the tine piano in rising eighths over each chord; strings under it from the first verse
    for (const [at, c] of [[0, ch], [2, ch2]]) {
      const v = voice(null, c.iv.map(x => pc(c.root + x)), 62);
      [0, 1, 2, 3].forEach(k => M.add('keys', T(b0 + at + k * 0.5, 0.006), V.ep(mtof(v[k % v.length] + (k === 3 ? 12 : 0)), spb * 1.6, 0.3, { bark: 0.8, long: 1.3 }), -0.3 + k * 0.15));
    }
    if (!intro) { const v = voice(null, ch.iv.slice(0, 4).map(x => pc(ch.root + x)), 60); v.forEach(m => M.addSt('strings', T(b0), V.pad(mtof(m), 4 * spb, 0.42, { att: 1.0, rel: 1.4, cut: 1900, det: [-5, 0, 5] }))); }
  }
  // the tune on an acoustic piano, held and sung
  for (const s of P.sections) if (s.name === 'A' || s.name === 'B') {
    const notes = melody(C, { key, scale: MAJ, from: s.from * 4, bars: s.bars, centre: s.name === 'B' ? 79 : 76, style: 'ballad', vel: 0.6, range: 8 });
    for (const n of notes) M.add('lead', T(n.b, 0.008), V.piano(mtof(n.m), n.len * spb, n.v, { pedal: true }), 0.1);
  }
  return { beats, T, fx: { room: 0.88, damp: 0.42, th: 0.3, ratio: 2 } };
}
function avenueDisco(M, song, t0) {
  const T = clock(song.bpm, { start: t0 }), key = 48 + song.key, P = plan(song), C = chordsOf(key, P.bars), beats = P.bars.length * 4, spb = 60 / song.bpm;
  M.bus('drums', { gain: 0.85, rev: 0.05 }); M.bus('snare', { gain: 0.65, rev: 0.2 }); M.bus('bass', { gain: 0.8, sat: 1.5 }); M.bus('gtr', { gain: 0.3, rev: 0.1, hp: 300 });
  M.bus('strings', { gain: 0.42, rev: 0.3 }); M.bus('clav', { gain: 0.36, rev: 0.12 }); M.bus('lead', { gain: 0.4, rev: 0.25, dly: 0.2 });
  const chAt = b => { let c = C[0]; for (const x of C) if (x.at <= b + 1e-6) c = x; return c; };
  for (let bar = 0; bar < P.bars.length; bar++) {
    const S = sect(P, bar), b0 = bar * 4, intro = S.name === 'intro' && bar < 4, ch = chAt(b0);
    // four on the floor, the clap and snare on two and four, the open hat off every beat, sixteenths on a shaker
    for (let s = 0; s < 16; s++) {
      const b = b0 + s / 4;
      if (s % 4 === 0) M.add('drums', T(b), D.kick(1, 'tight'));
      if (!intro && (s === 4 || s === 12)) { M.add('snare', T(b), D.snare(0.7)); M.add('snare', T(b), D.clap(0.5), 0.1); }
      if (s % 4 === 2) M.add('drums', T(b), D.hat(0.42, true), 0.25);
      else if (!intro) M.add('drums', T(b, 0.002), D.shaker(s % 2 ? 0.3 : 0.45), -0.3);
    }
    // the octave bass in eighths
    if (!intro) for (let e = 0; e < 8; e++) { const c = chAt(b0 + e / 2), r = 28 + pc(c.root - 4) + 4; M.add('bass', T(b0 + e / 2), V.ebass(mtof(e % 2 ? r + 12 : r), spb * 0.42, e % 2 ? 0.75 : 0.95)); }
    // strings stabbed off the beat, a clavinet's chop, the guitar's scratch
    const v = voice(null, ch.iv.slice(0, 4).map(x => pc(ch.root + x)), 66);
    if (!intro) for (const s of [6, 14]) v.forEach(m => M.addSt('strings', T(b0 + s / 4), V.pad(mtof(m), spb * 0.35, 0.6, { att: 0.015, rel: 0.25, cut: 3600, det: [-6, 0, 6] })));
    for (const s of [2, 10, 11]) v.slice(1).forEach(m => M.add('clav', T(b0 + s / 4, 0.002), V.pluck(mtof(m), spb * 0.2, 0.6, { cut: 3200, decay: 0.05 }), -0.35));
    if (!intro) for (let s = 1; s < 16; s += 2) v.slice(1, 3).forEach((m, i) => M.add('gtr', T(b0 + s / 4) + i * 0.004, V.string(mtof(m + 12), 0.05, 0.5, { mute: true, bright: 0.8 }), 0.45));
    if (S.from === bar && S.name !== 'intro') M.add('drums', T(b0), D.crash(0.45), -0.4);
  }
  // the tune on a brass section, its octave under it
  for (const s of P.sections) if (s.name === 'A' || s.name === 'B' || s.name === 'A2') {
    const notes = melody(C, { key, scale: MAJ, from: s.from * 4, bars: s.bars, centre: s.name === 'B' ? 74 : 71, style: 'pop', vel: 0.75 });
    for (const n of notes) { M.add('lead', T(n.b), V.brass(mtof(n.m), n.len * spb, n.v), 0.1); M.add('lead', T(n.b), V.brass(mtof(n.m - 12), n.len * spb, n.v * 0.6), -0.1); }
  }
  return { beats, T, fx: { dly: 0.5 * spb, room: 0.7, damp: 0.35, th: 0.22, ratio: 2.6 } };
}
function avenueFunk(M, song, t0) {
  const T = clock(song.bpm, { start: t0, sw16: 0.6 }), key = 48 + song.key, P = plan(song), C = chordsOf(key, P.bars), beats = P.bars.length * 4;
  M.bus('drums', { gain: 0.9, rev: 0.06 }); M.bus('snare', { gain: 0.75, rev: 0.32 }); M.bus('bass', { gain: 0.85, sat: 1.4 }); M.bus('gtr', { gain: 0.32, rev: 0.12, hp: 250 });
  M.bus('keys', { gain: 0.5, rev: 0.18, chorus: 0.6, trem: 4.5 }); M.bus('brass', { gain: 0.38, rev: 0.22 }); M.bus('strings', { gain: 0.5, rev: 0.4 }); M.bus('lead', { gain: 0.42, rev: 0.25, dly: 0.25 });
  const chAt = b => { let c = C[0]; for (const x of C) if (x.at <= b + 1e-6) c = x; return c; };
  let vprev = null;
  for (let bar = 0; bar < P.bars.length; bar++) {
    const S = sect(P, bar), b0 = bar * 4, intro = S.name === 'intro', fillBar = (bar - S.from) === S.bars - 1 && S.name !== 'outro';
    // drums: a tight kick on one and its pushes, the snare on two and four, sixteenths on a closed hat, an open hat before three
    for (let s = 0; s < 16; s++) {
      const b = b0 + s / 4;
      if ([0, 7, 10].includes(s) || (s === 14 && bar % 2)) M.add('drums', T(b, 0.002), D.kick(s === 0 ? 1 : 0.8, 'tight'));
      if (s === 4 || s === 12) M.add('snare', T(b, 0.002), D.snare(0.9));
      if (fillBar && s >= 13) M.add('snare', T(b), D.snare(0.35 + 0.15 * (s - 12)), -0.2);
      if ((!intro || bar >= 2) && s % 2 === 0) M.add('drums', T(b, 0.003), D.hat(s % 4 ? 0.3 : 0.42, s === 6 && bar % 2 === 1), 0.3); // (a shuffle's eighths)
    }
    if (S.from === bar && S.name !== 'intro') M.add('drums', T(b0), D.crash(0.5), -0.4);
    // bass: root, octave and fifth in sixteenths, a ghost before the next, an approach a semitone off the next chord's root
    for (const [s, what, len, v] of [[0, 'R', 0.6, 1], [3, 'R', 0.2, 0.45], [6, 'O', 0.2, 0.8], [8, 'R', 0.5, 0.9], [10, 'F', 0.2, 0.7], [11, 'O', 0.2, 0.85], [14, 'A', 0.22, 0.75]]) {
      const b = b0 + s / 4, ch = chAt(b), nx = chAt(b0 + 4), r = 28 + pc(ch.root - 4) + 4;
      const m = what === 'R' ? r : what === 'O' ? r + 12 : what === 'F' ? r + 7 : (pc(nx.root) !== pc(ch.root) ? 28 + pc(nx.root - 4) + 4 + pick([-1, 1]) : r + 7);
      M.add('bass', T(b, 0.002), V.ebass(mtof(m), len * 60 / song.bpm, v, { slap: what === 'O' }));
    }
    // keys: the chord, voice-led, on the one and pushed ahead of three; the guitar's muted sixteenths over it
    const ch1 = chAt(b0), ch2 = chAt(b0 + 2);
    for (const [s, len, ch] of [[0, 1.4, ch1], [6, 0.4, ch1], [10, 1.6, ch2]]) {
      const v = vprev = voice(vprev, ch.iv.slice(1).map(x => pc(ch.root + x)), 64);
      v.forEach((m, i) => M.add('keys', T(b0 + s / 4, 0.004) + i * 0.006, V.ep(mtof(m), len * 60 / song.bpm, 0.42), -0.3));
    }
    if (!intro) for (let s = 0; s < 16; s++) {
      const b = b0 + s / 4, ch = chAt(b), accent = [2, 6, 10, 14].includes(s), v = voice(null, ch.iv.slice(1, 4).map(x => pc(ch.root + x)), 67);
      v.forEach((m, i) => M.add('gtr', T(b, 0.002) + i * 0.004, V.string(mtof(m), 0.05, accent ? 0.9 : 0.45, { mute: !accent || s % 4 !== 2, bright: 0.8, t60: 0.3 }), 0.45));
    }
    // brass: a stab at a section's start and one pushed into the next bar
    if (!intro && (S.from === bar || fillBar)) {
      const ch = fillBar ? chAt(b0 + 4) : ch1, at = fillBar ? b0 + 3.5 : b0, v = voice(null, ch.iv.slice(1, 4).map(x => pc(ch.root + x)), 72);
      v.forEach(m => M.add('brass', T(at), V.brass(mtof(m), 0.22, 0.8), 0.15));
    }
    if (S.name === 'B') { const v = voice(null, ch1.iv.slice(0, 4).map(x => pc(ch1.root + x)), 62); v.forEach(m => M.addSt('strings', T(b0), V.pad(mtof(m), 4 * 60 / song.bpm, 0.5, { att: 0.5, cut: 2600, det: [-6, 0, 6] }))); }
  }
  // the lead: A's tune said twice, B's its answer
  let last = 0;
  for (const s of P.sections) if (s.name !== 'intro' && s.name !== 'outro') {
    const notes = melody(C, { key, scale: MAJ, from: s.from * 4, bars: s.bars, centre: s.name === 'B' ? 77 : 74, style: 'pop', vel: 0.7 });
    for (const n of notes) { M.add('lead', T(n.b, 0.004), V.lead(mtof(n.m), n.len * 60 / song.bpm, n.v, { from: last ? mtof(last) : 0, cut: 3000 }), 0.05); last = n.m; }
  }
  for (let b = 0; b < beats; b += 1) M.kicks.push(T(b));
  return { beats, T, fx: { dly: 0.75 * 60 / song.bpm, room: 0.78, damp: 0.35, th: 0.22, ratio: 2.5 } };
}

// ---------------------------------------------------------------- KISSA TSUKI 79.6: jazz
function kissa(M, song, t0) {
  const feel = song.feel, sw = feel === 'swing' ? 0.64 : feel === 'ballad' ? 0.6 : 0.5, T = clock(song.bpm, { start: t0, sw8: sw }), key = 48 + song.key;
  const P = plan(song), C = chordsOf(key, P.bars), beats = P.bars.length * 4, scale = song.minor ? DOR : MAJ;
  M.bus('kit', { gain: 0.55, rev: 0.12 }); M.bus('bass', { gain: 0.9, rev: 0.05 }); M.bus('piano', { gain: 0.75, rev: 0.16 }); M.bus('vibes', { gain: 0.55, rev: 0.24 }); M.bus('gtr', { gain: 0.6, rev: 0.12 });
  const chAt = b => { let c = C[0]; for (const x of C) if (x.at <= b + 1e-6) c = x; return c; };
  const spb = 60 / song.bpm;
  for (let bar = 0; bar < P.bars.length; bar++) {
    const S = sect(P, bar), b0 = bar * 4;
    // the kit: a ride's ding, ding-a; the hat's foot on two and four; brushes for a ballad; a bossa's cross-stick
    for (let q = 0; q < 4; q++) {
      const b = b0 + q;
      if (feel === 'swing') { M.add('kit', T(b, 0.004), D.ride(q % 2 ? 0.7 : 0.6), 0.35); if (q % 2) { M.add('kit', T(b + 0.5, 0.004), D.ride(0.45), 0.35); M.add('kit', T(b, 0.003), D.hat(0.35, false, 'soft'), -0.2); } M.add('kit', T(b, 0.004), D.kick(0.25, 'jazz')); }
      if (feel === 'ballad') { M.add('kit', T(b), D.brush(0.35, true), q % 2 ? 0.25 : -0.25); if (q % 2) M.add('kit', T(b, 0.006), D.brush(0.5), 0.1); }
      if (feel === 'bossa') { M.add('kit', T(b), D.shaker(0.5), 0.4); M.add('kit', T(b + 0.5), D.shaker(0.3), 0.4); if (q === 0 || q === 2) M.add('kit', T(b, 0.003), D.kick(0.45, 'jazz')); if (q === 1 || q === 3) M.add('kit', T(b + 0.5, 0.003), D.kick(0.3, 'jazz')); }
    }
    if (feel === 'bossa') for (const s of bar % 2 ? [2, 5, 8] : [0, 3, 6, 10, 12]) M.add('kit', T(b0 + s / 4), D.rim(0.55), -0.3);
    // the bass: walking in fours (in twos for the ballad's first chorus and the intro), a bossa's root and fifth
    const ch = chAt(b0), low = m => { let x = 33 + pc(m - 9); return x; };
    if (feel === 'bossa') {
      for (let q = 0; q < 4; q++) { const c = chAt(b0 + q), r = low(c.root); if (q === 0 || q === 2) M.add('bass', T(b0 + q), V.upright(mtof(q === 2 ? r + 7 : r), spb * 1.4, 0.8)); if (q === 1 || q === 3) M.add('bass', T(b0 + q + 0.5), V.upright(mtof(q === 3 ? r + 7 : r), spb * 0.45, 0.6)); }
    } else {
      const two = feel === 'ballad' && (S.name === 'intro' || S.name === 'A');
      for (let q = 0; q < 4; q += two ? 2 : 1) {
        const c = chAt(b0 + q), nx = chAt(b0 + q + (two ? 2 : 1)), r = low(c.root);
        let m = q === 0 || (two && q === 2) || chAt(b0 + q - 1) !== c ? r : q === 3 || (nx !== c) ? low(nx.root) + pick([-1, 1, -2]) : r + c.iv[q % c.iv.length];
        if (m > 52) m -= 12;
        M.add('bass', T(b0 + q, 0.006), V.upright(mtof(m), spb * (two ? 1.9 : 0.92), q === 0 ? 0.85 : 0.72));
      }
    }
    // the piano: shells and their colours, a hand's Charleston (on the one and the and of two) or a ballad's held chords
    const shell = c => { const r = 40 + pc(c.root - 4), third = c.iv[1], top = c.iv.slice(3).concat([c.iv[2] + 12]); return { lh: [r + third, r + c.iv[3 % c.iv.length]], rh: top.slice(0, 2).map(x => 55 + pc(c.root + x - 55 + 120)) }; };
    if (feel === 'bossa') {
      // the guitar instead: the thumb on the bass, the fingers on the chord in the bossa's push
      for (const [s, f] of [[0, 1], [3, 0], [6, 0], [8, 1], [11, 0], [14, 0]]) {
        const c = chAt(b0 + s / 4), v = voice(null, c.iv.slice(1, 4).map(x => pc(c.root + x)), 60);
        if (!f) v.forEach((m, i) => M.add('gtr', T(b0 + s / 4) + i * 0.008, V.string(mtof(m), spb * 0.6, 0.55, { bright: 0.35, t60: 1.4, damp: 0.6 }), 0.2));
      }
    } else {
      const hits = feel === 'ballad' ? [[0, 3.6]] : bar % 2 ? [[1.5, 0.4], [3.5, 0.8]] : [[0, 0.6], [1.5, 0.5]];
      for (const [at, len] of hits) { const c = chAt(b0 + at), s = shell(c); [...s.lh, ...s.rh].forEach((m, i) => M.add('piano', T(b0 + at, 0.008) + i * (feel === 'ballad' ? 0.03 : 0.004), V.piano(mtof(m), len * spb, feel === 'ballad' ? 0.38 : 0.32, { pedal: feel === 'ballad' }), -0.25 + i * 0.08)); }
    }
  }
  // the tune on the vibes (the bossa's and the ballad's) or the piano (the blues); the blues's second chorus a solo
  for (const s of P.sections) if (s.name !== 'intro' && s.name !== 'outro') {
    const lead = song.lead || (feel === 'swing' ? 'piano' : 'vibes');
    let notes;
    if (feel === 'swing' && s.name === 'B') notes = solo(C, { key, scale, from: s.from * 4, bars: s.bars, centre: 74 });
    else notes = melody(C, { key, scale, from: s.from * 4, bars: s.bars, centre: feel === 'ballad' ? 76 : 77, style: feel === 'ballad' ? 'ballad' : feel === 'swing' ? 'swing' : 'sparse', vel: 0.75, range: 8 });
    for (const n of notes) M.add(lead === 'guitar' ? 'gtr' : lead, T(n.b, 0.006), lead === 'vibes' ? V.vibes(mtof(n.m), n.len * spb, n.v) : lead === 'guitar' ? V.string(mtof(n.m - 12), n.len * spb, n.v * 0.9, { bright: 0.45, t60: 1.6, damp: 0.5, body: 1400 }) : V.piano(mtof(n.m), n.len * spb, n.v * 0.75), 0.2); // (the bossa's on the nylon guitar, an octave down)
  }
  return { beats, T, fx: { room: 0.62, damp: 0.55, th: 0.3, ratio: 1.8, lp: 9500, vinyl: 0.5 } };
}
// a solo: running eighths in phrases of one to three bars, chord tones on the beats, a semitone's approach now and then
function solo(chords, { key, scale, from, bars, centre }) {
  const out = [], chAt = b => { let c = chords[0]; for (const x of chords) if (x.at <= b + 1e-6) c = x; return c; };
  let b = from + rnd(0, 1) | 0, m = centre, dir = 1;
  while (b < from + bars * 4 - 1) {
    const len = pick([4, 6, 8, 10]);
    for (let k = 0; k < len && b < from + bars * 4 - 0.5; k++, b += 0.5) {
      const c = chAt(b), Tn = tonesFor(c, scale, key);
      if (b % 1 === 0) m = snapTo(m, Tn.own); else m = R() < 0.18 ? snapTo(m + dir * 2, Tn.own) - dir : stepIn(m, Tn.all, dir);
      if (m > centre + 9) dir = -1; if (m < centre - 8) dir = 1; if (R() < 0.15) dir = -dir;
      out.push({ b, len: 0.45, m, v: (b % 1 ? 0.7 : 0.62) * rnd(0.85, 1.1) });
    }
    b += pick([1, 1.5, 2, 2.5]);
  }
  return out;
}

// ---------------------------------------------------------------- DRIZZLE 85.9: lo-fi
function drizzle(M, song, t0) { return song.feel === 'jazzhop' ? drizzleJazz(M, song, t0) : song.feel === 'ambient' ? drizzleAmbient(M, song, t0) : drizzleBoom(M, song, t0); }
// the jazz-hop: straight sixteenths, a cross-stick for a snare, a double bass, a piano comping, the tune on vibes
function drizzleJazz(M, song, t0) {
  const T = clock(song.bpm, { start: t0, sw16: 0.54 }), key = 48 + song.key, P = plan(song), C = chordsOf(key, P.bars), beats = P.bars.length * 4, spb = 60 / song.bpm;
  M.bus('drums', { gain: 0.75, lp: 8000, sat: 1.4 }); M.bus('bass', { gain: 0.95 }); M.bus('keys', { gain: 0.55, rev: 0.18, lp: 5200 }); M.bus('melody', { gain: 0.5, rev: 0.28, lp: 6500 });
  const chAt = b => { let c = C[0]; for (const x of C) if (x.at <= b + 1e-6) c = x; return c; };
  for (let bar = 0; bar < P.bars.length; bar++) {
    const S = sect(P, bar), b0 = bar * 4, intro = S.name === 'intro', ch = chAt(b0);
    if (!intro) for (let s = 0; s < 16; s++) {
      const b = b0 + s / 4;
      if ([0, 6, 11].includes(s) || (s === 8 && bar % 2)) M.add('drums', T(b, 0.006), D.kick(s ? 0.7 : 0.95, 'boom'));
      if (s === 4 || s === 12) M.add('drums', T(b, 0.004), D.rim(0.7), -0.15);
      if (s === 12) M.add('drums', T(b, 0.004), D.brush(0.35), 0.2);
      M.add('drums', T(b, 0.006), D.hat(s % 4 === 0 ? 0.26 : s % 2 ? 0.1 : 0.18, false, 'soft'), 0.3);
    }
    // the bass: the root on the one, the fifth or an approach on three
    const r = 33 + pc(ch.root - 9), nx = chAt(b0 + 4);
    M.add('bass', T(b0, 0.006), V.upright(mtof(r), spb * 1.7, 0.85));
    M.add('bass', T(b0 + 2.5, 0.006), V.upright(mtof(pc(nx.root) !== pc(ch.root) ? 33 + pc(nx.root - 9) - 1 : r + 7), spb * 1.2, 0.7));
    // the piano: the chord on the one, pushed again before three
    const v = voice(null, ch.iv.slice(1).map(x => pc(ch.root + x)), 62);
    for (const [at, len, vel] of [[0, 1.6, 0.34], [2.5, 1.2, 0.26]]) v.forEach((m, i) => M.add('keys', T(b0 + at, 0.01) + i * 0.008, V.piano(mtof(m), len * spb, vel), -0.2 + i * 0.1));
  }
  for (const s of P.sections) if (s.name === 'B' || s.name === 'A2') {
    const notes = melody(C, { key, scale: DOR, from: s.from * 4, bars: s.bars, centre: 77, style: 'swing', vel: 0.65 });
    for (const n of notes) M.add('melody', T(n.b, 0.01), V.vibes(mtof(n.m), n.len * spb, n.v), 0.25);
  }
  return { beats, T, fx: { room: 0.68, damp: 0.55, th: 0.28, ratio: 2, tape: { wow: 0.6, lp: 6500 }, vinyl: 0.7, lp: 12000, fadeIn: 1.5 } };
}
// near ambient: no beat for the most part, a slow pad and long chords on a felt piano, a sub, the tune high and sparse;
// a heartbeat of a kick and a rim only in its middle
function drizzleAmbient(M, song, t0) {
  const T = clock(song.bpm, { start: t0 }), key = 48 + song.key, P = plan(song), C = chordsOf(key, P.bars), beats = P.bars.length * 4, spb = 60 / song.bpm;
  M.bus('pad', { gain: 0.55, rev: 0.6 }); M.bus('keys', { gain: 0.55, rev: 0.45, lp: 3200, trem: 2.2 }); M.bus('bass', { gain: 0.75 }); M.bus('drums', { gain: 0.5, lp: 4000, rev: 0.25 });
  M.bus('melody', { gain: 0.5, rev: 0.55, lp: 6000 });
  const chAt = b => { let c = C[0]; for (const x of C) if (x.at <= b + 1e-6) c = x; return c; };
  for (let bar = 0; bar < P.bars.length; bar++) {
    const S = sect(P, bar), b0 = bar * 4, ch = chAt(b0);
    const v = voice(null, ch.iv.map(x => pc(ch.root + x)), 60);
    v.forEach(m => M.addSt('pad', T(b0), V.pad(mtof(m), 4 * spb, 0.42, { att: 2.2, rel: 2.5, cut: 1300, det: [-9, -3, 3, 9] })));
    v.slice(1).forEach((m, i) => M.add('keys', T(b0, 0.02) + i * 0.09, V.ep(mtof(m + 12), 3.6 * spb, 0.26, { bark: 0.4, long: 2 }), -0.3 + i * 0.2));
    M.add('bass', T(b0), V.sub(mtof(36 + pc(ch.root)), 3.8 * spb, 0.6));
    if (S.name === 'B') { M.add('drums', T(b0), D.kick(0.6, 'boom')); if (bar % 2) M.add('drums', T(b0 + 2), D.rim(0.35), 0.2); }
  }
  for (const s of P.sections) if (s.name === 'A' || s.name === 'B') {
    const notes = melody(C, { key, scale: [0, 2, 4, 7, 9], from: s.from * 4, bars: s.bars, centre: 81, style: 'sparse', vel: 0.45, range: 7 });
    for (const n of notes) M.add('melody', T(n.b, 0.02), V.piano(mtof(n.m), n.len * spb, n.v, { pedal: true }), 0.3);
  }
  return { beats, T, fx: { room: 0.92, damp: 0.6, th: 0.32, ratio: 1.8, tape: { wow: 1.4, lp: 4500 }, vinyl: 1.2, lp: 9000, fadeIn: 3 }, tapeStop: true };
}
function drizzleBoom(M, song, t0) {
  const T = clock(song.bpm, { start: t0, sw16: 0.58 }), key = 48 + song.key, P = plan(song), C = chordsOf(key, P.bars), beats = P.bars.length * 4, spb = 60 / song.bpm;
  M.bus('drums', { gain: 0.8, lp: 7000, sat: 1.6 }); M.bus('keys', { gain: 0.62, rev: 0.2, trem: 3.2, lp: 3800 }); M.bus('bass', { gain: 0.9 }); M.bus('melody', { gain: 0.42, rev: 0.3, dly: 0.2, lp: 5000 });
  const chAt = b => { let c = C[0]; for (const x of C) if (x.at <= b + 1e-6) c = x; return c; };
  let vprev = null;
  for (let bar = 0; bar < P.bars.length; bar++) {
    const S = sect(P, bar), b0 = bar * 4, intro = S.name === 'intro', drop = S.name === 'A2' && bar - S.from < 2;
    if (!intro && !drop) for (let s = 0; s < 16; s++) {
      const b = b0 + s / 4;
      if ([0, 10].includes(s) || (s === 7 && bar % 2) || (s === 15 && bar % 4 === 3)) M.add('drums', T(b, 0.006), D.kick(s ? 0.75 : 1, 'boom'));
      if (s === 4 || s === 12) M.add('drums', T(b, 0.004) + 0.018, D.snare(0.75, 'lofi'), -0.05); // (laid back)
      if (s % 2 === 0) M.add('drums', T(b, 0.006), D.hat(s % 4 ? 0.28 : 0.38, false, 'soft'), 0.25);
      else if (R() < 0.3) M.add('drums', T(b, 0.006), D.hat(0.12, false, 'soft'), 0.25);
      if (s === 14 && bar % 2) M.add('drums', T(b), D.rim(0.25), -0.35);
    }
    // the keys: the chord held, its top note the chord's colour; the sub bass on the root
    const ch = chAt(b0), ch2 = chAt(b0 + 2);
    for (const [at, c, len] of ch2 !== ch ? [[0, ch, 1.9], [2, ch2, 1.9]] : [[0, ch, 2.6], [2.75, ch, 1.1]]) {
      const v = vprev = voice(vprev, c.iv.slice(1).map(x => pc(c.root + x)), 63);
      v.forEach((m, i) => M.add('keys', T(b0 + at, 0.01) + i * 0.012, V.ep(mtof(m), len * spb, 0.36, { bark: 0.6, long: 1.4 }), -0.15 + i * 0.1));
      if (!intro) M.add('bass', T(b0 + at, 0.004), V.sub(mtof(36 + pc(c.root)), len * spb * 0.9, 0.7));
    }
  }
  // the tune: a few plucked notes, pentatonic, on the second A and the B
  const penta = [0, 2, 4, 7, 9];
  for (const s of P.sections) if (s.name === 'B' || s.name === 'A2') {
    const notes = melody(C, { key, scale: penta, from: s.from * 4, bars: s.bars, centre: 72, style: 'sparse', vel: 0.6 });
    for (const n of notes) M.add('melody', T(n.b, 0.01), V.string(mtof(n.m), n.len * spb, n.v, { bright: 0.3, t60: 1.8, damp: 0.55 }), 0.25);
  }
  return { beats, T, fx: { dly: 0.75 * spb, dlyFb: 0.3, room: 0.7, damp: 0.6, th: 0.28, ratio: 2, tape: { wow: 1, lp: 5200 }, vinyl: 1, lp: 11000, fadeIn: 2.5 }, tapeStop: true };
}

// ---------------------------------------------------------------- SCRAMBLE 90.1: electronic
function scramble(M, song, t0) {
  const T = clock(song.bpm, { start: t0, sw16: song.kind === 'deep' ? 0.54 : 0.5 }), key = 45 + song.key - (song.key > 6 ? 12 : 0), spb = 60 / song.bpm;
  // its own plan: intro (drums), build, the breakdown (no kick), the drop, an outro
  const A = song.A.concat(song.A), B = song.B.concat(song.B), bars = [...A, ...A, ...B, ...A.concat(A).slice(0, 8), ...A.slice(0, 4)];
  const secs = [{ name: 'intro', from: 0, bars: 8 }, { name: 'build', from: 8, bars: 8 }, { name: 'break', from: 16, bars: 8 }, { name: 'drop', from: 24, bars: 8 }, { name: 'outro', from: 32, bars: 4 }];
  const C = chordsOf(key, bars), beats = bars.length * 4, drive = song.kind === 'drive', deep = song.kind === 'deep';
  M.bus('kick', { gain: 1 }); M.bus('drums', { gain: 0.55, rev: 0.06, lp: deep ? 5200 : 0 }); M.bus('bass', { gain: 0.75, sc: 0.8 }); M.bus('chords', { gain: 0.42, rev: 0.25, dly: 0.35, sc: 0.7 });
  M.bus('pad', { gain: 0.45, rev: 0.35, sc: 0.6 }); M.bus('arp', { gain: 0.34, rev: 0.2, dly: 0.45, sc: 0.4 }); M.bus('fx', { gain: 0.35, rev: 0.4 });
  const chAt = b => { let c = C[0]; for (const x of C) if (x.at <= b + 1e-6) c = x; return c; };
  for (let bar = 0; bar < bars.length; bar++) {
    const S = secs.find(s => bar >= s.from && bar < s.from + s.bars), b0 = bar * 4, brk = S.name === 'break', ch = chAt(b0), r = 33 + pc(ch.root - 9);
    for (let s = 0; s < 16; s++) {
      const b = b0 + s / 4;
      const four = drive ? s === 0 || s === 8 || (s === 10 && bar % 2) : s % 4 === 0;
      if (!brk && four) { M.add('kick', T(b), D.kick(1, 'house')); M.kicks.push(T(b)); }
      if (brk && bar >= S.from + 6 && s % 2 === 0) M.add('drums', T(b), D.snare(0.2 + 0.5 * ((bar - S.from - 6) * 8 + s / 2) / 16, 'pop'), 0); // (the roll into the drop)
      if (!brk && (drive ? s === 8 : s === 4 || s === 12) && bar >= 4) M.add('drums', T(b), drive ? D.snare(0.85) : D.clap(0.8), 0); // (the drive's in half time)
      if (!brk && s % 4 === 2) M.add('drums', T(b), D.hat(0.5, true), 0.2);
      if (!brk && bar >= 2 && s % 4 !== 2 && (!deep || s % 2 === 0)) M.add('drums', T(b, 0.002), deep ? D.shaker(0.42) : D.hat(s % 2 ? 0.18 : 0.3), -0.25); // (the deep one's shaker in eighths)
      // the bass: on the offbeats (deep), rolling sixteenths (melodic), eighths that climb the octave (the drive)
      if (S.name !== 'intro' && !brk) {
        if (deep && s % 4 === 2) M.add('bass', T(b), V.acid(mtof(r + (s === 14 && bar % 2 ? 12 : 0)), spb * 0.35, 0.8, { cut: 700, res: 1.4, subOct: 0.6 }));
        if (song.kind === 'melodic' && s % 4 !== 0) M.add('bass', T(b), V.acid(mtof(r + (s % 4 === 3 ? 12 : 0)), spb * 0.2, s % 4 === 2 ? 0.9 : 0.6, { cut: 1100 + 500 * Math.sin(bar / 3), res: 3.2 }));
        if (drive && s % 2 === 0) M.add('bass', T(b), V.acid(mtof(r + (s % 4 === 2 ? 12 : 0)), spb * 0.4, 0.75, { cut: 900, res: 2.2, subOct: 0.5 }));
      }
    }
    // the chords: a stab off the beat (deep), held saws (melodic, the drive); a pad in the breakdown
    if (S.name !== 'intro') {
      const v = voice(null, ch.iv.slice(0, 4).map(x => pc(ch.root + x)), 62);
      if (deep && !brk) for (const s of [3, 6, 11]) v.forEach(m => M.add('chords', T(b0 + s / 4), V.pluck(mtof(m), spb * 0.4, 0.7, { cut: 2200, decay: 0.12 }), 0));
      if (!deep || brk) v.forEach(m => M.addSt('pad', T(b0), V.pad(mtof(m), 4 * spb, brk ? 0.6 : 0.45, { att: brk ? 1.2 : 0.05, cut: brk ? 1600 + 200 * (bar - S.from) : 3000 })));
    }
    // the arpeggio: up the chord in sixteenths, an octave over, from the build
    if ((S.name === 'build' && !deep) || brk || S.name === 'drop') {
      const tones = ch.iv.slice(0, 3).map(x => 69 + pc(ch.root + x - 69 + 120)).concat([69 + pc(ch.root - 69 + 120) + 12]);
      for (let s = 0; s < 16; s++) { const m = tones[[0, 1, 2, 3, 2, 1, 2, 3][s % 8]] + (drive && s >= 8 ? 0 : 0); M.add('arp', T(b0 + s / 4), V.pluck(mtof(m), spb * 0.22, s % 4 ? 0.55 : 0.75, { cut: brk ? 1500 + 300 * (bar - S.from) : song.kind === 'melodic' ? 5600 : 3800 }), s % 2 ? 0.35 : -0.35); }
    }
    if (S.from === bar && (S.name === 'drop' || S.name === 'build')) M.add('fx', T(b0), D.crash(0.8, 3), 0);
    if (bar === secs[2].from + 4) M.add('fx', T(b0), D.riser(0.6, 4 * 4 * spb), 0);
  }
  // the drive's lead: a saw line over the break's end and the drop, in the echo
  if (drive) { M.bus('lead', { gain: 0.38, rev: 0.25, dly: 0.35, sc: 0.3 }); let last = 0;
    for (const sx of secs.filter(q => q.name === 'drop' || q.name === 'break')) {
      const notes = melody(C, { key, scale: MIN, from: sx.from * 4, bars: sx.bars, centre: 74, style: 'sparse', vel: 0.7 });
      for (const n of notes) { M.add('lead', T(n.b), V.lead(mtof(n.m), n.len * spb, n.v, { from: last ? mtof(last) : 0, saw: 0.85, cut: 3400 }), 0); last = n.m; }
    } }
  return { beats, T, fx: { dly: 0.75 * spb, dlyFb: 0.42, room: 0.82, damp: 0.3, th: 0.24, ratio: 3 } };
}

// ---------------------------------------------------------------- the idents: each station's few seconds of its own
// Each signs itself with its own figure, made of its own instruments: AVENUE's tine chord rising into a brass hit,
// KISSA's three notes on the vibes and a ride; DRIZZLE's tape coming up to speed under a felt chord; SCRAMBLE's
// arpeggio thrown into the echo over a sweep
function ident(M, id) {
  if (id === 'avenue') {
    M.bus('keys', { gain: 0.6, rev: 0.25, chorus: 0.6 }); M.bus('brass', { gain: 0.5, rev: 0.35 }); M.bus('bass', { gain: 0.8 }); M.bus('drums', { gain: 0.8, rev: 0.4 });
    [65, 69, 72, 76, 79].forEach((m, i) => M.add('keys', 0.05 + i * 0.09, V.ep(mtof(m), 1.6 - i * 0.09, 0.5), -0.4 + i * 0.2));
    [70, 74, 77, 81].forEach(m => M.add('brass', 0.62, V.brass(mtof(m), 0.5, 0.9), 0.1));
    M.add('bass', 0.62, V.ebass(mtof(34), 0.5, 1, { slap: true })); M.add('drums', 0.62, D.kick(1, 'tight')); M.add('drums', 0.62, D.snare(0.8)); M.add('drums', 0.62, D.crash(0.4), 0.3);
    return { seconds: 3.2, fx: { room: 0.8, damp: 0.3, fadeOut: 0.6 } };
  }
  if (id === 'kissa') {
    M.bus('vibes', { gain: 0.7, rev: 0.3 }); M.bus('kit', { gain: 0.5, rev: 0.2 }); M.bus('bass', { gain: 0.9 });
    [[76, 0], [79, 0.33], [74, 0.66], [72, 1.0]].forEach(([m, t]) => M.add('vibes', 0.1 + t, V.vibes(mtof(m), t < 1 ? 0.3 : 1.6, 0.7), 0.15));
    M.add('bass', 1.1, V.upright(mtof(36), 1.6, 0.8)); M.add('kit', 1.1, D.ride(0.5), 0.4); M.add('kit', 0.1, D.brush(0.3, true), -0.3);
    return { seconds: 3.4, fx: { room: 0.62, damp: 0.55, lp: 9500, vinyl: 0.6, fadeOut: 0.8 } };
  }
  if (id === 'drizzle') { // (the tape comes up to speed: rendered at the end, below)
    M.bus('keys', { gain: 0.7, rev: 0.3, trem: 3, lp: 3600 });
    [56, 60, 63, 67, 70].forEach((m, i) => M.add('keys', 0.05 + i * 0.02, V.ep(mtof(m), 2.6, 0.45, { bark: 0.6, long: 1.5 }), -0.2 + i * 0.1));
    return { seconds: 3.4, spinUp: 0.7, fx: { room: 0.7, damp: 0.6, tape: { wow: 1.4, lp: 4800 }, vinyl: 1.2, fadeOut: 0.9 } };
  }
  M.bus('arp', { gain: 0.5, rev: 0.2, dly: 0.5 }); M.bus('fx', { gain: 0.4, rev: 0.4 }); M.bus('kick', { gain: 0.9 });
  const spb = 60 / 124;
  [69, 72, 76, 81, 84, 81, 76, 72].forEach((m, i) => M.add('arp', 0.05 + i * spb / 4, V.pluck(mtof(m), spb * 0.2, 0.75, { cut: 1500 + i * 500 }), i % 2 ? 0.4 : -0.4));
  M.add('fx', 0, D.riser(0.5, 1.0)); M.add('kick', 1.05, D.kick(1, 'house')); M.add('arp', 1.05, V.pluck(mtof(57), 0.8, 0.9, { cut: 4000, decay: 0.3 }));
  return { seconds: 3.2, fx: { dly: 0.75 * spb, dlyFb: 0.45, room: 0.85, damp: 0.3, fadeOut: 0.7 } };
}

// the tape stops at a lo-fi song's end, and comes up to speed under DRIZZLE's ident: the speed's curve over the samples
function vary(L, Rr, from, seconds, up) {
  const n = L.length, a = from, b = Math.min(n, from + sec(seconds)), oL = Float32Array.from(L), oR = Float32Array.from(Rr);
  let pos = a;
  for (let i = a; i < b; i++) {
    const u = (i - a) / (b - a), speed = up ? u * u : (1 - u) * (1 - u);
    const i0 = Math.floor(pos), f = pos - i0, j = Math.min(n - 2, i0);
    L[i] = (oL[j] + (oL[j + 1] - oL[j]) * f) * Math.min(1, speed * 4); Rr[i] = (oR[j] + (oR[j + 1] - oR[j]) * f) * Math.min(1, speed * 4);
    pos += speed;
  }
  if (!up) for (let i = b; i < n; i++) { L[i] = 0; Rr[i] = 0; }
}

// one song of a station, from its first sample to its last, ident first: { L, R, seconds, ident }
function render(stationId, index) {
  const st = STATIONS.find(s => s.id === stationId), song = st.songs[index];
  R = prng(hash(`${stationId}/${index}/${song.seed}`));
  const I = renderIdent(stationId), gap = 0.25, lead = I.seconds + gap;
  const comp = { avenue, kissa, drizzle, scramble }[stationId];
  // the length from the plan: render once without sound to learn it would cost the song twice; the plans are short sums
  const bars = stationId === 'scramble' ? 36 : (() => { const p = plan(song); return p.bars.length; })();
  const seconds = bars * 4 * 60 / song.bpm + 3.5;
  const M = Mix(seconds), out = comp(M, song, 0);
  const m = master(M, Object.assign({}, out.fx, { fadeOut: out.tapeStop ? 0.2 : 4 }));
  if (out.tapeStop) vary(m.L, m.R, m.L.length - sec(1.6), 1.6, false);
  // the ident, then the song
  const n = I.L.length + sec(gap) + m.L.length, L = new Float32Array(n), Rr = new Float32Array(n);
  L.set(I.L, 0); Rr.set(I.R, 0); L.set(m.L, I.L.length + sec(gap)); Rr.set(m.R, I.L.length + sec(gap));
  return { L, R: Rr, seconds: n / SR, ident: lead, title: song.title, by: song.by, bpm: song.bpm };
}
function renderIdent(id) {
  R = prng(hash(`ident/${id}`));
  const M = Mix(4), o = ident(M, id), m = master(M, Object.assign({ th: 0.4 }, o.fx));
  const n = sec(o.seconds), L = m.L.slice(0, n), Rr = m.R.slice(0, n), fo = sec(0.4);
  for (let i = 0; i < fo; i++) { const k = i / fo; L[n - 1 - i] *= k; Rr[n - 1 - i] *= k; }
  if (o.spinUp) vary(L, Rr, 0, o.spinUp, true);
  return { L, R: Rr, seconds: o.seconds };
}

// What a song sounds like, in three numbers, from its samples (the song after its ident): how many onsets a second (the
// rise of its sixteenths and its kicks: tempo and how busy), how bright (zero crossings a second, in thousands) and how
// much of it is low (below 150 Hz). tools/radio_files.js holds two songs of a station apart by these and by their plans
function describe(L, Rr, from = 0) {
  const n = L.length, hop = Math.round(SR * 0.01), lp = onePole(150);
  let zc = 0, prev = 0, lo = 0, all = 0, onsets = 0, eLast = 0, eMean = 0, frames = 0, acc = 0, k = 0;
  for (let i = Math.round(from * SR); i < n; i++) {
    const x = (L[i] + Rr[i]) * 0.5, l = lp(x);
    if ((x >= 0) !== (prev >= 0)) zc++; prev = x;
    lo += l * l; all += x * x; acc += x * x; k++;
    if (k === hop) { const e = acc / hop; eMean += (e - eMean) * 0.02; if (e > 2.2 * eLast && e > 0.6 * eMean && e > 1e-6) onsets++; eLast = e; acc = 0; k = 0; frames++; }
  }
  const secs = frames * hop / SR;
  return { onsets: +(onsets / secs).toFixed(2), bright: +(zc / secs / 1000).toFixed(2), low: +(lo / Math.max(all, 1e-12)).toFixed(3) };
}

module.exports = { SR, STATIONS, render, renderIdent, describe };
