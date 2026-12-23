// The story's score, synthesised with Web Audio (docs/SOUND.md "The score"): seven cues, one a frame, written out bar by
// bar, all of them made of one tune. A felt piano, a low pad, a soft bell and a sub bass in a dark room; every voice is a
// sine or a heavily low-passed wave with a gentle attack, and nothing bright leaves the bus. Original throughout.
//
//   const music = OEMusic.create({ speech: () => 0 });   // (speech: 1 while someone speaks, 2 while an answer is waited for)
//   music.start(OEAudio.ctx, OEAudio.musicBus());        // after the Play click; safe to call twice
//   music.set({ theme: 3, rain: 0, mode: 'heli' });      // a frame's cue, from its first bar
//   music.sting('turn');
//   OEMusic.bounce(16, { theme: 0 }).then(buffer => ...);   // offline and deterministic
//
// A new frame's cue begins at once out of silence (time let run after a Stop) and on the next bar line out of another cue.
'use strict';
window.OEMusic = (function () {
  const STING_KINDS = ['release', 'note', 'turn', 'doubt', 'meet', 'title', 'found'];
  const KEY = 'bh-music', AHEAD = 0.3, TRIM = 0.58;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function prng(a) { // mulberry32
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }

  // ---- the tune, and what each frame does with it ----
  // C sharp minor. HER: G sharp, E, D sharp, C sharp, E, in the rhythm the words are said in (遅かったね: two short, one
  // long, a short, a long): two crotchets before the bar line, the third note held on it, the fourth before the next, the
  // last on it. HIS is hers upside down and ends on the same note. ANSWER is the second half of the tune, down the scale
  // from the top to that note: only the last frame knows it. AT: the beat each note falls on, from the first; LEN its length
  const ROOT = 1, SCALE = [0, 2, 3, 5, 7, 8, 10], HER = [4, 2, 1, 0, 2], HIS = [0, 2, 3, 4, 2], ANSWER = [6, 5, 4, 3, 2];
  const AT = [0, 1, 2, 5, 6], LEN = [1, 1, 3, 1, 4], WRITTEN = 16;
  // A cue: 16 bars and then `rest` bars of nothing, the city's. ch: eight chords, two bars each, a degree of the scale or
  // [degree, the bass's]; comp: what the piano does; tune: [the bar its third note falls on, line, voice, octave].
  // The score knows as many notes of her tune as the roll has frames, and two more (`theme`: the frames taken)
  const CUES = [
    // 1, the job: rolled chords and two notes, before a bar line on which nothing comes but the next chord (its first eight
    // bars are the loading screen's, tools/load_cue.js)
    { bpm: 54, comp: 'roll', rest: 4, ch: [0, 5, 2, 6, 0, 3, 5, 4], tune: [[4, HER, 'glow', 1], [12, HER, 'glow', 1]] },
    // 2, the boy who ran from his pitch: on its feet, in crotchets, the third note landing on the one bright chord
    { bpm: 60, comp: 'steps', rest: 4, ch: [0, 2, 5, 2, 3, 5, 6, 2], tune: [[6, HER, 'glow', 1], [14, HER, 'glow', 1]] },
    // 3, the police box and the wrong name: a clock on one note, the bass that will not move from under the chords
    { bpm: 52, comp: 'clock', rest: 6, ch: [[0, 4], [5, 4], [3, 4], 4, [0, 4], [5, 4], [3, 4], 4], tune: [[2, HER, 'glow', 1], [10, HER, 'glow', 1]] },
    // 4, the roof: no piano, no bass; the whole tune, high up, and air round it
    { bpm: 46, comp: 'air', rest: 4, ch: [0, 5, 0, 3, 0, 5, 3, 0], tune: [[4, HER, 'glow', 1], [12, HER, 'glow', 1]] },
    // 5, her brother: a bass that goes down a step at a time under low octaves, and her tune down where a man would say it
    { bpm: 48, comp: 'toll', rest: 4, ch: [0, [4, 6], 5, 4, 3, [0, 2], 5, 4], tune: [[4, HER, 'felt', 0], [12, HER, 'glow', 1]] },
    // 6, his kerb: the first frame's chords again, rocking, and over them not her tune but his; then hers after it
    { bpm: 54, comp: 'rock', rest: 4, ch: [0, 5, 2, 6, 0, 3, 5, 4], tune: [[4, HIS, 'felt', 0], [10, HIS, 'felt', 0], [14, HER, 'glow', 1]] },
    // 7, the rain: the two together, and then the tune's second half, over a chord that wants E major and is not given it
    // (it is `meet` that gives it)
    { bpm: 52, comp: 'roll', rest: 2, ch: [0, 2, 5, 6, 3, 5, 6, 6], tune: [[4, HER, 'glow', 1], [4, HIS, 'felt', 0], [12, ANSWER, 'glow', 1], [12, HIS, 'felt', 0]] },
  ];
  // (theme: the frames taken, which is the frame being played; held: time held, a Stop's; mode: on foot, in a car, on the roof)
  const DEFAULTS = { theme: 0, rain: 0, mode: 'foot', held: false };
  function normalise(prev, s) {
    const o = Object.assign({}, prev);
    if (s) for (const k in DEFAULTS) if (s[k] !== undefined) o[k] = s[k];
    o.rain = clamp(+o.rain || 0, 0, 1); o.held = !!o.held; o.theme = clamp(Math.floor(+o.theme || 0), 0, CUES.length - 1);
    if (o.mode !== 'ride' && o.mode !== 'heli') o.mode = 'foot';
    return o;
  }
  // the programme a state asks for
  function resolve(s) {
    const p = Object.assign({ root: ROOT, scale: SCALE, mel: SCALE, her: HER, his: HIS, wet: 2, bright: 4400 }, CUES[s.theme]);
    p.lv = { pad: 1, keys: 0.8, lead: 1, bass: 1, felt: 0, pulse: 0, drops: 0 };
    // rain: slower and darker; a felt piano's broken chord, and drops on the window
    p.rain = s.rain; p.rainy = s.rain > 0.25; p.bpm *= 1 - 0.08 * s.rain; p.bright *= 1 - 0.4 * s.rain;
    if (p.rainy) { p.lv.felt = 1; p.lv.drops = 1; p.lv.keys *= 0.7; p.wet += 0.2; }
    if (s.mode === 'ride') p.lv.pulse = 1; // (a soft low pulse on wheels)
    if (s.mode === 'heli') { p.lv.keys = p.lv.bass = 0; p.lv.pad = 1.2; }
    // time held (a story's Stop): the score is time's, so all of it goes with it, in half a second. Only the story's own
    // sound is left in a stopped street (its choir, its glass, the player's steps): a score under them was a fourth layer
    // the owner heard as "still sound" (25 Nov 2026). The stings are not layers and still sound (the meeting's chord)
    p.held = s.held; p.theme = s.theme;
    if (p.held) for (const k in p.lv) p.lv[k] = 0;
    return p;
  }
  const describeOf = (p, bpm) => [`Frame ${p.theme + 1}`].concat(p.rainy ? 'rain' : [], p.held ? 'held' : [], `${Math.round(bpm || p.bpm)} bpm`, 'C# aeolian').join(' · ');

  // stings: a few soft notes with a long tail, as [delay s, semitones over the tonic, voice, length s, level]. `note`, a
  // print taken, is the one note of the theme the roll has just earned; `turn`, the case turned over, a low octave and the
  // sixth over it; `doubt`, the false solution, her first three notes with two of them a semitone flat; `meet`, the two
  // lines in contrary motion to one note, and the major chord on that note after it, the only one in the score before the
  // last card's (story.js counts on the chord 5.9 s in); `title`, the story's name, once, as the first frame resolves: the
  // low tonic and the theme's first two notes, slow; `found`, the last note alone and the fifth over it
  // `release`, the first picture the player takes, which stops the world: the bar line frame 1's two notes stop before, struck
  // at last, by the player's hand. An open fifth, low, and no note of the tune; damped, so that it is gone as time is (the
  // Stop's own glass comes in where it was)
  const STINGS = {
    release: () => [[0, -24, 'damp', 1.1, 0.2], [0.012, -12, 'damp', 1, 0.17], [0.024, -5, 'damp', 0.9, 0.12]],
    note: T => { const j = clamp(1 + T.theme, 0, 4); return [[0, 12 + SCALE[HER[j]], 'glow', 3.5, 0.17], [0.02, SCALE[HER[j]], 'felt', 2.5, 0.08]]; },
    turn: () => [[0, -24, 'felt', 3.4, 0.15], [0.03, -12, 'felt', 3.4, 0.13], [0.5, -4, 'felt', 3, 0.15], [0.5, 8, 'glow', 3.5, 0.1]],
    doubt: () => [[0, 19, 'glow', 3, 0.13], [0.9, 14, 'glow', 3, 0.13], [1.8, 13, 'glow', 3.8, 0.13], [1.8, -11, 'felt', 3, 0.08]],
    meet: () => { const o = []; for (let j = 0; j < 5; j++) o.push([AT[j] * 0.8, 12 + SCALE[HER[j]], 'glow', 4, 0.13], [AT[j] * 0.8, SCALE[HIS[j]], 'felt', 3.4, 0.12]);
      return o.concat([[5.9, -9, 'felt', 4.5, 0.15], [5.95, 8, 'felt', 4.5, 0.11], [6.0, 10, 'felt', 4.5, 0.1], [6.3, 20, 'glow', 5, 0.12]]); },
    title: () => [[0, -12, 'felt', 4.5, 0.12], [0.04, 7, 'felt', 3.5, 0.08], [0.7, 19, 'glow', 4.5, 0.12], [1.5, 15, 'glow', 5, 0.11]],
    found: () => [[0, 15, 'glow', 4.5, 0.15], [1.3, 19, 'glow', 5, 0.1], [1.3, -12, 'felt', 4, 0.1]],
  };

  function loadVolume() {
    try { const v = parseFloat(localStorage.getItem(KEY)); if (Number.isFinite(v)) return clamp(v, 0, 1); } catch (e) { /* storage blocked */ }
    return 0.6;
  }

  function create(opts = {}) {
    const seed = (opts.seed >>> 0) || 0x0e3d5c0e, persist = opts.persist !== false;
    let rng = prng(seed);
    let ctx = null, own = false, N = null, timer = null, offline = false;
    let tidy = false; // (a song's render lets each note go as it ends: its tail is silent, so when it goes changes no sample)
    let vol = opts.volume != null ? clamp(+opts.volume || 0, 0, 1) : loadVolume();
    let st = normalise(DEFAULTS, null);
    const speech = opts.speech || (() => 0);
    // the sequencer: the programme playing, the cue's bar being written, its chord
    let P = null, bpm = 0, nextBar = 0, bar = 0, chord = null, padPrev = null, broken = 0;
    let queue = [], qi = 0;

    // ---- the graph: a bus per layer into a tone filter, the talking duck, a soft limit and the volume ----
    function build(c, dest) {
      const g = v => { const n = c.createGain(); n.gain.value = v; return n; };
      const lowpass = (f, q) => { const n = c.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = q; return n; };
      N = { bus: {} };
      N.out = g(0); N.out.connect(dest);
      // a soft knee from 0.4, never past 0.7: a guard, not a sound; the mix sits well under it
      N.limit = c.createWaveShaper();
      const curve = new Float32Array(2049);
      for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.4 ? a : 0.4 + 0.3 * Math.tanh((a - 0.4) / 0.3)); }
      N.limit.curve = curve; N.limit.connect(N.out);
      // everything goes through two low-passes in a row: nothing bright leaves the bus
      N.tone = lowpass(5000, 0.5); N.tone2 = lowpass(5000, 0.5); N.tone.connect(N.tone2); N.tone2.connect(N.limit);
      N.sum = g(TRIM); N.sum.connect(N.tone);
      // the room: live, through the sound's reverb on the audio thread (audio.js reverb, docs/SOUND.md: a convolver's tail
      // past a quarter of a second is made on a thread a busy phone starves); offline, convolved whole
      const ir = impulse(c, 3.6), A = window.OEAudio;
      if (!offline && A && A.reverb) { const v = A.reverb(ir, A.normScale(ir), c); N.verb = v.input; N.verbOut = v.output; N.verbDone = v.dispose; }
      else { N.verb = N.verbOut = c.createConvolver(); N.verb.buffer = ir; }
      N.wet = g(1.6); N.verbOut.connect(N.wet); N.wet.connect(N.sum);
      const bus = (name, send, o = {}) => {
        const b = { in: g(o.level == null ? 0 : o.level), send: g(send) };
        let tail = b.in;
        if (o.lp) { b.lp = lowpass(o.lp, 0.4); tail.connect(b.lp); tail = b.lp; }
        if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = o.pan; tail.connect(p); tail = p; }
        tail.connect(N.sum); tail.connect(b.send); b.send.connect(N.verb);
        N.bus[name] = b;
      };
      bus('pad', 0.6, { lp: 800 }); bus('keys', 0.5, { pan: -0.15, lp: 2600 }); bus('lead', 0.7, { pan: 0.14, lp: 2600 });
      bus('bass', 0.03, { lp: 300 }); bus('drums', 0.25, { lp: 1200 }); bus('felt', 0.6, { pan: 0.1, lp: 2400 }); bus('pulse', 0.1, { lp: 400 });
      bus('drops', 0.9, { lp: 2200 }); bus('sting', 0.7, { level: 0.6, lp: 2600 });
      // seeded noise for a song's kit, the felt piano's wave, and the pad's (a triangle and a sine in one oscillator, at the power the two had apart)
      N.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
      const d = N.noise.getChannelData(0), r = prng(0x51ced);
      for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
      N.feltWave = c.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.32, 0.1, 0.03]));
      N.padWave = c.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1.27, 0, -0.09, 0, 0.032]), { disableNormalization: true });
    }
    // the room: seeded noise that decays, dark from the start (highs rolled off near 3.5 kHz) and
    // darker as it goes
    function impulse(c, seconds) {
      const rate = c.sampleRate, n = Math.floor(rate * seconds), b = c.createBuffer(2, n, rate), r = prng(0x700b), tau = rate * 0.8;
      const pole = f => 1 - Math.exp(-2 * Math.PI * f / rate);
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch);
        let l1 = 0, l2 = 0;
        for (let i = 0; i < n; i++) {
          const x = (r() * 2 - 1) * Math.exp(-i / tau) * (1 - i / n), k = pole(3500 - 2300 * i / n);
          l1 += (x - l1) * k; l2 += (l1 - l2) * k; d[i] = l2;
        }
      }
      return b;
    }

    // ---- the voices: a few short-lived nodes per note, stopped when the note is over ----
    function gain() { const g = ctx.createGain(); g.gain.value = 0; return g; }
    function osc(type, f, t, end, dst) {
      const o = ctx.createOscillator();
      if (typeof type === 'string') o.type = type; else o.setPeriodicWave(type);
      o.frequency.value = f; o.connect(dst); o.start(t); o.stop(end);
      return o;
    }
    // a finished note leaves the graph (not offline: there the render runs ahead of these events,
    // and a node unhooked at a moment that varies would make two renders differ in their last bits)
    function done(src, last) { if (offline && !tidy) return; src.onended = () => { try { last.disconnect(); } catch (e) { /* the context closed */ } }; }
    // a struck note: up in `a` (never a click), down 60 dB in `d`
    function struck(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(peak * 0.001, t + a + d); g.gain.linearRampToValueAtTime(0, t + a + d + 0.04); }
    function held(g, t, a, peak, dur, r) { const h = Math.max(a, dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + h); g.gain.linearRampToValueAtTime(0, t + h + r); }
    function noiseSrc(t, len, dst) {
      const s = ctx.createBufferSource(); s.buffer = N.noise; s.loop = true;
      s.connect(dst); s.start(t, rng() * 3.5); s.stop(t + len);
      return s;
    }
    // a soft mallet: a sine with one quiet upper partial that dies first
    function mallet(b, t, m, vel, a, d, partial, amount, pd) {
      const f = mtof(m), end = t + a + d + 0.06, g = gain(), h = gain(), o = osc('sine', f, t, end, g);
      if (f * partial < 3200) { osc('sine', f * partial, t, t + a + pd + 0.06, h); struck(h, t, a, amount, pd); h.connect(g); }
      struck(g, t, a, vel * Math.min(1, Math.sqrt(520 / f)), d); g.connect(b.in); done(o, g);
    }
    const V = {
      // a warm pad: a saw and a triangle a few cents apart (a slow chorus), under the bus's low-pass
      pad(b, t, m, dur, vel) {
        const f = mtof(m), a = Math.min(2.2, dur * 0.45), r = 3, end = t + Math.max(a, dur) + r + 0.05, g = gain();
        const o = osc('sawtooth', f, t, end, g); o.detune.value = -7;
        osc(N.padWave, f, t, end, g).detune.value = 6;
        held(g, t, a, vel, dur, r); g.connect(b.in); done(o, g);
      },
      // soft electric keys: FM with a low index, a slow hammer
      ep(b, t, m, dur, vel) {
        const f = mtof(m), a = 0.02, d = Math.max(2.2, dur * 1.6), end = t + a + d + 0.06, g = gain(), mg = gain(), k = 0.4 * Math.min(1, 330 / f);
        const c = osc('sine', f, t, end, g);
        osc('sine', f, t, end, mg); mg.connect(c.frequency);
        mg.gain.setValueAtTime(f * k, t); mg.gain.exponentialRampToValueAtTime(f * k * 0.1 + 0.01, t + 0.6);
        struck(g, t, a, vel, d); g.connect(b.in); done(c, g);
      },
      glow(b, t, m, dur, vel) { mallet(b, t, m, vel, 0.035, 3.8, 2, 0.14, 1.6); },      // a soft bell
      felt(b, t, m, dur, vel) {
        const f = mtof(m), d = clamp(2.8 * Math.sqrt(262 / f), 1.4, 3.4), g = gain(), o = osc(N.feltWave, f, t, t + 0.022 + d + 0.06, g);
        struck(g, t, 0.022, vel * Math.min(1, Math.sqrt(520 / f)), d); g.connect(b.in); done(o, g);
      },
      // the felt piano with its damper let down on the strings: gone in `dur`
      damp(b, t, m, dur, vel) { const g = gain(), o = osc(N.feltWave, mtof(m), t, t + dur + 0.08, g); struck(g, t, 0.012, vel, dur); g.connect(b.in); done(o, g); },
      // a sub bass, and the pulse on wheels
      sub(b, t, m, dur, vel) {
        const g = gain(), o = osc('sine', mtof(m), t, t + dur + 0.45, g);
        held(g, t, 0.05, vel, dur, 0.35); g.connect(b.in); done(o, g);
      },
      // a drop on the window: a soft sine that dips, somewhere across the stereo field
      drop(b, t, m, dur, vel, pan) {
        const f = mtof(m), g = gain(), o = osc('sine', f, t, t + 0.5, g);
        o.frequency.setValueAtTime(f * 1.08, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
        struck(g, t, 0.008, vel, 0.36);
        if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan || 0; g.connect(p); p.connect(b.in); done(o, p); } else { g.connect(b.in); done(o, g); }
      },
      // a song's kit, soft as the score is (the karaoke box's backing tracks, song() below): a kick that sinks, brushes on
      // a snare, a closed hat of high noise
      kick(b, t, m, dur, vel) {
        const g = gain(), o = osc('sine', 110, t, t + 0.45, g);
        o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
        struck(g, t, 0.004, vel, 0.32); g.connect(b.in); done(o, g);
      },
      snare(b, t, m, dur, vel) {
        const g = gain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.6;
        const s = noiseSrc(t, 0.3, bp); bp.connect(g); struck(g, t, 0.006, vel, 0.2);
        const h = gain(), o = osc('triangle', 196, t, t + 0.12, h); struck(h, t, 0.003, vel * 0.35, 0.07); h.connect(b.in);
        g.connect(b.in); done(s, g); done(o, h);
      },
      hat(b, t, m, dur, vel) {
        const g = gain(), hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500; hp.Q.value = 0.5;
        const s = noiseSrc(t, 0.12, hp); hp.connect(g); struck(g, t, 0.002, vel, dur > 0.3 ? 0.18 : 0.05); g.connect(b.in); done(s, g);
      },
      // a steel string plucked (a busker's guitar, docs/STAGE.md): a saw and its octave through a low-pass that closes
      // fast, as a string's bright attack dies into its body
      pluck(b, t, m, dur, vel) {
        const f = mtof(m), d = clamp(1.9 * Math.sqrt(220 / f), 0.5, 2.4), g = gain(), h = gain(), lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.Q.value = 0.9; lp.frequency.setValueAtTime(Math.min(8000, f * 10), t); lp.frequency.exponentialRampToValueAtTime(Math.max(f * 1.6, 320), t + 0.3);
        const o = osc('sawtooth', f, t, t + d + 0.1, lp); h.gain.value = 0.3; osc('triangle', f * 2.002, t, t + d * 0.5 + 0.1, h); h.connect(lp);
        lp.connect(g); struck(g, t, 0.003, vel * Math.min(1, Math.sqrt(330 / f)), d); g.connect(b.in); done(o, g);
      },
      // one pair of hands: a short burst of noise round a kilohertz (a crowd's applause is many, spread over a few seconds)
      clap(b, t, m, dur, vel) {
        const g = gain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + (m || 0) * 40; bp.Q.value = 1.1;
        const s = noiseSrc(t, 0.12, bp); bp.connect(g); struck(g, t, 0.002, vel, 0.07); g.connect(b.in); done(s, g);
      },
      // a guide voice, as a karaoke track carries one under the singer: two saws a few cents apart through the formants of
      // an open "ah" (650 and 1100 Hz), a vibrato that comes in on a held note, a soft onset that scoops to the pitch
      vox(b, t, m, dur, vel) {
        const f = mtof(m), a = Math.min(0.07, dur * 0.3), r = 0.14, end = t + Math.max(a, dur) + r + 0.05, g = gain(), mix = gain(), lg = gain();
        mix.gain.value = 0.5;
        const o1 = osc('sawtooth', f, t, end, mix), o2 = osc('sawtooth', f, t, end, mix); o2.detune.value = 9; o1.detune.value = -4;
        for (const o of [o1, o2]) { o.frequency.setValueAtTime(f * 0.97, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); }
        osc('sine', 5.2, t, end, lg); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(dur > 0.5 ? f * 0.012 : 0, t + Math.min(dur, 0.6)); lg.connect(o1.frequency); lg.connect(o2.frequency);
        const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g2 = gain(); f1.type = f2.type = 'bandpass';
        f1.frequency.value = 650; f1.Q.value = 3; f2.frequency.value = 1100; f2.Q.value = 4; g2.gain.value = 0.6;
        mix.connect(f1); mix.connect(f2); f1.connect(g); f2.connect(g2); g2.connect(g);
        held(g, t, a, vel, dur, r); g.connect(b.in); done(o1, g);
      },
    };

    // ---- harmony ----
    const nearest = (pc, near) => { let m = near - (((near - pc) % 12) + 12) % 12; if (near - m > 6) m += 12; return m; };
    // each new chord tone goes to the voice that has the least way to move
    function voiceLead(prev, pcs, centre) {
      const out = [], left = pcs.slice();
      if (prev && prev.length === pcs.length) {
        for (const p of prev) {
          let bi = 0, bd = 99;
          left.forEach((pc, i) => { const d = Math.abs(nearest(pc, p) - p); if (d < bd) { bd = d; bi = i; } });
          out.push(nearest(left.splice(bi, 1)[0], p));
        }
      } else for (const pc of pcs) out.push(nearest(pc, centre));
      for (let i = 0; i < out.length; i++) {
        while (out[i] < centre - 9) out[i] += 12;
        while (out[i] > centre + 10) out[i] -= 12;
        if (out.indexOf(out[i]) < i) out[i] += out[i] + 12 <= centre + 14 ? 12 : -12;
      }
      return out.sort((a, b) => a - b);
    }
    function buildChord(deg, low = deg) { // root, third, fifth and ninth, and the bass under them (another of the chord's, or a pedal's)
      const n = SCALE.length, at = k => SCALE[(deg + k) % n] + 12 * Math.floor((deg + k) / n), r = at(0), pc = x => (((ROOT + x) % 12) + 12) % 12;
      let bass = 36 + pc(SCALE[low]); if (bass > 45) bass -= 12;
      padPrev = voiceLead(padPrev, [r, at(2), at(4), (at(8) - r) % 12 === 2 ? at(8) : r].map(pc), 60);
      return { bass, v: padPrev };
    }

    // ---- writing a bar ----
    function composeBar() {
      const T = resolve(st), was = P, fresh = !was || was.held || T.theme !== was.theme;
      P = T;
      const t0 = nextBar, b = P.bpm;
      if (fresh) { queue = queue.slice(qi).filter(e => e[0] < t0); qi = 0; } // (what the last cue had still to say)
      bpm = fresh ? b : bpm + (b - bpm) * 0.5;
      const spb = 60 / bpm, barDur = 4 * spb;
      // (out of silence the layers are open before the first note: they came up over two seconds, and a cue's first chord
      // after a Stop was lost in it)
      const tc = !was ? (offline ? 0.08 : 0.3) : was.held ? 0.03 : 1.2;
      for (const k in P.lv) N.bus[k].in.gain.setTargetAtTime(P.lv[k], t0, tc);
      N.tone.frequency.setTargetAtTime(P.bright, t0, tc); N.tone2.frequency.setTargetAtTime(P.bright * 1.2, t0, tc);
      N.bus.pad.lp.frequency.setTargetAtTime(clamp(P.bright * 0.16, 520, 900), t0, tc);
      N.wet.gain.setTargetAtTime(P.wet, t0, Math.min(tc, 0.5));
      nextBar = t0 + barDur;
      if (P.held) return; // (time held: nothing is written, so a silent score costs a phone nothing)
      if (fresh || bar >= WRITTEN + P.rest) bar = 0;
      const i = bar++;
      if (i >= WRITTEN) return; // (the cue said, and its rest: the street's own sound, until it is said again)
      const on = k => P.lv[k] > 0.01, first = i % 2 === 0, talk = speech(), come = i < 2 ? 0.68 : 1; // (come: a cue comes in softly, out of a silence)
      const q = (voice, bus, t, m, dur, vel, x) => queue.push([t, voice, bus, m, dur, vel, x]);
      const at = beat => t0 + beat * spb + (rng() - 0.5) * 0.012, soft = () => 0.93 + 0.07 * rng(); // (a hand's: nothing on the grid, nothing jumps out)
      if (first) {
        chord = buildChord(...[].concat(P.ch[i / 2]));
        chord.v.forEach((m, j) => q('pad', 'pad', t0 + j * 0.05, m, 2 * barDur, 0.012));
        if (on('bass')) q('sub', 'bass', t0, chord.bass, 1.8 * barDur, 0.063 * come);
      }
      const v = chord.v, lb = 60 + ROOT;
      if (on('pulse')) for (let j = 0; j < 4; j++) q('sub', 'pulse', t0 + j * spb, chord.bass + 12 + (j % 2 ? 7 : 0), spb * 0.38, j % 2 ? 0.035 : 0.05);
      if (on('drops')) for (let j = Math.floor(rng() * (1 + 1.2 * P.rain)); j > 0; j--) q('drop', 'drops', t0 + rng() * barDur, lb + 24 + SCALE[Math.floor(rng() * 7)], 0, 0.05 + 0.02 * rng(), rng() * 1.6 - 0.8);
      // a question waits for its answer, and the piano and the tune wait with it: the pad and the bass hold the chord
      if (talk > 1) return;
      if (on('keys')) {
        const k = (beat, m, vel) => q('felt', 'keys', at(beat), m, 0, vel * come * soft());
        if (P.comp === 'roll') { // a chord rolled up over two bars, and most times one note of it again
          if (first) v.forEach((m, j) => k(j * 0.16 / spb, m + (j > 1 ? 12 : 0), 0.108));
          else if (i % 8 !== 7) k(i % 4 === 1 ? 2 : 1, v[[2, 1, 3, 2][(i >> 1) % 4]] + 12, 0.088);
        } else if (P.comp === 'steps') { // walking, and every second bar a step missed
          for (let j = 0; j < (first ? 4 : 3); j++) k(j, v[[0, 2, 1, 3][j]] + (j ? 12 : 0), j ? 0.07 : 0.1);
        } else if (P.comp === 'clock') { // one note, and the chord off the beat
          for (let j = 0; j < 4; j++) k(j, lb + 7, j % 2 ? 0.034 : 0.056);
          if (first) [v[1], v[3]].forEach((m, j) => k(2.5 + j * 0.1, m, 0.075));
        } else if (P.comp === 'toll') { // low octaves, and what they leave ringing
          if (first) { k(0, chord.bass + 12, 0.14); k(0.03, chord.bass + 24, 0.1); } else v.slice(1).forEach((m, j) => k(1 + j * 0.12, m, 0.062));
        } else if (P.comp === 'rock') for (let j = 0; j < 2; j++) { k(j * 2, v[first ? 0 : 1] + 12, 0.088); k(j * 2 + 1, v[j ? 3 : 2] + 12, 0.058); } // two notes, to and fro
      } else if (first && i % 4 === 2) q('glow', 'lead', at(2), v[3] + 24, 0, 0.034); // (the roof: a far light now and then)
      if (on('felt') && !talk) for (let j = 0; j < 4; j++) if ((j === 0 && first) || rng() < 0.28) { broken = (broken + (rng() < 0.7 ? 1 : 2)) % 4; q('felt', 'felt', at(j), v[broken] + (rng() < 0.35 ? 12 : 0), 0, 0.11 * soft()); } // (the rain's broken chord; not under a voice either)
      // the tune, begun two beats before its bar, as far as the roll has got; not under a voice
      if (!talk) for (const [d, line, voice, oct] of P.tune) if (i === d - 1) {
        const n = line === HER ? clamp(2 + P.theme, 2, 5) : 5;
        for (let j = 0; j < n; j++) q(voice, 'lead', at(2 + AT[j]), lb + 12 * oct + SCALE[line[j]], LEN[j] * spb, (voice === 'glow' ? 0.14 : 0.13) * (LEN[j] > 1 ? 1.12 : 0.95) * soft());
      }
    }
    const emit = e => V[e[1]](N.bus[e[2]], e[0], e[3], e[4], e[5], e[6]);

    // ---- the scheduler: every 100 ms, write the bars that are due and start the notes 300 ms ahead ----
    function tick() {
      if (!ctx || !N || vol === 0 || ctx.state === 'closed') return;
      const now = ctx.currentTime, ahead = typeof document !== 'undefined' && document.hidden ? 1.6 : AHEAD;
      if (nextBar < now - 0.25) { nextBar = now + 0.1; queue = []; qi = 0; } // woke after a long sleep
      while (nextBar < now + ahead) { composeBar(); queue.sort((a, b) => a[0] - b[0]); }
      while (qi < queue.length && queue[qi][0] < now + ahead) {
        const e = queue[qi++];
        if (e[0] >= now) emit(e);
        else if (e[1] === 'pad' && e[0] + e[4] > now + 0.5) { e[4] -= now + 0.01 - e[0]; e[0] = now + 0.01; emit(e); } // a late pad still sounds
      }
      if (qi > 64) { queue = queue.slice(qi); qi = 0; }
    }
    function start(c, destination) {
      if (ctx && (!c || c === ctx)) { if (own && ctx.state === 'suspended') ctx.resume(); return true; } // (its own only: the game's is audio.js's to let run, which holds a phone's while a level loads, docs/LESSONS.md L53)
      if (ctx) stop();
      if (!c) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        c = new AC(); own = true;
      }
      ctx = c; offline = false;
      build(c, destination || c.destination);
      N.out.gain.setTargetAtTime(vol, c.currentTime, 0.05);
      rng = prng(seed); P = null; queue = []; qi = 0; bar = 0; padPrev = null;
      nextBar = c.currentTime + 0.12;
      timer = setInterval(tick, 100);
      tick();
      return true;
    }
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
      if (ctx && N) {
        const out = N.out, c = ctx, mine = own, done = N.verbDone;
        try { out.gain.cancelScheduledValues(c.currentTime); out.gain.setTargetAtTime(0, c.currentTime, 0.08); } catch (e) { /* the context closed */ }
        setTimeout(() => { try { out.disconnect(); if (done) done(); if (mine) c.close(); } catch (e) { /* the context closed */ } }, 600);
      }
      ctx = null; N = null; P = null; own = false; queue = []; qi = 0;
    }
    function set(state) {
      const was = st.held;
      st = normalise(st, state);
      if (ctx && N && !offline) { // these don't wait for the bar line
        const T = resolve(st), now = ctx.currentTime;
        if (was && !T.held) nextBar = now + 0.4; // (time runs: the cue begins with its frame, not on what is left of a bar nobody heard)
        if (T.held) { queue = []; qi = 0; for (const k in T.lv) N.bus[k].in.gain.setTargetAtTime(0, now, 0.15); } // (time is braked in under a second: the score is out in half of one, 29 dB down)
      }
    }
    function sting(kind, at) {
      if (!ctx || !N || vol === 0 || !STINGS[kind]) return false;
      const t = (at != null ? at : ctx.currentTime) + 0.02, base = 60 + ROOT;
      for (const [dt, semis, voice, dur, vel] of STINGS[kind](P || resolve(st))) V[voice](N.bus.sting, t + dt, base + semis, dur, vel);
      return true;
    }
    function volume(v) {
      if (v === undefined) return vol;
      vol = clamp(+v || 0, 0, 1);
      if (persist) { try { localStorage.setItem(KEY, String(vol)); } catch (e) { /* storage blocked */ } }
      if (ctx && N) N.out.gain.setTargetAtTime(vol, ctx.currentTime, 0.08);
      return vol;
    }
    function describe() {
      if (vol === 0) return 'Off';
      return P ? describeOf(P, bpm) : describeOf(resolve(st), 0);
    }
    // everything written up front on an offline context; states: one state, or a list of
    // { at: seconds, ...state } taken up on the bar line after `at`; a state's `stings` is a list
    // of [seconds, kind]
    function render(off, seconds, states) {
      const list = (Array.isArray(states) ? states.slice() : [Object.assign({ at: 0 }, states)]).sort((a, b) => (a.at || 0) - (b.at || 0));
      const stings = [];
      for (const s of list) for (const g of s.stings || []) stings.push(g);
      stings.sort((a, b) => a[0] - b[0]);
      ctx = off; offline = true;
      build(off, off.destination);
      N.out.gain.value = vol;
      nextBar = 0.05;
      let li = 0, si = 0;
      while (nextBar < seconds) {
        while (li < list.length && (list[li].at || 0) <= nextBar) st = normalise(st, list[li++]);
        composeBar();
        while (si < stings.length && stings[si][0] < nextBar) { sting(stings[si][1], stings[si][0]); si++; }
      }
      for (const e of queue) if (e[0] < seconds) emit(e);
      queue = [];
    }
    // a fixed score, written whole on an offline context (song() below): the karaoke box's songs, each its chords, its
    // tune and its feel, played by the score's own voices through its own room
    function score(off, S) {
      ctx = off; offline = true; tidy = true;
      build(off, off.destination);
      N.out.gain.value = 1;
      const lv = { pad: 0.42, keys: 0.62, lead: 0.62, bass: 0.95, drums: 0.9, felt: 0.5 };
      for (const k in lv) N.bus[k].in.gain.value = S.solo && k !== S.solo ? 0 : lv[k]; // (solo: one layer alone, for tools/song_check.js)
      // (a part: the song without its tune, or the tune alone through the same room, so that a player's presses can open the
      // tune over its backing as they sing it: busk.js, livehouse.js; docs/STAGE.md "You play the song")
      if (S.part === 'backing') N.bus.lead.in.gain.value = 0;
      if (S.part === 'lead') for (const k in lv) if (k !== 'lead') N.bus[k].in.gain.value = 0;
      if (S.guide != null) N.bus.lead.in.gain.value *= S.guide;
      N.bus.drums.lp.frequency.value = 9000; N.tone.frequency.value = N.tone2.frequency.value = 7600; N.wet.gain.value = S.solo ? 0 : 1.1;
      // (each note kept as an event and made only when the render nears it, song() below: a graph of every note of a
      // song at once is processed whole from its first sample, and took a phone's render ten times as long)
      const ev = [], Q = new Proxy({}, { get: (_, v) => (b, t, ...rest) => ev.push([t, () => V[v](b, t, ...rest)]) });
      const T = beat => beatTime(S, beat), spb = 60 / S.bpm, root = S.root, style = S.style || 'ballad', bar = 4;
      const tones = (semi, q) => { // the chord's tones over its root, a 7th or a 9th where it names one
        const Q = { maj: [0, 4, 7], m: [0, 3, 7], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 7: [0, 4, 7, 10], sus: [0, 5, 7, 10], add9: [0, 4, 7, 14], m9: [0, 3, 7, 10, 14] }[q] || [0, 4, 7];
        return Q.map(x => x + semi);
      };
      let prev = null;
      for (const [b0, semi, q] of S.chords) {
        const t = T(b0 * bar), len = bar * spb, pcs = tones(semi, q).map(x => ((x % 12) + 12) % 12);
        // the pad and the keys voiced near middle C, each tone to the nearest of the last chord's (voice-led)
        const centre = 60 + (root % 12 > 6 ? root % 12 - 12 : root % 12);
        const v = voiceLead(prev, pcs.map(pc => (pc + root) % 12), centre); prev = v;
        const r0 = root - 24 + (((semi % 12) + 12) % 12) - (((semi % 12) + 12) % 12 > 7 ? 12 : 0); // (the bass's root, in the octave under the voice)
        // a busker's accompaniment, one instrument and a voice (docs/STAGE.md): a guitar strummed (down on the beat, up on
        // its off-beat, a picked bass note on one and three), a stage piano's two hands, or the voice alone over a hum and
        // fingers snapped on two and four
        if (S.band === 'guitar' || S.band === 'keys' || S.band === 'voice') {
          const strum = (tt, up, vel) => { const ns = [r0 + 12, ...v].sort((a, b) => a - b); (up ? ns.slice(1).reverse() : ns).forEach((m, i) => Q.pluck(N.bus.keys, tt + i * (up ? 0.008 : 0.013), m, spb, vel * (1 - i * 0.05))); };
          for (let k = 0; k < 4; k++) {
            const tb = b0 * bar + k, sw = style === 'ballad' ? 0 : 1;
            if (S.band === 'guitar') {
              if (k === 0 || k === 2) Q.pluck(N.bus.bass, T(tb), r0 + 12, spb * 1.5, 0.09);
              strum(T(tb), false, k === 0 ? 0.05 : 0.038);
              if (sw && (k === 1 || k === 3)) strum(T(tb + 0.5), true, 0.026);
              if (!sw && k === 3) strum(T(tb + 0.5), true, 0.02);
              if (S.duo) for (const e of [0, 0.5]) Q.pluck(N.bus.felt, T(tb + e) + 0.004, v[(k * 2 + (e ? 1 : 0)) % v.length] + 12, spb * 0.6, 0.03); // (Haru's guitar, picked under yours)
            } else if (S.band === 'keys') {
              if (k === 0 || k === 2) Q.felt(N.bus.felt, T(tb), r0 + 12, spb * 2, 0.07);
              if (k === 0 || (sw && k === 2)) for (const m of v) Q.felt(N.bus.felt, T(tb), m + 12, spb * 2, 0.034);
              if (k === 1 || k === 3) for (const m of v) Q.ep(N.bus.keys, T(tb + (sw ? 0.5 : 0)), m, spb * 0.8, 0.026);
            } else {
              if (k === 0) for (const m of v) Q.pad(N.bus.pad, t, m, len * 0.98, 0.022);
              if (k === 1 || k === 3) Q.clap(N.bus.drums, T(tb), 8, 0, 0.12);
            }
          }
          continue;
        }
        for (const m of v) Q.pad(N.bus.pad, t, m, len * 0.98, 0.045);
        if (S.band === 'band') { const ns = [r0 + 12, ...v].sort((a, b) => a - b); for (const k of [0, 2]) ns.forEach((m, i) => Q.pluck(N.bus.keys, T(b0 * bar + k) + i * 0.012, m + 12, spb, 0.022)); } // (the live's band: a guitar under the keys)
        if (style !== 'shuffle') Q.sub(N.bus.bass, t, r0, spb * (style === 'pop' ? 0.45 : 1.6), 0.2);
        for (let k = 0; k < 4; k++) {
          const tb = b0 * bar + k;
          if (style === 'ballad') {
            if (k === 0 || k === 2) for (const m of v) Q.ep(N.bus.keys, T(tb), m, spb * 1.8, 0.05);
            Q.felt(N.bus.felt, T(tb + 0.5), v[(k + 1) % v.length] + 12, spb, 0.03);
            if (k === 2) Q.sub(N.bus.bass, T(tb), r0 + 7, spb, 0.14);
            if (k === 0) Q.kick(N.bus.drums, T(tb), 0, 0, 0.5); if (k === 2) Q.kick(N.bus.drums, T(tb + 0.5), 0, 0, 0.3);
            if (k === 1 || k === 3) Q.snare(N.bus.drums, T(tb), 0, 0, 0.12);
            Q.hat(N.bus.drums, T(tb), 0, 0.1, 0.018); Q.hat(N.bus.drums, T(tb + 0.5), 0, 0.1, 0.012);
          } else if (style === 'shuffle') {
            if (k === 1 || k === 3) for (const m of v) Q.ep(N.bus.keys, T(tb), m, spb * 0.6, 0.05);
            if (k === 2) for (const m of v) Q.ep(N.bus.keys, T(tb + 0.5), m, spb * 0.4, 0.035);
            Q.sub(N.bus.bass, T(tb), r0 + [0, 7, 12, 7][k], spb * 0.8, 0.16);
            if (k === 0 || k === 2) Q.kick(N.bus.drums, T(tb), 0, 0, 0.45);
            if (k === 1 || k === 3) Q.snare(N.bus.drums, T(tb), 0, 0, 0.14);
            Q.hat(N.bus.drums, T(tb), 0, 0.1, 0.02); Q.hat(N.bus.drums, T(tb + 0.5), 0, 0.1, 0.014);
          } else { // pop: eighths in the keys and the bass, four on the floor under a backbeat
            for (const e of [0, 0.5]) { Q.ep(N.bus.keys, T(tb + e), v[(k * 2 + (e ? 1 : 0)) % v.length] + 12, spb * 0.45, 0.035); if (k || e) Q.sub(N.bus.bass, T(tb + e), r0, spb * 0.4, 0.15); }
            if (k === 0) for (const m of v) Q.ep(N.bus.keys, T(tb), m, spb * 1.5, 0.04);
            Q.kick(N.bus.drums, T(tb), 0, 0, 0.5);
            if (k === 1 || k === 3) Q.snare(N.bus.drums, T(tb), 0, 0, 0.17);
            Q.hat(N.bus.drums, T(tb + 0.5), 0, k === 3 ? 0.4 : 0.1, 0.024); Q.hat(N.bus.drums, T(tb), 0, 0.1, 0.012);
          }
        }
      }
      // the tune, sung by the guide voice
      for (const [b, semi, len] of S.notes) Q.vox(N.bus.lead, T(b), root + semi, Math.max(0.12, (T(b + len) - T(b)) * 0.92), 0.1);
      // the song's last chord rung out by the felt piano
      const last = S.chords[S.chords.length - 1];
      if (last) for (const m of (prev || [])) Q.felt(N.bus.felt, T((S.bars) * bar), m, spb * 4, 0.05);
      // a room's applause at the end (the live house's: S.applause people), each pair of hands a few claps over three seconds
      if (S.applause && S.part !== 'lead') { const t0 = T(S.bars * bar) + 0.3, n = Math.min(60, S.applause); for (let i = 0; i < n; i++) { const st = t0 + rng() * 0.6, rate = 0.17 + rng() * 0.08, many = 6 + Math.floor(rng() * 10); for (let j = 0; j < many; j++) Q.clap(N.bus.drums, st + j * rate + rng() * 0.02, Math.floor(rng() * 12), 0, 0.05 * (1 - j / (many + 4))); } }
      return ev.sort((a, b) => a[0] - b[0]);
    }
    return {
      start, stop, set, sting, volume, describe, impulse, // (impulse: the score's room, for tools/reverb_check.js)
      get playing() { return !!ctx && !!timer; },
      get off() { return vol === 0; },
      get state() { return Object.assign({}, st); },
      _render: render, _song: score,
    };
  }

  // the score for a state (or a list of timed states), rendered offline, for films and tests: the
  // same call gives the same composition, and samples that agree to within float rounding (about
  // 1e-6, far below a 16-bit step: a browser sums the notes on a bus in no fixed order). It is
  // rendered at full volume, before the game's master.
  // (ring: seconds more for the last notes to die away in, with nothing new written: tools/load_cue.js)
  function bounce(seconds, state, sampleRate = 44100, ring = 0) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OC) return Promise.reject(new Error('no OfflineAudioContext'));
    const off = new OC(2, Math.ceil((seconds + ring) * sampleRate), sampleRate);
    const first = Array.isArray(state) ? state[0] : state;
    create({ volume: 1, persist: false, seed: first && first.seed })._render(off, seconds, state || {});
    return off.startRendering();
  }
  const describe = state => describeOf(resolve(normalise(DEFAULTS, state)), 0);

  // The score while the page loads (docs/SOUND.md "Before the first frame"): a few bars of the score, bounced ahead of
  // time into a file (tools/load_cue.js) and played as one looping buffer. Not written live: the live score writes its
  // notes 300 ms ahead from a timer, and a page that is parsing and building a city holds the main thread for longer
  // than that; and not bounced here, which takes a desktop thirteen seconds of the load. A buffer plays on the audio
  // thread and never drops a note. The file is the loop and a little of its second time round, so `seconds` of it from
  // `lead` in is one turn whatever a decoder pads its start with. It is decoded once the context runs (a page that is
  // never touched keeps no samples), and let go when it is stopped.
  //   const cue = OEMusic.loop(ctx, bus, 'assets/story/late/cue.mp3', 35.556);   cue.stop(5);   // fades, then lets go
  // `seconds` 0: played once, from its start, at `level` (the coda, game.js); `wait`: decoded and kept until go()
  function loop(c, dest, url, seconds, lead = 0.25, level = 1, wait = false) {
    let go = null; const begun = wait ? new Promise(r => { go = r; }) : null;
    const vol = loadVolume(), out = c.createGain();
    let src = null, dead = !vol, from = null;
    out.gain.value = 0; out.connect(dest);
    const running = () => new Promise(r => { const go = () => { if (c.state !== 'suspended') { c.removeEventListener('statechange', go); r(); } }; c.addEventListener('statechange', go); go(); });
    const made = dead ? Promise.resolve(false) : Promise.all([fetch(url).then(r => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.arrayBuffer(); }), running()])
      .then(([bytes]) => (dead ? null : c.decodeAudioData(bytes))).then(buf => (begun ? begun.then(() => buf) : buf)).then(buf => {
        if (dead || !buf) return false;
        src = c.createBufferSource(); src.buffer = buf; src.connect(out);
        if (seconds) { src.loop = true; src.loopStart = lead; src.loopEnd = lead + seconds; }
        from = c.currentTime + 0.012; src.start(from, lead);
        out.gain.setTargetAtTime(vol * level, c.currentTime, seconds ? 0.9 : 0.01);
        return true;
      }).catch(e => { console.warn('music: no loading cue', e); return false; });
    function stop(fade = 3) {
      if (dead) return;
      dead = true;
      try { out.gain.cancelScheduledValues(c.currentTime); out.gain.setTargetAtTime(0, c.currentTime, fade / 4); } catch (e) { /* the context closed */ }
      const ms = fade * 2000 + 200;
      setTimeout(() => { try { if (src) src.stop(); out.disconnect(); } catch (e) { /* the context closed */ } src = null; }, ms); // (eight of its time constants: 70 dB down, where a stop is not heard)
      return ms; // (how long until it is gone: a film's score waits on it, game.js cueOut)
    }
    return { stop, made, go: () => { if (go) go(); }, at: () => (from == null ? null : c.currentTime - from) }; // (at: how many seconds of it have played)
  }
  // A song's beat on its clock (seconds from the render's start): SONG_LEAD of silence first, and a shuffle's off-beat
  // eighths late, at two thirds of the beat. The karaoke box's lyrics and marks are read from the same clock (karaoke.js)
  const SONG_LEAD = 0.4;
  function beatTime(S, beat) {
    const spb = 60 / S.bpm, w = Math.floor(beat), f = beat - w;
    const sw = S.swing ? (f < 0.5 ? f * (2 / 3) / 0.5 : 2 / 3 + (f - 0.5) * (1 / 3) / 0.5) : f;
    return SONG_LEAD + (w + sw) * spb;
  }
  // A fixed score rendered offline: S = { bpm, root (MIDI), style 'ballad' | 'shuffle' | 'pop', swing, bars, chords:
  // [[bar, semitones over the root, quality]], notes: [[beat, semitones over the root, beats]] }. Deterministic, at full
  // volume; the buffer plays on the audio thread (a desktop) or as a phone's tune (audio.js tune, docs/SOUND.md)
  function song(S, sampleRate = 44100) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OC) return Promise.reject(new Error('no OfflineAudioContext'));
    const seconds = beatTime(S, S.bars * 4) + 3.5 + (S.applause && S.part !== 'lead' ? 3 : 0);
    const off = new OC(2, Math.ceil(seconds * sampleRate), sampleRate);
    const ev = create({ volume: 1, persist: false, seed: 0x5096 })._song(off, S), STEP = 2;
    let i = 0;
    const feed = upto => { while (i < ev.length && ev[i][0] < upto) ev[i++][1](); };
    feed(STEP + 0.5);
    if (off.suspend) for (let t = STEP; t < seconds - 0.1; t += STEP) off.suspend(t).then(() => { feed(t + STEP + 0.5); off.resume(); });
    else feed(Infinity); // (an old Safari's offline context cannot be suspended: every note at once)
    return off.startRendering();
  }
  return { create, bounce, loop, describe, song, beatTime, stings: STING_KINDS, cues: CUES.map(c => ({ bars: WRITTEN, rest: c.rest, bpm: c.bpm })) };
})();
