// Where a hero level's paving meets another level's or the game's own ground: the drawn top (a ray straight down through
// what is drawn, never a person) against what the walk stands on there (nav.floorAt). Over each level laid on the ground
// (one with a lift: its paving drawn over the game's ground), lines a metre apart both ways are walked at 0.25 m, and where
// the levels that say they are drawn there (h.cover) change between two samples, every 2 cm across it. A fault is a point
// where the walk stands more than FLOAT_M over what is drawn, or more than SINK_M under it: the guide's own bounds
// (tools/guide_way.js). Found by guide5 on main's run 841: on f6-lift-to-tanaka the guide stood 6.3 cm over the ground at
// 522.41,-1074.21, a slot 2 to 6 cm wide between Miyamasu's planks and SKY's forecourt where only the game's ground is
// drawn, and both levels read their floor over it (game.js h.height).
//   python3 -m http.server 8800 --directory web &
//   node tools/hero_seam.js                     every level laid on the ground; exits 1 on a fault
//   node tools/hero_seam.js <x> <y> [half m]    lines across one place, every 2 cm (the levels round it)
const { chromium } = require('playwright');
const FLOAT_M = 0.06, SINK_M = 0.08, JOINT = 0.025; // (the guide's bounds and his footprint: tools/guide_way.js)
const [,, X, Y, HALF = '1.2'] = process.argv;
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 400 } });
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); localStorage.setItem('bh-walk-intro', '1'); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&vis=off${process.env.QUERY || ""}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  await p.evaluate(async () => { const g = window.__game; if (g.lateReady) await g.lateReady(); g.walkStart({ t: 'blue', w: 'clear' }); if (g.dlg && g.dlg.open) g.dlg.quit(); });
  const levels = await p.evaluate(() => (window.__game.G.hero || []).filter(h => h.lift && h.at && h.r).map(h => ({ id: h.id, at: h.at, r: h.r })));
  // (you put at a place, and the levels laid on the ground round it let come: a level is fetched as you near it)
  const goTo = async (x, y) => {
    await p.evaluate(([x, y]) => { const g = window.__game, f = g.nav.floorAt(x, y, 60); g.player.x = x; g.player.y = y; g.player.z = f ? f.z : Math.max(0, g.nav.terrain(x, y)); }, [x, y]);
    for (let k = 0; k < 150; k++) {
      const s = await p.evaluate(([x, y]) => { const g = window.__game; g.advance(0.1); const near = (g.G.hero || []).filter(h => h.lift && h.at && Math.hypot(x - h.at[0], y - h.at[1]) < h.r); return { ready: near.length > 0 && near.every(h => h.shown && h.height), line: near.map(h => `${h.id} ${h.shown ? 'shown' : '-'}`).join(', ') }; }, [x, y]);
      if (s.ready) return true;
      if (k % 15 === 14) console.log(`  waiting for the levels at ${x.toFixed(0)},${y.toFixed(0)}: ${s.line}`);
      await p.waitForTimeout(2000);
    }
    return false;
  };
  const sweep = (o) => p.evaluate(({ x0, y0, x1, y1, line, coarse, fine, FLOAT_M, SINK_M, JOINT, inst }) => {
    const g = window.__game, THREE = window.THREE, nav = g.nav, rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
    const meshes = [];
    g.world.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || (q.isInstancedMesh && !inst) || !q.geometry || !q.geometry.attributes.position) return; for (let o = q; o; o = o.parent) if (!o.visible) return; meshes.push(q); });
    const H = g.hero && g.hero(); if (H && H.group) H.group.traverse(q => { if (q.isMesh && !q.isSkinnedMesh && !meshes.includes(q)) { for (let o = q; o; o = o.parent) if (!o.visible) return; meshes.push(q); } });
    // (each mesh's bounds in 4 m cells of the map: a ray is cast at the meshes over its point only, not the whole city's)
    const CELL = 4, idx = new Map(), bb = new THREE.Box3();
    const sp = new THREE.Sphere();
    // (by the sphere the ray itself tests a mesh by, three.js Mesh.raycast: a level's mesh carried a box that did not hold its
    // paving, and its packed numbers give no box of their own; one with no sphere is asked by every ray)
    for (const m of meshes) { m.updateMatrixWorld(); const s = m.geometry.boundingSphere;
      if (!s || !isFinite(s.radius)) { (idx.get('big') || idx.set('big', []).get('big')).push(m); continue; }
      sp.copy(s).applyMatrix4(m.matrixWorld); bb.min.set(sp.center.x - sp.radius, sp.center.y - sp.radius, sp.center.z - sp.radius); bb.max.set(sp.center.x + sp.radius, sp.center.y + sp.radius, sp.center.z + sp.radius); if (bb.max.x - bb.min.x > 400 || bb.max.z - bb.min.z > 400) { (idx.get('big') || idx.set('big', []).get('big')).push(m); continue; }
      for (let i = Math.floor(bb.min.x / CELL); i <= Math.floor(bb.max.x / CELL); i++) for (let j = Math.floor(-bb.max.z / CELL); j <= Math.floor(-bb.min.z / CELL); j++) { const k = i + ',' + j; (idx.get(k) || idx.set(k, []).get(k)).push(m); } }
    const over = (x, y) => (idx.get(Math.floor(x / CELL) + ',' + Math.floor(y / CELL)) || []).concat(idx.get('big') || []);
    const lv = (g.G.hero || []).filter(h => h.lift && h.shown && h.height && h.cover);
    const key = (x, y) => lv.map(h => (h.cover(x, y) ? 1 : 0)).join('');
    const FOOT = [[0, 0]].concat(...[JOINT / 2, JOINT].map(r => [...Array(16)].map((_, k) => [r * Math.cos(k * Math.PI / 8), r * Math.sin(k * Math.PI / 8)]))); // (rings at half and the whole of it, sixteen ways: eight at the whole passed beside a plank's 30 cm end 1.2 cm off)
    const faults = []; let n = 0, worst = 0;
    const at = (x, y) => {
      const f = nav.floorAt(x, y, Math.max(0, nav.terrain(x, y)) + 1.5);
      if (!f || f.z == null || f.kind !== 'ground') return;
      if (nav.room && !nav.room(x, y, f.z, 0.1)) return; // (inside a wall's foot, a rail or a post: nobody stands there, nor is it walked on)
      // (the top drawn within a joint's width of the point, eight ways round and at it, that is nearest the walk: what a paw rests
      // on, as tools/guide_way.js reads it. The highest stood a point beside a plinth on the plinth)
      let hit = null;
      for (const [ox, oy] of FOOT) {
        rc.set(new THREE.Vector3(x + ox, f.z + 0.6, -(y + oy)), dn); rc.far = 1.5;
        for (const h of rc.intersectObjects(over(x + ox, y + oy), false)) if (!hit || Math.abs(h.point.y - f.z) < Math.abs(hit.point.y - f.z)) hit = h; // (every top down the ray: a plank's end under a wall's foot is under the foot's top)
        if (hit && f.z - hit.point.y <= FLOAT_M && f.z - hit.point.y >= -SINK_M) break; // (in bounds at the point itself: the rest of the footprint is not asked)
      }
      if (!hit) return;
      const d = f.z - hit.point.y; n++;
      if (Math.abs(d) > Math.abs(worst)) worst = d;
      if (d > FLOAT_M || d < -SINK_M) faults.push([+x.toFixed(3), +y.toFixed(3), +f.z.toFixed(3), +hit.point.y.toFixed(3), +d.toFixed(3), lv.filter(h => h.cover(x, y)).map(h => `${h.id} ${h.height(x, y) == null ? '-' : h.height(x, y).toFixed(3)}`).join(' ') || 'no level']);
    };
    // (a line walked at `coarse`; where the levels drawn there change, every `fine` across the change)
    const walk = (ax, ay, ux, uy, len) => {
      let pk = null;
      for (let t = 0; t <= len + 1e-9; t += coarse) {
        const x = ax + ux * t, y = ay + uy * t, k = key(x, y);
        if (pk !== null && k !== pk) for (let s = t - coarse - fine * 3; s <= t + fine * 3; s += fine) at(ax + ux * s, ay + uy * s);
        pk = k;
      }
    };
    for (let y = y0; y <= y1; y += line) walk(x0, y, 1, 0, x1 - x0);
    for (let x = x0; x <= x1; x += line) walk(x, y0, 0, 1, y1 - y0);
    // (at the worst place, every mesh down the ray, drawn or not, with its line of parents: what is there)
    const all = []; let rootW = g.world; while (rootW.parent) rootW = rootW.parent;
    if (faults.length) { const f = faults.reduce((a, b) => (Math.abs(b[4]) > Math.abs(a[4]) ? b : a)); const every = []; rootW.traverse(q => { if (q.isMesh && q.geometry && q.geometry.attributes.position && !q.isSkinnedMesh) every.push(q); }); rc.set(new THREE.Vector3(f[0], f[2] + 0.6, -f[1]), dn); rc.far = 1.5;
      for (const h of rc.intersectObjects(every, false)) { const chain = []; let hid = false; for (let o = h.object; o; o = o.parent) { chain.push(o.name || o.type); if (!o.visible) hid = true; } all.push(`${h.point.y.toFixed(3)} ${hid ? 'hidden' : 'shown'} ${chain.slice(0, 5).join(' < ')}${meshes.includes(h.object) ? ' [listed' + (over(f[0], f[1]).includes(h.object) ? ', in cell]' : ', NOT in cell]') : ' [NOT listed]'}`); } }
    return { n, worst: +worst.toFixed(3), faults, levels: lv.map(h => h.id), all };
  }, Object.assign({ FLOAT_M, SINK_M, JOINT, inst: !!process.env.INST }, o));
  let bad = 0;
  // (a fault is the walk on the air over what is drawn: a level's floor reaching past its paving, issue 284. The walk under
  // something drawn, a wall's foot or a plinth with no solid of the walk's round it, is listed apart: another fault, of
  // the solids, not of the paving's edge)
  const report = (name, r) => {
    const group = list => { const runs = []; for (const f of list) { const q = runs.find(u => Math.hypot(u.at[0] - f[0], u.at[1] - f[1]) < 0.6); if (q) { q.n++; q.at = [f[0], f[1]]; if (Math.abs(f[4]) > Math.abs(q.worst[4])) q.worst = f; } else runs.push({ at: [f[0], f[1]], n: 1, worst: f }); } return runs; };
    const air = group(r.faults.filter(f => f[4] > 0)), under = group(r.faults.filter(f => f[4] < 0));
    const line = u => `     ${u.worst[0]},${u.worst[1]}: the walk ${u.worst[2]} over a drawn ${u.worst[3]} (${u.worst[4] > 0 ? 'on the air' : 'under it'} ${Math.abs(u.worst[4])} m; ${u.worst[5]}), ${u.n} points`;
    console.log(`${air.length ? 'FAIL' : 'ok  '} ${name}: ${r.n} points across the seams of ${r.levels.join(', ') || 'no level'}${air.length ? `; the walk on the air over what is drawn in ${air.length} places:` : ', the walk never on the air over what is drawn'}`);
    for (const u of air.slice(0, 25)) console.log(line(u));
    if (under.length) { console.log(`     (and under something drawn with no solid round it, in ${under.length} places: the solids' fault, not the paving's)`); for (const u of under.slice(0, 10)) console.log(line(u)); }
    if (r.all && r.all.length) console.log('     down the ray at the worst: ' + r.all.join(' | '));
    if (air.length) bad++;
  };
  // (places: x,y[;x,y...] in the first argument, or x y; each walked across every 2 cm within HALF m)
  const places = X == null ? [] : X.includes(',') ? X.split(';').map(s => s.split(',').map(Number)) : [[+X, +Y]];
  if (places.length) for (const [x, y] of places) {
    const h = +(X.includes(',') ? Y || HALF : HALF);
    if (!(await goTo(x, y))) console.log('  (the levels there never came)');
    report(`round ${x},${y}`, await sweep({ x0: x - h, y0: y - h, x1: x + h, y1: y + h, line: 0.1, coarse: 0.02, fine: 0.02 }));
  } else for (const L of levels) {
    if (!(await goTo(L.at[0], L.at[1]))) { console.log(`FAIL ${L.id}: the level never came`); bad++; continue; }
    console.log(`  ${L.id}: its level shown, sweeping ${2 * L.r} m square`);
    report(L.id, await sweep({ x0: L.at[0] - L.r, y0: L.at[1] - L.r, x1: L.at[0] + L.r, y1: L.at[1] + L.r, line: +(process.env.LINE || 1), coarse: +(process.env.COARSE || 0.25), fine: 0.02 }));
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
