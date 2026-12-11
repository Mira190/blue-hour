// The walk's air challenges, the parachute's part (docs/AIR.md): a jump from the helicopter or from SHIBUYA SKY's roof,
// free fall, the canopy opened, flown down with its toggles and a flare, and a landing scored on a mark the city has
// painted (the fire service's H or R on a tower's roof, pipeline/roofkit.py) or on the crossing's middle, where its
// diagonal stripes meet. Never in a story's episode: game.js makes it on the walk only.
//
// How it flies (docs/AIR.md "How it flies"):
//  - Free fall: gravity against the air's drag, k |v| v with k = g / 55² (belly to earth, terminal some 200 km/h, FAI);
//    tracking (W) turns some of the fall into way across, a turn of the body (A/D) the heading; the air mass carries you.
//  - The opening: the pilot chute, the bag, line stretch, the slider coming down as the canopy fills: about 3 s and the
//    speed of the fall taken down to the canopy's (USFS; a short opening from a roof).
//  - The canopy: a ram-air wing flown by its brake setting, the USFS Ram-Air Parachute Training Guide's table (full flight
//    about 10 m/s across and 4 down; half brakes 4.7 and 2.7; full brakes 1 and 5.2; past that a stall), its airspeed
//    lagging the setting (it surges and settles); a toggle turn (one side down) yaws it, 360 degrees in some 4.5 s at full
//    flight, and sinks it more; the wind of the weather, stronger with height, carries it all.
//  - The flare: both toggles down fast from full flight turns the speed the wing has in hand into lift (sink less by the
//    surplus airspeed) for a second or two, then it sinks as at full brakes: flared too high, you drop.
//  - The landing: on the walk's ground or a roof (nav.floorAt); soft under 2 m/s down and 4 across, else rough (a
//    parachute landing fall); scored by how far from the mark's middle the feet came down.
//
// The canopy, its lines, slider, pilot chute and the harness and container are built here in three.js (a nine-cell wing,
// its cells puffed between their ribs, the trailing edge drawn down by the brakes), only when a jump is made. The jumper
// is the player's own rig, posed each frame over its clip (arched in free fall, hands on the toggles under the canopy),
// every bone turned put back as the clip left it before the next rig.animate (AGENTS.md, "A pose laid over an animation
// is taken off before the next frame").
//
//   create(g)   g: getters for what it needs of the game (game.js gives them), the walk's air in g.data
//   returns { tick(dt), step(dt, fwd, side), camera(dt, aspect), jumpFromHeli(jump), jumpFromDeck(jump), action(), alt(),
//             key(code), jumps(), state, on, best(id) }
'use strict';
window.OEChute = (function () {
  const G = 9.81;
  const K_BELLY = G / (55 * 55);          // drag: terminal 55 m/s belly to earth
  const TRACK = 14;                        // m/s across at a full track
  const OPEN_S = 3.0, OPEN_BASE_S = 2.0;   // the opening, from the pull to a flying wing (from a roof, a short one)
  const AUTO_AGL = 140;                    // the device that opens it for you (an AAD's habit, a little higher)
  // the wing by its brakes: [setting, airspeed across m/s, sink m/s] (USFS Ram-Air Parachute Training Guide 2018, pp. 111-118)
  const POLAR = [[0, 10.0, 4.0], [0.25, 6.7, 3.55], [0.5, 4.7, 2.75], [0.75, 2.9, 3.0], [1, 1.0, 5.2]];
  const YAW = 1.4;                         // rad/s at a full toggle turn
  const SOFT_DOWN = 2.0, SOFT_ACROSS = 4.0;
  const BEST_KEY = 'bh-air-jumps';
  const PAY_FIRST = 2000, PAY_BEST = 300;
  const LINE = 5.6;                        // m: the harness to the canopy's underside
  const SPAN = 8.2, CHORD = 2.6, CELLS = 9; // a nine-cell wing of some 21 m² (230 sq ft)
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = t => t * t * (3 - 2 * t);
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  function polar(b) {
    b = clamp(b, 0, 1);
    for (let i = 1; i < POLAR.length; i++) if (b <= POLAR[i][0]) { const a = POLAR[i - 1], c = POLAR[i], u = (b - a[0]) / (c[0] - a[0]); return [a[1] + (c[1] - a[1]) * u, a[2] + (c[2] - a[2]) * u]; }
    return [POLAR[POLAR.length - 1][1], POLAR[POLAR.length - 1][2]];
  }

  function create(g) {
    const THREE = window.THREE;
    const data = g.data || {};
    const jumpsData = data.jumps || [];
    const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
    const v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), q1 = Q(), q2 = Q(), q3 = Q();
    // the state: phase '' (none), 'exit', 'fall', 'open', 'canopy', 'landed'
    const st = { phase: '', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, h: 0, t: 0, open: 0, u: 0, bl: 0, br: 0, flare: 0, bank: 0, pitch: 0,
      agl: 0, ground: 0, jump: null, landing: null, from: '', wind: { x: 0, y: 0 }, auto: false, fallT: 0, minZ: 0 };
    let kit = null, flareUntil = -9, windPin = null; // (windPin [x, y] m/s at 10 m: a harness's steady air, tools/air_play.js)
    const bests = (() => { try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {}; } catch (e) { return {}; } })();
    const keepBest = () => { try { localStorage.setItem(BEST_KEY, JSON.stringify(bests)); } catch (e) { /* (a private window) */ } };
    const best = id => (bests[id] ? bests[id].d : null);

    // ------------------------------------------------------------ the kit: the wing, its lines, slider and pilot chute; the harness and container
    // the wing's section: a thick, round-nosed airfoil (a ram-air wing's, about 16 per cent), as points round it from the
    // trailing edge over the top to the nose (the nose open, its cells' mouths) and back under it: [x along the chord 0..1, y]
    const PROFILE = (() => {
      const out = [], N = 14;
      const t = 0.16, yt = x => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4); // (NACA four-digit thickness)
      const camber = x => 0.05 * (x < 0.35 ? (2 * 0.35 * x - x * x) / (0.35 * 0.35) : ((1 - 0.7) + 2 * 0.35 * x - x * x) / (0.65 * 0.65)) * 0.9;
      for (let i = N; i >= 0; i--) { const x = 0.5 - 0.5 * Math.cos(Math.PI * i / N); out.push([x, camber(x) + yt(Math.max(x, 0.025)), 1]); }
      for (let i = 1; i <= N; i++) { const x = 0.5 - 0.5 * Math.cos(Math.PI * i / N); out.push([x, camber(x) - yt(Math.max(x, 0.025)) * 0.55, -1]); }
      return out;
    })();
    const SEG_U = CELLS * 6; // (six facets across each cell: its puff reads)
    // the colours of the cells: the night's indigo, its centre cell and the tips in the evening's amber, a cream cell either
    // side of the centre (the walk's own card's colours, an original scheme)
    const CELL_COL = ['#c9822f', '#252a52', '#252a52', '#e8dfcc', '#d98f3a', '#e8dfcc', '#252a52', '#252a52', '#c9822f'].map(c => new THREE.Color(c).convertSRGBToLinear());
    function makeKit() {
      if (kit) return kit;
      const wingGeo = new THREE.BufferGeometry();
      const n = (SEG_U + 1) * PROFILE.length;
      wingGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      wingGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const col = new Float32Array(n * 3), idx = [];
      for (let i = 0; i <= SEG_U; i++) {
        const cell = Math.min(CELLS - 1, Math.floor(i / 6 - 1e-6 * (i === SEG_U ? 1 : 0))), c = CELL_COL[Math.max(0, cell)];
        for (let j = 0; j < PROFILE.length; j++) {
          const k = i * PROFILE.length + j, under = PROFILE[j][2] < 0 ? 0.62 : 1; // (the underside in the wing's own shade)
          col[k * 3] = c.r * under; col[k * 3 + 1] = c.g * under; col[k * 3 + 2] = c.b * under;
        }
      }
      for (let i = 0; i < SEG_U; i++) for (let j = 0; j < PROFILE.length - 1; j++) {
        const a = i * PROFILE.length + j, b = a + PROFILE.length;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      wingGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      wingGeo.setIndex(idx);
      const fabric = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, side: THREE.DoubleSide });
      const wing = new THREE.Mesh(wingGeo, fabric); wing.frustumCulled = false; wing.castShadow = false;
      // the ribs' ends at the nose, dark mouths of the cells (a strip just inside the leading edge)
      const lineMat = new THREE.LineBasicMaterial({ color: 0x1b1d22, transparent: true, opacity: 0.85 });
      const LINES = 4 * 10 + 2 * 5; // (A to D rows on ten line ribs; five brake lines each side)
      const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((LINES + 8) * 6), 3));
      const lines = new THREE.LineSegments(lineGeo, lineMat); lines.frustumCulled = false;
      // the slider: a square of fabric with a grommet at each corner, come down the lines to the risers
      const slider = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.62), new THREE.MeshStandardMaterial({ color: 0x2a2f4a, roughness: 0.8, side: THREE.DoubleSide }));
      slider.rotation.x = -Math.PI / 2;
      // the pilot chute: a small dome of mesh and fabric on its bridle from the wing's top centre
      const pc = new THREE.Group();
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc9822f, roughness: 0.7, side: THREE.DoubleSide }));
      const net = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.08, 0.55, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
      net.position.y = -0.27; pc.add(dome, net);
      const bridleGeo = new THREE.BufferGeometry(); bridleGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const bridle = new THREE.Line(bridleGeo, lineMat); bridle.frustumCulled = false;
      // the deployment bag, seen for a moment as the lines pay out
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.3), new THREE.MeshStandardMaterial({ color: 0x23263a, roughness: 0.85 }));
      // the harness and container: on the back, its leg straps round the thighs, its chest strap
      const cont = new THREE.Group();
      const web = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.8 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.16), new THREE.MeshStandardMaterial({ color: 0x2a2f4a, roughness: 0.75 }));
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.12, 0.17), new THREE.MeshStandardMaterial({ color: 0xc9822f, roughness: 0.7 })); flap.position.y = 0.2;
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 12), new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.3, metalness: 0.8 })); handle.position.set(0.12, -0.24, 0.08);
      const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.02), web), strapR = strapL.clone();
      strapL.position.set(-0.13, -0.05, 0.13); strapR.position.set(0.13, -0.05, 0.13); strapL.rotation.x = strapR.rotation.x = 0.15;
      cont.add(box, flap, handle);
      const chest = new THREE.Group(); chest.add(strapL, strapR);
      const legL = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 16), web), legR = legL.clone();
      const canopy = new THREE.Group(); canopy.add(wing, slider, lines, pc, bridle, bag);
      const all = new THREE.Group(); all.name = 'parachute'; all.add(canopy); all.visible = false;
      g.world.add(all);
      kit = { all, canopy, wing, lines, slider, pc, bridle, bag, cont, chest, legL, legR, worn: null };
      return kit;
    }
    // the harness put on the jumper's bones (the container on the chest's back, the straps round the thighs), and taken off
    function wear(on) {
      const K = makeKit(), B = bones();
      if (on && B.ok && K.worn !== g.player.rig) {
        const s = 1 / (B.chest.getWorldScale(v1).y || 1);
        K.cont.scale.setScalar(s); K.chest.scale.setScalar(s); K.legL.scale.setScalar(s); K.legR.scale.setScalar(s);
        B.chest.add(K.cont); B.chest.add(K.chest);
        K.cont.position.set(0, 0.05 * s, -0.17 * s); K.chest.position.set(0, 0, 0);
        B.ul.add(K.legL); B.ur.add(K.legR);
        K.legL.position.set(0, 0.12 * s, 0); K.legR.position.set(0, 0.12 * s, 0); K.legL.rotation.x = K.legR.rotation.x = Math.PI / 2;
        K.worn = g.player.rig;
      } else if (!on && K.worn) {
        for (const o of [K.cont, K.chest, K.legL, K.legR]) if (o.parent) o.parent.remove(o);
        K.worn = null;
      }
    }
    // the wing's shape now: o 0..1 how far it has opened (from a bag of fabric to a filled wing), bl/br the brakes
    const P3 = V();
    function shapeWing(o, bl, br, t) {
      const K = kit, pos = K.wing.geometry.attributes.position.array;
      const spanNow = SPAN * (0.12 + 0.88 * ease(clamp((o - 0.35) / 0.65, 0, 1)));
      const chordNow = CHORD * (0.35 + 0.65 * ease(clamp((o - 0.2) / 0.6, 0, 1)));
      const puff = 0.3 + 0.7 * ease(clamp((o - 0.3) / 0.7, 0, 1));
      const R = 9.5; // (the arc of the wing across: its tips lower than its centre, its lines all much of a length)
      const half = spanNow / 2, arc = spanNow / R;
      let k = 0;
      for (let i = 0; i <= SEG_U; i++) {
        const u = i / SEG_U, s = u * 2 - 1, th = s * arc / 2;
        const inCell = (u * CELLS) % 1, bulge = Math.sin(Math.PI * inCell) * 0.07 * puff; // (the cell's puff between its ribs)
        const brake = s < 0 ? bl : br, side = Math.abs(s);
        const flutter = o < 1 ? Math.sin(t * 23 + i * 0.9) * 0.05 * (1 - o) : Math.sin(t * 9 + i * 0.6) * 0.004;
        for (let j = 0; j < PROFILE.length; j++) {
          const [x, y, top] = PROFILE[j];
          // the trailing edge drawn down by that side's brakes, more towards the tip
          const tail = Math.max(0, x - 0.55) / 0.45, drop = brake * tail * tail * (0.35 + 0.45 * side) * CHORD * 0.5;
          const yy = (y * puff + (top > 0 ? bulge : -bulge * 0.5)) * chordNow - drop + flutter;
          const zz = (0.4 - x) * chordNow; // (+z forward: the nose ahead of the lines' meeting)
          // across the arc: the centre at the top
          P3.set(Math.sin(th) * (R + yy), Math.cos(th) * (R + yy) - R, zz);
          if (spanNow < SPAN * 0.5) P3.x *= 1; // (a bag of fabric: narrow, and the arc with it)
          pos[k++] = P3.x; pos[k++] = P3.y + LINE; pos[k++] = P3.z;
        }
      }
      K.wing.geometry.attributes.position.needsUpdate = true;
      K.wing.geometry.computeVertexNormals();
      // the lines: from four rows (A at the nose to D at the tail) on ten ribs, to the risers at the shoulders (fronts
      // carry A and B, rears C and D); the brake lines from the tail of the outer ribs to the toggles
      const L = K.lines.geometry.attributes.position.array;
      let m = 0;
      const put = (a, b) => { L[m++] = a.x; L[m++] = a.y; L[m++] = a.z; L[m++] = b.x; L[m++] = b.y; L[m++] = b.z; };
      const riser = (left, front, out) => out.set(left ? -0.2 : 0.2, 0.55, front ? 0.06 : -0.06); // (the risers' tops over the shoulders)
      const at = (u, x, out) => {
        const s = u * 2 - 1, th = s * arc / 2, yy = (-0.04) * chordNow;
        return out.set(Math.sin(th) * (R + yy), Math.cos(th) * (R + yy) - R + LINE - 0.02, (0.4 - x) * chordNow);
      };
      const ribs = [0.5 / 9, 1.5 / 9, 2.5 / 9, 3.5 / 9, 4.25 / 9, 4.75 / 9, 5.5 / 9, 6.5 / 9, 7.5 / 9, 8.5 / 9];
      const rows = [0.05, 0.3, 0.55, 0.8];
      for (const u of ribs) for (let r = 0; r < 4; r++) { at(u, rows[r], v1); riser(u < 0.5, r < 2, v2); put(v1, v2); }
      for (let k2 = 0; k2 < 5; k2++) for (const left of [true, false]) {
        const u = left ? 0.02 + k2 * 0.09 : 0.98 - k2 * 0.09, s = u * 2 - 1, th = s * arc / 2, brake = left ? bl : br;
        const drop = brake * (0.35 + 0.45 * Math.abs(s)) * CHORD * 0.5;
        v1.set(Math.sin(th) * R, Math.cos(th) * R - R + LINE - drop, -0.6 * chordNow);
        // (the toggle: on the rear riser at the hand's height, pulled down with the brake)
        v2.set(left ? -0.24 : 0.24, 0.45 - 0.75 * brake, -0.1);
        put(v1, v2);
      }
      // the risers themselves, short webbing from the harness's shoulders
      for (const left of [true, false]) for (const front of [true, false]) { riser(left, front, v1); v2.set(left ? -0.17 : 0.17, 0.0, front ? 0.04 : -0.04); put(v1, v2); }
      K.lines.geometry.attributes.position.needsUpdate = true;
      K.lines.geometry.setDrawRange(0, m / 3);
      // the slider: high on the lines as it opens, at the risers once open
      const sy = 0.6 + (LINE - 0.4) * (1 - ease(clamp(o, 0, 1)));
      K.slider.position.set(0, sy, 0);
      K.slider.scale.setScalar(0.6 + 0.4 * (1 - o) + 0.0);
      // the pilot chute on its bridle, trailing up and back from the wing's top centre
      const top = v3.set(0, LINE + 0.15 * chordNow, 0.1 * chordNow);
      K.pc.position.set(0, top.y + 2.4, top.z - 3.6);
      const B2 = K.bridle.geometry.attributes.position.array;
      B2[0] = top.x; B2[1] = top.y; B2[2] = top.z; B2[3] = 0; B2[4] = K.pc.position.y - 0.1; B2[5] = K.pc.position.z;
      K.bridle.geometry.attributes.position.needsUpdate = true;
      K.bag.visible = o > 0.05 && o < 0.45;
      K.bag.position.set(0, top.y + 0.5, top.z - 0.6);
    }

    // ------------------------------------------------------------ the jumper's pose over the clip, taken off before the next
    const laidOn = [];
    const keep = b => { if (!b) return; for (const l of laidOn) if (l[0] === b) return; laidOn.push([b, b.quaternion.clone()]); };
    function undo() { for (let i = laidOn.length - 1; i >= 0; i--) laidOn[i][0].quaternion.copy(laidOn[i][1]); laidOn.length = 0; }
    function aim(b, child, dir) {
      b.getWorldPosition(v4); child.getWorldPosition(v5);
      v5.sub(v4).normalize();
      q1.setFromUnitVectors(v5, dir);
      b.getWorldQuaternion(q2); q1.multiply(q2);
      b.parent.getWorldQuaternion(q3).invert();
      b.quaternion.copy(q3.multiply(q1));
      b.updateMatrixWorld(true);
    }
    const limbA = V(), limbB = V(), limbC = V(), limbP = V(), limbT = V(), j3 = V();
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
      j3.copy(limbA).addScaledVector(limbT, along).addScaledVector(limbP, off);
      aim(u, l, v1.subVectors(j3, limbA).normalize());
      l.getWorldPosition(limbB);
      aim(l, e, v2.subVectors(t, limbB).normalize());
      return e.getWorldPosition(limbC).distanceTo(t);
    }
    let B0 = null;
    function bones() {
      const r = g.player.rig, J = n => (r.joint ? r.joint(n) : null);
      if (B0 && B0.rig === r) return B0;
      B0 = { rig: r, hips: J('Hips'), abd: J('Abdomen'), chest: J('Chest'), head: J('Head'),
        ul: J('UpperLeg.L'), ll: J('LowerLeg.L'), fl: J('Foot.L'), ur: J('UpperLeg.R'), lr: J('LowerLeg.R'), fr: J('Foot.R'),
        al: J('UpperArm.L'), fal: J('LowerArm.L'), wl: J('Wrist.L'), ar: J('UpperArm.R'), far: J('LowerArm.R'), wr: J('Wrist.R') };
      B0.ok = !!(B0.hips && B0.chest && B0.ul && B0.ll && B0.fl && B0.ur && B0.lr && B0.fr && B0.al && B0.fal && B0.wl && B0.ar && B0.far && B0.wr);
      return B0;
    }
    const fwdW = V(), upW = V(), rightW = V(), tgt = V(), pole = V(), hipW = V();
    // the pose: 'fall' (the arch: belly to the air, arms out and bent up, knees bent), 'canopy' (hanging in the harness,
    // hands up on the toggles, pulled down by the brakes), 'land' (knees bent under the landing)
    function pose(kind, k = 1) {
      const B = bones();
      if (!B.ok) return;
      const rr = g.player.rig.root;
      rr.updateMatrixWorld(true);
      rr.getWorldQuaternion(q1);
      fwdW.set(0, 0, 1).applyQuaternion(q1); upW.set(0, 1, 0).applyQuaternion(q1); rightW.set(-1, 0, 0).applyQuaternion(q1);
      B.hips.getWorldPosition(hipW);
      if (kind === 'fall') {
        // (the body is laid belly down by its root, below: here the arch, the limbs out in a box position)
        for (const [u, l, w, s] of [[B.al, B.fal, B.wl, 1], [B.ar, B.far, B.wr, -1]]) {
          u.getWorldPosition(v3);
          // (the hands out to the side and up towards the head, a little above the back: the sky side, -fwdW)
          tgt.copy(v3).addScaledVector(rightW, -0.45 * s).addScaledVector(upW, 0.28 * k).addScaledVector(fwdW, -0.16 * k);
          pole.copy(fwdW).multiplyScalar(-0.4).addScaledVector(rightW, -0.6 * s).addScaledVector(upW, -0.3);
          limb(u, l, w, tgt, pole);
        }
        for (const [u, l, f, s] of [[B.ul, B.ll, B.fl, 1], [B.ur, B.lr, B.fr, -1]]) {
          u.getWorldPosition(v3);
          // (the knees bent, the feet up towards the sky behind: the arch)
          tgt.copy(v3).addScaledVector(upW, -0.62).addScaledVector(fwdW, -0.34 * k).addScaledVector(rightW, -0.2 * s);
          pole.copy(fwdW).multiplyScalar(0.8).addScaledVector(upW, -0.2);
          limb(u, l, f, tgt, pole);
        }
        if (B.head) { keep(B.head); turn(B.head, rightW, 0.55 * k); } // (the head up, looking ahead and down the way it falls)
      } else if (kind === 'canopy') {
        // hands on the toggles, at the rear risers over the shoulders, down with each brake (and both together, the flare)
        for (const [u, l, w, s, b] of [[B.al, B.fal, B.wl, 1, st.bl], [B.ar, B.far, B.wr, -1, st.br]]) {
          u.getWorldPosition(v3);
          const down = clamp(b, 0, 1);
          tgt.copy(hipW).addScaledVector(upW, 1.05 - 0.95 * down).addScaledVector(rightW, -0.3 * s).addScaledVector(fwdW, 0.06 + 0.12 * down);
          pole.copy(rightW).multiplyScalar(-0.7 * s).addScaledVector(upW, -0.5).addScaledVector(fwdW, -0.2);
          limb(u, l, w, tgt, pole);
        }
        // legs hanging, a little forward and together (ready for the landing), lifted with the flare
        for (const [u, l, f, s] of [[B.ul, B.ll, B.fl, 1], [B.ur, B.lr, B.fr, -1]]) {
          u.getWorldPosition(v3);
          const lift = 0.1 + 0.15 * st.flare;
          tgt.copy(v3).addScaledVector(upW, -0.86 + lift).addScaledVector(fwdW, 0.16 + 0.2 * st.flare).addScaledVector(rightW, -0.04 * s);
          pole.copy(fwdW).addScaledVector(upW, 0.1);
          limb(u, l, f, tgt, pole);
        }
      } else if (kind === 'land') {
        for (const [u, l, f, s] of [[B.ul, B.ll, B.fl, 1], [B.ur, B.lr, B.fr, -1]]) {
          u.getWorldPosition(v3);
          tgt.copy(v3).addScaledVector(upW, -0.86 + 0.35 * k).addScaledVector(fwdW, 0.12).addScaledVector(rightW, -0.08 * s);
          pole.copy(fwdW);
          limb(u, l, f, tgt, pole);
        }
      }
    }
    function turn(b, axis, a) {
      q1.setFromAxisAngle(axis, a);
      b.getWorldQuaternion(q2); q1.multiply(q2);
      b.parent.getWorldQuaternion(q3).invert();
      b.quaternion.copy(q3.multiply(q1));
      b.updateMatrixWorld(true);
    }

    // ------------------------------------------------------------ the jumps
    const P = () => g.player;
    function windAt(z) {
      const w = windPin ? { wind: { x: windPin[0], z: -windPin[1] } } : g.weather(), up = Math.pow(clamp(z - st.ground, 10, 300) / 10, 0.2);
      const t = g.clock(), gust = 1 + 0.25 * Math.sin(t * 0.41) + 0.12 * Math.sin(t * 1.3 + 2);
      st.wind.x = (w.wind ? w.wind.x : 0) * up * gust;
      st.wind.y = (w.wind ? -w.wind.z : 0) * up * gust;
      return st.wind;
    }
    function begin(from, x, y, z, vx, vy, vz, h, jump) {
      const p = P();
      makeKit();
      g.world.attach(p.rig.root);
      p.rig.root.scale.setScalar(1); p.rig.reach = null;
      p.mode = 'chute'; p.vehicle = null; p.speed = 0; p.auto = null; p.ground = false; p.vz = 0;
      Object.assign(st, { phase: 'fall', x, y, z, vx, vy, vz, h, t: 0, open: 0, u: 0, bl: 0, br: 0, flare: 0, bank: 0, pitch: 0, jump: jump || null, landing: null, from, auto: false, fallT: 0, minZ: z });
      st.ground = g.nav.groundBelow(x, y, z);
      p.x = x; p.y = y; p.z = z; p.h = h;
      wear(true);
      kit.all.visible = false;
      g.H.toast(OEI18n.t(g.touch ? 'air.jump.go.touch' : 'air.jump.go.keys'));
      hud(true);
      if (g.A && g.A.thump) g.A.thump();
    }
    // out of the helicopter's door, with its way on
    function jumpFromHeli(jump = null) {
      const h = g.heli.st, d = g.heli.doorAt();
      if (h.z - g.nav.groundBelow(h.x, h.y, h.z) < 120) { g.H.toast(OEI18n.t('air.jump.too_low')); return false; }
      if (g.leaveHeli) g.leaveHeli();
      begin('heli', d.x, d.y, h.z + 0.4, h.vx, h.vy, Math.min(0, h.vz), h.h + Math.PI / 2, jump);
      return true;
    }
    // off SHIBUYA SKY's roof: from its edge nearest the mark, a step out and away
    function jumpFromDeck(jump) {
      const p = P(), T = jump.target.at;
      let ux = T[0] - p.x, uy = T[1] - p.y; const n = Math.hypot(ux, uy) || 1; ux /= n; uy /= n;
      let ex = p.x, ey = p.y;
      for (let s = 0; s < 80; s += 0.5) { const x = p.x + ux * s, y = p.y + uy * s; if (g.nav.groundBelow(x, y, p.z + 0.5) < p.z - 20) { ex = x; ey = y; break; } }
      begin('deck', ex, ey, p.z + 0.6, ux * 3.2, uy * 3.2, 1.2, Math.atan2(ux, uy), jump);
      return true;
    }
    function deploy(auto = false) {
      if (st.phase !== 'fall') return;
      st.phase = 'open'; st.t = 0; st.auto = auto;
      kit.all.visible = true;
      if (auto) g.H.toast(OEI18n.t('air.jump.auto'));
    }
    function land() {
      const p = P(), J = st.jump;
      const across = Math.hypot(st.vx, st.vy), down = -st.vz;
      const soft = down <= SOFT_DOWN && across <= SOFT_ACROSS;
      let d = null, on = false;
      if (J) {
        const T = J.target.at, tz = T.length > 2 ? T[2] : null;
        d = Math.hypot(st.x - T[0], st.y - T[1]);
        // (on the mark's own roof or ground: the walk's floor there, which is the drawn deck, nav.js; the data's z is its solid's top)
        const level = Math.abs(st.z - g.nav.groundBelow(T[0], T[1], Math.max(st.z, tz == null ? st.z : tz) + 1)) < 1.5;
        on = level && d <= J.r;
        if (!level) d = null; // (not on the mark's roof or its ground at all: no distance to it)
      }
      st.landing = { soft, down: +down.toFixed(2), across: +across.toFixed(2), d: d == null ? null : +d.toFixed(2), on, x: +st.x.toFixed(2), y: +st.y.toFixed(2), z: +st.z.toFixed(2), id: J ? J.id : null };
      st.phase = 'landed'; st.t = 0;
      if (g.A && g.A.thump) g.A.thump();
      let pay = 0;
      if (J && on) {
        const was = best(J.id), first = !bests[J.id];
        const score = d + (soft ? 0 : 2); // (a rough landing counts two metres more)
        if (was == null || score < was) { bests[J.id] = { d: +score.toFixed(2), soft, at: Date.now() }; keepBest(); st.landing.record = true; }
        const Pu = g.purse && g.purse();
        if (Pu) { pay = first ? PAY_FIRST : st.landing.record ? PAY_BEST : 0; if (pay) { Pu.show && Pu.show({ for: 5, which: 'cash' }); Pu.earn(pay, 'air', 'cash'); } }
      }
      st.landing.pay = pay;
      const how = OEI18n.t(soft ? 'air.land.soft' : 'air.land.rough');
      const msg = !J ? how : d == null ? OEI18n.t('air.land.off', { how }) : OEI18n.t(on ? 'air.land.on' : 'air.land.near', { how, m: d.toFixed(1), mark: OEI18n.t(`dyn.air.mark.${J.target.kind}`) });
      g.H.toast(msg + (pay ? ' ' + OEI18n.t('air.course.paid', { yen: pay.toLocaleString() }) : ''));
      hudLanded();
      p.x = st.x; p.y = st.y; p.z = st.z;
    }
    function finish() {
      const p = P();
      undo();
      wear(false);
      if (kit) kit.all.visible = false;
      p.mode = 'foot'; p.vehicle = null; p.speed = 0; p.ground = true; p.vz = 0;
      p.x = st.x; p.y = st.y; p.z = st.z; p.h = st.h;
      p.rig.root.position.copy(g.W(p.x, p.y, p.z)); p.rig.root.rotation.set(0, Math.PI - p.h, 0);
      st.phase = '';
      hud(false);
      if (g.landed) g.landed(st.landing);
    }

    // ------------------------------------------------------------ the flight, each frame (fwd: the stick forward, side: to the right)
    function step(dt, fwd, side) {
      const p = P();
      if (!st.phase) return;
      dt = Math.min(dt, 0.05);
      st.t += dt;
      undo();
      const space = g.k('Space') || g.clock() < flareUntil;
      const w = windAt(st.z);
      st.ground = g.nav.groundBelow(st.x, st.y, st.z + 0.5);
      st.agl = st.z - st.ground;
      if (st.phase === 'fall' || st.phase === 'open') {
        st.fallT += dt;
        // the air against the body: drag on the speed through the air, the air mass moving with the wind
        const ax = st.vx - w.x, ay = st.vy - w.y, az = st.vz, sp = Math.hypot(ax, ay, az);
        let k = K_BELLY;
        if (st.phase === 'open') {
          // the opening: the drag of the bag and lines and then the filling wing, rising over its time (the snatch at
          // line stretch, a third of the way in, and the slider holding the rest back)
          const T = st.from === 'deck' ? OPEN_BASE_S : OPEN_S, o = clamp(st.t / T, 0, 1);
          st.open = o;
          k = K_BELLY * (1 + 60 * ease(clamp((o - 0.3) / 0.7, 0, 1)));
          if (o >= 0.32 && !st.cracked) { st.cracked = true; if (g.A && g.A.crack) g.A.crack(); }
          if (o >= 1) { st.phase = 'canopy'; st.t = 0; st.u = Math.min(10, Math.hypot(ax, ay)); st.cracked = false; }
        }
        st.vx -= k * sp * ax * dt; st.vy -= k * sp * ay * dt; st.vz -= (G + k * sp * az) * dt;
        if (st.phase === 'fall') {
          // a turn of the body and a track across
          st.h += clamp(side, -1, 1) * 1.6 * dt;
          const tr = clamp(fwd, 0, 1) * TRACK, hx = Math.sin(st.h), hy = Math.cos(st.h);
          const along = (st.vx - w.x) * hx + (st.vy - w.y) * hy;
          st.vx += hx * (tr - along) * Math.min(1, dt * 0.8); st.vy += hy * (tr - along) * Math.min(1, dt * 0.8);
          if (space && st.t > 0.6) deploy(false);
          if (st.agl < AUTO_AGL || (st.from === 'deck' && st.fallT > 3.2)) deploy(true);
        }
        if (g.A) { if (g.A.wind) g.A.wind(clamp(sp / 50, 0, 1), clamp(sp / 55, 0, 1)); if (g.A.canopy) g.A.canopy(st.phase === 'open' ? clamp(st.open * 2, 0, 1) : 0, 1); }
      } else if (st.phase === 'canopy') {
        // the toggles: both down with the stick back, one down for a turn; the flare both down fast
        const brakes = clamp(-fwd, 0, 1);
        if (space) st.flare = Math.min(1, st.flare + dt / 0.5); else st.flare = Math.max(0, st.flare - dt / 0.8);
        const fl = ease(st.flare);
        const tL = clamp(brakes + Math.max(0, -side), 0, 1), tR = clamp(brakes + Math.max(0, side), 0, 1);
        const bl = Math.max(tL, fl), br = Math.max(tR, fl);
        st.bl += (bl - st.bl) * Math.min(1, dt * 6); st.br += (br - st.br) * Math.min(1, dt * 6);
        const b = (st.bl + st.br) / 2, diff = st.br - st.bl;
        const [uT, sT] = polar(b);
        // the airspeed lags the setting: a wing surges and settles (a second and a half)
        // (a wing's speed in hand bleeds off over a second or so, faster the deeper the brakes, whose drag it is: the flare's
        // float, 1 to 2 s, USFS; flared from 2 to 3 m it lands under 2 m/s down and 3.5 across)
        st.u += (uT - st.u) * Math.min(1, dt / (st.u > uT ? 1.2 - 0.7 * b : 2.2));
        const yaw = YAW * diff * (0.55 + 0.45 * st.u / 10);
        st.h += yaw * dt;
        st.bank += (clamp(Math.atan(st.u * yaw / G), -0.7, 0.7) - st.bank) * Math.min(1, dt * 2.5);
        // the sink: the table's at the setting's own airspeed; with more airspeed in hand than the setting flies at, the
        // wing's lift (as the square of the airspeed, its lift coefficient set by the brakes) holds it up: the flare, and
        // the surge up when the brakes go down from full flight; with less, it dives (brakes let up). More in a turn: the
        // wing banked loses lift
        const lam = clamp((st.u / Math.max(0.5, uT)) ** 2, 0.75, 40);
        let sink = sT / lam + 2.2 * Math.abs(diff) * (1 - b);
        st.pitch += ((-0.25 * Math.max(0, st.u - uT) / 6 + 0.08 * (st.u - 6) / 4) - st.pitch) * Math.min(1, dt * 2);
        const hx = Math.sin(st.h), hy = Math.cos(st.h);
        st.vx = hx * st.u + w.x; st.vy = hy * st.u + w.y;
        st.vz += (-sink - st.vz) * Math.min(1, dt * 3);
        if (g.A) { if (g.A.wind) g.A.wind(clamp(st.u / 16, 0, 0.6), 0.2); if (g.A.canopy) g.A.canopy(0.35 + 0.4 * clamp(st.u / 10, 0, 1), 0.2 + 0.5 * Math.abs(diff)); }
      } else if (st.phase === 'landed') {
        st.vx *= Math.max(0, 1 - dt * 5); st.vy *= Math.max(0, 1 - dt * 5); st.vz = 0;
        if (g.A && g.A.canopy) g.A.canopy(Math.max(0, 0.3 - st.t * 0.3), 0.6);
        if (g.A && g.A.wind) g.A.wind(0, 0);
        if (st.t > 2.2) { finish(); return; }
      }
      // moving: slid along what stands in the way (a wall, a tower's glass), and brought down on what is under you
      if (st.phase !== 'landed') {
        let nx = st.x + st.vx * dt, ny = st.y + st.vy * dt, nz = st.z + st.vz * dt;
        const m = g.nav.col.slide(st.x, st.y, nx - st.x, ny - st.y, 0.35, st.z + 0.3, st.z + 1.8);
        if (m.hit) {
          const vn = st.vx * m.hit.nx + st.vy * m.hit.ny;
          if (vn < 0) {
            st.vx -= m.hit.nx * vn; st.vy -= m.hit.ny * vn;
            // (a canopy that brushes a wall is swung off along it and fills again: turned away from the wall, its airspeed
            // knocked down but never to a stall against the glass, which slid you down a facade at the full brakes' sink)
            if (st.phase === 'canopy') {
              const hx = Math.sin(st.h), hy = Math.cos(st.h), into = hx * m.hit.nx + hy * m.hit.ny;
              if (into < 0) st.h = Math.atan2(hx - 1.2 * into * m.hit.nx, hy - 1.2 * into * m.hit.ny);
              st.u = Math.max(Math.min(st.u, 6), 3);
            }
          }
        }
        nx = m.x; ny = m.y;
        const f = g.nav.floorAt(nx, ny, Math.max(nz, st.z) + 0.3);
        const floor = f ? f.z : g.nav.groundBelow(nx, ny, st.z + 0.5);
        st.x = nx; st.y = ny;
        if (nz <= floor && st.vz <= 0) { st.z = floor; if (st.phase === 'fall' || st.phase === 'open') { st.vz = Math.min(st.vz, -8); } land(); }
        else st.z = nz;
      } else { st.x += st.vx * dt; st.y += st.vy * dt; const f = g.nav.floorAt(st.x, st.y, st.z + 0.3); if (f && Math.abs(f.z - st.z) < 0.6) st.z = f.z; }
      st.minZ = Math.min(st.minZ, st.z);
      p.x = st.x; p.y = st.y; p.z = st.z; p.h = st.h;
      place(dt);
    }
    // the jumper and the wing in the world
    const eul = new THREE.Euler(0, 0, 0, 'YXZ');
    function place(dt) {
      const p = P(), rr = p.rig.root, ph = st.phase;
      const belly = ph === 'fall' ? 1 : ph === 'open' ? 1 - ease(clamp(st.open * 1.6, 0, 1)) : 0;
      // the root: the body's heading, laid belly down in free fall (pitched forward about the hips), upright under the canopy
      const hipUp = 0.95;
      eul.set(belly * 1.45, Math.PI - st.h, -st.bank * 0.6 * (1 - belly), 'YXZ');
      rr.quaternion.setFromEuler(eul);
      // (pitched about the hips, not the feet: the hips kept where the body is)
      v1.set(0, hipUp, 0).applyQuaternion(rr.quaternion);
      rr.position.copy(g.W(st.x, st.y, st.z)).add(v2.set(0, hipUp, 0)).sub(v1);
      rr.updateMatrixWorld(true);
      const ground = ph === 'landed';
      p.rig.animate(dt, 0, ground && st.t > 1 ? 'ground' : 'air', g.clock());
      if (ph === 'fall' || (ph === 'open' && belly > 0.3)) pose('fall', belly);
      else if (ph === 'open' || ph === 'canopy') pose('canopy');
      else if (ground) pose('land', clamp(1 - st.t / 0.8, 0, 1) * (st.landing && !st.landing.soft ? 1 : 0.6));
      // the wing: over the harness, banked and pitched with the turn and the surge; laid down ahead of you once landed
      if (!kit) return;
      const show = ph === 'open' || ph === 'canopy' || ph === 'landed';
      kit.all.visible = show;
      if (!show) return;
      const o = ph === 'open' ? st.open : 1;
      let down = 0;
      if (ph === 'landed') down = ease(clamp(st.t / 1.6, 0, 1));
      kit.all.position.copy(g.W(st.x, st.y, st.z + hipUp + 0.35));
      eul.set(st.pitch - down * 1.5, Math.PI - st.h, -st.bank, 'YXZ');
      kit.all.quaternion.setFromEuler(eul);
      kit.all.scale.setScalar(ph === 'landed' ? 1 - 0.25 * down : 1);
      if (ph === 'landed' && st.t > 1.8) kit.all.visible = false;
      shapeWing(ph === 'landed' ? 1 - 0.7 * down : o, st.bl, st.br, g.clock());
    }

    // ------------------------------------------------------------ the camera: behind the jumper, the canopy and the mark in the picture
    const camPos = V(), camLook = V(), camWant = V(), camAt = V();
    let camInit = false;
    function camera(dt) {
      if (!st.phase) return null;
      const ph = st.phase, hx = Math.sin(st.h), hy = Math.cos(st.h);
      const under = ph === 'canopy' || ph === 'landed' || (ph === 'open' && st.open > 0.5);
      // free fall: above and behind, looking down past you; under the canopy: behind and a little below the wing, the way ahead
      // (under the canopy: a little below the wing, which fills the top of the picture; a phone's tall frame stands further back to keep it)
      const tall = (g.camera.aspect || 1.6) < 1, back = under ? (tall ? 14 : 10) : 5.2, up = under ? (tall ? 0.6 : 1.4) : 2.6;
      const T = st.jump && st.jump.target.at;
      camAt.copy(g.W(st.x, st.y, st.z + (under ? 2.4 : 0.8)));
      camWant.copy(g.W(st.x - hx * back, st.y - hy * back, st.z + up + (ph === 'landed' ? -1.2 : 0)));
      // (kept out of the walls: drawn in along the way to the jumper where it meets one)
      const f = g.nav.clearFraction(camAt, camWant);
      if (f < 1) camWant.lerpVectors(camAt, camWant, Math.max(0.15, f - 0.05));
      if (!camInit) { camPos.copy(camWant); camInit = true; }
      camPos.lerp(camWant, 1 - Math.exp(-dt * (under ? 3 : 5)));
      // (and above what is under the lens)
      const gz = g.nav.groundBelow(st.x - hx * back, st.y - hy * back, -camPos.z);
      if (camPos.y < gz + 1.2) camPos.y = gz + 1.2;
      camLook.copy(g.W(st.x + hx * (under ? 20 : 4), st.y + hy * (under ? 20 : 4), st.z + (under ? 1.5 : -8)));
      // (in free fall the look leans towards the mark below; under the canopy the view keeps its way ahead, the mark in it by
      // the line's sight: pulled towards a mark 300 m off and 240 m below, it looked down past the wing)
      if (T && ph !== 'landed' && !under) { const tz = T.length > 2 ? T[2] : st.ground; v3.copy(g.W(T[0], T[1], tz)); camLook.lerp(v3, 0.3); }
      return { pos: camPos, look: camLook };
    }

    // ------------------------------------------------------------ the mark's lights: a square's perimeter lights on a roof, a pool of light on the crossing
    let marks = null;
    function markLights(J) {
      if (!marks) {
        marks = new THREE.Group(); marks.name = 'air-mark'; g.world.add(marks);
        const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
        marks.userData.tex = tex;
      }
      while (marks.children.length) { const c = marks.children.pop(); if (c.material) c.material.dispose(); if (c.geometry) c.geometry.dispose(); }
      if (!J) { marks.visible = false; return; }
      const T = J.target, z = T.at.length > 2 ? T.at[2] : g.nav.groundBelow(T.at[0], T.at[1], 400);
      if (T.kind === 'cross') {
        // the screens' rooftop light laid on the crossing's middle: a pool, brightest at its edge as a spot's is
        const disc = new THREE.Mesh(new THREE.CircleGeometry(J.r * 0.45, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { uA: { value: 0.5 } },
          vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `uniform float uA; varying vec2 vP; void main() { float r = length(vP) / ${(J.r * 0.45).toFixed(2)}; float a = uA * (0.18 * smoothstep(1.0, 0.0, r) + 0.5 * smoothstep(0.86, 0.97, r) * smoothstep(1.0, 0.98, r)); gl_FragColor = vec4(vec3(1.0, 0.93, 0.82) * a, 1.0); }` }));
        disc.rotation.x = -Math.PI / 2; disc.position.copy(g.W(T.at[0], T.at[1], z + 0.06)); disc.renderOrder = 20; disc.frustumCulled = false;
        disc.userData.pool = true;
        marks.add(disc);
      } else {
        // a pad's perimeter lights, green, a few round the square's edge (a helipad's touchdown area lights), and its
        // corners: the fire service's mark is painted already (roofkit), these are lit only to find it by
        const s = (T.size || 10) / 2 + 0.3, a = (T.angle || 0) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
        for (let i = 0; i < 16; i++) {
          const side = Math.floor(i / 4), u = (i % 4) / 4 * 2 - 1;
          const lx = [u, 1, -u, -1][side] * s, ly = [-1, u, 1, -u][side] * s;
          const x = T.at[0] + lx * ca - ly * sa, y = T.at[1] + lx * sa + ly * ca;
          const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: marks.userData.tex, color: 0x5dff8a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
          sp.position.copy(g.W(x, y, z + 0.25)); sp.scale.setScalar(0.9); sp.renderOrder = 22;
          marks.add(sp);
        }
      }
      marks.visible = true;
    }
    function marksTick() {
      if (!marks || !marks.visible) return;
      const night = clamp(g.night(), 0, 1);
      for (const c of marks.children) {
        if (c.userData.pool) c.material.uniforms.uA.value = 0.15 + 0.6 * night;
        else { const d = g.camera.position.distanceTo(c.position); c.scale.setScalar(clamp(d * 0.01, 0.6, 6)); c.material.opacity = 0.35 + 0.65 * night; }
      }
    }

    // ------------------------------------------------------------ the words on the screen: height, the mark, the wind
    let el = null;
    function hud(on) {
      if (!el) {
        el = document.createElement('div'); el.className = 'g-air g-chute'; el.hidden = true;
        el.innerHTML = '<small></small><span class="g-air-line"></span><span class="g-air-best"></span><span class="g-air-wind"><i></i><b></b></span>';
        g.stage.appendChild(el);
      }
      el.hidden = !on;
      if (on) { el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); }
      if (!sight) {
        sight = document.createElement('div'); sight.className = 'g-air-sight'; sight.hidden = true;
        sight.innerHTML = '<i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i><b></b>';
        g.stage.appendChild(sight);
      }
      if (!on) sight.hidden = true;
    }
    // the mark's sight: the viewfinder's corners round its ring, with how far it is (as a gate's, aerial.js)
    let sight = null;
    function sightTick() {
      const J = st.jump;
      if (!sight) return;
      if (!J || !st.phase || st.phase === 'landed' || (g.hidden && g.hidden())) { sight.hidden = true; return; }
      const T = J.target.at, tz = T.length > 2 ? T[2] : st.ground, p = g.project(T[0], T[1], tz);
      const W = g.stage.clientWidth, H = g.stage.clientHeight;
      if (!p || p.x < 0 || p.x > W || p.y < 0 || p.y > H) { sight.hidden = true; return; }
      const f = H / 2 / Math.tan(g.camera.fov * Math.PI / 360), cd = g.camera.position.distanceTo(v2.copy(g.W(T[0], T[1], tz)));
      const half = clamp(J.r * f / Math.max(1, cd), 12, Math.min(W, H) * 0.4);
      sight.hidden = false;
      sight.style.transform = `translate(${(p.x - half).toFixed(1)}px, ${(p.y - half).toFixed(1)}px)`;
      sight.style.width = sight.style.height = `${(2 * half).toFixed(1)}px`;
      sight.querySelector('b').textContent = `${Math.round(Math.hypot(T[0] - st.x, T[1] - st.y, tz - st.z))} m`;
    }
    function hudLanded() { /* (the toast says it; the line holds the landing until you stand) */ }
    let hudT = 0;
    function hudTick(dt) {
      if (!el || el.hidden) return;
      hudT += dt; if (hudT < 0.1) return; hudT = 0;
      // (a phone's narrow frame: under the walk's corner as it stands now, which grows a line at night and for a goal)
      if (g.stage.clientWidth <= 600) { const c = g.stage.querySelector('#g-walk-where'); const r = c && !c.hidden ? c.getBoundingClientRect() : null, s0 = g.stage.getBoundingClientRect(); el.style.top = r && r.height ? `${Math.round(r.bottom - s0.top + 14)}px` : ''; } else el.style.top = '';
      const J = st.jump;
      el.querySelector('small').textContent = `${OEI18n.t('air.kicker_jump')}${J ? ' · ' + OEI18n.t(`dyn.air.jump.${J.id}`) : ''}`;
      const phase = OEI18n.t(`dyn.air.phase.${st.phase}`);
      let line = `${phase} · ${Math.max(0, Math.round(st.agl))} m`;
      if (J && st.phase !== 'landed') { const T = J.target.at; line += ` · ${OEI18n.t('air.hud.to_mark', { m: Math.round(Math.hypot(T[0] - st.x, T[1] - st.y)) })}`; }
      if (st.phase === 'landed' && st.landing && st.landing.d != null) line = OEI18n.t('air.hud.landed', { m: st.landing.d.toFixed(1) });
      el.querySelector('.g-air-line').textContent = line;
      el.querySelector('.g-air-best').textContent = J && best(J.id) != null ? OEI18n.t('air.hud.best_m', { m: best(J.id).toFixed(1) }) : '';
      // the wind: which way it blows over the ground, as an arrow turned to the picture, and its speed
      const w = st.wind, s = Math.hypot(w.x, w.y);
      v1.set(w.x, 0, -w.y).applyQuaternion(q1.copy(g.camera.quaternion).invert()); // (in the view's frame: up the screen is ahead)
      const a = Math.atan2(v1.x, -v1.z);
      el.querySelector('.g-air-wind i').style.transform = `rotate(${(a * 180 / Math.PI).toFixed(0)}deg)`;
      el.querySelector('.g-air-wind b').textContent = OEI18n.t('air.hud.wind', { v: s.toFixed(1) });
    }

    // ------------------------------------------------------------ what is offered, and the keys
    const onDeck = () => { const p = P(); return p.mode === 'foot' && jumpsData.some(j => j.from === 'deck') && g.deck && g.deck(p.x, p.y, p.z); };
    function jumps() {
      const p = P(), out = [];
      const inHeli = p.mode === 'heli';
      const h = g.heli.st, agl = inHeli ? h.z - g.nav.groundBelow(h.x, h.y, h.z) : 0;
      for (const J of jumpsData) {
        if ((J.from === 'heli') !== inHeli) continue;
        if (J.from === 'deck' && !onDeck()) continue;
        const b = best(J.id);
        out.push({ text: `${OEI18n.t(`dyn.air.jump.${J.id}`)} <span class="note">· ${OEI18n.t(`dyn.air.tier.${J.tier}`)}${J.min_agl ? ' · ' + OEI18n.t('air.menu.from', { m: J.min_agl }) : ''}${b != null ? ' · ' + OEI18n.t('air.hud.best_m', { m: b.toFixed(1) }) : ''}</span>`,
          jump: () => arm(J) });
      }
      if (inHeli && agl > 150) out.push({ text: OEI18n.t('air.menu.jump_here'), jump: () => jumpFromHeli(null) });
      return out;
    }
    let armed = null;
    function arm(J) {
      armed = J; markLights(J);
      if (J.from === 'deck') { jumpFromDeck(J); return; }
      g.H.toast(OEI18n.t('air.jump.armed', { name: OEI18n.t(`dyn.air.jump.${J.id}`), m: J.min_agl }));
    }
    function canJump() {
      const p = P(); if (p.mode !== 'heli' || !armed) return false;
      const h = g.heli.st; return h.z - g.nav.groundBelow(h.x, h.y, h.z) >= (armed.min_agl || 150);
    }
    function alt() {
      if (!g.on()) return null;
      if (canJump()) return { key: 'J', text: OEI18n.t('air.act.jump'), act: () => jumpFromHeli(armed) };
      if (st.phase === 'fall') return { key: 'Space', text: OEI18n.t('air.act.open'), act: () => deploy(false) };
      if (st.phase === 'canopy') return { key: 'Space', text: OEI18n.t('air.act.flare'), act: () => { flareUntil = g.clock() + 0.9; } }; // (a tap on a phone: a flare held as long as one takes)
      if (onDeck()) return { key: 'G', text: OEI18n.t('air.act.deck'), act: () => g.menu() };
      return null;
    }
    function key(c) {
      if (!g.on()) return false;
      if (c === 'KeyJ' && canJump()) { jumpFromHeli(armed); return true; }
      if (c === 'KeyG' && onDeck()) { g.menu(); return true; }
      if (st.phase && (c === 'Space' || c === 'KeyJ' || c === 'KeyG')) return true; // (in the air: no notebook, no menu)
      return false;
    }
    function tick(dt) {
      if (st.phase && !g.on()) { st.phase = 'landed'; st.t = 9; finish(); }
      if (armed && !st.phase && P().mode !== 'heli' && !onDeck()) { armed = null; markLights(null); }
      if (st.landing && !st.phase && marks && marks.visible && P().mode === 'foot' && g.clock() - (st.landedAt || 0) > 20) markLights(null);
      marksTick();
      hudTick(dt);
      sightTick();
    }
    // (for harnesses and the game: whatever is armed, and the jump's state)
    return { tick, step, camera, jumpFromHeli, jumpFromDeck, deploy, action: () => null, alt, key, jumps, arm, best,
      get on() { return !!st.phase; }, get armed() { return armed; }, state: st, data: jumpsData, polar, pinWind: w => { windPin = w; } };
  }
  return { create };
})();
