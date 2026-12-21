// The game's score, synthesised with Web Audio (no audio files): soothing light music that makes
// the game restful to play, following the hour, the weather, the city and what the player is doing.
// It is soft, slow and close: a felt piano, warm pads, soft mallets, a breathy flute and a sub bass,
// in a dark room, over a breath of room tone. Chords come from small hand-written progressions per
// time of day, the pads are voice-led, the melody is a seeded contour walk on the mode's scale.
// Nothing is bright or sharp: every voice is a sine or a heavily low-passed wave with a gentle
// attack, and the whole bus is low-passed. Everything is original and generic in idiom.
//
//   const music = OEMusic.create();
//   music.start(OEAudio.ctx, OEAudio.musicBus());   // after the Play click; safe to call twice
//   music.set({ slot: 'evening', hour: 18.5, rain: 0.6, palette: 'kyoto', mode: 'foot' });
//   music.sting('job');
//   OEMusic.bounce(16, { slot: 'night' }).then(buffer => ...);   // offline and deterministic
//
// A change of state is taken up on the next bar line and settles over two to four bars: the tempo
// glides, the layers fade through their buses, and a new key starts on its tonic under the old
// pad's release. Only the talking duck, the room (indoors) and the volume move at once.
'use strict';
window.OEMusic = (function () {
  const SLOTS = ['morning', 'daytime', 'evening', 'night'];
  const TRAVEL = ['foot', 'car', 'ride', 'ferry', 'heli', 'rail'];
  const PALETTES = ['default', 'tokyo', 'kyoto', 'sydney', 'alpine', 'bluehour'];
  const ALIAS = { queenstown: 'alpine' };
  const STING_KINDS = ['day', 'rank', 'job', 'stamp', 'fail', 'message', 'note', 'turn', 'doubt', 'meet', 'found'];
  const NOTE = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MODES = {
    lydian: [0, 2, 4, 6, 7, 9, 11], ionian: [0, 2, 4, 5, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10],
  };
  const KEY = 'bh-music', AHEAD = 0.3, TRIM = 0.58;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function prng(a) { // mulberry32
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ---- what each hour plays; a palette then bends it towards its city ----
  // progs: scale degrees (0 = the tonic), one chord every `bars` bars; mel: the melody's scale in
  // semitones over the tonic; comp/bass/drums: the pattern each layer plays; lead: melody density;
  // keys/voice: the instruments; bright: the bus low-pass (Hz); air: the room tone's level
  const BASE = {
    morning: { bpm: 70, root: 0, mode: 'lydian', ext: 'add9', bars: 1, progs: [[0, 1, 0, 4], [0, 4, 5, 1], [0, 2, 1, 4]], mel: [0, 2, 4, 7, 9, 11],
      comp: 'arp', bass: 'root', drums: 'none', lead: 0.4, keys: 'mallet', voice: 'felt', bright: 5600, air: 0.7 },
    daytime: { bpm: 74, root: 7, mode: 'ionian', ext: '7', bars: 1, progs: [[0, 5, 3, 4], [0, 3, 1, 4], [2, 5, 1, 4], [0, 2, 3, 4]], mel: [0, 2, 4, 7, 9],
      comp: 'chord', bass: 'root', drums: 'soft', lead: 0.42, keys: 'felt', voice: 'mallet', bright: 5600, air: 0.6 },
    evening: { bpm: 63, root: 2, mode: 'dorian', ext: '9', bars: 1, progs: [[0, 3, 0, 4], [0, 2, 3, 4], [0, 3, 6, 4]], mel: [0, 2, 3, 5, 7, 9, 10],
      comp: 'chord', bass: 'root', drums: 'heart', lead: 0.36, keys: 'ep', voice: 'felt', bright: 4600, air: 0.85 },
    night: { bpm: 53, root: 9, mode: 'aeolian', ext: '9', bars: 2, progs: [[0, 5, 3, 4], [0, 3, 5, 6], [0, 5, 0, 3]], mel: [0, 2, 3, 7, 10],
      comp: 'roll', bass: 'long', drums: 'none', lead: 0.2, keys: 'felt', voice: 'glow', bright: 3800, air: 1 },
  };
  const PAL = {
    // soft electric keys and extended chords, a kalimba for a lead
    tokyo(p, slot) {
      const minor = slot === 'evening' || slot === 'night';
      p.root = { morning: 10, daytime: 5, evening: 2, night: 7 }[slot];
      p.bpm += 2; p.mode = minor ? 'aeolian' : 'ionian'; p.ext = '9';
      p.progs = minor ? [[5, 6, 4, 0], [3, 6, 2, 5], [5, 4, 0, 0]] : [[3, 4, 2, 5], [1, 4, 0, 5], [3, 2, 1, 0]];
      p.mel = minor ? [0, 2, 3, 5, 7, 10] : [0, 2, 4, 7, 9, 11];
      p.keys = 'ep'; p.voice = 'kalimba';
      if (slot !== 'night') { p.comp = 'chord'; p.drums = 'soft'; }
    },
    // a soft harp and a breathy flute over a drone, on the yo scale by day and the in scale
    // after dark; no chords, no percussion
    kyoto(p, slot) {
      const dark = slot === 'evening' || slot === 'night';
      p.root = 2; p.bpm = Math.max(48, p.bpm * 0.92); p.harmony = 'drone'; p.bars = 2;
      p.scale = dark ? [0, 1, 5, 7, 8] : [0, 2, 5, 7, 9]; p.modeName = dark ? 'in' : 'yo'; p.mel = p.scale;
      p.progs = dark ? [[0, 0, 2, 0], [0, 2, 0, 0]] : [[0, 0, 3, 0], [0, 2, 0, 3], [0, 3, 2, 0]];
      p.comp = 'harp'; p.keys = 'harp'; p.voice = 'flute'; p.bass = 'none'; p.drums = 'none';
      p.lead = slot === 'night' ? 0.2 : 0.3; p.lv.bass = 0; p.lv.drums = 0; p.wet += 0.3; p.leadVel *= 0.38;
    },
    // a felt piano and a warm marimba on the major pentatonic
    sydney(p, slot) {
      p.root = (p.root + 2) % 12; p.bpm += 1; p.keys = 'felt'; p.voice = 'mallet'; p.ext = slot === 'night' ? '7' : 'add9';
      if (slot === 'evening') { p.mode = 'mixolydian'; p.progs = [[0, 6, 3, 0], [0, 3, 6, 3], [0, 4, 3, 0]]; }
      if (slot === 'night') { p.mode = 'dorian'; p.progs = [[0, 3, 0, 4], [0, 6, 3, 0]]; }
      p.mel = slot === 'night' ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
      if (slot !== 'night') { p.comp = 'arp'; p.drums = slot === 'daytime' ? 'soft' : 'none'; }
      p.lower = true; // the melody an octave down: warm, never piercing
    },
    // a story's score (Blue Hour, docs/SOUND.md "The score"): not music to walk to but a case being put together. A
    // felt piano and a low pad in C sharp minor, no percussion, nothing improvised: the only tune is the theme
    // (state.theme), five notes for the five syllables of the first line anyone says, of which the score knows only as
    // many as the roll has frames; and his answer, the same five turned upside down, which meets hers on one note
    bluehour(p, slot) {
      p.root = 1; p.mode = 'aeolian'; p.ext = 'add9'; p.bars = 2; p.bpm = slot === 'night' ? 50 : 54;
      p.progs = slot === 'night' ? [[0, 5, 3, 4], [0, 3, 5, 6]] : [[0, 5, 2, 6], [0, 3, 5, 4]];
      p.mel = [0, 2, 3, 5, 7, 8, 10]; p.comp = 'roll'; p.keys = 'felt'; p.voice = 'glow'; p.bass = 'long'; p.drums = 'none';
      p.lv.drums = 0; p.lv.keys = 0.8; p.lead = 0; p.wet += 0.4; p.bright = 4200;
      p.her = [4, 2, 1, 0, 2]; p.his = [0, 2, 3, 4, 2];
    },
    // open fifths and soft glowing bells, slower, no percussion
    alpine(p, slot) {
      p.root = (p.root + 5) % 12; p.bpm *= 0.94; p.harmony = 'fifths'; p.bars = 2;
      p.mel = slot === 'morning' || slot === 'daytime' ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10];
      p.comp = 'arp'; p.arp = 0.4; p.keys = 'mallet'; p.voice = 'glow'; p.bass = 'long'; p.drums = 'none';
      p.lead = Math.min(p.lead, 0.3); p.lv.drums = 0; p.wet += 0.3;
    },
  };
  const DEFAULTS = { slot: 'daytime', hour: 13, rain: 0, wind: 0, snow: false, district: null, palette: null, mode: 'foot', indoors: false, talking: false, event: null,
    theme: 0, held: false }; // (a story's: how many frames of the roll are taken, which is how much of its theme the score knows; and time held)
  function slotOf(hour) { const h = ((hour % 24) + 24) % 24; return h < 5 ? 'night' : h < 10 ? 'morning' : h < 17 ? 'daytime' : h < 21 ? 'evening' : 'night'; }
  // a state, merged over the last one and made safe
  function normalise(prev, s) {
    const o = Object.assign({}, prev);
    if (s) for (const k in DEFAULTS) if (s[k] !== undefined) o[k] = s[k];
    o.hour = Number.isFinite(+o.hour) ? ((+o.hour % 24) + 24) % 24 : 13;
    if (s && s.slot === undefined && s.hour !== undefined) o.slot = slotOf(o.hour);
    if (SLOTS.indexOf(o.slot) < 0) o.slot = slotOf(o.hour);
    o.rain = clamp(+o.rain || 0, 0, 1); o.wind = clamp(+o.wind || 0, 0, 1); o.snow = !!o.snow;
    o.mode = TRAVEL.indexOf(o.mode) < 0 ? 'foot' : o.mode;
    o.indoors = !!o.indoors; o.talking = !!o.talking; o.held = !!o.held; o.theme = clamp(Math.floor(+o.theme || 0), 0, 9);
    o.palette = o.palette ? String(o.palette).toLowerCase() : null;
    o.district = o.district ? String(o.district) : null; o.event = o.event ? String(o.event) : null;
    return o;
  }
  // the programme a state asks for
  function resolve(s) {
    const b = BASE[s.slot];
    let pal = s.palette ? (ALIAS[s.palette] || s.palette) : 'default';
    if (!PAL[pal]) pal = 'default';
    const p = Object.assign({}, b, { slot: s.slot, pal, harmony: 'tertian', keyVel: 0.12, leadVel: 0.17, arp: 0.62, wet: 1.6, lower: false,
      lv: { pad: 1, keys: 1, lead: 1, bass: 1, drums: 1, felt: 0, pulse: 0, drops: 0, air: b.air } });
    if (PAL[pal]) PAL[pal](p, s.slot);
    p.scale = p.scale || MODES[p.mode]; p.modeName = p.modeName || p.mode;
    // the sun: a little brighter and quicker at midday
    const sun = 0.5 + 0.5 * Math.cos((s.hour - 13) * Math.PI / 12);
    p.bright *= 0.92 + 0.16 * sun; p.bpm += sun - 0.5;
    // rain: slower and darker, the percussion gives way to a felt piano, drops on the window
    p.rain = s.rain; p.rainy = s.rain > 0.25;
    p.bpm *= 1 - 0.08 * s.rain; p.bright *= 1 - 0.4 * s.rain;
    if (p.rainy) { p.drums = 'none'; p.lv.drums = 0; p.lv.felt = 1; p.lv.drops = 1; p.lv.keys *= 0.7; p.lead *= 0.8; p.wet += 0.2; p.lv.air *= 1.3; }
    // wind and snow thin the texture
    p.thin = clamp(s.wind * 0.7 + (s.snow ? 0.45 : 0), 0, 1);
    p.lv.keys *= 1 - 0.5 * p.thin; p.lv.drums *= 1 - 0.8 * p.thin; p.lv.bass *= 1 - 0.4 * p.thin; p.lead *= 1 - 0.5 * p.thin;
    if (s.snow) { p.bright *= 0.85; p.wet += 0.2; }
    // travel: a soft low pulse in a car, on a ride or a train; from a helicopter only the pads carry
    p.mode2 = s.mode;
    if (s.mode === 'car' || s.mode === 'ride') p.lv.pulse = 1;
    else if (s.mode === 'rail') p.lv.pulse = 0.6;
    else if (s.mode === 'ferry') { p.bpm *= 0.96; p.lv.pad *= 1.15; p.lv.drums *= 0.6; }
    else if (s.mode === 'heli') { p.lv.keys = 0; p.lv.drums = 0; p.lv.felt = 0; p.lv.pulse = 0; p.lv.bass *= 0.3; p.lv.lead *= 0.3; p.lead *= 0.5; p.lv.pad *= 1.2; p.lv.air *= 0.5; }
    // indoors: drier and closer
    p.indoors = s.indoors;
    if (s.indoors) { p.wet *= 0.4; p.lv.drums *= 0.6; p.lv.drops *= 0.5; p.lv.keys *= 1.1; }
    // time held (a story's Stop): the score is time's, so all of it goes with it, in half a second. Only the story's own
    // sound is left in a stopped street (its choir, its glass, the player's steps): a score under them was a fourth layer
    // the owner heard as "still sound" (25 Nov 2026). The stings are not layers and still sound (the meeting's chord)
    p.held = !!s.held && !!p.her; p.theme = s.theme;
    if (p.held) for (const k in p.lv) p.lv[k] = 0;
    p.duck = s.talking ? 0.562 : 1; // 5 dB under speech
    p.event = s.event;
    if (s.event) p.bpm += 1;
    p.bright = clamp(p.bright, 1800, 6000);
    p.dseed = s.district ? hash(s.district) : 0;
    p.key = p.slot + '|' + pal; // the harmonic material
    p.id = [p.key, p.rainy ? 'r' : 'd', s.mode === 'heli' ? 'h' : p.lv.pulse ? 'p' : 'f', p.held ? 's' : ''].join('|');
    return p;
  }
  function describeOf(p, s, bpm) {
    const parts = [cap(p.slot)];
    if (p.rainy) parts.push('rain'); else if (s.snow) parts.push('snow'); else if (s.wind > 0.5) parts.push('wind');
    if (p.pal !== 'default') parts.push(cap(p.pal) + ' palette');
    if (s.mode !== 'foot') parts.push(s.mode);
    if (s.indoors) parts.push('indoors');
    if (s.event) parts.push(s.event);
    parts.push(Math.round(bpm || p.bpm) + ' bpm', NOTE[p.root] + ' ' + p.modeName);
    return parts.join(' · ');
  }

  // melody rhythms, as [sixteenth it starts on, its length in sixteenths]: few notes, long ones
  const CELLS = {
    sparse: [[[0, 8]], [[4, 8]], [[0, 6], [8, 8]], [[6, 10]], [[4, 6], [12, 4]]],
    mid: [[[0, 4], [4, 4], [8, 8]], [[0, 6], [6, 4], [12, 4]], [[4, 4], [8, 4], [12, 4]], [[0, 8], [8, 4], [12, 4]], [[2, 6], [8, 8]]],
  };
  // stings: two or three soft notes with a long tail, as [delay s, semitones over the tonic,
  // voice, length s, level]; th is the mode's third
  const STINGS = {
    day: () => [[0, 0, 'felt', 2.5, 0.2], [0.3, 7, 'mallet', 2.5, 0.18], [0.6, 12, 'mallet', 3, 0.18]],
    rank: th => [[0, 7, 'mallet', 2, 0.18], [0.2, 12, 'mallet', 2, 0.18], [0.4, 12 + th, 'glow', 3, 0.16]],
    job: th => [[0, th, 'felt', 2, 0.2], [0.22, 7, 'felt', 2, 0.2], [0.44, 12, 'mallet', 2.5, 0.18]],
    stamp: () => [[0, -12, 'felt', 2, 0.22], [0.14, 7, 'mallet', 2, 0.15]],
    fail: th => [[0, 7, 'felt', 2, 0.18], [0.32, th, 'felt', 2.5, 0.17]],
    message: () => [[0, 7, 'mallet', 1.5, 0.15], [0.16, 12, 'mallet', 2, 0.16]],
    // a story's (the bluehour palette's theme; elsewhere a plain figure on the same degrees): `note`, a print taken, is
    // the one note of the theme the roll has just earned; `turn`, the case turned over, a low octave and the sixth
    // over it; `doubt`, the false solution, her first three notes with the second of them a semitone flat; `meet`, the
    // two lines in contrary motion to one note, and the major chord on that note after it, the only one in the
    // score; `found`, the last note alone and the third over it
    note: (th, T) => { const m = T.mel || T.scale, h = T.her || [4, 2, 1, 0, 2], j = clamp(1 + (T.theme || 0), 0, 4); return [[0, 12 + m[h[j]], 'glow', 3.5, 0.17], [0.02, m[h[j]], 'felt', 2.5, 0.08]]; },
    turn: () => [[0, -24, 'felt', 3.4, 0.15], [0.03, -12, 'felt', 3.4, 0.13], [0.5, -4, 'felt', 3, 0.15], [0.5, 8, 'glow', 3.5, 0.1]],
    doubt: (th, T) => { const m = T.mel || T.scale, h = T.her || [4, 2, 1, 0, 2]; return [[0, 12 + m[h[0]], 'glow', 3, 0.13], [0.9, 12 + m[h[1]] - 1, 'glow', 3, 0.13], [1.8, 12 + m[h[2]] - 1, 'glow', 3.8, 0.13], [1.8, -12 + m[h[2]] - 1, 'felt', 3, 0.08]]; },
    meet: (th, T) => { const m = T.mel || T.scale, h = T.her || [4, 2, 1, 0, 2], a = T.his || [0, 2, 3, 4, 2], o = [];
      for (let j = 0; j < 5; j++) o.push([j * 1.15, 12 + m[h[j]], 'glow', 4, 0.13], [j * 1.15, m[a[j]], 'felt', 3.4, 0.12]);
      return o.concat([[5.9, -9, 'felt', 4.5, 0.15], [5.95, 8, 'felt', 4.5, 0.11], [6.0, 10, 'felt', 4.5, 0.1], [6.3, 20, 'glow', 5, 0.12]]); }, // (E major, on the note they met on)
    // `title`: the story's name, once, as the first frame resolves (story.js resume): the low tonic, and the theme's first
    // two notes in the glow over it, slow, the score's own and no louder than a print's note
    title: (th, T) => { const m = T.mel || T.scale, h = T.her || [4, 2, 1, 0, 2]; return [[0, -12, 'felt', 4.5, 0.12], [0.04, m[h[0]], 'felt', 3.5, 0.08], [0.7, 12 + m[h[0]], 'glow', 4.5, 0.12], [1.5, 12 + m[h[1]], 'glow', 5, 0.11]]; },
    found: (th, T) => { const m = T.mel || T.scale, h = T.her || [4, 2, 1, 0, 2]; return [[0, 12 + m[h[4]], 'glow', 4.5, 0.15], [1.3, 19, 'glow', 5, 0.1], [1.3, -12, 'felt', 4, 0.1]]; },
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
    // the sequencer: the programme playing, the bar being written, the phrase and its chord
    let P = null, bpm = 0, nextBar = 0, barNo = 0, phraseBar = 0, progNo = 0, prog = null, chord = null, padPrev = null, xf = 0, rest = false;
    let queue = [], qi = 0;
    const M = { pos: 0, dir: 1, motif: null, harp: 0, felt: 0 };
    const pick = a => a[Math.floor(rng() * a.length)];

    // ---- the graph: a bus per layer into a tone filter, the talking duck, a soft limit and the volume ----
    function build(c, dest) {
      const g = v => { const n = c.createGain(); n.gain.value = v; return n; };
      const lowpass = (f, q) => { const n = c.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = q; return n; };
      N = { bus: {}, live: [] };
      N.out = g(0); N.out.connect(dest);
      // a soft knee from 0.4, never past 0.7: a guard, not a sound; the mix sits well under it
      N.limit = c.createWaveShaper();
      const curve = new Float32Array(2049);
      for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.4 ? a : 0.4 + 0.3 * Math.tanh((a - 0.4) / 0.3)); }
      N.limit.curve = curve; N.limit.connect(N.out);
      N.duck = g(1); N.duck.connect(N.limit);
      // everything goes through two low-passes in a row: nothing bright leaves the bus
      N.tone = lowpass(5000, 0.5); N.tone2 = lowpass(5000, 0.5); N.tone.connect(N.tone2); N.tone2.connect(N.duck);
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
      bus('drops', 0.9, { lp: 2200 }); bus('sting', 0.7, { level: 0.6, lp: 2600 }); bus('air', 0.15);
      // seeded noise for the shaker, the breath and the room tone, and the felt piano's wave
      N.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
      const d = N.noise.getChannelData(0), r = prng(0x51ced);
      for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
      N.feltWave = c.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.32, 0.1, 0.03]));
      // the room tone: low noise that breathes, about once in twelve seconds
      const src = c.createBufferSource(), lp = lowpass(520, 0.3), lp2 = lowpass(900, 0.3), ag = g(0.55), lfo = c.createOscillator(), lg = g(0.3);
      src.buffer = N.noise; src.loop = true; lfo.frequency.value = 0.083;
      src.connect(lp); lp.connect(lp2); lp2.connect(ag); ag.connect(N.bus.air.in); lfo.connect(lg); lg.connect(ag.gain);
      src.start(0); lfo.start(0); N.live.push(src, lfo);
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
        osc('triangle', f, t, end, g).detune.value = 7;
        osc('sine', f, t, end, g).detune.value = 2;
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
      mallet(b, t, m, dur, vel) { mallet(b, t, m, vel, 0.016, 1.9, 4, 0.1, 0.22); },    // a marimba
      kalimba(b, t, m, dur, vel) { mallet(b, t, m, vel, 0.015, 1.6, 3, 0.09, 0.4); },
      glow(b, t, m, dur, vel) { mallet(b, t, m, vel, 0.035, 3.8, 2, 0.14, 1.6); },      // a soft bell
      felt(b, t, m, dur, vel) {
        const f = mtof(m), d = clamp(2.8 * Math.sqrt(262 / f), 1.4, 3.4), g = gain(), o = osc(N.feltWave, f, t, t + 0.022 + d + 0.06, g);
        struck(g, t, 0.022, vel * Math.min(1, Math.sqrt(520 / f)), d); g.connect(b.in); done(o, g);
      },
      // a soft harp: a triangle under its own low-pass
      harp(b, t, m, dur, vel) {
        const f = mtof(m), d = 2.6, end = t + 0.018 + d + 0.06, g = gain(), lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = Math.min(1800, f * 3);
        const o = osc('triangle', f, t, end, lp);
        lp.connect(g); struck(g, t, 0.018, vel * Math.min(1, Math.sqrt(520 / f)), d); g.connect(b.in); done(o, g);
      },
      // a breathy flute: a sine that scoops up to its note, vibrato that comes in late, and breath
      flute(b, t, m, dur, vel) {
        const f = mtof(m), a = Math.min(0.3, dur * 0.35), r = 0.6, end = t + Math.max(a, dur) + r + 0.05, g = gain(), lg = gain(), ng = gain();
        const o = osc('sine', f, t, end, g);
        o.frequency.setValueAtTime(f * 0.98, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.2);
        osc('sine', 4.4, t, end, lg); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.005, t + Math.min(dur, 1.2)); lg.connect(o.frequency);
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(2200, f * 2); bp.Q.value = 1.4;
        noiseSrc(t, end - t, bp); ng.gain.value = 0.22; bp.connect(ng); ng.connect(g);
        held(g, t, a, vel, dur, r); g.connect(b.in); done(o, g);
      },
      // a sub bass, and the pulse on wheels
      sub(b, t, m, dur, vel) {
        const g = gain(), o = osc('sine', mtof(m), t, t + dur + 0.45, g);
        held(g, t, 0.05, vel, dur, 0.35); g.connect(b.in); done(o, g);
      },
      // a heartbeat: a low sine that sinks
      heart(b, t, m, dur, vel) {
        const g = gain(), o = osc('sine', 62, t, t + 0.5, g);
        o.frequency.setValueAtTime(62, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.16);
        struck(g, t, 0.02, vel, 0.34); g.connect(b.in); done(o, g);
      },
      // a shaker heard through a wall: a slow swell of low noise
      shake(b, t, m, dur, vel) {
        const g = gain(), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 850; bp.Q.value = 0.5;
        const s = noiseSrc(t, 0.5, bp); bp.connect(g); struck(g, t, 0.07, vel, 0.32); g.connect(b.in); done(s, g);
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
    function buildChord(deg) {
      const sc = P.scale, n = sc.length, at = k => sc[(deg + k) % n] + 12 * Math.floor((deg + k) / n);
      const r = at(0), pc = x => (((P.root + x) % 12) + 12) % 12;
      let bass = 36 + pc(r); if (bass > 45) bass -= 12;
      if (P.harmony === 'drone') { // a root, its fifth and its octave
        const low = nearest(pc(r), 50);
        return { bass, i3: 7, pcs: [pc(r), pc(r + 7)], v: [low, low + 7, low + 12] };
      }
      const third = at(2), fifth = at(4), seventh = at(6), ninth = (at(8) - r) % 12 === 2 ? at(8) : null;
      if (P.harmony === 'fifths') { // no third in the pad: root, fifth, ninth, fifth
        const low = nearest(pc(r), 52);
        return { bass, i3: 7, pcs: [pc(r), pc(fifth), pc(third)], v: ninth != null ? [low, low + 7, low + 14, low + 19] : [low, low + 7, low + 12, low + 19] };
      }
      const tones = P.ext === 'add9' ? [r, third, fifth, ninth != null ? ninth : r]
        : P.ext === '7' || ninth == null ? [r, third, fifth, seventh] : [third, fifth, seventh, ninth];
      const pcs = tones.map(pc), v = voiceLead(padPrev, pcs, 60);
      padPrev = v;
      return { bass, i3: third - r, pcs: [pc(r), pc(third), pc(fifth), pc(seventh)].concat(ninth != null && P.ext !== '7' ? [pc(ninth)] : []), v };
    }

    // ---- writing a bar ----
    function composeBar() {
      const T = resolve(st), first = !P;
      let restart = first;
      rest = false;
      if (!first && T.held !== P.held) phraseBar = 0; // (time held or let go: the phrase begins again when time runs)
      if (!first && T.id !== P.id) {
        const moved = T.key !== P.key;
        xf = moved ? 4 : 3; restart = moved; rest = moved;
      }
      P = T;
      bpm = first ? P.bpm : xf ? bpm + (P.bpm - bpm) / xf : bpm + (P.bpm - bpm) * 0.5;
      const t0 = nextBar, spb = 60 / bpm, barDur = 4 * spb, s16 = spb / 4;
      // the mix follows over the bars of the change
      const tc = first ? (offline ? 0.08 : 1.2) : Math.max(0.5, (xf || 2) * barDur / 3.5);
      for (const k in P.lv) N.bus[k].in.gain.setTargetAtTime(P.lv[k] * (k === 'air' ? 0.07 : 1), t0, tc);
      N.tone.frequency.setTargetAtTime(P.bright, t0, tc); N.tone2.frequency.setTargetAtTime(P.bright * 1.2, t0, tc);
      N.bus.pad.lp.frequency.setTargetAtTime(clamp(P.bright * 0.16, 520, 900), t0, tc);
      N.wet.gain.setTargetAtTime(P.wet, t0, first ? 0.05 : Math.min(tc, 0.5));
      N.duck.gain.setTargetAtTime(P.duck, t0, 0.12);
      if (P.held) { barNo++; nextBar = t0 + barDur; return; } // (time held: nothing is written, so a silent score costs a phone nothing)
      // the phrase: four chords, a new progression each time round
      if (restart) { phraseBar = 0; M.pos = P.mel.length; M.harp = P.mel.length; M.motif = null; }
      if (phraseBar % (P.bars * 4) === 0) { phraseBar = 0; prog = P.progs[(P.dseed + progNo + (rng() < 0.3 ? 1 : 0)) % P.progs.length]; progNo++; }
      const cb = phraseBar % P.bars, pb = phraseBar % 4;
      const on = k => P.lv[k] > 0.01;
      const at = step => t0 + step * s16;
      const q = (voice, bus, t, m, dur, vel, x) => queue.push([t, voice, bus, m, dur, vel, x]);
      const human = () => (rng() - 0.5) * 0.012;
      const soft = () => 0.93 + 0.07 * rng(); // velocities in a narrow range: nothing jumps out
      if (cb === 0) {
        chord = buildChord(P.held ? 0 : prog[Math.floor(phraseBar / P.bars)]); // (time held: the harmony does not move either)
        chord.v.forEach((m, i) => q('pad', 'pad', t0 + i * 0.05, m, P.bars * barDur, 0.012));
      }
      const v = chord.v, top = v.slice(-2);
      const lb = 60 + P.root - (P.root > 6 ? 12 : 0) - (P.lower ? 12 : 0), n = P.mel.length;
      const mel = i => lb + 12 * Math.floor(i / n) + P.mel[((i % n) + n) % n];
      const inChord = m => chord.pcs.indexOf(((m % 12) + 12) % 12) >= 0;
      const snap = i => { for (const d of [0, 1, -1, 2, -2]) if (inChord(mel(i + d))) return i + d; return i; };

      // keys
      if (on('keys')) {
        const k = P.keys, kv = P.keyVel;
        if (P.comp === 'arp') { // a slow broken chord on the beats, now and then a note between
          const seq = [0, 1, 2, 3, 2, 1, 3, 2];
          for (let i = 0; i < 8; i++) if ((i === 0 && cb === 0) || rng() < (i % 2 ? 0.16 : P.arp) * (1 - 0.5 * P.thin)) q(k, 'keys', at(i * 2) + human(), v[seq[(i + cb * 3) % 8] % v.length] + 12, 4 * s16, kv * soft());
        } else if (P.comp === 'chord') { // a chord rolled gently, and sometimes an answer
          v.forEach((m, i) => q(k, 'keys', at(0) + i * 0.045, m, 8 * s16, kv * 0.8 * soft()));
          if (rng() < 0.5 - 0.3 * P.thin) { const s = pick([8, 10]); top.forEach((m, i) => q(k, 'keys', at(s) + i * 0.05, m, 6 * s16, kv * 0.65 * soft())); }
        } else if (P.comp === 'roll') {
          if (cb === 0) v.forEach((m, i) => q(k, 'keys', t0 + i * 0.16, m + (i > 1 ? 12 : 0), 8 * s16, kv * 0.9 * soft()));
          else if (rng() < 0.45 - 0.3 * P.thin) q(k, 'keys', at(pick([4, 8])), pick(v) + 12, 8 * s16, kv * 0.75);
        } else if (P.comp === 'harp') {
          if (cb === 0 && rng() < 0.85) q('harp', 'keys', t0, chord.bass + 24, 8 * s16, kv * 1.1);
          if (rng() < 0.15 * (1 - P.thin)) { // a slow run down the scale
            const i = clamp(M.harp + 2, n, 2 * n);
            for (let j = 0; j < 4; j++) q('harp', 'keys', at(6 + j * 2) + human(), mel(i - j), 4 * s16, kv * soft());
            M.harp = i - 3;
          } else {
            const count = Math.floor(rng() * 2.7 * (1 - 0.6 * P.thin)), steps = [4, 8, 10, 12];
            for (let j = 0; j < count; j++) {
              const s = steps.splice(Math.floor(rng() * steps.length), 1)[0];
              M.harp = clamp(M.harp + pick([-2, -1, -1, 1, 1, 2]), Math.floor(n * 0.6), 2 * n);
              q('harp', 'keys', at(s) + human(), mel(M.harp), 4 * s16, kv * soft());
            }
          }
        }
      }
      // the felt piano that comes in with the rain: a slow broken chord
      if (on('felt')) {
        for (const s of [0, 4, 8, 12]) if ((s === 0 && cb === 0) || rng() < 0.4 - 0.2 * P.thin) {
          M.felt = (M.felt + pick([1, 1, 2, v.length - 1])) % v.length;
          q('felt', 'felt', at(s) + human(), v[M.felt] + (rng() < 0.35 ? 12 : 0), 4 * s16, 0.11 * soft());
        }
      }
      // a story's theme, once in each phrase of eight bars, from its fifth: hers on a soft bell, as many of its notes as
      // the roll has frames (two before the first, all five from the third on); from the sixth frame his answer under
      // it on the piano, a bar behind until the last frame, where they are played together and end on one note
      if (P.her && !P.held && phraseBar === 4 && !rest) {
        const deg = (d, oct) => lb + 12 * oct + P.mel[d], k = clamp(2 + P.theme, 2, 5), step = 2 * spb;
        for (let j = 0; j < k; j++) q('glow', 'lead', t0 + j * step + human(), deg(P.her[j], 1), 3, (j === k - 1 ? 0.16 : 0.14) * soft());
        if (P.theme >= 5) { const lag = P.theme >= 6 ? 0 : 4 * spb; for (let j = 0; j < 5; j++) q('felt', 'lead', t0 + lag + j * step + human(), deg(P.his[j], 0), 3, 0.13 * soft()); }
      }
      // melody: a contour walk, landing on chord tones, the third bar answering the first
      if (on('lead') && !rest && !P.her) {
        const dens = P.lead * (pb === 3 ? 0.6 : 1);
        if (rng() < 0.3 + dens * 1.1) {
          let cell, steps;
          if (pb === 2 && M.motif && rng() < 0.75) { cell = M.motif.cell; steps = M.motif.steps; }
          else {
            cell = pick(dens < 0.3 || rng() < 0.45 ? CELLS.sparse : CELLS.mid);
            steps = cell.map(() => { if (rng() < 0.28) M.dir = -M.dir; const x = rng(); return M.dir * (x < 0.18 ? 0 : x < 0.8 ? 1 : 2); });
            if (pb === 0) M.motif = { cell, steps };
          }
          const lo = Math.floor(n * 0.6), hi = Math.floor(n * 2.1);
          cell.forEach(([s, len], j) => {
            M.pos += steps[j];
            if (M.pos < lo) { M.pos = lo + 1; M.dir = 1; } else if (M.pos > hi) { M.pos = hi - 1; M.dir = -1; }
            if (s % 4 === 0 || j === cell.length - 1) M.pos = snap(M.pos);
            q(P.voice, 'lead', at(s) + human(), mel(M.pos), len * s16 * 0.95, P.leadVel * soft());
          });
        }
        if (P.event && rng() < 0.5) q('glow', 'lead', at(pick([4, 8, 12])), pick(v) + 12, 2, 0.07);
      }
      // a sub bass under it
      if (on('bass') && P.bass !== 'none') {
        const b = chord.bass, bv = 0.07;
        if (P.bass === 'root') { q('sub', 'bass', at(0), b, 7 * s16, bv); if (rng() < 0.4) q('sub', 'bass', at(8), b + 7, 6 * s16, bv * 0.8); }
        else if (cb === 0) q('sub', 'bass', t0, b, P.bars * barDur * 0.9, bv * 0.9);
      }
      // percussion, if any: a heartbeat and a far shaker
      if (on('drums') && P.drums !== 'none') {
        q('heart', 'drums', at(0), 0, 0, 0.11);
        if (P.drums === 'soft') { q('shake', 'drums', at(4), 0, 0, 0.1); q('shake', 'drums', at(12), 0, 0, 0.11); }
        else if (rng() < 0.7) q('heart', 'drums', at(8), 0, 0, 0.08);
      }
      // a soft low pulse on wheels
      if (on('pulse')) for (let i = 0; i < 4; i++) q('sub', 'pulse', at(i * 4), chord.bass + 12 + (i % 2 ? 7 : 0), 1.5 * s16, i % 2 ? 0.035 : 0.05);
      // drops on the window, soft and sparse
      if (on('drops')) {
        const count = Math.floor(rng() * (1 + 1.8 * P.rain));
        for (let j = 0; j < count; j++) q('drop', 'drops', t0 + rng() * barDur, mel(n + Math.floor(rng() * n)) + (P.lower ? 24 : 12), 0, 0.05 + 0.02 * rng(), rng() * 1.6 - 0.8);
      }
      phraseBar++; barNo++; if (xf) xf--;
      nextBar = t0 + barDur;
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
      rng = prng(seed); P = null; queue = []; qi = 0; barNo = 0; phraseBar = 0; progNo = 0; padPrev = null; xf = 0;
      nextBar = c.currentTime + 0.12;
      timer = setInterval(tick, 100);
      tick();
      return true;
    }
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
      if (ctx && N) {
        const out = N.out, live = N.live, c = ctx, mine = own, done = N.verbDone;
        try { out.gain.cancelScheduledValues(c.currentTime); out.gain.setTargetAtTime(0, c.currentTime, 0.08); } catch (e) { /* the context closed */ }
        setTimeout(() => { try { for (const s of live) s.stop(); out.disconnect(); if (done) done(); if (mine) c.close(); } catch (e) { /* the context closed */ } }, 600);
      }
      ctx = null; N = null; P = null; own = false; queue = []; qi = 0;
    }
    function set(state) {
      st = normalise(st, state);
      if (ctx && N && !offline) { // these don't wait for the bar line
        const T = resolve(st), now = ctx.currentTime;
        N.duck.gain.setTargetAtTime(T.duck, now, 0.12);
        N.wet.gain.setTargetAtTime(T.wet, now, 0.4);
        if (T.held) for (const k in T.lv) N.bus[k].in.gain.setTargetAtTime(0, now, 0.15); // (time is braked in under a second: the score is out in half of one, 29 dB down)
      }
    }
    function sting(kind, at) {
      if (!ctx || !N || vol === 0 || !STINGS[kind]) return false;
      const T = P || resolve(st), t = (at != null ? at : ctx.currentTime) + 0.02;
      const has = x => T.scale.indexOf(x) >= 0, th = has(4) ? 4 : has(3) ? 3 : 5;
      const base = 60 + T.root - (T.root > 6 ? 12 : 0);
      for (const [dt, semis, voice, dur, vel] of STINGS[kind](th, T)) V[voice](N.bus.sting, t + dt, base + semis, dur, vel);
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
      return P ? describeOf(P, st, bpm) : describeOf(resolve(st), st, 0);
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
  function bounce(seconds, state, sampleRate = 44100) {
    const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OC) return Promise.reject(new Error('no OfflineAudioContext'));
    const off = new OC(2, Math.ceil(seconds * sampleRate), sampleRate);
    const first = Array.isArray(state) ? state[0] : state;
    create({ volume: 1, persist: false, seed: first && first.seed })._render(off, seconds, state || {});
    return off.startRendering();
  }
  function describe(state) { const s = normalise(DEFAULTS, state); return describeOf(resolve(s), s, 0); }

  // The score while the page loads (docs/SOUND.md "Before the first frame"): a few bars of the score, bounced ahead of
  // time into a file (tools/load_cue.js) and played as one looping buffer. Not written live: the live score writes its
  // notes 300 ms ahead from a timer, and a page that is parsing and building a city holds the main thread for longer
  // than that; and not bounced here, which takes a desktop thirteen seconds of the load. A buffer plays on the audio
  // thread and never drops a note. The file is the loop and a little of its second time round, so `seconds` of it from
  // `lead` in is one turn whatever a decoder pads its start with. It is decoded once the context runs (a page that is
  // never touched keeps no samples), and let go when it is stopped.
  //   const cue = OEMusic.loop(ctx, bus, 'assets/story/late/cue.mp3', 35.556);   cue.stop(5);   // fades, then lets go
  function loop(c, dest, url, seconds, lead = 0.25) {
    const vol = loadVolume(), out = c.createGain();
    let src = null, dead = !vol;
    out.gain.value = 0; out.connect(dest);
    const running = () => new Promise(r => { const go = () => { if (c.state !== 'suspended') { c.removeEventListener('statechange', go); r(); } }; c.addEventListener('statechange', go); go(); });
    const made = dead ? Promise.resolve(false) : Promise.all([fetch(url).then(r => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.arrayBuffer(); }), running()])
      .then(([bytes]) => (dead ? null : c.decodeAudioData(bytes))).then(buf => {
        if (dead || !buf) return false;
        src = c.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = lead; src.loopEnd = lead + seconds; src.connect(out); src.start(0, lead);
        out.gain.setTargetAtTime(vol, c.currentTime, 0.9);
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
    return { stop, made };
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
  return { create, bounce, loop, describe, song, beatTime, slots: SLOTS, palettes: PALETTES, stings: STING_KINDS, modes: TRAVEL };
})();
