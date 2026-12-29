// What a body does when it is pushed, misses, or goes over (docs/BODY.md). Walking and running stay the clips'; where two
// bodies meet, or one is past its feet, the four laws are kept here: momentum, friction with the ground, balance, contact.
//
// A fall is a dive, a ragdoll and a getting up: eleven segments measured from the person's own skin (the bind pose: where a
// bone's flesh is, not where its joint is), in a cannon-es world of its own, started from the pose and the speed the clip had
// them in. The joints are points; their limits and what is left of the muscles are turns asked of the pair of segments, so a
// knee bends one way and a faller puts their hands out and keeps their chin up. Then, over keys written as joint angles, the
// lowest of them always on the ground, they get up.
//
//   create({ THREE, max, floor(x, y, z) -> z | null (a wall), near(x, y, r, put), hit(ref, dvx, dvy), wet() -> 0..1 })
//     -> { load(), build(rig), warm(who), fall(who, o), step(dt), lay(), unlay(), of(who), shade(rig, add), room(rig), into(a, b, out), push(a, b), state }
//   who: { rig (people.js: root), at() -> { x, y, z, h }, put(x, y, h) }   game metres and headings; put: where they are now
//   fall(who, { v: [vx, vy], dive: true, look: () -> [x, y, z], mass })    false: nobody more can fall now, or no such skeleton
//   once a frame: unlay() before the clips are asked for, step(dt), and lay() after them and before the picture
//   of(who): the fall they are in, until their front foot is under them: from there on they may be sent off again
//   near: what stands within r of a faller, said by put.round(ref, x, y, z, r, top, vx, vy, mass) and put.box(ref, x, y, z, h, hl, hw, top, vx, vy);
//     mass 0: it does not give. hit: what a faller gave to whoever they ran into (m/s, the same impulse the faller took)
//   shade(rig, add): a faller's own dark on the ground, in the place of a standing one's (grounding.js add); false when they are not one
//   room(rig, was) -> the room a body takes as it is posed now; into(a, b, out, may) -> how far two of those are in each other (m), out.x, out.z the level way out for b; may: names of a's bones that may touch b
//   push(a, b, e): two that meet, { m, x, y, vx, vy, r } each: one impulse shared by mass, in N s; 0 when they do not touch or part already
'use strict';
window.OEBody = (function () {
  const G = 9.81, DT = 1 / 120, MU = 0.62; // (cloth on dry paving slides at about 0.6; a sole holds at 0.8)
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = k => k * k * (3 - 2 * k), ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  // The segments, parents first. bone: its joint's; end: the joint at its far end; m: its share of the body's mass (Winter's
  // tables, a hand with its forearm and a foot with its shin); dir: which way it points in the figure's own space, standing (1 up, -1 down)
  const SEG = [
    { k: 'pelvis', bone: 'Pelvis', up: null, m: 0.142, dir: 0 }, { k: 'chest', bone: 'Spine2', up: 0, m: 0.355, dir: 0 }, { k: 'head', bone: 'Head', up: 1, m: 0.081, dir: 0 },
    { k: 'armL', bone: 'L_UpperArm', end: 'L_Forearm', up: 1, m: 0.028, dir: -1 }, { k: 'foreL', bone: 'L_Forearm', end: 'L_Hand', up: 3, m: 0.022, dir: -1 },
    { k: 'armR', bone: 'R_UpperArm', end: 'R_Forearm', up: 1, m: 0.028, dir: -1 }, { k: 'foreR', bone: 'R_Forearm', end: 'R_Hand', up: 5, m: 0.022, dir: -1 },
    { k: 'thighL', bone: 'L_Thigh', end: 'L_Calf', up: 0, m: 0.1, dir: -1 }, { k: 'calfL', bone: 'L_Calf', end: 'L_Foot', up: 7, m: 0.061, dir: -1 },
    { k: 'thighR', bone: 'R_Thigh', end: 'R_Calf', up: 0, m: 0.1, dir: -1 }, { k: 'calfR', bone: 'R_Calf', end: 'R_Foot', up: 9, m: 0.061, dir: -1 },
    { k: 'footL', bone: 'L_Foot', up: 8, dir: 0 }, { k: 'footR', bone: 'R_Foot', up: 10, dir: 0 }, // (drawn, not simulated)
  ], N = 11, ALL = 13;
  // The joints' limits (rad), each a swing about the body's own left (x: + bends a trunk and a knee, - lifts an arm, a thigh and
  // a forearm forward), about its front (z), and a twist about the segment (y): [x lo, hi, z lo, hi, y lo, hi], the left side's
  const LIM = { chest: [-0.4, 0.9, -0.35, 0.35, -0.5, 0.5], head: [-0.95, 0.6, -0.4, 0.4, -0.9, 0.9], arm: [-1.8, 1.9, -0.7, 1.3, -0.9, 0.9], fore: [-2.4, 0, 0, 0, -1.6, 1.6], thigh: [-2, 0.3, -0.2, 0.6, -0.4, 0.4], calf: [0, 2.35, 0, 0, 0, 0] };
  // (an arm's are read from straight out in front, REST: from hanging, one overhead is half a turn away and its swing has no direction)
  const REST = -1.4;
  // Poses as joint angles (the same signs), pitch: the pelvis tipped forward. a leg or an arm said once is both; a third number is a twist, a forearm's palm turned down
  const POSE = {
    dive: { pitch: 1.0, chest: -0.15, head: -0.75, arm: [-2.35, 0.25], fore: [-0.35, 0, -1.2], thigh: [0.05, 0.08], calf: 0.45, foot: 0.7 },
    slide: { pitch: 1.5, chest: -0.3, head: -0.9, arm: [-2.5, 0.4], fore: [-0.75, 0, -1.4], thigh: [0.05, 0.12], calf: 0.35, foot: 0.9 },
    fours: { pitch: 1.42, chest: 0.1, head: -0.7, arm: [-1.5, 0.12], fore: [-0.12, 0, -1.4], thigh: [-1.4, 0.08], calf: 1.5, foot: 0.25 },
    heels: { pitch: 0.3, chest: 0.12, head: -0.2, arm: [-0.45, 0.12], fore: -0.75, thigh: [-1.15, 0.12], calf: 2.3, foot: 0.3 },
    knee: { pitch: 0.42, chest: 0.2, head: -0.35, arm: [-0.75, 0.1], fore: -0.6, thighL: [-1.75, 0.08], calfL: 1.4, footL: -0.07, thighR: [-0.35, 0.05], calfR: 1.45, footR: 0.05 },
  };

  // (each joint's x, z and twist, thirteen of them in one row, the right side's mirrored: nothing is made of a pose while somebody falls)
  for (const k in POSE) { const K = POSE[k], T = K.T = new Float64Array(ALL * 3); for (let i = 1; i < ALL; i++) { const n = SEG[i].k, v = K[n] ?? K[n.slice(0, -1)] ?? 0, a = Array.isArray(v) ? v : [v], m = /R$/.test(n) ? -1 : 1; T[i * 3] = a[0]; T[i * 3 + 1] = (a[1] || 0) * m; T[i * 3 + 2] = (a[2] || 0) * m; } }

  function create(o) {
    const { THREE } = o, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), MAX = o.max || 1;
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
    const v1 = V(), v2 = V(), v3 = V(), q1 = Q(), q2 = Q(), q3 = Q(), q4 = Q(), m1 = new THREE.Matrix4();
    const st = { falls: 0, active: 0, ms: 0, worst: 0, loaded: false };
    let C = null, loading = null; const pool = [], live = [];

    const skeletonOf = rig => { let m = null; rig.root.traverse(q => { if (q.isSkinnedMesh && (!m || q.geometry.attributes.position.count > m.geometry.attributes.position.count)) m = q; }); return m ? m.skeleton.bones : []; };
    // ---- a character's build, read once from its skin: joints and flesh in the figure's own metres
    const builds = new Map();
    function build(rig) {
      const key = rig.character || rig.root.uuid; rig.bodyBones = rig.bodyBones || skeletonOf(rig); if (builds.has(key)) return builds.get(key);
      let mesh = null; rig.root.traverse(q => { if (q.isSkinnedMesh && (!mesh || q.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = q; });
      if (!mesh) return null; const S = mesh.skeleton, at = {}, B = { seg: [], h: 0 };
      S.bones.forEach((b, i) => { at[b.name.replace(/^Bip01[_ ]?/, '').replace(/ /g, '_')] = i; });
      if (SEG.some(s => at[s.bone] == null || s.end && at[s.end] == null) || at.Spine1 == null || at.Neck == null) { builds.set(key, null); return null; }
      const bind = n => { const m = m1.copy(S.boneInverses[at[n]]).invert(), p = V(), q = Q(); m.decompose(p, q, v3); return { p, q }; };
      const J = {}; for (const s of SEG) { J[s.bone] = J[s.bone] || bind(s.bone); if (s.end) J[s.end] = J[s.end] || bind(s.end); } J.Spine1 = bind('Spine1'); J.Neck = bind('Neck'); J.L_Toe = at.L_Toe0 != null ? bind('L_Toe0') : null;
      for (const s of SEG) {
        const a = J[s.bone], ref = Q(); if (s.end) { v1.subVectors(J[s.end].p, a.p); ref.setFromUnitVectors(DOWN, v1.clone().normalize()); }
        B.seg.push({ ref, off: ref.clone().invert().multiply(a.q), len: s.end ? v1.length() : 0, joint: a.p.clone(), pts: [] }); // (off: from the segment's turn to its bone's)
      }
      // (a vertex is its heaviest bone's, and that bone's segment's: a finger's the forearm's, a jaw's the head's)
      const segOf = S.bones.map(b => { for (let q = b; q; q = q.parent) { const n = q.name.replace(/^Bip01[_ ]?/, '').replace(/ /g, '_'); const i = SEG.findIndex(s => s.bone === n); if (i >= 0) return i; if (n === 'Spine') return 0; if (n === 'Spine1' || n === 'Neck') return 1; } return -1; });
      rig.root.traverse(q => { if (!q.isSkinnedMesh) return; const P = q.geometry.attributes.position, I = q.geometry.attributes.skinIndex, K = q.geometry.attributes.skinWeight, step = Math.max(1, Math.floor(P.count / 3000));
        for (let i = 0; i < P.count; i += step) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = K.getComponent(i, k); if (x > w) { w = x; b = I.getComponent(i, k); } } const s = segOf[q.skeleton.bones[b] === S.bones[b] ? b : S.bones.findIndex(z => z.name === q.skeleton.bones[b].name)]; if (!(s >= 0)) continue;
          v1.fromBufferAttribute(P, i).applyMatrix4(q.bindMatrix).sub(B.seg[s].joint).applyQuaternion(q1.copy(B.seg[s].ref).invert()); B.seg[s].pts.push(v1.x, v1.y, v1.z); B.h = Math.max(B.h, v1.y + B.seg[s].joint.y);
          // (about a knee: where the corner is in the thigh's frame and in the shin's, and how much of it is the shin's)
          if (s > 6 && s < 11) { const t = s & 1 ? s : s - 1, c = t + 1; v2.fromBufferAttribute(P, i).applyMatrix4(q.bindMatrix); if (v2.distanceTo(B.seg[c].joint) < 0.13) { let wt = 0, wc = 0; for (let k = 0; k < 4; k++) { const x = K.getComponent(i, k), g = segOf[S.bones.findIndex(z => z.name === q.skeleton.bones[I.getComponent(i, k)].name)]; if (g === t) wt += x; if (g === c) wc += x; } if (wt + wc > 0.5) { const a = v2.clone().sub(B.seg[t].joint).applyQuaternion(q1.copy(B.seg[t].ref).invert()), d = v2.clone().sub(B.seg[c].joint).applyQuaternion(q1.copy(B.seg[c].ref).invert()); (B.seg[t].bend = B.seg[t].bend || []).push([a, d, wc / (wt + wc)]); } } } } });
      // (bent, the skin of a knee is the mean of where the two bones would have it, 3 cm inside either: the corners that are lowest as one kneels)
      for (let t = 7; t < 10; t += 2) { const g = B.seg[t], keep = new Set(); for (let th = 0.9; th < 2.5; th += 0.25) for (let d = -0.4; d < 1.3; d += 0.2) { let m = -9, at = null; q1.setFromAxisAngle(X, th); for (const q of g.bend || []) { v1.copy(q[1]).applyQuaternion(q1); v1.y -= g.len; v1.lerp(q[0], 1 - q[2]); const l = -v1.y * Math.cos(d) + v1.z * Math.sin(d); if (l > m) { m = l; at = q; } } if (at) keep.add(at); } g.bend = [...keep]; }
      const pc = (a, k) => a[Math.min(a.length - 1, Math.max(0, Math.round((a.length - 1) * k)))];
      B.seg.forEach((s, i) => { const x = [], y = [], z = []; for (let k = 0; k < s.pts.length; k += 3) { x.push(s.pts[k]); y.push(s.pts[k + 1]); z.push(s.pts[k + 2]); } const P = s.pts; s.pts = null; if (i > 6) { s.hull = []; for (let a = 0; a < (i > 10 ? 80 : 24); a++) { const t = i > 10 ? (Math.floor(a / 16) - 2) * 0.45 : 0, w = i > 10 ? a / 8 : a / 12, cx = Math.sin(t), cy = Math.cos(w * Math.PI) * Math.cos(t), cz = Math.sin(w * Math.PI) * Math.cos(t); let m = -9, at = -1; for (let k = 0; k < P.length; k += 3) { const q = P[k] * cx + P[k + 1] * cy + P[k + 2] * cz; if (q > m) { m = q; at = k; } } if (at >= 0 && !s.hull.some(q => q[1] === P[at + 1] && q[2] === P[at + 2])) s.hull.push([P[at], P[at + 1], P[at + 2]]); } } // (a leg's own outline seen from the side, a foot's from all round, as it may lie on its edge: what kneels and stands is held to it both ways)
        s.at = h => { const X = [], Z = []; for (let k = 0; k < P.length; k += 3) if (Math.abs(P[k + 1] - h) < 0.05) { X.push(P[k]); Z.push(P[k + 2]); } if (X.length < 8) return s.box.slice(0, 2).concat(s.box.slice(4)); X.sort((a, b) => a - b); Z.sort((a, b) => a - b); const c = i > 2 && i < 7 ? 0.01 : 0.03; return [pc(X, c), pc(X, 1 - c), pc(Z, Math.min(c, 0.02)), pc(Z, 1 - Math.min(c, 0.02))]; }; s.at.pts = P; for (const a of [x, y, z]) a.sort((a, b) => a - b); const e = x.length ? 1 : 0; s.box = e ? [pc(x, 0.03), pc(x, 0.97), pc(y, 0.02), pc(y, 0.98), pc(z, 0.02), pc(z, 0.98)] : [-0.05, 0.05, -s.len, 0, -0.05, 0.05]; });
      B.hand = ['L', 'R'].map((d, k) => B.seg[4 + k * 2].ref.clone().invert().multiply(bind(d + '_Hand').q)); // (straight on from the forearm)
      B.finger = {}; for (const n in at) if (/^[LR]_(Finger|Toe0$)/.test(n)) { const u = S.bones[at[n]].parent.name.replace(/^Bip01[_ ]?/, '').replace(/ /g, '_'); if (at[u] != null) B.finger[n] = bind(u).q.invert().multiply(bind(n).q); }
      // where each segment turns on the one above it, in that one's frame
      const piv = (i, j, p) => v1.subVectors(p, B.seg[i].joint).applyQuaternion(q1.copy(B.seg[i].ref).invert()).clone();
      const waist = J.Spine1.p.clone().lerp(J.Spine2.p, 0.5);
      SEG.forEach((s, i) => { if (s.up == null) return; const p = i === 1 ? waist : i === 2 ? J.Neck.p : B.seg[i].joint; B.seg[i].pa = piv(s.up, i, p); B.seg[i].pb = piv(i, i, p); });
      B.toe = J.L_Toe ? Math.hypot(J.L_Toe.p.z - J.L_Foot.p.z, 0) + 0.07 : 0.2; B.sole = B.seg[11].joint.y; // (how far the toes go before the ankle, how high the ankle stands)
      // the spheres a segment meets the world with, in its frame: a row along a limb, a pair or two across the trunk
      B.seg.forEach((s, i) => {
        if (i >= N) return; const [x0, x1, y0, y1, z0, z1] = s.box, S = s.balls = [], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (i === 2) S.push([0, (y0 + y1) / 2 + 0.02, z1 - 0.1, 0.1], [0, y0 + 0.075, z1 - 0.065, 0.055]); // (the skull to the brow, and the chin)
        else if (i < 2) for (const h of i ? [y1 - 0.1, (y0 + y1) / 2, y0 + 0.06] : [y1 - 0.07, 0]) { const [a, b, f, g] = s.at(h), r = clamp((g - f) / 2, 0.07, 0.17), e = Math.max(0.01, Math.min((b - a) / 2, 0.2) - r); S.push([(a + b) / 2 - e, h, (f + g) / 2, r], [(a + b) / 2 + e, h, (f + g) / 2, r]); } // (as deep at each height as the body and its clothes are there)
        else for (const [h, more] of [[-0.03, 0], [-s.len * 0.55, 0], [-s.len, i < 7 ? 0.065 : 0.04]]) { const [a, b, f, g] = s.at(h), r = clamp(Math.max(b - a, g - f) / 2, more || 0.035, i > 6 ? 0.11 : 0.105); S.push([clamp((a + b) / 2, -0.03, 0.03), h, clamp((f + g) / 2, -0.03, 0.03), r]); }
        if (i === 8 || i === 10) S.push([0, -s.len - 0.115, 0.06, 0.04]); // (the foot, its toes pointed as they are in a dive)
        for (const q of S) q[3] += i === 1 ? 0.04 : !i ? 0.03 : i === 2 ? 0.022 : i < 7 ? 0.035 : 0.012; // (a fold of cloth, the few hundredths of the skin the measure leaves out)
        // (what they carry, or wear out beyond that, a rucksack, a bag, long hair: up to eight balls about whatever skin of the trunk and the head the bars leave out. A fall goes without them; room() has them)
        if (i < 3) { const P = s.at.pts, out = [], C = S.map(q => q.slice()); s.more = []; for (let k = 0; k < P.length; k += 3) { let m = 9; for (let a = 0; a < C.length; a += 2) { const A = C[a], Z = C[a + 1], ux = Z[0] - A[0], uy = Z[1] - A[1], uz = Z[2] - A[2], t = clamp(((P[k] - A[0]) * ux + (P[k + 1] - A[1]) * uy + (P[k + 2] - A[2]) * uz) / Math.max(1e-6, ux * ux + uy * uy + uz * uz), 0, 1); m = Math.min(m, Math.hypot(P[k] - A[0] - ux * t, P[k + 1] - A[1] - uy * t, P[k + 2] - A[2] - uz * t) - A[3] - (Z[3] - A[3]) * t); } if (m > 0.02) out.push([P[k], P[k + 1], P[k + 2], m]); }
          while (out.length > 5 && s.more.length < 8) { const f = out.reduce((a, b) => (b[3] > a[3] ? b : a)), n = out.filter(q => Math.hypot(q[0] - f[0], q[1] - f[1], q[2] - f[2]) < 0.16), c = [0, 1, 2].map(a => n.reduce((x, q) => x + q[a], 0) / n.length), r = Math.min(0.12, Math.max(...n.map(q => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]))) * 0.85 + 0.01); if (n.length > 5) s.more.push([...c, r]); for (const q of n) out.splice(out.indexOf(q), 1); } }
        s.com = i < 3 ? V().set(cx, (y0 + y1) / 2, cz) : V().set(0, -s.len * 0.45, 0); s.at = null;
      });
      builds.set(key, B); return B;
    }

    // ---- a pose: where the pelvis' joint is and how each segment is turned, in the world
    const newPose = () => ({ p: V(), q: SEG.map(Q), J: SEG.map(V) });
    const copyPose = (a, b) => { a.p.copy(b.p); for (let i = 0; i < ALL; i++) a.q[i].copy(b.q[i]); return a; };
    const mixPose = (out, a, b, k) => { out.p.lerpVectors(a.p, b.p, k); for (let i = 0; i < ALL; i++) out.q[i].slerpQuaternions(a.q[i], b.q[i], k); return out; };
    function joints(F, P) { // (every segment's joint, from the pelvis out)
      const B = F.b, s = F.scale; P.J[0].copy(P.p); for (let i = 1; i < ALL; i++) { const u = SEG[i].up; P.J[i].copy(F.pa[i]).multiplyScalar(s).applyQuaternion(P.q[u]).add(P.J[u]); if (i < 3) P.J[i].sub(v3.copy(B.seg[i].pb).multiplyScalar(s).applyQuaternion(P.q[i])); } return P;
    }
    // (swing about x and z together, then twist about the segment: the same split `angles` reads)
    const turn = (x, z, y, out) => { const a = Math.hypot(x, z), k = a > 1e-6 ? Math.sin(a / 2) / a : 0.5; q4.set(x * k, 0, z * k, Math.cos(a / 2)); return out.setFromAxisAngle(Y, y).premultiply(q4); };
    const A = [0, 0, 0]; function angles(q) { // (of a turn: swing x, swing z, twist y)
      let w = q.w, y = q.y; const n = Math.hypot(w, y); if (n < 1e-6) { w = 1; y = 0; } else { w /= n; y /= n; }
      q4.set(q.x, q.y, q.z, q.w).multiply(q3.set(0, -y, 0, w)); if (q4.w < 0) q4.set(-q4.x, -q4.y, -q4.z, -q4.w); const s = Math.hypot(q4.x, q4.z), a = s > 1e-6 ? 2 * Math.atan2(s, q4.w) / s : 2; A[0] = q4.x * a; A[1] = q4.z * a; A[2] = ang(2 * Math.atan2(y, w)); return A;
    }
    const limOf = SEG.map(s => LIM[s.k] || LIM[s.k.slice(0, -1)] || null), left = SEG.map(s => (/R$/.test(s.k) ? -1 : 1));
    function setPose(P, K, h, dy) { // (a key's turns, facing h; its place is the caller's)
      P.q[0].setFromAxisAngle(Y, Math.PI - h).multiply(q1.setFromAxisAngle(X, K.pitch));
      for (let i = 1; i < ALL; i++) { turn(K.T[i * 3], K.T[i * 3 + 1], K.T[i * 3 + 2], q2); P.q[i].copy(P.q[SEG[i].up]).multiply(q2); } return P;
    }
    // the ground under a point of a fall, asked of the floor once a cell and kept for that fall: a kerb is a short ramp, a wall a high one
    const CELL = 0.2, SIDE = 80, WALL = 3;
    const cellAt = (F, i, j) => { i = clamp(i, 0, SIDE - 1); j = clamp(j, 0, SIDE - 1); const k = i * SIDE + j; let h = F.map[k]; if (h !== h) { const z = o.floor ? o.floor(F.x0 + i * CELL, F.y0 + j * CELL, F.ground) : F.ground; h = F.map[k] = z == null || z > F.ground + 0.6 ? F.ground + WALL : z; } return h; };
    const slope = { x: 0, z: 0 }; function height(F, x, z) { // (three's x and z; its slope left in `slope`)
      const u = (x - F.x0) / CELL, v = (-z - F.y0) / CELL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h00 = cellAt(F, i, j), h10 = cellAt(F, i + 1, j), h01 = cellAt(F, i, j + 1), h11 = cellAt(F, i + 1, j + 1);
      slope.x = ((h10 - h00) * (1 - b) + (h11 - h01) * b) / CELL; slope.z = -((h01 - h00) * (1 - a) + (h11 - h10) * a) / CELL; return (h00 * (1 - a) + h10 * a) * (1 - b) + (h01 * (1 - a) + h11 * a) * b;
    }
    const flat = (F, x, z) => { const h = height(F, x, z); return h > F.ground + 0.5 ? F.ground : h; }; // (a wall is no floor)
    // how far the lowest of a pose is over the ground (hands, knees, toes, belly: the same spheres the fall uses, and the soles)
    const ballLow = (F, P, i, b) => { v1.set(b[0], b[1], b[2]).multiplyScalar(F.scale).applyQuaternion(P.q[i]).add(P.J[i]); return v1.y - b[3] * F.scale - flat(F, v1.x, v1.z); };
    const skinLow = (F, P, i) => { let m = 9; for (const q of F.b.seg[i].hull) { v1.set(q[0], q[1], q[2]).multiplyScalar(F.scale).applyQuaternion(P.q[i]).add(P.J[i]); m = Math.min(m, v1.y - flat(F, v1.x, v1.z)); } return m; };
    function low(F, P, legs = true) { // (legs false: all but the shins and feet)
      joints(F, P); let m = 9; for (let i = 0; i < N; i++) if (legs || i !== 8 && i !== 10) for (const b of F.b.seg[i].balls) m = Math.min(m, ballLow(F, P, i, b));
      return legs ? Math.min(m, skinLow(F, P, 11), skinLow(F, P, 12)) : m;
    }

    // ---- the pose on the bones, and off them again
    const SLOTS = [['Pelvis', 0], ['Spine', 0, 'held'], ['Spine1', 0.5], ['Spine2', 1], ['Neck', 1.5], ['Head', 2], ['L_Clavicle', 1, 'held'], ['R_Clavicle', 1, 'held']]; for (let i = 3; i < ALL; i++) SLOTS.push([SEG[i].bone, i]); SLOTS.push(['L_Hand', 4, 'hand'], ['R_Hand', 6, 'hand']);
    for (const h of ['L', 'R']) for (const f of ['0', '01', '02', '1', '11', '12', '2', '21', '22', '3', '31', '32', '4', '41', '42']) SLOTS.push([`${h}_Finger${f}`, 0, 'finger']); SLOTS.push(['L_Toe0', 0, 'finger'], ['R_Toe0', 0, 'finger']);
    const newSlots = () => SLOTS.map(([n, i, own]) => ({ n, a: 'Bip01_' + n, c: 'Bip01 ' + n.replace(/_/g, ' '), i, own, seg: !own && Number.isInteger(i), leg: !own && (!i || i > 6) || n === 'Spine', moves: !own && (i === 0 || i === 2) || /Clavicle/.test(n), b: null, q: Q(), p: V(), set: Q(), setP: V(), w: Q(), rel: Q(), at: V() }));
    function bonesOf(F) { const B = F.who.rig.bodyBones = F.who.rig.bodyBones || skeletonOf(F.who.rig); for (const e of F.bones) { e.b = null; for (const b of B) if (b.name === e.a || b.name === e.c) { e.b = b; break; } } F.pelvis = F.bones[0]; F.chest = F.bones[3].b; }
    function read(F, P) { // (the clip's pose as it stands on the bones)
      F.who.rig.root.updateWorldMatrix(true, true); for (const e of F.bones) if (e.seg) { e.b.matrixWorld.decompose(v1, q1, v2); if (e.i === 0) { P.p.copy(v1); F.scale = v2.x / F.unit; } P.q[e.i].copy(q1).multiply(q2.copy(F.b.seg[e.i].off).invert()); } return P;
    }
    // k: how much of it is the fall's (its last moments go over to the clip's own bones)
    // (not the legs': between a stride and a foot held off the ground lies one that is in it)
    function write(F, P, up1 = 1) {
      const R = F.who.rig.root; R.updateWorldMatrix(true, false); joints(F, P);
      for (const e of F.bones) {
        const b = e.b, k = e.leg ? 1 : up1; if (!b) continue; e.q.copy(b.quaternion); if (e.moves) e.p.copy(b.position);
        if (e.own === 'finger') { const f = F.b.finger[e.n]; if (f) b.quaternion.slerp(f, k * (F.ph === 'dive' ? clamp(F.t / 0.12, 0, 1) : 1)); e.set.copy(b.quaternion); continue; } // (open: a runner's fists are closed, and their toes bent)
        // (between two segments, the spine and the neck: half of each)
        if (e.own === 'hand') palm(F, P, e); else if (e.own) e.w.copy(P.q[e.i]).multiply(e.rel); else if (e.i === 0.5) e.w.copy(P.q[0]).slerp(P.q[1], 0.5).multiply(F.spine1); else if (e.i === 1.5) e.w.copy(P.q[1]).slerp(P.q[2], 0.5).multiply(F.neck); else e.w.copy(P.q[e.i]).multiply(F.b.seg[e.i].off);
        const up = b.parent; up.updateWorldMatrix(true, false);
        // (the head where the fall has it: the neck between bends by half, and left it 8 cm lower; the collarbones where the chest has them)
        if (e.moves) { if (e.i === 1) v1.copy(e.at).multiplyScalar(F.scale).applyQuaternion(P.q[1]).add(F.chest.getWorldPosition(v2)); else v1.copy(P.J[e.i]); up.worldToLocal(v1); b.position.lerp(v1, k); e.setP.copy(b.position); }
        up.matrixWorld.decompose(v1, q1, v2); q2.copy(q1.invert()).multiply(e.w); b.quaternion.slerp(q2, k); e.set.copy(b.quaternion);
      }
      F.laid = true;
    }
    // the first strides after it: the clip as it is, leaning into the run from the hips
    function leaning(F, a) {
      const e = F.pelvis, b = e.b; for (const x of F.bones) if (x.b) { x.q.copy(x.b.quaternion); x.set.copy(x.b.quaternion); if (x.moves) { x.p.copy(x.b.position); x.setP.copy(x.b.position); } }
      const h = F.who.at().h, l = F.bones[12], g = F.bones[14]; v3.set(-Math.cos(h), 0, -Math.sin(h)); q4.setFromAxisAngle(v3, a); b.updateWorldMatrix(true, true); l.b.matrixWorld.decompose(v1, l.w, v2); g.b.matrixWorld.decompose(v1, g.w, v2); // (the thighs stay the clip's)
      b.matrixWorld.decompose(v1, q1, v2); q1.premultiply(q4); b.parent.matrixWorld.decompose(v1, q2, v2); b.quaternion.copy(q2.invert().multiply(q1)); e.set.copy(b.quaternion); b.updateWorldMatrix(false, true);
      for (let i = 12; i < 15; i += 2) { const x = F.bones[i]; x.b.parent.matrixWorld.decompose(v1, q2, v2); x.b.quaternion.copy(q2.invert().multiply(x.w)); x.set.copy(x.b.quaternion); }
      F.laid = true;
    }
    // a hand goes on along its forearm, and where that is into the ground it lies flat on it
    function palm(F, P, e) {
      const L = 0.19 * F.scale, g = F.b.hand[e.i === 4 ? 0 : 1]; e.w.copy(P.q[e.i]).multiply(g); v1.copy(DOWN).applyQuaternion(P.q[e.i]); e.b.getWorldPosition(v2);
      const top = (flat(F, v2.x, v2.z) + 0.1 - v2.y) / L; // (10 cm: half a hand's thickness and its fingers' bend)
      if (top > v1.y) { const now = Math.asin(clamp(v1.y, -1, 1)), to = Math.asin(clamp(top, -1, 0.5)); v2.copy(v1); v2.y = 0; if (v2.lengthSq() < 0.03) v2.set(Math.sin(F.h), 0, -Math.cos(F.h)); v2.normalize().cross(Y); e.w.premultiply(q2.setFromAxisAngle(v2, clamp(to - now, 0, 1.6))); }
    }
    function off(F) { if (!F.laid) return; F.laid = false; for (const e of F.bones) { if (!e.b) continue; if (e.b.quaternion.equals(e.set)) e.b.quaternion.copy(e.q); if (e.moves && e.b.position.equals(e.setP)) e.b.position.copy(e.p); } }

    // ---- the ragdoll: made once each, behind the loader, and sized to whoever falls
    function load() {
      return loading || (loading = import(new URL('vendor/cannon-es/cannon-es.js', document.baseURI).href).then(m => { C = m; for (let i = 0; i < MAX; i++) pool.push(newFall(doll())); st.loaded = true; }).catch(e => { console.warn('body: the physics did not load', e); }));
    }
    // What a segment's spheres meet is asked for here and not of cannon-es: its own pass makes a hull of every cell of ground it
    // touches in the middle of a fall, gives each touching point the friction of the whole body's weight (four under a chest held it four
    // times as hard as the ground can), and takes that limit as an impulse where it is a force (a slide from 4 m/s ended in 7 cm). Here:
    // the ground, whatever stands near and the body's own limbs, each point an equation from a store, friction shared among a segment's points
    const TOUCH = 72, STAND = 16, SELF = [[4, 1], [6, 1], [4, 2], [6, 2], [4, 6], [8, 10], [7, 9], [8, 9], [10, 7], [4, 7], [6, 9]];
    function doll() {
      const W = new C.World({ gravity: new C.Vec3(0, -G, 0), allowSleep: false }), D = { W, B: [], T: [], F: null, E: [], n: 0, on: new Int16Array(N), S: [], s: 0, ground: new C.Body({ mass: 0 }) }; W.broadphase.collisionPairs = () => {}; W.solver.iterations = 14; W.solver.tolerance = 0;
      for (let i = 0; i < N; i++) { const b = new C.Body({ mass: 1, linearDamping: 0.01, angularDamping: 0.05 }); b.seg = i; W.addBody(b); D.B.push(b); }
      for (let i = 1; i < N; i++) { const c = new C.PointToPointConstraint(D.B[SEG[i].up], new C.Vec3(), D.B[i], new C.Vec3(), 1e5); W.addConstraint(c); D.T.push(c); }
      for (let i = 0; i < TOUCH; i++) { const n = new C.ContactEquation(D.B[0], D.ground), a = new C.FrictionEquation(D.B[0], D.ground, 1), b = new C.FrictionEquation(D.B[0], D.ground, 1); n.setSpookParams(1e7, 3, DT); a.setSpookParams(1e7, 3, DT); b.setSpookParams(1e7, 3, DT); D.E.push({ n, a, b, mu: 0 }); }
      for (let i = 0; i < STAND; i++) D.S.push({ ref: null, box: false, x: 0, z: 0, y: 0, top: 0, r: 0, h: 0, hl: 0, hw: 0, m: 0, dx: 0, dz: 0, body: new C.Body({ mass: 0 }) });
      const S = W.solver, solve = S.solve.bind(S);
      S.solve = (dt, w) => { touch(D); for (let i = 0; i < D.n; i++) { const e = D.E[i], i1 = e.n.bi.seg, lim = e.mu * D.B[i1].mass * G * dt / Math.max(1, D.on[i1]); e.a.maxForce = e.b.maxForce = lim; e.a.minForce = e.b.minForce = -lim; S.addEquation(e.n); S.addEquation(e.a); S.addEquation(e.b); } return solve(dt, w); };
      return D;
    }
    // one point: of body b, its sphere's middle at (x, y, z), r wide, met by `to` from the way (nx, ny, nz) points out of it, d deep
    function point(D, b, x, y, z, r, to, nx, ny, nz, d, mu) {
      if (D.n >= TOUCH) return; const e = D.E[D.n++], n = e.n, p = b.position; n.bi = e.a.bi = e.b.bi = b; n.bj = e.a.bj = e.b.bj = to; n.ni.set(-nx, -ny, -nz); n.ri.set(x - nx * r - p.x, y - ny * r - p.y, z - nz * r - p.z);
      n.rj.set(x - nx * (r - d) - to.position.x, y - ny * (r - d) - to.position.y, z - nz * (r - d) - to.position.z); n.ni.tangents(e.a.t, e.b.t); for (const f of [e.a, e.b]) { f.ri.copy(n.ri); f.rj.copy(n.rj); } e.mu = mu; D.on[b.seg]++;
    }
    const c1 = { x: 0, y: 0, z: 0 }, c2 = { x: 0, y: 0, z: 0 };
    const ballAt = (D, i, k, out) => { const q = D.F.b.seg[i].balls[k], g = D.F.b.seg[i].com, b = D.B[i], s = D.F.scale; v1.set((q[0] - g.x) * s, (q[1] - g.y) * s, (q[2] - g.z) * s).applyQuaternion(q1.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w)); out.x = v1.x + b.position.x; out.y = v1.y + b.position.y; out.z = v1.z + b.position.z; return q[3] * s; };
    const way = { x: 0, y: 0, z: 0, d: 0 }; function against(S, x, y, z, r) { // (how deep a sphere is in what stands there, and the way out: by its side or over its top; off a dog's back they slide, or they lay on him)
      let d; if (S.box) { const s = Math.sin(S.h), c = -Math.cos(S.h), dx = x - S.x, dz = z - S.z, u = dx * s + dz * c, w = dx * c - dz * s, pu = S.hl + r - Math.abs(u), pw = S.hw + r - Math.abs(w); if (pu <= 0 || pw <= 0) return 0; if (pu < pw) { d = pu; way.x = s * Math.sign(u); way.z = c * Math.sign(u); } else { d = pw; way.x = c * Math.sign(w); way.z = -s * Math.sign(w); } }
      else { const dx = x - S.x, dz = z - S.z, l = Math.hypot(dx, dz); d = S.r + r - l; if (d <= 0) return 0; way.x = l > 1e-4 ? dx / l : 1; way.z = l > 1e-4 ? dz / l : 0; }
      way.y = 0; const over = S.top + r - y; if (over <= 0) return 0; if (over < d) { d = over; const k = S.m > 0 && S.m < 20 ? 0.8 : 0; way.x *= k; way.z *= k; way.y = k ? 0.6 : 1; } return way.d = d;
    }
    function touch(D) {
      const F = D.F; D.n = 0; D.on.fill(0); for (let s = 0; s < D.s; s++) { const b = D.S[s].body; b.vlambda.set(0, 0, 0); b.wlambda.set(0, 0, 0); }
      for (let i = 0; i < N; i++) for (let k = 0; k < F.b.seg[i].balls.length; k++) {
        const r = ballAt(D, i, k, c1), h = height(F, c1.x, c1.z), l = 1 / Math.hypot(slope.x, 1, slope.z), d = r - (c1.y - h) * l; if (d > 0) point(D, D.B[i], c1.x, c1.y, c1.z, r, D.ground, -slope.x * l, l, -slope.z * l, Math.min(d, 0.12), F.mu);
        for (let s = 0; s < D.s; s++) { const S = D.S[s]; if (against(S, c1.x, c1.y, c1.z, r) > 0) { S.met = true; point(D, D.B[i], c1.x, c1.y, c1.z, r, S.body, way.x, way.y, way.z, Math.min(way.d, 0.05), 0.3); } }
      }
      // (its own limbs: not a joint's two, and a little thinner than against the world, as flesh gives)
      for (const [i, j] of SELF) for (let k = i < 7 || j < 7 ? 1 : 0; k < F.b.seg[i].balls.length; k++) for (let m = 0; m < F.b.seg[j].balls.length; m++) { if (i > 6 && (k === 0 || m === 0)) continue; const r = ballAt(D, i, k, c1) * 0.85, q = ballAt(D, j, m, c2) * 0.85, x = c1.x - c2.x, y = c1.y - c2.y, z = c1.z - c2.z, l = Math.hypot(x, y, z), d = r + q - l; if (d > 0 && l > 1e-3) { point(D, D.B[i], c1.x, c1.y, c1.z, r, D.B[j], x / l, y / l, z / l, Math.min(d, 0.04), 0.2); } }
    }
    // what stands about a faller, asked for once a frame
    let asked = null; const put = {
      round(ref, x, y, z, r, top, vx = 0, vy = 0, m = 0) { const S = stand(ref, x, y, vx, vy, m); if (!S) return; S.box = false; S.r = r + (m > 0 ? 0.05 : 0); /* (somebody who gives is met a hand's breadth early: at 5 m/s a face is 4 cm on before the next step) */ S.y = z; S.top = z + top; },
      box(ref, x, y, z, h, hl, hw, top, vx = 0, vy = 0) { const S = stand(ref, x, y, vx, vy, 0); if (!S) return; S.box = true; S.h = h; S.hl = hl; S.hw = hw; S.y = z; S.top = z + top; },
    };
    function stand(ref, x, y, vx, vy, m) { const D = asked; if (D.s >= STAND || ref === D.F.who || ref && ref === D.F.who.ref) return null; const S = D.S[D.s++], b = S.body; S.ref = ref; S.x = x; S.z = -y; S.m = m; S.dx = S.dz = 0; S.met = false; b.position.set(x, 0, -y); b.velocity.set(vx, 0, -vy); b.invMassSolve = m > 0 ? 1 / m : 0; return S; }
    function about(F) { const D = F.d; D.s = 0; if (!o.near) return; asked = D; o.near(F.P.p.x, -F.P.p.z, 2.2, put); }
    // (whoever was run into took the other half of each impulse: said once a frame, and they go faster by it in the steps left of this one)
    const share = D => { for (let s = 0; s < D.s; s++) { const S = D.S[s]; if (!S.m || !S.met) continue; const v = S.body.vlambda; S.dx += v.x; S.dz += v.z; S.body.velocity.x += v.x; S.body.velocity.z += v.z; } };
    const tellHits = D => { if (!o.hit) return; for (let s = 0; s < D.s; s++) { const S = D.S[s]; if (S.dx || S.dz) o.hit(S.ref, S.dx, -S.dz); S.dx = S.dz = 0; } };
    function size(F) {
      const D = F.d, s = F.scale, mass = F.mass;
      for (let i = 0; i < N; i++) {
        const b = D.B[i], g = F.b.seg[i], m = SEG[i].m * mass; b.mass = m; b.invMass = 1 / m;
        // (a limb's own inertia about its length is a hundredth of that across it, and a chain of such turns to noise: no axis under a third)
        const L = i < 3 ? 0 : g.len * s, w = (g.box[1] - g.box[0]) * s, h = (g.box[3] - g.box[2]) * s, d = (g.box[5] - g.box[4]) * s, Ix = L ? m * L * L / 9 : m * (h * h + d * d) / 12, Iz = L ? Ix : m * (w * w + h * h) / 12, Iy = Math.max(L ? 0 : m * (w * w + d * d) / 12, Ix * 0.35);
        b.inertia.set(Ix, Iy, Iz); b.invInertia.set(1 / Ix, 1 / Iy, 1 / Iz); F.I[i] = (L ? 2.2 : i === 2 ? 1.5 : 0.8) * Ix;
      }
      for (let i = 1; i < N; i++) { const c = D.T[i - 1], g = F.b.seg[i], u = F.b.seg[SEG[i].up]; v1.copy(F.pa[i]).sub(u.com).multiplyScalar(s); c.pivotA.set(v1.x, v1.y, v1.z); v1.copy(g.pb).sub(g.com).multiplyScalar(s); c.pivotB.set(v1.x, v1.y, v1.z); }
    }
    // (a pose and the one dt before it: each segment's place and turn, and its two speeds)
    function drop(F, P0, P1, dt) {
      joints(F, P0); joints(F, P1); const D = F.d; size(F);
      for (let i = 0; i < N; i++) {
        const b = D.B[i]; v1.copy(F.b.seg[i].com).multiplyScalar(F.scale).applyQuaternion(P1.q[i]).add(P1.J[i]); v2.copy(F.b.seg[i].com).multiplyScalar(F.scale).applyQuaternion(P0.q[i]).add(P0.J[i]);
        b.position.set(v1.x, v1.y, v1.z); b.quaternion.set(P1.q[i].x, P1.q[i].y, P1.q[i].z, P1.q[i].w); v1.sub(v2).divideScalar(dt); b.velocity.set(v1.x, v1.y, v1.z);
        q1.copy(P1.q[i]).multiply(q2.copy(P0.q[i]).invert()); rot(q1, v1).divideScalar(dt).clampLength(0, 14); b.angularVelocity.set(v1.x, v1.y, v1.z); b.force.set(0, 0, 0); b.torque.set(0, 0, 0);  b.updateInertiaWorld(true);
      }
    }
    const rot = (q, out) => { const s = q.w < 0 ? -1 : 1, n = Math.hypot(q.x, q.y, q.z), a = n > 1e-7 ? 2 * Math.atan2(n, q.w * s) / n : 2; return out.set(q.x * s * a, q.y * s * a, q.z * s * a); };
    // the muscles and the limits: a turn asked of each pair, towards the pose they brace in and, past a limit, back to it at once
    const rest = Q().setFromAxisAngle(X, REST), LIMK = 1900, PAST = 0.3, LIMC = 20;
    function muscles(F, K, tone) {
      const D = F.d; for (let i = 1; i < N; i++) {
        const a = D.B[SEG[i].up], b = D.B[i], L = limOf[i], s = left[i]; q1.set(a.quaternion.x, a.quaternion.y, a.quaternion.z, a.quaternion.w); q2.copy(q1).invert().multiply(q3.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w));
        const arm = i === 3 || i === 5, rel = F.rel.copy(q2); if (arm) q2.premultiply(q3.copy(rest).invert()); const g = angles(q2), x = clamp(g[0], L[0], L[1]), z = s > 0 ? clamp(g[1], L[2], L[3]) : clamp(g[1], -L[3], -L[2]), y = clamp(g[2], L[4], L[5]); { const e = Math.max(Math.abs(g[0] - x), Math.abs(g[1] - z), Math.abs(g[2] - y)); if (e > F.bent) F.bent = e; }
        const lim = turn(x, z, y, F.lim), want = turn(K.T[i * 3], K.T[i * 3 + 1], K.T[i * 3 + 2], F.want); if (arm) lim.premultiply(rest); const t = tone * (i === 2 ? 13 : 1); // (a face is what one keeps off the ground)
        rot(q2.copy(lim).multiply(q3.copy(rel).invert()), v1).multiplyScalar(LIMK); rot(q2.copy(want).multiply(q3.copy(lim).invert()), v2).multiplyScalar(170 * t); v1.add(v2).applyQuaternion(q1);
        const c = i === 2 ? 48 : LIMC, k = F.I[i], wx = b.angularVelocity.x - a.angularVelocity.x, wy = b.angularVelocity.y - a.angularVelocity.y, wz = b.angularVelocity.z - a.angularVelocity.z;
        v1.set(v1.x - c * wx, v1.y - c * wy, v1.z - c * wz);
        // (about its own length a limb is light: asked for as much there as across it, the turn overshot itself and grew)
        v2.copy(Y).applyQuaternion(q3.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w)); const along = v1.dot(v2); v1.addScaledVector(v2, -along).multiplyScalar(k).addScaledVector(v2, along * b.inertia.y); b.torque.x += v1.x; b.torque.y += v1.y; b.torque.z += v1.z; a.torque.x -= v1.x; a.torque.y -= v1.y; a.torque.z -= v1.z;
      }
    }
    function posed(F, P) { // (the pose the ragdoll is in; the feet follow their shins)
      const D = F.d; for (let i = 0; i < N; i++) { const q = D.B[i].quaternion; P.q[i].set(q.x, q.y, q.z, q.w); } const b = D.B[0]; P.p.copy(F.b.seg[0].com).multiplyScalar(-F.scale).applyQuaternion(P.q[0]); P.p.x += b.position.x; P.p.y += b.position.y; P.p.z += b.position.z;
      // (a blow bends a joint past its limit for a step or two, and the limit has it back: it is not drawn further than flesh gives, PAST)
      for (let i = 1; i < N; i++) { const L = limOf[i], s = left[i], arm = i === 3 || i === 5, p = i === 2 ? PAST * 1.5 : PAST, u = P.q[SEG[i].up]; q2.copy(u).invert().multiply(P.q[i]); if (arm) q2.premultiply(q3.copy(rest).invert()); const g = angles(q2), x = clamp(g[0], L[0] - p, L[1] + p), z = s > 0 ? clamp(g[1], L[2] - p, L[3] + p) : clamp(g[1], -L[3] - p, -L[2] + p), y = clamp(g[2], L[4] - p, L[5] + p); if (x === g[0] && z === g[1] && y === g[2]) continue; turn(x, z, y, F.lim); if (arm) F.lim.premultiply(rest); P.q[i].copy(u).multiply(F.lim); }
      for (let i = 11; i < 13; i++) P.q[i].copy(P.q[SEG[i].up]).multiply(F.ank[i - 11]); return P;
    }
    // (toes that would be in the ground point back along the shin instead)
    function toes(F, P) {
      joints(F, P); for (let i = 11; i < 13; i++) for (let k = 0; k < 14; k++) { if (skinLow(F, P, i) > -0.004) break; P.q[i].multiply(q1.setFromAxisAngle(X, 0.12)); }
    }

    // ---- a fall, from the first of it to on their feet
    const DIVE = 0.24, UP = [['fours', 0.34], ['heels', 0.3], ['knee', 0.26], ['', 0.34]], LAST = 3, LEAN = 0.3, AWAY = 0.55; // (LEAN, AWAY: into the run as they come up, rad, and how long it takes to go out of them, s)
    const newFall = d => { const F = { who: null, b: null, d, t: 0, ph: 'done', v: [0, 0], look: null, dive: true, mass: 62, mu: MU, I: new Float64Array(N), rel: Q(), lim: Q(), want: Q(), ank: [Q(), Q()], over: 0, bent: 0, acc: 0, down: 0, speed: 0, k: 0, ut: 0, h: 0, ground: 0, x0: 0, y0: 0, map: new Float32Array(SIDE * SIDE), scale: 1, unit: 1, spine1: Q(), neck: Q(), bones: newSlots(), pelvis: null, chest: null, laid: false, fresh: false, P: newPose(), P0: newPose(), P1: newPose(), from: newPose(), clip: newPose(), p0: V(), anc: V(), foot: V(), out: V(), sole: Q(), pa: SEG.map(V) }; d.F = F; return F; };
    const NONE = {};
    function fall(who, q = NONE) {
      const had = find(who.rig); if (!C || had && !(had.ph === 'off' || had.ph === 'up' && had.k === LAST)) return false; const b = build(who.rig); if (!b) return false; if (had) done(had); if (!pool.length) return false; // (hardly up, and down again)
      const F = pool.pop(), v = q.v; F.who = who; F.b = b; F.t = 0; F.ph = 'dive'; F.v[0] = v ? v[0] : 0; F.v[1] = v ? v[1] : 0; F.look = q.look || null; F.dive = q.dive !== false; F.mass = q.mass || 62; F.mu = MU * (1 - 0.35 * (o.wet ? o.wet() : 0)); F.over = F.bent = F.acc = F.down = F.speed = F.k = F.ut = 0; F.fresh = true; F.laid = false; F.d.s = 0; F.out.set(0, 0, 0);
      for (let i = 1; i < ALL; i++) F.pa[i].copy(b.seg[i].pa); bonesOf(F); live.push(F); st.falls++; st.active = live.length; return F;
    }
    const find = rig => { for (const F of live) if (F.who.rig === rig) return F; return null; };
    const of_ = who => { const F = find(who.rig || who); return F && !(F.ph === 'off' || F.ph === 'up' && F.k === LAST) ? F : null; };
    function begin(F) { // (the first frame of it: the clip's pose as it is now)
      const w = F.who.at(), S = F.bones, thigh = S[8 + 4].b, calf = S[8 + 5].b; F.fresh = false; F.h = w.h; F.ground = w.z; F.x0 = w.x - SIDE * CELL / 2; F.y0 = w.y - SIDE * CELL / 2; F.map.fill(NaN);
      // (the scale from the figure's metres to the world's: a bone's is a hundredth, so it is read against the bind pose's)
      F.who.rig.root.updateWorldMatrix(true, true); const th = thigh.getWorldPosition(v1).distanceTo(calf.getWorldPosition(v2)); F.pelvis.b.matrixWorld.decompose(v1, q1, v2); F.unit = v2.x / (th / F.b.seg[7].len);
      read(F, F.from); copyPose(F.P, F.from); F.p0.copy(F.from.p);
      const rel = (b, a, c, k, out) => { b.matrixWorld.decompose(v1, q1, v2); return out.copy(a).slerp(c, k).invert().multiply(q1); }, fq = F.from.q; rel(S[2].b, fq[0], fq[1], 0.5, F.spine1); rel(S[4].b, fq[1], fq[2], 0.5, F.neck);
      // (the collarbones as they are now, held to the chest: they hang from the neck, and the shoulders went with its every nod)
      for (const e of S) { if (e.own !== 'held' || !e.b) continue; rel(e.b, fq[e.i], fq[e.i], 0, e.rel); if (e.i === 1) e.at.setFromMatrixPosition(e.b.matrixWorld).sub(v1.setFromMatrixPosition(F.chest.matrixWorld)).divideScalar(F.scale).applyQuaternion(q1.copy(fq[1]).invert()); }
      // (the shoulders and the hips where this stride has them: they hang from the collarbones and the spine, which a run turns, and the bind pose's were 3 cm out)
      for (let i = 3; i < 10; i += 2) { const u = i < 7 ? 1 : 0; F.pa[i].setFromMatrixPosition(S[i + 5].b.matrixWorld).sub(v1.setFromMatrixPosition(S[u ? 3 : 0].b.matrixWorld)).divideScalar(F.scale).applyQuaternion(q1.copy(fq[u]).invert()); }
      setPose(F.P1, POSE.dive, F.h); if (!F.dive) F.t = DIVE;
    }
    // the dive: from the stride into arms out and the trunk down, going on at the speed they had
    function diving(F, t, P) {
      const k = clamp(t / DIVE, 0, 1), e = 0.7 * smooth(k) + 0.3 * k * k * (2 - k); mixPose(P, F.from, F.P1, F.dive ? e : 0); P.p.set(F.p0.x + F.v[0] * t, F.p0.y + (F.dive ? 0.35 * t - 0.5 * G * 0.55 * t * t : 0), F.p0.z - F.v[1] * t); return P;
    }
    // (anything of them in anything that stands there: a dive ends on it, and is a fall from then on)
    function inside(F) { const D = F.d; if (!D.s) return 0; joints(F, F.P); let m = 0; for (let i = 0; i < N; i++) for (const b of F.b.seg[i].balls) { v1.set(b[0], b[1], b[2]).multiplyScalar(F.scale).applyQuaternion(F.P.q[i]).add(F.P.J[i]); for (let s = 0; s < D.s; s++) m = Math.max(m, against(D.S[s], v1.x, v1.y, v1.z, b[3] * F.scale)); } return m; }
    function letGo(F) { const t = F.dive ? Math.min(F.t, DIVE) : 0; diving(F, t - 1 / 60, F.P0); diving(F, t, F.P); for (let i = 0; i < 2; i++) F.ank[i].copy(F.P.q[8 + i * 2]).invert().multiply(F.P.q[11 + i]); drop(F, F.P0, F.P, 1 / 60); F.ph = 'down'; F.acc = 0; }
    function physics(F, dt) {
      const D = F.d; F.acc = Math.min(F.acc + dt, DT * 6); while (F.acc >= DT) {
        F.acc -= DT; const c = D.B[1].position, down = c.y - flat(F, c.x, c.z) < 0.28 || F.t > 0.55 && c.y - flat(F, c.x, c.z) < 0.6 && Math.abs(D.B[1].velocity.y) < 0.8; // (or on top of somebody)
        F.down = down ? F.down + DT : F.down;
        muscles(F, down ? POSE.slide : POSE.dive, down ? 0.75 : 1); D.W.step(DT); share(D);
      }
      tellHits(D); posed(F, F.P); const p = D.B[0].velocity; F.speed = Math.hypot(p.x, p.z);
    }
    // getting up: which way they lie is the way they get up. Knees and toes stay where they are on the ground, then the front foot does
    const YEARN = [8, 10, 10, 11]; // (what each stretch turns about: both knees, both knees, the right one, the front foot)
    function rise(F) {
      F.ph = 'up'; F.k = 0; F.ut = 0; { const v = F.d.B[0].velocity; F.v[0] = v.x; F.v[1] = -v.z; }
      toes(F, F.P); joints(F, F.P); copyPose(F.from, F.P); v1.set(0, 1, 0).applyQuaternion(F.P.q[1]); F.h = Math.atan2(v1.x, -v1.z); setPose(F.P1, POSE.fours, F.h); hold(F);
    }
    const anchor = (F, P, out) => (F.k < 2 ? out.copy(P.J[8]).add(P.J[10]).multiplyScalar(0.5) : out.copy(P.J[YEARN[F.k]]));
    function hold(F) { joints(F, F.P); anchor(F, F.P, F.anc); if (F.k === LAST) F.sole.copy(F.P.q[11]); }
    const shinLow = (F, P, i) => { let m = 9; const g = F.b.seg[i]; for (const q of g.hull) if (q[1] < -g.len * 0.5) { v1.set(q[0], q[1], q[2]).multiplyScalar(F.scale).applyQuaternion(P.q[i]).add(P.J[i]); m = Math.min(m, v1.y - flat(F, v1.x, v1.z)); } return m; };
    // (a knee that would go into the ground as its leg comes forward is lifted from the hip)
    function thigh(F, P, i) { for (let k = 0; k < 3; k++) { joints(F, P); const h = Math.min(kneeLow(F, P, i), skinLow(F, P, i + 1)); if (h > -0.004) return; v2.copy(P.J[i + 1]).sub(P.J[i]); v2.y = 0; const l = Math.max(0.15, v2.length()); if (v2.lengthSq() < 1e-4) v2.set(Math.sin(F.h), 0, -Math.cos(F.h)); v2.normalize(); v3.set(v2.z, 0, -v2.x); q2.setFromAxisAngle(v3, Math.max(-0.35, h / l)); P.q[i].premultiply(q2); P.q[i + 1].premultiply(q2); } }
    const kneeLow = (F, P, i) => { let m = 9; for (const q of F.b.seg[i].bend) { v1.copy(q[0]).multiplyScalar(F.scale).applyQuaternion(P.q[i]).add(P.J[i]); v3.copy(q[1]).multiplyScalar(F.scale).applyQuaternion(P.q[i + 1]).add(P.J[i + 1]); v1.lerp(v3, q[2]); m = Math.min(m, v1.y - flat(F, v1.x, v1.z)); } return m; };
    // (a knee bends no further, and the toes are still down: turned at the ankle, whichever way lifts them)
    function ankle(F, P, f) { joints(F, P); let h = skinLow(F, P, f), at = 0; if (h > -0.004) return; q3.copy(P.q[f]); for (let k = 1; k < 16 && h < -0.004; k++) for (let s = -1; s < 2; s += 2) { P.q[f].copy(q3).multiply(q1.setFromAxisAngle(X, 0.1 * k * s)); const g = skinLow(F, P, f); if (g > h) { h = g; at = 0.1 * k * s; } } P.q[f].copy(q3).multiply(q1.setFromAxisAngle(X, at)); }
    // (a leg drawn up until none of it is in the ground: its foot's height is its own, and not the body's)
    function lift(F, P, t) { for (let n = 0; n < 2; n++) { thigh(F, P, t); joints(F, P); const f = t === 7 ? 11 : 12, h = Math.min(skinLow(F, P, f), shinLow(F, P, t + 1)); if (h > -0.004) return; F.foot.copy(P.J[f]); F.foot.y -= h; reach(F, P, t, F.foot, 1); ankle(F, P, f); } }
    const mixn = (a, b, k) => a + (b - a) * k;
    // (on hands and knees the hands are down: the trunk tipped from the hips until the first of them is)
    function hands(F, P, w) { for (let n = 0; n < 2; n++) { joints(F, P); let h = 9; for (let i = 4; i < 7; i += 2) { const B = F.b.seg[i].balls; h = Math.min(h, ballLow(F, P, i, B[2])); } if (h < 0.01) return; v3.set(-Math.cos(F.h), 0, -Math.sin(F.h)); q4.setFromAxisAngle(v3, Math.min(0.25, h / 0.55) * w); for (let i = 0; i < 7; i++) P.q[i].premultiply(q4); } }
    // (it is the knees that carry them: an arm that would go into the ground is lifted from the shoulder)
    function arms(F, P) { for (let i = 3; i < 6; i += 2) for (let k = 0; k < 3; k++) { joints(F, P); let h = 0; for (let j = i; j < i + 2; j++) for (const b of F.b.seg[j].balls) h = Math.min(h, ballLow(F, P, j, b)); if (h > -0.003) break; palmAt(P, i + 1, v2).sub(P.J[i]); v2.y = 0; const l = Math.max(0.2, v2.length()); if (v2.lengthSq() < 1e-4) v2.set(Math.sin(F.h), 0, -Math.cos(F.h)); v2.normalize(); v3.set(v2.z, 0, -v2.x); q2.setFromAxisAngle(v3, Math.max(-0.4, h / l)); P.q[i].premultiply(q2); P.q[i + 1].premultiply(q2); } }
    // (a shin laid down until its foot is on the ground, from over it as from under it)
    function shin(F, P, i, w) {
      for (let k = 0; k < 3; k++) { joints(F, P); const f = i === 8 ? 11 : 12; const h = Math.min(skinLow(F, P, f), shinLow(F, P, i)); if (Math.abs(h) < 0.003) return; v2.copy(P.J[f]).sub(P.J[i]); v2.y = 0; const l = v2.length(); if (l < 0.12) return; v2.normalize(); v3.set(v2.z, 0, -v2.x); q2.setFromAxisAngle(v3, clamp(h / (l + 0.1), -0.25, 0.25) * w); P.q[i].premultiply(q2); P.q[f].premultiply(q2); }
    }
    // (a leg's thigh and shin turned so that its ankle is at `to`, the knee going the way it went)
    function reach(F, P, t, to, w) {
      joints(F, P); const c = t + 1, f = t === 7 ? 11 : 12, a = F.b.seg[t].len * F.scale, b = F.b.seg[c].len * F.scale; v1.copy(P.J[f]).lerp(to, w).sub(P.J[t]); const D = clamp(v1.length(), 0.25, (a + b) * 0.998); v1.normalize(); v2.copy(P.J[c]).sub(P.J[t]); v2.addScaledVector(v1, -v2.dot(v1)); if (v2.lengthSq() < 1e-6) v2.set(Math.sin(F.h), 0, -Math.cos(F.h)); v2.normalize();
      const x = (a * a - b * b + D * D) / (2 * D), y = Math.sqrt(Math.max(0, a * a - x * x)); v2.multiplyScalar(y).addScaledVector(v1, x); v3.copy(v1).multiplyScalar(D).sub(v2).normalize(); v2.normalize(); // (the thigh's way, and the shin's)
      v1.copy(DOWN).applyQuaternion(P.q[t]); P.q[t].premultiply(q2.setFromUnitVectors(v1, v2)); v1.copy(DOWN).applyQuaternion(P.q[c]); P.q[c].premultiply(q2.setFromUnitVectors(v1, v3));
    }
    function rising(F, dt) {
      const P = F.P; F.ut += dt; while (F.ut >= UP[F.k][1]) { F.ut -= UP[F.k][1]; if (F.k === LAST) { F.ph = 'off'; F.ut = 0; return; } copyPose(F.from, P); F.k++; if (F.k < LAST) setPose(F.P1, POSE[UP[F.k][0]], F.h); hold(F); }
      // (the last of the slide, still going as they begin to push themselves up)
      { const v = Math.hypot(F.v[0], F.v[1]), w = Math.max(0, v - F.mu * G * dt), g = dt * (v + w) / 2; if (v > 0) { F.anc.x += F.v[0] / v * g; F.anc.z -= F.v[1] / v * g; F.v[0] *= w / v; F.v[1] *= w / v; } }
      const last = F.k === LAST, k = clamp(F.ut / UP[F.k][1], 0, 1), e = smooth(k); mixPose(P, F.from, last ? F.clip : F.P1, e); if (!F.k) { const f = smooth(clamp(k * 2, 0, 1)); for (let i = 0; i < ALL; i++) if (!i || i > 6) P.q[i].slerpQuaternions(F.from.q[i], F.P1.q[i], f); } // (level on both knees first: rolled as they had lain, one was in the air)
      if (F.look && F.k < LAST + 1) look(F, F.k ? (last ? 1 - e : 1) : e);
      if (last) lean(F, P, LEAN * e);
      joints(F, P); anchor(F, P, v1); const s = last ? 1 - smooth(clamp((k - 0.35) / 0.5, 0, 1)) : 1; if (!last) { P.p.x += F.anc.x - v1.x; P.p.z += F.anc.z - v1.z; }
      if (last) { P.q[11].slerp(F.sole, s); const h = low(F, P, false); if (h < 0) P.p.y -= h; reach(F, P, 7, F.anc, s); lift(F, P, 7); lift(F, P, 9); return; }
      // (the lowest of them on the ground, knees or belly, and each shin that is down laid down whole)
      // (twice: the shins' lie depends on the knees' height, and what is lowest on the shins)
      for (let n = 0; n < 2; n++) { joints(F, P); const all = low(F, P, false), kn = F.k === 2 ? kneeLow(F, P, 9) : Math.min(kneeLow(F, P, 7), kneeLow(F, P, 9)); P.p.y -= mixn(all, kn, F.k ? 1 : smooth(clamp(k * 2.2, 0, 1))); if (!F.k) hands(F, P, smooth(clamp((k - 0.3) / 0.5, 0, 1))); arms(F, P); if (!F.k) { thigh(F, P, 7); thigh(F, P, 9); } toes(F, P); if (F.k < 2) shin(F, P, 8, 1); shin(F, P, 10, 1); if (F.k < 2) ankle(F, P, 11); ankle(F, P, 12); }
      if (F.k === 2) { const b = smooth(clamp((k - 0.4) / 0.45, 0, 1)); q1.setFromAxisAngle(Y, Math.PI - F.h); P.q[11].slerp(q1, smooth(clamp(k / 0.6, 0, 1))); for (let n = 0; n < 2; n++) { thigh(F, P, 7); joints(F, P); F.foot.copy(P.J[11]); const up = skinLow(F, P, 11); F.foot.y -= up < 0 ? up : up * b; reach(F, P, 7, F.foot, 1); ankle(F, P, 11); } } // (its sole level before its height is asked for)
      clearOf(F, dt); aside(F, P);
    }
    const lean = (F, P, a) => { const h = F.who.at().h; v3.set(-Math.cos(h), 0, -Math.sin(h)); q4.setFromAxisAngle(v3, a); for (let i = 0; i < 7; i++) P.q[i].premultiply(q4); }; // (from the hips: from the feet, the one put down ahead went into the ground)
    // (as they get up: out of whatever has come to stand where they are, at a walk and not at once)
    function clearOf(F, dt) { const D = F.d; if (!D.s) return; joints(F, F.P); for (let s = 0; s < D.s; s++) { let x = 0, z = 0, m = 0; for (let i = 0; i < N; i++) for (const b of F.b.seg[i].balls) { v1.set(b[0], b[1], b[2]).multiplyScalar(F.scale).applyQuaternion(F.P.q[i]).add(F.P.J[i]); if (against(D.S[s], v1.x, v1.y, v1.z, b[3] * F.scale) > m && !way.y) { m = way.d; x = way.x; z = way.z; } } const g = Math.min(m, 2.4 * dt); F.anc.x += x * g; F.anc.z += z * g; const S = D.S[s], b = S.body; if (m > 0 && S.m && o.hit) { const v = Math.max(0, 1 + b.velocity.x * x + b.velocity.z * z); if (v > 0) o.hit(S.ref, -x * v, z * v); } } // (and whoever stands in it steps back)
       }
    // (at a blow the points give a few centimetres: drawn, they do not)
    function outOf(F) { const D = F.d; v3.set(0, 0, 0); for (let s = 0; s < D.s; s++) { if (!D.S[s].met) continue; joints(F, F.P); let x = 0, y = 0, z = 0, m = 0; for (let i = 0; i < N; i++) for (const b of F.b.seg[i].balls) { v1.set(b[0], b[1], b[2]).multiplyScalar(F.scale).applyQuaternion(F.P.q[i]).add(F.P.J[i]); if (against(D.S[s], v1.x, v1.y, v1.z, b[3] * F.scale) > m) { m = way.d; x = way.x; y = way.y; z = way.z; } } m = Math.min(m, 0.05); v3.x += x * m; v3.y += y * m; v3.z += z * m; } F.out.add(v3.sub(F.out).clampLength(0, 0.018)); F.P.p.add(F.out); }
    // (and an arm swung round from whoever it would go through)
    function aside(F, P) { const D = F.d; for (let i = 3; D.s && i < 6; i += 2) { joints(F, P); let m = 0, x = 0, z = 0; for (let j = i; j < i + 2; j++) for (const b of F.b.seg[j].balls) { v1.set(b[0], b[1], b[2]).multiplyScalar(F.scale).applyQuaternion(P.q[j]).add(P.J[j]); for (let s = 0; s < D.s; s++) if (against(D.S[s], v1.x, v1.y, v1.z, b[3] * F.scale) > m && !way.y) { m = way.d; x = way.x; z = way.z; } } if (!m) continue; palmAt(P, i + 1, v2).sub(P.J[i]); const l = Math.max(0.2, Math.hypot(v2.x, v2.z)), k = v2.z * x - v2.x * z; q2.setFromAxisAngle(Y, Math.min(0.8, 1.3 * m / l) * Math.sign(k)); P.q[i].premultiply(q2); P.q[i + 1].premultiply(q2); } }
    // the head to him as far as a neck goes, and the shoulders some of the way
    function look(F, w) {
      const q = F.look(), P = F.P; joints(F, P); v1.set(q[0], q[2], -q[1]).sub(P.J[2]).normalize(); v2.copy(v1).applyQuaternion(q1.copy(P.q[0]).invert()); const all = Math.atan2(v2.x, v2.z), t = clamp(all * 0.3, -0.4, 0.4) * w; if (F.k) { q2.setFromAxisAngle(Y, t); q3.copy(P.q[0]).invert(); for (let i = 1; i < 7; i++) P.q[i].premultiply(q3).premultiply(q2).premultiply(P.q[0]); }
      // (level, as eyes are held, and then no further from the chest than a neck lets it: turned in the chest's own frame it lay on its side on hands and knees)
      q2.setFromAxisAngle(Y, Math.atan2(v1.x, v1.z)).multiply(q3.setFromAxisAngle(X, clamp(-Math.asin(clamp(v1.y, -1, 1)), -0.3, 0.5))); const far = 2 * Math.acos(Math.min(1, Math.abs(q2.dot(P.q[1])))); q3.copy(P.q[1]).slerp(q2, Math.min(1, 1.15 / Math.max(1e-3, far))); P.q[2].slerp(q3, 0.9 * w);
    }
    function done(F) { off(F); const i = live.indexOf(F); if (i >= 0) { live[i] = live[live.length - 1]; live.pop(); } pool.push(F); F.ph = 'done'; st.active = live.length; st.lastT = F.t; }

    // ---- once a frame
    function unlay() { for (let i = 0; i < live.length; i++) off(live[i]); }
    function step(dt) {
      const t0 = performance.now(); for (let i = live.length - 1; i >= 0; i--) {
        const F = live[i]; if (F.fresh) continue; F.t += dt;
        if (F.ph === 'off') { F.ut += dt; if (F.ut >= AWAY) done(F); continue; }
        about(F);
        if (F.ph === 'dive') { diving(F, Math.min(F.t, DIVE), F.P); const m = inside(F); if (F.t >= DIVE || m > 0) { const over = Math.max(0, F.t - DIVE); if (m > 0) F.t -= Math.min(dt, m / Math.max(1, Math.hypot(F.v[0], F.v[1]))); letGo(F); physics(F, m > 0 ? 0 : over); } }
        else if (F.ph === 'down') physics(F, dt); else rising(F, dt);
        if (F.ph === 'dive' || F.ph === 'down') { toes(F, F.P); const h = low(F, F.P); if (h < 0) F.P.p.y -= h; if (F.ph === 'down') { outOf(F); toes(F, F.P); const g = low(F, F.P); if (g < 0) F.P.p.y -= g; { const b = F.d.B[0]; if (F.down > 0.12 && F.speed < 2.8 && Math.abs(b.velocity.y) < 0.6 && b.position.y - flat(F, b.position.x, b.position.z) < 0.4 || F.t > 1.6) rise(F); } } } // (at a landing the joints give a centimetre each, and the arms are drawn whole)
        if (F.ph !== 'off' && !(F.ph === 'up' && F.k === LAST)) F.who.put(F.P.p.x, -F.P.p.z, F.h);
      }
      const ms = performance.now() - t0; st.ms = ms; st.worst = Math.max(st.worst, ms); return ms;
    }
    function lay() {
      for (let i = 0; i < live.length; i++) { const F = live[i]; if (F.fresh) begin(F); if (F.ph === 'off') { leaning(F, LEAN * (1 - smooth(clamp(F.ut / AWAY, 0, 1)))); continue; } if (F.ph === 'up') read(F, F.clip); const L = F.ph === 'up' && F.k === LAST; write(F, F.P, L ? 1 - smooth(clamp((F.ut / UP[LAST][1] - 0.6) / 0.4, 0, 1)) : 1); }
    }
    // (behind the loader: a whole fall gone through with somebody nobody sees yet, so that the first one in play compiles nothing)
    function warm(who) { const at = who.at(), n = st.falls, F = fall({ rig: who.rig, at: () => at, put() {} }, { v: [4, 0], look: () => [at.x, at.y, 0.3] }); if (!F) return false; for (let i = 0; i < 400 && F.ph !== 'done'; i++) { unlay(); step(1 / 60); lay(); } st.falls = n; st.worst = 0; return true; }

    // ---- the dark they make on the ground: the trunk's as a standing body's is, from the hips to the chest and as tall as they are now, and
    // that of each thigh, shin and hand by how near the ground it is
    function shade(rig, add) {
      const F = find(rig); if (!F || F.fresh || F.ph === 'off') return false; const P = F.P, z = F.ground, J = P.J, w = F.ph === 'up' && F.k === LAST ? 1 - clamp(F.ut / UP[LAST][1], 0, 1) : F.ph === 'dive' ? clamp(F.t / DIVE, 0, 1) : 1, top = Math.max(J[2].y + 0.12, J[1].y + 0.12) - z, gap = Math.max(0, Math.min(J[0].y, J[1].y) - z - 0.95 * (1 - w) - 0.12), a = J[0], c = J[1];
      add.body(a.x, -a.z, z, 0.17 / (1 + 1.2 * gap), clamp(top, 0.3, 1.68), c.x, -c.z);
      const limb = (p, q, r) => { const g = Math.max(0, (p.y + q.y) / 2 - z - r), k = r * w / (1 + 7 * g); if (k > 0.02) add.body(p.x, -p.z, z, k, 0.3, q.x, -q.z); }; limb(J[7], J[8], 0.09); limb(J[9], J[10], 0.09); limb(J[8], J[11], 0.07); limb(J[10], J[12], 0.07); limb(J[4], palmAt(P, 4, v2), 0.06); limb(J[6], palmAt(P, 6, v2), 0.06); return true;
    }
    const palmAt = (P, i, out) => out.copy(DOWN).multiplyScalar(0.33).applyQuaternion(P.q[i]).add(P.J[i]);

    // ---- the room a body takes as it stands on its bones now, its clip and whatever is laid over it: round bars along the trunk, the limbs, the
    // hands and the feet, and balls for what they carry, in the world, each two ends and a radius at either. into(a, b, out): how far two are in each other, and the level way out for b
    const BARS = 50, boneOf = (rig, n) => { const T = rig.bodyAt = rig.bodyAt || {}; return n in T ? T[n] : (T[n] = rig.bodyBones.find(b => b.name.replace(/^Bip01[_ ]?/, '').replace(/ /g, '_') === n) || null); };
    function room(rig, R) {
      const B = build(rig); if (!B) return null; R = R || { b: new Float32Array(BARS * 8), of: [], n: 0, x: 0, z: 0, r: 0 }; R.n = 0; const add = (a, r, b, q, of) => { R.of[R.n] = of; const k = R.n++ * 8, D = R.b; D[k] = a.x; D[k + 1] = a.y; D[k + 2] = a.z; D[k + 3] = r; D[k + 4] = b.x; D[k + 5] = b.y; D[k + 6] = b.z; D[k + 7] = q; };
      rig.root.updateWorldMatrix(true, true); const s = v1.setFromMatrixPosition(boneOf(rig, 'L_Thigh').matrixWorld).distanceTo(v2.setFromMatrixPosition(boneOf(rig, 'L_Calf').matrixWorld)) / B.seg[7].len;
      for (let i = 0; i < N; i++) {
        const S = B.seg[i], b = boneOf(rig, SEG[i].bone); b.matrixWorld.decompose(v1, q1, v2); q1.multiply(q2.copy(S.off).invert()); const at = (k, out) => out.set(S.balls[k][0], S.balls[k][1], S.balls[k][2]).multiplyScalar(s).applyQuaternion(q1).add(v1);
        if (S.more) for (const q of S.more) { v2.set(q[0], q[1], q[2]).multiplyScalar(s).applyQuaternion(q1).add(v1); add(v2, q[3] * s, v2, q[3] * s, SEG[i].bone); }
        if (i < 3) for (let k = 0; k + 1 < S.balls.length; k += 2) add(at(k, v2), S.balls[k][3] * s, at(k + 1, v3), S.balls[k + 1][3] * s, SEG[i].bone); else for (let k = 0; k < 2; k++) add(at(k, v2), S.balls[k][3] * s + (i > 6 ? 0.02 : 0), at(k + 1, v3), S.balls[k + 1][3] * s + (i > 6 ? 0.02 : 0), SEG[i].bone); // (a trouser leg hangs wider than the flesh a fall is measured by)
      }
      for (const d of ['L_', 'R_']) for (const [n, f, k, r] of [['Hand', 'Finger2', 1.8, 0.04], ['Foot', 'Toe0', 1.4, 0.065]]) { const a = boneOf(rig, d + n), b = boneOf(rig, d + f); if (a && b) { v1.setFromMatrixPosition(a.matrixWorld); v2.copy(v1).lerp(v3.setFromMatrixPosition(b.matrixWorld), k); add(v1, r * s, v2, r * 0.8 * s, d + n); } }
      let x0 = 9e9, x1 = -9e9, z0 = 9e9, z1 = -9e9; for (let k = 0; k < R.n * 8; k += 4) { const D = R.b, r = D[k + 3]; x0 = Math.min(x0, D[k] - r); x1 = Math.max(x1, D[k] + r); z0 = Math.min(z0, D[k + 2] - r); z1 = Math.max(z1, D[k + 2] + r); } R.x = (x0 + x1) / 2; R.z = (z0 + z1) / 2; R.r = Math.hypot(x1 - x0, z1 - z0) / 2; return R;
    }
    const nearA = new Int32Array(64), nearB = new Int32Array(64);
    // (the nearest points of two bars; of all the pairs the deepest. out.d: below nought how far apart they still are, down to -NEAR. may: names of a's bones that may touch b)
    const NEAR = 0.06; function into(a, b, out, may) {
      out.d = -NEAR; { const x = a.x - b.x, z = a.z - b.z, l = a.r + b.r + NEAR; if (x * x + z * z > l * l) return 0; } const A = a.b, C = b.b;
      // (only those of either that reach into the other's round)
      const near = (P, n, q, L, who) => { let m = 0; for (let i = 0; i < n * 8; i += 8) { const x = (P[i] + P[i + 4]) / 2 - q.x, z = (P[i + 2] + P[i + 6]) / 2 - q.z, l = q.r + 0.32; if (x * x + z * z < l * l && !(who && who.of && may && may.includes(who.of[i / 8]))) L[m++] = i; } return m; }, na = near(A, a.n, b, nearA, a), nb = near(C, b.n, a, nearB, null);
      for (let e = 0; e < na; e++) for (let f = 0; f < nb; f++) { const i = nearA[e], j = nearB[f];
        const px = A[i], py = A[i + 1], pz = A[i + 2], ux = A[i + 4] - px, uy = A[i + 5] - py, uz = A[i + 6] - pz, vx = C[j + 4] - C[j], vy = C[j + 5] - C[j + 1], vz = C[j + 6] - C[j + 2], wx = px - C[j], wy = py - C[j + 1], wz = pz - C[j + 2];
        const uu = ux * ux + uy * uy + uz * uz, vv = vx * vx + vy * vy + vz * vz, most = Math.max(A[i + 3], A[i + 7]) + Math.max(C[j + 3], C[j + 7]) + NEAR; { const mx = wx + (ux - vx) / 2, my = wy + (uy - vy) / 2, mz = wz + (uz - vz) / 2; if (mx * mx + my * my + mz * mz > 1.5 * ((uu + vv) / 2 + 2 * most * most)) continue; }
        const uv = ux * vx + uy * vy + uz * vz, uw = ux * wx + uy * wy + uz * wz, vw = vx * wx + vy * wy + vz * wz, D = uu * vv - uv * uv; let s = D > 1e-9 ? clamp((uv * vw - vv * uw) / D, 0, 1) : 0.5, t = vv > 1e-9 ? (uv * s + vw) / vv : -1; if (t < 0 || t > 1) { t = clamp(t, 0, 1); s = uu > 1e-9 ? clamp((uv * t - uw) / uu, 0, 1) : 0; }
        const x = vx * t - wx - ux * s, y = vy * t - wy - uy * s, z = vz * t - wz - uz * s, l = Math.sqrt(x * x + y * y + z * z), d = A[i + 3] + (A[i + 7] - A[i + 3]) * s + C[j + 3] + (C[j + 7] - C[j + 3]) * t - l; if (d > out.d) { out.d = d; out.x = x; out.z = z; }
      }
      if (out.d > 0) { let l = Math.hypot(out.x, out.z); const g = Math.hypot(b.x - a.x, b.z - a.z); if (l < 0.06 || g > 0.05 && out.x * (b.x - a.x) + out.z * (b.z - a.z) < 0) { out.x = g > 0.05 ? b.x - a.x : 1; out.z = g > 0.05 ? b.z - a.z : 0; l = g > 0.05 ? g : 1; } out.x /= l; out.z /= l; } return Math.max(0, out.d); // (one bar over another, or gone through to its far side: by where the two bodies are)
    }

    // ---- two that meet: what one gives the other takes, by their masses; what they are into each other is taken out as speed, by the same rule
    function push(a, b, e = 0.1) {
      let x = b.x - a.x, y = b.y - a.y; const l = Math.hypot(x, y), d = (a.r || 0.2) + (b.r || 0.2) - l; if (d <= 0) return 0; if (l > 1e-4) { x /= l; y /= l; } else { x = 1; y = 0; }
      const ia = a.m > 0 ? 1 / a.m : 0, ib = b.m > 0 ? 1 / b.m : 0; if (!(ia + ib)) return 0; const near = (a.vx - b.vx) * x + (a.vy - b.vy) * y, apart = Math.min(1.2, d * 8), j = Math.max(0, near + Math.max(e * near, apart)) / (ia + ib);
      a.vx -= j * ia * x; a.vy -= j * ia * y; b.vx += j * ib * x; b.vy += j * ib * y; return j;
    }
    return { load, warm, fall, step, lay, unlay, of: of_, build, built: rig => builds.has(rig.character || rig.root.uuid), room, into, shade, push, state: st, get live() { return live; } };
  }
  return { create };
})();
