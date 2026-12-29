// A notice and a bubble said at the worst time, on the real page at a phone's 360x740 and 390x844 (walk2, December 2026):
//  - a notice put on each screen the runner wrote down when one went wrong (tools/lane_fixture; at the wheel: the corner
//    tall with its errand, the radio's card under it, Get out up): "Officer at the koban" stood across the corner's
//    last line ("35 m"), placed over the prompt by a fixed room. hud.js lane() places it in the gap the screen leaves,
//    as it is put; measured in the same task, before any frame: it meets no words and no button the screen shows (the
//    calico's: an errand's slip, FOR THE KOBAN'S NIGHT OFFICER) that have not given way.
//  - a notice put as the lesson's card fades in (budget1 at 390x844, issue 345): lane() read the card at opacity 0
//    and placed the notice over its step row, which nothing moved once the fade had ended.
//  - a bubble overheard (places.js chatter) said where the walk's menu (Hour · sky · story) stands: in the frame it is
//    placed it has given way (data-yield), not at the sweep's next turn, as a still of walk2 caught it.
//  - a notice said in the finder's band while the story's chip stands there ("IN THE FRAME · HER CORNER", main's budget2 of
//    24 December): the chip has moved clear in the same task, not at the story's next step (finder-chip).
// Fails on any of them.
//   xvfb-run -a node tools/lane_unit.js        (serve web/ on PORT, 8800 by default)
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { lay } = require('./ui_dump');
const PORT = process.env.PORT || 8800;
const FIXES = fs.readdirSync(path.join(__dirname, 'lane_fixture')).filter(f => f.endsWith('.json')).sort().map(f => ({ name: f.replace(/\.json$/, ''), d: JSON.parse(fs.readFileSync(path.join(__dirname, 'lane_fixture', f), 'utf8')) }));

(async () => {
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args }), bad = [], said = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  // (the street held still once the page is up, as tools/ui_fit.js holds it)
  await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window), q = []; window.__hold = false; window.requestAnimationFrame = fn => (window.__hold ? (q.push(fn), 0) : raf(fn)); try { localStorage.setItem('bh-quality', 'low'); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && window.OEHud && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  await p.waitForTimeout(2000);
  await p.evaluate(() => { window.__hold = true; });
  for (const [w, h] of [[360, 740], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    // the notice, on each screen written down when one went wrong (tools/lane_fixture), put as the page puts it
    for (const F of FIXES) {
      if (F.d.only && F.d.only !== `${w}x${h}`) continue; // (a screen whose lanes the story measured at its own size: the finder's)
      await p.evaluate(lay, F.d);
      const r = await p.evaluate(() => {
        const st = document.getElementById('game-stage'), box = document.getElementById('g-toasts');
        const was = box.querySelector('.g-toast'), say = was ? was.innerHTML : '<b>Officer at the koban</b><span>Hey! That car isn\'t yours. Bring it back, please.</span>';
        box.innerHTML = '';
        OEHud.toast(say);
        const t = box.lastElementChild; if (!t) return { err: `no notice put (${st.className}; to be said: "${box.dataset.next || ''}")` };
        const T = t.getBoundingClientRect(), out = [];
        const vis = e => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.08 || x.hidden) return false; } return true; };
        const meets = (R, g) => R.width > 0 && R.height > 0 && R.left < T.right + g && R.right > T.left - g && R.top < T.bottom + g && R.bottom > T.top - g;
        // (whatever the screen shows: every element with words of its own, and every button, not the notice's, not a label
        // pinned to the world, not one that has given way; this check's own reading, not edges.js's)
        const own = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        const S = st.getBoundingClientRect();
        for (const e of st.querySelectorAll('*')) {
          if (box.contains(e) || e.closest('.g-chatter, .g-labels, .g-walk-marks, #g-story-mark, #g-car-mark, #g-fare-mark, .g-walk-bark, .g-air-sight, [data-yield]')) continue;
          const btn = e.matches('button, [role="button"]');
          if (!(btn || own(e)) || !vis(e)) continue;
          const R = e.getBoundingClientRect(); if (R.width * R.height > S.width * S.height * 0.5) continue;
          if (meets(R, btn ? 4 : 8)) out.push(`${btn ? 'the button' : 'the words'} "${e.textContent.trim().slice(0, 40)}" (${e.id || e.className || e.tagName})`);
        }
        return { at: [Math.round(T.top), Math.round(T.bottom)], out: out.slice(0, 4), yielded: st.querySelectorAll('[data-lane-yield]').length };
      });
      if (r.err) bad.push(`${F.name} ${w}x${h}: ${r.err}`);
      else if (r.out.length) bad.push(`${F.name} at ${w}x${h}: the notice put (${r.at.join('..')}) meets ${r.out.join(', ')}`);
      else said.push(`${F.name} ${w}x${h} notice at ${r.at.join('..')}${r.yielded ? `, ${r.yielded} given way` : ''}`);
    }
    // a card coming on as a notice is put (the lesson's card, budget1 at 390x844, issue 345): a card of words laid where
    // the notice would stand without it, at opacity 0 with a fade of 0.6 s to 1 begun as the notice is placed; once the
    // fade is done the notice meets none of its words that have not given way. (A card of this check's own, so that
    // what the page does with the lesson's card on a screen laid over the title, a talk or a cut, is not what is read)
    {
      await p.evaluate(lay, FIXES.find(F => !F.d.only).d); // (never a story's screen: the story says one line at a time, and this one would hold the next case's)
      const r0 = await p.evaluate(() => {
        const st = document.getElementById('game-stage'), box = document.getElementById('g-toasts');
        box.innerHTML = '';
        OEHud.toast('Street sound off to keep the frame smooth · Menu › Sound to have it back');
        const n = box.lastElementChild; if (!n) return { err: 'no notice put' };
        const N = n.getBoundingClientRect(), S = st.getBoundingClientRect();
        box.innerHTML = ''; OEHud.relayout();
        const t = document.createElement('div'); t.id = 'lane-fade-card';
        t.innerHTML = '<small>Lesson</small><ol style="margin:0;padding:0;list-style:none"><li><b>1</b> <span>Raise the camera</span><p style="margin:4px 0 0">Tap the camera to raise it, then frame the crossing</p></li></ol>';
        Object.assign(t.style, { position: 'absolute', left: '16px', right: '88px', top: `${Math.round(N.top - S.top)}px`, zIndex: 6, color: '#f4efe6', font: '400 14px/1.35 sans-serif', opacity: '0', transition: 'opacity 0.6s ease', pointerEvents: 'none' });
        st.appendChild(t);
        void getComputedStyle(t).opacity; // (its opacity 0 drawn, so that the next is a fade)
        t.style.opacity = '1';
        OEHud.toast('Street sound off to keep the frame smooth · Menu › Sound to have it back');
        return { o: (+getComputedStyle(t).opacity).toFixed(2) };
      });
      const r = r0.err ? r0 : await p.evaluate(() => {
        const box = document.getElementById('g-toasts'), t = document.getElementById('lane-fade-card'), n = box.lastElementChild;
        // (the fade and the notice's own coming in played to their ends here, a task after the notice was put, so that what
        // lane() does as the page sees the notice come is done with the card still at the fade's start; nothing lane()
        // watches changes as a fade ends, so this is its end as lane() sees it. A wait of real time let the page, at
        // 360x740, take the card away before it was read)
        if (t) for (const x of [t, box]) for (const a of x.getAnimations({ subtree: true })) a.finish();
        const vis = e => { for (let x = e; x && x.nodeType === 1; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.08 || x.hidden) return false; } return true; };
        if (!n) { t.remove(); return { err: 'the notice gone before the card\'s fade ended' }; }
        if (!vis(t)) { const c = getComputedStyle(t); t.remove(); return { err: `the card not shown at the fade's end (opacity ${c.opacity}, ${c.display}, ${c.visibility})` }; }
        const T = n.getBoundingClientRect(), out = [];
        for (const e of t.querySelectorAll('*')) {
          if (e.closest('[data-yield]') || !vis(e) || ![...e.childNodes].some(k => k.nodeType === 3 && k.textContent.trim())) continue;
          const R = e.getBoundingClientRect();
          if (R.width > 0 && R.height > 0 && R.left < T.right + 8 && R.right > T.left - 8 && R.top < T.bottom + 8 && R.bottom > T.top - 8) out.push(`"${e.textContent.trim().slice(0, 30)}"`);
        }
        const at = [Math.round(T.top), Math.round(T.bottom)];
        box.innerHTML = ''; t.remove(); OEHud.relayout();
        return { at, out };
      });
      if (r.err) bad.push(`a card coming on at ${w}x${h}: ${r.err}`);
      else if (r.out.length) bad.push(`at ${w}x${h} a notice put while the lesson's card fades in (at opacity ${r0.o}) meets its words once it is shown: ${r.out.slice(0, 3).join(', ')} (notice at ${r.at.join('..')})`);
      else said.push(`${w}x${h} notice put as a card fades in at ${r.at.join('..')}, clear of it`);
    }
    // the bubble
    const q = await p.evaluate(() => {
      const st = document.getElementById('game-stage'), acts = st.querySelector('#g-walk-acts.on button:last-child') || st.querySelector('#g-walk-acts button:last-child');
      if (!acts || !window.OEPlaces || !window.THREE) return { err: `nothing to stage it on (${!acts ? 'no walk menu' : 'no places.js'})` };
      const S = st.getBoundingClientRect(), A = acts.getBoundingClientRect();
      const nx = ((A.left + A.width / 2 - S.left) / S.width) * 2 - 1, ny = 1 - ((A.top + A.height / 2 - S.top) / S.height) * 2;
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      const P = OEPlaces.create({ G: { chatter: [{ at: [nx, ny, 0], radius: 1e9, lines: [['Visitor', 'All the lights go green at once: every way, even across.']] }] }, W: (x, y) => new THREE.Vector3(x, y, -1), camera: cam, stage: st });
      P.update(0.1, nx, ny, 0, true, true);
      const el = st.querySelectorAll('.g-chatter .g-bubble'), bub = el[el.length - 1];
      if (!bub) return { err: 'no bubble said' };
      const B = bub.getBoundingClientRect(), over = B.left < A.right && B.right > A.left && B.top < A.bottom && B.bottom > A.top, y = bub.hasAttribute('data-yield');
      st.querySelectorAll('.g-chatter').forEach(c => { if (c !== st.querySelector('.g-chatter')) c.remove(); });
      return { over, y };
    });
    if (q.err) bad.push(`${w}x${h}: ${q.err}`);
    else if (q.over && !q.y) bad.push(`at ${w}x${h} a bubble said over the walk's menu has not given way in the frame it is placed`);
    else said.push(`${w}x${h} bubble ${q.over ? 'over the menu, given way at once' : 'clear of the menu'}`);
  }
  await b.close();
  if (bad.length) { for (const m of bad) console.log(`FAIL lane_unit: ${m}`); process.exit(1); }
  console.log(`ok   lane_unit: a notice put at the wheel stands clear of the corner, the radio's card and the prompt, and a bubble over the walk's menu gives way as it is said (${said.join('; ')})`);
})().catch(e => { console.log(`FAIL lane_unit: ${String(e).slice(0, 200)}`); process.exit(1); });
