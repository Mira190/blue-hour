// Fares, on the walk (docs/STORY.md "The walk", *Fares*). A taxi taken from the traffic (game.js takeCar, a car with
// c.taxi) is a taxi you can work: its roof light is lit for hire, and now and then someone of the crowd at the kerb ahead
// raises a hand for it. Pull in beside them and stop: they get in the back on the kerb's side, say where to in a line of
// Japanese (with the words under it in the player's language), and the way there is drawn on the road as the walk draws
// any way by car (routeline.js). The meter in the walk's corner runs as a Tokyo meter does (the 2022 tariff: 500 yen for
// the first 1.096 km, 100 yen a 255 m after it, the time a car crawls under 10 km/h counted as distance, a fifth more
// from 22:00 to 05:00). Nobody tips in Japan; a passenger who rode comfortably pays with the next note up and tells you
// to keep the change (お釣りはいいです). Bumps (game.js carStep, the game.car.bump.* events) and a red light (game.js
// redLight) cost that, and they say so. Set down at the kerb, they get out and walk away along the pavement. A night's
// fares are kept in this browser (localStorage bh-fares) and told in the walk's corner and its menu.
//
// Some of the people who hail are always the same people (PEOPLE below): a salaryman after the last train, a musician on
// her way to a live house with her guitar on her back, a retired driver who knew these streets before you did. Each has
// an hour, a few lines, and remembers you the next time.
//
// Nothing here knows the map or makes a car: game.js gives the taxi you drive, the kerb, the places, the way by road,
// the crowd and a person's body, and asks tick() each frame.
//
//   create({ THREE, world, W(x, y, z), stage, corner() -> the walk's corner element, project(x, y, z) -> {x, y} | null,
//            crowd (actors.js), makeRig(look), warm(object3d) -> Promise, clock() -> the world's s, minute() -> the
//            walk's minute of the day, wet() -> bool, taxi() -> { C, st, seat } | null (the taxi you drive),
//            kerbFor(x, y, z) -> { pose: { x, y, z, h } } | null, door(seat) -> { x, y } (beside your car's seat),
//            floor(x, y, z) -> z | null, places(x, y) -> [{ id, name, at: [x, y] }], route(at) -> { len, end: [x, y] }
//            | null, audible() -> 0..1, seen(x, y, z) -> bool, toast(html), yaw() -> the view's heading })
//   tick(dt, hide)  each frame; hide: a film, the camera or a talk is up (no bubble, no mark)
//   jolt(kind, what)  'bump' (what: person, car, lamp, tree, wall) or 'red' (what: true when the koban saw it)
//   goal() -> [x, y] | null  where the passenger aboard is going: the gold line's goal (routeline.js)
//   sign() -> bool  the roof light lit (for hire)
//   clear()  the passenger and anyone hailing gone, the meter off
//   state, tally(), menuHtml()
'use strict';
window.OEFares = (function () {
  const KEEP = 'bh-fares';
  const FLAG = 500, FIRST_M = 1096, STEP_M = 255, STEP_YEN = 100, SLOW_MS = 10 / 3.6, SLOW_S = 95, NIGHT = 1.2; // (the Tokyo tariff, 2022)
  const HAIL_FIRST = 5, HAIL_EVERY = [9, 20]; // s for hire before someone hails: the first soon, then now and then
  const AHEAD = [35, 130];  // m ahead of the taxi where a hailer is found
  const PICK_M = 4.6;       // m from where they stand to the rear door, the car stopped: they come to it
  const PASSED_M = 18;      // m past them, or gone off: they give up
  const ARRIVE_M = 26;      // m from the kerb at the place, stopped: set down
  const WALK_MS = 1.35;     // a passenger's pace on foot
  const MIN_TRIP = 260;     // m by road at least: nobody takes a taxi round the corner
  const WALK_TO = 20;       // m along the pavement someone of the crowd walks to a kerb a taxi can pull in at, to hail it from there
  const ease = t => t * t * (3 - 2 * t);
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const yen = n => `¥${Math.round(n).toLocaleString('en-US')}`;
  const hm = s => { const m = /^(\d+):(\d+)$/.exec(s); return +m[1] * 60 + +m[2]; };
  // the minute in the night's order: the small hours belong to the evening before
  const ord = m => (m < 300 ? m + 1440 : m);
  const within = (m, [a, b]) => { const t = ord(m); return t >= ord(hm(a)) && t <= ord(hm(b)); };

  // The fare for d metres run and s seconds crawled (under 10 km/h), at night or not: what the meter shows
  function fare(d, s, night) {
    const eff = (d + s * STEP_M / SLOW_S) * (night ? NIGHT : 1);
    return eff <= FIRST_M ? FLAG : FLAG + STEP_YEN * Math.ceil((eff - FIRST_M) / STEP_M);
  }
  // what a passenger pays and leaves (ride: 0..1, how comfortable the ride was): the next note up and the change kept
  // after a good ride, the next 500 after a fair one, the fare to the yen after a rough one
  function pay(f, ride) {
    const up = ride >= 0.8 ? 1000 : ride >= 0.55 ? 500 : 0, paid = up ? Math.ceil(f / up) * up : f;
    return { paid, tip: paid - f, mood: ride >= 0.8 ? 'good' : ride >= 0.55 ? 'fair' : 'rough' };
  }

  // The people who hail. `when`: the hours they can be met (the night's order); `body`: who of the crowd can be them
  // (W, M), kept the first time so that they look the same the next; `to`: the places they ask for, by a word of the
  // place's name, the first that is there; `far`: the farthest place instead; `case`: a guitar case on the back.
  // Their words are dyn.fare.<id>.<line>.<n> (ja: the Japanese said, sub: under it), the n-th meeting's where it has one.
  const PEOPLE = [
    { id: 'ishida', body: 'M', suit: true, when: ['00:15', '03:30'], chance: 0.6, far: true, lines: { hello: 3, talk: 2, bump: 1, bye: 3 } },
    { id: 'sora', body: 'W', case: true, when: ['18:30', '02:30'], chance: 0.4, to: ['Stream', 'Udagawa', 'Center', 'PARCO', 'Spain', 'Hikarie', 'Cerulean'], lines: { hello: 3, talk: 2, bump: 1, bye: 3 } },
    { id: 'kaneko', body: 'M', when: ['19:00', '23:59'], chance: 0.35, lines: { hello: 3, talk: 2, red: 1, bump: 1, good: 1, rough: 1 } },
  ];
  const ANYONE = { id: 'any', lines: { hello: 6, talk: 6, rain: 2, bump: 3, red: 2, koban: 1, good: 3, fair: 2, rough: 2, out: 2 } };

  let voices = null;
  function speak(text, level, deep) { // (the browser's own Japanese voice, as taken.js and the platforms' announcements use it)
    const ss = window.speechSynthesis;
    if (!ss || !window.SpeechSynthesisUtterance || level <= 0.05) return;
    try {
      if (ss.speaking || ss.pending) ss.cancel();
      if (!voices || !voices.length) voices = ss.getVoices();
      const ja = (voices || []).filter(v => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith('ja'));
      const v = ja.find(q => /female|kyoko|haruka|nanami|sayaka/i.test(q.name) !== !!deep) || ja[0];
      if (!v) return;
      const u = new SpeechSynthesisUtterance(text);
      u.voice = v; u.lang = v.lang; u.rate = 1.05; u.pitch = deep ? 0.85 : 1.15; u.volume = Math.min(1, level);
      ss.speak(u);
    } catch (e) { /* no voice */ }
  }

  // A guitar in its soft case, slung on the back or laid on the seat: a body and a neck of black nylon, a zip round it
  // and a strap, made here (nothing to fetch) in the few parts a case has
  function guitarCase(THREE) {
    const g = new THREE.Group(), nylon = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.86, metalness: 0 }), zip = new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: 0.5, metalness: 0.6 });
    const outline = new THREE.Shape(), w1 = 0.2, w2 = 0.16, waist = 0.135;
    outline.moveTo(0, 0); outline.bezierCurveTo(w1, 0, w1 + 0.01, 0.2, waist, 0.3); outline.bezierCurveTo(w2, 0.38, w2, 0.48, 0.06, 0.53);
    outline.lineTo(0.045, 1.0); outline.quadraticCurveTo(0.05, 1.07, 0, 1.08); outline.quadraticCurveTo(-0.05, 1.07, -0.045, 1.0); outline.lineTo(-0.06, 0.53);
    outline.bezierCurveTo(-w2, 0.48, -w2, 0.38, -waist, 0.3); outline.bezierCurveTo(-w1 - 0.01, 0.2, -w1, 0, 0, 0);
    const geo = new THREE.ExtrudeGeometry(outline, { depth: 0.075, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 3, curveSegments: 14 });
    geo.translate(0, -0.54, -0.0375);
    g.add(new THREE.Mesh(geo, nylon));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.004, 4, 28), zip); ring.position.set(0, -0.36, 0.064); ring.scale.set(1, 1.2, 1); g.add(ring);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.62, 0.008), nylon); strap.position.set(0.06, -0.05, -0.07); strap.rotation.z = -0.32; g.add(strap);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  function create(ctx) {
    const { THREE, W } = ctx;
    const st = { phase: 'off', who: '', said: '', sub: '', fare: 0, ride: 1, dest: '', left: null, hails: 0, picked: 0, paid: 0, tip: 0, mood: '', passed: 0, jolts: [] }; // (read by a harness: tools/fare_play.js, tools/walk_play.js)
    let hail = null;  // someone at the kerb with a hand up: { rig, x, y, z, h, stand: [x, y, z], who, t0, waveT, state: 'walk'|'wait'|'gone', warm }
    let fareOn = null; // the passenger aboard: { rig, who, dest, end: [x, y], d, slow, t0, talkT, night, ride }
    const outs = [];  // passengers set down, on their way: { rig, x, y, z, h, path, t0 }
    let hailT = HAIL_FIRST, wasTaxi = false, lastV = 0, harsh = 0, speedT = 0, accS = 0, latS = 0;

    // ---- this browser's night of fares: { night: 'YYYY-MM-DD' (the evening it began), n, yen, tips, best, met: { id: times } }
    const nightKey = () => { const d = new Date(Date.now() - 5 * 3600e3); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    let book = { night: nightKey(), n: 0, yen: 0, tips: 0, best: 0, met: {}, body: {}, seen: {}, all: { n: 0, yen: 0 } };
    try { const k = JSON.parse(localStorage.getItem(KEEP) || 'null'); if (k && typeof k === 'object') book = Object.assign(book, k); } catch (e) { /* storage blocked */ }
    if (book.night !== nightKey()) Object.assign(book, { night: nightKey(), n: 0, yen: 0, tips: 0, best: 0, seen: {} }); // (a new night: tonight's count from nothing; who you have met is kept)
    const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(book)); } catch (e) { /* storage blocked */ } };

    // ---- the words: Japanese said, the player's language under it (none under it in Japanese)
    function words(who, line, n = null) {
      const p = who === 'any' ? ANYONE : PEOPLE.find(q => q.id === who) || ANYONE, k = p.lines[line] ? p : ANYONE, of = k.lines[line] || 1;
      const i = n != null ? Math.min(of, n) : 1 + Math.floor(Math.random() * of);
      return { ja: OEI18n.t(`dyn.fare.${k.id}.${line}.ja.${i}`), sub: OEI18n.lang === 'ja' ? '' : OEI18n.t(`dyn.fare.${k.id}.${line}.sub.${i}`) };
    }

    // ---- the bubble over the car (or over whoever speaks on the pavement): the walk's call-out, as taken.js has it
    const el = document.createElement('div');
    el.className = 'g-walk-bark g-taken-say g-fare-say'; el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<span lang="ja"></span><small></small>';
    (ctx.stage || document.body).appendChild(el);
    let sayT = -1, sayAt = null, bw = 220;
    function say(who, line, at, n = null, vars = {}) {
      const w = words(who, line, n);
      const fill = (s, ja) => s.replace(/\{(\w+)\}/g, (m, k) => (ja && vars[`${k}Ja`] != null ? vars[`${k}Ja`] : vars[k] != null ? vars[k] : m)); // (a place said in Japanese by its Japanese name)
      w.ja = fill(w.ja, true); w.sub = fill(w.sub, false);
      el.querySelector('span').textContent = w.ja; const sm = el.querySelector('small'); sm.textContent = w.sub; sm.hidden = !w.sub;
      sayT = Math.max(3.4, Math.min(6.5, 1.6 + (w.ja.length + w.sub.length * 0.25) * 0.09)); sayAt = at;
      el.style.opacity = '0'; bw = el.offsetWidth || 220;
      st.said = w.ja; st.sub = w.sub;
      speak(w.ja, ctx.audible ? ctx.audible() : 1, who === 'ishida' || who === 'kaneko');
      return w;
    }
    function bubble(dt, hide) {
      if (sayT < 0) return;
      sayT -= dt;
      const a = typeof sayAt === 'function' ? sayAt() : sayAt, at = a ? ctx.project(a[0], a[1], a[2]) : null, on = sayT > 0 && !!at && !hide;
      if (at) {
        const sw = ctx.stage ? ctx.stage.clientWidth : innerWidth, half = bw / 2, x = window.OEEdges ? OEEdges.clampX(ctx.stage, at.x, half, at.y - el.offsetHeight, at.y) : Math.max(half + 8, Math.min(sw - half - 8, at.x)); // (clear of the keys at the screen's edge: edges.js)
        // (never under the walk's corner: on a phone the meter, the hour and what was asked fill its top half, and the words
        // over the roof lay across them. Where the two would meet, the bubble is put down under the corner's last line)
        let y = at.y;
        const c = ctx.corner && ctx.corner(), sr = ctx.stage ? ctx.stage.getBoundingClientRect() : { left: 0, top: 0 };
        if (c) {
          let bottom = 0, right = 0;
          for (const e of c.children) { if (e.hidden || !e.offsetHeight) continue; const r = e.getBoundingClientRect(); bottom = Math.max(bottom, r.bottom - sr.top); right = Math.max(right, r.right - sr.left); }
          const bh = el.offsetHeight || 60;
          if (x - half < right + 8 && y - bh < bottom + 10) y = bottom + 10 + bh;
        }
        el.style.transform = `translate3d(${(x - half).toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-100%)`;
        el.style.setProperty('--ax', `${Math.max(-half + 12, Math.min(half - 12, at.x - x)).toFixed(1)}px`);
      }
      el.style.opacity = on ? '1' : '0';
      if (sayT <= 0) sayT = -1;
    }

    // ---- the mark over someone hailing: a raised hand in the walk's amber, the metres to them (as your car's mark is drawn)
    const mark = document.createElement('div');
    mark.id = 'g-fare-mark'; mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = '<span><i class="hand"></i><b></b></span>';
    (ctx.stage || document.body).appendChild(mark);
    let markOn = false, markM = '';
    function markTick(hide) {
      let on = false;
      if (hail && hail.state !== 'gone' && !hide) {
        const t = ctx.taxi(), m = t ? Math.hypot(hail.x - t.st.x, hail.y - t.st.y) : 0;
        const v = m > 9 && ctx.see ? ctx.see(hail.x, hail.y, hail.z + 2.2) : null;
        const sw = ctx.stage ? ctx.stage.clientWidth : innerWidth, sh = ctx.stage ? ctx.stage.clientHeight : innerHeight;
        if (v && !v.why && v.x > 30 && v.x < sw - 30 && v.y > 40 && v.y < sh - 30) {
          on = true;
          mark.style.transform = `translate(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px)`;
          const s = `${Math.max(5, Math.round(m / 5) * 5)} m`;
          if (s !== markM) { markM = s; mark.querySelector('b').textContent = s; }
        }
      }
      if (on !== markOn) { markOn = on; mark.classList.toggle('on', on); }
    }

    // ---- the meter, in the walk's corner under the speed: 空車 (for hire) with tonight's count, or 賃走 (hired) with the
    // fare, where to and how the ride is going
    let meter = null, shown = '';
    function meterEl() {
      if (meter && meter.isConnected) return meter;
      const c = ctx.corner && ctx.corner();
      if (!c) return null;
      meter = document.createElement('div');
      meter.className = 'fare'; meter.hidden = true;
      meter.innerHTML = '<p class="fr-top"><b class="fr-flag"></b><span class="fr-word"></span><i class="fr-night" hidden>割増</i></p><p class="fr-yen"><b></b></p><p class="fr-to"><b class="dir" aria-hidden="true"></b><span class="fr-name"></span><span class="fr-m"></span></p><p class="fr-ride"><span class="fr-dots"><i></i><i></i><i></i><i></i><i></i></span><span class="fr-feel"></span></p><p class="fr-night-t"></p>';
      const g = c.querySelector('.g');
      if (g) g.after(meter); else c.appendChild(meter);
      return meter;
    }
    let dirShown = null;
    function meterTick() {
      const m = meterEl();
      if (!m) return;
      const t = ctx.taxi(), on = !!t, hired = !!(fareOn && fareOn.dest), paid = st.phase === 'pay'; // (hired once they have said where: getting in, the light is still for hire)
      const night = (() => { const n = ctx.minute(); return n >= 22 * 60 || n < 5 * 60; })();
      let key = '';
      if (on) {
        const flag = hired ? '賃走' : paid ? '支払' : '空車', word = OEI18n.t(hired ? 'fare.meter.hired' : paid ? 'fare.meter.paid' : 'fare.meter.vacant');
        const yv = hired ? yen(st.fare) : paid ? yen(st.paid) : '';
        const rl = st.left < 60 ? st.left : st.road ?? st.left, to = hired ? fareOn.dest.name : '', left = hired && st.left != null ? (st.left < 30 ? OEI18n.t('fare.meter.here') : rl < 950 ? `${Math.max(10, Math.round(rl / 10) * 10)} m` : `${(rl / 1000).toFixed(1)} km`) : '';
        const dots = hired ? Math.max(0, Math.min(5, Math.round(st.ride * 5))) : 0;
        const feel = hired ? OEI18n.t(st.ride >= 0.8 ? 'fare.meter.smooth' : st.ride >= 0.55 ? 'fare.meter.bumpy' : 'fare.meter.rough') : paid && st.tip > 0 ? OEI18n.t('fare.meter.kept', { tip: yen(st.tip) }) : '';
        const tn = !hired ? (book.n ? OEI18n.t('fare.meter.tonight', { n: book.n, yen: yen(book.yen) }) : OEI18n.t('fare.meter.none')) : '';
        key = [flag, word, yv, to, left, dots, feel, tn, night, OEI18n.lang].join('|');
        if (key !== shown) {
          m.dataset.s = hired ? 'hired' : paid ? 'paid' : 'vacant';
          m.querySelector('.fr-flag').textContent = flag; m.querySelector('.fr-word').textContent = word;
          m.querySelector('.fr-night').hidden = !(night && (hired || !paid));
          const y = m.querySelector('.fr-yen'); y.hidden = !yv; y.querySelector('b').textContent = yv;
          const tp = m.querySelector('.fr-to'); tp.hidden = !hired; tp.querySelector('.fr-name').textContent = to; tp.querySelector('.fr-m').textContent = left;
          const rd = m.querySelector('.fr-ride'); rd.hidden = !hired && !feel; rd.querySelector('.fr-dots').hidden = !hired; [...rd.querySelectorAll('.fr-dots i')].forEach((d, i) => d.classList.toggle('on', i < dots)); rd.querySelector('.fr-feel').textContent = feel;
          const nt = m.querySelector('.fr-night-t'); nt.hidden = !tn; nt.textContent = tn;
          shown = key;
        }
        if (hired && fareOn.end && ctx.yaw) { // (the way to the kerb there, turned as you turn: the corner's arrow, as the errand's)
          const deg = Math.round(((Math.atan2(fareOn.end[0] - t.st.x, fareOn.end[1] - t.st.y) - ctx.yaw()) * 180 / Math.PI % 360 + 540) % 360 - 180);
          if (dirShown == null || Math.abs(deg - dirShown) >= 3) { m.querySelector('.fr-to .dir').style.transform = `rotate(${deg}deg)`; dirShown = deg; }
        }
      }
      if (m.hidden === on) { m.hidden = !on; if (on) { m.classList.remove('new'); void m.offsetWidth; m.classList.add('new'); } }
    }

    // ---- someone of the crowd at the kerb ahead, who raises a hand for you
    function pickWho(min) {
      const due = PEOPLE.filter(p => within(min, p.when) && !(book.seen || {})[p.id]);
      for (const p of due) if (Math.random() < p.chance) return p;
      return null;
    }
    // (a straight walk from p to the stand that keeps to the pavement: no step of it on the carriageway, the floor even)
    const walkable = (p, sd) => { for (let i = 1; i <= 6; i++) { const u = i / 6, x = p.x + (sd[0] - p.x) * u, y = p.y + (sd[1] - p.y) * u, z = ctx.floor(x, y, p.z + 0.8); if (z == null || Math.abs(z - p.z) > 0.45 || (ctx.carriageway && ctx.carriageway(x, y))) return false; } return true; };
    function findHailer(t, force) {
      const { st: c } = t, fx = Math.sin(c.h), fy = Math.cos(c.h);
      let who = pickWho(ctx.minute());
      let best = null;
      const gather = () => {
        const want = who ? who.body : null, kept = who && book.body[who.id], cand = [];
        for (const p of ctx.crowd.P) {
          if (p.line < 0 || p.state !== 'walk' || p.seat || p.reg || p.lead >= 0 || p.mates || p.pz || Math.abs(p.z - c.z) > 2.5) continue;
          const dx = p.x - c.x, dy = p.y - c.y, along = dx * fx + dy * fy, across = -dx * fy + dy * fx;
          if (force === 'near' || force === 'again' ? Math.hypot(dx, dy) > 160 : along < AHEAD[0] || along > AHEAD[1] || Math.abs(across) > 14) continue; // ('near': a harness, anyone at a kerb within reach, the taxi then set behind them)
          const ch = p.look && p.look.character;
          if (!ch) continue;
          if (want && (/^W_|Female|_W$/.test(ch) ? 'W' : 'M') !== want) continue;
          if (who && who.suit && !kept && !/Suit|Business/.test(ch)) continue;
          cand.push({ p, along, ch, sc: -along * 0.01 + (kept && ch === kept ? 5 : 0) + Math.random() * 0.3 });
        }
        return cand;
      };
      // (a regular drawn whom nobody ahead can be (the salaryman, and only women ahead): anyone of the crowd hails instead,
      // so that the draw of who is due never decides whether anyone hails at all)
      let cand = gather();
      if (who && !cand.length) { who = null; cand = gather(); }
      // (the kerb found for a few only: a search along the street each, which a crowd of hundreds made a stall. Not the
      // likeliest few, which by the Scramble were eight people on Hachiko's square, too far from any road for a kerb, or on
      // one stretch whose kerb is kept clear for the scramble's mouths and found 30 m down the street from them, every try
      // failing the same way (walk_play's fare beat, December 2026). So each try is a stretch of street not tried yet (a
      // 15 m cell), and a kerb found is kept: whoever of the crowd walks beside it, within a few metres, is the one who hails)
      // (and the tries are not all seeded by where the walkers are: with the crowd ahead bunched in one cell, the whole search
      // was one kerb looked up, and its answer decided the hail (walk4 at 392, -1257, December 2026). The stretches of the
      // taxi's own way ahead are tried too, and a kerb found is kept for whoever of the crowd can walk to it along the
      // pavement, up to WALK_TO m, not only one already beside it)
      cand.sort((a, b) => b.sc - a.sc);
      const why = { near: cand.length, kerb: 0, way: 0, off: 0, stand: 0, tries: 0 }; st.why = why; // (for a harness: where the search ended)
      const tried = new Set(), used = new Set(), seeds = [];
      for (const q0 of cand) seeds.push([q0.p.x, q0.p.y, q0.p.z]);
      if (force !== 'near') for (let a = AHEAD[0] + 5; a <= AHEAD[1]; a += 15) seeds.push([c.x + fx * a, c.y + fy * a, c.z]);
      // (where someone stands to hail at kerb k, on the side of it that p is: on the pavement, off the carriageway)
      const standFor = (k, p) => {
        const ox = p.x - k.pose.x, oy = p.y - k.pose.y, side = Math.sign(-ox * Math.cos(k.pose.h) + oy * Math.sin(k.pose.h)) || 1, lx = -Math.cos(k.pose.h) * side, ly = Math.sin(k.pose.h) * side;
        for (const r of [2.0, 2.4, 1.7, 2.9]) { const sx = k.pose.x + lx * r, sy = k.pose.y + ly * r, z = ctx.floor(sx, sy, p.z + 0.8); if (z != null && Math.abs(z - p.z) < 0.45 && !(ctx.carriageway && ctx.carriageway(sx, sy))) return [sx, sy, z]; }
        return null;
      };
      for (const [sx0, sy0, sz0] of seeds) {
        if (why.tries >= 14) break;
        const cell = `${Math.round(sx0 / 15)},${Math.round(sy0 / 15)}`;
        if (tried.has(cell)) continue;
        tried.add(cell); why.tries++;
        const k = ctx.kerbFor(sx0, sy0, sz0);
        if (!k) { why.kerb++; continue; }
        if (force !== 'near' && Math.abs(ang(k.pose.h - c.h)) > 0.8) { why.way++; continue; }
        if (force !== 'near') { const ka = (k.pose.x - c.x) * fx + (k.pose.y - c.y) * fy; if (ka < AHEAD[0] - 10) { why.way++; continue; } } // (a kerb moved back behind the taxi: not one it can pull in at)
        // (the one beside this kerb, or one who can walk to it: the nearest first)
        const near = cand.filter(r => !used.has(r.p)).map(r => ({ r, d: Math.hypot(r.p.x - k.pose.x, r.p.y - k.pose.y) })).filter(o => o.d > 0.8 && o.d < WALK_TO).sort((a, b) => a.d - b.d);
        let got = null;
        for (const { r, d } of near.slice(0, 6)) {
          const sd = standFor(k, r.p);
          if (!sd) { why.stand++; continue; }
          if (d > 7.5 && !walkable(r.p, sd)) { why.off++; continue; }
          got = { p: r.p, pose: k.pose, stand: sd, ch: r.ch }; break;
        }
        if (!near.length) why.off++;
        if (!got) continue;
        used.add(got.p);
        best = got;
        break;
      }
      if (!best) return false;
      const { p, pose, stand } = best, look = Object.assign({}, p.look, { clip: null, umbrella: p.look.umbrella });
      const rig = ctx.makeRig(look);
      if (!rig || !rig.root || rig.pending) return false;
      rig.root.visible = false;
      ctx.world.add(rig.root);
      if (who && who.case) { const gc = guitarCase(THREE); rig.root.add(gc); gc.position.set(0.02, 1.08, -0.2); gc.rotation.set(0.12, 0, 0.32); rig.caseObj = gc; } // (on the back, slung from the shoulder)
      hail = { rig, p, pose, stand, force, who: who ? who.id : 'any', x: p.x, y: p.y, z: p.z, h: p.h, t0: ctx.clock(), wall0: performance.now(), waveT: 0, state: 'warm', ready: false, ch: p.look.character, deep: /^M_|Male/.test(p.look.character) };
      const w = ctx.warm ? ctx.warm(rig.root) : Promise.resolve();
      w.catch(() => {}).then(() => { if (hail && hail.rig === rig) hail.ready = true; });
      setTimeout(() => { if (hail && hail.rig === rig) hail.ready = true; }, 15000);
      st.phase = 'hail'; st.who = hail.who; st.hails++; st.drop = '';
      return true;
    }
    // swapped in for the walker it was, where it was, the frame it is ready (the walker given back to the crowd elsewhere)
    function hailIn() {
      const h = hail, p = h.p;
      // (gone meanwhile: onto the Scramble, sat down, off the street or lent to a routine. The warm-up waits on the wall's
      // clock, seconds on a slow machine, and the walker chosen at its start walks on through it; dropped there and nobody
      // else asked, the taxi drove on past a street of people and none raised a hand (ride2's fare, now and then). So the
      // kerb is asked again once, for whoever walks beside it now)
      // (asked again up to three times: once was not enough where the warm-up is slow and the crowd moves on through it)
      // (and walked on out of reach of the kerb meanwhile: a walker goes 20 to 50 m in the warm-up's seconds, and swapped in
      // where they were by then they stood behind the taxi and gave it up as passed, nobody hailing it on the phone's walk2
      // twice. Asked again as one gone off the street is)
      const far = Math.hypot(h.stand[0] - p.x, h.stand[1] - p.y), drift = far > WALK_TO || (far > 7.5 && !walkable(p, h.stand));
      if (p.line < 0 || p.state !== 'walk' || p.reg || drift) { const t = ctx.taxi(), n = (h.again || 0) + 1; dropHail(false, drift ? 'drift' : 'gone'); st.rehails = (st.rehails || 0) + 1; if (n <= 3 && t && findHailer(t, h.force === 'near' ? 'again' : h.force) && hail) hail.again = n; return; }
      // ('again', not 'near': the taxi was set behind the first hailer only. Asked again with 'near', anyone within reach
      // hailed, behind the taxi as often as ahead, and gave it up at once as passed: ride4's fare on main, 12 December 2026.
      // So the kerb asked again is one the taxi, where it stands now, can pull in at)
      h.x = p.x; h.y = p.y; h.z = p.z; h.h = p.h;
      // (lent and given straight back, the crowd's own way of taking a walker off the street to be put somewhere else out
      // of sight; one the crowd will not lend here, in sight and near the camera, is taken off its line as a walker that
      // leaves the street is: never both the walker and the person drawn at once)
      const reg = { goal: { x: p.x, y: p.y, face: null, pace: 0 } };
      if (ctx.crowd.enlist(q => q === p, p.x, p.y, p.z, p.h, reg) === p) ctx.crowd.dismiss(p); else p.line = -1;
      h.rig.root.visible = true; h.state = 'walk';
      place(h);
    }
    function place(o) {
      const z = ctx.floor(o.x, o.y, o.z + 0.6);
      if (z != null && Math.abs(z - o.z) < 1) o.z = z;
      o.rig.root.position.copy(W(o.x, o.y, o.z));
      o.rig.root.rotation.y = Math.PI - o.h;
    }
    function stepTo(o, tx, ty, dt, pace = WALK_MS) { // -> the speed walked (0 there)
      const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy);
      if (d < 0.05) return 0;
      const s = Math.min(d, pace * dt);
      o.x += dx / d * s; o.y += dy / d * s;
      o.h += ang(Math.atan2(dx, dy) - o.h) * Math.min(1, dt * 7);
      return dt > 0 ? s / dt : 0;
    }
    function dropHail(walkOff = false, why = 'asked') {
      const h = hail;
      if (!h) return;
      hail = null;
      st.drop = why; // (for a harness: why the last hail ended without a fare)
      if (h.state === 'warm' || !walkOff) { if (h.rig.root.parent) h.rig.root.parent.remove(h.rig.root); }
      else { // (they put the hand down and walk on along the pavement, and are gone once out of sight)
        const fx = Math.sin(h.pose.h), fy = Math.cos(h.pose.h);
        outs.push({ rig: h.rig, x: h.x, y: h.y, z: h.z, h: h.h, path: [[h.x + fx * 30, h.y + fy * 30]], t0: ctx.clock() });
      }
      if (st.phase === 'hail') st.phase = ctx.taxi() ? 'vacant' : 'off';
    }

    function hailTick(dt, t) {
      const h = hail, now = ctx.clock();
      // (the warm-up is waited on the wall's clock, as its own 15 s fallback is: the world's clock outran it where frames come
      // in big steps, a slow machine or a harness, and a hailer still warming was dropped before the fallback could come)
      if (h.state === 'warm') { if (h.ready) hailIn(); else if (performance.now() - h.wall0 > 20000) dropHail(false, 'warm'); return; }
      if (!t) { dropHail(true, 'no taxi'); return; }
      const c = t.st, fx = Math.sin(c.h), fy = Math.cos(c.h), along = (h.x - c.x) * fx + (h.y - c.y) * fy, m = Math.hypot(h.x - c.x, h.y - c.y);
      let speed = 0;
      if (h.state === 'walk') { speed = stepTo(h, h.stand[0], h.stand[1], dt); if (!speed) h.state = 'wait'; }
      if (h.state === 'wait') {
        h.h += ang(Math.atan2(c.x - h.x, c.y - h.y) - h.h) * Math.min(1, dt * 3); // (turned to the taxi coming)
        if ((h.waveT -= dt) <= 0 && m < 80 && along > -4 && h.rig.wave) { h.rig.wave(now); h.waveT = 3.2 + Math.random() * 1.2; }
        // the taxi stopped beside them: to the rear door, and in
        const door = ctx.door(t.seat);
        if (Math.abs(c.v || 0) < 0.7 && Math.hypot(door.x - h.x, door.y - h.y) < PICK_M) { board(t); return; }
      }
      if (along < -PASSED_M || m > 190) { st.passed++; dropHail(true, along < -PASSED_M ? 'passed' : 'far'); hailT = 6 + Math.random() * 6; return; }
      place(h);
      h.rig.lookTarget = h.state === 'wait' && m < 45 ? W(c.x, c.y, c.z + 1.1) : null; // (watching the taxi come)
      h.rig.animate(dt, speed, 'ground', now);
    }

    // ---- in: from the kerb to the rear door, and into the seat
    function board(t) {
      const h = hail;
      hail = null;
      fareOn = { rig: h.rig, who: h.who, deep: h.deep, ch: h.ch, x: h.x, y: h.y, z: h.z, h: h.h, phase: 'in', t0: ctx.clock(), d: 0, slow: 0, ride: 1, night: false, said: 0, talkT: 0 };
      st.phase = 'board'; st.picked++;
    }
    function seatIn(t) {
      const f = fareOn;
      if (f.rig.caseObj) { f.rig.root.remove(f.rig.caseObj); t.C.body.add(f.rig.caseObj); const s = t.C.seats[t.seat === 'rear_left' ? 'rear_right' : 'rear_left'] || t.C.seats[t.seat]; if (s) { f.rig.caseObj.position.set(s.x * 0.5, s.y + 0.55, s.z - 0.05); f.rig.caseObj.rotation.set(-0.35, 0, Math.sign(s.x || 1) * 0.12); } } // (laid on the seat beside them, leant back)
      t.C.sit(f.rig, t.seat);
      f.phase = 'seat';
      // where to: a place of the walk's own, a drive away (not round the corner); someone always the same asks for theirs
      const P = PEOPLE.find(q => q.id === f.who);
      let list = (ctx.places(t.st.x, t.st.y) || []).map(d => ({ d, r: ctx.route(d.at) })).filter(q => q.r && q.r.len >= MIN_TRIP);
      if (!list.length) list = (ctx.places(t.st.x, t.st.y) || []).map(d => ({ d, r: ctx.route(d.at) })).filter(q => q.r && q.r.len > 120);
      if (!list.length) { // (nowhere by road from here: they get out again, with a word)
        say(f.who, 'out', () => [t.st.x, t.st.y, t.st.z + 1.9], 1);
        alight(t, false); return;
      }
      let pick = null;
      if (P && P.far) pick = list.reduce((a, b) => (b.r.len > a.r.len ? b : a));
      if (!pick && P && P.to) for (const w of P.to) { pick = list.find(q => (q.d.label || q.d.name).includes(w)); if (pick) break; }
      if (!pick) pick = list[Math.floor(Math.random() * list.length)];
      f.dest = pick.d; f.end = pick.r.end; f.len = pick.r.len;
      f.night = (() => { const n = ctx.minute(); return n >= 22 * 60 || n < 5 * 60; })();
      const meets = (book.met[f.who] || 0) + 1;
      if (P) { book.met[f.who] = meets; book.body[f.who] = book.body[f.who] || f.ch; book.seen = Object.assign(book.seen || {}, { [f.who]: 1 }); keep(); }
      say(f.who, 'hello', () => sayOver(t), P ? meets : null, { dest: f.dest.name, destJa: f.dest.ja || f.dest.name });
      f.talkT = 14 + Math.random() * 8;
      st.phase = 'ride'; st.dest = f.dest.name; st.fare = FLAG; st.ride = 1; st.left = Math.hypot(f.end[0] - t.st.x, f.end[1] - t.st.y); st.road = f.len; st.jolts.length = 0;
      lastV = Math.abs(t.st.v || 0); accS = latS = 0;
    }
    const sayOver = t => [t.st.x, t.st.y, t.st.z + (t.C.top || 1.5) + 0.45];

    function rideTick(dt, t) {
      const f = fareOn, c = t.st, v = Math.abs(c.v != null ? c.v : c.speed || 0);
      f.d += v * dt; if (v < SLOW_MS) f.slow += dt;
      st.fare = fare(f.d, f.slow, f.night); st.run = f.d; st.slow = f.slow; st.night = f.night;
      // how it feels in the back: a stop or a start harder than a firm one, a corner taken fast, the speed on these
      // streets. Felt over a quarter of a second, as a body feels it (a frame's step of the physics is not a jolt): a
      // careful driver's firm stop for a queue is some 5.5 m/s2 so felt, an emergency stop 7 and more; a corner at 5.5
      // m/s2 across is one the passenger braces for. Once in 1.5 s at most; over 60 km/h (these streets' limit) wears it
      const k = Math.min(1, dt / 0.25), a = dt > 0 ? (v - lastV) / dt : 0; lastV = v;
      accS += (a - accS) * k; latS += (Math.abs((c.r || 0) * v) - latS) * k;
      harsh -= dt;
      if ((Math.abs(accS) > 6 || latS > 5.5) && harsh <= 0) { f.ride = Math.max(0, f.ride - 0.05); harsh = 1.5; st.jolts.push('harsh'); }
      if (v > 60 / 3.6 + 1) { f.ride = Math.max(0, f.ride - 0.012 * dt); speedT += dt; } else speedT = Math.max(0, speedT - dt);
      st.ride = f.ride;
      st.left = Math.hypot(f.end[0] - c.x, f.end[1] - c.y);
      st.road = Math.max(st.left, f.len - f.d); // (by road, as the meter's line says it: the straight line ran 390 m to a place 2.1 km round the one-ways)
      f.rig.animate(dt, 0, 'sit', ctx.clock()); // (sat in the back: the seated idle, every frame, as the one at the wheel is)
      // a word now and then: about the evening, the rain
      if ((f.talkT -= dt) <= 0 && sayT < 0 && f.said < 2) { f.said++; f.talkT = 22 + Math.random() * 14; say(f.who, ctx.wet() && f.who === 'any' && Math.random() < 0.6 ? 'rain' : 'talk', () => sayOver(t), null, { dest: f.dest.name, destJa: f.dest.ja || f.dest.name }); }
      if (st.left < ARRIVE_M && v < 0.6) { if ((f.stopT = (f.stopT || 0) + dt) > 0.5) arrive(t); } else f.stopT = 0;
    }
    function arrive(t) {
      const f = fareOn, p = pay(st.fare, f.ride), P = PEOPLE.find(q => q.id === f.who);
      st.paid = p.paid; st.tip = p.tip; st.mood = p.mood;
      book.n++; book.yen += p.paid; book.tips += p.tip; book.best = Math.max(book.best, p.paid); book.all = { n: (book.all.n || 0) + 1, yen: (book.all.yen || 0) + p.paid };
      keep(); menuSync();
      // (the fare into the walk's purse, in the notes and coins it was paid in, the change kept with it; its balance shown
      // for the moment the money changes hands: purse.js)
      { const P = ctx.purse && ctx.purse(); if (P && p.paid > 0) { P.show({ for: 5, which: 'cash' }); P.earn(p.paid, 'fare', 'cash'); } }
      // (their own goodbye, someone always the same and not put out; else what the ride was worth: the change kept, the coins,
      // or the fare to the yen and a word. A good ride paid to the note exactly leaves no change to keep: a thank-you)
      const bye = P && P.lines.bye && p.mood !== 'rough', mood = p.mood !== 'rough' && p.tip === 0 ? 'thanks' : p.mood;
      say(f.who, bye ? 'bye' : mood, () => sayOver(t), bye ? book.met[f.who] : null, { tip: yen(p.tip) });
      // (no toast: the meter says what was paid and the change kept, and the bubble what they said; a toast laid over the
      // bubble where a phone's corner pushes it down)
      alight(t, true);
    }
    // out at the kerb on their side, and away along the pavement
    function alight(t, paid) {
      const f = fareOn;
      fareOn = null;
      const c = t.st, door = ctx.door(t.seat), body = t.C.body;
      body.updateWorldMatrix(true, true);
      const s = body.localToWorld(new THREE.Vector3().copy(t.C.seats[t.seat] || t.C.seats.driver));
      if (f.rig.root.parent) f.rig.root.parent.remove(f.rig.root);
      ctx.world.add(f.rig.root);
      f.rig.root.scale.setScalar(1); f.rig.legRake = f.rig.reach = null;
      if (f.rig.caseObj) { if (f.rig.caseObj.parent) f.rig.caseObj.parent.remove(f.rig.caseObj); f.rig.root.add(f.rig.caseObj); f.rig.caseObj.position.set(0.02, 1.08, -0.2); f.rig.caseObj.rotation.set(0.12, 0, 0.32); }
      const fx = Math.sin(c.h), fy = Math.cos(c.h), ox = door.x - c.x, oy = door.y - c.y, ol = Math.hypot(ox, oy) || 1;
      const kerb = [door.x + ox / ol * 1.3, door.y + oy / ol * 1.3], on = [kerb[0] + fx * 24, kerb[1] + fy * 24];
      const z0 = ctx.floor(kerb[0], kerb[1], c.z + 0.8);
      outs.push({ rig: f.rig, x: s.x, y: -s.z, z: c.z, h: Math.atan2(ox, oy), path: [[door.x, door.y], kerb, on], t0: ctx.clock(), z1: z0 != null ? z0 : c.z, wait: paid ? 0.5 : 0.2 });
      st.phase = paid ? 'pay' : 'vacant'; st.payT = paid ? 6 : 0;
      hailT = HAIL_EVERY[0] + Math.random() * (HAIL_EVERY[1] - HAIL_EVERY[0]);
    }
    function outTick(dt) {
      const now = ctx.clock();
      for (let i = outs.length - 1; i >= 0; i--) {
        const o = outs[i];
        let speed = 0;
        if ((o.wait -= dt) < 0 && o.path.length) {
          speed = stepTo(o, o.path[0][0], o.path[0][1], dt, o.path.length > 2 ? 1.1 : WALK_MS);
          if (o.z1 != null && o.path.length <= 2) o.z = o.z1;
          if (!speed) o.path.shift();
        }
        place(o);
        o.rig.animate(dt, speed, 'ground', now);
        const a = now - o.t0;
        if ((a > 8 && !ctx.seen(o.x, o.y, o.z + 1)) || a > 40 || (!o.path.length && a > 14)) { if (o.rig.root.parent) o.rig.root.parent.remove(o.rig.root); outs.splice(i, 1); }
      }
    }

    function tick(dt, hide) {
      const t = ctx.taxi();
      if (t !== null && !wasTaxi) { hailT = HAIL_FIRST; st.phase = 'vacant'; }
      wasTaxi = !!t;
      if (!t && !fareOn && !hail && st.phase !== 'off' && st.phase !== 'pay') st.phase = 'off';
      if (fareOn) {
        if (!t) { // (out of the taxi with them in it, or it is no longer yours: they get out too, unpaid)
          const was = fareOn;
          if (was.phase === 'seat' && was.rig.root.parent && ctx.lastTaxi) { const lt = ctx.lastTaxi(); if (lt) { say(was.who, 'out', [lt.st.x, lt.st.y, lt.st.z + 1.9]); alight(lt, false); } else drop(was); }
          else if (was.phase === 'in') { const fx = Math.sin(was.h), fy = Math.cos(was.h); outs.push({ rig: was.rig, x: was.x, y: was.y, z: was.z, h: was.h, path: [[was.x + fx * 25, was.y + fy * 25]], t0: ctx.clock(), wait: 0.6 }); } // (on the way to the door when you went: they walk on)
          else drop(was);
          if (fareOn === was) fareOn = null;
          st.phase = 'off';
        } else if (fareOn.phase === 'in') { // (to the rear door, then in)
          const f = fareOn, door = ctx.door(t.seat), sp = stepTo(f, door.x, door.y, dt, 1.5);
          place(f); f.rig.animate(dt, sp, 'ground', ctx.clock());
          if (!sp || ctx.clock() - f.t0 > 4) seatIn(t);
        } else rideTick(dt, t);
      } else if (hail) hailTick(dt, t);
      else if (t && st.phase !== 'pay' && (hailT -= dt) <= 0) {
        hailT = 2.5;
        if (!hide && Math.abs(t.st.v || 0) < 16 && findHailer(t)) hailT = HAIL_EVERY[0] + Math.random() * (HAIL_EVERY[1] - HAIL_EVERY[0]);
      }
      if (st.phase === 'pay' && (st.payT -= dt) <= 0) st.phase = t ? 'vacant' : 'off';
      outTick(dt);
      bubble(dt, hide);
      markTick(hide);
      meterTick();
    }
    function drop(f) { if (f && f.rig.root.parent) f.rig.root.parent.remove(f.rig.root); if (f && f.rig.caseObj && f.rig.caseObj.parent) f.rig.caseObj.parent.remove(f.rig.caseObj); }

    function jolt(kind, what) {
      if (!fareOn || fareOn.phase !== 'seat') return;
      const t = ctx.taxi();
      if (!t) return;
      const f = fareOn;
      if (kind === 'bump') { f.ride = Math.max(0, f.ride - (what === 'person' ? 0.5 : 0.34)); say(f.who, 'bump', () => sayOver(t)); }
      else if (kind === 'red') { f.ride = Math.max(0, f.ride - 0.3); say(f.who, what === true ? 'koban' : 'red', () => sayOver(t)); }
      st.ride = f.ride; st.jolts.push(kind);
    }
    function clear() {
      if (hail) dropHail();
      if (fareOn) { drop(fareOn); fareOn = null; }
      for (const o of outs.splice(0)) if (o.rig.root.parent) o.rig.root.parent.remove(o.rig.root);
      sayT = -1; el.style.opacity = '0'; st.phase = 'off';
      if (meter) meter.hidden = true;
      markOn = false; mark.classList.remove('on');
    }

    // ---- tonight's fares in the walk's menu, under its stories (game.js puts #gm-fares there: walk.js)
    function menuHtml() {
      if (!book.n && !Object.keys(book.met).length) return '';
      const met = PEOPLE.filter(p => book.met[p.id]);
      return `<span class="eyebrow">${OEI18n.t('fare.menu.title')}</span><dl class="gm-fare-sum"><div><dt>${OEI18n.t('fare.menu.n')}</dt><dd class="num">${book.n}</dd></div><div><dt>${OEI18n.t('fare.menu.yen')}</dt><dd class="num">${yen(book.yen)}</dd></div><div><dt>${OEI18n.t('fare.menu.tips')}</dt><dd class="num">${yen(book.tips)}</dd></div></dl>`
        + (met.length ? `<ol>${met.map(p => `<li><b>${esc(OEI18n.t(`dyn.fare.${p.id}.name`))}</b><span>${esc(OEI18n.t(`dyn.fare.${p.id}.note`, { n: book.met[p.id] }))}</span></li>`).join('')}</ol>` : '')
        + `<p class="gm-fare-how">${OEI18n.t('fare.menu.how')}</p>`;
    }
    function menuSync() {
      const e = document.getElementById('gm-fares');
      if (!e) return;
      const h = menuHtml();
      e.hidden = !h; e.innerHTML = h;
    }
    menuSync();
    OEI18n.on(() => { shown = ''; menuSync(); });

    // (for a harness: someone hailing now, the nearest that can, wherever the countdown is)
    function hailNow(how = true) { const t = ctx.taxi(); if (!t || fareOn) return false; if (hail) dropHail(); return findHailer(t, how); }
    return {
      tick, jolt, clear, state: st, menuSync, menuHtml, hailNow, fare, pay,
      goal: () => (fareOn && fareOn.phase === 'seat' && fareOn.end ? fareOn.end : null),
      sign: () => !fareOn,
      tally: () => ({ night: book.night, n: book.n, yen: book.yen, tips: book.tips, best: book.best, met: Object.assign({}, book.met) }),
      get hailer() { return hail ? { x: hail.x, y: hail.y, z: hail.z, stand: hail.stand, pose: hail.pose, state: hail.state, who: hail.who, force: hail.force, again: hail.again || 0 } : null; },
      get passenger() { return fareOn ? { who: fareOn.who, phase: fareOn.phase, dest: fareOn.dest ? { name: fareOn.dest.name, end: fareOn.end, len: fareOn.len } : null, seated: !!(fareOn.rig.root.parent && fareOn.rig.root.parent !== ctx.world) } : null; },
      get outs() { return outs.map(o => ({ x: o.x, y: o.y, left: o.path.length })); },
    };
  }
  return { create, fare, pay, PEOPLE };
})();
