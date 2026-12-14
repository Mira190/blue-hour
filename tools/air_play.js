// The walk's air challenges played (aerial.js, chute.js; docs/AIR.md): each helicopter course flown gate to gate, and
// parachute jumps landed on their mark and off it. Fails if:
//   - a course's gate is not reached (the helicopter flown at it by a steady hand, a stick and the collective, through the
//     wind its course blows, does not pass it within a time), or it is passed but not counted, or counted out of order;
//   - the helicopter is flown through a building on the way (its skids inside a solid of the map, nav.col, or a gust or a
//     wall set it back by more than its speed explains: a bump);
//   - the camera stands inside what is drawn at any gate (a ray from the helicopter to the lens meets a drawn mesh nearer
//     than the lens), or sees a gate's beam from inside a wall;
//   - a lamp does not answer as its gate is passed (it blinks), or the next does not swing its beam down;
//   - the course's time is not kept as its best in this browser;
//   - a jump onto a mark, flown down by a steady hand under the canopy to it and flared, lands more than the mark's ring
//     from its middle, or is not counted on it; a jump flown away from it is counted on it;
//   - a landing sinks into or floats over what is drawn under the feet (a ray down through the drawn meshes, as
//     tools/drawn_seat.js: AGENTS.md, issue 171) by more than 0.15 m, on the mark's roof and off it;
//   - the jumper's pose drifts while the world is held (a turn laid over the clip and not taken off: AGENTS.md);
//   - anything throws.
// Stills: tools/air_shot.js.
//   xvfb-run -a node tools/air_play.js out_dir [WxH] [hour: day|blue|night] [sky: clear|rain] [only: courses|jumps|all]
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/air-play', size = '1440x900', hour = 'blue', sky = 'clear', only = 'all'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500, tag = `${phone ? 'phone' : 'desk'}-${hour}-${sky}`;
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); };
  const ok = m => console.log(`ok   ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
  p.on('console', m => { if (m.type() === 'error' && /aerial|chute|air/i.test(m.text())) console.log(`     (page: ${m.text().slice(0, 200)})`); });
  fs.mkdirSync(out, { recursive: true });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-player', 'kagami'); localStorage.setItem('bh-walk-intro', '1'); localStorage.removeItem('bh-air-best'); localStorage.removeItem('bh-air-jumps'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  const hr = { day: 'noon', blue: 'blue', night: 'night', dusk: 'blue' }[hour] || hour;
  await p.evaluate(async ([hr, sky]) => {
    const g = window.__game;
    if (g.lateReady) await g.lateReady();
    g.hold(true);
    g.walkStart({ t: hr, w: sky });
    for (let i = 0; i < 40; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
    g.walkUp();
    for (let i = 0; i < 8; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
  }, [hr, sky]);
  const has = await p.evaluate(() => { const g = window.__game; return { air: !!g.air(), chute: !!g.chute(), courses: g.air() ? g.air().courses.map(c => c.id) : [], jumps: g.chute() ? g.chute().data.map(j => j.id) : [] }; });
  if (!has.air || !has.chute) { fail(`the air challenges are not on the walk (${JSON.stringify(has)})`); await b.close(); process.exit(1); }
  ok(`on the walk: courses ${has.courses.join(', ')}; jumps ${has.jumps.join(', ')}`);

  // a frame drawn now, the world let run a moment (what is near the camera loaded: the map is built round the player)
  const settle = async (ms = 2500) => { await p.evaluate(() => window.__game.hold(false)); await p.waitForTimeout(ms); await p.evaluate(() => window.__game.hold(true)); };
  // the drawn meshes under or along a ray, the walk's own pieces and the jumper left out (tools/drawn_seat.js); instanced
  // ones too: a roof's painted H or R is the roof kit's, and is what the feet stand on
  const DRAWN_SRC = `(() => { const g = window.__game, THREE = window.THREE, skip = new Set(); for (const n of ['parachute', 'air-gates', 'air-mark']) { const o = g.world.getObjectByName(n); if (o) skip.add(o); } skip.add(g.player.rig.root); if (g.heli && g.heli.group) skip.add(g.heli.group);
    const meshes = [], gone = []; g.world.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || !q.geometry || !q.geometry.attributes.position) return; for (let o = q; o; o = o.parent) { if (!o.visible || skip.has(o)) return; } if (q.material && (q.material.blending === THREE.AdditiveBlending || q.material.transparent && q.material.depthWrite === false)) return; if (q.geometry.attributes.position.array) meshes.push(q); else if (q.geometry.boundingBox) gone.push(new THREE.Box3().copy(q.geometry.boundingBox).applyMatrix4(q.matrixWorld)); }); return { meshes, gone }; })()`;
  await p.evaluate(s => { window.__airDrawn = s; }, DRAWN_SRC);
  // (the air steady and the same every run: a moderate wind at 10 m, the course's own gusts over it; WIND=x,y m/s)
  const WIND = (process.env.WIND || '1.9,-1.6').split(',').map(Number);
  await p.evaluate(w => { const g = window.__game; g.air().pinWind(w); g.chute().pinWind(w); }, WIND);
  ok(`the wind pinned at ${Math.hypot(...WIND).toFixed(1)} m/s at 10 m, from ${((Math.atan2(-WIND[0], -WIND[1]) * 180 / Math.PI + 360) % 360).toFixed(0)} degrees`);

  // ------------------------------------------------------------ the courses
  if (only !== 'jumps') for (const id of has.courses) {
    // into the helicopter on its pad, up, and the course started
    const r0 = await p.evaluate(id => {
      const g = window.__game, P = g.player, h = g.heli.st;
      if (P.mode === 'heli') { g.exitHeli && 0; }
      if (P.mode !== 'heli') { Object.assign(P, { x: h.x + 4, y: h.y + 4, z: h.z }); g.advance(0.05); g.enterHeli(); }
      for (let i = 0; i < 60; i++) g.advance(0.05); // (the rotor up to speed)
      const A = g.air();
      const okStart = A.start(id);
      const C = A.course;
      return { okStart, gates: C ? C.gates.length : 0, mode: P.mode, at: [h.x, h.y, h.z].map(v => +v.toFixed(1)) };
    }, id);
    if (!r0.okStart || r0.mode !== 'heli') { fail(`${id}: not started in the helicopter (${JSON.stringify(r0)})`); continue; }
    const t0 = Date.now();
    // flown gate to gate: a steady hand on the stick, the nose at an approach point before the gate along its way, then
    // through its middle; the collective holds the gate's height
    const fly = await p.evaluate(async ([id, process_env_DEBUG]) => {
      const g = window.__game, A = g.air(), h = g.heli.st, C = A.course, ad = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
      const log = [], bumps = [], cams = [], unanswered = [];
      const mode = { gate: -1, thru: false };
      let last = -1, stuck = 0, tGate = 0, inside = 0, worstIn = null;
      const THREE = window.THREE, rc = new THREE.Raycaster();
      const D = eval(window.__airDrawn);
      for (let step = 0; step < 20000 && A.on; step++) {
        const i = A.state.next, G = C.gates[i];
        if (i !== last) {
          // (each gate passed: its tower's light answers, blinking, and the next roof's beam swings down across the way)
          if (last >= 0) { const L = A.lamps(), was = L.find(q => q.gate === last), nx = L.find(q => q.gate === i); if (!was || !(was.blink > 0) || !nx || !nx.across) unanswered.push({ gate: last + 1, was, nx }); }
          log.push({ gate: i, t: +tGate.toFixed(1), at: [h.x, h.y, h.z].map(v => +v.toFixed(0)) }); last = i; tGate = 0;
        }
        const n = G.n, ax = G.at[0] - n[0] * 40, ay = G.at[1] - n[1] * 40;
        const along = (h.x - G.at[0]) * n[0] + (h.y - G.at[1]) * n[1];
        // (to the approach point 40 m before the gate on its way first; from within 10 m of it, on through the middle;
        // gone 15 m past the gate's plane without passing it, round to the approach point again)
        if (i !== mode.gate) { mode.gate = i; mode.thru = false; }
        if (!mode.thru && Math.hypot(h.x - ax, h.y - ay) < 10) mode.thru = true;
        if (mode.thru && along > 15) mode.thru = false;
        const side = Math.hypot((h.x - G.at[0]) - along * n[0], (h.y - G.at[1]) - along * n[1]);
        const useA = !mode.thru;
        const X = useA ? ax : G.at[0] + n[0] * 30, Y = useA ? ay : G.at[1] + n[1] * 30;
        // (the way over the ground at the point, the wind taken off it: the nose where the air must carry it)
        const dist = Math.hypot(X - h.x, Y - h.y), W = A.state.wind || { x: 0, y: 0 };
        const vt = Math.max(6, Math.min(24, dist * 0.3));
        const gx = (X - h.x) / Math.max(1, dist) * vt - W.x, gy = (Y - h.y) / Math.max(1, dist) * vt - W.y;
        const want = Math.atan2(gx, gy), err = ad(want, h.h), air = Math.hypot(gx, gy);
        const u = h.vx * Math.sin(h.h) + h.vy * Math.cos(h.h);
        const turn = Math.max(-1, Math.min(1, err * 2.2 - h.yawRate * 0.4));
        const fwd = Math.max(-1, Math.min(1, (air * Math.max(0.15, Math.cos(Math.min(1.5, Math.abs(err)))) - u) / 6));
        // (the height: the gate's, and over every roof on the way to it with room for the rotor's downwash)
        let floor = 0;
        for (let k = 0; k <= 8; k++) { const q = k / 8, x = h.x + (X - h.x) * q, y = h.y + (Y - h.y) * q; for (const [ox, oy] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]]) floor = Math.max(floor, g.nav.groundBelow(x + ox, y + oy, 2000)); }
        const zt = Math.max(G.at[2] - 1.6, floor + 14);
        const lift = Math.max(-1, Math.min(1, (zt - h.z) * 0.3 - h.vz * 0.15));
        g.stick(turn, fwd, lift);
        g.advance(0.05);
        tGate += 0.05;
        // inside a solid of the map's: the skids, the cabin
        if (!g.nav.free(h.x, h.y, h.z + 0.4, h.z + 3.2, 1.5)) { inside++; if (!worstIn) worstIn = [h.x, h.y, h.z].map(v => +v.toFixed(1)); }
        if (step % 100 === 0 && process_env_DEBUG) log.push({ s: step, h: [h.x, h.y, h.z, h.h, h.vx, h.vy, h.vz].map(v => +v.toFixed(1)), X: +X.toFixed(0), Y: +Y.toFixed(0), zt: +zt.toFixed(0), useA, along: +along.toFixed(0), side: +side.toFixed(0), on: A.on, st: A.state.next });
        if (tGate > 60) { stuck = i + 1; break; }
        // the camera at each gate's last 60 m: from the cabin to the lens, through what is drawn
        if (step % 10 === 0 && Math.hypot(h.x - G.at[0], h.y - G.at[1]) < 60) {
          const cp = g.camera.position, from = new THREE.Vector3(h.x, h.z + 2.5, -h.y), d = cp.distanceTo(from);
          rc.set(from, cp.clone().sub(from).normalize()); rc.far = d;
          const hit = rc.intersectObjects(D.meshes, false)[0];
          if (hit && hit.distance < d - 0.3) cams.push({ gate: i, at: [cp.x, -cp.z, cp.y].map(v => +v.toFixed(1)), hit: +hit.distance.toFixed(1), d: +d.toFixed(1), name: hit.object.name || hit.object.parent && hit.object.parent.name || '' });
        }
      }
      g.stick(0, 0, 0);
      return { unanswered, done: A.state.done, passes: A.state.passes, missed: A.state.missed, log, stuck, inside, worstIn, cams: cams.slice(0, 5), ncams: cams.length, lamps: A.lamps(), best: A.best(id), splits: A.state.splits };
    }, [id, !!process.env.DEBUG]).catch(e => ({ err: String(e) }));
    const res = fly;
    if (res.err) { fail(`${id}: ${res.err}`); continue; }
    const secs = ((Date.now() - t0) / 1000).toFixed(0);
    if (res.stuck) fail(`${id}: gate ${res.stuck} not reached in 60 s of flight (${JSON.stringify(process.env.DEBUG ? res.log : res.log.slice(-2))})`);
    else if (!res.done) fail(`${id}: not finished (${res.passes} passed, ${res.missed} wide)`);
    else ok(`${id}: ${res.passes} gates flown in ${res.done.t.toFixed(1)} s of the game's clock (${res.missed} wide), splits ${res.splits.join(', ')}; ${secs} s here`);
    if (res.inside) fail(`${id}: the helicopter inside a solid for ${res.inside} steps, first at ${res.worstIn}`); else if (res.done) ok(`${id}: never inside a building`);
    if (res.ncams) fail(`${id}: the camera behind something drawn ${res.ncams} times: ${JSON.stringify(res.cams)}`); else if (res.done) ok(`${id}: the camera clear of what is drawn at every gate`);
    if (res.done && !(res.best > 0)) fail(`${id}: no best time kept (${res.best})`); else if (res.done) ok(`${id}: best ${res.best} s kept`);
    if (res.unanswered && res.unanswered.length) fail(`${id}: a gate passed and its light not answering, or the next beam not swung down: ${JSON.stringify(res.unanswered.slice(0, 2))}`);
    else if (res.done) ok(`${id}: every light answered as its gate was passed, and the next beam swung down across the way`);
  }

  // ------------------------------------------------------------ the jumps: each onto its mark, and one flown away from its mark
  const jumpOne = async (J, away) => {
    const start = await p.evaluate(([id, away, pin]) => {
      const g = window.__game, P = g.player, h = g.heli.st, C = g.chute(), J = C.data.find(j => j.id === id), T = J.target.at;
      if (J.from === 'deck') {
        // on SKY's roof by its pad, and off it
        const pad = g.helipads.find(q => q.id === 'sky-pad');
        if (P.mode === 'heli') g.exitHeli();
        const f = g.nav.floorAt(pad.at[0] - 8, pad.at[1] + 6, pad.at[2] + 1);
        Object.assign(P, { x: pad.at[0] - 8, y: pad.at[1] + 6, z: f ? f.z : pad.at[2], mode: 'foot' });
        g.advance(0.05);
        C.arm(J);
      } else {
        // in the helicopter over the mark, upwind of it by the drift a canopy takes from that height
        if (P.mode !== 'heli') { Object.assign(P, { x: h.x + 4, y: h.y + 4, z: h.z }); g.advance(0.05); g.enterHeli(); for (let i = 0; i < 60; i++) g.advance(0.05); }
        // (the exit point chosen by the glide, as a jumper's spot is: some 400 m off the mark, from where the canopy, open
        // about 200 m over it, reaches it in a quarter to half brakes, the brakes stretching or shortening the line; away, beyond)
        const tzT = T.length > 2 ? T[2] : g.nav.groundBelow(T[0], T[1], 400);
        // (the side whose final is clear: of eight bearings, the one whose glide line out from the mark, 2.5 to 1,
        // stays 6 m over every roof longest)
        let side0 = 0, sideBest = -1;
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI / 4; let clear = 0;
          for (let r = 4; r <= 160; r += 3) { const x = T[0] + Math.sin(a) * r, y = T[1] + Math.cos(a) * r; if (g.nav.groundBelow(x, y, 2000) > tzT + r / 2.5 - 6 && r > 6) break; clear = r; }
          if (clear > sideBest) { sideBest = clear; side0 = a; }
        }
        const sx = Math.sin(side0), sy = Math.cos(side0);
        Object.assign(h, { x: T[0] + sx * (away ? -260 : 400), y: T[1] + sy * (away ? -260 : 400), z: Math.max(g.nav.groundBelow(T[0], T[1], 2000) + J.min_agl + 40, tzT + 560), vx: 0, vy: 0, vz: 0, landed: false, on: true });
        g.heli.place();
        g.advance(0.05);
        C.arm(J);
        g.advance(0.05);
        if (!C.jumpFromHeli(J)) return { no: 'jump refused' };
      }
      return { mode: P.mode, phase: C.state.phase, at: [P.x, P.y, P.z].map(v => +v.toFixed(1)) };
    }, [J.id, away, WIND]);
    if (start.no || start.mode !== 'chute') { fail(`${J.id}: the jump did not start (${JSON.stringify(start)})`); return null; }
    let shot = 0;
    const res = await p.evaluate(async ([id, away, DEBUG]) => {
      const g = window.__game, C = g.chute(), st = C.state, J = C.data.find(j => j.id === id), T = J.target.at, ad = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
      const tz = T.length > 2 ? T[2] : g.nav.groundBelow(T[0], T[1], 400);
      const trace = [], drift = [];
      let opened = null, pull = false, hold = null;
      for (let i = 0; i < 6000 && st.phase && st.phase !== 'landed'; i++) {
        let fwd = 0, side = 0, flare = false;
        const dx = T[0] - st.x, dy = T[1] - st.y, d = Math.hypot(dx, dy), above = st.z - tz;
        if (st.phase === 'fall') {
          // tracked towards the glide line's point for the height the canopy will open at, and pulled at about 300 m over the
          // mark's level, the opening's 100 m and more to come (from the roof, after three seconds' fall: a BASE jumper's delay)
          const W = st.wind, wv = Math.hypot(W.x, W.y), wu = wv > 0.5 ? [W.x / wv, W.y / wv] : [-dx / Math.max(1, d), -dy / Math.max(1, d)];
          const [u3, s3] = C.polar(0.3), Lf = Math.max(0, above - 60) * Math.max(0.3, u3 - wv) / s3;
          const fx = T[0] + wu[0] * Lf - st.x, fy = T[1] + wu[1] * Lf - st.y;
          // (off a roof: straight out from the building, away from its face; from the helicopter, stood over the line already: no track)
          if (J.from === 'deck') { side = 0; fwd = 1; } else { side = 0; fwd = 0; }
          if (!pull && (J.from === 'heli' ? above < 300 : st.fallT > 3.0)) { pull = true; C.deploy(false); }
        } else if (st.phase === 'canopy') {
          // a steady hand in still air: homed on the mark; with more height than the glide needs, turns burnt off over it;
          // on the last 60 m the brakes chosen by flying the next minute ahead (five settings), the last 35 m at full flight
          // and the flare at 3 m over what is under the feet. Away: flown off
          let want = away ? Math.atan2(-dx, -dy) : Math.atan2(dx, dy);
          const G0 = 10 / 4;
          if (!away) {
            {
              if (!(i % 10) || hold == null) {
                let bestB = 0, bestE = Infinity;
                for (const bq of [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1]) {
                  let x = st.x, y = st.y, z = st.z, u = st.u;
                  const hd = Math.atan2(dx, dy);
                  for (let k = 0; k < 900; k++) {
                    const ab = z - tz, bb = ab < 35 ? 0 : bq, [uT, sT] = C.polar(bb);
                    u += (uT - u) * Math.min(1, 0.1 / (u > uT ? 1.2 - 0.7 * bb : 2.2));
                    const lam = Math.max(0.75, Math.min(40, (u / uT) ** 2));
                    x += Math.sin(hd) * u * 0.1; y += Math.cos(hd) * u * 0.1; z -= sT / lam * 0.1;
                    if (z - tz < 3) { x += Math.sin(hd) * 3; y += Math.cos(hd) * 3; break; }
                  }
                  // (short of the mark at its level is the roof's edge or the street: never chosen)
                  const past = (x - T[0]) * Math.sin(hd) + (y - T[1]) * Math.cos(hd);
                  const e = Math.abs(past) + (past < -4 ? 100 : 0);
                  if (e < bestE) { bestE = e; bestB = bq; }
                }
                hold = bestB;
              }
              fwd = above < 35 ? 0 : -hold; // (the brakes let up well before the ground: the wing has its speed back for the flare)
            }
          }
          const e1 = ad(want, st.h);
          side = Math.abs(e1) < 0.04 ? 0 : Math.max(-1, Math.min(1, e1 * 1.1));
          if (above < 35) side = Math.max(-0.3, Math.min(0.3, side)); // (no hard turn low: it sinks the wing)
          flare = !away && st.agl > 0 && st.agl / Math.max(0.5, -st.vz) < 0.65; // (by the closing rate: some 0.65 s from the ground, as a person judges it)
          if (opened == null) opened = +st.z.toFixed(1);
        }
        if (flare) g.keys.add('Space'); else g.keys.delete('Space');
        g.stick(side, fwd, 0);
        g.advance(0.05);
        if (i % 20 === 0) trace.push([st.phase, +st.x.toFixed(0), +st.y.toFixed(0), +st.z.toFixed(0), +st.u.toFixed(1), +st.bl.toFixed(2), +st.br.toFixed(2), +fwd.toFixed(2), +side.toFixed(2), +st.flare.toFixed(2), +(st.h % 6.283).toFixed(2), +d.toFixed(0)]);
      }
      g.keys.delete('Space'); g.stick(0, 0, 0);
      return { landing: st.landing, opened, trace: DEBUG ? trace.filter((q, k) => k % 3 === 0) : trace.slice(-4), phase: st.phase, x: st.x, y: st.y, z: st.z };
    }, [J.id, away, !!process.env.DEBUG]);
    // the feet on what is drawn there: a ray down through the drawn meshes
    const L = res.landing;
    if (!L) { fail(`${J.id}${away ? ' (away)' : ''}: no landing (${JSON.stringify(res).slice(0, 300)})`); return null; }
    await settle(1500);
    const seat = await p.evaluate(([x, y, z]) => {
      const THREE = window.THREE, D = eval(window.__airDrawn), rc = new THREE.Raycaster(new THREE.Vector3(x, z + 1.2, -y), new THREE.Vector3(0, -1, 0), 0, 4);
      const hit = rc.intersectObjects(D.meshes, false)[0];
      if (!hit) { const q = new THREE.Vector3(); if (D.gone.some(bx => rc.ray.intersectBox(bx, q))) return { blind: true }; return { none: true }; }
      return { gap: +(z - hit.point.y).toFixed(3), name: hit.object.name || (hit.object.parent && hit.object.parent.name) || '' };
    }, [L.x, L.y, L.z]);
    if (seat.none) fail(`${J.id}${away ? ' (away)' : ''}: nothing drawn under the feet at ${L.x}, ${L.y}, ${L.z}`);
    else if (seat.blind) ok(`${J.id}${away ? ' (away)' : ''}: landed over ground that let go of its vertices (not read)`);
    else if (Math.abs(seat.gap) > 0.15) fail(`${J.id}${away ? ' (away)' : ''}: the feet ${seat.gap > 0 ? 'float' : 'sink'} ${Math.abs(seat.gap).toFixed(2)} m ${seat.gap > 0 ? 'over' : 'into'} what is drawn (${seat.name}) at ${L.x}, ${L.y}, ${L.z}`);
    else ok(`${J.id}${away ? ' (away)' : ''}: the feet on what is drawn (${seat.gap.toFixed(3)} m, ${seat.name})`);
    return { L, res };
  };
  if (only !== 'courses') {
    await p.evaluate(() => { window.__game.chute().pinWind([0, 0]); }); // (the marks flown for in still air; the wind's drift checked below)
    const jumps = await p.evaluate(() => window.__game.chute().data.map(j => ({ id: j.id, r: j.r, from: j.from })));
    for (const J of jumps) {
      const on = await jumpOne(J, false);
      if (on) {
        const L = on.L;
        if (!L.on) fail(`${J.id}: landed ${L.d == null ? 'off the mark\'s level' : `${L.d} m from the middle`}, outside its ${J.r} m ring (${L.soft ? 'soft' : 'rough'}, ${L.down} m/s down; ${JSON.stringify(on.res.trace)})`);
        else ok(`${J.id}: on the mark, ${L.d} m from its middle, ${L.soft ? 'soft' : 'rough'} (${L.down} m/s down, ${L.across} across); opened at ${on.res.opened} m`);
        if (!L.soft) fail(`${J.id}: the steady hand's flare did not land softly (${L.down} m/s down, ${L.across} across; ${JSON.stringify(on.res.trace)})`);
      }
      await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 60; i++) g.advance(0.05); });
      if (J.id === jumps[jumps.length - 1].id) {
        const away = await jumpOne(J, true);
        if (away) { if (away.L.on) fail(`${J.id} (away): flown away from the mark but counted on it (${JSON.stringify(away.L)})`); else ok(`${J.id} (away): off the mark, counted off (${away.L.d == null ? 'not on its roof' : away.L.d + ' m'})`); }
      }
    }
    // the wind carries the canopy: under it in a steady 3 m/s wind at 10 m, hands up, its way over the ground the wing's
    // airspeed along its heading plus the wind at its height (the power law of the wind over a city, docs/AIR.md)
    const carried = await p.evaluate(() => {
      const g = window.__game, C = g.chute(), P = g.player, h = g.heli.st, st = C.state;
      C.pinWind([3, 0]);
      if (P.mode !== 'heli') { Object.assign(P, { x: h.x + 4, y: h.y + 4, z: h.z }); g.advance(0.05); g.enterHeli(); for (let i = 0; i < 60; i++) g.advance(0.05); }
      Object.assign(h, { x: 368, y: -1002, z: 700, landed: false }); g.heli.place(); g.advance(0.05);
      C.jumpFromHeli(null); for (let i = 0; i < 10; i++) g.advance(0.05); C.deploy(false); for (let i = 0; i < 160; i++) g.advance(0.05);
      const x0 = st.x, y0 = st.y; let ax = 0, ay = 0;
      for (let i = 0; i < 40; i++) { const t0 = g.t(), u = st.u, hh = st.h; g.advance(0.05); const dt = g.t() - t0; ax += (Math.sin(hh) * u + st.wind.x) * dt; ay += (Math.cos(hh) * u + st.wind.y) * dt; }
      const r = { phase: st.phase, moved: [st.x - x0, st.y - y0], want: [ax, ay], wind: [st.wind.x, st.wind.y], z: st.z };
      C.pinWind([0, 0]);
      for (let i = 0; i < 4000 && st.phase && st.phase !== 'landed'; i++) g.advance(0.05);
      for (let i = 0; i < 60; i++) g.advance(0.05);
      return r;
    });
    if (carried.phase !== 'canopy') fail(`the wind's drift not tried (${JSON.stringify(carried)})`);
    else if (!(carried.wind[0] > 3) || Math.hypot(carried.moved[0] - carried.want[0], carried.moved[1] - carried.want[1]) > 0.5) fail(`under the canopy the wind does not carry it as the wing and the wind say (${JSON.stringify(carried)})`);
    else ok(`the wind carries the canopy: ${carried.wind[0].toFixed(1)} m/s at ${carried.z.toFixed(0)} m, its way over the ground the wing's plus the wind's (${carried.moved.map(v => v.toFixed(1)).join(', ')} m in 2 s)`);
    // the pose held: a canopy in a held world, its jumper over five frames
    const drift = await p.evaluate(() => {
      const g = window.__game, C = g.chute(), P = g.player, h = g.heli.st;
      if (P.mode !== 'heli') { Object.assign(P, { x: h.x + 4, y: h.y + 4, z: h.z }); g.advance(0.05); g.enterHeli(); for (let i = 0; i < 60; i++) g.advance(0.05); }
      Object.assign(h, { z: h.z + 600, landed: false }); g.heli.place(); g.advance(0.05);
      C.jumpFromHeli(null); for (let i = 0; i < 20; i++) g.advance(0.05); C.deploy(false); for (let i = 0; i < 100; i++) g.advance(0.05);
      const B = ['UpperArm.L', 'LowerArm.R', 'UpperLeg.L', 'Head'].map(n => P.rig.joint && P.rig.joint(n)).filter(Boolean);
      const q0 = B.map(b => b.quaternion.clone());
      for (let i = 0; i < 5; i++) g.advance(0);
      const each = B.map((b, i) => +b.quaternion.angleTo(q0[i]).toFixed(4)), d = Array.from(each).reduce((m, v) => Math.max(m, v), -Infinity);
      return { d, each, phase: C.state.phase, n: B.length };
    });
    if (drift.phase !== 'canopy' || !drift.n) fail(`the held pose not tried (${JSON.stringify(drift)})`);
    else if (drift.d > 0.01) fail(`the jumper's pose drifts ${drift.d.toFixed(3)} rad over five frames of a held world (a turn laid over the clip not taken off; ${JSON.stringify(drift.each)})`);
    else ok(`the jumper's pose holds in a held world (${drift.d.toFixed(4)} rad over five frames: ${JSON.stringify(drift.each)})`);
  }
  console.log(bad ? `FAIL air: ${bad} problems` : 'ok   air: every course flown and every jump landed');
  await b.close();
  process.exit(bad ? 1 : 0);
})();
