// Stills of the traffic and a person beside it (issue 276), through the game's own camera: the world run until each moment
// is there, then held and drawn.
//   pass   the player stood in the carriageway, 0.7 m clear of an oncoming car's side (put there 25 m ahead of it), the car
//          caught alongside (it should be at a walking pace);
//   short  a car stood for a walker of the crowd in front of it (its bumper should stop short of their legs).
// A free camera looks at each from the side (game.cine, as tools/scramble_shot.js). Prints what each still shows.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/pass_shot.js out_dir [WxH=1440x900]
// env: GAME_TIME=HH:MM (17:40), PASS=x,y (where to look for a car on the move: the Scramble's west arm, 340,-998), SHORT=x,y (the Scramble's east crossing, 391,-1003),
//      ONLY=pass|short
const { chromium, devices } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const path = require('path');
const fs = require('fs');
const [,, outDir = '.', size = '1440x900'] = process.argv;
const [W, H] = size.split('x').map(Number), PHONE = W < 600;
if (!process.env.GAME_TIME) process.env.GAME_TIME = '17:40';
const xy = s => s.split(',').map(Number);
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext(PHONE ? { ...devices['iPhone 13'], viewport: { width: W, height: H } } : { viewport: { width: W, height: H } });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('pageerror', String(e).slice(0, 300)));
  await p.addInitScript(() => { try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-quality', 'high'); } catch (e) { /* storage blocked */ } });
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000, polling: 500 });
  await p.evaluate(() => window.__game.lateReady && window.__game.lateReady());
  await startPlay(p);
  await p.waitForTimeout(3000);
  await p.evaluate(() => { // (the arrival's crane run to its end, so that the free camera below is the only one)
    const g = window.__game;
    if (g.cine.active && g.cine.label !== 'crane') g.cine.skip();
    if (g.arriving) { try { g.settleArrival(); } catch (e) { /* no arrival */ } for (let i = 0; i < 80 && g.arriving() && g.cine.active; i++) g.advance(0.1); }
  });
  const shots = [['pass', xy(process.env.PASS || '340,-998')], ['short', xy(process.env.SHORT || '391,-1003')]].filter(([n]) => !process.env.ONLY || process.env.ONLY === n);
  for (const [name, at] of shots) {
    const r = await p.evaluate(async ([name, at]) => {
      const g = window.__game, P = g.player, nav = g.nav;
      const box = (c, x, y) => { const fx = Math.sin(c.h), fy = Math.cos(c.h), dx = x - c.x, dy = y - c.y; return { a: dx * fx + dy * fy, w: -dx * fy + dy * fx }; };
      const stand = (x, y) => Object.assign(P, { x, y, z: nav.terrain(x, y), speed: 0, vz: 0, ground: true });
      g.hold(true);
      stand(at[0], at[1]);
      let found = null, stage = null;
      for (let k = 0; k < 30 * 240 && !found; k++) {
        g.frame(1 / 30);
        if (name === 'pass') {
          // (staged: the player put in the road 25 m ahead of a car on the move near `at`, 0.7 m clear of its side, and held there)
          if (!stage || k - stage.k > 30 * 12) {
            stage = null;
            for (const c of g.cars.live) {
              if (!(c.line >= 0) || c.v < 6 || Math.hypot(c.x - at[0], c.y - at[1]) > 60) continue;
              const fx = Math.sin(c.h), fy = Math.cos(c.h), ax = c.x + fx * 25, ay = c.y + fy * 25;
              for (const sd of [1, -1]) {
                const x = ax - fy * (c.hw + 0.95) * sd, y = ay + fx * (c.hw + 0.95) * sd;
                if (g.crowd.crossings.road(x, y) && nav.walk(x, y, nav.terrain(x, y) + 0.5, true).ok) { stage = { x, y, k, c }; break; }
              }
              if (stage) break;
            }
          }
          if (stage) stand(stage.x, stage.y);
          for (const c of g.cars.live) {
            if (!(c.line >= 0)) continue;
            const { a, w } = box(c, P.x, P.y), clear = Math.abs(w) - c.hw - 0.25;
            if (Math.abs(a) < c.half * 0.6 && clear > 0.3 && clear < 1.5 && Math.abs(c.v) > 0.3) { found = { c, v: c.v, clear, why: c.why }; break; }
          }
        } else {
          const cr = g.crowd;
          for (const c of g.cars.live) {
            if (!(c.line >= 0) || Math.abs(c.v) > 0.05 || Math.hypot(c.x - at[0], c.y - at[1]) > 40) continue;
            for (let i = 0; i < Math.min(cr.active, cr.P.length); i++) {
              const q = cr.P[i];
              if (!(q.line >= 0)) continue;
              const { a, w } = box(c, q.x, q.y), gap = a - c.half - 0.25;
              if (Math.abs(w) < c.hw && gap > 0 && gap < 1.2) { found = { c, q, gap, why: c.why }; break; }
            }
            if (found) break;
          }
        }
        if (k % 300 === 0) await new Promise(r => setTimeout(r, 0));
      }
      if (!found) return { name, error: 'not found in 4 minutes of world' };
      const c = found.c, fx = Math.sin(c.h), fy = Math.cos(c.h), T = window.THREE, Wv = (x, y, z) => new T.Vector3(x, z, -y);
      // a free camera (the films' way in, game.cine): for the pass, 7 m out from the player on the side away from the car,
      // looking at the gap between them; for the stop, 6 m off the car's side by its front, looking at bumper and legs
      // (the eye: 7 m from what is looked at, round its side, the first whose line of sight no other vehicle's box, no
      // solid and no post crosses, at 1.4 m)
      const look = name === 'short' ? [(c.x + found.q.x) / 2, (c.y + found.q.y) / 2] : [(c.x + P.x) / 2, (c.y + P.y) / 2];
      const side = name === 'short' ? Math.atan2(-fy, fx) : Math.atan2(P.x - c.x, P.y - c.y), zl = nav.terrain(look[0], look[1]);
      const inCar = (x, y) => g.cars.live.some(o => o !== c && o.line >= 0 && Math.abs(Math.sin(o.h) * (x - o.x) + Math.cos(o.h) * (y - o.y)) < o.half + 0.3 && Math.abs(-Math.cos(o.h) * (x - o.x) + Math.sin(o.h) * (y - o.y)) < o.hw + 0.3);
      const solid = (x, y) => (nav.col && nav.col.overlap(x, y, 0.3, zl + 0.6, zl + 2)) || (g.posts && (() => { let hit = false; g.posts.near(x, y, 0.6, q => { if (Math.hypot(q.x - x, q.y - y) < q.r + 0.4) hit = true; }); return hit; })());
      let eye = null;
      for (const da of [0, 0.4, -0.4, 0.8, -0.8, Math.PI, Math.PI - 0.5, Math.PI + 0.5, 1.2, -1.2]) {
        for (const d of [7, 9, 5.5]) {
          const a = (name === 'short' ? Math.atan2(-fy, fx) : side) + da, ex = look[0] + Math.sin(a) * d, ey = look[1] + Math.cos(a) * d;
          let clear = true;
          for (let k = 1; k <= 12 && clear; k++) { const x = ex + (look[0] - ex) * k / 14, y = ey + (look[1] - ey) * k / 14; if (inCar(x, y) || solid(x, y)) clear = false; }
          if (clear && !solid(ex, ey)) { eye = [ex, ey]; break; }
        }
        if (eye) break;
      }
      if (!eye) eye = [look[0] - fy * 7, look[1] + fx * 7];
      if (name === 'short') { stand(eye[0], eye[1]); if (P.rig) P.rig.root.visible = false; }
      const z0 = c.z != null ? c.z : nav.terrain(look[0], look[1]); // (the car's own level: a deck's, not the ground's under it)
      const pose = { pos: Wv(eye[0], eye[1], z0 + 1.4), look: Wv(look[0], look[1], z0 + 0.7) };
      g.cine.stop(); g.cine.play(() => pose, 1e9, { label: 'film' });
      for (let k = 0; k < 3; k++) { g.frame(1 / 60); if (name === 'pass') stand(P.x, P.y); } // (a step or two with the new camera: the traffic sets the matrices only of the cars the last view saw)
      const f = v => +(+v).toFixed(2);
      return { name, car: { x: f(c.x), y: f(c.y), v: f(found.v ?? c.v), why: c.why, z: f(c.z || 0), ground: f(nav.terrain(c.x, c.y)), np: c.np, mv: !!c.mv, bus: !!c.bus, half: f(c.half) }, clear: found.clear != null ? f(found.clear) : undefined, gap: found.gap != null ? f(found.gap) : undefined, t: f(g.t()) };
    }, [name, at]);
    console.log(JSON.stringify(r));
    if (r.error) continue;
    await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
    await p.waitForTimeout(1500);
    await p.screenshot({ path: path.join(outDir, `${name}-${size}.png`) });
  }
  await b.close();
})();
