// Where things can stand, walk, sail and fly, from the same data the model is built
// from: the 2 m surface model (terrain + buildings, with building ids), the 5 m water
// mask, pier decks, walkable surfaces such as a bridge deck (game.json "surfaces"), the
// decks of the mapped bridges and viaducts (decks.js), and the parametric landmarks,
// rasterised as height intervals so that a helicopter can pass under the Harbour Bridge
// deck but not through its steel. Walls, roofs and the camera use the exact building
// footprints through collision.js; the 2 m grids decide water, piers and decks.
'use strict';
window.OENav = (function () {
  const S = window.Sun;
  const STEP = 0.75;     // highest step a walker takes without jumping (m)
  const DROP = 4.0;      // highest drop a walker steps off (railings everywhere else)
  const R = 0.35;        // walker capsule radius (m)
  const KNEE = 0.4, HEAD = 1.8; // a walker's capsule spans feet + KNEE to feet + HEAD; landmark lips below the knee are stepped over
  const FOOT = 0.9;      // how far from a walker's middle a landmark's floor cells are stepped onto (m): R, and
                         // the margin of 1 to 2 fine cells by which they keep inside the top's edge (tileBuild)
  const PROBE = 0.25;    // camera probe radius (m), a little under the near plane
  const BUILDING = 1, LANDMARK = 2, LFINE = 3; // LFINE: a landmark's fine cells, near the floor

  function create(D, DSM, { cells = null } = {}) { // (cells: the landmarks' cells as the set-up's bake has them, cellsOut)
    const G = D.G, T = D.quays ? D.quays.raise(D.T) : D.T; // the ground as drawn: level up to a quay's wall
    let roomFloors = [], roomCol = null; // rooms inside a building (setRooms, below)
    const roomBids = new Set();
    const inland = D.inland || null; // inland water (inland.js): walkers stop at a channel's railing and a pond's edge
    // ---------------------------------------------------------- water (5 m, packed bits)
    const bytesOf = b => (typeof b === 'string' ? Uint8Array.from(atob(b), c => c.charCodeAt(0)) : b); // (bytes from game.bin, base64 from game.json)
    const wm = G.water, bytes = bytesOf(wm.bits);
    const isWaterCell = (r, c) => (bytes[(r * wm.nx + c) >> 3] >> (7 - ((r * wm.nx + c) & 7))) & 1;
    const x0 = DSM.x0, y1 = DSM.y1;
    // along a quay (quays.js) the water starts a few tens of centimetres short of the seawall's face,
    // not at the 5 m grid's bank
    const quays = D.quays || null;
    // landings past the frame (outposts.js: Queenstown's Walter Peak wharf): their own ground, water and walls
    const OP = window.OEOutposts && OEOutposts.list(G).length ? OEOutposts : null;
    function isWater(x, y) {
      if (OP && (x < x0 || y > y1 || x >= x0 + wm.nx * wm.cell || y <= y1 - wm.ny * wm.cell)) { const o = OP.at(G, x, y); if (o) return OP.water(o, x, y); }
      const q = quays && quays.water(x, y);
      if (q != null) return q;
      const c = Math.floor((x - x0) / wm.cell), r = Math.floor((y1 - y) / wm.cell);
      if (r < 0 || c < 0 || r >= wm.ny || c >= wm.nx) return true; // outside the model: open water or edge
      return !!isWaterCell(r, c);
    }
    // ---------------------------------------------------------- piers (2 m grid, deck height)
    // (on a grid over the piers' bounds alone, not the whole map's: the 2 m cells' rows and columns pc0, pr0 on; pierAt(k)
    // reads the deck at a 2 m cell index k, -99 for none)
    const pierRings = [...(D.P.piers || []).map((r, i) => [r.map(v => v / 10), D.pierZ ? D.pierZ[i] : G.pier_deck_m || 2.2]), // as drawn (world.js)
      ...(G.boardwalks || []).map(r => [r.map(v => v / 10), G.pier_deck_m || 2.2])]; // walkways over rocks and water
    let pc0 = 0, pr0 = 0, pier = null;
    if (pierRings.length) {
      let px0 = Infinity, px1 = -Infinity, py0 = Infinity, py1 = -Infinity;
      for (const [r] of pierRings) for (let k = 0; k < r.length; k += 2) { px0 = Math.min(px0, r[k]); px1 = Math.max(px1, r[k]); py0 = Math.min(py0, r[k + 1]); py1 = Math.max(py1, r[k + 1]); }
      pc0 = Math.max(0, Math.floor((px0 - x0) / DSM.cell) - 1); pr0 = Math.max(0, Math.floor((y1 - py1) / DSM.cell) - 1);
      const pc1 = Math.min(DSM.nx - 1, Math.floor((px1 - x0) / DSM.cell) + 1), pr1 = Math.min(DSM.ny - 1, Math.floor((y1 - py0) / DSM.cell) + 1);
      if (pc1 >= pc0 && pr1 >= pr0) {
        pier = { nx: pc1 - pc0 + 1, ny: pr1 - pr0 + 1, cell: DSM.cell, x0: x0 + pc0 * DSM.cell, y1: y1 - pr0 * DSM.cell };
        pier.data = new Float32Array(pier.nx * pier.ny).fill(-99);
        for (const [r, z] of pierRings) S.fillMax(pier, [r], z);
      }
    }
    const pierAt = k => {
      if (!pier) return -99;
      const c = k % DSM.nx - pc0, r = Math.floor(k / DSM.nx) - pr0;
      return c < 0 || r < 0 || c >= pier.nx || r >= pier.ny ? -99 : pier.data[r * pier.nx + c];
    };
    // places walkers keep out of (a colony's rocks): a 2 m mask
    const nogo = (G.nogo || []).length ? { nx: DSM.nx, ny: DSM.ny, cell: DSM.cell, x0, y1, data: new Float32Array(DSM.nx * DSM.ny) } : null;
    for (const r of G.nogo || []) S.fillMax(nogo, [r.map(v => v / 10)], 1);
    // and a landmark's own water that the city's leaves out (a temple's moat, game.json "keep_off"),
    // at half a metre, as narrow as it is: a walker stops at its edge without a word
    const keepOff = (() => {
      const rings = (G.keep_off || []).map(r => r.map(v => v / 10));
      if (!rings.length) return null;
      let kx0 = Infinity, kx1 = -Infinity, ky0 = Infinity, ky1 = -Infinity;
      for (const r of rings) for (let k = 0; k < r.length; k += 2) { kx0 = Math.min(kx0, r[k]); kx1 = Math.max(kx1, r[k]); ky0 = Math.min(ky0, r[k + 1]); ky1 = Math.max(ky1, r[k + 1]); }
      const cell = 0.5, g = { nx: Math.ceil((kx1 - kx0) / cell) + 2, ny: Math.ceil((ky1 - ky0) / cell) + 2, cell, x0: kx0 - cell, y1: ky1 + cell };
      g.data = new Float32Array(g.nx * g.ny);
      for (const r of rings) S.fillMax(g, [r], 1);
      return (x, y) => {
        const c = Math.floor((x - g.x0) / cell), r = Math.floor((g.y1 - y) / cell);
        return c >= 0 && r >= 0 && c < g.nx && r < g.ny && g.data[r * g.nx + c] > 0;
      };
    })();
    // and the stair wells of the subway's entrances (the landmarks' ground clips marked "well": cities/shibuya/scramble.py
    // entrance), with WELL_PAD round their mouths. The paving is not drawn over a well and the station under it is not
    // built, so there is nothing there to stand on: the walking grid carried the street's level across the mouth, and
    // the guide stood on his ring in the air over the Shibuchika stair by Hachiko, the player beside him. A walker stops
    // at the head of the stair, as the crowd does (game.js WELLS); an entrance built through drops its mark
    const WELL_PAD = 0.3;
    const wells = ((D.LM && D.LM.clip) || []).filter(c => c.well && c.ring && c.ring.length >= 3).map(c => {
      const r = c.ring; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { r, x0: x0 - WELL_PAD, x1: x1 + WELL_PAD, y0: y0 - WELL_PAD, y1: y1 + WELL_PAD };
    });
    function inWell(x, y) {
      for (const w of wells) {
        if (x < w.x0 || x > w.x1 || y < w.y0 || y > w.y1) continue;
        const r = w.r; let inside = false;
        for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
          const [ax, ay] = r[i], [bx, by] = r[j];
          if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
          const ex = bx - ax, ey = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1)));
          if (Math.hypot(x - ax - ex * t, y - ay - ey * t) < WELL_PAD) return true;
        }
        if (inside) return true;
      }
      return false;
    }
    // ---------------------------------------------------------- strip surfaces (bridge decks, steps)
    const strips = window.OENavCells.strips(G);
    function stripUV(s, x, y) {
      const dx = x - s.origin[0], dy = y - s.origin[1];
      return [dx * s.axis[0] + dy * s.axis[1], -dx * s.axis[1] + dy * s.axis[0]];
    }
    function interp(us, zs, u) {
      if (u <= us[0]) return zs[0];
      for (let i = 1; i < us.length; i++) if (u <= us[i]) { const t = (u - us[i - 1]) / (us[i] - us[i - 1]); return zs[i - 1] + (zs[i] - zs[i - 1]) * t; }
      return zs[zs.length - 1];
    }
    function stripHeight(s, x, y) {
      const [u, v] = stripUV(s, x, y);
      if (Math.abs(v) > s.half_width || u < s.us[0] || u > s.us[s.us.length - 1]) return null;
      return interp(s.us, s.zs, u);
    }
    // ---------------------------------------------------------- landmark solids as height intervals per 2 m cell
    // (navcells.js; made in a Worker where there is one: game.js puts its result in D.navCells)
    // solid0: cell index -> [zmin, zmax, zmin, zmax, ...]; tops: mesh name -> Map(cell index -> top), for shading the surface model;
    // solidMeshes: the meshes that are solid, for the collision world's finer cells (below); paving: the highest
    // point in each PAVE cell of the paving a city drapes over its ground, which floorAt stands a walker on
    const NC = window.OENavCells, { paveKey } = NC;
    const RC = D.navCells && D.navCells.grid === `${DSM.nx}x${DSM.ny}` ? NC.unpack(D.navCells, D.LM, strips) : NC.raster(D.LM, strips, DSM, NC.unwalkedOf(G));
    D.navCells = null;
    const { solid0, tops, solidMeshes, paving, pavingHid, paveTri, hidTri } = RC;
    const slabs = new Map();  // the same as solid0 for the strips' slabs alone (the collision world's boxes for them)
    const cellOf = (x, y) => {
      const c = Math.floor((x - x0) / DSM.cell), r = Math.floor((y1 - y) / DSM.cell);
      return c < 0 || r < 0 || c >= DSM.nx || r >= DSM.ny ? -1 : r * DSM.nx + c;
    };
    // the ground under a walker is the ground that is drawn: the terrain tiles are a grid of
    // cells, each split from its south-west to its north-east corner (three.js PlaneGeometry),
    // so the walker stands on the same two triangles, never above or below them
    let tri = 0; // the last cell's triangle: its slope, rise over run
    // fine walking levels a city lays over the grid (game.json "patches": paving with its walls and
    // steps, every half metre, which the grid would smooth into slopes): the cell's own level, not
    // interpolated, so that a wall stays a wall and a riser a step. Where a slab stands over the
    // paving (a forecourt over a colonnade), "upper" holds the slab's level: the ground is the slab,
    // and the floor under it is walked too (floorAt, groundBelow)
    const int16 = s => { const b = bytesOf(s); return new Int16Array(b.buffer, b.byteOffset, b.length >> 1); };
    // (a hero level's drawn floor, "hero", only within the level's circle: its cells reach half a cell past it, and there
    // the guide stood 5.4 cm over the city's ground drawn beyond the Scramble's edge, issue 258)
    const patches = (G.patches || []).map(p => Object.assign({}, p, {
      z: int16(p.data), up: p.upper ? Object.assign({}, p.upper, { z: int16(p.upper.data) }) : null, x1: p.x0 + p.nx * p.cell, y1: p.y0 + p.ny * p.cell,
      circle: p.hero ? (G.hero || []).find(h => h.id === p.hero && h.at && h.r) || null : null }));
    // the patch's levels at (x, y): [the floor, the slab over it or null], or null off the patches
    function patchAt(x, y) {
      for (const p of patches) {
        if (x < p.x0 || y < p.y0 || x >= p.x1 || y >= p.y1) continue;
        if (p.circle && Math.hypot(x - p.circle.at[0], y - p.circle.at[1]) > p.circle.r) continue;
        const c = Math.floor((x - p.x0) / p.cell), r = Math.floor((y - p.y0) / p.cell), v = p.z[r * p.nx + c];
        if (v === -32768) continue;
        // (a smooth patch, "smooth": 1, holds a surface sampled at its cells' middles, not walls and risers: a hero level's
        // drawn ground, pipeline/hero_floor.py; read between the four nearest, as the triangles it was sampled on run)
        if (p.smooth) {
          const fx = (x - p.x0) / p.cell - 0.5, fy = (y - p.y0) / p.cell - 0.5, c0 = Math.floor(fx), r0 = Math.floor(fy), tx = fx - c0, ty = fy - r0;
          if (c0 >= 0 && r0 >= 0 && c0 + 1 < p.nx && r0 + 1 < p.ny) {
            const k = r0 * p.nx + c0, a = p.z[k], b = p.z[k + 1], d = p.z[k + p.nx], e = p.z[k + p.nx + 1];
            if (a !== -32768 && b !== -32768 && d !== -32768 && e !== -32768) return [((a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty) / 100, null];
          }
          return [v / 100, null];
        }
        const U = p.up, uc = U ? c - U.i0 : -1, ur = U ? r - U.j0 : -1;
        const u = U && uc >= 0 && ur >= 0 && uc < U.nx && ur < U.ny ? U.z[ur * U.nx + uc] : -32768;
        return [v / 100, u === -32768 ? null : u / 100];
      }
      return null;
    }
    // the floor under a slab at (x, y), or null where there is none
    function under(x, y) {
      if (!patches.length) return null;
      const h = patchAt(x, y);
      return h && h[1] !== null ? h[0] : null;
    }
    // the floors of the passages through a landmark (landmarks.json "passages" with floor: a road, a cycle
    // path or a footway mapped through the building, pipeline/landmark_passages.py): the bare-earth model
    // under a building is a guess (under the Rijksmuseum it dips 2 m), so in a passage's corridor the
    // ground is the passage's floor, level from one end to the other as the landmark draws it (issue #127),
    // and for PMARGIN either side of it: the hall the way runs through (the Rijksmuseum's aisles either side of
    // its cycle path), whose floor the landmark's cells stand on (ref, landmarkCells)
    const PMARGIN = 3.0, PG = 16, pgrid = new Map(), pkey = (cx, cy) => (cx + 32768) * 65536 + (cy + 32768);
    for (const pa of (D.LM && D.LM.passages) || []) {
      if (!pa.floor || !pa.pts || pa.pts.length < 2) continue;
      const hw = pa.w / 2 + PMARGIN;
      for (let i = 1; i < pa.pts.length; i++) {
        const [ax, ay, az] = pa.pts[i - 1], [bx, by, bz] = pa.pts[i], L = Math.hypot(bx - ax, by - ay);
        if (L < 1e-3) continue;
        const sgm = { ax, ay, az, bz, ex: (bx - ax) / L, ey: (by - ay) / L, L, hw };
        for (let cx = Math.floor((Math.min(ax, bx) - hw) / PG); cx <= Math.floor((Math.max(ax, bx) + hw) / PG); cx++)
          for (let cy = Math.floor((Math.min(ay, by) - hw) / PG); cy <= Math.floor((Math.max(ay, by) + hw) / PG); cy++) {
            const k = pkey(cx, cy), l = pgrid.get(k);
            if (l) l.push(sgm); else pgrid.set(k, [sgm]);
          }
      }
    }
    // the floor of a passage at (x, y), or null outside every passage's corridor
    function passageFloor(x, y) {
      if (!pgrid.size) return null;
      const l = pgrid.get(pkey(Math.floor(x / PG), Math.floor(y / PG)));
      if (!l) return null;
      let best = null, bd = Infinity;
      for (const s of l) {
        const dx = x - s.ax, dy = y - s.ay, u = dx * s.ex + dy * s.ey;
        if (u < -0.05 || u > s.L + 0.05) continue;
        const v = Math.abs(-dx * s.ey + dy * s.ex);
        if (v <= s.hw && v < bd) { bd = v; best = s.az + (s.bz - s.az) * Math.max(0, Math.min(1, u / s.L)); }
      }
      return best;
    }
    function terrain(x, y) {
      if (OP && (x < T.x0 || y > T.y1 || x >= T.x0 + T.nx * T.cell || y <= T.y1 - T.ny * T.cell)) { const o = OP.at(G, x, y); if (o) { const g = OP.ground(o, x, y); tri = g.slope; return g.z; } }
      if (patches.length) { const h = patchAt(x, y); if (h !== null) { tri = 0; return h[1] !== null ? h[1] : h[0]; } }
      if (pgrid.size) { const h = passageFloor(x, y); if (h !== null) { tri = 0; return h; } }
      return bare(x, y);
    }
    // the game's own ground at (x, y) as its tiles draw it, without the fine levels laid over it (a hero level's drawn floor,
    // a city's patches): what a hero level's paving is drawn over (game.js heroCover)
    function bare(x, y) {
      const c = Math.max(0, Math.min(T.nx - 1.001, (x - T.x0) / T.cell)), r = Math.max(0, Math.min(T.ny - 1.001, (T.y1 - y) / T.cell));
      const c0 = c | 0, r0 = r | 0, fc = c - c0, fr = r - r0, i = r0 * T.nx + c0, D = T.data;
      const a = D[i], b = D[i + 1], d = D[i + T.nx], e = D[i + T.nx + 1];
      if (fc + fr <= 1) { tri = Math.hypot(b - a, d - a) / T.cell; return a + fc * (b - a) + fr * (d - a); }
      tri = Math.hypot(e - d, e - b) / T.cell;
      return e + (1 - fc) * (d - e) + (1 - fr) * (b - e);
    }
    // the ground at (x, y) as seen from height z: under a slab that stands above z, the floor under it
    function terrainBelow(x, y, z) { const t = terrain(x, y), u = under(x, y); return u !== null && t > z ? u : t; }
    // the underside of a slab over a walker at height z at (x, y) (the patch's "clear_m" over its floor), or null
    // low ceilings along a line a landmark gives (landmarks.json "ceilings": [{pts: [[x, y, z], ...],
    // half_width, clear_m}]: a tunnel of torii, whose lintels stand clear_m over the path), so that the
    // camera stays under them; in 16 m cells of their segments
    const ceilSegs = [], ceilGrid = new Map(), CG = 16, ckey = (cx, cy) => cx * 65536 + cy;
    for (const c of (D.LM && D.LM.ceilings) || []) for (let i = 1; i < c.pts.length; i++) {
      const a = c.pts[i - 1], b = c.pts[i], k = ceilSegs.push({ a, b, hw: c.half_width, clear: c.clear_m }) - 1;
      for (let cx = Math.floor((Math.min(a[0], b[0]) - c.half_width) / CG); cx <= Math.floor((Math.max(a[0], b[0]) + c.half_width) / CG); cx++)
        for (let cy = Math.floor((Math.min(a[1], b[1]) - c.half_width) / CG); cy <= Math.floor((Math.max(a[1], b[1]) + c.half_width) / CG); cy++) {
          const g = ceilGrid.get(ckey(cx, cy)); if (g) g.push(k); else ceilGrid.set(ckey(cx, cy), [k]);
        }
    }
    function lineCeiling(x, y, z) {
      const g = ceilGrid.get(ckey(Math.floor(x / CG), Math.floor(y / CG)));
      if (!g) return null;
      let best = null;
      for (const k of g) {
        const { a, b, hw, clear } = ceilSegs[k], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / L2));
        if (Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y) > hw) continue;
        const h = a[2] + (b[2] - a[2]) * t + clear;
        if (h > z + 0.5 && (best === null || h < best)) best = h;
      }
      return best;
    }
    function ceilingAt(x, y, z) {
      for (const p of patches) {
        if (!p.up || x < p.x0 || y < p.y0 || x >= p.x1 || y >= p.y1) continue;
        const h = patchAt(x, y);
        return h && h[1] !== null && h[1] > z + 0.5 ? h[0] + (p.clear_m || 2.2) : null;
      }
      return ceilSegs.length ? lineCeiling(x, y, z) : null;
    }
    // is (x, y, z) inside the body of a slab over a patch, from its soffit to its top (with the camera probe's radius)?
    const upperSlabs = patches.filter(p => p.up);
    function inSlab(x, y, z) {
      for (const p of upperSlabs) {
        if (x < p.x0 || y < p.y0 || x >= p.x1 || y >= p.y1) continue;
        const h = patchAt(x, y);
        return !!h && h[1] !== null && z > h[0] + (p.clear_m || 2.2) - PROBE && z < h[1] + PROBE;
      }
      return false;
    }
    const slope = (x, y) => (terrain(x, y), tri);
    // land beside the water: there the ground drawn goes down the bank (a quay wall, a moat's
    // stone side, a beach) to the bottom modelled under the water, and a walker stops at the
    // waterline or at the top of a bank too steep to walk
    const WATERLINE = 0.1, BANK = 0.84; // m above the water; tan 40°
    const shore = new Uint8Array(wm.nx * wm.ny);
    for (let r = 0; r < wm.ny; r++) for (let c = 0; c < wm.nx; c++) {
      if (isWaterCell(r, c)) continue;
      for (let i = -1; i <= 1 && !shore[r * wm.nx + c]; i++) for (let j = -1; j <= 1; j++) {
        const rr = r + i, cc = c + j;
        if (rr >= 0 && cc >= 0 && rr < wm.ny && cc < wm.nx && isWaterCell(rr, cc)) { shore[r * wm.nx + c] = 1; break; }
      }
    }
    function onShore(x, y) {
      const c = Math.floor((x - x0) / wm.cell), r = Math.floor((y1 - y) / wm.cell);
      return r >= 0 && c >= 0 && r < wm.ny && c < wm.nx && shore[r * wm.nx + c] === 1;
    }
    // can the ground at (x, y) be stood on? null if so, else why not ('water', or 'bank' at the top of a steep one)
    function offGround(x, y) {
      if (isWater(x, y)) return 'water';
      if (!onShore(x, y)) return null;
      if (terrain(x, y) < WATERLINE) return 'water';
      return slope(x, y) > BANK ? 'bank' : null;
    }
    // ---------------------------------------------------------- strips fitted to their banks
    // A deck drawn from a mapped outline (an Amsterdam canal bridge) can end short of the quay the
    // 5 m water mask draws, leaving a metre or four of water between them, or end below the ground
    // where the bank rises to meet it. Each end over the water is carried on along the axis to the
    // first firm ground within 12 m, sloping to the quay's height (an approach, drawn by game.js);
    // and where the ground under the deck stands up to a step above it, the deck is raised to it, so
    // that a walker there is on the deck (and passes what stands under it) and not on the ground
    const approaches = [];
    const along = (s, u) => [s.origin[0] + s.axis[0] * u, s.origin[1] + s.axis[1] * u];
    const firm = (s, u) => !offGround(...along(s, u)); // (down the middle, where the walk across goes)
    for (const s of strips) {
      if (s.drape || s.us.length < 2) continue; // steps laid over the ground: as given
      let us = s.us.slice(), zs = s.zs.slice();
      const u0 = us[0], u1 = us[us.length - 1];
      for (const end of [-1, 1]) {
        const ue = end < 0 ? u0 : u1;
        const ze = end < 0 ? zs[0] : zs[zs.length - 1];
        // firm ground straight off the end, level with it (the strip's slab, in 2 m cells, reaches a little past its end)
        if ([0.05, 0.15, 0.3, 0.5, 0.75, 1, 1.25].every(d => firm(s, ue + end * d)) && Math.abs(terrain(...along(s, ue + end * 0.5)) - ze) < 0.25) continue;
        let reach = null, zq = 0;
        for (let d = 0.5; d <= 12 && reach == null; d += 0.5) {
          const u = ue + end * d;
          if (!firm(s, u) || !firm(s, u + end)) continue;
          const z = terrain(...along(s, u));
          if (Math.abs(z - ze) <= 0.25 * d + 0.3) { reach = u; zq = z; } // no steeper than 1 in 4 (else the top of the bank is further on)
        }
        if (reach == null) continue; // a deck high over the bank (the Harbour Bridge): as given
        if (end < 0) { us.unshift(reach); zs.unshift(zq); } else { us.push(reach); zs.push(zq); }
        approaches.push({ strip: s, from: ue, to: reach, z0: ze, z1: zq });
      }
      // the ground under the deck, a little above it: the deck there is at the ground's height
      const n = Math.max(2, Math.ceil((us[us.length - 1] - us[0]) / 0.5) + 1), ru = [], rz = [];
      let raised = false;
      for (let i = 0; i < n; i++) {
        const u = us[0] + (us[us.length - 1] - us[0]) * i / (n - 1), z = interp(us, zs, u);
        let g = -Infinity;
        for (const f of [0, 0.6, -0.6]) {
          const v = f * s.half_width, x = s.origin[0] + s.axis[0] * u - s.axis[1] * v, y = s.origin[1] + s.axis[1] * u + s.axis[0] * v;
          if (!offGround(x, y)) g = Math.max(g, terrain(x, y));
        }
        ru.push(u); rz.push(g > z - 0.05 && g < z + STEP ? (raised = true, g + 0.05) : z);
      }
      if (raised) { us = ru; zs = rz; }
      s.us = us; s.zs = zs; s.profile = us.map((u, i) => [u, zs[i]]);
    }
    // each strip's bounds, and the strips by 64 m cell: a point asks only those it can be on
    // (Amsterdam has more than two hundred bridge decks)
    const SC = 64, stripGrid = new Map(), noStrips = [], skey = (cx, cy) => (cx + 32768) * 65536 + (cy + 32768);
    for (const s of strips) {
      const u0 = s.us[0], u1 = s.us[s.us.length - 1], w = s.half_width, xs = [], ys = [];
      for (const u of [u0, u1]) for (const v of [-w, w]) { xs.push(s.origin[0] + s.axis[0] * u - s.axis[1] * v); ys.push(s.origin[1] + s.axis[1] * u + s.axis[0] * v); }
      s.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      for (let cx = Math.floor(s.box[0] / SC); cx <= Math.floor(s.box[2] / SC); cx++) for (let cy = Math.floor(s.box[1] / SC); cy <= Math.floor(s.box[3] / SC); cy++) {
        const k = skey(cx, cy);
        if (!stripGrid.has(k)) stripGrid.set(k, []);
        stripGrid.get(k).push(s);
      }
    }
    const stripsAt = (x, y) => stripGrid.get(skey(Math.floor(x / SC), Math.floor(y / SC))) || noStrips;
    // slabs: solid from (surface - thickness) to the surface. A cell's slab tops out at the lowest point of the
    // surface inside it, so that on a steep one (steps, an escalator) the cell ahead never stands above the knee;
    // and a cell another strip climbs through from below the knee (a flight of steps coming up beside a
    // footbridge's deck) has no slab of the higher one, which would stand across the top steps
    const off = [-0.475, -0.2375, 0, 0.2375, 0.475], inCell = off.flatMap(a => off.map(b => [a * DSM.cell, b * DSM.cell]));
    const climbedThrough = (s, x, y, z) => stripsAt(x, y).some(o => o !== s && inCell.some(([dx, dy]) => { const q = stripHeight(o, x + dx, y + dy); return q != null && q < z - KNEE; }));
    for (const s of strips) {
      const th = s.thickness || 3;
      const r0 = Math.max(0, Math.floor((y1 - s.box[3]) / DSM.cell)), r1 = Math.min(DSM.ny - 1, Math.ceil((y1 - s.box[1]) / DSM.cell));
      const c0 = Math.max(0, Math.floor((s.box[0] - x0) / DSM.cell)), c1 = Math.min(DSM.nx - 1, Math.ceil((s.box[2] - x0) / DSM.cell));
      for (let r = r0; r <= r1; r++) {
        const y = y1 - (r + 0.5) * DSM.cell;
        for (let c = c0; c <= c1; c++) {
          const x = x0 + (c + 0.5) * DSM.cell;
          let z = stripHeight(s, x, y);
          if (z == null) continue;
          for (const [dx, dy] of inCell) { const q = stripHeight(s, x + dx, y + dy); if (q != null && q < z) z = q; }
          if (climbedThrough(s, x, y, z)) continue;
          const k = r * DSM.nx + c;
          for (const M of [solid0, slabs]) { if (M.addPair) { M.addPair(k, z - th, z - 0.05); continue; } const l = M.get(k); if (l) l.push(z - th, z - 0.05); else M.set(k, [z - th, z - 0.05]); } // (solid0 may be packed: navcells.js flatMap)
        }
      }
    }
    // the height of a strip (not steps laid over the ground) whose edge (x, y) is no more than m metres outside, beside its length, or null
    function stripBeside(x, y, m) {
      const seen = new Set();
      for (const [dx, dy] of [[0, 0], [m, m], [-m, m], [m, -m], [-m, -m]]) for (const s of stripsAt(x + dx, y + dy)) {
        if (seen.has(s) || s.drape || s.mapped === false) continue;
        seen.add(s);
        const [u, v] = stripUV(s, x, y);
        if (u >= s.us[0] && u <= s.us[s.us.length - 1] && Math.abs(v) <= s.half_width + m) return interp(s.us, s.zs, u);
      }
      return null;
    }
    // ---------------------------------------------------------- landmark solids for the collision world
    // A walker meets a landmark's small things up close: a lantern, a shrine's ema rack, a statue's plinth,
    // the posts of a gate. In 2 m cells each of them would stand as a box up to 4 m across (and its roof,
    // widened by the cells' 0.3 m of height, would come down to head height), so nobody could walk up to
    // it. So the parts of the meshes a walker can reach, up to BAND over the floor beneath them, are laid
    // into FINE cells, each cell's heights split where there is room between them (a lantern's roof over
    // the paving, the eaves over a step), and the cells merged into rectangles; what stands higher (a
    // tower's top, a bridge's arch) keeps the 2 m cells, which the helicopter and the camera meet. Paving
    // that lies on the floor is left to the floor; a flat top above it (a gate's stone base, a plinth) is
    // read in whole, and where it is FLOOR_M2 or more and reaches a cell round each of its cells (a base, a
    // porch, not an offering box, a bench or a rail) those cells are a floor (tileFloor): a walker within a
    // step of it stands on it (floorAt). Only the cells with sides or edges in them are boxes.
    // The fine cells cost seconds in a city of temples, so they are built a TILE at a time: the triangles
    // are sorted into tiles here, and a tile is laid into the collision world the first time anything
    // asks about a box that touches it (col.need), or ahead of the walker a few milliseconds a frame
    // (prefetch). Returns the 2 m cells (index -> [zlo, zhi, ...]).
    const FINE = 0.25, BAND = 3.5, GAP = 0.4, MZ = 0.1, SAMPLE = 0.22, FLAT = 0.25, TILE = 32, FLOOR_M2 = 2.0;
    const MARGIN = 1, APRON = 8; // in cells: a floor cell's margin, and the apron round a tile that it reads (2 m, so
    // that anything smaller than FLOOR_M2 across a tile's edge is seen whole)
    const FNX = DSM.nx * Math.round(DSM.cell / FINE), TPC = Math.round(TILE / FINE); // fine cells a row; and a tile's side
    // the doorways (game.json "doorways" and each door's "frames": [{a: [x, y], b: [x, y], t, z0, z1, top}]: the opening's two jambs' faces on the
    // wall's middle line, the wall's thickness, the sill, the head and the wall's top), each with its frame along and
    // across the wall; and whether a point is in one's zone, where its own boxes stand for the wall (below)
    const DOOR_EXT = 0.6, DOOR_PAD = 0.3;
    const doorways = [...(G.doorways || []), ...(G.doors || []).flatMap(d => d.frames || [])].map(d => {
      const dx = d.b[0] - d.a[0], dy = d.b[1] - d.a[1], len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
      const t = d.t || 0.2, top = d.top ?? d.z1 + 0.5, r = len / 2 + DOOR_EXT + t / 2 + DOOR_PAD;
      return { a: d.a, ux, uy, nx: -uy, ny: ux, len, t, z0: d.z0, z1: d.z1, top, cx: d.a[0] + dx / 2, cy: d.a[1] + dy / 2, r };
    });
    const doorZone = (x, y, z) => {
      for (const d of doorways) {
        if (Math.abs(x - d.cx) > d.r || Math.abs(y - d.cy) > d.r || z < d.z0 + 0.12 || z > d.top + 0.3) continue; // (the sill and the floor stay)
        const px = x - d.a[0], py = y - d.a[1], s = px * d.ux + py * d.uy, v = px * d.nx + py * d.ny;
        if (s >= -DOOR_EXT && s <= d.len + DOOR_EXT && Math.abs(v) <= d.t / 2 + DOOR_PAD) return true;
      }
      return false;
    };
    const TNX = Math.ceil(DSM.nx * DSM.cell / TILE), TNY = Math.ceil(DSM.ny * DSM.cell / TILE);
    const tileTris = new Map(); // tile index -> [[A, B, C], ...]: the triangles (or their parts) the tile's fine cells take
    let landmarkCoarse = null; // (the 2 m cells as landmarkCells made them, for the bake: cellsOut)
    const tileDone = new Uint8Array(TNX * TNY); // 0 not built, 1 being built, 2 built
    const pool = [];
    const tileFloor = new Map(); // tile index -> the highest landmark floor within FOOT of each fine cell, lowest and highest ([2 * cell])
    let fineBoxes = 0, fineMs = 0, startMs = 0; // boxes laid so far, the time the tiles took, the time sorting took
    // the floor under a point of a landmark: the ground, a strip, a pier, or the roof of a building drawn as
    // published, solid from the ground up (a landmark on a roof: SHIBUYA SKY's deck and its channels, whose
    // fences, newels and glass stood as 2 m cells over the escalators' ends, so that no one could step on).
    // Not the surface model's roofs: they include the measured solids a landmark draws instead, the temple
    // halls' own roofs in Kyoto, which would lay whole roofs into the fine cells; nor a canopy or a building
    // over a road, which stand clear of the ground (col holds the buildings drawn by now)
    // (the buildings' prisms by the strips' 64 m cells, gathered once and only where a strip is: a roof is
    // read only by a strip, below, and building the whole collision grid twice for it cost a start 0.6 s)
    const roofs = [];
    let roofCells = null;
    const roofCellsOf = () => {
      roofCells = new Map();
      const b = [0, 0, 0, 0];
      for (let p = 0, n = col.count; p < n; p++) {
        if (col.tagOf(p) !== BUILDING) continue;
        col.boxOf(p, b);
        for (let cx = Math.floor(b[0] / SC); cx <= Math.floor(b[2] / SC); cx++) for (let cy = Math.floor(b[1] / SC); cy <= Math.floor(b[3] / SC); cy++) {
          const k = skey(cx, cy);
          if (!stripGrid.has(k)) continue;
          const l = roofCells.get(k); if (l) l.push(p); else roofCells.set(k, [p]);
        }
      }
      return roofCells;
    };
    const roofUnder = (x, y, g) => {
      roofs.length = 0;
      const l = (roofCells || roofCellsOf()).get(skey(Math.floor(x / SC), Math.floor(y / SC)));
      if (l) for (const p of l) if (col.inside(p, x, y)) roofs.push(p);
      if (!roofs.length) return g;
      roofs.sort((a, b) => col.zloOf(a) - col.zloOf(b));
      let h = g;
      for (const p of roofs) if (col.zloOf(p) <= h + 1.0 && col.zhiOf(p) > h) h = col.zhiOf(p);
      return h;
    };
    // the roof over the ground at a point, read on a 0.25 m grid and kept (the pieces by a strip and the points a
    // step round each read the same few metres over and over)
    const roofMemo = new Map();
    const roofAt = (x, y) => {
      const qx = Math.round(x * 4), qy = Math.round(y * 4), k = (qx + 4194304) * 8388608 + (qy + 4194304);
      let h = roofMemo.get(k);
      if (h === undefined) { const X = qx / 4, Y = qy / 4; h = roofUnder(X, Y, terrain(X, Y)); roofMemo.set(k, h); }
      return h;
    };
    // (only by a strip laid over a building's roof, an escalator or a stair on a roof, so that the landmarks
    // everywhere else are read as they always were)
    const roofStrip = new Map();
    const onRoof = s => {
      if (!roofStrip.has(s)) { const x = (s.box[0] + s.box[2]) / 2, y = (s.box[1] + s.box[3]) / 2, g = terrain(x, y); roofStrip.set(s, roofUnder(x, y, g) > g + 3); }
      return roofStrip.get(s);
    };
    let roofBoxes = null; // (the strips on a roof, each box EDGE + 2 m wider: none in most cities, two in Shibuya)
    const roofy = (x, y) => (roofBoxes || (roofBoxes = strips.filter(onRoof).map(s => [s.box[0] - EDGE - 2, s.box[1] - EDGE - 2, s.box[2] + EDGE + 2, s.box[3] + EDGE + 2])))
      .some(b => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]);
    // (the floor under what is read, up to zc: a bench on Circular Quay's platform stands under the roof walked on
    // from the lookout, and read against the roof over it, it was paving under the floor and no one's wall, issue 399)
    const ref = (x, y, zc = Infinity) => {
      let h = terrain(x, y);
      if (roofy(x, y)) { const q = roofAt(x, y); if (q <= zc) h = Math.max(h, q); }
      for (const s of stripsAt(x, y)) { const q = stripHeight(s, x, y); if (q != null && q > h && q <= zc) h = q; }
      const k = cellOf(x, y);
      if (k >= 0) { const q = pierAt(k); if (q > h && q <= zc) h = q; }
      return h;
    };
    // the floor a walker beside a point may stand on: the floor under it, or a strip's within a 2 m cell of it, up
    // to 3 m over that (a wall beside a raised floor, a tower's beside the loggia it flanks, is laid into fine cells
    // up to BAND over that floor, so that its 2 m cells do not come down to the head of someone on it; not a
    // bridge's deck high over the ground beside it)
    const EDGE = DSM.cell * Math.SQRT2 + 0.6;
    const refBeside = (x, y, h0, zlo = -Infinity) => {
      let h = h0;
      for (const s of stripsAt(x, y)) {
        const [u, v] = stripUV(s, x, y);
        const m = onRoof(s) ? EDGE : DSM.cell, e = onRoof(s) ? EDGE : 1.5;
        if (Math.abs(v) > s.half_width + m || u < s.us[0] - m || u > s.us[s.us.length - 1] + m) continue;
        const q = interp(s.us, s.zs, u);
        // (and whatever stands near its edge, however high it is over the ground: a balustrade, a lift's shaft
        // against a deck's end, issue 265, whose 2 m cells reached onto the deck; within 1.5 m of its outline, and
        // by a strip on a roof within EDGE, a 2 m cell's diagonal and half a wall's piece (landmarkCells), so that
        // no 2 m cell of it reaches the strip)
        const edge = Math.abs(v) <= s.half_width + e && u >= s.us[0] - e && u <= s.us[s.us.length - 1] + e;
        if (q > h && (q < h0 + 3.0 || edge)) h = q;
      }
      // (and a roof a step away, up to 12 m over the floor under it, or any roof that what is read stands on: the
      // glass, rails and coping along the edge of a deck over a channel cut into it, SHIBUYA SKY's, stand on the
      // deck, not on the channel's floor 9 m down or the street 227 m down past the facade)
      if (roofy(x, y)) for (const [dx, dy] of NEAR) {
        const q = roofAt(x + dx, y + dy);
        if (q > h && (q < h0 + 12.0 || zlo >= q - 0.5)) h = q;
      }
      return h;
    };
    const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];
    // a triangle's points every `step` metres at most, each passed to fn(x, y, z): rows parallel to its
    // longest edge, so that a long thin triangle (a post's side, a ridge) costs its area, not its length squared
    const seg = (P, Q, step, fn) => { const n = Math.max(1, Math.ceil(Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]) / step));
      for (let j = 0; j <= n; j++) { const t = j / n; fn(P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t, P[2] + (Q[2] - P[2]) * t); } };
    function sample(A, B, C, step, fn, fill = true, fnIn = fn) {
      const ab = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), bc = Math.hypot(C[0] - B[0], C[1] - B[1], C[2] - B[2]), ca = Math.hypot(A[0] - C[0], A[1] - C[1], A[2] - C[2]);
      if (ab < bc || ab < ca) { if (bc >= ca) [A, B, C] = [B, C, A]; else [A, B, C] = [C, A, B]; } // AB the longest
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, area2 = Math.hypot(nx, ny, nz);
      // a flat one (|nz| > 0.95, the top of a stone base) by its edges, and its inside, if `fill`, to fnIn
      if (area2 > 0 && Math.abs(nz) > 0.95 * area2) { seg(A, B, step, fn); seg(B, C, step, fn); seg(C, A, step, fn); if (!fill) return; fn = fnIn; }
      const L = Math.max(ab, 1e-9), h = area2 / L, rows = Math.max(1, Math.ceil(h / step)); // C's distance from AB
      for (let i = 0; i <= rows; i++) {
        const t = i / rows;
        seg([A[0] + vx * t, A[1] + vy * t, A[2] + vz * t], [B[0] + (C[0] - B[0]) * t, B[1] + (C[1] - B[1]) * t, B[2] + (C[2] - B[2]) * t], step, fn);
      }
    }
    // the part of polygon P (points [x, y, z]) on the side of axis `ax` (0 x, 1 y, 2 z) where sign * (p[ax] - v) <= 0
    function clip(P, ax, v, sign) {
      const out = [];
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length], da = sign * (a[ax] - v), db = sign * (b[ax] - v);
        if (da <= 0) out.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
      }
      return out;
    }
    const fan = Q => Q.length < 3 ? [] : Q.slice(1, -1).map((_, i) => [Q[0], Q[i + 1], Q[i + 2]]);
    const cpush = (M, k, lo, hi) => { const l = M.get(k); if (l) l.push(lo, hi); else M.set(k, [lo, hi]); };
    // the landmarks' cells for the bake, and back from it: the 2 m cells, each triangle once (its points and what it is) and
    // each tile's triangles by their numbers (one triangle is in every tile its apron touches), packed in one binary, carried
    // in the bake as a base64 string. As JSON numbers and arrays they were 9 MB, and parsing them took a phone's heap 49 MB
    // higher (tools/mem_check.js, #275); one string costs its own size. A point in whole centimetres (as the packs' are) is
    // an int32 of centimetres, which reads back to the same number; one that is not (a piece cut from a triangle) is
    // NOCM there and its value in full in the list of the others, in order
    const NOCM = -2147483648;
    function cellsOut() {
      const ids = new Map(), tris = [];
      for (const l of tileTris.values()) for (const T of l) if (!ids.has(T)) { ids.set(T, tris.length); tris.push(T); }
      const co = [...landmarkCoarse], nV = co.reduce((n, [, l]) => n + l.length, 0), tiles = [...tileTris], nR = tiles.reduce((n, [, l]) => n + l.length, 0);
      const pts = new Int32Array(9 * tris.length), extra = [];
      tris.forEach((T, t) => { for (let i = 0; i < 9; i++) { const v = T[i / 3 | 0][i % 3], k = Math.round(v * 100); if (k / 100 === v && k !== NOCM) pts[9 * t + i] = k; else { pts[9 * t + i] = NOCM; extra.push(v); } } });
      const size = 6 * 4 + co.length * 8 + nV * 8 + pts.length * 4 + extra.length * 8 + tris.length * 9 + tiles.length * 8 + nR * 4;
      const dv = new DataView(new ArrayBuffer(size)); let o = 0;
      const i32 = v => { dv.setInt32(o, v, true); o += 4; }, u32 = v => { dv.setUint32(o, v, true); o += 4; }, f64 = v => { dv.setFloat64(o, v, true); o += 8; }, u8 = v => { dv.setUint8(o, v); o += 1; };
      for (const v of [co.length, nV, tris.length, extra.length, tiles.length, nR]) u32(v);
      for (const [k, l] of co) { i32(k); u32(l.length); }
      for (const [, l] of co) for (const v of l) f64(v);
      for (const v of pts) i32(v);
      for (const v of extra) f64(v);
      for (const T of tris) { f64(T.rl != null ? T.rl : NaN); u8((T.edges ? 1 : 0) | (T.check ? 2 : 0) | ((T.under || 0) << 2)); }
      for (const [k, l] of tiles) { i32(k); u32(l.length); }
      for (const [, l] of tiles) for (const T of l) i32(ids.get(T));
      const u = new Uint8Array(dv.buffer); let s = '';
      for (let a = 0; a < u.length; a += 0x8000) s += String.fromCharCode.apply(null, u.subarray(a, a + 0x8000));
      return btoa(s);
    }
    function cellsIn(b64) {
      const bin = atob(b64), u = new Uint8Array(bin.length);
      for (let a = 0; a < bin.length; a++) u[a] = bin.charCodeAt(a);
      const dv = new DataView(u.buffer); let o = 0;
      const i32 = () => { const v = dv.getInt32(o, true); o += 4; return v; }, u32 = () => { const v = dv.getUint32(o, true); o += 4; return v; }, f64 = () => { const v = dv.getFloat64(o, true); o += 8; return v; }, u8 = () => dv.getUint8(o++);
      const [nC, , nT, nE, nTi] = [u32(), u32(), u32(), u32(), u32(), u32()];
      const ck = [], cl = []; for (let i = 0; i < nC; i++) { ck.push(i32()); cl.push(u32()); }
      const coarse = new Map(); for (let i = 0; i < nC; i++) { const l = []; for (let j = 0; j < cl[i]; j++) l.push(f64()); coarse.set(ck[i], l); }
      const pts = new Int32Array(9 * nT); for (let i = 0; i < pts.length; i++) pts[i] = i32();
      const extra = []; for (let i = 0; i < nE; i++) extra.push(f64());
      let e = 0; const tris = [];
      for (let t = 0; t < nT; t++) { const P = []; for (let i = 0; i < 9; i++) { const k = pts[9 * t + i]; P.push(k === NOCM ? extra[e++] : k / 100); } tris.push([P.slice(0, 3), P.slice(3, 6), P.slice(6, 9)]); }
      for (const T of tris) { const rl = f64(), f = u8(); if (f & 1) T.edges = true; if (!Number.isNaN(rl)) T.rl = rl; if (f >> 2) T.under = f >> 2; if (f & 2) T.check = true; }
      const tk = [], tc = []; for (let i = 0; i < nTi; i++) { tk.push(i32()); tc.push(u32()); }
      for (let i = 0; i < nTi; i++) { const l = []; for (let j = 0; j < tc[i]; j++) l.push(tris[i32()]); tileTris.set(tk[i], l); }
      return coarse;
    }
    function landmarkCells(meshes, slabs) {
      const coarse = new Map(slabs);
      // a triangle within reach of a strip on a roof, cut into pieces no longer than 2 m (a coarse cell), each read on its own: a long
      // one is read at its middle, and the outer glass along SHIBUYA SKY's channel and its fence's top rail, their
      // middles a step too far from the escalator's head, stood as 2 m cells over the head, so no one could step on
      // (a piece is cut while its bounds come within reach of either end of a strip on a roof, where one steps on
      // and off; the rest, the deck's floor and the flights' sides, is read whole, as before)
      let ends = null;
      const endsOf = () => strips.filter(onRoof).flatMap(s => [s.us[0], s.us[s.us.length - 1]].map(u => {
        const r = s.half_width + EDGE + 2, x = s.origin[0] + s.axis[0] * u, y = s.origin[1] + s.axis[1] * u;
        return [x - r, y - r, x + r, y + r];
      }));
      const nearT = T => {
        const x0 = Math.min(T[0][0], T[1][0], T[2][0]), x1 = Math.max(T[0][0], T[1][0], T[2][0]), y0 = Math.min(T[0][1], T[1][1], T[2][1]), y1 = Math.max(T[0][1], T[1][1], T[2][1]);
        return (ends || (ends = endsOf())).some(b => x1 >= b[0] && x0 <= b[2] && y1 >= b[1] && y0 <= b[3]);
      };
      // (nor a level piece, a floor or the top of a coping: read at its middle it is where it is)
      const flat = T => Math.max(T[0][2], T[1][2], T[2][2]) - Math.min(T[0][2], T[1][2], T[2][2]) < 0.05;
      function nearStrip(P) {
        if (!nearT(P)) return [P];
        const out = [], cut = T => {
          const e = [0, 1, 2].map(i => Math.hypot(T[(i + 1) % 3][0] - T[i][0], T[(i + 1) % 3][1] - T[i][1], T[(i + 1) % 3][2] - T[i][2]));
          const i = e.indexOf(Math.max(...e));
          if (e[i] <= 2.0 || flat(T) || !nearT(T)) { out.push(T); return; }
          const a = T[i], b = T[(i + 1) % 3], c = T[(i + 2) % 3], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
          cut([a, m, c]); cut([m, b, c]);
        };
        cut(P);
        return out;
      }
      // the 2 m cells, one interval per mesh and cell as before
      function toCoarse(tris) {
        const mine = new Map();
        for (const [A, B, C] of tris) sample(A, B, C, 1.0, (x, y, z) => {
          const k = cellOf(x, y);
          if (k < 0) return;
          const q = mine.get(k);
          if (q) { if (z < q[0]) q[0] = z; if (z > q[1]) q[1] = z; } else mine.set(k, [z, z]);
        });
        for (const [k, q] of mine) cpush(coarse, k, q[0] - 0.3, q[1] + 0.3);
      }
      for (const m of meshes) {
        const p = m.position, idx = m.index, up = [], noFloor = ((D.LM.materials || {})[m.material] || {}).floor === false;
        for (let t = 0; t < idx.length; t += 3) for (const P of nearStrip([idx[t], idx[t + 1], idx[t + 2]].map(i => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]))) {
          const zlo = Math.min(P[0][2], P[1][2], P[2][2]), zhi = Math.max(P[0][2], P[1][2], P[2][2]);
          const cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3;
          const zf = zlo + 0.3, rs = [ref(cx, cy, zf), ref(P[0][0], P[0][1], zf), ref(P[1][0], P[1][1], zf), ref(P[2][0], P[2][1], zf)];
          const rlo = Math.min(...rs);
          // (a flat top of a strip's mesh, drawn on past its outline at its level, is a floor as the strip is: the roof
          // over Circular Quay's viaduct beyond the station's rectangle, walked on from the lookout)
          const cont = m.claim && zhi - zlo < 0.05 && !noFloor && m.claim.some(s => zlo > Math.min(...s.zs) - 0.25 && zlo < Math.max(...s.zs) + 0.25);
          // (read beside its corners too: a soffit's wide flat triangle whose middle is metres from a flight of steps
          // rising past its edge was a 2 m cell over the landing, at the head of someone climbing, Shimbashi's)
          const zc = cont ? Infinity : Math.max(refBeside(cx, cy, Math.max(...rs), zlo), ...P.map((q, i) => refBeside(q[0], q[1], rs[i + 1], zlo))) + BAND;
          if (zlo >= zc) { up.push(P); continue; }
          if (zhi < rlo + FLAT) continue; // paving on the floor
          let below = [P];
          if (zhi > zc) { below = fan(clip(P, 2, zc, 1)); for (const q of fan(clip(P, 2, zc, -1))) up.push(q); }
          // a flat top is laid in whole only within a step of the floor, where a walker may stand on it; higher
          // (a counter, a beam, a ceiling) its edges stand for it, its sides being triangles of their own
          // (a material that says "floor": false is never stood on, however wide its top: an offering box)
          const fill = cont || (zhi <= Math.max(...rs) + STEP + 0.1 && !noFloor);
          // ... but where such a top is lower than a walker's head over the floor under it (a hall's floor raised a metre
          // over its stone podium, Yasaka's), with no room under it for one, it is solid through: by its edges alone a
          // walker that came in under it (or was set down there) stood with the floor drawn through the waist (each
          // point of it is asked, as tileBuild lays it, how high it stands over the floor there: tileBuild toUnder)
          // (and a floor it is laid as, where it stands over ground more than a step down: Yasaka's Honden floor,
          // level over ground that falls 3 m under it, a floor at its high end and no room under it at its low end)
          const under = !fill, check = fill && zhi > rlo + STEP + 0.1;
          for (const T of below) { // into the tiles it touches
            if (!fill) { T.edges = true; T.rl = rlo; } // (and the floor under it: a ceiling's height over that, ceilOver)
            if (under) T.under = noFloor ? 3 : 1;
            if (check) T.check = true;
            const AP = APRON * FINE; // (with the apron a tile reads round itself)
            const c0 = Math.max(0, Math.floor((Math.min(T[0][0], T[1][0], T[2][0]) - AP - x0) / TILE)), c1 = Math.min(TNX - 1, Math.floor((Math.max(T[0][0], T[1][0], T[2][0]) + AP - x0) / TILE));
            const r0 = Math.max(0, Math.floor((y1 - Math.max(T[0][1], T[1][1], T[2][1]) - AP) / TILE)), r1 = Math.min(TNY - 1, Math.floor((y1 - Math.min(T[0][1], T[1][1], T[2][1]) + AP) / TILE));
            for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const k = r * TNX + c, l = tileTris.get(k); if (l) l.push(T); else tileTris.set(k, [T]); }
          }
        }
        toCoarse(up);
      }
      return coarse;
    }
    // lay one tile's fine cells into the collision world: a generator that yields now and then, so that
    // prefetch() can spread a tile over frames; need() runs it to the end
    function* tileBuild(k) {
      // the tile and an apron of APRON cells round it (which decides which of its cells are floors), as a
      // W x W grid of fine cells, each with up to IV intervals
      const tris = tileTris.get(k) || [], tc = k % TNX, tr = Math.floor(k / TNX), AP = APRON * FINE;
      const xa = x0 + tc * TILE - AP, xb = x0 + (tc + 1) * TILE + AP, yb = y1 - tr * TILE + AP, ya = y1 - (tr + 1) * TILE - AP;
      const W = TPC + 2 * APRON, cA = tc * TPC - APRON, rA = tr * TPC - APRON, IV = 4;
      // (the grids come from a pool, a set a tile being built: prefetch can leave one part-way while need() builds another)
      const B = pool.pop() || { lo: new Float32Array(W * W * IV), hi: new Float32Array(W * W * IV), cnt: new Uint8Array(W * W), wall: new Uint8Array(W * W * IV),
        ins: new Uint8Array(W * W * IV), size: new Float32Array(W * W * IV), stack: new Int32Array(W * W), fLo: new Float32Array(W * W), fHi: new Float32Array(W * W) };
      const { lo, hi, cnt, wall, ins } = B;
      cnt.fill(0);
      // wall: 1 where a side or an edge reaches the interval, 0 for the inside of a flat top alone; ins: 1 where
      // the inside of a flat top does (the floors start there)
      let anyInside = false;
      const tStrips = strips.filter(st => st.box[0] <= xb && st.box[2] >= xa && st.box[1] <= yb && st.box[3] >= ya); // (most tiles have none)
      // a fine cell's heights: intervals no closer than GAP. What lies under a walkable strip (the stone of a
      // flight of steps, the edge of the platform it climbs to) is the strip's own slab: left out
      function toFine(x, y, z, inside = false) {
        const c = Math.floor((x - x0) / FINE) - cA, r = Math.floor((y1 - y) / FINE) - rA;
        if (c < 0 || r < 0 || c >= W || r >= W || c + cA < 0 || r + rA < 0 || c + cA >= FNX) return;
        if (tStrips.length) for (const s of stripsAt(x, y)) { const h = stripHeight(s, x, y); if (h != null && z <= h + 0.15 && z >= h - (s.thickness || 3) - 0.15) return; } // (not what stands on a floor further down, under a roof walked on)
        if (doorways.length && doorZone(x, y, z)) return; // (a doorway's own boxes stand there)
        const q = r * W + c, n = cnt[q], b = q * IV;
        if (inside) anyInside = true;
        for (let i = 0; i < n; i++) if (z >= lo[b + i] - GAP && z <= hi[b + i] + GAP) { if (z < lo[b + i]) lo[b + i] = z; if (z > hi[b + i]) hi[b + i] = z; if (inside) ins[b + i] = 1; else wall[b + i] = 1; return; }
        if (n < IV) { lo[b + n] = hi[b + n] = z; wall[b + n] = inside ? 0 : 1; ins[b + n] = inside ? 1 : 0; cnt[q] = n + 1; }
      }
      const toInside = (x, y, z) => toFine(x, y, z, true);
      // the inside of a flat top too high to step onto: a wall where a walker on the floor under it (the ground, a
      // strip, or a landmark's own top laid in this tile) has no room, once the tile's other triangles are in
      const unders = [];
      let underKind = 1;
      const toUnder = (x, y, z) => { unders.push(x, y, z, underKind === 3 ? 3 : 0); };
      const toCheck = (x, y, z) => { toInside(x, y, z); unders.push(x, y, z, 1); };
      let n = 0;
      for (const T of tris) {
        let Q = T; // the part of it over this tile
        if (Math.min(T[0][0], T[1][0], T[2][0]) < xa || Math.max(T[0][0], T[1][0], T[2][0]) > xb || Math.min(T[0][1], T[1][1], T[2][1]) < ya || Math.max(T[0][1], T[1][1], T[2][1]) > yb)
          Q = clip(clip(clip(clip(T, 0, xa - 0.01, -1), 0, xb + 0.01, 1), 1, ya - 0.01, -1), 1, yb + 0.01, 1);
        underKind = T.under || 0;
        for (const [A, B, C] of fan(Q)) sample(A, B, C, SAMPLE, toFine, !T.edges || !!T.under, T.under ? toUnder : T.check ? toCheck : toInside);
        if (++n % 64 === 0) yield;
      }
      // (a top too high to step onto from the ground under it is a floor all the same within a step of a strip beside
      // it: Circular Quay's roof drawn on past the end of the strip walked on it, which was laid by its edges alone)
      for (let i = 0; i < unders.length; i += 4) {
        if (unders[i + 3] !== 0) continue;
        const x = unders[i], y = unders[i + 1], z = unders[i + 2], g = ref(x, y, z + 0.3), gb = refBeside(x, y, g, z);
        if (gb > g + 0.01 && z <= gb + STEP + 0.1) { toInside(x, y, z); unders[i + 3] = 2; }
      }
      // (a floor is a wall too only where it is more than a step over the ground under it: one steps onto it; and
      // over a lower top with no room between them, it is the lower that is walled, the soffit under Circular Quay's
      // roof, a podium under a hall's floor: no one stands there, and the floor over it is walked. A top that is no
      // floor is a wall where a walker on the ground or a top under it has no room)
      for (let i = 0; i < unders.length; i += 4) {
        const x = unders[i], y = unders[i + 1], z = unders[i + 2], kind = unders[i + 3], floor = kind === 1 || kind === 2, g = ref(x, y, z + 0.3);
        if (floor ? kind === 1 && z > g + STEP + 0.1 && z < g + HEAD + 0.1 : z < g + HEAD + 0.1) { toFine(x, y, z); continue; }
        const c = Math.floor((x - x0) / FINE) - cA, r = Math.floor((y1 - y) / FINE) - rA;
        if (c < 0 || r < 0 || c >= W || r >= W) continue;
        const q = r * W + c, b = q * IV;
        for (let j = 0; j < cnt[q]; j++) {
          if (!(hi[b + j] < z - (floor ? STEP + 0.1 : GAP) && hi[b + j] > z - HEAD - 0.1)) continue;
          if (floor) wall[b + j] = 1; else { toFine(x, y, z); break; }
        }
      }
      unders.length = 0;
      // each cell's intervals in order of height, any that came to touch joined
      for (let q = 0; q < W * W; q++) {
        const m = cnt[q], b = q * IV;
        if (m < 2) continue;
        for (let i = 1; i < m; i++) for (let j = i; j > 0 && lo[b + j - 1] > lo[b + j]; j--) { // (insertion sort: a few at most)
          let t = lo[b + j]; lo[b + j] = lo[b + j - 1]; lo[b + j - 1] = t; t = hi[b + j]; hi[b + j] = hi[b + j - 1]; hi[b + j - 1] = t;
          t = wall[b + j]; wall[b + j] = wall[b + j - 1]; wall[b + j - 1] = t; t = ins[b + j]; ins[b + j] = ins[b + j - 1]; ins[b + j - 1] = t;
        }
        let o = 0;
        for (let i = 1; i < m; i++) if (lo[b + i] <= hi[b + o] + GAP) { if (hi[b + i] > hi[b + o]) hi[b + o] = hi[b + i]; wall[b + o] |= wall[b + i]; ins[b + o] |= ins[b + i]; } else { o++; lo[b + o] = lo[b + i]; hi[b + o] = hi[b + i]; wall[b + o] = wall[b + i]; ins[b + o] = ins[b + i]; }
        cnt[q] = o + 1;
      }
      yield;
      // the tops as areas: cells side by side whose tops are within SAME, joined; an area that runs to the
      // apron's edge, or is larger than a whole forecourt needs counting, is taken to be large
      const SAME = 0.06, topOf = (q, t) => { const b = q * IV; for (let j = 0, m = cnt[q]; j < m; j++) if (Math.abs(hi[b + j] - t) < SAME) return j; return -1; };
      const { size, stack } = B, seen = [];
      size.fill(0);
      // (only from the insides of flat tops: a floor is one of those)
      if (anyInside) for (let q0 = 0; q0 < W * W; q0++) for (let j0 = 0; j0 < cnt[q0]; j0++) {
        if (size[q0 * IV + j0] || !ins[q0 * IV + j0]) continue;
        const t = hi[q0 * IV + j0];
        let sp = 0, big = false;
        seen.length = 0;
        stack[sp++] = q0; size[q0 * IV + j0] = -1; seen.push(q0 * IV + j0);
        while (sp) {
          const q = stack[--sp], c = q % W, r = (q - c) / W;
          if (c === 0 || r === 0 || c === W - 1 || r === W - 1) big = true;
          for (let d = 0; d < 4; d++) {
            const cc = c + (d === 0) - (d === 1), rr = r + (d === 2) - (d === 3);
            if (cc < 0 || rr < 0 || cc >= W || rr >= W) continue;
            const nq = rr * W + cc, j = topOf(nq, t);
            if (j < 0 || size[nq * IV + j]) continue;
            size[nq * IV + j] = -1; seen.push(nq * IV + j); stack[sp++] = nq;
          }
        }
        const v = big ? Infinity : seen.length;
        for (const key of seen) size[key] = v;
      }
      yield;
      // a floor where its top's area is FLOOR_M2 or more and every cell within MARGIN has that top too (the
      // top reaches round it every way): its lowest and highest such top, for the tile and FOOT round it
      const minCells = FLOOR_M2 / (FINE * FINE), FR = Math.round(FOOT / FINE), fLo = B.fLo.fill(-Infinity), fHi = B.fHi.fill(-Infinity);
      if (anyInside) for (let r = APRON - FR; r < APRON + TPC + FR; r++) for (let c = APRON - FR; c < APRON + TPC + FR; c++) {
        const q = r * W + c;
        for (let i = 0, m = cnt[q]; i < m; i++) {
          const t = hi[q * IV + i];
          let floor = size[q * IV + i] >= minCells;
          for (let dr = -MARGIN; dr <= MARGIN && floor; dr++) for (let dc = -MARGIN; dc <= MARGIN && floor; dc++) if (topOf(q + dr * W + dc, t) < 0) floor = false;
          if (!floor) continue;
          if (fLo[q] === -Infinity || t < fLo[q]) fLo[q] = t;
          if (t > fHi[q]) fHi[q] = t;
        }
      }
      // ... spread over FOOT round it (a circle: along each row the half width the circle has that far from the middle row,
      // then down the columns), so that a walker's feet find it from where the body meets the top's edge. A square of
      // FOOT reached 1.27 m across its corners, and round Hachiko's planters and the bed behind him a walker stood on the
      // air up to a metre off their walls, on either tier (tools/tier_ground.js, December 2026)
      let any = false;
      if (anyInside) for (let q = 0; q < W * W && !any; q++) any = fHi[q] > -Infinity;
      let grid = null;
      if (any) {
        grid = new Float32Array(TPC * TPC * 2);
        const H = TPC + 2 * FR, half = [];
        for (let d = 0; d <= FR; d++) half.push(Math.floor(Math.sqrt(FR * FR - d * d) + 1e-9));
        const rows = [...new Set(half)].map(w => {
          const lo = new Float32Array(H * TPC), hi = new Float32Array(H * TPC);
          for (let r = 0; r < H; r++) for (let c = 0; c < TPC; c++) {
            const q = (r + APRON - FR) * W + c + APRON;
            let a = -Infinity, b = -Infinity;
            for (let d = -w; d <= w; d++) { if (fLo[q + d] > a) a = fLo[q + d]; if (fHi[q + d] > b) b = fHi[q + d]; }
            lo[r * TPC + c] = a; hi[r * TPC + c] = b;
          }
          return [w, lo, hi];
        });
        const rowOf = half.map(w => rows.find(R => R[0] === w));
        for (let r = 0; r < TPC; r++) for (let c = 0; c < TPC; c++) {
          let a = -Infinity, b = -Infinity;
          for (let d = -FR; d <= FR; d++) { const R = rowOf[Math.abs(d)], i = (r + FR + d) * TPC + c; if (R[1][i] > a) a = R[1][i]; if (R[2][i] > b) b = R[2][i]; }
          grid[2 * (r * TPC + c)] = a; grid[2 * (r * TPC + c) + 1] = b;
        }
      }
      tileFloor.set(k, grid);
      pool.push(B);
      // the tile's own cells, each interval [lo, hi] with sides or edges in it as a box (the inside of a flat
      // top is the floor's business, not a wall's)
      const cells = new Array(W * W);
      for (let r = APRON; r < APRON + TPC; r++) for (let c = APRON; c < APRON + TPC; c++) {
        const q = r * W + c, m = cnt[q], o = [];
        for (let i = 0; i < m; i++) if (wall[q * IV + i]) o.push(lo[q * IV + i], hi[q * IV + i]);
        if (o.length) cells[q] = o;
      }
      // the cells in rectangles: runs along each row of cells whose heights agree, then runs of rows
      const near = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.3);
      const widen = (a, b) => a.map((v, i) => (i % 2 ? Math.max(v, b[i]) : Math.min(v, b[i])));
      let open = new Map();
      const emit = q => {
        const ea = x0 + (cA + q.c0) * FINE, eb = x0 + (cA + q.c1 + 1) * FINE, fb = y1 - (rA + q.r0) * FINE, fa = y1 - (rA + q.r1 + 1) * FINE;
        for (let i = 0; i < q.iv.length; i += 2) { col.addBox(ea, fa, eb, fb, q.iv[i] - MZ, q.iv[i + 1] + MZ, LFINE, -1); fineBoxes++; }
      };
      for (let r = APRON; r < APRON + TPC; r++) {
        const runs = [];
        for (let c = APRON; c < APRON + TPC; c++) {
          let iv = cells[r * W + c];
          if (!iv) continue;
          const c0 = c;
          while (c + 1 < APRON + TPC && cells[r * W + c + 1] && near(iv, cells[r * W + c + 1])) { iv = widen(iv, cells[r * W + c + 1]); c++; }
          runs.push({ c0, c1: c, iv });
        }
        const next = new Map();
        for (const q of runs) {
          const key = q.c0 * 65536 + q.c1, o = open.get(key);
          if (o && o.r1 === r - 1 && near(o.iv, q.iv)) { o.r1 = r; o.iv = widen(o.iv, q.iv); next.set(key, o); open.delete(key); }
          else next.set(key, Object.assign(q, { r0: r, r1: r }));
        }
        for (const o of open.values()) emit(o);
        open = next;
      }
      for (const o of open.values()) emit(o);
    }
    const building = new Map(); // tile index -> its generator, part-way through
    function runTile(k, until) {
      if (tileDone[k] === 2) return true;
      const t0 = performance.now();
      if (!tileTris.has(k)) { tileDone[k] = 2; return true; }
      let g = building.get(k);
      if (!g) { g = tileBuild(k); building.set(k, g); tileDone[k] = 1; }
      let done = false;
      while (!(done = g.next().done) && performance.now() < until);
      fineMs += performance.now() - t0;
      if (done) { building.delete(k); tileDone[k] = 2; }
      return done;
    }
    // the tiles a box touches, built now (a query far wider than a walker's, a flight's, leaves them be)
    let coarseOnly = false;
    // the highest landmark floor within FOOT of (x, y) no higher than zmax, or -Infinity
    function landmarkFloor(x, y, zmax) {
      const c = Math.floor((x - x0) / FINE), r = Math.floor((y1 - y) / FINE);
      if (c < 0 || r < 0 || c >= FNX) return -Infinity;
      const tc = Math.floor(c / TPC), tr = Math.floor(r / TPC), k = tr * TNX + tc;
      if (tc >= TNX || tr >= TNY || !tileTris.has(k)) return -Infinity;
      if (coarseOnly) return -Infinity; // (a sweep reads no fine cell, laid or not)
      if (tileDone[k] !== 2) runTile(k, Infinity);
      const g = tileFloor.get(k), i = 2 * ((r - tr * TPC) * TPC + c - tc * TPC);
      if (!g) return -Infinity;
      return g[i + 1] <= zmax ? g[i + 1] : g[i] <= zmax ? g[i] : -Infinity;
    }
    // (true for a box it lays nothing for: the query then reads none of the fine cells, laid or not, so that
    // the traffic and the crowd do the same before and after the frames' prefetch lays a landmark's tiles, #264)
    function need(xa, ya, xb, yb) {
      if (coarseOnly || xb - xa > 96 || yb - ya > 96) return true;
      const c0 = Math.max(0, Math.floor((xa - x0) / TILE)), c1 = Math.min(TNX - 1, Math.floor((xb - x0) / TILE));
      const r0 = Math.max(0, Math.floor((y1 - yb) / TILE)), r1 = Math.min(TNY - 1, Math.floor((y1 - ya) / TILE));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (tileDone[r * TNX + c] !== 2) runTile(r * TNX + c, Infinity);
    }
    // fn() run with the fine cells left unbuilt: a sweep over the whole city at the start (where the trees
    // and lamps may stand, which stretches of the footways and roads the crowd and the traffic keep to),
    // which away from the landmarks needs only the 2 m surface model
    function withoutFine(fn) { coarseOnly = true; const t = performance.now(); try { return fn(); } finally { coarseOnly = false; sweepMs += performance.now() - t; } }
    let sweepMs = 0; // (the time the sweeps took, for tools/game_check.js)
    // ... except where a landmark's 2 m cell says no: there its triangles near the floor (the ones its fine
    // cells are laid from) are asked whether any comes within r of (x, y) between za and zb, so that a
    // crowd's way through a gate's passage or between lanterns is not cut where a walker gets through
    // (issue #141). Laying the fine cells of every tile a sweep meets would cost a second or more at the
    // start, and even sorting their triangles into 2 m cells a fifth of one: the tile's own list is read
    // through instead (it takes the triangles within its 2 m apron too, so one tile holds all that a
    // walker's circle there can meet)
    // the ceilings the landmarks draw within a walker's band over the floor (issue 208): a passage's, a colonnade's, a
    // deck's underside 2 to 3.5 m up. Their insides are no wall (a flat top is laid by its edges), so the walker walks
    // under them, and nothing kept the chase camera under them either: in the station's free passage on frame 4's way to
    // SKY's lift it rose through the ceiling and looked down through the roof's open top. Read from the triangles drawn
    // (the tile's own list): each that lies flat (|n.z| over 0.7), is not stood on, and stands 1.8 m or more over the
    // floor under it, in CEIL_C m cells with its heights in layers, kept only where it covers as a ceiling does (soffits).
    // A tile's cells are made the first time anything asks about it. ceilOver(x, y, z): the lowest over z, or null
    const CEIL_C = 0.5, tileCeil = new Map();
    function ceilTile(k) {
      let f = tileCeil.get(k);
      if (f !== undefined) return f;
      const tc = k % TNX, tr = Math.floor(k / TNX), ex = 1.5, ax = x0 + tc * TILE - ex, ay = y1 - (tr + 1) * TILE - ex;
      const tris = (tileTris.get(k) || []).filter(T => T.edges && Math.min(T[0][2], T[1][2], T[2][2]) > T.rl + 1.8);
      f = tris.length ? soffits(tris, ax, ay, Math.ceil((TILE + 2 * ex) / CEIL_C), CEIL_C) : null;
      tileCeil.set(k, f);
      return f;
    }
    function ceilOver(x, y, z) {
      const rc = roomFloors.length ? roomCeil(x, y, z) : null;
      const c = Math.floor((x - x0) / TILE), r = Math.floor((y1 - y) / TILE);
      if (c < 0 || r < 0 || c >= TNX || r >= TNY) return rc;
      const f = ceilTile(r * TNX + c), t = f ? f(x, y, z) : null;
      return rc === null ? t : t === null ? rc : Math.min(t, rc);
    }
    function trisNear(x, y) {
      const c = Math.floor((x - x0) / TILE), r = Math.floor((y1 - y) / TILE);
      return c < 0 || r < 0 || c >= TNX || r >= TNY ? [] : tileTris.get(r * TNX + c) || [];
    }
    const segDist = (px, py, ax, ay, bx, by) => {
      const ex = bx - ax, ey = by - ay, L2 = ex * ex + ey * ey, t = L2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / L2)) : 0;
      return Math.hypot(px - ax - ex * t, py - ay - ey * t);
    };
    function triHit(x, y, r, za, zb) {
      for (const T of trisNear(x, y)) {
        if (Math.min(T[0][2], T[1][2], T[2][2]) > zb + MZ || Math.max(T[0][2], T[1][2], T[2][2]) < za - MZ) continue;
        const rr = r + FINE;
        if (Math.min(T[0][0], T[1][0], T[2][0]) > x + rr || Math.max(T[0][0], T[1][0], T[2][0]) < x - rr ||
          Math.min(T[0][1], T[1][1], T[2][1]) > y + rr || Math.max(T[0][1], T[1][1], T[2][1]) < y - rr) continue;
        const Q = clip(clip(T, 2, zb + MZ, 1), 2, za - MZ, -1); // (its part between the two heights, with the fine cells' margin)
        if (Q.length < 3) {
          if (Q.length && Q.some(q => Math.hypot(q[0] - x, q[1] - y) < r + FINE / 2)) return true;
          continue;
        }
        let inside = false;
        for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) {
          if ((Q[i][1] > y) !== (Q[j][1] > y) && x < Q[j][0] + (y - Q[j][1]) / (Q[i][1] - Q[j][1]) * (Q[i][0] - Q[j][0])) inside = !inside;
          if (segDist(x, y, Q[i][0], Q[i][1], Q[j][0], Q[j][1]) < r + FINE / 2) return true;
        }
        if (inside) return true;
      }
      return false;
    }
    // build the tiles within `radius` of (x, y), nearest first, for at most `ms` milliseconds (the game
    // calls this every frame with the walker's or the car's place); true when they are all built
    function prefetch(x, y, radius = 48, ms = 3) {
      const until = performance.now() + ms, c0 = Math.max(0, Math.floor((x - radius - x0) / TILE)), c1 = Math.min(TNX - 1, Math.floor((x + radius - x0) / TILE));
      const r0 = Math.max(0, Math.floor((y1 - y - radius) / TILE)), r1 = Math.min(TNY - 1, Math.floor((y1 - y + radius) / TILE));
      const todo = [];
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const k = r * TNX + c;
        if (tileDone[k] !== 2) todo.push([Math.hypot(x0 + (c + 0.5) * TILE - x, y1 - (r + 0.5) * TILE - y), k]);
      }
      todo.sort((a, b) => a[0] - b[0]);
      for (const [, k] of todo) { if (performance.now() >= until) return false; if (!runTile(k, until)) return false; }
      return true;
    }
    // every tile laid now, for a tool that wants all of them (a query over a box wider than need() lays, 96 m,
    // still meets the tiles already laid; a harness that holds the game lays the ones round you in advance(), #243)
    function layAll() { const t = performance.now(); for (const [k] of tileTris) runTile(k, Infinity); return performance.now() - t; }
    // ---------------------------------------------------------- the collision world: buildings as published, landmark cells as boxes
    const col = OECollision.create(4); // (4 m buckets: the fine landmark cells put hundreds of small boxes in one 8 m bucket)
    // the solids a landmark draws instead (scene.json hidden_solids, landmarks.json "hidden", which world.js
    // adds to them) are not walls: the landmark's own mesh is, and a measured piece wider than the drawn
    // tower round it would stand as an invisible wall in front of it (issue #91)
    const hidden = new Set((D.scene && D.scene.hidden_solids) || []);
    // (in a phone's district, pipeline/district.py, the solids past the play area are scenery: drawn, never met)
    const PX1 = x0 + DSM.nx * DSM.cell, PY0 = y1 - DSM.ny * DSM.cell;
    const inPlay = !D.district ? null : s => { const r = s[4]; for (let k = 0; k < r.length; k += 2) if (r[k] >= x0 * 10 && r[k] <= PX1 * 10 && r[k + 1] >= PY0 * 10 && r[k + 1] <= y1 * 10) return true; return false; };
    const shown = D.B.s.filter((s, i) => !hidden.has(i) && (!inPlay || inPlay(s)));
    // A building that stands on the ground is a wall down to the ground at its foot, as buildings.js draws it (its
    // walls reach down to whichever ground is drawn). Its base is one level, the lowest ground under it as surveyed,
    // and where the ground at a wall lies lower still (a street graded down beside it, a slope across a long front)
    // the solid began above it: under a wall that hung 1.4 m or more over the ground a car's body passed (its
    // circles are met from the knee to 1.6 m up), drove into the building and stood there in its walls, and under
    // one 2.2 m over it a walker did. No further than 4 m down: past that the ring overhangs a cutting, not a foot.
    const footOf = s => {
      const base = s[1] / 10;
      if (s[2] > 0) return base + s[2] / 10; // (a part that stands over the ground: its clearance is its own)
      let z = base;
      for (let j = 4; j < s.length; j++) for (let r = s[j], n = r.length / 2, a = 0; a < n; a++) {
        const b = (a + 1) % n, ax = r[2 * a] / 10, ay = r[2 * a + 1] / 10, bx = r[2 * b] / 10, by = r[2 * b + 1] / 10;
        const m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 2.5));
        for (let q = 0; q < m; q++) { const g = terrain(ax + (bx - ax) * q / m, ay + (by - ay) * q / m); if (g < z) z = g; }
      }
      return z < base ? Math.max(z, base - 4) - 0.2 : base;
    };
    // (its top where its roof is drawn: a flat roof with a parapet is drawn with its deck the parapet's height under the
    // solid's top, the coping round it, buildings-geo.js parapetOf; the walk's solid ends at that deck, and what stands on
    // the roof, a walker, a helicopter's skids, a jumper, stands on the deck drawn, not 1 to 1.2 m over it on the coping's
    // height, docs/AIR.md. The coping itself is not a wall here: its ring is a few centimetres of the roof's edge)
    const GEOB = window.OEBuildingsGeo, SMALL = !!(window.OEQuality && OEQuality.city && OEQuality.city().small);
    const siOf = new Map(); D.B.s.forEach((s, i) => siOf.set(s, i));
    // (a roof whose deck a landmark furnishes, SHIBUYA SKY's on Scramble Square, is stood on at the landmark's floor and the
    // solid's top that meets it: no drop there, or its deck's floor stood 1.5 m under the landmark's, a step no walker
    // climbs, and frame 4's player was held 50 m from the guide. Read where a landmark's solid stands on the roof: at its
    // middle and eight points out towards its corners)
    const lmOnRoof = s => {
      const r = s[4], n = r.length / 2, zt = (s[1] + s[3]) / 10;
      let cx = 0, cy = 0;
      for (let k = 0; k < n; k++) { cx += r[2 * k] / 10; cy += r[2 * k + 1] / 10; }
      cx /= n; cy /= n;
      const pts = [[cx, cy]];
      for (let q = 0; q < 8; q++) { const k = Math.floor(q * n / 8); pts.push([(cx + r[2 * k] / 10) / 2, (cy + r[2 * k + 1] / 10) / 2]); }
      for (const [x, y] of pts) { const l = solid0.get(cellOf(x, y)); if (l) for (let i = 0; i < l.length; i += 2) if (l[i] <= zt + 2 && l[i + 1] >= zt - 0.5) return true; }
      return false;
    };
    const roofDrop = s => { const d = GEOB && GEOB.parapetOf ? GEOB.parapetOf(D.B, siOf.get(s), SMALL) : 0; return d && !lmOnRoof(s) ? d : 0; };
    // a deck over a road (buildings.json "decks", issue 212) is its slab, walked on at its walkway (floorAt: the top
    // of a building within a step), its parapet where buildings-geo.js draws one (deckRuns: open at a stair's head, a
    // walkway's end and an edge shared with another deck) and its canopy overhead, not one box from its underside to
    // its canopy: from the head of its stairs there was nowhere to go
    const deckSet = new Set(D.B.decks || []), siAt = new Map(D.B.s.map((s, i) => [s, i]));
    for (const s of shown) {
      const si = siAt.get(s);
      if (!deckSet.has(si) || !GEOB || !GEOB.deckRuns) { col.add(s, footOf(s), (s[1] + s[3]) / 10 - roofDrop(s), BUILDING, s[0], 10, 4); continue; } // (its rings in decimetres, s[4...])
      const zf = (s[1] + s[2]) / 10 + GEOB.DECK_SLAB, zt = (s[1] + s[3]) / 10, zp = zf + GEOB.DECK_PARA;
      col.add(s, footOf(s), zf, BUILDING, s[0], 10, 4);
      if (zt - zp >= 2.2) col.add(s, zt - 0.3, zt, BUILDING, s[0], 10, 4); // (its canopy)
      for (const [x0, y0, x1, y1] of GEOB.deckRuns(D.B, si, s[4].map(q => q / 10))) {
        const l = Math.hypot(x1 - x0, y1 - y0), m = Math.max(1, Math.ceil(l / 0.5));
        for (let i = 0; i < m; i++) { // (the glass in half-metre boxes along its run)
          const ax = x0 + (x1 - x0) * i / m, ay = y0 + (y1 - y0) * i / m, bx = x0 + (x1 - x0) * (i + 1) / m, by = y0 + (y1 - y0) * (i + 1) / m;
          col.addBox(Math.min(ax, bx) - 0.06, Math.min(ay, by) - 0.06, Math.max(ax, bx) + 0.06, Math.max(ay, by) + 0.06, zf, zp, BUILDING, s[0]);
        }
      }
    }
    // the posts a canopy (an arcade, a gate: pipeline/arcades.py) stands on, as buildings.js draws them
    const PH = OEBuildings.POST / 2;
    const passages = new Set((D.B.passages || []).map(i => D.B.s[i])); // (a building over a road through it stands on no posts: pipeline/road_passages.py)
    for (const s of shown) if (!passages.has(s)) {
      const high = s[2] / 10 > OEBuildings.CANOPY_HIGH, z0 = high ? (s[1] + s[2]) / 10 - OEBuildings.PLATFORM_ROOF : s[1] / 10 - 1; // (a platform's roof: on the bed, buildings-geo.js)
      for (const [x, y] of OEBuildings.canopyPosts(s, D.B.b[s[0]], D.B.no_posts && D.B.no_posts[s[0]], D.B.inner_posts && D.B.inner_posts[s[0]], high)) col.addBox(x - PH, y - PH, x + PH, y + PH, z0, (s[1] + s[2]) / 10, BUILDING, s[0]);
    }
    { const R = OEBuildings.PIER / 2, at = new Map(D.B.s.map((s, i) => [s, i])); // (and the piers under a building that stands off the ground: pipeline/stations.py)
      for (const s of shown) { const q = D.B.piers && D.B.piers[at.get(s)]; if (q) for (let i = 0; i < q.length; i += 2) col.addBox(q[i] / 10 - R, q[i + 1] / 10 - R, q[i] / 10 + R, q[i + 1] / 10 + R, s[1] / 10 - 1, (s[1] + s[2]) / 10, BUILDING, s[0]); } }
    // a sunken promenade's flights of steps (inland.js): the wall beside each, from its foot to a railing's height over
    // its top, so that a walker on the upper treads does not step sideways off them onto the street; but for its first
    // FLIGHT_GATE m, where it opens to the pavement through the railing
    const SUNK = 4;
    if (inland && inland.flights) for (const f of inland.flights) {
      const o = f.w / 2 + 0.08, g0 = inland.FLIGHT_GATE || 0, a = [f.x + f.nx * o + f.ux * g0, f.y + f.ny * o + f.uy * g0], b = [f.x + f.nx * o + f.ux * f.run, f.y + f.ny * o + f.uy * f.run], t = [f.nx * 0.12, f.ny * 0.12];
      col.add([[a[0], a[1], b[0], b[1], b[0] + t[0], b[1] + t[1], a[0] + t[0], a[1] + t[1]]], f.zb, f.zt + 1.1, SUNK, -1);
    }
    // a doorway's jambs and head from its own frame (game.json "doorways", from a city's landmark builder, #326): the
    // fine cells are a quarter-metre grid, and a wall at an angle to it takes up to a cell more each side of a doorway
    // in it, so a narrow one lost its jambs to walkers (Williams Cottage's had to be drawn as not walls). Within
    // DOOR_EXT along the wall either side and DOOR_PAD off its faces, from the sill to the wall's top, the fine cells
    // are left out (doorZone, tileBuild); the jambs stand there instead as exact boxes on the wall's own line, its
    // thickness t, and the head over the opening from z1 to the top
    for (const d of doorways) {
      const { a, ux, uy, nx, ny, len, t, z0, z1, top } = d, h = t / 2;
      const box = (s0, s1) => { const P = (s, v) => [a[0] + ux * s + nx * v, a[1] + uy * s + ny * v]; return [[...P(s0, -h), ...P(s1, -h), ...P(s1, h), ...P(s0, h)]]; };
      col.add(box(-DOOR_EXT, 0), z0 - MZ, top, LFINE, -1);
      col.add(box(len, len + DOOR_EXT), z0 - MZ, top, LFINE, -1);
      if (top > z1) col.add(box(0, len), z1, top, LFINE, -1);
    }
    const tFine = performance.now();
    // (from the set-up's bake where it has them: the 2 m cells and the triangles each fine tile is laid from, with what each
    // triangle is, both of which landmarkCells makes; 1.3 s of a phone's set-up, #275. Baked without the triangles once, a page
    // from the bake had no wall at the Hachiko gate's card machine: tools/bake_setup.js --compare holds both, by sig)
    const coarse = cells ? cellsIn(cells) : landmarkCells(solidMeshes, slabs);
    startMs = performance.now() - tFine;
    landmarkCoarse = coarse;
    for (const [k, l] of coarse) {
      const r = Math.floor(k / DSM.nx), c = k % DSM.nx, xa = x0 + c * DSM.cell, xb = xa + DSM.cell, yb = y1 - r * DSM.cell, ya = yb - DSM.cell;
      for (let i = 0; i < l.length; i += 2) col.addBox(xa, ya, xb, yb, l[i], l[i + 1], LANDMARK, k);
    }
    col.build();
    col.need = need; col.fineTag = LFINE;
    // buildings under a deck (or poking through it in the data) don't block a walker on the deck
    const underDeck = new Uint8Array(col.count);
    if (strips.length) for (let i = 0, n = col.count; i < n; i++) {
      if (col.tagOf(i) !== BUILDING) continue;
      col.outer(i, (ax, ay, bx, by) => { // along the edges every metre: a footprint can cross a deck with no corner on it
        const m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
        for (let j = 0; j < m; j++) {
          const x = ax + (bx - ax) * j / m, y = ay + (by - ay) * j / m;
          if (stripsAt(x, y).some(s => stripHeight(s, x, y) != null)) return (underDeck[i] = 1);
        }
        return false;
      });
    }
    // what a walker with feet at z passes: buildings no taller than a step, and on a deck the buildings
    // under it (landmark lips below the knee are already outside the capsule's height range; on a landmark's
    // floor, raised, so is the rest of what it stands on)
    // (on a sunken promenade's floor, all of them: its walls hold the walker in, and a shed mapped across the wall's
    // line, Kyoto's w229155098 at a flight's foot, stands on the street above)
    // (and on a room's floor inside a building, home.js: that building, whose prism is the room's outside; its own walls,
    // setRooms, stand in for it)
    const passes = (z, onDeck, sunk = false, inRoom = false) => i => col.tagOf(i) === BUILDING && (sunk || col.zhiOf(i) <= z + STEP || (onDeck && underDeck[i] === 1) || (inRoom && roomBids.has(col.idOf(i))));
    // ---------------------------------------------------------- rooms inside a building (home.js, docs/HOME.md)
    // A building drawn and solid as a prism, with rooms inside it that can be walked: their floors at their own heights
    // ({ring: [x, y, ...], z, ceil}), and their walls and what stands in them as prisms of their own ({ring, z0, z1}) in a
    // collision world apart, which walk, slide and the camera's probe read. Standing on a room's floor, the building it is
    // in (bid) is not a wall; everywhere else it is, as before. setRooms(null) takes them away.
    const inPoly = (r, x, y) => {
      let inside = false;
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
        if ((r[i + 1] > y) !== (r[j + 1] > y) && x < r[j] + (y - r[j + 1]) / (r[i + 1] - r[j + 1]) * (r[i] - r[j])) inside = !inside;
      return inside;
    };
    function setRooms(R) {
      roomFloors = []; roomCol = null; roomBids.clear();
      if (!R) return;
      // (named by the map's own id for it, OpenStreetMap's, never by its place in the pack: a phone plays the district's
      // packs, numbered apart from the whole map's, and an index from the one named another building in the other)
      const osm = new Set(R.osm || []), BB = (D.B && D.B.b) || [];
      if (osm.size) for (let i = 0; i < BB.length; i++) if (BB[i] && osm.has(BB[i][6])) roomBids.add(i);
      roomFloors = (R.floors || []).map(f => Object.assign({}, f, { box: f.ring.reduce((b, v, i) => { const k = i % 2; b[k] = Math.min(b[k], v); b[k + 2] = Math.max(b[k + 2], v); return b; }, [Infinity, Infinity, -Infinity, -Infinity]) }));
      if ((R.walls || []).length) {
        roomCol = OECollision.create(2);
        for (const w of R.walls) roomCol.add([w.ring], w.z0, w.z1, LFINE, -1);
        roomCol.build();
      }
    }
    // the room floor (x, y) is over, of those within reach of z: [lo, hi] about it ({z, ceil, name}, or null)
    function roomAt(x, y, z, lo = -STEP, hi = STEP) {
      let best = null;
      for (const f of roomFloors) {
        if (x < f.box[0] || x > f.box[2] || y < f.box[1] || y > f.box[3] || f.z > z + hi || f.z < z + lo || !inPoly(f.ring, x, y)) continue;
        if (!best || f.z > best.z) best = f;
      }
      return best;
    }
    function roomCeil(x, y, z) { const f = roomAt(x, y, z, -2.6, 0.3); return f && f.ceil > z ? f.ceil : null; }
    // what the camera's probe passes: the room's own building, where the lens's target stands in one of its rooms
    const roomSkip = i => col.tagOf(i) === BUILDING && roomBids.has(col.idOf(i));
    // building top at (x, y), or -Infinity where there is no building
    function buildingTop(x, y) {
      const k = cellOf(x, y);
      return k >= 0 && DSM.ids[k] >= 0 ? DSM.data[k] : -Infinity;
    }
    function buildingId(x, y) { const k = cellOf(x, y); return k >= 0 ? DSM.ids[k] : -1; }
    // does a landmark solid overlap [za, zb] at (x, y)?
    function landmarkHit(x, y, za, zb) {
      const l = solid0.get(cellOf(x, y));
      if (!l) return false;
      for (let i = 0; i < l.length; i += 2) if (l[i] < zb && l[i + 1] > za) {
        if (!coarseOnly) return true;
        return triHit(x, y, 0.1, za, zb) || col.overlap(x, y, 0.1, za, zb, j => col.tagOf(j) !== LANDMARK && col.tagOf(j) !== LFINE); // (its triangles, and the 2 m cells high up)
      }
      return false;
    }
    // the highest surface already built at (x, y), a deck strip or a pier (-Infinity for none)
    // the highest built surface at (x, y) (a pier, a strip), or with `near`, the one nearest that height (a
    // bridge's deck under the expressway's that crosses it: the Shuto over Nihonbashi)
    // (lines: for a mapped line, which is never on a strip the data knows nothing of: a station's platforms and
    // stairs, "mapped": false, built over the footways that pass under them)
    // (and for a mapped line, a surface at or under its height before one over it: the data lifts a line a level (6 m)
    // over the ground, so a footway on a bridge under the expressway's deck, 4.4 m over the one and 4.3 m under the
    // other, was put on the expressway, #432: Ichikoku-bashi, Shin-Tokiwa-bashi, Nishigashi-bashi under the Shuto)
    function surfaceAt(x, y, near, lines) {
      const k = cellOf(x, y), far = z => Math.abs(z - near) + (lines && z > near + 1 ? 100 : 0);
      let h = k >= 0 && pierAt(k) > -50 ? pierAt(k) : -Infinity;
      for (const s of stripsAt(x, y)) {
        if (lines && s.mapped === false) continue;
        const z = stripHeight(s, x, y);
        if (z != null && (near == null ? z > h : far(z) < far(h))) h = z;
      }
      return h;
    }
    // ---------------------------------------------------------- decks of mapped bridges and viaducts (decks.js)
    // straight pieces {ax, ay, az, bx, by, bz, hw, th, walk} (th: the slab's depth), found through a grid of 16 m cells
    const decks = [], DG = 16, deckGrid = new Map();
    function addDecks(list) {
      for (const d of list) {
        const i = decks.push(Object.assign({ L: Math.hypot(d.bx - d.ax, d.by - d.ay) }, d)) - 1;
        const c0 = Math.floor((Math.min(d.ax, d.bx) - d.hw) / DG), c1 = Math.floor((Math.max(d.ax, d.bx) + d.hw) / DG);
        const r0 = Math.floor((Math.min(d.ay, d.by) - d.hw) / DG), r1 = Math.floor((Math.max(d.ay, d.by) + d.hw) / DG);
        for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) { const k = c * 65536 + r, l = deckGrid.get(k); if (l) l.push(i); else deckGrid.set(k, [i]); }
      }
    }
    // the decks at (x, y): calls fn(height, deck) for each
    function decksAt(x, y, fn) {
      const l = deckGrid.get(Math.floor(x / DG) * 65536 + Math.floor(y / DG));
      if (l) for (const i of l) {
        const d = decks[i], ex = (d.bx - d.ax) / d.L, ey = (d.by - d.ay) / d.L, dx = x - d.ax, dy = y - d.ay, u = dx * ex + dy * ey;
        if (u < -0.3 || u > d.L + 0.3) continue;
        // (a piece narrowed beside another deck has its own width to each side, tapering along it: decks.js together)
        const t = Math.max(0, Math.min(1, u / d.L)), v = -dx * ey + dy * ex, h = d.hl ? (v > 0 ? d.hl : d.hr) : null;
        if (Math.abs(v) > (h ? h[0] + (h[1] - h[0]) * t : d.hw)) continue;
        fn(d.az + (d.bz - d.az) * t, d);
      }
    }
    // the floor a walker at height z would stand on at (x, y): the highest surface no more
    // than a step above z. Returns {z, kind} or null (water or nothing reachable). cars: a car's floor,
    // which takes the expressways' decks too (a walker's does not: decks.js gives them walk false)
    // a hero level's ground (hero.js) is laid a few centimetres over the game's own, which is still drawn under it:
    // game.json hero[].lift, metres. Whoever stands inside the level stands on the paving drawn, not in it to the
    // ankle; over the level's last 2 m it comes down to the ground outside. Only while the level is shown (h.shown,
    // hero.js: a level fetched as you near it lifted its whole circle before it was drawn), and only where its paving is drawn, once its
    // model has come (h.cover, game.js heroCover): within its circle are gaps in the paving where the game's own ground is
    // what is drawn, and there the walker and the guide stood 5 cm in the air (by the station's east side)
    const lifts = (G.hero || []).filter(h => h.lift && h.at && h.r);
    // Where a level is not shown, what it hides is drawn: the city's own paving there (game.json hero[].hide, laid apart
    // by navcells.js, pavingHid), and that is what is stood on, by walkers, the crowd and the traffic alike (lift is
    // what they all add to the ground). On a phone the level comes some seconds after the game opens (the opening
    // skipped, the story taken up again at once), and all that time the one you play and the crowd round her stood in
    // the city's Hachiko Square to the ankle, 6 to 19 cm under its setts and its tactile lines, which nobody was stood
    // on because the level would draw them again (the owner's iPhone, November 2026; tools/feet_check.js HERO=off)
    function lift(x, y) {
      let l = 0, inside = false, top = -Infinity, drawn = false;
      for (const h of lifts) {
        const d = h.r - Math.hypot(x - h.at[0], y - h.at[1]);
        if (d > 0 && h.shown) {
          inside = true;
          // (a level whose floor is its own, level where the ground under it slopes: SHIBUYA SKY's hall, game.json hero[].floor.
          // Its drawn floor is what is stood on, under the ground or over it, wherever its model has drawn one: h.height)
          // (but under the ground only where the ground is not drawn for it, h.cutAt: elsewhere the ground is drawn over what
          // the level has there, and is what is stood on. Out on SKY's forecourt past its planks the level had only the slab of
          // grout under them, 13 to 15 cm under the ground drawn over it, and the guide walked in the ground there, issue 190)
          if (h.floor) { const z = h.height ? h.height(x, y) : null; if (z !== null) { const t = terrain(x, y); return z < t && !(h.cutAt && h.cutAt(x, y)) ? 0 : z - t; } continue; }
          // (once its model has come, its drawn ground itself where it is drawn over the game's own, game.js heroCover h.height:
          // the lift alone, full to 2 m from the edge, stood the guide 4 to 5.5 cm off what was drawn where the level's builder
          // laid its paving a little over or under it and at its edge, which is drawn at full height, issue 258)
          if (h.height) { drawn = true; const z = h.height(x, y), t0 = tri; if (z !== null && z > bare(x, y) + 0.02) top = Math.max(top, z); tri = t0; continue; } // (bare sets the slope: terrain's is kept)
          if (!h.cover || h.cover(x, y)) l = Math.max(l, h.lift * Math.min(1, d / 2));
        }
      }
      // (and the game's own ground where it is drawn over the level's, or the level draws none: what is drawn is the higher of
      // the two. Where the ground was graded again after the level was built it stood 26 cm over the Scramble's paving by the
      // viaduct, and the guide walked in it on the level's floor; in a gap in the paving its floor less its lift, read
      // between the samples round it, was a centimetre or two off the ground drawn there, issue 258)
      if (drawn) { const t0 = tri, b = bare(x, y); tri = t0; const t = terrain(x, y), g = Math.max(top, b) - t; return l > 0 ? Math.max(l, g) : g; }
      // (a level not shown, before it has come or from afar: where its drawn floor is the walk's terrain, its patch
      // (pipeline/hero_floor.py), what is drawn is the city's own ground, its tiles (bare) and the paving the level hides,
      // and that is stood on until the level is shown, then the level's floor in the same frame. Stood on the level's floor
      // before it was drawn, a walker at Dogenzaka and Miyamasu was 4 to 13 cm over the street in the first seconds on a
      // phone: tools/tier_ground.js HERO=off. Only what is stood on: what is placed once (a deck's end, a machine) keeps
      // the level's ground, terrain)
      // (and where the city's own ground is what is drawn and stood on, out of the levels or in one not shown, its tiles as
      // they are drawn: near the player the 5 m tiles simplified to within 5 cm (world.js gridLod), read from their own
      // triangles, drawnAt. Read from the grid they were simplified from, a walker stood up to 5 cm over or under them)
      if (!inside && !placing) {
        const t0 = tri, t = terrain(x, y), b = bare(x, y), un = unshownPatch(x, y);
        if (un || Math.abs(t - b) < 1e-4) { const d = drawnAt(x, y), base = d === null ? b : d; tri = t0; return base - t + hidPave(x, y, base); }
        tri = t0;
      }
      if (!inside && pavingHid && pavingHid.size) l = Math.max(l, hidPave(x, y, null));
      return l;
    }
    // the city's ground tiles as drawn near the player (game.js fineTile hands each in as it is built, with whether it is
    // shown now): its grid's points' heights and the plan its simplification drew it by (world.js gridLod: blocks drawn whole,
    // as two triangles or a fan round a middle point through the points of their edges kept), so that the drawn top is read
    // where it is without a copy of its triangles, a ninth of their size (a copy was 9 MB on a phone); drawnAt(x, y) the
    // drawn top there, or null where no tile that is shown covers it (?drawnground=off: the grid, as it was:
    // tools/tier_ground.js's counter-example)
    const DRAWN_OFF = typeof location !== 'undefined' && /[?&]drawnground=off\b/.test(location.search), drawnTiles = new Map();
    function drawnGround(key, geo, shown) {
      const L = geo && geo.userData && geo.userData.lod, P = geo && geo.attributes.position;
      if (DRAWN_OFF || !P || !P.count) { drawnTiles.delete(key); return; }
      // (the grid's points: the plane's own, before a fan's middle points; cols and rows from the plan or from its spacing)
      let cols, rows;
      if (L) { cols = L.cols; rows = L.rows; } else { const dx = P.getX(1) - P.getX(0); cols = Math.round(Math.abs((P.getX(P.count - 1) - P.getX(0)) / dx)); rows = P.count / (cols + 1) - 1; }
      const C = cols + 1, h = new Float32Array(C * (rows + 1));
      for (let i = 0; i < h.length; i++) h[i] = P.getY(i);
      const X0 = P.getX(0), Y0 = -P.getZ(0), DX = P.getX(1) - X0, DY = -P.getZ(C) - Y0;
      // (each cell's block, 0 for a cell drawn as two triangles of its own; a block as [c0, r0, s, its edge's points...])
      const cell = new Uint16Array(cols * rows), blocks = [null];
      if (L) for (let k = 0; k < L.blocks.length; k += 3) {
        const c0 = L.blocks[k], r0 = L.blocks[k + 1], s = L.blocks[k + 2], id = (c, r) => r * C + c, loop = [], used = L.used;
        for (let r = 0; r < s; r++) if (r === 0 || used[id(c0, r0 + r)]) loop.push(id(c0, r0 + r));
        for (let c = 0; c < s; c++) if (c === 0 || used[id(c0 + c, r0 + s)]) loop.push(id(c0 + c, r0 + s));
        for (let r = s; r > 0; r--) if (r === s || used[id(c0 + s, r0 + r)]) loop.push(id(c0 + s, r0 + r));
        for (let c = s; c > 0; c--) if (c === s || used[id(c0 + c, r0)]) loop.push(id(c0 + c, r0));
        const b = blocks.length;
        blocks.push(Int32Array.from([c0, r0, s, ...loop]));
        for (let r = r0; r < r0 + s; r++) for (let c = c0; c < c0 + s; c++) cell[r * cols + c] = b;
      }
      drawnTiles.set(key, { X0, Y0, DX, DY, cols, rows, C, h, cell, blocks, shown, bytes: h.byteLength + cell.byteLength + blocks.reduce((m, q) => m + (q ? q.byteLength : 0), 0) });
    }
    // (the height over the triangle (a, b, d) of the tile's points at (u, v) in its grid's units, or null outside it)
    function triUV(D, u, v, a, b, d, za, zb, zd) {
      const C = D.C, ax = a % C, ay = (a - ax) / C, bx = b % C, by = (b - bx) / C, dx = d % C, dy = (d - dx) / C;
      const den = (by - dy) * (ax - dx) + (dx - bx) * (ay - dy);
      if (Math.abs(den) < 1e-12) return null;
      const l1 = ((by - dy) * (u - dx) + (dx - bx) * (v - dy)) / den, l2 = ((dy - ay) * (u - dx) + (ax - dx) * (v - dy)) / den, l3 = 1 - l1 - l2;
      return l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6 ? null : l1 * za + l2 * zb + l3 * zd;
    }
    function drawnAt(x, y) {
      for (const D of drawnTiles.values()) {
        const u = (x - D.X0) / D.DX, v = (y - D.Y0) / D.DY;
        if (u < 0 || v < 0 || u > D.cols || v > D.rows || !D.shown()) continue;
        const c = Math.min(D.cols - 1, Math.floor(u)), r = Math.min(D.rows - 1, Math.floor(v)), C = D.C, H = D.h, k = D.cell[r * D.cols + c];
        // (as gridLod winds them: (c,r) (c,r+1) (c+1,r), then (c,r+1) (c+1,r+1) (c+1,r))
        const quad = (a, b, e, d) => { const z = triUV(D, u, v, a, b, d, H[a], H[b], H[d]); return z !== null ? z : triUV(D, u, v, b, e, d, H[b], H[e], H[d]); };
        if (!k) { const z = quad(r * C + c, (r + 1) * C + c, (r + 1) * C + c + 1, r * C + c + 1); if (z !== null) return z; continue; }
        const B = D.blocks[k], c0 = B[0], r0 = B[1], s = B[2], n = B.length - 3;
        if (n === 4) { const z = quad(B[3], B[4], B[5], B[6]); if (z !== null) return z; continue; }
        // (a fan from its middle, at the mean of its corners: its place in the grid's units is the block's middle)
        const m = { u: c0 + s / 2, v: r0 + s / 2 }, zm = (H[r0 * C + c0] + H[r0 * C + c0 + s] + H[(r0 + s) * C + c0] + H[(r0 + s) * C + c0 + s]) / 4;
        for (let i = 0; i < n; i++) {
          const p = B[3 + i], q = B[3 + (i + 1) % n], px = p % C, py = (p - px) / C, qx = q % C, qy = (q - qx) / C;
          const den = (py - qy) * (m.u - qx) + (qx - px) * (m.v - qy);
          if (Math.abs(den) < 1e-12) continue;
          const l1 = ((py - qy) * (u - qx) + (qx - px) * (v - qy)) / den, l2 = ((qy - m.v) * (u - qx) + (m.u - qx) * (v - qy)) / den, l3 = 1 - l1 - l2;
          if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) return l1 * zm + l2 * H[p] + l3 * H[q];
        }
      }
      return null;
    }
    // (inside a hero level's circle, its patch over (x, y), and the level not shown. ?unshown=level: the level's floor stood
    // on before it is drawn, as it was: tools/tier_ground.js's counter-example)
    const UNSHOWN_LEVEL = typeof location !== 'undefined' && /[?&]unshown=level\b/.test(location.search);
    // (placing: what the set-up lays once, the decks, the roads' and the footways' lines, the junctions, is laid on the levels'
    // floors and the grid, never on what is drawn at that moment, which depends on what has come: game.js, and
    // tools/bake_setup.js bakes it so. On from the start until the set-up says it is done, so that no step of it can be put
    // before it: the decks' plan was, and laid on whichever ground tile had come, a deck run more than its bake, issue 315)
    let placing = 1;
    function unshownPatch(x, y) {
      if (UNSHOWN_LEVEL || placing) return false;
      for (const p of patches) {
        if (!p.circle || p.circle.shown || x < p.x0 || y < p.y0 || x >= p.x1 || y >= p.y1) continue;
        if (Math.hypot(x - p.circle.at[0], y - p.circle.at[1]) > p.circle.r) continue;
        if (p.z[Math.floor((y - p.y0) / p.cell) * p.nx + Math.floor((x - p.x0) / p.cell)] !== -32768) return true;
      }
      return false;
    }
    // (the hidden paving over the ground base (the terrain if null) where it is drawn: its own triangles where they came,
    // navcells.js hidTri, else between its cells, below)
    function hidPave(x, y, base) {
      if (!pavingHid || !pavingHid.size) return 0;
      if (!hidTri) return hidLift(x, y, base);
      const h = hidAt(x, y);
      if (h === undefined) return 0;
      const t = base === null ? terrain(x, y) : base;
      return h > t && h < t + 0.5 ? h - t : 0;
    }
    // (read between the cells' middles, the ground's own height where there is none: a cell its edge only grazes took
    // the paving's height, and whoever stood half a metre off the city's Hachiko Square stood 12 cm in the air)
    const PV = NC.PAVE;
    function hidLift(x, y, base = null) { // (base: the ground it is laid over, the terrain if not given)
      const u = x / PV - 0.5, v = y / PV - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
      let t = base, l = 0;
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
        const ph = pavingHid.get((i + a + 32768) * 65536 + j + b + 32768);
        if (ph === undefined) continue;
        if (t === null) t = terrain(x, y);
        if (ph > t && ph < t + 0.5) l += (ph - t) * (a ? fu : 1 - fu) * (b ? fv : 1 - fv);
      }
      return l;
    }
    // the paving drawn over the ground at (x, y) (a decal or a "pave" material: navcells.js), or undefined: what floorAt
    // stands a walker on, and the crowd's lines too (game.js lineGround), so that the two stand on one surface
    // (read from the paving's own triangles where they came, navcells.js paveTri: the highest of them under the point, and none
    // off their edge, however near; a cell's highest point stood whoever was off a passage's edge 5.5 cm in the air, issue 258)
    function paveAt(x, y) {
      if (!paving.size) return undefined;
      if (!paveTri) return paving.get(paveKey(x, y));
      return triAt(paveTri, x, y);
    }
    // (the paving a hero level hides, read the same way where it is drawn: the level not shown; undefined off it)
    function hidAt(x, y) { return hidTri && hidTri.xyz.length ? triAt(hidTri, x, y) : undefined; }
    function triAt(TT, x, y) {
      const ids = TT.cells.get(paveKey(x, y));
      if (!ids) return undefined;
      const P = TT.xyz;
      let best = -Infinity;
      for (let n = 0; n < ids.length; n++) {
        const o = ids[n] * 9, ax = P[o], ay = P[o + 1], bx = P[o + 3], by = P[o + 4], cx = P[o + 6], cy = P[o + 7];
        const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
        if (Math.abs(den) < 1e-12) continue;
        const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den, l3 = 1 - l1 - l2;
        if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
        const z = l1 * P[o + 2] + l2 * P[o + 5] + l3 * P[o + 8];
        if (z > best) best = z;
      }
      return best > -Infinity ? best : undefined;
    }
    function floorAt(x, y, z, cars = false) {
      let best = null, kind = '';
      const take = (h, k) => { if (h <= z + STEP && (best === null || h > best)) { best = h; kind = k; } };
      // a sunken promenade (the Horikawa: inland.js promenade): its floor and its flights of steps at their own level,
      // and not the street's ground, which the terrain carries over the channel (raised to its banks)
      const pr = inland && inland.promenade ? inland.promenade(x, y) : null;
      if (pr) take(pr.z, 'promenade');
      else if (!offGround(x, y)) {
        const t = terrain(x, y) + (lifts.length ? lift(x, y) : 0), pv = paveAt(x, y);
        take(t, 'ground');
        if (pv !== undefined && pv > t && pv < t + 1.5 && !cars) take(pv, 'ground'); // (paving on the ground, not on a roof; a walker's)
        const u = under(x, y); if (u !== null) take(u, 'ground');
      }
      const k = cellOf(x, y);
      if (k >= 0 && pierAt(k) > -50) take(pierAt(k), 'pier');
      for (const s of stripsAt(x, y)) { const h = stripHeight(s, x, y); if (h != null) take(h, s.name); }
      decksAt(x, y, (h, d) => { if ((d.walk || cars) && !(pr && pr.flight)) take(h, 'deck'); }); // (a flight of steps down, not a bridge's approach laid wider over its top)
      const bt = col.topAt(x, y, z + STEP, BUILDING);
      if (bt > -Infinity) take(bt, 'roof');
      // a landmark's floor within a step (a gate's stone base, a plinth, a platform), within FOOT: its floor
      // cells keep MARGIN inside its edge, and a walker who comes up to the edge steps onto it
      const lt = landmarkFloor(x, y, z + STEP);
      if (lt > -Infinity) take(lt, 'landmark');
      // (a room's floor is what is stood on where it is drawn, though the ground the building stands on runs a few
      // centimetres over it there: the street under the entrance hall rises 2 cm across its depth, home.js)
      if (roomFloors.length) { const rf = roomAt(x, y, z, -DROP); if (rf && (best === null || rf.z > best - 0.15)) { best = Math.max(best === null ? -Infinity : best, rf.z); kind = 'room'; } }
      return best === null ? null : { z: best, kind };
    }
    const isDeck = kind => kind !== 'ground' && kind !== 'pier' && kind !== 'roof' && kind !== 'landmark' && kind !== 'promenade';
    // can a walker whose feet are at z stand at (x, y)? Returns the new floor or a reason.
    // (you: the player, `me`, is kept out of the bodies of strips and decks too, below; the crowd and the cars' walkers
    // are not, whose lanes the data lays under a deck's low end where a crossing meets it, and who would stand there)
    function walk(x, y, z, me = false) {
      const f = floorAt(x, y, z);
      if (!f) return { ok: false, why: offGround(x, y) || 'wall' };
      if (f.z < z - DROP) return { ok: false, why: 'drop' };
      if (nogo && f.kind !== 'pier' && nogo.data[cellOf(x, y)] > 0) return { ok: false, why: 'nogo' };
      if (keepOff && f.kind === 'ground' && keepOff(x, y)) return { ok: false, why: 'keep_off' };
      if (wells.length && (f.kind === 'ground' || f.kind === 'landmark') && inWell(x, y)) return { ok: false, why: 'well' }; // (nothing drawn to stand on: the stair down)
      if (inland && f.kind === 'ground' && inland.water(x, y)) return { ok: false, why: 'keep_off' }; // a channel's edge, a pond's (inland.js)
      if (f.kind === 'promenade' && f.z < z - STEP) return { ok: false, why: 'wall' }; // a promenade's railings: over its walls, beside its steps
      // off the side of a strip that holds its walkers (a platform with no doors along it: Kyoto's, game.json "hold"), down
      // onto the track beside it: no
      if (f.z < z - 0.4) for (const s of stripsAt(x, y)) {
        if (!s.hold) continue;
        const [u, v] = stripUV(s, x, y);
        if (Math.abs(v) <= s.half_width || Math.abs(v) > s.half_width + 1.2 || u < s.us[0] || u > s.us[s.us.length - 1]) continue;
        if (Math.abs(interp(s.us, s.zs, u) - z) < 0.4) return { ok: false, why: 'wall' };
      }
      if (OP && f.kind === 'ground') { const o = OP.at(G, x, y); if (o && OP.blocked(o, x, y)) return { ok: false, why: 'wall' }; } // (a building there, or the far land's edge)
      if (col.overlap(x, y, R, f.z + KNEE, f.z + HEAD, passes(f.z, isDeck(f.kind), f.kind === 'promenade', f.kind === 'room'))) return { ok: false, why: 'wall' };
      if (roomCol && f.kind === 'room' && roomCol.overlap(x, y, R, f.z + KNEE, f.z + HEAD)) return { ok: false, why: 'wall' }; // (a room's wall, setRooms)
      if (fence && fence.overlap(x, y, R, f.z + KNEE, f.z + HEAD)) return { ok: false, why: 'fence' }; // (a guard rail: addFences)
      // into the body of a strip from beside it (off the strip): its slab, from its surface down its thickness, between
      // knee and head (the 2 m cells' slabs top out at a steep strip's lowest point, so that one climbs it: SHIBUYA
      // SKY's tiers, two metres up in two, were walked into from the deck at their side, the tiers to the shoulder)
      // ... and so for a deck's (decks.js: a bridge's approach coming down to the ground, its underside a metre up
      // where walkers went in under it to the chest)
      // (not on a strip: a flight comes up through the deck it climbs to, and where the data lays a deck down across a
      // bridge's strip with no room under it, Okazaki-michi's ramp over the Shirakawa, the bridge stays walked)
      const onStrip = !(!f.kind || f.kind === 'ground' || f.kind === 'roof' || f.kind === 'landmark' || f.kind === 'pier' || f.kind === 'deck' || f.kind === 'promenade');
      if (me && !onStrip) for (const s of stripsAt(x, y)) { const h = stripHeight(s, x, y); if (h != null && h > f.z + KNEE && h - (s.thickness || 3) < f.z + HEAD) return { ok: false, why: 'wall' }; }
      let low = false, inside = f.kind !== 'deck', edge = false;
      decksAt(x, y, (h, d) => {
        if (me && !onStrip && h > f.z + KNEE && h - (d.th || 1) < f.z + HEAD) low = true;
        // on a deck: not in its parapet (decks.js: a wall PARAPET_W wide inside each edge), unless another deck at that
        // level carries on past it (a dual carriageway's two lines, whose parapets are not drawn where they meet)
        if (f.kind === 'deck' && Math.abs(h - f.z) < 0.6) {
          const ex = (d.bx - d.ax) / d.L, ey = (d.by - d.ay) / d.L, sv = -(x - d.ax) * ey + (y - d.ay) * ex, v = Math.abs(sv), hs = d.hl ? (sv > 0 ? d.hl : d.hr) : null;
          const hw = hs ? hs[0] + (hs[1] - hs[0]) * Math.max(0, Math.min(1, ((x - d.ax) * ex + (y - d.ay) * ey) / d.L)) : d.hw;
          if (v <= hw - (d.par || 0) - 0.1) inside = true; else if (d.par) edge = true;
        }
      });
      if (low || (edge && !inside)) return { ok: false, why: 'wall' };
      if (coarseOnly && solidNear(x, y, R, f.z + KNEE, f.z + HEAD) && triHit(x, y, R, f.z + KNEE, f.z + HEAD)) return { ok: false, why: 'wall' }; // (a landmark's 2 m cell, and then its triangles, withoutFine)
      return { ok: true, z: f.z, kind: f.kind };
    }
    // is a strip's or a deck's slab in the body of someone whose feet are at z at (x, y), between knee and head? (as
    // walk keeps you out of: for a line the crowd walks at its own height, game.js crowdNet, #399)
    function bodyIn(x, y, z) {
      for (const s of stripsAt(x, y)) { const h = stripHeight(s, x, y); if (h != null && h > z + KNEE && h - (s.thickness || 3) < z + HEAD) return true; }
      let low = false;
      decksAt(x, y, (h, d) => { if (h > z + KNEE && h - (d.th || 1) < z + HEAD) low = true; });
      return low;
    }
    // A deck's slab and parapets are as solid to a car's body as a wall (decks.js mesh draws them: the slab THICK, d.th,
    // under the surface, a parapet DECK_PARAPET over it d.par inside each edge, none where another deck at that level
    // carries on past the edge). They were a floor and nothing else: driven at the side of the Shuto's ramp at Shibuya,
    // where its deck stands a metre or two over the road, the car went on into the slab, and from the deck through the
    // parapet (the owner's report, tools/deck_drive.js). z: the floor under the body there; the body from kerb to top.
    const DECK_PARAPET = 0.9;
    const deckEdge = (d, x, y) => {
      const ex = (d.bx - d.ax) / d.L, ey = (d.by - d.ay) / d.L, dx = x - d.ax, dy = y - d.ay, u = dx * ex + dy * ey, sv = -dx * ey + dy * ex;
      const t = Math.max(0, Math.min(1, u / d.L)), hs = d.hl ? (sv > 0 ? d.hl : d.hr) : null;
      return { ex, ey, u, sv, hw: hs ? hs[0] + (hs[1] - hs[0]) * t : d.hw, h: d.az + (d.bz - d.az) * t };
    };
    // is the parapet on this side of d drawn? (not where another deck at its level carries on past its edge)
    const parapetDrawn = (d, e, s, x, y) => {
      if (!d.par) return false;
      if (d.pl !== undefined) return s > 0 ? d.pl : d.pr; // (as the mesh draws them: decks.js parapetSides, handed on by game.js)
      const k = e.hw - Math.abs(e.sv) + 0.6, ox = x - e.ey * s * k, oy = y + e.ex * s * k;
      let other = false;
      decksAt(ox, oy, (h, d2) => { if (d2 !== d && Math.abs(h - e.h) < 1.5) other = true; });
      return !other;
    };
    const decksNear = (x, y, r, fn) => {
      const seen = new Set();
      for (let c = Math.floor((x - r) / DG); c <= Math.floor((x + r) / DG); c++) for (let w = Math.floor((y - r) / DG); w <= Math.floor((y + r) / DG); w++) {
        const l = deckGrid.get(c * 65536 + w);
        if (l) for (const i of l) if (!seen.has(i)) { seen.add(i); fn(decks[i]); }
      }
    };
    const deckNear = (x, y, r) => { let n = false; decksNear(x, y, r, () => { n = true; }); return n; };
    // what of a deck is in a body at (x, y) standing on z: 'slab', 'parapet' or null
    function deckHit(x, y, z, top = HEAD, kerb = 0.3) {
      let hit = null;
      decksAt(x, y, (h, d) => {
        if (hit) return;
        if (h > z + kerb && h - (d.th || 1) < z + top) { hit = 'slab'; return; }
        const e = deckEdge(d, x, y), s = e.sv >= 0 ? 1 : -1;
        if (d.par && Math.abs(e.sv) >= e.hw - d.par && h + DECK_PARAPET > z + kerb && h < z + top && parapetDrawn(d, e, s, x, y)) hit = 'parapet';
      });
      return hit;
    }
    // a circle of radius r at (x, y), standing on z, pushed across out of the decks' slabs (met from beside them) and
    // parapets (from beside or from the deck): { x, y }. A body that would be under a slab is not pushed out sideways
    // (a ramp's foot standing more than a kerb over the road is a ledge: cars.js puts the car back, deckHit)
    function pushDeck(x, y, z, r, top = HEAD, kerb = 0.3) {
      let px = x, py = y;
      decksNear(x, y, r + 0.5, d => {
        const e = deckEdge(d, px, py);
        if (e.u < -r || e.u > d.L + r) return; // (and a radius past its ends: at a bend's outer corner a body was past both pieces)
        const av = Math.abs(e.sv), s = e.sv >= 0 ? 1 : -1;
        if (av >= e.hw + r) return;
        let want = null;
        if (av > e.hw && e.h > z + kerb && e.h - (d.th || 1) < z + top) want = e.hw + r;
        else if (d.par && e.h + DECK_PARAPET > z + kerb && e.h < z + top && av + r > e.hw - d.par && parapetDrawn(d, e, s, px, py)) {
          if (av > e.hw - d.par / 2) want = e.hw + r;                       // (beside it, off the deck: out)
          else if (Math.abs(e.h - z) < 0.6) want = Math.max(0, e.hw - d.par - r); // (on the deck: back in)
        }
        if (want === null) return;
        const dv = s * want - e.sv;
        px += -e.ey * dv; py += e.ex * dv;
      });
      return { x: px, y: py };
    }
    // the glass along a strip's sides (its "balustrade": {v, u: [u0, u1], h}, an escalator's, from newel to newel, v
    // either side of the middle, h over the step): no wall in the collision world, standing closer to the steps than a
    // body is wide, so a walker stopped only at the steps' edge (0.13 m from it), and walked or ran on, the feet and
    // hands of the stride went 0.3 m into it, and a body that stepped on at the side rode with a shoulder in it
    // (tools/glass_body.js). A pane holds a walker's middle a body's radius and a hand's width from it, on the side the
    // walker was on
    const panes = strips.filter(s => s.balustrade).flatMap(s => [-1, 1].map(side => ({ s, side, v: s.balustrade.v, u: s.balustrade.u, h: s.balustrade.h })));
    const PANE_R = 0.4; // (a body's radius and a hand's width: on the steps, within 0.2 m of their middle, as they hold a rider)
    function paneOut(x0, y0, x, y, z, r = PANE_R) {
      let out = null;
      for (const q of panes) {
        const s = q.s, [u0, v0] = stripUV(s, x0, y0);
        if (u0 < q.u[0] - r - 1 || u0 > q.u[1] + r + 1) continue;
        const [u, v] = stripUV(s, x, y), uc = Math.max(q.u[0], Math.min(q.u[1], u)), zb = interp(s.us, s.zs, uc);
        if (z + HEAD < zb || z + 0.1 > zb + q.h) continue; // (the body from the ankle to the head, the glass from the step to the handrail)
        // (inner: the walker was on the steps' side of this pane; d: how far the middle is now on that side of its plane)
        const inner = q.side * v0 <= q.v, d = inner ? q.v - q.side * v : q.side * v - q.v, du = u - uc;
        let nu = u, nd;
        if (Math.abs(du) > 1e-6) { const dist = Math.hypot(du, d); if (dist >= r) continue; const k = r / Math.max(dist, 1e-6); nu = uc + du * k; nd = d * k; } // (round a newel's end)
        else { if (d >= r) continue; nd = r; }
        const nv = q.side * (inner ? q.v - nd : q.v + nd);
        x = s.origin[0] + s.axis[0] * nu - s.axis[1] * nv; y = s.origin[1] + s.axis[1] * nu + s.axis[0] * nv;
        out = [x, y];
      }
      return out;
    }
    // What stops a walker and nothing else (a hero level's guard rails, game.js heroFence; issue 157): upright boxes
    // [x0, y0, x1, y1, zlo, zhi] in a collision world of their own, which slide and walk read and a car's, the camera's and
    // the sound's queries of the world do not (a car called to the kerb read a rail behind it as a wall it was wedged
    // against, and stopped 72 m off). Made again whole as each level's come: a few hundred boxes
    let fence = null;
    const fenceList = [];
    function addFences(B) {
      if (!B.length) return;
      fenceList.push(...B);
      fence = OECollision.create(4);
      for (const b of fenceList) fence.addBox(b[0], b[1], b[2], b[3], b[4], b[5], LFINE, -1);
      fence.build();
    }
    // push a car's body circle (radius r, its bottom at z) out of the guard rails as drawn (addFences): a car driven at a
    // rail stops at it, as at a wall. Only the body's own step asks this (cars.js collide, follow); the queries that look
    // for a place at the kerb, the camera's and the sound's keep reading the world without the rails, as above (your own car set down at the kerb asks fenceHit, below, on its own). {x, y}
    // (bottom: where the body starts over its feet. A walker's starts at the knee, a lip under it stepped over; a car's
    // starts at its body's underside, and a rail's lower bar at 0.4 m, at the knee's edge, went into the bonnet from the
    // pavement: tools/car_rail.js, 11 December 2026)
    function pushFence(x, y, z, r, top = HEAD, bottom = KNEE) {
      return fence ? fence.depenetrate(x, y, r, z + bottom, z + top) : { x, y };
    }
    // move a walker whose feet are at z by (dx, dy), sliding along walls and round the cars
    // in `movers` (the traffic, which sets it) and the lamp posts and trunks in `posts`
    // (streets.js, which game.js sets): {x, y, hit}
    function slide(x, y, z, dx, dy) {
      const f = floorAt(x, y, z), skip = passes(z, !!f && isDeck(f.kind), !!f && f.kind === 'promenade', !!f && f.kind === 'room');
      if (f && f.kind === 'landmark' && f.z > z) z = f.z; // stepping up onto a landmark's floor: the body clears its edge
      const m = col.slide(x, y, dx, dy, R, z + KNEE, z + HEAD, skip);
      if (roomCol && f && f.kind === 'room') { const q = roomCol.slide(x, y, m.x - x, m.y - y, R, z + KNEE, z + HEAD); m.x = q.x; m.y = q.y; if (q.hit) m.hit = true; } // (a room's walls, setRooms)
      if (fence) { const q = fence.slide(x, y, m.x - x, m.y - y, R, z + KNEE, z + HEAD); if (q.hit && !col.overlap(q.x, q.y, R, z + KNEE, z + HEAD, skip)) { m.x = q.x; m.y = q.y; m.hit = true; } else if (q.hit) { m.x = x; m.y = y; m.hit = true; } }
      if (panes.length) { const q = paneOut(x, y, m.x, m.y, z); if (q) { m.x = q[0]; m.y = q[1]; m.hit = true; } }
      let o = m;
      if (api.movers) o = api.movers.pushOut(o.x, o.y, R, z); // (the cars on this level)
      if (api.posts && !(f && f.kind === 'promenade')) o = api.posts.pushOut(o.x, o.y, R, z); // (none stand in a sunken promenade: the street's over it)
      if (o.x === m.x && o.y === m.y) return m;
      // pushed out of a car's side or round a post: keep that, unless it puts the walker in a wall
      if (!col.overlap(o.x, o.y, R, z + KNEE, z + HEAD, skip)) return { x: o.x, y: o.y, hit: m.hit };
      return { x, y, hit: m.hit };
    }
    // is a walker whose feet are at about z, at (x, y), inside a wall (a circle of radius r between
    // knee and head height)? A look at the 2 m surface model round it first, for speed
    function solid(x, y, z, r = 0.1) {
      const k = cellOf(x, y);
      if (k < 0) return false;
      let near = false;
      for (let a = -1; a <= 1 && !near; a++) for (let b = -1; b <= 1 && !near; b++) {
        const q = k + a * DSM.nx + b;
        if (q >= 0 && q < DSM.ids.length && ((DSM.ids[q] >= 0 && DSM.data[q] > z + KNEE) || solidCell(q, z + KNEE, z + HEAD))) near = true;
      }
      if (!near) return false;
      const f = floorAt(x, y, z + 0.3), fz = f ? f.z : z;
      if (coarseOnly && solidNear(x, y, r, fz + KNEE, fz + HEAD) && triHit(x, y, r, fz + KNEE, fz + HEAD)) return true; // (a landmark's 2 m cells within r, and then its triangles, withoutFine)
      return col.overlap(x, y, r, fz + KNEE, fz + HEAD, passes(fz, !!f && isDeck(f.kind), !!f && f.kind === 'promenade', !!f && f.kind === 'room'));
    }
    function solidCell(k, za, zb) { const l = solid0.get(k); if (!l) return false; for (let i = 0; i < l.length; i += 2) if (l[i] < zb && l[i + 1] > za) return true; return false; }
    // ... in any 2 m cell a circle of radius r at (x, y) reaches: a wall in the next cell, within a walker's radius, is in its body
    // too (the cell under the middle alone let the crowd's lines run 0.1 to 0.35 m from a subway entrance's frame, issue 496)
    function solidNear(x, y, r, za, zb) {
      for (const dx of [-r, 0, r]) for (const dy of [-r, 0, r]) { const k = cellOf(x + dx, y + dy); if (k >= 0 && solidCell(k, za, zb)) return true; }
      return false;
    }
    // push a circle of radius r whose bottom is at z out of the walls it overlaps, between knee
    // height and z + top (a car's body: kerbs and low walls are the floor's business): {x, y}
    function push(x, y, z, r, top = HEAD) {
      const f = floorAt(x, y, z);
      if (f && f.kind === 'landmark' && f.z > z) z = f.z;
      return col.depenetrate(x, y, r, z + KNEE, z + top, passes(z, !!f && isDeck(f.kind), !!f && f.kind === 'promenade', !!f && f.kind === 'room'));
    }
    // lowest height a flying or floating body may occupy at (x, y): what is directly below
    function groundBelow(x, y, z) {
      let g = isWater(x, y) ? 0 : Math.max(0, terrain(x, y));
      const u = under(x, y);
      if (u !== null && g > z + 0.5) g = Math.max(0, u); // under a slab
      const bt = col.topAt(x, y, Infinity, BUILDING);
      if (bt > g) g = bt;
      const k = cellOf(x, y);
      if (k >= 0 && pierAt(k) > g) g = pierAt(k);
      for (const s of stripsAt(x, y)) { const h = stripHeight(s, x, y); if (h != null && h <= z + 0.5 && h > g) g = h; }
      decksAt(x, y, h => { if (h <= z + 0.5 && h > g) g = h; });
      const l = solid0.get(k);
      if (l) for (let i = 0; i < l.length; i += 2) if (l[i + 1] <= z + 0.5 && l[i + 1] > g) g = l[i + 1];
      return g;
    }
    // the lowest a camera's eye may be at (x, y) near height z. groundBelow is a flying body's: the top of any building or
    // pier over the point, whatever its height, so a helicopter never comes down under a roof. An eye under a viaduct, a
    // deck or a station's slab is not under a roof it must be lifted onto: photo mode's lens was put on the Ginza line's
    // deck, 8 m over the street it was turned on (tools/stray_play.js). Here a solid wholly over the eye is a ceiling; one
    // the eye is inside lifts it out over the top, as groundBelow does
    function eyeGround(x, y, z) {
      let g = isWater(x, y) ? 0 : Math.max(0, terrain(x, y));
      const u = under(x, y);
      if (u !== null && g > z + 0.5) g = Math.max(0, u);
      const bt = col.topAt(x, y, z + 0.5, BUILDING);
      if (bt > g) g = bt;
      const P = col.prismAt(x, y, BUILDING); // (a prism(pi) object, or null: the highest solid over the point)
      if (P && P.zlo <= z + 0.5 && P.zhi > g) g = P.zhi; // (the eye inside it: out over its top)
      const k = cellOf(x, y);
      if (k >= 0 && pierAt(k) > g && pierAt(k) <= z + 0.5) g = pierAt(k);
      for (const s of stripsAt(x, y)) { const h = stripHeight(s, x, y); if (h != null && h <= z + 0.5 && h > g) g = h; }
      decksAt(x, y, h => { if (h <= z + 0.5 && h > g) g = h; });
      const l = solid0.get(k);
      if (l) for (let i = 0; i < l.length; i += 2) if (l[i + 1] <= z + 0.5 && l[i + 1] > g) g = l[i + 1];
      return g;
    }
    // can a walker get somewhere from (x, y), feet at z? A walk over a 2.5 m grid, in steps of a
    // third, that reaches n places
    function roomy(x, y, z, n, closed) {
      const seen = new Set(['0,0']), q = [[0, 0, z]];
      for (let h = 0; h < q.length && q.length < n; h++) {
        const [i, j, zz] = q[h];
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const key = `${i + di},${j + dj}`;
          if (seen.has(key)) continue;
          let cz = zz, ok = true;
          for (let k = 1; k <= 3 && ok; k++) { const w = walk(x + (i + di * k / 3) * 2.5, y + (j + dj * k / 3) * 2.5, cz); ok = w.ok; if (ok) cz = w.z; }
          if (ok) { seen.add(key); q.push([i + di, j + dj, cz]); }
        }
      }
      if (q.length < n && closed) for (const [i, j] of q) closed.add(`${Math.floor(x / 2.5) + i},${Math.floor(y / 2.5) + j}`); // a place shut in: no need to try its other spots
      return q.length >= n;
    }
    // the nearest place to (x, y) where someone can stand, on the floor reached from z (or from
    // the ground there, where that is higher: off a bank, up on the quay): not in a wall, on firm
    // ground rather than a bank sloping into the water where one is near, and with room to walk
    // away (room: places a walk from there must reach); ok(x, y) can turn spots down (beside
    // someone already standing there). {x, y, z, kind} or null
    function stand(x, y, z, { rMax = 30, ok = null, room = 0 } = {}) {
      const closed = new Set();
      for (const firm of [true, false]) for (let r = 0; r <= rMax; r += 0.5) {
        const n = r ? Math.ceil(2 * Math.PI * r / 0.5) : 1;
        for (let k = 0; k < n; k++) {
          const a = 2 * Math.PI * k / n, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r, f = floorAt(px, py, Math.max(z, terrain(px, py) + 1));
          if (!f || (firm && f.kind === 'ground' && onShore(px, py) && slope(px, py) > 0.15) || (ok && !ok(px, py))) continue;
          if (room && closed.has(`${Math.floor(px / 2.5)},${Math.floor(py / 2.5)}`)) continue;
          const w = walk(px, py, f.z);
          if (w.ok && (!room || roomy(px, py, w.z, room, closed))) return { x: px, y: py, z: w.z, kind: w.kind };
        }
      }
      return null;
    }
    // is a circle of radius r around (x, y) between za and zb free of buildings and landmark solids?
    function free(x, y, za, zb, r = 2) { return !col.overlap(x, y, r, za, zb); }
    // room for a body of radius r standing on the floor at z (x, y), from knee height to z + top,
    // passing what a walker there passes (a car on the road, a walker wider than R)
    function room(x, y, z, r, top = HEAD, onDeck = false) { return !col.overlap(x, y, r, z + KNEE, z + top, passes(z, onDeck)); }
    // the camera alone stops at these: the landmark faces whose material is "camera" but not solid, such
    // as the soffit of a slab walked under on a patch (Sydney's Lower Concourse colonnade), which the
    // collision world leaves to the patch; as triangles [ax, ay, az, e1, e2, bounds] in local metres
    const camTris = [];
    for (const m of D.LM.meshes || []) {
      const mat = (D.LM.materials || {})[m.material] || {};
      if (!mat.camera || mat.solid !== false) continue;
      const p = m.position, idx = m.index;
      for (let t = 0; t < idx.length; t += 3) {
        const v = [idx[t], idx[t + 1], idx[t + 2]].map(i => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
        const lo = [0, 1, 2].map(k => Math.min(v[0][k], v[1][k], v[2][k]) - PROBE), hi = [0, 1, 2].map(k => Math.max(v[0][k], v[1][k], v[2][k]) + PROBE);
        camTris.push([v[0], [0, 1, 2].map(k => v[1][k] - v[0][k]), [0, 1, 2].map(k => v[2][k] - v[0][k]), lo, hi]);
      }
    }
    // the camera alone stops at these too: what a part draws over a walker that is not solid to the walk (secrets.js: the
    // bars' eaves, lanterns, signs and the things at their feet), as prisms { ring: [x, y, ...], z0, z1 } in sets by
    // key, handed in while the part is built and taken back (null) when it is let go. Held at the street's distance,
    // the lens went through them, and nothing in the collision world said so (docs/SECRETS.md)
    const camSets = new Map();
    let camCol = null;
    function setCamSolids(key, list) {
      if (list && list.length) camSets.set(key, list); else camSets.delete(key);
      camCol = null;
      if (!camSets.size) return;
      camCol = OECollision.create(2);
      for (const L of camSets.values()) for (const w of L) camCol.add([w.ring], w.z0, w.z1, LFINE, -1);
      camCol.build();
    }
    // the fraction of the segment (local x, y, z) a -> b before the probe meets one of camTris, or 1
    function camHit(ax, ay, az, bx, by, bz) {
      const d = [bx - ax, by - ay, bz - az], len = Math.hypot(d[0], d[1], d[2]) || 1;
      const lo = [Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz)], hi = [Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz)];
      let f = 1;
      for (const [o, e1, e2, tl, th] of camTris) {
        if (hi[0] < tl[0] || lo[0] > th[0] || hi[1] < tl[1] || lo[1] > th[1] || hi[2] < tl[2] || lo[2] > th[2]) continue;
        const px = d[1] * e2[2] - d[2] * e2[1], py = d[2] * e2[0] - d[0] * e2[2], pz = d[0] * e2[1] - d[1] * e2[0]; // Moller-Trumbore
        const det = e1[0] * px + e1[1] * py + e1[2] * pz;
        if (Math.abs(det) < 1e-9) continue;
        const sx = ax - o[0], sy = ay - o[1], sz = az - o[2], u = (sx * px + sy * py + sz * pz) / det;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1[2] - sz * e1[1], qy = sz * e1[0] - sx * e1[2], qz = sx * e1[1] - sy * e1[0];
        const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det, t = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / det;
        if (v < 0 || u + v > 1 || t < 0 || t > 1) continue;
        f = Math.min(f, Math.max(0, t - PROBE / len));
      }
      return f;
    }
    // how far along the segment a -> b (three.js world coordinates) the camera probe gets
    // before touching a building, a landmark or a deck's slab: a fraction 0..1, or 1 when clear
    function clearFraction(a, b) {
      // (from inside a room, setRooms, through its building's prism to its own walls)
      const inR = roomFloors.length && roomAt(a.x, -a.z, a.y, -2.6, 0.3), skip = inR ? roomSkip : undefined;
      let f = Math.min(col.sweepSphere(a.x, -a.z, a.y, b.x, -b.z, b.y, PROBE, skip), camTris.length ? camHit(a.x, -a.z, a.y, b.x, -b.z, b.y) : 1);
      if (roomCol) f = Math.min(f, roomCol.sweepSphere(a.x, -a.z, a.y, b.x, -b.z, b.y, PROBE));
      if (camCol) f = Math.min(f, camCol.sweepSphere(a.x, -a.z, a.y, b.x, -b.z, b.y, PROBE));
      if (!decks.length && !upperSlabs.length) return f;
      // a deck's slab, and the body of a slab over a city's fine walking level (a patch's "upper": from its
      // soffit, clear_m over the floor, to its top), which a gap in the meshes drawn round it (a
      // stairwell's opening) would otherwise let the camera into
      const n = Math.ceil(f * a.distanceTo(b) / 0.25);
      for (let i = 1; i <= n; i++) {
        const t = f * i / n, x = a.x + (b.x - a.x) * t, y = -(a.z + (b.z - a.z) * t), z = a.y + (b.y - a.y) * t;
        let hit = false;
        if (decks.length) decksAt(x, y, (h, d) => { if (z > h - d.th - PROBE && z < h + PROBE) hit = true; });
        if (!hit && upperSlabs.length) hit = inSlab(x, y, z);
        if (hit) return f * (i - 1) / n;
      }
      return f;
    }
    // (a guard rail in a circle of radius r between zlo and zhi: what a car set down at the kerb asks, game.js parkClear,
    // so that your car called to the kerb is not set down with a rail through it)
    const fenceHit = (x, y, r, zlo, zhi) => !!fence && fence.overlap(x, y, r, zlo, zhi);
    // (what the set-up made of the map before anything was walked: the collision world's boxes and the triangles filed for the
    // fine tiles, counted and hashed. tools/bake_setup.js --compare takes it from a page that computed the set-up and from one
    // that read it from the bake: a step baked with a side effect lost, the landmarks' fine tiles behind landmarkCells, left a
    // page from the bake with no wall at the Hachiko gate's card machine and no ceiling in the Scramble's passage, and the baked
    // values themselves compared alike, December 2026)
    const sig = () => {
      let n = 0, h = 0;
      for (const k of [...tileTris.keys()].sort((a, b) => a - b)) for (const T of tileTris.get(k)) { n++; for (const P of T) for (const v of P) h = (Math.imul(h, 31) + Math.round(v * 100)) | 0; h = (Math.imul(h, 31) + k + (T.edges ? 1 : 0) + (T.under || 0) * 2 + (T.check ? 8 : 0) + (T.rl != null ? Math.round(T.rl * 100) : 0)) | 0; }
      return { boxes: col.count, tiles: tileTris.size, tris: n, hash: h };
    };
    const api = { sig, cellsOut, drawnGround, drawnAt, drawnTiles: () => [...drawnTiles.values()].map(D => [D.bytes, D.shown()]), placing(on) { placing = Math.max(0, placing + (on ? 1 : -1)); }, addFences, setCamSolids, pushFence, fenceHit, get fences() { return fenceList.length; }, inWell, lift, paveAt, setRooms, roomAt, get rooms() { return roomFloors.length; }, bare: (x, y) => { const t0 = tri, z = bare(x, y); tri = t0; return z; }, under, terrainBelow, ceilingAt, ceilOver, approaches, stripBeside, isWater, onShore, offGround, surfaceAt, addDecks, decksAt, deckNear, deckHit, pushDeck, floorAt, walk, bodyIn, stand, slide, paneOut, solid, push, groundBelow, eyeGround, free, room, isDeck, clearFraction, buildingTop, buildingId, landmarkHit, strips, stripUV, stripHeight, terrain, passageFloor, inland, passages: (D.LM && D.LM.passages) || [], tops, col, get fineBoxes() { return fineBoxes; }, get fineMs() { return fineMs; }, get startMs() { return startMs; }, get sweepMs() { return sweepMs; }, get tiles() { let n = 0; for (const [k] of tileTris) if (tileDone[k] === 2) n++; return [n, tileTris.size]; }, prefetch, layAll, withoutFine, STEP, DROP, R, BUILDING, LANDMARK, LFINE, movers: null, posts: null };
    return api;
  }
  // a ceiling's cells from triangles [[x, y, z] x 3] (local metres) over the square (ax, ay) to + n * cell: each cell keeps the
  // heights of the flat triangles over its middle (|n.z| over 0.7: a soffit, or the top of the slab over it) in layers
  // 0.15 m apart, and a height is kept only where at least 70% of the cells within a metre round it have one within half
  // a metre of it: a ceiling, not a lone sign's or lamp's underside. Returns (x, y, z) => the lowest kept over z, or null
  // (nav.js ceilOver for the landmarks, game.js heroSoffit for the hero levels: issue 208)
  function soffits(tris, ax, ay, n, cell) {
    const cells = new Map();
    const add = (c, z) => { let l = cells.get(c); if (!l) cells.set(c, l = []); for (let k = 0; k < l.length; k++) if (Math.abs(l[k] - z) < 0.15) { if (z < l[k]) l[k] = z; return; } l.push(z); };
    for (const [[px, py, pz], [qx, qy, qz], [rx, ry, rz]] of tris) {
      const ux = qx - px, uy = qy - py, uz = qz - pz, wx = rx - px, wy = ry - py, wz = rz - pz, nz = ux * wy - uy * wx, nl = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, nz);
      if (!(nl > 1e-9) || Math.abs(nz / nl) < 0.7) continue;
      const den = (qy - ry) * (px - rx) + (rx - qx) * (py - ry);
      const i0 = Math.max(0, Math.floor((Math.min(px, qx, rx) - ax) / cell)), i1 = Math.min(n - 1, Math.floor((Math.max(px, qx, rx) - ax) / cell));
      const j0 = Math.max(0, Math.floor((Math.min(py, qy, ry) - ay) / cell)), j1 = Math.min(n - 1, Math.floor((Math.max(py, qy, ry) - ay) / cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = ax + (i + 0.5) * cell, y = ay + (j + 0.5) * cell, l1 = ((qy - ry) * (x - rx) + (rx - qx) * (y - ry)) / den, l2 = ((ry - py) * (x - rx) + (px - rx) * (y - ry)) / den;
        if (l1 >= -0.02 && l2 >= -0.02 && l1 + l2 <= 1.02) add(j * n + i, l1 * pz + l2 * qz + (1 - l1 - l2) * rz);
      }
    }
    const R = Math.max(1, Math.round(1 / cell)), ring = [];
    for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) if (di * di + dj * dj <= R * R) ring.push([di, dj]);
    const kept = new Map();
    for (const [c, l] of cells) {
      const i = c % n, j = (c - i) / n, out = [];
      for (const z of l) {
        let k = 0;
        for (const [di, dj] of ring) { const ii = i + di, jj = j + dj, m = ii >= 0 && jj >= 0 && ii < n && jj < n && cells.get(jj * n + ii); if (m && m.some(q => Math.abs(q - z) < 0.5)) k++; }
        if (k >= 0.7 * ring.length) out.push(z);
      }
      if (out.length) kept.set(c, out.sort((a, b) => a - b));
    }
    if (!kept.size) return null;
    const f = (x, y, z) => {
      const i = Math.floor((x - ax) / cell), j = Math.floor((y - ay) / cell);
      if (i < 0 || j < 0 || i >= n || j >= n) return null;
      const l = kept.get(j * n + i);
      if (l) for (const q of l) if (q > z) return q;
      return null;
    };
    f.cells = kept.size;
    return f;
  }
  return { create, soffits };
})();
