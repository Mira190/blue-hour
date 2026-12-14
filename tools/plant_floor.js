// Your soles on the floor (game.js plant), held where the clip probe found them in it: the body put on a raised floor,
// posed through the walk's own frames standing and walking, planted after each as the game plants it, and every vertex
// of both feet (the toes' with the heels') measured against the floor. Three stops:
//   - Hachiko Square, the body 8 cm under its floor (set at the ground's height): plant() asked for the floor from 5 cm
//     over the body, saw none above, and left the soles 4.4 cm in the paving (budget1 on train-5's runner, frame 3's
//     approach);
//   - frame 1's Stop, where you take the picture: a toe 3.4 cm into the paving for two frames (budget1 on train-5's
//     runner, a slow one, whose frames fall on other moments of the clip);
//   - the sky lobby, a floor 16 m up (budget2, frame 4's talk, 7 cm).
// And a frame drawn without the world's step (a harness's hold, as a slow runner's frames fell at the Stop): planted
// before it is drawn (game.js, before the clip probe and the render). Exports probe(p) -> a list of what failed; run by
// tools/walk_play.js (part 1).
const STOPS = [
  { name: 'Hachiko Square', at: [377.39, -1031.36], z: null, under: 0.08 },
  { name: "frame 1's Stop", at: [364.88, -985.28], z: null, under: 0 },
  { name: 'the sky lobby', at: [527.05, -1078.12], z: 15.93, under: 0 },
];
async function probe(p) {
  const r = await p.evaluate(STOPS => {
    const g = window.__game, me = g.player, nav = g.nav, rig = me.rig, out = [];
    const was = { x: me.x, y: me.y, z: me.z, h: me.h, pos: rig.root.position.clone() };
    // (the vertices of the feet: bound most to a bone named for a foot or a toe)
    const feet = [];
    rig.root.traverse(o => {
      if (!o.isSkinnedMesh || !o.skeleton) return;
      const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, n = o.geometry.attributes.position.count;
      for (let i = 0; i < n; i++) { let bi = -1, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k); } } const b = o.skeleton.bones[bi]; if (b && /_(Foot|Toe0)$/.test(b.name)) feet.push([o, i]); }
    });
    const v = new THREE.Vector3();
    for (const S of STOPS) {
      const [x, y] = S.at, base = S.z != null ? S.z : nav.terrain(x, y), f = nav.floorAt(x, y, base + 0.3);
      if (!f) { out.push({ name: S.name, err: 'no floor' }); continue; }
      let worst = Infinity, at = '';
      for (const [mode, speed] of [['standing', 0], ['walking', 1.4]]) {
        for (let k = 0; k < 60; k++) {
          me.x = x; me.y = y; me.z = f.z - S.under; me.h = 0.4;
          rig.root.position.set(x, me.z, -y); rig.root.rotation.y = Math.PI - me.h;
          rig.animate(1 / 15, speed, 'ground', k / 15);
          g.plantOnce(rig);
          rig.root.updateMatrixWorld(true);
          for (const [o, i] of feet) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); const d = v.y - f.z; if (d < worst) { worst = d; at = `${mode}, frame ${k}`; } }
        }
      }
      out.push({ name: S.name, floor: f.z, worst, at, n: feet.length, soles: (rig.soleAt || []).length });
    }
    me.x = was.x; me.y = was.y; me.z = was.z; me.h = was.h; rig.root.position.copy(was.pos);
    return out;
  }, STOPS);
  // and a frame drawn without the world's step (held, as a harness holds it, and as a slow runner's frames fell at frame
  // 1's Stop): you put 6 cm under the floor there, standing, one frame drawn, and the feet measured as drawn
  const H = await p.evaluate(async at => {
    const g = window.__game, me = g.player, nav = g.nav, rig = me.rig, f = nav.floorAt(at[0], at[1], nav.terrain(at[0], at[1]) + 0.3);
    const was = { x: me.x, y: me.y, z: me.z, pos: rig.root.position.clone() };
    g.hold(true);
    me.x = at[0]; me.y = at[1]; me.z = f.z - 0.06; rig.root.position.set(at[0], me.z, -at[1]); rig.animate(1 / 15, 0, 'ground', 0.4);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    rig.root.updateMatrixWorld(true);
    let low = Infinity; const v = new THREE.Vector3();
    rig.root.traverse(o => { if (!o.isSkinnedMesh) return; const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i += 2) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); if (v.y < low) low = v.y; } });
    g.hold(false); me.x = was.x; me.y = was.y; me.z = was.z; rig.root.position.copy(was.pos);
    return { floor: f.z, worst: low - f.z };
  }, STOPS[1].at);
  console.log(`plant_floor: a frame drawn held, you 6 cm under the floor ${H.floor.toFixed(2)}: the lowest skin ${(H.worst * 100).toFixed(1)} cm from it`);
  // and walking: over a 3.3 cm step in the paving at the edge of the square's lift, as the game steps you (its own frame,
  // at a frame of 1/30 s and of 0.1 s, a slow runner's), every vertex of the feet against the floor under it, as the clip
  // probe judges it (budget1 on train-5's runner, frame 3's approach: 3.1 cm under, a foot measured by its lowest few)
  const W = [];
  for (const dt of [1 / 30, 0.1]) {
    await p.evaluate(() => { const g = window.__game, me = g.player; me.x = 362.5; me.y = -1024.4; me.z = g.nav.floorAt(me.x, me.y, g.nav.terrain(me.x, me.y) + 0.3).z; me.h = 0; g.cam.yaw = 0; window.__rafWas = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; });
    await p.keyboard.down('KeyW');
    W.push(await p.evaluate(dt => { const g = window.__game, me = g.player, nav = g.nav, rig = me.rig, v = new THREE.Vector3(), feet = []; let worst = 0, at = '';
      rig.root.traverse(o => { if (!o.isSkinnedMesh) return; const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight; for (let i = 0; i < o.geometry.attributes.position.count; i++) { let bi = -1, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k); } } const bn = o.skeleton.bones[bi]; if (bn && /_(Foot|Toe0)$/.test(bn.name)) feet.push([o, i]); } });
      for (let s = 0; s < Math.round(2.5 / dt); s++) { g.frame(dt); if (!me.ground) continue; rig.root.updateMatrixWorld(true); const fz = me.z;
        for (const [o, i] of feet) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); const f = nav.floorAt(v.x, -v.z, fz + 0.05), hh = f ? f.z : Math.max(0, nav.terrain(v.x, -v.z)), fl = Math.abs(hh - fz) < 0.12 ? hh : fz; if (v.y - fl < worst) { worst = v.y - fl; at = `step ${s} at ${me.x.toFixed(2)},${me.y.toFixed(2)}`; } } }
      window.requestAnimationFrame = window.__rafWas; return { dt, worst, at }; }, dt));
    await p.keyboard.up('KeyW');
  }
  // and over a strip a few centimetres wide standing 4 cm over the paving round it, as one stood by Hachiko's setts (story1
  // on train-5's runner at frame 3's approach, (377.52, -1031.7)): the deepest point of a sole stood on it and the lowest
  // few did not, and plant lifted nothing. That strip's height comes and goes as the hero level is shown, so it is laid here
  // into the floor itself, beside where you stand, and taken out after. Walking, turned sixteen ways, planted, and every
  // vertex of the feet against the floor under it, as the clip probe judges it
  const LIP = await p.evaluate(at => {
    const g = window.__game, me = g.player, nav = g.nav, rig = me.rig, v = new THREE.Vector3(), feet = [];
    const was = { x: me.x, y: me.y, z: me.z, h: me.h, pos: rig.root.position.clone() };
    rig.root.traverse(o => { if (!o.isSkinnedMesh || !o.visible) return; const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight; if (!si) return; for (let i = 0; i < o.geometry.attributes.position.count; i++) { let bi = -1, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bi = si.getComponent(i, k); } } const b = o.skeleton.bones[bi]; if (b && /(Foot|Toe)/.test(b.name)) feet.push([o, i]); } });
    const f0 = nav.floorAt(at[0], at[1], nav.terrain(at[0], at[1]) + 0.3); if (!f0) return { err: 'no floor' };
    const fz = f0.z; let worst = 0, where = '';
    const real = nav.floorAt; // (the strip: 3 cm wide, running north and south 8 cm east of where you stand, 4 cm over the floor)
    nav.floorAt = (x, y, from, ...r) => { const f = real.call(nav, x, y, from, ...r); return f && Math.abs(x - at[0] - 0.08) < 0.015 && Math.abs(f.z - fz) < 0.02 && from >= fz + 0.04 ? Object.assign({}, f, { z: fz + 0.04 }) : f; };
    try {
    for (let k = 0; k < 16; k++) for (let s = 0; s < 16; s++) {
      me.x = at[0]; me.y = at[1]; me.z = fz; me.h = k * Math.PI / 8;
      rig.root.position.set(at[0], fz, -at[1]); rig.root.rotation.y = Math.PI - me.h;
      rig.animate(1 / 15, 1.4, 'ground', s / 15);
      rig.root.updateMatrixWorld(true); g.plantOnce(rig); rig.root.updateMatrixWorld(true);
      for (const [o, i] of feet) {
        o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld);
        const f = nav.floorAt(v.x, -v.z, fz + 0.05), hh = f ? f.z : fz, fl = Math.abs(hh - fz) < 0.12 ? hh : fz;
        if (v.y - fl < worst) { worst = v.y - fl; where = `turned ${k}/16, frame ${s} of the walk, at (${v.x.toFixed(2)}, ${(-v.z).toFixed(2)}) over ${fl.toFixed(2)}`; }
      }
    }
    } finally { nav.floorAt = real; }
    me.x = was.x; me.y = was.y; me.z = was.z; me.h = was.h; rig.root.position.copy(was.pos);
    return { floor: fz, worst, where };
  }, [377.52, -1031.7]);
  if (!LIP.err) console.log(`plant_floor: walking over a strip 4 cm over the paving, as by Hachiko's setts (floor ${LIP.floor.toFixed(2)}): the feet's lowest ${(LIP.worst * 100).toFixed(1)} cm from the floor under them (${LIP.where})`);
  const fails = [];
  if (LIP.err) fails.push(`a strip over the paving: ${LIP.err}`);
  else if (LIP.worst < -0.02) fails.push(`a strip over the paving, as by Hachiko's setts: a foot ${(-LIP.worst * 100).toFixed(1)} cm in the floor under it, ${LIP.where}`);
  for (const w of W) { console.log(`plant_floor: walking over the paving's 3.3 cm step at a frame of ${w.dt.toFixed(3)} s: the feet's lowest ${(w.worst * 100).toFixed(1)} cm from the floor under them (${w.at})`); if (w.worst < -0.02) fails.push(`walking over a step at a frame of ${w.dt.toFixed(3)} s: a foot ${(-w.worst * 100).toFixed(1)} cm in the floor (${w.at})`); }
  for (const s of r) {
    if (s.err) { fails.push(`${s.name}: ${s.err}`); continue; }
    console.log(`plant_floor: ${s.name} (floor ${s.floor.toFixed(2)}): the feet's lowest skin ${(s.worst * 100).toFixed(1)} cm from it (${s.at}; ${s.n} vertices of the feet, ${s.soles} held by plant)`);
    if (s.worst < -0.02) fails.push(`${s.name}: a foot ${(-s.worst * 100).toFixed(1)} cm in the floor ${s.floor.toFixed(2)}, ${s.at}`);
  }
  if (H.worst < -0.02) fails.push(`a frame drawn without the world's step: a foot ${(-H.worst * 100).toFixed(1)} cm in the floor ${H.floor.toFixed(2)}`);
  return fails;
}
module.exports = { probe };
