// The corner shop, on the walk (docs/PURSE.md): a convenience store up Center Gai, open all night, its glass front a
// lit box on the dark street. Its door slides open as you come to it, the two notes of its chime, and inside, the counter:
// the clerk behind it in the shop's apron, the till with its card reader, the hot case, the coffee machine, the rice balls
// on the chilled shelf, the clear umbrellas by the door. Buy a rice ball, a coffee from the machine or an umbrella; pay
// with your card or in coins; the clerk scans it, the till prints, and it is yours.
//
//   - The shop is this game's own (あかりマート, AKARI MART), not any chain's: its colours, its name, its apron.
//   - The room is a scene of this module's with its own lights (the game centre's way, arcade.js): when you step in the
//     street fades and the counter is drawn in its place (`covers`), the city not drawn under it.
//   - The umbrella is the wardrobe's (wardrobe.js): bought, a clear one is yours, and it goes up in the rain on the walk.
//   - The coffee is drunk outside, where you stand (game.js playerDrink); a rice ball is eaten on the step.
//   - Prices of 2026 (docs/PURSE.md "Prices").
//
//   create({ player, A, touch, ui: { say, buttons, head, fade, mode }, purse(), people: { make, need }, wardrobe(), sex(),
//     drink(secs, what), month(), toast, done })
'use strict';
window.OEKonbini = (function () {
  const JP = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",sans-serif';
  const LAT = '"Zalando Sans Expanded","Michroma","Public Sans",sans-serif';
  const AMBER = 0xe39a3b, CHAR = 0x22252b, CREAM = 0xf3ede1;
  // what the counter sells: id, price, by (card or coins, either), and what it gives
  const GOODS = [
    { id: 'onigiri_salmon', price: 210, gives: 'eat' },
    { id: 'onigiri_tuna', price: 190, gives: 'eat' },
    { id: 'coffee', price: 140, gives: 'cup' },
    { id: 'umbrella', price: 650, gives: 'umbrella' },
  ];
  const TILL = { onigiri_salmon: 'おにぎり 鮭', onigiri_tuna: 'おにぎり ツナマヨ', coffee: 'ホットコーヒー S', umbrella: 'ビニール傘' };
  const ATM = { give: 5000, key: 'bh.purse.atm' }; // (the bank's machine by the door: once an evening, a note from your own account)
  const tex = (w, h, fn, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const std = (c, r = 0.5, m = 0, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, extra || {}));
  const glow = (c, k = 1) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: k });
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

  // the shop's sign: its name in the evening's amber on charcoal, the kana under it, the stripe
  function signTex() {
    return tex(1024, 192, (g, w, h) => {
      g.fillStyle = '#22252b'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e39a3b'; g.fillRect(0, h - 26, w, 14); g.fillStyle = '#f3ede1'; g.fillRect(0, h - 12, w, 12);
      g.fillStyle = '#f3ede1'; g.textBaseline = 'middle'; g.font = `700 78px ${LAT}`; g.fillText('AKARI', 48, 70);
      g.fillStyle = '#e39a3b'; g.fillText('MART', 360, 70);
      g.font = `700 44px ${JP}`; g.fillStyle = '#f3ede1'; g.textAlign = 'right'; g.fillText('あかりマート', w - 48, 62);
      g.font = `500 26px ${JP}`; g.fillStyle = '#c7c0b2'; g.fillText('24時間営業', w - 48, 124);
    });
  }
  // the lit shop behind the glass, as the street sees it: white light, the shelves' rows, the magazine rack at the window
  function insideTex() {
    return tex(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fbfcff'); gr.addColorStop(0.7, '#eef2f6'); gr.addColorStop(1, '#d9dde2'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 5; i++) { g.fillStyle = '#cfd3d9'; g.fillRect(30 + i * 96, 80, 70, 150); for (let r = 0; r < 4; r++) { g.fillStyle = ['#e3d2b0', '#c3d3e0', '#e0c7c0', '#cddcc6'][(i + r) % 4]; g.fillRect(34 + i * 96, 90 + r * 34, 62, 22); } }
      g.fillStyle = 'rgba(255,255,255,0.9)'; for (let i = 0; i < 4; i++) g.fillRect(20 + i * 128, 8, 90, 8);
      g.fillStyle = '#4b5563'; g.fillRect(0, 210, w, 46); for (let i = 0; i < 20; i++) { g.fillStyle = ['#e3d6b8', '#c8d6e3', '#e6cdc6', '#d4e2cc'][i % 4]; g.fillRect(6 + i * 25, 214, 20, 30); }
    });
  }

  function create(o) {
    const { player, A } = o;
    let ext = null, doors = null, room = null, on = null, clerk = null, clerkLoad = false, clerkWhy = '';
    const keys = new Set();
    const tr = (k, v) => OEI18n.t(k, v);
    const yen = n => `¥${Math.round(n).toLocaleString('en-US')}`;
    const P = () => (o.purse ? o.purse() : null);

    // ---------------------------------------------------------------- the front on the street (in the city's scene)
    // at: the door's middle on the shop's line, a map point; n: out of the wall; d: along it; z: the paving there
    function exterior(root, at, n, d, z, W) {
      const g = new THREE.Group(); g.position.copy(W(at[0] + n[0] * 0.03, at[1] + n[1] * 0.03, z)); g.rotation.y = Math.atan2(n[0], -n[1]); g.name = 'konbini'; root.add(g);
      const alu = std(0xb9bec4, 0.35, 0.8), dark = std(CHAR, 0.55, 0.2);
      const inside = insideTex();
      const glassM = new THREE.MeshStandardMaterial({ map: inside, emissiveMap: inside, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.12, transparent: true, opacity: 0.95 });
      const W2 = 4.6, H = 2.55, DW = 1.7; // (the glazed front, its door's opening: the door left of the middle, the window right of it)
      const dx = -0.8;
      mesh(box(W2 + 0.2, 0.1, 0.12), alu, 0, H + 0.05, 0, g);
      mesh(box(W2 + 0.2, 0.08, 0.14), dark, 0, 0.04, 0.0, g);
      for (const x of [-W2 / 2, dx - DW / 2, dx + DW / 2, W2 / 2]) mesh(box(0.07, H, 0.1), alu, x, H / 2, 0, g);
      // the window right of the door, the glass left of it (the magazine rack's place)
      const r0 = dx + DW / 2, r1 = W2 / 2, l0 = -W2 / 2, l1 = dx - DW / 2;
      mesh(new THREE.PlaneGeometry(r1 - r0 - 0.07, H - 0.12), glassM, (r0 + r1) / 2, H / 2 + 0.02, 0.0, g);
      mesh(new THREE.PlaneGeometry(l1 - l0 - 0.07, H - 0.12), glassM, (l0 + l1) / 2, H / 2 + 0.02, 0.0, g);
      const back = mesh(new THREE.PlaneGeometry(DW, H), glassM, dx, H / 2, -0.06, g); back.name = 'konbini_door_back';
      // the sliding door: two leaves of clear glass in aluminium, the shop's name on a band across them at eye height
      const clearM = new THREE.MeshStandardMaterial({ color: 0xe9f0f4, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false });
      const bandM = new THREE.MeshBasicMaterial({ map: tex(256, 32, (c, w, h) => { c.fillStyle = '#e39a3b'; c.fillRect(0, 0, w, h); c.fillStyle = '#22252b'; c.font = `700 20px ${LAT}`; c.textBaseline = 'middle'; c.fillText('AKARI MART  自動ドア', 10, h / 2 + 1); }), transparent: true });
      const leaves = [];
      for (const sx of [-1, 1]) {
        const l = new THREE.Group(); l.name = `konbini_leaf_${sx}`; l.position.x = dx; g.add(l);
        mesh(box(DW / 2 - 0.01, H - 0.04, 0.02), clearM, sx * DW / 4, H / 2, 0.03, l);
        for (const ex of [0, sx * (DW / 2 - 0.02)]) mesh(box(0.035, H - 0.04, 0.03), alu, ex, H / 2, 0.03, l);
        mesh(new THREE.PlaneGeometry(DW / 2 - 0.08, 0.06), bandM, sx * DW / 4, 1.3, 0.042, l);
        leaves.push(l);
      }
      // the fascia: the name in light over the whole front
      const sign = signTex();
      const fasc = mesh(box(W2 + 0.3, 0.62, 0.18), [dark, dark, dark, dark, new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.9 }), dark], 0, H + 0.42, 0.06, g);
      fasc.name = 'konbini_sign';
      // the pool of its light on the paving: the white of a shop's front at night
      const pc = tex(128, 128, (c) => { const r = c.createRadialGradient(64, 10, 4, 64, 10, 120); r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
      const pool = mesh(new THREE.PlaneGeometry(W2 + 1.4, 3.2), new THREE.MeshBasicMaterial({ map: pc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xf4f6ff, opacity: 0 }), 0, 0.025, 1.6, g);
      pool.rotation.x = -Math.PI / 2; pool.renderOrder = 1;
      doors = OEDoors.create({ G: { doors: [{ id: 'konbini', at: [0, 0, 0], reach: 0.01, time: 0.5, leaves: leaves.map((l, i) => ({ meshes: [l.name], slide: [(i ? 1 : -1) * DW / 2 * 0.95, 0] })) }] }, world: g });
      ext = { g, at: [at[0] + d[0] * dx, at[1] + d[1] * dx], n, d, z, glassM, fasc, pool, W, wall: at, w: W2 };
      g.traverse(m => { if (m.isMesh && !m.material.transparent) m.receiveShadow = true; });
    }
    function near(x, y, z) {
      if (!ext || on) return false;
      const rx = x - ext.at[0], ry = y - ext.at[1], out = rx * ext.n[0] + ry * ext.n[1], along = rx * ext.d[0] + ry * ext.d[1];
      return out > 0 && out < 2.2 && Math.abs(along) < 1.1 && Math.abs(z - ext.z) < 1.2;
    }
    // you, coming close: the door slides for anyone in front of it (OEDoors), and its chime once you go in
    let doorBy = false;
    function night(k) {
      if (!ext) return;
      ext.glassM.emissiveIntensity = 0.75 + k * 0.85; ext.fasc.material[4].emissiveIntensity = 0.55 + k * 0.85; ext.pool.material.opacity = Math.max(0, k - 0.2) * 0.55; // (a shop's front at night is the brightest thing on its street, as the photographs have it)
    }

    // ---------------------------------------------------------------- the counter (a scene of its own)
    // the room: x across the counter, -z away from you; the counter's front at z = -1.2, its top 0.95 m; the clerk at z = -1.9
    function makeRoom() {
      const s = new THREE.Scene(); s.background = new THREE.Color(0xeef1f4);
      s.add(new THREE.HemisphereLight(0xffffff, 0xb9bec6, 1.35));
      const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(0.5, 3, 1.5); s.add(key);
      const warm = new THREE.PointLight(0xffd59a, 1.6, 3, 2); warm.position.set(-1.35, 1.25, -1.35); s.add(warm); // (the hot case's lamps)
      const cam = new THREE.PerspectiveCamera(50, 1, 0.03, 40);
      // the floor: large pale vinyl tiles in a grid, one tone, their joints the only line
      const tiles = tex(256, 256, (c, w, h) => { c.fillStyle = '#e4e6e8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,128,136,0.35)'; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2); }, [12, 10]);
      const floor = mesh(new THREE.PlaneGeometry(9, 7.5), std(0xffffff, 0.35, 0, { map: tiles }), 0, 0, -1.8, s); floor.rotation.x = -Math.PI / 2;
      const ceil = mesh(new THREE.PlaneGeometry(9, 7.5), std(0xf6f7f8, 0.9), 0, 2.7, -1.8, s); ceil.rotation.x = Math.PI / 2;
      for (let i = 0; i < 3; i++) for (const z of [-0.4, -2.4]) mesh(box(2.2, 0.03, 0.18), glow(0xffffff, 1.4), -2.6 + i * 2.6, 2.68, z, s);
      const wallM = std(0xf4f2ee, 0.85);
      mesh(new THREE.PlaneGeometry(9, 2.7), wallM, 0, 1.35, -3.3, s);
      const wl = mesh(new THREE.PlaneGeometry(7.5, 2.7), wallM, -4.5, 1.35, -1.8, s); wl.rotation.y = Math.PI / 2;
      const wr = mesh(new THREE.PlaneGeometry(7.5, 2.7), wallM, 4.5, 1.35, -1.8, s); wr.rotation.y = -Math.PI / 2;
      // the stripe of the shop's colours along the walls at the ceiling
      mesh(box(9, 0.12, 0.02), glow(AMBER, 0.8), 0, 2.48, -3.28, s);
      mesh(box(9, 0.05, 0.02), std(CHAR, 0.5), 0, 2.38, -3.28, s);
      // the back wall behind the clerk: numbered shelves of small boxes (what is asked for by number at the counter),
      // the door to the back, the sign of thanks
      const shelfT = tex(512, 256, (c, w, h) => {
        c.fillStyle = '#dcdfe3'; c.fillRect(0, 0, w, h);
        // (rows of small packs on white shelves, a number under each: what is asked for by number)
        const cols = ['#e9e5dc', '#d4dbe2', '#e2d6d0', '#dce2d6', '#e6e4ea', '#ddd6ca'];
        for (let r = 0; r < 6; r++) { c.fillStyle = '#c4c8cd'; c.fillRect(0, 38 + r * 42, w, 3); for (let k = 0; k < 24; k++) { c.fillStyle = cols[(r * 7 + k * 3) % cols.length]; c.fillRect(4 + k * 21, 10 + r * 42, 17, 26); c.fillStyle = '#5a5f66'; c.font = `500 7px ${LAT}`; c.fillText(String(r * 24 + k + 1), 6 + k * 21, 40 + r * 42 - 1); } }
      });
      mesh(box(2.8, 1.15, 0.22), std(0xffffff, 0.6, 0, { map: shelfT }), 0.0, 1.75, -3.16, s);
      mesh(box(0.95, 2.1, 0.06), std(0xc9ccd1, 0.5, 0.3), 2.6, 1.05, -3.26, s);
      const thanks = tex(512, 96, (c, w, h) => { c.fillStyle = '#22252b'; c.fillRect(0, 0, w, h); c.fillStyle = '#f3ede1'; c.font = `700 40px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('いらっしゃいませ', w / 2, h / 2); });
      mesh(new THREE.PlaneGeometry(1.6, 0.3), new THREE.MeshStandardMaterial({ map: thanks, emissiveMap: thanks, emissive: 0xffffff, emissiveIntensity: 0.5 }), 0.3, 2.5, -3.25, s);
      // the counter: its top, its front in the shop's charcoal with the amber line
      const top = std(0xe9e4da, 0.35), front = std(CHAR, 0.5, 0.1);
      mesh(box(4.2, 0.05, 0.62), top, 0, 0.95, -1.5, s);
      mesh(box(4.2, 0.92, 0.04), front, 0, 0.46, -1.2, s);
      mesh(box(4.2, 0.03, 0.01), glow(AMBER, 0.6), 0, 0.82, -1.175, s);
      // the till: the screen toward the clerk, the customer's display toward you, the reader on its own little stand, the tray
      const till = new THREE.Group(); till.position.set(0.85, 0.975, -1.55); s.add(till);
      mesh(box(0.38, 0.1, 0.32), std(0x2b2e34, 0.4, 0.3), 0, 0.05, 0, till);
      const scr = mesh(box(0.36, 0.26, 0.03), std(0x1b1d21, 0.4, 0.3), 0, 0.28, -0.1, till); scr.rotation.x = 0.25;
      const disp = makeDisplay(); const dm = mesh(new THREE.PlaneGeometry(0.24, 0.09), disp.mat, 0, 0.2, 0.17, till); dm.rotation.x = -0.25;
      mesh(box(0.05, 0.16, 0.05), std(0x2b2e34, 0.4, 0.3), 0.06, 0.12, 0.15, till);
      const reader = mesh(box(0.13, 0.03, 0.1), std(0x18324f, 0.3, 0.2, { emissive: 0x6cc4ff, emissiveIntensity: 0.4 }), -0.32, 0.03, 0.12, till);
      mesh(box(0.2, 0.015, 0.14), std(0x2f6fb5, 0.5), 0.3, 0.008, 0.1, till); // (the change tray)
      // the hot case on the counter's left: lit glass, a few fried things on its racks
      const hot = new THREE.Group(); hot.position.set(-1.35, 0.975, -1.5); s.add(hot);
      mesh(box(0.7, 0.05, 0.45), std(0x2b2e34, 0.4, 0.4), 0, 0.025, 0, hot);
      mesh(box(0.7, 0.42, 0.45), new THREE.MeshStandardMaterial({ color: 0xfff4e6, roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false }), 0, 0.26, 0, hot);
      mesh(box(0.7, 0.04, 0.45), glow(0xffd9a0, 1.2), 0, 0.49, 0, hot);
      for (const y of [0.1, 0.28]) { mesh(box(0.64, 0.01, 0.38), std(0xb8bcc2, 0.3, 0.8), 0, y, 0, hot); for (let k = 0; k < 5; k++) { const f = mesh(new THREE.SphereGeometry(0.045, 12, 8), std(0xc88a3e, 0.8), -0.24 + k * 0.12, y + 0.04, (k % 2) * 0.08 - 0.04, hot); f.scale.set(1.1, 0.7, 0.9); } }
      // the coffee machine at the counter's right end, its cups, its lit buttons
      const cof = new THREE.Group(); cof.position.set(1.55, 0.975, -1.5); s.add(cof);
      mesh(box(0.42, 0.68, 0.45), std(0x1a1b1e, 0.35, 0.3), 0, 0.34, 0, cof);
      mesh(box(0.3, 0.2, 0.02), glow(0xfff0d8, 0.5), 0, 0.5, 0.23, cof);
      mesh(box(0.22, 0.22, 0.12), std(0x0b0c0e, 0.9), 0, 0.14, 0.2, cof);
      const cup = new THREE.Group(); cup.position.set(0, 0.05, 0.2); cof.add(cup); cup.visible = false;
      mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.09, 18, 1, true), std(0xf5f2ec, 0.6, 0, { side: THREE.DoubleSide }), 0, 0.045, 0, cup);
      mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.006, 18), std(0xf5f2ec, 0.6), 0, 0.091, 0, cup);
      for (let k = 0; k < 4; k++) mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.09, 14), std(0xf5f2ec, 0.6), -0.45, 0.05 + k * 0.012, 0.1, cof);
      // the chilled shelf at your left: the rice balls in their triangles of film, the nori showing
      const chill = new THREE.Group(); chill.position.set(-3.6, 0, -1.6); chill.rotation.y = Math.PI / 2; s.add(chill);
      mesh(box(2.2, 1.9, 0.6), std(0xdadde1, 0.4, 0.2), 0, 0.95, -0.3, chill);
      mesh(box(2.2, 0.1, 0.02), glow(0xffffff, 1.0), 0, 1.82, 0.02, chill);
      const ongT = tex(128, 128, (c, w, h) => { c.fillStyle = '#f7f4ec'; c.beginPath(); c.moveTo(w / 2, 6); c.lineTo(w - 6, h - 6); c.lineTo(6, h - 6); c.fill(); c.fillStyle = '#1b2a1f'; c.fillRect(w * 0.3, h * 0.55, w * 0.4, h * 0.4); c.fillStyle = '#d65a3a'; c.fillRect(w * 0.42, h * 0.62, w * 0.16, 8); });
      const ongM = new THREE.MeshStandardMaterial({ map: ongT, transparent: true, roughness: 0.4 });
      for (const y of [0.55, 0.95, 1.35]) { mesh(box(2.1, 0.02, 0.5), std(0xf0f1f3, 0.3), 0, y, -0.25, chill); for (let k = 0; k < 14; k++) { const q = mesh(new THREE.PlaneGeometry(0.11, 0.11), ongM, -0.95 + k * 0.146, y + 0.07, -0.02, chill); q.rotation.x = -0.25; } }
      // the umbrellas by the door at your right: clear vinyl, furled, in their stand
      const umb = new THREE.Group(); umb.position.set(3.4, 0, -0.6); s.add(umb);
      mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 20, 1, true), std(0x9aa0a8, 0.4, 0.6, { side: THREE.DoubleSide }), 0, 0.25, 0, umb);
      const vinyl = new THREE.MeshStandardMaterial({ color: 0xeef4f6, roughness: 0.15, transparent: true, opacity: 0.55 });
      for (let k = 0; k < 7; k++) { const a = k * 0.9, r = 0.09; const u = mesh(new THREE.ConeGeometry(0.045, 0.62, 10), vinyl, Math.cos(a) * r, 0.62, Math.sin(a) * r, umb); u.rotation.set(Math.PI, 0, (k - 3) * 0.04); mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), std(0xf2f2f2, 0.5), Math.cos(a) * r, 0.98, Math.sin(a) * r, umb); }
      // the bank's machine by the door at your left
      const atm = new THREE.Group(); atm.position.set(-3.7, 0, 0.2); atm.rotation.y = Math.PI / 2; s.add(atm);
      mesh(box(0.7, 1.45, 0.55), std(0xd4d8dd, 0.35, 0.5), 0, 0.725, 0, atm);
      mesh(box(0.5, 0.32, 0.02), glow(0x6fa8e0, 0.8), 0, 1.15, 0.28, atm);
      const atmT = tex(256, 64, (c, w, h) => { c.fillStyle = '#16314f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `700 34px ${LAT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ATM', w / 2, h / 2); });
      mesh(new THREE.PlaneGeometry(0.6, 0.15), new THREE.MeshStandardMaterial({ map: atmT, emissiveMap: atmT, emissive: 0xffffff, emissiveIntensity: 0.6 }), 0, 1.6, 0.0, atm).position.y = 1.55;
      // a bag of what you bought, set on the counter by the clerk
      const bag = new THREE.Group(); bag.position.set(-0.15, 0.975, -1.35); bag.visible = false; s.add(bag);
      mesh(box(0.22, 0.26, 0.12), new THREE.MeshStandardMaterial({ color: 0xf8f8f6, roughness: 0.7, transparent: true, opacity: 0.92 }), 0, 0.13, 0, bag);
      return { s, cam, till, disp, reader, cup, bag, cof, umb };
    }
    // the till's customer display: the total in green on black, drawn again as it changes
    function makeDisplay() {
      const c = document.createElement('canvas'); c.width = 256; c.height = 96;
      const tx = new THREE.CanvasTexture(c); if ('colorSpace' in tx) tx.colorSpace = THREE.SRGBColorSpace; else tx.encoding = THREE.sRGBEncoding;
      const mat = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.9 });
      const show = (a, b) => { const g = c.getContext('2d'); g.fillStyle = '#071008'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#7dffa0'; g.font = `600 26px ${JP}`; g.textBaseline = 'middle'; g.fillText(a || '', 12, 28); g.textAlign = 'right'; g.font = `700 38px ${LAT}`; g.fillText(b || '', 244, 66); g.textAlign = 'left'; tx.needsUpdate = true; };
      show('いらっしゃいませ', '');
      return { mat, show };
    }
    // the clerk: one of the crowd's cast, in the shop's apron, behind the till
    function clerkMake() {
      if (clerk || clerkLoad || !room) return;
      if (!o.people) { clerkWhy = 'no people'; return; }
      clerkLoad = true;
      // (one of the cast the crowd has already brought in, a young woman or man with a Japanese face (the f0nn and m0nn
      // heads), so that nothing more is fetched for her; else one asked for)
      const have = o.people.loaded ? o.people.loaded() : [];
      const pick = have.find(c => /^R_Female_Adult_\d+_f01[136]$/.test(c)) || have.find(c => /^R_(Female|Male)_Adult_\d+_(f|m)0\d\d$/.test(c)) || 'R_Female_Adult_12_f013';
      const look = { character: pick, acc: ['apron'], apron: '#e39a3b' };
      clerkWhy = `asked ${pick}`;
      Promise.race([Promise.resolve(o.people.need(look.character)), new Promise((_, no) => setTimeout(() => no(new Error('the cast did not come in 20 s')), 20000))]).then(() => {
        clerkLoad = false; if (!room) return;
        const rig = o.people.make(look); if (!rig || !rig.root) { clerkWhy = 'no rig'; return; }
        clerkWhy = rig.pending ? 'pending' : 'made';
        rig.root.position.set(0.05, 0, -2.0); rig.root.rotation.y = 0; rig.noWave = true;
        rig.root.traverse(m => { if (m.isMesh) m.frustumCulled = false; });
        room.s.add(rig.root); clerk = rig;
      }).catch(e => { clerkLoad = false; clerkWhy = String(e); console.warn('The clerk could not come:', e); });
    }

    // ---------------------------------------------------------------- in and out
    function enter() {
      if (on) return;
      on = { phase: 'enter', t: 0, spot: 'counter', cam: null, buy: null, said: 0, bought: [] };
      o.ui.mode(true);
      if (A.toy) A.toy('door');
      o.ui.fade(true); o.ui.head(tr('konbini.name'), ''); o.ui.say(''); o.ui.buttons([]);
    }
    const SPOTS = {
      counter: { eye: [0.25, 1.6, 0.45], look: [0.3, 1.22, -2.0] },
      coffee: { eye: [1.35, 1.45, -0.55], look: [1.55, 1.2, -1.5] },
      chill: { eye: [-2.4, 1.5, -1.0], look: [-3.6, 1.0, -1.6] },
      umb: { eye: [2.4, 1.5, 0.2], look: [3.4, 0.7, -0.6] },
      atm: { eye: [-2.7, 1.5, 0.6], look: [-3.7, 1.1, 0.2] },
    };
    function inside() {
      if (!room) room = makeRoom();
      clerkMake();
      on.phase = 'room'; on.t = 0; on.cam = { pos: new THREE.Vector3(...SPOTS.counter.eye), look: new THREE.Vector3(...SPOTS.counter.look) };
      o.ui.fade(false);
      const p = P(); if (p) p.show();
      counter(true);
    }
    function counter(first) {
      on.spot = 'counter'; on.buy = null;
      room.disp.show('いらっしゃいませ', '');
      o.ui.head(tr('konbini.name'), tr('konbini.open'));
      o.ui.say(first ? tr('konbini.say.hello') : tr('konbini.say.else'));
      if (first) talk(1.6);
      const cold = !(o.month && (o.month() >= 6 && o.month() <= 9));
      o.ui.buttons(GOODS.map((g, i) => ({ label: `${tr(`dyn.konbini.goods.${g.id === 'coffee' && !cold ? 'iced' : g.id}`)} <span class="num">${yen(g.price)}</span>`, key: String(i + 1), act: () => buy(g) }))
        .concat([{ label: tr('konbini.btn.atm'), key: 'B', act: () => atm() }, { label: tr('konbini.btn.out'), key: 'Esc', act: leave }]));
    }
    function talk(secs) { if (on) on.talkT = secs; }
    function buy(g) {
      if (!on || on.phase !== 'room' || on.spot !== 'counter' || on.buy) return;
      on.buy = { g, phase: 'scan', t: 0 };
      if (A.toy) A.toy('scan');
      room.disp.show(TILL[g.id] || '', yen(g.price)); // (the till's own words: the shop's, in Japanese, as its screen is)
      talk(1.2);
      o.ui.say(tr('konbini.say.total', { what: tr(`dyn.konbini.goods.${g.id}`), price: yen(g.price) }));
      o.ui.buttons([
        { label: tr('konbini.btn.card', { price: yen(g.price) }), key: 'E', primary: true, act: () => pay('card') },
        { label: tr('konbini.btn.cash'), key: 'C', act: () => pay('cash') },
        { label: tr('konbini.btn.no'), key: 'Esc', act: () => { on.buy = null; counter(false); } },
      ]);
    }
    function pay(by) {
      const b = on && on.buy; if (!b || b.phase !== 'scan') return;
      const p = P(), r = p ? p.spend(b.g.price, `konbini:${b.g.id}`, { by }) : { ok: true, by };
      if (!r.ok) { if (A.toy) A.toy(by === 'card' ? 'tapno' : 'beep', 0.7); o.ui.say(tr(by === 'card' ? 'konbini.say.short_card' : 'konbini.say.short_cash', { price: yen(b.g.price) })); return; }
      if (A.toy) { if (by === 'card') A.toy('tap'); else A.toy('cash'); setTimeout(() => A.toy && A.toy('till'), 500); }
      b.phase = 'paid'; b.t = 0; on.bought.push(b.g.id);
      room.disp.show('ありがとうございました', yen(b.g.price));
      talk(1.4);
      o.ui.buttons([]);
      if (b.g.gives === 'cup') { o.ui.say(tr('konbini.say.cup')); setTimeout(() => { if (on && on.buy === b) coffee(b); }, 1100); return; }
      room.bag.visible = true;
      if (b.g.gives === 'umbrella') {
        const W_ = o.wardrobe && o.wardrobe(), sx = o.sex ? o.sex() : 'W';
        const had = W_ && W_.umbrella(sx);
        if (W_) W_.set(sx, 'umb', 'clear');
        o.ui.say(tr(had ? 'konbini.say.umbrella_had' : 'konbini.say.umbrella'));
      } else o.ui.say(tr('konbini.say.thanks'));
      setTimeout(() => { if (on && on.buy === b) { room.bag.visible = false; counter(false); } }, 2600);
    }
    // the coffee: the cup set in the machine yourself, the button pressed, the brew's 40 seconds (shown in eight)
    function coffee(b) {
      on.spot = 'coffee'; b.phase = 'brew'; b.t = 0;
      room.cup.visible = true;
      o.ui.head(tr('konbini.coffee'), '');
      o.ui.say(tr('konbini.say.brew_ready'));
      o.ui.buttons([{ label: tr('konbini.btn.brew'), key: 'E', primary: true, act: () => { if (b.phase === 'brew' && !b.going) { b.going = true; b.t = 0; if (A.toy) A.toy('vend', 0.8); o.ui.buttons([]); o.ui.say(tr('konbini.say.brewing')); } } }]);
    }
    function atm() {
      if (!on || on.spot !== 'counter') return;
      on.spot = 'atm';
      const today = new Date().toISOString().slice(0, 10);
      let last = null; try { last = localStorage.getItem(ATM.key); } catch (e) { /* storage blocked */ }
      o.ui.head(tr('konbini.atm'), '');
      if (last === today) { o.ui.say(tr('konbini.say.atm_done')); o.ui.buttons([{ label: tr('konbini.btn.back'), key: 'Esc', act: () => counter(false) }]); return; }
      o.ui.say(tr('konbini.say.atm', { yen: yen(ATM.give) }));
      o.ui.buttons([{ label: tr('konbini.btn.withdraw', { yen: yen(ATM.give) }), key: 'E', primary: true, act: () => {
        const p = P(); if (p) p.earn(ATM.give, 'atm', 'cash');
        try { localStorage.setItem(ATM.key, today); } catch (e) { /* storage blocked */ }
        if (A.toy) A.toy('change', 0.8);
        o.ui.say(tr('konbini.say.atm_given', { yen: yen(ATM.give) }));
        o.ui.buttons([{ label: tr('konbini.btn.back'), key: 'Esc', act: () => counter(false) }]);
      } }, { label: tr('konbini.btn.back'), key: 'Esc', act: () => counter(false) }]);
    }
    function leave() {
      if (!on) return;
      on.phase = 'leave'; on.t = 0; o.ui.fade(true); o.ui.buttons([]); o.ui.say('');
      if (A.toy) A.toy('door');
    }
    function out() {
      const got = on ? on.bought : [];
      on = null; o.ui.fade(false); o.ui.mode(false);
      { const p = P(); if (p) setTimeout(() => p.hide(), 1500); }
      if (o.done) o.done();
      // what was bought, had outside: the coffee drunk where you stand, a rice ball eaten on the step
      if (got.includes('coffee') && o.drink) o.drink(36, 'cup');
      if (got.some(g => /^onigiri/.test(g)) && o.toast) o.toast(tr('konbini.toast.onigiri'));
    }

    // ---------------------------------------------------------------- each frame
    function update(dt, k) {
      night(k);
      if (doors) { const rx = player.x - (ext ? ext.at[0] : 0), ry = player.y - (ext ? ext.at[1] : 0), by = !!ext && Math.hypot(rx, ry) < 2.4 && player.mode === 'foot'; doors.update(dt, (on && on.phase === 'enter') || by ? [{ x: 0, y: 0, z: 0, speed: 0 }] : []); if (by && !doorBy && A.toy) A.toy('door'); doorBy = by; }
      if (!on) return;
      on.t += dt;
      if (on.phase === 'enter' && on.t > 0.55) inside();
      if (on.phase === 'leave' && on.t > 0.5) { out(); return; }
      if (!room || on.phase !== 'room') return;
      // the clerk: the idle of someone at a till, a few words as they scan and thank you
      if (clerk) { on.talkT = Math.max(0, (on.talkT || 0) - dt); clerk.animate(dt, 0, on.talkT > 0 ? 'talk' : 'ground', on.t); }
      const b = on.buy;
      if (b && b.phase === 'brew' && b.going) {
        b.t += dt;
        if (b.t > 6) { b.phase = 'done'; room.cup.visible = false; o.ui.say(tr('konbini.say.brewed')); o.ui.buttons([{ label: tr('konbini.btn.out'), key: 'Esc', primary: true, act: leave }, { label: tr('konbini.btn.more'), key: 'E', act: () => counter(false) }]); }
      }
      const S = SPOTS[on.spot] || SPOTS.counter;
      const kk = Math.min(1, dt * 3.2);
      on.cam.pos.lerp(new THREE.Vector3(...S.eye), kk); on.cam.look.lerp(new THREE.Vector3(...S.look), kk);
    }
    function overlay(renderer, cam) {
      if (!on || !room || on.phase !== 'room') return;
      const C = room.cam; C.fov = cam.aspect < 1 ? 68 : 50; C.aspect = cam.aspect; C.updateProjectionMatrix();
      const pos = on.cam.pos.clone(); if (cam.aspect < 1) pos.z += 0.35; // (a phone held upright: a step back, the till and the clerk in its narrow frame)
      C.position.copy(pos); C.lookAt(on.cam.look);
      const tm = renderer.toneMapping, ex = renderer.toneMappingExposure;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
      renderer.setRenderTarget(null); renderer.clear(); renderer.render(room.s, C);
      renderer.toneMapping = tm; renderer.toneMappingExposure = ex;
    }
    function key(code, down) {
      if (down) keys.add(code); else keys.delete(code);
      if (!on || !down || on.phase !== 'room') return true;
      const n = /^Digit(\d)$/.exec(code);
      if (on.spot === 'counter' && !on.buy && n && GOODS[+n[1] - 1]) { buy(GOODS[+n[1] - 1]); return true; }
      if (on.spot === 'counter' && !on.buy && code === 'KeyB') { atm(); return true; }
      const b = on.buy;
      if (b && b.phase === 'scan' && (code === 'KeyE' || code === 'Enter')) { pay('card'); return true; }
      if (b && b.phase === 'scan' && code === 'KeyC') { pay('cash'); return true; }
      if (code === 'Escape' || code === 'KeyE' || code === 'Enter') { const btn = [...document.querySelectorAll('#gp-acts .btn')].find(e => e.innerHTML.includes(`<kbd>${code === 'Escape' ? 'Esc' : 'E'}</kbd>`)); if (btn) btn.click(); return true; }
      return true;
    }
    function letGo() {
      if (room) { room.s.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); room = null; }
      clerk = null; ext = null; doors = null; on = null;
    }
    return {
      exterior, near, enter, leave, update, overlay, key, letGo, buy: i => buy(GOODS[i]), pay, atm,
      get on() { return !!on; }, get covers() { return !!on && on.phase === 'room'; }, get spot() { return on ? on.spot : null; }, get buying() { return on && on.buy ? on.buy.phase : null; },
      get ext() { return ext; }, get clerk() { return clerk; }, get clerkWhy() { return clerkWhy; }, street: () => (ext ? { at: ext.at, n: ext.n, z: ext.z } : null),
    };
  }
  return { create, GOODS };
})();
