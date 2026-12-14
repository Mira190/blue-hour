// The lower screen's two lines keep one lane each: while the prompt is up a notice stands in the lane over it, at any width
// and whatever the corner's height (story.css "One lane each"). walk2 on the runner, walk-7c-car-taken at 360: "Hey! That
// car isn't yours." lay over Get out, when the corner at the wheel was tall and a notice placed under it came down to the
// prompt. The real page at a phone's 360x740 and 390x844, at the wheel, its prompt up, a long notice put, the corner's foot
// set low (--under, hud.js) and high: the notice's box and the prompt's never meet. Fails on any meeting.
'use strict';
const { chromium } = require('playwright');
const PORT = process.env.PORT || 8800;
(async () => {
  const args = process.env.DISPLAY ? ['--use-gl=angle', '--use-angle=gl'] : [];
  const b = await chromium.launch({ args }), bad = [], said = [];
  for (const [w, h] of [[360, 740], [390, 844]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    await p.goto(`http://localhost:${PORT}/`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForSelector('#g-prompt', { state: 'attached', timeout: 120000 });
    for (const under of [150, 360, 520]) {
      const r = await p.evaluate(under => {
        const st = document.getElementById('game-stage'), pr = document.getElementById('g-prompt'), box = document.getElementById('g-toasts');
        st.className = 'game-stage story walk walk-on at-car';
        const t = document.getElementById('g-title'); if (t) t.hidden = true;
        pr.hidden = false; document.getElementById('gp-main').hidden = false; document.getElementById('gp-text').textContent = 'Get out';
        box.style.setProperty('--under', `${under}px`);
        box.innerHTML = '<div class="g-toast"><b>Owner</b><span>Hey! That car isn\'t yours. Bring it back, please, before someone calls the police about it.</span></div>';
        const a = box.querySelector('.g-toast').getBoundingClientRect(), q = pr.getBoundingClientRect();
        return { toast: [a.left, a.top, a.right, a.bottom].map(Math.round), prompt: [q.left, q.top, q.right, q.bottom].map(Math.round), meet: a.left < q.right && a.right > q.left && a.top < q.bottom + 4 && a.bottom > q.top - 4 };
      }, under);
      said.push(`${w}x${h} corner ${under}: notice ${r.toast[1]}..${r.toast[3]}, prompt ${r.prompt[1]}..${r.prompt[3]}`);
      if (r.meet) bad.push(`at ${w}x${h} with the corner's foot at ${under} px the notice (${r.toast}) meets the prompt (${r.prompt})`);
    }
    await p.close();
  }
  await b.close();
  if (bad.length) { for (const m of bad) console.log(`FAIL lane_unit: ${m}`); process.exit(1); }
  console.log(`ok   lane_unit: a notice stands in the lane over the prompt at 360 and 390, the corner's foot low or high (${said.join('; ')})`);
})().catch(e => { console.log(`FAIL lane_unit: ${String(e).slice(0, 200)}`); process.exit(1); });
