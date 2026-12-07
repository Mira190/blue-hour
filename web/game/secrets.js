// The city's hidden places, on the walk (docs/SECRETS.md): real places a walker of the Scramble finds on foot, never
// marked. No icon, no glow, no line on the map: a gap between two rows of bars, a stair down to the water. Inside, the
// light and the sound are the place's own, and each has one thing that makes it worth the finding.
//
//   nonbei   Nonbei Yokocho (のんべい横丁), two lanes of small bars beside the Yamanote line, a hundred metres from
//            Hachiko. Its lanes are the gaps the map already has between the rows (pipeline/hidden.py): each face onto
//            a lane is dressed as the bars' fronts, a lantern at the lit ones, a noren, a lit sign over the eave, the
//            upper floor in boards or tin with its air conditioner and its meter, wires across overhead, the railway's
//            wall and mesh closing the west lane from the tracks. One door stands ajar on its counter. The thing to see:
//            a train going by on the other side of the mesh, its windows' light sliding along the bars' fronts.
//   river    the Shibuya River's head (渋谷川) where it comes out of its culvert under Inari-bashi plaza, at the foot of
//            Shibuya Stream: the box culvert's mouth in the channel's head wall, the dark going on under the city, and
//            water falling the height of the Stream's wall into it (壁泉), lit from below after dark. The thing to see:
//            the mouth itself, the light of the water moving on its roof.
//
//   - Built round you: the data (assets/secrets/secrets.json, a few kilobytes) once the walk starts, a place's meshes
//     only within its load_m, let go past half as far again (docs/PERFORMANCE.md "What is not seen costs nothing").
//   - Lit by their own lamps: no light is added to the city's scene (a light makes every material's program again).
//     Each vertex carries the light its lamps give it (lanterns, the bars' glass, the uplights under the falling
//     water), worked out as it is built, and the page turns them up as the evening darkens (uLamp), as home.js does.
//   - Heard as the place: inside, the street's mix gives way to the place's (audio.js MIX lane, river) and its room
//     (audio.js PLACES lane, culvert, through reverb()); the falling water is a sound of its own from where it is.
//   - Found: the first time you stand in one, the field notebook (finds.js) takes its page, when the notebook is on the
//     page; nothing is said otherwise.
//
//   create({ scene, nav, W, player, A, cam, FOOT, isWalk, daylight, compile, trains (getter), finds (getter), low, touch,
//            clock(), rain() })
//   .update(dt)  each frame on the walk;  .sound -> { verb, mix } while you are in a place, else null
'use strict';
window.OESecrets = (function () {
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
  const JP = '"Shippori Mincho","Hiragino Mincho ProN","Noto Serif JP","Yu Mincho","Noto Serif CJK JP",serif';
  const HAND = '"Klee One","Shippori Mincho","Hiragino Mincho ProN",serif';
  // a small seeded generator per thing (mulberry32): every page builds the same lanes
  const rnd = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // the lamps' colours, linear: a red paper lantern lit inside (its paper's red over a 2700 K bulb), a white one, the
  // bars' frosted glass lit from a warm room, a lit sign's 4000 K tubes, the uplights under the water (3000 K LED)
  const LAMP = { red: [1.0, 0.36, 0.16], white: [1.0, 0.72, 0.44], glass: [1.0, 0.6, 0.32], sign: [0.95, 0.9, 0.82], up: [1.0, 0.8, 0.58], bulb: [1.0, 0.62, 0.3] };
  const EXPOSE = 1.0;

  // ------------------------------------------------------------------ a mesh made of boxes and quads, with its light
  // (positions in the map's frame, x east, y north, z up, written as the scene's: x, z, -y)
  const WHITE = [1022 / 1024, 1 - 128 / 1024]; // (a white patch of the atlas: what a face with no picture of its own reads)
  const WUV = [...WHITE, ...WHITE, ...WHITE, ...WHITE];
  function Geo() {
    const P = [], N = [], C = [], U = [], L = [], I = [];
    let n = 0;
    const g = {
      // a quad a b c d (counter-clockwise seen from its front), its normal, colour and uv corners
      quad(a, b, c, d, nrm, col, uv = WUV) {
        for (const p of [a, b, c, d]) { P.push(p[0], p[2], -p[1]); N.push(nrm[0], nrm[2], -nrm[1]); C.push(col[0], col[1], col[2]); L.push(0, 0, 0); }
        U.push(...uv);
        I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
      },
      // a box from its centre c and three half-axes (each [x, y, z] in the map's frame, square to each other)
      box(c, ax, ay, az, col, uvs = null) {
        const V = (i, j, k) => [c[0] + ax[0] * i + ay[0] * j + az[0] * k, c[1] + ax[1] * i + ay[1] * j + az[1] * k, c[2] + ax[2] * i + ay[2] * j + az[2] * k];
        const un = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); };
        const nx = un(ax), ny = un(ay), nz = un(az), neg = v => v.map(q => -q);
        const f = [
          [V(1, -1, -1), V(1, 1, -1), V(1, 1, 1), V(1, -1, 1), nx], [V(-1, 1, -1), V(-1, -1, -1), V(-1, -1, 1), V(-1, 1, 1), neg(nx)],
          [V(1, 1, -1), V(-1, 1, -1), V(-1, 1, 1), V(1, 1, 1), ny], [V(-1, -1, -1), V(1, -1, -1), V(1, -1, 1), V(-1, -1, 1), neg(ny)],
          [V(-1, -1, 1), V(1, -1, 1), V(1, 1, 1), V(-1, 1, 1), nz], [V(-1, 1, -1), V(1, 1, -1), V(1, -1, -1), V(-1, -1, -1), neg(nz)],
        ];
        f.forEach((q, i) => g.quad(q[0], q[1], q[2], q[3], q[4], col, uvs && uvs[i] ? uvs[i] : WUV));
      },
      // a tube along a polyline (wires, rails): r its radius, k sides
      tube(pts, r, col, k = 5) {
        for (let s = 0; s < pts.length - 1; s++) {
          const a = pts[s], b = pts[s + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L0 = Math.hypot(...d);
          if (L0 < 1e-4) continue;
          const t = d.map(q => q / L0), up = Math.abs(t[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
          const u = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]], ul = Math.hypot(...u);
          const uu = u.map(q => q / ul), w = [t[1] * uu[2] - t[2] * uu[1], t[2] * uu[0] - t[0] * uu[2], t[0] * uu[1] - t[1] * uu[0]];
          for (let i = 0; i < k; i++) {
            const a0 = i / k * Math.PI * 2, a1 = (i + 1) / k * Math.PI * 2;
            const o0 = [0, 1, 2].map(j => (uu[j] * Math.cos(a0) + w[j] * Math.sin(a0)) * r), o1 = [0, 1, 2].map(j => (uu[j] * Math.cos(a1) + w[j] * Math.sin(a1)) * r);
            const nm = [0, 1, 2].map(j => (o0[j] + o1[j]) / (2 * r));
            g.quad([a[0] + o0[0], a[1] + o0[1], a[2] + o0[2]], [a[0] + o1[0], a[1] + o1[1], a[2] + o1[2]], [b[0] + o1[0], b[1] + o1[1], b[2] + o1[2]], [b[0] + o0[0], b[1] + o0[1], b[2] + o0[2]], nm, col);
          }
        }
      },
      // the light each vertex gets from the lamps: [{ p: [x, y, z], c: [r, g, b], i, r0 (its size: no closer than this) }]
      // (Lambert's cosine and the square of the distance; the ground under a lamp lit as much as the wall beside it.
      // What stands between is not asked: a lamp lights only its own few metres of a lane, where little does)
      light(lamps) {
        for (let v = 0; v < n; v++) {
          const x = P[3 * v], y = -P[3 * v + 2], z = P[3 * v + 1], nx = N[3 * v], ny = -N[3 * v + 2], nz = N[3 * v + 1];
          let r = 0, gg = 0, b = 0;
          for (const l of lamps) {
            const dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z, d2 = dx * dx + dy * dy + dz * dz;
            if (d2 > 144) continue;
            const d = Math.sqrt(d2) || 1, cos = (dx * nx + dy * ny + dz * nz) / d, k = l.i * Math.max(0, cos * 0.85 + 0.15) / Math.max(d2, l.r0 * l.r0) * Math.max(0, 1 - d / 12);
            r += l.c[0] * k; gg += l.c[1] * k; b += l.c[2] * k;
          }
          L[3 * v] = r; L[3 * v + 1] = gg; L[3 * v + 2] = b;
        }
        return g;
      },
      get n() { return n; },
      build() {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        geo.setAttribute('lamp', new THREE.Float32BufferAttribute(L, 3));
        geo.setIndex(I);
        geo.computeBoundingSphere();
        return geo;
      },
    };
    return g;
  }

  // ------------------------------------------------------------------ the materials
  // A standard material whose albedo is the vertices' colour (times a map's, if it has one) and which adds the light
  // its own lamps give it (the lamp attribute) times uLamp, the evening's. tr: the train's light swept over it (nonbei).
  function litMat(U, { map = null, rough = 0.8, metal = 0, tr = false, glow = null, alphaTest = 0, side = THREE.DoubleSide, normalMap = null } = {}) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, map, normalMap, alphaTest, side, transparent: false });
    if (glow) { m.emissive = new THREE.Color(1, 1, 1); m.emissiveMap = glow; }
    m.onBeforeCompile = sh => {
      sh.uniforms.uLamp = U.uLamp; sh.uniforms.uGlow = U.uGlow;
      if (tr) { sh.uniforms.uTrA = U.uTrA; sh.uniforms.uTrB = U.uTrB; sh.uniforms.uTrZ = U.uTrZ; }
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 lamp; varying vec3 vLamp; varying vec3 vSW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vLamp = lamp; vSW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uLamp; uniform float uGlow; varying vec3 vLamp; varying vec3 vSW;
${tr ? 'uniform vec4 uTrA[3]; uniform vec4 uTrB[3]; uniform vec2 uTrZ;' : ''}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  ${glow ? 'totalEmissiveRadiance *= uGlow;' : ''}
  vec3 lampL = vLamp * uLamp;
  ${tr ? `{
    // a train's lit windows going by on the far side of the mesh (uTrA: x0, y0, x1, y1 of a span of its cars in the map;
    // uTrB: its light, its offset along, its length): a band of light at the windows' height, broken at each car's
    // windows, falling off with the distance from the track and shaded below the viaduct's parapet (uTrZ.x: its top)
    vec2 p = vec2(vSW.x, -vSW.z);
    for (int i = 0; i < 3; i++) {
      vec4 A = uTrA[i], B = uTrB[i];
      if (B.x <= 0.0) continue;
      vec2 a = A.xy, d = A.zw - A.xy; float L = max(length(d), 0.01); vec2 t = d / L;
      float s = dot(p - a, t), o = abs(dot(p - a, vec2(-t.y, t.x)));
      float along = smoothstep(-1.5, 0.5, s) * (1.0 - smoothstep(L - 0.5, L + 1.5, s));
      float win = smoothstep(0.15, 0.3, fract((s + B.y) / 1.9)) * (1.0 - smoothstep(0.75, 0.9, fract((s + B.y) / 1.9)));
      float carGap = smoothstep(0.0, 0.6, fract((s + B.y) / 20.0) * 20.0) * (1.0 - smoothstep(19.4, 20.0, fract((s + B.y) / 20.0) * 20.0));
      // (the viaduct's parapet, uTrZ.x, shades what lies low and near: the windows' light comes down over it at a slope)
      float hgt = smoothstep(-0.3, 0.4, vSW.y - (uTrZ.x - max(0.0, o - 3.0) * 0.32)) * (1.0 - smoothstep(uTrZ.x + 3.0, uTrZ.x + 5.0, vSW.y));
      lampL += vec3(0.85, 0.92, 1.0) * B.x * along * win * carGap * hgt * 2.2 / (1.0 + o * o * 0.18);
    }
  }` : ''}
  totalEmissiveRadiance += diffuseColor.rgb * lampL;`);
    };
    m.customProgramCacheKey = () => `secrets-${!!map}-${tr}-${!!glow}-${alphaTest}`;
    return m;
  }

  // ------------------------------------------------------------------ the pictures: one canvas of the lanes' paper and wood
  // (the names on the lanterns and the noren, the lit signs, the lattice door, the boards, the blocks, the menu strips),
  // drawn when the lanes are first built. Cells: [u0, v0, u1, v1] in 0..1
  const ATLAS = 1024;
  const CELL = {
    noren: k => [k * 170 / ATLAS, 0, (k * 170 + 168) / ATLAS, 256 / ATLAS],
    lantern: k => [k * 204 / ATLAS, 256 / ATLAS, (k * 204 + 202) / ATLAS, 512 / ATLAS],
    sign: k => [k * 128 / ATLAS, 512 / ATLAS, (k * 128 + 126) / ATLAS, 768 / ATLAS],
    lattice: [0, 768 / ATLAS, 256 / ATLAS, 1], boards: [256 / ATLAS, 768 / ATLAS, 512 / ATLAS, 1],
    blocks: [512 / ATLAS, 768 / ATLAS, 768 / ATLAS, 1], menu: [768 / ATLAS, 768 / ATLAS, 1, 1],
  };
  const LANTERN_WORDS = ['やきとり', 'おでん', '酒', 'もつ焼'];
  const NOREN = [['#1f2c4a', '#ece6d6'], ['#7c1d1a', '#f1e8d8'], ['#e9e3d3', '#1d1a18'], ['#4a3424', '#efe3cf'], ['#24402f', '#efe9dc'], ['#141414', '#e6dcc8']];
  function atlas(bars) {
    const cv = document.createElement('canvas'); cv.width = cv.height = ATLAS;
    const c = cv.getContext('2d');
    c.fillStyle = '#ffffff'; c.fillRect(1019, 0, 5, 256); // (WHITE)
    const vert = (s, x, y0, h, px, font, col) => { // a name down a cell, one character under the other
      const ch = [...s.replace(/\s/g, '')]; c.fillStyle = col; c.font = `${px}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      const step = Math.min(px * 1.08, h / ch.length); ch.forEach((q, i) => c.fillText(q, x, y0 + step * (i + 0.5) + (h - step * ch.length) / 2));
    };
    // noren: three panels' worth of cloth, a name across them, slits between (the slits are the geometry's)
    for (let k = 0; k < 6; k++) {
      const [bg, fg] = NOREN[k], x = k * 170;
      c.fillStyle = bg; c.fillRect(x, 0, 170, 256);
      c.fillStyle = 'rgba(255,255,255,0.04)'; for (let y = 0; y < 256; y += 3) c.fillRect(x, y, 170, 1); // (the weave)
      const name = bars[k % bars.length].name.replace(/^(酒処|呑処)\s*/, '');
      c.fillStyle = fg; c.font = `600 ${name.length > 2 ? 52 : 70}px ${JP}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(name, x + 85, 150, 160);
      c.font = `400 22px ${JP}`; c.fillText(k % 2 ? '御酒' : 'お食事', x + 85, 40);
    }
    // lanterns: the paper's red (and one white), its ribs drawn darker, the word down its face in black brush
    for (let k = 0; k < 5; k++) {
      const x = k * 204, white = k === 4;
      const gr = c.createLinearGradient(x, 0, x + 204, 0);
      gr.addColorStop(0, white ? '#bfb5a0' : '#7d1410'); gr.addColorStop(0.5, white ? '#f4eedf' : '#d23a22'); gr.addColorStop(1, white ? '#bfb5a0' : '#7d1410');
      c.fillStyle = gr; c.fillRect(x, 256, 204, 256);
      c.fillStyle = white ? 'rgba(60,40,20,0.18)' : 'rgba(40,0,0,0.28)'; for (let y = 262; y < 512; y += 11) c.fillRect(x, y, 204, 2);
      vert(LANTERN_WORDS[k % 4], x + 102, 276, 216, 62, JP, white ? '#a3201a' : '#140c0a');
    }
    // lit signs: white acrylic with the bar's name, some on red; a thin frame
    for (let k = 0; k < 8; k++) {
      const x = k * 128, red = k % 3 === 1;
      c.fillStyle = red ? '#b42a1e' : '#f2ede2'; c.fillRect(x, 512, 128, 256);
      c.strokeStyle = '#2b2622'; c.lineWidth = 4; c.strokeRect(x + 2, 514, 124, 252);
      vert(bars[(k + 3) % bars.length].name, x + 64, 530, 220, 52, JP, red ? '#f6eee0' : '#1a1512');
    }
    // the lattice door: frosted glass (a warm grey that the room behind it lights) under a lattice of dark wood
    c.fillStyle = '#d8d0c0'; c.fillRect(0, 768, 256, 256);
    c.fillStyle = '#3a2818';
    for (let x = 0; x <= 256; x += 21) c.fillRect(x - 2, 768, 5, 256);
    for (let y = 768; y <= 1024; y += 64) c.fillRect(0, y - 3, 256, 6);
    c.fillRect(0, 768, 256, 10); c.fillRect(0, 1014, 256, 10); c.fillRect(0, 768, 10, 256); c.fillRect(246, 768, 10, 256);
    // the boards: vertical planks with their joints and grain (a grey the vertex colour tints)
    const R = rnd(7);
    for (let x = 256; x < 512; x += 32) {
      const v = 165 + R() * 30; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x, 768, 32, 256);
      c.fillStyle = 'rgba(0,0,0,0.08)'; for (let k = 0; k < 6; k++) c.fillRect(x + 3 + R() * 26, 768, 1, 256);
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(x, 768, 2, 256);
    }
    // the blocks: concrete blocks 390 x 190 laid in stretcher bond, mortar between (one cell is 1.6 m wide)
    c.fillStyle = '#a8a59c'; c.fillRect(512, 768, 256, 256);
    c.fillStyle = '#8b887f';
    for (let y = 768, row = 0; y < 1024; y += 31, row++) { c.fillRect(512, y, 256, 3); for (let x = 512 + (row % 2) * 31; x < 768; x += 62) c.fillRect(x, y, 3, 31); }
    // the menu: paper strips on the wall behind a counter, the dishes and their prices in a hand
    c.fillStyle = '#5a3a22'; c.fillRect(768, 768, 256, 256);
    const dishes = ['焼鳥 ¥200', 'もつ煮 ¥500', 'おでん ¥150', '冷奴 ¥350', '枝豆 ¥300', 'ホッピー ¥500', '熱燗 ¥600', '生ビール ¥650'];
    dishes.forEach((d, i) => { c.fillStyle = '#efe6cf'; c.fillRect(772 + i * 31.5, 776, 28, 220); vert(d.replace(' ', ''), 786 + i * 31.5, 782, 208, 21, HAND, '#24180f'); });
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding !== undefined ? THREE.sRGBEncoding : t.encoding;
    if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  const segD = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - k * dx, y - a[1] - k * dy); };
  const uvOf = (cell, flip = false) => { const [u0, v0, u1, v1] = cell, a = 1 - v1, b = 1 - v0; return flip ? [u1, a, u0, a, u0, b, u1, b] : [u0, a, u1, a, u1, b, u0, b]; };

  function create(o) {
    const { nav, W, player, A } = o;
    let data = null, pending = false, failed = false, t = 0, inside = null, found = loadFound();
    const live = {};      // id -> { root, dispose(), tick(dt) }
    const U = { uLamp: { value: 0 }, uGlow: { value: 0 }, uTrA: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uTrB: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uTrZ: { value: new THREE.Vector2(0, 0) }, uT: { value: 0 }, uNightW: { value: 0 } };
    function loadFound() { try { return JSON.parse(localStorage.getItem('bh-secrets') || '{}') || {}; } catch (e) { return {}; } }
    function saveFound() { try { localStorage.setItem('bh-secrets', JSON.stringify(found)); } catch (e) { /* storage blocked: kept for this page */ } }

    function fetchData() {
      pending = true;
      fetch('assets/secrets/secrets.json').then(r => r.json()).then(d => { pending = false; data = d; })
        .catch(e => { pending = false; failed = true; console.warn('The hidden places are unavailable:', e); });
    }
    // ================================================================== Nonbei Yokocho
    function buildNonbei(d) {
      const root = new THREE.Group(); root.name = 'secret_nonbei';
      const low = !!o.low, lamps = [], lampsW = [];
      const geo = { front: Geo(), frontW: Geo(), wood: Geo(), cloth: Geo(), paper: Geo(), metal: Geo(), floor: Geo(), wire: Geo(), inside: Geo(), glass: Geo() };
      const tex = atlas(d.bars);
      const zf = d.bars.map(b => Math.min(b.ground[0], b.ground[1]));
      // the lane's floor: each lane's line widened, a slab of plain concrete laid in bays (the joints are the slab's own)
      // (where no hero level draws its own ground: pipeline/hidden.py lays the bays, d.floor)
      const laneOf = (x, y) => d.lanes.reduce((m, L) => { const q = L.line, dd = Math.min(...q.slice(1).map((p2, k) => segD(x, y, q[k], p2))); return dd < m[0] ? [dd, L] : m; }, [Infinity, null])[1];
      d.floor.forEach(([x0, y0, z0, x1, y1, z1], i) => {
        const L = laneOf((x0 + x1) / 2, (y0 + y1) / 2), dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), tx = dx / len, ty = dy / len, w = L.w / 2 + 0.55;
        const q = [[x0 + ty * w, y0 - tx * w, z0 + 0.025], [x1 + ty * w, y1 - tx * w, z1 + 0.025], [x1 - ty * w, y1 + tx * w, z1 + 0.025], [x0 - ty * w, y0 + tx * w, z0 + 0.025]];
        const tone = 0.42 + (i % 2) * 0.012;
        geo.floor.quad(q[0], q[1], q[2], q[3], [0, 0, 1], [tone, tone * 0.99, tone * 0.96], q.flatMap(v => [v[0], v[1]])); // (uv: the map's metres; the paving's own tile is set on its map)
      });
      // each bar's front
      const ajar = d.bars.findIndex((b, i) => b.lane === 'west' && i >= 4); // (a door left ajar: the west lane's middle)
      // what the lens stops at (nav.setCamSolids): a prism over a stretch [s0, s1] of a front, from e0 to e1 out of it,
      // between two heights over the lane
      const cams = [];
      const camBox = (b, z0f, s0, s1, e0, e1, z0, z1) => {
        const ax = b.a[0], ay = b.a[1], L = Math.hypot(b.b[0] - ax, b.b[1] - ay), tx = (b.b[0] - ax) / L, ty = (b.b[1] - ay) / L, nx = b.n[0], ny = b.n[1];
        const q = (s, e) => [ax + tx * s + nx * e, ay + ty * s + ny * e];
        const m = 0.12; // (a margin round the thing: the probe's sphere grazed an eave's outer edge and the lens got past it)
        // (and never down into a walker's head height: a probe that starts inside a prism does not see it)
        cams.push({ ring: [...q(s0 - m, e0), ...q(s1 + m, e0), ...q(s1 + m, e1 + m), ...q(s0 - m, e1 + m)], z0: z0f + Math.max(z0 - 0.04, Math.min(z0, 1.85)), z1: z0f + z1 + m });
      };
      d.bars.forEach((b, bi) => {
        const R = rnd(b.seed + 1), G = b.lane === 'west' ? geo.frontW : geo.front;
        const ax = b.a[0], ay = b.a[1], bx = b.b[0], by = b.b[1], L = Math.hypot(bx - ax, by - ay), tx = (bx - ax) / L, ty = (by - ay) / L, nx = b.n[0], ny = b.n[1];
        const z0 = zf[bi], top = b.top, open = bi === ajar || R() < 0.78, eave = (b.lane_dressed ? 2.72 : 2.45) + R() * 0.12; // (higher where the bar's lanterns hang under them, nonbei.js: 2.2 to 2.45 m)
        const P = (s, e, z) => [ax + tx * s + nx * e, ay + ty * s + ny * e, z0 + z];
        const T = [tx, ty, 0], Nn = [nx, ny, 0];
        // the upper floor's cladding: boards, painted tin, or mortar, from over the eave to the roof
        const clad = R(), cladCol = clad < 0.4 ? [0.2, 0.13, 0.08].map(v => v * (0.8 + R() * 0.4)) : clad < 0.7 ? (R() < 0.5 ? [0.36, 0.11, 0.08] : [0.28, 0.33, 0.3]) : [0.62, 0.58, 0.5];
        const up0 = eave + 0.08, hTop = top - z0;
        if (hTop > up0) {
          const uv = clad < 0.4 ? uvOf(CELL.boards) : [0, 0, 0, 0, 0, 0, 0, 0];
          G.quad(P(0, 0.03, up0), P(L, 0.03, up0), P(L, 0.03, hTop), P(0, 0.03, hTop), Nn, cladCol, uv);
          if (clad >= 0.4 && clad < 0.7) for (let s = 0.1; s < L; s += 0.19) G.box(P(s, 0.045, (up0 + hTop) / 2), [tx * 0.03, ty * 0.03, 0], [nx * 0.012, ny * 0.012, 0], [0, 0, (hTop - up0) / 2], cladCol.map(v => v * 0.86)); // (the tin's corrugations)
          // a window on the upper floor, its aluminium frame, and a sash lit or dark
          if (L > 1.6 && R() < 0.7) {
            const s0 = 0.4 + R() * (L - 1.6), w = 0.85, z1 = up0 + 0.45, z2 = Math.min(hTop - 0.25, z1 + 0.75);
            if (z2 > z1 + 0.3) {
              G.box(P(s0 + w / 2, 0.06, (z1 + z2) / 2), [tx * (w / 2 + 0.03), ty * (w / 2 + 0.03), 0], [nx * 0.03, ny * 0.03, 0], [0, 0, (z2 - z1) / 2 + 0.03], [0.55, 0.56, 0.56]);
              const lit = R() < 0.35;
              geo.glass.quad(P(s0, 0.095, z1), P(s0 + w, 0.095, z1), P(s0 + w, 0.095, z2), P(s0, 0.095, z2), Nn, lit ? [0.5, 0.36, 0.22] : [0.03, 0.035, 0.04]);
              if (lit) lamps.push({ p: P(s0 + w / 2, 0.5, (z1 + z2) / 2), c: LAMP.glass, i: 0.35, r0: 0.5 });
            }
          }
          // an air conditioner's outdoor unit on its bracket, and the electricity meter by the door
          if (R() < 0.45 && hTop > up0 + 1.2) {
            const s0 = 0.5 + R() * Math.max(0.1, L - 1.3);
            geo.metal.box(P(s0, 0.18, up0 + 0.55), [tx * 0.38, ty * 0.38, 0], [nx * 0.13, ny * 0.13, 0], [0, 0, 0.27], [0.62, 0.62, 0.6]);
            geo.metal.box(P(s0 + 0.12, 0.315, up0 + 0.55), [tx * 0.17, ty * 0.17, 0], [nx * 0.004, ny * 0.004, 0], [0, 0, 0.17], [0.08, 0.08, 0.08]); // (its fan's grille)
          }
        }
        // the eave (庇): a tin canopy over the fronts, 0.5 m out, falling to its edge
        const eaveCol = R() < 0.5 ? [0.33, 0.33, 0.32] : [0.3, 0.12, 0.08];
        geo.front.quad(P(0, 0.02, eave + 0.1), P(L, 0.02, eave + 0.1), P(L, 0.5, eave - 0.02), P(0, 0.5, eave - 0.02), [nx * 0.24, ny * 0.24, 0.97], eaveCol.map(v => v * 1.5), uvOf([CELL.boards[0], CELL.boards[1], CELL.boards[0] + (CELL.boards[2] - CELL.boards[0]) * L / 1.2, CELL.boards[3]])); // (corrugated tin: its ribs down the slope, 15 cm apart)
        geo.metal.quad(P(0, 0.5, eave - 0.02), P(L, 0.5, eave - 0.02), P(L, 0.5, eave - 0.07), P(0, 0.5, eave - 0.07), Nn, eaveCol.map(v => v * 0.8));
        camBox(b, z0, 0, L, 0, 0.52, eave - 0.1, eave + 0.14);
        if (b.lane_dressed) camBox(b, z0, 0, L, 0, 0.4, 1.95, eave); // (the bar's lanterns along this row, nonbei.js, hung 2.0 m up and 0.4 m out)
        if (hTop > eave + 0.2) camBox(b, z0, 0, L, -0.3, 0.36, eave, hTop); // (and the upper floor's front, with its units and window frames)
        geo.metal.quad(P(L, 0.02, eave + 0.08), P(0, 0.02, eave + 0.08), P(0, 0.5, eave - 0.04), P(L, 0.5, eave - 0.04), [0, 0, -1], eaveCol.map(v => v * 0.5));
        // the ground floor: posts at its ends, a board below the glass, the glass lit from the room, the door
        const wood = [0.16, 0.1, 0.06].map(v => v * (0.85 + R() * 0.3)), doorW = 0.86, doorAt = R() < 0.5 ? 0.12 : L - 0.12 - doorW;
        for (const s of [0.05, L - 0.05]) geo.wood.box(P(s, 0.07, eave / 2), [tx * 0.05, ty * 0.05, 0], [nx * 0.05, ny * 0.05, 0], [0, 0, eave / 2], wood.map(v => v * 0.8));
        G.quad(P(0, 0.025, 0), P(L, 0.025, 0), P(L, 0.025, eave + 0.08), P(0, 0.025, eave + 0.08), Nn, wood); // (the wall behind the front)
        const win0 = doorAt < L / 2 ? doorAt + doorW + 0.1 : 0.12, win1 = doorAt < L / 2 ? L - 0.12 : doorAt - 0.1;
        if (win1 - win0 > 0.35) {
          geo.wood.box(P((win0 + win1) / 2, 0.06, 0.45), [tx * (win1 - win0) / 2, ty * (win1 - win0) / 2, 0], [nx * 0.04, ny * 0.04, 0], [0, 0, 0.45], wood, [null, null, null, null, null, null]);
          const gz0 = 0.92, gz1 = eave - 0.32;
          geo.glass.quad(P(win0, 0.05, gz0), P(win1, 0.05, gz0), P(win1, 0.05, gz1), P(win0, 0.05, gz1), Nn, open ? [0.78, 0.62, 0.44] : [0.25, 0.24, 0.22], uvOf([CELL.lattice[0], CELL.lattice[1], CELL.lattice[0] + (CELL.lattice[2] - CELL.lattice[0]) * Math.min(1, (win1 - win0) / 1.2), CELL.lattice[3]]));
          geo.wood.box(P((win0 + win1) / 2, 0.08, gz1 + 0.04), [tx * (win1 - win0) / 2, ty * (win1 - win0) / 2, 0], [nx * 0.05, ny * 0.05, 0], [0, 0, 0.04], wood.map(v => v * 0.7));
          if (open) lamps.push({ p: P((win0 + win1) / 2, 0.45, 1.5), c: LAMP.glass, i: 0.55 * (win1 - win0), r0: 0.6 });
        }
        // the door: a sliding lattice door in its frame, or, at one bar, slid half open on the room
        const dz1 = eave - 0.25, isAjar = bi === ajar;
        geo.wood.box(P(doorAt - 0.03, 0.06, dz1 / 2), [tx * 0.03, ty * 0.03, 0], [nx * 0.06, ny * 0.06, 0], [0, 0, dz1 / 2], wood.map(v => v * 0.7));
        geo.wood.box(P(doorAt + doorW + 0.03, 0.06, dz1 / 2), [tx * 0.03, ty * 0.03, 0], [nx * 0.06, ny * 0.06, 0], [0, 0, dz1 / 2], wood.map(v => v * 0.7));
        geo.wood.box(P(doorAt + doorW / 2, 0.06, dz1 + 0.04), [tx * (doorW / 2 + 0.06), ty * (doorW / 2 + 0.06), 0], [nx * 0.06, ny * 0.06, 0], [0, 0, 0.04], wood.map(v => v * 0.7));
        const slide = isAjar ? 0.42 : 0, dEnd = Math.min(doorAt + doorW, doorAt + slide + doorW);
        geo.glass.quad(P(doorAt + slide, 0.11, 0.03), P(dEnd + (isAjar ? 0 : 0), 0.11, 0.03), P(dEnd, 0.11, dz1), P(doorAt + slide, 0.11, dz1), Nn, open ? [0.82, 0.64, 0.45] : [0.26, 0.25, 0.23], uvOf(CELL.lattice));
        if (isAjar) {
          // the room behind the gap: a counter, its stools' tops, the bottles on the shelf, the menu on the wall, lit
          const d0 = 0.15, dd = 1.4, s0 = doorAt - 0.05, s1 = doorAt + slide + 0.02, warm = [0.55, 0.36, 0.2];
          const I = geo.inside, inN = [-nx, -ny, 0];
          I.quad(P(s0, -d0 - dd, 0.02), P(s1 + 0.6, -d0 - dd, 0.02), P(s1 + 0.6, -d0, 0.02), P(s0, -d0, 0.02), [0, 0, 1], [0.12, 0.08, 0.05]);
          I.quad(P(s1 + 0.6, -d0 - dd, 0), P(s0 - 0.3, -d0 - dd, 0), P(s0 - 0.3, -d0 - dd, eave), P(s1 + 0.6, -d0 - dd, eave), Nn, [0.35, 0.24, 0.14], uvOf(CELL.menu));
          I.quad(P(s0 - 0.3, -d0, 0), P(s0 - 0.3, -d0 - dd, 0), P(s0 - 0.3, -d0 - dd, eave), P(s0 - 0.3, -d0, eave), T, warm);
          I.quad(P(s1 + 0.6, -d0 - dd, 0), P(s1 + 0.6, -d0, 0), P(s1 + 0.6, -d0, eave), P(s1 + 0.6, -d0 - dd, eave), [-tx, -ty, 0], warm);
          I.quad(P(s0 - 0.3, -d0, eave), P(s0 - 0.3, -d0 - dd, eave), P(s1 + 0.6, -d0 - dd, eave), P(s1 + 0.6, -d0, eave), [0, 0, -1], [0.2, 0.15, 0.1]);
          I.box(P((s0 + s1) / 2 + 0.2, -d0 - 0.85, 0.52), [tx * 0.7, ty * 0.7, 0], [nx * 0.3, ny * 0.3, 0], [0, 0, 0.52], [0.24, 0.13, 0.07]); // (the counter)
          I.box(P((s0 + s1) / 2 + 0.2, -d0 - 0.85, 1.07), [tx * 0.72, ty * 0.72, 0], [nx * 0.33, ny * 0.33, 0], [0, 0, 0.03], [0.5, 0.33, 0.18]); // (its top)
          for (let k = 0; k < 2; k++) I.box(P(s0 + 0.15 + k * 0.42, -d0 - 0.35, 0.64), [tx * 0.15, ty * 0.15, 0], [nx * 0.15, ny * 0.15, 0], [0, 0, 0.03], [0.45, 0.07, 0.05]); // (two stools' red tops)
          for (let k = 0; k < 9; k++) { const c = [[0.05, 0.2, 0.08], [0.3, 0.17, 0.04], [0.6, 0.55, 0.4], [0.05, 0.05, 0.06]][k % 4]; I.box(P(s0 - 0.15 + k * 0.13, -d0 - dd + 0.12, 1.55), [tx * 0.035, ty * 0.035, 0], [nx * 0.035, ny * 0.035, 0], [0, 0, 0.14], c); }
          I.box(P(s0 + 0.35, -d0 - dd + 0.12, 1.4), [tx * 0.7, ty * 0.7, 0], [nx * 0.1, ny * 0.1, 0], [0, 0, 0.015], [0.3, 0.2, 0.12]); // (the shelf)
          const bulb = P(s0 + 0.2, -d0 - 0.8, eave - 0.2);
          lamps.push({ p: bulb, c: LAMP.bulb, i: 1.3, r0: 0.35 });
          lamps.push({ p: P(s1 - 0.1, 0.4, 1.6), c: LAMP.bulb, i: 0.7, r0: 0.5 }); // (its light out of the gap on the lane)
          root.userData.ajar = { at: P(s1 - 0.1, 0.8, 0), bar: b.name };
        }
        // the noren over the door: three panels hanging from a rod, the slits between them
        if (open && R() < 0.8) {
          const k = Math.floor(R() * 6), cell = CELL.noren(k), nz1 = dz1 - 0.04, nz0 = nz1 - (R() < 0.5 ? 0.5 : 0.85), pw = (doorW - 0.04) / 3;
          geo.metal.tube([P(doorAt - 0.06, 0.17, nz1 + 0.02), P(doorAt + doorW + 0.06, 0.17, nz1 + 0.02)], 0.012, [0.12, 0.1, 0.08]);
          camBox(b, z0, doorAt - 0.08, doorAt + doorW + 0.08, 0, 0.24, nz0 - 0.05, eave);
          for (let j = 0; j < 3; j++) {
            const s0 = doorAt + 0.02 + j * pw + 0.012, s1 = s0 + pw - 0.024, cu0 = cell[0] + (cell[2] - cell[0]) * j / 3, cu1 = cell[0] + (cell[2] - cell[0]) * (j + 1) / 3;
            geo.cloth.quad(P(s0, 0.16, nz0), P(s1, 0.16, nz0), P(s1, 0.16, nz1), P(s0, 0.16, nz1), Nn, [1, 1, 1], uvOf([cu0, cell[1], cu1, cell[3]]));
          }
        }
        // the lantern: a red paper lantern (or a white one) hung from the eave by the door, lit at the open bars
        if (open) {
          const side = doorAt < L / 2 ? doorAt + doorW + 0.32 : doorAt - 0.32, lz = eave - 0.4, cell = CELL.lantern(R() < 0.15 ? 4 : Math.floor(R() * 4)), white = cell[0] >= 4 * 204 / ATLAS;
          const c = P(side, 0.36, lz), rr = 0.17 + R() * 0.04, hh = 0.26 + R() * 0.06, seg = low ? 8 : 12;
          // (in the lane the bar dresses, docs/BAR.md, its lanterns hang along the fronts: this one gives its light, and
          // the bar's string of them is what is drawn)
          if (!b.lane_dressed) camBox(b, z0, side - rr - 0.05, side + rr + 0.05, 0, 0.36 + rr + 0.05, lz - hh - 0.08, eave);
          for (let j = 0; j < (b.lane_dressed ? 0 : seg); j++) {
            const a0 = j / seg * Math.PI * 2, a1 = (j + 1) / seg * Math.PI * 2;
            for (let r = 0; r < 4; r++) {
              const e0 = -1 + r / 2, e1 = -1 + (r + 1) / 2, w0 = Math.sqrt(1 - e0 * e0 * 0.82), w1 = Math.sqrt(1 - e1 * e1 * 0.82);
              const at = (a, e, w) => [c[0] + (Math.cos(a) * tx + Math.sin(a) * nx) * rr * w, c[1] + (Math.cos(a) * ty + Math.sin(a) * ny) * rr * w, c[2] + e * hh];
              const nm = [Math.cos((a0 + a1) / 2) * tx + Math.sin((a0 + a1) / 2) * nx, Math.cos((a0 + a1) / 2) * ty + Math.sin((a0 + a1) / 2) * ny, (e0 + e1) / 2 * 0.5];
              // (the word faces the lane: the cell's middle is the lantern's side towards the lane, a = pi/2)
              const ua = a => cell[0] + (cell[2] - cell[0]) * (((a / (Math.PI * 2) - 0.25 + 0.5 + 1) % 1)), va = e => 1 - (cell[1] + (cell[3] - cell[1]) * (1 - (e + 1) / 2));
              let u0 = ua(a0), u1 = ua(a1); if (u1 < u0) u1 = cell[2];
              geo.paper.quad(at(a0, e0, w0), at(a1, e0, w0), at(a1, e1, w1), at(a0, e1, w1), nm, [1, 1, 1], [u0, va(e0), u1, va(e0), u1, va(e1), u0, va(e1)]);
            }
          }
          if (!b.lane_dressed) geo.metal.box([c[0], c[1], c[2] + hh + 0.025], [tx * rr * 0.45, ty * rr * 0.45, 0], [nx * rr * 0.45, ny * rr * 0.45, 0], [0, 0, 0.025], [0.04, 0.035, 0.03]);
          if (!b.lane_dressed) geo.metal.box([c[0], c[1], c[2] - hh - 0.02], [tx * rr * 0.45, ty * rr * 0.45, 0], [nx * rr * 0.45, ny * rr * 0.45, 0], [0, 0, 0.02], [0.04, 0.035, 0.03]);
          if (!b.lane_dressed) geo.wire.tube([[c[0], c[1], c[2] + hh + 0.05], P(side, 0.36, eave - 0.01)], 0.004, [0.05, 0.05, 0.05], 3);
          (b.lane === 'west' ? lampsW : lamps).push({ p: c, c: white ? LAMP.white : LAMP.red, i: 0.9, r0: 0.3, lantern: true });
          if (b.lane === 'west') lamps.push(lampsW[lampsW.length - 1]);
        }
        // the lit sign over the eave (袖看板), standing out from the wall, read down the lane, at some of the bars
        if (R() < 0.55 && hTop > eave + 1.2 && !b.lane_dressed) {
          const k = Math.floor(R() * 8), s = doorAt < L / 2 ? L - 0.25 : 0.25, sz = eave + 0.35, h = Math.min(0.95, hTop - eave - 0.5);
          const c = P(s, 0.34, sz + h / 2), cell = CELL.sign(k);
          camBox(b, z0, s - 0.1, s + 0.1, 0, 0.62, sz - 0.05, sz + h + 0.05);
          geo.metal.box(P(s, 0.06, sz + h / 2), [tx * 0.03, ty * 0.03, 0], [nx * 0.06, ny * 0.06, 0], [0, 0, 0.04], [0.15, 0.15, 0.15]);
          const hw = 0.24, th = 0.06; // (a box 0.48 out from the wall, 0.12 thick: its two faces read up and down the lane)
          for (const sg of [1, -1]) {
            const f = [tx * sg, ty * sg, 0];
            const q = (e, z) => [c[0] + nx * e + tx * th * sg, c[1] + ny * e + ty * th * sg, z];
            geo.paper.quad(q(sg > 0 ? -hw : hw, c[2] - h / 2), q(sg > 0 ? hw : -hw, c[2] - h / 2), q(sg > 0 ? hw : -hw, c[2] + h / 2), q(sg > 0 ? -hw : hw, c[2] + h / 2), f, [1, 1, 1], uvOf(cell));
          }
          geo.metal.box(c, [tx * (th - 0.012), ty * (th - 0.012), 0], [nx * (hw + 0.012), ny * (hw + 0.012), 0], [0, 0, h / 2 + 0.012], [0.12, 0.11, 0.1]); // (its frame and edges: a little inside its faces, which stand clear of it)
          lamps.push({ p: P(s, 0.34, sz + h / 2), c: LAMP.sign, i: 0.35, r0: 0.4 });
        }
        // what stands at a bar's foot: a stack of empty crates by the wall, a potted plant by the door (kept within
        // 0.4 m of the front: the lane is two metres wide)
        if (R() < 0.4) {
          const s0 = doorAt < L / 2 ? L - 0.4 : 0.4, col = R() < 0.5 ? [0.62, 0.45, 0.06] : [0.08, 0.2, 0.45], n2 = 1 + Math.floor(R() * 3);
          camBox(b, z0, s0 - 0.25, s0 + 0.25, 0, 0.4, 0, n2 * 0.31 + 0.02);
          for (let k = 0; k < n2; k++) {
            const zc = 0.155 + k * 0.31;
            geo.metal.box(P(s0, 0.2, zc), [tx * 0.23, ty * 0.23, 0], [nx * 0.17, ny * 0.17, 0], [0, 0, 0.15], col);
            geo.metal.box(P(s0, 0.2, zc + 0.15), [tx * 0.2, ty * 0.2, 0], [nx * 0.14, ny * 0.14, 0], [0, 0, 0.005], [0.05, 0.05, 0.05]); // (its open top, dark)
          }
        }
        if (R() < 0.35) {
          const s0 = doorAt < L / 2 ? doorAt + doorW + 0.25 : doorAt - 0.25;
          geo.metal.box(P(s0, 0.18, 0.16), [tx * 0.14, ty * 0.14, 0], [nx * 0.14, ny * 0.14, 0], [0, 0, 0.16], [0.38, 0.18, 0.1]);
          camBox(b, z0, s0 - 0.25, s0 + 0.25, 0, 0.42, 0, 0.7);
          for (let k = 0; k < 5; k++) { const a = k * 1.26 + R(), r = 0.08 + R() * 0.06; geo.cloth.box(P(s0 + Math.cos(a) * r, 0.18 + Math.sin(a) * r, 0.42 + R() * 0.2), [tx * 0.09, ty * 0.09, 0.03], [nx * 0.09, ny * 0.09, -0.03], [0.02, -0.02, 0.1], [0.07, 0.16, 0.05]); }
        }
        // the meter by the door
        if (R() < 0.6) geo.metal.box(P(doorAt < L / 2 ? doorAt + doorW + 0.14 : doorAt - 0.14, 0.09, 1.85), [tx * 0.1, ty * 0.1, 0], [nx * 0.05, ny * 0.05, 0], [0, 0, 0.13], [0.72, 0.72, 0.68]);
      });
      // the wires across the lanes overhead, sagging between the eaves of the rows either side
      {
        const R = rnd(31), byLane = { west: d.bars.filter(b => b.lane === 'west'), east: d.bars.filter(b => b.lane === 'east') };
        const pairs = [];
        for (const lane of ['east']) {
          const L0 = byLane[lane].filter(b => b.n[0] > 0), L1 = byLane[lane].filter(b => b.n[0] < 0);
          for (let i = 0; i < L0.length; i += 2) { const a = L0[i], q = L1.reduce((m, b) => (Math.abs(b.a[1] - a.a[1]) < Math.abs(m.a[1] - a.a[1]) ? b : m), L1[0]); if (q) pairs.push([a, q]); }
        }
        for (const [a, b] of pairs) {
          const za = Math.min(a.top, a.ground[0] + 3.5) - 0.2, zb = Math.min(b.top, b.ground[0] + 3.5) - 0.2, A0 = [a.a[0] + a.n[0] * 0.05, a.a[1] + 0.4, za], B0 = [b.a[0] + b.n[0] * 0.05, b.a[1] + 0.4 + R() * 0.8, zb];
          for (let k = 0; k < 2; k++) {
            const pts = [], sag = 0.12 + R() * 0.15;
            for (let i = 0; i <= 8; i++) { const s = i / 8; pts.push([A0[0] + (B0[0] - A0[0]) * s, A0[1] + (B0[1] - A0[1]) * s + k * 0.12, A0[2] + (B0[2] - A0[2]) * s - sag * 4 * s * (1 - s) - k * 0.08]); }
            geo.wire.tube(pts, 0.007, [0.03, 0.03, 0.03], 3);
          }
        }
      }
      // the light: each lamp onto everything near it
      for (const [k, g] of Object.entries(geo)) if (g.n) g.light(k === 'paper' ? [] : lamps);
      // the materials
      const mats = {
        front: litMat(U, { map: tex, rough: 0.85 }), frontW: litMat(U, { map: tex, rough: 0.85, tr: true }), wood: litMat(U, { rough: 0.7, tr: true }), metal: litMat(U, { rough: 0.55, metal: 0.4 }),
        floor: litMat(U, { rough: 0.9, tr: true }), wire: litMat(U, { rough: 0.6 }), inside: litMat(U, { map: tex, rough: 0.7 }),
        cloth: litMat(U, { map: tex, rough: 0.95, side: THREE.DoubleSide }),
        glass: glassMat(tex), paper: paperMat(tex),
      };
      // (the front's own colour times the atlas: a face with no cell in the atlas reads its white corner)
      if (window.OEPbr) OEPbr.load().then(() => { if (!live.nonbei) return; OEPbr.apply(mats.floor, { set: 'concrete_pavers', tile_m: [1.8, 1.8], vary: 0 }, { small: !!o.low }); mats.floor.needsUpdate = true; }).catch(() => {});
      mats.floor.color = new THREE.Color(1, 1, 1);
      for (const [k, g] of Object.entries(geo)) {
        if (!g.n) continue;
        const m = new THREE.Mesh(g.build(), mats[k]); m.name = 'secret_nonbei_' + k; m.receiveShadow = k === 'floor'; m.castShadow = false; m.matrixAutoUpdate = false; m.updateMatrix();
        if (k === 'cloth') m.userData.sway = true;
        root.add(m);
      }
      root.userData.tex = [tex]; root.userData.mats = Object.values(mats);
      root.userData.lanterns = lamps.filter(l => l.lantern).length;
      root.userData.cams = cams;
      root.userData.bars = d.bars.length;
      return root;
    }
    // the bars' glass and the lattice door: the frosted pane glows with the room's light, the lattice dark over it
    function glassMat(tex) {
      const m = litMat(U, { map: tex, rough: 0.35 });
      const own = m.onBeforeCompile;
      m.onBeforeCompile = sh => { own(sh); sh.fragmentShader = sh.fragmentShader.replace('totalEmissiveRadiance += diffuseColor.rgb * lampL;', 'totalEmissiveRadiance += diffuseColor.rgb * lampL + diffuseColor.rgb * smoothstep(0.45, 0.75, max(vColor.r, 0.0)) * uGlow * 0.9;'); };
      m.customProgramCacheKey = () => 'secrets-glass';
      return m;
    }
    // the lanterns' paper and the lit signs: lit from inside, by the evening; by day the paper's own colour
    function paperMat(tex) {
      const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new THREE.Color(1, 0.86, 0.7), roughness: 0.9, side: THREE.DoubleSide, vertexColors: true });
      m.onBeforeCompile = sh => {
        sh.uniforms.uGlow = U.uGlow;
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= uGlow * 1.6;');
      };
      m.customProgramCacheKey = () => 'secrets-paper';
      return m;
    }

    // ================================================================== the Shibuya River's head
    function buildRiver(d) {
      const root = new THREE.Group(); root.name = 'secret_river';
      const [hx, hy] = d.head, [ux, uy] = d.u, [vx, vy] = d.v, W2 = d.w / 2, side = d.side, bank = d.bank, water = d.water, bed = d.bed;
      const P = (s, t, z) => [hx + ux * s + vx * t, hy + uy * s + vy * t, z];
      const Uu = [ux, uy, 0], Vv = [vx, vy, 0], neg = v => v.map(q => -q);
      const geo = { wall: Geo(), tunnel: Geo(), lip: Geo(), film: Geo(), foam: Geo(), cutter: Geo() };
      const lamps = [];
      const mw = d.mouth.w / 2, mh = d.mouth.h, deep = d.mouth.deep, conc = [0.42, 0.41, 0.38], dark = [0.2, 0.2, 0.19];
      // the headwall: the channel's head wall, cast concrete with the culvert's opening in it and a chamfered frame
      // round the opening (the channel's own wall stands behind, cut away over the opening by the cutter)
      const e = 0.12; // (a few centimetres proud of the channel's own head wall)
      const hw = (t0, t1, z0, z1) => geo.wall.quad(P(e, t0, z0), P(e, t1, z0), P(e, t1, z1), P(e, t0, z1), Uu, conc, [t0 / 2, z0 / 2, t1 / 2, z0 / 2, t1 / 2, z1 / 2, t0 / 2, z1 / 2]);
      hw(-W2, -mw - 0.35, bed, bank); hw(mw + 0.35, W2, bed, bank); hw(-mw - 0.35, mw + 0.35, bed + mh + 0.35, bank);
      // the frame: a band 0.35 wide stood 6 cm proud, with its inner edge chamfered back into the opening
      geo.wall.quad(P(e + 0.06, -mw - 0.35, bed), P(e + 0.06, -mw, bed), P(e + 0.06, -mw, bed + mh), P(e + 0.06, -mw - 0.35, bed + mh + 0.35), Uu, conc.map(v => v * 1.06));
      geo.wall.quad(P(e + 0.06, mw, bed), P(e + 0.06, mw + 0.35, bed), P(e + 0.06, mw + 0.35, bed + mh + 0.35), P(e + 0.06, mw, bed + mh), Uu, conc.map(v => v * 1.06));
      geo.wall.quad(P(e + 0.06, -mw, bed + mh), P(e + 0.06, mw, bed + mh), P(e + 0.06, mw + 0.35, bed + mh + 0.35), P(e + 0.06, -mw - 0.35, bed + mh + 0.35), Uu, conc.map(v => v * 1.06));
      for (const sg of [-1, 1]) geo.wall.quad(P(e, sg * (mw + 0.35), bed), P(e + 0.06, sg * (mw + 0.35), bed), P(e + 0.06, sg * (mw + 0.35), bed + mh + 0.35), P(e, sg * (mw + 0.35), bed + mh + 0.35), [vx * sg, vy * sg, 0], conc);
      geo.wall.quad(P(e, -mw - 0.35, bed + mh + 0.35), P(e, mw + 0.35, bed + mh + 0.35), P(e + 0.06, mw + 0.35, bed + mh + 0.35), P(e + 0.06, -mw - 0.35, bed + mh + 0.35), [0, 0, 1], conc);
      // the culvert: a concrete box going back under the plaza into the dark, its haunches chamfered, in lengths with
      // their joints (cast in place in 1961 to 1964, in bays: a joint every 6 m)
      const tz0 = bed, tz1 = bed + mh, ch = 0.3;
      const ring = [[-mw, tz0], [mw, tz0], [mw, tz1 - ch], [mw - ch, tz1], [-mw + ch, tz1], [-mw, tz1 - ch]];
      for (let s0 = e; s0 > -deep; s0 -= 2) {
        const s1 = Math.max(-deep, s0 - 2), fall = smooth(clamp(-s0 / deep, 0, 1)), col = dark.map(v => v * (1 - 0.85 * fall));
        for (let k = 1; k < ring.length; k++) { // (the floor is the water's: not drawn)
          const [ta, za] = ring[k], [tb, zb] = ring[(k + 1) % ring.length];
          const nn = [-(zb - za), 0, (tb - ta)], L = Math.hypot(nn[0], nn[2]) || 1, nrm = [(vx * nn[0]) / L, (vy * nn[0]) / L, nn[2] / L];
          geo.tunnel.quad(P(s0, ta, za), P(s1, ta, za), P(s1, tb, zb), P(s0, tb, zb), nrm, col);
        }
        if (Math.round(-s0) % 6 === 0 && s0 < -0.5) geo.tunnel.box(P(s0, 0, tz1 - 0.01), [ux * 0.03, uy * 0.03, 0], [vx * (mw - ch), vy * (mw - ch), 0], [0, 0, 0.012], col.map(v => v * 0.6));
      }
      // the end of what is seen: black, far in (the box goes on under the station for hundreds of metres)
      geo.tunnel.quad(P(-deep, mw, tz0), P(-deep, -mw, tz0), P(-deep, -mw, tz1), P(-deep, mw, tz1), Uu, [0.0, 0.0, 0.0]);
      // the water going in: a sheet from the channel's water back into the culvert, falling a hand into the dark
      geo.tunnel.quad(P(0.5, -mw, water + 0.005), P(0.5, mw, water + 0.005), P(-deep, mw, water + 0.03), P(-deep, -mw, water + 0.03), [0, 0, 1], [0.02, 0.03, 0.035]);
      // the cutter: the opening in depth only, drawn after the culvert and before the city (home.js's portal)
      geo.cutter.quad(P(e + 0.07, -mw, bed), P(e + 0.07, mw, bed), P(e + 0.07, mw, tz1), P(e + 0.07, -mw, tz1), Uu, [0, 0, 0]);
      // the falling water: on the Stream's wall, a run of panels of dark stone stood out from the wall, a stainless lip
      // over them that the water comes out under, the sheet down the stone, and its foot white where it meets the river
      const tW = side * (W2 - 0.1), tF = side * (W2 - 0.16), inW = [-vx * side, -vy * side, 0], z1 = bank - 0.55, z0 = water;
      const [c0, c1] = d.cascade;
      for (let s = c0; s < c1; s += 2.0) {
        const s1 = Math.min(c1, s + 1.96);
        geo.wall.quad(P(s, tW, z0 - 0.2), P(s1, tW, z0 - 0.2), P(s1, tW, z1), P(s, tW, z1), inW, [0.16, 0.15, 0.14], [s / 2, 0, s1 / 2, 0, s1 / 2, 1, s / 2, 1]); // (the dark stone)
        geo.lip.box(P((s + s1) / 2, tW - side * 0.06, z1 + 0.04), [ux * (s1 - s) / 2, uy * (s1 - s) / 2, 0], [vx * 0.08, vy * 0.08, 0], [0, 0, 0.04], [0.62, 0.63, 0.64]);
        geo.film.quad(P(s + 0.02, tF, z0), P(s1 - 0.02, tF, z0), P(s1 - 0.02, tF, z1), P(s + 0.02, tF, z1), inW, [1, 1, 1], [s, 0, s1, 0, s1, z1 - z0, s, z1 - z0]);
        geo.foam.quad(P(s, tF - side * 0.05, water + 0.02), P(s1, tF - side * 0.05, water + 0.02), P(s1, tF - side * 0.7, water + 0.015), P(s, tF - side * 0.7, water + 0.015), [0, 0, 1], [1, 1, 1], [s, 0, s1, 0, s1, 1, s, 1]);
        // the uplight at its foot: a line of warm light along the stone, at the water's edge
        lamps.push({ p: P((s + s1) / 2, tF - side * 0.25, water + 0.15), c: LAMP.up, i: 4.0, r0: 0.45 });
      }
      // what the falling water's light gives the culvert's mouth and its roof, and the opposite wall
      for (const [k, g] of Object.entries(geo)) if (g.n && k !== 'cutter') g.light(lamps);
      const mats = {
        wall: litMat(U, { rough: 0.85 }), tunnel: tunnelMat(), lip: litMat(U, { rough: 0.25, metal: 0.8 }),
        film: filmMat(), foam: foamMat(), cutter: new THREE.MeshBasicMaterial({ colorWrite: false }),
      };
      // (the concrete's relief only: the colour is the vertices', and apply() divides it by the map's mean, which with the
      // map taken off left the concrete twice as bright)
      if (window.OEPbr) OEPbr.load().then(() => { if (!live.river) return; OEPbr.apply(mats.wall, { set: 'concrete_pavers', tile_m: [3, 3], vary: 0, normal: 0.4 }, { small: true }); mats.wall.map = null; mats.wall.color.setRGB(1, 1, 1); mats.wall.needsUpdate = true; }).catch(() => {});
      for (const [k, g] of Object.entries(geo)) {
        if (!g.n) continue;
        const m = new THREE.Mesh(g.build(), mats[k]); m.name = 'secret_river_' + k; m.matrixAutoUpdate = false; m.updateMatrix();
        if (k === 'tunnel') m.renderOrder = -3;
        if (k === 'cutter') m.renderOrder = -2;
        if (k === 'film' || k === 'foam') m.renderOrder = 2;
        root.add(m);
      }
      root.userData.mats = Object.values(mats);
      return root;
    }
    // the culvert's roof: its own light, and the light of the water at its mouth moving on it (caustics: the sum of a few
    // moving waves, sharpened, strongest near the mouth where the falling water's light comes in over the river)
    function tunnelMat() {
      const m = litMat(U, { rough: 0.9 });
      const own = m.onBeforeCompile;
      m.onBeforeCompile = sh => {
        own(sh); sh.uniforms.uT = U.uT; sh.uniforms.uMouth = { value: new THREE.Vector4(...live._river.head, ...live._river.u) }; sh.uniforms.uWater = { value: live._river.water };
        sh.fragmentShader = sh.fragmentShader.replace('uniform float uLamp;', 'uniform float uLamp; uniform float uT; uniform vec4 uMouth; uniform float uWater;')
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { // (the sky and the sun do not reach under the plaza: the city's light falls away into the box, its own does not)
    float sIn = dot(vec2(vSW.x, -vSW.z) - uMouth.xy, uMouth.zw), occ = 0.3 * clamp(exp(sIn * 0.55), 0.0, 1.0);
    reflectedLight.directDiffuse *= occ; reflectedLight.indirectDiffuse *= occ; reflectedLight.directSpecular *= occ; reflectedLight.indirectSpecular *= occ;
  }`)
          .replace('totalEmissiveRadiance += diffuseColor.rgb * lampL;', `{
    vec2 p = vec2(vSW.x, -vSW.z), m = uMouth.xy, u = uMouth.zw;
    float s = dot(p - m, u), up = clamp((vSW.y - uWater) / 3.0, 0.0, 1.0);
    vec2 q = p * 1.7;
    float w = sin(q.x * 2.1 + uT * 1.3) + sin(q.y * 2.6 - uT * 1.1) + sin((q.x + q.y) * 1.7 + uT * 0.9) + sin((q.x - q.y) * 3.1 - uT * 1.7);
    float c = pow(max(0.0, 1.0 - abs(w) * 0.5), 5.0);
    float reach = exp(s * 0.45) * smoothstep(0.0, 1.0, up);
    lampL += vec3(0.95, 0.85, 0.65) * c * reach * 1.6 * uLamp + vec3(0.35, 0.42, 0.5) * c * reach * 0.25 * (1.0 - uLamp);
  }
  totalEmissiveRadiance += diffuseColor.rgb * lampL;`);
      };
      m.customProgramCacheKey = () => 'secrets-tunnel';
      return m;
    }
    // the sheet of water down the stone: thin, mostly the stone seen through it, its streaks running down fast and the
    // light from below catching them after dark
    function filmMat() {
      const m = new THREE.ShaderMaterial({
        uniforms: { uT: U.uT, uLamp: U.uLamp, uDay: U.uNightW },
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uT; uniform float uLamp; uniform float uDay; varying vec2 vUv;
          float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
          float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
          void main() {
            float y = vUv.y, x = vUv.x;
            float streak = n(vec2(x * 22.0, y * 1.2 + uT * 2.6)) * 0.6 + n(vec2(x * 61.0, y * 3.0 + uT * 3.4)) * 0.4;
            streak = smoothstep(0.45, 0.95, streak);
            float top = smoothstep(4.6, 4.2, y), foot = smoothstep(0.0, 0.5, y);
            float lit = mix(0.12 * uDay, 1.0, uLamp) * (0.35 + 0.65 * exp(-y * 0.55));
            vec3 c = mix(vec3(0.55, 0.62, 0.66) * uDay * 0.6, vec3(1.0, 0.82, 0.6), uLamp) * lit;
            float a = (0.2 + 0.65 * streak) * top * foot;
            gl_FragColor = vec4(c * (0.7 + 1.8 * streak), a);
            #include <tonemapping_fragment>
            #include <${THREE.REVISION >= 154 ? 'colorspace_fragment' : 'encodings_fragment'}>
          }`,
      });
      return m;
    }
    // the white water at the foot of the fall: a band of churning foam over the river, thinning out from the wall
    function foamMat() {
      return new THREE.ShaderMaterial({
        uniforms: { uT: U.uT, uLamp: U.uLamp, uDay: U.uNightW },
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uT; uniform float uLamp; uniform float uDay; varying vec2 vUv;
          float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5); }
          float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
          void main() {
            float k = n(vec2(vUv.x * 9.0 + uT * 0.4, vUv.y * 7.0 - uT * 1.5)) * 0.6 + n(vec2(vUv.x * 23.0 - uT * 0.7, vUv.y * 17.0 - uT * 2.3)) * 0.4;
            float a = smoothstep(0.35, 0.8, k) * (1.0 - smoothstep(0.1, 1.0, vUv.y)) * 0.75;
            vec3 c = mix(vec3(0.8, 0.84, 0.86) * max(uDay, 0.05), vec3(1.0, 0.86, 0.66), uLamp);
            gl_FragColor = vec4(c, a);
            #include <tonemapping_fragment>
            #include <${THREE.REVISION >= 154 ? 'colorspace_fragment' : 'encodings_fragment'}>
          }`,
      });
    }

    // ================================================================== made, let go, and where you are
    const BUILD = { nonbei: buildNonbei, river: buildRiver };
    function make(id) {
      const d = data.places[id];
      if (id === 'river') live._river = d;
      const root = BUILD[id](d);
      o.scene.add(root);
      if (o.compile) o.compile(root);
      if (root.userData.cams && nav.setCamSolids) nav.setCamSolids('secret_' + id, root.userData.cams);
      live[id] = { root, d };
    }
    function letGo(id) {
      const L = live[id]; if (!L) return;
      o.scene.remove(L.root);
      if (nav.setCamSolids) nav.setCamSolids('secret_' + id, null);
      L.root.traverse(q => { if (q.isMesh) q.geometry.dispose(); });
      for (const m of L.root.userData.mats || []) m.dispose();
      for (const t2 of L.root.userData.tex || []) t2.dispose();
      delete live[id];
    }
    // where you stand: in a lane of Nonbei (within its width of its line, between its ends), or at the river's head
    // (on the walk along the Stream's wall, or over the mouth at the plaza's edge)
    const segDist = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], k = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - a[0] - k * dx, y - a[1] - k * dy); };
    function where(x, y) {
      if (!data) return null;
      const n = data.places.nonbei;
      for (const L of n.lanes) for (let k = 0; k < L.line.length - 1; k++) if (segDist(x, y, L.line[k], L.line[k + 1]) < L.w / 2 + 0.6) return { id: 'nonbei', lane: L.id }; // (the lane's line is OpenStreetMap's, not always its middle)
      const r = data.places.river, s = (x - r.head[0]) * r.u[0] + (y - r.head[1]) * r.u[1], tt = (x - r.head[0]) * r.v[0] + (y - r.head[1]) * r.v[1];
      if (s > -4 && s < r.cascade[1] + 4 && tt * r.side > r.w / 2 - 0.5 && tt * r.side < r.w / 2 + 5.5) return { id: 'river' };
      if (s > -5 && s < 1.5 && Math.abs(tt) < r.w / 2 + 1) return { id: 'river' };
      return null;
    }

    let glassT = 4;
    function update(dt) {
      if (!o.isWalk()) { for (const id of Object.keys(live)) if (id[0] !== '_') letGo(id); inside = null; return; }
      if (!data) { if (!pending && !failed) fetchData(); return; }
      t += dt; U.uT.value = t;
      const px = player.x, py = player.y;
      for (const id of Object.keys(BUILD)) {
        const d = data.places[id], dist = Math.hypot(px - d.at[0], py - d.at[1]);
        if (!live[id] && dist < d.load_m) make(id);
        else if (live[id] && dist > d.load_m * 1.5) letGo(id);
      }
      // the evening: the lamps come up as the light goes (bars open from five; the lanterns lit by dusk)
      const day = o.daylight ? o.daylight() : 0;
      U.uLamp.value = smooth((0.75 - day) / 0.55) * EXPOSE;
      U.uGlow.value = 0.08 + 0.92 * smooth((0.8 - day) / 0.6);
      U.uNightW.value = 0.15 + 0.85 * day;
      // the train's light along Nonbei's west lane: up to three spans of lit cars within 30 m of the lanes
      const n = live.nonbei;
      if (n) {
        const tr = o.trains, lv = (tr && tr.live) || [];
        let k = 0;
        const cx = data.places.nonbei.at[0], cy = data.places.nonbei.at[1];
        for (const q of lv) {
          if (k >= 3) break;
          const pts = q.pts, pn = q.pn || 0;
          if (!pts || pn < 2 || q.near > 120) continue;
          const a = pts[0], b = pts[pn - 1];
          if (segDist(cx, cy, [a.x, a.y], [b.x, b.y]) > 30) continue;
          U.uTrA.value[k].set(a.x, a.y, b.x, b.y); U.uTrZ.value.x = (a.z || 0) - 0.6; // (pts: a car's middle over the rail, 1.5 m up; its parapet a little under the windows)
          U.uTrB.value[k].set(clamp((q.v || 0) > 0.2 ? 1 : 0.6, 0, 1) * (0.35 + 0.65 * smooth((0.85 - day) / 0.6)), (q.s && q.s.S ? 0 : 0) + (q.d || 0), 0, 0);
          k++;
        }
        for (; k < 3; k++) U.uTrB.value[k].x = 0;
        // the noren stirred by the lane's air (a small sway at its foot)
        const near = where(px, py);
        if (near && near.id === 'nonbei' && n.root.userData.ajar && A && A.glass) {
          const aj = n.root.userData.ajar.at, dd = Math.hypot(px - aj[0], py - aj[1]);
          if (dd < 7 && (glassT -= dt) <= 0) { glassT = 3 + Math.random() * 6; A.glass(Math.max(0, 1 - dd / 7) * 0.9); }
        }
      }
      // where you are, and what you hear there
      const w = player.mode === 'foot' ? where(px, py) : null;
      if (w && !(inside && inside.id === w.id)) entered(w);
      // the lens brought in to the shoulder in a lane two metres wide (as home.js does in the flat's corridor): held out
      // at the street's distance it rode up over the eaves to stay clear of the fronts, and looked down on the lane
      const narrow = !!(w && w.lane === 'east'), was = !!(inside && inside.lane === 'east'), C = o.cam, F = o.FOOT;
      if (C && F && narrow !== was) C.distTo = narrow ? 2.4 : F.dist;
      inside = w;
      if (A && A.fall) {
        const r = data.places.river;
        if (live.river) {
          const s = clamp((px - r.head[0]) * r.u[0] + (py - r.head[1]) * r.u[1], r.cascade[0], r.cascade[1]);
          const fx = r.head[0] + r.u[0] * s + r.v[0] * r.side * r.w / 2, fy = r.head[1] + r.u[1] * s + r.v[1] * r.side * r.w / 2;
          const dd = Math.hypot(px - fx, py - fy, (player.z || 0) - r.water), lvl = clamp(1.6 / Math.max(1.5, dd), 0, 1) * clamp((50 - dd) / 30, 0, 1);
          const cam = o.cam && o.cam.yaw != null ? o.cam.yaw : player.h, ang = Math.atan2(fx - px, fy - py) - cam;
          A.fall(lvl, Math.sin(ang), clamp(1.4 - dd / 8, 0, 1));
        } else A.fall(0);
      }
    }
    const here = () => (data && o.isWalk() && player.mode === 'foot' ? where(player.x, player.y) : null);
    // the first time you stand in a place: its page in the notebook, when the notebook is on the page
    function entered(w) {
      if (found[w.id]) return;
      found[w.id] = Date.now(); saveFound();
      const F = o.finds;
      if (F && F.note) F.note('place_' + w.id);
    }
    return {
      update,
      get data() { return data; },
      // (where you stand, read when asked: update runs with the page's drawn frames, and the sound and the camera, which ask
      // on every step of the world, heard and framed the street's for the steps between them)
      get sound() { const w = here(); return w ? { verb: w.id === 'nonbei' ? 'lane' : 'culvert', mix: w.id === 'nonbei' ? 'lane' : 'river' } : null; },
      get inside() { return here(); },
      get narrow() { const w = here(); return !!(w && w.lane === 'east'); }, // (a lane two metres wide: the camera takes nothing in it for thin, game.js camHome)
      live: () => Object.keys(live).filter(k => k[0] !== '_'),
      root: id => (live[id] ? live[id].root : null),
      where, U, found: () => Object.assign({}, found),
      forget() { found = {}; saveFound(); },
    };
  }
  return { create };
})();
