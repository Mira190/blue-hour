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
  // the room between a walker's middle and a vehicle's body: STEP_ROOM, the least a step ever leaves (its body, 0.25 m round,
  // just clear), and EASY_ROOM, what it keeps where there is room. A way is looked for with the second, then with the
  // first, and walked with the one it was found with
  const STEP_ROOM = 0.3, EASY_ROOM = 0.7;
  // how deep (x, y) is in the cars' boxes grown by m all round, together
  function depthIn(cars, x, y, m) {
    let deep = 0;
    for (const o of cars) {
      const fx = Math.sin(o.h), fy = Math.cos(o.h), dx = x - o.x, dy = y - o.y, ea = o.half + m - Math.abs(dx * fx + dy * fy), eb = (o.hw || 0.9) + m - Math.abs(-dx * fy + dy * fx);
      if (ea > 0 && eb > 0) deep += Math.min(ea, eb);
    }
    return deep;
  }
  // the side of car o that a step from (x, y) to (nx, ny) goes deeper into (grown by m): its normal, outward, or null
  function faceOf(o, x, y, nx, ny, m) {
    const fx = Math.sin(o.h), fy = Math.cos(o.h), hl = o.half + m, hw = (o.hw || 0.9) + m, at = (px, py) => { const dx = px - o.x, dy = py - o.y; return [dx * fx + dy * fy, -dx * fy + dy * fx]; };
    const [a, b] = at(nx, ny), ea = hl - Math.abs(a), eb = hw - Math.abs(b);
    if (ea <= 0 || eb <= 0) return null;
    const [a0, b0] = at(x, y), e0 = Math.min(hl - Math.abs(a0), hw - Math.abs(b0));
    if (Math.min(ea, eb) <= Math.max(0, e0)) return null;
    // (the side it came in by: the one it was outside of, or the nearer)
    const end = Math.abs(a0) >= hl !== Math.abs(b0) >= hw ? Math.abs(a0) >= hl : ea < eb;
    return end ? [fx * Math.sign(a0 || a || 1), fy * Math.sign(a0 || a || 1)] : [-fy * Math.sign(b0 || b || 1), fx * Math.sign(b0 || b || 1)];
  }
  // q's velocity (vx, vy), less what of its next step goes into the body of a car (each grown by m): on along its side
  function along(cars, q, dt, m) {
    for (const o of cars) {
      const n = faceOf(o, q.x, q.y, q.x + q.vx * dt, q.y + q.vy * dt, m), k = n ? q.vx * n[0] + q.vy * n[1] : 0;
      if (k < 0) { q.vx -= k * n[0]; q.vy -= k * n[1]; }
    }
  }
  // is the straight way from (x0, y0) to (x1, y1) clear of the cars, m kept from each (ahead: and from where one moving will
  // be in two seconds)? One already within that room may graze it 0.08 m deeper, which the step makes good along the car's
  // side: every way called clear is one the step walks (tools/right_of_way_unit.js)
  function wayClear(cars, x0, y0, x1, y1, m, ahead) {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len / 0.2));
    const deep = (o, px, py) => { const fx = Math.sin(o.h), fy = Math.cos(o.h), dx = px - o.x, dy = py - o.y, a = dx * fx + dy * fy, ea = Math.min(a + o.half + m, o.half + m + (ahead ? (o.v || 0) * 2 : 0) - a), eb = (o.hw || 0.9) + m - Math.abs(-dx * fy + dy * fx); return ea > 0 && eb > 0 ? Math.min(ea, eb) : 0; };
    const d0 = cars.map(o => deep(o, x0, y0));
    for (let k = 1; k <= n && cars.length; k++) {
      const px = x0 + (x1 - x0) * k / n, py = y0 + (y1 - y0) * k / n;
      for (let i = 0; i < cars.length; i++) { const e = deep(cars[i], px, py); if (e > d0[i] + (d0[i] > 0 ? 0.08 : 1e-3) || (e > d0[i] + 1e-3 && e > m - 0.1)) return false; }
    }
    return true;
  }
  // does o stand alongside c: going its way or against it, stood, its near end behind c's nose and its body to one side of
  // c's? It is beside c, then, and not ahead of it
  function alongside(c, o) {
    if ((o.v || 0) >= 0.3) return false;
    const fx = Math.sin(c.h), fy = Math.cos(c.h), dx = o.x - c.x, dy = o.y - c.y, a = dx * fx + dy * fy, w = Math.abs(-dx * fy + dy * fx);
    return Math.abs(Math.sin(o.h) * fx + Math.cos(o.h) * fy) > 0.94 && a - o.half < c.half - 0.5 && a + o.half > -c.half && w >= c.hw + (o.hw || 0.9);
  }
  return { first, parts, forYours, alongside, faceOf, along, wayClear, STEP_ROOM, EASY_ROOM, depthIn };
})();
