// The screen's words kept clear of each other as the screen changes, on the two screens main's run 51871138051 wrote down
// when they were not (tools/words_fixture), laid in the page without its game (blank_stage.js: seconds, no title):
//  - under-log: a notice said while the log is open, the goal hidden under it (story.css: visibility), was placed as if
//    there were no goal, and the log closing changes nothing of the goal's own: the notice stood over it ("Four frames.
//    Nothing on the street looks down on that place", on a desktop's 800x500 with the words at their largest).
//  - mark-words: "Frame this" under its mark, over "Raise the camera" on a phone: edges.js read the mark's box alone, and
//    its words are set outside it, so where they alone met the button nothing gave way.
// Fails on either.
//   node tools/words_clear_unit.js        (serve web/ on PORT, 8800 by default)
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { lay } = require('./ui_dump');
const { blank } = require('./blank_stage');
const PORT = process.env.PORT || 8800;
const read = n => JSON.parse(fs.readFileSync(path.join(__dirname, 'words_fixture', `${n}.json`), 'utf8'));

(async () => {
  const b = await chromium.launch(), bad = [], said = [];
  const open = async (n, touch) => {
    const d = read(n), ctx = await b.newContext({ viewport: { width: d.vw, height: d.vh }, hasTouch: touch, isMobile: touch }), p = await ctx.newPage();
    p.on('pageerror', e => bad.push(`${n}: the page's error: ${String(e).slice(0, 160)}`));
    await p.goto(await blank(p, PORT), { waitUntil: 'load', timeout: 60000 });
    await p.evaluate(async () => { if (!window.OEHud || !window.OEEdges) throw new Error('the interface did not load on the blank page'); await document.fonts.ready; });
    await p.evaluate(lay, d);
    return p;
  };
  {
    const p = await open('under-log', false);
    const r = await p.evaluate(async () => {
      const box = document.getElementById('g-toasts'), log = document.getElementById('g-story-log'), goal = document.getElementById('g-story-goal');
      const frames = async n => { while (n--) await new Promise(f => requestAnimationFrame(f)); };
      const say = box.querySelector('.g-toast').innerHTML; box.innerHTML = '';
      log.classList.add('on'); await frames(2);
      if (getComputedStyle(goal).visibility !== 'hidden') return { err: 'the goal is not hidden under the log: nothing is tried' };
      OEHud.toast(say); await frames(2);
      const t = box.lastElementChild; if (!t) return { err: 'no notice put' };
      log.classList.remove('on'); await frames(2);
      const T = t.getBoundingClientRect(), G = goal.getBoundingClientRect();
      if (getComputedStyle(goal).visibility === 'hidden' || !(G.height > 0)) return { err: 'the goal does not come back as the log closes' };
      return { t: Math.round(T.top), g: Math.round(G.bottom), over: T.top < G.bottom && T.bottom > G.top && T.left < G.right && T.right > G.left };
    });
    if (r.err) bad.push(`under-log: ${r.err}`);
    else if (r.over) bad.push(`a notice said under the log stands over the goal once the log is closed (from ${r.t}, the goal down to ${r.g})`);
    else said.push(`the notice from ${r.t}, the goal down to ${r.g}`);
  }
  {
    const p = await open('mark-words', true);
    const r = await p.evaluate(() => {
      const mk = document.getElementById('g-story-mark'), w = mk.querySelector('b').getBoundingClientRect(), k = document.getElementById('g-story-cam').getBoundingClientRect();
      const over = w.left < k.right && w.right > k.left && w.top < k.bottom && w.bottom > k.top;
      OEEdges.sweepNow(); const near = mk.hasAttribute('data-yield');
      mk.style.transform = 'translate(200px, 420px)'; OEEdges.sweepNow(); const clear = mk.hasAttribute('data-yield');
      return { over, near, clear };
    });
    if (!r.over) bad.push('mark-words: the mark\'s words are not over the button here: nothing is tried');
    else if (!r.near) bad.push('the mark\'s words lie over the camera\'s button and have not given way');
    else if (r.clear) bad.push('the mark gives way in the middle of the picture, where it meets nothing');
    else said.push('the mark\'s words give way over the button, and stand clear of it');
  }
  await b.close();
  if (bad.length) { for (const m of bad) console.log(`FAIL words_clear: ${m}`); process.exit(1); }
  console.log(`ok   words_clear: ${said.join('; ')}`);
})().catch(e => { console.log(`FAIL words_clear: ${String(e).slice(0, 200)}`); process.exit(1); });
