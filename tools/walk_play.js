// The walk (web/game/walk.js; docs/STORY.md "The walk"), played as a person would: the title's first way in, by the
// mouse and keys on a desktop's page or by touch on a phone's. Opens the page as someone who has never played (nothing
// kept in this browser), and fails if:
//   - the title does not open on its press, or a key or a tap there does not open the menu; the menu has no Walk
//     Shibuya over the episode's button, or it opens before who you play is chosen and confirmed on a screen of its own;
//   - its step does not ask the hour and the sky, or what is chosen there is not the street behind the card (the clock
//     at the hour on the story's evening, the rain falling), or Back does not give the title its own evening again;
//   - set out, the walk's opening does not play (the city from the air, its title in the bars), its land shot looks more
//     than 20 degrees down anywhere on its way (onto the tops of heads, issue 239: tools/land_pitch.js), or a key or a tap
//     in it does not bring the walk to you;
//   - set out, the title is still up, the story has begun (its goal, its light, a phase past dressed), the old free
//     game's objective light stands, or where and when you are is not in the corner (the hour as the clock has it);
//   - you cannot walk (the player does not move), or a key of the old free game opens one of its panels (the map,
//     the passport, the lens);
//   - the walk's menu does not offer the story, shows anything of the map's panel of settings (its heading, its tour and
//     passport, the date, the clock's speed, who is played, the crowd, its hours and weathers) or a browser's own field,
//     does not hold the hour, the sky and Continue inside its first screen, a choice of hour or sky there does not
//     change the street, or opened out it lacks any hour, any sky, the sound, the words, the frame rate, the keys or
//     the credits (issue 147);
//   - the walk's menu's Wardrobe does not open the fitting (wardrobe.js), an outfit chosen on its card is not worn, a
//     colour chosen is not on its garment, or Done does not give the street back;
//   - the walk's Replay button does not open the replay with its panel and nothing of the walk's corner over it, or Done
//     does not give the street back (replay.js; tools/replay_check.js plays it whole);
//   - the camera (photo mode) does not open from the walk's own button, its controls cover more of the frame than they
//     may (a fifth on a desktop; on a phone a sixteenth with the lens's settings put away, a quarter with them out) or
//     lie over the middle of the frame, on a phone Adjust does not bring the settings out, or a photograph of Hachiko from
//     beside him is not the first of the views of Shibuya with its picture in the menu's album;
//   - by Hachiko's wall Wait with her does not sit the two of you, or the wait does not end on your feet a few minutes
//     before the last train, or she does not walk to the station's front, ask for one more photograph, take yours and
//     go (walktalk.js wait, gate);
//   - beside the kerb nobody walks into Nagi, she is not left on the ground with the corner saying what he did, Help her
//     up is not offered beside her, helped she does not ask for her photograph, or a photograph with her in it does not
//     send you back to her and put the walk's line away (walktalk.js, its incident);
//   - Mei at Hachiko has no amber speech mark over her from fourteen metres, E (or a tap) beside her does not open her
//     talk in the story's box, the corner does not then say what she asked, Riko across the crossing does not have her
//     part, or back with Mei the story is not put away with its name (walktalk.js);
//   - the first walk from the title: the office does not ring, or speaks of your car without its button lit, or is not
//     kept as heard; a street moment (Ren asking the way) cannot be answered by a choice and thanked;
//   - as the walk lands the corner does not say who has the first story with the metres and the way, or does not name
//     tonight's next moment when it is within the hour, or a phone is taught its thumbs in two lines (issue 146);
//   - nine metres from Hachiko's wall nobody sits on it beside the free place and no mark offers it, or a mark is drawn over
//     the free place beside someone seated;
//   - beside the end of Hachiko's wall nothing offers to sit and watch the crossing, or seated the camera does not stand
//     behind your shoulder framing the scramble, a drag does not turn it (and left alone it does not come back), the
//     time-lapse held (Space; on a phone its button) does not run the clock fast, or E (or a tap) does not stand you up
//     (perch.js; WALK_ONLY=sit stops after this; WALK_ONLY=loose after the street's loose things' beat, below; WALK_ONLY=film after the walk's opening, its length in seconds and timed by the clock: issue 229);
//   - on foot the corner has no Your car button, or pressed, the car does not pull in at a kerb near you; the walk's menu
//     does not list the walk's stories;
//   - beside your car, E (or a tap on the prompt) does not put you at the wheel, the car's keys are not at the foot of the
//     frame (on a phone: the hand brake, the horn and the view by the stick), it does not drive, the corner does not say
//     the speed, or once stopped nothing lets you out; the menu's Bring your car does not bring it to a kerb near you;
//   - at the wheel of your car its radio is not on, Z (on a phone the Radio button) does not turn it to the next station
//     with its card or round to Off, silent, and on again, or out of the car its radio is heard as from inside (radio.js);
//   - beside a car standing in the traffic, it is not made ready as you come near, E (or a tap) does not put you at its
//     wheel at once, its driver does not call after you in Japanese with the words under it, within sight of the koban
//     its officer does not notice, or out of it it is not offered again (game.js takeCar, taken.js);
//   - in SKY GATE's lobby the lift is not offered, is not watched from outside the tower as it climbs (mid-ride the
//     camera high over the street and in no building), or does not end at the top stop;
//   - beside Taro on SHIBUYA SKY's roof his talk's shot does not have his face in the frame over the words, or a wall or a
//     body stands before it;
//   - beside a share cycle in its port E (or a tap) does not put you on it riding, or stopped, the second button (X) does
//     not put you beside it walking it and then stand it (bike.js; NO_BIKE=1 leaves it out);
//   - at the helicopter's stick the second button does not offer the air challenges, their menu, a light check started
//     from it with its line and lamps, and left again (aerial.js; NO_AIR=1 leaves it out);
//   - on SHIBUYA SKY's roof Taro does not ask for the crossing from the helicopter (or a photograph from the roof on foot
//     is taken for it), or over the crossing in the helicopter a photograph of it is not;
//   - at the drink machines 45 m into Center Gai nothing offers a drink, the card is not charged its price, no can comes to
//     the bin, or taken it does not hand the walk back (vending.js, purse.js; tools/purse_play.js has the rest);
//   - on SHIBUYA SKY's roof the helicopter does not stand on its pad, cannot be boarded, does not show its keys (on a
//     phone: Up and Down), does not climb, the corner does not say its height, or landed, nothing lets you out
//     (NO_RIDE=1 leaves the car and the helicopter out);
//   - at the flat's building's door (home.js) the flat is not fetched, or in its hall the lift does not offer to take you up
//     to the flat (the flat itself: tools/home_play.js);
//   - in room 801 nothing offers to arrange it, arranging does not open, or a piece turned and put down leaves any piece
//     where it may not be (furnish.js; played through by pointer and touch: tools/furnish_play.js);
//   - at Center Gai's mouth the capsule machines' shopfront is not built, or facing a machine nothing offers to turn it
//     (pastimes.js; the machines, the game centre and the collection played through: tools/pastime_play.js);
//   - the field notebook: Hachiko's manhole cover looked at from beside it is not noticed, no slip comes, or the walk's
//     notebook button does not open it with its page, or it does not close (finds.js; every thing: tools/finds_play.js);
//   - the commissions: the koban by night from its square in photo mode is not kept on its note, not paid into the purse,
//     or the notebook's Commissions tab does not show its print (commissions.js; every note: tools/commissions_play.js);
//   - the calico: by day at Hachiko's plinth she is not made, or beside her a hand held out does not bring her (stray.js;
//     her places, her food and where she leads: tools/stray_play.js);
//   - at the karaoke box's door on Center Gai, the ramen shop's on the lane off it and the bar's in Nonbei Yokocho, a door is not built or does not offer
//     to go in (karaoke.js, ramen.js; played through: tools/sitdown_play.js);
//   - at the busker's pitch by Haru's nothing offers to busk in the evening when it is dry (or something does in the rain),
//     the guitar is not set out or the song does not begin, nobody comes to listen, or packing up does not hand the walk
//     back; the live house's door on Center Gai is not built or does not offer (busk.js, livehouse.js; played through:
//     tools/stage_play.js);
//   - at Nonbei Yokocho's west lane (secrets.js) the lanes are not built, or standing in the lane the game does not know it,
//     its sound is not the lane's, or its lanterns are not lit after dark (the hidden places played through:
//     tools/secrets_play.js);
//   - beside Saki at the Scramble's corner (one of the street's regulars, locals.js) no Talk to Saki, or her talk has no
//     answers, or the one chosen is not kept;
//   - at the wheel behind a taxi of the traffic on the move, the phone does not ring, E does not answer it, the call has no
//     choices, or followed the taxi the corner has no 尾行 panel with the metres to it and five dots (pursuit.js);
//   - (on a desktop) the story's last card's Walk Shibuya does not set out on the walk from a fresh page, without the
//     title, at the hour and under the sky it was given.
// Stills of each beat in out_dir.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/walk_play.js out_dir [WxH] [hour] [sky]     (390x844: a phone, by touch; hour blue|night|live, sky clear|rain)
const { chromium } = require('playwright');
const { worldFor } = require('./world_wait');
const { landPitch } = require('./land_pitch');
const { deckWalk } = require('./deck_walk');
const { wholeWatch, wholeReport, carReport, findsReport } = require('./whole_watch.js');
const { tones, flat } = require('./tone');
const { skip, whole } = require('./draw_skip');
const { logger: browserLog, watch: watchPage, expectReload, loadsOf } = require('./browser_watch'); // (what the browser says of its GPU, in the log: issue 49)
const pacing = require('./pacing_watch'); // (nobody of the crowd walks to and fro: issue 168)
const fs = require('fs');
const { answer } = require('./answer'); // (an answer chosen as a player does, past hud.js's guard: tools/answer.js)
const clipProbe = require('./clip_probe'); // (seated in your car and in the helicopter: the seat, the floor, the roof and the limbs against the vehicle's own model, issue 157)
const { drawnSeat } = require('./drawn_seat'); // (the seated sat on something drawn, not on the walking grid: issue 171)
const { keepArrays } = require('./keep_arrays'); // (and on a phone too: its arrays kept to be read)
const { measure: umbrellaHeld } = require('./umbrella_held'); // (in the rain: every umbrella held, issue 165)
const { dump: uiDump } = require('./ui_dump'); // (UI_DUMP=dir: the interface at each still, for tools/ui_fit.js)
const [,, out = '/tmp/walk-play', size = '1440x900', hour = 'night', sky = 'rain'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500;
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-watchdog'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args, logger: browserLog() });
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  if (phone) await keepArrays(ctx); // (the seated read on what a phone draws, not passed as unreadable: tools/keep_arrays.js)
  const p = await ctx.newPage();
  watchPage(p);
  // DRAW=n: one frame in n drawn (tools/draw_skip.js); STILLS=0: no still taken. The walk's beats read the page's state,
  // and at night in the rain every frame drawn whole was all of its time on a software renderer (issue 131)
  await skip(p, +(process.env.DRAW || 0));
  const errors = [];
  const lost = await require('./gl_lost').watch(p); // (a lost WebGL context said in the failure after it)
  // (a failure that leaves the walk stuck, a talk still open or a walk's line mid-way (its incident not over), and every
  // beat after it waited out its own timeout, up to 15 min each, on prompts that read "": walk1 ran 2215 s against 763 s
  // where Nagi's gate stalled, 24 November. Once stuck, the state is said and the beats after it are given 20 s each:
  // they fail as before, at once; nothing they check is changed)
  let stuck = '';
  let whoT = 0; // (when the man was chosen on the who screen: how long till he is the one played, before the fitting)
  const wf0 = p.waitForFunction.bind(p);
  // (the page loaded again by itself, a software renderer's GPU process lost and the page reloaded (glcare): what reads
  // the game first waits for it to be back, and says so, instead of reading window.__game before the page has made it.
  // A walk2 of the #220 session's threw on __game.walkLine there, a TypeError that failed the play, 25 November)
  const ev0 = p.evaluate.bind(p);
  p.evaluate = async (fn, arg) => {
    if (p.__unasked) {
      p.__unasked = false;
      const back = await wf0(() => !!(window.__game && window.__game.player), null, { timeout: 900000, polling: 500 }).then(() => true, () => false);
      console.log(back ? '(the page loaded again by itself, a GPU process lost: the game back before it was read again)' : '(the page loaded again by itself, and the game never came back in fifteen minutes)');
    }
    return ev0(fn, arg);
  };
  p.waitForFunction = (f, a, o = {}) => wf0(f, a, stuck ? { ...o, timeout: Math.min(o.timeout || 30000, 20000) } : o);
  const fail = m => {
    m = lost.tag() + m; errors.push(m); console.log(`FAIL ${m}`);
    if (!stuck) p.evaluate(gate => { const g = window.__game; if (!g || !g.dlg) return ''; const l = g.walkLine && g.walkLine(); return g.dlg.open ? 'a talk left open' : gate && l && l.w !== 'gone' ? `the walk's line never ended (${JSON.stringify(l)})` : ''; }, /she does not go/.test(m))
      .then(s => { if (s && !stuck) { stuck = s; console.log(`(the walk is stuck after that: ${s.slice(0, 200)}; the beats after it are given 20 s each)`); } }).catch(() => {});
  };
  const ok = m => console.log(`ok   ${m}`);
  // seated (issue 157): the probe reads the seat under the pelvis, the floor under the feet, the roof over the head and each
  // limb against the vehicle's own model once a second; the head through the roof past 3 cm fails, the rest print
  // (tools/clip_probe.js fails)
  const seatsSeen = new Set();
  const seatsRead = async what => {
    const R = await clipProbe.report(p);
    if (!R || R.err || !R.seatN) { fail(`${what}: the seat measure did not run (${R ? R.err || 'no reading' : 'no probe in the page'})`); return; }
    const cases = R.cases.filter(c => c.kind === 'seat' && !seatsSeen.has(c.b)); cases.forEach(c => seatsSeen.add(c.b));
    for (const c of cases) (clipProbe.fails(c) ? fail : m => console.log(`note ${m}`))(`seated, ${c.b}: ${c.depth} m, ${c.n} readings`);
    if (!cases.some(clipProbe.fails)) ok(`${what}: seated, the head under the roof (${R.seatN} readings so far${cases.length ? `; ${cases.length} more printed` : ''})`);
  };
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 200)}`));
  p.on('crash', () => fail('the page crashed (the renderer died)'));
  fs.mkdirSync(out, { recursive: true });
  await pacing.install(p);
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'high');
  if (process.env.CAM_IN === '1') await require('./cam_intrude').install(p); // (CAM_IN=1: the camera's window in nobody's body, on foot, by car and in the helicopter, issue 226; off by default, the walk check being near its time cap)
  await p.addInitScript(() => { window.__probeOnly = 'seats'; }); await clipProbe.install(p); // (the probe's seat measure alone: tools/clip_probe.js)
  await p.addInitScript(wholeWatch); // (nobody drawn in part: tools/whole_watch.js, issue 241)
  await p.addInitScript(() => { window.__happenOff = true; }); // (the street's small happenings held off: a stranger walking up mid-beat is no beat of this play's; tools/locals_play.js and tools/happen_unit.js play them)
  await p.addInitScript(require('./talk_face').hook); // (no talk's speaker under the words or the HUD: tools/talk_face.js)
  if (process.env.UX) await p.addInitScript(require('./ux_probe').hook); // (UX=file: each still's screen measured against docs/UX.md's rules, tools/ux_probe.js)
  if (process.env.LENSGUARD === '0') await p.addInitScript(() => { window.__lensGuardOff = true; }); // (the game's lens guard off, to weigh its cost)
  // someone who has never played: nothing kept (once: the page opened again from the last card keeps what it was given)
  await p.addInitScript(() => { if (!sessionStorage.getItem('wp-once')) { sessionStorage.setItem('wp-once', '1'); try { for (const k of ['bh-player', 'bh-walk', 'bh-story-late', 'bh-story-late-closed']) localStorage.removeItem(k); } catch (e) { /* storage blocked */ } } });
  const PORT = process.env.PORT || 8800;
  // (a beat waits for what it tests, up to a minute, not for a fixed time: on a slow runner the desktop page took the press
  // and read Back's state 2.5 s later, a frame before Back had been drawn, and every beat after failed with it; issue 49)
  const until = (fn, arg, ms = 60000) => p.waitForFunction(fn, arg, { timeout: ms, polling: 250 }).then(() => true, () => false);
  const stepUp = () => { const e = document.getElementById('gt-walk'); return !!e && !e.hidden; };
  const seen = s => { const e = document.querySelector(s); if (!e || e.hidden) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.display !== 'none' && c.visibility !== 'hidden'; };
  // (pressed again, measured again, when what the press brings has not come in 20 s: a click taken where the button was
  // before the page laid it out again)
  const pressFor = async (sel, fn, arg) => { await press(sel); if (!(await until(fn, arg, 20000))) { await press(sel); await until(fn, arg, 40000); } };
  const shown = (sel, ms = 20000) => until(seen, sel, ms), gone = (sel, ms = 20000) => until(new Function('s', `return !(${seen})(s)`), sel, ms);
  const title = async () => {
    if (loadsOf(p)) expectReload(p, 'the title again'); // (a load of the play's own: said as asked for, not as a GPU process lost)
    await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden && getComputedStyle(t).opacity > 0.9; }, null, { timeout: 900000, polling: 500 });
    await p.waitForTimeout(2500); // (the card's parts slide in)
  };
  const visible = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e || e.hidden) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0.05; }, sel);
  // (a button seen a moment ago and gone at the press is waited for once more, and said: the corner lays itself out again as
  // the player gets out of the car, seconds on a software renderer, and the button was seen and then laid out away, walk1 on
  // the branch routes-yield)
  const press = async sel => { if (!(await require('./press').press(p, p.locator(sel).first(), { touch: phone, timeout: 20000 }).catch(e => { fail(e.message); return null; }))) return; }; // (once on top where it is pressed, waited up to 20 s: a button seen and laid out again as you get out of the car comes back; tools/press.js)
  const shot = async n => { if (process.env.STILLS !== '0') await whole(p, () => p.screenshot({ path: `${out}/${phone ? 'phone' : 'desk'}-${n}.png`, timeout: 120000 })).catch(() => console.log(`(no still ${n})`)); if (process.env.UI_DUMP) await uiDump(p, `${process.env.UI_DUMP}/walk-${n}.json`, { ctx: phone ? 'touch' : 'desk' }).catch(() => {}); if (process.env.UX) { const r = await p.evaluate(() => window.__ux && window.__ux()).catch(() => null); if (r) fs.appendFileSync(process.env.UX, JSON.stringify({ still: n, ...r }) + '\n'); } };
  const state = () => p.evaluate(() => {
    const g = window.__game, c = g.clock, wx = g.weather ? g.weather.state : {};
    const pad = n => String(n).padStart(2, '0'), hm = m => `${pad(Math.floor(m / 60) % 24)}:${pad(Math.floor(m) % 60)}`;
    return { title: !document.getElementById('g-title').hidden, step: !!document.getElementById('gt-walk') && !document.getElementById('gt-walk').hidden,
      ask: (document.querySelector('#gt-who .gt-who-ask') || {}).textContent || '', screen: window.__game.screen ? window.__game.screen() : null, clock: { m: c.m, d: c.d, min: Math.floor(c.min), hm: hm(c.min) }, wx: { mode: wx.mode, kind: wx.kind, rain: +(wx.rain || 0).toFixed(2) },
      phase: g.story ? g.story.state.phase : null, lights: g.lights(), eyebrow: document.getElementById('gt-city').textContent,
      walkOn: document.getElementById('game-stage').classList.contains('walk-on'), where: (document.querySelector('#g-walk-where small') || {}).textContent || '', at: (document.querySelector('#g-walk-where .t') || {}).textContent || '',
      goal: !!document.querySelector('#g-story-goal.on'), xy: [g.player.x, g.player.y] };
  });

  // the title, the first time
  // the menu's Title screen (menus.js #gm-title), from the walk: the title again on its menu, with nothing of the walk
  // left on it, and the case begun from there (the play's last step; WALK_ONLY=title plays it alone, out from a fresh page)
  const titleBack = async () => {
    await press('#g-walk-acts [data-do="menu"]'); await shown('#g-menu');
    const t = await p.evaluate(() => { const e = document.getElementById('gm-title'), r = e && e.getBoundingClientRect(); return { on: !!e && !!e.closest('#gw-menu') && r.height > 0, first: !!r && r.top >= 0 && r.bottom <= innerHeight + 1, tall: innerHeight >= 640 }; }); // (in the first screen of a desktop's or a phone's; a short window scrolls to it)
    if (!t.on) fail('the walk\'s menu has no Title screen'); else if (!t.first && t.tall) fail('the walk\'s Title screen is below its first screen');
    await shot('9-menu-title');
    await p.locator('#gm-title').scrollIntoViewIfNeeded().catch(() => {});
    const loads0 = loadsOf(p); // (in place: the same page from the press to the case begun from the title, any load fails)
    await press('#gm-title'); // (in place: the walk put away and the title over the street, game.js parkTitle and putAway)
    if (!(await until(() => { const t = document.getElementById('g-title'), l = document.getElementById('g-loader'); return window.__game && t && !t.hidden && t.dataset.screen === 'menu' && l && l.hidden; }, null, 900000))) fail('Title screen: the title never opened on its menu');
    else {
      await p.waitForTimeout(2500);
      const left = await p.evaluate(() => { const v = s => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]') && e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05; }; const st = document.getElementById('game-stage'); const g = window.__game; return [(st.classList.contains('walk') || st.classList.contains('walk-on')) && 'the walk\'s stage', v('#g-walk-acts') && 'the walk\'s corner', v('#g-walk-where') && 'the walk\'s hour', v('#g-menu') && 'the menu', v('#g-story-goal.on') && 'the goal line', g.npcs.some(n => n.walk && !n.away) && 'the walk\'s people', g.player.mode !== 'foot' && `you in ${g.player.mode}`].filter(Boolean); });
      if (left.length) fail(`back at the title, left over: ${left.join(', ')}`); else ok('Title screen: the title on its menu, nothing of the walk left');
      await shot('9-title-back');
      await press('#gt-story-go'); await until(() => document.getElementById('g-title').dataset.screen === 'story', null, 20000);
      await press('#gt-play');
      if (await until(() => document.getElementById('g-title').dataset.screen === 'who', null, 5000)) { await press('#gt-who [data-c="W"]'); await p.waitForTimeout(500); await press('#gt-who-go'); }
      // (begun: the title gone and the street not the walk's; the opening's film, where it plays, is the case's first minutes)
      const where = () => p.evaluate(() => { const s = window.__game.story.state, t = document.getElementById('g-title'); return `${s.phase}/${s.beat}, title ${t.hidden ? 'gone' : t.dataset.screen}, walk ${document.getElementById('game-stage').classList.contains('walk')}`; }).catch(e => String(e).slice(0, 80));
      // (from the walk put away, the case begins on the same page, game.js putAway)
      const begun = await until(() => !!window.__game && document.getElementById('g-title').hidden && !document.getElementById('game-stage').classList.contains('walk'), null, 600000);
      if (!begun)
        fail(`from the title, the case did not begin (${await where()})`);
      else ok(`from the title, the case begins (${await where()})`);
      if (loadsOf(p) !== loads0) fail(`the page loaded again ${loadsOf(p) - loads0} time(s) between the walk's Title screen and the case begun: it is to stay in place`);
      else ok('Title screen in place: no page load from the walk to the case begun');
    }
  };
  // UPTRACE=s: every s seconds of the wall clock, the upload queue (world.js uploadStats): how many wait, how many have gone
  // by class, the page's age, where you are, the draw gate's counters (the helicopter that never warmed on the roof, #157)
  if (+process.env.UPTRACE) setInterval(() => p.evaluate(() => { const g = window.__game, u = window.OEWorld && OEWorld.uploadStats ? OEWorld.uploadStats() : null; if (!u) return null;
    return { s: Math.round(performance.now() / 1000), wait: u.waiting, sent: [u[0].n, u[1].n, u[2].n], p90: [u[0].p90, u[1].p90, u[2].p90], gate: window.__gate ? Object.assign({}, window.__gate.n) : null, at: g && g.player ? [Math.round(g.player.x), Math.round(g.player.y), Math.round(g.player.z)] : null, heli: g && g.heli && g.heli.late ? g.heli.late() : null };
  }).then(r => r && console.log('uptrace', JSON.stringify(r)), () => {}), +process.env.UPTRACE * 1000);
  if (process.env.WALK_ONLY === 'title') {
    await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.evaluate(() => { sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'night', w: 'clear' })); });
    expectReload(p, 'out on the walk at once'); await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    if (!(await until(() => document.getElementById('game-stage').classList.contains('walk-on'), null, 900000))) fail('the walk never set out');
    else { await p.waitForTimeout(3000); await titleBack(); }
    await b.close(); console.log(errors.length ? `${errors.length} failure(s)` : 'walk title: all passed'); process.exit(errors.length ? 1 : 0);
  }
  // WALK_PART=1 or 2: the walk in two halves, a runner each (tools/check.sh walk1 and walk1b; issue 192 made the whole a
  // desktop page's 1373 s here against 1016, near CI's cap of 2400). The first is the title's way in to the seat on
  // Hachiko's wall, as the whole plays it; the second sets out at once (the last card's way, at the hour and sky asked)
  // and plays from the walk's line to the end. Every beat is in one or the other; none is played twice.
  const PART = +process.env.WALK_PART || 0; // (3: out at once and from your car on, its own runner since the walk's film and its incident's calm grew the second part to CI's cap, 25 November)
  const pace = async () => { // nobody of the crowd paced, wherever the walk went (issue 168: two men under the deck walked to and fro)
    const { hard } = pacing.print(await pacing.report(p), m => console.log(m.replace(/^FAIL /, 'pace ')));
    if (hard.length) fail(`${hard.length} of the crowd walked to and fro (${hard.slice(0, 6).map(q => `walker ${q.id} at (${q.x}, ${q.y})`).join('; ')})`);
    else ok('nobody of the crowd paced to and fro');
    // (and at every talk the speaker's face clear of the words and the HUD: the owner's iPhone, 28 November 2026, Mei's
    // face under the clock and the walk's line)
    const tf = await p.evaluate(() => ({ bad: window.__talkFaces || [], n: window.__talkFaceSeen || { talks: 0 } })).catch(() => null);
    if (tf && tf.bad.length) fail(`at ${tf.bad.length} talk(s) the speaker's face was covered (${tf.bad.slice(0, 4).map(e => `${e.who}: ${e.over.map(o => `${o.what} ${Math.round(o.share * 100)}%`).join(', ')}`).join('; ')})`);
    else if (tf) ok(`at every talk (${tf.n.talks}) the speaker's face clear of the words and the HUD`);
  };
  let s;
  if (PART >= 2) {
    await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.evaluate(([t, w]) => { sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t, w })); }, [hour, sky]);
    expectReload(p, 'out on the walk at once (the second half)'); await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    if (!(await until(() => document.getElementById('game-stage').classList.contains('walk-on'), null, 900000))) { fail('the walk never set out'); await b.close(); process.exit(1); }
    await p.waitForTimeout(2500);
    s = await state();
    if (s.phase !== 'dressed' || s.goal || s.lights.story) fail(`set out at once on the walk, and the story has begun (phase ${s.phase})`);
    else ok(`the second half: out on the walk at once, ${s.clock.hm}, ${s.wx.mode}`);
    // (from your car on, WALK_PART=3: the helicopter's model is asked for once you are within 800 m of it, as you are at
    // Hachiko, and in the walk played whole it came in during the people's quarter of an hour before the roof. Here the
    // roof comes four minutes on: its model is waited for first, as that time gave it, and on the roof it must still stand
    // on its pad. Two plays on one machine, it had not come in the roof's four minutes)
    // (HELI_PREWAIT=0: not waited for here, the roof's own four minutes and its hurry, game.js heliToPad, must bring it)
    if (PART === 3 && process.env.HELI_PREWAIT !== '0') { const t0h = Date.now(), came = await until(() => window.__game.heli.loaded(), null, 600000); console.log(`(the helicopter's model ${came ? 'in' : 'not in'} after ${Math.round((Date.now() - t0h) / 1000)} s of setting out)`); }
  } else {
    // a walk kept in this browser (walk.js goOn): Continue the walk is one press, straight in, never the step page (the
    // owner found Continue asked twice, 28 November 2026); then the walk from nothing kept, as someone who never played
    if (process.env.WALK_CONT !== '0') {
      await title();
      await p.evaluate(() => { localStorage.setItem('bh-walk-talk', JSON.stringify({ last: { part: 2, met: false, done: true, inc: 'helped', rested: true }, taxi: { part: 1, met: false, done: false } })); localStorage.setItem('bh-player', 'W'); localStorage.setItem('bh-walk-intro', '1'); });
      await title();
      if (phone) await p.touchscreen.tap(w / 2, h / 2); else await p.keyboard.press('Space');
      await until(() => window.__game.screen() === 'menu', null, 20000);
      const go = await p.evaluate(() => { const e = document.getElementById('gt-walk-go'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; });
      if (!/^Continue the walk/.test(go)) fail(`a walk kept: the title's walk row reads "${go}"`);
      else {
        await shot('0-title-kept');
        await press('#gt-walk-go');
        if (await until(stepUp, null, 3000)) fail('Continue the walk opened the step page: Continue asked twice');
        else if (!(await until(() => document.getElementById('game-stage').classList.contains('walk-on'), null, 900000))) fail('Continue the walk: one press, and the walk did not set out');
        else ok(`a walk kept: "${go.slice(0, 60)}", one press and the walk goes on, no step page`);
      }
      await p.evaluate(() => { for (const k of ['bh-walk-talk', 'bh-walk-roll', 'bh-walk-intro', 'bh-player', 'bh-walk']) localStorage.removeItem(k); });
    }
    await title();
    s = await state();
    const story0 = { eyebrow: s.eyebrow, clock: s.clock };
    // the press: the street and the name, nothing to choose; a key (on a phone a tap anywhere) opens the menu
    if (s.screen !== 'press') fail(`the title does not open on its press (on "${s.screen}")`);
    else ok('the title opens on its press: the street and the name');
    await shot('0-press');
    if (phone) await p.touchscreen.tap(w / 2, h / 2); else await p.keyboard.press('Space');
    await p.waitForTimeout(1600);
    s = await state();
    if (s.screen !== 'menu') fail(`a ${phone ? 'tap' : 'key'} on the press did not open the menu (on "${s.screen}")`);
    else ok(`a ${phone ? 'tap' : 'key'} on the press opens the menu`);
    if (!(await visible('#gt-walk-go'))) fail('the title has no Walk Shibuya under the episode');
    else ok(`the title offers two ways in: "${(await p.textContent('#gt-walk-go', { timeout: 180000 })).trim()}" and "${(await p.textContent('#gt-play', { timeout: 180000 })).trim()}"`); // (a software renderer can hold the page's thread for half a minute behind the title, compiling)
    // (the ways in are one list: the story first and the one Enter takes, the walk under it (the owner's word for the launch,
    // November 2026); every row the same width and height, none bigger than another, on a desktop and a phone alike)
    { const rows = await p.$$eval('#g-title .gt-go > .btn', bs => bs.filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return { id: b.id, w: Math.round(r.width), h: Math.round(r.height), lead: b.classList.contains('primary') }; }));
      if (!rows.length || rows[0].id !== 'gt-story-go' || !rows[0].lead || rows.filter(r => r.lead).length !== 1 || !rows[1] || rows[1].id !== 'gt-walk-go') fail(`the title's list does not lead with the story, the walk under it: ${JSON.stringify(rows)}`);
      else if (rows.some(r => Math.abs(r.w - rows[0].w) > 1 || Math.abs(r.h - rows[0].h) > 1)) fail(`the title's ways in are not all one size: ${JSON.stringify(rows)}`);
      else ok(`the title's ways in, one list led by the story, the walk under it, each ${rows[0].w}x${rows[0].h}: ${rows.map(r => r.id).join(', ')}`); }
    if (await visible('#gt-walk-anew')) fail('someone who has never played is offered a New walk over nothing'); // (walk.js keptSync: tools/walk_save.js plays the walk kept and begun again)
    await shot('1-title');
    await press('#gt-walk-go'); await until(() => window.__game.screen() === 'who');
    s = await state();
    if (s.step) fail('the walk opened before who you play was chosen');
    else if (s.screen !== 'who') fail(`Walk Shibuya, pressed before who you play is chosen, did not bring who you play up (on "${s.screen}")`);
    else ok('the walk waits for who you play, on a screen of its own, as the story does');
    await p.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || !(a.animationName || '').startsWith('gt-')), null, { timeout: 8000, polling: 100 }).catch(() => {}); // wait: a still's only, the fade-in settled;  (the screen faded in: its still was taken mid-fade, the street alone)
    await shot('1-who');
    await press('#gt-who .gt-who-row [data-c="M"]'); whoT = Date.now(); await p.evaluate(() => { const t0 = performance.now(), id = setInterval(() => { const g = window.__game; if (g.playing() === g.chosen()) { window.__whoIn = Math.round((performance.now() - t0) / 100) / 10; clearInterval(id); } }, 200); }); await p.waitForTimeout(800);
    await press('#gt-who-go'); await until(stepUp);
    s = await state();
    if (!s.step) fail('who you play chosen and confirmed, the walk does not go on to its step');
    else if (await visible('#gt-story-go')) fail('the walk\'s step is up, and the menu\'s other ways in still show');
    const hours = await p.$$eval('#gt-walk [data-k="t"] button', bs => bs.map(x => [x.dataset.v, x.querySelector('small').textContent]));
    const skies = await p.$$eval('#gt-walk [data-k="w"] button', bs => bs.map(x => x.dataset.v));
    if (hours.length < 3 || hours.some(x => !/^\d\d:\d\d$/.test(x[1])) || !skies.includes('rain')) fail(`the step's hours and skies: ${JSON.stringify(hours)} ${JSON.stringify(skies)}`);
    else ok(`the step asks the hour (${hours.map(x => x.join(' ')).join(', ')}) and the sky (${skies.join(', ')})`);
    if (phone) { const bl = await p.evaluate(() => (document.getElementById('gt-blurb') || {}).textContent || ''); if (/\bEsc\b/.test(bl)) fail(`on a phone the walk's step says to press Esc ("${bl.slice(0, 80)}")`); } // (a phone has no Esc: walk.js LINE)
    await shot('2-step');
    // the hour and the sky chosen are the street behind the card
    await press(`#gt-walk [data-k="t"] [data-v="${hour}"]`); await press(`#gt-walk [data-k="w"] [data-v="${sky}"]`);
    const want = hours.find(x => x[0] === hour);
    await until(([hm, rain]) => { const g = window.__game, w = g.weather ? g.weather.state : {}; return (!hm || document.getElementById('gt-city').textContent.includes(hm)) && (!rain || (w.mode === 'rain' && w.rain > 0.3)); }, [hour !== 'live' && want ? want[1] : '', sky === 'rain']);
    await p.waitForTimeout(3000);
    s = await state();
    if (want && s.clock.hm !== want[1] && hour !== 'live') fail(`chose ${hour} (${want[1]}), and the street behind the title is at ${s.clock.hm}`);
    else if (hour !== 'live' && (s.clock.m !== story0.clock.m || s.clock.d !== story0.clock.d)) fail(`chose ${hour}, and the walk is not on the story's evening (${s.clock.d}/${s.clock.m})`);
    else if (sky === 'rain' && !(s.wx.mode === 'rain' && s.wx.rain > 0.3)) fail(`chose the rain, and it is not raining behind the title (${JSON.stringify(s.wx)})`);
    else ok(`${hour} and ${sky} chosen: the street behind the title is at ${s.clock.hm}, ${s.wx.kind}; over the card "${s.eyebrow}"`);
    if (!s.eyebrow.includes(s.clock.hm)) fail(`the card's line over the title does not say the hour chosen ("${s.eyebrow}")`);
    await shot('3-chosen');
    // back, and the title's own evening again; then the step again, as it was left
    await pressFor('#gt-walk-back', () => { const w = document.getElementById('gt-walk'), b = document.getElementById('gt-story-go'); return (!w || w.hidden) && b && !b.hidden && b.getBoundingClientRect().width > 0; }); await p.waitForTimeout(2500);
    s = await state();
    if (s.step || !(await visible('#gt-story-go'))) fail('Back did not give the menu its ways in again');
    else if (s.eyebrow !== story0.eyebrow || s.clock.hm !== story0.clock.hm) fail(`Back: the title is not the story's evening again ("${s.eyebrow}", ${s.clock.hm}; was ${story0.clock.hm})`);
    else if (sky === 'rain' && s.wx.mode === 'rain') fail('Back: the rain the walk was offered in still falls on the story\'s title');
    else ok(`Back: the story's evening again (${s.clock.hm}, ${s.wx.mode})`);
    await pressFor('#gt-walk-go', stepUp); await p.waitForTimeout(1500);
    s = await state();
    const kept = await p.$$eval('#gt-walk [aria-checked="true"]', bs => bs.map(x => x.dataset.v));
    if (!s.step || !kept.includes(hour) || !kept.includes(sky)) fail(`the step opened again does not keep what was chosen (${kept})`);
    // set out
    if (phone) await press('#gt-walk-set'); else await p.keyboard.press('Enter');
    // the walk's opening: the city from the air, its title in the bars, and a key or a tap eases down to you at once
    // (the film itself, shot by shot: tools/walk_open.js)
    const film = await until(() => { const g = window.__game, o = g.overture && g.overture(); return !!(o && o.active && o.walk); }, null, 120000);
    if (!film) fail('set out, and the walk\'s opening did not play');
    else {
      await until(() => window.__game.overture().t > 3, null, 120000);
      const f = await p.evaluate(() => ({ bars: document.getElementById('game-stage').classList.contains('letterbox'), title: !!document.querySelector('.ov-title.card'), name: (document.querySelector('.ov-title.card b') || {}).textContent || '', t: +window.__game.overture().t.toFixed(1), total: +window.__game.overture().total.toFixed(1), up: Math.round(window.__game.camera.position.y) }));
      if (!f.bars || !f.title || f.up < 150) fail(`the walk's opening: ${JSON.stringify(f)}`);
      else ok(`the walk's opening plays: "${f.name}" in the bars, ${f.up} m up at ${f.t} of ${f.total} s`);
      await shot('3-film');
      // (its length, in seconds (issue 229): a first visit's aerial holds each shot long enough to read the place, at least
      // 6 s, and at least 20 s in all before the land shot; and the film is timed by the clock, never by frames, so a 120 Hz
      // display sees the length a 60 Hz one does. Over a few seconds the film's own time is read against the frames drawn
      // and the time the game's clock was given (each frame's step, capped at 0.05 s): a film counted in frames would move
      // 1/60 s a frame)
      const len = await p.evaluate(async () => {
        const o = window.__game.overture(), sh = o.shots.map(q => ({ id: q.id, dur: q.dur, type: q.type }));
        let n = 0, given = 0, last = performance.now(), on = true;
        const tick = now => { if (!on) return; n++; given += Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
        const t0 = o.t; await new Promise(r => setTimeout(r, 6000)); on = false;
        return { sh, total: o.total, dt: o.t - t0, n, given, active: o.active };
      });
      const air = len.sh.filter(q => q.type !== 'land'), short = air.filter(q => q.dur < 6), airS = air.reduce((a, q) => a + q.dur, 0);
      if (short.length || airS < 20) fail(`the walk's opening is too short to take in: ${air.map(q => `${q.id} ${q.dur} s`).join(', ')} (${airS.toFixed(1)} s from the air)`);
      else ok(`the walk's opening: ${air.map(q => `${q.id} ${q.dur} s`).join(', ')}, ${airS.toFixed(1)} s from the air, ${len.total.toFixed(1)} s in all`);
      if (len.active && len.n > 3) {
        const byFrames = len.n / 60, r = len.dt / len.given;
        if (r < 0.6 || r > 1.4) fail(`the walk's opening is not timed by the clock: ${len.dt.toFixed(2)} s of film over ${len.n} frames given ${len.given.toFixed(2)} s (${byFrames.toFixed(2)} s if counted at 60 a second)`);
        else ok(`the walk's opening is timed by the clock: ${len.dt.toFixed(2)} s of film over ${len.n} frames given ${len.given.toFixed(2)} s`);
      } else console.log(`(the walk's opening's clock not read: too few frames drawn here (${len.n} frames in 6 s, the film ${len.active ? 'on' : 'over'}))`);
      // (and its land shot read whole, at every hundredth of it: never tipped onto the tops of heads, issue 239)
      const lp = await landPitch(p);
      if (!lp) fail('the walk\'s opening has no land shot to read');
      else if (!lp.ok) fail(`the walk's opening: ${lp.id} at k ${lp.at} looks ${lp.worst} degrees under the horizon from ${lp.y} m, past the bound of ${lp.bound} (the chase camera's own ${lp.chase}): onto the tops of heads`);
      else ok(`the walk's opening comes down looking at most ${lp.worst} degrees under the horizon (at k ${lp.at}, ${lp.y} m up; the bound ${lp.bound})`);
      if (phone) await p.touchscreen.tap(w / 2, h / 2); else await p.keyboard.press('Space');
      const ts = Date.now();
      if (!(await until(() => document.getElementById('game-stage').classList.contains('walk-on'), null, 120000))) fail(`a ${phone ? 'tap' : 'key'} in the walk's opening did not bring the walk to you`);
      else ok(`a ${phone ? 'tap' : 'key'} in the walk's opening: on the street ${((Date.now() - ts) / 1000).toFixed(1)} s later`);
    }
    if (process.env.WALK_ONLY === 'film') { await b.close(); console.log(errors.length ? `${errors.length} failure(s)` : 'walk film: all passed'); process.exit(errors.length ? 1 : 0); } // (WALK_ONLY=film stops after the opening)
    const t0 = Date.now();
    await p.waitForFunction(() => document.getElementById('game-stage').classList.contains('walk-on'), null, { timeout: 600000, polling: 500 }).catch(() => fail('set out, and the walk never came to you (no walk-on in ten minutes)'));
    await p.waitForTimeout(2500);
    s = await state();
    console.log('out:', JSON.stringify(s));
    if (s.title) fail('set out, and the title is still up');
    if (s.phase !== 'dressed' || s.goal || s.lights.story) fail(`set out on the walk, and the story has begun (phase ${s.phase}, goal ${s.goal}, its light ${s.lights.story})`);
    if (s.lights.objective) fail('the old free game\'s objective light stands in the walk');
    if (!s.where || s.at !== s.clock.hm) fail(`the corner does not say where and when you are ("${s.where}" "${s.at}", the clock ${s.clock.hm})`);
    else ok(`out in ${Math.round((Date.now() - t0) / 1000)} s: "${s.where}", ${s.at}, ${s.wx.kind}; no goal, no light`);
    // (nothing unseen over the walk's own buttons: the story's film's skip button, invisible, took the phone's taps there)
    const over = await p.evaluate(() => [...document.querySelectorAll('#g-walk-acts button')].map(b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e && b.contains(e) ? null : `${b.dataset.do} under ${e ? e.id || e.className || e.tagName : 'nothing'}${e && e.parentElement ? ` in ${e.parentElement.id || e.parentElement.className}` : ''}`; }).filter(Boolean));
    if (over.length) fail(`something unseen lies over the walk's buttons: ${over.join('; ')}`);
    await shot('4-out');
    // (nobody drawn near you with only a head over the floor: a woman's head and neck stood on the carriageway by the
    // zebra as control was handed over, her body under the road, issue 241. Each whole person within 40 m, the crowd's near
    // people and the map's, their head's height over the walk's floor where they stand, for three seconds)
    {
      const sunk = [];
      for (let k = 0; k < 6; k++) {
        sunk.push(...await p.evaluate(() => { const g = window.__game, me = g.player, R = g.crowdDraw && g.crowdDraw(), V = new THREE.Vector3(), out = [];
          const test = (who, root) => { if (!root || !root.visible) return; let h = root.userData.headBone; if (h === undefined) { h = null; root.traverse(o => { if (!h && o.isBone && /Head$/.test(o.name)) h = o; }); root.userData.headBone = h; }
            if (!h) return; root.updateMatrixWorld(true); h.getWorldPosition(V); const x = V.x, y = -V.z; if (Math.hypot(x - me.x, y - me.y) > 40) return;
            const f = g.nav.floorAt(x, y, V.y); if (f && V.y - f.z < 0.9) out.push(`${who} at (${x.toFixed(1)}, ${y.toFixed(1)}): head ${(V.y - f.z).toFixed(2)} m over the floor`); };
          if (R && R.active) for (const [i, r] of R.active) test('crowd ' + i, r.root);
          for (const n of g.npcs) if (!n.away && !n.sit && n.rig) test(n.id, n.rig.root);
          return out; }));
        await p.waitForTimeout(500);
      }
      if (sunk.length) fail(`someone drawn near you with their head at the floor: ${[...new Set(sunk)].slice(0, 4).join('; ')}`);
      else ok('everyone drawn within 40 m stands with their head over the floor');
    }
    // (and nobody drawn in part, from the page's start through the handover: a woman's head drew while her body's shader
    // was still linking and the draw gate held it, issue 241; tools/whole_watch.js)
    {
      const R = wholeReport(await p.evaluate(() => window.__whole));
      if (R.fail) { for (const l of R.lines) console.log(l); fail(R.fail); }
      else ok(`nobody drawn in part through the walk's handover (${R.lines[0]})`);
    }
    // the walk's way in, the first time from the title (game.js walkIntro): the office rings in its own voice, the corner's
    // Your car lit while the car is spoken of; passed line by line, and kept as heard
    {
      const rang = await p.waitForFunction(() => { const b = document.getElementById('gd'); return b && !b.hidden && /office/i.test(document.getElementById('gd-name').textContent); }, null, { timeout: 120000, polling: 300 }).then(() => true, () => false);
      if (!rang) fail('the first walk from the title: the office does not ring');
      else {
        let carLit = false, n = 0;
        for (let i = 0; i < 40 && (await p.evaluate(() => window.__game.dlg.open)); i++) {
          const r = await p.evaluate(() => { const g = window.__game; g.dlg.next(false); return { t: document.getElementById('gd-text').textContent, lit: !!document.querySelector('#g-walk-acts button.hl[data-do="car"]'), open: g.dlg.open }; });
          if (/car/i.test(r.t) && r.lit) { if (!carLit) await shot('4a-intro'); carLit = true; }
          if (r.open) n++;
        }
        const kept = await p.evaluate(() => { try { return localStorage.getItem('bh-walk-intro'); } catch (e) { return null; } });
        if (!carLit) fail('the office speaks of your car without the corner\'s Your car lit');
        else if (!kept) fail('the walk\'s way in is not kept as heard (it would ring every time)');
        else ok('the walk\'s way in: the office rings, your car\'s button lit while it is spoken of, kept as heard');
      }
    }
    // the walk's first minute (issue 146; docs/STORY.md "The walk's first ten minutes"): before a step is taken the corner
    // says the one thing there is to do, who has the first story and the metres and the way to them, and under the date
    // tonight's next moment when it is within the hour; on a phone the thumbs are taught in one line, not two
    {
      const f = await p.waitForFunction(() => { const q = document.querySelector('#g-walk-where .q'); return q && !q.hidden && /\d+ m/.test(q.textContent); }, null, { timeout: 60000, polling: 300 }).then(() => p.evaluate(() => {
        const q = document.querySelector('#g-walk-where .q'), tn = document.querySelector('#g-walk-where .tn'), k = document.getElementById('g-walk-keys');
        return { q: q.textContent.replace(/\s+/g, ' ').trim(), dir: !!q.querySelector('.dir'), tn: tn && !tn.hidden ? tn.textContent.replace(/\s+/g, ' ').trim() : '', keys: k ? k.querySelectorAll('span').length : 0, soon: (() => { const g = window.__game, T = g.tonight && g.tonight(); if (!T) return null; const s = T.state(g.clock.min); return s.on ? 0 : s.soon ? s.soon.inMin : null; })() };
      }), () => null);
      if (!f) fail('the first minute: the corner does not say who has the first story and how far');
      else {
        if (!f.dir) fail(`the first minute: "${f.q}" has no needle for the way`); else ok(`the first minute: the corner says "${f.q}", with the way to it`);
        if (f.soon != null && f.soon <= 60 && !f.tn) fail(`the first minute: tonight's next moment is ${f.soon} min off and the corner does not name it`);
        else if (f.tn) ok(`the first minute: tonight in the corner, "${f.tn}"`);
        if (phone && f.keys > 1) fail(`the first minute on a phone: the thumbs are taught in ${f.keys} lines over the crowd`);
      }
      await shot('4-first-minute');
    }
    // walk: the keys, or the stick by touch
    const xy0 = s.xy;
    // (four seconds of the game's own frames with the key or the stick held: a software renderer draws a frame in seconds,
    // and the game moves a twentieth of a second a frame at most)
    const steps = () => p.evaluate(async () => { const g = window.__game; for (let i = 0; i < 80; i++) { g.frame(0.05); if (i % 10 === 9) await new Promise(r => setTimeout(r, 0)); } });
    if (phone) {
      const j = await p.locator('#gt-joy').boundingBox();
      if (!j) fail('no stick on the phone\'s walk');
      else {
        const cx = j.x + j.width / 2, cy = j.y + j.height / 2, cdp = await ctx.newCDPSession(p);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy, id: 1 }] });
        for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx, y: cy - i * 6, id: 1 }] }); await p.waitForTimeout(60); }
        await steps();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      }
    } else { await p.keyboard.down('KeyW'); await steps(); await p.keyboard.up('KeyW'); }
    await p.waitForTimeout(800);
    s = await state();
    const moved = Math.hypot(s.xy[0] - xy0[0], s.xy[1] - xy0[1]);
    if (moved < 2) fail(`walked for four seconds and moved ${moved.toFixed(1)} m`);
    else ok(`walked ${moved.toFixed(1)} m`);
    await shot('5-walked');
    // none of the old free game's panels from its keys
    if (!phone) {
      for (const k of ['KeyM', 'KeyP', 'KeyQ']) { await p.keyboard.press(k); await p.waitForTimeout(500); }
      const open = await p.evaluate(() => ['g-bigmap', 'g-pass', 'g-lens', 'g-phone'].filter(id => { const e = document.getElementById(id); return e && !e.hidden; }));
      if (open.length) fail(`the old free game's keys open ${open.join(', ')} on the walk`); else ok('M, P and Q open nothing of the old free game');
      await p.evaluate(() => ['g-bigmap', 'g-pass', 'g-lens'].forEach(id => { const e = document.getElementById(id); if (e) e.hidden = true; }));
    }
    // the menu, from the walk's own button: the story offered, the old game's tour and passport not
    await press('#g-walk-acts [data-do="menu"]'); await shown('#g-menu');
    if (!(await visible('#g-menu'))) fail('the walk\'s menu button does not open the menu');
    else {
  // the walk's own menu (issue 147): the story offered; none of the map's panel (its tour, its passport, the date, the
      // clock's speed, who is played, the crowd, the old hours and weathers); the hour, the sky and Continue inside the
      // first screen; a choice of hour or sky changes the street and is put back
      const m = await p.evaluate(() => {
        const vis = s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
        const inFirst = s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; };
        const old = ['#gm-intro', '#gm-reset', '#gm-date', '#gm-speed', '#gm-who', '#gm-density', '#gm-time', '#gm-weather', '#gm-clock', '#g-menu .g-panel h2', '.gt-keys'].filter(vis);
        const native = [...document.querySelectorAll('#g-menu input')].filter(e => /date|time|datetime-local|month|week|color/.test(e.type) && e.getBoundingClientRect().height > 0).map(e => e.type);
        return { story: vis('#gm-story'), old, native, first: ['#gw-menu [data-k="t"]', '#gw-menu [data-k="w"]', '#gw-continue'].filter(q => !inFirst(q)), head: (document.querySelector('#gw-l') || {}).textContent || '' };
      });
      if (!m.story) fail('the walk\'s menu does not offer the story');
      if (m.old.length) fail(`the walk's menu still shows the map's panel: ${m.old.join(', ')}`);
      if (m.native.length) fail(`the walk's menu has a browser's own field: ${m.native.join(', ')}`);
      if (m.first.length) fail(`the walk's menu: not inside its first screen: ${m.first.join(', ')}`);
      if (m.story && !m.old.length && !m.native.length && !m.first.length) ok(`the menu "${m.head}": "${(await p.textContent('#gm-story')).trim()}", the hour, the sky and Continue in its first screen, nothing of the map's panel`);
      {
        const was = await p.evaluate(() => ({ min: window.__game.clock.min, t: (document.querySelector('#gw-menu [data-k="t"] [aria-checked="true"]') || { dataset: {} }).dataset.v || null, w: (document.querySelector('#gw-menu [data-k="w"] [aria-checked="true"]') || { dataset: {} }).dataset.v || null }));
        const other = await p.evaluate(() => { const b = document.querySelector('#gw-menu [data-k="t"] [aria-checked="false"]:not([data-v="live"])'); return b ? { v: b.dataset.v, at: b.querySelector('small').textContent } : null; });
        if (!other) fail('the walk\'s menu offers no other hour');
        else {
          await press(`#gw-menu [data-k="t"] [data-v="${other.v}"]`); await p.waitForTimeout(400);
          const now = await p.evaluate(() => ({ t: document.querySelector('#gw-menu .gw-t').textContent, on: (document.querySelector('#gw-menu [data-k="t"] [aria-checked="true"]') || { dataset: {} }).dataset.v }));
          if (now.t !== other.at || now.on !== other.v) fail(`the menu's hour "${other.v}" (${other.at}): the street is at ${now.t}, the choice marked is ${now.on}`);
          else ok(`the menu's hour: ${other.v}, ${now.t}`);
          if (was.t) await press(`#gw-menu [data-k="t"] [data-v="${was.t}"]`); else await p.evaluate(mn => { const g = window.__game; g.setClock(g.clock.y, g.clock.m, g.clock.d, mn); }, was.min);
        }
        const sky = was.w === 'rain' ? 'clear' : 'rain';
        await press(`#gw-menu [data-k="w"] [data-v="${sky}"]`); await p.waitForTimeout(400);
        const sub = await p.textContent('#gw-menu .gw-sub');
        if (!new RegExp(sky, 'i').test(sub)) fail(`the menu's sky "${sky}": its head says "${sub.trim()}"`); else ok(`the menu's sky: ${sky}`);
        if (was.w) await press(`#gw-menu [data-k="w"] [data-v="${was.w}"]`); else await p.evaluate(() => { const b = document.querySelector('#gw-menu [data-sky="clear"]'); if (b) b.click(); });
        await p.waitForTimeout(300);
      }
      // (and the walk's stories, as a game's list of side stories: each by its name, with where to look for the ones not met)
      const tales = await p.evaluate(() => { const e = document.getElementById('gm-tales'); return e && !e.hidden ? [...e.querySelectorAll('li')].map(l => `${l.dataset.s}:${l.querySelector('b').textContent}`) : []; });
      if (tales.length < 4) fail(`the walk's menu does not list its stories (${JSON.stringify(tales)})`);
      else ok(`the menu lists the walk's stories: ${tales.join(', ')}`);
      await shot('6-menu');
      // what folds away: any hour and any sky; the sound, the words and the frame rate; the keys or the thumbs' controls
      await p.evaluate(() => { for (const d of document.querySelectorAll('#gw-menu details')) d.open = true; });
      await p.waitForTimeout(300);
      {
        const f = await p.evaluate(() => { const vis = s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
          return { missing: ['#gw-clock', '#gw-menu [data-sky="snow"]', '#gw-opts #gm-sound', '#gw-opts #gm-words', '#gw-opts #gm-fps', '#gw-keys tr', '#gw-credits'].filter(q => !vis(q)), wide: document.getElementById('g-menu').scrollWidth > innerWidth + 1 }; });
        if (f.missing.length) fail(`the walk's menu, opened out, lacks ${f.missing.join(', ')}`); else ok('the menu opened out: any hour, any sky, the sound, the words, the frame rate, the keys, the credits');
        if (f.wide) fail('the walk\'s menu is wider than the screen');
      }
      await shot('6-menu-open');
      await p.evaluate(() => { for (const d of document.querySelectorAll('#gw-menu details')) d.open = false; document.getElementById('g-menu').scrollTop = 0; });
      await press('#gw-continue'); await gone('#g-menu');
      if (await visible('#g-menu')) fail('the menu\'s Continue does not shut it (off the screen, or under something)');
      // the wardrobe, from the walk's menu (wardrobe.js): the fitting opens with the street held, an outfit chosen on its
      // card is worn, a colour chosen is on its garment, and Done gives the street back
      // (first the one chosen on the who screen is the one played: a model still coming swaps him in when it has come, and
      // under the fitting's card the woman's coat was chosen and the man in his jacket judged, walk2, run 49332407587)
      if (!(await until(() => window.__game.playing() === window.__game.chosen(), undefined, 300000))) fail(`the one chosen (${await p.evaluate(() => window.__game.chosen())}) is not the one played ${Math.round((Date.now() - whoT) / 1000)} s after (${await p.evaluate(() => window.__game.playing())})`);
      else if (whoT) console.log(`(the one chosen on the who screen played ${await p.evaluate(() => window.__whoIn)} s after it was chosen)`);
      await press('#g-walk-acts [data-do="menu"]'); await shown('#g-menu');
      await p.locator('#gm-wardrobe').scrollIntoViewIfNeeded().catch(() => {});
      await press('#gm-wardrobe');
      if (!(await until(() => { const w = window.__game.wardrobe(); return !!w && w.on && !document.getElementById('g-fit').hidden; }, undefined, 20000))) fail('the menu\'s Wardrobe does not open the fitting');
      else {
        const want = await p.evaluate(() => { const sex = window.__game.playing() === 'M' ? 'M' : 'W'; return { sex, hero: sex === 'W' ? 'H_Kagami_W_coat' : 'H_Kagami_M_tweed', id: sex === 'W' ? 'coat' : 'tweed' }; });
        await press(`#g-fit [data-k="outfit"] [data-v="${want.id}"]`);
        if (!(await until(h => window.__game.player.rig.character === h && !!window.__game.player.rig.wardrobe, want.hero, 120000))) fail(`the fitting: ${want.hero} chosen on its card is not worn (${await p.evaluate(() => window.__game.player.rig.character)})`);
        else {
          await p.locator('#g-fit [data-k="outer"] [data-v="navy"]').scrollIntoViewIfNeeded().catch(() => {});
          await press('#g-fit [data-k="outer"] [data-v="navy"]');
          // (navy itself on the outer slot of the rig worn now, by its name in the hero's garments, waited for in the world:
          // the slot's uOn alone was 1 for any colour but the grey it was dyed, the coat's first oatmeal too, so the step could
          // not tell navy from no press, and failed only on a rig with no wardrobe yet; walk2, run 49332407587. Missed, the
          // state says which: tools/fit_probe.js looks at it frame by frame)
          const navy = () => { const g = window.__game, r = g.player.rig, lib = g.peopleLib, info = lib && lib.heroes && lib.heroes[r.character], G = info && info.garments;
            const i = G ? G.slots.findIndex(s => s.slot === 'outer') : -1, h = OEWardrobe.CLOTH.navy, want = [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16) / 255);
            const mats = r.wardrobe || [], got = mats.map(m => ({ on: m.userData.garm.uOn.value.getComponent(Math.max(0, i)), to: m.userData.garm.uTo.value[Math.max(0, i)].toArray().map(v => +v.toFixed(3)) }));
            return i >= 0 && got.length > 0 && got.every(q => q.on === 1 && q.to.every((v, k) => Math.abs(v - want[k]) < 0.006)); };
          if (await until(navy, undefined, 20000)) ok(`the fitting: ${want.hero} worn, its outer layer navy`);
          else fail(`the fitting: navy chosen for the outer layer is not on it (${JSON.stringify(await p.evaluate(() => { const g = window.__game, r = g.player.rig, wd = g.wardrobe(), lib = g.peopleLib, info = lib && lib.heroes && lib.heroes[r.character];
            return { ch: r.character, mats: r.wardrobe ? r.wardrobe.length : null, slots: info && info.garments ? info.garments.slots.map(s => s.slot) : null, on: r.wardrobe && r.wardrobe[0] ? r.wardrobe[0].userData.garm.uOn.value.toArray() : null, kept: wd && wd.state ? (({ W, M }) => ({ W, M }))(wd.state()) : null }; }))})`);
          await p.waitForTimeout(1500); await shot('6-wardrobe');
        }
        await p.locator('#gf-done').scrollIntoViewIfNeeded().catch(() => {});
        await press('#gf-done');
        if (!(await until(() => { const g = window.__game; return !g.wardrobe().on && !g.cine.active && !document.getElementById('game-stage').classList.contains('fitting'); }, undefined, 120000))) fail('the fitting\'s Done does not give the street back');
        else ok('the fitting\'s Done gives the street back');
        await p.evaluate(() => { const g = window.__game, w = g.wardrobe(); for (const x of ['W', 'M']) w.set(x, 'outfit', 'jacket'); localStorage.removeItem('bh.wardrobe.v1'); return g.dressPlayer(); }); // (the rest of the walk in the jacket, as its stills were taken)
      }
    }
    if (process.env.WALK_ONLY === 'fit') { await b.close(); console.log(errors.length ? `${errors.length} failure(s)` : 'walk fit: all passed'); process.exit(errors.length ? 1 : 0); } // (WALK_ONLY=fit: to the fitting's Done, its counterexample's switch)
    // the camera, by Hachiko and facing him: the photograph is the first of the views of Shibuya (walktalk.js views), its
    // name put up over the street and its picture in the menu's album
    await p.evaluate(() => { const g = window.__game, t = g.walkTalk(); if (t) t.reset(); g.spawn([381, -1040]); g.player.h = Math.atan2(374.79 - g.player.x, -1046.45 - g.player.y); g.cam.yaw = g.player.h; g.cam.pitch = 0.12; for (let i = 0; i < 10; i++) g.frame(0.05); });
    await press('#g-walk-acts [data-do="photo"]'); await until(() => document.getElementById('game-stage').classList.contains('photo'), undefined, 20000);
    if (!(await p.evaluate(() => document.getElementById('game-stage').classList.contains('photo')))) fail('the walk\'s camera button does not open photo mode');
    else {
      ok('the camera opens photo mode'); await p.waitForTimeout(600); await shot('7-photo');
      // (in the rain, with the world held by the camera: each umbrella near the lens is held, its handle at its hand, its
      // shaft clear of the body under it, no canopy in another or in a head: issue 165, tools/umbrella_held.js)
      if (sky === 'rain') { const U = await umbrellaHeld(p, { label: 'the walk in the rain, the camera up', held: true, loose: true, within: 14 }); for (const l of U.lines) console.log(l); if (U.none) fail('the page has no umbrella report to measure'); else if (U.bad.length) fail(`umbrellas not held: ${U.bad.join('; ')}`); else ok(`${U.n} open umbrellas near the lens, every one held`); }
      // the frame is the photograph's (issue 147): what the camera's controls cover, and nothing of them over the middle
      // of the frame where the subject stands (tools/ui_fit.js holds the same at every size)
      const cover = () => p.evaluate(() => {
        const W = innerWidth, H = innerHeight, mid = { l: W / 3, r: W * 2 / 3, t: H / 3, b: H * 2 / 3 }, on = [];
        let area = 0;
        for (const e of document.querySelectorAll('#g-photo, #g-photo *')) {
          const c = getComputedStyle(e), r = e.getBoundingClientRect();
          if (e.closest('[hidden]') || !(r.width > 0 && r.height > 0) || c.visibility === 'hidden') continue;
          const paints = c.backgroundImage !== 'none' || !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(c.backgroundColor) || c.backdropFilter !== 'none';
          if (!paints || [...document.querySelectorAll('#g-photo, #g-photo *')].some(o => o !== e && o.contains(e) && on.includes(o))) continue; // (a box inside a box that paints is counted once)
          on.push(e); area += r.width * r.height;
          if (r.left < mid.r && r.right > mid.l && r.top < mid.b && r.bottom > mid.t) on.mid = (on.mid || []).concat(e.id || e.className);
        }
        return { share: area / (W * H), mid: on.mid || [] };
      });
      const put = await cover(), lim = phone ? 0.0625 : 0.2;
      if (put.share > lim || put.mid.length) fail(`photo mode: the camera's controls cover ${(put.share * 100).toFixed(0)}% of the frame (${(lim * 100).toFixed(0)}% allowed)${put.mid.length ? `, and ${put.mid.join(', ')} lie over its middle` : ''}`);
      else ok(`photo mode: the controls cover ${(put.share * 100).toFixed(1)}% of the frame, none of its middle`);
      if (phone) {
        await press('#ph-adj'); await p.waitForTimeout(400);
        const out = await cover();
        if (!(await visible('#ph-time'))) fail('photo mode: Adjust does not bring out the lens\'s settings');
        else if (out.share > 0.25 || out.mid.length) fail(`photo mode, the settings out: ${(out.share * 100).toFixed(0)}% of the frame (25% allowed)${out.mid.length ? `, ${out.mid.join(', ')} over its middle` : ''}`);
        else ok(`photo mode, the settings out: ${(out.share * 100).toFixed(1)}% of the frame, none of its middle`);
        await shot('7-photo-adjust');
        await press('#ph-adj'); await p.waitForTimeout(300);
        if (!(await visible('#ph-snap'))) fail('photo mode: no shutter on the screen');
      }
      const view = await p.evaluate(() => { const g = window.__game; g.snapPhoto(); const v = g.walkTalk().views().find(q => q.id === 'hachiko'); return v ? { found: v.found, pic: !!v.pic } : null; });
      if (!view || !view.found) fail('a photograph of Hachiko from beside him is not among the views of Shibuya');
      else if (!view.pic) fail('Hachiko found, but no picture of him kept for the album');
      else ok('a photograph of Hachiko: the first of the views of Shibuya, with its picture');
      // (and the city's voice: the photograph posted to the phone's feed with his name, and the crossing's channel told:
      // voice.js, feed.js; tools/cityvoice_play.js plays the rest)
      const cv = await p.evaluate(() => { const v = window.__game.voice && window.__game.voice(); let f = null; try { f = JSON.parse(localStorage.getItem('bh-feed') || 'null'); } catch (e) { f = null; } const q = f && f.posts && f.posts[f.posts.length - 1]; return { on: !!v, news: v ? v.state.news : [], subj: q ? q.subj : null }; });
      if (!cv.on) fail('the walk has no city\'s voice (voice.js)');
      else if (cv.subj !== 'hachiko') fail(`the photograph of Hachiko is not on the phone's feed as his (${cv.subj})`);
      else if (!cv.news.includes('hachiko')) fail('the photograph of Hachiko is not news on the crossing\'s channel');
      else ok('the photograph of Hachiko: on the phone\'s feed, and news on the crossing\'s channel');
    }
    if (phone) await press('#ph-done'); else await p.keyboard.press('Escape');
    // (the camera cranes back to the chase view, 0.9 s of the game's frames, many seconds of a software renderer's; the
    // walk's buttons take no press while it moves. Read from the game, not the stage's class: the frame puts .cine on, and
    // a software renderer's next frame can be seconds after photo mode is left)
    await until(() => { const g = window.__game; return !g.photo.on && !g.cine.active; }, undefined, 120000);
    await p.waitForTimeout(800);
    { // the replay (replay.js; docs/REPLAY.md): the walk's own button opens the last of the walk, played back with the world
      // held, its panel up and nothing of the walk's corner over it; Done gives the street back (tools/replay_check.js plays it whole)
      const kept = await p.evaluate(() => window.__game.replay.stats());
      await press('#g-walk-acts [data-do="replay"]');
      if (!(await until(() => window.__game.replay.on, undefined, 20000))) fail(`the walk's Replay button does not open the replay (${kept.seconds} s kept)`);
      else {
        await p.waitForTimeout(2500);
        // (the panel laid out, whether or not it has faded: its controls fade after four seconds untouched, by design)
        const r = await p.evaluate(() => { const g = window.__game, v = s => { const e = document.querySelector(s); if (!e || e.closest('[hidden]')) return false; const c = getComputedStyle(e); return e.getBoundingClientRect().height > 0 && c.visibility !== 'hidden' && +c.opacity > 0.05; }, laid = s => { const e = document.querySelector(s); return !!e && !e.closest('[hidden]') && e.getBoundingClientRect().height > 0; }; return { t: g.replay.t, span: g.replay.span(), panel: laid('.rp-panel'), corner: ['#g-walk-acts', '#g-walk-keys', '#g-walk-where'].filter(v) }; });
        if (!r.panel) fail('the replay is open without its panel');
        if (r.corner.length) fail(`over the replay: ${r.corner.join(', ')}`);
        ok(`the replay opens on ${(r.span[1] - r.span[0]).toFixed(1)} s of the walk, its panel up, the playhead at ${(r.t - r.span[0]).toFixed(1)} s`);
        await shot('7r-replay');
        await press('.rp-top [data-do="done"]');
        if (!(await until(() => { const g = window.__game; return !g.replay.on && !g.cine.active; }, undefined, 120000))) fail('Done does not close the replay');
        else ok('Done closes the replay and gives the street back');
        await p.waitForTimeout(800);
      }
    }
    { // (the menu's album: Hachiko as his picture)
      await press('#g-walk-acts [data-do="menu"]'); await shown('#g-menu');
      const album = await p.evaluate(() => [...document.querySelectorAll('#gm-tales .gm-album li')].map(l => `${l.dataset.f}${l.querySelector('img') ? 'p' : ''}`));
      if (album.length < 6 || album[0] !== '1p') fail(`the walk's menu album: ${JSON.stringify(album)} (want Hachiko's picture first of six)`);
      else ok(`the menu's album: ${album.filter(a => a[0] === '1').length} of ${album.length} views, Hachiko's picture in it`);
      await shot('7e-album');
      await press('#gw-continue'); await gone('#g-menu');
      await p.evaluate(() => { const t = window.__game.walkTalk(); if (t) t.reset(); });
    }
    { // the field notebook (finds.js; docs/FINDS.md): a thing of the street noticed by looking at it a while, its slip at the
      // corner, and the notebook from the walk's own button with its page; tools/finds_play.js visits every thing
      const nb = await p.evaluate(async () => {
        const g = window.__game, F = g.finds; if (!F) return { why: 'no notebook' };
        const f = F.list().find(q => q.id === 'hachiko_lid'); if (!f) return { why: 'no hachiko_lid' };
        g.spawn(f.stand.slice(0, 2), undefined, f.at.slice(0, 2));
        // (made as you come near, and shown once its pictures and programs are in through the page's queue: waited on by the wall's clock)
        // (wall-clock: a find's model coming in: a load)
        for (const w0 = Date.now(); !(F.live().find(q => q.id === f.id) || {}).ready && Date.now() - w0 < 60000;) { g.frame(0.05); F.update(0.05); await new Promise(r => setTimeout(r, 50)); }
        // (the view turned to it as a hand would, from above her shoulder or a little to one side of her: straight behind her
        // at some pitches her own body stands between the lens and the lid, as finds_play.js sweeps them)
        const why = [];
        for (const [pitch, off] of [[1.05, 0], [0.75, 0.12], [0.75, -0.12], [1.3, 0], [0.4, 0.12]]) {
          for (let i = 0; i < 60 && !F.found()[f.id]; i++) {
            const L = F.live().find(q => q.id === f.id);
            if (L) { g.cam.yaw = Math.atan2(L.at[0] - g.player.x, L.at[1] - g.player.y) + off; g.cam.pitch = pitch; g.cam.yawTo = g.cam.pitchTo = null; g.cam.lastInput = 1e9; }
            g.frame(0.05); g.marks.frame(); F.update(0.05); if (g.dlg.holds && g.dlg.quit) g.dlg.quit();
            if (i % 20 === 19) await new Promise(r => setTimeout(r, 30));
          }
          if (F.found()[f.id]) break;
          const L = F.live().find(q => q.id === f.id); why.push(`${pitch}/${off}: ${L ? L.why || L.held : 'not made'}${F.lookWhy() ? ` (${F.lookWhy()})` : ''}`);
        }
        g.cam.lastInput = -10;
        const sl = document.getElementById('g-find-slip');
        return { found: !!F.found()[f.id], slip: !!sl && sl.classList.contains('on') && sl.textContent, why: why.join('; ') };
      });
      if (nb.why || !nb.found) fail(`the notebook: Hachiko's manhole cover not noticed when looked at from beside it (${JSON.stringify(nb)})`);
      else if (!nb.slip) fail('the notebook: a thing noticed and no slip at the corner');
      else { ok(`the notebook: Hachiko's manhole cover noticed by looking, its slip "${nb.slip.slice(0, 60)}"`); await shot('7n-noticed'); }
      await press('#g-walk-acts [data-do="book"]'); await shown('#g-book');
      const pg = await p.evaluate(() => { const e = document.getElementById('g-book'), P = e.querySelector('.gb-page'); return { open: !e.hidden, n: e.querySelectorAll('.gb-list li:not(.gb-tab) button').length, h3: (P.querySelector('h3') || {}).textContent || '', note: (P.querySelector('.gb-note') || {}).textContent || '' }; });
      if (!pg.open || pg.n < 1) fail(`the notebook does not open from the walk's button with a page (${JSON.stringify(pg)})`);
      else { if (phone) { await press('#g-book .gb-list li:not(.gb-tab) button'); await p.waitForTimeout(400); } ok(`the notebook opens from the walk's button: ${pg.n} page(s)`); await shot('7n-notebook'); }
      if (phone) await press('#g-book .gb-close'); else await p.keyboard.press('Escape');
      await gone('#g-book');
    }
    { // the commissions (commissions.js; docs/COMMISSIONS.md): a note in the notebook asks for the koban's red lamp after
      // dark; stood on its square at night, photo mode turned onto it, the shot is kept on the note and paid into the purse,
      // and the notebook's Commissions tab shows the print; tools/commissions_play.js plays every note
      const was = await p.evaluate(() => { const g = window.__game; return [g.clock.y, g.clock.m, g.clock.d, g.clock.min]; });
      const r = await p.evaluate(async () => {
        const g = window.__game, c = g.commissions, THREE = window.THREE; if (!c) return { why: 'no commissions on the walk' };
        c.offer('koban');
        g.setClock(g.clock.y, g.clock.m, g.clock.d, 21 * 60); g.spawn([402, -1020]);
        for (let i = 0; i < 40; i++) { g.frame(0.05); if (g.dlg.open && g.dlg.quit) g.dlg.quit(); if (i % 10 === 9) await new Promise(q => setTimeout(q, 20)); }
        const cash = g.purse().balance().cash, w = c.where('koban')[0], ph = g.photo;
        g.photoMode(true); if (!ph.on) return { why: 'photo mode did not open' };
        const pose = () => { const cam = g.camera; window.OECine.around(ph.focus, ph.az, ph.dist * Math.cos(ph.pitch), ph.dist * Math.sin(ph.pitch), cam.position); cam.position.y = Math.max(cam.position.y, g.nav.groundBelow(cam.position.x, -cam.position.z, cam.position.y) + 0.4); cam.up.set(0, 1, 0); cam.lookAt(ph.focus); cam.fov = ph.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); };
        let j = null;
        for (let a = 0; a < 360 && (!j || j.why); a += 30) { ph.focus.set(w.x, w.z, -w.y); ph.anchor.copy(ph.focus); Object.assign(ph, { az: a * Math.PI / 180, pitch: 0.1, dist: 13, fov: 55 }); pose(); j = c.judge('koban'); }
        if (j.why) { g.photoMode(false); return { why: `no place on the square met the note (${JSON.stringify(j)})` }; }
        g.snapPhoto();
        const e = c.done().koban, paid = g.purse().balance().cash - cash;
        g.photoMode(false);
        return { kept: !!e, img: !!(e && e.img), paid, pay: e ? e.pay : 0, d: j.d };
      });
      if (r.why) fail(`the commissions: ${r.why}`);
      else if (!r.kept || !r.img) fail(`the commissions: the koban by night met its note and was not kept with its print (${JSON.stringify(r)})`);
      else if (r.paid !== r.pay) fail(`the commissions: the koban's note pays ¥${r.pay} and the purse took ¥${r.paid}`);
      else {
        ok(`the commissions: the koban by night, from ${r.d} m, kept on its note and ¥${r.paid} paid`);
        await p.evaluate(() => window.__game.finds.show('@comm')); await shown('#g-book');
        const pg = await p.evaluate(() => { const e = document.getElementById('g-book'); return { notes: e.querySelectorAll('.gc-note').length, prints: e.querySelectorAll('.gc-note.done img').length }; });
        if (!pg.prints) fail(`the notebook's Commissions tab has no print (${JSON.stringify(pg)})`); else { ok(`the notebook's Commissions tab: ${pg.notes} notes, ${pg.prints} print(s)`); await shot('7c-commissions'); }
        if (phone) await press('#g-book .gb-close'); else await p.keyboard.press('Escape');
        await gone('#g-book');
      }
      await p.evaluate(w => { const g = window.__game; g.setClock(w[0], w[1], w[2], w[3]); g.commissions && g.commissions.forget(); }, was);
    }
    { // the calico (stray.js; docs/STRAY.md): by day in the shade of Hachiko's plinth, made as you come near, sitting on
      // what is drawn; beside her, a hand held out, and she comes to it; tools/stray_play.js plays her places, her food
      // and where she leads
      const was = await p.evaluate(() => { const g = window.__game; return [g.clock.y, g.clock.m, g.clock.d, g.clock.min]; });
      const r = await p.evaluate(async () => {
        const g = window.__game, S = g.stray; if (!S) return { why: 'no calico on the walk' };
        g.setClock(g.clock.y, g.clock.m, g.clock.d, 10 * 60); for (let i = 0; i < 4; i++) g.frame(0.05);
        const h = S.haunt(); if (h.id !== 'hachiko' || h.x == null) return { why: `at 10:00 her place is ${h.id}` };
        g.spawn([h.x + 1.2 * Math.sin(h.h), h.y + 1.2 * Math.cos(h.h)], undefined, [h.x, h.y]);
        for (let i = 0, w0 = Date.now(); i < 2400 && Date.now() - w0 < 900000; i++) { g.frame(0.05); S.update(0.05); if (g.dlg.open && g.dlg.quit) g.dlg.quit(); await new Promise(q => setTimeout(q, 25)); if (S.where() && i > 40 && S.cat && S.cat.ready) break; } // (and her model come: on a phone's tier it comes after she is placed, and the hand is offered once it has, walk review December 2026)
        if (!S.where()) return { why: `she was not made at Hachiko's plinth (${JSON.stringify(S.state())})` };
        const a = g.currentAction(); if (!a || !/hold out a hand/i.test(a.text)) return { why: `beside her nothing offers a hand (${a ? a.text : 'nothing'})` };
        g.interact(); for (let i = 0; i < 80; i++) { g.frame(0.05); S.update(0.05); if (i % 10 === 9) await new Promise(q => setTimeout(q, 15)); }
        const c = S.cat; return { d: +Math.hypot(c.x - g.player.x, c.y - g.player.y).toFixed(2), clip: c.clip };
      });
      if (r.why) fail(`the calico: ${r.why}`); else if (r.d > 1.0) fail(`the calico: a hand held out, and she did not come (${JSON.stringify(r)})`); else { ok(`the calico: by Hachiko's plinth at 10:00, a hand held out, she comes ${r.d} m from you (${r.clip})`); await shot('7k-calico'); }
      await p.evaluate(w => { const g = window.__game; g.setClock(w[0], w[1], w[2], w[3]); if (g.stray) g.stray.forget(); }, was);
    }
    // somewhere to sit and watch the crossing (perch.js; docs/STORY.md "The walk", *Somewhere to sit*): beside the end of
    // Hachiko's wall, E (or a tap on the prompt) sits you on it; seated, the camera stands behind your shoulder and frames
    // the scramble, a drag turns the view, Space held (on a phone the Time-lapse button) runs the evening's clock fast, the
    // stills catch the crowd waiting and then crossing, and E (or a tap) stands you up again on the square
    {
      const prompt = () => p.evaluate(() => { const m = document.getElementById('g-prompt'), t = document.getElementById('gp-text'); return m && !m.hidden && t ? t.textContent : ''; });
      const waitPrompt = re => p.waitForFunction(r => { const m = document.getElementById('g-prompt'), t = document.getElementById('gp-text'); return m && !m.hidden && t && new RegExp(r).test(t.textContent); }, re.source, { timeout: 120000, polling: 250 }).then(() => true, () => false);
      const act = async () => { if (phone) await press('#gp-main'); else await p.keyboard.press('KeyE'); await p.waitForTimeout(400); };
      const frames = n => p.evaluate(async n => { const g = window.__game; for (let i = 0; i < n; i++) { g.frame(0.05); if (i % 10 === 9) await new Promise(r => setTimeout(r, 0)); } }, n);
      const seat = await p.evaluate(() => { const g = window.__game, P = g.perch; if (!P || !P.list.length) return null; const s = P.list[0]; g.player.x = s.at[0] + s.face[0] * 1.4; g.player.y = s.at[1] + s.face[1] * 1.4; { const f = g.nav.floorAt(g.player.x, g.player.y, g.nav.terrain(g.player.x, g.player.y) + 1); if (f) g.player.z = f.z; } g.player.h = Math.atan2(-s.face[0], -s.face[1]); g.player.speed = 0; g.cam.yaw = g.player.h; g.advance(0.3); return { name: s.name }; });
      if (!seat) fail('no place to sit on the walk (game.json hero[].perches, perch.js)');
      else {
        // (the street offers the seat by a person: from nine metres off, someone of the place already sits on the wall beside
        // the free place (visitors.js, game.json visitors), and no mark is drawn over it: issues 146, 171)
        const placeMark = () => p.evaluate(() => { const e = document.querySelector('.g-walk-mark[data-k="place"]'); return e ? { o: +e.style.opacity || 0, name: e.querySelector('span').textContent } : null; });
        const here = await p.evaluate(() => [window.__game.player.x, window.__game.player.y]);
        await p.evaluate(() => { const g = window.__game, s = g.perch.list[0]; g.player.x = s.at[0] + s.face[0] * 9; g.player.y = s.at[1] + s.face[1] * 9; { const f = g.nav.floorAt(g.player.x, g.player.y, g.nav.terrain(g.player.x, g.player.y) + 1); if (f) g.player.z = f.z; } g.player.h = Math.atan2(-s.face[0], -s.face[1]); g.cam.yaw = g.player.h; g.cam.pitch = 0.1; g.advance(0.3); });
        await frames(24);
        // (the sitter's body may still be coming: the crowd's cast loads a few at a time. Within 2.5 m, as the game's seatMarks asks
        // visitors.seated: one sat 2.2 m off, the game rightly offered no mark, and a 2 m look found nobody, walk1 on stop-warm)
        const sitter = await worldFor(p, () => { const g = window.__game, s = g.perch.list[0], V = g.visitors; if (!V) return 'none'; const q = V.shown().find(v => v.sit && Math.hypot(v.x - s.at[0], v.y - s.at[1]) < 2.5); if (!q) { g.frame(0.05); return false; } return { d: +Math.hypot(q.x - s.at[0], q.y - s.at[1]).toFixed(2), who: q.character }; }, null, { timeout: 90000, polling: 300 }).then(h => h.jsonValue(), () => null);
        // (once someone sits there, the mark that offered the place while their body came fades: a few frames for it to go)
        let pm = await placeMark();
        for (let i = 0; i < 40 && sitter && sitter !== 'none' && pm && pm.o > 0.05; i++) { await frames(4); pm = await placeMark(); }
        // (and if their body is still coming, a software renderer behind another browser: the seat must be offered by its mark
        // meanwhile, never an empty wall with nothing on it, visitors.js seated)
        const waiting = !sitter || sitter === 'none';
        // (said with what was there: the one who sits by it, drawn or not, and the mark's state, so a failure says which half failed)
        const why = waiting && !(pm && pm.o > 0.05) ? await p.evaluate(() => { const g = window.__game, s = g.perch.list[0], V = g.visitors, me = g.player; const q = V ? V.groups.flatMap(G => G.people).filter(v => v.p.sit != null && Math.hypot(v.x - s.at[0], v.y - s.at[1]) < 2.5) : []; const e = document.querySelector('.g-walk-mark[data-k="place"]'); return `sitters ${JSON.stringify(q.map(v => ({ shown: !!v.shown, rig: !!v.rig, ch: v.p.look && v.p.look.character })))}; mark ${e ? `opacity ${e.style.opacity}` : 'none'}; you ${Math.hypot(me.x - s.at[0], me.y - s.at[1]).toFixed(1)} m off, mode ${me.mode || '?'}; queue ${JSON.stringify(window.OEWorld.uploadStats ? window.OEWorld.uploadStats() : null)}`; }).catch(e => String(e)) : '';
        if (waiting && !(pm && pm.o > 0.05)) fail(`nine metres from ${seat.name}, nobody sits on the wall beside the free place, and no mark offers it (${why})`);
        else if (waiting) ok(`nine metres from ${seat.name}: the one who sits beside it has not come yet (their body still loading), and the mark offers the place meanwhile ("${pm.name}")`);
        else ok(`nine metres from ${seat.name}: someone sits ${sitter.d} m from the free place (${sitter.who})`);
        // (sat on the stone drawn, not on the walking grid's wider block: a ray down through the meshes, tools/drawn_seat.js)
        for (const r of await p.evaluate(drawnSeat, { rigs: 'visitors' })) { if (r.ok === null) console.log(`(${r.who}: what is drawn under them cannot be read here: this device let go of its vertices)`); else if (!r.ok) fail(`${r.who}: not on anything drawn (${JSON.stringify(r.under)})`); else ok(`the one on the wall sits on the drawn stone (hips ${r.under.pelvis} m over it)`); }
        if (!waiting && pm && pm.o > 0.05) fail(`${seat.name} is still offered by a mark ("${pm.name}", ${pm.o}): the person beside it does that`);
        else if (!waiting) ok(`${seat.name}: no mark over it, the person beside it offers it`);
        await shot('4f-seat-mark');
        await p.evaluate(([x, y]) => { const g = window.__game; g.player.x = x; g.player.y = y; g.advance(0.2); }, here);
        await frames(6);
        if (!(await waitPrompt(/Sit and watch the crossing/))) fail(`beside ${seat.name}, nothing offers to sit ("${await prompt()}"; ${JSON.stringify(await p.evaluate(() => { const g = window.__game, s = g.perch.list[0]; return { mode: g.player.mode, at: [g.player.x, g.player.y, g.player.z], seatZ: s.z, near: !!g.perch.near(g.player.x, g.player.y, g.player.z), act: g.currentAction ? String((g.currentAction() || {}).text) : '?' }; }))})`);
        else {
          // (the first frame seated as well as the fortieth: the legs were laid along the way the root faced before it was
          // turned to the seat, and a world that went no further than that frame (on the runners) kept them out behind)
          await act(); await frames(1);
          for (const r of await p.evaluate(drawnSeat, { rigs: 'player' })) if (r.ok === false) fail(`seated, at the first frame you are not on anything drawn (${JSON.stringify(r.under)})`);
          await frames(39);
          const s = await p.evaluate(() => {
            const g = window.__game, P = g.perch, st = P.seat, c = g.camera, d = new THREE.Vector3(); c.getWorldDirection(d);
            if (!st) return { mode: g.player.mode };
            const toLook = Math.atan2(st.look[0] - c.position.x, st.look[1] + c.position.z), aim = Math.atan2(d.x, -d.z), off = Math.abs(((aim - toLook) * 180 / Math.PI + 540) % 360 - 180);
            return { mode: g.player.mode, back: Math.hypot(c.position.x - st.at[0], -c.position.z - st.at[1]), up: c.position.y - st.z, off, seen: g.player.rig.root.visible, feet: g.player.z - st.z, fov: c.fov, hand: g.player.rig.fist ? +(g.player.rig.fist(new THREE.Vector3()).y - st.z).toFixed(2) : null, inFrame: (() => { const v = g.player.rig.root.getWorldPosition(new THREE.Vector3()); v.y += 0.8; v.project(c); return Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 && v.z < 1; })() };
          });
          if (s.mode !== 'seat' || s.off == null) fail(`E beside ${seat.name}: not seated (${JSON.stringify(s)})`);
          else if (s.back > 4 || s.up < 0.8 || s.up > 2.2 || s.off > (phone ? 40 : 25) || !s.seen || !s.inFrame) fail(`seated, the camera does not frame the crossing over your shoulder (${JSON.stringify(s)})`);
          else ok(`seated on ${seat.name}: the camera ${s.back.toFixed(1)} m behind, ${s.up.toFixed(1)} m up, ${s.off.toFixed(0)}° off the crossing, fov ${s.fov.toFixed(0)}, you in the frame`);
          // (the hands in the lap, over the stone's top 0.4 m above the feet: hung straight down from a standing clip they went into it)
          if (s.hand != null && s.hand < 0.44) fail(`seated, your hand is ${s.hand} m over your feet: in the stone, not in your lap`);
          else if (s.hand != null) ok(`seated, the hands in the lap (${s.hand} m over the feet)`);
          for (const r of await p.evaluate(drawnSeat, { rigs: 'player' })) { if (r.ok === null) console.log(`(${r.who}: what is drawn under them cannot be read here: this device let go of its vertices)`); else if (!r.ok) fail(`seated, you are not on anything drawn (${JSON.stringify(r.under)})`); else ok(`seated on the drawn stone (hips ${r.under.pelvis} m over it, feet ${r.under.feet}, ${r.under.who})`); }
          if (!(await waitPrompt(/Stand up/))) fail(`seated, nothing offers to stand up ("${await prompt()}")`);
          await shot('4f-sit');
          // a drag turns the head (on a phone a finger, by touch)
          const box = await p.locator('#game-stage canvas').first().boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
          if (phone) {
            const cdp = await ctx.newCDPSession(p);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx, y: cy }] });
            for (let k = 1; k <= 6; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx + k * 25, y: cy }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          } else { await p.mouse.move(cx, cy); await p.mouse.down(); for (let k = 1; k <= 6; k++) await p.mouse.move(cx + k * 25, cy); await p.mouse.up(); }
          const yaw = await p.evaluate(() => window.__game.perch.look.yaw);
          if (Math.abs(yaw) < 0.2) fail(`seated, a drag does not turn the view (yaw ${yaw.toFixed(2)})`);
          else ok(`a drag turns the head ${(yaw * 180 / Math.PI).toFixed(0)}°`);
          await frames(4); await shot('4g-sit-look');
          await frames(200); // (left alone, the view comes back round to the crossing)
          const back = await p.evaluate(() => window.__game.perch.look.yaw);
          if (Math.abs(back) > 0.1) fail(`left alone ten seconds, the view does not come back to the crossing (yaw ${back.toFixed(2)})`);
          // the evening let pass: Space held, or on a phone the Time-lapse button
          const m0 = await p.evaluate(() => window.__game.clock.min);
          if (phone) {
            const tl = await p.evaluate(() => { const b = document.getElementById('gt-jump'); return b && !b.hidden && b.getBoundingClientRect().width > 0 ? b.textContent : ''; });
            if (!/Time-lapse/.test(tl)) fail(`seated on a phone, no Time-lapse button ("${tl}")`);
            const r = await p.locator('#gt-jump').boundingBox(), cdp = await ctx.newCDPSession(p);
            if (r && r.width) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }] });
            await frames(40);
            if (r && r.width) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          } else { await p.keyboard.down('Space'); await frames(40); await p.keyboard.up('Space'); }
          const m1 = await p.evaluate(() => window.__game.clock.min), dm = ((m1 - m0) + 1440) % 1440;
          if (dm < 3) fail(`held, the time-lapse does not run the clock fast (${dm.toFixed(1)} minutes in two seconds)`);
          else ok(`held two seconds, the evening runs on ${dm.toFixed(1)} minutes`);
          // the crowd waiting, then everyone going: the scramble's all-walk phase caught in a still
          const go = await p.evaluate(async () => {
            const g = window.__game, j = g.junctions.scrambles.find(q => Math.hypot(q.x - g.player.x, q.y - g.player.y) < 120);
            if (!j) return null;
            for (let i = 0; i < 160 && j.ph === 3; i++) g.advance(0.5); // (to the wait first)
            for (let i = 0; i < 240 && j.ph !== 3; i++) g.advance(0.5);
            for (let i = 0; i < 80; i++) { g.frame(0.05); if (i % 10 === 9) await new Promise(r => setTimeout(r, 0)); }
            return j.ph === 3;
          });
          if (go === null) console.log('(no scramble near the seat)');
          else if (!go) fail('seated, the scramble never turned to all-walk in two minutes');
          else { ok('the scramble crossing, from the seat'); await shot('4h-sit-go'); }
          await act(); await frames(30);
          // (g.frame steps the world and the camera, not the HUD: the button's label is set in a drawn frame, and on a
          // slow runner none may have come in those 30; run 473 read the seat's label after standing. Up to 10 s for one.)
          if (phone) await p.waitForFunction(() => window.__game.player.mode !== 'foot' || !/Time-lapse/.test(document.getElementById('gt-jump').textContent), null, { timeout: 30000 }).catch(() => {}); // wait: judged on the next lines, up
          const up = await p.evaluate(() => { const g = window.__game, P = g.perch; return { mode: g.player.mode, seat: !!P.seat, z: g.player.z, ground: g.nav.floorAt(g.player.x, g.player.y, g.player.z + 1), jump: document.getElementById('gt-jump').textContent }; });
          if (up.mode !== 'foot' || up.seat) fail(`E seated does not stand you up (${JSON.stringify(up)})`);
          else ok(`stood up, on foot again${phone ? ` (the button reads "${up.jump}")` : ''}`);
          if (phone && /Time-lapse/.test(up.jump)) fail('stood up, the phone\'s button still reads Time-lapse');
          await shot('4i-stood');
          { // (sat on once, the seat is the player's to come back to: no mark over it again)
            await frames(20);
            const pm2 = await placeMark();
            if (pm2 && pm2.o > 0.05) fail(`sat on once, ${seat.name} is still marked`); else ok(`sat on once, ${seat.name} is no longer marked`);
          }
        }
      }
      if (process.env.WALK_ONLY === 'sit') { await b.close(); console.log(errors.length ? `${errors.length} failure(s)` : 'walk sit: all passed'); process.exit(errors.length ? 1 : 0); }
    }
    // (the decks over the roads: stood on, and gone up to from their stairs, issue 212: tools/deck_walk.js. Last in the
    // first part, as it sets the walker down on each deck)
    if (PART === 1) { const db = await deckWalk(p, l => { if (l.startsWith('FAIL')) fail(l.slice(5)); else ok(l.slice(5)); }); if (db) console.log(`(${db} deck check(s) failed)`); }
    // your soles on the floor when the body stands under it (tools/plant_floor.js)
    if (PART === 1) { const pf = await require('./plant_floor').probe(p); for (const x of pf) fail(`the soles: ${x}`); if (!pf.length) ok('the soles: a body 8 cm under its floor planted onto it'); }
    // the viewfinder takes the play's words off in the frame it comes up (tools/photo_hud_check.js)
    if (PART === 1) { const pf = await require('./photo_hud_check').probe(p); for (const x of pf) fail(`the viewfinder: ${x}`); if (!pf.length) ok('the viewfinder up, standing and setting out: none of the play\'s words drawn'); }
    if (PART === 1) { await pace(); await b.close(); console.log(errors.length ? `FAIL ${errors.length}` : 'ok   the walk\'s first half: the title\'s way in, out on the street, the camera and the seat'); process.exit(errors.length ? 1 : 0); }
  }
  // your car at the kerb and the helicopter on SHIBUYA SKY's roof (docs/STORY.md "The walk": a free ride's own car, a
  // flight's own aircraft): in by E or a tap on the prompt, their keys at the foot of the frame the first time, the speed
  // (and in the air the height) in the corner, the phone's buttons for each, out again once stopped or landed
  if (!process.env.NO_RIDE) {
    const prompt = () => p.evaluate(() => { const m = document.getElementById('g-prompt'), t = document.getElementById('gp-text'); return m && !m.hidden && t ? t.textContent : ''; });
    const waitPrompt = re => p.waitForFunction(r => { const m = document.getElementById('g-prompt'), t = document.getElementById('gp-text'); return m && !m.hidden && t && new RegExp(r).test(t.textContent); }, re.source, { timeout: 120000, polling: 250 }).then(() => true, () => false);
    // (on a phone, the prompt is tapped where it is: nothing may lie over it, as the car's buttons once did over Get out)
    const act = async () => {
      if (phone) {
        const over = await p.evaluate(() => { const b = document.getElementById('gp-main'), r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return `nothing: it is off the screen at (${Math.round(x)}, ${Math.round(y)})`; const e = document.elementFromPoint(x, y); return e && !b.contains(e) ? (e.id || e.className || e.tagName) : ''; });
        if (over) { // (and why: the prompt's way up to the page, each with what lets a tap through it or hides it)
          const why = await p.evaluate(() => { const out = []; for (let e = document.getElementById('gp-main'); e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); out.push(`${e.id || e.className || e.tagName}[${c.display} ${c.visibility} pe:${c.pointerEvents} op:${c.opacity} z:${c.zIndex}${e.hidden ? ' hidden' : ''}]`); } const g = window.__game; return `${out.join(' < ')}; mode ${g.player.mode}, stage ${document.getElementById('game-stage').className}`; }).catch(e => String(e).slice(0, 80));
          fail(`on a phone, ${over} lies over the prompt ("${await prompt()}"; ${why})`);
        }
        await press('#gp-main');
      } else await p.keyboard.press('KeyE');
      await p.waitForTimeout(400);
    };
    const corner = () => p.evaluate(() => { const e = document.querySelector('#g-walk-where .g'); return e && !e.hidden ? e.textContent : ''; });
    const keyLine = () => p.evaluate(() => { const e = document.getElementById('g-walk-keys'); return e && e.classList.contains('on') ? e.textContent : ''; });
    // (the line changes on the page's next frame drawn, which on a software renderer can be seconds after the step: waited for, up to a minute)
    const keysFor = re => p.waitForFunction(r => { const e = document.getElementById('g-walk-keys'); return e && e.classList.contains('on') && new RegExp(r, 'i').test(e.textContent); }, re.source, { timeout: 60000, polling: 250 }).then(() => true, () => false);
    const listed = sel => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).display !== 'none'; }).map(e => e.textContent.trim()), sel);
    const mode = () => p.evaluate(() => window.__game.player.mode);
    // (a key or a phone's button held for some seconds of the game's own time, a twentieth of a second a frame with the
    // camera following each, as a player's frames do: a software renderer's own frames are too slow to hold it for, and
    // advance() moves the world without the camera, which was left tens of metres behind the car for the still)
    const hold = (key, s) => p.evaluate(async ([k, t]) => { const g = window.__game; g.keys.add(k); try { for (let i = 0; i < Math.round(t / 0.05); i++) { g.frame(0.05); if (i % 10 === 9) await new Promise(r => setTimeout(r, 0)); } } finally { g.keys.delete(k); } }, [key, s]);
    // someone with something to say (walktalk.js; docs/STORY.md "People with something to say"): Mei at Hachiko, with a
    // part of a story, has an amber speech mark over her head from across the plaza and her name under it close to; E (or a
    // tap) beside her opens her talk in the story's box; what she asks is under the hour with the metres to it; Riko, across
    // the crossing, has her part; back with Mei (Riko there already, never seen going), the story is put away with its name
    if (PART !== 3) { // (WALK_PART=3 plays from your car on: the walk's people are the second part's)
      const talk = (id, near = 2) => p.evaluate(([id, near]) => { const g = window.__game, n = g.npcs.find(q => q.id === id); if (!n) return false; const a = Math.atan2(g.player.x - n.x, g.player.y - n.y) || 0; g.player.x = n.x + Math.sin(a) * near; g.player.y = n.y + Math.cos(a) * near; g.player.z = n.z; g.player.h = a + Math.PI; g.player.speed = 0; g.advance(0.3); return true; }, [id, near]);
      const through = () => p.evaluate(() => { const g = window.__game; for (let i = 0; i < 60 && g.dlg.open; i++) g.dlg.next(false); return g.dlg.open; });
      const errandNow = () => p.evaluate(() => { const e = document.querySelector('#g-walk-where .q'); return e && !e.hidden ? e.textContent : ''; });
      // (the corner and the marks are the page's own frames' to draw: waited for, a software renderer's frame being seconds long)
      const errandIs = re => p.waitForFunction(r => { const e = document.querySelector('#g-walk-where .q'); return e && !e.hidden && new RegExp(r).test(e.textContent); }, re.source, { timeout: 90000, polling: 500 }).then(() => true, () => false);
      // the walk's line (walktalk.js, its incident; docs/STORY.md "The walk's line"): beside the kerb you came down at a woman
      // is walked into and left on the ground; the corner says what he did; beside her Help her up is offered, and taken,
      // she speaks and asks for her photograph; a photograph with her in it sends you back to her, and the story is put away
      {
        const line = () => p.evaluate(() => (window.__game && window.__game.walkLine ? window.__game.walkLine() : null)).catch(() => null); // (null while the page loads again: a lost context it could not take back, glcare.js)
        const beside = near => p.evaluate(near => { const g = window.__game, n = g.npcById('nagi'); g.spawn([n.x + near * 0.55, n.y - near * 0.83]); const a = Math.atan2(n.x - g.player.x, n.y - g.player.y); g.player.h = a; g.cam.yaw = a; for (let i = 0; i < 6; i++) g.frame(0.05); }, near);
        const drawnN = await p.waitForFunction(() => { const n = window.__game.npcById('nagi'); return n && !n.rig.pending; }, null, { timeout: 600000, polling: 1000 }).then(() => true, () => false);
        // (played as a returning visit, the owner's still of 27 November 2026: this browser kept her fall from a visit before
        // but not her first part, and Oda's story is under way. The incident plays again, the corner leads to her and not
        // to Oda's goal, and her first words are about the fall this visit saw: walktalk.js again(), the arming a page
        // load does)
        const visit = await p.evaluate(() => window.__game.walkTalk().again({ last: { part: 0, met: false, done: false, inc: 'helped' }, taxi: { part: 1, met: false, done: false } }));
        if (!visit || visit.ph !== 'wait') fail(`a returning visit with her fall kept and her first part unsaid: the incident is not played again (${JSON.stringify(visit)})`);
        if (!drawnN) fail(`Nagi is not drawn ten minutes after setting out: ${JSON.stringify(await p.evaluate(() => { const g = window.__game, n = g.npcById('nagi'); return n ? { at: [Math.round(n.x), Math.round(n.y)], away: !!n.away, pending: !!n.rig.pending, loading: !!n.loading, you: [Math.round(g.player.x), Math.round(g.player.y)], mode: g.player.mode } : 'none'; }))}`);
        else {
          await beside(4);
          if (!(await errandIs(/photographing the screens/))) fail(`a returning visit, the incident to come: the corner says "${await errandNow()}", not its lead to her`);
          else ok('a returning visit with Oda\'s story under way: the incident plays again, and the corner leads to her');
          // (the man's character comes too, then the page's own frames set him off and carry him to her)
          await p.waitForFunction(() => window.__game.walkLine().ph !== 'wait', null, { timeout: 600000, polling: 250 }).catch(() => {});
          // (the line goes by the page's own frames: seconds each on a software renderer. At the blue hour's crowd on a desktop's
          // page ten minutes ran out with him 2.8 m from her and still closing: waited on while he gains on her, up to 30 min)
          for (let t0 = Date.now(), best = Infinity; Date.now() - t0 < 1800000;) {
            if (await p.waitForFunction(() => /down|up/.test(window.__game.walkLine().ph), null, { timeout: 120000, polling: 250 }).then(() => true, () => false)) break;
            // (on while it moves on: in its calm the control's seconds count up, and once he comes he gains on her. A page
            // so slow that its calm outlasted one wait read as no progress and the line was given up, 8 s into control)
            const at = await p.evaluate(() => { const l = window.__game.walkLine(), n = window.__game.npcById('nagi'); return l && l.man && n ? Math.hypot(l.man[0] - n.x, l.man[1] - n.y) - (l.ph === 'wait' ? l.ctl : 0) : null; }).catch(() => null);
            if (at == null || at > best - 0.05) break; best = at;
          }
          const l = await line();
          // (not in the first calm of control, and a man running: issue 229)
          if (l.startedAt == null || l.startedAt < 24.9) fail(`the walk's line began ${l.startedAt} s into control, inside its calm of 25 s`);
          if (!(l.v >= 4)) fail(`the walk's line: he came at ${l.v} m/s, a walk, not a run`);
          if (l.gait !== 'Run') fail(`the walk's line: he came at ${l.v} m/s playing ${l.gait || 'nothing'}, not running (a figure sliding upright)`);
          if (l.ph !== 'down' || l.at[2] !== 'down') fail(`the walk's line: nobody walked into her, or she is not on the ground (${JSON.stringify(l)})`);
          else {
            ok(`the walk's line: he walked into her and walked on (he is at ${l.man}); she is on the ground`);
            if (!(await errandIs(/walked into her/))) fail(`she is on the ground and the corner does not say what he did ("${await errandNow()}")`);
            await shot('4a-down');
            await beside(1.7);
            if (!(await waitPrompt(/Help her up/))) fail(`beside her on the ground, nothing offers to help her up ("${await prompt()}")`);
            else {
              await act();
              await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 40; i++) g.frame(0.05); });
              const box = await p.evaluate(() => { const b = document.getElementById('gd'); return b && !b.hidden ? document.getElementById('gd-name').textContent : ''; });
              const words = await p.evaluate(() => { const l = window.__game.dlg.line; return l ? l.text : ''; }); // (the line as it is said, not as far as it is typed: hud.js dlg.line)
              const up = await line();
              if (!/^Thank/.test(words)) fail(`helped up, her first words are not her thanks for it ("${words.slice(0, 120)}")`);
              if (!/Nagi/.test(box) || up.at[2] !== 'up') fail(`helped up, she is not on her feet and speaking ("${box}", ${JSON.stringify(up)})`);
              else ok('Help her up: she is on her feet, and speaks');
              await shot('4a-helped');
              await through();
              if (!(await errandIs(/Photograph Nagi/))) fail(`she does not ask for her photograph ("${await errandNow()}")`);
              else {
                await beside(3.2);
                const back = await p.evaluate(() => { const g = window.__game; g.photoMode(true); g.snapPhoto(); g.photoMode(false); for (let i = 0; i < 6; i++) g.frame(0.05); const e = g.walkTalk().errand(); return e ? e.text : ''; });
                if (!/Back to Nagi/.test(back)) fail(`a photograph with her in it is not the one she asked for ("${back}")`);
                else {
                  await beside(1.7);
                  if (!(await waitPrompt(/Talk to Nagi/))) fail('the photograph taken, she has nothing to say');
                  else {
                    await act(); await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 40; i++) g.frame(0.05); });
                    await shot('4a-last-train');
                    await through();
                    const st = await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 10; i++) g.frame(0.05); return (g.walkTalk().state().last || {}); });
                    if (!st.done || st.inc !== 'helped') fail(`her story is not put away (${JSON.stringify(st)})`);
                    else ok('her photograph taken and shown: The last train is put away, the 0:33 named');
                    if (!(await errandIs(/Drive to 109/))) fail(`her story told, the corner does not go back to Oda's ("${await errandNow()}")`);
                    // the line's end (walktalk.js wait, gate; game.js waitWith): by the wall, Wait with her sits the two of you and
                    // the night passes until a few minutes before her train; she stands, walks to the station's front, asks for one
                    // more photograph, takes yours, goes in along the walkway and turns round, and is gone
                    const clockWas = await p.evaluate(() => { const c = window.__game.clock; return [c.y, c.m, c.d, c.min]; }); // (put back after: the beats after this one at the walk's own hour)
                    await p.evaluate(() => { const g = window.__game, n = g.npcById('nagi'); g.npcMove(n, [372.6, -1043.2]); g.setClock(g.clock.y, g.clock.m, g.clock.d, 20); g.spawn([n.x + 0.9, n.y + 1.6]); g.player.h = Math.atan2(-0.9, -1.6); g.cam.yaw = g.player.h; for (let i = 0; i < 6; i++) g.frame(0.05); });
                    if (!(await waitPrompt(/Wait with her for the last train/))) fail(`by the wall, her story told, nothing offers to wait with her ("${await prompt()}")`);
                    else {
                      await act();
                      const sat = await p.evaluate(() => { const g = window.__game, n = g.npcById('nagi'); return { me: g.player.mode, her: !!n.sit, wait: g.walkLine().wait }; });
                      if (sat.me !== 'seat' || !sat.her || !sat.wait) fail(`Wait with her: not the two of them sat on the wall (${JSON.stringify(sat)})`);
                      else ok('Wait with her: the two of you on Hachiko\'s wall, the night passing');
                      // (her sit is laid on in her next pose, and the seat's thigh slope comes to rest a step a frame: measured after
                      // a second of the game's own clock, not the wall's. Beside another browser no frame had run in the 400 ms act()
                      // waits, and she was read standing, her hips 0.52 m over the stone, or half sat, 0.026: issue 211)
                      await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 20; i++) g.frame(0.05); });
                      for (const r of await p.evaluate(drawnSeat, { rigs: ['nagi'] })) { if (r.ok === null) console.log(`(${r.who}: what is drawn under them cannot be read here: this device let go of its vertices)`); else if (!r.ok) fail(`Wait with her: ${r.who} is not sat on anything drawn (${JSON.stringify(r.under)})`); else ok(`Wait with her: ${r.who} on the drawn stone`); }
                      await shot('4b-wait');
                      if (!(await p.waitForFunction(() => window.__game.walkLine().gate === 'ask', null, { timeout: 900000, polling: 500 }).then(() => true, () => false))) fail(`she never came to the station's front (${JSON.stringify(await line())})`);
                      else {
                        const up = await p.evaluate(() => { const g = window.__game; return { me: g.player.mode, min: Math.round(g.clock.min) }; });
                        if (up.me !== 'foot' || up.min < 25 || up.min > 33) fail(`the wait did not end on your feet a few minutes before 0:33 (${JSON.stringify(up)})`);
                        else ok(`the wait ended at ${up.min} minutes past midnight; she walked to the station's front`);
                        await beside(1.8);
                        if (!(await waitPrompt(/Talk to Nagi/))) fail('at the station she has nothing to say');
                        else {
                          await act(); await through();
                          if ((await line()).gate !== 'shot') fail(`at the station she does not ask for one more photograph (${JSON.stringify(await line())})`);
                          await beside(3.2);
                          await p.evaluate(() => { const g = window.__game; g.photoMode(true); g.snapPhoto(); g.photoMode(false); for (let i = 0; i < 30; i++) g.frame(0.05); });
                          await beside(1.8);
                          if ((await line()).gate !== 'shown' || !(await waitPrompt(/Talk to Nagi/))) fail(`her last photograph is not the one she asked for (${JSON.stringify(await line())})`);
                          else {
                            // (her talk opens in a frame after E: up to a second of the game's clock after each press, not 600 ms of the
                            // wall's. Beside another browser the three presses ran out before it opened, the talk was left unread, and she
                            // never went: issue 211)
                            for (let k = 0; k < 3 && !(await p.evaluate(() => window.__game.dlg.open)); k++) { await act(); await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 20 && !g.dlg.open; i++) g.frame(0.05); }); }
                            // (what she says when shown it, a pause of 900 ms of the wall's clock, then her last words, and only then does
                            // she go: walktalk.js gateTalk. Each talk read as it opens, until she goes, the page's frames and the wall's
                            // clock both running. Read twice with 1.5 s between, her last words opened after the second read on a slow
                            // machine and stayed open: she never went, and every talk after it was shut out: issue 211)
                            // (wall-clock: the talk's pauses are the page's own wall clock, walktalk.js gateTalk)
                            for (let t0 = Date.now(); Date.now() - t0 < 120000;) {
                              await through();
                              if (await p.evaluate(() => window.__game.walkLine().gate === 'going')) break;
                              await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 4 && !g.dlg.open; i++) g.frame(0.05); });
                              await p.waitForTimeout(250);
                            }
                            await shot('4b-goes');
                            const gone = await p.waitForFunction(() => window.__game.walkLine().w === 'gone', null, { timeout: 600000, polling: 500 }).then(() => true, () => false);
                            const hid = await p.evaluate(() => { const n = window.__game.npcById('nagi'); return !!n.away && !n.rig.root.visible; });
                            if (!gone || !hid) fail(`she does not go (${JSON.stringify(await line())}, hidden ${hid})`);
                            else ok('she took yours, went in along the walkway, turned round, and is gone');
                            await p.evaluate(c => { const g = window.__game; g.setClock(...c); g.spawn([376.9, -1013.1]); }, clockWas); // (and back where the walk sets out: from the station's side the next beat's camera stood in its pillars)
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
      // the free stories (walktalk.js, the owner's structure of 28 November 2026): her story told, the five are open in any
      // order; standing nearest Shun the corner leads to him, and he opens cold, with nobody named who sent you
      await p.evaluate(() => { const t = window.__game.walkTalk(); if (t) t.startAt('hachiko'); });
      if (await p.waitForFunction(() => { const n = window.__game.npcById('shun'); return n && !n.rig.pending; }, null, { timeout: 600000, polling: 1000 }).then(() => true, () => false)) {
        await talk('shun', 12);
        if (!(await errandIs(/Shun has something to say/))) fail(`her story told, nearest Shun: the corner says "${await errandNow()}", not his`);
        else {
          await talk('shun', 1.6);
          if (!(await waitPrompt(/Talk to Shun/))) fail(`beside Shun with his story open, nothing offers to talk ("${await prompt()}")`);
          else {
            await act(); await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 40; i++) g.frame(0.05); });
            const words = await p.evaluate(() => { const l = window.__game.dlg.line; return l ? l.text : ''; }); // (the whole line: read off the box it was "Th", two letters typed, run 560)
            const cold = await p.evaluate(() => (window.__game.walkTalk().people.find(q => q.npc === 'shun') || { parts: [{ lines: [''] }] }).parts[0].lines[0]);
            if (!words || words !== cold) fail(`Shun first, his opening is not his cold one ("${words.slice(0, 80)}")`);
            else ok(`a free story first: nearest Shun, the corner his, and he opens cold ("${words.slice(0, 40)}...")`);
            await shot('4a-shun-cold');
            await through();
          }
        }
      } else fail('Shun is not drawn ten minutes after setting out');
      await p.evaluate(() => { const t = window.__game.walkTalk(); if (t) t.startAt('hachiko'); }); // (Mei's turn: the walk's line before hers told)
      // (Mei and Riko drawn first: a character's pictures go to the GPU a frame at a time, minutes on a software renderer)
      const drawn = await p.waitForFunction(() => window.__game.npcs.filter(n => n.id === 'mei' || n.id === 'riko').every(n => !n.rig.pending), null, { timeout: 600000, polling: 1000 }).then(() => true, () => false);
      if (!drawn) fail('Mei and Riko are not drawn ten minutes after setting out');
      if (!(await talk('mei', 14))) fail('no Mei on the walk (game.json npcs: mei)');
      else {
        await p.evaluate(() => { const g = window.__game, n = g.npcs.find(q => q.id === 'mei'); g.cam.yaw = Math.atan2(n.x - g.player.x, n.y - g.player.y); for (let i = 0; i < 8; i++) g.frame(0.05); });
        await p.waitForFunction(() => [...document.querySelectorAll('.g-walk-mark')].some(e => +e.style.opacity > 0.3 && e.dataset.k === 'story'), null, { timeout: 90000, polling: 500 }).catch(() => {}); // (the mark that is judged, not any mark: a seat's may be up already)
        const mk = await p.evaluate(() => [...document.querySelectorAll('.g-walk-mark')].filter(e => +e.style.opacity > 0.3).map(e => e.dataset.k));
        if (!mk.includes('story')) fail(`fourteen metres from Mei, no amber speech mark over anyone (kept off the words: ${await p.evaluate(() => window.__marksWords || 'none')}; ${JSON.stringify(mk)}; ${JSON.stringify(await p.evaluate(() => { const g = window.__game, t = g.walkTalk(), n = g.npcs.find(q => q.id === 'mei'); return { want: t.want('mei'), dlg: g.dlg.open, photo: g.photo.on, mode: g.player.mode, d: Math.hypot(n.x - g.player.x, n.y - g.player.y).toFixed(1), seen: !!n.rig.root.visible, stage: document.getElementById('game-stage').className }; }))})`);
        else ok(`speech marks from fourteen metres: ${mk.join(', ')}`);
        await shot('4b-marks');
        await talk('mei', 1.6);
        if (!(await waitPrompt(/Talk to Mei/))) fail(`beside Mei, nothing offers to talk ("${await prompt()}")`);
        else {
          await act();
          await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 40; i++) g.frame(0.05); });
          const box = await p.evaluate(() => { const b = document.getElementById('gd'); return b && !b.hidden ? document.getElementById('gd-name').textContent : ''; });
          if (!/Mei/.test(box)) fail(`E beside Mei: no talk in the box ("${box}")`);
          else ok(`E beside Mei: "${box}" in the story's box`);
          await shot('4c-talk');
          if (await through()) fail('Mei\'s talk does not end');
          await errandIs(/Riko/);
          const e1 = await errandNow();
          if (!/Riko/.test(e1)) fail(`after Mei's talk, the corner does not say what she asked ("${e1}")`);
          else ok(`the corner: "${e1}"`);
          await shot('4d-asked');
          await talk('riko', 1.6);
          if (!(await waitPrompt(/Talk to Riko/))) fail(`beside Riko, nothing offers to talk ("${await prompt()}")`);
          else {
            await act(); await through();
            await errandIs(/Mei/);
            const e2 = await errandNow();
            if (!/Mei/.test(e2)) fail(`after Riko's talk, the corner does not send you back to Mei ("${e2}")`);
            // back across: Riko goes ahead unseen (the camera turned from her as you walk away)
            await talk('mei', 6);
            await p.evaluate(() => { const g = window.__game, n = g.npcs.find(q => q.id === 'mei'); g.cam.yaw = Math.atan2(n.x - g.player.x, n.y - g.player.y); for (let i = 0; i < 6; i++) g.frame(0.05); });
            const met = await p.evaluate(() => { const g = window.__game, a = g.npcs.find(q => q.id === 'mei'), b = g.npcs.find(q => q.id === 'riko'); return Math.hypot(a.x - b.x, a.y - b.y); });
            if (met > 4) console.log(`(Riko is ${met.toFixed(0)} m from Mei: she goes only when nobody sees her)`);
            else ok(`Riko waits by Mei (${met.toFixed(1)} m), never seen going`);
            await talk('mei', 1.6);
            if (!(await waitPrompt(/Talk to Mei/))) fail(`back beside Mei, nothing offers to talk ("${await prompt()}")`);
            else {
              await act(); await through();
              await p.waitForFunction(() => { const e = document.getElementById('g-walk-told'); return e && e.classList.contains('on'); }, null, { timeout: 30000, polling: 250 }).catch(() => {});
              const told = await p.evaluate(() => { const e = document.getElementById('g-walk-told'); return e && e.classList.contains('on') ? e.textContent : ''; });
              const n = await p.evaluate(() => window.__game.walkTalk().count());
              if (n.done !== 2) fail(`Mei's story told to its end, but ${n.done} of ${n.of} are put away`); // (hers, and the walk's line before it)
              else if (!/Which Hachiko/.test(told)) fail(`Mei's story told, but its name is not put up ("${told}")`);
              else ok(`told: "${told}"`);
              await p.addStyleTag({ content: '#g-walk-told { transition: none !important; }' }); // (its fade is the compositor's, and a software renderer's page has no frame to give it)
              await shot('4e-told');
            }
          }
        }
      }
      await p.evaluate(() => { const t = window.__game.walkTalk(); if (t) t.reset(); });
      // a street moment (walktalk.js events): Ren, lost, asks the way to SHIBUYA SKY; the answers are choices, and the
      // right one is thanked
      const started = await p.evaluate(() => window.__game.walkTalk().events.start('way-sky', 0));
      if (!started) fail('a street moment (way-sky) could not be put on the street');
      else {
        // (he walks in to his corner from out of sight: his steps are the walk's own frames', run here as a player's would be)
        const walkedIn = await p.evaluate(() => { const g = window.__game, t = g.walkTalk(), was = t.events.moving; for (let i = 0; i < 120 && t.events.moving; i++) t.tick(0.25, false); return { was, now: t.events.moving }; });
        if (!walkedIn.was) console.log('(no clear way in for Ren from out of sight here: he stands at his corner)');
        else if (walkedIn.now) fail('Ren walking in to his corner never arrives');
        else ok('Ren walks in to his corner from out of sight');
        const drawnRen = await p.waitForFunction(() => { const n = window.__game.npcs.find(q => q.id === 'ren'); return n && !n.rig.pending && n.rig.root.visible; }, null, { timeout: 600000, polling: 1000 }).then(() => true, () => false);
        if (!drawnRen) fail('Ren is not drawn ten minutes after his street moment began');
        else {
          await talk('ren', 1.6);
          if (!(await waitPrompt(/Talk to Ren/))) fail(`beside Ren, nothing offers to talk ("${await prompt()}")`);
          else {
            await act();
            await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 6 && !g.dlg.hasChoices; i++) g.dlg.next(false); });
            const chs = await p.evaluate(() => [...document.querySelectorAll('#gd-choices button')].map(b => b.textContent));
            if (chs.length < 2) fail(`Ren asks the way, but there are no answers to choose (${JSON.stringify(chs)})`);
            else {
              await shot('4f-street');
              // (a phone's answer is tapped once its button has stopped sliding in: a tap at where it was going missed, the talk
              // stayed open, and every prompt after it read "" on a phone, main's walk2 on 6b0d8ee. Where a tap does not take,
              // which kind of miss it was is said: a tap outside the box as it then stood is the harness's, and is tapped
              // again once; one inside it the game did not take, as a player's would not be, and fails)
              if (phone) {
                const box = () => p.evaluate(() => { const r = document.querySelector('#gd-choices button').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
                const still = () => p.evaluate(async () => { let a = null; for (let i = 0; i < 20; i++) { const r = document.querySelector('#gd-choices button').getBoundingClientRect(), k = `${r.x.toFixed(0)},${r.y.toFixed(0)}`; if (k === a) return; a = k; await new Promise(o => setTimeout(o, 150)); } });
                for (let n = 0; n < 2; n++) {
                  // (and not before the answers have been up 350 ms of the page's clock: hud.js lets no tap choose sooner, so
                  // that a tap meant for the line before is not taken as an answer. A tap at once on a box already still
                  // was dropped by it, and failed as the game's on main's walk2, 04d6cc4)
                  await still(); await p.waitForTimeout(500);
                  const r0 = await box(), tx = r0.x + r0.w / 2, ty = r0.y + r0.h / 2;
                  await p.touchscreen.tap(tx, ty); await p.waitForTimeout(1500);
                  if (!(await p.evaluate(() => window.__game.dlg.hasChoices))) break;
                  const r1 = await box(), inside = tx >= r1.x && tx <= r1.x + r1.w && ty >= r1.y && ty <= r1.y + r1.h;
                  if (inside) { fail(`Ren asks the way: a tap on the answer inside its box (${tx.toFixed(0)}, ${ty.toFixed(0)}) was not taken by the game`); break; }
                  console.log(`(the answer's box moved from (${r0.x.toFixed(0)}, ${r0.y.toFixed(0)}) to (${r1.x.toFixed(0)}, ${r1.y.toFixed(0)}) under the tap: tapped again)`);
                  if (n === 1) fail('Ren asks the way: the answer\'s box would not stand still to be tapped');
                }
              } else await p.keyboard.press('Digit1');
              await through();
              const done = await p.evaluate(() => window.__game.walkTalk().events.done);
              if (done !== 1) fail(`the right way given to Ren, ${done} favours done`);
              else {
                const off = await p.evaluate(() => window.__game.walkTalk().events.moving);
                if (!off) fail('Ren thanked, he does not walk off (no clear way 14 or 26 m from his corner)');
                else ok(`a street moment: Ren asks the way ("${chs[0].slice(1, 40)}" chosen), is thanked, and walks off`);
              }
            }
          }
        }
      }
    }
    // one of the street's regulars who talk (web/game/locals.js; docs/LOCALS.md): Saki at the Scramble's corner, out by
    // her routine at the walk's hours. Within ten metres her pale mark, at arm's length Talk to Saki; E (or a tap) opens her
    // talk in the story's box with answers; the first answer chosen is replied to and kept in this browser
    // (tools/locals_play.js plays all four, the rain, a photograph and a second visit)
    if (PART !== 3) {
      const near = d => p.evaluate(d => { const g = window.__game, L = g.locals && g.locals(); if (!L) return null; const s = L.state().find(q => q.id === 'saki'), pl = L.plan('saki', g.clock.min, !!(g.weather && g.weather.state.rain > 0.15)); if (!pl || pl.off) return 'in'; const x0 = s.out ? s.x : pl.x, y0 = s.out ? s.y : pl.y; g.spawn([x0 + d * 0.6, y0 - d * 0.8]); const h = Math.atan2(x0 - g.player.x, y0 - g.player.y); g.player.h = h; g.cam.yaw = h; for (let i = 0; i < 4; i++) g.frame(0.05); return 'out'; }, d);
      const was = await near(30);
      if (was == null) fail('no regulars on the walk (locals.js)');
      else if (was === 'in') ok('the street\'s regulars: Saki is not out at this hour by her routine');
      else {
        const drawnS = await worldFor(p, () => { const g = window.__game; g.frame(0.05); const s = g.locals().state().find(q => q.id === 'saki'); if (!s.out) return false; const f = [...g.storyFigs()].find(q => q.x === s.x && q.y === s.y); return !!(f && g.peopleLib && g.peopleLib.tpl && g.peopleLib.tpl[f.character]); }, null, { timeout: 600000, polling: 500 }).then(() => true, () => false);
        if (!drawnS) fail('the street\'s regulars: Saki never made or drawn near where the clock puts her');
        else {
          await near(1.7);
          if (!(await waitPrompt(/Talk to Saki/))) fail(`beside Saki, no Talk to Saki ("${await prompt()}")`);
          else {
            await act(); await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 30; i++) g.frame(0.05); });
            const nm = await p.evaluate(() => { const b = document.getElementById('gd'); return b && !b.hidden ? document.getElementById('gd-name').textContent : ''; });
            const has = await p.evaluate(async () => { const g = window.__game; for (let i = 0; i < 60 && g.dlg.open && !g.dlg.hasChoices; i++) { g.dlg.next(false); for (let k = 0; k < 3; k++) g.frame(0.05); await new Promise(r => setTimeout(r, 0)); } return g.dlg.hasChoices; });
            if (!/Saki/.test(nm) || !has) fail(`Saki's talk: the box says "${nm}", answers ${has ? 'up' : 'not up'}`);
            else {
              await shot('locals-saki');
              if (!(await answer(p, 0, { phone }))) fail('Saki\'s talk: her first answer pressed three times and never taken');
              await p.evaluate(async () => { const g = window.__game; for (let i = 0; i < 60 && g.dlg.open; i++) { g.dlg.next(false); g.frame(0.05); await new Promise(r => setTimeout(r, 0)); } });
              const m = await p.evaluate(() => window.__game.locals().state().find(q => q.id === 'saki').mem);
              if (!m || !m.heard || !m.heard.wait) fail(`Saki's answer is not kept (${JSON.stringify(m)})`);
              else ok(`the street's regulars: Saki's talk, "${m.heard.wait}" answered and kept (warmth ${m.warm})`);
            }
          }
        }
      }
    }
    if (PART === 2) { await pace(); await b.close(); console.log(errors.length ? `FAIL ${errors.length}` : 'ok   the walk\'s second part: its line, Nagi\'s wait, Mei and Riko, and Ren asking the way'); process.exit(errors.length ? 1 : 0); }
    const haveCar = await p.waitForFunction(() => !!window.__game.myCar(), null, { timeout: 300000, polling: 1000 }).then(() => true, () => false);
    if (!haveCar) fail('no car of your own on the walk (five minutes after setting out)');
    else {
      // (and shown within seconds of being made, not after the city's pictures: issue 289; tools/whole_watch.js)
      { await p.waitForFunction(() => { const c = window.__game.myCar(); return c && c.C.group.visible; }, null, { timeout: 120000, polling: 500 }).catch(() => {});
        const C = carReport(await p.evaluate(() => window.__whole), await p.evaluate(() => performance.now() / 1000));
        if (C.fail) fail(C.fail); else ok(C.line); }
      { const F = findsReport(await p.evaluate(() => window.__whole)); if (F.fail) fail(F.fail); else ok(F.line); }
      // beside its driver's door, at the kerb it waits at
      await p.evaluate(() => { const g = window.__game, st = g.myCar().D.st, fx = Math.sin(st.h), fy = Math.cos(st.h); g.player.x = st.x - fy * 2.1; g.player.y = st.y + fx * 2.1; g.player.z = st.z; g.player.speed = 0; });
      if (!(await waitPrompt(/Drive your car/))) fail(`beside your car on the walk, nothing offers to drive it ("${await prompt()}")`);
      else {
        // (the press is the game's at once, its prompt the page's at the next frame drawn, seconds later on a software
        // renderer: a passer-by to talk to, a seat, or the quiet after a talk ended (hud.js) can take the press by then.
        // When something else took it, that is said and E pressed again with the car's prompt up; one the car's own
        // prompt was given and not taken fails)
        const quiet = await p.evaluate(() => !!window.__game.dlg.quiet);
        await act();
        const went = await p.evaluate(() => { const g = window.__game, d = g.dlg, w = d.open ? 'a talk' : g.player.mode === 'seat' ? 'a seat' : ''; if (d.open) d.quit(); return w; }) || (quiet ? 'the quiet after a talk' : '');
        if ((await mode()) !== 'car' && went) {
          console.log(`(E by your car went to ${went}; pressed again)`);
          if (await p.evaluate(() => window.__game.player.mode === 'seat')) { await act(); await p.waitForTimeout(600); }
          if (await waitPrompt(/Drive your car/)) await act();
        }
        if ((await mode()) !== 'car') fail(`E (or a tap) by your car: not at the wheel (${await mode()}; the prompt "${await prompt()}", the game's "${await p.evaluate(() => { const a = window.__game.currentAction(); return a ? a.text : ''; })}")`);
        else {
          await keysFor(phone ? /drives/i : /steer/i);
          const kl = await keyLine(), btn = phone ? await listed('.gt-btns button') : [];
          if (!(phone ? /drives/i.test(kl) : /steer/i.test(kl))) fail(`at the wheel, the foot of the frame does not show the car's keys ("${kl}")`);
          if (phone && !(btn.includes('Hand brake') && btn.includes('Horn') && btn.includes('View'))) fail(`at the wheel on a phone, the buttons are ${JSON.stringify(btn)} (want the hand brake, the horn and the view)`);
          const st0 = await p.evaluate(() => { const s = window.__game.myCar().D.st; return [s.x, s.y]; });
          // (what the car met while W was held, each step's bumps and the people and cars round it, read only on a miss)
          await p.evaluate(() => { const D = window.__game.myCar().D, f = D.step; window.__carMet = { bumps: {}, people: 0, boxes: 0, n: 0 }; D.step = function (dt, inp, env, ev) { const m = window.__carMet, k = ev ? ev.length : 0, r = f.call(this, dt, inp, env, ev); m.n++; m.people = Math.max(m.people, (env && env.people || []).length); m.boxes = Math.max(m.boxes, (env && env.boxes || []).length); for (const e of (ev || []).slice(k)) m.bumps[e.what || e.type] = (m.bumps[e.what || e.type] || 0) + 1; return r; }; D.step.__was = f; });
          await hold('KeyW', 2.5); await p.waitForTimeout(1200);
          const met = await p.evaluate(() => { const D = window.__game.myCar().D; if (D.step.__was) D.step = D.step.__was; return window.__carMet; });
          const c = await p.evaluate(() => { const s = window.__game.myCar().D.st; return { xy: [s.x, s.y], v: s.speed }; }), drove = Math.hypot(c.xy[0] - st0[0], c.xy[1] - st0[1]), kmh = await corner();
          if (drove < 3) { // (and what held it: a talk or a film holding the keys, the autopilot, the drive area's brake, something in front)
            const why = await p.evaluate(() => {
              const g = window.__game, s = g.myCar().D.st, bd = g.bounds && g.bounds(), b = bd && bd.drive ? bd.drive({ ...s }, 1, 0, g.myCar().C.half) : null;
              const ahead = ((g.cars && g.cars.live) || []).map(c => ({ d: Math.hypot(c.x - s.x, c.y - s.y), a: Math.atan2(c.x - s.x, c.y - s.y) - s.h })) /* (the traffic's cars as they stand: g.cars is the traffic, not a list; read as a list, this line threw and the miss said nothing of what held the car) */.filter(q => q.d < 9 && Math.cos(q.a) > 0.5).length;
              const fx = Math.sin(s.h), fy = Math.cos(s.h), posts = []; // (the posts within 8 m, how far ahead and across: walk4-car's, 68a6c69c)
              try { g.nav.posts.near(s.x, s.y, 8, q => { posts.push(`${q.kind || '?'} ${((q.x - s.x) * fx + (q.y - s.y) * fy).toFixed(1)} ahead ${((q.x - s.x) * fy - (q.y - s.y) * fx).toFixed(1)} across`); }, s.z); } catch (e) { posts.push(String(e).slice(0, 60)); }
              return { at: [+s.x.toFixed(1), +s.y.toFixed(1), +s.h.toFixed(2)], posts: posts.slice(0, 12), line: g.walkLine ? g.walkLine() : null, v: +(s.v || 0).toFixed(2), mode: g.player.mode, dlg: !!g.dlg.open, holds: !!g.dlg.holds, pilot: !!g.pilot(), boundsBrake: b, carsAhead: ahead };
            }).catch(e => ({ err: String(e) }));
            why.met = met;
            fail(`at the wheel with W held for two and a half seconds, the car moved ${drove.toFixed(1)} m (${JSON.stringify(why)})`);
          }
          else if (!/km\/h/.test(kmh)) fail(`driving, the corner does not say the speed ("${kmh}")`);
          else ok(`drove ${drove.toFixed(1)} m; the corner says "${kmh}"; the keys: "${kl.slice(0, 60)}"`);
          // the car radio (radio.js; docs/SOUND.md "The radio"): at the wheel of your car it is on, its station's card up;
          // Z (on a phone the Radio button) turns the dial to the next station, which plays where it has got to with its
          // card, and round to Off, which is silent; out of the car it is heard less, through the glass (tools/radio_check.js
          // holds the rest: every station, the level by the camera and the distance, a taken car's own station)
          const rs = () => p.evaluate(() => { const r = window.__game.radio && window.__game.radio(); return r ? r.state : null; });
          const radioAt = async (want, ms = 30000) => { const t0 = Date.now(); let q = null; for (let n = 0; n < ms / 50 && Date.now() - t0 < Math.max(900000, 3 * ms); n++) { await p.evaluate(() => window.__game.frame(0.05)); q = await rs(); if (q && want(q)) return { ok: true, q }; await p.waitForTimeout(200); } return { ok: false, q }; };
          const dial = async () => { if (phone) await press('#gt-radio'); else await p.keyboard.press('KeyZ'); };
          const sounding = q => q.playing && (q.src || q.el_playing) && q.level > 0.5;
          let rq = await radioAt(sounding);
          if (!rq.ok) fail(`at the wheel of your car the radio does not play (${JSON.stringify(rq.q)})`);
          else {
            const first = rq.q.id;
            await dial();
            rq = await radioAt(q => q.id && q.id !== first && q.cardOn && sounding(q));
            if (!rq.ok) fail(`at the wheel, ${phone ? 'Radio' : 'Z'} did not turn the radio from ${first} to the next station with its card (${JSON.stringify(rq.q)})`);
            else {
              const second = rq.q.id;
              await shot('7a-radio');
              for (let i = 0; i < 5 && rq.q.id; i++) { await dial(); rq = await radioAt(q => !q.id || q.id !== second, 4000); }
              const off = await radioAt(q => !q.id && !q.playing && q.cardOn, 6000);
              if (!off.ok) fail(`turned round the dial, the radio is not Off and silent with its card saying so (${JSON.stringify(off.q)})`);
              await dial(); rq = await radioAt(sounding);
              if (!rq.ok) fail(`from Off, the dial does not bring a station back (${JSON.stringify(rq.q)})`);
              else ok(`the radio at the wheel: ${first}, ${phone ? 'Radio' : 'Z'} to ${second} with its card, round to Off and silent, and on to ${rq.q.id} (${rq.q.el ? 'a media element' : 'the context'})`);
            }
          }
          await shot('7a-car');
          await seatsRead('at the wheel of your car');
          await hold('Space', 4); await hold('KeyS', 0.2); await p.waitForTimeout(800);
          if (!(await waitPrompt(/Get out/))) fail(`stopped at the wheel, nothing offers to get out ("${await prompt()}"): stuck in the car`);
          else {
            await act(); await p.evaluate(() => window.__game.advance(0.5)); if ((await mode()) !== 'foot') fail(`Get out: still ${await mode()}`); else ok('stopped and got out');
            // (its radio still on in the car beside you, heard through the glass: less, and duller with a mouse; an iPhone's stops)
            const out = await radioAt(q => q.level < 0.55 && (q.el || q.cut < 2000), 8000);
            if (!out.ok) fail(`out of the car beside it, its radio is not heard through the glass (${JSON.stringify(out.q)})`);
          }
        }
      }
      // the corner's Your car (C on a desktop): it pulls in at the kerb nearest you, up the kerb's lane, and stops there
      // (from Hachiko's side of the crossing, where the car is called from most; then back where the menu's step expects you)
      const here0 = await p.evaluate(() => { const g = window.__game, at = [g.player.x, g.player.y]; g.spawn([395, -1052]); return at; });
      // (waited for, not read 0.8 s on: put down there out of the car, the corner's buttons are the page's next frames' to
      // lay out, seconds on a software renderer; read at once it was not there yet, and pressed a beat later it was, main's
      // walk3 on beb0fdb)
      // (waited for, up to a minute: this block's own shown listed what it found and so was never false (now listed), and
      // the press gave it 10 s. Put down 67 m from the car, the next frames build the plaza round you, and on a loaded
      // page four frames took 14 s before the corner showed the button: never pressed, the car was never called and was
      // read where it was left, 67 m away, #255. On a miss, what the corner
      // was given: the mode, the button's own hidden, and how many of the page's frames ran while it was waited for)
      const carWait = await p.evaluate(() => { window.__carWaitF = 0; const f = () => { window.__carWaitF++; if (window.__carWaitF < 1e6) requestAnimationFrame(f); }; requestAnimationFrame(f); return Date.now(); });
      if (!(await shown('#g-walk-acts [data-do="car"]', 60000))) {
        const why = await p.evaluate(() => { const g = window.__game, b = document.querySelector('#g-walk-acts [data-do="car"]'), a = document.getElementById('g-walk-acts'); return { mode: g.player.mode, hidden: b ? b.hidden : 'none', acts: a ? a.className : 'none', stage: (document.querySelector('.game-stage') || {}).className, frames: window.__carWaitF }; });
        fail(`on foot, the walk's corner has no Your car button after ${Math.round((Date.now() - carWait) / 1000)} s (${JSON.stringify(why)})`);
      } else {
        console.log(`(Your car's button up ${((Date.now() - carWait) / 1000).toFixed(1)} s after you were put down, ${await p.evaluate(() => window.__carWaitF)} frames)`);
        await press('#g-walk-acts [data-do="car"]');
        const c0 = await p.evaluate(() => { const g = window.__game, s = g.myCar().D.st; return [s.x, s.y]; });
        await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 120; i++) g.frame(0.05); });
        if (await p.evaluate(() => window.__game.carComing())) fail('Your car: still pulling in after six seconds');
        const c1 = await p.evaluate(() => { const g = window.__game, s = g.myCar().D.st; return { xy: [s.x, s.y], d: Math.hypot(s.x - g.player.x, s.y - g.player.y) }; });
        if (c1.d > 45) fail(`Your car: it stopped ${c1.d.toFixed(0)} m away`);
        else ok(`Your car: ${Math.hypot(c1.xy[0] - c0[0], c1.xy[1] - c0[1]) > 3 ? `pulled in ${Math.hypot(c1.xy[0] - c0[0], c1.xy[1] - c0[1]).toFixed(0)} m up the kerb` : 'at the kerb (no room to come from)'}, ${c1.d.toFixed(0)} m from you`);
        // (more than a few steps off, the way to it, and one guide to it at a time: its own mark over it while it is in the
        // picture, or else a line of its own in the corner, the car's, not the errand's amber one, with its metres and its
        // arrow; never both (the owner's phone, 27 Nov: two teal boxes). Waited for, both being the page's own frames to
        // draw: game.js carAim, carMark)
        if (c1.d > 7) {
          const cl = await p.waitForFunction(() => {
            const e = document.querySelector('#g-walk-where .c'), mk = document.querySelector('#g-car-mark.on');
            const line = e && !e.hidden && /your car/i.test(e.textContent) && /\d+ m/.test(e.textContent) && e.querySelector('.dir');
            const mark = mk && /\d+ m/.test(mk.textContent);
            return line && mark ? 'BOTH' : line ? `the corner's own line says "${e.textContent.replace(/^Your car/i, 'Your car ')}"` : mark ? `its own mark over it says "${mk.textContent}"` : null;
          }, null, { timeout: 90000, polling: 250 }).then(h => h.jsonValue()).catch(() => null);
          if (!cl) fail(`Your car: ${c1.d.toFixed(0)} m off, neither its mark nor a line of its own in the corner shows the way to it`);
          else if (cl === 'BOTH') fail('Your car: two guides to it at once, its mark over it and the corner\'s line');
          else ok(`Your car: ${cl}`);
        }
        await p.evaluate(() => { const g = window.__game, s = g.myCar().D.st; g.cam.yaw = Math.atan2(s.x - g.player.x, s.y - g.player.y); for (let i = 0; i < 80; i++) g.frame(0.05); }); // (the still looks at it, the camera settled: turned at once it lands in the wall behind you and eases out over seconds, and a phone's still was your jacket)
        await p.waitForTimeout(1500);
        await shot('7b-car-called');
      }
      await p.evaluate(at => window.__game.spawn(at), here0);
      // the menu's Bring your car: to the kerb nearest you
      await p.evaluate(() => { const g = window.__game; g.player.x += 40; g.spawn([g.player.x, g.player.y]); });
      await p.waitForTimeout(800);
      await press('#g-walk-acts [data-do="menu"]'); await shown('#gm-car');
      if (!(await visible('#gm-car'))) fail('the walk\'s menu does not offer to bring your car');
      else {
        await press('#gm-car'); await gone('#g-menu'); await p.waitForTimeout(800);
        await p.evaluate(() => window.__game.advance(6)); // (it pulls in over a few seconds of the game's own time)
        const far = await p.evaluate(() => { const g = window.__game, s = g.myCar().D.st; return Math.hypot(s.x - g.player.x, s.y - g.player.y); });
        if (await visible('#g-menu')) fail('Bring your car: the menu stayed up');
        else if (far > 60) fail(`Bring your car: it is ${far.toFixed(0)} m away`);
        else ok(`Bring your car: at the kerb ${far.toFixed(0)} m away`);
      }
      // a car of the traffic taken (game.js takeCar; taken.js; docs/STORY.md "The walk", *A car of the traffic*): beside one
      // standing still it is made ready as you come near, E (or a tap) and you are at its wheel at once, its driver out of
      // the seat calling after you in Japanese with the words under it in the player's language, the street turned to it
      // and the cars behind sounding their horns; within sight of the koban, its officer notices. Out of it, it is offered
      // again; the corner's Your car brings your own back
      // (and on the walk the story's air is not shown: its flock and leaves, made for a Stop the walk has none of, hung round
      // the walker on streets with no trees, stopfx.js hide)
      if (await p.evaluate(() => !!(window.__game.stopFx && window.__game.stopFx.airShown))) fail('on the walk, the story\'s air (its leaves and its flock of pigeons, stopfx.js) is shown');
      const tk = await p.evaluate(() => {
        const g = window.__game, P = g.player;
        g.hold(true);
        for (let i = 0; i < 400; i++) {
          const cs = g.cars.live.filter(c => c.line >= 0 && !c.bus && Math.abs(c.v) < 0.3 && Math.hypot(c.x - P.x, c.y - P.y) < 250).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y));
          for (const c of cs) for (const s of [1, -1]) {
            const fx = Math.sin(c.h), fy = Math.cos(c.h), l = s * (c.hw + 0.7), x = c.x - fy * l, y = c.y + fx * l, f = g.nav.floorAt(x, y, c.z + 2);
            if (!f || Math.abs(f.z - c.z) > 0.6) continue;
            Object.assign(P, { x, y, z: f.z, h: c.h, speed: 0 });
            g.advance(0.05);
            const a = g.currentAction();
            if (a && a.car === c) return { key: `${c.model}|${c.hex}|`, model: c.model, at: [c.x, c.y] }; // (the prompt offers the nearest car: this one, not one in the next lane)
          }
          g.advance(0.25);
        }
        return null;
      });
      if (!tk) { fail('on the walk, no car standing in the traffic was offered to take'); await p.evaluate(() => window.__game.hold(false)); }
      else {
        const ready = await p.waitForFunction(k => (window.__game.takePreps() || []).some(q => q.key.startsWith(k) && q.ready), tk.key, { timeout: 180000, polling: 500 }).then(() => true, () => false);
        await p.evaluate(() => window.__game.hold(false));
        if (!ready) fail(`beside a car standing in the traffic, it was not made ready (${JSON.stringify(await p.evaluate(() => window.__game.takePreps()))})`);
        if (!(await waitPrompt(/Take this car/))) fail(`beside a car standing in the traffic, nothing offers to take it ("${await prompt()}")`);
        else {
          const offer = await p.evaluate(() => { const g = window.__game, a = g.currentAction(), c = a && a.car; return { car: c ? `${c.model}|${c.hex}|${c.taxi ? 1 : 0}` : null, v: c ? +c.v.toFixed(2) : null, preps: g.takePreps() }; });
          // (the world let go, the car the prompt offers may be another than the one made ready: one that drew up and stopped
          // nearer you. Its own twin made first, as the first one's was: "at once" is of a car that is made)
          if (offer.car && !offer.preps.some(q => q.key === offer.car && q.ready)) {
            console.log(`(the car offered is ${offer.car}, not the one made ready, ${tk.key}: made before E)`);
            await p.waitForFunction(k => (window.__game.takePreps() || []).some(q => q.key === k && q.ready), offer.car, { timeout: 180000, polling: 500 }).catch(() => {});
          }
          // (and the car offered stays offered while it only starts off as you reach for it: a queue's light let it go between
          // the prompt's frame and the press's, and E found nothing, issue 315; cardrive.js carOffer. In one step, no frame between)
          const reach = await p.evaluate(() => { const g = window.__game, a = g.currentAction(), c = a && a.car; if (!c) return null; const v0 = c.v; c.v = 1.2; const b = g.currentAction(); c.v = v0; return { kept: !!(b && b.car === c), text: b ? b.text : null }; });
          if (reach && !reach.kept) fail(`a car offered and starting off (1.2 m/s) as you reach for it is offered no more ("${reach.text}"): E would find nothing (cardrive.js carOffer)`);
          await act();
          const at = await p.evaluate(() => { const g = window.__game, m = g.myCar(); return { mode: g.player.mode, taken: !!(m && m.taken), k: g.koban() && { ...g.koban().state }, kd: g.koban() && m ? Math.hypot(g.koban().at[0] - m.D.st.x, g.koban().at[1] - m.D.st.y) : null }; });
          if (at.mode !== 'car' || !at.taken) fail(`E (or a tap) beside a car of the traffic: not at its wheel at once (${at.mode}; the car offered ${offer.car} at ${offer.v} m/s, the one made ready ${tk.key}; made: ${JSON.stringify(offer.preps)})`);
          else {
            const said = await p.waitForFunction(() => { const e = document.querySelector('.g-taken-say'); return e && e.style.opacity === '1' && /[぀-ヿ]/.test(e.textContent) ? e.textContent : null; }, null, { timeout: 60000, polling: 250 }).then(h => h.jsonValue(), () => null);
            const st = await p.evaluate(() => ({ ...window.__game.taken().state }));
            if (!said) fail(`taken, its driver does not call after you in Japanese with the words under it (${JSON.stringify(st)})`);
            else ok(`a car of the traffic taken: at its wheel at once, its driver calling "${said}"; ${st.heads} turned to it, ${st.honks} horns behind`);
            if (at.kd != null && at.kd < 90 && !(at.k && at.k.stage >= 1)) fail(`taken ${at.kd.toFixed(0)} m from the koban, its officer did not notice`);
            await shot('7c-car-taken');
            await p.waitForTimeout(1500);
            await p.evaluate(() => window.__game.afoot());
            if (!(await waitPrompt(/Drive this car/))) fail(`out of the car you took, it is not offered again ("${await prompt()}")`);
            await p.evaluate(() => { const g = window.__game; g.bringCar(); g.advance(6); });
            if (await p.evaluate(() => window.__game.myCar().taken)) fail('the corner\'s Your car did not bring your own car back after one taken');
          }
        }
      }
    }
    // a fare (fares.js; docs/STORY.md "The walk", *Fares*): a taxi of the traffic taken, its roof light lit for hire and
    // the corner's meter saying so; someone at the kerb ahead raises a hand, and pulled in beside them they get into the
    // back and say where to in Japanese with the words under it, the meter running at ¥500 and the gold line by road;
    // out of the car with them in it, they get out too (tools/fare_play.js plays the whole fare, the drive and the pay)
    if (process.env.NO_RIDE !== '1') {
      const fr = await p.evaluate(async () => {
        const g = window.__game, P = g.player;
        g.hold(true);
        if (P.mode !== 'foot') g.afoot();
        for (let i = 0; i < 400; i++) {
          const cs = g.cars.live.filter(c => c.line >= 0 && c.taxi && Math.abs(c.v) < 0.3 && Math.hypot(c.x - P.x, c.y - P.y) < 400).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y));
          for (const c of cs) for (const s of [1, -1]) {
            const fx = Math.sin(c.h), fy = Math.cos(c.h), l = s * (c.hw + 0.7), x = c.x - fy * l, y = c.y + fx * l, f = g.nav.floorAt(x, y, c.z + 2);
            if (!f || Math.abs(f.z - c.z) > 0.6) continue; if (g.cars.live.some(o => o !== c && o.line >= 0 && Math.abs(o.v) < 0.5 && Math.hypot(o.x - x, o.y - y) < (o.half || 2.3) + 2.2)) continue; // (another car standing as near: E takes the nearest, game.js carToTake, and took a car that was not the taxi, walk4 on main, run 1061)
            Object.assign(P, { x, y, z: f.z, h: c.h, speed: 0 });
            g.advance(0.05);
            const a = g.currentAction();
            if (a && a.car === c) return { key: `${c.model}|${c.hex}|1` }; // (the taxi itself offered, not the car in the next lane, nearer: run 47473961199's walk4 took that and nobody hailed it)
          }
          g.advance(0.25);
        }
        return null;
      });
      if (!fr) { fail('on the walk, no taxi standing in the traffic was offered to take (fares)'); await p.evaluate(() => window.__game.hold(false)); } else {
        await p.waitForFunction(k => (window.__game.takePreps() || []).some(q => q.key === k && q.ready), fr.key, { timeout: 180000, polling: 500 }).catch(() => {});
        const r = await p.evaluate(async () => {
          const g = window.__game, F = g.fares && g.fares(), a = g.currentAction();
          if (!F || !a || !a.car || !a.car.taxi) return { why: a ? `${a.text}${a.car ? ' (not a taxi)' : ''}` : 'no prompt' };
          a.act();
          for (let i = 0; i < 300 && g.player.mode !== 'car'; i++) { g.advance(0.05); await new Promise(q => setTimeout(q, 200)); } // (taken once its car is made: takeCar waits on the warm-up)
          if (g.player.mode !== 'car') return { why: 'not at the wheel of the taxi a minute after E' };
          if (!g.myCar().taxi) return { why: 'E took a car that is not a taxi' };
          g.advance(1.5);
          const meter0 = (document.querySelector('#g-walk-where .fare:not([hidden])') || {}).textContent || '', sign = g.myCar().C.mats.Sign.emissiveIntensity;
          // (the world run at the page's own pace while the hailer's model warms: run 12 times faster, the crowd walked 20 to 50 m
          // on through it, and the one chosen beside the kerb was out of reach of it by the time they were swapped in (walk4, a
          // hail dropped as drift); and a hail that ends all the same is looked for again, as the page does a few seconds on)
          for (let round = 0; round < 3 && !(F.hailer && F.hailer.state === 'wait'); round++) {
            let hailed = !!F.hailer;
            for (let i = 0; i < 30 && !hailed; i++) { hailed = F.hailNow(); if (!hailed && i >= 4 && F.hailNow('near')) { const pose = F.hailer.pose, m = g.myCar(), st = m.D.st, fx = Math.sin(pose.h), fy = Math.cos(pose.h); Object.assign(st, { x: pose.x - fx * 40, y: pose.y - fy * 40, z: pose.z, h: pose.h, vx: 0, vy: 0, v: 0, speed: 0, r: 0 }); m.C.place(st.x, st.y, st.z, st.h); hailed = true; } if (!hailed) { const st = g.myCar().D.st; g.pilotTo({ id: 'probe', name: 'probe', at: (g.destinations(st.x, st.y)[0] || { at: [st.x + 300, st.y] }).at }, { quiet: true }); g.advance(2); g.pilotOff(); } }
            // (braked at the raised hand, as a driver who sees one: let roll from the probe's last stretch while the hailer's
            // model warmed, the taxi rolled past them and the hail was dropped)
            if (hailed) { const st = g.myCar().D.st; Object.assign(st, { vx: 0, vy: 0, v: 0, speed: 0 }); }
            for (let i = 0, w0 = Date.now(); F.hailer && F.hailer.state !== 'wait' && (i < 160 || (F.hailer.state === 'warm' && Date.now() - w0 < 30000)); i++) { const warm = F.hailer.state === 'warm'; g.advance(warm ? 0.05 : 0.25); await new Promise(q => setTimeout(q, warm ? 50 : 20)); }
          }
          if (!F.hailer) return { meter0, sign, why: `nobody hailed (${JSON.stringify(F.state.why)}, ${F.state.hails} made, the last dropped: ${F.state.drop || '-'}, at ${Math.round(g.myCar().D.st.x)}, ${Math.round(g.myCar().D.st.y)})` };
          const m = g.myCar(), st = m.D.st, pose = F.hailer.pose;
          Object.assign(st, { x: pose.x, y: pose.y, z: pose.z, h: pose.h, vx: 0, vy: 0, v: 0, speed: 0, r: 0, steer: 0 }); m.C.place(pose.x, pose.y, pose.z, pose.h);
          for (let i = 0; i < 80 && !(F.passenger && F.passenger.phase === 'seat'); i++) { g.advance(0.1); await new Promise(q => setTimeout(q, 10)); }
          for (let i = 0; i < 20 && !/\|fare\|/.test(g.guide().key || ''); i++) g.advance(0.25); // (the gold line worked out by the frames' own step)
          const out = { meter0, sign, pass: F.passenger, said: F.state.said, sub: F.state.sub, meter: (document.querySelector('#g-walk-where .fare:not([hidden])') || {}).textContent || '', route: { key: g.guide().key } };
          g.afoot(); g.advance(0.5);
          out.after = F.passenger; out.outs = F.outs.length;
          g.bringCar(); g.advance(6); // (your own car again, for what comes after)
          g.hold(false); // (and the world let go again: held, the next beat's hall, a hero level, never came in)
          return out;
        });
        await p.evaluate(() => { const g = window.__game; if (g.player.mode === 'car') g.afoot(); if (g.myCar() && g.myCar().taken) { g.bringCar(); g.advance(6); } g.hold(false); }); // (whichever way it ended: on foot, your own car back, the world let go)
        if (r.why) fail(`a fare: ${r.why} (${JSON.stringify(r)})`);
        else {
          if (!(r.sign > 0) || !/空車/.test(r.meter0)) fail(`at the wheel of a taxi: roof light ${r.sign}, the corner "${r.meter0}"`);
          if (!r.pass || r.pass.phase !== 'seat') fail(`stopped beside someone hailing, they did not get in (${JSON.stringify(r.pass)})`);
          else if (!/[぀-ヿ一-龯]/.test(r.said || '') || !r.sub) fail(`a fare: where to not said in Japanese with English under it ("${r.said}" / "${r.sub}")`);
          else if (!/賃走/.test(r.meter) || !/¥500/.test(r.meter) || !/\|fare\|/.test(r.route.key)) fail(`a fare: the meter "${r.meter}", the line ${JSON.stringify(r.route)}`);
          else ok(`a fare: in the back to ${r.pass.dest.name}, "${r.said}" / "${r.sub}", the meter "${r.meter}"`);
          if (r.after) fail('out of the taxi with a fare in the back, they stayed in it');
          await shot('7d-fare');
        }
      }
    }
    // the pursuits (pursuit.js; docs/PURSUIT.md): at the wheel behind a taxi of the traffic on the move, the phone rings,
    // answered it asks you to follow the taxi, and followed the corner shows 尾行 with the metres to it and the dots of
    // suspicion; a phone snatched at a kerb ahead of you on foot is cried out (ひったくり) and E offers the chase
    // (tools/pursuit_play.js plays both to a win and to every way of losing)
    if (process.env.NO_PURSUIT !== '1') {
      await require('./taxi_behind').install(p);
      const pu = await p.evaluate(() => {
        const g = window.__game, S = g.pursuit && g.pursuit(), P = g.player;
        if (!S) return { why: 'no pursuits on the walk' };
        g.hold(true); S.clear();
        const was = { mode: P.mode, x: P.x, y: P.y, z: P.z, h: P.h }, car = g.myCar() ? Object.assign({}, g.myCar().D.st) : null;
        // (and given back as it was, on foot where you stood, your car where it stood: the beats after this one begin from there)
        const back = () => { S.clear(); if (P.mode === 'car' && was.mode !== 'car') { const st = g.myCar().D.st; Object.assign(st, { vx: 0, vy: 0, v: 0, speed: 0 }); g.exitCar(); } if (car) { const m = g.myCar(); Object.assign(m.D.st, car, { vx: 0, vy: 0, v: 0, speed: 0 }); m.C.place(car.x, car.y, car.z, car.h); } Object.assign(P, { x: was.x, y: was.y, z: was.z, h: was.h, speed: 0 }); g.advance(0.1); };
        // (tools/taxi_behind.js; a taxi that can go nowhere is not rung for, pursuit.js ringFor: then another, a few times)
        let c = null, rang = false;
        for (let k = 0; k < 4 && !rang; k++) { const tb = window.__taxiBehind(30); c = tb && tb.c; if (!c) break; rang = S.offer(); }
        if (!c) { back(); return { why: `no taxi on the move to set your car behind ${JSON.stringify(window.__taxiWhy || {})}` }; }
        if (!rang) { back(); return { why: 'the phone did not ring with a taxi ahead' }; }
        g.advance(0.1);
        const a = g.currentAction(), prompt = a ? a.text : '';
        if (!a || !/phone/i.test(prompt)) { back(); return { why: `E offers "${prompt}" with the phone ringing` }; }
        a.act();
        for (let i = 0; i < 40 && g.dlg.open && !g.dlg.hasChoices; i++) { g.dlg.next(); g.advance(0.1); }
        if (!g.dlg.hasChoices) { back(); return { why: 'the call has no choices' }; }
        g.dlg.choose(0);
        // (your car stood where it was set while the taxi pulls away: left with its speed it ran into the taxi and the tail was made)
        for (let i = 0; i < 20; i++) { Object.assign(g.myCar().D.st, { v: 0, speed: 0, vx: 0, vy: 0 }); g.advance(0.2); }
        const e = document.querySelector('#g-walk-where .chase'), panel = e && !e.hidden ? e.textContent.replace(/\s+/g, ' ') : '';
        const tail = { prompt, panel, job: !!S.job, dots: e ? e.querySelectorAll('.ch-dots i').length : 0 };
        back();
        return { tail, mode: P.mode };
      });
      await p.evaluate(() => window.__game.hold(false));
      if (pu.why) fail(`pursuits: ${pu.why}`);
      else if (!pu.tail.job || !/尾行/.test(pu.tail.panel) || !/\d+ m/.test(pu.tail.panel) || pu.tail.dots !== 5) fail(`pursuits: following the taxi, the corner says "${pu.tail.panel}" (${JSON.stringify(pu.tail)})`);
      else ok(`pursuits: the phone rang ("${pu.tail.prompt}"), the taxi followed, the corner says "${pu.tail.panel.trim()}"`);
    }
    // the walk's bicycle (bike.js; docs/BIKE.md): beside a share cycle in its port E (or a tap) puts you on it, it rides,
    // and stopped, the second button (X) puts you beside it walking it and then stands it where you are
    if (!process.env.NO_BIKE) {
      const bk = await p.evaluate(() => {
        const g = window.__game, B = g.bike && g.bike(), P = g.player;
        if (!B) return { none: 'no bike' };
        g.hold(true);
        for (let i = 0; i < 200 && !B.state.docks; i++) g.advance(0.1);
        const k = B.test.bikes().filter(q => q.where === 'dock').sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y))[0];
        if (!k) return { none: `${B.state.docks} ports, no share cycle in one` };
        for (const s of [-0.8, 0.8, -1.1, 1.1]) { const x = k.x + Math.cos(k.h) * s, y = k.y - Math.sin(k.h) * s, f = g.nav.floorAt(x, y, k.z + 1); if (f && Math.abs(f.z - k.z) < 0.4) { Object.assign(P, { x, y, z: f.z, h: k.h, speed: 0 }); g.advance(0.05); return { at: [x, y] }; } }
        return { none: 'no room beside it' };
      });
      await p.evaluate(() => window.__game.hold(false));
      if (bk.none) fail(`on the walk, no share cycle to take (${bk.none})`);
      else if (!(await waitPrompt(/share cycle/i))) fail(`beside a share cycle in its port, nothing offers it ("${await prompt()}")`);
      else {
        await act();
        const on = await p.evaluate(() => {
          const g = window.__game, k = g.player.vehicle; if (g.player.mode !== 'bike') return { mode: g.player.mode };
          g.hold(true);
          // (pointed along the longest open run from the port, as a rider would set off: a port's lane may be short)
          let bh = k.h, br = -1;
          for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; let r = 0; for (; r < 30; r += 0.5) if (!g.nav.walk(k.x + Math.sin(a) * r, k.y + Math.cos(a) * r, k.z, true).ok) break; if (r > br) { br = r; bh = a; } }
          g.bike().test.place(k.x, k.y, bh); g.cam.yaw = bh;
          const x0 = k.x, y0 = k.y;
          // (nobody in the way: it stops for a passer-by, as it should, and rode 5.4 m of 15 for one on the runner, December 2026)
          const clear = () => { for (const q of g.crowd.P) if (q.line >= 0 && Math.hypot(q.x - k.x, q.y - k.y) < 6) q.line = -1; };
          g.keys.add('KeyW'); for (let i = 0; i < 60; i++) { clear(); g.advance(0.05); } g.keys.delete('KeyW');
          return { mode: g.player.mode, v: g.bike().state.v, run: br, went: Math.hypot(k.x - x0, k.y - y0) }; });
        if (on.mode !== 'bike' || !(on.went > Math.min(6, on.run - 1))) fail(`E (or a tap) beside a share cycle: not riding it (${JSON.stringify(on)})`);
        else ok(`a share cycle taken from its port, ridden ${on.went.toFixed(1)} m (${on.v.toFixed(1)} m/s)`);
        // (the rain's cover map drawn afresh here, beside the port: no bicycle is a roof. All of the map's were drawn into it)
        const roof = await p.evaluate(() => {
          const g = window.__game, r = g.atmos.composer.renderer, was = r.renderBufferDirect, root = g.world.getObjectByName('bikes'), D = window.__draw, d = D && [D.on, D.dry]; let bikes = 0, all = 0;
          r.renderBufferDirect = function (camera, scene, geometry, material, object, group) { all++; for (let o = object; o; o = o.parent) if (o === root) bikes++; return was.call(this, camera, scene, geometry, material, object, group); };
          if (D) { D.on = true; D.dry = false; }
          try { g.weather.cover.draw(performance.now() / 1000, true); } finally { r.renderBufferDirect = was; if (D) [D.on, D.dry] = d; }
          return { shown: !!root && root.visible, all, bikes }; });
        if (!roof.shown || !roof.all) fail(`the rain's cover map beside a port: nothing to judge (${JSON.stringify(roof)})`);
        else if (roof.bikes) fail(`the rain's cover map holds the bicycles as roofs: ${roof.bikes} of its ${roof.all} draws`);
        else ok(`the rain's cover map leaves the bicycles out (${roof.all} draws, none of them theirs)`);
        await p.evaluate(() => window.__game.hold(false)); await p.waitForTimeout(1500);
        await shot('7d-bike');
        const off = await p.evaluate(() => { const g = window.__game; g.hold(true); g.keys.add('KeyS'); for (let i = 0; i < 80; i++) g.advance(0.05); g.keys.delete('KeyS'); g.hold(false); return g.bike().state.v; });
        if (phone) await press('#gp-alt'); else await p.keyboard.press('KeyX');
        await p.waitForTimeout(300);
        const walking = await p.evaluate(() => window.__game.bike().state.mode);
        if (phone) await press('#gp-alt'); else await p.keyboard.press('KeyX');
        await p.waitForTimeout(300);
        const after = await p.evaluate(() => window.__game.player.mode);
        if (walking !== 'push' || after !== 'foot') fail(`stopped (${off.toFixed(2)} m/s), the second button did not walk it and then stand it (${walking}, then ${after})`);
        else ok('stopped, walked beside you, then stood on its stand');
        // (the parked ones drawn are those the camera has: turned all the way round beside the port, each one in the open in the
        // middle of the picture is drawn, and none of those behind the lens)
        const seen = await p.evaluate(async () => {
          const g = window.__game, B = g.bike(), C = g.camera, V = C.position.clone(), r = { asked: 0, missing: [], behind: 0, back: 0, most: 0 };
          // (on foot, 13 to 20 m off a port or a stand with nothing between: on a bicycle the lens swings back behind the rider, and
          // nearer than 9 m of it they are the whole models)
          g.hold(true); const P = g.player, y0 = g.cam.yaw; let at = null;
          for (const k of B.test.bikes().filter(k => k.M && !k.full)) { for (let i = 0; i < 48 && !at; i++) { const a = i % 16 / 16 * Math.PI * 2, d = 13 + 3 * Math.floor(i / 16), x = k.x + Math.sin(a) * d, y = k.y + Math.cos(a) * d, f = g.nav.walk(x, y, k.z, true); if (f.ok && Math.abs((f.z ?? k.z) - k.z) < 1.5 && !g.nav.col.pick(x, y, k.z + 1.8, k.x + Math.sin(a) * 1.2, k.y + Math.cos(a) * 1.2, k.z + 0.9)) at = [x, y, f.z ?? k.z]; } if (at) break; }
          if (at) { Object.assign(P, { x: at[0], y: at[1], z: at[2], speed: 0 }); for (let i = 0; i < 20; i++) g.advance(0.05); await new Promise(q => setTimeout(q, 1500)); } r.at = at;
          for (let i = 0; i < 12; i++) {
            g.cam.yaw = y0 + i * Math.PI / 6; for (let j = 0; j < 12; j++) g.advance(0.05);
            await new Promise(q => requestAnimationFrame(() => requestAnimationFrame(q))); g.frame(0);
            C.updateMatrixWorld(); let n = 0;
            for (const k of B.test.bikes()) {
              if (k.full || !k.M || k.where === 'ridden' || k.where === 'pushed') continue;
              const on = B.test.drawn(k); if (on) n++;
              V.setFromMatrixPosition(k.M); V.y += 0.7; const d = V.distanceTo(C.position), c = C.position; V.applyMatrix4(C.matrixWorldInverse);
              if (V.z > 4) { r.back++; if (on) r.behind++; continue; }
              if (V.z > -1 || d > 60) continue; V.applyMatrix4(C.projectionMatrix);
              if (Math.abs(V.x) > 0.8 || Math.abs(V.y) > 0.8 || g.nav.col.pick(c.x, -c.z, c.y, k.x + (c.x - k.x) / d * 1.2, k.y + (-c.z - k.y) / d * 1.2, k.z + 0.9)) continue;
              r.asked++; if (!on) r.missing.push([k.kind, +k.x.toFixed(1), +k.y.toFixed(1), +d.toFixed(1)]);
            }
            r.most = Math.max(r.most, n);
          }
          g.cam.yaw = y0; g.hold(false); return r; });
        if (!seen.asked || !seen.back) fail(`the parked bicycles, looked at all the way round: none to judge (${JSON.stringify(seen)})`);
        else if (seen.missing.length) fail(`parked bicycles in the open are not drawn: ${seen.missing.length} of ${seen.asked} (${JSON.stringify(seen.missing.slice(0, 4))})`);
        else if (seen.behind) fail(`parked bicycles behind the lens are drawn: ${seen.behind} of ${seen.back}`);
        else ok(`the parked bicycles in the picture are drawn (${seen.asked} asked, ${seen.most} at once) and none of the ${seen.back} behind the lens`);
      }
    }
    if (process.env.WALK_ONLY === 'car') { await b.close(); console.log(errors.length ? `${errors.length} failure(s)` : 'walk car: all passed'); process.exit(errors.length ? 1 : 0); }
    // the street's loose things (loose.js, docs/LOOSE.md): on foot by a shop's A-frame board on Center-gai, the physics
    // loaded as you near it, the board given its body and standing; walked through in a hurry, it is moved, its fall
    // heard; and the works yard by the station's east exit built, its crane by the clock (tools/loose_play.js has the rest)
    {
      await p.evaluate(() => { const g = window.__game; if (g.player.mode !== 'foot' && g.afoot) g.afoot(); });
      const B = await p.evaluate(() => { const L = window.__game.loose && window.__game.loose(); const t = L && L.items.find(q => q.id === 'board1'); return t ? { x: t.home.x, y: t.home.y, h: t.home.h } : null; });
      if (!B) fail('on the walk, no loose things (loose.js) or no shop board on Center-gai');
      else {
        const fx = Math.sin(B.h), fy = Math.cos(B.h), put = (x, y, s) => p.evaluate(([x, y, s]) => { const g = window.__game, pl = g.player, f = g.nav.floorAt(x, y, g.nav.terrain(x, y) + 1.5); for (let k = 0; k < s * 30; k++) { pl.x = x; pl.y = y; if (f) pl.z = f.z; g.advance(1 / 30); } }, [x, y, s]);
        await put(B.x + fx * 4, B.y + fy * 4, 1);
        await p.waitForFunction(() => { const s = window.__game.loose().state; return s.loaded || s.failed; }, null, { timeout: 120000, polling: 250 }).catch(() => {});
        for (let k = 0; k < 20 && !(await p.evaluate(() => window.__game.loose().items.find(q => q.id === 'board1').body)); k++) await put(B.x + fx * 4, B.y + fy * 4, 0.5);
        const r = await p.evaluate(([x, y, fx, fy]) => {
          const g = window.__game, pl = g.player, L = g.loose(), t = L.items.find(q => q.id === 'board1'), h0 = L.state.hits;
          if (!t.body) return { err: `no body (${L.state.failed || 'the physics not in'})` };
          const still = !t.moved;
          for (let k = 0; k < 75; k++) { const tx = x - fx * 1.6, ty = y - fy * 1.6, dx = tx - pl.x, dy = ty - pl.y, d = Math.hypot(dx, dy); if (d > 0.05) { pl.x += dx / d * Math.min(d, 2.6 / 30); pl.y += dy / d * Math.min(d, 2.6 / 30); } g.advance(1 / 30); }
          return { still, moved: t.moved, tilt: t.tilt, hits: L.state.hits - h0, step: L.state.stepMs, off: Math.hypot(t.x - t.home.x, t.y - t.home.y) };
        }, [B.x, B.y, fx, fy]);
        if (r.err) fail(`the shop board on the walk: ${r.err}`);
        else if (!r.still || !r.moved || !r.hits || r.off > 4) fail(`the shop board on the walk: standing ${r.still}, moved when walked through ${r.moved} (${r.off.toFixed(1)} m), its hits ${r.hits}`);
        else ok(`a shop board on the walk walked into: moved (tilt ${r.tilt.toFixed(0)}), heard (${r.hits} hits), the physics' step ${r.step.toFixed(2)} ms`);
        await shot('7l-loose-board');
      }
      const yard = await p.evaluate(() => { const g = window.__game, S = g.site && g.site(); if (!S) return null; const pl = g.player; pl.x = 475; pl.y = -1028; for (let k = 0; k < 60; k++) g.advance(1 / 30); return { ...S.state }; });
      if (!yard || !yard.built) fail(`the works yard by the station's east exit is not built 22 m from it (${JSON.stringify(yard)})`); else ok(`the works yard built, its crane ${yard.phase} (slew ${yard.slew} degrees)`);
    }
    // the walk's purse (purse.js, vending.js; docs/PURSE.md; tools/purse_play.js has the rest): a can from the drink
    // machines 45 m into Center Gai, the card tapped for its price, the can taken from the bin and the walk handed back
    {
      const r = await p.evaluate(async () => {
        const g = window.__game, P = g.purse && g.purse(), pa = g.pastimes;
        if (!P) return { err: 'no purse on the walk' };
        for (let i = 0; i < 100 && !pa.shops; i++) { g.frame(0.05); await new Promise(q => setTimeout(q, 80)); }
        const S = pa.shops && pa.shops.sites.find(s => s.id === 'centergai'); if (!S) return { err: 'no site centergai in shops.json' };
        Object.assign(g.player, { mode: 'foot', x: S.at[0] + 2, y: S.at[1] + 2, speed: 0, auto: null });
        let u = null; for (const t0 = g.t(), w0 = Date.now(); g.t() - t0 < 15 && Date.now() - w0 < 300000 && !(u = pa.vending.units().find(q => q.kind === 'vend' && q.site === 'centergai'));) { g.frame(0.05); await new Promise(q => setTimeout(q, 60)); }
        if (!u) return { err: 'no drink machine built at Center Gai' };
        const b0 = P.balance();
        Object.assign(g.player, { x: u.x + u.n[0] * (u.dims.d / 2 + 0.7), y: u.y + u.n[1] * (u.dims.d / 2 + 0.7), h: Math.atan2(-u.n[0], -u.n[1]) });
        let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && !((a = g.currentAction()) && !chase(a) && /drink|饮料|飲み物/i.test(a.text)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(q => setTimeout(q, 50)); }
        if (!a || !/drink|饮料|飲み物/i.test(a.text)) return { err: `before the machine the offer is "${a ? a.text : ''}"` };
        a.act(); for (let i = 0; i < 10; i++) g.frame(0.05);
        pa.vending.pick(0); const price = pa.vending.play.pick.price; pa.vending.pay('card');
        for (const t0 = g.t(), w0 = Date.now(); g.t() - t0 < 15 && Date.now() - w0 < 300000 && pa.vending.playing !== 'wait';) { g.frame(0.05); await new Promise(q => setTimeout(q, 150)); } // (the machine plays in the page's own loop: that loop's time)
        const ph = pa.vending.playing; pa.vending.take();
        for (const t1 = g.t(), w1 = Date.now(); g.t() - t1 < 15 && Date.now() - w1 < 300000 && pa.vending.on;) { g.frame(0.05); await new Promise(q => setTimeout(q, 150)); }
        const b1 = P.balance();
        return { price, paid: b0.card - b1.card, ph, back: !pa.vending.on };
      });
      if (r.err) fail(`the walk's purse: ${r.err}`);
      else if (r.paid !== r.price || r.ph !== 'wait' || !r.back) fail(`a can from the machine at Center Gai: ${JSON.stringify(r)}`);
      else ok(`a can from the machine at Center Gai: the card tapped for ¥${r.price}, the can taken, the walk handed back`);
    }
    // the night shift (shift.js, konbini.js; docs/SHIFT.md; tools/shift_play.js has the whole night): at the corner
    // shop's staff door the shift offered, clocked in, the first of the night served at the till, clocked out early and
    // paid into the purse by the minute worked, the walk handed back at the hour it had
    {
      const r = await p.evaluate(async () => {
        const g = window.__game, was = [g.clock.y, g.clock.m, g.clock.d, g.clock.min], P = g.purse && g.purse(), pa = g.pastimes, K = pa.konbini, step = async (n = 1) => { for (let i = 0; i < n; i++) { g.frame(0.05); pa.update(0.05); await new Promise(q => setTimeout(q, 40)); } }; // (the shop stepped as the world is: a room runs on the page's drawn frames, game.js frame -> pastimes.update, not on __game.frame)
        if (!P || !K) return { err: 'no purse or no shop on the walk' };
        const S = pa.shops && pa.shops.sites.find(q => q.kind === 'konbini'); if (!S) return { err: 'no shop in shops.json' };
        Object.assign(g.player, { mode: 'foot', x: S.at[0] - 4, y: S.at[1] - 6, speed: 0, auto: null });
        for (let i = 0; i < 240 && !K.ext; i++) await step();
        if (!K.ext) return { err: 'the shop\'s front is not built' };
        const e = K.ext; Object.assign(g.player, { x: e.staff[0] + e.n[0], y: e.staff[1] + e.n[1], h: Math.atan2(-e.n[0], -e.n[1]) });
        let a = null; for (let i = 0; i < 80 && !((a = g.currentAction()) && /shift|夜班|夜勤/i.test(a.text)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); await step(); }
        if (!a || !/shift|夜班|夜勤/i.test(a.text)) return { err: `at the staff door the offer is "${a ? a.text : ''}"` };
        const c0 = P.balance().cash; a.act();
        for (let i = 0; i < 80 && !K.shift; i++) await step();
        const sh = K.shift; if (!sh) return { err: 'clocked in, no shift' };
        sh.speed = 4; const covers = pa.covers;
        for (let i = 0; i < 1500 && sh.state().served < 1; i++) { const w = sh.want(); if (w >= 0 && !sh.busy) sh.press(w); await step(); }
        const served = sh.state().served; sh.end();
        for (let i = 0; i < 400 && K.shift; i++) { const w = K.shift && K.shift.want(); if (K.shift && w >= 0 && !K.shift.busy) K.shift.press(w); await step(); }
        for (let i = 0; i < 200 && K.on; i++) await step();
        // (the shift set the walk's clock to ten at night and handed it back at the minute it ended: the beats after this one
        // were written for the hour the walk had, so it is given back, as the beats before do with clockWas)
        const back = !K.on; g.setClock(...was); await step(4);
        return { covers, served, paid: P.balance().cash - c0, back };
      });
      if (r.err) fail(`the night shift: ${r.err}`);
      else if (!r.covers || r.served < 1 || !(r.paid > 0) || !r.back) fail(`the night shift: ${JSON.stringify(r)}`);
      else ok(`the night shift: clocked in at the staff door, ${r.served} served, out early with ¥${r.paid}, the walk handed back`);
    }
    if (process.env.WALK_ONLY === 'loose') { await b.close(); console.log(errors.length ? `${errors.length} failure(s)` : 'walk loose: all passed'); process.exit(errors.length ? 1 : 0); }
    // SKY GATE: in its hall (a hero level open to the sky: its floor, its two lifts and their shaft), E or a tap takes the
    // lift, watched from outside the tower as it climbs (game.js rideLift; the owner found the ride in the dark odd and the
    // tower climbed from outside the better, November 2026), out at the top stop
    const lobby = await p.evaluate(() => { const g = window.__game, l = (g.G.lifts || []).find(q => q.id === 'sky-gate'), s = l && l.stops[0]; if (!s) return null; const [ax, ay, az] = s.at, [dx, dy] = s.door || s.at, n = Math.hypot(ax - dx, ay - dy) || 1; g.player.x = ax - (ax - dx) / n * 1.2; g.player.y = ay - (ay - dy) / n * 1.2; g.player.z = az; g.player.h = Math.atan2(ax - dx, ay - dy); g.player.speed = 0; return { top: l.stops[l.stops.length - 1].at[2], street: az }; });
    if (!lobby) fail('no SKY GATE lift (game.json lifts "sky-gate") on the map');
    else if (!(await waitPrompt(/lift/i))) fail(`in SKY GATE's lobby on the walk, nothing offers the lift ("${await prompt()}")`);
    else {
      // (the hall is a hero level of its own, cities/shibuya/hero_skylobby.py: loaded and shown round you, its floor stood on)
      const hall = await p.evaluate(async () => { const g = window.__game, H = g.hero && g.hero(); for (let i = 0; i < 480; i++) { const L = H && H.levels.find(q => q.h.id === 'skylobby'); if (L && L.state === 'ready' && L.h.shown) break; await new Promise(r => setTimeout(r, 250)); } /* (two minutes: a level fetched as you are put by it compiles its shaders on a software renderer for most of one) */ const L = H && H.levels.find(q => q.h.id === 'skylobby'); return L ? { state: L.state, shown: !!L.h.shown, feet: +(g.player.z - (g.nav.terrain(g.player.x, g.player.y) + g.nav.lift(g.player.x, g.player.y))).toFixed(3), floor: L.h.z } : null; });
      if (!hall) fail('SKY GATE\'s hall: no hero level "skylobby" on the map');
      else if (hall.state !== 'ready' || !hall.shown) fail(`SKY GATE's hall is not drawn round you in its lobby (${JSON.stringify(hall)})`);
      else ok(`SKY GATE's hall drawn round you in its lobby (${JSON.stringify(hall)})`);
      // (the view comes round to the lift as its offer comes up, once no hand has been on it for a second: game.js, the
      // prompt's lift. Given up to six seconds of frames, simulation and camera together (advance() moves the world and
      // left the camera most of a turn behind), until the turn is done, and half a second more)
      const hallView = await p.evaluate(() => { const g = window.__game, l = g.G.lifts.find(q => q.id === 'sky-gate'), s = l.stops[0], want = Math.atan2(s.at[0] - s.door[0], s.at[1] - s.door[1]); let i = 0; for (; i < 120; i++) { g.frame(0.05); if (g.cam.yawTo == null && Math.abs(Math.atan2(Math.sin(g.cam.yaw - want), Math.cos(g.cam.yaw - want))) < 0.1) break; } for (let k = 0; k < 10; k++) g.frame(0.05); return { yaw: +g.cam.yaw.toFixed(2), want: +want.toFixed(2), yawTo: g.cam.yawTo, idle: +(g.t() - g.cam.lastInput).toFixed(1), s: +((i + 1) * 0.05).toFixed(2) }; });
      await shot('7a-hall');
      // (and the hall is a picture, not one flat tone from edge to edge: issue 144)
      // (0.6: the lacquered wall across the frame under a strip of the deck was 0.73 of it one tone, and passed at 0.85.
      // A flat frame is kept, whatever STILLS says, with where the camera and the level stood, and taken again after three
      // seconds of whole frames: main's checks found it flat on a phone's page now and then, which no run here has shown,
      // and the still is what tells a level still arriving from a picture that is wrong)
      const hallPng = () => p.screenshot({ timeout: 120000 });
      let hallTone = await tones(p, await hallPng()), hallFlat = flat(hallTone, 0.6);
      if (hallFlat) {
        const where = await p.evaluate(() => { const g = window.__game, c = g.camera.position, pl = g.player, H = g.hero && g.hero(), L = H && H.levels.find(q => q.h.id === 'skylobby'); return { cam: [c.x, -c.z, c.y].map(v => +v.toFixed(2)), at: [pl.x, pl.y, pl.z].map(v => +v.toFixed(2)), pull: +(g.cam.pull || 0).toFixed(2), dist: +g.cam.dist.toFixed(2), level: L ? { state: L.state, shown: !!(L.root && L.root.visible), steps: L.steps } : null }; });
        require('fs').writeFileSync(`${out}/${phone ? 'phone' : 'desk'}-7a-hall-flat.png`, await hallPng());
        console.log(`(the hall's frame is flat at first: ${hallFlat}; ${JSON.stringify(where)}; kept as ${phone ? 'phone' : 'desk'}-7a-hall-flat.png, taken again after three seconds)`);
        await p.evaluate(async () => { const g = window.__game; for (let k = 0; k < 60; k++) { g.frame(0.05); if (k % 6 === 5) await new Promise(r => requestAnimationFrame(r)); } });
        hallTone = await tones(p, await hallPng()); hallFlat = flat(hallTone, 0.6);
      }
      if (hallFlat) fail(`SKY GATE's hall: the frame is one flat tone (${hallFlat}; the view ${JSON.stringify(hallView)}; the still: ${phone ? 'phone' : 'desk'}-7a-hall-flat.png)`);
      else ok(`SKY GATE's hall: a picture (luma sd ${hallTone.sd}, ${Math.round(hallTone.share * 100)}% its commonest tone)`);
      await act();
      await p.evaluate(() => window.__game.advance(4.5)); // (the shot eases off from your shoulder: by now it is well up the face, turned out to the city)
      const mid = await p.evaluate(() => { const g = window.__game, c = g.camera.position, x = c.x, y = -c.z, z = c.y; return { z: +z.toFixed(1), inside: !!g.nav.col.overlap(x, y, 0.3, z - 0.3, z + 0.3), riding: !!g.cine.active }; });
      await shot('7b-climb');
      const climbTone = await tones(p, await p.screenshot({ timeout: 120000 })), climbFlat = flat(climbTone);
      if (climbFlat) { require('fs').writeFileSync(`${out}/${phone ? 'phone' : 'desk'}-7b-climb-flat.png`, await p.screenshot({ timeout: 120000 })); fail(`SKY GATE: mid-ride the frame is one flat tone (${climbFlat}; the camera at ${await p.evaluate(() => { const c = window.__game.camera.position; return JSON.stringify([c.x, -c.z, c.y].map(v => +v.toFixed(1))); })}; the still: ${phone ? 'phone' : 'desk'}-7b-climb-flat.png)`); }
      // (the rest of the climb a quarter of a second at a time: the camera rises, and never by a jump. It was put on the
      // tower's roof for a frame when the shot's roofline clamp caught it beside the shaft)
      const rise = await p.evaluate(() => { const g = window.__game; let z = g.camera.position.y, jump = 0, drop = 0; for (let i = 0; i < 60 && g.cine.active; i++) { g.advance(0.25); const y = g.camera.position.y; jump = Math.max(jump, y - z); drop = Math.max(drop, z - y); z = y; } return { jump: +jump.toFixed(1), drop: +drop.toFixed(1) }; });
      if (rise.jump > 25 || rise.drop > 8) fail(`SKY GATE: the climb's camera jumps (${JSON.stringify(rise)} m in a quarter of a second)`);
      const top = await p.evaluate(() => window.__game.player.z);
      if (!mid.riding || mid.z < lobby.street + 20 || mid.inside) fail(`SKY GATE: mid-ride the camera is not climbing outside the tower (${JSON.stringify(mid)})`);
      else if (top < lobby.top - 3) fail(`SKY GATE: the ride ended at ${top.toFixed(0)} m, not the top stop (${lobby.top.toFixed(0)} m)`);
      else ok(`SKY GATE: watched from outside the tower, the camera at ${mid.z} m mid-ride, out at ${top.toFixed(0)} m`);
    }
    // Taro's story (walktalk.js "Above the crossing"): on the roof he asks for the crossing photographed from the
    // helicopter, and a photograph from the roof on foot is not it
    // (his talk as a player has it: beside him on the roof, on the deck's side, and the conversation's camera on his first
    // line. Issue 145: no still was taken of it, and the stills of the walk's people had looked at him from the street
    // 226 m below. The shot the game cut to says where his face is in the frame, game.js talkCam.log: it is in front of
    // the lens, inside the frame and over the words, with no wall or body before it and the lens in no wall)
    const taroShot = await p.evaluate(async () => {
      const g = window.__game, T3 = window.THREE, t = g.walkTalk(), n = g.npcs.find(q => q.id === 'taro');
      if (!t || !n) return { err: 'no Taro on the walk' };
      t.startAt('air'); // (his turn in the walk's line: every story before his told)
      let at = null;
      for (const da of [0, Math.PI, Math.PI / 2, -Math.PI / 2, Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4]) {
        const x = n.x + Math.sin(n.h + da) * 1.6, y = n.y + Math.cos(n.h + da) * 1.6;
        if (!g.nav.walk(x, y, n.z, true).ok || !g.nav.room(x, y, n.z, 0.35) || !g.nav.floorAt(x, y, n.z + 1)) continue;
        if (g.nav.clearFraction(new T3.Vector3(x, n.z + 1.55, -y), new T3.Vector3(n.x, n.z + 1.55, -n.y)) < 0.99) continue;
        at = [x, y]; break;
      }
      if (!at) return { err: 'nowhere on the roof to stand beside Taro' };
      const pl = g.player; pl.x = at[0]; pl.y = at[1]; pl.z = n.z; pl.vz = 0; pl.speed = 0; pl.ground = true; pl.h = Math.atan2(n.x - pl.x, n.y - pl.y); g.cam.snap = true;
      g.advance(0.3);
      const n0 = g.talkCam ? g.talkCam.log.length : 0;
      if (!t.talk(n)) return { err: 'Taro has nothing to say' };
      for (let i = 0; i < 40; i++) { g.frame(0.05); await new Promise(r => requestAnimationFrame(r)); }
      const L = g.talkCam && g.talkCam.log.length > n0 ? g.talkCam.log[g.talkCam.log.length - 1] : null;
      return L ? { kind: L.kind, x: L.x, y: L.y, front: L.front, block: L.block || null, inWall: !!L.inWall, panel: L.panel || 0 } : { err: 'the talk cut to no shot of its own' };
    });
    if (taroShot.err) fail(`on the roof, Taro's talk: ${taroShot.err}`);
    else {
      await p.waitForTimeout(1500);
      await shot('8-taro-talk');
      const T = taroShot, low = -1 + 2 * T.panel; // (the foot of the picture left over the words, in the frame's own -1 to 1)
      if (!T.front || Math.abs(T.x) > 0.92 || T.y > 0.92 || T.y < low || T.block || T.inWall) fail(`on the roof, Taro's talk: his head is not in the frame over the words (${JSON.stringify(T)})`);
      else ok(`on the roof, Taro's talk: his face in the frame at ${T.x}, ${T.y}, over the words (${T.kind})`);
    }
    const taroAsked = await p.evaluate(() => {
      const g = window.__game, t = g.walkTalk(), n = g.npcs.find(q => q.id === 'taro');
      if (!t || !n) return 'no Taro on the walk';
      if (!g.dlg.open) { t.startAt('air'); if (!t.talk(n)) return 'Taro has nothing to say'; } // (his turn in the walk's line: every story before his told)
      for (let i = 0; i < 60 && g.dlg.open; i++) g.dlg.next(false);
      const e = t.errand(), roofShot = t.photo({ z: 250, sees: () => true });
      return `${e ? e.text : 'nothing asked'}${roofShot ? ' (and a photograph from the roof on foot was taken for it)' : ''}`;
    });
    if (!/helicopter/i.test(taroAsked) || /on foot was taken/.test(taroAsked)) fail(`on the roof, Taro: "${taroAsked}"`);
    else ok(`on the roof, Taro asks: "${taroAsked}"`);
    // the helicopter: up on the roof beside it (as the SKY GATE lift and the escalator bring you), fetched and drawn there
    const pad = await p.evaluate(() => { const g = window.__game, s = g.heli.st, d = g.heli.doorAt(); g.player.x = d.x + (d.x - s.x) * 0.8; g.player.y = d.y + (d.y - s.y) * 0.8; g.player.z = s.z; g.player.speed = 0; g.player.vz = 0; return { z: s.z }; });
    const seen = await p.waitForFunction(() => window.__game.heli.loaded() && window.__game.heli.group.visible, null, { timeout: 240000, polling: 500 }).then(() => true, () => false);
    // (and how many Chromium processes the machine runs: all three sightings came in full runs, other parts beside it)
    const chromes = () => { try { return +require('child_process').execSync('pgrep -c -f chrom || true').toString().trim() || 0; } catch (e) { return null; } };
    if (!seen) fail(`up on the roof beside the helicopter's pad (${pad.z.toFixed(0)} m), it never stands there: chromium processes ${chromes()}, ${JSON.stringify(await p.evaluate(() => { const g = window.__game, h = g.heli; return { visible: h.group.visible, late: h.late ? h.late() : null, up: window.OEWorld && OEWorld.uploadStats ? OEWorld.uploadStats() : null, gate: window.__gate ? Object.assign({}, window.__gate.n) : null, pageS: Math.round(performance.now() / 1000), player: [g.player.x, g.player.y, g.player.z].map(v => +v.toFixed(1)) }; }))}`);
    else if (!(await waitPrompt(/Board the helicopter/))) fail(`beside the helicopter on the walk, nothing offers to board it ("${await prompt()}")`);
    else {
      await act();
      await p.evaluate(() => window.__game.advance(4));
      if ((await mode()) !== 'heli') fail(`E (or a tap) by the helicopter: not at the stick (${await mode()})`);
      else {
        await keysFor(/climb/i);
        const kl = await keyLine(), btn = phone ? await listed('.gt-btns button') : [], z0 = await p.evaluate(() => window.__game.heli.st.z);
        if (!(phone ? /climb/i.test(kl) : /climb/i.test(kl) && /descend/i.test(kl))) fail(`at the stick, the foot of the frame does not show the helicopter's keys ("${kl}")`);
        if (phone && !(btn.includes('Up') && btn.includes('Down'))) fail(`at the stick on a phone, the buttons are ${JSON.stringify(btn)} (want Up and Down)`);
        await hold('Space', 10); await p.waitForTimeout(1200);
        const z1 = await p.evaluate(() => window.__game.heli.st.z), up = await corner();
        if (z1 - z0 < 10) fail(`at the stick with Space held for ten seconds, the helicopter climbed ${(z1 - z0).toFixed(1)} m`);
        else if (!/m up/.test(up)) fail(`in the air, the corner does not say the height ("${up}")`);
        else ok(`flew: climbed ${(z1 - z0).toFixed(0)} m off the roof; the corner says "${up}"`);
        await shot('7c-heli');
        await seatsRead('at the helicopter\'s stick');
        // over the crossing with the camera up (photo mode holds the world): Taro's photograph from the air, then back
        // over the roof to set down
        const overCrossing = () => p.evaluate(() => {
          const g = window.__game, s = g.heli.st, was = { x: s.x, y: s.y, z: s.z };
          Object.assign(s, { x: 368, y: -1016, z: 15 + 130 });
          for (const k of ['vx', 'vy', 'vz', 'speed']) if (k in s) s[k] = 0;
          for (let i = 0; i < 3; i++) g.frame(0.05);
          g.photoMode(true); Object.assign(g.photo, { az: 0, pitch: 1.35, dist: 45 });
          return was;
        });
        // (the photo camera over the crossing before the release: what the photograph is judged by, read from the camera
        // itself, not from its matrix reading alike over six of the display's frames: issues 142 and 153)
        const atPose = () => until(() => { const g = window.__game, c = g.camera, f = g.photo.focus, e = c.matrixWorld.elements; return g.photo.on && Math.abs(Math.hypot(e[12] - f.x, e[13] - f.y, e[14] - f.z) - g.photo.dist) < 1.5 && e[13] - f.y > 35; }, null, 90000);
        const sixAlike = async () => { await p.waitForFunction(() => window.__game.camera.position.y > 120, null, { timeout: 90000, polling: 500 }).catch(() => {}); await p.evaluate(() => new Promise(r => { const c = window.__game.camera; let was = null, same = 0, n = 0; const f = () => { const now = c.matrixWorld.elements.map(v => v.toFixed(3)).join(); same = now === was ? same + 1 : 0; was = now; if (same >= 6 || ++n > 900) r(); else requestAnimationFrame(f); }; requestAnimationFrame(f); })); };
        // the shutter, with what the page was doing as it was released and whether the crossing is in the photograph: a
        // photograph that is not Taro's says why in its own line
        const release = () => p.evaluate(() => {
          const g = window.__game, T = window.THREE, c = g.camera, why = { photo: g.photo.on, talk: !!(g.dlg && g.dlg.open), film: !!(g.cine && g.cine.active), mode: g.player.mode };
          g.snapPhoto();
          const F = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)), e = c.matrixWorld.elements, f = g.photo.focus, s = g.heli.st;
          Object.assign(why, { sees: F.containsPoint(new T.Vector3(368, 15, 1002)), lens: [e[12], -e[14], e[13]].map(v => +v.toFixed(1)), focus: [f.x, -f.z, f.y].map(v => +v.toFixed(1)), heli: [s.x, s.y, s.z].map(v => +v.toFixed(1)) });
          g.photoMode(false);
          const st = g.walkTalk().state(), er = g.walkTalk().errand();
          return { met: !!(st.air && st.air.met), errand: er ? er.text : '', why };
        });
        const back = await overCrossing();
        if (!(await atPose())) fail('over the crossing with the camera up, photo mode\'s camera did not come to the pose asked for in 90 s');
        await shot('7d-air-photo');
        const aerial = await release();
        if (!aerial.met) fail(`over the crossing in the helicopter, a photograph of it does not meet what Taro asked (${JSON.stringify(aerial.why)})`);
        else if (!/Back to Taro/.test(aerial.errand)) fail(`the aerial photograph taken, the corner does not send you back to Taro ("${aerial.errand}")`);
        else ok(`a photograph of the crossing from the helicopter: "${aerial.errand}"`);
        // AIR_N=n: the same photograph n times more, to say how often it misses (AIR_WAIT=six: after the wait the check
        // had, the lens's matrix alike over six frames; pose, the default: after the pose is reached; none: at once)
        if (+process.env.AIR_N) {
          const N = +process.env.AIR_N, W = process.env.AIR_WAIT || 'pose'; let miss = 0;
          for (let i = 0; i < N; i++) {
            await p.waitForTimeout(300 + (i % 7) * 130);
            await overCrossing();
            if (W === 'six') await sixAlike(); else if (W === 'pose') await atPose();
            const r = await release();
            if (!r.why.sees) { miss++; console.log(`  (${i + 1}: the crossing is not in the photograph: ${JSON.stringify(r.why)})`); }
          }
          (miss ? fail : ok)(`${N - miss} of ${N} more photographs from the helicopter have the crossing in them (AIR_WAIT=${W})`);
        }
        // the air challenges at the stick (aerial.js, chute.js; docs/AIR.md): the second button (G) names them and opens their
        // menu, a light check is started from it, its line and the first gate's lamp come on, and G again leaves it
        // (tools/air_play.js flies the courses and the jumps; NO_AIR=1 leaves this out)
        if (!process.env.NO_AIR) {
          // (the photographs from the helicopter just taken: the lens put away first, as a player does, then the prompt waited for)
          await p.evaluate(() => { const g = window.__game; if (g.photo && g.photo.on) g.photoMode(false); });
          // (and there to be pressed: shown, and the topmost thing at its middle. While the camera's crane eases back from the
          // photograph the stage hides the prompt, and a tap at it then fell through to the canvas: walk2, 6 December)
          const offered = await p.waitForFunction(() => { const m = document.getElementById('gp-alt'), t = document.getElementById('gp-alt-text'); if (!(m && !m.hidden && t && /air|空/i.test(t.textContent))) return false; const r = m.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!top && m.contains(top); }, null, { timeout: 60000, polling: 250 }).then(() => true, () => false);
          const alt = await p.evaluate(() => { const m = document.getElementById('gp-alt'), t = document.getElementById('gp-alt-text'); return m && !m.hidden && t ? t.textContent : ''; });
          if (!offered) fail(`at the stick on the walk, the second button does not offer the air challenges ("${alt}"; ${JSON.stringify(await p.evaluate(() => { const g = window.__game; return { mode: g.player.mode, why: g.bikeWhy(), photo: !!(g.photo && g.photo.on), dlg: g.dlg.open, air: !!g.air() }; }))})`);
          else {
            // (pressed as a player presses it: when the box is free and the button there; a line or a call that takes the box as
            // the menu opens is let pass, and the button pressed again, three times at most: on a runner, Taro's errand moving
            // on after the photograph took the box from the menu within half a second)
            for (let k = 0; k < 3; k++) {
              await p.waitForFunction(() => !window.__game.dlg.open, null, { timeout: 15000, polling: 250 }).catch(() => {});
              await p.waitForFunction(() => { const m = document.getElementById('gp-alt'); if (!m || m.hidden) return false; const r = m.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!top && m.contains(top); }, null, { timeout: 30000, polling: 250 }).catch(() => {});
              if (phone) await press('#gp-alt'); else await p.keyboard.press('KeyG');
              const up = (await require('./world_wait').frameWait(p, () => { const d = window.__game.dlg; return d.open && /air|空|light|灯/i.test((document.getElementById('gd-name') || document.body).textContent + (d.line ? d.line.text : '')); })).met;
              if (up) break;
              console.log(`(the air menu not up after press ${k + 1}: ${JSON.stringify(await p.evaluate(() => ({ open: window.__game.dlg.open, line: window.__game.dlg.line })))})`);
            }
            // (its line typed out first, then the answers; the world held here types nothing, so the line is passed as a key or
            // a tap passes it, hud.js next)
            await p.evaluate(() => { const d = window.__game.dlg; if (d.open && !d.hasChoices) d.next(false, true); });
            await p.waitForFunction(() => document.querySelectorAll('#gd-choices button').length >= 4, null, { timeout: 30000, polling: 250 }).catch(() => {});
            const menu = await p.evaluate(() => { const g = window.__game; return { open: g.dlg.open, n: document.querySelectorAll('#gd-choices button').length }; });
            if (!menu.open || menu.n < 4) {
              // (why: what the second button's providers answer now, and whether the menu opens when its action is called)
              const why = await p.evaluate(() => { const g = window.__game, b = g.bike && g.bike(), c = g.chute(), a = g.air(), alt = f => { try { const r = f && f.alt(); return r ? `${r.key} ${r.text}` : null; } catch (e) { return String(e); } };
                const r = { bike: alt(b), chute: alt(c), air: alt(a), mode: g.player.mode, held: g.held(), photo: !!(g.photo && g.photo.on) }; const x = a && a.alt(); if (x) { x.act(); r.direct = g.dlg.open; g.dlg.quit(); } return r; });
              fail(`G at the stick: no menu of the light checks and jumps (${JSON.stringify(menu)}; ${JSON.stringify(why)})`);
              await p.evaluate(() => window.__game.dlg.quit());
            }
            else {
              // (judged by what it did, the course started: on a slow runner the press was taken while answer()'s own
              // confirmation timed out, and its second try waited for a button the taken answer had put away)
              const took = await answer(p, 0, { phone, tries: 1, timeout: 60000 }).catch(() => false);
              const started = (await require('./world_wait').frameWait(p, () => window.__game.air().state.course === 'station', { seconds: 20 })).met;
              if (!started) fail(`the light check in the menu: the answer not taken (${took})`);
              await p.waitForTimeout(600);
              const on = await p.evaluate(() => { const A = window.__game.air(), el = document.getElementById('g-air'); return { course: A.state.course, next: A.state.next, line: el && !el.hidden ? el.textContent : '', lamps: A.lamps().filter(l => l.visible).length }; });
              if (on.course !== 'station' || !on.line || !on.lamps) fail(`a light check chosen from the menu: not started, or its line or lamps not shown (${JSON.stringify(on)})`);
              else ok(`a light check started from the stick: "${on.line.slice(0, 60)}", ${on.lamps} searchlights up`);
              await shot('7c-air');
              if (phone) await press('#gp-alt'); else await p.keyboard.press('KeyG');
              await p.waitForTimeout(400);
              const left = await p.evaluate(() => window.__game.air().state.course);
              if (left) fail(`G again during a light check did not leave it (${left})`); else ok('and left again');
            }
          }
        }
        await p.evaluate(was => { const g = window.__game, s = g.heli.st; Object.assign(s, { x: was.x, y: was.y, z: was.z }); for (const k of ['vx', 'vy', 'vz', 'speed']) if (k in s) s[k] = 0; g.frame(0.05); }, back);
        await p.evaluate(() => { const g = window.__game; for (let i = 0; i < 60 && !g.heli.st.landed; i++) g.advance(0.5, ['KeyC']); g.advance(1); });
        if (!(await waitPrompt(/Get out/))) fail(`landed, nothing offers to get out of the helicopter ("${await prompt()}")`);
        else { await act(); await p.evaluate(() => window.__game.advance(3)); if ((await mode()) !== 'foot') fail(`out of the helicopter: still ${await mode()}`); else ok('landed and climbed out'); }
      }
    }
  }
  await pace();
  { // home (home.js, docs/HOME.md): at its building's door the flat is fetched, and in its hall the lift offers to take you up
    // (the flat itself is played by tools/home_play.js)
    const h = await p.evaluate(async () => {
      const g = window.__game, H = g.home && g.home();
      if (!H) return { why: 'no home' };
      for (let i = 0; i < 150 && !H.plan; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
      if (!H.plan) return { why: 'no plan' };
      const o = H.plan.door_out; g.spawn([o[0], o[1] - 3]);
      for (let i = 0; i < 400 && !H.loaded; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
      if (!H.loaded) return { why: 'not fetched at its door' };
      const s = H.plan.spots.lift_up; Object.assign(g.player, { mode: 'foot', x: s.at[0], y: s.at[1], z: H.z6 + s.at[2], speed: 0 });
      if (g.dlg.open && g.dlg.quit) g.dlg.quit();
      for (let i = 0; i < 6; i++) g.frame(0.05);
      const a = g.currentAction();
      return { text: a ? a.text : '', room: H.room, n: H.plan.number };
    });
    if (h.why || !h.text.includes(h.n) || h.room !== 'hall') fail(`home: ${JSON.stringify(h)}`); else ok(`home: in the building's hall, "${h.text}"`);
  }
  { // room 801 furnished (furnish.js, docs/FURNISH.md): in the room "Arrange the room" is offered and opens, a piece picked up
    // and turned a quarter is put down where it may be or goes back, and every piece is where it may be after (played by
    // pointer and touch, every piece against what is drawn: tools/furnish_play.js)
    const f = await p.evaluate(() => {
      const g = window.__game, H = g.home && g.home();
      if (!H || !H.loaded) return { why: 'the flat not loaded' };
      const s = H.plan.spots.curtains;
      Object.assign(g.player, { mode: 'foot', x: s.at[0] - s.face[0] * 1.3, y: s.at[1] - s.face[1] * 1.3, z: H.z6, speed: 0, vz: 0, auto: null });
      if (g.dlg.open && g.dlg.quit) g.dlg.quit();
      for (let i = 0; i < 6; i++) g.frame(0.05);
      const F = H.furnish, a = H.alt();
      if (!F || !a) return { why: 'nothing offers to arrange the room', room: H.room, furnish: !!F };
      a.act(); for (let i = 0; i < 6; i++) g.frame(0.05);
      if (!F.on) return { why: 'arranging did not open' };
      const it = F.state.items.find(i => i.kind === 'sofa' && !i.stored), r0 = it.r;
      F.select(it); F.turn(it, Math.PI / 2); F.after(it); F.settle(false);
      const bad = F.state.items.filter(i => !i.stored && F.why(i)).map(i => i.kind);
      F.close(); for (let i = 0; i < 4; i++) g.frame(0.05);
      return { text: a.text, turned: Math.abs(it.r - r0) > 0.01, bad, on: F.on };
    });
    if (f.why || f.bad.length || f.on) fail(`furnish: ${JSON.stringify(f)}`); else ok(`furnish: "${f.text}", the sofa ${f.turned ? 'turned a quarter' : 'back where it was'}, every piece where it may be`);
  }
  { // the street's pastimes (pastimes.js, docs/PASTIMES.md): at Center Gai's mouth the capsule machines built, and one offered
    const m = await p.evaluate(async () => {
      const g = window.__game, P = g.pastimes;
      if (!P) return { why: 'no pastimes' };
      for (let i = 0; i < 150 && !P.front(); i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
      const F = P.front(); if (!F) return { why: 'no places' };
      g.spawn([F.mid[0] + F.n[0] * 5, F.mid[1] + F.n[1] * 5]);
      for (let i = 0; i < 400 && !P.loaded; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
      if (!P.loaded) return { why: 'not built near the shopfront' };
      const u = P.units().find(q => !q.tier);
      Object.assign(g.player, { mode: 'foot', x: u.x + F.n[0] * 0.75, y: u.y + F.n[1] * 0.75, h: Math.atan2(-F.n[0], -F.n[1]), speed: 0, auto: null });
      let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(r => setTimeout(r, 60)); }
      return { text: a ? a.text : '', n: P.units().length };
    });
    if (m.why || m.n !== 12 || !m.text) fail(`pastimes: ${JSON.stringify(m)}`); else ok(`pastimes: at Center Gai's mouth, "${m.text}"`);
  }
  { // the rooms up the street (karaoke.js, ramen.js, nonbei.js; docs/PASTIMES.md, docs/BAR.md): the karaoke box's door, the ramen shop's and the bar's in Nonbei Yokocho, each built as
    // you come near and offering to go in (played through: tools/sitdown_play.js, tools/bar_play.js)
    const m = await p.evaluate(async () => {
      const g = window.__game, P = g.pastimes, out = {};
      if (!P || !P.sites) return { why: 'no rooms' };
      for (const id of ['karaoke', 'ramen', 'bar']) {
        let q = P.sites().find(s => s.id === id);
        for (let i = 0; i < 150 && !(q && q.at); i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); q = P.sites().find(s => s.id === id); }
        if (!q || !q.at) { out[id] = 'no place'; continue; }
        g.spawn([q.at[0] + q.n[0] * 5, q.at[1] + q.n[1] * 5]);
        for (const t0 = g.t(), w0 = Date.now(); g.t() - t0 < 20 && Date.now() - w0 < 300000 && !(q = P.sites().find(s => s.id === id)).built;) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
        if (!q.built) { out[id] = 'not built'; continue; }
        Object.assign(g.player, { mode: 'foot', x: q.at[0] + q.n[0] * 1.0, y: q.at[1] + q.n[1] * 1.0, h: Math.atan2(-q.n[0], -q.n[1]), speed: 0, auto: null });
        let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await new Promise(r => setTimeout(r, 60)); }
        out[id] = a ? a.text : '';
      }
      return out;
    });
    if (m.why || !/karaoke/i.test(m.karaoke || '') || !/ramen/i.test(m.ramen || '') || !/bar/i.test(m.bar || '')) fail(`the rooms up the street: ${JSON.stringify(m)}`); else ok(`the rooms up the street: "${m.karaoke}", "${m.ramen}", and in Nonbei Yokocho "${m.bar}"`);
  }
  { // from the street to the stage (busk.js, livehouse.js; docs/STAGE.md): both pitches found on open pavement; at the one by
    // Haru's, in the evening and dry, a busk offered, the guitar set out in your figure's hands and the first song begun,
    // someone stopping, then packed away and the walk handed back; in the rain, nothing offered (an amp and a guitar do not
    // go out in it); the live house's door on Center Gai built and offering (played through: tools/stage_play.js)
    const m = await p.evaluate(async () => {
      const g = window.__game, P = g.pastimes, B = P && P.busk, wait = () => new Promise(r => setTimeout(r, 60));
      if (!B) return { why: 'no busk' };
      for (let i = 0; i < 100 && !(B.pitches || []).length; i++) { g.frame(0.05); await wait(); }
      const pit = B.pitches || [], q = pit.find(x => x.id === 'hachiko');
      if (pit.length < 2 || !q) return { why: 'the pitches', pit: pit.length };
      g.spawn([q.x + 3, q.y]); for (let i = 0; i < 40; i++) { g.frame(0.05); await wait(); }
      Object.assign(g.player, { mode: 'foot', x: q.x, y: q.y, h: q.h, speed: 0, auto: null });
      let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await wait(); }
      const wet = !!(g.voice && window.OEWeather && /rain|drizzle|storm/.test(OEWeather.S.kind)), out = { wet, text: a ? a.text : '', pit: pit.length };
      if (!a || !/busk|路上|街头/i.test(a.text)) return out;
      a.act(); for (let i = 0; i < 10; i++) { g.frame(0.05); await wait(); }
      B.setup('guitar');
      for (let i = 0; i < 200 && !(B.songs); i++) { g.frame(0.05); await wait(); }
      const s = B.songs && B.songs.songs.find(x => x.busk); if (s) B.choose(s);
      for (let i = 0; i < 400 && !B.song; i++) { g.frame(0.05); await wait(); }
      for (let i = 0; i < 300 && !(B.state && B.state.crowd); i++) { g.frame(0.05); await wait(); }
      Object.assign(out, { song: B.song ? B.song.id : null, state: B.state });
      B.end(true); for (let i = 0; i < 40; i++) { g.frame(0.05); await wait(); }
      out.back = !P.on && g.player.rig.root.visible;
      return out;
    });
    if (m.why) fail(`the busk: ${JSON.stringify(m)}`);
    else if (m.wet) { if (/busk|路上|街头/i.test(m.text)) fail(`the busk offered in the rain ("${m.text}")`); else ok(`the busk: ${m.pit} pitches found; in the rain, nothing offered${m.text ? ` (only "${m.text}")` : ''}`); }
    else if (!m.text) ok(`the busk: ${m.pit} pitches found; not offered at this hour (an evening's, half past four to twenty to midnight)`);
    else if (!m.song || !m.state || !m.state.figure || !m.state.kit.includes('inst') || !m.state.crowd || !m.back) fail(`the busk: ${JSON.stringify(m)}`);
    else ok(`the busk: "${m.text}", the guitar out, "${m.song}" begun, ${m.state.crowd} coming to listen, packed away and the walk handed back`);
    const l = await p.evaluate(async () => {
      const g = window.__game, P = g.pastimes, wait = () => new Promise(r => setTimeout(r, 60));
      let q = P.sites().find(s => s.id === 'live'); for (let i = 0; i < 150 && !(q && q.at); i++) { g.frame(0.05); await wait(); q = P.sites().find(s => s.id === 'live'); }
      if (!q || !q.at) return { why: 'no place' };
      g.spawn([q.at[0] + q.n[0] * 5, q.at[1] + q.n[1] * 5]);
      for (const t0 = g.t(), w0 = Date.now(); g.t() - t0 < 20 && Date.now() - w0 < 300000 && !(q = P.sites().find(s => s.id === 'live')).built;) { g.frame(0.05); await wait(); }
      if (!q.built) return { why: 'not built' };
      Object.assign(g.player, { mode: 'foot', x: q.at[0] + q.n[0] * 1.0, y: q.at[1] + q.n[1] * 1.0, h: Math.atan2(-q.n[0], -q.n[1]), speed: 0, auto: null });
      let a = null; const chase = q => { const P = g.pursuit && g.pursuit(), o = P && P.action && P.action(); return !!(q && o && o.text === q.text); }; for (let i = 0; i < 400 && (!(a = g.currentAction()) || chase(a)); i++) { if (g.dlg.open && g.dlg.quit) g.dlg.quit(); g.frame(0.05); await wait(); }
      return { text: a ? a.text : '' };
    });
    if (l.why || !/live|ライブ|演出/i.test(l.text || '')) fail(`the live house: ${JSON.stringify(l)}`); else ok(`the live house on Center Gai: "${l.text}"`);
  }
  { // a hidden place (secrets.js; docs/SECRETS.md): Nonbei Yokocho's lanes, built as you come near, known as you stand in
    // one, heard as the lane; walked to from the walk's start and the river's head too: tools/secrets_play.js
    const m = await p.evaluate(async () => {
      const g = window.__game, S = g.secrets;
      if (!S) return { why: 'no hidden places' };
      for (let i = 0; i < 200 && !S.data; i++) { g.frame(0.05); await new Promise(r => setTimeout(r, 100)); }
      if (!S.data) return { why: 'no data' };
      const L = S.data.places.nonbei.lanes.find(q => q.id === 'west'), a = L.line[0], b = L.line[1], x = a[0] + (b[0] - a[0]) * 0.4, y = a[1] + (b[1] - a[1]) * 0.4;
      g.spawn([x, y]);
      for (const t0 = g.t(), w0 = Date.now(); g.t() - t0 < 15 && Date.now() - w0 < 300000 && !S.live().includes('nonbei');) { g.frame(0.05); await new Promise(r => setTimeout(r, 60)); }
      // (stood there on foot until the game has counted you in the lane: from your car, the walk's third part, the first
      // frames after a spawn still settle where you are)
      for (let i = 0; i < 100 && !(S.inside && S.inside.id === 'nonbei'); i++) {
        if (g.dlg.open && g.dlg.quit) g.dlg.quit();
        Object.assign(g.player, { mode: 'foot', x, y, speed: 0, auto: null });
        g.frame(0.05); if (i % 10 === 9) await new Promise(r => setTimeout(r, 0));
      }
      const root = S.root('nonbei'), me = g.player;
      return { built: S.live().includes('nonbei'), inside: S.inside && S.inside.id, sound: S.sound && S.sound.verb, lanterns: root ? root.userData.lanterns : 0, lamp: +S.U.uLamp.value.toFixed(2), glow: +S.U.uGlow.value.toFixed(2), me: [+me.x.toFixed(1), +me.y.toFixed(1), me.mode], at: S.where(x, y) };
    });
    if (m.why || !m.built || m.inside !== 'nonbei' || m.sound !== 'lane' || m.lanterns < 10 || (m.lamp > 0.5 && m.glow < 0.8)) fail(`Nonbei Yokocho: ${JSON.stringify(m)}`);
    else ok(`Nonbei Yokocho: built, in the west lane with its sound, ${m.lanterns} lanterns (glow ${m.glow})`);
  }
  { // the camera's window in nobody's body, every frame of the walk so far, on foot, by car and in the helicopter (issue 226)
    const ci = require('./cam_intrude'), R = process.env.CAM_IN !== '1' ? { off: true } : await ci.report(p), { errs } = R.off ? { errs: [] } : ci.print(R);
    if (!R.off && (!R || R.err)) fail(`cam: the window was not measured (${R ? R.err : 'not in the page'})`);
    for (const e of errs) fail(`cam: ${e}`);
  }
  // from the story's last card: the page again, straight out on the walk
  if (!phone && !process.env.NO_END) {
    await p.evaluate(() => { sessionStorage.setItem('bh-walk-auto', JSON.stringify({ t: 'night', w: 'clear' })); });
    expectReload(p, "the last card's Walk Shibuya"); await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    // (the loader's words are written once the page's boot has the map's list: waited for, not read at once)
    const roll = await p.waitForFunction(() => { const e = document.querySelector('#g-loader .roll-title span'); return e && e.textContent; }, null, { timeout: 120000, polling: 100 }).then(h => h.jsonValue()).catch(() => '');
    if (!/walk/i.test(roll)) fail(`come from the last card, the loader does not say it is a walk ("${roll}")`);
    await p.waitForFunction(() => document.getElementById('game-stage').classList.contains('walk-on'), null, { timeout: 900000, polling: 500 }).catch(() => fail('come from the last card, the walk never set out'));
    s = await state();
    if (s.phase !== 'dressed' || s.lights.story) fail(`come from the last card, the story began again (${s.phase})`);
    else if (s.wx.mode !== 'clear' || s.at !== s.clock.hm) fail(`come from the last card, not the night it was given (${s.clock.hm}, ${s.wx.mode})`);
    else ok(`from the last card: out on the walk at ${s.clock.hm}, ${s.wx.mode}, with no title to press ("${roll}")`);
    await p.waitForTimeout(1500);
    await shot('8-from-end');
  }
  if (!process.env.NO_TITLE) await titleBack();
  console.log(errors.length ? `FAIL ${errors.length}` : 'ok   the walk: two ways in, its hour and sky, out on the street with nothing of the story or the old game');
  await b.close();
  process.exit(errors.length ? 1 : 0);
})();
