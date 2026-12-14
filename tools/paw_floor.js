// The guide's paws on the floor (companion.js onSoles), held where learning loop's phase sweep found them in it: at frame
// 2's Stop by Hachiko (378.37, -1031.66), his paws 3.1 to 4.0 cm into the paving at 0.375 to 0.875 of his trot. He is
// made, put there, posed through twenty phases of his walk, his trot and his idle (companion.js posed: the clip at that
// share of its length, then planted as his frame plants him), and every vertex of his paws measured against the floor
// under it. His paws were held by their twelve lowest points as bound; in a trot the pad rolls and the paw's edge went
// lower. Exports probe(p) -> a list of what failed; run by tools/walk_play.js (part 1).
const AT = [378.37, -1031.66];
async function probe(p) {
  const r = await p.evaluate(async at => {
    const g = window.__game, nav = g.nav, gd = g.G.story && g.G.story.episodes[0].guide;
    let d = g.guideMade ? g.guideMade() : null;
    if (!d) d = gd && g.makeGuide(gd);
    if (!d) return { err: 'no guide' };
    for (let i = 0; i < 600 && !d.ready; i++) await new Promise(r => setTimeout(r, 100));
    if (!d.ready || !d.posed) return { err: 'the guide not ready, or no posed()' };
    d.place(at[0], at[1], 0.5, true);
    const root = d.root || (d.model && d.model.parent) || null;
    if (!root) return { err: 'no root' };
    const paws = [];
    root.traverse(o => { if (!o.isSkinnedMesh || /guard|outer|whisker/i.test(`${o.name} ${(o.material && o.material.name) || ''}`)) return; const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight; if (!si) return; for (let i = 0; i < o.geometry.attributes.position.count; i++) { let bi = -1, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k); } } const b = o.skeleton.bones[bi]; if (b && /^(lower_f|foot)|paw/i.test(b.name)) paws.push([o, i]); } });
    const v = new THREE.Vector3(); let worst = Infinity, where = '';
    for (const clip of ['walk', 'trot', 'idle']) for (let k = 0; k < 20; k++) {
      if (!d.posed(clip, k / 20)) continue;
      root.updateMatrixWorld(true);
      for (const [o, i] of paws) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); const f = nav.floorAt(v.x, -v.z, v.y + 0.3); if (!f || f.z - v.y > 0.3) continue; const dd = v.y - f.z; if (dd < worst) { worst = dd; where = `${clip} at ${(k / 20).toFixed(2)}`; } }
    }
    return { worst, where, n: paws.length };
  }, AT);
  if (r.err) return [`the guide's paws: ${r.err}`];
  console.log(`paw_floor: the guide by Hachiko through his walk, trot and idle: his paws' lowest ${(r.worst * 100).toFixed(1)} cm from the floor (${r.where}; ${r.n} vertices)`);
  return r.worst < -0.02 ? [`a paw ${(-r.worst * 100).toFixed(1)} cm in the floor, ${r.where}`] : [];
}
module.exports = { probe };
