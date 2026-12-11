// Stills of a city's game from free cameras, with the world running: the crowd walks, the signals
// change, the screens play. For the look of a place (docs/LOOK.md): each view at each hour, as the
// player would see it from that spot, through the game's own post stack and tier.
//   cd web && python3 -m http.server 8800 &
//   xvfb-run -a node tools/scramble_shot.js shibuya tools/views/shibuya-scramble.json out_dir [WxH]
// views.json: {"times": {"day": "13:00", "dusk": "sunset+15", "night": "21:00", "rain": {"time": "21:00", "weather": "rain"}},
//              "views": [{"name": "hachiko", "eye": [x, y, dz], "look": [x, y, dz], "fov": 50}, ...]}
// dz is metres over the ground there; "people": [x, y] (with crowd_r, crowd_n) stages the crowd round a point, as a film shot does;
// "figures": [{"character", "at": [x, y], "face": [x, y]}] stands those people there. "date": [month, day]; TIER=high|medium|low (default high); DPR=2 a dense (Retina) display;
// ONLY=name,name and TIMES=day,night pick some; SETTLE=seconds the world runs before each still (6); SCREEN_T=seconds the screens' programmes held.
// EVAL=js runs in the page before each still (g: the game), its result printed.
// QUERY=&a=b is added to the page's address (a switch set beside itself off: &batch=off; the pictures in blocks on a software renderer, &tex=bc7 beside &tex=raw).
// PROBE=fx,fy;fx,fy lists what a ray through those points of the frame meets (a still that looks wrong: what is it?).
// Prints the frame time the page measured for each still (ms, median of FRAMES (9) frames on this renderer).
const { chromium } = require('playwright');
const { startPlay } = require('./start_play');
const fs = require('fs');
const path = require('path');
const { pinClock } = require('./pin_clock.js');
const [,, city = 'shibuya', viewsFile, outDir = '.', size = '1440x900'] = process.argv;
const spec = JSON.parse(fs.readFileSync(viewsFile, 'utf8'));
const only = process.env.ONLY ? process.env.ONLY.split(',') : null, onlyT = process.env.TIMES ? process.env.TIMES.split(',') : null;
let eyesInside = 0; // (stills taken from inside a building: below)
(async () => {
  const [w, h] = size.split('x').map(Number);
  const b = await chromium.launch(process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const mobile = w < 600;
  const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: +process.env.DPR || (mobile ? 2 : 1) });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  await p.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, opts) {
      return get.call(this, type, /webgl/.test(type) ? Object.assign({}, opts, { preserveDrawingBuffer: true }) : opts);
    };
  });
  if (pinClock) await pinClock(p, city);
  const logs = [];
  p.on('console', m => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
  p.on('pageerror', e => logs.push(`pageerror: ${String(e).slice(0, 300)}`));
  p.on('console', m => { if (m.text().startsWith('SHOT')) console.log(m.text()); }); // (the page's word on a still: SHOT ...)
  fs.mkdirSync(outDir, { recursive: true });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1${process.env.QUERY || ''}#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 600000 });
  await startPlay(p); // (the title card up, Play pressed and the game started: tools/start_play.js, #423)
  await p.waitForTimeout(1500);
  // SCREEN_T=seconds: the screens' programmes held at that point of their clock (world.js SCREEN.t, the wall's time
  // otherwise), so that two runs, before and after a change, show the same pictures and throw the same light (issue 191)
  if (process.env.SCREEN_T) await p.evaluate(t => { const c = window.__game.Wd.screens.clock.t; Object.defineProperty(c, 'value', { get: () => t, set() {}, configurable: true }); }, +process.env.SCREEN_T);
  await p.evaluate(() => {
    const g = window.__game;
    for (const id of ['g-title', 'g-menu', 'g-bigmap', 'g-pass']) { const el = document.getElementById(id); if (el) el.hidden = true; }
    if (g.cine.active) g.cine.skip();
    if (g.settleArrival) try { g.settleArrival(); } catch (e) { /* no arrival */ }
    if (g.arriving) for (let i = 0; i < 80 && g.arriving() && g.cine.active; i++) g.advance(0.1); // (the settle run to its end: stopped half way, the game stays arriving)
    g.clock.frozen = true;
    document.body.classList.add('shot');
    const st = document.createElement('style');
    st.textContent = '#g-hud, .g-hud, #g-toast, #g-caption, .tour, #g-onboard, #g-tour, #g-area { display: none !important; }';
    document.head.appendChild(st);
    window.__shot = { pose: { pos: new THREE.Vector3(), look: new THREE.Vector3() }, fov: 50 };
    const cam = g.camera, upm = cam.updateProjectionMatrix.bind(cam);
    cam.updateProjectionMatrix = () => { cam.fov = window.__shot.fov; upm(); };
  });
  const views = spec.views.filter(v => !only || only.includes(v.name));
  const times = Object.entries(spec.times).filter(([k]) => !onlyT || onlyT.includes(k));
  const settle = +(process.env.SETTLE || 6);
  for (const [tname, tv0] of times) {
    const tv = typeof tv0 === 'string' ? { time: tv0 } : tv0;
    for (const v of views) {
      const ms = await p.evaluate(async ({ v, tv, date, settle, nf, evalJs }) => {
        const g = window.__game, c = g.clock, m = date ? date[0] : c.m, d = date ? date[1] : c.d;
        g.setClock(c.y, m, d, c.min);
        const rel = /^(sunrise|sunset)([+-]\d+)?$/.exec(tv.time || '');
        let min = 12 * 60;
        if (rel && g.dayLimits) min = Math.round(g.dayLimits()[rel[1]] + (+rel[2] || 0));
        else if (tv.time) { const [hh, mm] = tv.time.split(':').map(Number); min = hh * 60 + mm; }
        g.setClock(c.y, m, d, min);
        // the weather (game/weather.js: "clear", "overcast", "drizzle", "rain"), at once rather than coming on;
        // without one, the wet street alone (mirror.js)
        if (g.weather && g.weather.set) g.weather.set(tv.weather || 'clear', { now: true });
        else if (g.mirror) g.mirror.wet = tv.weather === 'rain' ? 1 : 0;
        // "figures": [{"character": "R_...", "at": [x, y], "face": [x, y]}] stands those people there (the story's own
        // figure: the person as the story draws them), once a run; the first view that asks waits for their models
        let figWait = 0;
        for (const fg of v.figures || []) {
          const k = `${fg.character}@${fg.at}`, F = window.__shotFigs || (window.__shotFigs = {});
          if (F[k]) continue;
          F[k] = g.storyFigure({ alive: true, character: fg.character, name: `shot ${k}` }, [fg.at[0], fg.at[1]]);
          if (fg.face && F[k].face) F[k].face(fg.face[0], fg.face[1]);
          figWait = 1;
        }
        // (their own model comes after them, half a minute on a session's machine: until then a stand-in stands there)
        if (figWait) { const t0 = performance.now(); while (performance.now() - t0 < 120000 && Object.values(window.__shotFigs).some(f => !f.rig || f.rig.character !== f.character)) await new Promise(r => setTimeout(r, 250)); }
        // (a view's "floor": the height of the deck it stands on, where that is not the ground under it)
        const gz = (x, y) => { if (v.floor != null) return v.floor; const f = g.nav.floorAt(x, y, g.nav.terrain(x, y) + 0.5); return f ? f.z : Math.max(0, g.nav.terrain(x, y)); };
        const W = (x, y, z) => new THREE.Vector3(x, z, -y);
        const S = window.__shot;
        S.pose.pos.copy(W(v.eye[0], v.eye[1], gz(v.eye[0], v.eye[1]) + v.eye[2]));
        S.pose.look.copy(W(v.look[0], v.look[1], gz(v.look[0], v.look[1]) + v.look[2]));
        S.fov = v.fov || 50;
        // the player stands by the camera, out of the frame, so the crowd and the traffic are round it
        g.player.x = v.eye[0]; g.player.y = v.eye[1]; g.player.z = gz(v.eye[0], v.eye[1]);
        if (g.player.rig) g.player.rig.root.visible = false;
        // (an arrival begun after the start, when a hero level came in: settled, or the free camera counted as the
        // arrival's and drew its depth of field focused on the player, every street still soft)
        // (its crane stopped by the free camera before it ended leaves the game arriving for good: run it to its end)
        if (g.arriving && g.arriving() && g.cine.active && g.cine.label === 'crane') { try { g.settleArrival(); } catch (e) { /* no arrival */ } for (let i = 0; i < 80 && g.arriving() && g.cine.active; i++) g.advance(0.1); }
        g.cine.stop();
        g.cine.play(() => S.pose, 1e9, { label: 'film' });
        // (the camera cut to the view at once: the film eases toward a pose a step a frame, and a phone's few slow frames
        // had not brought it there by the first still, which showed the walk's start, 5 m off and looking elsewhere)
        g.camera.position.copy(S.pose.pos); g.camera.lookAt(S.pose.look); g.camera.updateMatrixWorld(true);
        // "people": [x, y] puts the crowd on the footways round that point, as the films do
        // (tools/film/director.js), crowd_n of them within crowd_r m, none within 6 m of the camera
        if (v.people) {
          if (g.crowdAuto) g.crowdAuto(false);
          const C = g.crowd, net = g.footNet, cand = net.near(v.people[0], v.people[1], 0, v.crowd_r || 90), tmp = {};
          let seed = 99;
          const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
          C.active = Math.min(C.P.length, v.crowd_n || C.P.length);
          for (const p of C.P.slice(0, C.active)) {
            if (p.seat) { p.seat.by = -1; p.seat = null; }
            p.state = 'walk'; p.mode = 'ground'; p.lat = null; p.pause = 0; p.dodge = 0;
            for (let k = 0; k < 12; k++) {
              p.line = cand[Math.floor(rnd() * cand.length)]; p.s = rnd() * net.L[p.line].len; net.at(p.line, p.s, tmp);
              if (Math.hypot(tmp.x - v.eye[0], tmp.y - v.eye[1]) >= 6) break;
            }
            p.dir = rnd() < 0.5 ? 1 : -1; p.x = tmp.x; p.y = tmp.y; p.z = tmp.z;
          }
        }
        g.advance(settle);
        for (const f of Object.values(window.__shotFigs || {})) for (let i = 0; i < 20; i++) f.animate(0.05); // (posed: the story's loop, which poses them, does not run on a walk)
        // EVAL=js: run in the page before each still, with g the game (an experiment: a light switched off, a uniform set)
        if (evalJs) window.__evalOut = JSON.stringify(new Function('g', 'THREE', evalJs)(g, THREE));
        // a hero level near the camera (game/hero.js) loaded and shown before the still: frames until none is loading
        // (until none has been loading for 30 frames: a level is fetched when the frame's update finds it in reach, and on a
        // phone that came after the 4 frames this waited, so a phone run's first still at the Ginza station had no station)
        if (g.hero && g.hero()) for (let i = 0, quiet = 0; i < 1200 && quiet < 30; i++) { await new Promise(r => requestAnimationFrame(r)); quiet = g.hero().state().some(h => h.state === 'loading') ? 0 : quiet + 1; }
        if (g.hero && g.hero()) { const st = g.hero().state().filter(h => h.state === 'loading' || (h.state === 'ready' && !h.shown)); if (st.length) console.log(`SHOT levels not drawn at the still: ${st.map(h => `${h.id} ${h.state}${h.shown ? '' : ' hidden'}`).join(', ')}`); }
        g.Wd.fitShadow(S.pose.look, 300);
        // the frame time on this renderer: the median of nf real frames
        const ts = [];
        for (let i = 0; i < nf + 1; i++) ts.push(await new Promise(r => requestAnimationFrame(r)));
        const dts = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
        return dts[Math.floor(nf / 2)];
      }, { v, tv, date: spec.date, settle, nf: +(process.env.FRAMES || 9), evalJs: process.env.EVAL || '' });
      // (the still is what the renderer last drew: wait for two frames drawn with the camera at the view's pose. Two animation
      // frames had been waited, and a phone's page that drew nothing in them, holding its draws while a level came in, gave
      // the frame it drew before the view was set: a phone run's first still showed the street the walk began on, December 2026)
      const png = await p.evaluate(async () => {
        const g = window.__game, gl = g.renderer, S = window.__shot, f = () => new Promise(r => requestAnimationFrame(r));
        // (and every draw through the game's camera made from the view, its place and its direction: the film eases the
        // camera's direction as well as its place, and a phone's first still after a long EVAL faced elsewhere, the street
        // beside the Ginza station and not the station, though its place was right)
        const render0 = gl.render;
        gl.render = function (scene, cam) { if (cam === g.camera) { cam.position.copy(S.pose.pos); cam.lookAt(S.pose.look); cam.updateMatrixWorld(true); } return render0.apply(this, arguments); };
        let drawn = 0, last = gl.info.render.frame;
        for (let i = 0; i < 900 && drawn < 2; i++) {
          await f();
          if (g.camera.position.distanceTo(S.pose.pos) >= 0.05) { g.camera.position.copy(S.pose.pos); g.camera.lookAt(S.pose.look); } // (held at the view, see above)
          if (gl.info.render.frame !== last) { last = gl.info.render.frame; if (g.camera.position.distanceTo(S.pose.pos) < 0.05) drawn++; }
        }
        if (drawn < 2) console.log(`SHOT camera never drawn at the pose (${drawn} frames drawn there; camera ${g.camera.position.toArray().map(v => v.toFixed(1))}, pose ${S.pose.pos.toArray().map(v => v.toFixed(1))})`);
        const url = document.getElementById('game-gl').toDataURL('image/png');
        gl.render = render0;
        return url;
      });
      // PROBE=0.5,0.6;0.7,0.5: what stands along the ray through those points of the frame (fractions from the top
      // left), nearest first: each mesh's name, its material, colour, opacity, glow and share of the sky mirrored
      if (process.env.PROBE) {
        const hits = await p.evaluate(pts => {
          const g = window.__game, rc = new THREE.Raycaster(), out = [];
          for (const [fx, fy] of pts) {
            rc.setFromCamera(new THREE.Vector2(fx * 2 - 1, 1 - fy * 2), g.camera);
            const seen = [];
            // (a mesh whose positions were let go once uploaded has nothing to cast against: left out, or the ray throws)
            const cast = [], shed = []; g.Wd.world.traverse(o => { const a = o.geometry && o.geometry.attributes && o.geometry.attributes.position; if (o.isMesh && a && a.array) cast.push(o); else if (o.isMesh && o.geometry && o.geometry.boundingBox) shed.push(o); });
            // (those let go are named by their bounds, the box the ray enters: a phone's map cells and levels)
            for (const o of shed) { let vis = true; for (let q = o; q; q = q.parent) vis = vis && q.visible; if (!vis) continue; const bx = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld), at = rc.ray.intersectBox(bx, new THREE.Vector3()); if (at && at.distanceTo(rc.ray.origin) < 200) { const m = Array.isArray(o.material) ? o.material[0] : o.material; seen.push(`box ${at.distanceTo(rc.ray.origin).toFixed(1)} m  ${o.name || o.parent && o.parent.name || o.type} / ${m && m.name || '?'} #${m && m.color ? m.color.getHexString() : ''} size ${bx.getSize(new THREE.Vector3()).toArray().map(v => v.toFixed(1)).join('x')} at ${fx},${fy}`); } }
            for (const h of rc.intersectObjects(cast, false)) {
              if (!h.object.visible || seen.length >= 6) continue;
              const m = Array.isArray(h.object.material) ? h.object.material[(h.face && h.face.materialIndex) || 0] : h.object.material;
              let vis = true; for (let o = h.object; o; o = o.parent) vis = vis && o.visible;
              if (!vis) continue;
              let who = h.object.name; for (let o = h.object.parent; !who && o; o = o.parent) if (o.name) who = `${h.object.type} in ${o.name}`;
              seen.push(`${h.distance.toFixed(1)} m  ${who || h.object.type} / ${m && m.name || '?'}  #${m && m.color ? m.color.getHexString() : ''} op ${m && m.transparent ? m.opacity : 1}`
                + ` glow ${m && m.emissiveIntensity != null ? (+m.emissiveIntensity).toFixed(2) : '-'} sky ${m && m.envMapIntensity != null ? m.envMapIntensity : '-'} rough ${m && m.roughness} metal ${m && m.metalness}`);
            }
            out.push(`  at ${fx},${fy}:\n    ` + seen.join('\n    '));
          }
          return out.join('\n');
        }, process.env.PROBE.split(';').map(q => q.split(',').map(Number)));
        console.log(`${v.name}-${tname} probe\n${hits}`);
      }
      if (process.env.EVAL) console.log(`${v.name}-${tname} eval: ${await p.evaluate(() => window.__evalOut)}`);
      // An eye placed by hand inside a building shows its walls and roof from within, as long flat untextured slabs across
      // the frame with nothing to say why (a view by the Yamanote viaduct stood inside a 5.8 m building, and its roof from
      // beneath was chased by two sessions as a missing material, December 2026, docs/RAIL.md). Each still whose eye stands
      // inside a solid of the collision world says so; a view meant to be inside one (a room the game's solids hold) says
      // "inside": true. The run ends with exit 3 when any did.
      if (!v.inside) {
        const inside = await p.evaluate(() => { const g = window.__game, c = g.camera.position; try { return !!g.nav.col.overlap(c.x, -c.z, 0.15, c.y - 0.1, c.y + 0.1); } catch (e) { return false; } });
        if (inside) { console.log(`EYE INSIDE ${v.name}-${tname}: its eye ${JSON.stringify(v.eye)} stands inside a building's solid: the still shows that building from within`); eyesInside++; }
      }
      const name = `${v.name}-${tname}`;
      fs.writeFileSync(path.join(outDir, `${name}.png`), Buffer.from(png.split(',')[1], 'base64'));
      console.log(`${name}\t${ms.toFixed(1)} ms`);
    }
  }
  if (logs.length) console.log(logs.slice(0, 20).join('\n'));
  await b.close();
  if (eyesInside) { console.log(`${eyesInside} still(s) taken from inside a building: move the eye out, or mark the view "inside": true`); process.exitCode = 3; }
})();
