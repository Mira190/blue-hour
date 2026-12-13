// A Ginza line train held standing in its station under the M arches (ginza_station in
// tools/views/shibuya-saloon.json), held as tools/saloon_halt.js holds its train, for the saloons' stills.
// EVAL for tools/scramble_shot.js (g: the game); its value, the time held.
const T = g.trains;
// (its stop at Shibuya by name, and searched from a fixed time of the trains' clock: as tools/saloon_halt.js, whose t2 and
// t3 were the first station's, Harajuku on a phone, and whose train held was whichever came after the page had loaded)
const legAt = o => (o.legs || []).find(l => l.h && l.h.st && /^Shibuya/.test(l.h.st.name || '')) || { t2: o.t2, t3: o.t3 };
const standing = o => { const L = legAt(o); return /^ginza/.test(o.s.track) && Math.abs(o.v) < 0.01 && L.t3 != null && o.tau > L.t2 + 4 && o.tau < L.t3 - 20; };
let f = null;
let f0 = window.__salHeldG;
if (f0 != null) f = f0; else for (let t = 1800; t < 1800 + 3600 && f == null; t += 0.5) {
  const L = T.at(t).filter(standing);
  if (L.length) f = t;
}
window.__salHeldG = f;
// (the trains' clock held at the time found while the stills are taken: the harness runs frames while it waits for the levels, and
// a train held at the start of its stop had left by the second still)
// (each frame from the time held: the update given its own time, the clock set back by it first)
if (f != null && !T.__held) { const u = T.update; T.update = function (dt, cam) { T.t = window.__salHeldG - dt; return u.call(this, dt, cam); }; T.__held = true; }
if (f != null) { T.t = f; g.advance(0.5); }
return f;
