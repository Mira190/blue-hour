// The field notebook's things, made (docs/FINDS.md "The things"). Each is a small real kind of thing a walker in Shibuya
// notices, at the size the real one has, modelled in three.js with its relief in a normal map drawn from a height field,
// never a floating icon. Nothing glows: every material is lit by the city's own light, as the street's other things are.
//
//   OEFindKit.make(f, q) -> { group, at: THREE.Vector3 (the point the eye looks at), n: THREE.Vector3 | null (the face's
//                             outward normal, for a flat thing), tick(dt, ctx) | null, dispose() }
//   f: a find of game.finds.list (its kind, art and place); q: { px: the texture size a tier affords (512 or 256) }
//
// A thing's place, in map metres (x east, y north, z up; the world is THREE's x, z up as y, -y as z):
//   ground  { at: [x, y, z] on the drawn ground, h: its design's top, degrees from north, clockwise }
//   wall    { at: [x, y, z] the middle of the thing on the drawn face, n: [nx, ny] outward }
//   pole    { post: [x, y], r: the post's radius, z, az: degrees from north to the side it is on }
//   stand   { at: [x, y, z] on the drawn top it stands or lies on, h: the way it faces }
// Its colours have a cause each: the iron's raised parts polished by feet, the paint worn where shoes cross it, a
// sticker's ink faded by the sun on its south side. Nothing is aged at random (AGENTS.md, "The bar").
'use strict';
window.OEFindKit = (function () {
  const D2R = Math.PI / 180;
  const W = (x, y, z) => new THREE.Vector3(x, z, -y);
  // a seeded random, so that a thing is the same every time it is made
  function rnd(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const JP = '"Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic", "Meiryo", sans-serif';
  const JPM = '"Shippori Mincho", "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif';

  function texOf(c, srgb = true) {
    const t = new THREE.CanvasTexture(c);
    if (srgb) { if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; }
    t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }
  // a normal map from a height field drawn in grey (white high): the slope by central differences, in tangent space
  function normalOf(hc, strength = 3) {
    const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data, out = canvas(w, h), oc = out.getContext('2d'), img = oc.createImageData(w, h), d = img.data;
    const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y - 1) - H(x, y + 1)) * strength, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      d[i] = (dx / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    oc.putImageData(img, 0, 0);
    return texOf(out, false);
  }
  // a soft blur of a height canvas (cast iron's edges are rounded by the mould and by wear, never cut sharp)
  function soften(c, px) { const o = canvas(c.width, c.height), g = o.getContext('2d'); g.filter = `blur(${px}px)`; g.drawImage(c, 0, 0); return o; }

  // ------------------------------------------------------------------ cast iron lids
  // one height field drawn for each design; the colour follows from it: the raised parts dark iron polished to a
  // grey sheen by feet, the hollows matt and darker. A painted lid keeps its paint in the hollows and loses it on the tops.
  const COVER = {
    sewer23: { d: 0.66, round: true },  // the 23 wards' design lid, 60 cm inside its frame (Tokyo Sewerage Bureau, from 2001)
    dogensaka: { d: 0.66, round: true, gold: true }, // DOG・EN・SAKA: a crowd on the crossing, or dogs, as it is turned
    hachiko: { d: 0.5, round: false },  // the square lid with Hachiko standing, round the statue
    dogs5: { d: 0.26, round: true },    // the house connection's small lid, the same design shrunk ("five dogs at a dish")
    hydrant: { d: 0.42, round: true, paint: '#d9a514' }, // 消火栓, the water bureau's, painted yellow
    ntt: { d: 0.46, round: false },     // a telephone handhole's square lid
    gas: { d: 0.2, round: true },       // a gas valve's small lid
  };
  function blossom(g, x, y, r, rot = 0) { // a five-petalled cherry blossom, each petal notched at its tip
    g.save(); g.translate(x, y); g.rotate(rot);
    for (let i = 0; i < 5; i++) {
      g.save(); g.rotate(i * Math.PI * 2 / 5);
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * 0.55, -r * 0.35, -r * 0.5, -r * 0.95, -r * 0.12, -r); g.lineTo(0, -r * 0.82); g.lineTo(r * 0.12, -r); g.bezierCurveTo(r * 0.5, -r * 0.95, r * 0.55, -r * 0.35, 0, 0); g.fill();
      g.restore();
    }
    g.restore();
  }
  function ginkgo(g, x, y, r, rot) { // a ginkgo leaf: the fan, its notch, the stalk
    g.save(); g.translate(x, y); g.rotate(rot);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, -Math.PI * 0.82, -Math.PI * 0.18); g.closePath(); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(0, -r * 0.45); g.lineTo(-r * 0.06, -r * 1.05); g.lineTo(r * 0.06, -r * 1.05); g.fill();
    g.globalCompositeOperation = 'source-over'; g.fillRect(-r * 0.04, 0, r * 0.08, r * 0.45);
    g.restore();
  }
  function gull(g, x, y, s, rot) { // a black-headed gull in flight: a shallow M of the wings and the body
    g.save(); g.translate(x, y); g.rotate(rot); g.lineCap = 'round'; g.lineWidth = s * 0.16;
    g.beginPath(); g.moveTo(-s, s * 0.1); g.quadraticCurveTo(-s * 0.5, -s * 0.45, 0, 0.05 * s); g.quadraticCurveTo(s * 0.5, -s * 0.45, s, s * 0.1); g.stroke();
    g.beginPath(); g.ellipse(0, s * 0.08, s * 0.12, s * 0.3, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function figure(g, x, y, s, rot, dog) { // a walker seen from above, or a dog: the trick picture of DOG・EN・SAKA
    g.save(); g.translate(x, y); g.rotate(rot);
    if (dog) { g.beginPath(); g.ellipse(0, 0, s * 0.22, s * 0.5, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(0, -s * 0.55, s * 0.2, 0, Math.PI * 2); g.fill(); g.fillRect(-s * 0.2, -s * 0.78, s * 0.1, s * 0.16); g.fillRect(s * 0.1, -s * 0.78, s * 0.1, s * 0.16); g.lineWidth = s * 0.08; g.beginPath(); g.arc(s * 0.1, s * 0.55, s * 0.14, Math.PI, Math.PI * 2.2); g.stroke(); } else { g.beginPath(); g.arc(0, -s * 0.15, s * 0.18, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(0, s * 0.2, s * 0.32, s * 0.22, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
  function coverHeight(art, n, seed) {
    const c = canvas(n, n), g = c.getContext('2d'), C = n / 2, R = n / 2, rr = rnd(seed), spec = COVER[art];
    g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
    g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    // the frame: a flat ring a little higher than the lid's field
    if (spec.round) { g.fillStyle = '#8a8a8a'; g.beginPath(); g.arc(C, C, R * 0.995, 0, Math.PI * 2); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(C, C, R * 0.9, 0, Math.PI * 2); g.fill(); g.fillStyle = '#404040'; g.beginPath(); g.arc(C, C, R * 0.885, 0, Math.PI * 2); g.fill(); }
    else { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, n, n); g.fillStyle = '#000'; g.fillRect(n * 0.05, n * 0.05, n * 0.9, n * 0.9); g.fillStyle = '#404040'; g.fillRect(n * 0.06, n * 0.06, n * 0.88, n * 0.88); }
    g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    if (art === 'sewer23' || art === 'dogs5') {
      // the field: blossoms in a ring and at the middle, ginkgo leaves between, gulls over them; a cap at the centre
      const k = art === 'dogs5' ? 1.25 : 1;
      for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.2; blossom(g, C + Math.cos(a) * R * 0.6, C + Math.sin(a) * R * 0.6, R * 0.17 * k, a); }
      for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * Math.PI * 2 + 0.2; ginkgo(g, C + Math.cos(a) * R * 0.7, C + Math.sin(a) * R * 0.7, R * 0.11 * k, a + Math.PI / 2); }
      if (art === 'sewer23') for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.6; gull(g, C + Math.cos(a) * R * 0.36, C + Math.sin(a) * R * 0.36, R * 0.08, a + Math.PI / 2); }
      g.lineWidth = n * 0.012; g.beginPath(); g.arc(C, C, R * 0.2, 0, Math.PI * 2); g.stroke(); // the cap's seat
      g.fillStyle = '#9a9a9a'; g.beginPath(); g.arc(C, C, R * 0.17, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i * i + j * j <= 5) { g.beginPath(); g.arc(C + i * R * 0.055, C + j * R * 0.055, R * 0.017, 0, Math.PI * 2); g.fill(); }
      if (art === 'sewer23') { g.font = `700 ${Math.round(n * 0.045)}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('汚 水', C, C + R * 0.8); g.fillText('下 水 道', C, C - R * 0.8); }
    } else if (art === 'dogensaka') {
      // rows of walkers on the crossing's diagonals; turned, the same marks read as dogs (two of them unlike the rest)
      for (let r = 0.3; r < 0.86; r += 0.105) { const m = Math.round(r * 30); for (let i = 0; i < m; i++) { const a = i / m * Math.PI * 2 + r * 3; figure(g, C + Math.cos(a) * R * r, C + Math.sin(a) * R * r, R * 0.07, a + Math.PI / 2, i % 9 === 0); } }
      g.fillStyle = '#000'; g.beginPath(); g.arc(C, C, R * 0.27, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8e8e8'; g.beginPath(); g.arc(C, C, R * 0.25, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#000'; g.font = `800 ${Math.round(n * 0.05)}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DOG・EN', C, C - R * 0.06); g.fillText('SAKA', C, C + R * 0.08);
    } else if (art === 'hachiko') {
      // a field of small raised squares (to grip a shoe) round a panel with the dog standing, ears up, tail curled
      for (let i = 0; i < 18; i++) for (let j = 0; j < 18; j++) { const x = n * (0.09 + i * 0.046), y = n * (0.09 + j * 0.046); if (Math.abs(x - C) < n * 0.3 && Math.abs(y - C) < n * 0.3) continue; g.fillRect(x, y, n * 0.026, n * 0.026); }
      g.lineWidth = n * 0.012; g.strokeRect(n * 0.21, n * 0.21, n * 0.58, n * 0.58);
      g.save(); g.translate(C, C + n * 0.03); const s = n * 0.0021;
      g.beginPath(); g.ellipse(0, 0, 80 * s, 34 * s, 0, 0, Math.PI * 2); g.fill(); // body
      g.beginPath(); g.ellipse(-78 * s, -38 * s, 30 * s, 26 * s, -0.3, 0, Math.PI * 2); g.fill(); // head
      g.beginPath(); g.moveTo(-104 * s, -40 * s); g.lineTo(-128 * s, -30 * s); g.lineTo(-100 * s, -22 * s); g.fill(); // muzzle
      g.beginPath(); g.moveTo(-82 * s, -62 * s); g.lineTo(-74 * s, -90 * s); g.lineTo(-64 * s, -58 * s); g.fill(); // ear
      for (const lx of [-58, -36, 44, 66]) g.fillRect(lx * s, 20 * s, 11 * s, 62 * s); // legs
      g.lineWidth = 12 * s; g.beginPath(); g.arc(88 * s, -22 * s, 20 * s, Math.PI * 0.6, Math.PI * 2.1); g.stroke(); // the curled tail
      g.restore();
      g.font = `700 ${Math.round(n * 0.045)}px ${JP}`; g.textAlign = 'center'; g.fillText('ハチ公', C, n * 0.78);
    } else if (art === 'hydrant') {
      g.lineWidth = n * 0.016; for (let r = 0.32; r < 0.85; r += 0.11) { g.beginPath(); g.arc(C, C, R * r, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = '#000'; g.fillRect(n * 0.16, C - n * 0.11, n * 0.68, n * 0.22); g.fillStyle = '#fff';
      g.font = `800 ${Math.round(n * 0.15)}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('消火栓', C, C + n * 0.005);
    } else if (art === 'ntt') {
      for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const x = n * (0.1 + i * 0.068), y = n * (0.1 + j * 0.068); g.save(); g.translate(x + n * 0.02, y + n * 0.02); g.rotate((i + j) % 2 ? 0 : Math.PI / 2); g.fillRect(-n * 0.022, -n * 0.007, n * 0.044, n * 0.014); g.restore(); }
      g.fillStyle = '#000'; g.fillRect(C - n * 0.17, C - n * 0.08, n * 0.34, n * 0.16); g.fillStyle = '#fff';
      g.font = `800 ${Math.round(n * 0.12)}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NTT', C, C + n * 0.005);
    } else if (art === 'gas') {
      for (let i = -6; i <= 6; i++) { g.save(); g.translate(C, C); g.rotate(Math.PI / 4); g.fillRect(i * n * 0.07 - n * 0.012, -n * 0.45, n * 0.024, n * 0.9); g.restore(); }
      g.fillStyle = '#000'; g.beginPath(); g.arc(C, C, R * 0.36, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff';
      g.font = `800 ${Math.round(n * 0.2)}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ガス', C, C + n * 0.01);
    }
    // round lids: everything outside the frame is the pavement's (cut away by the geometry, kept black here)
    void rr;
    return c;
  }
  function makeCover(f, q) {
    const spec = COVER[f.art] || COVER.sewer23, n = q.px, seed = hash(f.id);
    const hc = soften(coverHeight(f.art, n, seed), n / 512 * 1.3), hd = hc.getContext('2d').getImageData(0, 0, n, n).data;
    // the colour, the roughness and the metal from the height: polished tops, matt hollows (and paint, gold, kept where feet don't reach)
    const col = canvas(n, n), cg = col.getContext('2d'), ci = cg.createImageData(n, n), cd = ci.data;
    const rough = canvas(n, n), rgc = rough.getContext('2d'), ri = rgc.createImageData(n, n), rd = ri.data;
    const paint = spec.paint ? new THREE.Color(spec.paint) : null, gold = new THREE.Color('#b8923e');
    for (let i = 0; i < n * n; i++) {
      const h = hd[i * 4] / 255, x = i % n, y = (i / n) | 0, r = Math.hypot(x - n / 2, y - n / 2) / (n / 2);
      // (cast iron in a street: dark, oxidised in the hollows, the raised tops polished a shade lighter and smoother by
      // shoes; a little metal on the tops only. Lighter or more metallic, it read as a silver plate in daylight)
      let cr = 0.065 + 0.1 * h, cgg = 0.062 + 0.095 * h, cb = 0.058 + 0.088 * h, ro = 0.9 - 0.3 * h, me = 0.04 + 0.18 * h; // (sRGB about 72 in the hollows to 108 on the tops: darker than pale paving, never black; too dark, the relief was lost at night)
      if (paint) { const keep = 1 - Math.max(0, (h - 0.55) / 0.45) * 0.75; cr = cr * (1 - keep) + paint.r * 0.42 * keep; cgg = cgg * (1 - keep) + paint.g * 0.42 * keep; cb = cb * (1 - keep) + paint.b * 0.42 * keep; me *= 1 - keep; ro = ro * (1 - keep) + 0.75 * keep; }
      if (spec.gold && r < 0.255) { cr = gold.r * (0.35 + 0.3 * h); cgg = gold.g * (0.35 + 0.3 * h); cb = gold.b * (0.35 + 0.3 * h); me = 0.85; ro = 0.4 + 0.2 * (1 - h); }
      const s = v => Math.round(Math.pow(Math.min(1, v), 1 / 2.2) * 255);
      cd[i * 4] = s(cr); cd[i * 4 + 1] = s(cgg); cd[i * 4 + 2] = s(cb); cd[i * 4 + 3] = 255;
      rd[i * 4] = 0; rd[i * 4 + 1] = Math.round(ro * 255); rd[i * 4 + 2] = Math.round(me * 255); rd[i * 4 + 3] = 255;
    }
    cg.putImageData(ci, 0, 0); rgc.putImageData(ri, 0, 0);
    const map = texOf(col), nmap = normalOf(hc, n / 512 * 7), rmap = texOf(rough, false);
    const mat = new THREE.MeshStandardMaterial({ map, normalMap: nmap, roughnessMap: rmap, metalnessMap: rmap, roughness: 1, metalness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const d = spec.d, t = 0.012;
    // a lid set flush in the paving, its top a few millimetres proud of it as the frame's casting stands
    const geo = spec.round ? new THREE.CylinderGeometry(d / 2, d / 2 + 0.004, t, 48, 1) : new THREE.BoxGeometry(d, t, d);
    if (spec.round) { // (the top's UVs laid as a plan, so the picture is round on the lid, not wrapped)
      const P = geo.attributes.position, U = geo.attributes.uv;
      for (let i = 0; i < P.count; i++) if (P.getY(i) > t * 0.49) U.setXY(i, P.getX(i) / d + 0.5, 0.5 - P.getZ(i) / d);
    } else {
      const P = geo.attributes.position, U = geo.attributes.uv;
      for (let i = 0; i < P.count; i++) if (P.getY(i) > t * 0.49) U.setXY(i, P.getX(i) / d + 0.5, 0.5 - P.getZ(i) / d);
    }
    const m = new THREE.Mesh(geo, mat); m.position.y = t / 2 - 0.006;
    const group = new THREE.Group(); group.add(m);
    return { group, size: d, dispose: () => { geo.dispose(); mat.dispose(); map.dispose(); nmap.dispose(); rmap.dispose(); } };
  }

  // ------------------------------------------------------------------ printed things: stickers, plates, notices, paint
  // drawn at the size the real one is printed, on a canvas, then laid on a face (flat) or round a post (curved)
  const PRINT = {
    // KUMO: a sticker artist's cloud (this game's own), four of them leading one to the next; the fourth a paste-up
    kumo1: { w: 0.08, h: 0.08, draw: (g, w, h) => kumo(g, w, h, 1) },
    kumo2: { w: 0.08, h: 0.08, draw: (g, w, h) => kumo(g, w, h, 2) },
    kumo3: { w: 0.08, h: 0.08, draw: (g, w, h) => kumo(g, w, h, 3) },
    kumo4: { w: 0.42, h: 0.594, paper: true, draw: (g, w, h) => kumoPoster(g, w, h) },
    label: { w: 0.1, h: 0.065, draw: (g, w, h) => slapLabel(g, w, h) },
    layers: { w: 0.11, h: 0.16, draw: (g, w, h) => layers(g, w, h) },
    addr_udagawa: { w: 0.66, h: 0.12, plate: true, draw: (g, w, h) => plate(g, w, h, '渋谷区', '宇田川町', '25', 'Udagawa-cho') },
    addr_dogenzaka: { w: 0.66, h: 0.12, plate: true, draw: (g, w, h) => plate(g, w, h, '渋谷区', '道玄坂二丁目', '29', 'Dogenzaka 2') },
    lost: { w: 0.42, h: 0.297, paper: true, draw: (g, w, h) => lostNotice(g, w, h) },
    accidents: { w: 0.45, h: 0.6, plate: true, draw: (g, w, h) => accidents(g, w, h) },
    column: { w: 0.3, h: 0.16, paint: true, draw: (g, w, h) => column(g, w, h) },
    ghost_tabako: { w: 1.6, h: 0.62, paint: true, draw: (g, w, h) => ghost(g, w, h, 'たばこ', '#a33a2c', 'vertical') },
    ghost_ryokan: { w: 2.2, h: 0.7, paint: true, draw: (g, w, h) => ghost(g, w, h, '旅館 松の家', '#2c4a7a', 'row') },
    enamel: { w: 0.3, h: 0.9, plate: true, enamel: true, draw: (g, w, h) => enamel(g, w, h) },
    koibumi: { w: 0.15, h: 0.42, steel: true, post: 0.9, draw: (g, w, h) => koibumi(g, w, h) },
    tomare: { w: 1.1, h: 2.6, road: true, draw: (g, w, h) => tomare(g, w, h) },
  };
  function kumo(g, w, h, k) {
    g.fillStyle = '#f4f1e8'; round(g, 0, 0, w, h, w * 0.12); g.fill();
    g.fillStyle = '#1f2b44'; round(g, w * 0.04, h * 0.04, w * 0.92, h * 0.92, w * 0.1); g.fill();
    g.fillStyle = '#f4f1e8'; cloud(g, w * 0.5, h * 0.44, w * 0.3);
    g.fillStyle = '#1f2b44'; g.beginPath(); g.arc(w * 0.42, h * 0.45, w * 0.028, 0, 7); g.arc(w * 0.58, h * 0.45, w * 0.028, 0, 7); g.fill();
    g.fillStyle = '#7fb6e8'; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(w * (0.38 + i * 0.12), h * (0.7 + (i % 2) * 0.05), w * 0.018, h * 0.04, 0, 0, 7); g.fill(); }
    g.fillStyle = '#f4b33c'; g.font = `700 ${Math.round(h * 0.11)}px "JetBrains Mono", monospace`; g.textAlign = 'center'; g.fillText(`KUMO ${k}/4`, w * 0.5, h * 0.92);
    // the arrow to the next, in the corner, that only someone who stopped reads
    g.strokeStyle = '#f4b33c'; g.lineWidth = w * 0.025; g.beginPath(); g.moveTo(w * 0.78, h * 0.2); g.lineTo(w * 0.9, h * 0.2); g.lineTo(w * 0.86, h * 0.15); g.moveTo(w * 0.9, h * 0.2); g.lineTo(w * 0.86, h * 0.25); g.stroke();
  }
  function cloud(g, x, y, r) { g.beginPath(); g.arc(x - r * 0.45, y + r * 0.1, r * 0.42, 0, 7); g.arc(x, y - r * 0.15, r * 0.55, 0, 7); g.arc(x + r * 0.5, y + r * 0.12, r * 0.4, 0, 7); g.rect(x - r * 0.85, y + r * 0.1, r * 1.7, r * 0.42); g.fill(); }
  function kumoPoster(g, w, h) {
    g.fillStyle = '#ece6d6'; g.fillRect(0, 0, w, h);
    // the crossing from above in five strokes of ink, the cloud over it raining on the people
    g.strokeStyle = '#25262b'; g.lineWidth = w * 0.006;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(w * 0.12, h * (0.5 + i * 0.035)); g.lineTo(w * 0.88, h * (0.5 + i * 0.035)); g.globalAlpha = 0.25; g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = '#25262b';
    const r = rnd(7); for (let i = 0; i < 70; i++) { const x = w * (0.14 + r() * 0.72), y = h * (0.5 + r() * 0.3); g.beginPath(); g.arc(x, y, w * 0.009, 0, 7); g.fill(); g.fillRect(x - w * 0.004, y, w * 0.008, h * 0.018); }
    g.fillStyle = '#1f2b44'; cloud(g, w * 0.5, h * 0.24, w * 0.26);
    g.fillStyle = '#ece6d6'; g.beginPath(); g.arc(w * 0.43, h * 0.24, w * 0.02, 0, 7); g.arc(w * 0.57, h * 0.24, w * 0.02, 0, 7); g.fill();
    g.strokeStyle = '#4f86c0'; g.lineWidth = w * 0.006; for (let i = 0; i < 26; i++) { const x = w * (0.3 + r() * 0.4), y = h * (0.33 + r() * 0.15); g.beginPath(); g.moveTo(x, y); g.lineTo(x - w * 0.01, y + h * 0.03); g.stroke(); }
    g.fillStyle = '#25262b'; g.font = `700 ${Math.round(h * 0.035)}px "JetBrains Mono", monospace`; g.textAlign = 'center'; g.fillText('KUMO 4/4 — 渋谷に雨', w * 0.5, h * 0.93);
  }
  function slapLabel(g, w, h) {
    g.fillStyle = '#f7f5ef'; round(g, 0, 0, w, h, w * 0.04); g.fill();
    g.fillStyle = '#b8322c'; round(g, 0, 0, w, h * 0.3, w * 0.04); g.fill(); g.fillRect(0, h * 0.86, w, h * 0.14);
    g.fillStyle = '#f7f5ef'; g.font = `800 ${Math.round(h * 0.13)}px "Inter Tight", sans-serif`; g.textAlign = 'center'; g.fillText('HELLO', w * 0.5, h * 0.15); g.font = `500 ${Math.round(h * 0.07)}px "Inter Tight", sans-serif`; g.fillText('my name is', w * 0.5, h * 0.25);
    g.fillStyle = '#121212'; g.font = `400 ${Math.round(h * 0.36)}px "Caveat", cursive`; g.save(); g.translate(w * 0.5, h * 0.68); g.rotate(-0.08); g.fillText('mikan', 0, 0); g.restore();
  }
  function layers(g, w, h) { // three stickers over each other, the lowest torn off to its white paper where someone scraped it
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h);
    g.fillStyle = '#e9e4d8'; g.beginPath(); g.moveTo(w * 0.05, h * 0.55); g.lineTo(w * 0.62, h * 0.5); g.lineTo(w * 0.7, h * 0.97); g.lineTo(w * 0.1, h * 0.98); g.fill();
    g.fillStyle = '#d23b5c'; round(g, w * 0.08, h * 0.08, w * 0.6, h * 0.42, w * 0.05); g.fill();
    g.fillStyle = '#fff'; g.font = `800 ${Math.round(h * 0.1)}px "Inter Tight", sans-serif`; g.textAlign = 'center'; g.fillText('SK8', w * 0.38, h * 0.34);
    g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(w * 0.68, h * 0.62, w * 0.26, 0, 7); g.fill();
    g.fillStyle = '#e6e118'; g.font = `800 ${Math.round(h * 0.075)}px "Inter Tight", sans-serif`; g.fillText('TOKYO', w * 0.68, h * 0.6); g.fillText('NOISE', w * 0.68, h * 0.69);
  }
  function plate(g, w, h, ward, town, no, en) { // a 街区表示板: the ward, the town and the block's number, white on blue
    g.fillStyle = '#1e4f8f'; round(g, 0, 0, w, h, h * 0.08); g.fill();
    g.strokeStyle = '#f1f1ee'; g.lineWidth = h * 0.035; round(g, h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12, h * 0.05); g.stroke();
    g.fillStyle = '#f5f5f2'; g.textBaseline = 'middle';
    g.font = `600 ${Math.round(h * 0.2)}px ${JP}`; g.textAlign = 'left'; g.fillText(ward, h * 0.22, h * 0.36);
    g.font = `700 ${Math.round(h * 0.42)}px ${JP}`; g.fillText(town, w * 0.22, h * 0.45);
    g.font = `700 ${Math.round(h * 0.5)}px ${JP}`; g.textAlign = 'right'; g.fillText(no, w - h * 0.25, h * 0.47);
    g.font = `500 ${Math.round(h * 0.14)}px "Inter Tight", sans-serif`; g.textAlign = 'left'; g.fillText(en, w * 0.22, h * 0.82);
  }
  function lostNotice(g, w, h) {
    g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d3f8a'; g.fillRect(0, 0, w, h * 0.17);
    g.fillStyle = '#fff'; g.font = `800 ${Math.round(h * 0.09)}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('落とし物のお知らせ', w * 0.5, h * 0.09);
    g.fillStyle = '#1a1a1a'; g.textAlign = 'left'; g.font = `500 ${Math.round(h * 0.048)}px ${JP}`;
    const L = ['この交番に届けられた落とし物', '・黒い折りたたみ傘　12月3日', '・定期入れ（青）　12月4日', '・手袋（片方・子ども用）　12月4日', '・ぬいぐるみ（犬）　12月5日', '心当たりの方は交番へ。', '保管期間は三か月です。'];
    L.forEach((t, i) => g.fillText(t, w * 0.06, h * (0.26 + i * 0.095)));
    g.fillStyle = '#7a1f1a'; g.font = `600 ${Math.round(h * 0.045)}px ${JP}`; g.textAlign = 'right'; g.fillText('渋谷警察署　渋谷駅前交番', w * 0.95, h * 0.94);
  }
  function accidents(g, w, h) {
    g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1d3f8a'; g.lineWidth = w * 0.02; g.strokeRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96);
    g.fillStyle = '#1d3f8a'; g.fillRect(w * 0.02, h * 0.02, w * 0.96, h * 0.16);
    g.fillStyle = '#fff'; g.font = `800 ${Math.round(h * 0.06)}px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('交通事故発生状況', w * 0.5, h * 0.1);
    g.fillStyle = '#1a1a1a'; g.font = `600 ${Math.round(h * 0.045)}px ${JP}`;
    const rows = [['昨日', '死者', '0'], ['', '負傷者', '3'], ['今年', '死者', '2'], ['', '負傷者', '318']];
    rows.forEach(([a, b, n], i) => { const y = h * (0.28 + i * 0.13); g.textAlign = 'left'; g.fillText(a, w * 0.08, y); g.fillText(b, w * 0.28, y); g.fillStyle = '#fff'; g.fillRect(w * 0.56, y - h * 0.045, w * 0.3, h * 0.09); g.strokeStyle = '#8a8a8a'; g.lineWidth = 1.5; g.strokeRect(w * 0.56, y - h * 0.045, w * 0.3, h * 0.09); g.fillStyle = '#c41f1f'; g.textAlign = 'right'; g.font = `700 ${Math.round(h * 0.06)}px ${JP}`; g.fillText(n, w * 0.83, y + h * 0.005); g.fillStyle = '#1a1a1a'; g.font = `600 ${Math.round(h * 0.045)}px ${JP}`; });
    g.textAlign = 'center'; g.font = `500 ${Math.round(h * 0.04)}px ${JP}`; g.fillText('渋谷警察署管内', w * 0.5, h * 0.88);
  }
  function column(g, w, h) { // a viaduct column's number, stencilled in the railway's way, the paint thinned where weather crosses it
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(32,32,30,0.82)'; g.font = `700 ${Math.round(h * 0.5)}px "JetBrains Mono", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('ラ 37', w * 0.5, h * 0.52);
    g.globalCompositeOperation = 'destination-out'; for (let x = 0; x < w; x += w * 0.08) g.fillRect(x + w * 0.035, 0, w * 0.006, h); // the stencil's bridges
    g.globalCompositeOperation = 'source-over';
  }
  function ghost(g, w, h, word, ink, how) { // a sign painted on the wall long ago and painted over in a lighter coat, which the weather wore thin
    g.clearRect(0, 0, w, h);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (how === 'row') { g.font = `700 ${Math.round(h * 0.6)}px ${JPM}`; g.fillText(word, w * 0.5, h * 0.55); }
    else { g.font = `800 ${Math.round(h * 0.7)}px ${JPM}`; g.fillText(word, w * 0.5, h * 0.55); }
    g.globalAlpha = 0.45; g.strokeStyle = ink; g.lineWidth = h * 0.03; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12); g.globalAlpha = 1; // (the sign's painted edge, as faint as its letters)
    // (the overcoat thinned in vertical runs, as rain runs down a wall: the letters show through more where it ran)
    const r = rnd(hash(word)), o = g.getImageData(0, 0, w, h), d = o.data, runs = [];
    for (let x = 0; x < w; x++) runs.push(0.35 + 0.25 * Math.sin(x / w * 23 + r() * 0.3) * Math.sin(x / w * 7.1));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; d[i + 3] = Math.round(d[i + 3] * Math.max(0.08, Math.min(0.34, runs[x] * 0.55 + 0.1 * (y / h)))); }
    g.putImageData(o, 0, 0);
  }
  function enamel(g, w, h) { // a Showa enamel sign: a mosquito coil's, nailed to the board wall, chipped to black iron at its corners and nail holes
    g.fillStyle = '#f3efe3'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c4271f'; g.fillRect(w * 0.06, h * 0.03, w * 0.88, h * 0.94);
    g.fillStyle = '#f3efe3'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${Math.round(w * 0.5)}px ${JPM}`;
    ['蚊', 'と', 'り', '線', '香'].forEach((c, i) => g.fillText(c, w * 0.5, h * (0.13 + i * 0.155)));
    g.fillStyle = '#1b1712'; for (const [x, y, r] of [[0.08, 0.02, 0.05], [0.92, 0.03, 0.04], [0.5, 0.012, 0.025], [0.07, 0.985, 0.045], [0.93, 0.98, 0.05]]) { g.beginPath(); g.arc(w * x, h * y, w * r, 0, 7); g.fill(); }
  }
  function koibumi(g, w, h) { // the stainless post's face: 恋文横丁 此処にありき, engraved and filled in black
    const r = canvas(w, h).getContext('2d'); void r;
    g.fillStyle = '#c9ccd0'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(255,255,255,${0.05 + 0.05 * Math.sin(y * 0.7)})`; g.fillRect(0, y, w, 1); } // (the brushed grain, along the post)
    g.fillStyle = '#222'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${Math.round(w * 0.42)}px ${JPM}`;
    '恋文横丁'.split('').forEach((c, i) => g.fillText(c, w * 0.62, h * (0.12 + i * 0.12)));
    g.font = `500 ${Math.round(w * 0.24)}px ${JPM}`; '此処にありき'.split('').forEach((c, i) => g.fillText(c, w * 0.26, h * (0.2 + i * 0.105)));
  }
  function tomare(g, w, h) { // とまれ in the road's thermoplastic, read from a car coming out of the lane (the near letter at the bottom)
    g.clearRect(0, 0, w, h); g.fillStyle = '#efeee8'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 ${Math.round(w * 0.78)}px ${JP}`;
    ['と', 'ま', 'れ'].forEach((c, i) => { g.save(); g.translate(w * 0.5, h * (0.18 + i * 0.32)); g.scale(1, 1.55); g.fillText(c, 0, 0); g.restore(); });
  }
  function round(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function makePrint(f, q) {
    const spec = PRINT[f.art]; if (!spec) return null;
    const px = Math.max(128, Math.min(q.px * 2, Math.round(Math.max(spec.w, spec.h) * (spec.w < 0.2 ? 3200 : 1100))));
    const cw = spec.w >= spec.h ? px : Math.round(px * spec.w / spec.h), ch = spec.h > spec.w ? px : Math.round(px * spec.h / spec.w);
    const c = canvas(cw, ch); spec.draw(c.getContext('2d'), cw, ch);
    const map = texOf(c);
    const paintish = spec.paint || spec.road;
    const mat = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: paintish ? 0 : 0.02, depthWrite: !paintish,
      roughness: spec.enamel ? 0.28 : spec.steel ? 0.38 : spec.plate ? 0.42 : spec.paper ? 0.92 : paintish ? 0.9 : 0.55, metalness: spec.steel ? 0.85 : 0,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -4 });
    let geo;
    if (f.place === 'pole') { // round the post: a strip of the cylinder r + 0.6 mm, as wide as the sticker
      const R = (f.r || 0.03) + 0.0006, a = spec.w / R;
      geo = new THREE.CylinderGeometry(R, R, spec.h, Math.max(6, Math.ceil(a / 0.12)), 1, true, -a / 2, a);
      geo.translate(0, 0, 0); // (THREE's cylinder starts at +z: its middle faces the post's az once turned)
    } else geo = new THREE.PlaneGeometry(spec.w, spec.h);
    const m = new THREE.Mesh(geo, mat);
    if (f.place === 'ground' || spec.road) m.rotation.x = -Math.PI / 2;
    const group = new THREE.Group(); group.add(m);
    const back = [];
    if (f.carrier === 'stop') { // the sign it is stuck on: a 止まれ (330, 一時停止) on a galvanised post of 60.5 mm, its plate an inverted triangle of 80 cm
      const base = f.base - f.z, plate = (f.plate_z || f.base + 2.25) - f.z, side = 0.8, hgt = side * Math.sqrt(3) / 2;
      const pg = new THREE.CylinderGeometry(0.03025, 0.03025, plate + hgt / 2 + 0.06 - base, 12); pg.translate(0, (plate + hgt / 2 + 0.06 + base) / 2, 0);
      const pm = new THREE.MeshStandardMaterial({ color: 0x9a9c9c, roughness: 0.45, metalness: 0.75 });
      const sc = canvas(256, 224), sg2 = sc.getContext('2d');
      sg2.fillStyle = '#f2f2ee'; sg2.beginPath(); sg2.moveTo(4, 4); sg2.lineTo(252, 4); sg2.lineTo(128, 220); sg2.closePath(); sg2.fill();
      sg2.fillStyle = '#c3191e'; sg2.beginPath(); sg2.moveTo(22, 15); sg2.lineTo(234, 15); sg2.lineTo(128, 199); sg2.closePath(); sg2.fill();
      sg2.fillStyle = '#f7f6f2'; sg2.textAlign = 'center'; sg2.textBaseline = 'middle'; sg2.font = `800 46px ${JP}`; sg2.fillText('止まれ', 128, 64); sg2.font = '700 22px "Inter Tight", sans-serif'; sg2.fillText('STOP', 128, 104);
      const st = texOf(sc), front = new THREE.MeshStandardMaterial({ map: st, roughness: 0.4 }), backM = new THREE.MeshStandardMaterial({ color: 0x8e9294, roughness: 0.55, metalness: 0.6 });
      const tri = new THREE.Shape(); tri.moveTo(-side / 2, hgt / 2); tri.lineTo(side / 2, hgt / 2); tri.lineTo(0, -hgt / 2); tri.closePath();
      const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.002, bevelEnabled: false });
      const P = tg.attributes.position, U = tg.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / side + 0.5, 1 - ((hgt / 2 - P.getY(i)) / hgt) * (220 / 224) - 2 / 224);
      tg.translate(0, plate, -0.052); // (its face to the traffic, -z; its back, where the sticker is, to +z)
      const plateM = new THREE.Mesh(tg, [backM, backM]); plateM.geometry.clearGroups(); plateM.geometry.addGroup(0, Infinity, 0);
      const faceG = new THREE.ShapeGeometry(tri); { const Q = faceG.attributes.position, V = faceG.attributes.uv; for (let i = 0; i < Q.count; i++) V.setXY(i, Q.getX(i) / side + 0.5, 1 - ((hgt / 2 - Q.getY(i)) / hgt) * (220 / 224) - 2 / 224); }
      faceG.rotateY(Math.PI); faceG.translate(0, plate, -0.0525);
      const clampG = new THREE.BoxGeometry(0.09, 0.03, 0.06); clampG.translate(0, plate + 0.16, -0.025); const clampG2 = clampG.clone(); clampG2.translate(0, -0.32, 0);
      for (const [g2, mt] of [[pg, pm], [tg, backM], [faceG, front], [clampG, pm], [clampG2, pm]]) { const o = new THREE.Mesh(g2, mt); group.add(o); }
      back.push(pg, pm, st, front, backM, tg, faceG, clampG, clampG2);
      void plateM;
    }
    if (spec.post) { // a stainless marker post, square, its face the plate: it stands on the ground (group's origin)
      const pg = new THREE.BoxGeometry(0.17, spec.post, 0.13); pg.translate(0, spec.post / 2, -0.065);
      const pm = new THREE.MeshStandardMaterial({ color: 0xbfc2c6, roughness: 0.34, metalness: 0.9 });
      group.add(new THREE.Mesh(pg, pm)); back.push(pg, pm);
      m.position.set(0, spec.post - spec.h / 2 - 0.08, 0.0008);
    }
    if (spec.plate || (spec.steel && !spec.post)) { // a plate has a thickness and an edge, screwed to the wall 5 mm off it
      const bg = new THREE.BoxGeometry(spec.w + 0.004, spec.h + 0.004, 0.006), bm = new THREE.MeshStandardMaterial({ color: spec.steel ? 0xb9bcc0 : 0x30353c, roughness: 0.5, metalness: spec.steel ? 0.8 : 0.3 });
      const b = new THREE.Mesh(bg, bm); b.position.z = -0.0035; group.add(b); m.position.z = 0.0002; back.push(bg, bm);
    }
    if (spec.paper) { // paper on a board, its corners held by tape
      const tg = new THREE.PlaneGeometry(0.05, 0.02), tm = new THREE.MeshStandardMaterial({ color: 0xd8d2bc, roughness: 0.6, transparent: true, opacity: 0.78, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -6 });
      for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const t = new THREE.Mesh(tg, tm); t.position.set(sx * spec.w / 2, sy * spec.h / 2, 0.0004); t.rotation.z = sx * sy * 0.7; group.add(t); }
      back.push(tg, tm);
    }
    const focus = spec.post ? new THREE.Vector3(0, spec.post - spec.h / 2 - 0.08, 0.001) : null;
    return { group, focus, size: Math.max(spec.w, spec.h), dispose: () => { geo.dispose(); mat.dispose(); map.dispose(); for (const b of back) b.dispose(); } };
  }

  // ------------------------------------------------------------------ the cat
  // A street cat of Tokyo's, calico (三毛: almost always a female), her left ear's tip cut straight across: the sakura
  // cut that says she was trapped, spayed and put back (TNR). The same cat by day on the stone and by night on a wall.
  // Lying as a loaf, paws under her; she breathes, her ears turn to the street's sounds, her tail's tip moves, she turns
  // her head to you when you come close, and when you stop and look at her she shuts her eyes slowly, as a cat does to
  // say it is at ease.
  function coat(n, seed) {
    // (a calico's coat: white with a few large patches of orange and black, soft-edged where the hair of two colours
    // meets, mostly on the back, the head and the tail; the belly and the chest white. The spheres' UVs run round each
    // part (u) and from its top to its bottom (v), so the patches are wide ovals across u, kept above v = 0.3)
    const c = canvas(n, n / 2), g = c.getContext('2d'), r = rnd(seed);
    g.fillStyle = '#ece6da'; g.fillRect(0, 0, n, n / 2);
    g.filter = `blur(${Math.round(n / 90)}px)`;
    const patch = (col, k) => { g.fillStyle = col; for (let i = 0; i < k; i++) { const x = r() * n, y = n * 0.5 * (0.05 + r() * 0.22), rx = n * (0.09 + r() * 0.08), ry = n * (0.05 + r() * 0.04); for (const dx of [0, n, -n]) { g.beginPath(); g.ellipse(x + dx, y, rx, ry, 0, 0, 7); g.fill(); } } };
    patch('#c9803f', 3); patch('#2c2522', 2);
    g.filter = 'none';
    // the fur's grain: fine short strokes along the hair, faint, which a light raking across it shows
    g.globalAlpha = 0.05; for (let i = 0; i < n * 5; i++) { const x = r() * n, y = r() * n / 2; g.strokeStyle = r() < 0.5 ? '#000' : '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + n * 0.008); g.stroke(); }
    g.globalAlpha = 1;
    return c;
  }
  function makeCat(f, q) {
    const seed = 0x3ce1, ctex = texOf(coat(q.px, seed));
    const fur = new THREE.MeshStandardMaterial({ map: ctex, roughness: 0.92, metalness: 0 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xc98a86, roughness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x15110f, roughness: 0.35 });
    const eyeC = canvas(64, 64), eg = eyeC.getContext('2d'); eg.fillStyle = '#a7a33a'; eg.fillRect(0, 0, 64, 64); eg.fillStyle = '#c9b84a'; eg.beginPath(); eg.arc(32, 32, 26, 0, 7); eg.fill(); eg.fillStyle = '#0b0908'; eg.beginPath(); eg.ellipse(32, 32, 4, 22, 0, 0, 7); eg.fill();
    const etex = texOf(eyeC), eye = new THREE.MeshStandardMaterial({ map: etex, roughness: 0.08, metalness: 0 });
    const geos = [], group = new THREE.Group(), body = new THREE.Group(); group.add(body);
    const ell = (rx, ry, rz, mat, x, y, z, seg = 20) => { const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)); g.scale(rx, ry, rz); geos.push(g); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); body.add(m); return m; };
    // the loaf: a long body, the haunches rounder at the back, the chest and the tucked front paws (white) at the front
    ell(0.105, 0.085, 0.2, fur, 0, 0.088, 0);
    ell(0.11, 0.082, 0.09, fur, 0, 0.09, 0.09);
    ell(0.088, 0.075, 0.07, fur, 0, 0.08, -0.15);
    ell(0.03, 0.022, 0.04, fur, -0.035, 0.022, -0.19, 12); ell(0.03, 0.022, 0.04, fur, 0.035, 0.022, -0.19, 12);
    // the head: rounder and wider at the cheeks, a short muzzle, the nose; set at the chest
    const head = new THREE.Group(); head.position.set(0, 0.17, -0.18); body.add(head);
    const hm = (g, mat, x, y, z) => { geos.push(g); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); head.add(m); return m; };
    { const g = new THREE.SphereGeometry(1, 22, 16); g.scale(0.06, 0.054, 0.056); hm(g, fur, 0, 0, 0); }
    { const g = new THREE.SphereGeometry(1, 14, 10); g.scale(0.028, 0.02, 0.022); hm(g, fur, 0, -0.022, -0.045); }
    { const g = new THREE.SphereGeometry(0.008, 8, 6); g.scale(1.2, 0.8, 0.8); hm(g, pink, 0, -0.012, -0.066); }
    const eyes = [];
    for (const s of [-1, 1]) {
      const g = new THREE.SphereGeometry(0.0115, 12, 10); g.scale(1, 1, 0.55); geos.push(g);
      const e = new THREE.Mesh(g, eye); e.position.set(s * 0.024, 0.008, -0.047); e.rotation.y = s * 0.35; head.add(e); eyes.push(e);
      // the ears: a cone each, turned out; the left one's tip cut straight across (the sakura cut)
      const cut = s < 0;
      const eg2 = new THREE.CylinderGeometry(cut ? 0.007 : 0.0012, 0.026, cut ? 0.036 : 0.046, 4, 1); eg2.rotateY(Math.PI / 4); eg2.scale(1, 1, 0.45); geos.push(eg2);
      const ear = new THREE.Mesh(eg2, fur); ear.position.set(s * 0.034, 0.05, 0.004); ear.rotation.set(-0.15, 0, s * -0.32); head.add(ear);
      const ig = new THREE.CylinderGeometry(cut ? 0.004 : 0.0008, 0.016, cut ? 0.026 : 0.034, 3, 1); ig.scale(1, 1, 0.3); geos.push(ig);
      const inner = new THREE.Mesh(ig, pink); inner.position.set(0, -0.004, -0.006); ear.add(inner);
      ear.userData.s = s; eyes.push(ear);
    }
    // the tail: round her side and over the front paw, tapering to a darker tip
    const pts = [[0.02, 0.05, 0.19], [0.1, 0.035, 0.16], [0.13, 0.03, 0.02], [0.115, 0.028, -0.1], [0.07, 0.03, -0.18]].map(p => new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(pts), tg = new THREE.TubeGeometry(curve, 28, 0.02, 10, false);
    { const P = tg.attributes.position, seg = 29, ring = 11; for (let i = 0; i < seg; i++) { const k = i / (seg - 1), s = 1 - 0.55 * k * k, c = curve.getPoint(k); for (let j = 0; j < ring; j++) { const v = i * ring + j; P.setXYZ(v, c.x + (P.getX(v) - c.x) * s, c.y + (P.getY(v) - c.y) * s, c.z + (P.getZ(v) - c.z) * s); } } P.needsUpdate = true; tg.computeVertexNormals(); }
    geos.push(tg); const tail = new THREE.Mesh(tg, fur); body.add(tail);
    let t = 0, blink = 0, look = 0, twitch = 0, twitchSide = 1;
    const tick = (dt, ctx) => {
      t += dt;
      body.scale.y = 1 + 0.018 * Math.sin(t * 2 * Math.PI * 0.35); // (about twenty breaths a minute, at rest)
      // her head to you when you are within six metres, slowly, and no further round than a cat turns hers
      let want = 0;
      if (ctx && ctx.eye) { const lp = group.worldToLocal(ctx.eye.clone()); const d = Math.hypot(lp.x, lp.z); if (d < 6) want = Math.max(-0.9, Math.min(0.9, Math.atan2(-lp.x, -lp.z))); }
      look += (want - look) * Math.min(1, dt * 1.6); head.rotation.y = look;
      head.rotation.x = 0.04 * Math.sin(t * 0.4);
      // the slow blink when looked at (ctx.held: the eye has rested on her a while)
      blink = ctx && ctx.held ? Math.min(1, blink + dt * 1.2) : Math.max(0, blink - dt * 0.6);
      const shut = blink > 0.3 && blink < 0.95 ? Math.sin((blink - 0.3) / 0.65 * Math.PI) : 0;
      for (const e of eyes) if (e.geometry.type === 'SphereGeometry') e.scale.y = 1 - 0.85 * shut;
      // an ear turned to a sound now and then
      twitch -= dt; if (twitch < -0.4) { twitch = 3 + ((t * 7.3) % 5); twitchSide = -twitchSide; }
      for (const e of eyes) if (e.userData.s) e.rotation.y = e.userData.s === twitchSide && twitch < 0 ? -0.5 * e.userData.s : 0;
      tail.rotation.y = 0.04 * Math.sin(t * 1.3) * Math.sin(t * 0.31);
    };
    const dispose = () => { for (const g of geos) g.dispose(); for (const m of [fur, pink, dark, eye]) m.dispose(); ctex.dispose(); etex.dispose(); };
    return { group, size: 0.45, focus: new THREE.Vector3(0, 0.14, -0.08), tick, dispose };
  }

  // ------------------------------------------------------------------ stone guardians: an Inari's fox, the Mitake's wolf
  function makeBeast(f, q) {
    const wolf = f.art === 'wolf', geos = [], group = new THREE.Group();
    const stC = canvas(q.px / 2, q.px / 2), sg = stC.getContext('2d'), r = rnd(hash(f.id));
    // granite: a fine even grain of dark and light crystals, nothing blotched
    sg.fillStyle = wolf ? '#8f8b84' : '#a19d95'; sg.fillRect(0, 0, stC.width, stC.height);
    for (let i = 0; i < stC.width * stC.height * 0.25; i++) { sg.fillStyle = r() < 0.5 ? 'rgba(40,38,36,0.35)' : 'rgba(235,232,225,0.3)'; sg.fillRect(r() * stC.width, r() * stC.height, 1, 1); }
    const stex = texOf(stC); stex.wrapS = stex.wrapT = THREE.RepeatWrapping; stex.repeat.set(2, 2);
    const stone = new THREE.MeshStandardMaterial({ map: stex, roughness: 0.88 });
    const cloth = new THREE.MeshStandardMaterial({ color: 0xb3241e, roughness: 0.95 }); // the red bib an Inari's fox wears (よだれかけ)
    const S = wolf ? 1.25 : 1;
    const add = (g, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { geos.push(g); const m = new THREE.Mesh(g, mat); m.position.set(x * S, y * S, z * S); m.rotation.set(rx, ry, rz); m.scale.setScalar(S); group.add(m); return m; };
    // the plinth, its top dressed flat and its arris chamfered
    add(new THREE.BoxGeometry(0.34, 0.3, 0.42), stone, 0, 0.15, 0);
    add(new THREE.BoxGeometry(0.3, 0.03, 0.38), stone, 0, 0.315, 0);
    // seated on the haunches, the forelegs straight, the chest up, the head high (the fox's muzzle long and fine, the ears tall)
    const ell = (rx, ry, rz, x, y, z, rot = 0) => { const g = new THREE.SphereGeometry(1, 16, 12); g.scale(rx, ry, rz); return add(g, stone, x, y, z, rot); };
    ell(0.09, 0.1, 0.12, 0, 0.42, 0.04);            // haunches
    ell(0.075, 0.14, 0.08, 0, 0.53, -0.04, -0.35);   // chest, leaning up
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 8), stone, s * 0.04, 0.42, -0.09);
    ell(0.055, 0.055, 0.06, 0, 0.7, -0.08);          // head
    { const g = new THREE.ConeGeometry(0.03, wolf ? 0.09 : 0.11, 8); g.rotateX(-Math.PI / 2); add(g, stone, 0, 0.685, -0.15); }
    for (const s of [-1, 1]) { const g = new THREE.ConeGeometry(0.022, wolf ? 0.05 : 0.075, 4); add(g, stone, s * 0.032, 0.76, -0.07, 0.1, 0, -s * 0.15); }
    // the tail: the fox's raised in a flame, the wolf's down
    if (!wolf) { const g = new THREE.SphereGeometry(1, 12, 10); g.scale(0.045, 0.16, 0.05); add(g, stone, 0, 0.55, 0.15, 0.3); }
    else { const g = new THREE.CylinderGeometry(0.02, 0.035, 0.22, 8); add(g, stone, 0, 0.42, 0.17, 0.9); }
    if (!wolf) { // the bib, tied round the neck, cut from cloth: it hangs a little off the chest
      const g = new THREE.CylinderGeometry(0.06, 0.085, 0.1, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9); add(g, cloth, 0, 0.6, -0.06, -0.3, Math.PI);
    }
    const dispose = () => { for (const g of geos) g.dispose(); stone.dispose(); cloth.dispose(); stex.dispose(); };
    return { group, size: wolf ? 1 : 0.8, focus: new THREE.Vector3(0, 0.55 * S, 0), dispose };
  }

  // ------------------------------------------------------------------ the shrine's gate and things on the street
  function makeTorii(f) { // a small vermilion torii of an Inari: two posts, the black-capped kasagi over a straight nuki, the gakuzuka
    const geos = [], group = new THREE.Group(), H = f.hgt || 2.4, Wd = f.wid || 1.5;
    const red = new THREE.MeshStandardMaterial({ color: 0xa82612, roughness: 0.62 }), black = new THREE.MeshStandardMaterial({ color: 0x1a1716, roughness: 0.5 });
    const add = (g, m, x, y, z) => { geos.push(g); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); group.add(o); return o; };
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.075, 0.085, H, 16), red, s * Wd / 2, H / 2, 0); add(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 16), black, s * Wd / 2, 0.08, 0); }
    add(new THREE.BoxGeometry(Wd + 0.5, 0.11, 0.17), red, 0, H - 0.05, 0);
    add(new THREE.BoxGeometry(Wd + 0.62, 0.07, 0.2), black, 0, H + 0.035, 0);
    add(new THREE.BoxGeometry(Wd + 0.2, 0.09, 0.08), red, 0, H - 0.42, 0);
    add(new THREE.BoxGeometry(0.08, 0.28, 0.07), red, 0, H - 0.24, 0);
    return { group, size: H, focus: new THREE.Vector3(0, H * 0.55, 0), dispose: () => { for (const g of geos) g.dispose(); red.dispose(); black.dispose(); } };
  }
  function makeMitten(f) { // a child's knitted mitten, put on top of a guard post by whoever found it, for its owner to see
    const geos = [], group = new THREE.Group();
    const kc = canvas(64, 64), kg = kc.getContext('2d'); kg.fillStyle = '#c23b3b'; kg.fillRect(0, 0, 64, 64); kg.fillStyle = '#eee7da'; for (let y = 20; y < 30; y += 4) for (let x = 0; x < 64; x += 8) kg.fillRect(x + (y % 8), y, 4, 2); kg.fillStyle = 'rgba(0,0,0,0.12)'; for (let x = 0; x < 64; x += 4) kg.fillRect(x, 0, 1, 64);
    const kt = texOf(kc), wool = new THREE.MeshStandardMaterial({ map: kt, roughness: 1 });
    const g1 = new THREE.SphereGeometry(1, 16, 12); g1.scale(0.045, 0.02, 0.065); geos.push(g1); const hand = new THREE.Mesh(g1, wool); hand.position.y = 0.018; group.add(hand);
    const g2 = new THREE.SphereGeometry(1, 10, 8); g2.scale(0.016, 0.014, 0.03); geos.push(g2); const th = new THREE.Mesh(g2, wool); th.position.set(0.04, 0.015, -0.01); th.rotation.y = -0.5; group.add(th);
    const g3 = new THREE.CylinderGeometry(0.04, 0.042, 0.035, 14); g3.rotateX(Math.PI / 2); geos.push(g3); const cuff = new THREE.Mesh(g3, wool); cuff.position.set(0, 0.018, 0.075); group.add(cuff);
    return { group, size: 0.16, focus: new THREE.Vector3(0, 0.02, 0), dispose: () => { for (const g of geos) g.dispose(); wool.dispose(); kt.dispose(); } };
  }
  function makeRail(f) { // a length of the old Toyoko line's rail, laid in the deck's floor where the platform's track ran
    const geos = [], group = new THREE.Group(), L = f.len || 6;
    const steel = new THREE.MeshStandardMaterial({ color: 0x5b5651, roughness: 0.55, metalness: 0.7 }), head = new THREE.MeshStandardMaterial({ color: 0x9a9894, roughness: 0.3, metalness: 0.9 });
    for (const s of [-0.5335, 0.5335]) { // the narrow gauge's 1,067 mm, the rail's head 65 mm wide, set flush in the floor
      const g = new THREE.BoxGeometry(0.065, 0.02, L); geos.push(g); const m = new THREE.Mesh(g, head); m.position.set(s, 0.002, 0); group.add(m);
      const g2 = new THREE.BoxGeometry(0.11, 0.006, L); geos.push(g2); const m2 = new THREE.Mesh(g2, steel); m2.position.set(s, 0.0, 0); group.add(m2);
    }
    return { group, size: L, dispose: () => { for (const g of geos) g.dispose(); steel.dispose(); head.dispose(); } };
  }


  // ------------------------------------------------------------------ the stations' stamps (docs/FINDS.md "The stamp rally")
  // Japan's stations keep a commemorative stamp at a stand by the gate, and walkers carry a book to press them in. Five,
  // one for each line's way in round the crossing, each this game's own design: a shape, a motif of the place, the line's
  // name and the station's, in one colour of ink, as a rubber stamp is. Nothing of any railway's own artwork or mark.
  const STAMPS = {
    jr: { ink: '#2c6e3f', shape: 'circle', jp: '渋谷駅 ハチ公口', en: 'SHIBUYA', motif: 'hachiko' },
    keio: { ink: '#6b3d8f', shape: 'flower', jp: '井の頭線 渋谷', en: 'INOKASHIRA LINE', motif: 'hydrangea' },
    ginza: { ink: '#c0561d', shape: 'arch', jp: '銀座線 渋谷', en: 'GINZA LINE', motif: 'viaduct' },
    toyoko: { ink: '#a3192f', shape: 'square', jp: '東横線 渋谷', en: 'TOYOKO LINE', motif: 'river' },
    dentoshi: { ink: '#1f5b96', shape: 'octagon', jp: '田園都市線・半蔵門線 渋谷', en: 'DEN-EN-TOSHI · HANZOMON', motif: 'crossing' },
  };
  // draw a stamp's design in black on a transparent canvas of n x n (the print and the stand's sample both take it)
  function stampArt(id, n) {
    const S = STAMPS[id], c = canvas(n, n), g = c.getContext('2d'), C = n / 2;
    g.strokeStyle = g.fillStyle = '#000'; g.lineJoin = 'round'; g.lineCap = 'round';
    const lw = n * 0.018;
    // the border, by shape: a double line, as a stamp's rim is cut
    const border = (inset, w) => {
      g.lineWidth = w; g.beginPath();
      const r = C - inset;
      if (S.shape === 'circle') g.arc(C, C, r, 0, 7);
      else if (S.shape === 'square') round(g, inset, inset, n - 2 * inset, n - 2 * inset, n * 0.06);
      else if (S.shape === 'octagon') { for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; g.lineTo(C + Math.cos(a) * r, C + Math.sin(a) * r); } g.closePath(); }
      else if (S.shape === 'arch') { g.moveTo(inset, n - inset); g.lineTo(inset, C * 0.9); g.arc(C, C * 0.9, r, Math.PI, 0); g.lineTo(n - inset, n - inset); g.closePath(); }
      else { for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, rr = r * (0.93 + 0.07 * Math.cos(a * 6)); g.lineTo(C + Math.cos(a) * rr, C + Math.sin(a) * rr); } g.closePath(); } // a flower's scalloped edge
      g.stroke();
    };
    border(n * 0.03, lw * 1.6); border(n * 0.075, lw * 0.7);
    g.save();
    // the motif, in the middle third
    const m = S.motif;
    if (m === 'hachiko') { // an Akita standing, as the statue does: deep chest, long muzzle, ears up and pricked, the tail curled over the back
      const s = n / 300; g.translate(C - 4 * s, C + 2 * s);
      g.beginPath(); g.moveTo(-46 * s, -6 * s); g.quadraticCurveTo(-40 * s, -20 * s, -10 * s, -16 * s); g.lineTo(40 * s, -14 * s); g.quadraticCurveTo(54 * s, -12 * s, 52 * s, 4 * s); g.lineTo(48 * s, 14 * s); g.lineTo(-30 * s, 18 * s); g.quadraticCurveTo(-48 * s, 14 * s, -46 * s, -6 * s); g.fill(); // body
      g.beginPath(); g.moveTo(-40 * s, -10 * s); g.lineTo(-54 * s, -38 * s); g.lineTo(-40 * s, -46 * s); g.lineTo(-28 * s, -20 * s); g.fill(); // neck
      g.beginPath(); g.ellipse(-50 * s, -46 * s, 15 * s, 11 * s, -0.2, 0, 7); g.fill(); // head
      g.beginPath(); g.moveTo(-60 * s, -50 * s); g.lineTo(-86 * s, -42 * s); g.lineTo(-84 * s, -36 * s); g.lineTo(-58 * s, -38 * s); g.fill(); // the long muzzle
      g.beginPath(); g.moveTo(-50 * s, -54 * s); g.lineTo(-48 * s, -76 * s); g.lineTo(-40 * s, -54 * s); g.fill(); // ear, pricked
      g.beginPath(); g.moveTo(-42 * s, -54 * s); g.lineTo(-36 * s, -72 * s); g.lineTo(-32 * s, -52 * s); g.fill();
      for (const [x, k] of [[-38, 0], [-26, 1], [30, 0], [42, 1]]) { g.fillRect(x * s, 12 * s, 7 * s, (36 - k * 2) * s); g.fillRect((x - 2) * s, (46 - k * 2) * s, 10 * s, 4 * s); } // legs and paws
      g.lineWidth = 8 * s; g.beginPath(); g.arc(46 * s, -26 * s, 11 * s, Math.PI * 0.85, Math.PI * 2.35); g.stroke(); // the curled tail over the back
      g.lineWidth = 3 * s; g.beginPath(); g.moveTo(-96 * s, 56 * s); g.lineTo(96 * s, 56 * s); g.stroke(); // the plinth's line
    } else if (m === 'hydrangea') {
      const r = n * 0.035;
      for (let i = 0; i < 19; i++) { const a = i * 2.399, d = Math.sqrt(i) * r * 1.35, x = C + Math.cos(a) * d, y = C - n * 0.04 + Math.sin(a) * d; for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + Math.cos(k * Math.PI / 2) * r * 0.45, y + Math.sin(k * Math.PI / 2) * r * 0.45, r * 0.42, r * 0.32, k * Math.PI / 2, 0, 7); g.fill(); } }
      g.lineWidth = lw; g.beginPath(); g.moveTo(n * 0.24, n * 0.66); g.lineTo(n * 0.76, n * 0.66); g.stroke(); // the track
      g.fillRect(n * 0.3, n * 0.6, n * 0.4, n * 0.05); // two cars, low
    } else if (m === 'viaduct') {
      g.lineWidth = lw * 1.2;
      for (let i = 0; i < 3; i++) { const x = n * (0.22 + i * 0.2); g.beginPath(); g.moveTo(x, n * 0.66); g.lineTo(x, n * 0.52); g.arc(x + n * 0.1, n * 0.52, n * 0.1, Math.PI, 0); g.lineTo(x + n * 0.2, n * 0.66); g.stroke(); }
      g.fillRect(n * 0.18, n * 0.38, n * 0.64, n * 0.035); // the deck
      round(g, n * 0.3, n * 0.27, n * 0.32, n * 0.1, n * 0.03); g.fill(); // a car, coming out of the building
      g.clearRect(n * 0.34, n * 0.29, n * 0.05, n * 0.04); g.clearRect(n * 0.42, n * 0.29, n * 0.05, n * 0.04); g.clearRect(n * 0.5, n * 0.29, n * 0.05, n * 0.04);
    } else if (m === 'river') {
      g.lineWidth = lw * 1.1;
      for (let i = 0; i < 3; i++) { g.beginPath(); for (let x = n * 0.2; x <= n * 0.8; x += 2) g.lineTo(x, n * (0.6 + i * 0.06) + Math.sin(x / n * 26) * n * 0.012); g.stroke(); }
      g.beginPath(); g.moveTo(n * 0.26, n * 0.5); g.lineTo(n * 0.26, n * 0.38); g.quadraticCurveTo(C, n * 0.2, n * 0.74, n * 0.38); g.lineTo(n * 0.74, n * 0.5); g.stroke(); // the old terminal's round roof
      for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(n * (0.33 + i * 0.085), n * 0.42, n * 0.022, n * 0.035, 0, 0, 7); g.stroke(); } // its eye-shaped windows
    } else if (m === 'crossing') {
      g.save(); g.translate(C, C - n * 0.02); g.rotate(Math.PI / 4);
      for (let i = -3; i <= 3; i++) g.fillRect(i * n * 0.045 - n * 0.015, -n * 0.18, n * 0.03, n * 0.12);
      for (let i = -3; i <= 3; i++) g.fillRect(-n * 0.18, i * n * 0.045 - n * 0.015, n * 0.12, n * 0.03);
      g.restore();
      g.lineWidth = lw * 0.8; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(C, n * 0.62, n * (0.06 + i * 0.04), Math.PI, 0); g.stroke(); } // the line underground, its rings
    }
    g.restore();
    // the words: the line and the station round the top and bottom, a date box left blank for the print's
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // (the words kept inside the rim: a round or eight-sided stamp is narrower at its top and foot than across its middle)
    const narrow = S.shape === 'circle' || S.shape === 'octagon' || S.shape === 'flower';
    g.font = `800 ${Math.round(n * (S.jp.length > 9 ? 0.054 : 0.068))}px ${JP}`; g.fillText(S.jp, C, S.shape === 'arch' ? n * 0.78 : narrow ? n * 0.235 : n * 0.2, n * (narrow ? 0.6 : S.shape === 'arch' ? 0.66 : 0.78));
    g.font = `700 ${Math.round(n * 0.038)}px "JetBrains Mono", monospace`; g.fillText(S.en, C, S.shape === 'arch' ? n * 0.86 : narrow ? n * 0.8 : n * 0.86, n * (narrow ? 0.56 : 0.72));
    return c;
  }
  // the stand: a steel pedestal with a sloped top, the stamp in its box on a chain, the ink pad, and over it a card with
  // the stamp's print and 記念スタンプ, as stations keep them
  function makeStampStand(f, q) {
    const geos = [], mats = [], group = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0x9da3a8, roughness: 0.4, metalness: 0.8 }), wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.65 }), black = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.6 }), pad = new THREE.MeshStandardMaterial({ color: 0x232327, roughness: 0.95 });
    mats.push(steel, wood, black, pad);
    const add = (g, m, x, y, z, rx = 0) => { geos.push(g); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.x = rx; group.add(o); return o; };
    add(new THREE.CylinderGeometry(0.2, 0.22, 0.02, 24), steel, 0, 0.01, 0); // the foot
    add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 12), steel, 0, 0.46, 0);  // the post
    const top = add(new THREE.BoxGeometry(0.5, 0.025, 0.36), steel, 0, 0.93, 0, -0.2); // the sloped top
    add(new THREE.BoxGeometry(0.14, 0.05, 0.11), wood, -0.12, 0.965, 0.01, -0.2);       // the stamp's box
    add(new THREE.CylinderGeometry(0.018, 0.022, 0.07, 12), black, -0.12, 1.02, 0.01);   // its handle
    add(new THREE.BoxGeometry(0.12, 0.02, 0.09), pad, 0.12, 0.955, 0.0, -0.2);          // the pad
    // the card: the stamp's print on cream card, held over the top on a frame
    const sc = canvas(q.px, Math.round(q.px * 1.25)), sg = sc.getContext('2d'), W2 = sc.width, H2 = sc.height;
    sg.fillStyle = '#f3ecd9'; sg.fillRect(0, 0, W2, H2);
    sg.fillStyle = '#20201f'; sg.font = `800 ${Math.round(W2 * 0.1)}px ${JP}`; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.fillText('記念スタンプ', W2 / 2, H2 * 0.09);
    const art = stampArt(f.stamp, Math.round(W2 * 0.82)), tint = canvas(art.width, art.height), tg = tint.getContext('2d');
    tg.drawImage(art, 0, 0); tg.globalCompositeOperation = 'source-in'; tg.fillStyle = STAMPS[f.stamp].ink; tg.fillRect(0, 0, art.width, art.height);
    sg.drawImage(tint, W2 * 0.09, H2 * 0.2);
    const ctex = texOf(sc), cmat = new THREE.MeshStandardMaterial({ map: ctex, roughness: 0.85 }); mats.push(cmat);
    const card = add(new THREE.PlaneGeometry(0.3, 0.375), cmat, 0, 1.32, -0.12);
    add(new THREE.BoxGeometry(0.32, 0.395, 0.012), steel, 0, 1.32, -0.127);
    add(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 8), steel, 0, 1.03, -0.13);
    void top; void card;
    return { group, size: 0.6, focus: new THREE.Vector3(0, 1.1, 0), dispose: () => { for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); ctex.dispose(); } };
  }
  // ------------------------------------------------------------------ placing
  function make(f, q) {
    let m = null;
    if (f.kind === 'cover') m = makeCover(f, q);
    else if (f.kind === 'cat') m = makeCat(f, q);
    else if (f.kind === 'beast') m = makeBeast(f, q);
    else if (f.kind === 'torii') m = makeTorii(f, q);
    else if (f.kind === 'mitten') m = makeMitten(f, q);
    else if (f.kind === 'rail') m = makeRail(f, q);
    else if (f.kind === 'stamp') m = makeStampStand(f, q);
    else m = makePrint(f, q);
    if (!m) return null;
    const g = m.group, at = new THREE.Vector3();
    let n = null;
    if (f.place === 'wall') {
      const [nx, ny] = f.n, z = f.at[2];
      g.position.copy(W(f.at[0] + nx * 0.002, f.at[1] + ny * 0.002, z));
      g.rotation.y = Math.atan2(nx, -ny);
      n = new THREE.Vector3(nx, 0, -ny); at.copy(W(f.at[0], f.at[1], z));
    } else if (f.place === 'pole') {
      const a = f.az * D2R;
      g.position.copy(W(f.post[0], f.post[1], f.z));
      g.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a));
      n = new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)); at.copy(W(f.post[0] + Math.sin(a) * f.r, f.post[1] + Math.cos(a) * f.r, f.z));
    } else { // ground, or standing on a drawn top
      g.position.copy(W(f.at[0], f.at[1], f.at[2]));
      g.rotation.y = -(f.h || 0) * D2R;
      if (f.place === 'ground') n = new THREE.Vector3(0, 1, 0);
      else if (f.kind === 'print') { g.rotation.y = Math.atan2(Math.sin((f.h || 0) * D2R), -Math.cos((f.h || 0) * D2R)); n = new THREE.Vector3(Math.sin((f.h || 0) * D2R), 0, -Math.cos((f.h || 0) * D2R)); }
      at.copy(W(f.at[0], f.at[1], f.at[2] + (f.lift != null ? f.lift : (m.size > 1 ? 0.5 : m.size * 0.3))));
    }
    g.name = `find_${f.id}`;
    g.updateMatrixWorld(true);
    if (m.focus) at.copy(g.localToWorld(m.focus.clone()));
    g.traverse(o => { if (o.isMesh) { o.castShadow = f.kind === 'cat' || f.kind === 'beast' || f.kind === 'torii' || f.kind === 'stamp'; o.receiveShadow = true; o.userData.find = f.id; } });
    return { group: g, at, n, size: f.size || m.size, tick: m.tick || null, dispose: m.dispose };
  }
  return { make, COVER, PRINT, STAMPS, stampArt, hash };
})();
