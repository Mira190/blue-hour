// Performing, on the walk (docs/STAGE.md): what the karaoke box (karaoke.js), a busk on the street (busk.js) and a set at
// the live house (livehouse.js) share.
//
//   - The rhythm input. Each sung note is a mark that comes along a lane to a ring; a press (E, Space, Enter, J or F on a
//     desktop, a tap anywhere on a phone) sings the nearest note not yet sung within NEAR of it, brightly within IN,
//     softly beyond. Nothing is a miss: a note let go is let go, and nothing stops the song. A press is timed by the
//     event's own stamp (event.timeStamp, the page's clock) mapped onto the song's clock, not by the frame that reads it,
//     and the lane learns a player's lean: the mean of the last presses' error, a little of it each press, up to 90 ms.
//   - The figure: a copy of the one you walk as (THREE.SkeletonUtils.clone), its bones' pose as the copy was made kept,
//     put back every frame before anything is laid over it (AGENTS.md, "A pose laid over an animation is taken off"),
//     and two-bone reaches for the hands and the feet.
//   - The things played: a steel-string guitar, a stage piano on its stand, a mic on a stand, a small amp, a case open for
//     coins, a headset mic; made here in three.js, sized as the real ones are.
//   - The dance: a few moves of eight counts each, laid over the stood pose on the song's beat (dance()).
//   - The followers: what you have, and how a night's clips bring more (book(), docs/STAGE.md "Followers").
//
//   OEPerform.lane(el)  -> { set(notes), draw(T), hit(k), clear(), notes }   (el holds .gk-ring and .gk-marks)
//   OEPerform.judge(notes, T) -> { n, k, dt } | null
//   OEPerform.figure(rigRoot, parent) -> F;  OEPerform.restore(F);  OEPerform.aim / reach
'use strict';
window.OEPerform = (function () {
  const IN = 0.16, NEAR = 0.32, LEAD = 2.4;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

  // ------------------------------------------------------------------ the rhythm input
  // the nearest note not yet sung within NEAR of T, and how brightly it is sung
  function judge(notes, T) {
    let best = null, bd = NEAR;
    for (const n of notes) { if (n.got) continue; const d = Math.abs(n.t - T); if (d < bd) { bd = d; best = n; } }
    if (!best) return null;
    return { n: best, k: bd <= IN ? 1 : 0.6, dt: +(T - best.t).toFixed(3) };
  }
  // the next note to come (seconds from T), for a harness and for the hint
  // the next few notes to come (seconds from T): a harness presses them as a person would, each on its time
  function ahead(notes, T, n = 10) { return notes.filter(q => !q.got && q.t > T - 0.05).map(q => q.t - T).sort((a, b) => a - b).slice(0, n); }
  function next(notes, T) { let b = null; for (const n of notes) if (!n.got && n.t > T - NEAR && (!b || n.t < b.t)) b = n; return b ? b.t - T : null; }
  // a lane in el: its marks coming from the right to the ring, gone a beat after it
  function lane(el) {
    const ring = el.querySelector('.gk-ring'), marks = el.querySelector('.gk-marks');
    const L = { el, ring, marks, notes: [] };
    L.set = notes => { marks.innerHTML = ''; L.notes = notes; for (const n of notes) { const d = document.createElement('i'); marks.appendChild(d); n.dot = d; } return notes; };
    L.draw = T => {
      for (const n of L.notes) {
        const x = (n.t - T) / LEAD;
        if (x > 1.05 || x < -0.25) { if (n.dot.style.display !== 'none') n.dot.style.display = 'none'; continue; }
        n.dot.style.display = ''; n.dot.style.transform = `translateX(${(x * 100).toFixed(2)}cqw)`;
        if (!n.got && x < -0.1 && !n.dot.className) n.dot.className = 'gone';
      }
    };
    L.hit = (k, n) => { if (n && n.dot) n.dot.className = k === 1 ? 'got' : 'near'; ring.classList.remove('hit', 'soft'); void ring.offsetWidth; ring.classList.add(k === 1 ? 'hit' : 'soft'); };
    L.clear = () => { marks.innerHTML = ''; L.notes = []; };
    return L;
  }
  // a press's time on the song's clock: the clock read now (the audio's own where it plays, else the frame's advanced by
  // the time since that frame), less how long ago (on the page's clock) the press was made, less the lean the player has
  // shown (a positive lean: presses come late). A frame can be 100 ms old on a slow device: the song's time at the last
  // frame is not the time of the press. The event's stamp is the moment of the press whatever the page was doing (a key's
  // and a touch's both: measured while the page was held 700 ms), so it is believed back to a second, not a quarter: a
  // press made during a hitch of half a second (a shader compiled, a model come in) was judged 300 ms late and lost
  // (MAX_AGO; the runner's phone sang 5 of 13 presses, December 2026)
  const MAX_AGO = 1.0;
  function pressAt(T, stamp, lean) {
    const ago = stamp ? clamp((performance.now() - stamp) / 1000, 0, MAX_AGO) : 0;
    return T - ago - (lean || 0);
  }
  // the song's clock now: audio (a buffer started at t0 on the context, or a tune's element), else frames
  function songNow(S, A) {
    if (S.src && S.src.length && A.ctx && A.ctx.state === 'running') return A.ctx.currentTime - S.t0;
    if (S.tune && S.tune.el && !S.tune.el.paused) return S.tune.el.currentTime;
    return S.T + (S.atMs ? (performance.now() - S.atMs) / 1000 : 0);
  }
  function learn(lean, dt) { return clamp((lean || 0) * 0.85 + dt * 0.15 * 0.6, -0.09, 0.09); } // (a little of each press's error, never more than 90 ms)

  // ------------------------------------------------------------------ the figure: a copy of yours
  const v1 = () => new THREE.Vector3();
  const BONES = ['Bip01 Pelvis', 'Bip01 Spine', 'Bip01 Spine1', 'Bip01 Spine2', 'Bip01 Neck', 'Bip01 Head', 'Bip01 R Clavicle', 'Bip01 L Clavicle', 'Bip01 R UpperArm', 'Bip01 R Forearm', 'Bip01 R Hand', 'Bip01 L UpperArm', 'Bip01 L Forearm', 'Bip01 L Hand', 'Bip01 L Thigh', 'Bip01 L Calf', 'Bip01 L Foot', 'Bip01 R Thigh', 'Bip01 R Calf', 'Bip01 R Foot'];
  function figure(src, parent) {
    if (!src || !THREE.SkeletonUtils) return null;
    try {
      const me = THREE.SkeletonUtils.clone(src);
      me.position.set(0, 0, 0); me.rotation.set(0, 0, 0); me.visible = true; me.traverse(m => { m.visible = true; if (m.isMesh) m.frustumCulled = false; });
      me.traverse(m => { if (m.children.some(c => c.userData && c.userData.canopy)) m.visible = false; }); // (an umbrella left aside)
      const holder = new THREE.Group(); holder.name = 'performer'; holder.add(me); parent.add(holder);
      const bone = n => me.getObjectByName(n.replace(/ /g, '_')) || me.getObjectByName(n);
      const B = {}; for (const n of BONES) B[n.slice(6).replace(/ /g, '')] = bone(n);
      const base = new Map(); me.traverse(b => { if (b.isBone) base.set(b, b.quaternion.clone()); });
      const p0 = B.Pelvis ? B.Pelvis.position.clone() : null;
      const fingers = { R: [], L: [] }; me.traverse(b => { if (b.isBone) { const m = /([RL])_Finger[1-4]$/.exec(b.name) || /([RL]) Finger[1-4]$/.exec(b.name); if (m) fingers[m[1]].push(b); } });
      return { holder, me, B, base, p0, fingers, src, stance: window.OEPeople && OEPeople.stance ? OEPeople.stance(me) : null, ok: !!(B.RHand && B.RForearm && B.RUpperArm && B.LHand && B.Head) };
    } catch (e) { console.warn('perform: the figure could not be copied', e); return null; }
  }
  function restore(F) { if (F.stance) F.stance.off(); for (const [b, q] of F.base) b.quaternion.copy(q); if (F.p0 && F.B.Pelvis) F.B.Pelvis.position.copy(F.p0); }
  let q1, q2, q3, a1, a2, a3; // (made on first use: three.js is not there when this script loads, index.html)
  const tmp = () => { if (!q1) { q1 = new THREE.Quaternion(); q2 = new THREE.Quaternion(); q3 = new THREE.Quaternion(); a1 = new THREE.Vector3(); a2 = new THREE.Vector3(); a3 = new THREE.Vector3(); } };
  function aim(b, child, dir) {
    if (!b || !child) return;
    tmp();
    b.updateWorldMatrix(true, true);
    b.getWorldPosition(a1); child.getWorldPosition(a2);
    const cur = a2.sub(a1).normalize();
    q1.setFromUnitVectors(cur, a3.copy(dir).normalize());
    b.parent.getWorldQuaternion(q2); b.getWorldQuaternion(q3);
    b.quaternion.copy(q2.invert().multiply(q1).multiply(q3));
    b.updateWorldMatrix(false, true);
  }
  function reach(up, fore, end, target, pole) {
    if (!up || !fore || !end) return;
    up.updateWorldMatrix(true, true);
    const S = up.getWorldPosition(v1()), E = fore.getWorldPosition(v1()), H = end.getWorldPosition(v1());
    const a = S.distanceTo(E), b = E.distanceTo(H), st = target.clone().sub(S), d = Math.max(1e-3, Math.min(st.length(), (a + b) * 0.999));
    st.normalize();
    const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
    const side = pole.clone().sub(st.clone().multiplyScalar(pole.dot(st))).normalize();
    const elbow = S.clone().addScaledVector(st, x).addScaledVector(side, h);
    aim(up, fore, elbow.clone().sub(S));
    fore.updateWorldMatrix(true, true);
    aim(fore, end, S.clone().addScaledVector(st, d).sub(fore.getWorldPosition(v1())));
  }
  // a bone turned about a world axis by an angle, over its pose
  function turn(b, axis, ang) { if (!b || !ang) return; tmp(); b.updateWorldMatrix(true, false); q1.setFromAxisAngle(axis, ang); b.getWorldQuaternion(q2); b.parent.getWorldQuaternion(q3); b.quaternion.copy(q3.invert().multiply(q1).multiply(q2)); b.updateWorldMatrix(false, true); }
  // the frame of the figure: its forward (+z of the holder), its right and up, in the world
  function frame(F) {
    const h = F.holder; h.updateWorldMatrix(true, true);
    const q = h.getWorldQuaternion(new THREE.Quaternion());
    return { fwd: new THREE.Vector3(0, 0, 1).applyQuaternion(q), right: new THREE.Vector3(-1, 0, 0).applyQuaternion(q), up: new THREE.Vector3(0, 1, 0) };
  }
  // stood: the legs under the hips, a little apart; `step` shifts the weight (-1 left .. 1 right), `dip` bends the knees
  function stand(F, fr, step = 0, dip = 0) {
    const B = F.B, { fwd, right, up } = fr;
    if (B.Pelvis && F.p0) { B.Pelvis.position.y = F.p0.y; } // (the pelvis bone's own axes vary: the dip is the holder's, below)
    for (const [th, ca, ft, s] of [[B.LThigh, B.LCalf, B.LFoot, 1], [B.RThigh, B.RCalf, B.RFoot, -1]]) {
      if (!th || !ca || !ft) continue;
      const lean = -s * 0.07 + step * 0.06;
      aim(th, ca, up.clone().negate().addScaledVector(right, lean).addScaledVector(fwd, 0.04 + dip * 0.25));
      aim(ca, ft, up.clone().negate().addScaledVector(fwd, -0.05 - dip * 0.35));
    }
  }
  // the hand closed round a point (a neck, a mic's handle): each finger's joints aimed past it
  function grip(F, side, at, fr, k = 1) {
    for (const f of F.fingers[side] || []) {
      let b = f, n = 0;
      while (b && b.children.find(c => c.isBone) && n < 3) {
        const c = b.children.find(c => c.isBone); b.updateWorldMatrix(true, false);
        const bp = b.getWorldPosition(v1()), dir = at.clone().sub(bp).lerp(fr.fwd.clone().multiplyScalar(0.02), 1 - k);
        aim(b, c, dir.addScaledVector(fr.up, -0.01 * n)); b = c; n++;
      }
    }
  }

  // ------------------------------------------------------------------ the things played
  const std = (c, r = 0.6, m = 0, more) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, more || {}));
  const M = (geo, mat, x = 0, y = 0, z = 0, p) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (p) p.add(m); return m; };
  const canvasTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t; };
  // a steel-string guitar: a dreadnought's outline (its waist at 0.24 m, its body 0.5 m long, 0.1 m deep), a spruce top in
  // a sunburst, the rosette round the hole, a rosewood bridge and fingerboard, six strings. Local: the body's middle at
  // the origin, the neck along +x, the top facing +z.
  function guitar() {
    const g = new THREE.Group(); g.name = 'guitar';
    const sh = new THREE.Shape();
    const pts = []; for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); const lower = x < 0 ? 1 : 0, w = 0.2 * (1 - 0.18 * Math.exp(-Math.pow((x + 0.05) * 3.2, 2))) * (lower ? 1.0 : 0.82); pts.push(new THREE.Vector2(x * 0.25, y * w)); }
    sh.setFromPoints(pts);
    const top = canvasTex(256, 256, (c, w, h) => {
      const r = c.createRadialGradient(w * 0.45, h / 2, 10, w * 0.5, h / 2, w * 0.55); r.addColorStop(0, '#e2b56c'); r.addColorStop(0.62, '#b9792f'); r.addColorStop(0.9, '#4a2410'); r.addColorStop(1, '#2a140a');
      c.fillStyle = r; c.fillRect(0, 0, w, h);
      c.globalAlpha = 0.08; c.strokeStyle = '#5b3410'; for (let y = 0; y < h; y += 3) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 1); c.stroke(); } // (the spruce's grain, along the body)
    });
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.095, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 24 }), [std(0xffffff, 0.32, 0, { map: top }), std(0x3a1e0f, 0.4)]);
    body.geometry.translate(0, 0, -0.095); // (the top at z = 0)
    const uv = body.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (body.geometry.attributes.position.getX(i) + 0.25) / 0.5, (body.geometry.attributes.position.getY(i) + 0.25) / 0.5);
    g.add(body);
    M(new THREE.CircleGeometry(0.043, 32), std(0x080605, 0.9), 0.05, 0, 0.0025, g);
    const ros = M(new THREE.RingGeometry(0.047, 0.056, 40), std(0x2b2016, 0.5), 0.05, 0, 0.002, g);
    M(new THREE.BoxGeometry(0.03, 0.12, 0.01), std(0x2a160c, 0.45), -0.13, 0, 0.005, g); // the bridge
    const neck = M(new THREE.BoxGeometry(0.47, 0.048, 0.022), std(0x5a3418, 0.45), 0.45, 0, 0.0, g);
    M(new THREE.BoxGeometry(0.47, 0.05, 0.006), std(0x1e120b, 0.5), 0.45, 0, 0.014, g); // the fingerboard
    M(new THREE.BoxGeometry(0.17, 0.075, 0.016), std(0x1b1009, 0.4), 0.76, 0, 0.002, g); // the head
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) if ((i < 3) === (s < 0)) M(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 8), std(0xcfcfcf, 0.25, 1), 0.72 + (i % 3) * 0.04, s * 0.05, 0.004, g).rotation.x = Math.PI / 2;
    const strM = std(0xe7e2d6, 0.2, 1);
    for (let i = 0; i < 6; i++) { const s = M(new THREE.CylinderGeometry(0.0006 + i * 0.0002, 0.0006 + i * 0.0002, 0.82, 4), strM, 0.27, -0.022 + i * 0.0088, 0.018, g); s.rotation.z = Math.PI / 2; }
    const strap = M(new THREE.TorusGeometry(0.3, 0.012, 4, 24, Math.PI * 0.9), std(0x221a14, 0.8), 0.06, 0, -0.05, g); strap.rotation.set(0, Math.PI / 2, 0); strap.visible = false;
    g.userData = { neck: new THREE.Vector3(0.52, 0, 0.02), sound: new THREE.Vector3(0.03, 0, 0.03), ros };
    return g;
  }
  // a stage piano on an X stand: 1.0 m by 0.3, its 61 keys (36 white) drawn on its key bed, its top at 0.98 m
  function keyboard() {
    const g = new THREE.Group(); g.name = 'keyboard';
    const keys = canvasTex(1024, 64, (c, w, h) => {
      c.fillStyle = '#f2efe8'; c.fillRect(0, 0, w, h);
      const kw = w / 36; c.strokeStyle = '#7a776f'; c.lineWidth = 1.5;
      for (let i = 0; i <= 36; i++) { c.beginPath(); c.moveTo(i * kw, 0); c.lineTo(i * kw, h); c.stroke(); }
      c.fillStyle = '#121214'; for (let i = 0; i < 35; i++) { const n = i % 7; if (n === 2 || n === 6) continue; c.fillRect((i + 1) * kw - kw * 0.3, 0, kw * 0.6, h * 0.62); }
    });
    const bodyM = std(0x18191c, 0.35, 0.3), panel = std(0x1f2024, 0.5);
    M(new THREE.BoxGeometry(1.02, 0.1, 0.32), bodyM, 0, 0.93, 0, g);
    M(new THREE.PlaneGeometry(0.9, 0.15).rotateX(-Math.PI / 2), std(0xffffff, 0.35, 0, { map: keys }), 0, 0.982, 0.07, g);
    M(new THREE.BoxGeometry(1.02, 0.025, 0.09), panel, 0, 0.99, -0.11, g);
    const led = M(new THREE.BoxGeometry(0.004, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0x5cff9a }), -0.45, 1.004, -0.12, g);
    const leg = std(0x101012, 0.4, 0.6);
    for (const s of [-1, 1]) { const l = M(new THREE.CylinderGeometry(0.014, 0.014, 1.12, 8), leg, 0, 0.45, 0, g); l.rotation.x = s * 0.62; }
    M(new THREE.BoxGeometry(0.75, 0.025, 0.04), leg, 0, 0.86, 0, g);
    g.userData = { keyY: 0.985, keyZ: 0.09, led };
    return g;
  }
  // a mic on its stand (a round base, a pole, the mic at a singer's mouth, 1.5 m), turned to +z
  function micStand(h = 1.5) {
    const g = new THREE.Group(); g.name = 'mic_stand';
    const m = std(0x1b1c1f, 0.35, 0.7);
    M(new THREE.CylinderGeometry(0.13, 0.14, 0.02, 24), m, 0, 0.01, 0, g);
    M(new THREE.CylinderGeometry(0.011, 0.011, h - 0.08, 8), m, 0, (h - 0.08) / 2, 0, g);
    const mic = M(new THREE.CylinderGeometry(0.02, 0.014, 0.17, 12), std(0x151517, 0.4, 0.5), 0, h - 0.04, 0.05, g); mic.rotation.x = 1.15;
    M(new THREE.SphereGeometry(0.028, 14, 10), std(0x5d6066, 0.45, 0.9), 0, h + 0.0, 0.12, g);
    g.userData = { mouth: new THREE.Vector3(0, h + 0.02, 0.2) };
    return g;
  }
  // a small battery amp, 0.34 by 0.3 by 0.22 m: its grille facing +z
  function amp() {
    const g = new THREE.Group(); g.name = 'amp';
    const c = std(0x17181b, 0.7), gr = std(0x08090a, 0.95);
    M(new THREE.BoxGeometry(0.34, 0.3, 0.22), c, 0, 0.15, 0, g);
    M(new THREE.CircleGeometry(0.1, 24), gr, 0, 0.14, 0.111, g);
    M(new THREE.BoxGeometry(0.2, 0.02, 0.06), std(0x222327, 0.4, 0.5), 0, 0.31, 0, g);
    const lamp = M(new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3b2f }), 0.13, 0.27, 0.112, g);
    g.userData = { lamp };
    return g;
  }
  // the case open on the ground for coins: a guitar's outline, its lining a deep red; coins added as they land
  function caseOpen() {
    const g = new THREE.Group(); g.name = 'busk_case';
    const sh = new THREE.Shape();
    sh.absarc(0, -0.27, 0.2, Math.PI * 0.62, Math.PI * 2.38, false); sh.absarc(0, 0.09, 0.15, -Math.PI * 0.35, Math.PI * 1.35, false);
    sh.lineTo(-0.06, 0.3); sh.lineTo(-0.07, 0.66); sh.lineTo(0.07, 0.66); sh.lineTo(0.06, 0.3); sh.closePath();
    const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 18 }), std(0x141414, 0.55));
    shell.rotation.x = -Math.PI / 2; g.add(shell);
    const lining = new THREE.Mesh(new THREE.ShapeGeometry(sh, 18), std(0x5a1820, 0.95)); lining.scale.set(0.9, 0.93, 1); lining.rotation.x = -Math.PI / 2; lining.position.y = 0.074; g.add(lining);
    // a card in the lid's pocket: your name for the night, hand-written (in the world's own words: Japanese)
    const card = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#f4efe2'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d1a24'; c.font = '700 44px "Hiragino Sans","Noto Sans JP",sans-serif'; c.textAlign = 'center'; c.fillText('ありがとう', w / 2, 62); c.font = '600 22px "Zalando Sans Expanded","Public Sans",sans-serif'; c.fillText('THANK YOU ♪', w / 2, 100); });
    const cm = M(new THREE.PlaneGeometry(0.16, 0.08).rotateX(-Math.PI / 2), std(0xffffff, 0.8, 0, { map: card }), 0, 0.078, -0.16, g); cm.rotation.y = Math.PI;
    g.userData = { coins: [], coinM: std(0xb8a26a, 0.35, 0.9), silver: std(0xc9ccd1, 0.3, 0.9) };
    return g;
  }
  // a headset mic: a thin boom from over the ear to the corner of the mouth (the live's, so both hands are free to dance)
  function headset() {
    const g = new THREE.Group(); g.name = 'headset';
    const m = std(0x2a2b2f, 0.4, 0.5);
    const boom = M(new THREE.CylinderGeometry(0.0018, 0.0018, 0.11, 6), m, 0, 0, 0, g); boom.rotation.z = Math.PI / 2; boom.position.x = -0.055;
    M(new THREE.SphereGeometry(0.006, 8, 6), std(0x0d0d0f, 0.6), -0.11, 0, 0, g);
    return g;
  }

  // ------------------------------------------------------------------ the dance: eight counts a move
  // each move: where each hand is (in the figure's frame: [right, up, forward] metres from the chest) on each count, the
  // step (-1 .. 1, the weight's side), and a turn of the body. Between counts it eases (smoothstep), so a move lands on
  // the beat and moves between beats, as a dancer's does
  const CH = 1.32; // (the chest's height over the ground, for the hands' places)
  const MOVES = {
    // step-touch with a clap on four and eight
    step: { h: [[[0.26, -0.3, 0.12], [-0.26, -0.3, 0.12]], [[0.3, -0.28, 0.14], [-0.2, -0.22, 0.2]], [[0.26, -0.3, 0.12], [-0.26, -0.3, 0.12]], [[0.03, 0.05, 0.3], [-0.03, 0.05, 0.3]]], s: [-1, -1, 1, 1], clap: [3, 7] },
    // a point up and out to the room, one hand then the other, then both overhead
    point: { h: [[[0.45, 0.45, 0.25], [-0.2, -0.25, 0.1]], [[0.45, 0.45, 0.25], [-0.2, -0.25, 0.1]], [[0.2, -0.25, 0.1], [-0.45, 0.45, 0.25]], [[0.2, -0.25, 0.1], [-0.45, 0.45, 0.25]], [[0.2, 0.62, 0.05], [-0.2, 0.62, 0.05]], [[0.3, 0.6, 0.05], [-0.1, 0.62, 0.05]], [[0.1, 0.62, 0.05], [-0.3, 0.6, 0.05]], [[0.26, -0.3, 0.12], [-0.26, -0.3, 0.12]]], s: [1, 1, -1, -1, 0, 1, -1, 0] },
    // the hands to a heart before the chest, swayed; then thrown open to the room
    heart: { h: [[[0.04, 0.02, 0.26], [-0.04, 0.02, 0.26]], [[0.04, 0.02, 0.26], [-0.04, 0.02, 0.26]], [[0.04, 0.02, 0.26], [-0.04, 0.02, 0.26]], [[0.04, 0.02, 0.26], [-0.04, 0.02, 0.26]], [[0.55, 0.18, 0.2], [-0.55, 0.18, 0.2]], [[0.55, 0.18, 0.2], [-0.55, 0.18, 0.2]], [[0.5, 0.3, 0.22], [-0.5, 0.3, 0.22]], [[0.26, -0.3, 0.12], [-0.26, -0.3, 0.12]]], s: [-1, 1, -1, 1, 0, 0, 0, 0] },
    // both arms overhead, swayed side to side as the room's sticks are
    wave: { h: [[[0.32, 0.55, 0.05], [-0.05, 0.62, 0.05]], [[0.05, 0.62, 0.05], [-0.32, 0.55, 0.05]]], s: [1, -1] },
    // a bow: the hands to the thighs, the body forward
    bow: { h: [[[0.14, -0.45, 0.12], [-0.14, -0.45, 0.12]]], s: [0], bow: 1 },
  };
  // the pose of a move at a beat (float): hands' places and the step, eased between counts
  function moveAt(id, beat) {
    const mv = MOVES[id] || MOVES.step, n = Math.max(mv.h.length, mv.s.length), c = ((beat % n) + n) % n, i = Math.floor(c), f = smooth((c - i) * 1.6 - 0.3);
    const a = mv.h[i % mv.h.length], b = mv.h[(i + 1) % mv.h.length], lerp3 = (p, q) => p.map((v, k) => v + (q[k] - v) * f);
    const s0 = mv.s[i % mv.s.length], s1 = mv.s[(i + 1) % mv.s.length];
    return { R: lerp3(a[0], b[0]), L: lerp3(a[1], b[1]), step: s0 + (s1 - s0) * f, clap: !!(mv.clap && mv.clap.includes(i) && c - i < 0.2), bow: mv.bow || 0 };
  }
  // the dance laid over the stood pose: the holder's bounce and sway, the body's turn, the hands reached to their places
  function dance(F, at, h, id, beat, energy = 1) {
    if (!F || !F.ok) return null;
    restore(F);
    const P = moveAt(id, beat), bounce = Math.pow(Math.max(0, Math.cos((beat % 1) * Math.PI * 2)), 3) * 0.035 * energy;
    F.holder.position.set(at.x, at.y - bounce * 0.6, at.z); F.holder.rotation.y = h;
    const fr = frame(F), B = F.B;
    F.holder.position.addScaledVector(fr.right, P.step * 0.09 * energy);
    F.holder.updateWorldMatrix(true, true);
    stand(F, fr, -P.step * energy, bounce * 4);
    // (from the hips, on the feet `stand` has put down: the thighs hang from B.Spine and went with it, docs/BODY.md)
    if (F.stance) { F.stance.bend(fr.fwd, -P.step * 0.06 * energy); if (P.bow) F.stance.bend(fr.right.clone().negate(), 0.55); F.holder.updateWorldMatrix(true, true); }
    turn(B.Head, fr.right, -0.06 + Math.sin(beat * Math.PI) * 0.03 * energy);
    const chest = F.holder.position.clone().addScaledVector(fr.up, CH - bounce);
    const place = p => chest.clone().addScaledVector(fr.right, p[0]).addScaledVector(fr.up, p[1]).addScaledVector(fr.fwd, p[2]);
    const R = place(P.R), L = place(P.L);
    reach(B.RUpperArm, B.RForearm, B.RHand, R, fr.up.clone().negate().addScaledVector(fr.right, 0.8).addScaledVector(fr.fwd, -0.3));
    reach(B.LUpperArm, B.LForearm, B.LHand, L, fr.up.clone().negate().addScaledVector(fr.right, -0.8).addScaledVector(fr.fwd, -0.3));
    return { R, L, clap: P.clap, step: P.step };
  }

  // ------------------------------------------------------------------ the followers (docs/STAGE.md "Followers")
  // The night's clips reach people outside (p: the clip's reach, by how it went), and those who follow tell others
  // (q: word of mouth), towards a ceiling the street can hold (CAP; a live raises it). A night's growth is
  // (p + q F / CAP) (CAP - F), Bass's diffusion, a night at a time: a slow start, a take-off, and a levelling.
  const KEY = 'bh.stage.v1', CAP = 1200, CAP_LIVE = 5000, INVITE = 300;
  let BOOK = null;
  function book() {
    if (BOOK) return BOOK;
    let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* storage blocked */ }
    BOOK = Object.assign({ v: 1, fans: 0, sets: 0, night: '', nights: 0, clips: [], live: { invited: false, played: 0, best: 0 }, screen: null, colour: '#7fd8ff', lean: 0, earned: 0, haru: 0 }, s && typeof s === 'object' && s.v === 1 ? s : {});
    return BOOK;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(BOOK)); } catch (e) { /* kept for this page */ } }
  // a night's key: the evening's date, the night running on until four in the morning
  const nightOf = c => { const t = new Date(Date.UTC(c.y, c.m - 1, c.d) + (c.min < 240 ? -864e5 : 0)); return `${t.getUTCFullYear()}-${t.getUTCMonth() + 1}-${t.getUTCDate()}`; };
  // a clip posted: its reach this night and the two after (half tonight, as the minutes go by, then a third, then the rest)
  function clip(c) { const b = book(); b.clips.push(c); while (b.clips.length > 12) b.clips.shift(); b.sets++; save(); return c; }
  // the clock moved on: on a new night the clips' further reach and the word of mouth come in at once (overnight)
  function tick(clockNow) {
    const b = book(), k = nightOf(clockNow);
    if (!b.night) { b.night = k; save(); return 0; }
    if (k === b.night) return 0;
    const day = x => { const m = /^(\d+)-(\d+)-(\d+)$/.exec(x); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : NaN; };
    if (!(day(k) > day(b.night))) { b.night = k; save(); return 0; } // (the walk set to an earlier evening: no night has passed)
    return passNight(k);
  }
  function passNight(k) {
    const b = book(), cap = b.live.played ? CAP_LIVE : CAP, before = b.fans;
    let p = 0;
    for (const c of b.clips) { c.age = (c.age || 0) + 1; if (c.age <= 2) p += c.reach * (c.age === 1 ? 0.3 : 0.2); }
    const word = 0.32 * (b.fans / cap) * (cap - b.fans);
    b.fans = Math.min(cap, Math.round(b.fans + p + word));
    b.night = k || `n${b.nights + 1}`; b.nights++;
    if (b.fans >= INVITE) b.live.invited = true;
    save();
    return b.fans - before;
  }
  // tonight's share of a clip, as the evening goes on (min: minutes since it was posted)
  function tonight(min) {
    const b = book(); let add = 0;
    for (const c of b.clips) if (!c.age) { const want = Math.round(c.reach * 0.5 * (1 - Math.exp(-(min - c.at) / 40))); if (want > (c.got || 0)) { add += want - (c.got || 0); c.got = want; } }
    if (add) { b.fans += add; if (b.fans >= INVITE) b.live.invited = true; save(); }
    return add;
  }
  return {
    IN, NEAR, LEAD, judge, next, ahead, lane, pressAt, songNow, learn,
    figure, restore, aim, reach, turn, frame, stand, grip,
    guitar, keyboard, micStand, amp, caseOpen, headset,
    MOVES, moveAt, dance,
    book, save, clip, tick, tonight, passNight, nightOf, INVITE, CAP, CAP_LIVE,
    reset: () => { BOOK = null; try { localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ } return book(); },
  };
})();
