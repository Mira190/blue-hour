// The dog's day wired to the game (?dog=1 only; docs/DOG_DAY.md): the walk has not run there, so what it would have made of
// the street is made here for him: the people who are there every evening (locals.js), the loose things (loose.js), and over
// them the day's director and its stage (dogday.js, dogstage.js). `g` is the game as the walk's wiring is given it
// (game.js, walkwire.js); `play` is the dog (dog.js), whose bus all of it hears.
//   OEGameDogWire(g, play) -> { begin(), tick(dt), day, stage, end() }
'use strict';
window.OEGameDogWire = function (g, play) {
  const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const wet = () => !!(g.weather && g.weather.state && g.weather.state.rain > 0.15);
  const seen = (x, y, z) => { const c = g.camera.position; return !g.nav.col.pick(c.x, -c.z, c.y, x, y, z); };
  const inFrame = (x, y, z) => { g.markV.set(x, z, -y).project(g.camera); return Math.abs(g.markV.x) < 1.05 && Math.abs(g.markV.y) < 1.05 && g.markV.z < 1; };
  const floor = (x, y, z) => { const f = g.nav.floorAt(x, y, z); return f ? f.z : null; };
  const ready = c => !!(g.lib && g.lib.tpl[c]);
  const load = c => { if (!g.lib || g.lib.tpl[c]) return; Promise.resolve(g.lib.require(c)).catch(e => console.warn(`dogwire: ${c} unavailable`, e)); if (g.lib.hurry) g.lib.hurry(c); };
  const quiet = (who, f, lines, a, b) => { const done = b || a; if (done) done(null); }; // (nobody opens a talk with a dog)
  let data = null, day = null, stage = null, scent = null, nosed = false, on = false, ended = false, t = 0;
  const get = f => fetch(`data/${g.cityId}/${f}`).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });

  function begin() {
    if (on) return; on = true;
    g.locals = OELocals.create({ THREE, world: g.world, W: g.W, stage: g.stage, lean: !!g.QC.lean, clock: () => g.clock.min, rain: wet, ready, load, sees: g.sees, seen, voice: null,
      here: () => ({ x: g.player.x, y: g.player.y, z: g.player.z, mode: 'dog', taken: false }), figure: (a, at) => g.storyFigure(a, at),
      route: (x, y, z, tx, ty) => { const r = g.ways.walk({ x, y, z }, { x: tx, y: ty }); return r ? r.pts : null; }, see: (x, y, z, o) => g.marks.see(x, y, z, o),
      post: (x, y, z, r) => g.posts.add(x, y, z, r, 'story'), unpost: q => g.posts.remove(q), busy: () => true, say: quiet, ask: quiet });
    g.locals.begin();
    get('loose.json').then(d => {
      g.loose = OELoose.create({ THREE, world: g.world, data: d, extra: [], floor, wall: (x, y, z) => !!g.nav.solid(x, y, z, 0.05), road: (x, y) => (g.nav.carriageway ? g.nav.carriageway(x, y) === true : false), posts: g.posts,
        knock: (m, l, p, w) => !!(g.A.strike && g.A.strike(m, l, p, w)), weather: () => { const S = window.OEWeather && OEWeather.S; return S && g.weather ? { wind: S.wind, speed: S.windSpeed, gust: S.gust, rain: g.weather.state.rain, wet: g.weather.state.wet } : null; },
        seen: (x, y, z) => inFrame(x, y, z) && Math.hypot(g.camera.position.x - x, -g.camera.position.z - y) < 90 && seen(x, y, z + 0.2), note: () => false, // (the koban does not mind a dog)
        staff: () => { const real = (g.realCast() || []).filter(n => g.lib && g.lib.tpl[n] && !g.PLAYER_LOOKS[n]); if (!real.length) return null; const rig = g.makeRig({ character: real[Math.floor(Math.random() * real.length)] }); return rig && rig.root && !rig.pending ? rig : null; }, streetLit: g.Wd.streetLit });
    }).catch(e => console.warn('dogwire: the loose things', e));
    get('dogday.json').then(d => { data = d; }).catch(e => console.warn('dogwire: the day', e));
  }
  function open() {
    // (the stretch's own clock: its street minutes run in its seconds of play, so that the sun goes down while he is out)
    const from = hm(data.clock.start), rate = (hm(data.clock.end) - from) / data.clock.secs;
    { const [y, m, d] = data.clock.date; g.setClock(y, m, d, from); } g.clock.scale = rate * 60;
    stage = OEDogStage.create({ THREE, world: g.world, W: g.W, el: g.stage, bus: play.bus, clock: () => g.clock.min, sees: g.sees || inFrame, seen, see: (x, y, z, o) => g.marks.see(x, y, z, o),
      walkable: (x, y) => { const t0 = g.nav.terrain(x, y), f = g.nav.floorAt(x, y, t0 + 1.5), z = f ? f.z : t0, w = g.nav.walk(x, y, z + 0.6, true); return w.ok && Math.abs(w.z - z) < 0.3 && (!g.nav.carriageway || g.nav.carriageway(x, y) === false) ? z : null; },
      ground: (x, y, z) => { const f = floor(x, y, z + 0.6); return f == null ? g.nav.terrain(x, y) : f; }, figure: (a, at) => g.storyFigure(a, at), ready, load, crowd: g.crowd,
      locals: () => g.locals, regulars: () => g.regulars, stray: () => g.stray, loose: () => g.loose, A: () => g.A, yaw: () => g.cam.yaw, cars: () => g.cars.live, honk: c => g.A.honk && g.A.honk(0.35),
      walkOn: () => { const j = g.junctions.J.find(q => q.scramble && Math.hypot(q.x - 368, q.y + 1002) < 60); return !!j && j.ph === 3 && j.st === 'g'; } });
    scent = OEDogScent.create({ THREE, world: g.world, bus: play.bus, lean: !!g.QC.lean, lens: () => (g.atmos && g.atmos.lens) || null, ground: (x, y, z) => { const f = floor(x, y, z + 0.6); return f == null ? g.nav.terrain(x, y) : f; } });
    nose();
    day = OEDogDay.create({ bus: play.bus, data, clock: () => g.clock.min, near: stage.near, here: stage.here, play: stage.play });
  }
  // his nose: held down with Q, or with a third button over his bark and his mouth, for as long as it is held
  function sniff(down) { const d = play.bus.dog; if (!!d.sniff !== down) play.bus.did(down ? 'sniff' : 'unsniff'); }
  function nose() {
    if (nosed) return; nosed = true;
    const word = () => OEI18n.t('dyn.dogday.ui.sniff');
    addEventListener('keydown', e => { if (e.code === 'KeyQ' && !e.repeat && play.on && on) sniff(true); });
    addEventListener('keyup', e => { if (e.code === 'KeyQ') sniff(false); });
    addEventListener('blur', () => sniff(false));
    const box = g.stage.querySelector('.dog-ui .bt'), keys = g.stage.querySelector('.dog-ui .keys');
    if (box) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.k = 'sniff'; { const w = word(); b.textContent = w[0].toUpperCase() + w.slice(1); } box.prepend(b);
      b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* gone already */ } sniff(true); });
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, () => sniff(false));
    } else if (keys) keys.textContent += ` · Q ${word()}`;
  }
  function tick(dt) {
    if (!on || ended || !play.on) return;
    if (g.locals) g.locals.tick(dt, false);
    const p = g.player;
    if (g.loose) g.loose.tick(dt, { player: { x: p.x, y: p.y, z: p.z, h: p.h, mode: 'dog' }, car: null, cars: g.carBoxes(p.x, p.y, 26), view: { x: g.camera.position.x, y: -g.camera.position.z, yaw: g.cam.yaw } });
    if (!day) { if (data && g.crowd && g.crowd.P) open(); return; }
    t += dt;
    if (t < data.clock.secs) day.tick(dt); else if (!day.over) { day.over = true; day.end(); g.clock.scale = 1; } // (the stretch over: the street goes on, and what is out goes as it came)
    stage.tick(dt, false); if (scent) scent.tick(dt);
  }
  // (a harness: the stretch from its beginning, or from `opt.from`, by the scripts as they are now; opt.only: those events alone)
  function again(opt = {}) {
    if (day) day.end(); if (stage) stage.end(); if (scent) scent.end(); day = stage = scent = data = null; t = 0; ended = false;
    return get(`dogday.json?${Date.now()}`).then(d => { if (opt.from) { d.clock.secs = Math.round((hm(d.clock.end) - hm(opt.from)) * d.clock.secs / (hm(d.clock.end) - hm(d.clock.start))); d.clock.start = opt.from; } if (opt.only) { d.events = d.events.filter(e => opt.only.includes(e.id)); d.glances = []; } data = d; });
  }
  return { begin, tick, again, get on() { return on && !ended; }, get data() { return data; }, get loose() { return g.loose; }, get day() { return day; }, get scent() { return scent; }, get stage() { return stage; }, get t() { return t; }, end() { ended = true; if (day) day.end(); if (stage) stage.end(); if (scent) scent.end(); scent = null; } };
};
