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
const PHASES = 8, SUNK = 0.03, WALKER_SUNK = 0.05, FLOAT = 0.08, HEAD = 0.012, NEAR = 30;
// (a walker of the crowd fails past WALKER_SUNK, as tools/clip_probe.js holds the map's people to more than you: a frozen
// stride's toe 3 to 5 cm in the paving is said, not failed; HEAD: a head read 1.1 cm in its chest in every phase of every
// body is the measure's own floor, December 2026)
exports.LIMITS = { PHASES, SUNK, WALKER_SUNK, FLOAT, HEAD, NEAR };
exports.install = async p => {
  await p.addInitScript(require('./hold_depth').script);
  await p.addInitScript(() => {
    // (every mixer the page updates, kept by the root it poses: the guide's is inside companion.js, and none is handed out)
    const M = window.__mixers = new Set();
    addEventListener('three-ready', () => {
      const P = window.THREE && window.THREE.AnimationMixer && window.THREE.AnimationMixer.prototype;
      if (!P || P.__swept) return; P.__swept = true;
      const up = P.update; P.update = function (dt) { M.add(this); return up.call(this, dt); };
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
  const groundAt = v => { rc.set(new T.Vector3(v.x, v.y + 0.5, v.z), dn); const h = rc.intersectObjects(meshes, false)[0]; return h ? h.point.y : null; };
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
  const skinned = ([, o, q, on]) => { const sk = o.skeleton; SV.set(0, 0, 0); for (const [k, w] of on) SV.addScaledVector(SW.copy(q).applyMatrix4(sk.boneInverses[k]).applyMatrix4(sk.bones[k].matrixWorld), w); return SV.clone().applyMatrix4(o.bindMatrixInverse).applyMatrix4(o.matrixWorld); };
  // (named as a play would: yours, the map's people by name, the guide by his paws, any other body as a walker where it stands)
  const whoOf = (r, feet) => { const n = nameOf(r); if (n === 'you' || n.startsWith('npc ')) return n; if (feet.some(f => /lower_f|^foot[LR]$/.test(f.name))) return 'guide'; const w = r.getWorldPosition(new T.Vector3()); return `walker at (${w.x.toFixed(1)}, ${(-w.z).toFixed(1)})`; };
  const rigs = list.map(({ m, r }) => { const feet = solesOf(r); return { m, r, who: whoOf(r, feet), feet, acts: m._actions.filter(a => a.isRunning() && a.getEffectiveWeight() > 0.05 && a.getClip().duration > 0) }; });
  const keep = rigs.map(q => q.acts.map(a => a.time));
  const worst = new Map(); // (each case once, at its worst phase)
  const note = (kind, who, what, depth, phase, clips, where) => { const k = `${kind}|${who}|${what}`, w = worst.get(k); if (!w || depth > w.depth) worst.set(k, { kind, who, what, depth: +depth.toFixed(3), phase, clips, where }); };
  for (let i = 0; i < L.PHASES; i++) {
    const f = i / L.PHASES;
    for (const q of rigs) for (const a of q.acts) a.time = a.getClip().duration * f;
    for (const q of rigs) q.m.update(0);
    g.frame(0); // (what the game lays over a clip, laid: your soles planted, the guide's paws lifted, a turned head)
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
        if (h < -(q.who.startsWith('walker') ? L.WALKER_SUNK : L.SUNK)) note('sunk', q.who, ft.name, -h, +f.toFixed(3), clips, [+best.x.toFixed(2), +(-best.z).toFixed(2), +top.toFixed(2)]);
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
  out.rigs = rigs.map(q => `${q.who} (${q.acts.length} clip${q.acts.length === 1 ? '' : 's'}, ${q.feet.length} soles)`);
  out.cases = [...worst.values()];
  return out;
}, [at, { ...exports.LIMITS, ...o }]);
// a line for each case, as a play prints it
exports.say = r => r.cases.map(c => `phase sweep ${r.at}: ${c.kind} ${c.who} / ${c.what}, ${c.depth} m, at ${c.phase} of ${c.clips}${c.where ? ` (${c.where.join(', ')})` : ''}`);
