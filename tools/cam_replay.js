// The chase camera over walks once taken: tools/cam_fixture/walks.json holds, a thirtieth of a second at a time, where the
// player stood and which way the view was turned (cm and thousandths of a radian, each from the one before it) round the 48
// jumps the camera made on 104 live walks in December 2026: a post or a trunk met at the lens and not seen ahead, a snap for
// an edge that hid nothing. The camera's rig alone (game.js rig) is played over them, so two runs differ by a jump or two
// (8 to 10 of them now) where a live walk's came and went with its crowd. Then the arrival's glide down to the player: the height it holds over the
// pavement was let go in one frame, a drop of 0.8 m at each start.
//   python3 -m http.server 8874 --directory web &
//   PORT=8874 xvfb-run -a node tools/cam_replay.js        (GAME=file NAV=file: another game.js and nav.js; SAY=1: every jump)
// Exits 1 past the limits below. What is left is a wall come between at short notice, and a window begun beside one.
'use strict';
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { jumps } = require('./cam_jumps');
const fs = require('fs');
const path = require('path');
const LIMIT = { jumps: 16, metres: 11, hidden: 5, drop: 0.3, inYou: 15 };
const ROOT = path.join(__dirname, '..');
const read = (v, f) => fs.readFileSync(process.env[v] || path.join(ROOT, f), 'utf8');
const walks = JSON.parse(fs.readFileSync(path.join(__dirname, 'cam_fixture/walks.json'))).map(w => {
  const st = [], at = [0, 0, 0, 0, 0];
  for (let i = 0; i < w.d.length; i += 5) { for (let k = 0; k < 5; k++) at[k] += w.d[i + k]; st.push(at.map((n, k) => n / (k < 3 ? 100 : 1000))); }
  return { at: w.at, st };
});
const HOOK = '  const eye = new THREE.Vector3();\n  function cabinView';

(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 480, height: 300 } })).newPage();
  let bad = 0;
  const say = (ok, line) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`); };
  p.on('pageerror', e => { bad++; console.log('FAIL pageerror', String(e).slice(0, 200)); });
  const game = read('GAME', 'web/game/game.js');
  if (game.split(HOOK).length !== 2) { console.log('FAIL the rig is not found in game.js: HOOK here no longer stands in it once'); process.exit(1); }
  const js = body => r => r.fulfill({ contentType: 'text/javascript', body });
  await p.route('**/game/game.js*', js(game.replace(HOOK, () => `  window.__rigOnly = (dt, t) => { clockT = t; rig(dt); return [live.pos.toArray(), live.look.toArray()]; };\n${HOOK}`)));
  await p.route('**/game/nav.js*', js(read('NAV', 'web/game/nav.js')));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 300000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  const glide = await p.evaluate(() => {
    const g = window.__game, y = [];
    for (let i = 0; i < 400 && g.arriving(); i++) { g.advance(1 / 30); y.push(g.camera.position.y); }
    let drop = 0, at = 0;
    for (let i = 2; i < y.length; i++) { const d = Math.abs((y[i] - y[i - 1]) - (y[i - 1] - y[i - 2])); if (d > drop) { drop = d; at = i; } }
    g.spawn(); g.advance(1); window.requestAnimationFrame = () => 0;
    return { n: y.length, drop, at: at / 30 };
  });
  say(glide.n > 30 && glide.drop < LIMIT.drop, `the arrival's glide comes down with no drop (${glide.n} frames; the most in one ${glide.drop.toFixed(2)} m, at ${glide.at.toFixed(1)} s; at most ${LIMIT.drop})`);
  const out = await p.evaluate(walks => {
    const g = window.__game, V = (x, y, z) => new THREE.Vector3(x, z, -y);
    let t = 1e5;
    return walks.map(w => {
      g.cam.snap = true; g.cam.trace = {};
      let hidden = 0;
      const frames = w.st.map((s, i) => {
        [g.player.x, g.player.y, g.player.z, g.cam.yaw, g.cam.pitch] = s;
        g.cam.yawTo = null; t += 1 / 30; g.cam.lastInput = t;
        const [pos, look] = window.__rigOnly(1 / 30, t), h = V(s[0], s[1], s[2] + 1.55), c = new THREE.Vector3(...pos), tr = g.cam.trace;
        const L = c.distanceTo(h);
        if (i && L > 0.3 && (1 - g.nav.clearFraction(h, c, 0.02)) * L > 0.1) hidden++;
        return { phase: 'walk', mode: 'foot', drag: false, cam: pos, head: h.toArray(), dir: new THREE.Vector3(...look).sub(c).normalize().toArray(), lift: g.cam.lift, pull: g.cam.pull,
          yaw: g.cam.yaw, pitch: g.cam.pitch, dist: g.cam.dist, jumped: i === 0, f: tr.f, pullWant: tr.pullWant, floorUp: tr.floorUp || 0, ceilDown: tr.ceilDown || 0, blend: 1 };
      });
      return { frames, hidden };
    });
  }, walks);
  let n = 0, m = 0, hidden = 0, frames = 0;
  out.forEach((o, i) => {
    const { ev } = jumps(o.frames);
    n += ev.length; hidden += o.hidden; frames += o.frames.length;
    for (const e of ev) { m += e.move; if (process.env.SAY) console.log(`     ${walks[i].at} +${e.t} s: ${e.move} m, ${e.why}`); }
  });
  say(n <= LIMIT.jumps && m <= LIMIT.metres, `the chase camera over ${walks.length} walks once taken: ${n} jumps, ${m.toFixed(1)} m in all (at most ${LIMIT.jumps} and ${LIMIT.metres}; 44 and 41 before it was mended)`);
  say(hidden <= LIMIT.hidden, `the player behind a wall in ${hidden} of its ${frames} frames (at most ${LIMIT.hidden})`);
  // walked through frame 3's way (377.92, -1032.04) on 16 headings, the view held at 12 bearings, at a walk and a run: slowing from
  // what it had come in for, the arm ran on two metres and set the lens in your head (budgetm1 of run 52017690684)
  const dive = await p.evaluate(() => {
    const g = window.__game;
    let t = 2e5, n = 0, near = 0;
    for (let h = 0; h < 16; h++) for (let w = 0; w < 12; w++) for (const v of [1.5, 4.5]) {
      const hd = h * Math.PI / 8;
      g.cam.snap = true; g.cam.trace = {};
      for (let i = 0; i < 50; i++) {
        const s = (i - 28) / 30 * v, x = 377.92 + Math.sin(hd) * s, y = -1032.04 + Math.cos(hd) * s, q = g.nav.walk(x, y, 15.8, true), z = q && q.ok ? q.z : 15.25;
        Object.assign(g.player, { x, y, z, speed: v, h: hd });
        Object.assign(g.cam, { yaw: w * Math.PI / 6, pitch: 0.42, dist: 5.5, yawTo: null });
        t += 1 / 30; g.cam.lastInput = t;
        const [c] = window.__rigOnly(1 / 30, t);
        n++; if (Math.hypot(c[0] - x, c[1] - z - 1.55, c[2] + y) < 0.6) near++;
      }
    }
    return { n, near };
  });
  say(dive.near <= LIMIT.inYou, `the lens within 0.6 m of your head in ${dive.near} of ${dive.n} frames of a narrow way (at most ${LIMIT.inYou}; 26 where it ran on, slowing)`);
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL', String(e).slice(0, 300)); process.exit(1); });
