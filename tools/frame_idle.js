// A later frame's first seconds as a first-time player has them: a case left at frame FROM+1 (counted from 1 as
// frames are shown) opened again from the title by taps on a phone (clicks on a desktop), a screen at a time, and then
// nothing pressed for SECS of the game's seconds: a still every STEP game seconds and at each change of beat, and a
// timeline of what was on the screen (the goal, the line said, a toast, the camera's button, the keys). Made from
// tools/first_minute.js, which does it for the first frame from a fresh browser; this for frames 2 to 7, which a player
// only meets with a case behind them (the coordinator's ask, December 2026: frames 2 to the last card, as a first-time
// player on both screens, a contact sheet of each frame's first 30 s on a phone).
//   JOB_LIGHT=1 tools/job.sh run serve -- python3 -m http.server 8800 --directory web
//   FROM=2 xvfb-run -a node tools/frame_idle.js [phone|desktop] [out_dir] [game_seconds=30]
//   (FROM counts from 0 as tools/story_play.js does: FROM=2 is frame 3)
const { chromium } = require('playwright');
const fs = require('fs');
const [kind = 'phone', out = '', secsArg = '30'] = process.argv.slice(2);
const FROM = +(process.env.FROM || 1);
const phone = kind === 'phone', SECS = +secsArg, STEP = +(process.env.STEP || 3), MAX_AGENCY = +(process.env.MAX_AGENCY || 0);
if (out) fs.mkdirSync(out, { recursive: true });

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=gl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: phone ? 3 : 1, hasTouch: phone, isMobile: phone,
    ...(phone ? { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' } : {}) });
  // the tier a device of its kind is given (a software renderer would pick the lowest for itself)
  await ctx.addInitScript(t => { try { localStorage.setItem('bh-quality', t); localStorage.setItem('oe3d-telemetry', 'off'); } catch (e) { /* storage blocked */ } }, process.env.TIER || (phone ? 'low' : 'high'));
  // the case as left at frame FROM+1, as tools/story_play.js FROM seeds it
  await ctx.addInitScript(n => { try { localStorage.setItem('bh-story-late', JSON.stringify({ fi: n, left: 7 - n, prints: Array.from({ length: n }, (_, i) => ({ src: null, stamp: `frame ${i + 1}`, cap: '' })) })); localStorage.setItem('bh-player', 'W'); localStorage.setItem('bh-overture', JSON.stringify({ shibuya: Date.now() })); /* (a player with a case kept has seen the opening film) */ } catch (e) { /* storage blocked */ } }, FROM);
  await ctx.addInitScript(() => {
    // the game's clock: each frame's time as the game takes it (at most 50 ms), summed
    window.__gT = 0; let last = 0;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = f => raf(ts => { if (last) window.__gT += Math.min(0.05, Math.max(0, (ts - last) / 1000)); last = ts; f(ts); });
    window.__fm = [];
    let prev = {};
    const txt = e => (e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '');
    setInterval(() => {
      const g = window.__game, t = document.getElementById('g-title'), l = document.getElementById('g-loader');
      const st = g && g.story && g.story.state, ov = g && g.overture && g.overture();
      const cam = document.getElementById('g-story-cam');
      const now = {
        loader: l ? (l.hidden ? 'gone' : 'up') : '',
        title: t ? (t.hidden ? 'gone' : (t.dataset.screen || 'menu')) : '',
        film: ov && ov.active ? 'on' : 'off',
        phase: st ? `${st.phase}/${st.beat || ''}` : '',
        goal: txt(document.getElementById('g-story-goal')).slice(0, 110),
        say: txt(document.querySelector('.g-dialog:not([hidden]) p')).slice(0, 90),
        cam: cam && cam.classList.contains('on') ? 'offered' : '',
        keys: txt(document.getElementById('g-story-keys')) ? 'shown' : '',
        ready: st && st.jobReady ? 'yes' : '',
        toast: txt([...document.querySelectorAll('#g-toasts .g-toast:not(.out)')].pop()).slice(0, 90),
        hint: document.getElementById('g-story-hint') && document.getElementById('g-story-hint').classList.contains('on') ? txt(document.getElementById('g-story-hint')).slice(0, 40) : '',
      };
      // (a line typed a letter at a time is one change: written down when it starts and when it is whole)
      if (now.say && prev.say && now.say.startsWith(prev.say.slice(0, 12)) && now.say.length >= prev.say.length) { const last = window.__fm.filter(e => e.k === 'say').pop(); if (last) { last.v = now.say; } prev.say = now.say; }
      for (const k of Object.keys(now)) if (now[k] !== prev[k]) window.__fm.push({ s: +(performance.now() / 1000).toFixed(1), g: +window.__gT.toFixed(1), k, v: now[k] });
      prev = now;
    }, 100);
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  const t0 = Date.now(), wall = () => ((Date.now() - t0) / 1000).toFixed(1);
  const taps = [];
  const tapEl = async sel => {
    if (!(await p.evaluate(s => !!document.querySelector(s), sel))) return false;
    const gT = await p.evaluate(() => window.__gT);
    taps.push({ s: +wall(), g: +gT.toFixed(1), sel });
    // (once it is on top where it is pressed: a veil or a film's plate over it takes the tap, docs/LESSONS.md L29)
    return !!(await require('./press').press(p, sel, { touch: phone, timeout: 8000 }).catch(e => { console.log(`(${e.message})`); return null; }));
  };
  let n = 0;
  const snap = async name => { if (!out) return; try { await p.screenshot({ path: `${out}/${String(++n).padStart(2, '0')}-${name}.jpg`, quality: 70, type: 'jpeg', timeout: 60000 }); } catch (e) { /* busy */ } };
  await p.goto(`http://localhost:${process.env.PORT || 8800}/${process.env.Q || ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  // through the title a screen at a time, as story_play.js TOUCH does it, a press as soon as each screen takes one
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return t && !t.hidden; }, null, { timeout: 600000, polling: 100 });
  const titleAt = +wall();
  await snap('title');
  let inAt = null;
  for (let k = 0; k < 14; k++) {
    const at = await p.evaluate(() => { const t = document.getElementById('g-title'), g = window.__game, s = g && g.story && g.story.state, ph = s && s.phase; return !t || t.hidden || (ph && ph !== 'idle' && ph !== 'dressed') ? 'in' : t.dataset.screen || 'menu'; });
    if (at === 'in') { inAt = +wall(); break; }
    const vis = q => p.evaluate(q => { const e = document.querySelector(q), b = e && e.getBoundingClientRect(); return !!e && !e.hidden && b.width > 4 && b.height > 4 && getComputedStyle(e).visibility !== 'hidden'; }, q);
    await snap(`title-${at}`);
    if (at === 'press') await tapEl('#gt-press-go');
    else if (at === 'who') { await tapEl('#gt-who [data-c="W"]'); await p.waitForTimeout(300); await tapEl('#gt-who-go'); }
    else if (await vis('#gt-cont-go')) await tapEl('#gt-cont-go'); // (the case kept: Continue)
    else if (at === 'story' && await vis('#gt-continue')) await tapEl('#gt-continue');
    else if (await vis('#gt-story-go')) await tapEl('#gt-story-go');
    else if (await vis('#gt-play')) await tapEl('#gt-play');
    else await tapEl('#gt-play');
    await p.waitForTimeout(700);
  }
  const lastTap = taps[taps.length - 1] || { g: 0, s: 0 };
  // then nothing is pressed: the story let run as it plays by itself, a still every STEP game seconds
  let nextSnap = lastTap.g + 1, beat = '';
  const until = lastTap.g + SECS;
  while (true) {
    const s = await p.evaluate(() => { const g = window.__game, st = g && g.story && g.story.state; return { g: window.__gT, beat: st ? `${st.phase}-${st.beat || ''}` : '', ready: !!(st && st.jobReady) }; }).catch(() => null);
    if (!s) break;
    if (s.g >= until) break;
    if (s.beat !== beat) { beat = s.beat; await snap(`g${s.g.toFixed(0)}-${beat.replace(/\W+/g, '_')}`); }
    else if (s.g >= nextSnap) { nextSnap = s.g + STEP; await snap(`g${s.g.toFixed(0)}`); }
    if (Date.now() - t0 > 40 * 60000) break;
    await p.waitForTimeout(400);
  }
  const fm = await p.evaluate(() => window.__fm);
  console.log(`frame ${FROM + 1}'s first ${SECS} s, ${kind} (${phone ? '390x844 touch, low tier' : '1440x900, high tier'}), the wall's seconds (s) and the game's (g)`);
  const ev = fm.concat(taps.map(t => ({ s: t.s, g: t.g, k: 'TAP', v: t.sel }))).sort((a, b) => a.s - b.s);
  for (const e of ev) console.log(`  ${String(e.s).padStart(6)} s  ${String(e.g).padStart(6)} g  ${e.k.padEnd(6)} ${e.v}`);
  const first = (k, f) => fm.find(e => e.k === k && f(e.v) && e.s >= lastTap.s - 0.5);
  const keys = first('phase', v => /\/job$/.test(v)), ready = first('ready', v => v === 'yes'), film = first('film', v => v === 'on'), filmEnd = fm.find(e => e.k === 'film' && e.v === 'off' && film && e.s > film.s);
  const d = e => (e ? `${(e.g - lastTap.g).toFixed(1)} g (${(e.s - lastTap.s).toFixed(1)} s of the wall)` : 'never in the watch');
  console.log(`summary: the title took a press ${titleAt.toFixed(1)} s after the page opened; ${taps.length} presses to the story (in ${inAt != null ? (inAt - titleAt).toFixed(1) : '?'} s)`);
  console.log(`  from the last press: the film ${film ? `${d(film)} to ${d(filmEnd)}` : 'not played'}; the street the player's (the job) ${d(keys)}; the job's camera offered ${d(ready)}`);
  if (errors.length) console.log(`page errors: ${errors.slice(0, 5).join(' | ')}`);
  const agency = ready ? ready.g - lastTap.g : Infinity;
  await b.close();
  if (MAX_AGENCY && agency > MAX_AGENCY) { console.log(`FAIL: the camera was offered ${agency.toFixed(1)} game seconds after the last press (MAX_AGENCY ${MAX_AGENCY})`); process.exit(1); }
})().catch(e => { console.error(e); process.exit(2); });
