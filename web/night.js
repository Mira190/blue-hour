// Open Earth 3D after dark, as a city looks from the air at night: a light at the kerb every
// thirty-odd metres along every mapped road, the pavement and the foot of the buildings lit under
// them, the traffic's headlights and tail lights, and the red lights on the towers. Shared by the
// model viewer and the game (world.js builds it), from web/data/<city>/night.json, which
// pipeline/night_lights.py writes from the game's roads and the lamps OpenStreetMap maps.
//  - Street lights: a lamp every 28 to 44 m by the road's class, on one side of a small street and
//    staggered along both sides of a big one, 5 to 13 m up, in the city's own mix of sodium and LED
//    (night.json "style"). Each is a point of light that stays a point as it shrinks with distance,
//    brightest seen from the side, as the lamps' lenses are. The mapped lamps are lit too.
//  - The light they put down: every lamp's pool, stretched along its road, splatted once into a
//    map over the model. The ground adds it to what it reflects (lit asphalt shows the photo's
//    road markings), and so do the walls, fading up the lower floors; a coarse mip of the same map
//    is the glow of a busy district. Streets read as lines of light, parks and water stay dark.
//  - Traffic: cars as pairs of lights moving at the road's speed on its side of the road (the
//    city's "keep"), white where they come towards the camera and red where they go away, as many
//    as the hour has (rush hours full, three in the morning a sixth). Motorways run one way along
//    each mapped carriageway. In the game the real cars near the player take over.
//  - Aircraft warning lights on the tops of the towers above the city's height (60 m in Japan,
//    where they flash together; elsewhere steady).
// Everything fades in as the street lights come on, about when the sun sets.
'use strict';
window.OENight = (function () {
  // per road class: lamp spacing m, carriageway width m (as the game draws its streets), lamp
  // height m, lamps on both sides, lamp brightness, cars per km in each direction at the busiest hour
  const ROAD = {
    motorway: [44, 14, 13, true, 1.3, 34], trunk: [40, 12, 12, true, 1.2, 26], primary: [34, 12, 10, true, 1.1, 20],
    secondary: [34, 10, 9.5, true, 1.0, 13], tertiary: [34, 9, 8.5, false, 0.95, 7], residential: [36, 7, 7, false, 0.8, 1.6],
    unclassified: [38, 6, 7, false, 0.75, 1.6], living_street: [28, 5, 5, false, 0.7, 0] };
  const MAPPED = [6.5, 0.85]; // a mapped lamp: its height and brightness (a park or footway light; the game's post, game.js, is as tall)
  // per way on foot (night.json foot): lamp spacing m, height m, brightness
  const FOOT = { pedestrian: [22, 5.5, 0.85], footway: [28, 4.5, 0.75], steps: [14, 4, 0.75] };
  const ARM = 1.75; // a lamp's arm, from its pole to its head
  const SPILL = [14, 0.7, '#ffd9b0']; // the spill light round a meeting place: radius m, the light it tops up to, colour
  // the share of the busiest hour's traffic on the road at each hour of the day
  const TRAFFIC = [0.34, 0.24, 0.17, 0.15, 0.18, 0.34, 0.62, 0.9, 1, 0.86, 0.76, 0.74, 0.76, 0.74, 0.76, 0.84, 0.94, 1, 0.96, 0.82, 0.7, 0.62, 0.55, 0.45];
  const VMAX = 4; // the light map stores sqrt(light / VMAX) in 8 bits: fine steps in the dark
  const FACE_DOWN = 0.2; // the share of the street's light a face turned down takes: what the lit street sends back up (GLSL below)
  const HIGH_SIGN = 30, HIGH_REACH = 90; // what a sign over the shops throws over what it is drawn at, and how far it is counted (m)
  const SHOP_LIGHT = [10, 22]; // what a lit face throws on the street over what it is drawn at, a sign and a shop front (sheen.js LIGHT: the same)
  const HEAD_STEP = 0.5; // the heads' height map's step (m): 254 steps over sea level, 255 no height (GLSL below)

  // the share of a street's shop fronts lit at an hour (buildings.js SHOP_HOURS, of a street of them: its shares, each over
  // the few minutes its shutters take); the signs over them are on as long
  const SHUT = [[20, 0.15], [21, 0.4], [22, 0.2], [23, 0.12]];
  const shopsOpen = hour => { const h = hour < 5 ? hour + 24 : hour; let k = Math.min(1, Math.max(0.13, h - 7.5)); if (h > 12) for (const [t, s] of SHUT) k -= s * Math.min(1, Math.max(0, (h - t - 0.02) / 0.05)); return k; };

  const unpack = b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Int16Array(u.buffer); };
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 >>> 0) / 4294967296); }
  // a lamp colour in linear light at the luminance of white, so an orange sodium lamp is as bright as an LED one
  function lampColour(hex) {
    const c = new THREE.Color(hex).convertSRGBToLinear(), l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    return c.multiplyScalar(1 / Math.max(l, 1e-3));
  }
  function picker(mix, rnd) {
    const list = mix.map(([hex, w]) => [lampColour(hex), w]), sum = list.reduce((a, [, w]) => a + w, 0);
    return () => { let r = rnd() * sum; for (const [c, w] of list) if ((r -= w) <= 0) return c; return list[list.length - 1][0]; };
  }

  // GLSL for the materials the street lights fall on (world.js adds it to the ground and the piers,
  // buildings.js to the walls): streetLight(wp), the light at a world position (three.js frame)
  // The screens' light is in the map's alpha (one sampler where it had two: the ground of a GPU with sixteen texture
  // units asked for seventeen, glcare.js fit). It is the screens' brightness alone: their colours are near-white pinks
  // and blues (Shibuya's 21 timed glows are within a few percent of their mean), so their mean colour is a uniform.
  // A hero level takes none of the screens' discs (OE_NO_GLOW, hero.js): its screens light it from where they stand (neon.js,
// the area lights on a desktop and their pool on a phone), and the discs counted them twice over the Scramble, an even
// wash that left the paving as pale at 21:00 as at dusk (docs/LOOK.md, "The ground at night")
// What a shop front gives its street (docs/NIGHT.md): round a hero level that lists its lit faces (game.hero[].lights,
// pipeline/street_emitters.py) the alpha holds their light instead, on every surface there, with a uniform for the hour, as
// the shops shut; the screens light that ground from where they stand (neon.js), and their discs there were the same light twice
// The map is the light on the street, a plan: it has no height. So it fades out over the 25 m above the street lamps'
// heads (uNightTop: their heads' height, the highest but a few, and 10 m), and a surface or a person high over a lit
// street does not take its light: on SHIBUYA SKY's roof, 229 m up, whoever stood over the lit street at the tower's
// north foot was lit orange by its lamps, and so was the deck round them (the owner's report, November 2026)
// The lamps are cutoff luminaires (POINT_VERT below): all their light leaves downward. A face turned down (a soffit, a
// canopy's or a deck's underside, a station box's belly) takes none of it, only what the lit street under it sends back
// up, a fifth (a street's albedo); the map had lit every surface under the lamps whichever way it faced, and the new
// south exit's soffit over JR Shibuya's Yamanote island glowed orange-brown (December 2026). streetFace() is that share
// at this fragment. And nothing above the lamps' heads takes their light but by that bounce: the south exit's cladding,
// 15 to 23 m up over Route 246, glowed with the lamps' orange (uNightHead, the heads' height over each texel). The
// surface's normal is oeStreetN, set by whoever has one (world.js streetLit) before streetLight is called; unset, the
// surface is taken for a wall (buildings.js's own sampling, which faces sideways).
const GLSL = `uniform sampler2D uNightMap; uniform vec4 uNightXf; uniform float uNightOn, uGlowOn, uNightTop; uniform vec3 uGlowCol, uShopCol; uniform vec4 uShopAt;
vec3 oeStreetN = vec3(0.0); // the lit surface's normal (world, y up), set by whoever has it (world.js streetLit); zero: a wall's own sampling
// the share of the street's light a surface takes: the lamps' own below their heads where it faces them (a face turned
// down takes none), else what the lit street sends back up (a fifth) to whatever does not face up
// (the heads' height is a sampler of its own, read by a material that defines OE_NIGHT_HEAD: not the ground nor the water,
// which face up under the lamps and whose shaders are at the sixteen texture units a phone or an Apple GPU has, glcare.js)
#ifdef OE_NIGHT_HEAD
uniform sampler2D uNightHead;
#endif
float streetFace(vec3 wp, vec2 uv) {
  float direct = 1.0;
#ifdef OE_NIGHT_HEAD
  float head = texture2D(uNightHead, uv).r * 255.0 * ${HEAD_STEP.toFixed(2)};
  if (head < ${(254.5 * HEAD_STEP).toFixed(1)}) direct = 1.0 - smoothstep(head - 0.5, head + 2.5, wp.y);
#endif
  float ny = dot(oeStreetN, oeStreetN) > 0.25 ? oeStreetN.y : 0.0;
  return max(direct * smoothstep(-0.6, -0.05, ny), ${FACE_DOWN.toFixed(2)} * (1.0 - smoothstep(0.05, 0.6, ny)));
}
vec3 streetLight(vec3 wp) {
  if (uNightOn <= 0.0 || wp.y > uNightTop + 25.0) return vec3(0.0);
  vec2 uv = vec2((wp.x - uNightXf.x) * uNightXf.z, (-wp.z - uNightXf.y) * uNightXf.w);
  vec4 c = texture2D(uNightMap, uv); vec3 g = texture2D(uNightMap, uv, 6.0).rgb; // the pools and the screens, and the district's glow
  vec3 spill = uGlowCol * uGlowOn;
#ifdef OE_NO_GLOW
  spill = vec3(0.0);
#endif
  float r = distance(wp.xz, uShopAt.xy), high = 1.0;
  if (r < uShopAt.z) { spill = uShopCol; high = mix(uShopAt.w, 1.0, smoothstep(uShopAt.z - 20.0, uShopAt.z, r)); } // (round a level that lists its lights, the map's alpha is its shop fronts' and low signs', at the share of them open; and its colours, most of them the signs' over the shops, come up as the sky goes dark: update)
  return ((c.rgb * c.rgb + 0.4 * g * g) * high + c.a * c.a * spill) * ${VMAX.toFixed(1)} * uNightOn * (1.0 - smoothstep(uNightTop, uNightTop + 25.0, wp.y)) * streetFace(wp, uv);
}`;
  // the uniforms that GLSL reads; world.js shares them with every material it patches
  const uniforms = () => ({ uNightMap: { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) }, uNightHead: { value: (() => { const t = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat, THREE.UnsignedByteType); t.needsUpdate = true; return t; })() }, uNightXf: { value: new THREE.Vector4(0, 0, 1, 1) }, uNightOn: { value: 0 }, uNightTop: { value: 1e5 },
    uGlowOn: { value: 0 }, uGlowCol: { value: new THREE.Vector3(1, 1, 1) }, uShopCol: { value: new THREE.Vector3(1, 1, 1) }, uShopAt: { value: new THREE.Vector4(0, 0, 0, 0) } });

  // the edge haze (world.js) on an additive light: fog mixes towards the haze, a light just fades
  const FOG_FRAG = `#include <fog_fragment>
#ifdef USE_FOG
  gl_FragColor.rgb = max(gl_FragColor.rgb - fogColor * fogFactor, 0.0);
#endif`;
  function lightMaterial(extra, vertex, fragment) {
    const m = new THREE.ShaderMaterial({
      uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), extra),
      vertexShader: vertex, fragmentShader: fragment, fog: true,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    return m;
  }
  // a point of light: a hot core and a soft halo, drawn at least uMinPx across so a far light stays a point. vAsp is
  // its height over its width: a street lamp's lens is a flat panel facing down, which seen from the side is a sliver
  const POINT_FRAG = `varying vec3 vC; varying float vAsp;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec2 p = gl_PointCoord - 0.5; p.y /= vAsp; float r2 = dot(p, p) * 4.0;
  if (r2 > 1.0) discard;
  gl_FragColor = vec4(vC * (exp(-r2 * 16.0) * 5.0 + exp(-r2 * 4.0) * 0.35) * (1.0 - r2), 1.0);
  ${FOG_FRAG}
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

  // the three kinds of point (uKind): 0 a street lamp, 1 a car's lights moving along its road, 2 an aircraft warning light.
  // One shader for the three, each kind's branch as its own shader was: three programs were three pipelines for a phone's GPU
  // to build at the first frame after dark (issue 60)
  const POINT_VERT = `attribute vec3 color; attribute vec2 info; attribute vec3 aB; attribute vec4 aInfo;
uniform float uKind, uOn, uScale, uMinPx, uTime, uDensity, uNear, uFlash; varying vec3 vC; varying float vAsp;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec3 P = position;
  if (uKind > 0.5 && uKind < 1.5) P = mix(position, aB, fract(aInfo.x + uTime * aInfo.y));
  vec4 mvPosition = modelViewMatrix * vec4(P, 1.0);
  float d = max(-mvPosition.z, 1.0);
  vAsp = 1.0;
  if (uKind < 0.5) {
    // A street lamp in Japan is a cutoff luminaire (the MLIT's LED road lighting guideline: cutoff distribution is the
    // standard): an LED panel about 0.3 by 0.7 m on the underside of a flat housing, its light all below the horizontal.
    // So it is no ball of light. Seen from below the panel is bright; towards the horizontal it narrows to a sliver
    // and dims, and from above only its dark housing shows (position: the panel's centre).
    float below = -normalize(cameraPosition - position).y;
    float cut = smoothstep(-0.03, 0.16, below);
    // farther is dimmer, more slowly than the inverse square so the far city still sparkles
    float k = pow(clamp(320.0 / d, 0.04, 2.5), 0.85) * cut;
    float tw = 1.0 + 0.06 * sin(uTime * (2.0 + 3.0 * info.y) + info.y * 40.0) * smoothstep(600.0, 2000.0, d);
    // near, the panel is drawn as itself (night.js panels, a lit face that the bloom makes glow by its real size and
    // shape); the point keeps only a faint glare round it, and takes over as the panel shrinks under a few pixels
    float panelPx = 0.7 * uScale / d, near = smoothstep(3.0, 9.0, panelPx);
    vC = color * uOn * k * tw * 0.9 * (1.0 - 0.8 * near);
    // a flat glare as wide as the panel and its housing, its height the panel's foreshortening
    vAsp = mix(1.0, clamp(below * 1.8, 0.22, 1.0), smoothstep(1.5, 5.0, panelPx));
    gl_PointSize = clamp(1.1 * uScale / d, uMinPx, 32.0);
  } else if (uKind < 1.5) {
    float f = fract(aInfo.x + uTime * aInfo.y);
    vec3 dir = normalize(aB - position), toCam = normalize(cameraPosition - P);
    // headlights towards the camera, tail lights away from it; from straight above a little of each
    float face = dot(dir, toCam), head = smoothstep(-0.2, 0.5, face), tail = 1.0 - smoothstep(-0.5, 0.15, face);
    float on = uOn * step(aInfo.z, uDensity) * smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(0.95, 1.0, f))
      * smoothstep(uNear, uNear + 150.0, length(cameraPosition - P));
    float k = pow(clamp(320.0 / d, 0.04, 2.5), 0.85);
    vC = (vec3(1.0, 0.9, 0.76) * head * 3.0 + vec3(1.0, 0.06, 0.02) * tail * 2.4 + vec3(0.45, 0.3, 0.2) * 0.4) * on * k;
    gl_PointSize = clamp(2.2 * uScale / d, uMinPx * 1.1, 26.0);
  } else {
    // flashing ones together, 40 a minute, with a quick rise and a slower fall
    float t = fract(uTime / 1.5), flash = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.18, 0.45, t));
    float k = pow(clamp(500.0 / d, 0.15, 2.5), 0.7);
    vC = vec3(1.0, 0.06, 0.02) * 2.6 * uOn * k * mix(1.0, flash * 1.4, uFlash);
    gl_PointSize = clamp(1.4 * uScale / d, uMinPx * 1.2, 12.0);
  }
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

  // Wd: the world (world.js); D: the city's data (world.js load), with D.N its night.json
  // opts: small (the light tier: a coarser light map), game (the game: the real cars near the
  // camera, nearCars metres round it, take over from the traffic's lights; the game draws the
  // mapped lamps' poles itself)
  function create(Wd, D, renderer, NU, { small = false, game = false, nearCars = 0 } = {}) {
    const N = D.N, st = N.style || {}, [XY, ZU] = N.units, fr = D.scene.worldFrame || D.scene.frame, rnd = rng(7919);
    const W = (x, y, z) => new THREE.Vector3(x, z, -y);
    // the mapped lamps out of the carriageways (streets.js tidy: game.json's in the game, night.json's in the viewer)
    const ST = D.streets || {}, roadsI = unpack(N.roads), P = unpack(N.pts), mapped = ST.lamps || Array.from(unpack(N.lamps), (v, i) => v * (i % 3 === 2 ? ZU : XY));
    const street = picker(st.street || [['#ffc58c', 1]], rnd), highway = picker(st.highway || st.street || [['#ffc58c', 1]], rnd);
    const keepLeft = (st.keep || 'right') === 'left';
    // a road point on the ground drawn under it (the viewer's 10 m terrain, and the game's 5 m one
    // near the player: whichever is higher), or, more than 3 m above it, on its bridge's deck
    const S = window.Sun, grounds = [D.T, D.Tfine].filter(Boolean);
    const onGround = (x, y, z) => { let g = -Infinity; for (const t of grounds) g = Math.max(g, S.terrainTri(t, x, y)); return z - g > 3 ? z : Math.max(z, g); };
    const group = new THREE.Group();
    group.name = 'night';
    group.userData.oeStill = true; // (the lamps' own lights stand where they are: the rain's cover map keeps them, weather.js occStill)

    // ------------------------------------------------------------ the lamps
    // x, y, z (local, the lamp head), colour, brightness, pool along (ux, uy) and its height
    const L = { x: [], y: [], z: [], c: [], b: [], ux: [], uy: [], h: [], pole: [], deck: [] };
    // a lamp h over its pole's foot. The foot stands on the ground drawn where the pole is (the game's 5 m grid where there
    // is one: what is walked and driven on), not at the height of the road's line beside it: a line's height is a chord
    // between its simplified points, and a pole set by it hung up to 3 m over the kerb or stood as deep in it, its head at
    // the road's surface (met by a car, and not seen). One more than 3 m off the ground is on a bridge's deck, and stays.
    const footGround = D.Tfine || D.T;
    // What stands over the ground (night.json covers, pipeline/night_lights.py): the underside of the lowest deck or raised
    // building over each 4 m cell. A lamp on the ground under one hangs from it, its head a little under the soffit, as the
    // lights under an expressway or a station's box do: a lamp 10 to 12 m up stood its head inside the Shuto's deck and
    // the JR box over Route 246, and only its pool showed, on the road under them (December 2026). Where the soffit is too
    // low for a lamp to hang under it, none is set.
    const CV = N.covers, cvCell = new Map();
    if (CV) { const R = unpack(CV.runs), Z = unpack(CV.z); for (let i = 0, k = 0; i < R.length; i += 3) for (let c = 0; c < R[i + 2]; c++, k++) cvCell.set(R[i] * CV.nx + R[i + 1] + c, Z[k] / 10); }
    const coverAt = (x, y) => { if (!CV) return null; const c = Math.floor((x - CV.x0) / CV.cell), r = Math.floor((CV.y1 - y) / CV.cell); return c < 0 || r < 0 || c >= CV.nx || r >= CV.ny ? null : cvCell.get(r * CV.nx + c) ?? null; };
    const HANG = 0.6, HANG_MIN = 3.5; // the head this far under a soffit; and no lower over the ground
    const lamp = (x, y, z, c, b, ux, uy, h, pole) => {
      let deck = true; // (a lamp on a deck: its pool is the deck's, not the street's under it)
      if (footGround) { const g = S.terrainTri(footGround, x, y); if (Math.abs(z - h - g) <= 3) { z = g + h; deck = false; } }
      if (!deck) {
        const arm = pole * ARM, u = [coverAt(x, y), coverAt(x + uy * arm, y - ux * arm)].filter(v => v != null);
        const soffit = u.length ? Math.min(...u) : null, foot = z - h;
        if (soffit != null && soffit < z + HANG) {
          if (soffit - HANG - foot < HANG_MIN) return;
          h = soffit - HANG - foot; z = foot + h;
        }
      }
      L.x.push(x); L.y.push(y); L.z.push(z); L.c.push(c); L.b.push(b); L.ux.push(ux); L.uy.push(uy); L.h.push(h); L.pole.push(pole); L.deck.push(deck);
    };
    const roads = [];
    for (let i = 0, k = 0; i < roadsI.length; i += 3) {
      const cls = N.classes[roadsI[i]], n = roadsI[i + 2], pts = [];
      for (let j = 0; j < n; j++, k += 3) { const x = P[k] * XY, y = P[k + 1] * XY; pts.push([x, y, onGround(x, y, P[k + 2] * ZU)]); }
      roads.push({ cls, v: roadsI[i + 1] / 10, pts });
    }
    // a pole stands behind the kerb, clear of a car pulled in there (streets.js setback), and none
    // where that is inside another road (beside a junction, between a dual carriageway's two lines)
    // or in a square the city keeps clear of poles (city.json night.clear: [x, y, radius m], as over
    // a scramble crossing much wider than its streets)
    const clear = st.clear || [], inClear = (x, y) => clear.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r);
    const inRoad = (x, y, z) => inClear(x, y) || !!ST.roads && ST.roads.depth(x, y, z, 0.15) > 0;
    roads.forEach(r => {
      const [spacing, width, h, both, bright] = ROAD[r.cls] || ROAD.unclassified;
      const step = both ? spacing / 2 : spacing, off = window.OEStreets ? OEStreets.setback(r.cls) + 0.2 : width / 2 + 0.7, pick = /motorway|trunk/.test(r.cls) ? highway : street;
      let side = rnd() < 0.5 ? 1 : -1, next = rnd() * step, acc = 0;
      const colour = pick(); // a road keeps one kind of lamp
      for (let j = 1; j < r.pts.length; j++) {
        const [ax, ay, az] = r.pts[j - 1], [bx, by, bz] = r.pts[j], len = Math.hypot(bx - ax, by - ay);
        if (len < 0.01) continue;
        const ux = (bx - ax) / len, uy = (by - ay) / len;
        while (next <= acc + len) {
          const s = both ? side = -side : side, b = bright * (0.9 + 0.2 * rnd());
          let placed = false;
          for (const d of [0, 4, -4, 8, -8]) { // (where that is in another road, a few metres along)
            const t = Math.max(0, Math.min(1, (next - acc + d) / len)), x = ax + (bx - ax) * t - uy * s * off, y = ay + (by - ay) * t + ux * s * off, z = az + (bz - az) * t;
            if (!inRoad(x, y, z)) { lamp(x, y, z + h, colour, b, ux, uy, h, s); placed = true; break; }
          }
          if (!placed && ST.roads) { // or out of that road to its own kerb, so the footway beside it keeps its light
            const t = Math.max(0, Math.min(1, (next - acc) / len)), z = az + (bz - az) * t, q = ST.roads.kerbside(ax + (bx - ax) * t - uy * s * off, ay + (by - ay) * t + ux * s * off, z, 0.15, 6);
            if (q && !inClear(q[0], q[1])) lamp(q[0], q[1], z + h, colour, b, ux, uy, h, s);
          }
          next += step;
        }
        acc += len;
      }
    });
    const nRoad = L.x.length;
    // a hash of the lamps so far, for the footway lamps: none within reach of one already there
    const HC = 16, near = new Map(), hk = (x, y) => `${Math.floor(x / HC)},${Math.floor(y / HC)}`;
    const hash = (x, y) => { const k = hk(x, y); if (!near.has(k)) near.set(k, []); near.get(k).push(x, y); };
    const lampWithin = (x, y, r) => {
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const a = near.get(`${Math.floor(x / HC) + i},${Math.floor(y / HC) + j}`);
        if (a) for (let k = 0; k < a.length; k += 2) if (Math.hypot(a[k] - x, a[k + 1] - y) < r) return true;
      }
      return false;
    };
    for (let i = 0; i < L.x.length; i++) hash(L.x[i], L.y[i]);
    for (let i = 0; i < mapped.length; i += 3) hash(mapped[i], mapped[i + 1]);
    // the ways on foot (night.json foot): squares, pedestrian streets, park walks and steps are lit
    // too, by lower lamps whose heads hang over the way, where no street light is already in reach
    // (a pavement beside a lit road gets none of its own)
    if (N.foot) {
      const FI = unpack(N.foot), FP = unpack(N.foot_pts);
      for (let i = 0, k = 0; i < FI.length; i += 3) {
        const cls = N.foot_classes[FI[i]], n = FI[i + 2], pts = [];
        for (let j = 0; j < n; j++, k += 3) { const x = FP[k] * XY, y = FP[k + 1] * XY; pts.push([x, y, onGround(x, y, FP[k + 2] * ZU)]); }
        const [spacing, h, bright] = FOOT[cls] || FOOT.footway, colour = street(), s = rnd() < 0.5 ? 1 : -1;
        let next = rnd() * spacing * 0.5, acc = 0;
        for (let j = 1; j < pts.length; j++) {
          const [ax, ay, az] = pts[j - 1], [bx, by, bz] = pts[j], len = Math.hypot(bx - ax, by - ay);
          if (len < 0.01) continue;
          const ux = (bx - ax) / len, uy = (by - ay) / len;
          for (; next <= acc + len; next += spacing) {
            const t = (next - acc) / len, px = ax + (bx - ax) * t, py = ay + (by - ay) * t, z = az + (bz - az) * t;
            if (lampWithin(px, py, 0.7 * spacing)) continue;
            const x = px - uy * s * ARM, y = py + ux * s * ARM; // the pole beside the way, its head over it
            if (inRoad(x, y, z)) continue;
            lamp(x, y, z + h, colour, bright * (0.9 + 0.2 * rnd()), ux, uy, h, s);
            hash(px, py);
          }
          acc += len;
        }
      }
    }
    const nFoot = L.x.length;
    // whoever waits for the player in the game (game.json npcs) stands in light after dark, as a
    // station plaza, a shrine's gate or a pier's end is lit by its facades, shopfronts and
    // floodlights: where the lamps leave their spot dark, a soft pool of that spill light round
    // them (no lamp of its own: a pole there would stand between the camera and them)
    const poolAt = (i, x, y) => {
      const h = L.h[i], dir = L.ux[i] || L.uy[i], sa = (dir ? 1.1 : 0.8) * h, sc = (dir ? 0.6 : 0.8) * h;
      const ux = dir ? L.ux[i] : 1, uy = dir ? L.uy[i] : 0, arm = dir ? 1.6 * L.pole[i] : 0;
      const dx = x - (L.x[i] + uy * arm), dy = y - (L.y[i] - ux * arm), a = (dx * ux + dy * uy) / sa, b = (-dx * uy + dy * ux) / sc;
      return Math.exp(-(a * a + b * b) * 0.5) * (dir ? 0.95 : 1.3) * L.b[i];
    };
    // (not inside a hero level at street level: it bakes the light its shopfronts, signs and lamps put on whoever stands
    // there, hero.js bake, and a spill on top of it lifted the Scramble's paving round each of the story's people to the
    // same pale tone at 21:00 as at dusk: docs/LOOK.md, "The ground at night")
    const baked = (x, y) => ((D.G && D.G.hero) || []).some(h => h.z == null && (h.bake ?? 1) > 0 && Math.hypot(x - h.at[0], y - h.at[1]) < (h.r || 100));
    const spill = [];
    if (game && D.G && D.G.npcs) for (const n of D.G.npcs) {
      const [x, y] = n.at;
      if (baked(x, y)) continue;
      let lit = 0;
      for (let i = 0; i < L.x.length; i++) if (Math.abs(L.x[i] - x) < 40 && Math.abs(L.y[i] - y) < 40) lit += poolAt(i, x, y);
      for (let i = 0; i < mapped.length; i += 3) if (Math.abs(mapped[i] - x) < 30 && Math.abs(mapped[i + 1] - y) < 30) {
        const d = Math.hypot(mapped[i] - x, mapped[i + 1] - y) / (0.8 * MAPPED[0]); lit += Math.exp(-d * d * 0.5) * 1.3 * MAPPED[1];
      }
      if (lit < SPILL[1]) spill.push([x, y, SPILL[0], SPILL[2], SPILL[1] - lit]);
    }
    const spots = spill.length;
    const nGen = L.x.length;
    for (let i = 0; i < mapped.length; i += 3) {
      const x = mapped[i], y = mapped[i + 1];
      lamp(x, y, onGround(x, y, mapped[i + 2]) + MAPPED[0], street(), MAPPED[1], 0, 0, MAPPED[0], 0);
    }
    const nL = L.x.length;

    // ------------------------------------------------------------ the light they put down
    // each lamp's pool on the ground, a Gaussian 1.1 lamp heights along the road and 0.6 across it
    // (an isotropic 0.8 for a mapped lamp), centred a little out over the road, splatted into a map
    // over the model's frame, then stored as square roots in 8 bits with mipmaps
    const fw = fr.x[1] - fr.x[0], fh = fr.y[1] - fr.y[0], side = small ? 1024 : 2048, mpp = Math.max(fw, fh) / side;
    const mw = Math.ceil(fw / mpp), mh = Math.ceil(fh / mpp), acc = new Float32Array(mw * mh * 3);
    // and the heads' height over each texel of a map a quarter as fine (HEAD below): the lamps' weighted mean, and how much
    // of its light is theirs and how much a screen's or a facade's, which has no such height
    const hw = Math.ceil(mw / 4), hh = Math.ceil(mh / 4), hAcc = new Float32Array(hw * hh), hW = new Float32Array(hw * hh), hG = new Float32Array(hw * hh);
    const EXP = new Float32Array(257);
    for (let i = 0; i <= 256; i++) EXP[i] = Math.exp(-i / 32);
    for (let i = 0; i < nL; i++) {
      if (i < nRoad && L.deck[i]) continue; // (the map is a plan: a road deck's lamp lit the street under the deck, and a road's deck, decks.js, does not read the map. A footway's deck keeps its pools: a hero level's walkway reads them)
      const h = L.h[i], dir = L.ux[i] || L.uy[i], sa = (dir ? 1.1 : 0.8) * h, sc = (dir ? 0.6 : 0.8) * h;
      const ux = dir ? L.ux[i] : 1, uy = dir ? L.uy[i] : 0, arm = dir ? 1.6 * L.pole[i] : 0;
      const cx = L.x[i] + uy * arm, cy = L.y[i] - ux * arm; // the pool sits under the lamp's arm, out over the road
      const R = 2.6 * Math.max(sa, sc), peak = (dir ? 0.95 : 1.3) * L.b[i], c = L.c[i];
      const i0 = Math.max(0, Math.floor((cx - R - fr.x[0]) / mpp)), i1 = Math.min(mw - 1, Math.ceil((cx + R - fr.x[0]) / mpp));
      const j0 = Math.max(0, Math.floor((cy - R - fr.y[0]) / mpp)), j1 = Math.min(mh - 1, Math.ceil((cy + R - fr.y[0]) / mpp));
      for (let j = j0; j <= j1; j++) {
        const dy = fr.y[0] + (j + 0.5) * mpp - cy;
        for (let ii = i0; ii <= i1; ii++) {
          const dx = fr.x[0] + (ii + 0.5) * mpp - cx, a = (dx * ux + dy * uy) / sa, b = (-dx * uy + dy * ux) / sc, e = (a * a + b * b) * 0.5 * 32;
          if (e >= 256) continue;
          const w = EXP[e | 0] * peak, o = (j * mw + ii) * 3, q = (j >> 2) * hw + (ii >> 2);
          acc[o] += c.r * w; acc[o + 1] += c.g * w; acc[o + 2] += c.b * w;
          hAcc[q] += w * L.z[i]; hW[q] += w;
        }
      }
    }
    // the light that a landmark's big screens and signs throw on the street in front of them
    // (landmarks.json "glows": [x, y, radius m, colour, strength, on hour, off hour]), a soft disc in
    // their colour: with hours (a screen that plays from 9:00 to midnight) in a map of their own,
    // a quarter as fine, that is switched with them; without, with the lamps
    const splat = (A, w, h, step, gx, gy, R, c, k) => {
      const s = R / 2.2, R2 = 2.6 * s;
      const i0 = Math.max(0, Math.floor((gx - R2 - fr.x[0]) / step)), i1 = Math.min(w - 1, Math.ceil((gx + R2 - fr.x[0]) / step));
      const j0 = Math.max(0, Math.floor((gy - R2 - fr.y[0]) / step)), j1 = Math.min(h - 1, Math.ceil((gy + R2 - fr.y[0]) / step));
      for (let j = j0; j <= j1; j++) {
        const dy = (fr.y[0] + (j + 0.5) * step - gy) / s;
        for (let ii = i0; ii <= i1; ii++) {
          const dx = (fr.x[0] + (ii + 0.5) * step - gx) / s, e = (dx * dx + dy * dy) * 0.5 * 32;
          if (e >= 256) continue;
          const wt = EXP[e | 0] * k, o = (j * w + ii) * 3;
          A[o] += c.r * wt; A[o + 1] += c.g * wt; A[o + 2] += c.b * wt;
          if (A === acc) hG[(j >> 2) * hw + (ii >> 2)] += wt;
        }
      }
    };
    for (const [gx, gy, R, hex, k] of spill) splat(acc, mw, mh, mpp, gx, gy, R, lampColour(hex), k);
    const glows = (D.LM && D.LM.glows) || [], timed = glows.filter(g => g.length >= 7);
    const gw = Math.ceil(mw / 4), gh = Math.ceil(mh / 4), gAcc = timed.length ? new Float32Array(gw * gh * 3) : null;
    let glowHours = null;
    for (const [gx, gy, R, hex, k, h0, h1] of glows) {
      if (h0 == null) { splat(acc, mw, mh, mpp, gx, gy, R, lampColour(hex), k); continue; }
      splat(gAcc, gw, gh, (mw * mpp) / gw, gx, gy, R, lampColour(hex), k);
      const h1e = h1 < h0 ? h1 + 24 : h1;   // a screen on past midnight (7:00-1:00)
      glowHours = glowHours ? [Math.min(glowHours[0], h0), Math.max(glowHours[1], h1e)] : [h0, h1e];
    }
    // where pools overlap (a boulevard's two rows, a bridge, a junction) the light rolls off on a soft
    // knee instead of adding up to a white glare, keeping its colour
    const px = new Uint8Array(mw * mh * 4), KNEE = 1.6;
    const lit = game && ((D.G && D.G.hero) || []).find(h => h.lights && h.lights.length), low = lit && Math.min(...lit.lights.map(q => q[2])) + 6;
    // a lit face's light on the flat street at (dx, dy) from it, up over it: a rectangle's form factor (neon.js LEAN's diffuse), nothing behind it
    const thrown = (l, dx, dy, up) => {
      const nx = l[3], ny = l[4], w = l[5], side = dx * nx + dy * ny;
      if (side <= 0 || up <= 0) return 0;
      const t = Math.max(-w, Math.min(w, -dx * ny + dy * nx)) * 0.75, qx = -ny * t - dx, qy = nx * t - dy, d2 = qx * qx + qy * qy + up * up, A = 4 * w * l[6];
      return A * side * up / (d2 * (Math.PI * d2 + A));
    };
    // The signs over the shops of a level that lists its lit faces (game.hero[].lights): most of the light over a crossing at
    // night is theirs, and the ground had none of it. Each in its own colour, with the lamps' pools: a soft patch of red
    // before a red sign, and where they overlap the crossing's own mixed light (docs/LOOK.md, "The ground at night")
    const shopCol = new THREE.Vector3(1, 1, 1);
    let lamps = null, lampAt = () => 0;
    const high = lit ? lit.lights.filter(l => l[10] === 0 && l[2] >= low) : [];
    if (high.length) {
      const span = (k, f0, n) => [Math.max(0, Math.floor((Math.min(...high.map(l => l[k])) - HIGH_REACH - f0) / mpp)), Math.min(n - 1, Math.ceil((Math.max(...high.map(l => l[k])) + HIGH_REACH - f0) / mpp))];
      const [i0, i1] = span(0, fr.x[0], mw), [j0, j1] = span(1, fr.y[0], mh);
      lamps = new Float32Array((i1 - i0 + 1) * (j1 - j0 + 1)); lampAt = (i, j) => (i < i0 || i > i1 || j < j0 || j > j1 ? 0 : lamps[(j - j0) * (i1 - i0 + 1) + i - i0]);
      // (and the district's glow, which the shader takes from the map's sixth mip: the mean of 64 texels a side, between their middles)
      const lumOf = o => KNEE * (1 - Math.exp(-(0.2126 * acc[o] + 0.7152 * acc[o + 1] + 0.0722 * acc[o + 2]) / KNEE)), blocks = new Map();
      const block = (bi, bj) => {
        const k = bj * 4096 + bi;
        if (!blocks.has(k)) { let s = 0, n = 0; for (let j = Math.max(0, bj * 64); j < Math.min(mh, bj * 64 + 64); j += 2) for (let i = Math.max(0, bi * 64); i < Math.min(mw, bi * 64 + 64); i += 2) { s += Math.sqrt(lumOf((j * mw + i) * 3) / VMAX); n++; } blocks.set(k, n ? s / n : 0); }
        return blocks.get(k);
      };
      for (let bj = (j0 >> 6) - 1; bj <= (j1 >> 6) + 1; bj++) for (let bi = (i0 >> 6) - 1; bi <= (i1 >> 6) + 1; bi++) block(Math.max(0, bi), Math.max(0, bj)); // (before the signs are in)
      const glowAt = (i, j) => { const u = Math.max(0, (i + 0.5) / 64 - 0.5), v = Math.max(0, (j + 0.5) / 64 - 0.5), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b; return 0.4 * VMAX * ((block(a, b) * (1 - p) + block(a + 1, b) * p) * (1 - q) + (block(a, b + 1) * (1 - p) + block(a + 1, b + 1) * p) * q) ** 2; };
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = fr.x[0] + (i + 0.5) * mpp, y = fr.y[0] + (j + 0.5) * mpp, z = footGround ? S.terrainTri(footGround, x, y) : 0, o = (j * mw + i) * 3;
        const edge = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - lit.at[0], y - lit.at[1]), lit.r - 20, lit.r); // (none past the level: what brings them up is told by its circle)
        if (!edge) continue;
        // (the lamps' own pools here go with the shops' in the alpha, at the share the level takes of them, so that they are there
        // at dusk, when the colours are held down with the signs in them; what is left of them in the colours makes them
        // about whole at 21:00, as the shops' share falls from 0.85 to 0.45)
        const share = lit.street ?? 1;
        { lamps[(j - j0) * (i1 - i0 + 1) + i - i0] = share * edge * (lumOf(o) + glowAt(i, j)); for (let c = 0; c < 3; c++) acc[o + c] *= 1 - 0.7 * edge; }
        for (const l of high) {
          const dx = x - l[0], dy = y - l[1], d2 = (dx * dx + dy * dy) / (HIGH_REACH * HIGH_REACH);
          if (d2 >= 1) continue;
          const e = thrown(l, dx, dy, l[2] - z) * HIGH_SIGN * (1 - d2 * d2) * edge;
          for (let c = 0; c < 3; c++) acc[o + c] += l[7 + c] * e;
        }
      }
    }
    for (let i = 0, o = 0; i < acc.length; i += 3, o += 4) {
      const l = 0.2126 * acc[i] + 0.7152 * acc[i + 1] + 0.0722 * acc[i + 2], k = l > 1e-6 ? KNEE * (1 - Math.exp(-l / KNEE)) / l : 1;
      px[o] = Math.min(255, Math.round(255 * Math.sqrt(acc[i] * k / VMAX)));
      px[o + 1] = Math.min(255, Math.round(255 * Math.sqrt(acc[i + 1] * k / VMAX)));
      px[o + 2] = Math.min(255, Math.round(255 * Math.sqrt(acc[i + 2] * k / VMAX)));
      px[o + 3] = 255;
    }
    // the screens' light, on the same soft knee: its brightness, a quarter of the map's resolution, drawn up into the
    // map's alpha (GLSL above), its mean colour a uniform
    let gp = null;
    if (gAcc) {
      gp = new Uint8Array(gw * gh * 4);
      const gL = new Float32Array(gw * gh), col = [0, 0, 0];
      for (const [, , , hex, k, h0] of glows) if (h0 != null) { const c = lampColour(hex); col[0] += c.r * k; col[1] += c.g * k; col[2] += c.b * k; }
      const cl = 0.2126 * col[0] + 0.7152 * col[1] + 0.0722 * col[2];
      if (cl > 1e-6) NU.uGlowCol.value.set(col[0] / cl, col[1] / cl, col[2] / cl);
      for (let i = 0, o = 0, q = 0; i < gAcc.length; i += 3, o += 4, q++) {
        const l = 0.2126 * gAcc[i] + 0.7152 * gAcc[i + 1] + 0.0722 * gAcc[i + 2], k = l > 1e-6 ? KNEE * (1 - Math.exp(-l / KNEE)) / l : 1;
        for (let c = 0; c < 3; c++) gp[o + c] = Math.min(255, Math.round(255 * Math.sqrt(gAcc[i + c] * k / VMAX)));
        gp[o + 3] = 255;
        gL[q] = l * k;
      }
      const sx = gw / mw, sy = gh / mh;
      for (let j = 0; j < mh; j++) {
        const fy = Math.min(gh - 1, Math.max(0, (j + 0.5) * sy - 0.5)), j0 = Math.floor(fy), j1 = Math.min(gh - 1, j0 + 1), v = fy - j0;
        for (let i = 0; i < mw; i++) {
          const fx = Math.min(gw - 1, Math.max(0, (i + 0.5) * sx - 0.5)), i0 = Math.floor(fx), i1 = Math.min(gw - 1, i0 + 1), u = fx - i0;
          const l = (gL[j0 * gw + i0] * (1 - u) + gL[j0 * gw + i1] * u) * (1 - v) + (gL[j1 * gw + i0] * (1 - u) + gL[j1 * gw + i1] * u) * v;
          px[(j * mw + i) * 4 + 3] = Math.min(255, Math.round(255 * Math.sqrt(l / VMAX)));
        }
      }
    } else for (let o = 3; o < px.length; o += 4) px[o] = 0;
    // the lit faces of a level that lists them (game.hero[].lights): each one's light on the ground before it, a rectangle's
    // form factor towards a flat street (neon.js LEAN's diffuse), nothing behind it, at a lit front's own strength (SHOP_LIGHT;
    // the level's bake has them at the strength they are drawn at, which is a poster's). One level: the alpha holds one
    // place's shops, their mean colour a uniform. Its shop fronts and the signs at their heads alone: the signs high on the
    // walls lay an even wash over the whole crossing, as pale at 21:00 as at dusk (docs/LOOK.md, "The ground at night")
    if (lit) {
      const F = lit.lights.filter(l => l[10] !== 2 && l[2] < low), [ax, ay] = lit.at, R = lit.r, col = [0, 0, 0];
      for (const l of F) for (let c = 0; c < 3; c++) col[c] += l[7 + c] * l[5] * l[6] * SHOP_LIGHT[l[10]];
      const cl = 0.2126 * col[0] + 0.7152 * col[1] + 0.0722 * col[2];
      shopCol.set(col[0] / cl, col[1] / cl, col[2] / cl);
      NU.uShopAt.value.set(ax, -ay, R, 0);
      const i0 = Math.max(0, Math.floor((ax - R - fr.x[0]) / mpp) - 1), i1 = Math.min(mw - 1, Math.ceil((ax + R - fr.x[0]) / mpp) + 1);
      const j0 = Math.max(0, Math.floor((ay - R - fr.y[0]) / mpp) - 1), j1 = Math.min(mh - 1, Math.ceil((ay + R - fr.y[0]) / mpp) + 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = fr.x[0] + (i + 0.5) * mpp, y = fr.y[0] + (j + 0.5) * mpp;
        if (Math.hypot(x - ax, y - ay) > R + 2 * mpp) continue;
        const z = footGround ? S.terrainTri(footGround, x, y) : 0;
        let e = 0;
        for (const l of F) if (Math.hypot(x - l[0], y - l[1]) < 60) e += (0.2126 * l[7] + 0.7152 * l[8] + 0.0722 * l[9]) * SHOP_LIGHT[l[10]] * thrown(l, x - l[0], y - l[1], l[2] - z);
        e = KNEE * (1 - Math.exp(-e / KNEE)) + lampAt(i, j);
        px[(j * mw + i) * 4 + 3] = Math.min(255, Math.round(255 * Math.sqrt(e / VMAX)));
      }
    }
    const map = new THREE.DataTexture(px, mw, mh, THREE.RGBAFormat);
    Object.assign(map, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
    NU.uNightMap.value = map;
    // The heads' height (HEAD): a cutoff lamp lights nothing above its head but by the street's light coming back up. In
    // 0.5 m steps over sea level; a texel no lamp reaches takes its neighbours' (three passes), and one a screen or a
    // facade lights more than the lamps do, or none reaches still, is open to the sky (255: no height)
    {
      const head = new Float32Array(hw * hh).fill(-1);
      for (let q = 0; q < head.length; q++) if (hW[q] > 1e-3 && hG[q] <= hW[q]) head[q] = hAcc[q] / hW[q]; else if (hG[q] > hW[q]) head[q] = 1e4;
      for (let pass = 0; pass < 3; pass++) {
        const was = head.slice();
        for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) {
          const q = j * hw + i;
          if (was[q] >= 0) continue;
          let s = 0, n = 0;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const jj = j + dj, ii = i + di;
            if (jj < 0 || ii < 0 || jj >= hh || ii >= hw) continue;
            const v = was[jj * hw + ii];
            if (v >= 0 && v < 1e4) { s += v; n++; }
          }
          if (n) head[q] = s / n;
        }
      }
      const hp = new Uint8Array(hw * hh);
      for (let q = 0; q < hp.length; q++) hp[q] = head[q] < 0 || head[q] >= 1e4 ? 255 : Math.max(0, Math.min(254, Math.round(head[q] / HEAD_STEP)));
      const ht = new THREE.DataTexture(hp, hw, hh, THREE.RedFormat, THREE.UnsignedByteType);
      Object.assign(ht, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true });
      NU.uNightHead.value = ht;
    }
    NU.uNightXf.value.set(fr.x[0], fr.y[0], 1 / (mw * mpp), 1 / (mh * mpp));
    if (nL) { const zs = Array.from(L.z).sort((a, b) => a - b); NU.uNightTop.value = zs[Math.min(nL - 1, Math.floor(nL * 0.995))] + 10; } // (the heads' height but for the highest few: a lamp on a deck)

    // ------------------------------------------------------------ the lamps as points of light
    const common = { uOn: { value: 0 }, uScale: { value: 600 }, uMinPx: { value: 1.6 }, uTime: { value: 0 } }, lights = [];
    let lampPts = null;
    {
      const pos = new Float32Array(nL * 3), col = new Float32Array(nL * 3), inf = new Float32Array(nL * 2);
      for (let i = 0; i < nL; i++) {
        const arm = L.pole[i] * 1.75, p = W(L.x[i] + L.uy[i] * arm, L.y[i] - L.ux[i] * arm, L.z[i] - 0.25), c = L.c[i]; // the head, at the end of its arm
        pos.set([p.x, p.y, p.z], i * 3); col.set([c.r * L.b[i], c.g * L.b[i], c.b * L.b[i]], i * 3); inf.set([L.h[i], rnd()], i * 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('info', new THREE.BufferAttribute(inf, 2));
      const m = lightMaterial(Object.assign({ uKind: { value: 0 } }, common), POINT_VERT, POINT_FRAG);
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      pts.renderOrder = 20;
      lampPts = g;
      lights.push(pts);
    }

    // ------------------------------------------------------------ poles under the generated lamps
    // a shaft, an arm out over the road and a head, in instanced batches of 300 m squares shown
    // within 500 m of the camera (from farther they are under a pixel)
    const CELL = 300, chunks = new Map(), poleMat = new THREE.MeshStandardMaterial({ color: OEWorld.lin('#3d444b'), roughness: 0.55, metalness: 0.5 });
    // the housing is dark metal: only the panel under it is lit (a cutoff luminaire's light leaves downwards only)
    const headMat = new THREE.MeshStandardMaterial({ color: OEWorld.lin('#9ea3a6'), roughness: 0.45, metalness: 0.3 });
    const shaft = new THREE.CylinderGeometry(0.06, 0.1, 1, 6, 1, true).translate(0, 0.5, 0);
    const head = THREE.BufferGeometryUtils.mergeGeometries([
      new THREE.BoxGeometry(0.08, 0.08, 1.7).translate(0, -0.1, 0.85),
      new THREE.BoxGeometry(0.34, 0.12, 0.7).translate(0, -0.18, 1.75)]);
    // the lit panel: one face looking down, a little inside the housing's underside, at the end of the arm (a lamp
    // with a pole beside its way) or on the post's axis (a mapped lamp: a post-top light). Its colour is the lamp's,
    // in scene units bright enough that the bloom draws the glow round it from the panel's own size and shape
    const panelArm = new THREE.PlaneGeometry(0.28, 0.64).rotateX(Math.PI / 2).translate(0, -0.242, 1.75);
    const panelPost = new THREE.PlaneGeometry(0.28, 0.64).rotateX(Math.PI / 2).translate(0, -0.242, 0);
    const panelMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const PANEL = 14;
    for (let i = 0; i < nL; i++) {
      const key = `${Math.floor(L.x[i] / CELL)},${Math.floor(L.y[i] / CELL)}`;
      if (!chunks.has(key)) chunks.set(key, []);
      chunks.get(key).push(i);
    }
    const dummy = new THREE.Object3D(), poles = [], bases = [], slots = [], panelSlot = new Array(nL);
    for (const [key, all] of chunks) {
      // the poles and heads it draws itself (in the game, the generated lamps': the game draws the mapped ones), and a
      // panel under every lamp's head
      const list = all.filter(i => !game || i < nGen), arms = all.filter(i => L.pole[i]), posts = all.filter(i => !L.pole[i]);
      const [cx, cy] = key.split(',').map(Number), s = new THREE.InstancedMesh(shaft, poleMat, Math.max(1, list.length)), hd = new THREE.InstancedMesh(head, headMat, Math.max(1, list.length));
      s.count = hd.count = list.length;
      const pa = new THREE.InstancedMesh(panelArm, panelMat, Math.max(1, arms.length)), pp = new THREE.InstancedMesh(panelPost, panelMat, Math.max(1, posts.length));
      pa.count = arms.length; pp.count = posts.length;
      for (const [m, idx] of [[pa, arms], [pp, posts]]) idx.forEach((i, n) => {
        const yaw = L.pole[i] ? Math.atan2(L.uy[i] * L.pole[i], L.ux[i] * L.pole[i]) : 0; // (as its pole's, below)
        dummy.position.copy(W(L.x[i], L.y[i], L.z[i])); dummy.rotation.set(0, yaw, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        m.setMatrixAt(n, dummy.matrix);
        const c = L.c[i]; m.setColorAt(n, new THREE.Color(c.r * L.b[i], c.g * L.b[i], c.b * L.b[i]));
        panelSlot[i] = [m, n];
      });
      for (const m of [pa, pp]) { m.computeBoundingSphere(); m.userData.noRefl = true; }
      list.forEach((i, n) => {
        const base = L.z[i] - L.h[i], dir = L.ux[i] || L.uy[i];
        // the pole stands at the kerb and its arm reaches back over the road
        const ax = dir ? L.uy[i] * L.pole[i] : 0, ay = dir ? -L.ux[i] * L.pole[i] : 0, yaw = dir ? Math.atan2(ax, -ay) : n * 1.7;
        bases.push(L.x[i], L.y[i], base); slots.push(s, n);
        dummy.position.copy(W(L.x[i], L.y[i], base)); dummy.rotation.set(0, yaw, 0); dummy.scale.set(1, L.h[i], 1); dummy.updateMatrix();
        s.setMatrixAt(n, dummy.matrix);
        dummy.position.copy(W(L.x[i], L.y[i], L.z[i])); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        hd.setMatrixAt(n, dummy.matrix);
      });
      s.computeBoundingSphere(); hd.computeBoundingSphere();
      const c = W((cx + 0.5) * CELL, (cy + 0.5) * CELL, 0);
      poles.push({ c, meshes: [s, hd, pa, pp] });
      group.add(s, hd, pa, pp);
    }

    // ------------------------------------------------------------ traffic
    // each car loops along one straight piece of its road; pieces are short and every one has its
    // own cars, so a road carries a steady stream. position: the start, aB: the end, aInfo: phase,
    // laps per second, the car's place in the hour's traffic (it runs while the hour's share is above it)
    const tA = [], tB = [], tI = [];
    for (const r of roads) {
      const C = ROAD[r.cls] || ROAD.unclassified, perKm = C[5];
      if (!perKm) continue;
      const oneWay = r.cls === 'motorway', lanes = Math.max(1, Math.round(C[1] / 7)), z0 = 0.8;
      for (let j = 1; j < r.pts.length; j++) {
        const [ax, ay, az] = r.pts[j - 1], [bx, by, bz] = r.pts[j], len = Math.hypot(bx - ax, by - ay);
        if (len < 8) continue;
        for (const dir of oneWay ? [1] : [1, -1]) {
          const ux = (bx - ax) / len * dir, uy = (by - ay) / len * dir;
          let n = perKm * len / 1000 * (oneWay ? 2 : 1);
          n = Math.floor(n) + (rnd() < n % 1 ? 1 : 0);
          for (let c = 0; c < n; c++) {
            // its lane: on the keep side of the centre line (a one-way carriageway: any of its lanes)
            const lane = oneWay ? (rnd() - 0.5) * C[1] * 0.6 : (keepLeft ? 1 : -1) * C[1] * (0.12 + 0.3 * (Math.floor(rnd() * lanes) + 0.5) / lanes);
            const ox = -uy * lane, oy = ux * lane, [sx, sy, sz, ex, ey, ez] = dir > 0 ? [ax, ay, az, bx, by, bz] : [bx, by, bz, ax, ay, az];
            const a = W(sx + ox, sy + oy, sz + z0), b = W(ex + ox, ey + oy, ez + z0), v = r.v * (0.75 + 0.35 * rnd());
            tA.push(a.x, a.y, a.z); tB.push(b.x, b.y, b.z); tI.push(rnd(), v / len, rnd(), 0);
          }
        }
      }
    }
    const nT = tA.length / 3, traffic = { uDensity: { value: 1 }, uNear: { value: game ? nearCars : 0 } };
    if (nT) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(tA, 3));
      g.setAttribute('aB', new THREE.Float32BufferAttribute(tB, 3));
      g.setAttribute('aInfo', new THREE.Float32BufferAttribute(tI, 4));
      const m = lightMaterial(Object.assign({ uKind: { value: 1 } }, common, traffic), POINT_VERT, POINT_FRAG);
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      pts.renderOrder = 21;
      lights.push(pts);
    }

    // ------------------------------------------------------------ aircraft warning lights
    const av = Object.assign({ from_m: 100, flash: false }, st.aviation), aPos = [];
    const B = D.B, tops = new Map();
    for (const s of B.s) { // each tall building's highest solid
      const m = B.b[s[0]];
      if (!m || m[2] < av.from_m || m[4] === 'parametric') continue;
      const zt = (s[1] + s[3]) / 10, t = tops.get(s[0]);
      if (!t || zt > t.zt) tops.set(s[0], { zt, ring: s[4] });
    }
    // the far skyline's towers (farcity.js), a light on each top over the country's height
    for (const [x, y, z] of D.farTops || []) { const p = W(x, y, z + 0.6); aPos.push(p.x, p.y, p.z); }
    for (const { zt, ring } of tops.values()) {
      // the ring's corners furthest out on the diagonals; one light on a slender top
      const best = [[-Infinity], [-Infinity], [-Infinity], [-Infinity]];
      for (let k = 0; k < ring.length; k += 2) {
        const x = ring[k] / 10, y = ring[k + 1] / 10;
        [x + y, x - y, -x + y, -x - y].forEach((v, q) => { if (v > best[q][0]) best[q] = [v, x, y]; });
      }
      const span = Math.hypot(best[0][1] - best[3][1], best[0][2] - best[3][2]);
      const corners = span < 18 ? [[(best[0][1] + best[3][1]) / 2, (best[0][2] + best[3][2]) / 2]] : best.map(b => [b[1], b[2]]);
      for (const [x, y] of corners) { const p = W(x, y, zt + 0.6); aPos.push(p.x, p.y, p.z); }
    }
    const aviation = { uFlash: { value: av.flash ? 1 : 0 } };
    if (aPos.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(aPos, 3));
      const m = lightMaterial(Object.assign({ uKind: { value: 2 } }, common, aviation), POINT_VERT, POINT_FRAG);
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      pts.renderOrder = 22;
      lights.push(pts);
    }

    // ------------------------------------------------------------ the towers' crowns
    // As a lighting designer gives a skyline its hierarchy: the body of a tower is left to its
    // windows, and its crown is lit, a wash rising up the top few storeys from the setback's
    // floodlights and a fine line along the parapet, mostly in white light (night.json "crown").
    // A strip just outside the walls of each lit tower's highest part; additive, so it adds to them.
    const cr = Object.assign({ from_m: 60, share: 0.6, colours: [['#ffe2bf', 0.5], ['#fff1e2', 0.3], ['#ffc890', 0.12], ['#cfe0ff', 0.08]] }, st.crown);
    const crownColour = picker(cr.colours, rnd), crowns = new Map(), cPos = [], cCol = [], cV = [];
    const dPos = [], dCol = [], dV = []; // (a walked roof's crown, drawn apart: below)
    let crownsLit = 0;
    // The crown goes on the highest part that is the tower's own top, not on a small box on its
    // roof (a plant room, a lift overrun, a sliver of the survey's model: under 300 m² and under
    // 40% of a part whose roof is up to 8 m below its own), which lit all round reads as a lantern.
    const ringArea = ring => { let a = 0; const n = ring.length / 2; for (let k = 0; k < n; k++) { const j = (k + 1) % n; a += ring[2 * k] * ring[2 * j + 1] - ring[2 * j] * ring[2 * k + 1]; } return Math.abs(a) / 200; };
    const parts = new Map();
    for (const s of B.s) {
      const m = B.b[s[0]];
      if (!m || m[2] < cr.from_m || m[4] === 'parametric') continue;
      (parts.get(s[0]) || parts.set(s[0], []).get(s[0])).push({ zt: (s[1] + s[3]) / 10, area: ringArea(s[4]), ring: s[4] });
    }
    for (const [bi, ps] of parts) {
      ps.sort((a, b) => b.zt - a.zt);
      const box = p => p.area < 300 && ps.some(q => q !== p && q.zt <= p.zt && q.zt > p.zt - 8 && p.area < 0.4 * q.area);
      const t = ps.find(p => !box(p)) || ps[0];
      crowns.set(bi, { zt: t.zt, top: B.b[bi][2], ring: t.ring, parts: ps.filter(p => p !== t) });
    }
    // is (x, y) inside a ring (decimetres)?
    const inRing = (ring, x, y) => {
      let inside = false;
      for (let k = 0, n = ring.length / 2, j = n - 1; k < n; j = k++) {
        const xi = ring[2 * k] / 10, yi = ring[2 * k + 1] / 10, xj = ring[2 * j] / 10, yj = ring[2 * j + 1] / 10;
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };
    // A roof people walk on (an observation deck in scene.json, deck_z: SHIBUYA SKY's) is lit like any tower's from
    // everywhere else: the city's tallest, and the one the walk's opening names, it stood dark among lit crowns from the
    // street and the air (the owner, 27 November 2026), since its own lit roof is a level fetched only near the roof
    // (hero.js zr). From on the deck the wash's line at the walls' top showed through the glass at the deck's foot as a
    // white bar along every edge (issue 72), so its crown is drawn apart and let go while the camera is up on that roof,
    // where the level draws the roof's own lights. Always lit, in white (SKY EDGE's glass is lit white at night)
    const decks = Object.values((D.scene && D.scene.landmarks) || {}).filter(l => l && typeof l.deck_z === 'number' && l.centre);
    const deckWhite = lampColour(cr.deck_colour || '#fff1e2'), deckAt = [];
    for (const [bi, { zt, top, ring, parts: others }] of crowns) {
      const deck = decks.find(l => inRing(ring, l.centre[0], l.centre[1]));
      if (!deck && rng(bi * 7 + 3)() > cr.share) continue; // the same towers lit on every visit
      const H = Math.min(14, Math.max(4, 0.08 * top)), c = deck ? deckWhite : crownColour(), n = ring.length / 2;
      const P = deck ? dPos : cPos, C = deck ? dCol : cCol, V = deck ? dV : cV;
      if (deck) deckAt.push({ deck, ring });
      crownsLit++;
      let area = 0;
      for (let k = 0; k < n; k++) { const j = (k + 1) % n; area += ring[2 * k] * ring[2 * j + 1] - ring[2 * j] * ring[2 * k + 1]; }
      const out = area > 0 ? 0.3 : -0.3; // outward, whichever way the ring runs
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n, ax = ring[2 * k] / 10, ay = ring[2 * k + 1] / 10, bx = ring[2 * j] / 10, by = ring[2 * j + 1] / 10, L = Math.hypot(bx - ax, by - ay);
        if (L < 0.5) continue;
        const ox = (by - ay) / L * out, oy = -(bx - ax) / L * out;
        // not down the side of a notch in the roof whose floor is within the wash (SHIBUYA SKY's channels):
        // outside this edge stands another part of the same tower, its roof less than H below the crown
        const mx = (ax + bx) / 2 + ox * 4, my = (ay + by) / 2 + oy * 4;
        if (others.some(p => p.zt > zt - H && inRing(p.ring, mx, my))) continue;
        const q = [W(ax + ox, ay + oy, zt - H), W(bx + ox, by + oy, zt - H), W(bx + ox, by + oy, zt + 0.15), W(ax + ox, ay + oy, zt + 0.15)];
        for (const i of [0, 1, 2, 0, 2, 3]) { P.push(q[i].x, q[i].y, q[i].z); C.push(c.r, c.g, c.b); V.push(i < 2 ? 0 : 1); }
      }
    }
    let deckCrown = null;
    if (cPos.length || dPos.length) {
      const strip = (pos, col, v) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.setAttribute('v', new THREE.Float32BufferAttribute(v, 1));
        return g;
      };
      const m = lightMaterial(common, `attribute vec3 color; attribute float v; uniform float uOn; varying vec3 vC; varying float vV;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vC = color * uOn; vV = v;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`, `varying vec3 vC; varying float vV;
#include <common>
#include <fog_pars_fragment>
void main() {
  // the wash, and the parapet's line kept to its share of the light when it is under a pixel
  float w = fwidth(vV), lw = 0.06, line = smoothstep(1.0 - lw - w, 1.0 - lw + w, vV) * min(1.0, lw / max(w, lw));
  gl_FragColor = vec4(vC * (0.45 * pow(vV, 1.7) + 1.5 * line), 1.0);
  ${FOG_FRAG}
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`);
      m.side = THREE.DoubleSide;
      // (one material for both: the walked roof's crown is a second draw of the same program, nothing more to compile)
      for (const [pos, col, v, deck] of [[cPos, cCol, cV, false], [dPos, dCol, dV, true]]) {
        if (!pos.length) continue;
        const mesh = new THREE.Mesh(strip(pos, col, v), m);
        mesh.renderOrder = 19;
        lights.push(mesh);
        if (deck) deckCrown = mesh;
      }
    }
    // up on a walked roof: within 40 m of its top's ring in plan and from 25 m under its deck to 60 m over it (the
    // chase camera behind you at the glass, the lift's last metres, the helicopter on its pad)
    const onDeck = cp => deckAt.some(({ deck, ring }) => {
      const x = cp.x, y = -cp.z, h = cp.y - deck.deck_z;
      if (h < -25 || h > 60) return false;
      if (inRing(ring, x, y)) return true;
      for (let k = 0, n = ring.length / 2, j = n - 1; k < n; j = k++) { // (the distance to its edges)
        const ax = ring[2 * j] / 10, ay = ring[2 * j + 1] / 10, bx = ring[2 * k] / 10, by = ring[2 * k + 1] / 10, L2 = (bx - ax) ** 2 + (by - ay) ** 2;
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2)) : 0;
        if (Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) < 40) return true;
      }
      return false;
    });

    group.add(...lights);
    Wd.world.add(group);
    const sizeV = new THREE.Vector2();
    // how much of the screens' static pools to draw: less where neon.js lights the street from the
    // screens themselves (their light then moves with the pictures; a pool would double it)
    let glowScale = 1;
    const api = {
      setGlowScale(v) { glowScale = v; },
      group, lamps: nL, generated: nGen, foot: nFoot - nRoad, spots, cars: nT,
      // every lamp's head (three.js x, y, z triples), colour (linear, at white's luminance) and brightness: what
      // the inland water reflects (inland.js glints)
      heads: () => ({ pos: Float32Array.from({ length: 3 * nL }, (_, k) => (k % 3 === 0 ? L.x : k % 3 === 1 ? L.z : L.y)[(k / 3) | 0] * (k % 3 === 2 ? -1 : 1)), colour: L.c, bright: L.b }),
      poles: bases, // x, y, z of the foot of each pole it draws
      // every lamp that stands, its head and its brightness in the game's own x, y, z, then its colour and how high it hangs: what a body's shadow is thrown from
      // (grounding.js). A mapped lamp where the game stood its post, and none where it stood none
      standing: () => { const F = api.placed; return L.x.map((x, i) => { const k = 3 * (i - nGen); return i < nGen || !F ? [x, L.y[i], L.z[i], L.b[i], L.c[i].r, L.c[i].g, L.c[i].b, L.h[i]] : k + 2 < F.length ? [F[k], F[k + 1], F[k + 2] + MAPPED[0], L.b[i], L.c[i].r, L.c[i].g, L.c[i].b, L.h[i]] : null; }).filter(l => l && l[3] > 0); },
      // the mapped lamps where the game has stood their posts (game.js seats them on its ground, out of the walls and
      // the roads, and leaves some out): feet, x, y, z local metres, and each head's turn (three.js rotation.y). Each
      // lamp's point and panel go to the top of its post; the mapped lamps beyond those are put out, so no light hangs
      // where no post stands
      placeMapped(feet, yaws) {
        api.placed = Array.from(feet);
        const pos = lampPts && lampPts.attributes.position, col = lampPts && lampPts.attributes.color, zero = new THREE.Matrix4().makeScale(0, 0, 0), touched = new Set();
        for (let i = nGen, k = 0; i < nL; i++, k++) {
          const ps = panelSlot[i], on = 3 * k + 2 < feet.length;
          if (on) {
            const p = W(feet[3 * k], feet[3 * k + 1], feet[3 * k + 2] + MAPPED[0]);
            if (pos) pos.setXYZ(i, p.x, p.y - 0.25, p.z);
            if (ps) { dummy.position.copy(p); dummy.rotation.set(0, yaws[k] || 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); ps[0].setMatrixAt(ps[1], dummy.matrix); }
          } else {
            if (col) col.setXYZ(i, 0, 0, 0);
            if (ps) ps[0].setMatrixAt(ps[1], zero);
          }
          if (ps) touched.add(ps[0]);
        }
        if (pos) pos.needsUpdate = true;
        if (col) col.needsUpdate = true;
        for (const m of touched) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
      },
      // take away the poles stand(x, y, z) turns down (one in a wall: the lamp is on its bracket there)
      hidePoles(stand) {
        const keep = [], zero = new THREE.Matrix4().makeScale(0, 0, 0), touched = new Set();
        for (let k = 0; k < bases.length / 3; k++) {
          if (stand(bases[3 * k], bases[3 * k + 1], bases[3 * k + 2])) { keep.push(bases[3 * k], bases[3 * k + 1], bases[3 * k + 2]); continue; }
          slots[2 * k].setMatrixAt(slots[2 * k + 1], zero); touched.add(slots[2 * k]);
        }
        for (const m of touched) m.instanceMatrix.needsUpdate = true;
        api.poles = keep;
        return bases.length / 3 - keep.length / 3;
      }, towers: tops.size, crowns: crownsLit, deckCrown: () => !!(deckCrown && deckCrown.visible), map,
      // the street lights' light on the ground at (x, y), local metres, once they are all on: the
      // luminance streetLight() gives there (the pools, the district's glow from the coarse mip, and
      // the screens' light if they play at that hour). For checks: a person standing there at night
      lightAt(x, y, hour = 21, parts = false) { // (parts: {pool, district, screens, spill} apart, the spill round a waiting person within the pool)
        const fx = (x - fr.x[0]) / mpp - 0.5, fy = (y - fr.y[0]) / mpp - 0.5;
        const lum = (A, w, h, i, j) => {
          i = Math.max(0, Math.min(w - 1, i)); j = Math.max(0, Math.min(h - 1, j));
          const o = (j * w + i) * 4, q = k => (A[o + k] / 255) ** 2;
          return 0.2126 * q(0) + 0.7152 * q(1) + 0.0722 * q(2);
        };
        const i0 = Math.floor(fx), j0 = Math.floor(fy), u = fx - i0, v = fy - j0;
        const pool = (1 - u) * (1 - v) * lum(px, mw, mh, i0, j0) + u * (1 - v) * lum(px, mw, mh, i0 + 1, j0)
          + (1 - u) * v * lum(px, mw, mh, i0, j0 + 1) + u * v * lum(px, mw, mh, i0 + 1, j0 + 1);
        // mip 6 is the mean of a 64-texel block: its colour squared, as the shader takes it
        let r = 0, g = 0, b = 0, n = 0;
        const bi = Math.floor((fx + 0.5) / 64) * 64, bj = Math.floor((fy + 0.5) / 64) * 64;
        for (let j = Math.max(0, bj); j < Math.min(mh, bj + 64); j += 2) for (let i = Math.max(0, bi); i < Math.min(mw, bi + 64); i += 2) {
          const o = (j * mw + i) * 4; r += px[o]; g += px[o + 1]; b += px[o + 2]; n++;
        }
        const m = k => n ? (k / n / 255) ** 2 : 0, district = 0.2126 * m(r) + 0.7152 * m(g) + 0.0722 * m(b);
        let screens = 0;
        if (gp && glowHours && [hour, hour + 24].some(h => h >= glowHours[0] && h < glowHours[1])) screens = lum(gp, gw, gh, Math.round((x - fr.x[0]) / (mw * mpp / gw) - 0.5), Math.round((y - fr.y[0]) / (mh * mpp / gh) - 0.5));
        if (parts) {
          let sp = 0;
          for (const [gx, gy, R, hex, k] of spill) { const q = R / 2.2, d2 = ((x - gx) ** 2 + (y - gy) ** 2) / (q * q), c = lampColour(hex); if (d2 < 13) sp += Math.exp(-0.5 * d2) * k * (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b); }
          return { pool: pool * VMAX, district: 0.4 * district * VMAX, screens: screens * VMAX, spill: sp };
        }
        return (pool + 0.4 * district + screens) * VMAX;
      },
      skyglow: st.skyglow ? OEWorld.lin(st.skyglow) : null,
      // how far on the street lights are: they come on as the sun sets
      on: () => common.uOn.value,
      // per frame: the lights' state for the sun and hour (world.js U), the camera and the time
      update(camera, tSec) {
        const on = THREE.MathUtils.smoothstep(Wd.U.uNight.value, 0.06, 0.32);
        common.uOn.value = on;
        NU.uNightOn.value = on;
        for (const o of lights) o.visible = on > 0.001; // (the poles stand by day too)
        if (deckCrown && deckCrown.visible) deckCrown.visible = !onDeck(camera.position);
        common.uTime.value = tSec;
        renderer.getDrawingBufferSize(sizeV);
        common.uScale.value = sizeV.y / (2 * Math.tan(camera.fov * Math.PI / 360));
        common.uMinPx.value = 1.25 * Math.max(1, renderer.getPixelRatio());
        const hr = ((Wd.U.uHour.value % 24) + 24) % 24, h0 = Math.floor(hr), f = hr - h0;
        traffic.uDensity.value = TRAFFIC[h0] * (1 - f) + TRAFFIC[(h0 + 1) % 24] * f;
        // the screens' light while they play (their hours; 24 is midnight)
        NU.uShopCol.value.copy(shopCol).multiplyScalar(shopsOpen(hr));
        // (the signs over the shops light the ground once the twilight has left it: none at the dusk the story is played in, whole from the
        // sun 13 degrees down, an hour after it sets)
        NU.uShopAt.value.w = THREE.MathUtils.smoothstep(-Wd.sun.alt, 7, 13);
        if (glowHours) NU.uGlowOn.value = ([hr, hr + 24].some(h => h >= glowHours[0] && h < glowHours[1]) ? 1 : 0) * glowScale;
        panelMat.color.setScalar(PANEL * on);
        const cp = camera.position;
        for (const p of poles) { const v = Math.hypot(p.c.x - cp.x, p.c.z - cp.z) < 500 + CELL * 0.71 && cp.y - p.c.y < 900; for (const m of p.meshes) m.visible = v; }
      },
      dispose() { map.dispose(); group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); },
    };
    return api;
  }

  return { create, uniforms, GLSL, ROAD, SHOP_LIGHT, shopsOpen, MAPPED_H: MAPPED[0], FACE_DOWN };
})();
