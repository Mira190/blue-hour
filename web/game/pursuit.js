// Pursuits, on the walk (docs/PURSUIT.md): two challenges of following and catching, in a detective's evening at the
// Scramble, never in the story's episodes. Nobody is hurt and nothing is rammed: a pursuit is won by judgement, the
// distance kept, the moment taken, and lost as soon as anyone is put in danger.
//
//  - Tail a taxi. Driving on the walk, now and then your phone rings with a taxi just ahead of you: someone (a mother
//    whose son said he was at cram school, an old man whose wife said she was at her sister's, an editor whose bag went
//    off in the wrong car) asks you to follow it. It is the traffic's own taxi, taken out of the traffic (cars.js take)
//    and driven on by the rides' own driver (cars.js chauffeur, rides.js driverStep): the same lanes, the same lights,
//    the same stop for anyone in its way. Keep it in sight without sitting on its bumper: its driver's suspicion rises
//    when you are close behind it as it moves, and when you run a red behind it (game.js redLight), and falls as you
//    hang back. Out of sight too long, it is gone; suspicion full, it has seen you. It pulls in where it was going, and
//    whoever was in the back gets out: be near enough to see who, and the one who called you hears what you saw.
//  - Catch a phone snatcher. At a kerb near you someone's phone is snatched by a cyclist, who rides off along the road.
//    Give chase by car, on a bicycle (bike.js) or on foot. The cyclist is ridden by the same driver as the taxi, on a
//    bicycle's footprint and a bicycle's pace (bike.js rider: the street's own mamachari, its rider posed on it as you
//    are), and keeps the lights: on foot you catch them at a red, or stand in their way and they stop (the driver stops
//    for anyone on its way). Draw level and cut them off at a walking pace's difference, and they put a foot down and
//    hand the phone over. Touch the bicycle at speed, or anyone of the crowd, and the chase is over. Driven hard within
//    the koban's sight, the officer notices (koban.js note 'reckless').
//
// Difficulty in tiers (1 to 3), from what is true when a pursuit starts: the hour (after 20:00 the streets are darker),
// the rain, and the traffic round you. A tier changes how long the target may be out of sight, how far away it is lost,
// how fast the cyclist rides and how quickly suspicion rises; and it multiplies the score. Best times and scores are kept
// in this browser (localStorage bh.pursuit.v1).
//
// One cue on screen, in the story's own tokens: a panel in the walk's corner under the hour (story.css .chase), as the
// fare's meter is: what you are after, the arrow and the metres to it, the suspicion as five dots, the seconds out of
// sight. No mark floats over the target: the target is the real car or the real rider, and the camera keeps it.
//
// Nothing here knows the map or draws the city: game.js gives the traffic, the roads, the driver's step, a car's model,
// a person, the purse, the koban and the dialogue, and asks tick() each frame.
//
//   create({ THREE, world, W, stage, corner(), project(x, y, z) -> {x, y} | null, seen(x, y, z) -> in view, unhidden,
//            on() -> the walk is being walked, busy() -> a talk, a film or the camera is up, me() -> { mode, x, y, z, h,
//            v, half, hw } (you, or your car), clock(), minute(), rain() -> 0..1, cars (actors.js traffic), traffic(x, y)
//            -> cars near, places(x, y) -> [{ name, ja, at }], route(from, x, y) -> a route by road | null,
//            place(x, y, z) -> a place on the roads { line, s, dir, x, y, z } | null, car(model, hex) -> a cars.js car,
//            guard(C) -> a driver's guard (rides.js rideGuard), step(o, dt) (rides.js driverStep), keep, junctions,
//            look(want) -> a crowd character's look | null, rig(look) -> a rig, warm(object3d), describe(o) -> "the green
//            taxi", kerbFor(x, y, z), floor(x, y, z), carriageway(x, y), crowd, bike() -> bike.js | null, purse(),
//            koban(), ask(who, lines, choices, done), toast(html), yaw(), A, night() })
//   tick(dt, hide)  each frame on the walk
//   action() -> { key, text, act } | null   what E does now (answer the phone, give chase)
//   jolt(kind, what)  'red' (you ran a red), 'bump' (what: person, car, ...)
//   cars() -> the pursued vehicles, for the traffic to see (game.js cars.extra)
//   offer(kind) / start(kind)  a harness: the phone rung now, the snatch now ('tail' | 'snatch')
//   clear(), state, book()
'use strict';
window.OEPursuit = (function () {
  const KEEP = 'bh.pursuit.v1';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  const night = m => (m < 240 ? m + 1440 : m);
  // tailing: under GAP s behind it on the move its driver starts to wonder, under TIGHT s (or within BUMPER m) he is
  // sure; pulled up within BUMPER m of it at a stop, a little; out of sight (or
  // beyond FAR m) for UNSEEN s it is gone. Suspicion rises at RISE a second at the edge of BUMPER, more inside it; a red run
  // behind it adds RED; it falls at FALL a second while you hang back. A trip of TRIP m by road, to a place the map names
  const TAIL = { close: 15, bumper: 1.5, gap: 1.5, tight: 0.7, unseen: [15, 12, 9], far: [130, 115, 95], rise: [0.09, 0.12, 0.15], inside: [0.22, 0.28, 0.35], still: 0.03, fall: 0.06, red: 0.35, trip: [380, 1400], reveal: 16, see: 75 };
  // the snatch: the cyclist's pace by tier (m/s; a city bicycle ridden hard is 6 to 8), out of sight UNSEEN s or beyond FAR
  // m and they are gone, as after LIMIT s; caught within REACH m beside or ahead of them by car (FOOT on foot, at a crawl
  // of theirs), rammed within RAM m of your car's body at speed
  const SNATCH = { v: [6.0, 7.0, 8.0], unseen: [13, 10, 8], far: [150, 130, 115], limit: 200, reach: 5.5, ride: 2.6, foot: 1.9, crawl: 3.5, ram: 0.45, closing: 4.5, thanks: 1000, trip: [450, 1600], offer: 10 };
  const OFFER = { first: 40, every: [120, 260], hold: 14 };     // s on the walk before the phone first rings with a taxi ahead; between; how long it rings
  const SNATCH_AT = { first: 75, every: [160, 320] };          // s before a snatch can first happen near you; between
  const AHEAD = [16, 75];                                        // m ahead of your car a taxi to be followed is offered
  const DENSE = 22;                                              // cars within 150 m: heavy traffic
  const CRAWL = 4.2;                                             // m/s (15 km/h): under it the taxi is in a queue, not driving
  const NEAR = 16;                                               // m: within this it is in sight whatever the frame holds (beside you, out of a phone's narrow frame, it is still seen through the side window)
  // (never begun by itself in a browser driven by a harness: a snatch that came of its own accord took E from the share
  // cycle under walk_play's bicycle beat. A harness that wants them sets window.__pursuitOn; tools/pursuit_play.js begins
  // its own with offer() and start())
  const ownAccord = () => !(typeof navigator !== 'undefined' && navigator.webdriver && !window.__pursuitOn);
  const CLIENTS = [ // who rings, the hours they ring at, the body of the one in the back
    { id: 'mother', from: '17:30', to: '23:30', want: 'M' },
    { id: 'husband', from: '16:00', to: '01:30', want: 'W' },
    { id: 'editor', from: '00:00', to: '23:59', want: 'M' },
  ];
  const hm = s => { const m = /^(\d+):(\d+)$/.exec(s); return m ? (+m[1]) * 60 + (+m[2]) : 0; };
  const within = (min, a, b) => { const t = night(min), A = night(hm(a)), B = night(hm(b)); return A <= B ? t >= A && t <= B : t >= A || t <= B; };
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const T = (k, v) => OEI18n.t(`dyn.pursuit.${k}`, v);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // the tier, from what is true now: the hour, the rain, the traffic round you
  function tierOf({ minute, rain, traffic }) {
    const why = [];
    if (night(minute) >= 20 * 60 && night(minute) < 29 * 60) why.push('night');
    if (rain > 0.15) why.push('rain');
    if (traffic >= DENSE) why.push('traffic');
    return { n: 1 + Math.min(2, why.length), why };
  }
  // the score: what the tier is worth, and how well it went (the least suspicion and the most time in sight for a tail;
  // the quickest catch for a snatch)
  function scoreOf(kind, tier, r) {
    const m = [1, 1.5, 2.2][tier - 1] || 1;
    if (kind === 'tail') return Math.round(m * (500 + 350 * (1 - clamp(r.peak, 0, 1)) + 250 * clamp(r.inSight, 0, 1)));
    return Math.round(m * (500 + 600 * clamp(1 - r.t / SNATCH.limit, 0, 1)));
  }

  function create(ctx) {
    const { THREE, W } = ctx;
    const st = { phase: 'off', kind: '', tier: 0, why: [], sus: 0, peak: 0, lostT: 0, d: 0, t: 0, inSight: 0, result: '', reason: '', client: '', said: '', sub: '',
      offers: 0, snatches: 0, won: 0, lost: 0, score: 0, best: null, events: [], hit: null, dead: 0 }; // (read by a harness: tools/pursuit_play.js, tools/walk_play.js)
    let job = null;       // the pursuit under way: { kind, o (the vehicle pursued), ... }
    const gone = [];      // what a pursuit left behind, taken away once nobody sees it: { o, rig, bike, t0 }
    let offerT = OFFER.first, snatchT = SNATCH_AT.first, ring = null, endT = 0;
    let book = { v: 1, tail: { n: 0, won: 0, best: 0, bestT: 0 }, snatch: { n: 0, won: 0, best: 0, bestT: 0 }, clients: {} };
    try { const k = JSON.parse(localStorage.getItem(KEEP) || 'null'); if (k && k.v === 1) book = Object.assign(book, k); } catch (e) { /* storage blocked */ }
    const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(book)); } catch (e) { /* storage blocked */ } };
    const ev = (k, x = {}) => { st.events.push(Object.assign({ k, t: +ctx.clock().toFixed(1) }, x)); if (st.events.length > 40) st.events.shift(); };

    // ---- the bubble over whoever speaks on the street (the walk's call-out, as fares.js has it)
    const el = document.createElement('div');
    el.className = 'g-walk-bark g-taken-say g-chase-say'; el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<span lang="ja"></span><small></small>';
    (ctx.stage || document.body).appendChild(el);
    let sayT = -1, sayAt = null;
    function say(ja, sub, at) {
      el.querySelector('span').textContent = ja; const sm = el.querySelector('small'); sm.textContent = OEI18n.lang === 'ja' ? '' : sub; sm.hidden = !sm.textContent;
      sayT = 4.5; sayAt = at; st.said = ja; st.sub = sub;
    }
    function bubble(dt, hide) {
      if (sayT < 0) return;
      sayT -= dt;
      const a = typeof sayAt === 'function' ? sayAt() : sayAt, at = a ? ctx.project(a[0], a[1], a[2]) : null, on = sayT > 0 && !!at && !hide;
      if (at) { const half = (el.offsetWidth || 200) / 2, sw = ctx.stage ? ctx.stage.clientWidth : innerWidth, x = window.OEEdges ? OEEdges.clampX(ctx.stage, at.x, half, at.y - el.offsetHeight, at.y) : clamp(at.x, half + 8, sw - half - 8); el.style.transform = `translate3d(${(x - half).toFixed(1)}px, ${at.y.toFixed(1)}px, 0) translateY(-100%)`; }
      el.style.opacity = on ? '1' : '0';
      if (sayT <= 0) sayT = -1;
    }

    // ---- the panel in the walk's corner: what you are after, the way to it, the suspicion, the seconds out of sight
    let panel = null, shown = '', dirShown = null;
    function panelEl() {
      if (panel && panel.isConnected) return panel;
      const c = ctx.corner && ctx.corner();
      if (!c) return null;
      panel = document.createElement('div');
      panel.className = 'chase'; panel.hidden = true;
      panel.innerHTML = '<p class="ch-top"><b class="ch-flag" lang="ja"></b><span class="ch-word"></span><i class="ch-tier"></i></p>'
        + '<p class="ch-to"><b class="dir" aria-hidden="true"></b><span class="ch-name"></span><span class="ch-m"></span></p>'
        + '<p class="ch-sus"><span class="ch-k"></span><span class="ch-dots"><i></i><i></i><i></i><i></i><i></i></span></p>'
        + '<p class="ch-lost" hidden></p><p class="ch-res" hidden></p>';
      const g = c.querySelector('.fare') || c.querySelector('.g');
      if (g) g.after(panel); else c.appendChild(panel);
      return panel;
    }
    function panelTick() {
      const m = panelEl();
      if (!m) return;
      const on = !!job || endT > 0;
      if (on) {
        const kind = job ? job.kind : st.kind, flag = kind === 'tail' ? '尾行' : '追跡';
        let word = '', to = '', left = '', dots = 0, lost = '', res = '';
        if (job) {
          word = kind === 'tail' ? OEI18n.t('pursuit.word.tail') : OEI18n.t('pursuit.word.snatch');
          to = job.name || '';
          const p = targetAt();
          if (p) left = `${Math.max(5, Math.round(st.d / 5) * 5)} m`;
          dots = kind === 'tail' ? Math.round(clamp(st.sus, 0, 1) * 5) : 0;
          if (st.lostT > 1.5) lost = OEI18n.t('pursuit.lost', { s: Math.max(0, Math.ceil(job.unseen - st.lostT)) });
        } else {
          word = st.result === 'won' ? T(`won.${st.kind}`) : OEI18n.t('pursuit.over');
          res = st.result === 'won' ? OEI18n.t('pursuit.result', { time: fmt(st.t), score: st.score }) + (st.best ? ` · ${OEI18n.t('pursuit.best', { score: st.best })}` : '') : T(`end.${st.reason}`);
        }
        const tier = st.tier ? OEI18n.t('pursuit.tier', { n: st.tier }) : '';
        const key = [flag, word, to, left, dots, lost, res, tier, kind, OEI18n.lang].join('|');
        if (key !== shown) {
          m.dataset.s = job ? kind : st.result;
          m.querySelector('.ch-flag').textContent = flag; m.querySelector('.ch-word').textContent = word;
          const ti = m.querySelector('.ch-tier'); ti.textContent = tier; ti.title = st.why.map(w => T(`why.${w}`)).join(', ');
          const tp = m.querySelector('.ch-to'); tp.hidden = !job; tp.querySelector('.ch-name').textContent = to; tp.querySelector('.ch-m').textContent = left;
          const sp = m.querySelector('.ch-sus'); sp.hidden = !(job && kind === 'tail'); sp.querySelector('.ch-k').textContent = OEI18n.t('pursuit.sus');
          [...sp.querySelectorAll('.ch-dots i')].forEach((d, i) => d.classList.toggle('on', i < dots));
          const lp = m.querySelector('.ch-lost'); lp.hidden = !lost; lp.textContent = lost;
          const rp = m.querySelector('.ch-res'); rp.hidden = !res; rp.textContent = res;
          shown = key;
        }
        const p = job && targetAt();
        if (p && ctx.yaw) { // (the way to it, turned as you turn: the corner's arrow, as the fare's)
          const me = ctx.me(), deg = Math.round(((Math.atan2(p.x - me.x, p.y - me.y) - ctx.yaw()) * 180 / Math.PI % 360 + 540) % 360 - 180);
          if (dirShown == null || Math.abs(deg - dirShown) >= 3) { m.querySelector('.ch-to .dir').style.transform = `rotate(${deg}deg)`; dirShown = deg; }
        }
      }
      if (m.hidden === on) { m.hidden = !on; if (on) { m.classList.remove('new'); void m.offsetWidth; m.classList.add('new'); } }
    }

    // ---- people: a rig of the crowd's characters, sat in a car or stood on the street
    function person(want, real = false) { // (real: one of the crowd's characters loaded, never a stand-in: a rider posed by its bones)
      for (let k = 0; k < 4; k++) {
        const look = ctx.look(want);
        if (!look) return null;
        if (real && !(ctx.ready && ctx.ready(look.character))) continue;
        const rig = ctx.rig(look);
        if (!rig || !rig.root || rig.pending) continue;
        rig.want = want;
        return rig;
      }
      st.miss = `nobody to cast (${want || 'anyone'})`;
      return null;
    }
    // someone sat in a car's seat: a few of the crowd's characters tried, as a ride's driver is (one too tall for the roof
    // passed over for the next), nobody rather than a head through it
    function sitIn(C, seat, want) {
      for (let k = 0; k < 5; k++) { const rig = person(want); if (!rig) return null; if (seatIn(C, rig, seat)) return rig; }
      return null;
    }
    function seatIn(C, rig, seat) {
      C.sit(rig, seat);
      if (seat === 'driver' && C.clearance && C.clearance(rig, seat) < 0) { if (rig.root.parent) rig.root.parent.remove(rig.root); return false; } // (too tall for the roof at the wheel, as rides.js asks it: the next one; the back seat sits anyone, as fares.js does)
      return true;
    }
    const drop = rig => { if (rig && rig.root && rig.root.parent) rig.root.parent.remove(rig.root); };
    function placeRig(o) {
      const z = ctx.floor(o.x, o.y, o.z + 0.6);
      if (z != null && Math.abs(z - o.z) < 1) o.z = z;
      o.rig.root.position.copy(W(o.x, o.y, o.z));
      o.rig.root.rotation.y = Math.PI - o.h;
    }
    function stepTo(o, tx, ty, dt, pace = 1.3) {
      const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy);
      if (d < 0.05) return 0;
      const s = Math.min(d, pace * dt);
      o.x += dx / d * s; o.y += dy / d * s;
      o.h += ang(Math.atan2(dx, dy) - o.h) * Math.min(1, dt * 7);
      return dt > 0 ? s / dt : 0;
    }

    // ---- where the pursued is, and how far from you
    // (seen from where you sit or stand, your eyes, not from the camera behind you: under the JR viaduct the chase camera,
    // held under its deck, looked at a taxi 28 m ahead through the deck's edge and counted it out of sight; on the screen it
    // must be too, the camera's frame)
    const eye = me => [me.x, me.y, me.z + (me.mode === 'car' ? 1.25 : 1.55)];
    // the one rule for "in sight": within NEAR, or in the frame and seen from your eyes; what counts a pursuit lost and what
    // may move a pursued vehicle on out of sight are the same rule (a taxi stood 10 m ahead of you, in sight by this rule,
    // was moved on by the camera's frame alone: the rail session's runner, 8 December)
    function inSight(x, y, z, far = 170) { const me = ctx.me(), d = Math.hypot(x - me.x, y - me.y); return d < NEAR || (d < far && ctx.seen(x, y, z, eye(me))); }
    function targetAt() { if (!job) return null; const s = job.o.drv.st; return { x: s.x, y: s.y, z: s.z, h: s.h, v: s.v }; }
    function tierNow() {
      const me = ctx.me();
      return tierOf({ minute: ctx.minute(), rain: ctx.rain(), traffic: ctx.traffic(me.x, me.y) });
    }
    // a flight away from you: a place the map names, a trip of `trip` m by road from `from`, the farthest from you first
    // (the places a trip of that length can reach, by the straight line to them (a way by road is never shorter), the likeliest
    // first: for a flight away from you the farthest from you, else the one nearest the trip's middle. Tried six in random order,
    // on a phone, whose district's roads reach few of the places the map names, every one of a taxi's ways failed and its
    // phone rang for nothing, or a tail began nothing: the phone's runs of 11 December)
    function wayFrom(from, trip, awayFrom) {
      const mid = (trip[0] + trip[1]) / 2 / 1.3;
      // (ahead of it first: a place behind it is reached round a block or two, its way twice its straight line and more, and
      // ten such tried for a taxi found no way of a short trip's length six taxis running, the check's run of 11 December)
      const hx = from.h != null ? Math.sin(from.h) : 0, hy = from.h != null ? Math.cos(from.h) : 0;
      const list = (ctx.places(from.x, from.y) || []).map(d => ({ d, line: Math.hypot(d.at[0] - from.x, d.at[1] - from.y) }))
        .filter(q => q.line <= trip[1])
        .map(q => Object.assign(q, { score: awayFrom ? -Math.hypot(q.d.at[0] - awayFrom.x, q.d.at[1] - awayFrom.y) : Math.abs(q.line - mid) + Math.random() * 40 + (1 - ((q.d.at[0] - from.x) * hx + (q.d.at[1] - from.y) * hy) / Math.max(1, q.line)) * mid * 0.6 }));
      list.sort((a, b) => a.score - b.score);
      let tries = 0;
      for (const q of list) {
        if (++tries > 14) break; // (a search by road each: a few, never every place the map names, in one frame)
        const rt = ctx.route(from, q.d.at[0], q.d.at[1]);
        if (rt && rt.pts && rt.pts.length > 1 && rt.len >= trip[0] && rt.len <= trip[1]) return { rt, dest: q.d };
      }
      return null;
    }
    function drive(o, rt, from, cruise) {
      const opts = Object.assign(ctx.guard(o.C), { keep: ctx.keep, from: from.kerb ? 'kerb' : 'lane', v: from.v || 0, lights: ctx.junctions, priority: false, now: ctx.clock, cruise, id: 'chase' });
      if (o.drv && o.drv.leave) o.drv.leave();
      o.drv = OECars.chauffeur(o.C, rt, Object.assign({}, opts, o.drv ? { at: o.drv.st } : {}));
      o.drv.opts = opts;
      o.phase = 'driving'; o.pickup = rt.to;
    }

    // ================================================================ tail a taxi
    // a taxi of the traffic just ahead of your car, in view, on the move or at a light, which can be followed somewhere
    function taxiAhead() {
      const me = ctx.me();
      if (me.mode !== 'car') return null;
      const fx = Math.sin(me.h), fy = Math.cos(me.h);
      let best = null;
      for (const c of ctx.cars.live) {
        if (!c.taxi || c.line < 0 || c.park) continue;
        const dx = c.x - me.x, dy = c.y - me.y, along = dx * fx + dy * fy, across = Math.abs(-dx * fy + dy * fx);
        if (along < AHEAD[0] || along > AHEAD[1] || across > 14 || Math.abs(c.z - me.z) > 3) continue;
        if (Math.abs(ang(c.h - me.h)) > 1.0) continue; // (going your way)
        if (!ctx.seen(c.x, c.y, c.z + 1.2)) continue;
        if (!best || along < best.along) best = { c, along };
      }
      return best ? best.c : null;
    }
    function offerTick(dt) {
      if (job || ring || ctx.busy()) return;
      if ((offerT -= dt) > 0) return;
      const c = taxiAhead();
      if (!c) { offerT = 1.5; return; }
      ringFor(c);
    }
    // a way from where a traffic car is, as it faces: the trip asked, else any within reason (a phone's district has fewer
    // places a trip's length off)
    // a tailed taxi's way: a trip of TAIL's length and no other. (A fallback to any way up to 2.5 km, for a taxi with none of
    // that length, took a tail 2.1 km, out of the hero level and past the check's ten minutes: main's run 1626.) Answered,
    // the place it rang for is tried first, from where the taxi has got to since
    const wayOf = (c, dest = null) => {
      const from = { line: c.line, s: c.s, dir: c.dir, v: Math.max(0, c.v), x: c.x, y: c.y, z: c.z, h: c.h };
      if (dest) { const rt = ctx.route(from, dest.at[0], dest.at[1]); if (rt && rt.pts && rt.pts.length > 1 && rt.len >= TAIL.trip[0] * 0.7 && rt.len <= TAIL.trip[1]) return { rt, dest }; }
      return wayFrom(from, TAIL.trip, null);
    };
    function ringFor(c, who = null) {
      // (never rung for a taxi that can go nowhere: answered, it began nothing, the phone's run of 11 December)
      const way = wayOf(c);
      if (!way) { ev('noway'); offerT = 3; return false; }
      const min = ctx.minute(), due = CLIENTS.filter(q => within(min, q.from, q.to));
      const cl = who ? CLIENTS.find(q => q.id === who) : pick(due.filter(q => !(book.clients[q.id] || {}).done).length ? due.filter(q => !(book.clients[q.id] || {}).done) : due);
      ring = { c, client: cl || CLIENTS[2], t: OFFER.hold, C: null, warm: false, dest: way.dest };
      // the taxi's own model made now, while the phone rings, hidden and compiled: a car is drawn whole or not at all (world.js
      // gate, issue 241), and one made as you said yes stood invisible under its driver and passenger for the seconds its
      // programs took to link (the stills of 6 December)
      { const r = ring; r.C = ctx.car('Car_Taxi', c.hex); r.C.group.visible = false; Promise.resolve(ctx.warm ? ctx.warm(r.C.group) : null).catch(() => {}).then(() => { r.warm = true; }); }
      st.offers++; st.phase = 'ring'; st.kind = 'tail'; st.client = ring.client.id;
      if (ctx.A && ctx.A.chime) ctx.A.chime();
      ev('ring', { client: ring.client.id });
      return true;
    }
    function ringTick(dt) {
      if (!ring) return;
      ring.t -= dt;
      const c = ring.c;
      if (ring.t <= 0 || c.line < 0 || ctx.me().mode !== 'car') { if (ring.C) ring.C.dispose(); ring = null; if (!job) st.phase = 'off'; offerT = OFFER.every[0] + Math.random() * (OFFER.every[1] - OFFER.every[0]); }
    }
    function answer() {
      if (!ring) return;
      const r = ring, c = r.c, id = r.client.id;
      ring = null;
      const car = ctx.describe({ hex: c.hex, model: 'Car_Taxi' });
      const who = { name: T(`who.${id}`) };
      const lines = [T(`call.${id}.1`, { car }), T(`call.${id}.2`, { car })];
      st.phase = 'call';
      ctx.ask(who, lines, [{ text: OEI18n.t('pursuit.choice.follow'), id: 'yes' }, { text: OEI18n.t('pursuit.choice.no'), id: 'no' }], ch => {
        if (!ch || ch.id !== 'yes') { if (r.C) r.C.dispose(); st.phase = 'off'; ev('declined'); offerT = OFFER.every[1]; return; }
        if (!startTail(c, r.client, r.C, r.dest)) { if (r.C) r.C.dispose(); st.phase = 'off'; ctx.toast(T('tail.gone_before')); offerT = OFFER.every[0]; }
      });
    }
    function startTail(c, client, made = null, dest = null) {
      if (job || !c || c.line < 0) return false;
      const from = { line: c.line, s: c.s, dir: c.dir, v: Math.max(0, c.v), x: c.x, y: c.y, z: c.z, h: c.h };
      const way = wayOf(c, dest);
      if (!way) { ev('noway'); return false; }
      const C = made || ctx.car('Car_Taxi', c.hex);
      C.group.visible = true;
      const o = { chase: true, kind: 'tail', C, hex: c.hex, model: 'Car_Taxi', phase: 'driving', t0: ctx.clock(), drv: null };
      drive(o, way.rt, from, 13);
      Object.assign(o.drv.st, { x: c.x, y: c.y, z: c.z, h: c.h });
      ctx.cars.take(c);
      o.driver = sitIn(C, 'driver', null);
      o.back = sitIn(C, 'rear_left', client.want) || sitIn(C, 'rear_left', null);
      if (o.back && ctx.warm) ctx.warm(o.back.root);
      const tr = tierNow();
      job = { kind: 'tail', o, client: client.id, dest: way.dest, name: ctx.describe({ hex: c.hex, model: 'Car_Taxi' }), t0: ctx.clock(), unseen: TAIL.unseen[tr.n - 1], far: TAIL.far[tr.n - 1], seenT: 0, allT: 0, out: null };
      Object.assign(st, { phase: 'tail', kind: 'tail', tier: tr.n, why: tr.why, sus: 0, peak: 0, lostT: 0, t: 0, inSight: 0, result: '', reason: '', client: client.id, dest: way.dest.name, trip: Math.round(way.rt.len), hit: null, dead: 0, through: 0 }); // (each pursuit's own count of the crowd gone through: carried over, one pursuit's was every later one's)
      book.tail.n++; keep();
      ev('tail', { client: client.id, dest: way.dest.name, trip: Math.round(way.rt.len), tier: tr.n });
      ctx.toast(`<b>${OEI18n.t('pursuit.word.tail')}</b><span>${T('tail.go', { car: job.name })}</span>`);
      return true;
    }
    function tailTick(dt) {
      const o = job.o, s = o.drv.st, me = ctx.me();
      job.allT += dt; st.t = ctx.clock() - job.t0;
      if (job.out) return revealTick(dt);
      const d = Math.hypot(s.x - me.x, s.y - me.y); st.d = d;
      const seen = inSight(s.x, s.y, s.z + 1.2, job.far);
      if (seen) { job.seenT += dt; st.lostT = Math.max(0, st.lostT - dt * 3); } else st.lostT += dt;
      st.blind = seen || !ctx.blind ? '' : ctx.blind(s.x, s.y, s.z + 1.2, eye(me)); // (why not, for the checks' lines)
      st.inSight = job.seenT / Math.max(0.01, job.allT);
      // suspicion: close behind it as it moves, more on its bumper; close at a stop only a little (a queue at a light
      // puts anyone behind it); hanging back lets it go
      const T2 = st.tier - 1, moving = Math.abs(s.v) > CRAWL; // (in a crawling queue everyone is close behind someone: only on the move does it look like following)
      // (on the move, close is a time, as drivers judge a car on their tail: under GAP s behind it, and on its bumper under
      // TIGHT s or inside BUMPER m; 13 m behind a taxi at 5 m/s is a queue's gap, at 12 m/s it is following)
      const gapT = d / Math.max(1, Math.abs(s.v));
      // (and only behind it, going its way: a taxi turned back on a new way round a jam, driving past you head on, is not
      // being followed; read so, it was 'on your bumper' as it passed, the phone's run of 11 December)
      const behind = me.mode === 'car' && ((me.x - s.x) * Math.sin(s.h) + (me.y - s.y) * Math.cos(s.h)) < 0 && Math.cos(ang(me.h - s.h)) > 0.5;
      // (its bumper is the gap between the two cars' ends, not their middles: 5 m from middle to middle is under a car's length
      // and a gap, and a car pulled up 0.9 m from its bumper through two minutes of a queue was never on it, a runner's 11 December)
      const ends = d - (me.half || 2.3) - (o.C.half || 2.3);
      if (!behind) st.sus -= TAIL.fall * dt;
      else if (!moving) { if (ends < TAIL.bumper) st.sus += TAIL.still * dt; } // (stood in a queue or at a light, anyone is behind someone: only pulled up on its bumper does it count; a jam's 40 s at 13 m filled the meter)
      else if (gapT < TAIL.tight || ends < TAIL.bumper) st.sus += TAIL.inside[T2] * dt;
      else if (gapT < TAIL.gap) st.sus += TAIL.rise[T2] * (1 - (gapT - TAIL.tight) / (TAIL.gap - TAIL.tight)) * dt;
      else st.sus -= TAIL.fall * dt;
      st.sus = clamp(st.sus, 0, 1); st.peak = Math.max(st.peak, st.sus);
      if (st.sus >= 1) return end('lost', 'made');
      if (st.lostT > job.unseen) return end('lost', 'gone');
      if (me.mode !== 'car') { job.foot = (job.foot || 0) + dt; if (job.foot > 25) return end('lost', 'left'); } else job.foot = 0;
      if (s.done) alight();
    }
    // pulled in where it was going: whoever was in the back gets out on the kerb's side and walks off along the pavement
    function alight() {
      const o = job.o, s = o.drv.st, C = o.C;
      const fx = Math.sin(s.h), fy = Math.cos(s.h), lx = -fy, ly = fx; // (left of the car)
      let side = 0;
      for (const sg of [1, -1]) { const x = s.x + lx * sg * (C.hw + 1.4), y = s.y + ly * sg * (C.hw + 1.4); if (!ctx.carriageway(x, y) && ctx.floor(x, y, s.z + 0.8) != null) { side = sg; break; } }
      if (!side) side = ctx.keep > 0 ? 1 : -1;
      const door = [s.x + lx * side * (C.hw + 0.5) - fx * 0.6, s.y + ly * side * (C.hw + 0.5) - fy * 0.6], kerb = [s.x + lx * side * (C.hw + 1.6), s.y + ly * side * (C.hw + 1.6)];
      const on = [kerb[0] + fx * 3 + lx * side * 3, kerb[1] + fy * 3 + ly * side * 3];
      let rig = o.back;
      if (rig) { drop(rig); rig.root.scale.setScalar(1); rig.legRake = rig.reach = null; ctx.world.add(rig.root); }
      else rig = person(job.client ? (CLIENTS.find(q => q.id === job.client) || {}).want : null);
      o.back = null;
      const z1 = ctx.floor(kerb[0], kerb[1], s.z + 0.8);
      job.out = rig ? { rig, x: door[0], y: door[1], z: s.z, h: Math.atan2(lx * side, ly * side), path: [kerb, on], wait: 1.2, z1: z1 != null ? z1 : s.z, t: 0, seen: false } : { rig: null, x: kerb[0], y: kerb[1], z: s.z, h: 0, path: [], wait: 0, t: 0, seen: false };
      st.phase = 'reveal';
      ev('arrived', { at: [+s.x.toFixed(1), +s.y.toFixed(1)] });
    }
    function revealTick(dt) {
      const p = job.out, me = ctx.me();
      p.t += dt;
      let speed = 0;
      if (p.rig) {
        if ((p.wait -= dt) < 0 && p.path.length) { speed = stepTo(p, p.path[0][0], p.path[0][1], dt); if (p.z1 != null) p.z = p.z1; if (!speed) p.path.shift(); }
        placeRig(p);
        p.rig.animate(dt, speed, 'ground', ctx.clock());
      }
      const d = Math.hypot(p.x - me.x, p.y - me.y); st.d = d;
      if (p.t > 0.8 && (d < NEAR || (d < TAIL.see && ctx.seen(p.x, p.y, p.z + 1.3, eye(me))))) { p.seenT = (p.seenT || 0) + dt; if (p.seenT > 0.6) return end('won', 'seen'); }
      if (p.t > TAIL.reveal) return end('lost', 'missed');
    }

    // ================================================================ catch a phone snatcher
    function snatchTick(dt) {
      if (job || ring || ctx.busy()) return;
      if ((snatchT -= dt) > 0) return;
      snatchT = 3; // (tried again in a few seconds where nothing fits now)
      if (Math.random() < 0.6 && !snatchNow()) return;
    }
    // someone of the crowd at a kerb in view ahead of you, a cyclist at the kerb beside them, and a way away from you
    function snatchNow(force = false) {
      if (job) return false;
      const B = ctx.bike && ctx.bike();
      if (!B || !B.rider) { st.miss = 'nobike'; return false; }
      const me = ctx.me(), fx = Math.sin(me.h), fy = Math.cos(me.h);
      const cand = [];
      for (const p of ctx.crowd.P) {
        if (p.line < 0 || p.state !== 'walk' || p.seat || p.reg || p.lead >= 0 || p.mates || p.pz || Math.abs(p.z - me.z) > 3) continue;
        const dx = p.x - me.x, dy = p.y - me.y, d = Math.hypot(dx, dy), along = dx * fx + dy * fy;
        if (d < 14 || d > (force ? 90 : 60) || (along < 0 && !force)) continue;
        if (!p.look || !p.look.character) continue;
        cand.push({ p, d });
      }
      cand.sort((a, b) => a.d - b.d);
      const tried = new Set(), why = { near: cand.length, kerb: 0, seen: 0, road: 0, way: 0, stand: 0, cast: 0 };
      for (const { p } of cand) {
        const cell = `${Math.round(p.x / 15)},${Math.round(p.y / 15)}`;
        if (tried.has(cell) || tried.size >= 10) continue;
        tried.add(cell);
        const k = ctx.kerbFor(p.x, p.y, p.z);
        if (!k) { why.kerb++; continue; }
        if (!force && !ctx.seen(k.pose.x, k.pose.y, k.pose.z + 1)) { why.seen++; continue; } // (made to happen, by a harness: wherever you look)
        const pl = ctx.place(k.pose.x, k.pose.y, k.pose.z);
        if (!pl) { why.road++; continue; }
        const way = wayFrom(pl, SNATCH.trip, me);
        if (!way) { why.way++; continue; }
        // where the one robbed stands: the pavement beside the kerb
        const ox = p.x - k.pose.x, oy = p.y - k.pose.y, side = Math.sign(-ox * Math.cos(k.pose.h) + oy * Math.sin(k.pose.h)) || 1, lx = -Math.cos(k.pose.h) * side, ly = Math.sin(k.pose.h) * side;
        let stand = null;
        for (const r of [1.9, 2.4, 1.6, 2.9]) { const sx = k.pose.x + lx * r, sy = k.pose.y + ly * r, z = ctx.floor(sx, sy, p.z + 0.8); if (z != null && Math.abs(z - p.z) < 0.45 && !ctx.carriageway(sx, sy)) { stand = [sx, sy, z]; break; } }
        if (!stand) { why.stand++; continue; }
        const victim = ctx.rig(Object.assign({}, p.look, { clip: null }));
        const thief = person('M', true) || person(null, true);
        if (!victim || !victim.root || victim.pending || !thief) { drop(thief); why.cast++; why.castBy = !victim ? 'victim none' : !victim.root ? 'victim no root' : victim.pending ? 'victim pending' : `thief: ${st.miss}`; continue; }
        const R = B.rider(thief, 'mama');
        if (!R.ready) { R.remove(); drop(thief); st.miss = 'bike loading'; return false; } // (the bicycles' model asked for: the next try)
        // the walker swapped for the one robbed, where they were (as fares.js swaps a hailer)
        const reg = { goal: { x: p.x, y: p.y, face: null, pace: 0 } };
        if (ctx.crowd.enlist(q => q === p, p.x, p.y, p.z, p.h, reg) === p) ctx.crowd.dismiss(p); else p.line = -1;
        ctx.world.add(victim.root); ctx.world.add(thief.root);
        const C = { half: 0.9, hw: 0.35, top: 1.75, wheelbase: 1.08, seats: {}, bike: true };
        const o = { chase: true, kind: 'snatch', C, phase: 'driving', t0: ctx.clock(), drv: null, rider: R, rig: thief, lean: 0, steer: 0, foot: 1 };
        const tr = tierNow();
        drive(o, way.rt, Object.assign({}, pl, { kerb: true, v: 2.5 }), SNATCH.v[tr.n - 1]);
        const vi = { rig: victim, x: stand[0], y: stand[1], z: stand[2], h: Math.atan2(-lx, -ly), t: 0 };
        placeRig(vi);
        job = { kind: 'snatch', o, victim: vi, dest: way.dest, name: OEI18n.t('pursuit.name.cyclist'), t0: ctx.clock(), offerT: SNATCH.offer, chasing: false, unseen: SNATCH.unseen[tr.n - 1], far: SNATCH.far[tr.n - 1], tier: tr, seenT: 0, allT: 0 };
        Object.assign(st, { phase: 'snatch', kind: 'snatch', tier: tr.n, why: tr.why, sus: 0, peak: 0, lostT: 0, t: 0, inSight: 0, result: '', reason: '', client: '', dest: way.dest.name, trip: Math.round(way.rt.len), hit: null, dead: 0, through: 0 }); // (each pursuit's own count of the crowd gone through: carried over, one pursuit's was every later one's)
        st.snatches++;
        say('ひったくり！', T('snatch.cry'), () => [vi.x, vi.y, vi.z + 2.0]);
        if (ctx.A && ctx.A.whistle) ctx.A.whistle(0.4, 0, false);
        ev('snatch', { at: [+stand[0].toFixed(1), +stand[1].toFixed(1)], trip: Math.round(way.rt.len), tier: tr.n });
        return true;
      }
      st.miss = `no kerb: ${JSON.stringify(why)}`; return false;
    }
    function giveChase() {
      if (!job || job.kind !== 'snatch' || job.chasing) return;
      job.chasing = true; job.t0 = ctx.clock(); st.phase = 'chase';
      book.snatch.n++; keep();
      ev('chase', { mode: ctx.me().mode });
      ctx.toast(`<b>${OEI18n.t('pursuit.word.snatch')}</b><span>${T('snatch.go')}</span>`);
    }
    function chaseTick(dt) {
      const o = job.o, s = o.drv.st, me = ctx.me(), vi = job.victim;
      vi.t += dt;
      if (vi.rig) { placeRig(vi); vi.rig.animate(dt, 0, 'ground', ctx.clock()); }
      const d = Math.hypot(s.x - me.x, s.y - me.y); st.d = d;
      if (!job.chasing) {
        if ((job.offerT -= dt) <= 0) { ev('let go'); return end('let', 'let'); }
        return;
      }
      if (job.caught) return caughtTick(dt);
      job.allT += dt; st.t = ctx.clock() - job.t0;
      const seen = inSight(s.x, s.y, s.z + 1.0, job.far);
      if (seen) { job.seenT += dt; st.lostT = Math.max(0, st.lostT - dt * 3); } else st.lostT += dt;
      st.inSight = job.seenT / Math.max(0.01, job.allT);
      if (st.lostT > job.unseen || st.t > SNATCH.limit) return end('lost', 'gone');
      // a way on when this one runs out, away from you again
      if (s.end - s.s < 25 && !job.onward) {
        job.onward = true;
        const pl = ctx.place(s.x, s.y, s.z);
        const way = pl && wayFrom(Object.assign(pl, { v: s.v }), [200, 1600], me);
        if (way) { drive(o, way.rt, { v: s.v }, o.drv.opts.cruise); job.onward = false; ev('onward', { trip: Math.round(way.rt.len) }); }
      }
      if (s.done) return end('lost', 'gone');
      // where you are against them: along their heading (ahead +) and across it
      const fx = Math.sin(s.h), fy = Math.cos(s.h), dx = me.x - s.x, dy = me.y - s.y, along = dx * fx + dy * fy, across = Math.abs(-dx * fy + dy * fx);
      if (me.mode === 'car') {
        // your car's body against the bicycle: inside it and moving, a hit
        const hx = Math.sin(me.h), hy = Math.cos(me.h), lx2 = (s.x - me.x) * hx + (s.y - me.y) * hy, ly2 = Math.abs(-(s.x - me.x) * hy + (s.y - me.y) * hx);
        if (Math.abs(lx2) < me.half + SNATCH.ram && ly2 < me.hw + SNATCH.ram && Math.abs(me.v - s.v) > 1.5) { st.hit = { what: 'bicycle', v: +Math.abs(me.v).toFixed(1), rule: 'body', dv: +(me.v - s.v).toFixed(1), lx: +lx2.toFixed(1), ly: +ly2.toFixed(1) }; return end('lost', 'rammed'); }
        // (and your car's step touched it, whatever the speeds came to after: the bump that touched the bicycle pushed your
        // car alongside it at its pace, and a catch was read where a ram had landed, on the fastest runner of 9 December)
        if (touched()) { st.hit = { what: 'bicycle', v: +Math.abs(me.v).toFixed(1), rule: 'touch' }; return end('lost', 'rammed'); }
        if (d < SNATCH.reach && along > -1.0 && across < 4.5 && Math.abs(me.v - s.v) < SNATCH.closing) return catchIt('car');
        if (Math.abs(me.v) > 16.7) { job.fastT = (job.fastT || 0) + dt; const K = ctx.koban && ctx.koban(); if (K && job.fastT > 2 && ctx.clock() - (job.kobanT || -99) > 12) { job.kobanT = ctx.clock(); if (K.note('reckless', { x: me.x, y: me.y })) ev('koban'); } } else job.fastT = 0;
      } else if (me.mode === 'bike') {
        if (d < SNATCH.ride && along > -0.8) return catchIt('bike');
      } else if (me.mode === 'foot') {
        if (d < SNATCH.foot && Math.abs(s.v) < SNATCH.crawl) return catchIt('foot');
      }
    }
    function catchIt(how) {
      const o = job.o;
      job.caught = { how, t: 0, said: false };
      o.hold = true;
      st.phase = 'caught';
      ev('caught', { how, t: +st.t.toFixed(1) });
      if (ctx.A && ctx.A.thump) ctx.A.thump();
      const s = o.drv.st;
      say('すみません…', T('snatch.sorry'), () => [s.x, s.y, s.z + 2.1]);
    }
    function caughtTick(dt) {
      const c = job.caught;
      c.t += dt;
      if (c.t > 2.2 && !c.said) {
        c.said = true;
        const P = ctx.purse && ctx.purse();
        if (P) { P.show({ for: 5, which: 'cash' }); P.earn(SNATCH.thanks, 'thanks', 'cash'); }
        end('won', 'caught');
        ctx.ask({ name: T('who.owner') }, [T('snatch.thanks.1'), T('snatch.thanks.2', { yen: `¥${SNATCH.thanks.toLocaleString('en-US')}` })], null, () => {});
      }
    }

    // ================================================================ the end of a pursuit, either way
    function end(result, reason) {
      const j = job;
      if (!j) return;
      job = null;
      st.result = result; st.reason = reason; st.phase = 'end';
      endT = 7;
      const k = j.kind === 'tail' ? 'tail' : 'snatch';
      if (result === 'won') {
        st.won++;
        const sc = scoreOf(k, st.tier, { peak: st.peak, inSight: st.inSight, t: st.t });
        st.score = sc;
        const b = book[k]; b.won++;
        if (sc > (b.best || 0)) b.best = sc;
        if (!b.bestT || st.t < b.bestT) b.bestT = +st.t.toFixed(1);
        st.best = b.best;
        if (k === 'tail') { const c = book.clients[j.client] || (book.clients[j.client] = { done: 0 }); c.done = (c.done || 0) + 1; }
        keep();
        if (ctx.A && ctx.A.chime) ctx.A.chime();
      } else if (result === 'lost') { st.lost++; st.score = 0; }
      ev('end', { result, reason, t: +st.t.toFixed(1), score: st.score, tier: st.tier });
      // the words that close it
      if (k === 'tail') {
        if (result === 'won') {
          const lines = [T(`reveal.${j.client}`), T(`payoff.${j.client}.1`), T(`payoff.${j.client}.2`)];
          setTimeout(() => ctx.ask({ name: T(`who.${j.client}`) }, lines, null, () => {}), 1600);
        } else ctx.toast(`<b>${OEI18n.t('pursuit.word.tail')}</b><span>${T(`end.${reason}`)}</span>`);
      } else if (result !== 'won' && reason !== 'let') ctx.toast(`<b>${OEI18n.t('pursuit.word.snatch')}</b><span>${T(`end.${reason}`)}</span>`);
      if (reason === 'let') endT = 0;
      // what it leaves: the vehicle driven on (or stood, caught) until nobody sees it, the people walking off
      gone.push({ o: j.o, t0: ctx.clock(), victim: j.victim || null, out: j.out || null, stand: !!j.caught });
      offerT = OFFER.every[0] + Math.random() * (OFFER.every[1] - OFFER.every[0]);
      snatchT = SNATCH_AT.every[0] + Math.random() * (SNATCH_AT.every[1] - SNATCH_AT.every[0]);
    }
    function goneTick(dt) {
      for (let i = gone.length - 1; i >= 0; i--) {
        const g = gone[i], o = g.o, s = o.drv.st, a = ctx.clock() - g.t0;
        if (!s.done && !g.stand) stepVehicle(o, dt); else s.v = 0, drawVehicle(o, dt);
        if (g.victim && g.victim.rig) { const v = g.victim; if (!v.walk) v.walk = [[v.x + Math.sin(v.h + Math.PI / 2) * 20, v.y + Math.cos(v.h + Math.PI / 2) * 20]]; let sp = 0; if (a > 3 && v.walk.length) { sp = stepTo(v, v.walk[0][0], v.walk[0][1], dt); if (!sp) v.walk.shift(); } placeRig(v); v.rig.animate(dt, sp, 'ground', ctx.clock()); }
        if (g.out && g.out.rig) { const p = g.out; let sp = 0; if (p.path.length) { sp = stepTo(p, p.path[0][0], p.path[0][1], dt); if (!sp) p.path.shift(); } placeRig(p); p.rig.animate(dt, sp, 'ground', ctx.clock()); }
        const unseen = !ctx.seen(s.x, s.y, s.z + 1);
        if ((a > 4 && unseen && (!g.victim || !ctx.seen(g.victim.x, g.victim.y, g.victim.z + 1)) && (!g.out || !g.out.rig || !ctx.seen(g.out.x, g.out.y, g.out.z + 1))) || a > 90) {
          dispose(o); if (g.victim) drop(g.victim.rig); if (g.out) drop(g.out.rig);
          gone.splice(i, 1);
        }
      }
    }
    function dispose(o) {
      if (o.drv && o.drv.leave) o.drv.leave();
      if (o.rider) o.rider.remove();
      drop(o.rig); drop(o.driver); drop(o.back);
      if (o.C && o.C.dispose) o.C.dispose();
    }

    // ---- the pursued vehicle's step: the rides' driver on its way, then drawn where it is
    function stepVehicle(o, dt) {
      const prev = o.drv.st.s, px = o.drv.st.x, py = o.drv.st.y;
      // (two ways round a jam at most: each the rides' driver takes is up to a quarter longer and goes on to the same kerb, and
      // a tailed taxi in the rain took one after another, 2.3 km on a trip of 380 m and 800 m out of the hero level; after two
      // it waits its jam out, turned round or the jam's head asked out of the way as any ride is: rides.js)
      if ((o.rerouted || 0) >= 2) o.rerouteT = ctx.clock();
      ctx.step(o, dt);
      const s = o.drv.st;
      // (a pursued car never leaps: one moved more than its speed could take it in a step is recorded, for a harness to see)
      if (Math.hypot(s.x - px, s.y - py) > 10 + 30 * dt) ev('leap', { from: [+px.toFixed(1), +py.toFixed(1)], to: [+s.x.toFixed(1), +s.y.toFixed(1)] });
      // a dead end, out of sight: stood 45 s without getting on, at no red light, it is moved on its way (as a ride late for you is: rides.js)
      // (a red's wait is not a dead end: its own line or the next one ahead of it, a queue's, showing red or amber now)
      const red = /red|amber/.test(s.junction || '') || (s.lineNext && s.lineNext.j && s.lineNext.j.sig && ctx.junctions && ctx.junctions.light(s.lineNext) !== 'g');
      if (s.s - prev > 0.05 || o.hold || red) o.stillT = 0; else o.stillT = (o.stillT || 0) + dt;
      if (o.stillT > 45 && !inSight(s.x, s.y, s.z + 1.2) && s.end - s.s > 30) { o.drv.jump(s.s + 20); o.stillT = 0; st.dead++; ev('unstuck'); }
      drawVehicle(o, dt);
    }
    function drawVehicle(o, dt) {
      const s = o.drv.st;
      if (o.C.bike) {
        const R = o.rider;
        if (!R) return;
        R.undo();
        o.rig.animate(dt, 0, 'ground', ctx.clock());
        const want = clamp(Math.atan(s.v * s.v * Math.tan(clamp(s.steer || 0, -0.6, 0.6)) / (o.C.wheelbase * 9.81)), -0.5, 0.5); // (the lean a steady turn balances: bike.js)
        o.lean += (want - o.lean) * Math.min(1, dt * 4);
        o.foot = clamp(o.foot + (Math.abs(s.v) < 0.4 ? dt * 2.5 : -dt * 4), 0, 1);
        o.steer += (clamp((s.steer || 0) * 0.6, -0.5, 0.5) - o.steer) * Math.min(1, dt * 6);
        R.place(s.x, s.y, s.z, s.h, Math.abs(s.v), o.steer, o.lean * (1 - o.foot) - 0.12 * o.foot, dt, o.foot);
        return;
      }
      const night = ctx.night ? ctx.night() : 0;
      o.C.place(s.x, s.y, s.z, s.h, s.pitch, 0);
      o.C.animate(dt, { v: s.v, h: s.h, steer: s.steer, brake: s.brake, signal: s.signal, hazard: !!s.done, night: Math.max(night, 0.45 * OECars.weather.lamps), on: true, inside: false, near: s.gap, sign: false });
      if (o.driver) o.driver.animate(dt, 0, 'sit', ctx.clock());
      if (o.back) o.back.animate(dt, 0, 'sit', ctx.clock());
    }

    // ================================================================ each frame
    function tick(dt, hide) {
      if (!ctx.on()) { if (job || ring || gone.length) clear(); panelTick(); return; }
      if (dt > 0) {
        ringTick(dt);
        const me = ctx.me();
        if (!job && !ring && ownAccord()) { if (me.mode === 'car') offerTick(dt); snatchTick(dt); }
        if (job) {
          if (!(job.kind === 'tail' && job.out)) stepVehicle(job.o, dt); else drawVehicle(job.o, dt);
          // nobody of the crowd inside the pursued's body while it moves (the driver stops for them: this is the record a
          // harness reads, never a rule the game leans on)
          crowdThrough(job.o);
          if (job && job.kind === 'tail') tailTick(dt); else if (job) chaseTick(dt);
        }
        goneTick(dt);
        if (endT > 0 && (endT -= dt) <= 0) { endT = 0; if (!job) st.phase = 'off'; }
      }
      bubble(dt, hide);
      { const now = performance.now(); if (now - panelT > 200) { panelT = now; panelTick(); } } // (five times a second of the wall's clock: a world held still still shows where you are)
    }
    let panelT = 0;
    function crowdThrough(o) {
      const s = o.drv.st;
      if (Math.abs(s.v) < 1) return;
      const fx = Math.sin(s.h), fy = Math.cos(s.h), C = o.C;
      for (let i = 0, n = Math.min(ctx.crowd.active, ctx.crowd.P.length); i < n; i++) {
        const p = ctx.crowd.P[i];
        if (p.line < 0 && !p.pz) continue;
        if (Math.abs(p.x - s.x) > 4 || Math.abs(p.y - s.y) > 4 || Math.abs(p.z - s.z) > 2) continue;
        const dx = p.x - s.x, dy = p.y - s.y, a = dx * fx + dy * fy, b = -dx * fy + dy * fx;
        if (Math.abs(a) < C.half - 0.1 && Math.abs(b) < C.hw - 0.05) { st.through = (st.through || 0) + 1; ev('through', { at: [+p.x.toFixed(1), +p.y.toFixed(1)], v: +s.v.toFixed(1), a: +a.toFixed(1), b: +b.toFixed(1), who: `${p.line >= 0 ? 'line ' + p.line : 'off'}${p.pz ? ' pz' : ''}${p.cross ? ' crossing' : ''}${p.wait ? ' waiting' : ''} v ${(+(p.v || p.speed || 0)).toFixed(1)}`, why: `${s.intent || ''} ${s.junction || ''}`.trim() }); return; }
      }
    }

    function action() {
      if (ring && ctx.me().mode === 'car') return { key: 'E', walk: true, text: OEI18n.t('pursuit.act.answer'), act: answer };
      if (job && job.kind === 'snatch' && !job.chasing && job.offerT > 0) return { key: 'E', walk: true, text: OEI18n.t('pursuit.act.chase'), act: giveChase };
      return null;
    }
    function jolt(kind, what) {
      if (!job) return;
      if (kind === 'red' && job.kind === 'tail' && !job.out && st.d < 80) { st.sus = clamp(st.sus + TAIL.red, 0, 1); st.peak = Math.max(st.peak, st.sus); ev('red'); if (st.sus >= 1) end('lost', 'made'); return; } // (each way out returns: the job is gone once ended)
      if (kind === 'bump' && what === 'person' && job.kind === 'snatch' && job.chasing && !job.caught) { st.hit = { what: 'person' }; end('lost', 'hurt'); return; }
      // (your car into the bicycle: the cars' own bump, the bicycle a body of the traffic's to your car, game.js cars.extra)
      if (kind === 'bump' && what === 'car' && job.kind === 'snatch' && job.chasing && !job.caught && touched()) { st.hit = { what: 'bicycle', rule: 'bump' }; end('lost', 'rammed'); return; }
      if (kind === 'bump' && what === 'car' && job.kind === 'tail' && !job.out && touched()) { st.sus = 1; st.peak = 1; end('lost', 'made'); return; }
    }
    // your car's step touched the pursued's body (game.js carBoxes onHit): a bump this frame was into it, not into a car of
    // the traffic queued beside it (which, counted by distance, blew a tail in a jam: the runners, 7 December)
    function touch(o, by) { // (by: the car whose step touched it, recorded with where both stood, for the checks' lines)
      // (a touch is a ram where your car was closing on it, its speed read as the step met it, before the bump took it
      // away: stood at the Scramble's line beside a stood cyclist, your car was pushed onto the bicycle by the people
      // crossing, as a car's step pushes it out of a person, at no speed at all, and that was read as your ram, a desktop
      // in the rain one cut-off in seven, main's runs 1933 and 1950. Closing under 1 m/s is a nudge, not a ram)
      const s0 = o.drv.st, dx = s0.x - (by ? by.x : s0.x), dy = s0.y - (by ? by.y : s0.y), dl = Math.hypot(dx, dy) || 1;
      const close = by ? ((by.vx != null ? by.vx : Math.sin(by.h) * (by.v || 0)) - Math.sin(s0.h) * s0.v) * dx / dl + ((by.vy != null ? by.vy : Math.cos(by.h) * (by.v || 0)) - Math.cos(s0.h) * s0.v) * dy / dl : 9;
      if (close >= 1) o.touchT = ctx.clock();
      if (job && job.o === o) { const s = o.drv.st; ev('touch', { close: +close.toFixed(1), it: [+s.x.toFixed(1), +s.y.toFixed(1), +s.h.toFixed(2), +s.v.toFixed(1)], by: by ? [+by.x.toFixed(1), +by.y.toFixed(1), +by.h.toFixed(2), +(by.v || 0).toFixed(1)] : null }); }
    }
    const touched = () => !!(job && job.o.touchT != null && ctx.clock() - job.o.touchT < 0.5);
    function cars() {
      const out = [];
      if (job) out.push(job.o);
      for (const g of gone) out.push(g.o);
      return out;
    }
    function clear() {
      ring = null;
      if (job) { dispose(job.o); if (job.victim) drop(job.victim.rig); if (job.out) drop(job.out.rig); job = null; }
      for (const g of gone) { dispose(g.o); if (g.victim) drop(g.victim.rig); if (g.out) drop(g.out.rig); }
      gone.length = 0; endT = 0; sayT = -1; el.style.opacity = '0';
      st.phase = 'off';
    }
    return {
      tick, action, jolt, touch, cars, clear, state: st, book: () => book,
      get job() { return job; }, get ringing() { return !!ring; }, get ready() { return !!(ring && ring.warm); },
      offer: () => { const c = taxiAhead(); return c ? ringFor(c) : false; }, answer,
      start: (kind, opt = {}) => (kind === 'snatch' ? snatchNow(true) && (opt.chase === false || (giveChase(), true)) : false),
      taxiAhead, tierOf, scoreOf, TAIL, SNATCH, person, // (person: someone cast as the game casts them, for a harness)
    };
  }
  return { create, tierOf, scoreOf };
})();
