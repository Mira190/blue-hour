// A green at the Scramble, filmed from the player's kerb (issue 224): you stand at Hachiko's kerb, the camera at your eye
// held on the box, the game's frames driven at 30 a second of game time from the page's seed (tools/seed_page.js). It
// waits for the cars' green of the turn named (0 or 1) to begin, then films SECS s of it: two frames a second saved, a
// contact sheet of one a second (<out>/green-<tag>.jpg) and the film at 15 fps (<out>/green-<tag>.mp4, ffmpeg).
// Run once on each of two commits (another worktree served on another port) to put a change beside what was before.
//   python3 -m http.server 8800 --directory web &
//   GAME_TIME=17:00 xvfb-run -a node tools/green_film.js out_dir tag [turn=0] [seconds=15]      (PORT=n, SEED=n)
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock');
const { seedPage } = require('./seed_page');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const [,, outDir = '.', tag = 'film', TURN = '0', SECS = '15'] = process.argv;
const EYE = [385.0, -1032.0, +(process.env.EYE_Z || 3.2)]; // (Hachiko's kerb, tools/views/shibuya-scramble.json "hachiko"; the eye over the heads of the crowd waiting there)
(async () => {
  process.env.GAME_TIME = process.env.GAME_TIME || '17:00';
  const b = await chromium.launch(process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 600 } });
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 300)}`));
  await p.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, opts) { return get.call(this, type, /webgl/.test(type) ? Object.assign({}, opts, { preserveDrawingBuffer: true }) : opts); };
    try { localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); localStorage.setItem('bh-quality', 'high'); } catch (e) { /* storage blocked */ }
  });
  await seedPage(p, +(process.env.SEED || 1));
  await pinClock(p, 'shibuya');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.cars && window.__game.junctions', null, { timeout: 600000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; g.hold(true, true); await g.ways.build(); if (g.lateReady) await g.lateReady(); });
  await startPlay(p);
  await p.evaluate(() => {
    window.__frames = { cbs: [], t: performance.now() };
    window.requestAnimationFrame = cb => { window.__frames.cbs.push(cb); return window.__frames.cbs.length; };
    window.__frames.step = t => { const q = window.__frames.cbs; window.__frames.cbs = []; for (const f of q) f(t); };
  });
  await p.waitForFunction(() => window.__frames.cbs.length, null, { timeout: 30000 });
  await p.evaluate(EYE => {
    const g = window.__game, S = g.junctions.J.find(j => j.scramble && j.id === 801), gz = (x, y) => g.groundAt ? g.groundAt(x, y) : g.player.z;
    const s = g.nav.stand(EYE[0], EYE[1], 0, { rMax: 3 }) || { x: EYE[0], y: EYE[1], z: g.player.z };
    g.hopTo(s.x, s.y, s.z, 'the kerb'); g.player.speed = 0;
    const T = window.THREE, W = (x, y, z) => new T.Vector3(x, z, -y);
    window.__pose = { pos: W(s.x, s.y, s.z + EYE[2]), look: W(S.x, S.y, s.z + 0.5) };
    const gl = g.renderer, render0 = gl.render;
    gl.render = function (scene, cam) { if (cam === g.camera) { cam.position.copy(window.__pose.pos); cam.lookAt(window.__pose.look); cam.updateMatrixWorld(true); } return render0.apply(this, arguments); };
    window.__S = S;
  }, EYE);
  const tick = save => p.evaluate(save => {
    const F = window.__frames, g = window.__game;
    g.cam.mode = 'chase';
    F.t += 1000 / 30; F.step(F.t);
    return save ? document.getElementById('game-gl').toDataURL('image/jpeg', 0.86) : null;
  }, save);
  // (the world settles, then the cars' green of the turn named begins: stepped without drawing, as the checks step it)
  const waited = await p.evaluate(T => {
    const g = window.__game, S = window.__S;
    const c = g.clock; if (g.dayLimits) g.setClock(c.y, c.m, c.d, Math.round(g.dayLimits().sunset + 15)); // (dusk, as tools/scramble_shot.js's "sunset+15")
    g.advance(20);
    let was = S.ph === T && S.st === 'g', t = 0;
    for (; t < 240; t += 1 / 15) { g.advance(1 / 15); const now = S.ph === T && S.st === 'g'; if (now && !was) break; was = now; }
    // (the camera on the stop line of the arm of this turn with the longest queue, from the kerb's eye)
    const A = S.arms.filter(a => a.in && a.phase === T).sort((u, v) => (v.qn || 0) - (u.qn || 0))[0], l = g.roadNet.L[A.line], at = {};
    g.roadNet.at(A.line, A.end ? l.len - A.back - 6 : A.back + 6, at);
    window.__pose.look.set(at.x, window.__pose.look.y, -at.y);
    return t;
  }, +TURN);
  const dir = path.join(outDir, `green-${tag}`);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  let n = 0;
  const q0 = await p.evaluate(() => window.__S.arms.filter(a => a.in).map(a => `${a.i}:${a.qn || 0}`).join(' '));
  for (let i = 0; i < +SECS * 30; i++) {
    await p.waitForFunction(() => window.__frames.cbs.length, null, { timeout: 60000 });
    const url = await tick(i % 15 === 0);
    if (url) fs.writeFileSync(path.join(dir, `${String(n++).padStart(4, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
  console.log(`green of turn ${TURN} began after ${waited.toFixed(1)} s of waiting; queues at its start (arm:cars) ${q0}; ${n} frames`);
  const mp4 = path.join(outDir, `green-${tag}.mp4`), sheet = path.join(outDir, `green-${tag}.jpg`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '2', '-i', path.join(dir, '%04d.jpg'), '-vf', 'fps=15', '-pix_fmt', 'yuv420p', mp4]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(dir, '%04d.jpg'), '-vf', `select='not(mod(n\\,2))',scale=480:-1,tile=4x${Math.ceil(n / 8)}`, '-frames:v', '1', '-q:v', '3', sheet]);
  console.log(`${mp4}\n${sheet}`);
})();
