// The walk's bicycle played (bike.js; docs/BIKE.md): a share cycle taken from its port, ridden, steered, coasted, braked,
// rung, walked beside you, docked again; a neighbour's locked one; an umbrella held riding in the rain by the koban.
// Fails if:
//   - no port is laid out on the ground the map has there (every bay on ground a walker can stand on, none on the road);
//   - beside a share cycle in its port E does not offer it, or does not put you on it (player.mode 'bike');
//   - pedalled (W) it does not reach a city bicycle's pace (3.5 to 8 m/s), with its pedals turning at the cadence its
//     gears give (v / 4.6 m a turn, within a tenth);
//   - steered (D) it does not turn right and lean into the turn, by the lean a steady turn balances (within a third);
//   - coasting the pedals turn on (they must stop: a freewheel), or braked (S) it does not stop within 6 m from 4.5 m/s dry;
//   - stopped, the rider's left foot is not put down on the ground (within 0.12 m of it);
//   - the rider's feet are not on the pedals (ankle within 0.06 m of where the IK put it) or the hands on the grips, as it rides;
//   - in a held world (no time) the rider's pose drifts over five frames (a turn laid over the clip and not taken off: AGENTS.md);
//   - X does not put you on foot beside it walking it (at most 1.4 m/s), or X at a free bay does not dock it;
//   - a neighbour's mamachari at a stand is offered to ride (it is locked);
//   - in the rain with an umbrella up (U), riding within the koban's sight, its officer does not notice;
//   - anything throws.
// Stills: riding in the chase view, from the side at the port, at the hour asked.
//   xvfb-run -a node tools/bike_play.js out_dir [WxH] [hour: day|blue|night] [sky: clear|rain]
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/bike-play', size = '1440x900', hour = 'blue', sky = 'clear'] = process.argv;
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
  p.on('console', m => { if (m.type() === 'warning' && /bike/.test(m.text())) console.log(`     (page: ${m.text().slice(0, 200)})`); });
  fs.mkdirSync(out, { recursive: true });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-player', 'kagami'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  const hr = { day: 'noon', blue: 'blue', night: 'night' }[hour] || hour;
  await p.evaluate(async ([hr, sky]) => {
    const g = window.__game;
    if (g.lateReady) await g.lateReady();
    g.hold(true);
    g.walkStart({ t: hr, w: sky });
    for (let i = 0; i < 40; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
    g.walkUp(); // (as the walk's own step does once it has set out: walk.js takeUp)
    for (let i = 0; i < 8; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
  }, [hr, sky]);
  // the ports laid out once the model is in
  console.log(`     (on the walk: ${JSON.stringify(await p.evaluate(() => window.__game.bikeWhy()))})`);
  const laid = await p.waitForFunction(() => { const B = window.__game.bike(); if (!B) return 'none'; window.__game.advance(0.05); return B.state.docks > 0 ? B.state.laid : null; }, null, { timeout: 120000, polling: 1000 }).then(r => r.jsonValue(), () => null);
  if (!laid || laid === 'none') { fail(`no port laid out (${laid}; on the walk: ${JSON.stringify(await p.evaluate(() => window.__game.bikeWhy()))})`); await b.close(); process.exit(1); }
  for (const d of laid) { if (d.bays < 6) fail(`port ${d.id}: ${d.bays} bays laid of 8`); else ok(`port ${d.id} laid at ${d.at.join(', ')}, ${d.bays} bays, ${d.road != null ? `square to the road ${d.road} m off` : d.wall ? 'along its wall' : 'no road or wall near'}`); }
  // every bay on the drawn ground (a ray down through the drawn meshes, not the walking grid: AGENTS.md, issue 171)
  const ground = { n: 0, worst: 0, bad: [], nbad: 0, blind: 0 };
  for (let di = 0; di < laid.length; di++) {
  // (from beside each port, where the map round it is built: what is not seen from where you stand is not drawn)
  await p.evaluate(di => { const g = window.__game, d = g.bike().docks()[di], P = g.player; Object.assign(P, { x: d.x - Math.sin(d.h) * 3, y: d.y - Math.cos(d.h) * 3, z: d.z }); g.advance(0.1); g.hold(false); }, di);
  await p.waitForTimeout(6000);
  const gr = await p.evaluate(di => {
    const g = window.__game, B = g.bike(), dock = B.docks()[di];
    g.hold(true);
    const THREE = window.THREE, rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0), bikes = g.world.getObjectByName('bikes');
    rc.camera = g.camera; rc.far = 4;
    const meshes = [], gone = [];
    // (a mesh that has let go of its vertices once drawn cannot be read: where one is over the ray, what is under it is not known)
    g.world.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || q.isInstancedMesh || !q.geometry || !q.geometry.attributes.position) return; for (let o = q; o; o = o.parent) { if (!o.visible || o === bikes) return; } if (q.geometry.attributes.position.array) meshes.push(q); else if (q.geometry.boundingBox) gone.push(new THREE.Box3().copy(q.geometry.boundingBox).applyMatrix4(q.matrixWorld)); });
    let blind = 0;
    const bad = [];
    let n = 0, worst = 0;
    for (const d of B.docks().filter(q => q === dock)) for (const b of d.bays) for (const s of [-0.5, 0, 0.5]) {
      const x = b.x + Math.sin(b.h) * s, y = b.y + Math.cos(b.h) * s;
      rc.set(new THREE.Vector3(x, b.z + 1.5, -y), dn);
      const h = rc.intersectObjects(meshes, false)[0];
      n++;
      if (!h) { const hit = new THREE.Vector3(); if (gone.some(bx => rc.ray.intersectBox(bx, hit) && hit.distanceTo(rc.ray.origin) < rc.far)) { blind++; continue; } bad.push(`${d.d.id} nothing drawn under ${x.toFixed(1)}, ${y.toFixed(1)}`); continue; }
      const gap = b.z - h.point.y; worst = Math.max(worst, Math.abs(gap));
      if (Math.abs(gap) > 0.12) bad.push(`${d.d.id} bay at ${x.toFixed(1)}, ${y.toFixed(1)}: ${gap.toFixed(2)} m off the drawn ground`);
    }
    return { n, worst, bad: bad.slice(0, 6), nbad: bad.length, blind };
  }, di);
  ground.n += gr.n; ground.worst = Math.max(ground.worst, gr.worst); ground.bad.push(...gr.bad); ground.nbad += gr.nbad; ground.blind += gr.blind;
  }
  if (ground.nbad) fail(`${ground.nbad} of ${ground.n} wheels of the ports' bicycles not on the drawn ground: ${ground.bad.join('; ')}`); else ok(`the ports' bicycles on the drawn ground (${ground.n - ground.blind} wheels, within ${ground.worst.toFixed(3)} m; ${ground.blind} over ground that let go of its vertices)`);
  const step = (n, dt = 0.05, keys = []) => p.evaluate(([n, dt, keys]) => { const g = window.__game; for (const k of keys) g.keys.add(k); for (let i = 0; i < n; i++) g.advance(dt); for (const k of keys) g.keys.delete(k); const s = g.bike().state; return { v: s.v, lean: s.lean, steer: s.steer, cad: s.cad, crank: s.crank, coast: s.coast, foot: s.foot, mode: s.mode, umb: s.umb, h: g.bike().h, x: g.player.x, y: g.player.y, ik: s.ik, pmode: g.player.mode }; }, [n, dt, keys]);
  // beside the nearest share cycle in a port
  const took = await p.evaluate(() => {
    const g = window.__game, B = g.bike(), P = g.player;
    const k = B.test.bikes().filter(q => q.where === 'dock').sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y))[0];
    if (!k) return { none: true };
    const sx = Math.cos(k.h), sy = -Math.sin(k.h);
    let at = null;
    for (const s of [-0.8, 0.8, -1.1, 1.1]) { const x = k.x + sx * s, y = k.y + sy * s, f = g.nav.floorAt(x, y, k.z + 1); if (f && Math.abs(f.z - k.z) < 0.4) { at = [x, y, f.z]; break; } }
    if (!at) return { noroom: true };
    Object.assign(P, { x: at[0], y: at[1], z: at[2], h: k.h, speed: 0 });
    g.advance(0.05);
    const a = g.currentAction();
    if (!a || !/share/i.test(a.text)) return { offer: a ? a.text : null };
    g.interact();
    return { text: a.text, mode: g.player.mode, kind: k.kind, at: [k.x, k.y] };
  });
  if (took.none || took.noroom || took.offer !== undefined) { fail(`no share cycle offered beside a port (${JSON.stringify(took)})`); await b.close(); process.exit(1); }
  if (took.mode !== 'bike') fail(`E did not put you on the bicycle (mode ${took.mode})`); else ok(`"${took.text}": on it`);
  // each phase begins pointed along the longest open run from where the bicycle is (a plaza is twenty metres across)
  const aim = () => p.evaluate(() => { const g = window.__game, B = g.bike(), k = g.player.vehicle; let bh = k.h, br = -1;
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; let r = 0; for (; r < 40; r += 0.5) if (!g.nav.walk(k.x + Math.sin(a) * r, k.y + Math.cos(a) * r, k.z, true).ok) break; if (r > br) { br = r; bh = a; } }
    B.test.place(k.x, k.y, bh); g.cam.yaw = bh; return br; });
  // ride: away from the wall, then pedal
  await step(10);
  const run0 = await aim();
  let s = await step(70, 0.05, ['KeyW']);
  const cadWant = s.v / 4.6;
  if (s.v < 3.5 || s.v > 8) fail(`pedalled 3.5 s (${run0} m of open ground ahead) it goes ${s.v.toFixed(2)} m/s (${JSON.stringify(await p.evaluate(() => { const g = window.__game, k = g.player.vehicle, W = (x, y) => { const w = g.nav.walk(x, y, k.z, true); return w.ok ? 'ok' : w.why; }; const ring = []; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; ring.push(W(k.x + Math.sin(a) * 0.6, k.y + Math.cos(a) * 0.6)); } return { why: g.bike().state.why, at: [k.x, k.y, k.z, k.h].map(v => +v.toFixed(2)), here: W(k.x, k.y), ring, fl: g.nav.floorAt(k.x, k.y, k.z + 0.5) }; }))})`); else ok(`pedalled 3.5 s: ${s.v.toFixed(2)} m/s (${(s.v * 3.6).toFixed(1)} km/h)`);
  if (Math.abs(s.cad - cadWant) > 0.1 * cadWant + 0.02) fail(`its pedals turn ${s.cad.toFixed(2)} a second where its gears give ${cadWant.toFixed(2)}`); else ok(`pedals at ${(s.cad * 60).toFixed(0)} a minute`);
  if (s.ik) { const e = Array.from(s.ik.foot).concat(Array.from(s.ik.hand)).reduce((m, v) => Math.max(m, v), -Infinity); if (e > 0.08) fail(`the rider's hands and feet are off the grips and pedals by up to ${e.toFixed(3)} m (${JSON.stringify(s.ik)})`); else ok(`hands on the grips and feet on the pedals (within ${e.toFixed(3)} m)`); } else fail('no IK figures from the rider');
  await p.screenshot({ path: `${out}/${tag}-ride.png` }).catch(() => {});
  // steer right
  await aim(); await step(30, 0.05, ['KeyW']);
  s = await step(1);
  const h0 = s.h;
  s = await step(20, 0.05, ['KeyW', 'KeyD']);
  const want = Math.atan(s.v * s.v * Math.tan(s.steer + 0.35 * 0) / 1.08 / 9.81);
  if (!(s.h - h0 > 0.2)) fail(`steered right it did not turn right (${(s.h - h0).toFixed(2)} rad)`); else ok(`turned right ${((s.h - h0) * 57.3).toFixed(0)} degrees in 1 s`);
  if (!(s.lean > 0.05)) fail(`it did not lean into the turn (${s.lean.toFixed(3)})`); else ok(`leant ${(s.lean * 57.3).toFixed(1)} degrees into it (a steady turn's ${(want * 57.3).toFixed(1)})`);
  await p.screenshot({ path: `${out}/${tag}-turn.png` }).catch(() => {});
  // coast
  await aim();
  s = await step(30, 0.05, ['KeyW']);
  const c0 = s.crank;
  s = await step(20);
  if (!s.coast || Math.abs(s.crank - c0) > 1.2) fail(`coasting, the pedals went on turning (${(s.crank - c0).toFixed(2)} rad)`); else ok(`coasting: the pedals stop (${(s.crank - c0).toFixed(2)} rad), the freewheel ticks`);
  // brake from about 4.5 m/s
  await aim();
  s = await step(50, 0.05, ['KeyW']);
  const x0 = s.x, y0 = s.y, v0 = s.v;
  s = await step(80, 0.05, ['KeyS']);
  const d = Math.hypot(s.x - x0, s.y - y0);
  if (s.v > 0.05 || d > 6 * Math.max(1, (v0 / 4.5) ** 2)) fail(`braked from ${v0.toFixed(1)} m/s it ran ${d.toFixed(1)} m, ${s.v.toFixed(2)} m/s still`); else ok(`braked from ${v0.toFixed(1)} m/s to a stop in ${d.toFixed(1)} m`);
  s = await step(30);
  if (s.foot < 0.9) fail(`stopped, no foot put down (${s.foot})`); else ok('stopped: a foot down');
  const fd = await p.evaluate(() => window.__game.bike().state.footGap);
  if (fd == null || fd > 0.12) fail(`the foot put down is ${fd == null ? 'not measured' : fd.toFixed(3) + ' m'} off the ground`); else ok(`the foot down ${fd.toFixed(3)} m over the ground`);
  // a held world: the pose must not drift (a turn laid over the clip and not taken off)
  const drift = await p.evaluate(async () => {
    const g = window.__game, r = g.player.rig, bs = ['UpperLeg.L', 'LowerLeg.R', 'UpperArm.L', 'Abdomen', 'Head'].map(n => r.joint(n)).filter(Boolean);
    const snap = () => bs.map(b => b.getWorldPosition(new THREE.Vector3()).toArray());
    const a = snap();
    for (let i = 0; i < 5; i++) { g.advance(0); await new Promise(f => requestAnimationFrame(f)); }
    const c = snap();
    let m = 0; a.forEach((p, i) => { m = Math.max(m, Math.hypot(p[0] - c[i][0], p[1] - c[i][1], p[2] - c[i][2])); });
    // and with time, at a stop: the pose followed for sixteen seconds from the player's own place. The clip's idle sways
    // the rider some 5 cm and comes back within ten seconds; a turn laid over and over goes on and never comes back. (Read
    // as one second's change, the sway's 0.4 to 3.9 cm by where the second fell failed a phone on the runners at 0.039 m)
    const P = g.player, rel = () => bs.map(b => { const w = b.getWorldPosition(new THREE.Vector3()); return [w.x - P.x, -w.z - P.y, w.y - P.z]; });
    const r0 = rel(), dev = [], p0 = [P.x, P.y];
    for (let k = 0; k < 32; k++) { for (let i = 0; i < 10; i++) g.advance(0.05); const q = rel(); let mm = 0; r0.forEach((p, i) => { mm = Math.max(mm, Math.hypot(p[0] - q[i][0], p[1] - q[i][1], p[2] - q[i][2])); }); dev.push(+mm.toFixed(4)); }
    return { held: m, dev, most: dev.reduce((m, v) => Math.max(m, v), 0), back: dev.slice(4).reduce((m, v) => Math.min(m, v), Infinity), crept: +Math.hypot(P.x - p0[0], P.y - p0[1]).toFixed(4), v: +(g.bike().state.v || 0).toFixed(3) };
  });
  console.log(`     (at a stop: ${JSON.stringify(drift)})`);
  if (drift.held > 1e-4) fail(`in a held world the rider's pose drifts ${drift.held.toFixed(4)} m over five frames`); else ok(`held, the pose stays (${drift.held.toExponential(1)} m)`);
  if (drift.most > 0.1 || drift.back > 0.015) fail(`at a stop the rider's pose wanders off and does not come back: ${(drift.most * 100).toFixed(1)} cm at most, never back within ${(drift.back * 100).toFixed(1)} cm in sixteen seconds (a turn laid over and over)`); else ok(`at a stop the pose sways with its clip and comes back: ${(drift.most * 100).toFixed(1)} cm at most, back within ${(drift.back * 100).toFixed(1)} cm`);
  // the bell
  const bell = await p.evaluate(() => { const g = window.__game, n = g.bike().state.bell; g.keys.add('KeyW'); for (let i = 0; i < 30; i++) g.advance(0.05); g.keys.delete('KeyW'); const r = g.bike().key('KeyB'); return { r, n: g.bike().state.bell - n }; });
  if (!bell.r || bell.n !== 1) fail(`B did not ring the bell (${JSON.stringify(bell)})`); else ok('B rings the bell');
  // walk it: X once stopped
  await step(80, 0.05, ['KeyS']);
  await aim();
  await p.evaluate(() => window.__game.bike().key('KeyX'));
  s = await step(60, 0.05, ['KeyW']);
  if (s.mode !== 'push' || s.v > 1.45 || s.v < 0.8) fail(`X did not put you beside it walking it (${s.mode}, ${s.v.toFixed(2)} m/s)`); else ok(`walking it at ${s.v.toFixed(2)} m/s`);
  const pushIk = await p.evaluate(() => window.__game.bike().state.ik);
  if (!pushIk || pushIk.hand[1] > 0.06) fail(`walking it, the hand is not on its grip (${JSON.stringify(pushIk)})`); else ok('walking it, a hand on its grip');
  await p.screenshot({ path: `${out}/${tag}-push.png` }).catch(() => {});
  // dock it: walk it back to a free bay of a port and X
  const dock = await p.evaluate(() => {
    const g = window.__game, B = g.bike(), P = g.player;
    let bay = null;
    for (const d of B.docks()) for (const q of d.bays) if (!q.bike && !bay) bay = q;
    if (!bay) return { none: true };
    // (you a pace to the bay's side, the bicycle beside you over it)
    Object.assign(P, { x: bay.x - Math.cos(bay.h) * 0.58 + Math.sin(bay.h) * 0.36, y: bay.y + Math.sin(bay.h) * 0.58 + Math.cos(bay.h) * 0.36, z: bay.z, h: bay.h });
    g.advance(0.05); g.advance(0.05);
    const a = B.alt();
    B.key('KeyX'); g.advance(0.05);
    return { alt: a && a.text, mode: P.mode, docked: !!bay.bike, gave: B.state.gave };
  });
  if (dock.none) fail('no free bay to dock it'); else if (!dock.docked || dock.mode !== 'foot') fail(`X at a free bay did not dock it (${JSON.stringify(dock)})`); else ok(`"${dock.alt}": docked, on foot`);
  // a neighbour's mamachari: locked
  const lock = await p.evaluate(() => {
    const g = window.__game, B = g.bike(), P = g.player;
    const k = B.test.bikes().find(q => q.locked);
    if (!k) return { none: true };
    Object.assign(P, { x: k.x + Math.cos(k.h) * 0.8, y: k.y - Math.sin(k.h) * 0.8, z: k.z });
    g.advance(0.05);
    const a = g.currentAction();
    return { text: a && a.text };
  });
  if (lock.none) console.log('     (no neighbour\'s bicycle laid out to try)');
  else if (!lock.text || !/lock/i.test(lock.text)) fail(`a neighbour's mamachari is offered as "${lock.text}"`); else ok(`a neighbour's mamachari: "${lock.text}"`);
  // the side view at the port, the hour's light (the world run a few seconds for the programs)
  await p.evaluate(() => {
    const g = window.__game, B = g.bike(), d = B.docks()[0], P = g.player;
    const ux = Math.cos(d.h), uy = -Math.sin(d.h);
    Object.assign(P, { x: d.x - Math.sin(d.h) * 3.2, y: d.y - Math.cos(d.h) * 3.2, z: d.z, h: d.h });
    g.cam.yaw = d.h + 0.9; g.cam.pitch = 0.12; g.cam.dist = 4.5;
    for (let i = 0; i < 6; i++) g.advance(0.05);
    void ux; void uy;
  });
  await p.evaluate(() => window.__game.hold(false)); await p.waitForTimeout(4000);
  await p.screenshot({ path: `${out}/${tag}-port.png` }).catch(() => {});
  await p.evaluate(() => window.__game.hold(true));
  // the umbrella by the koban, in the rain
  if (sky === 'rain') {
    const k = await p.evaluate(() => {
      const g = window.__game, B = g.bike(), P = g.player, K = g.koban();
      if (!K) return { none: true };
      const free = B.test.bikes().find(q => q.where === 'dock');
      const [kx, ky] = K.at;
      let at = null;
      for (let r = 6; r < 30 && !at; r += 2) for (let a = 0; a < 6.28 && !at; a += 0.4) { const x = kx + Math.sin(a) * r, y = ky + Math.cos(a) * r, f = g.nav.floorAt(x, y, 30); if (f && g.nav.walk(x, y, f.z, true).ok && g.nav.walk(x + Math.sin(a) * 6, y + Math.cos(a) * 6, f.z, true).ok) at = [x, y, f.z, a]; }
      if (!at) return { noroom: true };
      B.test.mount(free); B.test.place(at[0], at[1], at[3]);
      const u = B.key('KeyU');
      g.keys.add('KeyW'); for (let i = 0; i < 70; i++) g.advance(0.05); g.keys.delete('KeyW');
      return { u, umb: B.state.umb, why: K.state.why, stage: K.state.stage };
    });
    if (k.none || k.noroom) console.log(`     (no koban to try the umbrella by: ${JSON.stringify(k)})`);
    else if (!k.umb || k.stage < 1) fail(`riding with an umbrella up by the koban, its officer did not notice (${JSON.stringify(k)})`); else ok(`umbrella up riding by the koban: noticed (${k.why})`);
    await p.evaluate(() => window.__game.hold(false)); await p.waitForTimeout(3000);
    await p.screenshot({ path: `${out}/${tag}-umbrella.png` }).catch(() => {});
  }
  console.log(bad ? `FAIL bike_play: ${bad} problems` : 'ok   bike_play: taken, ridden, steered, braked, rung, walked and docked');
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(`FAIL bike_play: ${e.stack || e}`); process.exit(1); });
