// A night behind the counter of a six-seat bar in Nonbei Yokocho, the two narrow lanes beside the Yamanote line's tracks
// north of Shibuya station, on the walk (docs/BAR.md). The bar's mama, Kiyo, has a bad knee tonight and has left you the
// key, an envelope and a note. You raise the shutter and light the lantern; then the customers come in one at a time,
// two of the street's regulars (locals.js) after their own evening and two strangers of the city. You hand each an
// oshibori, set the small dish, make what they ask for (a highball: ice, whisky, soda, one lift; or sake warmed to the
// heat they like) and, mostly, listen. What you answer changes how they leave. A train goes by on the embankment and the
// glasses shiver; the rain on the door's glass when it rains. Last orders, the shutter down, the envelope into the purse.
//
//   - The bar is a scene of this module's, as the ramen counter's is (ramen.js): the street fades and the bar is drawn in
//     its place (`covers`), with its own lights; the city is not drawn under it. The shutter and the lantern are worked
//     in the street, before the door, in the city's own scene.
//   - Its front is built with the lane round it: the lanterns strung along the lane, the neighbours' lit signs, the
//     lane's name over its end (`site()` takes the lane from places.json `bar`).
//   - The customers are of the city's own people (game.js person()): the regulars as themselves where their characters
//     can come (`extra.character`), seated as the walk's seated people are.
//   - The pay is the mama's envelope and what a customer leaves for you, into the walk's purse (purse().earn); the
//     night's takings go in the till, not to you. Nothing here can be failed: a drink made off its mark is drunk, and
//     said so, kindly.
//
//   create({ W, player, A, stage, touch, purse, person(sex, k, extra), locals(), ui: { say, buttons, head, fade, mode },
//            done(), rain(), pmrem })
'use strict';
window.OENonbei = (function () {
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const tex = (w, h, fn, rep) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  };
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const std = (c, r = 0.6, m = 0, more) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, more || {}));
  const JP = '"Hiragino Mincho ProN","Noto Serif JP","Yu Mincho","Noto Serif CJK JP",serif', JPS = '"Hiragino Sans","Noto Sans JP","Yu Gothic","Noto Sans CJK JP",sans-serif';
  const BRUSH = '"Klee One","Hiragino Mincho ProN","Noto Serif JP","Noto Serif CJK JP",serif';
  const rnd = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const tr = (k, v) => OEI18n.t(k, v);
  const D = (k, v) => OEI18n.t(`dyn.bar.${k}`, v);

  // ------------------------------------------------------------------ what is served, and what it costs at the till
  // (the alley's prices of 2025-26: a cover with the small dish ¥500, a highball ¥700, a carafe of sake ¥700; docs/BAR.md)
  const PRICE = { cover: 500, highball: 700, sake: 700 };
  const PAY = 6000; // (the mama's envelope: a night's help at an alley bar, five hours at about ¥1,200)
  // the warmth of sake, by its names (°C): the customer asks for one by name, and you lift the flask when it says so
  const KAN = [[0, 'hiya'], [30, 'hinata'], [35, 'hitohada'], [40, 'nuru'], [45, 'jo'], [50, 'atsu'], [55, 'tobikiri']];
  const kanOf = t => { let k = 0; for (let i = 0; i < KAN.length; i++) if (t >= KAN[i][0]) k = i; return k; };

  // ------------------------------------------------------------------ who comes in. Their words are dyn.bar.<id>.*
  // order: what they drink (and the warmth, for sake); steps: their story, a line at a time; `ask` a choice of two or
  // three answers (each moves how they feel, w), its reply dyn.bar.<id>.re.<k>; they leave warm or cool by the sum.
  // look: for the person() hook (sex, a number into the cast; character: a regular as themselves, locals.js)
  const CAST = {
    tamura: { sex: 'm', k: 11, order: 'highball', otoshi: 'daikon', tip: 0,
      steps: ['s1', 's2', { ask: [['osaka', 1], ['miss', 1], ['work', 0]] }, 's3', 's4', { ask: [['come', 1], ['done', 0]] }] },
    michiko: { sex: 'f', k: 5, order: 'sake', kan: 'atsu', otoshi: 'daikon', tip: 1000,
      steps: ['s1', 's2', { ask: [['coming', 0], ['seat', 1], ['call', 0]] }, 's3', 's4', { ask: [['note', 1], ['drink', 1]] }] },
    ren: { sex: 'm', k: 17, order: 'highball', light: true, otoshi: 'edamame', tip: 0,
      steps: ['s1', 's2', { ask: [['cook', 1], ['home', 1], ['money', 0]] }, 's3', 's4', { ask: [['open', 1], ['eat', 1]] }] },
    kuze: { sex: 'm', k: 0, look: { character: 'R_Male_Adult_13_m017_grey', scale: 0.93 }, regular: true, order: 'sake', kan: 'nuru', otoshi: 'daikon', tip: 0,
      steps: ['s1', 's2', { ask: [['drunk', 0], ['true', 1], ['what', 1]] }, 's3', 's4', { ask: [['birds', 1], ['wife', 1]] }] },
    haru: { sex: 'm', k: 0, look: { character: 'R_Male_Adult_06_m024_brown' }, regular: true, order: 'highball', otoshi: 'edamame', tip: 0,
      steps: ['s1', 's2', { ask: [['sing', 1], ['tired', 0], ['grandma', 1]] }, 's3', 's4', { ask: [['finish', 1], ['sleep', 0]] }] },
  };
  const STRANGERS = ['tamura', 'michiko', 'ren'];
  // a night: two strangers early (a different pair each night), Mr Kuze after his pigeons, Haru after his last song
  const nightOf = n => [STRANGERS[n % 3], STRANGERS[(n + 1) % 3], 'kuze', 'haru'];
  const HOURS = ['19:20', '20:40', '22:05', '23:55']; // (when each comes in, on the bar's own clock)

  // ------------------------------------------------------------------ the lane's lanterns and signs (one geometry each)
  function lanternGeo(r = 0.16, h = 0.46) { // a paper lantern: ribbed, swelled at the middle, black caps
    const pts = []; for (let i = 0; i <= 16; i++) { const k = i / 16, y = -h / 2 + k * h, s = Math.sin(Math.PI * k); pts.push(new THREE.Vector2(r * (0.62 + 0.38 * Math.pow(s, 0.7)) * (1 + 0.018 * Math.cos(k * Math.PI * 26)), y)); }
    return new THREE.LatheGeometry(pts, 24);
  }
  function lanternTex(word, red = true) {
    return tex(256, 256, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, red ? '#a3141a' : '#efe4cc'); g.addColorStop(0.5, red ? '#e0332a' : '#fff6e2'); g.addColorStop(1, red ? '#a3141a' : '#efe4cc');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < h; y += 10) c.fillRect(0, y, w, 1.5); // (the bamboo ribs under the paper)
      c.fillStyle = red ? '#120c0a' : '#1a120c'; c.font = `700 ${word.length > 1 ? 72 : 110}px ${BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      [...word].forEach((ch, i, a) => c.fillText(ch, w * 0.25, h / 2 + (i - (a.length - 1) / 2) * 78));
      [...word].forEach((ch, i, a) => c.fillText(ch, w * 0.75, h / 2 + (i - (a.length - 1) / 2) * 78));
    });
  }

  function create(o) {
    const { player, A } = o;
    let ext = null, room = null, on = null, lane = null;
    const KEY = 'bh.bar.v1';
    const book = (() => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* blocked */ } return Object.assign({ v: 1, nights: 0, served: {}, left: {}, said: {}, earned: 0, last: null }, s || {}); })();
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) { /* kept for this page */ } };
    const localsKeep = () => { try { return (JSON.parse(localStorage.getItem('bh-locals') || '{}') || {}).who || {}; } catch (e) { return {}; } };

    // the lane this front stands on (places.json `bar`): its two ends, map metres
    function site(sp) { lane = sp && sp.lane ? sp.lane : null; }

    // ---------------------------------------------------------------- the bar's front and its lane (in the city's scene)
    function exterior(root, at, n, d, z, W) {
      const g = new THREE.Group(); g.name = 'bar_front'; g.position.copy(W(at[0] + n[0] * 0.02, at[1] + n[1] * 0.02, z)); g.rotation.y = Math.atan2(n[0], -n[1]); root.add(g);
      const wood = std(0x4a3220, 0.7), dark = std(0x1d1712, 0.75), steel = std(0x6d7176, 0.45, 0.6), plaster = std(0xb9ab92, 0.92);
      const FW = 2.3, DW = 1.2, DH = 1.86, DX = 0; // (the frontage, and the door in the middle of it, on the place's own point)
      // the front: dark boards from the paving to the eave, a plaster panel beside the door, the eave's board over all
      mesh(box(FW, 0.18, 0.12), wood, 0, 2.32, 0.02, g);
      mesh(box(FW, 0.06, 0.5), dark, 0, 2.43, 0.2, g); // (the eave, over your head as you stand at the door)
      const boards = tex(256, 256, (c, w, h) => { for (let x = 0; x < w; x += 32) { c.fillStyle = (x / 32) % 2 ? '#3d2a1b' : '#43301f'; c.fillRect(x, 0, 32, h); c.fillStyle = '#1d140c'; c.fillRect(x, 0, 2, h); } }, [3, 1]);
      mesh(box(FW - DW - 0.1, 2.23, 0.06), std(0xffffff, 0.8, 0, { map: boards }), (DX - DW / 2 - FW / 2) / 2 - 0.02, 1.115, -0.01, g);
      mesh(box(FW / 2 - DX - DW / 2 + 0.02, 2.23, 0.06), plaster, (DX + DW / 2 + FW / 2) / 2, 1.115, -0.01, g);
      // the door: two leaves of wood with glass, its upper panes clear and the counter warm through them, the lower frosted
      const inside = tex(256, 256, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ffdca2'); gr.addColorStop(0.5, '#e7a868'); gr.addColorStop(1, '#4a2a18'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = '#2a1a10'; c.fillRect(0, h * 0.22, w, h * 0.05); for (let i = 0; i < 9; i++) { c.fillStyle = ['#6b3d1e', '#2f4a32', '#8a6a2a', '#3a2418'][i % 4]; c.fillRect(14 + i * 26, h * 0.08, 12, h * 0.14); } // (the bottles on the back shelf)
        c.fillStyle = '#c49464'; c.fillRect(0, h * 0.55, w, h * 0.05); c.fillStyle = '#3e2414'; c.fillRect(0, h * 0.6, w, h * 0.4); // (the counter)
      });
      const frost = tex(64, 64, (c, w, h) => { c.fillStyle = '#e8dccb'; c.fillRect(0, 0, w, h); });
      const glassM = new THREE.MeshStandardMaterial({ map: inside, emissiveMap: inside, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.2 });
      const frostM = new THREE.MeshStandardMaterial({ map: frost, emissiveMap: frost, emissive: 0xffd9a8, emissiveIntensity: 0, roughness: 0.6 });
      mesh(box(DW + 0.1, 0.07, 0.08), wood, DX, DH + 0.035, 0, g);
      for (const sx of [-1, 1]) mesh(box(0.05, DH, 0.08), wood, DX + sx * (DW / 2 + 0.025), DH / 2, 0, g);
      const leaves = [];
      for (const sx of [-1, 1]) {
        const l = new THREE.Group(); l.position.set(DX + sx * DW / 4, 0, sx > 0 ? -0.022 : -0.008); g.add(l);
        mesh(box(DW / 2, DH * 0.5, 0.01), glassM, 0, DH * 0.7, 0, l);
        mesh(box(DW / 2, DH * 0.4, 0.01), frostM, 0, DH * 0.24, 0, l);
        for (const y of [0.02, DH * 0.45, DH - 0.03]) mesh(box(DW / 2, 0.04, 0.025), wood, 0, y, 0, l);
        for (let k = 0; k < 4; k++) mesh(box(0.012, DH * 0.5, 0.02), wood, -DW / 4 + (k + 0.5) * DW / 8 + 0.0, DH * 0.7, 0.003, l); // (the lattice over the clear panes)
        for (const x of [-DW / 4 + 0.015, DW / 4 - 0.015]) mesh(box(0.03, DH, 0.025), wood, x, DH / 2, 0, l);
        leaves.push(l);
      }
      // the noren: two short panels of dark plum cotton, the bar's name in white across them
      const norenT = tex(512, 256, (c, w, h) => {
        c.fillStyle = '#3b1424'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.03)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
        c.fillStyle = '#f3ece0'; c.font = `700 120px ${BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        ['止', 'ま', 'り', '木'].forEach((k, i) => c.fillText(k, w * (0.14 + i * 0.24), h * 0.52));
      });
      const noren = [];
      mesh(new THREE.CylinderGeometry(0.012, 0.012, DW + 0.2, 8), wood, DX, DH + 0.02, 0.1, g).rotation.z = Math.PI / 2;
      for (let i = 0; i < 2; i++) {
        const geo = new THREE.PlaneGeometry(DW / 2 - 0.02, 0.5, 1, 4); geo.translate(0, -0.25, 0);
        const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 0.5 + i * 0.5);
        const p = mesh(geo, std(0xffffff, 0.9, 0, { map: norenT, side: THREE.DoubleSide }), DX + (i - 0.5) * DW / 2, DH, 0.1, g); noren.push(p);
      }
      // the shutter: galvanised slats that roll up into a box over the door; down until you raise it, down again at the end
      const shutBox = mesh(box(DW + 0.24, 0.22, 0.24), steel, DX, DH + 0.2, 0.14, g);
      const slatT = tex(64, 256, (c, w, h) => { for (let y = 0; y < h; y += 16) { const gr = c.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#9da2a6'); gr.addColorStop(0.5, '#c9cdd0'); gr.addColorStop(1, '#6e7377'); c.fillStyle = gr; c.fillRect(0, y, w, 16); } }, [1, 8]);
      const shutM = std(0xffffff, 0.45, 0.55, { map: slatT });
      const shutter = new THREE.Group(); shutter.position.set(DX, DH + 0.1, 0.17); g.add(shutter);
      const curtain = mesh(box(DW + 0.16, 1, 0.012), shutM, 0, -0.5, 0, shutter);
      for (const sx of [-1, 1]) mesh(box(0.05, DH + 0.05, 0.06), steel, DX + sx * (DW / 2 + 0.1), DH / 2, 0.17, g); // (its guides)
      // the lantern by the door, the one you light: red paper, 酒 on it; and the bar's lit sign box on its bracket
      const lanT = lanternTex('酒');
      const lanM = new THREE.MeshStandardMaterial({ map: lanT, emissiveMap: lanT, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.85, side: THREE.DoubleSide });
      const lan = mesh(lanternGeo(0.17, 0.5), lanM, DX - DW / 2 - 0.32, 1.95, 0.3, g);
      for (const y of [0.25, -0.25]) mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.035, 20), dark, 0, y, 0, lan);
      mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.2, 6), dark, DX - DW / 2 - 0.32, 2.3, 0.3, g);
      const signT = tex(256, 512, (c, w, h) => {
        c.fillStyle = '#f7efd9'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a1a10'; c.lineWidth = 10; c.strokeRect(8, 8, w - 16, h - 16);
        c.fillStyle = '#1a120c'; c.font = `700 104px ${BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle'; ['止', 'ま', 'り', '木'].forEach((k, i) => c.fillText(k, w / 2, 86 + i * 104));
        c.fillStyle = '#a3141a'; c.font = `600 26px ${JPS}`; c.fillText('酒 · 肴', w / 2, h - 36);
      });
      const signM = new THREE.MeshStandardMaterial({ map: signT, emissiveMap: signT, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
      const sign = mesh(box(0.2, 0.5, 0.2), [dark, dark, dark, dark, signM, signM], -FW / 2 + 0.22, 1.55, 0.18, g); sign.rotation.y = Math.PI / 2;
      mesh(box(0.03, 0.03, 0.24), dark, -FW / 2 + 0.22, 1.83, 0.08, g);
      // a pot of something green by the door, as every front in the lane has, and the shop's light on the paving
      mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.24, 16), std(0x5a3a2a, 0.8), FW / 2 - 0.2, 0.12, 0.2, g);
      for (let i = 0; i < 9; i++) { const lf = mesh(new THREE.SphereGeometry(0.06, 8, 6), std(0x2f4a24, 0.8), FW / 2 - 0.2 + Math.sin(i * 2.4) * 0.07, 0.3 + (i % 3) * 0.08, 0.2 + Math.cos(i * 2.4) * 0.07, g); lf.scale.set(1, 1.4, 0.6); lf.rotation.y = i; }
      const pc = tex(128, 128, c => { const r = c.createRadialGradient(64, 40, 4, 64, 40, 100); r.addColorStop(0, 'rgba(255,190,130,0.9)'); r.addColorStop(1, 'rgba(255,190,130,0)'); c.fillStyle = r; c.fillRect(0, 0, 128, 128); });
      const pool = mesh(new THREE.PlaneGeometry(2.6, 1.6), new THREE.MeshBasicMaterial({ map: pc, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending }), DX, 0.012, 0.75, g);
      pool.rotation.x = -Math.PI / 2;
      // the lane round it: its lanterns, its neighbours' signs, its name over its north end (in map metres, then put in
      // the front's group by the inverse of its placement)
      const alley = new THREE.Group(); alley.name = 'bar_lane'; root.add(alley);
      const lanterns = [], cams = []; // (cams: what the lens stops at here, nav.setCamSolids)
      if (lane) {
        const a = lane.a, b = lane.b, L = Math.hypot(b[0] - a[0], b[1] - a[1]), ld = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], ln = [ld[1], -ld[0]], half = (lane.w || 2) / 2;
        const words = ['酒', 'やきとり', 'おでん', '呑', '酒場', 'もつ焼', '酒', 'ビール'];
        const mats = words.map((w_, i) => new THREE.MeshStandardMaterial({ map: lanternTex(w_, i % 5 !== 3), emissiveMap: null, emissive: 0x000000, roughness: 0.85, side: THREE.DoubleSide }));
        mats.forEach(m => { m.emissiveMap = m.map; m.emissive.setHex(0xffffff); m.emissiveIntensity = 0; });
        const geo = lanternGeo(0.15, 0.42), cap = new THREE.CylinderGeometry(0.095, 0.095, 0.03, 16), capM = dark;
        const R = rnd(31);
        for (let s = 1.2, i = 0; s < L - 0.8; s += 1.55 + R() * 0.35, i++) {
          for (const side of (lane.sides || [-1, 1])) {
            if (R() < 0.18) continue; // (not every front hangs one)
            const x = a[0] + ld[0] * s + ln[0] * side * (half - 0.25), y = a[1] + ld[1] * s + ln[1] * side * (half - 0.25);
            if (Math.hypot(x - at[0], y - at[1]) < 1.6) continue; // (the bar's own lantern stands there)
            cams.push({ ring: [x - 0.27, y - 0.27, x + 0.27, y - 0.27, x + 0.27, y + 0.27, x - 0.27, y + 0.27], z0: z + 1.95, z1: z + 2.66 }); // (secrets.js has the row's, and one hangs past the last bar)
            const m = mesh(geo, mats[(i * 2 + (side > 0 ? 1 : 0)) % mats.length], 0, 0, 0, alley); m.position.copy(W(x, y, z + 2.22 + R() * 0.1));
            for (const yy of [0.21, -0.21]) mesh(cap, capM, 0, yy, 0, m);
            m.rotation.y = Math.atan2(ln[0] * side, -ln[1] * side) + Math.PI / 2;
            lanterns.push(m);
          }
        }
        // the neighbours' sign boxes, at eye height on their fronts (names of this game's own), and a sagging cable of
        // the lane's lights along each side under the eaves
        const names = ['鳥ぎん', 'のぞみ', 'さくら', '赤ひょうたん', '夜汽車', 'こはる', '菊乃', '路地'];
        const sR = rnd(7); let k = 0;
        for (let s = 2.4; s < L - 1.6; s += 2.9) for (const side of (lane.sides || [-1, 1])) {
          const x = a[0] + ld[0] * s + ln[0] * side * (half - 0.12), y = a[1] + ld[1] * s + ln[1] * side * (half - 0.12);
          if (Math.hypot(x - at[0], y - at[1]) < 4.6 || sR() < 0.3) continue; // (clear of the door and of the shot along the lane to it)
          if (o.nav && o.nav.clearFraction(W(x, y, z + 1.5), W(x + ln[0] * side * 0.6, y + ln[1] * side * 0.6, z + 1.5)) > 0.98) continue; // (none over a gap between two buildings: no wall to hang it on)
          const nm = names[k++ % names.length];
          const t = tex(128, 320, (c, w, h) => { c.fillStyle = ['#f6edd8', '#fff8ea', '#ffe9c4'][k % 3]; c.fillRect(0, 0, w, h); c.fillStyle = '#1b130d'; c.font = `700 ${nm.length > 3 ? 50 : 64}px ${BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...nm].forEach((ch, j, arr) => c.fillText(ch, w / 2, h / 2 + (j - (arr.length - 1) / 2) * (nm.length > 3 ? 58 : 72))); });
          const sm = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
          const sb = mesh(box(0.14, 0.42, 0.16), [dark, dark, dark, dark, sm, sm], 0, 0, 0, alley); sb.position.copy(W(x, y, z + 1.5));
          sb.rotation.y = Math.atan2(ld[0], -ld[1]); lanterns.push(sb);
        }
        for (const side of (lane.sides || [-1, 1])) {
          const pts = []; for (let i = 0; i <= 24; i++) { const s = (i / 24) * L, x = a[0] + ld[0] * s + ln[0] * side * (half - 0.22), y = a[1] + ld[1] * s + ln[1] * side * (half - 0.22); const v = W(x, y, z + 2.3 - Math.abs(Math.sin(s * 2.03)) * 0.06); pts.push(v); }
          mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.005, 4), dark, 0, 0, 0, alley);
          const at_ = (s, u) => [a[0] + ld[0] * s + ln[0] * side * u, a[1] + ld[1] * s + ln[1] * side * u], u = half - 0.22;
          cams.push({ ring: [...at_(0, u - 0.12), ...at_(L, u - 0.12), ...at_(L, u + 0.12), ...at_(0, u + 0.12)], z0: z + 2.1, z1: z + 2.42 }); // (and the cable, past the row's end)
        }
        // the lane's name over its north end: a lit board, the lanterns of the gate under it (docs/BAR.md: its colours
        // are taken from photographs of the gate, cream with black letters; not confirmed against a second source)
        const gateT = tex(1024, 192, (c, w, h) => { c.fillStyle = '#f4ead2'; c.fillRect(0, 0, w, h); c.fillStyle = '#18110b'; c.font = `700 112px ${BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('のんべい横丁', w / 2, h * 0.5); });
        const gateM = new THREE.MeshStandardMaterial({ map: gateT, emissiveMap: gateT, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
        const gx = b[0] - ld[0] * 0.3, gy = b[1] - ld[1] * 0.3;
        const gate = mesh(box(Math.max(1.8, half * 2 - 0.1), 0.34, 0.08), [dark, dark, dark, dark, gateM, gateM], 0, 0, 0, alley); gate.position.copy(W(gx, gy, z + 2.75)); gate.rotation.y = Math.atan2(ln[0], -ln[1]) + Math.PI / 2;
        lanterns.push(gate);
        // (what the lens stops at, as secrets.js has it for the fronts: the board and its lanterns, a hand's width round them. No
        // wall of the city, the lens went out through the board from under it, tools/secrets_play.js on a phone)
        if (o.nav && o.nav.setCamSolids) { const at_ = (u, v) => [gx + ln[0] * u + ld[0] * v, gy + ln[1] * u + ld[1] * v], e = Math.max(0.9, half) + 0.12; cams.push({ ring: [...at_(-e, -0.25), ...at_(e, -0.25), ...at_(e, 0.25), ...at_(-e, 0.25)], z0: z + 2.1, z1: z + 3.04 }); o.nav.setCamSolids('bar_lane', cams); }
        for (let i = 0; i < 5; i++) { const t_ = (i - 2) / 2 * (half - 0.3), m = mesh(geo, mats[i % mats.length], 0, 0, 0, alley); m.position.copy(W(gx + ln[0] * t_, gy + ln[1] * t_, z + 2.35)); m.scale.setScalar(0.8); lanterns.push(m); }
      }
      ext = { g, at, n, d, z, glassM, frostM, signM, lanM, lan, pool, noren, leaves, shutter, curtain, shutBox, lanterns, open: 0, lit: 0, DX, DW, DH, alley };
      shutTo(0, true);
      return g;
    }
    // the shutter's height: 0 down, 1 rolled up into its box
    function shutTo(k, now) { if (!ext) return; ext.open = k; const h = ext.DH * (1 - k) + 0.02; ext.curtain.scale.y = h; ext.curtain.position.y = -h / 2; ext.curtain.visible = h > 0.04; }
    // whether the bar looks open from the lane when you are not working it: never (Kiyo's knee: tonight it opens when you
    // open it, and once you have closed it, it is shut)
    const looksOpen = () => false;
    function near(x, y, z) {
      if (!ext || on) return false;
      const rx = x - ext.at[0], ry = y - ext.at[1], out = rx * ext.n[0] + ry * ext.n[1], along = rx * ext.d[0] + ry * ext.d[1];
      return out > 0 && out < 1.8 && Math.abs(along - ext.DX) < 1.3 && Math.abs(z - ext.z) < 1.2;
    }
    function night(k, t) {
      if (!ext) return;
      const lit = on ? ext.lit : looksOpen() ? 1 : 0;
      if (!on) shutTo(looksOpen() ? 1 : 0);
      ext.glassM.emissiveIntensity = (on ? ext.open : looksOpen() ? 1 : 0) * (0.25 + k * 0.6);
      ext.frostM.emissiveIntensity = (on ? ext.open : looksOpen() ? 1 : 0) * (0.15 + k * 0.4);
      ext.signM.emissiveIntensity = lit * (0.3 + k * 0.7);
      ext.lanM.emissiveIntensity = lit * (0.35 + k * 1.05) * (1 + Math.sin(t * 7.3) * 0.015);
      ext.pool.material.opacity = lit * k * 0.35;
      for (const m of ext.lanterns) { const ms = [].concat(m.material); for (const q of ms) if (q.emissiveMap) q.emissiveIntensity = 0.2 + k * 0.9; }
      ext.noren.forEach((p, i) => { p.rotation.x = 0.04 + Math.sin(t * 1.1 + i * 1.3) * 0.03; });
      ext.lan.rotation.z = Math.sin(t * 0.9) * 0.02;
    }

    // ---------------------------------------------------------------- the bar (a scene of its own; metres, y up)
    // 2.9 m along the counter (x), the front wall and its door at z +1.4, the back shelf at z -1.4. You stand behind the
    // counter (z < 0); six stools before it at z 0.55; the counter's top 1.0 m up, your work board under it at 0.86
    const SEATS = [-1.12, -0.68, -0.24, 0.2, 0.64, 1.08], STOOL = 0.66, TOP = 1.0, WORK = { x: 0.05, y: 0.86, z: -0.42 };
    function makeRoom() {
      const s = new THREE.Scene(); s.background = new THREE.Color(0x0a0705);
      s.add(new THREE.HemisphereLight(0xffd9b0, 0x1a1008, 0.1)); // (only a breath of fill: the lamps make the light, the corners go dark)
      const envRT = window.OEKaraoke && OEKaraoke.env ? OEKaraoke.env(o.pmrem && o.pmrem(), [[0xffc27a, 2.6, [0, 1, 0]], [0xff9a5a, 1.0, [0, 0.3, 1]], [0xffd9a0, 0.8, [1, 0.4, -0.3]], [0x9fb4ff, 0.25, [-1, 0.2, 0.5]]]) : null; // (the bulbs, the lane through the door, the shelf's lamp: what the glass, the bottles and the clear coat mirror)
      if (envRT) { s.environment = envRT.texture; s.environmentIntensity = 0.32; } // (the room mirrored in the glass and the clear coat, not lighting it flat)
      const cam = new THREE.PerspectiveCamera(48, 1, 0.01, 30);
      const W_ = 2.9, H_ = 2.22, Z0 = -1.4, Z1 = 1.4;
      // the walls: old plaster, warm, gone ivory from years of the lamp's light; below the dado tongue-and-groove boards
      // (darker toward the ceiling: sixty years of the lamp's and the warmer's smoke, the one cause of a change of tone on it)
      const plasterT = tex(256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5e4a34'); g.addColorStop(0.45, '#7f6748'); g.addColorStop(1, '#8c7350'); c.fillStyle = g; c.fillRect(0, 0, w, h); const r = rnd(3); for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,245,225' : '60,45,30'},0.035)`; c.fillRect(r() * w, r() * h, 2, 2); } }, [3, 1]); // (the trowel's grain, at the scale it has)
      const plaster = std(0xffffff, 0.92, 0, { map: plasterT });
      const tgT = tex(256, 256, (c, w, h) => { for (let x = 0; x < w; x += 21) { c.fillStyle = (x / 21) % 2 ? '#4b3020' : '#523522'; c.fillRect(x, 0, 21, h); c.fillStyle = '#21150d'; c.fillRect(x, 0, 2, h); for (let y = 0; y < h; y += 3) { c.fillStyle = 'rgba(30,18,10,0.07)'; c.fillRect(x + 3, y, 17, 1); } } }, [5, 1]);
      const tg = new THREE.MeshStandardMaterial({ map: tgT, roughness: 0.55, color: 0xffffff });
      const wall = (w, h, x, y, z, ry, m) => { const q = mesh(new THREE.PlaneGeometry(w, h), m, x, y, z, s); q.rotation.y = ry; return q; };
      wall(W_, H_ - 1.0, 0, 1.0 + (H_ - 1.0) / 2, Z0, 0, plaster); wall(W_, 1.0, 0, 0.5, Z0, 0, tg);
      for (const sx of [-1, 1]) { wall(Z1 - Z0, H_ - 1.0, sx * W_ / 2, 1.0 + (H_ - 1.0) / 2, 0, -sx * Math.PI / 2, plaster); wall(Z1 - Z0, 1.0, sx * W_ / 2, 0.5, 0, -sx * Math.PI / 2, tg); }
      mesh(box(W_, 0.04, 0.03), std(0x2a1a10, 0.6), 0, 1.0, Z0 + 0.015, s); // (the dado rail)
      // the floor: grey terrazzo before the counter, worn smooth; behind it, slatted duckboards over the wet concrete
      const terr = tex(256, 256, (c, w, h) => { c.fillStyle = '#5c5750'; c.fillRect(0, 0, w, h); const r = rnd(9); for (let i = 0; i < 1800; i++) { c.fillStyle = ['#7a746a', '#45413c', '#8e877b', '#6b5a48'][i % 4]; c.beginPath(); c.arc(r() * w, r() * h, 0.6 + r() * 1.6, 0, 7); c.fill(); } }, [4, 2]);
      const floor = mesh(new THREE.PlaneGeometry(W_, Z1 - 0.2), new THREE.MeshPhysicalMaterial({ map: terr, roughness: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.4 }), 0, 0, (Z1 + 0.2) / 2, s); floor.rotation.x = -Math.PI / 2;
      const slatM = std(0x6e5236, 0.75);
      for (let i = 0; i < 13; i++) mesh(box(W_, 0.025, 0.07), slatM, 0, 0.04, -0.27 - i * 0.087, s);
      mesh(new THREE.PlaneGeometry(W_, 1.4), std(0x2a2826, 0.9), 0, 0.001, -0.7, s).rotation.x = -Math.PI / 2;
      // the ceiling: boards darkened by sixty years of the lamp and the warmer's steam
      const ceilT = tex(256, 256, (c, w, h) => { for (let x = 0; x < w; x += 42) { c.fillStyle = (x / 42) % 2 ? '#3b2618' : '#35221a'; c.fillRect(x, 0, 42, h); c.fillStyle = '#1a100a'; c.fillRect(x, 0, 2, h); } }, [3, 3]);
      const ceil = mesh(new THREE.PlaneGeometry(W_, Z1 - Z0), std(0xffffff, 0.85, 0, { map: ceilT }), 0, H_, 0, s); ceil.rotation.x = Math.PI / 2;
      for (const x of [-0.7, 0.7]) mesh(box(0.09, 0.09, Z1 - Z0), std(0x2a190f, 0.7), x, H_ - 0.045, 0, s); // (two beams)
      // the counter: one plank of pale cypress, its grain along its length, a clear coat worn by elbows; its front of
      // dark boards; a brass foot rail at the stools' height
      const grain = tex(1024, 128, (c, w, h) => {
        c.fillStyle = '#a87e50'; c.fillRect(0, 0, w, h);
        for (let y = 0; y < h; y += 2) { const k = Math.sin(y * 0.19) * 0.5 + Math.sin(y * 0.053 + 1) * 0.5; c.fillStyle = `rgba(${150 + k * 22},${104 + k * 14},${62},${0.16 + 0.1 * Math.abs(k)})`; c.fillRect(0, y, w, 1); }
        for (let i = 0; i < 6; i++) { const y0 = 8 + i * 21; c.strokeStyle = 'rgba(132,90,52,0.32)'; c.lineWidth = 1.1; c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, y0 + Math.sin(x * 0.005 + i * 1.7) * 7); c.stroke(); }
      }, [1, 1]);
      const boardM = new THREE.MeshPhysicalMaterial({ map: grain, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.22 });
      const CL = 2.45, CX = -0.2; // (the counter's length, and its middle: the gap at its right end is your way in and out)
      mesh(box(CL, 0.055, 0.46), boardM, CX, TOP - 0.0275, 0, s);
      const frontT = tex(256, 256, (c, w, h) => { for (let x = 0; x < w; x += 32) { c.fillStyle = (x / 32) % 2 ? '#2e1d12' : '#342115'; c.fillRect(x, 0, 32, h); c.fillStyle = '#140c07'; c.fillRect(x, 0, 2, h); } }, [4, 1]);
      mesh(box(CL, TOP - 0.055, 0.04), std(0xffffff, 0.6, 0, { map: frontT }), CX, (TOP - 0.055) / 2, 0.21, s);
      const brass = std(0xc49a52, 0.28, 1);
      { const r = mesh(new THREE.CylinderGeometry(0.018, 0.018, CL - 0.1, 14), brass, CX, 0.22, 0.32, s); r.rotation.z = Math.PI / 2; for (const x of [CX - CL / 2 + 0.2, CX, CX + CL / 2 - 0.2]) mesh(box(0.02, 0.02, 0.12), brass, x, 0.22, 0.26, s); }
      // your side: the steel work board under the counter's overhang, the sink, the ice bin, the warmer on its ring
      const steelM = std(0xb6bac0, 0.3, 0.85);
      mesh(box(CL, 0.03, 0.34), steelM, CX, WORK.y - 0.015, -0.37, s);
      mesh(box(CL, WORK.y - 0.03, 0.04), std(0x8a8e94, 0.5, 0.6), CX, (WORK.y - 0.03) / 2, -0.54, s);
      mesh(box(0.38, 0.02, 0.28), std(0x6a6e74, 0.25, 0.9), -0.55, WORK.y + 0.002, -0.37, s); // (the sink's rim)
      { const tap = new THREE.Group(); tap.position.set(-0.55, WORK.y, -0.5); s.add(tap); mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.25, 10), steelM, 0, 0.125, 0, tap); const sp = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.14, 10), steelM, 0, 0.25, 0.07, tap); sp.rotation.x = Math.PI / 2; }
      const iceBin = new THREE.Group(); iceBin.position.set(0.55, WORK.y, -0.37); s.add(iceBin);
      mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.16, 24, 1, true), std(0xc6cad0, 0.22, 0.9, { side: THREE.DoubleSide }), 0, 0.08, 0, iceBin);
      const iceM = new THREE.MeshPhysicalMaterial({ color: 0xeef6ff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.55, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false });
      for (let i = 0; i < 9; i++) { const c = mesh(box(0.03, 0.03, 0.03), iceM, Math.cos(i * 2.1) * 0.05, 0.14 + (i % 3) * 0.006, Math.sin(i * 2.1) * 0.05, iceBin); c.rotation.set(i, i * 0.7, i * 1.3); }
      // the sake warmer: an aluminium pot of water on a small gas ring, steaming; the flask goes in to warm
      const warm = new THREE.Group(); warm.position.set(-1.05, WORK.y, -0.37); s.add(warm);
      mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 20), std(0x222222, 0.5, 0.6), 0, 0.02, 0, warm);
      mesh(new THREE.TorusGeometry(0.06, 0.006, 6, 20), std(0x3060ff, 0, 0, { emissive: 0x3a6aff, emissiveIntensity: 1.4 }), 0, 0.045, 0, warm).rotation.x = Math.PI / 2; // (the ring's low blue flame)
      mesh(new THREE.CylinderGeometry(0.105, 0.1, 0.13, 28, 1, true), std(0xc9ccd0, 0.35, 0.8, { side: THREE.DoubleSide }), 0, 0.115, 0, warm);
      const water = mesh(new THREE.CircleGeometry(0.1, 28), new THREE.MeshPhysicalMaterial({ color: 0x9aa8b0, roughness: 0.05, transparent: true, opacity: 0.6, clearcoat: 1 }), 0, 0.165, 0, warm); water.rotation.x = -Math.PI / 2;
      const warmSteam = new THREE.Group(); warmSteam.position.set(0, 0.17, 0); warm.add(warmSteam);
      // the back shelf: three boards of bottles, the customers' own kept bottles with their names on tags at the necks,
      // the mama's sake in its big bottle; the maneki-neko; over all of it, the kamidana with its sakaki and paper
      const shelfM = std(0x3a2516, 0.6);
      const bottles = [];
      const R = rnd(13);
      const tagNames = ['久世', 'ハル', '田村', '佐藤', 'ミチ', '木下', '岡', '吉田', '松', 'ケン', '中島', '森'];
      const glassBottle = (col, op = 0.9) => new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.05, metalness: 0, transparent: true, opacity: op, clearcoat: 1, clearcoatRoughness: 0.05 });
      const bottleShapes = {
        sq: (h) => { const g = new THREE.BoxGeometry(0.075, h * 0.72, 0.075); g.translate(0, h * 0.36, 0); return g; },
        rd: (h) => { const pts = [[0, 0], [0.038, 0], [0.04, 0.01], [0.04, h * 0.64], [0.03, h * 0.72], [0.014, h * 0.8], [0.014, h], [0, h]].map(([r, y]) => new THREE.Vector2(r, y)); return new THREE.LatheGeometry(pts, 16); },
        tall: (h) => { const pts = [[0, 0], [0.05, 0], [0.052, 0.01], [0.052, h * 0.62], [0.035, h * 0.74], [0.016, h * 0.84], [0.016, h], [0, h]].map(([r, y]) => new THREE.Vector2(r, y)); return new THREE.LatheGeometry(pts, 18); },
      };
      const labelT = tex(256, 128, (c, w, h) => { c.fillStyle = '#efe6d2'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a1a10'; c.font = `700 44px ${BRUSH}`; c.textAlign = 'center'; c.fillText('夕暮', w * 0.25, 70); c.fillText('夜明', w * 0.75, 70); c.fillStyle = '#a3141a'; c.fillRect(0, h - 14, w, 6); });
      const labelM = std(0xffffff, 0.7, 0, { map: labelT });
      [1.27, 1.57, 1.87].forEach((y, row) => {
        mesh(box(W_ - 0.2, 0.025, 0.24), shelfM, 0, y, Z0 + 0.13, s);
        mesh(box(W_ - 0.2, 0.02, 0.02), std(0xffe0b0, 0.4, 0, { emissive: 0xffc078, emissiveIntensity: row === 0 ? 0.6 : 0.25 }), 0, y - 0.02, Z0 + 0.24, s); // (a strip of light under each board, warm)
        for (let x = -1.3; x < 1.28; x += 0.1 + R() * 0.04) {
          if (row === 2 && Math.abs(x) < 0.32) continue; // (the kamidana's place above the middle)
          const kind = R(), h = row === 2 ? 0.25 : 0.24 + R() * 0.06;
          const geo = kind < 0.4 ? bottleShapes.sq(h) : kind < 0.85 ? bottleShapes.rd(h) : bottleShapes.tall(h + 0.08);
          const col = [0x3a1c08, 0x22150a, 0x1a2a14, 0x4a2e10, 0x2a120a, 0xcfc8b8][Math.floor(R() * 6)]; // (amber, dark brown, green, clear: the glass of whisky, shochu and sake bottles)
          const bm = mesh(geo, glassBottle(col), x, y + 0.012, Z0 + 0.13 + (R() - 0.5) * 0.06, s); bm.rotation.y = R();
          mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 10), std(R() > 0.5 ? 0x1a1a1a : 0xb08a3a, 0.4, 0.6), x, y + 0.012 + (kind < 0.4 ? h * 0.72 + 0.03 : kind < 0.85 ? h : h + 0.08), bm.position.z, s);
          if (kind < 0.85 && R() < 0.9) { const lb = mesh(new THREE.PlaneGeometry(0.05, 0.05), labelM, x, y + 0.012 + h * 0.35, bm.position.z + (kind < 0.4 ? 0.0385 : 0.042), s); lb.material = labelM; }
          if (row < 2 && R() < 0.75) { // (a kept bottle: its owner's name on a tag on a string at the neck)
            const nm = tagNames[Math.floor(R() * tagNames.length)];
            const tt = tex(64, 128, (c, w, h_) => { c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, w, h_); c.fillStyle = '#1a120c'; c.font = `600 34px ${BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...nm].forEach((ch, j, a) => c.fillText(ch, w / 2, h_ / 2 + (j - (a.length - 1) / 2) * 38)); });
            const tg_ = mesh(new THREE.PlaneGeometry(0.026, 0.052), std(0xffffff, 0.8, 0, { map: tt, side: THREE.DoubleSide }), x + 0.012, y + 0.012 + h * 0.66, bm.position.z + 0.045, s); tg_.rotation.z = (R() - 0.5) * 0.4;
            bottles.push(tg_);
          }
          bottles.push(bm);
        }
      });
      { // the kamidana: a small shrine of plain wood on a shelf high in the middle of the back wall, its sakaki in two vases
        const k = new THREE.Group(); k.position.set(0, 1.9, Z0 + 0.12); s.add(k);
        const hin = std(0xd9c4a0, 0.7);
        mesh(box(0.56, 0.02, 0.22), hin, 0, 0, 0, k); mesh(box(0.22, 0.2, 0.14), hin, 0, 0.11, 0, k);
        const roof = mesh(new THREE.CylinderGeometry(0.0, 0.17, 0.08, 4, 1), std(0x8a7a5a, 0.7), 0, 0.25, 0, k); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.7);
        mesh(box(0.08, 0.12, 0.005), std(0xf6f0e0, 0.9), 0, 0.1, 0.071, k);
        for (const sx of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.07, 12), std(0xf2f0ea, 0.3), sx * 0.19, 0.045, 0.03, k); for (let i = 0; i < 6; i++) { const lf = mesh(new THREE.SphereGeometry(0.022, 8, 6), std(0x2c4a22, 0.6), sx * 0.19 + Math.sin(i * 2) * 0.02, 0.1 + i * 0.015, 0.03 + Math.cos(i * 2) * 0.015, k); lf.scale.set(0.6, 1.5, 0.3); lf.rotation.z = Math.sin(i) * 0.6; } }
        const rope = mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 24, Math.PI), std(0xd8c490, 0.9), 0, 0.02, 0.115, k); rope.rotation.z = Math.PI; rope.scale.set(0.95, 0.12, 1);
        for (let i = 0; i < 4; i++) mesh(new THREE.PlaneGeometry(0.03, 0.09), std(0xffffff, 0.9, 0, { side: THREE.DoubleSide }), -0.21 + i * 0.14, -0.04, 0.12, k); // (the zigzag papers, shide)
      }
      { // the maneki-neko on the lowest board, by the till, its left paw up
        const c = new THREE.Group(); c.position.set(1.12, 1.285, Z0 + 0.15); s.add(c); const w = std(0xf6f2ea, 0.25, 0, { clearcoat: 1 });
        mesh(new THREE.SphereGeometry(0.045, 16, 12), w, 0, 0.045, 0, c).scale.set(1, 1.1, 0.85);
        mesh(new THREE.SphereGeometry(0.038, 16, 12), w, 0, 0.115, 0.005, c);
        for (const sx of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.014, 0.028, 4), w, sx * 0.024, 0.15, 0, c); e.rotation.z = -sx * 0.3; }
        const paw = mesh(new THREE.SphereGeometry(0.014, 10, 8), w, 0.04, 0.14, 0.02, c); c.userData.paw = paw;
        mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 18), std(0xc42a24, 0.5), 0, 0.09, 0.01, c).rotation.x = Math.PI / 2.4;
        mesh(new THREE.SphereGeometry(0.009, 8, 6), std(0xd9a830, 0.3, 1), 0, 0.075, 0.035, c);
        for (const sx of [-1, 1]) mesh(new THREE.SphereGeometry(0.005, 6, 4), std(0x111111, 0.3), sx * 0.014, 0.12, 0.034, c);
      }
      // the menu: strips of paper on the left wall, brushed by the mama's hand, each a dish or a drink and its price
      const strips = [['ハイボール', '七〇〇'], ['熱燗・ぬる燗', '七〇〇'], ['瓶ビール', '七〇〇'], ['焼酎', '六〇〇'], ['おでん', '五〇〇'], ['ぬか漬け', '四〇〇'], ['お通し', '五〇〇']];
      strips.forEach(([nm, pr], i) => {
        const t = tex(64, 320, (c, w, h) => { c.fillStyle = i === 6 ? '#fff1c8' : '#fbf6ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a120c'; c.font = `600 ${nm.length > 5 ? 30 : 36}px ${BRUSH}`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...nm].forEach((ch, j) => c.fillText(ch, w / 2, 26 + j * (nm.length > 5 ? 31 : 38))); c.fillStyle = '#7a1c1c'; c.font = `600 22px ${BRUSH}`; [...pr].forEach((ch, j) => c.fillText(ch, w / 2, h - 80 + j * 24)); });
        const q = mesh(new THREE.PlaneGeometry(0.075, 0.37), std(0xffffff, 0.9, 0, { map: t }), -W_ / 2 + 0.006, 1.68 + (i % 2) * 0.012, 0.95 - i * 0.12, s); q.rotation.y = Math.PI / 2; q.rotation.z = (i % 3 - 1) * 0.012;
      });
      { // the calendar and a photograph, pinned on the right wall by the stair's curtain; the curtain over the way up
        const cal = tex(256, 360, (c, w, h) => { c.fillStyle = '#f7f3ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a1c1c'; c.font = `700 70px ${JPS}`; c.textAlign = 'center'; c.fillText('12', w / 2, 80); c.fillStyle = '#333'; c.font = `500 18px ${JPS}`; for (let i = 0; i < 31; i++) c.fillText(String(i + 1), 30 + (i % 7) * 33, 130 + Math.floor(i / 7) * 42); });
        const q = mesh(new THREE.PlaneGeometry(0.26, 0.36), std(0xffffff, 0.9, 0, { map: cal }), W_ / 2 - 0.006, 1.55, 0.95, s); q.rotation.y = -Math.PI / 2;
        const ph = tex(160, 120, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#c9b089'); g.addColorStop(1, '#6a5238'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#3a2a1c'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(30 + i * 33, 60, 12, 0, 7); c.fill(); c.fillRect(20 + i * 33, 70, 20, 40); } c.strokeStyle = '#f4efe4'; c.lineWidth = 8; c.strokeRect(0, 0, w, h); }); // (the mama and her regulars, years ago, faded)
        const pq = mesh(new THREE.PlaneGeometry(0.16, 0.12), std(0xffffff, 0.8, 0, { map: ph }), W_ / 2 - 0.006, 1.6, 0.55, s); pq.rotation.y = -Math.PI / 2; pq.rotation.z = 0.04;
        const curT = tex(256, 256, (c, w, h) => { c.fillStyle = '#2a3650'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1); c.strokeStyle = '#e8e0cc'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, h * 0.45, 46, 0, 7); c.stroke(); });
        for (let i = 0; i < 2; i++) { const cq = mesh(new THREE.PlaneGeometry(0.3, 0.9), std(0xffffff, 0.9, 0, { map: curT, side: THREE.DoubleSide }), W_ / 2 - 0.02, 1.6, -0.62 + i * 0.31, s); cq.rotation.y = -Math.PI / 2; }
      }
      // the front wall and its door: wood leaves with glass, the lane beyond (its lanterns red and blurred), the noren's
      // back hanging outside; a coat hook rail over the stools' backs; an umbrella stand by the door
      const laneT = tex(512, 512, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#120c12'); gr.addColorStop(0.6, '#231518'); gr.addColorStop(1, '#2e2422'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        c.fillStyle = '#1a1210'; c.fillRect(0, 40, w * 0.22, 380); c.fillRect(w * 0.78, 40, w * 0.22, 380); // (the fronts across the lane)
        for (const [x, y, r, col] of [[90, 150, 38, '255,70,50'], [420, 170, 34, '255,90,60'], [256, 120, 26, '255,200,140'], [60, 300, 24, '255,220,170'], [470, 320, 30, '255,80,55']]) { const g = c.createRadialGradient(x, y, 2, x, y, r * 2.2); g.addColorStop(0, `rgba(${col},0.95)`); g.addColorStop(0.4, `rgba(${col},0.45)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4); }
        c.fillStyle = 'rgba(255,150,110,0.16)'; c.fillRect(0, 440, w, 72); // (the wet paving, lit)
      });
      const laneM = new THREE.MeshBasicMaterial({ map: laneT, color: 0xc8b8b0 });
      const DOOR = { x: 0.85, w: 1.0, h: 1.85 };
      const doorLeaves = [];
      const woodDk = std(0x3a2416, 0.65);
      mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.h), laneM, DOOR.x, DOOR.h / 2, Z1 + 0.06, s).rotation.y = Math.PI;
      const frostIn = new THREE.MeshPhysicalMaterial({ color: 0xe9ddc9, roughness: 0.7, transparent: true, opacity: 0.85, emissive: 0x3a1a12, emissiveIntensity: 0.5 });
      const clearIn = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false });
      for (const sx of [-1, 1]) {
        const l = new THREE.Group(); l.position.set(DOOR.x + sx * DOOR.w / 4, 0, Z1 - 0.02 + (sx > 0 ? 0.015 : 0)); s.add(l);
        mesh(new THREE.PlaneGeometry(DOOR.w / 2, DOOR.h * 0.5), clearIn, 0, DOOR.h * 0.7, 0, l).rotation.y = Math.PI;
        mesh(new THREE.PlaneGeometry(DOOR.w / 2, DOOR.h * 0.4), frostIn, 0, DOOR.h * 0.24, 0, l).rotation.y = Math.PI;
        for (const y of [0.02, DOOR.h * 0.45, DOOR.h - 0.03]) mesh(box(DOOR.w / 2, 0.04, 0.03), woodDk, 0, y, 0, l);
        for (let k = 0; k < 4; k++) mesh(box(0.012, DOOR.h * 0.5, 0.02), woodDk, -DOOR.w / 4 + (k + 0.5) * DOOR.w / 8, DOOR.h * 0.7, -0.004, l);
        for (const x of [-DOOR.w / 4 + 0.015, DOOR.w / 4 - 0.015]) mesh(box(0.03, DOOR.h, 0.03), woodDk, x, DOOR.h / 2, 0, l);
        doorLeaves.push(l);
      }
      wall(W_ / 2 + DOOR.x - DOOR.w / 2, H_, (-W_ / 2 + DOOR.x - DOOR.w / 2) / 2, H_ / 2, Z1, Math.PI, plaster);
      wall(W_ / 2 - DOOR.x - DOOR.w / 2, H_, (W_ / 2 + DOOR.x + DOOR.w / 2) / 2, H_ / 2, Z1, Math.PI, plaster);
      wall(DOOR.w, H_ - DOOR.h, DOOR.x, (H_ + DOOR.h) / 2, Z1, Math.PI, plaster);
      // the window beside the door: frosted, a pane of it clear, the lane's red through it
      const winM = new THREE.MeshBasicMaterial({ map: laneT, color: 0x9a8a84 });
      mesh(new THREE.PlaneGeometry(0.9, 0.62), winM, -0.55, 1.5, Z1 - 0.005, s).rotation.y = Math.PI;
      for (const [w, h, x, y] of [[0.96, 0.04, -0.55, 1.83], [0.96, 0.04, -0.55, 1.17], [0.04, 0.66, -1.03, 1.5], [0.04, 0.66, -0.07, 1.5], [0.03, 0.62, -0.55, 1.5]]) mesh(box(w, h, 0.04), woodDk, x, y, Z1 - 0.02, s);
      // the rain on the door's and the window's glass, when it rains: drops that sit and drops that run
      const drops = tex(256, 320, (c, w, h) => { const r = rnd(5); for (let i = 0; i < 170; i++) { const x = r() * w, y = r() * h, rr = 1 + r() * 3; c.fillStyle = 'rgba(255,220,200,0.45)'; c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(x - rr * 0.3, y - rr * 0.35, rr * 0.35, 0, 7); c.fill(); } });
      const runs = tex(256, 512, (c, w, h) => { const r = rnd(9); for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, l = 30 + r() * 120; const gr = c.createLinearGradient(x, y, x, y + l); gr.addColorStop(0, 'rgba(255,230,210,0)'); gr.addColorStop(1, 'rgba(255,230,210,0.5)'); c.strokeStyle = gr; c.lineWidth = 1.6 + r() * 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 6, y + l); c.stroke(); } });
      runs.wrapT = THREE.RepeatWrapping;
      const dropM = new THREE.MeshBasicMaterial({ map: drops, transparent: true, depthWrite: false, opacity: 0 }), runM = new THREE.MeshBasicMaterial({ map: runs, transparent: true, depthWrite: false, opacity: 0 });
      for (const [m, dz] of [[dropM, -0.008], [runM, -0.01]]) { mesh(new THREE.PlaneGeometry(0.9, 0.62), m, -0.55, 1.5, Z1 + dz, s).rotation.y = Math.PI; mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.h * 0.5), m, DOOR.x, DOOR.h * 0.7, Z1 - 0.035 + dz, s).rotation.y = Math.PI; }
      const umb = new THREE.Group(); umb.position.set(DOOR.x - DOOR.w / 2 - 0.2, 0, Z1 - 0.2); s.add(umb);
      mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.42, 16, 1, true), std(0x6a6a64, 0.5, 0.5, { side: THREE.DoubleSide }), 0, 0.21, 0, umb);
      const wetUmb = [];
      for (let i = 0; i < 2; i++) { const u = mesh(new THREE.ConeGeometry(0.05, 0.75, 8, 1, true), new THREE.MeshPhysicalMaterial({ color: i ? 0xe8eef2 : 0x1d2a44, roughness: 0.2, clearcoat: 1, transparent: !!i, opacity: i ? 0.55 : 1, side: THREE.DoubleSide }), (i - 0.5) * 0.06, 0.55, 0, umb); u.rotation.z = Math.PI + (i - 0.5) * 0.15; wetUmb.push(u); }
      mesh(box(W_ - 0.4, 0.03, 0.03), woodDk, -0.3, 1.78, Z1 - 0.04, s); // (the coat rail)
      for (let i = 0; i < 6; i++) mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6), brass, SEATS[i], 1.75, Z1 - 0.08, s).rotation.x = Math.PI / 2;
      // the stools: round seats of oxblood vinyl, buttoned, on black steel legs with a ring for the feet
      const vinyl = new THREE.MeshPhysicalMaterial({ color: 0x5a1a18, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3 });
      const blk = std(0x1a1a1c, 0.4, 0.7);
      for (const x of SEATS) {
        const st = mesh(new THREE.CylinderGeometry(0.165, 0.155, 0.075, 28), vinyl, x, STOOL - 0.0375, 0.55, s);
        mesh(new THREE.TorusGeometry(0.155, 0.018, 8, 28), vinyl, 0, 0.03, 0, st).rotation.x = Math.PI / 2;
        mesh(new THREE.CylinderGeometry(0.03, 0.03, STOOL - 0.075, 10), blk, x, (STOOL - 0.075) / 2, 0.55, s);
        mesh(new THREE.TorusGeometry(0.12, 0.009, 6, 24), blk, x, 0.24, 0.55, s).rotation.x = Math.PI / 2;
        mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.025, 24), blk, x, 0.0125, 0.55, s);
      }
      // the lamps: a white paper lantern over the counter's middle, two bulbs in enamel shades at its ends; their light
      // warm and low, the walls going dark into the corners
      const shadeM = new THREE.MeshStandardMaterial({ color: 0x6a5a48, emissive: 0xffb060, emissiveIntensity: 0.55, roughness: 0.95 }); // (one-sided: the bulb inside lights only the paper's inner face, which is not drawn; the paper glows by its own light, as lit paper reads)
      const pend = new THREE.Group(); pend.position.set(-0.15, H_, 0.05); s.add(pend);
      mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.2, 6), std(0x111111), 0, -0.1, 0, pend);
      const paper = mesh(lanternGeo(0.13, 0.3), shadeM, 0, -0.36, 0, pend); // (hung short, over the heads at the counter)
      for (const y of [0.17, -0.17]) mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 16), std(0x1a1a1a, 0.6), 0, y, 0, paper);
      const lamps = [];
      { const L = new THREE.PointLight(0xffb060, 4.2, 4.5, 2); L.position.set(0, -0.36, 0); pend.add(L); lamps.push(L); } // (the bulb at the lantern's heart)
      const enamel = std(0x1d2a22, 0.35, 0.3, { side: THREE.DoubleSide });
      for (const x of [-1.05, 0.85]) {
        mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.4, 6), std(0x111111), x, H_ - 0.2, -0.12, s);
        mesh(new THREE.ConeGeometry(0.11, 0.08, 24, 1, true), enamel, x, H_ - 0.44, -0.12, s);
        mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffc27a, emissiveIntensity: 3 }), x, H_ - 0.49, -0.12, s);
        const L = new THREE.PointLight(0xffa850, 2.2, 2.8, 2); L.position.set(x, H_ - 0.52, -0.12); s.add(L); lamps.push(L);
      }
      const shelfL = new THREE.PointLight(0xffc07a, 1.4, 1.8, 2); shelfL.position.set(0, 1.3, Z0 + 0.5); s.add(shelfL);
      const doorL = new THREE.PointLight(0xff6a4a, 0.4, 2.4, 2); doorL.position.set(DOOR.x, 1.4, Z1 - 0.3); s.add(doorL); // (the lane's lanterns through the door, red)
      // the TV on its bracket in the corner, sound down, the late news's glow
      const tvT = tex(256, 144, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#203a5a'); g.addColorStop(1, '#5a7a9a'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(0, h - 26, w, 26); c.fillStyle = '#1a2a40'; c.fillRect(10, h - 20, 120, 14); c.fillStyle = '#e8d0a0'; c.beginPath(); c.arc(170, 60, 26, 0, 7); c.fill(); });
      const tvM = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tvT, emissiveIntensity: 0.55 });
      const tv = mesh(box(0.42, 0.26, 0.05), [blk, blk, blk, blk, tvM, blk], -1.15, 1.98, 1.15, s); tv.rotation.y = Math.PI * 0.82;
      // the till on the shelf's end, the mama's note on the counter, the envelope under the till
      const till = mesh(box(0.22, 0.12, 0.2), std(0x3a3a3c, 0.4, 0.3), 1.18, 0.86 + 0.06, -0.37, s);
      const noteT = tex(256, 320, (c, w, h) => { c.fillStyle = '#fbf8f0'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,110,160,0.25)'; for (let y = 40; y < h; y += 30) { c.beginPath(); c.moveTo(10, y); c.lineTo(w - 10, y); c.stroke(); } c.fillStyle = '#1b2a4a'; c.font = `500 22px ${BRUSH}`; ['ハイボール', ' 氷・ウイスキー・ソーダ', ' 混ぜるのは一回だけ', '久世さん ぬる燗', 'ハルに歌わせないこと', '', '　　　　　　キヨ'].forEach((l, i) => c.fillText(l, 16, 34 + i * 30)); });
      const note = mesh(new THREE.PlaneGeometry(0.13, 0.16), std(0xffffff, 0.9, 0, { map: noteT }), 0.85, TOP + 0.002, -0.05, s); note.rotation.x = -Math.PI / 2; note.rotation.z = 0.2;
      // what is made: kept here and moved by the phases (glass, flask, towel, dish, the spoon, the bottles)
      // (the environment as a reflection only: what the glass, the bottles, the steel and the clear coats mirror, a third as
      // strong on the matt things, so that the lamps light the room and its corners go dark)
      s.traverse(m => { if (!m.isMesh) return; for (const q of [].concat(m.material)) if (q && 'envMapIntensity' in q) q.envMapIntensity = q.transparent ? 1.3 : q.clearcoat || q.metalness > 0.5 ? 0.8 : 0.22; });
      return { s, envRT, cam, lamps, pend, shelfL, doorL, bottles, iceBin, iceM, warm, water, warmSteam, dropM, runM, runs, doorLeaves, DOOR, wetUmb, note, till, tv, tvM,
        seats: [], served: [], steam: [], tools: makeTools(s, iceM), Z0, Z1, H_ };
    }

    // the things in your hands: the highball glass and what goes into it, the bar spoon, the whisky and the soda, the sake's
    // flask and its cup, the hot towel on its tray, the small dish
    function makeTools(s, iceM) {
      const t = {};
      const glassM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide, depthWrite: false });
      // the highball glass: a straight thin tumbler 6.4 cm across, 14.5 cm tall, its base thick
      const G = new THREE.Group(); G.name = 'highball'; G.visible = false; s.add(G);
      const prof = [[0, 0], [0.032, 0], [0.033, 0.004], [0.034, 0.145], [0.0315, 0.145], [0.0305, 0.012], [0, 0.012]].map(([r, y]) => new THREE.Vector2(r, y));
      mesh(new THREE.LatheGeometry(prof, 40), glassM, 0, 0, 0, G);
      const liqM = new THREE.MeshPhysicalMaterial({ color: 0xc88a32, roughness: 0.05, transparent: true, opacity: 0.6, clearcoat: 0.8, depthWrite: false });
      const liq = mesh(new THREE.CylinderGeometry(0.0302, 0.0302, 1, 32, 1), liqM, 0, 0.012, 0, G); liq.geometry.translate(0, 0.5, 0); liq.scale.y = 0.0001;
      const top = mesh(new THREE.CircleGeometry(0.0302, 32), new THREE.MeshPhysicalMaterial({ color: 0xf0c070, roughness: 0.02, transparent: true, opacity: 0.45, clearcoat: 1, depthWrite: false }), 0, 0.012, 0, G); top.rotation.x = -Math.PI / 2; top.visible = false;
      const ice = [];
      for (let i = 0; i < 3; i++) { const c = mesh(new THREE.BoxGeometry(0.036, 0.034, 0.034), iceM, 0, 0.3, 0, G); c.visible = false; ice.push(c); }
      const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0012, 6, 4), new THREE.MeshBasicMaterial({ color: 0xfff8e8, transparent: true, opacity: 0.7, depthWrite: false }), 60);
      bub.count = 0; G.add(bub); const bubs = []; for (let i = 0; i < 60; i++) bubs.push({ a: Math.random() * 6.28, r: Math.random() * 0.026, y: Math.random(), v: 0.6 + Math.random() * 0.8 });
      Object.assign(t, { G, liq, liqM, top, ice, bub, bubs });
      // the spoon: a long twisted shaft, a small bowl at its foot
      const spoon = new THREE.Group(); spoon.visible = false; s.add(spoon);
      const steel = std(0xd8dce2, 0.18, 1);
      const sh = new THREE.CylinderGeometry(0.0022, 0.0022, 0.27, 6, 24); { const p = sh.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = y * 120; const x = p.getX(i), z = p.getZ(i); p.setX(i, x * Math.cos(a) - z * Math.sin(a) * 0.6); p.setZ(i, x * Math.sin(a) + z * Math.cos(a) * 0.6); } sh.computeVertexNormals(); }
      mesh(sh, steel, 0, 0.135, 0, spoon);
      const bowlS = mesh(new THREE.SphereGeometry(0.008, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel, 0, 0.0, 0, spoon); bowlS.scale.set(1, 0.4, 1.6);
      mesh(new THREE.SphereGeometry(0.004, 8, 6), steel, 0, 0.272, 0, spoon);
      t.spoon = spoon;
      // the whisky: a squat square bottle, amber, its paper label of this game's own; the soda: a small round bottle
      const wb = new THREE.Group(); wb.visible = false; s.add(wb);
      const wbM = new THREE.MeshPhysicalMaterial({ color: 0x9a5a18, roughness: 0.06, transparent: true, opacity: 0.85, clearcoat: 1 });
      mesh(box(0.085, 0.17, 0.085), wbM, 0, 0.085, 0, wb);
      const neck = new THREE.LatheGeometry([[0.042, 0], [0.03, 0.02], [0.015, 0.04], [0.015, 0.07], [0, 0.07]].map(([r, y]) => new THREE.Vector2(r, y)), 14); mesh(neck, wbM, 0, 0.17, 0, wb);
      mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.02, 12), std(0x1a1410, 0.4), 0, 0.245, 0, wb);
      const wlab = tex(256, 256, (c, w, h) => { c.fillStyle = '#efe4c8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7a1c1c'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20); c.fillStyle = '#1a120c'; c.font = `700 64px ${BRUSH}`; c.textAlign = 'center'; c.fillText('夕暮', w / 2, 110); c.font = `500 22px ${JPS}`; c.fillText('BLENDED WHISKY', w / 2, 160); c.fillText('YŪGURE', w / 2, 196); });
      mesh(new THREE.PlaneGeometry(0.07, 0.07), std(0xffffff, 0.7, 0, { map: wlab }), 0, 0.08, 0.0431, wb);
      const sb = new THREE.Group(); sb.visible = false; s.add(sb);
      const sbM = new THREE.MeshPhysicalMaterial({ color: 0xcfe8df, roughness: 0.04, transparent: true, opacity: 0.45, clearcoat: 1 });
      const sprof = [[0, 0], [0.028, 0], [0.029, 0.01], [0.029, 0.11], [0.02, 0.14], [0.012, 0.16], [0.012, 0.18], [0, 0.18]].map(([r, y]) => new THREE.Vector2(r, y));
      mesh(new THREE.LatheGeometry(sprof, 18), sbM, 0, 0, 0, sb);
      mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 12), std(0xc8a040, 0.3, 1), 0, 0.184, 0, sb);
      const stream = mesh(new THREE.CylinderGeometry(0.0018, 0.0026, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xd09040, transparent: true, opacity: 0.7, depthWrite: false }), 0, 0, 0, s); stream.visible = false;
      Object.assign(t, { wb, sb, stream });
      // the sake: a white flask with a blue line round its shoulder, a small cup to go with it
      const tok = new THREE.Group(); tok.visible = false; s.add(tok);
      const por = new THREE.MeshPhysicalMaterial({ color: 0xf3efe6, roughness: 0.25, clearcoat: 0.8 });
      const tprof = [[0, 0], [0.03, 0], [0.032, 0.005], [0.04, 0.04], [0.042, 0.065], [0.035, 0.095], [0.016, 0.12], [0.012, 0.15], [0.017, 0.16], [0.012, 0.16], [0.01, 0.13], [0, 0.13]].map(([r, y]) => new THREE.Vector2(r, y));
      mesh(new THREE.LatheGeometry(tprof, 28), por, 0, 0, 0, tok);
      mesh(new THREE.TorusGeometry(0.039, 0.0018, 6, 28), std(0x2a4a8a, 0.4), 0, 0.083, 0, tok).rotation.x = Math.PI / 2;
      const cup = new THREE.Group(); cup.visible = false; s.add(cup);
      const cprof = [[0, 0], [0.016, 0], [0.017, 0.004], [0.026, 0.03], [0.024, 0.03], [0.014, 0.008], [0, 0.008]].map(([r, y]) => new THREE.Vector2(r, y));
      mesh(new THREE.LatheGeometry(cprof, 24), por, 0, 0, 0, cup);
      const sakeTop = mesh(new THREE.CircleGeometry(0.021, 20), new THREE.MeshPhysicalMaterial({ color: 0xf6eccd, roughness: 0.02, transparent: true, opacity: 0.6, clearcoat: 1 }), 0, 0.022, 0, cup); sakeTop.rotation.x = -Math.PI / 2; sakeTop.visible = false;
      mesh(new THREE.TorusGeometry(0.008, 0.0015, 6, 18), std(0x2a4a8a, 0.4), 0, 0.0085, 0, cup).rotation.x = Math.PI / 2; // (the blue rings in the cup's bottom, the janome)
      Object.assign(t, { tok, cup, sakeTop });
      // the oshibori: a white towel rolled, hot, on a small bamboo tray
      const osh = new THREE.Group(); osh.visible = false; s.add(osh);
      const towT = tex(64, 64, (c, w, h) => { c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.05)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 2); }, [3, 2]);
      const roll = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 16), std(0xffffff, 0.95, 0, { map: towT }), 0, 0.024, 0, osh); roll.rotation.z = Math.PI / 2;
      mesh(box(0.15, 0.006, 0.06), std(0xb89a62, 0.7), 0, 0.003, 0, osh);
      const oshSteam = new THREE.Group(); oshSteam.position.y = 0.04; osh.add(oshSteam);
      Object.assign(t, { osh, oshSteam });
      // the small dish: a square plate of dark glaze, and on it what the mama made this afternoon
      const dish = new THREE.Group(); dish.visible = false; s.add(dish);
      mesh(box(0.1, 0.012, 0.1), new THREE.MeshPhysicalMaterial({ color: 0x2a2420, roughness: 0.3, clearcoat: 0.8 }), 0, 0.006, 0, dish);
      const daikon = new THREE.Group(); dish.add(daikon);
      for (let i = 0; i < 3; i++) { const d_ = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 20), std(0xc99a5a, 0.45, 0, { emissive: 0x2a1404, emissiveIntensity: 0.2 }), (i - 1) * 0.026, 0.022, (i % 2) * 0.012, daikon); d_.rotation.x = 0.1; }
      mesh(new THREE.SphereGeometry(0.005, 8, 6), std(0xd9b020, 0.5), 0.03, 0.033, -0.02, daikon); // (a dab of mustard)
      const eda = new THREE.Group(); dish.add(eda);
      const podG = new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.0055, 0.03, 4, 8) : new THREE.CylinderGeometry(0.0055, 0.0055, 0.04, 8);
      for (let i = 0; i < 14; i++) { const p_ = mesh(podG, std(0x7aa83a, 0.5), Math.cos(i * 2.4) * 0.025, 0.02 + (i % 3) * 0.006, Math.sin(i * 2.4) * 0.025, eda); p_.rotation.set(Math.PI / 2, i * 0.9, 0.3); }
      Object.assign(t, { dish, daikon, eda });
      return t;
    }

    // the people: the customer in the doorway and on the stool, made as they come in (or a frame or two after, their
    // bodies loading); a regular as themselves where their own character can come, else one of the city's cast
    function personFor(c) {
      const C = CAST[c.id];
      if (c.rig != null || !o.person) return;
      let r = null;
      const used = new Set((on.seated || []).filter(q => q !== c && q.rig).map(q => q.rig.character)); // (two people of one night never one body,
      if (window.OELocals) for (const L of OELocals.CAST) if (!(C.look && C.look.character === L.character)) used.add(L.character); // and a stranger never in a regular's)
      try { r = o.person(C.sex, C.k + book.nights, C.look || null); } catch (e) { console.warn('nonbei: no body for', c.id, e); r = false; }
      for (let j = 1; j < 8 && r && !r.pending && used.has(r.character) && !C.look; j++) { try { r = o.person(C.sex, C.k + book.nights + j); } catch (e) { r = false; } }
      // (their own character not come in about thirty seconds of frames: one of the cast stands for them, never one who sat
      // on a stool earlier tonight)
      if (!r && (c.tries = (c.tries || 0) + 1) > 600 && C.look) {
        for (let j = 1; j < 12 && !r; j++) { let q = null; try { q = o.person(C.sex, C.k + 3 * j + c.seat); } catch (e) { q = false; } if (q && !q.pending && !used.has(q.character)) r = q; }
      }
      if (r && !r.pending) {
        c.rig = r; room.s.add(r.root);
        r.root.position.set(SEATS[c.seat], 0, 0.55 + 0.05); r.root.rotation.y = Math.PI; // (on the stool, facing the counter)
        r.legRake = 0.15; r.seatH = STOOL;
        r.root.visible = c.in;
      }
    }

    // ---------------------------------------------------------------- the night
    // phases: 'shutter' (in the lane, the shutter to raise), 'lantern', 'enter' (the fade in), 'wait' (a moment alone, the
    // counter wiped), 'arrive', 'towel', 'order', 'dish', then the drink ('ice', 'chill', 'whisky', 'soda', 'lift'; or
    // 'flask', 'warm'), 'served', 'talk', 'ask', 'pay', 'leave', then 'train' between, 'last', 'close' (the fade out),
    // 'down' (the shutter, in the lane), 'pay' (the envelope), out
    function enter() {
      if (on) return;
      const list = nightOf(book.nights);
      on = { phase: 'shutter', t: 0, cam: null, n: -1, list, c: null, hour: '18:50', takings: 0, tips: 0, trained: 0, nextTrain: 50 + Math.random() * 30, shake: 0, step: 0, warmth: 0, view: 0, quality: null, rain: o.rain ? o.rain() : 0 };
      o.ui.mode(true);
      o.ui.head(D('name'), tr('bar.open.head'));
      o.ui.say(tr('bar.say.shutter'));
      o.ui.buttons([{ label: tr('bar.btn.shutter'), key: 'E', primary: true, act: raise }, { label: tr('bar.btn.not'), key: 'Esc', act: () => { on = null; o.ui.mode(false); if (o.done) o.done(); } }]);
      shutTo(0);
    }
    function raise() {
      if (!on || on.phase !== 'shutter') return;
      on.phase = 'raising'; on.t = 0; o.ui.buttons([]); o.ui.say('');
      if (A.toy) A.toy('shutter');
    }
    function light() {
      if (!on || on.phase !== 'lantern') return;
      on.phase = 'lighting'; on.t = 0; o.ui.buttons([]);
      if (A.toy) A.toy('lamp');
    }
    function goIn() {
      on.phase = 'enter'; on.t = 0; o.ui.fade(true); o.ui.say(''); o.ui.buttons([]);
      if (A.toy) A.toy('slide');
    }
    function inside() {
      if (!room) room = makeRoom();
      on.rain = o.rain ? o.rain() : 0;
      const wet = on.rain > 0.05;
      room.dropM.opacity = wet ? 0.85 : 0; room.runM.opacity = wet ? 0.7 : 0; room.wetUmb.forEach(u => { u.visible = wet; });
      room.warmSteamFx = room.warmSteamFx || steam(room.warmSteam, 12, 0.08, 0.6, 1.4);
      o.ui.fade(false);
      on.phase = 'wait'; on.t = 0; on.hour = '19:00';
      o.ui.head(D('name'), on.hour);
      o.ui.say(tr('bar.say.note'));
      o.ui.buttons([{ label: tr('bar.btn.ready'), key: 'E', primary: true, act: next }, { label: tr('bar.btn.close'), key: 'Esc', act: lastOrders }]);
    }
    // the next customer in, or the night's end
    function next() {
      if (!on) return;
      on.n++;
      if (on.n >= on.list.length) { lastOrders(); return; }
      const id = on.list[on.n];
      const used = new Set((on.seated || []).map(c => c.seat));
      const pref = [3, 1, 4, 2, 0, 5].filter(i => !used.has(i));
      on.c = { id, seat: pref[0], in: false, rig: null, warm: 0, picks: [], made: null };
      on.quality = null; on.made = null;
      on.seated = (on.seated || []).concat([on.c]);
      on.hour = HOURS[on.n] || on.hour;
      on.phase = 'arrive'; on.t = 0; on.step = 0;
      o.ui.head(D('name'), on.hour); o.ui.say(''); o.ui.buttons([]);
      if (A.toy) { A.toy('slide'); setTimeout(() => A.toy && A.toy('bell'), 120); }
    }
    const who = () => (on && on.c ? D(`${on.c.id}.name`) : '');
    // a line said, with "go on" to the next (or a choice when the step asks one)
    function sayLine(text, then, label) {
      o.ui.head(who(), on.hour);
      o.ui.say(text);
      o.ui.buttons([{ label: label || tr('bar.btn.listen'), key: 'E', primary: true, act: () => { if (on && on.phase !== 'leave') then(); } }]);
    }
    function greet() {
      const c = on.c, C = CAST[c.id], k = localsKeep()[c.id] || {};
      on.phase = 'greet'; on.t = 0;
      let line;
      if (C.regular) {
        const heard = k.heard || {};
        if ((book.served[c.id] || 0) > 0) line = D(`${c.id}.hello.bar`, { said: book.said[c.id] ? D(`${c.id}.re.${book.said[c.id]}.short`) : '' });
        else if (c.id === 'kuze' && heard.wife) line = D('kuze.hello.wife');
        else if (c.id === 'haru' && heard.line) line = D('haru.hello.line');
        else if (k.met) line = D(`${c.id}.hello.met`);
        else line = D(`${c.id}.hello.new`);
      } else line = D(`${c.id}.hello`);
      o.ui.head(who(), on.hour); o.ui.say(line);
      o.ui.buttons([{ label: tr('bar.btn.towel'), key: 'E', primary: true, act: towel }]);
    }
    function towel() {
      if (!on || on.phase !== 'greet') return;
      const t = room.tools; t.osh.visible = true; t.osh.position.set(SEATS[on.c.seat] + 0.12, TOP, 0.08); t.osh.rotation.y = 0.2;
      t.oshFx = t.oshFx || steam(t.oshSteam, 8, 0.04, 0.9, 0.5);
      if (A.toy) A.toy('towel');
      on.phase = 'order'; on.t = 0;
      const C = CAST[on.c.id];
      o.ui.head(who(), on.hour);
      o.ui.say(D(`${on.c.id}.order`, { kan: C.kan ? D(`kan.${C.kan}`) : '' }));
      o.ui.buttons([{ label: tr('bar.btn.dish'), key: 'E', primary: true, act: dish }]);
    }
    function dish() {
      if (!on || on.phase !== 'order') return;
      const t = room.tools, C = CAST[on.c.id];
      t.dish.visible = true; t.daikon.visible = C.otoshi === 'daikon'; t.eda.visible = C.otoshi === 'edamame';
      t.dish.position.set(SEATS[on.c.seat] - 0.1, TOP, 0.02); t.dish.rotation.y = 0.15;
      if (A.toy) A.toy('dish');
      if (C.order === 'highball') startHighball(); else startSake();
    }

    // ---- a highball: the glass filled with ice, stirred cold and the melt poured off, whisky to the first line, soda down
    // the spoon to the second, one lift. Each a press; the pours stopped by a press, at the line or near it
    const HB = { ice: 0.015, whisky: 0.042, soda: 0.128, brim: 0.142 }; // (heights in the glass: the whisky's line with the ice in, about 30 ml; the soda's, four to one)
    function startHighball() {
      const t = room.tools;
      on.phase = 'ice'; on.t = 0; on.made = { kind: 'highball', w: 0, s: 0, ice: 0 };
      t.G.visible = true; t.G.position.set(WORK.x, WORK.y, WORK.z); t.G.rotation.set(0, 0, 0);
      t.liq.scale.y = 0.0001; t.top.visible = false; t.ice.forEach(c => { c.visible = false; }); t.bub.count = 0; t.liqM.color.setHex(0xc88a32); t.liqM.opacity = 0.6;
      o.ui.head(tr('bar.make.highball'), on.hour);
      o.ui.say(tr('bar.say.ice'));
      o.ui.buttons([{ label: tr('bar.btn.ice'), key: 'E', primary: true, act: addIce }]);
    }
    function addIce() {
      if (!on || on.phase !== 'ice' || on.made.ice >= 3 || on.iceT > 0) return;
      const i = on.made.ice++; on.iceT = 0.35;
      const c = room.tools.ice[i]; c.visible = true; c.position.set((i - 1) * 0.006, 0.2, (i % 2 ? 1 : -1) * 0.004); c.rotation.set(i * 0.7, i * 1.3, i * 0.4); c.userData.v = 0;
      c.userData.rest = 0.012 + 0.017 + i * 0.033;
      if (A.toy) A.toy('ice', 1 + i * 0.06);
      if (on.made.ice >= 3) { o.ui.buttons([]); setTimeout(() => { if (on && on.phase === 'ice') { on.phase = 'chill'; o.ui.say(tr('bar.say.chill')); o.ui.buttons([{ label: tr('bar.btn.stir'), key: 'E', primary: true, act: chill }]); } }, 600); }
    }
    function chill() {
      if (!on || on.phase !== 'chill' || on.stirring) return;
      on.stirring = 'chill'; on.st = 0; o.ui.buttons([]);
      if (A.toy) A.toy('stir');
    }
    function pourW() {
      if (!on || on.phase !== 'whisky') return;
      if (!on.pouring) { on.pouring = 'w'; o.ui.buttons([{ label: tr('bar.btn.stop'), key: 'E', primary: true, act: pourW }]); if (A.toy) A.toy('pour'); return; }
      on.pouring = null; on.made.w = room.tools.liq.scale.y; o.ui.buttons([]);
      const d = on.made.w - HB.whisky;
      o.ui.say(tr(Math.abs(d) < 0.008 ? 'bar.say.whisky.good' : d > 0 ? 'bar.say.whisky.over' : 'bar.say.whisky.under'));
      setTimeout(() => { if (on && on.phase === 'whisky') { on.phase = 'soda'; o.ui.say(tr('bar.say.soda')); o.ui.buttons([{ label: tr('bar.btn.soda'), key: 'E', primary: true, act: pourS }]); } }, 900);
    }
    function pourS() {
      if (!on || on.phase !== 'soda') return;
      if (!on.pouring) { on.pouring = 's'; o.ui.buttons([{ label: tr('bar.btn.stop'), key: 'E', primary: true, act: pourS }]); if (A.toy) A.toy('fizz'); return; }
      stopSoda();
    }
    function stopSoda() {
      on.pouring = null; on.made.s = room.tools.liq.scale.y; o.ui.buttons([]);
      on.phase = 'lift'; o.ui.say(tr('bar.say.lift'));
      o.ui.buttons([{ label: tr('bar.btn.lift'), key: 'E', primary: true, act: lift }]);
    }
    function lift() {
      if (!on || on.phase !== 'lift' || on.stirring) return;
      on.stirring = 'lift'; on.st = 0; o.ui.buttons([]);
      if (A.toy) A.toy('stir', 1.2);
    }
    // how the drink came out: 'good' at its marks, else what was off (said kindly by the one who drinks it)
    function judge() {
      const m = on.made, C = CAST[on.c.id];
      if (m.kind === 'highball') {
        const w = m.w - HB.whisky - (C.light ? -0.006 : 0), s = m.s;
        if (s < 0.105) return 'short';
        if (w > 0.012) return 'strong';
        if (w < -0.012) return 'weak';
        if (s > HB.brim - 0.004) return 'full';
        return 'good';
      }
      const want = KAN.findIndex(k => k[1] === C.kan), got = kanOf(m.temp);
      return got === want ? 'good' : got > want ? 'hot' : 'cool';
    }

    // ---- warm sake: the flask filled from the big bottle, into the hot water, lifted out when it reaches the warmth asked
    function startSake() {
      const t = room.tools;
      on.phase = 'flask'; on.t = 0; on.made = { kind: 'sake', temp: 18 };
      t.tok.visible = true; t.tok.position.set(WORK.x, WORK.y, WORK.z); t.tok.rotation.set(0, 0, 0);
      o.ui.head(tr('bar.make.sake'), on.hour);
      o.ui.say(tr('bar.say.flask', { kan: D(`kan.${CAST[on.c.id].kan}`) }));
      o.ui.buttons([{ label: tr('bar.btn.fill'), key: 'E', primary: true, act: fill }]);
    }
    function fill() {
      if (!on || on.phase !== 'flask' || on.filling) return;
      on.filling = 0.001; o.ui.buttons([]);
      if (A.toy) A.toy('pour', 0.8);
    }
    function lower() {
      if (!on || on.phase !== 'flask') return;
      on.phase = 'warm'; on.t = 0; on.made.temp = 18;
      const t = room.tools, w = room.warm.position; t.tok.position.set(w.x, w.y + 0.06, w.z);
      if (A.toy) A.toy('dip');
      o.ui.buttons([{ label: tr('bar.btn.lift.flask'), key: 'E', primary: true, act: liftFlask }]);
    }
    function liftFlask() {
      if (!on || on.phase !== 'warm' || on.t < 0.6) return;
      on.phase = 'pourcup'; on.t = 0; o.ui.buttons([]);
      const k = kanOf(on.made.temp);
      o.ui.say(tr('bar.say.lifted', { kan: D(`kan.${KAN[k][1]}`), deg: Math.round(on.made.temp) }));
      if (A.toy) A.toy('drip');
    }

    // ---- served: set before them on the counter; their word on it; then their story
    function serve() {
      const t = room.tools, x = SEATS[on.c.seat];
      on.quality = judge();
      if (on.made.kind === 'highball') { t.G.position.set(x, TOP, 0.06); t.spoon.visible = false; }
      else { t.tok.position.set(x + 0.06, TOP, 0.06); t.cup.visible = true; t.cup.position.set(x - 0.02, TOP, 0.1); t.sakeTop.visible = true; }
      if (A.toy) A.toy('set');
      on.takings += PRICE.cover + PRICE[on.made.kind];
      on.phase = 'served'; on.t = 0;
      sayLine(D(`${on.c.id}.drink.${on.quality === 'good' ? 'good' : 'off'}`, { how: D(`off.${on.quality}`) }), talk);
    }
    function talk() {
      const C = CAST[on.c.id];
      if (on.step >= C.steps.length) { leave(); return; }
      const st = C.steps[on.step++];
      on.phase = 'talk'; on.t = 0;
      if (typeof st === 'string') { sayLine(D(`${on.c.id}.${st}`), talk); return; }
      on.phase = 'ask';
      o.ui.head(who(), on.hour);
      o.ui.buttons(st.ask.map(([k, w], i) => ({ label: D(`${on.c.id}.you.${k}`), key: String(i + 1), primary: i === 0, act: () => answer(k, w) })));
    }
    function answer(k, w) {
      if (!on || on.phase !== 'ask') return;
      on.c.warm += w; on.c.picks.push(k);
      on.phase = 'talk';
      sayLine(D(`${on.c.id}.re.${k}`), talk);
    }
    function leave() {
      const c = on.c, C = CAST[c.id], warm = c.warm >= 2;
      on.phase = 'pay'; on.t = 0;
      const tip = warm ? C.tip : 0; if (tip) on.tips += tip;
      o.ui.head(who(), on.hour);
      o.ui.say(D(`${c.id}.bye.${warm ? 'warm' : 'cool'}`) + (tip ? ` ${tr('bar.say.tip', { yen: `¥${tip.toLocaleString('en-US')}` })}` : ''));
      book.served[c.id] = (book.served[c.id] || 0) + 1; book.left[c.id] = warm ? 'warm' : 'cool'; book.said[c.id] = c.picks[0] || null; save();
      if (A.toy) A.toy('till');
      o.ui.buttons([{ label: tr('bar.btn.thanks'), key: 'E', primary: true, act: gone }]);
    }
    function gone() {
      if (!on || on.phase !== 'pay') return;
      on.phase = 'leave'; on.t = 0; o.ui.buttons([]); o.ui.say('');
      if (A.toy) A.toy('slide');
    }
    // between them: the counter cleared, a moment alone; once in the night (or more) a train on the embankment
    function between() {
      const t = room.tools;
      for (const k of ['G', 'tok', 'cup', 'osh', 'dish', 'spoon', 'wb', 'sb']) t[k].visible = false;
      t.stream.visible = false; t.sakeTop.visible = false;
      if (on.c && on.c.rig) on.c.rig.root.visible = false;
      on.c = null;
      if (!on.trained || on.n === 2) { train(); return; }
      on.phase = 'wait'; on.t = 0; o.ui.head(D('name'), on.hour); o.ui.say(D(`alone.${on.n % 3}`));
      o.ui.buttons([{ label: tr('bar.btn.ready'), key: 'E', primary: true, act: next }]);
    }
    function train() {
      on.phase = 'train'; on.t = 0; on.trained++; on.shake = 1;
      if (A.toy) A.toy('train');
      o.ui.head(D('name'), on.hour); o.ui.say(tr('bar.say.train')); o.ui.buttons([]);
    }
    function lastOrders() {
      if (!on || on.phase === 'close' || on.phase === 'down' || on.phase === 'envelope') return;
      on.phase = 'last'; on.t = 0; on.hour = '00:30';
      if (on.c && on.c.rig) on.c.rig.root.visible = false;
      o.ui.head(D('name'), on.hour);
      o.ui.say(tr(on.n >= on.list.length ? 'bar.say.last' : 'bar.say.early', { takings: `¥${on.takings.toLocaleString('en-US')}` }));
      o.ui.buttons([{ label: tr('bar.btn.shutdown'), key: 'E', primary: true, act: closeUp }]);
    }
    function closeUp() {
      if (!on || on.phase !== 'last') return;
      on.phase = 'close'; on.t = 0; o.ui.fade(true); o.ui.buttons([]); o.ui.say('');
    }
    function envelope() {
      on.phase = 'envelope'; on.t = 0;
      const worked = on.n >= 1, pay = worked ? PAY + on.tips : 0;
      const P = o.purse && o.purse();
      if (pay && P && P.earn) { P.earn(pay, 'bar', 'cash'); if (P.show) P.show({ which: 'cash', for: 6 }); }
      if (worked) { book.nights++; book.earned += pay; book.last = new Date().toISOString().slice(0, 10); }
      book.shut = true; save();
      o.ui.head(D('name'), '00:45');
      o.ui.say(worked ? tr('bar.say.envelope', { pay: `¥${pay.toLocaleString('en-US')}`, takings: `¥${on.takings.toLocaleString('en-US')}` }) : tr('bar.say.nopay'));
      if (A.toy && pay) A.toy('cash');
      o.ui.buttons([{ label: tr('bar.btn.out'), key: 'E', primary: true, act: out }]);
    }
    function out() {
      if (!on) return;
      if (room) { for (const c of on.seated || []) if (c.rig) { room.s.remove(c.rig.root); } }
      on = null; o.ui.fade(false); o.ui.mode(false);
      if (o.done) o.done();
    }

    // ---------------------------------------------------------------- each frame
    let TT = 0;
    function update(dt, k) {
      TT += dt;
      night(k, TT);
      if (!on) return;
      on.t += dt;
      const p = on.phase;
      // in the lane: the shutter rolled up, the lantern lit, in at the door
      if (p === 'raising') { shutTo(smooth(on.t / 2.2)); if (on.t > 2.4) { on.phase = 'lantern'; on.t = 0; o.ui.say(tr('bar.say.lantern')); o.ui.buttons([{ label: tr('bar.btn.lantern'), key: 'E', primary: true, act: light }]); } }
      if (ext && (p === 'shutter' || p === 'raising' || p === 'lantern')) ext.lit = 0;
      if (p === 'lighting') { ext.lit = smooth(on.t / 0.8) * (on.t < 0.3 ? 0.5 + Math.random() * 0.5 : 1); if (on.t > 1.4) goIn(); }
      if (p === 'enter') { if (ext) ext.leaves[1].position.x = ext.DX + ext.DW / 4 - Math.min(1, on.t / 0.4) * 0.55; if (on.t > 0.7) { if (ext) ext.leaves[1].position.x = ext.DX + ext.DW / 4; inside(); } return; }
      if (p === 'close' && on.t > 0.7) { o.ui.fade(false); on.phase = 'down'; on.t = 0; ext && (ext.lit = 0); if (A.toy) A.toy('shutter', 0.85); return; }
      if (p === 'down') { shutTo(1 - smooth(on.t / 2.2)); if (on.t > 2.4) envelope(); return; }
      if (p === 'envelope') return;
      if (!room || p === 'shutter' || p === 'raising' || p === 'lantern' || p === 'lighting') return;
      const t = room.tools, c = on.c;
      if (c) { personFor(c); }
      for (const q of on.seated || []) if (q.rig && q.rig.root.visible) q.rig.animate(dt, 0, 'sit', TT + q.seat);
      // a customer in: the door slides, they are on their stool; out: the stool empty, the door again
      const dl = room.doorLeaves[1];
      if (p === 'arrive' || p === 'leave') {
        const k_ = on.t < 0.5 ? on.t / 0.5 : on.t < 1.6 ? 1 : 1 - (on.t - 1.6) / 0.5;
        dl.position.x = room.DOOR.x + room.DOOR.w / 4 - clamp(k_, 0, 1) * 0.46;
        if (p === 'arrive' && on.t > 1.2 && c && !c.in) { c.in = true; if (c.rig) c.rig.root.visible = true; }
        if (p === 'leave' && on.t > 0.8 && c && c.rig) c.rig.root.visible = false;
        if (p === 'arrive' && on.t > 2.2) greet();
        if (p === 'leave' && on.t > 2.2) between();
      }
      if (c && c.rig && c.in && p !== 'leave') c.rig.root.visible = true;
      // the ice falling into the glass, onto the ice before it
      for (const cb of t.ice) if (cb.visible && cb.userData.v != null && cb.position.y > cb.userData.rest) { cb.userData.v -= 9.8 * dt; cb.position.y = Math.max(cb.userData.rest, cb.position.y + cb.userData.v * dt); if (cb.position.y === cb.userData.rest) cb.userData.v = null; }
      if (on.iceT > 0) on.iceT -= dt;
      // the spoon: round the glass (to chill it, then the melt poured off), or the one lift
      if (on.stirring) {
        on.st += dt; t.spoon.visible = true;
        const gp = t.G.position;
        if (on.stirring === 'chill') {
          const a = on.st * 9; t.spoon.position.set(gp.x + Math.cos(a) * 0.016, gp.y + 0.01, gp.z + Math.sin(a) * 0.016); t.spoon.rotation.set(Math.sin(a) * 0.08, 0, Math.cos(a) * 0.08);
          t.ice.forEach((cb, i) => { cb.rotation.y += dt * 5; cb.position.x = Math.cos(on.st * 9 + i * 2.1) * 0.007; cb.position.z = Math.sin(on.st * 9 + i * 2.1) * 0.007; });
          if (on.st > 1.6 && on.st < 2.4) { t.G.rotation.z = Math.sin((on.st - 1.6) / 0.8 * Math.PI) * 0.6; t.spoon.visible = false; } // (the melt tipped off into the sink)
          else t.G.rotation.z = 0;
          if (on.st > 2.5) { on.stirring = null; t.spoon.visible = false; on.phase = 'whisky'; t.wb.visible = true; o.ui.say(tr('bar.say.whisky')); o.ui.buttons([{ label: tr('bar.btn.pour'), key: 'E', primary: true, act: pourW }]); }
        } else {
          const u = on.st / 1.1, y = Math.sin(Math.min(1, u) * Math.PI) * 0.06; t.spoon.position.set(gp.x + 0.016, gp.y + 0.012 + y, gp.z); t.spoon.rotation.set(0, 0, 0.08);
          if (on.st > 1.3) { on.stirring = null; t.spoon.visible = false; on.phase = 'serve'; on.t = 0; }
        }
      }
      // the pours: the bottle tipped over the glass, its stream; the level rising; the soda's fizz
      if (on.made && on.made.kind === 'highball') {
        const gp = t.G.position, lv = t.liq.scale.y;
        t.wb.visible = on.phase === 'whisky'; t.sb.visible = on.phase === 'soda';
        if (t.wb.visible) { const tip = on.pouring === 'w' ? 1 : 0.2; t.wb.position.set(gp.x - 0.11 + tip * 0.04, gp.y + 0.13 + tip * 0.06, gp.z); t.wb.rotation.z = -tip * 2.0; }
        if (t.sb.visible) { const tip = on.pouring === 's' ? 1 : 0.15; t.sb.position.set(gp.x + 0.1 - tip * 0.03, gp.y + 0.14 + tip * 0.05, gp.z); t.sb.rotation.z = tip * 1.9; t.spoon.visible = true; t.spoon.position.set(gp.x + 0.012, gp.y + 0.02, gp.z); t.spoon.rotation.set(0, 0, 0.1); }
        if (on.pouring) {
          const rate = on.pouring === 'w' ? 0.016 : 0.026;
          const nl = Math.min(HB.brim, lv + rate * dt); t.liq.scale.y = Math.max(0.0001, nl); t.top.visible = true; t.top.position.y = 0.012 + nl;
          t.stream.visible = true; t.stream.material.color.setHex(on.pouring === 'w' ? 0xc07a28 : 0xe8f4f0); t.stream.material.opacity = on.pouring === 'w' ? 0.75 : 0.35;
          const sx = on.pouring === 'w' ? gp.x - 0.01 : gp.x + 0.012, top_ = gp.y + 0.2, bot = gp.y + 0.012 + nl; t.stream.position.set(sx, (top_ + bot) / 2, gp.z); t.stream.scale.y = top_ - bot;
          if (on.pouring === 's') { const k_ = clamp((nl - on.made.w) / (HB.soda - on.made.w), 0, 1); t.liqM.color.setRGB(0.78 + 0.16 * k_, 0.54 + 0.3 * k_, 0.2 + 0.4 * k_); t.liqM.opacity = 0.6 - k_ * 0.25; }
          if (on.pouring === 's' && nl >= HB.brim) stopSoda();
          if (on.pouring === 'w' && nl > HB.whisky + 0.03) pourW(); // (the bottle put down before it is a double: nothing is wasted)
        } else t.stream.visible = false;
        // the fizz: bubbles from the bottom and the ice, rising faster as they grow, gone at the top
        if (on.made.s || on.pouring === 's') {
          const n = 60; t.bub.count = n; const m4 = new THREE.Matrix4(), top_ = t.liq.scale.y;
          for (let i = 0; i < n; i++) { const b = t.bubs[i]; b.y += dt * b.v * 0.6 * (0.4 + b.y); if (b.y > 1) { b.y = 0; b.a = Math.random() * 6.28; } const sc = 0.6 + b.y * 0.9; m4.makeScale(sc, sc, sc); m4.setPosition(Math.cos(b.a) * b.r, 0.014 + b.y * top_, Math.sin(b.a) * b.r); t.bub.setMatrixAt(i, m4); }
          t.bub.instanceMatrix.needsUpdate = true;
        }
        if (on.phase === 'serve') { on.phase = 'serving'; on.t = 0; on.from = t.G.position.clone(); }
      }
      // the flask: filled from the big bottle; into the water; lifted, the drops shaken off, a cup poured
      if (on.made && on.made.kind === 'sake') {
        if (on.filling) { on.filling += dt; if (on.filling > 1.4) { on.filling = 0; o.ui.say(tr('bar.say.dip')); o.ui.buttons([{ label: tr('bar.btn.dip'), key: 'E', primary: true, act: lower }]); } }
        if (on.phase === 'warm') {
          on.made.temp = 80 - (80 - 18) * Math.exp(-0.072 * on.t);
          const kk = kanOf(on.made.temp), C = CAST[on.c.id];
          o.ui.head(tr('bar.make.sake'), on.hour);
          o.ui.say(tr('bar.say.warming', { now: D(`kan.${KAN[kk][1]}`), want: D(`kan.${C.kan}`) }));
          if (on.t > 16) liftFlask(); // (left in, it is lifted at the hottest: drunk all the same)
        }
        if (on.phase === 'pourcup' && on.t > 1.2) { on.phase = 'serve'; }
        if (on.phase === 'serve') { on.phase = 'serving'; on.t = 0; on.from = t.tok.position.clone(); }
      }
      if (on.phase === 'serving') {
        const k_ = smooth(on.t / 0.8), x = SEATS[c.seat], obj = on.made.kind === 'highball' ? t.G : t.tok;
        obj.position.set(on.from.x + (x - on.from.x) * k_, on.from.y + (TOP - on.from.y) * k_ + Math.sin(k_ * Math.PI) * 0.12, on.from.z + (0.06 - on.from.z) * k_);
        if (on.t > 0.85) serve();
      }
      // the train: the rumble, the pendant swaying, the glasses and the bottles shivering on their boards
      if (on.shake > 0) {
        on.shake = Math.max(0, on.shake - dt / 7);
        const a = Math.sin(Math.PI * Math.min(1, (1 - on.shake) * 1.4)) * 1;
        room.pend.rotation.z = Math.sin(TT * 2.7) * 0.04 * a; room.pend.rotation.x = Math.sin(TT * 2.1) * 0.025 * a;
        for (const [i, b] of room.bottles.entries()) b.position.x += Math.sin(TT * 70 + i) * 0.00025 * a * (i % 2 ? 1 : -1);
        for (const g_ of [t.G, t.tok, t.cup]) if (g_.visible) g_.rotation.y = Math.sin(TT * 60) * 0.02 * a;
        room.doorL.intensity = 0.4 + a * (0.5 + 0.5 * Math.sin(TT * 40)) * 0.8; // (the carriages' windows passing beyond the frosted glass)
      } else { room.pend.rotation.z *= 0.95; room.pend.rotation.x *= 0.95; room.doorL.intensity = 0.4; }
      if (p === 'train' && on.t > 6) { on.phase = 'wait'; on.t = 0; o.ui.say(tr('bar.say.after')); o.ui.buttons([{ label: tr('bar.btn.ready'), key: 'E', primary: true, act: next }]); }
      // a train now and then while someone talks, too (the glasses shiver under their words)
      if ((p === 'talk' || p === 'ask') && (on.nextTrain -= dt) < 0) { on.nextTrain = 90 + Math.random() * 60; on.shake = 1; if (A.toy) A.toy('train'); }
      // steam off the warmer and the towel; the lamps' small flicker; the rain running
      if (room.warmSteamFx) room.warmSteamFx.tick(dt, TT);
      if (t.oshFx) { t.oshFx.k = t.osh.visible ? 1 : 0; t.oshFx.tick(dt, TT); }
      room.runs.offset.y = (room.runs.offset.y - dt * 0.06) % 1;
      room.lamps[0].intensity = 4.2 + Math.sin(TT * 3.1) * 0.03;
      // the shot
      const want = shot();
      if (!on.cam) on.cam = { pos: want.pos.clone(), look: want.look.clone() };
      const kk = want.cut ? 1 : Math.min(1, dt * 2.4);
      on.cam.pos.lerp(want.pos, kk); on.cam.look.lerp(want.look, kk);
    }

    // the shots: from where you stand behind the counter. The customer across it, at the height of their eyes; close
    // over the glass while you make; wide from the counter's end, the door and the stools; the shelf when the train goes
    let tall = false;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function shot() {
      const p = on.phase, c = on.c, back = tall ? 0.12 : 0;
      const sx = c ? SEATS[c.seat] : 0;
      const making = ['ice', 'chill', 'whisky', 'soda', 'lift', 'flask', 'warm', 'pourcup', 'serve'].includes(p);
      if (making) {
        const t = room.tools, obj = on.made && on.made.kind === 'sake' ? t.tok : t.G, g = obj.position;
        if (p === 'warm' || p === 'pourcup') return { pos: V(g.x + 0.32, g.y + 0.36 + back, g.z + 0.3 + back), look: V(g.x, g.y + 0.06, g.z) };
        return { pos: V(g.x + 0.24, g.y + 0.2 + back, g.z + 0.28 + back), look: V(g.x, g.y + 0.075, g.z), cut: on.t < 0.05 && (p === 'ice' || p === 'flask') };
      }
      if (p === 'serving') return { pos: V(sx + 0.4, 1.35 + back, -0.55 - back), look: V(sx, 1.05, 0.15) };
      if (p === 'arrive' || p === 'leave') return { pos: V(-1.15, 1.55, -0.85 - back), look: V(0.85, 1.05, 1.2), cut: on.t < 0.05 }; // (wide from the counter's far end: the door, the stools)
      if (p === 'train') { const k = on.t; return k < 3 ? { pos: V(0.6, 1.6, -0.45), look: V(0.1, 1.55, -1.4), cut: k < 0.05 } : { pos: V(-0.4, 1.5, 0.95 + back), look: V(-0.15, 1.55, 0.05), cut: k < 3.05 }; } // (the bottles shivering; the paper lantern swaying)
      if (p === 'wait' || p === 'last') { const rain = room.dropM.opacity > 0; return rain && p === 'wait' && on.n > 0 ? { pos: V(0.4, 1.45, 0.3), look: V(0.85, 1.4, 1.4) } : { pos: V(1.0, 1.55 + back * 0.5, -0.9 - back), look: V(-0.6, 1.1, 0.5) }; }
      if (c && (p === 'greet' || p === 'order' || p === 'served' || p === 'talk' || p === 'ask' || p === 'pay')) {
        // (over the counter at their eyes; turned a little now and then: at their hands and the drink, or from the side)
        const views = [
          { pos: V(sx + 0.16, 1.46, -0.78 - back), look: V(sx, 1.3, 0.58) },
          { pos: V(sx - 0.78, 1.42, -0.42 - back), look: V(sx + 0.05, 1.24, 0.5) },
          { pos: V(sx + 0.22, 1.28, -0.5 - back), look: V(sx - 0.02, 1.12, 0.3) },
        ];
        const i = p === 'ask' ? 0 : (on.step + (p === 'served' ? 2 : 0)) % 3;
        const cut = i !== on.view; on.view = i;
        return Object.assign({ cut }, views[i]);
      }
      return { pos: V(0.9, 1.55, -0.9), look: V(-0.6, 1.1, 0.5) };
    }
    // the street's shot while the shutter goes up and the lantern is lit: along the lane at the door, the lane being narrow
    function streetShot(W) {
      if (!ext) return null;
      const S = ext, a = S.at, n = S.n, d = S.d;
      return { pos: W(a[0] + n[0] * 1.25 + d[0] * 3.2, a[1] + n[1] * 1.25 + d[1] * 3.2, S.z + 1.6), look: W(a[0] + d[0] * S.DX, a[1] + d[1] * S.DX, S.z + 1.35) };
    }
    function overlay(renderer, cam) {
      if (!on || !room || !covers()) return;
      tall = cam.aspect < 1;
      const C = room.cam; C.fov = tall ? 64 : 48; C.aspect = cam.aspect; C.near = 0.01; C.updateProjectionMatrix();
      if (!on.cam) return;
      C.position.copy(on.cam.pos); C.lookAt(on.cam.look);
      const tm = renderer.toneMapping, ex = renderer.toneMappingExposure;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
      renderer.setRenderTarget(null); renderer.clear(); renderer.render(room.s, C);
      renderer.toneMapping = tm; renderer.toneMappingExposure = ex;
    }
    const OUTSIDE = ['shutter', 'raising', 'lantern', 'lighting', 'enter', 'down', 'envelope'];
    const covers = () => !!on && !!room && !OUTSIDE.includes(on.phase) && !(on.phase === 'close' && on.t > 0.6);
    // keys: E, Space or Enter the first button; 1-3 the answers; Esc the second
    function key(code, down) {
      if (!on || !down) return true;
      const btns = [...document.querySelectorAll('#gp-acts .btn')];
      const press = i => { const b = btns[i]; if (b) b.click(); };
      if (/^(Digit|Numpad)[1-3]$/.test(code) && on.phase === 'ask') { press(+code.slice(-1) - 1); return true; }
      if (code === 'KeyE' || code === 'Space' || code === 'Enter') { press(0); return true; }
      if (code === 'Escape') { if (on.phase === 'shutter' || on.phase === 'wait') press(1); return true; }
      return true;
    }
    function letGo() {
      if (room && room.envRT) room.envRT.dispose();
      if (room) { room.s.traverse(m => { if (m.isMesh && m.geometry) m.geometry.dispose(); }); room = null; }
      if (ext && o.nav && o.nav.setCamSolids) o.nav.setCamSolids('bar_lane', null);
      ext = null; on = null;
    }
    // the steam: soft rounds that rise, spread and fade (ramen.js's own, here smaller)
    let steamT = null;
    function steam(parent, n, r, rate = 1, scale = 1) {
      steamT = steamT || tex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.45, 'rgba(255,255,255,0.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
      const ps = [];
      for (let i = 0; i < n; i++) {
        const s_ = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamT, transparent: true, depthWrite: false, opacity: 0, color: 0xfff3e6 })); s_.renderOrder = 5; parent.add(s_);
        ps.push({ s: s_, life: (i / n) * 3, a: Math.random() * 6.28, r: Math.sqrt(Math.random()) * r, w: Math.random() - 0.5 });
      }
      return { k: 1, tick(dt, t) {
        for (const p of ps) {
          p.life += dt * rate; if (p.life > 3) { p.life -= 3; p.a = Math.random() * 6.28; p.r = Math.sqrt(Math.random()) * r; }
          const k = p.life / 3, curl = Math.sin(t * 0.9 + p.w * 6 + k * 4) * 0.02 * scale * k;
          p.s.position.set(Math.cos(p.a) * p.r + curl, k * 0.22 * scale, Math.sin(p.a) * p.r + Math.cos(t * 0.7 + p.w) * 0.01 * scale * k);
          const sz = (0.025 + k * 0.09) * scale; p.s.scale.set(sz, sz, sz);
          p.s.material.opacity = this.k * 0.28 * Math.sin(Math.PI * Math.min(1, k * 1.15)) * (1 - k * 0.4);
        }
      } };
    }
    return {
      site, exterior, near, enter, update, overlay, key, letGo, streetShot,
      get on() { return !!on; }, get covers() { return covers(); }, get phase() { return on ? on.phase : null; },
      get state() {
        if (!on) return null;
        const c = on.c;
        return { clock: +TT.toFixed(2), phase: on.phase, n: on.n, of: on.list.length, who: c && c.id, seat: c && c.seat, body: !!(c && c.rig), char: c && c.rig ? c.rig.character : null, warm: c ? c.warm : null, made: on.made && on.made.kind, quality: on.quality, temp: on.made && on.made.temp ? Math.round(on.made.temp) : null,
          level: room ? +room.tools.liq.scale.y.toFixed(4) : null, takings: on.takings, tips: on.tips, trains: on.trained, shutter: ext ? +ext.open.toFixed(2) : null, lit: ext ? +ext.lit.toFixed(2) : null, rain: !!(room && room.dropM.opacity > 0),
          hip: c && c.rig && c.rig.joint && c.rig.joint('Hips') ? +c.rig.joint('Hips').getWorldPosition(new THREE.Vector3()).y.toFixed(2) : null };
      },
      get book() { return book; }, get ext() { return ext; }, get room() { return room; }, HB, KAN, CAST, nightOf,
      street: () => (ext ? { at: ext.at, n: ext.n, z: ext.z } : null),
      close: () => lastOrders(), // (the harnesses' short night: last orders now)
    };
  }
  return { create, CAST, nightOf, KAN };
})();
