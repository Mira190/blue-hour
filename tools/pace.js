// A runner's pace played here: each frame of the page stamped PACE ms after the last, whatever this machine's own pace.
// The game steps its world by the time between frames (game.js frame: dt from requestAnimationFrame's stamp, 0.05 s at
// most), so where a moment falls in a clip, a walk or a wait is the pace's. A local play at 70 ms a frame stepped 0.05 s
// each; the runner's at 41 ms stepped 0.041 s, and froze frame 1's Stop on a pose whose toe lay 3.4 cm in the ground for two
// of its frames, which no local play had (train-5's budget1, run 49264411432, December 2026). With PACE_MS set to the
// runner's own time a frame, read from its log ("not drawn N: X ms of the wall each"), the local play steps as it did.
// Only the frames' stamps are the pace's: performance.now, timers and the harness's own waits keep the wall's.
//   await require('./pace').install(page, 41);      // before the page loads; PACE_MS in tools/story_play.js
//   node tools/pace.js <job log or summary>          // the runner's ms a frame, read from a play's "played in" line
'use strict';
exports.install = (p, ms) => p.addInitScript(ms => {
  const raf = window.requestAnimationFrame.bind(window);
  let real = null, v = null; // (one stamp a frame: every callback of the same frame gets the same one, as the browser's do)
  window.__framePace = { ms, frames: 0 }; // (not __pace: tools/pacing_watch.js has that name)
  window.requestAnimationFrame = fn => raf(t => {
    if (t !== real) { real = t; v = v == null ? t : v + ms; window.__framePace.frames++; }
    fn(v);
  });
}, ms);
// the runner's time a frame, from a play's line: "not drawn 12340: 41 ms of the wall each"
exports.fromLog = text => { const m = /not drawn \d+: (\d+(?:\.\d+)?) ms of the wall each/.exec(text); return m ? +m[1] : null; };
if (require.main === module) {
  const t = require('fs').readFileSync(process.argv[2], 'utf8'), ms = exports.fromLog(t);
  console.log(ms == null ? 'no "not drawn N: X ms of the wall each" line in it' : `PACE_MS=${ms}`);
  process.exit(ms == null ? 1 : 0);
}
