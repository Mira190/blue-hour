// A sheet's buttons stuck to its foot, on the real page at a phone's 390x844 by touch (storyp, December 2026): the roll's
// row (Read the log, Save the sheet, Back to the street) takes two lines at 390 px and stood 140 px, and the sheet kept
// a fixed 112 px clear under what is brought into view, so the second print's Set beside, scrolled into view, stopped
// under Read the log and a tap on it went to the bar. edges.js feet() keeps the room by the bar's own height as it
// stands (--bar-foot, story.css).
//  - the roll drawn with its row's three buttons, then with a fourth (a taller row), each time the last button of what
//    scrolls brought into view by scrollIntoView({ block: 'nearest' }), as a finger's focus or a harness's tap brings
//    it: at its middle it is on top, not the bar.
// Fails on either.
//   xvfb-run -a node tools/sheet_foot.js        (serve web/ on PORT, 8800 by default)
'use strict';
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8800;

(async () => {
  const args = process.env.DISPLAY ? ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl', '--disable-gpu-sandbox'] : ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  const b = await chromium.launch({ headless: !process.env.DISPLAY, args }), bad = [], said = [];
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.addInitScript(() => { try { localStorage.setItem('bh-quality', 'low'); } catch (e) { /* storage blocked */ } });
  await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForFunction(() => { const t = document.getElementById('g-title'); return window.__game && window.OEEdges && t && !t.hidden; }, null, { timeout: 900000, polling: 500 });
  const frames = n => p.evaluate(n => new Promise(r => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); }), n);
  // (the roll as story.js draws it: prints with their Set beside, then the row; its own sheet if the page has none yet)
  const ROW = ['<button type="button" data-do="log">Read the log</button>', '<button type="button" data-do="sheet">Save the sheet</button>', '<button type="button" class="go" data-do="close">Back to the street</button>'];
  for (const [n, extra] of [[3, ''], [4, '<button type="button" data-do="extra">Read the case board again</button>']]) {
    await p.evaluate(([row]) => {
      const st = document.getElementById('game-stage');
      let a = document.getElementById('g-story-album');
      if (!a) { a = document.createElement('div'); a.id = 'g-story-album'; st.appendChild(a); }
      const li = i => `<li><button type="button" data-i="${i}" style="display:block;width:100%;height:220px">Frame ${i + 1}</button><p>A print on the roll, its caption under it</p><button type="button" class="vs" data-c="${i}">Set beside another</button></li>`;
      a.innerHTML = `<header><small>The roll</small></header><ol style="list-style:none;margin:0;padding:0">${[0, 1, 2, 3].map(li).join('')}</ol><div class="row">${row}</div>`;
      a.classList.add('on'); a.scrollTop = 0;
    }, [ROW.join('') + extra]);
    await frames(3);
    const r = await p.evaluate(() => {
      const a = document.getElementById('g-story-album'), bar = a.querySelector('.row'), vs = [...a.querySelectorAll('button.vs')], e = vs[vs.length - 1];
      if (getComputedStyle(a).display === 'none') return { err: 'the roll not shown' };
      if (getComputedStyle(bar).position !== 'sticky') return { err: 'the roll\'s row is not stuck to its foot at 390 px' };
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const R = e.getBoundingClientRect(), top = document.elementsFromPoint(R.left + R.width / 2, R.top + R.height / 2).find(x => a.contains(x)) /* (within the roll: the page's title screen, still up here, lies over all of it) */, B = bar.getBoundingClientRect();
      const out = { bar: Math.round(B.height), at: Math.round(R.top + R.height / 2), room: getComputedStyle(a).scrollPaddingBottom, hit: !!top && (top === e || e.contains(top)), over: top && top !== e && !e.contains(top) ? `${top.tagName.toLowerCase()}${top.dataset && top.dataset.do ? `[data-do=${top.dataset.do}]` : ''} "${(top.textContent || '').trim().slice(0, 30)}"` : '' };
      a.classList.remove('on'); a.innerHTML = '';
      return out;
    });
    if (r.err) bad.push(`the roll, its row of ${n} buttons: ${r.err}`);
    else if (!r.hit) bad.push(`the roll's row of ${n} buttons (${r.bar} px, the room kept under what is brought into view ${r.room}): the last Set beside brought into view stands under ${r.over} at its middle (${r.at})`);
    else said.push(`${n} buttons: row ${r.bar} px, room ${r.room}`);
  }
  await b.close();
  if (bad.length) { for (const m of bad) console.log(`FAIL sheet_foot: ${m}`); process.exit(1); }
  console.log(`ok   sheet_foot: what is brought into view on the roll stands clear of its row, with three buttons and with four (${said.join('; ')})`);
})().catch(e => { console.log(`FAIL sheet_foot: ${String(e).slice(0, 200)}`); process.exit(1); });
