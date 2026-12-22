// Who goes first, and how much room is kept: the one place that says so (docs/ROADS.md, "Who goes first"). The traffic
// (actors.js), the junctions (junctions.js), a ride's driver and your car's autopilot (cars.js, rides.js) ask it, each
// about the other, and no rule of precedence is written anywhere else.
//
// The promise every rule here keeps: asked of a pair from either side, exactly one of the two goes. Two that both wait
// stand for good, and two that both go meet. tools/right_of_way_unit.js asks a million pairs both ways round.
'use strict';
window.OERight = (function () {
  const HARD = 4; // (m/s², the braking a car that means to stop uses)
  // how far x stands ahead of c along both headings together: + where o is ahead of c, and the same figure with its sign
  // changed read from o. By c's heading alone, of two nose to nose each read the other as ahead of it and both waited.
  const lead = (c, o) => { const dx = o.x - c.x, dy = o.y - c.y; return dx * (Math.sin(c.h) + Math.sin(o.h)) + dy * (Math.cos(c.h) + Math.cos(o.h)); };
  // of two in one junction's box, + where c has the way over o, - where o has, 0 where the box does not say: a turn across
  // the oncoming traffic gives way to it at a signal, whoever went in first (junctions.js yields, #224); then the first in
  function inBox(c, o) {
    const a = c.mv, b = o.mv;
    if (a.j.sig && a.e && b.e && !!a.e.across !== !!b.e.across && a.a.phase === b.a.phase) return a.e.across ? -1 : 1;
    return c.mvT < o.mvT ? 1 : c.mvT > o.mvT ? -1 : 0;
  }
  // two whose ways meet: car c's way comes into o's box d metres ahead of its bumper, and o's into c's d2 ahead. The one
  // that can no longer stop short of the place goes; then the one in the junction, over one still to come to its line; of
  // two in it, inBox; of two touching, the one in front; then the one nearer the place; at a dead heat the one first in
  // the list (ic, io: the traffic's index, or -1 for a ride or your car)
  function first(c, o, d, d2, ic, io) {
    const cs = (c.v || 0) * (c.v || 0) / (2 * HARD) > d + 0.3, os = (o.v || 0) * (o.v || 0) / (2 * HARD) > d2 + 0.3;
    if (cs !== os) return cs;
    if (c.mv && o.mv && c.mv.j === o.mv.j) { const k = inBox(c, o); return k ? k > 0 : ic < io; }
    if (c.mv && !o.mv && o.toLine > 0) return true;
    if (!c.mv && o.mv && c.toLine > 0) return false;
    if (d < 0.5 && d2 < 0.5) { const a = lead(c, o); if (Math.abs(a) > 0.3) return a < 0; }
    return d < d2 - 0.5 || (Math.abs(d - d2) <= 0.5 && ic < io);
  }
  // two of the traffic stood, each with the other as the one in front of it (braked for, or held by it as it steps): the
  // one that cannot back off goes (cb, ob: whether each can); then the one in a junction; of two in one, inBox; then the
  // one first in the list. Every place that parts such a pair asks this, so that the one each waits on is never the one
  // that waits on it (#312)
  function parts(c, o, cb, ob, ic, io) {
    if (cb !== ob) return ob;
    if (!!c.mv !== !!o.mv) return !!c.mv;
    if (c.mv) { const k = c.mv.j === o.mv.j ? inBox(c, o) : Math.sign(o.mvT - c.mvT); if (k) return k > 0; }
    return ic < io;
  }
  // does car c stand for one of yours (a ride, your car, the helicopter: its id, or any with none given)? Whether it brakes
  // for it on its way or is held by its body as it steps: the second was read by some and not by others, so a car held
  // against your car's flank was a wait nobody saw (issue 286)
  const forYours = (c, id = null) => (c.why === 'you' ? !id || (c.youBy || '').startsWith(id + ' ') : c.why === 'held' && !!c.front && typeof c.front.id === 'string' && (!id || c.front.id === id));
  return { first, parts, forYours };
})();
