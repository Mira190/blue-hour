// What the corner shop sells, made at the sizes the real things are (docs/SHIFT.md "The goods"): one model of each,
// shared by the counter you buy at (konbini.js) and the counter you work behind (shift.js). Each is this game's own
// packaging, drawn on a canvas (no maker's name or livery): a rice ball in its film with the nori showing through the
// window and the red pull strip, a bento under its clear lid, a 500 ml bottle with its band, a can, a slim can, a cup
// of noodles, a sandwich wedge, a bag of crisps, a melon bun in its bag, the morning paper.
//
//   - Sizes, metres (docs/SHIFT.md, with sources): the rice ball 80 x 70 x 35 mm; the 500 ml bottle 65 mm across and
//     205 mm high; the 350 ml can 66 x 122 mm; the coffee can of 185 g 53 x 104 mm; the cup of noodles 96 mm at its rim,
//     66 at its foot and 107 high; the bento 200 x 150 x 50 mm (no published size: measured from photographs).
//   - make(id) gives a THREE.Group, its origin on the item's foot, middle; many(id, n) gives InstancedMeshes for a shelf
//     of them (a few draws for a whole row: set(i, matrix)). Geometries and materials are made once a page and shared.
//   - ITEMS: price (yen, 2025-26), size of bag it wants (vol, and the least bag it fits: S, M or L), the till's own words.
//
//   OEGoods.make(id) -> Group; OEGoods.many(id, n) -> { g: Group, set(i, Matrix4 | null), n }; OEGoods.ITEMS; OEGoods.bag(size)
'use strict';
window.OEGoods = (function () {
  const JP = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",sans-serif';
  const LAT = '"Zalando Sans Expanded","Michroma","Public Sans",sans-serif';
  // id: price, vol (bag units), min (the least bag: 0 S, 1 M, 2 L), till (the receipt's words), kind
  const ITEMS = {
    onigiri_salmon: { price: 210, vol: 1, min: 0, till: 'おにぎり 鮭' },
    onigiri_tuna: { price: 190, vol: 1, min: 0, till: 'おにぎり ツナマヨ' },
    bento: { price: 598, vol: 3, min: 1, till: '唐揚げ弁当', warm: true },
    sandwich: { price: 360, vol: 1, min: 0, till: 'たまごサンド' },
    tea: { price: 170, vol: 2, min: 0, till: '緑茶 500ml' },
    water: { price: 120, vol: 2, min: 0, till: '天然水 500ml' },
    soda: { price: 190, vol: 2, min: 0, till: 'サイダー 500ml' },
    milktea: { price: 180, vol: 2, min: 0, till: 'ミルクティー' },
    coffee_can: { price: 140, vol: 1, min: 0, till: '缶コーヒー 微糖' },
    energy: { price: 230, vol: 1, min: 0, till: 'エナジー 250ml' },
    noodles: { price: 240, vol: 2, min: 0, till: 'カップ麺 醤油' },
    crisps: { price: 170, vol: 4, min: 1, till: 'ポテトチップス' },
    melonpan: { price: 160, vol: 2, min: 0, till: 'メロンパン' },
    paper: { price: 160, vol: 2, min: 1, till: '朝刊' },
    umbrella: { price: 650, vol: 0, min: -1, till: 'ビニール傘' },
    oden: { price: 0, vol: 2, min: 0, till: 'おでん', hot: true },
  };
  const ODEN = { daikon: { price: 130, till: '大根' }, egg: { price: 150, till: '玉子' }, konbu: { price: 110, till: '結び昆布' }, chikuwa: { price: 130, till: 'ちくわ' }, konnyaku: { price: 120, till: 'こんにゃく' } };
  const BAGS = [{ id: 'S', cap: 3, price: 3, w: 0.22, h: 0.36, d: 0.12 }, { id: 'M', cap: 6, price: 3, w: 0.28, h: 0.44, d: 0.15 }, { id: 'L', cap: 12, price: 5, w: 0.34, h: 0.52, d: 0.18 }];
  // the bag that fits what is bought: the least whose room holds it all and that every item fits in (-1: none needed)
  function bagFor(ids) {
    const it = ids.map(i => ITEMS[i]).filter(q => q && q.min >= 0);
    if (!it.length) return -1;
    const vol = it.reduce((a, q) => a + q.vol, 0), min = Math.max(...it.map(q => q.min));
    for (let k = min; k < BAGS.length; k++) if (BAGS[k].cap >= vol) return k;
    return BAGS.length - 1;
  }

  let T = null; // (the shared things: made the first time anything is asked for)
  const tex = (w, h, fn) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  };
  const std = (c, r = 0.5, m = 0, more) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, more || {}));
  // a label band round a bottle or can: its colour, a name in Latin letters, a word in Japanese, the fine print's lines
  function band(bg, ink, name, jp, accent, w = 512, h = 192) {
    return tex(w, h, (g) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      if (accent) { g.fillStyle = accent; g.fillRect(0, h * 0.72, w, h * 0.08); }
      for (const ox of [0, w / 2]) {
        g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(h * 0.3)}px ${JP}`; g.fillText(jp, ox + w / 4, h * 0.38);
        g.font = `600 ${Math.round(h * 0.11)}px ${LAT}`; g.fillText(name, ox + w / 4, h * 0.62);
        g.globalAlpha = 0.5; g.fillRect(ox + w * 0.07, h * 0.86, w * 0.36, 2); g.fillRect(ox + w * 0.07, h * 0.9, w * 0.26, 2); g.globalAlpha = 1;
      }
    });
  }
  function shared() {
    if (T) return T;
    T = { geo: {}, mat: {} };
    const M = T.mat, Gm = T.geo;
    // the clear plastics: a bottle's PET, the film round a rice ball, a bento's lid (thin, glossy, a little of the light)
    M.pet = std(0xeef6f8, 0.05, 0, { transparent: true, opacity: 0.32, depthWrite: false });
    M.film = std(0xffffff, 0.12, 0, { transparent: true, opacity: 0.22, depthWrite: false });
    M.cap = { tea: std(0x2d7a3e, 0.4), water: std(0x2f6fb5, 0.4), soda: std(0xd8dde2, 0.35, 0.2), milktea: std(0xb9843e, 0.4) };
    M.liquid = { tea: std(0xa7a23a, 0.15, 0, { transparent: true, opacity: 0.8 }), water: std(0xdfeef4, 0.05, 0, { transparent: true, opacity: 0.25, depthWrite: false }),
      soda: std(0xe8f2f6, 0.05, 0, { transparent: true, opacity: 0.35, depthWrite: false }), milktea: std(0xc89d6b, 0.3) };
    M.label = {
      tea: std(0xffffff, 0.45, 0, { map: band('#e9efe0', '#1f4d2a', 'MIDORI NO JIKAN', '緑の時間', '#3c8a4c') }),
      water: std(0xffffff, 0.4, 0, { map: band('#eaf3fa', '#20578f', 'YAMA NO MIZU', '山の水', '#7fb3dd') }),
      soda: std(0xffffff, 0.4, 0, { map: band('#1f6fb8', '#ffffff', 'SORA CIDER', 'そらサイダー', '#9ed0f5') }),
      milktea: std(0xffffff, 0.45, 0, { map: band('#f3e6d2', '#6b3f1d', 'AFTERNOON MILK', 'ミルクティー', '#c79157') }),
      coffee_can: std(0xffffff, 0.4, 0.15, { map: band('#3a2418', '#f0dcc0', 'YUGURE BLEND', '微糖', '#c8a46a', 384, 256) }),
      energy: std(0xffffff, 0.35, 0.15, { map: band('#151a20', '#e6ff4a', 'NIGHT VOLT', '夜電', '#e6ff4a', 384, 256) }),
    };
    M.alu = std(0xc9ccd0, 0.35, 0.4); // (the room has no reflections to give: a little metal, or the can's rim reads black)
    // the bottle: a lathe of its profile (a 500 ml bottle 65 mm across, 205 mm high: a waisted body, the shoulder, the neck)
    const pr = [[0, 0], [0.028, 0.0], [0.0325, 0.006], [0.0325, 0.06], [0.0305, 0.072], [0.0325, 0.084], [0.0325, 0.14], [0.029, 0.158], [0.017, 0.178], [0.0128, 0.186], [0.0128, 0.19]];
    Gm.pet = new THREE.LatheGeometry(pr.map(p => new THREE.Vector2(p[0], p[1])), 24);
    Gm.petIn = new THREE.LatheGeometry(pr.slice(0, 8).map(p => new THREE.Vector2(Math.max(0, p[0] - 0.0012), p[1] + 0.002)), 20);
    Gm.petLabel = new THREE.CylinderGeometry(0.0331, 0.0331, 0.052, 28, 1, true);
    Gm.petCap = new THREE.CylinderGeometry(0.0145, 0.0145, 0.016, 20);
    // the cans: 350 ml (66 x 122 mm), the coffee's 185 g (53 x 104), the slim 250 ml (53 x 134); the lid's rim and its tab
    const can = (r, h) => { const p = [[0, 0.002], [r * 0.82, 0], [r, 0.008], [r, h - 0.012], [r * 0.86, h - 0.002], [r * 0.83, h], [0, h - 0.004]]; return new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), 28); };
    Gm.can350 = can(0.033, 0.122); Gm.can185 = can(0.0265, 0.104); Gm.can250 = can(0.0265, 0.134);
    Gm.canBand = (r, h) => new THREE.CylinderGeometry(r + 0.0003, r + 0.0003, h, 28, 1, true);
    // the rice ball: a rounded triangle of rice in its film, 80 mm wide, 70 high, 35 thick (the shape in 0..1, scaled)
    const tri = new THREE.Shape(), R = 0.16;
    const P = [[0.5, 1], [1, 0.08], [0, 0.08]];
    for (let i = 0; i < 3; i++) {
      const a = P[i], b = P[(i + 1) % 3], c = P[(i + 2) % 3];
      const ab = [b[0] - a[0], b[1] - a[1]], ac = [c[0] - a[0], c[1] - a[1]], la = Math.hypot(...ab), lc = Math.hypot(...ac);
      const p0 = [a[0] + ac[0] / lc * R, a[1] + ac[1] / lc * R], p1 = [a[0] + ab[0] / la * R, a[1] + ab[1] / la * R];
      if (i === 0) tri.moveTo(...p0); else tri.lineTo(...p0);
      tri.quadraticCurveTo(a[0], a[1], ...p1);
    }
    tri.closePath();
    Gm.onigiri = new THREE.ExtrudeGeometry(tri, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3, curveSegments: 6 });
    Gm.onigiri.translate(-0.5, -0.04, -0.18);
    const ong = (fill, name) => tex(256, 256, (g, w, h) => {
      // (the face: white rice, the band of nori up the middle behind its window, the label, the red strip from the tip)
      g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, h);
      for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${200 + (k % 30)},${198 + (k % 25)},${188 + (k % 20)},0.5)`; const x = (k * 97) % w, y = (k * 57) % h; g.beginPath(); g.ellipse(x, y, 3.2, 1.8, (k % 7) * 0.5, 0, 6.3); g.fill(); }
      g.fillStyle = '#16211a'; g.fillRect(w * 0.26, h * 0.02, w * 0.48, h * 0.7);
      g.fillStyle = 'rgba(40,70,50,0.35)'; for (let k = 0; k < 14; k++) g.fillRect(w * 0.26, h * (0.05 + k * 0.05), w * 0.48, 1);
      g.fillStyle = '#d63b2e'; g.fillRect(w * 0.47, h * 0.0, w * 0.06, h * 0.92);
      g.fillStyle = '#ffffff'; g.fillRect(w * 0.2, h * 0.64, w * 0.6, h * 0.24);
      g.fillStyle = fill; g.fillRect(w * 0.2, h * 0.64, w * 0.6, h * 0.06);
      g.fillStyle = '#1b1b1b'; g.textAlign = 'center'; g.font = `700 30px ${JP}`; g.fillText(name, w / 2, h * 0.82);
    });
    M.onigiri_salmon = std(0xffffff, 0.35, 0, { map: ong('#e9805e', '鮭') });
    M.onigiri_tuna = std(0xffffff, 0.35, 0, { map: ong('#e8c043', 'ツナマヨ') });
    for (const k of ['onigiri_salmon', 'onigiri_tuna']) { M[k].map.repeat.set(1, 1); }
    // the bento: a black tray 200 x 150, its lid clear, what is in it painted under the lid (rice, the fried chicken,
    // the rolled egg, the pickles), the label across one corner
    Gm.tray = new THREE.BoxGeometry(0.2, 0.03, 0.15); Gm.lid = new THREE.BoxGeometry(0.202, 0.028, 0.152); Gm.food = new THREE.PlaneGeometry(0.19, 0.14);
    M.tray = std(0x111214, 0.45);
    M.food = std(0xffffff, 0.6, 0, { map: tex(384, 288, (g, w, h) => {
      g.fillStyle = '#1a1a1c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f3f0e6'; g.fillRect(8, 8, w * 0.48, h - 16); // the rice
      for (let k = 0; k < 600; k++) { g.fillStyle = `rgba(215,210,198,0.7)`; g.beginPath(); g.ellipse(10 + (k * 37) % (w * 0.46), 10 + (k * 53) % (h - 20), 3, 1.6, k, 0, 6.3); g.fill(); }
      g.fillStyle = '#b8332e'; g.beginPath(); g.arc(w * 0.25, h * 0.5, 13, 0, 6.3); g.fill(); // the pickled plum
      g.fillStyle = '#2a2a2a'; g.fillRect(w * 0.08, h * 0.82, w * 0.36, 2);
      for (const [x, y, r] of [[0.64, 0.3, 34], [0.82, 0.28, 30], [0.7, 0.58, 32], [0.88, 0.6, 28]]) { // the fried chicken
        const gr = g.createRadialGradient(w * x - 8, h * y - 8, 4, w * x, h * y, r); gr.addColorStop(0, '#d39a4a'); gr.addColorStop(0.7, '#a8652a'); gr.addColorStop(1, '#6e3d18'); g.fillStyle = gr; g.beginPath(); g.ellipse(w * x, h * y, r, r * 0.82, x * 3, 0, 6.3); g.fill();
      }
      g.fillStyle = '#f2cf4a'; g.fillRect(w * 0.56, h * 0.78, 60, 34); g.fillStyle = '#e1b83a'; g.fillRect(w * 0.56, h * 0.78 + 16, 60, 2); // the rolled egg
      g.fillStyle = '#e9d84c'; g.fillRect(w * 0.82, h * 0.8, 40, 26); // the pickles
      g.fillStyle = '#6ea94b'; g.beginPath(); g.moveTo(w * 0.52, h * 0.12); g.lineTo(w * 0.62, h * 0.06); g.lineTo(w * 0.6, h * 0.2); g.fill(); // the green divider
    }) });
    M.sticker = std(0xffffff, 0.5, 0, { map: tex(256, 96, (g, w, h) => { g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#e39a3b'; g.fillRect(0, 0, 14, h); g.fillStyle = '#1d1d1d'; g.font = `700 30px ${JP}`; g.fillText('唐揚げ弁当', 26, 42); g.font = `600 22px ${LAT}`; g.fillText('¥598', 26, 78); g.font = `500 16px ${JP}`; g.fillText('あかりマート', 150, 78); }) });
    Gm.sticker = new THREE.PlaneGeometry(0.07, 0.026);
    // the cup of noodles: 96 mm at the rim, 66 at the foot, 107 high; its paper lid, the side printed
    Gm.cup = new THREE.CylinderGeometry(0.048, 0.033, 0.107, 28, 1, true); Gm.cupLid = new THREE.CircleGeometry(0.049, 28); Gm.cupFoot = new THREE.CircleGeometry(0.033, 20);
    M.cup = std(0xffffff, 0.55, 0, { map: tex(512, 160, (g, w, h) => { g.fillStyle = '#f6f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#c3352b'; g.fillRect(0, 0, w, 34); g.fillRect(0, h - 22, w, 22); for (const ox of [0, w / 2]) { g.fillStyle = '#c3352b'; g.font = `800 46px ${JP}`; g.textAlign = 'center'; g.fillText('しょうゆ', ox + w / 4, 92); g.fillStyle = '#333'; g.font = `600 18px ${LAT}`; g.fillText('YATAI NOODLE', ox + w / 4, 124); } }) });
    M.cupLid = std(0xffffff, 0.5, 0.2, { map: tex(128, 128, (g, w, h) => { g.fillStyle = '#e8e4dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#c3352b'; g.beginPath(); g.arc(64, 64, 40, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.font = `800 34px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('屋台', 64, 66); }) });
    M.paperW = std(0xf1ede4, 0.8);
    // the sandwich: a wedge of white bread with the egg showing at the cut, in its film; the crisps' bag; the melon bun
    const wedge = new THREE.Shape(); wedge.moveTo(0, 0); wedge.lineTo(0.12, 0); wedge.lineTo(0, 0.12); wedge.closePath();
    Gm.wedge = new THREE.ExtrudeGeometry(wedge, { depth: 0.055, bevelEnabled: false }); Gm.wedge.rotateX(-Math.PI / 2); Gm.wedge.rotateZ(Math.PI / 2); Gm.wedge.translate(0.0275, 0, 0.0); Gm.wedge.center(); Gm.wedge.translate(0, 0.06, 0);
    M.bread = std(0xf2e6c8, 0.85, 0, { map: tex(128, 128, (g, w, h) => { g.fillStyle = '#efe2c2'; g.fillRect(0, 0, w, h); g.fillStyle = '#c99a5a'; g.fillRect(0, 0, w, 6); g.fillStyle = '#f6d65e'; g.fillRect(0, h * 0.42, w, h * 0.18); for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(250,245,230,0.8)'; g.fillRect((k * 31) % w, h * 0.45 + (k % 5) * 3, 5, 3); } }) });
    // the crisps' bag: a pillow, its edges crimped thin, 160 x 230 mm, 60 at its fullest
    Gm.pillow = (() => { const g = new THREE.BoxGeometry(1, 1, 1, 10, 14, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = Math.cos(x * Math.PI) * Math.cos(y * Math.PI * 0.92); p.setZ(i, z * Math.max(0.06, f)); } g.computeVertexNormals(); return g; })();
    M.crisps = std(0xffffff, 0.3, 0.2, { map: tex(256, 384, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f2b632'); gr.addColorStop(1, '#e07b22'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#7a1f12'; g.font = `800 56px ${JP}`; g.textAlign = 'center'; g.fillText('うすしお', w / 2, h * 0.3); g.fillStyle = '#fff3c4'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(w * (0.25 + (k % 3) * 0.25), h * (0.55 + Math.floor(k / 3) * 0.16), 34, 24, k, 0, 6.3); g.fill(); } g.fillStyle = '#7a1f12'; g.font = `600 20px ${LAT}`; g.fillText('POTATO CHIPS', w / 2, h * 0.9); }) });
    M.melonBag = std(0xffffff, 0.1, 0, { transparent: true, opacity: 0.35, depthWrite: false });
    M.melon = std(0xe9c35d, 0.75, 0, { map: tex(128, 128, (g, w, h) => { g.fillStyle = '#e8c25c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c99a38'; g.lineWidth = 3; for (let k = -4; k < 8; k++) { g.beginPath(); g.moveTo(k * 22, 0); g.lineTo(k * 22 + h, h); g.stroke(); g.beginPath(); g.moveTo(k * 22 + h, 0); g.lineTo(k * 22, h); g.stroke(); } }) });
    M.paper = std(0xffffff, 0.85, 0, { map: tex(256, 340, (g, w, h) => { g.fillStyle = '#ecebe5'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b'; g.font = `800 34px ${JP}`; g.fillText('東都新聞', 14, 42); g.fillRect(10, 54, w - 20, 3); g.font = `700 26px ${JP}`; g.fillText('始発前の街', 14, 94); g.fillStyle = '#555'; for (let r = 0; r < 18; r++) for (let c = 0; c < 4; c++) g.fillRect(14 + c * 60, 112 + r * 12, 52, 5); g.fillStyle = '#9aa3ab'; g.fillRect(140, 70, 100, 70); }) });
    M.bag = std(0xf8f8f6, 0.75, 0, { transparent: true, opacity: 0.93, side: THREE.DoubleSide });
    return T;
  }

  // ---------------------------------------------------------------- one item, a Group with its foot at the origin
  function make(id) {
    const S = shared(), M = S.mat, Gm = S.geo, g = new THREE.Group(); g.name = `good_${id}`;
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
    if (/^onigiri/.test(id)) {
      const m = add(Gm.onigiri, M[id]); m.scale.set(0.08, 0.07, 0.035 / 0.48); m.position.y = 0.0028;
    } else if (id === 'bento') {
      add(Gm.tray, M.tray, 0, 0.015, 0); const f = add(Gm.food, M.food, 0, 0.0305, 0); f.rotation.x = -Math.PI / 2;
      add(Gm.lid, M.film, 0, 0.044, 0); const s = add(Gm.sticker, M.sticker, 0.055, 0.0585, 0.05); s.rotation.x = -Math.PI / 2; s.rotation.z = 0.35;
    } else if (['tea', 'water', 'soda', 'milktea'].includes(id)) {
      add(Gm.pet, M.pet); add(Gm.petIn, M.liquid[id]); add(Gm.petLabel, M.label[id], 0, 0.11, 0); add(Gm.petCap, M.cap[id], 0, 0.197, 0);
    } else if (id === 'coffee_can' || id === 'energy') {
      const [geo, r, h] = id === 'energy' ? [Gm.can250, 0.0265, 0.134] : [Gm.can185, 0.0265, 0.104];
      add(geo, M.alu); add(Gm.canBand(r, h - 0.024), M.label[id], 0, h / 2, 0);
    } else if (id === 'noodles') {
      add(Gm.cup, M.cup, 0, 0.0535, 0); const l = add(Gm.cupLid, M.cupLid, 0, 0.1072, 0); l.rotation.x = -Math.PI / 2; const f = add(Gm.cupFoot, M.paperW, 0, 0.0005, 0); f.rotation.x = Math.PI / 2;
    } else if (id === 'sandwich') {
      add(Gm.wedge, M.bread); const fl = add(Gm.wedge, M.film); fl.scale.set(1.03, 1.02, 1.03);
    } else if (id === 'crisps') {
      const m = add(Gm.pillow, M.crisps, 0, 0.115, 0); m.scale.set(0.16, 0.23, 0.06);
    } else if (id === 'melonpan') {
      const b = add(new THREE.SphereGeometry(0.05, 20, 12), M.melon, 0, 0.022, 0); b.scale.set(1, 0.48, 1);
      const bg = add(Gm.pillow, M.melonBag, 0, 0.026, 0); bg.scale.set(0.15, 0.15, 0.06); bg.rotation.x = -Math.PI / 2;
    } else if (id === 'paper') {
      const m = add(new THREE.BoxGeometry(0.2, 0.012, 0.27), [M.paperW, M.paperW, M.paper, M.paperW, M.paperW, M.paperW], 0, 0.006, 0); m.material[2].map.rotation = 0;
    } else if (id === 'umbrella') {
      const v = std(0xeef4f6, 0.15, 0, { transparent: true, opacity: 0.55 });
      const c = add(new THREE.ConeGeometry(0.03, 0.62, 10), v, 0, 0.31, 0); c.rotation.z = Math.PI; c.rotation.y = 0;
      add(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 8), std(0xf2f2f2, 0.5), 0, 0.72, 0);
      g.rotation.z = Math.PI / 2; // (laid on the counter)
    } else if (id === 'oden') {
      add(new THREE.CylinderGeometry(0.055, 0.042, 0.075, 24, 1, true), std(0xf2efe8, 0.6, 0, { side: THREE.DoubleSide }), 0, 0.0375, 0);
      const lid = add(new THREE.CylinderGeometry(0.057, 0.057, 0.008, 24), std(0xf6f4ee, 0.4, 0, { transparent: true, opacity: 0.7 }), 0, 0.079, 0); lid.name = 'lid';
    }
    g.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } });
    return g;
  }
  // a row of them for a shelf: each mesh of the item an InstancedMesh, each slot a matrix (null: an empty slot)
  function many(id, n) {
    const one = make(id); one.updateMatrixWorld(true);
    const out = new THREE.Group(); out.name = `goods_${id}`;
    const parts = [];
    one.traverse(m => { if (m.isMesh) { const im = new THREE.InstancedMesh(m.geometry, m.material, n); im.frustumCulled = false; out.add(im); parts.push({ im, local: m.matrixWorld.clone() }); } });
    const tmp = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const set = (i, mx) => { for (const p of parts) { p.im.setMatrixAt(i, mx ? tmp.multiplyMatrices(mx, p.local) : zero); p.im.instanceMatrix.needsUpdate = true; } };
    for (let i = 0; i < n; i++) set(i, null);
    return { g: out, set, n };
  }
  // a shop's bag, its size's: white film, the handles cut in its top
  function bag(k) {
    const S = shared(), B = BAGS[k] || BAGS[1], g = new THREE.Group(); g.name = `bag_${B.id}`;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(B.w / 2, B.w / 2, B.h * 0.62, 12, 3, true), S.mat.bag); body.scale.z = B.d / B.w; body.position.y = B.h * 0.31; g.add(body);
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(B.w * 0.16, 0.006, 6, 16, Math.PI), S.mat.bag); h.position.set(s * B.w * 0.22, B.h * 0.62, 0); g.add(h); }
    return g;
  }
  return { make, many, bag, bagFor, ITEMS, ODEN, BAGS };
})();
