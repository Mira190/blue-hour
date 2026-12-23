// The title's ways in, played as a player plays them, counting what they cost (docs/UX.md, "Friction"): from the page's
// first press to the street, every press counted and every screen on the way measured by tools/ux_probe.js. Fails:
//   - a way in that takes more presses than its budget (UX.md F1: the story from a first visit, the case taken up, the
//     walk set out, the pause left);
//   - a question that blocks (an alertdialog) anywhere on a way in that destroys nothing (UX.md C1, C2), or the same
//     question asked twice on one way (C1);
//   - a button that uses a word UX.md V1 keeps for another meaning, or a bare Yes, No, OK or Confirm (V1, V2);
//   - on a phone, a key named in words or a key cap shown (I1); a control under 44 x 44 px (I3); words under the floor (T1)
//     or a button's name drawn smaller than its line (T2) -- each of these against tools/ux_baseline.json, a ratchet:
//     what main had when the rule was written is listed there and may only go; anything new fails, anything listed that
//     is gone is printed so it can come off the list.
// Stills of each screen go to out_dir (desk-<flow>-<n>.png, touch-...).
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/ux_flow.js out_dir            (SCREENS=desk or touch: only that one, side: a phone held on
//                                                         its side, 844 x 390, not run by the checks; ONLY=story, cont, walk or slip: that way alone; WRITE=1: write the
//                                                         baseline from this run instead of judging against it)
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ux = require('./ux_probe');
const [,, out = '/tmp/ux-flow'] = process.argv;
const PORT = process.env.PORT || 8800;
const SCREENS = (process.env.SCREENS || 'desk,touch').split(',');
const BASE = path.join(__dirname, 'ux_baseline.json');
// (the most presses each way in may take, from the page's first press to the street: UX.md F1)
const BUDGET = { story: 5, cont: 2, walk: 5, pause: 1 };
let fails = 0;
const fail = m => { fails++; console.log(`FAIL ${m}`); };
const ok = m => console.log(`ok   ${m}`);
const base = require('./ux_baseline.json'); // (required, so that the checks' cache counts it as the harness's: tools/check_cache.py)
const found = {}; // (screen kind -> "rule what" -> where first seen)

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args });
  for (const screen of SCREENS) {
    const touch = screen !== 'desk', size = { desk: { width: 1440, height: 900 }, touch: { width: 390, height: 844 }, side: { width: 844, height: 390 } }[screen];
    found[screen] = found[screen] || {};
    // one way in, on a page of its own: what this browser keeps (seed), then the presses, each a function that presses once
    const way = async (flow, seed, presses, done, after) => {
      const ctx = await b.newContext({ viewport: size, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
      const p = await ctx.newPage();
      p.on('pageerror', e => fail(`${screen} ${flow}: pageerror ${String(e).slice(0, 200)}`));
      await p.addInitScript(ux.hook);
      await p.addInitScript(`try { localStorage.clear(); localStorage.setItem('bh-quality', 'high'); ${seed || ''} } catch (e) {}`);
      await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden && document.getElementById('gt-walk-go'); }, null, { timeout: 900000, polling: 500 });
      await p.waitForTimeout(2500);
      const settle = async () => { await p.waitForTimeout(900); await p.evaluate(() => document.getAnimations().forEach(a => { try { if (a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch (e) { /* */ } })); await p.waitForTimeout(200); };
      const asked = new Map(); let n = 0, miss = '';
      const look = async (tag = n) => {
        await settle();
        const r = await p.evaluate(() => window.__ux());
        // (a still is for the eye, not the verdict: Playwright's screenshot waits on the page's fonts, and on a loaded runner
        // that wait ran past 30 s and the throw ended the whole check with no FAIL line, run 692)
        await p.screenshot({ path: `${out}/${screen}-${flow}-${tag}.png`, timeout: 60000 }).catch(e => console.log(`(${screen} ${flow} ${tag}: no still, ${String(e.message || e).split('\n')[0].slice(0, 120)})`));
        for (const f of r.faults) { const k = `${f.rule} ${f.what}`; if (!found[screen][k]) found[screen][k] = `${flow} ${tag}: ${f.detail}`; }
        for (const d of r.dialogs) { if (asked.has(d)) fail(`${screen} ${flow}: the same question asked twice, at press ${asked.get(d)} and ${tag}: "${d.slice(0, 80)}"`); else asked.set(d, tag); }
        return r;
      };
      // (a press as the hand makes it: a key, a click, or a tap where the thing is on the screen)
      const hit = async sel => {
        // (waited for, up to 60 s: on a busy runner a screen that a press opens can take its time to come in, run on chip-face's walk1)
        // (and on top where it is pressed, as the eye finds it: the way in's veil, held while the level comes in (game.js
        // holdForLevel), lies over the street's buttons and takes the tap, and a press made under it was counted as one
        // that did not open the pause, when the warm-up came a few seconds sooner, December 2026)
        // (one wait, press.js's own, for the first of them shown to be on top where it is pressed, then the press: a wait of
        // 60 s here and another of 3 s in the press read the screen twice, and anything that passed over the button in
        // between cost the press with its reason swallowed: the pause was counted not opened after a press that may never
        // have been made, and the failure could not say which (train-5's walk1, December 2026). A press not made says why.)
        const on = p.locator(sel).filter({ visible: true }).first();
        const done = await require('./press').press(p, on, { touch, timeout: 60000 }).then(() => null, e => String(e.message || e).slice(0, 200));
        if (done) { miss = `${sel} not pressed at press ${n}: ${done}`; hit.why = miss; return false; } // (the way in may have begun already: judged by done, below)
        hit.why = null;
        return true;
      };
      const key = async k => { if (touch) { await p.touchscreen.tap(size.width / 2, size.height / 2); } else await p.keyboard.press(k); return true; };
      await look();
      for (const press of presses) {
        if (await begun(p)) break;
        n++;
        if (!(await press({ hit, key, p }))) break;
        await look();
      }
      const got = await done(p);
      const dialogs = asked.size;
      if (!got) fail(`${screen} ${flow}: not in after ${n} presses (on "${await p.evaluate(() => window.__game.screen())}"${miss ? `; ${miss}` : ''})`);
      else if (n > BUDGET[flow]) fail(`${screen} ${flow}: ${n} presses, over its budget of ${BUDGET[flow]} (UX.md F1)`);
      else ok(`${screen} ${flow}: in after ${n} press${n === 1 ? '' : 'es'} (budget ${BUDGET[flow]})`);
      if (dialogs) fail(`${screen} ${flow}: a way in that destroys nothing asked ${dialogs} question${dialogs > 1 ? 's' : ''} that block: ${[...asked.keys()].map(d => `"${d.slice(0, 60)}"`).join(', ')} (UX.md C1, C2)`);
      if (got && after) await after({ hit, look, p, flow });
      await ctx.close();
    };
    // (in: the title gone and the way's own street begun; a way in that has begun its opening is waited on for it, 20 s)
    const until = fn => p => p.waitForFunction(fn, null, { timeout: 90000, polling: 250 }).then(() => true, () => false);
    const inStory = until(() => document.getElementById('g-title').hidden && !!(window.__game.story && window.__game.story.state));
    const inWalk = until(() => document.getElementById('g-title').hidden); // (the walk's opening from the air plays first: set out is in)
    const begun = p => p.evaluate(() => document.getElementById('g-title').hidden);
    const press = { first: ({ key }) => key('Space') };
    // (ONLY=story, cont, walk or slip: that way alone)
    const only = w => !process.env.ONLY || process.env.ONLY === w;
    // the story, from a first visit: the press, the story's row, Begin, who you play (a portrait, then its button)
    if (only('story')) await way('story', '', [press.first, ({ hit }) => hit('#gt-story-go'), ({ hit }) => hit('#gt-play'), ({ hit }) => hit('.gt-who-row [data-c="W"]'), ({ hit }) => hit('#gt-who-go'), ({ hit }) => hit('#gt-who-go')], inStory);
    // the case taken up: the press, then Continue
    if (only('cont')) await way('cont', "localStorage.setItem('bh-player', 'W'); localStorage.setItem('bh-story-late', JSON.stringify({ fi: 2, left: 5, prints: [{ src: null, stamp: '17:14', cap: '' }, { src: null, stamp: '17:19', cap: '' }] }));",
      [press.first, ({ hit }) => hit('#gt-cont-go'), ({ hit }) => hit('#gt-cont-go')], inStory,
      // and from the street the pause, in one press, measured as the rest are (its settings' controls among them: issue 270)
      async ({ hit, look, p }) => {
        // (the case taken up opens on its frame's film first: the pause is the street's, so the street is waited for, up to 5 min)
        // (a film is skipped as a player skips it, its own Skip, not counted: on a runner the film runs past five minutes)
        for (let t = Date.now(); Date.now() - t < 300000;) {
          const st = await p.evaluate(() => { const e = document.getElementById('g-story-menu'), r = e && e.getBoundingClientRect(), k = document.querySelector('.ov-layer .ov-skip'); return { film: !!k, menu: !!(e && r.width > 0 && getComputedStyle(e).visibility !== 'hidden') }; }).catch(() => ({}));
          if (st.menu && !st.film) break;
          if (st.film) await p.evaluate(() => { const k = document.querySelector('.ov-layer .ov-skip'); if (k) k.click(); }).catch(() => {});
          await p.waitForTimeout(1000);
        }
        await p.waitForTimeout(1500);
        // (PAUSE_THROTTLE=n: the page's CPU n times slower from the moment the Menu button is on top, as a busy runner's: a
        // press given 3 s then gave up before the page answered once, and the pause was counted not open after a press never
        // made, the reason swallowed: walk1 on train-5, issue 333, shown by tools/pause_probe.js. The counterexample's switch)
        if (+process.env.PAUSE_THROTTLE > 1) { await require('./press').onTop(p, '#g-story-menu', { timeout: 120000 }).catch(() => {}); const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.PAUSE_THROTTLE }); }
        const opened = (await hit('#g-story-menu')) && (await p.waitForFunction(() => { const m = document.getElementById('g-menu'); if (!m || m.hidden) return false; const r = m.getBoundingClientRect(); return r.width > 0 && r.height > 0; } /* (not offsetParent: the pause is position: fixed, and a fixed box has none) */, null, { timeout: 30000, polling: 250 }).then(() => true, () => false));
        if (!opened) {
          const seen = await p.evaluate(() => ({ screen: window.__game.screen(), menuBtn: !!document.getElementById('g-story-menu'), open: [...document.querySelectorAll('.g-overlay, [id^="g-story-"]')].filter(e => !e.hidden && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden' && (e.classList.contains('on') || e.classList.contains('g-overlay'))).map(e => e.id).slice(0, 8) })).catch(() => ({}));
          await p.screenshot({ path: `${out}/${screen}-pause-miss.png`, timeout: 60000 }).catch(() => {});
          fail(`${screen} pause: not open after ${BUDGET.pause} press from the street (on ${JSON.stringify(seen)}${hit.why ? `; ${hit.why}` : ''})`);
        } else { await look('pause'); ok(`${screen} pause: open after ${BUDGET.pause} press, measured`); }
      });
    // the walk, from a first visit: the press, the walk's row, who you play, Set out
    // (a first visit's way in, the office's call and all, as a player has it: walk-intro: played)
    if (only('walk')) await way('walk', '', [press.first, ({ hit }) => hit('#gt-walk-go'), ({ hit }) => hit('.gt-who-row [data-c="W"]'), ({ hit }) => hit('#gt-who-go'), ({ hit }) => hit('#gt-walk-set'), ({ hit }) => hit('#gt-walk-set')], inWalk);
    // the file's slip under the goal, on its way in and out (docs/UX.md T6): sampled every 40 ms, it never comes over the
    // goal's box. Its way from above ran down through the goal, and three runs of the story caught it half way, at the
    // runner's pace only (835, 869, 1042); here the way itself is played, on the page's style sheets, at any pace
    if (only('slip')) {
      const ctx = await b.newContext({ viewport: size, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
      const p = await ctx.newPage();
      await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await p.waitForFunction(() => [...document.styleSheets].some(s => (s.href || '').includes('story.css')) && document.getElementById('game-stage'), null, { timeout: 120000, polling: 250 });
      const r = await p.evaluate(async () => {
        const st = document.getElementById('game-stage'); st.classList.add('story');
        const mk = (id, html) => { const e = document.createElement('div'); e.id = id; e.innerHTML = html; st.appendChild(e); return e; };
        const goal = mk('g-story-goal', '<small>Blue hour · frame 7 of 7</small><span>Find the woman who has waited at this corner every year, and give her the sentence the boy wrote.</span><em>Follow the ring.</em>');
        goal.classList.add('on');
        const slip = mk('g-story-slip', '<small>Entered in the file</small><p>You gave her the sentence the boy wrote.</p>');
        await new Promise(r => setTimeout(r, 300));
        // (as story.js places it: where it will stand set with no way to it, then shown)
        slip.style.transition = 'none'; slip.classList.add('under'); void slip.offsetWidth; slip.style.transition = '';
        let worst = 1e9;
        // (the slip's own transitions held and stepped through, 25 ms at a time: a sampler on the clock missed the way on a
        // busy page, as the story's checks did on a fast one)
        const sample = () => { const A = slip.getAnimations(); A.forEach(a => a.pause()); for (let t = 0; t <= 600; t += 25) { A.forEach(a => { a.currentTime = t; }); const q = slip.getBoundingClientRect(); if (+getComputedStyle(slip).opacity >= 0.3) worst = Math.min(worst, q.top - goal.getBoundingClientRect().bottom); } A.forEach(a => a.finish()); };
        slip.classList.add('on'); sample(); slip.classList.remove('on'); sample();
        return Math.round(worst);
      }).catch(e => `error ${String(e).slice(0, 120)}`);
      if (typeof r !== 'number') fail(`${screen} slip: ${r}`);
      else if (r < 0) fail(`${screen} slip: on its way in or out the file's slip came ${-r} px over the goal (docs/UX.md T6)`);
      else ok(`${screen} slip: under the goal, its way in and out keeps ${r} px clear of it`);
      await ctx.close();
    }
  }
  await b.close();
  // the ratchet: what is found against what main had
  if (process.env.WRITE) {
    const w = {}; for (const s of Object.keys(found)) w[s] = Object.keys(found[s]).sort();
    fs.writeFileSync(BASE, JSON.stringify(w, null, 1) + '\n'); console.log(`wrote ${BASE}: ${Object.values(w).map(l => l.length).join(' + ')} known faults`);
  } else {
    for (const s of Object.keys(found)) {
      const known = new Set(base[s] || []), now = Object.keys(found[s]);
      const fresh = now.filter(k => !known.has(k)), gone = [...known].filter(k => !found[s][k]);
      for (const k of fresh) fail(`${s}: ${k}: ${found[s][k]} (new: docs/UX.md; not in tools/ux_baseline.json)`);
      if (gone.length) console.log(`note ${s}: ${gone.length} known fault${gone.length > 1 ? 's' : ''} no longer found; take ${gone.length > 1 ? 'them' : 'it'} off tools/ux_baseline.json (WRITE=1): ${gone.slice(0, 6).join('; ')}${gone.length > 6 ? ' ...' : ''}`);
      ok(`${s}: ${now.length} faults measured, ${now.length - fresh.length} of them known to the baseline`);
    }
  }
  console.log(fails ? `FAIL ${fails} (stills in ${out})` : `ok   the ways in: presses within budget, no question that blocks, the words and the controls no worse than the baseline (stills in ${out})`);
  process.exit(fails ? 1 : 0);
})();
