// The flat the one you play lives in, on the walk (docs/HOME.md): a 1K on the sixth floor of the corner block where
// Center-gai opens onto the Scramble, its window on the crossing. The model and its plan are built by
// blender/build_home.py (web/assets/home/home.glb, home.json); this draws it, lets you in and keeps it as you left it.
//
//   - Built round you: fetched only on the walk and only within the plan's load_m of the building, let go past half
//     as far again (docs/PERFORMANCE.md). Its floors and walls are handed to the walking grid (nav.setRooms), the
//     building's own prism stays solid to everyone not standing on one of them.
//   - Seen from the street too: the window's glass and the entrance's doors stand a few centimetres proud of the city's
//     wall, and a portal drawn before the city in depth only (the "cutter" material) keeps the wall from being drawn
//     behind them, so the room is what is seen through its window, lit as you left it.
//   - Lit by its own lamps: every vertex carries the light each source gives it (baked by Cycles: the sky through the
//     window, the ceiling light, the floor lamp, the kitchen's and the genkan's, the unit bath's, the building's
//     common lights), and the page mixes them by the hour and the switches. No light is added to the scene.
//   - Its days: needs that rise with the clock (rest, food, a wash) and are never drawn as meters; the one line said as
//     you come in, and the offers, are where they show. Small rituals answer them: tea, a late bowl of noodles and
//     the washing up, a shower, the futon laid out and slept on till the next hour, the sofa at the window.
//   - Remembered per viewer (localStorage): the lights, the curtains, the futon, where the mug and the bowl were left.
//   - Furnished by the player (furnish.js, docs/FURNISH.md): the room's pieces are theirs to place; the flat's offers (the
//     futon, the lamps, the table, the sofa's seat) follow them, and the placed lamps light the room in the same shader.
//
//   create({ scene, nav, W, player, cam, FOOT, A, H, perch, clock, setClock, isWalk, daylight, quality, purse, stage, touch, camera })
'use strict';
window.OEHome = (function () {
  const KEY = 'bh.home.v1';
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const INSIDE = new Set(['room', 'kitchen', 'bath', 'genkan', 'balcony']);
  // each source's colour, linear (a 4000 K ceiling light, a 2700 K lamp, 3000 K downlights, the building's 4000 K)
  const LAMP = { ceiling: [1.0, 0.9, 0.78], lamp: [1.0, 0.66, 0.38], kitchen: [1.0, 0.78, 0.55], bath: [1.0, 0.88, 0.74], common: [0.95, 0.9, 0.82] };
  const EXPOSE = 0.9; // the bake's irradiance to the page's light (set against the stills: docs/HOME.md)

  function create(o) {
    const { nav, W, player, cam, A, H } = o;
    const st = load();
    let plan = null, root = null, pending = false, failed = false, z6 = 0, doors = null, roomNow = null, lastRoom = null;
    let waterKind = null, busy = null, dipEl = null, lift = null, sat = null, steams = [];
    const parts = {}; // nodes by name
    const k = { ceiling: st.lights.ceiling ? 1 : 0, lamp: st.lights.lamp ? 1 : 0, kitchen: 0, bath: 0, curtains: st.curtains, kettle: 0 };
    const U = { uHA: { value: new THREE.Vector4() }, uHB: { value: new THREE.Vector4() }, uHSky: { value: new THREE.Color() },
      uHLp: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, uHLc: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) } }; // (the lamps you placed: furnish.js)
    let fu = null; // the furniture (furnish.js), made with the model

    // ---------------------------------------------------------------- what is remembered
    function load() {
      let s = null;
      try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* storage blocked */ }
      const d = { lights: { ceiling: false, lamp: true }, curtains: 0, futon: 'folded', mug: 'counter', tea: false, bowl: '', needs: { rest: 0.35, food: 0.4, wash: 0.3 }, at: null, visits: 0 };
      if (!s || typeof s !== 'object') return d;
      return Object.assign(d, s, { lights: Object.assign(d.lights, s.lights || {}), needs: Object.assign(d.needs, s.needs || {}) });
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage blocked: kept for this page */ } }
    // the needs rise with the clock, a little faster for someone out walking (minutes of the game's clock)
    const minutes = () => { const c = o.clock(); return Date.UTC(c.y, c.m - 1, c.d) / 6e4 + c.min; };
    function needsTick() {
      const m = minutes();
      if (st.at == null || m < st.at || m - st.at > 3 * 1440) { st.at = m; return; }
      const dm = m - st.at; if (dm < 1) return;
      st.at = m;
      const n = st.needs;
      n.rest = Math.min(1, n.rest + dm / (16 * 60));
      n.food = Math.min(1, n.food + dm / (7 * 60));
      n.wash = Math.min(1, n.wash + dm / (20 * 60));
    }
    // the one line as you come in: what the evening has made you want, or what you left behind
    function welcome() {
      const n = st.needs, top = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
      if (top[1] > 0.62) return OEI18n.t('dyn.home.want.' + top[0]);
      if (st.bowl) return OEI18n.t('home.want.dishes');
      if (st.lights.ceiling || (fu && fu.spots.any())) return OEI18n.t('home.want.lit');
      return OEI18n.t('home.want.none');
    }

    // ---------------------------------------------------------------- the model
    // (the plan first, a few kilobytes, as the walk begins: where the building is; the model only once you are near it)
    function fetchPlan() {
      pending = true;
      fetch('assets/home/home.json').then(r => r.json()).then(p => { pending = false; plan = p; })
        .catch(e => { pending = false; failed = true; console.warn('The flat is unavailable:', e); });
    }
    function fetchModel() {
      pending = true;
      new THREE.GLTFLoader().load('assets/home/home.glb', g => { pending = false; if (o.isWalk()) place(g.scene); }, undefined, e => { pending = false; failed = true; console.warn('The flat is unavailable:', e); });
    }
    function place(scene) {
      const street = nav.floorAt(plan.door_out[0], plan.door_out[1], nav.terrain(plan.door_out[0], plan.door_out[1]) + 0.5);
      z6 = (street ? street.z : plan.z6_data - plan.street_to_6f) + 0.02 + plan.street_to_6f; // (the hall's floor 2 cm over the street at its door)
      root = scene; root.name = 'home';
      root.position.copy(W(plan.origin[0], plan.origin[1], z6));
      root.traverse(m => { if (m.name) parts[m.name] = m; if (m.isMesh) dress(m); });
      o.scene.add(root);
      if (o.compile) o.compile(root); // (its programs made before it is first drawn, not in the frame that draws it)
      // (the furniture, the player's own: a fault in it is said and leaves the flat as it is, unfurnished, never without its floors)
      if (window.OEFurnish && window.OEFurniKit && plan.room) try { fu = OEFurnish.create({ plan, root, get z6() { return z6; }, W, nav, U, bake, home: st, purse: o.purse, A, H, stage: o.stage, touch: o.touch, camera: o.camera, player, changed: furnished }); } catch (e) { console.error('The flat\'s furniture is unavailable:', e); fu = null; }
      rooms();
      doors = OEDoors.create({ G: { doors: plan.doors.map(d => Object.assign({}, d, { at: [d.at[0], d.at[1], z6 + d.at[2]] })), interiors: [] }, world: root });
      furnished();
      steams = [steam(plan.spots.steam_pot), steam(plan.spots.steam_bath, 1.6), steam(null, 0.35)];
      show();
    }
    // the walking grid: the plan's floors and walls, and the furniture as it stands (furnish.js spots.walls)
    function rooms() {
      const walls = plan.walls.map(w => ({ ring: w.ring, z0: z6 + w.h0, z1: z6 + w.h1 })).concat(fu ? fu.spots.walls() : []);
      nav.setRooms({ osm: [plan.building], floors: plan.floors.map(f => ({ name: f.name, ring: f.ring, z: z6 + f.h, ceil: z6 + f.ceil })), walls });
    }
    // the furniture placed or moved: the grid again, and the sofa's seat at the window where the sofa is now (perch.js: its
    // own tripod a step behind it, looking at the crossing when it faces the window, along its own front when it does not)
    function furnished() {
      if (!root) return;
      rooms();
      const s = fu && fu.spots.sofa(), P = plan.sofa;
      if (o.perch && sat) { const i = o.perch.list.indexOf(sat); if (i >= 0) o.perch.list.splice(i, 1); sat = null; }
      if (s) {
        const look = s.toWindow ? P.look : [s.at[0] + s.face[0] * 4, s.at[1] + s.face[1] * 4, z6 + 1.1];
        sat = { perch: true, home: true, name: 'sofa', at: s.at, face: s.face, h: Math.atan2(s.face[0], s.face[1]), look, cam: P.cam, rake: P.rake, seat: s.seat, get verb() { return OEI18n.t('home.act.sofa'); }, z: z6 }; // (z: the floor its feet are on, which perch.js would look for at the street's height)
        if (o.perch) o.perch.list.push(sat);
      }
      show();
    }
    function letGo() {
      if (!root) return;
      if (o.perch && sat) { const i = o.perch.list.indexOf(sat); if (i >= 0) o.perch.list.splice(i, 1); }
      if (fu) { fu.dispose(); fu = null; }
      nav.setRooms(null);
      for (const s of steams) s.dispose();
      root.traverse(m => { if (m.isMesh) { m.geometry.dispose(); for (const q of [].concat(m.material)) { for (const v of Object.values(q)) if (v && v.isTexture) v.dispose(); q.dispose(); } } });
      o.scene.remove(root);
      root = null; doors = null; steams = []; for (const n in parts) delete parts[n];
    }
    // each surface by its name (build_home.py MATS): baked light for what is indoors, the city's light for what is out
    function dress(m) {
      const src = m.material, name = src.name || '';
      m.castShadow = false; m.receiveShadow = name.startsWith('ext_');
      m.renderOrder = -3; // (before the portals, which are before the city: see cutter)
      if (name === 'cutter') { m.material = new THREE.MeshBasicMaterial({ colorWrite: false }); m.renderOrder = -2; return; }
      const rough = { floor: 0.42, wall: 0.92, ceiling: 0.95, wood: 0.6, oak: 0.5, fabric: 0.98, linen: 0.95, metal: 0.3, steel: 0.32, tile: 0.55, ceramic: 0.2,
        plastic: 0.5, stone: 0.6, paper: 0.9, rubber: 0.8, screen: 0.12, lacquer: 0.35, mirror: 0.04, leaf: 0.6 }[name.replace(/^ext_/, '')] ?? 0.6;
      const metal = /^(ext_)?(metal|steel|mirror)$/.test(name) ? 0.85 : 0;
      if (/glass|lace|frost/.test(name)) {
        const glass = /glass/.test(name);
        m.material = new THREE.MeshStandardMaterial({ color: glass ? 0x9fb0b4 : 0xf4f2ec, roughness: glass ? 0.04 : 0.9, metalness: 0, transparent: true, opacity: glass ? 0.16 : name === 'lace' ? 0.55 : 0.82, depthWrite: false, side: THREE.DoubleSide });
        if (!name.startsWith('ext_')) bake(m.material);
        return;
      }
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side: name === 'linen' && /drape/.test(m.name) ? THREE.DoubleSide : THREE.FrontSide });
      if (name.startsWith('lamp_')) { mat.emissive = new THREE.Color(); mat.userData.lamp = name.slice(5); }
      if (name === 'floor' && window.OEPbr) OEPbr.load().then(() => { OEPbr.apply(mat, { set: 'flooring', tile_m: [1.6, 1.6] }, { small: o.quality === 'low' }); mat.needsUpdate = true; });
      if ((name === 'wall' || name === 'ceiling') && window.OEPbr) OEPbr.load().then(() => { OEPbr.apply(mat, { set: 'stucco', tile_m: [0.9, 0.9] }, { small: true }); mat.map = null; if (mat.normalScale) mat.normalScale.set(0.25, 0.25); mat.roughnessMap = null; mat.needsUpdate = true; }); // (vinyl cloth's fine emboss, its colour its own)
      if (!name.startsWith('ext_')) bake(mat);
      m.material = mat;
    }
    // the baked light, mixed: the scene's lights are left out (the room is inside a building the sun does not reach),
    // the sky's reflections kept where the room is lit
    function bake(mat) {
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _lighta; attribute vec4 _lightb; varying vec4 vHA; varying vec4 vHB; varying vec3 vHW;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vHA = _lighta; vHB = _lightb; vHW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uHA; uniform vec4 uHB; uniform vec3 uHSky; varying vec4 vHA; varying vec4 vHB; varying vec3 vHW; uniform vec3 uHLp[4]; uniform vec3 uHLc[4];\n' +
          `uniform vec3 uHC1; uniform vec3 uHC2; uniform vec3 uHC3; uniform vec3 uHC4; uniform vec3 uHC5;`)
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  { vec3 hIrr = uHSky * vHA.x * uHA.x + uHC1 * vHA.y * uHA.y + uHC2 * vHA.z * uHA.z + uHC3 * vHA.w * uHA.w + uHC4 * vHB.x * uHB.x + uHC5 * vHB.y * uHB.y;
    // (the placed lamps: each a point of light, what faces it lit by it and the rest by its light off the walls and ceiling;
    // no shadow but the bake's shade round each piece, furnish.js shade)
    vec3 hN = inverseTransformDirection(normal, viewMatrix);
    for (int i = 0; i < 4; i++) { vec3 hD = uHLp[i] - vHW; float d2 = dot(hD, hD); vec3 hl = hD * inversesqrt(max(d2, 1e-4));
      hIrr += uHLc[i] * (max(dot(hN, hl), 0.0) / (d2 + 0.35) + 0.14 / (1.0 + d2 * 0.5)); } // (+0.35: a shade 40 cm across is not a point; it spreads its light near it)
    float hL = dot(hIrr, vec3(0.2126, 0.7152, 0.0722));
    reflectedLight.directDiffuse = vec3(0.0); reflectedLight.directSpecular *= 0.0;
    reflectedLight.indirectDiffuse = diffuseColor.rgb * hIrr;
    reflectedLight.indirectSpecular *= clamp(hL * 1.5, 0.0, 1.0); }`);
        for (const [i, c] of ['ceiling', 'lamp', 'kitchen', 'bath', 'common'].entries()) sh.uniforms['uHC' + (i + 1)] = { value: new THREE.Color(...LAMP[c]) };
      };
      mat.customProgramCacheKey = () => 'home-baked';
    }

    // ---------------------------------------------------------------- steam (the kettle, the pot, the shower, the mug)
    let puff = null;
    function puffTex() {
      if (puff) return puff;
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      r.addColorStop(0, 'rgba(255,255,255,0.55)'); r.addColorStop(0.5, 'rgba(255,255,255,0.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      return (puff = new THREE.CanvasTexture(c));
    }
    function steam(at, size = 0.5) {
      const n = 14, sp = [];
      for (let i = 0; i < n; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), transparent: true, depthWrite: false, opacity: 0 }));
        s.visible = false; s.userData.p = i / n; o.scene.add(s); sp.push(s);
      }
      const e = { on: 0, want: 0, at: at ? at.slice() : null, size, sp,
        update(dt) {
          e.on += Math.max(-dt / 2.5, Math.min(dt / 1.2, e.want - e.on));
          for (const s of sp) {
            s.visible = e.on > 0.01 && !!e.at;
            if (!s.visible) continue;
            const q = (s.userData.p = (s.userData.p + dt * 0.28) % 1), j = s.userData.p * 97.3;
            s.position.copy(W(e.at[0] + Math.sin(j) * 0.04 * q, e.at[1] + Math.cos(j * 1.3) * 0.04 * q, z6 + e.at[2] + q * size * 0.9));
            s.scale.setScalar(size * (0.25 + q * 0.9));
            s.material.opacity = e.on * Math.sin(Math.PI * q) * 0.5;
          }
        },
        dispose() { for (const s of sp) { o.scene.remove(s); s.material.dispose(); } } };
      return e;
    }

    // ---------------------------------------------------------------- how it stands now
    const lerp = (a, b, q) => a + (b - a) * q;
    function show() {
      if (!root) return;
      const S = plan.spots, tb = fu && fu.spots.table();
      if (fu) fu.sync(false); // (the futon laid or folded, as st.futon has it)
      const put = (node, w) => { if (node && w) node.position.copy(W(w[0], w[1], z6 + w[2])).sub(root.position); };
      // (the mug and the bowl on the low table, or the desk, where one is placed; on the counter where none is)
      put(parts.home_mug, st.mug === 'table' && tb ? tb.mug : S.table.counter);
      if (parts.home_bowl) { parts.home_bowl.visible = !!st.bowl; put(parts.home_bowl, tb ? tb.bowl : S.table.counter.map((v, i) => (i === 1 ? v - 0.35 : v))); }
      put(parts.home_kettle, S.kettle.item.map((v, i) => (i === 0 ? v - 0.02 : i === 1 ? v - 0.3 : v)));
    }
    function curtains(q) {
      for (const n of ['home_drape_l', 'home_drape_r', 'home_sheer_l', 'home_sheer_r']) {
        const p = parts[n]; if (!p) continue;
        // (drawn back to a quarter of their width against the window's jambs; the sheers stay a little further across)
        p.scale.x = lerp(n.includes('sheer') ? 0.3 : 0.24, 1, q);
      }
    }
    function lights(dt) {
      const day = o.daylight(), inside = roomNow && INSIDE.has(roomNow.name);
      const ease = (key, want, s = 0.25) => { k[key] += Math.max(-dt / s, Math.min(dt / s, want - k[key])); };
      ease('ceiling', st.lights.ceiling ? 1 : 0, 0.18);
      ease('kitchen', st.lights.ceiling || (busy && /tea|noodles|dishes/.test(busy.kind)) || (inside && roomNow.name === 'genkan' && day < 0.5) ? 1 : 0, 0.3);
      ease('bath', (busy && busy.kind === 'shower') || (roomNow && roomNow.name === 'bath') || (steams[1] && steams[1].want > 0) ? 1 : 0, 0.2);
      ease('curtains', st.curtains, 1.4);
      curtains(smooth(k.curtains));
      // the sky through the window: the day's light, the city's glow after dark (Shibuya's screens and signs, warm and
      // magenta over the crossing), less of either with the curtains drawn
      const glow = (1 - day) * 0.06, cur = 1 - 0.55 * smooth(k.curtains);
      U.uHSky.value.setRGB(lerp(0.9, 1.0, day) * day * 0.95 + glow * 1.25, lerp(0.95, 1.0, day) * day * 0.95 + glow * 0.82, day * 1.0 + glow * 1.05).multiplyScalar(EXPOSE * 1.6 * cur);
      U.uHA.value.set(1, k.ceiling * EXPOSE, 0, k.kitchen * EXPOSE); // (the lamps' channel dark: the lamps are the furniture's, furnish.js lamps)
      U.uHB.value.set(k.bath * EXPOSE, EXPOSE * lerp(1, 0.6, day), 0, 0);
      if (fu) fu.update(dt);
      root.traverse(m => {
        const l = m.isMesh && m.material.userData && m.material.userData.lamp;
        if (!l) return;
        const v = l === 'common' ? 1 : l === 'kitchen' ? Math.max(k.kitchen, k.kettle) : k[l] || 0;
        m.material.emissive.setRGB(...LAMP[l]).multiplyScalar(v * (l === 'lamp' ? 0.7 : l === 'ceiling' ? 1.1 : 1.6)); // (a shade glows as a lit shade does, under the bloom's threshold but for its brightest)
      });
    }

    // ---------------------------------------------------------------- the dip to black, and the lift
    function dip(text, hold, mid, done) {
      if (!dipEl) {
        dipEl = document.createElement('div');
        dipEl.id = 'home-dip';
        dipEl.style.cssText = 'position:fixed;inset:0;background:#05070b;opacity:0;pointer-events:none;transition:opacity .6s ease;z-index:40;display:grid;place-items:center;';
        dipEl.innerHTML = '<p style="margin:0;font:500 clamp(14px,1.6vw,18px)/1.5 var(--ui-font, system-ui);letter-spacing:.16em;color:#d9d3c4;opacity:.86;text-align:center;padding:0 24px"></p>';
        document.body.appendChild(dipEl);
      }
      dipEl.querySelector('p').textContent = text || '';
      dipEl.style.opacity = '1';
      setTimeout(() => { if (mid) mid(); setTimeout(() => { dipEl.style.opacity = '0'; setTimeout(() => { if (done) done(); }, 600); }, hold * 1000); }, 650);
    }
    function standAt(s) {
      Object.assign(player, { mode: 'foot', x: s.at[0], y: s.at[1], z: z6 + s.at[2], h: Math.atan2(s.face[0], s.face[1]), speed: 0, vz: 0, ground: true, auto: null });
      cam.yaw = player.h; cam.pitch = o.FOOT.pitch; cam.snap = true; cam.lastInput = -10;
    }
    // the lift: its doors open on the landing, it is dark between, the other landing's doors open on the floor you came to
    function ride(up) {
      const from = up ? 'home_lift1' : 'home_lift6', to = up ? 'home_lift6' : 'home_lift1';
      lift = { k: { [from]: 0, [to]: 0 }, want: { [from]: 1, [to]: 0 } };
      if (A.liftChime) A.liftChime();
      busy = { kind: 'lift', label: '' };
      setTimeout(() => dip(up ? OEI18n.t('home.lift.up', { n: plan.number }) : OEI18n.t('home.lift.down'), 1.6, () => {
        lift.want[from] = 0; lift.k[from] = 0;
        if (A.lift) { A.lift(0.6, 1); setTimeout(() => A.lift(0), 1500); }
        standAt(plan.spots[up ? 'arrive6' : 'arrive1']);
        lift.k[to] = 1; lift.want[to] = 1;
        setTimeout(() => { if (A.liftChime) A.liftChime(); }, 1400);
      }, () => { busy = null; setTimeout(() => { if (lift) lift.want[to] = 0; }, 2600); }), 900);
    }
    function liftPose(dt) {
      if (!lift || !root) return;
      for (const name of Object.keys(lift.k)) {
        lift.k[name] += Math.max(-dt / 0.9, Math.min(dt / 0.9, lift.want[name] - lift.k[name]));
        const e = smooth(lift.k[name]);
        const l = parts[name + '_l'], r = parts[name + '_r'], ax = name === 'home_lift6' ? plan.lift6_axis : plan.lift1_axis;
        const a = ax || axisOf(name);
        if (l) l.position.set(-a[0] * 0.42 * e, 0, a[1] * 0.42 * e);
        if (r) r.position.set(a[0] * 0.42 * e, 0, -a[1] * 0.42 * e);
      }
    }
    // a landing's doors slide along the wall they are set in: the direction from the left leaf's middle to the right's
    const axes = {};
    function axisOf(name) {
      if (axes[name]) return axes[name];
      const l = parts[name + '_l'], r = parts[name + '_r'];
      if (!l || !r) return [1, 0];
      const a = new THREE.Box3().setFromObject(l).getCenter(new THREE.Vector3()), b = new THREE.Box3().setFromObject(r).getCenter(new THREE.Vector3());
      const dx = b.x - a.x, dy = -(b.z - a.z), L = Math.hypot(dx, dy) || 1;
      return (axes[name] = [dx / L, dy / L]);
    }

    // ---------------------------------------------------------------- what can be done where
    const near = (s, r) => s && Math.hypot(player.x - s.at[0], player.y - s.at[1]) < (r || s.reach || 0.8) && Math.abs(player.z - (z6 + (s.at[2] || 0))) < 0.8;
    function face(s) { player.h = Math.atan2(s.face[0], s.face[1]); }
    function nextHour() { const c = o.clock(); return Math.floor(c.min / 60) + 1; }
    const hh = h => `${String(h % 24).padStart(2, '0')}:00`;
    // the spots as things stand: the plan's, and the furniture's where it is placed (furnish.js spots): the nearest lamp's
    // switch, the bed's or the futon's side, the futon's foot to fold it, the table the mug and the bowl go on
    function spotsNow() {
      const S = Object.assign({}, plan.spots, { table: Object.assign({}, plan.spots.table) });
      if (!fu) return S;
      const L = fu.spots.lamps().sort((a, b) => Math.hypot(player.x - a.at[0], player.y - a.at[1]) - Math.hypot(player.x - b.at[0], player.y - b.at[1]))[0];
      if (L) S.lamp = L; else delete S.lamp;
      const bed = fu.spots.bed();
      delete S.futon; delete S.futon_fold;
      if (bed) { S.futon = bed; if (bed.kind === 'futon' && bed.fold) S.futon_fold = bed.fold; }
      const tb = fu.spots.table();
      if (tb) Object.assign(S.table, tb);
      return S;
    }
    function action() {
      if (!root || player.mode !== 'foot') return null;
      if (busy) return busy.label ? { key: '', walk: true, text: busy.label } : null;
      const S = spotsNow();
      const act = (text, fn) => ({ key: 'E', walk: true, home: true, text, act: fn });
      // (of the spots within reach that have something to offer as things stand, the nearest answers: the kitchen's are
      // a pace apart, and the kettle, asked first, stood in front of the rings, the sink and the bath's door)
      const offers = n => (n === 'mirror' ? !!(window.OEWardrobe && OEWardrobe.available()) : n === 'hob' ? !st.bowl : n === 'sink' ? !!(st.bowl || st.tea) : n === 'futon_fold' ? st.futon === 'laid' : n === 'kettle' ? !(st.tea && st.mug === 'counter' && !S.table.mug) : true);
      const dist = n => Math.hypot(player.x - S[n].at[0], player.y - S[n].at[1]) - (n === 'lamp' ? 0.2 : 0); // (a lamp's cord switch, nearer than what is behind it)
      const n = ['lift_up', 'lift_down', 'switch', 'lamp', 'curtains', 'kettle', 'hob', 'sink', 'shower', 'futon', 'futon_fold', 'mirror']
        .filter(q => near(S[q]) && offers(q)).sort((a, b) => dist(a) - dist(b))[0];
      if (n === 'lift_up') return act(OEI18n.t('home.act.home', { n: plan.number }), () => ride(true));
      if (n === 'lift_down') return act(OEI18n.t('home.act.street'), () => ride(false));
      if (n === 'switch') return act(st.lights.ceiling ? OEI18n.t('home.act.lights_off') : OEI18n.t('home.act.lights_on'), () => { st.lights.ceiling = !st.lights.ceiling; tick(); save(); });
      if (n === 'lamp') return act(S.lamp.lit ? OEI18n.t('home.act.lamp_off') : OEI18n.t('home.act.lamp_on'), () => { fu.spots.toggle(S.lamp.it); st.lights.lamp = fu.spots.any(); tick(); save(); });
      if (n === 'curtains') return act(st.curtains ? OEI18n.t('home.act.curtains_open') : OEI18n.t('home.act.curtains_close'), () => { st.curtains = st.curtains ? 0 : 1; save(); });
      if (n === 'kettle') {
        if (st.tea && st.mug === 'counter') return act(OEI18n.t('home.act.tea_take'), () => { st.mug = 'table'; save(); show(); steams[2].at = S.table.mug.slice(); steams[2].at[2] += 0.1; steams[2].want = 1; setTimeout(() => (steams[2].want = 0), 90000); });
        return act(OEI18n.t('home.act.tea'), () => ritual('tea', S.kettle, 7, () => { st.tea = true; st.mug = 'counter'; st.needs.food = Math.max(0, st.needs.food - 0.15); }));
      }
      if (n === 'hob') return act(OEI18n.t('home.act.noodles'), () => ritual('noodles', S.hob, 9, () => { st.bowl = 'table'; st.needs.food = 0; }, () => (steams[0].want = 1), () => (steams[0].want = 0)));
      if (n === 'sink') return act(OEI18n.t('home.act.dishes'), () => ritual('dishes', S.sink, 4, () => { st.bowl = ''; st.tea = false; st.mug = 'counter'; }));
      if (n === 'shower') return act(OEI18n.t('home.act.shower'), () => shower());
      if (n === 'futon') {
        if (S.futon.kind === 'futon' && st.futon !== 'laid') return act(OEI18n.t('home.act.futon_lay'), () => { st.futon = 'laid'; save(); show(); if (A.thump) A.thump(); });
        return act(OEI18n.t('home.act.sleep', { t: hh(nextHour()) }), () => sleep());
      }
      if (n === 'mirror') return act(OEI18n.t('home.act.mirror'), () => { player.x = S.mirror.at[0]; player.y = S.mirror.at[1]; player.z = z6 + S.mirror.at[2]; player.speed = 0; face(S.mirror); OEWardrobe.open({ from: 'mirror', at: { x: player.x, y: player.y, z: player.z, h: player.h } }); }); // (the wardrobe's own view: web/game/wardrobe.js, another part's)
      if (n === 'futon_fold') return act(OEI18n.t('home.act.futon_fold'), () => { st.futon = 'folded'; save(); show(); });
      return null;
    }
    // a ritual: you turn to it, it takes its time (a few seconds of the page's), what it leaves is kept
    function ritual(kind, s, secs, end, start, stop) {
      face(s);
      busy = { kind, label: OEI18n.t('dyn.home.busy.' + kind), t0: performance.now(), secs };
      if (start) start();
      if (kind === 'tea') { steams[0].at = null; k.kettle = 1; setTimeout(() => { const a = plan.spots.kettle.item; steams[2].at = [a[0] - 0.02, a[1] - 0.3, a[2] + 0.22]; steams[2].want = 1; }, 3500); }
      setTimeout(() => {
        busy = null; k.kettle = 0; if (stop) stop();
        if (kind === 'tea') { steams[2].want = 0; if (A.click) A.click(); } // (the kettle's switch, off as it boils)
        end(); save(); show();
        H.toast(`<b>${OEI18n.t('dyn.home.done.' + kind)}</b>`);
      }, secs * 1000);
    }
    function shower() {
      busy = { kind: 'shower', label: '', t0: performance.now(), secs: 4 };
      dip(OEI18n.t('home.dip.shower'), 2.2, () => { st.needs.wash = 0; save(); steams[1].want = 1; standAt(plan.spots.shower); setTimeout(() => (steams[1].want = 0), 45000); }, () => { busy = null; });
    }
    function sleep() {
      const h = nextHour(), c = o.clock();
      busy = { kind: 'sleep', label: '' };
      dip(OEI18n.t('home.dip.sleep', { t: hh(h) }), 2.4, () => {
        o.setClock(c.y, c.m, c.d, h * 60);
        st.needs.rest = Math.max(0, st.needs.rest - 0.55); st.at = minutes(); save();
        const b = spotsNow().futon; if (b) standAt({ at: b.at, face: b.face });
      }, () => { busy = null; H.toast(`<b>${OEI18n.t('home.done.sleep', { t: hh(h) })}</b>`); });
    }

    // ---------------------------------------------------------------- each frame
    let tickT = 0;
    function tick() { if (root) lights(0.0001); }
    function update(dt) {
      const walk = o.isWalk();
      if (!walk) { if (root) letGo(); return; }
      if (failed || pending) { if (!root) return; }
      else if (!plan) { fetchPlan(); return; }
      else {
        const d = Math.hypot(player.x - plan.origin[0], player.y - plan.origin[1]);
        if (!root && d < plan.load_m) fetchModel();
        else if (root && d > plan.load_m * 1.5 && !(roomNow && INSIDE.has(roomNow.name))) letGo();
      }
      if (!root) return;
      if ((tickT += dt) > 2) { tickT = 0; needsTick(); }
      roomNow = player.mode === 'foot' || player.mode === 'seat' ? nav.roomAt(player.x, player.y, player.z, -0.6, 0.6) : null;
      const name = roomNow ? roomNow.name : null, was = lastRoom;
      if (name !== was) {
        lastRoom = name;
        const inNow = name && INSIDE.has(name), inWas = was && INSIDE.has(was);
        if (inNow && !inWas) { st.visits++; save(); H.toast(`<b>${plan.number}</b><span>${welcome()}</span>`); }
        // (a close lens indoors: the room is 3.4 m deep; out again, over your shoulder as on the street)
        if (cam && player.mode === 'foot') { if ((inNow || name === 'corridor' || name === 'hall') && !(was && (INSIDE.has(was) || was === 'corridor' || was === 'hall'))) cam.distTo = 2.3; else if (!name) cam.distTo = o.FOOT.dist; }
      }
      if (doors) {
        doors.update(dt, [player.mode === 'foot' ? player : null]);
        const fd = doors.doors.find(d => d.id === 'front'); // (the steel door's latch as it comes to, heard from either side)
        if (fd) { if (fd.k > 0.5) fd.was = true; else if (fd.was && fd.k === 0) { fd.was = false; if (A.latch && Math.hypot(player.x - fd.at[0], player.y - fd.at[1]) < 8) A.latch(); } }
      }
      // the water a ritual runs: the shower behind its door, the tap at the sink, the kettle coming to the boil, the pot
      if (A.homeWater) {
        const b = busy, q = b && b.secs ? Math.min(1, (performance.now() - b.t0) / (b.secs * 1000)) : 0;
        const kind = b && { shower: 'shower', dishes: 'tap', tea: 'kettle', noodles: 'pot' }[b.kind];
        if (kind) { A.homeWater(kind, 1, q); waterKind = kind; } else if (waterKind) { A.homeWater(waterKind, 0); waterKind = null; }
      }
      liftPose(dt);
      lights(dt);
      for (const s of steams) s.update(dt);
    }
    // where the planned area's edge (bounds.js) does not hold you: in the building, and the few steps up to its door, which
    // is in the edge (the building's inside is not in the area, and the edge turned the walk away along the facade)
    function free() {
      if (!root) return false;
      if (nav.roomAt(player.x, player.y, player.z, -0.6, 0.6)) return true;
      const o = plan.door_out;
      return Math.hypot(player.x - o[0], player.y - o[1]) < 2.5 && Math.abs(player.z - (z6 - plan.street_to_6f)) < 1;
    }
    // the second offer in the room: to arrange it (furnish.js), I on a keyboard, its own button on a phone
    function alt() {
      if (!fu || fu.on || busy || player.mode !== 'foot' || !(roomNow && roomNow.name === 'room')) return null;
      return { key: 'I', walk: true, home: true, text: OEI18n.t('home.act.arrange'), act: () => fu.open() };
    }
    return { update, action, alt, letGo, free, spot: n => (root ? spotsNow()[n] : null), get furnish() { return fu; }, get loaded() { return !!root; }, get room() { return roomNow && roomNow.name; }, inside: () => !!(roomNow && INSIDE.has(roomNow.name)), get state() { return st; }, get plan() { return plan; }, get z6() { return z6; }, get busy() { return busy; }, k, parts };
  }
  return { create };
})();
