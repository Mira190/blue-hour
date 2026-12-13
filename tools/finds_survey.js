// The field notebook's finds placed against what is drawn (docs/FINDS.md "Placing"). For authoring: given rough spots
// (from photographs and open data), the walk is set out and each spot is asked of the drawn world itself, a ray down
// through the meshes for the ground under it and level rays round it for the walls and posts near it, so that a thing
// set on the ground, a wall or a post is set on what the player sees, never on the walking grid alone (AGENTS.md, "The
// walking grid is not the picture").
//   xvfb-run -a node tools/finds_survey.js spots.json [out.json]
//   spots.json: [{ id, at: [x, y], up?: m over the ground for the level rays (1.4), r?: how far they look (8) }], or typed:
//     { type: 'ground' | 'top' (from) | 'wall' (z, deg, r) | 'pole' (z: the height the post is measured at), id, at }
// Writes, for each: { id, at, ground: { z, mesh } (the first drawn thing straight down), nav: { floor, walk }, rays:
// [{ deg (0 north, clockwise), d, p: [x, y, z], n: [nx, ny, nz], mesh }] }
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const [,, spotsFile, outFile = '/tmp/finds-survey.json'] = process.argv;
const spots = JSON.parse(fs.readFileSync(spotsFile, 'utf8'));
(async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 960, height: 600 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('bh-onboard', '1'); localStorage.setItem('bh-walk-intro', '1'); localStorage.setItem('bh-quality', 'high'); } catch (e) { /* storage blocked */ } });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('page error:', String(e).slice(0, 300)));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game', null, { timeout: 600000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2500); await p.keyboard.press('Space'); await p.waitForTimeout(1600);
  await p.waitForSelector('#gt-walk-go', { state: 'visible', timeout: 600000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => window.__game.walkStart({ t: 'blue', w: 'clear' }));
  await p.waitForFunction(() => window.__game.player && window.__game.player.rig, null, { timeout: 400000 });
  await p.waitForTimeout(8000); await p.keyboard.press('Space'); await p.waitForTimeout(3000);
  const out = [];
  for (const s of spots) {
    const r = await p.evaluate(async s => {
      const g = window.__game, THREE = window.THREE, rc = new THREE.Raycaster();
      const far = !window.__fsLast || Math.hypot(window.__fsLast[0] - s.at[0], window.__fsLast[1] - s.at[1]) > 25; // (a spot near the last: the world round it is already made)
      if (far) { g.spawn([s.at[0] + 1.5, s.at[1] + 1.5]); window.__fsLast = s.at; for (let i = 0; i < 60; i++) { g.frame(0.05); await new Promise(q => setTimeout(q, 40)); } }
      const meshes = [];
      g.world.traverse(q => {
        if (!q.isMesh || q.isSkinnedMesh || q.isInstancedMesh || !q.geometry || !q.geometry.attributes.position || !q.geometry.attributes.position.array) return;
        for (let o = q; o; o = o.parent) if (!o.visible) return;
        const m = [].concat(q.material)[0]; if (m && m.transparent && m.opacity < 0.5) return;
        meshes.push(q);
      });
      const name = o => { const n = []; for (let q = o; q && n.length < 3; q = q.parent) if (q.name) n.push(q.name); return n.join('<'); };
      const t = g.nav.terrain(s.at[0], s.at[1]);
      if (s.type) return ask(s);
      function ask(s) { // (a typed question: the ground, a top under a height, a face along a heading, a post's middle and radius)
        const down = (x, y, from) => { rc.set(new THREE.Vector3(x, from, -y), new THREE.Vector3(0, -1, 0)); rc.far = 40; return rc.intersectObjects(meshes, false).slice(0, 5).map(h => ({ z: +h.point.y.toFixed(3), mesh: name(h.object) })); };
        const tz = g.nav.terrain(s.at[0], s.at[1]);
        if (s.type === 'ground') { const hs = down(s.at[0], s.at[1], tz + 30); const near = hs.filter(h => Math.abs(h.z - tz) < 3); const z = near.length ? near[0].z : null; const w = z != null && g.nav.walk(s.at[0], s.at[1], z + 0.3); return { id: s.id, type: s.type, at: s.at, z, hits: hs, walk: !!(w && w.ok), floor: (g.nav.floorAt(s.at[0], s.at[1], (z ?? tz) + 1) || {}).z }; }
        if (s.type === 'top') { const hs = down(s.at[0], s.at[1], s.from); return { id: s.id, type: s.type, at: s.at, z: hs.length ? hs[0].z : null, hits: hs }; }
        if (s.type === 'wall') { const a = s.deg * Math.PI / 180; rc.set(new THREE.Vector3(s.at[0], s.z ?? (tz + 1.4), -s.at[1]), new THREE.Vector3(Math.sin(a), 0, -Math.cos(a))); rc.far = s.r || 8; const h = rc.intersectObjects(meshes, false)[0]; if (!h) return { id: s.id, type: s.type, hit: null }; const n = h.face.normal.clone().transformDirection(h.object.matrixWorld); return { id: s.id, type: s.type, p: [+h.point.x.toFixed(3), +(-h.point.z).toFixed(3), +h.point.y.toFixed(3)], n: [+n.x.toFixed(3), +(-n.z).toFixed(3), +n.y.toFixed(3)], mesh: name(h.object), d: +h.distance.toFixed(3) }; }
        if (s.type === 'pole') { const P = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, o = new THREE.Vector3(s.at[0] + Math.sin(a) * 0.6, s.z, -(s.at[1] + Math.cos(a) * 0.6)); rc.set(o, new THREE.Vector3(-Math.sin(a), 0, Math.cos(a))); rc.far = 0.6; const h = rc.intersectObjects(meshes, false)[0]; if (h) P.push([h.point.x, -h.point.z, name(h.object)]); }
          if (P.length < 8) return { id: s.id, type: s.type, n: P.length };
          const cx = P.reduce((q, p) => q + p[0], 0) / P.length, cy = P.reduce((q, p) => q + p[1], 0) / P.length, r = P.reduce((q, p) => q + Math.hypot(p[0] - cx, p[1] - cy), 0) / P.length;
          return { id: s.id, type: s.type, c: [+cx.toFixed(3), +cy.toFixed(3)], r: +r.toFixed(4), n: P.length, mesh: P[0][2] }; }
        return { id: s.id, why: 'type?' };
      }
      rc.set(new THREE.Vector3(s.at[0], t + 30, -s.at[1]), new THREE.Vector3(0, -1, 0)); rc.far = 60;
      const hs = rc.intersectObjects(meshes, false).slice(0, 4).map(h => ({ z: +h.point.y.toFixed(3), mesh: name(h.object) }));
      const z0 = hs.length ? hs[hs.length - 1].z : t;
      // (the ground: the lowest of the first hits that is near the terrain; the first hit may be an awning)
      const gz = (hs.find(h => Math.abs(h.z - t) < 3) || hs[0] || { z: t }).z;
      const f = g.nav.floorAt(s.at[0], s.at[1], gz + 1), w = g.nav.walk(s.at[0], s.at[1], gz + 0.3);
      const rays = [];
      for (let deg = 0; deg < 360; deg += 15) {
        const a = deg * Math.PI / 180, dir = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));
        rc.set(new THREE.Vector3(s.at[0], gz + (s.up ?? 1.4), -s.at[1]), dir); rc.far = s.r ?? 8;
        const h = rc.intersectObjects(meshes, false)[0];
        if (!h) continue;
        const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3();
        rays.push({ deg, d: +h.distance.toFixed(3), p: [+h.point.x.toFixed(3), +(-h.point.z).toFixed(3), +h.point.y.toFixed(3)], n: [+n.x.toFixed(3), +(-n.z).toFixed(3), +n.y.toFixed(3)], mesh: name(h.object) });
      }
      return { id: s.id, at: s.at, terrain: +t.toFixed(3), down: hs, ground: gz, nav: { floor: f && +f.z.toFixed(3), kind: f && f.kind, walk: !!w.ok }, rays };
    }, s);
    console.log(r.type ? JSON.stringify(r) : JSON.stringify({ id: r.id, ground: r.ground, nav: r.nav, down: r.down.map(h => `${h.z}:${h.mesh}`).join(' '), rays: r.rays.length }));
    out.push(r);
  }
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  await b.close();
})();
