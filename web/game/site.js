// The works yard by the station, on the walk (docs/LOOSE.md "The works yard"). Shibuya is rebuilding its station into
// the 2030s, and the east exit's plaza is a works site while it is done: a compound in the plain white steel panels of a
// Tokyo site (仮囲い) carrying the works' own picture on its street faces, a frame scaffold up the station's wall with its
// mesh sheet, a tower crane that works by the clock (from eight until six on a working day it lifts from the yard to the
// deck and back; out of hours it is left free to turn with the wind, as a tower crane is), and the yard's stacked
// materials outside its gate, which are loose things (loose.js: `things`, given its list).
// After dark the crane's red lights burn steady at the jib's ends and its peak, the hoarding's battens light its
// picture, and the yard is quiet.
//
// Nothing here knows the walk: game.js asks tick(dt, on, camera) each frame. Built the first time you are within BUILD
// of it, drawn within SHOW, never in a story episode.
//
//   create({ THREE, world, data (loose.json `site`), floor(x, y, z) -> z | null, clock() -> the minute of the day,
//            night() -> 0..1, streetLit })   ->  { tick, things, state }
'use strict';
window.OESite = (function () {
  const BUILD = 420, SHOW = 900; // m
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => t * t * (3 - 2 * t);
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));

  // the works' picture on the hoarding: the project's own (an invented developer's), not a brand. A blue hour over the
  // station as it will be, a line drawing of its towers, the plaza with people in it, and the works' words
  function art(THREE, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), JP = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif';
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1b2a4a'); sky.addColorStop(0.55, '#3d5c8c'); sky.addColorStop(0.82, '#c98f73'); sky.addColorStop(1, '#e9c39a');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // the towers to come: pale line drawings over the horizon, each a different height and cut
    g.strokeStyle = 'rgba(244,240,232,0.85)'; g.lineWidth = 3;
    const base = h * 0.78, towers = [[0.08, 0.32, 0.07], [0.19, 0.55, 0.06], [0.31, 0.22, 0.09], [0.55, 0.62, 0.08], [0.67, 0.4, 0.06], [0.79, 0.28, 0.1], [0.9, 0.48, 0.05]];
    for (const [x, t, wd] of towers) {
      const X = x * w, T = base - t * h, W2 = wd * w / 2;
      g.beginPath(); g.moveTo(X - W2, base); g.lineTo(X - W2, T + 18); g.lineTo(X - W2 + 18, T); g.lineTo(X + W2, T); g.lineTo(X + W2, base); g.stroke();
      g.save(); g.globalAlpha = 0.35; for (let y = T + 26; y < base - 6; y += 16) { g.beginPath(); g.moveTo(X - W2 + 6, y); g.lineTo(X + W2 - 6, y); g.stroke(); } g.restore();
    }
    // the deck and the plaza, and people on it: small figures, walking and standing, in silhouette
    g.fillStyle = 'rgba(24,30,44,0.85)'; g.fillRect(0, base, w, h - base);
    g.fillStyle = 'rgba(244,240,232,0.9)'; g.fillRect(0, base - 3, w, 3);
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * w, hh = 22 + rnd() * 12, y = base + 12 + rnd() * (h - base - hh - 14);
      g.fillStyle = `rgba(240,232,220,${0.5 + rnd() * 0.4})`;
      g.beginPath(); g.arc(x, y + 4, 4, 0, 6.283); g.fill(); g.fillRect(x - 4, y + 9, 8, hh - 10);
    }
    // the words: the works' line in the page's language's script beside the Japanese, and the works' name and dates
    g.fillStyle = '#f7f2e8'; g.textAlign = 'left';
    g.font = `800 ${Math.round(h * 0.13)}px ${JP}`; g.fillText('ここから、つぎの渋谷。', w * 0.035, h * 0.2);
    g.font = `600 ${Math.round(h * 0.05)}px ${JP}`; g.fillStyle = 'rgba(247,242,232,0.85)'; g.fillText('SHIBUYA STATION BLOCK  —  2031', w * 0.037, h * 0.29);
    g.textAlign = 'right'; g.font = `500 ${Math.round(h * 0.034)}px ${JP}`; g.fillStyle = 'rgba(247,242,232,0.8)';
    g.fillText('渋谷駅街区 東口広場整備工事　工期 2025年5月〜2031年度（予定）', w * 0.97, h * 0.955);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; // (a long run repeats it, as a site's printed panels do)
    return t;
  }

  function create({ THREE, world, data, floor, clock, night, streetLit }) {
    const st = { built: false, slew: 0, trolley: 0, hook: 0, phase: '', lights: 0, ms: 0 };
    const root = new THREE.Group(); root.name = 'site'; root.visible = false; world.add(root);
    const col = new THREE.Color(), lin = hex => col.set(hex).convertSRGBToLinear().clone();
    const lit = (m, key) => { if (streetLit) { m.onBeforeCompile = sh => streetLit(sh); m.customProgramCacheKey = () => key; } return m; };
    const things = (data.things || []).map((t, i) => Object.assign({ id: t.id || `site${i}` }, t));
    let jib = null, trolley = null, hook = null, line = null, load = null, artMat = null, lights = [], battens = [];
    const C = data.crane;
    let slew = C ? C.deg0 * Math.PI / 180 : 0, trol = C ? C.jib * 0.5 : 0, drop = 6, job = { t: 0, k: 0 };

    // a merged buffer of boxes in vertex colours: put(w, h, d, hex, matrix)
    function batch() {
      const P = [];
      return {
        box(w, h, d, hex, m) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.applyMatrix4(m); const c = lin(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); P.push(g); },
        // a member from a to b (three.js points), w by w
        bar(a, b, w, hex) { const L = a.distanceTo(b); if (L < 1e-4) return; const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); this.box(w, L, w, hex, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))); },
        mesh(mat) { if (!P.length) return null; const g = THREE.BufferGeometryUtils.mergeGeometries(P); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m; },
      };
    }
    const V = (x, y, z) => new THREE.Vector3(x, z, -y); // (the map's x, y, z to three.js's)
    const at = (x, y, h, ox = 0, oy = 0) => [x + Math.cos(h) * ox - Math.sin(h) * oy, y + Math.sin(h) * ox + Math.cos(h) * oy];

    function build(zh) {
      const t0 = performance.now();
      const paint = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }), 'site-paint');
      const steel = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 }), 'site-steel');
      const gz = (x, y) => { const f = floor(x, y, zh + 2); return f == null ? zh : f; };

      // ---- the hoarding: 0.5 m panels 3 m high on posts, the picture printed on its street face, green and white end posts
      const H = data.hoarding || [], hb = batch(), artParts = [];
      artMat = lit(new THREE.MeshStandardMaterial({ map: art(THREE, 2048, 512), roughness: 0.7, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0 }), 'site-art');
      artMat.emissiveMap = artMat.map;
      for (const run of H) {
        const [x0, y0, x1, y1] = run.line, L = Math.hypot(x1 - x0, y1 - y0), h = Math.atan2(y1 - y0, x1 - x0), n = Math.max(1, Math.round(L / 0.5));
        const nx = -Math.sin(h) * (run.side || 1), ny = Math.cos(h) * (run.side || 1); // (the street side: the picture's)
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n, x = lerp(x0, x1, u), y = lerp(y0, y1, u), z = gz(x, y), m = new THREE.Matrix4().compose(V(x, y, z + 1.5), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h), new THREE.Vector3(1, 1, 1));
          hb.box(L / n - 0.006, 3.0, 0.03, '#eceeec', m);
          if (i % 4 === 0) hb.box(0.06, 3.05, 0.06, '#8b9095', new THREE.Matrix4().compose(V(x - Math.cos(h) * L / n / 2 - nx * 0.05, y - Math.sin(h) * L / n / 2 - ny * 0.05, z + 1.52), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)));
        }
        for (const [ex, ey] of [[x0, y0], [x1, y1]]) { const z = gz(ex, ey); for (let k = 0; k < 6; k++) hb.box(0.12, 0.5, 0.12, k % 2 ? '#f4f4f2' : '#1f8a4c', new THREE.Matrix4().makeTranslation(...V(ex, ey, z + 0.25 + k * 0.5).toArray())); }
        // the picture: one sheet along the run's street face, a little proud of the panels
        if (run.art) {
          const zm = gz((x0 + x1) / 2, (y0 + y1) / 2), g = new THREE.PlaneGeometry(L - 0.12, 2.86); // (printed the panels' full height, as a site's sheet is)
          const mid = V((x0 + x1) / 2 + nx * 0.025, (y0 + y1) / 2 + ny * 0.025, zm + 1.5);
          const yaw = Math.atan2(nx, -ny); // (the plane's +z to the street side)
          g.applyMatrix4(new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1)));
          const uv = g.attributes.uv, span = run.art.map(u => u * 2.4 / 2.86); // (which part of the picture: [u0, u1], its 4:1 kept at the sheet's height)
          for (let i = 0; i < uv.count; i++) uv.setX(i, lerp(span[0], span[1], uv.getX(i)));
          artParts.push(g);
          // and its battens: an LED bar on an arm over the picture every 4 m, lit after dark
          for (let d = 2; d < L - 1; d += 4) { const [bx, by] = [x0 + Math.cos(h) * d + nx * 0.45, y0 + Math.sin(h) * d + ny * 0.45]; hb.box(0.8, 0.05, 0.08, '#cfd3d6', new THREE.Matrix4().makeTranslation(...V(bx, by, zm + 3.15).toArray())); battens.push(V(bx, by, zm + 3.1)); }
        }
      }
      const hm = hb.mesh(paint); if (hm) root.add(hm);
      if (artParts.length) { const g = THREE.BufferGeometryUtils.mergeGeometries(artParts); const m = new THREE.Mesh(g, artMat); m.receiveShadow = true; root.add(m); }

      // ---- the new pier's concrete core, cast to its third lift: board-marked concrete, starter bars standing out of its top
      const K = data.core;
      if (K) {
        const kb = batch(), [kx, ky] = K.at, kz = gz(kx, ky);
        for (let k = 0; k < Math.round(K.h / 0.9); k++) kb.box(K.w - (k % 2) * 0.01, 0.9, K.d - (k % 2) * 0.01, k % 2 ? '#a6a5a0' : '#aeada7', new THREE.Matrix4().makeTranslation(...V(kx, ky, kz + 0.45 + k * 0.9).toArray()));
        for (let i = 0; i < 12; i++) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const u = (i / 11 - 0.5) * (K.w - 0.4); const [bx, by] = i % 2 ? [kx + u, ky + sy * (K.d / 2 - 0.15)] : [kx + sx * (K.w / 2 - 0.15), ky + u];
          kb.bar(V(bx, by, kz + K.h - 0.1), V(bx, by, kz + K.h + 1.3), 0.025, '#6d4c35');
        }
        const km = kb.mesh(paint); if (km) root.add(km);
      }
      // ---- the scaffold: a frame scaffold (枠組足場) of standards, ledgers, braces and steel planks, a mesh sheet outside
      const S = data.scaffold;
      if (S) {
        const sb = batch(), [sx, sy] = S.at, h = S.h * Math.PI / 180, bays = S.bays || 4, lifts = S.lifts || 6, BW = 1.83, LH = 1.7, D = 0.9;
        const z0 = gz(sx, sy);
        for (let i = 0; i <= bays; i++) for (const o of [0, D]) {
          const [x, y] = at(sx, sy, h, i * BW, o);
          sb.bar(V(x, y, z0), V(x, y, z0 + lifts * LH + 1), 0.0486, '#a9b0b6');
          sb.box(0.14, 0.02, 0.14, '#6b7076', new THREE.Matrix4().makeTranslation(...V(x, y, z0 + 0.01).toArray()));
        }
        for (let k = 1; k <= lifts; k++) {
          const z = z0 + k * LH;
          for (let i = 0; i < bays; i++) {
            const [ax, ay] = at(sx, sy, h, i * BW, 0), [bx, by] = at(sx, sy, h, (i + 1) * BW, 0), [cx, cy] = at(sx, sy, h, i * BW, D), [dx, dy] = at(sx, sy, h, (i + 1) * BW, D);
            sb.bar(V(ax, ay, z), V(bx, by, z), 0.0486, '#a9b0b6'); sb.bar(V(cx, cy, z), V(dx, dy, z), 0.0486, '#a9b0b6');
            sb.bar(V(cx, cy, z - LH), V(dx, dy, z), 0.034, '#c9a227'); // (the braces on the outer face)
            sb.bar(V(dx, dy, z - LH), V(cx, cy, z), 0.034, '#c9a227');
            const [mx, my] = at(sx, sy, h, (i + 0.5) * BW, D / 2);
            sb.box(BW - 0.04, 0.04, D - 0.1, '#7f868c', new THREE.Matrix4().compose(V(mx, my, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h), new THREE.Vector3(1, 1, 1)));
            sb.bar(V(cx, cy, z + 0.9), V(dx, dy, z + 0.9), 0.034, '#a9b0b6'); // (the handrail)
          }
          for (let i = 0; i <= bays; i++) { const [ax, ay] = at(sx, sy, h, i * BW, 0), [cx, cy] = at(sx, sy, h, i * BW, D); sb.bar(V(ax, ay, z), V(cx, cy, z), 0.0486, '#a9b0b6'); }
        }
        const s1 = sb.mesh(steel); if (s1) root.add(s1);
        // the mesh sheet over its top lifts (a works' grey, see-through)
        const shL = bays * BW, shH = (lifts - 2) * LH, [mx, my] = at(sx, sy, h, shL / 2, D + 0.06);
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(shL, shH), lit(new THREE.MeshStandardMaterial({ color: lin('#8e969b'), roughness: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), 'site-sheet'));
        sheet.position.copy(V(mx, my, z0 + 2 * LH + shH / 2 + 0.5)); sheet.rotation.y = h; root.add(sheet);
      }

      // ---- the tower crane: a lattice mast, the slewing jib and counter-jib with the cab and counterweight, the trolley,
      // the hook on its falls and a load on it while it works; red lights at the jib's ends and its peak
      if (C) {
        const cb = batch(), [cx, cy] = C.at, z0 = gz(cx, cy), top = z0 + C.mast, a = 0.8, sec = 2.0;
        for (const [ox, oy] of [[-a, -a], [a, -a], [a, a], [-a, a]]) cb.bar(V(cx + ox, cy + oy, z0 - 0.5), V(cx + ox, cy + oy, top), 0.14, '#eef0ee');
        for (let z = z0; z < top - 0.1; z += sec) {
          const P = [[-a, -a], [a, -a], [a, a], [-a, a]];
          for (let k = 0; k < 4; k++) { const [px, py] = P[k], [qx, qy] = P[(k + 1) % 4]; cb.bar(V(cx + px, cy + py, z), V(cx + qx, cy + qy, z + sec), 0.06, '#eef0ee'); cb.bar(V(cx + px, cy + py, z), V(cx + qx, cy + qy, z), 0.06, '#eef0ee'); }
        }
        cb.box(3.4, 0.6, 3.4, '#9aa1a6', new THREE.Matrix4().makeTranslation(...V(cx, cy, z0 + 0.3).toArray())); // (its foundation's top)
        const mast = cb.mesh(paint); if (mast) root.add(mast);
        // the jib, built along +x from the slewing centre and turned about it
        jib = new THREE.Group(); jib.position.copy(V(cx, cy, top)); root.add(jib);
        const jb = batch(), J = C.jib, K = C.counter, jh = 1.6;
        jb.box(2.4, 1.4, 2.4, '#eef0ee', new THREE.Matrix4().makeTranslation(0, 0.7, 0)); // (the slewing ring and turntable)
        for (const [o, len, hex] of [[1, J, '#eef0ee'], [-1, K, '#eef0ee']]) {
          const P = (u, w, v) => new THREE.Vector3(o * u, 1.4 + v, w);
          jb.bar(P(0, -0.6, 0), P(len, -0.6, 0), 0.12, hex); jb.bar(P(0, 0.6, 0), P(len, 0.6, 0), 0.12, hex); jb.bar(P(0, 0, jh), P(len, 0, jh * (o > 0 ? 0.4 : 1)), 0.12, hex);
          for (let u = 0; u < len - 0.1; u += 2) { jb.bar(P(u, -0.6, 0), P(u + 2, 0.6, 0), 0.05, hex); jb.bar(P(u, 0.6, 0), P(u + 2, 0, jh * (o > 0 ? lerp(1, 0.4, (u + 2) / len) : 1)), 0.05, hex); jb.bar(P(u, -0.6, 0), P(u + 2, 0, jh * (o > 0 ? lerp(1, 0.4, (u + 2) / len) : 1)), 0.05, hex); }
          if (o > 0) for (let u = J - 3; u < J; u += 1) jb.box(1, 0.3, 1.3, Math.round(u) % 2 ? '#c62f2a' : '#f2f2f0', new THREE.Matrix4().makeTranslation(u + 0.5, 1.4, 0)); // (the tip banded red and white)
        }
        jb.bar(new THREE.Vector3(0, 1.4, 0), new THREE.Vector3(0, 9, 0), 0.5, '#eef0ee'); // (the tower top over the ring)
        jb.bar(new THREE.Vector3(0, 9, 0), new THREE.Vector3(J * 0.72, 1.4 + jh * 0.6, 0), 0.05, '#6e7377'); jb.bar(new THREE.Vector3(0, 9, 0), new THREE.Vector3(-K + 1, 1.4 + jh, 0), 0.05, '#6e7377');
        jb.box(4, 2.6, 2.6, '#a3a7a9', new THREE.Matrix4().makeTranslation(-K + 2.4, 1.0, 0)); // (the counterweight's blocks)
        jb.box(2.2, 2.2, 1.6, '#f2f2f0', new THREE.Matrix4().makeTranslation(2.0, -0.6, 1.5)); // (the cab, on the jib's side)
        jb.box(1.9, 1.0, 0.04, '#24303a', new THREE.Matrix4().makeTranslation(2.1, -0.4, 2.31));
        const jm = jb.mesh(paint); if (jm) jib.add(jm);
        trolley = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 1.5), paint); trolley.castShadow = true; jib.add(trolley);
        const tc = trolley.geometry.attributes.position.count, ta = new Float32Array(tc * 3).fill(lin('#d7dadc').r); trolley.geometry.setAttribute('color', new THREE.BufferAttribute(ta, 3));
        line = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 5), steel); jib.add(line);
        line.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(line.geometry.attributes.position.count * 3).fill(0.15), 3));
        hook = new THREE.Group(); jib.add(hook);
        const hb2 = batch();
        hb2.box(0.7, 0.9, 0.35, '#e8b400', new THREE.Matrix4().makeTranslation(0, 0.45, 0)); hb2.box(0.12, 0.35, 0.12, '#3b3f43', new THREE.Matrix4().makeTranslation(0, -0.1, 0));
        const hm2 = hb2.mesh(paint); if (hm2) hook.add(hm2);
        // the load: a bundle of scaffold pipes in two slings
        const lb = batch();
        for (let k = 0; k < 8; k++) lb.bar(new THREE.Vector3(-2.5, -3.4 + (k >> 2) * 0.06, -0.12 + (k % 4) * 0.08), new THREE.Vector3(2.5, -3.4 + (k >> 2) * 0.06, -0.12 + (k % 4) * 0.08), 0.0486, '#8f9397');
        for (const x of [-1.6, 1.6]) { lb.bar(new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(x, -3.3, 0), 0.02, '#2b2f33'); }
        load = lb.mesh(steel); if (load) hook.add(load);
        // the red lights: steady, at the jib's tip, the counter-jib's end and the tower top (航空障害灯 of the low kind)
        const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
        for (const p of [new THREE.Vector3(J, 2.0, 0), new THREE.Vector3(-K, 2.8, 0), new THREE.Vector3(0, 9.4, 0)]) {
          const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff2a1a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
          s.position.copy(p); s.scale.set(5, 5, 1); jib.add(s); lights.push(s); // (seen from the crossing, a hundred metres off: a steady point with a soft halo)
          const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3a0a08 })); lamp.position.copy(p); jib.add(lamp); s.lamp = lamp;
        }
      }
      // the hoarding's battens' light on the picture after dark: one glow each, a warm white
      if (battens.length) {
        const bm = new THREE.SpriteMaterial({ color: 0xfff1d6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, map: lights[0] ? lights[0].material.map : null });
        for (const p of battens) { const s = new THREE.Sprite(bm); s.position.copy(p); s.scale.set(1.6, 0.5, 1); root.add(s); }
        battens.mat = bm;
      }
      st.built = true; st.ms = +(performance.now() - t0).toFixed(1);
    }

    // the crane's day: from 8:00 to 18:00 it works lifts from the yard to the deck (a pick, a swing, a set-down and back,
    // three or four minutes each); out of hours it turns free with the wind and its hook is drawn up under the jib
    const PICK = C ? Math.atan2(C.pick[1] - C.at[1], C.pick[0] - C.at[0]) : 0, SET = C ? Math.atan2(C.set[1] - C.at[1], C.set[0] - C.at[0]) : 0;
    const RP = C ? Math.hypot(C.pick[0] - C.at[0], C.pick[1] - C.at[1]) : 0, RS = C ? Math.hypot(C.set[0] - C.at[0], C.set[1] - C.at[1]) : 0;
    function craneTick(dt) {
      const min = clock(), works = min >= 8 * 60 && min < 18 * 60;
      let wantSlew = slew, wantTrol = trol, wantDrop = 3, carry = false;
      if (works) {
        // one lift: 0 hook down at the yard (25 s), 1 slung and up (20), 2 swing and trolley out (60), 3 down onto the deck
        // (25), 4 unslung and up (20), 5 back (60), 6 a pause (20)
        const D = [25, 20, 60, 25, 20, 60, 20];
        job.t += dt; while (job.t > D[job.k]) { job.t -= D[job.k]; job.k = (job.k + 1) % D.length; }
        const k = job.k, e = ease(clamp(job.t / D[k], 0, 1)), zp = C.pickDrop, zs = C.setDrop;
        if (k === 0) { wantSlew = PICK; wantTrol = RP; wantDrop = lerp(4, zp, e); carry = false; }
        if (k === 1) { wantSlew = PICK; wantTrol = RP; wantDrop = lerp(zp, 8, e); carry = true; }
        if (k === 2) { wantSlew = PICK + ang(SET - PICK) * e; wantTrol = lerp(RP, RS, e); wantDrop = 8; carry = true; }
        if (k === 3) { wantSlew = SET; wantTrol = RS; wantDrop = lerp(8, zs, e); carry = true; }
        if (k === 4) { wantSlew = SET; wantTrol = RS; wantDrop = lerp(zs, 4, e); carry = false; }
        if (k === 5) { wantSlew = SET + ang(PICK - SET) * e; wantTrol = lerp(RS, RP, e); wantDrop = 4; }
        if (k === 6) { wantSlew = PICK; wantTrol = RP; wantDrop = 4; }
        st.phase = ['down', 'up', 'swing', 'set', 'up', 'back', 'wait'][k];
      } else {
        // left free: the jib weathervanes slowly into the wind's lee
        const S = window.OEWeather && OEWeather.S, wd = S && S.wind ? Math.atan2(-S.wind.z, S.wind.x) : slew; // (where it blows to, in the map's frame)
        wantSlew = slew + ang(wd - slew) * Math.min(1, dt * 0.02); wantTrol = 4; wantDrop = 2.5; st.phase = 'free';
      }
      // the machine's own pace: no faster than a slew of 0.6 rpm, a trolley of 0.8 m/s, a hook of 0.6 m/s
      slew += clamp(ang(wantSlew - slew), -0.063 * dt, 0.063 * dt); trol += clamp(wantTrol - trol, -0.8 * dt, 0.8 * dt); drop += clamp(wantDrop - drop, -0.6 * dt, 0.6 * dt);
      jib.rotation.y = slew; trolley.position.set(trol, 0.95, 0);
      const fall = drop + 1.0;
      line.scale.y = fall; line.position.set(trol, 0.7 - fall / 2, 0); hook.position.set(trol, 0.7 - fall - 0.9, 0);
      if (load) load.visible = carry;
      st.slew = +(slew * 180 / Math.PI).toFixed(1); st.trolley = +trol.toFixed(1); st.hook = +drop.toFixed(1); st.carry = carry;
    }

    let hidden = true;
    function tick(dt, on, camera) {
      if (!on || !data) { if (!hidden) { root.visible = false; hidden = true; } return; }
      const cx = camera.position.x, cy = -camera.position.z, d = Math.hypot(cx - (data.at || C.at)[0], cy - (data.at || C.at)[1]);
      if (!st.built) { if (d > BUILD) return; build(camera.position.y - 1.6); }
      const show = d < SHOW;
      if (root.visible !== show) root.visible = show;
      hidden = !show;
      if (!show) return;
      if (C) craneTick(Math.min(dt, 0.25));
      // after dark: the crane's lights, the picture's battens
      const n = clamp(night ? night() : 0, 0, 1);
      st.lights = +n.toFixed(2);
      for (const s of lights) { s.material.opacity = 0.95 * n; s.lamp.material.color.setRGB(lerp(0.23, 1, n), lerp(0.04, 0.18, n), lerp(0.03, 0.1, n)); }
      if (artMat) artMat.emissiveIntensity = 0.32 * n;
      if (battens.mat) battens.mat.opacity = 0.5 * n;
    }
    // what stands solid for walkers and the camera: the hoarding every 0.4 m but its gate, the core's edges, the mast
    function solids() {
      const out = [];
      for (const run of data.hoarding || []) { const [x0, y0, x1, y1] = run.line, L = Math.hypot(x1 - x0, y1 - y0); for (let d = 0; d <= L; d += 0.4) out.push([lerp(x0, x1, d / L), lerp(y0, y1, d / L), 0.12, 'wall']); }
      if (data.core) { const [kx, ky] = data.core.at, w = data.core.w / 2, dd = data.core.d / 2; for (let u = -w; u <= w; u += 0.5) { out.push([kx + u, ky - dd, 0.2, 'wall'], [kx + u, ky + dd, 0.2, 'wall']); } for (let v = -dd; v <= dd; v += 0.5) { out.push([kx - w, ky + v, 0.2, 'wall'], [kx + w, ky + v, 0.2, 'wall']); } }
      if (data.scaffold) { const S = data.scaffold, h = S.h * Math.PI / 180; for (let i = 0; i <= (S.bays || 4); i++) for (const o of [0, 0.9]) out.push([...at(S.at[0], S.at[1], h, i * 1.83, o), 0.06, 'column']); }
      if (C) out.push([C.at[0], C.at[1], 1.2, 'column']);
      return out;
    }
    return { tick, things, state: st, root, solids };
  }
  return { create };
})();
