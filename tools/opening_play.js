// The first frame as the opening plays it (docs/STORY.md, "The opening rebuilt"): the order in the hand, then the office on
// the phone hands-free while the street runs, the player's own camera raised to the kerb and the picture taken, the world
// stopped in the finder on the release, her talk, the camera of 1964 and the first print, what the player will say was there,
// and time running again: the story's name, the second frame's goal, and the office back over the walk with the picture.
// Fails if the player cannot walk while the call is said, if the camera can come up before the office asks for the
// picture, if the world stops before the picture is taken or does not stop on it, if the view is not the lens's as it stops,
// if the name or the second frame's goal is waited for after the first print, or if the office does not answer what the
// player said with the picture held up. Stills of each beat.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/opening_play.js out_dir [WxH]          (390x844: a phone, by touch)
const { chromium } = require('playwright');
const fs = require('fs');
const { skip, whole } = require('./draw_skip'); // (DRAW=n: one frame in n drawn, and every still of a frame drawn whole; every frame where it is not given)
const [,, out = '/tmp/opening-play', size = '1440x900'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), phone = Math.min(w, h) < 500;
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  await skip(p, +(process.env.DRAW || 0));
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
  const still = f => (+process.env.DRAW > 1 ? whole(p, f) : f()), snap = name => still(() => p.screenshot({ path: `${out}/${name}.png` })).catch(() => console.log(`(no still ${name})`));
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
  // turned onto it: the world runs on until the picture is taken, and stops in the finder on the release
  await p.evaluate(() => { const g = window.__game, pl = g.player, J = g.story.state.fr.job, z = g.story.state.fr.job.at; const yaw = Math.atan2(z[0] - pl.x, z[1] - pl.y); g.cam.yaw = yaw; });
  await p.waitForFunction(() => { const st = window.__game.story.state; return st.phase !== 'go' || st.jobT > 1; }, null, { timeout: 120000, polling: 100 }).catch(() => {});
  q = await S(); if (q.phase !== 'go') fail('the world stopped with the kerb framed and no picture taken');
  await snap('4b-framed');
  // (a phone on its side says what to frame in one word of the goal: the job's, not the next picture's, which it gave away)
  { const n = await p.evaluate(() => ({ says: document.querySelector('#g-story-goal small').dataset.subject || '', job: window.__game.story.state.fr.job.name || '' })); if (!n.job || n.says !== n.job) fail(`the kerb framed, and the finder's subject reads "${n.says}"`); }
  const all = on => p.evaluate(on => { if (window.__draw) window.__draw.all = on; }, on); // (DRAW=n: the frames a picture is read from are drawn, or it is black)
  await all(true);
  if (phone) { const at = await p.evaluate(() => { const r = document.getElementById('g-story-shutter').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }); if (!(at[2] > 43)) fail('no shutter for a thumb with the kerb framed'); await require('./press').pressAt(p, at[0], at[1], '#g-story-shutter', { touch: true, timeout: 5000 }).catch(e => fail(`the shutter not pressed on a phone: ${e.message}`)); }
  else await p.keyboard.press('KeyF');
  q = await until(q => q.phase === 'stop', 120, 'the world to stop on the release');
  console.log(`${wall()} the Stop: finder ${q.finder}, call ${q.cut ? 'cut off' : q.dlg ? 'still on' : 'over'} "${q.text.slice(-30)}"`);
  if (!q.finder) fail('the world stopped, and the view is not the lens\'s as it does');
  await p.waitForTimeout(500); await snap('5-stop-in-the-finder');
  await p.waitForFunction(() => { const q = window.__game.story.state.jobShot; return !!(q && q.src); }, null, { timeout: 60000, polling: 200 }).catch(() => {});
  await all(false);
  q = await until(q => !q.finder, 60, 'the camera to come down for the Stop');
  await p.waitForTimeout(1200); await snap('6-stop-turn');
  // the dog's film, then her
  q = await until(q => q.beat === 'seek' || q.beat === 'talk', 600, 'the afterimage to walk to');
  console.log(`${wall()} ${q.beat}: the dog ${q.dog}, goal "${q.goal}"`);
  await p.evaluate(() => { const g = window.__game, a = g.story.state.fr.afterimage.at, pl = g.player; const dx = pl.x - a[0], dy = pl.y - a[1], l = Math.hypot(dx, dy) || 1; pl.x = a[0] + dx / l * 2.2; pl.y = a[1] + dy / l * 2.2; pl.h = Math.atan2(-dx, -dy); g.cam.yaw = pl.h; });
  q = await until(q => q.dlg && q.beat === 'talk', 120, 'her talk');
  for (let i = 0; i < 60; i++) { q = await S(); if (q.beat === 'shoot') break; if (q.dlg) await p.keyboard.press('KeyE'); await p.waitForTimeout(500); }
  // (the office's picture: kept, and the old woman at the kerb in it, whom the last card looks at again)
  { const pic = await p.evaluate(() => { const q = window.__game.story.state.jobShot; return q ? { src: q.src || '', her: q.her } : null; });
    if (!pic || !pic.src || !pic.her) fail(`the office's picture was ${pic && pic.src ? 'taken without the old woman in it' : 'not taken'}`);
    if (pic && pic.src) fs.writeFileSync(`${out}/5b-office-picture.jpg`, Buffer.from(pic.src.split(',')[1], 'base64'));
    console.log(`${wall()} the office's picture: ${JSON.stringify(pic && { her: pic.her, kB: Math.round(pic.src.length / 1365) })}`); }
  // (the player's own answer, whom they will say was on the kerb: kept, and the office answers to it)
  const told = await p.evaluate(() => { const f = window.__game.story.state.flags; return f.told_woman ? 'told' : f.kept_woman ? 'kept' : ''; });
  if (told) fail('the question of what to tell the office came before the first print');
  console.log(`${wall()} her talk said: ${q.beat}`);
  // the camera of 1964, taught: from the light, raised onto the board, the picture
  const T = await p.evaluate(() => { const T = window.__game.story.state.fr.task; return { stand: T.stand, at: T.relic.at }; });
  await p.evaluate(T => { const g = window.__game, pl = g.player; pl.x = T.stand[0]; pl.y = T.stand[1]; const yaw = Math.atan2(T.at[0] - pl.x, T.at[1] - pl.y); pl.h = yaw; g.cam.yaw = yaw; g.cam.pitch = 0.3; }, T);
  await p.waitForTimeout(1500); await press('R'); await p.waitForTimeout(3000);
  for (let i = 0; i < 30; i++) { q = await S(); if (q.beat === 'shown') break; await p.keyboard.press('KeyF'); if (phone) await p.tap('#g-story-shutter', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(800); }
  if (q.beat !== 'shown') fail(`the first picture was not taken: ${q.beat}`);
  console.log(`${wall()} the first print of 1964`);
  // the print, her two lines, and time runs: the second frame's goal at once
  // (until time runs again, bounded by the story's own clock, which runs in the Stop: 80 turns of half a second of the wall
  // were too few on a software-drawn desktop for her two lines, and the wait for the name below began in the Stop, where the
  // world's clock is held and nothing passed her lines: the name never fell, launch on train-5)
  { const st0 = (await S()).t, w0 = Date.now();
    for (let i = 0; i < 2400; i++) { q = await S(); if (q.phase === 'after' || q.fi === 1 || q.t - st0 > 120 || Date.now() - w0 > 900000) break;
      // (what to tell the office: asked once, the first answer chosen, as a thumb or the mouse chooses it)
      if (await p.evaluate(() => [...document.querySelectorAll('#gd-choices button')].some(e => e.offsetParent && e.getBoundingClientRect().height > 40))) { await snap('6a-tell-the-office'); await require('./press').press(p, '#gd-choices button', { touch: phone, timeout: 5000 }).catch(e => fail(`the answer not pressed: ${e.message}`)); }
      else if (q.dlg && !q.free) await p.keyboard.press('KeyE'); await p.waitForTimeout(500); }
    if (q.phase !== 'after' && q.fi !== 1) fail(`time did not run again after the first print: ${q.phase}/${q.beat}, ${(q.t - st0).toFixed(0)} s of the story's clock`); }
  const tRun = Date.now(), s0 = await p.evaluate(() => performance.now());
  // the title drop (docs/STORY.md "The title, once"): the story's name once, low over the live street, the player walking on,
  // within NAME_S of the game's seconds of time running; the second frame's goal once it has gone; and only then, over the walk, the
  // office back on the line with the job's picture. (The name waited for the call, and the goal for the name: 44 s with nothing to do)
  const NAME_S = 4, GOAL_S = 16;
  const card = () => p.evaluate(() => { const c = document.getElementById('g-story-card'); return c ? { on: c.classList.contains('on'), drop: c.classList.contains('drop') } : null; });
  { const sd0 = (await S()).wt, wd0 = Date.now();
    for (;;) { q = await S(); if (q.wt - sd0 > NAME_S + 20 || Date.now() - wd0 > 900000) break; if ((await p.evaluate(() => window.__drops.length))) { await p.waitForTimeout(600); await snap('6b-title-drop'); await p.evaluate(() => { const e = document.getElementById('g-story-card'); if (e) delete e.dataset.held; }); break; } await p.waitForTimeout(250); }
    const D = await p.evaluate(() => window.__drops);
    if (D.length === 1 && D[0].st > NAME_S) fail(`the story's name fell ${D[0].st.toFixed(1)} s after time ran again (${NAME_S} at most)`);
    if (D.length !== 1 || !D[0].drop || D[0].fi !== 0 || D[0].phase !== 'after') { fail(`after the first print the story's name did not fall once as the frame resolved (${JSON.stringify(D)})`); await b.close(); console.log(`${errors.length} failure(s)`); process.exit(1); } // (what follows waits on the name: not played on without it)
    else {
      if (D[0].line) fail('the story\'s name fell over a line still said');
      if (D[0].goal) fail('the story\'s name fell with the second frame\'s goal already up');
      if (!D[0].free) fail('the story\'s name fell with the player held');
      if (D[0].hits) fail(`the story's name fell over ${D[0].hits} of the ${D[0].heads} heads in view (story.js dropClear)`); // (words never over a face)
      else console.log(`(clear of the ${D[0].heads} heads in view, ${D[0].b} up)`);
      console.log(`${wall()} the story's name fell: "${D[0].text}" (no line or goal up; the player free under it)`);
    }
  }
  q = await untilStory(q => q.fi === 1 && !!q.goal, GOAL_S, 'the second frame\'s goal');
  { const c = await card(); if (c && c.on) fail('the second frame\'s goal came up with the story\'s name still over the street'); }
  const game = await p.evaluate(() => window.__game.story.state.t);
  const waited = (Date.now() - tRun) / 1000;
  console.log(`${wall()} time ran, and the second frame's goal came ${waited.toFixed(1)} s of the wall later: "${q.goal}" (call: ${q.dlg ? `"${q.text.slice(0, 60)}"` : 'none'})`);
  await snap('7-frame-two');
  if (q.dlg && !q.free) fail('after the first print a call holds the player before the second frame');
  // the office, over the walk: the picture has come in, with what they make of it and of what the player said (city.json got)
  const say = await p.evaluate(() => { const f = window.__game.story.state.flags; return { told: !!f.told_woman, kept: !!f.kept_woman, lady: !!f.lady }; });
  if (say.told === say.kept) fail(`what the player will tell the office was not asked, or not kept: ${JSON.stringify(say)}`);
  { const want = say.told ? /A woman on the kerb, you say/ : /An empty kerb, you say/; let held = false, seen = false;
    q = await untilStory(q => { if (q.dlg && !q.free) held = true; if (q.dlg && want.test(q.text)) seen = true; return seen; }, 60, 'the office to answer what the player said');
    if (held) fail('the office\'s call back held the player');
    const pr = await p.evaluate(() => { const e = document.getElementById('g-story-print'), r = e.firstElementChild && e.firstElementChild.getBoundingClientRect(); return { on: e.classList.contains('on') && e.classList.contains('job'), w: r ? Math.round(r.width) : 0 }; });
    if (!pr.on) fail('the office speaks of the picture, and it is not held up'); await p.waitForTimeout(1500); await snap('8-office-picture');
    console.log(`${wall()} the office has the picture: ${JSON.stringify(say)} ${JSON.stringify(pr)}`); }
  await b.close();
  if (errors.length) { console.log(`${errors.length} failure(s)`); process.exit(1); }
  console.log('ok');
})().catch(e => { console.error(e); process.exit(1); });
