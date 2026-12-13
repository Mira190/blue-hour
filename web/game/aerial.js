// The walk's air challenges, the helicopter's part (docs/AIR.md): a light check over the Scramble. Never in a story's
// episode: game.js makes it on the walk only, and asks it nothing while a case runs.
//
// A course is a round of the towers' aircraft warning lights (game.walk.air.courses, written from the map by
// pipeline/air_courses.py): each gate is the air beside a tower's top, at the height of its red light, and a searchlight on
// that roof corner lays its beam across the way through it. Nothing floats in the sky that is not over Shibuya: the beams
// are the rooftop searchlights the city lights for its events, the lights are the towers' own. The gate to fly next has
// its beam swung down across your way; flown through inside its beam's width, the tower's warning light answers (it
// blinks, as a lamp under test does) and the beam swings up into the sky, while the next roof's swings down. The time
// runs from the first gate to the last; the best of each course is kept in this browser, and the round's first clean
// flight is paid for, as the light check it is (the purse, docs/PURSE.md).
//
// Wind (the weather's, by its height, and the course's own gusts) carries the helicopter while a course is flown
// (vehicles.js update, inp.wind), more on the harder courses; rain hazes the far beams and gusts more.
//
//   create(g)   g: getters for what it needs of the game (game.js gives them), the walk's air in g.data
//   returns { tick(dt), wind(st), action(), alt(), key(code), menu(), start(id), stop(), state, best(id), courses }
'use strict';
window.OEAerial = (function () {
  const BEST_KEY = 'bh-air-best';
  const PAY_FIRST = 3000, PAY_BEST = 500;   // yen: a round's report, and a faster one
  const BEAM_LEN = 260;                     // m: how far a beam is drawn past its gate
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const ease = t => t * t * (3 - 2 * t);
  const fmt = s => { if (s == null || !isFinite(s)) return '–'; const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`; };

  // the beam: a searchlight's shaft in the hazy air, a cone from its lens, brightest along its axis and fading along its
  // length (the volumetric spotlight's view-angle falloff: the shaft seen side-on is thin at its edges, seen down its
  // axis it is a disc of glow; three-volumetric-spotlight, MIT, adapted)
  const BEAM_VERT = `varying float vAlong; varying vec3 vN; varying vec3 vW;
#include <common>
#include <fog_pars_vertex>
void main() {
  vAlong = 1.0 - uv.y;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
  const BEAM_FRAG = `uniform vec3 uC; uniform float uA, uLen;
varying float vAlong; varying vec3 vN; varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec3 v = normalize(cameraPosition - vW);
  float side = pow(abs(dot(vN, v)), 3.0); // (soft at its edges: a shaft of lit haze, not a tube)
  float along = vAlong * uLen;
  float fall = exp(-along / (uLen * 0.42)) * smoothstep(0.0, 6.0, along) * (1.0 - vAlong) * (1.0 - vAlong); // (to nothing at its far end)
  float a = uA * side * fall;
  gl_FragColor = vec4(uC * a, 1.0);
  #include <fog_fragment>
  gl_FragColor.rgb *= a > 0.0 ? 1.0 : 0.0;
}`;

  function create(g) {
    const THREE = window.THREE;
    const data = g.data || {};
    const courses = data.courses || [];
    const V = () => new THREE.Vector3();
    const v1 = V(), v2 = V();
    const root = new THREE.Group(); root.name = 'air-gates'; root.visible = false;
    g.world.add(root);
    const st = { course: '', next: -1, t: 0, t0: null, splits: [], passes: 0, missed: 0, done: null, wind: { x: 0, y: 0, z: 0 }, lastPass: null };
    let C = null, flyT = 0, lastPos = null, missT = -9, windPin = null; // (windPin [x, y] m/s at 10 m: a harness's steady air)

    // ------------------------------------------------------------ the best times, kept in this browser
    const bests = (() => { try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {}; } catch (e) { return {}; } })();
    const keepBest = () => { try { localStorage.setItem(BEST_KEY, JSON.stringify(bests)); } catch (e) { /* (a private window: kept for this page only) */ } };
    const best = id => (bests[id] && bests[id].t) || null;

    // ------------------------------------------------------------ the lamps: three searchlights and their warning lights, reused round the course
    let lamps = null, glowTex = null;
    function glow() {
      if (glowTex) return glowTex;
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
      glowTex = new THREE.CanvasTexture(c);
      return glowTex;
    }
    function makeLamps() {
      if (lamps) return lamps;
      lamps = [];
      const body = new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.45, metalness: 0.6 });
      const lensM = new THREE.MeshBasicMaterial({ color: 0xfff4e0 });
      for (let k = 0; k < 3; k++) {
        const L = { gate: -1, aim: V().set(0, 1, 0), to: V().set(0, 1, 0), a: 0, aTo: 0, blink: 0, swing: 0 };
        const geo = new THREE.CylinderGeometry(0.02, 1, 1, 20, 1, true);
        geo.translate(0, -0.5, 0); // (its lens at the origin, the shaft down -y, turned to its aim)
        const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uC: { value: new THREE.Color(1.0, 0.93, 0.82) }, uA: { value: 0 }, uLen: { value: 100 }, uGate: { value: 30 } }]),
          vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true, toneMapped: false });
        L.shaft = new THREE.Mesh(geo, m); L.shaft.frustumCulled = false; L.shaft.renderOrder = 23;
        // the searchlight itself on its roof corner: a drum on a yoke, its lens lit
        L.head = new THREE.Group();
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.9, 20), body); drum.rotation.x = Math.PI / 2;
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20), lensM); lens.position.z = 0.46;
        const drumG = new THREE.Group(); drumG.add(drum, lens); drumG.position.y = 0.95;
        const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.9, 0.12), body); yoke.position.y = 0.55;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.25, 16), body); base.position.y = 0.12;
        L.drum = drumG; L.head.add(base, yoke, drumG);
        // the tower's warning light at the corner (red, steady), and its answer: it blinks
        L.red = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xff2a14, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
        L.red.renderOrder = 24;
        L.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xfff1dc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }));
        L.flare.renderOrder = 24;
        L.group = new THREE.Group(); L.group.add(L.shaft, L.head, L.red, L.flare); L.group.visible = false;
        root.add(L.group);
        lamps.push(L);
      }
      return lamps;
    }
    const gateOf = i => C && C.gates[i];
    // the way a gate's beam points: from its lamp through the gate's middle (down across the way), or up into the sky
    function aimAcross(G, out) { return out.set(G.at[0] - G.lamp[0], G.at[2] - G.lamp[2], -(G.at[1] - G.lamp[1])).normalize(); }
    function aimUp(G, out) { const a = aimAcross(G, out); return out.set(a.x * 0.25, 1, a.z * 0.25).normalize(); }
    function lampFor(i) { return lamps && lamps.find(L => L.gate === i); }
    function useLamp(i, across) {
      makeLamps();
      let L = lampFor(i);
      if (!L) {
        L = lamps.find(q => q.gate < 0) || lamps.slice().sort((a, b) => a.a - b.a)[0];
        const G = gateOf(i);
        L.gate = i; L.blink = 0;
        const p = g.W(G.lamp[0], G.lamp[1], G.lamp[2] + 0.05);
        L.group.position.copy(p);
        aimUp(G, L.aim); L.a = 0;
        L.shaft.material.uniforms.uGate.value = Math.hypot(G.at[0] - G.lamp[0], G.at[1] - G.lamp[1], G.at[2] - G.lamp[2]);
        L.red.position.set(0, 0.7, 0);
        L.flare.position.set(0, 0.7, 0);
        L.group.visible = true;
      }
      const G = gateOf(i);
      if (across) aimAcross(G, L.to); else aimUp(G, L.to);
      L.aTo = across ? 1 : 0.45;
      return L;
    }
    const QY = new THREE.Quaternion(), DOWN = new THREE.Vector3(0, -1, 0);
    function lampsTick(dt) {
      if (!lamps) return;
      const night = clamp(g.night(), 0, 1), rain = clamp(g.weather().rain || 0, 0, 1);
      const t = g.clock();
      for (const L of lamps) {
        if (L.gate < 0) { L.group.visible = false; continue; }
        // the beam swings at a searchlight's pace (its yoke turned by a motor: some 40 degrees a second), easing in and out
        const ang = L.aim.angleTo(L.to), step = Math.min(ang, dt * 0.7 * (0.35 + Math.min(1, ang)));
        if (ang > 1e-4) { v1.crossVectors(L.aim, L.to); if (v1.lengthSq() < 1e-10) v1.set(1, 0, 0); v1.normalize(); L.aim.applyAxisAngle(v1, step).normalize(); }
        L.a += (L.aTo - L.a) * Math.min(1, dt * 1.6);
        const G = gateOf(L.gate);
        const len = (L.shaft.material.uniforms.uGate.value || 30) + BEAM_LEN;
        // the cone's spread: a searchlight's, under two degrees (a shaft a metre or so across where it crosses the way, some
        // nine at its far end); the gate is the air round it there, its sight on the screen as wide as the gate
        const R = 0.3 + len * 0.032;
        L.shaft.scale.set(R, len, R);
        L.shaft.quaternion.setFromUnitVectors(DOWN, L.aim);
        L.shaft.material.uniforms.uLen.value = len;
        // by day a searchlight's shaft is only faint; at dusk and night it is what the city sees; in rain the drops light it
        L.shaft.material.uniforms.uA.value = L.a * (0.08 + 0.42 * night) * (1 + 0.6 * rain) * (0.92 + 0.08 * Math.sin(t * 7.3 + L.gate));
        L.drum.quaternion.setFromUnitVectors(v2.set(0, 0, 1), L.aim);
        // the warning light: steady red; answering, it blinks four times and a white flash goes with the first
        const blinkOn = L.blink > 0 ? (Math.floor(L.blink * 4) % 2 === 0 ? 1 : 0.08) : 1;
        L.blink = Math.max(0, L.blink - dt);
        const d = g.camera.position.distanceTo(L.group.position);
        const px = clamp(d * 0.012, 1.4, 9); // (seen far off a few pixels, near a lamp's halo)
        L.red.scale.setScalar(px * (0.7 + 0.5 * night));
        L.red.material.opacity = blinkOn * (0.55 + 0.45 * night);
        L.flare.scale.setScalar(px * 3.2);
        L.flare.material.opacity = L.blink > 1.6 ? (L.blink - 1.6) / 0.4 : 0;
        if (L.aTo === 0 && L.a < 0.01) { L.gate = -1; L.group.visible = false; }
      }
    }

    // ------------------------------------------------------------ the course
    function start(id) {
      const c = courses.find(q => q.id === id);
      if (!c) return false;
      stop(true);
      C = c; root.visible = true;
      Object.assign(st, { course: id, next: 0, t: 0, t0: null, splits: [], passes: 0, missed: 0, done: null, lastPass: null });
      flyT = 0; lastPos = null;
      useLamp(0, true);
      if (c.gates.length > 1) useLamp(1, false);
      g.H.toast(OEI18n.t('air.course.on', { name: OEI18n.t(`dyn.air.course.${id}`), n: c.gates.length }));
      hud(true); hudT = 1; hudTick(0); // (its line written at once, not at the next frame's tick)
      return true;
    }
    function stop(quiet = false) {
      if (!C) return;
      if (!quiet && st.next >= 0 && !st.done) g.H.toast(OEI18n.t('air.course.left'));
      C = null; st.course = ''; st.next = -1;
      if (lamps) for (const L of lamps) L.aTo = 0;
      hud(false);
    }
    // through the gate's disc between two places: the share of the way where it crosses, and how far from its middle
    function crossing(G, a, b) {
      const n = G.n, c = G.at;
      const da = (a.x - c[0]) * n[0] + (a.y - c[1]) * n[1] + (a.z - c[2]) * n[2];
      const db = (b.x - c[0]) * n[0] + (b.y - c[1]) * n[1] + (b.z - c[2]) * n[2];
      if (!(da < 0 && db >= 0)) return null; // (the way it faces only: flown back through it, it is not passed)
      const u = da / (da - db);
      const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, z = a.z + (b.z - a.z) * u;
      return { u, off: Math.hypot(x - c[0], y - c[1], z - c[2]) };
    }
    function passStep(dt) {
      const h = g.heli.st, me = { x: h.x, y: h.y, z: h.z + 1.6 };
      if (!lastPos) { lastPos = me; return; }
      const G = gateOf(st.next);
      const was = lastPos; lastPos = me;
      if (!G) return;
      const x = crossing(G, was, me);
      if (!x) return;
      if (x.off <= G.r) {
        const tNow = st.t0 == null ? 0 : flyT - dt * (1 - x.u);
        if (st.t0 == null) { st.t0 = flyT - dt * (1 - x.u); }
        st.splits.push(+(tNow).toFixed(2));
        st.passes++; st.lastPass = { gate: st.next, off: +x.off.toFixed(2), t: +tNow.toFixed(2) };
        const L = lampFor(st.next);
        if (L) { L.blink = 2.0; L.to.copy(aimUp(G, v1)); L.aTo = 0; }
        if (g.A && g.A.chime) g.A.chime();
        st.next++;
        if (st.next >= C.gates.length) { finish(tNow); return; }
        useLamp(st.next, true);
        if (st.next + 1 < C.gates.length) useLamp(st.next + 1, false);
      } else if (x.off < G.r * 4) {
        st.missed++;
        if (g.clock() - missT > 2) { missT = g.clock(); g.H.toast(OEI18n.t('air.course.missed', { m: Math.round(x.off - G.r) })); }
      }
    }
    function finish(t) {
      const id = C.id, was = best(id), first = !bests[id];
      st.done = { t: +t.toFixed(2), best: was, record: was == null || t < was };
      if (st.done.record) { bests[id] = { t: +t.toFixed(2), at: Date.now() }; keepBest(); }
      let pay = 0;
      const P = g.purse && g.purse();
      if (P && first) pay = PAY_FIRST; else if (P && st.done.record) pay = PAY_BEST;
      if (pay && P) { P.show && P.show({ for: 5, which: 'cash' }); P.earn(pay, 'air', 'cash'); }
      st.done.pay = pay;
      g.H.toast(OEI18n.t(st.done.record ? (was == null ? 'air.course.done_first' : 'air.course.done_best') : 'air.course.done', { name: OEI18n.t(`dyn.air.course.${id}`), t: fmt(t), best: fmt(was) })
        + (pay ? ' ' + OEI18n.t('air.course.paid', { yen: pay.toLocaleString() }) : ''));
      if (g.A && g.A.chime) setTimeout(() => g.A.chime(), 400);
      const c = C; C = null; st.course = ''; st.next = -1;
      setTimeout(() => { if (!C && lamps) for (const L of lamps) L.aTo = 0; }, 2500);
      hudDone(c, st.done);
    }

    // ------------------------------------------------------------ the wind the helicopter is flown in on a course
    // the weather's at 10 m (OEWeather), stronger up where the courses are (the wind's power law over a city, exponent
    // about 0.3 to 300 m), and the course's own gusts over it (a few slow sines: lulls and swells, not noise); more on
    // a harder course, and more in the rain
    function wind(h) {
      const out = st.wind;
      out.x = out.y = out.z = 0;
      if (!C || !h) return null;
      const w = windPin ? Object.assign({}, g.weather(), { wind: { x: windPin[0], z: -windPin[1] } }) : g.weather(), k = [0, 0.55, 0.8, 1][C.tier] || 0.8, rain = clamp(w.rain || 0, 0, 1);
      const up = Math.pow(clamp(h.z, 10, 300) / 10, 0.28);
      const wx = (w.wind ? w.wind.x : 0), wy = (w.wind ? -w.wind.z : 0);
      const t = g.clock(), gust = (C.gust || 0) * (1 + 0.6 * rain);
      const sx = Math.sin(t * 0.37) + 0.6 * Math.sin(t * 0.91 + 1.3) + 0.35 * Math.sin(t * 2.1 + 0.4);
      const sy = Math.sin(t * 0.29 + 2.1) + 0.6 * Math.sin(t * 1.07 + 0.2) + 0.35 * Math.sin(t * 1.9 + 2.9);
      out.x = wx * up * k + sx * 2.2 * gust;
      out.y = wy * up * k + sy * 2.2 * gust;
      out.z = (Math.sin(t * 0.83 + 0.7) + 0.5 * Math.sin(t * 2.3)) * 0.9 * gust;
      return out;
    }

    // ------------------------------------------------------------ the words on the screen: the round's line and the next gate's sight
    let el = null, sight = null, doneEl = null;
    function hudEls() {
      if (el) return;
      el = document.createElement('div'); el.id = 'g-air'; el.className = 'g-air'; el.hidden = true;
      el.innerHTML = '<small></small><span class="g-air-line"></span><span class="g-air-best"></span>';
      sight = document.createElement('div'); sight.className = 'g-air-sight'; sight.hidden = true;
      sight.innerHTML = '<i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i><b></b>';
      doneEl = document.createElement('div'); doneEl.className = 'g-air-done'; doneEl.hidden = true;
      g.stage.appendChild(el); g.stage.appendChild(sight); g.stage.appendChild(doneEl);
    }
    function hud(on) {
      hudEls();
      el.hidden = !on; sight.hidden = !on;
      if (on) { el.classList.remove('new'); void el.offsetWidth; el.classList.add('new'); doneEl.hidden = true; }
    }
    function hudDone(c, d) {
      hudEls();
      el.hidden = true; sight.hidden = true;
      doneEl.innerHTML = `<small>${OEI18n.t('air.kicker')}</small><span>${OEI18n.t(`dyn.air.course.${c.id}`)}</span><strong>${fmt(d.t)}</strong>`
        + `<em>${d.record ? OEI18n.t('air.hud.record') : OEI18n.t('air.hud.best', { t: fmt(d.best) })}</em>`;
      doneEl.hidden = false; doneEl.classList.remove('new'); void doneEl.offsetWidth; doneEl.classList.add('new');
      setTimeout(() => { if (doneEl) doneEl.hidden = true; }, 6000);
    }
    let hudT = 0;
    function hudTick(dt) {
      if (!C || !el) return;
      hudT += dt;
      const G = gateOf(st.next);
      if (hudT > 0.1) {
        hudT = 0;
        // (a phone's narrow frame: under the walk's corner as it stands now, which grows a line at night and for a goal)
        if (g.stage.clientWidth <= 600) { const c = g.stage.querySelector('#g-walk-where'); const r = c && !c.hidden ? c.getBoundingClientRect() : null, s0 = g.stage.getBoundingClientRect(); el.style.top = r && r.height ? `${Math.round(r.bottom - s0.top + 14)}px` : ''; } else el.style.top = '';
        el.querySelector('small').textContent = `${OEI18n.t('air.kicker')} · ${OEI18n.t(`dyn.air.course.${C.id}`)}`;
        el.querySelector('.g-air-line').textContent = st.t0 == null ? OEI18n.t('air.hud.first') : OEI18n.t('air.hud.gate', { i: st.next + 1, n: C.gates.length, t: fmt(flyT - st.t0) });
        const b = best(C.id);
        el.querySelector('.g-air-best').textContent = b ? OEI18n.t('air.hud.best', { t: fmt(b) }) : '';
      }
      // the sight on the next gate: its corners round the beam's lit width there, with how far it is; at the screen's edge
      // pointing the way when it is out of the picture
      if (!G || g.hidden()) { sight.hidden = true; return; }
      sight.hidden = false;
      const p = g.project(G.at[0], G.at[1], G.at[2]);
      const h = g.heli.st, d = Math.hypot(G.at[0] - h.x, G.at[1] - h.y, G.at[2] - h.z);
      const W = g.stage.clientWidth, H = g.stage.clientHeight;
      const f = H / 2 / Math.tan(g.camera.fov * Math.PI / 360), camD = g.camera.position.distanceTo(v1.copy(g.W(G.at[0], G.at[1], G.at[2])));
      const half = clamp(G.r * f / Math.max(1, camD), 14, Math.min(W, H) * 0.42);
      let x, y, out = false;
      if (p && p.x > 0 && p.x < W && p.y > 0 && p.y < H) { x = p.x; y = p.y; }
      else {
        // (behind or off the picture: the corner pointing the way, on the edge)
        v1.copy(g.W(G.at[0], G.at[1], G.at[2])).applyMatrix4(g.camera.matrixWorldInverse);
        const ax = v1.x, ay = v1.y, n = Math.hypot(ax, ay) || 1;
        const m = 36, s = Math.min((W / 2 - m) / Math.abs(ax / n || 1e-6), (H / 2 - m) / Math.abs(ay / n || 1e-6));
        x = W / 2 + ax / n * s; y = H / 2 - ay / n * s; out = true;
      }
      const hh = out ? 12 : half;
      // (pointing the way from the screen's edge, its distance beside it: both kept on the screen and clear of the keys at
      // its edge, where at 360 px the "203 m" ran off it under the View button, edges.js)
      if (out && window.OEEdges) { const lab = sight.querySelector('b:last-of-type'), lw = lab ? lab.offsetWidth + 4 : 0, s = OEEdges.span(g.stage, y - hh, y + hh + 18); x = Math.max(s.l + hh + lw, Math.min(s.r - hh - lw, x)); }
      sight.style.transform = `translate(${(x - hh).toFixed(1)}px, ${(y - hh).toFixed(1)}px)`;
      sight.style.width = sight.style.height = `${(2 * hh).toFixed(1)}px`;
      sight.classList.toggle('out', out);
      sight.querySelector('b').textContent = `${Math.round(d)} m`;
    }

    // ------------------------------------------------------------ what is offered, and the keys
    const inHeli = () => g.player.mode === 'heli';
    function menu() {
      const opts = [];
      for (const c of courses) opts.push({ text: `${OEI18n.t(`dyn.air.course.${c.id}`)} <span class="note">· ${OEI18n.t(`dyn.air.tier.${c.tier}`)} · ${OEI18n.t('air.menu.gates', { n: c.gates.length })}${best(c.id) ? ' · ' + OEI18n.t('air.hud.best', { t: fmt(best(c.id)) }) : ''}</span>`, course: c.id });
      const jumps = g.jumps ? g.jumps() : [];
      for (const j of jumps) opts.push(j);
      if (C) opts.push({ text: OEI18n.t('air.menu.leave'), leave: true });
      opts.push({ text: OEI18n.t('air.menu.not_now') });
      if (g.dlg.open) g.dlg.quit(); // (a line said in passing, its own timer running, closed first: it closed the menu that took its place)
      g.dlg.show({ name: OEI18n.t('air.menu.name'), role: OEI18n.t('air.menu.role'), color: '#ffb066', pitch: 190 }, [OEI18n.t(inHeli() ? 'air.menu.ask' : 'air.menu.ask_foot')], opts,
        c => { if (!c) return; if (c.course) { if (inHeli()) start(c.course); else g.H.toast(OEI18n.t('air.menu.need_heli')); } else if (c.leave) stop(); else if (c.jump) c.jump(); });
    }
    function alt() {
      if (!g.on()) return null;
      if (inHeli()) return { key: 'G', text: C ? OEI18n.t('air.act.leave') : OEI18n.t('air.act.menu'), act: () => (C ? stop() : menu()) };
      return null;
    }
    function key(c) {
      if (!g.on() || !inHeli()) return false;
      if (c === 'KeyG') { if (C) stop(); else menu(); return true; }
      return false;
    }

    // ------------------------------------------------------------ each frame
    function tick(dt) {
      const on = g.on();
      if (C && (!on || !inHeli())) stop(!on);
      if (C) { flyT += dt; passStep(dt); }
      lampsTick(dt);
      root.visible = !!lamps && lamps.some(L => L.gate >= 0);
      if (C) hudTick(dt);
    }

    // (for harnesses and stills: the course stood at gate k, the gates before it flown, its lamps as a flight leaves them)
    function at(k) {
      if (!C) return false;
      st.next = k; if (st.t0 == null) st.t0 = flyT;
      if (lamps) for (const L of lamps) if (L.gate !== k && L.gate !== k + 1) { L.aTo = 0; L.a = 0; L.gate = -1; L.group.visible = false; }
      const L0 = useLamp(k, true); L0.aim.copy(L0.to); L0.a = 1;
      if (k + 1 < C.gates.length) { const L1 = useLamp(k + 1, false); L1.aim.copy(L1.to); L1.a = L1.aTo; }
      lastPos = null;
      return true;
    }
    return { tick, wind, alt, key, menu, start, stop, at, best, courses, fmt, pinWind: w => { windPin = w; },
      get on() { return !!C; }, get course() { return C; }, state: st, get time() { return st.t0 == null ? null : flyT - st.t0; },
      // (for the harnesses: the lamps as they stand)
      lamps: () => (lamps || []).map(L => ({ gate: L.gate, a: +L.a.toFixed(3), across: L.aTo === 1, aim: L.aim.toArray().map(v => +v.toFixed(3)), blink: +L.blink.toFixed(2), visible: L.group.visible })) };
  }
  return { create };
})();
