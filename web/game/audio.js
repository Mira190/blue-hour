// Sound, synthesised with Web Audio (no audio files): footsteps,
// the helicopter rotor, the ferry engine and horn, a car's engine through its gears,
// its tyres in a slide and its horn, dialogue voice beeps with a pitch per character,
// little penguins braying in the dark and silver gulls; at a busy crossing the
// screens' music, the walk signal's bird calls and the station's announcements; on a railway
// (trains.js) the trains' rumble, rail joints and motors, the platform's chimes and its departure
// melody. Browsers allow sound only after a click, so start() is called from the Play button.
'use strict';
window.OEAudio = (function () {
  // The mix (docs/SOUND.md): every sound of the street goes into `master`, the world's bus, and from it through the
  // tape (the Stop's brake, below) into `duck` (lowered under dialogue, with the score) and `main` (the Sound switch);
  // a send from the tape's output rings in the place's room (a convolver, place()). The story's own sound is a bus of
  // its own (storyBus), never braked or ducked.
  let ctx = null, master = null, noise = null, muted = false, main = null, duck = null, verbIn = null, tape = null, deck = null, ready = Promise.resolve();
  const ch = {};
  const UA = navigator.userAgent, TOUCH = navigator.maxTouchPoints > 0, HRTF = !TOUCH;
  // (an iPad says it is a Mac; its touch screen gives it away: telemetry.js)
  const IOS = /iPhone|iPad|iPod/.test(UA) || (/Mac OS X/.test(UA) && navigator.maxTouchPoints > 1);
  // The Stop's tape: an AudioWorklet with a mouse, the deck of the browser's own nodes on a touch screen (deckOf, below).
  // ?tape=worklet or ?tape=deck picks one, for the tools.
  const TAPE = (/[?&]tape=(worklet|deck)\b/.exec(location.search) || [])[1] || (TOUCH ? 'deck' : 'worklet');
  // Every sound begun "now" is begun a little later than now: LEAD, about four blocks. A page's audio thread takes up what
  // the page has made only between blocks, and only when the page is not changing the graph at that moment; a sound whose
  // start it took up a block or two late came in part way up its attack, a click, and on a busy phone a run of them. And
  // every sound that has ended is taken off the bus it played into (free): a node left connected is visited by the audio
  // thread in every block, silent or not, until the page lets go of it, and WebKit's sound has crackled once a page had
  // left a couple of thousand of them there (WebKit bug 222098; its fix's own advice: take nodes out of the graph once
  // they are no longer useful). The screens' kick alone left one a beat, two a second, for as long as you stood there.
  const LEAD = 0.012;
  // How much the street may sound at once, and what it gives up when the phone cannot keep up (docs/SOUND.md, "Giving up
  // sound before a click"). A block missed is a click whatever the sound's own cost: the audio thread is starved by what
  // else the phone is doing (a busy page, heat, a low-power mode), which a page cannot raise. What it can do is ask less
  // of the thread while it is starved. Level 0 is everything; 1 lets go of the room's reverb and halves the street's
  // voices; 2 lets go of the screens' song, the cicadas and the animals; 3 keeps four voices of the
  // street. The story's own sound (its bus), the score and the dialogue's beeps are never given up. A touch screen only
  // (?shed=0..3 sets a level on any device, for the tools).
  const SHED_SET = /[?&]shed=([0-3])\b/.exec(location.search);
  const SHED_ON = TOUCH || !!SHED_SET, CAP = SHED_ON ? [28, 14, 8, 4] : [1e9, 1e9, 1e9, 1e9]; // (a mouse's desktop has the cores for all of it)
  let shed = SHED_SET ? +SHED_SET[1] : 0, shedMax = shed, shedHit = [], shedAt = -1e9, shedSec = [0, 0, 0, 0], live = 0, shedDrop = 0;
  // a place for a one-shot of the street that lasts `life` seconds, or none
  // a bus come to rest lets the air out of its brakes: a short breath, falling, from where the bus is (game.js trafficSound)
  function airBrake(level, pan = 0, fc = 8000) {
    if (!ctx || muted || level <= 0.01 || shed >= 2) return; // (its voice is taken by out)
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + LEAD;
    s.buffer = noise; f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = 2400; g.gain.value = 0;
    f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(700, t + 0.45);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07 * level, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    s.connect(f); f.connect(g); g.connect(out(1, pan, 0.8, fc)); s.start(t, Math.random()); s.stop(t + 0.52); free(s, g);
  }
  function take(life) {
    if (live >= CAP[shed]) { shedDrop++; return false; }
    live++; setTimeout(() => { live--; }, life * 1000);
    return true;
  }
  const free = (src, ...nodes) => { src.onended = () => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* already gone */ } } }; };
  function noiseSource() {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    s.start();
    return s;
  }
  // A browser starts a page's sound only from a user's activation: a key, a click, and for a touch its end (pointerup,
  // touchend), not its start (a touch's pointerdown is not one, so a phone's first tap started nothing). iOS also leaves
  // a context 'interrupted' after a call or a trip to another app. Any of these, anywhere on the page, resumes it.
  // iOS has a context made outside a touch start as it pleases (a context it was not given leave for has come up at the
  // wrong rate and played distorted, WebKit bug 154538): there, the context is made in the first touch, the one that
  // would have resumed it, and until then start() only says that sound is wanted (`pending`)
  let want = false, away = false; // (away: the context suspended by the page as it was put away, below)
  const madeFns = [];
  const allowed = () => !IOS || !navigator.userActivation || navigator.userActivation.isActive;
  const wake = () => {
    tuneUnlock();
    if (!ctx) { if (want && !muted) start(); return; }
    if (holdOn || gaveUp) return; // (the street held for a busy page, or given up: the guard's, below "the street waits")
    if (!muted && !document.hidden && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().then(() => { away = false; }, () => {});
  };
  for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, wake, { capture: true, passive: true });
  // (and while the page is seen, every two seconds: an interruption that has ended leaves the context 'interrupted' until
  // it is asked, a context the page put away below 'suspended' if it was not given back, and a story's long beat may
  // have no touch in it)
  setInterval(() => { if (ctx && !muted && !document.hidden && !holdOn && !gaveUp && (ctx.state === 'interrupted' || (away && ctx.state === 'suspended'))) wake(); }, 2000);
  // A page put away is silent: the context is suspended while it is hidden and resumed as it is seen. The game stands
  // still in a tab put away, and its beds went on behind another tab or app; and on a phone a context left running there
  // is an audio thread beside the page being played (the owner's iPhone, 21 November 2026, had two tabs of the story
  // open when the sound of the one in front broke).
  document.addEventListener('visibilitychange', () => {
    tuneSync();
    if (!document.hidden) { wake(); return; }
    if (ctx && ctx.state === 'running') { away = true; ctx.suspend().catch(() => {}); }
  });
  // fn() once the context is made (now, if it is): the loading cue waits on this where the context waits on a touch
  function made(fn) { if (ctx) fn(); else madeFns.push(fn); }
  function start() {
    if (ctx) { wake(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!allowed() || quietOn || streetOff || holdOn) { want = true; return; } // (quietOn: a phone's opening, below "music outside the context"; streetOff, holdOn: the guard's)
    want = false;
    ctx = new AC();
    main = ctx.createGain(); main.gain.value = muted ? 0 : 0.55; main.connect(ctx.destination);
    duck = ctx.createGain(); duck.connect(main);
    verbIn = ctx.createGain();
    master = ctx.createGain(); master.connect(duck); master.connect(verbIn);
    // the world's five buses, by what a sound is and so by what a place does to it (mix(), below): each a level and a
    // low-pass into the world's bus
    for (const k of BUSES) { const g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.707; g.connect(lp); lp.connect(master); B[k] = g; busOut[k] = lp; }
    mixNow = null; mixLin = null; liftCh = null; roadCh = null; bikeCh = null; tickAt = 0;
    room = null; sbus = null; mbus = null; verbs.length = 0; placeNow = null; irs = {}; tape = null; deck = null; ready = Promise.resolve();
    for (const k of Object.keys(ch)) delete ch[k];
    place('open');
    // the tape: on a touch screen the deck, made now of the browser's own nodes (deckOf). With a mouse an AudioWorklet
    // made from tapeWorklet's source (no file to fetch); until it is loaded, or where there is none, the world goes
    // straight on and the Stop only hushes it
    if (TAPE === 'deck') {
      deck = deckOf();
      master.disconnect(); master.connect(deck.input); deck.output.connect(duck); deck.output.connect(verbIn);
    } else if (ctx.audioWorklet && window.Blob && window.URL) {
      const url = URL.createObjectURL(new Blob([`(${tapeWorklet})()`], { type: 'application/javascript' })), c = ctx;
      ready = c.audioWorklet.addModule(url).then(() => {
        if (ctx !== c) return;
        tape = new AudioWorkletNode(ctx, 'oe-tape', { outputChannelCount: [2] });
        master.disconnect(); master.connect(tape); tape.connect(duck); tape.connect(verbIn);
      }).catch(e => console.warn('audio: no tape, the Stop only hushes the street', e)); // (no worklet: the plain hush)
    }
    if (muted && ctx.suspend) ctx.suspend();
    else if (ctx.state !== 'running') ctx.resume().catch(() => {}); // (in the touch that made it, where that is why it waited)
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // (the street's beds, the rotor to the rain, are made the first time each is heard: bed() below. Made here, a dozen
    // sources and filters ran silent from the loading screen on, on a phone's audio thread while the page loaded)
    for (const fn of madeFns.splice(0)) { try { fn(); } catch (e) { console.warn('audio:', e); } }
    if (!hRun) hRun = setInterval(healthPoll, 100);
    probeStart();
  }
  // the street's continuous sounds, each made the first time it is asked to be heard (until then a call that would set
  // it to silence does nothing)
  const BEDS = {
    // water in a flat (home.js): noise through a band that the use shapes, a shower behind its door, a tap, a kettle
    // coming to the boil, a pot on a ring (homeWater); in the near bus, close to you
    water() {
      const n = noiseSource(), bp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = 1500; bp.Q.value = 0.8; lp.type = 'lowpass'; lp.frequency.value = 6000; g.gain.value = 0;
      n.connect(bp); bp.connect(lp); lp.connect(g); g.connect(B.near || B.self);
      return { bp, lp, g };
    },
    // water falling down the river's wall into the channel (secrets.js, the Shibuya River's head): a splash low in the
    // body and a hiss of the sheet on the stone, from where the wall is (fall)
    fall() {
      const n = noiseSource(), lo = ctx.createBiquadFilter(), hi = ctx.createBiquadFilter(), gl = ctx.createGain(), gh = ctx.createGain(), g = ctx.createGain(), pan = ctx.createStereoPanner();
      lo.type = 'bandpass'; lo.frequency.value = 420; lo.Q.value = 0.7; hi.type = 'highpass'; hi.frequency.value = 2600;
      gl.gain.value = 1; gh.gain.value = 0.35; g.gain.value = 0;
      n.connect(lo); lo.connect(gl); gl.connect(g); n.connect(hi); hi.connect(gh); gh.connect(g); g.connect(pan); pan.connect(B.near || B.self);
      return { g, gh, hi, pan };
    },
    // rotor: band-passed noise chopped at the blade-pass rate
    rotor() {
      const rn = noiseSource(), bp = ctx.createBiquadFilter(), rg = ctx.createGain(), chop = ctx.createOscillator(), cg = ctx.createGain(), rv = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = 140; bp.Q.value = 0.8;
      chop.type = 'square'; chop.frequency.value = 4; cg.gain.value = 0.5; rg.gain.value = 0.5; rv.gain.value = 0;
      chop.connect(cg); cg.connect(rg.gain); chop.start();
      rn.connect(bp); bp.connect(rg); rg.connect(rv); rv.connect(B.self);
      // the turbine's whine (a narrow band of air, high) and the gearbox under it (a tone with its teeth): with the
      // blades, what a helicopter is from inside its cabin, where the machinery is louder than the rotor
      const tn = noiseSource(), tb = ctx.createBiquadFilter(), tg = ctx.createGain(), go = ctx.createOscillator(), gl = ctx.createBiquadFilter(), gg = ctx.createGain();
      tb.type = 'bandpass'; tb.frequency.value = 2400; tb.Q.value = 11; tg.gain.value = 0.22;
      go.type = 'sawtooth'; go.frequency.value = 380; gl.type = 'lowpass'; gl.frequency.value = 1100; gl.Q.value = 1; gg.gain.value = 0.035;
      tn.connect(tb); tb.connect(tg); tg.connect(rv); go.connect(gl); gl.connect(gg); gg.connect(rv); go.start();
      return { vol: rv, chop, tb, go };
    },
    // ferry engine: a low saw hum
    engine() {
      const eo = ctx.createOscillator(), el = ctx.createBiquadFilter(), eg = ctx.createGain();
      eo.type = 'sawtooth'; eo.frequency.value = 48; el.type = 'lowpass'; el.frequency.value = 160; eg.gain.value = 0;
      eo.connect(el); el.connect(eg); eg.connect(B.self); eo.start();
      return { vol: eg, osc: eo };
    },
    // wind at height and speed: a low, moving body of air, its highs rolled off steeply (two low-passes), the gust
    // opening it a little. It was noise through a wide band round 900 Hz, most of its power from 1 to 8 kHz: a hiss the
    // owner heard as grating on SHIBUYA SKY's roof (24 November 2026). Wind out of doors is low (docs/SOUND.md "Soft
    // air"): the whistle of an edge is a thing of its own, not the wind's body
    wind() {
      const wn = noiseSource(), wl = ctx.createBiquadFilter(), w2 = ctx.createBiquadFilter(), wg = ctx.createGain();
      wl.type = 'lowpass'; wl.frequency.value = 400; wl.Q.value = 0.9; w2.type = 'lowpass'; w2.frequency.value = 1100; w2.Q.value = 0.5; wg.gain.value = 0;
      wn.connect(wl); wl.connect(w2); w2.connect(wg); wg.connect(B.weather);
      return { vol: wg, f: wl };
    },
    // a car's engine: two saws a fifth apart through a low-pass that opens with the throttle
    car() {
      const co = ctx.createOscillator(), c2 = ctx.createOscillator(), cl = ctx.createBiquadFilter(), cv = ctx.createGain();
      co.type = c2.type = 'sawtooth'; co.frequency.value = 40; c2.frequency.value = 60; cl.type = 'lowpass'; cl.frequency.value = 300; cl.Q.value = 2; cv.gain.value = 0;
      co.connect(cl); c2.connect(cl); cl.connect(cv); cv.connect(B.self); co.start(); c2.start();
      return { vol: cv, a: co, b: c2, lp: cl };
    },
    // tyres scrubbing sideways: band-passed noise
    skid() {
      const sn = noiseSource(), sb = ctx.createBiquadFilter(), sg = ctx.createGain();
      sb.type = 'bandpass'; sb.frequency.value = 1500; sb.Q.value = 6; sg.gain.value = 0;
      sn.connect(sb); sb.connect(sg); sg.connect(B.self);
      return { vol: sg };
    },
    // rain: the wash of a street's drops (noise between 200 Hz and 1.1 kHz, rolled off steeply over it: it was high-passed at 3.2 kHz and left open
    // to the top, a hiss the owner heard as grating, 24 November 2026), the patter on leaves and paving (a band of noise
    // that flutters), and under a roof its drumming (a low band, louder there)
    rain() {
      const hn = noiseSource(), hh = ctx.createBiquadFilter(), hl = ctx.createBiquadFilter(), hg = ctx.createGain();
      hh.type = 'highpass'; hh.frequency.value = 200; hl.type = 'lowpass'; hl.frequency.value = 1300; hl.Q.value = 0.5; hg.gain.value = 0;
      // (and one more low-pass over the wash and the patter together: twelve decibels an octave left too much over 3 kHz)
      const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 900; top.Q.value = 0.6; top.connect(B.weather);
      hn.connect(hh); hh.connect(hl); hl.connect(hg); hg.connect(top);
      const pn = noiseSource(), pb = ctx.createBiquadFilter(), pg = ctx.createGain(), pl = ctx.createOscillator(), plg = ctx.createGain(), pv = ctx.createGain();
      pb.type = 'bandpass'; pb.frequency.value = 600; pb.Q.value = 0.7; pg.gain.value = 0.6; pv.gain.value = 0;
      pl.type = 'sine'; pl.frequency.value = 5.1; plg.gain.value = 0.2; pl.connect(plg); plg.connect(pg.gain); pl.start();
      pn.connect(pb); pb.connect(pg); pg.connect(pv); pv.connect(top);
      const rn2 = noiseSource(), rb = ctx.createBiquadFilter(), rgain = ctx.createGain();
      rb.type = 'bandpass'; rb.frequency.value = 420; rb.Q.value = 0.9; rgain.gain.value = 0;
      rn2.connect(rb); rb.connect(rgain); rgain.connect(top); // (the drumming too: a band-pass's skirts left a hiss over 2 kHz)
      return { hiss: hg, patter: pv, roof: rgain, hp: hl };
    },
  };
  // the bed, made now if it is to be heard (on: the level asked for is over silence); null while it is not there and
  // need not be
  const bed = (name, on) => ch[name] || (on && ctx && !muted ? (ch[name] = BEDS[name]()) : null);
  // (each voice asks for its targets every frame, the trains' fourteen parameters each among them, and a call puts an event on
  // the parameter's timeline whether or not the target moved: asked again and again for the same silence, the timelines
  // grew through the episode until the calls alone took 7 ms of a phone's frame at frame 6, 0.2 at its start, issue 206.
  // A target the parameter is already on its way to, at the same pace, is not asked for again; and a new one first ends
  // what was pending from now, held where it is (cancelAndHoldAtTime; where a browser lacks it, the value as it stands set
  // after the rest is cancelled), so that a parameter that follows something moving every frame holds one or two events
  // on its timeline, not one more each frame. Only ramp() moves these parameters)
  const rampTo = new WeakMap();
  const ramp = (p, v, t = 0.25) => {
    if (!ctx) return;
    const w = rampTo.get(p), now = ctx.currentTime;
    if (w && w.t === t && Math.abs(w.v - v) <= 1e-4 * Math.max(1, Math.abs(v))) return;
    if (w) { w.v = v; w.t = t; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(now); else { const was = p.value; p.cancelScheduledValues(now); p.setValueAtTime(was, now); } } else rampTo.set(p, { v, t });
    p.setTargetAtTime(v, now, t);
  };
  function rotor(spin, load = 0) {
    const c = ctx && bed('rotor', spin > 0.001);
    if (!c) return;
    ramp(c.vol.gain, spin * (0.22 + 0.12 * load));
    ramp(c.chop.frequency, 4 + spin * 16, 0.4);
    ramp(c.tb.frequency, 1500 + 1700 * spin, 0.6); ramp(c.go.frequency, 240 + 300 * spin, 0.6);
  }
  function engine(level) { const c = ctx && bed('engine', level > 0.001); if (c) { ramp(c.vol.gain, level * 0.09); ramp(c.osc.frequency, 42 + level * 18, 0.6); } }
  // level 0..1: the air's rush (a helicopter's speed, or the weather's wind and its gusts, whichever is louder)
  function wind(level, gust = 0) { const c = ctx && bed('wind', level > 0.001); if (!c) return; ramp(c.vol.gain, Math.min(0.2, level * 0.17), 0.4); ramp(c.f.frequency, 260 + 300 * level + 280 * gust, 0.7); }
  // rpm 0..1 (idle to the red line), throttle 0..1, level 0..1 (0 off; lower from the back seat)
  function car(rpm, throttle = 0, level = 1) {
    const c = ctx && bed('car', level > 0.001);
    if (!c) return;
    const f = 34 + rpm * 120;
    ramp(c.vol.gain, level * (0.035 + 0.05 * throttle), 0.08);
    ramp(c.a.frequency, f, 0.06); ramp(c.b.frequency, f * 1.5, 0.06);
    ramp(c.lp.frequency, 220 + 900 * throttle * rpm + 200 * rpm, 0.08);
  }
  // The traffic going by you: the nearest moving cars and buses (game.js trafficSound, at most three), each the voice
  // your own car has (an engine of two saws a fifth apart through a low-pass, and the tyres on the road, a band of
  // noise) on a slot of its own, panned to where it is, into the near bus through a low-pass for its distance. A bus is
  // lower and rougher. The owner asked for "a car going by" to stay, and it had never been there: the traffic was silent
  // but for a honk (docs/SOUND.md "No bed without a source"). L: [{ g, v, pan, fc, bus }] by slot (g 0: silent). Made
  // the first time a car is heard; given up at level 2 with the street's other beds
  const trafficCh = [];
  // (an engine's two saws a fifth apart are the second and third partials of one an octave under the lower, and theirs: one
  // oscillator in place of two, for the audio thread)
  let engineWave = null;
  function engine2() {
    if (engineWave && engineWave.c === ctx) return engineWave.w;
    const im = new Float32Array(97); for (let n = 1; 2 * n < 97; n++) im[2 * n] += 2 / Math.PI / n * (n % 2 ? 1 : -1); for (let n = 1; 3 * n < 97; n++) im[3 * n] += 2 / Math.PI / n * (n % 2 ? 1 : -1);
    engineWave = { c: ctx, w: ctx.createPeriodicWave(new Float32Array(97), im, { disableNormalization: true }) }; return engineWave.w;
  }
  function traffic(L) {
    if (!ctx) return;
    for (let i = 0; i < 3; i++) {
      const o = (shed >= 2 || muted) ? null : L && L[i];
      let c = trafficCh[i];
      if (!c) {
        if (!(o && o.g > 0.002)) continue;
        const a = ctx.createOscillator(), elp = ctx.createBiquadFilter(), eg = ctx.createGain();
        a.setPeriodicWave(engine2()); a.frequency.value = 22; elp.type = 'lowpass'; elp.frequency.value = 200; elp.Q.value = 0.6; eg.gain.value = 0;
        const n = noiseSource(), tb = ctx.createBiquadFilter(), tg = ctx.createGain();
        tb.type = 'lowpass'; tb.frequency.value = 450; tb.Q.value = 0.5; tg.gain.value = 0;
        const lp = ctx.createBiquadFilter(), pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        lp.type = 'lowpass'; lp.frequency.value = 1200; lp.Q.value = 0.6;
        a.connect(elp); elp.connect(eg); eg.connect(lp); n.connect(tb); tb.connect(tg); tg.connect(lp);
        if (pn) { lp.connect(pn); pn.connect(B.near); } else lp.connect(B.near);
        a.start();
        c = trafficCh[i] = { a, elp, eg, tb, tg, lp, pn };
      }
      const g = o ? o.g : 0, v = o ? Math.min(20, o.v) : 0, bus = !!(o && o.bus), k = Math.min(1, v / 12);
      const idle = o && v < 1 ? 1 : 0, pull = o ? Math.max(0, Math.min(1, (o.a || 0) / 1.5)) : 0; // (standing at a light with its engine running; pulling away, the engine under load)
      const f = ((bus ? 24 : 32) + v * (bus ? 1.4 : 2.1) + pull * 9) * ((o && o.n) || 1); // (n: this engine's own pitch: three at one pitch were a hum with no car in it)
      ramp(c.eg.gain, g * (bus ? 0.06 : 0.035) * (0.5 + 0.5 * k + 0.7 * pull - 0.2 * idle), 0.12);
      ramp(c.tg.gain, g * (bus ? 0.09 : 0.07) * k, 0.12);
      ramp(c.a.frequency, f / 2, 0.2);
      ramp(c.elp.frequency, (bus ? 240 : 170) + 8 * v + 90 * idle + 150 * pull, 0.2); ramp(c.tb.frequency, 300 + 15 * v, 0.2);
      if (o) { ramp(c.lp.frequency, Math.max(300, Math.min(1200, o.fc || 1200)), 0.15); if (c.pn) ramp(c.pn.pan, Math.max(-1, Math.min(1, o.pan || 0)) * 0.85, 0.08); }
    }
  }
  function skid(level) { const c = ctx && bed('skid', level > 0.001); if (c) ramp(c.vol.gain, Math.min(0.06, level * 0.06), 0.06); }
  // level 0..1 (drizzle to a downpour); roof: under one, which drums; inside: a car or a cabin, muffled
  let dripAt = 0;
  // thunder from dist metres: near, a crack and a long roll; far, only the low rumble, later and softer
  function thunder(dist = 2000, inside = false) {
    if (!ctx || muted) return;
    const near = Math.max(0, 1 - dist / 2500), far = Math.max(0.12, 1 - dist / 16000), t = ctx.currentTime + LEAD, len = 3.5 + 5 * (1 - near);
    const src = noiseSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(inside ? 300 : 180 + 2600 * near * near, t); lp.frequency.exponentialRampToValueAtTime(70, t + len * 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime((0.22 + 0.5 * near) * far * (inside ? 0.6 : 1), t + 0.03 + 0.25 * (1 - near));
    // the roll: the sound of the channel's far parts arriving later, in swells
    for (let k = 1; k <= 4; k++) g.gain.exponentialRampToValueAtTime((0.05 + 0.18 * Math.random()) * far * (1 - k / 6), t + len * k / 5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(lp); lp.connect(g); g.connect(B.weather);
    setTimeout(() => { try { src.stop(); src.disconnect(); g.disconnect(); } catch (e) { /* already gone */ } }, (len + 0.5) * 1000);
  }
  // summer's cicadas, level 0..1: a high, narrow band of noise rattling at a wing's rate, swelling and
  // fading every few seconds; made the first time it is asked for, so a winter's game never builds it
  function cicadas(level) {
    if (!ctx) return;
    if (shed >= 2) level = 0;
    if (!ch.cicada) {
      if (!(level > 0.01)) return;
      const n = noiseSource(), bp = ctx.createBiquadFilter(), am = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), sw = ctx.createOscillator(), sg = ctx.createGain(), out = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = 5400; bp.Q.value = 11; am.gain.value = 0.5; out.gain.value = 0;
      lfo.type = 'sawtooth'; lfo.frequency.value = 58; lg.gain.value = 0.45; sw.type = 'sine'; sw.frequency.value = 0.19; sg.gain.value = 0.3;
      n.connect(bp); bp.connect(am); am.connect(out); out.connect(B.weather); lfo.connect(lg); lg.connect(am.gain); sw.connect(sg); sg.connect(am.gain); lfo.start(); sw.start();
      ch.cicada = out;
    }
    ramp(ch.cicada.gain, Math.min(1, level) * 0.022, 2);
  }
  // umb (0..1): on foot in the open among umbrellas, the rain's drumming on their cloth round your head, a third of a roof's
  function rain(level, roof = false, inside = false, umb = 0) {
    const c = ctx && bed('rain', level > 0.001);
    if (!c) return;
    const k = inside ? 0.35 : 1;
    // (8 dB under what it was: the rain stood 25 dB over the rest of the kerb, the loudest thing in the street)
    ramp(c.hiss.gain, level * 0.02 * k * (roof ? 0.6 : 1), 0.8);
    ramp(c.patter.gain, level * 0.028 * k * (roof ? 0.5 : 1), 0.8);
    ramp(c.roof.gain, (roof ? 0.11 : inside ? 0.05 : 0.035 * umb) * Math.min(1, level * 1.4), 0.6);
    ramp(c.hp.frequency, inside ? 800 : 1300, 0.5); // (the wash's top: lower through a roof or a window)
    // under a roof, now and then a drop off its edge
    const now = ctx.currentTime;
    if (roof && level > 0.05 && now > dripAt) { dripAt = now + 0.25 + Math.random() * (1.6 - level); blip(900 + Math.random() * 700, 0.05, 'sine', 0.025); }
  }
  function blip(freq, dur, type = 'square', vol = 0.05, must = false, fc = 20000, bus = 'near') {
    if (!ctx || muted || (!must && !take(dur + 0.1))) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + LEAD;
    o.type = type; o.frequency.value = freq; g.gain.value = 0;
    // (up in 2 ms: it began at its full level in the first sample, a click of its own under the note)
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(into(fc, dur, bus)); o.start(t); o.stop(t + dur + 0.02); free(o, g);
  }
  function beep(pitch) { duckFor(); blip(pitch * (0.92 + Math.random() * 0.16), 0.045, 'square', 0.035, true, 20000, 'self'); }
  function step() {
    if (!ctx || muted || !take(0.2)) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + LEAD;
    // (in a Stop the steps are the story's: past the tape, so the one thing moving in a stopped street is heard, in the
    // long room on a desktop; a phone's dry, nothing added to its thread)
    const still = stopped && !!storyBus();
    s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(still ? 0.07 : 0.05, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    if (!still) g.connect(B.self);
    else { g.connect(sbus); if (!TOUCH && hall()) g.connect(room); }
    s.connect(f); f.connect(g); s.start(t, Math.random()); s.stop(t + 0.08); free(s, g);
  }
  function horn() { blip(196, 1.3, 'sawtooth', 0.06); blip(247, 1.3, 'sawtooth', 0.04); }
  // your horn; another driver's at a gain (its distance) and a pitch (a bus's is lower)
  function honk(gain = 1, pitch = 1, fc = 20000) { if (gain <= 0.01) return; blip(415 * pitch, 0.32, 'square', 0.045 * gain, false, fc); blip(523 * pitch, 0.32, 'square', 0.035 * gain, false, fc); }
  function shutter() { sfx('shutter'); } // (the photo mode's: the story's camera, below)
  // the street's pastimes (pastimes.js): a capsule machine's coins, its crank's ratchet, the capsule's fall and roll, its
  // twist and pop, the miniature's little chord; the crane's motor and claw, the booth's countdown. Short notes and noise
  // on the street's own bus, nothing kept running (docs/SOUND.md, "Every sound on the audio thread")
  function toyKnock(t, f, q, dur, vol, type = 'bandpass') {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(B.self); s.start(t, Math.random()); s.stop(t + dur + 0.02); free(s, g);
  }
  function toyNote(t, f, dur, vol, type = 'sine', f1 = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(B.self); o.start(t); o.stop(t + dur + 0.02); free(o, g);
  }
  function toy(name, v = 1) {
    if (!ctx || muted || !take(0.3)) return;
    const t = ctx.currentTime + LEAD;
    switch (name) {
      case 'coin': toyNote(t, 3150 * v, 0.09, 0.05, 'sine'); toyNote(t + 0.004, 4730 * v, 0.06, 0.025, 'sine'); toyKnock(t, 6000, 2, 0.03, 0.03, 'highpass'); toyKnock(t + 0.07, 1800, 4, 0.05, 0.04); break; // a coin into the slot, onto the others
      case 'ratchet': toyKnock(t, 3400 * v, 6, 0.018, 0.09); toyNote(t, 1150 * v, 0.02, 0.025, 'square'); break; // the crank's pawl over a tooth
      case 'catch': toyKnock(t, 2100, 3, 0.05, 0.1); toyNote(t, 420, 0.06, 0.05, 'triangle'); break; // the turn's end: the cam lets a capsule go
      case 'clunk': toyNote(t, 150, 0.16, 0.16 * v, 'sine', 90); toyKnock(t, 900, 1, 0.12, 0.12 * v, 'lowpass'); toyKnock(t + 0.002, 2600, 5, 0.04, 0.05 * v); break; // plastic onto plastic, down the chute
      case 'roll': for (let i = 0; i < 6; i++) toyKnock(t + i * 0.045 + Math.random() * 0.01, 1500 + Math.random() * 600, 3, 0.03, 0.03 * v * (1 - i / 7)); break;
      case 'flap': toyKnock(t, 1300, 2, 0.05, 0.06); toyNote(t, 260, 0.05, 0.03, 'triangle'); break;
      case 'twist': toyNote(t, 720, 0.16, 0.022, 'sawtooth', 1150); toyKnock(t, 4200, 8, 0.12, 0.02); break; // the halves turned on their seam
      case 'pop': toyNote(t, 520, 0.07, 0.12, 'sine', 160); toyKnock(t, 2400, 1.2, 0.05, 0.08); break;
      case 'new': [1046.5, 1318.5, 1568, 2093].forEach((f, k) => toyNote(t + k * 0.075, f, 0.55 - k * 0.06, 0.04, 'triangle')); break; // one you did not have
      case 'rare': [1568, 2093, 2637, 3136, 4186].forEach((f, k) => { toyNote(t + k * 0.06, f, 0.9, 0.035, 'triangle'); toyNote(t + k * 0.06 + 0.01, f * 1.5, 0.5, 0.012, 'sine'); }); break;
      case 'again': toyNote(t, 880, 0.3, 0.035, 'triangle'); toyNote(t + 0.09, 659, 0.35, 0.03, 'triangle'); break; // one you had
      case 'set': [784, 988, 1175, 1568, 1976, 2349].forEach((f, k) => toyNote(t + k * 0.09, f, 0.8, 0.035, 'triangle')); break; // a set completed
      case 'motor': toyNote(t, 95 * v, 0.14, 0.03, 'sawtooth'); toyKnock(t, 300 * v, 2, 0.12, 0.02); break; // the crane's gantry, a step of it
      case 'claw': toyNote(t, 210, 0.22, 0.05, 'square', 140); toyKnock(t, 800, 2, 0.2, 0.05); break; // its jaws closing
      case 'prize': [1318.5, 1568, 2093, 2637].forEach((f, k) => toyNote(t + k * 0.09, f, 0.6, 0.04, 'square')); break; // the chute's bell
      case 'beep': toyNote(t, 1760 * v, 0.08, 0.05, 'square'); break; // the booth's count
      case 'clap': { const n = Math.round(10 + 26 * v); for (let k = 0; k < n; k++) toyKnock(t + Math.random() * 1.6 * Math.sqrt(k / n + 0.05), 900 + Math.random() * 900, 1.2, 0.06, 0.03 * (1 - 0.5 * k / n)); break; } // a few people's applause, as a busk's song ends (busk.js)
      case 'tamb': for (let k = 0; k < 3; k++) { toyKnock(t + k * 0.011, 7200 + k * 900, 5, 0.09 + k * 0.03, 0.028 * v * (1 - k * 0.25)); toyNote(t + k * 0.011, 5400 + k * 410, 0.06, 0.006 * v, 'sine'); } toyKnock(t, 420, 1.5, 0.04, 0.03 * v, 'lowpass'); break; // the karaoke box's tambourine: its jingles and the skin
      case 'ticket': toyNote(t, 980, 0.05, 0.03, 'square'); toyKnock(t + 0.05, 2600, 3, 0.25, 0.03); toyKnock(t + 0.32, 1800, 2, 0.04, 0.05); break; // a ramen shop's ticket machine: the button, the print, the ticket dropped
      case 'bowl': toyNote(t, 330, 0.5, 0.05, 'sine', 300); toyNote(t, 1260, 0.35, 0.012, 'sine'); toyKnock(t, 1100, 2, 0.05, 0.08); break; // the bowl set on the wooden counter
      case 'tebo': toyKnock(t, 900 * v, 1.2, 0.35, 0.05, 'lowpass'); toyKnock(t + 0.04, 2400, 0.8, 0.25, 0.025); break; // a basket of noodles into the boiling water, or lifted out and shaken
      case 'ladle': toyKnock(t, 700, 1.5, 0.5, 0.04, 'bandpass'); toyNote(t, 520, 0.08, 0.015, 'sine', 380); break; // broth ladled over the tare
      case 'slurp': toyKnock(t, 1600, 1.2, 0.35, 0.03, 'bandpass'); toyKnock(t + 0.12, 2400, 1.4, 0.22, 0.02, 'bandpass'); break; // noodles, and a breath of the broth
      // the bar in Nonbei Yokocho (nonbei.js): ice into a glass, the spoon round it, a pour, the soda's fizz, a rolled
      // shutter, a lantern lit, a sliding door and its bell, a towel, a dish and a flask set down, a train on the embankment
      case 'ice': toyNote(t, 2480 * v, 0.12, 0.035, 'sine'); toyNote(t + 0.003, 3710 * v, 0.08, 0.018, 'sine'); toyKnock(t, 5200 * v, 4, 0.05, 0.06); toyKnock(t + 0.06, 3900 * v, 6, 0.04, 0.025); break; // a cube onto glass and onto the cube under it
      case 'stir': for (let i = 0; i < 10; i++) { toyKnock(t + i * 0.13, 4400 * v + (i % 2) * 600, 9, 0.05, 0.012); if (i % 3 === 0) toyNote(t + i * 0.13 + 0.05, 2700 * v, 0.06, 0.008, 'sine'); } break; // the spoon's back round the glass, the ice turning
      case 'pour': for (let i = 0; i < 7; i++) toyKnock(t + i * 0.09, 900 * v + i * 40, 2.5, 0.16, 0.022 * (1 - i / 9), 'bandpass'); break; // the bottle's glug, settling into a pour
      case 'fizz': for (let i = 0; i < 16; i++) toyKnock(t + i * 0.07 + Math.random() * 0.03, 6800 + Math.random() * 2400, 1.5, 0.08, 0.012 * (1 - i / 20), 'highpass'); toyKnock(t, 1200, 1, 0.6, 0.02, 'bandpass'); break; // the soda down the spoon, its fizz rising
      case 'shutter': for (let i = 0; i < 18; i++) toyKnock(t + i * 0.12 * v, 1500 + (i % 3) * 220, 2.5, 0.08, 0.035, 'bandpass'); toyNote(t, 70, 2.2 * v, 0.03, 'sawtooth', 60); toyKnock(t + 2.15 * v, 600, 1.5, 0.3, 0.08, 'lowpass'); break; // the slats rattling round the drum, its stop
      case 'lamp': toyKnock(t, 3200, 3, 0.03, 0.03); toyNote(t + 0.04, 60, 0.18, 0.012, 'square'); break; // the lantern's switch, and the bulb's small hum as it comes on
      case 'slide': toyKnock(t, 700, 1.2, 0.45, 0.04, 'bandpass'); toyKnock(t + 0.38, 1400, 3, 0.06, 0.05); break; // a wooden door on its runner, home in its frame
      case 'bell': [1760, 2217].forEach((f, k) => { toyNote(t + k * 0.11, f, 0.9, 0.03, 'sine'); toyNote(t + k * 0.11, f * 2.76, 0.4, 0.006, 'sine'); }); break; // the small bell on the door
      case 'towel': toyKnock(t, 2200, 0.8, 0.12, 0.02, 'bandpass'); toyKnock(t + 0.05, 600, 1, 0.08, 0.03, 'lowpass'); break; // a hot towel set on its tray
      case 'dish': toyNote(t, 1480, 0.25, 0.03, 'sine'); toyNote(t, 2350, 0.18, 0.012, 'sine'); toyKnock(t, 1100, 2, 0.04, 0.06); break; // a small plate on the wooden counter
      case 'set': toyKnock(t, 900, 2, 0.05, 0.07); toyNote(t, 3100, 0.14, 0.014, 'sine'); break; // a glass set down before someone
      case 'dip': toyKnock(t, 800, 1, 0.3, 0.03, 'lowpass'); toyKnock(t + 0.1, 2600, 2, 0.2, 0.012); break; // the flask into the hot water
      case 'drip': for (let i = 0; i < 3; i++) toyNote(t + i * 0.16, 1900 + i * 120, 0.05, 0.015, 'sine', 1300); break; // the flask lifted, its drops shaken off
      case 'train': { // a train on the embankment beside the lane: the rumble swelling and going, the wheels over the rail's joints
        if (!take(7)) break;
        for (let i = 0; i < 14; i++) { const k = Math.sin(Math.PI * (i + 0.5) / 14); toyKnock(t + i * 0.45, 90 + k * 40, 0.8, 0.9, 0.07 * k * v, 'lowpass'); }
        for (let i = 0; i < 9; i++) { const k = Math.sin(Math.PI * (i + 0.5) / 9), tt = t + 0.6 + i * 0.62; toyKnock(tt, 260, 2, 0.12, 0.05 * k * v, 'lowpass'); toyKnock(tt + 0.16, 240, 2, 0.12, 0.045 * k * v, 'lowpass'); toyKnock(tt + 0.05, 5200, 8, 0.05, 0.006 * k, 'bandpass'); } // (ga-tan, go-ton; and the glasses on the shelf answering)
        break;
      }
      // the walk's purse (purse.js, vending.js, konbini.js): a card's tap, a can's fall and its pull, a till, a shop's door
      case 'tap': toyNote(t, 2093, 0.11, 0.06, 'sine'); toyNote(t, 4186, 0.05, 0.012, 'sine'); break; // the reader's one short note: read, paid
      case 'tapno': toyNote(t, 1568, 0.09, 0.05, 'sine'); toyNote(t + 0.13, 1568, 0.09, 0.05, 'sine'); break; // twice, lower: not enough on it
      case 'vend': toyNote(t, 70, 0.5, 0.03, 'sawtooth', 62); toyKnock(t, 420, 1.5, 0.45, 0.02, 'lowpass'); break; // the column's motor letting one go
      case 'can': toyNote(t, 120, 0.2, 0.18 * v, 'sine', 70); toyKnock(t, 700, 1, 0.16, 0.14 * v, 'lowpass'); toyNote(t + 0.003, 1870, 0.14, 0.03 * v, 'sine'); toyNote(t + 0.01, 3080, 0.09, 0.015 * v, 'sine'); toyKnock(t + 0.21, 650, 1.2, 0.1, 0.07 * v, 'lowpass'); break; // down the chute onto the flap's foot, and its roll
      case 'flapm': toyKnock(t, 1100, 2, 0.06, 0.06); toyNote(t, 210, 0.06, 0.03, 'triangle'); break; // the bin's flap, pushed in
      case 'pull': toyKnock(t, 5200, 1.4, 0.04, 0.08, 'highpass'); toyKnock(t + 0.03, 3600, 0.8, 0.32, 0.05, 'highpass'); toyNote(t, 2900, 0.02, 0.02, 'square'); break; // the ring pull: a click and its hiss
      case 'cash': for (let i = 0; i < 3; i++) { toyNote(t + i * 0.09, 3150 * (1 + i * 0.03), 0.08, 0.04, 'sine'); toyKnock(t + i * 0.09 + 0.05, 1800, 4, 0.04, 0.03); } break; // coins in, one by one
      case 'change': for (let i = 0; i < 4; i++) toyKnock(t + 0.05 + i * 0.05 + Math.random() * 0.02, 2600 + Math.random() * 900, 5, 0.06, 0.05); break; // the change down into the cup
      case 'till': toyNote(t, 2637, 0.07, 0.04, 'square'); toyNote(t + 0.09, 2637, 0.07, 0.03, 'square'); toyKnock(t + 0.2, 300, 1, 0.15, 0.05, 'lowpass'); break; // the scanner, and the drawer
      case 'scan': toyNote(t, 3520, 0.06, 0.035, 'square'); break; // a barcode read
      // the night shift behind the counter (shift.js, docs/SHIFT.md): the time clock, the microwave, the oden, the bag, the drawer, the shelf
      case 'punch': toyKnock(t, 900, 1.5, 0.06, 0.14); toyNote(t, 140, 0.12, 0.12, 'sine', 80); toyKnock(t + 0.09, 2400, 3, 0.05, 0.08); toyKnock(t + 0.2, 600, 1, 0.08, 0.1, 'lowpass'); break; // the card in, the print's ka-chunk
      case 'micro_door': toyKnock(t, 1500, 2, 0.04, 0.07 * v); toyNote(t, 260, 0.05, 0.04 * v, 'triangle'); break; // its door's latch
      case 'hum': toyNote(t, 100, 3.4, 0.025, 'sawtooth', 98); toyNote(t, 200, 3.4, 0.008, 'sine'); toyKnock(t, 240, 2, 3.4, 0.006, 'lowpass'); break; // the magnetron's hum under the fan
      case 'ding': toyNote(t, 1975.5, 1.4, 0.05, 'sine'); toyNote(t, 3951, 0.5, 0.012, 'sine'); toyNote(t + 0.003, 2960, 0.8, 0.01, 'sine'); break; // done: one bell
      case 'ladle': toyKnock(t, 900 * v, 1.2, 0.18, 0.05, 'bandpass'); toyKnock(t + 0.05, 2200, 1.5, 0.12, 0.025, 'bandpass'); toyNote(t, 380, 0.05, 0.02, 'sine', 300); break; // a piece let into the cup, the broth after it
      case 'lid': toyKnock(t, 2600, 3, 0.04, 0.05); toyNote(t, 900, 0.04, 0.02, 'triangle'); break; // the cup's lid pressed on
      case 'bag': for (let i = 0; i < 4; i++) toyKnock(t + i * 0.035 + Math.random() * 0.02, 5200 + Math.random() * 2400, 1.1, 0.06, 0.02 * v, 'highpass'); break; // film opened, a thing into it
      case 'drawer': toyKnock(t, 420, 1.2, 0.22, 0.05 * v, 'lowpass'); toyKnock(t + 0.24, 1400, 2, 0.05, 0.09 * v); toyNote(t + 0.24, 180, 0.08, 0.06 * v, 'sine'); break; // the till's drawer out on its runners, home
      case 'shelf': toyKnock(t, 2000 * v, 3, 0.03, 0.05); toyNote(t, 620 * v, 0.04, 0.02, 'triangle'); break; // one set in its place
      case 'faced': [523.3, 659.3, 784, 1046.5].forEach((f, k) => toyNote(t + k * 0.06, f, 0.7 - k * 0.1, 0.03, 'sine')); break; // a shelf faced: four soft notes up
      case 'door': [659.3, 523.3].forEach((f, k) => { toyNote(t + k * 0.32, f, 1.1, 0.05, 'sine'); toyNote(t + k * 0.32, f * 2.01, 0.6, 0.012, 'sine'); }); break; // a shop door's sensor chime: two soft notes, down a third
      default: break;
    }
  }
  function thump() { // a rubber stamp on paper: a short low knock and a slap of noise
    if (!ctx || muted) return;
    blip(95, 0.18, 'sine', 0.22);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + LEAD;
    s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 1400; g.gain.value = 0;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    s.connect(f); f.connect(g); g.connect(B.self); s.start(t, Math.random()); s.stop(t + 0.14); free(s, g);
  }
  // A loose thing of the street hitting the paving or something else (loose.js; docs/LOOSE.md "Sound"): a struck
  // body's few modes (a sine each, its own decay) over the contact's short noise, by what it is made of; on wet paving a
  // slap of water over it and the bright modes dulled. mat: pvc (a cone, a bar, a barrier's boards, a recycling box),
  // steel (a signboard, a barrier's legs, a scaffold's pipe), can (aluminium), card, bike (a frame and its bell), bag (a
  // sandbag), pail (an empty plastic pail), vinyl (an umbrella); level 0..1 (the hit's speed and the distance), pan -1..1
  const KNOCK = {
    pvc: { m: [[420, 0.09, 1], [1130, 0.05, 0.45], [2310, 0.03, 0.2]], n: [1900, 1.2, 0.035, 0.5] },
    steel: { m: [[360, 0.32, 0.8], [940, 0.24, 0.6], [1730, 0.17, 0.42], [2960, 0.11, 0.25]], n: [3200, 0.9, 0.025, 0.45], again: 0.045 },
    can: { m: [[1870, 0.16, 0.7], [3080, 0.11, 0.55], [4750, 0.07, 0.4], [6200, 0.05, 0.25]], n: [6000, 1.5, 0.018, 0.4] },
    card: { m: [[150, 0.06, 1]], n: [900, 0.8, 0.05, 0.9] },
    bike: { m: [[290, 0.28, 0.7], [810, 0.22, 0.55], [1520, 0.15, 0.4], [2610, 0.9, 0.12]], n: [2600, 0.8, 0.04, 0.6], again: 0.06 },
    bag: { m: [[85, 0.11, 1]], n: [480, 0.7, 0.07, 1] },
    pail: { m: [[300, 0.07, 1], [760, 0.045, 0.5]], n: [1500, 1, 0.03, 0.45] },
    vinyl: { m: [], n: [2800, 0.9, 0.07, 0.8] },
  };
  function strike(mat, level = 1, pan = 0, wet = 0) {
    const K = KNOCK[mat] || KNOCK.pvc;
    if (!ctx || muted || level < 0.02 || shed >= 2) return false;
    const life = 0.5 + Math.max(0, ...K.m.map(q => q[1])) * 2, wetK = Math.max(0, Math.min(1, wet));
    const dst = out(0.16 * Math.min(1, level), pan, life, 12000 - 6500 * wetK, 'near'), t0 = ctx.currentTime + LEAD;
    const hit = (t, k) => {
      for (const [f, d, a] of K.m) {
        const o = ctx.createOscillator(), g = ctx.createGain(), fr = f * (0.94 + Math.random() * 0.12);
        o.type = 'sine'; o.frequency.value = fr; g.gain.value = 0;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * k, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + 0.02); free(o, g);
      }
      const [fc, q, d, a] = K.n, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise; f.type = 'bandpass'; f.frequency.value = fc; f.Q.value = q; g.gain.value = 0;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a * k, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      s.connect(f); f.connect(g); g.connect(dst); s.start(t, Math.random()); s.stop(t + d + 0.02); free(s, f, g);
    };
    hit(t0, 1);
    if (K.again && level > 0.25) hit(t0 + K.again * (0.8 + Math.random() * 0.5), 0.45); // (a frame's second contact: the clatter)
    if (wetK > 0.15) { // the water on the paving thrown up: a short hiss of high noise
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), d = 0.07 + 0.08 * wetK;
      s.buffer = noise; f.type = 'highpass'; f.frequency.value = 2400; g.gain.value = 0;
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(0.5 * wetK, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      s.connect(f); f.connect(g); g.connect(dst); s.start(t0, Math.random()); s.stop(t0 + d + 0.02); free(s, f, g);
    }
    return true;
  }
  // a little penguin's bray: a run of nasal pulses, rising and falling; level 0..1 with distance
  function penguin(level = 1) {
    if (!ctx || muted || level <= 0 || shed >= 2 || !take(1.5)) return;
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + LEAD, n = 4 + Math.floor(Math.random() * 5), f0 = 700 + Math.random() * 300;
    o.type = 'sawtooth'; f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 3;
    g.gain.value = 0;
    for (let k = 0; k < n; k++) {
      const a = t + k * 0.16, up = k < n / 2;
      o.frequency.setValueAtTime(f0 * (up ? 1 + k * 0.08 : 1.3 - (k - n / 2) * 0.1), a);
      g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(0.05 * level, a + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.13);
    }
    o.connect(f); f.connect(g); g.connect(B.near); o.start(t); o.stop(t + n * 0.16 + 0.05); free(o, g);
  }
  // a silver gull's call: a harsh, falling "kee-ar", sometimes two; level 0..1 with distance
  function gull(level = 1) {
    if (!ctx || muted || level <= 0 || shed >= 2 || !take(1.5)) return;
    const t = ctx.currentTime + LEAD, n = Math.random() < 0.4 ? 2 : 1, f0 = 1500 + Math.random() * 500;
    for (let k = 0; k < n; k++) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), a = t + k * 0.32;
      o.type = 'square'; f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 2.5;
      o.frequency.setValueAtTime(f0, a); o.frequency.linearRampToValueAtTime(f0 * 1.15, a + 0.05); o.frequency.exponentialRampToValueAtTime(f0 * 0.62, a + 0.26);
      g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(0.045 * level, a + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.28);
      o.connect(f); f.connect(g); g.connect(B.near); o.start(a); o.stop(a + 0.3); free(o, g);
    }
  }
  // a dog's bark (dog.js): a big dog's, from the chest. A short voiced tone that jumps up and falls away through two
  // formants, with the rasp of its breath under it; soft: the low "wuff" said with something in the mouth
  function woof(level = 1, soft = false) {
    if (!ctx || muted || level <= 0 || shed >= 2 || !take(1)) return;
    const t = ctx.currentTime + LEAD, f0 = (soft ? 150 : 235) * (0.94 + Math.random() * 0.12), len = soft ? 0.13 : 0.2;
    const o = ctx.createOscillator(), r = ctx.createOscillator(), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; r.type = 'square'; a.type = 'bandpass'; b.type = 'peaking';
    a.frequency.setValueAtTime(soft ? 320 : 620, t); a.frequency.linearRampToValueAtTime(soft ? 420 : 1050, t + 0.04); a.frequency.exponentialRampToValueAtTime(soft ? 240 : 430, t + len); a.Q.value = 1.1;
    b.frequency.value = soft ? 500 : 1500; b.Q.value = 1.4; b.gain.value = 9;
    for (const [q, m] of [[o, 1], [r, 0.503]]) { q.frequency.setValueAtTime(f0 * m, t); q.frequency.linearRampToValueAtTime(f0 * m * 1.9, t + 0.045); q.frequency.exponentialRampToValueAtTime(f0 * m * 0.8, t + len); q.connect(a); q.start(t); q.stop(t + len + 0.05); }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime((soft ? 0.16 : 0.34) * level, t + 0.014); g.gain.setValueAtTime((soft ? 0.14 : 0.3) * level, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.03);
    a.connect(b); b.connect(g); g.connect(B.near); free(o, g); free(r, a);
  }
  // a flat's water (home.js), each frame while it runs: kind 'shower' (behind its door: the band's top taken off), 'tap',
  // 'kettle' (k: how near the boil, 0..1: a low rumble rising to a hiss), 'pot' (a simmer); level 0 lets it fall away
  const WATER = { shower: [2600, 0.6, 1700, 0.045], tap: [1900, 1.1, 7000, 0.03], kettle: [420, 1.4, 5000, 0.02], pot: [260, 2.2, 1400, 0.03] };
  function homeWater(kind, level, k = 0) {
    const c = ctx && bed('water', level > 0.001);
    if (!c) return;
    const w = WATER[kind] || WATER.tap, f = kind === 'kettle' ? w[0] + 1900 * k * k : w[0];
    ramp(c.bp.frequency, f, 0.3); ramp(c.bp.Q, w[1], 0.3); ramp(c.lp.frequency, w[2], 0.3);
    ramp(c.g.gain, level * w[3] * (kind === 'kettle' ? 0.4 + 0.9 * k : 1), 0.35);
  }
  // a kettle's switch clicking off, a steel front door's latch and its weight as it closes (home.js)
  // the falling water at the river's head (secrets.js): level 0..1 by how near, pan by where, close: how much of its hiss
  // reaches you (the sheet's highs are lost round the wall's lip as you stand back from the rail)
  function fall(level, pan = 0, close = 1) {
    const c = ctx && bed('fall', level > 0.001);
    if (!c) return;
    ramp(c.g.gain, level * 0.05, 0.4); ramp(c.pan.pan, Math.max(-1, Math.min(1, pan)) * 0.7, 0.3);
    ramp(c.gh.gain, 0.12 + 0.3 * close, 0.4); ramp(c.hi.frequency, 1800 + 1400 * close, 0.4);
  }
  // a glass set down on a bar's counter behind a door ajar (secrets.js): two partials that ring a moment, quiet
  function glass(vol = 1) { if (vol > 0.01) { blip(2630, 0.4, 'sine', 0.012 * vol, false, 9000); blip(4170, 0.22, 'sine', 0.005 * vol, false, 9000); blip(6950, 0.08, 'sine', 0.002 * vol, false, 9000); } }
  function click() { blip(1700, 0.025, 'square', 0.02, true, 6000); }
  function latch() { blip(2300, 0.02, 'square', 0.015, true, 5000); setTimeout(() => blip(95, 0.16, 'sine', 0.12, true), 40); }
  function chime() { [660, 880, 1320].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'sine', 0.07), i * 110)); }
  // a thing noticed and written in the notebook (finds.js): two soft glass notes, a fifth apart, and nothing louder than the street
  function noted() { blip(1568, 1.1, 'sine', 0.03); blip(4704, 0.3, 'sine', 0.004); setTimeout(() => { blip(2349, 1.4, 'sine', 0.024); blip(7047, 0.25, 'sine', 0.003); }, 150); }
  // ---------------------------------------------------------------- how a sound reaches the ear
  // (docs/SOUND.md "Distance, the air and what stands between"). A game's sound engine does three things to a sound
  // from where it is made to where it is heard (Unreal's attenuation and occlusion, Wwise's obstruction, Steam Audio's
  // air absorption), and the street had only the first, read in plan: the station's announcement played at nine
  // tenths of its level on SHIBUYA SKY's roof, 104 m from the station in plan and 250 m from it through the air, with
  // the tower between. reach(src, ear, memo, dt) -> { d, g, fc, delta }:
  //  d   the distance through the air, height in it, which each sound's own curve reads as it always has;
  //  g   what the air and what stands between take off it: the air's loss in its middle band, Steam Audio's default
  //      coefficient (Apache-2.0, ISO 9613-1's at 20 C), and ISO 9613-2's loss over a barrier, 10 lg(3 + 20 delta /
  //      lambda) at 500 Hz, at most 25 dB (its double diffraction: a roof's two edges), nothing where the line clears;
  //  fc  the low-pass the sound goes through: the air takes the high band first (Steam Audio's high coefficient, as
  //      one second-order filter's slope), and a sound round an edge is muffled (to 1.8 kHz at the full loss);
  //  delta  the path difference over the highest edge between (m; negative by how much the line clears it), from the
  //      world's edge(), which game.js sets (world()), read at most four times a second for a sound that goes on
  //      (memo: its own { t, delta }), as games read their occlusion rays at a slower rate than the frame. src.skip:
  //      how far round the sound the line is not read (6 m unless given), where what makes it stands in or on a structure
  //      of its own (a station's announcements come out of its hall's doors, not its middle)
  let edgeFn = null, edgeLast = null;
  const AIR_MID = 0.0017, AIR_HIGH = 0.0182, BARRIER_MAX = 25, OCC_FC = 1800;
  function world(w) { edgeFn = w && w.edge ? w.edge : null; edgeLast = w && w.last ? w.last : null; }
  function reach(src, ear, memo = null, dt = 0) {
    const d = Math.hypot(src.x - ear.x, src.y - ear.y, src.z - ear.z);
    let delta = -1;
    if (edgeFn) {
      if (!memo) delta = edgeFn(src.x, src.y, src.z, ear.x, ear.y, ear.z, src.skip);
      else {
        memo.t = (memo.t || 0) - dt;
        if (memo.t <= 0 || memo.delta == null) { memo.delta = edgeFn(src.x, src.y, src.z, ear.x, ear.y, ear.z, src.skip); memo.t = 0.25; }
        delta = memo.delta;
      }
    }
    const lam = 343 / 500, Dz = Math.min(BARRIER_MAX, 10 * Math.log10(Math.max(1, 3 + 20 * delta / lam))), a = Dz / BARRIER_MAX;
    const fcAir = Math.min(20000, 18000 * Math.exp(-0.5 * (AIR_HIGH - AIR_MID) * d)), fcOcc = Math.pow(20000, 1 - a) * Math.pow(OCC_FC, a);
    return { d, g: Math.exp(-AIR_MID * d) * Math.pow(10, -Dz / 20), fc: Math.min(fcAir, fcOcc), delta, edge: !memo && edgeLast ? edgeLast.at : null };
  }
  // where a short sound plays into: the world's bus, or a low-pass to it when the air or an edge takes its highs (taken
  // off the bus once it has sounded: life, its length)
  function into(fc = 20000, life = 2, bus = 'near') {
    if (!(fc < 16000)) return B[bus];
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = Math.max(200, fc); lp.Q.value = 0.707; lp.connect(B[bus]);
    const c = ctx; setTimeout(() => { if (ctx === c) { try { lp.disconnect(); } catch (e) { /* already gone */ } } }, (life + 0.5) * 1000);
    return lp;
  }
  // ---------------------------------------------------------------- the mix of the place you stand in
  // (docs/SOUND.md "The mix, place by place"; issue 127). reach() says what the air and the city leave of one sound
  // from one point. A place does something to every sound of a kind at once: a lift's closed car leaves nothing of the
  // street, a car's cabin its low end, the deck over the street east of the station turns a train into the deck's own
  // rumble, and 229 m up no car, voice or train is a sound of its own: they have fused into the city's hum (Meyerson's
  // tower, 1977: the high floors hear a wide area, not the street below). Games mix this way: every sound belongs to a
  // bus, and the listener's place sets each bus's level and low-pass (Wwise's states and its bus volumes and filters,
  // FMOD's snapshots, Unreal's sound mixes and its interior volumes). The world has five:
  //   near     the street's close life: the screens, the walk signals' calls, horns, the announcements
  //   rail     the trains: their rumble, their wheels, the deck under them, the platforms' chimes
  //   weather  the rain, the wind, thunder, the cicadas
  //   self     you and what you are in: your steps, the car's engine and tyres, its indicator, the lift's hum, the rotor
  //   city     the city's far events (a siren, a train's horn); its low-pass opened when its bed went (each event
  //            carries the air's own loss: far())
  // mix(place, up) sets them (game.js, every frame; it acts on a change): place one of MIX's, up the ears' height over
  // the ground (m), which takes the open street's mix to the roof's between 25 and 150 m. Each row: [dB, low-pass Hz].
  const BUSES = ['near', 'rail', 'weather', 'self', 'city'], B = {}, busOut = {};
  const MIX = {
    kerb: { near: [0, 20000], rail: [0, 20000], weather: [0, 20000], self: [0, 20000], city: [-10, 3000] },
    deck: { near: [-3, 9000], rail: [3, 300], weather: [-4, 6000], self: [0, 20000], city: [-6, 1500] },
    lift: { near: [-40, 300], rail: [-36, 160], weather: [-60, 300], self: [0, 20000], city: [-45, 140] },
    roof: { near: [-60, 1500], rail: [-60, 400], weather: [0, 20000], self: [0, 20000], city: [-2, 2500] },
    heli: { near: [-60, 800], rail: [-60, 300], weather: [-8, 1800], self: [8, 20000], city: [-40, 300] },
    car: { near: [-12, 900], rail: [-14, 350], weather: [-6, 2500], self: [-5, 20000], city: [-14, 700] },
    // in a lane of Nonbei Yokocho: the Scramble round the corner of a row of bars, the trains over the fence as they are
    lane: { near: [-9, 2400], rail: [0, 20000], weather: [-2, 12000], self: [0, 20000], city: [-12, 1500] },
    // at the river's head under the towers: the street up over the bank, the water close
    river: { near: [-7, 3000], rail: [-6, 2000], weather: [-1, 14000], self: [0, 20000], city: [-10, 1800] },
  };
  let mixNow = null, mixLin = null, liftCh = null, roadCh = null, tickAt = 0;
  function mix(place, up = 0) {
    if (!ctx || !MIX[place]) return;
    const open = place === 'kerb' || place === 'roof', x = Math.max(0, Math.min(1, (up - 25) / 125)), h = open ? x * x * (3 - 2 * x) : 0;
    const key = open ? `open ${h.toFixed(2)}` : place;
    if (key === mixNow) return;
    mixNow = key;
    const lin = {};
    for (const k of BUSES) {
      let [db, fc] = MIX[open ? 'kerb' : place][k];
      if (open) { const [d1, f1] = MIX.roof[k]; db += (d1 - db) * h; fc = Math.exp(Math.log(fc) + (Math.log(f1) - Math.log(fc)) * h); }
      lin[k] = db <= -59 ? 0 : Math.pow(10, db / 20);
      ramp(B[k].gain, lin[k], 0.2); ramp(busOut[k].frequency, fc, 0.2);
    }
    mixLin = lin;
  }
  // what the place leaves of a bus (0..1), for a sound that is not in the graph: the platforms' spoken announcements (trains.js)
  const heard = name => (mixLin && mixLin[name] != null ? mixLin[name] : 1);
  // (The city had a bed of its own here until 24 November 2026: two beds of low noise, one a side, under 260 Hz at the
  // kerb, the whole of the city on the roof. It had no source the ear could pin it to: on a phone's speaker it was all
  // but absent, on headphones a rumble. The owner had it taken out with the crowd's murmur: docs/SOUND.md "No bed
  // without a source". The city's bus now carries its far events alone, each a thing the ear can name)
  // A far event of the city, d metres off: a siren (Japan's ambulance, two notes: 960 and 770 Hz) or a train's horn. It
  // is heard late by the distance (343 m a second: two seconds from 700 m), small by it, and with the air's share of
  // its highs gone (ISO 9613-1 at 20 C and 70 %: 5 dB a kilometre at 1 kHz, 23 at 4 kHz), into the city's bus: the
  // place decides whether it is heard at all (on the roof and at the kerb; not in the lift, the cabin or the car)
  function far(kind = 'siren', d = 600, pan = 0) {
    if (!ctx || muted || shed >= 2) return false;
    const len = kind === 'horn' ? 1.9 : 7.8, late = d / 343;
    if (!take(len + late + 0.5)) return false;
    const level = Math.min(1, 220 / d) * Math.pow(10, -4.98 * d / 1000 / 20), fc = Math.max(900, 5200 - 5 * d);
    const dst = out((kind === 'horn' ? 0.05 : 0.035) * level, pan, len + late, fc, 'city'), t = ctx.currentTime + LEAD + late;
    const o = ctx.createOscillator(), g = ctx.createGain();
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t);
    if (kind === 'horn') {
      const o2 = ctx.createOscillator();
      o.type = o2.type = 'sawtooth'; o.frequency.value = 311; o2.frequency.value = 370;
      g.gain.linearRampToValueAtTime(0.5, t + 0.08); g.gain.setValueAtTime(0.5, t + 1.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o2.connect(g); o2.start(t); o2.stop(t + len + 0.05);
    } else {
      o.type = 'triangle';
      for (let k = 0; k * 0.65 < len; k++) o.frequency.setValueAtTime(k % 2 ? 770 : 960, t + k * 0.65);
      // (it comes up out of the hum and goes back into it: an ambulance passing a gap between buildings)
      g.gain.linearRampToValueAtTime(1, t + len * 0.45); g.gain.linearRampToValueAtTime(0.0001, t + len);
    }
    o.connect(g); g.connect(dst); o.start(t); o.stop(t + len + 0.05); free(o, g);
    return true;
  }
  // A police whistle from the koban (koban.js): a pea whistle, its note about 2.9 kHz trilled by the pea at some 26 Hz,
  // a short blast and a long one (long: two long ones, firmer). level 0..1 with distance, pan -1..1 round your head.
  // Oscillators on the context's own thread and nothing else, as every sound here (docs/SOUND.md)
  function whistle(level = 1, pan = 0, long = false) {
    if (!ctx || muted || shed >= 2) return false;
    const blasts = long ? [[0, 0.55], [0.75, 0.9]] : [[0, 0.16], [0.26, 0.6]], len = blasts[blasts.length - 1][0] + blasts[blasts.length - 1][1];
    if (!take(len + 0.5)) return false;
    const dst = out(0.05 * level, pan, len + 0.4, 9000, 'near'), t = ctx.currentTime + LEAD;
    const o = ctx.createOscillator(), lfo = ctx.createOscillator(), dep = ctx.createGain(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = 2900; lfo.type = 'sine'; lfo.frequency.value = 26; dep.gain.value = 140;
    lfo.connect(dep); dep.connect(o.frequency);
    g.gain.value = 0; g.gain.setValueAtTime(0.0001, t);
    for (const [a, d] of blasts) {
      g.gain.setValueAtTime(0.0001, t + a); g.gain.linearRampToValueAtTime(1, t + a + 0.02);
      g.gain.setValueAtTime(1, t + a + d - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    }
    o.connect(g); g.connect(dst); o.start(t); lfo.start(t); o.stop(t + len + 0.05); lfo.stop(t + len + 0.05); free(o, g); free(lfo, dep);
    return true;
  }
  // The lift's own sound, level 0..1 (0 out of it), speed 0..1 of its travel: the machine's hum up the shaft (100 Hz and
  // its octave, a little higher as it runs) and the car's fan, air through a grille. The street is not in it (mix 'lift')
  function lift(level, speed = 0) {
    if (!ctx) return;
    if (!liftCh) {
      if (!(level > 0.001) || muted) return;
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), og = ctx.createGain(), n = noiseSource(), f = ctx.createBiquadFilter(), ng = ctx.createGain(), v = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = 100; o2.type = 'sine'; o2.frequency.value = 200; og.gain.value = 0.5;
      f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.5; ng.gain.value = 0.16; v.gain.value = 0;
      o.connect(og); o2.connect(og); og.connect(v); n.connect(f); f.connect(ng); ng.connect(v); v.connect(B.self); o.start(); o2.start();
      liftCh = { v, o, o2, og };
    }
    ramp(liftCh.v.gain, Math.min(1, level) * 0.02, 0.3);
    ramp(liftCh.o.frequency, 100 + 16 * speed, 0.5); ramp(liftCh.o2.frequency, 200 + 32 * speed, 0.5); ramp(liftCh.og.gain, 0.25 + 0.5 * speed, 0.4);
  }
  // its arrival: two soft notes falling, in the car with you
  function liftChime() { blip(659.3, 0.9, 'sine', 0.05, true, 20000, 'self'); setTimeout(() => blip(523.3, 1.2, 'sine', 0.05, true, 20000, 'self'), 380); }
  // the road under a car's tyres, level 0..1 with its speed: a low roar, in the cabin with you
  function road(level) {
    if (!ctx) return;
    if (!roadCh) {
      if (!(level > 0.001) || muted) return;
      const n = noiseSource(), f = ctx.createBiquadFilter(), v = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = 230; f.Q.value = 0.6; v.gain.value = 0;
      n.connect(f); f.connect(v); v.connect(B.self);
      roadCh = { v, f };
    }
    ramp(roadCh.v.gain, Math.min(1, level) * 0.11, 0.3); ramp(roadCh.f.frequency, 170 + 150 * Math.min(1, level), 0.3);
  }
  // A bicycle under you (bike.js, asked every frame while you have one): the tyres on the ground (low noise, and on a wet
  // street a hiss over it), the chain over the ring as you pedal (a narrow band that follows the cadence), the freewheel's
  // ratchet as you coast (a square wave's edges through a high-pass: a click at each pawl, tick a second), and the band
  // brake's squeal when it bites wet. All on the audio thread: oscillators, filters and gains (docs/SOUND.md).
  // v 0..1 (to 7 m/s), cad turns of the pedals a second, tick clicks a second, wet 0..1, brake 0..1
  let bikeCh = null;
  function bike(v, cad = 0, tick = 0, wet = 0, brake = 0) {
    if (!ctx) return;
    if (!bikeCh) {
      if (!(v > 0.01) || muted) return;
      const tn = noiseSource(), tl = ctx.createBiquadFilter(), tv = ctx.createGain();
      tl.type = 'lowpass'; tl.frequency.value = 300; tl.Q.value = 0.5; tv.gain.value = 0;
      tn.connect(tl); tl.connect(tv); tv.connect(B.self);
      const wn = noiseSource(), wb = ctx.createBiquadFilter(), wv = ctx.createGain();
      wb.type = 'bandpass'; wb.frequency.value = 2600; wb.Q.value = 0.8; wv.gain.value = 0;
      wn.connect(wb); wb.connect(wv); wv.connect(B.self);
      const cn = noiseSource(), cb = ctx.createBiquadFilter(), cv = ctx.createGain(), cm = ctx.createOscillator(), cmg = ctx.createGain();
      cb.type = 'bandpass'; cb.frequency.value = 1400; cb.Q.value = 3; cv.gain.value = 0;
      cm.type = 'sine'; cm.frequency.value = 2; cmg.gain.value = 0; cm.connect(cmg); cmg.connect(cv.gain); cm.start();
      cn.connect(cb); cb.connect(cv); cv.connect(B.self);
      const fo = ctx.createOscillator(), fh = ctx.createBiquadFilter(), fv = ctx.createGain();
      fo.type = 'square'; fo.frequency.value = 10; fh.type = 'highpass'; fh.frequency.value = 3800; fh.Q.value = 0.7; fv.gain.value = 0;
      fo.connect(fh); fh.connect(fv); fv.connect(B.self); fo.start();
      const so = ctx.createOscillator(), sl = ctx.createOscillator(), slg = ctx.createGain(), sv = ctx.createGain();
      so.type = 'triangle'; so.frequency.value = 1850; sl.type = 'sine'; sl.frequency.value = 7; slg.gain.value = 30; sv.gain.value = 0;
      sl.connect(slg); slg.connect(so.frequency); so.connect(sv); sv.connect(B.self); so.start(); sl.start();
      bikeCh = { tv, tl, wv, wb, cv, cb, cm, cmg, fo, fv, sv };
    }
    const c = bikeCh;
    ramp(c.tv.gain, 0.05 * v + 0.03 * v * v, 0.15); ramp(c.tl.frequency, 180 + 520 * v, 0.2);
    ramp(c.wv.gain, 0.022 * wet * Math.min(1, v * 2), 0.2); ramp(c.wb.frequency, 1800 + 2200 * v, 0.3);
    const ch = cad > 0.05 ? Math.min(1, cad) : 0;
    ramp(c.cv.gain, 0.006 * ch, 0.12); ramp(c.cmg.gain, 0.004 * ch, 0.12); ramp(c.cm.frequency, Math.max(0.5, cad * 2), 0.1); ramp(c.cb.frequency, 1100 + 600 * ch, 0.2);
    ramp(c.fo.frequency, Math.max(1, tick / 2), 0.05); ramp(c.fv.gain, tick > 1 ? 0.012 * Math.min(1, tick / 30) : 0, 0.06);
    ramp(c.sv.gain, brake > 0.3 && wet > 0.3 && v > 0.15 ? 0.008 * brake * wet : 0, 0.08);
  }
  // A canopy over you (chute.js, asked every frame of a jump; docs/AIR.md "Sound"): the air through its lines and over its
  // fabric, low and soft (noise under a low-pass that opens with the speed), and the fabric's flutter, the cells' trailing
  // edges working in the flow (a band of noise its level beaten by a slow oscillator, faster as the wing is worked
  // harder). All on the audio thread: noise sources, filters, an oscillator and gains (docs/SOUND.md).
  // level 0..1 (silent to a full flight), flutter 0..1
  let canopyCh = null;
  function canopy(level, flutter = 0) {
    if (!ctx) return;
    if (!canopyCh) {
      if (!(level > 0.01) || muted) return;
      const an = noiseSource(), al = ctx.createBiquadFilter(), av = ctx.createGain();
      al.type = 'lowpass'; al.frequency.value = 380; al.Q.value = 0.6; av.gain.value = 0;
      an.connect(al); al.connect(av); av.connect(B.self);
      const fn = noiseSource(), fb = ctx.createBiquadFilter(), fv = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      fb.type = 'bandpass'; fb.frequency.value = 230; fb.Q.value = 1.4; fv.gain.value = 0;
      lfo.type = 'triangle'; lfo.frequency.value = 7; lg.gain.value = 0; lfo.connect(lg); lg.connect(fv.gain); lfo.start();
      fn.connect(fb); fb.connect(fv); fv.connect(B.self);
      canopyCh = { av, al, fv, lfo, lg };
    }
    const c = canopyCh, l = Math.max(0, Math.min(1, level)), f = Math.max(0, Math.min(1, flutter));
    ramp(c.av.gain, 0.05 * l, 0.2); ramp(c.al.frequency, 260 + 420 * l, 0.3);
    ramp(c.fv.gain, 0.02 * l * (0.4 + f), 0.15); ramp(c.lg.gain, 0.016 * l * (0.4 + f), 0.15); ramp(c.lfo.frequency, 5 + 9 * f, 0.2);
  }
  // the canopy's opening: the snatch of the lines and the fabric filling with a crack (a burst of noise, low-passed, over a
  // short low knock), then its rustle settling (docs/AIR.md "Sound")
  function crack() {
    if (!ctx || muted) return;
    duckFor(0.4);
    blip(70, 0.22, 'sine', 0.2);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + LEAD;
    s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 2400; f.Q.value = 0.7; g.gain.value = 0;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.24, t + 0.004); g.gain.exponentialRampToValueAtTime(0.05, t + 0.09); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    s.connect(f); f.connect(g); g.connect(B.self); s.start(t, Math.random()); s.stop(t + 0.72); free(s, g);
  }
  // the bell on the bars: a thumb's flick, the striker on the dome twice, quick (ちりんちりん): a few partials that do
  // not sit in a harmonic series, as a struck dome's do, the higher dying first
  function bikeBell() {
    if (!ctx || muted) return;
    duckFor(0.3);
    for (const d of [0, 0.11]) setTimeout(() => { blip(3150, 0.55, 'sine', 0.05, true, 20000, 'self'); blip(4420, 0.32, 'sine', 0.026, true, 20000, 'self'); blip(7230, 0.16, 'sine', 0.012, true, 20000, 'self'); blip(2280, 0.7, 'sine', 0.014, true, 20000, 'self'); }, d * 1000);
  }
  // a car's indicator while it is on (asked every frame): the relay's tick and its tock, 85 a minute
  function indicator(on) {
    if (!ctx || muted || !on) return;
    const now = ctx.currentTime;
    if (now < tickAt || !take(0.6)) return;
    tickAt = now + 0.705;
    for (const [dt, f, vol] of [[0, 2500, 0.05], [0.352, 1750, 0.04]]) {
      const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), t = now + LEAD + dt;
      s.buffer = noise; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = 5; g.gain.value = 0;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.001); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
      s.connect(fl); fl.connect(g); g.connect(B.self); s.start(t, Math.random()); s.stop(t + 0.04); free(s, g);
    }
  }
  // for the tools (tools/sound_places.js): where a bus, the world or the tape can be listened to
  function tap(name) { return !ctx ? null : busOut[name] || (name === 'world' ? master : name === 'tape' ? (deck ? deck.output : tape || master) : null); }
  // ---------------------------------------------------------------- a busy crossing (game.look.sound)
  // (The crowd's murmur, noise through two voice bands, was taken out with the city's bed on 24 November 2026: a sound
  // with no source the ear can pin it to reads as hiss. docs/SOUND.md "No bed without a source")
  let screenBed = null, beatAt = 0, chord = 0;
  // the screens' sound: a pop song heard across the street, its kick and its chords through the
  // traffic's noise (muffled: little above 1 kHz carries); level 0..1 with distance
  function screens(level, fc = 20000) {
    if (!ctx) return;
    if (shed >= 2) level = 0;
    if (!screenBed && level > 0) {
      const lp = ctx.createBiquadFilter(), out = ctx.createGain(), oscs = [];
      lp.type = 'lowpass'; lp.frequency.value = 950; lp.Q.value = 0.7; out.gain.value = 0;
      for (let i = 0; i < 3; i++) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; g.gain.value = 0.18; o.connect(g); g.connect(lp); o.start(); oscs.push(o); }
      lp.connect(out); out.connect(B.near);
      screenBed = { out, oscs, lp };
    }
    if (!screenBed) return;
    ramp(screenBed.out.gain, Math.min(1, level) * 0.05, 0.8);
    ramp(screenBed.lp.frequency, Math.max(200, Math.min(950, fc)), 0.8);
    // the beat and the changes, scheduled a little ahead (122 bpm, a chord every bar)
    const t = ctx.currentTime, beat = 60 / 122;
    if (level > 0.02 && beatAt < t + 0.3) {
      if (beatAt < t + LEAD) beatAt = t + 0.05;
      const CH = [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 246.9, 311.1]];
      for (let k = 0; k < 4; k++) {
        const at = beatAt + k * beat, o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.12);
        g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(0.5, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
        o.connect(g); g.connect(screenBed.out); o.start(at); o.stop(at + 0.25); free(o, g);
      }
      CH[chord % 4].forEach((f, i) => screenBed.oscs[i].frequency.setValueAtTime(f, beatAt));
      chord++; beatAt += 4 * beat;
    }
  }
  // ---------------------------------------------------------------- the walk signals' sounds
  // (walkcalls.js says which, when and from where). Japan's guide calls (誘導音, the National Police
  // Agency's guideline: docs/GAME.md "Walk signals' calls"): the chick's "piyo" answered from the far
  // kerb by "piyo-piyo", or the cuckoo's "kakko" answered by "ka-kakko". Elsewhere a push-button
  // box's locator tick (slow, on red) and its walk tick (fast, on green): Australia's with its
  // falling "zap" as the walk comes on, Hong Kong's hard pips, the Netherlands' rateltikker.
  // level 0..1 (with distance); pan -1 (left) to 1 (right)
  function out(level, pan, life = 2, fc = 20000, bus0 = 'near') {
    const g = ctx.createGain();
    if (!take(life + 0.5)) { g.gain.value = 0; return g; } // (not connected: its notes sound into nothing)
    const bus = into(fc, life, bus0);
    let last = g;
    g.gain.value = level;
    pan = Math.max(-1, Math.min(1, pan || 0));
    // (with a mouse, a head-related panner, which places a call in front of you or off to a side as ears do; a touch
    // screen's phone keeps the cheap stereo pan. The level is the distance's already: no roll-off of its own)
    if (pan && HRTF && ctx.createPanner) {
      const p = ctx.createPanner(), az = pan * Math.PI / 2;
      p.panningModel = 'HRTF'; p.rolloffFactor = 0;
      if (p.positionX) { p.positionX.value = Math.sin(az); p.positionZ.value = -Math.cos(az); } else p.setPosition(Math.sin(az), 0, -Math.cos(az));
      g.connect(p); p.connect(bus); last = p;
    } else if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus); last = p; }
    else g.connect(bus);
    // (taken off the bus once the call has sounded: life, its length; its notes go with it)
    const c = ctx; setTimeout(() => { if (ctx === c) { try { last.disconnect(); } catch (e) { /* already gone */ } } }, (life + 0.5) * 1000);
    return g;
  }
  function tone(dst, at, dur, type, f0, f1, vol, attack = 0.008) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    g.gain.value = 0; // (silent until its envelope starts, as the score's voices are: music.js gain())
    o.type = type; o.frequency.value = f0; o.frequency.setValueAtTime(f0, at); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + dur * 0.9);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g); g.connect(dst); o.start(at); o.stop(at + dur + 0.02); free(o, g);
    return o;
  }
  // a chick's chirp: a quick rise and a longer fall ("pi-yo"), a touch of its octave for the edge
  function chirp(dst, at) {
    const o = tone(dst, at, 0.15, 'sine', 2300, 0, 0.9, 0.006), h = tone(dst, at, 0.12, 'sine', 4600, 0, 0.12, 0.006);
    for (const [q, k] of [[o, 1], [h, 2]]) { q.frequency.setValueAtTime(2300 * k, at); q.frequency.linearRampToValueAtTime(3300 * k, at + 0.028); q.frequency.exponentialRampToValueAtTime(2000 * k, at + 0.13); }
  }
  const CALLS = {
    piyo: (d, t) => chirp(d, t),
    piyopiyo: (d, t) => { chirp(d, t); chirp(d, t + 0.2); },
    // the cuckoo: a higher note and a falling, longer lower one, a major third down
    kakko: (d, t) => { tone(d, t, 0.16, 'sine', 830, 815, 0.75, 0.012); tone(d, t + 0.22, 0.36, 'sine', 665, 640, 0.75, 0.015); },
    kakakko: (d, t) => { tone(d, t, 0.09, 'sine', 830, 820, 0.7, 0.01); tone(d, t + 0.11, 0.15, 'sine', 830, 815, 0.75, 0.012); tone(d, t + 0.32, 0.36, 'sine', 665, 640, 0.75, 0.015); },
    tick: (d, t) => tone(d, t, 0.018, 'square', 1250, 0, 0.5, 0.001), // (a locator's or a walk's tick)
    zap: (d, t) => tone(d, t, 0.3, 'sawtooth', 2400, 420, 0.25, 0.004), // (Australia's: the walk is on)
    pip: (d, t) => tone(d, t, 0.035, 'square', 2050, 0, 0.35, 0.002), // (Hong Kong's)
    ratel: (d, t) => { tone(d, t, 0.012, 'square', 900, 0, 0.55, 0.001); tone(d, t + 0.004, 0.02, 'triangle', 2600, 0, 0.25, 0.001); }, // (the rateltikker's knock)
  };
  function walkCall(kind, level = 1, pan = 0, fc = 20000) {
    if (!ctx || muted || level <= 0.002 || !CALLS[kind]) return false;
    CALLS[kind](out(0.09 * Math.min(1, level), pan, 1, fc), ctx.currentTime + LEAD);
    return true;
  }
  function piyo(side = 0, level = 1) { walkCall(side ? 'piyopiyo' : 'piyo', level); }
  function kakko(side = 0, level = 1) { walkCall(side ? 'kakakko' : 'kakko', level); }
  // a station's announcement, carried from the concourse: its two-note chime, then a voice too far
  // off to make out (noise through moving vowel formants)
  function announce(level = 1, fc = 20000) {
    if (!ctx || muted || level <= 0.002) return;
    const t = ctx.currentTime + LEAD, bus = into(fc, 5.2);
    [[0, 1046.5], [0.32, 784]].forEach(([d, f]) => { const o = ctx.createOscillator(), g = ctx.createGain(), a = t + d;
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(0.05 * level, a + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.9);
      o.connect(g); g.connect(bus); o.start(a); o.stop(a + 1); free(o, g); });
    const s = ctx.createBufferSource(), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), g = ctx.createGain(), a = t + 1.3, dur = 3.6;
    s.buffer = noise; s.loop = true; f1.type = 'bandpass'; f1.Q.value = 6; f2.type = 'bandpass'; f2.Q.value = 8;
    for (let k = 0; k < 18; k++) { const at = a + k * dur / 18; f1.frequency.setValueAtTime(350 + Math.random() * 500, at); f2.frequency.setValueAtTime(1000 + Math.random() * 1300, at); }
    g.gain.setValueAtTime(0.0001, a);
    for (let k = 0; k < 14; k++) { const at = a + k * dur / 14; g.gain.linearRampToValueAtTime((0.04 + Math.random() * 0.05) * level, at + 0.05); g.gain.linearRampToValueAtTime(0.008 * level, at + dur / 14); }
    g.gain.linearRampToValueAtTime(0.0001, a + dur);
    s.connect(f1); s.connect(f2); f1.connect(g); f2.connect(g); g.connect(bus); s.start(a); s.stop(a + dur + 0.1); free(s, g);
  }
  // ---------------------------------------------------------------- the railway (trains.js)
  // A train near the camera, one of three voices: the wheels' rumble on the rail (low noise, louder and
  // brighter with speed), the roll of the wheels near you (a hiss that grows with the square of the speed; the air a
  // Shinkansen pushes, most of what it is), over a steel bridge the bridge itself (a low boom), and the motors'
  // whine while it pulls away or brakes. level 0 silences the voice; nothing plays between trains.
  // close (0..1): how near the wheels are, for what the air takes first with distance (the roll, the whine's edge);
  // bridge (0..1): the train is overhead on a steel deck (trainAt below)
  const trainCh = [];
  function train(i, level, pan = 0, v = 0, a = 0, fast = false, close = 1, bridge = 0, fc = 20000, kind = 'igbt', curve = 0) {
    if (!ctx) return;
    let c = trainCh[i];
    if (!c) {
      if (level <= 0) return;
      const mk = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
      const outG = ctx.createGain(), pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null, lp = mk('lowpass', 20000, 0.707);
      outG.gain.value = 0;
      outG.connect(lp); // (what the air and what stands between leave of it: reach)
      if (pn) { lp.connect(pn); pn.connect(B.rail); } else lp.connect(B.rail);
      const rum = mk('lowpass', 200, 0.7), rg = ctx.createGain(), air = mk('bandpass', 1800, 0.5), ag = ctx.createGain();
      noiseSource().connect(rum); rum.connect(rg); rg.connect(outG);
      noiseSource().connect(air); air.connect(ag); ag.connect(outG);
      const mo = ctx.createOscillator(), m2 = ctx.createOscillator(), mf = mk('bandpass', 700, 3), mg = ctx.createGain();
      mo.type = 'sawtooth'; m2.type = 'square'; mo.connect(mf); m2.connect(mf); mf.connect(mg); mg.connect(outG); mo.start(); m2.start();
      const deck = mk('bandpass', 64, 4), dg = ctx.createGain(); // (a steel deck's drum: its lowest modes, 50 to 80 Hz)
      noiseSource().connect(deck); deck.connect(dg); dg.connect(outG);
      // (the wheels' flange squeal on a tight curve: a narrow ring of the wheel's own modes, wavering as the flange works)
      const sq = ctx.createOscillator(), sq2 = ctx.createOscillator(), sw = ctx.createOscillator(), swg = ctx.createGain(), sg = ctx.createGain();
      sq.frequency.value = 2650; sq2.frequency.value = 4120; sw.frequency.value = 5.5; swg.gain.value = 40;
      sw.connect(swg); swg.connect(sq.frequency); sq.connect(sg); sq2.connect(sg); sg.connect(outG); sq.start(); sq2.start(); sw.start();
      rg.gain.value = ag.gain.value = mg.gain.value = dg.gain.value = sg.gain.value = 0;
      c = trainCh[i] = { outG, pn, lp, rum, rg, air, ag, mo, m2, mf, mg, dg, sg };
    }
    const on = muted ? 0 : Math.min(1.2, level), k = Math.min(1.4, v / 25);
    ramp(c.outG.gain, on, 0.12);
    ramp(c.lp.frequency, Math.max(200, Math.min(20000, fc)), 0.2);
    if (c.pn) ramp(c.pn.pan, Math.max(-1, Math.min(1, pan)), 0.1);
    ramp(c.rum.frequency, 110 + 260 * k, 0.2); ramp(c.rg.gain, (fast ? 0.34 : 0.5) * Math.min(1, 0.25 + k), 0.2);
    // (a commuter train's roll is near you or nowhere: heard from 240 m, a bed of hiss swelling slowly and falling as
    // slowly was a jet going over. The wheels' own swells come with each bogie: clack)
    ramp(c.air.frequency, fast ? 2300 : 1100, 0.3); ramp(c.ag.gain, (fast ? 0.42 : 0.07 * close) * k * k, 0.2);
    ramp(c.dg.gain, fast ? 0 : 0.6 * bridge * Math.min(1, 0.3 + k), 0.15);
    // the inverter's whine follows the speed while the motors work, and is gone as the train coasts; each kind its own:
    // the E233's IGBT inverter a rasping tone climbing from low, the E235's SiC one higher and cleaner, the Ginza 1000's
    // permanent-magnet motors quiet, a thin high hum
    const W = kind === 'sic' ? [320, 58, 1.25, 0.8] : kind === 'pmsm' ? [420, 70, 1.33, 0.45] : [180, 46, 1.5, 1];
    const f = W[0] + v * W[1];
    ramp(c.mo.frequency, f, 0.1); ramp(c.m2.frequency, f * W[2], 0.1); ramp(c.mf.frequency, f * 1.6, 0.1);
    ramp(c.mg.gain, (a && !fast ? 0.035 + 0.02 * Math.min(1, v / 8) : fast ? 0.012 * k : 0) * (0.3 + 0.7 * close) * W[3], 0.35);
    // the squeal: on a curve tighter than 300 m, slow (2 to 16 m/s), loudest near the wheels
    const tight = Math.max(0, Math.min(1, (curve - 1 / 300) * 250)), slow = v > 2 && v < 16 ? 1 : 0;
    ramp(c.sg.gain, 0.025 * tight * slow * close, 0.25);
  }
  // A train where you stand (trains.js asks for each of the three nearest, each frame): s = { near, above, v, a, len,
  // pan, fast, at, ear }, near the distance to its nearest car (m), above how far its rail is over your ears (m), len a car's
  // length, at and ear ({ x, y, z }) where its nearest car is and where you hear it from: what the air and what stands
  // between take off it (reach: from SHIBUYA SKY's roof the line passes 230 m below, with the tower between). A train is not a jet, and what tells the ear so is the wheels: a bogie at a time over the rail's joints and
  // a deck's, its two axles a wheelbase apart, a car's two bogies 0.69 of its length apart and the next car's front bogie
  // close behind the last one's rear (ta-tan . . . ta-tan ta-tan . . . ta-tan); the roll swelling with each bogie as it
  // goes by; and overhead on a steel bridge, the bridge struck by every axle, a boom under the clatter. Far off, only the
  // rumble: the air takes the high sound first, and the wheels are lost in it
  // A train is a line of sound 200 m long, and games give a source that long more than one point (Wwise's multi-position
  // emitters, Unreal's spread): heard from its nearest car, through the air, and from whichever of its cars (pts: every
  // third and the last) the air and what stands between leave the most of, four times a second. Its nearest car behind the
  // station from Hachiko, the cars on the open viaduct are heard; from SHIBUYA SKY's roof, none
  const trainRun = [], trainPath = [];
  const trainLevel = d => Math.pow(Math.max(0, 1 - d / 240), 2.2) * (1 + 0.6 * Math.max(0, 1 - d / 30));
  function trainAt(i, s, dt) {
    if (!ctx) return;
    if (!s) { train(i, 0); if (trainRun[i]) trainRun[i].t = 0; return; }
    let near = s.near, k = 1, fc = 20000;
    if (s.at && s.ear) {
      const M = trainPath[i] = trainPath[i] || { t: 0, k: null, fc: 20000 };
      near = Math.hypot(s.at.x - s.ear.x, s.at.y - s.ear.y, s.at.z - s.ear.z);
      if ((M.t -= dt) <= 0 || M.k == null) {
        M.t = 0.25;
        let best = 0, bfc = 20000;
        for (const q of [s.at, ...(s.pts || [])]) { const P = reach(q, s.ear), v = trainLevel(P.d) * P.g; if (v > best) { best = v; bfc = P.fc; } }
        const c0 = trainLevel(near);
        M.k = c0 > 1e-6 ? Math.min(1, best / c0) : 0; M.fc = bfc;
      }
      k = M.k; fc = M.fc;
    }
    const level = trainLevel(near) * k;
    // (under the deck it runs on, s.under: the train is the deck's own sound, its drum and each axle's boom from further
    // off and its wheels' edge all but gone, since the deck is between them and you: weight, not a pass-by)
    const under = !!s.under && (s.above || 0) > 3, pan = s.pan || 0;
    const close = Math.max(0, Math.min(1, (45 - near) / 35)) * (under ? 0.2 : 1);
    const bridge = (s.above || 0) > 3 && near < 30 ? Math.min(1, (30 - near) / 14) : under && near < 70 ? Math.min(0.85, (70 - near) / 30) : 0;
    train(i, level, pan, s.v, s.a || 0, !!s.fast, close, bridge, fc, s.kind, s.curve || 0);
    const R = trainRun[i] = trainRun[i] || { t: 0, k: 0 };
    if (s.fast || s.v < 1.5 || close <= 0) { R.t = 0; return; }
    if ((R.t -= dt) > 0) return;
    const len = s.len || 20, inner = 0.69 * len;
    clack(level * (0.3 + 0.7 * close * close), pan, s.v, bridge, close, fc);
    R.t = (R.k++ % 2 ? len - inner : inner) / s.v;
  }
  // a bogie over a rail joint: its two axles, the second a wheelbase (2.1 m) behind the first. Each is steel on steel:
  // a bright tick, the wheel's body and the knock of the axle; the roll of the bogie swelling past under them; and on a
  // steel deck the deck itself, boomed by each axle and ringing a little
  function clack(level, pan = 0, v = 10, bridge = 0, close = 1, fc = 20000) {
    if (!ctx || muted || level <= 0.004) return;
    // (t: the first axle, after the roll has begun to swell, at now and LEAD: begun 0.12 s before the axle at now, the
    // roll started in the past, part way up its swell, in a single sample)
    const d = out(Math.min(1, level) * 0.3, pan, 1.3, fc, 'rail'), t = ctx.currentTime + LEAD + 0.12, gap = Math.min(0.5, 2.1 / Math.max(2, v)); // (as loud as the wheels were: their rhythm, not their level, is what was missing)
    const nz = (at, type, f, q, vol, a, rel) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + a); g.gain.exponentialRampToValueAtTime(0.0001, at + a + rel); s.connect(fl); fl.connect(g); g.connect(d); s.start(at, Math.random() * 1.5); s.stop(at + a + rel + 0.05); free(s, g); };
    for (const [at, k] of [[t, 1], [t + gap, 0.8]]) {
      nz(at, 'bandpass', 2600, 1.4, 0.3 * k * close, 0.001, 0.012);  // (the tick: wheel on the joint's edge)
      nz(at, 'lowpass', 900, 1.0, 0.85 * k, 0.003, 0.08);            // (the wheel's body)
      tone(d, at, 0.06, 'sine', 160, 75, 0.6 * k, 0.003);             // (the axle's knock)
      if (bridge > 0) { tone(d, at, 0.42, 'sine', 64, 44, 0.9 * k * bridge, 0.004); tone(d, at, 0.28, 'sine', 412, 405, 0.07 * k * bridge, 0.002); tone(d, at, 0.2, 'sine', 683, 676, 0.045 * k * bridge, 0.002); } // (the deck's boom, and its ring)
    }
    nz(t - 0.12, 'bandpass', 1100, 0.8, 0.22 * close, 0.12, 0.45);    // (the bogie's roll swelling past)
  }
  // a struck bar: the note, its octave and a bright partial that dies first (the platform's chimes and melody)
  function bar(dst, at, f, dur, vol) {
    tone(dst, at, dur, 'sine', f, 0, vol, 0.004); tone(dst, at, dur * 0.6, 'sine', f * 2, 0, vol * 0.28, 0.004); tone(dst, at, dur * 0.25, 'triangle', f * 3.01, 0, vol * 0.12, 0.003);
  }
  // before an announcement: four notes rising
  function platformChime(level = 1, pan = 0) {
    if (!ctx || muted || level <= 0) return;
    const d = out(0.11 * Math.min(1, level), pan, 1.8, 20000, 'rail'), t = ctx.currentTime + LEAD;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bar(d, t + i * 0.2, f, 0.9, 0.8));
  }
  // the doors: two notes falling, three times
  function doorChime(level = 1, pan = 0) {
    if (!ctx || muted || level <= 0) return;
    const d = out(0.07 * Math.min(1, level), pan, 2.6, 20000, 'rail'), t = ctx.currentTime + LEAD;
    for (let k = 0; k < 3; k++) { bar(d, t + k * 0.62, 1318.5, 0.3, 0.8); bar(d, t + k * 0.62 + 0.24, 1046.5, 0.4, 0.8); }
  }
  // a departure melody of this game's own (seven seconds, two of them: one for each direction), on struck
  // bars over a soft bass: none of the railway's own melodies, which are their composers'
  const MELODY = [
    [[0, 76], [0.3, 79], [0.6, 84], [0.9, 79], [1.2, 81], [1.5, 84], [1.8, 88], [2.25, 86], [2.7, 84], [3.0, 81], [3.3, 79], [3.6, 76], [3.9, 77], [4.2, 81], [4.5, 79], [4.95, 83], [5.4, 84]],
    [[0, 79], [0.25, 83], [0.5, 86], [0.75, 91], [1.25, 88], [1.75, 86], [2.0, 84], [2.25, 81], [2.5, 84], [3.0, 86], [3.5, 83], [3.75, 79], [4.0, 81], [4.25, 83], [4.5, 86], [5.0, 84], [5.5, 79]],
  ];
  const BASS = [[[0, 48], [1.2, 53], [2.4, 55], [3.6, 53], [4.8, 48]], [[0, 43], [1.0, 48], [2.0, 50], [3.0, 55], [4.0, 50], [5.0, 48]]];
  function melody(level = 1, pan = 0, which = 0) {
    if (!ctx || muted || level <= 0) return;
    const d = out(0.085 * Math.min(1, level), pan, 8.3, 20000, 'rail'), t = ctx.currentTime + LEAD, hz = n => 440 * Math.pow(2, (n - 69) / 12), w = which ? 1 : 0;
    for (const [at, n] of MELODY[w]) bar(d, t + at, hz(n), 1.1, 0.75);
    for (const [at, n] of BASS[w]) tone(d, t + at, 1.3, 'triangle', hz(n), 0, 0.5, 0.02);
    bar(d, t + 5.9, hz(MELODY[w][MELODY[w].length - 1][1] + (w ? 5 : 0)), 2.2, 0.7);
  }
  // ------------------------------------------------------------ the Stop: the street's own sound braked like tape
  // The world's bus is kept, the last five seconds of it, in a ring. When time is held the street is played back from
  // that ring at a speed falling as the story's clock does (st.k from 1 to 0 over 0.95 s, the world's time k², so the
  // tape's speed k²: its pitch and its rate fall together), darkening as it slows (two one-pole low-passes closing from
  // 11 kHz to 150 Hz). Under it, as it slows, grains of the moment it stopped (Hann-like windows 80 to 300 ms long, at
  // the pitch, a fifth, an octave and a twelfth over, high-passed) rise into a shimmer, made of nothing but the
  // last sound the street made, that dies away once the tape has stopped. Let go, the tape spins up again from where it stopped (k from 0 to 1 over 0.6 s) and
  // crosses into the live street in a quarter of a second. Its only control is the k-rate parameter `held`, set at a
  // time, so an offline render (tools/sound_render.js) brakes exactly where a live one does.
  function tapeWorklet() {
    const BRAKE = 0.95, SPIN = 0.6, XF = 0.25, N = 1 << 18, M = N - 1, RATES = [1, 1.5, 2, 2, 3], SH = 0.35, FADE = 0.8;
    class Tape extends AudioWorkletProcessor {
      static get parameterDescriptors() { return [{ name: 'held', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' }]; }
      constructor() {
        super();
        this.L = new Float32Array(N); this.R = new Float32Array(N);
        this.w = 0; this.r = 0; this.mode = 0; this.t = 0; this.sd = 1; this.lp = [0, 0, 0, 0]; this.hp = [0, 0, 0, 0]; this.seed = 7;
        this.g = []; for (let i = 0; i < 7; i++) this.g.push({ n: 0, len: 1, p: 0, rate: 1, pl: 0.7, pr: 0.7, wait: i * 1700 });
      }
      rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
      process(inputs, outputs, params) {
        const inp = inputs[0] || [], o = outputs[0], oL = o[0], oR = o[1] || o[0], n = oL.length, sr = sampleRate;
        const iL = inp[0], iR = inp[1] || inp[0], held = params.held[0] > 0.5, BL = this.L, BR = this.R, lp = this.lp, hp = this.hp;
        // (held while spinning up, or let go mid-brake: from the speed it had)
        if (held && (this.mode === 0 || this.mode === 3)) { this.t = this.mode === 3 ? (1 - Math.min(1, this.t / SPIN)) * BRAKE : 0; if (this.mode === 0) this.r = this.w; this.mode = 1; this.sd = 1; }
        if (!held && (this.mode === 1 || this.mode === 2)) { this.t = this.mode === 1 ? (1 - this.t / BRAKE) * SPIN : 0; this.mode = 3; }
        if (this.mode === 0) {
          for (let i = 0; i < n; i++) { const xl = iL ? iL[i] : 0, xr = iR ? iR[i] : 0; BL[this.w & M] = xl; BR[this.w & M] = xr; this.w++; oL[i] = xl; if (oR !== oL) oR[i] = xr; }
          return true;
        }
        const k0 = this.mode === 1 ? Math.max(0, 1 - this.t / BRAKE) : this.mode === 3 ? Math.min(1, this.t / SPIN) : 0;
        const a = 1 - Math.exp(-2 * Math.PI * (150 + 11000 * k0 * k0) / sr), ah = Math.exp(-2 * Math.PI * 900 / sr);
        const read = (B, p) => { const i = Math.floor(p), f = p - i; return B[i & M] * (1 - f) + B[(i + 1) & M] * f; };
        for (let i = 0; i < n; i++) {
          const xl = iL ? iL[i] : 0, xr = iR ? iR[i] : 0;
          if (this.mode !== 2) { BL[this.w & M] = xl; BR[this.w & M] = xr; this.w++; }
          const k = this.mode === 1 ? Math.max(0, 1 - this.t / BRAKE) : this.mode === 3 ? Math.min(1, this.t / SPIN) : 0;
          let tl = 0, tr = 0;
          if (k > 0) { this.r += k * k; tl = read(BL, this.r); tr = read(BR, this.r); }
          lp[0] += a * (tl - lp[0]); lp[1] += a * (lp[0] - lp[1]); lp[2] += a * (tr - lp[2]); lp[3] += a * (lp[2] - lp[3]);
          const gk = Math.sqrt(k);
          let L = lp[1] * gk, R = lp[3] * gk;
          // the shimmer: grains of the ring round where the tape is (where it stopped, once it has)
          // (held, it dies away, 29 dB down in 2.7 s and gone in 5.5: an afterimage of the street, not a bed under the Stop;
          // spun up, from what was left of it)
          if (this.mode === 2) this.sd = Math.exp(-this.t / FADE);
          const s = (this.mode === 3 ? (1 - k) * (1 - k) : 1 - k) * this.sd;
          if (s > 0.001) {
            let gl = 0, gr = 0;
            for (const g of this.g) {
              if (g.n <= 0) {
                if (g.wait-- > 0) continue;
                g.len = Math.floor((0.08 + 0.22 * this.rnd()) * sr); g.n = g.len; g.rate = RATES[Math.floor(this.rnd() * RATES.length)] * (1 + (this.rnd() - 0.5) * 0.008);
                g.p = Math.min(this.r - (0.08 + 0.4 * this.rnd()) * sr, this.w - 2 - g.len * g.rate);
                const pan = this.rnd(); g.pl = Math.sqrt(1 - pan); g.pr = Math.sqrt(pan); g.wait = Math.floor(this.rnd() * g.len * 0.6);
              }
              const x = 1 - g.n / g.len, e = 16 * x * x * (1 - x) * (1 - x), v = (read(BL, g.p) + read(BR, g.p)) * 0.5 * e;
              gl += v * g.pl; gr += v * g.pr; g.p += g.rate; g.n--;
            }
            // (high-passed: the air of it, not its weight)
            hp[0] = ah * (hp[0] + gl - hp[1]); hp[1] = gl; hp[2] = ah * (hp[2] + gr - hp[3]); hp[3] = gr;
            L += hp[0] * s * SH; R += hp[2] * s * SH;
          }
          // spun up: across into the live street
          if (this.mode === 3 && this.t > SPIN) { const x = Math.min(1, (this.t - SPIN) / XF); L = L * (1 - x) + xl * x; R = R * (1 - x) + xr * x; if (x >= 1) this.mode = 0; }
          oL[i] = L; if (oR !== oL) oR[i] = R;
          this.t += 1 / sr;
          if (this.mode === 1 && this.t >= BRAKE) { this.mode = 2; this.t = 0; }
        }
        return true;
      }
    }
    registerProcessor('oe-tape', Tape);
  }
  // ------------------------------------------------------------ the tape on a touch screen: a deck of the browser's own nodes
  // An AudioWorklet takes the whole of a context's rendering onto its own thread, and that thread is not a real-time one
  // (Chromium's design notes; WebKit renders the same way): on a phone, under a page that is loading the map or
  // compiling its shaders, it misses blocks, and a missed block is a click. iOS has also, more than once, left a whole
  // context distorted, at full level, once a worklet was added to it (WebKit bugs 251091, 274507). The owner heard the
  // phone "as if it were broken" from the opening on, on iOS 27. So a touch screen brakes the street without one: the
  // street is read through a delay whose length grows as the tape slows, and a line read through a growing delay is
  // heard at the speed 1 - d'(t), pitch and rate falling together as the worklet's do; the same speed k², the same
  // low-pass closing from 11 kHz to 150 Hz (a biquad of Q 0.5, the worklet's two one-pole sections), the same gain √k.
  // The brake over 0.95 s from k = 1 lengthens the delay by 2/3 of that; held, the tape is silent; let go, it spins up
  // over 0.6 s from where it was (a third of 0.6 s more delay) and crosses into the live street in a quarter of a second,
  // when the delay goes back to nothing. What the deck has not got is the worklet's shimmer of grains of the last
  // moment: a phone hears the held street as the room's tail, the story's choir and its glass.
  function deckOf() {
    const BRAKE = 0.95, SPIN = 0.6, XF = 0.25, MAXD = 4;
    const input = ctx.createGain(), dry = ctx.createGain(), dl = ctx.createDelay(MAXD), lp = ctx.createBiquadFilter(), wet = ctx.createGain(), output = ctx.createGain();
    lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = 11150; wet.gain.value = 0; dl.delayTime.value = 0;
    input.connect(dry); dry.connect(output); input.connect(dl); dl.connect(lp); lp.connect(wet); wet.connect(output);
    // a phase: 'live', 'brake' or 'spin' from t0, with the speed k0 and the delay d0 it began at (held is a brake that
    // has run out; a spin's end crosses into the live street)
    let ph = { kind: 'live', t0: 0, k0: 1, d0: 0 };
    const cube = x => x * x * x, run = (kind, k0) => (kind === 'brake' ? k0 * BRAKE : (1 - k0) * SPIN);
    // where the deck is at time t: the speed k, the delay d, the tape's gain w and the live street's y
    function at(t) {
      const s = Math.max(0, t - ph.t0), r = run(ph.kind, ph.k0), sr = Math.min(s, r);
      if (ph.kind === 'brake') {
        const k = Math.max(0, ph.k0 - sr / BRAKE);
        return { k, d: Math.min(MAXD - 0.1, ph.d0 + sr - BRAKE / 3 * (cube(ph.k0) - cube(k))), w: Math.sqrt(k), y: 0 };
      }
      if (ph.kind === 'spin' && s < r + XF + 0.02) {
        const k = Math.min(1, ph.k0 + sr / SPIN), d = Math.min(MAXD - 0.1, ph.d0 + sr - SPIN / 3 * (cube(k) - cube(ph.k0))), x = Math.max(0, (s - r) / XF);
        return { k, d, w: Math.sqrt(k) * (1 - Math.min(1, x)), y: Math.min(1, x), crossing: s > r };
      }
      return { k: 1, d: 0, w: 0, y: 1, live: true };
    }
    const params = [dl.delayTime, lp.frequency, wet.gain, dry.gain];
    // lay a phase on the params from time t, from where the deck is then (q): the delay, the low-pass and the tape's
    // gain in straight segments, the live street crossed out of over the first (both read the same street there)
    function lay(kind, t, k0, d0, q) {
      for (const p of params) { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else p.cancelScheduledValues(t); }
      ph = { kind, t0: t, k0, d0 };
      const T = run(kind, k0), n = Math.max(2, Math.ceil(24 * T / BRAKE));
      dl.delayTime.setValueAtTime(d0, t); lp.frequency.setValueAtTime(150 + 11000 * k0 * k0, t); wet.gain.setValueAtTime(q.w, t); dry.gain.setValueAtTime(q.y, t);
      dry.gain.linearRampToValueAtTime(0, t + T / n);
      for (let i = 1; i <= n; i++) {
        const u = t + T * i / n, z = at(u);
        dl.delayTime.linearRampToValueAtTime(z.d, u); lp.frequency.linearRampToValueAtTime(150 + 11000 * z.k * z.k, u); wet.gain.linearRampToValueAtTime(Math.sqrt(z.k), u);
      }
      if (kind === 'spin') { // spun up: across into the live street, and the delay back to nothing once it is not heard
        const e = t + T;
        wet.gain.linearRampToValueAtTime(0, e + XF); dry.gain.setValueAtTime(0, e); dry.gain.linearRampToValueAtTime(1, e + XF);
        dl.delayTime.setValueAtTime(at(e).d, e + XF); dl.delayTime.setValueAtTime(0, e + XF + 0.02);
      }
    }
    function set(on) {
      const t = ctx.currentTime + LEAD, q = at(t);
      // held: from the live street, or from a spin up (from its speed; crossing into the street, from the full speed)
      if (on) { if (ph.kind !== 'brake') lay('brake', t, q.live || q.crossing ? 1 : q.k, q.live ? 0 : q.d, q); }
      else if (ph.kind === 'brake') lay('spin', t, q.k, q.d, q);
    }
    return { input, output, set };
  }
  // the Stop (story.js): the street brakes to a held shimmer, and spins up again (the tape, above; the deck on a touch
  // screen; without either the street's sound only falls away and comes back)
  let stopped = false; // (time held: step() and the afterimage's voice read it)
  function hush(on) {
    stopped = !!on;
    if (!on) ghost(null);
    if (!ctx) return;
    if (deck) deck.set(on);
    else if (tape) { tape.parameters.get('held').setValueAtTime(on ? 1 : 0, ctx.currentTime); if (!on) ramp(master.gain, 1, 0.1); } // (a hush from before the tape was loaded let go)
    else ramp(master.gain, on ? 0.16 : 1, on ? 0.25 : 1.2);
  }
  // ------------------------------------------------------------ a room for each place
  // Convolution with impulse responses made here (exponentially decaying noise that darkens as it decays, after a few
  // discrete early reflections at the distances of the walls that make them): the crossing's tall faces and open sky,
  // the concrete under the viaduct, a lobby or a lift, the open deck 230 m up. place(kind) crossfades to a new
  // convolver in 0.3 s (game.js says which, from where the player is). Each response is scaled to an energy of one (the
  // convolver's own normalising is off), so `wet` is the room's level against the dry sound: the open street's 15 dB
  // under it, the viaduct's 9.
  const PLACES = {
    open: { rt: 1.5, wet: 0.18, pre: 0.012, dark: 2600, er: [[0.031, 0.5], [0.047, -0.35], [0.083, 0.3], [0.121, -0.22], [0.19, 0.15]] },
    viaduct: { rt: 1.9, wet: 0.35, pre: 0.004, dark: 1800, er: [[0.009, 0.7], [0.014, -0.6], [0.021, 0.5], [0.028, -0.45], [0.036, 0.4], [0.045, -0.3]] },
    inside: { rt: 0.7, wet: 0.25, pre: 0.003, dark: 4000, er: [[0.006, 0.6], [0.011, -0.5], [0.017, 0.4], [0.024, -0.3]] },
    roof: { rt: 0.4, wet: 0.05, pre: 0.02, dark: 6000, er: [[0.06, 0.2]] },
    // a lane of bars two metres wide (secrets.js, Nonbei Yokocho): the two fronts give back a step at 5.5 ms and again
    // and again, a flutter, and the open sky over it lets the rest go (docs/SECRETS.md)
    lane: { rt: 0.55, wet: 0.3, pre: 0.002, dark: 3500, er: [[0.0055, 0.55], [0.011, -0.42], [0.0165, 0.33], [0.022, -0.25], [0.0275, 0.19], [0.033, -0.14]] },
    // the river's head between its walls, five metres down, and the culvert's mouth under you: concrete that rings low
    // and long (the channel 8 m wide, 23 ms across and back; the box going on into the dark)
    culvert: { rt: 2.4, wet: 0.32, pre: 0.006, dark: 1400, er: [[0.023, 0.55], [0.046, -0.4], [0.069, 0.32], [0.092, -0.24], [0.14, 0.18]] },
  };
  let irs = {}, placeNow = null;
  const verbs = [];
  // the responses' noise from a fixed seed for each room and channel (mulberry32, public domain): every page hears the
  // same room, the one tools/reverb_check.js measured, and not a new draw of it at each load (a draw now and then put
  // the inside's low band past the check's tolerance of the whole convolution)
  const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function impulse(kind, c0 = ctx) {
    if (c0 === ctx && irs[kind]) return irs[kind];
    const P = PLACES[kind], sr = c0.sampleRate, n = Math.floor(sr * (P.pre + P.rt * 1.1)), b = c0.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c), rnd = seeded(Object.keys(PLACES).indexOf(kind) * 7919 + c * 104729 + 1);
      let lp = 0;
      for (let i = Math.floor(P.pre * sr); i < n; i++) {
        const t = i / sr - P.pre, fc = P.dark + (14000 - P.dark) * Math.exp(-6 * t / P.rt);
        lp += (1 - Math.exp(-2 * Math.PI * fc / sr)) * (rnd() * 2 - 1 - lp);
        d[i] = lp * Math.pow(10, -3 * t / P.rt) * Math.min(1, t / 0.01);
      }
      for (const [at, g] of P.er) { const i = Math.floor((P.pre + at * (c ? 1.07 : 1)) * sr); if (i < n) d[i] += g * 0.6; }
    }
    let e = 0; for (let c = 0; c < 2; c++) for (const v of b.getChannelData(c)) e += v * v;
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), k = 1 / Math.sqrt(e / 2); for (let i = 0; i < n; i++) d[i] *= k; }
    if (c0 === ctx) irs[kind] = b;
    return b;
  }
  function place(kind) {
    if (!ctx || kind === placeNow || !PLACES[kind]) return;
    placeNow = kind;
    if (shed >= 1) { for (const v of verbs.splice(0)) letGo(v); return; } // (the room is let go of while the phone cannot keep up)
    const t = ctx.currentTime, cv = reverb(impulse(kind)), g = ctx.createGain();
    g.gain.value = 0; verbIn.connect(cv.input); cv.output.connect(g); g.connect(duck);
    g.gain.setTargetAtTime(PLACES[kind].wet, t, 0.1);
    for (const v of verbs.splice(0)) letGo(v);
    verbs.push({ cv, g });
  }
  function letGo(v) {
    if (ctx) v.g.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
    setTimeout(() => { try { verbIn.disconnect(v.cv.input); v.cv.dispose(); v.g.disconnect(); } catch (e) { /* already gone */ } }, 1500);
  }
  // The level changes: a step down when three clicks were counted in twenty seconds (and at least eight since the last
  // step), a step up after ninety seconds without one. The room comes back as the place the page last asked for.
  function shedTo(n) {
    if (SHED_SET || n === shed || n < 0 || n > 3 || !ctx) return;
    const was = shed, kind = placeNow;
    shed = n; shedMax = Math.max(shedMax, n); shedAt = performance.now() / 1000;
    if (was === 0 && n >= 1) { for (const v of verbs.splice(0)) letGo(v); }
    else if (was >= 1 && n === 0 && kind) { placeNow = null; place(kind); }
  }
  function shedWatch(w) {
    if (!SHED_ON || SHED_SET) return;
    shedSec[shed] += 0.1;
    shedHit = shedHit.filter(t => w - t < 20);
    if (shedHit.length >= 3 && shed < 3 && w - shedAt > 8) { shedTo(shed + 1); shedHit = []; }
    else if (shed > 0 && !shedHit.length && w - shedAt > 90) shedTo(shed - 1);
  }
  // ------------------------------------------------------------ every sound made on the audio thread (docs/SOUND.md)
  // On a phone a context has one thread that is given real time: iOS plays Web Audio in blocks of 128 frames (2.7 ms at
  // 48 kHz; WebKit's MediaSessionManagerCocoa asks for one render quantum), and a block not ready in time is a click, a
  // run of them a phone that sounds broken. Anything the sound waits on from another thread is starved by a busy page
  // (the opening over the crowd, the flight): the tape's AudioWorklet was one (the deck, above); a long reverb is the
  // other. WebKit convolves the first 12,288 frames of an impulse response on the audio thread and the rest on a
  // background thread of default priority (ReverbConvolver.cpp, RealtimeFrameLimit; "would be better to up the thread
  // priority here"), whose part of the tail then comes late. Cutting the response into pieces short enough for the audio
  // thread is exact but costs it a pair of FFTs per 1,024 frames for every 1,024 frames of response: the rooms, the
  // story's hall and the score's room together would take most of a phone's core. So on a touch screen a reverb is a
  // hybrid, as Moorer's paper proposed (1979, the impulse responses' own source): its first quarter of a second
  // convolved as it is (the room's early reflections, which are its character, on the audio thread at the cost they had),
  // and the rest made by feedback combs on the audio thread (Schroeder, 1962; Moorer's low-passed combs): six a side, each
  // a delay of 67 to 132 ms feeding back into itself, losing what the response loses in that time, through a high shelf
  // for what it loses faster above 3 kHz; fed with the response's own last tenth of a second and set to the level of its
  // own tail (tailOf). Its cost does not grow with the tail. (Its delays do not sway, as Dattorro's do: a delay read
  // between samples dulls the tail a little on every pass, and the hall's goes round fifty times.) Each loop has one delay of its own: loops that
  // share delays (a feedback delay network's matrix) were tried and run away in both Chromium and WebKit, which add a
  // render quantum to some edges of interlocking loops and not to others (tools/reverb_check.js). With a mouse the whole
  // response is convolved, as before (?verb=hybrid or ?verb=whole picks one, for the tools).
  const RT_FRAMES = 12288, HEAD = 0.25, SEED = 0.1, SHELF = 3000, Q128 = 128;
  const COMBS = [[0.0673, 0.0791, 0.0899, 0.1013, 0.1137, 0.1279], [0.0719, 0.0833, 0.0947, 0.1071, 0.1193, 0.1319]];
  const VERB = (/[?&]verb=(hybrid|whole)\b/.exec(location.search) || [])[1] || (TOUCH ? 'hybrid' : 'whole');
  const hann = x => Math.sin(Math.PI * x) ** 2;
  // a reverb from an impulse response: { input, output }. scale: what the browser's own normalising would multiply the
  // response by (normScale), since no piece of it is normalised by the browser
  function reverb(ir, scale = 1, c0 = ctx, how = VERB) {
    const sr = ir.sampleRate, nc = ir.numberOfChannels, len = ir.length, input = c0.createGain(), output = c0.createGain();
    const S = Math.min(Math.round(HEAD * sr), RT_FRAMES);
    const piece = (a, b, w) => {
      const n = b - a, buf = c0.createBuffer(nc, n, sr);
      for (let c = 0; c < nc; c++) { const x = ir.getChannelData(c), d = buf.getChannelData(c); for (let i = 0; i < n; i++) d[i] = x[a + i] * scale * (w ? w((i + 0.5) / n) : 1); }
      const cv = c0.createConvolver(); cv.normalize = false; cv.buffer = buf; return cv;
    };
    if (how !== 'hybrid' || len <= S) { const cv = piece(0, len); input.connect(cv); cv.connect(output); return { input, output, how: 'whole', frames: len, dispose: () => input.disconnect() }; }
    const t = tailOf(ir, scale, S), fade = x => (x > 1 - 64 / S ? (1 - x) * S / 64 : 1);
    // (a response 30 dB down by the end of its head, the roof's: its head alone, the last 64 frames faded)
    const head = piece(0, S, t.none ? fade : null); input.connect(head); head.connect(output);
    if (t.none) return { input, output, how: 'head', frames: S, tail: t, dispose: () => input.disconnect() };
    const seed = piece(S - t.W, S, hann), pre = c0.createDelay(HEAD);
    pre.delayTime.value = t.P / sr; pre.channelCount = 2; pre.channelCountMode = 'explicit';
    const split = c0.createChannelSplitter(2), merge = c0.createChannelMerger(2), out = c0.createGain();
    input.connect(seed); seed.connect(pre); pre.connect(split); merge.connect(out); out.gain.value = t.gain; out.connect(output);
    const loops = [];
    for (let side = 0; side < 2; side++) {
      const flip = c0.createGain(); flip.gain.value = -1; split.connect(flip, nc > 1 ? side : 0); // (every other comb fed the seed upside down: they sum flatter)
      t.C[side].forEach((q, k) => {
        const d = c0.createDelay(0.2); d.delayTime.value = q.D / sr; d.channelCount = 1; d.channelCountMode = 'explicit';
        let o = d;
        if (q.H < -0.05) { const f = c0.createBiquadFilter(); f.type = 'highshelf'; f.frequency.value = SHELF; f.gain.value = q.H; d.connect(f); o = f; }
        const g = c0.createGain(); g.gain.value = q.g; o.connect(g); g.connect(d); loops.push(g);
        if (k % 2) flip.connect(d); else split.connect(d, nc > 1 ? side : 0);
        d.connect(merge, 0, side);
      });
    }
    // (taken down when it is let go: its loops opened, since a loop of nodes left connected to itself is never freed where
    // nodes are counted by reference, as WebKit's are)
    const dispose = () => { for (const n of loops) n.disconnect(); input.disconnect(); };
    return { input, output, how: 'hybrid', frames: S, tail: t, dispose };
  }
  // the biquads as the Web Audio spec has them (the Audio EQ Cookbook): a high shelf (gain in dB, slope 1), or a
  // low-pass or high-pass of quality q
  function biq(type, f, q, gain, sr) {
    const w = 2 * Math.PI * f / sr, cs = Math.cos(w), sn = Math.sin(w);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'highshelf') {
      const A = Math.pow(10, gain / 40), al = sn / 2 * Math.SQRT2, k = 2 * Math.sqrt(A) * al;
      b0 = A * ((A + 1) + (A - 1) * cs + k); b1 = -2 * A * ((A - 1) + (A + 1) * cs); b2 = A * ((A + 1) + (A - 1) * cs - k);
      a0 = (A + 1) - (A - 1) * cs + k; a1 = 2 * ((A - 1) - (A + 1) * cs); a2 = (A + 1) - (A - 1) * cs - k;
    } else if (type === 'lowpass') { const al = sn / (2 * q); b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    else { const al = sn / (2 * q); b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; }
    const B0 = b0 / a0, B1 = b1 / a0, B2 = b2 / a0, A1 = a1 / a0, A2 = a2 / a0;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    return v => { const y = B0 * v + B1 * x1 + B2 * x2 - A1 * y1 - A2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; };
  }
  // the same biquads' coefficients, for a loop that runs them inline: [b0, b1, b2, a1, a2] over a0
  function coef(type, f, q, gain, sr) {
    const w = 2 * Math.PI * f / sr, cs = Math.cos(w), sn = Math.sin(w), A = Math.pow(10, gain / 40), al = sn / 2 * Math.SQRT2, k = 2 * Math.sqrt(A) * al;
    const a0 = (A + 1) - (A - 1) * cs + k;
    return [A * ((A + 1) + (A - 1) * cs + k) / a0, -2 * A * ((A - 1) + (A + 1) * cs) / a0, A * ((A + 1) + (A - 1) * cs - k) / a0, 2 * ((A - 1) - (A + 1) * cs) / a0, ((A + 1) - (A - 1) * cs - k) / a0];
  }
  // the tail fitted to the response after its head: how fast it decays below 1 kHz and above 3 kHz (a line through the
  // first 30 dB of each band's energy decay curve, Schroeder's backward integral: the rooms' responses darken as they
  // die, so their low end lasts longer than their whole), and the combs' level, found by running the combs themselves
  // here, sample by sample, and matching their energy to the response's (once for each response).
  // A loop of one delay in Web Audio goes round in its delay and one render quantum more (Chromium and WebKit both)
  const fits = new WeakMap();
  function tailOf(ir, scale, S) {
    const k = fits.get(ir);
    if (k && k.scale === scale && k.S === S) return k;
    const sr = ir.sampleRate, nc = ir.numberOfChannels, len = ir.length;
    // (the three bands' energies after the head in one pass over the response, in blocks of 32 frames)
    const B = Math.ceil((len - S) / 32), eb = [new Float64Array(B + 1), new Float64Array(B + 1), new Float64Array(B + 1)];
    const pass = (type, f) => { const w = 2 * Math.PI * f / sr, cs = Math.cos(w), al = Math.sin(w) * Math.SQRT1_2, a0 = 1 + al, k = type === 'lowpass' ? (1 - cs) / 2 : (1 + cs) / 2; return [k / a0, (type === 'lowpass' ? 1 - cs : -(1 + cs)) / a0, k / a0, -2 * cs / a0, (1 - al) / a0]; };
    const [l0, l1, l2, la1, la2] = pass('lowpass', 1000), [h0, h1, h2, ha1, ha2] = pass('highpass', SHELF);
    for (let c = 0; c < nc; c++) {
      const x = ir.getChannelData(c), e0 = eb[0], e1 = eb[1], e2 = eb[2];
      let lx1 = 0, lx2 = 0, ly1 = 0, ly2 = 0, hx1 = 0, hx2 = 0, hy1 = 0, hy2 = 0;
      for (let i = 0; i < len; i++) {
        const v = x[i] * scale, l = l0 * v + l1 * lx1 + l2 * lx2 - la1 * ly1 - la2 * ly2, h = h0 * v + h1 * hx1 + h2 * hx2 - ha1 * hy1 - ha2 * hy2;
        lx2 = lx1; lx1 = v; ly2 = ly1; ly1 = l; hx2 = hx1; hx1 = v; hy2 = hy1; hy1 = h;
        if (i >= S) { const b = (i - S) >> 5; e0[b] += v * v; e1[b] += l * l; e2[b] += h * h; }
      }
    }
    const decay = band => {
      const e = eb[band === 'low' ? 1 : band === 'high' ? 2 : 0];
      for (let i = e.length - 2; i >= 0; i--) e[i] += e[i + 1];
      let n = 0, st = 0, sd = 0, stt = 0, std = 0;
      for (let i = 0; i < e.length - 1 && e[0] > 0; i++) { const db = 10 * Math.log10(e[i] / e[0] + 1e-30); if (db < -30) break; const t = i * 32 / sr; n++; st += t; sd += db; stt += t * t; std += t * db; }
      const slope = n > 2 ? (n * std - st * sd) / (n * stt - st * st) : -60;
      return { rt: slope < 0 ? -60 / slope : 1, e: e[0] };
    };
    let total = 0;
    for (let c = 0; c < nc; c++) for (const v of ir.getChannelData(c)) total += v * v * scale * scale;
    const all = decay(), low = decay('low'), hi = decay('high'), rt = Math.max(0.1, low.rt), perS = -60 * Math.max(0, 1 / Math.max(0.05, hi.rt) - 1 / rt);
    const W = Math.round(SEED * sr), P = Math.max(0, S - Math.round(W / 2) - Math.round(COMBS[0][0] * sr));
    const C = COMBS.map(side => side.map(d => { const D = Math.round(d * sr), L = D + Q128; return { D, L, g: Math.pow(10, -3 * L / sr / rt), H: Math.max(-6, perS * L / sr) }; }));
    // the combs run here, fed with the seed at P, for the energy they put out after the head: each side's six together,
    // exactly, for three turns of the longest (while the seed's copies in them still overlap); then each comb alone for
    // six turns more, and the rest as the series its turns are falling by (the shelf takes the high end first, so only
    // its own turns say how fast)
    let E = 0;
    for (let side = 0; side < 2; side++) {
      const x = ir.getChannelData(Math.min(side, nc - 1)), seed = new Float64Array(W);
      for (let i = 0; i < W; i++) seed[i] = x[S - W + i] * scale * hann((i + 0.5) / W);
      const T = P + Math.max(...C[side].map(q => q.D)) + W + 3 * Math.max(...C[side].map(q => q.L)), sum = new Float64Array(T);
      C[side].forEach((q, k) => {
        const L = q.L, g = q.g, ring = new Float64Array(L), cf = q.H < -0.05 ? coef('highshelf', SHELF, 0, q.H, sr) : [1, 0, 0, 0, 0], sg = k % 2 ? -1 : 1, j0 = P + q.D;
        const [b0, b1, b2, a1, a2] = cf;
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0, n = 0, w = 0;
        // (the delay's output o: the seed, and what went round; the shelf's output y is what goes round again)
        for (; n < T; n++, w = w + 1 === L ? 0 : w + 1) {
          const j = n - j0, o = (j >= 0 && j < W ? sg * seed[j] : 0) + g * ring[w], y = b0 * o + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
          x2 = x1; x1 = o; y2 = y1; y1 = y; ring[w] = y; sum[n] += o;
        }
        let last = 0, ratio = 0;
        for (let turn = 0; turn < 6; turn++) {
          let e = 0;
          for (let i = 0; i < L; i++, w = w + 1 === L ? 0 : w + 1) { const o = g * ring[w], y = b0 * o + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = o; y2 = y1; y1 = y; ring[w] = y; e += o * o; }
          E += e;
          if (last > 0) ratio = Math.min(0.999, e / last);
          last = e;
        }
        E += last * ratio / (1 - ratio); // (the turns after: each the last's share of the one before)
      });
      for (let n = S; n < T; n++) E += sum[n] * sum[n];
    }
    const fit = { scale, S, W, P, C, rt, rtHi: hi.rt, gain: E > 0 ? Math.sqrt(all.e / E) : 0, energy: all.e, none: all.e < total * 1e-3 };
    fits.set(ir, fit);
    return fit;
  }
  // the scale a ConvolverNode's normalize applies (WebKit's and Chromium's Reverb.cpp, calculateNormalizationScale): one
  // over the response's RMS, calibrated by -58 dB, at 44.1 kHz
  function normScale(ir) {
    let p = 0;
    for (let c = 0; c < ir.numberOfChannels; c++) for (const v of ir.getChannelData(c)) p += v * v;
    const power = Math.max(0.000125, Math.sqrt(p / (ir.numberOfChannels * ir.length)) || 0);
    return Math.fround(Math.fround(1 / power) * Math.pow(10, -58 * 0.05) * 44100 / ir.sampleRate) * (ir.numberOfChannels === 4 ? 0.5 : 1);
  }
  // under a line of dialogue (and the preface's type) the street and the score step back 8 dB, and come up again half a
  // second after it (5 dB left the type's ticks under the score in their own band: tools/sound_rec.js)
  function duckFor(sec = 0.4) {
    if (!duck) return;
    const g = duck.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(0.4, t, 0.025); g.setTargetAtTime(1, t + sec, 0.45);
  }
  // the Sound switch: off, the context is suspended (nothing is computed on a phone that is not heard)
  function setMuted(m) {
    if (!m && muted) guardAgain(); // (the Sound switch turned on: the street asked again, whatever the guard decided)
    muted = m; tuneSync();
    if (main) ramp(main.gain, m ? 0 : 0.55, 0.05); if (sbus) ramp(sbus.gain, m ? 0 : 0.5, 0.05);
    if (m) held(false); if (m && window.speechSynthesis) window.speechSynthesis.cancel();
    const c = ctx;
    if (c && c.suspend) { if (m) setTimeout(() => { if (muted && ctx === c) c.suspend(); }, 150); else if (!holdOn) c.resume(); }
    else if (!c && !m && want) start(); // (sound turned on in a touch, where it was waiting for one)
  }
  // ------------------------------------------------------------ how the audio thread keeps time (telemetry.js)
  // A browser says nothing of the blocks its audio thread missed. Ten times a second, while the sound runs and the page
  // is seen, two clocks are read against the wall's:
  // - the context's own (currentTime), which moves only as blocks are made: while the thread is held up it falls behind
  //   the wall, and when it catches up it jumps. health() gives the most it rose over its least, the two clocks' drift
  //   (parts per million) taken out (snd_late, ms), how many readings were 25 ms or more behind (snd_stall) and where the
  //   worst was (snd_at: the opening's shot or the story's beat);
  // - the output's (getOutputTimestamp: the frame at the speaker and when it is heard there). WebKit's own clock counts the
  //   frames the page's thread has made, not the ones heard, so a block made too late for the output leaves currentTime as
  //   it was; the output plays it late, and everything after it with it ("underruns in the WebContent process's audio
  //   thread lead to extra latency", WebKit bug 293296). The gap between the output's clock and the wall's steps up and
  //   stays: each step of 2 ms or more is a click, a run of them a crackle. snd_xrun counts them, snd_gap is their ms in
  //   all, snd_xat where most were;
  // and snd_off, the seconds the context was not running while sound was wanted and the page seen (iOS leaves it
  // 'interrupted' after a call or another app's sound), snd_mute when the Sound switch is off.
  // A reading from the last second before the page is hidden or the context stops is dropped: iOS stops the sound as you
  // leave the page before it says the page is hidden, and the clock that had stopped read as a stall (the owner's
  // iPhone, 19 November 2026: 58, 158 and 258 ms behind in the three readings before it was hidden, "snd_late 258").
  let hs = [], hRun = null, hLate = 0, hStall = 0, hAt = '', hOff = 0, oBase = null, o3 = [], xr = [], hXr = [];
  const XRUN = 0.002, DROP = 1.0;
  function spotNow() { // where the player is, as telemetry.js names it: the opening's shot, the story's frame and beat
    try {
      const g = window.__game; if (!g) return '';
      const o = g.overture && g.overture();
      if (o && o.active) { const s = o.shots.find(q => o.t >= q.t0 && o.t < q.t0 + q.dur); return `opening ${s ? s.id : ''}`; }
      const S = g.story && g.story.state;
      if (S && S.phase && S.phase !== 'idle' && S.phase !== 'dressed') return S.phase === 'done' ? 'the last card' : `frame ${S.fi + 1}: ${S.phase}${S.beat ? ` ${S.beat}` : ''}`.slice(0, 40);
      const t = document.getElementById('g-title');
      return t && !t.hidden ? 'title screen' : '';
    } catch (e) { return ''; }
  }
  function healthPoll() {
    if (!ctx) return;
    if (!muted && !document.hidden && !holdOn && !gaveUp && ctx.state !== 'running' && ctx.state !== 'closed') hOff += 0.1;
    if (!document.hidden && !muted) guardTick();
    if (ctx.state !== 'running' || document.hidden || muted) { healthClose(true); return; }
    const w = performance.now() / 1000, sp = spotNow();
    hs.push([w, w - ctx.currentTime, sp]);
    const ot = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null;
    if (ot && ot.performanceTime > 0 && ot.contextTime > 0) {
      // (the median of the last three readings: a step stays, a reading's jitter does not)
      o3.push(ot.performanceTime / 1000 - ot.contextTime); if (o3.length > 3) o3.shift();
      const ol = o3.length < 3 ? null : o3.slice().sort((a, b) => a - b)[1];
      if (ol === null) { /* not three readings yet */ } else if (oBase === null || ol < oBase) oBase = ol;
      else if (ol - oBase >= XRUN) { xr.push([w, ol - oBase, sp]); shedHit.push(w); oBase = ol; }
    }
    shedWatch(w);
    if (hs.length >= 3000) healthClose(false);
  }
  // the readings so far taken into the tallies; dropping (the page hidden or the context stopped): the last second's not
  function healthClose(dropping) {
    if (dropping && hs.length) { const end = hs[hs.length - 1][0] - DROP; hs = hs.filter(r => r[0] < end); xr = xr.filter(r => r[0] < end); }
    const n = hs.length;
    if (n >= 10) {
      let st = 0, sg = 0, stt = 0, stg = 0;
      for (const [t, g] of hs) { st += t; sg += g; stt += t * t; stg += t * g; }
      const m = (n * stg - st * sg) / (n * stt - st * st || 1), b = (sg - m * st) / n, r = hs.map(([t, g]) => g - (m * t + b)), lo = Math.min(...r);
      r.forEach((v, i) => { if (v - lo > hLate) { hLate = v - lo; hAt = hs[i][2]; } if (v - lo > 0.025) hStall++; });
    }
    hXr.push(...xr);
    hs = []; xr = [];
    if (dropping) { oBase = null; o3 = []; } // (the output's clock begins again from wherever it is when the sound does)
  }
  function health() {
    if (!ctx) { if (!TUNE && !streetOff) return null; const q = { snd: streetOff ? 'street off' : 'no context', snd_dev: `${IOS ? 'ios' : TOUCH ? 'touch' : 'mouse'} c${navigator.hardwareConcurrency || 0} s${Math.min(screen.width, screen.height)}x${window.devicePixelRatio || 1}`, snd_main: Math.round(P.main), snd_wk: Math.round(P.wk) }; P.main = 0; P.wk = 0; tuneHealth(q); if (muted) q.snd_mute = true; return q; }
    healthClose(false);
    const h = { snd: `${deck ? 'deck' : tape ? 'worklet' : 'plain'} ${VERB} ${ctx.sampleRate}`, snd_late: Math.round(hLate * 1000), snd_stall: hStall };
    if (hStall) h.snd_at = hAt;
    if (ctx.getOutputTimestamp) {
      h.snd_xrun = hXr.length; h.snd_gap = Math.round(hXr.reduce((a, r) => a + r[1], 0) * 1000);
      if (hXr.length) { const by = {}; for (const r of hXr) by[r[2]] = (by[r[2]] || 0) + 1; h.snd_xat = Object.keys(by).sort((a, b) => by[b] - by[a]).slice(0, 3).map(k => `${k} ${by[k]}`).join(', '); }
    }
    // the phone, and what the sound gave up (docs/SOUND.md): its kind, its cores and its screen's short side, the most levels
    // it shed to, the seconds spent at each level above 0, and the voices it did not make
    h.snd_dev = `${IOS ? 'ios' : TOUCH ? 'touch' : 'mouse'} c${navigator.hardwareConcurrency || 0} s${Math.min(screen.width, screen.height)}x${window.devicePixelRatio || 1}`;
    if (shedMax > 0 || shedDrop) { h.snd_shed = shedMax; h.snd_shed_s = shedSec.slice(1).map(Math.round).join('/'); if (shedDrop) h.snd_drop = shedDrop; }
    shedMax = shed; shedSec = [0, 0, 0, 0]; shedDrop = 0;
    if (hOff >= 1) h.snd_off = Math.round(hOff);
    if (muted) h.snd_mute = true;
    if (GUARD) { if (gHolds || gHeld >= 1) { h.snd_held = Math.round(gHeld); h.snd_holds = gHolds; } if (gaveUp) h.snd_gave = gaveUp; if (P.excused) { h.snd_kept = P.excused; P.excused = 0; } gHeld = 0; gHolds = holdOn ? 1 : 0; }
    probeHealth(h);
    hLate = 0; hStall = 0; hAt = ''; hOff = 0; hXr = [];
    return h;
  }
  // ------------------------------------------------------------ music outside the context (issue 166; docs/SOUND.md, "A phone's music")
  // On an iPhone every sound of the context is one late render from a burst of noise (the probe's note below; WebKit bug
  // 320149), and the opening is where the page is latest: the shot from the air while the level's late parts arrive. So
  // there the music is not the context's. It is played by media elements, which the system's own player decodes and plays
  // in another process, seconds ahead, whatever the page is doing; and until the opening is over the context is not made
  // at all (quiet): with no Web Audio playing there is no render to be late, and the output is not asked for a block at a
  // time. tune(src) plays a file, or what tuneWav() made of a render's channels, on one of three elements that were each
  // begun once in the first touch (iOS lets an element sound only if a touch began it; after that it may be given
  // another file and played from a script). iOS does not let a page set an element's volume: a level is baked into the
  // file (tools/load_cue.js, tuneWav's gain), nothing ducks, and where the volume cannot be set a tune stops at once
  // instead of fading. The Sound switch and a page put away pause them. ?music=el or ?music=web picks either on any
  // device, ?session=auto|playback|ambient the audio session's type (ambient: with the ringer's switch, as the context is).
  const TUNE = ((/[?&]music=(el|web)\b/.exec(location.search) || [])[1] || (IOS ? 'el' : 'web')) === 'el';
  const SESSION = (/[?&]session=(auto|playback|ambient)\b/.exec(location.search) || [])[1] || 'ambient';
  // The car radio (radio.js) is music too: on any touch screen it is a media element's, as a phone's music is, and with a
  // mouse the context's, through its own bus (radioBus, below). ?radio=el or ?radio=web picks either, for the tools
  const RADIO_EL = ((/[?&]radio=(el|web)\b/.exec(location.search) || [])[1] || (TUNE || TOUCH ? 'el' : 'web')) === 'el';
  let quietOn = false, unlocked = false, canVolume = true;
  const pool = [], tunes = [];
  function tuneWav(chs, rate, gain = 1) { // two channels of floats as a 16-bit WAV behind a blob: URL
    const n = chs[0].length, pcm = new Int16Array(n * 2), head = new DataView(new ArrayBuffer(44)), w = (o, t) => { for (let i = 0; i < t.length; i++) head.setUint8(o + i, t.charCodeAt(i)); };
    for (let c = 0; c < 2; c++) { const a = chs[Math.min(c, chs.length - 1)]; for (let i = 0; i < n; i++) { const v = a[i] * gain; pcm[i * 2 + c] = v >= 1 ? 32767 : v <= -1 ? -32767 : Math.round(v * 32767); } }
    w(0, 'RIFF'); head.setUint32(4, 36 + pcm.byteLength, true); w(8, 'WAVEfmt '); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 2, true);
    head.setUint32(24, rate, true); head.setUint32(28, rate * 4, true); head.setUint16(32, 4, true); head.setUint16(34, 16, true); w(36, 'data'); head.setUint32(40, pcm.byteLength, true);
    return { url: URL.createObjectURL(new Blob([head, pcm], { type: 'audio/wav' })), seconds: n / rate, blob: true };
  }
  function tuneUnlock() { // in a touch: each element begun once, on its tune if one waits for it, else on a moment of silence
    if (!(TUNE || RADIO_EL) || unlocked) return;
    unlocked = true;
    try { if (navigator.audioSession && SESSION !== 'auto') navigator.audioSession.type = SESSION; } catch (e) { /* an older Safari */ }
    const hush = tuneWav([new Float32Array(480)], 8000);
    for (let i = 0; i < 3; i++) { const el = new Audio(); el.preload = 'auto'; el.playsInline = true; el.setAttribute('playsinline', ''); pool.push(el); }
    try { pool[0].volume = 0.5; canVolume = pool[0].volume === 0.5; pool[0].volume = 1; } catch (e) { canVolume = false; }
    const waiting = tunes.filter(t => !t.dead && !t.el);
    for (const el of pool) {
      const t = waiting.shift();
      if (t && !muted && !document.hidden) t.go();
      else { el.src = hush.url; el.play().then(() => { if (el.src === hush.url) el.pause(); }, () => {}); }
    }
    setTimeout(() => URL.revokeObjectURL(hush.url), 4000);
    if (TUNE) { probeStart(); probeNote('music: elements begun in a touch'); }
  }
  // tune(src, { loop, at }): src a file's URL or tuneWav()'s, at seconds or a function giving them when it begins; returns
  // { stop(fadeSeconds), playing, el }. Null where the
  // music is the context's (a mouse, ?music=web): the caller then plays it there, as before.
  // One tune at a time (issue 166): the owner's iPhone played the loading cue and the opening's score on two elements at
  // once (`snd_music: el 2`, 23 November), each mixed by the system on its own, and heard noise in the opening. So a new
  // tune lets the one before it go: that one fades out over HAND seconds (at once where the volume is fixed, or it had
  // not begun), and the new one begins only when it has ended, joined where it would have been by then (not a loop; a
  // film's score where the film is)
  const HAND = 1.2;
  function tune(src, opts = {}) {
    if (!TUNE && !(opts.radio && RADIO_EL)) return null; // (the radio's on a touch screen whatever plays the score: radio.js)
    const url = typeof src === 'string' ? src : src.url;
    const t = { el: null, dead: false, base: null, late: false, asked: performance.now(),
      go() {
        if (t.dead || t.el || !unlocked) return;
        if (tunes.some(q => q !== t && q.el)) return; // (the one before still fading: begun when it has ended, end() below)
        const el = pool.find(q => !q._tune); if (!el) return;
        el._tune = t; t.el = el; el.loop = !!opts.loop; el.volume = 1; el.src = url;
        const at = typeof opts.at === 'function' ? Math.max(0, opts.at() || 0) : (opts.at || 0) + (opts.loop ? 0 : (performance.now() - t.asked) / 1000); // (where the picture is by now: a film's score asks the film)
        if (at > 0.05) { const seek = () => { el.removeEventListener('loadedmetadata', seek); try { el.currentTime = at; } catch (e) { /* not seekable yet */ } }; el.addEventListener('loadedmetadata', seek); }
        t.started = performance.now();
        if (t.started - t.asked > 300) probeNote(`music: begun ${Math.round(t.started - t.asked)} ms after it was asked, at ${at.toFixed(1)} s`);
        el.play().catch(e => probeNote(`music: not played (${e && e.name})`));
      },
      stop(fade = 0) {
        const el = t.el;
        if (t.dead) { if (t.fade && fade < t.fade.left()) t.fade.go(fade); return; } // (a fade under way made shorter: the next tune waits on it)
        t.dead = true;
        let id = 0;
        const end = () => { clearInterval(id); t.fade = null; if (el) { el.pause(); el.removeAttribute('src'); try { el.load(); } catch (e) { /* gone */ } el._tune = null; } t.el = null; if (src.blob) URL.revokeObjectURL(url); const i = tunes.indexOf(t); if (i >= 0) tunes.splice(i, 1); tuneNext(); };
        if (!el || !canVolume || !(fade > 0) || el.paused) { end(); return; }
        let t0, v0, sec;
        t.fade = { left: () => sec - (performance.now() - t0) / 1000, go(s) { clearInterval(id); t0 = performance.now(); v0 = el.volume; sec = s; if (!(s > 0)) { end(); return; } id = setInterval(() => { const k = (performance.now() - t0) / (sec * 1000); if (k >= 1) end(); else el.volume = v0 * (1 - k) * (1 - k); }, 40); } };
        t.fade.go(fade);
      },
      get playing() { return !!t.el && !t.el.paused; } };
    for (const q of tunes.slice()) q.stop(HAND); // (the one before let go: one music element at a time)
    tunes.push(t);
    if (!muted && !document.hidden) t.go();
    return t;
  }
  function tuneNext() { if (!muted && !document.hidden) for (const q of tunes) if (!q.dead && !q.el) q.go(); }
  function tuneSync() { // the Sound switch, and a page put away or seen again
    if (!(TUNE || RADIO_EL) || !unlocked) return;
    const on = !muted && !document.hidden;
    for (const t of tunes) { if (t.dead) continue; if (!t.el) { if (on) t.go(); } else if (on && t.el.paused) t.el.play().catch(() => {}); else if (!on && !t.el.paused) t.el.pause(); }
  }
  // quiet(true): no context is made until quiet(false) (game.js: from the page's load to the end of the opening's film).
  // Where the music is the context's own this does nothing
  function quiet(on) {
    quietOn = TUNE && !!on && !ctx;
    if (!quietOn && want && !muted) start(); // (made now inside a touch, as iOS asks; outside one, in the next)
  }
  // ------------------------------------------------------------ the street waits for a page with room for it (issue 166; docs/SOUND.md, "The guard")
  // What the owner's iPhone read on 22 November 2026 (build 0.1.215, the context running): in frame 1 at 17 frames a
  // second, held by its GPU, the context's clock broke 32 times in two seconds and 98 times in the next six; in the walk,
  // made two seconds after the start while the level was still being sent to the GPU, it broke for 110 to 142 ms, and
  // once later for a whole second. At 27 to 53 frames a second with nothing loading it broke none at all. On iOS 27.0 and
  // 27.1 each break is the output's stale buffer played again (WebKit bug 320149): the noise. So on a phone whose music is
  // its elements' (TUNE) the street's sound is a guest of the page's frames:
  // - hold(true) while the page is busy (game.js: a level or a person being sent to the GPU, the phone's late parts
  //   coming in, frames slower than 18 a second): the street fades out in 40 ms and the context is suspended, which
  //   plays nothing at all; hold(false) brings it back once the page has been calm for a few seconds;
  // - the guard: a break the probe counts while the street plays (one of 100 ms, two of 25 ms within half a minute, six
  //   of any size within four seconds) and the street gives up for this page: it is suspended as above and stays so,
  //   the music on its elements plays on, and onGaveUp's callers say so. Turning the Sound switch off and on asks again;
  // - a phone that gave up twice within three days starts with no context at all (streetOff), as its elements' music
  //   only; three minutes of the street played without a break clear the note.
  // ?guard=0 turns it off on a phone, ?guard=1 on with a mouse (for the tools).
  const GUARD_SET = (/[?&]guard=([01])\b/.exec(location.search) || [])[1];
  const GUARD = GUARD_SET ? GUARD_SET === '1' : TUNE, GAVE_KEY = 'bh-snd-gave', GAVE_DAYS = 3 * 864e5;
  let holdOn = false, gaveUp = '', gHit = [], gRun = 0, gHeld = 0, gHolds = 0;
  const gaveFns = [];
  function gaveNote() { try { const d = JSON.parse(localStorage.getItem(GAVE_KEY)); return d && Date.now() - d.t < GAVE_DAYS ? d : null; } catch (e) { return null; } }
  let streetOff = GUARD && (() => { const d = gaveNote(); return !!(d && d.n >= 2); })();
  function hold(on) {
    on = GUARD && !!on;
    if (on === holdOn) return;
    holdOn = on;
    if (on) gHolds++;
    const c = ctx;
    if (!c) { if (!on && want && !muted) start(); return; } // (made in this touch if it is one, else in the next)
    if (muted || gaveUp) return;
    if (on) {
      ramp(main.gain, 0, 0.012);
      setTimeout(() => { if (holdOn && ctx === c && c.state === 'running') c.suspend().catch(() => {}); }, 60);
      probeNote(`street held ${spotNow() || 'load'}`);
    } else if (!document.hidden) {
      c.resume().then(() => { if (!holdOn && !gaveUp && !muted && ctx === c) ramp(main.gain, 0.55, 0.1); }, () => {});
      probeNote('street let go');
    }
  }
  // A break the system made is not the street's (the owner's iPhone, 24 November: the street given up on 262 ms two
  // seconds before its WebGL context was lost, the GPU process the output lives in going down, and on the next page on
  // 1016 ms as iOS interrupted the context, states `isrs`; twice, so the page after kept the street off). WebKit's clock
  // stops before it says why, so the guard waits EXCUSE ms on a break that would give up, and lets it go when within that
  // time either side the context left `running` (interrupted, suspended by the system) or a WebGL context was lost
  const EXCUSE = 3000;
  let gPending = null, gOffAt = -1e9, gLostAt = -1e9;
  addEventListener('webglcontextlost', () => { gLostAt = performance.now(); }, true);
  const excused = at => Math.abs(gOffAt - at) < EXCUSE ? 'the context left running' : Math.abs(gLostAt - at) < EXCUSE ? 'a WebGL context lost' : '';
  function guard(m) {
    if (!GUARD || holdOn || gaveUp || !ctx || muted) return;
    const now = performance.now();
    gHit.push([now, m]); gHit = gHit.filter(h => now - h[0] < 30000);
    const big = gHit.filter(h => h[1] >= LAG[1]).length, soon = gHit.filter(h => now - h[0] < 4000).length;
    const why = m >= LAG[2] ? `${Math.round(m)} ms` : big >= 2 ? `${big} of 25 ms` : soon >= 6 ? `${soon} in 4 s` : '';
    if (why && !gPending) gPending = { why, at: now };
  }
  function guardSettle() { // (every tenth of a second: a pending give-up decided once EXCUSE has passed)
    if (!gPending) return;
    const now = performance.now(), ex = excused(gPending.at);
    if (ex) { probeNote(`street kept: ${gPending.why} ${spotNow() || 'load'} with ${ex}`); P.excused = (P.excused || 0) + 1; gPending = null; gHit = []; return; }
    if (now - gPending.at < EXCUSE) return;
    const why = gPending.why; gPending = null;
    if (!GUARD || holdOn || gaveUp || !ctx || muted) return;
    giveUp(why);
  }
  function giveUp(why) {
    gaveUp = `${why} ${spotNow() || 'load'}`; gHit = [];
    const c = ctx;
    if (c && main) { ramp(main.gain, 0, 0.008); setTimeout(() => { if (gaveUp && ctx === c && c.state === 'running') c.suspend().catch(() => {}); }, 40); }
    try { const d = gaveNote(); localStorage.setItem(GAVE_KEY, JSON.stringify({ n: Math.min(9, ((d && d.n) || 0) + 1), t: Date.now() })); } catch (e) { /* storage blocked */ }
    probeNote(`street gave up: ${gaveUp}`);
    for (const fn of gaveFns) { try { fn(gaveUp); } catch (e) { console.warn('audio:', e); } }
  }
  // the player asks again (the Sound switch turned on): whatever the guard decided, the street is given another go
  function guardAgain() {
    if (!gaveUp && !streetOff) return;
    gaveUp = ''; streetOff = false; gHit = []; // (the device's note stays: three minutes of the street without a break clear it)
    probeNote('street asked again');
  }
  // while the street plays (healthPoll, every tenth of a second): three minutes of it without a break clear the note
  function guardTick() {
    if (!GUARD) return;
    guardSettle();
    if (holdOn) gHeld += 0.1;
    if (gaveUp || holdOn || gRun < 0 || !ctx || ctx.state !== 'running') return;
    gRun += 0.1;
    if (gRun >= 180) { gRun = -1; try { localStorage.removeItem(GAVE_KEY); } catch (e) { /* storage blocked */ } }
  }
  function onGaveUp(fn) { gaveFns.push(fn); }
  // ------------------------------------------------------------ the probe (issue 166; docs/SOUND.md, "What a page can see")
  // What health() above reads was blind to the breaks the owner heard on an iPhone, and WebKit's source says why. The page's
  // audio is rendered by a thread of the page's own process, woken by the output (which lives in another process) once for
  // every 128 frames it plays; the two are a ring apart, and the output has one block in hand. A render that comes more
  // than a block late is a break (on iOS 27 not silence: the output's buffer as it was left, WebKit bug 320149). The page's
  // thread then makes every frame it was asked for at once, so currentTime is back in step with the wall a moment later,
  // and the output's timestamp with it: ten readings a second, their median of three taken, a straight line taken out of
  // them, saw nothing. What can be seen is the moment itself: currentTime behind the wall by more than its least while the
  // thread is held. So the probe reads it as often as the page can (every frame, a timer every 25 ms, and a worker's timer
  // that also says how long the main thread and the whole process stood still), keeps the least of the last 20 to 40 s as
  // the two clocks' offset, and counts each time the context fell 6, 25 and 100 ms behind it (snd_lag), the most it fell
  // (snd_lag_max, snd_lag_at), and the sound's time that never came back where a browser drops it (snd_lost: Chromium).
  // Where a browser counts its own underruns (Chromium's playbackStats) those are read too (snd_under). A reading catches a
  // break only if it falls inside it: a 6 ms break between two readings 16 ms apart is seen one time in three, and none
  // while the main thread stands still for less than the break lasts. It is a floor, not a count.
  const PROBE_ON = /[?&]snd=1\b/.test(location.search);
  const P = { n: 0, ep: [0, 0, 0], max: 0, at: '', lost: 0, b0: null, b1: null, bAt: 0, in: 0, inMax: 0, inAt: 0, oBase: null, oMax: 0, main: 0, wk: 0, states: [], runAt: 0, under: 0, underMs: 0, ps: null, el: 0, elMax: 0, eBase: null, eIn: false, log: [], lagNow: 0, tot: [0, 0, 0], totMax: 0, totUnder: 0, totEl: 0 };
  const LAG = [6, 25, 100], SETTLE = 1500;
  // (the first of them is 6 ms where the output asks for a block at a time, as iOS does: two blocks and a reading's own
  // error. An output that asks for 10 ms at a time moves the clock in steps of 10 ms, which is not a break: one and a
  // half of its steps and 3 ms there)
  const lagFloor = () => Math.max(LAG[0], (ctx.baseLatency || 0) * 1500 + 3);
  let pRaf = 0, pTimer = null, pWorker = null, pState = '';
  const wallMs = () => (performance.timeOrigin || 0) + performance.now();
  function probeNote(text) { P.log.push(`${new Date().toISOString().slice(11, 19)} ${text}`); if (P.log.length > 6) P.log.shift(); }
  function probeReset() { P.b0 = P.b1 = null; P.in = 0; P.oBase = null; P.lagNow = 0; }
  function probePoll() {
    tuneProbe();
    if (!ctx) return;
    if (ctx.state !== pState) { pState = ctx.state; P.states.push(pState[0]); if (P.states.length > 24) P.states.shift(); probeNote(`context ${pState}`); if (pState === 'running') P.runAt = performance.now(); else gOffAt = performance.now(); }
    if (ctx.state !== 'running' || document.hidden || muted) { probeReset(); return; }
    const now = performance.now(), gap = now - ctx.currentTime * 1000;
    // (a context's first second and a half, made or let go again: its clock runs ahead of its output until the output has
    // begun, in WebKit 180 to 240 ms, and then steps back to it for good. That step is no break, and read as one it gave
    // the street up within a second of every start. The clocks' offset is taken once the output is going)
    if (now - P.runAt < SETTLE) { probeReset(); return; }
    P.n++;
    if (P.b0 === null || now - P.bAt > 20000) { P.b1 = P.b0; P.b0 = gap; P.bAt = now; } else if (gap < P.b0) P.b0 = gap;
    const base = P.b1 === null ? P.b0 : Math.min(P.b0, P.b1), lag = gap - base;
    P.lagNow = lag;
    if (lag >= lagFloor()) {
      if (!P.in) { P.in = now; P.inMax = 0; P.inAt = P.n; }
      P.inMax = Math.max(P.inMax, lag);
      if (now - P.in > 1000 && P.n - P.inAt >= 8) { // (behind for a second and more: the sound's time is gone for good, as Chromium drops it. The clocks' offset begins again from here)
        P.lost += lag; probeClose(); P.b0 = gap; P.b1 = null; P.bAt = now;
      }
    } else if (P.in) probeClose();
    const ot = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null; // (how late the block last made was made: WebKit stamps it as it is rendered)
    if (ot && ot.performanceTime > 0 && ot.contextTime > 0) {
      const o = ot.performanceTime - ot.contextTime * 1000;
      if (P.oBase === null || o < P.oBase) P.oBase = o; else if (o - P.oBase > P.oMax) P.oMax = o - P.oBase;
    }
    const ps = ctx.playbackStats; // (Chromium: the output's own count of what it could not play in time)
    if (ps) {
      const ev = ps.underrunEvents || 0, ms = (ps.underrunDuration || 0) * 1000;
      if (P.ps) { if (ev > P.ps[0]) { P.under += ev - P.ps[0]; P.totUnder += ev - P.ps[0]; P.underMs += ms - P.ps[1]; probeNote(`underrun ${Math.round(ms - P.ps[1])} ms ${spotNow()}`); } }
      P.ps = [ev, ms];
    }
  }
  function probeClose() {
    const m = P.inMax; P.in = 0;
    for (let i = 0; i < LAG.length; i++) if (m >= (i ? LAG[i] : lagFloor())) { P.ep[i]++; P.tot[i]++; }
    if (m > P.max) { P.max = m; P.at = spotNow() || 'load'; }
    P.totMax = Math.max(P.totMax, m);
    probeNote(`${Math.round(m)} ms behind ${spotNow() || 'load'}`);
    guard(m);
  }
  function probeStart() {
    if (pTimer) return;
    pTimer = setInterval(probePoll, 25);
    const frame = () => { pRaf = requestAnimationFrame(frame); probePoll(); }; pRaf = requestAnimationFrame(frame);
    try { // a worker's timer: how late its ticks reach the main thread (the page held), and how late it ticks itself (the process held)
      const src = 'let l=0;setInterval(()=>{const n=performance.timeOrigin+performance.now();postMessage([n,l?n-l-25:0]);l=n},25)';
      pWorker = new Worker(URL.createObjectURL(new Blob([src], { type: 'application/javascript' })));
      pWorker.onmessage = e => { if (document.hidden) return; const d = wallMs() - e.data[0]; if (d > P.main) P.main = d; if (e.data[1] > P.wk) P.wk = e.data[1]; probePoll(); };
    } catch (e) { pWorker = null; }
  }
  function probeStop() { if (pTimer) { clearInterval(pTimer); pTimer = null; } cancelAnimationFrame(pRaf); if (pWorker) { pWorker.terminate(); pWorker = null; } probeReset(); pState = ''; }
  // an element's own clock against the wall's: the system's player stalling (its file not there yet, the page put away)
  function tuneProbe() {
    if (!TUNE || document.hidden) return;
    const now = performance.now();
    for (const t of tunes) {
      const el = t.el;
      // (ended: a score that has played out is not a stall; nor its last second and a half, where its clock stops at the
      // file's end and the element says so up to a second later: CI's walk opening and a session's story each counted
      // one there, 24 November, 38.0 and 29.5 s after the score began, the scores' lengths)
      if (!el || el.paused || el.ended || el.seeking || el.readyState < 3 || now - t.started < 1500 || (!el.loop && el.duration > 0 && el.currentTime > el.duration - 1.5)) { t.base = null; t.seen = 0; continue; }
      const gap = now - el.currentTime * 1000;
      if (t.base === null || gap < t.base || gap - t.base > 20000) { t.base = gap; t.late = false; t.seen = 0; continue; } // (20 s and more: the loop went round)
      const lag = gap - t.base;
      // (a lag counts once a later reading, 150 ms on and in another task, still finds it: a main thread held for seconds
      // reads the element's clock as it was cached before the hold, behind for one reading and back in step at the next
      // (CI's walk opening, 24 November: one reading 414 ms behind with the thread held 7.8 s). A real stall stays behind,
      // the element going on from where it stopped)
      if (lag >= 400 && !t.late) {
        if (!t.seen) t.seen = now;
        else if (now - t.seen >= 150) { t.late = true; t.seen = 0; if (lag > P.elMax) P.elMax = lag; P.el++; P.totEl++; probeNote(`music ${Math.round(lag)} ms behind ${spotNow() || 'load'}`); }
      } else { t.seen = 0; if (lag < 150) t.late = false; }
      if (t.late && lag > P.elMax) P.elMax = lag;
    }
  }
  // what the probe saw since it was last asked (telemetry.js, with each `time` event)
  function probeHealth(h) {
    if (P.in) probeClose();
    h.snd_polls = P.n; h.snd_lag = P.ep.join('/'); h.snd_lag_max = Math.round(P.max); if (P.max) h.snd_lag_at = P.at;
    if (P.lost >= 1) h.snd_lost = Math.round(P.lost);
    h.snd_olate = Math.round(P.oMax); h.snd_main = Math.round(P.main); h.snd_wk = Math.round(P.wk);
    if (ctx.playbackStats) { h.snd_under = P.under; h.snd_under_ms = Math.round(P.underMs); }
    if (P.states.length) h.snd_states = P.states.join('');
    h.snd_lat = `${Math.round((ctx.baseLatency || 0) * 1000)}/${Math.round((ctx.outputLatency || 0) * 1000)}`;
    h.snd_live = live;
    tuneHealth(h);
    P.n = 0; P.ep = [0, 0, 0]; P.max = 0; P.at = ''; P.lost = 0; P.oMax = 0; P.main = 0; P.wk = 0; P.under = 0; P.underMs = 0; P.states = pState ? [pState[0]] : [];
  }
  function tuneHealth(h) {
    if (!TUNE) return;
    h.snd_music = `el ${unlocked ? tunes.filter(t => t.playing).length : 'locked'}${canVolume ? '' : ' fixed'}`;
    h.snd_el = `${P.el}/${Math.round(P.elMax)}`; P.el = 0; P.elMax = 0;
    if (quietOn) h.snd_quiet = true;
  }
  // ?snd=1: the same readings on the page, to hold beside what is heard (the counts are since the page loaded)
  if (PROBE_ON) {
    const box = document.createElement('pre');
    box.id = 'snd-probe';
    box.style.cssText = 'position:fixed;left:6px;top:calc(6px + env(safe-area-inset-top));z-index:99999;margin:0;padding:6px 8px;max-width:92vw;font:10px/1.35 ui-monospace,Menlo,monospace;color:#e8edf2;background:rgba(8,12,18,.78);border:1px solid rgba(255,255,255,.18);border-radius:6px;pointer-events:none;white-space:pre-wrap'; // type-floor: tool (a builder's readout, ?snd=1)
    const put = () => { (document.body || document.documentElement).appendChild(box); };
    if (document.body) put(); else document.addEventListener('DOMContentLoaded', put);
    setInterval(() => {
      const v = (window.OE_VERSION && (window.OE_VERSION.release || window.OE_VERSION.version)) || '';
      const bad = P.tot[0] + P.totUnder + P.totEl;
      box.style.borderColor = bad ? '#ff6b5e' : 'rgba(255,255,255,.18)';
      const music = !TUNE ? '' : `\nmusic: ${!unlocked ? 'elements wait for a touch' : `${tunes.filter(t => t.playing).length} playing`}${canVolume ? '' : ', level fixed'}   stalls ${P.totEl}`;
      box.textContent = !ctx ? `sound ${v}\n${streetOff ? 'street off: it gave up twice here (the Sound switch asks again)' : quietOn ? 'no context until the opening is over' : `no context yet${want ? ' (waiting for a touch)' : ''}`}${music}\n${P.log.slice(-3).join('\n')}` : [
        `sound ${v}  ${IOS ? 'ios' : TOUCH ? 'touch' : 'mouse'}  ${deck ? 'deck' : tape ? 'worklet' : 'plain'} ${VERB} ${ctx.sampleRate}`,
        `context ${ctx.state}${muted ? ' (off)' : ''}${gaveUp ? ' GAVE UP ' + gaveUp : holdOn ? ' (held: page busy)' : ''}  latency ${Math.round((ctx.baseLatency || 0) * 1000)}/${Math.round((ctx.outputLatency || 0) * 1000)} ms  voices ${live}  shed ${shed}`,
        `BREAKS  ${Math.round(lagFloor())}ms+ ${P.tot[0]}   25ms+ ${P.tot[1]}   100ms+ ${P.tot[2]}   worst ${Math.round(P.totMax)} ms`,
        `behind now ${P.lagNow.toFixed(1)} ms${ctx.playbackStats ? `   underruns ${P.totUnder}` : ''}${P.totEl ? `   music stalls ${P.totEl}` : ''}`,
        `page held ${Math.round(P.main)} ms  process ${Math.round(P.wk)} ms  ${spotNow() || 'load'}${music}`,
        ...P.log.slice(-4)].join('\n');
    }, 250);
  }
  function stop() { want = false; probeStop(); if (hRun) { clearInterval(hRun); hRun = null; } hs = []; xr = []; oBase = null; o3 = []; if (ctx) { ctx.close(); ctx = null; live = 0; shedHit = []; shedAt = -1e9; if (!SHED_SET) shed = 0; mbus = null; mduck = null; rbus = null; rStreet = 1; tape = null; deck = null; screenBed = null; trafficCh.length = 0; trainCh.length = 0; } }
  // for the score (game/music.js): the context it plays on, and a bus into the mix (ducked under dialogue, muted with
  // everything else, not braked: the score is not the street's)
  let mbus = null;
  function musicBus() {
    if (!ctx) return null;
    if (!mbus || mbus.context !== ctx) { mduck = ctx.createGain(); mduck.connect(duck); mbus = ctx.createGain(); mbus.connect(mduck); }
    return mbus;
  }
  // ------------------------------------------------------------ the car radio (radio.js; docs/SOUND.md "The radio")
  // With a mouse a station's song is a buffer on the context, through a gain (how far the ear is from the car) and a
  // low-pass (what stands between: the cabin's glass and steel), into the duck, so that a line of dialogue is heard over it
  // as over the score. On a touch screen the song is a media element's (tune) and only its volume is the radio's to set.
  // While it plays the score steps back (mduck: the score's own bus after it)
  let rbus = null, rlp = null, mduck = null;
  function radioBus() {
    if (!ctx) return null;
    if (!rbus || rbus.context !== ctx) { rlp = ctx.createBiquadFilter(); rlp.type = 'lowpass'; rlp.Q.value = 0.6; rlp.frequency.value = 18000; rbus = ctx.createGain(); rbus.gain.value = 0; rbus.connect(rlp); rlp.connect(duck); }
    return rbus;
  }
  // the radio's level and its low-pass, eased (a tenth of a second); score: the score's level under it, eased slower
  // street: the world's bus under earphones (1 otherwise; set only as it changes, so that nothing else's hold on it is fought)
  let rStreet = 1;
  function radioLevel(level, cutoff, score = 1, street = 1) {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (master && Math.abs(street - rStreet) > 0.01) { rStreet = street; master.gain.setTargetAtTime(street, t, 0.3); }
    if (rbus && rbus.context === ctx) { rbus.gain.setTargetAtTime(level, t, 0.1); rlp.frequency.setTargetAtTime(cutoff, t, 0.1); }
    if (mduck && mduck.context === ctx) mduck.gain.setTargetAtTime(score, t, 0.5);
  }
  // ------------------------------------------------------------ the story's own sound (story.js)
  // A bus of its own, past the world's: the Stop brakes the street, and what the story says and does in a
  // stopped street has to be heard over it. The Sound switch still mutes it.
  let sbus = null, pad = null;
  function storyBus() {
    if (!ctx) return null;
    if (!sbus || sbus.context !== ctx) { sbus = ctx.createGain(); sbus.gain.value = muted ? 0 : 0.5; sbus.connect(ctx.destination); pad = null; }
    return sbus;
  }
  const sTone = (at, dur, type, f0, f1, vol, attack = 0.006) => { const b = storyBus(); if (b && !muted) tone(b, ctx.currentTime + LEAD + at, dur, type, f0, f1, vol * lv, attack); };
  function sNoise(at, dur, freq, q, vol, kind = 'bandpass') { burst(at, { dur, f: freq, q, vol, type: kind, att: Math.min(0.01, dur / 3) }); }
  // a burst of noise through a filter: the stuff of every mechanism here (a transient with att ~1 ms, a body with a
  // longer one); f1 sweeps the filter over its length
  function burst(at, { dur, f, f1 = 0, q = 1, vol, type = 'bandpass', att = 0.001 }) {
    const b = storyBus(); if (!b || muted) return;
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + LEAD + at;
    // (silent, and at its frequency, from the moment it is made, not only from its start: a recording heard a single
    // sample's tick where a burst began a little after it was made, the goal's second breath; tools/sound_rec.js)
    g.gain.value = 0; fl.frequency.value = f;
    s.buffer = noise; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur); fl.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * lv, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(b); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.03); free(s, g);
  }
  // a short knock of a body: its resonance (a sine falling a little) and the click that excites it
  const knock = (at, f, vol, dur = 0.06) => { sTone(at, dur, 'sine', f, f * 0.8, vol, 0.0015); burst(at, { dur: dur * 0.5, f: f * 4, q: 1.2, vol: vol * 0.7 }); };
  const R = () => Math.random();
  // A voice for a line of dialogue: not words, the sound of someone saying them. v.pitch is the speaker's (Hz), v.breath
  // air in it (the old), v.past a second, fainter tick a moment after (someone speaking from another year)
  function voice(v = {}) {
    // (a pitched syllable for every few letters was tried and read as a toy: what is heard now is the felt tick of
    // type being set, a little higher for a higher voice, and a second fainter one after it for someone of another year)
    if (!storyBus() || muted) return;
    duckFor();
    // (13 dB up from where it was set by its level alone: recorded in the mix, a line's ticks were 3 to 11 dB under the
    // score round 2 kHz, which is to say not heard; now they stand 6 dB or more over it, tools/sound_rec.js)
    const f = 700 + (v.pitch || 180) * 5;
    sNoise(0, 0.022, f * (0.9 + R() * 0.2), 2.2, 0.12 + (v.breath ? 0.035 : 0));
    if (v.past) sNoise(0.09, 0.03, f, 2.2, 0.038);
  }
  // What the story does, heard (docs/SOUND.md). Each is built as a sound designer layers one: a transient (the click
  // or the strike, a millisecond or two of filtered noise), a body (the resonance of what was struck) and a tail (the
  // room, or the mechanism running down). Nothing is a bare oscillator beep, and no tone falls away on its own (that
  // was a telephone running out of battery: stopfx.js).
  // (each cue's trim, in dB, from tools/sound_render.js: its loudest 400 ms at the level docs/SOUND.md gives it)
  const TRIM = { shutter: 2, 'cam-up': 6.5, 'cam-down': 6, found: 3, goal: 14, stamp: 2, wrong: 2.5, end: -1, run: -3, key: 12 };
  let lv = 1, keyAt = 0;
  function sfx(name) {
    if (!storyBus() || muted) return;
    lv = Math.pow(10, (TRIM[name] || 0) / 20);
    try { cue(name); } finally { lv = 1; }
  }
  function cue(name) {
    switch (name) {
      // the Stop: the street brakes itself (hush: the tape). Over it, air drawn in that swells to the moment time
      // stops, the floor of the sound let go (a breath of low air, not a tone) and three notes of glass in a long
      // room, a fifth, a ninth, an octave: nothing resolves, it only opens
      case 'stop':
        burst(0, { dur: 1.05, f: 2500, f1: 7000, q: 0.6, vol: 0.05, att: 0.9 });
        burst(0.9, { dur: 0.9, f: 220, f1: 70, q: 0.7, vol: 0.16, type: 'lowpass', att: 0.04 });
        [1318.5, 1975.5, 2637].forEach((f, k) => glass(0.9 + k * 0.2, f, 0.034 - k * 0.006));
        break;
      // the air comes back with the tape, and the bells come down
      case 'run':
        burst(0, { dur: 0.75, f: 6000, f1: 1800, q: 0.6, vol: 0.06, att: 0.45 });
        [2637, 1975.5, 1318.5, 880].forEach((f, k) => glass(0.1 + k * 0.09, f, 0.04));
        break;
      // a breath of air: here is what to do (no chime). Two bands, the upper one later, as a breath is
      case 'goal': burst(0, { dur: 0.6, f: 1200, q: 0.7, vol: 0.035, att: 0.18 }); burst(0.08, { dur: 0.5, f: 5200, q: 0.8, vol: 0.016, att: 0.16 }); break;
      case 'word': break; // (a word in the frame is read, not rung)
      // a key of the machine the preface is typed on: the slug on the platen, a tick with a little body under it
      // (a typed line is a run of these: no two alike, as no two keys of a machine strike alike. The slug's ring and the
      // body under it vary by a few per cent and a few dB, one in five is struck harder, and two never come closer than
      // 45 ms: a run of identical ticks was a machine gun, not a typist)
      case 'key': {
        const now = ctx.currentTime; if (now - keyAt < 0.045) break; keyAt = now;
        const v = (R() < 0.2 ? 1.35 : 0.75 + R() * 0.35);
        duckFor(0.3); burst(0, { dur: 0.018 + R() * 0.008, f: 2800 + R() * 700, q: 1.2 + R() * 0.5, vol: 0.02 * v, att: 0.001 });
        burst(0.003 + R() * 0.003, { dur: 0.045 + R() * 0.015, f: 380 + R() * 90, q: 1.2, vol: 0.014 * v, type: 'lowpass', att: 0.002 });
        break;
      }
      // the camera brought up: the leather strap's creak (stick-slip: a few grains of a mid band, unevenly spaced),
      // the cloth's swish, then the body in the hand and the catch of the finder
      case 'cam-up': {
        let t = 0; for (let k = 0; k < 6; k++) { burst(t, { dur: 0.016, f: 750 + R() * 500, q: 2.5, vol: 0.05 + R() * 0.04 }); t += 0.012 + R() * 0.016; }
        burst(0.02, { dur: 0.17, f: 2400, q: 0.6, vol: 0.03, att: 0.06 });
        knock(0.15, 240, 0.13, 0.05); burst(0.17, { dur: 0.006, f: 4200, q: 3, vol: 0.06 }); // (the catch: 6 dB under what it was, which struck over a stopped street)
        break;
      }
      // (somebody's hands go by the dog's ears, dog.js: two sleeves' worth of air, the second lower)
      case 'dog-by': burst(0, { dur: 0.2, f: 1700, q: 0.7, vol: 0.05, att: 0.07 }); burst(0.05, { dur: 0.22, f: 620, q: 0.8, vol: 0.05, att: 0.08 }); break;
      case 'cam-down': burst(0, { dur: 0.15, f: 2000, q: 0.6, vol: 0.03, att: 0.05 }); knock(0.1, 200, 0.1, 0.06); break;
      // the phone in a pocket, on silent in a loud street: its motor's buzz, twice, and the case rattling against what it
      // lies on (a few dry grains over the hum). No ringtone
      case 'phone': for (const t of [0, 0.55]) { burst(t, { dur: 0.36, f: 175, q: 3, vol: 0.1, att: 0.02 }); for (let k = 0; k < 9; k++) burst(t + k * 0.04, { dur: 0.012, f: 1400 + R() * 400, q: 2, vol: 0.012 }); } break;
      // it is in the frame: the Stop's glass crystallising. Grains of high glass, quick and sparse then settling, and
      // one clear note held under them
      case 'found': {
        const P = [1318.5, 1568, 1975.5, 2349.3, 2637, 3136];
        for (let k = 0; k < 12; k++) glass(0.42 * Math.pow(k / 11, 0.8), P[Math.floor(R() * P.length)] * (R() < 0.3 ? 2 : 1), 0.006 + 0.004 * R(), 0.25);
        glass(0.03, 1318.5, 0.022); burst(0, { dur: 0.6, f: 7000, q: 0.7, vol: 0.012, att: 0.2 });
        break;
      }
      // the film wound on with the lever: its throw (a rustle of metal), the ratchet's teeth over a gear's whirr, the
      // stop at the end of the frame, the lever's spring home
      case 'wind': {
        burst(0.2, { dur: 0.32, f: 1300, q: 1.6, vol: 0.022, att: 0.04 });
        let t = 0.22; for (let k = 0; k < 9; k++) { burst(t, { dur: 0.007, f: 2600 + R() * 900, q: 4, vol: 0.09 + R() * 0.04 }); t += 0.028 + R() * 0.008; }
        knock(t + 0.03, 150, 0.12, 0.05); burst(t + 0.03, { dur: 0.02, f: 2200, q: 2, vol: 0.08 });
        burst(t + 0.12, { dur: 0.012, f: 5200, q: 2, vol: 0.05 });
        break;
      }
      // a focal-plane shutter behind a mirror: the mirror slaps up (a knock of the body, its click), the first curtain
      // and the second a sixtieth of a second after (two dry ticks), the mirror down again with a ring of its spring
      case 'shutter':
        knock(0, 190, 0.32, 0.05); burst(0, { dur: 0.022, f: 2300, q: 0.9, vol: 0.35 }); burst(0.001, { dur: 0.05, f: 600, q: 0.7, vol: 0.12, type: 'lowpass' });
        burst(0.014, { dur: 0.007, f: 5200, q: 1.5, vol: 0.2 });
        burst(0.031, { dur: 0.01, f: 3800, q: 2, vol: 0.24 });
        knock(0.058, 160, 0.2, 0.05); burst(0.058, { dur: 0.026, f: 1900, q: 1, vol: 0.22 });
        sTone(0.06, 0.09, 'sine', 3730, 0, 0.012, 0.001); sTone(0.06, 0.06, 'sine', 5210, 0, 0.006, 0.001);
        break;
      // the postmark struck on paper on a counter: the paper's slap, the wood under it, the stamp's thump, its handle
      // rattling a moment after
      // (recorded through, it struck: 30 dB over a stopped street in 12 ms, as the score's note came in under it. The
      // thump is pressed now, not dropped: 6 ms in and lower, the slap 3 ms in; tools/sound_rec.js)
      case 'stamp':
        burst(0, { dur: 0.04, f: 1800, q: 0.5, vol: 0.15, type: 'lowpass', att: 0.003 });
        burst(0, { dur: 0.14, f: 240, q: 4, vol: 0.2 });
        sTone(0, 0.11, 'sine', 115, 60, 0.22, 0.006);
        burst(0.07, { dur: 0.012, f: 3000, q: 3, vol: 0.05 });
        break;
      // somebody of another year is here: two notes beating against each other a few times a second, a breath moving
      // through the vowels of someone about to speak, and very high glass far off
      case 'ghost':
        sTone(0, 2.4, 'sine', 440, 446, 0.032, 0.6); sTone(0, 2.4, 'sine', 659, 652, 0.022, 0.8);
        burst(0, { dur: 2.2, f: 600, f1: 1300, q: 3, vol: 0.016, att: 0.8 }); burst(0.2, { dur: 2, f: 3000, q: 0.5, vol: 0.008, att: 0.7 });
        glass(0.7, 2637, 0.007); glass(1.1, 3951, 0.004);
        break;
      case 'right': glass(0, 1318.5, 0.035); glass(0.07, 1975.5, 0.02); break;
      case 'wrong': knock(0, 170, 0.18, 0.12); break; // (a dull knock of wood: no buzzer)
      case 'rain': burst(0, { dur: 2.5, f: 4200, q: 0.4, vol: 0.05, type: 'highpass', att: 0.6 }); break;
      // the evening resolves: an open chord (A, E, C sharp, G sharp, B) as a slow pad of soft sines, and its notes in
      // glass laid one by one over it
      case 'end':
        for (const [k, f] of [110, 164.8, 277.2, 415.3, 493.9].entries()) { sTone(k * 0.3, 5 - k * 0.3, 'sine', f, 0, 0.05, 0.9); glass(k * 0.3, f * 4, 0.012); }
        break;
      default: break;
    }
  }
  // a long room for what is holy in it: a few seconds of noise dying away, made once, that the bells and the choir ring in
  let room = null;
  function hall() {
    const b = storyBus(); if (!b) return null;
    if (room && room.context === ctx) return room;
    // (on the audio thread: reverb(), above; normalised as the browser's own convolver did it)
    const ir = hallIR(), cv = reverb(ir, normScale(ir));
    room = cv.input;
    const g = ctx.createGain(); g.gain.value = 0.5; cv.output.connect(g); g.connect(b);
    return room;
  }
  // the hall's response: four seconds and a fifth of noise dying away
  function hallIR(c0 = ctx) {
    const len = Math.floor(c0.sampleRate * 4.2), ir = c0.createBuffer(2, len, c0.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), rnd = seeded(31 + c * 104729); for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    return ir;
  }
  // a bell of glass: a note, and the partials over it that a struck bar has, each dying faster than the one below
  // (none over the ear's range); len shortens it (a grain of glass)
  function glass(at, f, vol, len = 1) {
    const r = hall(); if (!r || muted) return;
    const t = ctx.currentTime + LEAD + at, out = ctx.createGain(); out.gain.value = 1; out.connect(r); out.connect(storyBus());
    for (const [k, a, d] of [[1, 1, 3.2], [2.76, 0.42, 1.6], [5.4, 0.2, 0.8], [8.93, 0.08, 0.4]]) if (f * k < 16000) tone(out, t, d * len, 'sine', f * k, 0, vol * a * lv, 0.003);
    setTimeout(() => { try { out.disconnect(); } catch (e) { /* already gone */ } }, (at + 4) * 1000);
  }
  // a breath, in and out, four seconds and four fifths of it, made once: noise under two envelopes, the in-breath
  // brighter than the out (a one-pole low-pass opened more), the out longer and lower; looped, a little off its speed
  let breathB = null;
  function breathBuf() {
    if (breathB && breathB.sampleRate === ctx.sampleRate) return breathB;
    const sr = ctx.sampleRate, n = Math.floor(sr * 4.8), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), rnd = seeded(4049);
    let y = 0, peak = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, inn = t < 1.2 ? Math.pow(Math.sin(Math.PI * t / 1.2), 1.5) : 0;
      const x = (t - 1.5) / 1.9, out = x > 0 && x < 1 ? 0.8 * Math.pow(Math.sin(Math.PI * Math.pow(x, 0.6)), 1.4) : 0;
      y += (inn > 0 ? 0.5 : 0.15) * ((rnd() * 2 - 1) - y);
      d[i] = y * (inn + out); peak = Math.max(peak, Math.abs(d[i]));
    }
    for (let i = 0; i < n; i++) d[i] /= peak || 1;
    return (breathB = b);
  }
  // the afterimage's voice, on a desktop, while she is to be found in a Stop: a soft bell of her theme's first note now
  // and then, from where she stands (its side and its distance: game.js gives them as the camera sees her), so that a
  // player can go to her by ear. Off when she is reached or time runs. A phone hears none of it: nothing is added there
  let gv = null;
  function ghost(p) {
    if (!p || TOUCH || !ctx || muted || !stopped) {
      if (gv) { const q = gv; gv = null; ramp(q.g.gain, 0.0001, 0.6); setTimeout(() => { try { q.g.disconnect(); } catch (e) { /* gone */ } }, 4000); }
      return;
    }
    const b = storyBus(), r = hall(); if (!b || !r) return;
    if (!gv) { const g = ctx.createGain(), pan = ctx.createStereoPanner(); g.gain.value = 0.0001; pan.connect(g); g.connect(b); g.connect(r); gv = { g, pan, next: ctx.currentTime + 1.8 }; }
    if (ctx.currentTime >= gv.next) { // (rung from the frame that asks for it, not a timer: it stops with the frames, and an offline render hears it)
      const t = ctx.currentTime + LEAD, f = Math.random() < 0.7 ? 830.61 : 1108.73; // (G sharp, and now and then the C sharp over it: C sharp minor, hers)
      tone(gv.pan, t, 2.6, 'sine', f, 0, 0.05, 0.004); tone(gv.pan, t, 0.9, 'sine', f * 2.76, 0, 0.012, 0.003);
      gv.next = ctx.currentTime + 2.2 + Math.random() * 0.9;
    }
    const near = Math.max(0, Math.min(1, (55 - p.d) / 50)), lvl = (0.25 + 0.75 * near * near) * (p.behind ? 0.6 : 1);
    const pn = Math.max(-0.9, Math.min(0.9, p.pan)); // (set only as it moves: not sixty times a second for minutes)
    if (!(Math.abs(pn - gv.pn) < 0.02)) { gv.pn = pn; gv.pan.pan.setTargetAtTime(pn, ctx.currentTime, 0.12); }
    if (!(Math.abs(lvl - gv.lvl) < 0.02)) { gv.lvl = lvl; gv.g.gain.setTargetAtTime(lvl, ctx.currentTime, 0.25); }
  }
  // time held: a choir far off, for as long as it is. Four voices on an open chord (a fifth, an octave, a ninth), each a
  // buzz through the two resonances of "ah" with a slow tremor in its pitch, in the long room; a thread of high glass
  // over them. It comes up over two seconds and goes when time runs.
  function held(on) {
    const b = storyBus(); if (!b) return;
    if (on && !pad && !muted) {
      const r = hall(), g = ctx.createGain(), nodes = [];
      for (const [i, f] of [110, 164.8, 220, 246.9, 329.6].entries()) {
        const o = ctx.createOscillator(), vib = ctx.createOscillator(), vg = ctx.createGain(), og = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = f; vib.frequency.value = 4.6 + i * 0.35; vg.gain.value = f * 0.004; vib.connect(vg); vg.connect(o.frequency);
        for (const [F, k] of [[820, 1], [1180, 0.6], [2700, 0.18]]) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = F; bp.Q.value = 9; const fg = ctx.createGain(); fg.gain.value = k; o.connect(bp); bp.connect(fg); fg.connect(og); }
        og.gain.value = [0.5, 0.42, 0.4, 0.26, 0.3][i]; og.connect(g); o.start(); vib.start(); nodes.push(o, vib);
      }
      const hi = ctx.createOscillator(), hg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      hi.type = 'sine'; hi.frequency.value = 1318.5; hg.gain.value = 0.05; hi.connect(hg); hg.connect(g); lfo.frequency.value = 0.11; lg.gain.value = 0.03; lfo.connect(lg); lg.connect(hg.gain); hi.start(); lfo.start(); nodes.push(hi, lfo);
      g.gain.value = 0.0001; g.connect(r); g.connect(b); ramp(g.gain, 0.04, 2.4); // (6 dB under what it was: the one bed left in a Stop, under the steps and the glass)
      // and on a desktop the player's own breath, close and dry, once the cue's drawn breath has gone (a phone: nothing
      // added to its thread in a Stop)
      if (!TOUCH) {
        const br = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), bg = ctx.createGain(), t = ctx.currentTime + 2.6;
        br.buffer = breathBuf(); br.loop = true; br.playbackRate.value = 0.97 + Math.random() * 0.06;
        bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6; bg.gain.value = 0.0001;
        br.connect(bp); bp.connect(bg); bg.connect(b); br.start(t); bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(0.035, t + 1.5);
        nodes.push(br); g.breath = bg;
      }
      pad = { g, os: nodes };
    } else if (!on && pad) {
      const q = pad; pad = null; ramp(q.g.gain, 0.0001, 0.9); if (q.g.breath) ramp(q.g.breath.gain, 0.0001, 0.5);
      ghost(null);
      // (stopped once it has fallen 60 dB: at 3.2 s it was still 31 dB down, and the cut was a click under the street)
      setTimeout(() => { try { q.os.forEach(o => o.stop()); q.g.disconnect(); } catch (e) { /* already gone */ } }, 6500);
    }
  }
  return { ghost, reverb, normScale, impulse, hallIR, health, RT_FRAMES, get verb() { return VERB; }, start, made, get pending() { return want && !ctx; }, get tape() { return deck ? 'deck' : tape ? 'worklet' : null; }, get ready() { return ready; }, place, reach, world, mix, MIX, BUSES, get mixNow() { return mixNow; }, far, lift, liftChime, road, indicator, tap, heard, get ctx() { return ctx; }, voice, sfx, whistle, held, musicBus, traffic, airBrake, screens, piyo, kakko, walkCall, train, trainAt, clack, platformChime, doorChime, melody, get on() { return !!ctx; }, announce, bike, bikeBell, canopy, crack, rotor, engine, wind, rain, thunder, hush, cicadas, car, skid, beep, step, horn, honk, chime, noted, homeWater, fall, glass, click, latch, thump, strike, toy, shutter, penguin, gull, woof, setMuted, stop, get muted() { return muted; }, get shed() { return shed; }, shedTo, get probe() { return P; }, tune, tuneWav, quiet, hold, radioBus, radioLevel, get radioEl() { return RADIO_EL; }, get canVolume() { return canVolume; }, get unlocked() { return unlocked; }, onGaveUp, get guard() { return GUARD; }, get gaveUp() { return gaveUp; }, get streetOff() { return streetOff; }, get holding() { return holdOn; }, get tunes() { return TUNE; }, noteMusic: text => probeNote(`music: ${text}`), get needsTouch() { return TUNE ? !unlocked && !muted : null; } };
})();
