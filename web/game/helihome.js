// helihome.js: a part of the game cut out of game.js (tools/cut.js; docs/SEAMS.md, "The cut of game.js").
// `g` is the rest of the game, by name. What this part asks of it:
//   G, H, QC, W, angDiff, camera, heliAway, heliAwayT, heliHome, heliHomeLast, heliHomeWhy, heliParkT, heliWait,
//   inRoad, nav, overture, padCheck, player, story, storyFlown, vlib, vopts, walk, world
// and what it gives back:
//   HELI_HOME, heli, heliBlock, heliHomeNow, heliHomeStep, heliOnRoad, heliToPad, storyHeliDrop
'use strict';
window.OEGameHeliHome = function (g) {
  const padAt = (g.G.helipads[0] || { at: [g.G.start.at[0] + 20, g.G.start.at[1], 2] }).at;
  const heli = OEVehicles.helicopter(g.world, g.nav, padAt, g.vopts);
  if (g.G.helipads[0] && g.G.helipads[0].heading != null) heli.st.h = g.G.helipads[0].heading * Math.PI / 180;
  // One helicopter serves every pad. It starts on the first, by the start; walk (or ride) towards
  // another pad while it stands shut down far out of sight, and it is waiting there when you
  // arrive, as a pilot's quest expects (the pad within 300 m of you, it more than 700 m away).
  // In a story the helicopter is seen only on its pad through the frame before its flight and in that flight (ctx.board,
  // ctx.film), and was held all the same in every other frame, out of sight: 9.5 MB of a phone's GPU through frame 5's
  // Stop and frames 6 and 7 (main red, run 529), and from the title through frames 1 to 3. Through those two frames it is
  // fetched as ever (by being near, and from the title on a desktop), so that it is warm by the flight: asked for later, a
  // case taken up at frame 5 on the street flew before it was, and the film's wait for it started the flight's score
  // outside the tap that began it. In every other frame it is not asked for and is let go (storyHeliDrop). The walk, and
  // the title before a case is chosen (storyCase), keep it as before. true while the story has it put away
  const storyCase = () => !!(g.story && g.story.state && g.story.state.phase !== 'idle' && g.story.state.phase !== 'dressed'); // (from its first card to its last, the last card's too; not under the title, 'dressed', where the frame a case will be taken up at is not yet known)
  // (a flight in this frame not yet flown, or in the next: fetched as ever then, by being near and from the title, so that it
  // is warm by the flight; in every other frame of a case it is put away)
  const storyHeliFlies = () => { const s = g.story && g.story.state, F = s && s.ep && s.ep.frames; if (!F) return true; const fl = f => !!(f && f.flight && f.flight.craft !== false); return (fl(F[s.fi]) && g.storyFlown !== s.fi) || fl(F[s.fi + 1]); };
  const storyHeliAway = () => storyCase() && !g.walk && !g.heliWait && !g.heliAway && !heli.st.on && g.player.mode !== 'heli' && !(g.overture && g.overture.active && g.overture.story) && !storyHeliFlies(); // (overture.story: a flight's film, ctx.film; the opening's film flies no helicopter)
  // (let go at once: the story's guards above say it is not flying, not waiting and out of sight. Two seconds of the game's
  // own frames first was a wait main's full tier, its stills drawn and its frames held, did not give a case taken up at
  // frame 7 before its first stills, and the model stood held through them: run 585)
  function storyHeliDrop() {
    if (!storyHeliAway() || heli.group.visible || !heli.drop || !(heli.late && heli.late().real)) return; // (real: made, warm or still warming)
    if (heli.drop()) console.info('helicopter: let go, the story has put it away');
  }
  function heliToPad() {
    if ((g.padCheck -= 1) > 0) return;
    g.padCheck = 30; // every half second or so
    const st = heli.st;
    if (!heli.loaded() && !storyHeliAway() && Math.hypot(st.x - g.player.x, st.y - g.player.y) < (g.QC.budget && g.QC.budget.extras === false ? 150 : 800)) heli.want(); // its model, once you are near it (in a story, only for the frames that show it: storyHeliAway)
    if (!heli.loaded() && heli.hurry && Math.hypot(st.x - g.player.x, st.y - g.player.y) < 80) heli.hurry(); // (and its pictures first as you come to its pad, or to the foot of the tower it stands on: it is not drawn until warm)
    if (!st.landed || st.on || st.rotor > 0.02 || st.door > 0 || Math.hypot(st.x - g.player.x, st.y - g.player.y) < 700) return;
    for (const p of g.G.helipads) {
      if (Math.hypot(p.at[0] - g.player.x, p.at[1] - g.player.y) > 300 || Math.hypot(p.at[0] - st.x, p.at[1] - st.y) < 20) continue;
      Object.assign(st, { x: p.at[0], y: p.at[1], z: p.at[2], vx: 0, vy: 0, vz: 0, yawRate: 0, pitch: 0, roll: 0, speed: 0, under: null });
      if (p.heading != null) st.h = p.heading * Math.PI / 180;
      heli.update(0, {}, []);
      return;
    }
  }
  // The helicopter set down on a road (a street, a junction, the crossing) is an obstacle to everything that uses it, as a
  // car stopped there is (issue: the traffic drove through it). heliBlock() is its footprint as the road reads it: one box
  // round the hull, cabin and tail boom, and round the whole rotor disc (turning, or stopped and drooping over a bus's
  // roof; and a car queued up to its hull was under the blades as they spooled up), half a metre to spare,
  // facing the way it faces; null when it is not down on a road (up in the air over the cars, on a pad, on a roof, out
  // of sight). The traffic (cars.extra, below), the rides and the autopilot (rides.js inTheWay) and the crowd (actors.js,
  // stepped out of an api.extra's box) all read it; your own car hits its hull boxes (carBoxes).
  const HELI_ROTOR = ((g.vlib && g.vlib.info && g.vlib.info.helicopter) || {}).rotor_radius_m || 5.1;
  let heliRoadAt = null, heliRoad = false;
  function heliOnRoad(z = heli.st.z) {
    const st = heli.st;
    if (!heliRoadAt || Math.hypot(st.x - heliRoadAt[0], st.y - heliRoadAt[1]) > 0.5 || Math.abs(z - heliRoadAt[2]) > 0.5) {
      heliRoadAt = [st.x, st.y, z];
      heliRoad = g.inRoad(st.x, st.y, z, HELI_ROTOR + 1) && !g.G.helipads.some(p => Math.hypot(p.at[0] - st.x, p.at[1] - st.y) < 15 && Math.abs(p.at[2] - z) < 4);
    }
    return heliRoad;
  }
  function heliBlock() {
    const st = heli.st;
    if (g.heliHome && g.heliHome.phase !== 'spool' && g.heliHome.phase !== 'up') return null; // (drawn or not: a stand-in waiting on its model is in the road all the same)
    const g0 = g.nav.groundBelow(st.x, st.y, st.z + 0.5);
    if (st.z - g0 > (st.landed || g.heliHome ? 4 : 8) || !heliOnRoad(g0)) return null; // (coming down, held off from 8 m up, time for a car at speed to stop short; lifting off, 4 m up, its skids over a bus's roof, the road is the road's again)
    const fx = Math.sin(st.h), fy = Math.cos(st.h);
    let a0 = -2.5, a1 = 2.5, b0 = -1.3, b1 = 1.3, top = 3.6;
    for (const q of heli.boxes()) {
      const dx = q.x - st.x, dy = q.y - st.y, a = dx * fx + dy * fy, b = -dx * fy + dy * fx;
      a0 = Math.min(a0, a - q.hl); a1 = Math.max(a1, a + q.hl); b0 = Math.min(b0, b - q.hw); b1 = Math.max(b1, b + q.hw); top = Math.max(top, q.z - st.z + q.top);
    }
    { a0 = Math.min(a0, -HELI_ROTOR); a1 = Math.max(a1, HELI_ROTOR); b0 = Math.min(b0, -HELI_ROTOR); b1 = Math.max(b1, HELI_ROTOR); }
    const m = 0.5, ac = (a0 + a1) / 2, bc = (b0 + b1) / 2;
    return { id: 'heli', x: st.x + fx * ac - fy * bc, y: st.y + fy * ac + fx * bc, z: st.z, h: st.h, half: (a1 - a0) / 2 + m, hw: (b1 - b0) / 2 + m, top };
  }
  // Left on a road, it does not stay there: once you have walked away from it (30 m off for 8 s, or 12 m off for a minute
  // and a half; never while you stand beside it), its pilot takes it home to SHIBUYA SKY's roof, as an open world's
  // vehicles go back where they belong. In sight, it starts up, lifts straight up off the street the way it came down,
  // turns for the roof, climbs over everything between (the roofs under its way, sampled a rotor and more to either
  // side, with 25 m to spare: tools/flight_clear.py's margins), crosses and comes down onto its pad; out of sight it is
  // put back there unseen. A pad or a roof is parking, not blocking: it is left where it is.
  const HELI_HOME = g.G.helipads[0] || null;
  const heliHomeF = new THREE.Frustum(), heliHomeM = new THREE.Matrix4(), heliHomeS = new THREE.Sphere();
  function heliSeen() {
    const st = heli.st;
    if (Math.hypot(st.x - g.camera.position.x, st.y + g.camera.position.z) > 600) return false;
    g.camera.updateMatrixWorld(); // (as it stands now, not as the last frame drew it)
    heliHomeF.setFromProjectionMatrix(heliHomeM.multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse));
    return heliHomeF.intersectsSphere(heliHomeS.set(g.W(st.x, st.y, st.z + 1.5), 8));
  }
  function heliHomeNow() {
    const st = heli.st, p = HELI_HOME.at;
    Object.assign(st, { x: p[0], y: p[1], z: p[2], vx: 0, vy: 0, vz: 0, yawRate: 0, pitch: 0, roll: 0, speed: 0, fwd: 0, lift: 0, under: null, on: false, landed: true, scripted: false });
    if (HELI_HOME.heading != null) st.h = HELI_HOME.heading * Math.PI / 180;
    heli.place(); g.heliHome = null; heliRoadAt = null;
  }
  function heliHomeStep(dt) {
    const st = heli.st;
    if (!HELI_HOME) return;
    if (!g.heliHome) {
      if (g.player.mode === 'heli' || g.heliWait || g.heliAway || st.on || !st.landed || st.door > 0 || !heliBlock()) { g.heliHomeWhy = g.player.mode === 'heli' ? 'flown' : g.heliWait || g.heliAway ? 'story' : st.on ? 'on' : !st.landed ? 'up' : st.door > 0 ? 'door' : `off the road at ${st.x.toFixed(1)}, ${st.y.toFixed(1)}, ${st.z.toFixed(2)} over ${g.nav.groundBelow(st.x, st.y, st.z + 0.5).toFixed(2)}`; g.heliAwayT = g.heliParkT = 0; return; }
      const d = Math.hypot(st.x - g.player.x, st.y - g.player.y) + (g.player.mode === 'foot' ? Math.max(0, Math.abs(st.z - g.player.z) - 3) * 3 : 0);
      if (d < 12) { g.heliHomeWhy = 'you beside it'; g.heliAwayT = g.heliParkT = 0; return; }
      g.heliParkT += dt; g.heliAwayT = d > 30 ? g.heliAwayT + dt : 0;
      g.heliHomeWhy = 'waiting';
      if (g.heliAwayT < 8 && g.heliParkT < 90) return;
      g.heliAwayT = g.heliParkT = 0;
      // (straight up from where it stands: anything over it, a viaduct, a deck, an awning, and it waits to be put back unseen)
      let over = false;
      for (let k = 0; k < 9; k++) { const a = k * Math.PI / 4, r = k < 8 ? HELI_ROTOR : 0, x = st.x + Math.sin(a) * r, y = st.y + Math.cos(a) * r; if (g.nav.groundBelow(x, y, st.z + 400) > st.z + 1.5) over = true; }
      if (!heliSeen() || over) { g.heliHomeWhy = g.heliHomeLast = over ? 'something over it' : `put back unseen (the camera ${Math.hypot(st.x - g.camera.position.x, st.y + g.camera.position.z).toFixed(0)} m off, at ${g.camera.position.x.toFixed(0)}, ${(-g.camera.position.z).toFixed(0)}, ${g.camera.position.y.toFixed(0)})`; if (!heliSeen()) heliHomeNow(); return; }
      // the height to cross at: over every roof under its way (and a rotor and a margin to either side of it), and over its pad
      const p = HELI_HOME.at, L = Math.hypot(p[0] - st.x, p[1] - st.y), ux = (p[0] - st.x) / (L || 1), uy = (p[1] - st.y) / (L || 1);
      let top = Math.max(st.z, p[2]);
      for (let s = 0; s <= L; s += 4) for (const w of [-16, -8, 0, 8, 16]) { const x = st.x + ux * s - uy * w, y = st.y + uy * s + ux * w; top = Math.max(top, g.nav.groundBelow(x, y, 2000)); }
      g.heliHome = { phase: 'spool', t: 0, cruise: top + 25, bear: Math.atan2(ux, uy), v: 0, x0: st.x, y0: st.y, z0: st.z, path: [] };
      st.on = true; st.scripted = true; st.landed = true; st.doorTo = 0;
      g.H.toast(OEI18n.t('game.heli.home'));
      return;
    }
    // (you got back in some other way, or a story took it: the pilot lets go)
    if (g.player.mode === 'heli' || g.heliWait || g.heliAway) { g.heliHome = null; st.scripted = false; return; }
    const F = g.heliHome, p = HELI_HOME.at, padH = HELI_HOME.heading != null ? HELI_HOME.heading * Math.PI / 180 : st.h;
    F.t += dt;
    const turnTo = (h, rate = 0.5) => { const d = Math.max(-rate * dt, Math.min(rate * dt, g.angDiff(h, st.h))); st.h += d; st.yawRate = dt > 0 ? d / dt : 0; };
    const zWas = st.z, xWas = st.x, yWas = st.y;
    let acc = 0;
    if (F.phase === 'spool') { // the rotor up to speed on the street, lights on (vehicles.js update spools it while st.on)
      st.yawRate = 0;
      if (st.rotor > 0.9 && F.t > 2.5) { F.phase = 'up'; F.t = 0; }
    } else if (F.phase === 'up') { // straight up the way it came down, turning for the roof once its skids are clear of the street
      const vz = Math.min(8, Math.max(0.6, (F.cruise - st.z) * 0.6), F.t * 1.5); // (8 m/s at most, a light helicopter's climb)
      st.z = Math.min(F.cruise, st.z + vz * dt); st.landed = false;
      if (st.z > F.z0 + 6) turnTo(F.bear); else st.yawRate = 0;
      if (st.z >= F.cruise - 0.3 && Math.abs(g.angDiff(F.bear, st.h)) < 0.05) { F.phase = 'cross'; F.t = 0; }
    } else if (F.phase === 'cross') { // over to the pad, nose down to gather speed and up to shed it (2.5 m/s/s each way, at most 22 m/s)
      const dx = p[0] - st.x, dy = p[1] - st.y, d = Math.hypot(dx, dy), want = Math.min(22, Math.sqrt(2 * 2.2 * Math.max(0, d - 0.3)));
      const vWas = F.v; F.v += Math.max(-2.5 * dt, Math.min(2.5 * dt, want - F.v)); acc = dt > 0 ? (F.v - vWas) / dt : 0;
      const step = Math.min(d, F.v * dt);
      if (d > 0.01) { st.x += dx / d * step; st.y += dy / d * step; }
      st.z += (F.cruise - st.z) * Math.min(1, dt * 2);
      if (d > 20) turnTo(Math.atan2(dx, dy)); else st.yawRate = 0;
      if (d < 0.3 && F.v < 0.4) { F.phase = 'down'; F.t = 0; F.v = 0; st.x = p[0]; st.y = p[1]; }
    } else if (F.phase === 'down') { // and down onto the pad, slowing to half a metre a second for the last metres, turned to the pad's heading
      const left = st.z - p[2], vz = Math.max(0.5, Math.min(6, left * 0.45, F.t * 1.5));
      st.z = Math.max(p[2], st.z - vz * dt);
      turnTo(padH);
      if (st.z <= p[2] + 0.01) { heliHomeNow(); return; }
    }
    F.path.push([+st.x.toFixed(2), +st.y.toFixed(2), +st.z.toFixed(2)]); if (F.path.length > 4000) F.path.shift();
    st.vx = dt > 0 ? (st.x - xWas) / dt : 0; st.vy = dt > 0 ? (st.y - yWas) / dt : 0; st.vz = dt > 0 ? (st.z - zWas) / dt : 0; st.speed = Math.hypot(st.vx, st.vy);
    const e = 1 - Math.exp(-dt / 0.4);
    st.pitch += ((st.landed ? 0 : Math.max(-0.24, Math.min(0.3, acc * 0.04 + st.speed * 0.0035))) - st.pitch) * e; st.roll += (-st.yawRate * 0.12 * Math.min(1, st.speed / 8) - st.roll) * e;
    st.fwd = Math.max(-1, Math.min(1, acc / 6 + st.speed / 50)); st.lift = Math.max(-1, Math.min(1, st.vz / 8));
    st.on = true; st.scripted = true; heli.group.visible = true;
    if (!heli.loaded()) heli.want();
    heli.place();
  }
  return { HELI_HOME, heli, heliBlock, heliHomeNow, heliHomeStep, heliOnRoad, heliToPad, storyHeliDrop };
};
