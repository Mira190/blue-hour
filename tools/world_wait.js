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
async function worldWait(p, fn, { arg = null, seconds = 90, polling = 300, wall = 900000, why = null, page = false } = {}) {
  const w0 = Date.now();
  const t0 = await p.evaluate(page => {
    const g = window.__game;
    if (!g.frame.__stepped) { const f = g.frame; g.frame = function (dt) { window.__wStep = (window.__wStep || 0) + (+dt || 0); return f.apply(this, arguments); }; g.frame.__stepped = true; }
    return (g.t ? g.t() : 0) + (page ? 0 : window.__wStep || 0);
  }, page);
  const src = fn.toString();
  const r = await p.waitForFunction(([src, arg, t0, S, P]) => {
    const g = window.__game, f = (0, eval)(`(${src})`); // (the harness's function, made again in the page: waitForFunction hands one function only)
    const v = f(arg), now = () => (g.t ? g.t() : 0) + (P ? 0 : window.__wStep || 0);
    if (v) return { met: true, v, s: now() - t0 };
    const s = now() - t0;
    return s >= S ? { met: false, s } : false;
  }, [src, arg, t0, seconds, page], { timeout: wall, polling }).then(h => h.jsonValue(), () => null);
  const wallS = Math.round((Date.now() - w0) / 1000);
  // (why: a function run in the page when the wait ends unmet, its answer said beside the times: what the world was still doing)
  const said = r && r.met ? null : why ? await p.evaluate(`JSON.stringify((${why.toString()})())`).catch(e => String(e).slice(0, 80)) : null;
  if (r) return { met: r.met, value: r.v, s: +r.s.toFixed(1), wall: wallS, stopped: false, why: said };
  const s = await p.evaluate(([t0, P]) => (window.__game.t ? window.__game.t() : 0) + (P ? 0 : window.__wStep || 0) - t0, [t0, page]).catch(() => NaN);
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
// pageWait(p, fn, { arg, seconds, step, polling, wall, why }): a wait for what only the page's own loop plays (game.js
// frame(now): the pastimes, the finds, the stray, the secrets; a site built or let go, a machine's can, a room handed back),
// bounded in the page's own seconds (__game.t(), which moves only in a frame of that loop that ran its update), never in a
// count of the harness's steps: __game.frame(dt) steps the world but not these, so a loop of 300 steps and 150 ms sleeps gave
// the page's loop what the wall allowed, and on a slow runner the can was still falling when the count ran out (purse_play's
// card, bar_play's walk away; ride3, December 2026). step: a dt the harness steps the world by at each poll as well (to walk,
// or keep the camera on), which does not count. Its answer is worldWait's, with the page's frames' time as s; wall (5 min)
// guards a page whose loop has stopped (a lost context holds it: glcare.js), and why's answer then says so.
function pageWait(p, fn, { arg = null, seconds = 20, step = 0, polling = 150, wall = 300000, why = null } = {}) {
  const run = step ? `(a => { window.__game.frame(${+step}); return (${fn.toString()})(a); })` : fn.toString();
  return worldWait(p, run, { arg, seconds, polling, wall, page: true, why: why || (() => ({ t: +window.__game.t().toFixed(2), lost: (c => { const gl = c && (c.getContext('webgl2') || c.getContext('webgl')); return gl ? gl.isContextLost() : null; })(document.querySelector('canvas')), hidden: document.hidden, focus: document.hasFocus() })) });
}
// pageT(p): the page's own clock now (__game.t(), seconds), for a loop that keeps its body and is bounded by it:
//   for (let i = 0, t0 = await pageT(p), w0 = Date.now(); (await pageT(p)) - t0 < 20 && Date.now() - w0 < 300000 && ...; i++)
const pageT = p => p.evaluate(() => window.__game.t());
// frameWait(p, fn, { arg, frames, seconds, wall }): a wait for the page's own furniture (a menu shown, a card's picture come
// into view, what an observer or a style writes), which is up some frames after what asked for it. It ends unmet only once the
// page has drawn `frames` more AND `seconds` of the wall have gone: ten seconds of the wall alone were one or two frames of a
// runner that drew each whole in five to ten, and the last card's picture "was not looked at" (budgetm3 on main, December
// 2026, L181). wall (ms, 5 minutes) guards a page that draws no more. Resolves { met, frames, s }, never throws.
async function frameWait(p, fn, { arg = null, frames = 30, seconds = 10, wall = 300000, polling = 100 } = {}) {
  const w0 = Date.now(), key = '__fw' + w0 + Math.random().toString(36).slice(2, 6);
  await p.evaluate(k => { window[k] = 0; const f = () => { if (k in window) { window[k]++; requestAnimationFrame(f); } }; requestAnimationFrame(f); }, key);
  const r = await p.waitForFunction(([src, arg, k, N, S, t0]) => {
    const met = !!(0, eval)(`(${src})`)(arg);
    return met || (window[k] >= N && Date.now() - t0 >= S * 1000) ? { met, frames: window[k] } : false;
  }, [fn.toString(), arg, key, frames, seconds, w0], { timeout: wall, polling }).then(h => h.jsonValue(), () => null);
  const n = await p.evaluate(k => { const n = window[k]; delete window[k]; return n; }, key).catch(() => null);
  return { met: !!(r && r.met), frames: r ? r.frames : n, s: +((Date.now() - w0) / 1000).toFixed(1) };
}
// holdKey(p, key, seconds): a key that walks or drives, held for so many of the page's own seconds. Held 2.5 s of the wall it was
// a fifth of a second of a page that draws a frame in one: the car had not moved and the view was still on its way to it, 52 m
// off, when it was measured (mem's peek_check on main, December 2026, L181)
async function holdKey(p, key, seconds) {
  await p.keyboard.down(key);
  try { return await pageWait(p, () => false, { seconds, wall: 600000 }); } finally { await p.keyboard.up(key); }
}
module.exports = { worldWait, worldFor, pageWait, pageT, frameWait, holdKey };
