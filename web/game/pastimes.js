// The street's pastimes, on the walk (docs/PASTIMES.md): a minute of play with its own small skill and its own reward,
// local to the place, between the walk's bigger moments. First the capsule machines at Center Gai's mouth (gacha.js
// makes them): put in your coins, turn the crank two full turns against its ratchet, a capsule drops and rolls to the
// flap, you take it out and twist it open, and one of a series of miniatures of Shibuya is yours. The collection is kept
// in this browser (localStorage) and shown on a screen of its own, two sets of six to complete.
//
//   - Built round you: nothing is fetched or made until the walk comes within places.json's load_m of the shopfront, and
//     it is let go past half as far again (docs/PERFORMANCE.md "What is not seen costs nothing").
//   - No light is added to the city: a light would make every material's program again. The machines' cards and the
//     fascia over them glow by their own emissive, stronger as the evening darkens; the hand-held reveal is drawn in a
//     little studio of its own over the frame (overlay()), with its own lights, as a game's item close-up is.
//   - The game asks: action() for the prompt, camera(dt) for the shot while you play, overlay() after the frame,
//     update(dt) each frame, and `on` to keep its keys, its stick and its HUD out of the way.
//
//   create({ scene, renderer, nav, W, player, A, H, stage, isWalk, daylight, lean, compile, ended(from), purse })
'use strict';
window.OEPastimes = (function () {
  const KEY = 'bh.gacha.v1';
  const TURN = Math.PI * 4;        // two full turns of the crank give one capsule, as on the street
  const TOOTH = Math.PI / 6;       // the ratchet's pitch: a click every 30 degrees
  const smooth = k => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const ease = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

  function create(o) {
    const { nav, W, player, A } = o;
    let places = null, pending = false, failed = false, root = null, units = [], front = null, fascia = null, pool = null;
    let play = null, collOpen = false, ui = null;
    const book = load();
    // the game centre further up the same front (arcade.js): its door in this module's shopfront, its room its own
    const arcade = window.OEArcade ? OEArcade.create({ player, A, stage: o.stage, renderer: o.renderer, touch: o.touch, keep: () => book, save, pay: (y, what) => coins(y, what), purse: () => o.purse && o.purse(),
      ui: { say: t_ => say(t_), buttons: l => buttons(l), head: (a, b) => { uiMake(); ui.$('gp-series').textContent = a; ui.$('gp-count').textContent = b; },
        fade: v => { uiMake(); ui.fade.classList.toggle('on', !!v); },
        mode: v => { uiMake(); ui.el.hidden = !v; ui.$('gp-card').hidden = true; ui.crank.hidden = true; o.stage.classList.toggle('pastime', !!v); if (v && o.keysClear) o.keysClear(); if (v) { held.clear(); arcadeFrom = { pos: o.camera.position.clone(), look: o.look().clone() }; } } },
      done: () => { const S = arcade.street(); if (S) Object.assign(player, { x: S.at[0] + S.n[0] * 1.2, y: S.at[1] + S.n[1] * 1.2, h: Math.atan2(S.n[0], S.n[1]), speed: 0 }); if (o.ended && arcadeFrom) o.ended({ pos: o.camera.position.clone(), look: arcadeShot ? arcadeShot.look.clone() : o.look().clone() }); arcadeShot = null; } }) : null;
    let arcadeFrom = null, arcadeShot = null;
    // the walk's purchases (docs/PURSE.md): the drink machines and the station's card machine (vending.js), and the corner
    // shop's counter (konbini.js), placed by shops.json; their words and buttons on this module's bar, as the game centre's
    const barUi = (room) => ({ say: t_ => say(t_), buttons: l => buttons(l), head: (a, b) => { uiMake(); ui.$('gp-series').textContent = a; ui.$('gp-count').textContent = b; },
      fade: v => { uiMake(); ui.fade.classList.toggle('on', !!v); },
      mode: v => { uiMake(); ui.el.hidden = !v; ui.$('gp-card').hidden = true; ui.crank.hidden = true; o.stage.classList.toggle('pastime', !!v); if (v && o.keysClear) o.keysClear(); if (v) { held.clear(); if (room) arcadeFrom = { pos: o.camera.position.clone(), look: o.look().clone() }; } } });
    const vending = window.OEVending ? OEVending.create({ scene: o.scene, renderer: o.renderer, nav, W, player, A, touch: o.touch, purse: () => o.purse && o.purse(), drink: (s_, w_) => o.drink && o.drink(s_, w_),
      month: () => (o.month ? o.month() : 12), toast: h => o.H && o.H.toast(h), camera: () => o.camera, look: () => o.look(), ui: barUi(false), compile: o.compile,
      done: from => { if (o.ended) o.ended(from); } }) : null;
    const konbini = window.OEKonbini ? OEKonbini.create({ player, A, touch: o.touch, purse: () => o.purse && o.purse(), drink: (s_, w_) => o.drink && o.drink(s_, w_), month: () => (o.month ? o.month() : 12),
      wardrobe: () => (o.umbrella ? o.umbrella() : null), sex: () => (o.sex ? o.sex() : 'W'), get people() { return o.people || null; }, person: (sx, k, e) => (o.person ? o.person(sx, k, e) : null),
      wet: () => !!(o.wet && o.wet()), clock: () => (o.clock ? o.clock() : null), setClock: (...a) => o.setClock && o.setClock(...a), toast: h => o.H && o.H.toast(h), ui: barUi(true),
      done: () => { const S = konbini.street(); if (S) Object.assign(player, { x: S.at[0] + S.n[0] * 1.3, y: S.at[1] + S.n[1] * 1.3, h: Math.atan2(S.n[0], S.n[1]), speed: 0 }); if (o.ended && arcadeFrom) o.ended({ pos: o.camera.position.clone(), look: arcadeShot ? arcadeShot.look.clone() : o.look().clone() }); arcadeShot = null; } }) : null;
    let shops = null, shopsPending = false, shopRoot = null, shopSite = null, shopRetry = 0;
    // the room you are in, if any: the game centre's or the shop's
    const roomOn = () => (arcade && arcade.on ? arcade : konbini && konbini.on ? konbini : busk && busk.on ? busk : sites.map(q => q.mod).find(m => m.on) || null);
    // the rooms up the street: the karaoke box on Center Gai and the ramen counter on the lane off it (karaoke.js,
    // ramen.js), each a door on the street and a scene of its own behind it, as the game centre is; each built when the
    // walk comes within its own load_m of its door and let go past half as far again (places.json `karaoke`, `ramen`)
    let roomFrom = null, roomShot = null;
    const roomUi = () => ({ say: t_ => say(t_), buttons: l => buttons(l), head: (a, b) => { uiMake(); ui.$('gp-series').textContent = a; ui.$('gp-count').textContent = b; },
      fade: v => { uiMake(); ui.fade.classList.toggle('on', !!v); },
      mode: v => { uiMake(); ui.el.hidden = !v; ui.$('gp-card').hidden = true; ui.crank.hidden = true; o.stage.classList.toggle('pastime', !!v); if (v && o.keysClear) o.keysClear(); if (v) { held.clear(); if (!roomFrom) roomFrom = { pos: o.camera.position.clone(), look: o.look().clone() }; } else { roomFrom = null; const P = o.purse && o.purse(); if (P && P.hide) P.hide(); } } }); // (the walk handed back: the purse's plate a room put up goes with its bar, docs/PURSE.md "Shown only while it matters")
    const roomDone = get => () => { const S = get().street(); if (S) Object.assign(player, { x: S.at[0] + S.n[0] * 1.3, y: S.at[1] + S.n[1] * 1.3, h: Math.atan2(S.n[0], S.n[1]), speed: 0 }); if (o.ended && roomShot) o.ended({ pos: o.camera.position.clone(), look: roomShot.look.clone() }); roomShot = null; roomFrom = null; };
    let karaoke = null, ramen = null, bar = null, live = null, busk = null;
    if (window.OEKaraoke) karaoke = OEKaraoke.create({ pmrem: o.pmrem, player, A, stage: o.stage, renderer: o.renderer, touch: o.touch, purse: o.purse, rain: o.rain, ui: roomUi(), done: roomDone(() => karaoke) });
    if (window.OERamen) ramen = OERamen.create({ pmrem: o.pmrem, player, A, stage: o.stage, renderer: o.renderer, touch: o.touch, purse: o.purse, rain: o.rain, person: o.person, clock: o.clock, ui: roomUi(), done: roomDone(() => ramen) });
    // and a night behind the counter of a bar in Nonbei Yokocho, by the tracks (nonbei.js, docs/BAR.md)
    if (window.OENonbei) bar = OENonbei.create({ nav, pmrem: o.pmrem, player, A, stage: o.stage, renderer: o.renderer, touch: o.touch, purse: o.purse, rain: o.rain, person: o.person, ui: roomUi(), done: roomDone(() => bar) });
    // the way from the street to the stage (docs/STAGE.md): a busk at a pitch on the street (busk.js), and the live house
    // down a stair off Center Gai (livehouse.js), a room in the street's place as the karaoke box's is (places.json `live`)
    const S_ = o.perf || {};
    if (window.OELive && window.OEPerform) live = OELive.create({ pmrem: o.pmrem, player, A, stage: o.stage, renderer: o.renderer, touch: o.touch, purse: o.purse, rain: o.rain, ui: roomUi(), done: roomDone(() => live),
      feed: () => S_.feed && S_.feed(), voice: () => S_.voice && S_.voice(), clock: () => S_.clock && S_.clock(), toast: h => o.H && o.H.toast(h) });
    if (window.OEBusk && window.OEPerform) busk = OEBusk.create({ scene: o.scene, W, player, A, stage: o.stage, touch: o.touch, purse: o.purse, ui: roomUi(), get camera() { return o.camera; }, look: () => o.look(),
      crowd: () => S_.crowd && S_.crowd(), locals: () => S_.locals && S_.locals(), voice: () => S_.voice && S_.voice(), feed: () => S_.feed && S_.feed(), clock: () => (S_.clock ? S_.clock() : { y: 2026, m: 11, d: 28, min: 1200 }),
      walkable: S_.walkable ? (x, y) => S_.walkable(x, y) : null, wet: o.wet, compile: o.compile, toast: h => o.H && o.H.toast(h),
      ended: from => { roomFrom = null; if (o.ended) o.ended(from); } });
    // (a bar button's key, for a room that leaves its menus to the bar: E, a digit, Esc; Enter for the first)
    const keyOf = k => (k === 'Esc' ? 'Escape' : /^[0-9]$/.test(k) ? `Digit${k}` : `Key${k}`);
    function barKey(code) {
      const c = /^Numpad[0-9]$/.test(code) ? `Digit${code.slice(6)}` : code, L = (ui && ui.keys) || [];
      const b = L.find(q => q.key && keyOf(q.key) === c) || (c === 'Enter' ? L.find(q => q.primary) : null);
      if (b && b.act) { b.act(); return true; }
      return false;
    }
    const sites = [['karaoke', karaoke], ['ramen', ramen], ['bar', bar], ['live', live]].filter(([, m]) => m).map(([id, mod]) => ({ id, mod, front: null, root: null }));
    function siteFront(q) { // (a door's place on its front: the footprint's edge, `drawn` out from it, the floor in front of it)
      const sp = places[q.id]; if (!sp) return null;
      const a = sp.front.a, b = sp.front.b, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), d = [dx / L, dy / L], n = sp.front.out > 0 ? [d[1], -d[0]] : [-d[1], d[0]];
      const dr = (sp.drawn && sp.drawn.door) || 0, at = [a[0] + d[0] * sp.door_m + n[0] * dr, a[1] + d[1] * sp.door_m + n[1] * dr];
      return { at, d, n, load: sp.load_m || 90 };
    }
    function sitesTick(dt, night) {
      for (const q of sites) {
        if (!q.front) q.front = siteFront(q);
        const F = q.front; if (!F) continue;
        const dd = Math.hypot(player.x - F.at[0], player.y - F.at[1]);
        if (!q.root && dd < F.load) {
          const z = floorZ(F.at[0] + F.n[0] * 0.6, F.at[1] + F.n[1] * 0.6);
          if (z != null) { q.root = new THREE.Group(); q.root.name = `pastime_${q.id}`; if (q.mod.site) q.mod.site(places[q.id]); q.mod.exterior(q.root, F.at, F.n, F.d, z, W); q.z = z; o.scene.add(q.root); if (o.compile) o.compile(q.root); }
        } else if (q.root && dd > F.load * 1.5 && !q.mod.on) siteGo(q);
        if (q.root) q.mod.update(dt, night);
      }
    }
    function siteGo(q) {
      if (!q.root) return;
      q.mod.letGo();
      q.root.traverse(m => { if (m.isMesh) { m.geometry.dispose(); for (const x of [].concat(m.material)) { if (x.map && x.map.isCanvasTexture) x.map.dispose(); } } });
      o.scene.remove(q.root); q.root = null;
    }

    // ------------------------------------------------------------------ what this browser keeps
    function load() {
      let s = null;
      try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* storage blocked */ }
      const d = { have: {}, turns: 0, first: {}, done: {} };
      return s && typeof s === 'object' ? Object.assign(d, s, { have: Object.assign({}, s.have), first: Object.assign({}, s.first), done: Object.assign({}, s.done) }) : d;
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch (e) { /* storage blocked: kept for this page */ } }

    // ------------------------------------------------------------------ the shopfront, built as you come near
    function fetchShops() {
      shopsPending = true;
      fetch('assets/pastimes/shops.json').then(r => r.json()).then(s => { shops = s; if (vending) vending.sites(s); shopSite = (s.sites || []).find(q => q.kind === 'konbini') || null; })
        .catch(e => { shops = { sites: [] }; console.warn('The walk\'s machines and shop are unavailable:', e); });
    }
    // the shop's front, built as you come near (its door and fascia in the city's scene, its counter a room of its own)
    function shopBuild() {
      if (!konbini || !shopSite) return;
      const S = OEVending.seatDrawn(nav, o.scene, shopSite.at[0], shopSite.at[1]);
      if (S && S.drawn == null && Math.hypot(player.x - shopSite.at[0], player.y - shopSite.at[1]) > 12 && (shopSite.tries = (shopSite.tries || 0) + 1) < 6) { shopRetry = Math.min(8, 0.5 * Math.pow(2, shopSite.tries)); return; } // (the drawn front not in yet: asked again, with a growing wait)
      if (!S) { shopRetry = Math.min(8, 0.5 * Math.pow(2, (shopSite.tries = (shopSite.tries || 0) + 1))); if (Math.hypot(player.x - shopSite.at[0], player.y - shopSite.at[1]) < 25 && !shopSite.warned) { shopSite.warned = true; console.warn('The shop has no front to stand on'); } return; } // (its ground not loaded yet: asked again in half a second)
      const at = [S.at[0] + S.d[0] * (shopSite.shift || 0), S.at[1] + S.d[1] * (shopSite.shift || 0)];
      shopRoot = new THREE.Group(); shopRoot.name = 'konbini_root';
      const z = floorZ(at[0] + S.n[0] * 0.8, at[1] + S.n[1] * 0.8);
      konbini.exterior(shopRoot, at, S.n, S.d, z == null ? S.z : z, W);
      o.scene.add(shopRoot); if (o.compile) o.compile(shopRoot);
    }
    function shopLetGo() {
      if (!shopRoot) return;
      if (konbini.on) return;
      shopRoot.traverse(m => { if (m.isMesh) m.geometry.dispose(); });
      konbini.letGo(); o.scene.remove(shopRoot); shopRoot = null;
    }
    function fetchPlaces() {
      pending = true;
      fetch('assets/pastimes/places.json').then(r => r.json()).then(p => { pending = false; places = p; frontOf(p); })
        .catch(e => { pending = false; failed = true; console.warn('The street\'s pastimes are unavailable:', e); });
    }
    function frontOf(p) {
      const a = p.front.a, b = p.front.b, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), d = [dx / L, dy / L], n = p.front.out > 0 ? [d[1], -d[0]] : [-d[1], d[0]];
      front = { a, d, n, L, at: s => [a[0] + d[0] * s, a[1] + d[1] * s], h: Math.atan2(-n[0], -n[1]) }; // (h: a heading facing the wall, 0 north and clockwise, as the player's)
      const G = p.gacha, w = 0.44 + G.gap_m, mid = G.from_m + (G.cols * w) / 2;
      front.mid = front.at(mid);
    }
    const floorZ = (x, y) => { const f = nav.floorAt(x, y, Math.max(0, nav.terrain(x, y)) + 1.2); return f ? f.z : null; };
    // where the shop's front is drawn, out from the footprint's line (places.json `drawn`, metres; negative: set back).
    // The row and the door stand against what is drawn, not the footprint alone: tools/pastime_play.js holds the drawn
    // front to it with rays level with the paving through the city's own meshes (AGENTS.md, "The walking grid is not the
    // picture"). At Center Gai's mouth the hero level's glazed shopfront is drawn on the footprint's line.
    const depth = { get row() { return (places && places.drawn && places.drawn.row) || 0; }, get door() { return (places && places.drawn && places.drawn.door) || 0; } };
    function build() {
      const G = places.gacha, w = 0.44 + G.gap_m;
      const z0 = floorZ(...front.at(G.from_m + G.cols * w / 2));
      if (z0 == null) return false; // (the ground there not loaded yet: asked again next frame)
      root = new THREE.Group(); root.name = 'pastimes';
      // (the machine's own card, as a street's are: its Japanese name and an English line, whatever the page's language)
      const names = OEGacha.SERIES.map(s => ({ jp: OEI18n.t(`dyn.gacha.series.${s.id}.jp`), en: OEI18n.t(`dyn.gacha.series.${s.id}.card`) }));
      const cards = OEGacha.SERIES.map((s, i) => OEGacha.card(s, o.renderer, names[i]));
      units = [];
      for (let c = 0; c < G.cols; c++) {
        const s = G.from_m + (c + 0.5) * w, [x, y] = front.at(s), off = G.off_m + 0.2 + (depth ? depth.row : 0);
        const px = x + front.n[0] * off, py = y + front.n[1] * off;
        // (each column on the floor under it: the row stood at the floor of the front's middle, and where the pavement rises
        // along it the end machines stood 3 to 6 cm into it, ride4 on the runners, December 2026)
        const zc = floorZ(px, py) ?? z0;
        for (let tier = 0; tier < 2; tier++) {
          const si = (c + tier) % 2, ser = OEGacha.SERIES[si], u = OEGacha.unit(ser, o.renderer, names[si], cards[si]);
          u.group.position.copy(W(px, py, zc + 0.12 + tier * 0.9));
          u.group.rotation.y = Math.atan2(front.n[0], -front.n[1]); // (local +z out of the wall, along n: a map point (x, y) is three.js's (x, -y))
          root.add(u.group);
          u.series = ser; u.tier = tier; u.col = c; u.x = px; u.y = py; u.z = zc + 0.12 + tier * 0.9; u.turned = 0;
          units.push(u);
        }
        // the stand under the bottom tier: a black plinth 12 cm high
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.4), new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.7 }));
        plinth.position.copy(W(px, py, z0 + 0.06)); plinth.rotation.y = units[units.length - 1].group.rotation.y; plinth.receiveShadow = true; root.add(plinth);
      }
      // the fascia over the row: the shop's lit sign, and the light it throws on the paving
      const span = G.cols * w, mid0 = front.at(G.from_m + span / 2), dr = depth ? depth.row : 0, mid = [mid0[0] + front.n[0] * dr, mid0[1] + front.n[1] * dr], ry = units[0].group.rotation.y;
      const sign = signTex();
      fascia = new THREE.Mesh(new THREE.BoxGeometry(span + 0.3, 0.34, 0.12), [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.5 })).concat([new THREE.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.4 }), new THREE.MeshStandardMaterial({ color: 0x15171b })]));
      fascia.position.copy(W(mid[0] + front.n[0] * 0.25, mid[1] + front.n[1] * 0.25, z0 + 2.12)); fascia.rotation.y = ry; root.add(fascia); // (a header standing on the top tier's roof, at the row's own face)
      const post = new THREE.Mesh(new THREE.BoxGeometry(span + 0.3, 0.12, 0.36), fascia.material[0]); post.position.copy(W(mid[0] + front.n[0] * 0.2, mid[1] + front.n[1] * 0.2, z0 + 1.92)); post.rotation.y = ry; root.add(post);
      const under = new THREE.Mesh(new THREE.BoxGeometry(span + 0.3, 0.02, 0.5), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff1dc, emissiveIntensity: 0.8 }));
      under.position.copy(W(mid[0] + front.n[0] * 0.36, mid[1] + front.n[1] * 0.36, z0 + 1.945)); under.rotation.y = ry; root.add(under);
      pool = new THREE.Mesh(new THREE.PlaneGeometry(span + 1.6, 2.6), new THREE.MeshBasicMaterial({ map: poolTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffe7c4, opacity: 0 }));
      pool.rotation.set(-Math.PI / 2, 0, ry); pool.position.copy(W(mid[0] + front.n[0] * 1.1, mid[1] + front.n[1] * 1.1, z0 + 0.025)); pool.renderOrder = 1; root.add(pool);
      OEGacha.merge(root); // (a dozen machines in a few draws: a phone draws this front from the Scramble)
      root.traverse(m => { if (m.isMesh && m.name !== 'gacha_row') m.castShadow = false; });
      // the game centre's door, further up the front
      if (arcade && places.centre) { const a0 = front.at(places.centre.door_m), dd = depth ? depth.door : 0, at = [a0[0] + front.n[0] * dd, a0[1] + front.n[1] * dd], zd = floorZ(at[0] + front.n[0] * 0.6, at[1] + front.n[1] * 0.6); arcade.exterior(root, at, front.n, front.d, zd == null ? z0 : zd, W); }
      o.scene.add(root);
      if (o.compile) o.compile(root);
      return true;
    }
    function signTex() {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 96;
      const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 1024, 0);
      gr.addColorStop(0, '#1d3b8c'); gr.addColorStop(0.5, '#3a2a7a'); gr.addColorStop(1, '#7d1f3c'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 96);
      g.fillStyle = '#fff4dc'; g.textBaseline = 'middle';
      g.font = '700 50px "Hiragino Sans","Noto Sans JP","Yu Gothic",sans-serif'; g.fillText('カプセルトイ', 30, 50);
      g.font = '600 28px "Zalando Sans Expanded","Michroma","Public Sans",sans-serif'; g.textAlign = 'right'; g.fillStyle = '#f2c230'; g.fillText('CAPSULE TOYS · 300円', 994, 50);
      const tx = new THREE.CanvasTexture(c); if ('colorSpace' in tx) tx.colorSpace = THREE.SRGBColorSpace; else tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 4;
      return tx;
    }
    function poolTex() {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128;
      const g = c.getContext('2d'), gr = g.createRadialGradient(128, 30, 4, 128, 30, 150);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
      return new THREE.CanvasTexture(c);
    }
    function letGo() {
      if (!root) return;
      if (play) stop(true);
      root.traverse(m => { if (m.isMesh) { m.geometry.dispose(); for (const q of [].concat(m.material)) { if (q.map && q.map.isCanvasTexture) q.map.dispose(); } } });
      if (arcade) arcade.letGo();
      o.scene.remove(root); root = null; units = []; fascia = pool = null;
    }

    // ------------------------------------------------------------------ the studio: the reveal drawn over the frame
    let studio = null;
    function studioMake() {
      if (studio) return studio;
      const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.01, 10);
      s.add(new THREE.HemisphereLight(0xfff3e4, 0x2a3040, 1.5));
      const key = new THREE.DirectionalLight(0xfff0dc, 2.6); key.position.set(0.5, 0.8, 0.7); s.add(key);
      const rim = new THREE.DirectionalLight(0x9ec4ff, 1.6); rim.position.set(-0.7, 0.4, -0.6); s.add(rim);
      // the frame behind dimmed towards its edges: a plane filling the view, drawn first
      const vc = document.createElement('canvas'); vc.width = vc.height = 256;
      const vg = vc.getContext('2d'), gr = vg.createRadialGradient(128, 118, 20, 128, 128, 190);
      gr.addColorStop(0, 'rgba(6,10,18,0.66)'); gr.addColorStop(0.6, 'rgba(5,8,14,0.82)'); gr.addColorStop(1, 'rgba(3,5,9,0.95)'); vg.fillStyle = gr; vg.fillRect(0, 0, 256, 256);
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(vc), transparent: true, depthWrite: false, depthTest: false, opacity: 0 }));
      veil.position.z = -1; veil.renderOrder = -10; veil.frustumCulled = false; s.add(veil);
      // a soft warm light behind the miniature, as a shop's display case has (gold for the rare one)
      const hc = document.createElement('canvas'); hc.width = hc.height = 128;
      const hg = hc.getContext('2d'), hr = hg.createRadialGradient(64, 64, 2, 64, 64, 64);
      hr.addColorStop(0, 'rgba(255,214,160,0.55)'); hr.addColorStop(0.5, 'rgba(255,176,102,0.16)'); hr.addColorStop(1, 'rgba(255,176,102,0)'); hg.fillStyle = hr; hg.fillRect(0, 0, 128, 128);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      halo.renderOrder = -5; s.add(halo);
      const spin = new THREE.Group(); s.add(spin);
      return (studio = { s, cam, veil, halo, spin, held: null, mini: null });
    }

    // ------------------------------------------------------------------ the overlay: words and buttons while you play
    function uiMake() {
      if (ui) return ui;
      const el = document.createElement('div');
      el.className = 'g-pastime'; el.id = 'g-pastime'; el.hidden = true;
      el.innerHTML = `
        <div class="gp-crank" id="gp-crank" aria-hidden="true"><i></i><b></b></div>
        <div class="g-hud gp-bar" role="group">
          <div class="gp-head"><span class="eyebrow" id="gp-series"></span><span class="mono gp-count" id="gp-count"></span></div>
          <p class="gp-say" id="gp-say" aria-live="polite"></p>
          <div class="gp-turn" id="gp-turn"><i id="gp-turn-k"></i></div>
          <div class="gph-actions gp-acts" id="gp-acts"></div>
        </div>
        <div class="gp-card" id="gp-card" hidden>
          <span class="gp-badge" id="gp-badge"></span>
          <span class="eyebrow" id="gp-no"></span>
          <h3 id="gp-name"></h3>
          <p id="gp-note"></p>
        </div>
        <div class="gp-fade" id="gp-fade"></div>
        <div class="g-hud gp-coll" id="gp-coll" hidden role="dialog" aria-modal="true">
          <div class="gp-coll-head"><span class="eyebrow" id="gp-coll-eb"></span><h3 id="gp-coll-t"></h3><span class="mono" id="gp-coll-n"></span><button class="btn" id="gp-coll-x"></button></div>
          <div class="gp-sets" id="gp-sets"></div>
        </div>`;
      o.stage.appendChild(el);
      const $ = id => el.querySelector('#' + id);
      ui = { el, $, crank: $('gp-crank'), acts: $('gp-acts'), fade: $('gp-fade') };
      // the crank, dragged round on a phone or with the mouse: only clockwise turns it (the ratchet holds it the other way)
      let last = null;
      const at = e => { const r = ui.crank.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
      ui.crank.addEventListener('pointerdown', e => { if (!play || play.phase !== 'crank') return; last = at(e); ui.crank.setPointerCapture(e.pointerId); A.start && A.start(); e.preventDefault(); });
      ui.crank.addEventListener('pointermove', e => {
        if (last == null || !play || play.phase !== 'crank') return;
        const a = at(e); let d = a - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
        last = a; if (d > 0) play.push += Math.min(d, 0.9);
      });
      for (const ev of ['pointerup', 'pointercancel']) ui.crank.addEventListener(ev, () => { last = null; });
      $('gp-coll-x').addEventListener('click', () => collection(false));
      return ui;
    }
    function buttons(list) {
      uiMake();
      ui.acts.innerHTML = '';
      for (const b of list) {
        const e = document.createElement('button');
        e.className = b.primary ? 'btn primary' : 'btn'; e.innerHTML = b.label + (b.key && !o.touch ? ` <kbd>${b.key}</kbd>` : '');
        if (b.act) e.addEventListener('click', ev => { ev.stopPropagation(); A.start && A.start(); b.act(); });
        if (b.hold) { // (held: the crank turned for you, as a key held turns it; or a crane's button, held as long as it moves)
          const set = v => { if (typeof b.hold === 'string') { if (arcade) arcade.hold(b.hold, v); } else if (play) play.held = v; };
          e.addEventListener('pointerdown', ev => { A.start && A.start(); set(true); e.setPointerCapture(ev.pointerId); });
          for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(ev, () => set(false));
          e.classList.add('gp-hold');
        }
        ui.acts.appendChild(e);
      }
      ui.keys = list;
    }
    function say(text) { uiMake(); ui.$('gp-say').textContent = text; }

    // ------------------------------------------------------------------ the play
    const unitFront = u => [u.x + front.n[0] * 0.2, u.y + front.n[1] * 0.2];
    function near(x, y, z) {
      if (!root || play || collOpen) return null;
      let best = null, bd = 1.5;
      for (const u of units) {
        if (u.tier !== 0) continue;
        const f = unitFront(u), d = Math.hypot(f[0] - x, f[1] - y);
        const facing = (x - u.x) * front.n[0] + (y - u.y) * front.n[1];
        if (d < bd && facing > 0 && Math.abs(z - (u.z - 0.12)) < 1.2) { bd = d; best = u; }
      }
      return best;
    }
    function action() {
      if (!o.isWalk() || player.mode !== 'foot') return null;
      if (konbini && !play && !collOpen && !roomOn() && konbini.near(player.x, player.y, player.z)) return { key: 'E', walk: true, text: OEI18n.t('konbini.act.enter'), act: () => konbini.enter() };
      if (konbini && !play && !collOpen && !roomOn() && konbini.nearStaff(player.x, player.y, player.z)) return { key: 'E', walk: true, text: OEI18n.t('shift.act.in'), act: () => konbini.clockIn() };
      { const v = vending && !play && !collOpen && !roomOn() && !vending.on ? vending.action() : null; if (v) return v; }
      if (arcade && !play && !collOpen && arcade.near(player.x, player.y, player.z)) return { key: 'E', walk: true, text: OEI18n.t('arcade.act.enter'), act: () => arcade.enter() };
      if (!play && !collOpen) for (const q of sites) if (q.root && !roomOn() && q.mod.near(player.x, player.y, player.z)) return { key: 'E', walk: true, text: q.id === 'karaoke' ? OEI18n.t('karaoke.act.enter', { price: `¥${q.mod.price}` }) : q.id === 'bar' ? OEI18n.t('bar.act.enter') : q.id === 'live' ? OEI18n.t(window.OEPerform && OEPerform.book().live.invited ? 'live.act.enter' : 'live.act.look') : OEI18n.t('ramen.act.enter'), act: () => q.mod.enter() };
      const u = near(player.x, player.y, player.z);
      if (!u) return null;
      return { key: 'E', walk: true, text: OEI18n.t('gacha.act.play', { series: OEI18n.t(`dyn.gacha.series.${u.series.id}`), price: `¥${u.series.price}` }), act: () => start(u) };
    }
    function start(u) {
      if (play) return;
      const from = { pos: o.camera.position.clone(), look: o.look().clone() };
      const f = unitFront(u), sx = f[0] + front.n[0] * 0.42, sy = f[1] + front.n[1] * 0.42;
      Object.assign(player, { x: sx, y: sy, h: front.h, speed: 0 });
      play = { u, phase: 'in', t: 0, from, push: 0, held: false, ang: 0, teeth: 0, cap: null, kind: null }; shotNow = null;
      if (o.keysClear) o.keysClear();
      uiMake(); ui.el.hidden = false; o.stage.classList.add('pastime');
      ui.$('gp-series').textContent = `${OEI18n.t(`dyn.gacha.series.${u.series.id}`)} · ¥${u.series.price}`;
      ui.$('gp-card').hidden = true;
      count();
      pay(u);
    }
    function count() { const s = play.u.series, n = s.kinds.filter(k => book.have[k]).length; ui.$('gp-count').textContent = OEI18n.t('gacha.count', { n, of: s.kinds.length }); }
    // the coins: from the walk's purse (purse.js), coins only, as the street's machines take; its balance shown while you play
    function pay(u) {
      if (!coins(u.series.price, 'gacha')) { say(OEI18n.t('gacha.say.short', { price: `¥${u.series.price}` })); buttons([{ label: OEI18n.t('gacha.btn.leave'), key: 'Esc', act: () => stop() }]); play.phase = 'broke'; ui.crank.hidden = true; return false; }
      [0, 0.16, 0.3].forEach((d, i) => setTimeout(() => A.toy && A.toy('coin', 1 + i * 0.03), 250 + d * 1000));
      play.phase = 'in'; play.t = 0;
      say((o.touch ? OEI18n.t('gacha.say.turn_touch') : OEI18n.t('gacha.say.turn')));
      buttons([{ label: OEI18n.t('gacha.btn.turn'), key: 'E', primary: true, hold: true, act: () => {} }, { label: OEI18n.t('gacha.btn.collection'), key: 'C', act: () => collection(true) }, { label: OEI18n.t('gacha.btn.leave'), key: 'Esc', act: () => stop() }]);
      return true;
    }
    // a price paid in coins from the walk's purse, or not: the purse's plate shows what is left (a page with no purse plays free)
    function coins(y, what) {
      const P = o.purse && o.purse();
      if (!P) return true;
      P.show({ which: 'cash' });
      return P.spend(y, what, { by: 'cash' }).ok;
    }
    function crankTo(a) {
      const p = play, before = Math.floor(p.ang / TOOTH);
      p.ang = Math.min(TURN, a);
      const after = Math.floor(p.ang / TOOTH);
      for (let i = before; i < after; i++) if (A.toy) A.toy('ratchet', 0.94 + ((i * 7) % 5) * 0.03);
      p.u.crank.rotation.z = -p.ang;
      ui.$('gp-turn-k').style.transform = `scaleX(${p.ang / TURN})`;
      ui.crank.querySelector('b').style.transform = `rotate(${p.ang}rad)`;
      if (p.ang >= TURN) { if (A.toy) A.toy('catch'); release(); }
    }
    function release() {
      const p = play, ser = p.u.series;
      p.kind = OEGacha.draw(ser);
      const c = OEGacha.capsule(ser.caps[Math.floor(Math.random() * ser.caps.length)]);
      c.group.position.set(-0.02, 0.24, 0.06); c.group.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      p.u.group.add(c.group);
      p.cap = Object.assign(c, { vy: 0, vz: 0, y: 0.24, z: 0.06, bounced: 0, rolled: false });
      p.phase = 'drop'; p.t = 0;
      say(''); buttons([]);
      setTimeout(() => A.toy && A.toy('clunk', 1), 260);
    }
    function take() {
      const p = play; if (!p || p.phase !== 'wait') return;
      p.phase = 'take'; p.t = 0; if (A.toy) A.toy('flap');
      say(''); buttons([]);
      // the capsule from the chute into the studio before the lens, where it was on the screen
      const S = studioMake(), wp = new THREE.Vector3(); p.cap.group.getWorldPosition(wp);
      const v = wp.clone().applyMatrix4(o.camera.matrixWorldInverse);
      const held = OEGacha.capsule(p.cap.bottom.material.color.getHex());
      held.group.position.copy(v); held.group.rotation.copy(p.cap.group.rotation);
      S.s.add(held.group); S.held = Object.assign(held, { from: v.clone() });
      p.u.group.remove(p.cap.group); p.cap.group.traverse(m => m.isMesh && m.geometry.dispose());
      const m = OEGacha.mini(p.kind); m.visible = false; S.spin.add(m); S.mini = m;
      if (o.renderer && S.s) try { o.renderer.compile(S.s, S.cam); } catch (e) { /* compiled as it is drawn */ }
    }
    function result() {
      const p = play, k = p.kind, ser = p.u.series, had = book.have[k] || 0;
      book.have[k] = had + 1; book.turns++; if (!had) book.first[k] = new Date().toISOString().slice(0, 10);
      const done = ser.kinds.every(x => book.have[x]) && !book.done[ser.id];
      if (done) book.done[ser.id] = new Date().toISOString().slice(0, 10);
      save();
      const rare = k === ser.rare;
      if (A.toy) A.toy(done ? 'set' : rare && !had ? 'rare' : had ? 'again' : 'new');
      const c = ui.$('gp-card');
      c.hidden = false; c.classList.toggle('rare', rare); c.classList.toggle('dup', !!had);
      ui.$('gp-badge').textContent = done ? OEI18n.t('gacha.badge.set') : had ? OEI18n.t('gacha.badge.again', { n: had + 1 }) : rare ? OEI18n.t('gacha.badge.rare') : OEI18n.t('gacha.badge.new');
      ui.$('gp-no').textContent = `${OEI18n.t(`dyn.gacha.series.${ser.id}`)} · ${String(ser.kinds.indexOf(k) + 1).padStart(2, '0')} / ${String(ser.kinds.length).padStart(2, '0')}`;
      ui.$('gp-name').textContent = OEI18n.t(`dyn.gacha.kind.${k}`);
      ui.$('gp-note').textContent = OEI18n.t(`dyn.gacha.note.${k}`);
      count();
      say(done ? OEI18n.t('gacha.say.set', { series: OEI18n.t(`dyn.gacha.series.${ser.id}`) }) : '');
      buttons([{ label: OEI18n.t('gacha.btn.again', { price: `¥${ser.price}` }), key: 'E', primary: true, act: again }, { label: OEI18n.t('gacha.btn.collection'), key: 'C', act: () => collection(true) }, { label: OEI18n.t('gacha.btn.done'), key: 'Esc', act: () => stop() }]);
      p.phase = 'show'; p.t = 0;
    }
    function clearStudio() {
      const S = studio; if (!S) return;
      for (const g of [S.held && S.held.group, S.mini]) if (g) { g.parent && g.parent.remove(g); g.traverse(m => m.isMesh && m.geometry.dispose()); }
      S.held = S.mini = null; S.spin.rotation.set(0, 0, 0); S.halo.material.opacity = 0;
    }
    function again() {
      const p = play; if (!p) return;
      clearStudio();
      ui.$('gp-card').hidden = true;
      p.ang = 0; p.push = 0; p.u.crank.rotation.z = 0; ui.$('gp-turn-k').style.transform = 'scaleX(0)';
      p.u.flap.rotation.x = 0;
      // (another turn only if it was paid: short of coins, the machine stays as it is and says so, pay above. Again set
      // the crank going whatever pay said, and a player with no coins turned it for nothing)
      if (!pay(p.u)) return;
      p.phase = 'crank'; p.t = 1; ui.crank.hidden = false;
    }
    function stop(now) {
      const p = play; if (!p) return;
      clearStudio();
      if (p.cap && p.cap.group.parent) { p.cap.group.parent.remove(p.cap.group); }
      p.u.crank.rotation.z = 0; p.u.flap.rotation.x = 0;
      play = null; held.clear();
      { const P = o.purse && o.purse(); if (P) P.hide(); }
      if (ui) { ui.el.hidden = true; ui.$('gp-card').hidden = true; }
      collection(false);
      o.stage.classList.remove('pastime');
      // (back a step from the machine, and the camera eased back to the street from where it is)
      const f = unitFront(p.u); Object.assign(player, { x: f[0] + front.n[0] * 0.75, y: f[1] + front.n[1] * 0.75 });
      if (!now && o.ended) o.ended({ pos: o.camera.position.clone(), look: shotNow ? shotNow.look.clone() : o.look().clone() });
    }

    // ------------------------------------------------------------------ the collection
    function collection(open) {
      uiMake();
      collOpen = !!open;
      const el = ui.$('gp-coll');
      el.hidden = !collOpen;
      ui.el.hidden = !(collOpen || play || roomOn() || (vending && vending.on));
      if (play && play.phase === 'show') ui.$('gp-card').hidden = collOpen; // (the card under the collection would show through its edge)
      if (!collOpen) return;
      if (!play) o.stage.classList.add('pastime');
      ui.$('gp-coll-eb').textContent = OEI18n.t('gacha.coll.eyebrow');
      ui.$('gp-coll-t').textContent = OEI18n.t('gacha.coll.title');
      const owned = OEGacha.KINDS.filter(k => book.have[k]).length;
      ui.$('gp-coll-n').textContent = OEI18n.t('gacha.coll.n', { n: owned, of: OEGacha.KINDS.length, turns: book.turns });
      ui.$('gp-coll-x').innerHTML = OEI18n.t('gacha.btn.close') + (o.touch ? '' : ' <kbd>Esc</kbd>');
      const sets = ui.$('gp-sets'); sets.innerHTML = '';
      for (const s of OEGacha.SERIES) {
        const n = s.kinds.filter(k => book.have[k]).length;
        const box = document.createElement('section'); box.className = 'gp-set' + (book.done[s.id] ? ' done' : '');
        box.innerHTML = `<header><b>${OEI18n.t(`dyn.gacha.series.${s.id}`)}</b><span class="jp">${OEI18n.t(`dyn.gacha.series.${s.id}.jp`)}</span><span class="mono">${n} / ${s.kinds.length}</span><i style="--k:${n / s.kinds.length}"></i>${book.done[s.id] ? `<em>${OEI18n.t('gacha.coll.complete')}</em>` : ''}</header><ol></ol>`;
        const ol = box.querySelector('ol');
        s.kinds.forEach((k, i) => {
          const have = book.have[k] || 0, li = document.createElement('li');
          li.className = (have ? 'have' : 'not') + (k === s.rare ? ' rare' : '');
          const img = OEGacha.shot(o.renderer, k, 160), c = document.createElement('canvas'); c.width = c.height = 160;
          const g = c.getContext('2d'); if (!have) g.filter = 'brightness(0) opacity(0.5)'; g.drawImage(img, 0, 0);
          li.appendChild(c);
          const cap = document.createElement('span'); cap.className = 'gp-cell';
          cap.innerHTML = `<span class="mono">${String(i + 1).padStart(2, '0')}</span><b>${have ? OEI18n.t(`dyn.gacha.kind.${k}`) : '？'}</b>${have > 1 ? `<span class="mono">×${have}</span>` : ''}`;
          li.appendChild(cap);
          if (have) li.title = OEI18n.t(`dyn.gacha.note.${k}`);
          ol.appendChild(li);
        });
        sets.appendChild(box);
      }
    }

    // ------------------------------------------------------------------ keys while you play (the game hands them over)
    const held = new Set();
    function key(code, down) {
      if (arcade && arcade.on) return arcade.key(code, down);
      if (konbini && konbini.on) return konbini.key(code, down);
      if (vending && vending.on) return vending.key(code, down);
      { const r = roomOn(); if (r) { const h = r.key(code, down); if (h === false && down && (r === busk || r === live)) { barKey(code); return true; } return h; } }
      if (down) held.add(code); else held.delete(code);
      if (!down) { if (code === 'KeyE' || code === 'Space') { if (play) play.held = false; } return true; }
      if (collOpen) { if (code === 'Escape' || code === 'KeyC') collection(false); return true; }
      if (!play) return false;
      if (code === 'Escape') { stop(); return true; }
      if (code === 'KeyC') { collection(true); return true; }
      if (play.phase === 'crank' || play.phase === 'in') { if (code === 'KeyE' || code === 'Space' || code === 'Enter') play.held = true; return true; }
      if (play.phase === 'wait' && (code === 'KeyE' || code === 'Space' || code === 'Enter')) { take(); return true; }
      if (play.phase === 'show' && (code === 'KeyE' || code === 'Enter')) { again(); return true; }
      return true;
    }
    function tap() { if (play && play.phase === 'wait') take(); }

    // ------------------------------------------------------------------ each frame
    let shotNow = null;
    function update(dt) {
      const walk = o.isWalk();
      if (!walk) { if (busk) busk.letGo(); if (root) letGo(); if (vending) vending.letGo('the walk ended'); if (shopRoot) shopLetGo(); for (const q of sites) siteGo(q); return; }
      if (!places && !pending && !failed) fetchPlaces();
      if (!shops && !shopsPending) fetchShops();
      if (places) sitesTick(dt, 1 - (o.daylight ? o.daylight() : 0));
      if (busk) busk.update(dt);
      { // the machines and the shop (docs/PURSE.md): built as you come near, glowing as the evening darkens
        const nk = 1 - (o.daylight ? o.daylight() : 0);
        if (vending) vending.update(dt, nk);
        if (konbini && shopSite) {
          const ds = Math.hypot(player.x - shopSite.at[0], player.y - shopSite.at[1]), L = (shops && shops.load_m) || 90;
          if (!shopRoot && ds < L && (shopRetry -= dt) <= 0) shopBuild(); else if (shopRoot && ds > L * 1.5) shopLetGo();
          if (shopRoot || konbini.on) konbini.update(dt, nk);
        }
      }
      if (!front) return;
      const d = Math.hypot(player.x - front.mid[0], player.y - front.mid[1]);
      if (!root && d < places.load_m) build();
      else if (root && d > places.load_m * 1.5 && !play) letGo();
      if (!root) return;
      // the glow of the cards and the sign, and the pool of light, as the evening darkens
      const night = 1 - (o.daylight ? o.daylight() : 0);
      for (const u of units) u.card.emissiveIntensity = 0.12 + night * 0.75;
      OEGacha.lit(0.08 + night * 0.55);
      if (fascia) fascia.material[4].emissiveIntensity = 0.35 + night * 1.0;
      if (pool) pool.material.opacity = night * 0.35;
      if (arcade) arcade.update(dt, night);
      // nobody walks into the machines: you, kept in front of their row
      if (!play && player.mode === 'foot') {
        for (const u of units) {
          if (u.tier) continue;
          const rx = player.x - u.x, ry = player.y - u.y, along = rx * front.d[0] + ry * front.d[1], out = rx * front.n[0] + ry * front.n[1];
          if (Math.abs(along) < 0.22 + 0.25 && out < 0.2 + 0.28 && out > -0.4) { const push = 0.48 - out; player.x += front.n[0] * push; player.y += front.n[1] * push; }
        }
      }
      if (!play) return;
      const p = play; p.t += dt;
      if (p.phase === 'in' && p.t > 0.9) p.phase = 'crank';
      if (p.phase === 'crank' || p.phase === 'in') {
        const want = (p.held || held.has('KeyE') || held.has('Space')) ? 2.4 * Math.PI * dt : 0;
        if (p.phase === 'crank' && (want || p.push)) { crankTo(p.ang + want + p.push); p.push = 0; }
      }
      if (p.phase === 'drop' && p.cap) { // the capsule's fall down the chute: gravity, two bounces, a roll to the flap
        const c = p.cap, floor = 0.03 + c.R;
        c.vy -= 9.8 * dt; c.y += c.vy * dt;
        if (c.y < floor) { c.y = floor; if (c.bounced < 2 && c.vy < -0.3) { c.vy = -c.vy * 0.32; c.bounced++; if (A.toy) A.toy('clunk', 0.5 / c.bounced); } else c.vy = 0; if (!c.rolled) { c.vz = 0.55; c.rolled = true; if (A.toy) A.toy('roll', 0.8); } }
        if (c.rolled) { c.z = Math.min(0.183, c.z + c.vz * dt); c.vz *= Math.pow(0.25, dt); c.group.rotation.x += c.vz * dt / c.R; }
        c.group.position.set(-0.02, c.y, c.z);
        p.u.flap.rotation.x = c.z > 0.178 ? -0.18 * Math.max(0, 1 - (p.t - 0.9) * 2) : 0;
        if (p.t > 1.5) { p.phase = 'wait'; p.t = 0; say((o.touch ? OEI18n.t('gacha.say.take_touch') : OEI18n.t('gacha.say.take'))); buttons([{ label: OEI18n.t('gacha.btn.take'), key: 'E', primary: true, act: take }]); }
      }
      if (p.phase === 'take') {
        const S = studio, h = S.held, k = ease(p.t / 0.7);
        p.u.flap.rotation.x = -1.1 * Math.sin(Math.min(1, p.t / 0.7) * Math.PI);
        h.group.position.lerpVectors(h.from, new THREE.Vector3(0, -0.005, -0.2), k);
        h.group.rotation.x *= Math.pow(0.02, dt); h.group.rotation.z *= Math.pow(0.02, dt); h.group.rotation.y += dt * 1.5;
        S.veil.material.opacity = k;
        if (p.t > 0.8) { p.phase = 'twist'; p.t = 0; if (A.toy) A.toy('twist'); }
      }
      if (p.phase === 'twist') {
        const h = studio.held;
        h.top.rotation.y = -smooth(p.t / 0.45) * 2.2;
        h.group.rotation.set(0, h.group.rotation.y, 0);
        if (p.t > 0.5) { p.phase = 'pop'; p.t = 0; if (A.toy) A.toy('pop'); studio.mini.visible = true; }
      }
      if (p.phase === 'pop' || p.phase === 'show') {
        const S = studio, h = S.held, k = ease(p.t / 0.8), m = S.mini;
        if (h) {
          h.top.position.set(0.02 * k, 0.07 * k, -0.02 * k); h.top.rotation.z = 0.9 * k; h.top.material.opacity = 0.32 * (1 - k);
          h.bottom.position.y = h.band.position.y = -0.09 * k; h.bottom.material.transparent = true; h.bottom.material.opacity = h.band.material.opacity = 1 - k;
        }
        const mh = m.userData.h, dist = 0.13 + mh * 0.9;
        S.spin.position.set(0, -mh * 0.5 + 0.004, -dist);
        S.halo.position.set(0, 0, -dist - 0.06); S.halo.scale.setScalar(0.16 + mh * 2); S.halo.material.opacity = k; S.halo.material.color.setHex(m.userData.rare ? 0xffe08a : 0xffffff);
        m.scale.setScalar(0.01 * (0.45 + 0.55 * k));
        S.spin.rotation.y += dt * (p.phase === 'show' ? 0.6 : 2.4 * (1 - k) + 0.6);
        S.spin.rotation.x = 0.18;
        if (p.phase === 'pop' && p.t > 0.9) { if (h) { h.group.parent.remove(h.group); S.held = null; } result(); }
      }
      if (ui) ui.crank.hidden = !(p.phase === 'crank' || p.phase === 'in');
    }

    // the shot while you play: crouched before the machine, the crank and the window in the frame; down to the chute for
    // the capsule; eased in from wherever the camera was
    function camera(dt, aspect) {
      if (busk && busk.on) return busk.camera(dt, aspect);
      { const r = roomOn(); if (r && r !== arcade && r !== konbini) { // (the karaoke box's or the ramen shop's door, going in or coming out, as the game centre's below)
        const S = r.street(); if (!S) return null;
        const tgt = (r.streetShot && r.streetShot(W)) || { pos: W(S.at[0] + S.n[0] * 3.0, S.at[1] + S.n[1] * 3.0, S.z + 1.65), look: W(S.at[0], S.at[1], S.z + 1.5) }; // (a lane too narrow to step back in: the room's own shot along it)
        if (!roomShot) roomShot = { pos: (roomFrom ? roomFrom.pos : tgt.pos).clone(), look: (roomFrom ? roomFrom.look : tgt.look).clone() };
        const k = Math.min(1, dt * 4); roomShot.pos.lerp(tgt.pos, k); roomShot.look.lerp(tgt.look, k);
        return { pos: roomShot.pos, look: roomShot.look, fov: 50, near: 0.1, me: false };
      } }
      if (vending && vending.on) return vending.camera(dt, aspect);
      const R = roomOn();
      if (R) { // (going in or coming out: the door, from a step back; in the room the street is not drawn)
        const S = R.street(); if (!S) return null;
        const tgt = { pos: W(S.at[0] + S.n[0] * 3.2, S.at[1] + S.n[1] * 3.2, S.z + 1.7), look: W(S.at[0], S.at[1], S.z + 1.3) };
        if (!arcadeShot) arcadeShot = { pos: (arcadeFrom ? arcadeFrom.pos : tgt.pos).clone(), look: (arcadeFrom ? arcadeFrom.look : tgt.look).clone() };
        const k = Math.min(1, dt * 4); arcadeShot.pos.lerp(tgt.pos, k); arcadeShot.look.lerp(tgt.look, k);
        return { pos: arcadeShot.pos, look: arcadeShot.look, fov: 50, near: 0.1, me: false };
      }
      if (!play) return null;
      const p = play, u = p.u, f = unitFront(u), n = front.n;
      // (the whole machine in the frame, its card, its crank and its chute, a little from the right as you crouch to it; for
      // the capsule, down and in to the flap. A phone held upright: further back, its narrow frame the machine's height)
      const low = p.phase === 'drop' || p.phase === 'wait' || p.phase === 'take', tall = aspect < 1;
      const back = low ? (tall ? 0.55 : 0.4) : (tall ? 1.55 : 1.12), side = low ? 0.05 : 0.16, eyeZ = u.z + (low ? 0.38 : tall ? 0.62 : 0.7);
      const tgt = { pos: W(f[0] + n[0] * back + front.d[0] * side, f[1] + n[1] * back + front.d[1] * side, eyeZ), look: W(u.x + n[0] * 0.15, u.y + n[1] * 0.15, u.z + (low ? 0.07 : 0.36)) };
      if (!shotNow) shotNow = { pos: p.from.pos.clone(), look: p.from.look.clone() };
      const k = p.phase === 'in' ? smooth(p.t / 0.9) : Math.min(1, dt * 5);
      if (p.phase === 'in') { shotNow.pos.lerpVectors(p.from.pos, tgt.pos, k); shotNow.look.lerpVectors(p.from.look, tgt.look, k); }
      else { shotNow.pos.lerp(tgt.pos, k); shotNow.look.lerp(tgt.look, k); }
      return { pos: shotNow.pos, look: shotNow.look, fov: aspect < 1 ? 52 : 44, near: 0.05, me: p.phase === 'in' && p.t < 0.45 };
    }
    // after the frame: the studio, drawn over it with the frame's projection (its own lights, its own little scene)
    function overlay(renderer, cam) {
      if (arcade && arcade.on) { arcade.overlay(renderer, cam); return; }
      if (konbini && konbini.on) { konbini.overlay(renderer, cam); return; }
      if (busk && busk.on) { busk.overlay(renderer, cam); return; }
      { const r = roomOn(); if (r) { r.overlay(renderer, cam); return; } }
      if (!play || !studio || !(studio.held || studio.mini) || studio.veil.material.opacity <= 0) return;
      const S = studio;
      S.cam.fov = cam.fov; S.cam.aspect = cam.aspect; S.cam.near = 0.01; S.cam.far = 10; S.cam.updateProjectionMatrix();
      const h = Math.tan(cam.fov * Math.PI / 360); S.veil.scale.set(h * cam.aspect * 1.02, h * 1.02, 1);
      const was = renderer.autoClear; renderer.autoClear = false;
      renderer.clearDepth(); renderer.render(S.s, S.cam);
      renderer.autoClear = was;
    }
    return {
      update, action, camera, buskAction: () => (o.isWalk() && busk && !play && !collOpen && !roomOn() ? busk.action() : null), // (asked last of the walk's offers, game.js: a busk never takes the press of something else there)
      overlay, key, tap, collection,
      get on() { return !!play || collOpen || !!roomOn() || !!(vending && vending.on); }, get covers() { const r = roomOn(); return !!(r && r.covers); }, arcade, vending, konbini, karaoke, ramen, bar, live, busk, get shops() { return shops; }, sites: () => sites.map(q => ({ id: q.id, built: !!q.root, at: q.front && q.front.at, n: q.front && q.front.n, d: q.front && q.front.d, z: q.z })),
      get music() { return !!(karaoke && karaoke.song && karaoke.song.audio === 'tune'); }, get playing() { return play ? play.phase : null; }, get loaded() { return !!root; }, get places() { return places; },
      get book() { return book; }, get depth() { return depth; }, units: () => units, front: () => front, start, take, stop, crankTo: a => play && crankTo(a),
    };
  }
  return { create };
})();
