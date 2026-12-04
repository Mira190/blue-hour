// What the game's solids hold at points (game coordinates), asked of the page's own nav: free (no building or landmark
// solid in a 0.3 m circle over 0.2 m), which building, a landmark's hit, and the floor nav stands a walker on beside the
// floor as drawn (a ray down through the meshes). For checking a static reading against the page
// (tools/hero_solid.mjs, issue 249).   PORT=8800 xvfb-run -a node tools/solid_at.js "x,y,z;x,y,z"
'use strict';
const { open } = require('./cam_jumps');
const P = (process.argv[2] || '').split(';').filter(Boolean).map(q => q.split(',').map(Number));
(async () => {
  const { b, p } = await open('shibuya', { width: 640, height: 400 });
  // (the hero levels round the first point drawn, as nav_gaps.js waits for them)
  await p.evaluate(async P => {
    const g = window.__game, [x, y] = P[0];
    g.player.x = x; g.player.y = y; g.player.z = g.nav.terrain(x, y); g.advance(0.3);
    for (let i = 0; i < 240; i++) { const H = g.hero && g.hero(), st = H ? H.state() : []; if (st.length && st.every(L => L.state !== 'loading' && L.fine !== 'loading')) break; g.advance(0.05); await new Promise(r => setTimeout(r, 250)); }
  }, P);
  // (and the floor as drawn: a ray down from 2 m over the point through every visible mesh that is not a person, a sprite
  // or a line, AGENTS.md "The walking grid is not the picture"; beside nav's floor there)
  const R = await p.evaluate(P => { const g = window.__game, n = g.nav, T = window.THREE, rc = new T.Raycaster(), set = [];
    g.world.traverseVisible(o => { if ((o.isMesh || o.isInstancedMesh) && !o.isSkinnedMesh && !o.isSprite && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.array) set.push(o); });
    return P.map(([x, y, z]) => { rc.set(new T.Vector3(x, z + 2, -y), new T.Vector3(0, -1, 0)); rc.far = 6; const h = rc.intersectObjects(set, false).find(q => !q.object.material || q.object.material.depthWrite !== false); const f = n.floorAt(x, y, z + 0.3);
      return { at: [x, y, z], free: n.free(x, y, z - 0.1, z + 0.1, 0.3), building: n.buildingId ? n.buildingId(x, y) : null, landmark: n.landmarkHit ? n.landmarkHit(x, y, z - 0.1, z + 0.1) : null, top: n.buildingTop ? n.buildingTop(x, y) : null,
        navFloor: f ? +f.z.toFixed(3) : null, drawnFloor: h ? +h.point.y.toFixed(3) : null, drawnBy: h ? h.object.name : null }; }); }, P);
  for (const r of R) console.log(JSON.stringify(r));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
