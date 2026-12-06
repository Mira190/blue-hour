// A ramen counter on a side street off Center Gai, on the walk (docs/PASTIMES.md): a narrow shop with its noren out,
// a ticket machine inside the door, seven stools at a wooden counter, the cook's back over his pots. You buy a ticket,
// sit, hand it over, and the bowl comes; a few close shots of eating it, the steam, the cook, the rain on the window if
// it rains, and perhaps a word from the person on the next stool.
//
//   - The shop is a scene of this module's, as the game centre's room is (arcade.js): the street fades and the counter
//     is drawn in its place (`covers`), with its own lights; the city is not drawn under it.
//   - The bowl is the hero of it and modelled to be seen from a hand's length (bowl()): a lathed bowl in a white glaze
//     with the red meander band at its rim, a soy broth with its fat in rounds on the surface and a slow ripple, a
//     tangle of noodles under it, two slices of rolled pork, half a marinated egg with its yolk soft, nori, bamboo
//     shoots, a slice of fish cake, spring onion. Its steam is a few dozen soft sprites that rise, spread and fade.
//   - The cook and the neighbour are of the city's own people (game.js: a figure of the crowd's cast, the person() hook),
//     the neighbour seated as the walk's seated people are (people.js rig.seatH).
//   - It costs what a bowl costs: from the walk's purse where it keeps one (purse().spend), else it is on the house.
//
//   create({ W, player, A, stage, touch, purse, person(sex, k), ui: { say, buttons, head, fade, mode }, done(), rain() })
'use strict';
window.OERamen = (function () {
  const MENU = [ // what the machine sells (yen): the plain bowl, with an egg, with more pork
    { id: 'shoyu', yen: 850, egg: false, pork: 2 },
    { id: 'tamago', yen: 1000, egg: true, pork: 2 },
    { id: 'chashu', yen: 1200, egg: true, pork: 5 },
  ];
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const tex = (w, h, fn, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  };
  const dataTex = (w, h, fn, rep) => { // (a texture of data: normals, read as they are, not as colour)
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  };
  const TEX = tex, DATATEX = dataTex; // (a bowl's pictures, made once a page and shared by every bowl: bowl() below)
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const std = (c, r = 0.6, m = 0, more) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, more || {}));
  const glow = (c, k = 1) => new THREE.MeshStandardMaterial({ color: 0x000000, emissive: c, emissiveIntensity: k });
  const JP = '"Hiragino Mincho ProN","Noto Serif JP","Yu Mincho","Noto Serif CJK JP",serif', JPS = '"Hiragino Sans","Noto Sans JP","Yu Gothic","Noto Sans CJK JP",sans-serif';
  const rnd = (s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; });

  // ------------------------------------------------------------------ the bowl, from a hand's length (metres; its foot at 0)
  // what it holds is set by the dish: an egg or not, two slices of pork or five
  function bowl(dish) {
    // (the closing rush puts a dozen bowls up in a minute and a half: their pictures and their noodles' strands are made
    // once and shared, keyed by what draws them)
    const SH = bowl.shared || (bowl.shared = {});
    const tex = (w, h, fn, rep) => { const k = `t${w}x${h}${fn}`; return SH[k] || (SH[k] = TEX(w, h, fn, rep)); };
    const dataTex = (w, h, fn, rep) => { const k = `d${w}x${h}${fn}`; return SH[k] || (SH[k] = DATATEX(w, h, fn, rep)); };
    const g = new THREE.Group(); g.name = 'ramen_bowl';
    const R = rnd(7);
    // the bowl: a profile turned (outer wall up from the foot ring, over the rim, back down inside), a white glaze, the
    // meander band in red round the outside of the rim and the inside of it
    const prof = [];
    const outer = [[0.042, 0], [0.046, 0.002], [0.046, 0.011], [0.05, 0.013], [0.07, 0.025], [0.088, 0.042], [0.101, 0.061], [0.109, 0.078], [0.112, 0.088], [0.113, 0.092]];
    const inner = [[0.107, 0.092], [0.105, 0.084], [0.098, 0.066], [0.084, 0.046], [0.064, 0.029], [0.04, 0.019], [0.015, 0.0165], [0.0001, 0.0162]];
    for (const [r, y] of outer) prof.push(new THREE.Vector2(r, y));
    prof.push(new THREE.Vector2(0.1105, 0.0935));
    for (const [r, y] of inner) prof.push(new THREE.Vector2(r, y));
    const band = tex(1024, 256, (c, w, h) => {
      c.fillStyle = '#f6f3ec'; c.fillRect(0, 0, w, h);
      // (v runs along the profile from the foot (0) to the middle of the inside (1); the rim is near v 0.52)
      const red = '#b3262a', ky = (v) => h * (1 - v);
      const meander = (v0, v1) => { // the 雷文: a square spiral repeated round the bowl, between two rules
        const y0 = ky(v1), y1 = ky(v0), H = y1 - y0, n = 28, cw = w / n;
        c.fillStyle = red; c.fillRect(0, y0, w, H * 0.12); c.fillRect(0, y1 - H * 0.12, w, H * 0.12);
        c.strokeStyle = red; c.lineWidth = Math.max(2, H * 0.08); c.lineCap = 'square';
        for (let i = 0; i < n; i++) {
          const x = i * cw + cw * 0.12, s = cw * 0.76, y = y0 + H * 0.22, sh = H * 0.56;
          c.beginPath(); c.moveTo(x, y + sh); c.lineTo(x, y); c.lineTo(x + s, y); c.lineTo(x + s, y + sh); c.lineTo(x + s * 0.25, y + sh); c.lineTo(x + s * 0.25, y + sh * 0.3); c.lineTo(x + s * 0.72, y + sh * 0.3); c.lineTo(x + s * 0.72, y + sh * 0.72); c.lineTo(x + s * 0.5, y + sh * 0.72); c.stroke();
        }
      };
      meander(0.38, 0.47); // outside, under the rim
      c.fillStyle = red; c.fillRect(0, ky(0.535), w, h * 0.012); // a red line just inside the rim
      c.fillStyle = 'rgba(40,30,20,0.18)'; c.fillRect(0, ky(0.04), w, h * 0.04); // the foot ring unglazed, a shade warmer
    });
    const lathe = new THREE.LatheGeometry(prof, 72);
    // (the lathe's v runs along the points: put it in the band's terms, by arc length along the profile)
    { const uv = lathe.attributes.uv, np = prof.length; let L = [0]; for (let i = 1; i < np; i++) L.push(L[i - 1] + prof[i].distanceTo(prof[i - 1])); const tot = L[np - 1];
      for (let i = 0; i < uv.count; i++) { const j = i % np; uv.setY(i, L[j] / tot); } uv.needsUpdate = true; }
    const glaze = new THREE.MeshPhysicalMaterial({ map: band, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
    const B = mesh(lathe, glaze, 0, 0, 0, g); B.name = 'bowl';
    // the broth: a disc a little under the rim, soy-dark and clear, its fat in rounds on top, a slow ripple in its normals
    const brothTop = 0.072, brothR = 0.1005;
    const brothC = tex(512, 512, (c, w, h) => {
      const gr = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, '#4a210b'); gr.addColorStop(0.7, '#5c2a0e'); gr.addColorStop(1, '#8a4d1e'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      const r = rnd(11);
      for (let i = 0; i < 160; i++) { // the fat: rounds of every size, gold, each with a brighter rim where it meets the broth
        const a = r() * Math.PI * 2, d = Math.sqrt(r()) * w * 0.46, x = w / 2 + Math.cos(a) * d, y = h / 2 + Math.sin(a) * d, rr = 1.5 + Math.pow(r(), 3) * 16;
        c.fillStyle = 'rgba(196,128,44,0.38)'; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill();
        c.strokeStyle = 'rgba(240,190,110,0.45)'; c.lineWidth = Math.max(0.8, rr * 0.18); c.beginPath(); c.arc(x, y, rr, 0, 7); c.stroke();
      }
    });
    const rippleN = dataTex(256, 256, (c, w, h) => { // a gentle ripple: rings and a long swell, as normals
      const img = c.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const u = x / w * Math.PI * 2, v = y / h * Math.PI * 2;
        const dx = 0.18 * Math.cos(u * 3 + Math.sin(v * 2)) + 0.08 * Math.cos(u * 7 + v), dy = 0.18 * Math.sin(v * 3 + Math.cos(u * 2)) + 0.08 * Math.sin(v * 5 - u);
        const n = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
        img.data[i] = 128 + 127 * dx / n; img.data[i + 1] = 128 + 127 * dy / n; img.data[i + 2] = 128 + 127 / n; img.data[i + 3] = 255;
      }
      c.putImageData(img, 0, 0);
    }, [2, 2]);
    const brothM = new THREE.MeshPhysicalMaterial({ map: brothC, normalMap: rippleN, normalScale: new THREE.Vector2(0.25, 0.25), roughness: 0.06, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.04, transparent: true, opacity: 0.72, depthWrite: false });
    const broth = mesh(new THREE.CircleGeometry(brothR, 64), brothM, 0, brothTop, 0, g); broth.rotation.x = -Math.PI / 2; broth.name = 'broth';
    // the noodles: thin wavy strands, a few dozen, lifting out of the broth where they lie folded over each other
    const noodleM = std(0xe2b85a, 0.38, 0, { emissive: 0x2a1a00, emissiveIntensity: 0.12 });
    const strands = [];
    for (let i = 0; i < (SH.noodles ? 0 : 46); i++) {
      const pts = [], a0 = R() * Math.PI * 2, r0 = 0.015 + R() * 0.07, len = 8 + Math.floor(R() * 6);
      for (let k = 0; k < len; k++) {
        const a = a0 + k * (0.32 + R() * 0.12), r = clamp(r0 + Math.sin(k * 1.3 + i) * 0.02, 0.006, 0.088);
        pts.push(new THREE.Vector3(Math.cos(a) * r, brothTop - 0.004 + Math.sin(k * 2.1 + i * 0.7) * 0.0045 + (k > 2 && k < 5 ? 0.003 : 0), Math.sin(a) * r));
      }
      strands.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), len * 6, 0.0021, 6, false));
    }
    const merge = THREE.BufferGeometryUtils && (THREE.BufferGeometryUtils.mergeGeometries || THREE.BufferGeometryUtils.mergeBufferGeometries);
    if (!SH.noodles) SH.noodles = merge ? [merge(strands)] : strands;
    const noodles = SH.noodles.map(s => mesh(s, noodleM, 0, 0, 0, g));
    noodles.forEach(n => { n.name = 'noodles'; });
    // the pork: rolled belly, sliced: a round of pink-brown meat with the fat in a spiral, its edge browned
    const porkT = tex(256, 256, (c, w, h) => {
      c.fillStyle = '#8a4a2c'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.49, 0, 7); c.fill();
      c.fillStyle = '#c98a6a'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.44, 0, 7); c.fill();
      c.strokeStyle = '#f0dcc6'; c.lineCap = 'round';
      for (let k = 0; k < 3.2; k += 0.02) { const r = 8 + k * 30, a = k * Math.PI * 2; c.lineWidth = 7 - k; c.beginPath(); c.arc(w / 2, h / 2, r, a, a + 0.14); c.stroke(); }
      c.strokeStyle = 'rgba(110,60,40,0.4)'; c.lineWidth = 1.4; for (let i = 0; i < 40; i++) { const a = i * 0.7, r = 20 + (i * 17) % 90; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); c.lineTo(w / 2 + Math.cos(a + 0.2) * (r + 8), h / 2 + Math.sin(a + 0.2) * (r + 8)); c.stroke(); } // (the grain of the meat)
    });
    const porkM = std(0xffffff, 0.48, 0, { map: porkT });
    const porkEdge = std(0x6e3a22, 0.6);
    const porks = [];
    for (let i = 0; i < dish.pork; i++) {
      const a = -0.6 + i * (dish.pork > 2 ? 0.42 : 0.7), r = 0.052;
      const p = mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.005, 40), [porkEdge, porkM, porkM], Math.cos(a) * r, brothTop + 0.003 + i * 0.0015, Math.sin(a) * r, g);
      p.scale.set(1, 1, 0.86); p.rotation.set(0.12 + i * 0.03, a * 0.4, -0.1 - i * 0.04); porks.push(p);
    }
    // half an egg, marinated: its white gone the colour of the tare outside, its yolk jammy in the cut
    if (dish.egg) {
      // (lying on its back in the broth, the cut face up and tipped a little toward you)
      const egg = new THREE.Group(); egg.position.set(-0.05, brothTop + 0.004, 0.03); egg.rotation.set(0.35, 0.5, 0.12); g.add(egg);
      const shell = mesh(new THREE.SphereGeometry(0.02, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0xc9955a, 0.35, 0, { side: THREE.DoubleSide }), 0, 0, 0, egg); shell.scale.set(1, 0.75, 1.35);
      const cut = tex(128, 128, (c, w, h) => { c.fillStyle = '#f7f1e2'; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill(); const y = c.createRadialGradient(64, 60, 2, 64, 64, 36); y.addColorStop(0, '#f58a10'); y.addColorStop(0.55, '#f6a12a'); y.addColorStop(0.85, '#f2b54a'); y.addColorStop(1, 'rgba(242,190,90,0)'); c.fillStyle = y; c.beginPath(); c.arc(64, 64, 38, 0, 7); c.fill(); c.strokeStyle = '#d9a466'; c.lineWidth = 3; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.stroke(); });
      const face = mesh(new THREE.CircleGeometry(0.02, 32), std(0xffffff, 0.25, 0, { map: cut }), 0, 0.0005, 0, egg); face.rotation.x = -Math.PI / 2; face.scale.set(1, 1.35, 1);
    }
    // nori: a sheet at the back of the bowl, standing against the rim, its fibres and its sheen
    const noriT = tex(128, 192, (c, w, h) => { c.fillStyle = '#16201a'; c.fillRect(0, 0, w, h); const r = rnd(3); for (let i = 0; i < 500; i++) { c.fillStyle = r() > 0.5 ? 'rgba(40,64,44,0.5)' : 'rgba(8,12,10,0.5)'; c.fillRect(r() * w, r() * h, 1 + r() * 4, 1); } });
    const noriG = new THREE.PlaneGeometry(0.06, 0.085, 4, 6);
    { const p = noriG.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 40) * 0.0015 + p.getX(i) * p.getX(i) * 2); noriG.computeVertexNormals(); }
    const nori = mesh(noriG, std(0xffffff, 0.35, 0.1, { map: noriT, side: THREE.DoubleSide }), 0.0, brothTop + 0.03, -0.084, g); nori.rotation.x = -0.32;
    // menma, a fan of five; a slice of naruto; spring onion scattered on one side
    const menmaM = std(0xb78a45, 0.45);
    for (let i = 0; i < 5; i++) { const m = mesh(box(0.034, 0.005, 0.008), menmaM, 0.05 + i * 0.003, brothTop + 0.004 + i * 0.0008, -0.03 + i * 0.009, g); m.rotation.set(0.05 * i, 0.4 + i * 0.05, 0.08); }
    const naruT = tex(128, 128, (c, w, h) => { c.fillStyle = '#fbf7f2'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#e2558b'; c.lineWidth = 7; c.beginPath(); for (let k = 0; k < 2.6; k += 0.02) { const r = 4 + k * 20, a = k * Math.PI * 2; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.stroke(); });
    const naruG = new THREE.CylinderGeometry(0.017, 0.017, 0.004, 24);
    { const p = naruG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z); if (r > 0.016) { const k = 1 + 0.07 * Math.abs(Math.sin(a * 12)); p.setX(i, x * k); p.setZ(i, z * k); } } naruG.computeVertexNormals(); }
    const naru = mesh(naruG, [std(0xfaf5ee, 0.4), std(0xffffff, 0.35, 0, { map: naruT }), std(0xffffff, 0.35, 0, { map: naruT })], 0.02, brothTop + 0.003, 0.05, g); naru.rotation.set(0.1, 0.4, 0.15);
    const negi = new THREE.InstancedMesh(new THREE.TorusGeometry(0.0034, 0.0011, 5, 10), std(0x7fbf4a, 0.45), 40);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < 40; i++) { const a = 1.9 + R() * 1.4, r = 0.02 + R() * 0.06; e.set(Math.PI / 2 + (R() - 0.5) * 0.8, R() * 3, 0); m4.compose(new THREE.Vector3(Math.cos(a) * r, brothTop + 0.003 + R() * 0.003, Math.sin(a) * r), q.setFromEuler(e), one); negi.setMatrixAt(i, m4); negi.setColorAt(i, new THREE.Color(i % 3 ? 0x86c650 : 0xe7f0c8)); }
    g.add(negi);
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    // the stages a bowl goes through behind the counter (the closing rush): empty, the tare in its foot, the broth, the
    // noodles folded in, the toppings laid on. A bowl served to a stool is made at its last stage
    const tare = mesh(new THREE.CircleGeometry(0.03, 24), std(0x2a1206, 0.15, 0, { clearcoat: 1 }), 0, 0.019, 0, g); tare.rotation.x = -Math.PI / 2; tare.visible = false;
    const tops = [];
    g.traverse(m => { if (m !== g && m.parent === g && m !== B && m !== broth && m !== tare && !noodles.includes(m)) tops.push(m); });
    const stage = n => { tare.visible = n === 1; broth.visible = n >= 2; for (const m of noodles) m.visible = n >= 3; for (const m of tops) m.visible = n >= 4; };
    // (the shared strands outlive any one bowl: what a bowl's leaving disposes is its own; ramen.js out())
    for (const m of noodles) m.userData.shared = true;
    return { g, broth, brothM, rippleN, noodles, porks, brothTop, tops, tare, stage };
  }

  // the steam: soft rounds that rise from a disc, spread and fade; a few dozen sprites, each its own life
  function steam(parent, n, r, rate = 1, scale = 1) {
    const st = tex(128, 128, (c, w, h) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.45, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    const ps = [];
    for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, opacity: 0, color: 0xfff6ec });
      const s = new THREE.Sprite(m); s.renderOrder = 5; parent.add(s);
      ps.push({ s, life: (i / n) * 3.2, a: Math.random() * 6.28, r: Math.sqrt(Math.random()) * r, w: (Math.random() - 0.5) * 1.6 });
    }
    return {
      ps, k: 1,
      tick(dt, t) {
        for (const p of ps) {
          p.life += dt * rate; if (p.life > 3.2) { p.life -= 3.2; p.a = Math.random() * 6.28; p.r = Math.sqrt(Math.random()) * r; }
          const k = p.life / 3.2, y = k * 0.26 * scale, curl = Math.sin(t * 0.9 + p.w * 3 + k * 4) * 0.02 * scale * k;
          p.s.position.set(Math.cos(p.a) * p.r + curl + p.w * k * 0.03 * scale, y, Math.sin(p.a) * p.r + Math.cos(t * 0.7 + p.w) * 0.012 * scale * k);
          const sz = (0.03 + k * 0.11) * scale; p.s.scale.set(sz, sz, sz);
          p.s.material.opacity = this.k * 0.32 * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (1 - k * 0.4);
        }
      },
    };
  }

  function create(o) {
    const { player, A } = o;
    let ext = null, room = null, on = null;
    const KEY = 'bh.ramen.v1';
    const book = (() => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* blocked */ } return Object.assign({ bowls: 0, last: null }, s || {}); })();
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) { /* kept for this page */ } };

    // ---------------------------------------------------------------- the shop's front (in the city's scene)
    function exterior(root, at, n, d, z, W) {
      const g = new THREE.Group(); g.name = 'ramen_front'; g.position.copy(W(at[0] + n[0] * 0.02, at[1] + n[1] * 0.02, z)); g.rotation.y = Math.atan2(n[0], -n[1]); root.add(g);
      const wood = std(0x5a3a22, 0.62), dark = std(0x1b1815, 0.7), steel = std(0x2a2c30, 0.4, 0.7);
      const DW = 1.5, DH = 1.95;
      // through the door's glass: the counter lit, misted a little by the steam inside
      const inside = tex(256, 256, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff0cf'); gr.addColorStop(0.55, '#f2c98a'); gr.addColorStop(1, '#7a5030'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = '#c69a62'; c.fillRect(0, h * 0.58, w, h * 0.08); c.fillStyle = '#6b4426'; c.fillRect(0, h * 0.66, w, h * 0.34); // the counter
        c.fillStyle = 'rgba(120,40,30,0.85)'; for (let i = 0; i < 4; i++) { c.fillRect(20 + i * 62, h * 0.72, 30, 10); c.fillRect(32 + i * 62, h * 0.74, 6, h * 0.26); } // the stools
        c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, 0, w, h); // (the mist on the glass)
      });
      const glassM = new THREE.MeshStandardMaterial({ map: inside, emissiveMap: inside, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.25 });
      // the door: two leaves of glass in wood, the left slid open behind the noren
      mesh(box(DW + 0.12, 0.08, 0.1), wood, 0, DH + 0.04, 0, g);
      for (const sx of [-1, 1]) mesh(box(0.06, DH, 0.1), wood, sx * (DW / 2 + 0.03), DH / 2, 0, g);
      const leaves = [];
      for (const sx of [-1, 1]) {
        const l = new THREE.Group(); l.position.set(sx * DW / 4, 0, sx > 0 ? -0.025 : -0.01); g.add(l);
        mesh(box(DW / 2, DH - 0.04, 0.012), glassM, 0, DH / 2, 0, l);
        for (const y of [0.03, DH / 2, DH - 0.05]) mesh(box(DW / 2, 0.04, 0.03), wood, 0, y, 0, l);
        for (const x of [-DW / 4 + 0.02, DW / 4 - 0.02]) mesh(box(0.035, DH - 0.04, 0.03), wood, x, DH / 2, 0, l);
        leaves.push(l);
      }
      // the noren: three panels of indigo cotton, the shop's word in white across them, hung from a pole over the door
      const norenT = tex(768, 384, (c, w, h) => {
        c.fillStyle = '#1d2a4a'; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,255,255,0.035)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1); // (the weave)
        c.fillStyle = '#f4efe2'; c.font = `700 150px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        ['中', '華', 'そ', 'ば'].forEach((k, i) => c.fillText(k, w * (0.14 + i * 0.24), h * 0.5));
        c.font = `500 30px ${JPS}`; c.fillText('ゆ  げ', w / 2, h * 0.88);
      });
      const noren = [];
      mesh(new THREE.CylinderGeometry(0.015, 0.015, DW + 0.3, 10), wood, 0, DH + 0.01, 0.12, g).rotation.z = Math.PI / 2;
      for (let i = 0; i < 3; i++) {
        const pw = (DW + 0.2) / 3 - 0.02, geo = new THREE.PlaneGeometry(pw, 0.62, 3, 6);
        const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k) * (pw / ((DW + 0.2) / 3))) / 3 + 0.005 * i);
        const p = new THREE.Group(); p.position.set(-(DW + 0.2) / 2 + (i + 0.5) * (DW + 0.2) / 3, DH, 0.12); g.add(p);
        const pm = mesh(geo, std(0xffffff, 0.92, 0, { map: norenT, side: THREE.DoubleSide }), 0, -0.31, 0, p);
        noren.push(p);
      }
      // the sign over it: a lit box, white on warm, the shop's name
      const signT = tex(1024, 192, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff6dc'); gr.addColorStop(1, '#f3dfb2'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = '#7a1c1c'; c.font = `800 110px ${JP}`; c.textBaseline = 'middle'; c.fillText('中華そば', 40, h / 2 + 6);
        c.fillStyle = '#2a2420'; c.font = `700 100px ${JP}`; c.fillText('ゆげ', 600, h / 2 + 6);
        c.font = `500 28px ${JPS}`; c.fillStyle = '#6a5a48'; c.textAlign = 'right'; c.fillText('食券制', w - 40, h / 2 - 30); c.fillText('深夜一時まで', w - 40, h / 2 + 22);
      });
      const signM = new THREE.MeshStandardMaterial({ map: signT, emissiveMap: signT, emissive: 0xffffff, emissiveIntensity: 0.8 });
      const sign = mesh(box(2.2, 0.42, 0.14), [dark, dark, dark, dark, signM, dark], 0.2, DH + 0.42, 0.07, g);
      // the menu in the window beside the door: the three bowls, photographed, and their prices
      const menuT = tex(384, 256, (c, w, h) => {
        c.fillStyle = '#f2ead8'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a1c1c'; c.fillRect(0, 0, w, 40); c.fillStyle = '#fff6dc'; c.font = `700 26px ${JPS}`; c.textAlign = 'center'; c.fillText('お品書き', w / 2, 28);
        [['中華そば', '850'], ['味玉中華そば', '1000'], ['チャーシュー麺', '1200']].forEach(([n, y], i) => {
          const x = 14 + i * 124; const b = c.createRadialGradient(x + 52, 110, 4, x + 52, 110, 46); b.addColorStop(0, '#9a5420'); b.addColorStop(0.7, '#6b3412'); b.addColorStop(0.72, '#f6f3ec'); b.addColorStop(1, '#d8d2c6'); c.fillStyle = b; c.beginPath(); c.arc(x + 52, 110, 48, 0, 7); c.fill();
          c.fillStyle = '#2a2420'; c.font = `600 17px ${JPS}`; c.fillText(n, x + 52, 186); c.fillStyle = '#7a1c1c'; c.font = `700 22px ${JPS}`; c.fillText(`¥${y}`, x + 52, 216);
        });
      });
      const menuM = new THREE.MeshStandardMaterial({ map: menuT, emissiveMap: menuT, emissive: 0xffffff, emissiveIntensity: 0.4, roughness: 0.6 });
      mesh(box(0.9, 0.6, 0.03), [wood, wood, wood, wood, menuM, wood], DW / 2 + 0.75, 1.25, 0.03, g);
      // a small lantern by the door, and the pool of the shop's light on the paving
      const lan = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd9a0, emissiveIntensity: 0.9, roughness: 0.8 }), -DW / 2 - 0.3, 2.05, 0.18, g);
      const pc = tex(128, 128, c => { const r = c.createRadialGradient(64, 20, 4, 64, 20, 110); r.addColorStop(0, 'rgba(255,214,160,0.9)'); r.addColorStop(1, 'rgba(255,214,160,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
      const pool = mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({ map: pc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), 0.2, 0.03, 1.0, g); pool.rotation.x = -Math.PI / 2; pool.renderOrder = 1;
      const steamOut = steam(new THREE.Group(), 0, 0); // (none outside: the door's glass is misted instead)
      ext = { g, at, n, d, z, glassM, signM, menuM, lan, pool, noren, leaves, steamOut };
      return g;
    }
    function near(x, y, z) {
      if (!ext || on) return false;
      const rx = x - ext.at[0], ry = y - ext.at[1], out = rx * ext.n[0] + ry * ext.n[1], along = rx * ext.d[0] + ry * ext.d[1];
      return out > 0 && out < 2 && Math.abs(along) < 1.1 && Math.abs(z - ext.z) < 1.2;
    }
    function night(k, t) {
      if (!ext) return;
      ext.glassM.emissiveIntensity = 0.35 + k * 0.55; ext.signM.emissiveIntensity = 0.45 + k * 0.85; ext.menuM.emissiveIntensity = 0.2 + k * 0.4; ext.lan.material.emissiveIntensity = 0.3 + k * 1.1; ext.pool.material.opacity = k * 0.4;
      ext.noren.forEach((p, i) => { p.rotation.x = 0.05 + Math.sin(t * 1.3 + i * 0.9) * 0.035 + Math.sin(t * 3.1 + i) * 0.01; }); // (the cloth stirred by the street's air)
    }

    // ---------------------------------------------------------------- the shop (a scene of its own; metres, y up)
    // 4.2 m along the counter (x), the door at z 0, the counter's front at z -1.25, the kitchen's back wall at z -3
    const SEAT = { x: 0.05, z: -0.85, h: 0.66 };  // your stool, the fourth of seven
    function makeRoom() {
      const s = new THREE.Scene(); s.background = new THREE.Color(0x0a0806);
      s.add(new THREE.HemisphereLight(0xffe6cc, 0x3a2418, 0.35));
      const envRT = window.OEKaraoke && OEKaraoke.env ? OEKaraoke.env(o.pmrem && o.pmrem(), [[0xffc98a, 2.4, [0, 1, 0.2]], [0xf1f4ff, 1.6, [0, 0.8, -1]], [0xb8c8ff, 0.6, [-1, 0.2, 0.3]], [0xffd9a0, 1.0, [1, 0.3, 0.6]]]) : null; // (the pendants, the hood's lamp, the window, the door: what the steel and the glaze mirror)
      if (envRT) s.environment = envRT.texture;
      const cam = new THREE.PerspectiveCamera(45, 1, 0.01, 30);
      // the walls: plaster, warm white, and in the kitchen white tile in courses, its grout the only change of tone
      const plaster = std(0xc9bba3, 0.9);
      const tile = tex(256, 256, (c, w, h) => { c.fillStyle = '#9c968a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 64) { c.fillStyle = '#d9d4c8'; c.fillRect(x + 1.5, y + 1.5, 61, 29); } }, [6, 3]);
      const tileM = new THREE.MeshStandardMaterial({ map: tile, roughness: 0.25 });
      const wall = (w, h, x, y, z, ry, m) => { const q = mesh(new THREE.PlaneGeometry(w, h), m, x, y, z, s); q.rotation.y = ry; return q; };
      wall(4.2, 2.6, 0, 1.3, -3.0, 0, tileM); wall(3.0, 2.6, -2.1, 1.3, -1.5, Math.PI / 2, plaster); wall(3.0, 2.6, 2.1, 1.3, -1.5, -Math.PI / 2, plaster); wall(4.2, 2.6, 0, 1.3, 0, Math.PI, plaster);
      // the floor: dark red quarry tiles in a grid, the ceiling a planked wood
      const quarry = tex(256, 256, (c, w, h) => { c.fillStyle = '#3a2620'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { c.fillStyle = '#6a3a2c'; c.fillRect(x + 2, y + 2, 60, 60); } }, [14, 10]);
      const floor = mesh(new THREE.PlaneGeometry(4.2, 3), new THREE.MeshStandardMaterial({ map: quarry, roughness: 0.55 }), 0, 0, -1.5, s); floor.rotation.x = -Math.PI / 2;
      const planks = tex(256, 256, (c, w, h) => { for (let x = 0; x < w; x += 32) { c.fillStyle = (x / 32) % 2 ? '#6d4a2e' : '#674528'; c.fillRect(x, 0, 32, h); c.fillStyle = '#3d2818'; c.fillRect(x, 0, 1.5, h); } }, [4, 3]);
      const ceil = mesh(new THREE.PlaneGeometry(4.2, 3), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.75 }), 0, 2.6, -1.5, s); ceil.rotation.x = Math.PI / 2;
      // the counter: a thick board of pale wood with its grain running its length, a raised shelf behind it where the
      // bowls are put up, the front panelled in the same wood darkened
      const grain = tex(1024, 128, (c, w, h) => {
        c.fillStyle = '#d9b68a'; c.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 2) { const k = Math.sin(y * 0.21) * 0.5 + Math.sin(y * 0.047 + 1) * 0.5; c.fillStyle = `rgba(${150 + k * 20},${100 + k * 14},${60},${0.18 + 0.1 * Math.abs(k)})`; c.fillRect(0, y, w, 1); }
        for (let i = 0; i < 6; i++) { const y0 = 10 + i * 20; c.strokeStyle = 'rgba(140,95,55,0.35)'; c.lineWidth = 1.2; c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y0 + Math.sin(x * 0.006 + i) * 6); c.stroke(); }
      }, [1, 1]);
      const boardM = new THREE.MeshPhysicalMaterial({ map: grain, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.3 });
      const frontM = std(0x4a2f1c, 0.65);
      mesh(box(3.9, 0.05, 0.42), boardM, -0.05, 0.98, -1.4, s);        // the counter's top, before you
      mesh(box(3.9, 0.95, 0.06), frontM, -0.05, 0.475, -1.2, s);        // its front, at your knees
      mesh(box(3.9, 1.06, 0.05), frontM, -0.05, 0.53, -1.6, s);         // its back, the kitchen's side: the knees of those at the counter are under it, not in the kitchen
      mesh(box(3.9, 0.03, 0.42), frontM, -0.05, 0.015, -1.4, s);
      mesh(box(3.9, 0.04, 0.24), boardM, -0.05, 1.18, -1.66, s);        // the shelf the bowls are put up on
      mesh(box(3.9, 0.2, 0.04), frontM, -0.05, 1.08, -1.6, s);
      // the stools: a red vinyl seat on a chrome post, seven of them
      const red = std(0x8a1e1e, 0.4), chrome = std(0xd0d4da, 0.2, 1);
      for (let i = 0; i < 7; i++) {
        const x = -1.6 + i * 0.55;
        mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 28), red, x, SEAT.h - 0.035, -0.85, s);
        mesh(new THREE.CylinderGeometry(0.025, 0.025, SEAT.h - 0.07, 12), chrome, x, (SEAT.h - 0.07) / 2, -0.85, s);
        mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.02, 24), chrome, x, 0.01, -0.85, s);
        mesh(new THREE.TorusGeometry(0.13, 0.008, 8, 24), chrome, x, 0.25, -0.85, s).rotation.x = Math.PI / 2;
      }
      // on the counter at each place: the chopsticks in a pot, the vinegar and the chilli oil, the pepper; a cup of water
      const pot = std(0x2a2420, 0.5);
      for (const x of [-0.9, 0.75]) {
        mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 18), pot, x, 1.065, -1.48, s);
        for (let k = 0; k < 9; k++) mesh(new THREE.CylinderGeometry(0.0025, 0.003, 0.2, 5), std(0xe8d4a8, 0.6), x + (k % 3 - 1) * 0.012, 1.13, -1.48 + (Math.floor(k / 3) - 1) * 0.012, s).rotation.z = (k - 4) * 0.02;
        for (const [dx, col, h] of [[0.08, 0x2a1408, 0.12], [0.12, 0x8a1a08, 0.1], [0.155, 0xe8e2d4, 0.09]]) { mesh(new THREE.CylinderGeometry(0.018, 0.02, h, 14), new THREE.MeshStandardMaterial({ color: col, roughness: 0.15, transparent: true, opacity: 0.85 }), x + dx, 1.005 + h / 2, -1.5, s); mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.02, 12), chrome, x + dx, 1.015 + h, -1.5, s); }
      }
      const cupM = new THREE.MeshPhysicalMaterial({ color: 0xdfe8ef, roughness: 0.05, transparent: true, opacity: 0.35, transmission: 0.6 });
      mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.09, 20, 1, true), cupM, SEAT.x + 0.2, 1.05, -1.33, s);
      // the kitchen: a steel bench, two stock pots on their rings, the noodle boiler with its baskets, the hood over them,
      // and the bowls stacked on the shelf
      const steelM = std(0xb8bcc2, 0.32, 0.9);
      mesh(box(3.9, 0.85, 0.7), steelM, -0.05, 0.425, -2.55, s);
      const pots = [];
      for (const [x, r, h] of [[-1.2, 0.24, 0.48], [-0.55, 0.2, 0.36], [0.55, 0.3, 0.22]]) {
        const pt = mesh(new THREE.CylinderGeometry(r, r * 0.97, h, 40, 1, true), std(0xb4b8be, 0.42, 0.6, { side: THREE.DoubleSide }), x, 0.88 + h / 2, -2.55, s);
        mesh(new THREE.TorusGeometry(r, 0.012, 8, 40), steelM, x, 0.88 + h, -2.55, s).rotation.x = Math.PI / 2;
        const top = mesh(new THREE.CircleGeometry(r - 0.01, 40), std(x > 0 ? 0xa9b6b8 : 0x8a5a2a, x > 0 ? 0.08 : 0.15, 0, { transparent: true, opacity: x > 0 ? 0.88 : 0.95 }), x, 0.88 + h - 0.05, -2.55, s); top.rotation.x = -Math.PI / 2;
        const sg = new THREE.Group(); sg.position.set(x, 0.88 + h - 0.04, -2.55); s.add(sg);
        pots.push(steam(sg, 16, r * 0.8, 0.8, 3.2));
      }
      for (let k = 0; k < 4; k++) { const b = mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 14, 1, true), std(0x9aa0a8, 0.5, 0.8, { side: THREE.DoubleSide }), 0.42 + (k % 2) * 0.16, 1.08, -2.47 - Math.floor(k / 2) * 0.16, s); mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.35, 6), steelM, 0.42 + (k % 2) * 0.16 + 0.07, 1.2, -2.47 - Math.floor(k / 2) * 0.16, s).rotation.z = 0.9; }
      mesh(box(3.6, 0.5, 0.8), steelM, -0.1, 2.3, -2.6, s);
      mesh(box(3.6, 0.04, 0.06), glow(0xf4f1ea, 1.6), -0.1, 2.04, -2.25, s); // the hood's lamp, a cool white over the work
      const kitchenL = new THREE.PointLight(0xf1f4ff, 1.8, 3.5, 1.8); kitchenL.position.set(-0.2, 1.95, -2.4); s.add(kitchenL);
      const shelf = new THREE.Group(); s.add(shelf); shelf.name = 'bowl_shelf';
      mesh(box(1.2, 0.03, 0.3), boardM, 1.4, 1.62, -2.85, shelf);
      for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) mesh(new THREE.CylinderGeometry(0.1, 0.05, 0.075, 24), std(0xf4f0e8, 0.25, 0, { clearcoat: 1 }), 0.95 + k * 0.28, 1.675 + j * 0.06, -2.85, shelf);
      // the pendants over the counter: three shades of warm paper, the light they give
      const shadeM = new THREE.MeshStandardMaterial({ color: 0xfff2dc, emissive: 0xffc98a, emissiveIntensity: 1.2, roughness: 0.9, side: THREE.DoubleSide });
      const pend = [];
      for (const x of [-1.2, 0.2, 1.4]) {
        mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.7, 6), std(0x111111), x, 2.25, -1.4, s);
        mesh(new THREE.SphereGeometry(0.14, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), shadeM, x, 1.95, -1.4, s);
        const L = new THREE.PointLight(0xffc483, 3.2, 3.0, 1.8); L.position.set(x, 1.82, -1.4); s.add(L); pend.push(L);
      }
      // the window at the counter's end: the lane at night, a vending machine's glow across it; the evening's rain on the
      // pane when it rains, drops that sit and drops that run
      const lane = tex(512, 512, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d1426'); gr.addColorStop(0.7, '#1a1c2a'); gr.addColorStop(1, '#2a2530'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = '#14131a'; c.fillRect(0, 60, w, 300);
        for (let y = 80; y < 340; y += 50) for (let x = 20; x < w; x += 64) { if (((x * 3 + y) % 7) < 4) { c.fillStyle = (x + y) % 3 ? '#f0cf94' : '#d2e2ff'; c.fillRect(x, y, 38, 28); } }
        const vm = c.createLinearGradient(330, 300, 330, 470); vm.addColorStop(0, '#e8f6ff'); vm.addColorStop(1, '#9fd2ff'); c.fillStyle = vm; c.fillRect(320, 300, 110, 170); // the vending machine across the lane
        c.fillStyle = 'rgba(160,210,255,0.18)'; c.beginPath(); c.ellipse(375, 500, 150, 26, 0, 0, 7); c.fill();
        c.fillStyle = '#2a2a30'; c.fillRect(0, 470, w, 42); c.fillStyle = 'rgba(255,214,160,0.25)'; c.fillRect(0, 486, w, 3);
      });
      const winM = new THREE.MeshBasicMaterial({ map: lane, color: 0xb0b0b8 });
      const win = mesh(new THREE.PlaneGeometry(0.8, 1.0), winM, -2.088, 1.55, -0.85, s); win.rotation.y = Math.PI / 2;
      const drops = tex(256, 320, (c, w, h) => { const r = rnd(5); for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, rr = 1 + r() * 3; c.fillStyle = 'rgba(220,232,255,0.5)'; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(x - rr * 0.3, y - rr * 0.35, rr * 0.35, 0, 7); c.fill(); } }, [1, 1]);
      const runs = tex(256, 512, (c, w, h) => { const r = rnd(9); for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, l = 30 + r() * 120; const gr = c.createLinearGradient(x, y, x, y + l); gr.addColorStop(0, 'rgba(230,240,255,0)'); gr.addColorStop(1, 'rgba(230,240,255,0.55)'); c.strokeStyle = gr; c.lineWidth = 1.6 + r() * 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 6, y + l); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(x, y + l, 2.4, 0, 7); c.fill(); } }, [1, 1]);
      runs.wrapT = THREE.RepeatWrapping;
      const dropM = new THREE.MeshBasicMaterial({ map: drops, transparent: true, depthWrite: false, opacity: 0 }), runM = new THREE.MeshBasicMaterial({ map: runs, transparent: true, depthWrite: false, opacity: 0 });
      for (const [m, dx] of [[dropM, 0.004], [runM, 0.006]]) { const q = mesh(new THREE.PlaneGeometry(0.8, 1.0), m, -2.088 + dx, 1.55, -0.85, s); q.rotation.y = Math.PI / 2; }
      const frameM = std(0x3a2a1c, 0.6);
      for (const [h, d, y, z] of [[1.06, 0.04, 1.55, -0.85 - 0.42], [1.06, 0.04, 1.55, -0.85 + 0.42], [0.04, 0.88, 2.07, -0.85], [0.04, 0.88, 1.03, -0.85], [0.03, 0.8, 1.55, -0.85]]) mesh(box(0.05, h, d), frameM, -2.075, y, z, s);
      // the ticket machine inside the door: buttons of its dishes lit, the coin slot, the note's mouth, the ticket's tray
      const machT = tex(256, 512, (c, w, h) => {
        c.fillStyle = '#e9e6de'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b3f73'; c.fillRect(0, 0, w, 52); c.fillStyle = '#fff'; c.font = `700 30px ${JPS}`; c.textAlign = 'center'; c.fillText('食券', w / 2, 36);
        const names = ['中華そば', '味玉中華そば', 'チャーシュー麺', '味玉', 'ライス', '大盛'], yen = ['850', '1000', '1200', '150', '150', '100'];
        for (let i = 0; i < 6; i++) { const y = 70 + i * 56; c.fillStyle = i < 3 ? '#fff6d8' : '#f0f0ea'; c.fillRect(18, y, w - 36, 46); c.strokeStyle = '#9a968c'; c.strokeRect(18, y, w - 36, 46); c.fillStyle = '#2a2420'; c.font = `600 20px ${JPS}`; c.textAlign = 'left'; c.fillText(names[i], 28, y + 29); c.fillStyle = '#7a1c1c'; c.textAlign = 'right'; c.fillText(yen[i], w - 28, y + 29); }
        c.fillStyle = '#1b1b1f'; c.fillRect(60, 420, 60, 10); c.fillRect(140, 410, 80, 26); c.fillStyle = '#3a3a40'; c.fillRect(40, 460, w - 80, 34);
        c.fillStyle = '#41e07a'; c.font = `700 22px ${'monospace'}`; c.textAlign = 'center'; c.fillText('¥0', w / 2, 400);
      });
      const machM = new THREE.MeshStandardMaterial({ map: machT, emissiveMap: machT, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.35 });
      const mach = mesh(box(0.55, 1.5, 0.45), [std(0xdcd8cf, 0.4), std(0xdcd8cf, 0.4), std(0xdcd8cf, 0.4), std(0xdcd8cf, 0.4), machM, std(0xdcd8cf, 0.4)], 1.72, 0.75, -0.4, s);
      mach.rotation.y = -Math.PI / 2;
      const ticket = mesh(new THREE.PlaneGeometry(0.06, 0.035), std(0xfff8e6, 0.8, 0, { side: THREE.DoubleSide }), 1.49, 0.2, -0.4, s); ticket.visible = false;
      // the bowl's place: the shelf, then before you
      return { s, envRT, cam, pots, pend, kitchenL, dropM, runM, runs, mach, machM, ticket, bowl: null, bowlSteam: null, chef: null, nb: null, sticks: null };
    }
    // the cook and the neighbour: two of the city's people, made when the shop is (or a frame or two after, their bodies
    // loading); the cook stands at his pots with his back to you, a band round his head; the neighbour sits a stool
    // along, facing the counter as you do
    function people() {
      try { peopleNow(); } catch (e) { console.warn('ramen: the shop\'s people could not be made', e); room.chef = room.chef || false; room.nb = room.nb || false; }
    }
    function peopleNow() {
      if (!o.person) return;
      if (room.chef == null) {
        const r = o.person('m', 3, { acc: ['hachimaki', 'apron'], apron: '#1d2a4a' }); // (a white band round his head, a navy apron)
        if (r && !r.pending) {
          room.chef = r; room.s.add(r.root); r.root.position.set(-0.85, 0, -2.05); r.root.rotation.y = Math.PI;
        }
      }
      if (room.nb == null && on && on.who !== false) {
        const r = o.person(on.who === 'm' ? 'm' : 'f', 7 + book.bowls);
        if (r && !r.pending) {
          room.nb = r; room.s.add(r.root); r.root.position.set(SEAT.x - 0.55, 0, SEAT.z); r.root.rotation.y = Math.PI; // (the stool to your left, facing the counter)
          r.legRake = 0.15; r.seatH = SEAT.h;
        }
      }
    }

    // ---------------------------------------------------------------- in, the ticket, the stool, the bowl, out
    function enter() {
      if (on) return;
      on = { phase: 'enter', t: 0, cam: null, dish: null, bites: 0, said: false, who: Math.random() < 0.5 ? 'f' : 'm', beat: 0 };
      o.ui.mode(true); o.ui.fade(true);
      o.ui.head(OEI18n.t('ramen.name'), ''); o.ui.say(''); o.ui.buttons([]);
      if (A.toy) A.toy('flap');
    }
    function inside() {
      if (!room) room = makeRoom();
      on.phase = 'machine'; on.t = 0;
      people();
      const rain = o.rain ? o.rain() : 0;
      room.dropM.opacity = rain > 0.05 ? 0.85 : 0; room.runM.opacity = rain > 0.05 ? 0.7 : 0;
      o.ui.fade(false);
      o.ui.head(OEI18n.t('ramen.name'), OEI18n.t('ramen.machine'));
      o.ui.say(OEI18n.t('ramen.say.machine'));
      const list = MENU.map((m, i) => ({ label: `${OEI18n.t(`dyn.ramen.dish.${m.id}`)} · ¥${m.yen}`, key: String(i + 1), primary: i === 0, act: () => buy(i) }));
      if (rushOpen()) list.push({ label: OEI18n.t('ramen.btn.rush'), key: '4', act: rushStart });
      list.push({ label: OEI18n.t('ramen.btn.out'), key: 'Esc', act: leave });
      o.ui.buttons(list);
      if (rushOpen()) o.ui.say(OEI18n.t('ramen.say.machine_late'));
    }
    function buy(i) {
      if (!on || on.phase !== 'machine') return;
      const m = MENU[i], P = o.purse && o.purse();
      if (P && P.show) P.show({ which: 'cash' }); // (a ticket machine takes notes and coins, as the street's do: purse.js)
      const paid = P && P.spend ? P.spend(m.yen, 'ramen', { by: 'cash' }) : true;
      if (!(paid === true || (paid && paid.ok))) { o.ui.say(OEI18n.t('ramen.say.short', { price: `¥${m.yen}` })); return; }
      on.dish = m; on.phase = 'ticket'; on.t = 0;
      if (A.toy) { A.toy('coin'); setTimeout(() => A.toy && A.toy('coin', 1.04), 140); setTimeout(() => A.toy && A.toy('ticket'), 420); }
      room.ticket.visible = true;
      o.ui.say(OEI18n.t('ramen.say.ticket', { dish: OEI18n.t(`dyn.ramen.dish.${m.id}`) })); o.ui.buttons([]);
    }
    function sit() {
      on.phase = 'sit'; on.t = 0; room.ticket.visible = false;
      o.ui.head(OEI18n.t('ramen.name'), OEI18n.t(`dyn.ramen.dish.${on.dish.id}`));
      o.ui.say(on.free ? OEI18n.t('dyn.ramen.chef.makanai') : OEI18n.t('ramen.say.order', { dish: OEI18n.t(`dyn.ramen.dish.${on.dish.id}`) }));
      o.ui.buttons([]);
      // the bowl, made now (its geometry is a few dozen strands), up on the shelf until it is set down before you
      const b = bowl(on.dish); room.bowl = b; room.s.add(b.g);
      b.g.position.set(SEAT.x, 1.2, -1.66); b.g.visible = false;
      const sg = new THREE.Group(); b.g.add(sg); sg.position.y = b.brothTop; room.bowlSteam = steam(sg, 22, 0.08, 1, 1);
      // the chopsticks, and the noodles they will lift
      const sticks = new THREE.Group(); sticks.visible = false; room.s.add(sticks);
      const wood = std(0xe2c99a, 0.55);
      for (const dx of [-0.006, 0.006]) { const c = mesh(new THREE.CylinderGeometry(0.0022, 0.0035, 0.21, 8), wood, dx, 0.105, 0, sticks); c.rotation.z = dx * 3; }
      const lift = new THREE.Group(); sticks.add(lift);
      for (let i = 0; i < 9; i++) { const pts = []; for (let k = 0; k < 8; k++) pts.push(new THREE.Vector3((i - 4) * 0.0025 + Math.sin(k * 1.7 + i) * 0.004, -k * 0.016, Math.cos(k * 1.3 + i) * 0.004)); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0014, 5), std(0xe8c873, 0.4), 0, 0, 0, lift); }
      room.sticks = { g: sticks, lift };
    }
    function serve() {
      on.phase = 'served'; on.t = 0;
      const b = room.bowl; b.g.visible = true;
      if (A.toy) A.toy('bowl');
      o.ui.say(OEI18n.t('dyn.ramen.chef.served'));
      eatButtons();
    }
    function eatButtons() {
      o.ui.buttons([{ label: OEI18n.t(on.bites < 3 ? 'ramen.btn.eat' : 'ramen.btn.drink'), key: 'E', primary: true, act: eat }, { label: OEI18n.t('ramen.btn.done'), key: 'Esc', act: finish }]);
    }
    function eat() {
      if (!on || (on.phase !== 'served' && on.phase !== 'eat') || on.biting) return;
      on.phase = 'eat'; on.biting = true; on.bt = 0; on.bites++;
      if (A.toy) setTimeout(() => A.toy && A.toy('slurp'), 700);
      o.ui.say(''); o.ui.buttons([]);
    }
    function finish() {
      if (!on || on.phase === 'leave') return;
      if (on.dish && on.bites) { book.bowls++; book.last = new Date().toISOString().slice(0, 10); save(); }
      on.phase = 'thanks'; on.t = 0;
      o.ui.head(OEI18n.t('ramen.name'), OEI18n.t(`dyn.ramen.dish.${on.dish ? on.dish.id : 'shoyu'}`)); // (the cook speaks now, not the person beside you)
      o.ui.say(OEI18n.t('dyn.ramen.chef.thanks'));
      o.ui.buttons([{ label: OEI18n.t('ramen.btn.out'), key: 'E', primary: true, act: leave }]);
    }
    function leave() {
      if (!on) return;
      on.phase = 'leave'; on.t = 0; o.ui.fade(true); o.ui.buttons([]); o.ui.say('');
    }
    function out() {
      if (room && room.bowl) { room.s.remove(room.bowl.g); room.bowl.g.traverse(m => m.isMesh && !m.userData.shared && m.geometry.dispose()); room.bowl = null; }
      if (room && room.sticks) { room.s.remove(room.sticks.g); room.sticks = null; }
      on = null; o.ui.fade(false); o.ui.mode(false);
      if (o.done) o.done();
    }

    // ---------------------------------------------------------------- the closing rush
    // The last hour before the shop shuts (from half past nine until one), the master lets you help: tickets come off
    // the machine faster than one cook keeps up with, for a minute and a half. Each order is a chain at the bench: the
    // noodles into a basket in the boiler (they want five to ten seconds), a bowl with its tare, the broth over it, the
    // noodles lifted, drained and folded in, the toppings laid on and the bowl put up on the shelf for its stool. No
    // timer and no score: the line inside the door, the tickets waiting on the rail (a ticket left long curls), and the
    // master's nod or his glance say how it goes; a slow bowl or a soft one costs nothing. At the end he pays you for
    // the hour (purse.js earn) and puts a bowl in front of you, the staff's own.
    const RUSH = { len: 90, last: 115, cook: [5, 10], soft: 13, wage: 1000,
      at: [1, 7, 12, 17, 22, 27, 31, 35, 39, 43, 47, 50, 53, 56, 59, 62, 65, 68, 71, 74, 77, 80, 83, 86] }; // (seconds: when each ticket comes off the machine: closer and closer)
    const RUSH_ACTS = ['noodles', 'tare', 'broth', 'lift', 'serve'];
    const SLOT = [0.95, 1.2, 1.45, 1.7];                                         // the bench's places for bowls (x)
    const BASKET = [0.42, 0.55, 0.68];                                           // the boiler's three baskets (x)
    const rushOpen = () => { const c = o.clock ? o.clock() : null, m = c == null ? null : typeof c === 'number' ? c : c.min; if (m == null) return false; // (the walk's clock, as the shop's night shift reads it: game.js clock, .min in minutes)
      const h = ((m % 1440) + 1440) % 1440; return h >= 21 * 60 + 30 || h < 60; };
    function rushStart() {
      if (!on || on.phase !== 'machine') return;
      on.phase = 'rush'; on.t = 0;
      const R = on.rush = { t: 0, next: 0, orders: [], baskets: BASKET.map(x => ({ x, full: false, t: 0, up: 0 })), served: 0, nods: 0, glances: 0, maxQ: 0, said: 0, closing: false, wait: [] };
      // the rush's own things: a rail of tickets over the shelf, three baskets in the boiler, the people waiting at the door
      const g = R.g = new THREE.Group(); g.name = 'ramen_rush'; room.s.add(g);
      const steel = std(0xb8bcc2, 0.3, 0.9);
      mesh(box(1.6, 0.012, 0.02), steel, 0.95, 1.62, -1.72, g);
      R.ticketTex = MENU.map(m => tex(128, 160, (c, w, h) => {
        c.fillStyle = '#fbf6e8'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b3f73'; c.fillRect(0, 0, w, 26); c.fillStyle = '#fff'; c.font = `700 18px ${JPS}`; c.textAlign = 'center'; c.fillText('食券', w / 2, 19);
        c.fillStyle = '#2a2420'; c.font = `700 ${m.id === 'chashu' ? 21 : 24}px ${JPS}`; c.fillText({ shoyu: '中華そば', tamago: '味玉そば', chashu: 'チャーシュー' }[m.id], w / 2, 76);
        c.fillStyle = '#7a1c1c'; c.font = `700 26px ${JPS}`; c.fillText(`¥${m.yen}`, w / 2, 124);
      }));
      R.basketM = std(0xc4c8ce, 0.4, 0.55, { side: THREE.DoubleSide });
      for (const b of R.baskets) {
        b.g = new THREE.Group(); b.g.position.set(b.x, 1.24, -2.55); g.add(b.g);
        mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.13, 16, 1, true), R.basketM, 0, 0, 0, b.g);
        mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.34, 6), steel, 0.04, 0.13, 0.12, b.g).rotation.x = 0.95;
        const nd = new THREE.Group(); nd.visible = false; b.g.add(nd); b.nd = nd;
        for (let i = 0; i < 7; i++) { const pts = []; for (let k = 0; k < 7; k++) pts.push(new THREE.Vector3(Math.sin(k * 1.9 + i) * 0.03, -0.05 + k * 0.012, Math.cos(k * 1.4 + i * 2) * 0.03)); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.0021, 5), std(0xe2b85a, 0.4), 0, 0, 0, nd); }
        const sg = new THREE.Group(); sg.position.set(b.x, 1.12, -2.55); g.add(sg); b.steam = steam(sg, 8, 0.05, 1.2, 1.6); b.steam.k = 0.4;
      }
      // the people who came in before the noren is taken down: four of the city's own, at the door, then on a stool
      R.people = [0, 1, 2, 3].map(k => ({ k, rig: null, at: null, sit: -1, gone: 0 }));
      // (the stacked bowls' shelf stands where you stand to work, and the evening's neighbour has gone home)
      const sh = room.s.getObjectByName('bowl_shelf'); if (sh) sh.visible = false;
      if (room.nb) room.nb.root.visible = false;
      o.ui.head(OEI18n.t('ramen.name'), OEI18n.t('ramen.rush.head'));
      o.ui.say(OEI18n.t('dyn.ramen.chef.rush_start'));
      rushButtons();
      if (A.toy) A.toy('flap');
    }
    function rushButtons() {
      const touchKeys = o.touch;
      o.ui.buttons(RUSH_ACTS.map((a, i) => ({ label: OEI18n.t(`dyn.ramen.rush.${a}`), key: touchKeys ? null : String(i + 1), primary: false, act: () => rushAct(a) })));
    }
    // the order the bench is working on for each step: the oldest that wants it
    const waiting = R => R.orders.filter(q => !q.done);
    function rushAct(a) {
      const R = on && on.rush; if (!R || on.phase !== 'rush') return null;
      const W = waiting(R);
      let did = null;
      // (the noodles are the bench's, not a ticket's: a basket is filled while bowls will want it, and the one in longest goes
      // into the oldest bowl that has its broth)
      const want = W.filter(q => q.stage < 3).length - R.baskets.filter(x => x.full).length;
      if (a === 'noodles') {
        const b = R.baskets.find(x => !x.full);
        if (b && want > 0) { b.full = true; b.t = 0; did = W.find(q => q.stage < 3); if (A.toy) A.toy('tebo'); }
      } else if (a === 'tare') {
        const q = W.find(x => !x.bowl), slot = SLOT.findIndex((x, si) => !R.orders.some(y => !y.done && y.bowl && y.slot === si));
        if (q && slot >= 0) {
          const b = bowl(q.dish); b.stage(1); b.g.position.set(SLOT[slot], 0.85, -2.33); b.g.scale.setScalar(0.9); R.g.add(b.g);
          q.bowl = b; q.slot = slot; q.stage = 1; did = q; if (A.toy) A.toy('bowl', 0.6);
        }
      } else if (a === 'broth') {
        const q = W.find(x => x.bowl && x.stage === 1);
        if (q) { q.stage = 2; q.bowl.stage(2); did = q; if (A.toy) A.toy('ladle'); }
      } else if (a === 'lift') {
        const b = R.baskets.filter(x => x.full).sort((x, y) => y.t - x.t)[0], q = W.find(x => x.stage === 2);
        if (b && q) {
          const t = b.t; q.cook = t < RUSH.cook[0] ? 'hard' : t > RUSH.soft ? 'soft' : 'good';
          b.full = false; b.up = 0.6; q.stage = 3; q.bowl.stage(3); did = q;
          if (A.toy) A.toy('tebo', 1.3);
        }
      } else if (a === 'serve') {
        const q = W.find(x => x.stage === 3);
        if (q) { q.stage = 4; q.bowl.stage(4); q.servedAt = R.t; q.done = true; R.served++; did = q; if (A.toy) A.toy('bowl'); react(q); }
      }
      if (!did && A.toy) A.toy('flap', 0.6); // (nothing to do at that station yet: a knock of the ladle on the rim, no more)
      return did ? { act: a, order: did.n } : null;
    }
    // the master's word: a nod for a good bowl in good time, a glance for a soft one or a long wait; a line now and then
    function react(q) {
      const R = on.rush, waited = q.servedAt - q.t0;
      if (q.cook === 'good' && waited < 30) { R.nods++; R.nodT = 1.2; if (R.said < 3 && R.nods % 3 === 1) { R.said++; o.ui.say(OEI18n.t('dyn.ramen.chef.rush_good')); } }
      else { R.glances++; R.glanceT = 1.4; if (R.said < 4) { R.said++; o.ui.say(OEI18n.t(q.cook === 'soft' ? 'dyn.ramen.chef.rush_soft' : q.cook === 'hard' ? 'dyn.ramen.chef.rush_hard' : 'dyn.ramen.chef.rush_slow')); } }
    }
    function rushTick(dt) {
      const R = on.rush; if (!R) return;
      R.t += dt;
      if (on.phase === 'rush') {
        // the tickets off the machine, and the person each is for at the door
        while (R.next < RUSH.at.length && R.t >= RUSH.at[R.next]) {
          const dish = MENU[[0, 1, 0, 2, 1, 0, 0, 1, 2, 0, 1, 0, 0, 2, 1, 0, 1, 0, 2, 0, 0, 1, 0, 1][R.next % 24]];
          const q = { n: R.next, dish, t0: R.t, done: false, stage: 0, noodles: null, bowl: null, slot: -1, cook: null };
          const tk = mesh(new THREE.PlaneGeometry(0.06, 0.075), new THREE.MeshStandardMaterial({ map: R.ticketTex[MENU.indexOf(dish)], roughness: 0.8, side: THREE.DoubleSide }), 0, 0, 0, R.g);
          q.ticket = tk; R.orders.push(q); R.next++;
          if (A.toy) A.toy('ticket');
        }
        if (R.t > RUSH.len && (waiting(R).length === 0 || R.t > RUSH.last)) rushEnd();
      }
      // the rail: each waiting ticket clipped in order, its corner curling as it waits
      const W = waiting(R);
      W.forEach((q, i) => { const tk = q.ticket; if (!tk) return; tk.position.set(1.65 - i * 0.075, 1.575, -1.73); tk.rotation.set(Math.min(0.9, Math.max(0, R.t - q.t0 - 20) * 0.04), Math.PI, Math.sin(R.t * 2 + i) * 0.01); }); // (read from the kitchen's side; a ticket left long curls its corner up)
      for (const q of R.orders) if (q.done && q.ticket) { R.g.remove(q.ticket); q.ticket.geometry.dispose(); q.ticket = null; }
      // the baskets: down in the boiling water while their noodles cook, up and draining when lifted
      for (const b of R.baskets) {
        if (b.full) b.t += dt;
        b.up = Math.max(0, (b.up || 0) - dt);
        const y = b.full ? 1.12 + Math.sin(R.t * 9 + b.x * 20) * 0.003 : 1.24 + (b.up > 0 ? 0.08 : 0);
        b.g.position.y += (y - b.g.position.y) * Math.min(1, dt * 8);
        b.nd.visible = b.full || b.up > 0.2;
        b.steam.k = b.full ? 0.6 + Math.min(1, b.t / RUSH.cook[1]) * 0.6 : 0.25;
        b.steam.tick(dt, R.t);
      }
      // the bowls on the bench, and the served ones going up on the shelf and away to their stools
      for (const q of R.orders) {
        if (!q.bowl) continue;
        if (q.done) {
          const k = Math.min(1, (R.t - q.servedAt) / 0.8), g = q.bowl.g;
          g.position.set(SLOT[q.slot] - k * 0.4, 0.85 + k * 0.35, -2.33 + k * 0.67);
          if (R.t - q.servedAt > 2.2) { R.g.remove(g); g.traverse(m => m.isMesh && !m.userData.shared && m.geometry.dispose()); q.bowl = null; seatOne(); }
        }
      }
      // the line at the door: who is waiting, standing; who has their bowl, on a stool
      const queue = W.length; R.maxQ = Math.max(R.maxQ, queue);
      peopleRush(dt, queue);
      // the master: his nod (his head down and up), his glance (his head turned to you and back)
      R.nodT = Math.max(0, (R.nodT || 0) - dt); R.glanceT = Math.max(0, (R.glanceT || 0) - dt);
    }
    function peopleRush(dt, queue) {
      const R = on.rush;
      for (const p of R.people) {
        if (!p.rig && o.person) { const r = o.person(p.k % 2 ? 'm' : 'f', 11 + p.k * 3); if (r && !r.pending) { p.rig = r; R.g.add(r.root); r.root.visible = false; } }
        if (!p.rig) continue;
        const r = p.rig;
        if (p.sit >= 0 && R.t - p.sitT > 24) p.sit = -1; // (a bowl eaten: they pay their thanks and go; the next in through the noren may look like them)
        if (p.sit >= 0) { r.root.visible = true; r.root.position.set(-1.6 + p.sit * 0.55, 0, SEAT.z); r.root.rotation.y = Math.PI; r.legRake = 0.15; r.seatH = SEAT.h; r.animate(dt, 0, 'sit', R.t + p.k); continue; }
        r.legRake = null; r.seatH = null;
        const i = R.people.filter(q => q.rig && q.sit < 0).indexOf(p);
        const show = i >= 0 && i < Math.min(queue, 3);
        r.root.visible = show;
        if (show) { r.root.position.set(0.95 - i * 0.5, 0, -0.32); r.root.rotation.y = Math.PI + 0.25; r.animate(dt, 0, 'ground', R.t + p.k); }
      }
    }
    function seatOne() { // (the front of the line to a free stool as their bowl goes up; the fourth stool is yours, kept for after)
      const R = on.rush, p = R.people.find(q => q.sit < 0 && q.rig && q.rig.root.visible); if (!p) return;
      const used = new Set(R.people.map(q => q.sit)), free = [5, 1, 6, 0].find(i => !used.has(i)); // (the third stool is the evening's neighbour's, kept)
      if (free != null) { p.sit = free; p.sitT = R.t; }
    }
    function rushEnd() {
      const R = on.rush; if (!R || on.phase !== 'rush') return;
      on.phase = 'rushdone'; on.t = 0;
      // the noren in; what is left on the rail the master finishes himself; the hour paid
      for (const q of waiting(R)) { q.done = true; q.servedAt = R.t; if (q.bowl) { q.bowl.stage(4); if (q.slot < 0) q.slot = 0; } }
      const P = o.purse && o.purse();
      R.paid = 0;
      if (P && P.earn) { const e = P.earn(RUSH.wage, 'ramen-rush', 'cash'); if (e && e.ok) R.paid = RUSH.wage; if (P.show) P.show({ which: 'cash' }); }
      book.rush = (book.rush || 0) + 1; book.served = (book.served || 0) + R.served; save();
      o.ui.head(OEI18n.t('ramen.name'), OEI18n.t('ramen.rush.closed'));
      o.ui.say(OEI18n.t(R.served >= 8 ? 'dyn.ramen.chef.rush_end_a' : R.served >= 4 ? 'dyn.ramen.chef.rush_end_b' : 'dyn.ramen.chef.rush_end_c', { n: R.served, wage: `¥${RUSH.wage.toLocaleString('en-US')}` }));
      o.ui.buttons([{ label: OEI18n.t('ramen.btn.makanai'), key: 'E', primary: true, act: makanai }, { label: OEI18n.t('ramen.btn.out'), key: 'Esc', act: leave }]);
      if (A.toy) A.toy('set');
    }
    function makanai() { // the staff's own bowl, at your stool: the meal as a customer has it, on the house
      if (!on || on.phase !== 'rushdone') return;
      rushClear();
      on.dish = MENU[1]; on.free = true;
      sit();
    }
    function rushClear() {
      const R = on && on.rush; if (!R) return;
      for (const p of R.people) if (p.rig) R.g.remove(p.rig.root);
      R.g.traverse(m => m.isMesh && !m.userData.shared && m.geometry.dispose());
      room.s.remove(R.g); on.rush = null;
      const sh = room.s.getObjectByName('bowl_shelf'); if (sh) sh.visible = true;
      if (room.nb) room.nb.root.visible = true;
    }
    function rushShot() {
      const R = on.rush;
      // from the bench's end, over the boiler and the bowls to the counter, the shelf and the door where the line waits
      if (tall) return { pos: V(2.05, 1.98, -2.95), look: V(0.65, 0.72, -1.95) }; // (a phone held upright: from over the bench's end, down on the boiler and the bowls, the counter and the line beyond)
      return { pos: V(1.98, 1.85, -2.9), look: V(0.6, 0.62, -1.6) };
    }
    function rushState() {
      const R = on.rush, W = waiting(R);
      // (what a quick cook would do now: the harness plays by it; the oldest order that wants a step, and the step)
      const cooking = R.baskets.filter(x => x.full).sort((x, y) => y.t - x.t)[0], want = W.filter(q => q.stage < 3).length - R.baskets.filter(x => x.full).length;
      let hint = null;
      if (W.some(q => q.stage === 3)) hint = 'serve';
      else if (cooking && cooking.t >= RUSH.cook[0] && W.some(q => q.stage === 2)) hint = 'lift';
      else if (W.some(q => q.stage === 1)) hint = 'broth';
      else if (W.some(q => !q.bowl) && SLOT.some((x, i) => !R.orders.some(y => !y.done && y.bowl && y.slot === i))) hint = 'tare';
      else if (want > 0 && R.baskets.some(x => !x.full)) hint = 'noodles';
      return { t: +R.t.toFixed(1), tickets: R.next, waiting: W.length, served: R.served, nods: R.nods, glances: R.glances, maxQ: R.maxQ, hint, paid: R.paid || 0,
        line: R.people.filter(p => p.rig && p.rig.root.visible && p.sit < 0).length, seated: R.people.filter(p => p.sit >= 0).length, curled: W.filter(q => q.ticket && q.ticket.rotation.x < -0.1).length };
    }

    // ---------------------------------------------------------------- each frame
    let T = 0;
    function update(dt, k) {
      T += dt;
      night(k, T);
      if (ext) ext.leaves[1].position.x = 1.5 / 4 - (on && on.phase === 'enter' ? Math.min(1, on.t / 0.4) * 0.7 : 0); // (the right leaf slides open behind the left as you go in)
      if (!on) return;
      on.t += dt;
      if (on.phase === 'enter' && on.t > 0.6) inside();
      if (on.phase === 'leave' && on.t > 0.5) { out(); return; }
      if (!room || on.phase === 'enter') return;
      people();
      if (on.phase === 'ticket' && on.t > 1.6) sit();
      if (on.phase === 'sit' && on.t > 5.5) serve();
      if (on.rush) rushTick(dt);
      // the cook at his pots, his cloth on his head; the neighbour on the next stool
      const tt = T;
      if (room.chef) {
        const c = room.chef, head = c.head || (c.joint && c.joint('Head'));
        if (head && c._headQ) head.quaternion.copy(c._headQ); // (the clip's pose put back before the clip plays: the nod is laid over it each frame, never added to it)
        c.animate(dt, 0, 'ground', tt);
        const Rr = on.rush;
        c.root.position.x = Rr ? -0.75 + Math.sin(tt * 0.5) * 0.25 : -0.85 + Math.sin(tt * 0.35) * 0.35; // (he moves along his bench, pot to pot)
        const want = Rr && (Rr.nodT > 0 || Rr.glanceT > 0) ? Math.atan2(1.95 - c.root.position.x, -2.88 + 2.05) : Math.PI; // (turned to you to nod or to look; else to his pots)
        c.root.rotation.y += (want - c.root.rotation.y) * Math.min(1, dt * 6);
        if (head) {
          c._headQ = (c._headQ || new THREE.Quaternion()).copy(head.quaternion);
          if (Rr && Rr.nodT > 0) { const k = Math.sin(Math.min(1, (1.2 - Rr.nodT) / 0.9) * Math.PI * 2) * 0.22; head.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.max(0, k))); }
        }
      }
      if (room.nb) room.nb.animate(dt, 0, 'sit', tt + 3);
      for (const p of room.pots) p.tick(dt, tt);
      if (room.bowlSteam) room.bowlSteam.tick(dt, tt);
      room.runs.offset.y = (room.runs.offset.y - dt * 0.06) % 1; // (the drops that run, running)
      for (const [i, L] of room.pend.entries()) L.intensity = 3.2 + Math.sin(tt * 2.1 + i) * 0.04;
      const b = room.bowl;
      if (b) {
        b.rippleN.offset.set(Math.sin(tt * 0.3) * 0.05, tt * 0.01);
        if (on.phase === 'served') { const kk = smooth(on.t / 0.9); b.g.position.set(SEAT.x, 1.2 - 0.195 * kk + Math.sin(kk * Math.PI) * 0.05, -1.66 + 0.24 * kk); } // (from the shelf, down before you)
        // the bite: the sticks go in, lift the noodles out with the steam off them, and up past the lens
        if (on.phase === 'eat' && on.biting) {
          on.bt += dt;
          const S = room.sticks, u = on.bt;
          S.g.visible = true;
          const bp = b.g.position, lift = u < 0.6 ? 0 : smooth((u - 0.6) / 1.2);
          S.g.position.set(bp.x + 0.02, bp.y + b.brothTop + 0.05 + lift * 0.18 - (u < 0.6 ? (1 - u / 0.6) * -0.08 : 0), bp.z + 0.02 + lift * 0.1);
          S.g.rotation.set(0.6 - lift * 0.3, 0, -0.25);
          S.lift.visible = u > 0.5; S.lift.scale.y = 0.4 + lift * 0.9;
          if (u > 2.3) { S.g.visible = false; on.biting = false; afterBite(); }
        }
        if (on.bites >= 4) b.broth.position.y = Math.max(b.brothTop - 0.025, b.broth.position.y - dt * 0.01);
        b.noodles.forEach(n => { n.visible = on.bites < 3; });
      }
      const want = shot();
      if (!on.cam) on.cam = { pos: want.pos.clone(), look: want.look.clone() };
      const kk = want.cut ? 1 : Math.min(1, dt * 2.2);
      on.cam.pos.lerp(want.pos, kk); on.cam.look.lerp(want.look, kk);
    }
    function afterBite() {
      on.phase = 'eat'; on.idle = 0;
      // the neighbour's word, once, after the second bite
      if (on.bites === 2 && !on.said && room.nb) { on.said = true; const n = (book.bowls + (on.who === 'm' ? 3 : 0)) % 5; o.ui.head(OEI18n.t('ramen.neighbour'), ''); o.ui.say(OEI18n.t(`dyn.ramen.neighbour.${n}`)); on.saidN = n; }
      else if (on.bites === 2 && !on.said) { on.said = true; o.ui.say(OEI18n.t('dyn.ramen.chef.quiet')); }
      if (on.bites === 3) { o.ui.head(OEI18n.t('ramen.name'), OEI18n.t(`dyn.ramen.dish.${on.dish.id}`)); o.ui.say(''); } // (the word said, the bowl again)
      if (on.bites >= 4) { finish(); return; }
      eatButtons();
    }
    let tall = false;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    // the shots: the machine; the counter as you sit; while you wait, the cook's back and the steam off his pots (and the
    // rain on the window if it rains); the bowl set down from above; each bite close; between bites the shots in turn
    function shot() {
      const p = on.phase, sx = SEAT.x, bz = -1.42, back = tall ? 0.15 : 0;
      if (p === 'rush' || p === 'rushdone') return rushShot();
      if (p === 'machine' || p === 'ticket') return { pos: V(0.15, 1.42, -0.05 + back), look: V(1.45, 0.92, -0.42) };
      const rain = room.dropM.opacity > 0;
      if (p === 'sit') {
        const k = on.t;
        if (k < 1.8) return { pos: V(sx - 0.05, 1.25, -0.55 + back), look: V(sx - 0.3, 1.3, -2.4) };          // sat: the counter, the cook beyond it
        if (k < 3.6) return { pos: V(-0.3, 1.25, -1.4), look: V(-0.85, 1.25, -2.4), cut: k < 1.85 };        // the cook's back, his steam
        return rain ? { pos: V(-1.55, 1.45, -0.95), look: V(-2.1, 1.55, -0.85), cut: k < 3.65 } : { pos: V(-0.55, 1.5, -1.15 + back), look: V(-1.2, 1.15, -2.55), cut: k < 3.65 }; // the rain on the pane, or the stock pot
      }
      const bp = room.bowl ? room.bowl.g.position : V(sx, 1.0, bz);
      if (p === 'served') return { pos: V(bp.x + 0.02, bp.y + 0.42 + back, bp.z + 0.22 + back), look: V(bp.x, bp.y + 0.05, bp.z), cut: on.t < 0.05 }; // (from above, the bowl filling the frame)
      if (p === 'eat' && on.biting) return { pos: V(bp.x + 0.12, bp.y + 0.2, bp.z + 0.25 + back), look: V(bp.x + 0.02, bp.y + 0.1 + Math.min(0.12, on.bt * 0.06), bp.z + 0.04) };
      if (p === 'eat' || p === 'thanks') {
        const views = [
          { pos: V(bp.x - 0.22, bp.y + 0.14, bp.z + 0.2 + back), look: V(bp.x, bp.y + 0.06, bp.z) },       // the bowl at the counter's height, its steam against the dark
          { pos: V(sx + 0.05, 1.3, -0.95 + back), look: V(-0.85, 1.3, -2.3) },                             // over the bowl to the cook's back
          rain ? { pos: V(-1.6, 1.4, -0.95), look: V(-2.1, 1.5, -0.8) } : { pos: V(sx + 0.3, 1.25, -0.7 + back), look: V(sx - 0.9, 1.15, -1.2) }, // the rain; or along the counter, the neighbour
          { pos: V(sx + 0.35, 1.22, -0.75 + back), look: V(sx - 0.9, 1.1, -1.0) },                         // along the counter to the person on the next stool
        ];
        const i = p === 'thanks' ? 1 : on.said && on.bites === 2 ? 3 : (on.bites + Math.floor(on.t / 4)) % 3;
        const cut = i !== on.view; on.view = i;
        return Object.assign({ cut }, views[i]);
      }
      return { pos: V(sx, 1.3, -0.5), look: V(sx, 1.0, -1.6) };
    }
    function overlay(renderer, cam) {
      if (!on || !room || on.phase === 'enter') return;
      tall = cam.aspect < 1;
      const C = room.cam; C.fov = tall ? 62 : 45; C.aspect = cam.aspect; C.near = 0.01; C.updateProjectionMatrix();
      C.position.copy(on.cam.pos); C.lookAt(on.cam.look);
      const tm = renderer.toneMapping, ex = renderer.toneMappingExposure;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
      renderer.setRenderTarget(null); renderer.clear(); renderer.render(room.s, C);
      renderer.toneMapping = tm; renderer.toneMappingExposure = ex;
    }
    function key(code, down) {
      if (!on || !down) return true;
      if (on.phase === 'machine') { if (/^(Digit|Numpad)[1-3]$/.test(code)) buy(+code.slice(-1) - 1); else if (/^(Digit|Numpad)4$/.test(code) && rushOpen()) rushStart(); else if (code === 'KeyE' || code === 'Enter') buy(0); else if (code === 'Escape') leave(); return true; }
      if (on.phase === 'rush') { const i = /^(Digit|Numpad)([1-5])$/.exec(code); if (i) rushAct(RUSH_ACTS[+i[2] - 1]); return true; }
      if (on.phase === 'rushdone') { if (code === 'KeyE' || code === 'Enter') makanai(); else if (code === 'Escape') leave(); return true; }
      if (on.phase === 'served' || on.phase === 'eat') { if (code === 'KeyE' || code === 'Space' || code === 'Enter') eat(); else if (code === 'Escape') finish(); return true; }
      if (on.phase === 'thanks') { if (code === 'KeyE' || code === 'Enter' || code === 'Escape') leave(); return true; }
      return true;
    }
    function letGo() {
      if (room && room.envRT) room.envRT.dispose();
      if (room) { room.s.traverse(m => { if (m.isMesh) { m.geometry.dispose(); } }); for (const r of [room.chef, room.nb]) if (r && r.root) room.s.remove(r.root); room = null; }
      ext = null; on = null;
    }
    return {
      exterior, near, enter, leave, update, overlay, key, letGo, buy, eat, finish,
      get on() { return !!on; }, get covers() { return !!on && !!room && on.phase !== 'enter'; }, get phase() { return on ? on.phase : null; },
      get state() { return on ? { nbHip: room && room.nb && room.nb.joint && room.nb.joint('Hips') ? +room.nb.joint('Hips').getWorldPosition(new THREE.Vector3()).y.toFixed(2) : null, phase: on.phase, t: +on.t.toFixed(1), dish: on.dish && on.dish.id, bites: on.bites, said: on.said ? on.saidN ?? -1 : null, chef: !!(room && room.chef), neighbour: !!(room && room.nb), bowl: !!(room && room.bowl && room.bowl.g.visible), rain: !!(room && room.dropM.opacity > 0), rush: on.rush ? rushState() : null } : null; },
      rushAct: a => rushAct(a), rushOpen: () => rushOpen(),
      get book() { return book; }, get ext() { return ext; }, get room() { return room; },
      street: () => (ext ? { at: ext.at, n: ext.n, z: ext.z } : null), menu: MENU,
    };
  }
  return { create, bowl, MENU };
})();
