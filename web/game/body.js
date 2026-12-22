// What a body does when it is pushed, misses, or goes over (docs/BODY.md). Walking and running stay the clips'; where two
// bodies meet, or one is past its feet, the four laws are kept here: momentum, friction with the ground, balance, contact.
//
// A fall is a dive, a ragdoll and a getting up: eleven segments measured from the person's own skin (the bind pose: where a
// bone's flesh is, not where its joint is), in a cannon-es world of its own, started from the pose and the speed the clip had
// them in. The joints are points; their limits and what is left of the muscles are turns asked of the pair of segments, so a
// knee bends one way and a faller puts their hands out and keeps their chin up. Then, over keys written as joint angles, the
// lowest of them always on the ground, they get up.
//
//   create({ THREE, floor(x, y, z) -> z | null, max }) -> { load(), fall(who, o), step(dt), lay(), unlay(), of(who), state }
//   who: { rig (people.js: root), at() -> { x, y, z, h }, put(x, y, h) }   game metres and headings; put: where they are now
//   fall(who, { v: [vx, vy], dive: true, look: () -> [x, y, z] })          false: nobody more can fall now, or no such skeleton
//   once a frame: unlay() before the clips are asked for, step(dt), and lay() after them and before the picture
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

  function create(o) {
    const { THREE } = o, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), MAX = o.max || 1;
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), DOWN = new THREE.Vector3(0, -1, 0);
    const v1 = V(), v2 = V(), v3 = V(), q1 = Q(), q2 = Q(), q3 = Q(), q4 = Q(), m1 = new THREE.Matrix4();
    const st = { falls: 0, active: 0, ms: 0, worst: 0, loaded: false };
    let C = null, loading = null; const pool = [], live = [];

    // ---- a character's build, read once from its skin: joints and flesh in the figure's own metres
    const builds = new Map();
    function build(rig) {
      const key = rig.character || rig.root.uuid; if (builds.has(key)) return builds.get(key);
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
          v1.fromBufferAttribute(P, i).applyMatrix4(q.bindMatrix).sub(B.seg[s].joint).applyQuaternion(q1.copy(B.seg[s].ref).invert()); B.seg[s].pts.push(v1.x, v1.y, v1.z); B.h = Math.max(B.h, v1.y + B.seg[s].joint.y); } });
      const pc = (a, k) => a[Math.min(a.length - 1, Math.max(0, Math.round((a.length - 1) * k)))];
      B.seg.forEach((s, i) => { const x = [], y = [], z = []; for (let k = 0; k < s.pts.length; k += 3) { x.push(s.pts[k]); y.push(s.pts[k + 1]); z.push(s.pts[k + 2]); } const P = s.pts; s.pts = null; s.at = h => { const X = [], Z = []; for (let k = 0; k < P.length; k += 3) if (Math.abs(P[k + 1] - h) < 0.05) { X.push(P[k]); Z.push(P[k + 2]); } if (X.length < 8) return s.box.slice(0, 2).concat(s.box.slice(4)); X.sort((a, b) => a - b); Z.sort((a, b) => a - b); return [pc(X, 0.03), pc(X, 0.97), pc(Z, 0.02), pc(Z, 0.98)]; }; for (const a of [x, y, z]) a.sort((a, b) => a - b); const e = x.length ? 1 : 0; s.box = e ? [pc(x, 0.03), pc(x, 0.97), pc(y, 0.02), pc(y, 0.98), pc(z, 0.02), pc(z, 0.98)] : [-0.05, 0.05, -s.len, 0, -0.05, 0.05]; });
      B.hand = ['L', 'R'].map((d, k) => B.seg[4 + k * 2].ref.clone().invert().multiply(bind(d + '_Hand').q)); // (straight on from the forearm)
      B.finger = {}; for (const n in at) if (/^[LR]_Finger/.test(n)) { const u = S.bones[at[n]].parent.name.replace(/^Bip01[_ ]?/, '').replace(/ /g, '_'); if (at[u] != null) B.finger[n] = bind(u).q.invert().multiply(bind(n).q); }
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
        else for (const [h, more] of [[-0.03, 0], [-s.len * 0.55, 0], [-s.len, i < 7 ? 0.045 : 0.04]]) { const [a, b, f, g] = s.at(h), r = clamp(Math.max(b - a, g - f) / 2, more || 0.035, i > 6 ? 0.11 : 0.085); S.push([clamp((a + b) / 2, -0.03, 0.03), h, clamp((f + g) / 2, -0.03, 0.03), r]); }
        for (const q of S) q[3] += i < 2 ? 0.03 : i === 2 ? 0.022 : i < 7 ? 0.022 : 0.012; // (a fold of cloth, the few hundredths of the skin the measure leaves out)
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
    const of = (K, i) => { const s = SEG[i].k, v = K[s] ?? K[s.slice(0, -1)] ?? 0; return Array.isArray(v) ? v : [v, 0, 0]; };
    function setPose(P, K, h, dy) { // (a key's turns, facing h; its place is the caller's)
      P.q[0].setFromAxisAngle(Y, Math.PI - h).multiply(q1.setFromAxisAngle(X, K.pitch));
      for (let i = 1; i < ALL; i++) { const [x, z, y = 0] = of(K, i); turn(x, z * left[i], y * left[i], q2); P.q[i].copy(P.q[SEG[i].up]).multiply(q2); } return P;
    }
    // how far the lowest of a pose is over the ground at y (hands, knees, toes, belly: the same spheres the fall uses, and the feet)
    function low(F, P) {
      joints(F, P); let m = 1e9; const s = F.scale; for (let i = 0; i < N; i++) for (const b of F.b.seg[i].balls) m = Math.min(m, v1.set(b[0], b[1], b[2]).multiplyScalar(s).applyQuaternion(P.q[i]).y + P.J[i].y - b[3] * s);
      for (let i = 11; i < 13; i++) for (const z of [-0.05, F.b.toe]) m = Math.min(m, v1.set(0, -F.b.sole, z).multiplyScalar(s).applyQuaternion(P.q[i]).y + P.J[i].y); return m;
    }

    // ---- the pose on the bones, and off them again
    function bonesOf(F) {
      const M = {}; F.who.rig.root.traverse(b => { if (b.isBone) M[b.name.replace(/^Bip01[_ ]?/, '').replace(/ /g, '_')] = M[b.name.replace(/^Bip01[_ ]?/, '').replace(/ /g, '_')] || b; });
      const L = [['Pelvis', 0], ['Spine', 0, 'Spine'], ['Spine1', 0.5], ['Spine2', 1], ['Neck', 1.5], ['Head', 2], ['L_Clavicle', 1, 'cl'], ['R_Clavicle', 1, 'cr']]; for (let i = 3; i < ALL; i++) L.push([SEG[i].bone, i]); L.push(['L_Hand', 4, 'hand'], ['R_Hand', 6, 'hand']);
      for (const n in M) if (/^[LR]_Finger/.test(n) && F.b.finger[n]) L.push([n, 0, 'finger']);
      return L.filter(([n]) => M[n]).map(([n, i, own]) => ({ b: M[n], i, own, n, q: Q(), p: V(), set: Q(), setP: V(), w: Q() }));
    }
    function read(F, P) { // (the clip's pose as it stands on the bones)
      F.who.rig.root.updateWorldMatrix(true, true); for (const e of F.bones) if (Number.isInteger(e.i) && !e.own) { e.b.matrixWorld.decompose(v1, q1, v2); if (e.i === 0) { P.p.copy(v1); F.scale = v2.x / F.unit; } P.q[e.i].copy(q1).multiply(q2.copy(F.b.seg[e.i].off).invert()); } return P;
    }
    function write(F, P) {
      const R = F.who.rig.root; R.updateWorldMatrix(true, false); joints(F, P);
      for (const e of F.bones) {
        e.q.copy(e.b.quaternion); if (e.i === 0 && !e.own || e.i === 2 || e.at) e.p.copy(e.b.position);
        if (e.own === 'finger') { e.b.quaternion.slerp(F.b.finger[e.n], 0.95); e.set.copy(e.b.quaternion); continue; } // (open: a runner's fists are closed)
        // (between two segments, the spine and the neck: half of each)
        if (e.own === 'hand') palm(F, P, e); else if (e.own) e.w.copy(P.q[e.i]).multiply(e.rel); else if (e.i === 0.5) e.w.copy(P.q[0]).slerp(P.q[1], 0.5).multiply(F.spine1); else if (e.i === 1.5) e.w.copy(P.q[1]).slerp(P.q[2], 0.5).multiply(F.neck); else e.w.copy(P.q[e.i]).multiply(F.b.seg[e.i].off);
        const up = e.b.parent; if (e.i === 0 && !e.own) { up.updateWorldMatrix(true, false); e.b.position.copy(up.worldToLocal(v1.copy(P.p))); e.setP.copy(e.b.position); }
        if (e.i === 2 && !e.own) { up.updateWorldMatrix(true, false); e.b.position.copy(up.worldToLocal(v1.copy(P.J[2]))); e.setP.copy(e.b.position); } // (where the fall has it: the neck between bends by half, and left it 8 cm lower)
        if (e.at) { up.updateWorldMatrix(true, false); e.b.position.copy(up.worldToLocal(v1.copy(e.at).multiplyScalar(F.scale).applyQuaternion(P.q[1]).add(F.chest.getWorldPosition(v2)))); e.setP.copy(e.b.position); }
        up.getWorldQuaternion(q1); e.b.quaternion.copy(q1.invert().multiply(e.w)); e.set.copy(e.b.quaternion);
      }
      F.laid = true;
    }
    // a hand goes on along its forearm, and where that is into the ground it lies flat on it
    function palm(F, P, e) {
      const L = 0.19 * F.scale, g = F.b.hand[e.i === 4 ? 0 : 1]; e.w.copy(P.q[e.i]).multiply(g); v1.copy(DOWN).applyQuaternion(P.q[e.i]); e.b.getWorldPosition(v2);
      const top = (F.ground + 0.1 - v2.y) / L; // (10 cm: half a hand's thickness and its fingers' bend)
      if (top > v1.y) { const now = Math.asin(clamp(v1.y, -1, 1)), to = Math.asin(clamp(top, -1, 0.5)); v2.copy(v1); v2.y = 0; if (v2.lengthSq() < 0.03) v2.set(Math.sin(F.h), 0, -Math.cos(F.h)); v2.normalize().cross(Y); e.w.premultiply(q2.setFromAxisAngle(v2, clamp(to - now, 0, 1.6))); }
    }
    function off(F) { if (!F.laid) return; F.laid = false; for (const e of F.bones) { if (e.b.quaternion.equals(e.set)) e.b.quaternion.copy(e.q); if ((e.i === 0 && !e.own || e.i === 2 || e.at) && e.b.position.equals(e.setP)) e.b.position.copy(e.p); } }

    // ---- the ragdoll: made once each, behind the loader, and sized to whoever falls
    function load() {
      return loading || (loading = import(new URL('vendor/cannon-es/cannon-es.js', document.baseURI).href).then(m => { C = m; for (let i = 0; i < MAX; i++) pool.push(doll()); st.loaded = true; }).catch(e => { console.warn('body: the physics did not load', e); }));
    }
    function doll() {
      const W = new C.World({ gravity: new C.Vec3(0, -G, 0), allowSleep: false }), D = { W, B: [], T: [], ground: null }; W.broadphase = new C.NaiveBroadphase(); W.solver.iterations = 14; W.solver.tolerance = 0;
      const M = W.defaultContactMaterial; M.friction = MU; M.restitution = 0; M.contactEquationStiffness = 1e7; M.contactEquationRelaxation = 3; M.frictionEquationStiffness = 1e7; M.frictionEquationRelaxation = 3;
      D.ground = new C.Body({ mass: 0 }); D.ground.addShape(new C.Plane()); D.ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0); D.ground.collisionFilterGroup = 2; D.ground.collisionFilterMask = 1; W.addBody(D.ground);
      for (let i = 0; i < N; i++) { const b = new C.Body({ mass: 1, linearDamping: 0.01, angularDamping: 0.05 }); for (let k = 0; k < ([4, 6, 2][i] || 3); k++) b.addShape(new C.Sphere(0.1)); b.collisionFilterGroup = 1; b.collisionFilterMask = 2; b.seg = i; W.addBody(b); D.B.push(b); }
      for (let i = 1; i < N; i++) { const c = new C.PointToPointConstraint(D.B[SEG[i].up], new C.Vec3(), D.B[i], new C.Vec3(), 1e5); c.collideConnected = false; W.addConstraint(c); D.T.push(c); }
      // (cannon-es gives every touching point the friction of the whole body's weight: four points under a chest held it four times
      // as hard as the ground can: shared among a body's points. And its solver works in impulses while the limit it is given is a
      // force, so that a slide from 4 m/s ended in 7 cm: times the step)
      const S = W.solver, solve = S.solve.bind(S), n = new Int8Array(64);
      S.solve = (dt, w) => { n.fill(0); for (const e of S.equations) if (e instanceof C.FrictionEquation) n[(e.bi.mass ? e.bi : e.bj).seg]++; for (const e of S.equations) if (e instanceof C.FrictionEquation) { const k = 2 * dt / n[(e.bi.mass ? e.bi : e.bj).seg]; e.maxForce *= k; e.minForce *= k; } return solve(dt, w); };
      return D;
    }
    function size(F) {
      const D = F.d, s = F.scale, mass = F.mass;
      for (let i = 0; i < N; i++) {
        const b = D.B[i], g = F.b.seg[i], m = SEG[i].m * mass; b.mass = m; b.invMass = 1 / m;
        g.balls.forEach((q, k) => { b.shapes[k].radius = q[3] * s; b.shapes[k].boundingSphereRadius = q[3] * s; b.shapeOffsets[k].set((q[0] - g.com.x) * s, (q[1] - g.com.y) * s, (q[2] - g.com.z) * s); });
        for (let k = g.balls.length; k < b.shapes.length; k++) { const q = g.balls[g.balls.length - 1]; b.shapes[k].radius = b.shapes[k].boundingSphereRadius = q[3] * s; b.shapeOffsets[k].copy(b.shapeOffsets[g.balls.length - 1]); }
        b.updateBoundingRadius();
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
        q1.copy(P1.q[i]).multiply(q2.copy(P0.q[i]).invert()); rot(q1, v1).divideScalar(dt).clampLength(0, 14); b.angularVelocity.set(v1.x, v1.y, v1.z); b.force.set(0, 0, 0); b.torque.set(0, 0, 0); b.previousPosition.copy(b.position); b.interpolatedPosition.copy(b.position); b.aabbNeedsUpdate = true; b.updateInertiaWorld(true);
      }
      D.ground.position.set(0, F.ground, 0); D.ground.aabbNeedsUpdate = true;
    }
    const rot = (q, out) => { const s = q.w < 0 ? -1 : 1, n = Math.hypot(q.x, q.y, q.z), a = n > 1e-7 ? 2 * Math.atan2(n, q.w * s) / n : 2; return out.set(q.x * s * a, q.y * s * a, q.z * s * a); };
    // the muscles and the limits: a turn asked of each pair, towards the pose they brace in and, past a limit, back to it at once
    const rest = Q().setFromAxisAngle(X, REST), LIMK = 1900, LIMC = 20;
    function muscles(F, K, tone) {
      const D = F.d; for (let i = 1; i < N; i++) {
        const a = D.B[SEG[i].up], b = D.B[i], L = limOf[i], s = left[i]; q1.set(a.quaternion.x, a.quaternion.y, a.quaternion.z, a.quaternion.w); q2.copy(q1).invert().multiply(q3.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w));
        const arm = i === 3 || i === 5, rel = F.rel.copy(q2); if (arm) q2.premultiply(q3.copy(rest).invert()); const g = angles(q2), x = clamp(g[0], L[0], L[1]), z = s > 0 ? clamp(g[1], L[2], L[3]) : clamp(g[1], -L[3], -L[2]), y = clamp(g[2], L[4], L[5]); { const e = Math.max(Math.abs(g[0] - x), Math.abs(g[1] - z), Math.abs(g[2] - y)); if (e > F.over) { F.over = e; F.overAt = `${SEG[i].k} ${g.map(q => q.toFixed(2))}`; } }
        const lim = turn(x, z, y, F.lim), [kx, kz, ky = 0] = of(K, i), want = turn(kx, kz * s, ky * s, F.want); if (arm) lim.premultiply(rest); const t = tone * (i === 2 ? 13 : 1); // (a face is what one keeps off the ground)
        rot(q2.copy(lim).multiply(q3.copy(rel).invert()), v1).multiplyScalar(LIMK); rot(q2.copy(want).multiply(q3.copy(lim).invert()), v2).multiplyScalar(170 * t); v1.add(v2).applyQuaternion(q1);
        const c = i === 2 ? 48 : LIMC, k = F.I[i], wx = b.angularVelocity.x - a.angularVelocity.x, wy = b.angularVelocity.y - a.angularVelocity.y, wz = b.angularVelocity.z - a.angularVelocity.z;
        v1.set(v1.x - c * wx, v1.y - c * wy, v1.z - c * wz);
        // (about its own length a limb is light: asked for as much there as across it, the turn overshot itself and grew)
        v2.copy(Y).applyQuaternion(q3.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w)); const along = v1.dot(v2); v1.addScaledVector(v2, -along).multiplyScalar(k).addScaledVector(v2, along * b.inertia.y); b.torque.x += v1.x; b.torque.y += v1.y; b.torque.z += v1.z; a.torque.x -= v1.x; a.torque.y -= v1.y; a.torque.z -= v1.z;
      }
    }
    function posed(F, P) { // (the pose the ragdoll is in; the feet follow their shins)
      const D = F.d; for (let i = 0; i < N; i++) { const q = D.B[i].quaternion; P.q[i].set(q.x, q.y, q.z, q.w); } const b = D.B[0]; P.p.copy(F.b.seg[0].com).multiplyScalar(-F.scale).applyQuaternion(P.q[0]); P.p.x += b.position.x; P.p.y += b.position.y; P.p.z += b.position.z;
      for (let i = 11; i < 13; i++) P.q[i].copy(P.q[SEG[i].up]).multiply(F.ank[i - 11]); return P;
    }
    // (toes that would be in the ground point back along the shin instead)
    function toes(F, P) {
      joints(F, P); for (let i = 11; i < 13; i++) for (let k = 0; k < 16; k++) { const h = Math.min(v1.set(0, -F.b.sole, F.b.toe).multiplyScalar(F.scale).applyQuaternion(P.q[i]).y, v2.set(0, -F.b.sole * 0.5, F.b.toe * 0.6).multiplyScalar(F.scale).applyQuaternion(P.q[i]).y) + P.J[i].y - F.ground; if (h > 0.028 * Math.max(0, -v3.set(0, 0, 1).applyQuaternion(P.q[i]).y) - 0.004) break; P.q[i].multiply(q1.setFromAxisAngle(X, 0.12)); }
    }

    // ---- a fall, from the first of it to on their feet
    const DIVE = 0.24, UP = [['fours', 0.34], ['heels', 0.3], ['knee', 0.26], [null, 0.34]];
    function fall(who, q = {}) {
      if (!C || !pool.length || of_(who)) return false; const b = build(who.rig); if (!b) return false;
      const F = { who, b, d: pool.pop(), t: 0, ph: 'dive', v: q.v || [0, 0], look: q.look || null, dive: q.dive !== false, mass: q.mass || 62, I: new Float64Array(N), rel: Q(), lim: Q(), want: Q(), ank: [Q(), Q()], over: 0, acc: 0, still: 0, k: 0, scale: 1, unit: 1, spine: null, laid: false, P: newPose(), P0: newPose(), P1: newPose(), from: newPose(), clip: newPose(), a: [0, 0, 0], fresh: true, pa: b.seg.map(s => (s.pa ? s.pa.clone() : null)) };
      F.bones = bonesOf(F); live.push(F); st.falls++; st.active = live.length; return F;
    }
    const of_ = who => live.find(F => F.who === who || F.who.rig === who.rig) || null;
    function begin(F) { // (the first frame of it: the clip's pose as it is now)
      const w = F.who.at(), at = n => F.bones.find(e => e.b.name.replace(/^Bip01[_ ]?/, '').replace(/ /g, '_') === n).b; F.fresh = false; F.h = w.h; F.ground = w.z;
      // (the scale from the figure's metres to the world's: a bone's is a hundredth, so it is read against the bind pose's)
      F.who.rig.root.updateWorldMatrix(true, true); const th = at('L_Thigh').getWorldPosition(V()).distanceTo(at('L_Calf').getWorldPosition(V())); at('Pelvis').matrixWorld.decompose(v1, q1, v2); F.unit = v2.x / (th / F.b.seg[7].len);
      read(F, F.from); copyPose(F.P, F.from); F.p0 = F.from.p.clone();
      const rel = (n, a, b, k) => { at(n).getWorldQuaternion(q1); return Q().copy(a).slerp(b, k).invert().multiply(q1); };
      F.chest = at('Spine2');
      // (the collarbones as they are now, held to the chest: they hang from the neck, and the shoulders went with its every nod)
      for (const e of F.bones) { if (!e.own || /hand|finger/.test(e.own)) continue; e.b.getWorldQuaternion(q1); e.rel = Q().copy(F.from.q[e.i]).invert().multiply(q1); if (e.i === 1) e.at = e.b.getWorldPosition(V()).sub(F.chest.getWorldPosition(v2)).divideScalar(F.scale).applyQuaternion(q1.copy(F.from.q[1]).invert()); }
      for (const i of [3, 5]) at(SEG[i].bone).getWorldPosition(F.pa[i]).sub(F.chest.getWorldPosition(v2)).divideScalar(F.scale).applyQuaternion(q1.copy(F.from.q[1]).invert()); F.spine1 = rel('Spine1', F.from.q[0], F.from.q[1], 0.5); F.neck = rel('Neck', F.from.q[1], F.from.q[2], 0.5);
      setPose(F.P1, POSE.dive, F.h); if (!F.dive) F.t = DIVE;
    }
    // the dive: from the stride into arms out and the trunk down, going on at the speed they had
    function diving(F, t, P) {
      const k = clamp(t / DIVE, 0, 1), e = 0.7 * smooth(k) + 0.3 * k * k * (2 - k); mixPose(P, F.from, F.P1, e); P.p.set(F.p0.x + F.v[0] * t, F.p0.y + 0.35 * t - 0.5 * G * 0.55 * t * t, F.p0.z - F.v[1] * t); return P;
    }
    function physics(F, dt) {
      F.acc = Math.min(F.acc + dt, DT * 6); while (F.acc >= DT) {
        F.acc -= DT; const chest = F.d.B[1], down = chest.position.y - F.ground < 0.28; F.down = down ? F.down + DT : F.down || 0;
        muscles(F, down ? POSE.slide : POSE.dive, down ? 0.75 : 1); F.d.W.step(DT);
      }
      posed(F, F.P); const p = F.d.B[0].velocity; F.speed = Math.hypot(p.x, p.z); if (F.down > 0.12 && F.speed < 2.8 || F.t > 1.6) rise(F);
    }
    // getting up: which way they lie is the way they get up; the knees first, then the front foot, stay where they are put
    function rise(F) {
      F.ph = 'up'; F.k = 0; F.ut = 0; { const v = F.d.B[0].velocity; F.v = [v.x, -v.z]; } toes(F, F.P); copyPose(F.from, F.P); joints(F, F.from); v1.set(0, 1, 0).applyQuaternion(F.P.q[1]); F.h = Math.atan2(v1.x, -v1.z); F.anchor = null; key(F);
    }
    function key(F) { const K = UP[F.k][0]; if (!K) return; setPose(F.P1, POSE[K], F.h); joints(F, F.P1);
      // (its place: the anchor of this stretch put where it is in the pose before)
      const a = F.k < 2 ? [8, 10] : [8, 10]; let dx = 0, dz = 0; for (const i of a) { dx += (F.from.J[i].x - F.P1.J[i].x) / 2; dz += (F.from.J[i].z - F.P1.J[i].z) / 2; } if (F.k === 2) { dx = F.from.J[10].x - F.P1.J[10].x; dz = F.from.J[10].z - F.P1.J[10].z; } F.P1.p.x += dx; F.P1.p.z += dz; F.P1.p.y += F.ground - low(F, F.P1); }
    function rising(F, dt) {
      F.ut += dt;
      // (the last of the slide, still going as they begin to push themselves up)
      { const v = Math.hypot(F.v[0], F.v[1]), w = Math.max(0, v - MU * G * dt), g = dt * (v + w) / 2; if (v > 0) { const dx = F.v[0] / v * g, dz = -F.v[1] / v * g; for (const q of [F.from, F.P1]) { q.p.x += dx; q.p.z += dz; joints(F, q); } F.v[0] *= w / v; F.v[1] *= w / v; } }
      const last = !UP[F.k][0], T = UP[F.k][1]; if (F.ut >= T) { F.ut -= T; copyPose(F.from, last ? F.clip : F.P1); joints(F, F.from); if (++F.k >= UP.length) { done(F); return; } key(F); }
      const L = !UP[F.k][0], e = smooth(clamp(F.ut / UP[F.k][1], 0, 1)); mixPose(F.P, F.from, L ? F.clip : F.P1, e); const h = low(F, F.P) - F.ground; F.P.p.y -= L && h > 0 ? h * (1 - e) : h; // (the lowest of them on the ground all the way)
      if (F.look && F.k < 3) { const q = F.look(), w = F.k ? 1 : e; joints(F, F.P); v1.set(q[0], q[2], -q[1]).sub(F.P.J[2]).normalize(); v2.copy(v1).applyQuaternion(q1.copy(F.P.q[1]).invert()); const y = clamp(Math.atan2(v2.x, v2.z), -1.1, 1.1), x = clamp(-Math.atan2(v2.y, Math.hypot(v2.x, v2.z)), -0.75, 0.5); turn(x, 0, y, q2); F.P.q[2].slerp(q3.copy(F.P.q[1]).multiply(q2), 0.8 * w); }
    }
    function done(F) { off(F); const i = live.indexOf(F); if (i >= 0) live.splice(i, 1); pool.push(F.d); F.ph = 'done'; st.active = live.length; st.lastT = F.t; }

    // ---- once a frame
    function unlay() { for (const F of live) off(F); }
    function step(dt) {
      const t0 = performance.now(); for (const F of [...live]) {
        if (F.fresh) continue; F.t += dt;
        if (F.ph === 'dive') { if (F.t < DIVE) diving(F, F.t, F.P); else { diving(F, DIVE - 1 / 60, F.P0); diving(F, DIVE, F.P); for (let i = 0; i < 2; i++) F.ank[i].copy(F.P.q[8 + i * 2]).invert().multiply(F.P.q[11 + i]); drop(F, F.P0, F.P, 1 / 60); F.ph = 'down'; F.acc = 0; physics(F, F.t - DIVE); } }
        else if (F.ph === 'down') physics(F, dt); else if (F.ph === 'up') rising(F, dt);
        if (F.ph !== 'done') { toes(F, F.P); if (F.ph !== 'up') { const h = low(F, F.P) - F.ground; if (h < 0) F.P.p.y -= h; } // (at a landing the joints give a centimetre each, and the arms are drawn whole)
          const k = F.ph === 'up' && !UP[F.k][0] ? 1 : 0; if (!k) F.who.put(F.P.p.x, -F.P.p.z, F.h); }
      }
      const ms = performance.now() - t0; st.ms = ms; st.worst = Math.max(st.worst, ms); return ms;
    }
    function lay() { for (const F of live) { if (F.fresh) begin(F); else if (F.ph === 'up') read(F, F.clip); write(F, F.P); } }
    // (behind the loader: a whole fall gone through with somebody nobody sees yet, so that the first one in play compiles nothing)
    function warm(who) { const at = who.at(), n = st.falls, F = fall({ rig: who.rig, at: () => at, put() {} }, { v: [4, 0], look: () => [at.x, at.y, 0.3] }); if (!F) return false; for (let i = 0; i < 400 && F.ph !== 'done'; i++) { unlay(); step(1 / 60); lay(); } st.falls = n; st.worst = 0; return true; }
    return { load, warm, fall, step, lay, unlay, of: of_, build, state: st, get live() { return live; } };
  }
  return { create };
})();
