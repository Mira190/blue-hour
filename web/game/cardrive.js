// cardrive.js: a part of the game cut out of game.js (tools/cut.js; docs/SEAMS.md, "The cut of game.js").
// `g` is the rest of the game, by name. What this part asks of it:
//   A, CR, DSM, G, H, KEEP, PLAYER_LOOKS, angDiff, assist, assistStep, blendFrom, bounds, bumpCar, cam, camera,
//   carCall, carCome, carStyle, cars, carsHeld, cine, clock, clockT, crowd, dlg, driverWhy, earlyLamps, fares,
//   footNet, groundZ, handGhost, handGhostT, heli, heliOnRoad, hero, jacked, junctions, k, koban, lateBusy,
//   leftCars, levelHold, lib, lineGround, makeRig, marks, msteer, myCar, nav, npcs, overture, ownCar, parkWait,
//   photo, pilot, pilotOff, pilotStep, placeNear, player, playing, posts, prepLook, preps, pursuit, rail, realCast,
//   ride, roadNet, rwOf, save, scene, stage, stageH, stageW, taken, taking, touch, viewBlend, vlib, voice, walk,
//   warmFor, world
// and what it gives back:
//   CARS_OK, SCR_AT, SCR_BOX, backInLeft, boxesMeet, bringCar, carAim, carBoxes, carCfg, carComing, carMark, carOffer,
//   carStep, carToTake, doorAt, driveTo, enterCar, exitCar, farePlaces, fareRoute, headlamp, inScramble, keepSign,
//   kerbNear, offCar, parkLater, parkMyCar, pickupNear, placeOf, postsNear, prepFor, resetCar, rideSeat, roads, rq,
//   sprayCars, stOf, stepOut, takeCar, takenTick, ways
'use strict';
window.OEGameCarDrive = function (g) {
  // ------------------------------------------------------------ cars: your own, taxis and rides (cars.js)
  // Your car waits at the kerb near the start (game.vehicles.car: { model, colour, accent, seat }; the supercar unless a city says) and
  // stays where you leave it; the phone brings it to you. Raise your hand at the kerb (Y) and a
  // taxi pulls in: the nearest free one coming your way, or one from round the corner. Or order
  // a ride on the phone (N), as the ride apps of the city sandbox games do: say where first, and a private-hire
  // car comes to your side of the street. You get in the back (a taxi driver asks where to), and
  // the driver takes you by road, talking about what you pass, as a local would. F skips
  // the trip, as those games do. Whichever it is arrives within half a minute: it sets out from a
  // street chosen so the trip, timed by driving it in a dry run, takes 14 to 25 s, and it drives
  // briskly while it is well out of your sight. The phone shows it coming as a ride app does: the
  // car on the map moving along its route to the pick-up, and the time it will take.
  const keepSign = g.KEEP === 'left' ? 1 : -1, kerbSeat = g.KEEP === 'left' ? 'rear_left' : 'rear_right';
  // the seat you take in a ride: behind the driver's mate, on the kerb side; in a car with no back seat (the story sends your
  // own two-seat supercar round), the front one beside the driver, on the kerb side too. (#94: it fell back to the driver's
  // own seat, where the chauffeur sits, and you got in and out on the side of the traffic, in the lane beside the car.)
  const rideSeat = o => (o.C.seats[kerbSeat] ? kerbSeat : o.C.seats.passenger ? 'passenger' : 'driver');
  const CARS_OK = !!(g.vlib && g.vlib.cars && Object.values(g.vlib.info.cars.models).some(m => m.seats));
  const carCfg = Object.assign({ model: 'Car_Super', colour: '#0b0d11', accent: '#d9a441', seat: '#6e4228' }, (g.G.vehicles || {}).car);
  if (g.vlib && g.vlib.info.cars && !g.vlib.info.cars.models[carCfg.model]) carCfg.model = 'Car_Hatch';
  // the ways you can actually go, on foot, by road and in the air (route.js), worked out in slices behind the title
  // (gentle, a quarter of the main thread by its slices, while nothing reads the routes and something else wants the thread: behind
  // the title, through the way in (the crane down, the arrival, a shot, a talk up) when the player cannot walk yet, and while a
  // picture asked for now waits to be sent (world.js uploadUrgent: your car's, made at the walk's start). At full pace in 10 ms
  // slices one after another, the build held those pictures' slots, and your car's were sent 20 s after they were asked for
  // on a slow runner, walk4 on train-3, December 2026)
  const ways = OERoute.create({ nav: g.nav, footNet: g.footNet, roadNet: g.roadNet, DSM: g.DSM, helipads: g.G.helipads, lifts: g.G.lifts || [], ground: g.lineGround, gentle: () => !g.playing || !!g.arriving || !!(g.cine && g.cine.active) || !!(g.dlg && g.dlg.open) || !!(OEWorld.uploadUrgent && OEWorld.uploadUrgent()) }); // (built gently behind the title, at full pace once the player is in: route.js slice)
  g.roadNet.avoid = ways.drive;
  // (a street whose lane has room for no vehicle anywhere along it, by the width pass above, is one a car can't
  // get along, as one the data runs through a building is: kept off by the traffic and the routes alike, #202)
  for (let i = 0; i < g.roadNet.L.length; i++) if (g.roadNet.fit[i] === 0) ways.drive[i] = 1;
  const groundZ0 = (x, y) => { const f = g.nav.floorAt(x, y, Math.max(0, g.nav.terrain(x, y)) + 1); return f ? f.z : null; };
  // where the traffic is going (trips.js): out to the main roads' ends at the map's edge, or into town, to the streets
  // by the places the map names, the wharves and where you start; into town in the morning, out in the evening
  if (window.OETrips) g.junctions.setTrips(OETrips.create(g.roadNet, { avoid: ways.drive, parkable: i => g.cars.kerbLo(i) > 0, slow: i => (g.roadNet.fit && g.roadNet.fit[i] < 9 ? 2.5 : 1), // (a street a facade narrows: Fushimi Inari's and Higashiyama's lanes, jammed nose to nose)
     hour: () => { try { return g.clock.min / 60; } catch (e) { return 12; } }, // (the clock is set up further down)
    centres: [g.G.start.at].concat((g.G.travel || []).map(t => t.at), g.G.wharves.map(w => w.terminal), Object.values(g.scene.labels || {})).filter(Boolean).map(p => [p[0], p[1], p[2] ?? groundZ0(p[0], p[1])]) }));
  const roads = OECars.router(g.roadNet, { avoid: ways.drive }), headlamp = CARS_OK ? g.earlyLamps.head : null, rq = {};
  if (!CARS_OK) g.world.remove(g.earlyLamps.head, g.earlyLamps.head.target);
  // a pose at the kerb of a place on the roads (router.place), facing the way it goes
  function kerbPose(pl, off) {
    g.roadNet.at(pl.line, pl.s, rq);
    const hx = rq.hx * pl.dir, hy = rq.hy * pl.dir;
    const l0 = g.roadNet.L[pl.line];
    let k = off ?? OECars.kerbOf(l0.c, l0.cw);
    // (its outer side inside the asphalt the street's class draws, street_ground.py's half width: kerbOf's 4.4 m on a
    // street drawn 4.5 m out stood half the car on the kerb wherever no hero level draws the ground: docs/ROADS.md, the first drive)
    if (off == null) k = Math.max(OECars.LANE, Math.min(k, g.rwOf(l0) / 2 - 0.95 - 0.25));
    // (where a hero level draws the carriageway, pulled in only as far as its kerb, never over it onto the paving: by the
    // west exit Jingu-dori's one lane took your car 4.4 m out, onto the footway, as the rides were by Hachiko, #54)
    if (off == null && g.nav.carriageway) {
      const min = Math.min(k, OECars.LANE), fits = kk => { const lat = (kk + 1.1) * keepSign; for (const a of [-2.3, 0, 2.3]) if (g.nav.carriageway(rq.x + hx * a - hy * lat, rq.y + hy * a + hx * lat) === false) return false; return true; };
      while (k > min && !fits(k)) k -= 0.2;
      k = Math.max(k, min);
    }
    k *= keepSign;
    // (the floor a car's wheels take there, within a kerb of the road's own height: never a planter's or a plinth's top by it)
    const x = rq.x - hy * k, y = rq.y + hx * k, f = g.nav.floorAt(x, y, rq.z + 0.3 + OECars.CAR_STEP - g.nav.STEP);
    return { x, y, z: f ? f.z : rq.z, h: Math.atan2(hx, hy) };
  }
  // a place on the roads moved along its street clear of a scramble: no stopping within 5 m of its
  // crosswalks (Japan's Road Traffic Act, art. 44), where its crowd masses at the kerb and surges out
  // (the crosswalks, each its two ends; a car's centre within 5 m and its half-length of one is too close)
  const SCR_AT = [].concat(...g.junctions.J.filter(j => j.scramble && j.spans && j.spans.length).map(j => j.spans));
  const nearSpan = (x, y, r) => SCR_AT.some(w => {
    const ex = w[3] - w[0], ey = w[4] - w[1], t = Math.max(0, Math.min(1, ((x - w[0]) * ex + (y - w[1]) * ey) / (ex * ex + ey * ey || 1)));
    return Math.hypot(x - w[0] - ex * t, y - w[1] - ey * t) < r;
  });
  // (and the box between them: out to the farthest crosswalk's middle)
  const SCR_BOX = g.junctions.J.filter(j => j.scramble && j.spans && j.spans.length).map(j => ({ x: j.x, y: j.y, r: Math.max(...j.spans.map(w => Math.hypot((w[0] + w[3]) / 2 - j.x, (w[1] + w[4]) / 2 - j.y))) }));
  const inScramble = (line, s) => { g.roadNet.at(line, s, rq); return nearSpan(rq.x, rq.y, 7.5) || SCR_BOX.some(j => Math.hypot(rq.x - j.x, rq.y - j.y) < j.r); };
  function offScramble(pl, room = false) { // (room: a car to drive off from it, the spot with road ahead first; a pick-up, the nearest)
    if (!pl || !SCR_AT.length || (!inScramble(pl.line, pl.s) && !(room && inScramble(pl.line, Math.max(0, Math.min(g.roadNet.L[pl.line].len, pl.s - 15 * pl.dir)))))) return pl;
    // (the nearest clear spot either way, the one with road ahead to drive off along first)
    const L = g.roadNet.L[pl.line].len, found = [];
    const clear = s => !inScramble(pl.line, s) && (!room || !inScramble(pl.line, Math.max(0, Math.min(L, s - 15 * pl.dir)))); // (a car: and the kerb behind it, room for a taxi to pull in there)
    for (const sg of [1, -1]) for (let d = 3; d <= 90; d += 3) {
      const s = pl.s + d * sg;
      if (s < 3 || s > L - 3) break;
      if (clear(s)) { found.push({ s, d, room: pl.dir > 0 ? L - s : s }); break; }
    }
    if (!found.length) return pl;
    found.sort((a, b) => (room ? (b.room > 25) - (a.room > 25) : 0) || a.d - b.d);
    g.roadNet.at(pl.line, found[0].s, rq);
    return Object.assign({}, pl, { s: found[0].s, x: rq.x, y: rq.y, z: rq.z });
  }
  // where to be picked up near (x, y): the nearest kerb within reach that is clear of a scramble, on
  // this street or one round it (a taxi never pulls in on a scramble's crosswalks or in its box)
  // (in a junction's box: a piece it has for its own, or nearer either end of a piece than the junction's stop line there
  // and a car's half length. A car is never stopped there: given a pick-up 1.5 m into a piece, inside junction 802's box by
  // the Scramble, the ride stopped short of the box beside Hachiko's rail, where nobody had looked for a rail, and the door
  // opened onto it; ride_rails failed so on the runners, main red)
  function inBox(line, s) {
    const J = g.junctions, L = g.roadNet.L[line];
    if (!L || (J.inner && J.inner(line))) return !!L;
    for (const end of [0, 1]) { const a = J.armBy(line, end); if (a && (end ? L.len - s : s) < (a.back || 0) + 3) return true; }
    return false;
  }
  const offLimits = (line, s) => (SCR_AT.length && inScramble(line, s)) || inBox(line, s);
  function pickupNear(x, y, z, within) {
    const pl = roads.place(x, y, within, keepSign, z);
    if (!pl || !offLimits(pl.line, pl.s)) return pl;
    let best = SCR_AT.length && inScramble(pl.line, pl.s) ? offScramble(pl) : pl, bd = offLimits(best.line, best.s) ? Infinity : Math.hypot(best.x - x, best.y - y);
    // (out as far as the caller looks, nearest first: round Scramble Square's east side every kerb within 40 m is by a junction)
    for (let r = 6; r <= within && bd > r; r += 6) for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, q = roads.place(x + Math.sin(a) * r, y + Math.cos(a) * r, 6, keepSign, z);
      if (!q || offLimits(q.line, q.s)) continue;
      g.roadNet.at(q.line, q.s, rq); // (going the way that keeps you on its kerb side)
      q.dir = g.roadNet.L[q.line].ow || (((x - rq.x) * -rq.hy + (y - rq.y) * rq.hx) * keepSign >= 0 ? 1 : -1);
      const d = Math.hypot(q.x - x, q.y - y);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }
  // the kerb near (x, y) at about height z, a few metres along the road (so a car isn't put on top of
  // you), at a spot where your car is clear of the traffic, the lamp posts and the trees
  const scrambleJ = g.junctions.J.filter(j => j.scramble);
  // would a car of half length hl and half width hw stand wedged at pose { x, y, z, h }: its body in a wall (the three
  // circles down it that the walls push, cars.js drive), or part of it over a ledge higher than a kerb (cars.js ledgesUnder)
  function wedged(pose, hl, hw) {
    const fx = Math.sin(pose.h), fy = Math.cos(pose.h);
    for (const o of [hl - hw, 0, hw - hl]) {
      const cx = pose.x + fx * o, cy = pose.y + fy * o, q = g.nav.push(cx, cy, pose.z, hw + 0.04, 1.6);
      if (Math.hypot(q.x - cx, q.y - cy) > 0.05) return true;
    }
    return OECars.ledgesUnder(g.nav, pose, hl, hw) > 0;
  }
  // Whether a car of half length hl and half width hw can stand at a pose with nothing of the street in its body: the
  // walls and ledges (wedged), the lamp posts, signals and trunks (posts), and a hero level's guard rails (nav.fenceHit,
  // which the car's own queries of the world leave out, so that a rail beside the kerb is no wall it is wedged against;
  // a rail through the bonnet is another thing: the owner's still of 27 November 2026, your car called to the kerb by the
  // scramble with the rail and a post through it). traffic: the cars standing or going there too. Every place a car is
  // set down at the kerb is asked this, and one that fails it is never used, however far the search has to go
  function parkClear(pose, hl, hw, traffic = true) {
    if (traffic && g.cars.footprint(pose.x, pose.y, pose.z, pose.h, hl, hw, 0.3) > 0) return false;
    if (wedged(pose, hl, hw)) return false; // (not into a wall nor half over a ledge a car cannot climb: it would stand there wedged)
    const fx = Math.sin(pose.h), fy = Math.cos(pose.h);
    let hit = false;
    g.posts.near(pose.x, pose.y, hl + 1, p => {
      const dx = p.x - pose.x, dy = p.y - pose.y;
      if (Math.abs(dx * fx + dy * fy) < hl + p.r + 0.2 && Math.abs(-dx * fy + dy * fx) < hw + p.r + 0.2) hit = true;
    }, pose.z);
    if (hit) return false;
    if (g.nav.fenceHit) { // (the body as circles along it, and its four corners; from the sills to the roof)
      const zlo = pose.z + 0.15, zhi = pose.z + 1.3, run = Math.max(0, hl - hw), r = hw - 0.05;
      for (const o of [-run, -run / 2, 0, run / 2, run]) if (g.nav.fenceHit(pose.x + fx * o, pose.y + fy * o, r, zlo, zhi)) return false;
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const u = a * (hl - 0.2), v = b * (hw - 0.2);
        if (g.nav.fenceHit(pose.x + fx * u + fy * v, pose.y + fy * u - fx * v, 0.18, zlo, zhi)) return false;
      }
    }
    return true;
  }
  function kerbNear(x, y, z, ahead = 9, within = 250) {
    const pl0 = offScramble(roads.place(x, y, within, keepSign, z), true);
    if (!pl0) return null;
    const M = CARS_OK && g.vlib.info.cars.models[carCfg.model], half = M ? M.length_m / 2 : 2.2, hw = M ? M.width_m / 2 : 0.9;
    const along = (pl, s0) => {
      const L = g.roadNet.L[pl.line].len;
      // (not in a junction, nor so close to one that the traffic turning through it can't get round: at Hong
      // Kong's start it was parked at a junction's mouth, and every car behind waited on it for good, issue 128;
      // 12 m clear of one ahead, and 18 m of one behind, where a taxi hailed from beside it pulls in)
      const l0 = g.roadNet.L[pl.line], n0 = l0.pts.length / 3, jn = k => (g.roadNet.nodes.get(g.roadNet.key(l0.pts[3 * k], l0.pts[3 * k + 1])) || []).length > 2;
      const back = d => half + (d ? 18 : 12), nearJ = s => g.junctions.inner(pl.line) || (jn(0) && s < back(pl.dir > 0)) || (jn(n0 - 1) && L - s < back(pl.dir < 0));
      for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12, 18, -18, 24, -24, 30, -30, 36, -36]) {
        const q = Object.assign({}, pl, { s: Math.max(3, Math.min(L - 3, s0 + d * pl.dir)) });
        if (SCR_AT.length && (inScramble(q.line, q.s) || inScramble(q.line, Math.max(0, Math.min(L, q.s - 15 * q.dir))) || (q.dir > 0 ? L - q.s : q.s) < 12)) continue; // (not back by the scramble's crosswalks, nor the kerb behind it; and with road ahead to drive off along)
        if (nearJ(q.s)) continue;
        const pose = kerbPose(q);
        if (scrambleJ.some(j => Math.hypot(j.x - pose.x, j.y - pose.y) < 36)) continue; // (not at the mouth of a scramble, its crowd crossing every way)
        if (parkClear(pose, half, hw)) return { pl: q, pose };
      }
      return null;
    };
    let got = along(pl0, pl0.s + ahead * pl0.dir);
    // (by a scramble, its street too short for all that, or a short piece between two junctions: the streets round,
    // ring by ring, and in each ring the place nearest you, not the first found going round it. Nothing that fails
    // parkClear is ever the answer: where nowhere near is clear, null, and the caller says so)
    for (let r = 15; r <= 120 && !got; r += 15) {
      let best = null, bestD = Infinity;
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2, q = roads.place(x + Math.sin(a) * r, y + Math.cos(a) * r, 8, keepSign, z);
        const c = q && q.line !== pl0.line ? along(q, q.s) : null;
        const d = c ? Math.hypot(c.pose.x - x, c.pose.y - y) : Infinity;
        if (d < bestD) { best = c; bestD = d; }
      }
      got = best;
    }
    return got;
  }
  // where a car is on the roads, going the way it faces
  function placeOf(st) {
    const pl = roads.place(st.x, st.y, 60, keepSign, st.z);
    if (!pl) return null;
    g.roadNet.at(pl.line, pl.s, rq);
    pl.dir = Math.sin(st.h) * rq.hx + Math.cos(st.h) * rq.hy >= 0 ? 1 : -1;
    return pl;
  }
  // a route by road from place a to the kerb nearest (x, y) that a road from a reaches: at about height
  // z (the ground's there), else at any height within 800 m (in a park, a castle's grounds); never one
  // on a piece of road cut off from a's streets (a drive mapped at a building's level), which no
  // route reaches (cars.js router group)
  function driveTo(a, x, y, z = g.groundZ(x, y)) {
    const g_ = roads.group(a.line), b = (z != null && roads.place(x, y, 300, keepSign, z, g_)) || roads.place(x, y, 800, keepSign, null, g_);
    return b && (roads.route(a, b, 30000) || roads.route(a, Object.assign({}, b, { dir: -b.dir }), 30000));
  }
  // your car's model comes after the game can be played (issue 335): parked where it was to be as soon as it has
  // come, fetched then (afterPlayable) or at once when asked for later
  const sprayCars = [];
  const parkLater = () => g.vlib.loadCars().then(() => OEWorld.turn()).then(() => { // (in a frame's turn of its own, not beside the cars' upgrade: world.js turn)
    const p = g.parkWait; g.parkWait = null;
    if (!(p && g.vlib.carsFull) || g.myCar) return;
    parkMyCar(p);
    const g_ = g.myCar && g.myCar.C.group; // (shown once its shaders are compiled and its textures sent, not compiled in the frame that draws it)
    // (now: at the head of the pictures' queue, before even the levels' first, as a taken car's (prepCar); not behind the
    // whole city's, which is a minute and more long while the walk sets out on a slow GPU: your car was not there to be
    // called in its first minute, issue 289. Shown whole or not at all, as any model marked whole: world.js gate)
    if (g_) { g_.visible = false; g.warmFor(g_, { now: true }).catch(() => {}).then(() => { g_.visible = true; }); }
  });
  function parkMyCar(pose) {
    if (g.pilot) g.pilotOff(); // (moved by the phone, the map or R: the autopilot's way is no longer its way)
    if (!CARS_OK || !g.vlib.info.cars.models[carCfg.model]) return;
    if (!g.myCar && !g.vlib.carsFull) { g.parkWait = pose; if (!g.carsHeld) parkLater(); return; }
    if (!g.myCar) {
      const C = OECars.car(g.world, g.vlib, carCfg.model, { colours: { paint: carCfg.colour, band: carCfg.accent, seat: carCfg.seat }, keep: g.KEEP });
      g.myCar = { C, D: OECars.drive(C, g.nav, pose) };
      g.carStyle();
    }
    Object.assign(g.myCar.D.st, { x: pose.x, y: pose.y, z: pose.z, h: pose.h, vx: 0, vy: 0, v: 0, speed: 0, r: 0, vz: 0, steer: 0, air: false, pitch: 0, roll: 0 });
    g.myCar.C.place(pose.x, pose.y, pose.z, pose.h); // there already behind the title
  }
  const stOf = o => (o.D ? o.D.st : o.drv.st);
  // the ground beside a seat's door (o: your car or a ride)
  function doorAt(o, seat) {
    const C = o.C, st = stOf(o), p = C.seats[seat] || C.seats.driver, fx = Math.sin(st.h), fy = Math.cos(st.h);
    const l = Math.sign(p.x || 1) * (C.hw + 0.55), f = p.z + 0.2;
    return { x: st.x + fx * f - fy * l, y: st.y + fy * f + fx * l };
  }
  // how far (x, y) is from the side of a car
  function offCar(o, x, y) {
    const st = stOf(o), fx = Math.sin(st.h), fy = Math.cos(st.h), dx = x - st.x, dy = y - st.y;
    return Math.hypot(Math.max(0, Math.abs(dx * fx + dy * fy) - o.C.half), Math.max(0, Math.abs(-dx * fy + dy * fx) - o.C.hw));
  }
  // the cars near (x, y) as boxes (cars.js), less one (the one you are in)
  // the cars of the traffic your car was handed back overlapping (the autopilot's car is carried along its driver's line,
  // and on a tight corner beside one it can be a little into it): left out of your car's collisions until the two are
  // apart, 3 s at most, rather than shoved out of each other at once, a jump of 2 m mid-corner (#399)
  function boxesMeet(b, o) {
    const st = o.D.st, fx = Math.sin(st.h), fy = Math.cos(st.h), bx = Math.sin(b.h), by = Math.cos(b.h), dx = b.x - st.x, dy = b.y - st.y;
    for (const [px, py] of [[fx, fy], [-fy, fx], [bx, by], [-by, bx]]) {
      const ra = o.C.half * Math.abs(fx * px + fy * py) + o.C.hw * Math.abs(-fy * px + fx * py), rb = b.hl * Math.abs(bx * px + by * py) + b.hw * Math.abs(-by * px + bx * py);
      if (Math.abs(dx * px + dy * py) >= ra + rb) return false;
    }
    return true;
  }
  function carBoxes(x, y, r, but = null) {
    const out = [];
    for (const c of g.cars.live) if (c.line >= 0 && Math.abs(c.x - x) < r + c.half && Math.abs(c.y - y) < r + c.half) {
      const b = OECars.boxOf(c, c.half, c.hw || 0.9, c.top || 1.5);
      b.onHit = () => g.cars.stop(c);
      b.car = c;
      if (g.handGhost && g.clockT - g.handGhostT > 3) g.handGhost = null;
      if (but === g.myCar && g.handGhost && g.handGhost.has(c)) { if (boxesMeet(b, g.myCar)) continue; g.handGhost.delete(c); } // (handed back into it: passed through until apart)
      out.push(b);
    }
    for (const o of [g.myCar, g.ride, ...g.leftCars, ...(g.pursuit ? g.pursuit.cars() : [])]) if (o && o !== but && Math.hypot(stOf(o).x - x, stOf(o).y - y) < r + 5) { const b = (o.D || o.drv).box(); if (o.chase) b.onHit = by => g.pursuit.touch(o, by); out.push(b); } // (and a pursued taxi or bicycle: solid to your car, a bump into it, and only into it, the chase's end: pursuit.js touch, jolt)
    // (and the helicopter's hull, cabin and tail boom, wherever it stands or hovers within reach, unless you are in it: a
    // walker, a guide dog and a car are kept out of it as out of a car; nothing kept anyone out of it before)
    if ((g.heli.group.visible || g.heliOnRoad()) && g.player.mode !== 'heli' && Math.hypot(g.heli.st.x - x, g.heli.st.y - y) < r + 8) for (const b of g.heli.boxes()) out.push(b);
    if (g.rail && g.rail.gateBoxes) for (const b of g.rail.gateBoxes(x, y, r)) out.push(b); // (and a closed crossing's arms)
    return out;
  }
  // the lamp posts and trunks near (x, y), for a car to hit
  function postsNear(x, y, r) { const out = []; g.posts.near(x, y, r, q => { if (!q.soft) out.push(q); }); return out; } // (not a loose thing's: your car moves it, loose.js)
  // the people near (x, y), for a car to stop for
  function peopleNear(x, y, r) {
    const out = [];
    for (const p of g.crowd.P) if (p.line >= 0 && Math.abs(p.x - x) < r && Math.abs(p.y - y) < r) out.push({ x: p.x, y: p.y, z: p.z, onHit: () => { p.pause = Math.max(p.pause, 1.5); } });
    for (const n of g.npcs) if (Math.abs(n.x - x) < r && Math.abs(n.y - y) < r) out.push({ x: n.x, y: n.y, z: n.z });
    return out;
  }
  // into your car (walk round to the driver's door first), and out again
  function enterCar() { // (E and you are in the driver's seat, as for a ride: no walk to the door first)
    g.player.auto = null; g.player.speed = 0;
    g.player.mode = 'car'; g.player.vehicle = g.myCar;
    g.myCar.C.sit(g.player.rig, 'driver');
    if (g.myCar.C.doorFor) g.myCar.C.doorFor(0.6); // (its door open as you get in, and shut behind you: issue 288)
    if (headlamp) g.myCar.C.carry(headlamp);
    const turn = Math.abs(g.angDiff(g.myCar.D.st.h, g.cam.yaw));
    g.cam.mode = 'chase'; g.cam.dist = 7.5; g.cam.pitch = 0.2; g.cam.yaw = g.myCar.D.st.h;
    g.blendFrom(0.8 + turn * 0.16, true); // (round behind the car from where you stood, not swung through it in a frame or two; longer the farther round)
    g.A.thump();
    if (!g.walk) g.H.toast(g.touch ? OEI18n.t('game.car.in.touch')
      : g.msteer && g.msteer.enabled ? OEI18n.t('game.car.in.mouse')
      : OEI18n.t('game.car.in.keys'));
    else if (g.msteer && g.msteer.enabled) g.H.toast(OEI18n.t('game.car.mouse.hint')); // (on the walk too, once the setting is chosen)
  }
  // out of a car onto the ground beside a door, on foot again
  function stepOut(o, seat, at = null) {
    const st = stOf(o), d = !at && doorAt(o, seat), p = at || g.placeNear(d.x, d.y, st.z + 0.5, carBoxes(st.x, st.y, 12));
    if (!p) return false;
    if (seat === 'driver' && o.C && o.C.doorFor) o.C.doorFor(0.6); // (out through its door: open, and shut after you)
    o.C.body.remove(g.player.rig.root); g.world.add(g.player.rig.root);
    g.player.rig.root.scale.setScalar(1); // (a seat too low for you made you a little smaller: cars.js sit)
    g.player.rig.legRake = g.player.rig.reach = null;
    g.player.mode = 'foot'; g.player.vehicle = null; g.player.speed = 0; g.player.ground = true; g.player.vz = 0;
    [g.player.x, g.player.y, g.player.z] = p;
    g.player.h = st.h;
    g.player.rig.root.visible = true;
    const inside = g.cam.mode === 'cabin';
    if (inside) g.cam.mode = 'chase';
    g.cam.dist = 6.5; g.camera.up.set(0, 1, 0);
    // (the head it looks at drops from the seat to yours beside the door; from the cabin view a cut to outside, as a film
    // cuts, where a move went out through the roof or the pillar beside you)
    if (inside) g.viewBlend.t = 1; else g.blendFrom(0.6, true);
    if (headlamp) o.C.drop(headlamp);
    g.A.car(0, 0, 0); g.A.skid(0); g.A.thump();
    return true;
  }
  function exitCar() {
    if (g.myCar.D.st.speed > 1.5) { g.H.toast(OEI18n.t('game.car.stop_first')); return; }
    if (!stepOut(g.myCar, 'driver')) { g.H.toast(OEI18n.t('game.car.no_room')); return; }
    g.save();
  }
  function resetCar() { // back on the road, the right way up
    const k = kerbNear(g.myCar.D.st.x, g.myCar.D.st.y, g.myCar.D.st.z, 0);
    if (k) { parkMyCar(k.pose); g.H.toast(OEI18n.t('game.car.reset')); }
  }
  // On the walk, a car of the traffic standing still (at a red, in a queue) is yours for the taking: E at its side and its
  // driver is out of the seat, startled, and calls after you, and you are at the wheel (taken.js: the driver, and the
  // street that notices). The traffic's car is lifted out of its slot (cars.take, as a hailed taxi is) and a whole car of
  // its model and paint stands where it stood. Your own car stays parked where it was (leftCars) until you are far from
  // it, then waits out of sight; C calls it back as ever. A car you take and leave stays where you left it, and is yours
  // again with E, until you are far from it and it goes. Within sight of the koban its officer notices (koban.js).
  const LEFT_GONE_M = 160;
  // a car of the traffic you could take from where you stand: still (or all but), within r of its side; the nearest (of
  // only, when it is given: that car or none)
  function carToTake(r = 1.4, vMax = 0.4, only = null) {
    if (!g.walk || g.player.mode !== 'foot' || g.player.auto || !CARS_OK || !g.vlib.carsFull || !g.myCar) return null;
    let best = null, bd = r;
    for (const c of only ? [only] : g.cars.live) {
      if (c.line < 0 || c.bus || Math.abs(c.v) > vMax || Math.abs(c.z - g.player.z) > 2 || Math.abs(c.x - g.player.x) > r + 6 || Math.abs(c.y - g.player.y) > r + 6) continue;
      const d = offCar({ C: { half: c.half, hw: c.hw || 0.9 }, D: { st: c } }, g.player.x, g.player.y);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  // The car the prompt offers, kept while you reach for it. The prompt is drawn from one frame's offer and E is read in a
  // later one: a car standing in a queue that its light let go in between was offered, and E then found nothing and left
  // you on foot beside it (the walk's check on a phone and at 800x500, issue 315). So the car offered stays offered while
  // it is only starting off, within TAKE_KEEP_M of its side and under TAKE_KEEP_V (a hand on its door: takeCar stops it,
  // cars.stop); a car still within TAKE_M of you is offered first, as before
  const TAKE_M = 1.4, TAKE_V = 0.4, TAKE_KEEP_M = 2.2, TAKE_KEEP_V = 2.5;
  let offered = null;
  function carOffer() {
    return (offered = carToTake(TAKE_M, TAKE_V) || (offered && carToTake(TAKE_KEEP_M, TAKE_KEEP_V, offered)) || null);
  }
  function parkLeft(o) { // (a car you leave: its lamps out, where it stands, kept off the traffic's way and yours)
    const st = o.D.st;
    Object.assign(st, { vx: 0, vy: 0, v: 0, speed: 0, r: 0, steer: 0 });
    o.C.place(st.x, st.y, st.z, st.h, st.pitch || 0, st.roll || 0);
    if (o.C.doorTo) o.C.doorTo(0); // (and its door shut: a car left is animated no more, and one left open stayed open)
    o.C.animate(o.C.hasDoor ? 1 : 0, { v: 0, h: st.h, steer: 0, brake: false, signal: 0, night: 0, on: false, inside: false });
    if (!g.leftCars.includes(o)) g.leftCars.push(o);
  }
  // No wait at E. The whole car, with its driver at the wheel, is made out of sight and its shaders compiled and its
  // pictures sent (warmFor) while you walk up to it: within PREP_M of a car standing still, or slowing to stand, in the
  // traffic. A car of new materials shown at once is held by the draw gate while anything else new comes into the frame
  // (world.js, the cap), and at the wheel something always does: made at the press of E it stood undrawn round you for
  // seconds on a software renderer, and the stills at 3 s still had no car. Made as you come near, it is ready before you
  // reach the door; E beside it swaps it in that frame. The last two made are kept (a queue's cars are mostly a few
  // models in a few paints: walking along it costs a compile only for what is new), the rest let go.
  const PREP_M = 6, PREP_KEEP = 2;
  const carKey = c => `${c.model}|${c.hex}|${c.taxi ? 1 : 0}`;
  function driverFor(C) { // (one of the street's own people at the wheel: the map's real cast the near crowd is drawn as
    // (realCast, R_ avatars in their own clothes), else one of the far crowd's characters, as a ride's driver is)
    if (!g.lib || !g.lib.tpl) { g.driverWhy = 'no people yet'; return null; }
    const real = (g.realCast() || []).filter(n => g.lib.tpl[n] && !g.PLAYER_LOOKS[n]).map(n => ({ character: n }));
    const names = Object.keys(g.lib.tpl).filter(n => !g.PLAYER_LOOKS[n] && g.lib.info.characters[n]);
    for (let k = 0; k < 4 && (real.length || names.length); k++) {
      const look = real.length ? real[Math.floor(Math.random() * real.length)] : OEPeople.randomLook(g.lib, names[Math.floor(Math.random() * names.length)], g.CR.style);
      const rig = g.makeRig(look);
      if (!rig || !rig.root || rig.pending) { g.driverWhy = `no rig for ${look.character}`; return null; }
      C.sit(rig, 'driver');
      if (!(C.clearance && C.clearance(rig, 'driver') < 0)) { g.driverWhy = ''; return rig; } // (one standing out through the roof: another)
      if (rig.root.parent) rig.root.parent.remove(rig.root);
      g.driverWhy = `${look.character} through the roof (${C.clearance(rig, 'driver').toFixed(2)} m)`;
    }
    if (!real.length && !names.length) g.driverWhy = `nobody of the cast loaded (${Object.keys(g.lib.tpl).length} characters)`;
    return null;
  }
  function prepCar(c) {
    const C = OECars.car(g.world, g.vlib, c.model, { colours: { paint: c.hex, seat: c.taxi ? '#2b2d30' : '#b9ae9c' }, keep: g.KEEP });
    C.group.visible = false; C.place(c.x, c.y, c.z, c.h);
    const p = { key: carKey(c), C, driver: driverFor(C), ready: false, t: g.clockT };
    // (its pictures sent at the head of the page's queue, first: in their turn they waited behind the whole city's, which is
    // sent nearest first and was a minute and more long while the walk set out, and the car the previous cut made at E stood
    // unmade round you for all of it, world.js upload)
    p.warm = g.warmFor(C.group, { now: true }).catch(() => {}).then(() => { p.ready = true; });
    return p;
  }
  function prepDrop(p) { g.preps = g.preps.filter(q => q !== p); if (!p.used) { if (p.driver && p.driver.root.parent) p.driver.root.parent.remove(p.driver.root); p.C.dispose(); } }
  function prepTick(dt) {
    if ((g.prepLook -= dt) > 0) return;
    g.prepLook = 0.3;
    if (!prepCalm()) return;
    const c = !g.taking && carToTake(PREP_M, 2.5);
    if (c) prepFor(c);
  }
  // (not while the page is still taking in its late parts, under a film, or within PREP_GAP s of the last made: a walk taken
  // up from the title is on the street while the near cars, the people and the trees are still coming, and a car and a
  // person compiled and sent at the head of the queue beside them was the step a runner's GPU process was lost on, twice;
  // and walking along a queue of cars in a few paints made one every 0.3 s)
  const PREP_GAP = 1.5;
  let prepMade = -1e9;
  const prepCalm = () => !g.lateBusy && !g.levelHold && !(g.hero && g.hero.levels.some(L => L.state === 'loading')) && !(g.overture && g.overture.active) && g.clockT - prepMade > PREP_GAP;
  function prepFor(c) { // (the car c's twin made, or the one made already kept: from the walk's step, and from the offer itself)
    const k = carKey(c), have = g.preps.find(q => q.key === k);
    if (have) { // (made before the cast had come in: a driver for it now, warmed before it is ready again)
      have.t = g.clockT;
      if (!have.driver && !have.used && g.clockT - (have.asked || 0) > 2 && (have.asked = g.clockT) && (have.driver = driverFor(have.C))) { // (asked again every 2 s at most)
        g.warmFor(have.driver.root, { now: true }).catch(() => {}); } // (the car stays ready: a driver come late is drawn a few frames late, as one made at E is, rather than the car held back from E while he warms)
      return;
    }
    if (!prepCalm()) return;
    prepMade = g.clockT;
    g.preps.push(prepCar(c));
    while (g.preps.length > PREP_KEEP) prepDrop(g.preps.reduce((a, b) => (a.t < b.t ? a : b)));
  }
  function takeCar(c) {
    if (g.taking) return;
    let p = g.preps.find(q => q.key === carKey(c));
    if (!p) { p = prepCar(c); g.preps.push(p); } // (E before it was made: made now, and taken once it is ready)
    p.used = true; g.preps = g.preps.filter(q => q !== p);
    if (!p.driver) p.driver = driverFor(p.C); // (none yet: one now, drawn a few frames late rather than nobody)
    p.C.place(c.x, c.y, c.z, c.h);
    g.taking = { c, C: p.C, driver: p.driver };
    g.cars.stop(c);
    if (p.ready) { takeNow(); return; }
    const go = () => { if (g.taking && g.taking.C === p.C) takeNow(); };
    p.warm.then(go);
    setTimeout(go, 20000); // (a warm-up that never ends: taken all the same)
  }
  function takeNow() {
    const { c, C, driver } = g.taking; g.taking = null;
    if (g.player.mode !== 'foot' || c.line < 0) { if (driver && driver.root.parent) driver.root.parent.remove(driver.root); C.dispose(); return; } // (gone meanwhile: a script moved you, or the traffic let it go)
    const pose = { x: c.x, y: c.y, z: c.z, h: c.h };
    if (g.pilot) g.pilotOff();
    if (g.taken) g.taken.notice(c, pose); // (before it leaves the traffic: the cars behind it in its lane)
    g.cars.take(c);
    if (!g.ownCar) g.ownCar = g.myCar;
    parkLeft(g.myCar); // (your own car, or the last one you took: where it stands)
    g.myCar = { C, D: OECars.drive(C, g.nav, pose), taken: true, key: carKey(c), taxi: !!c.taxi }; // (key: the station its driver had on, radio.js; a taxi: yours to work, its roof light lit for hire: fares.js)
    parkMyCar(pose);
    C.group.visible = true;
    // (its driver out of the seat onto the road beside the door, then back to the pavement a step or two off, turned to
    // watch you go: taken.js)
    const door = doorAt(g.myCar, 'driver'), away = g.placeNear(door.x + (door.x - c.x) * 1.2, door.y + (door.y - c.y) * 1.2, c.z + 0.5, carBoxes(c.x, c.y, 12), 8);
    if (driver && g.taken) {
      g.taken.out(driver, C, pose, { door: [door.x, door.y], away, n: 1 + Math.floor(Math.random() * 3), deep: /^M_|_M$|^R_M/.test(driver.character || '') });
      g.jacked = g.taken.driver;
    }
    enterCar();
    if (g.walk && g.koban) g.koban.note('take', { x: c.x, y: c.y }); // (within sight of the koban, its officer has seen it)
    if (g.walk && g.voice) g.voice.event('take'); // (and the crossing's channel has the news: voice.js)
  }
  function takenTick(dt) {
    if (g.taking) g.cars.stop(g.taking.c);
    if (g.walk && g.player.mode === 'foot') prepTick(dt);
    else if (g.preps.length && !g.walk) for (const p of g.preps.slice()) prepDrop(p);
    if (g.taken) { const s = g.myCar && g.myCar.taken && g.player.mode === 'car' ? g.myCar.D.st : null; g.taken.tick(dt, s, g.photo.on || g.cine.active || g.dlg.open); g.jacked = g.taken.driver; }
    for (let i = g.leftCars.length - 1; i >= 0; i--) {
      const o = g.leftCars[i], st = o.D.st;
      if (o === g.myCar || Math.hypot(st.x - g.player.x, st.y - g.player.y) < LEFT_GONE_M) continue;
      g.leftCars.splice(i, 1);
      if (o === g.ownCar) o.C.group.visible = false; else o.C.dispose(); // (yours waits out of sight for C; one you took goes back to its owner)
    }
  }
  // Where a fare asks to go (fares.js): the places the map names inside the planned area (scene.labels: Hachiko, Center
  // Gai, SHIBUYA109, Shibuya Stream, Cerulean Tower...), each by its name in the player's language and in Japanese, a
  // drive away from where the taxi is; and the way there by road from the taxi as it faces, as the gold line works it out
  function farePlaces(x, y) {
    const out = [];
    for (const [n, p] of Object.entries(g.scene.labels || {})) {
      if (Math.hypot(p[0] - x, p[1] - y) < 140 || (g.bounds && !g.bounds.inside(p[0], p[1], 'ground', 25))) continue;
      const slug = n.replace(/[^\x00-\x7f]+/g, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      const latin = n.replace(/\s*[^\x00-\x7f].*$/, '').trim() || n;
      out.push({ id: `lm-${slug}`, label: n, name: OEI18n.has(`dyn.fare.place.${slug}`) ? OEI18n.t(`dyn.fare.place.${slug}`) : latin, ja: OEI18n.has(`dyn.fare.place_ja.${slug}`) ? OEI18n.t(`dyn.fare.place_ja.${slug}`) : latin, at: [p[0], p[1]] });
    }
    return out;
  }
  function fareRoute(at) {
    if (!g.myCar) return null;
    const st = g.myCar.D.st, a = roads.place(st.x, st.y, 200, keepSign, st.z);
    if (!a) return null;
    g.roadNet.at(a.line, a.s, rq);
    a.dir = Math.sin(st.h) * rq.hx + Math.cos(st.h) * rq.hy >= 0 ? 1 : -1; // (the way the car faces)
    const rt = driveTo(a, at[0], at[1], g.groundZ(at[0], at[1]));
    if (!rt || !rt.pts || rt.pts.length < 2) return null;
    const e = rt.pts[rt.pts.length - 1];
    return { len: rt.len, end: [e[0], e[1]] };
  }
  function backInLeft(o) { // (E beside one you left: yours again)
    g.leftCars = g.leftCars.filter(q => q !== o);
    parkLeft(g.myCar);
    g.myCar = o;
    enterCar();
  }
  // Your car called to the kerb nearest you (C, the walk's corner, the menu): it comes up the kerb's lane over the last
  // twenty metres, slowing as a driver pulls in, and stops beside you with a toot, rather than standing there all at once
  // (the cars that come when called in the open-world games do the same: arrive, never appear)
  function bringCar() {
    if (!g.myCar) { g.H.toast(OEI18n.t('game.car.not_yet')); return; }
    if (g.player.mode !== 'foot') { g.H.toast(OEI18n.t('game.car.get_out_first')); return; }
    if (g.ownCar && g.myCar !== g.ownCar) { parkLeft(g.myCar); g.leftCars = g.leftCars.filter(q => q !== g.ownCar); g.myCar = g.ownCar; g.myCar.C.group.visible = true; } // (your own car, not one you took)
    const k = kerbNear(g.player.x, g.player.y, g.player.z, 2); // (beside you, a step ahead: ten metres on, it stood at the next corner, and with the scramble's mouths and the junctions kept clear it was often thirty)
    if (!k) { g.H.toast(OEI18n.t('game.car.no_kerb')); return; }
    const st = g.myCar.D.st, m = Math.round(Math.hypot(k.pose.x - g.player.x, k.pose.y - g.player.y));
    const M = g.vlib.info.cars.models[carCfg.model], half = M ? M.length_m / 2 : 2.2, hw = M ? M.width_m / 2 : 0.9;
    g.carCall = { t: g.clockT }; // (from here until you reach it, its own mark and its own line in the corner: carAim)
    // (already there: unless where it stands has something of the street in it, as a car set down before parkClear could)
    if (Math.hypot(st.x - k.pose.x, st.y - k.pose.y) < 6 && !g.carCome && parkClear(st, half, hw, false)) { g.A.honk(0.25, 1.15); g.H.toast(OEI18n.t('game.car.here', { m })); return; }
    const L = g.roadNet.L[k.pl.line].len, s1 = k.pl.s, s0 = Math.max(3, Math.min(L - 3, s1 - CAR_COME_M * k.pl.dir)), from = Object.assign({}, k.pl, { s: s0 }), p0 = kerbPose(from);
    // (from where it comes: clear of the traffic and not wedged, or it stands at the kerb at once)
    // (and nothing of the street's on its way in: it comes along the kerb's lane, and a post or a rail on that line it
    // would pass through, every three metres of it asked as the place it stops at is, the traffic aside)
    let far = Math.abs(s1 - s0) > 4 && parkClear(p0, half, hw);
    for (let u = 3; far && u < Math.abs(s1 - s0); u += 3) far = parkClear(kerbPose(Object.assign({}, k.pl, { s: s0 + Math.sign(s1 - s0) * u })), half, hw, false);
    parkMyCar(far ? p0 : k.pose);
    g.carCome = far ? { pl: k.pl, s0, s1, t: 0, dur: 2 * Math.abs(s1 - s0) / 8.5 } : null; // (in at 30 km/h, slowing evenly to the kerb)
    if (!far) g.A.honk(0.25, 1.15);
    g.H.toast(far ? OEI18n.t('game.car.pulling_in', { m }) : OEI18n.t('game.car.at_kerb', { m }));
    g.save();
  }
  const CAR_COME_M = 20;
  // Where your car is, once called, until you reach it: where the kerb beside you is kept clear (the scramble's mouths,
  // a junction's box) it stands down the street, and "33 m away" said nothing of which way (the owner, 27 November
  // 2026). So it has a mark over it in the frame and a line of its own in the walk's corner, with the way to it. Both
  // are the car's: its outline and its teal (the colour its autopilot speaks in), in a box, never the amber arrow and
  // metres of what someone on the walk asked of you, nor the story's ring, so that the two are not taken for each other
  const CAR_CALL_S = 240, CAR_NEAR_M = 4.5, CAR_MARK_M = 7;
  const carMarkEl = document.createElement('div');
  carMarkEl.id = 'g-car-mark'; carMarkEl.setAttribute('aria-hidden', 'true');
  carMarkEl.innerHTML = '<span><i class="car"></i><b></b></span>';
  g.stage.appendChild(carMarkEl);
  // -> { m, dir (a bearing from north, as the corner's arrows take it), x, y, z } while a called car is still to be
  // reached on foot; null once you are at it or in it, or four minutes on
  function carAim() {
    if (!g.carCall || !g.myCar) return null;
    const st = g.myCar.D.st;
    if (g.player.mode !== 'foot' || g.clockT - g.carCall.t > CAR_CALL_S) { g.carCall = null; return null; }
    const m = Math.hypot(st.x - g.player.x, st.y - g.player.y);
    if (m < CAR_NEAR_M) { g.carCall = null; return null; }
    return { m, dir: Math.atan2(st.x - g.player.x, st.y - g.player.y), x: st.x, y: st.y, z: st.z, seen: carMarkOn }; // (seen: its mark over it is the guide now, carMark)
  }
  // the mark over it: drawn as the story's place to walk to is (marks.js, story.js 'go'), not on you and held over a
  // figure in front of it, and not hidden by the building it stands behind: it is where you are going, and behind a
  // station kiosk 28 m off, hidden, it said nothing. One guide to the car at a time (the owner's phone, 27 Nov: two teal
  // boxes, the corner's and this one pinned to the frame's edge, read as two cars): while the car itself is in the
  // picture, well inside the frame, this mark over it is the guide and the corner's line steps aside (carAim().seen);
  // off the frame, behind you or too near to need it, the corner's line and its arrow are, and this is not drawn. Not
  // clamped to the edge: there it pointed at nothing. A margin either way so that it does not flick at the edge
  let carMarkOn = false, carMarkM = '';
  function carMark(hide) {
    const a = hide || !g.carCall ? null : carAim();
    let on = false;
    if (a && a.m > CAR_MARK_M) {
      const v = g.marks.see(a.x, a.y, a.z + 2.1, { pad: 18, solid: false, lift: true });
      const e = carMarkOn ? 40 : 76, top = carMarkOn ? 40 : 64;
      if (!v.why && v.x > e && v.x < g.stageW - e && v.y > top && v.y < g.stageH - e) {
        on = true;
        carMarkEl.style.transform = `translate(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px)`;
        const t = `${Math.round(a.m)} m`;
        if (t !== carMarkM) { carMarkM = t; carMarkEl.querySelector('b').textContent = t; }
      }
    }
    if (on !== carMarkOn) { carMarkOn = on; carMarkEl.classList.toggle('on', on); }
  }
  function carComing(dt) {
    const c = g.carCome;
    if (!c || !g.myCar) { g.carCome = null; return; }
    if (g.player.mode === 'car' || g.player.mode === 'heli') { g.carCome = null; return; } // (got in as it came: it stops where it is)
    c.t += dt;
    const u = Math.min(1, c.t / c.dur), e = 1 - (1 - u) * (1 - u);
    const pose = kerbPose(Object.assign({}, c.pl, { s: c.s0 + (c.s1 - c.s0) * e }));
    Object.assign(g.myCar.D.st, { x: pose.x, y: pose.y, z: pose.z, h: pose.h });
    g.myCar.C.place(pose.x, pose.y, pose.z, pose.h);
    if (u >= 1) { g.carCome = null; g.A.honk(0.25, 1.15); g.save(); }
  }
  // your car over a stop line on red (junctions.js), with the cross road's green: a word about it
  const redRq = {};
  let redLast = -99, redAt = null, redT = 0;
  function redLight(st) {
    if ((redT += 1) % 6) return; // (five times a second is enough)
    const q = Math.abs(st.v) > 3 ? g.roadNet.nearest(st.x, st.y, 5, st.z, 2.5) : null;
    if (!q) { redAt = null; return; }
    g.roadNet.at(q.line, q.s, redRq);
    const dir = Math.sin(st.h) * redRq.hx + Math.cos(st.h) * redRq.hy > 0 ? 1 : -1, a = g.junctions.armAt(q.line, dir > 0 ? 1 : 0);
    const toLine = a ? (dir > 0 ? g.roadNet.L[q.line].len - q.s : q.s) - a.back : null;
    if (a && redAt && redAt.a === a && redAt.d > 0 && toLine <= 0 && g.junctions.light(a) === 'r' && a.j.st === 'g' && a.j.ph !== 2 /* (on the arrow your turn may have its green) */ && g.clockT - redLast > 20) {
      redLast = g.clockT;
      const seen = !!(g.walk && g.koban && g.koban.note('red', { x: st.x, y: st.y }));
      if (!seen) g.H.toast(OEI18n.t('game.car.red_light')); // (within sight of the koban, its officer says it: koban.js)
      if (g.fares) g.fares.jolt('red', seen); // (and a fare in the back says it too, the koban's whistle in their ears or not: fares.js)
      if (g.pursuit) g.pursuit.jolt('red', seen); // (a taxi you tail sees you come through its red behind it: pursuit.js)
    }
    redAt = a ? { a, d: toLine } : null;
  }
  function carStep(dt, fwd, side) {
    const D = g.myCar.D, st = D.st, ev = [];
    // the autopilot: at the wheel itself (true), or bringing the car onto its lane through the pedals (its inputs)
    const auto = g.pilot ? g.pilotStep(dt, fwd, side) : null;
    if (auto && auto !== true) { fwd = auto.fwd; side = auto.turn; }
    else if (!g.pilot && (g.assist.lane || g.assist.cruise)) { const a = g.assistStep(fwd, side); fwd = a.fwd; side = a.turn; }
    else g.assist.on.lane = g.assist.on.cruise = false;
    if (g.bounds && g.playing && auto !== true) { const b = g.bounds.drive(st, fwd, side, g.myCar.C.half); if (b) { fwd = b.fwd; side = b.side; } } // (braked short of the edge: bounds.js)
    if (auto !== true) D.step(dt, { fwd: Math.max(-1, Math.min(1, fwd)), turn: Math.max(-1, Math.min(1, side)), handbrake: g.k('Space') },
      { boxes: carBoxes(st.x, st.y, 14, g.myCar), people: peopleNear(st.x, st.y, 12), posts: postsNear(st.x, st.y, 10) }, ev);
    for (const e of ev) {
      if (e.type === 'bump' && g.pursuit && e.speed > 1.5) g.pursuit.jolt('bump', e.what); // (anyone touched ends a chase, whatever the bump's word: pursuit.js)
      if (e.speed > 2.5) g.A.thump();
      if (g.clockT - g.bumpCar < 2.5 || e.speed < 3) continue;
      g.bumpCar = g.clockT;
      if (e.type === 'bump' && g.fares) g.fares.jolt('bump', e.what); // (a fare in the back feels it: fares.js)
      if (e.type === 'bump') g.H.toast(e.what === 'person' ? OEI18n.t('game.car.bump.person') : e.what === 'car' ? OEI18n.t('game.car.bump.car') : e.what === 'lamp' ? OEI18n.t('game.car.bump.lamp') : e.what === 'tree' ? OEI18n.t('game.car.bump.tree') : OEI18n.t('game.car.bump.wall'));
      if (e.type === 'edge') { const ax = st.x + Math.sin(st.h) * 3, ay = st.y + Math.cos(st.h) * 3, up = g.nav.floorAt(ax, ay, st.z + 2); g.H.toast(g.nav.isWater(st.x + Math.sin(st.h) * 5, st.y + Math.cos(st.h) * 5) ? OEI18n.t('game.car.water_edge', { water: g.G.water_name || OEI18n.t('game.water.the') }) : up && up.z > st.z + OECars.CAR_STEP ? OEI18n.t('game.car.step_high') : OEI18n.t('game.car.drop_steep')); } // (a rise ahead, or the ground falling away)
    }
    if (g.bounds && g.playing) g.bounds.driveHold(st, dt, g.myCar.C.half);
    Object.assign(g.player, { x: st.x, y: st.y, z: st.z, h: st.h, speed: st.speed });
    if (!g.pilot) redLight(st);
    g.A.car(st.rpm, auto === true ? st.pull || 0 : Math.abs(fwd), 1);
    if (g.A.indicator) g.A.indicator(!!st.signal);
    g.A.skid(Math.min(1, Math.max(0, st.slip - 2.2) / 6));
    g.player.rig.animate(dt, 0, 'sit', g.clockT);
  }
  return { CARS_OK, SCR_AT, SCR_BOX, backInLeft, boxesMeet, bringCar, carAim, carBoxes, carCfg, carComing, carMark, carOffer, carStep, carToTake, doorAt, driveTo, enterCar, exitCar, farePlaces, fareRoute, headlamp, inScramble, keepSign, kerbNear, offCar, parkLater, parkMyCar, pickupNear, placeOf, postsNear, prepFor, resetCar, rideSeat, roads, rq, sprayCars, stOf, stepOut, takeCar, takenTick, ways };
};
