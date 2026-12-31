// The chase camera swung round walls in tight spots, as tools/game_check.js does it ("the chase camera eases round walls",
// #97), by itself and with the worst frame described: on foot at up to four spots with a wall close behind, and at the
// wheel round your parked car, a thirtieth of a second at a time with the world held (lockstep). For each frame the
// camera's offset about the look and its change from the frame before; the worst frame's jump is printed with what the
// camera was doing then (its mode, lift, distance, the peek, the look target's own move), to tell a jump of the camera
// from a jump of what it looks at. Issue 328.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/chase_jolt.js [shibuya]
'use strict';
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const city = process.argv[2] || 'shibuya';
const PORT = process.env.PORT || 8800;

// swing(page, mode): the chase camera swung round walls on foot ('foot') or at the wheel ('car'), frame by frame; the
// worst frame's pitch and jolt, and what the camera was doing then. tools/game_check.js plays this one ("the chase camera
// eases round walls")
function swing(p, mode) {
  return p.evaluate(mode => {
    const g = window.__game, T = window.THREE, V = (x, y, z) => new T.Vector3(x, z, -y), r = { spots: 0, pitch: 0, move: 0, lifted: 0, worst: null };
    const settle = () => { for (let i = 0; i < 45; i++) g.advance(1 / 30); };
    const run = (frames, each, walk = true, spot = 0) => {
      let last = null; const hist = [];
      for (let i = 0; i < frames; i++) {
        each(i);
        g.advance(1 / 30, walk && i >= frames / 2 ? ['KeyW'] : []);
        const c = g.camera.position, t = g.live.look, off = c.clone().sub(t), pitch = Math.atan2(off.y, Math.hypot(off.x, off.z));
        r.lifted = Math.max(r.lifted, g.cam.lift || 0);
        const v = last && off.clone().sub(last.off);
        const now = { i, spot, cam: c.toArray().map(x => +x.toFixed(2)), look: t.toArray().map(x => +x.toFixed(2)), lift: +(g.cam.lift || 0).toFixed(3), dist: +(g.cam.dist || 0).toFixed(2), mode: g.cam.mode, pm: g.player.mode, peek: g.peekState ? g.peekState() : null, yaw: +(g.cam.yaw || 0).toFixed(3), pull: +(g.cam.pull == null ? 1 : g.cam.pull).toFixed(3), why: g.cam.why };
        hist.push(now); if (hist.length > 5) hist.shift();
        if (last) {
          r.pitch = Math.max(r.pitch, Math.abs(pitch - last.pitch) * 180 / Math.PI);
          if (last.v) { const m = v.distanceTo(last.v); if (m > r.move) { r.move = m; r.worst = { m: +m.toFixed(2), frames: hist.map(h => ({ i: h.i, lift: h.lift, yaw: h.yaw, pull: h.pull, why: h.why })), before: last.now, at: now, lookMoved: +t.distanceTo(new T.Vector3(...last.now.look)).toFixed(2), camMoved: +c.distanceTo(new T.Vector3(...last.now.cam)).toFixed(2) }; } }
        }
        last = { pitch, off, v, now };
      }
    };
    if (mode === 'car') {
      const c = g.myCar && g.myCar();
      if (!c) return null;
      if (g.player.mode !== 'car') { const st = c.D.st; g.player.x = st.x; g.player.y = st.y; g.player.z = st.z; g.enterCar(); for (let i = 0; i < 20 && g.player.mode !== 'car'; i++) g.advance(0.5); }
      if (g.player.mode !== 'car') return null;
      g.cam.mode = 'chase'; g.cam.dist = 7.5; settle();
      run(160, () => { g.cam.yaw += 0.04; }, false);
      r.spots = 1;
      g.exitCar(); g.advance(1);
      return r;
    }
    const x0 = g.player.x, y0 = g.player.y, spots = [];
    for (let k = 0; k < (window.__SPOTS ? 4000 : 400) && spots.length < (window.__SPOTS || 4); k++) {
      const a = k * 2.39996, d = 20 + 280 * Math.sqrt(k / (window.__SPOTS ? 4000 : 400)), s = g.nav.stand(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d, 0, { rMax: 3 });
      if (!s || spots.some(q => Math.hypot(q.x - s.x, q.y - s.y) < 40)) continue;
      const h = V(s.x, s.y, s.z + 1.55);
      for (let j = 0; j < 8; j++) {
        const yaw = j * Math.PI / 4, bk = V(s.x - Math.sin(yaw) * 6.9, s.y - Math.cos(yaw) * 6.9, s.z + 1.55 + 2.6);
        const f = g.nav.clearFraction(h, bk);
        if (f > 0.2 && f < 0.6) { spots.push({ x: s.x, y: s.y, z: s.z, yaw }); break; }
      }
    }
    for (const s of spots) {
      g.player.x = s.x; g.player.y = s.y; g.player.z = s.z; g.player.speed = 0;
      g.cam.mode = 'chase'; g.cam.dist = 7.5; g.cam.pitch = 0.36; g.cam.yaw = s.yaw + 1.2; g.player.h = s.yaw;
      settle();
      const m0 = r.move; r.move = 0; const w0 = r.worst; r.worst = null;
      run(150, i => { if (i < 75) g.cam.yaw -= 0.032; }, true, r.spots);
      (r.per = r.per || []).push({ at: [+s.x.toFixed(1), +s.y.toFixed(1)], yaw: s.yaw, m: +r.move.toFixed(2), i: r.worst && r.worst.at.i, w: r.move > 0.5 ? r.worst : undefined });
      if (m0 > r.move) { r.move = m0; r.worst = w0; }
      r.spots++;
    }
    r.at = spots.map(s => [+s.x.toFixed(1), +s.y.toFixed(1)]);
    return r;
  }, mode);
}

module.exports = { swing };

if (require.main === module) (async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await (await b.newContext({ viewport: { width: 1024, height: 640 } })).newPage();
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 200)}`));
  await p.goto(`http://localhost:${PORT}/?walk=1#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 300000 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  if (process.env.SPOTS) await p.evaluate(n => { window.__SPOTS = n; }, +process.env.SPOTS);
  await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 60; i++) g.advance(1 / 30); });

  let bad = 0;
  for (const mode of ['foot', 'car']) {
    const r = await swing(p, mode);
    if (!r) { console.log(`${mode}: no swing`); continue; }
    if (!(r.pitch < 5 && r.move < 0.6)) bad++;
    console.log(`${r.pitch < 5 && r.move < 0.6 ? 'ok  ' : 'FAIL'} ${mode}: ${r.spots} spots ${JSON.stringify(r.at || [])}, worst ${r.pitch.toFixed(1)}° pitch, ${r.move.toFixed(2)} m jolt, lift up to ${r.lifted.toFixed(2)}`);
    if (r.worst) console.log(`  worst frame: ${JSON.stringify(r.worst)}`);
    for (const q of r.per || []) console.log(`  spot ${JSON.stringify(q)}`);
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(String(e).slice(0, 300)); process.exit(1); });
