// Is anything missing from the picture when what cannot be seen is left out (issue 358, B1)? Walks and
// drives a city's own paths: at each stop the camera is put at a walker's or a driver's eye, the page's
// visibility (web/visibility.js) is given time to answer, and the frame is drawn twice in the same instant
// of the held game, with the gates and without. The two must match to the pixel. The camera is also moved
// off the point the sweep was made for, by up to its margin, as a moving camera is between two sweeps.
// The crowd is chosen in the game's step, which moves it, so each walker that step's question would leave out is
// tested by rays to five points of it against the walls and the ground as drawn. Prints the triangles and draws.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/vis_check.js shibuya [stops=24] [WxH=960x600]
// TIER=low|medium|high (default high). TIME=HH:MM (default 15:30). OUT=dir keeps the two frames of a mismatch.
const { chromium } = require('playwright');
const fs = require('fs');
const [,, city = 'shibuya', stops = '24', size = '960x600'] = process.argv;
const [w, h] = size.split('x').map(Number);
(async () => {
  const b = await chromium.launch(process.env.DISPLAY
    ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] }
    : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  await ctx.addInitScript(() => {
    const hook = () => {
      if (!window.THREE || !window.THREE.WebGLRenderer || window.THREE.__visCheck) return false;
      const R = window.THREE.WebGLRenderer;
      window.THREE.WebGLRenderer = function (...a) { const r = new R(...a); window.__renderer = r; return r; };
      window.THREE.WebGLRenderer.prototype = R.prototype;
      window.THREE.__visCheck = true;
      return true;
    };
    if (!hook()) window.addEventListener('three-ready', hook, { once: true });
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/${process.env.QUERY || '?walk=1'}#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__renderer', null, { timeout: 300000 });
  const time = process.env.TIME || '15:30';
  await p.evaluate(t => { const g = window.__game; const [H, M] = t.split(':').map(Number); const c = g.clock; g.setClock(c.y, c.m, c.d, H * 60 + M); }, time);
  await p.waitForFunction(() => !document.getElementById('g-title').hidden, null, { timeout: 300000 }).catch(() => {});
  for (let i = 0; i < 60 && !(await p.evaluate(() => { const t = document.getElementById('g-title'); return !t || t.hidden; })); i++) {
    await p.evaluate(() => { const b = document.getElementById('gt-play'); if (b) b.click(); });
    await p.waitForTimeout(1000);
  }
  await p.evaluate(async () => {
    const g = window.__game;
    for (let t = 0; t < 10 && (!g.arriving || !g.arriving()); t += 0.25) await new Promise(r => setTimeout(r, 250));
    for (let t = 0; t < 10 && g.arriving && g.arriving(); t += 0.25) { g.settleArrival(); g.advance(0.25); await new Promise(r => requestAnimationFrame(r)); }
    if (g.cine && g.cine.active) g.cine.skip();
    const O = window.OEOnboard, tour = O && O.current && O.current(); if (tour) tour.skip();
    g.clock.frozen = true;
  });
  await p.waitForTimeout(8000); // (the late models, the static meshes' cells)
  const ok = await p.evaluate(() => !!(window.OEVis && OEVis.where().ready));
  if (!ok) { console.log(`FAIL vis    ${city}: no visibility on this page (${await p.evaluate(() => (window.OEVis ? JSON.stringify(OEVis.where()) : 'no OEVis'))})`); await b.close(); process.exit(1); }
  // the stops: points along the city's own footways and roads, spread over the map; a walker's eye, a
  // driver's, and the camera behind and above a walker
  const G = JSON.parse(fs.readFileSync(`web/data/${city}/game.json`, 'utf8'));
  let seed = 7; const R = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const pick = (list, n, up) => {
    const out = [];
    for (let k = 0; k < n && list.length; k++) {
      const q = list[Math.floor(R() * list.length)].p, i = 3 * Math.floor(R() * (q.length / 3 - 1));
      const x = q[i] / 10, y = q[i + 1] / 10, z = q[i + 2] / 10, dx = q[i + 3] / 10 - x, dy = q[i + 4] / 10 - y, l = Math.hypot(dx, dy) || 1;
      out.push({ x, y, z: z + up, dx: dx / l, dy: dy / l });
    }
    return out;
  };
  const n = +stops, views = [];
  for (const s of pick(G.paths.foot || [], Math.ceil(n / 2), 1.65)) views.push({ kind: 'walk', ...s });
  for (const s of pick(G.paths.foot || [], Math.ceil(n / 4), 3.6)) views.push({ kind: 'behind a walker', ...s });
  for (const s of pick(G.paths.road || [], Math.ceil(n / 2), 1.3)) views.push({ kind: 'drive', ...s });
  // and among the crowd, which keeps within a few hundred metres of the player: footways near the start
  const [sx0, sy0] = G.start.at, nearby = (G.paths.foot || []).filter(q => Math.hypot(q.p[0] / 10 - sx0, q.p[1] / 10 - sy0) < 300);
  for (const s of pick(nearby, Math.ceil(n / 2), 1.65)) views.push({ kind: 'in the crowd', ...s });
  let worst = 0, bad = 0, drawn = 0, skipped = 0;
  const sum = { gt: 0, gc: 0, ut: 0, uc: 0, hidden: 0, gated: 0 };
  for (const [vi, v] of views.entries()) {
    if (process.env.ONLY && !process.env.ONLY.split(",").map(Number).includes(vi)) continue; // (ONLY=9,10: those stops alone)
    v.trace = !!process.env.TRACE_RAY;
    const r = await p.evaluate(async v => {
      const g = window.__game, Rn = window.__renderer, cam = g.camera, W = (x, y, z) => new THREE.Vector3(x, z, -y), gl = Rn.getContext();
      g.hold(true);
      // (the buildings' cells as rays can meet them: each kept cell's geometry on a mesh of its own, both faces, where the cell is.
      // The cells kept for the gates are drawn through the arena and carry no material a ray is tested against: every ray went
      // through every building, the walkers' and the pixels' alike, issue 280)
      const cellRays = () => { const st = window.__buildings && window.__buildings.stream, mat = cellRays.mat || (cellRays.mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), out = [];
        if (st && st.cells) for (const c of st.cells.values()) { if (!c.geometry) continue; c.updateMatrixWorld(true); const m = new THREE.Mesh(c.geometry, mat); m.matrixAutoUpdate = false; m.matrix.copy(c.matrixWorld); m.matrixWorld.copy(c.matrixWorld); out.push(m); }
        return out; };
      // (the player put at the stop and the buildings built round it, as round a player who walks or drives there: the cells stream
      // round the player, and from a camera 1 km from them the raster's buildings stood unbuilt round it, and what they would hide
      // showed through, read as the gates' fault, issue 280. The new cells then gated, a few frames)
      // (waited on by the stream's count of builds: the game's own loop asks for the build round the player too, and when it asked
      // first the cells were taken for built as soon as the stream stood at the stop, and the stop was judged among buildings not yet in)
      { const pl = g.player, st = window.__buildings && window.__buildings.stream, b0 = st ? st.builds : 0, moved = st && Math.hypot(st.at[0] - v.x, st.at[1] - v.y) >= 1;
        pl.x = v.x; pl.y = v.y; pl.z = g.nav.terrain(v.x, v.y);
        // (and the ground's tiles round it at their level, as the game's step lays them once a second round the player (game.js
        // groundLod: the fine 5 m version within 260 m). The game is held here, so the tiles stood as they were for the stop before:
        // the stop's own tile coarse beside a fine one, a crack along their edge 48 m off where one stands a metre over the other,
        // and the far ground seen through it read as the gates' fault, run to run as the stops before differed (issue 334)
        if (g.groundLod) g.groundLod(v.x, v.y);
        if (st && st.near && moved) for (let k = 0; k < 600 && st.builds === b0; k++) { const pr = st.near(v.x, v.y, 1); if (pr) await pr; else await new Promise(r => setTimeout(r, 100)); }
        // (and the ground round it: its tiles come in round the player as well, and through ground not yet in, a stop looked under the
        // world at what the sweep had rightly hidden behind the hill, issue 280. Down from above at the stop and 50 m and 120 m round it)
        const down = new THREE.Raycaster(), pts = [[0, 0]]; for (let a = 0; a < 8; a++) for (const rr of [50, 120]) pts.push([Math.cos(a * Math.PI / 4) * rr, Math.sin(a * Math.PI / 4) * rr]);
        const groundIn = () => pts.every(([dx, dy]) => { down.set(new THREE.Vector3(v.x + dx, 2000, -(v.y + dy)), new THREE.Vector3(0, -1, 0)); down.far = 4000; return (g.Wd.groundMeshes || []).some(m => down.intersectObject(m, false).length); });
        for (let k = 0; k < 300 && !groundIn(); k++) await new Promise(r => setTimeout(r, 100));
        for (let k = 0; k < 20; k++) await new Promise(r => requestAnimationFrame(r)); }
      const z = Math.max(v.z, g.nav.terrain(v.x, v.y) + 1.2);
      const pose = (ox, oy, turn) => { const a = Math.atan2(v.dy, v.dx) + turn; cam.position.copy(W(v.x + ox, v.y + oy, z)); cam.lookAt(W(v.x + ox + 50 * Math.cos(a), v.y + oy + 50 * Math.sin(a), z + 2)); cam.updateMatrixWorld(); };
      const frame = () => { Rn.info.reset(); if (g.atmos && g.atmos.composer) g.atmos.composer.render(); else Rn.render(g.Wd.scene || g.Wd.world, cam); const px = new Uint8Array(4 * gl.drawingBufferWidth * gl.drawingBufferHeight); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px); return { px, tris: Rn.info.render.triangles, calls: Rn.info.render.calls }; };
      pose(0, 0, 0); OEVis.forget();
      // the page's own loop asks for the sweep (the game is held, so the camera stays put)
      let live = false;
      for (let k = 0; k < 150 && !live; k++) { await new Promise(r => requestAnimationFrame(r)); pose(0, 0, 0); const q = OEVis.where(); live = OEVis.live && Math.hypot(q.x - v.x, q.y - v.y) < 0.01; }
      if (!live) return { skipped: true, why: JSON.stringify(OEVis.where()) };
      const q = OEVis.where(), out = { diff: 0, shots: 0, gt: 0, gc: 0, ut: 0, uc: 0, hidden: OEVis.stats.hidden, gated: OEVis.stats.gated, eps: q.eps, ms: OEVis.stats.ms };
      Rn.info.autoReset = false;
      // the water's waves and anything else that runs on the page's own clock: stopped while the frames are compared
      const pn = performance.now, dn = Date.now, tn = pn.call(performance), td = dn.call(Date);
      performance.now = () => tn; Date.now = () => td;
      // four ways to look, from the sweep's point and from the edge of its margin
      const offs = [[0, 0], [0.95 * q.eps, 0], [0, -0.95 * q.eps], [-0.67 * q.eps, 0.67 * q.eps]];
      for (let k = 0; k < 4; k++) {
        const [ox, oy] = offs[k];
        if (k && g.nav.blocked && g.nav.blocked(v.x + ox, v.y + oy)) continue;
        pose(ox, oy, k * Math.PI / 2); OEVis.forget(); OEVis.at(cam);
        if (!OEVis.live) { out.lost = (out.lost || 0) + 1; continue; }
        const A = frame();
        OEVis.hold('check', true);
        const B = frame(), C = frame(); // (twice: what differs between two ungated frames is not the gates')
        OEVis.hold('check', false);
        const D = frame(); // (and the gated frame again: the trees in the wind and the shadows' edges moved between the gated draw and the first
        // ungated one, and read as missing pixels at 19 stops; what differs within either pair is not the gates', as tools/vis_air.js)
        // The crowd and the cars are chosen in the game's step, which also moves them, so two frames of them cannot be
        // compared. Each walker the step's question (OEVis.seenNext) would leave out is tested instead against the
        // walls and the ground as drawn: a ray from the camera to its feet, its waist, its head and either shoulder
        // must each be stopped on the way. One that arrives is a walker left out in plain sight.
        if (k === 0 && g.crowd && g.crowd.P) {
          // (against the buildings' cells as kept for the gates and the ground's chunks, each looked into: Wd.buildings is a group whose
          // batched arena does not raycast (batch.js), so no ray was ever stopped and every walker left out read as in plain sight, issue 280)
          const st = window.__buildings && window.__buildings.stream, rc = new THREE.Raycaster(), eye = cam.position, to = new THREE.Vector3();
          const solid = cellRays().concat(g.Wd.groundMeshes || []).filter(Boolean);
          out.solid = solid.length;
          for (const q of g.crowd.P) {
            if (!(q.line >= 0) || Math.hypot(q.x - v.x, q.y - v.y) > 450) continue;
            out.walkers = (out.walkers || 0) + 1;
            if (OEVis.seenNext(q.x, q.y, q.z + 2.3, 2.3)) continue;
            out.left = (out.left || 0) + 1;
            const sx = -(q.y - v.y), sy = q.x - v.x, sl = Math.hypot(sx, sy) || 1;
            for (const [dz, side] of [[0.1, 0], [1, 0], [1.75, 0], [1.4, 0.3], [1.4, -0.3]]) {
              to.copy(W(q.x + side * sx / sl, q.y + side * sy / sl, q.z + dz));
              const far = to.distanceTo(eye);
              rc.set(eye, to.sub(eye).normalize()); rc.near = 0.05; rc.far = far - 0.05;
              if (solid.some(m => rc.intersectObject(m, true).length)) out.stopped = (out.stopped || 0) + 1; else { out.plain = (out.plain || 0) + 1; out.who = { x: +q.x.toFixed(1), y: +q.y.toFixed(1), z: +q.z.toFixed(1), d: Math.round(far) }; break; }
            }
          }
        }
        let d = 0, noise = 0;
        const moved = i => B.px[i] !== C.px[i] || B.px[i + 1] !== C.px[i + 1] || B.px[i + 2] !== C.px[i + 2] || A.px[i] !== D.px[i] || A.px[i + 1] !== D.px[i + 1] || A.px[i + 2] !== D.px[i + 2];
        const differs = i => Math.abs(A.px[i] - B.px[i]) + Math.abs(A.px[i + 1] - B.px[i + 1]) + Math.abs(A.px[i + 2] - B.px[i + 2]) > 12;
        for (let i = 0; i < A.px.length; i += 4) {
          if (moved(i)) noise++;
          else if (differs(i)) d++;
        }
        out.shots++; out.gt += A.tris; out.gc += A.calls; out.ut += B.tris; out.uc += B.calls; out.noise = Math.max(out.noise || 0, noise);
        // (a difference is the gates' only where what it shows is a mesh they hid: the nearest thing under the differing pixel, drawn
        // without the gates, is one left out of the gated frame. On a software renderer a frame drawn twice in the same held instant
        // moved 70,000 to 380,000 pixels, and the few of them that agreed within both pairs and not across them stood on nothing
        // the gates had hidden, at 14 of 40 stops, issue 280. Up to 40 of the differing pixels are looked under)
        let miss = 0, what = null;
        if (d > 0) {
          const W2 = gl.drawingBufferWidth, H2 = gl.drawingBufferHeight, idx = [];
          for (let i = 0; i < A.px.length; i += 4) if (!moved(i) && differs(i)) idx.push(i / 4);
          const hid = new Set(), meshes = [];
          (g.Wd.scene || g.Wd.world).traverse(o => { if ((o.isMesh || o.isInstancedMesh) && o.visible !== false) { meshes.push(o); if (o.userData.oeVis && !(o.layers.mask & 1)) hid.add(o); } });
          // (and the buildings' cells as kept for the gates: drawn through a batched arena that does not raycast and not in the scene
          // as meshes, a building in front of a hidden thing went unseen and the hidden thing read as what the pixel shows, issue 280)
          for (const c of cellRays()) meshes.push(c);
          OEVis.hold('check', true);
          const rc = new THREE.Raycaster(), step = Math.max(1, Math.floor(idx.length / 40));
          for (let j = 0; j < idx.length && miss < 3; j += step) { // (three pixels on a hidden mesh are proof enough: with every gate wrong, 40 rays against every mesh at every view took the counterexample past its 40 minutes)
            const px = idx[j] % W2, py = Math.floor(idx[j] / W2);
            rc.setFromCamera(new THREE.Vector2(2 * (px + 0.5) / W2 - 1, 2 * (py + 0.5) / H2 - 1), cam);
            let best = null;
            for (const m of meshes) { const h = rc.intersectObject(m, false)[0]; if (h && (!best || h.distance < best.distance)) best = h; }
            if (best && hid.has(best.object) && v.trace && !out.trace) { // (TRACE_RAY=1: what the ray meets on its way, and the sweep's shadow under it)
              const all = []; for (const m of meshes) for (const h of rc.intersectObject(m, false)) if (h.distance < best.distance + 1) all.push({ d: +h.distance.toFixed(1), z: +h.point.y.toFixed(1), x: +h.point.x.toFixed(1), y: +(-h.point.z).toFixed(1), what: (() => { const n = []; for (let o = h.object; o && n.length < 4; o = o.parent) n.push(`${o.type}${o.name ? ':' + o.name : ''}`); return n.join('<'); })(), cell: !h.object.parent, hid: hid.has(h.object), layers: h.object.layers.mask });
              all.sort((a, b) => a.d - b.d);
              const shadow = (x, y) => { let lo = -50, hi = 400; if (OEVis.seen(x, y, lo, 0)) return lo; if (!OEVis.seen(x, y, hi, 0)) return null; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (OEVis.seen(x, y, m, 0)) hi = m; else lo = m; } return +hi.toFixed(1); };
              OEVis.hold('check', false);
              const o = rc.ray.origin, dv = rc.ray.direction, line = [];
              for (let s = 4; s < best.distance + 8; s += 8) { const x = o.x + dv.x * s, y = -(o.z + dv.z * s), z = o.y + dv.y * s, hz = Math.hypot(dv.x, dv.z) * s; const dn = new THREE.Raycaster(new THREE.Vector3(x, 2000, -y), new THREE.Vector3(0, -1, 0)); dn.far = 4000; let gz = null; for (const m of (best.object.parent ? best.object.parent.children : [])) { const h = dn.intersectObject(m, false)[0]; if (h && (gz == null || h.point.y > gz)) gz = h.point.y; } if (gz == null) for (const m of (g.Wd.groundMeshes || [])) { if (!m.visible) continue; const h = dn.intersectObject(m, false)[0]; if (h && (gz == null || h.point.y > gz)) gz = h.point.y; } line.push([Math.round(hz), +x.toFixed(1), +y.toFixed(1), +z.toFixed(1), shadow(x, y), gz == null ? null : +gz.toFixed(2), +g.nav.terrain(x, y).toFixed(2)]); }
              OEVis.hold('check', true);
              const over = []; { const qx = o.x + dv.x * 108, qy = -(o.z + dv.z * 108), bb = new THREE.Box3(); (g.Wd.scene || g.Wd.world).traverse(m => { if (!(m.isMesh || m.isInstancedMesh)) return; bb.setFromObject(m); if (bb.min.x <= qx && bb.max.x >= qx && -bb.max.z <= qy && -bb.min.z >= qy && bb.min.y < 60) over.push({ what: (() => { const n = []; for (let q = m; q && n.length < 4; q = q.parent) n.push(`${q.type}${q.name ? ':' + q.name : ''}`); return n.join('<'); })(), box: [bb.min.x, -bb.max.z, bb.min.y, bb.max.x, -bb.min.z, bb.max.y].map(v => +v.toFixed(1)), vis: m.visible, layers: m.layers.mask, ground: (g.Wd.groundMeshes || []).includes(m), inList: meshes.includes(m), mat: m.material && m.material.type, side: m.material && m.material.side, verts: m.geometry && m.geometry.attributes.position ? m.geometry.attributes.position.count : null }); }); }
              const per = []; if (best.object.parent) { const r2 = new THREE.Raycaster(rc.ray.origin.clone(), rc.ray.direction.clone()); r2.layers.enableAll(); for (const m of best.object.parent.children) { const hs = r2.intersectObject(m, false); const hd = new THREE.Raycaster(rc.ray.origin.clone(), rc.ray.direction.clone()); const sd = m.material.side; m.material.side = THREE.DoubleSide; const hs2 = hd.intersectObject(m, false); m.material.side = sd; const bb = new THREE.Box3().setFromObject(m); if (hs.length || hs2.length) per.push({ box: [bb.min.x, -bb.max.z].map(Math.round), front: hs.slice(0, 2).map(h => +h.distance.toFixed(1)), both: hs2.slice(0, 3).map(h => +h.distance.toFixed(1)), layers: m.layers.mask, side: sd, vis: m.visible, dw: m.material.depthWrite, tr: m.material.transparent }); } }
              out.trace = { px, py, per, rclayers: rc.layers.mask, meets: all.slice(0, 12), line, over: over.slice(0, 15), groundN: (g.Wd.groundMeshes || []).length, tiles: best.object.parent ? best.object.parent.children.map(m => { const bb = new THREE.Box3().setFromObject(m); return { vis: m.visible, layers: m.layers.mask, hid: hid.has(m), box: [bb.min.x, -bb.max.z, bb.max.x, -bb.min.z].map(v => Math.round(v)), z: [Math.round(bb.min.y), Math.round(bb.max.y)], verts: m.geometry && m.geometry.attributes.position ? m.geometry.attributes.position.count : null, ud: Object.keys(m.userData).join(',') }; }) : null, parent: best.object.parent && best.object.parent.name, grounds: (g.Wd.groundMeshes || []).map(m => { const bb = new THREE.Box3().setFromObject(m); let shown = m.visible; for (let q = m.parent; q; q = q.parent) shown = shown && q.visible !== false; return { name: m.name, vis: m.visible, shown, inScene: (() => { let q = m; while (q.parent) q = q.parent; return q === (g.Wd.scene || g.Wd.world); })(), layers: m.layers.mask, box: [bb.min.x, -bb.max.z, bb.max.x, -bb.min.z].map(v => Math.round(v)), verts: m.geometry && m.geometry.attributes.position ? m.geometry.attributes.position.count : null }; }) };
            }
            if (best && hid.has(best.object)) { miss++; if (!what) what = { x: +best.point.x.toFixed(1), y: +(-best.point.z).toFixed(1), z: +best.point.y.toFixed(1), d: Math.round(best.distance), name: best.object.name, path: (() => { const n = []; for (let o = best.object; o && n.length < 6; o = o.parent) n.push(`${o.type}${o.name ? ':' + o.name : ''}`); return n.join(' < '); })(), vis: Object.keys(best.object.userData.oeVis || {}).join(','), verts: best.object.geometry && best.object.geometry.attributes.position ? best.object.geometry.attributes.position.count : null, box: (() => { const b = new THREE.Box3().setFromObject(best.object); return [b.min.x, -b.max.z, b.min.y, b.max.x, -b.min.z, b.max.y].map(v => +v.toFixed(1)); })(), mat: best.object.material && best.object.material.type, ud: Object.keys(best.object.userData || {}).join(',') }; }
          }
          OEVis.hold('check', false);
          if (!miss) { out.unexplained = Math.max(out.unexplained || 0, d); d = 0; }
        }
        if (d > out.diff) {
          out.diff = d; out.at = k; out.miss = miss;
          out.what = what;
          out.eye = { x: +cam.position.x.toFixed(2), y: +(-cam.position.z).toFixed(2), z: +cam.position.y.toFixed(2), sweep: OEVis.where() };
          if (v.keep) { // the two frames again, as pictures, and where they differ
            const cv = Rn.domElement; frame(); out.a = cv.toDataURL('image/png'); OEVis.hold('check', true); frame(); out.b = cv.toDataURL('image/png'); OEVis.hold('check', false);
            const W2 = gl.drawingBufferWidth, H2 = gl.drawingBufferHeight, c2 = document.createElement('canvas'); c2.width = W2; c2.height = H2;
            const x2 = c2.getContext('2d'), im = x2.createImageData(W2, H2);
            for (let i = 0; i < A.px.length; i += 4) { const y = H2 - 1 - Math.floor(i / 4 / W2), o = 4 * (y * W2 + (i / 4) % W2); const df = A.px[i] !== B.px[i] || A.px[i + 1] !== B.px[i + 1] || A.px[i + 2] !== B.px[i + 2]; im.data[o] = df ? 255 : B.px[i] >> 2; im.data[o + 1] = df ? 0 : B.px[i + 1] >> 2; im.data[o + 2] = df ? 255 : B.px[i + 2] >> 2; im.data[o + 3] = 255; }
            x2.putImageData(im, 0, 0); out.d = c2.toDataURL('image/png');
          }
        }
      }
      Rn.info.autoReset = true;
      performance.now = pn; Date.now = dn;
      return out;
    }, { ...v, keep: !!process.env.OUT });
    if (r.skipped) { skipped++; continue; }
    drawn += r.shots;
    for (const k of ['gt', 'gc', 'ut', 'uc']) sum[k] += r[k];
    sum.walkers = (sum.walkers || 0) + (r.walkers || 0); sum.stopped = (sum.stopped || 0) + (r.stopped || 0); sum.left = (sum.left || 0) + (r.left || 0); sum.plain = (sum.plain || 0) + (r.plain || 0);
    if (r.plain) { bad++; console.log(`  ${v.kind} at (${v.x.toFixed(0)}, ${v.y.toFixed(0)}): ${r.plain} of ${r.left} walkers left out can be seen, one at ${JSON.stringify(r.who)}`); }
    sum.hidden += r.hidden; sum.gated = r.gated;
    if (r.diff && process.env.OUT) for (const k of ['a', 'b', 'd']) if (r[k]) fs.writeFileSync(`${process.env.OUT}/${city}_${vi}_${{ a: 'gated', b: 'all', d: 'diff' }[k]}.png`, Buffer.from(r[k].split(',')[1], 'base64'));
    if (r.trace) console.log(`  trace: ${JSON.stringify(r.trace)}`);
    if (r.diff) { bad++; worst = Math.max(worst, r.diff); console.log(`  ${v.kind} at (${v.x.toFixed(0)}, ${v.y.toFixed(0)}): ${r.diff} pixels differ (view ${r.at}, margin ${r.eps} m); missing ${JSON.stringify(r.what)} from ${JSON.stringify(r.eye)}`); }
    if (process.env.VERBOSE) console.log(`  ${vi} ${v.kind} (${v.x.toFixed(0)}, ${v.y.toFixed(0)}) hidden ${r.hidden}/${r.gated} tris ${(r.gt / r.shots / 1e6).toFixed(2)}M vs ${(r.ut / r.shots / 1e6).toFixed(2)}M, noise ${r.noise}, sweep ${r.ms.toFixed(0)} ms${r.lost ? `, lost ${r.lost}` : ''}`);
  }
  // (a ray test that stops nothing tests nothing: every walker left out then reads as in plain sight, issue 280)
  if ((sum.left || 0) > 20 && !(sum.stopped > 0)) { bad++; console.log(`  the walkers' rays were stopped by nothing: ${sum.left} walkers left out, no ray to them met a wall or the ground (the solids cast against are wrong)`); }
  const M = x => (x / Math.max(1, drawn) / 1e6).toFixed(2), C = x => Math.round(x / Math.max(1, drawn));
  console.log(`${bad ? 'FAIL' : 'ok  '} vis    ${city} ${size} ${process.env.TIER || 'high'}: ${drawn} frames at ${views.length - skipped} stops (${skipped} with no answer), ${bad} stops with a difference${bad ? ` (the worst ${worst} pixels)` : ''}; ` +
    `a frame ${M(sum.ut)}M triangles and ${C(sum.uc)} draws without the gates, ${M(sum.gt)}M and ${C(sum.gc)} with; ${sum.left || 0} of ${sum.walkers || 0} walkers within 450 m left out as hidden, ${sum.plain || 0} of them in plain sight; ${Math.round(sum.hidden / Math.max(1, views.length - skipped))} of ${sum.gated} static meshes hidden on average`);
  if (errors.length) console.log('page errors:', errors.slice(0, 3).join(' | '));
  await b.close();
  process.exit(bad || errors.length ? 1 : 0);
})();
