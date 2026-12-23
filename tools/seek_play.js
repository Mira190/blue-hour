// The first Stop's search as a first-time player meets it (docs/PLAYERS.md "Frame 1 up close": the only player who reached
// it spent 104 s lost in the seek, the quality stepping down three times, and left for the title). Played as
// tools/opening_play.js plays the opening up to the seek; then a still of what is seen as it begins, and a player who
// walks away from her: each few seconds of the game, the goal's words, whether the mark on her is on the screen (or its
// arrow at the screen's edge), what has been said, where the dog is, and whether she is lit. Fails when, lost for
// LOST_S (90) seconds of the game, nothing more has been given than at the seek's start (the words, the mark, a light
// where she stands, the dog come back): a search that does not grow is a dead end. With SEEK_GROW=0 (the page's
// ?seekgrow=0) the growing hints are off, as before, and it fails: the counterexample.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/seek_play.js out_dir [WxH]          (390x844: a phone)  TIER=low
const { chromium } = require('playwright');
const fs = require('fs');
const [,, out = '/tmp/seek-play', size = '1440x900'] = process.argv;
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
        D.push({ fi: S ? S.fi : -1, phase: S ? S.phase : '', drop: c.classList.contains('drop'), line: !!(d && !d.hidden), goal: !!(gl && gl.classList.contains('on')), free: !!(g && !g.dlg.holds && g.player.mode === 'foot'), text: c.textContent.trim(), hits, heads, b: getComputedStyle(c).paddingBottom }); } on = now; }).observe(c, { attributes: true, attributeFilter: ['class'] }); };
    document.addEventListener('DOMContentLoaded', look);
    document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = '#g-story-card[data-held] { opacity: 1 !important; transition: none !important; }'; document.head.appendChild(st); });
  });
  await p.addInitScript(t => { try { localStorage.setItem('bh-quality', t); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'low');
  await p.goto(`http://localhost:${process.env.PORT || 8800}/?overture=0&preface=0${process.env.SEEK_GROW === '0' ? '&seekgrow=0' : ''}${process.env.STOP_CLOCK === '0' ? '&stopclock=0' : ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  await p.evaluate(() => document.getElementById('gt-play').click());
  await p.waitForFunction(() => !['idle', 'dressed'].includes(window.__game.story.state.phase), null, { timeout: 900000, polling: 500 });
  const snap = name => p.screenshot({ path: `${out}/${name}.png` }).catch(() => console.log(`(no still ${name})`));
  const S = () => p.evaluate(() => { const g = window.__game, s = g.story.state, d = document.getElementById('gd'), pl = g.player;
    return { phase: s.phase, beat: s.beat, fi: s.fi, t: +s.t.toFixed(1), dlg: !!(d && !d.hidden), free: !!(d && d.classList.contains('free')), cut: !!(d && d.classList.contains('cut')), text: (document.getElementById('gd-text') || {}).textContent || '',
      cam: !!s.cam, finder: !!g.story.finder, ready: !!s.jobReady, goal: document.getElementById('g-story-goal').classList.contains('on') ? (document.querySelector('#g-story-goal span') || {}).textContent || '' : '', btn: document.getElementById('g-story-cam').classList.contains('on'),
      at: [+pl.x.toFixed(2), +pl.y.toFixed(2)], dog: !!s.dog }; });
  const until = async (f, s, what) => { const t0 = Date.now(); for (;;) { const q = await S(); if (f(q)) return q; if (Date.now() - t0 > s * 1000) { fail(`waited ${s} s for ${what}: ${JSON.stringify(q).slice(0, 300)}`); return q; } await p.waitForTimeout(250); } };
  const press = async k => { if (phone && k === 'R') await require('./press').press(p, '#g-story-cam', { touch: true, timeout: 1500 }).catch(e => console.log(`(R: ${e.message})`)); else await p.keyboard.press(`Key${k}`); }; // (a phone: the button, where it is offered)
  const t0 = Date.now(), wall = () => `${((Date.now() - t0) / 1000).toFixed(0)} s`;
  // the order in the hand, put away
  await until(q => q.beat === 'order', 120, 'the order');
  await p.waitForTimeout(2500); await snap('1-order');
  if (phone) await require('./press').press(p, '#gp-main', { touch: true }); else await p.keyboard.press('KeyE'); // (the prompt's action, once on top: tools/press.js)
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
  for (let i = 0; phone && !q.finder && i < 10; i++) { await press('R'); await p.waitForTimeout(1500); q = await S(); } // (a phone's button, tapped till the camera is up: it comes as the office asks)
  console.log(`${wall()} raised facing away: phase ${q.phase}, finder ${q.finder}, goal "${q.goal}"`);
  if (q.phase !== 'go') fail('the world stopped with her corner behind the camera');
  if (!q.finder) fail('raised, the view is not the lens\'s');
  await snap('4-raised-away');
  // turned onto it, held: the world stops in the finder
  await p.evaluate(() => { const g = window.__game, pl = g.player, J = g.story.state.fr.job, z = g.story.state.fr.job.at; const yaw = Math.atan2(z[0] - pl.x, z[1] - pl.y); g.cam.yaw = yaw; });
  await p.waitForFunction(() => { const g = window.__game, st = g.story.state; if (st.phase === 'go' && st.jobT > 0) g.story.shoot(); return st.phase === 'stop'; }, null, { timeout: 120000, polling: 200 }).catch(() => {}); // (framed: the picture taken, and the world stops on the release)
  q = await until(q => q.phase === 'stop', 120, 'the world to stop with her corner in the frame lines');
  console.log(`${wall()} the Stop: finder ${q.finder}, call ${q.cut ? 'cut off' : q.dlg ? 'still on' : 'over'} "${q.text.slice(-30)}"`);
  if (!q.finder) fail('the world stopped, and the view is not the lens\'s as it does');
  await p.waitForTimeout(500); await snap('5-stop-in-the-finder');
  q = await until(q => !q.finder, 60, 'the camera to come down for the Stop');
  await p.waitForTimeout(1200); await snap('6-stop-turn');
  // the dog's film, then her
  q = await until(q => q.beat === 'seek' || q.beat === 'talk', 600, 'the afterimage to walk to');
  console.log(`${wall()} ${q.beat}: the dog ${q.dog}, goal "${q.goal}"`);
  await p.waitForTimeout(800); await snap('7-seek-begins');
  const look = () => p.evaluate(() => {
    const g = window.__game, s = g.story.state, a = s.fr.afterimage, pl = g.player, m = document.getElementById('g-story-mark') || document.querySelector('.story-mark');
    const toast = [...document.querySelectorAll('#g-toasts > *')].map(e => e.textContent.trim()).filter(Boolean).slice(-2);
    const d = s.dog && s.dog.ready ? Math.hypot(s.dog.x - pl.x, s.dog.y - pl.y) : null;
    return { beat: s.beat, t: +s.t.toFixed(1), goal: document.getElementById('g-story-goal').classList.contains('on') ? (document.getElementById('g-story-goal').textContent || '').trim() : '',
      mark: m ? { on: m.classList.contains('on'), off: m.classList.contains('off') } : null, toast, dogFromYou: d == null ? null : +d.toFixed(1),
      herFromYou: +Math.hypot(a.at[0] - pl.x, a.at[1] - pl.y).toFixed(1), turned: !!s.seekTurned, how: (document.querySelector('#g-story-goal em') || {}).textContent || '', clash: (() => { const mk = document.getElementById('g-story-mark'), fr = document.getElementById('g-story-frames'); if (!mk || !fr || !mk.classList.contains('on')) return false; const b = mk.querySelector('b'), r1 = (b || mk).getBoundingClientRect(), r2 = fr.getBoundingClientRect(); const hit = r1.width > 0 && r2.width > 0 && r1.left < r2.right && r1.right > r2.left && r1.top < r2.bottom && r1.bottom > r2.top; return hit ? { mark: [r1.left, r1.top, r1.right, r1.bottom].map(Math.round), frames: [r2.left, r2.top, r2.right, r2.bottom].map(Math.round), text: (b || mk).textContent, kind: mk.dataset.kind, tf: mk.style.transform } : false; })(), lit: !!s.lightK, grow: s.lost ? 1 : 0, kind: s.kind, idle: +(s.idle || 0).toFixed(1), scale: g.pxScale ? +g.pxScale().toFixed(2) : null };
  });
  // (the Stop's time felt before it is counted: no digits with minutes left; with thirty seconds left, the digits and its
  // light thinning. STOP_CLOCK=0 (the page's ?stopclock=0, the digits all through) fails it: the counterexample)
  const C = await p.evaluate(async () => { const g = window.__game, st = g.story.state, stage = document.getElementById('game-stage'), small = () => document.querySelector('#g-story-goal small').textContent;
    const t0 = st.t, early = { label: small(), end: +(getComputedStyle(stage).getPropertyValue('--stop-end') || 0) };
    const set = (st.fr.stop_s || 420) - 30; st.t = set; const t1 = performance.now(); await new Promise(r => { const f = () => (st.t > set + 0.1 || performance.now() - t1 > 60000 ? r() : requestAnimationFrame(f)); f(); }); // (read once the story's tick has run from there: tools/story_play.js)
    const late = { label: small(), end: +(getComputedStyle(stage).getPropertyValue('--stop-end') || 0) };
    st.t = t0; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return { early, late }; });
  console.log(`the Stop's clock: ${JSON.stringify(C)}`);
  if (/\d:\d\d/.test(C.early.label) || C.early.end > 0 || !/\d:\d\d/.test(C.late.label) || !(C.late.end > 0.5)) fail(`the Stop's clock: ${JSON.stringify(C)}`);
  const first = await look();
  console.log(`${wall()} the seek begins: ${JSON.stringify(first)}`);
  // lost: walked away from her for a few seconds at a time, turned about, and stood (as a player looking about does)
  const LOST_S = +(process.env.LOST_S || 90);
  let last = first, gameT0 = first.t, clashes = 0;
  for (let i = 0; i < 1500; i++) {
    const q = await look(); last = q; if (q.clash) { if (!clashes) console.log(`  the first clash at ${q.t} s: ${JSON.stringify(q.clash)}`); clashes++; }
    if (q.beat !== 'seek') { console.log(`${wall()} the seek ended as ${q.beat} at ${q.t} s`); last = q; break; }
    if (q.t - gameT0 >= LOST_S) { last = q; break; }
    await p.evaluate(i => { const g = window.__game, s = g.story.state, a = s.fr.afterimage.at, pl = g.player;
      const away = Math.atan2(pl.x - a[0], pl.y - a[1]) + (i % 3 - 1) * 0.6; // (away from her, wandering a little)
      if (Math.hypot(pl.x - a[0], pl.y - a[1]) < 40) { const nx = pl.x + Math.sin(away) * 0.5, ny = pl.y + Math.cos(away) * 0.5, f = g.nav.walk(nx, ny, pl.z); if (f.ok) { pl.x = nx; pl.y = ny; pl.z = f.z; } }
      pl.h = away + Math.PI * (i % 4 === 0 ? 1 : 0); g.cam.yaw = pl.h; }, i);
    if (i % 20 === 0) console.log(`  ${q.t} s: goal "${q.goal}", her ${q.herFromYou} m off, the mark ${q.mark ? (q.mark.off ? 'at the edge' : q.mark.on ? 'on her' : 'not shown') : '?'}, the dog ${q.dogFromYou} m from you, lit ${q.lit}, lost ${q.grow} (idle ${q.idle} s), said ${JSON.stringify(q.toast)}`);
    await p.waitForTimeout(1000); // (the story's clock runs with the frames drawn: a software renderer's are slow, so the wall's seconds are many)
  }
  await p.waitForTimeout(1500); await snap('8-seek-lost');
  console.log(`${wall()} after ${(last.t - gameT0).toFixed(0)} s lost: ${JSON.stringify(last)}`);
  if (last.beat === 'seek') {
    // (given more as it went: a light where she stands, the view brought round to it once, and words that say the light,
    // not "follow the dog" while the dog sits beside you; and the mark's metres never written over the frames taken)
    const more = last.lit && last.turned && /light|光/.test(last.how);
    if (!more) fail(`lost in the seek for ${(last.t - gameT0).toFixed(0)} s of the game: light ${last.lit}, the view turned to her ${last.turned}, the words "${last.how}"`);
    if (clashes) fail(`the mark's words over the frames taken in ${clashes} of the looks`);
    else console.log(`ok   lost ${(last.t - gameT0).toFixed(0)} s, given more: ${[last.grow > 0 && `hint ${last.grow}`, last.lit && 'a light where she stands', last.goal !== first.goal && `the goal now "${last.goal}"`, last.dogFromYou < 6 && 'the dog back beside you'].filter(Boolean).join(', ')}`);
  }
  await b.close();
  console.log(errors.length ? `FAIL ${errors.length}` : 'ok   the seek: all passed');
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
