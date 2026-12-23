// The far skyline: the towers past the map's frame, and Tokyo Tower and the Skytree (pipeline/far_city.py,
// blender/build_far_towers.py; docs/LOOK.md, "The far skyline").
//
// The map's own buildings end at its frame; past it farland.js draws the land, flat. These stand on it:
//  - every roof face of PLATEAU's models within 14 km and tall enough for its distance (farcity.bin), as a low prism
//    under the far land's own air (OE_FAR in world.js), so Shinjuku, Roppongi, Toranomon and the bay's towers rise out
//    of the haze as they do from SHIBUYA SKY. Their faces are drawn from what a facade is at that distance: the storeys'
//    bands of glass and spandrel, settled to their mean once a storey is under a pixel; after dark the offices' lit
//    floors (the city's own evening, buildings.js occupancy: most floors lit at dusk, a few by midnight), cool white;
//  - Tokyo Tower and the Skytree as cards, the impostors a game draws a far landmark with: each tower drawn once, finely,
//    into a picture with its own coverage (assets/far), standing at its real place and turned about its axis to face the
//    camera. After dark they take their lighting: Tokyo Tower's Landmark Light, orange from October to early July and
//    white in summer; the Skytree's Iki (a pale indigo blue) one night and Miyabi (Edo purple) the next.
// The aircraft warning lights on the far towers' tops are night.js's (D.farTops), flashing with the map's own.
// On the low tier (phones) only the faces over 100 m are drawn, at a quarter of the cards' size, and only while the camera
// is high enough to see them (SHIBUYA SKY, the flight): what is not seen costs nothing.
'use strict';
window.OEFarCity = (function () {
  const PHONE_MIN_H = 100, BUILD_Y = 90, DROP_Y = 60; // (m over the datum: the street is 15 to 35 m, SKY's deck 243)
  const SUMMER = [707, 1001]; // Tokyo Tower's white lamps, 7 July to 30 September (MMDD)

  // small: the low tier, which draws only the faces over PHONE_MIN_H: it loads farcity_tall.bin, the same records up to
  // the first under that height (pipeline/far_city.py), an eighth of the whole since the near band
  // band: on the low tier, a phone's share of the city past its district (pipeline/district.py cut_band, d/band.bin: the
  // blocks it cuts and the far band's under the towers, as boxes merged on a grid; issue 319), drawn with the towers
  async function load(DATA, ASSETS, small = false, band = null) {
    try {
      const [bin, meta, cards, bandBin] = await Promise.all([
        fetch(DATA + (small ? 'farcity_tall.bin' : 'farcity.bin')).then(r => (r.ok ? r.arrayBuffer() : null)),
        fetch(DATA + 'farcity.json').then(r => (r.ok ? r.json() : null)),
        fetch(ASSETS + 'far/far.json').then(r => (r.ok ? r.json() : null), () => null),
        small && band ? fetch(band).then(r => (r.ok ? r.arrayBuffer() : null), () => null) : null]);
      return bin && meta ? { bin, meta, cards, band: bandBin } : null;
    } catch (e) { return null; }
  }

  // the records of farcity.bin: [{ring: [x, y, ...] (m), h, g, seed}], tallest first
  function decode(buf, minH) {
    const dv = new DataView(buf), n = dv.getUint32(0, true), out = [];
    let o = 4;
    for (let i = 0; i < n; i++) {
      const k = dv.getUint8(o), seed = dv.getUint8(o + 1), h = dv.getUint16(o + 2, true) / 10, g = dv.getInt16(o + 4, true) / 10;
      o += 6;
      const ring = new Float32Array(2 * k);
      for (let j = 0; j < 2 * k; j++) ring[j] = dv.getInt16(o + 2 * j, true) / 2;
      o += 4 * k;
      if (h < minH) break; // (tallest first)
      out.push({ ring, h, g, seed });
    }
    return out;
  }

  const FACADE = `
// the map's own lamps (buildings.js lampC, at the city's country: Japan's homes, coolHomes 0.55) and the light a lit window
// sends (buildings.js: a run of rooms under a pixel, (0.34 + 0.3 rnd) * unitB 0.56 * litGain 1.6, 0.44 at its mean)
#define FC_COOL vec3(0.8, 0.9, 1.0)
#define FC_WHITE vec3(1.0, 0.84, 0.62)
#define FC_WARM vec3(1.0, 0.62, 0.32)
#define FC_COOL_HOMES 0.55
#define FC_LEVEL 0.38
uniform float uFcNight, uFcHour;
varying vec4 vFc;   // along the walls (m; < 0 on a roof), over the ground (m), the building's seed (0..1), its height
float fcH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fcP(float x, float a, float b, float w) { // the share of a filter w wide round x in [a, b] of each period 1
  float iw = 1.0 / max(w, 1e-4), d = b - a, t = x - a, c = floor(t), t0 = t - c - 0.5 * w, t1 = t - c + 0.5 * w;
  return ((floor(t1) - floor(t0)) * d + min(fract(t1), d) - min(fract(t0), d)) * iw;
}`;

  // the haze over the far skyline after dark: the night's air is the sky's own deep blue at the horizon, but the edge
  // haze's colour (world.js) is lit for the plain under it, whose glow it carries; mixed into a far tower it turned the
  // tower to a pale grey block against a darker sky. So a far tower takes the same haze, darker by night
  function nightHaze(sh, night) {
    const C = window.THREE.ShaderChunk.fog_fragment, line = 'gl_FragColor.rgb = mix( gl_FragColor.rgb, oeHaze, fogFactor );';
    if (C.indexOf(line) < 0) return;
    sh.uniforms.uFcHazeNight = night;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFcHazeNight;')
      .replace('#include <fog_fragment>', C.replace(line, 'gl_FragColor.rgb = mix( gl_FragColor.rgb, oeHaze * mix( 1.0, 0.4, uFcHazeNight ), fogFactor );'));
  }

  function material(U, THREE) {
    const night = (U && U.uNight) || { value: 0 }, hour = (U && U.uHour) || { value: 20 };
    // (flat: each face's normal from its own slope, so the geometry carries none)
    const m = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.1, flatShading: true });
    m.defines = { OE_FAR: '' };
    m.onBeforeCompile = sh => {
      sh.uniforms.uFcNight = night; sh.uniforms.uFcHour = hour;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFc;\nvarying vec4 vFc;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFc = vec4(aFc.x, aFc.y, aFc.z * 0.001, aFc.w);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FACADE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  // (a phone's band, d/band.bin, comes with its seed past 1: issue 319)
  float fcRoof = step(vFc.x, -0.5), fcPhone = step(0.9995, vFc.z), fcS = fract(vFc.z), fcSt = 3.9 + 0.6 * fract(fcS * 7.0);   // a storey's height
  float fcQ = vFc.y / fcSt, fcW = max(fwidth(fcQ), 1e-4), fcFar = smoothstep(0.35, 0.9, fcW);
  // what the facade is made of: glass in most towers, stone or tile in some, each its own tone
  vec3 fcGlass = mix(vec3(0.22, 0.28, 0.33), vec3(0.3, 0.33, 0.35), fract(fcS * 3.1));
  vec3 fcWall = mix(vec3(0.58, 0.58, 0.56), vec3(0.62, 0.58, 0.52), fract(fcS * 5.3));
  float fcIsGlass = step(0.3, fcS);
  // the storeys: a band of glass over a spandrel, at its mean when a storey is under a pixel
  float fcBand = mix(fcP(fcQ, 0.28, 0.9, fcW), 0.62, fcFar);
  vec3 fcCol = mix(mix(fcWall * 0.95, vec3(0.18, 0.2, 0.22), fcBand * 0.8), mix(fcGlass * 1.15, fcGlass * 0.85, fcBand), fcIsGlass);
  diffuseColor.rgb = mix(fcCol, vec3(0.3, 0.31, 0.32), fcRoof) * (1.0 - 0.72 * uFcNight);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(0.75, mix(0.75, 0.3, fcBand * fcIsGlass), 1.0 - fcRoof);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { // after dark the offices' lit floors, emptying through the evening as the map's own do (buildings.js occupancy)
    // (by the near buildings' own rule, buildings.js occupancy: an office empties through the evening, a tower of flats
    // or a hotel (the warm ones below) fills, and each building keeps its own share about that, 0.3 to 1.7 times it.
    // With every far tower an office, at 21:00 a tenth of their floors were lit and the skyline was dark, issue 281)
    float hr = uFcHour, fcT = fract(fcS * 11.0);
    float staff = smoothstep(6.5, 8.5, hr) * (1.0 - smoothstep(17.0, 21.0, hr)), late = smoothstep(6.5, 8.5, hr) * (1.0 - smoothstep(19.0, 24.0, hr));
    float evening = smoothstep(16.5, 19.0, hr) * (1.0 - smoothstep(22.5, 24.5, hr)) + (1.0 - smoothstep(0.0, 1.5, hr)) * 0.5;
    float occ0 = fcT < 0.8 ? 0.05 + 0.55 * staff + 0.22 * late : 0.05 + 0.4 * evening;
    float occ = clamp(occ0 * (0.3 + 1.4 * fract(fcS * 13.7)), 0.0, 0.9);
    // a phone's band (d/band.bin: the low city past its district, issue 319) is Tokyo's low-rise, flats over shops more
    // than offices: its rooms fill through the evening, 0.3 to 0.7 of them lit at nine, each box its own share. Lit as the
    // far band's dim dots, it laid a dark field over the lit street grid it stands on, darker than the plain it replaced
    occ = mix(occ, clamp(max(occ, (0.1 + 0.4 * evening) * (0.6 + 0.8 * fract(fcS * 13.7))), 0.0, 0.85), fcPhone);
    float fl = floor(fcQ), run = floor(max(vFc.x, 0.0) / 9.0);
    float lit = step(mix(fcH(vec2(fl, fcS * 97.0)), fcH(vec2(run, fl + fcS * 31.0)), 0.6), occ);   // by the run along a floor
    // a storey under about two pixels: the face is a body lit to its share, banded by floor and by nothing else. It was
    // lit in cells, floors and runs grouped to a pixel or more and each cell lit or dark at random, and every far tower
    // read as the same grey-blue checkerboard of pixel squares (issue 281's review, December 2026): variation the eye
    // cannot explain. A photograph of the skyline at night from SHIBUYA SKY has its towers as soft lit bodies with fine
    // horizontal bands, each tower to its own share and in its own light. So: floors in groups of a pixel or more (a
    // power of two of storeys, so a group keeps its floors as the camera nears), each group at its own lit share, drawn
    // round the building's within 0.78 to 1.22 of it (neighbours within 1.6 to 1), the same the whole way along the floor,
    // and one group in sixteen near empty. A floor far off is a mix of lit and dark rooms, a mid-tone: each group wholly
    // lit or wholly dark read as a black-and-white barcode, worst on a phone's nearest tower; each at the bare mean, as
    // one dim slab. The cells come back
    // as a storey nears two pixels, where they are read as windows
    float fcG = exp2(max(0.0, ceil(log2(fcW * 1.25)))), fcGq = floor(fcQ / fcG);
    float fcLow = 1.0 - smoothstep(45.0, 90.0, vFc.w), fcDep = gl_FragCoord.z / gl_FragCoord.w;
    // the near band's blocks (pipeline/far_city.py: ten- to forty-metre blocks just past the frame) are not the skyline's
    // towers: from a height they are dark masses going into the haze, their lit rooms a few, fewer the further off,
    // dimmer and warmer than a tower's (the walk's review, December 2026: the whole share lit made the band a flat
    // grey-white sheet brighter than the lit city in front of it). Their share is the rooms', falling with the distance
    float fcShare = occ * mix(1.0, mix(0.45, 0.1, smoothstep(2000.0, 9000.0, fcDep)), fcLow * (1.0 - fcPhone));
    float litB = min(1.0, fcShare * (0.78 + 0.44 * fcH(vec2(fcGq * 1.37 + fcG, fcS * 71.0)))) * mix(1.0, 0.3, step(fcH(vec2(fcGq * 2.71 + fcG, fcS * 43.0)), 0.0625));
    lit = mix(lit, litB, smoothstep(0.3, 0.55, fcW));
    // a tower's crown lit, as half of the skyline's are (a lit band over its top floors, or a lantern): the top six metres
    // of a tower of 120 m and over, in its own light, a little brighter than its floors
    lit = max(lit, clamp(fcShare * 1.8 + 0.1, 0.3, 0.6) * step(120.0, vFc.w) * step(0.5, fract(fcS * 23.7)) * step(vFc.w - 6.0, vFc.y));
    float win = mix(fcP(fcQ, 0.3, 0.85, fcW), 0.55, fcFar);
    // in more than one light, as a skyline is (issue 125: from SKY's roof every far tower was one cool white): by the
    // building, offices under cool white with a touch of the tubes' green or a neutral white, a tower of flats or a
    // hotel warm; and a floor in five of an office in its tenant's own warmer light
    float fcTf = fcH(vec2(fl * 3.0 + 1.0, fcS * 53.0));
    // the map's own lamps (buildings.js lampC: coolC, whiteC, warmC, and its shares for a run of rooms under a pixel): an
    // office under cool tubes three times in four, else white; a home, a hotel or the low city's rooms (the band's blocks,
    // a phone's band) under cool lamps in FC_COOL_HOMES of them, white in a fifth, else warm. The far city had a palette of
    // its own, paler and cooler than the near city's, and at night its towers read as cool grey boxes beside the warm city
    // in front of them (the owner's sheet, December 2026; tools/far_band.py holds the two the same)
    float fcTh = fract(fcS * 29.0), fcHome = max(step(0.8, fcT), step(0.5, fcLow));
    vec3 lamp = mix(fcTh < 0.75 ? FC_COOL : FC_WHITE, fcTh < FC_COOL_HOMES ? FC_COOL : fcTh < FC_COOL_HOMES + 0.2 ? FC_WHITE : FC_WARM, fcHome);
    lamp = mix(lamp, FC_WHITE, step(0.8, fcTf) * (1.0 - fcHome) * (1.0 - smoothstep(0.6, 1.4, fcW)));   // (an office's floor in five, its tenant's own warmer light)
    lamp *= mix(1.0, 0.7, fcLow * (1.0 - fcPhone));
    // a lit storey reads as a line of light while it is a pixel or more, and once under a pixel as its mean: the same
    // light, spread over the facade's pixels, as the near buildings' far rooms are (buildings.js: 0.88 of the share lit,
    // nothing taken off). It was cut to 0.3 there, so that a tower would not read as a pale grey block; but a pixel's
    // light is the light of what is in it, and the cut made every tower past a few kilometres a dark box over a lit
    // plain, where a photograph of Tokyo at night has its towers the brightest things on the horizon (issue 281)
    totalEmissiveRadiance += lamp * lit * win * (1.0 - fcRoof) * uFcNight * FC_LEVEL;   // (the map's own lit rooms' level)
    // and the band's ground floors: the shop fronts and the street's own light on the walls over the pavement, warm, which
    // the boxes now stand over (the lit grid of the plain they replaced; a low-rise street at night is lit from its foot)
    totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * fcPhone * (1.0 - fcRoof) * uFcNight * 0.5 * (1.0 - smoothstep(1.0, 4.5, vFc.y));
  }`);
      nightHaze(sh, night);
    };
    m.customProgramCacheKey = () => 'farcity';
    return m;
  }

  // the prisms of the records, in sectors round the frame's middle so that what is behind the camera is not drawn
  function geometry(recs, centre, THREE, topsOnly = false) {
    const SECT = 16, parts = Array.from({ length: SECT }, () => ({ p: [], a: [], i: [] }));
    const tops = [];
    for (const r of recs) {
      const k = r.ring.length / 2;
      let cx = 0, cy = 0;
      for (let j = 0; j < k; j++) { cx += r.ring[2 * j]; cy += r.ring[2 * j + 1]; }
      cx /= k; cy /= k;
      if (topsOnly) { if (r.h >= 60) tops.push([cx, cy, r.g + r.h]); continue; }
      const s = Math.floor(((Math.atan2(cy - centre[1], cx - centre[0]) / (2 * Math.PI) + 1) % 1) * SECT) % SECT, P = parts[s];
      const seed = ((r.seed * 0.618034) % 1 + 1) % 1 + (r.seen !== undefined ? 1 : 0), z0 = r.g, z1 = r.g + r.h;   // (a phone's band: past 1)
      let along = 0;
      for (let j = 0; j < k; j++) {
        const ax = r.ring[2 * j], ay = r.ring[2 * j + 1], bx = r.ring[2 * ((j + 1) % k)], by = r.ring[2 * ((j + 1) % k) + 1];
        const L = Math.hypot(bx - ax, by - ay);
        if (L < 0.2) continue;
        // (a wall the camera's whole area {x, y} stands behind is never seen: the ring runs anticlockwise, its outside
        // to the right, (by - ay, ax - bx))
        if (r.seen && [[0, 0], [1, 0], [0, 1], [1, 1]].every(([i, j]) => (r.seen.x[i] - ax) * (by - ay) + (r.seen.y[j] - ay) * (ax - bx) <= 0)) { along += L; continue; }
        const b = P.p.length / 3;
        // map (x, y, z) -> three.js (x, z, -y)
        P.p.push(ax, z0, -ay, bx, z0, -by, bx, z1, -by, ax, z1, -ay);
        P.a.push(along, 0, seed, r.h, along + L, 0, seed, r.h, along + L, r.h, seed, r.h, along, r.h, seed, r.h);
        P.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
        along += L;
      }
      const pts = [];
      for (let j = 0; j < k; j++) pts.push(new THREE.Vector2(r.ring[2 * j], r.ring[2 * j + 1]));
      const tri = THREE.ShapeUtils.triangulateShape(pts, []), b = P.p.length / 3;
      for (let j = 0; j < k; j++) { P.p.push(pts[j].x, z1, -pts[j].y); P.a.push(-1, r.h, seed, r.h); }
      for (const [u, v, w] of tri) {
        // (counter-clockwise seen from above, so that the roof faces up)
        const cross = (pts[v].x - pts[u].x) * (pts[w].y - pts[u].y) - (pts[v].y - pts[u].y) * (pts[w].x - pts[u].x);
        if (cross >= 0) P.i.push(b + u, b + v, b + w); else P.i.push(b + u, b + w, b + v);
      }
      if (r.h >= 60) tops.push([cx, cy, z1]);
    }
    // one light a tower: a roof face's top only where no taller one is within 30 m (a tower's roof comes as several)
    tops.sort((p, q) => q[2] - p[2]);
    const cell = new Map(), keep = [];
    for (const t of tops) {
      const i = Math.floor(t[0] / 30), j = Math.floor(t[1] / 30);
      let near = false;
      for (let a = -1; a <= 1 && !near; a++) for (let b = -1; b <= 1 && !near; b++)
        near = (cell.get(`${i + a},${j + b}`) || []).some(q => Math.hypot(q[0] - t[0], q[1] - t[1]) < 30);
      if (near) continue;
      keep.push(t);
      const k = `${i},${j}`;
      if (!cell.has(k)) cell.set(k, []);
      cell.get(k).push(t);
    }
    return { parts, tops: keep };
  }

  function card(def, at, tex, THREE, U, tint) {
    const g = new THREE.PlaneGeometry(def.width, def.height);
    g.translate(0, def.height / 2, 0);
    const m = new THREE.MeshStandardMaterial({ map: tex.day, transparent: true, alphaTest: 0.02, depthWrite: false, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide });
    m.defines = { OE_FAR: '' };
    const night = (U && U.uNight) || { value: 0 };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uCardNight: tex.night ? { value: tex.night } : { value: null }, uCardOn: night, uCardR: tint.r, uCardG: tint.g, uCardB: tint.b });
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uCardNight; uniform float uCardOn; uniform vec3 uCardR, uCardG, uCardB;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 n = texture2D(uCardNight, vMapUv).rgb;
    totalEmissiveRadiance += (uCardR * n.r + uCardG * n.g + uCardB * n.b) * uCardOn; }`);
      nightHaze(sh, night);
    };
    m.customProgramCacheKey = () => 'farcard';
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(at[0], at[2], -at[1]);
    mesh.renderOrder = -1;
    mesh.frustumCulled = true;
    return mesh;
  }

  // data: load()'s; opts: {U (world.js's uniforms: uNight, uHour), small (the low tier), ASSETS (the assets' base)}
  function create(data, { U, small = false, ASSETS = 'assets/', seen = null } = {}) {
    const THREE = window.THREE;
    const group = new THREE.Group();
    group.name = 'farcity';
    const recs = decode(data.bin, small ? PHONE_MIN_H : 0);
    // (a phone's band: its boxes, with the towers; each wall the whole district stands behind left out, since a phone's
    // camera never leaves its district: a box past its east edge never shows its east face. A third of the band's walls)
    if (small && data.band) for (const r of decode(data.band, 0)) { r.seen = seen; recs.push(r); }
    const mat = material(U, THREE);
    const tints = {}, defs = Object.entries(data.cards || {}).filter(([id]) => data.meta.cards && data.meta.cards[id]);
    for (const [id] of defs) tints[id] = { r: { value: new THREE.Color(0, 0, 0) }, g: { value: new THREE.Color(0, 0, 0) }, b: { value: new THREE.Color(0, 0, 0) } };
    // the warning lights' places (night.js) whether or not the towers are built: a few hundred points
    const { tops } = geometry(recs, data.meta.centre || [0, 0], THREE, true);
    let built = null, low = 0, tris = 0;
    // What is not seen costs nothing: the far skyline is seen from SHIBUYA SKY and the flight, and from the street hardly
    // at all, behind the map's own walls. On the low tier it is built only once the camera is over BUILD_Y and let go a
    // few seconds after it is back under DROP_Y; elsewhere it is built at once and kept
    function build() {
      const { parts } = geometry(recs, data.meta.centre || [0, 0], THREE);
      const meshes = [], cards = [], texs = [];
      tris = 0;
      for (const P of parts) {
        if (!P.i.length) continue;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P.p, 3));
        // along the walls (m), over the ground (m), the seed (thousandths), the height (m): whole numbers, half the bytes
        g.setAttribute('aFc', new THREE.Int16BufferAttribute(Int16Array.from(P.a, (v, i) => (i % 4 === 2 ? Math.round(v * 1000) : Math.round(v))), 4));
        g.setIndex(P.i);
        g.computeBoundingSphere();
        const mesh = new THREE.Mesh(g, mat);
        mesh.matrixAutoUpdate = false;
        mesh.name = 'farcity';
        mesh.userData.noRefl = true;
        group.add(mesh);
        meshes.push(mesh);
        tris += P.i.length / 3;
      }
      const loader = new THREE.TextureLoader();
      for (const [id, def] of defs) {
        // (a phone's at a quarter of the size; in blocks where the GPU takes them, a phone's and a desktop's: tex.js)
        const lo = small && def.low, pack = t => { if (window.OETex && OETex.stats.on) OETex.pack(t); };
        const day = loader.load(ASSETS + (lo ? def.low : def.picture), pack), night = loader.load(ASSETS + (lo ? def.night_low : def.night), pack);
        day.colorSpace = THREE.SRGBColorSpace; night.colorSpace = THREE.NoColorSpace;
        for (const t of [day, night]) { t.anisotropy = small ? 2 : 4; t.generateMipmaps = true; texs.push(t); }
        const c = card(def, data.meta.cards[id], { day, night }, THREE, U, tints[id]);
        c.name = `farcard-${id}`;
        cards.push(c);
        group.add(c);
      }
      return { meshes, cards, texs };
    }
    function drop() {
      for (const m of built.meshes) { group.remove(m); m.geometry.dispose(); }
      for (const c of built.cards) { group.remove(c); c.geometry.dispose(); c.material.dispose(); }
      for (const t of built.texs) t.dispose();
      built = null;
    }
    if (!small) built = build();
    const lin = (r, g, b, k = 1) => new THREE.Color(r * k, g * k, b * k);
    const api = {
      group, tops, count: recs.length,
      get tris() { return built ? tris : 0; },
      get cards() { return built ? built.cards : []; },
      // the date (local month and day): each tower's lighting
      setSeason(month, day) {
        const md = month * 100 + day, doy = Math.round((Date.UTC(2001, month - 1, day) - Date.UTC(2001, 0, 1)) / 864e5);
        const tt = tints.tokyo_tower, st = tints.skytree;
        if (tt) {
          const summer = md >= SUMMER[0] && md < SUMMER[1];
          tt.r.value.copy(summer ? lin(1.0, 0.95, 0.9, 1.6) : lin(1.0, 0.42, 0.1, 2.2));   // the lattice: Landmark Light
          tt.g.value.copy(lin(1.0, 0.86, 0.62, 1.6));                                       // the decks' windows
        }
        if (st) {
          const miyabi = doy % 2 === 1;
          st.r.value.copy(miyabi ? lin(0.55, 0.28, 0.95, 1.6) : lin(0.42, 0.72, 1.0, 1.6)); // Miyabi's purple, Iki's blue
          st.g.value.copy(lin(1.0, 0.9, 0.75, 1.5));
          st.b.value.copy(miyabi ? lin(0.9, 0.7, 1.0, 1.2) : lin(0.85, 0.95, 1.0, 1.4));   // the core
        }
      },
      // each frame: built or let go by the camera's height (low tier), and the cards turned to face the camera
      update(camera) {
        if (small) {
          const y = camera.position.y;
          if (!built && y > BUILD_Y) { built = build(); low = 0; }
          else if (built && y < DROP_Y) { if (!low) low = performance.now(); else if (performance.now() - low > 5000) { drop(); low = 0; } }
          else low = 0;
        }
        if (!built) return;
        for (const c of built.cards) {
          const dx = camera.position.x - c.position.x, dz = camera.position.z - c.position.z;
          c.rotation.y = Math.atan2(dx, dz);
        }
      },
    };
    api.setSeason(11, 20);
    return api;
  }

  return { load, create };
})();
