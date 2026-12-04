// Shibuya through the years: the walk's time view (docs/PAST.md, "Shibuya through the years"). From the walk's menu, a
// camera over the Scramble, and a line of years under it: 1964, 1973, the 1990s, 2012, today and what is planned. The
// buildings round the crossing come down and rise in the order they came and went, the street's lamps take the colour
// of their years (mercury's blue-white, the sodium orange, the LED's white), the traffic is the era's, a few signs of
// the time stand on the roofs, and a line under the year says one thing true of it, with where that is from.
//
// Nothing of it is loaded until the view is opened (game.js thenOpen fetches this script): its data
// (data/shibuya/then.json, cities/shibuya/then.py), the buildings that are gone (built here by the city's own geometry,
// buildings-geo.js, and drawn by the city's own facade material, so they are lit and windowed as today's are), the
// Tokyu Bunka Kaikan from the story's own model (assets/past/past.glb). Closed, all of it is let go.
//
// How a building comes and goes: the facade shader reads, by each building's bid, a texel of a presence texture
// (buildings.js uEraTex): how far it stands up out of its ground (0: gone, not drawn), and whether it is a plan (drawn
// as a white model). A building outside the ring round the crossing is held to its era's height (31 m in 1964, the
// law's limit then) by the same means.
//
//   create(ctx) -> { open(), close(), on, key(code), camera(dt, camera), era(id), state() }
//   ctx: { THREE, world, renderer, stage, touch, D (the map's data: B, T, scene), Wd (the world: buildings, roofKit,
//          night, U, SRC), terrain(x, y), street(on) (today's traffic, trains, helicopter and you, put away or back),
//          hour(min | null) -> the clock's minute (null: given back), blueMin, audio, onClose }
'use strict';
window.OEThen = (function () {
  const T_MS = 2600; // one era to the next
  const RISE = 0.62; // the share of a change's time that the rising takes (the going first, overlapping it)
  const ESC = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

  // the view's own look: the story's tokens (index.html :root), its eyebrow and its amber; the year large in the display
  // face, the line under it in the body's, where it is from in the mono's. The rest of the walk's interface is put away
  const CSS = `
.game-stage.then-on :is(.g-quest, .g-right, .g-reticle, .g-prompt, .g-labels, .g-vhud, .g-lens, .g-touch, .g-dialog, #g-walk-where, #g-walk-acts, #g-walk-keys, #g-walk-told, .g-toast, .g-marks, .g-chatter, .g-bubble) { display: none !important; }
.g-then { position: absolute; inset: 0; z-index: 30; pointer-events: none; color: var(--ink); font-family: var(--f-body); }
.g-then .gth-grain { position: absolute; inset: -50%; opacity: 0; pointer-events: none; mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E");
  animation: gth-grain 0.42s steps(5) infinite; transition: opacity 1.2s var(--ease); }
@keyframes gth-grain { 0% { transform: translate(0, 0); } 20% { transform: translate(-6%, 4%); } 40% { transform: translate(5%, -7%); } 60% { transform: translate(-3%, 8%); } 80% { transform: translate(7%, 2%); } }
.g-then::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: radial-gradient(ellipse at 50% 42%, transparent 55%, rgba(2, 4, 8, 0.55) 100%), linear-gradient(to top, rgba(2, 4, 8, 0.72), transparent 34%); }
.g-then > * { z-index: 1; }
.gth-top { position: absolute; top: max(20px, env(safe-area-inset-top)); left: 28px; right: 28px; display: flex; align-items: center; justify-content: space-between; }
.gth-top .eyebrow { color: var(--accent); display: flex; align-items: center; gap: 12px; }
.gth-top .eyebrow::before { content: ""; width: 28px; height: 1px; background: var(--accent); }
.gth-x { pointer-events: auto; min-width: 44px; min-height: 36px; padding: 6px 12px; background: var(--hud); color: var(--ink); border: 1px solid var(--line); border-radius: var(--r); -webkit-backdrop-filter: var(--blur); backdrop-filter: var(--blur); font: 400 13px var(--f-mono); cursor: pointer; }
.gth-x kbd { font: inherit; letter-spacing: 0.08em; }
.gth-card { position: absolute; left: 32px; bottom: 112px; width: min(440px, calc(100% - 64px)); padding: 18px 22px 16px; background: linear-gradient(100deg, var(--hud-solid), var(--hud)); border-left: 2px solid var(--accent); -webkit-backdrop-filter: var(--blur); backdrop-filter: var(--blur); box-shadow: var(--shadow); }
.gth-card.in { animation: gth-in 0.9s var(--ease); }
@keyframes gth-in { from { opacity: 0; transform: translateY(10px); } }
.gth-y { display: block; font: 600 46px/1 var(--f-display); letter-spacing: 0.02em; color: var(--ink); }
.gth-h { display: block; margin-top: 10px; font: 600 16px/1.3 var(--f-body); color: var(--accent); letter-spacing: 0.01em; }
.gth-l { margin: 8px 0 12px; font: 400 15px/1.55 var(--f-body); color: var(--ink); opacity: 0.9; }
.gth-s { display: block; font: 400 12px/1.4 var(--f-mono); letter-spacing: 0.06em; color: var(--muted); text-transform: uppercase; }
.gth-s::before { content: "— "; }
.gth-line { position: absolute; left: 50%; bottom: 30px; transform: translateX(-50%); display: flex; pointer-events: auto; }
.gth-line::before { content: ""; position: absolute; left: 34px; right: 34px; top: 15px; height: 1px; background: var(--line); }
.gth-line button { position: relative; min-width: 68px; padding: 30px 12px 8px; background: none; border: 0; color: var(--muted); font: 500 13px var(--f-mono); letter-spacing: 0.06em; cursor: pointer; transition: color 0.3s; }
.gth-line button i { position: absolute; top: 10px; left: 50%; width: 11px; height: 11px; margin-left: -5.5px; border-radius: 50%; border: 1px solid var(--muted); background: var(--bg); transition: all 0.4s var(--ease); }
.gth-line button:hover, .gth-line button:focus-visible { color: var(--ink); }
.gth-line button[aria-checked="true"] { color: var(--ink); }
.gth-line button[aria-checked="true"] i { background: var(--accent); border-color: var(--accent); box-shadow: 0 0 14px var(--accent); transform: scale(1.15); }
.gth-keys { position: absolute; right: 30px; bottom: 40px; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; margin: 0; font: 400 12px/1.3 var(--f-mono); letter-spacing: 0.05em; color: var(--muted); }
.gth-keys kbd { display: inline-block; min-width: 18px; margin-right: 3px; padding: 1px 4px; border: 1px solid var(--line); border-radius: var(--r); color: var(--ink); font: inherit; text-align: center; }
.g-then[data-era="plan"] .gth-h { color: #dfe4ea; }
@media (max-width: 720px) {
  .gth-top { left: 16px; right: 16px; }
  .gth-card { left: 16px; right: 16px; width: auto; bottom: calc(86px + env(safe-area-inset-bottom)); padding: 14px 16px 12px; }
  .gth-y { font-size: 34px; }
  .gth-l { font-size: 15px; line-height: 1.45; margin: 6px 0 8px; }
  .gth-line { left: 8px; right: 8px; transform: none; bottom: calc(14px + env(safe-area-inset-bottom)); justify-content: space-between; }
  .gth-line::before { left: 26px; right: 26px; }
  .gth-line button { min-width: 0; flex: 1; padding: 30px 2px 8px; font-size: 12px; letter-spacing: 0; }
  .gth-keys { display: none; }
}`;
  function create(ctx) {
    const { THREE, world, stage } = ctx;
    const W = (x, y, z) => new THREE.Vector3(x, z, -y);
    let on = false, data = null, busy = null, eraI = 4, from = null, t0 = 0, built = null;
    let ui = null, held = null, drift = 0, texOff = null, langOn = false;
    const view = { az: 0, el: 0, dist: 0, tAz: 0, tEl: 0, tDist: 0, drag: null };

    // ------------------------------------------------------------ the data and what is built from it
    async function load() {
      if (built) return built;
      if (!data) data = await (await fetch('data/shibuya/then.json')).json();
      const { D, Wd } = ctx, B = D.B, mat = Wd.buildings && Wd.buildings.material;
      if (!B || !mat || !window.OEBuildingsGeo) throw new Error('the map has no buildings to change');
      const N = B.b.length, C = data.at, R = data.r;
      // today's buildings: their bids by way and by the centre of their largest solid (cities/shibuya/then.py centre)
      const byWay = new Map(), big = new Map(), top = new Float32Array(N), centre = new Float32Array(N * 2).fill(1e9);
      B.b.forEach((m, i) => { if (m[6]) { const l = byWay.get(m[6]); if (l) l.push(i); else byWay.set(m[6], [i]); } top[i] = m[2] || 0; });
      for (const s of B.s) {
        const r = s[4], n = r.length / 2; let A = 0, cx = 0, cy = 0;
        for (let k = 0; k < n; k++) { const j = (k + 1) % n, x0 = r[2 * k] / 10, y0 = r[2 * k + 1] / 10, x1 = r[2 * j] / 10, y1 = r[2 * j + 1] / 10, c = x0 * y1 - x1 * y0; A += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c; }
        const a = Math.abs(A) / 2; if (a < 1e-6) continue;
        if (!(big.get(s[0]) > a)) { big.set(s[0], a); centre[2 * s[0]] = cx / (3 * A); centre[2 * s[0] + 1] = cy / (3 * A); }
        if (s[3] / 10 > top[s[0]]) top[s[0]] = s[3] / 10;
      }
      const near = (x, y) => { let best = -1, bd = 4; for (let i = 0; i < N; i++) { const dx = centre[2 * i] - x, dy = centre[2 * i + 1] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } } return best; };
      const inRing = new Uint8Array(N);
      for (let i = 0; i < N; i++) if (Math.hypot(centre[2 * i] - C[0], centre[2 * i + 1] - C[1]) < R) inRing[i] = 1;
      const items = []; // { bid, from, to, h, plan }
      let missed = 0;
      for (const [key, f, t] of data.city) {
        const l = typeof key === 'string' ? byWay.get(key) : null, bi = l && l.length === 1 ? l[0] : Array.isArray(key) ? near(key[0], key[1]) : -1;
        if (bi < 0) { missed++; continue; }
        items.push({ bid: bi, from: f == null ? -1e9 : f, to: t == null ? 1e9 : t, h: top[bi] });
      }
      // the gone, the predecessors and the plans: rows as buildings.json's, built by the city's own geometry
      const styles = B.styles, si = n => Math.max(0, styles.indexOf(n));
      const EB = { fields: B.fields, styles, roof_shapes: B.roof_shapes, roof_materials: B.roof_materials, roof_sources: B.roof_sources, b: [], s: [] };
      data.add.forEach((a, k) => {
        const floors = Math.max(1, Math.round(a.top / a.storey));
        EB.b.push([a.n || '', a.plan ? 'office' : 'retail', a.top, floors, 'mapped', 'O', '', a.wall, a.roof, a.top, si(a.style), a.storey, Math.max(a.storey, 4.0), 2, 1000 + k * 7, 0, 0]);
        EB.s.push([k, Math.round(a.base * 10), 0, Math.round(a.top * 10), a.ring.map(v => Math.round(v * 10))]);
        items.push({ bid: N + k, from: a.from == null ? -1e9 : a.from, to: a.to == null ? 1e9 : a.to, h: a.top, plan: !!a.plan, add: true });
      });
      const lin = h => new THREE.Color(h).convertSRGBToLinear(), colours = {};
      for (const h of OEBuildingsGeo.colourNames(EB)) { const c = lin(h); colours[h] = [c.r, c.g, c.b]; }
      const T3 = THREE.ShapeUtils;
      const A = await OEBuildingsGeo.build(EB, { T: D.T, Tfine: D.Tfine || null, frame: { x: [C[0] - R - 80, C[0] + R + 80], y: [C[1] - R - 80, C[1] + R + 80] }, hidden: [], region: 'japan',
        photoOK: false, SRC: ctx.Wd.SRC || {}, small: false, colours, slice: 8, triangulate: (c, h) => T3.triangulateShape(c, h) });
      const g = new THREE.BufferGeometry();
      for (const bid of A.bid.keys()) A.bid[bid] += N; // (its bids after the city's: one texel a building in the same texture)
      g.setAttribute('position', new THREE.BufferAttribute(A.position, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(A.normal, 3, true));
      g.setAttribute('color', new THREE.BufferAttribute(A.color, 3, true));
      g.setAttribute('fac', new THREE.BufferAttribute(A.fac, 2));
      g.setAttribute('inf', new THREE.BufferAttribute(A.inf, 4));
      g.setAttribute('ext', new THREE.BufferAttribute(A.ext, 3));
      g.setAttribute('bid', new THREE.BufferAttribute(A.bid, 1));
      g.setAttribute('srcCode', new THREE.BufferAttribute(A.srcCode, 1));
      g.setIndex(new THREE.BufferAttribute(A.index, 1));
      g.computeBoundingSphere(); g.userData.then = 1; // (what the view made is marked: tools/then_play.js finds none of it left once it is closed)
      const mesh = new THREE.Mesh(g, mat);
      mesh.name = 'then-buildings'; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      // the presence of every building, a texel each (r up, g white, b a height in dm)
      const n = N + data.add.length, tw = 256, th = Math.ceil(n / tw), px = new Uint8Array(tw * th * 4);
      for (let i = 0; i < n; i++) { const hd = Math.min(65535, Math.round((i < N ? top[i] : data.add[i - N].top) * 10)); px[4 * i] = i < N ? 255 : 0; px[4 * i + 2] = hd >> 8; px[4 * i + 3] = hd & 255; }
      const tex = new THREE.DataTexture(px, tw, th, THREE.RGBAFormat, THREE.UnsignedByteType);
      tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true; tex.userData.then = 1;
      // outside the ring, a building over its era's height is held to it (its ring of years has no record of it)
      const far = [];
      for (let i = 0; i < N; i++) if (!inRing[i] && top[i] > 31) far.push(i);
      const ids = new Set(items.filter(it => !it.add).map(it => it.bid));
      // the Tokyu Bunka Kaikan, the story's own model, where the story stands it (city.json, episode 3's frame of the roof)
      const models = await loadModels();
      built = { N, n, tex, px, tw, th, mesh, items, far, top, ids, models, missed, cur: new Float32Array(n).fill(1), white: new Uint8Array(n), verts: A.position.length / 3 };
      for (const it of items) if (it.add) built.cur[it.bid] = 0;
      return built;
    }
    async function loadModels() {
      const out = [];
      if (!data.models || !data.models.length || !THREE.GLTFLoader) return out;
      const gl = await new Promise(res => new THREE.GLTFLoader().load('assets/past/past.glb', res, undefined, () => res(null)));
      if (!gl) return out;
      gl.scene.updateMatrixWorld(true);
      for (const m of data.models) {
        const node = gl.scene.getObjectByName(m.node);
        if (!node) continue;
        const grp = new THREE.Group(); grp.name = `then-${m.node}`;
        node.traverse(o => { if (o.isMesh) { const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); geo.userData.then = 1; const mm = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: !!geo.attributes.color, color: geo.attributes.color ? 0xffffff : 0xb8b4aa })); mm.castShadow = mm.receiveShadow = true; grp.add(mm); } });
        // (where the story's roof frame stands it: city.json, the relic "dome", its roof at 51 m, turned 20 degrees)
        grp.position.copy(W(611.85, -1051.28, 51.0)); grp.rotation.y = 20 * Math.PI / 180;
        const box = new THREE.Box3().setFromObject(grp);
        out.push({ grp, from: m.from, to: m.to, h: box.max.y - box.min.y + 2, y0: grp.position.y, cur: 0 });
      }
      gl.scene.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
      return out;
    }

    // ------------------------------------------------------------ what an era shows
    const era = i => data.eras[i];
    const CAP = y => (y < 1970 ? 31 : y < 1980 ? 45 : y < 2000 ? 100 : null); // (outside the ring, a tower of no record: the law's 31 m until 1963, then the first towers; the towers over 100 m round Shibuya are of record, then.py KNOWN)
    function target(i) { // the presence of every changing building in era i: Map bid -> [up 0..1, white]
      const y = era(i).year, out = new Map(), cap = CAP(y);
      for (const it of built.items) out.set(it.bid, [it.from <= y && y < it.to ? 1 : 0, it.plan ? 1 : 0, it]);
      for (const bi of built.far) if (!built.ids.has(bi)) out.set(bi, [cap && built.top[bi] > cap ? cap / built.top[bi] : 1, 0, null]);
      return out;
    }
    // the order of a change: what goes first, the latest gone first going back and the oldest first going on; then what
    // comes, in the order it came (or went, going back)
    function plan(fromI, toI) {
      const a = target(fromI), b = target(toI), fwd = toI > fromI, moves = [];
      for (const [bid, [u1, w]] of b) {
        const u0 = built.cur[bid];
        if (Math.abs(u1 - u0) < 1e-3) { built.white[bid] = w; continue; }
        const it = b.get(bid)[2], yr = it ? (u1 < u0 ? (fwd ? it.to : it.from) : (fwd ? it.from : it.to)) : 0;
        moves.push({ bid, u0, u1, w, yr, down: u1 < u0 });
      }
      void a;
      const downs = moves.filter(m => m.down).sort((p, q) => (fwd ? p.yr - q.yr : q.yr - p.yr) || p.bid - q.bid);
      const ups = moves.filter(m => !m.down).sort((p, q) => (fwd ? p.yr - q.yr : q.yr - p.yr) || p.bid - q.bid);
      const span = (list, s0, s1) => list.forEach((m, k) => { const f = list.length > 1 ? k / (list.length - 1) : 0; m.s = s0 + (s1 - s0 - 0.28) * f; m.e = m.s + 0.28; });
      span(downs, 0, ups.length ? 0.55 : 1);
      span(ups, downs.length ? 1 - RISE : 0, 1);
      for (const m of built.models) {
        const y = era(toI).year, u1 = m.from <= y && y < m.to ? 1 : 0;
        m.move = Math.abs(u1 - m.cur) > 1e-3 ? { u0: m.cur, u1, s: u1 < m.cur ? 0 : 1 - RISE, e: u1 < m.cur ? 0.4 : 1 - RISE + 0.4 } : null;
      }
      return moves;
    }
    function write(bid, u, w) {
      const p = built.px, k = 4 * bid, v = Math.round(Math.max(0, Math.min(1, u)) * 255);
      p[k] = v; p[k + 1] = w ? 255 : 0; built.cur[bid] = u;
    }

    // ------------------------------------------------------------ the street of each era
    const street = (() => {
      // a body of each kind: [length, width, height, cabin from, cabin to (share of length), cabin width share, cabin height, round]
      const KIND = {
        sedan64: [4.3, 1.62, 1.45, 0.28, 0.72, 0.86, 0.6, 1], taxi64: [4.3, 1.62, 1.45, 0.28, 0.72, 0.86, 0.6, 1], bus64: [9.2, 2.42, 2.9, 0.02, 0.98, 0.98, 1.95, 1],
        truck64: [5.4, 1.9, 2.0, 0.0, 0.3, 0.98, 1.2, 1], three: [3.8, 1.5, 1.6, 0.0, 0.32, 0.9, 1.0, 1],
        sedan73: [4.45, 1.66, 1.4, 0.3, 0.74, 0.88, 0.56, 0], taxi73: [4.45, 1.66, 1.4, 0.3, 0.74, 0.88, 0.56, 0], bus73: [10.0, 2.48, 3.0, 0.02, 0.98, 0.98, 2.0, 0], kei: [3.0, 1.3, 1.5, 0.22, 0.82, 0.9, 0.7, 0],
        sedan90: [4.6, 1.7, 1.42, 0.3, 0.76, 0.88, 0.55, 0], taxi90: [4.6, 1.7, 1.45, 0.3, 0.76, 0.88, 0.58, 0], bus90: [10.5, 2.49, 3.1, 0.02, 0.98, 0.98, 2.1, 0], van90: [4.7, 1.7, 1.95, 0.08, 0.98, 0.96, 1.05, 0],
        hatch12: [4.0, 1.7, 1.52, 0.25, 0.86, 0.88, 0.62, 0],
      };
      // their colours in each era (original liveries, no maker's or company's mark)
      const PAINT = {
        sedan64: ['#1d1f22', '#2a2f36', '#cfc5ae', '#7d8f99', '#9aa7a0', '#5b3c35'], taxi64: ['#d9b44a', '#4f6b55', '#c86f3a'], bus64: ['#c8b98f', '#b8473b'], truck64: ['#4f6a57', '#6b7a82', '#8c7a55'], three: ['#5f7f8c', '#7b8d6a', '#9b4f3f'],
        sedan73: ['#c9c2b0', '#3d4a5a', '#8e3b2f', '#6b7d6c', '#d8d4c9', '#2b2b2e'], taxi73: ['#e0b847', '#3f6b4e', '#d8d2c0'], bus73: ['#d6d0bc', '#3f6f8f'], kei: ['#c8c3b6', '#9fb7c2', '#d9d2a1'],
        sedan90: ['#f0efea', '#f0efea', '#e8e6df', '#3a3d42', '#7f858b', '#2f3d52'], taxi90: ['#e6c64f', '#2f5c46', '#e9e5da', '#2b2c2f'], bus90: ['#e9e7e0', '#2f6b4f'], van90: ['#eceae3', '#9ea4a8'],
        hatch12: ['#e9e8e4', '#24272b', '#8e949a', '#6b1f24', '#2c4c6a'],
      };
      const groups = {}; let cars = [], net = null, grp = null;
      const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
      function model(k) {
        const [L, Wd, H, c0, c1, cw, ch, round] = KIND[k], parts = [], lights = [];
        const bodyH = H - ch, isBus = /^bus/.test(k);
        parts.push([box(L, bodyH * 0.78, Wd, 0, 0.18 + bodyH * 0.39, 0), 'body']);
        if (round) parts.push([box(L * 0.96, bodyH * 0.16, Wd * 0.94, 0, 0.18 + bodyH * 0.86, 0), 'body']); // (a rounded shoulder)
        const cl = L * (c1 - c0), cx = -L / 2 + L * (c0 + c1) / 2;
        if (isBus) { parts.push([box(L * 0.99, ch * 0.62, Wd * 0.99, 0, 0.18 + bodyH + ch * 0.36, 0), 'glass']); parts.push([box(L * 0.99, ch * 0.32, Wd * 0.99, 0, 0.18 + bodyH + ch * 0.84, 0), 'roof']); }
        else {
          parts.push([box(cl, ch * 0.78, Wd * cw, cx, 0.18 + bodyH + ch * 0.39, 0), 'glass']);
          parts.push([box(cl * (round ? 0.86 : 0.96), ch * 0.18, Wd * cw * 0.96, cx, 0.18 + bodyH + ch * 0.87, 0), 'roof']);
        }
        if (/^taxi/.test(k)) parts.push([box(0.32, 0.16, 0.14, cx, 0.18 + H + 0.08, 0), 'lamp']);
        for (const s of [-1, 1]) { lights.push([box(0.06, 0.12, 0.18, L / 2 + 0.01, 0.62, s * Wd * 0.36), 'head']); lights.push([box(0.06, 0.1, 0.16, -L / 2 - 0.01, 0.66, s * Wd * 0.38), 'tail']); }
        const merge = list => {
          const P = [], N = [], Cc = [];
          for (const [g0, tag] of list) {
            const g = g0.toNonIndexed(), n = g.attributes.position.count;
            P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array);
            const c = tag === 'body' ? [1, 1, 1] : tag === 'glass' ? [0.09, 0.1, 0.12] : tag === 'roof' ? [0.92, 0.92, 0.92] : tag === 'lamp' ? [3, 2.4, 1.2] : tag === 'head' ? [4, 3.6, 2.8] : [3, 0.15, 0.08];
            for (let i = 0; i < n; i++) Cc.push(c[0], c[1], c[2]);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3));
          g.userData.then = 1;
          return g;
        };
        // the wheels, dark under the body
        for (const fx of [-0.32, 0.32]) parts.push([box(0.62, 0.5, Wd * 1.0, fx * L, 0.25, 0), 'glass']);
        return { body: merge(parts), lights: merge(lights) };
      }
      // the roads round the crossing (game.json paths.road), for the era's cars to run on: each piece, both ways
      function network() {
        if (net) return net;
        const C = data.at, roads = ctx.roads ? ctx.roads() : [], pieces = [];
        for (const r of roads) {
          if (!r || !r.p || /foot|path|steps|service|pedestrian|cycle/.test(r.c || '')) continue;
          const p = r.p, pts = [];
          let nearC = false;
          for (let i = 0; i < p.length; i += 3) { const x = p[i] / 10, y = p[i + 1] / 10; pts.push([x, y, p[i + 2] / 10]); if (Math.hypot(x - C[0], y - C[1]) < data.r + 60) nearC = true; }
          if (!nearC || pts.length < 2) continue;
          const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
          if (len[len.length - 1] < 15) continue;
          pieces.push({ pts, len, L: len[len.length - 1], c: r.c || '', w: r.w || (/primary|trunk/.test(r.c) ? 12 : /secondary/.test(r.c) ? 10 : 7), v: Math.min(r.v || 11, 13) });
        }
        const ends = new Map(), key = q => `${Math.round(q[0] / 3)},${Math.round(q[1] / 3)}`;
        pieces.forEach((pc, i) => { for (const [e, d] of [[pc.pts[0], 1], [pc.pts[pc.pts.length - 1], -1]]) { const k = key(e); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([i, d]); } });
        net = { pieces, ends, key };
        return net;
      }
      function at(pc, s) {
        let i = 1; while (i < pc.len.length - 1 && pc.len[i] < s) i++;
        const a = pc.pts[i - 1], b = pc.pts[i], f = Math.max(0, Math.min(1, (s - pc.len[i - 1]) / Math.max(1e-6, pc.len[i] - pc.len[i - 1])));
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])];
      }
      let rnd = 1;
      const rand = () => ((rnd = (rnd * 16807) % 2147483647) - 1) / 2147483646;
      function set(e) {
        clear();
        if (!e || !e.cars) return;
        const N = network();
        if (!N.pieces.length) return;
        grp = new THREE.Group(); grp.name = 'then-street';
        const mix = Object.entries(e.cars.mix), sum = mix.reduce((a, [, w]) => a + w, 0), pick = () => { let r = rand() * sum; for (const [k, w] of mix) if ((r -= w) <= 0) return k; return mix[0][0]; };
        const want = Math.round(e.cars.n * (ctx.touch ? 0.6 : 1));
        const list = []; for (let i = 0; i < want; i++) list.push(pick());
        const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 }), lightMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
        const routes = N.pieces.filter(pc => !(e.year < 1964.75 && /motorway/.test(pc.c))); // (the expressway's Shibuya section opened on 1 October 1964)
        for (const k of new Set(list)) {
          const n = list.filter(q => q === k).length, m = model(k);
          const body = new THREE.InstancedMesh(m.body, bodyMat, n), lights = new THREE.InstancedMesh(m.lights, lightMat, n);
          body.castShadow = true; body.frustumCulled = lights.frustumCulled = false;
          const pal = PAINT[k], col = new THREE.Color();
          for (let i = 0; i < n; i++) body.setColorAt(i, col.set(pal[Math.floor(rand() * pal.length)]).convertSRGBToLinear());
          groups[k] = { body, lights, n, i: 0 }; grp.add(body, lights);
        }
        cars = list.map(k => {
          const pc = Math.floor(rand() * routes.length), r = routes[pc];
          return { k, pc: N.pieces.indexOf(r), d: rand() < 0.5 ? 1 : -1, s: rand() * r.L, v: r.v * (0.55 + 0.3 * rand()), slot: groups[k].i++ };
        });
        world.add(grp);
      }
      function clear() {
        if (!grp) return;
        world.remove(grp);
        for (const g of Object.values(groups)) { g.body.geometry.dispose(); g.lights.geometry.dispose(); g.body.dispose(); g.lights.dispose(); }
        if (grp.children[0]) { grp.children[0].material.dispose(); if (grp.children[1]) grp.children[1].material.dispose(); }
        for (const k of Object.keys(groups)) delete groups[k];
        cars = []; grp = null;
      }
      const dummy = new THREE.Object3D();
      function tick(dt, t) {
        if (!grp || !cars.length) return;
        const N = network(), C = data.at;
        // the crossing's lights: one way, then the other, then (from 1973, the scramble) everyone on foot
        const scr = era(eraI).year >= 1973, cyc = scr ? 88 : 60, ph = t % cyc;
        const green = ph < 28 ? 0 : ph < 31 ? -1 : ph < 59 ? 1 : -1;
        const byPiece = new Map();
        for (const c of cars) { const k = c.pc * 2 + (c.d > 0 ? 1 : 0); if (!byPiece.has(k)) byPiece.set(k, []); byPiece.get(k).push(c); }
        for (const list of byPiece.values()) list.sort((a, b) => (a.d > 0 ? b.s - a.s : a.s - b.s));
        for (const list of byPiece.values()) for (let i = 0; i < list.length; i++) {
          const c = list[i], pc = N.pieces[c.pc], lead = list[i - 1];
          let v = c.v;
          if (lead) { const gap = Math.abs(lead.s - c.s); if (gap < 9) v = Math.min(v, Math.max(0, gap - 6) * 1.5); }
          // at the Scramble: stopped short of it while its way is red
          const p = at(pc, c.s), dC = Math.hypot(p[0] - C[0], p[1] - C[1]), ahead = at(pc, Math.max(0, Math.min(pc.L, c.s + c.d * 4)));
          const toward = Math.hypot(ahead[0] - C[0], ahead[1] - C[1]) < dC;
          if (toward && dC > 20 && dC < 34) { const axis = Math.abs(Math.cos(p[3])) > 0.7 ? 0 : 1; if (green !== axis) v = Math.min(v, Math.max(0, dC - 22) * 0.8); }
          c.s += c.d * v * dt;
          if (c.s < 0 || c.s > pc.L) { // its piece's end: on to a piece that meets it there, else back in at a piece's start
            const end = c.s > pc.L ? pc.pts[pc.pts.length - 1] : pc.pts[0], next = (N.ends.get(N.key(end)) || []).filter(([j]) => j !== c.pc);
            if (next.length) { const [j, d] = next[Math.floor(rand() * next.length)]; c.pc = j; c.d = d; c.s = d > 0 ? 0 : N.pieces[j].L; }
            else { c.pc = Math.floor(rand() * N.pieces.length); c.d = rand() < 0.5 ? 1 : -1; c.s = c.d > 0 ? 0 : N.pieces[c.pc].L; }
          }
          const q = at(N.pieces[c.pc], Math.max(0, Math.min(N.pieces[c.pc].L, c.s))), hd = q[3] + (c.d < 0 ? Math.PI : 0), lane = N.pieces[c.pc].w * 0.24;
          // (Japan keeps left: the lane is to the left of the way the car goes)
          const x = q[0] - Math.sin(hd) * lane, y = q[1] + Math.cos(hd) * lane;
          dummy.position.copy(W(x, y, q[2] + 0.02)); dummy.rotation.set(0, hd, 0); dummy.updateMatrix();
          const g = groups[c.k]; g.body.setMatrixAt(c.slot, dummy.matrix); g.lights.setMatrixAt(c.slot, dummy.matrix);
        }
        for (const g of Object.values(groups)) { g.body.instanceMatrix.needsUpdate = true; g.lights.instanceMatrix.needsUpdate = true; }
      }
      return { set, clear, tick };
    })();

    // ------------------------------------------------------------ the signs of each era: a few, original, on the roofs
    const signs = (() => {
      let grp = null; const tex = [];
      // [era ids, building's name in then.json add (or a way of today's), words top to bottom, neon colour, height m]
      const LIST = [
        [['1964', '1973'], 'Tokyu Toyoko department store, East building', '百貨店', '#ff6a4a', 9],
        [['1964'], 'Toyoko line viaduct', '映画', '#7fe0ff', 5],
        [['1973', '1990s', '2012'], 'Tokyu Plaza Shibuya', '名店街', '#ffd36a', 8],
        [['1964', '1973'], 'w55896465', 'カメラ', '#ff8fb0', 7],
        [['1990s'], 'w55896465', '時計', '#9fe8a8', 6],
        [['1990s', '2012'], 'Tokyu Toyoko department store, East building', '駅前', '#ffc46a', 7],
      ];
      function make(text, colour, H, vertical = true) {
        const cv = document.createElement('canvas'), n = [...text].length, cw = 96, chh = 104;
        cv.width = vertical ? cw : cw * n; cv.height = vertical ? chh * n : chh;
        const g = cv.getContext('2d');
        g.fillStyle = '#0b0c10'; g.fillRect(0, 0, cv.width, cv.height);
        g.strokeStyle = colour; g.lineWidth = 3; g.strokeRect(4, 4, cv.width - 8, cv.height - 8);
        g.font = `700 76px ${getComputedStyle(document.documentElement).getPropertyValue('--cjk-sans') || 'sans-serif'}`;
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = colour; g.shadowBlur = 14; g.fillStyle = colour;
        [...text].forEach((ch, i) => g.fillText(ch, vertical ? cw / 2 : cw * (i + 0.5), vertical ? chh * (i + 0.5) : chh / 2));
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.userData.then = 1; tex.push(t);
        const w = H * cv.width / cv.height;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.8, 1.8, 1.8), toneMapped: false, side: THREE.DoubleSide }));
        return m;
      }
      function set(id) {
        clear();
        if (!built) return;
        grp = new THREE.Group(); grp.name = 'then-signs';
        for (const [ids, who, text, colour, H] of LIST) {
          if (!ids.includes(id)) continue;
          const a = data.add.find(q => q.n === who);
          let ring, base, top;
          // (only on a roof that stands in this era: a sign over a building not yet built would hang in the air)
          const y = era(eraI).year, stands = bid => { const it = built.items.find(q => q.bid === bid); return !it || (it.from <= y && y < it.to); };
          if (a) { if (!stands(built.N + data.add.indexOf(a))) continue; ring = a.ring; base = a.base; top = a.top; }
          else { const bi = (ctx.D.B.b || []).findIndex(m => m[6] === who); if (bi < 0 || !stands(bi)) continue; const s = ctx.D.B.s.find(q => q[0] === bi); if (!s) continue; ring = s[4].map(v => v / 10); base = s[1] / 10; top = built.top[bi] * (CAP(era(eraI).year) && built.top[bi] > CAP(era(eraI).year) ? CAP(era(eraI).year) / built.top[bi] : 1); }
          // on the roof's edge nearest the crossing, facing it
          let best = null;
          for (let k = 0; k < ring.length; k += 2) { const j = (k + 2) % ring.length, mx = (ring[k] + ring[j]) / 2, my = (ring[k + 1] + ring[j + 1]) / 2, d = Math.hypot(mx - data.at[0], my - data.at[1]), L = Math.hypot(ring[j] - ring[k], ring[j + 1] - ring[k + 1]); if (L > 6 && (!best || d < best.d)) best = { d, mx, my, a: Math.atan2(ring[j + 1] - ring[k + 1], ring[j] - ring[k]) }; }
          if (!best) continue;
          const m = make(text, colour, H, true);
          m.position.copy(W(best.mx, best.my, base + top + H / 2 + 0.6)); m.rotation.y = best.a;
          grp.add(m);
          // its frame and legs: steel on the roof
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, H + 0.6, 0.2), new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.7, metalness: 0.4 }));
          leg.position.copy(m.position).add(new THREE.Vector3(0, -0.3, 0)); leg.rotation.y = best.a; leg.translateZ(-0.25); grp.add(leg);
        }
        grp.traverse(o => { if (o.geometry) o.geometry.userData.then = 1; });
        grp.visible = false;
        world.add(grp);
      }
      function clear() {
        if (!grp) return;
        world.remove(grp);
        grp.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
        tex.splice(0).forEach(t => t.dispose()); grp = null;
      }
      return { set, clear, show: k => { if (grp) grp.visible = k; } };
    })();

    // ------------------------------------------------------------ today's things that are not of the era
    const LM_SKIP = new Set();
    function landmarks(y) {
      if (!data) return;
      const rules = data.lm.map(([re, f, t]) => [new RegExp(re), f == null ? -1e9 : f, t == null ? 1e9 : t]);
      world.traverse(o => {
        if (!o.isMesh || !o.name || LM_SKIP.has(o)) return;
        const r = rules.find(([re]) => re.test(o.name));
        if (!r) return;
        if (o.userData.thenVis === undefined) o.userData.thenVis = o.visible;
        o.visible = r[1] <= y && y < r[2] ? o.userData.thenVis : false;
      });
    }
    function today(back) { // what of today is put away in another era (back: all of it given back)
      const y = era(eraI).year, past = !back && data.eras[eraI].id !== 'today' && data.eras[eraI].id !== 'plan';
      world.traverse(o => { if (o.isMesh && o.userData.thenVis !== undefined && back) { o.visible = o.userData.thenVis; delete o.userData.thenVis; } });
      if (!back) landmarks(y);
      for (const o of world.children) if (/^hero/.test(o.name)) { if (o.userData.thenVis === undefined) o.userData.thenVis = o.visible; o.visible = past ? false : o.userData.thenVis; if (back) delete o.userData.thenVis; }
      const rk = ctx.Wd.roofKit; if (rk) { if (rk.userData.thenVis === undefined) rk.userData.thenVis = rk.visible; rk.visible = past ? false : rk.userData.thenVis; if (back) delete rk.userData.thenVis; }
      // the towers' red warning lights: none in an era its towers were not built in
      const ng = ctx.Wd.night && ctx.Wd.night.group;
      if (ng) ng.traverse(o => { const u = o.material && o.material.uniforms; if (u && u.uKind && u.uKind.value === 2) { if (o.userData.thenVis === undefined) o.userData.thenVis = o.visible; o.visible = back || y >= 1980 ? o.userData.thenVis : false; if (back) delete o.userData.thenVis; } });
      // the far city, beyond the map: lower in the years before its towers
      for (const o of world.children) if (o.name === 'farcity') o.scale.y = back ? 1 : (CAP(y) ? 0.45 : 1);
      if (ctx.street) ctx.street(!back && data.eras[eraI].cars ? false : true);
    }

    // ------------------------------------------------------------ the interface: the years, a line of one, the way out
    function makeUi() {
      if (ui) return ui;
      if (!document.getElementById('gth-css')) { const st = document.createElement('style'); st.id = 'gth-css'; st.textContent = CSS; document.head.appendChild(st); }
      ui = document.createElement('div');
      ui.id = 'g-then'; ui.className = 'g-then'; ui.setAttribute('role', 'dialog'); ui.setAttribute('aria-labelledby', 'gth-y');
      ui.innerHTML = `<div class="gth-grade"></div><div class="gth-grain"></div>
<header class="gth-top"><span class="eyebrow" data-i18n="then.title">${OEI18n.t('then.title')}</span><button type="button" class="gth-x" id="gth-x" aria-label="${OEI18n.t('then.close')}" data-i18n-attr="aria-label:then.close">${ctx.touch ? '×' : `<kbd>Esc</kbd>`}</button></header>
<section class="gth-card" aria-live="polite"><span class="gth-y num" id="gth-y"></span><b class="gth-h" id="gth-h"></b><p class="gth-l" id="gth-l"></p><small class="gth-s" id="gth-s"></small></section>
<nav class="gth-line" role="radiogroup" aria-label="${OEI18n.t('then.years')}" data-i18n-attr="aria-label:then.years">${data.eras.map((e, i) => `<button type="button" role="radio" aria-checked="false" data-i="${i}"><i></i><span class="num" data-i18n="dyn.then.${e.id}.y">${ESC(OEI18n.t(`dyn.then.${e.id}.y`))}</span></button>`).join('')}</nav>
${ctx.touch ? '' : `<p class="gth-keys"><span><kbd>←</kbd><kbd>→</kbd> ${ESC(OEI18n.t('then.keys.step'))}</span><span>${ESC(OEI18n.t('then.keys.drag'))}</span></p>`}`;
      stage.appendChild(ui);
      ui.querySelector('#gth-x').addEventListener('click', () => close());
      ui.querySelector('.gth-line').addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (b) go(+b.dataset.i); });
      // a drag turns the view round the crossing; a wheel or a pinch brings it nearer
      const cv = ctx.renderer.domElement;
      const down = e => { if (!on || e.target !== cv) return; view.drag = { x: e.clientX, y: e.clientY, az: view.tAz, el: view.tEl }; };
      const move = e => { if (!on || !view.drag) return; view.tAz = view.drag.az - (e.clientX - view.drag.x) * 0.005; view.tEl = Math.max(-0.25, Math.min(0.3, view.drag.el + (e.clientY - view.drag.y) * 0.003)); drift = 0; };
      const up = () => { view.drag = null; };
      const wheel = e => { if (!on) return; view.tDist = Math.max(140, Math.min(320, view.tDist * (1 + Math.sign(e.deltaY) * 0.08))); };
      cv.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); cv.addEventListener('wheel', wheel, { passive: true });
      ui._off = () => { cv.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); cv.removeEventListener('wheel', wheel); };
      if (!langOn) { langOn = true; OEI18n.on(() => { if (on && ui) words(); }); } // (once for the page: the view opened again draws its words by the same)
      return ui;
    }
    function words() {
      const e = era(eraI), q = s => ui.querySelector(s);
      q('#gth-y').textContent = OEI18n.t(`dyn.then.${e.id}.y`);
      q('#gth-h').textContent = OEI18n.t(`dyn.then.${e.id}.h`);
      q('#gth-l').textContent = OEI18n.t(`dyn.then.${e.id}.line`);
      q('#gth-s').textContent = OEI18n.t(`dyn.then.${e.id}.src`);
      for (const b of ui.querySelectorAll('.gth-line button')) b.setAttribute('aria-checked', String(+b.dataset.i === eraI));
      ui.dataset.era = e.id;
      const card = q('.gth-card'); card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    }
    // the picture of the era: its saturation, the print's warmth and its grain (the canvas filtered; today none)
    function grade(a, b, k) {
      const G = x => ({ sat: x.sat, warm: x.warm, grain: x.grain, lift: x.lift || 0 }), A = G(a.grade), Bq = G(b.grade);
      const m = (p, q) => p + (q - p) * k, sat = m(A.sat, Bq.sat), warm = m(A.warm, Bq.warm), grain = m(A.grain, Bq.grain), lift = m(A.lift, Bq.lift);
      const cv = ctx.renderer.domElement;
      cv.style.filter = Math.abs(sat - 1) < 0.005 && Math.abs(warm) < 0.005 ? '' : `saturate(${sat.toFixed(3)}) sepia(${Math.max(0, warm).toFixed(3)}) hue-rotate(${(Math.min(0, warm) * 60).toFixed(1)}deg) contrast(${(1 - lift).toFixed(3)}) brightness(${(1 + lift * 0.6).toFixed(3)})`;
      ui.querySelector('.gth-grain').style.opacity = String(grain * 6);
      const lamp = a.lamp.map((v, i) => m(v, b.lamp[i]));
      if (ctx.Wd.night && ctx.Wd.night.tint) ctx.Wd.night.tint(lamp);
    }

    // ------------------------------------------------------------ open, step, close
    function go(i) {
      if (!built || i < 0 || i >= data.eras.length || i === eraI && !from) return;
      if (from) finish();
      const was = eraI;
      eraI = i; from = { i: was, moves: plan(was, i) }; t0 = performance.now();
      ctx.Wd.U.uEraOn.value = 1;
      today(false); street.set(era(i)); signs.set(era(i).id);
      words();
      if (ctx.audio && ctx.audio.chime) try { ctx.audio.chime(); } catch (e) { /* no sound */ }
    }
    function finish() {
      for (const m of from.moves) { write(m.bid, m.u1, m.w); built.white[m.bid] = m.w; }
      for (const m of built.models) if (m.move) { m.cur = m.move.u1; m.move = null; }
      built.tex.needsUpdate = true; from = null;
      grade(era(eraI), era(eraI), 1); signs.show(true); models();
    }
    function models() { for (const m of built.models) { m.grp.visible = m.cur > 0.002; m.grp.position.y = m.y0 - (1 - m.cur) * m.h; } }
    async function open() {
      if (on || busy) return busy;
      busy = (async () => {
        try { await load(); } catch (e) { console.warn('then: the time view could not load,', e); busy = null; return false; }
        on = true; eraI = data.eras.findIndex(e => e.id === 'today');
        const U = ctx.Wd.U; texOff = U.uEraTex.value; U.uEraTex.value = built.tex; U.uEraSize.value.set(built.tw, built.th); U.uEraOn.value = 1;
        world.add(built.mesh); for (const m of built.models) { world.add(m.grp); m.cur = 0; } models();
        if (window.OEVis) OEVis.hold('then', true); // (what today's towers hide is not hidden in another year)
        held = ctx.hour ? ctx.hour(ctx.blueMin) : null; // (the view is at the blue hour, when the lamps come on)
        makeUi(); ui.hidden = false; stage.classList.add('then-on');
        const C = data.at; view.az = view.tAz = Math.atan2(0.78, -0.62); view.el = view.tEl = 0; view.dist = view.tDist = 215; drift = 0;
        void C;
        today(false); grade(era(eraI), era(eraI), 1); words();
        busy = null;
        return true;
      })();
      return busy;
    }
    function close() {
      if (!on) return;
      if (from) finish();
      on = false;
      const U = ctx.Wd.U; U.uEraOn.value = 0;
      eraI = data.eras.findIndex(e => e.id === 'today'); today(true);
      street.clear(); signs.clear();
      if (ctx.Wd.night && ctx.Wd.night.tint) ctx.Wd.night.tint([1, 1, 1]);
      ctx.renderer.domElement.style.filter = '';
      if (window.OEVis) OEVis.hold('then', false);
      if (ctx.hour) ctx.hour(null);
      stage.classList.remove('then-on');
      if (ui) { ui._off(); ui.remove(); ui = null; }
      // all of it let go: the next opening loads it again
      U.uEraTex.value = texOff; U.uEraSize.value.set(1, 1); // (the shader's own 1-texel texture again: the era's, disposed, would be sent to the GPU again by the next frame that binds it)
      world.remove(built.mesh); built.mesh.geometry.dispose(); built.tex.dispose();
      for (const m of built.models) { world.remove(m.grp); m.grp.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
      built = null;
      if (ctx.onClose) ctx.onClose();
    }
    // a key while the view is up: the years with the arrows, out with Esc; true when it was the view's
    function key(c) {
      if (!on) return false;
      if (c === 'Escape' || c === 'KeyT') { close(); return true; }
      if (c === 'ArrowRight' || c === 'KeyD') { go(Math.min(data.eras.length - 1, eraI + 1)); return true; }
      if (c === 'ArrowLeft' || c === 'KeyA') { go(Math.max(0, eraI - 1)); return true; }
      if (/^Digit[1-6]$/.test(c)) { go(+c.slice(5) - 1); return true; }
      return true; // (nothing else walks or opens anything under it)
    }
    // the camera, each frame the view is up; and the change between two eras played out
    let clockT = 0;
    function camera(dt, cam) {
      if (!on) return;
      clockT += dt;
      if (from) {
        const k = Math.min(1, (performance.now() - t0) / (T_MS * (window.__thenSlow || 1))); // (__thenSlow: a harness films the change slower than a software renderer draws it)
        for (const m of from.moves) { const f = ease((k - m.s) / (m.e - m.s)); write(m.bid, m.u0 + (m.u1 - m.u0) * f, m.w); }
        for (const m of built.models) if (m.move) m.cur = m.move.u0 + (m.move.u1 - m.move.u0) * ease((k - m.move.s) / (m.move.e - m.move.s));
        built.tex.needsUpdate = true; models();
        grade(era(from.i), era(eraI), ease(k / 0.7));
        signs.show(k > 0.85);
        if (k >= 1) finish();
      }
      street.tick(dt, clockT);
      drift += dt;
      const sway = view.drag ? 0 : 0.1 * Math.sin(drift * 0.05) * Math.min(1, drift / 6);
      const s = Math.min(1, dt * 2.2);
      view.az += (view.tAz - view.az) * s; view.el += (view.tEl - view.el) * s; view.dist += (view.tDist - view.dist) * s;
      const C = data.at, g = ctx.terrain(C[0], C[1]), az = view.az + sway, push = from ? 1 - 0.04 * Math.sin(Math.PI * Math.min(1, (performance.now() - t0) / T_MS)) : 1;
      const d = view.dist * push, hgt = d * (0.78 + view.el); // (about 38 degrees down: the crossing over the roofs between)
      cam.position.copy(W(C[0] + Math.cos(az) * d, C[1] + Math.sin(az) * d, g + hgt));
      // (a phone held upright: the card takes the picture's lower half, so the crossing stands in its upper half, the lens
      // wider to hold it across; a landscape screen looks a little past it)
      const tall = cam.aspect < 1, ahead = tall ? 30 : -22, fov = tall ? 54 : 42;
      cam.lookAt(W(C[0] + Math.cos(az) * ahead, C[1] + Math.sin(az) * ahead, g + (tall ? 0 : 6)));
      if (window.__thenProbe) window.__thenCam = cam;
      if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    }
    return {
      open, close, key, camera, go, get on() { return on; },
      // (for the harnesses: where the view is, and what it has)
      state: () => ({ on, era: data && on ? era(eraI).id : null, changing: !!from, built: built ? { verts: built.verts, items: built.items.length, missed: built.missed, gone: built.cur.filter(v => v < 0.01).length } : null }),
    };
  }
  return { create };
})();
