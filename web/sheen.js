// The street's lamps, shop fronts and signs on the ground, as lights that stand somewhere: the gleam each leaves on dry
// paving and the long streak on wet, and the joints and stones their low light picks out (docs/LOOK.md, "The ground knows
// its lights").
//
// After dark the ground took its light as a colour: the lamps' pools from a map (night.js) and a hero level's own from its
// bake, both multiplied by the paving's colour and added. That is the right amount of light, with no direction in it. So
// the normal map did nothing once the sun was down, the joints went, and nothing gleamed: Hachiko Square was one sheet of
// red-brown. Here the few lights that matter most to the ground in view are given to its shader with their place, size and
// colour, and each puts there what the two leave out:
//   its reflection   one GGX lobe towards the point of the light nearest the mirrored ray (Karis, "Real Shading in Unreal
//                    Engine 4", 2013: the representative point, as neon.js has the screens'), with the surface's own
//                    roughness. A rough street seen low spreads it towards the viewer: a sheen when dry, a streak when wet
//   its relief       the light it already has there, moved to the faces of the stone that look at the lamp: what the normal
//                    adds or takes from a flat ground's share, nothing on the mean
// The lights are the level's own list (city.json game.hero[].lights, pipeline/street_emitters.py), the street lamps
// (night.js standing()) and, where there are no area lights (the low tier), the big screens in their mean colour.
//
// Which of them: those that can put a reflection between here and there. A light's mirror image lies on the line from the
// eye to the light, so it counts by its light over its distance squared, where the camera looks, and only if the eye sees
// it: past a corner it reflects in nothing in view. The number is the tier's and fixed, so no program changes with it;
// no texture, no pass, no sampler. By day the loop is one test.
'use strict';
window.OESheen = (function () {
  const COUNT = { high: 12, medium: 10, low: 8 };
  // A phone pays for the gleam by the light, and most on a dry street, where every light's lobe is wide and reaches every pixel: there
  // the faintest of them are under what the eye can tell, and fewer are lit. A wet street keeps them all: each is a streak of its
  // own, its loss is seen, and it costs little, since most pixels pass it over (docs/LOOK.md, "What it costs a phone")
  const DRY = { low: 5 }, WET_FROM = 0.05;
  // The faces are drawn dimmer than they are, so that their pictures read after the tone curve; the light they throw is a
  // lit front's, some 40 times a lamp-lit pavement's, not a poster's (night.js, whose pools of it use the same: SHOP_LIGHT)
  const LIGHT = [...OENight.SHOP_LIGHT, 1]; // by kind: a sign, a shop front, a lamp's head (its own already)
  const REACH = 95; // how far a light's reflection is looked for (m), faded over the last third
  // A mirror's image is never brighter than what it mirrors. The faces throw a lit front's light and are drawn far under it,
  // so seen low, where a rough street mirrors most, a window's gleam came out many times the window: a white burst on the
  // pavement before it. Each light's reflection comes up to a share of the light as it is drawn, softly: these, by kind
  const AS_DRAWN = [0.8, 0.4], LAMP_MOST = 0.6;
  // A wet street's reflection is an image, near the strength its light is drawn at, not the light it throws: at that a
  // front's streak was one white slab to the frame's foot, all of it at the most above
  const WET = 0.45;
  const N = () => COUNT[tier] || COUNT.low;
  let tier = 'low';
  const U = { uSheenP: { value: [] }, uSheenN: { value: [] }, uSheenC: { value: [] }, uSheenOn: { value: 0 } };
  // the arrays are as long as the tier's count, made before the first program is
  function setTier(t) {
    tier = COUNT[t] ? t : 'low';
    for (const u of [U.uSheenP, U.uSheenN, U.uSheenC]) u.value = Array.from({ length: N() }, () => new THREE.Vector4(0, 1, 0, 0));
  }

  // (the ground's cells are numbered in the tens of thousands, a kilometre from the origin in 6 cm: a hash that multiplies them by
  // hundreds is past a float's last digit and gives four values in a pattern, L113)
  const NOISE = `float oeSheenH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float oeSheenN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(oeSheenH(i), oeSheenH(i + vec2(1, 0)), f.x), mix(oeSheenH(i + vec2(0, 1)), oeSheenH(i + vec2(1, 1)), f.x), f.y); }`;
  // after three.js's own lights: `material`, geometryNormal, geometryViewDir and the roughness the rain left are ready
  const GLSL = n => `
#ifdef RE_Direct
if (uSheenOn > 0.0) {
  mat3 oeSV = mat3(viewMatrix);
  vec3 oeSUp = oeSV[1], oeSVd = normalize(vViewPosition);
  float oeSFlat = smoothstep(0.55, 0.85, dot(geometryNormal, oeSUp)); // (a kerb's face and a wall are lit as they were)
  // a film of water lies on the stone's grain: its facets break a streak up, where a
  // smooth film would show one soft band. The grain is the street's, a hand across near the eye and gone before it is a pixel
  float oeSF = 1.0 - smoothstep(0.24, 0.44, material.roughness), oeSB = 1.0;
  if (oeSFlat > 0.0 && oeSF > 0.0) {
    vec3 oeSW0 = transpose(oeSV) * (-vViewPosition - viewMatrix[3].xyz);
    float oeSZ = length(vViewPosition);
    float oeSM = oeSheenN(mat2(0.8, 0.6, -0.6, 0.8) * oeSW0.xz / 0.06) * 0.6 + oeSheenN(mat2(0.39, 0.92, -0.92, 0.39) * oeSW0.xz / 0.17 + 7.3) * 0.4;
    oeSB = mix(1.0, 0.35 + 2.6 * oeSM * oeSM, oeSF * smoothstep(0.08, 0.16, material.roughness) * (1.0 - smoothstep(16.0, 50.0, oeSZ))); // (a puddle is smooth)
  }
  float oeSI = mix(${WET.toFixed(2)}, 1.0, smoothstep(0.2, 0.6, material.roughness)), oeSX = 2.5 * pow2(material.roughness) + 0.12;
  // (and the film's facets blur an image across as well as along: a big screen's was a rectangle with an edge, stuck on the street)
  PhysicalMaterial oeSMat = material; oeSMat.roughness = mix(material.roughness, max(material.roughness, 0.3), smoothstep(0.08, 0.16, material.roughness));
  if (oeSFlat > 0.0) {
  // What every light has in common is worked out here, once, in the world's axes, where a light's place and facing need no turning:
  // the loop is what a phone pays for, by the light
  vec3 oeSHere = -vViewPosition * oeSV, oeSVw = -normalize(oeSHere), oeSNw = geometryNormal * oeSV, oeSR = reflect(-oeSVw, oeSNw);
  float oeSnv = dot(oeSNw, oeSVw), oeSNV = saturate(oeSnv), oeSa = pow2(pow2(oeSMat.roughness)), oeSgv = sqrt(oeSa + (1.0 - oeSa) * oeSNV * oeSNV);
  for (int i = 0; i < ${n}; i++) {
    vec4 oeSC = uSheenC[i];
    if (oeSC.a <= 0.0) continue;
    // from the light to here, the way it faces, and its half sizes along oeSW and the way across that: up for a front, level for a lamp
    vec3 oeSD = oeSHere - (uSheenP[i].xyz - cameraPosition), oeSN = uSheenN[i].xyz;
    float oeSd = dot(oeSD, oeSN);
    if (oeSd <= 0.02) continue;
    float oeSw = uSheenP[i].w, oeSh = uSheenN[i].w;
    #ifndef USE_NORMALMAP
    { // (well to the side of the way from the eye past here, by the lobe's width: nothing of it comes back. Cheap, and most are)
      vec2 oeSc = oeSD.xz - oeSVw.xz * dot(oeSVw, oeSD);
      if (dot(oeSc, oeSc) > pow2(oeSw + oeSX * length(oeSD))) continue;
    }
    #endif
    bool oeSDn = abs(oeSN.y) > 0.5;
    vec3 oeSW = oeSDn ? vec3(1.0, 0.0, 0.0) : vec3(oeSN.z, 0.0, -oeSN.x), oeSH = oeSDn ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    float oeSA = 4.0 * oeSw * oeSh;
    #ifdef USE_NORMALMAP
    {
      vec3 oeSL = oeSW * (clamp(dot(oeSD, oeSW), -oeSw, oeSw) * 0.75) + oeSH * (clamp(dot(oeSD, oeSH), -oeSh, oeSh) * 0.75) - oeSD;
      float oeSl = dot(oeSL, oeSL); oeSL *= inversesqrt(oeSl);
      float oeSe = oeSA * saturate(-dot(oeSL, oeSN)) / (PI * oeSl + oeSA);
      reflectedLight.directDiffuse += oeSC.rgb * material.diffuseContribution * (oeSe * oeSFlat * (saturate(dot(oeSNw, oeSL)) - saturate(oeSL.y)));
    }
    #endif
    float oeSr = dot(oeSR, oeSN);
    vec3 oeSO = oeSr < -1e-4 ? oeSD + oeSR * (-oeSd / oeSr) : oeSD;
    float oeSow = dot(oeSO, oeSW);
    vec3 oeSP = oeSW * clamp(oeSow, -oeSw, oeSw) + oeSH * clamp(dot(oeSO, oeSH), -oeSh, oeSh) - oeSD;
    float oeS2 = dot(oeSP, oeSP); oeSP *= inversesqrt(oeS2);
    float oeSnl = dot(oeSNw, oeSP), oeSNL = saturate(oeSnl), oeSq = oeSA * saturate(-dot(oeSP, oeSN)) / (PI * oeS2 + oeSA);
    float oeSk = oeSa / (oeSa + 0.25 * oeSq); // (the lobe widened by the light's size, its energy kept)
    // (three.js's BRDF_GGX, term for term, with the eye's half of it taken out of the loop and the half vector's cosines from their sums)
    float oeS1 = max(2.0 + 2.0 * dot(oeSP, oeSVw), 1e-6), oeSi = inversesqrt(oeS1);
    float oeSG = 0.5 / max(oeSNL * oeSgv + oeSNV * sqrt(oeSa + (1.0 - oeSa) * oeSNL * oeSNL), EPSILON);
    vec3 oeSs = oeSC.rgb * (PI * oeSq * oeSk * oeSFlat * oeSI * oeSNL * oeSB * oeSG * D_GGX(pow2(oeSMat.roughness), saturate((oeSnl + oeSnv) * oeSi))) * F_Schlick(oeSMat.specularColorBlended, oeSMat.specularF90, saturate(0.5 * oeS1 * oeSi));
    // (the nearest point of a light gives its whole width one strength, then nothing: a slab with an edge on wet ground. A front is not lit
    // evenly to its ends: its image is strongest in the middle and dies away to its sides)
    float oeSt = 1.0 - 0.85 * smoothstep(0.1, 1.0, abs(oeSow) / oeSw) * smoothstep(0.6, 1.6, oeSw);
    reflectedLight.directSpecular += oeSt * oeSs / (1.0 + max(oeSs.r, max(oeSs.g, oeSs.b)) / oeSC.a); // (up to oeSC.a, as the light is drawn)
  }
  }
}
#endif`;
  // a ground material's shader takes them (the ground's tiles, a level's paving, a landmark's: world.js, hero.js)
  function patch(sh) {
    if (sh.uniforms.uSheenOn || !U.uSheenP.value.length || !sh.fragmentShader.includes('#include <lights_fragment_end>')) return;
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec4 uSheenP[${N()}], uSheenN[${N()}], uSheenC[${N()}]; uniform float uSheenOn;
${NOISE}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${GLSL(N())}`);
  }

  // levels: game.hero; lamps: night.js standing(); screens: neon.js's, or none where it has area lights for them; seen(x, y, z):
  // whether the camera sees that place; street: a level's share of the city's lamps (hero.js uStreet)
  function create({ levels = [], lamps = null, screens = null, seen = null, signals = null, cars = null } = {}) {
    const list = [];
    // what moves or changes: the traffic signals' lit lamps (signals(): their glow's points, junctions.js, whose colours are
    // already nought where a lantern faces away) and the cars' lamps (cars(): the traffic). The same few places as the rest:
    // a red lamp over a wet crossing or a car braking before you has one, by what it is worth there
    const moving = [], lampOf = [], endsOf = new WeakMap();
    const entry = (w, h, most) => ({ x: 0, y: 0, z: 0, n: [0, 0, 1], w, h, c: [0, 0, 0], most, lum: 0, area: 4 * w * h, ok: 1, at: 0 });
    const level = (e, r, g, b) => { e.c[0] = r; e.c[1] = g; e.c[2] = b; e.lum = 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const NEAR = 60, SIGNAL = 260, TAIL = 70, HEAD = 420; // how far off (m); their light, on the lamps' scale (pipeline/light_levels.json), brakes on
    function gather(x, y) {
      moving.length = 0;
      const G = signals && signals(), P = G && G.geometry.attributes.position, C = G && G.geometry.attributes.color;
      if (P) for (let i = 0; i < P.count; i++) {
        const k = Math.max(C.getX(i), C.getY(i), C.getZ(i));
        if (k < 0.02) continue;
        const ex = P.getX(i), ey = -P.getZ(i), dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy);
        if (d > NEAR || d < 0.5) continue;
        const e = lampOf[i] || (lampOf[i] = entry(0.15, 0.15, 0.6));
        e.x = ex; e.y = ey; e.z = P.getY(i); e.n[0] = dx / d; e.n[1] = 0; e.n[2] = -dy / d;
        level(e, C.getX(i) / k * SIGNAL, C.getY(i) / k * SIGNAL, C.getZ(i) / k * SIGNAL); moving.push(e);
      }
      for (const c of (cars && cars()) || []) {
        const dx = x - c.x, dy = y - c.y;
        if (c.line < 0 || c.park || dx * dx + dy * dy > NEAR * NEAR) continue;
        let E = endsOf.get(c); if (!E) endsOf.set(c, E = [entry(0.7, 0.06, 0.35), entry(0.7, 0.05, 0.45)]);
        const fx = Math.sin(c.h), fy = Math.cos(c.h), front = dx * fx + dy * fy > 0, e = E[front ? 0 : 1], s = front ? 1 : -1, half = (c.half || 2.2) + 0.05;
        e.x = c.x + fx * half * s; e.y = c.y + fy * half * s; e.z = (c.z || 0) + 0.7; e.n[0] = fx * s; e.n[2] = -fy * s;
        if (front) level(e, HEAD, HEAD * 0.95, HEAD * 0.85); else { const k = c.brk > 0 ? TAIL : TAIL * 0.35; level(e, k, k * 0.05, k * 0.03); }
        moving.push(e);
      }
      return moving;
    }
    for (const h of levels) for (const l of h.lights || []) {
      const lamp = l[10] === 2, k = LIGHT[l[10]] * (lamp ? h.bake ?? 1 : 1);
      list.push({ x: l[0], y: l[1], z: l[2], n: lamp ? [0, -1, 0] : [l[3], 0, -l[4]], w: l[5], h: l[6], c: [l[7] * k, l[8] * k, l[9] * k], most: lamp ? LAMP_MOST : Math.max(l[7], l[8], l[9]) * AS_DRAWN[l[10]], shop: l[10] === 1 });
    }
    const inLevel = (x, y) => levels.find(h => h.lights && Math.hypot(x - h.at[0], y - h.at[1]) < h.r);
    for (const s of screens || []) list.push({ x: s.c.x, y: -s.c.z, z: s.c.y, n: [s.n.x, 0, s.n.z], w: s.w / 2, h: s.h / 2, c: [0, 0, 0], most: 0.6, screen: s });
    const ready = e => { e.lum = 0.2126 * e.c[0] + 0.7152 * e.c[1] + 0.0722 * e.c[2]; e.area = 4 * e.w * e.h; e.ok = 1; e.at = 0; };
    list.forEach(ready);
    const slots = U.uSheenP.value.map(() => ({ e: null, w: 0, want: false })), fwd = new THREE.Vector3();
    const near = [], wants = new Set();
    let tick = 0, cx = 1e9, cy = 1e9, cut = true;
    const was = new THREE.Vector3(1e9, 0, 0);
    const api = {
      list, slots, uniforms: U,
      // night: how far on the street's lights are; hour: the clock's; screenLight(s): a screen's colour now, or null
      update(camera, dt, { night = 0, hour = 20, screenLight = null } = {}) {
        U.uSheenOn.value = night;
        if (night <= 0) { cut = true; return; }
        if (was.distanceTo(camera.position) > 12) cut = true; // (a cut, or the lamps just on: the street's lights are there at once, not faded in under the eye)
        was.copy(camera.position);
        if (lamps) { // (asked once the night has come: by then the game has stood the mapped lamps' posts)
          for (const [x, y, z, b, r, g, bl, height] of lamps()) {
            const L = inLevel(x, y), k = Math.PI * height * height * b * 1.1 * (L ? L.street ?? 1 : 1), e = { x, y, z, n: [0, -1, 0], w: 0.5, h: 0.5, c: [r * k, g * k, bl * k], most: LAMP_MOST }; // (the light that makes the pool night.js lays under it)
            ready(e); list.push(e);
          }
          lamps = null; cx = 1e9;
        }
        const p = camera.position, x = p.x, y = -p.z, z = p.y;
        if (Math.hypot(x - cx, y - cy) > 8) { cx = x; cy = y; near.length = 0; for (const e of list) if (Math.hypot(e.x - x, e.y - y) < REACH + 10) near.push(e); }
        camera.getWorldDirection(fwd);
        const fl = Math.hypot(fwd.x, fwd.z) || 1, fx = fwd.x / fl, fy = -fwd.z / fl, down = Math.max(0, -fwd.y);
        const foot = Math.asin(Math.min(1, Math.max(-1, -fwd.y))) + (camera.fov || 50) * Math.PI / 360;
        const side = Math.atan(Math.tan((camera.fov || 50) * Math.PI / 360) * (camera.aspect || 1));
        tick++;
        for (let i = near.length - 1; i >= 0; i--) if (near[i].moves) near.splice(i, 1);
        for (const e of gather(x, y)) { e.moves = true; near.push(e); }
        for (const e of near) {
          const dx = e.x - x, dy = e.y - y, dz = e.z - z, d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1e-3;
          e.fade = 1 - Math.min(1, Math.max(0, (Math.sqrt(d2 + dz * dz) - REACH * 0.67) / (REACH * 0.33)));
          if (e.screen) { const c = screenLight && screenLight(e.screen); e.c = c || [0, 0, 0]; e.lum = 0.2126 * e.c[0] + 0.7152 * e.c[1] + 0.0722 * e.c[2]; }
          // how far it faces the ground before the eye, and whether that ground is in the frame (all round where one looks down)
          const face = e.n[1] < 0 ? 0.6 : Math.max(0, -(e.n[0] * dx - e.n[2] * dy) / d);
          // (a light's image lies on the way to it: past the frame's own side by more than the lobe's width, it is not in the
          // picture. Taken by one wide angle for every lens, a phone's tall frame, 27 degrees across, gave six of its eight
          // places to lights far out of it, and a wet street showed none)
          const off = Math.acos(Math.min(1, Math.max(-1, (dx * fx + dy * fy) / d))) - Math.atan2(e.w, d) - side - down;
          const ahead = Math.max(0.04, 1 - Math.max(0, off) / 0.3);
          // its mirror image lies as far under the horizon as it stands over it: under the frame's foot, it is not in the picture
          const shown = 1 - 0.8 * Math.min(1, Math.max(0, (Math.atan2(dz, d) - foot) / 0.3));
          e.score = e.lum * e.area * face * shown * Math.max(ahead, d < 6 ? 1 : 0) * e.fade / (d2 + dz * dz + 60);
          if (e.score > 0 && seen && tick >= e.at) { e.ok = seen(e.x + e.n[0] * 0.6, e.y - e.n[2] * 0.6, e.z + (e.n[1] < 0 ? -0.4 : 0)) ? 1 : 0; e.at = tick + 20 + (e.x * 7 & 15); }
          if (!e.ok) e.score = 0;
          if (slots.some(s => s.e === e && s.want)) e.score *= 1.3; // (one that has a place keeps it unless another is well past it)
        }
        near.sort((a, b) => b.score - a.score);
        const wet = window.OEWeather ? OEWeather.U.uOeWet.value : 0, places = wet > WET_FROM ? slots.length : Math.min(slots.length, DRY[tier] || slots.length);
        wants.clear();
        for (let i = 0; i < near.length && wants.size < places; i++) if (near[i].score > 0) wants.add(near[i]);
        for (const s of slots) { if (cut) s.w = 0; s.want = !!s.e && wants.has(s.e); if (s.want) wants.delete(s.e); }
        const more = wants.values();
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          s.w = Math.min(1, Math.max(0, s.w + (s.want ? 1 : -1) * dt / 0.5)); // (in and out over half a second)
          if (!s.want && s.w <= 0) { s.e = more.next().value || null; s.want = !!s.e; }
          if (cut) s.w = s.want ? 1 : 0;
          const e = s.e, C = U.uSheenC.value[i];
          if (!e || s.w <= 0) { C.w = 0; continue; }
          const k = s.w * e.fade * night * (e.shop ? OENight.shopsOpen(hour) : 1);
          U.uSheenP.value[i].set(e.x, e.z, -e.y, e.w);
          U.uSheenN.value[i].set(e.n[0], e.n[1], e.n[2], e.h);
          C.set(e.c[0] * k, e.c[1] * k, e.c[2] * k, k > 0.002 ? e.most * Math.min(1, s.w * e.fade * 4) : 0);
        }
        cut = false;
      },
    };
    return api;
  }
  return { create, patch, setTier, NOISE, LIGHT, COUNT, uniforms: U };
})();
