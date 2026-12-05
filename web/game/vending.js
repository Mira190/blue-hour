// The street's drink machines, on the walk (docs/PURSE.md): the machines that stand against a wall on every side street
// in Japan, lit all night, hot drinks in the cold months under red labels and cold ones under blue. Choose one, tap your
// card on the reader (or put in coins), the column lets a can go, it drops into the bin with its knock, you push the
// flap and take it, and drink it where you stand. And at the station's front, a card machine to top up your card.
//
//   - Built at real size (docs/PURSE.md "Sizes"): the 20-selection outdoor machine the makers' sheets give, 1830 mm high,
//     1030 mm wide, 660 mm deep; the window's three rows of dummies, each row's buttons and price lamps on its shelf's
//     lip, the payment column on the right (the coin slot, the note slot, the card reader, the coin return), the bin
//     between 12 and 36 cm up behind its flap. The drinks are the machine's own (an operator of this game's, ひとやすみ,
//     its products named for what they are, not any maker's).
//   - Stood with its back to a wall: shops.json gives a point on the pavement, seat() finds the wall nearest it on the
//     walking grid and the machine is set 4 cm off its line, facing out (tools/purse_play.js holds the drawn wall to it,
//     with rays through the city's own meshes: AGENTS.md "The walking grid is not the picture").
//   - No light added to the city: the window, the header and the lamps glow by their own emissive, more as the evening
//     darkens, and a pool of the window's cool light lies on the paving before it at night, as photographs show it.
//   - Built round you: made when the walk comes within shops.json's load_m, let go past half as far again.
//
//   OEVending.create({ scene, renderer, nav, W, player, A, touch, purse(), drink(secs, what), month(), ui, done, compile })
//   OEVending.seat(nav, x, y, z) -> { at, n, d, z } : the wall nearest a point on the pavement, and the way out of it
'use strict';
window.OEVending = (function () {
  const DIM = { w: 1.03, d: 0.66, h: 1.83 };              // the 20-selection outdoor machine (the makers' sheets: docs/PURSE.md)
  const CHG = { w: 0.62, d: 0.5, h: 1.62 };               // the station's card machine, a narrow standing one
  const WIN = { x0: -0.475, x1: 0.265, y0: 0.8, y1: 1.67 }; // the window, from the machine's foot (m); the payment column right of it
  const ROWS = [0.83, 1.11, 1.39], PITCH = 0.104, COLS = 7;
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const ease = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
  const JP = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",sans-serif';
  const LAT = '"Zalando Sans Expanded","Michroma","Public Sans",sans-serif';

  // The drinks (prices of 2026, docs/PURSE.md "Prices"): kind can (185 g coffee, 350 ml soda), pet (a PET bottle),
  // hot: sold hot in the cold months, cold: sold cold. c: the label's colours; jp, en: what it says on it
  const DRINKS = [
    { id: 'black', kind: 'can', price: 150, hot: true, cold: true, c: ['#141518', '#c9a56a'], jp: 'ブラック', en: 'BLACK' },
    { id: 'aulait', kind: 'can', price: 150, hot: true, cold: true, c: ['#e9dcc4', '#6b4a2e'], jp: 'カフェオレ', en: 'CAFÉ AU LAIT' },
    { id: 'greentea', kind: 'pet', price: 200, hot: true, cold: true, c: ['#1f7a3a', '#f2f6ea'], jp: '緑茶', en: 'GREEN TEA' },
    { id: 'barley', kind: 'pet', price: 180, hot: false, cold: true, c: ['#c27a2c', '#fbefd8'], jp: '麦茶', en: 'BARLEY TEA' },
    { id: 'water', kind: 'pet', price: 140, hot: false, cold: true, c: ['#cfe9fb', '#1c62b0'], jp: '天然水', en: 'WATER' },
    { id: 'milktea', kind: 'pet', price: 170, hot: true, cold: true, c: ['#e7cfae', '#7a2f2a'], jp: 'ミルクティー', en: 'MILK TEA' },
    { id: 'soda', kind: 'can', price: 160, hot: false, cold: true, c: ['#7fd0f0', '#123f9a'], jp: 'サイダー', en: 'SODA' },
    { id: 'corn', kind: 'can', price: 150, hot: true, cold: false, c: ['#f7c62a', '#a5480f'], jp: 'コーンスープ', en: 'CORN SOUP' },
    { id: 'cocoa', kind: 'can', price: 150, hot: true, cold: false, c: ['#5a3322', '#f1d9b8'], jp: 'ココア', en: 'COCOA' },
    { id: 'sports', kind: 'pet', price: 200, hot: false, cold: true, c: ['#e9f2fb', '#1f58c8'], jp: 'スポーツドリンク', en: 'SPORTS' },
  ];
  const DI = Object.fromEntries(DRINKS.map((d, i) => [d.id, i]));
  // the hot months: the operators change a row to hot as October cools, and back as April warms (docs/PURSE.md)
  const hotSeason = m => m >= 10 || m <= 4;

  // ------------------------------------------------------------------ helpers
  const tex = (w, h, fn) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return t;
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const std = (c, r = 0.5, m = 0, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, extra || {}));
  const rrect = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

  // the wall nearest a point on the pavement (the walking grid's solids), within 3 m: its foot under the point, the way
  // out of it (n, a unit map vector) and along it (d). Rays every 4 degrees, stepped 4 cm; the wall's line through the
  // hits each side of the nearest, so that a corner's other face does not tilt it
  function seat(nav, x, y, z) {
    if (z == null) { const t0 = nav.terrain(x, y), f = nav.floorAt(x, y, t0 + 1.2); z = f ? f.z : t0; }
    const free = (px, py) => { const w = nav.walk(px, py, z + 0.05, true); return w && w.ok && Math.abs((w.z != null ? w.z : z) - z) < 0.35; };
    if (!free(x, y)) return null;
    const hit = a => { const c = Math.cos(a), s = Math.sin(a); for (let r = 0.04; r < 3; r += 0.04) if (!free(x + c * r, y + s * r)) return r; return null; }; // (4 cm steps: the wall's line to the centimetre)
    // (36 rays, then the best one's neighbours every 2 degrees: a seat was asked of the grid 90 rays at a time every half
    // second while a site waited for its drawn wall, and ride2's car_rail ran past its time beside the Udagawa machine)
    let best = null;
    for (let i = 0; i < 36; i++) { const a = i * Math.PI / 18, r = hit(a); if (r != null && (!best || r < best.r)) best = { a, r }; }
    if (!best) return null;
    for (let k = -4; k <= 4; k++) { if (!k) continue; const a = best.a + k * Math.PI / 90, r = hit(a); if (r != null && r < best.r) best = { a, r }; }
    const pts = [];
    for (const da of [-0.5, -0.35, 0.35, 0.5]) { const a = best.a + da, r = hit(a); if (r != null && r < best.r * 1.8 + 0.2) pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
    let d = [-Math.sin(best.a), Math.cos(best.a)];
    if (pts.length >= 2) { const p = pts[0], q = pts[pts.length - 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > 0.2) d = [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; }
    let n = [-d[1], d[0]];
    const wx = x + Math.cos(best.a) * best.r, wy = y + Math.sin(best.a) * best.r;
    if ((x - wx) * n[0] + (y - wy) * n[1] < 0) n = [-n[0], -n[1]];
    // the foot on the wall's line, under the point
    const k = (x - wx) * n[0] + (y - wy) * n[1];
    return { at: [x - n[0] * k, y - n[1] * k], n, d: [n[1], -n[0]], z, r: best.r };
  }

  // the drawn wall behind a seat on the walking grid: the grid keeps a walker's radius (and a cell or two) off the drawn
  // face, so a machine stood on the grid's edge stood half a metre clear of the wall it was meant to stand against
  // (tools/purse_play.js, its first run). Rays level at 0.6 and 1.4 m from the grid's edge back through the city's
  // meshes; the nearest drawn surface within 1.2 m is the wall, and the seat moves onto it. Our own things are not walls
  const OURS = /^(vending_root|konbini_root|pastimes)$/;
  function seatDrawn(nav, scene, x, y, z) {
    // (a grid not in yet where it is asked, on a phone's district as the walk begins, throws: not yet, asked again later)
    let S = null; try { S = seat(nav, x, y, z); } catch (e) { return null; }
    if (!S || !scene || !THREE.Raycaster) return S;
    const ray = new THREE.Raycaster(), hits = [];
    const ours = o => { for (let a = o; a; a = a.parent) if (OURS.test(a.name || '')) return true; return false; };
    // (the meshes near the seat only: no sprites, no skinned people, nothing of ours, nothing see-through)
    const list = [], c = new THREE.Vector3(S.at[0], S.z + 1, -S.at[1]), sph = new THREE.Sphere();
    scene.traverse(m => {
      if (!m.isMesh || m.isSkinnedMesh || !m.visible || !m.geometry || ours(m)) return;
      if (m.material && !Array.isArray(m.material) && m.material.transparent && m.material.opacity < 0.3) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      sph.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld);
      if (sph.distanceToPoint(c) < 3) list.push(m);
    });
    // (and the wall's direction from the drawn face too: the grid's cells step a wall that runs across them, and a pair
    // stood on the grid's line stood ten degrees off the shutters behind it, the owner's daylight still of 5 December)
    const pts = { '-1': [], '0': [], '1': [] };
    for (const hz of [0.6, 1.4]) for (const da of [-0.9, 0, 0.9]) {
      const ox = S.at[0] + S.n[0] * 0.25 + S.d[0] * da, oy = S.at[1] + S.n[1] * 0.25 + S.d[1] * da;
      ray.set(new THREE.Vector3(ox, S.z + hz, -oy), new THREE.Vector3(-S.n[0], 0, S.n[1])); ray.far = 1.45;
      const all = []; for (const m of list) { try { m.raycast(ray, all); } catch (e) { /* (a mesh whose geometry is not in yet: not a wall this time) */ } }
      all.sort((a, b) => a.distance - b.distance); const h = all[0];
      if (h) { const k = h.distance - 0.25; hits.push(k); pts[String(Math.sign(da))].push([ox - S.n[0] * (k + 0.25), oy - S.n[1] * (k + 0.25), k]); }
    }
    if (hits.length >= 2) {
      const mid = (a) => (a.length ? [a.reduce((s, q) => s + q[0], 0) / a.length, a.reduce((s, q) => s + q[1], 0) / a.length, Math.min(...a.map(q => q[2]))] : null);
      const L = mid(pts['-1']), C = mid(pts['0']), R = mid(pts['1']);
      // a straight wall: the two ends' hits within 15 cm of the line through them at the middle; else the grid's direction kept
      if (L && R && Math.abs(L[2] - R[2]) < 0.6) {
        const dx = R[0] - L[0], dy = R[1] - L[1], len = Math.hypot(dx, dy);
        const straight = !C || Math.abs((C[0] - L[0]) * (-dy / len) + (C[1] - L[1]) * (dx / len)) < 0.15;
        if (len > 1 && straight) { const d = [dx / len, dy / len]; let n = [-d[1], d[0]]; if (n[0] * S.n[0] + n[1] * S.n[1] < 0) n = [-n[0], -n[1]]; S.n = n; S.d = [n[1], -n[0]]; }
      }
      const W0 = C || L || R, k = W0 ? W0[2] : null;
      if (W0 && k > -0.1 && k < 1.2) { const px = S.at[0], py = S.at[1], t = (px - W0[0]) * S.n[0] + (py - W0[1]) * S.n[1]; S.at = [px - S.n[0] * t, py - S.n[1] * t]; S.drawn = +k.toFixed(2); }
    }
    return S;
  }

  // ------------------------------------------------------------------ the textures (made once, kept for every machine)
  let T = null;
  function textures() {
    if (T) return T;
    // the labels of the drinks, side by side: a cylinder's u round it, its v up it
    const labels = tex(128 * DRINKS.length, 256, (g, w, h) => {
      DRINKS.forEach((dk, i) => {
        const x = i * 128;
        g.fillStyle = dk.c[0]; g.fillRect(x, 0, 128, h);
        g.fillStyle = dk.c[1]; g.fillRect(x, h * 0.18, 128, 6); g.fillRect(x, h * 0.82, 128, 4);
        g.save(); g.translate(x + 64, h / 2); g.fillStyle = dk.c[1]; g.textAlign = 'center'; g.textBaseline = 'middle';
        const jp = dk.jp, big = jp.length <= 3 ? 44 : jp.length <= 5 ? 30 : 22;
        g.font = `700 ${big}px ${JP}`; g.fillText(jp, 0, -14);
        g.font = `600 14px ${LAT}`; g.fillText(dk.en, 0, 26);
        g.restore();
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x + 18, 0, 6, h); // (the highlight a can's printed foil keeps)
      });
    });
    // the operator's header: its name in light
    const header = tex(1024, 192, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#f6f3ec'); gr.addColorStop(1, '#ffffff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c8322b'; g.fillRect(0, h - 20, w, 20);
      g.fillStyle = '#1c2a52'; g.textBaseline = 'middle'; g.font = `800 92px ${JP}`; g.fillText('ひとやすみ', 44, h / 2 - 8);
      g.font = `600 34px ${LAT}`; g.fillStyle = '#c8322b'; g.textAlign = 'right'; g.fillText('HOT & COLD DRINKS', w - 40, h / 2 - 12);
      g.font = `500 26px ${JP}`; g.fillStyle = '#4d5670'; g.fillText('つめた〜い · あたたか〜い', w - 40, h / 2 + 28);
    });
    // the payment column: the change display, the note slot, the coin slot, the reader's mark, the return lever, its labels
    const pay = tex(256, 960, (g, w, h) => {
      g.fillStyle = '#e9e6df'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#0d1410'; rrect(g, 28, 40, 200, 70, 6); g.fill();
      g.fillStyle = '#ff5a3c'; g.font = `700 44px ${LAT}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('0', 206, 77);
      g.fillStyle = '#3b3f46'; g.font = `600 24px ${JP}`; g.textAlign = 'center'; g.fillText('お札', 128, 150);
      g.fillStyle = '#1a1c20'; rrect(g, 40, 170, 176, 26, 5); g.fill(); g.fillStyle = '#5a5e66'; g.fillRect(52, 180, 152, 6);
      g.fillStyle = '#3b3f46'; g.fillText('硬貨', 128, 236);
      g.fillStyle = '#1a1c20'; rrect(g, 112, 252, 32, 70, 6); g.fill(); g.fillStyle = '#6a6e76'; g.fillRect(124, 262, 8, 50);
      g.font = `500 18px ${LAT}`; g.fillStyle = '#5a5e66'; g.fillText('10 · 50 · 100 · 500', 128, 342);
      // the reader: a plate with the wave and the letters, lit blue when it waits for a card
      g.fillStyle = '#1b2a3c'; rrect(g, 34, 380, 188, 150, 12); g.fill();
      g.strokeStyle = '#8fd0ff'; g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(128, 470, 20 + k * 16, -Math.PI * 0.85, -Math.PI * 0.15); g.stroke(); }
      g.fillStyle = '#cfe9ff'; g.font = `700 30px ${LAT}`; g.fillText('IC', 128, 505);
      g.fillStyle = '#3b3f46'; g.font = `600 22px ${JP}`; g.fillText('ICカード', 128, 556);
      g.fillStyle = '#9aa0a8'; rrect(g, 88, 610, 80, 34, 8); g.fill(); g.fillStyle = '#3b3f46'; g.fillText('返却', 128, 668);
      g.fillStyle = '#3b3f46'; g.fillText('おつり', 128, 880);
    });
    // the backlit board behind the dummies: white, a little warmer at the top
    const board = tex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(1, '#f2f6ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const pool = tex(256, 128, (g) => {
      const gr = g.createRadialGradient(128, 16, 4, 128, 16, 150);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    });
    if ('colorSpace' in pool) pool.colorSpace = THREE.NoColorSpace;
    const recycle = tex(256, 128, (g, w, h) => { g.fillStyle = '#e6e2d8'; g.fillRect(0, 0, w, h); g.fillStyle = '#2d5a8a'; g.font = `700 30px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('あき缶', w / 2, 42); g.font = `600 22px ${JP}`; g.fillText('ペットボトル', w / 2, 86); });
    const station = tex(512, 768, (g, w, h) => {
      g.fillStyle = '#d8dde2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#16314f'; g.fillRect(0, 0, w, 96); g.fillStyle = '#ffffff'; g.font = `700 44px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('チャージ', w / 2, 40); g.font = `600 22px ${LAT}`; g.fillText('CARD TOP-UP', w / 2, 76);
      g.fillStyle = '#0b1622'; rrect(g, 40, 130, 432, 300, 12); g.fill();
      g.fillStyle = '#2b7fd0'; g.fillRect(56, 146, 400, 56); g.fillStyle = '#fff'; g.font = `600 28px ${JP}`; g.fillText('カードを置いてください', w / 2, 175);
      [['1,000', 0], ['2,000', 1], ['3,000', 2], ['5,000', 3]].forEach(([t, i]) => { g.fillStyle = '#e8eef5'; rrect(g, 64 + (i % 2) * 196, 220 + Math.floor(i / 2) * 96, 180, 80, 8); g.fill(); g.fillStyle = '#16314f'; g.font = `700 34px ${LAT}`; g.fillText(`${t}円`, 154 + (i % 2) * 196, 260 + Math.floor(i / 2) * 96); });
      g.fillStyle = '#3b3f46'; g.font = `600 24px ${JP}`; g.fillText('お札', 150, 500); g.fillStyle = '#1a1c20'; rrect(g, 70, 520, 160, 26, 5); g.fill();
      g.fillStyle = '#1b2a3c'; rrect(g, 290, 470, 170, 120, 10); g.fill(); g.fillStyle = '#cfe9ff'; g.font = `700 28px ${LAT}`; g.fillText('IC', 375, 540);
      g.fillStyle = '#3b3f46'; g.font = `600 22px ${JP}`; g.fillText('領収書', 150, 640);
    });
    return (T = { labels, header, pay, board, pool, recycle, station });
  }

  // a drink's body, made once a kind: a can (a cylinder with its rims and lid), or a PET bottle (a lathe: base, waist,
  // shoulder, neck, cap). uv u round it, v up it; the label's place in the atlas is set per drink by the uv's offset
  const SHAPES = {};
  function shape(kind) {
    if (SHAPES[kind]) return SHAPES[kind];
    let geo;
    if (kind === 'can') {
      const p = [[0, 0], [0.026, 0], [0.031, 0.006], [0.0325, 0.012], [0.0325, 0.104], [0.029, 0.114], [0.027, 0.118], [0.027, 0.121], [0, 0.121]].map(([r, y]) => new THREE.Vector2(r, y));
      geo = new THREE.LatheGeometry(p, 28);
    } else {
      const p = [[0, 0], [0.024, 0], [0.033, 0.006], [0.0335, 0.03], [0.031, 0.05], [0.0335, 0.07], [0.0335, 0.14], [0.03, 0.165], [0.016, 0.19], [0.0135, 0.196], [0.0135, 0.212], [0, 0.212]].map(([r, y]) => new THREE.Vector2(r, y));
      geo = new THREE.LatheGeometry(p, 28);
    }
    // the label band: v over the body only (the lid, the base and the cap take the label's edge colour)
    const pos = geo.attributes.position, uv = geo.attributes.uv, H = kind === 'can' ? 0.121 : 0.212, lo = kind === 'can' ? 0.012 : 0.07, hi = kind === 'can' ? 0.104 : 0.14;
    for (let i = 0; i < uv.count; i++) { const y = pos.getY(i); uv.setY(i, Math.min(0.97, Math.max(0.03, (y - lo) / (hi - lo)))); }
    geo.userData.h = H;
    return (SHAPES[kind] = geo);
  }
  function drinkGeo(id) {
    const i = DI[id], dk = DRINKS[i], g = shape(dk.kind).clone(), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / DRINKS.length);
    g.userData.h = shape(dk.kind).userData.h;
    return g;
  }

  // ------------------------------------------------------------------ a drink machine (its own group: front +z, right +x, foot at 0)
  function machine(sel, hot, mats) {
    const g = new THREE.Group(); g.name = 'vending';
    const t = textures(), { w, d, h } = DIM, fz = d / 2;
    const paint = mats.paint, trim = mats.trim;
    // the cabinet: a shell, its front frame proud of it, the plinth and the anchor's foot
    // (the shell stops 17 cm short of the front: the door's thickness, with the window's and the bin's hollows through it)
    mesh(box(w, h - 0.06, d - 0.17), paint, 0, 0.06 + (h - 0.06) / 2, -0.085, g);
    mesh(box(w - 0.02, 0.06, d - 0.08), trim, 0, 0.03, -0.03, g);
    mesh(box(w + 0.004, 0.03, d - 0.03), mats.top, 0, h - 0.015, -0.015, g);
    // the door (the whole front opens for the operator): its face, the header, the window's frame
    { // the door: a panel 17 cm deep, the window and the bin cut through it, its edges the hollows' walls
      const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0.08); sh.lineTo(w / 2, 0.08); sh.lineTo(w / 2, h); sh.lineTo(-w / 2, h); sh.closePath();
      const hole = (x0, y0, x1, y1) => { const q = new THREE.Path(); q.moveTo(x0, y0); q.lineTo(x0, y1); q.lineTo(x1, y1); q.lineTo(x1, y0); q.closePath(); sh.holes.push(q); };
      hole(WIN.x0, WIN.y0, WIN.x1, WIN.y1); hole(WIN.x0 + 0.03, 0.14, WIN.x1 - 0.03, 0.36);
      const dg = new THREE.ExtrudeGeometry(sh, { depth: 0.17, bevelEnabled: false, curveSegments: 1 });
      mesh(dg, paint, 0, 0, fz - 0.17, g);
    }
    const hd = mesh(new THREE.PlaneGeometry(w - 0.06, 0.13), mats.header, 0, h - 0.1, fz + 0.0005, g); hd.name = 'vend_header';
    // the window: its dark frame, the backlit board, the shelves and the dummies, the glass
    const wx = (WIN.x0 + WIN.x1) / 2, ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0, wy = (WIN.y0 + WIN.y1) / 2;
    { // the window's frame: a dark ring round the glass
      const sh = new THREE.Shape(); sh.moveTo(-ww / 2 - 0.022, -wh / 2 - 0.022); sh.lineTo(ww / 2 + 0.022, -wh / 2 - 0.022); sh.lineTo(ww / 2 + 0.022, wh / 2 + 0.022); sh.lineTo(-ww / 2 - 0.022, wh / 2 + 0.022); sh.closePath();
      const q = new THREE.Path(); q.moveTo(-ww / 2, -wh / 2); q.lineTo(-ww / 2, wh / 2); q.lineTo(ww / 2, wh / 2); q.lineTo(ww / 2, -wh / 2); q.closePath(); sh.holes.push(q);
      mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }), trim, wx, wy, fz, g);
    }
    const back = mesh(new THREE.PlaneGeometry(ww, wh), mats.board, wx, wy, fz - 0.16, g); back.name = 'vend_board';
    for (const sx of [-1, 1]) { const s = mesh(new THREE.PlaneGeometry(0.16, wh), mats.inside, wx + sx * ww / 2, wy, fz - 0.08, g); s.rotation.y = -sx * Math.PI / 2; }
    mesh(box(ww, 0.01, 0.16), mats.inside, wx, WIN.y1 - 0.005, fz - 0.08, g);
    const slots = [];
    ROWS.forEach((ry, r) => {
      mesh(box(ww, 0.012, 0.15), mats.shelf, wx, ry, fz - 0.085, g); // the shelf
      const lip = mesh(new THREE.PlaneGeometry(ww, 0.05), mats.lip[r], wx, ry - 0.012, fz - 0.005, g); lip.name = 'vend_lip'; // its lip: price lamps, buttons, hot or cold
      for (let c = 0; c < COLS; c++) {
        const id = sel[(r * COLS + c) % sel.length], x = WIN.x0 + PITCH * (c + 0.5) + 0.005;
        const dm = mesh(drinkGeo(id), mats.labels, x, ry + 0.007, fz - 0.07, g); dm.rotation.y = -0.25;
        // the button under it: a little lit pill on the lip
        const b = mesh(box(0.05, 0.016, 0.008), mats.btn, x, ry - 0.024, fz + 0.002, g);
        slots.push({ id, r, c, x, y: ry, b });
      }
    });
    const glass = mesh(new THREE.PlaneGeometry(ww, wh), mats.glass, wx, wy, fz + 0.006, g); glass.renderOrder = 2; glass.name = 'vend_glass';
    // the payment column: its panel, the reader's plate standing proud, the coin slot's plate, the return lever, the change cup
    const px = (WIN.x1 + w / 2) / 2, pw = w / 2 - WIN.x1 - 0.03;
    const pp = mesh(new THREE.PlaneGeometry(pw, 0.84), mats.pay, px, 1.13, fz + 0.0015, g); pp.name = 'vend_pay';
    const pad = mesh(box(pw * 0.74, 0.07, 0.012), mats.pad, px, 1.13 + 0.42 - (480 / 960) * 0.84 + 0.0, fz + 0.008, g); pad.name = 'vend_reader';
    mesh(box(0.045, 0.085, 0.012), mats.metal, px, 1.13 + 0.42 - (287 / 960) * 0.84, fz + 0.008, g);
    mesh(box(0.06, 0.022, 0.03), mats.metal, px, 1.13 + 0.42 - (627 / 960) * 0.84, fz + 0.016, g);
    mesh(box(0.11, 0.07, 0.05), trim, px, 0.52, fz + 0.002, g); // (the change cup's hollow, under おつり)
    mesh(box(0.1, 0.008, 0.045), mats.metal, px, 0.49, fz + 0.01, g);
    // the bin: its dark hollow, a lip round it, and the flap hung from its top edge
    const bx = wx, bw = ww - 0.06, by0 = 0.14, by1 = 0.36;
    mesh(box(bw, by1 - by0, 0.16), mats.bin, bx, (by0 + by1) / 2, fz - 0.08, g);
    mesh(box(bw + 0.04, 0.02, 0.02), trim, bx, by1 + 0.01, fz + 0.004, g);
    mesh(box(bw + 0.04, 0.02, 0.02), trim, bx, by0 - 0.01, fz + 0.004, g);
    const flap = new THREE.Group(); flap.name = 'flap'; flap.position.set(bx, by1, fz + 0.006); g.add(flap);
    mesh(box(bw, by1 - by0, 0.006), mats.flap, 0, -(by1 - by0) / 2, 0, flap);
    mesh(new THREE.PlaneGeometry(0.24, 0.035), mats.binLabel, 0, -0.03, 0.004, flap);
    // the can's place: where a bought drink lands, inside the bin
    const drop = new THREE.Group(); drop.name = 'drop'; drop.position.set(bx, by0 + 0.02, fz - 0.07); g.add(drop);
    g.traverse(m => { if (m.isMesh) { m.castShadow = m.material === paint; m.receiveShadow = true; } });
    return { g, slots, flap, drop, pad, sel, hot };
  }
  // the station's top-up machine: a standing steel case, a touch screen and the reader on a sloped desk
  function charger(mats) {
    const g = new THREE.Group(); g.name = 'charger';
    const { w, d, h } = CHG, fz = d / 2;
    mesh(box(w, h, d), mats.steel, 0, h / 2, 0, g);
    mesh(box(w + 0.01, 0.04, d + 0.01), mats.trim, 0, 0.02, 0, g);
    const face = mesh(new THREE.PlaneGeometry(w - 0.06, (w - 0.06) * 1.5), mats.station, 0, 1.02, fz + 0.001, g); face.name = 'charge_face';
    const desk = mesh(box(w - 0.04, 0.03, 0.2), mats.trim, 0, 0.94, fz + 0.06, g); desk.rotation.x = 0.35;
    const pad = mesh(box(0.14, 0.012, 0.1), mats.pad, 0.12, 0.965, fz + 0.08, g); pad.rotation.x = 0.35; pad.name = 'charge_reader';
    mesh(box(w, 0.08, d), mats.trim, 0, h + 0.04, 0, g);
    g.traverse(m => { if (m.isMesh) { m.castShadow = m.material === mats.steel; m.receiveShadow = true; } });
    return { g, pad };
  }
  // the recycling box that stands beside a machine (cans and bottles), as one does beside almost every one
  function recycleBox(mats) {
    const g = new THREE.Group();
    mesh(box(0.42, 0.78, 0.32), mats.recycle, 0, 0.39, 0, g);
    mesh(box(0.44, 0.03, 0.34), mats.trim, 0, 0.795, 0, g);
    for (const sx of [-1, 1]) { const h = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20), mats.bin, sx * 0.1, 0.62, 0.161, g); h.rotation.x = Math.PI / 2; }
    mesh(new THREE.PlaneGeometry(0.34, 0.17), mats.recycleLabel, 0, 0.4, 0.1605, g);
    g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    return g;
  }
  // a row's lip: each slot's price in red lamps over its button, the row's label of hot or cold
  function lipTex(sel, r, hot) {
    return tex(1024, 72, (g, w, h) => {
      g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
      for (let c = 0; c < COLS; c++) {
        const id = sel[(r * COLS + c) % sel.length], dk = DRINKS[DI[id]], x = (c + 0.5) * (w / COLS), isHot = hot && dk.hot && (!dk.cold || r === 2);
        g.fillStyle = isHot ? '#d23a2c' : '#2a62b8'; g.fillRect(x - 60, 4, 120, 24);
        g.fillStyle = '#ffffff'; g.font = `700 17px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(isHot ? 'あたたか〜い' : 'つめた〜い', x, 16);
        g.fillStyle = '#16110e'; rrect(g, x - 34, 34, 68, 30, 4); g.fill();
        g.fillStyle = '#ff4a2a'; g.font = `700 22px ${LAT}`; g.fillText(String(dk.price), x, 50);
      }
    });
  }
  // what a machine holds: three rows of seven, of the season's drinks. In the cold months the bottom row hot, as the
  // operators set them (hot in the lower slots, where the heater's column is)
  function selection(seed, hot) {
    const cold = DRINKS.filter(dk => dk.cold).map(dk => dk.id), warm = DRINKS.filter(dk => dk.hot).map(dk => dk.id);
    const row = (a, k) => Array.from({ length: COLS }, (_, i) => a[(i + k) % a.length]);
    return [...row(cold, seed), ...row(cold, seed + 3), ...(hot ? row(warm, seed) : row(cold, seed + 5))];
  }

  // ------------------------------------------------------------------ the walk's machines
  function create(o) {
    const { nav, W, player, A } = o;
    let sites = null, load = 90, root = null, units = [], play = null, shot = null, from = null;
    const LIVERY = { red: [0xb8312a, 0x1d1f24], white: [0xeeebe4, 0x2a2d33], blue: [0x1f3e7a, 0x15171c] };
    let mats = null;
    function matsMake() {
      if (mats) return mats;
      const t = textures();
      const glow = (map, k) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: k, roughness: 0.5 });
      mats = {
        trim: std(0x1d1f24, 0.55, 0.2), top: std(0x2a2d33, 0.6, 0.3), inside: std(0xdfe4ea, 0.7, 0, { emissive: 0xffffff, emissiveIntensity: 0.25 }),
        shelf: std(0xf2f2f0, 0.4, 0, { emissive: 0xffffff, emissiveIntensity: 0.15 }), header: glow(t.header, 0.4), board: glow(t.board, 0.6),
        labels: new THREE.MeshStandardMaterial({ map: t.labels, roughness: 0.3, metalness: 0.35, emissive: 0xffffff, emissiveMap: t.labels, emissiveIntensity: 0.12 }),
        glass: new THREE.MeshStandardMaterial({ color: 0xdfe8ee, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.12, depthWrite: false }),
        pay: glow(t.pay, 0.12), pad: std(0x18324f, 0.3, 0.2, { emissive: 0x6cc4ff, emissiveIntensity: 0.4 }), metal: std(0xb8bcc2, 0.35, 0.85),
        btn: std(0x1b1b1d, 0.4, 0, { emissive: 0xffd9a0, emissiveIntensity: 0.6 }), bin: std(0x0b0c0e, 0.9),
        flap: new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.45, depthWrite: false }), // (smoked, the can seen behind it)
        binLabel: new THREE.MeshBasicMaterial({ map: tex(256, 40, (g, w, h) => { g.fillStyle = '#f0ede6'; g.font = `600 26px ${JP}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('取り出し口', w / 2, h / 2); }), transparent: true }),
        recycle: std(0x2d5a8a, 0.5, 0.1), recycleLabel: new THREE.MeshStandardMaterial({ map: t.recycle, roughness: 0.6 }),
        steel: std(0xc9cfd6, 0.35, 0.6), station: glow(t.station, 0.35),
        pool: new THREE.MeshBasicMaterial({ map: t.pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xe4efff, opacity: 0 }),
        paints: {},
      };
      for (const [k, [p]] of Object.entries(LIVERY)) mats.paints[k] = std(p, 0.38, 0.15);
      return mats;
    }

    function letGo(why = 'let go') {
      if (!root) return;
      if (play) stop(true, why);
      root.traverse(m => { if (m.isMesh) m.geometry.dispose(); });
      for (const u of units) for (const m of u.lips || []) { if (m.map) m.map.dispose(); m.dispose(); }
      o.scene.remove(root); root = null; units = []; placed = new Set();
    }
    // the sites placed so far: a site whose ground is not loaded yet (the walking grid comes in round you) is asked again
    // a little later, and said to have no wall only once you stand near it and it still has none
    let placed = new Set(), retryT = 0;
    function build() {
      root = new THREE.Group(); root.name = 'vending_root'; placed = new Set();
      o.scene.add(root);
      place();
      return true;
    }
    function place() {
      const M = matsMake(), hot = hotSeason(o.month ? o.month() : 12), add = new THREE.Group();
      let ok = 0;
      for (const s of sites) {
        if ((s.kind !== 'vend' && s.kind !== 'charge') || placed.has(s.id)) continue;
        const dist = Math.hypot(player.x - s.at[0], player.y - s.at[1]);
        if (dist > load) continue;
        // (a site not stood yet is asked again with a growing wait, 0.5 s to 8 s: a seat costs a few thousand questions of
        // the grid and a pass over the scene, and a site 12 to 90 m off whose drawn wall was not in was asked twice a second)
        const now = performance.now();
        if (s.nextTry && now < s.nextTry) continue;
        const S = seatDrawn(nav, o.scene, s.at[0], s.at[1]);
        const again = () => { s.tries = (s.tries || 0) + 1; s.nextTry = now + Math.min(8000, 500 * Math.pow(2, s.tries)); };
        if (!S) { again(); if (dist < 25 && !s.warned) { s.warned = true; console.warn('A drink machine has no wall to stand against:', s.id); } continue; }
        if (S.drawn == null && dist > 12 && (s.tries || 0) < 6) { again(); continue; } // (the city's meshes there not in yet: stood on the grid's stepped line it stood turned off the wall; asked again until you are near)
        placed.add(s.id);
        const n = s.kind === 'charge' ? 1 : s.n || 1, dims = s.kind === 'charge' ? CHG : DIM;
        for (let i = 0; i < n; i++) {
          const along = (i - (n - 1) / 2) * (dims.w + 0.04) + (s.shift || 0);
          const off = dims.d / 2 + 0.04 + (s.out || 0);
          const x = S.at[0] + S.d[0] * along + S.n[0] * off, y = S.at[1] + S.d[1] * along + S.n[1] * off;
          const zf = nav.floorAt(x + S.n[0] * 0.5, y + S.n[1] * 0.5, S.z + 0.6), z = zf ? zf.z : S.z;
          let u;
          if (s.kind === 'charge') { u = charger(M); u.kind = 'charge'; }
          else {
            const liv = (s.livery || ['red', 'white', 'blue'])[i % (s.livery || [1, 2, 3]).length];
            const sel = selection((s.seed || 0) + i * 2, hot);
            const lips = ROWS.map((_, r) => new THREE.MeshStandardMaterial({ map: lipTex(sel, r, hot), emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5 }));
            lips.forEach(m => { m.emissiveMap = m.map; });
            u = machine(sel, hot, Object.assign({}, M, { paint: M.paints[liv] || M.paints.red, lip: lips }));
            u.kind = 'vend'; u.lips = lips; u.livery = liv;
          }
          u.g.position.copy(W(x, y, z)); u.g.rotation.y = Math.atan2(S.n[0], -S.n[1]);
          add.add(u.g);
          Object.assign(u, { site: s.id, x, y, z, n: S.n, d: S.d, dims });
          // the pool of its light on the paving before it, at night
          if (u.kind === 'vend') { const pl = mesh(new THREE.PlaneGeometry(dims.w + 1.4, 2.2), M.pool, 0, 0.022, dims.d / 2 + 1.0, u.g); pl.rotation.x = -Math.PI / 2; pl.renderOrder = 1; u.pool = pl; }
          units.push(u); ok++;
        }
        // a recycling box at the row's end, as there is beside nearly every machine
        if (s.kind === 'vend' && s.recycle !== false) {
          const along = (n / 2) * (DIM.w + 0.04) + 0.26 + (s.shift || 0), off = 0.16 + 0.04;
          const x = S.at[0] + S.d[0] * along * (s.recycle === 'left' ? -1 : 1) + S.n[0] * off, y = S.at[1] + S.d[1] * along * (s.recycle === 'left' ? -1 : 1) + S.n[1] * off;
          const zf = nav.floorAt(x + S.n[0] * 0.4, y + S.n[1] * 0.4, S.z + 0.6);
          const rb = recycleBox(M); rb.position.copy(W(x, y, zf ? zf.z : S.z)); rb.rotation.y = Math.atan2(S.n[0], -S.n[1]); add.add(rb);
          units.push({ kind: 'recycle', g: rb, x, y, z: zf ? zf.z : S.z, n: S.n, d: S.d, dims: { w: 0.42, d: 0.32, h: 0.8 }, site: s.id });
        }
      }
      if (ok) { root.add(add); if (o.compile) o.compile(add); }
      return ok > 0;
    }

    // ------------------------------------------------------------------ before a machine
    const faceOf = u => [u.x + u.n[0] * (u.dims.d / 2), u.y + u.n[1] * (u.dims.d / 2)];
    function near(x, y, z) {
      if (!root || play) return null;
      let best = null, bd = 1.3;
      for (const u of units) {
        if (u.kind === 'recycle') continue;
        const f = faceOf(u), out = (x - f[0]) * u.n[0] + (y - f[1]) * u.n[1], along = (x - f[0]) * u.d[0] + (y - f[1]) * u.d[1];
        const dd = Math.hypot(out, along * 1.5);
        if (out > 0.05 && out < 1.3 && Math.abs(along) < u.dims.w / 2 + 0.15 && Math.abs(z - u.z) < 1 && dd < bd) { bd = dd; best = u; }
      }
      // (facing it: the way you look within 70 degrees of straight at it)
      if (best) { const fx = Math.sin(player.h), fy = Math.cos(player.h); if (-(fx * best.n[0] + fy * best.n[1]) < 0.34) return null; }
      return best;
    }
    function action() {
      const u = near(player.x, player.y, player.z);
      if (!u) return null;
      return u.kind === 'charge' ? { key: 'E', walk: true, text: OEI18n.t('vend.act.charge'), act: () => start(u) } : { key: 'E', walk: true, text: OEI18n.t('vend.act.buy'), act: () => start(u) };
    }
    const P = () => (o.purse ? o.purse() : null);
    const tr = (k, v) => OEI18n.t(k, v);
    const yen = n => `¥${Math.round(n).toLocaleString('en-US')}`;

    function start(u) {
      if (play) return;
      from = { pos: o.camera().position.clone(), look: o.look().clone() };
      const f = faceOf(u);
      Object.assign(player, { x: f[0] + u.n[0] * 0.55, y: f[1] + u.n[1] * 0.55, h: Math.atan2(-u.n[0], -u.n[1]), speed: 0 });
      play = { u, phase: 'in', t: 0, pick: null, can: null };
      shot = null;
      o.ui.mode(true);
      const p = P(); if (p) p.show();
      if (u.kind === 'charge') { chargeMenu(); return; }
      menu();
    }
    // the season's choices on this machine: one of each drink it holds, hot ones first in the cold months
    function choices(u) {
      const seen = new Map();
      u.slots.forEach(s => { const dk = DRINKS[DI[s.id]], isHot = u.hot && dk.hot && (!dk.cold || s.r === 2), k = `${s.id}:${isHot ? 'h' : 'c'}`; if (!seen.has(k)) seen.set(k, { id: s.id, hot: isHot, slot: s, price: dk.price }); });
      return [...seen.values()].sort((a, b) => (b.hot - a.hot) || (a.price - b.price)).slice(0, 6);
    }
    function menu() {
      const u = play.u, cs = choices(u);
      play.phase = 'pick'; play.list = cs;
      o.ui.head(tr('vend.name'), u.hot ? tr('vend.season.hot') : tr('vend.season.cold'));
      o.ui.say(tr('vend.say.pick'));
      o.ui.buttons(cs.map((c, i) => ({ label: `<span class="gpv-dot ${c.hot ? 'hot' : 'cold'}"></span>${tr(`dyn.vend.drink.${c.id}`)} <span class="num">${yen(c.price)}</span>`, key: String(i + 1), act: () => pick(c) }))
        .concat([{ label: tr('vend.btn.leave'), key: 'Esc', act: () => stop(false, 'Leave') }]));
    }
    function pick(c) {
      if (!play || play.phase !== 'pick') return;
      play.pick = c; play.phase = 'pay'; play.t = 0;
      if (A.toy) A.toy('beep', 1.3);
      const p = P();
      o.ui.say(tr('vend.say.pay', { drink: tr(`dyn.vend.drink.${c.id}`), price: yen(c.price), temp: tr(c.hot ? 'vend.hot' : 'vend.cold') }));
      o.ui.buttons([
        { label: tr('vend.btn.card', { price: yen(c.price) }), key: 'E', primary: true, act: () => pay('card') },
        { label: tr('vend.btn.cash'), key: 'C', act: () => pay('cash') },
        { label: tr('vend.btn.back'), key: 'Esc', act: () => menu() },
      ]);
      if (p) p.show();
    }
    function pay(by) {
      const c = play && play.pick; if (!c || play.phase !== 'pay') return;
      const p = P(), r = p ? p.spend(c.price, `drink:${c.id}`, { by }) : { ok: true, by };
      if (!r.ok) {
        if (A.toy) A.toy(by === 'card' ? 'tapno' : 'beep', 0.7);
        o.ui.say(tr(by === 'card' ? 'vend.say.short_card' : 'vend.say.short_cash', { price: yen(c.price) }));
        return;
      }
      if (A.toy) { if (by === 'card') A.toy('tap'); else { A.toy('cash'); setTimeout(() => A.toy && A.toy('change'), 1400); } }
      play.by = by; play.phase = 'vend'; play.t = 0; play.lit = c.slot;
      o.ui.say(''); o.ui.buttons([]);
      setTimeout(() => A.toy && A.toy('vend'), 350);
    }
    function drop() {
      const u = play.u, c = play.pick, m = new THREE.Mesh(drinkGeo(c.id), mats.labels);
      // (fallen on its side, rolled to the flap: a can lies across the bin)
      m.rotation.set(0, 0, Math.PI / 2); m.position.set(-shape(DRINKS[DI[c.id]].kind).userData.h / 2, 0.2, 0);
      u.drop.add(m); play.can = { m, y: 0.2, v: 0, n: 0 };
      play.phase = 'drop'; play.t = 0;
    }
    function take() {
      if (!play || play.phase !== 'wait') return;
      play.phase = 'take'; play.t = 0;
      if (A.toy) A.toy('flapm');
      o.ui.say(''); o.ui.buttons([]);
    }
    function done() {
      const c = play.pick, hot = c.hot, u = play.u;
      if (play.can) { u.drop.remove(play.can.m); play.can.m.geometry.dispose(); play.can = null; }
      u.flap.rotation.x = 0;
      stop(false, 'taken');
      // drunk where you stand: the Drink clip and the can in your hand (game.js playerDrink); the ring pull's hiss
      if (o.drink && o.drink(hot ? 30 : 24, DRINKS[DI[c.id]].kind === 'pet' ? 'can' : 'can')) setTimeout(() => A.toy && A.toy('pull'), 1200);
      if (o.toast) o.toast(tr(hot ? 'vend.toast.hot' : 'vend.toast.cold', { drink: tr(`dyn.vend.drink.${c.id}`) }));
    }
    // ---- the station's card machine
    function chargeMenu() {
      play.phase = 'charge';
      const p = P(), b = p ? p.balance() : { card: 0, cash: 0 }, max = p ? p.MAX : 20000;
      o.ui.head(tr('vend.charge.name'), tr('vend.charge.max', { max: yen(max) }));
      o.ui.say(tr('vend.charge.say', { card: yen(b.card) }));
      const steps = [1000, 2000, 3000, 5000].filter(y => y <= b.cash && b.card + y <= max);
      o.ui.buttons(steps.map((y, i) => ({ label: tr('vend.charge.btn', { yen: yen(y) }), key: String(i + 1), primary: i === 0, act: () => topUp(y) }))
        .concat([{ label: tr('vend.btn.leave'), key: 'Esc', act: () => stop(false, 'Leave') }]));
      if (!steps.length) o.ui.say(tr(b.card + 1000 > max ? 'vend.charge.full' : 'vend.charge.nocash', { card: yen(b.card) }));
    }
    function topUp(y) {
      const p = P(); if (!p || !play) return;
      const r = p.topUp(y);
      if (!r.ok) { if (A.toy) A.toy('tapno'); return; }
      if (A.toy) { A.toy('cash'); setTimeout(() => A.toy && A.toy('tap'), 900); }
      setTimeout(() => { if (play && play.phase === 'charge') { chargeMenu(); o.ui.say(tr('vend.charge.done', { yen: yen(y), card: yen(r.card) })); } }, 1000);
    }
    // (why the play ended, kept for a harness: tools/purse_play.js says it when a play ends that it did not end)
    let ended = null;
    function stop(now, why = 'stop') {
      const p0 = play; if (!p0) return;
      ended = { why, phase: p0.phase, at: performance.now() };
      if (p0.can) { p0.u.drop.remove(p0.can.m); p0.can.m.geometry.dispose(); }
      if (p0.u.flap) p0.u.flap.rotation.x = 0;
      play = null;
      const p = P(); if (p) setTimeout(() => { if (!play) p.hide(); }, 1800);
      o.ui.mode(false);
      const f = faceOf(p0.u); Object.assign(player, { x: f[0] + p0.u.n[0] * 0.75, y: f[1] + p0.u.n[1] * 0.75 });
      if (!now && o.done) o.done({ pos: o.camera().position.clone(), look: shot ? shot.look.clone() : o.look().clone() });
      shot = null;
    }
    function key(code, down) {
      if (!play || !down) return !!play;
      if (code === 'Escape') { if (play.phase === 'pay') menu(); else if (play.phase === 'pick' || play.phase === 'charge' || play.phase === 'wait') stop(false, 'Escape'); return true; }
      const n = /^Digit(\d)$/.exec(code);
      if (play.phase === 'pick' && n && play.list[+n[1] - 1]) { pick(play.list[+n[1] - 1]); return true; }
      if (play.phase === 'charge' && n) { const b = [...document.querySelectorAll('#gp-acts .btn')][+n[1] - 1]; if (b) b.click(); return true; }
      if (play.phase === 'pay' && (code === 'KeyE' || code === 'Enter')) { pay('card'); return true; }
      if (play.phase === 'pay' && code === 'KeyC') { pay('cash'); return true; }
      if (play.phase === 'wait' && (code === 'KeyE' || code === 'Enter' || code === 'Space')) { take(); return true; }
      return true;
    }

    // ------------------------------------------------------------------ each frame
    function update(dt, night) {
      if (!sites) return;
      const c0 = sites.reduce((b, s) => Math.min(b, Math.hypot(player.x - s.at[0], player.y - s.at[1])), Infinity);
      if (!root && c0 < load) build();
      else if (root && c0 > load * 1.5 && !play) letGo('far');
      if (!root) return;
      if ((retryT -= dt) <= 0) { retryT = 0.5; place(); }
      // the glow: the window's board and the header always lit (they are, day and night), more as the evening darkens;
      // the lamps and the reader; the pool on the paving only once it is dark enough to see it
      const M = mats;
      M.board.emissiveIntensity = 0.8 + night * 1.0; M.header.emissiveIntensity = 0.5 + night * 0.8; M.inside.emissiveIntensity = 0.2 + night * 0.45;
      M.shelf.emissiveIntensity = 0.1 + night * 0.35; M.labels.emissiveIntensity = 0.22 + night * 0.55; M.btn.emissiveIntensity = 0.5 + night * 0.6; // (the dummies lit from the window's own lamps, as the photographs have them)
      M.pay.emissiveIntensity = 0.08 + night * 0.25; M.station.emissiveIntensity = 0.35 + night * 0.5; M.pool.opacity = Math.max(0, night - 0.25) * 0.52;
      const waiting = play && (play.phase === 'pay' || play.phase === 'charge');
      M.pad.emissiveIntensity = 0.35 + night * 0.3 + (waiting ? 0.9 + 0.5 * Math.sin(performance.now() / 160) : 0);
      for (const u of units) if (u.lips) for (const m of u.lips) m.emissiveIntensity = 0.25 + night * 0.55;
      // nobody walks into the machines: you, kept in front of them
      if (!play && player.mode === 'foot') {
        for (const u of units) {
          const rx = player.x - u.x, ry = player.y - u.y, along = rx * u.d[0] + ry * u.d[1], out = rx * u.n[0] + ry * u.n[1], hw = u.dims.w / 2 + 0.22, hd = u.dims.d / 2 + 0.25;
          if (Math.abs(along) < hw && Math.abs(out) < hd && Math.abs(player.z - u.z) < 1.5) { const push = hd - out; player.x += u.n[0] * push; player.y += u.n[1] * push; }
        }
      }
      if (!play) return;
      const p = play; p.t += dt;
      if (p.phase === 'vend') {
        // the chosen slot's button lit and blinking while the column turns
        if (p.lit) p.lit.b.material = Math.floor(p.t * 6) % 2 ? mats.btn : mats.pad;
        if (p.t > 0.85) { if (p.lit) p.lit.b.material = mats.btn; drop(); }
      }
      if (p.phase === 'drop' && p.can) { // down the chute onto the bin's floor: gravity, a knock, a smaller one, still
        const c = p.can; c.v -= 9.8 * dt; c.y += c.v * dt;
        if (c.y < 0.035) { c.y = 0.035; if (c.n < 2 && c.v < -0.4) { if (A.toy) A.toy('can', c.n ? 0.4 : 1); c.v = -c.v * 0.25; c.n++; } else c.v = 0; }
        c.m.position.y = c.y;
        if (p.t > 1.1) { p.phase = 'wait'; p.t = 0; o.ui.say(tr(o.touch ? 'vend.say.take_touch' : 'vend.say.take')); o.ui.buttons([{ label: tr('vend.btn.take'), key: 'E', primary: true, act: take }]); }
      }
      if (p.phase === 'take') {
        const k = smooth(p.t / 0.5);
        p.u.flap.rotation.x = -1.0 * Math.sin(Math.min(1, p.t / 0.9) * Math.PI);
        if (p.can) { p.can.m.position.z = 0.25 * ease(p.t / 0.7); p.can.m.position.y = 0.035 + 0.12 * k; }
        if (p.t > 0.9) done();
      }
    }
    // the shot: stood before the machine, its window and its column in the frame; down to the bin as the can drops
    function camera(dt, aspect) {
      if (!play) return null;
      const u = play.u, n = u.n, d = u.d, f = faceOf(u), tall = aspect < 1;
      const low = play.phase === 'drop' || play.phase === 'wait' || play.phase === 'take';
      const charge = u.kind === 'charge';
      const back = low ? (tall ? 1.15 : 0.95) : charge ? (tall ? 1.9 : 1.5) : (tall ? 2.5 : 2.2), eye = low ? 0.8 : charge ? 1.5 : tall ? 1.3 : 1.45;
      const side = low ? -0.05 : charge ? 0.1 : 0.25, lookZ = low ? 0.25 : charge ? 1.0 : 1.0;
      const tgt = { pos: W(f[0] + n[0] * back + d[0] * side, f[1] + n[1] * back + d[1] * side, u.z + eye), look: W(f[0] + d[0] * (low ? -0.1 : charge ? 0 : 0.04), f[1] + d[1] * (low ? -0.1 : charge ? 0 : 0.04), u.z + lookZ) };
      if (!shot) shot = { pos: from.pos.clone(), look: from.look.clone() };
      const k = play.phase === 'in' && play.t < 0.8 ? Math.min(1, dt * 4) : Math.min(1, dt * 4.5);
      shot.pos.lerp(tgt.pos, k); shot.look.lerp(tgt.look, k);
      return { pos: shot.pos, look: shot.look, fov: tall ? 56 : 46, near: 0.05, me: false };
    }
    return {
      update, action, camera, key, start, stop, take, pick: i => play && play.list && pick(play.list[i]), pay, topUp,
      sites: s => { sites = s.sites || []; load = s.load_m || 90; },
      get on() { return !!play; }, get playing() { return play ? play.phase : null; }, get ended() { return ended; }, get loaded() { return !!root; },
      units: () => units, get play() { return play; }, letGo,
    };
  }
  return { create, seat, seatDrawn, DRINKS, DIM, CHG, hotSeason };
})();
