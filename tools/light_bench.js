// The map loaded once and kept, for work on its light: a page of the walk that stays open and takes a still a request, so a
// uniform, a view or an hour is tried in seconds where tools/scramble_shot.js loads the map again for minutes each run.
// The views and the hours are a views file's (tools/views/*.json); the last stills of a change are still scramble_shot.js's,
// from a page loaded with it.
//   tools/job.sh run bench -- env TIER=high xvfb-run -a node tools/light_bench.js out_dir [WxH]       (serve web/ first)
//   curl -s localhost:8899 -d '{"views":"tools/views/shibuya-scramble.json","only":["hachiko"],"times":["night"],"tag":"a"}'
//   curl -s localhost:8899 -d '{"eval":"return g.Wd.U.uNight.value"}'           (g: the game; its answer)
// A request: views, only, times as the shot's own; tag, put after a still's name; eval, js run before each still; settle, the
// seconds the world runs before one (3); crowd: false leaves the people where they are; quit: true ends it. LOAD=js runs in the
// page before the game's scripts (a switch set on window).
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const { pinClock } = require('./pin_clock.js');
const fs = require('fs'), path = require('path'), http = require('http');
const [,, outDir = '.', size = '1440x900'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), mobile = w < 600;
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: +process.env.DPR || (mobile ? 2 : 1) });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  await p.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, o) { return get.call(this, type, /webgl/.test(type) ? Object.assign({}, o, { preserveDrawingBuffer: true }) : o); }; });
  if (process.env.LOAD) await p.addInitScript(process.env.LOAD);
  await pinClock(p, 'shibuya');
  let logs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text().slice(0, 600)}`); });
  p.on('pageerror', e => logs.push(`pageerror: ${String(e).slice(0, 300)}`));
  fs.mkdirSync(outDir, { recursive: true });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1${process.env.QUERY || ''}#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 600000 });
  await startPlay(p);
  await p.evaluate(T => {
    const g = window.__game, c = g.Wd.screens.clock.t;
    Object.defineProperty(c, 'value', { get: () => T, set() {}, configurable: true });
    for (const id of ['g-title', 'g-menu', 'g-bigmap', 'g-pass']) { const el = document.getElementById(id); if (el) el.hidden = true; }
    if (g.cine.active) g.cine.skip();
    if (g.settleArrival) try { g.settleArrival(); } catch (e) { /* no arrival */ }
    for (let i = 0; i < 80 && g.arriving && g.arriving() && g.cine.active; i++) g.advance(0.1);
    g.clock.frozen = true;
    window.__shot = { pose: { pos: new THREE.Vector3(), look: new THREE.Vector3() }, fov: 50 };
    const cam = g.camera, upm = cam.updateProjectionMatrix.bind(cam);
    cam.updateProjectionMatrix = () => { cam.fov = window.__shot.fov; upm(); };
  }, +(process.env.SCREEN_T || 20));
  const take = (v, tv, date, q) => p.evaluate(async ({ v, tv, date, q }) => {
    const g = window.__game, c = g.clock, m = date ? date[0] : c.m, d = date ? date[1] : c.d, S = window.__shot;
    g.setClock(c.y, m, d, c.min);
    const rel = /^(sunrise|sunset)([+-]\d+)?$/.exec(tv.time || ''), hm = (tv.time || '12:00').split(':').map(Number);
    g.setClock(c.y, m, d, rel ? Math.round(g.dayLimits()[rel[1]] + (+rel[2] || 0)) : hm[0] * 60 + hm[1]);
    if (g.weather && g.weather.set) g.weather.set(tv.weather || 'clear', { now: true });
    const gz = (x, y) => { if (v.floor != null) return v.floor; const f = g.nav.floorAt(x, y, g.nav.terrain(x, y) + 0.5); return f ? f.z : Math.max(0, g.nav.terrain(x, y)); };
    S.pose.pos.set(v.eye[0], gz(v.eye[0], v.eye[1]) + v.eye[2], -v.eye[1]);
    S.pose.look.set(v.look[0], gz(v.look[0], v.look[1]) + v.look[2], -v.look[1]);
    S.fov = v.fov || 50;
    g.player.x = v.eye[0]; g.player.y = v.eye[1]; g.player.z = gz(v.eye[0], v.eye[1]);
    if (g.player.rig) g.player.rig.root.visible = false;
    // (an arrival begun after the start, a hero level come in, run to its end: its depth of field was on the player, every street soft)
    if (g.arriving && g.arriving()) { try { g.settleArrival(); } catch (e) { /* no arrival */ } for (let i = 0; i < 80 && g.arriving() && g.cine.active; i++) g.advance(0.1); }
    g.cine.stop(); g.cine.play(() => S.pose, 1e9, { label: 'film' });
    g.camera.position.copy(S.pose.pos); g.camera.lookAt(S.pose.look); g.camera.updateMatrixWorld(true);
    if (v.people && q.crowd !== false) {
      if (g.crowdAuto) g.crowdAuto(false);
      const C = g.crowd, net = g.footNet, cand = net.near(v.people[0], v.people[1], 0, v.crowd_r || 90), tmp = {};
      let seed = 99; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      C.active = Math.min(C.P.length, v.crowd_n || C.P.length);
      for (const p of C.P.slice(0, C.active)) {
        if (p.seat) { p.seat.by = -1; p.seat = null; }
        p.state = 'walk'; p.mode = 'ground'; p.lat = null; p.pause = 0; p.dodge = 0;
        for (let k = 0; k < 12; k++) { p.line = cand[Math.floor(rnd() * cand.length)]; p.s = rnd() * net.L[p.line].len; net.at(p.line, p.s, tmp); if (Math.hypot(tmp.x - v.eye[0], tmp.y - v.eye[1]) >= 6) break; }
        p.dir = rnd() < 0.5 ? 1 : -1; p.x = tmp.x; p.y = tmp.y; p.z = tmp.z;
      }
    }
    g.advance(q.settle || 3);
    const ans = q.eval ? await new (Object.getPrototypeOf(async function () {}).constructor)('g', 'THREE', q.eval)(g, THREE) : undefined;
    const f = () => new Promise(r => requestAnimationFrame(r));
    if (g.hero && g.hero()) for (let i = 0, quiet = 0; i < 400 && quiet < 4; i++) { await f(); quiet = g.hero().state().some(h => h.state === 'loading') ? 0 : quiet + 1; }
    g.Wd.fitShadow(S.pose.look, 300);
    const gl = g.renderer, render0 = gl.render;
    gl.render = function (s, cam) { if (cam === g.camera) { cam.position.copy(S.pose.pos); cam.lookAt(S.pose.look); cam.updateMatrixWorld(true); } return render0.apply(this, arguments); };
    let drawn = 0, last = gl.info.render.frame;
    for (let i = 0; i < 300 && drawn < 3; i++) { await f(); if (gl.info.render.frame !== last) { last = gl.info.render.frame; drawn++; } }
    gl.render = render0;
    return { png: document.getElementById('game-gl').toDataURL('image/png'), ans };
  }, { v, tv, date, q });
  const answer = async q => {
    if (!q.views) return { eval: await p.evaluate(s => new Function('g', 'THREE', s)(window.__game, THREE), q.eval || 'return 1') };
    const spec = typeof q.views === 'string' ? JSON.parse(fs.readFileSync(q.views, 'utf8')) : q.views, out = [];
    for (const [t, tv] of Object.entries(spec.times).filter(([k]) => !q.times || q.times.includes(k))) for (const v of spec.views.filter(v => !q.only || q.only.includes(v.name))) {
      const t0 = Date.now(), r = await take(v, typeof tv === 'string' ? { time: tv } : tv, spec.date, q), name = `${v.name}-${t}${q.tag ? `-${q.tag}` : ''}.png`;
      fs.writeFileSync(path.join(outDir, name), Buffer.from(r.png.split(',')[1], 'base64'));
      out.push([name, `${((Date.now() - t0) / 1000).toFixed(0)} s`, r.ans]);
    }
    return { stills: out };
  };
  let queue = Promise.resolve(); // (one request at a time: they share the page)
  http.createServer((req, res) => {
    let body = ''; req.on('data', d => { body += d; }); req.on('end', () => { queue = queue.then(async () => {
      let r; try { const q = JSON.parse(body || '{}'); if (q.quit) { res.end('bye\n'); await b.close(); process.exit(0); } r = await answer(q); } catch (e) { r = { error: String(e).slice(0, 900) }; }
      if (logs.length) { r.logs = logs.slice(0, 8); logs = []; }
      res.end(JSON.stringify(r) + '\n');
    }); });
  }).listen(+(process.env.BENCH || 8899), '127.0.0.1', () => console.log('the bench is up'));
})();
