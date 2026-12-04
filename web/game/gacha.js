// The capsule machines of Center Gai, and what comes out of them (docs/PASTIMES.md). Everything here is made in three.js
// from primitives, when the walk first comes near them (pastimes.js): two stacked rows of machines at a shopfront, the
// capsules piled in their windows, and two series of six miniatures of Shibuya, each a few centimetres tall and modelled
// to be looked at from a hand's length, as a real capsule toy is: painted PVC, its seams and a clear coat.
//
// Nothing here is a likeness of any maker's machine or toy. The machine is the common form of the type (a clear window
// over a coin plate, a crank, a chute with a flap); the series and their art are this game's own.
//
//   OEGacha.SERIES                 the two series: id, price, kinds (ids), rare (the one in a dozen), colours
//   OEGacha.mini(id)               a miniature on its little base, a THREE.Group, in metres (about 5 cm tall)
//   OEGacha.capsule(colour)        { group, top, bottom, band }: a 65 mm capsule, its halves apart by moving `top`
//   OEGacha.unit(series, renderer) { group, crank, flap, out (the tray's point, local), glow[] }: one machine, 44 cm wide
//   OEGacha.draw(series, rnd)      a kind drawn as a real machine draws it: one capsule of the pile, the rare one a dozen
'use strict';
window.OEGacha = (function () {
  const SERIES = [
    { id: 'crossing', price: 300, kinds: ['dog', 'taxi', 'signal', 'pigeon', 'umbrella', 'vending'], rare: 'dog', body: 0x1d3b8c, trim: 0xf2c230, caps: [0xe94b3c, 0x2f8fd8, 0xf2c230, 0x37b36b, 0xf28cb8, 0xf7f3ea] },
    { id: 'night', price: 300, kinds: ['ramen', 'lantern', 'koban', 'cat', 'crow', 'train'], rare: 'train', body: 0x7d1f3c, trim: 0x9fe3ff, caps: [0x5b3fd1, 0xe0408c, 0x1fb6c9, 0x2b2b33, 0xf28a2e, 0xb7e04a] },
  ];
  const KINDS = SERIES.flatMap(s => s.kinds);
  const seriesOf = id => SERIES.find(s => s.kinds.includes(id));
  // a draw: the rare one is one capsule in twelve, the rest share what is left (a machine's pile, not a rigged chance)
  function draw(series, rnd = Math.random) {
    const r = rnd();
    if (r < 1 / 12) return series.rare;
    const rest = series.kinds.filter(k => k !== series.rare);
    return rest[Math.min(rest.length - 1, Math.floor((r - 1 / 12) / (11 / 12) * rest.length))];
  }

  // ------------------------------------------------------------------ materials (cached: a row shares them)
  const M = {};
  // painted PVC: a soft clear coat over a matt paint, the way a capsule toy catches a shop's light
  function pvc(c, rough = 0.5, coat = 0.45) {
    const k = `p${c}.${rough}.${coat}`;
    return M[k] || (M[k] = new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, metalness: 0, clearcoat: coat, clearcoatRoughness: 0.35 }));
  }
  function std(c, rough = 0.6, metal = 0, o = {}) {
    const k = `s${c}.${rough}.${metal}.${JSON.stringify(o)}`;
    return M[k] || (M[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: rough, metalness: metal }, o)));
  }
  function glow(c, k = 1) { const key = `g${c}.${k}`; return M[key] || (M[key] = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: k, roughness: 0.4 })); }
  const clear = (c = 0xffffff, op = 0.28) => { const k = `c${c}.${op}`; return M[k] || (M[k] = new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.05, metalness: 0, transparent: true, opacity: op, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05 })); };

  // ------------------------------------------------------------------ shapes (centimetres; the miniature is scaled at the end)
  const add = (g, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    if (s) { if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(s[0], s[1], s[2]); }
    m.castShadow = true; g.add(m); return m;
  };
  const sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
  const cyl = (r0, r1, h, n = 20) => new THREE.CylinderGeometry(r0, r1, h, n);
  const cone = (r, h, n = 14) => new THREE.ConeGeometry(r, h, n);
  // a box with rounded edges and corners (an extruded rounded rectangle with a bevel): the miniatures' and the machines'
  function rbox(w, h, d, r = 0.15, seg = 3) {
    r = Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3);
    const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r, W = w - 2 * r, H = h - 2 * r;
    s.moveTo(x, y - r); s.lineTo(x + W, y - r); s.quadraticCurveTo(x + W + r, y - r, x + W + r, y);
    s.lineTo(x + W + r, y + H); s.quadraticCurveTo(x + W + r, y + H + r, x + W, y + H + r);
    s.lineTo(x, y + H + r); s.quadraticCurveTo(x - r, y + H + r, x - r, y + H); s.lineTo(x - r, y); s.quadraticCurveTo(x - r, y - r, x, y - r);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(1e-3, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.999, bevelSegments: seg, curveSegments: seg * 2 });
    g.translate(0, 0, -(d - 2 * r) / 2); g.computeVertexNormals();
    return g;
  }
  const lathe = (pts, n = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
  const tube = (pts, r, n = 24, rs = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), n, r, rs, false);
  // a canvas as a texture (sRGB, mipmapped): the decals the miniatures and the machines carry
  function paint(w, h, fn) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding;
    return t;
  }

  // ------------------------------------------------------------------ the miniatures (cm, feet at y = 0, facing +z)
  const MINI = {
    // a faithful dog, an Akita seated as he waited at the station: cream, his chest paler, the left ear down as his was
    dog(g) {
      const fur = pvc(0xdcc39a, 0.62), pale = pvc(0xf1e4c8, 0.62), dark = pvc(0x2a1f19, 0.3, 0.8);
      add(g, sph(1.35), fur, 0, 1.55, -0.35, -0.5, 0, 0, [1, 1.25, 1.05]);                  // the body, sitting upright
      add(g, sph(1.0), pale, 0, 1.75, 0.45, -0.3, 0, 0, [0.85, 1.2, 0.7]);                   // the chest
      for (const s of [-1, 1]) {
        add(g, sph(0.85), fur, s * 0.85, 0.75, -0.55, 0, 0, 0, [0.8, 0.9, 1.25]);            // the haunches
        add(g, cyl(0.3, 0.26, 1.7, 12), fur, s * 0.52, 0.85, 0.65, 0.08);                    // the forelegs
        add(g, sph(0.34, 12, 8), pale, s * 0.52, 0.12, 0.85, 0, 0, 0, [1, 0.55, 1.4]);       // the paws
        add(g, sph(0.36, 12, 8), fur, s * 0.95, 0.12, 0.05, 0, 0, 0, [0.9, 0.5, 1.5]);       // the hind feet
      }
      const head = new THREE.Group(); head.position.set(0, 3.35, 0.35); g.add(head);
      add(head, sph(0.95), fur, 0, 0, 0, 0, 0, 0, [1.05, 0.95, 1]);
      add(head, cyl(0.42, 0.55, 1.0, 14), pale, 0, -0.2, 0.85, Math.PI / 2);                // the muzzle
      add(head, sph(0.17, 10, 8), dark, 0, -0.08, 1.38);                                      // the nose
      for (const s of [-1, 1]) add(head, sph(0.11, 10, 8), dark, s * 0.38, 0.18, 0.78);       // the eyes
      add(head, cone(0.38, 0.85, 10), fur, 0.55, 0.85, -0.05, 0.1, 0, -0.32);                 // the right ear, up
      add(head, cone(0.38, 0.85, 10), fur, -0.72, 0.5, 0.05, 0.25, 0, 1.25);                  // the left ear, down
      add(g, new THREE.TorusGeometry(0.55, 0.26, 10, 18, Math.PI * 1.6), fur, 0, 2.55, -1.55, 0.2, 0.6, 0); // the curled tail
      add(g, new THREE.TorusGeometry(0.9, 0.12, 8, 24), pvc(0x8c2f28, 0.5), 0, 2.75, 0.3, Math.PI / 2 - 0.35); // a red collar
      return { base: 0x77736c, h: 4.4 };
    },
    // a taxi of the city's fleet in this game's own livery: indigo, a gold line, the roof lamp, high and square
    taxi(g) {
      const body = pvc(0x1c2452, 0.32, 0.9), glass = std(0x0c1016, 0.12, 0.2), chrome = std(0xdadde2, 0.2, 1), black = std(0x111111, 0.8), gold = pvc(0xd9a933, 0.35, 0.8);
      add(g, rbox(3.0, 1.15, 6.4, 0.35), body, 0, 1.15, 0);                                    // the lower body
      add(g, rbox(2.75, 1.05, 4.2, 0.3), body, 0, 2.15, -0.45);                                // the cabin
      add(g, rbox(2.8, 0.75, 4.0, 0.25), glass, 0, 2.2, -0.45);                                // its glass, all round
      add(g, rbox(3.04, 0.12, 6.0, 0.05), gold, 0, 1.45, 0);                                   // the gold line
      add(g, rbox(0.9, 0.42, 0.42, 0.08), glow(0xffe7a0, 0.6), 0, 2.85, -0.1);                  // the roof lamp
      for (const s of [-1, 1]) {
        add(g, rbox(0.62, 0.28, 0.1, 0.05), glow(0xfff4dc, 0.8), s * 0.95, 1.25, 3.2);          // the headlamps
        add(g, rbox(0.55, 0.22, 0.1, 0.05), glow(0xc0151d, 0.6), s * 1.0, 1.3, -3.2);           // the tail lamps
        add(g, rbox(0.1, 0.25, 0.5, 0.05), chrome, s * 1.52, 1.9, 1.1);                          // the mirrors
        for (const z of [-2.0, 2.0]) {
          add(g, cyl(0.62, 0.62, 0.42, 20), black, s * 1.3, 0.62, z, 0, 0, Math.PI / 2);         // a tyre
          add(g, cyl(0.36, 0.36, 0.44, 16), chrome, s * 1.31, 0.62, z, 0, 0, Math.PI / 2);       // its wheel
        }
      }
      add(g, rbox(2.2, 0.32, 0.12, 0.05), chrome, 0, 0.95, 3.22);                               // the grille
      return { base: 0x3b3e45, h: 3.2, w: 3.4 };
    },
    // the walk signal at the crossing: the man walking lit green under the red, on a grey post, a visor over each
    signal(g) {
      const grey = pvc(0x8a8f96, 0.55), box = pvc(0x24272b, 0.5), lit = paint(64, 64, (c, w, h) => {
        c.fillStyle = '#0d3b22'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#8affc0'; c.beginPath(); c.arc(32, 14, 5.5, 0, 7); c.fill(); // a walking figure: the head, the body, the stride
        c.lineCap = 'round'; c.strokeStyle = '#8affc0'; c.lineWidth = 7;
        c.beginPath(); c.moveTo(32, 23); c.lineTo(30, 38); c.lineTo(22, 54); c.moveTo(30, 38); c.lineTo(40, 53); c.moveTo(31, 26); c.lineTo(20, 35); c.moveTo(31, 26); c.lineTo(41, 33); c.stroke();
      }), red = paint(64, 64, (c, w, h) => {
        c.fillStyle = '#2a0a0a'; c.fillRect(0, 0, w, h); c.fillStyle = '#4d1414'; c.beginPath(); c.arc(32, 14, 5.5, 0, 7); c.fill(); c.fillRect(25, 22, 14, 22); c.fillRect(25, 42, 5, 14); c.fillRect(34, 42, 5, 14);
      });
      add(g, cyl(0.28, 0.32, 4.6, 14), grey, 0, 2.3, -0.25);                                    // the post
      add(g, rbox(1.75, 3.1, 0.95, 0.15), box, 0, 3.6, 0.35);                                     // the head
      const face = (tex, y, on) => {
        add(g, new THREE.PlaneGeometry(1.3, 1.3), on ? new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.3 }) : std(0xffffff, 0.35, 0, { map: tex }), 0, y, 0.84);
        add(g, cyl(0.78, 0.78, 0.5, 18, 1), box, 0, y + 0.35, 1.05, Math.PI / 2, 0, 0, [1, 1, 0.25]); // the visor
      };
      face(red, 4.35, false); face(lit, 2.85, true);
      return { base: 0x6f7378, h: 5.2 };
    },
    // a pigeon of the square, its neck green and violet, a bar on each wing
    pigeon(g) {
      const grey = pvc(0x9aa1ab, 0.6), slate = pvc(0x5c6470, 0.55), neck = new THREE.MeshPhysicalMaterial({ color: 0x4d7a63, roughness: 0.35, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 0.6, sheen: 0.4, sheenColor: new THREE.Color(0x8a5bb0) }), pink = pvc(0xd77c84, 0.5), dark = pvc(0x1d1d22, 0.4);
      add(g, sph(1.3), grey, 0, 1.6, -0.1, 0.25, 0, 0, [0.95, 0.85, 1.5]);                       // the body
      add(g, sph(0.82), neck, 0, 2.4, 0.95, 0, 0, 0, [0.95, 1.05, 0.9]);                         // the breast and neck
      add(g, sph(0.62), slate, 0, 3.05, 1.25);                                                    // the head
      add(g, cone(0.14, 0.55, 8), dark, 0, 2.98, 1.92, Math.PI / 2);                              // the beak
      add(g, sph(0.12, 8, 6), pvc(0xf2f0e8, 0.4), 0, 3.12, 1.72);                                 // the cere
      for (const s of [-1, 1]) {
        add(g, sph(0.1, 8, 6), pvc(0xd65a1d, 0.3, 0.9), s * 0.4, 3.15, 1.5);                        // the orange eye
        add(g, sph(1.0), slate, s * 0.75, 1.85, -0.25, 0.2, s * 0.12, 0, [0.35, 0.75, 1.45]);         // the wings
        for (const z of [-0.55, -0.05]) add(g, rbox(0.08, 0.22, 0.9, 0.04), dark, s * 1.08, 1.75, z, 0.2, s * 0.12);  // the bars
        add(g, cyl(0.09, 0.09, 0.75, 6), pink, s * 0.35, 0.45, 0.25);                               // the legs
        for (const a of [-0.5, 0, 0.5]) add(g, cyl(0.06, 0.05, 0.6, 5), pink, s * 0.35 + Math.sin(a) * 0.25, 0.08, 0.5 + Math.cos(a) * 0.2, Math.PI / 2, a); // the toes
      }
      add(g, rbox(1.2, 0.25, 1.9, 0.1), slate, 0, 1.25, -1.9, -0.3);                               // the tail
      add(g, rbox(1.22, 0.27, 0.3, 0.05), dark, 0, 1.0, -2.75, -0.3);                               // its dark end
      return { base: 0x8e8a82, h: 3.6 };
    },
    // a clear umbrella from the convenience store, opened, its eight ribs and white tips, wet with rain
    umbrella(g) {
      const ribs = 8, canopy = new THREE.Group(); canopy.position.set(0, 4.0, 0); canopy.rotation.set(-0.35, 0, 0.18); g.add(canopy);
      const prof = []; for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push([Math.sin(t * 1.25) * 2.9, Math.cos(t * 1.25) * 1.2 - 0.2]); }
      const cg = lathe(prof, ribs * 4);
      // scallop the canopy between its ribs: each panel droops a little between two ribs, as cloth does
      const p = cg.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, p.getY(i) - Math.abs(Math.sin(a * ribs / 2)) * 0.12 * (r / 2.9)); }
      cg.computeVertexNormals();
      add(canopy, cg, new THREE.MeshPhysicalMaterial({ color: 0xf4f8fb, roughness: 0.08, transmission: 0, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 }));
      const white = pvc(0xf6f6f2, 0.35);
      for (let i = 0; i < ribs; i++) {
        const a = i / ribs * Math.PI * 2, pts = prof.map(([r, y]) => [Math.cos(a) * r * 0.995, y - 0.02, Math.sin(a) * r * 0.995]);
        add(canopy, tube(pts, 0.045, 12, 5), std(0xc9cdd2, 0.3, 0.8));
        add(canopy, sph(0.12, 8, 6), white, pts[10][0], pts[10][1], pts[10][2]);                    // the rib's tip
      }
      add(canopy, cyl(0.07, 0.07, 4.2, 8), std(0xc9cdd2, 0.3, 0.8), 0, -1.1, 0);                      // the shaft
      add(canopy, cone(0.22, 0.45, 10), white, 0, 1.2, 0);                                             // the top
      const hk = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; hk.push([0.45 - Math.cos(a) * 0.45, -3.2 - Math.sin(a) * 0.55, 0]); }
      add(canopy, tube([[0, -2.6, 0], [0, -3.2, 0]].concat(hk.slice(1)), 0.16, 24, 8), white);          // the crook handle
      const drop = clear(0xffffff, 0.55);
      for (let i = 0; i < 9; i++) { const a = i * 2.39, r = 0.8 + (i % 3) * 0.65, y = Math.cos(r / 2.9 * 1.25) * 1.2 - 0.05; add(canopy, sph(0.09 + (i % 2) * 0.04, 8, 6), drop, Math.cos(a) * r, y, Math.sin(a) * r, 0, 0, 0, [1, 0.6, 1]); }
      return { base: 0x4a5058, h: 5.2 };
    },
    // a drinks machine at a corner: white, its top band blue, three rows of cans lit behind glass, the pocket below
    vending(g) {
      const white = pvc(0xeeeeea, 0.4), blue = pvc(0x1f5fb8, 0.35), dark = pvc(0x22252a, 0.5);
      add(g, rbox(2.6, 4.6, 1.8, 0.12), white, 0, 2.3, 0);
      add(g, rbox(2.62, 0.55, 1.82, 0.1), blue, 0, 4.35, 0);
      add(g, rbox(2.2, 2.2, 0.1, 0.05), glow(0xeef4ff, 0.55), 0, 3.0, 0.88);                       // the lit window
      const can = [0xd93a2f, 0x2b7de0, 0xf2b630, 0x37a35b, 0xffffff, 0x6b3fa0, 0xe86f2c];
      for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) {
        add(g, cyl(0.14, 0.14, 0.52, 10), pvc(can[(r * 6 + i * 5) % can.length], 0.3, 0.9), -0.85 + i * 0.34, 2.25 + r * 0.66, 0.98);
        add(g, rbox(0.2, 0.08, 0.06, 0.02), glow(i % 3 ? 0x7fe08a : 0xff7a70, 0.8), -0.85 + i * 0.34, 1.93 + r * 0.66, 0.95); // its button
      }
      add(g, rbox(0.5, 0.75, 0.08, 0.04), dark, 0.75, 1.35, 0.9);                                   // the coin plate
      add(g, rbox(1.7, 0.5, 0.2, 0.06), dark, -0.25, 0.55, 0.85);                                   // the pocket
      return { base: 0x5c5f63, h: 4.7 };
    },
    // a bowl of ramen: the red bowl with its meander, the broth, noodles, chashu, naruto, a soft egg, nori, spring onion
    ramen(g) {
      const band = paint(256, 32, (c, w, h) => {
        c.fillStyle = '#b5241c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f7efe3'; c.lineWidth = 3;
        c.beginPath(); for (let x = 0; x < w; x += 16) { c.moveTo(x, 24); c.lineTo(x, 8); c.lineTo(x + 12, 8); c.lineTo(x + 12, 20); c.lineTo(x + 5, 20); c.lineTo(x + 5, 13); } c.stroke();
      });
      band.wrapS = THREE.RepeatWrapping;
      const bowlG = lathe([[0.01, 0], [1.2, 0], [1.25, 0.35], [2.6, 1.45], [3.05, 2.4], [2.92, 2.42], [2.48, 1.6], [1.1, 0.55], [0.01, 0.55]], 40);
      add(g, bowlG, new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: band, roughness: 0.25, clearcoat: 0.9 }));
      add(g, cyl(2.82, 2.82, 0.05, 40), pvc(0xd9a35f, 0.15, 1), 0, 2.05, 0);                         // the broth
      const noodle = pvc(0xf0d48a, 0.45);
      for (let i = 0; i < 14; i++) { const a = i * 0.9, r = 0.4 + (i % 4) * 0.45; const pts = []; for (let k = 0; k < 6; k++) pts.push([Math.cos(a + k * 0.5) * (r + k * 0.12), 2.1 + Math.sin(k * 1.7 + i) * 0.06, Math.sin(a + k * 0.5) * (r + k * 0.12)]); add(g, tube(pts, 0.07, 18, 5), noodle); }
      add(g, cyl(0.95, 0.95, 0.22, 24), pvc(0xa8644a, 0.5), -0.9, 2.2, -0.6, 0.15, 0, 0.1);           // the chashu
      add(g, new THREE.TorusGeometry(0.88, 0.09, 6, 24), pvc(0xe8c9a7, 0.6), -0.9, 2.32, -0.6, Math.PI / 2 + 0.15, 0, 0.1);
      const naruto = paint(64, 64, (c) => { c.fillStyle = '#fbf6ee'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#e04b7c'; c.lineWidth = 3.5; c.beginPath(); for (let t = 0; t < 14; t += 0.1) c.lineTo(32 + Math.cos(t) * t * 2, 32 + Math.sin(t) * t * 2); c.stroke(); });
      add(g, cyl(0.55, 0.55, 0.16, 24), [std(0xfbf6ee, 0.5), new THREE.MeshStandardMaterial({ map: naruto, roughness: 0.5 }), std(0xfbf6ee, 0.5)], 0.95, 2.22, -0.5, 0.25);
      add(g, sph(0.62, 18, 12, 0), pvc(0xfaf7ef, 0.35), 0.5, 2.15, 0.9, 0, 0, 0, [1, 0.55, 0.8]);    // the egg, halved
      add(g, cyl(0.36, 0.36, 0.02, 18), pvc(0xf0a020, 0.2), 0.5, 2.48, 0.9);                         // its yolk
      add(g, rbox(1.4, 1.8, 0.05, 0.02), pvc(0x16251c, 0.7, 0.2), -0.2, 2.75, -1.95, -0.25);         // the nori, standing at the rim
      const onion = pvc(0x6fbf4a, 0.4);
      for (let i = 0; i < 12; i++) add(g, new THREE.TorusGeometry(0.09, 0.035, 5, 10), onion, -0.4 + Math.cos(i * 2.1) * 0.6, 2.13, 0.2 + Math.sin(i * 2.1) * 0.5, Math.PI / 2);
      for (const s of [0, 0.3]) add(g, cyl(0.06, 0.09, 6.4, 6), pvc(0x9b6b3c, 0.5), s, 2.55, 0.2, Math.PI / 2, 0, 0.55); // the chopsticks across
      return { base: 0x3b3633, h: 2.6, w: 6.4 };
    },
    // a red paper lantern of an izakaya's door, its ribs, black caps, lit from within, 渋 on its side
    lantern(g) {
      const tex = paint(256, 128, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9e1511'); gr.addColorStop(0.5, '#e4321f'); gr.addColorStop(1, '#9e1511'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = '#fff6e8'; c.font = '700 84px "Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Shippori Mincho",serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('渋', w * 0.25, h * 0.54); c.fillText('谷', w * 0.75, h * 0.54);
      });
      const prof = []; for (let i = 0; i <= 24; i++) { const t = i / 24, y = 0.6 + t * 4.0, r = Math.sin(t * Math.PI) * 1.65 + 0.55; prof.push([r * (1 - 0.04 * (i % 2)), y]); } // (the ribs: a ring in and out)
      add(g, lathe(prof, 36), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.75 }));
      const black = pvc(0x141414, 0.45);
      add(g, cyl(0.72, 0.72, 0.35, 24), black, 0, 4.75, 0); add(g, cyl(0.72, 0.72, 0.35, 24), black, 0, 0.45, 0);
      add(g, new THREE.TorusGeometry(0.4, 0.06, 6, 14), std(0xb08a3a, 0.3, 1), 0, 5.15, 0, 0, 0, 0);  // the ring it hangs by
      add(g, cyl(0.04, 0.04, 0.3, 6), black, 0, 0.15, 0);
      return { base: 0x2b2726, h: 5.4 };
    },
    // the koban at the crossing, small and square: white walls, a dark roof, the red lamp over its door, KOBAN on its brow
    koban(g) {
      const sign = paint(128, 32, (c, w, h) => { c.fillStyle = '#1a1c20'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2efe8'; c.font = '700 22px "Public Sans",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('KOBAN', w / 2, h / 2 + 1); });
      add(g, rbox(3.6, 2.9, 3.0, 0.1), pvc(0xe9e6df, 0.6), 0, 1.45, 0);
      add(g, rbox(4.2, 0.4, 3.6, 0.08), pvc(0x2a2d33, 0.5), 0, 3.1, 0);                                // the roof slab
      add(g, new THREE.PlaneGeometry(2.6, 0.6), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.5 }), 0, 2.55, 1.52);
      add(g, rbox(1.3, 1.95, 0.1, 0.04), std(0x9bb3c1, 0.1, 0.2), -0.6, 1.0, 1.48);                    // the glass door
      add(g, rbox(1.0, 1.0, 0.1, 0.04), glow(0xffe2b0, 0.5), 1.1, 1.35, 1.48);                          // a lit window
      add(g, sph(0.32, 16, 12), glow(0xff2a1a, 1.4), 0, 3.6, 1.25);                                     // the red lamp
      add(g, cyl(0.1, 0.1, 0.35, 8), pvc(0x2a2d33, 0.5), 0, 3.35, 1.25);
      return { base: 0x5a5d62, h: 4.0, w: 4.4 };
    },
    // a black cat of the backstreets, sat with its tail round its feet, eyes of brass
    cat(g) {
      const black = pvc(0x15161a, 0.4, 0.7), eye = new THREE.MeshStandardMaterial({ color: 0xd9a92a, emissive: 0x6b4a00, emissiveIntensity: 0.5, roughness: 0.15 }), pink = pvc(0xc98b93, 0.5);
      add(g, sph(1.15), black, 0, 1.3, -0.2, -0.25, 0, 0, [0.95, 1.3, 1.05]);
      add(g, sph(0.95), black, 0, 0.7, -0.4, 0, 0, 0, [1.1, 0.75, 1.15]);
      for (const s of [-1, 1]) { add(g, cyl(0.2, 0.18, 1.6, 10), black, s * 0.38, 0.8, 0.55, 0.05); add(g, sph(0.24, 10, 8), black, s * 0.38, 0.1, 0.65, 0, 0, 0, [1, 0.6, 1.3]); }
      const head = new THREE.Group(); head.position.set(0, 3.05, 0.25); head.rotation.y = 0.3; g.add(head);
      add(head, sph(0.85), black, 0, 0, 0, 0, 0, 0, [1.1, 0.95, 1]);
      for (const s of [-1, 1]) {
        add(head, cone(0.36, 0.7, 4), black, s * 0.5, 0.75, -0.05, 0, Math.PI / 4, s * -0.25);
        add(head, sph(0.17, 12, 10), eye, s * 0.33, 0.12, 0.72, 0, 0, 0, [1, 1, 0.6]);
        add(head, rbox(0.04, 0.22, 0.04, 0.015), std(0x050505, 0.2), s * 0.33, 0.12, 0.83);              // the pupil, slit
        for (const k of [-1, 1]) add(head, cyl(0.012, 0.012, 1.1, 3), std(0xdddddd, 0.4), s * 0.75, -0.18 + k * 0.08, 0.6, 0, 0, Math.PI / 2 + k * 0.12 * s);
      }
      add(head, sph(0.08, 8, 6), pink, 0, -0.12, 0.85);
      const tp = []; for (let i = 0; i <= 10; i++) { const a = -1.2 + i * 0.32; tp.push([Math.sin(a) * 1.25, 0.18 + i * 0.012, Math.cos(a) * 1.0 - 0.3]); }
      add(g, tube(tp, 0.2, 24, 8), black);
      return { base: 0x4a4440, h: 4.0 };
    },
    // a crow on a street lamp's arm, glossy black with a blue sheen, its heavy bill
    crow(g) {
      const black = new THREE.MeshPhysicalMaterial({ color: 0x101218, roughness: 0.3, clearcoat: 0.8, sheen: 0.8, sheenColor: new THREE.Color(0x3a4f9e) }), grey = pvc(0x6b7078, 0.45);
      add(g, cyl(0.2, 0.24, 3.2, 10), grey, -0.9, 1.6, 0);                                                // the post
      add(g, rbox(3.2, 0.3, 0.45, 0.1), grey, 0.4, 3.3, 0);                                               // the arm
      add(g, rbox(1.0, 0.25, 0.75, 0.1), grey, 1.7, 3.1, 0); add(g, rbox(0.8, 0.06, 0.55, 0.03), glow(0xfff1d6, 0.7), 1.7, 2.97, 0);
      const bird = new THREE.Group(); bird.position.set(0.2, 3.45, 0); bird.rotation.y = 0.5; g.add(bird);
      add(bird, sph(0.9), black, 0, 0.95, -0.2, 0.5, 0, 0, [0.9, 0.9, 1.55]);
      add(bird, sph(0.62), black, 0, 1.75, 0.75);
      add(bird, cone(0.26, 0.95, 10), black, 0, 1.72, 1.55, Math.PI / 2, 0, 0, [1, 1, 0.9]);
      add(bird, rbox(0.9, 0.18, 1.6, 0.08), black, 0, 0.7, -1.55, -0.55);
      for (const s of [-1, 1]) { add(bird, sph(0.07, 8, 6), std(0x050505, 0.1), s * 0.35, 1.88, 1.05); add(bird, sph(0.75), black, s * 0.55, 1.05, -0.35, 0.45, 0, 0, [0.35, 0.7, 1.5]); add(bird, cyl(0.06, 0.06, 0.45, 5), std(0x1a1a1a, 0.6), s * 0.25, 0.2, 0.05); }
      return { base: 0x34373c, h: 5.3, w: 4.0 };
    },
    // the last train out: an old green commuter car, its two greens, the front's two windows, the number lit
    train(g) {
      const light = pvc(0x9cc79a, 0.4), dark = pvc(0x2f6b45, 0.4), glass = std(0x0e1419, 0.1, 0.3), black = pvc(0x1b1c1e, 0.6);
      add(g, rbox(2.8, 1.5, 7.0, 0.35), dark, 0, 1.6, 0);                                                    // the lower body
      add(g, rbox(2.8, 1.3, 7.0, 0.35), light, 0, 2.95, 0);                                                  // the upper
      add(g, rbox(2.7, 0.5, 6.9, 0.35), pvc(0x8a8e91, 0.5), 0, 3.75, 0);                                       // the roof
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) add(g, rbox(0.06, 0.75, 0.95, 0.04), glass, s * 1.41, 2.95, -2.6 + i * 1.3);
      for (const s of [-1, 1]) add(g, rbox(0.95, 0.85, 0.06, 0.05), glass, s * 0.65, 2.95, 3.51);             // the front's two windows
      add(g, rbox(0.7, 0.28, 0.06, 0.04), glow(0xfff2c8, 0.8), 0, 3.6, 3.5);                                   // the number board
      for (const s of [-1, 1]) add(g, sph(0.16, 10, 8), glow(0xfff6dd, 1.0), s * 0.9, 1.55, 3.5);              // the headlamps
      for (const z of [-2.4, 2.4]) { add(g, rbox(2.2, 0.55, 1.8, 0.1), black, 0, 0.55, z); for (const s of [-1, 1]) for (const dz of [-0.55, 0.55]) add(g, cyl(0.32, 0.32, 0.2, 14), std(0x3a3b3d, 0.4, 0.8), s * 1.0, 0.36, z + dz, 0, 0, Math.PI / 2); }
      add(g, rbox(0.8, 0.9, 0.3, 0.05), black, 0, 4.2, 0.5);                                                   // the pantograph's base
      add(g, tube([[-0.6, 4.3, 0.5], [0, 5.0, 0.5], [0.6, 4.3, 0.5]], 0.05, 12, 4), std(0x777a7d, 0.4, 0.9));
      return { base: 0x2c2a28, h: 5.0, w: 3.0, d: 7.4 };
    },
  };

  // a miniature on its base: a round plinth of grey resin (the rare one's of brass), in metres
  function mini(id) {
    const inner = new THREE.Group(), out = new THREE.Group();
    const info = MINI[id](inner) || {};
    const span = Math.max(info.w || 3.4, info.d || 0);
    const rare = SERIES.some(s => s.rare === id);
    const r = Math.max(2.1, span * 0.62);
    const base = new THREE.Mesh(lathe([[0, 0], [r, 0], [r + 0.08, 0.08], [r + 0.08, 0.32], [r, 0.4], [0, 0.4]], 40), rare ? std(0xc9a24b, 0.3, 1) : pvc(info.base || 0x666666, 0.55));
    base.receiveShadow = true; out.add(base);
    inner.position.y = 0.4; out.add(inner);
    out.scale.setScalar(0.01); // (cm to m)
    out.name = `mini_${id}`; out.userData = { id, rare, h: (info.h || 4) * 0.01 + 0.004 };
    return out;
  }

  // a capsule: a clear top over a coloured bottom, a seam where they twist, 65 mm round (metres)
  function capsule(colour) {
    const R = 0.0325, group = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, transparent: true, opacity: 0.32, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
    const bottom = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.15, side: THREE.DoubleSide }));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.01, R * 1.01, 0.004, 28, 1, true), bottom.material);
    for (const m of [top, bottom, band]) { m.castShadow = true; group.add(m); }
    top.renderOrder = 2;
    return { group, top, bottom, band, R };
  }

  // the lineup's pictures, each miniature drawn once in a little studio of its own (a scene of this module's, never the
  // city's: its lights light nothing else), read back into a canvas for the machine's card and the collection's cells
  const shots = {};
  let studio = null;
  function shot(renderer, id, size = 160) {
    const key = `${id}.${size}`;
    if (shots[key]) return shots[key];
    if (!studio) {
      const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.01, 2);
      s.add(new THREE.HemisphereLight(0xfff6ea, 0x40444c, 1.6));
      const k = new THREE.DirectionalLight(0xffffff, 2.2); k.position.set(0.3, 0.5, 0.6); s.add(k);
      const r = new THREE.DirectionalLight(0xb8d4ff, 1.0); r.position.set(-0.6, 0.3, -0.4); s.add(r);
      studio = { s, cam, rt: null };
    }
    const c = document.createElement('canvas'); c.width = c.height = size;
    if (!renderer) return (shots[key] = c);
    try {
      if (!studio.rt || studio.rt.width !== size) { if (studio.rt) studio.rt.dispose(); studio.rt = new THREE.WebGLRenderTarget(size, size, { samples: 4 }); }
      const m = mini(id), h = m.userData.h, span = Math.max(h, 0.052);
      studio.s.add(m);
      studio.cam.position.set(span * 1.25, h * 0.55 + span * 0.85, span * 2.6);
      studio.cam.lookAt(0, h * 0.45, 0);
      const was = renderer.getRenderTarget(), wasTone = renderer.toneMapping, wasClear = renderer.getClearAlpha(), wasColour = renderer.getClearColor(new THREE.Color());
      renderer.setRenderTarget(studio.rt); renderer.setClearColor(0x000000, 0); renderer.clear();
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.render(studio.s, studio.cam);
      const px = new Uint8Array(size * size * 4);
      renderer.readRenderTargetPixels(studio.rt, 0, 0, size, size, px);
      renderer.setRenderTarget(was); renderer.toneMapping = wasTone; renderer.setClearColor(wasColour, wasClear);
      studio.s.remove(m); dispose(m);
      const img = c.getContext('2d').createImageData(size, size);
      // (flipped: GL's rows run bottom up; and lifted from linear to the screen's sRGB, the render target being linear)
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const s = ((size - 1 - y) * size + x) * 4, d = (y * size + x) * 4;
        for (let k = 0; k < 3; k++) { const v = px[s + k] / 255; img.data[d + k] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }
        img.data[d + 3] = px[s + 3];
      }
      c.getContext('2d').putImageData(img, 0, 0);
    } catch (e) { console.warn('A miniature could not be drawn for its card:', e); }
    return (shots[key] = c);
  }
  function dispose(o) { o.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); }

  // the card in a machine's window: the series' name in Japanese and in the page's language, its six, the price
  function card(series, renderer, name) {
    const W = 512, H = 400;
    return paint(W, H, (c) => {
      const body = new THREE.Color(series.body).getStyle(), trim = new THREE.Color(series.trim).getStyle();
      const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, body); gr.addColorStop(1, '#0b0d14'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
      c.strokeStyle = trim; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, H - 20);
      c.fillStyle = trim; c.font = '700 40px "Hiragino Sans","Noto Sans JP","Yu Gothic",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'top';
      c.fillText(name.jp, 28, 26);
      c.fillStyle = '#f6f2ea'; c.font = '600 21px "Zalando Sans Expanded","Michroma","Public Sans",sans-serif'; c.fillText(name.en.toUpperCase(), 30, 76);
      c.font = '700 26px "JetBrains Mono",monospace'; c.textAlign = 'right'; c.fillStyle = trim; c.fillText(`¥${series.price}`, W - 28, 28);
      c.font = '500 16px "JetBrains Mono",monospace'; c.fillStyle = '#f6f2ea'; c.fillText('全6種 · 6 KINDS', W - 28, 62);
      series.kinds.forEach((k, i) => {
        const x = 26 + (i % 3) * 156, y = 110 + Math.floor(i / 3) * 140;
        c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(x, y, 148, 132);
        if (k === series.rare) { c.strokeStyle = '#e8c55a'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, 146, 130); }
        c.drawImage(shot(renderer, k, 160), x + 4, y - 2, 140, 140);
        c.fillStyle = trim; c.font = '700 14px "JetBrains Mono",monospace'; c.textAlign = 'left'; c.fillText(String(i + 1).padStart(2, '0'), x + 6, y + 6);
      });
    });
  }

  // one machine: 44 cm wide, 40 deep, 86 high; front +z, its foot at y = 0
  const GEO = {}, PRICE = {};
  const geo = (k, make) => GEO[k] || (GEO[k] = make());
  const rboxM = (...a) => geo('r' + a.join(','), () => rbox(...a)), cylM = (...a) => geo('c' + a.join(','), () => cyl(...a));
  // the shop's light on the row: each machine's paint, trim and steel given a little light of their own colour, turned up
  // as the evening darkens (lit(k)), for the light the shopfront's tubes throw on them, which the city has no lamp for
  const LIT = new Set();
  function lit(k) { for (const m of LIT) m.emissiveIntensity = k * (m.userData.lit || 1); }
  function shopMat(c, rough, metal, e = 0.22) { const m = std(c, rough, metal, { emissive: c }); m.userData.lit = e; LIT.add(m); return m; }
  function unit(series, renderer, name, cardTex) {
    const rbox = rboxM, cyl = cylM; // (one geometry for each shape, shared by every machine of the row)
    const g = new THREE.Group(), body = shopMat(series.body, 0.45, 0.15, 0.22), trim = shopMat(series.trim, 0.4, 0.1, 0.18), steel = shopMat(0xc8ccd2, 0.28, 1, 0.1), black = std(0x15171b, 0.55);
    // the body: the coin section below, and round the window its two sides, its back and its roof (open at the front,
    // where the acrylic is)
    add(g, rbox(0.44, 0.41, 0.40, 0.012, 2), body, 0, 0.205, 0);
    for (const sx of [-1, 1]) add(g, rbox(0.022, 0.44, 0.40, 0.006, 1), body, sx * 0.209, 0.62, 0);
    add(g, rbox(0.44, 0.44, 0.02, 0.006, 1), body, 0, 0.62, -0.19);
    add(g, rbox(0.4, 0.42, 0.012, 0.004, 1), std(0x0c0e12, 0.3), 0, 0.62, -0.17);                    // the window's back, dark
    // the window: the card at its top, the pile of capsules under it, behind clear acrylic
    const tex = cardTex || card(series, renderer, name);
    const cardM = tex.userData.mat || (tex.userData.mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0 })); // (one for each card: the machines of a series share it)
    add(g, geo('card', () => new THREE.PlaneGeometry(0.39, 0.305)), cardM, 0, 0.675, 0.17);
    const pile = new THREE.InstancedMesh(geo('cap', () => new THREE.SphereGeometry(0.0325, 14, 10)), new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 0.8 }), 30);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    let n = 0;
    for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - (row % 2); i++) {
      if (n >= 30) break;
      const x = -0.165 + i * 0.066 + (row % 2) * 0.033, y = 0.445 + row * 0.03, z = 0.13 - row * 0.045 + Math.sin(i * 3.1 + row) * 0.012;
      q.setFromEuler(new THREE.Euler(i * 1.3, row * 2.1, i * 0.7));
      m4.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1)); pile.setMatrixAt(n, m4);
      pile.setColorAt(n, col.setHex(series.caps[(n * 7 + row) % series.caps.length])); n++;
    }
    pile.count = n; pile.castShadow = false; g.add(pile);
    add(g, geo('acrylic', () => new THREE.BoxGeometry(0.405, 0.43, 0.004)), clear(0xf2f8ff, 0.14), 0, 0.625, 0.201);       // the acrylic
    add(g, rbox(0.44, 0.04, 0.41, 0.01, 1), trim, 0, 0.84, 0.002);                                    // the cap
    add(g, rbox(0.44, 0.022, 0.41, 0.006, 1), trim, 0, 0.405, 0.002);                                 // the sill under the window
    // the coin plate: its steel face, the coin slots, the price, the crank's boss
    add(g, rbox(0.3, 0.2, 0.018, 0.006, 1), steel, -0.02, 0.27, 0.204);
    const price = PRICE[series.id] || (PRICE[series.id] = paint(128, 48, (c, w, h) => { c.fillStyle = '#111317'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe28a'; c.font = '700 30px "JetBrains Mono",monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`${series.price}円`, w / 2, h / 2 + 1); }));
    add(g, geo('price', () => new THREE.PlaneGeometry(0.1, 0.0375)), new THREE.MeshStandardMaterial({ map: price, roughness: 0.4, emissiveMap: price, emissive: 0xffffff, emissiveIntensity: 0.15 }), -0.1, 0.335, 0.2141);
    for (let i = 0; i < 3; i++) add(g, rbox(0.004, 0.032, 0.006, 0.0015, 1), black, -0.135 + i * 0.035, 0.27, 0.2135);
    add(g, cyl(0.045, 0.05, 0.02, 32), steel, 0.065, 0.255, 0.215, Math.PI / 2);
    // the crank, turned clockwise as you face it: a bar across a hub and a knob at its end
    const crank = new THREE.Group(); crank.name = 'crank'; crank.position.set(0.065, 0.255, 0.228); g.add(crank);
    add(crank, cyl(0.02, 0.02, 0.012, 20), steel, 0, 0, 0, Math.PI / 2);
    add(crank, rbox(0.11, 0.022, 0.014, 0.007, 2), steel, 0, 0, 0.004);
    add(crank, cyl(0.011, 0.013, 0.028, 14), black, 0.045, 0, 0.018, Math.PI / 2);
    // the chute: a dark mouth, its flap hung from the top edge, swung in to take out a capsule
    // (a hollow: its back, its floor and its two cheeks, so the capsule that rolls up to the flap is seen through it)
    const mouth = std(0x23262c, 0.6), lip = std(0x34383f, 0.45);
    add(g, rbox(0.17, 0.11, 0.008, 0.003, 1), mouth, -0.02, 0.085, 0.148);
    add(g, rbox(0.17, 0.008, 0.07, 0.003, 1), mouth, -0.02, 0.03, 0.183);
    for (const sx of [-1, 1]) add(g, rbox(0.008, 0.11, 0.07, 0.003, 1), lip, -0.02 + sx * 0.081, 0.085, 0.183);
    add(g, rbox(0.17, 0.008, 0.07, 0.003, 1), lip, -0.02, 0.14, 0.183);
    const flap = new THREE.Group(); flap.name = 'flap'; flap.position.set(-0.02, 0.14, 0.218); g.add(flap);
    add(flap, rbox(0.15, 0.1, 0.006, 0.006, 1), clear(0xb4bcc6, 0.22), 0, -0.05, 0);
    add(g, rbox(0.44, 0.03, 0.4, 0.006, 1), black, 0, 0.015, 0);
    g.traverse(m => { if (m.isMesh) m.receiveShadow = true; });
    return { group: g, crank, flap, out: new THREE.Vector3(-0.02, 0.07, 0.19), card: cardM };
  }

  // a row of machines drawn in a few draws: every part that does not move (all but the cranks, the flaps and the piles)
  // merged by material into one mesh each, in the frame of `root` (which must stand at the origin, unturned)
  function merge(root) {
    root.updateMatrixWorld(true);
    const by = new Map(), gone = [];
    root.traverse(m => {
      if (!m.isMesh || m.isInstancedMesh || Array.isArray(m.material)) return;
      for (let a = m.parent; a && a !== root; a = a.parent) if (a.name === 'crank' || a.name === 'flap') return;
      let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
      if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      geo.applyMatrix4(m.matrixWorld);
      const l = by.get(m.material) || []; l.push(geo); by.set(m.material, l); gone.push(m);
    });
    for (const m of gone) m.parent.remove(m);
    const out = [];
    for (const [mat, list] of by) {
      const geo = THREE.BufferGeometryUtils.mergeGeometries(list, false); list.forEach(q => q.dispose());
      if (!geo) continue;
      const mm = new THREE.Mesh(geo, mat); mm.castShadow = !mat.transparent; mm.receiveShadow = true; mm.name = 'gacha_row'; root.add(mm); out.push(mm);
    }
    return out;
  }
  return { SERIES, KINDS, seriesOf, draw, mini, capsule, unit, card, shot, lit, merge };
})();
