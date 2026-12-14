// A notice and a bubble said at the worst time, on the real page at a phone's 360x740 and 390x844 (walk2, December 2026):
//  - a notice put on each screen the runner wrote down when one went wrong (tools/lane_fixture; at the wheel: the corner
//    tall with its errand, the radio's card under it, Get out up): "Officer at the koban" stood across the corner's
//    last line ("35 m"), placed over the prompt by a fixed room. hud.js lane() places it in the gap the screen leaves,
//    as it is put; measured in the same task, before any frame: it meets no words and no button the screen shows (the
//    calico's: an errand's slip, FOR THE KOBAN'S NIGHT OFFICER) that have not given way.
//  - a bubble overheard (places.js chatter) said where the walk's menu (Hour · sky · story) stands: in the frame it is
//    placed it has given way (data-yield), not at the sweep's next turn, as a still of walk2 caught it.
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
      await p.evaluate(lay, F.d);
      const r = await p.evaluate(() => {
        const st = document.getElementById('game-stage'), box = document.getElementById('g-toasts');
        const was = box.querySelector('.g-toast'), say = was ? was.innerHTML : '<b>Officer at the koban</b><span>Hey! That car isn\'t yours. Bring it back, please.</span>';
        box.innerHTML = '';
        OEHud.toast(say);
        const t = box.lastElementChild; if (!t) return { err: 'no notice put' };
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
