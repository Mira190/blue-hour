// The street's loose things, on the walk (docs/LOOSE.md). Cones and the bars between them, the yellow-and-black
// barriers, the A-frame boards outside shops, the recycling boxes by the shop fronts and the cans in them, cardboard,
// a bicycle on its stand, a blown umbrella in the rain, and the works yard's stacked materials (site.js). Each has the
// mass and the shape of the real thing and answers what touches it as it would: pushed on foot or bumped by a car it
// tips, falls, rolls and slides, sounds as what it is made of on dry or wet paving (audio.js strike) and settles; the
// wind moves the light ones (weather.js). The crowd steps round whatever stands on the pavement (as round a lamp post:
// streets.js posts, marked soft so that you and your car are not stopped by it); a fallen shop board is set right by
// someone from the shop; the koban notices a habit of knocking things over within its sight (koban.js 'strew'); and
// everything is put back where it belongs out of sight a while later, so that nothing stays strewn for good.
//
// Only near you: the physics (cannon-es 0.20.0, MIT, web/vendor/cannon-es, loaded on the walk's first approach) runs
// for the things within NEAR of you, over a patch of the ground round you sampled from the walking grid (a heightfield,
// walls as a steep rise); the rest are drawn where they stand (one instanced draw for each kind) or not at all. Never
// in a story episode: tick() is asked only while the walk is walked (game.js).
//
//   create({ THREE, world, data (web/data/<map>/loose.json), floor(x, y, z) -> z | null, wall(x, y, z) -> bool,
//            road(x, y) -> bool (on a carriageway), posts (streets.js), knock(mat, level, pan, wet), weather() ->
//            { wind: {x, z} m/s in three.js's frame, gust, rain, wet }, seen(x, y, z) -> bool, note(kind, at) -> bool
//            (the koban's), staff() -> a person's rig or null, streetLit (the street lights' patch), extra: [items] })
//   tick(dt, { player: {x, y, z, mode}, car: box | null, cars: [boxes], view: {x, y, yaw} })
//   hide()  nothing drawn, nothing simulated (the story, the title)
//   state   (for tools/loose_play.js)
'use strict';
window.OELoose = (function () {
  const NEAR = 16, FAR = 22;      // m: a thing is given its body within NEAR of you, and loses it beyond FAR
  const SHOW = 140;               // m: drawn within this
  const HALF = 20, CELL = 0.5;    // the ground's patch round you: 40 m a side at half a metre
  const RECENTRE = 7;             // m from its middle before it is made again round you
  const SAMPLES = 1800;           // ground samples a frame while a patch is made
  const BACK_S = 40;              // s a moved thing stays where it lies, out of your sight, before it is put back
  const SEEN_BACK_S = 600;        // and if you keep it in sight that long, while you are not near it
  const STEP = 1 / 60;
  const HABIT = 3, HABIT_S = 120; // things you knock over within the koban's sight, and the time they are counted over
  const WALL = 3.2;               // m the heightfield rises where a wall stands
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ------------------------------------------------------------------ the kinds
  // A kind's model is built facing +z (its front) with its foot at y 0, in metres; its body's shapes are given in the
  // same frame and the body's origin is put at `com` over the foot (where its mass is: a cone's weighted base, low).
  // mat: what it sounds like (audio.js strike); drag: its area times its drag coefficient (m^2, for the wind);
  // heavy: too heavy to be shoved by a walker (a post for you as for the crowd; your car still moves it).
  const KINDS = {
    cone: { mass: 2.4, com: 0.09, mat: 'pvc', drag: 0.09, r: 0.22, friction: 0.55, bounce: 0.25 },
    bar: { mass: 0.9, com: 0, mat: 'pvc', drag: 0.06, r: 0.05, friction: 0.4, bounce: 0.3 },
    barrier: { mass: 6.5, com: 0.45, mat: 'steel', drag: 0.32, r: 0.62, friction: 0.5, bounce: 0.1 },
    sign: { mass: 7, com: 0.42, mat: 'steel', drag: 0.4, r: 0.36, friction: 0.55, bounce: 0.08, right: true },
    recycle: { mass: 3.2, com: 0.36, mat: 'pvc', drag: 0.3, r: 0.32, friction: 0.5, bounce: 0.12, spill: 4 },
    can: { mass: 0.03, com: 0.061, mat: 'can', drag: 0.008, r: 0.05, friction: 0.35, bounce: 0.35, small: true },
    card: { mass: 0.45, com: 0.15, mat: 'card', drag: 0.14, r: 0.3, friction: 0.6, bounce: 0.05 },
    bike: { mass: 17, com: 0.48, mat: 'bike', drag: 0.45, r: 0.5, friction: 0.7, bounce: 0.05 },
    umbrella: { mass: 0.38, com: 0.42, mat: 'vinyl', drag: 0.75, r: 0.5, friction: 0.35, bounce: 0.15, light: true },
    bag: { mass: 20, com: 0.06, mat: 'bag', drag: 0.05, r: 0.36, friction: 0.9, bounce: 0, heavy: true },
    pail: { mass: 1.1, com: 0.17, mat: 'pail', drag: 0.07, r: 0.17, friction: 0.45, bounce: 0.2 },
    cones: { mass: 8.5, com: 0.12, mat: 'pvc', drag: 0.1, r: 0.22, friction: 0.55, bounce: 0.15 },
    pipe: { mass: 12, com: 0.03, mat: 'steel', drag: 0.03, r: 0.6, friction: 0.45, bounce: 0.1, heavy: true },
  };

  // ------------------------------------------------------------------ the atlas: what is printed on them
  // One picture for every kind (a white corner for the parts that are only their vertex colour): the barrier's
  // diagonal bands, the bar's, two shop boards' faces, the recycling box's lid and label, the cans' labels, the
  // cardboard's tape. Drawn once, in the page, by the canvas.
  const AT = { band: [0, 0, 512, 64], bar: [0, 64, 512, 96], signA: [512, 0, 768, 384], signB: [768, 0, 1024, 384], label: [0, 128, 256, 384],
    cans: [256, 128, 512, 256], can: [256, 128, 320, 256], tape: [256, 256, 512, 320], bagT: [256, 320, 512, 384], white: [1000, 1000, 1020, 1020] };
  function atlas(THREE) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024);
    const JP = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif';
    // the barrier's bands: yellow and black at 45 degrees, 10 cm each across a 1.2 m board (512 px)
    const bands = ([x, y, w, h], a, b, step) => {
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.fillStyle = a; g.fillRect(x, y, w, h); g.fillStyle = b;
      for (let u = -h; u < w + h; u += step * 2) { g.beginPath(); g.moveTo(x + u, y + h); g.lineTo(x + u + step, y + h); g.lineTo(x + u + step + h, y); g.lineTo(x + u + h, y); g.fill(); }
      g.restore();
    };
    bands(AT.band, '#f2c21b', '#17181a', 30);
    bands(AT.bar, '#f2c21b', '#17181a', 22);
    // a cafe's chalkboard: today's set and the hours, chalk on a black board in a timber frame
    { const [x, y, w, h] = AT.signA;
      g.fillStyle = '#6b4a30'; g.fillRect(x, y, w, h); g.fillStyle = '#1d2321'; g.fillRect(x + 12, y + 12, w - 24, h - 24);
      g.fillStyle = 'rgba(240,236,224,0.92)'; g.textAlign = 'center';
      g.font = `700 30px ${JP}`; g.fillText('本日のランチ', x + w / 2, y + 62);
      g.font = `500 21px ${JP}`; g.fillText('季節の野菜カレー', x + w / 2, y + 112); g.fillText('鶏そぼろ丼', x + w / 2, y + 146); g.fillText('ドリンク付 ¥980', x + w / 2, y + 180);
      g.strokeStyle = 'rgba(240,236,224,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 40, y + 206); g.lineTo(x + w - 40, y + 206); g.stroke();
      g.font = `600 22px ${JP}`; g.fillText('11:00 – 15:00', x + w / 2, y + 246);
      g.font = `500 18px ${JP}`; g.fillText('テイクアウトできます', x + w / 2, y + 290);
      g.fillStyle = 'rgba(232,170,96,0.9)'; g.beginPath(); g.arc(x + w / 2, y + 336, 16, 0, 6.283); g.fill(); }
    // a bar's board: tonight's drinks, white and red on a cream panel in a black steel frame
    { const [x, y, w, h] = AT.signB;
      g.fillStyle = '#222'; g.fillRect(x, y, w, h); g.fillStyle = '#f1ead8'; g.fillRect(x + 10, y + 10, w - 20, h - 20);
      g.fillStyle = '#b3261e'; g.fillRect(x + 10, y + 10, w - 20, 70);
      g.fillStyle = '#f7f1e3'; g.textAlign = 'center'; g.font = `800 34px ${JP}`; g.fillText('居酒屋 こみち', x + w / 2, y + 58);
      g.fillStyle = '#2a2a2a'; g.font = `600 22px ${JP}`;
      ['生ビール ¥500', 'ハイボール ¥450', 'やきとり 5本 ¥800', 'だし巻き玉子 ¥600'].forEach((t, i) => g.fillText(t, x + w / 2, y + 130 + i * 44));
      g.fillStyle = '#b3261e'; g.font = `700 22px ${JP}`; g.fillText('2F へどうぞ ↑', x + w / 2, y + 334); }
    // the recycling box's front: its word and the two marks, blue on white
    { const [x, y, w, h] = AT.label;
      g.fillStyle = '#f4f6f7'; g.fillRect(x, y, w, h); g.fillStyle = '#1f5fa8'; g.fillRect(x, y, w, 46);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 28px ${JP}`; g.fillText('リサイクル', x + w / 2, y + 34);
      g.fillStyle = '#1f5fa8'; g.font = `700 24px ${JP}`; g.fillText('空き缶', x + w / 2, y + 100); g.fillText('ペットボトル', x + w / 2, y + 136);
      g.font = `500 15px ${JP}`; g.fillStyle = '#4a5560'; g.fillText('キャップとラベルは', x + w / 2, y + 184); g.fillText('はずしてください', x + w / 2, y + 206); }
    // four cans' labels side by side (a quarter each): coffee, a citrus soda, green tea, a lager
    { const [x, y, w, h] = AT.cans, q = w / 4;
      [['#3b2418', '#d9b36c'], ['#f0c419', '#2f8f3a'], ['#2f6b3c', '#e9efe4'], ['#c9ced3', '#20365f']].forEach(([a, b], i) => {
        g.fillStyle = a; g.fillRect(x + i * q, y, q, h); g.fillStyle = b; g.fillRect(x + i * q, y + h * 0.38, q, h * 0.24);
        g.fillStyle = 'rgba(255,255,255,0.65)'; g.fillRect(x + i * q, y + 4, q, 6); g.fillRect(x + i * q, y + h - 10, q, 6); }); }
    // cardboard: kraft with a strip of brown tape across, and a printed arrow (this way up)
    { const [x, y, w, h] = AT.tape;
      g.fillStyle = '#b48a5a'; g.fillRect(x, y, w, h); g.fillStyle = '#8d6a3f'; g.fillRect(x + w * 0.4, y, w * 0.2, h);
      g.fillStyle = 'rgba(60,40,20,0.7)'; g.font = `700 20px ${JP}`; g.textAlign = 'center'; g.fillText('↑ 天地無用', x + w * 0.8, y + 40); }
    // a sandbag's woven sacking: a fine grid
    { const [x, y, w, h] = AT.bagT; g.fillStyle = '#cfc7b2'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(120,110,90,0.35)'; g.lineWidth = 1;
      for (let u = 0; u < w; u += 4) { g.beginPath(); g.moveTo(x + u, y); g.lineTo(x + u, y + h); g.stroke(); }
      for (let v = 0; v < h; v += 4) { g.beginPath(); g.moveTo(x, y + v); g.lineTo(x + w, y + v); g.stroke(); } }
    // (on a phone's tier at half its size: the labels and sacking of things a pace or two off, drawn at a phone's pixels,
    // and a quarter of the memory. At 1024 it was 5.3 MB with its mipmaps, uploaded the first time a loose thing came
    // into view, and it took frame 7's walk after the case over its GPU budget on a phone, 253.2 MB of 253)
    const Q = window.OEQuality && OEQuality.city ? OEQuality.city() : null;
    let src = c;
    if (Q && Q.lean) { src = document.createElement('canvas'); src.width = src.height = 512; const g2 = src.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(c, 0, 0, 512, 512); }
    const t = new THREE.CanvasTexture(src);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false;
    return t;
  }

  // ------------------------------------------------------------------ the models
  // Each kind's geometry is one merged buffer: vertex colours (linear) and the atlas's UVs, the parts that are only
  // their colour on its white corner. A second, see-through part where there is one (the umbrella's vinyl).
  function models(THREE) {
    const BU = THREE.BufferGeometryUtils, col = new THREE.Color();
    const lin = hex => col.set(hex).convertSRGBToLinear().clone();
    function part(geo, hex, rect = null, m = null) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      if (m) g.applyMatrix4(m);
      const n = g.attributes.position.count, c = lin(hex), C = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(C, 3));
      const r = rect || AT.white, uv = g.attributes.uv || new THREE.BufferAttribute(new Float32Array(n * 2), 2);
      for (let i = 0; i < n; i++) { const u = rect ? uv.getX(i) : 0.5, v = rect ? uv.getY(i) : 0.5; uv.setXY(i, (r[0] + u * (r[2] - r[0])) / 1024, (r[1] + (1 - v) * (r[3] - r[1])) / 1024); }
      g.setAttribute('uv', uv);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      return g;
    }
    const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const Cy = (rt, rb, h, n = 16, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
    const merge = parts => { const g = BU.mergeGeometries(parts); g.computeBoundingSphere(); return g; };
    const out = {};

    // a 700 mm cone (保安用品のカラーコーン): red PVC, two high-visibility white bands, a square black base with
    // its corners cut, the top open for a bar's end
    const cone = (y0 = 0) => {
      const P = [];
      P.push(part(B(0.38, 0.03, 0.38), '#1c1d1f', null, M(0, y0 + 0.015)));
      P.push(part(Cy(0.165, 0.175, 0.03, 20), '#1c1d1f', null, M(0, y0 + 0.045)));
      const H = 0.64, r0 = 0.155, r1 = 0.032, at = y => lerp(r0, r1, y / H);
      const seg = (a, b, hex) => P.push(part(Cy(at(b), at(a), b - a, 20, true), hex, null, M(0, y0 + 0.06 + (a + b) / 2)));
      seg(0, 0.2, '#c3271f'); seg(0.2, 0.29, '#f2f2ee'); seg(0.29, 0.38, '#c3271f'); seg(0.38, 0.47, '#f2f2ee'); seg(0.47, H, '#c3271f');
      P.push(part(Cy(0.036, 0.036, 0.012, 16), '#9b1d17', null, M(0, y0 + 0.06 + H)));
      return P;
    };
    out.cone = [merge(cone())];
    // four of them nested, as the works keep them stacked
    out.cones = [merge([...cone(0), ...cone(0.07).slice(2), ...cone(0.14).slice(2), ...cone(0.21).slice(2)])];
    // a cone bar (コーンバー): a 2 m tube in yellow and black bands, a ring at each end that sits over a cone's top
    out.bar = [merge([part(Cy(0.017, 0.017, 1.9, 10), '#ffffff', AT.bar, M(0, 0, 0, 0, 0, Math.PI / 2)),
      ...[-0.97, 0.97].map(x => part(new THREE.TorusGeometry(0.045, 0.012, 6, 14), '#f2c21b', null, M(x, -0.01, 0, Math.PI / 2)))])];
    // an A-type barrier (Aバリケード): two boards in yellow and black bands on two pairs of splayed steel legs
    { const P = [], legs = (x) => { for (const s of [-1, 1]) P.push(part(B(0.035, 0.84, 0.03), '#d9dcdf', null, M(x, 0.4, s * 0.14, s * 0.32))); P.push(part(B(0.04, 0.03, 0.3), '#d9dcdf', null, M(x, 0.66, 0))); };
      legs(-0.56); legs(0.56);
      for (const [y, s] of [[0.74, 1], [0.46, -1]]) { P.push(part(B(1.2, 0.15, 0.025), '#ffffff', AT.band, M(0, y, 0))); void s; }
      P.push(part(B(1.22, 0.02, 0.03), '#2b2c2e', null, M(0, 0.82, 0)));
      for (const x of [-0.56, 0.56]) for (const z of [-0.27, 0.27]) P.push(part(B(0.07, 0.02, 0.06), '#202124', null, M(x, 0.01, z)));
      out.barrier = [merge(P)]; }
    // an A-frame shop board (A型看板): two faces 0.48 by 0.9 m hinged at the top, a steel frame round each
    const sign = rect => { const P = [], tilt = 0.25;
      for (const s of [1, -1]) {
        const m = M(0, 0.47, s * 0.12, -s * tilt, s < 0 ? Math.PI : 0);
        P.push(part(B(0.46, 0.84, 0.012), '#ffffff', rect, m));
        for (const x of [-0.24, 0.24]) P.push(part(B(0.025, 0.95, 0.025), '#26282a', null, new THREE.Matrix4().multiplyMatrices(m, M(x, 0))));
        P.push(part(B(0.5, 0.025, 0.025), '#26282a', null, new THREE.Matrix4().multiplyMatrices(m, M(0, 0.46))));
      }
      P.push(part(B(0.44, 0.012, 0.012), '#5a5d60', null, M(0, 0.3, 0)));
      return [merge(P)]; };
    out.sign = sign(AT.signA); out.signB = sign(AT.signB);
    // the recycling box by a shop front (自販機横のリサイクルボックス): white and blue plastic, two round mouths
    { const P = [part(B(0.48, 0.8, 0.36), '#ffffff', AT.label, M(0, 0.4, 0))];
      P.push(part(B(0.5, 0.06, 0.38), '#1f5fa8', null, M(0, 0.83, 0)));
      for (const x of [-0.12, 0.12]) P.push(part(Cy(0.055, 0.055, 0.01, 16), '#0b1520', null, M(x, 0.862, 0.02)));
      out.recycle = [merge(P)]; }
    // a 350 ml can, its label in one of four quarters of the atlas's strip (chosen per thing by its instance colour)
    { const P = [part(Cy(0.033, 0.033, 0.11, 14, true), '#ffffff', AT.can, M(0, 0.061)), part(Cy(0.028, 0.033, 0.006, 14), '#c8ccd0', null, M(0, 0.119)), part(Cy(0.033, 0.028, 0.006, 14), '#aab0b5', null, M(0, 0.003))];
      out.can = [merge(P)]; }
    // a cardboard box, taped
    out.card = [merge([part(B(0.46, 0.3, 0.36), '#ffffff', AT.tape, M(0, 0.15, 0))])];
    // a mamachari on its stand: two 26" wheels, a step-through frame, a basket at the front, a rear rack, the bell
    { const P = [], wheel = z => { P.push(part(new THREE.TorusGeometry(0.315, 0.018, 8, 36), '#1a1b1c', null, M(0, 0.335, z, 0, Math.PI / 2)));
        P.push(part(new THREE.TorusGeometry(0.29, 0.008, 6, 36), '#b8bcc0', null, M(0, 0.335, z, 0, Math.PI / 2)));
        for (let k = 0; k < 12; k++) P.push(part(B(0.004, 0.56, 0.004), '#c9cdd1', null, M(0, 0.335, z, k * Math.PI / 12)));
        P.push(part(Cy(0.03, 0.03, 0.09, 10), '#8a8f94', null, M(0, 0.335, z, 0, 0, Math.PI / 2))); };
      wheel(-0.53); wheel(0.53);
      const tube = (a, b, r, hex) => { const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), L = A.distanceTo(Bv), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
        P.push(part(Cy(r, r, L, 8), hex, null, new THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)))); };
      const F = '#7d8f86'; // a sage paint, a common one
      tube([0, 0.34, -0.53], [0, 0.88, -0.22], 0.016, F); tube([0, 0.34, -0.53], [0, 0.32, -0.05], 0.016, F);
      tube([0, 0.32, -0.05], [0, 0.62, 0.36], 0.022, F); tube([0, 0.62, 0.36], [0, 0.34, 0.53], 0.015, '#b8bcc0');
      tube([0, 0.62, 0.36], [0, 0.98, 0.33], 0.015, '#b8bcc0'); tube([-0.27, 0.98, 0.28], [0.27, 0.98, 0.28], 0.012, '#b8bcc0');
      tube([0, 0.32, -0.05], [0, 0.88, -0.22], 0.019, F);
      P.push(part(B(0.14, 0.05, 0.25), '#2a2826', null, M(0, 0.93, -0.25)));
      P.push(part(B(0.34, 0.24, 0.26), '#a9aeb2', null, M(0, 0.86, 0.6)));
      P.push(part(B(0.17, 0.02, 0.34), '#7c8186', null, M(0, 0.72, -0.5)));
      P.push(part(Cy(0.025, 0.025, 0.02, 10), '#d9dde0', null, M(0.17, 0.99, 0.29)));
      for (const x of [-0.12, 0.12]) tube([x, 0.34, -0.5], [x, 0.01, -0.5], 0.008, '#9aa0a5');
      out.bike = [merge(P)]; }
    // a clear vinyl umbrella (ビニール傘), open: eight panels on white ribs, a white shaft and a J handle
    { const R = 0.45, ribs = [], P = [];
      for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; ribs.push(part(B(0.006, 0.006, R), '#f4f4f2', null, M(Math.sin(a) * R / 2, 0.9 - 0.06, Math.cos(a) * R / 2, -0.25 * Math.cos(a), a, 0))); }
      P.push(...ribs, part(Cy(0.007, 0.007, 0.85, 8), '#f4f4f2', null, M(0, 0.47)), part(new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI), '#f2f2ef', null, M(0.045, 0.045, 0, 0, 0, Math.PI)));
      const canopy = new THREE.ConeGeometry(R + 0.02, 0.2, 8, 1, true);
      out.umbrella = [merge(P), merge([part(canopy, '#e9eef0', null, M(0, 0.86))])]; }
    // a sandbag (土のう): woven sacking, filled, folded over at the mouth
    { const g = new THREE.SphereGeometry(0.5, 14, 8); g.scale(0.6, 0.13, 0.4); g.translate(0, 0.065, 0);
      out.bag = [merge([part(g, '#ffffff', AT.bagT)])]; }
    // an empty paint pail: white plastic, a wire handle
    out.pail = [merge([part(Cy(0.15, 0.135, 0.33, 18, true), '#eeeeea', null, M(0, 0.165)), part(Cy(0.135, 0.135, 0.01, 18), '#e2e2dd', null, M(0, 0.005)),
      part(new THREE.TorusGeometry(0.15, 0.004, 4, 18, Math.PI), '#8d9296', null, M(0, 0.33, 0, 0, Math.PI / 2))])];
    // a bundle of six scaffold pipes (単管パイプ, 48.6 mm) banded twice
    { const P = [];
      for (let k = 0; k < 6; k++) P.push(part(Cy(0.024, 0.024, 2.0, 8), '#8f9397', null, M(-0.06 + (k % 3) * 0.05, 0.026 + Math.floor(k / 3) * 0.045, 0, 0, 0, Math.PI / 2)));
      for (const x of [-0.6, 0.6]) P.push(part(B(0.02, 0.12, 0.18), '#3d5a7a', null, M(x, 0.05, -0.01)));
      out.pipe = [merge(P)]; }
    return out;
  }

  // ------------------------------------------------------------------ the bodies' shapes (cannon-es)
  function shapes(C, k) {
    const V = (x, y, z) => new C.Vec3(x, y, z), Q = (x, y, z) => new C.Quaternion().setFromEuler(x, y, z);
    switch (k) {
      case 'cone': return [[new C.Box(V(0.19, 0.015, 0.19)), V(0, 0.015, 0)], [new C.Cylinder(0.035, 0.155, 0.64, 8), V(0, 0.38, 0)]];
      case 'cones': return [[new C.Box(V(0.19, 0.015, 0.19)), V(0, 0.015, 0)], [new C.Cylinder(0.04, 0.16, 0.85, 8), V(0, 0.45, 0)]];
      case 'bar': return [[new C.Cylinder(0.018, 0.018, 1.96, 6), V(0, 0, 0), Q(0, 0, Math.PI / 2)]];
      case 'barrier': return [[new C.Box(V(0.6, 0.12, 0.02)), V(0, 0.6, 0)], [new C.Box(V(0.03, 0.4, 0.27)), V(-0.56, 0.4, 0)], [new C.Box(V(0.03, 0.4, 0.27)), V(0.56, 0.4, 0)]];
      case 'sign': return [[new C.Box(V(0.24, 0.45, 0.012)), V(0, 0.46, 0.12), Q(-0.25, 0, 0)], [new C.Box(V(0.24, 0.45, 0.012)), V(0, 0.46, -0.12), Q(0.25, 0, 0)]];
      case 'recycle': return [[new C.Box(V(0.25, 0.43, 0.19)), V(0, 0.43, 0)]];
      case 'can': return [[new C.Cylinder(0.033, 0.033, 0.122, 8), V(0, 0.061, 0)]];
      case 'card': return [[new C.Box(V(0.23, 0.15, 0.18)), V(0, 0.15, 0)]];
      case 'bike': return [[new C.Cylinder(0.32, 0.32, 0.04, 10), V(0, 0.335, 0.53), Q(0, 0, Math.PI / 2)], [new C.Box(V(0.13, 0.015, 0.04)), V(0, 0.015, -0.5)],
        [new C.Box(V(0.02, 0.17, 0.45)), V(0, 0.62, 0)], [new C.Box(V(0.28, 0.02, 0.03)), V(0, 0.98, 0.3)], [new C.Box(V(0.17, 0.12, 0.13)), V(0, 0.86, 0.6)],
        [new C.Cylinder(0.31, 0.31, 0.04, 10), V(0, 0.345, -0.53), Q(0, 0, Math.PI / 2)]];
      case 'umbrella': return [[new C.Cylinder(0.05, 0.47, 0.2, 8), V(0, 0.86, 0)], [new C.Box(V(0.02, 0.38, 0.02)), V(0, 0.4, 0)]];
      case 'bag': return [[new C.Box(V(0.3, 0.06, 0.2)), V(0, 0.06, 0)]];
      case 'pail': return [[new C.Cylinder(0.15, 0.135, 0.33, 10), V(0, 0.165, 0)]];
      case 'pipe': return [[new C.Box(V(1.0, 0.045, 0.08)), V(0, 0.045, 0)]];
    }
    return [[new C.Box(V(0.2, 0.2, 0.2)), V(0, 0.2, 0)]];
  }

  function create(o) {
    const { THREE, world, data, floor, wall, road, posts, knock, weather, seen, note, staff, streetLit } = o;
    const items = [], byKind = {};
    const root = new THREE.Group(); root.name = 'loose'; world.add(root);
    const st = { loaded: false, failed: '', bodies: 0, awake: 0, field: 0, stepMs: 0, stepMax: 0, fieldMs: 0, knocks: 0, hits: 0, toppled: 0, back: 0, righted: 0, noted: 0, umbrellas: 0, shown: 0, items };
    let mats = null, geos = null, meshes = {}, shownAny = false;

    // the things, from the map's list (and the works yard's, site.js), each with its home: where it is put back
    let seq = 0;
    function add(it) {
      const k = it.k === 'signB' ? 'sign' : it.k, K = KINDS[k];
      if (!K) return null;
      const t = { id: it.id || `${it.k}${seq++}`, k, look: it.k, K, home: { x: it.at[0], y: it.at[1], z: it.z ?? null, h: (it.h || 0) * Math.PI / 180, up: it.up || 0 }, door: it.door || null,
        label: it.label ?? (seq % 4), group: it.group || null, on: it.on || null, x: it.at[0], y: it.at[1], z: 0, q: new THREE.Quaternion(), body: null, inst: -1,
        moved: false, rest: 0, restSeen: 0, tilt: 0, fallen: false, touch: -99, by: '', post: null, staffT: 0, spawn: !!it.spawn, gone: false, life: it.life || 0 };
      items.push(t); (byKind[t.look] || (byKind[t.look] = [])).push(t);
      return t;
    }
    for (const s of (data && data.spots) || []) for (const it of s.items || []) add(Object.assign({ door: s.door }, it));
    for (const it of o.extra || []) add(it);

    // the models, made the first time anything is to be drawn
    function make() {
      geos = models(THREE);
      const map = atlas(THREE);
      const base = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.55, metalness: 0.05 });
      const clear = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
      for (const m of [base, clear]) if (streetLit) { const own = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (own) own.call(m, sh, r); streetLit(sh); }; m.customProgramCacheKey = () => 'loose-lit'; }
      mats = [base, clear];
      for (const [look, list] of Object.entries(byKind)) {
        const g = geos[look] || geos[list[0].k];
        meshes[look] = g.map((geo, i) => {
          const m = new THREE.InstancedMesh(geo, mats[i], list.length);
          m.name = `loose_${look}${i ? '_clear' : ''}`; m.frustumCulled = false; m.castShadow = i === 0; m.receiveShadow = i === 0;
          m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          root.add(m); return m;
        });
        list.forEach((t, i) => { t.inst = i; });
      }
      // a can's label: its quarter of the atlas's strip, a shift of u by the thing's own number (aLabel, per instance)
      const can = meshes.can && meshes.can[0];
      if (can) {
        can.geometry.setAttribute('aLabel', new THREE.InstancedBufferAttribute(new Float32Array(byKind.can.map(t => t.label % 4)), 1));
        const m = can.material = base.clone();
        m.onBeforeCompile = sh => { if (streetLit) streetLit(sh); sh.vertexShader = 'attribute float aLabel;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMapUv.x += aLabel * 0.0625;'); };
        m.customProgramCacheKey = () => 'loose-can';
      }
    }

    // ------------------------------------------------ where a thing stands: its pose drawn
    const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), qy = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    function homeZ(t, zh) {
      if (t.home.z == null) { const f = floor(t.home.x, t.home.y, zh); t.home.z = f == null ? zh : f; }
      return t.home.z + (t.home.up || 0);
    }
    function putHome(t, zh) {
      t.x = t.home.x; t.y = t.home.y; t.z = homeZ(t, zh);
      t.q.setFromAxisAngle(up, Math.PI - t.home.h);
      if (t.on) { // (a bar: lying across the tops of the two cones it joins, or a thing stacked on another)
        const a = items.find(q => q.id === t.on[0]), b = t.on[1] ? items.find(q => q.id === t.on[1]) : null;
        if (a && b) { t.x = (a.home.x + b.home.x) / 2; t.y = (a.home.y + b.home.y) / 2; t.home.x = t.x; t.home.y = t.y; t.z = Math.max(homeZ(a, zh), homeZ(b, zh)) + 0.72; t.q.setFromAxisAngle(up, Math.atan2(b.home.y - a.home.y, b.home.x - a.home.x)); }
      }
      t.moved = false; t.fallen = false; t.rest = 0; t.restSeen = 0; t.tilt = 0; t.staffT = 0; t.noStaff = false;
    }
    function draw(t, show) {
      const ms = meshes[t.look];
      if (!ms) return;
      if (show && !t.gone) { v3.set(t.x, t.z, -t.y); m4.compose(v3, t.q, one); } else m4.compose(zero, qy, zero);
      for (const m of ms) { m.setMatrixAt(t.inst, m4); m.instanceMatrix.needsUpdate = true; }
    }

    // ------------------------------------------------ the physics: loaded once, on the walk's first approach
    let C = null, W = null, loading = null, groundMat = null, field = null, building = null;
    const kinMats = {}, movers = { me: null, car: null, cars: new Map() };
    let gripWet = -1;
    function load() {
      if (loading) return loading;
      const url = new URL('vendor/cannon-es/cannon-es.js', document.baseURI).href;
      loading = import(url).then(mod => {
        C = mod;
        W = new C.World({ gravity: new C.Vec3(0, -9.81, 0), allowSleep: true });
        W.broadphase = new C.SAPBroadphase(W);
        W.solver.iterations = 8; W.defaultContactMaterial.friction = 0.5; W.defaultContactMaterial.restitution = 0.1;
        W.defaultContactMaterial.contactEquationStiffness = 1e7; W.defaultContactMaterial.contactEquationRelaxation = 3;
        groundMat = new C.Material('ground');
        for (const [k, K] of Object.entries(KINDS)) { const m = kinMats[k] = new C.Material(k); W.addContactMaterial(new C.ContactMaterial(groundMat, m, { friction: K.friction, restitution: K.bounce })); }
        // you and your car: kinematic, moved where the game puts them (their speed given so that what they meet is pushed)
        const me = movers.me = new C.Body({ type: C.Body.KINEMATIC, mass: 0 });
        me.addShape(new C.Sphere(0.24), new C.Vec3(0, 0.32, 0)); me.addShape(new C.Sphere(0.24), new C.Vec3(0, 0.82, 0)); me.addShape(new C.Sphere(0.2), new C.Vec3(0, 1.3, 0));
        me.collisionFilterGroup = 2; me.collisionFilterMask = 1; me.who = 'me'; me.allowSleep = false; // (a mover meets only the things: never the ground or the posts, which would cost a narrowphase every step for nothing; and never asleep, or a sleeping thing it walks into would not be met)
        W.addBody(me);
        // (a dog, dog.js: low and long, his shoulder at 0.6 m, his chest before his middle and his hindquarters behind it)
        const him = movers.dog = new C.Body({ type: C.Body.KINEMATIC, mass: 0 });
        for (const d of [-0.3, 0, 0.3]) him.addShape(new C.Sphere(0.17), new C.Vec3(0, 0.44, d));
        him.collisionFilterGroup = 2; him.collisionFilterMask = 0; him.who = 'me'; him.allowSleep = false; W.addBody(him);
        st.loaded = true;
      }).catch(e => { st.failed = String(e && e.message || e); console.warn('loose: the physics did not load', e); });
      return loading;
    }
    function carBody(box, who) {
      const b = new C.Body({ type: C.Body.KINEMATIC, mass: 0 });
      b.addShape(new C.Box(new C.Vec3(box.hw, Math.max(0.3, (box.top - 0.15) / 2), box.hl)), new C.Vec3(0, 0.15 + Math.max(0.3, (box.top - 0.15) / 2), 0));
      b.collisionFilterGroup = 2; b.collisionFilterMask = 1; b.who = who; b.dims = [box.hl, box.hw, box.top]; b.allowSleep = false;
      W.addBody(b); return b;
    }
    function moveKin(b, x, y, z, h, dt) {
      const nx = x, ny = z, nz = -y;
      // (its speed from where the game had it last frame, never from its own position: the step moves a kinematic body on by
      // its speed, so read back it is already about where the game puts it next, and the speed taken from it came out near
      // nothing every other frame: a walker who pushed one frame in two, and slipped through a shop's board one try in
      // five (walk4, 4 December). A jump further than it could move in the frame is a move made by the game, a seat or a
      // place set, not a run, and carries no speed into what it lands beside)
      const L = b.last;
      if (L && dt > 0) { b.velocity.set((nx - L[0]) / dt, (ny - L[1]) / dt, (nz - L[2]) / dt); if (b.velocity.length() > (b.who === 'me' ? 9 : 36)) b.velocity.set(0, 0, 0); } else if (!L) b.velocity.set(0, 0, 0);
      b.last = [nx, ny, nz];
      b.position.set(nx, ny, nz); b.quaternion.setFromEuler(0, Math.PI - (h || 0), 0);
      b.aabbNeedsUpdate = true;
    }

    // the ground round you, a heightfield sampled from the walking grid over several frames (walls a steep rise)
    function startField(cx, cy, zh) {
      const n = Math.round(HALF * 2 / CELL) + 1;
      building = { cx: Math.round(cx), cy: Math.round(cy), zh, n, i: 0, H: Array.from({ length: n }, () => new Array(n).fill(0)), ms: 0 };
    }
    function stepField() {
      if (!building) return;
      const t0 = performance.now(), b = building, n = b.n, x0 = b.cx - HALF, y0 = b.cy - HALF;
      let k = 0;
      while (b.i < n * n && k < SAMPLES) {
        const i = Math.floor(b.i / n), j = b.i % n, x = x0 + i * CELL, y = y0 + j * CELL;
        const f = floor(x, y, b.zh + 1.2);
        let h = f == null ? b.zh : f;
        if (f == null || wall(x, y, h + 0.6)) h += WALL;
        b.H[i][j] = h; b.i++; k++;
      }
      b.ms += performance.now() - t0;
      if (b.i < n * n) return;
      // made: in, in place of the last one
      const shape = new C.Heightfield(b.H, { elementSize: CELL });
      const body = new C.Body({ mass: 0, material: groundMat });
      body.addShape(shape);
      body.position.set(x0, 0, -y0); body.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
      body.collisionFilterGroup = 4; body.collisionFilterMask = 1; // (the fixed world: group 4, met by the things only)
      if (field) { W.removeBody(field.body); if (field.posts) W.removeBody(field.posts); }
      W.addBody(body);
      field = { cx: b.cx, cy: b.cy, body, H: b.H, n }; st.field++; st.fieldMs = +b.ms.toFixed(1);
      building = null;
      // the posts within it (lamp posts, trunks, the yard's hoarding): one fixed body of square columns, each the post's width
      const pb = new C.Body({ mass: 0, material: groundMat });
      if (posts) posts.near(b.cx, b.cy, HALF, p => { if (p.soft || p.loose) return; pb.addShape(new C.Box(new C.Vec3(p.r, 2, p.r)), new C.Vec3(p.x - b.cx, p.z + 2, -(p.y - b.cy))); });
      if (pb.shapes.length) { pb.position.set(b.cx, 0, -b.cy); pb.collisionFilterGroup = 4; pb.collisionFilterMask = 1; W.addBody(pb); field.posts = pb; }
    }
    const inField = (x, y, m = 1) => field && Math.abs(x - field.cx) < HALF - m && Math.abs(y - field.cy) < HALF - m;

    function makeBody(t) {
      const K = t.K, b = new C.Body({ mass: K.mass, material: kinMats[t.k], linearDamping: K.light ? 0.25 : 0.04, angularDamping: K.light ? 0.4 : 0.12, allowSleep: true, sleepSpeedLimit: 0.12, sleepTimeLimit: 0.5 });
      for (const [s, off, q] of shapes(C, t.k)) b.addShape(s, new C.Vec3(off.x, off.y - K.com, off.z), q);
      // where its origin is: com over its foot, along its own up
      v3.set(0, K.com, 0).applyQuaternion(t.q);
      b.position.set(t.x + v3.x, t.z + v3.y, -t.y + v3.z);
      b.quaternion.set(t.q.x, t.q.y, t.q.z, t.q.w);
      b.collisionFilterGroup = 1; b.collisionFilterMask = K.heavy ? 5 : 7; // (the things, the movers, the fixed world; a walker does not shove a sandbag: your car does, its group added while you drive)
      b.thing = t;
      b.addEventListener('collide', e => hit(t, e));
      W.addBody(b);
      b.sleep();
      t.body = b; st.bodies++;
      if (t.k === 'bar' && t.on && t.on[1]) bind(t);
    }
    function dropBody(t) {
      if (!t.body) return;
      if (t.joints) { for (const j of t.joints) W.removeConstraint(j); t.joints = null; }
      W.removeBody(t.body); t.body = null; st.bodies--;
    }
    // a bar's two rings over its cones' tops: held there until a cone is tipped or the bar is lifted off
    function bind(t) {
      const a = items.find(q => q.id === t.on[0]), b = items.find(q => q.id === t.on[1]);
      if (!a || !b || !a.body || !b.body) return;
      const top = 0.7 - a.K.com;
      const half = Math.min(0.97, Math.hypot(b.home.x - a.home.x, b.home.y - a.home.y) / 2); // (its rings where the cones stand: never pulled apart from the first step)
      t.joints = [[a, -half], [b, half]].map(([c, u]) => {
        const j = new C.PointToPointConstraint(c.body, new C.Vec3(0, top, 0), t.body, new C.Vec3(u, 0, 0), 60);
        W.addConstraint(j); j.cone = c; return j;
      });
    }
    // what it sounds like when it meets something, and who touched it
    function hit(t, e) {
      const other = e.body, now = clockS;
      if (other && other.who) { t.touch = now; t.by = other.who; }
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (v < 0.35 || now - (t.knockT || 0) < 0.09) return;
      t.knockT = now;
      const d = Math.hypot(t.x - view.x, t.y - view.y), lvl = clamp(v / 4, 0, 1) * clamp(10 / Math.max(4, d), 0, 1) * (t.K.mass < 0.1 ? 0.55 : 1);
      if (lvl < 0.03) return;
      st.hits++;
      const pan = clamp(Math.sin(Math.atan2(t.x - view.x, t.y - view.y) - view.yaw), -1, 1);
      if (knock && knock(t.K.mat, lvl, pan, wx.wet || 0)) st.knocks++;
    }

    // ------------------------------------------------ the crowd steps round what stands on the pavement
    function postSync(t) {
      if (!posts) return;
      if (!t.roadAt || Math.abs(t.roadAt[0] - t.x) + Math.abs(t.roadAt[1] - t.y) > 0.3) t.roadAt = [t.x, t.y, !!(road && road(t.x, t.y))]; // (asked again only when it has moved)
      const want = !t.gone && t.k !== 'can' && t.k !== 'bar' && !t.roadAt[2];
      const r = t.fallen ? Math.max(0.3, t.K.r * 1.2) : t.K.r;
      if (want && !t.post) { t.post = posts.add(t.x, t.y, t.z, r, 'loose'); t.post.soft = !t.K.heavy; t.post.loose = t.id; }
      else if (!want && t.post) { posts.remove(t.post); t.post = null; }
      else if (t.post && (Math.abs(t.post.x - t.x) > 0.05 || Math.abs(t.post.y - t.y) > 0.05 || t.post.r !== r)) { posts.move(t.post, t.x, t.y, t.z); t.post.r = r; }
    }

    // ------------------------------------------------ someone from the shop sets a fallen board right
    const crew = [];
    function sendStaff(t) {
      const rig = staff ? staff() : null;
      if (!rig || !rig.root) return false;
      const door = t.door || [t.home.x + Math.sin(t.home.h) * -2, t.home.y + Math.cos(t.home.h) * -2];
      const c = { t, rig, x: door[0], y: door[1], z: homeZ(t, view.z), from: door, phase: 'out', T: 0 };
      rig.root.position.set(c.x, c.z, -c.y); root.add(rig.root); crew.push(c); t.staffT = -1;
      return true;
    }
    function crewTick(dt) {
      for (let i = crew.length - 1; i >= 0; i--) {
        const c = crew[i], t = c.t, rig = c.rig;
        let to = null, speed = 0;
        c.age = (c.age || 0) + dt;
        if (c.age > 75 && c.phase !== 'set') { root.remove(rig.root); crew.splice(i, 1); t.noStaff = true; continue; } // (kept from it a minute and more: given up; the board goes back out of sight)
        if (c.phase === 'out') to = [t.x, t.y];
        else if (c.phase === 'back') to = c.from;
        if (to) {
          const dx = to[0] - c.x, dy = to[1] - c.y, d = Math.hypot(dx, dy), reach = c.phase === 'out' ? 0.75 : 0.2;
          // (with a margin: walked to exactly its reach, rounding left it a hair outside and it crept on by ever smaller steps)
          if (d > reach + 0.03) { speed = 1.4; const s = Math.min(d - reach, speed * dt); c.x += dx / d * s; c.y += dy / d * s; rig.root.rotation.y = Math.atan2(dx, -dy); }
          else if (c.phase === 'out') { c.phase = 'set'; c.T = 0; c.q0 = t.q.clone(); c.p0 = [t.x, t.y, t.z]; if (t.body) dropBody(t); }
          else { root.remove(rig.root); if (rig.dispose) rig.dispose(); crew.splice(i, 1); continue; }
        }
        if (c.phase === 'set') { // lifted, stood up and put back where it stands, in a second and a half
          c.T += dt; const k = clamp((c.T - 0.4) / 1.1, 0, 1), e = k * k * (3 - 2 * k);
          const hq = new THREE.Quaternion().setFromAxisAngle(up, Math.PI - t.home.h);
          t.q.copy(c.q0).slerp(hq, e); t.x = lerp(c.p0[0], t.home.x, e); t.y = lerp(c.p0[1], t.home.y, e); t.z = lerp(c.p0[2], homeZ(t, view.z), e) + Math.sin(e * Math.PI) * 0.08;
          rig.root.rotation.y = Math.atan2(t.x - c.x, -(t.y - c.y));
          if (k >= 1) { putHome(t, view.z); c.phase = 'back'; st.righted++; }
        }
        c.z = homeZ(t, view.z);
        rig.root.position.set(c.x, c.z, -c.y);
        if (rig.animate) rig.animate(dt, speed, 'ground', clockS);
      }
    }

    // ------------------------------------------------ the wind's things: an umbrella let go of in a gust
    function umbrellaChance(dt, me) {
      if (!(wx.rain > 0.15) || !((wx.speed || 0) > 4.5) || items.some(t => t.k === 'umbrella' && !t.gone) || Math.random() > dt / 15) return;
      const w = Math.hypot(wx.wind.x, wx.wind.z) || 1, ux = -wx.wind.x / w, uy = wx.wind.z / w; // (map frame: upwind is against where it blows to)
      for (let k = 0; k < 16; k++) {
        const d = 6 + Math.random() * 6, sx = me.x + ux * d + (Math.random() - 0.5) * 6, sy = me.y + uy * d + (Math.random() - 0.5) * 6, f = floor(sx, sy, me.z + 1);
        if (f == null || wall(sx, sy, f + 0.6) || Math.abs(f - me.z) > 1.5 || (road && road(sx, sy))) continue;
        const t = add({ k: 'umbrella', at: [sx, sy], h: Math.random() * 360, spawn: true, life: 90 });
        if (!t) return;
        if (!meshes.umbrella) { // (made now: an umbrella's instanced meshes, the first one the walk has seen)
          const g = geos.umbrella; meshes.umbrella = g.map((geo, i) => { const m = new THREE.InstancedMesh(geo, mats[i], 2); m.frustumCulled = false; m.castShadow = i === 0; m.name = `loose_umbrella${i ? '_clear' : ''}`; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let q = 0; q < 2; q++) m.setMatrixAt(q, new THREE.Matrix4().makeScale(0, 0, 0)); root.add(m); return m; });
        }
        t.inst = 0; // (one at a time)
        putHome(t, me.z); t.home.z = null; t.z = f + 0.02;
        t.q.setFromEuler(new THREE.Euler(1.2, Math.random() * 6, 0)); // (lying on its side, as one is dropped)
        st.umbrellas++;
        return;
      }
    }

    // ------------------------------------------------ the frame
    let clockS = 0, acc = 0, hidden = true;
    const view = { x: 0, y: 0, z: 0, yaw: 0 }, wx = { wind: { x: 0, z: 0 }, speed: 0, gust: 0, rain: 0, wet: 0 };
    const habit = [];
    function hide() {
      if (hidden) return;
      hidden = true; root.visible = false;
      for (const t of items) { if (t.body) dropBody(t); if (t.moved && !t.spawn) putHome(t, t.z); if (t.spawn) t.gone = true; if (t.post && posts) { posts.remove(t.post); t.post = null; } draw(t, false); }
      for (let i = items.length - 1; i >= 0; i--) if (items[i].gone) { const t = items[i]; items.splice(i, 1); const L = byKind[t.look]; L.splice(L.indexOf(t), 1); }
      for (const c of crew) root.remove(c.rig.root); crew.length = 0;
    }
    function tick(dt, { player, car, cars = [], view: vw }) {
      dt = Math.min(dt, 0.1); clockS += dt;
      if (vw) Object.assign(view, vw);
      view.z = player.z;
      if (hidden) { hidden = false; root.visible = true; }
      const me = player.mode === 'car' && car ? { x: car.x, y: car.y, z: car.z } : player;
      if (weather) { const w = weather(); if (w) { wx.wind = w.wind || wx.wind; wx.speed = w.speed || 0; wx.gust = w.gust || 0; wx.rain = w.rain || 0; wx.wet = w.wet || 0; } }

      // drawn within SHOW of you; nothing made until something is
      let anyNear = false, nearest = 1e9;
      for (const t of items) { const d = Math.hypot(t.home.x - me.x, t.home.y - me.y); t.d = d; if (d < SHOW) anyNear = true; if (d < nearest) nearest = d; }
      if (!anyNear) { if (shownAny) { for (const t of items) if (!t.body) draw(t, false); shownAny = false; st.shown = 0; } return; }
      if (!geos) { make(); for (const t of items) putHome(t, me.z); }
      shownAny = true;

      // the physics, within reach (and its ground given up when nothing is: walked away, or driven off)
      let reach = nearest;
      for (const t of items) if (t.body || (t.moved && !t.gone)) reach = Math.min(reach, Math.hypot(t.x - me.x, t.y - me.y));
      const wantPhys = reach < NEAR + 8;
      if (wantPhys && !C && !st.failed) load();
      if (C && !wantPhys && (field || building)) { for (const t of items) if (t.body) dropBody(t); if (field) { W.removeBody(field.body); if (field.posts) W.removeBody(field.posts); } field = null; building = null; }
      if (C && wantPhys) {
        if (!field && !building) startField(me.x, me.y, me.z);
        else if (field && !building && Math.hypot(me.x - field.cx, me.y - field.cy) > RECENTRE) startField(me.x, me.y, me.z);
        stepField();
      }
      const live = !!(C && field);
      if (live) {
        // things in reach given a body, things out of it (or off the patch) theirs taken
        for (const t of items) {
          if (t.gone) continue;
          const d = Math.hypot(t.x - me.x, t.y - me.y);
          // (a bar on its cones waits for both of theirs, so that it is held from its first step and does not fall off their tops)
          const held = t.k === 'bar' && t.on && t.on[1] && !t.moved && t.on.some(id => { const c = items.find(q => q.id === id); return !c || !c.body; });
          if (!t.body && !held && d < NEAR && inField(t.x, t.y, 2) && t.staffT >= 0 && !crew.some(c => c.t === t)) makeBody(t);
          else if (t.body && (d > FAR || !inField(t.x, t.y, 1))) {
            // out of reach while still moving: never left hanging where it was. A thing the wind brought goes; any other
            // comes to rest on the ground where it is, lying down if it was falling (and goes home once it is unseen)
            const awake = t.body.sleepState !== C.Body.SLEEPING;
            dropBody(t);
            if (t.spawn) t.gone = true;
            else if (awake) { const f = floor(t.x, t.y, t.z + 1); if (f != null && t.z > f + 0.05) { t.z = f + (t.tilt > 30 ? Math.min(0.2, t.K.r * 0.5) : 0); if (t.tilt > 30) t.q.setFromEuler(new THREE.Euler(Math.PI / 2, Math.random() * 6.28, 0, 'YXZ')); } }
          }
        }
        for (const t of items) if (t.k === 'bar' && t.body && !t.joints && !t.moved && t.on) { const a = items.find(q => q.id === t.on[0]), b = items.find(q => q.id === t.on[1]); if (a && a.body && b && b.body && !a.moved && !b.moved) bind(t); }
        // you, your car and the traffic near you
        const walking = player.mode === 'foot';
        movers.me.collisionFilterMask = walking ? 1 : 0;
        moveKin(movers.me, player.x, player.y, player.z, player.h, dt);
        movers.dog.collisionFilterMask = player.mode === 'dog' ? 1 : 0;
        if (player.mode === 'dog') moveKin(movers.dog, player.x, player.y, player.z, player.h, dt);
        if (car && player.mode === 'car') { if (!movers.car || movers.car.dims[0] !== car.hl) { if (movers.car) W.removeBody(movers.car); movers.car = carBody(car, 'car'); } moveKin(movers.car, car.x, car.y, car.z, car.h, dt); movers.car.collisionFilterMask = 1; }
        else if (movers.car) { W.removeBody(movers.car); movers.car = null; }
        // (each car of the traffic keeps its own body while it is near, so that its speed is its own)
        const want = new Set();
        for (const b of cars) { const ref = b.car || b.ref; if (!ref || want.size >= 6 || Math.hypot(b.x - me.x, b.y - me.y) > 24) continue; want.add(ref); let k = movers.cars.get(ref); if (!k) movers.cars.set(ref, k = carBody(b, 'traffic')); moveKin(k, b.x, b.y, b.z, b.h, dt); }
        for (const [ref, k] of movers.cars) if (!want.has(ref)) { W.removeBody(k); movers.cars.delete(ref); }
        // the heavy things your car moves: their mask takes the car's group while you drive
        // (and a thing lying flat is stepped over, not pressed along under your feet: a walker meets only what stands)
        // (once stepped over it stays so until it stands again or lies still: let back in while your feet are in it, the
        // solver threw it clear at once, metres off)
        for (const t of items) if (t.body) {
          if (t.fallen && t.k !== 'can' && t.k !== 'umbrella') t.over = true;
          else if (t.over && ((t.tilt < 30 && clockS - t.touch > 1) || t.body.sleepState === C.Body.SLEEPING) && Math.hypot(t.x - player.x, t.y - player.y) > t.K.r + 0.4) t.over = false;
          t.body.collisionFilterMask = player.mode === 'car' || !(t.K.heavy || t.over) ? 7 : 5;
        }
        // wet paving: a little less grip (a fifth, at its wettest)
        { const wet = wx.wet || 0; if (Math.abs(wet - gripWet) > 0.08) { gripWet = wet; for (const cm of W.contactmaterials) { const K = KINDS[cm.materials[1].name]; if (K) cm.friction = K.friction * (1 - 0.2 * wet); } } }
        // the wind on the light things: drag on the air's speed past them (near the ground about half the 10 m wind)
        const ax = wx.wind.x * 0.55, az = wx.wind.z * 0.55;
        st.wind = +Math.hypot(ax, az).toFixed(1);
        for (const t of items) {
          const b = t.body;
          if (!b) continue;
          const rx = ax - b.velocity.x, rz = az - b.velocity.z, rv = Math.hypot(rx, rz), k = 0.5 * 1.2 * t.K.drag * rv;
          if (k * rv > (t.K.light ? 0.2 : 4)) { b.wakeUp(); b.applyForce(new C.Vec3(rx * k, t.K.light ? rv * k * 0.18 : 0, rz * k), b.position.vadd(new C.Vec3(0, t.K.light ? 0.25 : 0.1, 0))); }
        }
        // the step, at a fixed 60 Hz (three at most a frame)
        const t0 = performance.now();
        acc += dt; let n = 0;
        while (acc >= STEP && n < 3) { W.step(STEP); acc -= STEP; n++; }
        if (n === 3) acc = 0;
        // nothing goes faster across the ground than what moved it could make it: a walker kicks a thing on at most at about
        // twice its pace, a car at about its speed and a half; the rest of a speed after a step is the solver's push out of
        // an overlap, not a blow, and is taken away (the fall under gravity is left as it is)
        // (each thing by the movers within reach of it, not the fastest anywhere: a car passing on the street 20 m off let a
        // board the walker pushed go at the car's speed, and the solver's push out of an overlap threw it 9.5 m, main's walk2)
        const ks = [movers.me, movers.dog, movers.car, ...movers.cars.values()].filter(k => k && k.collisionFilterMask);
        const wind = Math.hypot(ax, az);
        for (const t of items) {
          const b = t.body; if (!b) continue;
          let fast = 0;
          for (const k of ks) {
            const reach = (k.dims ? Math.hypot(k.dims[0], k.dims[1]) : 0.3) + (t.K.r || 0.5) + 1;
            // (a dog at a run has the pace and not the weight: a shop's board he runs into falls and slides a metre. Given his
            // seven metres a second it went twenty metres, into the road)
            // (a walker, ten times a thing's weight and more, gives it at most its own pace and the thing's bounce on it: (1 + e)
            // times the pace. At twice the pace and the wind besides, a 7 kg board the walker pushed went at 9 m/s on wet
            // paving, the cap the solver's push out of the overlap reached, and slid 5 m: main's walk2, night and rain)
            if (Math.hypot(k.position.x - b.position.x, k.position.z - b.position.z) < reach) fast = Math.max(fast, k === movers.dog ? Math.min(2, Math.hypot(k.velocity.x, k.velocity.z)) : Math.hypot(k.velocity.x, k.velocity.z) * (k.who === 'me' ? 1 + (t.K.bounce || 0) : 1.5));
          }
          t.capHold = Math.max(Math.max(3, fast + 1.5), (t.capHold || 0) - 25 * dt); // (what a blow allowed it, let go over half a second: a thing a car struck flies on out of its reach)
          const cap = t.capHold + (t.K.light || t.K.drag / t.K.mass > 0.1 ? wind : 0), v = Math.hypot(b.velocity.x, b.velocity.z); // (the wind's speed only for what it can carry: an umbrella, a can, a card)
          if (v > cap) { b.velocity.x *= cap / v; b.velocity.z *= cap / v; st.capped = (st.capped || 0) + 1; }
        }
        // a shop's board met by a dog at a run goes over, the way he was going, and he is over it: he hits it below its middle,
        // which only slides a thing, and he shoved one standing ten metres down the street before him
        if (player.mode === 'dog') for (const t of items) if (t.body && t.K.right && !t.over && t.by === 'me' && clockS - t.touch < 0.12 && t.tilt < 30) {
          const v = movers.dog.velocity, s = Math.hypot(v.x, v.z); if (s < 1.5) continue;
          const dx = v.x / s, dz = v.z / s;
          tip(t, dx, dz);
        }
        const ms = performance.now() - t0; st.stepMs = lerp(st.stepMs, ms, 0.1); st.stepMax = Math.max(st.stepMax * 0.995, ms);
        // the bars let go of a cone that tips
        for (const t of items) if (t.joints) { const tipped = t.joints.some(j => { const c = j.cone.body; if (!c) return true; v3.set(0, 1, 0).applyQuaternion(new THREE.Quaternion(c.quaternion.x, c.quaternion.y, c.quaternion.z, c.quaternion.w)); return v3.y < 0.85; }); if (tipped) { for (const j of t.joints) W.removeConstraint(j); t.joints = null; } }
        // the poses read back
        let awake = 0;
        for (const t of items) {
          const b = t.body;
          if (!b) continue;
          if (b.sleepState !== C.Body.SLEEPING) awake++;
          t.q.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
          v3.set(0, t.K.com, 0).applyQuaternion(t.q);
          t.x = b.position.x - v3.x; t.y = -(b.position.z - v3.z); t.z = b.position.y - v3.y;
          if (t.z < homeZ(t, me.z) - 6) { dropBody(t); putHome(t, me.z); continue; } // (through the ground somewhere: home, at once)
        }
        st.awake = awake;
      }

      // moved, fallen, settled, seen; who knocked it over; home again out of sight
      for (const t of items) {
        if (t.gone) continue;
        const ux = v3.set(0, 1, 0).applyQuaternion(t.q).y, tilt = Math.acos(clamp(ux, -1, 1)) * 180 / Math.PI;
        const wasFallen = t.fallen;
        t.tilt = tilt; t.fallen = tilt > 55 && t.k !== 'bar' && t.k !== 'pipe' && t.k !== 'bag';
        const off = Math.hypot(t.x - t.home.x, t.y - t.home.y);
        if (!t.moved && (off > 0.12 || (tilt > 8 && !t.spawn && t.k !== 'bar'))) t.moved = true;
        if (t.fallen && !wasFallen && clockS - t.touch < 3 && (t.by === 'me' || t.by === 'car')) {
          st.toppled++; habit.push({ s: clockS, x: t.x, y: t.y });
          while (habit.length && clockS - habit[0].s > HABIT_S) habit.shift();
          if (habit.length >= HABIT && note && note('strew', { x: t.x, y: t.y })) { st.noted++; habit.length = 0; }
        }
        const still = !t.body || t.body.sleepState === C.Body.SLEEPING || (t.body.velocity.length() < 0.06 && t.body.angularVelocity.length() < 0.15); // (lying still, if not yet put to sleep)
        if (t.moved && still) {
          const near = Math.hypot(t.x - me.x, t.y - me.y), look = seen ? seen(t.x, t.y, t.z + 0.3) : false;
          t.rest += dt; if (look) t.restSeen += dt; else t.restSeen = 0;
          // a shop's board, fallen: someone comes out and stands it up again, a few seconds after it lies still
          if (t.K.right && t.fallen && t.door && !t.noStaff && t.staffT >= 0 && near < 60 && !crew.some(c => c.t === t)) { t.staffT += dt; if (t.staffT > 4) { if (sendStaff(t)) continue; t.noStaff = true; } }
          const back = (!look && t.rest > BACK_S && near > 10) || (t.rest > SEEN_BACK_S && near > 25) || (!look && !t.body && near > FAR);
          if (back && !crew.some(c => c.t === t)) {
            if (t.body) dropBody(t);
            if (t.spawn) { t.gone = true; draw(t, false); if (t.post && posts) { posts.remove(t.post); t.post = null; } continue; }
            putHome(t, me.z); st.back++;
          }
        } else if (!t.moved) { t.rest = 0; }
        if (t.spawn && t.life && clockS > 0 && (t.age = (t.age || 0) + dt) > t.life && !(seen && seen(t.x, t.y, t.z))) { if (t.body) dropBody(t); t.gone = true; }
        if (t.staffT < 0 && !crew.some(c => c.t === t)) t.staffT = 0;
        postSync(t);
      }
      // a thing the wind brought and took away again: gone from the lists, its instance hidden
      for (let i = items.length - 1; i >= 0; i--) { const t = items[i]; if (!t.gone) continue; draw(t, false); if (t.post && posts) posts.remove(t.post); items.splice(i, 1); const L = byKind[t.look]; L.splice(L.indexOf(t), 1); }
      crewTick(dt);
      if (C && field) umbrellaChance(dt, me);
      let shown = 0;
      for (const t of items) { const s = t.d < SHOW && (t.K.small ? Math.hypot(t.x - view.x, t.y - view.y) < 45 : true); draw(t, s); if (s && !t.gone) shown++; }
      st.shown = shown;
    }
    // (for the harness: a push as a hand's, and every thing put home at once)
    function push(id, fx, fy, up = 0) { const t = items.find(q => q.id === id); if (!t || !t.body) return false; t.body.wakeUp(); t.body.applyImpulse(new C.Vec3(fx, up, -fy), t.body.position.vadd(new C.Vec3(0, 0.5, 0))); t.touch = clockS; t.by = 'me'; return true; }
    // (the dog's day, dogstage.js: one of the street's own cans, out of sight where it lies, set rolling from (x, y); it goes home as any moved thing does)
    function toss(k, x, y, z, vx, vy) {
      const t = C && field && inField(x, y, 2) && items.find(q => q.k === k && !q.gone && !q.moved && !(seen && seen(q.x, q.y, q.z)));
      if (!t) return null;
      if (t.body) dropBody(t);
      t.x = x; t.y = y; t.z = z + 0.05; t.q.setFromEuler(new THREE.Euler(Math.PI / 2, Math.atan2(vx, vy), 0, 'YXZ')); makeBody(t);
      if (t.body) { t.body.wakeUp(); t.body.velocity.set(vx, 0, -vy); }
      t.moved = true;
      return t;
    }
    // over it goes, the way (dx, dz) in three.js's frame, and whoever hit it is let over it
    function tip(t, dx, dz) {
      // (a wall close behind it: over to the side that is free, along the wall; into it, it only leant there)
      for (const [x, z] of [[dx, dz], [dz, -dx], [-dz, dx], [-dx, -dz]]) if (![0.5, 0.9, 1.3].some(d => wall(t.x + x * d, t.y - z * d, t.z + 0.4))) { dx = x; dz = z; break; }
      t.over = true; t.body.wakeUp(); t.body.velocity.set(dx * 1.1, 0.2, dz * 1.1); t.body.angularVelocity.set(dz * 5.5, 0, -dx * 5.5); // (at 3.4 it rocked and stood, met at a corner)
    }
    function topple(id, h) { const t = items.find(q => q.id === id); if (!t || !t.body || t.fallen) return false; tip(t, Math.sin(h), -Math.cos(h)); t.touch = clockS; t.by = 'me'; return true; }
    function home() { for (const t of items) { if (t.body) dropBody(t); if (!t.spawn) putHome(t, t.z); } }
    return { tick, hide, push, toss, topple, home, add, state: st, get crew() { return crew.map(c => ({ id: c.t.id, phase: c.phase, x: +c.x.toFixed(1), y: +c.y.toFixed(1), to: [+c.t.x.toFixed(1), +c.t.y.toFixed(1)], age: +(c.age || 0).toFixed(1) })); }, get physics() { return C ? { W, C } : null; }, root, items };
  }
  return { create, KINDS };
})();
