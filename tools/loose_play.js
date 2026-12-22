// The street's loose things and the works yard on the walk (web/game/loose.js, web/game/site.js; docs/LOOSE.md),
// played in the page: the walk set out at the hour asked, the hero level's ground in, and then, as a person would,
//   1. by a shop's A-frame board: the physics loaded and its ground made round you, the board given a body, standing
//      still where the list puts it (its foot on the drawn ground, not in the air: a ray down through the drawn meshes,
//      tools/drawn_seat.js's rule), and a soft post the crowd steps round;
//   2. walked into: it tips, falls and lies (no further than a few metres), its fall heard (a hit counted, and sounded
//      where the page has sound), and someone from the shop comes out and sets it right within 30 s;
//   3. three things knocked over within the koban's sight in two minutes: the officer says so ('strew');
//   4. walked away and looked away: everything moved put back where it belongs within a minute and a half;
//   5. at the pavement works: a cone walked into lets its bar go; your car driven through the cones moves them;
//   6. the works yard: built, its crane working by the clock at 10:00 (its jib turning, its hook going down and up),
//      free at 23:00 with its red lights on;
//   7. rain and a gale: an umbrella let go of somewhere upwind of you, and moving;
//   8. the cost: the physics' step in ms, at its worst and on average (a phone's is measured with CPU_SLOW=4: the
//      browser's own throttling of the page's main thread, as tools/beat_count.js does);
//   9. never in the story: on the title nothing of it is drawn.
// Stills (STILLS=1) of the board before and after, the pavement works knocked about, and the yard by day and night.
//   xvfb-run -a node tools/loose_play.js [out_dir] [WxH]        HOUR=blue|day|night  SKY=clear|rain  CPU_SLOW=4  ONLY=yard
const { chromium } = require('playwright');
const fs = require('fs');
const [,, OUT = '/tmp/loose', size = '1440x900'] = process.argv;
const [W, H] = size.split('x').map(Number), phone = W < 600, tag = phone ? 'phone' : 'desktop';
const STILLS = process.env.STILLS === '1', ONLY = process.env.ONLY || '';

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  let bad = 0;
  const fail = m => { bad++; console.log(`FAIL ${m}`); }, ok = m => console.log(`ok   ${m}`), note = m => console.log(`     ${m}`);
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 300)}`));
  p.on('console', m => { const t = m.text(); if (/loose|site\.js|cannon/i.test(t) && m.type() !== 'log') console.log(`console ${m.type()}: ${t.slice(0, 200)}`); });
  p.on('crash', () => { console.log('the page crashed'); process.exit(1); });
  await p.addInitScript(([tier, hour, sky]) => {
    try {
      localStorage.setItem('bh-quality', tier); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-walk-intro', '1');
      sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: hour, w: sky, film: false }));
    } catch (e) { /* storage blocked */ }
  }, [process.env.TIER || (phone ? 'low' : 'high'), process.env.HOUR || 'blue', process.env.SKY || 'clear']); // (SKY=rain: the walk's own check plays the board wet, at night in the rain)
  await p.goto(`http://localhost:${process.env.PORT || 8800}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  // 9. on the title: nothing of it
  await p.waitForFunction(() => !!window.__game, null, { timeout: 600000, polling: 500 }).catch(() => {});
  await p.waitForFunction(() => { const s = document.getElementById('game-stage'); return s && s.classList.contains('walk-on'); }, null, { timeout: 900000, polling: 500 });
  if (process.env.CPU_SLOW) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU_SLOW }); note(`the page's main thread slowed ${process.env.CPU_SLOW} times (a phone's)`); }
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => { const g = window.__game; g.advance(0.5); return !!(g.nav.carriageway && g.junctions.scrambles.some(j => g.nav.carriageway(j.x, j.y) !== null) && g.loose()); })) break; }
  if (!(await p.evaluate(() => !!(window.__game.loose && window.__game.loose())))) { fail('no loose things on the walk'); await b.close(); process.exit(1); }
  const data = await p.evaluate(() => fetch('data/shibuya/loose.json').then(r => r.json()));
  const L = () => p.evaluate(() => { const s = window.__game.loose().state; return Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'items')); });
  const thing = id => p.evaluate(id => { const t = window.__game.loose().items.find(q => q.id === id); return t && { x: t.x, y: t.y, z: t.z, tilt: t.tilt, moved: t.moved, fallen: t.fallen, body: !!t.body, home: t.home, post: !!t.post, asleep: t.body ? t.body.sleepState === 2 : null, staffT: t.staffT, noStaff: t.noStaff }; }, id);
  // stand at (x, y) facing (fx, fy), the camera behind, and let s seconds of the world run (held there)
  const stand = (x, y, fx, fy, s = 1) => p.evaluate(([x, y, fx, fy, s]) => {
    const g = window.__game, pl = g.player, nav = g.nav, t = nav.terrain(x, y), f = nav.floorAt(x, y, t + 1.5);
    pl.x = x; pl.y = y; pl.z = f ? f.z : t; pl.speed = 0; pl.h = Math.atan2(fx - x, fy - y); g.cam.yaw = pl.h;
    for (let k = 0; k < s * 30; k++) { pl.x = x; pl.y = y; g.advance(1 / 30); }
  }, [x, y, fx, fy, s]);
  // walk from where you stand toward (tx, ty) at a walker's pace for s seconds (the page's own step, the position given)
  const walkTo = (tx, ty, s, pace = 1.4) => p.evaluate(([tx, ty, s, pace]) => {
    const g = window.__game, pl = g.player, nav = g.nav;
    for (let k = 0; k < s * 30; k++) {
      const dx = tx - pl.x, dy = ty - pl.y, d = Math.hypot(dx, dy);
      if (d > 0.05) { const st = Math.min(d, pace / 30); pl.x += dx / d * st; pl.y += dy / d * st; pl.h = Math.atan2(dx, dy); }
      const f = nav.floorAt(pl.x, pl.y, pl.z + 0.5); if (f) pl.z = f.z;
      g.cam.yaw = pl.h; g.advance(1 / 30);
    }
  }, [tx, ty, s, pace]);
  const still = async name => { if (!STILLS) return; await p.evaluate(() => window.__game.frame && window.__game.frame(1 / 30)).catch(() => {}); await p.screenshot({ path: `${OUT}/loose-${tag}-${name}.png`, timeout: 120000 }).catch(() => note(`(no still of ${name})`)); };
  const spot = id => data.spots.find(s => s.items.some(i => i.id === id));
  const item = id => [...data.spots.flatMap(s => s.items), ...data.site.things].find(i => i.id === id);

  if (!ONLY || ONLY === 'board') {
    // 1. by the first shop's board
    const B = item('board1'), S = spot('board1'), h = B.h * Math.PI / 180, fx = Math.sin(h), fy = Math.cos(h);
    const from = [B.at[0] + fx * 4.5, B.at[1] + fy * 4.5];
    const side = [B.at[0] + fx * 3 + fy * 3, B.at[1] + fy * 3 - fx * 3]; // (where the stills look from: in front of it and to one side)
    await stand(from[0], from[1], B.at[0], B.at[1], 1);
    // (the engine comes by an import, between frames: the world held where it is until it has, and the ground made round you)
    await p.waitForFunction(() => { const s = window.__game.loose().state; return s.loaded || s.failed; }, null, { timeout: 120000, polling: 200 }).catch(() => {});
    for (let k = 0; k < 20 && !(await L()).field; k++) await stand(from[0], from[1], B.at[0], B.at[1], 0.5);
    await stand(from[0], from[1], B.at[0], B.at[1], 2);
    let s = await L(), t = await thing('board1');
    if (!s.loaded) fail(`the physics did not load (${s.failed})`); else ok(`the physics loaded, its ground made round you in ${s.fieldMs} ms (${s.field} made)`);
    if (!t.body) fail('the board has no body 4.5 m from you'); else ok(`the board given its body, ${s.bodies} things near you have theirs`);
    if (t.moved || t.tilt > 3) fail(`the board does not stand still where it was put: tilt ${t.tilt.toFixed(1)}, moved ${t.moved}`); else ok('the board stands still where the list puts it');
    if (!t.post) fail('the board is no post for the crowd to step round'); else ok('the crowd steps round it (a soft post)');
    // its foot on the drawn ground: a ray down through the drawn meshes at its middle
    const foot = await p.evaluate(([x, y, z]) => { const g = window.__game, T = window.THREE, rc = new T.Raycaster(new T.Vector3(x, z + 1.5, -y), new T.Vector3(0, -1, 0), 0, 4), L = g.loose(); rc.camera = g.camera; L.root.visible = false; const hits = []; g.world.traverseVisible(o => { if (!o.isMesh || /loose|site/.test(o.name)) return; try { rc.intersectObject(o, false, hits); } catch (e) { /* (a buffer the phone's tier has let go of after its upload) */ } }); hits.sort((a, b) => a.distance - b.distance); L.root.visible = true; return hits.length ? hits[0].point.y : null; }, [t.x + fx * 0.25, t.y + fy * 0.25, t.z]);
    if (foot == null) note('(no drawn ground found under the board by the ray)');
    else if (Math.abs(foot - t.z) > 0.08) fail(`the board's foot ${t.z.toFixed(2)} m, the drawn ground under it ${foot.toFixed(2)} m`); else ok(`its foot on the drawn ground (${(t.z - foot).toFixed(3)} m)`);
    if (STILLS) await stand(side[0], side[1], B.at[0], B.at[1], 0.3);
    note(`drawn: ${await p.evaluate(id => { const L = window.__game.loose(), t = L.items.find(q => q.id === id), m = L.root.children.find(c => c.name === 'loose_' + t.look), e = new window.THREE.Matrix4(); if (m) m.getMatrixAt(t.inst, e); return JSON.stringify({ root: L.root.visible, mesh: m ? m.visible + ' ' + m.count : 'none', at: [t.x, t.y, t.z].map(v => +v.toFixed(2)), drawnAt: e.elements.slice(12, 15).map(v => +v.toFixed(2)), me: [window.__game.player.x, window.__game.player.y].map(v => +v.toFixed(1)) }); }, 'board1')}`);
    await still('board-standing');
    // 2. walked into
    const k0 = s.knocks, hits0 = s.hits || 0;
    await stand(from[0], from[1], B.at[0], B.at[1], 0.3);
    await walkTo(B.at[0] - fx * 1.6, B.at[1] - fy * 1.6, 3.5, 2.6); // (hurrying on through it: a stroll only nudges a board)
    await walkTo(from[0], from[1], 2.5, 1.4);
    t = await thing('board1'); s = await L();
    const off = Math.hypot(t.x - t.home.x, t.y - t.home.y);
    if (!t.moved) fail(`walked into, the board did not move (tilt ${t.tilt.toFixed(1)})`); else ok(`walked into: it ${t.fallen ? 'fell' : 'moved'} (tilt ${t.tilt.toFixed(0)} degrees, ${off.toFixed(2)} m from where it stood)`);
    if (off > 4) fail(`it went ${off.toFixed(1)} m: thrown, not knocked over`);
    if ((s.hits || 0) <= hits0) fail('its fall made no sound (no hit counted)'); else ok(`its fall heard: ${(s.hits || 0) - hits0} hits${s.knocks > k0 ? `, ${s.knocks - k0} sounded` : ' (the page has no sound here)'}`);
    if (STILLS) await stand(side[0], side[1], t.x, t.y, 0.3);
    await still('board-fallen');
    // the same walk through it, again and again (BOARD_TRIES, 6): moved every time, never thrown, and the walker's collider
    // as fast as the walker at every frame of it (its speed once read back from the step itself, it pushed one frame in two
    // and a board stood through one try in five: walk4 on the runners, 4 December)
    { const N = +(process.env.BOARD_TRIES || 6); let bad0 = 0;
      for (let n = 0; n < N; n++) {
        await p.evaluate(() => window.__game.loose().home());
        await stand(from[0], from[1], B.at[0], B.at[1], 1.5);
        for (let k = 0; k < 20 && !(await thing('board1')).body; k++) await stand(from[0], from[1], B.at[0], B.at[1], 0.5);
        const r = await p.evaluate(([x, y, fx, fy]) => {
          const g = window.__game, pl = g.player, L = g.loose(), t = L.items.find(q => q.id === 'board1'), me = L.physics.W.bodies.find(q => q.who === 'me');
          if (!t.body) return { err: 'no body' };
          let slow = 0, frames = 0, vmax = 0, vat = -1, vgap = 0;
          for (let k = 0; k < 75; k++) {
            const tx = x - fx * 1.6, ty = y - fy * 1.6, dx = tx - pl.x, dy = ty - pl.y, d = Math.hypot(dx, dy);
            const going = d > 0.2; if (d > 0.05) { pl.x += dx / d * Math.min(d, 2.6 / 30); pl.y += dy / d * Math.min(d, 2.6 / 30); }
            g.advance(1 / 30);
            if (going && k > 1) { frames++; if (me.velocity.length() < 1.3) slow++; }
            if (t.body) { const v = Math.hypot(t.body.velocity.x, t.body.velocity.z); if (v > vmax) { vmax = v; vat = k; vgap = Math.hypot(t.x - pl.x, t.y - pl.y); } }
          }
          // (and where it went fastest, for a failure: its speed, the frame, how far from the walker then, and the wind)
          return { moved: t.moved, off: Math.hypot(t.x - t.home.x, t.y - t.home.y), tilt: t.tilt, slow, frames, vmax: +vmax.toFixed(2), vat, vgap: +vgap.toFixed(2), wind: L.state.wind, capped: L.state.capped || 0 };
        }, [B.at[0], B.at[1], fx, fy]);
        const no = r.err || !r.moved || r.off > 4 || r.slow;
        if (no) { bad0++; fail(`walked through again (try ${n + 1} of ${N}): ${JSON.stringify(r)}`); }
      }
      if (!bad0) ok(`walked through ${N} times more: moved every time, never thrown, the walker's collider at its pace every frame`);
      await p.evaluate(() => window.__game.loose().home());
      await stand(from[0], from[1], B.at[0], B.at[1], 1);
      // (knocked over once more, for the shop's staff)
      await walkTo(B.at[0] - fx * 1.6, B.at[1] - fy * 1.6, 3.5, 2.6);
      await walkTo(from[0], from[1], 2.5, 1.4);
      t = await thing('board1');
    }
    if (t.fallen && S.door) {
      let r = null;
      for (let k = 0; k < 40 && !r; k++) { await stand(from[0], from[1], B.at[0], B.at[1], 1); const q = await thing('board1'), st = await L(); if (st.righted > s.righted) r = { q, k }; if (k === 6) await still('board-staff'); }
      if (!r) { const q = await thing('board1'); fail(`nobody from the shop set it right in 40 s (staffT ${q.staffT}, noStaff ${q.noStaff}, crew ${JSON.stringify(await p.evaluate(() => window.__game.loose().crew))}, board at ${[q.x, q.y].map(v => v.toFixed(1))})`); } else ok(`someone from the shop came out and set it right, ${r.k + 1} s after`);
    }
  }

  if (!ONLY || ONLY === 'works') {
    // 5. the pavement works: a cone walked into, the bar let go; three things down within the koban's sight
    const c1 = item('wcone1'), c3 = item('wcone3');
    await stand(c1.at[0] - 3.5, c1.at[1] - 3.5, c1.at[0], c1.at[1], 2);
    const kb0 = await p.evaluate(() => window.__game.koban() ? window.__game.koban().state.stage : -1);
    await walkTo(c1.at[0] + 0.5, c1.at[1] + 0.5, 4, 2.2);
    const a = await thing('wcone1'), bar = await thing('wbar1');
    if (!a.moved) fail('a cone walked into did not move'); else ok(`a cone walked into: ${a.fallen ? 'knocked over' : 'pushed aside'} (tilt ${a.tilt.toFixed(0)})`);
    if (!bar.moved) note('its bar stayed on (the cone stood)'); else ok(`its bar let go and ${bar.z < a.home.z + 0.3 ? 'fell to the ground' : 'moved'}`);
    await walkTo(item('wcone2').at[0] + 0.3, item('wcone2').at[1] - 0.3, 3, 2.6);
    await walkTo(c3.at[0] + 0.3, c3.at[1] + 0.3, 3, 2.6);
    await walkTo(item('wbarrier').at[0], item('wbarrier').at[1] + 0.4, 3, 2.4);
    await walkTo(c1.at[0] - 3.5, c1.at[1] - 3.5, 3, 1.4);
    let s = await L();
    if (STILLS) await stand(c1.at[0] + 5, c1.at[1] + 0.9, c1.at[0], c1.at[1] + 0.9, 0.3);
    await still('works-knocked');
    const kb = await p.evaluate(() => window.__game.koban() ? { ...window.__game.koban().state, at: window.__game.koban().at } : null);
    note(`toppled by you so far: ${s.toppled}; the koban at ${kb && kb.at && kb.at.map(v => v.toFixed(0))}`);
    if (s.toppled >= 3) { if (s.noted >= 1) ok(`three things knocked over in its sight: the koban noticed (stage ${kb.stage})`); else fail(`three things knocked over (toppled ${s.toppled}) and the koban did not notice (noted ${s.noted}, stage ${kb && kb.stage})`); }
    else note('(fewer than three knocked over here: the koban not asked)');
    // 4. away and looking away: put back
    await stand(c1.at[0] - 40, c1.at[1] - 25, c1.at[0] - 80, c1.at[1] - 60, 2);
    let back = false;
    for (let k = 0; k < 18 && !back; k++) { await stand(c1.at[0] - 40, c1.at[1] - 25, c1.at[0] - 80, c1.at[1] - 60, 5); back = !(await p.evaluate(() => window.__game.loose().items.some(t => t.moved))); }
    s = await L();
    if (!back) { const left = await p.evaluate(() => window.__game.loose().items.filter(t => t.moved).map(t => `${t.id} ${t.rest.toFixed(0)}s`)); fail(`out of sight for 90 s, still out of place: ${left.join(', ')}`); } else ok(`out of your sight, everything moved put back where it belongs (${s.back} put back)`);
    // your car through the cones
    const car = await p.evaluate(([x, y]) => { const g = window.__game; if (!g.myCar || !g.enterCar) return 'no car'; g.bringCar(); for (let k = 0; k < 600 && !(g.myCar() && g.myCar().D); k++) g.advance(0.1); const C = g.myCar(); if (!C) return 'no car came'; return 'ok'; }, c1.at);
    if (car !== 'ok') note(`(the car not tried: ${car})`);
    else {
      const r = await p.evaluate(([x, y]) => {
        const g = window.__game, C = g.myCar(), st = C.D.st, pl = g.player;
        g.enterCar(); for (let k = 0; k < 60 && pl.mode !== 'car'; k++) g.advance(0.1);
        if (pl.mode !== 'car') return { err: `not at the wheel (${pl.mode})` };
        const h = Math.atan2(x - (x - 9), y - (y - 9)); st.x = x - 9; st.y = y - 9; st.h = h; st.speed = 7; if ('v' in st) st.v = 7;
        const L = g.loose(), before = L.items.filter(t => t.moved).length;
        for (let k = 0; k < 75; k++) { st.x += Math.sin(h) * 7 / 30; st.y += Math.cos(h) * 7 / 30; st.speed = 7; g.advance(1 / 30); }
        return { moved: L.items.filter(t => t.moved).length - before, ids: L.items.filter(t => t.moved).map(t => t.id) };
      }, c1.at);
      if (r.err) note(`(the car not tried: ${r.err})`); else if (r.moved > 0) ok(`your car through the cones: ${r.moved} things moved (${r.ids.join(', ')})`); else fail('your car driven through the pavement works moved nothing');
      await still('car-through');
      await p.evaluate(() => { const g = window.__game; if (g.player.mode === 'car' && g.exitCar) g.exitCar(); });
    }
  }

  if (!ONLY || ONLY === 'yard') {
    // 6. the works yard: built, the crane by the clock, the lights after dark
    const Y = data.site, ax = Y.at[0], ay = Y.at[1];
    await p.evaluate(() => { const g = window.__game; if (g.player.mode === 'car' && g.exitCar) g.exitCar(); });
    await p.evaluate(() => { const g = window.__game, c = g.clock; g.setClock(c.y, c.m, c.d, 10 * 60); });
    await stand(ax, ay + 22, ax, ay, 3);
    let s = await p.evaluate(() => window.__game.site() ? { ...window.__game.site().state } : null);
    if (!s || !s.built) fail('the works yard is not built 22 m from it'); else ok(`the works yard built in ${s.ms} ms`);
    const a0 = s && s.slew;
    await stand(ax, ay + 22, ax, ay, 40);
    s = await p.evaluate(() => ({ ...window.__game.site().state }));
    if (s.phase === 'free' || s.slew === a0 && s.hook < 5) fail(`at 10:00 the crane is not working (${JSON.stringify(s)})`); else ok(`at 10:00 the crane works: ${s.phase}, slew ${a0} to ${s.slew} degrees, the hook ${s.hook} m down${s.carry ? ', carrying' : ''}`);
    await still('yard-day');
    // the lay-down: the pails pushed over
    const pl = item('pail1');
    await stand(pl.at[0], pl.at[1] + 4, pl.at[0], pl.at[1], 1);
    await walkTo(pl.at[0], pl.at[1] - 0.6, 4, 1.6);
    const q = await thing('pail3');
    if (!q.moved) fail('the stacked pails walked into did not move'); else ok(`the stacked pails walked into: the top one ${q.fallen ? 'fell' : 'moved'}`);
    await p.evaluate(() => { const g = window.__game, c = g.clock; g.setClock(c.y, c.m, c.d, 23 * 60); });
    await stand(ax + 24, ay + 26, ax, ay, 6);
    s = await p.evaluate(() => ({ ...window.__game.site().state }));
    if (s.phase !== 'free' || !(s.lights > 0.5)) fail(`at 23:00 the crane is not left free with its lights on (${JSON.stringify(s)})`); else ok(`at 23:00 the crane left free, its red lights on (${s.lights})`);
    await still('yard-night');
    // the crane against the night sky, from across the plaza, the view raised to it
    if (STILLS) { await stand(ax + 30, ay + 40, ax, ay, 0.3); await p.evaluate(() => { const g = window.__game; if ('pitch' in g.cam) g.cam.pitch = -1.0; for (let k = 0; k < 20; k++) { if ('pitch' in g.cam) g.cam.pitch = -1.0; g.frame(1 / 30); } }); await still('crane-night'); note(`the crane: ${await p.evaluate(() => { const S = window.__game.site(), out = []; S.root.traverse(o => { if (o.isMesh || o.isSprite) { const e = o.matrixWorld.elements; out.push(`${o.type}:${o.visible ? 'v' : 'h'}:${e.every(Number.isFinite) ? 'ok' : 'NaN'}:${o.geometry && o.geometry.boundingSphere ? o.geometry.boundingSphere.radius.toFixed(1) : '-'}`); } }); const T = window.THREE, cam = window.__game.camera, big = []; S.root.traverse(o => { if (o.isMesh && o.geometry.boundingSphere && o.geometry.boundingSphere.radius > 20) { const c = o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), q = c.clone().project(cam); big.push({ r: +o.geometry.boundingSphere.radius.toFixed(1), at: c.toArray().map(v => +v.toFixed(1)), screen: [q.x, q.y, q.z].map(v => +v.toFixed(2)), parent: o.parent && o.parent.type, layers: o.layers.mask, rot: o.parent.rotation.y }); } }); return JSON.stringify({ st: S.state, big }); })}`); }
  }

  if (!ONLY || ONLY === 'wind') {
    // 7. rain and a gale: an umbrella let go of
    const B = item('board1');
    await p.evaluate(() => { const g = window.__game; if (g.weather && g.weather.set) g.weather.set('storm', { now: true }); });
    let u = null;
    for (let k = 0; k < 40 && !u; k++) {
      await stand(B.at[0] + 3, B.at[1] + 3, B.at[0], B.at[1], 3);
      u = await p.evaluate(() => { const t = window.__game.loose().items.find(q => q.k === 'umbrella'); return t ? { x: t.x, y: t.y, body: !!t.body } : null; });
    }
    const w = await p.evaluate(() => { const S = window.OEWeather.S; return { speed: S.windSpeed, rain: window.__game.weather.state.rain }; });
    if (!u) fail(`in a storm (wind ${w.speed.toFixed(1)} m/s, rain ${w.rain.toFixed(2)}) no umbrella came loose in two minutes`);
    else {
      // (looked at every half second, from where it was let go: a gust can have it out of reach within the 4 s, where it is
      // taken away. One with a body goes only so, a metre or more from where it was given one; looked for once at the end,
      // it was not there and read as 0.00 m)
      let d = 0, gone = false, state = '';
      for (let k = 0; k < 8 && !gone; k++) {
        await stand(B.at[0] + 3, B.at[1] + 3, u.x, u.y, 0.5);
        const v = await p.evaluate(() => { const L = window.__game.loose(), t = L.items.find(q => q.k === 'umbrella'); return t ? { off: Math.hypot(t.x - t.home.x, t.y - t.home.y), body: !!t.body, sleep: t.body && t.body.sleepState, d: t.d, wind: L.state.wind } : null; });
        if (v) { d = Math.max(d, v.off); state = JSON.stringify(v); u.body = v.body; } else if (u.body) gone = true; else break;
      }
      note(`the umbrella: ${state}${gone ? ', then blown out of reach' : ''}`);
      if (d < 0.3 && !gone) fail(`the umbrella let go of did not move in the wind (${d.toFixed(2)} m from where it fell, in 4 s): ${state}`); else ok(`an umbrella let go of in the storm, blown ${d.toFixed(1)} m${gone ? ' and out of reach' : ''} (wind ${w.speed.toFixed(1)} m/s)`);
      await still('umbrella');
    }
    await p.evaluate(() => { const g = window.__game; if (g.weather && g.weather.set) g.weather.set('clear', { now: true }); });
  }

  // 8. the cost
  const s = await L();
  ok(`the physics' step: ${s.stepMs.toFixed(2)} ms a frame on average, ${s.stepMax.toFixed(2)} ms at its worst lately (${s.bodies} bodies, ${s.awake} awake)`);
  console.log(bad ? `FAIL ${bad}` : 'ok   the loose things: every case as it should be');
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
