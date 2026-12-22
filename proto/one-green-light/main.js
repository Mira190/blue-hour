// The page: the crossing in simple shapes, the trails, the hold and the winding back, a thing carried, the photograph.
import * as THREE from 'three';
import { makeWorld, PUZZLES, PLAN, REACH, canLie } from './world.js';
import { runCast, runStream, streamNear, together, nearest, S, STEPS, SECONDS, WALK_ON, WALK_FLASH, WALK_OFF, SEE_WALK, SEE_STAND, SEE_DOWN, } from './sim.js';
import { chain } from './chain.js';
import { say } from './words.js';

const $ = id => document.getElementById(id), W = STEPS + 1, Q = new URLSearchParams(location.search);
const world = makeWorld(), N = world.cast.length, M = world.stream.length;
const base = runCast(world, null);
let live = runCast(world, null);
const streamBase = runStream(world, base.things);
let stream = { X: streamBase.X.slice(), Y: streamBase.Y.slice(), ST: streamBase.ST.slice() };
let bent = [];            // who of the stream walks otherwise than in the evening as it is
const ms = [];            // what a recompute took, a drag at a time (?perf shows it)

const G = { k: Math.min(PUZZLES.length - 1, Math.max(0, (Q.get('p') || 1) - 1)), t: 0, held: false, move: null, finder: false, high: 1, ever: false, met: null, near: null, chain: null, seen: new Set() };
// How high you stand is what you can read. At the kerb: who sees how far, and eight seconds to come. On the deck: twenty seconds.
// From the roof: everything to its end, and nothing in reach of your hand, for with the end in sight a thing rubbed over the
// ground finds every answer in under a minute (sweep.mjs) and nothing is left to think out. The first pair has no heights, and
// all its time shown: it is the lesson. ?far= sets the deck's seconds
const KERB = 0, DECK = 1, ROOF = 2, farOf = h => h === ROOF ? 100 : h === KERB ? 8 : Q.get('far') || (G.k ? 20 : 100);
const far = () => Math.round(farOf(G.high) * 10);
const pair = () => PUZZLES[G.k].pair;
const stepOf = t => Math.max(0, Math.min(STEPS, Math.round(t * 10)));

// ---- the scene
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0c1222);
const gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
gl.setPixelRatio(Math.min(2, devicePixelRatio)); document.body.prepend(gl.domElement);
const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xa9bfff, 0x26304c, 2.2)); const sun = new THREE.DirectionalLight(0xffc9a0, 1.1); sun.position.set(-40, 30, 20); scene.add(sun);
const V = (x, y, h = 0) => new THREE.Vector3(x, h, -y);
const flat = (rings, colour, h) => { for (const p of rings) { const s = new THREE.Shape(); const put = (o, r) => { for (let i = 0; i < r.length; i += 2) i ? o.lineTo(r[i], r[i + 1]) : o.moveTo(r[0], r[1]); }; put(s, p[0]); for (const h2 of p.slice(1)) { const o = new THREE.Path(); put(o, h2); s.holes.push(o); } const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: colour })); m.rotation.x = -Math.PI / 2; m.position.y = h; scene.add(m); } };
{ const g = new THREE.Mesh(new THREE.CircleGeometry(PLAN.r, 64), new THREE.MeshBasicMaterial({ color: 0x2a3350 })); g.rotation.x = -Math.PI / 2; scene.add(g); }
flat(PLAN.roads, 0x171e33, 0.02);
{ // the stripes, 45 cm on and 45 off
  const v = []; for (const [ax, ay, bx, by, w] of PLAN.walks) { const L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy * w / 2, ny = ux * w / 2; for (let d = 0.2; d < L - 0.45; d += 0.9) { const p = [[d, -1], [d + 0.45, -1], [d + 0.45, 1], [d, -1], [d + 0.45, 1], [d, 1]]; for (const [e, s] of p) v.push(ax + ux * e + nx * s, 0.04, -(ay + uy * e + ny * s)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x5c6787, side: THREE.DoubleSide })));
}
const houses = []; // low from above, so that nothing hides the ground; their own height through the finder
for (const h of PLAN.houses) for (const p of h.rings) { const s = new THREE.Shape(); for (let i = 0; i < p[0].length; i += 2) i ? s.lineTo(p[0][i], p[0][i + 1]) : s.moveTo(p[0][0], p[0][1]); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }), new THREE.MeshLambertMaterial({ color: 0x3a4670 })); m.rotation.x = -Math.PI / 2; m.userData.h = Math.max(3, h.top); scene.add(m); houses.push(m); }

// the people: a body and a head, one instanced mesh of each
const body = new THREE.CapsuleGeometry(0.22, 0.95, 3, 8).translate(0, 0.72, 0), head = new THREE.SphereGeometry(0.14, 10, 8).translate(0, 1.58, 0.03);
const lam = () => new THREE.MeshLambertMaterial(), bodies = new THREE.InstancedMesh(body, lam(), N + M), heads = new THREE.InstancedMesh(head, lam(), N + M);
for (const m of [bodies, heads]) { m.frustumCulled = false; scene.add(m); }
const A = new THREE.Color(0xffb45e), B = new THREE.Color(0x6fd6ff), CAST = new THREE.Color(0xc3cce4), tmp = new THREE.Color();
function dress() {
  const [a, b] = pair();
  for (let i = 0; i < N + M; i++) { tmp.set(i === a ? A : i === b ? B : i < N ? CAST : 0x4d5a80); bodies.setColorAt(i, tmp); heads.setColorAt(i, i === a || i === b || i < N ? tmp : tmp.set(0x7683a8)); }
  bodies.instanceColor.needsUpdate = heads.instanceColor.needsUpdate = true;
}
const me = new THREE.Group(); { const m = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x555555 }); me.add(new THREE.Mesh(body, m), new THREE.Mesh(head, m)); const r = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 32), new THREE.MeshBasicMaterial({ color: 0xffffff })); r.rotation.x = -Math.PI / 2; r.position.y = 0.06; me.add(r); } scene.add(me);
const you = { x: 9, y: -22, tx: 9, ty: -22 };

// the things
const thingOf = {}, glowOf = {};
for (const q of world.things) {
  const g = new THREE.Group(), box = (w, h, d, c, y = h / 2) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: c })); m.position.y = y; g.add(m); return m; };
  if (q.id === 'glove') { box(0.5, 0.12, 0.34, 0xff5a5a); box(0.16, 0.12, 0.3, 0xff5a5a).position.x = 0.3; }
  else if (q.id === 'phone') { box(0.3, 0.08, 0.6, 0xf2f4ff); }
  else if (q.id === 'umbrella') { const c = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.55, 8), new THREE.MeshLambertMaterial({ color: 0xffe08a, flatShading: true })); c.position.y = 0.8; c.rotation.z = 0.35; g.add(c); box(0.05, 1, 0.05, 0xdddddd); }
  else if (q.id === 'board') { box(1.5, 1.5, 0.12, 0x8ee0b0).rotation.x = 0.18; box(1.5, 1.5, 0.12, 0x5fb98a).rotation.x = -0.18; }
  else if (q.id === 'sign') { box(1.5, 1.1, 0.1, 0xffc53d, 1.0); box(0.1, 1, 0.5, 0x999999).position.x = -0.6; box(0.1, 1, 0.5, 0x999999).position.x = 0.6; }
  else if (q.id === 'speaker') { box(0.6, 0.9, 0.5, 0x222838); box(0.42, 0.42, 0.06, 0xff8fb8, 0.55).position.z = 0.27; }
  else if (q.id === 'capsule') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshLambertMaterial({ color: 0xff7ad0 })); m.position.y = 0.28; g.add(m); }
  else if (q.id === 'taxi') { box(1.8, 1.4, 4.4, 0xd8b04a, 0.75); box(0.5, 0.2, 0.3, 0xfff2c0, 1.6); g.rotation.y = -0.24; }
  else if (q.wave) { /* its people are drawn */ }
  else for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), new THREE.MeshLambertMaterial({ color: 0xaab4d0 })); m.position.set(Math.cos(i * 2.4) * 0.38 * Math.sqrt(i), 0.16, Math.sin(i * 2.4) * 0.38 * Math.sqrt(i)); g.add(m); }
  scene.add(g); thingOf[q.id] = g;
  const r = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.35, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.07; scene.add(r); glowOf[q.id] = r;
}
// the traffic, on the red: shapes only, nobody's cause
const cars = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 4.4), new THREE.MeshLambertMaterial({ color: [0x7d8ab0, 0x596690, 0xa9905f, 0x48557c][i % 4] })); m.position.y = 0.75; scene.add(m); return m; });
const LANES = [[[13, 52], [4, 10], [-12, -52]], [[-18, -52], [-6, -14], [17, 52]], [[56, -3.5], [10, 0], [-56, 11]], [[-56, 3.5], [-6, 0], [56, -10]]];

// ---- the trails: ribbons on the ground, one buffer for all, added to the light
const MAXV = 6 * 12000, tp = new Float32Array(MAXV * 3), tc = new Float32Array(MAXV * 3), tg = new THREE.BufferGeometry();
tg.setAttribute('position', new THREE.BufferAttribute(tp, 3).setUsage(THREE.DynamicDrawUsage)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 3).setUsage(THREE.DynamicDrawUsage));
const trails = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); trails.frustumCulled = false; trails.renderOrder = 2; scene.add(trails);
let nv = 0;
function quad(ax, ay, bx, by, cx, cy, dx, dy, h, c0, c1) { if (nv + 6 > MAXV) return; const P = [ax, ay, bx, by, cx, cy, ax, ay, cx, cy, dx, dy], C = [c0, c0, c1, c0, c1, c1]; for (let i = 0; i < 6; i++) { const o = nv * 3; tp[o] = P[i * 2]; tp[o + 1] = h; tp[o + 2] = -P[i * 2 + 1]; tc[o] = C[i].r; tc[o + 1] = C[i].g; tc[o + 2] = C[i].b; nv++; } }
const c0 = new THREE.Color(), c1 = new THREE.Color();
function seg(ax, ay, bx, by, w, h, a, b) { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy); if (L < 1e-4) return; const nx = -dy / L * w / 2, ny = dx / L * w / 2; quad(ax + nx, ay + ny, ax - nx, ay - ny, bx - nx, by - ny, bx + nx, by + ny, h, a, b); }
function ribbon(o, i, s0, s1, every, w, h, colour, k0, k1) {
  let px = o.X[i * W + s0], py = o.Y[i * W + s0];
  for (let s = s0 + every; s <= s1; s += every) { const st = o.ST[i * W + s]; if (st === S.GONE) break; const x = o.X[i * W + s], y = o.Y[i * W + s], u = (s - s0) / (s1 - s0); c0.copy(colour).multiplyScalar(k0 + (k1 - k0) * u); if (st !== S.AWAY) seg(px, py, x, y, w, h, c0, c0); px = x; py = y; }
}
function ring(x, y, r, w, colour, k, h = 0.09) { c1.copy(colour).multiplyScalar(k); let px = x + r, py = y; for (let i = 1; i <= 48; i++) { const a = i / 48 * Math.PI * 2, qx = x + Math.cos(a) * r, qy = y + Math.sin(a) * r; seg(px, py, qx, qy, w, h, c1, c1); px = qx; py = qy; } }
function fan(x, y, gx, gy, r, colour, k) { const a0 = Math.atan2(gy, gx); c0.copy(colour).multiplyScalar(k); c1.copy(colour).multiplyScalar(k * 0.25); for (let i = 0; i < 16; i++) { const a = a0 - Math.PI / 3 + i / 16 * Math.PI * 2 / 3, b = a + Math.PI * 2 / 48; quad(x, y, x, y, x + Math.cos(b) * r, y + Math.sin(b) * r, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.05, c0, c1); } }
const WHITE = new THREE.Color(0xffffff), STREAM = new THREE.Color(0x3c5fb8), CASTT = new THREE.Color(0x7f9bea), CHANGED = new THREE.Color(0xf3f0c8);
const parted = i => { for (let s = 0; s <= STEPS; s += 10) { const o = i * W + s; if (live.ST[o] === S.GONE && base.ST[o] === S.GONE) continue; if (Math.abs(live.X[o] - base.X[o]) + Math.abs(live.Y[o] - base.Y[o]) > 0.6) return true; } return false; };

const farOfSound = e => { const q = world.things[e.thing]; return e.kind === 'trod' ? q.trod.far : q.sound.far; };
function drawTrails() {
  nv = 0; const s = stepOf(G.t), [a, b] = pair(), h = G.held && !G.finder, end = G.met ? G.met[0] : STEPS, seen = Math.min(STEPS, s + far());
  if (G.held && !G.finder) {
    for (let i = 0; i < M; i++) { const st = stream.ST[i * W + s]; if (st !== S.AWAY && st !== S.GONE) ribbon(stream, i, s, Math.min(STEPS, s + 45), 5, 0.09, 0.05, STREAM, 0.55, 0); }
    for (let i = 0; i < N; i++) if (i !== a && i !== b) {
      const now = live.ST[i * W + s], ch = G.move && parted(i);
      if (now === S.GONE || (now === S.AWAY && !ch)) continue;
      if (ch && G.chain && G.met[0] <= seen && G.chain.has(i)) ribbon(live, i, s, end, 4, 0.24, 0.07, CHANGED, 0.95, 0.6); else if (ch) ribbon(live, i, s, Math.min(STEPS, s + far()), 4, 0.13, 0.07, CHANGED, 0.4, 0.15); else ribbon(live, i, s, Math.min(STEPS, s + 130), 5, 0.13, 0.06, CASTT, 0.75, 0.02);
    }
  }
  const k = h ? 1 : G.finder ? 0.12 : 0.3;
  for (const [i, c] of [[a, A], [b, B]]) {
    if (h && G.move) ribbon(base, i, s, seen, 6, 0.08, 0.06, c, 0.3, 0.12); // (as it was)
    ribbon(live, i, s, Math.max(s, h ? seen : Math.min(STEPS, s + 120)), 3, h ? 0.34 : 0.2, 0.08, c, k, h ? k * 0.6 : 0);
    if (h) for (let q = Math.ceil(s / 50) * 50; q <= seen; q += 50) { const o = i * W + q; if (live.ST[o] !== S.AWAY && live.ST[o] !== S.GONE && !(G.met && q > end)) ring(live.X[o], live.Y[o], 0.34, 0.16, c, 0.9); } // (a bead every five seconds)
  }
  if (h && G.high === KERB) for (let i = 0; i < N; i++) { // from the kerb: what each of those about you has eyes for, now
    const o = i * W + s, st = live.ST[o]; if (st !== S.WALK && st !== S.LIGHT && st !== S.STAND && st !== S.LOOK) continue; const x = live.X[o], y = live.Y[o]; if (Math.hypot(x - view.x, y - view.y) > 18) continue;
    fan(x, y, live.GX[o], live.GY[o], st === S.STAND && world.cast[i].way.some(z => z.down) ? SEE_DOWN : st === S.WALK ? SEE_WALK : SEE_STAND, i === a ? A : i === b ? B : CASTT, 0.16);
  }
  if (h) {
    if (G.met && G.met[1] >= s && G.met[0] <= seen) { const o = a * W + G.met[0], x = (live.X[o] + live.X[b * W + G.met[0]]) / 2, y = (live.Y[o] + live.Y[b * W + G.met[0]]) / 2; for (const [r, k2] of [[0.9, 1], [1.5, 0.6], [2.3, 0.3]]) ring(x, y, r, 0.2, WHITE, k2); }
    else if (!G.met && G.near && G.near.s >= s && G.near.s <= seen) { // where they come nearest, at the same second: how far each sees, and the gap
      const o = a * W + G.near.s, p = b * W + G.near.s, ax = live.X[o], ay = live.Y[o], bx = live.X[p], by = live.Y[p];
      for (const [i, q, c] of [[a, o, A], [b, p, B]]) { const st = live.ST[q], down = st === S.STAND && world.cast[i].way.some(z => z.down); fan(live.X[q], live.Y[q], live.GX[q], live.GY[q], down ? SEE_DOWN : st === S.WALK ? SEE_WALK : SEE_STAND, c, 0.34); ring(live.X[q], live.Y[q], 0.6, 0.2, c, 1); }
      const L = Math.hypot(bx - ax, by - ay), n = Math.max(3, Math.round(L / 0.9)); for (let i = 0; i < n; i++) { const u = (i + 0.2) / n, v = (i + 0.75) / n; c0.copy(WHITE).multiplyScalar(0.9); seg(ax + (bx - ax) * u, ay + (by - ay) * u, ax + (bx - ax) * v, ay + (by - ay) * v, 0.12, 0.1, c0, c0); }
    }
    for (const e of live.events) if (G.k > 0 && e.s >= s && e.s <= seen && (e.kind === 'trod' || e.kind === 'sound') && !(e.kind === 'sound' && e.s > s + 300)) { // a noise to come, and who turns to it
      const heard = live.events.filter(l => l.kind === 'look' && l.s === e.s && l.thing === e.thing); ring(e.x, e.y, 0.9, 0.12, CHANGED, 0.7); if (heard.length) ring(e.x, e.y, farOfSound(e), 0.08, CHANGED, 0.28);
      for (const l of heard) { c0.copy(CHANGED).multiplyScalar(0.5); seg(e.x, e.y, l.x, l.y, 0.06, 0.08, c0, c0); }
    }
    if (drag && drag.thing) { const q = world.things.find(o => o.id === drag.thing); ring(q.x, q.y, REACH, 0.1, WHITE, 0.4); }
  } else if (!G.finder) for (const e of live.events) if ((e.kind === 'trod' || e.kind === 'sound') && s >= e.s && s < e.s + 18) { const u = (s - e.s) / 18; ring(e.x, e.y, 0.5 + farOfSound(e) * u, 0.16, CHANGED, 0.8 * (1 - u)); }
  tg.setDrawRange(0, nv); tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true;
}

// ---- the evening worked out again
let dirty = true;
function work(whole) {
  const t0 = performance.now();
  live = runCast(world, G.move, live); G.met = together(live, ...pair()); G.near = nearest(live, ...pair());
  G.chain = G.met && G.move ? chain(world, base, live, ...pair(), G.move).who : null;
  ms.push(performance.now() - t0); if (ms.length > 400) ms.shift();
  if (whole) walkStream();
  dirty = true;
}
function walkStream() { // those of the stream whose way comes by where a thing lay, or lies now
  for (const i of bent) for (const k of ['X', 'Y', 'ST']) stream[k].set(streamBase[k].subarray(i * W, i * W + W), i * W);
  bent = []; if (!G.move) return;
  const q = world.things.find(o => o.id === G.move.thing); bent = streamNear(world, streamBase, [[q.x, q.y], [G.move.x, G.move.y]]);
  runStream(world, live.things, stream, bent);
}
const thingAt = (id, s) => { const h = live.things[world.things.findIndex(q => q.id === id)]; let r = h[0]; for (const e of h) if (e[0] <= s) r = e; return { x: r[1], y: r[2], on: !!r[3] }; };

// ---- drawing a moment
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(0, 0, 0), turned = new Float32Array(M);
function drawPeople() {
  const f = Math.min(STEPS, G.t * 10), s = Math.floor(f), u = f - s, n = Math.min(STEPS, s + 1);
  for (let i = 0; i < N + M; i++) {
    const o = i < N ? live : stream, j = i < N ? i : i - N, p = j * W + s, r = j * W + n, st = o.ST[p];
    if (st === S.AWAY || st === S.GONE) { m4.compose(v3.set(0, -9, 0), q4, none); }
    else {
      const x = o.X[p] + (o.X[r] - o.X[p]) * u, y = o.Y[p] + (o.Y[r] - o.Y[p]) * u, moving = st === S.WALK || st === S.FETCH || st === S.GOTO; let gx, gy;
      if (i < N) { gx = o.GX[p]; gy = o.GY[p]; q4.setFromAxisAngle(UP, Math.atan2(gx, -gy)); }
      else { const z = Math.min(STEPS, s + 3), dx = o.X[j * W + z] - o.X[p], dy = o.Y[j * W + z] - o.Y[p]; if (Math.abs(dx) + Math.abs(dy) > 0.05) turned[j] = Math.atan2(dx, -dy); q4.setFromAxisAngle(UP, turned[j]); }
      m4.compose(v3.set(x, moving ? Math.abs(Math.sin((G.t * 1.9 + i * 0.37) * Math.PI)) * 0.05 : 0, -y), q4, one);
    }
    bodies.setMatrixAt(i, m4); heads.setMatrixAt(i, m4);
  }
  bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  const ids = PUZZLES[G.k].things, pulse = 0.55 + 0.45 * Math.sin(performance.now() / 260);
  for (const q of world.things) {
    const at = thingAt(q.id, stepOf(G.t)), g = thingOf[q.id], r = glowOf[q.id], can = G.held && !G.finder && G.high < ROOF && ids.includes(q.id) && at.on; g.visible = at.on; g.position.set(at.x, 0, -at.y); r.visible = can; r.position.x = at.x; r.position.z = -at.y; r.material.opacity = drag && drag.thing === q.id ? 1 : pulse;
  }
  cars.forEach((m, i) => { const [p0, p1, p2] = LANES[i % 4]; let t = G.t > 50 ? G.t - 74 : G.t + 26; t -= (i >> 2) * 5 + (i % 4) * 7; const d = t * 9, a = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), b = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); m.visible = d > 0 && d < a + b && (G.t < 11 || G.t > 74); if (!m.visible) return; const [A0, B0, u] = d < a ? [p0, p1, d / a] : [p1, p2, (d - a) / b]; m.position.x = A0[0] + (B0[0] - A0[0]) * u; m.position.z = -(A0[1] + (B0[1] - A0[1]) * u); m.rotation.y = Math.atan2(B0[0] - A0[0], -(B0[1] - A0[1])); });
  me.position.set(you.x, 0, -you.y);
}

// ---- the camera: over the crossing, or at your eyes
const view = { x: 0, y: 0, yaw: 0.12, pitch: 1.0, d: 60, ex: 0, ey: 0 }; let goal = null;
function frame() { // the pair's gap and the things about it, in the picture
  const o = G.near || nearest(live, ...pair()), [a, b] = pair(); const portrait = innerHeight > innerWidth;
  const x = (live.X[a * W + o.s] + live.X[b * W + o.s]) / 2, y = (live.Y[a * W + o.s] + live.Y[b * W + o.s]) / 2;
  const half = Math.tan(cam.fov * Math.PI / 360), R = portrait ? 16.5 : 19; goal = { x, y: y - (portrait ? 2 : 1), d: R / half / Math.min(1.25, cam.aspect * (portrait ? 1.25 : 1)) };
}
function place() {
  for (const m of houses) m.scale.z = G.finder ? m.userData.h : Math.min(m.userData.h, 1.2);
  if (G.finder) { cam.fov = innerHeight > innerWidth ? 62 : 45; cam.position.set(you.x, 1.6, -you.y); cam.lookAt(you.x + Math.sin(view.ex) * Math.cos(view.ey), 1.6 + Math.sin(view.ey), -(you.y + Math.cos(view.ex) * Math.cos(view.ey))); }
  else { cam.fov = 40; const c = Math.cos(view.pitch) * view.d; cam.position.set(view.x + Math.sin(-view.yaw) * c, Math.sin(view.pitch) * view.d, -(view.y - Math.cos(view.yaw) * c)); cam.lookAt(view.x, 0, -view.y); }
  me.visible = !G.finder; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
function rise(h) { G.high = h; view.pitch = [0.36, 1.0, 1.38][h]; const p = innerHeight > innerWidth; goal = h === KERB ? { x: you.x, y: you.y + 3, d: p ? 26 : 20 } : null; if (h === DECK) frame(); if (h === ROOF) goal = { x: 0, y: p ? 0 : -4, d: p ? 150 : 128 }; dirty = true; ui(); }
$('high').onclick = () => rise((G.high + 1) % 3);
const size = () => { gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; frame(); dirty = true; }; addEventListener('resize', size);

// ---- hands
const ray = new THREE.Raycaster(), ground = new THREE.Plane(UP, 0), hit = new THREE.Vector3(), ptr = new Map(); let drag = null, pinch = null;
const at = (x, y) => { ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); return ray.ray.intersectPlane(ground, hit) ? { x: hit.x, y: -hit.z } : null; };
const px = (x, y, h = 0) => { const v = V(x, y, h).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z]; };
function grab(x, y, r) { let best = null, d = r; for (const id of PUZZLES[G.k].things) { const q = thingAt(id, stepOf(G.t)); if (!q.on) continue; const p = px(q.x, q.y, 0.3), e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; best = id; } } return best; }
const cv = gl.domElement;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); goal = null;
  if (ptr.size === 2) { const [p, q] = [...ptr.values()]; pinch = { d: Math.hypot(p.x - q.x, p.y - q.y), a: Math.atan2(p.y - q.y, p.x - q.x) }; if (drag && !drag.thing) drag = null; return; }
  const id = G.held && !G.finder && G.high < ROOF && e.button !== 2 ? grab(e.clientX, e.clientY, e.pointerType === 'mouse' ? 30 : 46) : null;
  drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, thing: id, turn: e.button === 2 || e.shiftKey, far: false }; if (id) { const p = at(e.clientX, e.clientY), q = thingAt(id, stepOf(G.t)); drag.ox = q.x - p.x; drag.oy = q.y - p.y; }
  dirty = true;
});
cv.addEventListener('pointermove', e => {
  const p = ptr.get(e.pointerId); if (!p) { cv.style.cursor = G.held && !G.finder && G.high < ROOF && grab(e.clientX, e.clientY, 30) ? 'grab' : ''; return; }
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (ptr.size === 2 && pinch) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y), an = Math.atan2(a.y - b.y, a.x - b.x); view.d = Math.max(14, Math.min(160, view.d * pinch.d / d)); let r = an - pinch.a; if (r > Math.PI) r -= 2 * Math.PI; if (r < -Math.PI) r += 2 * Math.PI; view.yaw += r; pinch = { d, a: an }; dirty = true; return; }
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) drag.far = true;
  if (drag.thing) { if (drag.far) drag.want = [e.clientX, e.clientY]; return; }
  if (G.finder) { view.ex -= dx * 0.0032; view.ey = Math.max(-0.5, Math.min(0.6, view.ey + dy * 0.0032)); dirty = true; return; }
  if (!drag.far) return;
  if (drag.turn) { view.yaw += dx * 0.005; view.pitch = Math.max(0.45, Math.min(1.5, view.pitch + dy * 0.005)); }
  else { const a = at(e.clientX - dx, e.clientY - dy), ax = a && a.x, ay = a && a.y, b = at(e.clientX, e.clientY); if (a && b) { view.x = Math.max(-50, Math.min(50, view.x + ax - b.x)); view.y = Math.max(-50, Math.min(50, view.y + ay - b.y)); } }
  dirty = true;
});
function carry() { // the thing under the finger, as far as it may be carried
  const p = at(drag.want[0], drag.want[1]); drag.want = null; if (!p) return;
  const q = world.things.find(o => o.id === drag.thing); let x = p.x + drag.ox, y = p.y + drag.oy; const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy); if (d > REACH) { x = q.x + dx / d * REACH; y = q.y + dy / d * REACH; }
  x = Math.round(x * 100) / 100; y = Math.round(y * 100) / 100; if (!canLie(x, y)) return;
  G.move = { thing: q.id, t: stepOf(G.t) / 10, x, y }; you.tx = x + 0.9; you.ty = y - 0.6; work(false); ui();
}
const up = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; if (!drag) return; const g = drag; if (g.want) carry(); drag = null; if (g.thing && G.move) walkStream(); if (!g.thing && !g.far && !G.finder && ptr.size === 0) { const p = at(e.clientX, e.clientY); if (p && canLie(p.x, p.y)) { you.tx = p.x; you.ty = p.y; } } dirty = true; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('wheel', e => { e.preventDefault(); goal = null; view.d = Math.max(14, Math.min(160, view.d * Math.exp(e.deltaY * 0.001))); dirty = true; }, { passive: false });
const keys = new Set(); addEventListener('keydown', e => { if (e.target.closest && e.target.closest('button') && (e.code === 'Space' || e.code === 'Enter')) return; if (e.code === 'Space') { e.preventDefault(); $('hold').click(); } else if (e.code === 'KeyF' && !e.repeat) $('shot').click(); else if (e.code === 'Escape' && G.finder) { G.finder = false; ui(); } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { hold(true); seek(G.t + (e.code === 'ArrowLeft' ? -1 : 1)); } else keys.add(e.code); }); addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());

// ---- time
const icon = { run: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>', stop: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>', shutter: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5" fill="currentColor"/></svg>' };
function seek(t) { G.t = Math.max(0, Math.min(SECONDS, t)); dirty = true; ui(); }
function hold(on) { if (on === G.held) return; G.held = on; if (on) G.ever = true; if (!on) { G.finder = false; if (G.t >= SECONDS) G.t = 0; } dirty = true; ui(); }
$('hold').onclick = () => { if (G.finder) shoot(); else hold(!G.held); };
$('back').onclick = () => { if (G.finder) { G.finder = false; ui(); dirty = true; return; } G.move = null; work(true); ui(); };
const T = $('time'); const slide = e => { const r = T.getBoundingClientRect(); hold(true); G.finder = false; seek((e.clientX - r.left) / r.width * SECONDS); };
T.addEventListener('pointerdown', e => { T.setPointerCapture(e.pointerId); slide(e); }); T.addEventListener('pointermove', e => { if (T.hasPointerCapture(e.pointerId)) slide(e); });
$('green').style.cssText = `left:${WALK_ON}%;width:${WALK_FLASH - WALK_ON}%`; $('flash').style.cssText = `left:${WALK_FLASH}%;width:${WALK_OFF - WALK_FLASH}%`; $('hold').setAttribute('aria-label', say('stop'));
let shown = '';
function ui() {
  $('now').style.left = G.t + '%'; T.setAttribute('aria-valuenow', Math.round(G.t));
  $('moved').hidden = !G.move; if (G.move) $('moved').style.left = G.move.t + '%';
  const face = G.finder ? 'shutter' : G.held ? 'run' : G.ever ? 'stop' : 'word'; if (face !== shown) { shown = face; $('hold').innerHTML = face === 'word' ? say('stop') : icon[face]; $('hold').classList.toggle('call', face === 'word'); }
  $('back').hidden = !G.move && !G.finder; $('finder').hidden = !G.finder; const s = stepOf(G.t); $('shot').classList.toggle('lit', !G.finder && !!standing(s).some(p => p.main)); $('shot').hidden = G.finder;
  $('high').hidden = G.k === 0 || G.finder; $('high').dataset.h = G.high;
  $('line').textContent = G.k > 0 && !G.finder ? say(PUZZLES[G.k].id) : '';
}

// ---- the photograph: judged by who is in it
function standing(s) { // the pairs stood together at this moment
  const r = []; for (const e of live.events) if ((e.kind === 'met' || e.kind === 'give') && e.s <= s && (e.kind === 'met' || s <= e.s + 70)) { const [a, b] = pair(); r.push({ a: e.who, b: e.whom, kind: e.kind, main: (e.who === a && e.whom === b) || (e.who === b && e.whom === a) }); } return r;
}
$('shot').onclick = () => {
  hold(true); const s = stepOf(G.t), here = standing(s); let best = null, d = 1e9;
  for (const p of here) { const x = (live.X[p.a * W + s] + live.X[p.b * W + s]) / 2, y = (live.Y[p.a * W + s] + live.Y[p.b * W + s]) / 2, e = Math.hypot(x - you.x, y - you.y) - (p.main ? 1000 : 0); if (e < d) { d = e; best = { ...p, x, y }; } }
  view.ey = -0.06; you.tx = you.x; you.ty = you.y;
  if (best) { // you walk up to them (the world is stopped: it takes no time), square to the two of them
    const ax = live.X[best.a * W + s], ay = live.Y[best.a * W + s], bx = live.X[best.b * W + s], by = live.Y[best.b * W + s], L = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / L, ny = (bx - ax) / L, far = Math.hypot(best.x - you.x, best.y - you.y);
    if (far > 9 || far < 2.5) for (const r of [4.2, -4.2, 3, -3]) if (canLie(best.x + nx * r, best.y + ny * r)) { you.x = you.tx = best.x + nx * r; you.y = you.ty = best.y + ny * r; break; }
    view.ex = Math.atan2(best.x - you.x, best.y - you.y);
  } else view.ex = view.yaw;
  G.finder = true; dirty = true; ui();
};
function shoot() {
  place(); drawPeople(); drawTrails(); gl.render(scene, cam); const src = gl.domElement.toDataURL('image/jpeg', 0.85), s = stepOf(G.t), inIt = i => { const o = i * W + s, st = live.ST[o]; if (st === S.AWAY || st === S.GONE) return false; const x = live.X[o], y = live.Y[o]; if (Math.hypot(x - you.x, y - you.y) > 16) return false; const v = V(x, y, 1.3).project(cam); return v.z < 1 && Math.abs(v.x) < 0.8 && Math.abs(v.y) < 0.85; };
  const nm = i => say(world.cast[i].name), who = world.cast.map((_, i) => i).filter(inIt), two = standing(s).filter(p => who.includes(p.a) && who.includes(p.b)).sort((p, q) => q.main - p.main)[0], [a, b] = pair(); let h, p = '', won = false;
  if (two && two.main) { won = true; h = nm(a) + say('and') + nm(b); p = say(PUZZLES[G.k].id); }
  else if (two) { h = nm(two.a) + say('and') + nm(two.b); p = say('nobody'); }
  else if (who.includes(a) && who.includes(b)) { h = nm(a) + say('and') + nm(b); p = say('far'); }
  else h = who.length ? nm(who.includes(a) ? a : who.includes(b) ? b : who[0]) + say('alone') : say('none');
  const P = $('print'); P.querySelector('img').src = src; P.querySelector('h2').textContent = h; P.querySelector('p').textContent = p; P.hidden = false; P.dataset.won = won ? 1 : '';
}
$('print').querySelector('button').onclick = () => {
  const won = $('print').dataset.won; $('print').hidden = true; G.finder = false;
  if (won && G.k < PUZZLES.length - 1) begin(G.k + 1); else if (won) { G.held = false; G.ended = true; $('line').textContent = say('end'); }
  dirty = true; if (!G.ended) ui();
};
function begin(k) { G.k = k; G.move = null; G.t = 0; G.held = false; dress(); work(true); rise(DECK); }

// ---- the loop
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!G.held && $('print').hidden) { G.t += dt * (Q.get('speed') || 1); if (G.t >= SECONDS) { G.t = SECONDS; G.held = true; } ui(); dirty = true; }
  if (drag && drag.want) carry();
  let wx = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), wy = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0);
  if (wx || wy) { const c = Math.cos(view.yaw), s = Math.sin(view.yaw), L = Math.hypot(wx, wy); const x = you.x + (wx * c + wy * s) / L * 1.2, y = you.y + (wy * c - wx * s) / L * 1.2; if (canLie(x, y)) { you.tx = x; you.ty = y; } }
  const dx = you.tx - you.x, dy = you.ty - you.y, d = Math.hypot(dx, dy); if (d > 0.01 && !G.finder) { const g = Math.min(d, dt * Math.max(5, d * 2.5)); you.x += dx / d * g; you.y += dy / d * g; dirty = true; }
  if (goal) { const e = 1 - Math.exp(-dt * 3.5); view.x += (goal.x - view.x) * e; view.y += (goal.y - view.y) * e; view.d += (goal.d - view.d) * e; if (Math.abs(goal.d - view.d) + Math.abs(goal.x - view.x) + Math.abs(goal.y - view.y) < 0.05) goal = null; dirty = true; }
  if (dirty || G.held) { if (dirty) { drawTrails(); } dirty = false; place(); drawPeople(); gl.render(scene, cam); }
  if (Q.has('perf')) { const s = ms.slice().sort((a, b) => a - b); $('perf').hidden = false; $('perf').textContent = `evening: ${s[s.length >> 1].toFixed(1)} ms, worst ${s[s.length - 1].toFixed(1)}`; }
  requestAnimationFrame(tick);
}
size(); begin(G.k); view.x = goal.x; view.y = goal.y; view.d = goal.d * 1.35;
window.OGL = { G, view, world, rise, get live() { return live; }, ms, px, you, work, seek, hold, thingAt }; // (for the harness)
requestAnimationFrame(tick);
