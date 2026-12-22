// What the dog smells, seen (?dog=1; docs/DOG_DAY.md, "Smell is the way"). While he has his nose down (bus.dog.sniff) the
// street's colour draws back, and the trails the day has laid (bus.scent) stand in the air: short threads of colour near
// the ground, each drifting along its trail towards whoever or whatever left it. One colour is one person, or one dish.
// Where they are now the threads go up, as warm air does over somebody standing; a trail nobody is at the end of just ends.
//
//   - One instanced draw. Where a thread hangs is worked out from its trail alone, so that it is where it was when he comes
//     back to it; which of them are drawn is worked out again as he moves; how they move is the graphics card's.
//   - The colour drawn back is the lens's own grade (lens.js uSat, through its trim), and the threads are given what the
//     grade will take from them.
//
//   create({ THREE, world, bus, ground(x, y, z) -> z, lens() -> the lens or null, lean }) -> { tick(dt), state(), end() }
'use strict';
window.OEDogScent = (function () {
  const SEE = 24, STEP = 0.55, SAT = 0.45, EV = 0.72, GLOW = 1.7, MOST = 5; // m: trails seen within this; one thread every so much of a trail; the street's colour and light while he sniffs; how bright a thread is; and how many trails at once, the nearest: more are a tangle nobody can follow
  const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  function create(ctx) {
    const { THREE, bus } = ctx, dog = bus.dog, MAX = ctx.lean ? 240 : 420, SEG = ctx.lean ? 14 : 22;
    let k = 0, t = 0, at = null, n = 0, trim = null, seen = [];
    const base = new THREE.PlaneGeometry(1, 1, SEG, 1), g = new THREE.InstancedBufferGeometry();
    g.index = base.index; g.setAttribute('position', base.attributes.position);
    const A = (name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    const aAt = A('aAt', 4), aWay = A('aWay', 4), aHue = A('aHue', 4); // (its middle and a number of its own; its way, its length, and whether it goes up; its colour and how strong)
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending,
      uniforms: { uT: { value: 0 }, uK: { value: 0 }, uMe: { value: new THREE.Vector3() }, uSee: { value: SEE } },
      vertexShader: `
        attribute vec4 aAt, aWay, aHue; uniform float uT, uK, uSee; uniform vec3 uMe; varying vec4 vC; varying vec2 vUv;
        void main() {
          float u = position.x + 0.5, s = aAt.w, up = aWay.w, life = fract( uT * ( 0.13 + 0.07 * s ) + s * 7.0 );
          vec3 way = mix( vec3( aWay.x, 0.0, aWay.y ), vec3( 0.0, 1.0, 0.0 ), up );
          vec3 across = mix( vec3( -aWay.y, 0.0, aWay.x ), vec3( cos( s * 40.0 ), 0.0, sin( s * 40.0 ) ), up );
          float w = u * 3.6 + uT * ( 0.9 + s ) + s * 31.0;
          vec3 p = aAt.xyz + way * ( ( u - 0.5 ) * aWay.z + ( life - 0.5 ) * mix( 1.5, 0.9, up ) );
          p += across * sin( w ) * 0.09; p.y += sin( w * 0.7 + 1.3 ) * 0.05 * ( 1.0 - up );
          vec3 along = normalize( way * aWay.z + across * cos( w ) * 0.32 ); // (the thread's own way here: the wave's slope in it, or its edge folds at a bend)
          vec4 mv = viewMatrix * vec4( p, 1.0 );
          vec3 side = normalize( cross( ( viewMatrix * vec4( along, 0.0 ) ).xyz, normalize( mv.xyz ) ) );
          float d = distance( p.xz, uMe.xz );
          // (thin in the middle distance too: never under a pixel and a half or so, and never a rope near)
          mv.xyz += side * position.y * clamp( -mv.z * 0.0055, 0.016, 0.07 ) * ( 0.35 + 0.65 * sin( 3.14159 * u ) );
          gl_Position = projectionMatrix * mv;
          vUv = vec2( u, position.y + 0.5 );
          vC = vec4( aHue.rgb, aHue.a * uK * sin( 3.14159 * life ) * ( 1.0 - smoothstep( uSee * 0.55, uSee, d ) ) * smoothstep( 0.35, 1.1, -mv.z ) );
        }`,
      fragmentShader: `
        varying vec4 vC; varying vec2 vUv;
        void main() { float a = vC.a * smoothstep( 0.0, 0.3, vUv.x ) * ( 1.0 - smoothstep( 0.55, 1.0, vUv.x ) ) * ( 1.0 - pow( abs( vUv.y * 2.0 - 1.0 ), 2.0 ) ); a = min( 1.0, a * 1.7 ); if ( a < 0.004 ) discard; gl_FragColor = vec4( vC.rgb, a ); }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.name = 'dogday_scent'; mesh.castShadow = mesh.receiveShadow = false; ctx.world.add(mesh); // (there from the start with nothing in it, so that its program is made with the page's and not at the first sniff)
    // a trail's colour, given what the drawn-back grade takes: pushed out from its own grey by as much
    const hues = new Map(), col = new THREE.Color();
    function hue(h) {
      if (hues.has(h)) return hues.get(h);
      col.set(h); if (col.convertSRGBToLinear && THREE.ColorManagement === undefined) col.convertSRGBToLinear();
      const l = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b, f = 1 / SAT, out = [col.r, col.g, col.b].map(v => Math.max(0, l + (v - l) * f) * GLOW);
      hues.set(h, out); return out;
    }
    function lay() {
      at = [dog.x, dog.y]; n = 0; seen = [];
      // (the nearest few, by who or what they are: two trails of one person are one smell)
      const seg = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], q = Math.max(0, Math.min(1, ((dog.x - a[0]) * dx + (dog.y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * q - dog.x, a[1] + dy * q - dog.y); };
      const L = bus.scents.filter(s => s.trail && s.trail.length > 1), all = [], far = new Map();
      for (const s of L) { let d = Infinity; for (let i = 0; i + 1 < s.trail.length; i++) d = Math.min(d, seg(s.trail[i], s.trail[i + 1])); const w = s.who || s.dish; far.set(w, Math.min(far.get(w) ?? Infinity, d)); }
      const most = new Set([...far].sort((a, b) => a[1] - b[1]).slice(0, MOST).map(q => q[0]));
      L.forEach((s, si) => {
        if (!most.has(s.who || s.dish)) return;
        let acc = 0, c = 0, near = 0;
        for (let i = 0; i + 1 < s.trail.length; i++) {
          const a = s.trail[i], b = s.trail[i + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (a[0] - b[0]) / len, uy = (a[1] - b[1]) / len; // (towards its beginning, where they are)
          for (; acc < len; acc += STEP, c++) {
            const q = acc / len, r = hash(si * 91.7 + c), o = (hash(si * 37.3 + c * 1.7) - 0.5) * 1.3, x = a[0] + (b[0] - a[0]) * q - uy * o, y = a[1] + (b[1] - a[1]) * q + ux * o, d = Math.hypot(x - dog.x, y - dog.y);
            if (d < SEE) { all.push([d, x, y, r, ux, uy, 0.55 + r * 0.7, 0, s]); near++; }
          }
          acc -= len;
        }
        // (who is there, standing in it)
        const p = s.who !== 'nobody' && bus.placeOf(s);
        if (p && Math.hypot(p[0] - dog.x, p[1] - dog.y) < SEE) for (let j = 0; j < 12; j++) { const r = hash(si * 13.1 + j), w = j * 2.4; all.push([Math.hypot(p[0] - dog.x, p[1] - dog.y) * 0.5, p[0] + Math.sin(w) * 0.35 * r, p[1] + Math.cos(w) * 0.35 * r, r, 0, 0, 0.7, 1, s]); near++; }
        if (near) seen.push(s.id);
      });
      // (more than can be drawn: every so many of them left out, the same ones each time, not all of the farthest)
      const keep = all.length > MAX ? MAX / all.length : 1;
      for (const [, x, y, r, ux, uy, len, up, s] of all) {
        if (n >= MAX || hash(x * 3.1 + y * 7.7) > keep) continue;
        const z = ctx.ground(x, y, dog.z), h = hue(s.hue);
        aAt.setXYZW(n, x, z + (up ? 0.5 + r * 0.9 : 0.1 + r * 0.42), -y, r); aWay.setXYZW(n, ux, -uy, len, up); aHue.setXYZW(n, h[0], h[1], h[2], (s.k ?? 1) * (0.55 + 0.45 * r)); n++;
      }
      g.instanceCount = n; aAt.needsUpdate = aWay.needsUpdate = aHue.needsUpdate = true;
    }
    function tick(dt) {
      t += dt;
      const want = dog.sniff ? 1 : 0; k += (want - k) * Math.min(1, dt * (want ? 5 : 3.5)); if (!want && k < 0.01) k = 0;
      if (k > 0 && (!at || Math.hypot(at[0] - dog.x, at[1] - dog.y) > 2.5)) lay();
      if (!k && at) { at = null; g.instanceCount = 0; }
      m.uniforms.uT.value = t; m.uniforms.uK.value = k * 0.95; m.uniforms.uMe.value.set(dog.x, dog.z, -dog.y);
      const lens = ctx.lens && ctx.lens();
      if (lens) { if (k > 0) { if (!lens.trim || lens.trim === trim) lens.trim = trim = { ev: 1 + (EV - 1) * k, sat: 1 + (SAT - 1) * k, tint: [1, 1, 1] }; } else if (trim && lens.trim === trim) { lens.trim = null; trim = null; } }
    }
    return { tick, state: () => ({ k, threads: g.instanceCount, seen: seen.slice() }), end() { ctx.world.remove(mesh); g.dispose(); m.dispose(); const lens = ctx.lens && ctx.lens(); if (lens && trim && lens.trim === trim) lens.trim = null; } };
  }
  return { create };
})();
