// The Scramble's green as a set piece (docs/STORY.md, "The Scramble's green as a set piece"): once in each frame of the
// story, when you stand near the Scramble on foot as its walk comes round.
//   The held breath: from the moment the change to the walk begins (every arm at amber, then all red) to the green, the
//   street's sound let down (audio.js breath) and the goal line stepped back (story.css .green-hush); the cars stop and
//   the crowd stands at the kerbs as they do every cycle. The screens are left as they are.
//   The green: the walk's own calls sound from every corner (walkcalls.js) and the crowd steps off as a wave
//   (actors.js REACT, WAVE_S); the sound comes back up under them.
//   The ride: RIDE_S of a long lens low out on the crossing, looking back at you as you step out with the crowd behind
//   you, laid over the chase view, which runs on underneath
//   and is eased back into without a cut, its heading unbroken. Not when the lens would stand in a wall or behind one,
//   nor while you walk against the crowd (away from the crossing); ended by any change in your steering (a press, a
//   release, the stick turned: holding the walk on as you step out carries you through it).
// None of it in a Stop, a talk, with the camera raised or away from your feet; and once a frame: a second crossing in
// the same frame is the street's as ever.
'use strict';
window.OEGreenSet = (function () {
  const NEAR_M = 45;   // (m from the Scramble's middle: within its kerbs and the pavement round them)
  const RIDE_S = 3.5;  // (s of the ride)
  const RIDE_WAIT = 6;   // (s past its own length a ride begun before the green waits for it, at most)
  const RIDE_LEAD = 0.55; // (s before the green the ride begins: its middle 1.2 s after it, the front row's first steps)
  const HAND_S = 1.6;  // (s over which the chase view is eased back: the lens comes some 16 m, from out on the crossing)
  const FOV = 17;      // (degrees high: a long lens, about 75 mm on a full frame's height)
  const FOV_W = 30;    // (degrees across, at least: a phone held upright keeps the lens's width, not its height)
  const AHEAD_M = 12, SIDE_M = 2.2, LOW_M = 1.0; // (where the lens stands from you: out on the crossing ahead, a little
  // to one side, and how high: you in front, the kerb's crowd behind you stacked by the long lens into one body)
  function create(o) {
    // o: { scramble() -> the Scramble's junction (its own cycle), player, frame() -> the story's frame object while one is
    //      played and you may be staged (no Stop, talk or camera raised; on foot), breath(on), hush(on), input() -> [forward, side]
    //      as you steer now, clear(a, b) -> the share of the line from a to b that is clear, floor(x, y), handBack(s) }
    const done = new WeakSet();
    let st = 'idle', fr = null, ride = null, dir = null, asp = 1.6;
    const tried = new WeakSet(); // (the frames whose ride has been tried: once a frame, whatever came of it) // (asp: the screen's width over its height, as last drawn)
    const log = []; // (what it did, for tools/green_play.js)
    const say = (what, extra) => { log.push(Object.assign({ what, t: performance.now() }, extra || {})); if (log.length > 40) log.shift(); };
    function stop(why) {
      if (st === 'breath') { o.breath(false); o.hush(false); }
      if (ride) { ride = null; o.handBack(HAND_S); say('ride end', { why }); }
      st = 'idle';
    }
    function tick(dt) {
      const f = o.frame(), j = o.scramble(), P = o.player;
      const near = j && f && Math.hypot(P.x - j.x, P.y - j.y) < NEAR_M;
      if (ride) {
        ride.t += dt;
        const i = o.input(), moved = Math.hypot(i[0] - ride.in0[0], i[1] - ride.in0[1]) > 0.5;
        // (its end counted from the green, not from its start: a red held past its time, the crowd and the box still
        // clearing, ran a ride begun before it out in the red, and the wave came after it, then a second ride)
        const over = ride.green != null ? ride.t - ride.green > RIDE_S - RIDE_LEAD : ride.t > RIDE_S + RIDE_WAIT;
        if (!f || moved || over) stop(!f ? 'staged no more' : moved ? 'you steered' : 'its time');
      }
      if (st === 'breath') {
        if (!near) { stop('walked away'); return; }
        // (the ride begins RIDE_LEAD before the green, so that its middle meets the front row's first steps, about 1.2 s after
        // it: begun on the green, the ride was over before the wave reached the lens's view, a crowd standing still)
        const toGreen = j.st === 'r' && j.nxt === 3 ? (j.allred || 2) - j.t : j.ph === 3 && j.st === 'g' ? 0 : Infinity;
        if (!ride && !tried.has(f) && toGreen <= RIDE_LEAD) {
          tried.add(f);
          dir = [j.x - P.x, j.y - P.y];
          const d = Math.hypot(dir[0], dir[1]) || 1; dir = [dir[0] / d, dir[1] / d];
          const going = Math.cos(P.h) * dir[1] + Math.sin(P.h) * dir[0]; // (your heading's share toward the crossing: x is sin, y is cos)
          const side = (P.speed || 0) > 0.6 && going < -0.2 ? null : sideOf(P);
          if (side === null) say('no ride', { why: 'against the crowd' });
          else if (!side) say('no ride', { why: 'no clear place for the lens' });
          else { ride = { t: 0, side, in0: o.input() }; say('ride', { side }); }
        }
        if (j.ph === 3 && j.st === 'g') { // (the green)
          if (ride && ride.green == null) ride.green = ride.t;
          o.breath(false); o.hush(false); st = 'idle'; done.add(fr);
          say('green', { frame: fr && fr.id });
        }
        return;
      }
      if (st === 'idle' && near && !done.has(f) && j.st !== 'g' && j.nxt === 3) { // (the change to the walk has begun)
        st = 'breath'; fr = f; o.breath(true); o.hush(true); say('breath', { frame: f.id });
      }
      if (st === 'idle' && !f && ride) stop('staged no more');
    }
    // the lens's place for side s (1: your right as you face the crossing, -1: left), and what it looks at
    function place(P, s) {
      const rx = dir[1] * s, ry = -dir[0] * s; // (your right of the way across: x, y turned a quarter)
      const near = Math.sqrt(Math.min(1, asp / 1.6)); // (an upright screen: the lens nearer, so that people fill its narrow frame)
      const x = P.x + (rx * SIDE_M + dir[0] * AHEAD_M) * near, y = P.y + (ry * SIDE_M + dir[1] * AHEAD_M) * near;
      const z = Math.max(o.floor(x, y), P.z) + LOW_M;
      return { pos: [x, y, z], look: [P.x, P.y, P.z + 1.3] };
    }
    function sideOf(P) {
      for (const s of [1, -1]) { const q = place(P, s); if (o.clear(q.pos, [P.x, P.y, P.z + 1.2]) > 0.97) return s; }
      return 0;
    }
    // the ride's shot this frame, or null: { pos, look, fov }, tracking you; aspect, the screen's width over its height
    function shot(aspect = 1.6) {
      asp = aspect;
      if (!ride) return null;
      const q = place(o.player, ride.side);
      if (o.clear(q.pos, [o.player.x, o.player.y, o.player.z + 1.2]) < 0.9) { stop('the view shut'); return null; }
      const across = 2 * Math.atan(Math.tan(FOV_W * Math.PI / 360) / aspect) * 180 / Math.PI; // (the height that gives FOV_W across)
      return { pos: q.pos, look: q.look, fov: Math.max(FOV, Math.min(across, 60)) };
    }
    // where the lens stands while it rides, for the crowd to keep clear of it and of its view of you (game.js crowdKeep),
    // as a street's crowd parts round a camera stood in the crossing
    function lens() { if (!ride) return null; const q = place(o.player, ride.side); return q.pos; }
    return { tick, shot, lens, stop, log, scramble: () => o.scramble(), get state() { return ride ? 'ride' : st; }, get rideT() { return ride ? ride.t : -1; }, get rideGreenT() { return ride && ride.green != null ? ride.t - ride.green : -1; }, get done() { return done; } };
  }
  return { create, NEAR_M, RIDE_S };
})();
