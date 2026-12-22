// The street's regulars who talk (docs/LOCALS.md). The crowd is a flow and the walk's people each have a story to
// give; between the two a city has the people you come to know by sight: the one who plays by the station every
// evening, the clerk on her break by the vending machines, the old man with the pigeons, the girl at the corner who is
// always waiting. Four of them here, each a person and not a quest:
//
//  - A routine by the clock and the sky (rows, as regulars.js writes them): where they are at any minute is a function
//    of the clock, the rain and nothing else; out of reach they cost a few subtractions four times a second and nothing
//    drawn. Within IN metres of where the clock puts them, and where the camera is not looking, they are made (the
//    story's own figure, game.js storyFigure, its character as the data names it); beyond OUT, or gone indoors once
//    nobody sees them, they are taken away again.
//  - A temperament and a few things they care about, written as topics: what they will tell you, in order, each opened
//    by how they feel about you (warmth, never shown) and closed when they have told it. An answer you choose (the
//    story's own box and its choices, hud.js dlg) moves the warmth a step, and is remembered by what it was.
//  - Memory: within the night (talked to already, honked at, photographed, too close, seen in a car that was not yours)
//    and across visits in this browser (localStorage KEEP): the second time a different greeting, and what you said or
//    did last time comes back in it. One line for the most specific memory that has one (the salience rule of
//    docs/LOCALS.md: the line whose conditions are the most and all true is said).
//  - What happens round them: the rain (an umbrella up, or the walk to a dry place; one word about it), the hour (the
//    last train, the end of a break, the last song), a horn (pigeons up, a word), a photograph with them in it, a car
//    they saw you take (the koban's "noticed", koban.js, is the street's; this is theirs), and you standing too close.
//    Each reaction is a bark over their head (the walk's call-out, its class), said at most once a night, and kept.
//
// Nothing of this is shown as a number. The player learns how a person feels about them from what that person says.
//
//   create({ THREE, world, W, stage, clock: () => minutes, day: () => a number of the date, rain: () => bool,
//            here: () => { x, y, z, mode, taken }, figure(a, at) -> a storyFigure, see(x, y, z, o) -> marks.see,
//            sees(x, y, z) -> in the frustum, seen(x, y, z) -> no solid between the eye and it,
//            say(who, f, lines, done), ask(who, f, lines, choices, done(choice)), busy() -> a talk or a film is up })
//     -> { tick(dt, hide), near(me) -> { text, act } | null, honk(x, y), photo({ sees }), begin(), end(), clear(),
//          state(), people, at(id) }
'use strict';
window.OELocals = (function () {
  // what is remembered of you as the last thing you did: each regular has a word for each of them tonight (seen.<k>) and
  // on the next visit (back.did_<k>); tools/locals_unit.js holds that every one has both
  const DIDS = ['photo', 'honk', 'close', 'took', 'kind'];
  const KEEP = 'bh-locals';
  const IN = 70, OUT = 95, SEEN_IN = 40; // (m: made within IN of where the clock puts them, never in sight nearer than SEEN_IN; taken away beyond OUT)
  const MARK_M = 10, NAME_M = 8, TALK_M = 3.2; // (as the walk's word in passing: walktalk.js CHAT_M, NAME_M; and the prompt at arm's length)
  const CLOSE_M = 0.85, CLOSE_S = 1.6; // (stood closer than this for this long: too close)
  const BARK_M = 26; // (a reaction is said only to someone near enough to hear it)
  const hm = s => { const m = /^(\d+):(\d+)$/.exec(s); return m ? (+m[1]) * 60 + (+m[2]) : 0; };
  const TURN = 240, night = m => (m < TURN ? m + 1440 : m); // (the evening runs past midnight, as regulars.js)
  const T = (k, v) => OEI18n.t(`dyn.locals.${k}`, v);
  const has = k => { const v = OEI18n.t(`dyn.locals.${k}`); return v !== `dyn.locals.${k}`; };

  // ---- the cast. Places are the map's (x east, y north, metres). rows: { t, at, face, off, if: 'rain' | 'dry', say: a
  // bark when the row begins with you near }; every/until: the rows are one turn, walked again every that many minutes.
  // topics: in order; need: the warmth they open at; choices: { k, warm, then: reply lines (keys) }.
  // look: the rig's (clip: what they do with their hands while they wait). age 70 and over: the story's old (bent a little).
  // voice: audio.js voice (a pitch, a breath).
  const CAST = [
    {
      id: 'haru', name: 'Haru 晴', age: 26, character: 'R_Male_Adult_06_m024_brown', look: { clip: 'Drink' }, voice: { pitch: 185 }, color: '#9fd3c7',
      temper: 'warm, self-mocking, hopeful', cares: ['his one unfinished song about the crossing', 'the few who stop to listen', 'his grandmother in Aomori, who has never heard him play'],
      kit: 'busk', // (his pitch: an amp, a mic on its stand and the guitar's case open for coins: props)
      rows: [
        { t: '16:45', at: [392.0, -1034.0], face: [376.0, -1036.0], if: 'dry' },
        { t: '23:40', at: [392.0, -1034.0], face: [376.0, -1036.0], if: 'dry', say: 'hour' },
        { t: '23:55', off: true, if: 'dry' },
        { t: '16:45', at: [415.0, -1036.0], face: [395.0, -1036.0], if: 'rain' }, // (under the station's eaves, the amp off)
        { t: '23:40', at: [415.0, -1036.0], face: [395.0, -1036.0], if: 'rain', say: 'hour' },
        { t: '23:55', off: true, if: 'rain' },
      ],
      topics: [
        { id: 'play', need: -1, choices: [{ k: 'own', warm: 1 }, { k: 'covers', warm: 0 }, { k: 'money', warm: 0 }] },
        { id: 'line', need: 1, choices: [{ k: 'everyone', warm: 1 }, { k: 'nobody', warm: 1 }, { k: 'traffic', warm: -1 }] },
        { id: 'home', need: 2, choices: [{ k: 'come_back', warm: 1 }, { k: 'luck', warm: 0 }] },
      ],
      back: ['own', 'covers', 'everyone', 'nobody', 'traffic', 'money'],
      photo: 1, honk: 0, close: 0, took: -1,
    },
    {
      id: 'rie', name: 'Rie 理恵', age: 34, character: 'R_Female_Adult_08_f016', look: { clip: 'Drink', drink: 'can' }, voice: { pitch: 215 }, color: '#f2c38a',
      temper: 'dry, tired, sharp, kind underneath', cares: ['her nine-year-old son asleep at her mother\'s', 'the regulars she knows by what they buy', 'her ten minutes of break'],
      every: 60, until: '01:15',
      rows: [ // (a night shift's breaks: out by the machines at twenty to, back to the fridges at ten past)
        { t: '16:39', at: [365.6, -967.8], off: true },
        { t: '16:40', at: [363.6, -971.6], face: [361.0, -990.0], if: 'dry' },
        { t: '16:40', at: [358.6, -971.8], face: [361.0, -990.0], if: 'rain' }, // (under the shop's awning)
        { t: '17:09', at: [365.6, -967.8], say: 'hour' },
        { t: '17:10', at: [365.6, -967.8], off: true },
      ],
      topics: [
        { id: 'break', need: -1, choices: [{ k: 'quick', warm: 1 }, { k: 'long', warm: 0 }, { k: 'served', warm: -1 }] },
        { id: 'guess', need: 1, choices: [{ k: 'close', warm: 1 }, { k: 'coffee', warm: 0 }, { k: 'asked', warm: 1 }] },
        { id: 'son', need: 2, choices: [{ k: 'castle', warm: 1 }, { k: 'nights', warm: 0 }] },
      ],
      back: ['quick', 'served', 'asked', 'castle'],
      photo: -1, honk: -1, close: -1, took: -1,
    },
    {
      id: 'kuze', name: 'Mr Kuze 久世さん', age: 79, character: 'R_Male_Adult_13_m017_grey', look: {}, voice: { pitch: 150, breath: 1 }, color: '#c9b79c',
      temper: 'gentle, formal, wry, a little lonely', cares: ['the pigeons, one with a bad foot he calls Ippon', 'his late wife, whom he met at Hachiko in 1969', 'the old Toyoko station, gone now'],
      kit: 'birds', // (pigeons at his feet while it is dry: props)
      rows: [
        { t: '15:30', at: [366.0, -1058.0], face: [374.8, -1046.5], if: 'dry' },
        { t: '21:40', at: [366.0, -1058.0], face: [374.8, -1046.5], if: 'dry', say: 'hour' },
        { t: '21:50', off: true, if: 'dry' },
        { t: '15:30', at: [406.0, -1036.0], face: [390.0, -1040.0], if: 'rain' },
        { t: '21:40', at: [406.0, -1036.0], face: [390.0, -1040.0], if: 'rain', say: 'hour' },
        { t: '21:50', off: true, if: 'rain' },
      ],
      topics: [
        { id: 'birds', need: -1, choices: [{ k: 'names', warm: 1 }, { k: 'rules', warm: -1 }, { k: 'help', warm: 1 }] },
        { id: 'wife', need: 1, choices: [{ k: 'worth', warm: 1 }, { k: 'forty', warm: 0 }, { k: 'still', warm: 1 }] },
        { id: 'station', need: 2, choices: [{ k: 'crossing', warm: 1 }, { k: 'change', warm: 0 }] },
      ],
      back: ['help', 'rules', 'names', 'still'],
      photo: 0, honk: -1, close: 0, took: -1,
    },
    {
      id: 'saki', name: 'Saki 咲', age: 19, character: 'R_Female_Adult_15_f013', look: { clip: 'Phone' }, voice: { pitch: 255 }, color: '#f5a3b8',
      rows: [
        { t: '16:30', at: [334.0, -1008.0], face: [360.0, -1000.0], if: 'dry' },
        { t: '16:30', at: [348.5, -981.5], face: [358.0, -995.0], if: 'rain' }, // (under the eaves across the corner)
        { t: '00:05', at: [334.0, -1008.0], face: [360.0, -1000.0], if: 'dry', say: 'hour' },
        { t: '00:05', at: [348.5, -981.5], face: [358.0, -995.0], if: 'rain', say: 'hour' },
        { t: '00:12', off: true },
      ],
      topics: [
        { id: 'wait', need: -1, choices: [{ k: 'company', warm: 1 }, { k: 'not_coming', warm: -1 }, { k: 'call', warm: 0 }] },
        { id: 'friday', need: 1, choices: [{ k: 'last', warm: 1 }, { k: 'good', warm: 0 }] },
        { id: 'osaka', need: 2, choices: [{ k: 'different', warm: 1 }, { k: 'keep', warm: 1 }, { k: 'message', warm: 1 }] },
      ],
      back: ['message', 'not_coming', 'different', 'keep', 'company'],
      photo: -1, honk: -1, close: -1, took: 0,
      umbrella: true,
      temper: 'bright on top, stubborn underneath, a little defensive', cares: ['her school friend, who moved to Osaka in September', 'Fridays at this corner', 'not being the one who stops coming'],
    },
  ];
  CAST[1].umbrella = true;

  function create(ctx) {
    const THREE = ctx.THREE;
    // ---- what this browser keeps: { visit, who: { id: { met, warm, heard: { topic: answer }, last, lastVisit, did: [] } } }
    let keep = {};
    try { keep = JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { keep = {}; }
    if (!keep.who) keep.who = {};
    keep.visit = keep.visit || 0;
    const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(keep)); } catch (e) { /* storage blocked */ } };
    const mem = r => keep.who[r.id] || (keep.who[r.id] = { met: 0, warm: 0, heard: {}, last: null, lastVisit: 0 });
    let visit = keep.visit, on = false;

    const people = CAST.map(c => ({ c, id: c.id, rows: c.rows.map(q => ({ t: night(hm(q.t)), at: q.at || null, face: q.face || null, off: !!q.off, if: q.if || null, say: q.say || null })), every: c.every || 0, until: c.until ? night(hm(c.until)) : 0,
      f: null, plan: null, row: -1, wet: null, near: 0, barkT: 0, tonight: { talked: 0, did: {} }, kit: null, gone: null }));
    const byId = id => people.find(r => r.id === id);

    // where they are at `min` under that sky: null when indoors, else { x, y, face, row }
    function plan(r, min, wet) {
      let t = night(min);
      const rows = r.rows.filter(q => !q.if || (q.if === 'rain') === wet);
      if (r.every && rows.length) { if (t >= r.until) return null; if (t >= rows[0].t) t = rows[0].t + (t - rows[0].t) % r.every; }
      let k = -1;
      for (let i = 0; i < rows.length; i++) if (rows[i].t <= t) k = i;
      if (k < 0) return null;
      const a = rows[k];
      if (a.off) return { off: true, at: a.at, row: rows.indexOf(a), say: a.say };
      let door = null; for (let i = k - 1; i >= 0 && !door; i--) if (rows[i].off && rows[i].at) door = rows[i].at;
      return { x: a.at[0], y: a.at[1], face: a.face, row: rows.indexOf(a), say: a.say, at: a.at, door };
    }

    // ---- the night's state (this page): a talk under way, the barks
    let busy = false, clockS = 0, acc = 0, closeT = 0;
    const layer = document.createElement('div');
    layer.className = 'g-walk-marks g-locals'; layer.setAttribute('aria-hidden', 'true');
    ctx.stage.appendChild(layer);
    const els = new Map();
    function el(r) {
      let e = els.get(r.id);
      if (!e) {
        const m = document.createElement('div'); m.className = 'g-walk-mark'; m.dataset.k = 'chat'; m.dataset.id = `local:${r.id}`; m.innerHTML = '<i><b></b><b></b><b></b></i><span></span>'; layer.appendChild(m);
        const b = document.createElement('div'); b.className = 'g-walk-bark'; b.style.opacity = '0'; layer.appendChild(b);
        e = { m, b, bt: 0, mo: '', bo: '', n: '' }; els.set(r.id, e);
      }
      return e;
    }
    const show = (node, key, v) => { if (node[key] !== v) { node[key] = v; } };
    const nameOf = r => (OEI18n.lang === 'en' ? String(r.c.name).replace(/\s*[　-鿿＀-￯].*$/, '').trim() : OEI18n.name(r.c.name));
    const who = r => ({ name: r.c.name, role: T(`${r.id}.role`), alive: true, color: r.c.color, voice: Object.assign({}, r.c.voice) });

    // a bark: a few words over their head for a few seconds, the walk's call-out; once a night for each kind
    function bark(r, kind, line, secs = 3.8) {
      if (!r.f || !line) return false;
      const e = el(r);
      e.b.textContent = line; e.bt = secs; e.bo = '';
      r.tonight.did[kind] = (r.tonight.did[kind] || 0) + 1;
      return true;
    }
    // something that happened, remembered: tonight, and as the last thing done for the next visit; and the warmth it moves
    function did(r, kind, warm) {
      const m = mem(r);
      if (!r.tonight.did[`m:${kind}`]) { r.tonight.did[`m:${kind}`] = 1; m.warm = clampW(m.warm + (warm || 0)); }
      if (DID.has(kind)) { m.lastDid = kind; m.lastDidVisit = visit; m.lastVisit = visit; } // (seen doing it: met, for the next visit's greeting, whether or not you talked)
      save();
    }
    const DID = new Set(DIDS); // (what is remembered as the last thing you did: not the rain or the hour, which were nobody's doing)
    const clampW = w => Math.max(-3, Math.min(3, w));
    function react(r, kind, warm) {
      const me = ctx.here();
      if (!r.f || Math.hypot(me.x - r.f.x, me.y - r.f.y) > BARK_M) return false;
      if (r.tonight.did[kind]) { did(r, kind, 0); return false; } // (said once a night; still remembered)
      const k = kind === 'photo' && mem(r).warm >= 2 && has(`${r.id}.bark.photo_warm`) ? 'photo_warm' : kind;
      bark(r, kind, T(`${r.id}.bark.${k}`));
      did(r, kind, k === 'photo_warm' ? 0 : warm);
      if (r.f && kind !== 'hour') { r.lookUntil = clockS + 3.5; }
      return true;
    }

    // ---- the props: Haru's pitch (amp, mic stand, the case open) and Mr Kuze's pigeons
    function busk() {
      const g = new THREE.Group(), M = (c, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
      const amp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.22), [M('#17181b', 0.7), M('#17181b', 0.7), M('#232428', 0.5), M('#17181b', 0.7), M('#0c0d0f', 0.95), M('#17181b', 0.7)]);
      amp.position.set(0.55, 0.15, 0.1); g.add(amp);
      const grille = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), M('#08090a', 0.95)); grille.position.set(0.55, 0.15, 0.211); g.add(grille);
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 10), M('#c9c9c9', 0.3, 0.8)); knob.position.set(0.48, 0.3, 0.06); g.add(knob);
      // the stand: a tripod, a pole, the mic at a singer's mouth
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1.42, 8), M('#1b1c1f', 0.35, 0.7)); pole.position.set(0, 0.71, 0.55); g.add(pole);
      for (let i = 0; i < 3; i++) { const a = i * 2.094, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 6), M('#1b1c1f', 0.35, 0.7)); leg.position.set(Math.sin(a) * 0.13, 0.08, 0.55 + Math.cos(a) * 0.13); leg.rotation.set(Math.cos(a) * 1.1, 0, -Math.sin(a) * 1.1); g.add(leg); }
      const mic = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.014, 0.17, 12), M('#151517', 0.4, 0.5)); mic.position.set(0, 1.47, 0.49); mic.rotation.x = 1.15; g.add(mic);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 10), M('#5d6066', 0.45, 0.9)); head.position.set(0, 1.505, 0.415); g.add(head);
      // the case: a guitar's outline, open on the ground, its lining a worn red and a few coins in it
      const sh = new THREE.Shape();
      sh.absarc(0, -0.27, 0.2, Math.PI * 0.62, Math.PI * 2.38, false); sh.absarc(0, 0.09, 0.15, -Math.PI * 0.35, Math.PI * 1.35, false);
      sh.lineTo(-0.06, 0.3); sh.lineTo(-0.07, 0.66); sh.lineTo(0.07, 0.66); sh.lineTo(0.06, 0.3); sh.closePath();
      const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 18 }), M('#141414', 0.55));
      shell.rotation.x = -Math.PI / 2; shell.position.set(-0.55, 0.01, 0.5); g.add(shell);
      const lining = new THREE.Mesh(new THREE.ShapeGeometry(sh, 18), M('#5a1820', 0.95)); lining.scale.set(0.9, 0.93, 1); lining.rotation.x = -Math.PI / 2; lining.position.set(-0.55, 0.084, 0.49); g.add(lining);
      const coinM = M('#b8a26a', 0.35, 0.9);
      for (const [x, z] of [[-0.6, 0.62], [-0.5, 0.71], [-0.57, 0.8], [-0.47, 0.58]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.002, 12), coinM); c.position.set(x, 0.087, z); g.add(c); }
      g.userData.parts = { amp, grille, pole, mic, head, shell, lining };
      return g;
    }
    let birdKit = null, birdKitP = null;
    const loadBirds = () => birdKitP || (birdKitP = new Promise(res => {
      if (!THREE.GLTFLoader) return res(null);
      new THREE.GLTFLoader().load('assets/stop/stop.glb', gl => {
        gl.scene.updateMatrixWorld(true); const k = {};
        gl.scene.traverse(o => { if (o.isMesh && /^pigeon/.test(o.name)) { const at = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); k[o.name] = { geo: o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-at.x, -at.y, -at.z), at }; } });
        birdKit = k.pigeon ? k : null; res(birdKit);
      }, undefined, () => res(null));
    }));
    // pigeons on the ground round a point: each pecks, steps, turns; up and away on a horn or a runner, back a minute later
    function birds(n) {
      const PART = ['pigeon', 'pigeon_arm_l', 'pigeon_hand_l', 'pigeon_arm_r', 'pigeon_hand_r'];
      const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      const ms = PART.map(p => { const m = new THREE.InstancedMesh(birdKit[p].geo, mat, n); m.frustumCulled = false; g.add(m); return m; });
      const it = [];
      for (let i = 0; i < n; i++) it.push({ x: (Math.random() - 0.5) * 2.4, y: 0.6 + Math.random() * 1.8, h: Math.random() * 6.28, ph: Math.random() * 6.28, step: 0, up: 0, vz: 0, vx: 0, vy: 0 });
      g.userData = { it, ms, fly: 0, back: 0 };
      return g;
    }
    const BM = new THREE.Matrix4(), BJ = new THREE.Matrix4(), BQ = new THREE.Quaternion(), BS = new THREE.Vector3(), BP = new THREE.Vector3(), BE = new THREE.Euler();
    function birdsStep(g, dt, base, h, z0) {
      const { it, ms } = g.userData, [body, aL, hL, aR, hR] = ms, cs = Math.cos(h), sn = Math.sin(h);
      if (g.userData.fly > 0) g.userData.fly -= dt;
      for (const b of it) {
        if (b.up > 0) { // (up and away: a beat of the wings, out over the square, then back to the ground when it is quiet)
          b.up -= dt; b.ph += 15 * dt; b.vz = Math.max(0, b.vz - 2.5 * dt); b.x += b.vx * dt; b.y += b.vy * dt; b.z = (b.z || 0) + b.vz * dt;
          if (b.up <= 0) { b.x = (Math.random() - 0.5) * 2.4; b.y = 0.6 + Math.random() * 1.8; b.z = 0; }
        } else {
          b.ph += dt * (2 + Math.random()); b.step -= dt;
          if (b.step <= 0) { b.step = 0.6 + Math.random() * 2.2; b.h += (Math.random() - 0.5) * 1.6; const d = 0.05 + Math.random() * 0.12; b.x = Math.max(-1.6, Math.min(1.6, b.x + Math.sin(b.h) * d)); b.y = Math.max(0.3, Math.min(2.8, b.y + Math.cos(b.h) * d)); }
        }
        const fly = b.up > 0, peck = fly ? 0 : Math.max(0, Math.sin(b.ph * 2.2)) * 0.55;
        const wx = base[0] + b.x * cs + b.y * sn, wy = base[1] - b.x * sn + b.y * cs;
        BP.copy(ctx.W(wx, wy, z0 + (b.z || 0)));
        BQ.setFromEuler(BE.set(peck, Math.PI - (h + b.h) + Math.PI, 0, 'YXZ'));
        BM.compose(BP, BQ, BS.setScalar(1.15)); body.setMatrixAt(it.indexOf(b), BM);
        for (const [arm, hand, sgn] of [[aL, hL, 1], [aR, hR, -1]]) {
          const sh = birdKit[sgn > 0 ? 'pigeon_arm_l' : 'pigeon_arm_r'].at, wr = birdKit[sgn > 0 ? 'pigeon_hand_l' : 'pigeon_hand_r'].at;
          const a = fly ? 0.25 + Math.sin(b.ph) : -0.2, fold = fly ? 0 : 1; // (folded on the ground: each wing laid back along the body)
          const M2 = BM.clone().multiply(BJ.makeTranslation(sh.x, sh.y, sh.z)).multiply(BJ.makeRotationY(-sgn * 1.45 * fold)).multiply(BJ.makeRotationZ(sgn * a));
          arm.setMatrixAt(it.indexOf(b), M2);
          const M3 = M2.clone().multiply(BJ.makeTranslation(wr.x - sh.x, wr.y - sh.y, wr.z - sh.z)).multiply(BJ.makeRotationY(-sgn * 0.25 * fold)).multiply(BJ.makeRotationZ(sgn * (fly ? 0.55 * Math.sin(b.ph - 1) - 0.1 : 0)));
          hand.setMatrixAt(it.indexOf(b), M3);
        }
      }
      for (const m of ms) m.instanceMatrix.needsUpdate = true;
    }
    function scatter(r) {
      const g = r.kit && r.kit.birds;
      if (!g) return false;
      for (const b of g.userData.it) { const a = Math.random() * 6.28; b.up = 2.5 + Math.random() * 1.5; b.vz = 2.4 + Math.random() * 1.2; b.vx = Math.sin(a) * 3; b.vy = Math.cos(a) * 3; }
      return true;
    }
    // one of each kit, kept hidden in the world and compiled while the title is up (fn: game.js warmFor), as the Stop's air
    // is (stopfx.js warm): the pigeons' program (a Lambert, vertex colours, both sides, instanced) is theirs alone, and made
    // as the one who feeds them came out, after Play, it was linked in that frame: 2.7 s on a runner, 43 s after Play (the
    // check's frame_gl, December 2026). Their programs stay with the spare, and a kit made later finds them made
    let spare = null;
    function warm(fn) {
      if (spare) return Promise.resolve(null);
      spare = new THREE.Group(); spare.name = 'locals-spare'; spare.visible = false;
      if (CAST.some(c => c.kit === 'busk')) spare.add(busk());
      return (CAST.some(c => c.kit === 'birds') ? loadBirds() : Promise.resolve(null)).then(k => { if (k) spare.add(birds(1)); ctx.world.add(spare); return fn(spare); });
    }
    function kitMake(r) {
      if (r.kit || !r.f) return;
      r.kit = {};
      if (r.c.kit === 'busk') { const g = busk(); ctx.world.add(g); r.kit.g = g; r.kit.posts = []; }
      if (r.c.kit === 'birds') loadBirds().then(k => { if (!k || !r.kit || r.kit.birds || !r.f) return; const g = birds(ctx.lean ? 4 : 7); ctx.world.add(g); r.kit.birds = g; });
    }
    function kitDrop(r) {
      if (!r.kit) return;
      if (r.kit.posts && ctx.unpost) for (const q of r.kit.posts) ctx.unpost(q);
      for (const g of [r.kit.g, r.kit.birds]) if (g) { ctx.world.remove(g); g.traverse(o => { if (o.geometry && !o.isInstancedMesh) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material) [].concat(o.material).forEach(m => m.dispose()); }); }
      r.kit = null;
    }
    function kitTick(r, dt, wet) {
      if (!r.kit || !r.f) return;
      const g = r.kit.g;
      if (g) { // (the pitch where he stands to play; in the rain only the case, closed, at his feet under the eaves)
        const P = g.userData.parts, standing = !r.f.to;
        g.visible = standing;
        for (const k of ['amp', 'grille', 'pole', 'mic', 'head', 'lining']) P[k].visible = !wet;
        if (standing && r.plan && r.plan.at && !(Math.abs(r.kitAt0 - r.plan.at[0]) <= 0.1 && Math.abs(r.kitAt1 - r.plan.at[1]) <= 0.1)) { // (written so that the first, NaN, places them: a NaN compares false either way)
          const h = r.plan.face ? Math.atan2(r.plan.face[0] - r.f.x, r.plan.face[1] - r.f.y) : 0, X = r.f.x, Y = r.f.y, Z = r.f.z;
          g.position.copy(ctx.W(X, Y, Z)); g.rotation.y = Math.PI - h; r.kitAt0 = r.plan.at[0]; r.kitAt1 = r.plan.at[1]; // (his front the props' +z, as a person's rig is turned)
          // (and solid: the amp and the case a place of their own, as a person's, so that nobody walks through them; under the
          // eaves in the rain only the case)
          const at = (lx, lz) => [X - lx * Math.cos(h) + lz * Math.sin(h), Y + lx * Math.sin(h) + lz * Math.cos(h)];
          if (ctx.unpost) for (const q of r.kit.posts.splice(0)) ctx.unpost(q);
          if (ctx.post) for (const [lx, lz, rad, dry] of [[0.55, 0.1, 0.24, 1], [-0.55, 0.42, 0.26, 0], [0, 0.55, 0.12, 1]]) if (!(wet && dry)) { const [px, py] = at(lx, lz); r.kit.posts.push(ctx.post(px, py, Z, rad)); }
        }
      }
      const bg = r.kit.birds;
      if (bg) { bg.visible = !wet; if (!wet) { const h = r.plan && r.plan.face ? Math.atan2(r.plan.face[0] - r.f.x, r.plan.face[1] - r.f.y) : 0; birdsStep(bg, dt, [r.f.x, r.f.y], h, r.f.z); } }
    }

    // ---- made and taken away
    function make(r, pl, from = null) {
      const a = { character: r.c.character, name: r.c.name, alive: true, age: r.c.age, look: Object.assign({}, r.c.look) };
      const f = ctx.figure(a, from || [pl.x, pl.y]);
      if (!f) return;
      r.f = f; r.kitAt0 = NaN; r.goal = pl.at; r.way = null;
      if (from) go(r, pl.at); else if (pl.face) f.face(pl.face[0], pl.face[1]);
      r.umb = false;
    }
    // walked to a place by the walk's ways (route.js), a leg at a time: straight, the eaves' pillar stood in the way
    function go(r, to) {
      const f = r.f, pts = ctx.route ? ctx.route(f.x, f.y, f.z, to[0], to[1]) : null;
      r.way = pts && pts.length > 1 ? pts.slice(1).map(q => [q[0], q[1]]) : [[to[0], to[1]]];
      const l = r.way[r.way.length - 1]; if (Math.hypot(l[0] - to[0], l[1] - to[1]) > 0.3) r.way.push([to[0], to[1]]);
      const q = r.way.shift(); f.walkTo(q[0], q[1], 1.05);
    }
    function drop(r) {
      kitDrop(r);
      if (r.f) { r.f.remove(); r.f = null; }
      const e = els.get(r.id); if (e) { e.m.style.opacity = '0'; e.b.style.opacity = '0'; e.mo = e.bo = '0'; e.bt = 0; }
    }

    // ---- each frame
    function tick(dt, hide) {
      if (!on) return;
      clockS += dt;
      const me = ctx.here(), min = ctx.clock(), wet = !!ctx.rain();
      // the routines, four times a second: where each should be, who to make and who to take away
      if ((acc += dt) >= 0.25) {
        acc = 0;
        for (const r of people) {
          const pl = plan(r, min, wet), at = pl && !pl.off ? [pl.x, pl.y] : null;
          const d = at ? Math.hypot(at[0] - me.x, at[1] - me.y) : Infinity;
          // (a row begun with you near: what the hour means to them, said once)
          if (r.f && pl && pl.row !== r.row && r.row >= 0 && pl.say === 'hour') react(r, 'hour', 0);
          r.row = pl ? pl.row : -1;
          // (the rain begun with them out: one word, and the umbrella up or the walk to somewhere dry)
          if (r.f && r.wet === false && wet) react(r, 'rain', 0);
          r.wet = wet;
          r.plan = pl;
          if (!r.f) {
            // (made only once their own character has come: asked for at the head of the queue meanwhile. Made before, the
            // story's figure stands someone else in for them, and the stand-in was the player's own body, a twin of you)
            if (at && d < IN && ctx.ready && !ctx.ready(r.c.character)) { if (ctx.load) ctx.load(r.c.character); continue; }
            if (at && d < IN && (d > SEEN_IN || !ctx.sees(at[0], at[1], (me.z || 0) + 1))) make(r, pl);
            // (and in sight, near: out of the door they went in by, as Rie comes out for her break with you by the machines)
            else if (at && d < IN && pl.door) make(r, pl, pl.door);
            continue;
          }
          const fd = Math.hypot(r.f.x - me.x, r.f.y - me.y);
          if (fd > OUT && !r.talking) { drop(r); continue; }
          if (!at) { // (gone in, or home: walked to where the row says, and taken away once nobody sees them)
            if (pl && pl.at && r.goal !== pl.at && !r.talking) { r.goal = pl.at; go(r, pl.at); }
            if (!r.talking && (!ctx.sees(r.f.x, r.f.y, r.f.z + 1) || (pl && pl.at && !r.f.to && Math.hypot(r.f.x - pl.at[0], r.f.y - pl.at[1]) < 0.7 && fd > 6))) drop(r);
            continue;
          }
          // (walked to a row's place when the row's place changes: once; where they were put near it, a step off for someone in the way, they stay)
          if (!r.talking && r.goal !== pl.at) { r.goal = pl.at; if (Math.hypot(r.f.x - at[0], r.f.y - at[1]) > 1.0) go(r, at); }
        }
      }
      // each frame: the figures, their props, the reactions, the marks and the barks
      for (const r of people) {
        if (!r.f) continue;
        const f = r.f;
        if (!f.to && !r.talking && r.plan && r.plan.face && !(r.lookUntil > clockS) && !r.faced) { f.face(r.plan.face[0], r.plan.face[1]); r.faced = true; }
        if (f.to) r.faced = false;
        if (!f.to && r.way && r.way.length && !r.talking) { const q = r.way.shift(); f.walkTo(q[0], q[1], 1.05); } // (the next leg)
        if (r.talking) r.way = null;
        if (r.lookUntil > clockS && !f.to) { f.face(me.x, me.y); r.faced = false; }
        // (the umbrella: up in the rain for those who carry one, down again when it stops)
        const umb = wet && !!r.c.umbrella;
        if (umb !== r.umb && f.rig && f.rig.setLook) { r.umb = umb; f.rig.setLook({ acc: umb ? ['umbrella_open'] : null, clip: umb ? null : r.c.look.clip || null }); }
        f.animate(dt);
        if (!r.kit && Math.hypot(f.x - me.x, f.y - me.y) < 60) kitMake(r);
        kitTick(r, dt, wet);
        // (too close: stood within a hand's breadth of them a while, on foot and not talking)
        const d = Math.hypot(f.x - me.x, f.y - me.y);
        if (me.mode === 'foot' && !busy && d < CLOSE_M && Math.abs((me.z || 0) - f.z) < 1.5) { r.near += dt; if (r.near > CLOSE_S) { r.near = -30; react(r, 'close', r.c.close); } } else if (r.near > 0) r.near = 0; else if (r.near < 0) r.near = Math.min(0, r.near + dt);
        // (the generated path, when open: asked as you come near someone with nothing left to tell, so that it is there by
        // the time you talk; at most once a minute each)
        if (ctx.voice && ctx.voice.on && d < 8 && !busy && !r.asking && !(r.gen && clockS - r.gen.at < 60) && !nextTopic(r) && mem(r).warm > -2) {
          r.asking = true; const lang = OEI18n.lang;
          ctx.voice.ask({ c: r.c, mem: mem(r), moment: ctx.moment ? ctx.moment() : { time: '', sky: wet ? 'rain' : 'clear', place: 'the Shibuya Scramble' }, lang })
            .then(g => { r.asking = false; r.gen = { text: g.text, why: g.why, at: clockS, lang }; }, () => { r.asking = false; });
        }
        // (a car you took, driven past them: they saw)
        if (me.mode === 'car' && me.taken && d < 22) react(r, 'took', r.c.took);
      }
      draw(hide, dt, me);
    }

    function draw(hide, dt, me) {
      for (const r of people) {
        const e = els.get(r.id) || (r.f ? el(r) : null);
        if (!e) continue;
        const f = r.f;
        // the bark
        if (e.bt > 0) {
          e.bt -= dt;
          const p = f && !hide ? ctx.see(f.x, f.y, f.z + 2.3, { pad: 40, self: f, key: `lbark:${r.id}` }) : null;
          const o = !p || p.why || e.bt <= 0 ? '0' : e.bt < 0.6 ? (e.bt / 0.6).toFixed(2) : '1';
          if (e.bo !== o) { e.bo = o; e.b.style.opacity = o; }
          if (p && !p.why) { const x = window.OEEdges ? OEEdges.clampX(ctx.stage, p.x, e.b.offsetWidth / 2, p.y - e.b.offsetHeight, p.y) : p.x; e.b.style.transform = `translate3d(${x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`; } // (on the screen, clear of the keys at its edge: edges.js)
        } else if (e.bo !== '0') { e.bo = '0'; e.b.style.opacity = '0'; }
        // the mark: pale, a word in passing, from MARK_M; the name from NAME_M
        let o = '0';
        r.markWhy = !f ? 'not made' : hide ? 'hidden' : busy || r.talking ? 'talk' : me.mode !== 'foot' ? me.mode : e.bt > 0 ? 'bark' : 'far';
        if (f && !hide && !busy && !r.talking && me.mode === 'foot' && e.bt <= 0) {
          const d = Math.hypot(f.x - me.x, f.y - me.y);
          if (d < MARK_M && Math.abs((me.z || 0) - f.z) < 4 && willTalk(r)) {
            const p = ctx.see(f.x, f.y, f.z + 2.05, { pad: 16, self: f, key: `lmark:${r.id}` });
            r.markWhy = p ? p.why || '' : 'behind the eye';
            if (p && !p.why) {
              const nm = d < NAME_M ? `${nameOf(r)} · ${T(`${r.id}.role`)}` : '';
              if (e.n !== nm) { e.n = nm; e.m.querySelector('span').textContent = nm; e.m.classList.toggle('named', !!nm); }
              o = String(Math.round(Math.max(0, Math.min(1, (MARK_M - d) / 4)) * 20) / 20);
              e.m.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%) scale(${Math.max(0.72, Math.min(1, 10 / Math.max(1, d))).toFixed(3)})`;
            }
          }
        }
        if (e.mo !== o) { e.mo = o; e.m.style.opacity = o; }
      }
    }

    // ---- a talk
    // (cold: warmth at -2 or under, they have nothing for you tonight; and a talk once a night has a second, shorter one)
    const willTalk = r => !!r.f && !r.f.to && r.plan && !r.plan.off;
    // the greeting: the most specific line whose conditions are all true (docs/LOCALS.md, the salience rule)
    function greeting(r) {
      const m = mem(r), tn = r.tonight, w = m.warm;
      const cand = [];
      const add = (score, key, ok = true) => { if (ok && has(`${r.id}.${key}`)) cand.push([score, key]); };
      // tonight: something they saw you do, before you came to talk
      for (const k of ['took', 'kind', 'photo', 'honk', 'close']) add(5, `seen.${k}`, !tn.talked && (tn.did[`m:${k}`] || 0) > 0);
      add(4, 'again', tn.talked > 0);
      // another visit: the last thing you did, or said, comes back
      const before = m.lastVisit > 0 && m.lastVisit < visit; // (met on a visit before this one: talked to, or seen doing something)
      if (before && m.lastDid && m.lastDidVisit === m.lastVisit) add(4, `back.did_${m.lastDid}`);
      if (before && m.last) add(3.5, `back.${m.last}`);
      add(2.5, w >= 2 ? 'back.warm' : w <= -1 ? 'back.cold' : 'back', before);
      add(1, 'hello', m.met === 0);
      add(0.5, 'hello');
      cand.sort((a, b) => b[0] - a[0]);
      return cand.length ? cand[0][1] : 'hello';
    }
    function nextTopic(r) {
      const m = mem(r);
      return r.c.topics.find(t => !(t.id in m.heard) && m.warm >= t.need) || null;
    }
    // the reply: the choice's own line, then a word by the hour or the weather now and then
    function talk(r) {
      if (busy || !r.f || ctx.busy()) return false;
      busy = true; r.talking = true;
      const m = mem(r), me = ctx.here(), wet = !!ctx.rain();
      r.f.face(me.x, me.y); r.faced = false; r.lookUntil = 0;
      const hello = greeting(r), lines = [T(`${r.id}.${hello}`)];
      const first = r.tonight.talked === 0;
      r.tonight.talked++;
      if (m.talkVisit !== visit) { m.met++; m.talkVisit = visit; }
      m.lastVisit = visit; save();
      const end = () => { busy = false; r.talking = false; r.lookUntil = clockS + 2; };
      const tp = m.warm <= -2 ? null : nextTopic(r);
      if (m.warm <= -2) { ctx.say(who(r), r.f, lines.concat(T(`${r.id}.cold`)), end); return true; }
      if (!tp) {
        const sm = wet && has(`${r.id}.small.rain`) ? 'small.rain' : first ? 'small.any' : 'small.again';
        // (a generated word in its place, if that path is open and one came in time and passed the guard: localsvoice.js;
        // otherwise, always, the written one)
        const gen = r.gen && r.gen.text && clockS - r.gen.at < 90 && r.gen.lang === OEI18n.lang ? r.gen.text : null;
        lines.push(gen || T(`${r.id}.${has(`${r.id}.${sm}`) ? sm : 'small.any'}`)); r.said = gen ? 'generated' : 'written'; r.gen = null;
        ctx.say(who(r), r.f, lines.concat(T(`${r.id}.bye.${m.warm >= 2 ? 'warm' : m.warm <= -1 ? 'cold' : 'any'}`)), end);
        return true;
      }
      for (let i = 1; has(`${r.id}.t.${tp.id}.${i}`); i++) lines.push(T(`${r.id}.t.${tp.id}.${i}`));
      const choices = tp.choices.map(c => ({ text: esc(T(`${r.id}.t.${tp.id}.c.${c.k}`)), k: c.k, warm: c.warm }));
      ctx.ask(who(r), r.f, lines, choices, c => {
        if (!c) { end(); return; } // (closed with nothing said: the topic stays to be asked again)
        m.heard[tp.id] = c.k; m.warm = clampW(m.warm + (c.warm || 0)); if (r.c.back.includes(c.k)) m.last = c.k; save();
        const reply = [];
        for (let i = 1; has(`${r.id}.t.${tp.id}.r.${c.k}${i > 1 ? `.${i}` : ''}`); i++) reply.push(T(`${r.id}.t.${tp.id}.r.${c.k}${i > 1 ? `.${i}` : ''}`));
        if (r.id === 'kuze' && c.k === 'help' && r.kit && r.kit.birds) for (const b of r.kit.birds.userData.it) b.y = Math.max(0.3, b.y - 0.6); // (they come to the hand with bread in it)
        reply.push(T(`${r.id}.bye.${m.warm >= 2 ? 'warm' : m.warm <= -1 ? 'cold' : 'any'}`));
        ctx.say(who(r), r.f, reply, end);
      });
      return true;
    }
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    // the prompt beside one of them (game.js currentAction): at arm's length, on your level, standing
    function near(me) {
      if (!on || busy || me.mode !== 'foot') return null;
      let best = null, bd = TALK_M;
      for (const r of people) if (r.f && willTalk(r)) { const d = Math.hypot(r.f.x - me.x, r.f.y - me.y); if (d < bd && Math.abs((me.z || 0) - r.f.z) < 2) { bd = d; best = r; } }
      return best ? { id: best.id, text: OEI18n.t('game.act.talk', { name: nameOf(best) }), act: () => talk(best) } : null;
    }
    // a horn, from your car at (x, y): those near enough to hear say what they think of it, and the pigeons go up
    function honk(x, y) {
      for (const r of people) if (r.f && Math.hypot(r.f.x - x, r.f.y - y) < 30) { scatter(r); react(r, 'honk', r.c.honk); }
    }
    // a photograph taken (photo.js): whoever is in it, near enough to be someone in it, notices
    function photo(o) {
      const out = [];
      for (const r of people) {
        if (!r.f) continue;
        const me = ctx.here(), d = Math.hypot(r.f.x - me.x, r.f.y - me.y);
        if (d > 16 || !(o && o.sees ? o.sees(r.f.x, r.f.y, r.f.z + 1.4) : ctx.sees(r.f.x, r.f.y, r.f.z + 1.4)) || !ctx.seen(r.f.x, r.f.y, r.f.z + 1.4)) continue;
        if (react(r, 'photo', r.c.photo)) r.lookUntil = clockS + 4;
        out.push(r.id);
      }
      return out;
    }
    // something they saw you do that was not to them (happen.js): a kindness to a stranger, seen from within 30 m
    function saw(kind, x, y) {
      const out = [];
      for (const r of people) if (r.f && Math.hypot(r.f.x - x, r.f.y - y) < 30) { react(r, kind, kind === 'kind' ? 1 : 0); out.push(r.id); }
      return out;
    }
    // a word of theirs on cue (happen.js: Haru to the few who stop for his song)
    const sayNow = (id, key) => { const r = byId(id); return !!(r && r.f && has(`${id}.bark.${key}`) && bark(r, key, T(`${id}.bark.${key}`))); };
    function begin() {
      if (on) return;
      on = true; keep.visit = ++visit; save();
      for (const r of people) { r.tonight = { talked: 0, did: {} }; r.wet = null; r.row = -1; }
    }
    function end() { on = false; busy = false; for (const r of people) { r.talking = false; drop(r); } }
    function clear() { keep = { who: {}, visit }; save(); // (what they remember forgotten; this visit stays the one it is)
      for (const r of people) r.tonight = { talked: 0, did: {} }; }
    return {
      tick, near, honk, photo, saw, say: sayNow, begin,
      birdsUp: id => scatter(byId(id)), look: (id, s = 3) => { const r = byId(id); if (r) r.lookUntil = clockS + s; }, // (the dog's day: his pigeons put up by a dog; one of them turned to him, dogstage.js)
      end, clear, warm,
      // (a kit of each kind made as a regular's is, for the checks: tools/first_use.js)
      sample: () => (CAST.some(c => c.kit === 'birds') ? loadBirds() : Promise.resolve(null)).then(k => { const o = new THREE.Group(); if (CAST.some(c => c.kit === 'busk')) o.add(busk()); if (k) o.add(birds(1)); return o; }), talk: id => { const r = byId(id); return r ? talk(r) : false; },
      get busy() { return busy; }, get on() { return on; },
      // (for the checks: who is out and where, what they remember, and the plan of each at a minute)
      state: () => people.map(r => ({ id: r.id, out: !!r.f, x: r.f ? r.f.x : null, y: r.f ? r.f.y : null, z: r.f ? r.f.z : null, walking: !!(r.f && r.f.to), umbrella: !!r.umb, talking: !!r.talking, kit: !!(r.kit && (r.kit.g || r.kit.birds)), kitAt: r.kit && r.kit.g ? [+r.kitAt0.toFixed(1), +r.kitAt1.toFixed(1)] : null, posts: r.kit && r.kit.posts ? r.kit.posts.length : 0, birds: !!(r.kit && r.kit.birds), mem: JSON.parse(JSON.stringify(mem(r))), tonight: JSON.parse(JSON.stringify(r.tonight)), bark: (els.get(r.id) || {}).bt > 0 ? els.get(r.id).b.textContent : '', mark: r.markWhy || '', said: r.said || '', gen: r.gen ? r.gen.why || 'ready' : '', to: r.f && r.f.to ? r.f.to.slice(0, 2).map(v => +v.toFixed(1)) : null, way: r.way ? r.way.length : 0, held: r.f ? +(r.f.held || 0).toFixed(1) : 0, character: r.f && r.f.rig ? r.f.rig.character || '' : '' })),
      plan: (id, min, wet) => { const r = byId(id); return r ? plan(r, min, !!wet) : null; },
      greeting: id => { const r = byId(id); return r ? greeting(r) : null; },
      keys: () => CAST.map(c => c.id), visit: () => visit,
      people,
    };
  }
  return { create, CAST, DIDS };
})();
