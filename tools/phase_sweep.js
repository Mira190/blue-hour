// Every pose a held moment can show, checked by construction (docs/LESSONS.md L49). A play reads the poses its pace
// happens to land on: at the runner's pace, frame 1's Stop froze your left toe 3.4 cm in the ground, and a play at another
// pace froze the guide's paws 3.4 cm under at frame 2's Stop, Aoi's head in her chest at frame 2's approach and your left
// foot 0.116 m over the floor at frame 1's Stop talk, none of which the other pace showed (train-5, December 2026).
//
// Where time is held (a Stop, an approach waited on), each clip playing on each body in view (yours, the guide's, the
// map's people, the story's figures) is stepped through PHASES fixed points of its length. At each, the game is given a
// frame with no time in it, so that it lays down what it lays over a clip (your soles planted, the guide's paws lifted,
// a head turned), and then:
//   feet   the lowest skin of each foot or paw against the drawn ground under it: a ray straight down through the meshes
//          drawn there, never a person's (tools/drawn_seat.js: the walking grid is not the picture). Sunk past SUNK fails;
//          a body standing still whose lowest sole is FLOAT over the ground fails.
//   head   the head's skin inside its own chest past HEAD, less what the model's own pose has (tools/hold_depth.js head).
// Then every clip is put back where it was, and a frame with no time in it lays the game's own pose again.
//   await require('./phase_sweep').install(page)             // before the page loads (with tools/hold_depth.js's page side)
//   const r = await require('./phase_sweep').sweep(page, '2-stop')  // -> { cases: [...], rigs, phases }
'use strict';
const PHASES = 8, SUNK = 0.03, WALKER_SUNK = 0.03, FLOAT = 0.08, HEAD = 0.012, NEAR = 30, LEFT = 0.01; // (LEFT: m, a crowd sole under its own root as place() left it)
// (WALKER_SUNK: a walker of the crowd is held as you are, now that the crowd's soles are held to their floor (people.js
// rig.soles); before it, every walker's toe went 3 to 6 cm into the paving at the same phases of its stride.
// HEAD: every head of these models, yours, Aoi's and the crowd's, reads 0.011 m in its own chest in every phase of every
// beat: tools/hold_depth.js's floor for them, not a pose. A limit under it fails every body alike and tells nothing apart)
exports.LIMITS = { PHASES, SUNK, WALKER_SUNK, FLOAT, HEAD, NEAR, LEFT };
exports.install = async p => {
  await p.addInitScript(require('./hold_depth').script);
  await p.addInitScript(() => {
    // (every mixer the page updates, kept by the root it poses: the guide's is inside companion.js, and none is handed out)
    const M = window.__mixers = new Set();
    // (and the ground you walk on in each approach: a point every half metre, frame by frame of the page's own, for walked())
    const W = window.__walked = { fi: -1, pts: [] };
    // (read each time you are posed, in the page's frames and in a harness's steps alike: a timer never ran inside the
    // harness's own loop of steps, and saw one point of a whole approach)
    W.note = () => {
      const g = window.__game, s = g && g.story && g.story.state, pl = g && g.player;
      if (!s || !pl || s.phase !== 'go' || pl.mode !== 'foot' || !pl.ground || W.off) return;
      if (s.fi !== W.fi) { W.fi = s.fi; W.pts = []; }
      const l = W.pts[W.pts.length - 1];
      if (!l || Math.hypot(pl.x - l[0], pl.y - l[1]) > 0.5) W.pts.push([pl.x, pl.y, pl.z, pl.h]);
    };
    addEventListener('three-ready', () => {
      const P = window.THREE && window.THREE.AnimationMixer && window.THREE.AnimationMixer.prototype;
      if (!P || P.__swept) return; P.__swept = true;
      const up = P.update; P.update = function (dt) { M.add(this); const g = window.__game; if (g && g.player && g.player.rig && this._root === g.player.rig.model) W.note(); return up.call(this, dt); };
    });
  });
};
exports.sweep = (p, at, o = {}) => p.evaluate(([at, L]) => {
  const g = window.__game, T = window.THREE, cam = g.camera.position;
  const out = { at, cases: [], rigs: [], phases: L.PHASES };
  if (!window.__mixers) return { ...out, err: 'no mixers kept (install not run)' };
  // (the drawn ground: visible meshes, not a person's, not carried, still holding their vertices; tools/drawn_seat.js)
  const meshes = [], isCarried = q => { for (let o = q.parent; o && o !== g.world; o = o.parent) if (o.isBone) return true; return false; };
  let root = g.world; while (root.parent) root = root.parent;
  root.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || q.isInstancedMesh && !q.count || isCarried(q) || !q.geometry || !q.geometry.attributes.position || !q.geometry.attributes.position.array || !q.geometry.attributes.position.array.length) return; for (let o = q; o; o = o.parent) if (!o.visible) return; meshes.push(q); });
  const rc = new T.Raycaster(), dn = new T.Vector3(0, -1, 0); rc.camera = g.camera; rc.far = 1.2;
  let hitName = ''; // (the drawn mesh the last ray met, and its parent's name: which paving, plinth or level a case stands in)
  const meshName = o => { const up = []; for (let q = o; q && up.length < 3; q = q.parent) if (q.name) up.push(q.name); const m = Array.isArray(o.material) ? o.material[0] : o.material; const gd = o.geometry && o.geometry.userData || {}, kind = gd.lod ? "the game's ground tile" : `${o.type} of ${o.geometry && o.geometry.attributes.position ? o.geometry.attributes.position.count : 0} points${Object.keys(gd).length ? ` (${Object.keys(gd).slice(0, 3).join(', ')})` : ''}${(() => { const bb = new T.Box3().setFromObject(o); return ` over (${bb.min.x.toFixed(1)}, ${(-bb.max.z).toFixed(1)}) to (${bb.max.x.toFixed(1)}, ${(-bb.min.z).toFixed(1)}), ${bb.min.y.toFixed(2)} to ${bb.max.y.toFixed(2)} high`; })()}`; return `${up.join(' < ') || kind}${m && m.name ? ` [${m.name}]` : ''}${o.isInstancedMesh ? ' (instanced)' : ''}`; };
  const groundAt = v => { rc.set(new T.Vector3(v.x, v.y + 0.5, v.z), dn); const h = rc.intersectObjects(meshes, false)[0]; hitName = h ? meshName(h.object) : ''; return h ? h.point.y : null; };
  // (whose a mixer is: its root's name, or the person or the dog it poses)
  const nameOf = r => { const pl = g.player && g.player.rig; if (pl && (r === pl.root || r === pl.model)) return 'you'; for (const n of g.npcs || []) if (n.rig && (r === n.rig.root || r === n.rig.model)) return `npc ${n.name || n.id}`; for (let q = r; q; q = q.parent) if (q.name) return q.name; return r.type; };
  const visible = r => { for (let q = r; q; q = q.parent) if (!q.visible) return false; return true; };
  const list = [...window.__mixers].map(m => ({ m, r: m.getRoot() })).filter(({ r }) => r && r.isObject3D && visible(r) && r.getWorldPosition(new T.Vector3()).distanceTo(cam) < L.NEAR);
  // each rig's soles: the lowest skin of each foot or paw as bound, grouped by its strongest bone (tools/clip_probe.js soles)
  const solesOf = r => {
    const by = new Map(), v = new T.Vector3();
    r.traverse(o => {
      if (!o.isSkinnedMesh || !o.skeleton || !o.visible) return;
      const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight;
      if (!pos || !si || !sw || !pos.array || !pos.array.length) return;
      for (let i = 0; i < pos.count; i++) {
        let bi = -1, bw = -1; const on = [];
        for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), j = si.getComponent(i, k); if (w > 0 && o.skeleton.bones[j]) on.push([j, w]); if (w > bw) { bw = w; bi = j; } }
        const b = o.skeleton.bones[bi]; if (!b || !/(foot|toe|paw|lower_[fb][LR]|ankle)/i.test(b.name)) continue;
        v.fromBufferAttribute(pos, i).applyMatrix4(o.bindMatrix);
        let l = by.get(b.name); if (!l) by.set(b.name, l = []); l.push([v.y, o, v.clone(), on]);
      }
    });
    const feet = []; for (const [name, l] of by) { l.sort((a, b) => a[0] - b[0]); feet.push({ name, pts: l.slice(0, 16) }); }
    return feet;
  };
  const SV = new T.Vector3(), SW = new T.Vector3();
  const skinned = ([, o, q, on]) => { const sk = o.skeleton; SV.set(0, 0, 0); for (const [k, w] of on) SV.addScaledVector(SW.copy(q).applyMatrix4(sk.boneInverses[k]).applyMatrix4(sk.bones[k].matrixWorld), w); return o.bindMode === 'detached' ? SV.clone().applyMatrix4(o.bindMatrixInverse).applyMatrix4(o.matrixWorld) : SV.clone() /* (attached, the two cancel once fresh and are left out: tools/skin_fresh_check.py) */; };
  // (named as a play would: yours, the map's people by name, the guide by his paws, any other body as a walker where it stands)
  const whoOf = (r, feet) => { const n = nameOf(r); if (n === 'you' || n.startsWith('npc ')) return n; if (feet.some(f => /lower_f|^foot[LR]$/.test(f.name))) return 'guide'; const w = r.getWorldPosition(new T.Vector3()); return `walker at (${w.x.toFixed(1)}, ${(-w.z).toFixed(1)})`; };
  const rigs = list.map(({ m, r }) => { const feet = solesOf(r); return { m, r, who: whoOf(r, feet), feet, acts: m._actions.filter(a => a.isRunning() && a.getEffectiveWeight() > 0.05 && a.getClip().duration > 0) }; });
  const keep = rigs.map(q => q.acts.map(a => a.time));
  const worst = new Map(); // (each case once, at its worst phase)
  const note = (kind, who, what, depth, phase, clips, where) => { const k = `${kind}|${who}|${what}`, w = worst.get(k); if (!w || depth > w.depth) worst.set(k, { kind, who, what, depth: +depth.toFixed(3), phase, clips, where }); };
  // (first the crowd as place() left them, before anything is laid: place() lays each walker's soles after its pose (people.js
  // rig.soles). Each pose is counted (rig.posed) and the soles say which one they laid (rig.soled): a walker whose last pose on
  // the ground was never laid stands as its clip left it, its toes in the paving. Laid by the sweep itself below, a place()
  // that had lost its call went unseen, and read by the depth of the toes, 1 to 3 cm, it passed one play in two)
  for (const q of rigs) {
    const R = q.r.rig; if (!q.who.startsWith('walker') || !R || !R.posed) continue;
    if (R.posedHow !== 'sit' && R.posedHow !== 'air' && !R.planted && R.soled !== R.posed) note('unlaid', `${q.who} as drawn`, `a pose on the ground not laid on its soles (posed by ${R.posedBy}, ${R.posed - (R.soled || 0)} since)`, 0, 'as drawn', q.acts.map(a => a.getClip().name).join('+'), null);
  }
  for (let i = 0; i < L.PHASES; i++) {
    const f = i / L.PHASES;
    for (const q of rigs) for (const a of q.acts) a.time = a.getClip().duration * f;
    for (const q of rigs) q.m.update(0);
    g.frame(0); // (what the game lays over a clip, laid: your soles planted, the guide's paws lifted, a turned head)
    for (const q of rigs) if (q.who.startsWith('walker') && typeof q.r.soles === 'function') q.r.soles(); // (and the crowd's soles, as place() lays them after its pose: people.js rig.soles)
    for (const q of rigs) {
      q.r.updateMatrixWorld(true);
      const clips = q.acts.map(a => a.getClip().name).join('+');
      // feet: each sole's lowest point against the drawn ground under it
      let low = Infinity, lowWhat = '';
      const moving = (q.who === 'you' && g.player.speed > 0.2) || /sit|seat|lean|perch|lie|crouch/i.test(clips); // (seated, leaning: the feet are not stood on)
      for (const ft of q.feet) {
        let best = null;
        for (const pt of ft.pts) { const w = skinned(pt); if (!best || w.y < best.y) best = w; }
        if (!best) continue;
        const top = groundAt(best);
        if (top == null) continue;
        const h = best.y - top;
        if (h < -(q.who.startsWith('walker') ? L.WALKER_SUNK : L.SUNK)) { const on = hitName, rp = q.r.getWorldPosition(new T.Vector3()), rt = groundAt(rp); note('sunk', q.who, ft.name, -h, +f.toFixed(3), clips, [+best.x.toFixed(2), +(-best.z).toFixed(2), +top.toFixed(2), on, rt == null ? 'root over no ground' : `root ${(rp.y - rt).toFixed(3)} m over the ground`]); }
        if (h < low) { low = h; lowWhat = ft.name; }
      }
      if (q.who === 'you' && low < Infinity) { const pl = g.player, fl = g.nav.floorAt(pl.x, pl.y, pl.z + 0.2); (out.you = out.you || []).push([+f.toFixed(3), +low.toFixed(3), fl ? +(pl.z - fl.z).toFixed(3) : null]); } // (your lowest sole over the drawn ground, and over the walking grid's floor: SWEEP_SAY)
      if (low < Infinity && low > L.FLOAT && !moving && q.feet.length) note('floating', q.who, lowWhat, low, +f.toFixed(3), clips, null);
      // the head in its own chest
      const hd = window.__holdDepth && window.__holdDepth.head ? window.__holdDepth.head(q.r) : null;
      if (hd && hd.head > L.HEAD) note('head', q.who, 'head in own chest', hd.head, +f.toFixed(3), clips, hd.where ? hd.where.map(x => +x.toFixed(2)) : null);
    }
  }
  // (every clip put back where it was, and the game's own pose laid again)
  rigs.forEach((q, k) => q.acts.forEach((a, j) => { a.time = keep[k][j]; }));
  for (const q of rigs) q.m.update(0);
  g.frame(0);
  for (const q of rigs) if (q.who.startsWith('walker') && typeof q.r.soles === 'function') q.r.soles(); // (each walker at its own pose's lift again)
  out.rigs = rigs.map(q => `${q.who} (${q.acts.length} clip${q.acts.length === 1 ? '' : 's'}, ${q.feet.length} soles)`);
  out.cases = [...worst.values()];
  return out;
}, [at, { ...exports.LIMITS, ...o }]);
// The ground you crossed in the approach, by construction (the runner's train-5 budget1: your right foot 3.1 cm in the ground
// partway along frame 3's approach, (377.52, -1031.44), on ground the sweep where the approach began never stood on). At the
// held moment after it, you are stood on each point you walked (at most MAX_PTS, evenly), walking, and the walk's clips are
// stepped through PHASES: the game's frame with no time in it plants your soles there, and each sole's lowest skin is held to
// the drawn ground under it. You are put back where you were after.
const MAX_PTS = 400, AROUND = 10, GRID = 1, AROUND_PHASES = 4; // (the ground round a held moment: 10 m, a metre apart, 4 phases of the walk)
exports.walked = (p, at, o = {}) => p.evaluate(([at, L, MAX]) => {
  const g = window.__game, T = window.THREE, pl = g.player, W = window.__walked;
  const out = { at, cases: [], pts: 0, phases: L.PHASES };
  if (!W || (!W.pts.length && !L.around) || !pl || !pl.rig) return out;
  const m = [...(window.__mixers || [])].find(q => { const r = q.getRoot(); return r === pl.rig.model || r === pl.rig.root; });
  if (!m) return { ...out, err: 'your mixer not kept' };
  const meshes = [], isCarried = q => { for (let o = q.parent; o && o !== g.world; o = o.parent) if (o.isBone) return true; return false; };
  let top = g.world; while (top.parent) top = top.parent;
  top.traverse(q => { if (!q.isMesh || q.isSkinnedMesh || isCarried(q) || !q.geometry || !q.geometry.attributes.position || !q.geometry.attributes.position.array || !q.geometry.attributes.position.array.length) return; for (let o = q; o; o = o.parent) if (!o.visible) return; meshes.push(q); });
  const rc = new T.Raycaster(), dn = new T.Vector3(0, -1, 0); rc.camera = g.camera; rc.far = 1.2;
  let hitName = ''; // (the drawn mesh the last ray met, and its parent's name: which paving, plinth or level a case stands in)
  const meshName = o => { const up = []; for (let q = o; q && up.length < 3; q = q.parent) if (q.name) up.push(q.name); const m = Array.isArray(o.material) ? o.material[0] : o.material; const gd = o.geometry && o.geometry.userData || {}, kind = gd.lod ? "the game's ground tile" : `${o.type} of ${o.geometry && o.geometry.attributes.position ? o.geometry.attributes.position.count : 0} points${Object.keys(gd).length ? ` (${Object.keys(gd).slice(0, 3).join(', ')})` : ''}${(() => { const bb = new T.Box3().setFromObject(o); return ` over (${bb.min.x.toFixed(1)}, ${(-bb.max.z).toFixed(1)}) to (${bb.max.x.toFixed(1)}, ${(-bb.min.z).toFixed(1)}), ${bb.min.y.toFixed(2)} to ${bb.max.y.toFixed(2)} high`; })()}`; return `${up.join(' < ') || kind}${m && m.name ? ` [${m.name}]` : ''}${o.isInstancedMesh ? ' (instanced)' : ''}`; };
  const groundAt = v => { rc.set(new T.Vector3(v.x, v.y + 0.5, v.z), dn); const h = rc.intersectObjects(meshes, false)[0]; hitName = h ? meshName(h.object) : ''; return h ? h.point.y : null; };
  // your soles: the lowest skin of each foot and toe as bound
  const feet = []; { const by = new Map(), v = new T.Vector3(); pl.rig.model.traverse(o => { if (!o.isSkinnedMesh || !o.skeleton) return; const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight; if (!pos || !si || !sw || !pos.array || !pos.array.length) return; for (let i = 0; i < pos.count; i++) { let bi = -1, bw = -1; const on = []; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), j = si.getComponent(i, k); if (w > 0 && o.skeleton.bones[j]) on.push([j, w]); if (w > bw) { bw = w; bi = j; } } const b = o.skeleton.bones[bi]; if (!b || !/(Foot|Toe0)$/.test(b.name)) continue; v.fromBufferAttribute(pos, i).applyMatrix4(o.bindMatrix); let l = by.get(b.name); if (!l) by.set(b.name, l = []); l.push([v.y, o, v.clone(), on]); } }); for (const [name, l] of by) { l.sort((a, b) => a[0] - b[0]); feet.push({ name, pts: l.slice(0, 16) }); } }
  const SV = new T.Vector3(), SW = new T.Vector3();
  const skinned = ([, o, q, on]) => { const sk = o.skeleton; SV.set(0, 0, 0); for (const [k, w] of on) SV.addScaledVector(SW.copy(q).applyMatrix4(sk.boneInverses[k]).applyMatrix4(sk.bones[k].matrixWorld), w); return o.bindMode === 'detached' ? SV.clone().applyMatrix4(o.bindMatrixInverse).applyMatrix4(o.matrixWorld) : SV.clone() /* (attached, the two cancel once fresh and are left out: tools/skin_fresh_check.py) */; };
  const keepXY = [pl.x, pl.y];
  W.off = true; // (its own placements are not ground walked)
  const keep = { x: pl.x, y: pl.y, z: pl.z, h: pl.h, speed: pl.speed, ground: pl.ground };
  const acts = () => m._actions.filter(a => a.isRunning() && a.getEffectiveWeight() > 0.05 && a.getClip().duration > 0);
  const times = acts().map(a => [a, a.time]);
  const back = pl.rig.held ? pl.rig.held() : null; // (the rig as it stood, put back after: people.js rig.held)
  // (the ground walked, or with o.around the ground round you: every point of the walking grid within o.around m on a
  // grid of o.grid m at your level. A play places you at a beat more than it walks you there, and the ground the runner's
  // foot sank on, 8 m from frame 3's Stop, was never under a point walked)
  let src = W.pts;
  if (L.around) {
    src = []; const R = L.around, G = L.grid || 1;
    for (let dx = -R; dx <= R; dx += G) for (let dy = -R; dy <= R; dy += G) {
      if (dx * dx + dy * dy > R * R) continue;
      const x = keepXY[0] + dx, y = keepXY[1] + dy, f = g.nav.floorAt(x, y, pl.z + 0.6);
      if (f && Math.abs(f.z - pl.z) < 0.6 && g.nav.walk(x, y, f.z, true).ok) src.push([x, y, f.z, pl.h]);
    }
  }
  const step = Math.max(1, Math.ceil(src.length / MAX)), pts = src.filter((_, i) => i % step === 0);
  out.pts = pts.length;
  const worst = new Map();
  for (const [x, y, z, h] of pts) {
    Object.assign(pl, { x, y, z, h, speed: 1.4, ground: true });
    g.frame(0);
    pl.rig.animate(1, 1.4, 'ground', 0); // (the walk blended in: with time held the clips stay as they stood, the idle at a Stop)
    const A = acts();
    const NP = L.around ? L.aroundPhases : L.PHASES;
    for (let i = 0; i < NP; i++) {
      const f = i / NP;
      for (const a of A) a.time = a.getClip().duration * f;
      m.update(0);
      Object.assign(pl, { x, y, z, h, speed: 1.4, ground: true });
      g.frame(0); // (the game's own pose: placed, posed, your soles planted)
      pl.rig.root.updateMatrixWorld(true);
      for (const ft of feet) {
        let best = null; for (const pt of ft.pts) { const w = skinned(pt); if (!best || w.y < best.y) best = w; }
        if (!best) continue;
        const gy = groundAt(best); if (gy == null) continue;
        const d = gy - best.y;
        if (d > L.SUNK) { const k = `${ft.name}@${Math.round(x)},${Math.round(y)}`, w = worst.get(k); if (!w || d > w.depth) worst.set(k, { kind: 'sunk', who: 'you, walking', what: ft.name, depth: +d.toFixed(3), phase: +f.toFixed(3), clips: A.map(a => a.getClip().name).join('+'), where: [+x.toFixed(2), +y.toFixed(2), +gy.toFixed(2)] }); }
      }
    }
  }
  Object.assign(pl, keep);
  for (const [a, t] of times) a.time = t;
  if (back) back();
  m.update(0); g.frame(0); W.off = false;
  out.cases = [...worst.values()];
  return out;
}, [at, { ...exports.LIMITS, aroundPhases: AROUND_PHASES, ...o }, MAX_PTS]);
// The hero level's walkable ground, once, by construction: every point of the walking grid within GROUND_R of you (the fine
// level's reach: past it the ground drawn is the coarse one), GROUND_GRID apart, in two headings, with your idle and your
// walk each at GROUND_PHASES points. A pose is set once a phase and every point visited under it: the root placed there,
// the game's own plant laid (__game.plantOnce), each sole's lowest skin held to the drawn ground under it, a ray through a
// BVH this builds for the ground's meshes and lets go of after. It does not depend on the story's beat, so it is run once,
// in budget1 (the phone's tier, where the runner found your right foot 3.1 cm in the ground on frame 3's approach).
const GROUND_R = 60, GROUND_GRID = 1, GROUND_PHASES = 4;
exports.ground = (p, at, o = {}) => p.evaluate(([at, L]) => {
  const g = window.__game, T = window.THREE, pl = g.player, t0 = performance.now();
  const out = { at, cases: [], pts: 0, phases: L.GROUND_PHASES };
  const m = [...(window.__mixers || [])].find(q => q.getRoot() === pl.rig.model || q.getRoot() === pl.rig.root);
  if (!m || !pl.rig || !g.plantOnce) return { ...out, err: !m ? 'your mixer not kept' : 'no __game.plantOnce' };
  const C = [pl.x, pl.y, pl.z], cw = new T.Vector3(C[0], C[2], -C[1]);
  // (the ground's meshes near: a BVH for each without one, let go of after)
  const meshes = [], made = [], isCarried = q => { for (let o = q.parent; o && o !== g.world; o = o.parent) if (o.isBone) return true; return false; };
  let top = g.world; while (top.parent) top = top.parent;
  const sph = new T.Sphere();
  top.traverse(q => {
    if (!q.isMesh || q.isSkinnedMesh || q.isInstancedMesh || isCarried(q) || !q.geometry || !q.geometry.attributes.position || !q.geometry.attributes.position.array || !q.geometry.attributes.position.array.length) return;
    for (let o = q; o; o = o.parent) if (!o.visible) return;
    if (!q.geometry.boundingSphere) q.geometry.computeBoundingSphere();
    sph.copy(q.geometry.boundingSphere).applyMatrix4(q.matrixWorld);
    if (sph.center.distanceTo(cw) - sph.radius > L.GROUND_R + 2) return;
    if (T.MeshBVH && !q.geometry.boundsTree) { try { q.geometry.boundsTree = new T.MeshBVH(q.geometry, { indirect: true }); /* (indirect: the geometry's own index left as it is drawn) */ made.push(q.geometry); } catch (e) { /* not indexed as it wants: cast plainly */ } }
    meshes.push(q);
  });
  const cast = new Map(); for (const q of meshes) if (q.geometry.boundsTree && T.acceleratedRaycast) { cast.set(q, q.raycast); q.raycast = T.acceleratedRaycast; }
  const rc = new T.Raycaster(), dn = new T.Vector3(0, -1, 0); rc.camera = g.camera; rc.far = 1.2; rc.firstHitOnly = true;
  let hitName = ''; // (the drawn mesh the last ray met, and its parent's name: which paving, plinth or level a case stands in)
  const meshName = o => { const up = []; for (let q = o; q && up.length < 3; q = q.parent) if (q.name) up.push(q.name); const m = Array.isArray(o.material) ? o.material[0] : o.material; const gd = o.geometry && o.geometry.userData || {}, kind = gd.lod ? "the game's ground tile" : `${o.type} of ${o.geometry && o.geometry.attributes.position ? o.geometry.attributes.position.count : 0} points${Object.keys(gd).length ? ` (${Object.keys(gd).slice(0, 3).join(', ')})` : ''}${(() => { const bb = new T.Box3().setFromObject(o); return ` over (${bb.min.x.toFixed(1)}, ${(-bb.max.z).toFixed(1)}) to (${bb.max.x.toFixed(1)}, ${(-bb.min.z).toFixed(1)}), ${bb.min.y.toFixed(2)} to ${bb.max.y.toFixed(2)} high`; })()}`; return `${up.join(' < ') || kind}${m && m.name ? ` [${m.name}]` : ''}${o.isInstancedMesh ? ' (instanced)' : ''}`; };
  const groundAt = v => { rc.set(new T.Vector3(v.x, v.y + 0.5, v.z), dn); const h = rc.intersectObjects(meshes, false)[0]; hitName = h ? meshName(h.object) : ''; return h ? h.point.y : null; };
  // your soles
  const feet = []; { const by = new Map(), v = new T.Vector3(); pl.rig.model.traverse(o => { if (!o.isSkinnedMesh || !o.skeleton) return; const pos = o.geometry.attributes.position, si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight; if (!pos || !si || !sw || !pos.array || !pos.array.length) return; for (let i = 0; i < pos.count; i++) { let bi = -1, bw = -1; const on = []; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), j = si.getComponent(i, k); if (w > 0 && o.skeleton.bones[j]) on.push([j, w]); if (w > bw) { bw = w; bi = j; } } const b = o.skeleton.bones[bi]; if (!b || !/(Foot|Toe0)$/.test(b.name)) continue; v.fromBufferAttribute(pos, i).applyMatrix4(o.bindMatrix); let l = by.get(b.name); if (!l) by.set(b.name, l = []); l.push([v.y, o, v.clone(), on]); } }); for (const [name, l] of by) { l.sort((a, b) => a[0] - b[0]); feet.push({ name, pts: l.slice(0, 16) }); } }
  const SV = new T.Vector3(), SW = new T.Vector3();
  const skinned = ([, o, q, on]) => { const sk = o.skeleton; SV.set(0, 0, 0); for (const [k, w] of on) SV.addScaledVector(SW.copy(q).applyMatrix4(sk.boneInverses[k]).applyMatrix4(sk.bones[k].matrixWorld), w); return o.bindMode === 'detached' ? SV.clone().applyMatrix4(o.bindMatrixInverse).applyMatrix4(o.matrixWorld) : SV.clone() /* (attached, the two cancel once fresh and are left out: tools/skin_fresh_check.py) */; };
  // the walking grid's points near you
  const pts = [], R = L.GROUND_R, G = L.GROUND_GRID;
  for (let dx = -R; dx <= R; dx += G) for (let dy = -R; dy <= R; dy += G) {
    if (dx * dx + dy * dy > R * R) continue;
    const x = C[0] + dx, y = C[1] + dy, f = g.nav.floorAt(x, y, C[2] + 3);
    if (f && Math.abs(f.z - C[2]) < 3 && g.nav.walk(x, y, f.z, true).ok) pts.push([x, y, f.z]);
  }
  out.pts = pts.length;
  const keep = { x: pl.x, y: pl.y, z: pl.z, h: pl.h, speed: pl.speed };
  const times = m._actions.map(a => [a, a.time, a.weight, a.enabled]);
  const back = pl.rig.held ? pl.rig.held() : null; // (the rig as it stood, put back after: people.js rig.held)
  if (window.__walked) window.__walked.off = true;
  const worst = new Map();
  for (const [kind, speed] of [['idle', 0], ['walk', 1.4]]) {
    Object.assign(pl, { x: C[0], y: C[1], z: C[2], speed }); pl.rig.animate(1, speed, 'ground', 0);
    const A = m._actions.filter(a => a.isRunning() && a.getEffectiveWeight() > 0.05 && a.getClip().duration > 0);
    for (let i = 0; i < L.GROUND_PHASES; i++) {
      const f = i / L.GROUND_PHASES;
      for (const a of A) a.time = a.getClip().duration * f;
      m.update(0);
      for (const h of [0, Math.PI / 2]) for (const [x, y, z] of pts) {
        pl.x = x; pl.y = y; pl.z = z; pl.h = h;
        pl.rig.root.position.set(x, z, -y); pl.rig.root.rotation.y = Math.PI - h; pl.rig.root.updateMatrixWorld(true);
        g.plantOnce(pl.rig); pl.rig.root.updateMatrixWorld(true);
        for (const ft of feet) {
          let best = null; for (const pt of ft.pts) { const w = skinned(pt); if (!best || w.y < best.y) best = w; }
          if (!best) continue;
          const gy = groundAt(best); if (gy == null) continue;
          const d = gy - best.y;
          if (d > L.SUNK) { const k = `${Math.round(x)},${Math.round(y)}`, w = worst.get(k); if (!w || d > w.depth) worst.set(k, { kind: 'sunk', who: `you, ${kind}`, what: ft.name, depth: +d.toFixed(3), phase: +f.toFixed(3), clips: A.map(a => a.getClip().name).join('+'), where: [+x.toFixed(2), +y.toFixed(2), +gy.toFixed(2), hitName, `the grid's floor ${(z - gy).toFixed(3)} m over it`] }); }
        }
      }
    }
  }
  // (put back: you, your clips, the raycasts, the BVHs made here)
  Object.assign(pl, keep);
  for (const [a, t, w, e] of times) { a.time = t; a.weight = w; a.enabled = e; }
  if (back) back();
  m.update(0); g.frame(0);
  if (window.__walked) window.__walked.off = false;
  for (const [q, f] of cast) q.raycast = f;
  for (const geo of made) { if (geo.boundsTree && geo.boundsTree.geometry === geo) delete geo.boundsTree; }
  out.cases = [...worst.values()].sort((a, b) => b.depth - a.depth);
  out.ms = Math.round(performance.now() - t0);
  return out;
}, [at, { ...exports.LIMITS, GROUND_R, GROUND_GRID, GROUND_PHASES, ...o }]);
// a line for each case, as a play prints it
exports.say = r => r.cases.map(c => `phase sweep ${r.at}: ${c.kind} ${c.who} / ${c.what}, ${c.depth} m, at ${c.phase} of ${c.clips}${c.where ? ` (${c.where.join(', ')})` : ''}`);
