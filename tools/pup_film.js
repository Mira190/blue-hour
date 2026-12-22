// The puppy moving, in the street (docs/images/pup/moves.mp4): he stands, tilts his head, walks, trots, runs over the crossing,
// stops, shakes, bows to play, sits and yawns. The page's own dog is moved along the way, so its crowd makes room for him and
// its light and shade are his; his clips are stepped by the ground he covers, so a paw that slips here slips in the model.
//   xvfb-run -a node tools/pup_film.js out_dir        ONLY=12.5,14: those seconds as stills, no film
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const FPS = 24;
// [from second, clip, speed m/s, its own speed]
const PLAY = [[0, 'idle', 0], [2.4, 'tilt', 0], [5.0, 'walk', 0.62], [8.6, 'trot', 1.55], [11.6, 'run', 3.4], [14.6, 'trot', 1.55], [15.1, 'idle', 0], [15.5, 'shake', 0], [17.1, 'wag', 0], [18.0, 'bow', 0], [20.2, 'sit', 0], [22.8, 'sit_yawn', 0], [25.8, 'sit', 0], [26.8, null, 0]];
const PANT = [[11.8, 15.4], [16.9, 18.1]]; // (his tongue out, over whatever he is doing)
// the lens, [second, angle off his heading, back, up, looked at, ahead, field]: straight between two of them, eased
const LENS = [[0, 0.55, 1.7, 0.42, 0.26, 0, 30], [2.4, 0.35, 1.15, 0.42, 0.31, 0.08, 30], [4.8, 0.45, 1.2, 0.42, 0.30, 0.08, 30], [6.2, 1.25, 1.9, 0.42, 0.24, 0, 32], [8.8, 0.95, 2.0, 0.45, 0.24, 0, 32], [11.2, 0.75, 2.2, 0.5, 0.24, 0.1, 34], [12.2, 1.7, 2.4, 0.6, 0.24, 0, 36], [13.4, 2.7, 2.2, 0.9, 0.24, 0.1, 40], [14.6, 2.75, 2.1, 0.95, 0.24, 0, 38],
  [15.5, 0.75, 1.6, 0.45, 0.25, 0, 32], [18.0, 0.7, 1.6, 0.42, 0.23, 0, 32], [20.2, 0.6, 1.5, 0.40, 0.24, 0, 31], [22.6, 0.35, 1.15, 0.42, 0.29, 0.05, 30], [27, 0.3, 1.1, 0.42, 0.30, 0.05, 30]];
async function film(p, out, only) {
  fs.mkdirSync(out, { recursive: true });
  await p.setViewportSize({ width: 960, height: 600 });
  await p.evaluate(async ([PLAY, LENS, PANT]) => {
    const g = window.__game, d = g.dogPlay, P = g.player, F = window.__film = { d0: 0 };
    F.at = window.__start = window.__start || { x: P.x, y: P.y, h: d.state.h }; F.cur = null; F.a = {};
    for (const c of window.__anims) { const a = F.a[c.name] = window.__mix.clipAction(c); if (['tilt', 'shake', 'bow', 'yawn', 'sit_yawn'].includes(c.name)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    window.__mix.stopAllAction(); d.step = () => {}; d.state.sit = false; F.dist = 0; F.v = 0;
    F.go = (t, dt, draw) => {
      let k = 0; while (k + 1 < PLAY.length && PLAY[k + 1][0] <= t + 1e-6) k++;
      const [, clip, v] = PLAY[k], a = clip && F.a[clip];
      F.v += Math.sign(v - F.v) * Math.min(Math.abs(v - F.v), dt * 9); F.dist += F.v * dt;
      if (a && a !== F.cur) { a.reset().play(); if (F.cur) F.cur.crossFadeTo(a, 0.16, false); F.cur = a; }
      const out = PANT.some(q => t >= q[0] && t < q[1]); if (out !== !!F.out) { F.out = out; const m = F.a.pant; if (out) m.reset().fadeIn(0.2).play(); else m.fadeOut(0.2); }
      if (v) F.cur.timeScale = Math.max(0.5, F.v / v);
      P.x = F.at.x + Math.sin(F.at.h) * F.dist; P.y = F.at.y + Math.cos(F.at.h) * F.dist; const w = g.nav.walk(P.x, P.y, P.z, true); if (w && Number.isFinite(w.z)) P.z += (w.z - P.z) * Math.min(1, dt * 14);
      d.state.h = P.h = F.at.h; d.state.v = F.v; if (d.dog.drive) { d.dog.drive({ x: P.x, y: P.y, z: P.z, h: Math.PI / 2 - F.at.h, v: F.v, look: null, clip: null }); d.dog.tick(dt); }
      let i = 0; while (i + 2 < LENS.length && LENS[i + 1][0] <= t) i++;
      const A = LENS[i], B = LENS[i + 1], q = Math.max(0, Math.min(1, (t - A[0]) / (B[0] - A[0]))), e = q * q * (3 - 2 * q); window.__view = A.slice(1).map((x, j) => x + (B[j + 1] - x) * e);
      window.__mix.update(dt); window.__step(draw, 1 / dt);
    };
  }, [PLAY, LENS, PANT]);
  const T = PLAY[PLAY.length - 1][0], N = Math.round(T * FPS), want = only && only.map(s => Math.round(s * FPS));
  for (let i = 0; i < N; i++) {
    if (await p.evaluate(() => window.__stop)) break; // (told to, from outside: a page kept open goes on filming otherwise)
    const draw = !want || want.includes(i);
    await p.evaluate(([t, dt, dr]) => window.__film.go(t, dt, dr), [i / FPS, 1 / FPS, draw]);
    if (draw) await p.screenshot({ path: path.join(out, `f${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
  }
  if (!want) execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(out, 'f%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '21', '-movflags', '+faststart', path.join(out, 'moves.mp4')]);
  return N;
}
module.exports = { film };
if (require.main === module) (async () => {
  const { open } = require('./pup_street'), { chromium } = require('playwright');
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] }), p = await open(b);
  await p.evaluate(async () => { for (let i = 0; i < 170; i++) window.__step(false); await window.__swap('assets/animals/akita_pup.glb'); for (let i = 0; i < 8; i++) window.__step(true); });
  console.log(await film(p, process.argv[2] || '/tmp/pup-film', process.env.ONLY && process.env.ONLY.split(',').map(Number)), 'frames'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
