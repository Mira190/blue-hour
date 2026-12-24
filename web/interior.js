// Rooms behind a landmark's windows (landmarks.json "interior": {"room_m": [w, h, d], "win_m": [w, h]}):
// interior mapping, as web/buildings.js draws the generic buildings' windows and as games draw a city's
// (a ray from the eye through the glass meets the back wall, the floor, the ceiling or a side wall of a
// box room behind it). The glass's texture coordinates are metres across the opening from its left jamb
// and up from its sill; the room is room_m wide (centred on the opening), high (from a floor 0.9 m under
// the sill) and deep. By day the room is dim, lit from the window; after dark it takes the material's
// emissive (its lamps: a floodlit material's glow, which the night turns up), brightest on the ceiling's
// light and falling off to the back. Each room's walls are a shade of their own.
// Shared by every city and by the hero levels' windows (web/game/hero.js win* materials may call apply).
'use strict';
window.OEInterior = (function () {
  // where a vertex and its normal are in the world, for the ray from the eye. A mesh the page has put in a batch (batch.js)
  // or draws as instances has a matrix of its own beside the object's: left out, the ray came from tens of metres away (L131)
  const worldOf = (pos, nrm) => `
  { mat4 oeM = modelMatrix;
    #ifdef USE_INSTANCING
      oeM = oeM * instanceMatrix;
    #elif defined(USE_BATCHING)
      oeM = oeM * batchingMatrix;
    #endif
    ${pos} = (oeM * vec4(transformed, 1.0)).xyz; ${nrm} = normalize(mat3(oeM) * objectNormal); }`;
  // mat: a MeshStandardMaterial whose mesh has uv in metres; spec: landmarks.json "interior"; night: {value} 0..1
  function apply(mat, spec, { night = { value: 0 } } = {}) {
    const [rw, rh, rd] = spec.room_m || [3.6, 3.4, 4.5], [ww, wh] = spec.win_m || [1.5, 2.6];
    mat.defines = Object.assign(mat.defines || {}, { USE_UV: '' });
    const own = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      if (own) own(sh, r);
      Object.assign(sh.uniforms, { uIrRoom: { value: new THREE.Vector3(rw, rh, rd) }, uIrWin: { value: new THREE.Vector2(ww, wh) }, uIrNight: night });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIrW; varying vec3 vIrN;')
        .replace('#include <project_vertex>', `#include <project_vertex>
${worldOf('vIrW', 'vIrN')}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 uIrRoom; uniform vec2 uIrWin; uniform float uIrNight; varying vec3 vIrW; varying vec3 vIrN;
float irH(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 N = normalize(vIrN), V = normalize(vIrW - cameraPosition);
    if (dot(V, N) > 0.0) N = -N; // (glass drawn from either side: the room is on the far side of it)
    vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-5));
    // where the eye's ray enters the room's box, in the room's own units (0..1 across and up, 0..1 deep)
    vec2 p0 = vec2((vUv.x + 0.5 * (uIrRoom.x - uIrWin.x)) / uIrRoom.x, (vUv.y + 0.9) / uIrRoom.y);
    vec3 d = vec3(dot(V, T) / uIrRoom.x, V.y / uIrRoom.y, -dot(V, N) / uIrRoom.z);
    vec3 inv = 1.0 / max(abs(d), vec3(1e-4));
    float tx = (d.x > 0.0 ? 1.0 - p0.x : p0.x) * inv.x, ty = (d.y > 0.0 ? 1.0 - p0.y : p0.y) * inv.y, tz = inv.z;
    float t = min(min(tx, ty), tz);
    vec3 hp = vec3(p0, 0.0) + d * t;
    vec2 id = floor(vIrW.xz / uIrRoom.x * 0.7 + vIrW.y / uIrRoom.y);
    float rr = irH(id);
    vec3 wallC = mix(vec3(0.72, 0.66, 0.56), vec3(0.6, 0.62, 0.6), rr);
    vec3 c;
    if (tz <= t * 1.0001 + 1e-5) {
      c = wallC;
      c *= 1.0 - 0.45 * step(0.4, rr) * step(hp.y, 0.3) * step(0.2, hp.x) * step(hp.x, 0.8); // a cabinet, a desk
      c = mix(c, vec3(0.25, 0.2, 0.16), step(0.75, rr) * step(0.35, hp.y) * step(hp.y, 0.75) * step(0.3, hp.x) * step(hp.x, 0.7)); // a picture
    } else if (ty <= t * 1.0001 + 1e-5) {
      c = d.y > 0.0 ? vec3(0.86, 0.84, 0.8) : mix(vec3(0.38, 0.27, 0.18), vec3(0.42, 0.36, 0.3), rr); // ceiling, floor
    } else c = wallC * 0.82;
    float depth = clamp(hp.z, 0.0, 1.0);
    float spot = d.y > 0.0 && ty <= t * 1.0001 + 1e-5 ? 1.0 + 1.5 * exp(-10.0 * dot(hp.xz - vec2(0.5, 0.45), hp.xz - vec2(0.5, 0.45))) : 1.0;
    vec3 lamp = totalEmissiveRadiance * spot * mix(1.25, 0.55, depth);
    vec3 day = c * 0.09 * (1.0 - uIrNight) * mix(1.0, 0.4, depth);
    // the room fades to its mean where a window is a pixel or two
    float far = smoothstep(0.08, 0.3, max(fwidth(vUv.x), fwidth(vUv.y)));
    totalEmissiveRadiance = mix(c * lamp + day, totalEmissiveRadiance * 0.7 + 0.04 * (1.0 - uIrNight), far); }`);
    };
    const key = mat.customProgramCacheKey && mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
    mat.customProgramCacheKey = () => `ir|${key ? key() : ''}`;
  }

  // ---------------------------------------------------------------------------------------------------------------
  // An office tower's storeys behind its curtain wall (a hero level's win* skin with "offices" in its game.json hero
  // entry: Scramble Square, cities/shibuya/hero_scramblesq.py; docs/HERO.md "Its floors after dark"). Each storey is a
  // room the eye's ray is traced into, as the city's own windows are (buildings.js), but an open office floor rather
  // than a box a window: the floor and the ceiling run on along the facade, so a ray seen through one pane may end in
  // the next pane. Kept plain and of one family, as the owner asked (November 2026: furniture, screens and chairs read
  // as clutter through the glass, and warm shop floors under cool offices as two buildings): every storey is a floor, a
  // white ceiling with unbroken rows of line luminaires along the glass, and the core's wall at the back, under one
  // neutral cool white; the shops, restaurants, sky lobby and gallery differ only in their height, depth, the tone of
  // their floor and how bright they are. Each storey is lit whole by its use's hours (offices emptying through the
  // evening, docs/NIGHT.md; a shop until closing). No downlights' dots, no blinds' patches: lines and bands alone.
  // The glass in front is the skin's own tile: the spandrel over each slab (no light), the frit thinning up the pane
  // (less of the room through it, and a haze of its light on it), and each pane's mullion, stepping along at each
  // storey as the tile steps them, so that the light stops where the tile draws a joint.
  // Farther off the room settles to its mean, then a zone's light to the share lit, so a far tower keeps its tone and
  // never sparkles.
  // The skin's texture coordinates: u in tiles of `tile` metres along the facade, v the tile's storey coordinate.
  // spec: base (1F's height), levels (each storey's floor over 1F, up to where the even storeys begin: storeys of their
  // real heights) or else shop_top and shop_storey (the shop floors' storeys to there), storey (the offices'),
  // spandrel and frit (shares of a storey, as the tile draws them), tile, rows, pane, shift and mullion (the tile's
  // joints), trans (the glass's share of the room's light), busy (the tower's evening against the city's), and floors:
  // [[from, to, use], ...] by storey index from 1F = 0, use one of office, shop, dining, lobby, gallery, plant.
  const USES = { office: 0, shop: 1, dining: 2, lobby: 3, gallery: 4, plant: 5 };
  function offices(mat, spec, { night = { value: 0 }, hour = { value: 20 } } = {}) {
    const S = Object.assign({ base: 0, shop_top: 0, shop_storey: 4.5, storey: 4.5, spandrel: 0.12, frit: 0.3, tile: 12, rows: 8,
      pane: 1.5, shift: 0.75, mullion: 0.06, trans: 0.55, busy: 1, floors: [] }, spec);
    const f = v => (+v).toFixed(4);
    // the storey coordinate from the height over 1F, and back: through the levels, then even storeys over the last
    const lv = (S.levels && S.levels.length > 1) ? S.levels : null;
    const scOf = lv
      ? lv.slice(1).map((b, i) => `h <= ${f(b)} ? ${f(i)} + (h - ${f(lv[i])}) / ${f(b - lv[i])} : `).join('') + `${f(lv.length - 1)} + (h - ${f(lv[lv.length - 1])}) / OF_S`
      : 'h <= OF_SHOP_TOP ? h / OF_SHOP_S : OF_SHOP_N + (h - OF_SHOP_TOP) / OF_S';
    const footOf = lv
      ? lv.slice(1).map((b, i) => `s <= ${f(i + 1)} ? ${f(lv[i])} + (s - ${f(i)}) * ${f(b - lv[i])} : `).join('') + `${f(lv[lv.length - 1])} + (s - ${f(lv.length - 1)}) * OF_S`
      : 's <= OF_SHOP_N ? s * OF_SHOP_S : OF_SHOP_TOP + (s - OF_SHOP_N) * OF_S';
    const useOf = (S.floors || []).map(([a, b, u]) => `fl > ${f(a - 0.5)} && fl < ${f(b + 0.5)} ? ${f(USES[u] != null ? USES[u] : 0)} : `).join('') + '0.0';
    // (the skin's light is its rooms', drawn here: whatever the model carried as its emission is let go)
    if (mat.emissiveMap) { mat.emissiveMap.dispose(); mat.emissiveMap = null; }
    mat.emissive.setRGB(0, 0, 0);
    mat.defines = Object.assign(mat.defines || {}, { USE_UV: '' });
    const DEF = `#define OF_BASE ${f(S.base)}\n#define OF_SHOP_TOP ${f(S.shop_top)}\n#define OF_SHOP_S ${f(S.shop_storey)}\n#define OF_S ${f(S.storey)}
#define OF_SHOP_N ${f(S.shop_top / S.shop_storey)}\n#define OF_SPAN ${f(S.spandrel)}\n#define OF_FRIT ${f(S.frit)}\n#define OF_TILE ${f(S.tile)}
#define OF_ROWS ${f(S.rows)}\n#define OF_PANE ${f(S.pane)}\n#define OF_SHIFT ${f(S.shift)}\n#define OF_MULL ${f(S.mullion)}\n#define OF_TRANS ${f(S.trans)}
#define OF_BUSY ${f(S.busy)}\n`;
    const own = mat.onBeforeCompile;
    mat.onBeforeCompile = (sh, r) => {
      if (own) own.call(mat, sh, r);
      sh.uniforms.uOfNight = night; sh.uniforms.uOfHour = hour;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOfW; varying vec3 vOfN;')
        .replace('#include <project_vertex>', `#include <project_vertex>
${worldOf('vOfW', 'vOfN')}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${DEF}${OF_COMMON.replace('OF_FOOT_OF', footOf)}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${OF_MAIN.replace('OF_USE_OF', useOf).replace('OF_SC_OF', scOf)}`);
    };
    const key = mat.customProgramCacheKey && mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
    mat.customProgramCacheKey = () => `of|${key ? key() : ''}`;
    mat.needsUpdate = true;
  }

  const OF_COMMON = `
uniform float uOfNight, uOfHour;
varying vec3 vOfW; varying vec3 vOfN;
// a hash of whole numbers, without sin (the same on every GPU)
float ofH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// the share of a filter w wide round x that falls in [a, b] of each period p: a line too fine for its pixels settles on
// its mean instead of shimmering (buildings.js pulse)
float ofP(float x, float a, float b, float p, float w) {
  float iw = p / max(w, 1e-4), d = clamp((b - a) / p, 0.0, 1.0), t = (x - a) / p, c = floor(t);
  float t0 = t - c - 0.5 / iw, t1 = t - c + 0.5 / iw;
  return ((floor(t1) - floor(t0)) * d + min(fract(t1), d) - min(fract(t0), d)) * iw;
}
float ofFoot(float s) { return OF_FOOT_OF; }
// the storey's room, kept plain and the same on every storey: an evenly lit floor, a white ceiling with its line luminaires in
// unbroken rows along the glass (rowP apart: the system ceilings of Japanese offices), and the core's wall at the back.
// p: metres along the facade, over the floor, and in from the glass; d: the eye's ray in the same axes; w: the pixel's
// footprint at the glass (m). Returns the light that leaves it toward the eye at the storey's light of 1, and in dayC
// what it gives back of the day's light through the glass
vec3 ofRoom(vec3 p, vec3 d, float Hc, float D, float rowP, vec3 floorC, vec3 wallC, float w, out vec3 dayC) {
  float tC = d.y > 0.0 ? (Hc - p.y) / d.y : 1e4, tF = d.y < 0.0 ? -p.y / d.y : 1e4, tB = (D - p.z) / d.z;
  float t = min(min(tC, tF), tB);
  vec3 q = p + d * t;
  // the footprint where the ray ends, from the pixel's own neighbours: far into the room and at a graze the rows of light
  // close up, and drawn finer than their pixels they broke into dots; filtered over it they settle into an even glow
  // (taken here, where every fragment of the skin comes, not under the branches below)
  float wq = max(fwidth(q.z), w) + 0.004, r0 = 0.5 * rowP;
  float rows = 4.0 * ofP(q.z, r0 - 0.06, r0 + 0.06, rowP, wq);
  float E, e = 0.0;
  vec3 c;
  if (tB <= t) { c = wallC; E = 0.5; }                                                   // the core's wall
  else if (tF <= t) { c = floorC; E = 0.86; }                                           // the floor, evenly lit
  else { c = vec3(0.82); E = 0.3; e = rows; }                                            // the ceiling and its rows of light
  E *= mix(1.0, 0.82, clamp(q.z / D, 0.0, 1.0));
  dayC = c * mix(1.0, 0.35, clamp(q.z / D, 0.0, 1.0));
  return c * E * 2.2 + e;
}
`;

  const OF_MAIN = `
  {
    vec3 oN = normalize(vOfN), oV = normalize(vOfW - cameraPosition);
    vec3 oT = normalize(cross(vec3(0.0, 1.0, 0.0), oN) + vec3(1e-6));
    float ax = vUv.x * OF_TILE, h = vOfW.y - OF_BASE;          // metres along the skin; over 1F
    float sc = OF_SC_OF; // the tile's storeys
    float fl = floor(sc), fy = sc - fl, foot = ofFoot(fl), S = ofFoot(fl + 1.0) - foot;
    float wx = max(fwidth(ax), 1e-4), ws = max(fwidth(sc), 1e-4), w = max(wx, ws * S); // the pixel's footprint (m; storeys)
    float use = OF_USE_OF;
    // the storey's use: its room, its brightness and its hours. One light for the whole tower, a neutral cool white
    // (about 4500 K, the city's offices' and the night's blue): the storeys differ in how bright they are and when,
    // never in colour (the owner's ask: one tower, one family of light)
    float hr = uOfHour, Hc = 2.9, D = 15.0, rowP = 3.2, gain = 1.0, open = 0.0;
    vec3 floorC = vec3(0.17, 0.175, 0.19), wallC = vec3(0.46, 0.46, 0.46);
    if (use < 0.5) {        // offices, emptying through the evening (buildings.js occupancy), floor by floor
      float staff = smoothstep(6.5, 8.5, hr) * (1.0 - smoothstep(17.0, 21.0, hr)), late = smoothstep(6.5, 8.5, hr) * (1.0 - smoothstep(19.0, 24.0, hr));
      open = clamp((0.05 + 0.55 * staff + 0.22 * late) * OF_BUSY, 0.0, 0.97);
    } else if (use < 1.5) { // shops, 10:00 to 21:00: higher, deeper in grey stone, and brighter
      Hc = 3.6; D = 11.0; rowP = 2.4; gain = 1.15; floorC = vec3(0.5); wallC = vec3(0.66);
      open = 0.06 + 0.92 * smoothstep(9.5, 10.0, hr) * (1.0 - smoothstep(21.0, 21.4, hr));
    } else if (use < 2.5) { // the restaurants, to 23:00: lower light
      Hc = 3.2; D = 11.0; rowP = 2.4; gain = 0.7; floorC = vec3(0.24); wallC = vec3(0.32);
      open = 0.04 + 0.94 * smoothstep(10.5, 11.0, hr) * (1.0 - smoothstep(23.0, 23.5, hr));
    } else if (use < 3.5) { // the sky lobby, lit to midnight, in pale stone
      Hc = 3.7; D = 16.0; gain = 1.0; floorC = vec3(0.7); wallC = vec3(0.68);
      open = 0.3 + 0.68 * smoothstep(6.5, 7.0, hr) * (1.0 - smoothstep(23.5, 24.0, hr));
    } else if (use < 4.5) { // the gallery under the roof, to 22:30, kept dim for the view out
      Hc = 3.6; D = 10.0; gain = 0.45; floorC = vec3(0.1); wallC = vec3(0.14);
      open = 0.02 + 0.96 * smoothstep(9.5, 10.0, hr) * (1.0 - smoothstep(22.5, 23.0, hr));
    }
    Hc = min(Hc, S * (1.0 - OF_SPAN) - 0.3);
    // which of it is lit, and in what light. The offices by the city's own rule for an office tower's windows
    // (buildings.js): in runs of 6 m along each floor (four panes, their edges on the panes' mullions, so a run is cut
    // where the glass is), the floors mostly lit or dark together with some runs apart, an odd pane dark, each run at
    // its own brightness (most at office light, a few bright) under cool white or, one in four, a warmer white. Lit a
    // storey at a time in one even cool white, nine in ten of its storeys lit at the blue hour, the tower read as a grey
    // ribbed column among lit ones (the owner, 27 November 2026: "at least as the other buildings are"). The rest (the
    // shops, the restaurants, the lobby, the gallery) a storey lit whole by its hours, as the city's shop floors are.
    // What is lit is settled at the glass, where the mullions are, not where the ray ends in the room. Farther off,
    // the share lit and the mean light: once a run is under a pixel or two, and once a storey is
    float shift = mod(mod(fl, OF_ROWS) * OF_SHIFT, 2.0 * OF_PANE);
    float pane = floor((ax - shift) / OF_PANE), unit = floor(pane / 4.0);
    float far = max(smoothstep(2.5, 6.0, w), smoothstep(0.75, 1.6, max(wx / (4.0 * OF_PANE), ws)));
    vec3 coolC = vec3(0.8, 0.9, 1.0), whiteC = vec3(1.0, 0.84, 0.62), lampC = vec3(0.88, 0.94, 1.0), meanC = lampC;
    float near, share = open;
    if (use < 0.5) {
      float rnd = ofH(vec2(pane, fl + 3.9)), unitR = mix(ofH(vec2(fl, 7.1)), ofH(vec2(unit, fl + 13.7)), 0.3), bR = ofH(vec2(unit, fl + 29.3));
      near = step(unitR, open) * step(0.12, rnd) * (0.25 + 0.6 * pow(bR, 1.5) + 0.5 * step(0.9, bR)) / 0.55 * (0.85 + 0.3 * rnd);
      lampC = ofH(vec2(unit, fl + 51.1)) < 0.75 ? coolC : whiteC; meanC = 0.75 * coolC + 0.25 * whiteC;
      share = 0.88 * open;
    } else near = step(ofH(vec2(fl, 7.1)), open) * (0.85 + 0.3 * ofH(vec2(fl, 5.1)));
    float L = mix(near, share, far) * gain * uOfNight;
    lampC = mix(lampC, meanC, far);
    float top = OF_SPAN + Hc / S;                              // the ceiling's line, in the storey
    float room = ofP(sc, OF_SPAN, top, 1.0, ws), plen = ofP(sc, top, 1.0, 1.0, ws);
    float day = 0.05 * (1.0 - uOfNight);
    // the room: traced near, its mean farther off
    float kMean = smoothstep(0.45, 1.3, w);
    // (traced for every fragment, so that the footprints taken inside are of neighbours traced too; the plant's is dark)
    vec3 mean = 0.62 * L * lampC + 0.25 * day;
    vec3 d = vec3(dot(oV, oT), oV.y, max(-dot(oV, oN), 0.02));
    vec3 p = vec3(ax, clamp((fy - OF_SPAN) * S, 0.002, Hc - 0.002), 0.0);
    vec3 dayC, lit = ofRoom(p, d, Hc, D, rowP, floorC, wallC, w, dayC);
    vec3 see = mix(lit * L * lampC + dayC * day, mean, kMean) * step(use, 4.5);
    // through the glass: its share of the light, less where the frit is printed (and a haze of the room's light on
    // the frit itself), nothing through the spandrel and the mullions; over the ceiling, the plenum's dark
    float frit = mix(pow(1.0 - clamp((fy - OF_SPAN) / OF_FRIT, 0.0, 1.0), 1.6) * 0.45, 0.06, smoothstep(0.15, 0.4, ws));
    float mull = ofP(ax, shift - 0.5 * OF_MULL, shift + 0.5 * OF_MULL, OF_PANE, wx);
    vec3 glow = see * OF_TRANS * (1.0 - 0.7 * frit) + frit * 0.18 * L * lampC;
    vec3 ofE = (glow * room + 0.012 * L * lampC * plen) * (1.0 - mull);
    totalEmissiveRadiance += ofE;
  }
`;
  // ---------------------------------------------------------------------------------------------------------------
  // A shop drawn once, seen from anywhere (docs/HERO.md, "The shops behind the glass"; blender/build_shops.py). The
  // picture's frame is the shop's opening exactly, so every point of the room lies in it: the eye's ray is taken to the
  // room's box, and that point's colour is read where it was drawn, on the line from it to the eye the picture was drawn
  // for. The walls, the ceiling and the aisles then turn as a room's do when you walk past. In front of it stands what is
  // set out behind the glass, square on, on its own plane, cut out by a mask of the distance to its edge. The rest of the picture the
  // material reads (signs, boards) is read as ever.
  // spec (the material's "rooms", cities/shibuya/hero.py): atlas [w, h], at [x, y] of the first room and show_at of the
  // first display (px, from the top), cell and show (px), pitch and show_pitch, cols, depth [m, ...] a shop, opening [w, h],
  // eye [across, up, out], show_m [height, how far behind the glass], mask_at, mask_pitch, mask_cols, mask (px), reach (the px
  // of the display its distance runs over, either side of the edge). Without show_at there is no display: a window upstairs.
  // blinds: the share of its windows with a blind some of the way down, each its own; flip: the rooms that may be seen
  // turned about (nothing written in them), so that two of one kind side by side are not one picture twice
  // shut: a room's closing hours by its window's class (0 to 7: whole turns of the atlas down the picture's v), late the room
  // seen after hours; reveal_at, reveal [px, how many]: the blocks a window's reveal reads its wall's colour from, its room a
  // whole turn along u, so that it is lit by the window and goes dark with it
  function pictures(mat, S, { hour = { value: 20 } } = {}) {
    const f = v => { const t = String(+(+v).toFixed(5)); return /[.e]/.test(t) ? t : `${t}.0`; }, v2 = a => `vec2(${f(a[0])}, ${f(a[1])})`;
    const rows = Math.ceil(S.depth.length / S.cols);
    const SHOW = S => `vec2 s = p + d.xy * (${f(S.show_m[1])} / d.z);                                      // and the display's plane
      if (s.x > 0.0 && s.x < prO.x && s.y > 0.0 && s.y < ${f(S.show_m[0])}) {
        vec2 u = vec2(s.x / prO.x, 1.0 - s.y / ${f(S.show_m[0])}), prMask = ${v2(S.mask)}, mc = vec2(mod(id, ${f(S.mask_cols)}), floor(id / ${f(S.mask_cols)}));
        at = ${v2(S.mask_at)} + mc * ${v2(S.mask_pitch)} + clamp(u * prMask, vec2(0.5 + 0.5 * prF), prMask - 0.5 - 0.5 * prF);
        float m = sRGBTransferOETF(vec4(textureGrad(emissiveMap, at / prA, prX * 0.5, prY * 0.5).ggg, 1.0)).g; // (the picture is read as light: back to what was written)
        m = clamp((m - 0.5) * ${f(2 * S.reach)} / prF + 0.5, 0.0, 1.0);
        at = ${v2(S.show_at)} + prC * ${v2(S.show_pitch)} + clamp(u * ${v2(S.show)}, vec2(prF), ${v2(S.show)} - prF);
        prE = mix(prE, textureGrad(emissiveMap, at / prA, prX, prY).rgb, m);
      }`;
    // is a window of class c in room k lit at this hour (the small hours are the night's end)
    const SHUT = S => `
uniform float uPrHour;
float prLit(float k, float c) {
  const float shut[${S.shut.length * 8}] = float[${S.shut.length * 8}](${S.shut.flat().map(f).join(', ')});
  float h = uPrHour < 5.0 ? uPrHour + 24.0 : uPrHour;
  return step(7.5 + 0.3 * c, h) * step(h, shut[int(k * 8.0 + mod(c, 8.0) + 0.5)]);
}`;
    // a reveal: its wall's colour, a matt face, and on it a share of its window's light
    const REVEAL = S => `vec2 rv = prU * prA - ${v2(S.reveal_at)};
      if (rv.x > 0.0 && rv.y > 0.0 && rv.x < ${f(S.reveal[0] * S.reveal[1])} && rv.y < ${f(S.reveal[0])}) {
        float rk = floor(vEmissiveMapUv.x);
        diffuseColor.rgb = textureLod(emissiveMap, prU, 0.0).rgb * 0.8; metalnessFactor = 0.0; roughnessFactor = 0.6;
        vec2 rm = (${v2(S.at)} + vec2(mod(rk, ${f(S.cols)}), floor(rk / ${f(S.cols)})) * ${v2(S.pitch)} + 0.5 * ${v2(S.cell)}) / prA;
        prE = (0.06 + diffuseColor.rgb) * textureLod(emissiveMap, rm, 6.0).rgb * 2.2 * prLit(rk, floor(vEmissiveMapUv.y));
      }`;
    // (upstairs) a window's own number, from where the room's corner stands in the world: the same over the whole pane
    const UP = S => `vec3 prAt = floor((vPrW - T * p.x - vec3(0.0, p.y, 0.0)) * 2.0 + 0.5);
      float r1 = fract(sin(dot(prAt, vec3(12.99, 78.23, 37.72))) * 43758.55), r2 = fract(r1 * 57.31 + 0.137);
      vec2 g = p;
      if (r2 < 0.5 && (${(S.flip || []).map(k => `abs(id - ${f(k)}) < 0.5`).join(' || ') || 'false'})) { p.x = prO.x - p.x; d.x = -d.x; }
      ${S.shut ? 'float prDim = prOpen > 0.5 || r1 < 0.3 ? 1.0 : 0.08; // (one in three that is shut has the light left on behind it; the rest are dark)' : ''}`;
    // the blind: slats lit by the room behind them, let down as far as whoever sits there wanted it
    const BLIND = S => `if (r1 < ${f(S.blinds)}) {
        float r3 = fract(r1 * 91.7), down = prO.y - 0.35 - (r3 < 0.25 ? 1.9 : 0.3 + 1.1 * r3), w = max(fwidth(g.y), 0.002);
        vec2 mid = (${v2(S.at)} + prC * ${v2(S.pitch)} + 0.5 * prCell) / prA;
        vec3 lit = textureLod(emissiveMap, mid, 6.0).rgb * (0.5 + 0.22 * mix(cos(g.y * 125.7), 0.0, smoothstep(0.012, 0.03, w)));
        prE = mix(prE, lit, smoothstep(down - w, down + w, g.y));
      }`;
    const own = mat.onBeforeCompile;
    mat.onBeforeCompile = function (sh, r) {
      if (own) own.call(this, sh, r);
      if (S.shut) sh.uniforms.uPrHour = hour;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPrW; varying vec3 vPrN;')
        .replace('#include <project_vertex>', `#include <project_vertex>
${worldOf('vPrW', 'vPrN')}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPrW; varying vec3 vPrN;${S.shut ? SHUT(S) : ''}`)
        .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
  { vec2 prX = dFdx(vEmissiveMapUv), prY = dFdy(vEmissiveMapUv), prA = ${v2(S.atlas)}, prU = ${S.shut ? 'fract(vEmissiveMapUv)' : 'vEmissiveMapUv'}, prP = prU * prA - ${v2(S.at)};
    vec2 prC = floor(prP / ${v2(S.pitch)});
    vec3 prE;
    if (min(prC.x, prC.y) < 0.0 || prC.x > ${f(S.cols - 0.5)} || prC.y > ${f(rows - 0.5)}) {
      prE = textureGrad(emissiveMap, prU, prX, prY).rgb;
      ${S.reveal ? REVEAL(S) : ''}
      ${S.show_at ? '' : '// '}diffuseColor.rgb = prE * 0.8; // (a sign is a painted face as well as a light: by day the street's light is what shows it)
    } else {
      const float prD[${S.depth.length}] = float[${S.depth.length}](${S.depth.map(f).join(', ')});
      vec2 prO = ${v2(S.opening)}, prCell = ${v2(S.cell)};
      vec3 prEye = vec3(${S.eye.map(f).join(', ')}), N = normalize(vPrN), V = normalize(vPrW - cameraPosition);
      vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N) + vec3(1e-5));
      vec2 p = (prP - prC * ${v2(S.pitch)}) / prCell; p = vec2(p.x, 1.0 - p.y) * prO;   // metres across the opening, and up
      vec3 d = vec3(dot(V, T), V.y, max(-dot(V, N), 0.03));                              // the ray, into the shop
      float id = prC.y * ${f(S.cols)} + prC.x, prF = clamp(max(length(prX * prA), length(prY * prA)), 1.0, 16.0); // (the pixel, in the picture's)
      ${S.shut ? `float prOpen = prLit(id, floor(vEmissiveMapUv.y));
      if (prOpen < 0.5) { id = ${f(S.late)}; prC = vec2(mod(id, ${f(S.cols)}), floor(id / ${f(S.cols)})); } // (gone home: the room dark, a light left on behind it)` : ''}
      float D = prD[int(prC.y * ${f(S.cols)} + prC.x + 0.5)];
      ${S.blinds != null ? UP(S) : ''}
      vec2 e = (mix(vec2(0.0), prO, step(0.0, d.xy)) - p) / (sign(d.xy + 1e-6) * max(abs(d.xy), vec2(1e-4)));
      vec3 h = vec3(p, 0.0) + d * max(min(min(e.x, e.y), D / d.z), 0.0);                  // where it meets the room
      float k = prEye.z / (prEye.z + h.z);
      vec2 q = clamp((prEye.xy + (h.xy - prEye.xy) * k) / prO, 0.0, 1.0);
      vec2 at = ${v2(S.at)} + prC * ${v2(S.pitch)} + clamp(vec2(q.x, 1.0 - q.y) * prCell, vec2(prF), prCell - prF);
      prE = textureGrad(emissiveMap, at / prA, prX * k, prY * k).rgb;
      ${S.blinds != null ? BLIND(S) : ''}
      ${S.show_at ? SHOW(S) : ''}
      ${S.shut ? 'prE *= prDim;' : ''}
    }
    totalEmissiveRadiance *= prE; }
#endif`);
    };
    const was = mat.customProgramCacheKey && mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
    mat.customProgramCacheKey = () => `pr|${was ? was() : ''}`;
  }
  return { apply, offices, pictures };
})();
