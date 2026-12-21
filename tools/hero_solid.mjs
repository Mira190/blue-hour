// What a hero level draws as a building's face and the game's solids do not hold (issue 249), read from the models and
// buildings.json alone, no browser. The camera keeps its lens off what the solids hold (nav.clearFraction), and the
// walkers, the guide and the crowd are stopped by them: a face drawn outside them can have the lens, a person or the guide
// behind it. Scramble Square's window layer (`scramblesq_win_scrsq`, its north-east tent) stood 3.5 m out from what its
// solids held, 36 m up over SKY's street hall, because the pass that wrote the base's solids (cities/shibuya/scrsq_base.py)
// cut every band by the hall's keep, not only the overhang's; tools/nav_gaps.js found it from a few camera places only.
//
// For each level (game.json hero[], or LEVELS=id,id), every triangle of its window layers (`*_win_*`: the glass a level
// draws over a building's face) is sampled at its corners, its middle and its edges' middles, and each point higher than
// 2 m over the ground is measured against the solids at its height (buildings.json s[]: a ring between base+min and
// base+top). A point more than TOL m (0.6) outside every solid is a gap. Prints each mesh's points, its gaps and the worst;
// exits 1 on any gap.
//   node tools/hero_solid.mjs            (LEVELS=scramblesq TOL=0.6)
import fs from 'fs';
import path from 'path';
import { MeshoptDecoder } from '../pipeline/vendor/meshoptimizer/meshopt_decoder.mjs';
import { readGlb, local, mul } from './glb_read.mjs';

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname)), D = path.join(ROOT, 'web', 'data', 'shibuya');
const TOL = +(process.env.TOL || 0.6), ONLY = process.env.LEVELS ? process.env.LEVELS.split(',') : null;
const G = JSON.parse(fs.readFileSync(path.join(D, 'game.json'))), B = JSON.parse(fs.readFileSync(path.join(D, 'buildings.json')));
await MeshoptDecoder.ready;

// the solids by height: [x0, y0, x1, y1, z0, z1, ring (metres, flat)]
const solids = B.s.map(s => { const r = s[4].map(v => v / 10); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); } return [x0, y0, x1, y1, (s[1] + s[2]) / 10, (s[1] + s[3]) / 10, r]; });
const inside = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const edgeD = (r, x, y) => { let d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[j], ay = r[j + 1], dx = r[i] - ax, dy = r[i + 1] - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0; d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return d; };
// how far outside every solid at its height a point stands (0 inside one); only solids within reach are asked
// (looked up by cells of 40 m, each solid in every cell it reaches: every point against every solid took 50 s of the checks)
const cells = new Map(), CW = 40;
const file = s => { for (let i = Math.floor((s[0] - 5) / CW); i <= Math.floor((s[2] + 5) / CW); i++) for (let j = Math.floor((s[1] - 5) / CW); j <= Math.floor((s[3] + 5) / CW); j++) { const k = i * 1e5 + j, l = cells.get(k); if (l) l.push(s); else cells.set(k, [s]); } };
solids.forEach(file);
const outside = (x, y, z) => { let d = Infinity; for (const s of cells.get(Math.floor(x / CW) * 1e5 + Math.floor(y / CW)) || []) { if (z < s[4] - 0.05 || z > s[5] + 0.05 || x < s[0] - 5 || x > s[2] + 5 || y < s[1] - 5 || y > s[3] + 5) continue; if (inside(s[6], x, y)) return 0; d = Math.min(d, edgeD(s[6], x, y)); } return d; };
// ... and the hero levels' own boxes (game.hero[].boxes [x, y, heading, half length, half width, z0, z1]: walls of the
// collision world that nothing draws, game.js), as solids of the same kind
for (const h of G.hero || []) for (const [x, y, hd, hl, hw, z0, z1] of h.boxes || []) {
  const fx = Math.sin(hd), fy = Math.cos(hd), r = [];
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) r.push(x + fx * hl * u - fy * hw * v, y + fy * hl * u + fx * hw * v);
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < 8; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); }
  file([x0, y0, x1, y1, z0, z1, r]);
}
// ... and the landmarks' solid meshes, as nav holds them (web/game/navcells.js raster): each mesh but a decal or one marked
// solid: false fills, in each 2 m cell of the frame its triangles reach, the heights from its lowest point there to its
// highest, 0.3 m more each way (the Ginza line's station is a landmark, its window layer drawn over it)
const S0 = JSON.parse(fs.readFileSync(path.join(D, 'scene.json'))), FX = S0.frame.x[0], FY = S0.frame.y[1], CELL = 2;
const LM = JSON.parse(fs.readFileSync(path.join(D, 'landmarks.json'))), lmCells = new Map(), ck = (c, r) => r * 100000 + c;
for (const m of LM.meshes || []) {
  const mat = (LM.materials || {})[m.material] || {};
  if (mat.decal || mat.solid === false) continue;
  const p = m.position, idx = m.index, mine = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const e = Math.max(Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]), Math.hypot(p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]), Math.hypot(p[c] - p[b], p[c + 1] - p[b + 1], p[c + 2] - p[b + 2]));
    const n = Math.max(1, Math.ceil(e / 1.0));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const u = i / n, v = j / n, w = 1 - u - v, x = p[a] * w + p[b] * u + p[c] * v, y = p[a + 1] * w + p[b + 1] * u + p[c + 1] * v, z = p[a + 2] * w + p[b + 2] * u + p[c + 2] * v;
      const k = ck(Math.floor((x - FX) / CELL), Math.floor((FY - y) / CELL)), q = mine.get(k);
      if (q) { if (z < q[0]) q[0] = z; if (z > q[1]) q[1] = z; } else mine.set(k, [z, z]);
    }
  }
  for (const [k, q] of mine) { const l = lmCells.get(k); if (l) l.push(q[0] - 0.3, q[1] + 0.3); else lmCells.set(k, [q[0] - 0.3, q[1] + 0.3]); }
}
// (held by a landmark: a cell within TOL of the point holds its height)
const byLandmark = q => {
  const c = Math.floor((q[0] - FX) / CELL), r = Math.floor((FY - q[1]) / CELL);
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const l = lmCells.get(ck(c + dc, r + dr)); if (!l) continue;
    const bx0 = FX + (c + dc) * CELL, by1 = FY - (r + dr) * CELL, dx = Math.max(bx0 - q[0], 0, q[0] - bx0 - CELL), dy = Math.max(by1 - CELL - q[1], 0, q[1] - by1);
    if (Math.hypot(dx, dy) > TOL) continue;
    for (let i = 0; i < l.length; i += 2) if (q[2] >= l[i] - TOL && q[2] <= l[i + 1] + TOL) return true;
  }
  return false;
};
// the ground, as nav.js reads it (terrain's cells), to leave out what stands at a person's height over the street
const S = JSON.parse(fs.readFileSync(path.join(D, 'scene.json'))), t = G.terrain, raw = Buffer.from(t.data, 'base64'), H = new Float64Array(raw.length / 2);
for (let i = 0; i < H.length; i++) H[i] = raw.readInt16LE(i * 2) * t.scale;
const terrain = (x, y) => { const c = Math.max(0, Math.min(t.nx - 1.001, (x - S.frame.x[0]) / t.cell)), r = Math.max(0, Math.min(t.ny - 1.001, (S.frame.y[1] - y) / t.cell)), c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0, a = H[r0 * t.nx + c0], b = H[r0 * t.nx + c0 + 1], d = H[(r0 + 1) * t.nx + c0], e = H[(r0 + 1) * t.nx + c0 + 1]; return fc + fr <= 1 ? a + fc * (b - a) + fr * (d - a) : e + (1 - fc) * (d - e) + (1 - fr) * (b - e); };

let bad = 0;
for (const h of G.hero || []) {
  if (ONLY && !ONLY.includes(h.id)) continue;
  const glb = readGlb(path.join(D, h.glb)), per = new Map();
  const walk = (i, M) => {
    const n = glb.json.nodes[i], W = mul(M, local(n)), name = n.mesh != null ? glb.json.meshes[n.mesh].name || n.name || '' : '';
    if (n.mesh != null && /(^|_)win_/.test(name)) {
      const key = name.replace(/_c-?\d+(_-?\d+)?$/, ''); let e = per.get(key); if (!e) per.set(key, e = { n: 0, gaps: 0, worst: null });
      for (const p of glb.json.meshes[n.mesh].primitives) {
        const pos = glb.read(p.attributes.POSITION), idx = p.indices != null ? glb.read(p.indices, true) : null, m = idx ? idx.length : pos.length / 3;
        const P = k => { const q = (idx ? idx[k] : k) * 3, X = pos[q], Y = pos[q + 1], Z = pos[q + 2]; return [W[0] * X + W[4] * Y + W[8] * Z + W[12], -(W[2] * X + W[6] * Y + W[10] * Z + W[14]), W[1] * X + W[5] * Y + W[9] * Z + W[13]]; };
        for (let k = 0; k + 2 < m; k += 3) {
          const a = P(k), b = P(k + 1), c = P(k + 2), mid = (u, v) => u.map((x, i) => (x + v[i]) / 2);
          for (const q of [a, b, c, mid(a, b), mid(b, c), mid(c, a), a.map((x, i) => (x + b[i] + c[i]) / 3)]) {
            if (q[2] < terrain(q[0], q[1]) + 2) continue;
            e.n++; const d = outside(q[0], q[1], q[2]);
            if (d > TOL && byLandmark(q)) continue;
            if (d > TOL) { if (process.env.DUMP) console.log('gap', key, q.map(v => v.toFixed(1)).join(' '), d.toFixed(2)); e.gaps++; if (!e.worst || d > e.worst[0]) e.worst = [d, q]; }
          }
        }
      }
    }
    for (const c of n.children || []) walk(c, W);
  };
  for (const r of glb.json.scenes[glb.json.scene || 0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  for (const [k, e] of per) {
    if (e.gaps) bad++;
    console.log(`${e.gaps ? 'FAIL' : 'ok  '} ${h.id} ${k}: ${e.n} points, ${e.gaps} more than ${TOL} m outside the solids${e.worst ? `; the worst ${e.worst[0].toFixed(2)} m at (${e.worst[1].map(v => v.toFixed(1)).join(', ')})` : ''}`);
  }
}
console.log(bad ? `hero solids: ${bad} window layer(s) drawn outside what the game's solids hold (issue 249)` : 'hero solids: every hero level\'s window layers within the game\'s solids');
process.exit(bad ? 1 : 0);
