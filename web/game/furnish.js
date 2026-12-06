// Furnishing your own flat (docs/FURNISH.md): room 801's furniture is yours to buy, place, move, turn, recolour and put
// away in the closet, and the room is lit by what you placed. The flat itself is home.js's; its pieces are furnikit.js's.
//
//   - The room's own measure: a grid of 5 cm on the room's real 3.5 x 3.37 m, turned in quarter turns (fifteen degrees
//     with Shift, the wheel or a two-finger twist). A piece's back goes to a wall it is brought within 12 cm of, and a
//     piece bought new turns its back to the nearest wall until you turn it yourself. A small thing (a lamp, a pot) stands
//     on a table's or a shelf's top, or on the floor, and goes with what it stands on.
//   - Never a fail state: where a piece cannot go (through a wall, into the closet, across the doorway, the window's
//     opening or the light switch, into another piece, over a top's edge) it shows so and says why, and it is not put
//     down; let go, it goes back where it was. Every change can be undone.
//   - Lit by the flat's baked light where it stands (an irradiance volume made from the bake's vertices, read into each
//     of its vertices: home.js bake), shaded where it stands close to another (the floor's light under and round it is
//     taken down as a bake would have it), and its lamps light the room (up to four, mixed in the same shader).
//   - Keepsakes: what the walk has given you stands on the open shelves (the capsule miniatures, the field notebook and
//     its latest photograph, the photo-sticker sheet).
//   - Kept in this browser, versioned (KEY, V; migrate() reads an older shape into this one, never throws one away).
//
//   create({ plan, root, z6, W, nav, U, bake, home: st, purse(), A, H, stage, touch, camera(), player, quality, changed() })
'use strict';
window.OEFurnish = (function () {
  const KEY = 'bh.home.furnish', V = 1;
  const GRID = 0.05, FINE = 0.01, MAGNET = 0.12, QUARTER = Math.PI / 2, STEP15 = Math.PI / 12, MAXLAMPS = 4, GAP = 0.004;
  const K = () => OEFurniKit.KINDS;
  // the flat as it was furnished when you moved in (room metres: a along the window wall from the closet's side, b in from
  // the window; r 0 faces the window): the futon folded by the closet, a sofa and its low table on a rug, the floor lamp
  // in the corner, the desk under the window's far end with its chair, the shelf beside it, a pothos on the shelf
  const DEFAULT = [
    { kind: 'futon', style: 'plain', col: 'indigo', a: 0.69, b: 1.14, r: Math.PI },
    { kind: 'rug', style: 'plain', col: 'oatmeal', a: 2.1, b: 1.45, r: 0 },
    { kind: 'sofa', style: 'plain', col: 'warm_grey', a: 2.05, b: 2.18, r: 0 },
    { kind: 'lowtable', style: 'plain', col: 'pale_oak', a: 1.95, b: 1.25, r: 0 },
    { kind: 'lamp', style: 'plain', col: 'linen', a: 3.2, b: 2.45, r: 0, lit: true },
    { kind: 'desk', style: 'plain', col: 'oak', a: 3.22, b: 0.78, r: -Math.PI / 2 },
    { kind: 'chair', style: 'plain', col: 'oak', a: 2.7, b: 0.8, r: Math.PI / 2 },
    { kind: 'shelf', style: 'plain', col: 'oak', a: 3.33, b: 1.73, r: -Math.PI / 2 },
    { kind: 'pot', style: 'plain', col: 'white_glaze', on: 8, dx: -0.22, dz: 0 },
  ];
  const wrap = r => { r = ((r + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return Math.abs(r + Math.PI) < 1e-6 ? Math.PI : r; };
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));

  function migrate(s) {
    // (v1 is the first shape; a later one reads an older layout into its own here, so nobody's room is emptied)
    if (!s || typeof s !== 'object' || !Array.isArray(s.items)) return null;
    const KK = K(), num = v => (Number.isFinite(+v) ? +v : 0);
    const items = s.items.filter(i => i && KK[i.kind]).map(i => ({ id: String(i.id), kind: i.kind, style: KK[i.kind].styles[i.style] ? i.style : 'plain', col: String(i.col || ''),
      a: num(i.a), b: num(i.b), r: num(i.r), on: i.on != null ? String(i.on) : null, stored: !!i.stored, lit: i.lit !== false, turned: !!i.turned }));
    return { v: V, items, seq: Math.max(num(s.seq), items.length) };
  }

  function create(o) {
    const { plan, W, nav, A } = o, R = plan.room;
    const [ox, oy] = R.o, [ux, uy] = R.u, [nx, ny] = R.n;
    const toWorld = (a, b) => [ox + ux * a + nx * b, oy + uy * a + ny * b];
    const toRoom = (x, y) => { const dx = x - ox, dy = y - oy; return [dx * ux + dy * uy, dx * nx + dy * ny]; };
    const z6 = () => o.z6;
    let st = null; // (read below, once the room's helpers are made)
    const live = new Map(); // id -> { it, group, kit, k (lamp, eased) }
    let probe = null, floorVerts = null, ui = null, on = null, keepsakes = null, keepKey = '';
    const undo = [];

    // ---------------------------------------------------------------- what is remembered
    function load() {
      let s = null;
      try { s = migrate(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { /* storage blocked */ }
      if (s) return s;
      const items = DEFAULT.map((d, i) => ({ id: 'f' + (i + 1), kind: d.kind, style: d.style, col: d.col, a: d.a || 0, b: d.b || 0, r: d.r || 0, on: d.on ? 'f' + d.on : null, dx: d.dx, dz: d.dz, stored: false,
        lit: d.kind === 'lamp' ? !(o.home && o.home.lights && o.home.lights.lamp === false) : true, turned: true }));
      for (const it of items) if (it.on) { const p = items.find(q => q.id === it.on), [a, b] = local2room(p, it.dx || 0, it.dz || 0); it.a = a; it.b = b; it.r = p.r; delete it.dx; delete it.dz; }
      return { v: V, items, seq: items.length };
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage blocked: kept for this page */ } }
    const byId = id => st.items.find(i => i.id === id);
    const placed = () => st.items.filter(i => !i.stored);
    const dimsOf = it => K()[it.kind].styles[it.style];
    // an item's own frame in the room's: x across its width, z out of its front (r 0: towards the window, -b)
    const axes = r => ({ ex: [Math.cos(r), Math.sin(r)], ez: [Math.sin(r), -Math.cos(r)] });
    function local2room(it, x, z) { const { ex, ez } = axes(it.r); return [it.a + ex[0] * x + ez[0] * z, it.b + ex[1] * x + ez[1] * z]; }
    function room2local(it, a, b) { const { ex, ez } = axes(it.r), da = a - it.a, db = b - it.b; return [da * ex[0] + db * ex[1], da * ez[0] + db * ez[1]]; }
    st = load();
    const elev = it => { if (!it.on) return 0; const p = byId(it.on), L = p && live.get(p.id); return p && L && L.kit.top ? elev(p) + L.kit.top.y + 0.001 : 0; };

    // ---------------------------------------------------------------- footprints and where a piece may go
    // a footprint: its middle, its axes, its half sizes (room metres)
    function foot(it, pad = 0) { const D = dimsOf(it), { ex, ez } = axes(it.r); return { c: [it.a, it.b], ex, ez, hw: D.w / 2 + pad, hd: D.d / 2 + pad }; }
    const rect = (r, pad = 0) => ({ c: [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], ex: [1, 0], ez: [0, 1], hw: (r[2] - r[0]) / 2 + pad, hd: (r[3] - r[1]) / 2 + pad });
    const corners = f => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([s, t]) => [f.c[0] + f.ex[0] * f.hw * s + f.ez[0] * f.hd * t, f.c[1] + f.ex[1] * f.hw * s + f.ez[1] * f.hd * t]);
    function overlap(A_, B_) { // separating axes of two rectangles; touching is not overlapping (a millimetre's grace)
      for (const ax of [A_.ex, A_.ez, B_.ex, B_.ez]) {
        const pr = f => Math.abs(f.ex[0] * ax[0] + f.ex[1] * ax[1]) * f.hw + Math.abs(f.ez[0] * ax[0] + f.ez[1] * ax[1]) * f.hd;
        const d = Math.abs((A_.c[0] - B_.c[0]) * ax[0] + (A_.c[1] - B_.c[1]) * ax[1]);
        if (d >= pr(A_) + pr(B_) - 0.001) return false;
      }
      return true;
    }
    // (the distance from a point to a footprint, negative inside it)
    function dist(f, a, b) {
      const da = a - f.c[0], db = b - f.c[1], x = Math.abs(da * f.ex[0] + db * f.ex[1]) - f.hw, z = Math.abs(da * f.ez[0] + db * f.ez[1]) - f.hd;
      return x > 0 || z > 0 ? Math.hypot(Math.max(x, 0), Math.max(z, 0)) : Math.max(x, z);
    }
    // why a piece cannot be where it is, or null
    function why(it) {
      const D = dimsOf(it), KD = K()[it.kind], f = foot(it);
      if (it.on) {
        const p = byId(it.on), L = p && live.get(p.id), T = L && L.kit.top;
        if (!p || p.stored || !T) return 'surface';
        for (const [a, b] of corners(f)) { const [x, z] = room2local(p, a, b); if (Math.abs(x) > T.w / 2 + 0.002 || Math.abs(z) > T.d / 2 + 0.002) return 'edge'; }
        if (elev(it) + D.h > R.h - 0.05) return 'ceiling';
        for (const q of placed()) if (q !== it && q.on === it.on && overlap(f, foot(q))) return 'overlap';
        return null;
      }
      for (const [a, b] of corners(f)) if (a < -0.002 || b < -0.002 || a > R.w + 0.002 || b > R.d + 0.002) return 'wall';
      if (D.h > R.h - 0.05) return 'ceiling';
      for (const x of R.fixed) if ((!x.z || D.h > x.z[0]) && overlap(f, rect(x.r))) return x.id;
      if (!KD.flat) for (const x of R.clear) if (overlap(f, rect(x.r))) return x.id;
      for (const q of placed()) {
        if (q === it || q.on) continue;
        const qf = !!K()[q.kind].flat;
        if (qf !== !!KD.flat) continue; // (a rug lies under things; things stand on it)
        if (overlap(f, foot(q))) return 'overlap';
      }
      if (KD.styles[it.style] && K()[it.kind].cat === 'light' && placed().filter(q => K()[q.kind].cat === 'light').length > MAXLAMPS) return 'lamps';
      return null;
    }
    // the grid, then a wall's pull: a piece brought within MAGNET of a wall goes flush to it (when it is square to it)
    function snap(it, a, b) {
      const g = it.on ? FINE : GRID;
      a = Math.round(a / g) * g; b = Math.round(b / g) * g;
      if (!it.on) {
        const D = dimsOf(it), q = Math.round(it.r / QUARTER), square = Math.abs(it.r - q * QUARTER) < 1e-3, side = q % 2 === 0;
        if (square) {
          const ha = side ? D.w / 2 : D.d / 2, hb = side ? D.d / 2 : D.w / 2;
          if (a - ha < MAGNET) a = ha + GAP; else if (R.w - (a + ha) < MAGNET) a = R.w - ha - GAP;
          if (b - hb < MAGNET) b = hb + GAP; else if (R.d - (b + hb) < MAGNET) b = R.d - hb - GAP;
        }
      }
      return [a, b];
    }
    // (a piece bought new turns its back to the nearest wall until you turn it yourself)
    function faceOut(it) {
      if (it.turned || it.on || !K()[it.kind].wall) return;
      const d = [[it.a, Math.PI / 2], [R.w - it.a, -Math.PI / 2], [it.b, Math.PI], [R.d - it.b, 0]].sort((x, y) => x[0] - y[0])[0];
      it.r = d[1];
    }

    // ---------------------------------------------------------------- the light where a piece stands
    // An irradiance volume, made once from the bake: each of the room's baked vertices into its cell (25 cm), the empty
    // cells filled from their neighbours. A piece's vertex reads it where it is, turned to the window or away from it.
    function makeProbe() {
      if (probe) return probe;
      const S = 0.25, na = Math.ceil(R.w / S) + 1, nb = Math.ceil(R.d / S) + 1, nh = Math.ceil(R.h / S) + 1, n = na * nb * nh;
      const sum = new Float32Array(n * 6), w = new Float32Array(n);
      floorVerts = [];
      const v = new THREE.Vector3();
      o.root.updateMatrixWorld(true);
      o.root.traverse(m => {
        const g = m.isMesh && m.geometry, A_ = g && g.attributes._lighta, B_ = g && g.attributes._lightb;
        if (!A_ || !B_ || m.userData.fid) return;
        const P = g.attributes.position, idx = [];
        for (let i = 0; i < P.count; i++) {
          v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
          const [a, b] = toRoom(v.x, -v.z), h = v.y - z6();
          if (a < -0.06 || b < -0.06 || a > R.w + 0.06 || b > R.d + 0.06 || h < -0.05 || h > R.h + 0.05) continue;
          const c = (Math.min(nh - 1, Math.max(0, Math.round(h / S))) * nb + Math.min(nb - 1, Math.max(0, Math.round(b / S)))) * na + Math.min(na - 1, Math.max(0, Math.round(a / S)));
          const vals = [A_.getX(i), A_.getY(i), A_.getZ(i), A_.getW(i), B_.getX(i), B_.getY(i)];
          for (let k = 0; k < 6; k++) sum[c * 6 + k] += vals[k];
          w[c] += 1;
          if (h < 1.4) idx.push([i, a, b, h, vals]);
        }
        if (idx.length) floorVerts.push({ m, A: A_, B: B_, idx });
      });
      for (let c = 0; c < n; c++) if (w[c]) for (let k = 0; k < 6; k++) sum[c * 6 + k] /= w[c];
      const full = new Uint8Array(n); for (let c = 0; c < n; c++) full[c] = w[c] ? 1 : 0;
      for (let pass = 0; pass < 40; pass++) { // (the empty middle of the room, filled in from the surfaces round it)
        let left = 0;
        const add = [];
        for (let h = 0; h < nh; h++) for (let b = 0; b < nb; b++) for (let a = 0; a < na; a++) {
          const c = (h * nb + b) * na + a; if (full[c]) continue;
          const acc = [0, 0, 0, 0, 0, 0]; let m_ = 0;
          for (const [da, db, dh] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
            const A2 = a + da, B2 = b + db, H2 = h + dh;
            if (A2 < 0 || B2 < 0 || H2 < 0 || A2 >= na || B2 >= nb || H2 >= nh) continue;
            const q = (H2 * nb + B2) * na + A2; if (!full[q]) continue;
            for (let k = 0; k < 6; k++) acc[k] += sum[q * 6 + k]; m_++;
          }
          if (m_) add.push([c, acc.map(x => x / m_)]); else left++;
        }
        for (const [c, vals] of add) { full[c] = 1; for (let k = 0; k < 6; k++) sum[c * 6 + k] = vals[k]; }
        if (!left) break;
      }
      const at = (a, b, h, out) => {
        const fa = Math.min(na - 1.001, Math.max(0, a / S)), fb = Math.min(nb - 1.001, Math.max(0, b / S)), fh = Math.min(nh - 1.001, Math.max(0, h / S));
        const a0 = Math.floor(fa), b0 = Math.floor(fb), h0 = Math.floor(fh), ta = fa - a0, tb = fb - b0, th = fh - h0;
        out.fill(0);
        for (let q = 0; q < 8; q++) {
          const da = q & 1, db = (q >> 1) & 1, dh = (q >> 2) & 1, wt = (da ? ta : 1 - ta) * (db ? tb : 1 - tb) * (dh ? th : 1 - th);
          const c = ((h0 + dh) * nb + b0 + db) * na + a0 + da;
          for (let k = 0; k < 6; k++) out[k] += sum[c * 6 + k] * wt;
        }
        return out;
      };
      return (probe = { at });
    }
    // how much of the room's light reaches (a, b, h) past the placed pieces (not `self`): a bake's soft shadow under and
    // round a piece, stronger under a solid base than under legs, fading over a quarter metre or so and up its sides
    function shade(a, b, h, self) {
      let k = 1;
      for (const q of placed()) {
        if (q === self || q.on || q.kind === 'rug') continue;
        const D = dimsOf(q), solid = /sofa|bed|shelf|record|futon/.test(q.kind) ? 0.5 : q.kind === 'plant' ? 0.22 : 0.28;
        if (h > D.h + 0.15) continue;
        const f = foot(q), d = dist(f, a, b), reach = 0.18 + 0.12 * Math.min(1, D.h);
        if (d > reach) continue;
        const near = d <= 0 ? 1 : Math.pow(1 - d / reach, 2), up = h < 0.03 ? 1 : Math.max(0, 1 - h / (D.h + 0.15)) * 0.7;
        k *= 1 - solid * near * up;
      }
      return k;
    }
    // the floor's (and the walls' foot's) baked light, taken down round the pieces: written into the bake's own attributes
    function shadeRoom() {
      makeProbe();
      for (const F of floorVerts) {
        for (const [i, a, b, h, v] of F.idx) {
          const k = shade(a, b, h, null);
          F.A.setXYZW(i, v[0] * k, v[1] * k, v[2] * k, v[3] * k); F.B.setXY(i, v[4] * k, v[5] * k);
        }
        F.A.needsUpdate = true; F.B.needsUpdate = true;
      }
    }
    // a piece's light, vertex by vertex: the volume where it is, the sky's share turned by which way the face looks (to the
    // window, more), a face turned down less (the floor under it is in its shadow), and the other pieces' shade
    const pv = new THREE.Vector3(), nv = new THREE.Vector3(), nm = new THREE.Matrix3(), val = new Float32Array(6);
    function relight(L) {
      const P0 = makeProbe(), self = L.it;
      L.group.updateMatrixWorld(true);
      L.group.traverse(m => {
        if (!m.isMesh) return;
        const g = m.geometry, P = g.attributes.position, N = g.attributes.normal;
        if (!g.attributes._lighta) { g.setAttribute('_lighta', new THREE.BufferAttribute(new Float32Array(P.count * 4), 4)); g.setAttribute('_lightb', new THREE.BufferAttribute(new Float32Array(P.count * 4), 4)); }
        const LA = g.attributes._lighta, LB = g.attributes._lightb;
        nm.getNormalMatrix(m.matrixWorld);
        for (let i = 0; i < P.count; i++) {
          pv.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
          nv.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
          const [a, b] = toRoom(pv.x, -pv.z), h = pv.y - z6();
          P0.at(a, b, h + 0.05, val);
          const nb_ = -nv.x * nx + nv.z * ny; // (how much the face looks to the window: -n, in the map's x and y)
          const sky = Math.max(0.35, 1 + 0.6 * nb_), down = nv.y < -0.3 ? 0.45 : 0.8 + 0.2 * Math.max(0, nv.y), k = down * shade(a, b, h, self);
          LA.setXYZW(i, val[0] * sky * k, val[1] * k, val[2] * k, val[3] * k); LB.setXYZW(i, val[4] * k, val[5] * k, 0, 0);
        }
        LA.needsUpdate = true; LB.needsUpdate = true;
      });
    }

    // ---------------------------------------------------------------- the pieces, made and placed
    function make(it) {
      const kit = OEFurniKit.build(it.kind, it.style, it.col);
      it.col = kit.col;
      const group = kit.group;
      group.userData.fid = it.id;
      group.traverse(m => { if (m.isMesh) { m.renderOrder = -3; m.userData.fid = it.id; o.bake(m.material); } });
      o.root.parent.add(group); // (in the city's scene, beside the flat: the flat's root is placed as the flat is)
      const L = { it, group, kit, k: it.lit ? 1 : 0 };
      live.set(it.id, L);
      return L;
    }
    function drop(id) {
      const L = live.get(id); if (!L) return;
      L.group.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } });
      L.group.parent && L.group.parent.remove(L.group);
      live.delete(id);
    }
    function pose(it) {
      const L = live.get(it.id); if (!L) return;
      const [x, y] = toWorld(it.a, it.b), Rx = ux * Math.cos(it.r) + nx * Math.sin(it.r), Ry = uy * Math.cos(it.r) + ny * Math.sin(it.r);
      L.group.position.copy(W(x, y, z6() + elev(it)));
      L.group.rotation.set(0, Math.atan2(Ry, Rx), 0);
      L.group.visible = !it.stored;
      if (L.kit.folds) { const laid = o.home && o.home.futon === 'laid'; L.kit.group.userData.laid.visible = laid; L.kit.group.userData.folded.visible = !laid; }
    }
    function sync(all = true) {
      for (const it of st.items) {
        if (it.stored) { if (live.has(it.id)) drop(it.id); continue; }
        if (!live.has(it.id)) make(it);
      }
      for (const id of [...live.keys()]) if (!byId(id)) drop(id);
      for (const it of placed()) pose(it);
      if (all) { shadeRoom(); for (const it of placed()) relight(live.get(it.id)); }
      keep();
      if (all && o.changed) o.changed(); // (a layout changed: the flat's grid and seat again; a pose alone, as the futon is laid, does not)
    }

    // ---------------------------------------------------------------- keepsakes on the open shelves
    // (what the walk gave you: the capsule miniatures (pastimes.js, bh.gacha.v1), the field notebook (finds.js,
    // bh-notebook) and its latest photograph, the photo-sticker sheet (arcade.js); read from this browser as they are kept)
    function keepRead() {
      const r = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
      const g = r('bh.gacha.v1') || {}, nb = r('bh-notebook') || {};
      const minis = window.OEGacha ? OEGacha.KINDS.filter(id => g.have && g.have[id]) : [];
      const found = nb.found && typeof nb.found === 'object' ? Object.values(nb.found) : [];
      const photo = found.filter(f => f && f.img).sort((x, y) => String(y.t).localeCompare(String(x.t)))[0];
      return { minis, notebook: found.length, photo: photo ? photo.img : null, sheet: g.sheetImg || null };
    }
    function keep() {
      const K_ = keepRead(), shelves = placed().filter(i => live.get(i.id) && live.get(i.id).kit.rows).sort((x, y) => x.id.localeCompare(y.id));
      const key = JSON.stringify([K_, shelves.map(i => [i.id, i.a, i.b, i.r, i.style])]);
      if (key === keepKey && keepsakes) return;
      keepKey = key;
      if (keepsakes) { keepsakes.traverse(m => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); if (m.material.map && m.material.map.userData.keep) m.material.map.dispose(); } }); keepsakes.parent && keepsakes.parent.remove(keepsakes); keepsakes = null; }
      if (!shelves.length) return;
      const things = [];
      if (K_.notebook) things.push({ w: 0.11, make: () => notebook(K_.notebook) });
      if (K_.photo) things.push({ w: 0.11, make: () => print(K_.photo, 0.1, 0.075) });
      if (K_.sheet) things.push({ w: 0.12, make: () => print(K_.sheet, 0.09, 0.124) });
      for (const id of K_.minis) things.push({ w: 0.062, make: () => OEGacha.mini(id) });
      if (!things.length) return;
      keepsakes = new THREE.Group(); keepsakes.name = 'keepsakes';
      let t = 0;
      for (const sh of shelves) for (const row of live.get(sh.id).kit.rows) {
        let x = (row.x || 0) - row.w / 2 + 0.02;
        while (t < things.length && x + things[t].w <= (row.x || 0) + row.w / 2) {
          const T_ = things[t], g = T_.make(), [a, b] = local2room(sh, x + T_.w / 2, (row.z || 0) - 0.02), [wx, wy] = toWorld(a, b);
          const holder = new THREE.Group(); holder.add(g);
          holder.position.copy(W(wx, wy, z6() + row.y + 0.001));
          holder.rotation.y = Math.atan2(uy * Math.cos(sh.r) + ny * Math.sin(sh.r), ux * Math.cos(sh.r) + nx * Math.sin(sh.r));
          keepsakes.add(holder);
          x += T_.w + 0.012; t++;
        }
      }
      // (each its own material and light: a miniature's PVC shared with the street's machines is copied, not changed)
      keepsakes.traverse(m => { if (m.isMesh) { m.geometry = m.geometry.clone(); m.material = m.material.clone(); m.renderOrder = -3; m.castShadow = false; o.bake(m.material); } });
      o.root.parent.add(keepsakes);
      relight({ it: null, group: keepsakes });
    }
    function notebook(n) { // the field notebook, A6, in a canvas-cloth cover, an elastic round it, the pages' edge
      const g = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: 0.9 }), paper = new THREE.MeshStandardMaterial({ color: 0xece4d2, roughness: 0.9 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.148, 0.012 + Math.min(0.008, n * 0.0004)), cloth); body.position.set(0, 0.074, -0.01); body.rotation.x = -0.12; g.add(body);
      const page = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.143, 0.01), paper); page.position.set(0.004, 0.074, -0.01); page.rotation.x = -0.12; g.add(page);
      return g;
    }
    function print(img, w, h) { // a photograph or the sticker sheet, mounted on board and leant against the shelf's back
      const g = new THREE.Group(), t = new THREE.TextureLoader().load(img); t.userData.keep = true; if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
      const board = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, h + 0.01, 0.004), new THREE.MeshStandardMaterial({ color: 0xf1ede4, roughness: 0.85 }));
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
      face.position.z = 0.0021; board.add(face);
      board.position.set(0, (h + 0.01) / 2, -0.02); board.rotation.x = -0.14; g.add(board);
      return g;
    }

    // ---------------------------------------------------------------- the lamps: their light into the shader, their shades lit
    const LAMPC = [1.0, 0.66, 0.38]; // (2700 K, linear)
    const POWER = 1.5;
    function lamps(dt) {
      const list = placed().filter(i => live.get(i.id) && live.get(i.id).kit.light).slice(0, MAXLAMPS);
      for (let n = 0; n < MAXLAMPS; n++) {
        const it = list[n], L = it && live.get(it.id);
        if (!L) { o.U.uHLc.value[n].set(0, 0, 0); continue; }
        L.k += Math.max(-dt / 0.35, Math.min(dt / 0.35, (it.lit ? 1 : 0) - L.k));
        const [x, y] = toWorld(it.a, it.b), sh = new THREE.Color(OEFurniKit.PAL.shade[it.col] || 0xeee4d2), e = smooth(L.k);
        o.U.uHLp.value[n].copy(W(x, y, z6() + elev(it) + L.kit.light.y));
        o.U.uHLc.value[n].set(LAMPC[0] * (0.7 + 0.3 * sh.r), LAMPC[1] * (0.7 + 0.3 * sh.g), LAMPC[2] * (0.6 + 0.4 * sh.b)).multiplyScalar(POWER * L.kit.light.k * e);
        L.group.traverse(m => { if (m.isMesh && m.material.userData.shade) m.material.emissive.setRGB(LAMPC[0], LAMPC[1] * 1.05, LAMPC[2] * 1.1).multiply(sh).multiplyScalar(0.6 * e); });
      }
    }

    // ---------------------------------------------------------------- what the flat asks of the furniture (home.js)
    const firstOf = (...kinds) => { for (const k of kinds) { const it = placed().find(i => i.kind === k && !i.on); if (it) return it; } return null; };
    const worldDir = (it, x, z) => { const [a0, b0] = local2room(it, 0, 0), [a1, b1] = local2room(it, x, z), dx = a1 - a0, db = b1 - b0; return [ux * dx + nx * db, uy * dx + ny * db]; };
    const at = (it, x, z, h = 0) => { const [a, b] = local2room(it, x, z), [wx, wy] = toWorld(a, b); return [wx, wy, h]; };
    // a point on the floor beside a piece that is clear to stand on, of those offered in order
    function beside(it, list) {
      for (const [x, z] of list) {
        const [a, b] = local2room(it, x, z);
        if (a < 0.25 || b < 0.25 || a > R.w - 0.25 || b > R.d - 0.25) continue;
        if (placed().some(q => !q.on && !K()[q.kind].flat && dist(foot(q), a, b) < 0.22)) continue;
        if (R.fixed.some(f => dist(rect(f.r), a, b) < 0.22)) continue;
        return [x, z];
      }
      return null;
    }
    const spots = {
      // the sofa's seat at the window (perch.js): where its middle is, facing out of its front
      sofa() {
        const it = firstOf('sofa'); if (!it) return null;
        const D = dimsOf(it), [x, y] = at(it, 0, 0.06), f = worldDir(it, 0, 1), L = live.get(it.id);
        const win = -(f[0] * nx + f[1] * ny); // (how squarely it faces the window)
        return { at: [x, y], face: f, seat: L.kit.seat ? L.kit.seat.y : 0.42, toWindow: win > 0.5, d: D.d };
      },
      // the bed or the futon: where you stand beside it to lay it out, fold it, or lie down
      bed() {
        const it = firstOf('futon', 'bed'); if (!it) return null;
        const D = dimsOf(it), s = beside(it, [[D.w / 2 + 0.38, 0.1], [-D.w / 2 - 0.38, 0.1], [0, D.d / 2 + 0.38], [D.w / 2 + 0.38, 0.6], [-D.w / 2 - 0.38, 0.6], [0, -D.d / 2 - 0.38]]) || [D.w / 2 + 0.38, 0];
        const [x, y] = at(it, s[0], s[1]), f = worldDir(it, -s[0], -s[1]), L = Math.hypot(f[0], f[1]) || 1;
        const [lx, ly] = at(it, 0, 0.15), up = worldDir(it, 0, -1);
        // (and a second place, at its foot or its other side, to fold a futon from: a pace from the first)
        const rest = [[0, D.d / 2 + 0.38], [D.w / 2 + 0.38, 0.75], [-D.w / 2 - 0.38, 0.75], [-D.w / 2 - 0.38, -0.3], [D.w / 2 + 0.38, -0.3]].filter(([x, z]) => Math.hypot(x - s[0], z - s[1]) > 0.55);
        const s2 = beside(it, rest), fold = s2 && (() => { const [fx, fy] = at(it, s2[0], s2[1]), g = worldDir(it, -s2[0], -s2[1]), M = Math.hypot(g[0], g[1]) || 1; return { at: [fx, fy, 0], face: [g[0] / M, g[1] / M], reach: 0.55 }; })();
        return { kind: it.kind, at: [x, y, 0], face: [f[0] / L, f[1] / L], reach: 0.6, fold, lie: { at: [lx, ly, live.get(it.id).kit.sleep.y], face: up } };
      },
      // where the mug and the bowl are put down: the low table's top (or the desk's)
      table() {
        const it = firstOf('lowtable', 'desk'); if (!it) return null;
        const T = live.get(it.id).kit.top, h = elev(it) + T.y;
        return { mug: at(it, -Math.min(0.15, T.w / 4), Math.min(0.06, T.d / 4), h), bowl: at(it, Math.min(0.14, T.w / 4), -Math.min(0.05, T.d / 4), h) };
      },
      // each lamp, where its switch is reached (its cord's switch: at the lamp, standing beside it)
      lamps() {
        return placed().filter(i => live.get(i.id) && live.get(i.id).kit.light).slice(0, MAXLAMPS).map(it => {
          const [x, y] = at(it, 0, 0); return { it, at: [x, y, elev(it) > 0.3 ? 0 : 0], face: worldDir(it, 0, -1), reach: 0.85, lit: it.lit };
        });
      },
      toggle(it) { it.lit = !it.lit; save(); },
      any: () => placed().some(i => live.get(i.id) && live.get(i.id).kit.light && i.lit),
      // the furniture as prisms for the walking grid (nav.setRooms): a rug is walked on, the rest are walked round
      walls() {
        return placed().filter(i => !i.on && !K()[i.kind].flat).map(it => {
          const c = corners(foot(it)).map(([a, b]) => toWorld(a, b)), D = dimsOf(it);
          return { ring: c.flat(), z0: z6() - 0.05, z1: z6() + Math.max(0.6, D.h) };
        });
      },
    };

    // ---------------------------------------------------------------- arranging: the view, the hand, the words
    const view = { yaw: Math.PI / 2, want: Math.PI / 2 };
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
    function lens(dt, aspect) {
      if (!on) return null;
      view.yaw += Math.max(-dt * 5, Math.min(dt * 5, wrap(view.want - view.yaw)));
      const T = [R.w / 2, R.d / 2], dir = [Math.cos(view.yaw), Math.sin(view.yaw)];
      let reach = 3;
      for (const k of [0, 1]) if (Math.abs(dir[k]) > 1e-4) { const lo = k === 1 ? 0.5 : 0.16; /* (off the window wall by the curtains' depth and more: they hang there) */ const lim = dir[k] > 0 ? ([R.w, R.d][k] - 0.16 - T[k]) / dir[k] : (lo - T[k]) / dir[k]; reach = Math.min(reach, lim); }
      const ca = T[0] + dir[0] * reach, cb = T[1] + dir[1] * reach, [cx, cy] = toWorld(ca, cb), [tx, ty] = toWorld(T[0] - dir[0] * 0.35, T[1] - dir[1] * 0.35);
      const portrait = aspect < 1;
      return { pos: W(cx, cy, z6() + R.h - 0.18), look: W(tx, ty, z6() + 0.1), fov: portrait ? 84 : 66, near: 0.05, me: false };
    }
    // the floor, or the top a small thing would stand on, under the pointer (room metres)
    function under(e, it) {
      const cam = o.camera(), r = o.stage.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      if (it && K()[it.kind].small) { // (a top first, the highest under the pointer that takes it)
        const tops = placed().filter(q => q !== it && !q.on && live.get(q.id) && live.get(q.id).kit.top).sort((x, y) => (elev(y) + live.get(y.id).kit.top.y) - (elev(x) + live.get(x.id).kit.top.y));
        for (const q of tops) {
          const T = live.get(q.id).kit.top;
          plane.constant = -(z6() + elev(q) + T.y);
          if (!ray.ray.intersectPlane(plane, hit)) continue;
          const [a, b] = toRoom(hit.x, -hit.z), [x, z] = room2local(q, a, b);
          if (Math.abs(x) <= T.w / 2 && Math.abs(z) <= T.d / 2) return { a, b, on: q.id };
        }
      }
      plane.constant = -z6();
      if (!ray.ray.intersectPlane(plane, hit)) return null;
      const [a, b] = toRoom(hit.x, -hit.z);
      return { a, b, on: null };
    }
    function pick(e) {
      const cam = o.camera(), r = o.stage.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const hits = ray.intersectObjects([...live.values()].map(L => L.group), true);
      // (a small thing in front of what it stands on is what was meant; a rug only where nothing stands)
      const ids = hits.map(h => h.object.userData.fid).filter(Boolean);
      const first = ids.find(id => !K()[byId(id).kind].flat) || ids[0];
      return first ? byId(first) : null;
    }
    function snapshot() { undo.push(JSON.stringify(st.items)); if (undo.length > 30) undo.shift(); }
    function children(it) { return placed().filter(q => q.on === it.id); }
    // move a piece (and what stands on it) to (a, b), on a top or the floor
    function moveTo(it, a, b, onId) {
      const kids = children(it).map(q => [q, room2local(it, q.a, q.b), q.r - it.r]);
      if (onId !== undefined && it.on !== onId) { it.on = onId; }
      [it.a, it.b] = snap(it, a, b);
      for (const [q, [x, z], dr] of kids) { [q.a, q.b] = local2room(it, x, z); q.r = wrap(it.r + dr); }
    }
    function turn(it, by) {
      const kids = children(it).map(q => [q, room2local(it, q.a, q.b), q.r - it.r]);
      it.r = wrap(Math.round((it.r + by) / STEP15) * STEP15); it.turned = true;
      [it.a, it.b] = snap(it, it.a, it.b);
      for (const [q, [x, z], dr] of kids) { [q.a, q.b] = local2room(it, x, z); q.r = wrap(it.r + dr); }
    }
    function tint(it, bad) {
      const L = live.get(it.id); if (!L) return;
      L.group.traverse(m => { if (m.isMesh) { const c = m.material.userData.base || (m.material.userData.base = m.material.color.clone()); m.material.color.copy(c); if (bad) m.material.color.lerp(new THREE.Color(0.9, 0.25, 0.2), 0.45); } });
      L.group.position.y = W(0, 0, z6() + elev(it) + (on && on.sel === it ? 0.02 : 0)).y;
    }
    function select(it) {
      if (on.sel && on.sel !== it) settle(false);
      on.sel = it;
      if (it) { on.from = JSON.stringify(st.items); if (A.click) A.click(); }
      refresh();
    }
    // put the held piece down where it is, if it may be there; otherwise it goes back where it was
    function settle(keepSel = true) {
      const it = on.sel; if (!it) return;
      const w = why(it);
      if (w) { st.items = JSON.parse(on.from); on.sel = null; sync(); say('back'); }
      else {
        if (on.from !== JSON.stringify(st.items)) { undo.push(on.from); if (undo.length > 30) undo.shift(); save(); if (A.thump) A.thump(); }
        if (!keepSel) on.sel = null; else on.from = JSON.stringify(st.items);
        sync();
      }
      refresh();
    }
    // let go of a held piece: down where it is if it may be there; otherwise back where it was, still in hand, and why said
    function put(it) {
      const w = why(it);
      if (!w) { on.msg = null; settle(true); return; }
      const id = it.id;
      st.items = JSON.parse(on.from); sync(false); for (const q of placed()) relight(live.get(q.id));
      on.sel = byId(id); on.why = null; on.msg = w;
      refresh();
    }
    function after(it) { // (each move while held: placed, lit where it is, tinted if it may not be there)
      for (const q of [it, ...children(it)]) { pose(q); relight(live.get(q.id)); }
      on.why = why(it); on.msg = null;
      tint(it, !!on.why);
      refresh();
    }

    // ---------------------------------------------------------------- the screen while arranging
    const tr = (k, p) => OEI18n.t(k, p);
    const yen = n => `¥${Math.round(n).toLocaleString('en-US')}`;
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    function uiMake() {
      if (ui) return ui;
      const el = document.createElement('div');
      el.className = 'g-furnish'; el.id = 'g-furnish'; el.hidden = true;
      el.innerHTML = `
        <div class="fu-hit" id="fu-hit"></div>
        <div class="g-hud fu-top"><span class="eyebrow" id="fu-eb"></span><p class="fu-say" id="fu-say" aria-live="polite"></p></div>
        <div class="g-hud fu-bar" role="toolbar">
          <div class="fu-sw" id="fu-sw"></div>
          <div class="fu-acts" id="fu-acts"></div>
        </div>
        <div class="g-hud fu-cat" id="fu-cat" hidden role="dialog" aria-modal="true">
          <div class="fu-cat-head"><span class="eyebrow" id="fu-cat-eb"></span><h3 id="fu-cat-t"></h3><span class="mono" id="fu-cat-n"></span><button class="btn" id="fu-cat-x"></button></div>
          <div class="fu-styles" id="fu-styles" role="tablist"></div>
          <ol class="fu-list" id="fu-list"></ol>
        </div>`;
      o.stage.appendChild(el);
      const $ = id => el.querySelector('#' + id);
      ui = { el, $, style: 'plain' };
      const hitEl = $('fu-hit'), ptrs = new Map();
      hitEl.addEventListener('pointerdown', e => {
        if (!on) return;
        hitEl.setPointerCapture(e.pointerId); e.preventDefault(); if (A.start) A.start();
        ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (ptrs.size === 2) { const [p, q] = [...ptrs.values()]; on.twist = { a: Math.atan2(q.y - p.y, q.x - p.x), acc: 0 }; on.drag = null; return; }
        const it = pick(e);
        if (it) {
          if (on.sel !== it) select(it);
          const u = under(e, it);
          on.drag = { id: e.pointerId, off: u ? [it.a - u.a, it.b - u.b] : [0, 0], moved: 0, x: e.clientX, y: e.clientY };
        } else if (on.sel) { // (a tap on the floor with a piece in hand: it goes there)
          on.drag = { id: e.pointerId, off: [0, 0], moved: 0, x: e.clientX, y: e.clientY, tapMove: true };
        } else on.drag = { id: e.pointerId, view: true, x: e.clientX, y: e.clientY, moved: 0 };
      });
      hitEl.addEventListener('pointermove', e => {
        if (!on) return;
        const p = ptrs.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; }
        if (on.twist && ptrs.size === 2 && on.sel) { // (two fingers turned: the piece turns with them, fifteen degrees a step)
          const [a, b] = [...ptrs.values()], ang = Math.atan2(b.y - a.y, b.x - a.x);
          let d = ang - on.twist.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
          on.twist.a = ang; on.twist.acc += d;
          while (Math.abs(on.twist.acc) >= STEP15) { const s = Math.sign(on.twist.acc); turn(on.sel, -s * STEP15); on.twist.acc -= s * STEP15; after(on.sel); }
          return;
        }
        const D = on.drag; if (!D || D.id !== e.pointerId) return;
        D.moved += Math.abs(e.clientX - D.x) + Math.abs(e.clientY - D.y);
        const dx = e.clientX - D.x; D.x = e.clientX; D.y = e.clientY;
        if (D.view) { view.want -= dx * 0.008; view.yaw = view.want; return; }
        if (D.tapMove) return;
        const it = on.sel, u = it && under(e, it);
        if (!u) return;
        moveTo(it, u.a + D.off[0], u.b + D.off[1], K()[it.kind].small ? u.on : undefined);
        after(it);
      });
      const up = e => {
        ptrs.delete(e.pointerId);
        if (!on) return;
        if (ptrs.size < 2) on.twist = null;
        const D = on.drag; if (!D || D.id !== e.pointerId) return;
        on.drag = null;
        if (D.view) { if (D.moved < 8) { view.want = Math.round(view.want / QUARTER) * QUARTER + QUARTER / 2; } return; }
        const it = on.sel; if (!it) return;
        if (D.tapMove && D.moved < 10) { const u = under(e, it); if (u) { moveTo(it, u.a, u.b, K()[it.kind].small ? u.on : undefined); after(it); } }
        put(it);
      };
      hitEl.addEventListener('pointerup', up); hitEl.addEventListener('pointercancel', up);
      hitEl.addEventListener('wheel', e => { if (!on || !on.sel) return; e.preventDefault(); turn(on.sel, Math.sign(e.deltaY) * STEP15); after(on.sel); put(on.sel); }, { passive: false });
      $('fu-cat-x').addEventListener('click', () => catalogue(false));
      return ui;
    }
    function say(k, p) { if (ui) ui.$('fu-say').innerHTML = k ? tr('dyn.furnish.say.' + k, p) : ''; }
    function button(label, key, act, cls = '') { const b = document.createElement('button'); b.className = 'btn ' + cls; b.innerHTML = key && !o.touch ? `<kbd>${key}</kbd> ${esc(label)}` : esc(label); b.addEventListener('click', e => { e.preventDefault(); act(); }); return b; }
    function refresh() {
      if (!ui || !on) return;
      const it = on.sel, acts = ui.$('fu-acts'), sw = ui.$('fu-sw');
      acts.textContent = ''; sw.textContent = '';
      ui.$('fu-eb').textContent = tr('furnish.title', { n: plan.number });
      if (it) {
        const name = tr('dyn.furnish.kind.' + it.kind), w_ = on.why;
        if (w_) ui.$('fu-say').innerHTML = `<b class="fu-bad">${esc(tr('dyn.furnish.why.' + w_))}</b>`;
        else if (on.msg) ui.$('fu-say').innerHTML = `<b class="fu-bad">${esc(tr('dyn.furnish.why.' + on.msg))}</b> ${esc(tr('furnish.say.went_back'))}`;
        else ui.$('fu-say').innerHTML = `<b>${esc(name)}</b> <span class="mono">${esc(tr('dyn.furnish.style.' + it.style))}</span> · ${esc(tr(o.touch ? 'furnish.say.held_touch' : 'furnish.say.held'))}`;
        // (its colour, within what its material comes in)
        const slot = K()[it.kind].slot;
        for (const [c, hex] of Object.entries(OEFurniKit.PAL[slot])) {
          const b = document.createElement('button'); b.className = 'fu-dot' + (c === it.col ? ' on' : ''); b.style.setProperty('--c', '#' + hex.toString(16).padStart(6, '0'));
          b.title = tr('dyn.furnish.col.' + c); b.setAttribute('aria-label', tr('dyn.furnish.col.' + c)); b.setAttribute('aria-pressed', c === it.col);
          b.addEventListener('click', () => recolour(it, c)); sw.appendChild(b);
        }
        acts.append(button(tr('furnish.btn.left'), 'Q', () => { turn(it, QUARTER); after(it); put(it); }), button(tr('furnish.btn.right'), 'E', () => { turn(it, -QUARTER); after(it); put(it); }),
          button(tr('furnish.btn.store'), 'X', () => store(it)), button(tr('furnish.btn.put'), 'Enter', () => { settle(false); }, 'primary'));
      } else {
        say(o.touch ? 'idle_touch' : 'idle');
        acts.append(button(tr('furnish.btn.catalogue'), 'C', () => catalogue(true), 'primary'), button(tr('furnish.btn.view'), 'V', () => { view.want += QUARTER; }));
        if (undo.length) acts.append(button(tr('furnish.btn.undo'), 'Z', back));
        acts.append(button(tr('furnish.btn.done'), 'Esc', close));
      }
    }
    function recolour(it, c) {
      if (it.col === c) return;
      snapshot();
      it.col = c; drop(it.id); make(it); pose(it); relight(live.get(it.id)); tint(it, !!why(it)); save(); refresh();
    }
    function store(it) {
      snapshot();
      for (const q of [it, ...children(it)]) { q.stored = true; q.on = null; }
      on.sel = null; save(); sync(); say('stored', { what: tr('dyn.furnish.kind.' + it.kind) }); refreshKeep();
    }
    function refreshKeep() { const s = ui && ui.$('fu-say').innerHTML; refresh(); if (s && ui) ui.$('fu-say').innerHTML = s; }
    function back() {
      if (!undo.length) return;
      st.items = JSON.parse(undo.pop()); on.sel = null; save(); sync(); refresh();
    }
    // a free place for a piece: the first on the grid where it may be (for a small thing, a top's first, then the floor)
    function room4(it) {
      const tries = [];
      if (K()[it.kind].small) for (const q of placed().filter(p => live.get(p.id) && live.get(p.id).kit.top && !p.on)) { const T = live.get(q.id).kit.top; for (let x = -T.w / 2 + 0.1; x <= T.w / 2 - 0.1; x += 0.05) for (const z of [0, -T.d / 4, T.d / 4]) tries.push([q, x, z]); }
      const cb = [R.w / 2, R.d / 2];
      const floor = [];
      for (let a = 0.2; a < R.w; a += 0.1) for (let b = 0.2; b < R.d; b += 0.1) floor.push([a, b]);
      floor.sort((p, q) => Math.hypot(p[0] - cb[0], p[1] - cb[1]) - Math.hypot(q[0] - cb[0], q[1] - cb[1]));
      for (const [q, x, z] of tries) { const [a, b] = local2room(q, x, z); it.on = q.id; it.r = q.r; [it.a, it.b] = snap(it, a, b); if (!why(it)) return true; }
      it.on = null;
      for (const r of [it.r, it.r + QUARTER]) for (const [a, b] of floor) { it.r = wrap(r); [it.a, it.b] = [a, b]; faceOut(it); [it.a, it.b] = snap(it, a, b); if (!why(it)) return true; }
      return false;
    }
    function bring(it) { // a piece from the closet or the shop, into the room and into your hand
      st.items.push(it); it.stored = false;
      if (!room4(it)) { it.stored = true; save(); sync(); say('no_room', { what: tr('dyn.furnish.kind.' + it.kind) }); return false; }
      save(); sync(); catalogue(false); select(it); on.why = why(it); after(it); return true;
    }
    function buy(kind, style, col) {
      const S = K()[kind].styles[style], P = o.purse && o.purse();
      if (P) {
        const r = P.spend(S.price, 'furniture', { by: 'any' });
        P.show({ for: 4 });
        if (!r.ok) { say('short', { price: yen(S.price) }); return; }
      }
      snapshot();
      const it = { id: 'f' + (++st.seq), kind, style, col: col || S.col, a: R.w / 2, b: R.d / 2, r: 0, on: null, stored: false, lit: true, turned: false };
      if (bring(it)) say('bought', { what: tr('dyn.furnish.kind.' + kind), price: yen(S.price) });
    }
    function takeOut(kind) {
      const it = st.items.find(i => i.kind === kind && i.stored); if (!it) return;
      snapshot(); st.items.splice(st.items.indexOf(it), 1); it.turned = false; bring(it);
    }
    function catalogue(open) {
      uiMake();
      const c = ui.$('fu-cat'); c.hidden = !open;
      if (!open) { refresh(); return; }
      ui.$('fu-cat-eb').textContent = tr('furnish.cat.eb'); ui.$('fu-cat-t').textContent = tr('furnish.cat.title'); ui.$('fu-cat-x').textContent = tr('furnish.btn.close');
      const P = o.purse && o.purse(), bal = P ? P.balance() : null;
      ui.$('fu-cat-n').textContent = bal ? tr('furnish.cat.purse', { card: yen(bal.card), cash: yen(bal.cash) }) : '';
      const tabs = ui.$('fu-styles'); tabs.textContent = '';
      for (const s of OEFurniKit.STYLES) { const b = document.createElement('button'); b.className = 'chip-btn'; b.setAttribute('role', 'tab'); b.setAttribute('aria-pressed', s === ui.style); b.textContent = tr('dyn.furnish.style.' + s); b.addEventListener('click', () => { ui.style = s; catalogue(true); }); tabs.appendChild(b); }
      const list = ui.$('fu-list'); list.textContent = '';
      for (const kind of OEFurniKit.ORDER) {
        const S = K()[kind].styles[ui.style], n = st.items.filter(i => i.kind === kind && i.stored).length, li = document.createElement('li');
        li.innerHTML = `<b>${esc(tr('dyn.furnish.kind.' + kind))}</b><span class="mono">${S.w.toFixed(2)} × ${S.d.toFixed(2)} m</span><p>${esc(tr(`dyn.furnish.note.${kind}.${ui.style}`))}</p>`;
        const row = document.createElement('div'); row.className = 'fu-row';
        row.appendChild(button(tr('furnish.btn.buy', { price: yen(S.price) }), '', () => buy(kind, ui.style), bal && bal.total < S.price ? 'dim' : ''));
        if (n) row.appendChild(button(tr('furnish.btn.takeout', { n }), '', () => takeOut(kind)));
        li.appendChild(row); li.dataset.kind = kind; list.appendChild(li);
      }
    }
    function open() {
      if (on) return;
      uiMake();
      on = { sel: null, drag: null, why: null, from: null };
      // (you stand aside by the room's door, out of every piece's way, while you arrange it)
      const dz = R.clear.find(c => c.id === 'door'), [x, y] = toWorld((dz.r[0] + dz.r[2]) / 2, (dz.r[1] + dz.r[3]) / 2 + 0.15);
      Object.assign(o.player, { x, y, z: z6(), speed: 0, h: Math.atan2(-nx, -ny) });
      view.yaw = view.want = Math.PI / 2;
      ui.el.hidden = false; o.stage.classList.add('pastime', 'furnishing');
      sync(); refresh();
    }
    function close() {
      if (!on) return;
      if (on.sel) settle(false);
      catalogue(false);
      on = null; ui.el.hidden = true; o.stage.classList.remove('pastime', 'furnishing');
      if (o.player.rig) o.player.rig.root.visible = true;
      save(); sync();
    }
    function key(code, down) {
      if (!on) return false;
      if (/^Shift/.test(code)) { on.shift = down; return true; }
      if (!down) return true;
      const it = on.sel, cat = ui && !ui.$('fu-cat').hidden;
      if (cat) { if (code === 'Escape' || code === 'KeyC') catalogue(false); return true; }
      if (it) {
        if (code === 'KeyQ' || code === 'KeyE' || code === 'KeyR') { turn(it, (code === 'KeyE' || code === 'KeyR' ? -1 : 1) * (on.shift ? STEP15 : QUARTER)); after(it); put(it); }
        else if (/^Arrow/.test(code)) { const s = on.shift ? FINE : GRID, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] }[code], y = view.yaw; /* (right and away, as the view looks) */ const da = d[0] * -Math.sin(y) + d[1] * -Math.cos(y), db = d[0] * Math.cos(y) + d[1] * -Math.sin(y); moveTo(it, it.a + da, it.b + db); after(it); put(it); }
        else if (code === 'KeyX' || code === 'Delete' || code === 'Backspace') store(it);
        else if (code === 'Enter' || code === 'Space') settle(false);
        else if (code === 'Escape') { if (on.why) { st.items = JSON.parse(on.from); sync(); } on.sel = null; on.why = null; refresh(); }
        return true;
      }
      if (code === 'KeyC') catalogue(true);
      else if (code === 'KeyV') view.want += QUARTER;
      else if (code === 'KeyZ') back();
      else if (code === 'Escape' || code === 'KeyI') close();
      return true;
    }

    // ---------------------------------------------------------------- each frame
    function update(dt) { lamps(dt); }
    function dispose() { for (const id of [...live.keys()]) drop(id); if (keepsakes) { keepsakes.parent && keepsakes.parent.remove(keepsakes); keepsakes = null; keepKey = ''; } probe = null; floorVerts = null; if (on) close(); }
    sync();
    return {
      update, open, close, key, lens, dispose, spots, sync, save, view,
      get on() { return !!on; }, get held() { return on && on.sel; }, get why() { return on && on.why; },
      get state() { return st; }, get room() { return R; }, live, why: it => why(it), foot, corners, toWorld, toRoom, local2room, buy, takeOut, store, back, select, settle, moveTo, turn, after, catalogue, recolour,
      shadeAt: shade, pick, under, get keepsakes() { return keepsakes ? keepsakes.children.length : 0; },
    };
  }
  return { create, KEY, V, migrate };
})();
