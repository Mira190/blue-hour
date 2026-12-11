// The field notebook's finds, every one visited on the walk as a player would (web/game/finds.js, findkit.js;
// docs/FINDS.md "Checks"). Sets out on the walk from the title and, for each thing of game.finds, stands where its
// `stand` is (at its hour: the cat by day, then by night), and fails if:
//   - it is not made when you stand there, or made out of its hour;
//   - floating or buried: what it stands or lies on is not drawn where it is. Asked of the drawn meshes, never the
//     walking grid (AGENTS.md "The walking grid is not the picture"): a ray down at its feet or its footprint's corners
//     (a lid, paint: the drawn ground within 12 mm of its underside; a thing standing: within 30 mm), a ray into the face
//     a plate or a sticker is on (within 20 mm of it), a ray into the post a sticker is round. Where the city's buildings
//     keep no vertices to ray (the page lets them go once drawn), the face is the building's footprint, as the city
//     draws it: a point a few centimetres in front of the thing is outside every building, one behind it inside;
//   - unreachable on foot: its stand is not on the walking grid, is further from it than its reach `see`, or no walk
//     on the grid (8-way steps of 0.8 m, each a place a walker stands, with room, no step over 0.45 m) joins the stand
//     to the walk's start;
//   - not noticeable: with the chase camera turned to it from the stand (the hand's yaw, the pitches a hand reaches),
//     the game's own frames do not notice it within three seconds: nothing written in the notebook, no chime's slip; or
//     noticed, and a ray from the lens to it meets something drawn first (inside a shopfront, behind a sign);
//   - one thing is photographed instead (photo mode's shot): its page does not take the photograph;
//   - the notebook (J; on a phone the corner's button) does not open with a page for each thing noticed, the count,
//     a page's name, photograph or sketch, note and when; Esc does not close it; the browser does not keep them
//     (localStorage bh-notebook, v 1);
//   - the page reports an error.
// STILLS=1: a still of each find as it was noticed, in out/. ONLY=id,id: those finds alone. HOUR=blue|night|live: the
// walk's hour (blue); a find of the day or the night is visited at its own hour whatever it is. CLOCK=minutes: every
// visit at that minute (stills at day, dusk and night: tools/finds_shots.sh), a thing of the other hour left out.
// HERO=off: the hero levels held back, the city's own ground drawn where they would be (a thing on the ground on it).
//   xvfb-run -a node tools/finds_play.js [out] [WxH]
const { chromium } = require('playwright');
const fs = require('fs');
const { keepArrays } = require('./keep_arrays');
const [,, out = '/tmp/finds-play', size = '1440x900'] = process.argv;
const [VW, VH] = size.split('x').map(Number);
const phone = VW < 600;
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const errors = [];
const fail = m => { errors.push(m); console.log('FAIL', m); };
const ok = m => console.log('ok  ', m);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const ctx = await b.newContext(phone ? { viewport: { width: VW, height: VH }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: VW, height: VH } });
  if (phone) await keepArrays(ctx); // (what a phone draws read under each thing, not passed as unreadable: tools/keep_arrays.js)
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-quality', t); if (!sessionStorage.getItem('fp-once')) { sessionStorage.setItem('fp-once', '1'); localStorage.removeItem('bh-notebook'); } } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  const p = await ctx.newPage();
  p.on('pageerror', e => fail('page error: ' + String(e).slice(0, 300)));
  p.on('console', m => { if (m.type() === 'error' || /finds?\b|notebook/i.test(m.text())) console.log('console:', m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&lang=${process.env.LANG_ || 'en'}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(h => window.__game.walkStart({ t: h, w: 'clear' }), process.env.HOUR || 'blue');
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(3000);
  const G = (fn, a) => p.evaluate(fn, a);
  if (phone) await G(() => { window.__finds_phone = true; });
  // HERO=off: the hero levels held back, as a phone shows the street in the seconds before its level has come and as any
  // page does before it is near one (tools/feet_check.js): what is on the ground is on the city's own ground then
  // (each thing measured once the hero level round it is drawn, as whoever stands there sees it: a desktop's level comes
  // later than a phone's, and the desktop's play measured Dogenzaka's covers and the Ginza line's stand on the city's own
  // ground, 4 to 6 cm under the level's, while a phone's measured them on the level's. Not with HERO=off)
  await G(off => { window.__heroCome = async (x, y) => { const g = window.__game, H = g.hero && g.hero(); if (!H || off) return; const w0 = Date.now(); for (;;) { const at = H.levels.filter(L => L.h.at && Math.hypot(x - L.h.at[0], y - L.h.at[1]) < L.h.r); if (!at.length || at.every(L => L.state === 'ready' && L.h.shown) || Date.now() - w0 > 180000) return; g.frame(0.05); g.marks.frame(); g.finds.update(0.05); await new Promise(r => setTimeout(r, 30)); } }; }, process.env.HERO === 'off');
  if (process.env.HERO === 'off') await G(() => { const g = window.__game, H = g.hero && g.hero(); if (!H) return; const hold = () => H.levels.forEach(L => { if (L.root) L.root.visible = false; L.h.shown = false; for (const n of L.h.hide || []) { const o = g.Wd.world.getObjectByName(n); if (o) o.visible = true; } }); hold(); H.update = hold; }); // (held each frame: a level that comes in later is held too)
  const quiet = () => G(() => { const g = window.__game; if (g.dlg.open && g.dlg.quit) g.dlg.quit(); if (g.cine.active) g.cine.skip(); });

  const list = await G(() => window.__game.finds ? window.__game.finds.list() : null);
  if (!list) { fail('no notebook: window.__game.finds is missing'); await b.close(); process.exit(1); }
  const start = await G(() => { const s = window.__game.G ? window.__game.G.start : null; return s ? s.at : null; }) || [376.9, -1013.1];
  // the hour each is visited at: those of no hour at the walk's, then the day's, then the night's
  // (a hidden place's page is the place itself, noted by standing in it: secrets.js, held by tools/secrets_play.js)
  const todo = list.filter(f => f.kind !== 'place' && (!ONLY || ONLY.includes(f.id))).sort((a, b) => ['', 'day', 'night'].indexOf(a.hour || '') - ['', 'day', 'night'].indexOf(b.hour || ''));
  const PHOTO = todo.find(f => f.id === 'sewer23') ? 'sewer23' : null;
  const reachOf = (f, start) => G(([f, start]) => {
      const g = window.__game, nav = g.nav, a = f.at || f.post;
      const st = nav.stand(f.stand[0], f.stand[1], nav.terrain(f.stand[0], f.stand[1]) + 1, { rMax: 0.6 });
      if (!st) return { why: 'the stand is not a place a walker stands' };
      const dz = (f.at ? f.at[2] : f.z) - st.z, d = Math.hypot(a[0] - st.x, a[1] - st.y, dz);
      if (d > (f.see || 5)) return { why: `the stand is ${d.toFixed(1)} m from it, its reach ${f.see}` };
      // a walk on the grid from the stand to the start (A*: 8-way steps of 0.8 m)
      const S = 0.8, key = (i, j) => `${i},${j}`, gx = start[0], gy = start[1], open = [[0, 0, 0, st.z]], best = new Map([[key(0, 0), 0]]);
      const h = (i, j) => Math.hypot(st.x + i * S - gx, st.y + j * S - gy);
      let n = 0;
      while (open.length && n < 160000) {
        let bi = 0; for (let k = 1; k < open.length; k++) if (open[k][2] < open[bi][2]) bi = k;
        const [i, j, , z] = open.splice(bi, 1)[0]; n++;
        const x = st.x + i * S, y = st.y + j * S;
        if (Math.hypot(x - gx, y - gy) < 2) return { ok: true, steps: n, d: +d.toFixed(2) };
        const c0 = best.get(key(i, j));
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const ni = i + di, nj = j + dj, k = key(ni, nj), w = nav.walk(st.x + ni * S, st.y + nj * S, z, true);
          if (!w.ok || Math.abs(w.z - z) > 0.45 || !nav.room(st.x + ni * S, st.y + nj * S, w.z, 0.2)) continue;
          const c = c0 + S * Math.hypot(di, dj);
          if (best.has(k) && best.get(k) <= c) continue;
          best.set(k, c); open.push([ni, nj, c + h(ni, nj), w.z]);
        }
      }
      return { why: open.length ? `no way found in ${n} steps` : `no way: the walk from its stand ends after ${n} steps` };
    }, [f, start]);
  let hourNow = '';
  // (CLOCK=minutes: the whole visit at that minute of the evening, for stills; a thing of another hour is left out)
  const CLOCK = process.env.CLOCK ? +process.env.CLOCK : null;
  const skipped = new Set();
  if (CLOCK != null) { await G(m => { const g = window.__game; g.setClock(g.clock.y, g.clock.m, g.clock.d, m); for (let i = 0; i < 4; i++) g.frame(0.05); }, CLOCK); hourNow = 'fixed'; }
  for (const f of todo) {
    if (CLOCK != null && f.hour && !(await G(id => window.__game.finds.ofHour(id), f.id))) { console.log(`(${f.id}: of the ${f.hour}, left out at this hour)`); skipped.add(f.id); continue; }
    if (CLOCK == null && (f.hour || '') !== hourNow && f.hour) {
      hourNow = f.hour;
      await G(h => { const g = window.__game; g.setClock(g.clock.y, g.clock.m, g.clock.d, h === 'day' ? 12 * 60 : 22 * 60 + 30); }, f.hour);
      await G(() => { for (let i = 0; i < 4; i++) window.__game.frame(0.05); });
    }
    await quiet();
    // ---- stand where its stand is, facing it, and wait for it to be made (and the hero level's fine parts round it)
    const made = await G(async f => {
      const g = window.__game, a = f.at || f.post;
      g.spawn(f.stand.slice(0, 2), undefined, a.slice(0, 2));
      let L = null;
      for (let i = 0, w0 = Date.now(); i < 160 || (L && !L.ready && Date.now() - w0 < 60000); i++) { g.frame(0.05); g.marks.frame(); g.finds.update(0.05); await new Promise(r => setTimeout(r, 30)); L = g.finds.live().find(q => q.id === f.id); if (L && L.ready && i > 40) break; } await window.__heroCome(a[0], a[1]); // (made, then shown once warmed through the page's queue: waited on by the wall's clock)
      return L ? { at: L.at } : null;
    }, f);
    if (!made) { fail(`${f.id}: not made at its stand ${JSON.stringify(f.stand)}`); continue; }

    // ---- floating or buried: against the drawn meshes, the thing's own left out
    const touch = await G(f => {
      const g = window.__game, THREE = window.THREE, rc = new THREE.Raycaster(), D2R = Math.PI / 180;
      const L = g.finds.live().find(q => q.id === f.id), own = new Set(); L.group.traverse(o => own.add(o));
      // (the drawn meshes that keep their vertices, and the boxes of those that let them go once drawn, as a phone does:
      // a ray through one of those cannot be read, tools/drawn_seat.js)
      const meshes = [], gone = [];
      g.world.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || own.has(q) || !q.geometry || !q.geometry.attributes.position) return; for (let o = q; o; o = o.parent) if (!o.visible) return; const m = [].concat(q.material)[0]; if (m && m.transparent && !m.depthWrite) return; if (q.geometry.attributes.position.array) meshes.push(q); else if (q.geometry.boundingBox) gone.push(new THREE.Box3().copy(q.geometry.boundingBox).applyMatrix4(q.matrixWorld)); });
      const blind = (h) => { const p = new THREE.Vector3(); return gone.some(bx => rc.ray.intersectBox(bx, p) && p.distanceTo(rc.ray.origin) < (h ? h.distance : rc.far)); };
      const W = (x, y, z) => new THREE.Vector3(x, z, -y);
      const down = (x, y, z) => { rc.set(W(x, y, z + 0.5), new THREE.Vector3(0, -1, 0)); rc.far = 1.5; const h = rc.intersectObjects(meshes, false)[0]; if (blind(h)) return 'blind'; if (h && r.met.length < 3) { const nm = []; for (let o = h.object; o && o !== g.world && nm.length < 3; o = o.parent) if (o.name) nm.push(o.name); r.met.push(`${nm.join('<') || h.object.type}@${h.point.y.toFixed(3)}`); } if (h && !GM.has([].concat(h.object.material)[0])) r.offTiles = true; return h ? +(z - h.point.y).toFixed(4) : null; }; // (+: the thing over what is drawn under it; -: under it; r.met: what the first rays met, named in a failure)
      const along = (x, y, z, dx, dy, far = 0.6) => { rc.set(W(x, y, z), new THREE.Vector3(dx, 0, -dy).normalize()); rc.far = far; const h = rc.intersectObjects(meshes, false)[0]; if (h && blind(h)) return 'blind'; return h ? +h.distance.toFixed(4) : null; };
      const r = { gaps: [], how: '', met: [], offTiles: false }, GM = new Set(((g.Wd && g.Wd.groundMeshes) || []).map(m => m.material)); // (offTiles: met something not the city's ground tiles)
      if (f.place === 'ground' || f.place === 'stand') {
        const h = (f.h || 0) * D2R, fw = [Math.sin(h), Math.cos(h)], sd = [Math.cos(h), -Math.sin(h)];
        let pts = [[0, 0]];
        if (f.kind === 'cover') { const s = (window.OEFindKit.COVER[f.art] || { d: 0.6 }).d * 0.4; pts = [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]; }
        else if (f.kind === 'print' && f.place === 'ground') { const P = window.OEFindKit.PRINT[f.art]; pts = [[0, 0], [P.w * 0.3, 0], [-P.w * 0.3, 0], [0, P.h * 0.35], [0, -P.h * 0.35]]; }
        else if (f.kind === 'cat') pts = [[0, 0], [0, 0.15], [0, -0.15]];
        else if (f.kind === 'beast') pts = [[0.15, 0.18], [-0.15, 0.18], [0.15, -0.18], [-0.15, -0.18]];
        else if (f.kind === 'torii') pts = [[(f.wid || 1.5) / 2, 0], [-(f.wid || 1.5) / 2, 0]];
        else if (f.kind === 'print') pts = [[0, -0.04]]; // (a marker post's foot)
        for (const [s, q] of pts) r.gaps.push(down(f.at[0] + sd[0] * s + fw[0] * q, f.at[1] + sd[1] * s + fw[1] * q, L.group.position.y)); // (where it is drawn: on the ground drawn now, finds.js settle)
        r.how = 'down';
      } else if (f.place === 'wall') {
        const [nx, ny] = f.n, tx = -ny, ty = nx, P = window.OEFindKit.PRINT[f.art], hw = P.w * 0.4, hh = P.h * 0.4;
        for (const [s, q] of [[0, 0], [hw, hh], [-hw, hh], [hw, -hh], [-hw, -hh]]) { const d = along(f.at[0] + nx * 0.3 + tx * s, f.at[1] + ny * 0.3 + ty * s, f.at[2] + q, -nx, -ny); r.gaps.push(typeof d !== 'number' ? d : +(d - 0.3).toFixed(4)); }
        r.how = 'face';
        { // (and not behind glass: a pane between the street and the face it is measured on puts it inside a window)
          const panes = []; g.world.traverse(q => { if (!q.isMesh || own.has(q) || !q.geometry || !q.geometry.attributes.position || !q.geometry.attributes.position.array) return; for (let o = q; o; o = o.parent) if (!o.visible) return; const m = [].concat(q.material)[0]; if (m && m.transparent) panes.push(q); });
          rc.set(W(f.at[0] + nx * 0.6, f.at[1] + ny * 0.6, f.at[2]), new THREE.Vector3(-nx, 0, ny)); rc.far = 0.6;
          const hp = rc.intersectObjects(panes, false)[0]; if (hp) r.glass = +(0.6 - hp.distance).toFixed(3);
        }
        if (r.gaps.every(v => v == null) && !window.__finds_phone) { // (a city building, which keeps no vertices: its footprint is its face)
          const solid = (dx, dy) => !g.nav.free(f.at[0] + dx, f.at[1] + dy, f.at[2] - 0.1, f.at[2] + 0.1, 0.03);
          r.how = 'footprint'; r.front = solid(nx * 0.09, ny * 0.09); r.behind = solid(-nx * 0.09, -ny * 0.09);
        }
      } else if (f.place === 'pole') {
        const a = f.az * D2R, n = [Math.sin(a), Math.cos(a)];
        if (f.carrier) { r.gaps.push(down(f.post[0], f.post[1], f.base)); r.how = 'carrier'; }
        else { const d = along(f.post[0] + n[0] * 0.5, f.post[1] + n[1] * 0.5, f.z, -n[0], -n[1], 0.8); r.gaps.push(typeof d !== 'number' ? d : +(0.5 - f.r - d).toFixed(4)); r.how = 'post'; }
      }
      return r;
    }, f);
    const TOL = f.kind === 'cover' || (f.kind === 'print' && f.place === 'ground') ? [-0.012, 0.012] : f.place === 'wall' ? [-0.004, 0.02] : f.place === 'pole' && !f.carrier ? [-0.006, 0.008] : [-0.03, 0.03];
    if (touch.glass != null) fail(`${f.id}: behind glass, a pane ${touch.glass} m in front of the face it is on`);
    if (touch.how === 'footprint') {
      if (touch.front || !touch.behind) fail(`${f.id}: not on a drawn face (a building's footprint: solid 9 cm in front ${touch.front}, 9 cm behind ${touch.behind})`);
      else ok(`${f.id}: on a building's face (its footprint, as the city draws it)`);
    } else if (phone && touch.gaps.some(v => typeof v !== 'number')) {
      ok(`${f.id}: what it is on cannot be read on a phone (its meshes let their vertices go once drawn): the desktop's run measures it (${touch.how}: ${JSON.stringify(touch.gaps)})`);
    } else {
      // (with the levels held back, a thing on the ground is on the walk's floor, which the city's tiles draw simplified to
      // within 5 cm (world.js tileGeometry gridLod): that over them, as tools/tier_ground.js allows)
      if (process.env.HERO === 'off' && touch.how === 'down' && !touch.offTiles) TOL[0] = Math.min(TOL[0], -0.05), TOL[1] = Math.max(TOL[1], 0.05);
      const bad = touch.gaps.filter(v => typeof v !== 'number' || v < TOL[0] || v > TOL[1]);
      if (bad.length) fail(`${f.id}: ${touch.gaps.some(v => typeof v !== 'number') ? 'nothing drawn under or behind part of it' : touch.gaps.some(v => v > TOL[1]) ? 'floating' : 'buried'} (${touch.how}: ${JSON.stringify(touch.gaps)} m, allowed ${TOL.join(' to ')}${touch.met && touch.met.length ? `; met ${touch.met.join(' ')}` : ''})`);
      else ok(`${f.id}: on what is drawn (${touch.how}: ${touch.gaps.join(', ')} m${process.env.MET ? `; met ${touch.met.join(' ')}` : ''})`);
    }

    // ---- reached on foot: its stand on the walking grid, within its reach, and joined to the walk's start
    const reach = await reachOf(f, start);
    if (!reach.ok) fail(`${f.id}: unreachable on foot: ${reach.why}`); else ok(`${f.id}: reached on foot (stand ${reach.d} m from it; a way to the start in ${reach.steps} steps)`);

    // ---- noticed: the chase camera turned to it, the game's own frames
    if (f.id === PHOTO) {
      const ph = await G(async f => {
        const g = window.__game, L = g.finds.live().find(q => q.id === f.id);
        g.photoMode(true);
        // (photo mode's camera is moved by the page's own loop, which a harness's frames do not run: it is set here where
        // photo mode's orbit would put it, 2.4 m off the thing, over it, from the side away from the walker)
        const T = new window.THREE.Vector3(L.at[0], L.at[2], -L.at[1]), away = new window.THREE.Vector3(L.at[0] - g.player.x, 0, -(L.at[1] - g.player.y)).normalize();
        g.camera.position.copy(T).addScaledVector(away, 1.6).add(new window.THREE.Vector3(0, 1.8, 0)); g.camera.lookAt(T); g.camera.updateMatrixWorld(); g.marks.frame();
        g.snapPhoto();
        const e = g.finds.found()[f.id];
        g.photoMode(false); for (let i = 0; i < 20; i++) g.frame(0.05);
        return e ? { img: (e.img || '').length } : null;
      }, f);
      if (!ph || !ph.img) fail(`${f.id}: photographed in photo mode, and its page has no photograph (${JSON.stringify(ph)})`); else ok(`${f.id}: photographed, its page took the photograph (${ph.img} bytes)`);
      continue;
    }
    const seen = await G(async f => {
      const g = window.__game, a = f.at || f.post, L0 = g.finds.live().find(q => q.id === f.id);
      const P = g.player, tried = [];
      for (const pitch of [0.4, 0.75, 1.05, 0.17, 1.3, 0, -0.2]) { // (the hand's pitches, down to the most it looks up: game.js look)
        for (const off of [0, 0.12, -0.12, 0.25, -0.25]) { // (straight at it, or a little to one side: a phone held upright has a narrow frame, and your own body may be in line)
          const yaw = Math.atan2(L0.at[0] - P.x, L0.at[1] - P.y) + off;
          for (let i = 0; i < 64; i++) {
            g.cam.yaw = yaw; g.cam.pitch = pitch; g.cam.yawTo = g.cam.pitchTo = null; g.cam.lastInput = 1e9;
            g.frame(0.05); g.marks.frame(); g.finds.update(0.05); // (what the page's own loop does after its simulation: marks.frame, then finds.update)
            if (g.dlg.holds && g.dlg.quit) g.dlg.quit(); // (a passer-by's word that holds you: not what is being checked)
            if (g.finds.found()[f.id]) { // (and seen in the picture: a ray from the lens to it through what is drawn reaches it, so it is not inside a shopfront or behind one)
              const THREE = window.THREE, L = g.finds.live().find(q => q.id === f.id), own = new Set(); L.group.traverse(o => own.add(o));
              const ms = []; g.world.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || own.has(q) || !q.geometry || !q.geometry.attributes.position || !q.geometry.attributes.position.array) return; for (let o = q; o; o = o.parent) if (!o.visible) return; const m = [].concat(q.material)[0]; if (m && m.transparent && !m.depthWrite) return; ms.push(q); });
              const to = new THREE.Vector3(L.at[0], L.at[2], -L.at[1]), from = g.camera.position.clone(), d = from.distanceTo(to), rc = new THREE.Raycaster(from, to.clone().sub(from).normalize(), 0, d - 0.06);
              const h = rc.intersectObjects(ms, false)[0];
              const nm = o => { const n = []; for (let q = o; q && n.length < 2; q = q.parent) if (q.name) n.push(q.name); return n.join('<'); };
              return { pitch, off, frames: i + 1, hid: h ? `${nm(h.object) || 'a mesh'} ${(d - h.distance).toFixed(2)} m before it` : '' };
            }
            if (i === 8) { const L = g.finds.live().find(q => q.id === f.id); if (!L || !L.seen) break; }
          }
          const L = g.finds.live().find(q => q.id === f.id); tried.push(`${pitch}/${off}:${L ? `${L.ready ? "" : "(not shown yet) "}${L.held}${L.why ? ` ${L.why}` : ''}` : '-'}${g.finds.lookWhy() ? ` (no look: ${g.finds.lookWhy()})` : ''}`);
        }
      }
      return { why: tried.join(' ') };
    }, f);
    if (seen.why) fail(`${f.id}: not noticed with the camera turned to it from its stand (pitch/yaw: held s) ${seen.why}`);
    else if (seen.hid) fail(`${f.id}: noticed, and hidden in the picture: ${seen.hid} (inside or behind something drawn)`);
    else { ok(`${f.id}: noticed by looking (pitch ${seen.pitch}, ${seen.frames} frames)`); if (process.env.STILLS) await p.screenshot({ path: `${out}/${f.id}.jpg`, quality: 85 }); }
  }

  // ---- the stations' stamps: each stand on what is drawn, reached on foot, and pressed (E, or a tap on the prompt on a
  // phone), its print on the notebook's stamp page
  const standList = CLOCK == null ? await G(() => window.__game.finds.standList()) : [];
  for (const f of standList.filter(q => !ONLY || ONLY.includes(q.id))) {
    await quiet();
    const made = await G(async f => {
      const g = window.__game; g.spawn(f.stand.slice(0, 2), undefined, f.at.slice(0, 2));
      for (let i = 0, w0 = Date.now(); i < 120 || (g.finds.stands().some(q => q.id === f.id && !q.ready) && Date.now() - w0 < 60000); i++) { g.frame(0.05); g.marks.frame(); g.finds.update(0.05); await new Promise(r => setTimeout(r, 25)); if (i > 30 && g.finds.stands().some(q => q.id === f.id && q.ready)) break; } await window.__heroCome(f.at[0], f.at[1]); // (made, then shown once warmed through the page's queue: waited on by the wall's clock)
      const S = g.finds.stands().find(q => q.id === f.id); if (!S) return null;
      const THREE = window.THREE, rc = new THREE.Raycaster(), own = new Set(); S.group.traverse(o => own.add(o));
      const ms = [], gone = []; g.world.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || own.has(q) || !q.geometry || !q.geometry.attributes.position) return; for (let o = q; o; o = o.parent) if (!o.visible) return; const m = [].concat(q.material)[0]; if (m && m.transparent && !m.depthWrite) return; if (q.geometry.attributes.position.array) ms.push(q); else if (q.geometry.boundingBox) gone.push(new THREE.Box3().copy(q.geometry.boundingBox).applyMatrix4(q.matrixWorld)); });
      const gaps = [], met = []; for (const [dx, dy] of [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]]) { rc.set(new THREE.Vector3(f.at[0] + dx, S.group.position.y + 0.5, -(f.at[1] + dy)), new THREE.Vector3(0, -1, 0)); rc.far = 1.5; const h = rc.intersectObjects(ms, false)[0], pt = new THREE.Vector3(); if (gone.some(b => rc.ray.intersectBox(b, pt) && pt.distanceTo(rc.ray.origin) < (h ? h.distance : 1.5))) gaps.push('blind'); else gaps.push(h ? +(S.group.position.y - h.point.y).toFixed(4) : null); if (h) { const n = []; for (let q = h.object; q && n.length < 3; q = q.parent) if (q.name) n.push(q.name); met.push(`${n.join('<') || '?'}@${h.point.y.toFixed(3)}`); } }
      return { gaps, met };
    }, f);
    if (!made) { fail(`${f.id}: the stamp stand is not made at its stand ${JSON.stringify(f.stand)}`); continue; }
    if (phone && made.gaps.some(v => typeof v !== 'number')) ok(`${f.id}: what it stands on cannot be read on a phone: the desktop's run measures it`);
    else if (made.gaps.some(v => typeof v !== 'number' || v < -0.03 || v > 0.03)) fail(`${f.id}: the stand ${made.gaps.some(v => typeof v === 'number' && v > 0.03) ? 'floats' : made.gaps.some(v => typeof v !== 'number') ? 'has nothing drawn under it' : 'is sunk'} (${JSON.stringify(made.gaps)} m; met ${made.met.join(' ')})`);
    else ok(`${f.id}: the stand on what is drawn (${made.gaps.join(', ')} m)`);
    const r = await reachOf(Object.assign({ see: 2.2 }, f), start);
    if (!r.ok) fail(`${f.id}: unreachable on foot: ${r.why}`); else ok(`${f.id}: reached on foot (a way to the start in ${r.steps} steps)`);
    // the offer, and the press as a player makes it
    const offer = await G(async f => { const g = window.__game; g.player.h = Math.atan2(f.at[0] - g.player.x, f.at[1] - g.player.y); for (let i = 0; i < 20; i++) { g.frame(0.05); g.finds.update(0.05); if (g.dlg.holds && g.dlg.quit) g.dlg.quit(); const a = g.currentAction(); if (a && /stamp|印章|スタンプ/i.test(a.text)) return a.text; await new Promise(q => setTimeout(q, 20)); } const a = g.currentAction(), pl = g.player; return a ? `other: ${a.text}` : `nothing; you at ${[pl.x, pl.y, pl.z].map(v => v.toFixed(2))} in ${pl.mode}, ${Math.hypot(pl.x - f.at[0], pl.y - f.at[1]).toFixed(2)} m from the stamp, its stand ${g.finds.stands().some(q => q.id === f.id && q.ready) ? 'shown' : 'not shown'}`; }, f);
    if (!offer || !/stamp|印章|スタンプ/i.test(offer) || /^(other|nothing)/.test(offer)) { fail(`${f.id}: no stamp offered at the stand (${offer})`); continue; }
    if (process.env.STILLS) await p.screenshot({ path: `${out}/${f.id}-stand.jpg`, quality: 85 }); // (the stand, before it is pressed)
    if (phone) await p.locator('#gp-main').tap().catch(() => G(() => window.__game.currentAction().act()));
    else await p.keyboard.press('KeyE');
    await p.waitForTimeout(900);
    const got = await G(id => { const g = window.__game, e = document.getElementById('g-book'); const P = e && e.querySelector('.gb-page'); return { kept: !!g.finds.stamps()[id], open: !!e && !e.hidden, print: !!(P && getComputedStyle(P).display !== 'none' && P.querySelector('.gb-stamp img')), n: P ? P.querySelectorAll('.gb-stamp img').length : 0 }; }, f.stamp);
    if (!got.kept || !got.open || !got.print) fail(`${f.id}: pressed, and ${!got.kept ? 'not kept' : !got.open ? 'the notebook did not open' : 'no print on the stamp page'} (${JSON.stringify(got)})`);
    else { ok(`${f.id}: "${offer}" pressed: its print on the stamp page (${got.n} prints)`); if (process.env.STILLS) await p.screenshot({ path: `${out}/${f.id}.jpg`, quality: 85 }); }
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  }
  // ---- the capsule toys' page reads what the machines keep in this browser (pastimes.js, bh.gacha.v1)
  if (CLOCK == null && (!ONLY || ONLY.includes('gacha'))) {
    const gp = await G(() => { const g = window.__game; localStorage.setItem('bh.gacha.v1', JSON.stringify({ have: { dog: 1, taxi: 2, cat: 1 }, turns: 4, first: { dog: '2026-12-05', taxi: '2026-12-05', cat: '2026-12-06' }, done: {} })); g.finds.show('@gacha'); const P = document.querySelector('#g-book .gb-page'); const on = [...P.querySelectorAll('.gb-series li:not(.empty)')].map(l => l.textContent); return { on, twice: /× 2/.test(P.textContent), empty: P.querySelectorAll('.gb-series li.empty').length }; });
    if (gp.on.length !== 3 || !gp.twice || gp.empty !== 9) fail(`the capsule page does not read the machines' record: ${JSON.stringify(gp)}`); else ok(`the capsule page: 3 of 12 in their colours, the taxi × 2, 9 in pencil`);
    if (process.env.STILLS) await p.screenshot({ path: `${out}/gacha.jpg`, quality: 85 });
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await G(() => localStorage.removeItem('bh.gacha.v1'));
  }

  // ---- out of its hour: the day's cat is not made at night, nor the night's by day
  if (!ONLY && CLOCK == null) {
    const gate = await G(async () => {
      const g = window.__game, F = g.finds.list(), day = F.find(f => f.hour === 'day');
      if (!day) return null;
      g.setClock(g.clock.y, g.clock.m, g.clock.d, 22 * 60 + 30);
      g.spawn(day.stand.slice(0, 2), undefined, day.at.slice(0, 2));
      for (let i = 0; i < 40; i++) { g.frame(0.05); g.finds.update(0.05); await new Promise(r => setTimeout(r, 20)); }
      return { made: g.finds.live().some(q => q.id === day.id) };
    });
    if (gate && gate.made) fail('the day\'s thing is made at night'); else if (gate) ok('a thing of the day is not made at night');
  }

  // ---- the notebook: opened, read, closed, and kept
  const found = await G(() => Object.keys(window.__game.finds.found()).length);
  if (phone) await p.locator('#g-walk-acts [data-do="book"]').tap().catch(e => fail('the corner\'s notebook button: ' + String(e).slice(0, 120)));
  else await p.keyboard.press('KeyJ');
  await p.waitForTimeout(800);
  const book = await G(() => { const e = document.getElementById('g-book'); if (!e || e.hidden) return null; return { n: e.querySelectorAll('.gb-list li:not(.gb-tab) button').length, count: e.querySelector('.gb-count').textContent, h3: (e.querySelector('.gb-page h3') || {}).textContent || '', note: (e.querySelector('.gb-note') || {}).textContent || '', when: (e.querySelector('.gb-when') || {}).textContent || '', pic: !!e.querySelector('.gb-photo img, .gb-sketch svg') }; });
  if (!book) fail('the notebook did not open');
  else if (book.n !== found) fail(`the notebook has ${book.n} pages for ${found} things noticed`);
  else ok(`the notebook opens: ${book.count}, ${book.n} pages`);
  if (book && !book.n) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); } // (no page of a find to read: a run of the stamps alone)
  if (book && book.n) {
    if (phone) { await p.locator('#g-book .gb-list li:not(.gb-tab) button').first().tap(); await p.waitForTimeout(500); }
    else { await p.locator('#g-book .gb-list li:not(.gb-tab) button').first().click(); await p.waitForTimeout(400); }
    const pg = await G(() => { const e = document.getElementById('g-book'); const P = e.querySelector('.gb-page'); return { shown: getComputedStyle(P).display !== 'none', h3: (P.querySelector('h3') || {}).textContent || '', note: (P.querySelector('.gb-note') || {}).textContent || '', when: (P.querySelector('.gb-when') || {}).textContent || '', pic: !!P.querySelector('.gb-photo img, .gb-sketch svg') }; });
    if (!pg.shown || !pg.h3 || !pg.note || !pg.when || !pg.pic || /dyn\.|finds\./.test(pg.h3 + pg.note)) fail(`a page is not whole: ${JSON.stringify(pg).slice(0, 300)}`); else ok(`a page: "${pg.h3}" with its note, its picture and when (${pg.when})`);
    await p.screenshot({ path: `${out}/notebook.jpg`, quality: 85 });
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    if (await G(() => !document.getElementById('g-book').hidden)) fail('Esc did not close the notebook'); else ok('Esc closes it');
  }
  const kept = await G(() => { try { return JSON.parse(localStorage.getItem('bh-notebook')); } catch (e) { return null; } });
  if (!kept || kept.v !== 1 || Object.keys(kept.found || {}).length !== found) fail(`the browser does not keep the notebook (${JSON.stringify(kept && { v: kept.v, n: Object.keys(kept.found || {}).length })} for ${found})`);
  else ok(`kept in this browser: bh-notebook v1, ${found} pages`);
  const want = todo.filter(f => !skipped.has(f.id)).length;
  if (found < want) fail(`${found} of ${want} things noticed`); else ok(`all ${want} things noticed`);

  await b.close();
  console.log(errors.length ? `FAIL finds: ${errors.length} problems (${size})` : `ok   finds: ${want} things on what is drawn, reached on foot, noticed (${size})`);
  process.exit(errors.length ? 1 : 0);
})();
