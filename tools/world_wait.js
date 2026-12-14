// A wait for the world, bounded in the world's seconds (docs/LESSONS.md, "A harness that waits for the world on the wall's
// clock"; static world_clock). A harness that steps the game until something happens in it (a walk come to rest, a talk
// ended, a car arrived) waits on the world, and a runner three times slower than a session's machine plays the same seconds
// of it in three times the wall's: bounded by the wall, the check gave up before the world got there and failed on nothing
// (commissions_play, bar_play, shift_play, purse_play; December 2026).
//   const { worldWait } = require('./world_wait');
//   const r = await worldWait(p, arg => { const g = window.__game; g.frame(0.05); return !g.dlg.open; }, { seconds: 90 });
//   if (!r.met) fail(`... in ${r.s} s of the world's time (${r.wall} s of the wall${r.stopped ? ', the world stopped' : ''})`);
// fn runs in the page as waitForFunction's does (with arg), every `polling` ms (300). The world's time is the game's own clock
// (__game.t(), its frames') and what the harness stepped itself (__game.frame(dt), counted here). `seconds` bounds it; `wall`
// (ms, 15 minutes) only guards against a world that has stopped. why: a page function whose answer is said when it ends unmet.
// Resolves { met, s, wall, stopped, why }, never throws for a wait.
'use strict';
async function worldWait(p, fn, { arg = null, seconds = 90, polling = 300, wall = 900000, why = null } = {}) {
  const w0 = Date.now();
  const t0 = await p.evaluate(() => {
    const g = window.__game;
    if (!g.frame.__stepped) { const f = g.frame; g.frame = function (dt) { window.__wStep = (window.__wStep || 0) + (+dt || 0); return f.apply(this, arguments); }; g.frame.__stepped = true; }
    return (g.t ? g.t() : 0) + (window.__wStep || 0);
  });
  const src = fn.toString();
  const r = await p.waitForFunction(([src, arg, t0, S]) => {
    const g = window.__game, f = (0, eval)(`(${src})`); // (the harness's function, made again in the page: waitForFunction hands one function only)
    const v = f(arg);
    if (v) return { met: true, v, s: (g.t ? g.t() : 0) + (window.__wStep || 0) - t0 };
    const s = (g.t ? g.t() : 0) + (window.__wStep || 0) - t0;
    return s >= S ? { met: false, s } : false;
  }, [src, arg, t0, seconds], { timeout: wall, polling }).then(h => h.jsonValue(), () => null);
  const wallS = Math.round((Date.now() - w0) / 1000);
  // (why: a function run in the page when the wait ends unmet, its answer said beside the times: what the world was still doing)
  const said = r && r.met ? null : why ? await p.evaluate(`JSON.stringify((${why.toString()})())`).catch(e => String(e).slice(0, 80)) : null;
  if (r) return { met: r.met, value: r.v, s: +r.s.toFixed(1), wall: wallS, stopped: false, why: said };
  const s = await p.evaluate(t0 => (window.__game.t ? window.__game.t() : 0) + (window.__wStep || 0) - t0, t0).catch(() => NaN);
  return { met: false, s: +(+s).toFixed(1), wall: wallS, stopped: true, why: said };
}
// worldFor(p, fn, arg, { timeout, polling }): waitForFunction's own shape, for a wait that steps the world: its timeout counted
// in the world's milliseconds, the wall's guard three times it (15 minutes at least); it rejects when the world's time runs out,
// and resolves what fn answered, with a handle's jsonValue() for a caller that reads it as waitForFunction's
function worldFor(p, fn, arg = null, { timeout = 30000, polling = 100 } = {}) {
  return worldWait(p, fn, { arg, seconds: timeout / 1000, polling: typeof polling === 'number' ? polling : 100, wall: Math.max(900000, 3 * timeout) }).then(r => {
    if (!r.met) throw new Error(`not met in ${r.s} s of the world's time (${r.wall} s of the wall${r.stopped ? ', the world stopped' : ''})`);
    return Object.assign({ jsonValue: async () => r.value }, r);
  });
}
module.exports = { worldWait, worldFor };
