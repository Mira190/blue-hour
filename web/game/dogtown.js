// The town cut down to what a dog at the Scramble can see (?dog=1). The map's scene is made for somebody who may go anywhere in it, and what is far
// off, behind the street's walls, was still walked, sorted and sent each frame: the night's lamps of squares a kilometre away, Ginza's hero blocks,
// a river, every lamp post in the city in one draw. Taken out once, behind the loader: his ground is some eighty metres across, and from his height
// the first row of buildings is the horizon, save for the tall ones.
//   OEDogTown.trim(THREE, world, x, z, base, near)    everything still that is beyond `near` metres of (x, z) and too low to be seen over the first row; base: the street's height
/* global window */
window.OEDogTown = (() => {
  'use strict';
  const STILL = ['shadowStatic', 'oeStill', 'oeTree', 'oeVis', 'oeNoOcc'];
  const still = o => { for (let k = o; k; k = k.parent) { if (k.userData.whole || k.userData.person || k.userData.slots) return false; if (STILL.some(s => k.userData[s]) || /^(hero|night|inland)/.test(k.name)) return true; } return false; };
  // (a thing is kept if its top stands over the line from his eye across a roof 30 m up at 60 m: half as high as it is far)
  const RISE = 0.45, OVER = /^scramble_(fine_)?x_(rail|rail_steel|rail_web|sleeper|ballast|fastening|trough|insulator)$/; // (and what lies on top of the viaduct, over his head)
  function trim(THREE, world, x, z, base, near) {
    const out = { gone: 0, cut: 0, cells: 0 }, ball = new THREE.Sphere(), box = new THREE.Box3(), m = new THREE.Matrix4(), L = [];
    const far = (cx, cz, r, top, bottom) => { const d = Math.hypot(cx - x, cz - z) - r; return d > near && top - bottom < Math.max(0, d) * RISE; };
    world.updateMatrixWorld(true);
    world.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) L.push(o); });
    for (const o of L) {
      const g = o.geometry, P = g && g.attributes.position; if (!P) continue;
      if (o.userData.arena) { // (the squares of buildings, which come and go as he does: asked of each as it comes, batch.js)
        o.userData.only = c => { const b = c.geometry.boundingBox; if (!b) return true; b.getBoundingSphere(ball); return !far(ball.center.x, ball.center.z, ball.radius, b.max.y, base); }; out.cells = o.userData.arena().cells; continue;
      }
      if (!still(o) || o.children.length) continue;
      if (OVER.test(o.name)) { o.removeFromParent(); out.gone++; continue; }
      if (o.isInstancedMesh) { few(o); continue; }
      if (o.isBatchedMesh) { o.computeBoundingBox(); if (o.boundingBox.isEmpty()) continue; box.copy(o.boundingBox).applyMatrix4(o.matrixWorld); }
      else { if (!g.boundingBox) { if (!P.array) continue; g.computeBoundingBox(); } box.copy(g.boundingBox).applyMatrix4(o.matrixWorld); }
      // (the nearest of it on the ground, by its box)
      const dx = Math.max(box.min.x - x, 0, x - box.max.x), dz = Math.max(box.min.z - z, 0, z - box.max.z), d = Math.hypot(dx, dz);
      if (d > near && box.max.y - base < d * RISE) { o.removeFromParent(); out.gone++; continue; }
      if (!o.isBatchedMesh && Math.max(box.max.x - box.min.x, box.max.z - box.min.z) > near * 2.5) part(o, P, g);
    }
    // one shape in many places, the whole city's in one draw: those near enough moved to the front, and the rest not counted
    function few(o) {
      const n = o.count, own = Object.values(o.geometry.attributes).filter(a => a.isInstancedBufferAttribute); if (o.instanceMatrix.usage === THREE.DynamicDrawUsage || !o.instanceMatrix.array || own.some(a => !a.array)) return;
      const g = o.geometry; if (!g.boundingSphere) { if (!g.attributes.position.array) return; g.computeBoundingSphere(); }
      const keep = []; for (let i = 0; i < n; i++) { o.getMatrixAt(i, m); ball.copy(g.boundingSphere).applyMatrix4(m.premultiply(o.matrixWorld)); if (!far(ball.center.x, ball.center.z, ball.radius, ball.center.y + ball.radius, base)) keep.push(i); }
      if (keep.length === n) return; if (!keep.length) { o.removeFromParent(); out.gone++; return; }
      const move = a => { const s = a.itemSize; keep.forEach((i, k) => { for (let c = 0; c < s; c++) a.array[k * s + c] = a.array[i * s + c]; }); a.needsUpdate = true; };
      move(o.instanceMatrix); if (o.instanceColor && o.instanceColor.array) move(o.instanceColor); for (const a of own) if (!a.trimmed) { a.trimmed = true; move(a); }
      o.count = keep.length; o.boundingSphere = null; o.computeBoundingSphere(); out.cut += n - keep.length;
    }
    // one mesh over the whole city: the triangles that are near enough, over the same vertices
    function part(o, P, g) {
      if (!P.array || (g.index && !g.index.array) || g.groups.length || Array.isArray(o.material)) return;
      const I = g.index ? g.index.array : null, n = I ? I.length : P.count, p = P.array, s = P.isInterleavedBufferAttribute ? 0 : P.itemSize; if (!s || P.normalized) return;
      const E = o.matrixWorld.elements, keep = []; for (let t = 0; t < n; t += 3) { const v = (I ? I[t] : t) * s, a = p[v], b = p[v + 1], c = p[v + 2], X = E[0] * a + E[4] * b + E[8] * c + E[12], Y = E[1] * a + E[5] * b + E[9] * c + E[13], Z = E[2] * a + E[6] * b + E[10] * c + E[14]; if (!far(X, Z, 0, Y, base)) for (let k = 0; k < 3; k++) keep.push(I ? I[t + k] : t + k); }
      if (keep.length > n * 0.9) return; if (!keep.length) { o.removeFromParent(); out.gone++; return; }
      const q = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); q.setIndex(keep); Object.assign(q.userData, g.userData);
      const b = new THREE.Box3(), v3 = new THREE.Vector3(); for (const i of keep) b.expandByPoint(v3.fromArray(p, i * s)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); o.geometry = q; out.cut += (n - keep.length) / 3;
    }
    return out;
  }
  return { trim };
})();
