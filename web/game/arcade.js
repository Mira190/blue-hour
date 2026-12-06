// A game centre on Center Gai, on the walk (docs/PASTIMES.md): its door on the street, and behind it a room of its own
// with a crane machine whose claw is played by physics, not by odds, and a photo-sticker booth that takes your picture.
//
//   - The room is a scene of this module's, with its own lights (a light added to the city would make every program
//     again): when you step in the street fades to black and the room is drawn in its place, the city not drawn under it
//     (`covers`), and stepping out fades back. Built when you first go in, let go when the shopfront is.
//   - The crane: a gantry moved by two buttons, held, one along and one back, as on the street's machines; a claw of
//     three prongs on a cable that sways as the gantry stops; it drops until it touches, closes, lifts, carries to the
//     chute and opens. The prizes are bodies under gravity that the prongs push and cradle (positions solved a few times
//     a frame, each prize a sphere against the others, the glass, the floor, the chute's wall and each prong). Whether
//     one is carried is down to where the claw came down, how it swung and how the prizes lay: there is no chance in it.
//   - The booth: four shots counted down, each a pose, of you (a copy of your own figure, in the clothes you wear) against
//     a backdrop you choose; then a frame and stamps, tapped where you want them; the sheet printed and saved as the
//     photo mode saves (game.js photo).
//
//   create({ W, player, A, stage, renderer, touch, ui: { say, buttons, head, fade, mode }, keep(), save() })
'use strict';
window.OEArcade = (function () {
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const tex = (w, h, fn, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const glow = (c, k = 1) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: k });
  const PLUSH = ['dog', 'cat', 'pigeon', 'crow'];

  // ------------------------------------------------------------------ the plush prizes (metres, a sphere of radius r)
  function plush(kind, r) {
    const g = new THREE.Group(), soft = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
    const col = { dog: [0xe6cfa6, 0xf6ecd8], cat: [0x26262c, 0x3a3a42], pigeon: [0x9aa1ab, 0x5f7f72], crow: [0x17181d, 0x2a2e3a] }[kind];
    const s = (rad, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(rad, 18, 12), soft(c), x, y, z, g); m.scale.set(sx, sy, sz); return m; };
    s(r, col[0], 0, -r * 0.12, 0, 1.0, 0.92, 0.95);                   // the body, a round soft lump
    s(r * 0.62, col[1], 0, -r * 0.25, r * 0.52, 0.9, 0.7, 0.5);         // the belly
    s(r * 0.72, col[0], 0, r * 0.62, r * 0.12);                          // the head
    const eye = soft(0x0b0b0d);
    for (const sx of [-1, 1]) {
      s(r * 0.09, eye, sx * r * 0.25, r * 0.7, r * 0.75);
      if (kind === 'dog' || kind === 'cat') { const e = mesh(new THREE.ConeGeometry(r * 0.22, r * 0.4, 10), soft(col[0]), sx * r * 0.42, r * 1.2, r * 0.05, g); e.rotation.z = -sx * 0.35; }
      s(r * 0.22, col[0], sx * r * 0.62, -r * 0.55, r * 0.35, 1, 0.8, 1.2); // the feet
    }
    if (kind === 'pigeon' || kind === 'crow') { const b = mesh(new THREE.ConeGeometry(r * 0.13, r * 0.42, 10), soft(kind === 'crow' ? 0x111111 : 0xe7d4b0), 0, r * 0.6, r * 0.82, g); b.rotation.x = Math.PI / 2; }
    if (kind === 'dog') s(r * 0.2, col[1], 0, r * 0.52, r * 0.72, 1.2, 0.8, 0.8);
    if (kind === 'cat') { const t = mesh(new THREE.TorusGeometry(r * 0.5, r * 0.11, 8, 16, Math.PI * 1.3), soft(col[0]), 0, -r * 0.2, -r * 0.8, g); t.rotation.y = Math.PI / 2; }
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    return g;
  }

  function create(o) {
    const { player, A } = o;
    let room = null, ext = null, doors = null, on = null, fadeT = 0;
    const keys = new Set();

    // ---------------------------------------------------------------- the door on the street (in the city's scene)
    // at: the doorway's middle on the shop's front, a map point; n: out of the wall; d: along it; z: the street there
    function exterior(root, at, n, d, z, W) {
      const g = new THREE.Group(); g.position.copy(W(at[0] + n[0] * 0.03, at[1] + n[1] * 0.03, z)); g.rotation.y = Math.atan2(n[0], -n[1]); root.add(g);
      const alu = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.35, metalness: 0.8 });
      const inside = tex(256, 256, (c, w, h) => { // the bright room behind frosted glass: its light, the shapes of cranes in it
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffd6f0'); gr.addColorStop(0.6, '#f7a3d6'); gr.addColorStop(1, '#8a5bd6'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(60,20,90,0.35)'; for (let i = 0; i < 3; i++) { c.fillRect(20 + i * 80, 70, 56, 186); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(26 + i * 80, 80, 44, 70); c.fillStyle = 'rgba(60,20,90,0.35)'; }
      });
      const glassM = new THREE.MeshStandardMaterial({ map: inside, emissiveMap: inside, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.92 });
      const W2 = 1.9, H = 2.3;
      mesh(box(W2 + 0.16, 0.12, 0.1), alu, 0, H + 0.06, 0, g);
      for (const sx of [-1, 1]) mesh(box(0.08, H, 0.1), alu, sx * (W2 / 2 + 0.04), H / 2, 0, g);
      const back = mesh(new THREE.PlaneGeometry(W2, H), glow(0xf0b8e8, 0.35), 0, H / 2, -0.04, g); back.name = 'arcade_door_back';
      const leaves = [];
      for (const sx of [-1, 1]) {
        const l = new THREE.Group(); l.name = `arcade_leaf_${sx}`; g.add(l);
        mesh(box(W2 / 2 - 0.01, H - 0.02, 0.02), glassM, sx * W2 / 4, H / 2, 0.01, l);
        mesh(box(0.03, H - 0.02, 0.03), alu, sx * 0.02, H / 2, 0.012, l);
        leaves.push(l);
      }
      // the fascia: the centre's name in light, its kana and its Latin, over the door and out along the front
      const sign = tex(1024, 192, (c, w, h) => {
        c.fillStyle = '#0d0a18'; c.fillRect(0, 0, w, h);
        c.shadowColor = '#ff4fd8'; c.shadowBlur = 24; c.fillStyle = '#ffd1f4'; c.font = '700 96px "Hiragino Sans","Noto Sans JP","Yu Gothic",sans-serif'; c.textBaseline = 'middle'; c.fillText('夜光', 40, h / 2 + 4);
        c.shadowColor = '#41e0ff'; c.fillStyle = '#d6f8ff'; c.font = '600 54px "Zalando Sans Expanded","Michroma","Public Sans",sans-serif'; c.fillText('GAME YAKO', 300, h / 2 - 22);
        c.font = '500 32px "Hiragino Sans","Noto Sans JP",sans-serif'; c.fillStyle = '#ffe9a8'; c.shadowColor = '#ffb84d'; c.fillText('ゲームセンター · クレーン · プリ', 302, h / 2 + 40);
      });
      const fasc = mesh(box(4.2, 0.78, 0.16), [alu, alu, alu, alu, new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 1.1 }), alu], 0.9, H + 0.62, 0.05, g);
      fasc.name = 'arcade_sign';
      // the pool of its light on the paving
      const pc = tex(128, 128, (c) => { const r = c.createRadialGradient(64, 20, 4, 64, 20, 110); r.addColorStop(0, 'rgba(255,190,240,0.9)'); r.addColorStop(1, 'rgba(255,190,240,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
      const pool = mesh(new THREE.PlaneGeometry(3.2, 2.4), new THREE.MeshBasicMaterial({ map: pc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), 0, 0.03, 1.2, g); pool.rotation.x = -Math.PI / 2; pool.renderOrder = 1;
      doors = OEDoors.create({ G: { doors: [{ id: 'arcade', at: [0, 0, 0], reach: 0.01, time: 0.45, leaves: leaves.map((l, i) => ({ meshes: [l.name], slide: [(i ? 1 : -1) * W2 / 2 * 0.96, 0] })) }] }, world: g });
      ext = { g, at, n, d, z, glassM, back, fasc, pool, W };
    }
    function near(x, y, z) {
      if (!ext || on) return false;
      const rx = x - ext.at[0], ry = y - ext.at[1], out = rx * ext.n[0] + ry * ext.n[1], along = rx * ext.d[0] + ry * ext.d[1];
      return out > 0 && out < 2.2 && Math.abs(along) < 1.2 && Math.abs(z - ext.z) < 1.2;
    }
    function night(k) {
      if (!ext) return;
      ext.glassM.emissiveIntensity = 0.35 + k * 0.5; ext.fasc.material[4].emissiveIntensity = 0.6 + k * 0.9; ext.pool.material.opacity = k * 0.4;
    }

    // ---------------------------------------------------------------- the room (a scene of its own)
    const CRANE = { x: -2.95, z: -3.3 };   // the playable crane's foot, in the room
    const BOOTH = { x: 2.7, z: -3.6 };
    function makeRoom() {
      const s = new THREE.Scene(); s.background = new THREE.Color(0x07060c);
      s.add(new THREE.HemisphereLight(0xd8d0ff, 0x2a1830, 0.9));
      const key = new THREE.DirectionalLight(0xfff0f6, 1.2); key.position.set(1, 3, 2); s.add(key);
      const pinkL = new THREE.PointLight(0xff4fd8, 6, 7, 1.6); pinkL.position.set(-2.4, 2.5, -2.4); s.add(pinkL);
      const cyanL = new THREE.PointLight(0x41e0ff, 6, 7, 1.6); cyanL.position.set(2.2, 2.5, -4.2); s.add(cyanL);
      const cam = new THREE.PerspectiveCamera(55, 1, 0.03, 40);
      // floor: a game centre's carpet, a dark ground and a scatter of bright small shapes in a repeat
      const carpet = tex(256, 256, (c, w, h) => {
        c.fillStyle = '#141025'; c.fillRect(0, 0, w, h);
        const cols = ['#ff4fd8', '#41e0ff', '#ffd84d', '#7cff6b', '#9b7bff'];
        for (let i = 0; i < 46; i++) { const x = (i * 97) % w, y = (i * 61 + (i % 5) * 37) % h, k = i % 4; c.fillStyle = cols[i % 5]; c.save(); c.translate(x, y); c.rotate(i); if (k === 0) c.fillRect(-6, -2, 12, 4); else if (k === 1) { c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); } else if (k === 2) { c.beginPath(); c.moveTo(0, -6); c.lineTo(5, 4); c.lineTo(-5, 4); c.fill(); } else { c.strokeStyle = cols[(i + 2) % 5]; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 6, 0, 3.5); c.stroke(); } c.restore(); }
      }, [5, 4]);
      const floor = mesh(new THREE.PlaneGeometry(8, 6.4), new THREE.MeshStandardMaterial({ map: carpet, roughness: 0.95 }), 0, 0, -3.2, s); floor.rotation.x = -Math.PI / 2;
      const wallM = new THREE.MeshStandardMaterial({ color: 0x1a1724, roughness: 0.8 });
      const w1 = mesh(new THREE.PlaneGeometry(8, 3.2), wallM, 0, 1.6, -6.4, s);
      const w2 = mesh(new THREE.PlaneGeometry(6.4, 3.2), wallM, -4, 1.6, -3.2, s); w2.rotation.y = Math.PI / 2;
      const w3 = mesh(new THREE.PlaneGeometry(6.4, 3.2), wallM, 4, 1.6, -3.2, s); w3.rotation.y = -Math.PI / 2;
      const w4 = mesh(new THREE.PlaneGeometry(8, 3.2), wallM, 0, 1.6, 0, s); w4.rotation.y = Math.PI;
      const ceil = mesh(new THREE.PlaneGeometry(8, 6.4), new THREE.MeshStandardMaterial({ color: 0x0b0a10, roughness: 0.9 }), 0, 3.2, -3.2, s); ceil.rotation.x = Math.PI / 2;
      // the ceiling's light panels and the walls' tubes of colour
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) mesh(box(1.4, 0.04, 0.5), glow(0xfff4fb, 1.3), -2.4 + i * 2.4, 3.17, -1.8 - j * 2.8, s);
      [[-3.98, -1.2, 0xff4fd8], [-3.98, -5.4, 0x41e0ff], [3.98, -1.5, 0xffd84d], [3.98, -5.6, 0xff4fd8]].forEach(([x, z, c]) => mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.6, 10), glow(c, 2.2), x, 1.5, z, s));
      mesh(box(7.6, 0.05, 0.05), glow(0x9b7bff, 1.6), 0, 2.95, -6.37, s);
      // the doors from the inside: glass on the street's evening
      const street = mesh(new THREE.PlaneGeometry(1.9, 2.3), new THREE.MeshBasicMaterial({ color: 0x223050 }), 0.0, 1.15, -0.01, s); street.rotation.y = Math.PI;
      // the cranes: three along the left wall, the middle one played
      const cranes = [-1.95, -3.3, -4.65].map((z, i) => crane(s, -2.95, z, [0xff4fd8, 0x41e0ff, 0xffd84d][i], i === 1));
      // a counter, a prize shelf, a change machine
      const counter = mesh(box(1.6, 1.0, 0.6), new THREE.MeshStandardMaterial({ color: 0x2b2638, roughness: 0.5 }), 1.6, 0.5, -5.8, s);
      mesh(box(1.62, 0.04, 0.62), glow(0xff4fd8, 1.2), 1.6, 1.02, -5.8, s);
      mesh(box(0.55, 1.5, 0.45), new THREE.MeshStandardMaterial({ color: 0xe8e6ee, roughness: 0.4 }), 3.4, 0.75, -0.6, s);
      mesh(box(0.4, 0.3, 0.02), glow(0x7cff6b, 0.9), 3.4, 1.2, -0.37, s);
      // the back wall: a row of video cabinets, their screens lit, and the centre's name in neon over them
      const scr = (hue, i) => tex(256, 192, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, `hsl(${hue},80%,22%)`); gr.addColorStop(1, `hsl(${(hue + 60) % 360},85%,48%)`); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,255,255,0.85)'; for (let k = 0; k < 7; k++) c.fillRect(((k * 53 + i * 31) % (w - 30)), 30 + ((k * 37) % (h - 70)), 22 + (k % 3) * 10, 8);
        c.font = '700 30px "Zalando Sans Expanded","Michroma",sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText(['RHYTHM', 'RACER', 'DRUMS', 'MEDALS'][i], w / 2, h - 18);
      });
      const cab = new THREE.MeshStandardMaterial({ color: 0x24202f, roughness: 0.45, metalness: 0.2 });
      [-1.2, 0.0, 1.2, 2.4].forEach((x, i) => {
        mesh(box(0.95, 1.75, 0.8), cab, x, 0.875, -5.95, s);
        const t = scr([300, 190, 40, 120][i], i);
        const sm = mesh(new THREE.PlaneGeometry(0.78, 0.58), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 1.1 }), x, 1.32, -5.545, s);
        mesh(box(0.95, 0.04, 0.82), glow([0xff4fd8, 0x41e0ff, 0xffd84d, 0x7cff6b][i], 1.8), x, 1.77, -5.95, s);
        mesh(box(0.8, 0.12, 0.3), cab, x, 0.95, -5.45, s);
      });
      const neon = tex(512, 160, (c, w, h) => { c.shadowColor = '#ff4fd8'; c.shadowBlur = 26; c.fillStyle = '#ffd6f6'; c.font = '700 110px "Hiragino Sans","Noto Sans JP",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('夜光', w * 0.3, h / 2 + 6); c.shadowColor = '#41e0ff'; c.fillStyle = '#dff9ff'; c.font = '600 46px "Zalando Sans Expanded","Michroma",sans-serif'; c.fillText('YAKO', w * 0.76, h / 2 + 4); });
      const nm = new THREE.MeshBasicMaterial({ map: neon, transparent: true, depthWrite: false }); nm.blending = THREE.AdditiveBlending;
      mesh(new THREE.PlaneGeometry(2.2, 0.69), nm, 0.6, 2.45, -6.38, s);
      const booth = boothMake(s);
      return { s, cam, cranes, crane: cranes[1], booth, counter };
    }

    // ---------------------------------------------------------------- a crane machine (its own group, front +z)
    // the cabinet's inside, where the prizes lie: x and z in [-0.42, 0.42], the floor at FL; the chute's hole in the
    // front left corner, a low clear wall round it
    const FL = 0.8, HALF = 0.42, HOLE = { x0: -HALF, x1: -0.16, z0: 0.16, z1: HALF }, LIP = 0.12, TOP = 1.6;
    function crane(s, x, z, colour, live) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = Math.PI / 2; s.add(g);
      const body = new THREE.MeshStandardMaterial({ color: 0xf3f1f6, roughness: 0.35, metalness: 0.1 }), trim = glow(colour, 1.8);
      mesh(box(0.98, FL, 0.98), body, 0, FL / 2, 0, g);
      mesh(box(0.98, 0.03, 0.03), trim, 0, FL, 0.49, g);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(box(0.04, 0.9, 0.04), new THREE.MeshStandardMaterial({ color: 0xd6d4dc, metalness: 0.6, roughness: 0.3 }), sx * 0.47, FL + 0.45, sz * 0.47, g);
      const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.12, depthWrite: false, clearcoat: 1 });
      for (const [px, pz, ry] of [[0, 0.47, 0], [-0.47, 0, Math.PI / 2], [0.47, 0, Math.PI / 2]]) { const m = mesh(new THREE.PlaneGeometry(0.92, 0.9), glass, px, FL + 0.45, pz, g); m.rotation.y = ry; m.renderOrder = 3; }
      mesh(box(0.98, 0.9, 0.02), new THREE.MeshStandardMaterial({ color: 0x2a1f3a, roughness: 0.6 }), 0, FL + 0.45, -0.48, g); // the back, dark
      mesh(box(0.98, 0.26, 0.98), body, 0, FL + 1.03, 0, g);
      const head = tex(512, 128, (c, w, h) => { c.fillStyle = '#0d0a18'; c.fillRect(0, 0, w, h); c.shadowColor = new THREE.Color(colour).getStyle(); c.shadowBlur = 20; c.fillStyle = '#fff'; c.font = '700 64px "Zalando Sans Expanded","Michroma","Public Sans",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CATCHER', w / 2, h / 2 + 2); });
      mesh(new THREE.PlaneGeometry(0.9, 0.22), new THREE.MeshStandardMaterial({ map: head, emissiveMap: head, emissive: 0xffffff, emissiveIntensity: 1.2 }), 0, FL + 1.03, 0.495, g);
      mesh(box(0.9, 0.02, 0.9), glow(0xfff8fd, 1.5), 0, FL + 0.89, 0, g); // the light inside its roof
      const fl = mesh(new THREE.PlaneGeometry(0.92, 0.92), new THREE.MeshStandardMaterial({ color: 0xfdf3ff, roughness: 0.8 }), 0, FL + 0.001, 0, g); fl.rotation.x = -Math.PI / 2;
      // the chute's hole, its clear wall, and the prize door below at the front
      const hole = mesh(new THREE.PlaneGeometry(HOLE.x1 - HOLE.x0, HOLE.z1 - HOLE.z0), new THREE.MeshStandardMaterial({ color: 0x050407 }), (HOLE.x0 + HOLE.x1) / 2, FL + 0.003, (HOLE.z0 + HOLE.z1) / 2, g); hole.rotation.x = -Math.PI / 2;
      const lipM = new THREE.MeshPhysicalMaterial({ color: 0xe8f6ff, roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false });
      const l1 = mesh(new THREE.PlaneGeometry(HOLE.x1 - HOLE.x0, LIP), lipM, (HOLE.x0 + HOLE.x1) / 2, FL + LIP / 2, HOLE.z0, g); l1.material.side = THREE.DoubleSide;
      const l2 = mesh(new THREE.PlaneGeometry(HOLE.z1 - HOLE.z0, LIP), lipM, HOLE.x1, FL + LIP / 2, (HOLE.z0 + HOLE.z1) / 2, g); l2.rotation.y = Math.PI / 2;
      mesh(box(0.3, 0.26, 0.02), new THREE.MeshStandardMaterial({ color: 0x15121c, roughness: 0.3 }), -0.28, 0.32, 0.5, g);
      // the control panel: two big buttons, lit
      mesh(box(0.98, 0.06, 0.18), new THREE.MeshStandardMaterial({ color: 0x2b2638, roughness: 0.5 }), 0, FL - 0.02, 0.56, g);
      const b1 = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 20), glow(0xff6b3d, 1.4), 0.12, FL + 0.02, 0.57, g);
      const b2 = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 20), glow(0x41b8ff, 1.4), 0.26, FL + 0.02, 0.57, g);
      // the gantry, the cable and the claw
      const rail = new THREE.MeshStandardMaterial({ color: 0xcfd3da, metalness: 0.8, roughness: 0.3 });
      const bridge = mesh(box(0.92, 0.03, 0.05), rail, 0, TOP + 0.12, 0, g);
      const trolley = mesh(box(0.09, 0.06, 0.09), rail, 0, TOP + 0.09, 0, g);
      const cable = mesh(new THREE.CylinderGeometry(0.003, 0.003, 1, 6), new THREE.MeshStandardMaterial({ color: 0x222222 }), 0, 0, 0, g);
      const claw = new THREE.Group(); g.add(claw);
      mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.07, 16), rail, 0, 0, 0, claw);
      const prongs = [];
      for (let i = 0; i < 3; i++) {
        const a = i * Math.PI * 2 / 3 + Math.PI / 2, p = new THREE.Group(); p.rotation.y = -a; claw.add(p);
        const arm = new THREE.Group(); arm.position.set(0.03, -0.03, 0); p.add(arm);
        mesh(box(0.008, 0.11, 0.014), rail, 0.03, -0.05, 0, arm).rotation.z = 0.5;
        mesh(box(0.008, 0.09, 0.014), rail, 0.055, -0.135, 0, arm).rotation.z = -0.25;
        prongs.push({ a, arm });
      }
      const c = { g, live, prongs, claw, cable, bridge, trolley, b1, b2, prizes: [], st: { x: HOLE.x0 + 0.13, z: HOLE.z1 - 0.13, y: TOP, open: 0, sx: 0, sz: 0, vx: 0, vz: 0, phase: 'idle', t: 0 } };
      // the prizes: nine plush, piled at the back and the right, settled by the same physics before the room is shown
      const rnd = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(live ? 11 : 7 + Math.round(z * 10));
      for (let i = 0; i < 9; i++) {
        const r = 0.062 + rnd() * 0.014, kind = PLUSH[i % 4];
        const b = { kind, r, x: -0.25 + rnd() * 0.6, y: FL + r + 0.05 + i * 0.07, z: -0.35 + rnd() * 0.45, px: 0, py: 0, pz: 0, won: false, m: plush(kind, r), yaw: rnd() * 6 };
        b.px = b.x; b.py = b.y; b.pz = b.z; b.m.rotation.y = b.yaw;
        g.add(b.m); c.prizes.push(b);
      }
      for (let i = 0; i < 240; i++) physics(c, 1 / 60);
      pose(c);
      return c;
    }
    // where each prong's finger lies now (cabinet frame): a segment from its knuckle to its tip, by the claw's openness
    function fingers(c) {
      const st = c.st, out = [];
      for (const p of c.prongs) {
        const ca = Math.cos(p.a), sa = Math.sin(p.a), o = st.open;
        const kr = 0.07 + 0.03 * o, tr = 0.012 + 0.1 * o;
        out.push({ a: [st.x + st.sx + ca * kr, st.y - 0.09, st.z + st.sz + sa * kr], b: [st.x + st.sx + ca * tr, st.y - 0.2 + 0.02 * o, st.z + st.sz + sa * tr] });
      }
      return out;
    }
    // a prong pressed more than 6 mm into a prize: the jaws can close no further
    function bite(c) {
      for (const s of fingers(c)) for (const b of c.prizes) {
        if (b.won) continue;
        const ux = s.b[0] - s.a[0], uy = s.b[1] - s.a[1], uz = s.b[2] - s.a[2], L2 = ux * ux + uy * uy + uz * uz;
        const k = Math.max(0, Math.min(1, ((b.x - s.a[0]) * ux + (b.y - s.a[1]) * uy + (b.z - s.a[2]) * uz) / L2));
        if (Math.hypot(b.x - s.a[0] - ux * k, b.y - s.a[1] - uy * k, b.z - s.a[2] - uz * k) < b.r + 0.009 - 0.006) return true;
      }
      return false;
    }
    // one step of the prizes' physics: gravity, then their contacts solved a few times (position based)
    function physics(c, dt) {
      // (as the jaws open over the chute they let go: they swing away from the prize, they do not throw it)
      const P = c.prizes.filter(b => !b.won), g = 9.8, segs = c.st.phase === 'drop' ? [] : fingers(c), vmax = 3 * dt;
      for (const b of P) { // (verlet: the velocity is where it was against where it is, a little damped, as plush is)
        const cl = v => Math.max(-vmax, Math.min(vmax, v)), vx = cl((b.x - b.px) * 0.985), vy = cl((b.y - b.py) * 0.99), vz = cl((b.z - b.pz) * 0.985);
        b.px = b.x; b.py = b.y; b.pz = b.z;
        b.x += vx; b.y += vy - g * dt * dt; b.z += vz;
      }
      for (let it = 0; it < 6; it++) {
        for (const b of P) {
          const inHole = b.x - b.r * 0.4 > HOLE.x0 && b.x + b.r * 0.4 < HOLE.x1 && b.z - b.r * 0.4 > HOLE.z0 && b.z + b.r * 0.4 < HOLE.z1;
          // the glass and the back: the cabinet's walls
          if (b.x < -HALF + b.r) b.x = -HALF + b.r; if (b.x > HALF - b.r) b.x = HALF - b.r;
          if (b.z < -HALF + b.r) b.z = -HALF + b.r; if (b.z > HALF - b.r) b.z = HALF - b.r;
          // the floor, except over the hole; and the hole's low wall, felt from either side
          if (!inHole && b.y < FL + b.r) { b.y = FL + b.r; const fx = b.x - b.px, fz = b.z - b.pz; b.px = b.x - fx * 0.6; b.pz = b.z - fz * 0.6; }
          if (b.y - b.r < FL + LIP) {
            const inX = b.x > HOLE.x0 && b.x < HOLE.x1, inZ = b.z > HOLE.z0 && b.z < HOLE.z1;
            if (inX && Math.abs(b.z - HOLE.z0) < b.r && b.y < FL + LIP + b.r * 0.5) { if (b.z < HOLE.z0) b.z = Math.min(b.z, HOLE.z0 - b.r * 0.9); else if (!inHole) b.z = Math.max(b.z, HOLE.z0 + b.r * 0.9); }
            if (inZ && Math.abs(b.x - HOLE.x1) < b.r && b.y < FL + LIP + b.r * 0.5) { if (b.x > HOLE.x1) b.x = Math.max(b.x, HOLE.x1 + b.r * 0.9); else if (!inHole) b.x = Math.min(b.x, HOLE.x1 - b.r * 0.9); }
          }
          // each prong, a capsule of 9 mm the prize is pushed out of
          for (const s of segs) {
            const ax = s.a[0], ay = s.a[1], az = s.a[2], ux = s.b[0] - ax, uy = s.b[1] - ay, uz = s.b[2] - az, L2 = ux * ux + uy * uy + uz * uz;
            let k = ((b.x - ax) * ux + (b.y - ay) * uy + (b.z - az) * uz) / L2; k = Math.max(0, Math.min(1, k));
            const qx = ax + ux * k, qy = ay + uy * k, qz = az + uz * k, dx = b.x - qx, dy = b.y - qy, dz = b.z - qz, d = Math.hypot(dx, dy, dz), m = b.r + 0.009;
            if (d < m && d > 1e-6) { const f = (m - d) / d; b.x += dx * f; b.y += dy * f; b.z += dz * f; const fx = b.x - b.px, fz = b.z - b.pz; b.px = b.x - fx * 0.7; b.pz = b.z - fz * 0.7; }
          }
          // the claw's hub: a disc it cannot pass up through
          { const dx = b.x - (c.st.x + c.st.sx), dz = b.z - (c.st.z + c.st.sz), d = Math.hypot(dx, dz), hy = c.st.y - 0.04; if (d < 0.05 + b.r * 0.6 && b.y + b.r > hy - 0.02 && b.y < hy + 0.05) b.y = hy - 0.02 - b.r; }
        }
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
          const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz), m = a.r + b.r;
          if (d < m && d > 1e-6) { const f = (m - d) / d * 0.5; a.x -= dx * f; a.y -= dy * f; a.z -= dz * f; b.x += dx * f; b.y += dy * f; b.z += dz * f; }
        }
      }
      for (const b of P) if (b.y < FL - 0.25) { b.won = true; b.m.visible = false; if (c.onWin) c.onWin(b); }
    }
    function pose(c) {
      const st = c.st;
      for (const b of c.prizes) if (!b.won) { b.m.position.set(b.x, b.y, b.z); }
      c.bridge.position.z = st.z; c.trolley.position.set(st.x, TOP + 0.09, st.z);
      c.claw.position.set(st.x + st.sx, st.y, st.z + st.sz);
      const len = TOP + 0.06 - st.y; c.cable.scale.y = Math.max(0.01, len); c.cable.position.set(st.x + st.sx / 2, st.y + len / 2, st.z + st.sz / 2);
      for (const p of c.prongs) p.arm.rotation.z = -0.15 + st.open * 0.6;
    }
    // the claw's run: the gantry along (x) while the first button is held, back (z) while the second, then down, shut, up,
    // over the chute and open
    const SPEED = 0.16, DROP = 0.32;
    function clawStep(c, dt, hold1, hold2) {
      const st = c.st, prev = [st.x, st.z];
      st.t += dt;
      switch (st.phase) {
        case 'ready': if (hold1) { st.phase = 'along'; if (A.toy) A.toy('motor'); } break;
        case 'along': if (hold1) st.x = Math.min(HALF - 0.08, st.x + SPEED * dt); else { st.phase = 'wait2'; } if (st.x >= HALF - 0.08) st.phase = 'wait2'; break;
        case 'wait2': if (hold2) { st.phase = 'back'; if (A.toy) A.toy('motor', 0.8); } break;
        case 'back': if (hold2) st.z = Math.max(-HALF + 0.08, st.z - SPEED * dt); else { st.phase = 'down'; st.t = 0; st.open = 0; } if (st.z <= -HALF + 0.08) { st.phase = 'down'; st.t = 0; } break;
        case 'down': {
          st.open = Math.min(1, st.open + dt * 2.5);
          if (st.t < 0.5) break;
          st.y -= DROP * dt;
          // (it stops when a prong's tip meets a prize or the floor: the motor's slack felt, as a real one feels it)
          const tips = fingers(c).map(s => s.b), touch = tips.some(tp => tp[1] < FL + 0.012 || c.prizes.some(b => !b.won && Math.hypot(tp[0] - b.x, tp[1] - b.y, tp[2] - b.z) < b.r + 0.004));
          if (touch || st.y < FL + 0.21) { st.phase = 'close'; st.t = 0; if (A.toy) A.toy('claw'); }
          break;
        }
        case 'close': { // (the jaws close until they bite: the motor stalls where a prong meets a prize, as a real claw's does)
          const was = st.open; st.open = Math.max(0, st.open - dt / 0.8);
          if (bite(c)) st.open = was;
          if (st.t > 1.1) { st.phase = 'up'; st.t = 0; }
          break;
        }
        case 'up': st.y = Math.min(TOP, st.y + DROP * dt); if (st.y >= TOP) { st.phase = 'home'; st.t = 0; } break;
        case 'home': {
          const hx = HOLE.x0 + 0.13, hz = HOLE.z1 - 0.13, dx = hx - st.x, dz = hz - st.z, d = Math.hypot(dx, dz), step = SPEED * 1.2 * dt;
          if (d <= step) { st.x = hx; st.z = hz; st.phase = 'drop'; st.t = 0; } else { st.x += dx / d * step; st.z += dz / d * step; }
          if (Math.floor(st.t * 4) !== Math.floor((st.t - dt) * 4) && A.toy) A.toy('motor', 0.9);
          break;
        }
        case 'drop': st.open = Math.min(1, st.t / 0.4); if (st.t > 1.6) { st.open = 0; st.phase = 'over'; st.t = 0; } break;
        default: break;
      }
      // the claw on its cable: a damped pendulum the gantry's acceleration swings
      const ax = ((st.x - prev[0]) / Math.max(1e-4, dt) - st.vx) / Math.max(1e-4, dt), az = ((st.z - prev[1]) / Math.max(1e-4, dt) - st.vz) / Math.max(1e-4, dt);
      st.vx = (st.x - prev[0]) / Math.max(1e-4, dt); st.vz = (st.z - prev[1]) / Math.max(1e-4, dt);
      const L = Math.max(0.1, TOP + 0.06 - st.y), w2 = 9.8 / L;
      st.swx = (st.swx || 0) + (-w2 * st.sx - 2.2 * (st.swx || 0) - Math.max(-6, Math.min(6, ax)) * 0.35) * dt; st.sx += st.swx * dt;
      st.swz = (st.swz || 0) + (-w2 * st.sz - 2.2 * (st.swz || 0) - Math.max(-6, Math.min(6, az)) * 0.35) * dt; st.sz += st.swz * dt;
      st.sx = Math.max(-0.05, Math.min(0.05, st.sx)); st.sz = Math.max(-0.05, Math.min(0.05, st.sz));
      const n = Math.max(1, Math.min(6, Math.ceil(dt / (1 / 120))));
      for (let i = 0; i < n; i++) physics(c, dt / n);
      pose(c);
    }

    // ---------------------------------------------------------------- the booth
    function boothMake(s) {
      const g = new THREE.Group(); g.position.set(BOOTH.x, 0, BOOTH.z); g.rotation.y = -Math.PI / 2; s.add(g); // (its open side, +z, to the room's middle)
      const panel = tex(512, 512, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ffd6ec'); gr.addColorStop(0.5, '#cbb6ff'); gr.addColorStop(1, '#9fe8ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,255,255,0.75)'; for (let i = 0; i < 26; i++) { c.beginPath(); c.arc((i * 131) % w, (i * 197) % h, 6 + (i % 4) * 5, 0, 7); c.fill(); }
        c.fillStyle = '#3b1b5a'; c.font = '800 92px "Zalando Sans Expanded","Michroma","Public Sans",sans-serif'; c.textAlign = 'center'; c.fillText('PHOTO', w / 2, h * 0.42); c.fillText('STICKER', w / 2, h * 0.6);
        c.font = '700 64px "Hiragino Sans","Noto Sans JP","Yu Gothic",sans-serif'; c.fillStyle = '#ff3fa4'; c.fillText('プリ ★ 渋谷', w / 2, h * 0.8);
      });
      const pm = new THREE.MeshStandardMaterial({ map: panel, emissiveMap: panel, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.5 });
      const white = new THREE.MeshStandardMaterial({ color: 0xf6f4fa, roughness: 0.4 });
      mesh(box(1.6, 2.2, 0.06), pm, 0, 1.1, -0.85, g);                 // the back
      for (const sx of [-1, 1]) { const m = mesh(box(0.06, 2.2, 1.7), pm, sx * 0.8, 1.1, 0, g); }
      mesh(box(1.66, 0.12, 1.76), white, 0, 2.26, 0, g);               // the roof
      mesh(box(1.5, 0.03, 0.03), glow(0xffffff, 2.0), 0, 2.15, 0.82, g);
      // the curtain, half drawn: a hem of soft folds
      const cg = new THREE.PlaneGeometry(0.75, 1.5, 24, 1), cp = cg.attributes.position;
      for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 50) * 0.02);
      cg.computeVertexNormals();
      mesh(cg, new THREE.MeshStandardMaterial({ color: 0xff7fbf, roughness: 0.9, side: THREE.DoubleSide }), -0.38, 1.4, 0.86, g);
      // inside: the camera's face and its ring light, the backdrop on the back wall
      const lens = new THREE.Group(); lens.position.set(0, 1.5, 0.83); g.add(lens);
      mesh(new THREE.TorusGeometry(0.11, 0.018, 10, 32), glow(0xffffff, 2.4), 0, 0, 0, lens);
      mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 20), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.1 }), 0, 0, 0, lens).rotation.x = Math.PI / 2;
      const drop = mesh(new THREE.PlaneGeometry(1.5, 2.0), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, 1.15, -0.8, g);
      const light = new THREE.PointLight(0xffffff, 0, 3.5, 1.2); light.position.set(0, 1.7, 0.6); g.add(light);
      return { g, drop, light, lens };
    }
    const DROPS = [
      { id: 'neon', paint: (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a0f4a'); gr.addColorStop(1, '#0c1a3a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.lineWidth = 6; ['#ff4fd8', '#41e0ff', '#ffd84d'].forEach((s, i) => { c.strokeStyle = s; c.shadowColor = s; c.shadowBlur = 20; c.strokeRect(30 + i * 22, 30 + i * 22, w - 60 - i * 44, h - 60 - i * 44); }); } },
      { id: 'sakura', paint: (c, w, h) => { c.fillStyle = '#ffe6ef'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const x = (i * 83) % w, y = (i * 151) % h, r = 10 + (i % 3) * 6; c.fillStyle = i % 2 ? '#ffb3cf' : '#ff8fb8'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + Math.cos(k * 1.256) * r * 0.6, y + Math.sin(k * 1.256) * r * 0.6, r * 0.5, r * 0.3, k * 1.256, 0, 7); c.fill(); } } } },
      { id: 'crossing', paint: (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b2b5a'); gr.addColorStop(0.55, '#e07a5f'); gr.addColorStop(1, '#2b2b33'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.85)'; for (let i = 0; i < 9; i++) c.fillRect(i * w / 9 + 6, h * 0.78, w / 18, h * 0.22); c.fillStyle = 'rgba(255,240,200,0.8)'; for (let i = 0; i < 30; i++) c.fillRect((i * 67) % w, h * 0.2 + (i * 37) % (h * 0.35), 6, 10); } },
    ];
    const FRAMES = ['bluehour', 'neon', 'sakura'];
    const STAMPS = ['★', '♥', '渋谷', 'ハチ', '✿', '☆彡'];

    // ---------------------------------------------------------------- in the room: where you stand and what you do
    const SPOTS = {
      hall: { eye: [-0.2, 1.7, -0.45], look: [0.1, 1.2, -4.8], me: [0.75, 0, -1.7], face: Math.PI - 0.5 },
      crane: { eye: [-1.2, 1.66, -3.25], look: [-2.95, 1.15, -3.3], me: [-2.02, 0, -2.72], face: -Math.PI / 2 - 0.35 },
      booth: { eye: [-0.2, 1.68, -2.0], look: [2.6, 1.2, -3.75], me: [1.45, 0, -2.75], face: Math.PI / 2 + 0.25 },
    };
    function enter() {
      if (on) return;
      on = { phase: 'enter', t: 0, spot: 'hall', cam: null, booth: null, sheet: null };
      o.ui.mode(true);
      if (A.toy) A.toy('flap');
      o.ui.fade(true);
      o.ui.head(OEI18n.t('arcade.name'), '');
      o.ui.say(''); o.ui.buttons([]);
    }
    function inside() {
      if (!room) { room = makeRoom(); room.crane.onWin = b => win(b); }
      figure();
      on.phase = 'room'; on.t = 0; to('hall', true);
      o.ui.fade(false);
    }
    // you, in the room: a copy of the figure you walk as, in the clothes you wear, posed as the clip left it
    function figure() {
      if (room.me) { room.s.remove(room.me); room.me = null; }
      try {
        const src = player.rig && player.rig.root;
        if (!src || !THREE.SkeletonUtils) return;
        const me = THREE.SkeletonUtils.clone(src);
        me.position.set(0, 0, 0); me.rotation.set(0, 0, 0); me.visible = true; me.traverse(m => { m.visible = true; if (m.isMesh) m.frustumCulled = false; });
        me.traverse(m => { if (m.children.some(c => c.userData && c.userData.canopy)) m.visible = false; }); // (an umbrella opened against the street's rain is left at the door)
        const holder = new THREE.Group(); holder.add(me); room.s.add(holder); room.me = holder;
        const head = me.getObjectByName('Bip01_Head'); holder.userData.head = head; holder.userData.head0 = head ? head.quaternion.clone() : null;
      } catch (e) { console.warn('The game centre could not dress you:', e); }
    }
    function to(spot, snap) {
      on.spot = spot; on.tt = 0;
      const S = SPOTS[spot];
      if (room.me) { room.me.position.set(...S.me); room.me.rotation.y = S.face; room.me.visible = spot !== 'booth' || !on.booth; }
      if (snap || !on.cam) on.cam = { pos: new THREE.Vector3(...S.eye), look: new THREE.Vector3(...S.look) };
      if (spot === 'hall') { o.ui.head(OEI18n.t('arcade.name'), ''); o.ui.say(OEI18n.t('arcade.say.hall')); o.ui.buttons([{ label: OEI18n.t('arcade.btn.crane'), key: 'A', act: () => to('crane') }, { label: OEI18n.t('arcade.btn.booth'), key: 'D', act: () => to('booth') }, { label: OEI18n.t('arcade.btn.out'), key: 'Esc', act: leave }]); }
      if (spot === 'crane') craneIdle();
      if (spot === 'booth') boothIdle();
    }
    function craneIdle() {
      const c = room.crane, k = o.keep();
      o.ui.head(OEI18n.t('arcade.crane'), OEI18n.t('arcade.won', { n: Object.values(k.prizes || {}).reduce((a, b) => a + b, 0) }));
      o.ui.say(OEI18n.t('arcade.say.crane', { price: '¥100' }));
      o.ui.buttons([{ label: OEI18n.t('arcade.btn.play', { price: '¥100' }), key: 'E', primary: true, act: cranePlay }, { label: OEI18n.t('arcade.btn.back'), key: 'Esc', act: () => to('hall') }]);
      c.st.phase = 'idle';
    }
    function cranePlay() {
      const c = room.crane;
      if (c.st.phase !== 'idle' && c.st.phase !== 'over') return;
      if (!paid(100, 'crane')) return;
      if (A.toy) { A.toy('coin'); setTimeout(() => A.toy && A.toy('beep', 1.2), 220); }
      Object.assign(c.st, { phase: 'ready', t: 0, open: 0, y: TOP, x: HOLE.x0 + 0.13, z: HOLE.z1 - 0.13 });
      o.ui.say(o.touch ? OEI18n.t('arcade.say.claw_touch') : OEI18n.t('arcade.say.claw'));
      o.ui.buttons([{ label: '→', key: 'D', primary: true, hold: 'b1' }, { label: '↑', key: 'W', primary: true, hold: 'b2' }]);
    }
    // a go paid in coins from the walk's purse (pastimes.js coins, purse.js); short, said so and the go not given
    function paid(y, what) {
      if (!o.pay || o.pay(y, what)) return true;
      o.ui.say(OEI18n.t('arcade.say.short', { price: `¥${y}` }));
      return false;
    }
    let hold1 = false, hold2 = false, tall = false;
    function win(b) {
      const k = o.keep(); k.prizes = k.prizes || {}; k.prizes[b.kind] = (k.prizes[b.kind] || 0) + 1; o.save();
      if (A.toy) A.toy('prize');
      on.won = b.kind;
    }
    function craneDone() {
      const c = room.crane;
      if (on.won) { o.ui.say(OEI18n.t('arcade.say.won', { prize: OEI18n.t(`dyn.arcade.plush.${on.won}`) })); on.won = null; }
      else o.ui.say(OEI18n.t('arcade.say.missed'));
      // (a prize taken: a new one set in at the back, so the cabinet never runs dry)
      for (const b of c.prizes) if (b.won) { b.won = false; b.m.visible = true; b.x = b.px = 0.25; b.z = b.pz = -0.3; b.y = b.py = FL + 0.5; }
      o.ui.head(OEI18n.t('arcade.crane'), OEI18n.t('arcade.won', { n: Object.values(o.keep().prizes || {}).reduce((a, b) => a + b, 0) }));
      o.ui.buttons([{ label: OEI18n.t('arcade.btn.again', { price: '¥100' }), key: 'E', primary: true, act: cranePlay }, { label: OEI18n.t('arcade.btn.back'), key: 'Esc', act: () => to('hall') }]);
      c.st.phase = 'idle';
    }
    // ---- the booth
    function boothIdle() {
      on.booth = null;
      if (room.me) room.me.visible = true;
      o.ui.head(OEI18n.t('arcade.booth'), '');
      o.ui.say(OEI18n.t('arcade.say.booth'));
      o.ui.buttons([{ label: OEI18n.t('arcade.btn.shoot', { price: '¥400' }), key: 'E', primary: true, act: boothIn }, { label: OEI18n.t('arcade.btn.back'), key: 'Esc', act: () => to('hall') }]);
    }
    function boothIn() {
      if (!paid(400, 'booth')) return;
      on.booth = { phase: 'drop', drop: 0, shots: [], n: 0, t: 0, frame: 0, stamps: [[], [], [], []], stamp: 0 };
      if (A.toy) A.toy('coin');
      // you, inside, facing its lens
      const B = room.booth, me = room.me;
      if (me) { me.visible = true; const p = B.g.localToWorld(new THREE.Vector3(0, 0, -0.25)); me.position.copy(p); me.rotation.y = B.g.rotation.y; }
      setDrop(0);
      boothChoose();
    }
    function setDrop(i) {
      on.booth.drop = i;
      const B = room.booth; if (B.drop.material.map) B.drop.material.map.dispose();
      B.drop.material.map = tex(384, 512, DROPS[i].paint); B.drop.material.needsUpdate = true;
    }
    function boothChoose() {
      o.ui.head(OEI18n.t('arcade.booth'), OEI18n.t('arcade.booth.step', { n: 1, of: 3 }));
      o.ui.say(OEI18n.t('arcade.say.drop'));
      o.ui.buttons(DROPS.map((d, i) => ({ label: OEI18n.t(`dyn.arcade.drop.${d.id}`), primary: i === on.booth.drop, act: () => { setDrop(i); boothChoose(); } })).concat([{ label: OEI18n.t('arcade.btn.start'), key: 'E', primary: true, act: boothShoot }]));
    }
    function boothShoot() {
      const b = on.booth; b.phase = 'count'; b.t = 0; b.n = 0; b.shots = []; b.beep = -1;
      o.ui.head(OEI18n.t('arcade.booth'), OEI18n.t('arcade.booth.step', { n: 2, of: 3 }));
      o.ui.buttons([]);
    }
    // the booth's shot: its lens, your face, the pose of the shot
    function boothCam() {
      const B = room.booth, p = B.g.localToWorld(new THREE.Vector3(0, 1.5, 0.75)), l = B.g.localToWorld(new THREE.Vector3(0, 1.38, -0.3));
      return { pos: p, look: l };
    }
    const POSES = [[0, 0], [0.32, 0.18], [-0.3, -0.16], [0.1, 0.3]];
    function posed(n) {
      const me = room.me; if (!me) return;
      const B = room.booth; me.rotation.y = B.g.rotation.y + POSES[n][0];
      const h = me.userData.head, q0 = me.userData.head0;
      if (h && q0) { h.quaternion.copy(q0); h.rotateX(POSES[n][1] * 0.6); }
    }
    function capture() {
      const R = o.renderer, w = 384, h = 480, rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
      const cam = new THREE.PerspectiveCamera(34, w / h, 0.05, 20), c = boothCam(); cam.position.copy(c.pos); cam.lookAt(c.look);
      const was = R.getRenderTarget(), tm = R.toneMapping; R.setRenderTarget(rt); R.toneMapping = THREE.ACESFilmicToneMapping; R.clear();
      R.render(room.s, cam);
      const px = new Uint8Array(w * h * 4); R.readRenderTargetPixels(rt, 0, 0, w, h, px);
      R.setRenderTarget(was); R.toneMapping = tm; rt.dispose();
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), img = g.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((h - 1 - y) * w + x) * 4, d = (y * w + x) * 4; for (let k = 0; k < 3; k++) { const v = px[s + k] / 255; img.data[d + k] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); } img.data[d + 3] = 255; }
      g.putImageData(img, 0, 0);
      // the booth's own grade: skin brightened and smoothed, as these machines do
      const out = document.createElement('canvas'); out.width = w; out.height = h; const go = out.getContext('2d');
      go.filter = 'brightness(1.04) contrast(1.05) saturate(1.1) blur(0.35px)'; go.drawImage(cv, 0, 0);
      return out;
    }
    function boothDecorate() {
      const b = on.booth; b.phase = 'decorate';
      o.ui.head(OEI18n.t('arcade.booth'), OEI18n.t('arcade.booth.step', { n: 3, of: 3 }));
      o.ui.say(o.touch ? OEI18n.t('arcade.say.stamp_touch') : OEI18n.t('arcade.say.stamp'));
      sheetUi(true);
      decoButtons();
    }
    function decoButtons() {
      const b = on.booth;
      o.ui.buttons([{ label: OEI18n.t('arcade.btn.frame', { name: OEI18n.t(`dyn.arcade.frame.${FRAMES[b.frame]}`) }), act: () => { b.frame = (b.frame + 1) % FRAMES.length; drawSheet(); decoButtons(); } },
        { label: OEI18n.t('arcade.btn.stamp', { s: STAMPS[b.stamp] }), act: () => { b.stamp = (b.stamp + 1) % STAMPS.length; decoButtons(); } },
        { label: OEI18n.t('arcade.btn.print'), key: 'E', primary: true, act: boothPrint }]);
    }
    // the sheet: the four shots two by two in their frame, the stamps where they were put, the date and the place
    function drawSheet() {
      const b = on.booth, c = on.sheet; if (!c) return;
      const g = c.getContext('2d'), W = c.width, H = c.height, fr = FRAMES[b.frame];
      const bg = { bluehour: ['#1b2b5a', '#e8a87c'], neon: ['#2a0f4a', '#41e0ff'], sakura: ['#ffd6e6', '#ff8fb8'] }[fr];
      const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      const pad = 28, cw = (W - pad * 3) / 2, ch = cw * 480 / 384;
      b.shots.forEach((s, i) => {
        const x = pad + (i % 2) * (cw + pad), y = 70 + Math.floor(i / 2) * (ch + pad);
        g.save(); g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 12; g.fillRect(x - 6, y - 6, cw + 12, ch + 12); g.restore();
        g.drawImage(s, x, y, cw, ch);
        for (const st of b.stamps[i]) { g.save(); g.font = `700 ${Math.round(cw * 0.16)}px "Hiragino Sans","Noto Sans JP",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = '#fff'; g.fillStyle = st.c; g.strokeText(st.s, x + st.x * cw, y + st.y * ch); g.fillText(st.s, x + st.x * cw, y + st.y * ch); g.restore(); }
        b.rects = b.rects || []; b.rects[i] = [x, y, cw, ch];
      });
      g.fillStyle = fr === 'sakura' ? '#5a1838' : '#fff'; g.font = '700 30px "Zalando Sans Expanded","Michroma","Public Sans",sans-serif'; g.textAlign = 'left'; g.fillText('SHIBUYA', pad, 48);
      g.font = '500 22px "JetBrains Mono",monospace'; g.textAlign = 'right'; const d = new Date(); g.fillText(`${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} · 夜光`, W - pad, 46);
    }
    function sheetUi(show) {
      let el = o.stage.querySelector('#gp-sheet');
      if (!el) {
        el = document.createElement('div'); el.id = 'gp-sheet'; el.className = 'gp-sheet';
        el.innerHTML = '<canvas width="860" height="1180"></canvas>';
        o.stage.querySelector('#g-pastime').appendChild(el);
        el.querySelector('canvas').addEventListener('pointerdown', e => {
          const b = on && on.booth; if (!b || b.phase !== 'decorate') return;
          const c = e.currentTarget, r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * c.width, y = (e.clientY - r.top) / r.height * c.height;
          (b.rects || []).forEach((q, i) => { if (x > q[0] && x < q[0] + q[2] && y > q[1] && y < q[1] + q[3]) { b.stamps[i].push({ s: STAMPS[b.stamp], x: (x - q[0]) / q[2], y: (y - q[1]) / q[3], c: ['#ff3fa4', '#ffcc33', '#41b8ff', '#7c4dff'][b.stamps[i].length % 4] }); if (A.toy) A.toy('beep', 1.5); drawSheet(); } });
        });
      }
      el.hidden = !show;
      if (show) { on.sheet = el.querySelector('canvas'); drawSheet(); } else on.sheet = null;
    }
    function boothPrint() {
      const b = on.booth, c = on.sheet; if (!c) return;
      if (A.shutter) A.shutter();
      o.stage.classList.remove('flash'); void o.stage.offsetWidth; o.stage.classList.add('flash');
      const name = `blue-hour-sticker-${new Date().toISOString().slice(0, 10)}.png`;
      // (saved now, inside the press, as the photo mode saves: a download started later can be blocked)
      const a = document.createElement('a');
      try { a.href = c.toDataURL('image/png'); a.download = name; document.body.appendChild(a); a.click(); a.remove(); } catch (e) { /* the sheet stays on the screen */ }
      const k = o.keep(); k.sheets = (k.sheets || 0) + 1;
      // (a small copy of the sheet kept, a few kilobytes, for the shelf at home: furnish.js keepsakes)
      try { const q = document.createElement('canvas'); q.width = 180; q.height = Math.round(180 * c.height / c.width); q.getContext('2d').drawImage(c, 0, 0, q.width, q.height); k.sheetImg = q.toDataURL('image/jpeg', 0.8); } catch (e) { /* a sheet that cannot be read back stays off the shelf */ }
      o.save();
      b.phase = 'printed';
      o.ui.say(OEI18n.t('arcade.say.printed', { name }));
      o.ui.buttons([{ label: OEI18n.t('arcade.btn.again', { price: '¥400' }), key: 'E', primary: true, act: () => { sheetUi(false); boothIn(); } }, { label: OEI18n.t('arcade.btn.back'), key: 'Esc', act: () => { sheetUi(false); to('booth'); } }]);
    }
    function leave() {
      if (!on) return;
      on.phase = 'leave'; on.t = 0; o.ui.fade(true); o.ui.buttons([]); o.ui.say('');
      if (room) sheetUi(false);
    }
    function out() {
      { const P = o.purse && o.purse(); if (P) P.hide(); }
      on = null; o.ui.fade(false); o.ui.mode(false);
      if (o.done) o.done();
    }

    // ---------------------------------------------------------------- each frame
    function update(dt, k) {
      night(k);
      if (doors) doors.update(dt, on && on.phase === 'enter' && ext ? [{ x: 0, y: 0, z: 0, speed: 0 }] : []);
      if (!on) return;
      on.t += dt;
      if (on.phase === 'enter' && on.t > 0.55) inside();
      if (on.phase === 'leave' && on.t > 0.5) { out(); return; }
      if (!room || on.phase !== 'room') return;
      on.tt = (on.tt || 0) + dt;
      const S = SPOTS[on.spot], c = room.crane;
      // the crane, always running (its prizes settle, its claw finishes a run even as you walk away)
      const playing = on.spot === 'crane' && c.st.phase !== 'idle';
      clawStep(c, Math.min(dt, 1 / 20), playing && (hold1 || keys.has('KeyD') || keys.has('ArrowRight')), playing && (hold2 || keys.has('KeyW') || keys.has('ArrowUp')));
      if (c.st.phase === 'over') craneDone();
      if (on.spot === 'crane' && c.st.phase === 'down' && !on.going) { on.going = true; o.ui.say(OEI18n.t('arcade.say.going')); o.ui.buttons([]); }
      if (c.st.phase === 'idle' || c.st.phase === 'ready') on.going = false;
      if (on.spot === 'crane' && c.st.phase === 'wait2') { /* (the first button let go: the second's turn) */ }
      // the booth's count, shot by shot
      const b = on.booth;
      if (b && b.phase === 'count') {
        b.t += dt;
        const left = 3 - Math.floor(b.t);
        if (left !== b.beep && left > 0) { b.beep = left; if (A.toy) A.toy('beep', 1); o.ui.say(OEI18n.t('arcade.say.count', { n: left, shot: b.n + 1, of: 4 })); posed(b.n); }
        if (b.t >= 3) {
          room.booth.light.intensity = 7; if (A.shutter) A.shutter();
          b.shots.push(capture());
          room.booth.light.intensity = 0;
          o.stage.classList.remove('flash'); void o.stage.offsetWidth; o.stage.classList.add('flash');
          b.n++; b.t = 0; b.beep = -1;
          if (b.n >= 4) boothDecorate();
        }
      }
      // the camera: eased to the spot's, or for the booth's count, its own lens
      const want = b && (b.phase === 'count' || b.phase === 'drop') ? boothCam() : { pos: new THREE.Vector3(...S.eye), look: new THREE.Vector3(...S.look) };
      if (on.spot === 'crane' && c.st.phase !== 'idle') { if (tall) want.pos.set(-0.85, 1.62, -3.3); else want.pos.set(-1.5, 1.55, -3.3); want.look.set(-2.95, 1.18, -3.3); } // (a phone held upright: further back, the cabinet's height in its narrow frame) // (square on to the glass, the whole cabinet's inside in the frame)
      const kk = Math.min(1, dt * 3.2);
      on.cam.pos.lerp(want.pos, kk); on.cam.look.lerp(want.look, kk);
    }
    function overlay(renderer, cam) {
      if (!on || !room || on.phase !== 'room') return;
      tall = cam.aspect < 1;
      const C = room.cam; C.fov = cam.aspect < 1 ? 66 : 52; C.aspect = cam.aspect; C.updateProjectionMatrix();
      C.position.copy(on.cam.pos); C.lookAt(on.cam.look);
      const tm = renderer.toneMapping, ex = renderer.toneMappingExposure;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
      renderer.setRenderTarget(null); renderer.clear(); renderer.render(room.s, C);
      renderer.toneMapping = tm; renderer.toneMappingExposure = ex;
    }
    function key(code, down) {
      if (down) keys.add(code); else keys.delete(code);
      if (!on || !down || on.phase !== 'room') return true;
      const c = room.crane, b = on.booth;
      if (code === 'Escape') { if (b && b.phase === 'decorate') return true; if (on.spot === 'hall') leave(); else if (on.spot === 'crane' && c.st.phase !== 'idle') return true; else { if (b) sheetUi(false); to('hall'); } return true; }
      if (on.spot === 'hall') { if (code === 'KeyA' || code === 'ArrowLeft') to('crane'); if (code === 'KeyD' || code === 'ArrowRight') to('booth'); return true; }
      if (on.spot === 'crane' && (code === 'KeyE' || code === 'Enter' || code === 'Space') && c.st.phase === 'idle') { cranePlay(); return true; }
      if (on.spot === 'booth' && (code === 'KeyE' || code === 'Enter')) { if (!b) boothIn(); else if (b.phase === 'drop') boothShoot(); else if (b.phase === 'decorate') boothPrint(); return true; }
      return true;
    }
    function hold(which, v) { if (which === 'b1') hold1 = v; if (which === 'b2') hold2 = v; }
    function letGo() {
      if (room) { room.s.traverse(m => { if (m.isMesh) { m.geometry.dispose(); } }); room = null; }
      ext = null; doors = null; on = null;
    }
    return {
      exterior, near, enter, leave, update, overlay, key, hold, letGo,
      get on() { return !!on; }, get covers() { return !!on && on.phase === 'room'; }, get spot() { return on ? on.spot : null; },
      get crane() { return room ? room.crane : null; }, get booth() { return on ? on.booth : null; }, get ext() { return ext; }, to: s => on && room && to(s), craneOver: () => craneDone(),
      street: () => (ext ? { at: ext.at, n: ext.n, z: ext.z } : null),
    };
  }
  return { create, plush };
})();
