// The walk: the story's map with no story in it (docs/STORY.md "The walk"). On the title, over the episode's
// button, a way in of its own: Kagami, whoever you chose, out on the same streets at an hour and under a sky you pick,
// for as long as you like. Nothing stops, nobody asks for a photograph, nothing is owed: the city is all there is.
//
// It is the story's own interface, not a second game's: the title's card and type, the goal's corner for where and
// when you are, the keys' line the first time. Nothing here draws the world or names a city: game.js lends what the
// walk needs (the clock, the weather, the flight down to the street: the walk's opening, game.walk.overture) and keeps what the walk does not offer out of it.
//
//   ctx: { stage, touch, place: { name, native }, date: [month, day] (the evening the story is set in),
//          hourAt(kind) -> minutes on that evening ('live': now, where the map is), fmt(min) -> '17:14',
//          whoGate() -> false while who you play is still to be chosen (it asks), preview(spec): the street behind the
//          title at that hour and under that sky, restore(): the title's own evening again, start(spec): set out,
//          clock() -> { m, d, min }, sky() -> 'clear' | 'rain' | ..., where() -> { name, native } of the area you are
//          in, key(k) -> the key's sign (a pad's while one is in the hand), menu(), photo(), book() (finds.js), replay() (replay.js),
//          dress({ t } | { w } | { min }): the street at that hour, under that sky or at that minute, from the menu,
//          ride() -> { mode: 'foot' | 'car' | 'heli' | ..., kmh, up (m above the ground), rotor (0..1) } }
'use strict';
window.OEWalk = (function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // the words in the player's language (web/i18n.js); a day of a month as that language writes it ("10 October", "10月10日")
  const dayOf = (d, m) => OEI18n.t('walk.date', { d, month: OEI18n.t(`dyn.walk.month.${m}`) });
  // The hour is the walk's one real choice, as a free ride's or a flight's is: the blue hour the story is set in, the
  // night after it, or the hour it is now in Tokyo. The sky: clear, or rain (the wet street that mirrors the screens).
  const HOURS = [['blue', 'Blue hour'], ['night', 'Night'], ['live', 'Now']];
  const SKIES = [['clear', 'Clear'], ['rain', 'Rain']];
  const KEEP = 'bh-walk'; // (the last walk's hour and sky, kept in this browser: the next one is offered at them)
  const SKY_WORD = { clear: 'Clear', overcast: 'Overcast', fog: 'Fog', drizzle: 'Drizzle', rain: 'Rain', storm: 'Storm', snow: 'Snow' };

  function create(ctx) {
    const q = sel => ctx.stage.querySelector(sel), title = q('#g-title');
    let spec = { t: 'blue', w: 'clear' };
    try { const k = JSON.parse(localStorage.getItem(KEEP) || 'null'); if (k && HOURS.some(h => h[0] === k.t) && SKIES.some(s => s[0] === k.w)) spec = { t: k.t, w: k.w }; } catch (e) { /* storage blocked */ }
    let isOpen = false, walking = false;

    // ---- on the menu: a way in, and the step that asks the hour and the sky. Second, under the story, which leads the
    // list and takes Enter and a pad's A (the owner's word for the launch, November 2026: the story is the game, and the
    // walk the evening round it; before, while the episodes were being finished, the walk led). A case going puts the
    // menu's Continue over both, as a game's last save does (story.js). Each way in is one row of the menu's list, the
    // same as the others: its name, a word on it, and the Enter key (story.css "the title's ways in")
    const go = document.createElement('button'), row = q('.gt-go');
    go.type = 'button'; go.className = 'btn'; go.id = 'gt-walk-go';
    // (a walk kept in this browser: its way in is Continue, with where you were in one line, and under it Start the walk
    // again, as a game's last save is offered over a new one; the case's own Continue is the story's and kept apart)
    const anew = document.createElement('button');
    anew.type = 'button'; anew.className = 'btn'; anew.id = 'gt-walk-anew'; anew.hidden = true;
    anew.innerHTML = `<span data-i18n="walk.new">${OEI18n.t('walk.new')}</span><small data-i18n="walk.new.sub">${OEI18n.t('walk.new.sub')}</small><kbd>↵</kbd>`;
    if (row) { const s = row.querySelector('#gt-story-go'); if (s) s.after(go); else row.append(go); go.after(anew); }
    let kept = null; // (the walk kept: walktalk.js saved)
    const was1 = k => (k.who ? `${k.who} · ${k.goal}` : k.goal);
    function keptSync() {
      kept = ctx.saved ? ctx.saved() : null;
      go.innerHTML = kept ? `<span>${OEI18n.t('walk.go.cont')}</span><small>${OEI18n.t('walk.go.cont.sub', { was: esc(was1(kept)), n: kept.told, of: kept.of })}</small><kbd>↵</kbd>` : `<span>${OEI18n.t('walk.title')}</span><small>${OEI18n.t('walk.go.sub')}</small><kbd>↵</kbd>`;
      anew.hidden = !kept;
    }
    const step = document.createElement('div');
    step.className = 'gt-walk'; step.id = 'gt-walk'; step.hidden = true;
    step.setAttribute('role', 'group'); step.setAttribute('aria-labelledby', 'gt-walk-l');
    // (a word kept on the page is drawn with data-i18n, so that a change of language draws it again: web/i18n.js apply)
    const seg = (k, list) => `<div class="gt-walk-seg" role="radiogroup" ${k === 't' ? `aria-label="${OEI18n.t('walk.hour')}" data-i18n-attr="aria-label:walk.hour"` : `aria-label="${OEI18n.t('walk.sky')}" data-i18n-attr="aria-label:walk.sky"`} data-k="${k}">${list.map(([v]) => `<button type="button" role="radio" aria-checked="false" data-v="${v}"><b data-i18n="${k === 't' ? 'dyn.walk.hour.' : 'dyn.walk.sky.'}${v}">${esc(OEI18n.t((k === 't' ? 'dyn.walk.hour.' : 'dyn.walk.sky.') + v))}</b><small></small></button>`).join('')}</div>`;
    step.innerHTML = `<span class="eyebrow" id="gt-walk-l" data-i18n="walk.title">${OEI18n.t('walk.title')}</span>
<div class="gt-walk-row"><span data-i18n="walk.hour">${OEI18n.t('walk.hour')}</span>${seg('t', HOURS)}</div>
<div class="gt-walk-row"><span data-i18n="walk.sky">${OEI18n.t('walk.sky')}</span>${seg('w', SKIES)}</div>
<div class="gt-walk-acts"><button type="button" class="btn primary" id="gt-walk-set"><span data-i18n="walk.step.set_out">${OEI18n.t('walk.step.set_out')}</span><kbd>↵</kbd></button><button type="button" class="btn" id="gt-walk-back"><span data-i18n="walk.step.back">${OEI18n.t('walk.step.back')}</span><kbd>Esc</kbd></button></div>`;
    if (row) row.after(step); else if (title) title.querySelector('.gt-card').appendChild(step);
    keptSync();
    // (New walk: chosen on the row that says what it replaces, then the hour and the sky, and Set out begins it. Nothing is
    // asked again: a question after an explicit New walk asked the same thing twice, the owner, 28 November 2026. Set out
    // forgets the walk's stories and sets out as a first visit, its opening and the office's call included; Back leaves
    // the walk kept as it was. Where the walk cannot be taken back in place, the page opens again and sets out, game.js)
    function wipe() {
      if (!ctx.anew || !ctx.anew(spec)) return; // (the page opens again, and sets out: game.js)
      keptSync();
      setOut();
    }
    // Continue the walk: one press, straight back into it at the hour and the sky it was left at, as a game's Continue
    // takes up the last save (the owner found Continue asked twice, the row and then the step's button, 28 November 2026).
    // The step, the hour and the sky, is a new walk's: the first, or New walk; the walk's menu changes both as
    // you go
    function goOn() {
      if (walking || !ctx.whoGate()) return; // (who you play first, as for the story)
      walking = true;
      ctx.start(spec, { cont: true });
    }
    anew.addEventListener('click', e => { e.stopPropagation(); open(true); });
    const blurb = q('#gt-blurb'), eyebrow = q('#gt-city');
    let was = null; // (the title's own lines, put back when the step is left)
    const LINE = () => (ctx.touch ? OEI18n.t('walk.step.line_touch') : OEI18n.t('walk.step.line')); // (a phone has no Esc: its menu button)
    const dateOf = t => (t === 'live' ? null : ctx.date);
    function sync() {
      for (const b of step.querySelectorAll('[data-k="t"] button')) {
        b.setAttribute('aria-checked', String(b.dataset.v === spec.t));
        b.querySelector('small').textContent = ctx.fmt(ctx.hourAt(b.dataset.v));
      }
      for (const b of step.querySelectorAll('[data-k="w"] button')) b.setAttribute('aria-checked', String(b.dataset.v === spec.w));
      // (over the card, the evening as the walk will have it: the place, the date, the hour)
      if (isOpen && eyebrow) { const d = dateOf(spec.t), c = d ? null : ctx.clock(); eyebrow.textContent = `${ctx.place.name.toUpperCase()} ${ctx.place.native} · ${d ? dayOf(d[1], d[0]) : dayOf(c.d, c.m)} · ${ctx.fmt(ctx.hourAt(spec.t))}`.toUpperCase(); }
    }
    function open(on) {
      if (on === isOpen) return;
      if (on && !ctx.whoGate()) return; // (who you play first, as for the story)
      isOpen = on;
      step.hidden = !on;
      title.toggleAttribute('data-walk', on);
      if (on) keptSync(); // (and what is kept read again: a walk out on the street since)
      const eb = step.querySelector('#gt-walk-l'); if (eb && on) eb.textContent = kept ? 'A new walk' : 'Walk Shibuya'; // (over a walk kept, the page says what it is for)
      if (on) {
        was = { blurb: blurb ? blurb.textContent : '', eyebrow: eyebrow ? eyebrow.textContent : '' };
        if (blurb) blurb.textContent = LINE();
        sync(); ctx.preview(spec);
        const b = step.querySelector('#gt-walk-set'); if (b) b.focus({ preventScroll: true });
      } else {
        if (was) { if (blurb) blurb.textContent = was.blurb; if (eyebrow) eyebrow.textContent = was.eyebrow; }
        ctx.restore();
        go.focus({ preventScroll: true });
      }
    }
    function pick(k, v) {
      if (spec[k] === v) return;
      spec = Object.assign({}, spec, { [k]: v });
      try { localStorage.setItem(KEEP, JSON.stringify(spec)); } catch (e) { /* storage blocked */ }
      sync(); ctx.preview(spec);
    }
    const turn = (k, d) => { const list = k === 't' ? HOURS : SKIES, i = list.findIndex(x => x[0] === spec[k]); pick(k, list[(i + d + list.length) % list.length][0]); };
    function setOut(cont = false) {
      if (!isOpen || walking) return;
      if (kept && !cont) return wipe(); // (a new walk over a kept one: what it replaces was said on the row that opened this page)
      walking = true; isOpen = false; step.hidden = true;
      title.removeAttribute('data-walk');
      if (was) { if (blurb) blurb.textContent = was.blurb; if (eyebrow) eyebrow.textContent = was.eyebrow; }
      try { localStorage.setItem(KEEP, JSON.stringify(spec)); } catch (e) { /* storage blocked */ }
      ctx.start(spec, { cont });
    }
    go.addEventListener('click', () => (kept ? goOn() : open(true)));
    step.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'gt-walk-set') return setOut();
      if (b.id === 'gt-walk-back') return open(false);
      const s = b.closest('[data-k]');
      if (s && b.dataset.v) pick(s.dataset.k, b.dataset.v);
    });
    // the title's keys while the step is up: Enter sets out (or presses what the hand is on), Esc goes back, the arrows
    // change the hour (left and right) and the sky (up and down)
    function titleKey(c) {
      if (!isOpen) return false;
      const f = document.activeElement;
      if (c === 'Enter') { if (f && f.tagName === 'BUTTON' && step.contains(f) && f.id !== 'gt-walk-set') f.click(); else setOut(); return true; }
      if (c === 'Escape' || c === 'Backspace') { open(false); return true; }
      if (c === 'ArrowLeft' || c === 'ArrowRight') { turn('t', c === 'ArrowLeft' ? -1 : 1); return true; }
      if (c === 'ArrowUp' || c === 'ArrowDown') { turn('w', c === 'ArrowUp' ? -1 : 1); return true; }
      return true; // (nothing else on the title while the step is up)
    }

    // ---- out in the street: where and when you are, in the goal's corner; the menu and the camera at the top right;
    // the keys once, at the foot of the frame
    const hud = document.createElement('div');
    hud.id = 'g-walk-where'; hud.setAttribute('aria-live', 'off');
    hud.innerHTML = `<small></small><span class="t"></span><em></em><b class="g" hidden></b><p class="q" hidden><span></span><i></i></p><p class="c" hidden><i class="car"></i><span data-i18n="walk.car">${OEI18n.t('walk.car')}</span><b class="dir"></b><span class="m"></span></p>`;
    const acts = document.createElement('div');
    acts.id = 'g-walk-acts';
    // (your car first: called to the kerb nearest you, it is the one way about the walk that is not in the street to be
    // found, and in the menu alone nobody found it: the owner, November 2026)
    acts.innerHTML = `${ctx.car ? `<button type="button" data-do="car" title="${OEI18n.t('walk.acts.car_title')}" data-i18n-attr="title:walk.acts.car_title"><i class="car" aria-hidden="true"></i><span data-i18n="walk.car">${OEI18n.t('walk.car')}</span>${ctx.touch ? '' : `<kbd>${ctx.key('C')}</kbd>`}</button>` : ''}<button type="button" data-do="photo"><i class="cam" aria-hidden="true"></i><span data-i18n="walk.acts.photo">${OEI18n.t('walk.acts.photo')}</span>${ctx.touch ? '' : '<kbd>O</kbd>'}</button>${ctx.book ? `<button type="button" data-do="book" title="${OEI18n.t('walk.acts.book_title')}" data-i18n-attr="title:walk.acts.book_title"><i class="book" aria-hidden="true"></i><span data-i18n="walk.acts.book">${OEI18n.t('walk.acts.book')}</span>${ctx.touch ? '' : '<kbd>J</kbd>'}</button>` : ''}${ctx.replay ? `<button type="button" data-do="replay"><i class="replay" aria-hidden="true"></i><span data-i18n="walk.acts.replay">${OEI18n.t('walk.acts.replay')}</span>${ctx.touch ? '' : '<kbd>U</kbd>'}</button>` : ''}${ctx.phone ? `<button type="button" data-do="phone" title="${OEI18n.t('walk.acts.phone_title')}" data-i18n-attr="title:walk.acts.phone_title"><i class="phone" aria-hidden="true"></i><span data-i18n="walk.acts.phone">${OEI18n.t('walk.acts.phone')}</span>${ctx.touch ? '' : '<kbd>N</kbd>'}</button>` : ''}<button type="button" data-do="menu"><i class="menu" aria-hidden="true"></i><span data-i18n="walk.acts.menu">${OEI18n.t('walk.acts.menu')}</span>${ctx.touch ? '' : '<kbd>Esc</kbd>'}</button>`;
    acts.addEventListener('click', e => { const b = e.target.closest('button[data-do]'); if (!b) return; e.stopPropagation(); ({ car: ctx.car, photo: ctx.photo, book: ctx.book, replay: ctx.replay, phone: ctx.phone, menu: ctx.menu })[b.dataset.do](); });
    const carBtn = acts.querySelector('[data-do="car"]');
    acts.addEventListener('pointerdown', e => e.stopPropagation());
    const keys = document.createElement('div');
    keys.id = 'g-walk-keys';
    ctx.stage.append(hud, acts, keys);
    let shown = { where: '', t: '', em: '', g: '', q: '', cm: '', cdir: null }, keysT = 0, walked = 0, lastXY = null, mode = 'foot';
    const taught = new Set(); // (the ways of getting about whose keys have been shown on this walk: each once, the first time)
    // the keys at the foot of the frame: walking's as you set out, and a car's or the helicopter's the first time you are in one
    const K = k => `<kbd>${ctx.key(k)}</kbd>`;
    const keyLine = (m = 'foot') => {
      if (m === 'car') return ctx.touch ? OEI18n.t('walk.keys.car_touch')
        : `<span>${K('W')}${K('S')}${OEI18n.t('walk.keys.drive')}</span><span>${K('A')}${K('D')}${OEI18n.t('walk.keys.steer')}</span>${ctx.mouseSteer && ctx.mouseSteer() ? `<span>${OEI18n.t('walk.keys.mouse')}</span>` : ''}<span>${K('Space')}${OEI18n.t('walk.keys.hand_brake')}</span><span>${K('H')}${OEI18n.t('walk.keys.horn')}</span><span>${K('Z')}${OEI18n.t('walk.keys.radio')}</span><span>${K('V')}${OEI18n.t('walk.keys.view')}</span><span>${K('E')}${OEI18n.t('walk.keys.get_out')}</span>`;
      if (m === 'wait') return ctx.touch ? OEI18n.t('walk.keys.wait_touch') // (waiting with someone on the wall: nothing to hold, walktalk.js wait)
        : `<span>${OEI18n.t('walk.keys.night_passes')}</span><span>${K('E')}${OEI18n.t('walk.keys.stand_up')}</span>`;
      if (m === 'seat') return ctx.touch ? OEI18n.t('walk.keys.seat_touch') // (on a perch: game.js, perch.js)
        : `<span>${OEI18n.t('walk.keys.drag_look')}</span><span>${K('Space')}${OEI18n.t('walk.keys.hold_evening')}</span><span>${K('E')}${OEI18n.t('walk.keys.stand_up')}</span>`;
      if (m === 'chute') return ctx.touch ? OEI18n.t('walk.keys.chute_touch') // (a jump: chute.js)
        : `<span>${K('Space')}${OEI18n.t('walk.keys.open_flare')}</span><span>${K('A')}${K('D')}${OEI18n.t('walk.keys.turn')}</span><span>${K('S')}${OEI18n.t('walk.keys.brakes')}</span><span>${K('W')}${OEI18n.t('walk.keys.track')}</span>`;
      if (m === 'heli') return ctx.touch ? OEI18n.t('walk.keys.heli_touch')
        : `<span>${K('Space')}${OEI18n.t('walk.keys.climb')}</span><span>${K('Shift')}${OEI18n.t('walk.keys.descend')}</span><span>${K('W')}${K('S')}${OEI18n.t('walk.keys.fly')}</span><span>${K('A')}${K('D')}${OEI18n.t('walk.keys.turn')}</span><span>${K('V')}${OEI18n.t('walk.keys.view')}</span><span>${K('E')}${OEI18n.t('walk.keys.get_out_landed')}</span>`;
      return ctx.touch
        ? OEI18n.t('walk.keys.foot_touch') // (one line: the corner's buttons say what they are, and the office's call lights your car's: two lines of capitals lay over the crowd for sixteen seconds, issue 146)
        : `<span>${K('W')}${K('A')}${K('S')}${K('D')}${OEI18n.t('walk.keys.walk')}</span><span>${K('Shift')}${OEI18n.t('walk.keys.run')}</span><span>${K('E')}${OEI18n.t('walk.keys.talk')}</span><span>${K('C')}${OEI18n.t('walk.keys.car')}</span><span>${K('O')}${OEI18n.t('walk.keys.photo')}</span>${ctx.book ? `<span>${K('J')}${OEI18n.t('walk.keys.book')}</span>` : ''}<span>${K('Z')}${OEI18n.t('walk.keys.ears')}</span>${ctx.replay ? `<span>${K('U')}${OEI18n.t('walk.keys.replay')}</span>` : ''}<span>${K('Esc')}${OEI18n.t('walk.keys.menu')}</span>`;
    };
    function begin() {
      ctx.stage.classList.add('walk-on');
      hud.classList.add('on'); acts.classList.add('on');
      keys.innerHTML = keyLine(); keys.classList.add('on'); keysT = 0; walked = 0; lastXY = null; mode = 'foot'; taught.clear(); taught.add('foot');
      tick(0, null, true);
    }
    // each frame: the clock's minute, the area's name, the sky's word; the keys' line goes once you have walked a little
    function tick(dt, at, force = false) {
      if (!walking) return;
      // (a story's or a view's name waits out a talk that frames a face, and has its seconds after: it lay over Saki's face
      // when her talk opened inside them, and on a slow phone a talk opens inside them often; story.css hides it meanwhile)
      if (toldT > 0 && !ctx.stage.classList.contains('talk-on') && (toldT -= dt) <= 0) told.classList.remove('on');
      const c = ctx.clock(), w = ctx.where(), sk = ctx.sky(), sky = SKY_WORD[sk] ? OEI18n.t(`dyn.walk.sky.${sk}`) : '';
      const where = `${w.name} ${w.native || ''}`.trim(), t = ctx.fmt(c.min), em = `${dayOf(c.d, c.m)}${sky ? ` · ${sky}` : ''}`;
      if (force || where !== shown.where) { hud.querySelector('small').textContent = where; if (!force) { hud.classList.remove('new'); void hud.offsetWidth; hud.classList.add('new'); } }
      if (force || t !== shown.t) hud.querySelector('.t').textContent = t;
      if (force || em !== shown.em) hud.querySelector('em').textContent = em;
      // at the wheel or the stick: the one number each needs under the hour (the speed; and in the air the height over
      // the ground, to set it down by, and the rotor while it spools up), in the corner's own type, not a dashboard
      const r = ctx.ride ? ctx.ride() : { mode: 'foot' };
      const g = r.mode === 'car' ? `${Math.round(r.kmh)} km/h` : r.mode === 'heli' ? (r.rotor < 0.9 ? OEI18n.t('walk.hud.rotor', { pct: Math.round(r.rotor * 100) }) : OEI18n.t('walk.hud.heli', { kmh: Math.round(r.kmh), up: Math.round(r.up) })) : '';
      if (force || g !== shown.g) { const e = hud.querySelector('.g'); e.textContent = g; e.hidden = !g; }
      if (r.mode !== mode && (r.mode === 'foot' || r.mode === 'car' || r.mode === 'heli' || r.mode === 'chute' || r.mode === 'seat' || r.mode === 'wait')) { // (in or out: the keys for what you are in now, the first time on this walk)
        mode = r.mode;
        if (!taught.has(mode)) { taught.add(mode); keys.innerHTML = keyLine(mode); keys.classList.add('on'); keysT = 0; walked = 0; lastXY = null; }
        else keys.classList.remove('on');
      }
      // your car's button on foot; and what someone on the walk asked of you (walktalk.js), with the metres to it
      if (carBtn && carBtn.hidden !== (r.mode !== 'foot')) carBtn.hidden = r.mode !== 'foot';
      const er = ctx.errand ? ctx.errand() : null;
      const q = er && er.text ? `<span>${esc(er.text)}</span>${er.m != null ? `<i>${er.dir != null ? '<b class="dir" aria-hidden="true"></b>' : er.lvl ? `<b class="dir ${er.lvl}" aria-hidden="true"></b>` : ''}${er.m < 950 ? `${Math.max(5, Math.round(er.m / 5) * 5)} m` : `${(er.m / 1000).toFixed(1)} km`}</i>` : ''}${er.key && !ctx.touch ? `<kbd>${esc(ctx.key(er.key))}</kbd>` : ''}` : '';
      if (force || q !== shown.q) { const e = hud.querySelector('.q'); e.innerHTML = q; e.hidden = !q; e.classList.toggle('next', !!(er && er.next)); shown.dir = null; } // (next: who has the story to come, before it is begun)
      // the way to it, an arrow beside the metres turned as you turn (a compass needle's job, not a map's: up is ahead)
      if (er && er.dir != null && ctx.yaw) { // (someone on another level: the arrow stands up or down, story.css, and does not turn)
        const deg = Math.round(((er.dir - ctx.yaw()) * 180 / Math.PI % 360 + 540) % 360 - 180);
        if (shown.dir == null || Math.abs(deg - shown.dir) >= 3) { const a = hud.querySelector('.q .dir'); if (a) a.style.transform = `rotate(${deg}deg)`; shown.dir = deg; }
      }
      // your car, once called and until you reach it (game.js carAim): a line of its own under the rest, in its box and
      // its teal with its outline, its arrow turned as the other is; never the amber line and arrow of what someone asked
      // One guide to it at a time: while its own mark stands over it in the picture (ca.seen) this line steps aside, and
      // comes back without its entrance when the car leaves the frame (the entrance is for the call, once)
      const ca = r.mode === 'foot' && ctx.carAim ? ctx.carAim() : null;
      const cm = ca && !ca.seen ? (ca.m < 30 ? `${Math.round(ca.m)} m` : ca.m < 950 ? `${Math.round(ca.m / 5) * 5} m` : `${(ca.m / 1000).toFixed(1)} km`) : '';
      if (force || cm !== shown.cm) {
        const e = hud.querySelector('.c');
        if (cm && !shown.cm && !shown.ccall) { e.classList.remove('new'); void e.offsetWidth; e.classList.add('new'); }
        e.hidden = !cm; e.querySelector('.m').textContent = cm;
      }
      let cdir = shown.cdir;
      if (cm && ctx.yaw) {
        const deg = Math.round(((ca.dir - ctx.yaw()) * 180 / Math.PI % 360 + 540) % 360 - 180);
        if (cdir == null || Math.abs(deg - cdir) >= 3) { hud.querySelector('.c .dir').style.transform = `rotate(${deg}deg)`; cdir = deg; }
      } else cdir = null;
      shown = { where, t, em, g, q, dir: shown.dir, cm, cdir, ccall: !!ca };
      if (keys.classList.contains('on')) {
        keysT += dt;
        if (at) { if (lastXY) walked += Math.hypot(at[0] - lastXY[0], at[1] - lastXY[1]); lastXY = at; }
        if ((keysT > 6 && walked > 25) || keysT > 16) keys.classList.remove('on');
      }
    }
    // ---- the walk's menu (Esc, the corner's third button): the story's own screen, not the map's panel of settings.
    // What a walker changes is first: the hour and the sky as the step before setting out offers them, any hour and any
    // sky one level down; then going on, your car, the way into the story; the sound, the words and the frame rate under
    // Options; the keys or the thumbs' controls; the credits. Beside them the walk's stories and tonight's timetable
    // (game.js fills both). The builder's switches (the date, the clock's speed, who is played, the crowd, live weather)
    // stay on ?walk=1. The controls that have one home on the page (the sound, the frame rate, the words) are moved here.
    const ANY_SKY = ['clear', 'overcast', 'fog', 'drizzle', 'rain', 'storm', 'snow']; // (each named by its dyn.walk.anysky key: storm is a Thunderstorm)
    const menuEl = q('#g-menu');
    let menu = null, skyNow = '';
    const homes = []; // (the page's own controls the walk's menu took in, and where each stood: given back when the walk is put away, away())
    const take = (e, to) => { homes.push([e, e.parentNode, e.nextSibling]); to.appendChild(e); };
    const keyRows = () => (ctx.touch ? [
      [OEI18n.t('walk.ctl.thumb'), OEI18n.t('walk.ctl.thumb_do')], [OEI18n.t('walk.ctl.drag'), OEI18n.t('walk.ctl.drag_do')],
      [OEI18n.t('walk.ctl.words'), OEI18n.t('walk.ctl.words_do')],
      [OEI18n.t('walk.ctl.top_right'), OEI18n.t('walk.ctl.top_right_do')],
      [OEI18n.t('walk.ctl.in_car'), OEI18n.t('walk.ctl.car_touch')],
      [OEI18n.t('walk.ctl.in_heli'), OEI18n.t('walk.ctl.heli_touch')],
      [OEI18n.t('walk.ctl.on_seat'), OEI18n.t('walk.ctl.seat_touch')],
    ] : [
      [`${K('W')}${K('A')}${K('S')}${K('D')}`, OEI18n.t('walk.ctl.walk')], [`${K('Shift')} ${K('X')} ${K('Space')}`, OEI18n.t('walk.ctl.run')],
      [K('E'), OEI18n.t('walk.ctl.e')], [K('C'), OEI18n.t('walk.ctl.c')],
      [K('O'), OEI18n.t('walk.ctl.o')], [K('J'), OEI18n.t('walk.ctl.j')],
      [OEI18n.t('walk.ctl.in_car'), OEI18n.t('walk.ctl.car_keys', { w: K('W'), s: K('S'), a: K('A'), d: K('D'), space: K('Space'), h: K('H'), v: K('V'), esc: K('Esc') })],
      [OEI18n.t('walk.ctl.in_heli'), OEI18n.t('walk.ctl.heli_keys', { space: K('Space'), shift: K('Shift'), w: K('W'), s: K('S'), a: K('A'), d: K('D'), v: K('V') })],
      [OEI18n.t('walk.ctl.on_seat'), OEI18n.t('walk.ctl.seat_keys', { space: K('Space') })], [K('Esc'), OEI18n.t('walk.ctl.esc')],
    ]);
    function menuMake() {
      if (menu || !menuEl) return menu;
      menu = document.createElement('div');
      menu.className = 'gw-menu'; menu.id = 'gw-menu';
      menu.setAttribute('role', 'dialog'); menu.setAttribute('aria-labelledby', 'gw-l');
      menu.innerHTML = `<div class="gw-in">
<header class="gw-head"><span class="eyebrow" id="gw-l" data-i18n="walk.title">${OEI18n.t('walk.title')}</span><b class="gw-t"></b><span class="gw-sub"></span></header>
<div class="gw-cols">
<section class="gw-now" aria-label="${OEI18n.t('walk.menu.now')}" data-i18n-attr="aria-label:walk.menu.now">
<div class="gt-walk-row"><span data-i18n="walk.hour">${OEI18n.t('walk.hour')}</span>${seg('t', HOURS)}</div>
<div class="gt-walk-row"><span data-i18n="walk.sky">${OEI18n.t('walk.sky')}</span>${seg('w', SKIES)}</div>
<details class="gw-fold gw-any"><summary><span data-i18n="walk.menu.any">${OEI18n.t('walk.menu.any')}</span><i aria-hidden="true"></i></summary><div class="gw-fold-in">
<label class="gw-range"><span>${OEI18n.t('walk.hour')} <output class="num" id="gw-clock-v"></output></span><input type="range" id="gw-clock" min="0" max="1439" step="1" aria-label="${OEI18n.t('walk.menu.clock')}" data-i18n-attr="aria-label:walk.menu.clock"></label>
<div class="gw-skies" role="radiogroup" aria-label="${OEI18n.t('walk.sky')}" data-i18n-attr="aria-label:walk.sky">${ANY_SKY.map(v => `<button type="button" role="radio" aria-checked="false" data-sky="${v}" data-i18n="dyn.walk.anysky.${v}">${OEI18n.t(`dyn.walk.anysky.${v}`)}</button>`).join('')}</div>
</div></details>
<div class="gw-acts"><button type="button" class="btn primary" id="gw-continue"><span data-i18n="walk.menu.resume">${OEI18n.t('walk.menu.resume')}</span>${ctx.touch ? '' : `<kbd>${ctx.key('Esc')}</kbd>`}</button></div>
<details class="gw-fold" id="gw-opts"><summary><span data-i18n="walk.menu.opts">${OEI18n.t('walk.menu.opts')}</span>${ctx.touch ? `<small data-i18n="walk.menu.opts_sub_touch">${OEI18n.t('walk.menu.opts_sub_touch')}</small>` : `<small data-i18n="walk.menu.opts_sub">${OEI18n.t('walk.menu.opts_sub')}</small>`}<i aria-hidden="true"></i></summary><div class="gw-fold-in gt-opts-list"></div></details>
<details class="gw-fold" id="gw-keys"><summary>${ctx.touch ? `<span data-i18n="walk.menu.controls">${OEI18n.t('walk.menu.controls')}</span><small data-i18n="walk.menu.controls_sub">${OEI18n.t('walk.menu.controls_sub')}</small>` : `<span data-i18n="walk.menu.keys">${OEI18n.t('walk.menu.keys')}</span><small data-i18n="walk.menu.keys_sub">${OEI18n.t('walk.menu.keys_sub')}</small>`}<i aria-hidden="true"></i></summary><div class="gw-fold-in"><table class="gw-keys"><tbody>${keyRows().map(([k, t]) => `<tr><td>${k}</td><td>${t}</td></tr>`).join('')}</tbody></table></div></details>
<button type="button" class="gw-row" id="gw-credits" data-credits><span data-i18n="walk.menu.credits">${OEI18n.t('walk.menu.credits')}</span><small data-i18n="walk.menu.credits_sub">${OEI18n.t('walk.menu.credits_sub')}</small><i aria-hidden="true"></i></button>
</section>
<section class="gw-side" aria-label="${OEI18n.t('walk.menu.side')}" data-i18n-attr="aria-label:walk.menu.side"></section>
</div></div>`;
      menuEl.appendChild(menu);
      // (what the page keeps one of: your car and the way into the story, with their handlers; the stories and tonight,
      // which game.js fills; the sound, the frame rate and the words)
      const acts = menu.querySelector('.gw-acts'), side = menu.querySelector('.gw-side'), opts = menu.querySelector('#gw-opts .gw-fold-in');
      for (const id of ['#gm-car', '#gm-wardrobe', '#gm-garage', '#gm-story', '#gm-title']) { const e = q(id); if (e) { homes.push([e, e.parentNode, e.nextSibling, e.classList.contains('primary')]); e.classList.remove('primary'); acts.appendChild(e); } }
      // (New walk, beside the title screen: one row that says what it replaces; pressed, the page opens again on a new
      // walk's hour and sky, Back on it leaving nothing changed but the walk already let go. Asked twice before)
      const again = document.createElement('button');
      again.type = 'button'; again.className = 'btn'; again.id = 'gw-anew';
      again.innerHTML = `<span data-i18n="walk.new">${OEI18n.t('walk.new')}</span><small data-i18n="walk.new.sub">${OEI18n.t('walk.new.sub')}</small>`;
      acts.append(again);
      again.addEventListener('click', () => { again.disabled = true; if (ctx.anew) ctx.anew(); });
      for (const id of ['#gm-tales', '#gm-tonight', '#gm-fares']) { const e = q(id); if (e) take(e, side); }
      for (const id of ['#gm-lang', '#gm-sound', '#gm-words', '#gm-fps', '#gm-steer']) { const e = q(id), n = e && (e.closest('.field') || e.closest('label')); if (n) take(n, opts); }
      menu.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b || !menu || !menu.contains(b)) return; // (no menu: the walk put away by the press itself, its Title screen: away())
        if (b.id === 'gw-continue') return ctx.menu();
        const s = b.closest('[data-k]');
        if (s && b.dataset.v) { if (s.dataset.k === 'w') skyNow = b.dataset.v; ctx.dress(s.dataset.k === 't' ? { t: b.dataset.v } : { w: b.dataset.v }); return menuSync(); }
        if (b.dataset.sky) { skyNow = b.dataset.sky; ctx.dress({ w: b.dataset.sky }); return menuSync(); }
      });
      menu.querySelector('#gw-clock').addEventListener('input', e => { ctx.dress({ min: +e.target.value }); menuSync(); });
      return menu;
    }
    // the menu as it is opened, and after each change: the hour and the sky as they are now, each choice marked when the
    // street is at it
    function menuSync(opened) {
      if (!menuMake()) return;
      if (opened) { skyNow = ctx.sky(); menuEl.scrollTop = 0; const a = menu.querySelector('#gw-anew'); if (a) a.disabled = false; }
      const c = ctx.clock(), w = ctx.where(), r = ctx.ride ? ctx.ride() : { mode: 'foot' };
      menu.querySelector('.gw-t').textContent = ctx.fmt(c.min);
      menu.querySelector('.gw-sub').textContent = `${`${w.name} ${w.native || ''}`.trim()} · ${dayOf(c.d, c.m)} · ${OEI18n.t(`dyn.walk.sky.${SKY_WORD[skyNow] ? skyNow : 'clear'}`)}`;
      for (const b of menu.querySelectorAll('[data-k="t"] button')) {
        const at = ctx.hourAt(b.dataset.v);
        b.setAttribute('aria-checked', String(Math.abs(at - c.min) < 2));
        b.querySelector('small').textContent = ctx.fmt(at);
      }
      for (const b of menu.querySelectorAll('[data-k="w"] button')) b.setAttribute('aria-checked', String(b.dataset.v === skyNow));
      for (const b of menu.querySelectorAll('[data-sky]')) b.setAttribute('aria-checked', String(b.dataset.sky === skyNow));
      const range = menu.querySelector('#gw-clock');
      range.value = String(Math.round(c.min)); range.style.setProperty('--at', `${(c.min / 1439 * 100).toFixed(2)}%`);
      menu.querySelector('#gw-clock-v').textContent = ctx.fmt(c.min);
      const car = menu.querySelector('#gm-car'); if (car) car.hidden = !ctx.car || r.mode !== 'foot';
      for (const id of ['#gm-wardrobe', '#gm-garage']) { const b = menu.querySelector(id); if (b) b.hidden = r.mode !== 'foot' || (id === '#gm-garage' && !ctx.car); } // (the wardrobe and the garage on foot: wardrobe.js)
    }
    // a story of the walk put away (walktalk.js): its name over the street for a few seconds, and how many are told
    const told = document.createElement('div');
    told.id = 'g-walk-told'; told.setAttribute('role', 'status');
    ctx.stage.append(told);
    let toldT = 0; // (the seconds its name has left over the street: the walk's own frames count them, tick)
    function tell(title, n, of, kind = 'story', line = '') {
      if (kind === 'end') { // (the walk's line over without you: her train gone, said plainly; walktalk.js check)
        told.innerHTML = `<small>${esc(title)}</small><b>${esc(line)}</b>`;
        told.classList.remove('on'); void told.offsetWidth; told.classList.add('on');
        toldT = 7;
        return;
      }
      if (kind === 'cont') { // (the walk taken up: where you left it, its story's name, and what it asks; game.js startWalk)
        told.innerHTML = `<small>${OEI18n.t('walk.told.cont', { n, of })}</small><b>${esc(title)}</b>${line ? `<span>${esc(line)}</span>` : ''}`;
        told.classList.remove('on'); void told.offsetWidth; told.classList.add('on');
        toldT = 6.5;
        return;
      }
      told.innerHTML = `<small>${kind === 'view' ? (n >= of ? OEI18n.t('walk.told.views_all') : OEI18n.t('walk.told.view', { n, of })) : n >= of ? OEI18n.t('walk.told.stories_all') : OEI18n.t('walk.told.story', { n, of })}</small><b>${esc(title)}</b>`;
      told.classList.remove('on'); void told.offsetWidth; told.classList.add('on');
      toldT = 5.2;
    }
    // one of the corner's buttons lit while it is spoken of (the walk's way in: 'car'), or none
    function highlight(what) { for (const b of acts.querySelectorAll('button[data-do]')) b.classList.toggle('hl', b.dataset.do === what); }
    // what was asked done: the corner's line says so with a turn of its amber
    function flash() { const e = hud.querySelector('.q'); e.classList.remove('new'); void e.offsetWidth; e.classList.add('new'); }
    // a change of language (web/i18n.js): what was drawn from the words and kept is drawn again (a word marked data-i18n
    // is drawn again by the layer itself, before this)
    OEI18n.on(() => {
      keptSync();
      if (isOpen) { if (blurb) blurb.textContent = LINE(); sync(); }
      if (walking) { if (keys.classList.contains('on')) keys.innerHTML = keyLine(mode); tick(0, null, true); }
      if (menu) {
        const l = menu.querySelector('.gw-range > span'); if (l && l.firstChild) l.firstChild.nodeValue = `${OEI18n.t('walk.hour')} `;
        const tb = menu.querySelector('.gw-keys tbody'); if (tb) tb.innerHTML = keyRows().map(([k, t]) => `<tr><td>${k}</td><td>${t}</td></tr>`).join('');
        const a = menu.querySelector('#gw-anew'); if (a) a.textContent = a.classList.contains('sure') ? OEI18n.t('walk.menu.anew_sure') : OEI18n.t('walk.anew');
        if (walking) menuSync();
      }
    });
    return {
      open, titleKey, begin, tick, told: tell, flash, highlight, menuSync, keptSync,
      get isOpen() { return isOpen; }, get walking() { return walking; }, get spec() { return spec; },
      // (a new walk chosen where it could not be begun in place: the page opened again, its step, and set out at once, game.js)
      setOutNew(s) { if (s) spec = { t: HOURS.some(h => h[0] === s.t) ? s.t : 'blue', w: SKIES.some(k => k[0] === s.w) ? s.w : 'clear' }; open(true); if (isOpen) setOut(); },
      // (taken up where the story ended, in the night it ended in: nothing to set out from, game.js walkOnFromStory)
      takeUp() { if (walking) return; walking = true; isOpen = false; begin(); },
      // (put away from the street, the menus' Title screen in place, game.js putAway: its corner, its keys and its menu off
      // the page, the controls its menu took in back where they were, and the title's way in saying what is kept now)
      away() {
        walking = false; isOpen = false; step.hidden = true; title.removeAttribute('data-walk');
        ctx.stage.classList.remove('walk-on'); hud.classList.remove('on', 'new'); acts.classList.remove('on'); keys.classList.remove('on'); told.classList.remove('on'); toldT = 0; highlight(null);
        for (const [e, p, n, primary] of homes.splice(0).reverse()) { p.insertBefore(e, n && n.parentNode === p ? n : null); if (primary) e.classList.add('primary'); }
        if (menu) { menu.remove(); menu = null; }
        keptSync();
      },
      // (set out at once from a fresh page, with the hour and sky given: the story's last card where it could not go on in place, or a harness)
      auto(s) { if (s) spec = { t: HOURS.some(h => h[0] === s.t) ? s.t : 'night', w: SKIES.some(k => k[0] === s.w) ? s.w : 'clear' }; isOpen = true; setOut(!!kept); }, // (a walk kept goes on, unasked: the story's last card, a harness)
    };
  }
  return { create, HOURS, SKIES };
})();
