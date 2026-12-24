// The shops behind the glass (web/interior.js pictures; docs/HERO.md "The shops behind the glass"), on a page of its own
// and no map: eight panes in a row with a picture whose every point is known (each wall of the room its own colour, a post
// standing at the window), laid out as the levels' atlas is, seen from square on, from both ends, from a height and from close
// to. What each pixel should show is worked out here by casting the ray into the room, and compared. It fails on:
//   - a wall, the floor or the ceiling found where the room does not have it (the picture stuck flat on the glass);
//   - what stands at the window moving with the back wall, or the room not showing past it;
//   - the rooms right on a mesh of its own and wrong in a batch, which is how the game draws them;
//   - a shop's picture running into its neighbour's in the atlas;
//   - a sign in the same atlas drawn any other way than as it is;
//   - a window upstairs lit after its trade's closing hour, or dark before it; its reveal lit when it is not;
//   - a level whose model does not say where its shops lie (its "rooms"), or says it otherwise than shops.json.
//   PORT=8800 node tools/shop_rooms_check.js        [OUT=dir: stills of the levels' own atlas, for the eye]
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = `http://localhost:${process.env.PORT || 8800}/`, ROOT = path.join(__dirname, '..');
let fails = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} shop rooms ${what}`); if (!ok) fails++; };
const HTML = `<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><body>
<script type="importmap">{"imports": {"three": "${BASE}vendor/three/three.module.min.js"}}</script>
<script type="module">import * as T from 'three'; window.THREE = T; const s = document.createElement('script'); s.src = '${BASE}interior.js'; s.onload = () => { const q = document.createElement('script'); q.src = '${BASE}batch.js'; q.onload = () => { window.READY = 1; }; document.head.append(q); }; document.head.append(s);</script>`;

// a level's model: its shop material's "rooms" and its atlas
function level(id) {
  const b = fs.readFileSync(path.join(ROOT, 'web/data/shibuya/hero', `${id}.glb`)), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n));
  const of = q => q && q.extras && q.extras.rooms ? JSON.parse(q.extras.rooms) : null, m = j.materials.find(q => q.name === 'glow_shop'), up = of(j.materials.find(q => q.name === 'win_glass')), rooms = m && m.extras && m.extras.rooms ? JSON.parse(m.extras.rooms) : null;
  const t = m && j.textures[m.emissiveTexture.index], im = t && j.images[t.extensions ? t.extensions.EXT_texture_webp.source : t.source], v = im && j.bufferViews[im.bufferView];
  return { rooms, up, atlas: v ? `data:${im.mimeType};base64,${b.subarray(28 + n + (v.byteOffset || 0), 28 + n + (v.byteOffset || 0) + v.byteLength).toString('base64')}` : null };
}
(async () => {
  const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'cities/shibuya/shops.json'), 'utf8')), UP = JSON.parse(fs.readFileSync(path.join(ROOT, 'cities/shibuya/upstairs.json'), 'utf8')), lv = { scramble: level('scramble'), miyamasu: level('miyamasu') };
  for (const [id, L] of Object.entries(lv)) {
    const bad = !L.rooms ? 'no rooms at all' : ['cell', 'show', 'depth', 'opening', 'eye', 'show_m', 'mask', 'reach'].filter(k => JSON.stringify(L.rooms[k]) !== JSON.stringify(S[k])).join(', ');
    const badUp = !L.up ? 'no rooms at all' : ['cell', 'depth', 'opening', 'eye'].filter(k => JSON.stringify(L.up[k]) !== JSON.stringify(UP[k])).join(', ');
    check(!badUp, `${id}.glb says where its rooms upstairs lie, as upstairs.json has them${badUp ? `: ${badUp}` : ''}`);
    check(!bad, `${id}.glb says where its shops lie, as shops.json has them${bad ? `: ${bad}` : ''}`);
  }
  const rooms = lv.scramble.rooms;
  if (!rooms) process.exit(1);
  const b = await chromium.launch(process.env.DISPLAY ? { headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] } : { args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1200, height: 500 } });
  p.on('pageerror', e => check(false, `the page threw: ${String(e).slice(0, 200)}`));
  p.on('console', m => { if (m.type() === 'error') check(false, `the page said: ${m.text().slice(0, 300)}`); });
  await p.route('**/shop-rooms.html', r => r.fulfill({ contentType: 'text/html', body: HTML }));
  await p.goto(`${BASE}shop-rooms.html`);
  await p.waitForFunction('window.READY', null, { timeout: 30000 });
  const page = R => p.evaluate(({ R }) => {
    window.L = null;
    const [W, H] = R.opening, N = R.depth.length, GAP = 0.4;
    const COL = { back: [200, 40, 40], left: [40, 200, 40], right: [40, 40, 220], floor: [120, 120, 120], ceil: [230, 230, 60], post: [230, 60, 230], sign: [40, 220, 220] };
    // where a ray from p (on the glass) along d ends: a wall of the box, D deep
    const wall = (q, d, D) => {
      const tx = d[0] > 0 ? (W - q[0]) / d[0] : d[0] < 0 ? -q[0] / d[0] : 1e9, ty = d[1] > 0 ? (H - q[1]) / d[1] : d[1] < 0 ? -q[1] / d[1] : 1e9, tz = D / d[2];
      return tz <= tx && tz <= ty ? 'back' : ty < tx ? (d[1] > 0 ? 'ceil' : 'floor') : d[0] > 0 ? 'right' : 'left';
    };
    const POST = [2.6, 3.0, 0, 1.6]; // (a post at the window: x0, x1, y0, y1)
    // the picture: each room drawn from its eye, each display square on, all else the sign's colour
    window.known = () => {
      const [aw, ah] = R.atlas, px = new Uint8ClampedArray(aw * ah * 4);
      const put = (x, y, c) => { const o = (y * aw + x) * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255; };
      for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) put(x, y, COL.sign);
      for (let k = 0; k < N; k++) {
        const cx = k % R.cols, cy = Math.floor(k / R.cols);
        for (let y = 0; y < R.cell[1]; y++) for (let x = 0; x < R.cell[0]; x++) {
          const q = [(x + 0.5) / R.cell[0] * W, (1 - (y + 0.5) / R.cell[1]) * H], d = [q[0] - R.eye[0], q[1] - R.eye[1], R.eye[2]];
          put(R.at[0] + cx * R.pitch[0] + x, R.at[1] + cy * R.pitch[1] + y, COL[wall(q, d, R.depth[k])]);
        }
        if (!R.show_at) continue;
        for (let y = 0; y < R.show[1]; y++) for (let x = 0; x < R.show[0]; x++) {
          const u = (x + 0.5) / R.show[0] * W, v = (1 - (y + 0.5) / R.show[1]) * R.show_m[0];
          put(R.show_at[0] + cx * R.show_pitch[0] + x, R.show_at[1] + cy * R.show_pitch[1] + y, COL.post);
        }
        // the mask: the distance to the post's edge, in the display's pixels
        const mx = R.mask_at[0] + (k % R.mask_cols) * R.mask_pitch[0], my = R.mask_at[1] + Math.floor(k / R.mask_cols) * R.mask_pitch[1], sx = R.show[0] / W, sy = R.show[1] / R.show_m[0];
        for (let y = 0; y < R.mask[1]; y++) for (let x = 0; x < R.mask[0]; x++) {
          const u = (x + 0.5) / R.mask[0] * W, v = (1 - (y + 0.5) / R.mask[1]) * R.show_m[0], e = Math.min((u - POST[0]) * sx, (POST[1] - u) * sx, (POST[3] - v) * sy), c = Math.round(255 * Math.min(1, Math.max(0, 0.5 + e / (2 * R.reach))));
          put(mx + x, my + y, [c, c, c]);
        }
      }
      return new ImageData(px, aw, ah);
    };
    window.scene1 = image => {
      const g = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }); document.body.replaceChildren(g.domElement);
      g.setSize(1200, 500); g.toneMapping = THREE.NoToneMapping;
      const t = new THREE.Texture(image); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
      const mat = new THREE.MeshStandardMaterial({ color: 0, roughness: 1, emissive: 0xffffff, emissiveMap: t });
      OEInterior.pictures(mat, R);
      const s = new THREE.Scene(), face = new THREE.Group(), [aw, ah] = R.atlas; s.add(face);
      const pane = (x0, y0, w, h, a, bb) => { // a: the picture's top left px, bb: its bottom right
        const q = new THREE.PlaneGeometry(w, h), u = q.attributes.uv;
        for (let i = 0; i < 4; i++) u.setXY(i, (a[0] + (bb[0] - a[0]) * u.getX(i)) / aw, (bb[1] + (a[1] - bb[1]) * u.getY(i)) / ah);
        const m = new THREE.Mesh(q, mat); m.position.set(x0 + w / 2, y0 + h / 2, 0); face.add(m);
      };
      for (let k = 0; k < N; k++) {
        const x = R.at[0] + (k % R.cols) * R.pitch[0], y = R.at[1] + Math.floor(k / R.cols) * R.pitch[1];
        pane(k * (W + GAP), 0, W, H, [x, y], [x + R.cell[0], y + R.cell[1]]);
      }
      pane(0, H + 0.3, W, 0.7, [R.pitch[0] * R.cols + 4, R.at[1] + 4], [R.pitch[0] * R.cols + 300, R.at[1] + 40]); // (a sign, right of the shops)
      face.position.set(300, 15, -900); face.rotation.y = 0.7; s.updateMatrixWorld(true); // (a wall of the city's stands any way round, far from the origin)
      // (merged as the game merges a level's squares, each with its matrix: on plain meshes alone the rooms passed here and were blank in the game)
      window.BATCHED = OEBatch.merge(face, { name: () => 'shops', pack: true }).length;
      return { g, s, face };
    };
    // the share of points on the panes that show what the ray says, from one eye
    window.look = ({ at, to }) => {
      const { g, s, face } = window.L || (window.L = scene1(known())), cam = new THREE.PerspectiveCamera(60, 2.4, 0.05, 200), M = face.matrixWorld, inv = M.clone().invert();
      cam.position.set(...at).applyMatrix4(M); cam.lookAt(new THREE.Vector3(...to).applyMatrix4(M)); cam.updateMatrixWorld(true);
      g.render(s, cam);
      const gl = g.getContext(), buf = new Uint8Array(1200 * 500 * 4); gl.readPixels(0, 0, 1200, 500, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      const got = (x, y) => { const o = (y * 1200 + x) * 4; let best = '', bd = 1e9; for (const [k, c] of Object.entries(COL)) { const d = Math.abs(buf[o] - c[0]) + Math.abs(buf[o + 1] - c[1]) + Math.abs(buf[o + 2] - c[2]); if (d < bd) { bd = d; best = k; } } return bd < 90 ? best : 'none'; };
      const n = {}, ok = {}, v = new THREE.Vector3();
      for (let y = 4; y < 500; y += 7) for (let x = 4; x < 1200; x += 7) {
        v.set((x + 0.5) / 600 - 1, (y + 0.5) / 250 - 1, 0.5).unproject(cam).applyMatrix4(inv);
        const d = [v.x - at[0], v.y - at[1], at[2] - v.z], t = at[2] / d[2]; // (d[2] into the wall, which is at z 0)
        if (!(t > 0)) continue;
        const X = at[0] + d[0] * t, Y = at[1] + d[1] * t, k = Math.floor(X / (W + GAP)), q = [X - k * (W + GAP), Y];
        let want;
        if (Y > H + 0.35 && Y < H + 0.95 && X > 0.1 && X < W - 0.1) want = 'sign';
        else if (k < 0 || k >= N || q[0] < 0.05 || q[0] > W - 0.05 || Y < 0.05 || Y > H - 0.05) continue;
        else {
          const f = (R.show_m || [0, 0])[1] / d[2], u = q[0] + d[0] * f, h = q[1] + d[1] * f;
          want = R.show_at && u > POST[0] && u < POST[1] && h > 0 && h < POST[3] ? 'post' : wall(q, d, R.depth[k]);
        }
        n[want] = (n[want] || 0) + 1; if (got(x, y) === want) ok[want] = (ok[want] || 0) + 1;
      }
      return Object.fromEntries(Object.keys(n).map(k => [k, [+((ok[k] || 0) / n[k]).toFixed(3), n[k]]]));
    };
  }, { R });
  await page(rooms);
  const VIEWS = { 'square on, across the street': { at: [15, 1.65, 16], to: [15, 1.9, 0] }, 'from the pavement, close': { at: [8.2, 1.65, 2.2], to: [8.8, 1.7, 0] },
    'along the street, one way': { at: [-3, 1.65, 4], to: [9, 1.7, 0] }, 'and the other': { at: [50, 1.65, 4], to: [38, 1.7, 0] }, 'from a height': { at: [20, 14, 14], to: [20, 1, 0] } };
  for (const [name, v] of Object.entries(VIEWS)) {
    const r = await p.evaluate(q => look(q), v), low = Object.entries(r).filter(([, [a, n]]) => n >= 12 && a < 0.9);
    check(Object.keys(r).length > 2 && !low.length, `${name}: ${Object.entries(r).map(([k, [a, n]]) => `${k} ${a} of ${n}`).join(', ')}`);
  }
  check(await p.evaluate('window.BATCHED') > 0, 'the panes were seen as the game draws them, in a batch');
  // (the windows upstairs: the same rooms with no display. Their blinds and the turning about are by chance, a window at a time, so they are left out of the comparison)
  await page({ ...lv.scramble.up, blinds: 0, flip: [], shut: null, reveal: null });
  for (const [name, v] of Object.entries({ 'from the street under them': { at: [8, -7, 13], to: [8, 1.5, 0] }, 'along the wall': { at: [-3, 1.5, 4], to: [6, 1.5, 0] } })) {
    const r = await p.evaluate(q => look(q), v), low = Object.entries(r).filter(([, [a, n]]) => n >= 12 && a < 0.88);
    check(Object.keys(r).length > 2 && !low.length, `upstairs, ${name}: ${Object.entries(r).map(([k, [a, n]]) => `${k} ${a} of ${n}`).join(', ')}`);
  }
  // the windows' hours: every room in every class, a white pane each, its reveal's block beside it, read at five hours against the table
  const hours = await p.evaluate(async ({ R }) => {
    const [aw, ah] = R.atlas, cv = document.createElement('canvas'); cv.width = aw; cv.height = ah; const x = cv.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, aw, ah); x.fillStyle = '#fff';
    const at = k => [R.at[0] + (k % R.cols) * R.pitch[0], R.at[1] + Math.floor(k / R.cols) * R.pitch[1]];
    for (let k = 0; k < R.shut.length; k++) if (k !== R.late) x.fillRect(...at(k), ...R.cell);
    x.fillRect(R.reveal_at[0], R.reveal_at[1], R.reveal[0] * R.reveal[1], R.reveal[0]);
    const g = new THREE.WebGLRenderer({ preserveDrawingBuffer: true }); g.setSize(800, 480); g.outputColorSpace = THREE.LinearSRGBColorSpace;
    const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const hour = { value: 0 }, m = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: t }); OEInterior.pictures(m, { ...R, blinds: 0 }, { hour });
    const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 16, 6, 0, 0.1, 50); cam.position.z = 10;
    const pane = (px, py, u0, v0, u1, v1) => { const q = new THREE.PlaneGeometry(0.8, 0.8), u = q.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) ? u1 : u0, u.getY(i) ? v0 : v1); const o = new THREE.Mesh(q, m); o.position.set(px + 0.5, py + 0.5, 0); s.add(o); };
    for (let k = 0; k < R.shut.length; k++) for (let c = 0; c < 8; c++) {
      const [ax, ay] = at(k), V = v => v / ah + c, rx = (R.reveal_at[0] + R.reveal[0] * 1.5) / aw + k, ry = V(R.reveal_at[1] + R.reveal[0] / 2);
      pane(c * 2, k, (ax + 40) / aw, V(ay + 40), (ax + 94) / aw, V(ay + 72)); pane(c * 2 + 1, k, rx, ry, rx, ry);
    }
    const bad = [], share = {}, px = new Uint8Array(4), gl = g.getContext();
    for (const h of [18.5, 19.5, 21.2, 22.7, 1.5]) {
      hour.value = h; g.render(s, cam); let lit = 0;
      for (let k = 0; k < R.shut.length; k++) for (let c = 0; c < 8; c++) {
        const hh = h < 5 ? h + 24 : h, want = hh <= R.shut[k][c], see = i => { gl.readPixels((c * 2 + i) * 50 + 25, k * 80 + 40, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px[0] > 60; };
        if (want) lit++;
        if (see(0) !== want) bad.push(`room ${k} class ${c} at ${h}: ${want ? 'dark' : 'lit'}`); if (see(1) !== want) bad.push(`its reveal, room ${k} class ${c} at ${h}: ${want ? 'dark' : 'lit'}`);
      }
      share[h] = lit;
    }
    return { bad, share };
  }, { R: lv.scramble.up });
  check(!hours.bad.length && hours.share[19.5] > hours.share[22.7], `a window keeps its trade's hours, and its reveal with it (${Object.entries(hours.share).map(([h, n]) => `${n} of 48 lit at ${h}`).join(', ')})${hours.bad.length ? `: ${hours.bad.length} wrong, ${hours.bad.slice(0, 2).join('; ')}` : ''}`);
  // a sign on the building is lit after the shops under it have shut (hero.js shopHours; the crossing's signs stood dark at 21:00)
  for (const f of ['buildings-geo.js', 'buildings.js', 'game/hero.js']) await p.addScriptTag({ url: `${BASE}${f}` });
  const signs = await p.evaluate(() => {
    const R = new THREE.WebGLRenderer(), T = new THREE.WebGLRenderTarget(4, 4), px = new Uint8Array(4), hour = { value: 0 }, out = {};
    const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: t }); m.onBeforeCompile = sh => OEHero.shopHours(sh, hour);
    for (const [k, v] of [['shop', 0], ['sign', 1]]) for (const h of [19, 21.6]) {
      const g = new THREE.PlaneGeometry(2, 2), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, 0.5 + v);
      g.setAttribute('_shop', new THREE.BufferAttribute(new Float32Array(4).fill(0.3), 1)); hour.value = h; // (a shop that shuts at 21:00)
      const S = new THREE.Scene(); S.add(new THREE.Mesh(g, m)); R.setRenderTarget(T); R.render(S, new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1)); R.readRenderTargetPixels(T, 2, 2, 1, 1, px); out[`${k} ${h}`] = px[1];
    }
    R.dispose(); return out;
  });
  check(signs['shop 19'] > 200 && signs['shop 21.6'] < 40 && signs['sign 19'] > 200 && signs['sign 21.6'] > 200, `a shop goes dark at its hour and the signs on the building over it do not (${JSON.stringify(signs)})`);
  if (process.env.OUT) {
    await page(rooms);
    fs.mkdirSync(process.env.OUT, { recursive: true });
    await p.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); window.L = scene1(i); }, lv.scramble.atlas);
    let k = 0;
    for (const v of Object.values(VIEWS)) { await p.evaluate(q => { look(q); }, v); await p.screenshot({ path: path.join(process.env.OUT, `rooms-${k++}.png`) }); }
  }
  await b.close();
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log(`FAIL shop rooms ${String(e).slice(0, 300)}`); process.exit(1); });
