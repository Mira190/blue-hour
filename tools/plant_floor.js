// Your soles on the floor when the body stands under it (game.js plant): you put at the ground's height 8 cm under a
// raised floor (Hachiko Square, where budget1 on train-5's runner found a foot 4.4 cm in the paving at frame 3's approach),
// planted once, and each foot's lowest skin measured against the floor under it. plant() asked for the floor from 5 cm
// over the body, saw none 8 cm above, and left the soles in the ground. Exports probe(p) -> a list of what failed; run by
// tools/walk_play.js (part 1).
const AT = [377.39, -1031.36];
async function probe(p) {
  const r = await p.evaluate(at => {
    const g = window.__game, me = g.player, nav = g.nav, f = nav.floorAt(at[0], at[1], nav.terrain(at[0], at[1]) + 0.5);
    if (!f) return { err: 'no floor at the spot' };
    const was = [me.x, me.y, me.z, me.rig.root.position.x, me.rig.root.position.y, me.rig.root.position.z];
    me.x = at[0]; me.y = at[1]; me.z = f.z - 0.08;
    me.rig.root.position.set(at[0], me.z, -at[1]); me.rig.root.updateMatrixWorld(true);
    g.plantOnce(me.rig); me.rig.root.updateMatrixWorld(true);
    let low = Infinity; const v = new THREE.Vector3();
    me.rig.root.traverse(o => { if (!o.isSkinnedMesh) return; const pos = o.geometry.attributes.position; for (let i = 0; i < pos.count; i += 3) { o.getVertexPosition ? o.getVertexPosition(i, v) : v.fromBufferAttribute(pos, i); v.applyMatrix4(o.matrixWorld); if (v.y < low) low = v.y; } });
    [me.x, me.y, me.z] = was; me.rig.root.position.set(was[3], was[4], was[5]);
    return { floor: f.z, low };
  }, AT);
  if (r.err) return [r.err];
  const deep = r.floor - r.low;
  console.log(`plant_floor: you 8 cm under the floor ${r.floor.toFixed(3)}, planted: the lowest sole ${(-deep * 100).toFixed(1)} cm from it`);
  return deep > 0.02 ? [`a body 8 cm under its floor planted once: a sole ${(deep * 100).toFixed(1)} cm in the floor (${r.floor.toFixed(2)})`] : [];
}
module.exports = { probe };
