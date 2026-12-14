// The pause from the street, pressed at the moments after the case's film that ux_flow's 'cont' way presses it (issue 333:
// walk1 once found it not open after one press, the cause not proven). For each delay after the film is skipped and the
// Menu button is shown, a page of its own: the case taken up, the film skipped, then one press of the Menu button, as
// ux_flow makes it (tools/press.js). The page logs every opening and closing of the pause (#g-menu's hidden), every
// click that reaches the button, and what the street was doing then; the probe says for each delay whether the press was
// made, whether the pause opened, and whether something shut it again, and what.
//   python3 -m http.server 8800 --directory web &
//   xvfb-run -a node tools/pause_probe.js [out_dir]      (DELAYS=0,300,800,1500 ms; SCREEN=desk or touch; THROTTLE=n the CPU n times
//                                                         slower at the press; PRESS_S its time, 60 s)
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const { press } = require('./press');
const out = process.argv[2] || '/tmp/pause-probe';
const PORT = process.env.PORT || 8800;
const DELAYS = (process.env.DELAYS || '0,300,800,1500').split(',').map(Number);
const touch = process.env.SCREEN === 'touch', size = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 };

// (in the page from its first script: the pause's openings and closings, and the clicks on the Menu button, timed)
const watch = () => {
  window.__pp = [];
  const t0 = performance.now(), log = (k, v) => window.__pp.push([Math.round(performance.now() - t0), k, v]);
  addEventListener('click', e => { const b = e.target && e.target.closest && e.target.closest('#g-story-menu'); if (b) log('click', 'menu'); }, true);
  const hook = () => {
    const m = document.getElementById('g-menu');
    if (!m) return setTimeout(hook, 200);
    new MutationObserver(() => {
      const r = m.getBoundingClientRect(), g = window.__game;
      log(m.hidden ? 'shut' : 'open', { w: Math.round(r.width), h: Math.round(r.height), screen: g && g.screen ? g.screen() : null,
        beat: g && g.story && g.story.state ? g.story.state.beat : null, film: !!document.querySelector('.ov-layer .ov-skip') });
    }).observe(m, { attributes: true, attributeFilter: ['hidden'] });
  };
  hook();
  // (and the level's veil, game.js holdForLevel: each one raised and taken away, and when the Menu button first shows)
  new MutationObserver(ms => { for (const m of ms) { for (const n of m.addedNodes) if (n.classList && n.classList.contains('g-veil')) log('veil', 'up'); for (const n of m.removedNodes) if (n.classList && n.classList.contains('g-veil')) log('veil', 'gone'); } })
    .observe(document.documentElement, { childList: true, subtree: true });
  const shown = setInterval(() => { const e = document.getElementById('g-story-menu'); if (e && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden') { log('menu', 'shown'); clearInterval(shown); } }, 100);
};

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ headless: false, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] });
  let bad = 0;
  for (const D of DELAYS) {
    const ctx = await b.newContext({ viewport: size, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    const p = await ctx.newPage();
    p.on('pageerror', e => console.log(`pageerror ${String(e).slice(0, 200)}`));
    await p.addInitScript(watch);
    await p.addInitScript(`try { localStorage.clear(); localStorage.setItem('bh-quality', 'high'); localStorage.setItem('bh-player', 'W'); localStorage.setItem('bh-story-late', JSON.stringify({ fi: 2, left: 5, prints: [{ src: null, stamp: '17:14', cap: '' }, { src: null, stamp: '17:19', cap: '' }] })); } catch (e) {}`);
    await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && t && !t.hidden && document.getElementById('gt-walk-go'); }, null, { timeout: 900000, polling: 500 });
    await p.waitForTimeout(2500);
    if (touch) await p.touchscreen.tap(size.width / 2, size.height / 2); else await p.keyboard.press('Space');
    await p.waitForTimeout(1200);
    for (let i = 0; i < 2 && !(await p.evaluate(() => document.getElementById('g-title').hidden)); i++) await press(p, '#gt-cont-go', { touch, timeout: 60000 }).catch(() => {});
    // the street, as ux_flow waits for it: the film skipped by its own Skip, the Menu button shown
    let shownAt = null;
    for (let t = Date.now(); Date.now() - t < 300000;) {
      const st = await p.evaluate(() => { const e = document.getElementById('g-story-menu'), r = e && e.getBoundingClientRect(), k = document.querySelector('.ov-layer .ov-skip'); return { film: !!k, menu: !!(e && r.width > 0 && getComputedStyle(e).visibility !== 'hidden') }; }).catch(() => ({}));
      if (st.menu && !st.film) { shownAt = Date.now(); break; }
      if (st.film) await p.evaluate(() => { const k = document.querySelector('.ov-layer .ov-skip'); if (k) k.click(); }).catch(() => {});
      await p.waitForTimeout(250);
    }
    // (what is on top at the button's middle, every 100 ms until the press is made: what holds the press back, and whether it comes and goes)
    await p.evaluate(() => { window.__top = []; const b = document.getElementById('g-story-menu'); const t0 = performance.now(); let last = null;
      window.__topT = setInterval(() => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const n = !e ? 'nothing' : b.contains(e) ? 'menu' : `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`;
        if (n !== last) { window.__top.push([Math.round(performance.now() - t0), n]); last = n; } }, 100); });
    if (D) await p.waitForTimeout(D);
    const before = 0; // (the whole log, from the page's first script)
    // (THROTTLE=n: the page's CPU n times slower from here, as a busy runner's; PRESS_S: the press's own time, s, 60 as ux_flow's, 3 as its before)
    if (+process.env.THROTTLE > 1) await require('./press').onTop(p, '#g-story-menu', { timeout: 120000 }); // (found on top first, as the old hit's own wait found it)
    if (+process.env.THROTTLE > 1) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.THROTTLE }); }
    const made = await press(p, p.locator('#g-story-menu').filter({ visible: true }).first(), { touch, timeout: 1000 * (+process.env.PRESS_S || 60) }).then(() => 'made', e => `not made: ${String(e.message || e).slice(0, 160)}`);
    const pressedAt = Date.now();
    const tops = await p.evaluate(() => { clearInterval(window.__topT); return window.__top; });
    const opened = await p.waitForFunction(() => { const m = document.getElementById('g-menu'); if (!m || m.hidden) return false; const r = m.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, null, { timeout: 10000 }).then(() => true, () => false);
    await p.waitForTimeout(3000); // (and whether it stays open)
    const r = await p.evaluate(n => ({ log: window.__pp.slice(n), now: (() => { const m = document.getElementById('g-menu'); return m ? { hidden: m.hidden, w: Math.round(m.getBoundingClientRect().width) } : null; })() }), before);
    const shut = r.log.some(q => q[1] === 'shut'), clicks = r.log.filter(q => q[1] === 'click').length;
    const verdict = opened && !r.now.hidden ? 'open, and stays' : opened ? 'opened, then shut' : made !== 'made' ? 'no press made' : clicks ? (r.log.some(q => q[1] === 'open') ? 'opened at no size' : 'pressed, never opened') : 'a press that reached no button';
    if (verdict !== 'open, and stays') bad++;
    console.log(`${verdict === 'open, and stays' ? 'ok  ' : 'FAIL'} ${D} ms after the street's Menu showed (${((pressedAt - shownAt) / 1000).toFixed(1)} s to the press): ${verdict}; press ${made}; ${clicks} click(s) on it; ${JSON.stringify(r.log).slice(0, 600)}`);
    console.log(`     on top of the button from the street until the press: ${JSON.stringify(tops)}`);
    if (verdict !== 'open, and stays') await p.screenshot({ path: `${out}/pause-${D}.png` }).catch(() => {});
    await ctx.close();
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.log(String(e).slice(0, 300)); process.exit(1); });
