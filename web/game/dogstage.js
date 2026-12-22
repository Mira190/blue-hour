// The dog's day as it is seen and heard in the street (docs/DOG_DAY.md, "The stage"): the director (dogday.js) hands over a
// beat, a cue with a place and perhaps a line, and this finds who says it and what they do.
//
//   - Who is there already plays it. The four who talk are locals.js's, the tissue hander and the man who waits are
//     regulars.js's, the calico is stray.js's, the board and the can are loose.js's. Everyone else (whoever dropped a pass,
//     the two with a camera, whoever only looks round) is one of the crowd already walking there, stopped where they are
//     (crowd.enlist, keep) and let go a few seconds later: no figure, no model and no draw is added.
//   - Two are made: the old woman at her kerb, and across the road the man. They come and go where the camera is not looking.
//   - A word is said over the head of whoever says it, one at a time, in the walk's own call-out.
//   - Things for a mouth: a pass, a glove, a packet of tissues, a paper bag of chicken. Made when offered, gone with the event.
//
//   create({ THREE, world, W, el, bus, clock, sees, seen, see, walkable(x, y) -> z | null, ground(x, y, z), figure, ready, load,
//            crowd, locals(), regulars(), stray(), loose(), walkOn(x, y) -> bool (the people's light at the crossing), yaw() -> the way the lens looks, A() })
//     -> { play(beat), near(x, y, who), here(who), tick(dt), state(), end() }
'use strict';
window.OEDogStage = (function () {
  const LOCAL = ['haru', 'kuze', 'rie', 'saki'], REGULAR = ['tissue', 'waits'];
  const MADE = { // (docs/STORY.md: their own places; the way each looks; and how far they come on to the crossing)
    sumiko: { character: 'R_Female_Adult_09_f011_grey_handbag', age: 84, at: [359.4, -983.0], look: [390, -1000], from: '17:00', to: '17:36' },
    oldman: { character: 'R_Male_Adult_03_m008_grey', age: 86, at: [378.0, -1015.0], look: [359.4, -983.0], from: '17:08', to: '17:32' },
  };
  const FIND = 24;                     // m round a place its person is looked for in the crowd; they walk up to it
  const HOLD = 13, NEAR = [3.5, 15];   // s one of the crowd is kept after their last beat; m from him they are taken at
  const DRIVERS = 4;                   // words drivers have for him in a day (dyn.dogday.driver.1 to 4)
  const HEARD = 26;                    // m a word carries to him
  const TOP = 64;                      // px kept clear at the top of the picture
  const SAY = 4.2;                     // s a word stands
  const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

  function create(ctx) {
    const { THREE, bus, crowd } = ctx, dog = bus.dog, W = ctx.W;
    let t = 0, look = 0, turnK = 0, bubbleT = 0, by = null, shown = '';
    if (ctx.stray()) ctx.stray().keep(true);
    for (const w of Object.values(MADE)) if (!ctx.ready(w.character)) ctx.load(w.character); // (asked for as the day begins: they are to be there before he comes by)
    const lent = new Map(), made = new Map(), props = new Map(), did = [], missed = [], later = [];
    const layer = document.createElement('div'); layer.className = 'g-dogday'; layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:6'; layer.style.setProperty('display', 'block', 'important'); // (the dog's page hides whatever of the game's it does not name, dog.js)
    layer.setAttribute('aria-live', 'polite'); ctx.el.appendChild(layer);
    const bubble = document.createElement('div'); bubble.className = 'g-walk-bark'; bubble.style.opacity = '0'; layer.appendChild(bubble);
    const dist = q => Math.hypot(q.x - dog.x, q.y - dog.y);
    const towards = (a, b) => Math.atan2(b.x - a.x, b.y - a.y);

    // ---- who: { x, y, z } and what can be asked of them, or null when they are not out
    function body(who) {
      if (LOCAL.includes(who)) { const L = ctx.locals(), r = L && L.people.find(q => q.id === who); return r && r.f ? { q: r.f, face: () => L.look(who, 5), act: c => gesture(r.f, c), kind: 'local' } : null; }
      if (REGULAR.includes(who)) { const R = ctx.regulars(), r = R && R.people.find(q => q.id === who); return r && r.p ? { q: r.p, face: () => { r.p.h = towards(r.p, dog); }, act: c => clip(r.p, c), kind: 'regular' } : null; }
      if (who === 'calico') { const S = ctx.stray(), c = S && S.cat; return c ? { q: c, face() {}, act() {}, kind: 'cat' } : null; }
      if (MADE[who]) { const f = made.get(who); return f ? { q: f, face: () => f.face(dog.x, dog.y), act: c => gesture(f, c), kind: 'made' } : null; }
      const l = lent.get(who); if (l) { l.until = t + HOLD; return { q: l.p, face: () => { l.reg.goal.face = towards(l.p, dog); }, act: c => clip(l.p, c), kind: 'lent' }; }
      return null;
    }
    // what they do with their hands: one of the clips everyone shares, let go after a while
    function gesture(f, c, secs = 5) { if (!f.rig || !f.rig.setLook) return; if (f.__clip0 === undefined) f.__clip0 = null; f.rig.setLook({ clip: c }); later.push({ at: t + secs, fn: () => { if (!f.gone && f.rig) f.rig.setLook({ clip: f.__clip0 }); } }); }
    function clip(p, c, secs = 6) { const was = p.look, own = Object.assign({}, p.look, { clip: c }); p.look = own; later.push({ at: t + secs, fn: () => { if (p.look === own) p.look = was; } }); }
    function here(who) {
      if (LOCAL.includes(who)) { const b = body(who); return !!b && !b.q.to; } // (there, and not still on the way there: Rie's dinner was put down at the shop's door behind her)
      if (REGULAR.includes(who) || MADE[who]) return !!body(who);
      if (who === 'calico') { const S = ctx.stray(); return !!(S && S.cat && S.cat.ready); }
      if (who === 'shop' || who === 'student') return !!(ctx.loose() && ctx.loose().physics);
      return true;
    }
    // one of the crowd, stopped where they are; the shoulder nearest the dog's own height of place, on the pavement
    function lend(who, x, y, r0, r1, to = null) {
      const reg = { goal: { x, y, face: null, pace: 0.9 }, there: false };
      const p = crowd.enlist(q => { const d = Math.hypot(q.x - x, q.y - y); return d >= r0 && d <= r1 && Math.abs(q.z - dog.z) < 1.2 && ctx.walkable(q.x, q.y) != null; }, x, y, dog.z, 0, reg, true);
      if (!p) return null;
      reg.goal.x = p.x; reg.goal.y = p.y; reg.goal.face = towards(p, dog);
      // (asked for at a place: up to three metres of it, on the side they come from, if that is pavement)
      if (to) { const d = Math.hypot(p.x - to[0], p.y - to[1]); if (d > 3.4) { const gx = to[0] + (p.x - to[0]) / d * 3.2, gy = to[1] + (p.y - to[1]) / d * 3.2; if (ctx.walkable(gx, gy) != null) { reg.goal.x = gx; reg.goal.y = gy; reg.goal.pace = 1.4; } } }
      const old = lent.get(who); if (old) crowd.dismiss(old.p);
      const l = { p, reg, until: t + HOLD }; lent.set(who, l);
      return l;
    }
    // a place by him for what has none of its own: where that person is
    function near(x, y, who) {
      if (who === 'calico') { for (let k = 0; k < 16; k++) { const a = k * 2.399, r = 5 + (k % 4), X = x + Math.sin(a) * r, Y = y + Math.cos(a) * r, z = ctx.walkable(X, Y); if (z != null && Math.abs(z - dog.z) < 0.6 && !ctx.sees(X, Y, z + 0.2) && ctx.stray().pass(X, Y, x + Math.sin(a + 1.5) * 4.5, y + Math.cos(a + 1.5) * 4.5)) return [x + Math.sin(a + 0.8) * 4.5, y + Math.cos(a + 0.8) * 4.5]; } return null; }
      const l = lend(who, x, y, NEAR[0], NEAR[1]);
      return l ? [l.p.x, l.p.y] : null;
    }

    // ---- a word over a head
    function say(b, line) { if (!line || dist(b.q) > HEARD) return; bubble.textContent = OEI18n.t(line); bubbleT = SAY; by = b; shown = line; }
    // ---- things for a mouth, in metres, their foot at 0
    const M = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y + h / 2, z); q.castShadow = true; return q; };
    const MAKE = {
      pass() { const g = new THREE.Group(); g.add(box(0.094, 0.004, 0.062, M('#1d2a3a')), box(0.086, 0.002, 0.054, M('#3fa36b', 0.4), 0, 0.004)); return g; },
      tissue() { const g = new THREE.Group(); g.add(box(0.11, 0.018, 0.075, M('#f4f5f7', 0.35)), box(0.09, 0.001, 0.05, M('#5b8fd6', 0.5), 0, 0.018)); return g; },
      chicken() { // (a paper bag with its top turned down, and three pieces out of it, no two the same)
        const g = new THREE.Group(), lump = (x, y, z, r, a, c) => { const q = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), M(c, 0.75)); q.scale.set(1.2, 0.8, 0.9); q.rotation.set(a, a * 2, a * 0.7); q.position.set(x, y, z); q.castShadow = true; g.add(q); };
        g.add(box(0.11, 0.1, 0.07, M('#e9dcc3', 0.95)), box(0.112, 0.022, 0.072, M('#c9502e', 0.9), 0, 0.045));
        lump(-0.026, 0.108, 0.004, 0.032, 0.4, '#9a5522'); lump(0.024, 0.112, -0.008, 0.029, 1.3, '#b0672c'); lump(0.002, 0.13, 0.012, 0.025, 2.2, '#a45d27'); return g; },
      white_glove() { // (cotton, four fingers together, the thumb with its darn in blue thread)
        const g = new THREE.Group(), m = M('#f3f0e8', 0.95), s = (r, x, y, z, a, b, c) => { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), m); q.scale.set(a, b, c); q.position.set(x, y, z); g.add(q); return q; };
        s(0.045, 0, 0.012, 0, 1, 0.24, 1.15); for (let i = 0; i < 4; i++) s(0.012, -0.03 + i * 0.02, 0.011, -0.075 - (i === 1 || i === 2 ? 0.012 : 0), 0.9, 0.7, 3.4);
        s(0.013, 0.05, 0.011, -0.015, 0.95, 0.7, 2.8).rotation.y = 0.6; g.add(box(0.012, 0.0015, 0.01, M('#3c5f9e', 0.9), 0.055, 0.018, -0.02)); return g; },
    };
    function setDown(id, x, y, up = 0) {
      const thing = bus.things.find(q => q.id === id); if (!thing) return null;
      let g = props.get(id); if (!g) { g = MAKE[id](); g.name = `dogday_${id}`; props.set(id, g); ctx.world.add(g); }
      const z = ctx.ground(x, y, dog.z); thing.at = [x, y, z]; thing.obj = g; g.position.copy(W(x, y, z + up));
      return g;
    }
    // (the glove at the clasp of her bag, the bag of chicken on the ledge by her: a hand's height for a person, a nose's for him)
    const beside = (b, d, a = 0.9) => [b.q.x + Math.sin((b.q.yaw ?? b.q.h ?? 0) + a) * d, b.q.y + Math.cos((b.q.yaw ?? b.q.h ?? 0) + a) * d];
    const back = off(['drop'], e => { if (e.thing && props.has(e.thing.id)) { const g = props.get(e.thing.id); if (g.parent !== ctx.world) ctx.world.add(g); g.position.copy(W(e.thing.at[0], e.thing.at[1], ctx.ground(e.thing.at[0], e.thing.at[1], dog.z))); } });
    function off(acts, fn) { const L = acts.map(a => bus.on(a, fn)); return () => L.forEach(q => q()); }

    // ---- the street's loose things: how hard he hits is loose.js's; this only tells the day
    let can = null, boardWas = false, boardAt = -99;
    const board = () => { const L = ctx.loose(); return L && L.items.find(q => q.id === 'board1'); };
    function watch() {
      const b = board();
      if (b) { const hit = b.by === 'me' && b.touch !== boardAt && dist(b) < 1.4 && dog.speed > 1.2; boardAt = b.touch; if ((b.fallen && !boardWas && b.by === 'me') || hit) bus.did('knock', { id: 'board1' }); boardWas = b.fallen; } // (run into: whether it stands it or not is loose.js's, and the fall is helped, board.fall)
      if (can && can.t && can.t.by === 'me' && can.t.touch !== can.touch && dist(can.t) < 1.5) { can.touch = can.t.touch; bus.did('knock', { id: 'can_wind' }); }
    }
    function roll(from, to, v) {
      const L = ctx.loose(); if (!L || !L.toss) return false;
      const a = towards(from, to), vx = Math.sin(a) * v, vy = Math.cos(a) * v;
      if (can && can.t && can.t.body) { can.t.body.wakeUp(); can.t.body.velocity.set(vx, 0.3, -vy); } else { const c = L.toss('can', from.x, from.y, dog.z, vx, vy); if (!c) return false; can = { t: c }; }
      can.touch = can.t.touch; sound('can', 0.5, can.t); return true;
    }
    function sound(mat, level, at) { const A = ctx.A(); if (A && A.strike) A.strike(mat, level * Math.min(1, 6 / Math.max(3, dist(at))), Math.max(-1, Math.min(1, Math.sin(towards(dog, at) - dog.h))), 0); }

    // ---- a driver who has stopped for him and waited a while says so, one in a good while: a joke, he has all the time he wants
    let driverT = 6, driverN = 0;
    function drivers(dt) {
      driverT -= dt; if (driverT > 0 || bubbleT > 0 || driverN >= DRIVERS || !ctx.cars) return;
      let best = null, bd = 13; for (const c of ctx.cars()) if (c.line >= 0 && c.why === 'wary' && c.v < 0.2 && (c.still || 0) > 1.6) { const d = dist(c); if (d < bd) { bd = d; best = c; } }
      if (!best) return;
      driverN++; driverT = 24; say({ q: best, kind: 'car' }, `dyn.dogday.driver.${driverN}`); if (driverN === 2 && ctx.honk) ctx.honk(best);
    }
    // ---- the cues. Each is told who (a body, or null) and the beat. One that is not here is somebody turning to him
    const step = (who, to, pace, wait) => { const f = made.get(who); if (!f) return; const go = () => { f.to = null; f.walkTo(to[0], to[1], pace); }; if (wait) later.push({ at: t + wait, fn: go }); else go(); };
    const CUE = {
      'pigeons.up': () => ctx.locals().birdsUp('kuze'), 'pigeons.peck': b => b && b.face(),
      'kuze.bow': b => { if (b) { b.face(); b.act('Nod'); } }, 'kuze.hat': b => b && b.act('Wave'),
      'haru.stops': b => b && b.face(), 'haru.laugh': b => { if (b) { b.face(); b.act('Cheer'); } }, 'haru.nod': b => b && b.act('Nod'),
      'chicken.steam': b => { if (b) { const [x, y] = beside(b, 0.5, 0.7); setDown('chicken', x, y, 0); } },
      'rie.half': b => { if (b) { b.face(); b.act('Present'); } }, 'rie.not_looking': b => b && b.act('LookAround'),
      'saki.film': b => b && b.act('Photo'), 'saki.again': b => b && b.act('Photo'), 'saki.photo': b => { if (b) { b.face(); b.act('Photo'); picture('film', b); } },
      'tissue.drop': b => { if (b) { const [x, y] = beside(b, 0.7); setDown('tissue', x, y); } },
      'stranger.takes_tissue': (b, e) => { let s = body('hayfever'); if (!s && lend('hayfever', dog.x, dog.y, 1, 9)) s = body('hayfever'); if (s) { s.face(); s.act('Nod'); say(s, e.line); } bus.withdraw('tissue'); return true; },
      'board.creak': (b, e) => sound('steel', 0.35, { x: e.at[0], y: e.at[1] }), 'board.sway': (b, e) => sound('steel', 0.25, { x: e.at[0], y: e.at[1] }),
      'board.fall': () => { const q = board(), L = ctx.loose(); if (q && !q.fallen && !(q.over && q.tilt > 5)) L.topple('board1', towards(dog, q)); },
      'pass.fall': (b, e) => { const x = b ? b.q.x : e.at[0], y = b ? b.q.y : e.at[1]; setDown('pass', x + Math.sin(dog.h) * 0.4, y + Math.cos(dog.h) * 0.4); sound('card', 0.6, { x, y }); if (b) { const l = lent.get('passer'); const a = towards(dog, b.q); l.reg.goal.x += Math.sin(a) * 2.6; l.reg.goal.y += Math.cos(a) * 2.6; l.reg.goal.face = a; } },
      'passer.pats': b => b && b.act('LookAround'), 'passer.turns': b => b && b.face(),
      'passer.takes': b => { if (b) { b.face(); b.act('Nod'); } bus.withdraw('pass'); }, 'passer.cord': b => { if (b) { b.face(); b.act('Wave'); } },
      'can.roll': (b, e) => roll({ x: e.at[0], y: e.at[1] }, dog, 2.2), 'can.roll_again': () => can && roll(can.t, dog, 1.8),
      'student.kick': b => { if (b) { b.face(); b.act('Cheer'); } if (can) roll(can.t, dog, 3); },
      'calico.cross': () => {}, 'calico.stops': () => { const c = ctx.stray().cat; if (c) c.go([c.x, c.y], [dog.x, dog.y, dog.z + 0.5], 0.5); },
      'calico.sits': () => { const c = ctx.stray().cat; if (c) c.go([c.x + 0.2, c.y], [dog.x, dog.y, dog.z + 0.5], 0.5); },
      'calico.passes_close': () => { const c = ctx.stray().cat; if (c) c.go([dog.x + 0.8, dog.y + 0.5], [dog.x, dog.y, dog.z + 0.4], 0.6); },
      'calico.beside': () => { const c = ctx.stray().cat; if (c) c.go([dog.x + 0.7, dog.y], null, 0.6); },
      'calico.up': () => { const c = ctx.stray().cat, a = c && towards(dog, c); if (c) c.go([c.x + Math.sin(a) * 9, c.y + Math.cos(a) * 9], [dog.x, dog.y, dog.z + 0.4], 3.4); },
      'visitors.queue': b => { if (b) { b.q.reg.goal.face = Math.atan2(374.8 - b.q.x, -1046.5 - b.q.y); b.act('Photo'); } },
      'visitors.photo': b => { if (b) { b.face(); b.act('Photo'); picture('statue', b); } }, 'visitors.photo_tail': b => { if (b) { b.face(); b.act('Photo'); picture('tail', b); } },
      'sumiko.bag': b => { if (b) { const [x, y] = beside(b, 0.3, 1.2); setDown('white_glove', x, y, 0.62); } },
      // (after him on to the crossing: four steps while the people's light is on; to the kerb and no further when it is not)
      'sumiko.steps_off': b => { if (!b) return; const n = ctx.walkOn(361.6, -986.4) ? 1 : 0.28, [x, y] = MADE.sumiko.at, a = Math.atan2(368 - x, -1002 - y); step('sumiko', [x + Math.sin(a) * 3.1 * n, y + Math.cos(a) * 3.1 * n], 0.85); { const k = n === 1 ? 3.7 : 3, [ox, oy] = MADE.oldman.at; step('oldman', [ox - 0.375 * k, oy + 0.927 * k], 0.85, 0.8); step('oldman', MADE.oldman.at, 0.5, 7.5); } /* (across the road: to the kerb, a foot over it, and back) */ },
      'sumiko.hand': b => { if (b) { b.face(); b.act('Present'); } }, 'sumiko.back': () => { step('sumiko', MADE.sumiko.at, 0.8); bus.withdraw('white_glove'); }, 'sumiko.lets_smell': b => { if (b) { b.face(); b.act('Present'); } },
      'sumiko.east': b => b && b.q.face(MADE.sumiko.look[0], MADE.sumiko.look[1]),
      'waits.says': b => b && b.act('Thoughtful'), 'waits.stops': b => b && b.face(), 'waits.breath': b => { if (b) { b.face(); b.act('Nod'); } },
    };
    const LOOKS = { photo: 'Photo', selfie: 'Photo', long_lens: 'Photo', wave: 'Wave', bow: 'Nod', asks: 'Phone', describes: 'Phone' };
    const pictures = []; // (who took one of him, where and when: what the end of the day is told in)
    function picture(id, b) { pictures.push({ id, t, from: [b.q.x, b.q.y, b.q.z], at: [dog.x, dog.y, dog.z], h: dog.h, min: ctx.clock() }); const A = ctx.A(); if (A && A.toy && dist(b.q) < 14) A.toy('catch', 1); }

    function play(e) {
      let b = body(e.who);
      // (someone of the crowd whose place is their event's: the two with a camera by the bronze, whoever stops for him)
      if (!b && !LOCAL.includes(e.who) && !REGULAR.includes(e.who) && !MADE[e.who] && e.who !== 'calico' && e.who !== 'shop' && lend(e.who, e.at[0], e.at[1], 0, FIND, e.at)) b = body(e.who);
      if (b || (e.who === 'shop' && board())) did.push(e); else missed.push(e); // (the shop's people are loose.js's own: they come out for a board that fell)
      const c = e.cue && CUE[e.cue]; let said = false;
      if (e.cue && e.cue.startsWith('glance.')) { const k = LOOKS[e.cue.slice(7)]; if (b) { b.face(); if (k) b.act(k); if (k === 'Photo') picture(e.part, b); } } else if (c) said = c(b, e) === true; else if (b) b.face();
      if (e.line && !said) say(b || { q: { x: e.at[0], y: e.at[1], z: dog.z } }, e.line);
      // (a prop goes with its event)
    }
    // ---- the two who are made: at their places, by their hours, never seen to come or go
    function keep(who) {
      const w = MADE[who], m = ctx.clock(), on = m >= hm(w.from) && m < hm(w.to), f = made.get(who), z = ctx.walkable(w.at[0], w.at[1]);
      const hid = !ctx.sees(w.at[0], w.at[1], (z ?? dog.z) + 1.2) || !ctx.seen(w.at[0], w.at[1], (z ?? dog.z) + 1.2);
      if (on && !f && z != null && Math.hypot(w.at[0] - dog.x, w.at[1] - dog.y) < 70) {
        if (!ctx.ready(w.character)) { ctx.load(w.character); return; }
        if (!hid) return;
        const g = ctx.figure({ character: w.character, name: `dogday ${who}`, alive: true, age: w.age, look: {} }, [w.at[0], w.at[1]]);
        g.face(w.look[0], w.look[1]); made.set(who, g);
      } else if (!on && f && !f.to && (!ctx.sees(f.x, f.y, f.z + 1.2) || !ctx.seen(f.x, f.y, f.z + 1.2))) { f.gone = true; f.remove(); made.delete(who); }
    }

    function tick(dt, hide) {
      t += dt;
      if ((look -= dt) <= 0) { look = 0.5; keep(++turnK % 2 ? 'sumiko' : 'oldman'); } // (one of them twice a second: each look is a ray and a step of the walking grid)
      for (const f of made.values()) f.animate(dt);
      for (const [k, l] of lent) if (t > l.until || l.p.reg !== l.reg) { if (l.p.reg === l.reg) crowd.dismiss(l.p); lent.delete(k); }
      for (let i = later.length - 1; i >= 0; i--) if (later[i].at <= t) later.splice(i, 1)[0].fn();
      // (a thing no longer offered: put away; carried, it is the dog's side that holds it)
      for (const [id, g] of props) if (!bus.things.some(q => q.id === id)) { if (g.parent) g.parent.remove(g); g.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); props.delete(id); }
      watch(); drivers(dt);
      if (bubbleT > 0) {
        bubbleT -= dt;
        const q = by && by.q, p = q && !hide ? ctx.see(q.x, q.y, (q.z || dog.z) + (by.kind === 'cat' ? 0.6 : by.kind === 'car' ? 1.7 : 2.05), { pad: 40, key: 'dogday' }) : null;
        if (p && bubbleT > 0) {
          // (from a dog's height most heads are over the top of the picture, and half of them behind him: a word is kept on the
          // picture, under the top of it, or at the side it comes from)
          const w = ctx.el.clientWidth, h = ctx.el.clientHeight, hw = bubble.offsetWidth / 2 + 12, hh = bubble.offsetHeight, side = p.why === 'behind' || p.x < 0 || p.x > w;
          const a = side ? Math.sin(towards(dog, q) - ctx.yaw()) : 0, x = side ? (a < 0 ? hw : w - hw) : Math.max(hw, Math.min(w - hw, p.x)), y = side ? h * 0.42 : Math.max(TOP + hh, Math.min(h * 0.8, p.y));
          bubble.style.opacity = Math.min(1, bubbleT / 0.5).toFixed(2); bubble.classList.toggle('aside', side || y > p.y + 1);
          bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
        } else bubble.style.opacity = '0';
      } else if (bubble.style.opacity !== '0') bubble.style.opacity = '0';
    }
    return {
      play, near, here, tick, CUE,
      state: () => ({ lent: lent.size, made: [...made.keys()], props: [...props.keys()], did: did.length, missed: missed.map(e => `${e.event}.${e.part} (${e.who})`), pictures: pictures.length, line: bubbleT > 0 ? shown : '' }),
      get pictures() { return pictures; },
      end() { back(); if (ctx.stray()) ctx.stray().keep(false); for (const l of lent.values()) if (l.p.reg === l.reg) crowd.dismiss(l.p); lent.clear(); for (const f of made.values()) { f.gone = true; f.remove(); } made.clear(); for (const g of props.values()) if (g.parent) g.parent.remove(g); props.clear(); layer.remove(); },
    };
  }
  return { create };
})();
