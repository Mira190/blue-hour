// What of a lunge the player sees (tools/dog_hands.js, on the page): each frame from the moment somebody gets down to go for him (web/game/dog.js hunt)
// to half a second after they have missed, where their head, hips and hands are in the picture, and how much of them somebody else hides; and at the
// catch how far their hands are from his body, and whose limbs are in it from there to the photograph.
'use strict';
module.exports = () => {
  const g = window.__game, d = g.dogPlay, T = window.THREE, cam = g.camera, v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), M = new T.Matrix4();
  const NAMES = { head: /_Head$/, hips: /_Pelvis$/, chest: /_Spine2$/, lh: /L_Hand$/, rh: /R_Hand$/, lf: /L_Forearm$/, rf: /R_Forearm$/, la: /L_UpperArm$/, ra: /R_UpperArm$/, lt: /L_Thigh$/, rt: /R_Thigh$/, lc: /L_Calf$/, rc: /R_Calf$/, lo: /L_Foot$/, ro: /R_Foot$/ };
  const bones = r => r.lookBones || (r.lookBones = (() => { const o = {}; r.root.traverse(q => { if (q.isBone) for (const k in NAMES) if (!o[k] && NAMES[k].test(q.name)) o[k] = q; }); return o; })());
  const near = r => { const L = [], C = g.crowd, X = d.player; for (let i = 0; i < C.active; i++) { const p = C.P[i]; if (Math.hypot((p.rx ?? p.x) - X.x, (p.ry ?? p.y) - X.y) > r) continue; const u = d.rigOf(p); if (u && u.root.visible) L.push([p, u]); } if (d.owner) L.push([d.owner, d.owner.rig]); return L; };
  const at = (r, k, o) => o.setFromMatrixPosition(bones(r)[k].matrixWorld); // (as last laid, dog.js strike; the renderer keeps the rest)
  // (two segments' nearest distance, sampled along the first)
  const segs = (p0, p1, q0, q1) => { let m = 9; for (let i = 0; i <= 6; i++) { v.lerpVectors(p0, p1, i / 6); const w = c.subVectors(q1, q0), k = Math.max(0, Math.min(1, (v.x - q0.x) * w.x + (v.y - q0.y) * w.y + (v.z - q0.z) * w.z) / (w.lengthSq() || 1)); m = Math.min(m, Math.hypot(v.x - q0.x - w.x * k, v.y - q0.y - w.y * k, v.z - q0.z - w.z * k)); } return m; };
  const e0 = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3(), e3 = new T.Vector3();
  const seen = (p, r) => {
    cam.updateMatrixWorld(); r.root.updateMatrixWorld(true); const out = { x: 0, hid: 0, y: 0 }; let n = 0, h = 0;
    for (const k of ['head', 'hips', 'lh', 'rh']) { at(r, k, a); b.copy(a).applyMatrix4(cam.matrixWorldInverse); const x = b.z > -0.2 ? 9 : Math.abs(a.project(cam).x); out.x = Math.max(out.x, x); }
    const P = near(14).filter(q => q[1] !== r).map(([q, u]) => { const h0 = at(u, 'head', new T.Vector3()), hp = at(u, 'hips', new T.Vector3()); return { q, who: q === d.owner ? 'owner' : (d.hunts.find(h => h.p === q) || {}).ph || (q.state === 'reg' ? 'after him' : 'walker'), u, h0, hp, lo: at(u, 'lo', new T.Vector3()), ro: at(u, 'ro', new T.Vector3()) }; });
    const f = cam.position, [, pd] = d.peek(); // (whoever is thinned out before the lens hides nobody: lens.js peek)
    for (const k of ['head', 'chest', 'hips', 'lh', 'rh', 'lf', 'rf', 'lc', 'rc']) { at(r, k, e0); n++; if (P.some(o => { const z = (() => { b.copy(o.hp).applyMatrix4(cam.matrixWorldInverse); if (-b.z < 1.5) return false; return segs(f, e0, o.h0, o.hp) < 0.2 && f.distanceTo(o.hp) < f.distanceTo(e0) || segs(f, e0, o.hp, o.lo) < 0.09 || segs(f, e0, o.hp, o.ro) < 0.09; })(); if (z) out.who = o.who; return z; })) h++; }
    out.hid = h / n; out.D = Math.hypot((p.rx ?? p.x) - d.player.x, (p.ry ?? p.y) - d.player.y); at(r, 'head', a); out.top = a.y - d.player.z; at(r, 'hips', a); out.low = a.y - d.player.z; return out;
  };
  // his body: from his hips to the root of his neck, thick as his chest
  const trunk = () => { d.dog.root.updateMatrixWorld(true); d.dog.bone('hips').getWorldPosition(e2); d.dog.bone('neck').getWorldPosition(e3); };
  const hands = r => { trunk(); r.root.updateMatrixWorld(true); const R = 0.085; return ['l', 'r'].map(s => { at(r, s + 'h', e0); at(r, s + 'f', e1); e1.subVectors(e0, e1).setLength(0.09).add(e0); return +(segs(e0, e1, e2, e3) - R).toFixed(3); }); };
  const LIMBS = [['lf', 'lh'], ['rf', 'rh'], ['la', 'lf'], ['ra', 'rf'], ['lt', 'lc'], ['rt', 'rc'], ['lc', 'lo'], ['rc', 'ro']];
  const inside = () => { trunk(); const L = []; for (const [p, r] of near(2.2)) { r.root.updateMatrixWorld(true); for (const [k, q] of LIMBS) { at(r, k, e0); at(r, q, e1); const m = segs(e0, e1, e2, e3), thick = /t/.test(k) ? 0.07 : /c/.test(k) ? 0.05 : 0.035; if (m < 0.07 + thick) L.push([p === d.owner ? 'owner' : d.hunts.some(h => h.p === p) ? 'catcher' : 'other', k, +(m).toFixed(3)]); } } return L; };
  // (how high their knees and ankles are over the ground, m)
  const legs = r => { r.root.updateMatrixWorld(true); return ['lc', 'rc', 'lo', 'ro'].map(k => +(at(r, k, a).y - d.player.z).toFixed(2)); };
  // (his lowest paw in the picture, -1 its bottom edge; and for whoever has him: how they stand to him)
  const low = () => { cam.updateMatrixWorld(); let m = 9; for (const n of ['paw_f.L', 'paw_f.R', 'foot.L', 'foot.R']) { const b1 = d.dog.bone(n) || d.dog.bone(n.replace('.', '')); if (b1) m = Math.min(m, b1.getWorldPosition(a).project(cam).y); } return m; };
  const about = (h, r) => `${h.ph} D ${Math.hypot(h.p.x - d.player.x, h.p.y - d.player.y).toFixed(2)} drawn ${Math.hypot((h.p.rx ?? h.p.x) - d.player.x, (h.p.ry ?? h.p.y) - d.player.y).toFixed(2)} root ${Math.hypot(r.root.position.x - d.player.x, -r.root.position.z - d.player.y).toFixed(2)} bend ${(h.deep ?? 0).toFixed(2)} near ${(h.short ?? 0).toFixed(2)} faces ${(Math.atan2(Math.sin(h.p.h - h.a - Math.PI), Math.cos(h.p.h - h.a - Math.PI))).toFixed(1)} wrists short ${(h.reach || []).map(v => v.toFixed(2))} far ${(h.far ?? 9).toFixed(2)} hips ${(at(r, 'hips', b).y - d.player.z).toFixed(2)}`;
  return { seen, hands, inside, near, legs, low, about };
};
