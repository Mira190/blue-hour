// walkwire.js: a part of the game cut out of game.js (tools/cut.js; docs/SEAMS.md, "The cut of game.js").
// `g` is the rest of the game, by name. What this part asks of it:
//   $, A, CR, EP0, G, H, KEEP, PLAYER_LOOKS, QC, S, U, W, WALK_INTRO, Wd, air, bike, bikeOn, blendFrom, bringCar,
//   cam, camera, carAim, carBoxes, cars, chute, cine, cityId, clock, clockT, closeup, crowd, dlg, doorAt, driveTo,
//   driverStep, farePlaces, fareRoute, fares, finds, fmtMin, gamepad, garageHere, happen, heli, heliLeft, inRoad,
//   junctions, k, keepSign, kerbNear, koban, lib, locals, loose, makeRig, markV, marks, menuSync, msteer, myCar,
//   nav, on, parkTitle, phone, phoneShow, photo, photoMode, player, playing, posts, presetTime, purseOf, pursuit,
//   radio, realCast, reduced, regulars, replay, rideCar, rideGuard, rideSeat, roadNet, roads, save, sees, setClock,
//   sexOf, show, site, stage, stageH, stageW, startWalk, story, storyFigure, taken, talkLine, toggleMenu, tonight,
//   touch, trainNext, trains, uiOpen, vlib, voice, waitRun, walk, walkDate, walkDress, walkFilmReady, walkHour,
//   walkLeft, walkPlace, walkTalk, walkUi, walkWas, walkWhere, wardrobe, wardrobeAhead, wardrobeMake, warmFor, ways,
//   weather, whoGate, whoSync, world
// and what it gives back:
//   
'use strict';
window.OEGameWalkWire = function (g) {
  if (g.story && window.OEWalk) {
    g.walkUi = OEWalk.create({ stage: g.stage, touch: g.touch, mouseSteer: () => !!(g.msteer && g.msteer.enabled), place: g.walkPlace, date: g.walkDate(), hourAt: g.walkHour, fmt: g.fmtMin, whoGate: () => g.whoGate(),
      preview: sp => { if (!g.walkWas) g.walkWas = { w: g.weather ? g.weather.state.mode : null }; g.walkDress(sp); g.walkFilmReady(); g.wardrobeAhead(); },
      restore: () => { g.story.dress(); if (g.weather && g.walkWas && g.walkWas.w) g.weather.set(g.walkWas.w, { now: true }); g.walkWas = null; },
      start: g.startWalk,
      saved: () => (g.walkTalk ? g.walkTalk.saved() : null) || (g.walkLeft ? { title: OEI18n.t('game.walk.title'), who: '', goal: OEI18n.t('game.walk.where_you_were', { time: g.fmtMin(g.walkLeft.min) }), told: 0, of: g.walkLeft.of } : null), // (the walk kept in this browser, or put away on this page, for the title's Continue)
      // New walk (walk.js): the walk's stories forgotten and the office's call to come again, the views and their
      // photographs kept. On the title (a fresh page's, or one come back to in place), the walk sets out from here as a
      // first visit; from a walk out on the street, the walk is put away in place as the menu's Title screen puts it
      // (parkTitle) and its step opened; only where that cannot be, the page opens again on the title's walk step (bh-walk-anew)
      anew: sp => { // (sp: a new walk's hour and sky, chosen with Set out, begun at once wherever it lands; none: the menu's New walk, its step opened)
        if (g.walkTalk) g.walkTalk.clear();
        if (g.koban) g.koban.clear();
        if (g.taken) g.taken.clear();
        if (g.voice) g.voice.clear();
        if (g.fares) g.fares.clear();
        if (g.pursuit) g.pursuit.clear();
        g.walkLeft = null;
        try { localStorage.removeItem(g.WALK_INTRO); } catch (e) { /* storage blocked */ }
        if (!g.playing) return true;
        if (g.walk && g.parkTitle()) { setTimeout(() => (sp ? g.walkUi.setOutNew(sp) : g.walkUi.open(true)), 0); return false; } // (out on the street: put away in place and the walk's step opened, as a first visit's; the page load where it cannot be)
        try { sessionStorage.setItem('bh-title-auto', '1'); sessionStorage.setItem('bh-walk-anew', sp ? JSON.stringify(sp) : '1'); } catch (e) { /* storage blocked: the title on its press */ }
        const u = new URL(location.href); u.searchParams.delete('walk'); u.searchParams.delete('overture'); u.hash = '';
        document.documentElement.classList.add('bh-leave');
        setTimeout(() => { if (u.toString() === location.href.replace(/#$/, '')) location.reload(); else location.href = u.toString(); }, g.reduced ? 0 : 240);
        return false;
      },
      clock: () => ({ m: g.clock.m, d: g.clock.d, min: g.clock.min }),
      sky: () => (g.weather ? g.weather.state.kind : 'clear'),
      where: () => g.walkWhere(),
      key: k => (g.gamepad ? g.gamepad.label(k) : k),
      menu: () => g.toggleMenu(), photo: () => g.photoMode(true), book: g.finds ? () => g.finds.open() : null, replay: () => g.replay.open(), phone: g.voice || window.OEVoice ? () => g.phoneShow(g.phone.el.hidden ? undefined : false) : null,
      // (from the walk's menu: one of its hours, one of its skies, or any minute of the same evening)
      dress: sp => { if (sp.t === 'live') g.presetTime('live'); else if (sp.t) { const [m, d] = g.walkDate(); g.setClock(g.clock.y, m, d, g.walkHour(sp.t)); } else if (sp.min != null) g.setClock(g.clock.y, g.clock.m, g.clock.d, sp.min); if (sp.w && g.weather) g.weather.set(sp.w, { now: true }); if (g.walk) Object.assign(g.walk, sp.t ? { t: sp.t } : sp.w ? { w: sp.w } : { t: 'any' }); g.menuSync(); },
      car: () => g.bringCar(), // (your car to the kerb nearest you: C, or the corner's button)
      errand: () => (g.walkTalk ? g.walkTalk.errand() : null), // (what someone on the walk asked of you, and the metres to it)
      carAim: () => g.carAim(), // (your car, once called and until you reach it: the way to it, its own line in the corner)
      yaw: () => (g.player.mode !== 'heli' ? g.cam.yaw : g.cam.mode === 'bird' ? g.heli.st.h : g.cam.mode === 'cockpit' ? g.heli.st.h - g.cam.lookYaw : g.cam.yaw), // (the way the view looks, for the corner's arrow: as the minimap turns)
      ride: () => (g.player.mode === 'car' && g.myCar ? { mode: 'car', kmh: g.myCar.D.st.speed * 3.6 }
        : g.player.mode === 'heli' ? { mode: 'heli', kmh: g.heli.st.speed * 3.6, up: Math.max(0, g.heli.st.z - g.nav.groundBelow(g.heli.st.x, g.heli.st.y, g.heli.st.z)), rotor: g.heli.st.rotor }
          : { mode: g.waitRun && g.player.mode === 'seat' ? 'wait' : g.player.mode }) }); // (sat waiting with someone: the night passes by itself, walk.js says so)
    g.whoSync(); // (the walk's way in waits for who you play, as the episode's does)
    // tonight (tonight.js): the night's moments by the walk's clock, told in its corner, over the street and in its menu;
    // the last trains are the railway's own (trains.js setNight)
    if (window.OETonight && g.G.tonight) {
      g.tonight = OETonight.create({ stage: g.stage, data: g.G.tonight, show: g.show, fmt: g.fmtMin, clock: () => g.clock.min, on: () => !!g.walk && g.walkUi.walking });
      if (g.trains && g.trains.setNight && g.G.tonight.trains) { const n = {}; for (const [k, v] of Object.entries(g.G.tonight.trains)) n[k] = v.map(g.S.hm); g.trains.setNight(n); }
    }
    // the koban (koban.js; game.json walk.koban): its officer watches the crossing, and a walk against the light is noticed
    if (window.OEKoban && g.G.walk && g.G.walk.koban) g.koban = OEKoban.create({ spot: g.G.walk.koban, junctions: g.junctions, carriageway: (x, y) => (g.nav.carriageway ? g.nav.carriageway(x, y) : null), facing: () => g.cam.yaw,
      whistle: (level, pan, long) => g.A.whistle && g.A.whistle(level, pan, long), say: html => { g.H.toast(html); if (g.voice) g.voice.event('koban'); }, corner: g.stage.querySelector('#g-walk-where') });
    // the city's voice (voice.js): a few times a minute one of the crossing's screens gives way to its own channel, whose
    // news is what you did on the walk, said again on the banners and on the phone, with the feed of your photographs
    if (window.OEVoice && g.Wd.screens) g.voice = OEVoice.create({ THREE, screens: g.Wd.screens, tier: g.QC.name, views: (g.G.walk || {}).views || [], clock: () => g.clock,
      weather: () => (window.OEWeather ? OEWeather.S : null), train: g.trainNext, on: () => !!g.walk && g.walkUi.walking, eye: () => ({ x: g.camera.position.x, y: -g.camera.position.z }),
      me: () => (g.player.mode === 'heli' ? { mode: 'heli', x: g.heli.st.x, y: g.heli.st.y, up: g.heli.st.z - g.nav.groundBelow(g.heli.st.x, g.heli.st.y, g.heli.st.z) } : { mode: g.player.mode, x: g.player.x, y: g.player.y, up: 0 }),
      feed: window.OEFeed ? OEFeed.create() : null });
    // the street's loose things (loose.js; data/<map>/loose.json) and the works yard by the station (site.js): made on the
    // walk only, drawn and simulated near you; the koban notices a habit of knocking them over
    if (window.OELoose && g.G.walk) fetch(`data/${g.cityId}/loose.json`).then(r => (r.ok ? r.json() : null)).then(data => {
      if (!data) return;
      if (window.OESite && data.site) g.site = OESite.create({ THREE, world: g.world, data: data.site, floor: (x, y, z) => { const f = g.nav.floorAt(x, y, z); return f ? f.z : null; }, clock: () => g.clock.min, night: () => g.U.uNight.value, streetLit: g.Wd.streetLit });
      g.loose = OELoose.create({ THREE, world: g.world, data, extra: g.site ? g.site.things : [],
        floor: (x, y, z) => { const f = g.nav.floorAt(x, y, z); return f ? f.z : null; },
        wall: (x, y, z) => !!g.nav.solid(x, y, z, 0.05),
        road: (x, y) => (g.nav.carriageway ? g.nav.carriageway(x, y) === true : g.inRoad(x, y, g.nav.terrain(x, y), 0)),
        posts: g.posts, knock: (m, l, p, w) => !!(g.A.strike && g.A.strike(m, l, p, w)),
        weather: () => { const S = window.OEWeather && OEWeather.S; return S && g.weather ? { wind: S.wind, speed: S.windSpeed, gust: S.gust, rain: g.weather.state.rain, wet: g.weather.state.wet } : null; },
        seen: (x, y, z) => { g.markV.set(x, z, -y).project(g.camera); return Math.abs(g.markV.x) < 1.05 && Math.abs(g.markV.y) < 1.05 && g.markV.z < 1 && Math.hypot(g.camera.position.x - x, -g.camera.position.z - y) < 90 && !g.nav.col.pick(g.camera.position.x, -g.camera.position.z, g.camera.position.y, x, y, z + 0.2); },
        note: (k, at) => !!(g.koban && g.koban.note(k, at)),
        staff: () => { if (!g.lib || !g.lib.tpl) return null; const real = (g.realCast() || []).filter(n => g.lib.tpl[n] && !g.PLAYER_LOOKS[n]); if (!real.length) return null; const rig = g.makeRig({ character: real[Math.floor(Math.random() * real.length)] }); return rig && rig.root && !rig.pending ? rig : null; },
        streetLit: g.Wd.streetLit });
    }).catch(e => console.warn('loose: no list of the street\'s things', e));
    // a car taken on the walk, and the street that notices (taken.js): its driver out of the seat and calling after you,
    // the people near turned to it, the cars behind sounding their horns
    if (window.OERadio && g.walkUi) g.radio = OERadio.create({ A: g.A, stage: g.stage, touch: g.touch }); // (the car radio, on the walk: radio.js)
    if (window.OETaken) g.taken = OETaken.create({ THREE, world: g.world, W: g.W, stage: g.stage,
      project: (x, y, z) => { g.markV.set(x, z, -y).project(g.camera); return g.markV.z > 1 || g.markV.z < -1 ? null : { x: (g.markV.x + 1) / 2 * g.stageW, y: (1 - g.markV.y) / 2 * g.stageH }; },
      crowd: g.crowd, cars: g.cars, honk: (g_, p) => g.A.honk(g_, p), ground: (x, y, z) => { const f = g.nav.floorAt(x, y, z); return f ? f.z : null; }, clock: () => g.clockT,
      seen: (x, y, z) => g.crowd.seen(x, y, z), audible: () => (g.A.on && !g.A.muted ? (g.A.heard ? g.A.heard('near') : 1) : 0) });
    // the walk's bicycle (bike.js; game.json walk.bikes): a share cycle from its port, ridden, rung through the crowd, walked
    // beside you through it, stood on its stand or docked again
    if (window.OEBike && g.G.walk && g.G.walk.bikes) g.bike = OEBike.create({ data: g.G.walk.bikes, world: g.world, W: g.W, stage: g.stage, camera: g.camera, cam: g.cam, nav: g.nav, posts: g.posts, crowd: g.crowd, touch: g.touch, player: g.player, H: g.H, roadNet: g.roadNet,
      get A() { return g.A; }, blendFrom: (d, io) => g.blendFrom(d, io), carBoxes: (x, y, r) => g.carBoxes(x, y, r), k: c => g.k(c), clock: () => g.clockT, night: () => g.U.uNight.value,
      project: (x, y, z) => { g.markV.set(x, z, -y).project(g.camera); return g.markV.z > 1 || g.markV.z < -1 ? null : { x: (g.markV.x + 1) / 2 * g.stageW, y: (1 - g.markV.y) / 2 * g.stageH }; },
      on: () => g.bikeOn() && !g.dlg.open && !g.photo.on && !g.uiOpen(), hide: () => g.photo.on || g.cine.active || g.dlg.open });
    // the walk's air challenges (aerial.js, chute.js; game.json walk.air, docs/AIR.md): a round of the towers' warning
    // lights flown against the clock, and a parachute jump from the helicopter or SKY's roof onto a painted mark
    if (window.OEAerial && window.OEChute && g.G.walk && g.G.walk.air) {
      const project = (x, y, z) => { g.markV.set(x, z, -y).project(g.camera); return g.markV.z > 1 || g.markV.z < -1 ? null : { x: (g.markV.x + 1) / 2 * g.stageW, y: (1 - g.markV.y) / 2 * g.stageH }; };
      const sky = (g.G.helipads || []).find(p => p.id === 'sky-pad');
      const common = { data: g.G.walk.air, world: g.world, W: g.W, stage: g.stage, camera: g.camera, nav: g.nav, touch: g.touch, player: g.player, heli: g.heli, H: g.H, dlg: g.dlg, project, get A() { return g.A; }, k: c => g.k(c), clock: () => g.clockT, night: () => g.U.uNight.value,
        weather: () => OEWeather.S, purse: g.purseOf, on: () => !!g.walk && !!g.walkUi && g.walkUi.walking && !(g.cine.active && g.cine.label !== 'crane') && !(g.story && g.story.film) && !g.photo.on && !g.uiOpen(), hidden: () => g.photo.on || g.cine.active || g.dlg.open }; // (on: the walk's, as bikeOn, but not held by the camera's ease back from a photograph, the crane)
      g.chute = OEChute.create(Object.assign({}, common, { leaveHeli: () => g.heliLeft(), menu: () => g.air && g.air.menu(),
        deck: (x, y, z) => !!sky && Math.hypot(x - sky.at[0], y - sky.at[1]) < 45 && z > sky.at[2] - 25, landed: () => g.save() }));
      g.air = OEAerial.create(Object.assign({}, common, { jumps: () => g.chute.jumps() }));
    }
    // the street's regulars who talk (locals.js; docs/LOCALS.md): four people with a routine by the clock and the sky, a
    // temper, a few things they care about and a memory of you, in the story's own box, camera and voices
    if (window.OELocals) g.locals = OELocals.create({ THREE, world: g.world, W: g.W, stage: g.stage, lean: !!g.QC.lean,
      clock: () => g.clock.min, rain: () => !!(g.weather && g.weather.state && g.weather.state.rain > 0.15),
      here: () => { const m = g.player.mode, o = m === 'car' && g.myCar ? g.myCar.D.st : m === 'heli' ? g.heli.st : g.player; return { x: o.x, y: o.y, z: o.z, mode: m, taken: !!(m === 'car' && g.myCar && g.myCar.taken) }; },
      figure: (a, at) => g.storyFigure(a, at),
      // (a generated word in passing: off unless ?talkgen=mock, and then a local mock; no key, no account, no request out:
      // localsvoice.js, docs/LOCALS.md)
      voice: window.OELocalsVoice && /^mock(-bad)?$/.test(new URLSearchParams(location.search).get('talkgen') || '') ? OELocalsVoice.create({ backend: new URLSearchParams(location.search).get('talkgen'), words: k => OEI18n.t(`dyn.locals.${k}`) }) : null,
      moment: () => ({ time: g.fmtMin(g.clock.min), sky: g.weather && g.weather.state ? (g.weather.state.rain > 0.15 ? 'rain' : g.weather.state.kind || 'clear') : 'clear', place: 'by the Shibuya Scramble, near Hachiko Square' }),
      route: (x, y, z, tx, ty) => { const r = g.ways.walk({ x, y, z }, { x: tx, y: ty }); return r ? r.pts : null; }, // (their walks by the walk's ways: route.js)
      ready: c => !!(g.lib && g.lib.tpl[c]), load: c => { if (g.lib && !g.lib.tpl[c]) { Promise.resolve(g.lib.require(c)).catch(e => console.warn(`${c} unavailable:`, e)); if (g.lib.urge) g.lib.urge(c); if (g.lib.hurry) g.lib.hurry(c); } }, // (asked once and kept: people.js require; to the head of the queue, as a named NPC's near you)
      see: (x, y, z, o) => g.marks.see(x, y, z, o), sees: g.sees,
      post: (x, y, z, r) => g.posts.add(x, y, z, r, 'story'), unpost: q => g.posts.remove(q), // (their things solid: Haru's amp and case)
      seen: (x, y, z) => { const c = g.camera.position; return !g.nav.col.pick(c.x, -c.z, c.y, x, y, z); },
      busy: () => g.dlg.open || g.cine.active || g.photo.on || !!g.closeup,
      say: (who, f, lines, done) => { f.talking = true; g.A.start(); g.talkLine(who); g.dlg.show(who, lines, null, () => { f.talking = false; done(); }); },
      ask: (who, f, lines, choices, done) => { f.talking = true; g.A.start(); g.talkLine(who, choices); g.dlg.show(who, lines, choices, c => { f.talking = false; done(c); }); } });
    // the street's small happenings (happen.js; docs/LOCALS.md): a thing dropped, the way asked, a few stopping for Haru's
    // song, an umbrella shared, the salaryman woken for his train; rare, seeded by the hour, the sky and the place
    if (window.OEHappen && g.locals) g.happen = OEHappen.create({ THREE, world: g.world, W: g.W, stage: g.stage,
      clock: () => g.clock.min, rain: () => !!(g.weather && g.weather.state && g.weather.state.rain > 0.15),
      here: () => { const m = g.player.mode, o = m === 'car' && g.myCar ? g.myCar.D.st : m === 'heli' ? g.heli.st : g.player; return { x: o.x, y: o.y, z: o.z, mode: m }; },
      figure: (a, at) => g.storyFigure(a, at),
      ready: c => !!(g.lib && g.lib.tpl[c]), load: c => { if (g.lib && !g.lib.tpl[c]) { Promise.resolve(g.lib.require(c)).catch(e => console.warn(`${c} unavailable:`, e)); if (g.lib.urge) g.lib.urge(c); if (g.lib.hurry) g.lib.hurry(c); } },
      route: (x, y, z, tx, ty) => { const r = g.ways.walk({ x, y, z }, { x: tx, y: ty }); return r ? r.pts : null; },
      see: (x, y, z, o) => g.marks.see(x, y, z, o), sees: g.sees,
      seen: (x, y, z) => { const c = g.camera.position; return !g.nav.col.pick(c.x, -c.z, c.y, x, y, z); }, // (nothing solid between the eye and it)
      // (a place on the pavement to stand: walkable on its floor, not a carriageway)
      walkable: (x, y) => { const t0 = g.nav.terrain(x, y), f = g.nav.floorAt(x, y, t0 + 1.5), z = f ? f.z : t0, w = g.nav.walk(x, y, z + 0.6, true); return w.ok && Math.abs(w.z - z) < 0.3 && (!g.nav.carriageway || g.nav.carriageway(x, y) === false) ? z : null; },
      busy: () => g.dlg.open || g.cine.active || g.photo.on || !!g.closeup || !!(g.locals && g.locals.busy),
      locals: g.locals, get regulars() { return g.regulars; }, crowd: g.crowd,
      say: (who, f, lines, done) => { f.talking = true; g.A.start(); g.talkLine(who); g.dlg.show(who, lines, null, () => { f.talking = false; done(); }); },
      ask: (who, f, lines, choices, done) => { f.talking = true; g.A.start(); g.talkLine(who, choices); g.dlg.show(who, lines, choices, c => { f.talking = false; done(c); }); } });
    // a taxi taken from the traffic, worked (fares.js): its roof light lit for hire, someone at the kerb ahead raising a
    // hand for it now and then, in the back to a place of the walk's own, the meter running in the walk's corner
    if (window.OEFares) g.fares = OEFares.create({ THREE, world: g.world, W: g.W, stage: g.stage, purse: g.purseOf, corner: () => g.stage.querySelector('#g-walk-where'),
      project: (x, y, z) => { g.markV.set(x, z, -y).project(g.camera); return g.markV.z > 1 || g.markV.z < -1 ? null : { x: (g.markV.x + 1) / 2 * g.stageW, y: (1 - g.markV.y) / 2 * g.stageH }; },
      see: (x, y, z) => g.marks.see(x, y, z, { pad: 18, solid: false, lift: true }),
      crowd: g.crowd, makeRig: g.makeRig, warm: o => g.warmFor(o, { first: true }), clock: () => g.clockT, minute: () => g.clock.min,
      wet: () => !!(g.weather && /rain|drizzle|storm/.test(g.weather.state.kind)),
      taxi: () => (g.walk && g.walkUi.walking && g.player.mode === 'car' && g.myCar && g.myCar.taxi && g.player.vehicle === g.myCar ? { C: g.myCar.C, st: g.myCar.D.st, seat: g.rideSeat(g.myCar) } : null),
      lastTaxi: () => (g.myCar && g.myCar.taxi ? { C: g.myCar.C, st: g.myCar.D.st, seat: g.rideSeat(g.myCar) } : null),
      kerbFor: (x, y, z) => g.kerbNear(x, y, z, 0, 14),
      door: seat => g.doorAt(g.myCar, seat),
      floor: (x, y, z) => { const f = g.nav.floorAt(x, y, z); return f ? f.z : null; },
      carriageway: (x, y) => !!(g.nav.carriageway && g.nav.carriageway(x, y) === true),
      places: g.farePlaces, route: g.fareRoute,
      audible: () => (g.A.on && !g.A.muted ? (g.A.heard ? g.A.heard('near') : 1) : 0), seen: (x, y, z) => g.crowd.seen(x, y, z),
      toast: h => g.H.toast(h), yaw: () => g.cam.yaw });
    // pursuits (pursuit.js; docs/PURSUIT.md): a taxi of the traffic tailed for someone on the phone, a phone snatcher on a
    // bicycle chased by car, bicycle or on foot; driven by the rides' own driver on the traffic's lanes and lights
    if (window.OEPursuit) g.pursuit = OEPursuit.create({ THREE, world: g.world, W: g.W, stage: g.stage, corner: () => g.stage.querySelector('#g-walk-where'),
      project: (x, y, z) => { g.markV.set(x, z, -y).project(g.camera); return g.markV.z > 1 || g.markV.z < -1 ? null : { x: (g.markV.x + 1) / 2 * g.stageW, y: (1 - g.markV.y) / 2 * g.stageH }; },
      // (in the frame as wide as a landscape screen of its height shows it: a phone held upright shows the street ahead through
      // a slot, and a taxi turning a corner 20 m ahead, plain through the windscreen, left it sideways for seconds and was
      // counted lost, a phone's runs of 11 December. So the rule does not hang on the screen's shape; up and down are the frame's)
      seen: (x, y, z, eye) => { g.markV.set(x, z, -y).project(g.camera); return Math.abs(g.markV.x) < 1.02 * Math.max(1, 1.6 / g.camera.aspect) && Math.abs(g.markV.y) < 1.02 && g.markV.z < 1 && Math.hypot(g.camera.position.x - x, -g.camera.position.z - y) < 170 && !(eye ? g.nav.col.pick(eye[0], eye[1], eye[2], x, y, z) : g.nav.col.pick(g.camera.position.x, -g.camera.position.z, g.camera.position.y, x, y, z)); }, // (in the frame, and nothing solid between it and the eye given: yours, or the camera's)
      // (why it is not seen, for the checks' lines: out of the frame, too far, or the solid between, by its tag and id)
      blind: (x, y, z, eye) => { g.markV.set(x, z, -y).project(g.camera); if (!(Math.abs(g.markV.x) < 1.02 * Math.max(1, 1.6 / g.camera.aspect) && Math.abs(g.markV.y) < 1.02 && g.markV.z < 1)) return `frame ${g.markV.x.toFixed(2)},${g.markV.y.toFixed(2)},${g.markV.z.toFixed(2)} cam ${g.camera.position.x.toFixed(0)},${(-g.camera.position.z).toFixed(0)},${g.camera.position.y.toFixed(1)}`; const p = eye ? g.nav.col.pick(eye[0], eye[1], eye[2], x, y, z) : null; return p ? `solid ${g.nav.col.tagOf(p.pi)}:${g.nav.col.idOf(p.pi)} at ${p.t.toFixed(2)} z ${g.nav.col.zloOf(p.pi).toFixed(1)}..${g.nav.col.zhiOf(p.pi).toFixed(1)} eye z ${eye[2].toFixed(1)} it z ${z.toFixed(1)}` : 'far'; },
      on: () => !!g.walk && !!g.walkUi && g.walkUi.walking, busy: () => g.dlg.open || g.cine.active || g.photo.on || !!g.closeup || g.uiOpen(),
      me: () => (g.player.mode === 'car' && g.myCar ? { mode: 'car', x: g.myCar.D.st.x, y: g.myCar.D.st.y, z: g.myCar.D.st.z, h: g.myCar.D.st.h, v: g.myCar.D.st.v != null ? g.myCar.D.st.v : g.myCar.D.st.speed, half: g.myCar.C.half, hw: g.myCar.C.hw }
        : { mode: g.player.mode, x: g.player.x, y: g.player.y, z: g.player.z, h: g.player.mode === 'foot' || g.player.mode === 'bike' ? g.player.h : g.cam.yaw, v: g.player.speed || 0, half: 0.3, hw: 0.3 }),
      clock: () => g.clockT, minute: () => g.clock.min, rain: () => (g.weather && g.weather.state ? g.weather.state.rain || 0 : 0), night: () => g.U.uNight.value,
      cars: g.cars, traffic: (x, y) => { let n = 0; for (const c of g.cars.live) if (c.line >= 0 && Math.abs(c.x - x) < 150 && Math.abs(c.y - y) < 150) n++; return n; },
      places: g.farePlaces, route: (from, x, y) => g.driveTo(from, x, y), place: (x, y, z) => g.roads.place(x, y, 30, g.keepSign, z),
      car: (model, hex) => OECars.car(g.world, g.vlib, model, { colours: { paint: hex, seat: '#2b2d30' }, keep: g.KEEP }),
      guard: C => g.rideGuard(C), step: (o, dt) => g.driverStep(o, dt), keep: g.keepSign, junctions: g.junctions,
      // (someone of the crowd's characters: one loaded, or else the look of one of the crowd walking now, its character asked
      // for so that the next is the real one; makeRig stands in for one not loaded yet, as for a hailer: fares.js)
      look: want => {
        const fit = n => !/^H_/.test(n) && (!want || g.sexOf(n) === want);
        const names = g.lib ? Object.keys(g.lib.tpl).filter(n => fit(n) && g.lib.info.characters[n]) : [];
        if (names.length) return OEPeople.randomLook(g.lib, names[Math.floor(Math.random() * names.length)], g.CR.style);
        const ps = g.crowd.P.filter(q => q.look && q.look.character && fit(q.look.character)), q = ps[Math.floor(Math.random() * ps.length)];
        if (!q) return null;
        if (g.lib && g.lib.require && !g.lib.tpl[q.look.character]) Promise.resolve(g.lib.require(q.look.character)).catch(() => {});
        return Object.assign({}, q.look, { clip: null });
      },
      ready: c => !!(g.lib && c && g.lib.tpl[c]), rig: look => g.makeRig(look, {}), warm: o => g.warmFor(o, { first: true }), describe: o => g.rideCar(o),
      kerbFor: (x, y, z) => g.kerbNear(x, y, z, 0, 14), floor: (x, y, z) => { const f = g.nav.floorAt(x, y, z); return f ? f.z : null; },
      carriageway: (x, y) => !!(g.nav.carriageway && g.nav.carriageway(x, y) === true), crowd: g.crowd, bike: () => g.bike, purse: g.purseOf, koban: () => g.koban,
      ask: (who, lines, choices, done) => { g.A.start(); g.talkLine(who, choices); g.dlg.show(who, lines, choices, done); },
      toast: h => g.H.toast(h), yaw: () => (g.player.mode === 'heli' ? g.heli.st.h : g.cam.yaw), get A() { return g.A; } });
    // the menu's Bring your car: to the kerb nearest you, as a free ride's own car is called (and the menu put away to see it)
    { const gc = g.$('#gm-car'); if (gc) g.on(gc, 'click', () => { g.toggleMenu(); g.bringCar(); }); }
    { const gw = g.$('#gm-wardrobe'), gg = g.$('#gm-garage'); // (the wardrobe and the garage: wardrobe.js)
      if (gw) g.on(gw, 'click', () => { if (g.wardrobeMake() && g.wardrobe.canOpen()) { if (!g.$('#g-menu').hidden) g.toggleMenu(); g.wardrobe.open({ from: 'menu' }); } else g.H.toast(OEI18n.t('wardrobe.not_here')); });
      if (gg) g.on(gg, 'click', () => { if (g.wardrobeMake() && g.garageHere()) { if (!g.$('#g-menu').hidden) g.toggleMenu(); g.wardrobe.open({ from: 'menu', which: 'car' }); } else g.H.toast(OEI18n.t('wardrobe.garage.not_here')); }); }
    // the menu's way into the story from the walk: the page again, straight into its first episode (as Play it again)
    const gs = g.$('#gm-story');
    if (gs) { const ep = () => { gs.querySelector('span').textContent = g.EP0.no ? OEI18n.t('game.menu.episode', { no: g.EP0.no, title: g.EP0.title || OEI18n.t('game.menu.the_story') }) : g.EP0.title || OEI18n.t('game.menu.the_story'); }; ep(); OEI18n.on(ep); g.on(gs, 'click', () => { try { sessionStorage.setItem('bh-story-auto', g.cityId); } catch (e) { /* storage blocked */ } const u = new URL(location.href); u.searchParams.delete('walk'); location.href = u.toString(); }); }
  }
  return {};
};
