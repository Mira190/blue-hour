// The screen's edges, kept for what stands at them (issue 318). Words the game sets over the picture where something in
// the world is (a bark over a driver, a call over a local, the sight on the next gate and its distance) were kept on the
// screen each by a margin of its own, 8 px or 36 px, and lay over the buttons that stand at the edge of a phone's screen:
// a stolen car's driver's cry and the helicopter's "203 m" across the View button at 360 px (tools/ui_fit.js). One rule
// for all of them: the room between the screen's edges and whatever stands at an edge there, at the height the words
// are at, read from the page as it is laid out (the touch keys' column, its safe area), not a width of its own.
//   OEEdges.span(stage, top, bottom) -> { l, r }: the free run across the stage at that height (stage px)
//   OEEdges.clampX(stage, x, half, top, bottom) -> x kept so that [x - half, x + half] lies in it
'use strict';
window.OEEdges = (function () {
  const GAP = 8; // (between words and the screen's edge, or a button standing at it)
  // (what stands at a side of the screen: the touch keys' column, when it is drawn)
  const SIDES = ['#g-touch .gt-btns'];
  function span(stage, top = 0, bottom = Infinity) {
    const S = stage ? stage.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight }, W = S.width;
    let l = GAP, r = W - GAP;
    for (const sel of SIDES) {
      const e = stage && stage.querySelector(sel);
      if (!e || e.offsetParent === null || getComputedStyle(e).visibility === 'hidden') continue;
      const c = e.getBoundingClientRect();
      if (!(c.width > 0 && c.height > 0) || c.bottom - S.top <= top || c.top - S.top >= bottom) continue; // (not at that height)
      const cl = c.left - S.left, cr = c.right - S.left;
      if (cl + cr > W) r = Math.min(r, cl - GAP); else l = Math.max(l, cr + GAP); // (at the right side, or the left)
    }
    return { l, r: Math.max(r, l) };
  }
  function clampX(stage, x, half, top, bottom) {
    const s = span(stage, top, bottom);
    if (s.r - s.l < 2 * half) return (s.l + s.r) / 2; // (wider than the room: in its middle)
    return Math.max(s.l + half, Math.min(s.r - half, x));
  }
  // A label pinned to the world (the way's mark, a word said in passing, an aerial sight) gives way under the screen's own
  // words: where it lies over them it fades, every such label by one sweep, eight times a second. "Frame this" lay across
  // the camera's lesson on a phone held sideways (the review of issue 270). Held by tools/ui_fit.js: a world label over
  // the screen's words is a fault unless it has faded (data-yield)
  const WORLD = '#g-story-mark, .g-walk-mark, .g-walk-bark, .g-air-sight, .g-bubble'; // (a bubble too: places.js chatter, faded where it meets the screen's words, never moved onto its speaker)
  const HUD = '#g-story-goal.on, #g-walk-where.on, #g-toasts .g-toast, .g-dialog:not([hidden]), #g-story-keys.on, #g-walk-keys.on, #g-story-chip.on, #g-walk-told.on';
  // The screen as it is drawn now, against which a notice is placed (hud.js lane()) and a label said in the world gives
  // way (the sweep, meets): every element of the stage that draws something, read through a bare container to what is
  // in it, less the picture itself, the labels pinned to the world and a sheet that fills the screen (the ground, not a
  // thing on it). A list of the known ones was a list of the cases met: the walk's menu, its corner, then an errand's
  // slip at the calico (walk2, December 2026); whatever the walk shows at the moment counts
  const PINNED = WORLD + ', #game-gl, canvas, .g-chatter, .g-labels, .g-walk-marks, #g-car-mark, #g-fare-mark, [data-yield]';
  const bareBg = c => c.backgroundImage === 'none' && (c.backgroundColor === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c.backgroundColor)) && !(parseFloat(c.borderTopWidth) > 0 && c.borderTopStyle !== 'none') && c.boxShadow === 'none';
  // (an element fading in counts from the moment it is shown, by the opacity its fade ends at: a notice put as the
  // lesson's card came on read the card at 0 of its 0.6 s fade and lay over it, and nothing lane() watches changes as
  // a fade ends, so the notice stood 7 px into the card's step row; budget1 at 390x844, issue 345)
  const coming = e => typeof e.getAnimations === 'function' && e.getAnimations().some(a => { if (a.playState === 'finished' || !a.effect) return false; const k = a.effect.getKeyframes().filter(f => f.opacity != null); return k.length > 0 && +k[k.length - 1].opacity >= 0.05; });
  function screen(stage, skip) {
    stage = stage || document.getElementById('game-stage');
    if (!stage) return [];
    const S = stage.getBoundingClientRect(), A = S.width * S.height, out = [];
    const visit = (e, d) => {
      if (e.hidden || e === skip || e.matches(PINNED)) return;
      const c = getComputedStyle(e);
      if (c.display === 'none' || c.visibility === 'hidden' || (+c.opacity < 0.05 && !coming(e))) return;
      const r = e.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) { if (c.display === 'contents') for (const k of e.children) visit(k, d + 1); return; }
      const big = r.width * r.height > A * 0.5, bare = bareBg(c), btn = e.matches('button, [role="button"], a[href], #gt-joy, #gp-main'); // (#gp-main: the prompt's own part to tap, Get out, a button as tools/ui_fit.js judges it: a notice with no gap left lay over it and had it give way, walk2 at 360)
      if ((big || (bare && !btn)) && e.children.length && d < 5) { for (const k of e.children) visit(k, d + 1); if (!bare || big) return; if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) out.push({ el: e, r, btn }); return; }
      if (big) return;
      if (bare && !btn && !e.textContent.trim() && !e.matches('img, svg, i, b, s, kbd')) return;
      out.push({ el: e, r, btn });
    };
    for (const k of stage.children) visit(k, 0);
    return out;
  }
  let sweepAt = 0;
  function sweep(t, now) {
    if (!now) requestAnimationFrame(sweep);
    if (!now && t - sweepAt < 120) return; sweepAt = t;
    const labels = document.querySelectorAll(WORLD); if (!labels.length) return;
    // (the screen's words, and its buttons at the corner and the thumbs)
    const words = screen().map(o => o.r);
    // (every box read first, then every attribute set: a write between two reads made the next read lay the page out again,
    // and layout was half a phone's main thread in its first minute)
    // (a label is its box and its words: the way's mark has its words set outside its box, under it or beside it, and "Frame
    // this" lay across Raise the camera on a phone with the mark itself 10 px clear: main's run 51871138051, budget1)
    const over = b => b.width > 0 && words.some(r => r.left < b.right + 4 && r.right > b.left - 4 && r.top < b.bottom + 4 && r.bottom > b.top - 4);
    const hits = [...labels].map(el => over(el.getBoundingClientRect()) || [...el.children].some(k => k.textContent.trim() && over(k.getBoundingClientRect())));
    labels.forEach((el, i) => { if (hits[i] !== el.hasAttribute('data-yield')) el.toggleAttribute('data-yield', hits[i]); });
  }
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(sweep);
  // A bubble said in the world (places.js chatter: a visitor's line on SHIBUYA SKY, a word overheard on the crossing) keeps
  // out of the screen's own words and buttons, as a notice drops under the corner: under(stage, box) is the height (stage
  // px) under which a box of the stage's must stand to clear them all, or null when it is clear where it is. A visitor's
  // line lay over the walk's menu (Hour, sky, story) on a phone: walk2, December 2026. Held by tools/ui_fit.js
  const KEEP = HUD + ', #g-walk-acts.on, #g-touch .gt-btns';
  function under(stage, b) {
    const S = stage ? stage.getBoundingClientRect() : { left: 0, top: 0 };
    let y = null;
    for (let pass = 0; pass < 3; pass++) {   // (dropped under one, it may come to lie over the next)
      let moved = false;
      for (const e of (stage || document).querySelectorAll(KEEP)) {
        const r = e.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0) || getComputedStyle(e).visibility === 'hidden') continue;
        const top = (y ?? b.top) , bottom = top + (b.bottom - b.top), rt = r.top - S.top, rb = r.bottom - S.top, rl = r.left - S.left, rr = r.right - S.left;
        if (rl < b.right + GAP && rr > b.left - GAP && rt < bottom + GAP && rb > top - GAP) { y = rb + GAP; moved = true; }
      }
      if (!moved) break;
    }
    return y;
  }
  // Whether a box (the viewport's px) meets the screen's own words or buttons now, read as the label is placed: the
  // sweep above runs eight times a second, and a bubble said between two of its turns lay over the walk's menu (Hour, sky,
  // story) for up to a tenth of a second, as a still of walk2 caught it (December 2026). A label placed by a script each
  // frame asks this as it is placed (places.js), and the sweep keeps the rest
  function meets(b) {
    for (const { r } of screen()) if (r.left < b.right + 4 && r.right > b.left - 4 && r.top < b.bottom + 4 && r.bottom > b.top - 4) return true;
    return false;
  }
  // A sheet whose buttons stand stuck to its foot (the roll's row, the log's, Play as, the wardrobe's Done) keeps what is
  // brought into view, by a finger's focus or a scroll to it, clear of them by the room the bar takes at the foot as it stands
  // (--bar-foot, story.css): a fixed 112 px held the roll's row on one line, but its three buttons at 390 px take two
  // lines and stood 140 px, so the second print's Set beside, scrolled into view, stopped under Read the log and its
  // tap went to the bar (storyp). Measured whenever a bar changes size or a sheet is drawn again; a bar not stuck to its
  // sheet's foot (a wide screen's) leaves the room as it was
  const FEET = [['#g-story-album', '.row'], ['#g-story-log', '.row'], ['#gt-who', '.gt-who-acts'], ['#g-fit', '.gf-acts']];
  let footRO = null;
  const footSeen = new WeakSet();
  function feet() {
    for (const [s, b] of FEET) {
      const sh = document.querySelector(s); if (!sh) continue;
      if (!footSeen.has(sh)) { footSeen.add(sh); new MutationObserver(feet).observe(sh, { childList: true, subtree: true }); }
      const bar = sh.querySelector(b), c = bar ? getComputedStyle(bar) : null;
      if (bar && footRO && !footSeen.has(bar)) { footSeen.add(bar); footRO.observe(bar); }
      // (the room counts from the scroller's own foot to the bar's top as it stands stuck: the bar's height, the scroller's
      // padding under it and the bar's own bottom, the roll's row stuck at 0 above the sheet's 28 px stood 220 px over the
      // foot, not 192, and the Set beside brought into view stopped 28 px into it)
      let h = 0;
      if (c && c.position === 'sticky' && c.display !== 'none') {
        let sc = bar.parentElement; while (sc && sc !== sh.parentElement && !/(auto|scroll)/.test(getComputedStyle(sc).overflowY)) sc = sc.parentElement;
        const pad = sc && sc !== sh.parentElement ? parseFloat(getComputedStyle(sc).paddingBottom) || 0 : 0, at = parseFloat(c.bottom) || 0;
        h = Math.max(0, Math.ceil(bar.getBoundingClientRect().height + pad + at));
      }
      const was = sh.style.getPropertyValue('--bar-foot');
      if (h > 0 && was !== `${h}px`) sh.style.setProperty('--bar-foot', `${h}px`);
      else if (!h && was) sh.style.removeProperty('--bar-foot');
    }
  }
  if (typeof ResizeObserver !== 'undefined') footRO = new ResizeObserver(feet);
  { const stage = () => document.getElementById('game-stage'); const t = setInterval(() => { feet(); const st = stage(); if (st) { clearInterval(t); new MutationObserver(feet).observe(st, { childList: true }); } }, 1000); } // (the wardrobe's sheet is made when it is first opened, a child of the stage)
  // (and one sweep now, for a screen laid out again at another size: tools/ui_fit.js)
  const sweepNow = () => sweep(performance.now(), true);
  return { span, clampX, under, meets, screen, sweepNow, feet, GAP, WORLD };
})();
