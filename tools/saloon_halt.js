// A Yamanote train held standing at Shibuya on the track pf_led looks across at (yamanote-n; a service's t2 and t3 are its
// stop at Shibuya) (tools/views/shibuya-rail.json,
// shibuya-saloon.json), for the saloons' stills and costs (tools/saloon_cost.sh, docs/RAIL.md): the timetable searched
// from the clock as it is (the timetable answers near it), and kept for the page, so that every still of a run holds the
// same train at the same moment. EVAL for tools/scramble_shot.js (g: the game); its value, the time held.
const T = g.trains;
let f = null;
// (from a fixed time of the trains' clock, which starts at nought when the page makes them, not from the clock as it is:
// searched from 'now', the train held was whichever stop came after the page had loaded, so a run held another departure
// of the line from the last, its cars and its passengers' seats other, and saloon_window's ratio moved by a tenth between
// runs of the same code, 1.47 on a runner and 1.61 here (train-4, December 2026). Ten minutes in: past a phone's load,
// and a stop under way as the page starts, a phone's clock at 24 s, had no car placed at it)
const T0 = 1800;
let f0 = window.__salHeld;
if (f0 != null) f = f0; else for (let t = T0; t < T0 + 3600 && f == null; t += 0.5) {
  for (const o of T.at(t)) {
    // (its stop at Shibuya by name: t2 and t3 are a run's halt at the trains' first station, which on a phone's district
    // is Harajuku, so a phone held a train there, out of the view, and measured whichever train went by at Shibuya)
    const L = o.legs && o.legs.find(l => l.h && l.h.st && /^Shibuya/.test(l.h.st.name || ''));
    if (o.s.track !== 'yamanote-n' || Math.abs(o.v) > 0.01 || o.tau < 5 || !L || L.t3 == null) continue;
    if (!(o.tau > L.t2 + 4 && o.tau < (L.t2 + L.t3) / 2)) continue;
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
