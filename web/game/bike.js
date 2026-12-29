// The walk's bicycle (docs/BIKE.md). Tokyo's way between walking and driving: a share cycle taken from its port, ridden on
// the footways and the roads, rung through the crowd, walked through it where it is thick, and stood on its stand or
// docked again. Never in a story's episode: game.js makes it on the walk only, and asks it nothing while a case runs.
//
// The model is blender/build_bikes.py's (assets/bikes/bikes.glb): a mamachari, and the share scheme's own, each with its
// steering, wheels, cranks, pedals and stand as nodes turned here. The rider is the player's own rig, posed over its idle
// clip by two-bone IK each frame: the hips on the saddle, the feet on the pedals, the hands on the grips, the back leant
// over the bars, and every bone so turned put back as the clip left it before the next rig.animate (AGENTS.md, "A pose
// laid over an animation is taken off before the next frame").
//
// How it rides (docs/BIKE.md "How it rides"): a kinematic bicycle (the rear wheel follows the front's heading, a yaw
// rate of v tan(steer) / wheelbase), its lean the one a steady turn balances, tan(lean) = v^2 curvature / g, reached
// through a damped spring with the countersteer that starts it; a wobble that grows below the speed a bicycle steadies
// itself at (the weave speed of the benchmark bicycle, Meijaard et al. 2007: about 4.3 m/s), and a foot put down at a
// stop. The pedals turn with the rear wheel through the gears (a 33 by 14 on a 26-inch wheel: 4.6 m a turn) while you
// pedal; coasting, they stop and the freewheel ticks. The share cycle's motor helps as the law lets it (twice your push
// up to 10 km/h, nothing from 24).
//
//   create(g)   g: getters for what it needs of the game (game.js gives them), the walk's data in g.data
//   returns { tick(dt), step(dt, fwd, side), action(), alt(), key(code), body(), offence(), riding, state, clear() }
'use strict';
window.OEBike = (function () {
  const G = 9.81;
  const WB = 1.08;            // wheelbase (m)
  const R_WHEEL = 0.33;       // 26 x 1-3/8
  const DEV = 4.6;            // m travelled for a turn of the pedals (33 x 14 on a 2.07 m wheel)
  const MASS = 88;            // the rider and the bicycle (kg)
  const POWER = 170;          // a commuter's steady push (W); a hard push doubles it for a few seconds
  const CDA = 0.62, RHO = 1.2, CRR = 0.009;
  const BRAKE = 3.6;          // m/s^2 with both levers, dry (a band brake and a rod or caliper front); wet, less
  const V_WEAVE = 4.3;        // below this a bicycle no longer steadies itself; the rider does, with the bars
  const LEAN_MAX = 0.52;      // rad: a mamachari's pedal touches the ground beyond about 30 degrees
  const STEER_MAX = 0.62;     // rad at a walking pace; far less at speed
  const PUSH_V = 1.35;        // m/s walking it
  const PAVE_V = 2.8;         // m/s: on a footway a bicycle goes at walking pace or near it (徐行); faster, the koban notices
  const NEAR_FULL = 9;        // m: a parked bicycle nearer the camera than this is drawn whole, farther its plain model
  const LEFT_GONE = 160;      // m: a share cycle left away from its port is taken back to it when you are this far off
  const ease = t => t * t * (3 - 2 * t);
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function create(g) {
    const THREE = window.THREE;
    const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
    const v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), q1 = Q(), q2 = Q(), q3 = Q(), m1 = new THREE.Matrix4();
    const data = g.data || {};
    const root = new THREE.Group(); root.name = 'bikes'; root.visible = false;
    g.world.add(root);
    // (no roof to the rain's map of what is under cover, any more than a car is: people.js uncovered. Drawn into it, every
    // bicycle of the map was 286,000 triangles in 64 draws of a phone's 192-pixel map, and a ridden one left a dry patch)
    if (window.OEPeople && OEPeople.uncovered) OEPeople.uncovered.push(root);
    let lib = null, loading = false;      // the glb's scene and its parts by name
    const bikes = [];                     // every bicycle: { kind, x, y, z, h, dock, bay, where: 'dock'|'stand'|'parked'|'ridden'|'pushed', locked, full, inst }
    const docks = [];                     // the ports laid out: { d, x, y, z, h, bays: [{ x, y, z, h, bike }], sign }
    let me = null;                        // the bicycle you have, ridden or walked
    let laid = false;
    const st = { mode: '', v: 0, lean: 0, steer: 0, cad: 0, crank: 0, wob: 0, brake: 0, coast: false, wet: 0, foot: 0, umb: false, bell: 0, pave: false, docks: 0, bikes: 0, pose: null, gave: 0, said: '' };
    let leanV = 0, steerNow = 0, kerbBump = 0, wobT = Math.random() * 10, bellT = -9, bellRoom = 0, footDown = 0, stopT = 0, crankRest = 0;
    let push = false, pushHand = 0;

    // ------------------------------------------------------------ the model
    function load() {
      if (lib || loading) return;
      loading = true;
      new THREE.GLTFLoader().load('assets/bikes/bikes.glb', gl => {
        lib = { scene: gl.scene, by: {} };
        gl.scene.updateMatrixWorld(true);
        for (const n of ['mama', 'share', 'mama_far', 'share_far', 'dock_rack', 'dock_sign']) lib.by[n] = gl.scene.getObjectByName(n);
        for (const k of Object.keys(lib.by)) if (!lib.by[k]) console.warn('bike: no', k, 'in bikes.glb');
        // the lamp's lens and the terminal's screen lit at night: their own materials, shared by every copy
        gl.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = false; const m = o.material; if (m && /bike_lamp|bike_terminal/.test(m.name)) m.emissiveIntensity = 0; } });
        lay();
      }, undefined, e => { console.warn('bike: the bicycles could not be loaded', e); loading = false; });
    }

    // a whole bicycle you can ride: a copy of the model with its moving parts found by name
    function whole(kind) {
      const src = lib.by[kind];
      const o = src.clone(true);
      o.position.set(0, 0, 0);
      const part = n => o.getObjectByName(`${kind}_${n}`);
      const P = { obj: o, steer: part('steer'), wf: part('wheel_f'), wr: part('wheel_r'), crank: part('crank'), pl: part('pedal_l'), pr: part('pedal_r'), stand: part('stand'),
        gl: part('grip_l'), gr: part('grip_r'), seat: part('saddle_top'), lamp: part('lamp_at'), bell: part('bell_at') };
      P.axis = new THREE.Vector3().fromArray((P.steer && P.steer.userData.axis) || [0, 0.913, -0.407]).normalize();
      P.standUp = (P.stand && P.stand.userData.up) || 1.75;
      // its lamp a material of its own, lit by its dynamo (the parked ones' stay dark)
      o.traverse(m => { if (m.isMesh && m.material && /bike_lamp/.test(m.material.name)) { m.material = m.material.clone(); P.lens = m.material; } });
      return P;
    }

    // a plain far copy for many: one instanced mesh for each of the far model's meshes, as many as are parked
    const farSets = {}, sets = [];
    function farSet(kind, n) {
      const src = lib.by[kind + '_far'];
      const set = { kind, meshes: [], n, at: [], shown: [], count: -1, stale: true };
      src.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(src.matrixWorld).invert();
      src.traverse(o => {
        if (!o.isMesh) return;
        const im = new THREE.InstancedMesh(o.geometry, o.material, n);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        im.local = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        im.frustumCulled = false; // (the instances spread over a port: its own sphere is round one bicycle)
        im.castShadow = false; im.receiveShadow = true;
        root.add(im);
        set.meshes.push(im);
      });
      sets.push(set);
      return set;
    }
    function setFar(set, i, M) { set.at[i] = M; set.stale = true; } // (M kept, not copied: a bicycle set down somewhere else is given a new one)
    // Of all the ports and stands only what the camera has: they stand over half a kilometre, and an instanced set is drawn
    // whole or not at all (286,000 triangles in 64 draws of a phone's every frame on the walk, with none in the picture).
    // Asked as the frame is drawn, the camera where it will be; a set is written again only when what it shows changes
    const cone = new THREE.Frustum(), coneM = new THREE.Matrix4(), ballAt = new THREE.Sphere(V(), 2.5); // (m: a bicycle, and its image in wet ground)
    function cull(cam) {
      if (!root.visible || !sets.length) return;
      cam.updateMatrixWorld(); cone.setFromProjectionMatrix(coneM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      for (const s of sets) {
        let n = 0, same = !s.stale;
        for (let i = 0; i < s.n; i++) {
          const M = s.at[i]; if (!M || M === ZERO) continue;
          const c = ballAt.center.setFromMatrixPosition(M); // (each set whole once, its programs made and its buffers sent as the bicycles come, not at the first port you turn to)
          if (s.count >= 0 && (!cone.intersectsSphere(ballAt) || (window.OEVis && !OEVis.seen(c.x, -c.z, c.y + 1.4, 1.2)))) continue;
          if (s.shown[n] !== i) { s.shown[n] = i; same = false; } n++;
        }
        if (same && n === s.count) continue;
        s.stale = false; s.count = n;
        for (const im of s.meshes) {
          for (let j = 0; j < n; j++) { m1.multiplyMatrices(s.at[s.shown[j]], im.local); if (s.post) m1.multiply(s.post); im.setMatrixAt(j, m1); }
          im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true;
        }
      }
    }
    const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
    const poseM = (x, y, z, h, out = new THREE.Matrix4()) => { q1.setFromAxisAngle(v1.set(0, 1, 0), Math.PI - h); return out.compose(g.W(x, y, z), q1, v2.set(1, 1, 1)); };

    // ------------------------------------------------------------ the ports and the stands, laid on the ground found there
    // The bays in a row along the nearest wall, each bicycle's front wheel to it; on ground a walker can stand on, all at
    // one level, none on the carriageway where it is known, clear of the walls by the length of a bicycle
    function wallDir(x, y, z) {
      let best = null, bd = 9;
      for (let k = 0; k < 32; k++) {
        const a = k / 32 * Math.PI * 2, sx = Math.sin(a), sy = Math.cos(a);
        for (let r = 0.5; r < bd; r += 0.5) { const w = g.nav.walk(x + sx * r, y + sy * r, z, false); if (!w.ok && (w.why === 'wall' || w.why === 'fence')) { if (r < bd) { bd = r; best = a; } break; } }
      }
      return best == null ? null : { a: best, d: bd };
    }
    const standable = (x, y, z) => { const w = g.nav.walk(x, y, z, true); return w.ok && Math.abs(w.z - z) < 0.25 && w.kind !== 'deck' && !(g.nav.carriageway && g.nav.carriageway(x, y) === true) ? w.z : null; };
    function fits(x, y, z, h) { // (the front wheel, the middle and the rear wheel of a bicycle at heading h with its middle at x, y)
      let zs = 0;
      const S = [-0.62, 0, 0.62, 0.95];
      for (const s of S) { const w = standable(x + Math.sin(h) * s, y + Math.cos(h) * s, z); if (w == null) return null; zs += w; }
      return zs / S.length;
    }
    // Laid on the ground found there (never a roof over it: a port's node is often mapped on a building's face, inside the
    // footprint the map draws a little larger, where the highest floor was the roof, 12 m up). Out of the building to the
    // nearest ground a walker stands on, the front wheels to its wall (or, standing free, away from the nearest road); across
    // the footway where there is room to pass behind them, else along the wall, nose to tail, in a lane too narrow for both
    function row(at, n, wantStep = 0.78) {
      let [x0, y0] = at;
      const t0 = g.nav.terrain ? g.nav.terrain(x0, y0) : 0, f = g.nav.floorAt(x0, y0, t0 + 1.5);
      if (!f) return null;
      const z0 = f.z;
      const ok = (x, y, z) => { const w = g.nav.walk(x, y, z, true); return w.ok && Math.abs(w.z - z) < 1 ? w : null; };
      if (!ok(x0, y0, z0)) { // (out of the building: each way out within 12 m tried, the one with room for the most bays)
        let best = null;
        for (let k = 0; k < 32; k++) {
          const a = k / 32 * Math.PI * 2;
          for (let r = 0.5; r < 12; r += 0.5) {
            const w = ok(x0 + Math.sin(a) * r, y0 + Math.cos(a) * r, z0);
            if (!w) continue;
            const L = layFrom(x0 + Math.sin(a) * r, y0 + Math.cos(a) * r, w.z, a + Math.PI, n, wantStep); // (the front wheels back to the wall it came out of)
            if (L && (!best || (Math.min(6, L.bays.length) > Math.min(6, best.L.bays.length)) || (Math.min(6, L.bays.length) === Math.min(6, best.L.bays.length) && r < best.r))) best = { L, r }; // (the nearest way out with room for six)
            break;
          }
        }
        return best ? best.L : null;
      }
      return layFrom(x0, y0, z0, null, n, wantStep);
    }
    function layFrom(x0, y0, z0, h, n, wantStep) {
      const inside = h != null;
      const ok = (x, y, z) => { const w = g.nav.walk(x, y, z, true); return w.ok && Math.abs(w.z - z) < 1 ? w : null; };
      const q = g.roadNet ? g.roadNet.nearest(x0, y0, 45, z0, 6) : null;
      if (!inside) { if (q && q.d > 0.3) h = Math.atan2(x0 - q.x, y0 - q.y); else { const wall = wallDir(x0, y0, z0); h = wall ? wall.a : 0; } }
      // the wall ahead of the front wheels (0 where there is none within 6 m), and the room behind them, across the way
      const reach = (x, y, a, max) => { let r = 0; for (; r < max; r += 0.25) if (!ok(x + Math.sin(a) * r, y + Math.cos(a) * r, z0)) break; return r; };
      const ahead = reach(x0, y0, h, 6), behind = reach(x0, y0, h + Math.PI, 12);
      const wx = x0 + Math.sin(h) * (ahead < 6 ? ahead : 0), wy = y0 + Math.cos(h) * (ahead < 6 ? ahead : 0); // (at the wall's face)
      const span = (ahead < 6 ? ahead : 0) + behind;
      const across = ahead >= 6 || span >= 1.9 + 2.2; // (a bicycle's length and a lane for people behind it)
      const bh = across ? h : h + Math.PI / 2, gap = across ? 1.1 : 0.45, step = across ? wantStep : 2.0, want = across ? n : Math.max(2, Math.ceil(n / 2));
      const ux = Math.sin(bh), uy = Math.cos(bh), rx = across ? Math.cos(h) : ux, ry = across ? -Math.sin(h) : uy; // (the row's way)
      let best = null;
      for (const off of [0, 0.25, 0.5, 0.75, 1, 1.5]) { // (out from the wall: as close as it fits)
        const cx = (ahead < 6 ? wx : x0) - Math.sin(h) * (gap + off), cy = (ahead < 6 ? wy : y0) - Math.cos(h) * (gap + off);
        // (one unbroken row out from the middle each way, as a port's rack is: a bay that does not fit ends that side)
        const bays = [], open = [true, true];
        for (let i = 0; bays.length < want && (open[0] || open[1]) && i < want; i++) for (const side of [0, 1]) {
          if (!open[side] || bays.length >= want || (i === 0 && side)) continue;
          const s = (side ? -1 : 1) * i * step, x = cx + rx * s, y = cy + ry * s;
          const z = fits(x, y, z0, bh);
          if (z != null) bays.push({ x, y, z, h: bh, s }); else open[side] = false;
        }
        if (!best || bays.length > best.bays.length) best = { x: cx, y: cy, bays };
        if (bays.length >= want) break;
      }
      if (!best || !best.bays.length) return null;
      best.bays.sort((a, b) => a.s - b.s);
      return { x: best.x, y: best.y, z: z0, h: bh, rx, ry, bays: best.bays, wall: ahead < 6, across, span: +span.toFixed(1), road: q ? +q.d.toFixed(1) : null };
    }
    function lay() {
      if (laid || !lib) return;
      laid = true;
      const share = [], mama = [];
      for (const d of data.docks || []) {
        const r = row(d.at, d.bays || 8);
        if (!r) { console.warn('bike: no ground for the port', d.id); continue; }
        const dock = Object.assign(r, { d, name: d.name, ref: d.ref });
        dock.racks = []; dock.free = 0;
        // (two bays in eight left empty, as a port's are at this hour: there is somewhere to give one back)
        dock.bays.forEach((b, i) => { b.dock = dock; if (i % 4 !== 3) { const k = { kind: 'share', x: b.x, y: b.y, z: b.z, h: b.h, where: 'dock', bay: b, dock }; b.bike = k; share.push(k); bikes.push(k); } });
        docks.push(dock);
      }
      for (const p of data.parking || []) {
        const r = row(p.at, p.n || 5, 0.62);
        if (!r) continue;
        for (const b of r.bays) { const k = { kind: 'mama', x: b.x, y: b.y, z: b.z, h: b.h, where: 'stand', locked: true }; mama.push(k); bikes.push(k); }
      }
      // the far copies, the racks and the signs
      farSets.share = farSet('share', Math.max(1, share.length + 4));
      farSets.mama = farSet('mama', Math.max(1, mama.length));
      const nb = docks.reduce((n, d) => n + d.bays.length, 0);
      const rackMeshes = [], rackAt = new THREE.Matrix4().makeTranslation(0, 0, 0.93); // (the rack's post just past the front tyre)
      lib.by.dock_rack.updateMatrixWorld(true);
      { const inv = new THREE.Matrix4().copy(lib.by.dock_rack.matrixWorld).invert(); lib.by.dock_rack.traverse(o => { if (o.isMesh) { const im = new THREE.InstancedMesh(o.geometry, o.material, nb); im.local = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld); im.frustumCulled = false; root.add(im); rackMeshes.push(im); } }); }
      const racks = { kind: 'rack', meshes: rackMeshes, n: nb, at: [], shown: [], count: -1, stale: true, post: rackAt }; sets.push(racks);
      for (const d of docks) {
        for (const b of d.bays) racks.at.push(poseM(b.x, b.y, b.z, b.h)); // (the rack's rail under the front wheel: its post at the front, model +z)
        const sign = lib.by.dock_sign.clone(true), e = d.bays[d.bays.length - 1], ux = d.rx, uy = d.ry; // (past the row's last bay)
        const sa = d.across ? 0.9 : 1.5, sx = e.x + ux * sa, sy = e.y + uy * sa, sz = standable(sx, sy, e.z);
        sign.position.copy(g.W(sx, sy, sz == null ? e.z : sz)); sign.rotation.y = Math.PI - d.h;
        root.add(sign); d.sign = sign;
      }
      let si = 0, mi = 0;
      for (const k of bikes) { k.inst = k.kind === 'share' ? si++ : mi++; k.M = poseM(k.x, k.y, k.z, k.h); setFar(farSets[k.kind], k.inst, k.M); }
      for (let i = si; i < farSets.share.n; i++) setFar(farSets.share, i, ZERO);
      st.docks = docks.length; st.bikes = bikes.length;
      st.laid = docks.map(d => ({ id: d.d.id, at: [+d.x.toFixed(1), +d.y.toFixed(1), +d.z.toFixed(2)], h: +d.h.toFixed(2), bays: d.bays.length, wall: d.wall, across: d.across, span: d.span, road: d.road }));
    }

    // ------------------------------------------------------------ the near copies: whole models for what is close
    const pool = { share: [], mama: [] };
    function near(kind) { // a whole bicycle out of the pool, or a new one
      const p = pool[kind].pop() || whole(kind);
      root.add(p.obj); p.obj.visible = true;
      return p;
    }
    function drop(k) { if (!k.full) return; root.remove(k.full.obj); pool[k.kind].push(k.full); k.full = null; setFar(farSets[k.kind], k.inst, k.M); }
    function stood(P, up) { // the stand down (0) or up under the carrier
      if (P.stand) P.stand.rotation.x = up ? P.standUp : 0;
    }
    function placeWhole(k) {
      const P = k.full;
      P.obj.position.copy(g.W(k.x, k.y, k.z)); P.obj.rotation.set(0, Math.PI - k.h, 0);
      if (P.steer) P.steer.quaternion.setFromAxisAngle(P.axis, k.where === 'stand' ? 0.35 : 0); // (a bicycle on its stand rests its bars turned)
      stood(P, false);
      if (P.crank) P.crank.rotation.x = 0.3;
      if (P.pl) P.pl.rotation.x = -0.3; if (P.pr) P.pr.rotation.x = -0.3;
    }

    // ------------------------------------------------------------ the rider: two-bone IK over the idle clip, taken off before the next
    let laidOn = []; // [bone, the clip's quaternion] (another rider's own list swapped in while it is posed: rider)
    let other = null; // (another rider being posed: rider(), pursuit.js)
    const keep = b => { if (!b) return; for (const l of laidOn) if (l[0] === b) return; laidOn.push([b, b.quaternion.clone()]); };
    function undo() { for (let i = laidOn.length - 1; i >= 0; i--) laidOn[i][0].quaternion.copy(laidOn[i][1]); laidOn.length = 0; }
    function aim(b, child, dir) { // turn b so that the way to child lies along dir (world)
      b.getWorldPosition(v4); child.getWorldPosition(v5);
      v5.sub(v4).normalize();
      q1.setFromUnitVectors(v5, dir);
      b.getWorldQuaternion(q2); q1.multiply(q2);
      b.parent.getWorldQuaternion(q3).invert();
      b.quaternion.copy(q3.multiply(q1));
      b.updateMatrixWorld(true);
    }
    function turnWorld(b, axis, a) { // turn b by a about a world axis through its joint
      if (!b) return;
      q1.setFromAxisAngle(axis, a);
      b.getWorldQuaternion(q2); q1.multiply(q2);
      b.parent.getWorldQuaternion(q3).invert();
      b.quaternion.copy(q3.multiply(q1));
      b.updateMatrixWorld(true);
    }
    // a limb from a to the target t: its joint j (knee, elbow) bent towards the pole
    const limbA = V(), limbB = V(), limbC = V(), limbP = V(), limbT = V();
    function limb(u, l, e, t, pole) {
      if (!u || !l || !e) return 9;
      keep(u); keep(l);
      u.getWorldPosition(limbA); l.getWorldPosition(limbB); e.getWorldPosition(limbC);
      const L1 = limbA.distanceTo(limbB), L2 = limbB.distanceTo(limbC);
      limbT.subVectors(t, limbA);
      const d = clamp(limbT.length(), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
      limbT.normalize();
      const along = (L1 * L1 - L2 * L2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, L1 * L1 - along * along));
      limbP.copy(pole).addScaledVector(limbT, -pole.dot(limbT)).normalize();
      const j = v3.copy(limbA).addScaledVector(limbT, along).addScaledVector(limbP, off);
      aim(u, l, v1.subVectors(j, limbA).normalize());
      l.getWorldPosition(limbB);
      aim(l, e, v2.subVectors(t, limbB).normalize());
      return e.getWorldPosition(limbC).distanceTo(t); // (how far the end is from where it was asked to be)
    }
    let bones = null;
    function riderBones() {
      const r = other ? other.rig : g.player.rig, J = n => (r.joint ? r.joint(n) : null);
      if (bones && bones.rig === r) return bones;
      if (other && other.bones && other.bones.rig === r) return other.bones;
      bones = { rig: r, hips: J('Hips'), abd: J('Abdomen'), chest: J('Chest'), head: J('Head'),
        ul: J('UpperLeg.L'), ll: J('LowerLeg.L'), fl: J('Foot.L'), ur: J('UpperLeg.R'), lr: J('LowerLeg.R'), fr: J('Foot.R'),
        al: J('UpperArm.L'), fal: J('LowerArm.L'), wl: J('Wrist.L'), ar: J('UpperArm.R'), far: J('LowerArm.R'), wr: J('Wrist.R') };
      bones.ok = !!(bones.hips && bones.ul && bones.ll && bones.fl && bones.ur && bones.lr && bones.fr && bones.al && bones.fal && bones.wl && bones.ar && bones.far && bones.wr);
      if (other) { other.bones = bones; bones = null; return other.bones; }
      return bones;
    }
    const fwdW = V(), upW = V(), rightW = V(), tgt = V(), pole = V();
    // the rider on the bicycle P (seated: riding; else walking it beside it)
    function pose(P, seated, cadence) {
      const B = riderBones();
      if (!B.ok) return;
      const rig = other ? other.rig : g.player.rig, rr = rig.root, fd = other ? other.foot : footDown, gz0 = other ? other.groundZ : st.groundZ;
      P.obj.updateMatrixWorld(true);
      P.obj.getWorldQuaternion(q1);
      fwdW.set(0, 0, 1).applyQuaternion(q1); upW.set(0, 1, 0).applyQuaternion(q1); rightW.set(-1, 0, 0).applyQuaternion(q1);
      const ik = st.ik = { foot: [0, 0], hand: [0, 0] };
      if (seated) {
        // the hips on the saddle: the root moved so that the hip joint stands over the saddle's top, a little behind it
        rr.updateMatrixWorld(true);
        P.seat.getWorldPosition(tgt).addScaledVector(upW, 0.055 - 0.09 * fd).addScaledVector(fwdW, 0.03 + 0.07 * fd); // (the hip joint a hand over the saddle's top; at a stop slid forward off it, a foot to the ground)
        B.hips.getWorldPosition(v1);
        rr.position.add(rr.parent.worldToLocal(v2.copy(tgt)).sub(rr.parent.worldToLocal(v3.copy(v1))));
        rr.updateMatrixWorld(true);
        // the back over the bars: a mamachari sits you up, a little more over them as you push
        const lean = 0.12 + 0.1 * clamp(cadence, 0, 1);
        keep(B.abd); keep(B.chest); keep(B.head);
        turnWorld(B.abd || B.chest, rightW, -lean * 0.55); // (about the right hand's axis, a negative turn bows forward)
        if (B.chest && B.abd) turnWorld(B.chest, rightW, -lean * 0.45);
        // (and further over the bars until the hands reach the grips: a rider's arms are a little bent, never stretched)
        let more = 0;
        for (let i = 0; i < 6; i++) {
          let over = 0;
          for (const [u, l, w, grip] of [[B.al, B.fal, B.wl, P.gl], [B.ar, B.far, B.wr, P.gr]]) {
            const L = u.getWorldPosition(v1).distanceTo(l.getWorldPosition(v2)) + l.getWorldPosition(v2).distanceTo(w.getWorldPosition(v3));
            over = Math.max(over, grip.getWorldPosition(v2).distanceTo(u.getWorldPosition(v1)) - 0.94 * L);
          }
          if (over < 0.01 || more > 0.4) break; // (a mamachari is ridden sitting up: the arms straighten before the back bows far)
          const a = Math.min(0.15, over * 1.6); more += a;
          turnWorld(B.abd || B.chest, rightW, -a);
        }
        st.reachLean = more;
        if (B.head) turnWorld(B.head, rightW, (lean + more) * 0.8); // (the eyes on the way ahead)
        // the feet on the pedals, the knees forward and a little out; a foot down on the ground at a stop
        for (const [u, l, f, p, s] of [[B.ul, B.ll, B.fl, P.pl, 1], [B.ur, B.lr, B.fr, P.pr, -1]]) {
          if (s === 1 && fd > 0.01) {
            p.getWorldPosition(v2);
            const gz = g.W(0, 0, gz0).y;
            tgt.copy(P.obj.position).addScaledVector(rightW, -0.34).addScaledVector(fwdW, 0.12); tgt.y = gz + 0.09;
            tgt.lerpVectors(v2.addScaledVector(upW, 0.08), tgt, ease(fd));
          } else p.getWorldPosition(tgt).addScaledVector(upW, 0.075).addScaledVector(fwdW, -0.025);
          pole.copy(fwdW).addScaledVector(rightW, -0.25 * s).addScaledVector(upW, 0.2);
          ik.foot[s === 1 ? 0 : 1] = +limb(u, l, f, tgt, pole).toFixed(4);
          if (s === 1) st.footGap = fd > 0.9 ? Math.abs(f.getWorldPosition(v1).y - g.W(0, 0, gz0).y - 0.09) : null;
          keep(f); // (the foot flat on the pedal, its toe forward)
          const toe = f.children.find(c => c.isBone);
          if (toe) aim(f, toe, v1.copy(fwdW).addScaledVector(upW, -0.18).normalize());
        }
      }
      // the hands on the grips (an umbrella in the right one, up over the head)
      for (const [u, l, w, grip, s] of [[B.al, B.fal, B.wl, P.gl, 1], [B.ar, B.far, B.wr, P.gr, -1]]) {
        if (!seated && s === 1) continue; // (walking it: the right hand on the near grip, the left free)
        if (s === -1 && st.umb && seated && !other) {
          (B.chest || B.abd || B.hips).getWorldPosition(tgt).addScaledVector(rightW, 0.18).addScaledVector(fwdW, 0.22).addScaledVector(upW, 0.12);
          umbAt.copy(tgt);
        } else grip.getWorldPosition(tgt).addScaledVector(fwdW, -0.02).addScaledVector(upW, 0.015);
        pole.copy(fwdW).multiplyScalar(-0.6).addScaledVector(rightW, -0.7 * s).addScaledVector(upW, -0.5);
        if (!seated) { // (beside it: the right hand reaches across to the bicycle's near, left, grip)
          P.gl.getWorldPosition(tgt);
          ik.hand[1] = +limb(B.ar, B.far, B.wr, tgt, pole.copy(fwdW).multiplyScalar(-0.5).addScaledVector(rightW, 0.6).addScaledVector(upW, -0.6)).toFixed(4);
          continue;
        }
        ik.hand[s === 1 ? 0 : 1] = +limb(u, l, w, tgt, pole).toFixed(4);
      }
    }
    const umbAt = V();

    // ------------------------------------------------------------ the umbrella held up riding (illegal in Tokyo: the koban notices)
    let umb = null;
    function umbrella() {
      if (umb) return umb;
      const m = new THREE.MeshStandardMaterial({ color: 0x1c2a33, roughness: 0.55, side: THREE.DoubleSide });
      const s = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.3, metalness: 0.8 });
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.2, 16, 1, true), m); c.position.y = 0.78;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.82, 6), s); rod.position.y = 0.41;
      const h = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0x2a1d16, roughness: 0.6 })); h.position.y = 0.0;
      umb = new THREE.Group(); umb.add(c, rod, h); umb.visible = false;
      g.world.add(umb);
      return umb;
    }

    // ------------------------------------------------------------ the lamp's pool on the ground at night (no light added: a light changes every shader)
    let pool0 = null;
    function lampPool() {
      if (pool0) return pool0;
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
      // (an oval wholly inside the picture, nothing at its edges: a gradient that reached them drew the plane's rectangle)
      const c = cv.getContext('2d');
      c.translate(32, 64); c.scale(1, 2);
      const gr = c.createRadialGradient(0, 8, 1, 0, 0, 30);
      gr.addColorStop(0, 'rgba(255,236,200,0.85)'); gr.addColorStop(0.4, 'rgba(255,226,180,0.3)'); gr.addColorStop(1, 'rgba(255,220,170,0)');
      c.fillStyle = gr; c.fillRect(-32, -32, 64, 64);
      const tex = new THREE.CanvasTexture(cv);
      const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
      pool0 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 3.2), mat);
      pool0.rotation.x = -Math.PI / 2; pool0.renderOrder = 2;
      g.world.add(pool0);
      return pool0;
    }

    // ------------------------------------------------------------ spray off the tyres on a wet street
    let spray = null;
    function sprayMake() {
      const n = 70, geo = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const mat = new THREE.PointsMaterial({ color: 0xc9d2d8, size: 0.03, transparent: true, opacity: 0.55, depthWrite: false });
      const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
      g.world.add(pts);
      spray = { pts, p, vel: new Float32Array(n * 3), life: new Float32Array(n), n, next: 0 };
      return spray;
    }
    function sprayStep(dt, P, v, wet) {
      if (!spray && !(wet > 0.25 && v > 1.5)) return;
      const S = spray || sprayMake();
      const emit = wet > 0.25 && v > 1.5 ? Math.min(60, v * 9 * wet) * dt : 0;
      for (let e = 0; e < emit; e++) {
        const i = S.next = (S.next + 1) % S.n;
        (e % 2 ? P.wf : P.wr).getWorldPosition(v1);
        P.obj.getWorldQuaternion(q1); fwdW.set(0, 0, 1).applyQuaternion(q1);
        S.p[i * 3] = v1.x - fwdW.x * 0.25; S.p[i * 3 + 1] = v1.y + 0.18; S.p[i * 3 + 2] = v1.z - fwdW.z * 0.25;
        S.vel[i * 3] = -fwdW.x * v * 0.3 + (Math.random() - 0.5) * 0.4; S.vel[i * 3 + 1] = 0.8 + Math.random() * v * 0.25; S.vel[i * 3 + 2] = -fwdW.z * v * 0.3 + (Math.random() - 0.5) * 0.4;
        S.life[i] = 0.45;
      }
      for (let i = 0; i < S.n; i++) {
        if (S.life[i] <= 0) { S.p[i * 3 + 1] = -1e4; continue; }
        S.life[i] -= dt; S.vel[i * 3 + 1] -= G * dt;
        for (let k = 0; k < 3; k++) S.p[i * 3 + k] += S.vel[i * 3 + k] * dt;
      }
      S.pts.geometry.attributes.position.needsUpdate = true;
    }

    // ------------------------------------------------------------ the crowd: what it says as you go through it
    const el = document.createElement('div');
    el.className = 'g-walk-bark g-taken-say g-bike-say'; el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<span lang="ja"></span><small></small>';
    el.style.opacity = '0';
    if (g.stage) g.stage.append(el);
    let say = null; // { p (a walker of the crowd), t, n }
    function sayFrom(p, kind) {
      if (say && say.t < 2.5) return;
      const n = 1 + Math.floor(Math.random() * 3);
      say = { p, t: 0, kind };
      el.querySelector('span').textContent = OEI18n.t(`dyn.bike.ja.${kind}.${n}`);
      el.querySelector('small').textContent = OEI18n.lang === 'ja' ? '' : OEI18n.t(`dyn.bike.sub.${kind}.${n}`);
      el.style.opacity = '0';
      st.said = `${kind}.${n}`;
    }
    function bubble(dt, hide) {
      if (!say) return;
      say.t += dt;
      const p = say.p, at = !hide && say.t < 3.2 ? g.project(p.x, p.y, (p.z || 0) + 2.05) : null;
      if (at) {
        const half = (el.offsetWidth || 200) / 2, x = window.OEEdges ? OEEdges.clampX(g.stage, at.x, half, at.y - el.offsetHeight, at.y) : at.x; // (on the screen, clear of the keys at its edge: edges.js)
        el.style.transform = `translate3d(${(x - half).toFixed(1)}px, ${at.y.toFixed(1)}px, 0) translateY(-100%)`;
      }
      el.style.opacity = at ? '1' : '0';
      if (say.t > 3.6) say = null;
    }

    // ------------------------------------------------------------ taking one, and giving it back
    function near1(r = 1.4) { // the bicycle nearest you on foot, within r, not yours
      const p = g.player;
      let best = null, bd = r;
      for (const k of bikes) {
        if (k === me || (k.where !== 'dock' && k.where !== 'stand' && k.where !== 'parked') || Math.abs(k.z - p.z) > 1.2) continue;
        const d = Math.hypot(k.x - p.x, k.y - p.y);
        if (d < bd) { bd = d; best = k; }
      }
      return best;
    }
    function freeBay(x, y, z, r = 4) {
      let best = null, bd = r;
      for (const d of docks) for (const b of d.bays) if (!b.bike && Math.abs(b.z - z) < 1.5) { const dd = Math.hypot(b.x - x, b.y - y); if (dd < bd) { bd = dd; best = b; } }
      return best;
    }
    function mount(k, ride = true) {
      // (out of its bay as anyone takes one: wheeled back out of the rack and turned round, to ride away from the wall)
      if (k.where === 'dock') {
        // (back as far as 1.3 m while the ground lets it: in a lane barely wider than a bicycle, less)
        const free = (x, y) => g.nav.walk(x, y, k.z, true).ok;
        let back = 0;
        for (let r = 0.1; r <= 1.3; r += 0.1) { if (!free(k.x - Math.sin(k.h) * r, k.y - Math.cos(k.h) * r)) break; back = r; }
        k.x -= Math.sin(k.h) * back; k.y -= Math.cos(k.h) * back; const f = g.nav.floorAt(k.x, k.y, k.z + 0.5); if (f) k.z = f.z;
        // (and pointed the most open way: of sixteen, the longest clear run, the way back from the rack first)
        let bh = ang(k.h + Math.PI), br = -1;
        for (let i = 0; i < 16; i++) {
          const a = ang(k.h + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8);
          let r = 0; for (; r < 12; r += 0.5) if (!g.nav.walk(k.x + Math.sin(a) * r, k.y + Math.cos(a) * r, k.z, true).ok) break;
          if (r > br + 1.5) { br = r; bh = a; }
        }
        k.h = bh;
      }
      if (k.bay) { k.bay.bike = null; k.bay = null; k.dock = null; }
      if (k.where === 'dock') st.gave = 0;
      if (!k.full) { k.full = near(k.kind); setFar(farSets[k.kind], k.inst, ZERO); }
      k.where = ride ? 'ridden' : 'pushed';
      me = k;
      const p = g.player;
      p.auto = null; p.speed = 0;
      p.mode = 'bike'; p.vehicle = k;
      st.v = 0; leanV = 0; st.lean = 0; steerNow = 0; st.crank = 0.3; footDown = 1; stopT = 0; st.groundZ = k.z;
      push = !ride;
      seat();
      if (ride) { p.h = k.h; g.cam.dist = 6.2; g.cam.pitch = 0.2; if (g.blendFrom) g.blendFrom(0.6, true); }
      if (g.A && g.A.thump) g.A.thump();
      if (ride) toast(OEI18n.t('bike.on'));
    }
    function seat() { // the rider into the bicycle's frame (riding), or back on the ground beside it (walking it)
      const p = g.player, r = p.rig.root, P = me.full;
      undo();
      if (!push) { if (r.parent !== P.obj) { r.parent && r.parent.remove(r); P.obj.add(r); } r.position.set(0, 0, 0); r.rotation.set(0, 0, 0); }
      else { if (r.parent !== g.world) { r.parent && r.parent.remove(r); g.world.add(r); } }
      r.visible = true;
    }
    function offTo(where) { // off the bicycle: on foot, it on its stand where it is (or in a bay)
      const p = g.player, k = me;
      if (!k) return;
      undo();
      const r = p.rig.root;
      if (r.parent !== g.world) { r.parent && r.parent.remove(r); g.world.add(r); }
      r.position.copy(g.W(p.x, p.y, p.z)); r.rotation.set(0, 0, 0); r.scale.setScalar(1);
      p.mode = 'foot'; p.vehicle = null; p.speed = 0; p.ground = true; p.vz = 0;
      k.where = where.bay ? 'dock' : 'parked';
      if (where.bay) { Object.assign(k, { x: where.bay.x, y: where.bay.y, z: where.bay.z, h: where.bay.h, bay: where.bay, dock: where.bay.dock }); where.bay.bike = k; }
      k.M = poseM(k.x, k.y, k.z, k.h);
      placeWhole(k);
      k.left = { x: k.x, y: k.y };
      me = null; push = false; st.umb = false;
      if (umb) umb.visible = false;
      if (pool0) pool0.material.opacity = 0;
      if (g.A && g.A.bike) g.A.bike(0, 0, 0, 0, 0);
      if (g.A && g.A.thump) g.A.thump();
      if (where.bay) { st.gave++; toast(OEI18n.t('bike.docked', { name: OEI18n.name(where.bay.dock.name) })); }
    }
    function getOff() { // riding, slow: off, and walking it beside you
      if (!me || st.v > 1.6) return;
      const p = g.player, P = me.full;
      // you step down on the left: a pace to the side of the saddle
      const lx = p.x - Math.cos(me.h) * 0.58 + Math.sin(me.h) * 0.36, ly = p.y + Math.sin(me.h) * 0.58 + Math.cos(me.h) * 0.36, w = g.nav.walk(lx, ly, p.z + 0.3, true);
      if (w.ok) { p.x = lx; p.y = ly; p.z = w.z; }
      push = true; seat();
      me.where = 'pushed';
      p.h = me.h;
      st.v = 0;
      stood(P, true);
    }
    function getOn() {
      if (!me) return;
      const p = g.player;
      p.x = me.x; p.y = me.y; p.z = me.z; p.h = me.h;
      push = false; seat(); me.where = 'ridden';
      footDown = 1; st.v = 0;
    }
    function standIt() { // walking it: on its stand where it is, or into a free bay of a port near
      if (!me) return;
      const bay = me.kind === 'share' ? freeBay(me.x, me.y, me.z, 3.2) : null;
      const share = me.kind === 'share';
      offTo({ bay });
      if (!bay) toast(share ? OEI18n.t('bike.left') : OEI18n.t('bike.stood'));
    }
    function toast(text) { if (g.H && g.H.toast) g.H.toast(text); }

    // ------------------------------------------------------------ riding
    const prevAt = { x: 0, y: 0 };
    function step(dt, fwd, side) {
      if (!me || !me.full || dt <= 0) return;
      const p = g.player, P = me.full;
      const W8 = window.OEWeather && OEWeather.S;
      const wet = W8 ? W8.wet || 0 : 0;
      st.wet = wet;
      undo(); // (the clip's pose back before the mixer runs: the turns laid on last frame come off first)
      if (push) return pushStep(dt, fwd, side, P);
      const run = !!(g.k && (g.k('ShiftLeft') || g.k('ShiftRight')));
      const brakeIn = Math.max(0, -fwd) + (g.k && g.k('Space') ? 1 : 0);
      const pedal = Math.max(0, fwd);
      // the push: power over speed, the motor's help on the share cycle as the law gives it (2x to 10 km/h, none from 24)
      const v = st.v, kmh = v * 3.6, assist = me.kind === 'share' ? clamp(2 - 2 * (kmh - 10) / 14, 0, 2) * (kmh < 10 ? 1 : 1) : 0;
      const Pw = POWER * (run ? 1.9 : 1) * pedal * (1 + Math.min(assist, kmh < 10 ? 2 : assist));
      const drive = Pw / (MASS * Math.max(1.2, v));
      const drag = (0.5 * RHO * CDA * v * v) / MASS + CRR * G * (v > 0.05 ? 1 : 0);
      const grip = wet > 0.3 ? 0.62 : 1;
      const brake = clamp(brakeIn, 0, 1) * BRAKE * grip;
      st.brake = brake;
      let a = drive - drag - brake;
      // (on a footway in a crowd you do not ride at a road's pace: the push eases past the footway's)
      st.pave = p.floor !== 'deck' && !(g.nav.carriageway && g.nav.carriageway(p.x, p.y) === true);
      st.v = Math.max(0, v + a * dt);
      // steering: the curvature a rider asks for at this speed, through the bars as steer and through the body as lean
      const vEff = Math.max(st.v, 0.6);
      const rMin = Math.max(WB / Math.tan(STEER_MAX), vEff * vEff / (G * Math.tan(LEAN_MAX)));
      const kWant = clamp(side, -1, 1) / rMin;
      const steerWant = Math.atan(WB * kWant);
      steerNow += (steerWant - steerNow) * Math.min(1, dt * (6 + 2 / (0.4 + st.v)));
      // a wobble under the weave speed: the rider's corrections at the bars, larger the slower
      wobT += dt * (1.9 + 0.6 * Math.sin(wobT * 0.37));
      const slow = clamp(1 - st.v / V_WEAVE, 0, 1) * (st.v > 0.15 ? 1 : 0);
      const wob = (Math.sin(wobT * 2.3) * 0.6 + Math.sin(wobT * 3.7 + 1.3) * 0.4) * slow * slow;
      st.wob = wob;
      const steer = steerNow + wob * 0.11;
      const kNow = Math.tan(steer) / WB;
      const yawRate = st.v * kNow;
      // the lean: towards the one the turn balances, through a damped spring (a rider's body does not snap over), the
      // wobble's own sway, and a foot down at a stop
      const leanWant = Math.atan(st.v * st.v * kNow / G) - wob * 0.05;
      footDown = clamp(footDown + (st.v < 0.25 && pedal < 0.05 ? dt * 2.5 : -dt * 4), 0, 1);
      const target = clamp(leanWant, -LEAN_MAX, LEAN_MAX) * (1 - footDown) - 0.14 * footDown;
      const acc = 46 * (target - st.lean) - 10 * leanV;
      leanV += acc * dt; st.lean += leanV * dt;
      st.steer = steer - 0.35 * (target - st.lean) * clamp(st.v / 3, 0, 1); // (and the countersteer that starts a lean, seen at the bars)
      // the move: heading, then the ground and what stands in the way
      const h0 = me.h;
      me.h += yawRate * dt;
      const dx = Math.sin(me.h) * st.v * dt, dy = Math.cos(me.h) * st.v * dt;
      move(dt, dx, dy, P, false);
      // the pedals: turned with the rear wheel while you pedal, still while you coast (the freewheel ticks)
      st.coast = pedal < 0.05 || st.v < 0.05;
      if (!st.coast) { st.cad = st.v / DEV; st.crank += st.cad * Math.PI * 2 * dt; crankRest = 0; }
      else { st.cad = 0; const rest = Math.round(st.crank / Math.PI) * Math.PI + 0.25; st.crank += (rest - st.crank) * Math.min(1, dt * (st.v < 0.3 ? 2 : 0.4)); }
      st.foot = footDown;
      draw(P, dt, true);
      p.rig.animate(dt, 0, 'ground', g.clock());
      p.x = me.x; p.y = me.y; p.z = me.z; p.h = me.h; p.speed = st.v;
      pose(P, true, pedal * clamp(st.v / 5, 0.3, 1));
      sound(dt, wet);
      sprayStep(dt, P, st.v, wet);
      void h0;
    }
    function pushStep(dt, fwd, side, P) {
      const p = g.player, cam = g.cam;
      const m = Math.min(1, Math.hypot(fwd, side));
      const want = m > 0.05 ? PUSH_V * m : 0;
      p.speed += (want - p.speed) * Math.min(1, dt * 5);
      if (m > 0.05) { const dir = cam.yaw + Math.atan2(side, fwd); p.h += ang(dir - p.h) * Math.min(1, dt * 5); }
      // you walk, the bicycle beside you on your right, its near grip in your right hand
      const nx = p.x + Math.sin(p.h) * p.speed * dt, ny = p.y + Math.cos(p.h) * p.speed * dt;
      const w = g.nav.walk(nx, ny, p.z, true);
      const rx = Math.cos(p.h), ry = -Math.sin(p.h);
      const bx = nx + rx * 0.52 - Math.sin(p.h) * 0.3, by = ny + ry * 0.52 - Math.cos(p.h) * 0.3, wb = g.nav.walk(bx, by, p.z + 0.3, false);
      if (w.ok && wb.ok && Math.abs(wb.z - w.z) < 0.4) { p.x = nx; p.y = ny; p.z = w.z; me.x = bx; me.y = by; me.z = wb.z; }
      else p.speed = 0;
      me.h = p.h;
      st.v = p.speed; st.lean += (-0.06 - st.lean) * Math.min(1, dt * 4); leanV = 0; st.steer += (-0.12 - st.steer) * Math.min(1, dt * 3);
      st.coast = true; st.cad = 0; footDown = 0; st.foot = 0;
      draw(P, dt, false);
      const rr = p.rig.root; rr.position.copy(g.W(p.x, p.y, p.z)); rr.rotation.set(0, Math.PI - p.h, 0);
      p.rig.animate(dt, p.speed, 'ground', g.clock());
      pose(P, false, 0);
      sound(dt, st.wet);
      if (pool0) pool0.material.opacity = 0;
    }
    // the ground under the wheels and what is in the way: slid along a wall, up a kerb with a jolt, stopped at a step
    function move(dt, dx, dy, P) {
      const k = me, p = g.player;
      const s = g.nav.slide(k.x, k.y, k.z, dx, dy);
      let nx = s.x, ny = s.y;
      const w = g.nav.walk(nx, ny, k.z, true);
      // the front wheel's ground, half a bicycle ahead
      const fx = nx + Math.sin(k.h) * 0.6, fy = ny + Math.cos(k.h) * 0.6, wf = g.nav.walk(fx, fy, k.z, true);
      const strip = q => q && q.ok && !(q.kind === 'ground' || q.kind === 'deck' || q.kind === 'pier' || q.kind === 'promenade' || q.kind === 'landmark' || q.kind === 'roof');
      st.why = !w.ok ? 'mid:' + w.why : !wf.ok ? 'front:' + wf.why : strip(wf) ? 'steps' : '';
      if (!w.ok || !wf.ok || strip(wf)) {
        if (st.v > 2.2 && g.A && g.A.thump) g.A.thump();
        if (strip(wf) && clockT() - stairT > 6) { stairT = clockT(); toast(OEI18n.t('bike.steps')); }
        st.v = 0; return;
      }
      const rise = w.z - k.z;
      if (rise > 0.06 && st.v > 0.5) { kerbBump = Math.min(1, rise / 0.15); st.v *= rise > 0.12 ? 0.72 : 0.9; if (g.A && g.A.thump && rise > 0.1) g.A.thump(); }
      // the traffic and the posts: pushed out of a car's box or a post's ring, the speed lost in it
      const c = window.OECars ? OECars.pushOut(nx, ny, w.z, 0.42, g.carBoxes(nx, ny, 6)) : { x: nx, y: ny };
      const o = g.posts ? g.posts.pushOut(c.x, c.y, 0.32, w.z) : c;
      const lost = Math.hypot(o.x - nx, o.y - ny);
      if (lost > 0.02) { if (st.v > 2.5 && g.A && g.A.thump) g.A.thump(); st.v *= Math.max(0.2, 1 - lost * 6); }
      k.x = o.x; k.y = o.y; k.z = w.z; st.groundZ = w.z;
      p.floor = w.kind; p.floorZ = w.z;
      // the crowd: whoever is close ahead is startled; one at your wheel stops you
      crowdAhead(k, dt);
      void P;
    }
    let stairT = -9;
    const clockT = () => g.clock();
    function crowdAhead(k, dt) {
      const C = g.crowd;
      if (!C || !C.P) return;
      const fx = Math.sin(k.h), fy = Math.cos(k.h);
      let hit = null, close = null, cd = 9;
      for (let i = 0, n = Math.min(C.active || C.P.length, C.P.length); i < n; i++) {
        const q = C.P[i];
        if (!(q.line >= 0) || Math.abs(q.x - k.x) > 4 || Math.abs(q.y - k.y) > 4 || Math.abs((q.z || 0) - k.z) > 1.5) continue;
        const rx = q.x - k.x, ry = q.y - k.y, along = rx * fx + ry * fy, across = Math.abs(rx * fy - ry * fx);
        if (along > -0.3 && along < 1.1 && across < 0.45) hit = q;
        if (along > 0 && along < 3.5 && across < 0.9 && along < cd) { cd = along; close = q; }
      }
      if (hit && st.v > 0.4) { st.v = Math.max(0, st.v - 6 * dt * 3); hit.pause = Math.max(hit.pause || 0, 1.2); if (Math.random() < dt * 2) sayFrom(hit, 'close'); }
      if (close && st.v > PAVE_V && st.pave && Math.random() < dt * 0.8) sayFrom(close, clockT() - bellT < 3 ? 'thanks' : 'fast');
    }
    // the bicycle drawn as it is: steering, lean, wheels, cranks, pedals, stand, lamp
    function draw(P, dt, riding) {
      const k = me;
      P.obj.position.copy(g.W(k.x, k.y, k.z));
      kerbBump = Math.max(0, kerbBump - dt * 5);
      P.obj.quaternion.setFromAxisAngle(v1.set(0, 1, 0), Math.PI - k.h);
      q2.setFromAxisAngle(v1.set(0, 0, 1), st.lean); P.obj.quaternion.multiply(q2);
      q2.setFromAxisAngle(v1.set(1, 0, 0), -0.03 * kerbBump); P.obj.quaternion.multiply(q2);
      if (P.steer) P.steer.quaternion.setFromAxisAngle(P.axis, -st.steer);
      const roll = st.v * dt / R_WHEEL;
      if (P.wf) P.wf.rotation.x += roll; if (P.wr) P.wr.rotation.x += roll;
      if (P.crank) P.crank.rotation.x = st.crank;
      if (P.pl) P.pl.rotation.x = -st.crank + 0.15 * Math.sin(st.crank); if (P.pr) P.pr.rotation.x = -st.crank - 0.15 * Math.sin(st.crank);
      stood(P, true);
      // the lamp: lit by its dynamo after dark (a hub dynamo's, bright with speed, a standlight's glow at a stop)
      const night = g.night ? g.night() : 0;
      const lit = night > 0.25 ? clamp((night - 0.25) / 0.4, 0, 1) * (riding ? 0.45 + 0.55 * clamp(st.v / 3, 0, 1) : 0.3) : 0;
      if (P.lens) { P.lens.emissiveIntensity = lit * 6; }
      const L = lampPool();
      if (lit > 0.01 && riding) {
        P.lamp.getWorldPosition(v1); P.obj.getWorldQuaternion(q1); fwdW.set(0, 0, 1).applyQuaternion(q1);
        L.position.set(v1.x + fwdW.x * 2.1, g.W(0, 0, k.z).y + 0.03, v1.z + fwdW.z * 2.1);
        L.rotation.set(-Math.PI / 2, 0, Math.PI - k.h);
        L.material.opacity = lit * 0.55; L.visible = true;
      } else L.visible = false;
      // the umbrella in the rider's right hand
      if (st.umb && riding) { const U = umbrella(); U.visible = true; U.position.copy(umbAt); U.quaternion.setFromAxisAngle(v1.set(0, 0, 1), st.lean * 0.6); }
      else if (umb) umb.visible = false;
    }
    function sound(dt, wet) {
      const A = g.A;
      if (!A || !A.bike) return;
      const tick = st.coast && st.v > 0.3 ? st.v / (2 * Math.PI * R_WHEEL) * 24 : 0;
      A.bike(Math.min(1, st.v / 7), st.coast ? 0 : st.cad, tick, wet, Math.min(1, st.brake / BRAKE));
    }

    // ------------------------------------------------------------ each frame: the parked ones near drawn whole, the lamps, the bubble
    function tick(dt, on) {
      st.on = !!on;
      if (!on) { if (root.visible) { root.visible = false; for (const k of bikes) if (k.full && k !== me) drop(k); } if (say) { say = null; el.style.opacity = '0'; } return; }
      if (!lib) { load(); return; }
      root.visible = true;
      const cx = g.camera.position.x, cy = -g.camera.position.z;
      // (the nearest few within NEAR_FULL of the camera drawn whole, the rest by their far copy)
      for (const k of bikes) {
        if (k === me) continue;
        const d = Math.hypot(k.x - cx, k.y - cy);
        if (d < NEAR_FULL && !k.full) { k.full = near(k.kind); setFar(farSets[k.kind], k.inst, ZERO); placeWhole(k); }
        else if (d > NEAR_FULL + 2 && k.full) drop(k);
      }
      // a share cycle left away from its port goes back to it once you are far from it (the scheme's van)
      for (const k of bikes) if (k.kind === 'share' && k.where === 'parked' && k !== me && Math.hypot(k.x - g.player.x, k.y - g.player.y) > LEFT_GONE) home(k);
      // the ports' terminals and the parked lamps at night
      const night = g.night ? g.night() : 0;
      for (const m of termMats()) m.emissiveIntensity = night > 0.2 ? 1.6 : 0.4;
      bubble(dt, !!g.hide && g.hide());
      bellRoom = Math.max(0, bellRoom - dt);
      if (me && me.full && g.player.mode !== 'bike') { clear(); } // (moved off it by something else: a script, a cut)
    }
    let terms = null;
    function termMats() { if (terms) return terms; terms = []; if (lib) lib.scene.traverse(o => { if (o.isMesh && o.material && /bike_terminal/.test(o.material.name) && !terms.includes(o.material)) terms.push(o.material); }); return terms; }
    function home(k) { // back into a free bay of the port nearest it
      let best = null, bd = Infinity;
      for (const d of docks) for (const b of d.bays) if (!b.bike) { const dd = Math.hypot(b.x - k.x, b.y - k.y); if (dd < bd) { bd = dd; best = b; } }
      if (!best) return;
      drop(k);
      Object.assign(k, { x: best.x, y: best.y, z: best.z, h: best.h, where: 'dock', bay: best, dock: best.dock });
      best.bike = k; k.M = poseM(k.x, k.y, k.z, k.h); setFar(farSets[k.kind], k.inst, k.M);
    }

    // ------------------------------------------------------------ what E, the second button and the keys do
    function action() {
      if (!g.on()) return null;
      const p = g.player;
      if (p.mode === 'bike' && me) {
        if (push) return { key: 'E', walk: true, text: OEI18n.t('bike.act.get_on'), act: getOn };
        if (st.v < 1.6) return { key: 'E', walk: true, text: OEI18n.t('bike.act.get_off'), act: getOff };
        return g.touch ? { key: 'B', walk: true, text: OEI18n.t('bike.act.bell'), act: bell } : null;
      }
      if (p.mode !== 'foot' || p.auto) return null;
      const k = near1();
      if (!k) return null;
      if (k.locked) return { key: 'E', walk: true, text: OEI18n.t('bike.act.locked'), act: () => { toast(OEI18n.t('bike.locked')); if (g.A && g.A.thump) g.A.thump(); } };
      if (k.where === 'dock') return { key: 'E', walk: true, text: OEI18n.t('bike.act.take', { name: OEI18n.name(k.dock.name) }), act: () => mount(k, true) };
      return { key: 'E', walk: true, text: OEI18n.t('bike.act.ride'), act: () => mount(k, true) };
    }
    function alt() {
      if (!g.on() || !me || g.player.mode !== 'bike') return null;
      if (push) { const bay = me.kind === 'share' && freeBay(me.x, me.y, me.z, 3.2); return { key: 'X', text: bay ? OEI18n.t('bike.act.dock') : OEI18n.t('bike.act.stand'), act: standIt }; }
      if (st.v < 1.6) return { key: 'X', text: OEI18n.t('bike.act.walk_it'), act: getOff };
      if (raining()) return { key: 'U', text: st.umb ? OEI18n.t('bike.act.umb_down') : OEI18n.t('bike.act.umb_up'), act: umbToggle };
      return null;
    }
    const raining = () => { const S = window.OEWeather && OEWeather.S; return !!S && S.rain > 0.08; };
    function umbToggle() { if (!raining() && !st.umb) { toast(OEI18n.t('bike.dry')); return; } st.umb = !st.umb; }
    function bell() {
      if (!me || push) return;
      bellT = clockT(); bellRoom = 2.2; st.bell++;
      if (g.A && g.A.bikeBell) g.A.bikeBell();
      // whoever is ahead hears it: a few step aside, one says so (or rings back at you, if they are on a bicycle too)
      const C = g.crowd;
      if (C && C.P) {
        const fx = Math.sin(me.h), fy = Math.cos(me.h);
        let best = null, bd = 7;
        for (let i = 0, n = Math.min(C.active || C.P.length, C.P.length); i < n; i++) {
          const q = C.P[i];
          if (!(q.line >= 0)) continue;
          const rx = q.x - me.x, ry = q.y - me.y, along = rx * fx + ry * fy, across = Math.abs(rx * fy - ry * fx);
          if (along > 0 && along < 7 && across < 1.6 && along < bd) { bd = along; best = q; }
        }
        if (best && Math.random() < 0.6) sayFrom(best, 'bell');
      }
    }
    function key(c) {
      if (!g.on()) return false;
      if (c === 'KeyB' && me && g.player.mode === 'bike') { bell(); return true; }
      if (c === 'KeyU' && me && g.player.mode === 'bike' && !push) { umbToggle(); return true; }
      if (c === 'KeyX' && me && g.player.mode === 'bike') { if (push) standIt(); else getOff(); return true; }
      return false;
    }
    // you to the crowd: a body that moves at your pace, wider just after the bell (they give you room)
    // (walking it, you and the bicycle beside you as one body: its middle between the two, as wide as both; a crowd that kept
    // clear of you alone walked through its basket)
    function body() { const p = g.player; if (push && me) return { x: (p.x + me.x) / 2, y: (p.y + me.y) / 2, z: p.z, h: p.h, speed: st.v, r: 0.78 }; return { x: p.x, y: p.y, z: p.z, h: p.h, speed: st.v, r: 0.55 + (bellRoom > 0 ? 0.6 : 0) }; }
    // what the koban's officer would see: an umbrella held riding, or a footway taken at a road's pace
    function offence() { if (!me || push || g.player.mode !== 'bike') return ''; return st.umb && st.v > 0.5 ? 'umbrella' : st.pave && st.v > PAVE_V + 0.6 ? 'pavement' : ''; }
    // off at once, wherever you are (the walk put away, a script that moves you)
    function clear() {
      if (!me) return;
      const k = me;
      if (g.player.mode === 'bike') offTo({ bay: null });
      else { undo(); me = null; push = false; k.where = 'parked'; k.M = poseM(k.x, k.y, k.z, k.h); placeWhole(k); }
      if (g.A && g.A.bike) g.A.bike(0, 0, 0, 0, 0);
    }
    // (a harness's way to one: tools/bike_play.js)
    const test = { near: () => near1(30), docks: () => docks, bikes: () => bikes, drawn: k => { const s = farSets[k.kind]; return !!s && s.meshes[0].visible && s.shown.slice(0, s.count).includes(k.inst); }, mount: k => mount(k, true), place: (x, y, h) => { if (me) { const f = g.nav.floorAt(x, y, me.z + 2); me.x = x; me.y = y; me.z = f ? f.z : me.z; me.h = h; } } };
    Object.defineProperty(st, 'mode', { get: () => (me ? (push ? 'push' : 'ride') : '') });
    // ------------------------------------------------------------ another rider (pursuit.js: the one who snatched a phone)
    // A bicycle of the street's with someone else on it, posed as you are: the same IK over the clip, their own list of
    // turns laid on, taken off before their rig's next animate (undo, AGENTS.md "A pose laid over an animation"). The
    // bicycle is drawn whole, in the world (not under the ports' root, which is hidden off the walk's bicycles).
    function rider(rig, kind = 'mama') {
      const R = { rig, foot: 0, groundZ: 0, laid: [], P: null, bones: null, crank: 0.3, gone: false };
      const keepSt = () => ({ ik: st.ik, reachLean: st.reachLean, footGap: st.footGap });
      load();
      return {
        get ready() { return !!lib && !!(lib.by && lib.by[kind]); },
        get obj() { return R.P ? R.P.obj : null; },
        undo() { const was = laidOn; laidOn = R.laid; undo(); laidOn = was; },
        // the bicycle at x, y, z heading h at speed v, steered and leant; foot: 0 riding .. 1 a foot down at a stop
        place(x, y, z, h, v, steer, lean, dt, foot = 0) {
          if (R.gone || !lib || !lib.by[kind]) return false;
          if (!R.P) { R.P = whole(kind); g.world.add(R.P.obj); }
          const P = R.P;
          P.obj.position.copy(g.W(x, y, z));
          P.obj.quaternion.setFromAxisAngle(v1.set(0, 1, 0), Math.PI - h);
          q2.setFromAxisAngle(v1.set(0, 0, 1), lean); P.obj.quaternion.multiply(q2);
          if (P.steer) P.steer.quaternion.setFromAxisAngle(P.axis, -steer);
          const roll = v * dt / R_WHEEL;
          if (P.wf) P.wf.rotation.x += roll; if (P.wr) P.wr.rotation.x += roll;
          if (v > 0.3 && foot < 0.5) R.crank += v / DEV * Math.PI * 2 * dt;
          if (P.crank) P.crank.rotation.x = R.crank;
          if (P.pl) P.pl.rotation.x = -R.crank + 0.15 * Math.sin(R.crank); if (P.pr) P.pr.rotation.x = -R.crank - 0.15 * Math.sin(R.crank);
          stood(P, true);
          const night = g.night ? g.night() : 0;
          if (P.lens) P.lens.emissiveIntensity = night > 0.25 ? clamp((night - 0.25) / 0.4, 0, 1) * (0.45 + 0.55 * clamp(v / 3, 0, 1)) * 6 : 0;
          R.foot = foot; R.groundZ = z;
          const was = laidOn, kept = keepSt();
          laidOn = R.laid; other = R;
          try { R.ok = riderBones().ok; if (R.ok) pose(P, true, clamp(v / 6, 0.2, 1)); } finally { other = null; laidOn = was; Object.assign(st, kept); }
          return R.ok; // (false: a rig with no bones to pose, a stand-in figure)
        },
        remove() { R.gone = true; const was = laidOn; laidOn = R.laid; undo(); laidOn = was; if (R.P && R.P.obj.parent) R.P.obj.parent.remove(R.P.obj); R.P = null; },
      };
    }

    return { tick, cull, step, action, alt, key, body, offence, clear, rider, state: st, test, docks: () => docks, get riding() { return !!me; }, get pushing() { return !!me && push; }, get h() { return me ? me.h : 0; } };
  }
  return { create };
})();
