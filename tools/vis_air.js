// Is anything missing from the picture seen from the air while the camera moves (issue 279)? The visibility sweep
// (web/visibility.js) is meant to leave out only what cannot be seen; vis_check.js holds it to that on foot, from
// still cameras. Here the camera flies: the night promo's dive over the Scramble (an orbit from 620 m out and 440 m
// up to 260 m and 185 m in three seconds), a helicopter's cruise at 250 to 500 m at the speeds a player flies, a
// slow climb, and a hover. The page runs on a virtual clock (tools/film/clock.js), a frame each 1/30 s as a film's
// do, the page's own loop asking for the sweeps and judging them; every few frames that same instant is drawn twice,
// with the gates as the page left them and without, and the two must match.
//   xvfb-run -a node tools/vis_air.js [WxH=1440x900]        TIER=high|medium|low (high), TIME=HH:MM (21:00),
//   ONLY=dive,cruise,... the flights, EVERY=n frames between compares (5), OUT=dir keeps a mismatch's frames
//   (with STILLS=1 also each flight's frame half way, with the gates and without, to look at)
// Prints per flight the frames compared, the frames the sweep was live, what it hid, and the pixels that differ.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { startPlay } = require('./start_play');
const [,, size = '1440x900'] = process.argv;
const [w, h] = size.split('x').map(Number);
const FPS = 30, EVERY = +(process.env.EVERY || 5);
const S0 = [368.7, -1000.6, 15]; // the Scramble (scene.json landmarks.scramble)
// a flight: pose(t) -> { eye: [x, y, z], look: [x, y, z] } in the frame's metres, z above datum; dur in seconds
const lerp = (a, b, k) => a + (b - a) * k;
const orbit = (az0, az1, d0, d1, h0, h1) => k => { const az = lerp(az0, az1, k) * Math.PI / 180, d = lerp(d0, d1, k), hh = lerp(h0, h1, k); return { eye: [S0[0] + Math.sin(az) * d, S0[1] + Math.cos(az) * d, S0[2] + hh], look: S0 }; };
const line = (a, b, look) => k => ({ eye: [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], look: look || [lerp(a[0], b[0], k) + (b[0] - a[0]) * 2, lerp(a[1], b[1], k) + (b[1] - a[1]) * 2, S0[2]] });
const FLIGHTS = {
  dive: { dur: 3, pose: orbit(200, 182, 620, 260, 440, 185) },                                         // the promo's upright dive (issue 279's repro)
  cruise: { dur: 4, pose: line([S0[0] - 300, S0[1] - 420, 330], [S0[0] - 240, S0[1] - 340, 330], [S0[0] + 300, S0[1] + 700, 15]) }, // 25 m/s north-east, 315 m up, looking north
  slow: { dur: 4, pose: line([S0[0] + 200, S0[1] + 500, 480], [S0[0] + 180, S0[1] + 470, 470], [S0[0] - 300, S0[1] - 600, 15]) },  // 9 m/s, 460 m up, looking south-west
  climb: { dur: 4, pose: line([S0[0] - 100, S0[1] + 60, 200], [S0[0] - 92, S0[1] + 66, 260], [S0[0] + 400, S0[1] + 600, 15]) },   // 2.5 m/s across, 15 m/s up
  hover: { dur: 3, pose: k => ({ eye: [S0[0] + 120, S0[1] - 380, 600], look: [S0[0] - 200, S0[1] + 600, 15] }) },               // still, 585 m up
  // A film's director places the camera inside the draw (tools/trailer/director.js: atmos.render), wherever the game's
  // own step left it: here the game's camera stays behind the player in the street, as it does while a film holds the
  // world or after the game stopped the film's shot, and the frame is drawn from the flight's pose
  film_dive: { dur: 3, film: true, pose: orbit(200, 182, 620, 260, 440, 185) },
  // the player's own helicopter (the walk's), the game's chase camera after it: north-east at 15 m/s 300 m up (the sweep
  // live), then west at 45 m/s 450 m up (faster than a sweep follows)
  heli_slow: { dur: 3, heli: true, pose: line([S0[0] - 260, S0[1] - 380, 300], [S0[0] - 228, S0[1] - 342, 300]) },
  heli_fast: { dur: 3, heli: true, pose: line([S0[0] + 300, S0[1] + 200, 450], [S0[0] + 165, S0[1] + 200, 450]) },
  film_hover: { dur: 2, film: true, pose: k => ({ eye: [S0[0] + 160, S0[1] - 520, 420], look: [S0[0] - 150, S0[1] + 700, 15] }) },
};
const only = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(FLIGHTS);
(async () => {
  const b = await chromium.launch(process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const mobile = w < 600;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  await ctx.addInitScript({ path: path.join(__dirname, 'film', 'clock.js') });
  await ctx.addInitScript(() => {
    const hook = () => {
      if (!window.THREE || !window.THREE.WebGLRenderer || window.THREE.__visAir) return false;
      const R = window.THREE.WebGLRenderer;
      window.THREE.WebGLRenderer = function (...a) { const r = new R(...a); window.__renderer = r; return r; };
      window.THREE.WebGLRenderer.prototype = R.prototype;
      window.THREE.__visAir = true;
      return true;
    };
    if (!hook()) window.addEventListener('three-ready', hook, { once: true });
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1${process.env.QUERY || ''}#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__renderer', null, { timeout: 600000 });
  await startPlay(p);
  await p.evaluate(async t => {
    const g = window.__game;
    for (let i = 0; i < 40 && (!g.arriving || !g.arriving()); i++) await new Promise(r => setTimeout(r, 250));
    if (g.cine && g.cine.active) g.cine.skip();
    if (g.settleArrival) try { g.settleArrival(); } catch (e) { /* no arrival */ }
    if (g.arriving) for (let i = 0; i < 80 && g.arriving() && g.cine.active; i++) g.advance(0.1);
    const O = window.OEOnboard, tour = O && O.current && O.current(); if (tour) tour.skip();
    const [H, M] = t.split(':').map(Number), c = g.clock; g.setClock(c.y, c.m, c.d, H * 60 + M); c.scale = 0; c.frozen = true;
  }, process.env.TIME || '21:00');
  await p.waitForTimeout(8000);
  const ready = await p.evaluate(() => !!(window.OEVis && OEVis.where().ready));
  if (!ready) { console.log(`FAIL vis-air: no visibility on this page (${await p.evaluate(() => (window.OEVis ? JSON.stringify(OEVis.where()) : 'no OEVis'))})`); await b.close(); process.exit(1); }
  await p.evaluate(() => {
    const g = window.__game, W = (x, y, z) => new THREE.Vector3(x, z, -y);
    window.__air = { pose: { pos: new THREE.Vector3(), look: new THREE.Vector3() }, W };
    g.cine.stop();
    g.cine.play(() => window.__air.pose, 1e9, { label: 'film' });
    window.__vt.start();
  });
  const out = process.env.OUT; if (out) fs.mkdirSync(out, { recursive: true });
  let bad = 0;
  for (const name of only) {
    const F = FLIGHTS[name], n = Math.round(F.dur * FPS), poses = [];
    for (let i = 0; i <= n; i++) poses.push(F.pose(i / n));
    // a second still on the first pose, as a film's preroll holds it, then the flight
    const r = await p.evaluate(async ({ poses, every, keep, pre, film, stills, heli }) => {
      const g = window.__game, A = window.__air, Rn = window.__renderer, gl = Rn.getContext(), cam = g.camera;
      let set = q => { A.pose.pos.copy(A.W(...q.eye)); A.pose.look.copy(A.W(...q.look)); };
      // a film: the game's camera left to the game (behind the player), the draw from the pose, as the director's
      const atm = g.atmos;
      if (film && !A.film) { A.film = true; g.cine.stop(); const draw = atm.render.bind(atm); A.draw = draw; atm.render = (s, c) => { if (A.film) { c.position.copy(A.pose.pos); c.up.set(0, 1, 0); c.lookAt(A.pose.look); c.updateMatrixWorld(); } return draw(s, c); }; }
      if (!film && A.film) { A.film = false; g.cine.play(() => A.pose, 1e9, { label: 'film' }); }
      // the helicopter: boarded on its pad once (tools/heli_night.js), then put on the flight's line each frame, heading
      // along it at its speed, and the game's own camera left to follow it
      if (heli && !A.heli) {
        A.heli = true; g.cine.stop();
        const st = g.heli.st, d = g.heli.doorAt();
        g.player.x = d.x; g.player.y = d.y; g.player.z = st.z; g.advance(0.3); g.enterHeli();
        for (let i = 0; i < 20 && g.player.mode !== 'heli'; i++) g.advance(0.5);
        if (g.player.mode !== 'heli') return { error: 'not aboard the helicopter' };
      }
      if (!heli && A.heli) { A.heli = false; g.cine.play(() => A.pose, 1e9, { label: 'film' }); }
      if (heli) { const q0 = poses[0], q1 = poses[poses.length - 1]; A.hv = [(q1.eye[0] - q0.eye[0]) * 30 / (poses.length - 1), (q1.eye[1] - q0.eye[1]) * 30 / (poses.length - 1)]; }
      if (heli) { const _set = set; set = q => { _set(q); const st = g.heli.st, h = Math.atan2(A.hv[0], A.hv[1]); Object.assign(st, { x: q.eye[0], y: q.eye[1], z: q.eye[2], vx: A.hv[0], vy: A.hv[1], vz: 0, landed: false, h }); if (q === poses[0]) { g.cam.yaw = h; g.cam.snap = true; } }; }
      const frame = () => { Rn.info.reset(); if (film) atm.render(g.Wd.world, cam); else if (g.atmos && g.atmos.composer) g.atmos.composer.render(); else Rn.render(g.Wd.scene || g.Wd.world, cam); const px = new Uint8Array(4 * gl.drawingBufferWidth * gl.drawingBufferHeight); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px); return { px, tris: Rn.info.render.triangles, calls: Rn.info.render.calls }; };
      const res = { frames: 0, live: 0, compared: 0, diff: 0, worst: 0, hidden: 0, hiddenMax: 0, gt: 0, ut: 0, gc: 0, uc: 0, log: [] };
      const step = () => new Promise(r => { window.__vt.step(1000 / 30); setTimeout(r, 0); });
      set(poses[0]);
      for (let i = 0; i < pre; i++) { await step(); await new Promise(r => setTimeout(r, 60)); } // (the worker's answers come in real time between frames, as in a film)
      Rn.info.autoReset = false;
      for (let i = 0; i < poses.length; i++) {
        set(poses[i]);
        await step();
        await new Promise(r => setTimeout(r, 30));
        res.frames++;
        if (OEVis.live) { res.live++; res.hidden += OEVis.stats.hidden; res.hiddenMax = Math.max(res.hiddenMax, OEVis.stats.hidden); }
        if (i % every) continue;
        // this instant drawn as the page left it, without the gates twice, and with them again (what differs between two draws of
        // the same kind, a screen's next picture, is not the gates')
        const wq = OEVis.where(), live = OEVis.live, hid = OEVis.stats.hidden;
        const Fa = frame(); OEVis.hold('air', true); const Fb = frame(), Fc = frame(); OEVis.hold('air', false); const Fd = frame();
        let d = 0;
        for (let k = 0; k < Fa.px.length; k += 4) {
          if (Fb.px[k] !== Fc.px[k] || Fb.px[k + 1] !== Fc.px[k + 1] || Fb.px[k + 2] !== Fc.px[k + 2] || Fa.px[k] !== Fd.px[k] || Fa.px[k + 1] !== Fd.px[k + 1] || Fa.px[k + 2] !== Fd.px[k + 2]) continue; // (a screen's picture moved on between two draws: not the gates')
          if (Math.abs(Fa.px[k] - Fb.px[k]) + Math.abs(Fa.px[k + 1] - Fb.px[k + 1]) + Math.abs(Fa.px[k + 2] - Fb.px[k + 2]) > 12) d++;
        }
        res.compared++; res.gt += Fa.tris; res.ut += Fb.tris; res.gc += Fa.calls; res.uc += Fb.calls;
        const c = cam.position;
        res.log.push({ i, live, hid, d, eye: [+c.x.toFixed(0), +(-c.z).toFixed(0), +c.y.toFixed(0)], sweep: { x: +wq.x.toFixed(0), y: +wq.y.toFixed(0), z: +wq.z.toFixed(0), eps: wq.eps, speed: +wq.speed.toFixed(1) } });
        if (d > 0) res.diff++;
        if (d > res.worst || (stills && !res.a && i >= poses.length / 2)) {
          res.worst = Math.max(res.worst, d);
          if (keep) { const cv = Rn.domElement; frame(); res.a = cv.toDataURL('image/png'); OEVis.hold('air', true); frame(); res.b = cv.toDataURL('image/png'); OEVis.hold('air', false); }
        }
      }
      Rn.info.autoReset = true;
      return res;
    }, { poses, every: EVERY, keep: !!out, pre: 12, film: !!F.film, stills: !!process.env.STILLS, heli: !!F.heli });
    if (r.error) { console.log(`FAIL vis-air ${name}: ${r.error}`); bad++; continue; }
    const C = x => Math.round(x / Math.max(1, r.compared));
    if (r.diff) bad++;
    console.log(`${r.diff ? 'FAIL' : 'ok  '} vis-air ${name} ${size} ${process.env.TIER || 'high'}: ${r.frames} frames, the sweep live in ${r.live} (${r.live ? Math.round(r.hidden / r.live) : 0} meshes hidden a frame, ${r.hiddenMax} at most); ${r.compared} compared, ${r.diff} with pixels missing${r.diff ? ` (the worst ${r.worst})` : ''}; draws ${C(r.gc)} with the gates, ${C(r.uc)} without, triangles ${(C(r.gt) / 1e6).toFixed(2)}M and ${(C(r.ut) / 1e6).toFixed(2)}M`);
    if (process.env.VERBOSE || r.diff) for (const l of r.log) console.log(`   ${JSON.stringify(l)}`);
    if (out && r.a) for (const k of ['a', 'b']) fs.writeFileSync(`${out}/${name}_${w}x${h}_${(process.env.TIME || '21:00').replace(':', '')}_${k === 'a' ? 'gated' : 'all'}.png`, Buffer.from(r[k].split(',')[1], 'base64'));
  }
  if (errors.length) console.log('page errors:', errors.slice(0, 3).join(' | '));
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
