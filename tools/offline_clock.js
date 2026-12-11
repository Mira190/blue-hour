// The render's clock for the tools that render audio.js offline (tools/train_sound.js, tools/sound_render.js,
// tools/walkcalls_wav.js): what a script does at a time is done when the render reaches that time, as the game does it.
//
// audio.js ends each one-shot with a setTimeout: a voice handed back to its budget (take), a note's nodes disconnected
// (out, into). Scheduled all at once and rendered after, every one of those timers came on the wall's clock while the
// render ran, or before it began, and cut its sound out of the graph before it was heard: a passing train lost its
// clacks, and its rhythm read 0.12 to 0.20 from 29 November to 9 December 2026 though the game, which runs in time,
// had them (docs/SOUND.md "A train going by"). So the page's setTimeout runs on the render's time, and the script goes
// forward by suspending the offline context at each time it asks for, doing its work there and resuming.
//
//   await page.addScriptTag({ content: CLOCK })   after the AudioContext is made an OfflineAudioContext (window.__ctx)
//   in the page: const clock = window.__clock(window.__ctx);
//                await clock.to(t);   ... calls into audio.js at time t ...
//                const buf = await clock.end();
// The page's window.__t is the time reached (the class the tools give currentTime reads it).

const CLOCK = `
  window.__timers = [];
  window.setTimeout = (f, ms) => { const id = (window.__timerId = (window.__timerId || 0) + 1); window.__timers.push({ id, at: (window.__t || 0) + (+ms || 0) / 1000, f }); return id; };
  window.clearTimeout = id => { window.__timers = window.__timers.filter(q => q.id !== id); };
  // (one pass a step: a timer set again from its own callback with no delay, as a poll is, waits for the next step)
  window.__due = () => {
    const now = window.__timers.filter(q => q.at <= window.__t).sort((a, b) => a.at - b.at);
    window.__timers = window.__timers.filter(q => q.at > window.__t);
    for (const q of now) { try { q.f(); } catch (e) { console.error(e); } }
  };
  window.__clock = C => {
    const Q = 128, SR = C.sampleRate;
    let started = false, render = null, last = -1;
    return {
      async to(t) {
        const frame = Math.floor(t * SR / Q) * Q;
        // (a time already reached, or past the render's end, where a suspend would never come)
        if (frame <= last || frame >= C.length) { window.__t = Math.max(window.__t || 0, t); window.__due(); return; }
        last = frame;
        const at = new Promise(res => C.suspend(frame / SR).then(() => { window.__t = frame / SR; window.__due(); res(); }));
        if (!started) { started = true; render = C.startRendering(); } else C.resume();
        await at;
      },
      end() {
        if (!started) { started = true; return C.startRendering(); }
        C.resume();
        return render;
      },
    };
  };`;

module.exports = { CLOCK };
