// The online layer's seed for a place (web/data/shibuya/online.json; docs/ONLINE.md "The seed"), measured from the
// page as it is drawn: the anchors a paper note is tied to (the top rail of the guard rails round the Scramble) and a
// sticker is put on (the poles), each found in the hero level's own meshes (never the walking grid: AGENTS.md, "The
// walking grid is not the picture"), and the walks the faint walkers replay, recorded from the crowd's own walkers
// crossing the Scramble. The notes themselves are written by hand in the same file and kept; their anchors are named
// by the place each stands at, so a note keeps its anchor when the anchors are measured again (nearest of its kind).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/online_seed.js [--walks]        (anchors always; --walks records the walks again)
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const FILE = path.join(__dirname, '..', 'web/data/shibuya/online.json');
const PORT = process.env.PORT || 8800;
async function main() {
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const p = await (await b.newContext({ viewport: { width: 960, height: 600 } })).newPage();
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'high'); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.evaluate(() => sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'blue', w: 'clear' })));
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => document.getElementById('game-stage').classList.contains('walk-on'), null, { timeout: 900000, polling: 1000 });
  await p.waitForFunction(() => { const h = window.__game.hero(); return h && h.levels.some(L => L.h.id === 'scramble' && L.state === 'shown'); }, null, { timeout: 600000, polling: 1000 }).catch(() => console.log('(the scramble level never said shown: measured as it is)'));
  await p.waitForTimeout(3000);
  await run(p, { walks: process.argv.includes('--walks') });
  await b.close();
}
// measured on a page already out on the walk (a harness may hand its own)
async function run(p, opts = {}) {
  const seed = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const got = await p.evaluate(area => {
    const g = window.__game, T = window.THREE, V = new T.Vector3(), out = { poles: [], rails: [], meshes: {} };
    const pts = { pole: [], guard: [] };
    // (a hero level's meshes of one material are one BatchedMesh (web/batch.js): each instance its own range of the
    // vertices and its own matrix)
    const M = new T.Matrix4(), MW = new T.Matrix4();
    g.world.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || !o.geometry || !o.geometry.attributes.position || !o.geometry.attributes.position.array) return;
      const m = /metal_(pole|guard)/.exec(o.name || '') || /metal_(pole|guard)/.exec((o.material && o.material.name) || '');
      if (!m) return;
      out.meshes[o.name] = (out.meshes[o.name] || 0) + 1;
      o.updateMatrixWorld(true);
      const a = o.geometry.attributes.position;
      // (and along every edge of a triangle, a point each 0.25 m: a rail's beam is a long box, its vertices at its ends only)
      const I = o.geometry.index, A = new T.Vector3(), B = new T.Vector3();
      const keep = (x, y, z) => { if (Math.hypot(x - area.at[0], y - area.at[1]) <= area.r) pts[m[1]].push([x, y, z]); };
      const put = (v0, n, i0, ni, W) => {
        for (let i = v0; i < v0 + n; i++) { V.fromBufferAttribute(a, i).applyMatrix4(W); keep(V.x, -V.z, V.y); }
        if (!I) return;
        for (let t = i0; t + 2 < i0 + ni; t += 3) for (let e = 0; e < 3; e++) {
          A.fromBufferAttribute(a, I.getX(t + e)).applyMatrix4(W); B.fromBufferAttribute(a, I.getX(t + (e + 1) % 3)).applyMatrix4(W);
          const L = A.distanceTo(B), k = Math.floor(L / 0.25);
          for (let j = 1; j < k; j++) { V.lerpVectors(A, B, j / k); keep(V.x, -V.z, V.y); }
        }
      };
      if (o.isBatchedMesh) { const n = o.instanceCount != null ? o.instanceCount : o._instanceInfo.length; for (let i = 0; i < n; i++) { const R = o.getGeometryRangeAt(o.getGeometryIdAt(i)); o.getMatrixAt(i, M); put(R.vertexStart, R.vertexCount, R.indexStart, R.indexCount, MW.multiplyMatrices(o.matrixWorld, M)); } }
      else put(0, a.count, 0, I ? I.count : 0, o.matrixWorld);
    });
    const ground = (x, y, z) => { const f = g.nav.floorAt(x, y, z + 0.5); return f ? f.z : null; };
    const cell = 0.35, key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
    // poles: a cell column tall and narrow
    const cols = new Map();
    for (const q of pts.pole) { const k = key(q[0], q[1]); let c = cols.get(k); if (!c) cols.set(k, c = { n: 0, sx: 0, sy: 0, lo: 1e9, hi: -1e9 }); c.n++; c.sx += q[0]; c.sy += q[1]; c.lo = Math.min(c.lo, q[2]); c.hi = Math.max(c.hi, q[2]); }
    const poles = [...cols.values()].filter(c => c.hi - c.lo > 2.6).map(c => ({ x: c.sx / c.n, y: c.sy / c.n, lo: c.lo, hi: c.hi }));
    // (merge cells of one pole)
    const P = [];
    for (const c of poles.sort((a, b) => b.hi - b.lo - (a.hi - a.lo))) if (!P.some(d => Math.hypot(d.x - c.x, d.y - c.y) < 0.8)) P.push(c);
    for (const c of P) {
      const gz = ground(c.x, c.y, c.lo + 1); if (gz == null || Math.abs(gz - c.lo) > 0.6) continue;
      // the pole's radius, from its own vertices of the shaft: over its footing's plate (to half a metre up, wider) and
      // under four metres (a lamp's arm, a sign)
      const band = pts.pole.filter(q => Math.hypot(q[0] - c.x, q[1] - c.y) < 0.3 && q[2] > gz + 0.5 && q[2] < gz + 4);
      if (band.length < 4) continue;
      const cx = band.reduce((s, q) => s + q[0], 0) / band.length, cy = band.reduce((s, q) => s + q[1], 0) / band.length;
      const r = band.reduce((s, q) => Math.max(s, Math.hypot(q[0] - cx, q[1] - cy)), 0);
      if (r > 0.2 || r < 0.02) continue;
      out.poles.push({ x: cx, y: cy, z: gz, r });
    }
    // rails: cells whose top is a hand's height over the ground; their top rail's line by its neighbours
    const tops = new Map();
    for (const q of pts.guard) { const k = key(q[0], q[1]); let c = tops.get(k); if (!c) tops.set(k, c = { top: -1e9, lo: 1e9, xs: [] }); c.top = Math.max(c.top, q[2]); c.lo = Math.min(c.lo, q[2]); c.xs.push(q); }
    for (const c of tops.values()) {
      const top = c.xs.filter(q => q[2] > c.top - 0.06); const x = top.reduce((s, q) => s + q[0], 0) / top.length, y = top.reduce((s, q) => s + q[1], 0) / top.length;
      const gz = ground(x, y, c.top - 0.6); if (gz == null) continue;
      const h = c.top - gz; if (h < 0.7 || h > 1.25) continue;
      if (c.lo - gz < 0.2) continue; // (a post's cell: it reaches the ground; a paper is tied to the rail between the posts)
      out.rails.push({ x, y, z: gz, top: c.top });
    }
    return out;
  }, seed.area);
  console.log(`measured: ${got.poles.length} poles, ${got.rails.length} rail cells (${Object.keys(got.meshes).length} meshes)`);
  // rails: the line through each cell's neighbours, an anchor every 3.5 m, faced to the footway side (the side away from the carriageway)
  const rails = got.rails, anchors = [];
  const picked = [];
  for (const c of rails) {
    if (picked.some(d => Math.hypot(d.x - c.x, d.y - c.y) < 3.5)) continue;
    const nb = rails.filter(d => Math.hypot(d.x - c.x, d.y - c.y) < 1.2);
    if (nb.length < 3) continue;
    let sxx = 0, sxy = 0, syy = 0; const mx = nb.reduce((s, d) => s + d.x, 0) / nb.length, my = nb.reduce((s, d) => s + d.y, 0) / nb.length;
    for (const d of nb) { sxx += (d.x - mx) ** 2; sxy += (d.x - mx) * (d.y - my); syy += (d.y - my) ** 2; }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), along = [Math.cos(ang), Math.sin(ang)];
    if (sxx + syy < 0.05) continue; // (not a line)
    picked.push({ x: c.x, y: c.y, z: c.z, top: c.top, along });
  }
  // the side a person stands on: the side whose ground is a footway, not a carriageway
  const faced = await p.evaluate(list => list.map(a => {
    const g = window.__game, n = [-a.along[1], a.along[0]];
    // (what is drawn under each side, a metre and two out: paving, setts or tactile strips a footway; asphalt a road,
    // whether or not the walk's grid calls it a carriageway: a taxi lane by Hachiko Square is not one)
    const T = window.THREE, rc = new T.Raycaster(), dn = new T.Vector3(0, -1, 0);
    const grounds = []; g.world.traverse(o => { if (o.isMesh && /ground_(paver|sett|tact|asphalt)/.test(o.name || '')) grounds.push(o); });
    const under = (x, y) => { rc.set(new T.Vector3(x, a.z + 2, -y), dn); rc.far = 4; const h = rc.intersectObjects(grounds, false)[0]; return h ? (/asphalt/.test(h.object.name) ? -1 : 1) : 0; };
    const side = s => { let k = 0; for (const d of [1, 2]) { const x = a.x + n[0] * d * s, y = a.y + n[1] * d * s; const c = g.nav.carriageway ? g.nav.carriageway(x, y) : null; const f = g.nav.floorAt(x, y, a.z + 0.5); k += (c ? 0 : 2) + (f && Math.abs(f.z - a.z) < 0.4 ? 1 : 0) + 2 * under(x, y); } return k; };
    const s = side(1) >= side(-1) ? 1 : -1;
    return { face: Math.atan2(n[0] * s, n[1] * s), ok: Math.max(side(1), side(-1)) >= 4 };
  }), picked);
  console.log(`rails: ${rails.length} cells, ${picked.length} picked, ${faced.filter(f => f.ok).length} with a footway beside`);
  picked.forEach((a, i) => { if (faced[i].ok) anchors.push({ kind: 'paper', at: [+a.x.toFixed(2), +a.y.toFixed(2), +a.top.toFixed(2)], face: +faced[i].face.toFixed(3), ground: +a.z.toFixed(2) }); });
  const polesFaced = await p.evaluate(([list, c]) => list.map(q => { const dx = c[0] - q.x, dy = c[1] - q.y; return Math.atan2(dx, dy); }), [got.poles, seed.area.at]);
  got.poles.forEach((q, i) => { const f = polesFaced[i]; anchors.push({ kind: 'sticker', at: [+(q.x + Math.sin(f) * (q.r + 0.004)).toFixed(3), +(q.y + Math.cos(f) * (q.r + 0.004)).toFixed(3), +(q.z + 1.45).toFixed(2)], face: +f.toFixed(3), r: +q.r.toFixed(3), ground: +q.z.toFixed(2) }); });
  anchors.forEach((a, i) => { a.id = `${a.kind === 'paper' ? 'r' : 'p'}${String(i).padStart(3, '0')}`; });
  console.log(`anchors: ${anchors.filter(a => a.kind === 'paper').length} on rails, ${anchors.filter(a => a.kind === 'sticker').length} on poles`);
  // the hand-written notes keep their place: each to the nearest anchor of its kind (within 6 m), its at the anchor's
  for (const n of seed.notes || []) {
    if (n.kind === 'chalk') { const f = await p.evaluate(([x, y, z]) => { const r = window.__game.nav.floorAt(x, y, z + 1); return r ? r.z : null; }, n.at); if (f != null) n.at[2] = +f.toFixed(2); continue; }
    const a = anchors.filter(q => q.kind === n.kind).sort((u, v) => Math.hypot(u.at[0] - n.at[0], u.at[1] - n.at[1]) - Math.hypot(v.at[0] - n.at[0], v.at[1] - n.at[1]))[0];
    if (!a) { console.log(`FAIL note ${n.id}: no ${n.kind} anchor at all`); continue; }
    if (Math.hypot(a.at[0] - n.at[0], a.at[1] - n.at[1]) > 6) console.log(`note ${n.id}: its ${n.kind} anchor moved ${Math.hypot(a.at[0] - n.at[0], a.at[1] - n.at[1]).toFixed(1)} m, to the nearest there is`);
    n.anchor = a.id; n.at = a.at.slice();
  }
  seed.anchors = anchors;
  if (opts.walks) {
    // the crowd's walkers across the Scramble, a second at a time, for four minutes of the game's clock
    const rec = await p.evaluate(async area => {
      const g = window.__game, P = g.crowd.P, tr = new Map();
      for (let s = 0; s < 240; s++) {
        g.advance(1); // (the world stepped a second, nothing drawn)
        for (let i = 0; i < g.crowd.active; i++) { const q = P[i]; if (q.state !== 'walk' || Math.hypot(q.x - area.at[0], q.y - area.at[1]) > area.r - 5) continue; let t = tr.get(q); if (!t) tr.set(q, t = []); t.push([s, Math.round(q.x * 2) / 2, Math.round(q.y * 2) / 2]); }
        if (s % 10 === 9) await new Promise(r => setTimeout(r, 0));
      }
      return [...tr.values()];
    }, seed.area);
    const walks = rec.map(w => { const o = [], t0 = w[0][0]; for (const q of w) { if (o.length && q[0] - t0 - o[o.length - 1][0] > 1) break; o.push([q[0] - t0, q[1], q[2]]); } return o; })
      .filter(w => w.length >= 40 && Math.hypot(w[0][1] - w[w.length - 1][1], w[0][2] - w[w.length - 1][2]) > 35)
      .sort((a, c) => c.length - a.length).slice(0, 12);
    seed.walks = walks.map((pts, i) => ({ id: `s-w${i + 1}`, pts, hour: [1080, 1095, 1110, 1125, 1140, 1170][i % 6], sky: i % 3 === 1 ? 'rain' : 'clear' }));
    console.log(`walks: ${seed.walks.length} recorded (${seed.walks.map(w => w.pts.length).join(', ')} s)`);
  }
  fs.writeFileSync(FILE, JSON.stringify(seed, null, 1).replace(/\[\n\s+([-\d.]+),\n\s+([-\d.]+),\n\s+([-\d.]+)\n\s+\]/g, '[$1, $2, $3]') + '\n');
  console.log(`wrote ${FILE}`);
  return { anchors: anchors.length, walks: (seed.walks || []).length };
}
module.exports = { run };
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
