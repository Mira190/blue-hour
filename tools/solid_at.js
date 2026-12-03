// What the game's solids hold at points (game coordinates), asked of the page's own nav: free (no building or landmark
// solid in a 0.3 m circle over 0.2 m), which building, a landmark's hit. For checking a static reading against the page
// (tools/hero_solid.mjs, issue 249).   PORT=8800 xvfb-run -a node tools/solid_at.js "x,y,z;x,y,z"
'use strict';
const { open } = require('./cam_jumps');
const P = (process.argv[2] || '').split(';').filter(Boolean).map(q => q.split(',').map(Number));
(async () => {
  const { b, p } = await open('shibuya', { width: 640, height: 400 });
  const R = await p.evaluate(P => P.map(([x, y, z]) => { const n = window.__game.nav; return { at: [x, y, z], free: n.free(x, y, z - 0.1, z + 0.1, 0.3), building: n.buildingId ? n.buildingId(x, y) : null, landmark: n.landmarkHit ? n.landmarkHit(x, y, z - 0.1, z + 0.1) : null, top: n.buildingTop ? n.buildingTop(x, y) : null }; }), P);
  for (const r of R) console.log(JSON.stringify(r));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
