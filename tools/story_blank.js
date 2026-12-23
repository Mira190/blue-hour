// The story's blank moments, as a first-time player has them: while a case runs, the stretches of the game's own clock
// with nothing on the screen to read, do or watch (no goal, no line said, no card, no film, no viewfinder, no
// choice). The owner's bar for an episode: a goal always on screen and no dead moment. Hooked into a page before it
// loads (tools/story_play.js); read with `report(page)`, which gives each stretch over BLANK_S of the game's seconds (default
// 3) with the frame, the beat and how long it lasted, by the game's own clock. The harness's own jumps (a case set to a later frame, a beat
// skipped) are counted as they come: a stretch the harness made is told by its beat ('skip' in the log).
// story_play fails a play on a stretch over BLANK_MAX (5) of the game's seconds; its counterexample is story.dead_after.
const hook = () => {
  const B = window.__blank = { runs: [], cur: null, last: null, why: {}, short: [], capped: [] };
  const lines = new Map(); // (the story's lines up, each with the story's clock as it came: hud.js put; one gone well before its time by that clock is `short`)
  const shown = e => { if (!e || e.hidden) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) return false; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
  const IDS = ['g-story-card', 'g-story-end', 'g-story-fail', 'g-story-print', 'g-story-order', 'g-story-album', 'g-story-spend', 'g-story-menu', 'g-story-mov', 'g-story-veil'];
  setInterval(() => {
    const g = window.__game, st = g && g.story && g.story.state, t = document.getElementById('g-title');
    // (the title up: nothing is asked yet. Once it has been shown and is gone, a press made, the case is under way even while the
    // story is still 'dressed', held on the title's view for the frame's level and the crane down to the player: frames 3
    // to 7 taken up from Continue stood 4 to 5 s there with nothing on the screen, and the check counted none of it)
    if (t && !t.hidden) B.titleSeen = true;
    const going = st && (st.phase === 'dressed' ? B.titleSeen && t && t.hidden : !['idle', 'done'].includes(st.phase));
    if (st && going) {
      const up = new Set(document.querySelectorAll('.game-stage.story:not(.walk) #g-toasts .g-toast:not(.out)'));
      for (const e of up) if (!lines.has(e)) lines.set(e, { t: st.clk, w: performance.now(), n: e.textContent.length, f: st.fi + 1 });
      for (const [e, q] of lines) if (!up.has(e)) { lines.delete(e); const due = Math.max(2.8, Math.min(7, 1.2 + 0.055 * q.n)), life = st.clk - q.t; const wall = (performance.now() - q.w) / 1000; // (hud.js lets go of a line at eight times its length by the wall's clock, whatever the story's: on a page that slow it was up long enough to read. L179)
        if (q.t != null && life < due * 0.7) (wall < due * 4 ? B.short : B.capped).push({ wall: +wall.toFixed(1), f: q.f, s: +life.toFixed(1), due: +due.toFixed(1), text: (e.textContent || '').slice(0, 40) }); }
    }
    if (!st || (t && !t.hidden) || !going) { B.cur = null; B.last = null; return; }
    const goal = document.getElementById('g-story-goal'), finder = document.getElementById('g-story-finder');
    const why = g.bikeWhy && g.bikeWhy();
    const terms = {
      goal: () => goal && goal.classList.contains('on') && (goal.textContent || '').trim(),
      said: () => [...document.querySelectorAll('.g-dialog')].some(shown),
      toast: () => [...document.querySelectorAll('#g-toasts .g-toast:not(.out)')].some(shown), // (what is said as time runs again, after a frame: story.js resume)
      card: () => IDS.find(id => { const e = document.getElementById(id); return e && (e.classList.contains('on') || e.classList.contains('open')) && shown(e); }),
      finder: () => finder && finder.classList.contains('on'),
      film: () => why && (why.film || why.cine),
      overture: () => g.overture && g.overture() && g.overture().active,
      menu: () => [...document.querySelectorAll('.g-menu:not([hidden]), #g-menu:not([hidden])')].some(shown),
      loader: () => { const l = document.getElementById('g-loader'); return !!l && !l.hidden && !l.classList.contains('out') && shown(l); }, // (a load, said as one)
    };
    let busy = null;
    for (const k in terms) { const v = terms[k](); if (v) { busy = k === 'card' ? v : k; break; } }
    B.why[busy || 'blank'] = (B.why[busy || 'blank'] || 0) + 1;
    // (by the game's own clock, g.t(), not the story's: the story's stands still through a level's load, a held beat or a
    // change of frame, and the first baseline (runner run 48786946219) had 44 s of blank screen in frames 1 to 4 and no
    // stretch of the story's time over 3 s: a player lives those seconds as they come. The game's clock moves a twentieth
    // of a second a frame at most, as a real device's does where a frame takes less)
    const now = typeof g.t === 'function' ? g.t() : st.t;
    if (B.last != null && now < B.last) B.cur = null;
    B.last = now;
    if (busy) { if (B.cur) { B.cur.s = +(B.cur.t1 - B.cur.t0).toFixed(1); B.runs.push(B.cur); B.cur = null; } return; }
    if (!B.cur) B.cur = { f: st.fi + 1, beat: `${st.phase}/${st.beat || ''}`, t0: now, t1: now };
    B.cur.t1 = now;
    // (what was held the while, for the log: the story's clock and its next line's hour, a talk's shot still up, what the notices wait on)
    const T = document.getElementById('g-toasts'), stg = document.getElementById('game-stage');
    B.cur.held = { t: +(st.t || 0).toFixed(1), wait: st.wait != null ? +(+st.wait).toFixed(1) : null, next: st.afterQ && st.afterQ[0] ? +st.afterQ[0].t.toFixed(1) : null, talk: !!stg && stg.classList.contains('talk-on'), toasts: T ? T.childElementCount : 0, queued: !!(T && T.dataset.next), dt: +(performance.now() / 1000).toFixed(1) };
  }, 100);
};
async function tally(p) { return p.evaluate(() => (window.__blank ? window.__blank.why : {})); }
async function report(p, limit = +(process.env.BLANK_S || 3)) {
  return p.evaluate(L => { const B = window.__blank; if (!B) return []; const r = B.runs.slice(); if (B.cur) r.push(Object.assign({}, B.cur, { s: +(B.cur.t1 - B.cur.t0).toFixed(1) })); return r.filter(x => x.s > L); }, limit);
}
async function short(p) { return p.evaluate(() => (window.__blank ? window.__blank.short : [])); }
async function capped(p) { return p.evaluate(() => (window.__blank ? window.__blank.capped : [])); }
module.exports = { hook, report, tally, short, capped };
