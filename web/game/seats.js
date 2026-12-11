// seats.js: a part of the game cut out of game.js (tools/cut.js; docs/SEAMS.md, "The cut of game.js").
// `g` is the rest of the game, by name. What this part asks of it:
//   $, FOOT, G, S, W, blendFrom, cam, clock, dlg, liftLeft, lifts, nav, perch, player, posts, setClock, shows,
//   stage, touch, viewBlend, visitors, waitRun, walk
// and what it gives back:
//   liftStop, seatMarks, seatTouch, sitDown, standUp, trainNext, waitEnd, waitStep, waitWith
'use strict';
window.OEGameSeats = function (g) {
  // the seats the walk marks (walktalk.js places): each until it has been sat on once in this browser, by its name, and
  // none where someone of the place already sits beside it (visitors.js: the seat offered by a person, issue 171)
  const SAT_KEY = 'bh-walk-sat';
  let satOn = null, seatList = null;
  const satGet = () => { if (!satOn) { try { satOn = new Set(JSON.parse(localStorage.getItem(SAT_KEY) || '[]')); } catch (e) { satOn = new Set(); } } return satOn; };
  function seatMarks() {
    if (!g.perch || !g.walk) return [];
    const sat = satGet();
    const sitting = g.visitors && g.visitors.sittingN ? g.visitors.sittingN() : 0; // (made again as someone of the place sits down by a seat, or goes: visitors.js seated)
    if (!seatList || seatList.n !== sat.size || seatList.sitting !== sitting) { seatList = g.perch.list.filter(p => !sat.has(p.name) && p.z != null && !(g.visitors && g.visitors.seated(p.at[0], p.at[1], 2.5))).map(p => ({ id: p.name, x: p.at[0] + p.face[0] * 0.3, y: p.at[1] + p.face[1] * 0.3, z: p.z, label: OEI18n.t('game.walk.sit', { name: p.name }) })); seatList.n = sat.size; seatList.sitting = sitting; if (g.perch.list.some(p => p.z == null)) { for (const p of g.perch.list) g.perch.near(p.at[0], p.at[1], 0); seatList.n = -1; } }
    return seatList;
  }
  // the next train out of Shibuya, by the walk's clock (game.json tonight.trains, the Yamanote's outer loop): the last
  // until it has gone, then the first; `in`: the minutes to it
  function trainNext() {
    const T = ((g.G.tonight || {}).trains || {})['yamanote-n'] || ['00:33', '04:33'], last = g.S.hm(T[0]), first = g.S.hm(T[1]), m = g.clock.min;
    const isFirst = m >= last && m < first, at = isFirst ? first : last;
    return { first: isFirst, at, in: (at - m + 1440) % 1440 };
  }
  // Waiting with someone (walktalk.js wall: Nagi, for her train). You sit on Hachiko's wall and they sit beside you, and
  // the night passes by itself while the crossing goes on: faster where nothing happens, slower near the night's moments
  // (`says`: a line at a minute, said over them as it comes round), until a few minutes before the train. Standing up (E)
  // ends it where it is; the wait can be taken up again
  function waitWith(n, plan) {
    const st = g.perch && g.perch.list[0];
    if (!st || st.z == null || g.player.mode !== 'foot') return false;
    // (you on the seat, its corner; a copy of it, so that who sits beside you is this wait's alone)
    const seat = Object.assign({}, st);
    sitDown(seat);
    if (g.touch) g.$('#gt-jump').hidden = true; // (no Time-lapse button: the wait passes the night by itself)
    // (beside you on the stone itself: plan.beside, a point along the wall's end block; the seat is its outer corner, so a
    // step to either side of you along the seat's own line was over the setts, and she sat on the air)
    const [x, y] = plan.beside || [st.at[0] - st.face[1] * 0.75, st.at[1] + st.face[0] * 0.75];
    n.fixed = true; n.sit = true; n.rig.legRake = st.rake; n.rig.seatH = st.seat; n.rig.reach = g.W(x + st.face[0] * 0.26, y + st.face[1] * 0.26, st.z + 0.5); // (her hands in her lap, as yours are)
    seat.with = [x, y]; // (perch.js: the seat's shot keeps the two of you in it)
    n.x = x; n.y = y; n.z = st.z; n.h = st.h; n.rig.root.position.copy(g.W(n.x, n.y, n.z)); n.rig.root.rotation.y = Math.PI - n.h;
    if (n.post) g.posts.move(n.post, n.x, n.y, n.z);
    const left = Math.max(1, trainNext().in - (plan.before || 3));
    g.waitRun = { n, plan, left, total: left, said: new Set(), st: seat };
    return true;
  }
  function waitEnd(done) {
    const w = g.waitRun; if (!w) return;
    g.waitRun = null;
    const n = w.n; n.sit = false; delete n.rig.legRake; n.rig.reach = n.rig.seatH = n.rig.thighDown = null; w.st.with = null;
    const f = g.nav.stand(n.x + w.st.face[0] * 0.8, n.y + w.st.face[1] * 0.8, w.st.z + 0.5, { rMax: 3 }); // (up off the stone, onto her feet in front of where she sat)
    if (f) { n.x = f.x; n.y = f.y; n.z = f.z; n.rig.root.position.copy(g.W(n.x, n.y, n.z)); if (n.post) g.posts.move(n.post, n.x, n.y, n.z); }
    if (g.player.mode === 'seat') standUp();
    (done ? w.plan.done : w.plan.cancel || (() => {}))();
  }
  function waitStep(dt) {
    const w = g.waitRun;
    if (g.player.mode !== 'seat') { waitEnd(false); return; } // (stood up: the wait ends where it is)
    if (g.dlg.open) return; // (a word said over the wait holds it)
    // (the rate: the whole wait in about forty seconds, never slower than the wall's own time-lapse; slowed to a walk's pace
    // for a few minutes round each of the night's moments, so that it is seen)
    const says = w.plan.says || [], near = says.some(([hm]) => { const d = (g.S.hm(hm) - g.clock.min + 1440) % 1440; return d < 5 || d > 1438; });
    const rate = near ? 1.2 : Math.max(2.5, w.total / 40);
    const wm = Math.min(w.left, rate * dt);
    w.left -= wm; g.clock.own = true; g.clock.min += wm; if (g.clock.min >= 1440) g.setClock(g.clock.y, g.clock.m, g.clock.d, g.clock.min);
    for (const [hm, line] of says) {
      if (w.said.has(hm)) continue;
      const d = (g.clock.min - g.S.hm(hm) + 1440) % 1440;
      if (d < 3 && w.plan.say) { w.said.add(hm); w.plan.say(line); }
    }
    if (w.left <= 0) waitEnd(true);
  }
  function sitDown(st) {
    g.player.seatFrom = { x: g.player.x, y: g.player.y, z: g.player.z, h: g.player.h };
    Object.assign(g.player, { mode: 'seat', x: st.at[0], y: st.at[1], z: st.perch ? st.z : st.at[2], h: st.h, speed: 0, ground: true, vz: 0 });
    g.cam.lookYaw = 0; g.cam.lookPitch = st.pitch || 0; g.cam.lastInput = -10;
    if (st.perch) { // (on a low wall, perch.js: its rake, the feet further out so the hips come down onto the stone, laid each frame in simulate)
      satGet().add(st.name); try { localStorage.setItem(SAT_KEY, JSON.stringify([...satOn])); } catch (e) { /* storage blocked */ }
      g.perch.sit(st); seatTouch(true); if (g.touch) g.$('#gt-jump').hidden = false; g.stage.classList.add('at-perch'); // (story.css: its button shown)
      g.blendFrom(1.1, true); // (from over your shoulder round to the seat's tripod, not a cut)
      return;
    }
    // (straight into your own eyes, as before the hand-overs blended: and a hand-over still easing, a stand-up from the
    // seat before, which held a view in the world the eyes are no longer near, is ended)
    g.viewBlend.t = 1;
    g.shows.sit(st);
    seatTouch(true);
  }
  // in a seat there is nowhere to walk: on a phone the joystick, Jump, Run and Guess are put away; a finger looks
  // round and the action button stands you up
  function seatTouch(on) { if (g.touch) for (const id of ['#gt-joy', '#gt-jump', '#gt-run', '#gt-down', '#gt-lens']) g.$(id).hidden = on; }
  function standUp() {
    const st = (g.perch && g.perch.seat) || g.shows.seat, tri = st && st.perch ? g.perch.tripod : null;
    if (st && st.perch) { g.perch.stand(); g.player.rig.legRake = g.player.rig.reach = g.player.rig.seatH = g.player.rig.thighDown = null; g.stage.classList.remove('at-perch'); g.player.seatFrom = { x: st.at[0] + st.face[0] * 0.7, y: st.at[1] + st.face[1] * 0.7, z: st.z }; } else g.shows.stand(); // (off the wall: up onto your feet at its foot, facing the crossing)
    const f = g.player.seatFrom;
    seatTouch(false);
    const p = (f && g.nav.stand(f.x, f.y, f.z + 0.5, { rMax: 3 })) || g.nav.stand(g.player.x, g.player.y, g.player.z + 0.5, { rMax: 4 }) || f || g.player;
    Object.assign(g.player, { mode: 'foot', x: p.x, y: p.y, z: p.z, h: st ? st.h : g.player.h, speed: 0, ground: true, vz: 0 });
    // (off a perch the camera stays on the tripod's side of you, never swung round over the wall and its lantern behind)
    g.cam.mode = 'chase'; g.cam.yaw = tri ? Math.atan2(g.player.x - tri[0], g.player.y - tri[1]) : g.player.h; g.cam.pitch = g.FOOT.pitch; g.cam.dist = g.FOOT.dist;
    g.blendFrom(0.7, true); // (from the seat's eyes out to over your shoulder, not a cut)
    g.player.rig.root.visible = true;
  }
  // The stop a ride has just set you down at offers no ride until you have walked out of it once, as a lift you have just
  // stepped out of in a game does not ask you straight back in: the player is set down on the stop itself, and at
  // SHIBUYA SKY 46F "Take the lift to Shibuya Scramble Square, street level" stood in the middle of a phone's screen the
  // moment you were up, over the way on to the roof (the owner's phone, November 2026). liftLeft: { l, i }, or null
  function liftStop(x, y, z) {
    for (const l of g.lifts) for (let i = 0; i < l.stops.length; i++) {
      const s = l.stops[i], at = Math.hypot(s.at[0] - x, s.at[1] - y) < 3.0 && Math.abs(s.at[2] - z) < 2.5;
      if (g.liftLeft && g.liftLeft.l === l && g.liftLeft.i === i) { if (at) continue; g.liftLeft = null; } // (out of it: it offers the ride again)
      if (at) return { l, i };
    }
    return null;
  }
  return { liftStop, seatMarks, seatTouch, sitDown, standUp, trainNext, waitEnd, waitStep, waitWith };
};
