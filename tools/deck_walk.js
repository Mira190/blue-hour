// Can a walker stand on a deck drawn over a road (issue 212)? buildings.json `decks` are solids raised over a
// surveyed carriageway and drawn as a deck (buildings-geo.js deck(): its walkway on a slab SLAB over the underside);
// their stairs are landmarks (cities/shibuya/city.py deck_stairs). For each deck this samples its walkway on a 2 m grid
// inside its outline, a metre in from its edge, and asks the walking world what a walker standing there would stand on
// (nav.floorAt from just over the walkway) and whether they may stand there (nav.walk). A deck whose walkway is no
// floor, or where a walker may not stand, is a dead end at the head of its stairs. Exits 1 when a deck within the
// deck has under MIN (0.8) of its walkway walkable, or when a walker cannot go from the foot of しぶにしデッキ's stair
// up onto it and along its walkway. tools/walk_play.js runs it in the walk's first part (check.sh walk1).
//   PORT=8800 xvfb-run -a node tools/deck_walk.js        MIN=0.8
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { startPlay } = require('./start_play');
const B = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'web', 'data', 'shibuya', 'buildings.json'), 'utf8'));
const MIN = +(process.env.MIN || 0.8), SLAB = 0.9;
const inside = (r, x, y) => { let c = false; for (let i = 0, j = r.length / 2 - 1; i < r.length / 2; j = i++) { const xi = r[2 * i], yi = r[2 * i + 1], xj = r[2 * j], yj = r[2 * j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const edgeDist = (r, x, y) => { let d = 1e9; const n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = r[2 * i], ay = r[2 * i + 1], bx = r[2 * j], by = r[2 * j + 1], vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / L)); d = Math.min(d, Math.hypot(ax + t * vx - x, ay + t * vy - y)); } return d; };
function deckList() {
  const decks = (B.decks || []).map(si => {
    const s = B.s[si], ring = s[4].map(q => q / 10), z = (s[1] + s[2]) / 10 + SLAB;
    const xs = ring.filter((_, i) => i % 2 === 0), ys = ring.filter((_, i) => i % 2 === 1);
    const pts = [];
    for (let x = Array.from(xs).reduce((m, v) => Math.min(m, v), Infinity) + 1; x < Array.from(xs).reduce((m, v) => Math.max(m, v), -Infinity); x += 2) for (let y = Array.from(ys).reduce((m, v) => Math.min(m, v), Infinity) + 1; y < Array.from(ys).reduce((m, v) => Math.max(m, v), -Infinity); y += 2) if (inside(ring, x, y) && edgeDist(ring, x, y) > 1) pts.push([+x.toFixed(2), +y.toFixed(2)]);
    return { si, z: +z.toFixed(2), pts, c: [(Array.from(xs).reduce((m, v) => Math.min(m, v), Infinity) + Array.from(xs).reduce((m, v) => Math.max(m, v), -Infinity)) / 2, (Array.from(ys).reduce((m, v) => Math.min(m, v), Infinity) + Array.from(ys).reduce((m, v) => Math.max(m, v), -Infinity)) / 2] };
  }).filter(d => d.pts.length);
  return decks;
}

// the check, in a page already playing the walk (tools/walk_play.js, its first part): returns the failures
async function deckWalk(p, say = console.log) {
  const decks = deckList();
  let bad = 0;
  for (const d of decks) {
    const r = await p.evaluate(d => {
      const g = window.__game, out = { floor: 0, walk: 0, n: d.pts.length, under: [], why: [] };
      g.spawn(d.c); for (let i = 0; i < 4; i++) g.frame(0.05);
      for (const [x, y] of d.pts) {
        const f = g.nav.floorAt(x, y, d.z + 0.6);
        const on = f && Math.abs(f.z - d.z) < 0.4;
        if (on) out.floor++; else if (out.under.length < 3) out.under.push([x, y, f ? +f.z.toFixed(2) : null]);
        const w = on ? g.nav.walk(x, y, d.z) : null;
        if (w && w.ok) out.walk++;
        else if (w && out.why.length < 4) out.why.push([x, y, w.why]);
      }
      return out;
    }, d);
    const fail = r.walk / r.n < MIN;
    if (fail) bad++;
    say(`${fail ? 'FAIL' : 'ok  '} deck ${d.si} at (${d.c.map(v => v.toFixed(0)).join(', ')}), walkway ${d.z} m: ${r.floor} of ${r.n} points a floor at it, ${r.walk} a walker may stand on${r.under.length ? `; e.g. ${r.under.map(q => `(${q[0]}, ${q[1]}) floor ${q[2]}`).join(', ')}` : ''}${r.why.length ? `; refused: ${r.why.map(q => `(${q[0]}, ${q[1]}) ${q[2]}`).join(', ')}` : ''}`);
  }
  // the way up: from the foot of a deck's stair, up the flight, along its walkway to the deck's edge and onto it,
  // a quarter metre at a time from the floor of the step before (as a walker goes): where a step is refused, a dead end
  const ROUTES = [{ name: "しぶにしデッキ from its stair, along its mapped walkway (OpenStreetMap w1333409445's footway)", way: [[379.6, -1118.3], [378.8, -1116.4], [370.0, -1102.8], [364.9, -1104.3], [359.1, -1106.2], [361.9, -1115.3], [364.3, -1121.2], [390.9, -1125.9], [403.5, -1120.4]] }];
  for (const R of ROUTES) {
    const r = await p.evaluate(way => {
      const g = window.__game; g.spawn(way[0]); for (let i = 0; i < 4; i++) g.frame(0.05);
      let f = g.nav.floorAt(way[0][0], way[0][1], g.nav.terrain(way[0][0], way[0][1]) + 1.5), z = f ? f.z : 0, gone = 0, top = z;
      for (let k = 1; k < way.length; k++) {
        const [x0, y0] = way[k - 1], [x1, y1] = way[k], l = Math.hypot(x1 - x0, y1 - y0), m = Math.ceil(l / 0.25);
        for (let i = 1; i <= m; i++) {
          const x = x0 + (x1 - x0) * i / m, y = y0 + (y1 - y0) * i / m, w = g.nav.walk(x, y, z);
          if (!w.ok) return { ok: false, at: [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2)], why: w.why, gone: +gone.toFixed(1) };
          z = w.z; top = Math.max(top, z); gone += l / m;
        }
      }
      return { ok: true, gone: +gone.toFixed(1), z: +z.toFixed(2), top: +top.toFixed(2) };
    }, R.way);
    if (!r.ok) bad++;
    say(r.ok ? `ok   ${R.name}: walked ${r.gone} m, up to ${r.top} m, ending on the deck at ${r.z} m` : `FAIL ${R.name}: stopped after ${r.gone} m at (${r.at.join(', ')}): ${r.why}`);
  }
  return bad;
}

if (require.main === module) (async () => {
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  p.on('pageerror', e => console.log(`pageerror: ${String(e).slice(0, 300)}`));
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); localStorage.setItem('bh-onboard', JSON.stringify({ done: 1 })); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?walk=1&overture=0#play-shibuya`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction('window.__game && window.__game.flyover', null, { timeout: 900000 });
  await startPlay(p, { asIs: true });
  const bad = await deckWalk(p);
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

module.exports = { deckWalk };
