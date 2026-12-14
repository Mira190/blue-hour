// interact.js: a part of the game cut out of game.js (tools/cut.js; docs/SEAMS.md, "The cut of game.js").
// `g` is the rest of the game, by name. What this part asks of it:
//   $, A, B, FOOT, G, H, HELI_HOME, HELI_REACH, U, VP, W, Wd, angDiff, backAgain, backIn, backInLeft, benchTalk,
//   bike, blendFrom, boardRide, bounds, cam, camera, carOffer, checkSteps, cine, clock, clockT, closeup, coachHeli,
//   crowd, dlg, enterCar, exitCar, fer, fill, finds, fish, fishLoad, fishSpot, fmtMin, fmtSec, furnishing, goals,
//   guess, hallYaw, happen, heli, heliHome, heliWait, home, joy, k, lastBoard, leaveRide, leftCars, life, liftAt,
//   liftRide, liftStop, liftTurn, live, locals, ls, myCar, nav, npcs, offCar, openLines, pastimes, perch, photo,
//   photoMode, photoSync, places, player, prepFor, pursuit, qs, rail, railStation, renderPassport, ride, rideCar,
//   rideLift, save, shows, sitDown, skip, smalltalk, stage, standUp, stepOf, story, stray, survey, takeCar, taking,
//   talkTo, touch, trigDone, uiOpen, updateCamera, viewBlend, waitFerry, waitRail, waitRun, walk, walkTalk,
//   wharfById, world
// and what it gives back:
//   aimed, alight, alightRail, board, boardRail, closeupCamera, closeupEnd, currentAction, enterHeli, exitHeli,
//   framePhoto, gcHold, heliLap, heliLeft, interact, lens, lookAt, nearWharf, nextFerry, placeNear, rideTarget,
//   spotStamps, takeHelm, unstuck
'use strict';
window.OEGameInteract = function (g) {
  // ------------------------------------------------------------ interaction
  // the next ferry calling at a wharf; with a destination, only ferries whose route goes there
  function nextFerry(wid, toward) {
    let best = null;
    for (const v of g.fer.vessels) if (v.stops.includes(wid) && (!toward || v.stops.includes(toward))) { const t = g.fer.eta(v, wid); if (!best || t < best.t) best = { v, t }; }
    return best;
  }
  const rideSteps = g.goals.rideSteps;
  const rideTarget = wid => { const r = rideSteps().find(([, s]) => s.from === wid); return r ? r[1].to : null; };
  function nearWharf(x, y, r = 30) {
    let best = null, bd = r;
    for (const w of g.G.wharves) { const d = Math.min(Math.hypot(w.terminal[0] - x, w.terminal[1] - y), Math.hypot(w.berth[0] - x, w.berth[1] - y), Math.hypot(w.landing[0] - x, w.landing[1] - y)); if (d < bd) { bd = d; best = w; } }
    return best;
  }
  // in a story, of everything the map offers (cars, the helicopter, a word with a passer-by) only what the story has a
  // part for is offered: a lift to ride, and getting out of what you are in
  // (and on the walk the same: the story's map with nothing of the old free game's in it, a lift and a way out of it)
  // (in the story only what the story offers; on the walk that, and your car and the helicopter as well: walk, below)
  function currentAction() { const a = currentActionAny(); return g.story && (g.story.on || g.walk) && a && a.act && !a.story && !(g.walk && a.walk) ? null : a; } // (walk: set only from the title or the last card, and left only by opening the page again, so no case runs under it; story.on is true on it, the evening being dressed)
  function currentActionAny() {
    if (g.closeup) return { key: 'E', text: OEI18n.t('game.act.step_back'), act: closeupEnd };
    if (g.pastimes && g.pastimes.on) return null; // (at a capsule machine: its own bar says what to do)
    if (g.furnishing()) return null; // (arranging the flat: its own bar)
    if (g.dlg.open || g.uiOpen() || g.cine.active || OEOnboard.active()) return null; // nothing to start while the tour is showing
    // a story's helicopter on its pad: E beside it and you are in (story ctx board), before anyone near it is talked to
    if (g.heliWait && g.heliWait.then && g.player.mode === 'foot' && Math.hypot(g.heli.st.x - g.player.x, g.heli.st.y - g.player.y) < g.HELI_REACH && Math.abs(g.heli.st.z - g.player.z) < 4) return { key: 'E', story: true, text: OEI18n.t('game.act.heli_in'), act: () => { const w = g.heliWait; g.heliWait = null; g.A.thump(); w.then(); } };
    if (g.player.mode === 'seat') return { key: 'E', walk: !!(g.perch && g.perch.seat), text: OEI18n.t('game.act.stand_up'), act: g.standUp }; // (off a perch on the walk too)
    if (g.fish && g.fish.api && g.fish.api.busy()) return g.fish.api.action(); // a line is out (fishing.js)
    if (g.player.mode === 'lift') return { key: '', text: g.liftRide && g.liftRide.phase === 'ride' ? OEI18n.t('game.lift.to', { name: g.liftRide.b.name }) : g.liftRide && g.liftRide.phase === 'call' ? OEI18n.t('game.lift.coming') : '' };
    if (g.player.mode === 'heli') {
      if (g.heli.st.landed && g.heli.st.speed < 1) return { key: 'E', walk: true, text: OEI18n.t('game.act.get_out'), act: exitHeli };
      return null;
    }
    if (g.player.mode === 'ferry') {
      const v = g.player.vehicle, here = g.fer.stopOf(v);
      if (here) return { key: 'E', text: OEI18n.t('game.act.get_off_at', { name: g.wharfById(here).name }), act: alight };
      return null;
    }
    if (g.player.mode === 'rail') {
      const here = g.rail.stationOf(g.player.vehicle.id);
      if (here && g.player.vehicle.moved) return { key: 'E', text: OEI18n.t('game.act.get_off_at', { name: here.name }), act: alightRail };
      return null;
    }
    { const pu = g.walk && g.pursuit && g.pursuit.action(); if (pu) return pu; } // (the phone ringing with a taxi ahead to follow, a snatch to give chase to: pursuit.js)
    if (g.player.mode === 'bike') return g.bike ? g.bike.action() : null; // (on a bicycle: off it, on it again, its bell on a phone)
    if (g.player.mode === 'chute') return null; // (in the air: its keys are the parachute's, chute.js alt)
    if (g.player.mode === 'car') return g.myCar.D.st.speed < 1.5 ? { key: 'E', walk: true, text: OEI18n.t('game.act.get_out'), act: g.exitCar } : null;
    if (g.player.mode === 'ride') return g.ride && g.ride.phase !== 'asking' && g.ride.drv.st.v < 0.5 ? { key: 'E', story: true, text: g.ride.phase === 'arrived' ? OEI18n.t('game.act.get_out_at', { name: g.ride.dest.name }) : OEI18n.t('game.act.get_out_here'), act: g.leaveRide } : null;
    if (g.player.auto) return g.player.auto.label ? { key: '', text: g.player.auto.label } : null;
    const ha = g.walk && g.home && g.home.action(); // (at home: its switches, its kettle, its futon, its lift; home.js)
    if (ha) return ha;
    let bn = null, bd = 3.2;
    // (within reach, 3.2 m, and on your level: the prompt is offered only at arm's length, never across the street, and in
    // the frame or not, as someone beside you on a phone held upright is out of its narrow frame. A ray through the solids
    // was tried too, and took the talk from Riko at 1.6 m: a post between your chest and hers is not a wall)
    for (const n of g.npcs) { const d = Math.hypot(n.x - g.player.x, n.y - g.player.y); if (!n.away && d < bd && Math.abs(n.z - g.player.z) < 2) { bd = d; bn = n; } }
    // (no talk is offered while a talk's box is up: someone stopped you to ask the way, and the prompt to talk to whoever
    // else stood near stayed under the box's head and words on a phone, the review of issue 318. A call said hands-free,
    // .free or .cut, is a subtitle, and leaves the offer as it is)
    { const box = document.getElementById('gd'); if (bn && box && !box.hidden && !box.classList.contains('free') && !box.classList.contains('cut')) bn = null; }
    // (not on the story's page, which offers no talk of the old game's: there it stood first and was then put away, and
    // so hid what comes after it, your car beside someone on the walk, a lift with its attendant beside it)
    if (bn && !(g.story && (g.story.on || g.walk))) return { key: 'E', text: OEI18n.t('game.act.talk', { name: bn.name }), act: () => g.talkTo(bn) };
    // (on the walk: someone on the ground, who can be helped up; then whoever has something to say, a part of a story or a
    // word in passing; walktalk.js)
    if (bn && g.walk && g.walkTalk && !g.walkTalk.busy && !g.waitRun && g.player.mode === 'foot' && g.walkTalk.waits(bn.id)) return { key: 'E', walk: true, text: g.walkTalk.waits(bn.id), act: () => g.walkTalk.wait(bn) };
    if (bn && g.walk && g.walkTalk && !g.walkTalk.busy && g.walkTalk.helps(bn.id)) return { key: 'E', walk: true, text: g.walkTalk.helps(bn.id), act: () => g.walkTalk.help(bn) };
    // (on the walk: a small happening's turn for you, a thing to pick up or give back, a stranger asking; happen.js). Before a
    // passer-by's word, so that the press offered for the pass at your feet is never taken by someone walking past)
    const hp = g.walk && g.happen && !(g.walkTalk && g.walkTalk.busy) && g.happen.near(g.player);
    if (hp) return { key: 'E', walk: true, text: hp.text, act: hp.act };
    if (bn && g.walk && g.walkTalk && !g.walkTalk.busy && !bn.rig.pending && g.walkTalk.want(bn.id)) return { key: 'E', walk: true, text: OEI18n.t('game.act.talk', { name: OEI18n.lang === 'en' ? bn.name.replace(/\s*[\u3000-\u9fff\uff00-\uffef].*$/, '') : OEI18n.name(bn.name) }), act: () => g.walkTalk.talk(bn) };
    // (on the walk: a stretch of stone to sit on and watch the crossing from; perch.js)
    const pa = g.walk && g.pastimes && g.pastimes.action(); // (a capsule machine within reach, facing it: pastimes.js)
    if (pa) return pa;
    const fa = g.walk && g.finds && g.finds.action(g.player); // (a station's stamp stand within reach: the notebook's stamp, finds.js)
    if (fa) return fa;
    const sa = g.walk && g.stray && g.stray.action(g.player); // (the calico within reach: a hand held out, or her food: stray.js)
    if (sa) return sa;
    // (on the walk: one of the street's regulars, a word with them; locals.js)
    const lc = g.walk && g.locals && !(g.walkTalk && g.walkTalk.busy) && g.locals.near(g.player);
    if (lc) return { key: 'E', walk: true, text: lc.text, act: lc.act };
    const ph = g.walk && g.perch && g.player.mode === 'foot' && g.perch.near(g.player.x, g.player.y, g.player.z);
    if (ph) return { key: 'E', walk: true, text: ph.verb, act: () => g.sitDown(ph) };
    { const b = g.bike && g.player.mode === 'foot' ? g.bike.action() : null; if (b) return b; } // (a share cycle in its port, one you left: bike.js)
    if (g.fish) { // at a fishing spot (the first time, the code comes with the key press)
      const sp = g.fish.api ? null : g.fishSpot(14), a = g.fish.api ? g.fish.api.action() : sp && { key: 'E', text: OEI18n.t('game.fish.at', { name: sp.name }), act: () => g.fishLoad().then(api => (api ? api.start() : g.H.toast(OEI18n.t('game.fish.no_tackle')))) };
      if (a) return a;
    }
    if (g.ride && (g.ride.phase === 'waiting' || g.backIn(g.ride)) && g.offCar(g.ride, g.player.x, g.player.y) < 4 && Math.abs(g.ride.drv.st.z - g.player.z) < 2) {
      const again = g.ride.phase === 'leaving' || g.ride.prev;
      return { key: 'E', story: true, text: g.ride.kind === 'taxi' ? (again ? OEI18n.t('game.act.taxi_back') : OEI18n.t('game.act.taxi_in')) : (again ? OEI18n.t('game.act.ride_back', { name: g.ride.name, car: g.rideCar(g.ride) }) : OEI18n.t('game.act.ride_in', { name: g.ride.name, car: g.rideCar(g.ride) })), act: () => { if (g.ride.phase === 'leaving') g.backAgain(); g.boardRide(); } };
    }
    // (your car at the kerb and the helicopter on its pad: on the walk too, as a free ride's own car and a sim's aircraft are)
    if (g.myCar && g.offCar(g.myCar, g.player.x, g.player.y) < 2.5 && Math.abs(g.myCar.D.st.z - g.player.z) < 2) return { key: 'E', walk: true, text: OEI18n.t(g.myCar.taken ? 'game.act.drive_this' : 'game.act.drive'), act: g.enterCar };
    for (const o of g.leftCars) if (g.offCar(o, g.player.x, g.player.y) < 2.5 && Math.abs(o.D.st.z - g.player.z) < 2) return { key: 'E', walk: true, text: OEI18n.t(o.taken ? 'game.act.drive_this' : 'game.act.drive'), act: () => g.backInLeft(o) };
    const tc = !g.taking && g.carOffer();
    if (tc) g.prepFor(tc); // (offered, it is being made: whatever held the steps that make it as you came near)
    if (tc) return { key: 'E', walk: true, text: OEI18n.t('game.act.take_car'), car: tc, act: () => g.takeCar(tc) }; // (car: the one it offers, the nearest; a harness beside a taxi asks it is the taxi)
    if (Math.abs(g.heli.st.z - g.player.z) < 3 && (!g.story || g.heli.group.visible) && offHeli(g.player.x, g.player.y) < HELI_STEPS) return { key: 'E', walk: true, text: OEI18n.t('game.act.heli_board'), act: enterHeli }; // (a few steps from its cabin or its boom, wherever you stand round it: in at once, enterHeli)
    const st = g.railStation(g.player.x, g.player.y, 25, g.player.z);
    if (st && (g.rail.cars.length || st.deck)) {
      // (a railway's station: the train standing nearest you, of the two directions' at a loop)
      const car = g.rail.cars.filter(c => g.rail.stationOf(c.id) === st && (!c.train || g.rail.nextStop(c))).sort((a, b) => Math.hypot(a.x - g.player.x, a.y - g.player.y) - Math.hypot(b.x - g.player.x, b.y - g.player.y))[0];
      if (car && car.train && g.bounds) return { key: '', text: OEI18n.t('game.rail.runs_on_to', { name: st.name, to: g.rail.towards(car) }) }; // (bounds.js)
      if (car) return { key: 'E', text: OEI18n.t('game.rail.board_train', { line: car.line || OEI18n.t('game.rail.train'), to: g.rail.towards(car) }), act: () => boardRail(car, st) };
      if (st.train && g.bounds) return { key: '', text: OEI18n.t('game.rail.runs_on', { name: st.name }) };
      if (st.train) return { key: 'E', text: (g.waitRail === st ? OEI18n.t('game.rail.next_stop_waiting', { name: st.name, t: g.fmtSec(g.rail.eta(st)) }) : OEI18n.t('game.rail.next_wait', { name: st.name, t: g.fmtSec(g.rail.eta(st)) })), act: () => { g.waitRail = g.waitRail === st ? null : st; } };
      return { key: '', text: OEI18n.t('game.rail.next_car', { name: st.name, t: g.fmtSec(g.rail.eta()) }) };
    }
    const ls_ = g.liftStop(g.player.x, g.player.y, g.player.z);
    // (come to a lift's stop, the view left alone for a second: it goes to the lift. Issue 144: in SKY GATE's hall with the
    // view left facing its lacquered wall, the frame was that wall from edge to edge behind the offer of the lift. Where
    // the stop has no hall, a view hemmed in there turns to the nearest open side at once, as where a ride sets you down)
    // (once for each time you come to it, as soon as no hand has been on the view for a second: it waited for that, and
    // was given up if a hand had just been on it, which on the walk's check left the wall in the frame one run in a few)
    const lk_ = ls_ ? ls_.l.id + ls_.i : '';
    if (lk_ !== g.liftAt) { g.liftAt = lk_; g.liftTurn = !!ls_; }
    if (g.liftTurn && ls_ && g.player.mode === 'foot' && g.clockT - g.cam.lastInput > 1) {
      g.liftTurn = false;
      const sd = ls_.l.stops[ls_.i];
      // (a stop with a hall of its own, entered by its door: the view goes to the way in, its cars ahead and the hall round you)
      // (the way in, or the nearest turn of it whose camera stands clear with room to spare: SKY GATE's hall is open to
      // the west beside the tower's base, and the view straight in put the lens a hand from the base's skin, which is
      // drawn and not solid, so on a phone the frame was that pale skin from edge to edge one run in a few)
      if (sd.door && Math.hypot(sd.at[0] - sd.door[0], sd.at[1] - sd.door[1]) > 0.5) { g.cam.yawTo = g.hallYaw(Math.atan2(sd.at[0] - sd.door[0], sd.at[1] - sd.door[1])); g.cam.pitchTo = g.FOOT.pitch; }
      else g.cam.seek = true;
    }
    // (a lift that goes up to a place with hours, game.hours "lift": out of them its street stop says so, and when it opens,
    // and takes nobody up to an empty deck; the way down runs at every hour. SHIBUYA SKY lets its last in at 21:20, issue 327)
    // (the one exception: the story's own way up. Its episode dresses the clock at the blue hour of 10 October, 17:39, and
    // its frames up SKY come minutes after; but the clock runs on at the wall's pace and a bench's wait moves it, so a slow
    // player could reach the lift after the last entry, and a refused lift would be a dead end in the story: while a frame
    // is in play the lift takes them up)
    const shut_ = ls_ && ls_.i === 0 && !(g.story && g.story.at) && Object.values(g.G.hours || {}).find(h => h && h.lift === ls_.l.id && window.OEVisitors && !OEVisitors.openAt({ open: h.open, close: h.last || h.close }, g.clock.min));
    if (shut_) return { key: '', text: OEI18n.t('game.act.lift_closed', { name: shut_.name, open: shut_.open, last: shut_.last || shut_.close }) };
    if (ls_) { const to = (ls_.i + 1) % ls_.l.stops.length; return { key: 'E', story: true, text: ls_.l.verb ? `${ls_.l.verb} ${ls_.l.stops[to].name}` : OEI18n.t('game.act.lift', { to: ls_.l.stops[to].name }), act: () => g.rideLift(ls_.l, ls_.i, to) }; } // (a flight of stairs the game does not draw is climbed as a lift is ridden: game.json lifts[].verb)
    const seatHere = g.shows && g.shows.near(g.player.x, g.player.y, g.player.z);
    if (seatHere) return { key: 'E', text: seatHere.verb || OEI18n.t('game.act.sit'), act: () => g.sitDown(seatHere) };
    const sp = g.places && g.places.spotNear(g.player.x, g.player.y, g.player.z);
    if (sp) return { key: 'E', walk: true, text: sp.verb || OEI18n.t('game.act.look', { name: sp.name }), act: () => lookAt(sp) }; // (on the walk too: Hachiko's story, the compass's bearings, the net on the roof)
    const tv = g.VP.find(v => Math.hypot(v.x - g.player.x, v.y - g.player.y) < 7 && Math.abs(v.z - g.player.z) < 3);
    if (tv) return { key: 'E', text: (g.trigDone()[tv.id] ? OEI18n.t('game.act.survey_again', { name: tv.name }) : OEI18n.t('game.act.survey', { name: tv.name })), act: () => g.survey(tv) };
    const w = nearWharf(g.player.x, g.player.y);
    if (w) {
      const toward = rideTarget(w.id);
      const docked = g.fer.vessels.find(v => g.fer.stopOf(v) === w.id && (!toward || v.stops.includes(toward)));
      if (docked) return { key: 'E', text: OEI18n.t('game.ferry.board', { name: docked.name, to: g.wharfById(g.fer.nextStop(docked)).name }), act: () => board(docked, w) };
      const nf = nextFerry(w.id, toward);
      if (g.waitFerry === w.id) return { key: '', text: OEI18n.t('game.ferry.waiting', { at: w.name, name: nf ? nf.v.name : OEI18n.t('game.ferry.next') }) };
      return nf ? { key: 'E', text: OEI18n.t('game.ferry.wait', { name: nf.v.name, t: g.fmtSec(nf.t) }), act: () => { g.waitFerry = w.id; } } : { key: '', text: w.name };
    }
    const la = g.life && g.life.action(); // a shop's counter, an event, a job's hand-over (life.js)
    if (la) return la;
    // (last but a passer-by's hello, which a busy plaza would always have: a busker's pitch you stand on, pastimes.js busk; anything else there is offered first, a pass dropped at
    // your feet by the Scramble's corner was not picked up for the busk's offer, 6 December 2026)
    { const bk = g.walk && g.pastimes && g.pastimes.buskAction && g.player.mode === 'foot' ? g.pastimes.buskAction() : null; if (bk) return bk; }
    const pi = g.crowd.nearest(g.player.x, g.player.y, 2.4);
    if (pi >= 0) return { key: 'E', text: OEI18n.t('game.act.hello'), act: () => {
      const p = g.crowd.P[pi];
      p.pause = 6; p.face = Math.atan2(g.player.x - p.x, g.player.y - p.y); p.wave = true;
      setTimeout(() => { p.face = null; }, 6000);
      g.dlg.show({ name: OEI18n.t('game.npc.passer'), role: g.G.local_name || OEI18n.t('game.npc.local'), pitch: 180 + (pi * 37) % 160, color: '#5b7f99' }, [p.state === 'sit' && p.seat ? g.benchTalk(p.seat.bench) : g.smalltalk(p.x, p.y)]);
    } };
    return null;
  }
  function interact() { if (g.dlg.quiet) return; const a = currentAction(); if (a && a.act) { g.A.start(); a.act(); } } // (not the press that ended a talk: hud.js dialogue quiet)
  // a spot (places.js): its lines, and a step waiting for it ("spot": its id) moves on
  function lookAt(sp) {
    if (sp.look && g.places) { closeupStart(sp); return; }
    // a spot with a frame (game.json spots[].frame {eye, look, fov}) opens the camera on it once you have read it:
    // the angle a film or a game made the place known by, from where it was taken (#359)
    g.dlg.show({ name: sp.name, role: sp.role || '', color: sp.color || '#6d5a3a', pitch: sp.pitch || 260 }, g.places.lines(sp).map(g.fill), null,
      sp.frame ? () => framePhoto(sp) : undefined);
    if (!g.walk) spotDone(sp); // (the old game's stamp and its quests' steps: not on the walk, whose passport there is none)
  }
  function framePhoto(sp) {
    const fr = sp.frame;
    if (!fr || g.photo.on) return;
    g.photoMode(true);
    if (!g.photo.on) return;
    const look = g.W(...fr.look), eye = g.W(...fr.eye), p = OECine.polar(look, eye);
    g.photo.focus.copy(look); g.photo.anchor.copy(look);
    Object.assign(g.photo, { az: p.az, pitch: Math.atan2(p.h, Math.max(0.1, p.dist)), dist: Math.max(1, eye.distanceTo(look)), fov: fr.fov || g.photo.fov });
    g.photoSync();
    g.H.toast(`<b>${sp.name}</b><span>${OEI18n.t('game.closeup.frame', { note: fr.note || OEI18n.t('game.closeup.angle') })}</span>`);
  }
  // a spot with a stamp (game.json spots[].stamp) stamps the passport the first time you look at it: a pilgrimage's
  // stops, each its own stamp beside the quests'
  const spotStamps = () => (g.G.spots || []).filter(sp => sp.stamp);
  function spotDone(sp) {
    if (g.life) g.life.emit('spot', { id: sp.id, name: sp.name });
    g.goals.spotSeen(sp.id);
    if (sp.stamp && !g.qs.stamps.some(s => s.id === `spot:${sp.id}`)) {
      g.qs.stamps.push({ id: `spot:${sp.id}`, stamp: sp.stamp, title: sp.name, at: OEI18n.t('dyn.game.date.stamp.' + g.clock.m, { d: g.clock.d, time: g.fmtMin(g.clock.min) }) });
      g.A.chime();
      g.H.stamp(sp.stamp, sp.name);
      if (g.life) g.life.note(`Stamp: ${sp.stamp}`, 'stamp');
      g.renderPassport();
      g.save();
    }
  }
  // a photo spot's look closer (places.js closer): the eye a metre off the thing, the walker out of the
  // way, and you look along it with A/D (or the stick) and W/S, drag to turn your head, read what is in
  // the middle of the view, save a photo with Enter, and step back with E or Esc
  function closeupStart(sp) {
    if (g.photo.on || g.closeup) return;
    g.closeup = { sp, c: g.places.closer(sp, g.player.x, g.player.y), text: null };
    g.stage.classList.add('closer');
    g.$('#g-closer').hidden = false;
    g.$('#gc-name').textContent = sp.name + (sp.role ? ` · ${sp.role}` : '');
    g.player.rig.root.visible = false;
    spotDone(sp);
    const to = g.closeup.c.step(0, 0, 0), from = { pos: g.camera.position.clone(), look: g.live.look.clone() };
    const end = { pos: g.W(...to.pos), look: g.W(...to.look) };
    g.cine.play(OECine.mix(() => from, () => end, q => OECine.ease.smooth(q)), 0.8, { label: 'closer' });
  }
  function closeupEnd() {
    if (!g.closeup) return;
    g.closeup = null;
    g.stage.classList.remove('closer');
    g.$('#g-closer').hidden = true;
    g.player.rig.root.visible = true;
    const from = { pos: g.camera.position.clone(), look: g.live.look.clone() };
    g.cine.play(OECine.mix(() => from, () => g.live, q => OECine.ease.smooth(q)), 0.8, { label: 'closer' }); // (down at the eye's height: not lifted over the roofs)
  }
  const gcHold = { along: 0, up: 0 }; // the panel's arrows, held down on a touch screen
  function closeupCamera(dt) {
    if (g.cine.active && g.cine.label === 'closer') { g.updateCamera(dt, false); return; }
    const along = (g.k('KeyD') || g.k('ArrowRight') ? 1 : 0) - (g.k('KeyA') || g.k('ArrowLeft') ? 1 : 0) + g.joy.x + gcHold.along;
    const up = (g.k('KeyW') || g.k('ArrowUp') ? 1 : 0) - (g.k('KeyS') || g.k('ArrowDown') ? 1 : 0) + g.joy.y + gcHold.up;
    const r = g.closeup.c.step(dt, Math.max(-1, Math.min(1, along)), Math.max(-1, Math.min(1, up)));
    if (g.camera.fov !== CLOSE_FOV || g.camera.near !== 0.05) { g.camera.fov = CLOSE_FOV; g.camera.near = 0.05; g.camera.updateProjectionMatrix(); }
    g.camera.up.set(0, 1, 0);
    g.camera.position.copy(g.W(...r.pos));
    const look = g.W(...r.look);
    g.camera.lookAt(look);
    g.live.look.copy(look); // (where the crane back to the walker starts from)
    g.Wd.fitShadow(look, 40);
    if (r.text !== g.closeup.text) { g.closeup.text = r.text; g.$('#gc-text').textContent = g.fill(r.text || ''); }
  }
  const CLOSE_FOV = 50;

  function board(v, w) {
    g.player.mode = 'ferry'; g.player.vehicle = v; v.rider = true; g.lastBoard = w.id;
    if (g.life) g.life.emit('board', { kind: 'ferry', from: w.id, name: w.name, route: v.route }); // (the tap on: fares.js)
    g.goals.boarded(w.id);
    g.cam.yaw = v.h + 0.9; g.cam.dist = 42; g.cam.pitch = 0.32;
    g.blendFrom(1, true); // (out over the deck from your shoulder, not a cut)
    g.H.toast(OEI18n.t('game.ferry.aboard', { name: v.name, route: v.route, next: g.wharfById(g.fer.nextStop(v)).name }));
    g.A.engine(0.5);
  }
  function boardRail(car, st) {
    g.player.mode = 'rail'; g.player.vehicle = car; car.rider = true; car.moved = false; car.from = st.id; car.fromAt = [st.x, st.y]; g.waitRail = null;
    if (g.life) g.life.emit('board', { kind: 'rail', from: st.id, name: st.name, route: car.line || '' });
    g.cam.yaw = car.h + 1.4; g.cam.dist = 30; g.cam.pitch = 0.3;
    if (car.mainline) { g.player.rig.root.visible = false; g.cam.dist = 11; g.cam.pitch = 0.16; } // (in the car, seen only through its windows; the camera close beside it, under a station's roof)
    g.blendFrom(1, true);
    { const nx = g.rail.nextStop(car); g.H.toast((nx ? OEI18n.t('game.rail.aboard_next', { line: car.line || OEI18n.t('game.rail.train'), to: g.rail.towards(car), next: nx ? nx.name : '', view: '' }) : OEI18n.t('game.rail.aboard', { line: car.line || OEI18n.t('game.rail.train'), to: g.rail.towards(car), next: nx ? nx.name : '', view: '' }))); return; }
  }
  function alightRail() {
    const car = g.player.vehicle, here = g.rail.stationOf(car.id);
    const off = g.rail.alightAt && car.train && g.rail.alightAt(car); // (a train: onto the platform of its side)
    const p = (off && placeNear(off[0], off[1], off[2] + 0.5, null, 6)) || placeNear(here.x, here.y, here.z + 1) || placeNear(car.x, car.y, car.z + 1);
    if (!p) { g.H.toast(OEI18n.t('game.ride.no_way_off')); return; }
    car.rider = false; g.skip = false;
    if (g.cam.mode === 'cabin' || g.cam.mode === 'cab') g.cam.mode = 'chase';
    g.player.rig.root.visible = true;
    g.player.mode = 'foot'; g.player.vehicle = null;
    [g.player.x, g.player.y, g.player.z] = p;
    g.cam.distTo = g.FOOT.dist; g.cam.pitchTo = g.FOOT.pitch; g.blendFrom(0.8, true); // (in from the train's 30 m to over your shoulder, eased: on foot it was left out there)
    if (g.life && car.moved) g.life.emit('ride', { kind: 'rail', from: car.from, to: here.id, name: here.name, route: car.line || '', m: car.fromAt ? Math.hypot(here.x - car.fromAt[0], here.y - car.fromAt[1]) : 0 });
    g.goals.railed(car.from, here.id);
    g.save();
  }
  // a walkable spot close to (x, y), on the floor reached from z0 (the ground there if not given),
  // not inside any of the boxes in avoid (cars)
  function placeNear(x, y, z0, avoid = null, maxR = 45) {
    if (z0 == null) z0 = Math.max(0, g.nav.terrain(x, y));
    for (let r = 0; r < maxR; r += r < 45 ? 1.5 : 5) for (let a = 0; a < 6.28; a += r ? Math.max(0.5 / Math.max(1, r / 3), 3 / r) : 7) {
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, f = g.nav.floorAt(px, py, z0 + 3), w = f && g.nav.walk(px, py, f.z, true);
      if (w && w.ok && !(avoid && OECars.pushOut(px, py, w.z, 0.4, avoid).hit)) return [px, py, w.z];
    }
    return null;
  }
  function alight() {
    const v = g.player.vehicle, here = g.fer.stopOf(v), w = g.wharfById(here);
    const p = placeNear(w.landing[0], w.landing[1]) || placeNear(w.berth[0], w.berth[1], 2);
    if (!p) { g.H.toast(OEI18n.t('game.ride.no_way_off')); return; }
    v.rider = false; g.skip = false;
    if (v.helm) g.fer.finishHelm(v);
    g.player.mode = 'foot'; g.player.vehicle = null;
    [g.player.x, g.player.y, g.player.z] = p;
    g.cam.distTo = g.FOOT.dist; g.cam.pitchTo = g.FOOT.pitch; g.blendFrom(0.8, true); // (in from the ferry's 42 m to over your shoulder, eased: on foot it was left out there)
    g.qs.visited[here] = true;
    if (g.life && g.lastBoard && g.lastBoard !== here) { const w0 = g.wharfById(g.lastBoard); g.life.emit('ride', { kind: 'ferry', from: g.lastBoard, to: here, name: w.name, route: v.route, m: w0 ? Math.hypot(w.berth[0] - w0.berth[0], w.berth[1] - w0.berth[1]) : 0 }); }
    g.goals.landedAt(here);
    g.A.engine(0);
    g.save();
  }
  function takeHelm() {
    const v = g.player.vehicle;
    if (!v || v.phase !== 'sail') { g.H.toast(OEI18n.t('game.ferry.wait_under_way')); return; }
    v.helm = { manual: false, throttle: 0.6, input: {} };
    g.H.toast((g.touch ? OEI18n.t('game.ferry.helm.touch') : OEI18n.t('game.ferry.helm.keys')));
  }
  // Getting in, as your car and a taxi are got into, and as the open-world games on a phone do it (a Get in button,
  // and you are in the seat): E within a few steps of the helicopter and you are in the pilot's seat, the view going
  // round behind it from where you stood, the door seen swinging shut and the rotor spooling up. It was once a walk round
  // to the pilot's door (round the nose from the far side) and a climb onto the skid and into the seat, posed from the
  // walk and the sitting clips with nothing of its own for the climb: seconds of nothing between the key and the seat;
  // on a phone the camera was pressed into the hull as you climbed, and from behind the tail the walk round never got
  // to the door at all. The games whose climb in is shown have a captured clip for each door of each machine and
  // fit the hands to it; without one, the cut hidden in a move of the camera is what reads as getting in. Out the same
  // way: on your feet beside the door, the view coming down to you there, the door swinging shut behind you.
  const HALF_PI = Math.PI / 2, HELI_STEPS = 4;
  // how far (x, y) is from the helicopter's hull, its cabin or its boom, in metres (0 under it)
  function offHeli(x, y) {
    let d = Infinity;
    for (const q of g.heli.boxes()) {
      const dx = x - q.x, dy = y - q.y, f = dx * Math.sin(q.h) + dy * Math.cos(q.h), s = dx * Math.cos(q.h) - dy * Math.sin(q.h);
      d = Math.min(d, Math.hypot(Math.max(0, Math.abs(f) - q.hl), Math.max(0, Math.abs(s) - q.hw)));
    }
    return d;
  }
  function enterHeli() {
    if (!g.heli.loaded()) { g.heli.want(); g.heli.show(); } // in before its model has come: the simple one until you are out again
    const root = g.player.rig.root, st = g.heli.st;
    g.player.auto = null; g.player.speed = 0;
    g.heli.group.attach(root); // (you ride in the helicopter's frame from here)
    root.position.copy(g.heli.way.seat); root.rotation.set(0, 0, 0);
    heliSit();
    g.player.mode = 'heli'; g.player.vehicle = g.heli;
    st.on = true; st.door = 1; st.doorTo = 0; // (shut behind you, a third of a second, as the view comes round)
    // the chase view behind it (near enough that it fills a sixth of the picture's height), come round to from where you
    // stood by bearing, height and distance (blendFrom), longer the farther round: a straight line went through the cabin
    const turn = Math.abs(g.angDiff(st.h, g.cam.yaw));
    g.cam.mode = 'chase'; g.cam.dist = 20; g.cam.distTo = 0; g.cam.yawTo = null; g.cam.pitchTo = null; g.cam.pitch = 0.24; g.cam.yaw = st.h;
    g.blendFrom(0.9 + turn * 0.16, true);
    g.A.thump();
    if (!g.walk && !heliCoach()) g.H.toast(g.touch ? OEI18n.t('game.heli.in.touch')
      : OEI18n.t('game.heli.in.keys'));
  }
  // Seated in the helicopter as in a car (cars.js sit): the top of the head kept clear of the cabin's roof over it, the
  // body sunk a little into the cushion and, if still too tall for this cabin, a little smaller about the seat; and the
  // hands in the lap. (At the seat's own place the player's head stood 9 cm through the roof, hair showing over it from
  // outside, and the hands hung into the seat's sides: tools/clip_people.js seats, issue 157)
  const heliLapV = new THREE.Vector3();
  const heliLap = () => { const root = g.player.rig.root; root.updateWorldMatrix(true, false); return root.localToWorld(heliLapV.set(0, 0.56, 0.27)); };
  function heliSit() {
    const rig = g.player.rig, root = rig.root, seatY = g.heli.way.seat.y, REACH = 0.4, own = root.scale.x; // (own: its size in the helicopter's frame as it got in)
    if (!rig.headTop || !g.heli.roofOver) return;
    const top = new THREE.Vector3(), foot = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let k = 0; k < 5; k++) {
      rig.reach = heliLap(); rig.animate(0, 0, 'sit', g.clockT);
      g.heli.group.updateWorldMatrix(true, true);
      rig.headTop(top);
      const up = g.heli.roofOver(foot.copy(top).setY(top.y - REACH), root); // (from inside the head: a roof it is already through is still over the ray's foot)
      if (up == null) break;
      const over = REACH - up + 0.06; // (6 cm of room, for the seated idle's sway)
      if (over <= 0.002) break;
      const s = g.heli.group.getWorldScale(sc).y || 1, sunk = (seatY - root.position.y) * s;
      if (sunk < 0.08 - 1e-4) { root.position.y -= Math.min(0.08 - sunk, over) / s; continue; }
      const h = top.y - root.getWorldPosition(foot).y, to = root.scale.x * Math.max(0.86 * own / root.scale.x, (h - over) / Math.max(0.3, h));
      if (Math.abs(to - root.scale.x) < 1e-4) break;
      root.scale.setScalar(to);
    }
  }
  function exitHeli() {
    const st = g.heli.st, d = g.heli.doorAt(), p = placeNear(d.x, d.y, st.z + 0.5, g.heli.boxes()); // (beside its door, outside its hull)
    if (!p) { g.H.toast(OEI18n.t('game.heli.land_first')); return; }
    if (g.coachHeli && g.coachHeli.active && g.coachHeli.id !== 'land') g.coachHeli.end(); // out before the end: again next flight
    g.world.attach(g.player.rig.root);
    g.player.rig.root.scale.setScalar(1); g.player.rig.reach = null; // (a cabin too low for you made you a little smaller, and your hands lay in your lap: heliSit)
    g.player.mode = 'foot'; g.player.vehicle = null; g.player.speed = 0; g.player.ground = true; g.player.vz = 0; g.player.auto = null;
    [g.player.x, g.player.y, g.player.z] = p;
    g.player.h = st.h + HALF_PI; // (facing out from the door: three-quarters to the view)
    g.player.rig.root.rotation.set(0, Math.PI - g.player.h, 0);
    st.on = false; st.door = 1; st.doorTo = 0; // (engine off, and the door shut behind you)
    // the view down to you from the chase view or the bird's-eye view, from outside the door and a little behind it, the
    // helicopter beside you (from the other side of you it would stand in the cabin); from the pilot's eyes a cut to it,
    // as a film cuts: a move from there went out through the door's pillar
    const inside = g.cam.mode === 'cockpit';
    if (g.cam.mode !== 'chase') { g.cam.mode = 'chase'; g.camera.up.set(0, 1, 0); }
    g.cam.dist = g.FOOT.dist; g.cam.distTo = 0; g.cam.pitchTo = null; g.cam.pitch = g.FOOT.pitch; g.cam.yawTo = null; g.cam.yaw = st.h - HALF_PI + 0.55;
    if (inside) g.viewBlend.t = 1; else g.blendFrom(0.8, true);
    g.A.thump();
    g.save();
  }
  // Out of the helicopter's door in the air (a jump, chute.js): you leave it in the hover, and its own pilot flies it home
  // to its pad, over every roof on the way, as when it is called back from a street (heliHomeStep, from its climb)
  function heliLeft() {
    if (g.coachHeli && g.coachHeli.active) g.coachHeli.end();
    g.player.rig.root.scale.setScalar(1); g.player.rig.reach = null;
    const st = g.heli.st;
    st.doorTo = 0;
    if (!g.HELI_HOME) return;
    const p = g.HELI_HOME.at, L = Math.hypot(p[0] - st.x, p[1] - st.y), ux = (p[0] - st.x) / (L || 1), uy = (p[1] - st.y) / (L || 1);
    let top = Math.max(st.z, p[2]);
    for (let s = 0; s <= L; s += 4) for (const w of [-16, -8, 0, 8, 16]) { const x = st.x + ux * s - uy * w, y = st.y + uy * s + ux * w; top = Math.max(top, g.nav.groundBelow(x, y, 2000)); }
    g.heliHome = { phase: 'up', t: 4, cruise: Math.max(st.z, top + 25), bear: Math.atan2(ux, uy), v: 0, x0: st.x, y0: st.y, z0: st.z - 10, path: [] };
    st.on = true; st.scripted = true; st.landed = false;
  }
  // the first flight in this browser (any map): a short coach, a step at a time, each ticked off as you do
  // it (onboard.js): wait for the rotor, climb, fly and turn, come down and land. Out before the end, it
  // runs again on the next flight; finished or skipped, never again (the menu's Show the intro again resets it)
  function heliCoach() {
    if (g.coachHeli && g.coachHeli.active) return g.coachHeli;
    const s = g.heli.st, z0 = s.z;
    let top = z0, h0 = null, turned = 0, flew = false;
    const watch = () => { top = Math.max(top, s.z); if (h0 != null) { turned = Math.max(turned, Math.abs(g.angDiff(s.h, h0))); } else if (!s.landed) h0 = s.h; if (s.speed > 10) flew = true; };
    g.coachHeli = OEOnboard.coach('heli', [
      { id: 'spool', title: OEI18n.t('game.heli.coach.spool.title'), done: () => { watch(); return s.rotor >= 0.9; },
        text: OEI18n.t('game.heli.coach.spool.text'),
        touch: OEI18n.t('game.heli.coach.spool.text') },
      { id: 'climb', title: OEI18n.t('game.heli.coach.climb.title'), done: () => { watch(); return top > z0 + 15; },
        text: OEI18n.t('game.heli.coach.climb.text'),
        touch: OEI18n.t('game.heli.coach.climb.touch') },
      { id: 'fly', title: OEI18n.t('game.heli.coach.fly.title'), done: () => { watch(); return flew && turned > 0.8; },
        text: OEI18n.t('game.heli.coach.fly.text'),
        touch: OEI18n.t('game.heli.coach.fly.touch') },
      { id: 'land', title: OEI18n.t('game.heli.coach.land.title'), done: () => { watch(); return s.landed && top > z0 + 15; },
        text: OEI18n.t('game.heli.coach.land.text'),
        touch: OEI18n.t('game.heli.coach.land.touch') },
    ], { label: OEI18n.t('game.heli.coach.label'), onEnd: () => { g.coachHeli = null; } });
    return g.coachHeli;
  }
  function unstuck() {
    const p = placeNear(g.player.x, g.player.y, g.player.z) || placeNear(g.G.start.at[0], g.G.start.at[1]);
    if (p) { [g.player.x, g.player.y, g.player.z] = p; g.player.vz = 0; g.H.toast(OEI18n.t('game.foot.unstuck')); }
  }
  // survey lens: what is this building, and where does its height come from?
  const ray = new THREE.Raycaster();
  ray.firstHitOnly = true;
  function aimed() { // the building under the reticle, within 600 m
    g.camera.updateMatrixWorld();
    ray.setFromCamera({ x: 0, y: 0.08 }, g.camera);
    ray.far = 600;
    // (the collision world's solids, the buildings as published, which the walls are drawn from: the drawn mesh
    // keeps no copy for picking here, world.js; local x, y, z are the scene's x, -z, y)
    const o = ray.ray.origin, d = ray.ray.direction, F = ray.far;
    const h = g.nav.col.pick(o.x, -o.z, o.y, o.x + d.x * F, -(o.z + d.z * F), o.y + d.y * F, g.nav.BUILDING);
    return h ? { bi: g.nav.col.idOf(h.pi), distance: h.t * F } : null;
  }
  // Amsterdam: the gables a house's fronts carry (rooftop kind 5 in buildings.json), by building, and
  // when each type was built (Grachtenmuseum); a 'gable' step asks the lens to find the kinds it lists
  const GABLE_KINDS = ['spout', 'step', 'neck', 'bell', 'cornice'];
  const gableDate = k => OEI18n.t('dyn.game.gable.date.' + k); // (spout, step, neck, bell, cornice: when each kind was built)
  let gablesOf = null;
  const gables = bi => {
    if (!gablesOf) {
      gablesOf = new Map();
      for (const p of g.B.p || []) if (p[1] === 5 && p.length > 9) {
        const b = g.B.s[p[0]][0], k = GABLE_KINDS[p[9]];
        if (!gablesOf.has(b)) gablesOf.set(b, []);
        if (!gablesOf.get(b).includes(k)) gablesOf.get(b).push(k);
      }
    }
    return gablesOf.get(bi) || [];
  };
  function lens() {
    if (g.player.mode !== 'foot') return;
    g.guess.bi = -1;
    const hit = aimed();
    if (!hit) { g.H.toast(OEI18n.t('game.lens.aim')); return; }
    const bi = hit.bi, m = g.B.b[bi];
    g.U.uSel.value = bi;
    const name = m[0] || (m[1] ? OEI18n.t('game.lens.unnamed_kind', { kind: m[1].replace(/_/g, ' ') }) : OEI18n.t('game.lens.unnamed'));
    const osm = m[6] && /^[wr]\d+$/.test(m[6]) ? `<a href="https://www.openstreetmap.org/${m[6][0] === 'w' ? 'way' : 'relation'}/${m[6].slice(1)}" target="_blank" rel="noopener">${m[6]}</a>` : '–';
    const SRC = Object.fromEntries(['plateau', 'plateau_lod1', 'survey', 'lidar', '3dbag', 'bdtopo', 'mapped', 'floors', 'estimate', 'typical', 'ml', 'reference', 'verified', 'parametric'].map(s => [s, OEI18n.t('dyn.game.src.' + s)]));
    g.$('#g-lens').innerHTML = `<span class="eyebrow">${OEI18n.t('game.lens.eyebrow', { m: Math.round(hit.distance) })}</span><b>${name}</b>
      <dl class="kv"><dt>${OEI18n.t('game.lens.height')}</dt><dd class="num">${m[2].toFixed(1)} m</dd><dt>${OEI18n.t('game.lens.source')}</dt><dd>${SRC[m[4]] || m[4]}</dd>${m[3] ? `<dt>${OEI18n.t('game.lens.floors')}</dt><dd class="num">${m[3]}</dd>` : ''}${g.B.roof_shapes && typeof m[15] === 'number' ? `<dt>${OEI18n.t('game.lens.roof')}</dt><dd>${(g.B.roof_shapes[m[15]] || 'flat').replace(/_/g, ' ')}${g.B.roof_materials[m[13]] && m[15] ? `, ${g.B.roof_materials[m[13]]}` : ''}${(g.B.roof_sources || [])[m[16]] === 'measured' ? OEI18n.t('game.lens.measured') : ''}</dd>` : ''}${gables(bi).length ? `<dt>${OEI18n.t('game.lens.gable')}</dt><dd>${gables(bi).map(k => OEI18n.t('dyn.game.gable.kind.' + k)).join(', ')} (${gableDate(gables(bi)[0])})</dd>` : ''}${m[4] === 'reference' ? `<dt>${OEI18n.t('game.lens.open_data')}</dt><dd class="num">${m[9].toFixed(1)} m</dd>` : ''}<dt>OSM</dt><dd>${osm}</dd></dl>`;
    g.$('#g-lens').hidden = false;
    clearTimeout(lens.t);
    lens.t = setTimeout(() => { g.$('#g-lens').hidden = true; g.U.uSel.value = -1; }, 6000);
    for (const l of g.openLines()) {
      const s = g.stepOf(l), got = g.ls(l).inspected;
      if (s && s.type === 'inspect' && s.sources.includes(m[4]) && !got.includes(m[4])) { got.push(m[4]); g.A.chime(); g.H.toast(OEI18n.t('game.lens.found', { what: SRC[m[4]], n: got.length, of: s.sources.length })); g.checkSteps(); }
      if (s && s.type === 'gable') for (const k of gables(bi)) if (s.kinds.includes(k) && !got.includes(k)) {
        got.push(k); g.A.chime(); g.H.toast(OEI18n.t('dyn.game.gable.found.' + k, { date: gableDate(k), n: got.length, of: s.kinds.length })); g.checkSteps();
      }
    }
  }
  return { aimed, alight, alightRail, board, boardRail, closeupCamera, closeupEnd, currentAction, enterHeli, exitHeli, framePhoto, gcHold, heliLap, heliLeft, interact, lens, lookAt, nearWharf, nextFerry, placeNear, rideTarget, spotStamps, takeHelm, unstuck };
};
