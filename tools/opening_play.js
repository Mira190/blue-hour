// The first frame as the opening plays it (docs/STORY.md, "The opening rebuilt"): the order in the hand, then the office on
// the phone hands-free while the street runs, the player's own camera raised to her corner, the world stopped in the
// finder, her talk, the camera of 1964 taught and the first print, and time running again into the second frame's goal.
// Fails if the player cannot walk while the call is said, if the camera can come up before the office asks for the
// picture, if the world stops before the camera is raised or does not stop once her corner is held in the finder, if the
// view is not the lens's as it stops, or if the second frame's goal is waited for after the first print (it was ten
// seconds and a five-line call that held the player still). Stills of each beat.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/opening_play.js out_dir [WxH]          (390x844: a phone, by touch)
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/opening-play', size = '1440x900'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500;
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  const errors = [], fail = m => { errors.push(m); console.log('FAIL', m); };
  p.on('pageerror', e => fail(`pageerror: ${String(e).slice(0, 200)}`));
  fs.mkdirSync(out, { recursive: true });
  // the story's name each time its card comes up, seen by the page itself (a slow page's 2.5 s fall in between two reads):
  // what the case was doing, whether a line was up and whether the goal was shown
  await p.addInitScript(() => {
    const D = window.__drops = [];
    const look = () => { const c = document.getElementById('g-story-card'); if (!c) return setTimeout(look, 500);
      let on = false;
      new MutationObserver(() => { const now = c.classList.contains('on'); if (now && !on) { const g = window.__game, S = g && g.story && g.story.state, d = document.getElementById('gd'), gl = document.getElementById('g-story-goal');
        if (c.classList.contains('drop')) c.dataset.held = '1';
        const hits = S ? S.dropHits : null, heads = S ? S.dropHeads : null; // (held on the screen for its still, by style alone: the game's own timing goes on, released below)
        D.push({ st: S ? S.t : null, fi: S ? S.fi : -1, phase: S ? S.phase : '', drop: c.classList.contains('drop'), line: !!(d && !d.hidden), goal: !!(gl && gl.classList.contains('on')), free: !!(g && !g.dlg.holds && g.player.mode === 'foot'), text: c.textContent.trim(), hits, heads, b: getComputedStyle(c).paddingBottom }); } on = now; }).observe(c, { attributes: true, attributeFilter: ['class'] }); };
    document.addEventListener('DOMContentLoaded', look);
    document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#g-story-card[data-held] { opacity: 1 !important; transition: none !important; }'; document.head.appendChild(st); });
  });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'low');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&preface=0`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  await p.evaluate(() => document.getElementById('gt-play').click());
  await p.waitForFunction(() => !['idle', 'dressed'].includes(window.__game.story.state.phase), null, { timeout: 900000, polling: 500 });
  const snap = name => p.screenshot({ path: `${out}/${name}.png` }).catch(() => console.log(`(no still ${name})`));
  const S = () => p.evaluate(() => { const g = window.__game, s = g.story.state, d = document.getElementById('gd'), pl = g.player;
    return { phase: s.phase, beat: s.beat, fi: s.fi, t: +s.t.toFixed(1), wt: g.t ? g.t() : 0, dlg: !!(d && !d.hidden), free: !!(d && d.classList.contains('free')), cut: !!(d && d.classList.contains('cut')), text: (document.getElementById('gd-text') || {}).textContent || '',
      cam: !!s.cam, finder: !!g.story.finder, ready: !!s.jobReady, goal: document.getElementById('g-story-goal').classList.contains('on') ? (document.querySelector('#g-story-goal span') || {}).textContent || '' : '', btn: document.getElementById('g-story-cam').classList.contains('on'),
      at: [+pl.x.toFixed(2), +pl.y.toFixed(2)], dog: !!s.dog }; });
  const until = async (f, s, what) => { const t0 = Date.now(); for (;;) { const q = await S(); if (f(q)) return q; if (Date.now() - t0 > s * 1000) { fail(`waited ${s} s for ${what}: ${JSON.stringify(q).slice(0, 300)}`); return q; } await p.waitForTimeout(250); } };
  // (a wait on the game's clock, __game.t(), which the story's state.t follows within a phase: a software renderer's story runs at a third to a half of the wall's pace, and
  // a bound in the wall's seconds failed a page that was on time (issue 325's first play: the name due by 20 s of the story
  // was waited for 240 reads, 18.5 s of it). The wall is a hang guard only)
  const untilStory = async (f, s, what) => { const t0 = Date.now(), q0 = await S(), s0 = q0.wt; for (;;) { const q = await S(); if (f(q)) return q; if (q.wt - s0 > s || Date.now() - t0 > 900000) { fail(`waited ${(q.wt - s0).toFixed(1)} s of the game's clock (${((Date.now() - t0) / 1000).toFixed(0)} s of the wall) for ${what}: ${JSON.stringify(q).slice(0, 300)}`); return q; } await p.waitForTimeout(250); } };
  // (a phone: the button, where it is offered, tapped where it is drawn. Playwright's tap waits for the button to be still for
  // two frames, and on a page drawn at a frame a second it gave up inside its 1.5 s, unseen: issue 325's first play by touch)
  const press = async k => {
    if (!(phone && k === 'R')) return p.keyboard.press(`Key${k}`);
    const at = await p.evaluate(() => { const b = document.getElementById('g-story-cam'); if (!b || !b.offsetParent) return null; const r = b.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; });
    if (!at) return; // (none offered: before the office asks for the picture, which the press before it tests)
    await require('./press').pressAt(p, at[0], at[1], '#g-story-cam', { touch: true, timeout: 5000 }).catch(e => fail(`the camera's button not pressed on a phone: ${e.message}`));
  };
  const t0 = Date.now(), wall = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
  // the order in the hand, put away
  await until(q => q.beat === 'order', 120, 'the order');
  await p.waitForTimeout(2500); await snap('1-order');
  if (phone) await p.touchscreen.tap(w / 2, h * 0.83); else await p.keyboard.press('KeyE');
  // the office rings: the call is hands-free, and the street the player's
  let q = await until(q => q.dlg, 240, 'the office on the phone');
  console.log(`${wall()} the call: free ${q.free}, phase ${q.phase}/${q.beat}, goal "${q.goal}" · "${q.text.slice(0, 60)}"`);
  if (q.phase !== 'go' || q.beat !== 'job') fail(`the call is heard in ${q.phase}/${q.beat}, not before the Stop`);
  if (!q.free) fail('the call holds the player: it is not hands-free');
  await p.waitForTimeout(1500); await snap('2-call');
  // walk while it is said (a desktop: W for a second and a half; a phone has the stick, which is the same walk)
  if (!phone) {
    // (held until a step is made or eight seconds of the wall: on a software renderer a second of the wall is a tenth of the game's)
    const a = q.at; let b2 = q, moved = 0; await p.keyboard.down('KeyW');
    for (let i = 0; i < 32 && moved < 0.5; i++) { await p.waitForTimeout(250); b2 = await S(); moved = Math.hypot(b2.at[0] - a[0], b2.at[1] - a[1]); }
    await p.keyboard.up('KeyW'); await p.waitForTimeout(300);
    console.log(`${wall()} walked ${moved.toFixed(2)} m while the call was said (still on: ${b2.dlg})`);
    if (moved < 0.5) fail(`the player could not walk while the call was said (${moved.toFixed(2)} m)`);
    await p.evaluate(a => { const g = window.__game, pl = g.player; pl.x = a[0]; pl.y = a[1]; }, a); // (back where the street was given)
  }
  // the camera does not come up before the office asks for the picture
  await press('R'); await p.waitForTimeout(600); q = await S();
  if (q.cam || q.btn) fail(`the camera ${q.cam ? 'came up' : 'was offered'} before the office asked for the picture`);
  // the lines pass by themselves (on a software renderer the game's clock runs a tenth of the wall's: E passes them, as
  // a player in a hurry does); then the push, and the camera may come up
  for (let i = 0; i < 40; i++) { q = await S(); if (q.ready) break; if (q.dlg) await p.keyboard.press(phone ? 'Enter' : 'KeyE'); await p.waitForTimeout(1200); }
  q = await until(q => q.ready, 120, 'the office asking for the picture');
  console.log(`${wall()} ready: goal "${q.goal}", button ${q.btn}, line "${q.text.slice(0, 60)}"`);
  await p.waitForTimeout(900); q = await S(); if (!q.btn) fail('the office asked for the picture, and there is no button to raise the camera');
  await snap('3-raise');
  // turned away from her corner, raised: it does not stop until the corner is in the frame lines
  await p.evaluate(() => { const g = window.__game, pl = g.player, J = g.story.state.fr.job; const yaw = Math.atan2(J.at[0] - pl.x, J.at[1] - pl.y) + Math.PI; pl.h = yaw; g.cam.yaw = yaw; g.cam.pitch = 0.3; });
  await p.waitForTimeout(400); await press('R'); await p.waitForTimeout(2500); q = await S();
  console.log(`${wall()} raised facing away: phase ${q.phase}, finder ${q.finder}, goal "${q.goal}"`);
  if (q.phase !== 'go') fail('the world stopped with her corner behind the camera');
  if (!q.finder) fail('raised, the view is not the lens\'s');
  await snap('4-raised-away');
  // turned onto it, held: the world stops in the finder
  await p.evaluate(() => { const g = window.__game, pl = g.player, J = g.story.state.fr.job, z = g.story.state.fr.job.at; const yaw = Math.atan2(z[0] - pl.x, z[1] - pl.y); g.cam.yaw = yaw; });
  q = await until(q => q.phase === 'stop', 120, 'the world to stop with her corner in the frame lines');
  console.log(`${wall()} the Stop: finder ${q.finder}, call ${q.cut ? 'cut off' : q.dlg ? 'still on' : 'over'} "${q.text.slice(-30)}"`);
  if (!q.finder) fail('the world stopped, and the view is not the lens\'s as it does');
  await p.waitForTimeout(500); await snap('5-stop-in-the-finder');
  q = await until(q => !q.finder, 60, 'the camera to come down for the Stop');
  await p.waitForTimeout(1200); await snap('6-stop-turn');
  // the dog's film, then her
  q = await until(q => q.beat === 'seek' || q.beat === 'talk', 600, 'the afterimage to walk to');
  console.log(`${wall()} ${q.beat}: the dog ${q.dog}, goal "${q.goal}"`);
  await p.evaluate(() => { const g = window.__game, a = g.story.state.fr.afterimage.at, pl = g.player; const dx = pl.x - a[0], dy = pl.y - a[1], l = Math.hypot(dx, dy) || 1; pl.x = a[0] + dx / l * 2.2; pl.y = a[1] + dy / l * 2.2; pl.h = Math.atan2(-dx, -dy); g.cam.yaw = pl.h; });
  q = await until(q => q.dlg && q.beat === 'talk', 120, 'her talk');
  for (let i = 0; i < 60; i++) { q = await S(); if (q.beat === 'shoot') break; if (q.dlg) await p.keyboard.press('KeyE'); await p.waitForTimeout(500); }
  // the camera of 1964, taught: from the light, raised onto the board, the picture
  const T = await p.evaluate(() => { const T = window.__game.story.state.fr.task; return { stand: T.stand, at: T.relic.at }; });
  await p.evaluate(T => { const g = window.__game, pl = g.player; pl.x = T.stand[0]; pl.y = T.stand[1]; const yaw = Math.atan2(T.at[0] - pl.x, T.at[1] - pl.y); pl.h = yaw; g.cam.yaw = yaw; g.cam.pitch = 0.3; }, T);
  await p.waitForTimeout(1500); await press('R'); await p.waitForTimeout(3000);
  for (let i = 0; i < 30; i++) { q = await S(); if (q.beat === 'shown') break; await p.keyboard.press('KeyF'); if (phone) await p.tap('#g-story-shutter').catch(() => {}); await p.waitForTimeout(800); }
  if (q.beat !== 'shown') fail(`the first picture was not taken: ${q.beat}`);
  // the print, her two lines, and time runs: the second frame's goal at once
  // (until time runs again, bounded by the story's own clock, which runs in the Stop: 80 turns of half a second of the wall
  // were too few on a software-drawn desktop for her two lines, and the wait for the name below began in the Stop, where the
  // world's clock is held and nothing passed her lines: the name never fell, launch on train-5)
  { const st0 = (await S()).t, w0 = Date.now();
    for (let i = 0; i < 2400; i++) { q = await S(); if (q.phase === 'after' || q.fi === 1 || q.t - st0 > 120 || Date.now() - w0 > 900000) break; if (q.dlg && !q.free) await p.keyboard.press('KeyE'); await p.waitForTimeout(500); }
    if (q.phase !== 'after' && q.fi !== 1) fail(`time did not run again after the first print: ${q.phase}/${q.beat}, ${(q.t - st0).toFixed(0)} s of the story's clock`); }
  const tRun = Date.now(), s0 = await p.evaluate(() => performance.now());
  // the title drop (docs/STORY.md "The title, once"): the office back on the line, then the story's name once, low over the
  // live street, the player walking on, and the second frame's goal only once it has gone
  const card = () => p.evaluate(() => { const c = document.getElementById('g-story-card'); return c ? { on: c.classList.contains('on'), drop: c.classList.contains('drop') } : null; });
  { let said = false;
    // (until the name has fallen: the game's own deadline for it, the call's measured length and a quarter more, and 5 s
    // over (a fixed 45 s of the game's clock fell short once hud.js measured the call, 53.8 s on train-5); wall-clock: a hang
    // guard. And when the office's line ends on the story's clock, for the name falls when it has passed)
    const sd0 = (await S()).wt, wd0 = Date.now(), by = await p.evaluate(() => { const S = window.__game.story.state; return S.dropBy != null ? Math.max(45, S.dropBy - S.t + 5) : 45; });
    let callOn = false, callEnd = null;
    for (let i = 0; ; i++) { q = await S(); if (q.wt - sd0 > by || Date.now() - wd0 > 900000) break; if (q.dlg && /dropped off the line/.test(q.text)) said = true; if (q.dlg && q.free) callOn = true; else if (callOn && callEnd == null) callEnd = q.t; const c = await card(); if ((await p.evaluate(() => window.__drops.length))) { await p.waitForTimeout(600); await snap('6b-title-drop'); await p.evaluate(() => { const e = document.getElementById('g-story-card'); if (e) delete e.dataset.held; }); break; } await p.waitForTimeout(250); }
    const D = await p.evaluate(() => window.__drops);
    // (the name falls when the office's line has passed, not at the deadline kept in case it never says so: a call whose end
    // did not reach the story, replaced by another line, left the street with nothing on it for 24 s, hud.js show)
    if (D.length === 1 && callEnd != null && D[0].st != null && D[0].st - callEnd > 3) fail(`the story's name fell ${(D[0].st - callEnd).toFixed(1)} s after the office's line had passed: its end did not reach the story`);
    if (D.length !== 1 || !D[0].drop || D[0].fi !== 0 || D[0].phase !== 'after') { fail(`after the first print the story's name did not fall once as the frame resolved (${JSON.stringify(D)})`); await b.close(); console.log(`${errors.length} failure(s)`); process.exit(1); } // (what follows waits on the name: not played on without it)
    else {
      if (D[0].line) fail('the story\'s name fell over a line still said');
      if (D[0].goal) fail('the story\'s name fell with the second frame\'s goal already up');
      if (!D[0].free) fail('the story\'s name fell with the player held');
      if (D[0].hits) fail(`the story's name fell over ${D[0].hits} of the ${D[0].heads} heads in view (story.js dropClear)`); // (words never over a face)
      else console.log(`(clear of the ${D[0].heads} heads in view, ${D[0].b} up)`);
      console.log(`${wall()} the story's name fell: "${D[0].text}" (the office back on the line first: ${said}; no line or goal up; the player free under it)`);
    }
  }
  q = await untilStory(q => q.fi === 1 && !!q.goal, 60, 'the second frame\'s goal');
  { const c = await card(); if (c && c.on) fail('the second frame\'s goal came up with the story\'s name still over the street'); }
  const game = await p.evaluate(() => window.__game.story.state.t);
  const waited = (Date.now() - tRun) / 1000;
  console.log(`${wall()} time ran, and the second frame's goal came ${waited.toFixed(1)} s of the wall later: "${q.goal}" (call: ${q.dlg ? `"${q.text.slice(0, 60)}"` : 'none'})`);
  await snap('7-frame-two');
  if (q.dlg && !q.free) fail('after the first print a call holds the player before the second frame');
  await b.close();
  if (errors.length) { console.log(`${errors.length} failure(s)`); process.exit(1); }
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
