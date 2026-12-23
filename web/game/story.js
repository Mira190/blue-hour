// A map's story, and the Stop: the minutes in which the world holds still and only whoever carries the camera
// walks on. Nothing here names a city or draws the world: the story is data (game.json "story", from
// cities/<id>/city.json; docs/STORY.md is the story itself), and game.js lends what a story needs of the game
// (a figure to stand somewhere, the dialogue, the weather, the scramble's lights, the frame as a picture).
//
// An episode is one case, played through in one go: a run of frames, each one photograph. Nothing is scored
// between them; the only card is the last, with the whole roll on it.
//
//   "story": {
//     "title": "Blue Hour", "frames": 7,                      // the film left in the camera
//     "card": { "eyebrow": "...", "native": "...", "line": "..." }, // the title: over the name, under it, the line below
//     "episodes": [{
//       "id": "late", "title": "You came late", "no": 1,
//       "date": [10, 10], "light": "blue", "weather": "clear", // the evening it is set in (sun.js's presets)
//       "overture": { ... },                                   // its own opening (overture.js's spec, over the map's)
//       "walk_in_s": 0,                                        // a scramble by the start turns to walk after this long
//       "cast": [{ "id": "old", "character": "R_...", "name": "...", "at": [x, y] }], // the living, there all evening
//       "frames": [{
//         "stamp": "17:14",                                    // under its print
//         "weather": "rain",                                   // the sky turns as the frame begins
//         "rain_on": "meet",                                   // (rain) the sky lowers as it begins, and the rain comes on the living's first word
//         "meet": { "npc": "shun" | "cast": "old", "goal": "...", "lines": ["..."], // first, a word with the living
//                   "ask": [{ "q": "...", "options": ["..."], "answer": 0, "wrong": "..." }] }, // and what they ask you
//                   (or a print, "frame": n; a cross-examination, "press": [{ "say", "no" }], "lie", "frame"; the summation,
//                   "who": true, "answer": a person's id from the episode's "people", then "proof": [n, "a-b"]: see ask();
//                   never lost, with "file", "wrong2" and "told": see judged(); a choice someone waits on, "wait_s" and "silent")
//         "goal": "...",                                       // then where to go: the line on screen
//         "lead_s": 1,                                         // the world stops this long after (else: on coming near)
//         "stop_r": 12, "stop_s": 420, "stop_at": [x, y],      // how near (to stop_at, else the afterimage); how long the Stop lasts
//         "afterimage": { "character": "R_...", "name": "...", "year": 1964, "at": [x, y, z?], "reach_m": 3.2,
//                         "seek": "...", "lines": ["..."] },   // who moves in the stopped world, and what they say
//         "afterimage2": { ... },                              // a second, who says nothing
//         "task": { "subject": [x, y, z], "within_deg": 40,    // the photograph: of what,
//                   "hold": [0.9, 0.35],                       // the camera held out from the eye (forward, up: over a roof's glass),
//                   "stand": [x, y, z?], "within_m": 4,        // from where (if it matters),
//                   "clear": [[x, y]], "clear_round": 2.5,     // the held crowd out of the way on past the thing, and round it,
//                   "both": true,                              // or: with both afterimages in the frame
//                   "meet": { "speed": 1.1, "frame_m": 9, "say": "..." }, // and taken as they meet: once both are framed,
//                                                              // every light turns green and they walk to the middle
//                   "goals": { "stand": "...", "shoot": "...", "ready": "...", "aim": "...", "wait": "...", "early": "..." },
//                   "lines": ["..."] },                        // and what is said of the print
//         "call": { "who": { "name": "...", "role": "..." }, "voice": { "pitch": 215 }, "lines": ["..."] }, // a message on the phone, as the frame begins
//         "after": ["..."],                                    // said as the world runs on again
//         "finale": true, "crosses": "old", "cross_to": [x, y] // the last frame: the world runs on after it; then one of the living crosses
//       }],
//       "end": { "title": "...", "line": "...", "next": "...", "free": "..." } // the last card
//     }]
//   }
//
// A player is never left without the next thing to do: one line says it (the goal), a light stands where it is
// (the beacon, with its distance when it is out of the frame), and the keys are named the first time they are needed.
// A Stop that runs out costs nothing but the minute: the world runs on, and stops again when you come back.
// The frames taken are kept in this browser, so a page closed in the middle of a case opens again at the frame it was at.
//
// The game asks `stopped` each frame and gives the world no time while it is true: the people, the traffic, the
// trains, the rain and the screens hold; the player, the camera and the afterimages do not.
'use strict';
window.OEStory = (function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tr = (k, v) => OEI18n.t(k, v); // (the words in the player's language, web/i18n.js)

  // The shape of an episode, kept with a case left going (`v` in `bh-story-<id>`): a hash of what a save's frame
  // number, flags and pairs mean. Each frame's stamp, and in its task, its meeting and its file the names a save
  // refers to: the flags set and asked for, the questions and their options by count, who is asked about, which
  // frames are proof. Not the words, the places or the distances: a line rewritten or a kerb moved leaves a case
  // good, a frame added or a question changed does not. A site published many times a day meets a save from the
  // commit before every time (issue 116): a case of another shape is not taken up, and the title says why.
  const STRUCT = new Set(['stamp', 'if', 'not', 'set', 'id', 'key', 'model', 'answer', 'frame', 'of', 'proof', 'who', 'choice', 'npc', 'cast', 'finale']);
  function shape(ep) {
    const out = [];
    const walk = (o, path, k) => {
      if (Array.isArray(o)) {
        if (o.some(v => v && typeof v === 'object' && !Array.isArray(v))) { out.push(`${path}#${o.length}`); o.forEach((v, i) => walk(v, `${path}.${i}`, k)); }
        else if (STRUCT.has(k)) out.push(`${path}=${JSON.stringify(o)}`);
      } else if (o && typeof o === 'object') { for (const key of Object.keys(o).sort()) walk(o[key], `${path}.${key}`, key); }
      else if (STRUCT.has(k) && o != null) out.push(`${path}=${o}`);
    };
    walk({ frames: ep.frames || [], people: ep.people || [], pairs: ep.pairs || [] }, '', '');
    let h = 0x811c9dc5; // (FNV-1a over the list, as eight hex digits)
    for (const ch of out.join('|')) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  // (is a kept case of this shape? One with no shape at all is of a build before cases carried one, and is not; but
  // a harness's is: the tools set a case at a frame by hand, tools/story_play.js FROM=n and twenty more, and under
  // automation such a case is theirs, of the story as it is)
  const same = (k, sig) => !!k && (k.v === sig || (k.v == null && !!navigator.webdriver));
  // A case written to this browser. The prints are photographs kept as data: images, a few hundred kB an evening,
  // and a browser's few MB can be full (of this site's own keys, or on github.io of another project's): setItem
  // throws then. The case is written again without its pictures (the frames, the notes, the flags and the file
  // are a few kB), so a page closed is still taken up where it was, its prints as blank frames; and if that fails
  // too the evening is played in one go. Returns 'full', 'lean' or 'none'; the game is never stopped by it.
  function save(key, o) {
    const put = v => { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } };
    if (put(o)) return 'full';
    const bare = p => { const c = Object.assign({}, p); delete c.src; delete c.near; return c; };
    if (put(Object.assign({}, o, { prints: (o.prints || []).map(bare), job: o.job ? bare(o.job) : null, lean: true }))) return 'lean';
    try { localStorage.removeItem(key); } catch (e) { /* storage blocked */ } // (not an older state of the case, to be taken up as if it were this one)
    return 'none';
  }

  // ctx: { story (the data), stage, player, touch, toast(html), say(who, lines, done), ask(who, lines, choices, done), hush(on),
  //        hold(on): time held or let go (what hangs in the air), air(opts): the scene's leaves and birds, ride({to, name}): a car sent for you, film(spec, then): a flight, dress(date, light, weather), weather(kind), walkIn(seconds), floor(x, y) -> the ground's height there,
  //        figure(look, at) -> { x, y, z, face(x, y), walkTo(x, y, speed), animate(dt), remove() } (look.alive: a living person),
  //        person(id) -> one of the map's people { x, y, z, name, role }, beacon(at | null): a light standing at [x, y, , floor]
  //        (none: taken away), screen(at) -> { x, y, front, dist } where [x, y, z] is in the frame (0..1), aim(at) -> degrees
  //        between the lens and it, seen(at) -> nothing solid between the lens and [x, y, z], see(x, y, z, o) -> why a mark drawn there is hidden (marks.js), clear(a, b) -> the held crowd out of the way from a to b, snap() -> the frame as a data URL, again(), free(): the episode once more; the map without its story }
  function create(ctx) {
    const S = ctx.story, eps = S.episodes || [], N = S.frames || 7;
    let enterLater = () => {}; // (going back into a frame from the title: set once the case's functions exist, below)
    // (what this case hangs on the page outside its own elements, the title's buttons and a key held while the order is
    // read, let go with it: dispose(), when the menus' Title screen puts the case away and makes it again, game.js putAway)
    const ac = new AbortController(), sig = { signal: ac.signal };
    // the story's own interface (story.css): the map's instruments are put away for as long as the story is here
    ctx.stage.classList.add('story');
    const drawTitle = () => { // the title (story.css "the title in three screens"; docs/STORY.md "The title, as a game opens"): the story's name and
      // evening over the street; the menu's ways in, as this browser left them; and the story's own screen, its episode
      const q = sel => ctx.stage.querySelector(sel), ep0 = eps[0] || {}, T = S.card || {};
      if (q('#gt-city')) q('#gt-city').textContent = T.eyebrow || '';
      if (q('#gt-title')) q('#gt-title').innerHTML = `${esc(S.title || '')}${T.native ? `<small lang="ja">${esc(T.native)}</small>` : ''}`;
      if (q('#gt-blurb')) q('#gt-blurb').textContent = T.line || '';
      // who you play, on a screen of its own (game.js whoAsk): the file on Kagami, what anyone who met them tonight could
      // know and nothing of the case; the lines that differ between the two (data-c) shown for the one the hand is on, or
      // the one chosen (story.css "who you play")
      const who = T.who, file = q('#gt-who .gt-who-file');
      if (who && file) {
        const both = f => ['W', 'M'].filter(c => who[c]).map(c => f(c, who[c])).join('');
        file.querySelector('.eyebrow').textContent = who.eyebrow || tr('story.title.who_eyebrow');
        file.querySelector('.jp').textContent = who.native || '';
        file.querySelector('.nm').textContent = who.name || '';
        file.querySelector('.sub').innerHTML = `${esc(who.age || '')}${both((c, v) => `<span data-c="${c}"> · ${esc(v.sub)}</span>`)}`;
        file.querySelector('.line').textContent = who.line || '';
        file.querySelector('.facts').innerHTML = (who.facts || []).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')
          + both((c, v) => (v.wears ? `<div data-c="${c}"><dt>${esc(who.wears || tr('story.title.wears'))}</dt><dd>${esc(v.wears)}</dd></div>` : ''));
        file.querySelector('.note').textContent = who.note_line || '';
        for (const b of q('#gt-who').querySelectorAll('.gt-who-row [data-c]')) { const v = who[b.dataset.c]; b.querySelector('b').textContent = who.name || ''; if (v) b.querySelector('small').textContent = v.sub; }
      }
      // how far this browser has got: a case left going (the frame it takes up at; nobody opens the page into the rain of
      // the last frame without being told), or a case closed, any of whose frames can be gone back into
      let left = null;
      try { left = JSON.parse(localStorage.getItem(`bh-story-${ep0.id}`) || 'null'); } catch (e) { left = null; }
      // (a case of another shape, kept by a build before the story changed or before cases carried their shape: not
      // taken up at a frame that may no longer be the one it was left at. The title says so, and offers tonight again)
      const sig = shape(ep0), inPlay = !!(left && left.fi > 0), stale = inPlay && !same(left, sig);
      const going = inPlay && !stale && left.fi < (ep0.frames || []).length;
      const shut = !going && !stale && (() => { try { const c = JSON.parse(localStorage.getItem(`bh-story-${ep0.id}-closed`) || 'null'); return c && Array.isArray(c.snaps) && Array.isArray(c.stamps) ? Object.assign(c, { old: !same(c, sig) }) : null; } catch (e) { return null; } })();
      const WHY = tr('story.title.why');
      const name = ep0.no ? tr('story.ep.named', { no: ep0.no, title: ep0.title || '' }) : ep0.title || '', taken = going ? left.prints || [] : shut ? shut.prints || [] : [];
      const photoOf = p => (p && typeof p.src === 'string' && /^data:image\//.test(p.src) ? p.src : null); // (a photograph the player took, kept with the case)
      const lastAt = going ? ((left.prints || [])[left.prints.length - 1] || {}).stamp || '' : '';
      // the menu: Continue first while a case is going, with the last photograph taken in it, as a game's menu puts its last
      // save first with a picture of where it was left (walk.js puts the walk under it); the story's row says how far
      const cont = q('#gt-cont-go');
      if (cont) {
        cont.hidden = !(going || stale);
        cont.classList.toggle('primary', going || stale);
        cont.classList.toggle('stale', stale);
        if (stale) { cont.querySelector('span').textContent = tr('story.title.again'); cont.querySelector('small').textContent = tr('story.title.changed'); cont.title = WHY; }
        if (going) {
          cont.querySelector('small').textContent = `${ep0.no ? tr('story.title.cont_ep', { no: ep0.no, n: left.fi + 1, of: N }) : tr('story.frame_of_lc', { n: left.fi + 1, of: N })}${lastAt ? ` · ${lastAt}` : ''}`; // (short, so that the row holds one line beside the photograph on a phone)
          const ph = [...taken].reverse().map(photoOf).find(Boolean), im = cont.querySelector('img');
          if (ph && im) { im.src = ph; im.hidden = false; }
        }
      }
      const sg = q('#gt-story-go');
      const epNo = ep0.no ? tr('story.ep.no', { no: ep0.no }) : ep0.title || ''; // (short, so that the row holds one line on a phone)
      if (sg) sg.querySelector('small').textContent = going ? tr('story.title.sg_going', { ep: epNo, n: left.fi, of: N }) : stale ? tr('story.title.sg_stale', { ep: epNo }) : shut ? tr('story.title.sg_shut', { ep: epNo }) : name;
      // (said in words on the title itself, under its buttons: a button's small print is not an explanation)
      { const row = cont && cont.closest('.gt-go'); let why = q('#gt-stale');
        if (stale && row && !why) { why = document.createElement('p'); why.id = 'gt-stale'; why.className = 'gt-stale'; why.setAttribute('role', 'status'); row.after(why); }
        if (why) { why.hidden = !stale; why.textContent = stale ? tr('story.title.why_again', { why: WHY }) : ''; } }
      if (sg) sg.classList.toggle('primary', !going); // (the story leads the title's list, Enter's and a pad's A, unless a case is going: then Continue does)
      // the story's screen: the episode, its picture and its line; how far, on the roll (a cell a frame, the photograph in
      // each one taken); Begin, Continue or Play it again; the evening again, in one press on this page of choices, since what was taken tonight is
      // lost; and a closed case's frames, each a way back in
      const E = q('#gt-eps');
      if (E) {
        E.querySelector('.cap .no').textContent = ep0.no ? tr('story.ep.no', { no: ep0.no }) : '';
        E.querySelector('.cap h3').textContent = ep0.title || '';
        E.querySelector('.cap .when').textContent = T.eyebrow || '';
        E.querySelector('.line').textContent = ep0.line || T.line || '';
        E.querySelector('.state').textContent = going ? (lastAt ? tr('story.title.state_going_at', { n: left.fi, of: N, at: lastAt }) : tr('story.title.state_going', { n: left.fi, of: N }))
          : stale ? WHY : shut ? (shut.old ? tr('story.title.state_shut_old') : tr('story.title.state_shut')) : tr('story.title.state_new', { n: N });
        E.querySelector('.gt-roll').innerHTML = Array.from({ length: N }, (_, i) => {
          const p = taken[i], src = photoOf(p), back = shut && !shut.old && (shut.snaps[i] || i === 0);
          const inner = `${src ? `<img src="${src}" alt="">` : ''}<b>${i + 1}</b>${shut && shut.stamps[i] ? `<small>${esc(shut.stamps[i])}</small>` : ''}`;
          return `<li class="${p ? 'got' : ''}${going && i === left.fi ? ' now' : ''}">${back ? `<button type="button" data-back="${i}" aria-label="${shut.stamps[i] ? tr('story.title.back_frame_at', { n: i + 1, at: esc(shut.stamps[i]) }) : tr('story.title.back_frame', { n: i + 1 })}">${inner}</button>` : inner}</li>`;
        }).join('');
        E.classList.toggle('shut', !!shut);
        const play = q('#gt-play'), acts = E.querySelector('.gt-ep-acts'), anew = q('#gt-anew');
        if (play && acts) {
          acts.prepend(play); play.type = 'button'; play.classList.add('primary');
          play.innerHTML = going ? `<span>${tr('story.title.continue')}</span><small>${lastAt ? tr('story.title.frame_after', { n: left.fi + 1, of: N, at: lastAt }) : tr('story.frame_of', { n: left.fi + 1, of: N })}</small><kbd>↵</kbd>`
            : stale ? `<span>${tr('story.title.again')}</span><small>${tr('story.title.again_sub')}</small><kbd>↵</kbd>`
            : shut ? `<span>${tr('story.play_again')}</span><small>${tr('story.title.again_shut_sub')}</small><kbd>↵</kbd>` : `<span>${tr('story.title.begin')}</span><small>${esc(name)}</small><kbd>↵</kbd>`;
        }
        if (anew) {
          anew.hidden = !going;
          // (one press: this page is where the choice is made, Continue or this, and the row says what it replaces. A question
          // after it asked the same thing again, the owner, 28 November 2026. As properties, not listeners: a case made again
          // on the same page puts its own in their place, game.js putAway)
          const taken = left && left.prints ? left.prints.length : 0;
          anew.querySelector('small').textContent = `From 17:14 · replaces the case so far${taken ? `, ${taken === 1 ? 'its frame' : `its ${taken} frames`}` : ''}`;
          anew.onclick = () => { if (ctx.whoGate && !ctx.whoGate()) return; try { localStorage.removeItem(`bh-story-${ep0.id}`); } catch (e) { /* storage blocked */ } play.click(); }; // (who you play chosen first)
          E.sure = () => false; // (nothing asked to keep: Esc or B goes back as on any page, game.js)
        }
        E.querySelector('.gt-roll').onclick = e => { const b = e.target.closest('button[data-back]'); if (b && (!ctx.whoGate || ctx.whoGate())) enterLater(+b.dataset.back); };
      }
    };
    drawTitle(); { const off = OEI18n.on(drawTitle); ac.signal.addEventListener('abort', off); } // (drawn again in a language picked on the title)
    const el = (id, html, tag = 'div') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; ctx.stage.appendChild(e); return e; };
    const frames = el('g-story-frames', `<span><b></b><small>/${String(N).padStart(2, '0')}</small>${tr('story.hud.taken')}</span><span class="strip">${'<i></i>'.repeat(N)}</span><em>${tr(ctx.touch ? 'story.hud.roll_touch' : 'story.hud.roll_key')}</em>`, 'button'), card = el('g-story-card', '<div><small></small><span></span></div>'), veil = el('g-story-veil', ''), flash = el('g-story-flash', '');
    const goalEl = el('g-story-goal', '<small></small><span></span><em></em>'), mark = el('g-story-mark', '<u></u><i></i><b></b>'), keys = el('g-story-keys', ''), finder = el('g-story-finder', '<i class="rf" aria-hidden="true"><b></b><b></b><small></small></i>');
    const failEl = el('g-story-fail', ''), spendEl = el('g-story-spend', ''), slip = el('g-story-slip', `<small>${tr('story.file.entered')}</small><p></p>`);
    // the story's own film (meetGuide): its words at the foot of the frame, over the bars, and how to end it
    // a hint, asked for (hint() below): the button, under the camera's own
    const hintBtn = el('g-story-hint', '', 'button');
    hintBtn.type = 'button'; hintBtn.addEventListener('click', e => { e.stopPropagation(); hint(); });
    const movEl = el('g-story-mov', `<p></p><button type="button">${tr(ctx.touch ? 'story.film.skip_touch' : 'story.film.skip_key')}</button>`);
    movEl.querySelector('button').addEventListener('click', e => { e.stopPropagation(); movEnd(true); });
    const pre = el('g-story-order', '');
    // the menu (sound, who you play, the crowd, the frame rate), by touch or the mouse: Esc and a pad's own button open it
    // too, but a phone has neither (issue 48). At the top right, as the walk's is; put away under a talk, a film, a card
    const menuBtn = el('g-story-menu', `<i aria-hidden="true"></i><span>${tr('story.menu')}</span>${ctx.touch ? '' : ' <kbd>Esc</kbd>'}`, 'button');
    menuBtn.type = 'button'; menuBtn.setAttribute('aria-label', tr('story.menu'));
    menuBtn.addEventListener('click', e => { e.stopPropagation(); if (ctx.menu) ctx.menu(); });
    menuBtn.addEventListener('pointerdown', e => e.stopPropagation());
    const shutter = el('g-story-shutter', `<i></i>${tr(ctx.touch ? 'story.cam.shutter_touch' : 'story.cam.shutter_key')}`, 'button'), endEl = el('g-story-end', '');
    shutter.type = 'button';
    // the camera in the hand or at the eye: a button that says which, and what the key does; and a word in the middle of
    // the frame whenever something changes that the player did not do (time stopping, time running, the camera going down)
    const camBtn = el('g-story-cam', '', 'button'), chip = el('g-story-chip', '');
    camBtn.type = 'button';
    // a key as the prompts name it: the pad's sign while a controller is in the hand (ctx.key, pad.js), else the key
    const K = k => (ctx.key ? ctx.key(k) : k);
    // the control for a thing done, as the hand in use has it: a phrase each how-line names (the players: three of four
    // never raised the camera, and the line they were shown said only that it was in their hand, December 2026)
    const ctl = what => { const pad = ctx.padOn && ctx.padOn(), hand = pad ? 'pad' : ctx.touch ? 'touch' : 'key'; return tr(`dyn.story.ctl.${what}_${hand}`, { key: K(what === 'raise' ? 'R' : what === 'walk' ? 'W' : 'F') }); };
    const sfx = name => { if (ctx.sfx) ctx.sfx(name); }, sting = kind => { if (ctx.sting) ctx.sting(kind); };
    const say = text => { sfx('word'); chip.textContent = text; chip.classList.remove('on'); void chip.offsetWidth; chip.classList.add('on'); };
    // The chip yields to the words that stand in its band when it is said: a notice (in the finder's band, under the lines)
    // the card dropped at a frame's end, a print developing, and the goal on a short screen. It stands under them where there is room over the floor (the shutter, the
    // camera, the roll's tally), over them where there is not, and steps aside where neither fits. Judged from its own
    // place, kept while nothing moves it: judged from where it was moved to, it went back and forth a frame at a time. A
    // notice lay over IN THE FRAME and the card's title over TIME RUNS AGAIN on a phone (the review of issue 318)
    const chipYield = () => {
      if (!chip.textContent) return;
      if (!chip.style.top && !chip.style.visibility) st.chipAt = chip.getBoundingClientRect();
      const cq = st.chipAt, g = ctx.stage.getBoundingClientRect(), box = ctx.stage.querySelector('#g-toasts'), cd = card.classList.contains('on') && card.firstElementChild;
      const by = [box && box.childElementCount ? box.getBoundingClientRect() : null, cd ? cd.getBoundingClientRect() : null, printEl.classList.contains('on') && printEl.firstElementChild ? printEl.firstElementChild.getBoundingClientRect() : null, goalEl.classList.contains('on') ? goalEl.getBoundingClientRect() : null].filter(q => q && q.height > 4 && cq && cq.height > 4 && cq.bottom > q.top - 8 && cq.top < q.bottom + 8);
      let at = '', away = '';
      if (by.length) {
        const lo = Math.max(...by.map(q => q.bottom)), hi = Math.min(...by.map(q => q.top)), floor = Math.min(g.bottom - 24, ...[shutter, camBtn, frames].map(e => e.getBoundingClientRect()).filter(q => q.height > 4 && q.top > lo).map(q => q.top));
        if (lo + 8 + cq.height <= floor) at = `${Math.round(lo - g.top + 8)}px`; else if (hi - 8 - cq.height >= g.top + 60) at = `${Math.round(hi - g.top - 8 - cq.height)}px`; else away = 'hidden';
      }
      if (chip.style.top !== at) { chip.style.top = at; chip.style.bottom = at ? 'auto' : ''; }
      if (chip.style.visibility !== away) chip.style.visibility = away;
    };
    const camLabel = () => { camBtn.innerHTML = `<i></i>${tr(st.cam ? (ctx.touch ? 'story.cam.lower_touch' : 'story.cam.lower_key') : (ctx.touch ? 'story.cam.raise_touch' : 'story.cam.raise_key'))}`; };
    // (the buttons drawn once, drawn again in a language picked mid-play: web/i18n.js)
    { const off = OEI18n.on(() => {
      frames.firstChild.lastChild.nodeValue = tr('story.hud.taken'); frames.querySelector('em').innerHTML = tr(ctx.touch ? 'story.hud.roll_touch' : 'story.hud.roll_key');
      movEl.querySelector('button').textContent = tr(ctx.touch ? 'story.film.skip_touch' : 'story.film.skip_key');
      menuBtn.querySelector('span').textContent = tr('story.menu'); menuBtn.setAttribute('aria-label', tr('story.menu'));
      shutter.innerHTML = `<i></i>${tr(ctx.touch ? 'story.cam.shutter_touch' : 'story.cam.shutter_key')}`;
      if (camBtn.innerHTML) camLabel();
      if (album.classList.contains('on')) albumDraw(-1);
    }); ac.signal.addEventListener('abort', off); }
    function raise(on) {
      if (st.phase === 'go' && st.beat === 'job') return jobRaise(on); // (the first frame's job: your own camera, before the world stops)
      if (st.phase !== 'stop' || st.beat !== 'shoot' || st.cam === on) return;
      if (on && camWait()) return; // (a press left over from the talk: nothing)
      if (on && !camCan(framed())) { say(tr('story.cam.not_here_light')); goal((st.fr.task.goals || {}).stand || tr('story.goal.not_here_light')); st.miss = 2.5; return; } // (off the light: the step to do shakes, and the goal says where)
      st.cam = on; if (on) st.raised = (st.raised || 0) + 1; camLabel(); camBtn.classList.toggle('up', on); // (raised: counted, so the game aims the lens at each raise, game.js fp.raised)
      if (st.fr.task.lens && ctx.lens) ctx.lens(on ? (st.meet ? st.lensNow : st.fr.task.lens) : null, !!st.meet); // (a frame taken through a long lens: task.lens, degrees; the last frame's, closed on the two of them as they meet)
      if (on) fitFinder(); shutter.classList.toggle('on', on); finder.classList.toggle('on', on);
      // (the lens comes up onto the thing, at its height, unless it is behind you: game.js reads story.subject as it raises it)
      const from = on && st.fr.task.stand ? framed().placed : true; // (raised off the place: the finder has tonight only, and says so)
      say(on ? (finder.dataset.year ? (from ? tr('story.cam.up_sees', { year: finder.dataset.year }) : tr('story.cam.up_not_here')) : tr('story.cam.up')) : tr('story.cam.down')); sfx(on ? 'cam-up' : 'cam-down');
    }
    camBtn.addEventListener('click', () => raise(!st.cam));
    // When the camera may come up: once the talk is over, and in a frame whose light stands from the start (frames 1 and 6;
    // not one whose place the rangefinder finds, where the camera is how it is found), only in the light. A frame goes:
    // the talk ends, the place is found, the camera comes up, the picture is taken. The talk's last press raised it before
    // the place was found (the owner, November 2026): on a phone the button comes up where the words were, so the tap after
    // the last line was a tap on it, and F passes a line and is the release, which raises a camera that is down.
    const lit0 = T => !!(T && T.stand && !T.find);
    const camWait = () => performance.now() < (st.camAfter || 0);
    const camCan = f => !camWait() && (!lit0(st.fr && st.fr.task) || !!st.meet || f.placed);
    // The first frame's job (fr.job), while the street still runs. The order is put away and the phone buzzes: the office,
    // heard hands-free (hud.js free) while the player walks and looks and the crowd crosses round them, with the goal and
    // the mark on her corner across the road from the first word. Its last line (prologue.push) asks for the photograph,
    // and from then the player's own camera comes up (R, the button, the left trigger, the release): raised to her corner,
    // the picture is taken, and on the release the world stops in the finder (rule 4: a camera raised to her corner at the
    // hour, as his was), the office's voice cut off with it. The release is the game's one verb, and what it does is learnt
    // by doing it: held on her corner for 0.8 s the world had stopped by itself, no picture was taken, and the first the
    // player took came minutes later under a card of four steps (docs/STORY.md, "The first photograph"); once the street has braked to nothing the camera comes down for the Stop's
    // turn round you. It used to stop a second after the order, before the player had walked a step of the live street
    // or knew why they were there, and the office rang only after the first print, ten seconds after time ran again
    // (the owner, 21 November 2026: the call first, as a buffer, and not the Stop at once).
    const jobAt = () => { const J = st.fr && st.fr.job; if (!J) return null; const a = J.at; return [a[0], a[1], (a[2] != null ? a[2] : ctx.floor(a[0], a[1])) + (J.eye ?? 1.3)]; };
    const officeOf = P => Object.assign({ alive: true, voice: Object.assign({ pitch: 150 }, P.voice || {}) }, P.who || {});
    function jobBegin() {
      const fr = st.fr, J = fr.job, P = st.ep.prologue || {};
      st.beat = 'job'; st.t = 0; st.jobReady = false; st.jobT = 0; st.jobSaid = false; st.cutCall = false; st.cam = false; camLabel(); camBtn.classList.remove('up', 'on'); finder.classList.remove('on');
      finder.dataset.year = ''; delete finder.dataset.fix; delete finder.dataset.off;
      goal(J.goal || ''); aimAt(spot(J.at), true, 'frame');
      if (!st.walked) { st.from = [ctx.player.x, ctx.player.y]; keysHint(true); } // (the street is the player's now: the walking keys, until they have walked)
      const ready = () => { if (st.fr !== fr || st.beat !== 'job') return; st.jobReady = true; st.camAfter = performance.now() + 400; st.readyAt = [ctx.player.x, ctx.player.y]; st.jobIdle = 0; st.jobNudged = false; };
      const lines = L(P.lines), push = L(P.push);
      if (st.rang || !(lines.length || push.length)) return ready();
      st.rang = true;
      // (the camera is the player's once the office has named the kerb, its ready_after-th line: the rest of the call goes on
      // over the play. Before, the camera waited for the whole call, forty seconds of nothing to do after the film and the job
      // sheet, and the first players left in it: seven of twelve, 29 November, docs/UX.md F6. What the Stop cuts off of it
      // is said when time runs again, after the office's line back)
      const at = Math.max(0, Math.min(lines.length, P.ready_after != null ? +P.ready_after : lines.length));
      const head = lines.slice(0, at), rest = lines.slice(at).concat(push);
      st.callRest = null; st.callPush = push;
      const go = () => { if (st.fr !== fr || st.beat !== 'job') return; ready(); st.callRest = rest; if (rest.length) ctx.say(officeOf(P), rest, () => { st.callRest = null; }, { free: true }); };
      later(700, () => { if (st.beat === 'job') sfx('phone'); });
      later(1700, () => {
        if (st.fr !== fr || st.beat !== 'job') return;
        if (head.length) ctx.say(officeOf(P), head, go, { free: true }); else go();
      });
    }
    function jobRaise(on) {
      if (st.cam === on) return;
      if (on && (!st.jobReady || camWait())) return; // (not before the office has asked for the picture, nor on a press that passed a line)
      if (on) fitFinder(); // (the same lines as every frame's: inside the print)
      st.cam = on; st.jobT = 0; if (on) st.raised = (st.raised || 0) + 1; camLabel(); camBtn.classList.toggle('up', on); finder.classList.toggle('on', on); shutter.classList.toggle('on', on); if (!on) shutter.classList.remove('ready');
      if (st.fr.job.lens && ctx.lens) { const P = printRect(); ctx.lens(on ? st.fr.job.lens * (P[3] - P[1] > 0.95 ? 0.68 : 1) : null); } // (the same picture on both screens: a wide screen's angle is up and down, a phone's across, game.js lensOf)
      say(on ? tr('story.cam.up') : tr('story.cam.down')); sfx(on ? 'cam-up' : 'cam-down');
    }
    // her corner inside the frame lines, and near enough to be the picture of it
    const jobFramed = () => { const J = st.fr.job, at = jobAt(), q = ctx.screen(at), r = finderRect(); return !!st.cam && q.front && q.x > r[0] && q.x < r[2] && q.y > r[1] && q.y < r[3] && Math.hypot(at[0] - ctx.player.x, at[1] - ctx.player.y) < (J.within_m || 80); };
    function jobTick(dt) {
      const J = st.fr.job;
      if (st.from && Math.hypot(ctx.player.x - st.from[0], ctx.player.y - st.from[1]) > 3) { st.from = null; st.walked = true; keysHint(false); }
      camBtn.classList.toggle('on', st.cam || (st.jobReady && !camWait()));
      // (the camera offered and not taken: the first players walked off toward the kerb instead, and left. Once they walk
      // 4 m from where it was offered, or 10 s go by, it is said in words, for the hand they hold, and the button beats:
      // docs/UX.md F6)
      if (st.jobReady && !st.cam && !st.jobNudged && st.raised == null) {
        st.jobIdle = (st.jobIdle || 0) + dt;
        const from = st.readyAt || [ctx.player.x, ctx.player.y];
        if (st.jobIdle > 10 || Math.hypot(ctx.player.x - from[0], ctx.player.y - from[1]) > 4) {
          st.jobNudged = true; camBtn.classList.add('nudge');
          const pad = ctx.padOn && ctx.padOn();
          ctx.toast(esc(tr(`dyn.story.job.${pad ? 'pad' : ctx.touch ? 'touch' : 'key'}`, { key: K('R') })), 'now'); // (now: how to do what is asked, said while shooting too, hud.js shootHold)
        }
      }
      if (st.cam) camBtn.classList.remove('nudge');
      const on = jobFramed();
      st.jobT = on ? st.jobT + dt : 0;
      const text = !st.jobReady ? J.goal || '' : !st.cam ? J.raise || tr('story.job.raise') : on ? J.held || tr('story.job.held') : J.aim || tr('story.job.aim');
      if (text !== goalText) goal(text);
      finder.classList.toggle('ready', on); shutter.classList.toggle('ready', on);
      // (framed and not taken: the release said once, for the hand in use, and the shutter beats)
      if (st.jobT > 5 && !st.jobSaid) { st.jobSaid = true; const only = ctx.touch && !(ctx.padOn && ctx.padOn()); ctx.toast(esc(only ? tr('story.how.shutter_touch') : tr('story.how.shutter_key', { key: K('F') })), 'now'); shutter.classList.add('nudge'); }
    }
    // The job's own picture, taken as the world stops: tonight, whoever stands in it (job.her: the old woman of the cast, at
    // her kerb all evening, named to nobody). The held crowd steps out from between under the flash, as it does for the
    // lane to her afterimage; the picture is read a moment into the Stop, so that the crowd is drawn where it now stands. It is
    // never on the roll of seven: the office has it as time runs (resume), the album keeps it, and the last card looks at it again
    const NEAR = 0.45;
    function jobPrint() {
      const J = st.fr.job, h = st.cast[J.her], P = printRect(), at = h && [h.x, h.y, (h.z || 0) + 1.1], q = at && ctx.screen(at);
      const x = q ? (q.x - P[0]) / (P[2] - P[0]) : 0, y = q ? (q.y - P[1]) / (P[3] - P[1]) : 0, lady = !!q && q.front && x > 0.04 && x < 0.96 && y > 0.04 && y < 0.96 && (!ctx.seen || ctx.seen(at));
      const shot = st.jobShot = { src: null, stamp: st.fr.stamp || '', cap: J.cap || '', her: lady ? [+x.toFixed(3), +y.toFixed(3)] : null };
      if (lady) st.flags.lady = true;
      // (and taken again through the lens closed on her, NEAR of the frame's height hers, for the last card: enlarged from the first
      // she was 20 to 50 pixels tall, a smudge among the crowd, and the card's *she is in it* was not to be seen)
      if (lady) { const a = ctx.screen([h.x, h.y, h.z || 0]), b = ctx.screen([h.x, h.y, (h.z || 0) + 1.6]), tall = Math.abs(a.y - b.y) / (P[3] - P[1]), k = Math.min(1, tall / NEAR), cy = ((a.y + b.y) / 2 - P[1]) / (P[3] - P[1]), in1 = v => Math.max(0, Math.min(1 - k, v - k / 2)), x0 = in1(x), y0 = in1(cy); shot.at = [x0, y0, x0 + k, y0 + k].map(v => +v.toFixed(4)); }
      const got = (src, base, near) => { shot.src = src || null; shot.near = near || null; keep(); };
      try { ctx.snap({ near: shot.at || [0, 0, 1, 1], done: got }); } catch (e) { /* no picture: the case goes on without it */ }
    }
    // a print's postmark: struck on it when it is taken, as a letter's stamp is cancelled; the place round the top,
    // the hour in the middle, the frame under it, and the wavy lines of the cancel running off to the side
    let pmN = 0;
    const postmark = (stamp, n) => { const id = `pm${++pmN}`, parts = String(stamp || '').split(/\s*·\s*/), hour = parts[parts.length - 1], place = parts.length > 1 ? parts.slice(0, -1).join(' · ') : (S.place || 'SHIBUYA · 渋谷');
      return `<svg class="pm" viewBox="0 0 212 120" aria-hidden="true"><defs><path id="${id}a" d="M16 60 a44 44 0 0 1 88 0"/><path id="${id}b" d="M10 60 a50 50 0 0 0 100 0"/></defs>
<g fill="none" stroke="currentColor" stroke-width="2"><circle cx="60" cy="60" r="55"/><circle cx="60" cy="60" r="33" stroke-width="1.4"/>${[30, 46, 62, 78, 94].map(y => `<path d="M122 ${y} q11 -9 22 0 t22 0 t22 0 t22 0"/>`).join('')}</g>
<g fill="currentColor" font-family="ui-monospace, monospace" text-anchor="middle"><text font-size="10.5" letter-spacing="1.5"><textPath href="#${id}a" startOffset="50%">${esc(place.toUpperCase().slice(0, 22))}</textPath></text>
<text font-size="9.5" letter-spacing="2"><textPath href="#${id}b" startOffset="50%">${esc((S.title || '').toUpperCase())}</textPath></text>
<text x="60" y="59" font-size="16" font-weight="600">${esc(hour)}</text><text x="60" y="74" font-size="8.5" letter-spacing="1.5">${tr('story.postmark.frame', { n, of: N })}</text></g></svg>`; };
    // the print in your hand for a moment after the shutter: the picture, its postmark struck on it, then away to the roll
    const printEl = el('g-story-print', '');
    // It develops: white paper, then tonight comes up in it, and then the other year comes up through tonight (base:
    // the same frame without what the camera remembers, ctx.snapBase). The double exposure is the reward of every
    // frame, so it is seen to happen. A frame spent has only tonight: the paper waits, and nothing more comes.
    function showPrint(p, n, base) {
      if (!p || !p.src) return;
      const two = !!base && !p.plain;
      printEl.classList.toggle('job', !n); // (n 0: the office's picture, not on the roll: no postmark, held up aside while the player walks)
      printEl.innerHTML = `<figure class="${two ? 'two' : ''}${p.plain ? ' plain' : ''}"><span class="dev"><img alt="" src="${two ? base : p.src}">${two ? `<img alt="" class="then" src="${p.src}">` : ''}</span>${n ? postmark(p.stamp, n) : ''}<figcaption>${n ? `<b>${n}</b>` : ''}${esc(p.cap || p.stamp || '')}</figcaption></figure>`;
      printEl.classList.remove('on'); void printEl.offsetWidth; printEl.classList.add('on');
      if (two) later(1900, () => sfx('found')); // (glass, as the other year comes up)
      if (n) later(3000, () => sfx('stamp')); // (the postmark comes down)
      if (n) later(3600, () => sting('note')); // (and the score has one more note of its tune)
      later(n ? 6400 : 11000, () => printEl.classList.remove('on')); // (the office's: until they have said who is in it)
    }
    // the roll so far: every print kept, laid out as prints on a table; opened from the film strip or with Tab
    const album = el('g-story-album', '');
    const fileName = n => `blue-hour-${(st.ep && st.ep.id) || 'roll'}-${n}`;
    // The roll is the case board: two prints set side by side say what neither says alone, where the episode has
    // something for that pair (ep.pairs: [{ of: [a, b], line }]); what was found stays written under the table and is
    // counted on the last card. Nobody asks for it: it is the player's own look at their own evidence.
    let vs = [], vsSaid = '', slipT = 0;
    // The file: a sheet of kraft paper under the prints on which the case is written down by hand, a line at a time.
    // What goes on it is what is established and what the player has said, never what it means: a frame's own note as
    // it is taken, a thing the player committed to (an option's `file`), a pair of prints that argued. A line the
    // player later takes back is struck through, not removed (`strikes` names the `key` of the line it answers).
    function filed(text, { key = '', strikes = '', kind = '', wrong = false } = {}) {
      if (!text) return;
      if (strikes) for (const e of st.file) if (e.key === strikes) e.struck = true;
      st.file.push(Object.assign({ at: (st.fr && st.fr.stamp) || '', text, key, kind }, wrong ? { struck: true, wrong: true } : {})); // (wrong: an answer not taken, written and struck through at once)
      keep(); frames.classList.remove('filed'); void frames.offsetWidth; frames.classList.add('filed');
      // (what the player said is seen to be written down in the same hand, a letter at a time, as it is said: the game has heard it)
      if (kind === 'said') {
        const p = slip.querySelector('p'); clearInterval(slipT); let i = 0;
        slip.querySelector('small').textContent = tr(wrong ? 'story.file.entered_struck' : strikes ? 'story.file.struck_entered' : 'story.file.entered'); slip.classList.toggle('wrong', wrong);
        // (placed before it is shown, so that it comes in on the way of the place it will stand at: under the goal, from the
        // side, never down through the goal's words, story.css)
        p.textContent = ''; slip.style.transition = 'none'; placeSlip(true); void slip.offsetWidth; slip.style.transition = ''; slip.classList.add('on'); placeSlip();
        slipT = setInterval(() => { // (wall: the slip's letters typed, an animation of the element)
           p.textContent = text.slice(0, ++i); if (i >= text.length) { clearInterval(slipT); later(3600, () => { if (p.textContent === text) slip.classList.remove('on'); }); } }, 30);
      }
    }
    const pairKey = (a, b) => `${Math.min(a, b) + 1}-${Math.max(a, b) + 1}`;
    function versus(i) {
      vs = vs.includes(i) ? vs.filter(k => k !== i) : vs.concat(i).slice(-2);
      vsSaid = '';
      if (vs.length === 2) {
        const key = pairKey(vs[0], vs[1]), hit = ((st.ep && st.ep.pairs) || []).find(p => pairKey(p.of[0] - 1, p.of[1] - 1) === key), dud = vs.some(k => st.prints[k].plain);
        if (hit && !dud) { vsSaid = hit.line; if (!st.pairs.includes(key)) { st.pairs.push(key); filed(tr('story.file.pair', { a: key.split('-')[0], b: key.split('-')[1], line: hit.line }), { kind: 'pair' }); sfx('found'); sting('note'); } }
        else { vsSaid = tr(dud ? 'story.roll.vs_dud' : 'story.roll.vs_none'); sfx('word'); }
      }
      albumDraw(-1);
    }
    function albumDraw(big) {
      const P = st.prints, cell = i => { const p = P[i]; return p ? `<li class="${i === big ? 'big' : ''}" style="--r:${((i * 37) % 7 - 3) * 0.6}deg"><button type="button" data-i="${i}" aria-label="${tr('story.frame_n', { n: i + 1 })}">${p.src ? `<img alt="" src="${p.src}">` : '<i></i>'}${postmark(p.stamp, i + 1)}<span><b>${i + 1}</b>${esc(p.stamp)}</span></button>${p.cap ? `<p>${esc(p.cap)}</p>` : ''}${P.length > 1 ? `<button type="button" class="vs${vs.includes(i) ? ' on' : ''}" data-c="${i}">${tr(vs.includes(i) ? 'story.roll.chosen' : 'story.roll.set_beside')}</button>` : ''}${p.src ? `<a download="${fileName(`frame-${i + 1}`)}.jpg" href="${p.src}">${tr('story.roll.save_print')}</a>` : ''}</li>` : `<li class="blank"><span><b>${i + 1}</b>${tr('story.roll.not_taken')}</span></li>`; };
      album.innerHTML = `<div class="table"><header><small>${esc(S.title || '')}${st.ep && st.ep.no ? ` · ${tr('story.ep.no', { no: st.ep.no })}` : ''}</small><h2>${tr('story.roll.title')}</h2><span>${tr('story.roll.taken', { n: P.length, of: N })}</span></header>
${vs.length === 2 ? `<div class="versus${st.pairs.includes(pairKey(vs[0], vs[1])) ? ' hit' : ''}" role="status"><figure>${vs.slice().sort((a, b) => a - b).map(k => `<span>${P[k].src ? `<img alt="${tr('story.frame_n', { n: k + 1 })}" src="${P[k].src}">` : '<i></i>'}<b>${k + 1}</b></span>`).join('')}</figure><p>${esc(vsSaid)}</p></div>` : P.length > 1 ? `<p class="how">${st.pairs.length ? tr('story.roll.how_found', { n: st.pairs.length }) : tr('story.roll.how')}</p>` : ''}
<ol>${st.jobShot && st.jobShot.src ? `<li class="job"><button type="button" data-i="job" aria-label="${esc(st.jobShot.cap)}"><img alt="" src="${st.jobShot.src}"><span>${esc(st.jobShot.stamp)}</span></button><p>${esc(st.jobShot.cap)}</p></li>` : ''}${Array.from({ length: N }, (_, i) => cell(i)).join('')}</ol>
${st.file.length ? `<section class="file" aria-label="${tr('story.file.title')}"><h3>${tr('story.file.title')}</h3><ul>${st.file.map(e => `<li class="${e.struck ? 'struck' : ''}${e.kind ? ` ${e.kind}` : ''}"><b>${esc(e.at)}</b><span>${esc(e.text)}</span></li>`).join('')}</ul></section>` : ''}
<div class="row">${ctx.log ? `<button type="button" data-do="log">${tr('story.roll.log')}${ctx.touch ? '' : ' <kbd>L</kbd>'}</button>` : ''}${P.some(p => p.src) ? `<button type="button" data-do="sheet">${tr('story.roll.save_sheet')}</button>` : ''}<button type="button" class="go" data-do="close">${tr(st.reask || (ctx.asking && ctx.asking()) ? 'story.roll.back_question' : 'story.roll.back_street')}${ctx.touch ? '' : ' <kbd>Tab</kbd>'}</button></div></div>`;
    }
    function albumOpen(on) {
      if (on && (st.phase === 'idle' || st.phase === 'dressed')) return;
      album.classList.toggle('on', on);
      if (on) { vs = []; vsSaid = ''; albumDraw(-1); if (document.exitPointerLock) document.exitPointerLock(); }
      else if (st.reask) { const f = st.reask; st.reask = null; later(300, f); } // (looked at from inside a question: it is asked again)
    }
    // the whole roll as one picture, to keep: the frames in a strip of film, numbered and stamped
    function saveSheet() {
      const P = st.prints, w = 560, h = 374, pad = 28, cols = 4, rows = Math.ceil(N / cols), c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = pad + cols * (w + pad); c.height = 150 + rows * (h + 74) + 40;
      x.fillStyle = '#0b0d12'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#f4efe6'; x.font = '200 54px sans-serif'; x.textBaseline = 'top'; x.fillText((S.title || '').toUpperCase().split('').join(' '), pad, 40);
      x.fillStyle = '#ffcf8a'; x.font = '22px monospace'; x.fillText(tr(st.ep && st.ep.no ? 'story.sheet.line_ep' : 'story.sheet.line', { no: st.ep && st.ep.no, title: ((st.ep && st.ep.title) || '').toUpperCase(), n: P.length, of: N }), pad, 104);
      Promise.all(P.map(p => new Promise(res => { if (!p.src) return res(null); const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = p.src; }))).then(ims => {
        for (let i = 0; i < N; i++) {
          const X = pad + (i % cols) * (w + pad), Y = 150 + Math.floor(i / cols) * (h + 74), im = ims[i];
          x.fillStyle = '#05060a'; x.fillRect(X, Y, w, h);
          if (im) { const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k; x.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, X, Y, w, h); }
          x.strokeStyle = 'rgba(244,239,230,0.25)'; x.strokeRect(X + 0.5, Y + 0.5, w - 1, h - 1);
          x.fillStyle = '#ffcf8a'; x.font = '20px monospace'; x.fillText(`${i + 1}${P[i] ? ` · ${P[i].stamp}` : ''}`.toUpperCase().slice(0, 44), X, Y + h + 14);
        }
        c.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${fileName('contact-sheet')}.jpg`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) /* (wall: the saved file's address let go) */; }, 'image/jpeg', 0.9);
      });
    }
    album.addEventListener('click', e => {
      const d = e.target.closest('button[data-do]'), b = e.target.closest('button[data-i]'), c = e.target.closest('button[data-c]');
      if (c) return versus(+c.dataset.c);
      if (d) return d.dataset.do === 'sheet' ? saveSheet() : d.dataset.do === 'log' ? (albumOpen(false), ctx.log.show(true)) : albumOpen(false); // (the log of the evening, log.js)
      if (b) { const li = b.parentNode, was = li.classList.contains('big'); album.querySelectorAll('li.big').forEach(q => q.classList.remove('big')); li.classList.toggle('big', !was); return; }
      if (e.target === album) albumOpen(false);
    });
    goalEl.setAttribute('role', 'status'); goalEl.setAttribute('aria-live', 'polite');
    const pulse = () => { flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on'); };
    // phase: idle, dressed, go (the world runs: a word with the living, the way to the next place), stop, after, done
    const st = { ep: null, phase: 'idle', beat: '', t: 0, left: N, fi: 0, fr: null, ghost: null, ghost2: null, target: null, prints: [], from: null, late: false, miss: 0, cast: {}, hinted: false, asked: 0, k: 1, orbit: 0, flags: {}, pairs: [], slips: 0, file: [], snaps: [], hint: 0, helped: {} };
    const timers = [];
    // Everything the story times, on its own clock (st.clk, counted by tick, never started again as st.t is at each phase):
    // what the player reads, hears or does next. Twice a step on the wall's clock beside one on the story's left the street
    // with nothing on it where the page drew slower than real time: the after-lines (after-clock), then the name's card,
    // the call's line back and the name's fall, 5.1 s after frame 1 on the medium tier (main's run 48947836191). A timer of
    // the wall's (setTimeout, setInterval) is kept only for what animates an element and says why on its line, "wall:";
    // tools/story_clock.py fails any other
    const soon = (sec, fn) => (st.soonQ || (st.soonQ = [])).push({ at: (st.clk || 0) + sec, fn });
    const later = (ms, fn) => soon(ms / 1000, fn);
    // the roll as a collection: each frame taken lit, with its own picture in it; those still to take dark and empty
    const show = () => { const got = N - st.left; frames.querySelector('b').textContent = String(got).padStart(2, '0'); frames.querySelectorAll('.strip i').forEach((c, i) => { const p = st.prints[i], on = i < got; if (on && !c.classList.contains('got')) { c.classList.add('got', 'new'); setTimeout(() => c.classList.remove('new'), 1400) /* (wall: a print's glow on the strip, an animation of the element) */; } else if (!on) c.classList.remove('got', 'new'); c.style.backgroundImage = on && p && p.src ? `url("${p.src}")` : ''; }); };
    function title(small, big, secs, drop) {
      card.querySelector('small').textContent = small; card.querySelector('span').textContent = big;
      card.classList.toggle('drop', !!drop); // (drop: the story's name, once, low and small over the live street: resume)
      if (drop) card.style.setProperty('--drop-b', `${dropClear()}px`);
      card.classList.add('on'); st.cardUp = { at: st.clk || 0, secs, fade: ctx.reduced ? 0.001 : drop ? 1.3 : 1.2 }; cardFade();
      soon(secs, () => card.classList.remove('on'));
    }
    // it comes and goes on the clock that gives it and takes it, not in a style's transition, which is the wall's: on a page slower
    // than real time the name was taken off before it had come up, and nobody saw it (L103)
    function cardFade() {
      const C = st.cardUp, t = (st.clk || 0) - C.at, e = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
      if (t >= C.secs + C.fade) { st.cardUp = null; card.style.opacity = ''; return; }
      const o = (t < C.secs ? e(t / C.fade) : e(Math.min(1, C.secs / C.fade)) * (1 - e((t - C.secs) / C.fade))).toFixed(3); if (o !== C.o) card.style.opacity = C.o = o;
    }
    // where the drop stands: low, at the first height in the lower half where its words cover no head in view (the owner:
    // words never over a face; in the first stills the name lay across a passer-by's head, and its script on the dog's).
    // The words' box measured as laid out, the heads from the game (ctx.heads), each a circle with a margin; tried from
    // the lowest up, then the least covered
    function dropClear() {
      const H = ctx.stage.clientHeight || innerHeight, Wd = ctx.stage.clientWidth || innerWidth, box = card.querySelector('div');
      const bw = Math.min(Wd - 24, (box && box.offsetWidth) || 360) + 40, bh = ((box && box.offsetHeight) || 70) + 20;
      const d = st.dog, heads = ctx.heads ? ctx.heads(d && d.x != null ? [{ x: d.x, y: d.y, z: d.z, h: 0.62, r: 0.42 }] : []) : [];
      const low = Math.max(H * 0.12, 72), high = H * 0.48, x0 = Wd / 2 - bw / 2, x1 = Wd / 2 + bw / 2;
      const hits = b => { const top = H - b - bh, bot = H - b; let n = 0; for (const q of heads) { const cx = Math.max(x0, Math.min(x1, q.x)), cy = Math.max(top, Math.min(bot, q.y)); if (Math.hypot(q.x - cx, q.y - cy) < q.r + 6) n++; } return n; };
      let best = Math.max(H * 0.16, 96), bn = Infinity; card.style.setProperty('--drop-x', '0px');
      st.dropHeads = heads.length;
      for (let b = low; b <= high; b += 12) { const n = hits(b); if (n === 0) { st.dropHits = 0; return Math.round(b); } if (n < bn) { bn = n; best = b; } }
      // (a screen as low as a phone's on its side has no clear band across its middle: then to a side of it, where the street is clear)
      for (const sx of [-0.22, 0.22, -0.3, 0.3]) { const dx = Math.max(-(Wd - bw) / 2, Math.min((Wd - bw) / 2, Wd * sx)); for (let b = low; b <= high; b += 12) { const top = H - b - bh, bot = H - b, n = heads.filter(q => Math.hypot(q.x - Math.max(x0 + dx, Math.min(x1 + dx, q.x)), q.y - Math.max(top, Math.min(bot, q.y))) < q.r + 6).length; if (n < bn) { bn = n; best = b; card.style.setProperty('--drop-x', `${Math.round(dx)}px`); } if (n === 0) { st.dropHits = 0; return Math.round(b); } } }
      st.dropHits = bn === Infinity ? 0 : bn; // (for the checks: heads it could not keep clear of, tools/opening_play.js)
      return Math.round(best);
    }
    // the case kept in this browser: the frame it is at and the prints so far
    const KEY = () => `bh-story-${st.ep ? st.ep.id : ''}`;
    let keptAs = 'full';
    const keep = () => {
      if (st.phase === 'done') return; // (the case is closed: a note filed after the last card does not make it one going again, its photographs a second time in the store)
      const how = save(KEY(), { v: shape(st.ep), fi: st.fi, left: st.left, prints: st.prints, job: st.jobShot || null, flags: st.flags, pairs: st.pairs, file: st.file, failed: st.failed || 0, snaps: st.snaps, helped: st.helped, told: st.told || 0, misses: st.misses || 0 });
      // (said once, when it first happens: what is lost if the page is closed, and that the evening goes on)
      if (how !== 'full' && keptAs === 'full' && ctx.toast) ctx.toast(how === 'lean' ? tr('story.save.lean')
        : tr('story.save.none'));
      if (how !== keptAs) { keptAs = how; try { if (window.OETelemetry && OETelemetry.track) OETelemetry.track('story_save', { how, frame: st.fi + 1 }); } catch (e) { /* no telemetry */ } }
    };
    const kept = () => { try { const k = JSON.parse(localStorage.getItem(KEY()) || 'null'); return k && same(k, shape(st.ep)) && k.fi > 0 && k.fi < (st.ep.frames || []).length && Array.isArray(k.prints) ? k : null; } catch (e) { return null; } };
    const forget = () => { try { localStorage.removeItem(KEY()); } catch (e) { /* storage blocked */ } };
    // the goal: one line, under the Stop's minutes or the frame the case is at
    let goalText = '';
    // (read, then folded: the frame's words show as it begins, for their reading time, about a quarter second a word and
    // four seconds at least, longer while the player has not moved; then only the line under them, what to do, stays, and
    // a tap or a click on what is left opens them again. One thing to read at a time, as a game's objective is: story.css
    // "read, then folded")
    let foldT = null; // (the fold's own token: a fold asked for again puts the last one off)
    const foldArm = (text, again = 0) => {
      const tok = foldT = {};
      const at = [ctx.player.x, ctx.player.y], ms = Math.max(4000, 250 * OEI18n.weight(text) / 6); // (a quarter second for each six letters of English, a word with its space: counted by spaces, a Chinese or Japanese sentence was one word)
      soon(ms / 1000, () => {
        if (tok !== foldT || goalText !== text) return;
        const moved = Math.hypot(ctx.player.x - at[0], ctx.player.y - at[1]) > 1.5;
        if (!moved && again < 2) return foldArm(text, again + 1);
        goalEl.classList.add('folded');
      });
    };
    goalEl.addEventListener('click', () => { if (!goalEl.classList.contains('folded')) return; goalEl.classList.remove('folded'); foldArm(goalText, 2); });
    function goal(text) {
      if ((text || '') !== goalText) { goalEl.classList.remove('folded'); if (text) foldArm(text); }
      const fresh = !goalText && st.beat !== 'shoot'; // (not with the camera up: the middle of the frame is the picture's) // (a goal where there was none is announced: it arrives large in the middle of the frame, then goes up to its line)
      goalText = text || '';
      if (!goalText) { goalEl.classList.remove('on', 'new'); return; }
      if (fresh) sfx('goal');
      goalEl.querySelector('span').textContent = goalText;
      if (fresh) { goalEl.classList.remove('new'); void goalEl.offsetWidth; goalEl.classList.add('new'); }
      goalEl.classList.add('on');
      queueMicrotask(() => placeSlip()); // (the slip under the goal as it now stands, in the same tick: a still taken with time held after it caught the slip where the goal had been, budget3 at frame 7)
    }
    // (the goal's words as they stand on the screen, read once a frame for the marks kept out of them: a box of the words
    // themselves, not the block's padding)
    let gbAt = -1, gb = { right: 0, bottom: 0 };
    const footBox = e => { if (!e || getComputedStyle(e).opacity === '0' || getComputedStyle(e).visibility === 'hidden') return null; // (by its box: fixed, it has no offsetParent)
      const r = e.getBoundingClientRect(), s = ctx.stage.getBoundingClientRect(); return r.height > 0 ? { left: r.left - s.left, right: r.right - s.left, top: r.top - s.top } : null; }; // (a thing at the frame's foot, in the stage's own pixels: markTick keeps the mark above it)
    const goalBox = (now) => { const t = performance.now(); if (now || t - gbAt > 100) { gbAt = t; let r = 0, b = 0; for (const e of goalEl.children) { const q = e.getBoundingClientRect(); if (q.height > 0) { r = Math.max(r, q.right); b = Math.max(b, q.bottom); } } gb = { right: r, bottom: b }; } return gb; };
    // (what is said after a picture, its notices, all said and gone: the queue empty and nothing still up, hud.js toast)
    const afterSaid = () => { const T = document.getElementById('g-toasts'); return !T || (!T.dataset.next && !T.querySelector('.g-toast:not(.out)')); };
    // (the file's slip stands at the top right; where the goal's words reach under it, a phone's screen or a narrow one, it
    // stands under the goal's box instead, never drawn over the goal: issue 233)
    // (where CSS can anchor one box to another, the slip is tied to the goal's foot by the layout itself, story.css: no tick,
    // setter or observer can leave it where a goal used to end. Three times a still caught it stale under a goal that had
    // grown: a tick's order, a goal unfolding, a held still. Elsewhere the old measure stands)
    const ANCHOR = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('anchor-name: --g');
    const placeSlip = (coming) => { if (!coming && !slip.classList.contains('on')) return; /* (going, it fades where it stood) */ let top = '', under = false; if (goalEl.classList.contains('on')) { const g = goalEl.getBoundingClientRect(), right = goalEl.closest('.words-solid') ? g.right : goalBox().right; if (g.height > 0 && ctx.stage.getBoundingClientRect().left + slip.offsetLeft < right) { /* (where it stands, not where it is drawn: its way in and out moves the drawing) */ under = true; top = `${Math.round(Math.max(g.bottom, goalBox(true).bottom) + 8)}px`; } } slip.classList.toggle('under', under); if (ANCHOR) top = ''; if (slip.style.top !== top) slip.style.top = top; };
    // (and again whenever the goal's box changes size, between the story's ticks too: a goal that grew or unfolded after the
    // slip was placed, with time held for a still, reached over it, main's run 720 at frame 7 on a phone)
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => placeSlip()).observe(goalEl);
    const clockOf = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    // a place as the beacon and the mark want it: [x, y, the height of a head there, the floor]
    const spot = p => { const z = p[2] != null ? p[2] : ctx.floor(p[0], p[1]); return [p[0], p[1], z + 1.2, z]; };
    const near = (p, r) => Math.hypot(p[0] - ctx.player.x, p[1] - ctx.player.y) < r && (p[2] == null || Math.abs(p[2] - ctx.player.z) < 4);
    // where the goal is: the light in the world, and its mark in the frame (held at the edge on the side it lies)
    // What the mark is of is said by its shape, so that nobody walks towards a thing they are only to photograph (on the
    // roof the mark on the dome read "143 m" and pointed off the edge): `go` a ring and its metres (a place to walk to);
    // `meet` and `ghost` a speech mark, "Talk" (the living in paper, an afterimage in its blue); `stand` a camera, "Stand
    // here" (where the picture is taken from, and the light there is amber); `frame` the corners of a finder and no
    // metres (the thing the picture is of: turned to, never walked to)
    const MARKS = { meet: 'dyn.story.mark.talk', ghost: 'dyn.story.mark.talk', stand: 'dyn.story.mark.stand' }; // (keys of the words, web/i18n.js)
    function aimAt(at, turn, kind) { st.target = at; st.kind = kind || 'go'; mark.dataset.kind = st.kind; guideTo(at); light(null); if (!at) mark.classList.remove('on'); else { if (turn && ctx.look) ctx.look(at); markTick(0); } } // (turn: the view is brought round to it, so that a new goal is in front of you)
    // the light standing in the street, set only when it changes
    // (a standpoint's light has the size of the place: its edge on the ground at task.within_m, so that inside it can be seen)
    function light(at, kind) { const tall = !!at && (!!st.lost || st.hint >= 3), k = at ? `${at}|${kind}|${tall}` : ''; if (k === st.lightK) return; st.lightK = k; const T = st.fr && st.fr.task, r = at && kind === 'stand' && T && T.stand && Math.hypot(at[0] - T.stand[0], at[1] - T.stand[1]) < 0.5 ? T.within_m || 4 : 0; ctx.beacon(at, kind, r, tall); }
    // Who shows the way. A dog going ahead of you is the way, and anything else that says where to go is a second voice
    // saying it: a column of light over the street, a gold line on the paving, a ring at the edge of the frame with
    // its metres. Each draws the eye off him to a sign, and he becomes something walking beside the instructions. So
    // while he leads to the goal, he alone shows it. The signs come back only where he cannot do it: before he is met,
    // while he is off on his own errand, where the goal is a thing to frame and not a place, and when the player has
    // gone LOST_S seconds without getting any nearer (whatever the reason: the signs are the net under him). Two
    // things stay: someone to talk to is marked once they are near and in sight (TALK_M: across a wall, 116 m off, a
    // speech mark only said there was someone behind it), and when he is out of the frame an arrow at its edge says
    // where he is, not where the goal is
    const TALK_M = 12, LOST_S = 30, LEADS = { greet: 1, lead: 1, wait: 1, fetch: 1, go: 1, sit: 1 };
    const STEP_GROW = !/[?&]stepgrow=0/.test(location.search); // (a step of the picture grows its help: stepTick)
    const STOP_CLOCK = !/[?&]stopclock=0/.test(location.search), STOP_DIGITS_S = 60, STOP_THIN_S = 90; // (the Stop's time felt, then counted: below)
    const SEEK_GROW = !/[?&]seekgrow=0/.test(location.search); // (the search's growing help: ?seekgrow=0 as it was, for tools/seek_play.js's counterexample)
    function ledBy(to) {
      const d = st.dog;
      return !!(d && d.ready && d.to && LEADS[d.state] && st.kind !== 'frame' && Math.hypot(d.to[0] - to[0], d.to[1] - to[1]) < 6);
    }
    // the guide, once met (in the first Stop), stays the episode through: ahead of you to wherever the goal is while the
    // world runs (someone to meet, where it will stop, the car), at your side when there is nowhere to go; in a Stop
    // he is sent by seek and task instead (to the afterimage, to where the picture is taken from)
    function guideTo(at) { if (!st.dog || st.phase === 'stop') return; if (at) st.dog.lead([at[0], at[1]], st.beat === 'meet' ? 2.2 : 3); else st.dog.heel(); }
    function markTick(dt = 0) {
      if (!st.target) { st.guided = false; light(null); return; }
      const via = ctx.via ? ctx.via(st.target) : null, to = via || st.target; // (a place up a tower: the lift's door first)
      st.via = via;
      const W = ctx.stage.clientWidth, H = ctx.stage.clientHeight, m = 46;
      // (someone to talk to: the mark over their head, not on their chest, where a pale mark on a pale figure was lost)
      const person = !via && (st.kind === 'meet' || st.kind === 'ghost'), head = person ? [to[0], to[1], to[2] + 0.95] : to;
      let q = ctx.screen(head), pt = head; // (pt: the point of the world the mark is drawn at)
      const talk = person && q.front && q.dist <= TALK_M && (!ctx.seen || ctx.seen(head)); // (near and in sight: a speech mark; else a place to walk to)
      // getting nearer? (the leg is the beat and the kind of goal: a car that moves is the same leg)
      // (the way there, where it is a place to walk to: route.js ways.walk, as the gold line draws it and the dog follows it.
      // Its metres are what "nearer" means: a way that first turns from the goal round a block is followed, not strayed from)
      const wy = st.kind !== 'frame' && !st.cam && ctx.way ? ctx.way(st.target, !!via) : null;
      const leg = `${st.fi}|${st.phase}|${st.beat}|${st.kind}`, px = ctx.player.x, py = ctx.player.y, left = wy ? wy.left : Math.hypot(to[0] - px, to[1] - py);
      if (leg !== st.leg) { st.leg = leg; st.best = left; st.idle = 0; st.lost = false; }
      if (left < st.best - 2) { st.best = left; st.idle = 0; } else st.idle += dt;
      const led = !st.lost && ledBy(st.target);
      if (led && st.idle > LOST_S) st.lost = true;
      // (lost in the first Stop's search, the light come up where she stands: the view brought round to it once, gently, as
      // a goal newly given is (aimAt's turn). A light that stood behind the player said nothing to them: the one player who
      // reached the seek spent 104 s there and left for the title, docs/PLAYERS.md "Frame 1 up close")
      if (SEEK_GROW && st.lost && st.beat === 'seek' && !st.seekTurned && ctx.look) { st.seekTurned = true; ctx.look(to); }
      st.guided = led && !st.lost;
      light((st.guided && !(st.hint >= 3) && st.kind !== 'stand') || st.kind === 'frame' ? null : to, via ? 'go' : st.kind); // (the third hint is the light, his lead or not; and a place to stand in, which the goal calls a light: he sits by it, and it was not lit)
      let k = via || (person && !talk) ? 'go' : st.kind;
      // Where the signs show the way (he is not leading), the mark is of the way, not of the goal as the crow flies: on
      // the paving by the Shibuchika stair the arrow pointed up and right at the lift "127 m" off, over the station's
      // works, while the way went round to the left, and whoever followed it walked into a dead end. So it points where
      // the way turns next (the furthest point of it that can be walked to straight from here: ctx.way, the route the
      // gold line draws and the dog follows, route.js ways.walk), and its metres are the way's. Where the way runs
      // straight to the goal, it is the goal's own mark (docs/STORY.md "Who shows the way")
      st.wayAim = null;
      if (!st.guided && !talk && wy) {
        if (wy.aim) { st.wayAim = wy.aim; pt = [wy.aim[0], wy.aim[1], wy.aim[2] + 1.2]; q = ctx.screen(pt); k = 'go'; }
        q.dist = wy.left;
      }
      if (st.guided && !talk) {
        // he is the way: nothing marked while he is in the frame; out of it, an arrow at its edge to him. But only to him
        // where he can be seen from here and is in front of you on the way: on SHIBUYA SKY's floor the arrow said
        // "Hachi" at the foot of the frame and pointed at the floor (he was behind a player who had run past him), and
        // in the street it pointed at a wall he was behind. Out of sight a while, he is called and comes back to you
        // (companion.js call); behind you on the way, he is already running to be in front again. Either way, no arrow
        const d = st.dog, at = [d.x, d.y, d.z + 0.6], dq = ctx.screen(at), dx = dq.x * W, dy = dq.y * H;
        const inSight = !ctx.seen || ctx.seen(at);
        st.unseen = inSight ? 0 : (st.unseen || 0) + dt;
        if (st.unseen > 1.5 && dq.dist > 10) d.call(); // (not for a post between: further than he leads from, and a while)
        if ((dq.front && dx > m && dx < W - m && dy > m && dy < H - m) || dq.dist < 6 || !inSight || d.behind) { mark.classList.remove('on'); return; } // (at your heels, out of the frame below you, he is not lost: no arrow pointing at your feet)
        q = dq; k = 'guide';
      }
      let x = q.x * W, y = q.y * H;
      if (!q.front) { x = W - x; y = H - m; } // (behind: its mark at the foot of the frame, on its side)
      if (!q.front && k === 'guide') { x = x < W / 2 ? m : W - m; y = H / 2; } // (the dog behind the lens: on the side to turn to, not at the foot, where it read as down)
      // with the camera up the frame lines are the guide: no ring over the thing itself. But while it is outside them
      // an arrow on the frame's edge says which way to turn the lens, and what for (a player on the roof stood at the
      // light looking down for minutes with nothing to say where the thing was)
      const up = st.cam && st.beat === 'shoot', r = up ? finderRect() : null, R = up && st.fr.task.relic;
      if (up && !q.front) { x = x < W / 2 ? 0 : W; y = H / 2; } // (behind: on the frame's left or right edge, the way to turn; at its foot the arrow said look down, and down was the floor)
      const off = up ? !q.front || x < r[0] * W || x > r[2] * W || y < r[1] * H || y > r[3] * H : !q.front || x < m || x > W - m || y < m || y > H - m;
      if (up) { x = Math.max(r[0] * W + 22, Math.min(r[2] * W - 22, x)); y = Math.max(r[1] * H + 22, Math.min(r[3] * H - 40, y)); }
      else { x = Math.max(m, Math.min(W - m, x)); y = Math.max(m + 70, Math.min(H - m, y)); }
      if (!up && goalEl.classList.contains('on')) { const g = goalBox(); if (x < g.right + 40 && y < g.bottom + 34) y = g.bottom + 34; } // (never drawn into the words: under the goal's box, story.css)
      // (nor into what stands at the frame's foot: the frames taken and the keys. Behind you, the mark is set at the foot
      // of the frame on its side, and its metres ("47 m · behind you") were written over the roll's counter, unread)
      // (its words' own run is what is kept off them, not the point: at a side of the frame the words are set inward, and
      // on a phone, with the tally right of the stick, "74 m · behind you" ran from the left edge across the tally while
      // its point stood clear of it; the review of issue 318)
      if (!up && SEEK_GROW) { const ww = (mark.querySelector('b') || mark).offsetWidth || 120, wl = x < 120 ? x : x > W - 120 ? x - ww : x - ww / 2; for (const e of [frames, keys]) {
        const b = footBox(e);
        if (b && wl + ww > b.left - 12 && wl < b.right + 12 && y > b.top - 64) y = b.top - 64; // (its words are set under the point it marks, story.css: 16 to 41 px)
      } }
      mark.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      mark.classList.toggle('r', x > W - 120); mark.classList.toggle('l', x < 120); // (at a side of the frame its words are set inward, not cut by the edge)
      const lens = !!up && k === 'frame', side = off ? (q.front ? '' : ` · ${tr('story.mark.behind')}`) : ''; // (the lift's door is a place to walk to, whatever waits at the top)
      if (mark.dataset.kind !== k) mark.dataset.kind = k;
      mark.querySelector('b').textContent = lens ? `${(R && R.name) || tr('story.mark.frame')}${side}` : k === 'frame' ? `${tr('story.mark.frame')}${side}` : k === 'guide' ? `${(st.ep.guide || {}).name || tr('story.dog')}${side}` : `${MARKS[k] ? `${tr(MARKS[k])} · ` : ''}${tr('story.mark.m', { m: Math.max(1, Math.round(q.dist)) })}${side}`;
      // (the thing to photograph: marked while the camera is down; with it up, only the arrow and its name while it is
      // outside the lines; inside them the finder's bright lines are the guide)
      // Drawn where it is, in the frame, a mark is a thing in the picture, and keeps its perspective (marks.js): never over
      // the player's body (walking to a goal straight ahead, its ring stood on the back of her head) nor anyone nearer the
      // eye. Someone to talk to is hidden by them, as by a wall or a deck. The way's own sign (a place to go, a thing to
      // frame) is what a lost player is given (LOST_S), so it is not taken away by a figure in front of it: it is held
      // just over the figure, on the same line. Nor are the walls asked of it: it points where the way can be walked straight
      // from here (ctx.way), so what a ray meets before it is a post, a tree, an awning, never a wall (on the way from Center
      // Gai to Hachiko a ray at head height took it away from the guide's check); and a thing to frame is itself a building.
      // At the frame's edge, an arrow
      st.veil = '';
      if (!off && !up && ctx.see) {
        const way = k === 'go' || k === 'frame', v = ctx.see(pt[0], pt[1], pt[2], { pad: 18, solid: !way, key: 'goal', lift: way });
        st.veil = v.why; st.lifted = v.lifted || '';
        if (!v.why && v.lifted) { y = Math.max(m + 70, Math.min(y, v.y)); mark.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; }
      }
      mark.classList.toggle('on', !st.veil && (lens ? off : k === 'frame' || k === 'guide' || q.dist > 4)); mark.classList.toggle('off', off); mark.classList.toggle('lens', lens); // (lens is a boolean: toggle with undefined flips the class every frame, and the mark trembled)
      if (off) mark.style.setProperty('--a', `${Math.atan2(y - H / 2, x - W / 2).toFixed(3)}rad`); // (its arrow points the way to turn)
    }
    // (with a controller in the hand: its sticks)
    const KEYS = () => (ctx.padOn && ctx.padOn() ? `<span><kbd class="pad">${K('Left stick')}</kbd>${tr('story.keys.walk')}</span><span><kbd class="pad">${K('Right stick')}</kbd>${tr('story.keys.look')}</span>` : ctx.touch ? tr('story.keys.touch') : tr('story.keys.desk'));
    let keysAre = '';
    function keysHint(on) { if (on) { keysAre = KEYS(); keys.innerHTML = keysAre; } keys.classList.toggle('on', on); }
    // Standing still in the first Stop with someone to walk to (the seek), before the player has ever walked: at SEEK_ASK_S
    // the keys are drawn up again and said in words, once more at twice that, and nothing more (the dog has led, the lane
    // is open and the mark is on her: what was missing was that it is the player's turn, and how to take it)
    const SEEK_ASK_S = 8;
    function seekIdleTick(dt) {
      if (st.walked || st.mov || st.beat !== 'seek' || (st.seekAsked || 0) >= 2) return;
      const p = [ctx.player.x, ctx.player.y], was = st.seekAt || p; st.seekAt = p;
      if (Math.hypot(p[0] - was[0], p[1] - was[1]) > 0.02) { st.seekIdle = 0; return; } // (moving: it is being taken)
      st.seekIdle = (st.seekIdle || 0) + dt;
      if (st.seekIdle < SEEK_ASK_S * ((st.seekAsked || 0) + 1)) return;
      st.seekAsked = (st.seekAsked || 0) + 1;
      const pad = ctx.padOn && ctx.padOn(), who = st.ghost && (st.fr.afterimage || {}).name ? 'her' : 'them';
      ctx.toast(esc(tr(`dyn.story.seek.${pad ? 'pad' : ctx.touch ? 'touch' : 'key'}_${who}`, { key: K('W') })), 'now');
      keysHint(true); keys.classList.remove('ask'); void keys.offsetWidth; keys.classList.add('ask');
      ctx.stage.classList.add('story-walk-ask'); // (by touch: the stick itself, faint until it is used, comes up and beats: story.css)
    }
    const voiceOf = a => Object.assign(a.year ? { pitch: 170, past: 1 } : a.age >= 70 ? { pitch: 160, breath: 1 } : { pitch: 200 }, a.voice || {}); // (someone of another year is heard twice; the old have breath in it)
    const who = a => ({ name: a.name || '', role: a.year ? String(a.year) : [a.age ? `${a.age}` : '', a.role || ''].filter(Boolean).join(' · '), alive: !a.year, voice: voiceOf(a) }); // (the living: their age tonight; an afterimage: its year)

    // before the opening shot: the evening the episode is set in
    function dress(id) {
      const ep = eps.find(e => e.id === id) || eps[0];
      if (!ep) return null;
      st.ep = ep; st.phase = 'dressed'; st.t = 0;
      ctx.dress(ep.date || null, ep.light || 'blue', ep.weather || null);
      // the air (leaves coming down, pigeons going over) from the opening shot on, the first frame's own if it has one:
      // made at frame(), it came half a second before the first Stop, after the walk in and the phone call, and to the
      // player the leaves and the birds came with the Stop instead of being caught by it
      { const f = ep.frames[0] || {}, a = JSON.stringify(f.air || (f.weather === 'rain' ? { leaves: 40, birds: 0 } : {})); if (ctx.air && a !== st.air) { st.air = a; ctx.air(JSON.parse(a)); } }
      return ep;
    }
    // The order in the hand. As the player is given the street, the sheet they were sent out with comes up into the
    // frame: who, which kerb, what for, and why at this hour (a survey photograph is taken at blue hour, when the sky
    // and the lamps are equally bright; so the hour the whole story turns on is explained by the job, on a thing the
    // player holds, with the street still running behind it). Its words come up as ink does, a letter at a time, and
    // the old plan's corner is on it with its one pencilled word. E, Enter or a tap puts it away; left alone it goes
    // by itself. It was a black card with typing on it between the title and the opening shot: the street had already
    // been shown on the title, was taken away for the card, and was then come down to again from the air.
    // (ep.order: { head, to, lines, plan: { word, note } }; a case taken up again does not show it.)
    function order(done) {
      const ep = st.ep, O = ep && ep.order;
      if (!O || !(O.lines || []).length) return done();
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let n = 0;
      const ink = t => [...t].map(c => (c === ' ' ? ' ' : `<i style="animation-delay:${(n++ * (still ? 0 : 20)) + 500}ms">${esc(c)}</i>`)).join('');
      pre.innerHTML = `<div class="sheet"><small>${ink(O.head || '')}</small>${O.to ? `<b>${ink(O.to)}</b>` : ''}${O.lines.map(l => `<p>${ink(l)}</p>`).join('')}
${O.plan ? `<figure><svg viewBox="0 0 220 120" aria-hidden="true"><g fill="none" stroke="#2a1f16" stroke-width="1.1" opacity="0.75"><path d="M8 78 H120 Q138 78 138 96 V116"/><path d="M8 62 H128 Q154 62 154 88 V116" stroke-dasharray="3 3"/><path d="M150 8 V40 Q150 54 164 54 H212"/><path d="M40 78 v-20 M70 78 v-20 M100 78 v-20" opacity="0.5"/></g><circle cx="112" cy="92" r="17" fill="none" stroke="#1d2a4a" stroke-width="1.2" opacity="0.8"/><text x="112" y="99" text-anchor="middle" font-size="17" fill="#1d2a4a" style="font-family: var(--f-jp, serif)">${esc(O.plan.word || '')}</text><text x="12" y="20" font-size="8" letter-spacing="2" fill="#5a2a22" style="font-family: var(--f-mono, monospace)">${tr('story.order.kerb')}</text></svg><figcaption>${ink(O.plan.note || '')}</figcaption></figure>` : ''}
<em>${tr(ctx.touch && !(ctx.padOn && ctx.padOn()) ? 'story.order.away_touch' : 'story.order.away_key')}</em></div>`;
      st.phase = 'go'; st.beat = 'order'; goal('');
      pre.classList.add('on');
      let over = false; const total = 500 + n * (still ? 0 : 20);
      const end = () => {
        if (over) return;
        over = true; removeEventListener('keydown', key, true); pre.removeEventListener('pointerdown', end);
        pre.classList.remove('on'); st.beat = '';
        st.file.unshift({ at: '', text: [O.head, O.to].concat(O.lines).filter(Boolean).join(' '), kind: 'order' }); // (the file begins with what the player was sent out with)
        later(500, done);
      };
      const key = e => { if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); } };
      soon((total + 5000) / 1000, end); // (read while the ink runs and five seconds after; a tap or E puts it away sooner, and it is in the file: docs/UX.md F6)
      addEventListener('keydown', key, { capture: true, signal: ac.signal }); pre.addEventListener('pointerdown', end);
    }
    // tonight's own set dressing (an episode's `set`: things only tonight has, past.js models drawn always): put up as the
    // player is given the street, in the story or on the walk (game.js startWalk), once. (SKY GATE's lobby was the first;
    // it is a hero level now, cities/shibuya/hero_skylobby.py)
    function setDress(ep = st.ep) {
      for (const [i, r] of ((ep && ep.set) || []).entries()) if (ctx.relic && !st[`set${i}`]) st[`set${i}`] = ctx.relic(Object.assign({ set: true }, r));
    }
    // as the player is given the street
    // resume: { fi, begun } where a lost context's reload takes the case up again (game.js resume): at the frame it was at,
    // from that frame's beginning, and a first frame already under way without its call and its order again
    // A case taken up again (the title's Continue): its frame and that frame's first goal on the screen from the press,
    // while the page holds on the title's view for the frame's level and brings the camera down to the player. They stood
    // 4 to 5 s with nothing on the screen, frames 3 to 7 alike (docs/images/frames-idle-phone.jpg, December 2026); begin
    // takes the goal on from here as the frame begins. Nothing for a case begun, whose first frame opens on its own order
    function arrive() {
      const ep = st.ep || dress(), k = ep && kept(); if (!k) return false;
      const fr = ep.frames[k.fi] || {}, first = (fr.ride && fr.ride.line) || (fr.meet && fr.meet.goal) || fr.goal || '';
      ctx.stage.classList.add('story-on');
      goalEl.querySelector('small').textContent = `${S.title || ''} · ${tr('story.frame_of', { n: k.fi + 1, of: (ep.frames || []).length })}`;
      if (first) goal(first);
      return true;
    }
    function begin(resume = null) {
      const ep = st.ep || dress();
      if (ep && !kept()) forget(); // (a case of another shape, or one that cannot be read: gone before the evening starts again, the log's lines with it; log.js restore)
      if (!ep) return;
      ctx.stage.classList.add('story-on');
      setDress(ep);
      for (const c of ep.cast || []) if (!st.cast[c.id]) { st.cast[c.id] = Object.assign(ctx.figure(Object.assign({ alive: true }, c), c.at), { name: c.name, role: c.role, age: c.age, voice: c.voice }); if (c.face && st.cast[c.id].face) st.cast[c.id].face(c.face[0], c.face[1]); } // (face: where they look all evening, the old man at the crossing)
      const k = kept();
      if (k) { st.left = k.left; st.prints = k.prints; st.jobShot = k.job || null; st.flags = k.flags || {}; st.pairs = k.pairs || []; st.file = k.file || k.prints.map(p => ({ at: p.stamp, text: p.note || p.cap || '' })).filter(e => e.text); st.failed = k.failed || 0; st.snaps = Array.isArray(k.snaps) ? k.snaps : []; st.helped = k.helped || {}; st.told = k.told || 0; st.misses = k.misses || 0; }
      else { st.flags = {}; st.jobShot = null; st.pairs = []; st.file = []; st.snaps = []; }
      st.resumed = !!k;
      const R = resume && resume.begun ? resume : null;
      if (ep.walk_in_s != null && !k && !R) ctx.walkIn(ep.walk_in_s);
      show(); if (k) frames.classList.add('on');
      // a case begun at its first frame opens on a voice: who you are, why you are on this kerb at this hour, and the one
      // odd thing about the job (ep.prologue: {who, voice, lines}); a case taken up again goes straight to its frame
      const P = !k && !R && ep.prologue && !ep.prologue.after && !(ep.frames[0] || {}).job && ep.prologue; // (a first frame with a job says the call in it, hands-free: jobBegin)
      if (P && (P.lines || []).length) { st.phase = 'go'; st.beat = 'prologue'; ctx.say(Object.assign({ alive: true, auto: true, voice: Object.assign({ pitch: 150 }, P.voice || {}) }, P.who || {}), P.lines, () => frame(0)); }
      else if (!k && !R) order(() => frame(0)); // (a case begun: the order in the hand first, then the street, and a second later the Stop)
      else { if (R) frames.classList.add('on'); frame(k ? k.fi : 0); }
    }
    // The rain, once in the evening (docs/STORY.md, "Weather, light and sound"). It came on as the last frame began, at
    // once: the street wet and nine in ten umbrellas up in one frame, and the words "It has begun to rain" after it, on no
    // beat of the story. The owner found it abrupt. Now as a shower comes on at the crossing: the cloud lowers while the player
    // crosses to her (the frame's start, rain_on), and on her first word the first drops; the rain builds over half a
    // minute, the street darkens as it wets, and the crowd's umbrellas go up one by one behind her as she speaks
    // (people.js wantUmb), so that when the talk is done the crossing is umbrellas. pace: how fast it builds (0 at once,
    // as the menu's)
    function rain(pace) {
      if (st.rain) return;
      st.rain = true;
      if (pace) { ctx.weather('rain', false, pace); if (ctx.score) ctx.score({ rain: 0.8 }); }
      later(pace ? 4500 : 1500, () => { say(tr('story.say.rain')); sfx('rain'); }); // (said once the drops can be seen)
    }
    // a frame begins: the sky it has, a word with the living if there is one, and the way to where the world will stop
    function frame(i) {
      const fr = st.ep.frames[i];
      st.fi = i; st.fr = fr; st.phase = 'go'; st.t = 0; st.late = false; st.asked = 0; st.called = false; huntFresh(); // (the hints asked for in one frame are not carried into the next: the third's light stood beside the dog leading to the old man)
      // (rain_on: the cloud first, over half a minute as the player crosses to them, and the rain on the first word, rain())
      const waits = fr.weather === 'rain' && fr.rain_on === 'meet' && fr.meet && !st.rain;
      if (fr.weather) ctx.weather(waits ? 'overcast' : fr.weather, !waits && !!fr.wet, waits ? 0.45 : 0);
      // (the case as it stood on arriving at this frame: what going back into it from the last card restores. Not the
      // prints themselves, which the roll keeps in order, but how many; a frame taken up again after a slip keeps its first)
      if (!(st.again || st.resumed) || !st.snaps[i]) { st.snaps.length = i; st.snaps[i] = { n: st.prints.length, left: st.left, flags: Object.assign({}, st.flags), pairs: st.pairs.slice(), file: st.file.map(e => Object.assign({}, e)), failed: st.failed || 0 }; }
      st.resumed = false; keep();
      // the scene's air (leaves, birds), made again only where the scene's differs; and a car, where the frame sends one
      { const a = JSON.stringify(fr.air || (fr.weather === 'rain' || st.rain ? { leaves: 40, birds: 0 } : {})); if (a !== st.air && ctx.air) { st.air = a; ctx.air(JSON.parse(a)); } }
      // the score, set to the scene: the evening going into night as the frames go, the roof's air, the rain
      if (ctx.score) ctx.score(Object.assign({ slot: i < 3 ? 'evening' : 'night', hour: 17.3 + i * 0.55, rain: (fr.weather === 'rain' && !waits) || st.rain ? 0.8 : 0, mode: i === 3 ? 'heli' : 'foot', theme: i, held: !!(fr.flight && ctx.film && !st.again) }, fr.score || {})); // (theme: this frame's cue, music.js CUES, from its first bar; a frame reached by air keeps it for the landing, fly: the flight has a score of its own)
      if (fr.weather === 'rain' && !st.rain && !waits) rain(0);
      // the helicopter the next frame's flight goes by (its flight.board) stands parked on its pad through this frame (ctx.board)
      if (ctx.board) { const nx = st.ep.frames[i + 1]; ctx.board(null, nx && nx.flight && nx.flight.board ? 'parked' : null); }
      const go = () => {
        if (st.fr !== fr) return;
        // a frame reached by car: one is sent, the goal is the car until you are in it, and the frame goes on where it sets you down
        // (or where you walk to: nobody has to take it)
        const sent = fr.ride && ctx.ride && !st.rode ? ctx.ride(fr.ride) : false;
        if (sent === 'wait' && (st.rideAsk = (st.rideAsk || 0) + 1) < 240) { goal(fr.ride.line || tr('story.goal.car_coming')); later(500, go); return; } // (the cars still coming in: asked again, for up to two minutes)
        st.rideAsk = 0;
        if (sent && sent !== 'wait') { st.rode = true; st.beat = 'ride'; st.rideGo = go; goal(fr.ride.line || tr('story.goal.car_coming')); return; }
        st.rode = false;
        // a message on the phone (fr.call: { who, voice, lines }): heard once as the frame begins, before anything is
        // asked of the player; a frame taken up again after a slip does not ring twice
        if (fr.call && !st.called && !st.again && L(fr.call.lines).length) { st.called = true; st.beat = 'call'; goal(''); aimAt(null); return ctx.say(Object.assign({ alive: true, auto: true, voice: Object.assign({ pitch: 150 }, fr.call.voice || {}) }, fr.call.who || {}), L(fr.call.lines), go); }
        if (fr.meet) { st.beat = 'meet'; goal(fr.meet.goal || ''); const m = living(fr.meet); if (m) aimAt(spot([m.x, m.y, m.z]), true, 'meet'); if (st.office) { const o = st.office; st.office = null; soon(3.5, () => officeBack(o)); } }
        else approach();
      };
      // a frame reached by air: the flight to it first (ctx.film: the helicopter, the city under it, and the place it sets you down)
      // Boarded (flight.board): the helicopter is on its pad with its rotor turning over, the goal is to get in, and E beside
      // it puts you in at once; the flight lifts off from there with you (and the dog) in it. It was once a film that began
      // two seconds after the roof's picture, with no helicopter in it: you were on the street with no way down seen, and
      // what was said on the roof was cut off under it. A case taken up again at this frame, on the street, has the flight alone.
      // (the goal says the flight is coming until its film begins, began(): a case taken up at this frame waits on the
      // helicopter's model first, up to 6 s, and with the goal cleared the screen stood empty there, 5.3 s on a runner)
      const fly = () => { st.beat = 'flight'; goal(tr('story.goal.flight_coming')); aimAt(null); frames.classList.remove('on'); if (st.dog && st.dog.aboard) st.dog.aboard(true); ctx.film(fr.flight, () => { frames.classList.add('on'); if (st.dog && st.dog.aboard) st.dog.aboard(false); if (ctx.score) ctx.score({ held: false }); go(); }, () => { if (st.beat === 'flight') goal(''); }); };
      const B = fr.flight && ctx.film && !st.again && fr.flight.board, pad = B && ctx.board ? ctx.board(() => { if (st.fr === fr && st.beat === 'board') fly(); }) : null;
      // (why it is there, first: the office rings, in its own voice, the episode prologue's, with flight.board.call)
      const board = () => { if (st.fr !== fr) return; st.beat = 'board'; goal(B.goal || tr('story.goal.heli')); aimAt(spot(pad), false); if (ctx.look) ctx.look(pad, true, true); }; // (the view to the pad from where the camera has room behind you: game.js look, room)
      const C = pad && B.call, P = st.ep.prologue || {};
      if (C && L(C.lines).length) { st.beat = 'call'; goal(''); aimAt(null); if (ctx.look) ctx.look(pad, true, true); ctx.say(Object.assign({ alive: true, auto: true, voice: Object.assign({ pitch: 150 }, P.voice || {}, C.voice || {}) }, C.who || P.who || {}), L(C.lines), board); }
      else if (pad) board();
      else if (fr.flight && ctx.film && !st.again) fly();
      else go();
    }
    // The office, back on the line once the second frame's goal has been read: what the Stop cut off, and then the picture,
    // which has come in: the print is held up at the side as it is spoken of. Hands-free, over the walk (docs/UX.md F6): they send
    // the player home, and the player is already walking the other way
    function officeBack(o) {
      const w = officeOf(st.ep.prologue || {}), here = () => st.fi === 1 && st.phase === 'go' && st.beat === 'meet';
      const seen = () => { if (!here() || !o.got.length) return; showPrint(st.jobShot, 0); ctx.say(w, o.got, () => {}, { free: true }); };
      if (!here()) return;
      if (o.first.length) ctx.say(w, o.first, seen, { free: true }); else seen();
    }
    const living = m => (m.cast ? st.cast[m.cast] : ctx.person(m.npc));
    function approach() {
      const fr = st.fr, a = fr.afterimage;
      if (fr.job && !st.late) return jobBegin(); // (a Stop that ran out comes again where it stopped, without the job)
      st.beat = 'approach'; st.t = 0;
      goal(fr.goal || '');
      // (a frame whose place the player finds, fr.find: no ring stands there; the goal says what is known of it, the roll
      // has the print that shows it, and more is given only when it is asked for: hint())
      st.findT = 0; st.lit = !fr.find || st.late; huntFresh();
      aimAt(!st.lit || fr.lead_s != null || !(fr.stop_at || a) ? null : spot(fr.stop_at || a.at), true);
    }
    // what the living ask: each question until it is answered rightly (a wrong answer costs nothing but the look they give you)
    // A question with `frame` is answered with a print (the living are shown it; an afterimage, who cannot see a
    // photograph, is told what it has in it): the roll so far is laid out, and the one that settles it is picked.
    // What the player says decides what comes after (the case is the player's, not recited to them):
    // - a line may be { if: flag, not: flag, say }: said only to a player who has (or has not) done the thing (L);
    // - a question with `choice` has no right answer: each option { text, set: flag, say } is something the player
    //   commits to, kept in st.flags (and in the save) for later lines to answer;
    // - a question with `fail: { after, lines, title, line }` can be lost: after that many wrong answers in one talk
    //   the one asked sees through the player: a card, a line in the file against them, a minute of the Stop, and the
    //   question is asked again where it was (failed, retry; issue 93). Nothing is played twice for one answer;
    // - a question that wants a print the player spent on nothing (shoot: plain) is passed over; the frame's
    //   `lost<n>` flag is set, so those who would have answered to it say something else.
    const L = list => [].concat(list || []).filter(l => typeof l === 'string' || ((!l.if || st.flags[l.if]) && (!l.not || !st.flags[l.not]))).map(l => (typeof l === 'string' ? l : l.say));
    function ask(m, w, done, as) {
      let q = as || (m.ask || [])[st.asked];
      while (!as && q && ((q.if && !st.flags[q.if]) || (q.not && st.flags[q.not]) || (q.frame && st.prints[q.frame - 1] && st.prints[q.frame - 1].plain))) q = (m.ask || [])[++st.asked];
      if (!q || (q.frame && !st.prints[q.frame - 1])) { st.want = -1; return done(); } // (a print the roll does not have cannot be asked for)
      if (q.press) return cross(m, w, q, done);
      if (q.proof) return summation(m, w, q, done);
      if (q.choice) {
        const opts = q.options.map((o, i) => ({ k: i, text: o.text }));
        st.want = q.play || 0; st.canFail = false; // (tools/story_play.js takes this one, or with CHOOSE another: nothing here is wrong, so nothing can be lost; left as the question before had it, a choice read as one that could be)
        // (a question someone is waiting on, wait_s: silence is an answer too. Once its answers are up a line under them
        // runs down, held while the roll, the log or the menu is open, and when it has run out the player has said
        // nothing (`silent`, answered as an option is). Frame 3's question after the print held one player half an hour:
        // a choice with no right answer and no time, which sent them to the roll, with the question waiting under it)
        st.waitQ = q.wait_s && q.silent ? { left: q.wait_s, all: q.wait_s } : null; st.silenced = false;
        return ctx.ask(q.own ? Object.assign({}, w, { name: q.own, role: '', alive: true }) : w, [q.q], opts, c => { // (own: the question is the player's own, not in anyone's mouth)
          st.waitQ = null; timed(null);
          const quiet = !c && st.silenced && q.silent; st.silenced = false;
          const o = quiet ? q.silent : q.options[c ? c.k : 0] || q.options[0];
          if (o.set) st.flags[o.set] = true;
          if (o.file) filed(o.file.say || o.file, { key: o.file.key || o.set || '', strikes: o.file.strikes || '', kind: 'said' });
          st.want = -1; st.asked++; keep(); sfx('goal');
          const said = L(o.say);
          return said.length ? ctx.say(w, said, () => ask(m, w, done)) : ask(m, w, done);
        });
      }
      const gone = struck(q), opts = (q.frame ? st.prints.map((p, i) => ({ k: i + 1, text: printOpt(p, i) })) : wordsOf(q)).filter(o => !gone.p.has(o.k)).concat(q.told ? [lookOpt()] : []), right = q.frame || q.answer;
      st.want = opts.findIndex(o => o.k === right); // (which answer is the right one: tools/story_play.js picks it)
      st.canFail = !!(q.fail || q.told);
      ctx.ask(q.frame && !w.alive ? Object.assign({}, w, { name: tr('story.roll.title'), role: tr('story.roll.prints', { n: st.prints.length }), alive: true }) : w, [q.q], opts, c => { // (what an afterimage is told is yours to choose: the question is not in their mouth)
        if (q.told) { if (c && c.k === LOOK) return atHand(() => ask(m, w, done, as)); return judged(m, w, q, !!c && c.k === right, !!c && c.k === right ? q.right : wrongFor(q, c && c.k), done, { named: c ? c.k : null, okS: !!c && c.k === right }); } // (asked in words alone: lost_q)
        if (!!c && c.k === right && q.frame) sting('turn'); // (a print that settles it: the case turns)
        const ok = !!c && c.k === right, said = L((ok ? q.right : wrongFor(q, c && c.k)) || (ok ? [] : [tr('story.ask.look_again')]));
        sfx(ok ? 'right' : 'wrong'); st.want = -1;
        if (ok) st.asked++;
        else {
          wrongNoted(q, q.frame ? 'print' : 'said');
          if (c && (q.frame || q.fail)) gone.p.add(c.k); // (a print that was not it is off the roll for the next try; and a lie told once is not told again)
          if (q.fail && ++st.slips >= (q.fail.after || 1)) { const F = L(q.fail.lines), back = () => ask(m, w, done, as); return F.length ? ctx.say(w, F, () => failed(q.fail, w, back)) : failed(q.fail, w, back); }
        }
        const more = ok ? said : said.concat(helpFor(q));
        return more.length ? ctx.say(w, more, () => ask(m, w, done)) : ask(m, w, done);
      });
    }
    // What a wrong answer takes off the table for the next try (a statement that stands, a print that is not it), so that
    // each try is narrower than the last and a player who cannot work it out still gets to the end of the question by
    // elimination, and the line that says where to look, after the first slip (`help` on the question): the second
    // is the last the one asked allows. What is struck off stays off when the player is seen through and asked again.
    let struckBy = new WeakMap();
    const struck = q => { let g = struckBy.get(q); if (!g) struckBy.set(q, g = { s: new Set(), p: new Set() }); return g; };
    const helpFor = q => (q.help && st.slips === 1 ? L(q.help) : []);
    // A print as an answer (the roll laid out), and the answers that are not prints: one of the case's people (`who`:
    // the episode's `people`, each with what the player knows them as), or one of the question's own sentences
    const printOpt = (p, i) => `<span class="pr${p.plain ? ' spent' : ''}">${p.src ? `<img alt="" src="${p.src}">` : '<i></i>'}<b data-hot="${tr('story.roll.look_again')}">${i + 1}</b><span>${esc(p.cap || p.stamp || '')}</span></span>`;
    const wordsOf = q => (q.who ? (st.ep.people || []).filter(o => (!o.if || st.flags[o.if]) && (!o.not || !st.flags[o.not])).map(o => ({ k: o.id, text: `<span class="who"><b>${esc(o.name)}</b><small><i hidden> · </i>${esc(o.role || '')}</small></span>` })) : (q.answer != null ? mixed(q) : (q.options || []).map((_, i) => i)).map(i => ({ k: i, text: q.options[i] })));
    // (answers of which one is right are laid out in an order of their own each time the frame is taken up: the right
    // one was always the first of three, issue 117. Kept for the talk, so that a second try finds them where they were)
    let mixedBy = new WeakMap();
    const mixed = q => { let o = mixedBy.get(q); if (!o) { o = (q.options || []).map((_, i) => i); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } mixedBy.set(q, o); } return o; };
    const wrongFor = (q, k) => (q.wrong_by && k != null && q.wrong_by[k] != null ? q.wrong_by[k] : q.wrong); // (a wrong answer is answered for what was said: a hint at the print to look at again)
    // (the right name on a print that does not prove it: answered for what that print does say, and what it does not
    // (`wrong_print_by`, keyed by the print's number or the pair's "a-b"), so that the choice itself says why it was not
    // the one; a print with no line of its own has the question's `wrong_print`. Players at the summation guessed at
    // prints once the name was right, told only that it was not that one: #186 C)
    const printWrong = (q, k) => (q.wrong_print_by && k != null && q.wrong_print_by[k] != null ? q.wrong_print_by[k] : q.wrong_print);
    // (every wrong answer counted for the page's telemetry, web/telemetry.js: which frame and question, and whether the
    // words or the print were wrong; the summation's are never a card, so `failed` did not see them)
    const wrongNoted = (q, what) => { st.wrong = (st.wrong || 0) + 1; st.wrongAt = { q: st.asked | 0, what }; };
    // The summation (a question with `proof`): the challenge to the reader. Answered in words first and then with the
    // evidence: the one asked names it (`who`: one of the case's people, from all of them; else one of `options`), then
    // shows the print or the pair that proves it. Both are judged together, and a wrong one counts once toward `fail`;
    // what is said back says which was wrong. It was the other way round, the print first and then one of three
    // sentences, and the print gave the sentence away (the foreman's own frame, then "the foreman, her brother"), and the
    // question gave the print away ("show me where it changed hands"). `proof` lists the frames (numbers) and the pairs
    // ("a-b") that prove it; those spent, or a pair never set side by side, are not on the roll to be shown. Where none
    // is left, the question is asked another way (`lost_q`), in words alone: the lost<n> flags have said which is gone.
    //   { q, who: true | options, answer: id | index, show: the second line, proof: [5, "4-5"], lost_q, right, wrong, wrong_by: { id: lines }, wrong_print, fail }
    const pairOf = k => String(k).split('-').map(Number);
    const proofOn = q => (q.proof || []).filter(p => (typeof p === 'number' ? !!st.prints[p - 1] && !st.prints[p - 1].plain : st.pairs.includes(p)));
    // (hot: the prints a second wrong answer has pointed at, marked on the roll as it is laid out)
    const rollOpts = (hot = []) => st.prints.map((p, i) => ({ k: i + 1, text: printOpt(p, i).replace('class="pr', `class="pr${hot.includes(i + 1) ? ' hot' : ''}`) }))
      .concat(st.pairs.slice().sort().map(key => { const [a, b] = pairOf(key), th = i => { const p = st.prints[i - 1]; return p && p.src ? `<img alt="" src="${p.src}">` : '<i></i>'; }; return { k: key, text: `<span class="pr pair${hot.includes(key) ? ' hot' : ''}"><span class="pp">${th(a)}${th(b)}</span><b data-hot="${tr('story.roll.look_again')}">${a} + ${b}</b><span>${tr('story.roll.side')}</span></span>` }; }));
    // The record at hand (as a court's record is open on the desk while evidence is presented): one more answer under
    // every question of the summation opens the roll and the file over it, and closing them asks the question again
    const LOOK = '__look';
    const lookOpt = () => ({ k: LOOK, text: `<span class="look"><b>${tr('story.look.title')}</b><small>${tr('story.look.sub')}${ctx.touch ? '' : ` · ${esc(K('Tab'))}`}</small></span>` });
    function atHand(back) { st.reask = back; st.want = -1; albumOpen(true); }
    const nameOf = k => ((st.ep.people || []).find(o => o.id === k) || {}).name || '';
    // An answer judged. A question with `fail` can be lost: after that many wrong answers in one talk the one asked
    // sees through the player, and asks again once the card has been read (frames 3, 5 and 6: failed). A question with
    // `told` (the summation, frame 7) is never lost, and nobody plays the frame again for one answer: a wrong answer is
    // answered for what was said (wrong_by, wrong_print) and written in the file against the player, struck through; a
    // second says more (`wrong2`) and marks the print that answers it on the roll; a third, and she says it herself
    // (`told`), which the file and the last card keep. A right one is written down too, and when every question of the
    // talk is settled the file says so in one line (three answers that hold together, as a ship's log confirms fates)
    // (how.free: a wrong answer the evidence fairly led to, a statement marked `near`: answered and struck off, and not counted)
    function judged(m, w, q, ok, said, done, how = {}) {
      sfx(ok ? 'right' : 'wrong'); st.want = -1; st.proving = false;
      if (!ok) wrongNoted(q, how.okS ? 'print' : 'said'); // (for the page's telemetry: which question, and which half of the answer)
      const nm = q.who && how.named != null ? nameOf(how.named) : '';
      if (ok) { sting('turn'); st.asked++; st.qmiss = 0; if (q.file) { filed(nm ? tr('story.file.said_ok', { q: q.file, name: nm }) : tr('story.file.said_ok_it', { q: q.file }), { kind: 'said' }); settle(m, true); } }
      else if (q.fail && !how.free && ++st.slips >= (q.fail.after || 1)) { const F = L(q.fail.lines), back = () => ask(m, w, done); return F.length ? ctx.say(w, F, () => failed(q.fail, w, back)) : failed(q.fail, w, back); }
      else if (q.told) {
        const n = st.qmiss = (st.qmiss || 0) + 1; st.misses = (st.misses || 0) + 1;
        if (q.file) filed(tr(`dyn.story.file.said_no${nm ? '' : '_that'}${how.okS ? '_print' : ''}`, { q: q.file, name: nm }), { kind: 'said', wrong: true });
        if (n >= 3) { st.qmiss = 0; st.told = (st.told || 0) + 1; st.asked++; keep(); const T = L(q.told); filed(tr('story.file.told', { q: q.file, name: nameOf(q.answer) || '' }).trim(), { kind: 'said' }); settle(m, false); return ctx.say(w, T, () => ask(m, w, done)); }
        if (n === 2) { st.hot = proofOn(q); said = L(said).concat(L(q.wrong2)); } // (the second: more said, and the print marked)
        keep();
      }
      const S2 = ok ? L(said) : L(said).concat(helpFor(q)); // (how.free: a wrong answer the evidence fairly led to, answered and struck off, and not counted)
      return S2.length ? ctx.say(w, S2, () => ask(m, w, done)) : ask(m, w, done);
    }
    // (every question of the talk settled: one line in the file, and the case is heard to close)
    function settle(m, own) {
      st.settled = (st.settled || 0) + 1; st.own = (st.own || 0) + (own ? 1 : 0); st.hot = [];
      const all = (m.ask || []).filter(q => q.told).length;
      if (all && st.settled === all) later(600, () => { say(st.own === all ? tr('story.case.holds_all', { n: all }) : tr('story.case.holds_some', { own: st.own, n: all })); sfx('found'); filed(st.own === all ? tr('story.case.filed_all', { n: all }) : all - st.own === 1 ? tr('story.case.filed_one', { n: all }) : tr('story.case.filed_some', { n: all, gave: all - st.own }), { kind: 'pair' }); });
    }
    function summation(m, w, q, done) {
      const proofs = proofOn(q);
      if (!proofs.length) return ask(m, w, done, Object.assign({}, q, { proof: null, q: q.lost_q || q.q })); // (asked another way: in words alone)
      const words = wordsOf(q).concat(q.told ? [lookOpt()] : []);
      st.want = words.findIndex(o => o.k === q.answer); st.canFail = !!(q.fail || q.told); st.proving = false;
      ctx.ask(w, [q.q], words, c => {
        if (c && c.k === LOOK) return atHand(() => summation(m, w, q, done));
        const named = c ? c.k : null;
        const prove = () => {
          const opts = rollOpts(st.hot || []).concat(q.told ? [lookOpt()] : []);
          st.want = opts.findIndex(o => proofs.includes(o.k)); st.proving = true;
          ctx.ask(w, [q.show || tr('story.ask.show')], opts, c2 => {
            if (c2 && c2.k === LOOK) return atHand(prove); // (the name kept: the roll looked at before the print is shown)
            const okS = named === q.answer, okP = !!c2 && proofs.includes(c2.k), ok = okS && okP;
            judged(m, w, q, ok, ok ? q.right : okS ? (printWrong(q, c2 && c2.k) || tr('story.ask.wrong_print')) : wrongFor(q, named), done, { named, okS });
          });
        };
        prove();
      });
    }
    // A cross-examination (a question with `press`): the one liar is caught the way a court catches one, by what he
    // said set against what the roll has. His own statements are laid out (`press`), the player picks the one the roll
    // will not let stand, then the print that breaks it (`frame`), and both are judged together. Neither the question
    // nor the picker says which statement is the lie or which print breaks it: the question once said both ("He says he
    // was in the cut all afternoon, minding the pumps. Tell him what the roof saw"). A true statement pressed is answered
    // with its own `no`; the lie with the wrong print, with `wrong_print`; a wrong pair counts once toward `fail`. An
    // afterimage cannot see a photograph: what the print shows is told him, from the roll.
    // A statement the roll fairly seems to break and does not (`near`: nailed boots on the stair against *nobody from my
    // gang went up on any roof*) is answered and struck off and costs nothing: a player who reasoned to it is not told
    // they guessed (what a detective game's interrogations were faulted for: a mistake that is not shown to be one).
    //   { q, press: [{ say, no, near }], lie: index, show: the second line, frame: n, wrong_print, right, help, fail }
    function cross(m, w, q, done) {
      const gone = struck(q), said = q.press.map((o, i) => ({ k: i, text: `<span class="said">“${esc(o.say)}”</span>` })).filter(o => !gone.s.has(o.k));
      st.want = said.findIndex(o => o.k === q.lie); st.canFail = !!q.fail; st.proving = false;
      ctx.ask(Object.assign({}, w, { name: q.own || tr('story.you'), role: '', alive: true }), [q.q], said, c => { // (the question is the player's own, not in his mouth)
        const k = c ? c.k : -1, opts = st.prints.map((p, i) => ({ k: i + 1, text: printOpt(p, i) })).filter(o => !gone.p.has(o.k));
        st.want = opts.findIndex(o => o.k === q.frame); st.proving = true;
        ctx.ask(w.alive ? w : Object.assign({}, w, { name: tr('story.roll.title'), role: tr('story.roll.prints', { n: st.prints.length }), alive: true }), [q.show || tr('story.ask.against')], opts, c2 => {
          const okS = k === q.lie, okP = !!c2 && c2.k === q.frame, ok = okS && okP;
          if (!okS && k >= 0) gone.s.add(k); else if (okS && c2 && !okP) gone.p.add(c2.k); // (a statement that stands, or a print that is not it: off the table for the next try)
          judged(m, w, q, ok, ok ? q.right : !okS ? ((q.press[k] || {}).no || q.wrong || tr('story.ask.stands')) : printWrong(q, c2 && c2.k) || tr('story.ask.nothing'), done, { free: !okS && !!(q.press[k] || {}).near, okS });
        });
      });
    }
    // what is said, what is asked, and what is said once it is answered (`then`): of the living, or of an afterimage
    // (a line among them may be another's: { by: a cast id, say }, heard in that one's voice and under no name: the first
    // evening's *You came late* is the old woman's, a beat before the girl turns, and the last evening says so)
    const runs = list => { const out = []; for (const l of [].concat(list || [])) { if (typeof l !== 'string' && ((l.if && !st.flags[l.if]) || (l.not && st.flags[l.not]))) continue; const by = typeof l === 'string' ? '' : l.by || '', text = typeof l === 'string' ? l : l.say; if (out.length && out[out.length - 1].by === by) out[out.length - 1].lines.push(text); else out.push({ by, lines: [text] }); } return out; };
    const sayRuns = (R, w, done) => { if (!R.length) return done(); const [r, ...rest] = R, c = r.by && st.cast[r.by]; const who2 = c ? { name: (st.ep.cast || []).find(q => q.id === r.by)?.unseen || tr('story.voice'), role: tr('story.voice_role'), alive: true, voice: voiceOf(c) } : w; return ctx.say(who2, r.lines, () => sayRuns(rest, w, done)); };
    const hear = (m, w, done) => { st.slips = 0; st.qmiss = 0; st.hot = []; st.settled = 0; st.own = 0; const go = () => { st.asked = 0; ask(m, w, () => { const T = L(m.then); return T.length ? ctx.say(w, T, done) : done(); }); }, first = runs(m.lines); return first.length ? sayRuns(first, w, go) : go(); };
    function stop() {
      const ep = st.ep, fr = st.fr, a = fr.afterimage, first = st.fi === 0 && !st.late;
      const job = st.phase === 'go' && st.beat === 'job', lens = job && st.cam, HOLD = lens ? 1100 : 0; // (raised to her corner: the world stops in the finder)
      { const k = job && ctx.cut ? ctx.cut() : false; // (the office, cut off with the world)
        if (k) { st.cutCall = true; const R = st.callRest || []; st.callLeft = (k.i != null && R.length ? R.slice(k.i + 1) : []).filter(l => !(st.callPush || []).includes(l)); st.callRest = null; } } // (what it had still to say, but its ask for the picture, which the Stop has answered)
      st.phase = 'stop'; st.t = 0; st.beat = 'still'; st.lensHold = lens; st.jobDue = lens;
      if (lens) { sfx('shutter'); sting('release'); shutter.classList.remove('on', 'ready', 'nudge'); finder.classList.remove('ready'); }
      // (once the street has braked to nothing, the camera comes down: in the story's own time, in the stop's tick, so that a
      // slow frame does not take the lens down before the street has stopped in it)
      if (job && !lens) { camBtn.classList.remove('on', 'up'); finder.classList.remove('on'); st.cam = false; }
      if (job) { goal(''); aimAt(null); keysHint(false); } // (nothing written over the moment itself)
      veil.classList.add('on'); ctx.stage.classList.add('story-stop');
      ctx.hush(true); ctx.hold(true); sfx('stop'); if (ctx.held) ctx.held(true); if (ctx.score) ctx.score({ held: true }); // (the beat is time's: it stops with it)
      if (fr.light && ctx.light) ctx.light(fr.light); // (a Stop that goes back to an hour: the last one, to the blue hour she waited at)
      pulse();
      // (no word over the moment itself: the street held, its sound braked, and for 2.5 s nothing written on it)
      // the view turns through the held street: once round the first time, a quarter turn every time after, so that
      // what hangs in the air is seen to hang (it is the camera moving that shows a moment is held)
      later(HOLD, () => { st.orbit = first ? 0.5 : 0.32; later(first ? 4200 : 1500, () => { st.orbit = 0; }); }); // (the first time, the view turns round you through the held street)
      if (a && !st.ghost) { st.ghost = ctx.figure(a, a.at); st.ghost.face(ctx.player.x, ctx.player.y); }
      // (someone to go to, across the held street: under the flash, where nobody is seen to move, the held crowd stands
      // out of a lane from you to them a little wider than two walking abreast, so that they are seen at the end of it and
      // the dog leads down it. In the first Stop players looked for her for four minutes: she was thirty metres off across
      // the crossing behind a hundred people standing as still as she did)
      if (st.ghost && (a.lines || []).length && ctx.clear) ctx.clear([ctx.player.x, ctx.player.y], [st.ghost.x, st.ghost.y], 1.3);
      if (lens && ctx.clear) { const h = st.cast[fr.job.her]; if (h) { const p = ctx.player, dx = h.x - p.x, dy = h.y - p.y, l = Math.hypot(dx, dy) || 1; ctx.clear([p.x, p.y], [h.x + dx / l * 9, h.y + dy / l * 9], 1.5); if (ctx.clearRound) ctx.clearRound(h.x, h.y, 2.2); } } // (and from whoever stands in the office's picture: after the lane, which parts the crowd to its sides, one of them across her)
      if (fr.afterimage2 && !st.ghost2) { st.ghost2 = ctx.figure(fr.afterimage2, fr.afterimage2.at); st.ghost2.face(ctx.player.x, ctx.player.y); }
      // the world holds a breath, and then the one thing to do (nothing written over the turn round you: the story's name
      // falls once, as the first frame resolves, resume)
      // (a Stop in which something moves that should not, fr.stirs: { cast, line, after_s }: one of the living turns to look)
      if (fr.stirs && st.cast[fr.stirs.cast]) later((fr.stirs.after_s || 7) * 1000, () => { if (st.phase !== 'stop' || st.fr !== fr) return; const c = st.cast[fr.stirs.cast]; if (c.face) c.face(ctx.player.x, ctx.player.y); if (fr.stirs.line) ctx.toast(esc(fr.stirs.line)); sfx('ghost'); });
      // (the guide's model asked for now, while the view turns: he is seen first close to, and must be there at the cut)
      const gd0 = ep.guide, film = first && gd0 && gd0.meet !== false && ctx.guide && !st.dog && !ctx.reduced;
      if (film) st.dogNext = ctx.guide(gd0);
      // (the film only once he can be drawn, d.ready: his model loaded and compiled. Begun at a fixed time, it played with
      // no dog in it once in two on a phone, issue 237; not ready in 8 s more, the Stop goes on without the film, and he
      // comes in the seek as in any other Stop)
      let dogWait = 0;
      const meetOrSeek = () => {
        if (st.phase !== 'stop' || st.beat !== 'still') return;
        if (film && st.dogNext) {
          const d = st.dogNext;
          if (!d.ready && dogWait < 8000) { dogWait += 250; return later(250, meetOrSeek); }
          st.dogNext = null;
          if (d.ready) return meetGuide(gd0, d, seek);
          if (d.remove) d.remove();
        }
        seek();
      };
      later((first ? 4300 : 2500) + HOLD, meetOrSeek);
      const seek = () => {
        if (st.phase !== 'stop') return;
        show(); frames.classList.add('on');
        if (!a || !(a.lines || []).length) return task();
        st.beat = 'seek'; st.from = [ctx.player.x, ctx.player.y];
        // the guide (ep.guide, companion.js): the dog the bronze by the station is of walks in every Stop. He comes to you
        // (from beside his plinth where that is near, else from a few steps off), goes ahead of you to whoever is still
        // moving, waits when you fall behind, and sits by them
        const gd = st.ep.guide;
        if (gd && ctx.guide && !st.dog) {
          const d = ctx.guide(gd);
          // (from his plinth in the first Stop, where he is met; in a later one he is made only for a case continued there, and
          // stood at his plinth 11 m behind you while you began 4 m from frame 3's detective, out of the picture: by you, issue 157)
          if (d) {
            const pl = ctx.player, sx = pl.x + Math.sin(pl.h) * 1.1 - Math.cos(pl.h) * 0.6, sy = pl.y + Math.cos(pl.h) * 1.1 + Math.sin(pl.h) * 0.6; // (a pace ahead of you and to one side, as he sits after his film)
            const nearHome = st.fi === 0 && gd.from && near(gd.from, 70), byYou = !nearHome && st.fi > 0 ? (d.free(sx, sy, 1.5) || null) : null;
            const at = nearHome ? gd.from : byYou || [pl.x + 3, pl.y + 2.5];
            if (byYou && ctx.clearRound) ctx.clearRound(at[0], at[1], 1.0); // (on ground he may stand on, and nobody of the crowd there)
            d.place(at[0], at[1], Math.atan2(ctx.player.y - at[1], ctx.player.x - at[0])); st.dog = d; if (st.fi === 0 && gd.line) later(3200, () => ctx.toast(esc(gd.line))); } // (after the goal has been read, not over it)
        }
        if (st.dog && st.ghost) st.dog.lead([st.ghost.x, st.ghost.y], a.reach_m || 3.2);
        goal(a.seek || tr('story.goal.still_moving'));
        aimAt(spot([st.ghost.x, st.ghost.y, st.ghost.z]), true, 'ghost');
        if (st.ghost.glow) st.ghost.glow(true); // (the halation of an old exposure round them, from across the street: game.js storyFigure glow)
        // (the walking keys again, for whoever has not yet walked: they were shown with the call and put away when the world
        // stopped, and a player who had stood still through the call met the first thing they must walk to with no word of
        // how. Everything before it plays by itself (the opening, the call, the Stop falling, the dog's film): players who
        // left here had pressed nothing for minutes, #186 C. So the keys stay up until the player has walked, and standing
        // still asks again: seekIdle in tick)
        st.seekIdle = 0; st.seekAsked = 0;
        if (!st.walked) keysHint(true);
      };
    }
    // The guide's entrance, the first time the world stops (ep.guide, and `meet` on it: from_m, speed, hold_s, lines).
    // Asked for by the owner: the crowd stopped, then the view given to the dog coming slowly, the words with him, and
    // the camera with him all the way to your side, so that he is met as someone who was coming for you, not found as a
    // marker. The view cuts from you to him, low among the held legs a dozen metres off, on his feet and looking at you;
    // it backs away before him as he comes, swings round behind him as he nears you, and holds on the two of you as he
    // sits at your feet and looks up. Then it is eased round to behind you (game.js). His way to you is planned round the
    // people standing still (companion.js), never through them. Space, Enter, Esc or the button end it with him beside
    // you; a player who asked for less motion is not shown it (prefers-reduced-motion), and he comes as he always did.
    function meetGuide(gd, d, done) {
      st.dog = d;
      const M = Object.assign({ from_m: 11, speed: 1.2, hold_s: 3.6 }, gd.meet || {}), pl = ctx.player, P = [pl.x, pl.y, pl.z];
      const home = gd.from && near(gd.from, 70) ? gd.from : [pl.x + Math.sin(pl.h) * 12, pl.y + Math.cos(pl.h) * 12];
      let ux = home[0] - P[0], uy = home[1] - P[1]; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
      // where he is first seen: on the line from his plinth to you, on ground he may stand on, clear of the crowd
      let S = null;
      for (const m of [M.from_m, M.from_m - 2, M.from_m + 2, M.from_m - 4, M.from_m + 4, M.from_m - 6]) { if (m < 4 || m > ul) continue; S = d.free(P[0] + ux * m, P[1] + uy * m, 1.8); if (S) break; }
      if (!S) S = [P[0] + ux * Math.min(M.from_m, ul), P[1] + uy * Math.min(M.from_m, ul)];
      // where he sits: a pace in front of you and a little to one side, so that the two of you are seen together
      const sx = P[0] + ux * 1.05 - uy * 0.4, sy = P[1] + uy * 1.05 + ux * 0.4, side = d.free(sx, sy, 0.6) || [sx, sy];
      // (and nobody of the crowd there: at a kerb thick with the held crowd no place was free, and he sat down inside a woman
      // waiting there for the rest of the Stop. Moved aside at the cut into his film, where it is not seen; issue 65)
      if (ctx.clearRound) ctx.clearRound(side[0], side[1], 1.0);
      const f0 = [P[0] - S[0], P[1] - S[1]], fl = Math.hypot(f0[0], f0[1]) || 1; f0[0] /= fl; f0[1] /= fl;
      pl.h = Math.atan2(S[0] - P[0], S[1] - P[1]); // (you are turned to see him come)
      st.beat = 'guide';
      st.mov = { t: -1, S, side, P, M, f0, n0: [-f0[1], f0[0]], done, cam: null, look: null, fov: 30, sat: 0, said: 0, len: Math.hypot(side[0] - S[0], side[1] - S[1]) };
      movEl.querySelector('p').textContent = ''; movEl.querySelector('p').style.opacity = '0';
      ctx.stage.classList.add('letterbox'); movEl.classList.add('on');
    }
    function movEnd(skipped) {
      const F = st.mov, d = st.dog; if (!F) return;
      st.mov = null; ctx.stage.classList.remove('letterbox'); movEl.classList.remove('on');
      // (beside you by where he is, not by his state: sat is not beside you. He had got up from his place and gone aside, as
      // a sitting dog does when he is in your way (companion.js keepOff), or sat down at the end of a way round, and the
      // film ended with him sitting 6.7 m off, story1 on a runner)
      if (d) { if (skipped || d.state !== 'sit' || Math.hypot(d.x - F.side[0], d.y - F.side[1]) > 1.2) d.place(F.side[0], F.side[1], Math.atan2(F.P[1] - F.side[1], F.P[0] - F.side[0])); d.met(); }
      F.done();
    }
    // each frame of it: where the lens is and what it looks at, eased after where he is (in the map's frame: x, y, height)
    function movTick(dt) {
      const F = st.mov, d = st.dog; if (!F || !d) return;
      if (F.t < 0) { if (!d.ready && F.wait == null) F.wait = 0; if (!d.ready && (F.wait += dt) < 4) return; F.t = 0; d.place(F.S[0], F.S[1], Math.atan2(F.P[1] - F.S[1], F.P[0] - F.S[0]), true); } // (his model in: the film starts on him)
      F.t += dt;
      const t = F.t, M = F.M, P = F.P, head = [P[0], P[1], P[2] + 1.55], gd = st.ep.guide || {};
      const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
      if (t > 1.4 && !F.went) { F.went = true; d.go(F.side, head, M.speed); }
      if (F.went && d.state === 'sit' && !F.sat) F.sat = t;
      // the words, with him: as he is first seen, and as he looks up at you
      const words = L(M.lines || gd.line || []);
      if (t > 0.6 && F.said < 1 && words[0]) { F.said = 1; F.sayAt = t; movSay(words[0]); }
      if (F.sat && t > F.sat + 0.5 && F.said < 2 && words[1]) { F.said = 2; F.sayAt = t; movSay(words[1]); }
      // (the words drawn from the film's own clock, as the overture's are, not by a CSS animation: on a slow machine the
      // story's clock runs slower than the wall's, and the words had come and gone before he took a step)
      if (F.said) { const u = t - F.sayAt, op = sm(u / 0.9) * (F.said < 2 ? 1 - sm((u - 5.4) / 0.9) : 1), q = movEl.querySelector('p'); q.style.opacity = op.toFixed(3); q.style.transform = `translateY(${(6 * (1 - sm(u / 1.2))).toFixed(2)}px)`; }
      if (F.sat && t > F.sat + M.hold_s) return movEnd(false);
      if (t > 40) return movEnd(true); // (he never got there: beside you all the same)
      // (nor is it held for him where he has stopped getting nearer: three seconds without a quarter metre gained, and the
      // film ends with him beside you, as when it is skipped. No beat waits for the guide, issue 207)
      if (F.went && !F.sat) { const left = Math.hypot(F.side[0] - d.x, F.side[1] - d.y); if (F.best == null || left < F.best - 0.25) { F.best = left; F.bestAt = t; } else if (t - F.bestAt > 3) return movEnd(true); }
      // how far he has come (0 where he was first seen, 1 at your feet), and the lens's place from it: in front of him and
      // low (between him and you, looking back at him), then round to behind him and up, so that you are in the frame ahead
      const D = [d.x, d.y, d.z], prog = Math.max(0, Math.min(1, 1 - Math.hypot(F.side[0] - D[0], F.side[1] - D[1]) / (F.len || 1)));
      const a = 2.45 * sm((prog - 0.2) / 0.55), r = 4.3 + 0.9 * sm(prog), up = 0.55 + 0.95 * sm((prog - 0.3) / 0.6); // (a third of the frame, his paws in it, and the held street round him)
      const ox = F.f0[0] * Math.cos(a) + F.n0[0] * Math.sin(a), oy = F.f0[1] * Math.cos(a) + F.n0[1] * Math.sin(a);
      const k = sm((prog - 0.35) / 0.5), mid = [(D[0] + P[0]) / 2, (D[1] + P[1]) / 2, P[2] + 0.95];
      const pos = [D[0] + ox * r + F.n0[0] * 0.5 * (1 - k), D[1] + oy * r + F.n0[1] * 0.5 * (1 - k), D[2] + up];
      const look = [D[0] + (mid[0] - D[0]) * k, D[1] + (mid[1] - D[1]) * k, D[2] + 0.6 + (mid[2] - D[2] - 0.6) * k];
      const fov = 32 + 6 * sm(prog);
      if (!F.cam) { F.cam = pos.slice(); F.look = look.slice(); }
      const e = 1 - Math.exp(-dt * 2.6), e2 = 1 - Math.exp(-dt * 4);
      for (let i = 0; i < 3; i++) { F.cam[i] += (pos[i] - F.cam[i]) * e; F.look[i] += (look[i] - F.look[i]) * e2; }
      F.fov += (fov - F.fov) * e;
    }
    // A place to find is the player's to find (fr.find: where the world stops; task.find: where the picture is taken
    // from). Nothing more is shown until they ask: H (a pad's d-pad up, or the button) gives the next of three, each
    // saying more. The first is a word that narrows it; the second sends the dog, who goes to the place and sits there,
    // looking at what the picture is of (the guide is the one sign inside the story, so he is the hint too); the third
    // is the light on it, as every other frame has. A second line on a timer and a light after a minute and a half
    // decided for the player when they were stuck, and gave the place away to one who was about to find it. After
    // NUDGE_S of looking without one the button is offered, once, and pressed for nobody. The last card says which
    // places were found alone (`hints` on the frame or its task: the three lines; else the frame's own second line)
    const NUDGE_S = 30, NUDGE2_S = 75;
    function hunting() {
      const fr = st.fr; if (!fr || st.lit) return null;
      const dogName = (st.ep.guide || {}).name || tr('story.dog');
      if (st.phase === 'go' && st.beat === 'approach' && fr.find) { const a = fr.stop_at || (fr.afterimage && fr.afterimage.at); return a ? { at: a, lines: fr.hints || [fr.goal2, tr('story.hint.dog_takes', { dog: dogName }), tr('story.hint.ring')], go: true } : null; }
      const T = fr.task;
      if (st.phase === 'stop' && st.beat === 'shoot' && T && T.find && T.stand && !framed().placed) return { at: T.stand, look: subjectOf(T), lines: T.hints || [(T.goals || {}).find2, tr('story.hint.dog_sits', { dog: dogName }), tr('story.hint.light')] };
      if (st.phase === 'stop' && st.beat === 'shoot' && T && T.hint_at && T.hints && !st.ready && !st.meet) return { at: T.hint_at, look: null, lines: T.hints, only: true }; // (not once they walk: the place is found)
      return null;
    }
    // A step of the picture not taken grows its help, as the place to find does by its hints: the how-line under the goal
    // names the control for the hand in use; after STEP1_S on the one step it is said again and the control beats; after
    // STEP2_S the view is brought round to what is to be framed (or to the light to stand in), once, as the lost seek's
    // is. Frames 2 to the last had none of it: a player stood in the light with the camera down, told only that it was in
    // their hand (the players' data, December 2026: three of four never raised it). ?stepgrow=0: as it was
    const STEP1_S = 12, STEP2_S = 30;
    function stepTick(dt, T, f, hunt) {
      const on = f.placed && f.aimed, step = !STEP_GROW || hunt || st.meet || st.mov ? null : T.stand && !f.placed ? 'stand' : !st.cam ? 'raise' : !on ? 'turn' : f.formed ? 'shutter' : null;
      if (st.stepSteer && ((st.stepSteerT -= dt) <= 0 || step !== st.stepIs)) st.stepSteer = null;
      if (step !== st.stepIs) { st.stepIs = step; st.stepT = 0; st.stepN = 0; camBtn.classList.remove('nudge'); return; }
      if (!step) return;
      st.stepT += dt;
      // (said once: the how-line already on the screen, under the goal, is brought up again, not written a second time in a
      // toast; a desktop showed it twice, top left and mid-screen. Only where the goal is not shown, as with the finder up
      // on a phone, is it said in a toast, and that toast stands in the finder's lower band)
      const again = () => { if (!st.how) return; st.stepSaid = st.how; const em = goalEl.querySelector('em'), r = goalEl.classList.contains('on') && em && em.textContent ? em.getBoundingClientRect() : null, shown = !!r && r.width > 4 && r.height > 4 && getComputedStyle(goalEl).visibility !== 'hidden' && +getComputedStyle(goalEl).opacity > 0.2;
        // (and a toast says the step and its control only, a line or two: the whole how-line was five lines on a phone, and
        // stood over the finder's middle however it was placed)
        if (shown) { goalEl.classList.remove('again'); void goalEl.offsetWidth; goalEl.classList.add('again'); st.stepWhere = 'goal'; } else { const only = ctx.touch && !(ctx.padOn && ctx.padOn()), step = st.stepIs, short = step === 'raise' ? tr(only ? 'story.how.raise_touch' : 'story.how.raise_key', { key: K('R') }) : step === 'turn' ? tr('story.how.turn_in', { ctl: ctl('turn') }) : step === 'shutter' ? (only ? tr('story.how.shutter_touch') : tr('story.how.shutter_key', { key: K('F') })) : step === 'stand' ? tr('story.how.stand_light', { ctl: ctl('walk') }) : st.how; st.stepSaid = short; ctx.toast(esc(short)); st.stepWhere = 'toast'; } };
      const beat = () => { camBtn.classList.remove('nudge'); void camBtn.offsetWidth; camBtn.classList.add('nudge'); };
      if (st.stepN < 1 && st.stepT > STEP1_S) { st.stepN = 1; again(); if (step === 'raise' || step === 'shutter') beat(); }
      else if (st.stepN < 2 && st.stepT > STEP2_S) {
        st.stepN = 2;
        const to = step === 'turn' ? subjectOf(T) : step === 'stand' ? T.stand : null;
        if (to && st.cam) { st.stepSteer = to.length > 2 ? to : [to[0], to[1], ctx.floor(to[0], to[1]) + 1.2]; st.stepSteerT = 1.6; } // (raised: the first person's view clears a look each frame, game.js; the story's steer eases the lens on, a moment)
        else if (to && ctx.look) ctx.look(to);
        again(); if (step === 'raise' || step === 'shutter') beat();
      }
    }
    // A walk to the mark grows its help as a step of the picture does (stepTick): standing STEP1_S without coming nearer,
    // the how-line under the goal is brought up and a line says the walk's control for the hand in use; STEP2_S, the view
    // is turned to the mark, once. Frames 3 to 7 entered from Continue stood 25 s with the goal folded to a word and
    // nothing more (docs/images/frames-idle-phone.jpg, December 2026). A place to find has its hints (hunting), the
    // Stop's search its own (seek); ?stepgrow=0: as it was
    function walkTick(dt) {
      const at = st.target, on = STEP_GROW && at && !st.mov && (st.beat === 'meet' || (st.beat === 'approach' && !hunting()));
      if (!on) { st.walkKey = null; return; }
      const key = `${st.fi}|${st.beat}`, d = Math.hypot(at[0] - ctx.player.x, at[1] - ctx.player.y);
      if (key !== st.walkKey) { st.walkKey = key; st.walkBest = d; st.walkT = 0; st.walkN = 0; return; }
      if (d < st.walkBest - 1) { st.walkBest = d; st.walkT = 0; st.walkN = 0; return; } // (walking to it: the help waits again)
      st.walkT += dt;
      if (st.walkN < 1 && st.walkT > STEP1_S) {
        st.walkN = 1;
        const pad = ctx.padOn && ctx.padOn(), line = pad ? tr('story.how.walks_pad') : ctx.touch ? tr('story.how.walks_touch') : tr('story.how.walks_key', { key: K('W') });
        if (goalEl.classList.contains('on')) { goalEl.classList.remove('again'); void goalEl.offsetWidth; goalEl.classList.add('again'); }
        st.walkSaid = line; ctx.toast(esc(line));
      } else if (st.walkN < 2 && st.walkT > STEP2_S) { st.walkN = 2; if (ctx.look) ctx.look(at); }
    }
    function huntFresh() { st.hint = 0; st.hintText = ''; st.nudged = false; hintBtn.classList.remove('glow', 'nudge'); st.hk = null; st.hintLight = null; }
    // The offer is made twice, and the button keeps its glow until a hint is asked for: the first time it was a line for
    // 2.6 s and three pulses, and a player on the frame 4 glass did not see either and thought there was no way on.
    function nudge() {
      if (st.hint || st.mov) return;
      const n = st.nudged || 0, due = n === 0 ? st.findT > NUDGE_S : n === 1 && st.findT > NUDGE2_S;
      if (!due) return;
      st.nudged = n + 1; say(ctx.touch && !(ctx.padOn && ctx.padOn()) ? tr('story.hint.stuck_touch') : tr('story.hint.stuck_key', { key: K('H') }));
      hintBtn.classList.add('glow'); hintBtn.classList.remove('nudge'); void hintBtn.offsetWidth; hintBtn.classList.add('nudge');
    }
    function hint() {
      const H = hunting(); if (!H || st.hint >= 3) return;
      hintBtn.classList.remove('glow', 'nudge');
      const n = ++st.hint, text = H.lines[n - 1] || '';
      st.helped[st.fi] = Math.max(st.helped[st.fi] || 0, n); keep();
      sfx('goal'); say(tr('story.hint.n', { n }));
      if (n === 1 && text) { st.hintText = text; goal(text); }
      if (n === 2) { // (the dog: to the place, and he sits there; one who has not met him yet is met now)
        const gd = st.ep.guide;
        if (!st.dog && gd && ctx.guide) { const d = ctx.guide(gd); if (d) { d.place(ctx.player.x + 1.2, ctx.player.y + 1.2, 0); if (ctx.clearRound) ctx.clearRound(ctx.player.x + 1.2, ctx.player.y + 1.2, 1.0); d.met(); st.dog = d; } } // (and nobody of the crowd where he is put, issue 65)
        if (H.go) aimAt(spot(H.at), false); // (where the world stops: he leads there, and nothing else shows the way)
        else if (st.dog) st.dog.go([H.at[0], H.at[1]], H.look || null, 3.4);
        if (text) { st.hintText = text; goal(text); }
      }
      if (n === 3) { st.lit = true; if (H.go || H.only) aimAt(spot(H.at), false, H.only ? 'stand' : 'go'); if (H.only) st.hintLight = spot(H.at); if (text) say(text); }
    }
    function movSay(text) { movEl.querySelector('p').textContent = text; if (ctx.log && ctx.log.aside) ctx.log.aside(esc(text)); } // (and in the log of the evening, as what was seen)
    // the photograph: of what, from where
    function task() {
      if (!st.fr.task) { resume(); return; }
      st.beat = 'shoot'; goalText = '';
      st.findT = 0; st.lit = !(st.fr.task.find || st.fr.task.hint_at); st.placedOnce = false; st.wasPlaced = false; st.outAt = null; st.spendT = 0; st.ready = false; st.meet = null; st.meetHold = 0; huntFresh(); // (ready: not the last frame's, which was taken: the first H of the last frame went to nothing) // (find, or a picture found with no standpoint: no light stands for it, until the player asks for one)
      if (st.fr.task.both && ctx.clearRound) for (const g of [st.ghost, st.ghost2]) if (g) ctx.clearRound(g.x, g.y, 3.5); // (each alone on their kerb)
      if (st.fr.task.both && st.fr.task.hint_at && ctx.clear) for (const g of [st.ghost, st.ghost2]) if (g) ctx.clear(st.fr.task.hint_at, [g.x, g.y]); // (the held crowd out of the two ways from the corner the hints lead to: two figures among umbrellas forty metres off were not to be found in the print)
      { const T = st.fr.task, from = T.stand || [ctx.player.x, ctx.player.y]; if (ctx.clear) for (const c of T.clear || []) ctx.clear(from, c); if (T.clear_round && ctx.clearRound && T.relic) ctx.clearRound(T.relic.at[0], T.relic.at[1], T.clear_round); } // (task.clear: the way on past the thing kept clear too, to points beyond it; task.clear_round: a ring round it. Frame 2's stool had a held walker a metre off and the crowd standing on it from behind)
      if (st.fr.task.relic && ctx.relic && !st.relic) st.relic = ctx.relic(Object.assign({ from: st.fr.task.stand, trace: !!st.fr.task.line }, st.fr.task.relic)); // (what the camera sees here that tonight does not have; from: where it is seen from)
      { const R = st.fr.task.relic; finder.dataset.year = (R ? R.year || 1964 : st.fr.afterimage && st.fr.afterimage.year) || ''; } // (the year the finder shows is the year of what it sees: a thing of 1964 even where the one who asks for it is of 2024) // (the year the finder shows: the camera sees the evening it was loaded for)
      st.cam = false; camLabel(); camBtn.classList.remove('up', 'on'); st.camAfter = performance.now() + 700; // (the button comes up in the tick, when the camera may: camCan)
      // (the guide goes to sit where the picture is taken from, or beside what it is of, looking at it)
      if (st.dog) { const T = st.fr.task, R = T.relic, px = ctx.player.x, py = ctx.player.y; let to = T.stand && !T.find ? [T.stand[0] + 1.2, T.stand[1] + 0.8] : null; if (!to && R && Math.hypot(R.at[0] - px, R.at[1] - py) < 30) { const l = Math.hypot(px - R.at[0], py - R.at[1]) || 1, ux = (px - R.at[0]) / l, uy = (py - R.at[1]) / l, q = [R.at[0] + ux * 1.2 - uy * 2.2, R.at[1] + uy * 1.2 + ux * 2.2]; to = (st.dog.free && st.dog.free(q[0], q[1], 1.5)) || q; } /* (beside it, off the line from the lens: on that line, 2.2 m before the lamp, his head filled the foot of the third print) */ if (to) st.dog.go(to, R ? [R.at[0], R.at[1], (R.at[2] != null ? R.at[2] : ctx.floor(R.at[0], R.at[1])) + 0.8] : T.subject || null); } // (in the hand: the player raises it)
    }
    // the finder's rectangle in the picture, as fractions from its top left
    const finderRect = () => { const f = finder.getBoundingClientRect(), s = ctx.stage.getBoundingClientRect(); return [(f.left - s.left) / s.width, (f.top - s.top) / s.height, (f.right - s.left) / s.width, (f.bottom - s.top) / s.height]; };
    // the print's rectangle in the picture (game.js printRect: the middle of it, three by two), and the finder's lines kept
    // inside it (story.css, --print-x and --print-y): what stands in the lines is what the print has. On a phone held upright
    // the lines were drawn for the screen, twice as tall as the print, and frame 2's shoeshine pitch, framed in their lower
    // half, was ready to be taken and was not in the print
    const printRect = () => (ctx.printRect ? ctx.printRect() : [0, 0, 1, 1]);
    let printAt = '';
    function fitFinder() {
      const P = printRect(), x = `${(P[0] * 100).toFixed(2)}%`, y = `${(P[1] * 100).toFixed(2)}%`;
      { const h = goalEl.querySelector('small'); if (h) h.setAttribute('data-subject', ((st.phase === 'go' && st.beat === 'job' ? st.fr.job : st.fr && st.fr.task && st.fr.task.relic) || {}).name || ''); } // (what to frame, said in the goal's one line while shooting on a short screen, story.css)
      if (x + y === printAt) return;
      printAt = x + y; finder.style.setProperty('--print-x', x); finder.style.setProperty('--print-y', y); ctx.stage.style.setProperty('--print-x', x); ctx.stage.style.setProperty('--print-y', y);
    }
    // what the shot is of, as the mark points at it and the frame is judged on it: the relic itself when there is one
    // (a task's own subject point was left standing beside a relic, 21 m off and 14 m up, and the mark sent the player there)
    const subjectOf = T => { const R = T.relic; if (!R) return T.subject || null; const z = R.at[2] != null ? R.at[2] : ctx.floor(R.at[0], R.at[1]); return [R.at[0], R.at[1], z + (R.eye ?? 0.6)]; };
    // where the frame stands: in place, on its subject, and the thing of the other year formed in the lines (formed). Its
    // point inside the bright lines, and nine tenths of it in the print (game.js relic frame: the box round its model, where it
    // stands). Judged by the point alone, at the top of frame 2's box and stool, the release was ready with the box and the
    // stool under the print's edge. One too big for the print (the dome in its tower, the river under the street) is judged
    // by its point. And the release is ready once it has come up in the lines (past.js, 0.8 s), never before: in the place,
    // the camera raised, the lens turned onto it, it forms, and then it is taken
    // How nearly the old day and tonight lie on each other from here (task.line; docs/STORY.md, "The finder answers by
    // degrees"). The thing is seen from here in one direction and at one size, and was seen from where that person stood in
    // another; e is how far apart the two are, 1 at the edge of what counts as one: LINE_DEG of turn, or LINE_SIZE of size (a
    // fifth larger or smaller), more by touch. So any place the two lie on each other from is the place, not one point of the
    // ground. q: 1 in line, 0 where nothing of it helps; by: from there to here, what the second image is moved by (past.js trace)
    const LINE_DEG = 8, LINE_SIZE = 0.2, LINE_TOUCH = 1.3, LINE_STILL_S = 10;
    function lineUp(T, from = null) {
      const R = T.relic.at, S = T.stand, p = from ? { x: from[0], y: from[1] } : ctx.player, ax = R[0] - p.x, ay = R[1] - p.y, bx = R[0] - S[0], by = R[1] - S[1], a = Math.hypot(ax, ay) || 1e-3, b = Math.hypot(bx, by) || 1e-3;
      const turn = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (a * b)))) * 180 / Math.PI, wide = ctx.touch ? LINE_TOUCH : 1;
      const e = Math.hypot(turn / (LINE_DEG * wide), Math.log(a / b) / (LINE_SIZE * wide));
      // (shown, the second image keeps inside the lines however far off the place is, on the side and at the size it truly has,
      // and the two meet as they come to count as one: through a lens of 20 degrees the true picture left the finder at 10)
      const ox = p.x - S[0], oy = p.y - S[1], far = Math.hypot(ox, oy) || 1e-3, room = Math.min(1, (T.lens || 40) * 0.6 / Math.max(0.1, turn), a * 0.4 / far), c = (1 - 1 / Math.max(1, e)) * room;
      return { e, q: Math.max(0, Math.min(1, 1 - Math.log2(Math.max(1, e)) / 4)), by: [ox * c, oy * c, 0] }; // (q: each halving of what is between them is a step)
    }
    function framed() {
      const T = st.fr.task, placed = !T.stand || (T.line ? lineUp(T).e <= 1 : near(T.stand, T.within_m || 4));
      let aimed, formed = true;
      if (!st.cam) aimed = false; // (nothing is framed with the camera down)
      else if (T.relic) {
        const r = finderRect(), P = printRect(), q = ctx.screen(subjectOf(T)), b = st.relic && st.relic.frame ? st.relic.frame() : null;
        const inR = (R, x, y) => x > R[0] && x < R[2] && y > R[1] && y < R[3];
        aimed = q.front && inR(r, q.x, q.y); // (the thing itself, inside the bright lines)
        if (aimed && b && b.front && b.x1 - b.x0 < (P[2] - P[0]) * 0.9 && b.y1 - b.y0 < (P[3] - P[1]) * 0.9) { // (and nine tenths of it in the print: all of it, to a hair, was a lens to be held to a tenth of a degree where it nearly filled the frame)
          const ix = Math.max(0, Math.min(b.x1, P[2]) - Math.max(b.x0, P[0])), iy = Math.max(0, Math.min(b.y1, P[3]) - Math.max(b.y0, P[1]));
          aimed = ix * iy >= 0.9 * (b.x1 - b.x0) * (b.y1 - b.y0);
        }
        formed = !st.relic || !!st.relic.missing || st.relic.k >= 1; // (a model not to be had forms nothing, and is not waited for)
      }
      else if (T.both) { const P = printRect(), mx = (P[2] - P[0]) * 0.06, my = (P[3] - P[1]) * 0.06; aimed = [st.ghost, st.ghost2].every(g => { if (!g) return true; const at = [g.x, g.y, g.z + 1.2], q = ctx.screen(at); return q.front && q.x > P[0] + mx && q.x < P[2] - mx && q.y > P[1] + my && q.y < P[3] - my && q.dist < 60 && (!ctx.seen || ctx.seen(at)); }); } // (in the print, near enough to be told, and in sight: a kiosk between the lens and both of them was taken as the last picture; on the screen of a phone held upright, above and below the print's band, they were not in the print)
      else aimed = !T.subject || ctx.aim(T.subject) <= (T.within_deg || 40);
      return { placed, aimed, formed };
    }
    function shoot(yes) { // (yes === true: the frame is spent, answered on the card that asks)
      if (st.phase === 'go' && st.beat === 'job') { if (!st.cam) jobRaise(true); else if (jobFramed()) stop(); else { goalEl.classList.remove('again'); void goalEl.offsetWidth; goalEl.classList.add('again'); } return; } // (your own camera: up, then her corner framed and the release is the moment)
      if (st.phase !== 'stop' || st.beat !== 'shoot' || (st.spendAsk && yes !== true)) return;
      const fr = st.fr, T = fr.task, G = T.goals || {};
      if (!st.cam) return raise(true); // (the release with the camera down brings it up)
      const f = framed();
      // (a frame taken as they meet, task.meet: the release with both in the frame sets them walking, and while they
      // walk it waits; it is the picture once they have met)
      if (T.meet && st.meet !== 'met') { if (st.meet === 'walk') { goal(G.early || tr('story.goal.wait')); st.miss = 2.5; return; } if (f.placed && f.aimed) return meetBegin(); }
      // A frame taken from the wrong place is spent (the rules of the Stop, 5 and 6): the release pressed a second time
      // within a few seconds asks, once, whether to take the picture as it is (spendAsk: a double tap on a phone spent a
      // clue for good, issue 117); answered yes, it is a print of tonight and nothing under it, and the story goes on
      // without what stood here. Not the first frame, which teaches the camera, nor the last, which is the ending.
      const spare = st.fi > 0 && !T.both && !fr.finale, off = !f.placed || !f.aimed, spend = off && spare && yes === true;
      if (off && spare && !spend && st.spendT > 0) return spendAsk();
      if (off && !spend) { { const g0 = !f.placed ? (T.find && !st.lit ? tr('story.goal.not_here_find', { find: G.find || tr('story.goal.find_place') }) : G.stand || tr('story.goal.not_here_light')) : G.aim || tr('story.goal.turn_light'); goal(spare ? tr('story.goal.spare', { goal: g0 }) : g0); } st.miss = spare ? 5 : 2.5; st.spendT = spare ? 5 : 0; return; }
      if (!off && !f.formed) { goal(G.forming || tr('story.goal.forming')); st.miss = 1.5; return; } // (the release before the thing has come up in the lines: it is waited for, not taken without it)
      // (the frame without the goal's marks on it: the beacon is a guide, not a thing in the street)
      light(null);
      let print = null, late = null; // (late: the print develops a few frames on, read back without waiting on the GPU: game.js snap, issue 118)
      try { print = ctx.snap({ ghosts: !!T.both, plain: spend, done: (src, base) => { if (late) late(src, base); } }); } catch (e) { print = null; } // (the frame of the two of them: they come up in it as it develops; spent: only tonight in it, whatever was in the lines)
      if (spend) { st.prints.push({ src: print, stamp: fr.stamp || '', cap: tr('story.spent.cap'), note: fr.lost ? tr('story.spent.note_lost', { lost: fr.lost }) : tr('story.spent.note'), plain: true }); st.flags[`lost${st.fi + 1}`] = true; }
      else st.prints.push({ src: print, stamp: fr.stamp || '', cap: fr.caption || (T.relic && T.relic.cap) || '', note: fr.note || '' }); // (note: what the frame settled, written under it in the roll)
      st.spendT = 0;
      { const p = st.prints[st.prints.length - 1]; filed(tr('story.file.frame', { n: st.prints.length, note: p.note || p.cap }), { kind: p.plain ? 'spent' : 'print' }); for (const e of fr.file || []) if ((!e.if || st.flags[e.if]) && (!e.not || !st.flags[e.not])) filed(e.say, { key: e.key || '', strikes: e.strikes || '', kind: 'said' }); } // (fr.file: what the frame makes of something the player said before)
      if (spend) later(700, () => say(tr('story.spent.say')));
      { const p = st.prints[st.prints.length - 1], n = st.prints.length, fi = st.fi;
        if (print) showPrint(p, n, ctx.snapBase ? ctx.snapBase() : null);
        else late = (src, base) => { if (!src) return; p.src = src; keep(); show(); if (st.fi === fi && st.phase === 'stop' && st.beat === 'shown') showPrint(p, n, base); }; } // (it comes up as it arrives, and goes into the roll and the save)
      frames.classList.remove('kept'); void frames.offsetWidth; frames.classList.add('kept'); // (the strip says the print is kept, and where the roll is)
      pulse(); sfx('shutter'); sfx('wind');
      st.left = Math.max(0, st.left - 1); show();
      shutter.classList.remove('on'); finder.classList.remove('on'); camBtn.classList.remove('on', 'up'); st.cam = false; aimAt(null); goal(''); if (ctx.here) ctx.here(null);
      st.beat = 'shown';
      if (fr.finale) return finale();
      // (what the print shows is said, and what the player makes of it is asked: task.ask, task.then; a frame spent has
      // only its `spent` lines)
      later(4600, () => hear(spend ? { lines: T.spent || [] } : { lines: T.lines, ask: T.ask, then: T.then }, who(fr.afterimage || T.voice || {}), () => resume()));
    }
    // Seen through (issue 93): the card says so, and the talk is taken up again at the question that was lost, not at the
    // frame's beginning. The walk to them, the call, the Stop falling and everything they had said were played again for
    // one answer; now the one asked is still there, says one line (`fail.again`) and asks again, and what the wrong
    // answers took off the table stays off it, so each time round is narrower than the last and the question ends. What
    // it costs is seen: the card; a line in the file against the player, written and struck through as frame 7's wrong
    // answers are (`fail.file`); in a Stop, a minute of it (`fail.cost_s`, never its last minute and a half); and the
    // last card counts it. The card's second button opens the roll and the file first, and closing them asks again.
    //   fail: { after, lines, title, line, again: lines, file: text, go: the button's words, cost_s: 60, from: 'start' }
    // (from: 'start': the frame from its beginning, as it was; the flight or the ride to it is not made twice)
    function failed(F, w, back) {
      st.beatWas = st.beat; st.beat = 'failed'; aimAt(null); goal(''); sfx('wrong');
      const again = !!back && F.from !== 'start', inStop = st.phase === 'stop', S = st.fr.stop_s || 420;
      const cost = again && inStop ? Math.max(0, Math.min(F.cost_s != null ? F.cost_s : 60, S - 90 - st.t)) : 0;
      st.failBack = again ? { w, back, again: F.again } : null;
      if (!again) { struckBy = new WeakMap(); mixedBy = new WeakMap(); } // (from the start: nothing is struck off, and the answers are laid out afresh)
      if (cost > 0) st.t += cost; // (the Stop's own clock, which the goal line shows)
      if (again && F.file) filed(F.file, { kind: 'said', wrong: true });
      const paid = [again && F.file ? tr('story.fail.against') : '', cost >= 1 ? (cost >= 59 ? tr('story.fail.minute_gone') : tr('story.fail.secs_gone', { n: Math.round(cost) })) : ''].filter(Boolean).join(' · ');
      failEl.innerHTML = `<div class="card"><small>${esc(st.fr.stamp || '')} · ${tr('story.frame_lc', { n: st.fi + 1 })}</small><h2>${esc(F.title || tr('story.fail.title'))}</h2><p>${esc(F.line || '')}</p>${paid ? `<em class="paid">${esc(paid)}</em>` : ''}<div class="row"><button type="button" class="go" data-fail="go">${esc(again ? F.go || tr('story.fail.ask_again') : tr('story.fail.again'))}${!again && st.fr.stamp ? ` · ${esc(st.fr.stamp)}` : ''}</button>${again && st.prints.length ? `<button type="button" data-fail="roll">${tr('story.fail.roll_first')}</button>` : ''}</div></div>`;
      failEl.classList.add('on'); st.failed = (st.failed || 0) + 1; keep();
      if (document.exitPointerLock) document.exitPointerLock();
      const b = failEl.querySelector('button'); if (b) b.focus({ preventScroll: true });
    }
    // A frame about to be spent is asked for, once (issue 117): the card names what the frame would be, and the hand is on
    // Keep. The release does nothing while it is up, and Spend takes no press in its first 0.7 s, so that a third tap
    // of a run of taps is not an answer. Escape keeps.
    function spendAsk() {
      st.spendT = 0; st.miss = 0; st.spendAsk = true; st.spendAt = performance.now();
      spendEl.innerHTML = `<div class="card"><small>${esc(st.fr.stamp || '')} · ${tr('story.frame_of_lc', { n: st.fi + 1, of: N })}</small><h2>${tr('story.spend.title')}</h2><p>${tr('story.spend.line')}</p><div class="row"><button type="button" class="go" data-spend="0">${tr('story.spend.keep')}</button><button type="button" data-spend="1">${tr('story.spend.spend')}</button></div></div>`;
      spendEl.classList.add('on');
      if (document.exitPointerLock) document.exitPointerLock();
      const b = spendEl.querySelector('button'); if (b) b.focus({ preventScroll: true });
    }
    function spendAnswer(yes) {
      if (!st.spendAsk) return;
      st.spendAsk = false; spendEl.classList.remove('on');
      if (yes) shoot(true);
    }
    function retry(roll) {
      if (!failEl.classList.contains('on')) return;
      failEl.classList.remove('on');
      const B = st.failBack; st.failBack = null;
      if (B) { // (at the question: they are where they were, and so are you)
        const go = () => { st.beat = st.beatWas || 'talk'; st.slips = 0; const A = L(B.again); return A.length ? ctx.say(B.w, A, B.back) : B.back(); };
        return roll ? atHand(go) : go();
      }
      veil.classList.remove('on'); ctx.stage.classList.remove('story-stop', 'story-walk-ask');
      shutter.classList.remove('on'); finder.classList.remove('on'); camBtn.classList.remove('on', 'up'); st.cam = false; keysHint(false); if (ctx.here) ctx.here(null);
      ctx.hush(false); ctx.hold(false); st.orbit = 0; if (ctx.score) ctx.score({ held: false }); if (ctx.held) ctx.held(false);
      for (const k of ['ghost', 'ghost2', 'relic']) if (st[k]) { st[k].remove(); st[k] = null; }
      if (ctx.finder) ctx.finder(null);
      st.again = true; st.rode = true; frame(st.fi); st.again = false;
    }
    // The last frame is taken as they meet (task.meet). Once both kerbs are in the frame, every light at the crossing
    // turns to walk, the held crowd steps out of their way under the flash, and the two of them leave their kerbs and
    // walk to the middle. The lens closes on them as they come and the view is brought round to where they will meet;
    // the score's phrase for it, two lines in contrary motion, is set going so that its chord falls as they meet; and only
    // then is the release the picture. Taken of the two kerbs, the print was two small figures at the edges of a wide
    // frame with a held walker large in front of it, and the card under it said *the first photograph they were ever in
    // together* (#35)
    function meetBegin() {
      const T = st.fr.task, M = T.meet || {}, a = st.ghost, b = st.ghost2 || st.ghost;
      if (!a || st.meet) return;
      const mid = [(a.x + b.x) / 2, (a.y + b.y) / 2], me = [ctx.player.x, ctx.player.y];
      st.meet = 'walk'; st.stung = false; st.walk = [];
      // (each to the middle, along the way between their kerbs, so that each faces the other)
      for (const g of [st.ghost, st.ghost2]) if (g) {
        const dx = g.x - mid[0], dy = g.y - mid[1], l = Math.hypot(dx, dy) || 1, to = [mid[0] + dx / l * 0.2, mid[1] + dy / l * 0.2]; // (a walk ends within a quarter metre of where it goes: about a pace apart)
        st.walk.push([g, Math.hypot(to[0] - g.x, to[1] - g.y)]);
        if (ctx.clear) ctx.clear([g.x, g.y], to, 1.3); // (a lane of their own through the held crowd, a body's width each side)
        g.walkTo(to[0], to[1], M.speed || 1.1);
      }
      const d = Math.hypot(mid[0] - me[0], mid[1] - me[1]), ux = (mid[0] - me[0]) / (d || 1), uy = (mid[1] - me[1]) / (d || 1);
      if (ctx.clearRound) ctx.clearRound(mid[0], mid[1], 3.5); // (alone where they meet)
      // (and nobody between the lens and them, from wherever the player found to stand, nor in a lane on behind them,
      // as wide as two of them each side: through a long lens a crowd crossing behind stood at their shoulders, and they
      // were lost in it; cleared wider, the crossing in the picture was empty. The crowd stands either side of them)
      if (ctx.clear) { ctx.clear(me, mid); ctx.clear(mid, [mid[0] + ux * 18, mid[1] + uy * 18], 3.2); }
      // (the dog, who waited too, sits at your side out of the frame and watches them; one still on his way to you from
      // the middle trotted through the long lens's picture as they met, so from further off he is there under the flash)
      if (st.dog) {
        const q = [me[0] + uy * 1.2 - ux * 0.4, me[1] - ux * 1.2 - uy * 0.4], at = (st.dog.free && st.dog.free(q[0], q[1], 1.5)) || q;
        if (Math.hypot(st.dog.x - at[0], st.dog.y - at[1]) > 4) st.dog.place(at[0], at[1], Math.atan2(mid[1] - at[1], mid[0] - at[0]));
        st.dog.go(at, [mid[0], mid[1], ctx.floor(mid[0], mid[1]) + 1]);
      }
      if (ctx.walkIn) ctx.walkIn(0, true); // (every light at the crossing to walk; the cars and the crowd are moved only when time runs on)
      pulse(); sfx('found'); if (M.say) say(M.say);
      // (the lens: from the frame's own to one that is frame_m metres from top to bottom where they meet, so that the
      // two of them stand about a fifth of its height, near its middle; not longer than lens_min degrees)
      st.lens0 = st.lensNow = T.lens || 50;
      st.lens1 = Math.max(M.lens_min || 12, Math.min(st.lens0, 2 * Math.atan((M.frame_m || 9) / 2 / Math.max(1, d)) * 180 / Math.PI));
      st.mid = [mid[0], mid[1], ctx.floor(mid[0], mid[1]) + 0.9]; // (the lens is eased onto them as they come: story.steer, game.js)
    }
    function meetTick(dt, on) {
      const M = st.fr.task.meet || {};
      if (!st.meet) { st.meetHold = on ? st.meetHold + dt : 0; if (st.meetHold > 0.5) meetBegin(); return; } // (framed for half a second: a lens swung past them does not begin it)
      if (st.meet !== 'walk') return;
      const v = M.speed || 1.1, left = Math.max(0, ...st.walk.map(([g]) => (g.to ? Math.hypot(g.to[0] - g.x, g.to[1] - g.y) : 0))), all = Math.max(1, ...st.walk.map(w => w[1]));
      if (!st.stung && left / v <= 5.9) { st.stung = true; sting('meet'); } // (music.js STINGS.meet: its chord 5.9 s in)
      const k = Math.min(1, 1 - left / all);
      st.lensNow = st.lens0 + (st.lens1 - st.lens0) * k * k * (3 - 2 * k);
      if (st.walk.every(([g]) => !g.to)) { st.meet = 'met'; st.lensNow = st.lens1; if (!st.stung) { st.stung = true; sting('meet'); } }
      if (st.cam && ctx.lens) ctx.lens(st.lensNow, true);
    }
    // the last frame taken: the print in the hand, and then time runs on (the words after it, and the living cross)
    function finale() {
      const fr = st.fr;
      later(6800, () => { if (st.phase === 'stop' && st.fr === fr && st.beat === 'shown') resume(); });
    }
    const rings = () => { const P = st.ep && st.ep.prologue; return !!(P && P.after && !st.rang && L(P.lines).length); };
    function resume(late) {
      const fr = st.fr;
      st.phase = 'after'; st.t = 0; st.beat = ''; st.late = !!late; st.afterQ = [];
      veil.classList.remove('on'); ctx.stage.classList.remove('story-stop', 'story-walk-ask');
      shutter.classList.remove('on'); finder.classList.remove('on'); camBtn.classList.remove('on', 'up'); st.cam = false; keysHint(false); aimAt(null); goal(''); if (ctx.here) ctx.here(null);
      ctx.hush(false); ctx.hold(false); st.orbit = 0; // (the street comes back alone: the score stays out over what is said now, and the next frame brings its own cue in, frame(); after the last, the last card does)
      if (!late && fr.turn) later(1500, () => sting(fr.turn)); // (the case turned over, or the false solution: under the first line said after)
      if (!late && fr.finale && ctx.coda) ctx.coda(true); // (the last card's piece, got ready)
      say(tr('story.say.runs')); sfx('run'); if (ctx.held) ctx.held(false);
      pulse();
      for (const k of ['ghost', 'ghost2', 'relic']) if (st[k]) { st[k].remove(); st[k] = null; }
      if (st.dog) st.dog.heel(); // (the guide stays with you as the world runs on, to lead you to the next frame)
      if (ctx.finder) ctx.finder(null);
      const said = late ? [fr.late || tr('story.late')] : L(fr.after);
      // (the first frame: the office is back on the line over the walk to the second frame's goal, never before it: officeBack)
      const P0 = st.ep.prologue || {};
      if (!late && st.fi === 0) { const got = st.jobShot ? L(P0.got) : []; st.office = { got, first: st.cutCall ? L(P0.back).concat(st.callLeft || []) : [] }; st.cutCall = false; if (!got.length && !st.office.first.length) st.office = null; }
      // the title drop (docs/STORY.md "The title, once"): the first frame is the cold open, and as it resolves (the print,
      // time running) the story's name comes up once over the live crossing, low and small, for 2.5 s with a phrase of the
      // score, the player walking on, and the after-lines and the next goal follow it. It waited for the office's call to be
      // said first: 31 s with the street running, nothing to do and no goal, and 13 more to the goal (tools/first_photo.js).
      // Not in the film, not over the Stop's turn round you; a case taken up at a later frame does not see it, nor the walk
      const dropDue = !late && st.fi === 0 && !st.dropped, NAME_MS = 2500 + 1300;
      // (on the story's own clock, as the wait for the next frame is: a timer of the wall's let the lines come and go on a
      // page drawn slower than real time while the story's clock had seconds yet to run before the next goal, and the street
      // stood with nothing on it for six of the game's seconds after frames 2, 3 and 5 on the medium tier, main's run 1626.
      // A slow device's page is the same page: tick shows each line when its time comes)
      const sayAfter = from => { const t0 = st.t; st.afterQ = said.map((line, i) => ({ t: t0 + (from + i * 4200) / 1000, line })); return from / 1000 + Math.max(0, said.length - 1) * 4.2 + (said.length ? 0.6 : 0); };
      const dropNow = () => {
        st.dropFn = null;
        if (st.dropped || st.phase !== 'after' || st.fi !== 0) return;
        st.dropped = true;
        title((S.card && S.card.native) || '', S.title || '', 2.5, true); sting('title');
        st.wait = st.t + Math.max(NAME_MS / 1000 + 0.4, sayAfter(NAME_MS + 300)); // (what is said after, and the next goal, once the name has gone)
      };
      if (dropDue) { st.dropFn = dropNow; st.dropBy = st.t + 1.4; st.wait = 60; } // (on the story's own clock, not the wall's)
      else {
        st.wait = late ? 7 : st.fi === 0 && rings() ? 1.6 + said.length * 4.2 : 2.2;
        if (said.length) st.wait = Math.max(st.wait, sayAfter(1400)); // (the next goal once what is said after the picture is said, the last of it due and gone, afterSaid: never two frames' words at once)
      }
      if (!late && fr.finale && st.meet && ctx.walkIn) ctx.walkIn(0); // (the lights went to walk in the Stop: now the street crosses on them)
      if (!late && fr.finale && st.cast[fr.crosses]) { const c = st.cast[fr.crosses]; c.walkTo(fr.cross_to[0], fr.cross_to[1], 0.8); } // (and the living cross)
      // the next frame goes by helicopter: it starts up on its pad as this is said, and the way to it is given once all of it
      // has been (a flight shows nothing of the street's words, and they were lost under it)
      { const nx = !late && st.ep.frames[st.fi + 1]; if (nx && nx.flight && nx.flight.board && ctx.board) { ctx.board(null, 'idle'); st.wait = Math.max(st.wait, 1.4 + Math.max(0, said.length - 1) * 4.2 + 1.6); } }
    }
    // what was in the camera all along (the last card's `found`): a card ticket of that year, its face and its back, as
    // things in the hand. {lines: [from, to], small, date, issuer, back: what is pencilled on the back}
    const ticket = t => { const face = (inner, r) => `<svg viewBox="0 0 230 122" style="--r:${r}deg" aria-hidden="true"><defs><pattern id="tk-w" width="14" height="8" patternUnits="userSpaceOnUse"><path d="M0 4 q3.5 -4 7 0 t7 0" fill="none" stroke="#b9a37c" stroke-width="0.7" opacity="0.5"/></pattern></defs>
<rect x="1" y="1" width="228" height="120" rx="2" fill="#e6d7b6"/><rect x="1" y="1" width="228" height="120" rx="2" fill="url(#tk-w)"/>${inner}</svg>`;
      return `<div class="ticket" role="img" aria-label="${esc(t.alt || '')}">${face(`<g fill="#2a2620" font-family="'Shippori Mincho','Hiragino Mincho ProN','Yu Mincho',serif" text-anchor="middle">
<text x="126" y="44" font-size="21" letter-spacing="2">${esc((t.lines || [])[0] || '')}</text><text x="126" y="76" font-size="21" letter-spacing="2">${esc((t.lines || [])[1] || '')}</text>
<text x="126" y="101" font-size="10.5" letter-spacing="3">${esc(t.small || '')}</text><text x="126" y="114" font-size="7.5" letter-spacing="2" opacity="0.75">${esc(t.issuer || '')}</text></g>
<text x="20" y="61" transform="rotate(-90 20 61)" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" letter-spacing="1.5" fill="#5a2a2a" opacity="0.8">${esc(t.date || '')}</text>`, -4)}
${face(`<text x="115" y="78" text-anchor="middle" transform="rotate(-7 115 61)" font-family="'Klee One','YuKyokasho','Hiragino Maru Gothic ProN','Shippori Mincho',serif" font-size="44" fill="#4a4a4e" opacity="0.72">${esc(t.back || '')}</text>`, 3)}</div>`; };
    // How the case was worked, on the last card in the file's hand: what the player said, and what they took back (struck
    // through); which frames were spent, and what stood there; which of the pairs of prints were never set side by side,
    // by their frame numbers (what they would have said is for going back in to find); and how often they were seen through.
    function worked() {
      const ep = st.ep, li = [];
      for (const e of st.file) if (e.kind === 'said') li.push(`<li class="said${e.struck ? ' struck' : ''}"><b>${esc(e.at)}</b><span>${esc(e.text)}${e.wrong ? '' : e.struck ? ` <em>${tr('story.worked.taken_back')}</em>` : ''}</span></li>`);
      st.prints.forEach((p, i) => { if (p.plain) li.push(`<li class="spent"><b>${esc(p.stamp)}</b><span>${ep.frames[i].lost ? tr('story.worked.spent_lost', { n: i + 1, lost: esc(ep.frames[i].lost) }) : tr('story.worked.spent', { n: i + 1 })}</span></li>`); });
      const P = ep.pairs || [], never = P.map(q => pairKey(q.of[0] - 1, q.of[1] - 1)).filter(k => !st.pairs.includes(k));
      if (P.length) li.push(`<li class="pair"><b>${st.pairs.length}/${P.length}</b><span>${never.length ? tr('story.worked.never', { list: never.map(k => tr('story.worked.frames_pair', { a: k.split('-')[0], b: k.split('-')[1] })).join('; ') }) : tr('story.worked.every_pair')}</span></li>`);
      if (st.misses || st.told) li.push(`<li><b>×${st.misses || 0}</b><span>${st.misses ? tr('story.worked.wrong', { n: st.misses }) : ''}${st.told ? ` ${tr('story.worked.told', { n: st.told })}` : ''}</span></li>`);
      if (st.failed) li.push(`<li><b>×${st.failed}</b><span>${tr('story.worked.failed', { n: st.failed })}</span></li>`);
      { const found = ep.frames.map((f, i) => (f.find || (f.task && f.task.find) ? i : -1)).filter(i => i >= 0 && st.prints[i]), alone = found.filter(i => !st.helped[i]), helped = found.filter(i => st.helped[i]);
        const L2 = a => (a.length === 2 ? tr('story.and', { a: a[0] + 1, b: a[1] + 1 }) : a.map(i => i + 1).join(', '));
        if (found.length) li.push(`<li class="found"><b>${alone.length}/${found.length}</b><span>${alone.length ? tr('story.worked.alone', { n: alone.length, list: L2(alone) }) : ''}${helped.length ? ` ${tr('story.worked.with_hint', { list: helped.map(i => `${i + 1} (${tr(['story.worked.h_word', 'story.worked.h_dog', 'story.worked.h_light'][st.helped[i] - 1])})`).join(', ') })}` : ''}</span></li>`); }
      return li.length ? `<section class="worked" aria-label="${tr('story.worked.title')}"><h3>${tr('story.worked.title')}</h3><ul>${li.join('')}</ul></section>` : '';
    }
    // Going back in: a case closed in this browser keeps its prints and the snapshot of each frame on arriving at it
    // (`bh-story-<ep>-closed`), so that any frame can be entered again with the roll and the flags as they were then, and
    // another answer tried, from the last card or from the title. Entering frame n writes the case as it stood at n and
    // opens the page again (ctx.again); the first frame is the evening from its beginning.
    const CLOSED = id => `bh-story-${id}-closed`;
    const closedOf = id => { try { const c = JSON.parse(localStorage.getItem(CLOSED(id)) || 'null'); return c && same(c, shape(eps.find(e => e.id === id) || {})) && Array.isArray(c.prints) && Array.isArray(c.snaps) ? c : null; } catch (e) { return null; } };
    const closedNow = () => (st.ep ? closedOf(st.ep.id) : null);
    // (the case that was going is taken out first: with it kept, the seven photographs were in the store twice, more than
    // Safari's five million characters on a desktop's prints, the write failed and the last card had no way back in;
    // and where one copy is still too much the case is kept without its pictures, save())
    function close() { forget(); save(CLOSED(st.ep.id), { v: shape(st.ep), prints: st.prints, job: st.jobShot || null, snaps: st.snaps, stamps: st.ep.frames.map(f => f.stamp || '') }); }
    const goBack = C => (C ? `<nav class="back" aria-label="${tr('story.back.title')}"><small>${tr('story.back.title')}</small><span>${C.stamps.map((t, i) => (C.snaps[i] || i === 0 ? `<button type="button" data-back="${i}"><b>${i + 1}</b>${esc(t)}</button>` : '')).join('')}</span></nav>` : '');
    enterLater = (i) => enter(i, eps[0]);
    function enter(i, ep = st.ep) {
      const C = closedOf(ep.id), s = C && C.snaps[i], key = `bh-story-${ep.id}`;
      try {
        if (!s || i === 0) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify({ v: shape(ep), fi: i, left: s.left, prints: C.prints.slice(0, s.n), job: C.job || null, flags: s.flags, pairs: s.pairs, file: s.file, failed: s.failed, snaps: C.snaps.slice(0, i + 1) }));
      } catch (e) { /* storage blocked */ }
      ctx.again();
    }
    // (seconds into the last card's piece: where its phrases end and its bars begin; tools/coda_render.js --check)
    const CODA = { ends: [8.6, 21, 33.4, 45.8, 58.6, 70.5, 83.1], bars: [4.3, 8.6, 12.7, 16.9, 21, 25.2, 29.3, 33.4, 37.6, 41.7, 45.8, 50, 54.6, 58.6, 62.5, 66.5, 70.5, 74.5, 79, 83.1, 87.2, 91.4, 96.2, 101.6] };
    // the last card: the whole roll, what it was, and two ways on
    function end() {
      const ep = st.ep, E = typeof ep.end === 'string' ? { title: ep.end } : ep.end || {};
      st.phase = 'done';
      close(); forget(); sfx('end'); if (ctx.held) ctx.held(false);
      if (st.dog) { const d = st.dog; st.dog = null; d.leave((st.ep.guide || {}).from || [d.x, d.y], () => d.remove()); st.gone = d; } // (the case closed: he goes home)
      frames.classList.remove('on'); goal('');
      const last = st.prints[st.prints.length - 1];
      endEl.innerHTML = `<div class="card">${last && last.src ? `<figure><img alt="${tr('story.end.last_alt')}" src="${last.src}"><figcaption><span>${tr('story.frame_of', { n: st.prints.length, of: N })}</span><span>${esc(last.stamp)}</span></figcaption></figure>` : ''}
${st.prints.length > 1 ? `<ol class="sheet">${st.prints.slice(0, -1).map((p, i) => `<li>${p.src ? `<img alt="${tr('story.frame_n', { n: i + 1 })}" src="${p.src}">` : ''}<span>${i + 1} · ${esc(p.stamp)}</span></li>`).join('')}</ol>` : ''}
<small>${esc(S.title || '')}${ep.no ? ` · ${tr('story.ep.no', { no: ep.no })}` : ''}</small><h2>${esc(E.title || '')}</h2>
${E.found ? `<div class="found">${ticket(E.found.ticket || {})}<p>${esc(E.found.line || '')}</p></div>` : ''}
${E.first && st.jobShot && st.jobShot.src && st.jobShot.her ? `<div class="first"><figure>${(() => { const J = st.jobShot, A = J.at || [0.3, 0.3, 0.7, 0.7], k = A[2] - A[0], o = i => (k > 0.99 ? 50 : A[i] / (1 - k) * 100).toFixed(2); return `<span class="dev" style="--at:${o(0)}% ${o(1)}%; --k:${k.toFixed(4)}; --in:${(1 / k).toFixed(4)}"><img alt="${esc(J.cap)}" src="${J.src}">${J.near ? `<img class="near" alt="" src="${J.near}">` : ''}</span>`; })()}</figure><p>${esc(E.first.line || '')}</p></div>` : ''}
${L(E.line).map(l => `<p>${esc(l)}</p>`).join('')}${worked()}${E.last ? `<p class="last">${esc(E.last)}</p>` : ''}${goBack(closedNow())}
<div class="row">${st.prints.some(p => p.src) ? `<button type="button" data-do="sheet">${tr('story.roll.save_sheet')}</button>` : ''}<button type="button" class="go" data-do="free">${esc(E.free || tr('story.end.free'))}</button><button type="button" data-do="again">${tr('story.play_again')}</button><button type="button" data-credits>${tr('story.end.credits')}</button></div></div>`;
      endEl.classList.add('on');
      // the piece the evening ends on, once (without it, two notes of its tune). It begins with the look into the first
      // photograph, whose lens comes to rest on her on the last note of the first phrase (story.css g-story-look); with no such
      // picture on the screen by then, a little after the ticket comes up. A picture come to later (on a phone it is under the
      // ticket) waits its lens so that it rests on the end of a phrase, or on a bar line where that is far off
      let played = false; const play = () => { if (played || st.phase !== 'done') return; played = true; if (!(ctx.coda && ctx.coda()) && E.found) sting('found'); };
      later(endEl.querySelector('.first figure') ? 4000 : 2400, play);
      requestAnimationFrame(() => endEl.classList.add('in'));
      // (the first photograph is looked into once it is on the screen: further down the card, it was over before it was seen)
      { const f = endEl.querySelector('.first figure'), look = () => {
          const x = ctx.codaAt ? ctx.codaAt() : null, LOOK = 7;
          if (x != null) { const from = x + LOOK + 0.6, end = CODA.ends.find(t => t >= from), bar = CODA.bars.find(t => t >= from), P = end != null && end - from < 5 ? end : bar; if (P != null) f.querySelector('img').style.animationDelay = `${(P - x - LOOK).toFixed(2)}s`; }
          f.classList.add('look'); play(); st.look = { x, wait: parseFloat(f.querySelector('img').style.animationDelay) || 1.6 }; // (x: seconds into the piece, null where the look began it; for tools/story_play.js)
        }; if (f) { if (window.IntersectionObserver) { const io = new IntersectionObserver(es => { if (es.some(q => q.isIntersecting)) { io.disconnect(); look(); } }, { threshold: 0.7 }); io.observe(f); } else look(); } }
      const go = endEl.querySelector('button.go');
      if (go) go.focus({ preventScroll: true });
    }
    endEl.addEventListener('click', e => { const g = e.target.closest('button[data-back]'); if (g) return enter(+g.dataset.back); const b = e.target.closest('button[data-do]'); if (b) (b.dataset.do === 'sheet' ? saveSheet : b.dataset.do === 'again' ? ctx.again : ctx.free)(); });
    shutter.addEventListener('click', shoot);
    failEl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) retry(b.dataset.fail === 'roll'); });
    spendEl.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button[data-spend]'); if (b && (b.dataset.spend === '0' || performance.now() - st.spendAt > 700)) spendAnswer(b.dataset.spend === '1'); });
    frames.type = 'button'; frames.addEventListener('click', () => albumOpen(true));
    const onKey = e => {
      if (st.spendAsk) { // (the card that asks before a frame is spent: the release is not an answer; Escape keeps; the arrows go between its two)
        if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); spendAnswer(false); }
        else if (e.code === 'KeyF' || e.code === 'KeyR' || e.code === 'KeyH' || e.code === 'Tab') { e.preventDefault(); e.stopPropagation(); }
        else if (/^Arrow/.test(e.code)) { e.preventDefault(); e.stopPropagation(); const B = [...spendEl.querySelectorAll('button')], i = B.indexOf(document.activeElement); if (B.length) B[(i + 1) % B.length].focus({ preventScroll: true }); }
        return;
      }
      if (failEl.classList.contains('on')) { // (seen through: the arrows go between the card's two; Tab is its second, the roll first; nothing else is a key of the street's)
        if (e.code === 'Tab' && !e.repeat) { e.preventDefault(); e.stopPropagation(); retry(!!st.failBack && !!failEl.querySelector('[data-fail="roll"]')); }
        else if (/^Arrow/.test(e.code)) { e.preventDefault(); e.stopPropagation(); const B = [...failEl.querySelectorAll('button')], i = B.indexOf(document.activeElement); if (B.length) B[(i + 1) % B.length].focus({ preventScroll: true }); }
        else if (e.code === 'KeyF' || e.code === 'KeyR' || e.code === 'KeyH' || e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); }
        return;
      }
      if (e.code === 'KeyF' && !e.repeat && (st.beat === 'shoot' || (st.phase === 'go' && st.beat === 'job'))) { e.preventDefault(); e.stopPropagation(); shoot(); }
      else if (e.code === 'KeyR' && !e.repeat && ((st.phase === 'stop' && st.beat === 'shoot') || (st.phase === 'go' && st.beat === 'job'))) { e.preventDefault(); e.stopPropagation(); raise(!st.cam); }
      else if (e.code === 'KeyH' && !e.repeat && hunting()) { e.preventDefault(); e.stopPropagation(); hint(); }
      else if ((e.code === 'Tab' || (e.code === 'Escape' && album.classList.contains('on'))) && !e.repeat && st.phase !== 'idle' && st.phase !== 'dressed' && st.phase !== 'done') { e.preventDefault(); e.stopPropagation(); albumOpen(!album.classList.contains('on')); }
    };
    addEventListener('keydown', onKey, true);

    // (the line under a waited-on question's answers: how much of the wait is left, 0..1; null: none)
    function timed(left) { const C = document.getElementById('gd-choices'); if (!C) return; C.classList.toggle('timed', left != null); if (left != null) C.style.setProperty('--left', left.toFixed(3)); }
    function waitTick(dt) {
      const W = st.waitQ; if (!W) return;
      if (!(ctx.asking && ctx.asking())) return timed(null); // (the question still being typed: the wait has not begun)
      const held = album.classList.contains('on') || !!document.querySelector('#g-story-log.on'); // (the menu: the story is not ticked under it)
      if (!held) W.left -= dt;
      timed(Math.max(0, W.left / W.all));
      if (W.left <= 0) { st.waitQ = null; st.silenced = true; timed(null); if (ctx.unask) ctx.unask(); }
    }
    function tick(dt) {
      const ep = st.ep, fr = st.fr;
      st.clk = (st.clk || 0) + dt;
      if (st.soonQ && st.soonQ.length) { const due = st.soonQ.filter(q => q.at <= st.clk); if (due.length) { st.soonQ = st.soonQ.filter(q => q.at > st.clk); for (const q of due) q.fn(); } } // (the story's own clock's timers: soon)
      if (st.cardUp) cardFade();
      placeSlip();
      if (st.gone) { st.gone.tick(dt); if (st.gone.state === 'away') st.gone = null; } // (a guide on his way off)
      // (the case closed and the street walked on, release(): tonight's people go once the lens no longer has them, never in view)
      if (st.released) for (const id in st.cast) { const f = st.cast[id], v = ctx.screen([f.x, f.y, (f.z || 0) + 1]); if (!v.front || v.x < -0.15 || v.x > 1.15 || v.y < -0.15 || v.y > 1.15 || v.dist > 80) { f.remove(); delete st.cast[id]; } }
      if (st.dog && st.phase !== 'idle' && st.phase !== 'dressed') st.dog.tick(dt); // (his own time: he moves in a Stop, and between them)
      // (the case closed: time runs, and tonight's people go on living under the last card and on the street walked on
      // after it. They were animated only further down, past the return below, so whoever was crossing as the card
      // came up stood held in mid-step, and was found so by a player who chose to walk on)
      if (st.phase === 'done') for (const id in st.cast) st.cast[id].animate(dt);
      if (!ep || !fr || st.phase === 'idle' || st.phase === 'dressed' || st.phase === 'done') return;
      waitTick(dt);
      if (keys.classList.contains('on') && KEYS() !== keysAre) keysHint(true); // (the keys, or the pad's sticks, as the hand changes)
      { // under the goal, how: one plain line for whoever has not played a game like this (and the first frame says the keys)
        const f = st.beat === 'shoot' && fr.task ? framed() : null;
        const dogN = st.dog ? (st.ep.guide || {}).name || tr('story.dog_lc') : '', only = ctx.touch && !(ctx.padOn && ctx.padOn()), how = !goalText ? '' : st.beat === 'meet' ? (dogN ? tr('story.how.meet_dog', { dog: dogN }) : tr('story.how.meet')) : st.beat === 'approach' ? (fr.find && !st.lit ? tr('story.how.no_ring', { roll: ctx.touch ? tr('story.how.tap_it') : K('Tab') }) : dogN ? tr('story.how.follow', { dog: dogN }) : tr('story.how.follow_ring')) : st.beat === 'seek' ? `${st.walked ? '' : `${ctx.padOn && ctx.padOn() ? tr('story.how.walks_pad') : ctx.touch ? tr('story.how.walks_touch') : tr('story.how.walks_key', { key: K('W') })} `}${SEEK_GROW && st.lost ? tr('story.how.seek_lost', { ctl: ctl('turn') }) : st.dog ? tr('story.how.seek_dog', { dog: (st.ep.guide || {}).name || tr('story.dog_lc') }) : tr('story.how.seek_ring')}`
          : st.beat === 'job' ? (!st.jobReady ? (only ? tr('story.how.call') : tr('story.how.call_key', { key: K('E') })) : !st.cam ? (only ? tr('story.how.raise_touch') : tr('story.how.raise_key', { key: K('R') })) : !(st.jobT > 0) ? tr('story.how.turn_in', { ctl: ctl('turn') }) : only ? tr('story.how.shutter_touch') : tr('story.how.shutter_key', { key: K('F') }))
          : st.beat === 'ride' ? (st.inCar ? ((ctx.rideNow() || {}).arrived ? (ctx.touch ? tr('story.how.there_touch') : tr('story.how.there_key', { key: K('E') })) : (ctx.touch ? tr('story.how.skip_touch') : tr('story.how.skip_key', { key: K('F') }))) : (ctx.touch ? tr('story.how.car_touch') : tr('story.how.car_key', { key: K('E') })))
          : st.beat === 'board' ? tr(`dyn.story.how.board${dogN ? '_dog' : ''}_${ctx.touch ? 'touch' : 'key'}`, { dog: dogN, key: K('E') }) : f ? (!f.placed ? (fr.task.find && !st.lit ? tr(fr.task.line ? st.cam ? 'story.how.line_walk' : 'story.how.line_raise' : 'story.how.find_raise', { ctl: ctl('raise') }) : tr('story.how.stand_light', { ctl: ctl('walk') })) : !st.cam ? tr('story.how.cam_hand', { ctl: ctl('raise') }) : !f.aimed ? (fr.task.relic ? tr('story.how.relic', { ctl: ctl('turn') }) : tr('story.how.turn_in', { ctl: ctl('turn') })) : only ? tr('story.how.shutter_touch') : tr('story.how.shutter_key', { key: K('F') })) : '';
        if (how !== st.how) { st.how = how; goalEl.querySelector('em').textContent = how; placeSlip(); }
        const hk = hunting() && st.hint < 3 && !st.mov ? `${tr(st.hint ? 'story.hint.another' : 'story.hint.a')}<i>${'●'.repeat(st.hint)}${'○'.repeat(3 - st.hint)}</i>${ctx.touch && !(ctx.padOn && ctx.padOn()) ? '' : `<kbd>${K('H')}</kbd>`}` : '';
        if (hk !== st.hk) { st.hk = hk; hintBtn.innerHTML = hk; hintBtn.classList.toggle('on', !!hk); }
      }
      if (st.phase === 'go' && st.beat === 'ride') { // the car: its mark on it as it comes and waits; gone from the frame while you ride; on when you are out, or have walked there
        const r = ctx.rideNow(), R = fr.ride, there = near(R.to, 45);
        // (a car that has not come in wait_s, a minute and a half: it is sent on its way and the frame goes on on foot, as it
        // does for whoever walks. The driver has its own bound, rides.js COME_STILL; this is the story's, whatever the
        // traffic does: nobody stands at a kerb for a car that is not coming, #97)
        st.rideT = r && r.state === 'coming' ? (st.rideT || 0) + dt : 0;
        if (st.rideT > (R.wait_s || 90)) { st.rideT = 0; if (ctx.rideOff) ctx.rideOff(); say(R.late || tr('story.say.car_held')); st.inCar = false; aimAt(null); goal(''); const f = st.rideGo; st.rideGo = null; f(); }
        else if (r && r.state !== 'in') { if (!st.target || Math.hypot(st.target[0] - r.at[0], st.target[1] - r.at[1]) > 1.5) aimAt(spot(r.at)); const text = r.state === 'coming' ? R.line || tr('story.goal.car_coming') : R.board || tr('story.goal.car_here'); if (text !== goalText) goal(text); st.inCar = false; }
        else if (r) { if (!st.inCar) { st.inCar = true; aimAt(null); goal(R.riding || ''); if (ctx.score) ctx.score({ mode: 'ride' }); } }
        if (st.beat === 'ride' && st.rideGo && (!r || (there && (!r || r.state !== 'in')))) { if (r && ctx.rideOff) ctx.rideOff(); if (st.inCar && ctx.score) ctx.score({ mode: 'foot' }); st.inCar = false; aimAt(null); goal(''); const f = st.rideGo; st.rideGo = null; f(); }
      }
      st.t += dt;
      // time is not cut, it is braked: the world slows to nothing over most of a second, and runs up again faster
      st.k = st.phase === 'stop' ? Math.max(0, st.k - dt / 0.95) : Math.min(1, st.k + dt / 0.6);
      for (const id in st.cast) st.cast[id].animate(dt * st.k * st.k); // (the living slow and hold with the world)
      st.soft = (st.soft || 0) + ((st.phase === 'stop' && st.beat === 'still' ? 1 : 0) - (st.soft || 0)) * Math.min(1, dt * (st.beat === 'still' ? 2.2 : 1.1));
      if (st.phase === 'go') {
        goalEl.querySelector('small').textContent = `${S.title || ''} · ${tr('story.frame_of', { n: st.fi + 1, of: N })}`;
        if (st.beat === 'meet') {
          const m = living(fr.meet);
          if (!m) approach();
          else if (near([m.x, m.y, m.z], fr.meet.reach_m || 3) && m.ready !== false) { // (not to someone still to come: ctx.person)
            st.beat = 'talk'; aimAt(null); goal('');
            if (fr.rain_on === 'meet' && fr.weather === 'rain') rain(0.3); // (her first word, and the first drops)
            if (m.face) m.face(ctx.player.x, ctx.player.y);
            const w = { name: m.name || '', role: [m.age ? `${m.age}` : '', m.role || ''].filter(Boolean).join(' · '), alive: true, voice: voiceOf(Object.assign({}, m, { voice: m.voice || fr.meet.voice })) }; // (the living: their age tonight)
            hear(fr.meet, w, () => approach());
          }
        } else if (st.beat === 'job') jobTick(dt);
        else if (st.beat === 'approach') {
          const a = fr.afterimage, at = fr.stop_at || (a && a.at);
          if (!st.lit && at) { st.findT += dt; nudge(); }
          if (fr.lead_s != null && !st.late ? st.t >= fr.lead_s : !at || (near(at, fr.stop_r || 12) && st.t > (st.late ? 6 : 0.5))) stop();
        }
        walkTick(dt);
        markTick(dt);
      } else if (st.phase === 'stop') {
        const g = st.ghost, a = fr.afterimage, leftS = Math.max(0, (fr.stop_s || 420) - st.t);
        // (how long the world stays held: felt before it is counted. A first-time player read "The Stop · 8:46 left" as a
        // clock running against them, nine minutes of digits over a search (the one player who reached the seek left in it,
        // docs/PLAYERS.md). So the digits come only in its last STOP_DIGITS_S, and over its last STOP_THIN_S the held world's
        // light thins (the grade greyer and lower, story.css --stop-end) as a sign it is ending. Its sound is already all
        // but silence, and her voice is how she is found by ear: it is kept. ?stopclock=0: the digits all through, as it was)
        const clockOn = !STOP_CLOCK || leftS <= STOP_DIGITS_S;
        goalEl.querySelector('small').textContent = st.meet ? S.title || '' : clockOn ? tr('story.goal.stop_left', { t: clockOf(leftS) }) : tr('story.goal.stop');
        const thin = STOP_CLOCK ? Math.round(Math.max(0, Math.min(1, (STOP_THIN_S - leftS) / STOP_THIN_S)) * 50) / 50 : 0;
        if (thin !== st.thin) { st.thin = thin; ctx.stage.style.setProperty('--stop-end', String(thin)); }
        // (an afterimage looks at whoever carries the camera; the last frame's two, once they walk, at each other)
        for (const q of [g, st.ghost2]) if (q) { q.animate(dt); const o = st.meet && (q === g ? st.ghost2 : g); if (!q.to) { if (o) q.face(o.x, o.y); else q.face(ctx.player.x, ctx.player.y); } }
        if (ctx.ghostVoice) ctx.ghostVoice(st.beat === 'seek' && g ? [g.x, g.y, g.z || 0] : null); // (to be found by ear, while she is to be found: audio.js ghost)
        if (st.beat === 'seek') {
          // the keys are put away once they have been used
          if (st.from && Math.hypot(ctx.player.x - st.from[0], ctx.player.y - st.from[1]) > 3) { st.from = null; st.walked = true; keysHint(false); ctx.stage.classList.remove('story-walk-ask'); }
          seekIdleTick(dt);
          if (g && near([g.x, g.y, g.z], a.reach_m || 3.2)) {
            st.beat = 'talk'; keysHint(false); ctx.stage.classList.remove('story-walk-ask'); aimAt(null); goal(''); if (g.glow) g.glow(false);
            sfx('ghost'); hear(a, who(a), () => task());
          }
        }
        if (st.jobDue && st.t >= 0.15) { st.jobDue = false; jobPrint(); }
        if (st.lensHold && st.t >= 1.1) { st.lensHold = false; st.cam = false; if (ctx.lens) ctx.lens(null); camLabel(); camBtn.classList.remove('on', 'up'); finder.classList.remove('on'); sfx('cam-down'); } // (the first Stop, seen in your own camera's finder: then it comes down)
        if (st.beat === 'guide') movTick(dt);
        // (the finder's lines, and whether the lens stands where the other year was seen from: off it, nothing of that year forms)
        if (st.beat === 'shoot') fitFinder(); // (a phone turned, a window resized: the lines kept inside the print)
        // (where the finder's lines stand, for whatever is written while it is up: a toast sits in its lower band, never over
        // the subject in its middle, story.css "a toast while the finder is up". A phone's 30 s step-help toast stood in the
        // finder's middle, over the very thing it turned the lens to, December 2026)
        // (below the lines where there is room above the shutter, as on a phone held upright, whose finder stands in the
        // middle of a tall screen; else in their lower band, as on a desktop, whose lines come down near the bottom row; the floor
        // is the top of what stands under the lines, the shutter, the camera and the roll's tally, issue 318)
        if (finder.classList.contains('on')) {
          const r = finder.getBoundingClientRect(), g = ctx.stage.getBoundingClientRect(), sh = [shutter, camBtn, frames].map(e => e.getBoundingClientRect()).filter(q => q.height > 4 && q.top > r.bottom - 40), floor = Math.min(g.bottom - 24, ...sh.map(q => q.top)), room = floor - r.bottom;
          const top = room >= 90 ? `${Math.round(r.bottom - g.top + 10)}px` : 'auto', bottom = room >= 90 ? 'auto' : `${Math.round(g.bottom - r.bottom + 12)}px`, wide = `${Math.round(r.width)}px`, k = top + bottom + wide;
          if (k !== st.finderAt) { st.finderAt = k; ctx.stage.style.setProperty('--finder-toast-top', top); ctx.stage.style.setProperty('--finder-toast-bottom', bottom); ctx.stage.style.setProperty('--finder-w', wide); }
        }
        chipYield();
        const inPlace = st.beat !== 'shoot' || !fr.task || framed().placed;
        if (ctx.finder) ctx.finder(st.beat === 'shoot' && st.cam ? finderRect() : null, inPlace, st.beat === 'shoot' && fr.task && fr.task.line && !inPlace ? lineUp(fr.task) : null);
        if (st.beat === 'shoot') { if (inPlace) delete finder.dataset.off; else finder.setAttribute('data-off', ''); }
        if (st.beat === 'shoot') { // the goal says where to stand, then when the lens is on it, and the button shows it
          const T = fr.task, G = T.goals || {}, f = framed(), on = f.placed && f.aimed;
          // (a frame whose place the player finds, task.find: the goal says what is known of it, a second line after
          // half a minute says more, and after find_s the light stands there after all, so nobody is left looking; the
          // patch in the middle of the finder warms as the place comes near, the way a rangefinder's comes into register)
          const hunt = !!T.find && !st.lit && !f.placed;
          if (hunt || (T.hint_at && !on && !st.lit && !st.meet)) { st.findT += dt; nudge(); }
          // (the last frame, taken as they meet: both framed begins it, and then it is the picture only once they have met)
          if (T.meet) meetTick(dt, on);
          stepTick(dt, T, f, hunt);
          const shot = on && f.formed && (!T.meet || st.meet === 'met'); // (and the thing of the other year has come up in the lines)
          // (and it reads at every distance, not only the last nine metres: a split-image rangefinder's line through the
          // patch, its two halves as far apart as the place is far off, closing as you come to it and one line on it; a
          // patch that only warmed within 9 m said nothing to a player 44 m off, and nothing about which way was nearer)
          // (every frame with a place, lit or found: the first frame's light teaches the line that the later frames are found by)
          if (T.stand) {
            const w = T.within_m || 4, d = Math.hypot(T.stand[0] - ctx.player.x, T.stand[1] - ctx.player.y), L1 = T.line ? lineUp(T) : null, fix = f.placed ? 'on' : (L1 ? L1.e < 3.2 : d < Math.max(w * 3, 14)) ? 'near' : 'far'; // (nearer within a stone's throw: from the wrong blossom of four, the right one is twelve metres off)
            const split = f.placed ? 0 : L1 ? 30 * (1 - L1.q) + 3 : 30 * (1 - Math.exp(-Math.max(0, d - w) / 14));
            finder.style.setProperty('--split', split.toFixed(1));
            finder.classList.toggle('line', !!L1);
            // (the two images say it by themselves: the words are for whoever has stood LINE_STILL_S without a step, the camera up)
            if (L1) { const at = st.lineAt, moved = !st.cam || !at || Math.hypot(at[0] - ctx.player.x, at[1] - ctx.player.y) > 0.4; if (moved) { st.lineAt = [ctx.player.x, ctx.player.y]; st.lineStill = 0; } else st.lineStill += dt; finder.classList.toggle('still', st.lineStill > LINE_STILL_S); }
            if (L1 && st.cam && fix !== finder.dataset.fix && fix === 'near') sfx('word'); // (the two begin to close: heard)
            if (finder.dataset.fix !== fix) { finder.dataset.fix = fix; finder.querySelector('.rf small').textContent = tr(fix === 'on' ? 'story.finder.here' : L1 ? (fix === 'near' ? 'story.finder.two_near' : 'story.finder.two_far') : fix === 'near' ? 'story.finder.nearer' : 'story.finder.far'); }
            if (f.placed && !st.placedOnce) { st.placedOnce = true; if (!st.lit) { sfx('found'); say(tr('story.say.place')); } }
            // (stepping into the light: said, and heard, each time it is come into after a while out of it)
            if (f.placed !== st.wasPlaced) { if (f.placed && lit0(T)) st.miss = 0; /* (a word that sent you to the light goes once you are in it) */ if (f.placed && st.lit && st.t - (st.outAt ?? -9) > 2) { sfx('goal'); say(tr('story.say.in_light')); } if (!f.placed) st.outAt = st.t; st.wasPlaced = f.placed; }
            if (ctx.here) ctx.here(f.placed ? spot(T.stand) : null, w);
          }
          else if (finder.dataset.fix) delete finder.dataset.fix;
          camBtn.classList.toggle('on', st.cam || camCan(f)); // (the button: to raise it once it may come up, and to lower it)
          const standGoal = hunt ? (st.hintText || G.find || tr('story.goal.no_light')) : G.stand || tr('story.goal.find_where');
          const raiseText = G.raise || (ctx.touch && !(ctx.padOn && ctx.padOn()) ? tr('story.goal.raise') : tr('story.goal.raise_key', { key: K('R') }));
          const text = st.meet === 'walk' ? G.wait || tr('story.goal.meet_wait') : st.meet === 'met' ? (!st.cam ? raiseText : shot ? G.ready || tr('story.goal.meet_now') : G.aim || tr('story.goal.meet_turn'))
            : !st.cam ? (!f.placed ? standGoal : T.both && T.hint_at && !st.ready && G.shoot ? G.shoot : raiseText) : !f.placed ? standGoal : on ? G.ready || tr('story.goal.ready') : G.shoot || tr('story.goal.shoot');
          if (text !== goalText && !st.miss) goal(text);
          if (st.miss) st.miss = Math.max(0, st.miss - dt);
          if (st.spendT > 0) st.spendT = Math.max(0, st.spendT - dt);
          if (st.spendAsk && (st.phase !== 'stop' || st.beat !== 'shoot')) spendAnswer(false); // (the frame went on without an answer: the card goes with it)
          const S0 = subjectOf(T), lightAt = st.hintLight && !near(st.hintLight, 3) ? st.hintLight : null, want = hunt || st.meet ? null : lightAt || (!f.placed ? spot(T.stand) : S0 ? [S0[0], S0[1], S0[2], S0[2]] : null); // (once they walk, the place was found: no light stands in the street)
          if (String(want) !== String(st.target)) aimAt(want, false, lightAt || !f.placed ? 'stand' : 'frame');
          if (shot && !st.ready && !T.meet) { sfx('found'); if (T.relic && T.relic.name) say(tr('story.say.in_frame', { name: T.relic.name })); } // (it is in the frame: glass, and its name; as they meet, the score's chord says it)
          st.ready = shot; finder.classList.toggle('ready', shot);
          shutter.classList.toggle('ready', shot);
        }
        markTick(dt);
        if (leftS <= 0 && !st.meet && (st.beat === 'seek' || st.beat === 'shoot' || st.beat === 'still')) resume(true); // (not while they walk to each other, nor once they have met)
      }
      // (the chip yields to the card in every phase it shows in, not the Stop's alone: as time runs again after the first
      // print the story's name falls in 'after', and on a phone its words lay over TIME RUNS AGAIN, budget1's ui_fit on train-5)
      if (st.phase !== 'stop' && chip.classList.contains('on')) chipYield();
      if (st.afterQ && st.afterQ.length && st.phase === 'after') { while (st.afterQ.length && st.t >= st.afterQ[0].t) ctx.toast(esc(st.afterQ.shift().line)); } // (the after-lines, on the story's clock: resume sayAfter)
      if (st.phase === 'after' && st.dropFn && st.t > st.dropBy) { st.dropFn(); // (the story's name, once: resume)
      } else if (st.phase === 'after' && st.t > st.wait && (st.t > st.wait + 20 || afterSaid())) { // (the next frame's words once the last frame's are said: never two frames' words at once)
        if (st.late) { st.phase = 'go'; approach(); }
        else if (st.fi === 0 && rings()) { // the office rings, now that time runs again: who you are, why this kerb, and the one odd thing about the job
          const P = ep.prologue; st.rang = true; st.phase = 'go'; st.beat = 'prologue'; goal('');
          ctx.say(Object.assign({ alive: true, auto: true, voice: Object.assign({ pitch: 150 }, P.voice || {}) }, P.who || {}), L(P.lines), () => frame(1));
        }
        else if (st.fi + 1 < ep.frames.length) frame(st.fi + 1);
        else end();
      }
    }
    return {
      dress, arrive, begin, tick, shoot, raise, spendAnswer, state: st,
      tidy() { if (st.ep && !kept()) forget(); }, // (before the log restores its lines: a case that is not taken up has none)
      get resumes() { return !!(st.ep && kept()); }, // (a case kept at a later frame: Continue takes it up there, with no opening film, game.js open)
      get stopped() { return st.phase === 'stop'; },
      lineUp: at => { const T = st.fr && st.fr.task; return T && T.line && T.relic ? lineUp(T, at) : null; }, // (how nearly the two days lie on each other from a point of the map: tools/finder_line.js)
      get guided() { return !!st.guided; }, // the dog shows the way, and nothing else does: the game draws no gold line
      // the story's own film (the guide coming to you, meetGuide): the lens's place, what it looks at (the map's x, y and
      // height) and its angle, while it plays; and its end, at once, with him beside you
      get film() { const F = st.mov; return F && F.cam ? { pos: F.cam, look: F.look, fov: F.fov } : null; },
      skipFilm() { if (st.mov && st.mov.t > 1.2) movEnd(true); },
      get scale() { return st.phase === 'idle' || st.phase === 'dressed' || st.phase === 'done' ? 1 : st.k * st.k; }, // how much time the world is given: 1 running, 0 held
      get orbit() { return st.orbit; },
      // the lens at the Stop: it pushes in as time brakes and lets go as it runs (degrees off the field of view), and
      // for the wordless first moments the street behind goes soft round you (0..1, the depth of field's weight)
      get push() { return st.phase === 'stop' || st.phase === 'after' ? -6 * (1 - st.k) : 0; },
      get soft() { return st.soft > 0.02 ? st.soft : 0; },
      // the camera's own view: while it is raised; and through the last frame's ending (the two of them meeting, and the
      // words after), which is watched from where the picture was taken, not from a camera behind you that has a wall in it
      get subject() { // what the frame is of, where the raised camera comes up onto: the middle of the thing and all that stands with it, at its point's height (not one too big for the print: the dome in its tower, the river)
        if (st.phase === 'go' && st.beat === 'job' && st.cam) return jobAt(); // (your own camera, before the first Stop)
        if (!(st.phase === 'stop' && st.beat === 'shoot' && st.cam && st.fr)) return null;
        const T = st.fr.task, S = subjectOf(T), m = S && T.relic && !T.relic.over && st.relic && st.relic.middle ? st.relic.middle() : null;
        return m ? [m[0], m[1], S[2]] : S;
      },
      get span() { const T = st.phase === 'stop' && st.fr && st.fr.task, m = T && T.relic && !T.relic.over && st.relic && st.relic.middle ? st.relic.middle() : null; return m ? [m[2], m[3]] : null; }, // (the heights of the thing's foot and top: the raised camera tilts so that all of it is in the print, where it fits)
      // (where the lens is eased onto while it is up: the middle of the crossing as the last frame's two walk to it, so that
      // the lens closing on them does not close on the road beside them)
      get steer() { return st.phase === 'stop' && st.meet === 'walk' && st.cam && st.mid ? st.mid : st.phase === 'stop' && st.cam && st.stepSteer ? st.stepSteer : null; },
      get finder() { return (st.phase === 'go' && st.beat === 'job' && !!st.cam) || (st.phase === 'stop' && !!st.lensHold) || (st.phase === 'stop' && ((st.beat === 'shoot' && !!st.cam) || (st.beat === 'shown' && !!(st.fr && st.fr.finale)))) || (st.phase === 'after' && !!(st.fr && st.fr.finale)); }, // the camera is raised: the game shows the lens's view
      get hold() { const T = st.fr && st.fr.task; return (st.phase === 'stop' && st.beat === 'shoot' && T && T.hold) || null; }, // (where a frame's camera is held: [forward, up] from the eye, metres)
      get on() { return st.phase !== 'idle' && st.phase !== 'done'; },
      // the pause's own lines (game.js, issue 114): the frame the case is at, and the case begun again from its first card
      // (before the first frame's own beats, the office's call and the order in the hand, the case is at its first frame all the same)
      get at() { const F = (st.ep && st.ep.frames) || [], fr = st.fr || F[st.fi | 0]; return fr && st.phase !== 'idle' && st.phase !== 'dressed' && st.phase !== 'done' ? { fi: st.fi | 0, of: F.length, stamp: fr.stamp || '', taken: st.prints.length } : null; },
      beginAgain() { forget(); ctx.again(); },
      // the last card's Walk, taken up where the case ended (game.js walkOnFromStory): the card goes, and so does the
      // evening's cast, each once out of the frame (tick); the dog is already on his way home
      // (the walk from the title: the street as tonight has it, with the set dressing the story puts up, and no case)
      dressSet() { setDress(st.ep || eps[0]); }, // (not dress(): that sets the story's own hour and sky over the walk's)
      get setUp() { return Object.keys(st).filter(k => /^set\d+$/.test(k) && st[k]).length; }, // (how many pieces of it are up: tools/walk_play.js)
      release() {
        if (st.phase !== 'done') return false;
        st.released = true; endEl.classList.remove('in'); later(1200, () => endEl.classList.remove('on')); ctx.beacon(null); if (ctx.board) ctx.board(null); // (the card fades off the street, as it came on)
        if (document.activeElement && endEl.contains(document.activeElement)) document.activeElement.blur();
        return true;
      },
      // the case let go from the page: its elements, its timers and listeners, and everything it stood in the street (the
      // cast and the afterimages, the thing of the other year and tonight's set, the guide and the one coming). What it
      // kept in this browser stays kept (kept()), so a case made again on the same page takes it up as a fresh page
      // would (game.js putAway). A callback still in flight finds a case with no frame and goes no further (st.fr).
      dispose() {
        timers.forEach(clearTimeout); timers.length = 0; st.soonQ = []; foldT = null; clearInterval(slipT); ac.abort();
        removeEventListener('keydown', onKey, true); ctx.beacon(null); if (ctx.board) ctx.board(null); if (ctx.here) ctx.here(null); if (ctx.finder) ctx.finder(null);
        ctx.stage.classList.remove('story', 'story-on', 'story-stop');
        for (const e of [frames, card, veil, flash, goalEl, mark, keys, finder, shutter, endEl, album, printEl, camBtn, chip, pre, failEl, slip, movEl, hintBtn, menuBtn, spendEl]) e.remove();
        for (const k of ['dogNext', 'dog', 'gone', 'ghost', 'ghost2', 'relic', ...Object.keys(st).filter(q => /^set\d+$/.test(q))]) { const o = st[k]; st[k] = null; if (o && o.remove) o.remove(); }
        for (const id in st.cast) st.cast[id].remove();
        st.cast = {}; st.fr = null; st.ep = null; st.phase = 'idle'; st.beat = ''; st.mov = null; st.disposed = true;
        const E = ctx.stage.querySelector('#gt-eps'); if (E) { delete E.sure; E.classList.remove('sure'); }
      },
    };
  }
  return { create, shape, save };
})();
