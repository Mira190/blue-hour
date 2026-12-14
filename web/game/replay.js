// replay.js: the walk's replay (docs/REPLAY.md). The last minute of the walk (half a minute on a phone) kept as the world's
// state, not as pixels, and played back in the live engine through a director's cameras, then sent out as a short film.
// `g` is the rest of the game, by name. What this part asks of it:
//   A, H, QC, U, W, Wd, atmos, camera, canvas, cars, cine, cityId, closeup, clock, crowd, dlg, fmtMin, heli, joy, k,
//   lensBlur, live, myCar, nav, npcs, photo, player, playing, setClock, stage, story, touch, walk, weather, world
// and what it gives back:
//   replay (open, close, rec, frame, fx, drawn, key, drag, zoom, stats, on)
//
// The record (a ring, allocated once): twelve samples a second of
//   - a header of floats: the time, the world's clock and the hour, who you are and how you move (your figure's place and
//     turn in the world, your speed and your gait), the camera, your car and the helicopter as they were drawn;
//   - the crowd near you (up to CC people within RAD_P, the nearest first), the traffic near you (CA cars within RAD_C)
//     and the street's own people (CN within RAD_N), 12 bytes each: an index, a place in centimetres, a heading, a pace.
// Played back, the world is held (as for a photograph) and each frame the two samples either side of the playhead are
// mixed and written where the drawing reads them: your figure and your car, the crowd's renderer (people.js begin,
// place, hide, end), the traffic's (actors.js review) and the street's people's rigs; the world's time (uTime) for
// everything the shaders move. Whatever the replay wrote is put back as it was when it closes.
'use strict';
window.OEGameReplay = function (g) {
  const LEAN = !!(g.touch || (g.QC && g.QC.lean)); // (a phone: half the time, fewer people)
  const HZ = 12, SEC = LEAN ? 30 : 60, NS = HZ * SEC; // samples a second, seconds kept, samples kept
  const CC = LEAN ? 120 : 260, CA = LEAN ? 40 : 72, CN = LEAN ? 12 : 24; // the most people, cars and the street's people a sample holds
  const RAD_P = LEAN ? 55 : 80, RAD_C = LEAN ? 110 : 160, RAD_N = 60; // and how far from you they are kept
  const HF = 48, EB = 12; // floats in a header; bytes in an entry
  const head = new Float32Array(NS * HF);
  const crowdV = new DataView(new ArrayBuffer(NS * CC * EB)), carV = new DataView(new ArrayBuffer(NS * CA * EB)), npcV = new DataView(new ArrayBuffer(NS * CN * EB));
  const carRef = new Array(NS).fill(null); // (your car as it was: the object can change, a car taken)
  const BYTES = head.byteLength + crowdV.byteLength + carV.byteLength + npcV.byteLength;
  // header slots
  const H_RT = 0, H_CT = 1, H_MIN = 2, H_MODE = 3, H_P = 4, H_PQ = 7, H_PVIS = 11, H_PSP = 12, H_HOW = 13, H_C = 14, H_CQ = 17, H_FOV = 21,
    H_K = 22, H_KQ = 25, H_KVIS = 29, H_KV = 30, H_KST = 31, H_KBR = 32, H_HE = 33, H_HEQ = 36, H_HEVIS = 40, H_NP = 41, H_NC = 42, H_NN = 43, H_CX = 44, H_CY = 45, H_RAIN = 46;
  const MODES = ['foot', 'car', 'heli', 'seat', 'lift', 'rail', 'ride', 'ferry'];
  const HOWS = ['ground', 'sit', 'air'];
  let n0 = 0, count = 0, rt = 0, nextAt = 0; // the oldest sample, how many there are, the record's own clock, the next sample's time
  const stat = { samples: 0, ms: 0, max: 0, frames: 0, playMs: 0, playMax: 0 };
  // scratch, made once
  const V = THREE.Vector3, Q = THREE.Quaternion;
  const tv = new V(), tq = new Q(), tq2 = new Q(), ta = new V(), tb = new V(), up = new V(0, 1, 0), m4 = new THREE.Matrix4(), one = new V(1, 1, 1);
  const pickR = [0, 1, 2, 3].map(() => new Uint16Array(4096)), pickN = new Int32Array(4), chosen = new Uint16Array(Math.max(CC, CA, CN));
  const slot = i => ((n0 + i) % NS);
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const i16 = v => clamp(Math.round(v), -32767, 32767);

  // ------------------------------------------------------------ the record
  function allowed() { return (!!g.walk || !g.story) && g.playing; } // (the walk, or the map without the story; never an episode, which has its own film)
  function rec(dt) {
    if (R.on || !allowed() || (g.story && g.story.film) || !(dt > 0)) return;
    rt += dt;
    if (rt < nextAt) return;
    nextAt = Math.max(rt, nextAt + 1 / HZ);
    const t0 = performance.now();
    const s = count < NS ? slot(count++) : (n0 = (n0 + 1) % NS, slot(NS - 1)), o = s * HF;
    const P = g.player, rig = P.rig, root = rig && rig.root;
    head[o + H_RT] = rt; head[o + H_CT] = g.U.uTime.value; head[o + H_MIN] = g.clock.min;
    head[o + H_MODE] = Math.max(0, MODES.indexOf(P.mode));
    if (root) {
      root.updateWorldMatrix(true, false);
      root.matrixWorld.decompose(tv, tq, ta);
      head[o + H_P] = tv.x; head[o + H_P + 1] = tv.y; head[o + H_P + 2] = tv.z;
      head[o + H_PQ] = tq.x; head[o + H_PQ + 1] = tq.y; head[o + H_PQ + 2] = tq.z; head[o + H_PQ + 3] = tq.w;
      head[o + H_PVIS] = root.visible ? 1 : 0;
    }
    head[o + H_PSP] = P.mode === 'foot' ? (P.ground === false ? 0 : P.speed || 0) : 0;
    head[o + H_HOW] = P.mode === 'foot' ? (P.ground === false ? 2 : 0) : P.mode === 'rail' || P.mode === 'ferry' ? 0 : 1;
    const C = g.camera;
    head[o + H_C] = C.position.x; head[o + H_C + 1] = C.position.y; head[o + H_C + 2] = C.position.z;
    head[o + H_CQ] = C.quaternion.x; head[o + H_CQ + 1] = C.quaternion.y; head[o + H_CQ + 2] = C.quaternion.z; head[o + H_CQ + 3] = C.quaternion.w;
    head[o + H_FOV] = C.fov;
    const car = g.myCar && g.myCar.C;
    carRef[s] = car || null;
    if (car) {
      const gr = car.group;
      head[o + H_K] = gr.position.x; head[o + H_K + 1] = gr.position.y; head[o + H_K + 2] = gr.position.z;
      head[o + H_KQ] = gr.quaternion.x; head[o + H_KQ + 1] = gr.quaternion.y; head[o + H_KQ + 2] = gr.quaternion.z; head[o + H_KQ + 3] = gr.quaternion.w;
      head[o + H_KVIS] = gr.visible ? 1 : 0;
      const st = g.myCar.D.st, mine = P.mode === 'car';
      head[o + H_KV] = mine ? st.v || 0 : 0; head[o + H_KST] = st.steer || 0; head[o + H_KBR] = mine && st.brake ? 1 : 0;
    }
    const hg = g.heli && g.heli.group;
    if (hg) {
      head[o + H_HE] = hg.position.x; head[o + H_HE + 1] = hg.position.y; head[o + H_HE + 2] = hg.position.z;
      head[o + H_HEQ] = hg.quaternion.x; head[o + H_HEQ + 1] = hg.quaternion.y; head[o + H_HEQ + 2] = hg.quaternion.z; head[o + H_HEQ + 3] = hg.quaternion.w;
      head[o + H_HEVIS] = hg.visible ? 1 : 0;
    } else head[o + H_HEVIS] = 0;
    // (round you: where your figure is, or your car, or the helicopter)
    const cx = tv.x, cy = -tv.z;
    head[o + H_CX] = cx; head[o + H_CY] = cy;
    head[o + H_RAIN] = g.weather && g.weather.state ? g.weather.state.rain || 0 : 0;
    head[o + H_NP] = recCrowd(s, cx, cy);
    head[o + H_NC] = recCars(s, cx, cy);
    head[o + H_NN] = recNpcs(s, cx, cy);
    const ms = performance.now() - t0;
    stat.samples++; stat.ms += ms; if (ms > stat.max) stat.max = ms;
  }
  // the nearest first: everyone within r in four rings, taken from the inner ring out, then put in the order of their
  // index (the order the mixing of two samples walks them in)
  function nearest(n, r, cap, at) {
    pickN.fill(0);
    const r2 = r * r;
    for (let i = 0; i < n && i < 65535; i++) {
      const d2 = at(i);
      if (d2 < 0 || d2 > r2) continue;
      const k = Math.min(3, Math.floor(Math.sqrt(d2 / r2) * 4));
      if (pickN[k] < 4096) pickR[k][pickN[k]++] = i;
    }
    let m = 0;
    for (let k = 0; k < 4 && m < cap; k++) for (let j = 0; j < pickN[k] && m < cap; j++) chosen[m++] = pickR[k][j];
    chosen.subarray(0, m).sort();
    return m;
  }
  function recCrowd(s, cx, cy) {
    const cw = g.crowd;
    if (!cw || !cw.P) return 0;
    const P = cw.P;
    const m = nearest(Math.min(P.length, cw.active), RAD_P, CC, i => { const p = P[i]; if ((p.line < 0 && !p.pz) || p.off) return -1; const dx = p.x - cx, dy = p.y - cy; return dx * dx + dy * dy; });
    for (let j = 0; j < m; j++) {
      const i = chosen[j], p = P[i], b = (s * CC + j) * EB;
      crowdV.setUint16(b, i); crowdV.setInt16(b + 2, i16((p.x - cx) * 100)); crowdV.setInt16(b + 4, i16((p.y - cy) * 100));
      crowdV.setInt16(b + 6, i16((p.z || 0) * 100)); crowdV.setInt16(b + 8, i16(wrap(p.h || 0) / Math.PI * 32767));
      crowdV.setUint8(b + 10, clamp(Math.round((p.av ?? p.v ?? 0) * 40), 0, 255));
      crowdV.setUint8(b + 11, (p.moving ? 1 : 0) | (p.mode === 'sit' || p.state === 'sit' ? 2 : 0));
    }
    return m;
  }
  function recCars(s, cx, cy) {
    const T = g.cars;
    if (!T || !T.C) return 0;
    const C = T.C;
    const m = nearest(C.length, RAD_C, CA, i => { const c = C[i]; if (c.line < 0) return -1; const dx = c.x - cx, dy = c.y - cy; return dx * dx + dy * dy; });
    for (let j = 0; j < m; j++) {
      const i = chosen[j], c = C[i], b = (s * CA + j) * EB;
      carV.setUint16(b, i); carV.setInt16(b + 2, i16((c.x - cx) * 100)); carV.setInt16(b + 4, i16((c.y - cy) * 100));
      carV.setInt16(b + 6, i16((c.z || 0) * 100)); carV.setInt16(b + 8, i16(wrap(c.h || 0) / Math.PI * 32767));
      carV.setUint8(b + 10, c.brk > 0 ? 1 : 0);
      carV.setUint8(b + 11, (c.park ? (c.park.hazard ? 2 : 0) : c.sg || 0) + 2); // (what its lamps show: actors.js show, aC3)
    }
    return m;
  }
  function recNpcs(s, cx, cy) {
    const N = g.npcs;
    if (!N || !N.length) return 0;
    const m = nearest(N.length, RAD_N, CN, i => { const n = N[i]; if (!n.rig || !n.rig.root) return -1; const dx = n.x - cx, dy = n.y - cy; return dx * dx + dy * dy; });
    for (let j = 0; j < m; j++) {
      const i = chosen[j], n = N[i], b = (s * CN + j) * EB, r = n.rig.root;
      npcV.setUint16(b, i); npcV.setInt16(b + 2, i16((r.position.x - cx) * 100)); npcV.setInt16(b + 4, i16((-r.position.z - cy) * 100));
      npcV.setInt16(b + 6, i16(r.position.y * 100)); npcV.setInt16(b + 8, i16(wrap(r.rotation.y) / Math.PI * 32767));
      npcV.setUint8(b + 10, clamp(Math.round((n.walkSpeed || 0) * 40), 0, 255));
      npcV.setUint8(b + 11, (r.visible ? 1 : 0) | (n.sit ? 2 : 0));
    }
    return m;
  }
  const tOf = i => head[slot(i) * HF + H_RT];
  const span = () => (count < 2 ? [0, 0] : [tOf(0), tOf(count - 1)]);

  // ------------------------------------------------------------ the state of the world at a time: the two samples either side
  const at = { a: 0, b: 0, f: 0 };
  function find(t) {
    let lo = 0, hi = count - 1;
    if (t <= tOf(0)) { at.a = at.b = slot(0); at.f = 0; return at; }
    if (t >= tOf(hi)) { at.a = at.b = slot(hi); at.f = 0; return at; }
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tOf(m) <= t) lo = m; else hi = m; }
    const ta_ = tOf(lo), tb_ = tOf(hi);
    at.a = slot(lo); at.b = slot(hi); at.f = tb_ > ta_ ? (t - ta_) / (tb_ - ta_) : 0;
    return at;
  }
  const hv = (k, f) => head[at.a * HF + k] + (head[at.b * HF + k] - head[at.a * HF + k]) * f;
  function hvec(k, out) { return out.set(hv(k, at.f), hv(k + 1, at.f), hv(k + 2, at.f)); }
  function hquat(k, out) {
    const A = at.a * HF + k, B = at.b * HF + k;
    tq2.set(head[B], head[B + 1], head[B + 2], head[B + 3]);
    return out.set(head[A], head[A + 1], head[A + 2], head[A + 3]).slerp(tq2, at.f);
  }
  // the subject: where your figure (or your car, or the helicopter you fly) is at time t, and which way it faces
  const subj = { pos: new V(), h: 0 };
  function subjectAt(t, out = subj) {
    find(t);
    const mode = MODES[head[at.a * HF + H_MODE]] || 'foot';
    const k = mode === 'car' && carRef[at.a] ? H_K : mode === 'heli' && head[at.a * HF + H_HEVIS] ? H_HE : H_P, kq = k === H_K ? H_KQ : k === H_HE ? H_HEQ : H_PQ;
    hvec(k, out.pos);
    hquat(kq, tq);
    tv.set(0, 0, 1).applyQuaternion(tq); // (a figure's forward is its +z: people.js)
    out.h = Math.atan2(tv.x, -tv.z); // (a heading on the map: from north, clockwise; as player.h)
    out.mode = mode;
    return out;
  }

  // ------------------------------------------------------------ what the replay writes, kept so it can be put back
  const saved = { crowd: null, cars: null, npcs: null, root: null, car: null, heli: null, uTime: 0, clock: null, trim: null, camNear: 0 };
  const CF = ['x', 'y', 'z', 'h', 'v', 'av', 'moving', 'mode', 'rx', 'ry', 'rz', 'gx', 'gy', 'line'];
  function save() {
    const cw = g.crowd;
    saved.crowd = cw && cw.P ? cw.P.map(p => CF.map(f => p[f])) : null;
    const T = g.cars;
    saved.tick = 0;
    saved.cars = T && T.C ? T.C.map(c => { if (c.m4At > saved.tick) saved.tick = c.m4At; return { m4: c.m4 ? c.m4.clone() : null, m4At: c.m4At, brk: c.brk, sg: c.sg, park: c.park }; }) : null;
    saved.npcs = (g.npcs || []).map(n => (n.rig && n.rig.root ? { p: n.rig.root.position.clone(), r: n.rig.root.rotation.y, v: n.rig.root.visible } : null));
    const root = g.player.rig && g.player.rig.root;
    saved.root = root ? { o: root, parent: root.parent, p: root.position.clone(), q: root.quaternion.clone(), v: root.visible } : null;
    if (root && root.parent && root.parent !== g.world) g.world.attach(root); // (seated in your car the figure is the car's: in the replay it is the world's)
    const cars = new Set(carRef.filter(Boolean));
    if (g.myCar) cars.add(g.myCar.C);
    saved.car = [...cars].map(C => ({ C, p: C.group.position.clone(), q: C.group.quaternion.clone(), v: C.group.visible }));
    const hg = g.heli && g.heli.group;
    saved.heli = hg ? { p: hg.position.clone(), q: hg.quaternion.clone(), v: hg.visible } : null;
    saved.uTime = g.U.uTime.value;
    saved.clock = { y: g.clock.y, m: g.clock.m, d: g.clock.d, min: g.clock.min, set: false };
    saved.fov = g.camera.fov;
  }
  function restore() {
    const cw = g.crowd;
    if (cw && cw.P && saved.crowd) cw.P.forEach((p, i) => { const s = saved.crowd[i]; if (s) CF.forEach((f, k) => { p[f] = s[k]; }); });
    const T = g.cars;
    if (T && T.C && saved.cars) T.C.forEach((c, i) => { const s = saved.cars[i]; if (!s) return; if (s.m4) (c.m4 || (c.m4 = new THREE.Matrix4())).copy(s.m4); c.m4At = s.m4At; c.brk = s.brk; c.sg = s.sg; c.park = s.park; });
    (g.npcs || []).forEach((n, i) => { const s = saved.npcs[i]; if (s && n.rig && n.rig.root) { n.rig.root.position.copy(s.p); n.rig.root.rotation.y = s.r; n.rig.root.visible = s.v; } });
    const r = saved.root;
    if (r) { if (r.parent && r.o.parent !== r.parent) r.parent.add(r.o); r.o.position.copy(r.p); r.o.quaternion.copy(r.q); r.o.visible = r.v; }
    for (const s of saved.car || []) { s.C.group.position.copy(s.p); s.C.group.quaternion.copy(s.q); s.C.group.visible = s.v; }
    const hg = g.heli && g.heli.group;
    if (hg && saved.heli) { hg.position.copy(saved.heli.p); hg.quaternion.copy(saved.heli.q); hg.visible = saved.heli.v; }
    g.U.uTime.value = saved.uTime;
    if (saved.clock && saved.clock.set) g.setClock(saved.clock.y, saved.clock.m, saved.clock.d, saved.clock.min);
    if (T && T.review) T.review();
    const cd = cw && cw.R;
    if (cd && cd.still) cd.still();
  }

  // ------------------------------------------------------------ the world written at time t, dt of the film's own time since the last frame
  const shownP = new Uint8Array(4096), shownC = new Uint8Array(4096), mixP = new Map();
  function apply(t, dt) {
    const t0 = performance.now();
    find(t);
    const A = at.a, B = at.b, f = at.f;
    g.U.uTime.value = hv(H_CT, f);
    // the hour: only where it moved (a perch's time-lapse), and then once a quarter of a second
    const min = hv(H_MIN, f);
    if (Math.abs(min - g.clock.min) > 1.5 && Math.abs(min - g.clock.min) < 1380 && performance.now() - (apply.clockAt || 0) > 250) { apply.clockAt = performance.now(); saved.clock.set = true; g.setClock(g.clock.y, g.clock.m, g.clock.d, min); }
    // you
    const root = g.player.rig && g.player.rig.root;
    if (root) {
      hvec(H_P, root.position); hquat(H_PQ, root.quaternion);
      root.visible = head[A * HF + H_PVIS] > 0.5;
      const how = HOWS[head[A * HF + H_HOW]] || 'ground';
      if (g.player.rig.animate) g.player.rig.animate(dt, hv(H_PSP, f), how, g.U.uTime.value);
    }
    // your car as it stood, and the helicopter
    const car = carRef[A];
    for (const s of saved.car || []) if (s.C !== car) { s.C.group.visible = s.v && !car; }
    if (car) {
      hvec(H_K, car.group.position); hquat(H_KQ, car.group.quaternion); car.group.visible = head[A * HF + H_KVIS] > 0.5;
      tv.set(0, 0, 1).applyQuaternion(car.group.quaternion);
      if (car.animate) car.animate(dt, { v: hv(H_KV, f), h: Math.atan2(tv.x, -tv.z), steer: hv(H_KST, f), brake: head[A * HF + H_KBR] > 0.5, night: g.U.uNight ? g.U.uNight.value : 0, on: true });
    }
    const hg = g.heli && g.heli.group;
    if (hg) { hg.visible = head[A * HF + H_HEVIS] > 0.5; if (hg.visible) { hvec(H_HE, hg.position); hquat(H_HEQ, hg.quaternion); } }
    // the crowd: the two samples' lists merged by index, each person where the mix puts them
    const cw = g.crowd, cxA = head[A * HF + H_CX], cyA = head[A * HF + H_CY], cxB = head[B * HF + H_CX], cyB = head[B * HF + H_CY];
    if (cw && cw.P && cw.R) {
      const P = cw.P, R = cw.R, nA = head[A * HF + H_NP], nB = head[B * HF + H_NP];
      shownP.fill(0, 0, P.length);
      mixP.clear();
      for (let j = 0; j < nB; j++) mixP.set(crowdV.getUint16((B * CC + j) * EB), j);
      const put = (i, x, y, z, h, v, fl) => {
        const p = P[i]; if (!p) return;
        p.x = x; p.y = y; p.z = z; p.h = h; p.av = p.v = v; p.moving = !!(fl & 1); p.mode = fl & 2 ? 'sit' : 'ground';
        shownP[i] = 1;
      };
      for (let j = 0; j < nA; j++) {
        const b = (A * CC + j) * EB, i = crowdV.getUint16(b), jb = mixP.get(i);
        let x = cxA + crowdV.getInt16(b + 2) / 100, y = cyA + crowdV.getInt16(b + 4) / 100, z = crowdV.getInt16(b + 6) / 100, h = crowdV.getInt16(b + 8) / 32767 * Math.PI;
        const v = crowdV.getUint8(b + 10) / 40, fl = crowdV.getUint8(b + 11);
        if (jb != null && f > 0) {
          const c = (B * CC + jb) * EB, xb = cxB + crowdV.getInt16(c + 2) / 100, yb = cyB + crowdV.getInt16(c + 4) / 100;
          if (Math.abs(xb - x) + Math.abs(yb - y) < 3) { x += (xb - x) * f; y += (yb - y) * f; z += (crowdV.getInt16(c + 6) / 100 - z) * f; h += wrap(crowdV.getInt16(c + 8) / 32767 * Math.PI - h) * f; } // (one put somewhere else between the two: not slid there)
        }
        if (jb != null) mixP.delete(i); // (in both: placed here, not again from the later sample alone)
        put(i, x, y, z, h, v, fl);
      }
      for (const [i, jb] of mixP) { const c = (B * CC + jb) * EB; put(i, cxB + crowdV.getInt16(c + 2) / 100, cyB + crowdV.getInt16(c + 4) / 100, crowdV.getInt16(c + 6) / 100, crowdV.getInt16(c + 8) / 32767 * Math.PI, crowdV.getUint8(c + 10) / 40, crowdV.getUint8(c + 11)); }
      R.begin(dt, cxA, cyA, g.U.uTime.value, cw.active);
      for (let i = 0; i < P.length; i++) { if (shownP[i]) R.place(i, P[i], P[i].moving); else R.hide(i); }
      R.end();
    }
    // the traffic: each car's matrix as the update would have left it, then drawn by review() for the camera as it is
    const T = g.cars;
    if (T && T.C && T.review && saved.cars) {
      const C = T.C, nA = head[A * HF + H_NC], nB = head[B * HF + H_NC], tick = saved.tick;
      shownC.fill(0, 0, C.length);
      mixP.clear();
      for (let j = 0; j < nB; j++) mixP.set(carV.getUint16((B * CA + j) * EB), j);
      for (let j = 0; j < nA; j++) {
        const b = (A * CA + j) * EB, i = carV.getUint16(b), c = C[i], jb = mixP.get(i);
        if (!c) continue;
        let x = cxA + carV.getInt16(b + 2) / 100, y = cyA + carV.getInt16(b + 4) / 100, z = carV.getInt16(b + 6) / 100, h = carV.getInt16(b + 8) / 32767 * Math.PI;
        if (jb != null && f > 0) {
          const q = (B * CA + jb) * EB, xb = cxB + carV.getInt16(q + 2) / 100, yb = cyB + carV.getInt16(q + 4) / 100;
          if (Math.abs(xb - x) + Math.abs(yb - y) < 6) { x += (xb - x) * f; y += (yb - y) * f; z += (carV.getInt16(q + 6) / 100 - z) * f; h += wrap(carV.getInt16(q + 8) / 32767 * Math.PI - h) * f; }
        }
        tq.setFromAxisAngle(up, Math.PI - h);
        (c.m4 || (c.m4 = new THREE.Matrix4())).compose(g.W(x, y, z), tq, one);
        c.m4At = tick; c.brk = carV.getUint8(b + 10); c.park = null; c.sg = carV.getUint8(b + 11) - 2;
        shownC[i] = 1;
      }
      for (let i = 0; i < C.length; i++) if (!shownC[i]) C[i].m4At = -1;
      T.review();
    }
    // the street's own people
    const N = g.npcs;
    if (N && N.length) {
      const nA = head[A * HF + H_NN];
      for (let j = 0; j < nA; j++) {
        const b = (A * CN + j) * EB, n = N[npcV.getUint16(b)];
        if (!n || !n.rig || !n.rig.root) continue;
        const r = n.rig.root, fl = npcV.getUint8(b + 11), v = npcV.getUint8(b + 10) / 40;
        r.position.set(cxA + npcV.getInt16(b + 2) / 100, npcV.getInt16(b + 6) / 100, -(cyA + npcV.getInt16(b + 4) / 100));
        r.rotation.y = npcV.getInt16(b + 8) / 32767 * Math.PI; r.visible = !!(fl & 1);
        if (n.rig.animate && dt > 0) n.rig.animate(dt, v, fl & 2 ? 'sit' : 'ground', g.U.uTime.value);
      }
    }
    const ms = performance.now() - t0;
    stat.frames++; stat.playMs += ms; if (ms > stat.playMax) stat.playMax = ms;
  }

  // ------------------------------------------------------------ the director: the cameras, the cuts, the keys
  const CAMS = ['game', 'free', 'orbit', 'long', 'dolly', 'drone', 'keys'];
  const cut = { list: [], keys: [] }; // cuts: { t, cam, speed, anchor }, in time order; keys: { t, pos, q, fov }
  const free = { pos: new V(), yaw: 0, pitch: -0.1, fov: 50, ready: false };
  const look = new V(), camTo = new V(), camQ = new Q(), headAt = new V();
  const R = { on: false, t: 0, play: true, cam: 'game', speed: 1, inT: 0, outT: 0, fstop: 0, bars: true, grade: true, exporting: null };
  const FSTOPS = [0, 1.4, 2.8, 5.6, 11]; // 0: no depth of field
  function shotAt(t) {
    let s = null;
    for (const c of cut.list) { if (c.t <= t + 1e-4) s = c; else break; }
    return s || { t: span()[0], cam: R.cam0 || 'game', speed: 1, first: true };
  }
  function addCut(cam, speed) {
    const t = R.t, here = cut.list.find(c => Math.abs(c.t - t) <= 0.25);
    if (here) { if (cam) { here.cam = cam; here.anchor = null; here.side = 0; } if (speed) here.speed = speed; marks(); return; } // (a cut already here: the camera or the pace changed on it)
    const prev = shotAt(t);
    cut.list.push({ t, cam: cam || prev.cam, speed: speed || prev.speed || 1 });
    cut.list.sort((a, b) => a.t - b.t);
    if (!cut.list.some(c => c.t <= span()[0] + 0.3) && cut.list[0].t > span()[0] + 0.3) R.cam0 = R.cam0 || 'game';
    marks();
  }
  // a camera's place cleared of walls: from the subject's head towards `want`, pulled in to the first wall less a metre
  function clearFrom(from, want, out) {
    let k = 1;
    try { k = g.nav.clearFraction(from, want); } catch (e) { k = 1; }
    if (k >= 0.999) return out.copy(want);
    const d = from.distanceTo(want), f = Math.max(0, (k * d - 1) / Math.max(1e-3, d));
    return out.copy(from).lerp(want, f);
  }
  // the subject smoothed over a second either side: a shot that follows it does not shake with each step
  const sm = new V(), smT = new V();
  function smoothed(t, out) {
    out.set(0, 0, 0); let n = 0;
    for (let k = -4; k <= 4; k++) { subjectAt(t + k * 0.12, subjS); out.add(subjS.pos); n++; }
    return out.multiplyScalar(1 / n);
  }
  const subjS = { pos: new V(), h: 0 };
  // how much of the line from a to b (world) passes through the street's trees' crowns, each a cylinder from where its
  // leaves begin to its top (trees.js trunks, crowns): nav.clearFraction holds the buildings, not the trees, and the
  // drone over a street of zelkovas saw their leaves and not you
  let treeList = null;
  function treeHits(a, b) {
    if (!treeList) {
      const T = g.Wd && g.Wd.trees, TR = T && T.trunks ? T.trunks() : [], CW = T && T.crowns ? T.crowns() : [];
      treeList = [];
      for (let i = 0, j = 0; i < TR.length; i += 4, j += 3) if (CW.length > j + 2) treeList.push([TR[i], TR[i + 1], TR[i + 2] + CW[j], TR[i + 2] + CW[j + 2], CW[j + 1]]);
    }
    let hits = 0;
    const ax = a.x, ay = -a.z, az = a.y, bx = b.x, by = -b.z, bz = b.y, x0 = Math.min(ax, bx) - 12, x1 = Math.max(ax, bx) + 12, y0 = Math.min(ay, by) - 12, y1 = Math.max(ay, by) + 12;
    for (const [x, y, zb, zt, r] of treeList) {
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      for (let k = 1; k < 24; k++) { // (not the last few steps: a figure under a tree is seen through its own leaves or not at all)
        const t = k / 24;
        if (t > 0.94) break;
        const px = ax + (bx - ax) * t, py = ay + (by - ay) * t, pz = az + (bz - az) * t;
        if (pz > zb && pz < zt && (px - x) * (px - x) + (py - y) * (py - y) < r * r) { hits++; break; }
      }
    }
    return hits;
  }
  function anchorOf(c, kind) { // a shot's fixed place, chosen once at its cut from the subject then, for the long lens and the drone
    if (c.anchor && c.anchor.kind === kind) return c.anchor;
    const s = subjectAt(c.t, { pos: new V(), h: 0 }), hd = s.pos.clone().add(new V(0, 1.5, 0));
    const fx = Math.sin(s.h), fz = -Math.cos(s.h);
    // the candidates, best first: the long lens 55 to 90 m off ahead of the subject and to a side, at the height of a first
    // floor; the drone behind and up, 22 to 34 m over the street and 24 to 32 m back. Taken: the first clear of the
    // buildings and the trees, else the one that sees most
    const cand = kind === 'long'
      ? [[0.45, 70, 7], [-0.45, 70, 7], [0.8, 60, 9], [-0.8, 60, 9], [0.2, 90, 12], [-0.2, 90, 12], [1.3, 55, 6], [-1.3, 55, 6]]
      : [[Math.PI, 32, 22], [Math.PI - 0.6, 32, 22], [Math.PI + 0.6, 32, 22], [Math.PI, 24, 34], [Math.PI - 1.2, 28, 26], [Math.PI + 1.2, 28, 26], [Math.PI / 2, 26, 30], [-Math.PI / 2, 26, 30]];
    let best = null;
    for (const [bear, dist, hgt] of cand) {
      const a = s.h + bear, want = new V(s.pos.x + Math.sin(a) * dist, s.pos.y + hgt, s.pos.z - Math.cos(a) * dist);
      const got = clearFrom(hd, want, new V()), seen = got.distanceTo(hd) / dist, leaves = treeHits(got, hd), score = seen - 0.5 * leaves;
      if (!best || score > best.score) best = { kind, pos: got, score, leaves };
      if (seen > 0.95 && !leaves) break;
    }
    if (kind === 'drone') { const dx = hd.x - best.pos.x, dz = hd.z - best.pos.z, l = Math.hypot(dx, dz) || 1; best.drift = new V(dx / l, 0.04, dz / l).multiplyScalar(1.6); } // (drifting in towards you)
    c.anchor = best;
    return best;
  }
  // the camera at time t: its place, where it looks and its field of view, into the camera
  // the frame being filmed: a vertical film's, else the screen's. A shot is framed for it: in a tall frame its lead ahead of
  // you is shorter and its field of view wider, part way to the same width of street (a dolly's 38 degrees left you out of
  // a phone's frame, 18 degrees across)
  const aspect = () => (R.exporting && R.exporting.fmt === 'v' ? 9 / 16 : g.camera.aspect || 16 / 9);
  const fit = f => { const a = aspect(); if (a >= 16 / 9) return f; const h = 2 * Math.atan(Math.tan(f * Math.PI / 360) * 16 / 9), v = 2 * Math.atan(Math.tan(h / 2) / a) * 180 / Math.PI; return Math.min(64, f + (v - f) * 0.35); };
  function direct(t, dt) {
    const shot = shotAt(t), cam = shot.cam, C = g.camera, lead = Math.min(1, aspect() / (16 / 9));
    subjectAt(t);
    headAt.copy(subj.pos).add(tv.set(0, subj.mode === 'car' ? 1.0 : subj.mode === 'heli' ? 1.5 : 1.45, 0));
    let fov = 50;
    if (cam === 'game' || (cam === 'keys' && cut.keys.length < 2)) {
      find(t); hvec(H_C, C.position); hquat(H_CQ, C.quaternion); fov = hv(H_FOV, at.f);
      look.copy(headAt);
    } else if (cam === 'free') {
      if (!free.ready) freeFrom(C);
      freeStep(dt);
      C.position.copy(free.pos);
      C.quaternion.setFromEuler(eul.set(free.pitch, free.yaw, 0, 'YXZ'));
      fov = free.fov;
      look.copy(free.pos).add(tv.set(0, 0, -1).applyQuaternion(C.quaternion).multiplyScalar(20));
    } else if (cam === 'keys') {
      keysAt(t, C);
      fov = C.fov;
      look.copy(headAt);
    } else {
      smoothed(t, sm); sm.y += subj.mode === 'car' ? 1.0 : 1.45;
      if (cam === 'orbit') {
        const a = subj.h + Math.PI * 0.75 + (t - shot.t) * (2 * Math.PI / 28), d = subj.mode === 'car' ? 9 : 6.5;
        clearFrom(sm, camTo.set(sm.x + Math.sin(a) * d, sm.y + 1.1, sm.z - Math.cos(a) * d), C.position);
        look.copy(sm); fov = fit(42);
      } else if (cam === 'long') {
        const A = anchorOf(shot, 'long');
        C.position.copy(A.pos); look.copy(sm);
        fov = clamp(2 * Math.atan(3.2 / Math.max(10, A.pos.distanceTo(sm))) / (Math.PI / 180), 4, 18); // (a figure some 3 m of the frame's height)
      } else if (cam === 'dolly') { // the rail beside the way it walks: 4.5 m off to the side, a little behind, at the height of a hip
        smoothed(t - 0.5, smT);
        const hx = sm.x - smT.x, hz = sm.z - smT.z, hl = Math.hypot(hx, hz);
        const fx = hl > 0.05 ? hx / hl : Math.sin(subj.h), fz = hl > 0.05 ? hz / hl : -Math.cos(subj.h);
        const side = shot.side || (shot.side = dollySide(sm, fx, fz));
        clearFrom(sm, camTo.set(sm.x - fz * 4.5 * side - fx * 1.2, sm.y - 0.45, sm.z + fx * 4.5 * side - fz * 1.2), C.position);
        look.copy(sm).add(tv.set(fx * 1.4 * lead, -0.15, fz * 1.4 * lead)); fov = fit(38);
      } else if (cam === 'drone') {
        const A = anchorOf(shot, 'drone');
        C.position.copy(A.pos).addScaledVector(A.drift, t - shot.t);
        look.copy(sm); fov = fit(52);
      }
      C.up.set(0, 1, 0);
      C.lookAt(look);
    }
    // never under the ground
    const gz = g.nav.eyeGround ? g.nav.eyeGround(C.position.x, -C.position.z, C.position.y) : null; // (an eye's ground, nav.js: not the deck over it)
    if (gz != null && C.position.y < gz + 0.35) C.position.y = gz + 0.35;
    if (Math.abs(C.fov - fov) > 1e-3) { C.fov = fov; C.updateProjectionMatrix(); }
    focus.copy(cam === 'free' ? look : headAt);
    g.Wd.fitShadow(headAt, clamp(C.position.distanceTo(headAt) * 1.6, 150, 1200));
  }
  function dollySide(at_, fx, fz) {
    const a = at_.clone(), s = [1, -1].map(sd => clearFrom(a, new V(at_.x - fz * 4.5 * sd, at_.y - 0.45, at_.z + fx * 4.5 * sd), new V()).distanceTo(a));
    return s[0] >= s[1] - 0.2 ? 1 : -1;
  }
  const focus = new V(), eul = new THREE.Euler();
  function freeFrom(C) {
    free.pos.copy(C.position);
    const e = new THREE.Euler().setFromQuaternion(C.quaternion, 'YXZ');
    free.yaw = e.y; free.pitch = e.x; free.fov = C.fov; free.ready = true;
  }
  function freeStep(dt) {
    const k = g.k, f = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0) + (g.joy ? g.joy.y : 0),
      sd = (k('KeyD') ? 1 : 0) - (k('KeyA') ? 1 : 0) + (g.joy ? g.joy.x : 0), u = (k('KeyE') ? 1 : 0) - (k('KeyQ') || k('KeyC') ? 1 : 0);
    const sp = (k('ShiftLeft') || k('ShiftRight') ? 18 : 6) * Math.max(0.016, dt || 0.016);
    free.pos.x += (-Math.sin(free.yaw) * f + Math.cos(free.yaw) * sd) * sp;
    free.pos.z += (-Math.cos(free.yaw) * f - Math.sin(free.yaw) * sd) * sp;
    free.pos.y += u * sp;
  }
  function keysAt(t, C) {
    const K = cut.keys;
    let i = 0;
    while (i < K.length - 2 && K[i + 1].t <= t) i++;
    const a = K[i], b = K[i + 1], u = clamp((t - a.t) / Math.max(1e-3, b.t - a.t), 0, 1), e = u * u * (3 - 2 * u);
    const p0 = K[Math.max(0, i - 1)].pos, p3 = K[Math.min(K.length - 1, i + 2)].pos;
    // Catmull-Rom through the keys' places, the turn eased between two keys
    const cr = (q0, q1, q2, q3, s) => 0.5 * ((2 * q1) + (-q0 + q2) * s + (2 * q0 - 5 * q1 + 4 * q2 - q3) * s * s + (-q0 + 3 * q1 - 3 * q2 + q3) * s * s * s);
    C.position.set(cr(p0.x, a.pos.x, b.pos.x, p3.x, u), cr(p0.y, a.pos.y, b.pos.y, p3.y, u), cr(p0.z, a.pos.z, b.pos.z, p3.z, u));
    C.quaternion.copy(a.q).slerp(b.q, e);
    C.fov = a.fov + (b.fov - a.fov) * e;
  }
  function addKey() {
    const C = g.camera;
    cut.keys = cut.keys.filter(k => Math.abs(k.t - R.t) > 0.2);
    cut.keys.push({ t: R.t, pos: C.position.clone(), q: C.quaternion.clone(), fov: C.fov });
    cut.keys.sort((a, b) => a.t - b.t);
    marks();
    g.H.toast(OEI18n.t('replay.key_added', { n: cut.keys.length }));
  }

  // ------------------------------------------------------------ the panel
  let el = null, ui = {};
  const camName = c => OEI18n.t(`dyn.replay.cam.${c}`);
  function build() {
    if (el) return;
    el = document.createElement('div');
    el.className = 'g-replay'; el.id = 'g-replay'; el.hidden = true;
    el.setAttribute('role', 'group');
    el.innerHTML = `<div class="rp-bars" aria-hidden="true"></div>
      <div class="rp-top"><button type="button" class="rp-btn" data-do="done"></button><span class="rp-title"><b class="rp-eyebrow"></b><span class="rp-clock num"></span></span><button type="button" class="rp-btn rp-out" data-do="export"></button></div>
      <div class="rp-panel">
        <div class="rp-line"><button type="button" class="rp-play" data-do="play" aria-pressed="true"><i aria-hidden="true"></i></button><div class="rp-track" role="slider" tabindex="0"><div class="rp-in"></div><div class="rp-marks"></div><div class="rp-head"></div></div><span class="rp-t num"></span></div>
        <div class="rp-row rp-cams" role="radiogroup"></div>
        <div class="rp-row rp-set">
          <span class="rp-seg rp-speeds"></span>
          <button type="button" class="rp-chip" data-do="fstop"></button>
          <button type="button" class="rp-chip" data-do="key"></button>
          <button type="button" class="rp-chip" data-do="in"></button><button type="button" class="rp-chip" data-do="outmark"></button>
          <button type="button" class="rp-chip" data-do="bars" aria-pressed="true"></button>
        </div>
        <p class="rp-note"></p>
      </div>
      <div class="rp-sheet" hidden></div>`;
    g.stage.appendChild(el);
    for (const k of ['bars', 'panel', 'track', 'in', 'marks', 'head', 't', 'cams', 'speeds', 'note', 'sheet', 'eyebrow', 'clock']) ui[k] = el.querySelector(`.rp-${k}`);
    ui.cams.innerHTML = CAMS.map((c, i) => `<button type="button" class="rp-chip" data-cam="${c}" role="radio" aria-checked="false"><span data-l></span>${g.touch ? '' : `<kbd>${i + 1}</kbd>`}</button>`).join('') + '<button type="button" class="rp-chip rp-clear" data-do="clear"></button>';
    // (the controls fade while it plays and nobody touches anything; a move, a key or a touch brings them back)
    for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) window.addEventListener(ev, () => { touchedAt = performance.now(); if (el && el.classList.contains('rp-idle')) el.classList.remove('rp-idle'); }, { passive: true, capture: true });
    ui.speeds.innerHTML = [0.25, 0.5, 1, 2].map(s => `<button type="button" data-speed="${s}" aria-pressed="false">${s === 0.25 ? '¼' : s === 0.5 ? '½' : s}×</button>`).join('');
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
      e.stopPropagation();
      if (b.dataset.cam) { pickCam(b.dataset.cam); return; }
      if (b.dataset.speed) { pickSpeed(+b.dataset.speed); return; }
      const d = b.dataset.do;
      if (d === 'done') close(); else if (d === 'export') sheet('choose'); else if (d === 'play') R.play = !R.play;
      else if (d === 'fstop') R.fstop = FSTOPS[(FSTOPS.indexOf(R.fstop) + 1) % FSTOPS.length];
      else if (d === 'key') addKey(); else if (d === 'in') { R.inT = Math.min(R.t, R.outT - 1); marks(); } else if (d === 'outmark') { R.outT = Math.max(R.t, R.inT + 1); marks(); }
      else if (d === 'bars') R.bars = !R.bars; else if (d === 'clear') { cut.list = []; cut.keys = []; R.cam0 = R.cam; const s = span(); R.inT = Math.max(s[0], s[1] - 15); R.outT = s[1]; marks(); }
      words();
    });
    // the track: a press or a drag puts the playhead there
    let scrub = false;
    const seek = e => { const r = ui.track.getBoundingClientRect(), s = span(); R.t = s[0] + clamp((e.clientX - r.left) / Math.max(1, r.width), 0, 1) * (s[1] - s[0]); };
    ui.track.addEventListener('pointerdown', e => { scrub = true; ui.track.setPointerCapture(e.pointerId); seek(e); e.stopPropagation(); });
    ui.track.addEventListener('pointermove', e => { if (scrub) seek(e); });
    for (const ev of ['pointerup', 'pointercancel']) ui.track.addEventListener(ev, () => { scrub = false; });
    ui.track.addEventListener('keydown', e => { if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { step(e.code === 'ArrowLeft' ? -1 : 1, e.shiftKey); e.preventDefault(); e.stopPropagation(); } });
    OEI18n.on(() => { if (el) words(); });
  }
  function words() {
    if (!el) return;
    el.setAttribute('aria-label', OEI18n.t('replay.title'));
    el.querySelector('[data-do="done"]').innerHTML = OEI18n.t('replay.done') + (g.touch ? '' : ' <kbd>Esc</kbd>');
    el.querySelector('[data-do="export"]').textContent = OEI18n.t('replay.export');
    el.querySelector('[data-do="play"]').setAttribute('aria-pressed', String(R.play));
    el.querySelector('[data-do="play"]').setAttribute('aria-label', R.play ? OEI18n.t('replay.pause') : OEI18n.t('replay.play'));
    el.querySelector('[data-do="fstop"]').textContent = R.fstop ? OEI18n.t('replay.focus_f', { f: R.fstop }) : OEI18n.t('replay.focus_off');
    el.querySelector('[data-do="key"]').innerHTML = OEI18n.t('replay.key') + (g.touch ? '' : ' <kbd>K</kbd>');
    el.querySelector('[data-do="in"]').innerHTML = OEI18n.t('replay.mark_in') + (g.touch ? '' : ' <kbd>I</kbd>');
    el.querySelector('[data-do="outmark"]').innerHTML = OEI18n.t('replay.mark_out') + (g.touch ? '' : ' <kbd>O</kbd>');
    const bars = el.querySelector('[data-do="bars"]'); bars.textContent = OEI18n.t('replay.bars'); bars.setAttribute('aria-pressed', String(R.bars));
    el.querySelector('[data-do="clear"]').textContent = OEI18n.t('replay.clear');
    ui.track.setAttribute('aria-label', OEI18n.t('replay.timeline'));
    ui.eyebrow.textContent = OEI18n.t('replay.title');
    const cam = shotAt(R.t).cam;
    for (const b of ui.cams.querySelectorAll('[data-cam]')) { b.querySelector('[data-l]').textContent = camName(b.dataset.cam); b.setAttribute('aria-checked', String(b.dataset.cam === cam)); }
    const sp = shotAt(R.t).speed || 1;
    for (const b of ui.speeds.querySelectorAll('[data-speed]')) b.setAttribute('aria-pressed', String(+b.dataset.speed === sp));
    ui.note.innerHTML = g.touch ? OEI18n.t('replay.note_touch') : OEI18n.t('replay.note');
    el.classList.toggle('rp-nobars', !R.bars);
  }
  function marks() {
    if (!el) return;
    const s = span(), w = Math.max(1e-3, s[1] - s[0]), pc = t => `${(100 * (t - s[0]) / w).toFixed(2)}%`;
    ui.in.style.left = pc(R.inT); ui.in.style.width = `${(100 * (R.outT - R.inT) / w).toFixed(2)}%`;
    ui.marks.innerHTML = cut.list.map(c => `<i class="rp-cut" style="left:${pc(c.t)}" title="${camName(c.cam)}${c.speed !== 1 ? ` · ${c.speed}×` : ''}"><b>${camName(c.cam).slice(0, 1)}</b></i>`).join('')
      + cut.keys.map(k => `<i class="rp-key" style="left:${pc(k.t)}"></i>`).join('');
  }
  function pickCam(c) {
    if (c === 'free') free.ready = false;
    if (R.t <= span()[0] + 0.3 && !cut.list.length) R.cam0 = c; else addCut(c, null);
    R.cam = c;
    words();
  }
  function pickSpeed(s) { addCut(null, s); words(); }
  function step(dir, big) { const s = span(); R.t = clamp(R.t + dir * (big ? 5 : 1), s[0], s[1]); }
  let lastWords = '', touchedAt = 0;
  const IDLE_MS = 4000;
  function tick() { // the panel's moving parts, each frame
    const s = span(), w = Math.max(1e-3, s[1] - s[0]);
    ui.head.style.left = `${(100 * (R.t - s[0]) / w).toFixed(2)}%`;
    ui.t.textContent = `−${Math.max(0, s[1] - R.t).toFixed(1)} s`;
    find(R.t);
    ui.clock.textContent = g.fmtMin(hv(H_MIN, at.f));
    el.classList.toggle('rp-idle', R.play && ui.sheet.hidden && performance.now() - touchedAt > IDLE_MS);
    const sh = shotAt(R.t), sig = `${sh.cam}|${sh.speed}|${R.play}|${R.fstop}`; // (the words again only when what they say changed)
    if (sig !== lastWords) { lastWords = sig; words(); }
    // the bars: the frame cut to 2.39:1, as a film's
    const W_ = g.canvas.clientWidth || innerWidth, H_ = g.canvas.clientHeight || innerHeight, bh = W_ / H_ > 1.3 ? Math.max(0, (H_ - W_ / 2.39) / 2) : 0; // (not in a tall frame: a phone held upright would be a strip)
    ui.bars.style.setProperty('--rp-bar', `${bh.toFixed(1)}px`);
  }

  // ------------------------------------------------------------ open, close, the frame
  let grade = null;
  function open() {
    if (R.on) return true;
    if (!allowed() || count < HZ * 2) { R.why = count < HZ * 2 ? `${count} samples` : 'not the walk'; g.H.toast(count < HZ * 2 ? OEI18n.t('replay.too_short') : OEI18n.t('replay.not_here')); return false; }
    if (g.cine.active && g.cine.label === 'crane') g.cine.skip(); // (the camera still easing back to you: it is there at once)
    R.why = g.photo.on ? 'photo' : g.closeup ? 'closeup' : g.dlg.open ? 'a talk' : g.cine.active ? `a shot (${g.cine.label})` : g.story && g.story.film ? 'a film' : '';
    if (R.why) return false;
    build();
    save();
    R.on = true; R.play = true; wallAt = 0; touchedAt = performance.now();
    const s = span();
    if (!cut.list.length && !cut.keys.length) { R.inT = Math.max(s[0], s[1] - 15); R.outT = s[1]; R.cam0 = 'game'; R.cam = 'game'; }
    R.inT = clamp(R.inT, s[0], s[1]); R.outT = clamp(R.outT || s[1], R.inT, s[1]);
    R.t = R.inT;
    free.ready = false;
    g.stage.classList.add('photo', 'replay');
    el.hidden = false;
    const lens = g.atmos && g.atmos.lens;
    if (lens) { grade = lens.trim; lens.trim = { ev: 1.0, sat: 0.9, tint: [1.035, 1.0, 0.955], skySat: 0.92, stars: 1, bloom: 1.25 }; } // (the story's look: warmer light, a softer colour, a fuller glow)
    marks(); words(); tick();
    try { performance.mark('oe:replay', { detail: { view: 'game', seconds: +(s[1] - s[0]).toFixed(1), samples: count } }); } catch (e) { /* no User Timing */ }
    return true;
  }
  function close() {
    if (!R.on) return;
    if (R.exporting) stopExport(true);
    const from = { pos: g.camera.position.clone(), look: focus.clone() };
    R.on = false;
    restore();
    if (Math.abs(g.camera.fov - saved.fov) > 1e-3) { g.camera.fov = saved.fov; g.camera.updateProjectionMatrix(); }
    const lens = g.atmos && g.atmos.lens;
    if (lens) lens.trim = grade || null;
    g.stage.classList.remove('photo', 'replay');
    if (el) { el.hidden = true; ui.sheet.hidden = true; }
    // back to the chase camera without a jump
    g.cine.play(OECine.mix(() => from, () => g.live, k => OECine.ease.smooth(k)), 0.9, { label: 'crane' });
  }
  // a frame of the replay: the playhead on by the film's time, the world written, the camera directed
  let wallAt = 0;
  function frame(dt) {
    if (!R.on) return;
    // (the film's time by the wall clock, not the game's step, which is held to 0.05 s a frame: on a device drawing fewer
    // than twenty frames a second the replay, and its film, played slower than it was lived. A slow frame is a longer step)
    const now = performance.now();
    dt = wallAt ? Math.min(0.25, Math.max(0, (now - wallAt) / 1000)) : dt; wallAt = now;
    const s = span(), shot = shotAt(R.t), sp = shot.speed || 1;
    const fdt = R.play ? dt * sp : 0;
    if (dt > 0) R.rate = fdt / dt; // (for the harness: the playhead's pace against the wall clock this frame)
    if (R.play) {
      R.t += fdt;
      if (R.exporting && R.t >= R.outT) { R.t = R.outT; finishExport(); }
      else if (R.t >= Math.min(s[1], R.outT + 0.02)) R.t = R.inT; // (round again, from the in point)
    }
    R.t = clamp(R.t, s[0], s[1]);
    apply(R.t, fdt);
    direct(R.t, dt);
    tick();
  }
  // the depth of field (atmosphere.js camFx), focused on you, from the photo mode's lens
  function fx() {
    if (!R.fstop) return null;
    const d = g.camera.position.distanceTo(focus);
    return { focus: d, aperture: g.lensBlur(g.camera.fov, d, R.fstop) };
  }

  // ------------------------------------------------------------ the film out: the canvas as it is drawn, cut to its frame, with a title card
  const MIMES = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  function mime() { if (!window.MediaRecorder) return null; for (const m of MIMES) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) { /* none */ } } return null; }
  const canFilm = () => !!mime() && !!HTMLCanvasElement.prototype.captureStream;
  // the street's sound: on a desktop only. On a phone the sound is made on the audio thread alone, and a stream taken
  // out of it is work that thread would wait on (docs/SOUND.md "Every sound on the audio thread"): a phone's film is silent
  const canSound = () => !LEAN && !!(g.A && g.A.ctx && g.A.ctx.state === 'running' && g.A.tap && g.A.tap('world'));
  function sheet(kind, data) {
    const S_ = ui.sheet;
    if (kind === 'close') { S_.hidden = true; S_.innerHTML = ''; return; }
    S_.hidden = false;
    if (kind === 'choose') {
      R.play = false;
      const len = Math.max(0, R.outT - R.inT);
      S_.innerHTML = `<b class="rp-eyebrow">${OEI18n.t('replay.export')}</b>
        <p>${OEI18n.t('replay.export_len', { s: len.toFixed(1) })}</p>
        <div class="rp-row"><button type="button" class="rp-chip" data-fmt="v">${OEI18n.t('replay.vertical')}</button><button type="button" class="rp-chip" data-fmt="h">${OEI18n.t('replay.horizontal')}</button></div>
        <p class="rp-note">${canFilm() ? (canSound() ? OEI18n.t('replay.sound_on') : OEI18n.t('replay.silent')) : OEI18n.t('replay.no_film')}</p>
        <div class="rp-row"><button type="button" class="rp-btn" data-x="close">${OEI18n.t('replay.cancel')}</button></div>`;
      S_.querySelectorAll('[data-fmt]').forEach(b => { b.disabled = !canFilm(); b.onclick = e => { e.stopPropagation(); startExport(b.dataset.fmt); }; });
    } else if (kind === 'busy') {
      S_.innerHTML = `<b class="rp-eyebrow">${OEI18n.t('replay.exporting')}</b><p class="num rp-prog"></p><div class="rp-row"><button type="button" class="rp-btn" data-x="close">${OEI18n.t('replay.cancel')}</button></div>`;
    } else if (kind === 'done') {
      const share = !!(navigator.canShare && navigator.share && (() => { try { return navigator.canShare({ files: [data.file] }); } catch (e) { return false; } })());
      S_.innerHTML = `<b class="rp-eyebrow">${OEI18n.t('replay.ready')}</b>
        <video class="rp-video" muted playsinline loop autoplay src="${data.url}"></video>
        <p class="num">${OEI18n.t('replay.ready_len', { s: data.secs.toFixed(1), mb: (data.file.size / 1048576).toFixed(1) })}${data.sound ? '' : ` · ${OEI18n.t('replay.silent_short')}`}</p>
        <div class="rp-row">${share ? `<button type="button" class="rp-btn rp-out" data-x="share">${OEI18n.t('replay.share')}</button>` : ''}<a class="rp-btn${share ? '' : ' rp-out'}" href="${data.url}" download="${data.file.name}">${OEI18n.t('replay.save')}</a><button type="button" class="rp-btn" data-x="close">${OEI18n.t('replay.back')}</button></div>`;
      const sb = S_.querySelector('[data-x="share"]');
      if (sb) sb.onclick = e => { e.stopPropagation(); navigator.share({ files: [data.file], title: OEI18n.t('replay.card.place') }).catch(() => { /* dismissed */ }); };
    }
    const cb = S_.querySelector('[data-x="close"]');
    if (cb) cb.onclick = e => { e.stopPropagation(); if (R.exporting) stopExport(true); sheet('close'); R.play = true; };
  }
  function startExport(fmt) {
    const m = mime();
    if (!m) return;
    const cw = g.canvas.width, ch = g.canvas.height, want = fmt === 'v' ? 9 / 16 : 16 / 9;
    let sw = cw, sh = ch;
    if (cw / ch > want) sw = Math.round(ch * want); else sh = Math.round(cw / want);
    const scale = Math.min(1, (fmt === 'v' ? 1920 : 1080) / (fmt === 'v' ? sh : sh));
    const ow = Math.max(2, 2 * Math.round(sw * scale / 2)), oh = Math.max(2, 2 * Math.round(sh * scale / 2));
    const comp = document.createElement('canvas'); comp.width = ow; comp.height = oh;
    const c2 = comp.getContext('2d', { alpha: false });
    const stream = comp.captureStream(30);
    let tap = null, dest = null;
    if (canSound()) {
      try { dest = g.A.ctx.createMediaStreamDestination(); tap = g.A.tap('world'); tap.connect(dest); for (const tr of dest.stream.getAudioTracks()) stream.addTrack(tr); } catch (e) { dest = tap = null; }
    }
    const chunks = [];
    let rec;
    try { rec = new MediaRecorder(stream, { mimeType: m, videoBitsPerSecond: LEAN ? 6e6 : 10e6 }); } catch (e) { g.H.toast(OEI18n.t('replay.no_film')); return; }
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    find(R.inT);
    const card = { place: OEI18n.t('replay.card.place'), hour: g.fmtMin(hv(H_MIN, at.f)), sky: skyWord(head[at.a * HF + H_RAIN]) };
    R.exporting = { rec, chunks, c2, comp, stream, fmt, sx: (cw - sw) / 2, sy: (ch - sh) / 2, sw, sh, ow, oh, t0: performance.now(), from: R.inT, len: R.outT - R.inT, card, tap, dest, mime: m, cancelled: false, bars: R.bars && fmt === 'h' };
    rec.onstop = () => done(R.exporting || rec.__x);
    rec.__x = R.exporting;
    R.t = R.inT; R.play = true;
    sheet('busy');
    el.classList.add('rp-busy');
    rec.start(500);
  }
  function skyWord(rain) { return rain > 0.35 ? OEI18n.t('replay.card.rain') : rain > 0.06 ? OEI18n.t('replay.card.drizzle') : ''; }
  // each frame drawn while the film is made, read in the same task as its render (the canvas keeps no copy of it)
  function drawn() {
    const X = R.exporting;
    if (!X || X.cancelled) return;
    const c = X.c2, w = X.ow, h = X.oh;
    c.drawImage(g.canvas, X.sx, X.sy, X.sw, X.sh, 0, 0, w, h);
    if (X.bars) { const bh = Math.max(0, (h - w / 2.39) / 2); c.fillStyle = '#000'; c.fillRect(0, 0, w, bh); c.fillRect(0, h - bh, w, bh); }
    // the title card: the place and the hour, in the story's type, over the first three seconds
    const el_ = R.t - X.from, a = clamp(Math.min((el_ - 0.25) / 0.6, (3.2 - el_) / 0.7), 0, 1);
    if (a > 0) {
      const u = Math.min(w, h) / 1080, x = Math.round((X.fmt === 'v' ? 64 : 96) * u), y = Math.round(h - (X.bars ? (h - w / 2.39) / 2 : 0) - (X.fmt === 'v' ? 300 : 110) * u);
      c.save(); c.globalAlpha = a;
      c.shadowColor = 'rgba(4, 8, 18, 0.85)'; c.shadowBlur = 14 * u;
      c.fillStyle = '#ffcf8a'; c.font = `400 ${Math.round(22 * u)}px "JetBrains Mono", ui-monospace, monospace`;
      c.letterSpacing = /^(zh|ja)/.test(OEI18n.lang || '') ? '0px' : `${(5 * u).toFixed(1)}px`;
      c.fillText(X.card.place.toUpperCase(), x, y);
      c.fillStyle = '#f4efe6'; c.font = `400 ${Math.round(64 * u)}px "Newsreader", Georgia, serif`; c.letterSpacing = '0px';
      c.fillText(X.card.hour + (X.card.sky ? ` · ${X.card.sky}` : ''), x, y + Math.round(74 * u));
      c.fillStyle = 'rgba(255, 207, 138, 0.9)'; c.fillRect(x, y + Math.round(96 * u), Math.round(56 * u * a), Math.max(1, Math.round(1.5 * u)));
      c.restore();
    }
    const p = ui.sheet.querySelector('.rp-prog');
    if (p) p.textContent = `${clamp(el_, 0, X.len).toFixed(1)} / ${X.len.toFixed(1)} s`;
  }
  function finishExport() { const X = R.exporting; if (X && X.rec.state !== 'inactive') X.rec.stop(); R.play = false; }
  function stopExport(cancel) {
    const X = R.exporting;
    if (!X) return;
    X.cancelled = !!cancel;
    if (X.rec.state !== 'inactive') X.rec.stop();
    R.exporting = null;
    if (el) el.classList.remove('rp-busy');
  }
  function done(X) {
    if (!X) return;
    if (X.tap && X.dest) { try { X.tap.disconnect(X.dest); } catch (e) { /* gone */ } }
    for (const tr of X.stream.getTracks()) tr.stop();
    R.exporting = null;
    if (el) el.classList.remove('rp-busy');
    if (X.cancelled || !X.chunks.length) return;
    const type = X.mime.split(';')[0], ext = type === 'video/mp4' ? 'mp4' : 'webm';
    const blob = new Blob(X.chunks, { type }), d = new Date();
    const name = `blue-hour-${g.cityId}-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${X.card.hour.replace(':', '')}-${X.fmt === 'v' ? 'vertical' : 'wide'}.${ext}`;
    const file = new File([blob], name, { type });
    if (R.url) URL.revokeObjectURL(R.url);
    R.url = URL.createObjectURL(blob);
    R.last = { name, size: blob.size, type, secs: X.len, sound: !!X.dest, w: X.ow, h: X.oh };
    sheet('done', { file, url: R.url, secs: X.len, sound: !!X.dest });
  }

  // ------------------------------------------------------------ the keys, the mouse
  function key(c, e) {
    if (!R.on) return false;
    if (c === 'Escape' || c === 'KeyU') { if (!ui.sheet.hidden && !R.exporting) { sheet('close'); R.play = true; } else close(); return true; }
    if (R.exporting) return true;
    if (c === 'Space') { R.play = !R.play; if (e) e.preventDefault(); }
    else if (c === 'ArrowLeft' || c === 'ArrowRight') step(c === 'ArrowLeft' ? -1 : 1, e && e.shiftKey);
    else if (/^Digit[1-7]$/.test(c)) pickCam(CAMS[+c.slice(5) - 1]);
    else if (c === 'KeyK') addKey();
    else if (c === 'KeyI') { R.inT = Math.min(R.t, R.outT - 1); marks(); }
    else if (c === 'KeyO') { R.outT = Math.max(R.t, R.inT + 1); marks(); }
    else if (c === 'KeyF') R.fstop = FSTOPS[(FSTOPS.indexOf(R.fstop) + 1) % FSTOPS.length];
    else if (c === 'Enter') sheet('choose');
    words();
    return true;
  }
  function drag(dx, dy) { // the free camera turns; any other turns to it from where the view is now
    if (!R.on) return;
    if (shotAt(R.t).cam !== 'free') { freeFrom(g.camera); pickCam('free'); }
    free.yaw -= dx * 0.005; free.pitch = clamp(free.pitch - dy * 0.004, -1.4, 1.4);
  }
  function zoom(f) { if (R.on && shotAt(R.t).cam === 'free') free.fov = clamp(free.fov * f, 8, 90); }

  // (for the harnesses: tools/replay_check.js)
  function stats() {
    const s = span();
    return { samples: count, kept: NS, seconds: +(s[1] - s[0]).toFixed(2), hz: HZ, bytes: BYTES, people: CC, cars: CA, npcs: CN, radP: RAD_P, radC: RAD_C, recAvgMs: stat.samples ? stat.ms / stat.samples : 0, recMaxMs: stat.max, recSamples: stat.samples,
      playAvgMs: stat.frames ? stat.playMs / stat.frames : 0, playMaxMs: stat.playMax, playFrames: stat.frames, lastPeople: count ? head[slot(count - 1) * HF + H_NP] : 0, lastCars: count ? head[slot(count - 1) * HF + H_NC] : 0, film: canFilm() ? mime() : null, sound: canSound(), last: R.last || null };
  }
  Object.assign(R, { open, close, rec, frame, fx, drawn, key, drag, zoom, stats, pickCam, pickSpeed, addKey, startExport, sheet, span, cuts: cut });
  return { replay: R };
};
