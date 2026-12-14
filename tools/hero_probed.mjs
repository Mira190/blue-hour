// A hero level is walked on through the patch its drawn ground was probed into (cities/<id>/hero_floor.json,
// tools/hero_ground_probe.js, pipeline/hero_floor.py), so a level built again with its ground moved and not probed again is
// walked at the old ground: Miyamasu's east exit bus apron, its islands raised 14 to 17 cm on 11 December and the walk
// on the road's level across them (issue 341). Read from the models alone, no browser: at each cell of each level's probed
// grid, the top of its ground meshes (*ground_*, as the probe's ray and game.js heroCover take them) against the probed
// height. Fails on a level where more than MAXC cells (4) part by more than OFF_M (0.03): built again, not probed again.
// A level whose floor is its own (hero[].floor) is walked from what it draws, never through a patch, and is not asked.
//   node tools/hero_probed.mjs            (LEVELS=miyamasu, SHOW=n: the n worst cells)
import fs from 'fs';
import path from 'path';
import { MeshoptDecoder } from '../pipeline/vendor/meshoptimizer/meshopt_decoder.mjs';
import { readGlb, local, mul } from './glb_read.mjs';

const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname)), CITY = process.argv[2] || 'shibuya';
const OFF_M = 0.03, MAXC = 4, ONLY = process.env.LEVELS ? process.env.LEVELS.split(',') : null, SHOW = +(process.env.SHOW || 5);
const D = path.join(ROOT, 'web', 'data', CITY), G = JSON.parse(fs.readFileSync(path.join(D, 'game.json')));
const FL = path.join(ROOT, 'cities', CITY, 'hero_floor.json');
if (!fs.existsSync(FL)) { console.log(`ok   ${CITY}: no hero level's ground probed`); process.exit(0); }
const grids = Object.fromEntries(JSON.parse(fs.readFileSync(FL)).map(g => [g.id, g]));
await MeshoptDecoder.ready;
let fails = 0, asked = 0;
for (const h of G.hero || []) {
  const g = grids[h.id];
  if (!g || h.floor || (ONLY && !ONLY.includes(h.id))) continue;
  asked++;
  // the level's ground triangles, in the map's x, y (north) and z (up)
  const glb = readGlb(path.join(D, h.glb)), tris = [];
  const walk = (i, M) => {
    const n = glb.json.nodes[i], W = mul(M, local(n)), name = `${n.name || ''} ${n.mesh != null ? glb.json.meshes[n.mesh].name || '' : ''}`;
    if (n.mesh != null && /(^|_)ground_/.test(name)) {
      for (const p of glb.json.meshes[n.mesh].primitives) {
        const pos = glb.read(p.attributes.POSITION), idx = p.indices != null ? glb.read(p.indices, true) : null, m = idx ? idx.length : pos.length / 3;
        const P = k => { const q = (idx ? idx[k] : k) * 3, X = pos[q], Y = pos[q + 1], Z = pos[q + 2]; return [W[0] * X + W[4] * Y + W[8] * Z + W[12], -(W[2] * X + W[6] * Y + W[10] * Z + W[14]), W[1] * X + W[5] * Y + W[9] * Z + W[13]]; };
        for (let k = 0; k + 2 < m; k += 3) tris.push([...P(k), ...P(k + 1), ...P(k + 2)]);
      }
    }
    for (const c of n.children || []) walk(c, W);
  };
  for (const r of glb.json.scenes[glb.json.scene || 0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  // the top of them at each probed cell's point (its corner: the probe's sample, x0 + i * cell)
  const { nx, ny, cell, x0, y0, z } = g, top = new Float64Array(nx * ny).fill(-Infinity);
  for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of tris) {
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 1e-12) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / cell));
    const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - y0) / cell)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - y0) / cell));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + i * cell, py = y0 + j * cell, l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den;
      if (l1 < -1e-6 || l2 < -1e-6 || l1 + l2 > 1 + 1e-6) continue;
      const v = l1 * az + l2 * bz + (1 - l1 - l2) * cz, k = j * nx + i;
      if (v > top[k]) top[k] = v;
    }
  }
  let both = 0;
  const off = [];
  for (let k = 0; k < nx * ny; k++) {
    if (z[k] == null || top[k] === -Infinity) continue;
    both++;
    const d = top[k] - z[k] / 100;
    if (Math.abs(d) > OFF_M) off.push({ x: x0 + (k % nx) * cell, y: y0 + Math.floor(k / nx) * cell, d });
  }
  off.sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
  const where = off.slice(0, SHOW).map(o => `(${o.x}, ${o.y}) ${o.d > 0 ? '+' : ''}${(o.d * 100).toFixed(1)} cm`).join(', ');
  if (off.length > MAXC) {
    fails++;
    console.log(`FAIL ${CITY} ${h.id}: its model's ground parts from its probed patch in ${off.length} of ${both} cells by more than ${OFF_M * 100} cm (${where}): built again and not probed again (tools/hero_ground_probe.js export, pipeline/hero_floor.py)`);
  } else console.log(`ok   ${CITY} ${h.id}: its model's ground is its probed patch: ${off.length} of ${both} cells over ${OFF_M * 100} cm${off.length ? ` (${where})` : ''}`);
}
if (!fails) console.log(`ok   ${CITY}: every hero level walked through a patch probed from its model as it is (${asked} levels)`);
process.exit(fails ? 1 : 0);
