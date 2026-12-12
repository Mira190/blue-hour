// Nothing written stands over the finder's middle while it is up: the subject is framed there. The coordinator's review
// of the step-help stills (December 2026): a phone's toast at 30 s stood in the finder's middle, over the very thing the
// lens had just been turned to. story.css sets a toast with the finder up in its lower band (story.js --finder-under).
// Hooked into a page before it loads (tools/story_play.js); while #g-story-finder is on, every quarter second, each text
// box shown (a toast, the goal, a line said) is tested against the centre third of the finder's lines, both ways;
// `report(page)` gives each crossing once per box and beat, with the frame, the beat and the words.
const hook = () => {
  const C = window.__finderClear = { hits: [], seen: {} };
  const shown = e => { if (!e || e.hidden) return null; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.2) return null; const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 ? r : null; };
  setInterval(() => {
    const f = document.getElementById('g-story-finder'), g = window.__game, st = g && g.story && g.story.state;
    if (!f || !f.classList.contains('on') || !st) return;
    const R = shown(f); if (!R) return;
    const mid = { l: R.left + R.width / 3, r: R.left + 2 * R.width / 3, t: R.top + R.height / 3, b: R.top + 2 * R.height / 3 };
    const boxes = [...document.querySelectorAll('#g-toasts .g-toast:not(.out)')].map(e => ['toast', e]).concat([['goal', document.getElementById('g-story-goal')]], [...document.querySelectorAll('.g-dialog:not([hidden])')].map(e => ['said', e]));
    for (const [kind, e] of boxes) {
      if (kind === 'goal' && !(e && e.classList.contains('on'))) continue;
      const r = shown(e); if (!r || !(e.textContent || '').trim()) continue;
      if (r.right > mid.l && r.left < mid.r && r.bottom > mid.t && r.top < mid.b) {
        const k = `${kind}|${st.fi}|${st.beat}`; if (C.seen[k]) continue; C.seen[k] = 1;
        C.hits.push({ kind, f: st.fi + 1, beat: `${st.phase}/${st.beat || ''}`, words: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80) });
      }
    }
  }, 250);
};
async function report(p) { return p.evaluate(() => (window.__finderClear ? window.__finderClear.hits : [])); }
module.exports = { hook, report };
