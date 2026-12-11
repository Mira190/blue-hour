// A Yamanote train held standing at Shibuya on the track pf_led looks across at (yamanote-n; a service's t2 and t3 are its
// stop at Shibuya) (tools/views/shibuya-rail.json,
// shibuya-saloon.json), for the saloons' stills and costs (tools/saloon_cost.sh, docs/RAIL.md): the timetable searched
// from the clock as it is (the timetable answers near it), and kept for the page, so that every still of a run holds the
// same train at the same moment. EVAL for tools/scramble_shot.js (g: the game); its value, the time held.
const T = g.trains;
let f = null;
// (from 30 s on: a stop under way as the page starts, a phone's clock at 24 s, had no car placed at it)
let f0 = window.__salHeld;
if (f0 != null) f = f0; else for (let t = T.t + 30; t < T.t + 3600 && f == null; t += 0.5) {
  for (const o of T.at(t)) {
    if (o.s.track !== 'yamanote-n' || Math.abs(o.v) > 0.01 || o.tau < 5 || o.t3 == null) continue;
    if (!(o.tau > o.t2 + 4 && o.tau < (o.t2 + o.t3) / 2)) continue;
    f = t; break;
  }
}
window.__salHeld = f;
// (the trains' clock held at the time found while the stills are taken: the harness runs frames while it waits for the levels, and
// a train held at the start of its stop had left by the second still)
// (each frame from the time held: the update given its own time, the clock set back by it first)
if (f != null && !T.__held) { const u = T.update; T.update = function (dt, cam) { T.t = window.__salHeld - dt; return u.call(this, dt, cam); }; T.__held = true; }
// (a phone's cars are fetched late, after the opening's film, wantModels: asked for here, the box models stand in till then)
if (T.wantModels) T.wantModels();
if (f != null) { T.t = f; g.advance(0.5); }
return f;
