// The seconds to a player's first photograph, and to the first print of 1964, told on the game's own clock (docs/UX.md F7).
// The page is opened in a fresh browser, the title got through by presses, and then a prompt player plays on: reads each
// line at a reader's pace (READ letters a second, 17: about 200 words a minute), raises the camera a second and a half
// after it is offered, takes the picture when it is framed, runs to whoever moves (3.5 m a second), and so to the second
// frame's goal. The same player on two builds says what a change to the opening did; a real one is slower.
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   xvfb-run -a node tools/first_photo.js [phone|desktop] [out_dir]     (out_dir: a still at each beat)
// MAX_PHOTO=s: fails when the first photograph comes later than that after the last press on the title (60: F7).
// (draws are skipped but one frame in DRAW, 20: the game's clock, not the wall's, is what is measured)
const { chromium } = require('playwright');
const fs = require('fs');
const { skip, whole } = require('./draw_skip');
const [kind = 'phone', out = ''] = process.argv.slice(2);
const phone = kind === 'phone', READ = +(process.env.READ || 17), MAX = +(process.env.MAX_PHOTO || 0);
if (out) fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox', '--disable-gpu-watchdog'] });
  const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: 1, hasTouch: phone, isMobile: phone });
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, process.env.TIER || 'low');
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  await ctx.addInitScript(() => { window.__gT = 0; let last = 0; const raf = window.requestAnimationFrame.bind(window), f = ts => { if (last) window.__gT += Math.min(0.05, Math.max(0, (ts - last) / 1000)); last = ts; raf(f); }; raf(f); });
  await skip(p, +(process.env.DRAW || 20));
  await p.goto(`http://localhost:${process.env.PORT || 8800}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const press = sel => require('./press').press(p, sel, { touch: phone, timeout: 8000 }).catch(() => null);
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden; }, null, { timeout: 300000, polling: 200 });
  let presses = 0, g0 = 0;
  for (let k = 0; k < 14; k++) {
    const at = await p.evaluate(() => { const t = document.getElementById('g-title'), g = window.__game, s = g && g.story && g.story.state; return !t || t.hidden || (s && !['idle', 'dressed'].includes(s.phase)) ? 'in' : t.dataset.screen || 'menu'; });
    if (at === 'in') break;
    g0 = await p.evaluate(() => window.__gT);
    if (at === 'press') { if (await press('#gt-press-go')) presses++; }
    else if (at === 'who') { if (await press('#gt-who [data-c="W"]')) presses++; await p.waitForTimeout(300); g0 = await p.evaluate(() => window.__gT); if (await press('#gt-who-go')) presses++; }
    else { const story = await p.evaluate(() => { const e = document.getElementById('gt-story-go'), r = e && e.getBoundingClientRect(); return !!e && !e.hidden && r.width > 4; }); if (await press(story ? '#gt-story-go' : '#gt-play')) presses++; }
    await p.waitForTimeout(500);
  }
  // the player, in the page: one act at a time, each some of the game's seconds after what called for it
  await p.evaluate(([READ, g0]) => {
    const E = window.__beats = [], at = {}, note = k => { if (at[k] == null) { at[k] = 1; E.push([k, +(window.__gT - g0).toFixed(1)]); } };
    let due = null, key = '';
    const act = (k, s, f) => { if (key !== k) { key = k; due = window.__gT + s; } if (due != null && window.__gT >= due) { due = null; f(); } };
    const hit = code => { document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true })); document.body.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); };
    const put = (x, y, tx, ty) => { const g = window.__game, pl = g.player; pl.x = x; pl.y = y; pl.h = g.cam.yaw = Math.atan2(tx - x, ty - y); };
    setInterval(() => {
      const g = window.__game, st = g && g.story && g.story.state; if (!st) return;
      const pl = g.player, d = document.getElementById('gd'), says = d && !d.hidden, txt = says ? (document.getElementById('gd-text') || {}).textContent || '' : '', full = says && window.__pageText !== txt; window.__pageText = txt;
      const o = g.overture && g.overture(); if (o && o.active) note('the film');
      if (st.beat === 'order') { note('the job sheet'); const L = (document.getElementById('g-story-order') || {}).textContent.length; act('order', L / READ, () => hit('KeyE')); return; }
      if (st.phase === 'go' && st.fi === 0 && st.beat === 'job') {
        note('the street is the player\'s');
        if (!st.jobReady) return;
        note('the camera is offered');
        if (!st.cam) return act('raise0', 1.5, () => { const a = st.fr.job.at; pl.h = g.cam.yaw = Math.atan2(a[0] - pl.x, a[1] - pl.y); hit('KeyR'); });
        return act('take0', 1.2, () => hit('KeyF'));
      }
      if (st.phase === 'stop') { if (st.jobDue || st.jobShot) note('THE FIRST PHOTOGRAPH'); note('the world stops'); }
      if (st.beat === 'guide') note('the dog\'s film');
      if (st.beat === 'seek') { note('someone still moves'); const q = st.ghost; if (q) act('walk', Math.hypot(q.x - pl.x, q.y - pl.y) / 3.5, () => put(q.x + 1.5, q.y - 1.5, q.x, q.y)); return; }
      const C = [...document.querySelectorAll('#gd-choices button')].filter(e => e.offsetParent);
      if (says && C.length) { note('a choice of the player\'s'); return act(`ask${C.map(e => e.textContent).join()}`, C.reduce((n, e) => n + e.textContent.length, 0) / READ + 1.5, () => C[0].click()); }
      if (says && !(g.dlg && g.dlg.free)) { note(st.fi === 0 && st.beat === 'talk' ? 'she speaks' : 'what the print says'); if (full) { due = null; key = ''; return; } return act(`l${txt}`, Math.max(0.6, txt.length / READ - txt.length / 55), () => hit('KeyE')); }
      if (st.beat === 'shoot') {
        note('his camera is in the hand'); const T = st.fr.task;
        if (Math.hypot(T.stand[0] - pl.x, T.stand[1] - pl.y) > 1) return act('stand', 3, () => put(T.stand[0], T.stand[1], T.relic.at[0], T.relic.at[1]));
        if (!st.cam) return act('raise1', 2, () => { const a = T.relic.at; pl.h = g.cam.yaw = Math.atan2(a[0] - pl.x, a[1] - pl.y); hit('KeyR'); });
        if (st.ready) return act('take1', 1.2, () => hit('KeyF'));
      }
      if (st.beat === 'shown') note('THE FIRST PRINT OF 1964');
      if (st.phase === 'after') note('time runs again');
      if (document.querySelector('#g-story-card.on.drop')) note('the story\'s name');
      if (st.fi === 1 && document.getElementById('g-story-goal').classList.contains('on')) { note('the second frame\'s goal'); window.__done = true; }
    }, 40);
  }, [READ, g0]);
  const t0 = Date.now(); let n = 0, k = 0;
  for (;;) {
    const s = await p.evaluate(() => ({ n: window.__beats.length, last: (window.__beats[window.__beats.length - 1] || [''])[0], done: !!window.__done }));
    if (out && s.n > n) { n = s.n; await whole(p, () => p.screenshot({ path: `${out}/${String(++k).padStart(2, '0')}-${s.last.replace(/\W+/g, '-')}.jpg`, type: 'jpeg', quality: 80 })).catch(() => {}); }
    if (s.done || Date.now() - t0 > 540000) break;
    await p.waitForTimeout(200);
  }
  const E = await p.evaluate(() => window.__beats), st = await p.evaluate(() => { const s = window.__game.story.state; return `${s.phase}/${s.beat} frame ${s.fi + 1}`; });
  await b.close();
  console.log(`${kind}: ${presses} presses on the title; then, in the game's seconds from the last of them:`);
  for (const [i, e] of E.entries()) console.log(`  ${String(e[1]).padStart(6)}  ${e[0]}${E[i + 1] ? `  (${(E[i + 1][1] - e[1]).toFixed(1)} s)` : ''}`);
  if (errors.length) { console.log(`page errors: ${errors.join(' | ')}`); process.exit(1); }
  if (!E.some(e => e[0] === 'the second frame\'s goal')) { console.log(`FAIL: the second frame was not reached (${st})`); process.exit(1); }
  const first = E.find(e => /^THE FIRST PHOTO/.test(e[0]));
  if (MAX && !(first && first[1] <= MAX)) { console.log(`FAIL: the first photograph ${first ? `came ${first[1]} s after the last press` : 'was never taken'} (${MAX} s at most)`); process.exit(1); }
})().catch(e => { console.error(e); process.exit(2); });
