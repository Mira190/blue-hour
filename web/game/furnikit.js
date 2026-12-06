// The flat's furniture, as a catalogue and as models (docs/FURNISH.md): what can be bought for room 801 and placed in it
// (furnish.js places it). Everything is made here in three.js from primitives at its real size, in metres: a futon or a
// bed, a low table, a sofa, shelves, lamps, plants, rugs, a record player, a desk and its chair, each in three styles
// (plain wood, mid-century, Showa retro), each recolourable within the palette its material really comes in.
//
// Detail the material explains (AGENTS.md "The bar"): every change of tone has a cause. Wood carries a grain along its
// length, cloth a weave at the scale of its thread, rush its rows, a woven rug its border; nothing random is laid over a
// surface. Edges are eased (a rounded box), cushions sag where they are sat on, legs taper where the style tapers them.
//
// A model is one mesh a material (merged), its local frame x across its width, y up from the floor, z through its depth
// with its front at +z. The page's light is the flat's own (home.js bake): furnish.js fills each vertex's light from the
// room's baked light where it stands, so this module makes geometry and plain materials and nothing that lights.
//
//   OEFurniKit.KINDS       the catalogue: { id: { cat, small, flat, wall, styles: { plain|mid|showa: { w, d, h, price, ... } }, slot } }
//   OEFurniKit.PAL         the palettes: { slot: { name: hex } }
//   OEFurniKit.build(kind, style, col)  -> { group, dims: { w, d, h }, top, rows, light, seat, sleep, mats }
'use strict';
window.OEFurniKit = (function () {
  // ------------------------------------------------------------------ the palettes (sRGB), each a material's own range
  const PAL = {
    wood: { pale_oak: 0xcfb08a, oak: 0xb38a5e, ash: 0xd8c9ad, teak: 0x94623b, walnut: 0x6a4a33, keyaki: 0x7d4c2c },
    cloth: { oatmeal: 0xd6cdbc, warm_grey: 0x8a8278, charcoal: 0x464340, indigo: 0x3d4b64, moss: 0x6c7452, rust: 0x9b5b3d, mustard: 0xb48f3c },
    cover: { white: 0xeeeae2, indigo: 0x4a5a72, sage: 0x97a28c, madder: 0xa9746a, ochre: 0xc29a55 },
    shade: { linen: 0xeee4d2, washi: 0xf4efe3, oat: 0xdccdb2, amber: 0xd9a868 },
    pot: { white_glaze: 0xe7e2d8, celadon: 0x9db29e, iron: 0x5b4637, terracotta: 0xa8643f, charcoal: 0x3b3936 },
    metal: { black: 0x2a2a2a, brass: 0xb08d57, steel: 0xb9bcbc },
    rug: { oatmeal: 0xd9d1c1, stone: 0xb8b1a4, indigo: 0x45526a, moss: 0x7c805e, rust: 0xa0644a },
  };
  // fixed tones (what a style gives and is not chosen): sRGB
  const T = { leaf: 0x4f6e46, leafDark: 0x3d5838, soil: 0x3a2e25, paper: 0xe9e2d2, black: 0x1f1f1f, chrome: 0xc9cccc, rush: 0xc3b27e, rushEdge: 0x3e4a3a, vinyl: 0x2b2b2b, label: 0xd9c29a, grille: 0x5a5550 };

  // ------------------------------------------------------------------ the catalogue
  // (w across, d deep, h tall, in metres; prices are the second-hand shop's on Udagawa-cho, in yen; small: stands on a
  // table, a shelf or the floor; flat: lies on the floor, other things stand on it; wall: its back goes to a wall)
  const KINDS = {
    sofa:      { cat: 'sit',   slot: 'cloth', wall: true, styles: { plain: { w: 1.45, d: 0.8, h: 0.78, price: 8000, col: 'warm_grey' }, mid: { w: 1.5, d: 0.78, h: 0.8, price: 9800, col: 'mustard' }, showa: { w: 1.38, d: 0.76, h: 0.74, price: 7200, col: 'moss' } } },
    lowtable:  { cat: 'table', slot: 'wood', styles: { plain: { w: 0.95, d: 0.5, h: 0.38, price: 2000, col: 'pale_oak' }, mid: { w: 1.0, d: 0.55, h: 0.4, price: 3200, col: 'walnut' }, showa: { w: 0.75, d: 0.75, h: 0.33, price: 1800, col: 'keyaki' } } },
    desk:      { cat: 'table', slot: 'wood', wall: true, styles: { plain: { w: 1.0, d: 0.55, h: 0.72, price: 3500, col: 'oak' }, mid: { w: 1.1, d: 0.55, h: 0.73, price: 5200, col: 'walnut' }, showa: { w: 1.0, d: 0.6, h: 0.72, price: 3000, col: 'keyaki' } } },
    chair:     { cat: 'sit',   slot: 'wood', styles: { plain: { w: 0.42, d: 0.46, h: 0.8, price: 1500, col: 'oak' }, mid: { w: 0.46, d: 0.5, h: 0.78, price: 2600, col: 'teak' }, showa: { w: 0.42, d: 0.48, h: 0.86, price: 1600, col: 'keyaki' } } },
    shelf:     { cat: 'store', slot: 'wood', wall: true, styles: { plain: { w: 0.8, d: 0.32, h: 0.8, price: 3000, col: 'oak' }, mid: { w: 0.9, d: 0.36, h: 0.72, price: 4600, col: 'walnut' }, showa: { w: 0.8, d: 0.4, h: 0.76, price: 5400, col: 'keyaki' } } },
    lamp:      { cat: 'light', slot: 'shade', styles: { plain: { w: 0.4, d: 0.4, h: 1.55, price: 2800, col: 'linen' }, mid: { w: 0.5, d: 0.5, h: 1.5, price: 3600, col: 'oat' }, showa: { w: 0.34, d: 0.34, h: 0.95, price: 2400, col: 'washi' } } },
    tablelamp: { cat: 'light', slot: 'shade', small: true, styles: { plain: { w: 0.26, d: 0.26, h: 0.44, price: 1200, col: 'linen' }, mid: { w: 0.3, d: 0.3, h: 0.36, price: 1800, col: 'amber' }, showa: { w: 0.26, d: 0.26, h: 0.34, price: 1100, col: 'washi' } } },
    plant:     { cat: 'green', slot: 'pot', styles: { plain: { w: 0.6, d: 0.6, h: 1.2, price: 1800, col: 'white_glaze' }, mid: { w: 0.36, d: 0.36, h: 0.95, price: 1600, col: 'charcoal' }, showa: { w: 0.66, d: 0.66, h: 0.8, price: 1400, col: 'iron' } } },
    pot:       { cat: 'green', slot: 'pot', small: true, styles: { plain: { w: 0.26, d: 0.26, h: 0.26, price: 500, col: 'white_glaze' }, mid: { w: 0.14, d: 0.14, h: 0.24, price: 600, col: 'terracotta' }, showa: { w: 0.24, d: 0.24, h: 0.22, price: 700, col: 'celadon' } } },
    rug:       { cat: 'floor', slot: 'rug', flat: true, styles: { plain: { w: 1.6, d: 1.2, h: 0.012, price: 2500, col: 'oatmeal' }, mid: { w: 1.7, d: 1.2, h: 0.012, price: 3400, col: 'indigo' }, showa: { w: 1.76, d: 0.88, h: 0.015, price: 1600, col: 'moss' } } },
    futon:     { cat: 'sleep', slot: 'cover', styles: { plain: { w: 1.1, d: 2.0, h: 0.45, price: 4000, col: 'indigo' }, mid: { w: 1.1, d: 2.0, h: 0.45, price: 4600, col: 'indigo' }, showa: { w: 1.1, d: 2.0, h: 0.45, price: 3600, col: 'madder' } } },
    bed:       { cat: 'sleep', slot: 'cover', wall: true, styles: { plain: { w: 1.0, d: 2.05, h: 0.45, price: 9000, col: 'white' }, mid: { w: 1.02, d: 2.08, h: 0.8, price: 12800, col: 'ochre' }, showa: { w: 1.0, d: 2.05, h: 0.62, price: 8400, col: 'sage' } } },
    record:    { cat: 'music', slot: 'wood', wall: true, styles: { plain: { w: 0.9, d: 0.4, h: 0.5, price: 6800, col: 'ash' }, mid: { w: 1.1, d: 0.42, h: 0.66, price: 9800, col: 'walnut' }, showa: { w: 1.0, d: 0.42, h: 0.62, price: 7600, col: 'keyaki' } } },
  };
  const ORDER = ['futon', 'bed', 'sofa', 'lowtable', 'desk', 'chair', 'shelf', 'record', 'lamp', 'tablelamp', 'plant', 'pot', 'rug'];
  const STYLES = ['plain', 'mid', 'showa'];
  const SLOTOF = { cloth: 'cloth', wood: 'wood', shade: 'shade', pot: 'pot', cover: 'cover', rug: 'rug' };

  // ------------------------------------------------------------------ surfaces: grain, weave, rush (canvas, once)
  const TEX = {};
  function canvasTex(key, size, draw, rep) {
    if (TEX[key]) return TEX[key];
    const c = document.createElement('canvas'); c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(rep, rep);
    return (TEX[key] = t);
  }
  // a seeded walk, so a texture is the same on every page (no Math.random: the grain is the tree's, not a dice's)
  const rng = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  // wood: growth rings cut along the board, a little denser in the latewood; light, the colour is the material's
  const grain = () => canvasTex('grain', 256, (g, n) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
    const r = rng(7);
    for (let y = 0; y < n; y += 1) {
      const k = Math.sin(y * 0.19 + Math.sin(y * 0.031) * 3) * 0.5 + 0.5, late = Math.pow(k, 6);
      g.fillStyle = `rgba(120,84,50,${0.05 + late * 0.16})`; g.fillRect(0, y, n, 1);
    }
    for (let i = 0; i < 60; i++) { const y = r() * n, w = 0.6 + r() * 1.2; g.fillStyle = 'rgba(110,76,44,0.07)'; g.fillRect(0, y, n, w); } // (fine lines: the pores along the board)
  }, 2);
  // cloth: a plain weave at about 1.5 mm a thread
  const weave = () => canvasTex('weave', 128, (g, n) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
    const s = 4;
    for (let y = 0; y < n; y += s) for (let x = 0; x < n; x += s) {
      const over = ((x / s) + (y / s)) % 2;
      g.fillStyle = over ? 'rgba(0,0,0,0.07)' : 'rgba(0,0,0,0.0)'; g.fillRect(x, y, s, s);
      g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(x, y + (over ? s - 1 : 0), s, 1);
    }
  }, 24);
  // rush (igusa): rows of stems a little over a millimetre, the warp threads every 2 cm
  const rush = () => canvasTex('rush', 256, (g, n) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 3) { g.fillStyle = 'rgba(70,60,20,0.10)'; g.fillRect(0, y, n, 1); }
    for (let x = 0; x < n; x += 32) { g.fillStyle = 'rgba(60,50,20,0.16)'; g.fillRect(x, 0, 2, n); }
  }, 4);
  // a ticking stripe (the mid-century futon's cover), a small kasuri cross (the Showa one): woven in, so the cause is the loom
  const stripe = () => canvasTex('stripe', 128, (g, n) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 32) { g.fillStyle = 'rgba(255,255,255,1)'; g.fillRect(x, 0, 6, n); g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(x + 10, 0, 2, n); }
  }, 6);
  const kasuri = () => canvasTex('kasuri', 128, (g, n) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 32) for (let x = 0; x < n; x += 32) {
      const o = (y / 32) % 2 ? 16 : 0;
      g.fillStyle = 'rgba(255,255,255,1)'; g.fillRect(x + o + 6, y + 12, 12, 3); g.fillRect(x + o + 10, y + 8, 3, 11);
      g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(x + o, y, 32, 1);
    }
  }, 8);

  // ------------------------------------------------------------------ geometry
  // (every piece is put in its place and merged; uvs are boxed in metres, the long side of a board along its grain)
  function boxUV(geo, along) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      let u, v;
      if (ay >= ax && ay >= az) { u = along === 'z' ? z : x; v = along === 'z' ? x : z; }
      else if (ax >= az) { u = along === 'y' ? y : z; v = along === 'y' ? z : y; }
      else { u = along === 'y' ? y : x; v = along === 'y' ? x : y; }
      uv[i * 2] = u; uv[i * 2 + 1] = v;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geo;
  }
  // a box with its edges eased to r (the way three.js's RoundedBoxGeometry rounds a subdivided box), its bottom at y0,
  // its middle at (cx, cz); sag: its top sinks that much towards the middle, as a cushion does where it is sat on
  function rbox(cx, y0, cz, w, h, d, r = 0.01, sag = 0, along) {
    r = Math.max(0.001, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
    const s = 3, seg = s * 2 + 1, geo = new THREE.BoxGeometry(1, 1, 1, seg, seg, seg);
    const P = geo.attributes.position, N = geo.attributes.normal, half = 0.5 / seg, v = new THREE.Vector3(), nn = new THREE.Vector3();
    const bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); nn.copy(v);
      nn.x -= Math.sign(nn.x) * half; nn.y -= Math.sign(nn.y) * half; nn.z -= Math.sign(nn.z) * half;
      nn.x = Math.abs(v.x) < half + 1e-6 ? 0 : nn.x; nn.y = Math.abs(v.y) < half + 1e-6 ? 0 : nn.y; nn.z = Math.abs(v.z) < half + 1e-6 ? 0 : nn.z;
      nn.normalize();
      const x = Math.abs(v.x) < half + 1e-6 ? v.x * 2 * bx : Math.sign(v.x) * bx + nn.x * r;
      let y = Math.abs(v.y) < half + 1e-6 ? v.y * 2 * by : Math.sign(v.y) * by + nn.y * r;
      const z = Math.abs(v.z) < half + 1e-6 ? v.z * 2 * bz : Math.sign(v.z) * bz + nn.z * r;
      if (sag && y > 0) { const q = (1 - Math.pow(Math.min(1, Math.abs(x) / (w / 2)), 2)) * (1 - Math.pow(Math.min(1, Math.abs(z) / (d / 2)), 2)); y -= sag * q * (y / (h / 2)); }
      P.setXYZ(i, x + cx, y + y0 + h / 2, z + cz); N.setXYZ(i, nn.x, nn.y, nn.z);
    }
    geo.computeVertexNormals();
    return boxUV(geo, along || (w >= d ? 'x' : 'z'));
  }
  // a cylinder (or a taper, or a cone) standing at (cx, cz) from y0, its top leant by (lx, lz) of its height (a splayed
  // leg: its foot where it stands, its top towards the piece's middle)
  function cyl(cx, y0, cz, r0, r1, h, seg = 16, open = false, lx = 0, lz = 0) {
    const geo = new THREE.CylinderGeometry(r1, r0, h, seg, 1, open);
    geo.translate(0, h / 2, 0);
    if (lx || lz) { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setXYZ(i, P.getX(i) + lx * y, y, P.getZ(i) + lz * y); } geo.computeVertexNormals(); }
    geo.translate(cx, y0, cz);
    return boxUV(geo, 'y');
  }
  // a cylinder lying along z, its middle at (cx, cy, cz): a rolled arm, a button
  function zcyl(cx, cy, cz, r, len, seg = 16) {
    const geo = new THREE.CylinderGeometry(r, r, len, seg);
    geo.rotateX(Math.PI / 2); geo.translate(cx, cy, cz);
    return boxUV(geo, 'z');
  }
  // a turned profile [[r, y], ...] about (cx, cz)
  function lathe(pts, cx, cz, seg = 28) {
    const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), seg);
    geo.translate(cx, 0, cz);
    return boxUV(geo, 'y');
  }
  // a hoop: a bent piece of wood (the bentwood chair's back), an arc of a torus in the x-y plane, turned about y by ry
  function hoop(cx, cy, cz, R, r, arc, ry = 0, rx = 0) {
    const geo = new THREE.TorusGeometry(R, r, 8, 28, arc);
    geo.rotateZ((Math.PI - arc) / 2);
    if (rx) geo.rotateX(rx); if (ry) geo.rotateY(ry);
    geo.translate(cx, cy, cz);
    return boxUV(geo, 'x');
  }
  // a leaf: an ovate blade from its stalk's end, bent along its length and across its midrib (both sides drawn)
  function leaf(x, y, z, len, wid, yaw, pitch, bend = 0.25) {
    const geo = new THREE.PlaneGeometry(wid, len, 2, 5);
    const P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const u = P.getX(i) / (wid / 2), t = P.getY(i) / len + 0.5; // (t 0 at the stalk, 1 at the tip)
      const taper = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)) * (t < 0.15 ? 0.6 + t * 2.6 : 1);
      P.setXYZ(i, u * (wid / 2) * taper, t * len, -Math.abs(u) * wid * 0.18 - bend * len * t * t);
    }
    geo.rotateX(-pitch); geo.rotateY(yaw); geo.translate(x, y, z);
    geo.computeVertexNormals();
    return boxUV(geo, 'y');
  }
  // a strap leaf, upright from the soil (the snake plant's, the aspidistra's): a long blade, twisted a little
  function blade(x, y, z, len, wid, yaw, lean, twist = 0.3) {
    const geo = new THREE.PlaneGeometry(wid, len, 1, 6), P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const t = P.getY(i) / len + 0.5, u = P.getX(i), w = u * (t > 0.82 ? (1 - t) / 0.18 : 1) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, t + 0.25)));
      const a = twist * t;
      P.setXYZ(i, w * Math.cos(a), t * len, w * Math.sin(a) + lean * len * t * t);
    }
    geo.rotateY(yaw); geo.translate(x, y, z); geo.computeVertexNormals();
    return boxUV(geo, 'y');
  }
  const merge = list => { const g = THREE.BufferGeometryUtils.mergeGeometries(list.map(q => (q.index ? q.toNonIndexed() : q)), false); list.forEach(q => q.dispose()); return g; };

  // ------------------------------------------------------------------ materials (one a part of a piece; furnish.js lights them)
  // look: roughness, metalness, a texture, how many to the metre, both faces
  const LOOK = {
    wood: { rough: 0.55, tex: grain, rep: 2.2 }, oak: { rough: 0.55, tex: grain, rep: 2.2 },
    cloth: { rough: 0.97, tex: weave, rep: 1 }, cover: { rough: 0.95, tex: weave, rep: 1 }, linen: { rough: 0.96, tex: weave, rep: 1 },
    stripe: { rough: 0.95, tex: stripe, rep: 1 }, kasuri: { rough: 0.95, tex: kasuri, rep: 1 },
    metal: { rough: 0.32, metal: 0.85 }, chrome: { rough: 0.12, metal: 1 }, pot: { rough: 0.28 }, leaf: { rough: 0.55, side: 2 }, soil: { rough: 1 },
    shade: { rough: 0.9, side: 2, lamp: true }, paper: { rough: 0.85 }, dark: { rough: 0.4 }, vinyl: { rough: 0.25 }, rush: { rough: 0.9, tex: rush, rep: 1 }, rug: { rough: 0.98, tex: weave, rep: 1 },
    grille: { rough: 0.95, tex: weave, rep: 1 },
  };
  function material(key, hex) {
    const L = LOOK[key] || { rough: 0.6 };
    const m = new THREE.MeshStandardMaterial({ color: hex, roughness: L.rough, metalness: L.metal || 0, side: L.side === 2 ? THREE.DoubleSide : THREE.FrontSide });
    if (L.tex) m.map = L.tex();
    m.userData.look = key;
    if (L.lamp) { m.emissive = new THREE.Color(0, 0, 0); m.userData.shade = true; }
    return m;
  }

  // ------------------------------------------------------------------ the pieces
  // each builder adds geometry to parts[key] (a material's list) and says what the piece offers: a top to put things
  // on (top: { y, w, d } in its own frame), shelves for keepsakes (rows: [{ y, w, d, z }]), a light (light: { y, k }),
  // a seat (seat: { y }), a bed (sleep: { y, laid })
  const B = {};
  const add = (P, k, g) => (P[k] = P[k] || []).push(g);
  const books = (P, x0, x1, y, z, depth, hmax, seed) => { // a row of spines, of real sizes: bunko, tankobon, a few A4
    const r = rng(seed), cols = [0x6b4a3a, 0x2f4858, 0xc8b99a, 0x8c2f2f, 0x3d5a40, 0xe4ddd0, 0x5a5a66, 0xb9864a, 0x1f2a33, 0xd7c8a8];
    let x = x0;
    while (x < x1 - 0.03) {
      const w = 0.015 + r() * 0.025, h = Math.min(hmax, [0.148, 0.188, 0.21, 0.257][Math.floor(r() * 4)]), d = Math.min(depth, h * 0.72);
      if (r() < 0.08) { x += 0.06; continue; } // (a gap where a few are out)
      const c = cols[Math.floor(r() * cols.length)];
      add(P, 'book_' + c.toString(16), rbox(x + w / 2, y, z - depth / 2 + d / 2, w, h, d, 0.002, 0, 'y'));
      x += w + 0.002;
    }
  };

  B.sofa = (s, P, D) => {
    const { w, d, h } = D;
    if (s === 'plain') { // boxy, block arms, a short oak foot under each corner
      const arm = 0.13, sh = 0.42;
      add(P, 'cloth', rbox(0, 0.1, 0.02, w - 2 * arm, 0.2, d - 0.04, 0.03));
      for (const sx of [-1, 1]) { add(P, 'cloth', rbox(sx * (w / 2 - arm / 2), 0.1, 0, arm, 0.48, d, 0.06)); add(P, 'cloth', rbox(sx * (w / 4 - arm / 4 + 0.002 * sx), 0.29, 0.07, (w - 2 * arm) / 2 - 0.006, sh - 0.29, d - 0.2, 0.055, 0.022)); add(P, 'cloth', rbox(sx * (w / 4 - arm / 4 + 0.002 * sx), 0.33, -d / 2 + 0.12, (w - 2 * arm) / 2 - 0.008, h - 0.33, 0.2, 0.075, 0.012)); }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', rbox(sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.035, 0.105, 0.035, 0.008, 0, 'y'));
      return { seat: { y: sh } };
    }
    if (s === 'mid') { // a walnut frame on tapered, splayed legs; a tight seat, two back cushions buttoned
      const sh = 0.43;
      add(P, 'wood', rbox(0, 0.2, 0.0, w, 0.05, d - 0.04, 0.012));
      for (const sx of [-1, 1]) { add(P, 'wood', rbox(sx * (w / 2 - 0.03), 0.25, 0.02, 0.045, 0.34, d - 0.08, 0.015, 0, 'z')); add(P, 'wood', rbox(sx * (w / 2 - 0.03), 0.57, 0.02, 0.07, 0.035, d - 0.08, 0.012, 0, 'z')); }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', cyl(sx * (w / 2 - 0.1), 0, sz * (d / 2 - 0.1), 0.012, 0.022, 0.21, 12, false, -sx * 0.12, -sz * 0.12));
      add(P, 'cloth', rbox(0, 0.25, 0.05, w - 0.1, sh - 0.25, d - 0.16, 0.035, 0.012));
      for (const sx of [-1, 1]) {
        add(P, 'cloth', rbox(sx * (w / 4 - 0.012), 0.42, -d / 2 + 0.13, w / 2 - 0.08, h - 0.42, 0.17, 0.05, 0.006));
        for (const bx of [-0.18, 0, 0.18]) for (const by of [0.56, 0.68]) add(P, 'cloth', zcyl(sx * (w / 4 - 0.012) + bx, by, -d / 2 + 0.215, 0.011, 0.008, 8));
      }
      return { seat: { y: sh } };
    }
    // showa: low, rolled arms with piping, dark legs of keyaki
    const sh = 0.4;
    add(P, 'cloth', rbox(0, 0.12, 0.02, w - 0.24, 0.17, d - 0.06, 0.03));
    add(P, 'cloth', rbox(0, 0.28, 0.06, w - 0.26, sh - 0.28, d - 0.18, 0.05, 0.016));
    add(P, 'cloth', rbox(0, 0.3, -d / 2 + 0.1, w - 0.24, h - 0.3, 0.18, 0.08, 0.01));
    for (const sx of [-1, 1]) { add(P, 'cloth', rbox(sx * (w / 2 - 0.07), 0.12, 0, 0.14, 0.36, d, 0.05)); add(P, 'cloth', zcyl(sx * (w / 2 - 0.07), 0.5, 0, 0.068, d - 0.016, 18)); for (const sz of [-1, 1]) add(P, 'dark', zcyl(sx * (w / 2 - 0.07), 0.5, sz * (d / 2 - 0.005), 0.07, 0.01, 18)); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', cyl(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.018, 0.02, 0.12, 10));
    return { seat: { y: sh } };
  };

  B.lowtable = (s, P, D) => {
    const { w, d, h } = D;
    if (s === 'plain') {
      add(P, 'wood', rbox(0, h - 0.03, 0, w, 0.03, d, 0.008));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', rbox(sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.04, h - 0.03, 0.04, 0.006, 0, 'y'));
      return { top: { y: h, w: w - 0.04, d: d - 0.04 } };
    }
    if (s === 'mid') { // a rounded-rectangle top, splayed tapered legs, a magazine shelf below
      add(P, 'wood', rbox(0, h - 0.028, 0, w, 0.028, d, 0.1));
      add(P, 'wood', rbox(0, 0.12, 0, w - 0.3, 0.018, d - 0.16, 0.02));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', cyl(sx * (w / 2 - 0.14), 0, sz * (d / 2 - 0.1), 0.011, 0.02, h - 0.025, 12, false, -sx * 0.1, -sz * 0.1));
      return { top: { y: h, w: w - 0.12, d: d - 0.1 } };
    }
    // showa: the chabudai, round, on four folding legs inside an apron
    const r = w / 2;
    add(P, 'wood', cyl(0, h - 0.025, 0, r, r, 0.025, 48));
    add(P, 'wood', cyl(0, h - 0.07, 0, r - 0.06, r - 0.06, 0.045, 40, true));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; add(P, 'wood', rbox(Math.cos(a) * (r - 0.12), 0, Math.sin(a) * (r - 0.12), 0.035, h - 0.06, 0.035, 0.005, 0, 'y')); }
    return { top: { y: h, w: w * 0.68, d: d * 0.68 } };
  };

  B.desk = (s, P, D) => {
    const { w, d, h } = D;
    if (s === 'plain') { // an oak top on black steel frames
      add(P, 'wood', rbox(0, h - 0.025, 0, w, 0.025, d, 0.005));
      for (const sx of [-1, 1]) { for (const sz of [-1, 1]) add(P, 'metal', rbox(sx * (w / 2 - 0.04), 0, sz * (d / 2 - 0.04), 0.02, h - 0.025, 0.02, 0.003, 0, 'y')); add(P, 'metal', rbox(sx * (w / 2 - 0.04), h - 0.06, 0, 0.02, 0.02, d - 0.08, 0.003, 0, 'z')); add(P, 'metal', rbox(sx * (w / 2 - 0.04), 0.0, 0, 0.02, 0.02, d - 0.08, 0.003, 0, 'z')); }
      add(P, 'metal', rbox(0, h - 0.06, -d / 2 + 0.04, w - 0.08, 0.02, 0.02, 0.003));
      return { top: { y: h, w: w - 0.04, d: d - 0.04 } };
    }
    if (s === 'mid') { // walnut, a slim drawer under the top, tapered legs
      add(P, 'wood', rbox(0, h - 0.025, 0, w, 0.025, d, 0.006));
      add(P, 'wood', rbox(0, h - 0.11, -0.01, w - 0.1, 0.085, d - 0.06, 0.006));
      add(P, 'wood', rbox(0.18, h - 0.1, d / 2 - 0.038, 0.4, 0.066, 0.006, 0.002));
      add(P, 'metal', rbox(0.18, h - 0.072, d / 2 - 0.03, 0.08, 0.01, 0.012, 0.004));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', cyl(sx * (w / 2 - 0.07), 0, sz * (d / 2 - 0.07), 0.012, 0.022, h - 0.1, 12, false, -sx * 0.06, -sz * 0.06));
      return { top: { y: h, w: w - 0.04, d: d - 0.04 } };
    }
    // showa: the study desk, a pedestal of three drawers on its right, iron pulls
    add(P, 'wood', rbox(0, h - 0.03, 0, w, 0.03, d, 0.006));
    add(P, 'wood', rbox(w / 2 - 0.2, 0, 0, 0.38, h - 0.03, d - 0.04, 0.006, 0, 'y'));
    add(P, 'wood', rbox(-w / 2 + 0.02, 0, 0, 0.03, h - 0.03, d - 0.04, 0.004, 0, 'y'));
    add(P, 'wood', rbox(-0.12, h - 0.03 - 0.4, -d / 2 + 0.03, w - 0.42, 0.4, 0.015, 0.003));
    for (let i = 0; i < 3; i++) { const y = 0.05 + i * 0.21; add(P, 'wood', rbox(w / 2 - 0.2, y, d / 2 - 0.018, 0.35, 0.19, 0.012, 0.003)); add(P, 'metal', rbox(w / 2 - 0.2, y + 0.11, d / 2 - 0.006, 0.07, 0.012, 0.012, 0.004)); }
    return { top: { y: h, w: w - 0.04, d: d - 0.04 } };
  };

  B.chair = (s, P, D) => {
    const { w, d, h } = D, sy = 0.44;
    if (s === 'plain') {
      add(P, 'wood', rbox(0, sy - 0.025, 0.02, w, 0.025, d - 0.04, 0.01));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', rbox(sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.04), 0.028, sy - 0.025, 0.028, 0.005, 0, 'y'));
      for (const sx of [-1, 1]) add(P, 'wood', rbox(sx * (w / 2 - 0.03), sy, -d / 2 + 0.04, 0.028, h - sy, 0.028, 0.005, 0, 'y'));
      add(P, 'wood', rbox(0, h - 0.12, -d / 2 + 0.04, w - 0.02, 0.09, 0.02, 0.008));
      return { seat: { y: sy } };
    }
    if (s === 'mid') { // a moulded seat and back on splayed teak legs
      add(P, 'wood', rbox(0, sy - 0.03, 0.02, w, 0.03, d - 0.06, 0.05, -0.012));
      add(P, 'wood', rbox(0, sy + 0.12, -d / 2 + 0.06, w - 0.06, h - sy - 0.12, 0.022, 0.04, 0, 'x'));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', cyl(sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.08), 0.01, 0.016, sy - 0.03, 10, false, -sx * 0.1, -sz * 0.1));
      return { seat: { y: sy } };
    }
    // showa: bentwood, a round seat and a hooped back
    add(P, 'wood', cyl(0, sy - 0.03, 0.03, 0.2, 0.2, 0.03, 32));
    add(P, 'wood', hoop(0, sy + 0.02, 0.03, 0.19, 0.012, Math.PI * 2, 0, Math.PI / 2));
    add(P, 'wood', hoop(0, sy + 0.1, -0.15, 0.17, 0.011, Math.PI, 0, 0.08));
    for (const sx of [-1, 1]) add(P, 'wood', cyl(sx * 0.17, sy - 0.02, -0.16, 0.011, 0.011, 0.14, 8));
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; add(P, 'wood', cyl(Math.cos(a) * 0.16, 0, 0.03 + Math.sin(a) * 0.16, 0.011, 0.014, sy - 0.03, 10, false, -Math.cos(a) * 0.08, -Math.sin(a) * 0.08)); }
    add(P, 'wood', hoop(0, 0.18, 0.03, 0.16, 0.008, Math.PI * 2, 0, Math.PI / 2));
    return { seat: { y: sy } };
  };

  B.shelf = (s, P, D) => {
    const { w, d, h } = D;
    if (s === 'plain') { // open, three boards between two sides; books below, room for keepsakes above
      for (const y of [0.0, 0.38, h - 0.025]) add(P, 'wood', rbox(0, y, 0, w, 0.025, d, 0.003));
      for (const sx of [-1, 1]) add(P, 'wood', rbox(sx * (w / 2 - 0.01), 0, 0, 0.02, h, d, 0.003, 0, 'y'));
      add(P, 'wood', rbox(0, 0.02, -d / 2 + 0.004, w - 0.04, h - 0.04, 0.006, 0.001, 0, 'x'));
      books(P, -w / 2 + 0.03, w / 2 - 0.03, 0.025, 0, d - 0.04, 0.34, 11);
      return { top: { y: h, w: w - 0.04, d: d - 0.04 }, rows: [{ y: 0.405, w: w - 0.06, d: d - 0.06, z: 0, hmax: h - 0.43 }] };
    }
    if (s === 'mid') { // a walnut bookcase, open above, sliding doors below
      add(P, 'wood', rbox(0, 0.06, 0, w, 0.025, d, 0.004)); add(P, 'wood', rbox(0, 0.35, 0, w - 0.03, 0.02, d - 0.02, 0.003)); add(P, 'wood', rbox(0, h - 0.025, 0, w, 0.025, d, 0.004));
      for (const sx of [-1, 1]) add(P, 'wood', rbox(sx * (w / 2 - 0.012), 0.06, 0, 0.024, h - 0.06, d, 0.004, 0, 'y'));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', cyl(sx * (w / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.01, 0.016, 0.065, 10));
      add(P, 'wood', rbox(-w / 4 + 0.006, 0.085, d / 2 - 0.02, w / 2 - 0.02, 0.26, 0.012, 0.003)); add(P, 'wood', rbox(w / 4 - 0.006, 0.085, d / 2 - 0.035, w / 2 - 0.02, 0.26, 0.012, 0.003));
      add(P, 'wood', rbox(0, 0.06, -d / 2 + 0.004, w - 0.04, h - 0.08, 0.006, 0.001, 0, 'x'));
      books(P, -w / 2 + 0.03, 0.05, 0.37, 0, d - 0.05, 0.3, 23);
      return { top: { y: h, w: w - 0.04, d: d - 0.04 }, rows: [{ y: 0.37, w: w / 2 - 0.12, d: d - 0.08, z: 0, x: w / 4, hmax: h - 0.4 }] };
    }
    // showa: a tansu, drawers in two columns and one across, iron ring pulls on their plates
    add(P, 'wood', rbox(0, 0.02, -0.01, w, h - 0.02, d - 0.02, 0.004, 0, 'y'));
    add(P, 'wood', rbox(0, 0, -0.01, w - 0.04, 0.03, d - 0.06, 0.004));
    const rows = [[0.06, 0.2, 2], [0.28, 0.2, 2], [0.5, 0.2, 1]];
    for (const [y, hh, n] of rows) for (let i = 0; i < n; i++) {
      const dw = (w - 0.06) / n, x = -w / 2 + 0.03 + dw * (i + 0.5);
      add(P, 'wood', rbox(x, y, d / 2 - 0.014, dw - 0.012, hh - 0.012, 0.012, 0.002));
      add(P, 'metal', rbox(x, y + hh / 2 - 0.006, d / 2 - 0.006, 0.07, 0.05, 0.004, 0.002));
      add(P, 'metal', hoop(x, y + hh / 2 - 0.02, d / 2 - 0.003, 0.022, 0.003, Math.PI, 0, 0));
    }
    return { top: { y: h, w: w - 0.04, d: d - 0.06 } };
  };

  B.lamp = (s, P, D) => {
    const { h } = D;
    if (s === 'plain') { // an oak stem on a steel disc, a linen drum
      add(P, 'metal', cyl(0, 0, 0, 0.14, 0.14, 0.022, 28));
      add(P, 'wood', cyl(0, 0.022, 0, 0.012, 0.012, h - 0.3, 10));
      add(P, 'shade', cyl(0, h - 0.3, 0, 0.19, 0.19, 0.3, 32, true));
      return { light: { y: h - 0.16, k: 1 } };
    }
    if (s === 'mid') { // a walnut tripod, a cone shade turned down a little
      for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; add(P, 'wood', cyl(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2, 0.012, 0.016, 1.15, 10, false, -Math.cos(a) * 0.155, -Math.sin(a) * 0.155)); }
      add(P, 'wood', cyl(0, 1.12, 0, 0.011, 0.011, h - 1.3, 8));
      add(P, 'shade', cyl(0, h - 0.27, 0, 0.23, 0.12, 0.27, 32, true));
      add(P, 'metal', cyl(0, h - 0.06, 0, 0.12, 0.05, 0.05, 20));
      return { light: { y: h - 0.16, k: 1 } };
    }
    // showa: an andon, washi on a square frame of keyaki on four feet
    const a = 0.15, top = h;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', rbox(sx * a, 0, sz * a, 0.025, top, 0.025, 0.004, 0, 'y'));
    for (const y of [0.12, top - 0.02]) for (const sz of [-1, 1]) { add(P, 'wood', rbox(0, y, sz * a, 2 * a, 0.02, 0.02, 0.003)); add(P, 'wood', rbox(sz * a, y, 0, 0.02, 0.02, 2 * a, 0.003, 0, 'z')); }
    add(P, 'shade', rbox(0, 0.14, 0, 2 * a - 0.01, top - 0.17, 2 * a - 0.01, 0.002, 0, 'y'));
    return { light: { y: top * 0.55, k: 0.8 } };
  };

  B.tablelamp = (s, P, D) => {
    const { h } = D;
    if (s === 'plain') { // a glazed ceramic gourd, a linen drum
      add(P, 'pot', lathe([[0, 0], [0.06, 0.005], [0.075, 0.07], [0.05, 0.17], [0.018, 0.22], [0.012, 0.25], [0, 0.25]], 0, 0));
      add(P, 'shade', cyl(0, h - 0.19, 0, 0.13, 0.11, 0.19, 28, true));
      return { light: { y: h - 0.1, k: 0.55 } };
    }
    if (s === 'mid') { // a brass mushroom: a dome of amber glass on a slender stem
      add(P, 'metal', cyl(0, 0, 0, 0.08, 0.08, 0.015, 24));
      add(P, 'metal', cyl(0, 0.015, 0, 0.008, 0.008, h - 0.13, 8));
      add(P, 'shade', lathe([[0.15, 0], [0.145, 0.04], [0.12, 0.085], [0.07, 0.115], [0, 0.125]].map(([r, y]) => [r, y + h - 0.125]), 0, 0, 32));
      return { light: { y: h - 0.07, k: 0.5 } };
    }
    // showa: a washi globe on a turned foot
    add(P, 'wood', lathe([[0, 0], [0.07, 0], [0.07, 0.02], [0.03, 0.04], [0.02, 0.06], [0, 0.06]], 0, 0, 24));
    add(P, 'shade', lathe(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [Math.sin(a) * 0.13, 0.06 + 0.14 - Math.cos(a) * 0.14]; }), 0, 0, 28));
    return { light: { y: 0.2, k: 0.5 } };
  };

  B.plant = (s, P, D) => {
    const { h } = D, r = rng(s.length * 31 + 5);
    if (s === 'plain') { // a fiddle-leaf fig in a glazed pot
      add(P, 'pot', lathe([[0.15, 0], [0.18, 0.02], [0.2, 0.3], [0.19, 0.31], [0.175, 0.3], [0, 0.29]], 0, 0));
      add(P, 'soil', cyl(0, 0.27, 0, 0.18, 0.18, 0.01, 20));
      add(P, 'wood', cyl(0, 0.27, 0, 0.018, 0.012, h - 0.45, 8));
      for (let i = 0; i < 22; i++) { const t = i / 22, y = 0.5 + t * (h - 0.62), a = i * 2.39996; add(P, 'leaf', leaf(Math.cos(a) * 0.02, y, Math.sin(a) * 0.02, 0.2 + r() * 0.06, 0.13 + r() * 0.03, -a + Math.PI / 2, 0.6 + r() * 0.5, 0.18)); }
      return {};
    }
    if (s === 'mid') { // a snake plant in a charcoal pot on a stand of tapered legs
      add(P, 'wood', rbox(0, 0.3, 0, 0.26, 0.02, 0.26, 0.004));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', cyl(sx * 0.11, 0, sz * 0.11, 0.008, 0.012, 0.3, 8, false, -sx * 0.1, -sz * 0.1));
      add(P, 'pot', lathe([[0.1, 0.32], [0.12, 0.34], [0.13, 0.52], [0.122, 0.53], [0, 0.51]], 0, 0));
      add(P, 'soil', cyl(0, 0.5, 0, 0.12, 0.12, 0.01, 18));
      for (let i = 0; i < 9; i++) { const a = i * 2.39996; add(P, 'leaf', blade(Math.cos(a) * 0.05, 0.5, Math.sin(a) * 0.05, h - 0.55 - r() * 0.15, 0.05 + r() * 0.02, -a, 0.08 + r() * 0.08, 0.6)); }
      return {};
    }
    // showa: an aspidistra (haran) in an iron-glazed pot: broad leaves on long stalks from the soil
    add(P, 'pot', lathe([[0.15, 0], [0.17, 0.02], [0.18, 0.24], [0.2, 0.26], [0.19, 0.27], [0, 0.25]], 0, 0));
    add(P, 'soil', cyl(0, 0.24, 0, 0.17, 0.17, 0.01, 20));
    for (let i = 0; i < 12; i++) { const a = i * 2.39996, L = h - 0.3 - r() * 0.15; add(P, 'leaf', blade(Math.cos(a) * 0.04, 0.24, Math.sin(a) * 0.04, L, 0.09, -a, 0.35 + r() * 0.2, 0.2)); }
    return {};
  };

  B.pot = (s, P, D) => {
    const r = rng(s.length * 17 + 3);
    if (s === 'plain') { // a pothos trailing over a white pot's rim
      add(P, 'pot', lathe([[0.07, 0], [0.085, 0.01], [0.09, 0.12], [0.084, 0.125], [0, 0.115]], 0, 0));
      add(P, 'soil', cyl(0, 0.11, 0, 0.082, 0.082, 0.008, 16));
      for (let i = 0; i < 16; i++) { const a = i * 2.39996, o = i < 6 ? 0 : 0.035; add(P, 'leaf', leaf(Math.cos(a) * (0.03 + o), 0.12 - o * 0.7, Math.sin(a) * (0.03 + o), 0.06, 0.045, -a + Math.PI / 2, 0.9 + r() * 0.6 + o * 6, 0.1)); }
      return {};
    }
    if (s === 'mid') { // a column cactus in a terracotta pot
      add(P, 'pot', lathe([[0.05, 0], [0.065, 0.01], [0.07, 0.09], [0.075, 0.1], [0, 0.095]], 0, 0));
      add(P, 'soil', cyl(0, 0.09, 0, 0.065, 0.065, 0.008, 16));
      add(P, 'leaf', lathe([[0.028, 0], [0.032, 0.05], [0.03, 0.12], [0.02, 0.14], [0, 0.145]].map(([q, y]) => [q, y + 0.09]), 0, 0, 12));
      add(P, 'leaf', lathe([[0.016, 0], [0.018, 0.04], [0.01, 0.06], [0, 0.062]].map(([q, y]) => [q, y + 0.14]), 0.035, 0, 10));
      return {};
    }
    // showa: rosemary in a celadon bowl
    add(P, 'pot', lathe([[0.06, 0], [0.09, 0.02], [0.1, 0.08], [0.095, 0.085], [0, 0.075]], 0, 0));
    add(P, 'soil', cyl(0, 0.07, 0, 0.09, 0.09, 0.008, 16));
    for (let i = 0; i < 26; i++) { const a = i * 2.39996; add(P, 'leaf', blade(Math.cos(a) * 0.04 * r(), 0.07, Math.sin(a) * 0.04 * r(), 0.1 + r() * 0.06, 0.008, -a, 0.15 + r() * 0.2, 0.1)); }
    return {};
  };

  B.rug = (s, P, D) => {
    const { w, d, h } = D;
    if (s === 'showa') { // a rush mat bound in cloth along its long sides
      add(P, 'rush', rbox(0, 0, 0, w - 0.06, h, d, 0.003, 0, 'x'));
      for (const sz of [-1, 1]) add(P, 'cloth', rbox(0, 0, sz * (d / 2 - 0.015), w, h + 0.002, 0.03, 0.003));
      for (const sx of [-1, 1]) add(P, 'rush', rbox(sx * (w / 2 - 0.015), 0, 0, 0.03, h, d - 0.06, 0.003));
      return {};
    }
    add(P, 'rug', rbox(0, 0, 0, w, h, d, 0.004));
    if (s === 'mid') for (const k of [0.09, 0.13]) { // a woven border, two bands in its weft
      for (const sz of [-1, 1]) add(P, 'cloth', rbox(0, 0.0005, sz * (d / 2 - k), w - 2 * k + 0.02, h, 0.018, 0.002));
      for (const sx of [-1, 1]) add(P, 'cloth', rbox(sx * (w / 2 - k), 0.0005, 0, 0.018, h, d - 2 * k + 0.02, 0.002));
    }
    return {};
  };

  // the futon: laid out (a shikibuton, a pillow, the kakebuton turned back) or folded in three at its foot (furnish.js
  // shows one). Its footprint is laid: the floor it needs is kept for it either way
  B.futon = (s, P, D, Q) => {
    const { w, d } = D, cover = s === 'mid' ? 'stripe' : s === 'showa' ? 'kasuri' : 'cover';
    const L = Q.laid = {}, F = Q.folded = {};
    add(L, 'linen', rbox(0, 0, 0, w - 0.1, 0.085, d, 0.035, 0.01));
    add(L, 'linen', rbox(0, 0.07, -d / 2 + 0.23, w - 0.5, 0.11, 0.32, 0.05, 0.03));
    add(L, cover, rbox(0, 0.07, 0.3, w, 0.08, d - 0.56, 0.04, 0.02));
    add(L, cover, rbox(0, 0.07, -d / 2 + 0.56, w, 0.13, 0.2, 0.07));
    const fz = d / 2 - 0.36; // (folded at its foot)
    add(F, 'linen', rbox(0, 0, fz, w - 0.3, 0.1, 0.68, 0.04));
    add(F, 'linen', rbox(0, 0.095, fz, w - 0.32, 0.095, 0.66, 0.04));
    add(F, cover, rbox(0, 0.185, fz, w - 0.29, 0.145, 0.69, 0.06, 0.012));
    add(F, 'linen', rbox(0, 0.325, fz - 0.05, 0.46, 0.095, 0.32, 0.045, 0.015));
    return { sleep: { y: 0.09 }, folds: true };
  };

  B.bed = (s, P, D) => {
    const { w, d, h } = D, my = s === 'plain' ? 0.18 : 0.26;
    if (s === 'plain') { add(P, 'wood', rbox(0, 0, 0, w, 0.18, d, 0.01)); }
    else if (s === 'mid') {
      add(P, 'wood', rbox(0, 0.16, 0, w, 0.1, d, 0.01));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', cyl(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.12), 0.014, 0.022, 0.17, 12, false, -sx * 0.08, -sz * 0.08));
      add(P, 'wood', rbox(0, 0.2, -d / 2 + 0.015, w, h - 0.2, 0.03, 0.012)); // the headboard
    } else {
      add(P, 'wood', rbox(0, 0.06, 0, w, 0.2, d, 0.006));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', rbox(sx * (w / 2 - 0.04), 0, sz * (d / 2 - 0.04), 0.05, 0.08, 0.05, 0.004, 0, 'y'));
      add(P, 'wood', rbox(0, 0.06, -d / 2 + 0.02, w, h - 0.06, 0.04, 0.006));
      for (let i = 0; i < 5; i++) add(P, 'wood', rbox(-w / 2 + 0.12 + i * (w - 0.24) / 4, 0.3, -d / 2 + 0.044, 0.04, h - 0.38, 0.01, 0.003, 0, 'y'));
    }
    add(P, 'linen', rbox(0, my, 0.02, w - 0.04, 0.16, d - 0.08, 0.04));
    add(P, 'linen', rbox(0, my + 0.15, -d / 2 + 0.25, w - 0.36, 0.1, 0.3, 0.05, 0.025));
    add(P, 'cover', rbox(0, my + 0.13, 0.28, w, 0.07, d - 0.6, 0.035, 0.012));
    add(P, 'cover', rbox(0, my + 0.13, -d / 2 + 0.55, w, 0.11, 0.18, 0.055));
    return { sleep: { y: my + 0.16 } };
  };

  B.record = (s, P, D) => {
    const { w, d, h } = D;
    const deck = (x, y, z) => { // a belt-drive turntable: a plinth, a platter with a record, the arm at rest
      add(P, 'dark', rbox(x, y, z, 0.44, 0.08, 0.35, 0.008));
      add(P, 'chrome', cyl(x - 0.04, y + 0.08, z, 0.15, 0.15, 0.018, 40));
      add(P, 'vinyl', cyl(x - 0.04, y + 0.098, z, 0.149, 0.149, 0.003, 40));
      add(P, 'label', cyl(x - 0.04, y + 0.1, z, 0.045, 0.045, 0.0015, 24));
      add(P, 'chrome', cyl(x + 0.15, y + 0.08, z - 0.11, 0.022, 0.022, 0.03, 16));
      add(P, 'chrome', rbox(x + 0.12, y + 0.105, z - 0.02, 0.008, 0.008, 0.2, 0.003, 0, 'z'));
    };
    if (s === 'plain') { // a low media unit in ash, records filed in its open side, the deck on top
      add(P, 'wood', rbox(0, 0.05, 0, w, 0.025, d, 0.004)); add(P, 'wood', rbox(0, h - 0.11, 0, w, 0.025, d, 0.004));
      for (const sx of [-1, 0, 1]) add(P, 'wood', rbox(sx * (w / 2 - 0.0125), 0.05, 0, 0.025, h - 0.14, d, 0.004, 0, 'y'));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'metal', cyl(sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.012, 0.012, 0.05, 8));
      for (let i = 0; i < 26; i++) add(P, i % 5 === 2 ? 'label' : i % 3 ? 'paper' : 'dark', rbox(-w / 2 + 0.05 + i * 0.013, 0.075, 0, 0.004, 0.31, 0.31, 0.001, 0, 'y'));
      add(P, 'grille', rbox(w / 4, 0.08, d / 2 - 0.02, w / 2 - 0.06, h - 0.22, 0.01, 0.004));
      deck(-0.04, h - 0.085, 0.01);
      return { music: { y: h }, top: null };
    }
    if (s === 'mid') { // a walnut console: a lid over the deck, a cloth grille each side, on tapered legs
      add(P, 'wood', rbox(0, 0.2, 0, w, h - 0.2, d, 0.01, 0, 'x'));
      for (const sx of [-1, 1]) add(P, 'grille', rbox(sx * (w / 2 - 0.2), 0.25, d / 2 - 0.003, 0.3, h - 0.32, 0.008, 0.004));
      add(P, 'dark', rbox(0, 0.25, d / 2 - 0.003, 0.38, h - 0.32, 0.008, 0.004));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', cyl(sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.012, 0.02, 0.2, 10, false, -sx * 0.1, -sz * 0.1));
      deck(0, h - 0.002, 0);
      return { music: { y: h } };
    }
    // showa: a stereo console in keyaki, speakers in cloth behind fretwork, on short feet
    add(P, 'wood', rbox(0, 0.06, 0, w, h - 0.06, d, 0.006, 0, 'x'));
    for (const sx of [-1, 1]) { add(P, 'grille', rbox(sx * (w / 2 - 0.17), 0.1, d / 2 - 0.004, 0.28, h - 0.18, 0.008, 0.002)); for (let i = 0; i < 7; i++) add(P, 'wood', rbox(sx * (w / 2 - 0.17), 0.12 + i * (h - 0.22) / 6, d / 2 + 0.001, 0.28, 0.012, 0.008, 0.002)); }
    add(P, 'chrome', rbox(0, h - 0.17, d / 2 + 0.002, 0.34, 0.05, 0.006, 0.003));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(P, 'wood', rbox(sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.05, 0.06, 0.05, 0.004, 0, 'y'));
    deck(0, h - 0.002, 0);
    return { music: { y: h } };
  };

  // ------------------------------------------------------------------ a piece, made
  // col: the chosen colour's name in the kind's palette slot; what each other part is made of is the style's
  function tones(kind, style, col) {
    const K = KINDS[kind], S = K.styles[style], slot = K.slot, pick = PAL[slot][col] != null ? PAL[slot][col] : PAL[slot][S.col];
    const wood = slot === 'wood' ? pick : { sofa: { plain: PAL.wood.oak, mid: PAL.wood.walnut, showa: PAL.wood.keyaki }, lamp: { plain: PAL.wood.oak, mid: PAL.wood.walnut, showa: PAL.wood.keyaki }, tablelamp: { showa: PAL.wood.keyaki }, plant: { mid: PAL.wood.walnut }, bed: { plain: PAL.wood.pale_oak, mid: PAL.wood.walnut, showa: PAL.wood.keyaki }, rug: {} }[kind]?.[style] ?? PAL.wood.oak;
    const metal = kind === 'tablelamp' && style === 'mid' ? PAL.metal.brass : kind === 'shelf' && style === 'showa' ? 0x2c2622 : PAL.metal.black;
    return { wood, cloth: slot === 'cloth' ? pick : kind === 'rug' ? ({ mid: 0xe3dccd, showa: 0x2f3a33 })[style] || 0x8a8278 : 0x8a8278, metal, shade: slot === 'shade' ? pick : 0xeee4d2,
      pot: slot === 'pot' ? pick : PAL.pot.white_glaze, cover: slot === 'cover' ? pick : 0xeeeae2, stripe: slot === 'cover' ? pick : 0xeeeae2, kasuri: slot === 'cover' ? pick : 0xeeeae2,
      linen: 0xefebe3, leaf: kind === 'pot' && style === 'mid' ? 0x5d7a4e : style === 'mid' ? 0x4c6a3e : T.leaf, soil: T.soil, rush: T.rush, rug: slot === 'rug' ? pick : 0xd9d1c1,
      paper: T.paper, dark: kind === 'record' ? 0x26211d : T.black, chrome: T.chrome, vinyl: T.vinyl, label: T.label, grille: T.grille, oak: PAL.wood.oak };
  }
  function meshes(parts, tone, into) {
    const mats = {};
    for (const [key, list] of Object.entries(parts)) {
      const look = key.startsWith('book_') ? 'paper' : key;
      const hex = key.startsWith('book_') ? parseInt(key.slice(5), 16) : tone[key] != null ? tone[key] : 0x888888;
      const m = new THREE.Mesh(merge(list), material(look, hex));
      m.name = key; m.userData.part = key; m.castShadow = false; m.receiveShadow = false;
      into.add(m); mats[key] = m.material;
    }
    return mats;
  }
  function build(kind, style, col) {
    const K = KINDS[kind], S = K.styles[style] || K.styles.plain;
    const P = {}, Q = {};
    const info = B[kind](style, P, S, Q) || {};
    const group = new THREE.Group(); group.name = `furn_${kind}_${style}`;
    const tone = tones(kind, style, col);
    const mats = meshes(P, tone, group);
    if (info.folds) { // (the futon: two states, one shown)
      const laid = new THREE.Group(), folded = new THREE.Group(); laid.name = 'laid'; folded.name = 'folded';
      Object.assign(mats, meshes(Q.laid, tone, laid), meshes(Q.folded, tone, folded));
      group.add(laid, folded); group.userData.laid = laid; group.userData.folded = folded;
    }
    return Object.assign({ group, dims: { w: S.w, d: S.d, h: S.h }, mats, price: S.price, col: PAL[K.slot][col] != null ? col : S.col }, info);
  }
  return { KINDS, PAL, ORDER, STYLES, build, tones };
})();
