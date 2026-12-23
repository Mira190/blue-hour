// How far people are in one another, by the skin that is drawn: for a page, to be put in it whole (page.addInitScript({ path })).
// A point of one body is in another when the other's faces go round it (their winding number, over a half: it bears a skin
// open at the neck, and a coat over a shirt); it is as deep as the nearest of the other's points is far.
//   __room.bodies(rigs)      [{ name, rig }] -> what can be measured, posed as it stands now
//   __room.into(bodies)      -> [{ a, b, cm, n, at, by }] every two that are in each other, the deepest first (cm; n points)
'use strict';
window.__room = (() => {
  const CELL = 0.1, REACH = 0.3, key = (i, j, k) => (i + 512) * 1048576 + (j + 512) * 1024 + k + 512;
  function bodies(list) {
    const v = new THREE.Vector3(); return list.map(({ name, rig }) => {
      const P = [], F = [], O = [], root = rig.root; root.updateWorldMatrix(true, false); root.updateMatrixWorld(true); // (updateWorldMatrix leaves a skin where it was last drawn)
      root.traverse(o => { if (!o.isSkinnedMesh || !o.geometry.index) return; for (let q = o; q; q = q.parent) if (!q.visible) return; if ([].concat(o.material).every(m => m.visible === false || m.opacity === 0)) return;
        o.skeleton.update(); const at = P.length / 3, A = o.geometry.attributes.position, I = o.geometry.index; for (let i = 0; i < A.count; i++) { o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z); O.push(o, i); }
        const r = o.geometry.drawRange, e = Math.min(I.count, r.start + r.count); for (let i = r.start; i + 2 < e; i += 3) F.push(at + I.getX(i), at + I.getX(i + 1), at + I.getX(i + 2)); });
      const box = [9e9, 9e9, 9e9, -9e9, -9e9, -9e9], grid = new Map(), used = [...new Set(F)]; for (const i of used) { const c = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; for (let a = 0; a < 3; a++) { box[a] = Math.min(box[a], c[a]); box[a + 3] = Math.max(box[a + 3], c[a]); } const k = key(...c.map(x => Math.floor(x / CELL) % 512)); let g = grid.get(k); if (!g) grid.set(k, g = []); g.push(i); }
      return { name, O, P: Float64Array.from(P), F: Uint32Array.from(F), used, box, grid };
    }).filter(b => b.used.length);
  }
  function nearest(B, x, y, z) { const c = [x, y, z].map(q => Math.floor(q / CELL)), R = Math.ceil(REACH / CELL); let m = REACH * REACH; for (let r = 0; r <= R; r++) { if (m < ((r - 1) * CELL) ** 2) break; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { if (Math.max(Math.abs(i), Math.abs(j), Math.abs(k)) !== r) continue; const g = B.grid.get(key((c[0] + i) % 512, (c[1] + j) % 512, (c[2] + k) % 512)); if (g) for (const n of g) { const d = (B.P[n * 3] - x) ** 2 + (B.P[n * 3 + 1] - y) ** 2 + (B.P[n * 3 + 2] - z) ** 2; if (d < m) m = d; } } } return Math.sqrt(m); }
  function wind(B, x, y, z) { const { P, F } = B; let w = 0; for (let f = 0; f < F.length; f += 3) { const i = F[f] * 3, j = F[f + 1] * 3, k = F[f + 2] * 3, ax = P[i] - x, ay = P[i + 1] - y, az = P[i + 2] - z, bx = P[j] - x, by = P[j + 1] - y, bz = P[j + 2] - z, cx = P[k] - x, cy = P[k + 1] - y, cz = P[k + 2] - z, a = Math.sqrt(ax * ax + ay * ay + az * az), b = Math.sqrt(bx * bx + by * by + bz * bz), c = Math.sqrt(cx * cx + cy * cy + cz * cz); w += Math.atan2(ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx), a * b * c + (ax * bx + ay * by + az * bz) * c + (bx * cx + by * cy + bz * cz) * a + (cx * ax + cy * ay + cz * az) * b); } return w / (2 * Math.PI); }
  // (whose skin the deepest point is, and which bone's)
  function part(S, i) { const o = S.O[i * 2], k = S.O[i * 2 + 1], g = o.geometry.attributes; let m = 0; for (let j = 1; j < 4; j++) if (g.skinWeight.getComponent(k, j) > g.skinWeight.getComponent(k, m)) m = j; return `${S.name}'s ${o.skeleton.bones[g.skinIndex.getComponent(k, m)].name}`; }
  function into(L) {
    const out = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const A = L[i], B = L[j]; if ([0, 1, 2].some(a => A.box[a] > B.box[a + 3] || B.box[a] > A.box[a + 3])) continue; let cm = 0, n = 0, at = null, by = '';
      for (const [S, T] of [[A, B], [B, A]]) { const C = S.used.filter(p => [0, 1, 2].every(a => S.P[p * 3 + a] > T.box[a] && S.P[p * 3 + a] < T.box[a + 3])), step = Math.max(1, Math.floor(C.length / 150));
        for (let q = 0; q < C.length; q += step) { const p = C[q] * 3, x = S.P[p], y = S.P[p + 1], z = S.P[p + 2], d = nearest(T, x, y, z); if (d >= REACH || d < 0.01 || Math.abs(wind(T, x, y, z)) < 0.5) continue; n += step; if (d * 100 > cm) { cm = d * 100; at = [x, y, z].map(c => +c.toFixed(2)); by = part(S, C[q]); } } }
      if (n) out.push({ a: A.name, b: B.name, cm: +cm.toFixed(1), n, at, by }); }
    return out.sort((a, b) => b.cm - a.cm);
  }
  return { bodies, into };
})();
