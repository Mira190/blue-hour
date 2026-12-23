// Every cast member's far copy against their whole figure, in the game, in the tone a player sees them in. A passer-by
// is drawn whole near the camera and as their far copy past the step (people.js crowdRenderer), and the two are one
// person in one tone: the owner's crowd had walkers whose far copy was drawn darker than their whole figure, in the same
// hue, so that a passer-by changed tone as they went away. tools/crowd_colour.js MODE=swap read it for the few walkers
// that happened to stand near the camera, through a box a few centimetres wide on whatever part of them was there;
// this sets every one of them in front of the camera and reads the whole figure.
// The game is held on the walk's first view and its crowd hidden. Each cast member is set down facing the camera, in
// rows at DISTS metres: once whole (people.js person, in the pose its far copy was made in, the first frame of
// Idle_Neutral) and once as its far copy (people.js farFigure: castMaterial, as the crowd draws it), each in one of
// the crowd's changes of clothes (people.js DRESS, a different one for each row), with the weather's patch on both as
// the game gives it (lib.dressNew), and the frame is read back as the screen has it (the grade, the street's light,
// the shadows). At each of HOURS (day, dusk, night) on a dry street, and at dusk on a wet one. A figure is cut in
// bands (the legs, the hips, the chest, the head) and in each the mean colour of the pixels both draw is compared: a
// band whose colour moves by more than LIMIT (sRGB 0..255, as crowd_colour.js reads) fails, and so does a figure
// whose lightness moves by more than LIMIT_Y.
//   python3 -m http.server 8800 --directory web &
//   (FT_WOBBLE=1: every light a little stronger or weaker each frame of the game's: the counterexample's world)
//   xvfb-run -a node tools/far_tone.js [WxH, 390x844] [names,... | all]
//   TIER: the quality tier (a phone's size: low, else high); OUT=dir: each hour's nearest row, three frames (none,
//   whole, far copy), for tools/contact_sheet.py; JSON=file: every figure read
//   STEP=name,...: instead, stills of each going away across the step, whole and as its far copy at each of STEP_DISTS
//   (6,9,12,15,18 m), at day, dusk and night, into OUT
const { chromium } = require('playwright');
const fs = require('fs');
const [,, size = '390x844', which = 'all'] = process.argv;
const LIMIT = +(process.env.LIMIT || 16), LIMIT_Y = +(process.env.LIMIT_Y || 7), OUT = process.env.OUT || '';
const DISTS = (process.env.DISTS || '5,12,25').split(',').map(Number);
const HOURS = (process.env.HOURS || 'day@12:00,dusk@16:50,night@19:30,wet@16:50').split(',').map(s => { const [k, t] = s.split('@'), [h, m] = t.split(':').map(Number); return { k, min: h * 60 + m, wet: k === 'wet' }; });
const BANDS = [['legs', 0.06, 0.42], ['hips', 0.42, 0.58], ['chest', 0.58, 0.8], ['head', 0.8, 0.97]];
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500;
  const ONE_FRAME = true; // (both copies read in one frame, under the one light: below)
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.addInitScript(([t, wobble]) => {
    try { localStorage.setItem('bh-quality', t); localStorage.setItem('bh-player', 'kagami'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ }
    // the frame read back as the screen has it: right after the last draw to the canvas, in the same task
    const R = window.__ft = { want: false, buf: null, w: 0, h: 0, wob: wobble, wf: 1 };
    if (wobble) { let x = 7; const tick = () => { x = (x * 1664525 + 1013904223) >>> 0; R.wf = 0.8 + 0.4 * x / 4294967296; requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
    const iv = setInterval(() => {
      const G = window.__game; if (!G || !G.renderer || G.renderer.__ft) return;
      const r = G.renderer, render = r.render.bind(r); r.__ft = true; clearInterval(iv);
      let due = false;
      r.render = (s, cam) => {
        // (the camera this check sets: the game's own placed where the rows are read from, every draw of it)
        if (R.pose && cam === G.camera) { cam.position.fromArray(R.pose.p); cam.quaternion.fromArray(R.pose.q); cam.updateMatrixWorld(true); }
        // (FT_WOBBLE=1: every light in the scene a little stronger or weaker each frame of the game's, the same for every draw
        // within it: the counterexample's world, whose light moves between two frames as a street's at night does)
        const wob = R.wob && R.wf !== 1 ? [] : null;
        if (wob) s.traverse(o => { if (o.isLight) { wob.push([o, o.intensity]); o.intensity *= R.wf; } });
        render(s, cam);
        if (wob) for (const [o, v] of wob) o.intensity = v;
        if (!R.want || due || r.getRenderTarget() !== null) return;
        due = true;
        queueMicrotask(() => {
          due = false; const gl = r.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
          if (!R.buf || R.buf.length !== W * H * 4) R.buf = new Uint8Array(W * H * 4);
          gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, R.buf); R.w = W; R.h = H; R.want = false;
          if (R.shot) { R.shot = false; R.still = r.domElement.toDataURL('image/jpeg', 0.85); }
        });
      };
    }, 200);
  }, [process.env.TIER || (phone ? 'low' : 'high'), process.env.FT_WOBBLE === '1']);
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  // the walk's first view, the world held and its crowd out of the picture
  const names = await p.evaluate(async which => {
    const g = window.__game;
    g.walkStart({ t: 'blue', w: 'clear' });
    for (let i = 0; i < 40; i++) { g.advance(0.25); if (g.dlg.open) g.dlg.quit(); }
    g.hold(true);
    // the camera: where the walk's first view stands, at a person's eye height, looking along its way and a little down
    const THREE = window.THREE, c = g.camera, f = new THREE.Vector3(); c.getWorldDirection(f); f.y = 0; f.normalize();
    const at = c.position.clone(); at.y = g.nav.terrain(at.x, -at.z) + 1.55;
    const o = new THREE.Object3D(); o.position.copy(at); o.lookAt(at.clone().add(f).add(new THREE.Vector3(0, -0.07, 0)));
    o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)); // (a camera looks down its -z)
    window.__ft.pose = { p: at.toArray(), q: o.quaternion.toArray(), f: f.toArray() };
    const L = g.peopleLib, all = Object.keys(L.far || {});
    const list = which === 'all' ? all : which.split(',').filter(n => all.includes(n));
    await Promise.all(list.map(n => L.require(n)));
    return list;
  }, which);
  if (!names.length) { console.log('FAIL no far copies to compare (crowd_cast.glb)'); process.exit(1); }
  const frame = shot => p.evaluate(async shot => {
    const g = window.__game, R = window.__ft, raf = () => new Promise(r => requestAnimationFrame(r));
    const D = g.crowdDraw();
    D.nearCap = 0;
    g.frame(1e-4); await raf();
    // (the crowd's own walkers out of the picture: their far copies, and whoever is drawn whole)
    g.world.traverse(o => { if (o.isInstancedMesh && o.userData.who) o.visible = false; });
    for (const r of D.active.values()) r.root.visible = false;
    R.want = true; R.shot = shot; await raf(); await raf();
    return { w: R.w, h: R.h };
  }, shot);
  // a row of cast members set down facing the camera, d metres off, each whole and as its far copy (both hidden)
  const place = (batch, d, seed) => p.evaluate(async ([batch, d, seed]) => {
    const g = window.__game, L = g.peopleLib, THREE = window.THREE, cam = g.camera, nav = g.nav;
    for (const o of window.__ftRow || []) if (o.parent) o.parent.remove(o);
    const pose = window.__ft.pose, fwd = new THREE.Vector3().fromArray(pose.f);
    cam.position.fromArray(pose.p); cam.quaternion.fromArray(pose.q); cam.updateMatrixWorld(true);
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x), row = [], figs = [], n = batch.length;
    for (const [j, name] of batch.entries()) {
      const k = (seed + j * 5) % OEPeople.farFigure.dresses();
      const P = cam.position.clone().addScaledVector(fwd, d).addScaledVector(right, (j - (n - 1) / 2) * 1.0);
      P.y = nav.terrain(P.x, -P.z);
      // facing the camera (the copy is in the rig's own frame, its face to +z, as the rig's)
      const yaw = Math.atan2(cam.position.x - P.x, cam.position.z - P.z);
      const rig = OEPeople.person(L, { character: name, scale: 1 });
      const T = L.tpl[name], clips = T.clips || L.clips[T.pack], idle = clips.find(c => c.name === 'Idle_Neutral') || clips.find(c => c.name === 'Idle');
      rig.mixer.stopAllAction(); rig.mixer.clipAction(idle).play(); rig.mixer.setTime(0);
      rig.dress(k);
      rig.root.position.copy(P); rig.root.rotation.set(0, yaw, 0); rig.root.visible = false;
      if (L.dressNew) L.dressNew(rig.root);
      const far = OEPeople.farFigure(L, name, k, { uTime: { value: 0 } });
      far.setMatrixAt(0, new THREE.Matrix4().compose(P, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1)));
      far.castShadow = far.receiveShadow = true; far.visible = false;
      if (L.dressNew) L.dressNew(far);
      g.world.add(rig.root); g.world.add(far); row.push(rig.root, far);
      // where it stands on the screen: its feet, its crown, its middle across
      const top = L.far[name].extras.height_m || 1.7, s0 = P.clone().project(cam), s1 = P.clone().add(new THREE.Vector3(0, top, 0)).project(cam);
      figs.push({ name, k, near: rig.root, far, x: (s0.x + 1) / 2, y0: (s0.y + 1) / 2, y1: (s1.y + 1) / 2 });
    }
    window.__ftRow = row; window.__ftFigs = figs;
    return figs.map(f => ({ name: f.name, k: f.k, x: f.x, y0: f.y0, y1: f.y1 }));
  }, [batch, d, seed]);
  // STEP=name,...: one walker going away across the step instead (the stills to look at): at each of STEP_DISTS, whole
  // and as its far copy, at each hour, the middle of the frame kept (OUT/step-<hour>-<name>-<d>m-<whole|far>.jpg)
  if (process.env.STEP) {
    const SD = (process.env.STEP_DISTS || '6,9,12,15,18').split(',').map(Number), boxes = {};
    fs.mkdirSync(OUT || 'far_step', { recursive: true });
    for (const H of HOURS.filter(H => !H.wet)) {
      await p.evaluate(async H => { const g = window.__game; if (window.OEWeather) OEWeather.U.__wet = null; g.setClock(g.clock.y, g.clock.m, g.clock.d, H.min); for (let i = 0; i < 12; i++) { g.frame(0.25); await new Promise(r => requestAnimationFrame(r)); } }, H);
      for (const name of process.env.STEP.split(',')) for (const d of SD) {
        const [f] = await place([name], d, 4);
        boxes[`${H.k}-${name}-${String(d).padStart(2, '0')}m`] = f; // (where the figure stands in the frame, 0..1 from the bottom left: to crop to)
        for (const which of ['near', 'far']) {
          await p.evaluate(which => { for (const f of window.__ftFigs) { f.near.visible = which === 'near'; f.far.visible = which === 'far'; } }, which);
          await frame(false); await frame(true);
          const still = await p.evaluate(() => window.__ft.still);
          if (still) fs.writeFileSync(`${OUT || 'far_step'}/step-${H.k}-${name}-${String(d).padStart(2, '0')}m-${which === 'near' ? 'whole' : 'far'}.jpg`, Buffer.from(still.split(',')[1], 'base64'));
        }
      }
    }
    fs.writeFileSync(`${OUT || 'far_step'}/boxes.json`, JSON.stringify(boxes));
    await b.close();
    console.log(`stills of ${process.env.STEP} going away across the step in ${OUT || 'far_step'} (${size})`);
    process.exit(errs.length ? 1 : 0);
  }
  const rows = [];
  for (const [hi, H] of HOURS.entries()) {
    await p.evaluate(async H => {
      const g = window.__game, WU = window.OEWeather && OEWeather.U;
      // (a wet street: the weather's wetness held at its full, whatever the weather does each frame)
      if (WU && !WU.__ft) { WU.__ft = true; const u = WU.uOeWet; let v = u.value; Object.defineProperty(u, 'value', { get() { return WU.__wet ?? v; }, set(x) { v = x; } }); }
      if (WU) WU.__wet = H.wet ? 1 : null;
      g.setClock(g.clock.y, g.clock.m, g.clock.d, H.min);
      for (let i = 0; i < 12; i++) { g.frame(0.25); await new Promise(r => requestAnimationFrame(r)); } // (the light and the exposure come round to the hour)
    }, H);
    for (const [di, d] of DISTS.entries()) {
      // the row: as many as stand a metre apart across the middle four fifths of the view
      const per = await p.evaluate(d => { const c = window.__game.camera, hw = d * Math.tan(c.fov * Math.PI / 360) * c.aspect; return Math.max(1, Math.floor(hw * 2 * 0.8 / 1.0)); }, d);
      for (let at = 0; at < names.length; at += per) {
        const batch = names.slice(at, at + per);
        const set = await place(batch, d, hi * 3 + di);
        const show = which => p.evaluate(which => { for (const f of window.__ftFigs) { f.near.visible = which === 'near'; f.far.visible = which === 'far'; } }, which);
        const shot = !!OUT && at === 0 && di === 0;
        // each copy's own pixels: the row alone, drawn flat into a picture of its own with the same camera
        await p.evaluate(() => {
          const g = window.__game, r = g.renderer, R = window.__ft, THREE = window.THREE, gl = r.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
          const rt = R.rt && R.rt.width === W && R.rt.height === H ? R.rt : (R.rt = new THREE.WebGLRenderTarget(W, H));
          const sc = new THREE.Scene(); sc.overrideMaterial = R.flat || (R.flat = new THREE.MeshBasicMaterial({ color: 0xffffff }));
          const was = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), ac = r.autoClear;
          for (const which of ['near', 'far']) {
            const objs = window.__ftFigs.map(f => f[which]), parents = objs.map(o => o.parent);
            for (const o of objs) { o.visible = true; sc.add(o); }
            r.setRenderTarget(rt); r.setClearColor(0x000000, 1); r.autoClear = true; r.clear(); r.render(sc, g.camera);
            const m = new Uint8Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, m);
            R['m' + which] = m;
            objs.forEach((o, k) => { o.visible = false; parents[k].add(o); });
          }
          r.setRenderTarget(was); r.setClearColor(cc, ca); r.autoClear = ac;
        });
        for (const which of ['near', 'far']) {
          await show(which);
          // (twice: the first draw of a new program may come a frame late)
          await frame(false); await frame(shot);
          if (!ONE_FRAME) await p.evaluate(which => { const R = window.__ft; R[which] = R.buf.slice(); }, which);
          if (shot) { const s = await p.evaluate(() => window.__ft.still); if (s) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/${H.k}-${String(d).padStart(2, '0')}m-${which}.jpg`, Buffer.from(s.split(',')[1], 'base64')); } }
        }
        // Both copies read in one frame, under the one light: after the game has drawn (each copy's program compiled above), the
        // whole figures and then the far copies drawn through the game's own post, in one task, nothing of the world moved
        // between. Read each in a frame of its own, as before, they were lit by whatever the frame loop had placed by then (the
        // headlamps it hands to the cars nearest the camera, the night's fill, the exposure), and on the runner one figure's
        // chest at night stood 19 apart, where it stood 8 here on the same commit (train-5 bce0bf7a, run 49301395867)
        if (ONE_FRAME) await p.evaluate(() => {
          const g = window.__game, r = g.renderer, R = window.__ft, gl = r.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
          g.world.traverse(o => { if (o.isInstancedMesh && o.userData.who) o.visible = false; });
          const draw = which => {
            for (const f of window.__ftFigs) { f.near.visible = which === 'near'; f.far.visible = which === 'far'; }
            if (g.atmos && g.atmos.composer) g.atmos.composer.render(); else r.render(g.Wd.scene || g.world, g.camera);
            const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b;
          };
          R.near = draw('near'); R.far = draw('far'); R.w = W; R.h = H;
        });
        // (read in the page: each figure's bands, from the three frames)
        const got = await p.evaluate(([set, BANDS]) => {
          const R = window.__ft, bufs = { near: R.near, far: R.far }, W = R.w, Hh = R.h, out = [];
          // (inside both copies by a pixel all round: an edge is a mix of the figure and the street behind)
          const inside = (m, i) => m[i] > 128 && m[i - 4] > 128 && m[i + 4] > 128 && m[i - W * 4] > 128 && m[i + W * 4] > 128;
          const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = v => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
          const half = set.length > 1 ? Math.abs(set[1].x - set[0].x) / 2 : 0.5;
          for (const f of set) {
          const x0 = Math.max(0, Math.floor((f.x - half) * W)), x1 = Math.min(W, Math.ceil((f.x + half) * W)), tall = (f.y1 - f.y0) * Hh;
          const bands = [], all = [[0, 0, 0], [0, 0, 0], 0];
          for (const [band, lo, hi2] of BANDS) {
            const ya = Math.max(0, Math.floor(f.y0 * Hh + lo * tall)), yb = Math.min(Hh, Math.ceil(f.y0 * Hh + hi2 * tall));
            const A = [0, 0, 0], B = [0, 0, 0]; let n = 0;
            for (let y = ya; y < yb; y++) for (let x = x0; x < x1; x++) {
              const i = (y * W + x) * 4, an = bufs.near, af = bufs.far;
              if (y < 1 || y >= Hh - 1 || x < 1 || x >= W - 1 || !inside(R.mnear, i) || !inside(R.mfar, i)) continue; // (a pixel both copies cover)
              n++; for (let c = 0; c < 3; c++) { A[c] += lin(an[i + c] / 255); B[c] += lin(af[i + c] / 255); }
            }
            for (let c = 0; c < 3; c++) { all[0][c] += A[c]; all[1][c] += B[c]; }
            all[2] += n;
            bands.push({ band, n, near: A.map(v => Math.round(srgb(v / Math.max(n, 1)))), far: B.map(v => Math.round(srgb(v / Math.max(n, 1)))) });
          }
          const Y = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
          const wn = all[0].map(v => srgb(v / Math.max(all[2], 1))), wf = all[1].map(v => srgb(v / Math.max(all[2], 1)));
          out.push({ name: f.name, k: f.k, px: Math.round(tall), n: all[2], dY: +(Y(wf) - Y(wn)).toFixed(1), whole: [wn.map(Math.round), wf.map(Math.round)], bands });
          }
          return out;
        }, [set, BANDS]);
        for (const r of got) rows.push(Object.assign({ hour: H.k, d }, r));
      }
    }
  }
  await p.evaluate(() => { for (const o of window.__ftRow || []) if (o.parent) o.parent.remove(o); });
  await b.close();
  // the judge, each figure: its worst band and its lightness; then each cast member over every hour and distance
  const dist = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]);
  let fails = 0;
  for (const r of rows) {
    r.worst = r.bands.filter(x => x.n > Math.max(30, r.px * 0.5)).map(x => ({ ...x, j: Math.round(dist(x.near, x.far)) })).sort((a, c) => c.j - a.j);
    r.thin = r.n < r.px * 2; // (hardly any of it seen: something stood in front)
    r.fail = !r.thin && (r.worst.some(x => x.j > LIMIT) || Math.abs(r.dY) > LIMIT_Y);
    if (r.fail) fails++;
  }
  for (const name of names) {
    const S = rows.filter(r => r.name === name && !r.thin), nf = S.filter(r => r.fail);
    const dYs = S.map(r => r.dY).sort((a, c) => a - c), bw = S.filter(r => r.worst[0]).sort((a, c) => c.worst[0].j - a.worst[0].j)[0];
    console.log(`${nf.length ? 'FAIL' : 'ok  '} ${name.padEnd(32)} ${S.length} figures (${nf.length} over): lightness far - whole ${dYs[0]} to ${dYs[dYs.length - 1]} (median ${dYs[dYs.length >> 1]})` +
      `; worst band ${bw ? `${bw.worst[0].band} ${bw.worst[0].j} (${bw.hour}, ${bw.d} m, clothes ${bw.k}: whole ${bw.worst[0].near}, far ${bw.worst[0].far})` : '-'}`);
    for (const r of nf.slice(0, 3)) console.log(`       ${r.hour} ${r.d} m clothes ${r.k}: lightness ${r.dY}; ${r.worst.filter(x => x.j > LIMIT).map(x => `${x.band} ${x.j}: whole ${x.near}, far ${x.far}`).join('; ')}`);
  }
  const byHour = {};
  for (const r of rows.filter(r => !r.thin)) (byHour[r.hour] = byHour[r.hour] || []).push(r.dY);
  console.log(`lightness far - whole by hour: ${Object.entries(byHour).map(([k, v]) => { v.sort((a, c) => a - c); return `${k} median ${v[v.length >> 1]}, ${v[0]} to ${v[v.length - 1]}`; }).join('; ')}`);
  const thin = rows.filter(r => r.thin).length;
  if (process.env.JSON) fs.writeFileSync(process.env.JSON, JSON.stringify(rows));
  for (const e of errs) { console.log(`FAIL pageerror: ${e}`); fails++; }
  if (rows.length - thin < names.length * HOURS.length) { console.log(`FAIL only ${rows.length - thin} of ${rows.length} figures were seen whole enough to read`); fails++; }
  console.log(fails ? `FAIL ${fails} figures (${size}): a far copy in another tone from its whole figure` : `ok: ${rows.length - thin} figures (${size}), every far copy within ${LIMIT} of its whole figure in each band and ${LIMIT_Y} in lightness${thin ? ` (${thin} hidden behind something, not read)` : ''}`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log(`FAIL ${e.stack || e}`); process.exit(1); });
