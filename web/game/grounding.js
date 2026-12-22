// What a body standing on the street takes from the ground's light (docs/LOOK.md, "Bodies on the ground"). The sun's shadow
// map ends with the sun, and the ambient occlusion (ao.js) is gathered from half a screen's depth on two of the three
// tiers: at blue hour and at night, when this story is told, everyone in the crossing stood on evenly lit paving, and on
// a phone nothing darkened under anyone at any hour. So each body near the lens says for itself what it hides:
//   - the sky: an upright body r wide and h tall, d from a point of the ground, hides asin(r / d) / pi of the way round
//     and h^2 / (h^2 + d^2) of the light that comes down on it (the light of an even sky weighted by the ground's own
//     cosine). A person takes a third of it at their feet, an eighth half a metre off, nothing you see at two;
//   - under a car, whose floor is 20 cm up: nearly all of it, and half along its sills;
//   - a street lamp: one long shadow from the lamp that lights it most, and a second, weaker, from the next, each as long as
//     the lamp's height over the body makes it and softer the further from the feet, as a panel half a metre wide casts it.
// One draw of small quads for all of them, each multiplying what is under it, so it has no colour of its own; no texture,
// no pass. Off in the sun by as much as the sun outshines the sky: there the shadow map draws the shadow.
//   const G = OEGrounding.create({ scene, cap, reach, lamps: [[x, y, z, brightness]], floor: (x, y, z) => height or null })
//   G.frame(camera, { night: 0..1, sun: sine of its height }, add => { add.body(x, y, z, r, h, x2, y2); add.car(box); })
// Coordinates are the game's (x, y on the plan, z up). Drawn on every tier; the cap and the reach are the tier's.
window.OEGrounding = (function () {
  const VERT = `attribute vec4 aP, aA, aB; varying vec2 vQ; varying vec4 vA; varying vec2 vB;
void main() {
  vec2 q = position.xy * aA.zw; // half sizes of the quad, along and across
  vec2 along = aA.xy, side = vec2(-along.y, along.x);
  vec2 d = along * q.x + side * q.y;
  vec3 at = aP.xyz + vec3(d.x, dot(d, aB.zw), d.y); // laid on the ground's own slope
  vec4 mv = viewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * mv;
  // the walk's floor and the drawn paving are up to a few centimetres apart: its depth is that of the same point seen 5 cm
  // over the ground, which moves nothing on the screen (a lift would slide it from under the feet of whoever is far off)
  float lift = 0.05 / max(abs(cameraPosition.y - at.y), 0.4);
  vec4 near = projectionMatrix * vec4(mv.xyz * (1.0 - min(lift, 0.1)), 1.0);
  gl_Position.z = near.z / near.w * gl_Position.w;
  vQ = q; vA = vec4(aP.w, aA.zw, 0.0); vB = aB.xy;
}`;
  // vA.x the kind: 0 a body (its spine's half length in vB.y's fraction), 1 a lamp's shadow, 2 a car. vB.x the strength
  const FRAG = `precision highp float; varying vec2 vQ; varying vec4 vA; varying vec2 vB;
void main() {
  float o = 0.0;
  if (vA.x < 0.5) { // a body: vB.y its height in centimetres and, over 1000s, its radius in centimetres
    float r = floor(vB.y / 1000.0) * 0.01, h = mod(vB.y, 1000.0) * 0.01, R = vA.z, spine = max(vA.y - R, 0.0);
    float d = length(vec2(max(abs(vQ.x) - spine, 0.0), vQ.y));
    float round = asin(r / sqrt(d * d + r * r)) / 3.14159265 + 0.16 * exp(-d * d / (r * r)); // (no edge where the body begins; and the soles' own dark)
    o = round * h * h / (h * h + d * d) * (1.0 - smoothstep(R * 0.45, R, d));
  } else if (vA.x < 1.5) { // a lamp's shadow: from the feet (0) to the head's (L = vB.y)
    float L = vB.y, t = vQ.x + vA.y - 0.3, k = clamp(t / L, 0.0, 1.0);
    float w = mix(0.13, 0.22, smoothstep(0.35, 0.6, k)) * (1.0 - 0.45 * smoothstep(0.8, 0.95, k)), p = 0.04 + 0.16 * k;
    o = (1.0 - smoothstep(w - p, w + p, abs(vQ.y))) * smoothstep(-0.12, 0.05, t) * (1.0 - smoothstep(L - 0.12, L + 0.12, t)) * mix(1.0, 0.72, k);
  } else { // a car: its plan's box is 0.9 m inside the quad's
    vec2 e = abs(vQ) - (vA.yz - 0.9) + 0.25;
    float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.25;
    o = d < 0.0 ? mix(0.5, 0.9, smoothstep(0.0, 0.45, -d)) : 0.5 * (1.0 - d / sqrt(d * d + vB.y * vB.y * 0.16)) * (1.0 - smoothstep(0.4, 0.9, d));
  }
  gl_FragColor = vec4(vec3(1.0 - o * vB.x), 1.0);
  #include <colorspace_fragment>
}`;
  const LAMP_CELL = 24, LAMP_R = 17; // (metres: past this a lamp is one of many, and its shadow is lost among theirs)

  function create({ scene, cap = 160, reach = 60, lamps = [], floor = null, shadows = 2 }) {
    const most = cap * (1 + shadows), P = new Float32Array(most * 4), A = new Float32Array(most * 4), B = new Float32Array(most * 4);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    geo.setIndex([0, 2, 1, 0, 3, 2]);
    const at = [['aP', P], ['aA', A], ['aB', B]].map(([k, a]) => { const b = new THREE.InstancedBufferAttribute(a, 4); b.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, b); return b; });
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'grounding'; mesh.frustumCulled = false; mesh.renderOrder = -0.5; mesh.userData.noRefl = true; // (after the road's paint, see-through at -1, and before everything else that is)
    if (window.OEPeople && OEPeople.uncovered) OEPeople.uncovered.push(mesh); // (not a roof over anyone: the rain's cover map)
    geo.instanceCount = 0;
    scene.add(mesh);

    // the lamps by the cell they stand in
    const cells = new Map(), key = (i, j) => i * 65536 + j;
    for (const l of lamps) { const k = key(Math.floor(l[0] / LAMP_CELL) + 4096, Math.floor(l[1] / LAMP_CELL) + 4096); if (cells.has(k)) cells.get(k).push(l); else cells.set(k, [l]); }
    const best = [null, null], bestE = [0, 0];
    const lampsAt = (x, y, z) => {
      best[0] = best[1] = null; bestE[0] = bestE[1] = 0;
      const ci = Math.floor(x / LAMP_CELL) + 4096, cj = Math.floor(y / LAMP_CELL) + 4096;
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const l of cells.get(key(i, j)) || []) {
        const dx = x - l[0], dy = y - l[1], H = l[2] - z, d2 = dx * dx + dy * dy;
        if (H < 2.6 || H > 16 || d2 > LAMP_R * LAMP_R) continue;
        const E = l[3] * H / Math.pow(d2 + H * H, 1.5) * (1 - d2 / (LAMP_R * LAMP_R)); // (its light on level ground here)
        if (E > bestE[0]) { best[1] = best[0]; bestE[1] = bestE[0]; best[0] = l; bestE[0] = E; } else if (E > bestE[1]) { best[1] = l; bestE[1] = E; }
      }
    };

    // the ground's slope under a body, a cell of 1.5 m at a time and a few new cells a frame; a step (a kerb) is no slope
    const slopes = new Map(); let fresh = 0;
    const FLAT = [0, 0];
    const slopeAt = (x, y, z) => {
      if (!floor) return FLAT;
      const i = Math.round(x / 1.5), j = Math.round(y / 1.5), k = `${i},${j},${Math.round(z / 3)}`, had = slopes.get(k);
      if (had) return had;
      if (fresh >= 6) return FLAT;
      fresh++;
      if (slopes.size > 6000) slopes.clear();
      const h = (dx, dy) => { const f = floor(i * 1.5 + dx, j * 1.5 + dy, z); return f == null ? NaN : f; };
      const a = h(0.6, 0) - h(-0.6, 0), b = h(0, 0.6) - h(0, -0.6);
      const s = [Math.abs(a) < 0.18 ? a / 1.2 : 0, Math.abs(b) < 0.18 ? b / 1.2 : 0]; // (NaN: level)
      slopes.set(k, s);
      return s;
    };

    let n = 0, bodies = 0, far = reach, wanted = 0, on = true, ex = 0, ey = 0, fx = 0, fy = 0, night = 0, sky = 1;
    const put = (kind, x, y, z, ux, uy, hu, hv, k, v, s) => {
      if (n >= most) return;
      const o = n++ * 4;
      P[o] = x; P[o + 1] = z; P[o + 2] = -y; P[o + 3] = kind;
      A[o] = ux; A[o + 1] = -uy; A[o + 2] = hu; A[o + 3] = hv;
      B[o] = k; B[o + 1] = v; B[o + 2] = s[0]; B[o + 3] = -s[1];
    };
    // how much of it is drawn at (x, y): none past the reach, none behind the lens
    const shareAt = (x, y, room) => {
      const dx = x - ex, dy = y - ey, d = Math.hypot(dx, dy);
      if (d > far || dx * fx + dy * fy < -room) return 0;
      wanted++;
      return bodies >= cap ? 0 : Math.min(1, (far - d) / (far * 0.25));
    };
    const add = {
      // a body standing at (x, y), its feet at z, r wide and h tall; long: to (x2, y2), a dog's spine
      body(x, y, z, r = 0.17, h = 1.68, x2 = x, y2 = y) {
        const k = shareAt(x, y, 3);
        if (k <= 0) return;
        bodies++;
        const s = slopeAt(x, y, z), L = Math.hypot(x2 - x, y2 - y), ux = L > 0.01 ? (x2 - x) / L : 1, uy = L > 0.01 ? (y2 - y) / L : 0, R = Math.min(1.5, 7 * r);
        put(0, (x + x2) / 2, (y + y2) / 2, z, ux, uy, L / 2 + R, R, k * sky, Math.round(r * 100) * 1000 + Math.round(h * 100), s);
        if (night <= 0.02 || !shadows || !lamps.length) return;
        lampsAt(x, y, z);
        // (its share of the light where it falls: against the other lamp and what is not a lamp's, the light 11 m from one)
        for (let i = 0; i < shadows; i++) {
          const l = best[i]; if (!l) break;
          const H = l[2] - z, dx = x - l[0], dy = y - l[1], D = Math.hypot(dx, dy);
          if (D < 0.6) continue;
          const len = Math.min(5, h * D / Math.max(0.8, H - h)), share = bestE[i] / (bestE[0] + bestE[1] + 0.0045 * l[3]), vx = dx / D, vy = dy / D, hu = len / 2 + 0.3;
          if (len < 0.25) continue;
          put(1, x + vx * (hu - 0.3), y + vy * (hu - 0.3), z, vx, vy, hu, 0.45, k * night * 0.62 * share, len, s);
        }
      },
      // a car's box as cars.js boxOf gives it
      car(b) {
        const k = shareAt(b.x, b.y, 6);
        if (k <= 0) return;
        bodies++;
        put(2, b.x, b.y, b.z, Math.sin(b.h), Math.cos(b.h), b.hl + 0.9, b.hw + 0.9, k * Math.min(1, sky * 1.25), b.top || 1.5, slopeAt(b.x, b.y, b.z));
      },
    };
    const dir = new THREE.Vector3();
    return {
      mesh,
      get stats() { return { drawn: n, bodies, wanted, reach: +far.toFixed(1) }; },
      get on() { return on; },
      set on(v) { on = !!v; mesh.visible = on; },
      frame(camera, light, gather) {
        n = bodies = fresh = wanted = 0;
        if (!on) return;
        camera.getWorldDirection(dir);
        ex = camera.position.x; ey = -camera.position.z;
        const flat = Math.hypot(dir.x, dir.z); // (a lens that looks down sees behind itself too: nothing is left out)
        fx = flat > 0.5 ? dir.x / flat : 0; fy = flat > 0.5 ? -dir.z / flat : 0;
        night = light.night; sky = 1 - 0.6 * Math.max(0, Math.min(1, (light.sun - 0.02) / 0.15));
        gather(add);
        // (more bodies than the cap: the reach draws in until those nearest are the ones drawn, and out again after)
        far = wanted > cap ? Math.max(12, far * 0.94) : Math.min(reach, far * 1.02);
        geo.instanceCount = n;
        if (n) for (const b of at) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; }
      },
      dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); },
    };
  }
  // A body no higher than the shade's lift (5 cm: an animal's paws) is drawn after it, or its own shade is laid over its
  // feet and white paws are grey: in the see-through's turn, once, and it still hides what is behind it. solid: its colour
  // whole whatever its alpha (a coat's is the height of its hair, cut by alphaTest: blended by it, the street showed
  // through his back); not solid (fading, or a strand thinned), by its alpha as anything see-through
  const over = (m, solid = true) => {
    m.transparent = true; m.forceSinglePass = true;
    if (solid) Object.assign(m, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    else m.blending = THREE.NormalBlending;
    return m;
  };
  return { create, over };
})();
