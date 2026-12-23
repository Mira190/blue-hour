// Signal poles and walk posts that stand in a road's lanes (within its drawn width, any road, not
// just the one they serve), per city: the owner found one out in the lanes at Shibuya. And those in the way of a bus's
// nose as it turns: 6 m ahead of its middle and the 1.5 m it brakes by, along the way it points at each place on its way
// across, on the turns between two streets buses take (a bus stopped at one every time it turned at junction 1974, L67).
//   xvfb-run -a node tools/pole_lanes.js shibuya [shinjuku ...]
const { chromium } = require('playwright');
const HALF = { motorway: 7, trunk: 6, primary: 6, secondary: 5, tertiary: 4.5, residential: 3.5, unclassified: 3, living_street: 2.5 };
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  let bad = 0;
  for (const city of process.argv.slice(2)) {
    const p = await b.newPage({ viewport: { width: 640, height: 400 } });
    await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'low'); } catch (e) { /* storage blocked */ } });
    await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1#play-${city}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction('window.__game && window.__game.junctions && window.__game.junctions.heads', null, { timeout: 600000 });
    const r = await p.evaluate(HALF => {
      const g = window.__game, H = g.junctions.heads, net = g.roadNet, out = [];
      for (const [kind, L] of [['signal', H.list], ['walk', H.peds]]) for (const o of L) {
        const q = net.nearest(o.x, o.y, 10, o.z, 3);
        const l = net.L[q ? q.line : 0], half = q ? (l.cw ? l.cw / 2 : HALF[l.c] || 3.5) : 0; // (its surveyed carriageway where the map has one, as the page draws it: OEStreets.widthOf)
        if (q && q.d < half - 0.2) out.push(`${kind} ${o.x.toFixed(1)},${o.y.toFixed(1)} ${q.d.toFixed(1)} m from a ${l.c}'s middle (half its carriageway ${half.toFixed(1)} m)${o.a.j.scramble ? ' (scramble)' : ''}`);
      }
      const NOSE = 7.5, HW = 1.36, JN = g.junctions, nose = []; // (m: half a bus and its step; half its width and the 0.1 m it keeps)
      let turns = 0;
      for (const j of JN.J) if (!j.rail && j.mid == null) for (const a of j.arms) {
        if (!a.in || !net.L[a.line].bus) continue;
        const near = [...H.list, ...H.peds].filter(o => Math.hypot(o.x - j.x, o.y - j.y) < 60);
        if (!near.length) continue;
        JN.armAt(a.line, a.end);
        for (const e of JN.exits(a)) if (net.L[e.m.line].bus) for (const W of e.ways || []) {
          turns++;
          for (const o of near) for (let i = 0; i + 3 < W.length; i += 2) {
            const tx = W[i + 2] - W[i], ty = W[i + 3] - W[i + 1], n = Math.hypot(tx, ty) || 1, dx = o.x - W[i], dy = o.y - W[i + 1], f = (dx * tx + dy * ty) / n;
            if (f > 0 && f < NOSE && Math.abs(dx * ty - dy * tx) / n < HW) { nose.push(`post ${o.x.toFixed(1)},${o.y.toFixed(1)} ${f.toFixed(1)} m ahead of a bus's middle, junction ${j.id} arm ${a.i} to ${e.m.i}`); break; }
          }
        }
      }
      return { n: H.list.length + H.peds.length, out, nose, turns };
    }, HALF);
    console.log(`${city}: ${r.out.length} of ${r.n} in a road's lanes`);
    for (const l of r.out.slice(0, 12)) console.log('  ' + l);
    console.log(`${city}: ${r.nose.length} in the way of a bus's nose (${r.turns} ways a bus takes across a junction)`);
    for (const l of r.nose.slice(0, 12)) console.log('  ' + l);
    if (!r.turns) { console.log('FAIL no way a bus takes was read'); bad++; }
    bad += r.out.length + r.nose.length;
    await p.close();
  }
  await b.close();
  console.log(bad ? 'FAIL' : 'ok   no signal pole or walk post in a road\'s lanes or a bus\'s way');
  process.exit(bad ? 1 : 0);
})();
