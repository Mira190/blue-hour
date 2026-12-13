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
  return { span, clampX, GAP };
})();
