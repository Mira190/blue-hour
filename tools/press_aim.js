// A press is made on the thing aimed at, wherever the page puts it while the press is on its way (tools/press.js, L40).
//   xvfb-run -a node tools/press_aim.js      seconds; no server
// A talk's box as a phone lays it out: its words at the foot, and 200 ms after they are looked at three answers under them,
// the last where the words stood. A tap that takes 600 ms must not be taken by that answer; one that takes no time, on
// a page that stands still, must reach what it was made on; and one that comes down in the wrong place at once is let through.
const { chromium } = require('playwright');
const { press } = require('./press');
const HTML = `<!doctype html><style>*{margin:0}#gd{position:fixed;left:0;right:0;bottom:0;font:16px sans-serif}#gd-text{height:60px}#gd-choices button{display:block;width:100%;height:60px}</style>
<div id="gd"><div id="gd-text">So I said nothing.</div><div id="gd-choices"></div></div>`;
(async () => {
  const b = await chromium.launch(), bad = [];
  for (const touch of [true, false]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }), p = await c.newPage(), how = touch ? 'a tap' : 'a click';
    const play = async (comes, takes) => { // (the answers come up `comes` ms after the words are looked at; the first press takes `takes` ms)
      await p.setContent(HTML);
      await p.evaluate(comes => { window.got = []; const T = document.getElementById('gd-text'), C = document.getElementById('gd-choices');
        T.addEventListener('click', () => got.push('words')); C.addEventListener('click', e => got.push(e.target.textContent));
        const up = () => { C.innerHTML = ['One', 'Two', 'The roll'].map(t => `<button>${t}</button>`).join(''); };
        if (comes != null) { const o = T.getBoundingClientRect; T.getBoundingClientRect = function () { T.getBoundingClientRect = o; setTimeout(up, comes); return o.call(T); }; } }, comes);
      let n = 0; const slow = f => async (x, y) => { if (!n++) await p.waitForTimeout(takes); return f(x, y); };
      const hand = new Proxy(p, { get: (q, k) => (k === 'touchscreen' ? { tap: slow((x, y) => q.touchscreen.tap(x, y)) } : k === 'mouse' ? { click: slow((x, y) => q.mouse.click(x, y)) } : typeof q[k] === 'function' ? q[k].bind(q) : q[k]) });
      await press(hand, '#gd-text', { touch }).catch(e => bad.push(`${how}: ${e.message}`));
      await p.waitForTimeout(50); return p.evaluate(() => got.join(', ')); };
    const late = await play(200, 600), still = await play(null, 600), quick = await play(0, 60);
    if (late !== 'words') bad.push(`${how} on a talk's words, 0.6 s on its way while the answers came up, was taken by: ${late || 'nothing'}`);
    if (still !== 'words') bad.push(`${how} on a page that stood still was taken by: ${still || 'nothing'}`);
    if (quick !== 'The roll') bad.push(`${how} made at once, as the answers came up, was kept from the game, which has to stand it: ${quick || 'nothing'}`);
    await c.close();
  }
  await b.close();
  for (const m of bad) console.log(`FAIL press_aim ${m}`);
  if (!bad.length) console.log('ok   press_aim a press reaches what it was aimed at, however late it comes down');
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('FAIL press_aim', e); process.exit(1); });
