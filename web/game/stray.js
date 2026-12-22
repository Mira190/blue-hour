// The calico, on the walk (docs/STRAY.md). A street cat of the station's corners, the notebook's cat (docs/FINDS.md):
// a female calico, her left ear tipped (a sakura cat, trapped, spayed and returned). She keeps to a few real places by
// the hour, as a street cat keeps to the warm and the quiet: the shade of Hachiko's plinth by day, the dry ground under
// the Ginza line's viaduct in the afternoon, the warm side of the drink machines on Center Gai in the evening (in the
// cold months all night), and the lanes of Nonbei Yokocho at night. She can be met, fed (a pouch of cat food from the
// corner shop, bought with the walk's purse), and followed; fed, she sometimes leads you to a thing of the notebook you
// have not found. Nothing marks her: no ring, no icon. She is found by looking.
//
//   - Her body is web/assets/animals/calico.glb (blender/build_cat.py), walked by the guide's own runtime
//     (companion.js: the way planned round the crowd and the walls, the clip by her speed, her head turned to you over
//     the clip's pose and taken off before the next frame: AGENTS.md "A pose laid over an animation").
//   - Made when the walk comes within NEAR of where she is, let go beyond FAR (docs/PERFORMANCE.md).
//   - The cat food: konbini.js sells it (¥160) and puts it in her store (KEY, treats); she eats it here.
//   - Kept in this browser, versioned: localStorage KEY = { v, treats, fed, met, led: [find ids] }.
//
//   create({ make(): a companion (game.js guideNew), world, ground(x, y, z), player, nav, isWalk(), clock() -> { m, min }, seat(site) -> the
//            vending machines' wall { at, n, d, z } | null, finds, toast(text), slip(small, big), A })
//   .update(dt)  each frame; .action(p) the prompt near her; .where() -> [x, y, z] when she is drawn, else null;
//   .haunt() the place of the hour; .state() for a harness
'use strict';
window.OEStray = (function () {
  const KEY = 'bh.stray.v1', V = 1;
  const NEAR = 70, FAR = 110;   // (m: made within NEAR of where she is, let go beyond FAR)
  const REACH = 1.6;            // (m: near enough to crouch to her)
  const EAT_S = 9;              // (s: a pouch is eaten in about this long)
  const t = (k, o) => OEI18n.t(k, o);
  // Where she keeps, by the hour (minutes of the walk's clock). at: map metres; h: the way she faces, degrees from north,
  // clockwise; from: where its point comes from. A place given by `site` is beside the drink machines there (shops.json),
  // on the side away from the recycling box, a hand's breadth out from the wall, where the machine's warm air comes out.
  const HAUNTS = [
    { id: 'hachiko', at: [374.861, -1048.461], h: 135, from: [7 * 60, 13 * 60], src: 'the shade of the Hachiko statue\'s plinth, where an alley cat was photographed asleep (SoraNews24, 18 August 2015); the notebook\'s cat by day' },
    { id: 'viaduct', at: [597.7, -1034.7], h: 245, from: [13 * 60, 17 * 60], src: 'under the Ginza line\'s viaduct east of its station, out of the sun and the rain: walkable ground 8.4 m under the deck and 25 m from any carriageway (tools/stray_play.js SURVEY=1)' },
    { id: 'vending', site: [286.03, -937.83], h: 0, from: [17 * 60, 21 * 60], cold: true, src: 'beside the pair of drink machines 45 m into Center Gai (shops.json centergai): their condensers blow warm air out at the foot, and street cats in Tokyo winter by them' },
    { id: 'nonbei', at: [449.1, -965.0], h: 0, from: [21 * 60, 7 * 60], // (from 22:00 in the cold months)
      src: 'a lane of Nonbei Yokocho by the tracks (Shibuya 1-25); the notebook\'s cat by night' },
  ];
  const inSpan = (m, [a, b]) => (a <= b ? m >= a && m < b : m >= a || m < b);

  function create(o) {
    let book = load(), cat = null, placeAt = null, here = null, going = null, eatT = 0, dish = null, ledTo = null, said = {}, settleT = 0;
    function load() {
      let s = null;
      try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* storage blocked */ }
      if (!s || s.v !== V) s = { v: V, treats: 0, fed: 0, met: 0, led: [] };
      s.treats = Math.max(0, s.treats | 0); s.led = Array.isArray(s.led) ? s.led : [];
      return s;
    }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) { /* storage blocked */ } };
    const fresh = () => { const b = load(); book.treats = b.treats; }; // (the shop puts the pouch in the store: read again before it is used)

    // ---- the place of the hour
    const spots = new Map();
    function spot(H) {
      if (spots.has(H.id)) return spots.get(H.id);
      let p = null;
      if (H.site) {
        const S = o.seat && o.seat(H.site);
        if (!S) return null; // (the ground there not in yet: asked again)
        // (the pair is 2.06 m wide on its point, the recycling box at its right: she sits at its left end, 0.35 m past the
        // machine's side and 0.3 m out from the wall, facing out along the street)
        const k = -(1.03 + 0.35);
        p = { x: S.at[0] + S.d[0] * k + S.n[0] * 0.3, y: S.at[1] + S.d[1] * k + S.n[1] * 0.3, h: Math.atan2(S.n[0], S.n[1]) };
      } else p = { x: H.at[0], y: H.at[1], h: H.h * Math.PI / 180 };
      spots.set(H.id, p);
      return p;
    }
    function haunt() {
      const c = o.clock(), m = c.min % 1440, cold = c.m >= 11 || c.m <= 3;
      // (in the cold months the machines' warmth keeps her an hour longer, until the lanes are quiet at ten; the notebook's
      // night cat is hers in Nonbei Yokocho after that)
      if (cold && m >= 17 * 60 && m < 22 * 60) return HAUNTS.find(H => H.id === 'vending');
      return HAUNTS.find(H => !H.cold && inSpan(m, H.from)) || HAUNTS.find(H => inSpan(m, H.from));
    }
    // (the companion faces +x at heading 0, the map's east; a haunt's h is from north, clockwise)
    const yawOf = h => Math.PI / 2 - h;

    // ---- made round you, let go far off
    function update(dt) {
      if (!o.isWalk()) { if (cat) letGo(); return; }
      const H = haunt(), P = spot(H), me = o.player;
      if (!P) return;
      if (!cat) {
        if (Math.hypot(P.x - me.x, P.y - me.y) > NEAR) return;
        cat = o.make();
        if (!cat) return;
        hideRing(); here = H.id; placeAt = P;
        cat.place(P.x, P.y, yawOf(P.h), false);
      }
      if (!cat.ready) return;
      hideRing();
      // the hour moved her on: unseen, she is there already; seen, she gets up and walks there, and may be followed
      if (here !== H.id && !ledTo && eatT <= 0) {
        here = H.id; placeAt = P;
        if (Math.hypot(cat.x - me.x, cat.y - me.y) < 35) { cat.go([P.x, P.y], null, 0.6); going = P; } else cat.place(P.x, P.y, yawOf(P.h), false);
      }
      // (on her way there and left behind, 40 m from you: she is there. Followed, she walks it; unwatched, a cat's walk of
      // 90 m to Nonbei Yokocho took two and a half minutes, and the notebook's night cat was away all that time)
      if (going) { if (Math.hypot(cat.x - me.x, cat.y - me.y) > 40 && !ledTo) { cat.place(going.x, going.y, yawOf(going.h), false); going = null; } else if (cat.state === 'sit' && Math.hypot(cat.x - going.x, cat.y - going.y) < 1.5) going = null; }
      if (Math.hypot(cat.x - me.x, cat.y - me.y) > FAR && Math.hypot(P.x - me.x, P.y - me.y) > FAR) { letGo(); return; }
      // eating: held over the dish, then the pouch put away, and (sometimes) off to show you something
      if (eatT > 0 && (eatT -= dt) <= 0) {
        cat.hold && cat.hold(null);
        if (dish) { dish.parent && dish.parent.remove(dish); dish = null; }
        book.fed++; save();
        lead();
      }
      // led to a find: arrived, she sits by it; the find is the notebook's to notice
      if (ledTo && cat.state === 'sit' && Math.hypot(cat.x - ledTo.at[0], cat.y - ledTo.at[1]) < 3.2) { ledTo = null; settleT = 40; }
      if (settleT > 0 && (settleT -= dt) <= 0 && !ledTo) cat.go([placeAt.x, placeAt.y], null, 0.6); // (and in a while, back to her place)
      cat.tick(dt);
    }
    function letGo() { if (!cat) return; cat.remove(); cat = null; here = null; going = null; ledTo = null; eatT = 0; if (dish && dish.parent) dish.parent.remove(dish); dish = null; }
    function hideRing() { if (!cat || cat.__noRing) return; for (const c of cat.root.children) if (c.isMesh && c.geometry && c.geometry.type === 'RingGeometry') { c.visible = false; cat.__noRing = true; } } // (nothing marks her: the guide's ring is not hers)

    // ---- met, fed, followed
    function action(p) {
      if (!cat || !cat.ready || !cat.root.visible || p.mode !== 'foot' || ledTo || eatT > 0) return null;
      const d = Math.hypot(cat.x - p.x, cat.y - p.y);
      if (d > REACH || Math.abs((p.z ?? cat.z) - cat.z) > 0.8) return null;
      fresh();
      if (book.treats > 0) return { key: 'E', walk: true, text: OEI18n.t('stray.act.feed'), act: feed };
      return { key: 'E', walk: true, text: OEI18n.t('stray.act.hand'), act: hand };
    }
    function hand() {
      const me = o.player, a = Math.atan2(cat.y - me.y, cat.x - me.x);
      book.met++; save();
      // (she comes the last step to your hand, sniffs, and sits before you, looking up)
      cat.go([me.x + Math.cos(a) * 0.55, me.y + Math.sin(a) * 0.55], [me.x, me.y, (me.z || 0) + 1.4], 0.5);
      if (!said.hand) { said.hand = true; if (o.toast) o.toast((book.fed ? OEI18n.t('stray.say.hand_known') : OEI18n.t('stray.say.hand'))); }
      return true;
    }
    function feed() {
      fresh();
      if (book.treats <= 0) return false;
      book.treats--; save();
      // (the dish set down under her nose, where she is: crouched, her mouth is 0.19 m before where she stands, the eat
      // clip's head down, blender/build_cat.py clip_eat; she crouches to it at once, the clip held while the pouch lasts)
      const h = cat.h, dx = cat.x + Math.cos(h) * 0.19, dy = cat.y + Math.sin(h) * 0.19;
      dish = makeDish(dx, dy);
      if (cat.hold) cat.hold('eat');
      eatT = EAT_S;
      if (o.A && o.A.noted) o.A.noted();
      if (o.toast) o.toast(OEI18n.t('stray.say.feed'));
      return true;
    }
    // a little paper dish of the pouch's food on the ground
    function makeDish(x, y) {
      const g = new THREE.Group(), z = o.ground(x, y, cat ? cat.z : o.player.z || 0);
      const paper = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.018, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xe9e2d4, roughness: 0.85, side: THREE.DoubleSide }));
      paper.position.y = 0.009;
      const food = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.008, 20), new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 0.6 }));
      food.position.y = 0.012;
      g.add(paper, food);
      g.position.set(x, z, -y);
      o.world.add(g);
      return g;
    }
    // fed, she sometimes shows you something: the nearest thing of the notebook not yet found, within 90 m on foot and
    // not one she has shown you before; the first time always, then one time in two
    function lead() {
      const F = o.finds; if (!F) return;
      const found = F.found(), me = o.player;
      const want = F.list().filter(f => f.kind !== 'place' && f.kind !== 'cat' && f.stand && !found[f.id] && !book.led.includes(f.id) && (!f.hour || F.ofHour(f.id)) && Math.hypot(f.stand[0] - cat.x, f.stand[1] - cat.y) < 90);
      if (!want.length || (book.fed > 1 && Math.random() < 0.5)) { if (o.toast) o.toast(OEI18n.t('stray.say.fed')); settleT = 20; return; }
      want.sort((a, b) => Math.hypot(a.stand[0] - me.x, a.stand[1] - me.y) - Math.hypot(b.stand[0] - me.x, b.stand[1] - me.y));
      ledTo = { id: want[0].id, at: want[0].stand };
      book.led.push(ledTo.id); save();
      cat.lead(ledTo.at, 1.2);
      if (o.toast) o.toast(OEI18n.t('stray.say.lead'));
    }

    return {
      update, action, HAUNTS,
      // (the dog's day, dogstage.js: she passes him on her way to her place of the hour; made here if she is not out yet)
      pass(x, y) {
        if (!o.isWalk() || ledTo || eatT > 0) return null;
        const H = haunt(), P = spot(H); if (!P) return null;
        if (!cat) { cat = o.make(); if (!cat) return null; hideRing(); here = H.id; placeAt = P; } else if (cat.ready && Math.hypot(cat.x - x, cat.y - y) < 20) return cat;
        cat.place(x, y, Math.atan2(P.y - y, P.x - x), true); going = P;
        return cat;
      },
      haunt: () => { const H = haunt(), P = spot(H); return P ? { id: H.id, x: P.x, y: P.y, h: P.h } : { id: H.id }; },
      where: () => (cat && cat.ready && cat.root.visible ? [cat.x, cat.y, cat.z] : null),
      get cat() { return cat; },
      state: () => ({ made: !!cat, ready: !!(cat && cat.ready), here, state: cat && cat.state, clip: cat && cat.clip, eating: eatT > 0, led: ledTo && ledTo.id, ledLast: book.led[book.led.length - 1] || null, treats: (fresh(), book.treats), fed: book.fed, met: book.met }),
      treat(n = 1) { fresh(); book.treats += n; save(); }, // (the shop's pouch, konbini.js; and a harness)
      forget() { book = { v: V, treats: 0, fed: 0, met: 0, led: [] }; save(); },
    };
  }
  return { create, KEY };
})();
